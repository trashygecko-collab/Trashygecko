/* ===========================================================================
   17 UND 4 – Schnittstelle 2.0
   Bank, Einsätze, Karten, Bots, Hotseat und Anzeige liegen hier. Online führt
   der Go-Server den Stand; der Connector schiebt ihn über aktion("stand")
   herein. Das Spiel ruft selbst kein /api/ auf und liest keinen Raum aus der
   Adresse.

   Lokale Aktionen: bank {betrag}, setzen {betrag, sitz}, banco {sitz},
   geben {sitz}, ziehen {sitz}, halten {sitz}, naechste {sitz},
   abgeben {sitz}, reset. Online zusätzlich: create, beitreten,
   start, stand.
   =========================================================================== */
(function () {
  "use strict";

  const VERSION = "2.0.0";
  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName
    ? TGBotNamen.connectorName("") : "") || "Du";
  const STILE = ["normal", "maedchen", "buben"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const KASSE_START = SiebzehnRegeln.kasse;
  const SCHRITT = SiebzehnRegeln.schritt;
  const BANK_MIN = SiebzehnRegeln.bankMin;
  const MAX_SPIELER = SiebzehnRegeln.maxSpieler;

  const AUSGANG_TEXT = {
    gewonnen: "gewonnen 1:1",
    blackjack: "Blackjack 2:1",
    verloren: "verloren",
    gleichstand: "Gleichstand – Bank",
    ueberkauft: "überkauft"
  };

  const FEHLER_TEXT = {
    "spiel-nicht-bereit": "Das Spiel ist noch nicht bereit.",
    "konfiguration-muss-objekt-sein": "Die Startangaben sind ungültig.",
    "unbekanntes-feld": "Die Startangaben enthalten ein unbekanntes Feld.",
    "unbekannte-stufe": "Diese Schwierigkeit gibt es nicht.",
    "stufe-muss-text-sein": "Die Schwierigkeit muss als Text angegeben werden.",
    "stil-muss-text-sein": "Die Ansicht muss als Text angegeben werden.",
    "unbekannter-modus": "Diese Spielart gibt es nicht.",
    "spielerzahl-muss-2-bis-6-sein": "Am Gerät spielen 2 bis 6 Menschen.",
    "spiel-laeuft": "Es läuft bereits eine Partie.",
    "spiel-laeuft-nicht": "Gerade läuft keine Partie.",
    "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht möglich.",
    "bank-phase": "Gerade legt niemand eine Bank.",
    "setzen-phase": "Gerade wird nicht gesetzt.",
    "spiel-phase": "Gerade läuft kein Kartenzug.",
    "runde-phase": "Die Runde ist noch nicht abgerechnet.",
    "nur-bank": "Nur der Bankhalter kann das.",
    "bank-setzt-nicht": "Die Bank setzt nicht gegen sich selbst.",
    "nicht-am-zug": "Du bist nicht an der Reihe.",
    "betrag-ungueltig": "Bitte einen Betrag in 10-Cent-Schritten wählen.",
    "betrag-zu-klein": "Die Bank muss mindestens 1,00 € haben.",
    "betrag-zu-hoch": "So viel Geld hast du nicht in der Kasse.",
    "schon-gesetzt": "Du hast für diese Runde schon gesetzt.",
    "bank-voll": "Die Bank ist schon voll abgedeckt – diese Runde setzt niemand mehr.",
    "kasse-leer": "Deine Kasse ist leer.",
    "keine-karten": "Es hat noch niemand gesetzt.",
    "unbekannte-aktion": "Diese Aktion kennt das Spiel nicht.",
    "daten-muessen-objekt-sein": "Die Aktionsdaten sind ungültig."
  };

  function fehlerText(r) {
    if (!r || r.ok) return "";
    return FEHLER_TEXT[r.fehler] || ("Das hat nicht geklappt (" + r.fehler + ").");
  }

  /* Eigene Bot-Namen dieses Spiels – bewusst hier und nicht im Connector. */
  const BOT_NAMEN = [
    "Klappstuhl", "Denkpause", "Toastbrot", "BinGleichWeg", "WarIchNicht",
    "KeinPlan", "FastWach", "Huch", "Gießkanne", "GuckNurZu",
    "Blumentopf", "BisschenMüde", "Büroklammer", "SendHelp", "Oopsie",
    "Kunibert", "Rüdiger", "Gottfried", "Detlef", "Waltraud",
    "Brunhilde", "Kunigunde", "Gertrud", "Pumpernickel", "Bimmel",
    "Schimmelpfennig", "Krawinkel", "Mumpitz", "Kevin", "Chantal",
    "Jacqueline", "Bärbel", "Horst", "Karlheinz", "Herbert",
    "Dieter", "Willi", "Hannelore", "Anneliese", "Ingeborg",
    "Brigitte", "Hanspeter", "Klausdieter", "Annegret", "Lieselotte",
    "Sepp", "Schorsch", "Vroni", "Resi", "Zensi",
    "Traudl", "Frauke", "Poppo", "Busenwunder", "Kurvenwunder",
    "Schürzenjäger", "Lustmolch", "Fummel-Vroni", "Nippel-Norbert", "Betthupferl",
    "Pralle-Resi", "Sitzpinkler", "Pantoffelheld", "Schmuddelkind", "Lustknabe"
  ];
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt);
    const besetzt = new Set((belegt || []).map((n) => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter((n) => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const $ = (id) => document.getElementById(id);
  const hat = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const kopie = (wert) => JSON.parse(JSON.stringify(wert));
  const fehler = (code, extra) => Object.assign({ ok: false, fehler: code }, extra || {});
  const ok = (extra) => Object.assign({ ok: true }, extra || {});

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((resolve) => { bereitLoeser = resolve; });

  let spiel = null;
  let online = false;
  let onlineInfo = null;
  let pausiert = false;
  let tick = 0;
  let botTimer = 0;
  let endGemeldet = false;
  let onlineHinweis = "";
  let onlineHinweisZeit = 0;
  let stil = "normal";
  let stilExtern = false;
  let wahl = { modus: "bot", stufe: "mittel", spielerzahl: 2, stil: "normal" };
  let bankBetrag = 500;

  // ------------------------------------------------------------- Grundwerte
  function imConnectorRahmen() {
    try { return !!(window.parent && window.parent !== window); } catch (e) { return false; }
  }
  function meldeConnector(nachricht) {
    if (!imConnectorRahmen()) return;
    try {
      const ziel = location.origin && location.origin !== "null" ? location.origin : "*";
      window.parent.postMessage(nachricht, ziel);
    } catch (e) { /* ohne Connector bleibt das Spiel lokal */ }
  }
  function onlineBeenden() {
    const warOnline = online;
    online = false;
    onlineInfo = null;
    if (!spiel || spiel.online) spiel = null;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    if (wahl.modus === "online") wahl.modus = "bot";
    if (warOnline) meldeConnector({ tg: "siebzehn", art: "lokal" });
  }
  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("siebzehn:" + name, { detail: detail || {} }));
    } catch (e) { /* alte Browser ohne CustomEvent-Konstruktor */ }
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"]/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
    }[c]));
  }

  function stilAusZentral(wert) {
    if (wert === "maedchen" || wert === "buben") return wert;
    return "normal";
  }

  function setzeStil(wert, extern) {
    stil = stilAusZentral(wert);
    if (extern) stilExtern = true;
    document.documentElement.dataset.stil = stil;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = { normal: "#0b241d", maedchen: "#eb7bc0", buben: "#04070b" }[stil] || "#0b241d";
    document.querySelectorAll("#stilWahl button[data-stil]").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern || online;
    wahl.stil = stil;
    render();
  }

  function euro(cent) {
    const v = Math.round(Number(cent) || 0);
    const betrag = Math.abs(v) / 100;
    return (v < 0 ? "−" : "") + betrag.toFixed(2).replace(".", ",") + " €";
  }

  function karteHtml(wert, verdeckt) {
    if (verdeckt) return '<div class="karte zu">✦</div>';
    if (wert == null) return '<div class="karte leer"></div>';
    const rot = wert === 14;
    return '<div class="karte' + (rot ? " rot" : "") + '">' + TGKarten.html(SiebzehnRegeln.kartenName(wert)) + "</div>";
  }

  function sortiereKarten(karten) {
    return (karten || []).slice().sort((a, b) => b - a);
  }

  function neuesDeck() {
    const deck = [];
    for (let s = 0; s < 4; s++) {
      for (let wert = 2; wert <= 14; wert++) {
        for (let i = 0; i < 4; i++) deck.push(wert);
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    return deck;
  }

  function neueSpieler(id, name, bot) {
    return {
      id: id, name: name, kasse: KASSE_START, einsatz: 0, karten: [],
      status: "wartet", feuer: false, bot: !!bot
    };
  }

  function belegt(g) {
    return g.spieler.reduce((summe, p) => summe + (p.einsatz || 0), 0);
  }

  function kannSetzen(g, i) {
    const p = g.spieler[i];
    return !!p && i !== g.bankSitz && p.status !== "pleite" && p.kasse >= SCHRITT;
  }

  function alleGesetzt(g) {
    if (belegt(g) <= 0) return false;
    if (g.bank - belegt(g) < SCHRITT) return true;
    for (let i = 0; i < g.spieler.length; i++) {
      if (i === g.bankSitz) continue;
      if (g.spieler[i].status === "pleite" || g.spieler[i].kasse < SCHRITT) continue;
      if (g.spieler[i].einsatz <= 0) return false;
    }
    return true;
  }

  function naechsterBankSitz(g, von) {
    const n = g.spieler.length;
    for (let i = 1; i <= n; i++) {
      const k = (von + i + n) % n;
      if (g.spieler[k].status !== "pleite" && g.spieler[k].kasse >= BANK_MIN) return k;
    }
    return -1;
  }

  function meinIndex() {
    if (!spiel) return -1;
    if (online) {
      const id = onlineInfo && onlineInfo.id;
      return spiel.spieler.findIndex((p) => p.id === id);
    }
    if (spiel.modus === "bot") return 0;
    if (spiel.status === "spiel") return spiel.zug;
    if (spiel.status === "bank") return spiel.bankSitz;
    return -1;
  }

  function meineSpieler() {
    const i = meinIndex();
    return i >= 0 && spiel ? spiel.spieler[i] : null;
  }

  function standardSitz() {
    if (!spiel) return -1;
    if (spiel.status === "spiel") return spiel.zug;
    if (spiel.status === "bank") return spiel.bankSitz;
    if (spiel.status === "runde" || spiel.status === "ende") return spiel.bankSitz;
    if (spiel.modus === "bot") return 0;
    return -1;
  }

  // ------------------------------------------------------------- Rundenlogik
  function neueRunde(g) {
    g.runde++;
    g.bankKarten = [];
    g.ergebnisse = [];
    g.feuerSitz = -1;
    g.zug = -1;
    for (let i = 0; i < g.spieler.length; i++) {
      const p = g.spieler[i];
      p.einsatz = 0;
      p.karten = [];
      p.feuer = false;
      if (p.kasse <= 0 && i !== g.bankSitz) p.status = "pleite";
      else p.status = "wartet";
    }
    g.status = "setzen";
    g.note = "Runde " + g.runde + ": Setzt eure Einsätze – die Bank hat " + euro(g.bank) + ".";

    if (g.bank <= 0) {
      bankWeiter(g);
      return;
    }
    let jemand = false;
    for (let i = 0; i < g.spieler.length; i++) {
      if (kannSetzen(g, i)) { jemand = true; break; }
    }
    if (!jemand) {
      g.status = "ende";
      const bank = g.spieler[g.bankSitz];
      g.sieger = bank ? bank.name : "";
      g.note = "Niemand kann mehr setzen – " + (g.sieger || "niemand") + " hat die Partie gewonnen.";
    }
  }

  function bankWeiter(g) {
    if (g.bank > 0) {
      if (g.bankSitz >= 0 && g.bankSitz < g.spieler.length) g.spieler[g.bankSitz].kasse += g.bank;
      g.bank = 0;
    }
    const naechster = naechsterBankSitz(g, g.bankSitz);
    if (naechster < 0) {
      g.status = "ende";
      g.sieger = "";
      g.note = "Niemand kann die Bank legen – die Partie ist vorbei.";
      return;
    }
    g.bankSitz = naechster;
    g.bankKarten = [];
    g.ergebnisse = [];
    g.feuerSitz = -1;
    g.status = "bank";
    g.zug = -1;
    for (const p of g.spieler) { p.einsatz = 0; p.karten = []; p.feuer = false; }
    g.note = g.spieler[naechster].name + " hat die Bank – wie viel Geld legt er auf den Tisch?";
  }

  function geben(g) {
    g.stapel = neuesDeck();
    g.bankKarten = [g.stapel[0], g.stapel[1]];
    g.stapel = g.stapel.slice(2);
    for (let i = 0; i < g.spieler.length; i++) {
      if (i === g.bankSitz) continue;
      g.spieler[i].karten = [];
      g.spieler[i].status = "wartet";
    }
    for (let runde = 0; runde < 2; runde++) {
      for (let i = 0; i < g.spieler.length; i++) {
        if (i === g.bankSitz || g.spieler[i].einsatz <= 0) continue;
        g.spieler[i].karten.push(g.stapel[0]);
        g.stapel = g.stapel.slice(1);
      }
    }
    g.zug = -1;
    for (let i = 0; i < g.spieler.length; i++) {
      const k = (g.bankSitz + 1 + i) % g.spieler.length;
      if (k === g.bankSitz || g.spieler[k].einsatz <= 0) continue;
      g.spieler[k].status = "spielt";
      if (g.zug < 0) g.zug = k;
    }
    g.status = "spiel";
    g.note = "Die Karten liegen – " + (g.zug >= 0 ? g.spieler[g.zug].name : "die Bank") + " beginnt.";
    if (g.zug < 0) bankZug(g);
  }

  function zugWeiter(g) {
    for (let i = 1; i <= g.spieler.length; i++) {
      const k = (g.zug + i + g.spieler.length) % g.spieler.length;
      if (k === g.bankSitz) continue;
      if (g.spieler[k].status === "spielt") { g.zug = k; return; }
    }
    bankZug(g);
  }

  function bankZug(g) {
    while (SiebzehnRegeln.bankZieht(SiebzehnRegeln.summe(g.bankKarten)) && g.stapel.length) {
      g.bankKarten.push(g.stapel[0]);
      g.stapel = g.stapel.slice(1);
    }
    abrechnen(g);
  }

  function abrechnen(g) {
    const bankSumme = SiebzehnRegeln.summe(g.bankKarten);
    const ergebnisse = [];
    for (let i = 0; i < g.spieler.length; i++) {
      const p = g.spieler[i];
      if (i === g.bankSitz || p.einsatz <= 0) continue;
      const summe = SiebzehnRegeln.summe(p.karten);
      const einsatz = p.einsatz;
      const blackjack = SiebzehnRegeln.blackjack(p.karten);
      const ergebnis = {
        name: p.name, einsatz: einsatz, karten: p.karten.slice(),
        summe: summe, ausgang: "", netto: 0
      };
      const aus = SiebzehnRegeln.ausgang(summe, bankSumme);
      if (aus === "ueberkauft") {
        g.bank += einsatz;
        ergebnis.ausgang = "ueberkauft";
        ergebnis.netto = -einsatz;
        p.status = "ueberkauft";
      } else if (aus === "gewonnen") {
        let gewinn = einsatz;
        if (blackjack) gewinn = einsatz * 2;
        if (gewinn > g.bank) gewinn = g.bank;
        g.bank -= gewinn;
        p.kasse += einsatz + gewinn;
        ergebnis.netto = gewinn;
        ergebnis.ausgang = (blackjack && gewinn > einsatz) ? "blackjack" : "gewonnen";
        p.status = "haelt";
      } else if (aus === "gleichstand") {
        g.bank += einsatz;
        ergebnis.ausgang = "gleichstand";
        ergebnis.netto = -einsatz;
        p.status = "haelt";
      } else {
        g.bank += einsatz;
        ergebnis.ausgang = "verloren";
        ergebnis.netto = -einsatz;
        p.status = "haelt";
      }
      p.kasse -= einsatz;
      ergebnisse.push(ergebnis);
    }

    g.ergebnisse = ergebnisse;
    g.status = "runde";
    g.note = "Bank " + SiebzehnRegeln.name(g.bankKarten) + " = " + bankSumme +
      " · Kasse der Bank: " + euro(g.bank);

    for (let i = 0; i < g.spieler.length; i++) {
      if (i === g.bankSitz) continue;
      if (SiebzehnRegeln.feuer(g.spieler[i].karten)) {
        g.spieler[i].feuer = true;
        g.feuerSitz = i;
        g.note += " " + g.spieler[i].name + " hat Feuer – nächste Runde führt er die Bank.";
      }
    }

    let mitGeld = 0;
    let naechster = "";
    for (let i = 0; i < g.spieler.length; i++) {
      if (g.spieler[i].kasse > 0 || i === g.bankSitz) {
        mitGeld++;
        if (g.spieler[i].kasse > 0) naechster = g.spieler[i].name;
      }
    }
    if (mitGeld < 2) {
      g.status = "ende";
      g.sieger = naechster;
      g.note += " Spiel beendet – " + (g.sieger || "niemand") + " hat alles gewonnen.";
    }
  }

  // ------------------------------------------------------------- Aktionen
  function bankLegenFuer(sitz, betrag, automatisch) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "bank") return fehler("bank-phase");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= spiel.spieler.length) return fehler("nur-bank");
    if (sitz !== spiel.bankSitz) return fehler("nur-bank");
    if (spiel.spieler[sitz].bot && !automatisch) return fehler("nur-bank");
    if (typeof betrag !== "number" || !isFinite(betrag)) return fehler("betrag-ungueltig");
    let wert = Math.floor(betrag / SCHRITT) * SCHRITT;
    if (wert < BANK_MIN) return fehler("betrag-zu-klein");
    if (wert > spiel.spieler[sitz].kasse) return fehler("betrag-zu-hoch");
    spiel.spieler[sitz].kasse -= wert;
    spiel.bank = wert;
    neueRunde(spiel);
    spiel.note = "Bank gelegt: " + euro(wert) + " – jetzt setzen.";
    tick++;
    render();
    planeBot();
    return ok({ betrag: wert });
  }

  function setzenFuer(sitz, betrag, banco, automatisch) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "setzen") return fehler("setzen-phase");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= spiel.spieler.length) return fehler("nicht-am-zug");
    if (sitz === spiel.bankSitz) return fehler("bank-setzt-nicht");
    const p = spiel.spieler[sitz];
    if (p.bot && !automatisch) return fehler("nicht-am-zug");
    if (p.status === "pleite") return fehler("kasse-leer");
    if (p.einsatz > 0) return fehler("schon-gesetzt");
    const frei = spiel.bank - belegt(spiel);
    if (frei <= 0) return fehler("bank-voll");
    if (!banco && (typeof betrag !== "number" || !isFinite(betrag))) return fehler("betrag-ungueltig");

    let wert;
    if (banco) {
      wert = Math.min(frei, p.kasse);
      wert = Math.floor(wert / SCHRITT) * SCHRITT;
      if (wert <= 0) return fehler("betrag-zu-klein");
    } else {
      wert = Math.floor(betrag / SCHRITT) * SCHRITT;
      if (wert < SCHRITT) return fehler("betrag-zu-klein");
      if (wert > p.kasse) return fehler("betrag-zu-hoch");
      if (wert > frei) return fehler("betrag-zu-hoch");
    }
    p.einsatz = wert;
    p.status = "setzt";
    spiel.note = banco
      ? p.name + " ruft BANCO – " + euro(wert) + " auf die ganze Bank."
      : p.name + " setzt " + euro(wert) + ".";
    tick++;
    render();
    planeBot();
    return ok({ betrag: wert, banco: !!banco });
  }

  function gebenFuer(sitz) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "setzen") return fehler("setzen-phase");
    if (!Number.isInteger(sitz) || sitz !== spiel.bankSitz) return fehler("nur-bank");
    if (spiel.spieler[sitz].bot) return fehler("nur-bank");
    if (belegt(spiel) <= 0) return fehler("keine-karten");
    geben(spiel);
    tick++;
    render();
    planeBot();
    return ok();
  }

  // Eine Karte ziehen: über 21 ist überkauft, bei genau 21 hält der Spieler.
  function zieheKarte(sitz) {
    const p = spiel.spieler[sitz];
    p.karten.push(spiel.stapel[0]);
    spiel.stapel = spiel.stapel.slice(1);
    const summe = SiebzehnRegeln.summe(p.karten);
    tick++;
    if (summe > 21) {
      p.status = "ueberkauft";
      spiel.note = p.name + " überkauft sich mit " + summe + ".";
      zugWeiter(spiel);
    } else if (summe === 21) {
      p.status = "haelt";
      spiel.note = p.name + " hat 21.";
      zugWeiter(spiel);
    } else {
      spiel.note = p.name + " zieht auf " + summe + ".";
    }
    render();
    planeBot();
    return ok({ summe: summe });
  }

  // Der Spieler bleibt stehen.
  function halte(sitz) {
    const p = spiel.spieler[sitz];
    p.status = "haelt";
    spiel.note = p.name + " hält bei " + SiebzehnRegeln.summe(p.karten) + ".";
    tick++;
    zugWeiter(spiel);
    render();
    planeBot();
    return ok();
  }

  function ziehenFuer(sitz) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "spiel") return fehler("spiel-phase");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= spiel.spieler.length) return fehler("nicht-am-zug");
    if (spiel.spieler[sitz].bot) return fehler("nicht-am-zug");
    if (sitz !== spiel.zug || spiel.spieler[sitz].status !== "spielt") return fehler("nicht-am-zug");
    return zieheKarte(sitz);
  }

  function haltenFuer(sitz) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "spiel") return fehler("spiel-phase");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= spiel.spieler.length) return fehler("nicht-am-zug");
    if (spiel.spieler[sitz].bot) return fehler("nicht-am-zug");
    if (sitz !== spiel.zug || spiel.spieler[sitz].status !== "spielt") return fehler("nicht-am-zug");
    return halte(sitz);
  }

  function naechsteFuer(sitz) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "runde") return fehler("runde-phase");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= spiel.spieler.length) return fehler("aktion-nicht-erlaubt");
    if (spiel.bank <= 0) {
      bankWeiter(spiel);
    } else if (spiel.feuerSitz >= 0) {
      const alterHalter = spiel.bankSitz;
      const zielName = spiel.spieler[spiel.feuerSitz].name;
      let ziel = spiel.feuerSitz;
      spiel.feuerSitz = -1;
      if (spiel.spieler[ziel].status === "pleite" || spiel.spieler[ziel].kasse < BANK_MIN) {
        ziel = naechsterBankSitz(spiel, alterHalter);
      }
      if (ziel < 0) {
        spiel.status = "ende";
        spiel.note = zielName + " hatte Feuer, kann die Bank aber nicht legen – die Partie ist vorbei.";
      } else {
        if (spiel.bank > 0) spiel.spieler[alterHalter].kasse += spiel.bank;
        spiel.bank = 0;
        spiel.bankSitz = ziel;
        spiel.status = "bank";
        spiel.ergebnisse = [];
        for (const p of spiel.spieler) { p.einsatz = 0; p.karten = []; p.feuer = false; }
        spiel.note = spiel.spieler[ziel].name === zielName
          ? zielName + " hatte Feuer und übernimmt die Bank."
          : zielName + " hatte Feuer, kann die Bank aber nicht legen – " + spiel.spieler[ziel].name + " übernimmt.";
      }
    } else {
      neueRunde(spiel);
    }
    tick++;
    render();
    planeBot();
    return ok({ runde: spiel.runde });
  }

  function abgebenFuer(sitz) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "runde") return fehler("runde-phase");
    if (!Number.isInteger(sitz) || sitz !== spiel.bankSitz) return fehler("nur-bank");
    if (spiel.spieler[sitz].bot) return fehler("nur-bank");
    bankWeiter(spiel);
    tick++;
    render();
    planeBot();
    return ok();
  }

  function resetSpiel() {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "ende") return fehler("aktion-nicht-erlaubt");
    const modus = spiel.modus;
    const stufe = spiel.stufe;
    const anzahl = spiel.spieler.length;
    starteLokal(modus, stufe, anzahl);
    return ok({ modus: modus, stufe: stufe, spielerzahl: anzahl });
  }

  // ------------------------------------------------------------- Start
  function starteLokal(modus, stufe, anzahl) {
    clearTimeout(botTimer);
    botTimer = 0;
    online = false;
    onlineInfo = null;
    pausiert = false;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick = 0;

    const bot = modus === "bot";
    const zahl = bot ? 3 : Math.max(2, Math.min(MAX_SPIELER, anzahl || 2));
    const spieler = [];
    if (bot) {
      const botNamen = botNamenZiehen(2, [MENSCH_NAME]);
      spieler.push(neueSpieler("du", MENSCH_NAME, false));
      spieler.push(neueSpieler("computer-1", botNamen[0] || "Klappstuhl", true));
      spieler.push(neueSpieler("computer-2", botNamen[1] || "Denkpause", true));
    } else {
      for (let i = 0; i < zahl; i++) spieler.push(neueSpieler("mensch-" + (i + 1), i === 0 ? MENSCH_NAME : "Spieler " + (i + 1), false));
    }

    spiel = {
      id: "", hostId: spieler[0].id, status: "bank", runde: 0,
      bank: 0, bankSitz: bot ? 1 : 0, bankKarten: [], stapel: [],
      spieler: spieler, zug: -1, note: "", sieger: "", ergebnisse: [], feuerSitz: -1,
      modus: modus, stufe: stufe, online: false
    };
    bankBetrag = 500;
    const bankName = spiel.spieler[spiel.bankSitz].name;
    spiel.note = bankName + " hat die Bank – wie viel Geld legt " +
      (bankName === "Du" ? "du" : "er") + " auf den Tisch?";
    if (window.Kartensound) Kartensound.mischen();
    render();
    planeBot();
  }

  // ------------------------------------------------------------- Bots
  function botBankBetrag(sitz) {
    const kasse = Math.floor(spiel.spieler[sitz].kasse / SCHRITT) * SCHRITT;
    let betrag;
    if (spiel.stufe === "leicht") betrag = BANK_MIN;
    else if (spiel.stufe === "schwer") betrag = Math.floor(kasse / 4 / SCHRITT) * SCHRITT;
    else betrag = Math.floor(kasse / 10 / SCHRITT) * SCHRITT;
    if (betrag < BANK_MIN) betrag = BANK_MIN;
    if (betrag > kasse) betrag = kasse;
    return betrag;
  }

  function botEinsatz(sitz) {
    const frei = spiel.bank - belegt(spiel);
    let max = Math.min(spiel.spieler[sitz].kasse, frei);
    max = Math.floor(max / SCHRITT) * SCHRITT;
    if (max < SCHRITT) return SCHRITT;
    function spanne(grenze) {
      const g = Math.min(grenze, max);
      const schritte = Math.max(0, Math.floor((g - SCHRITT) / SCHRITT));
      return SCHRITT + Math.floor(Math.random() * (schritte + 1)) * SCHRITT;
    }
    let betrag;
    if (spiel.stufe === "leicht") betrag = spanne(100);
    else if (spiel.stufe === "schwer") betrag = SCHRITT;
    else betrag = spanne(40);
    if (betrag > max) betrag = max;
    if (betrag < SCHRITT) betrag = SCHRITT;
    return betrag;
  }

  function botZiehen(sitz) {
    const summe = SiebzehnRegeln.summe(spiel.spieler[sitz].karten);
    const bankOffen = spiel.bankKarten.length ? spiel.bankKarten[0] : 0;
    if (spiel.stufe === "leicht") {
      if (summe >= 18) return false;
      return Math.random() < 0.8;
    }
    if (spiel.stufe === "schwer") {
      if (summe >= 18) return false;
      if (summe === 17) return bankOffen >= 10;
      return true;
    }
    return summe <= 16;
  }

  function botAuftrag() {
    if (!spiel || online || pausiert) return null;
    const bankBot = spiel.spieler[spiel.bankSitz] && spiel.spieler[spiel.bankSitz].bot;
    if (spiel.status === "bank") {
      if (bankBot) return { sitz: spiel.bankSitz, aktion: "bank", betrag: botBankBetrag(spiel.bankSitz) };
      return null;
    }
    if (spiel.status === "setzen") {
      for (let i = 0; i < spiel.spieler.length; i++) {
        if (i === spiel.bankSitz) continue;
        const p = spiel.spieler[i];
        if (!p.bot || p.status === "pleite" || p.einsatz > 0 || p.kasse < SCHRITT) continue;
        if (spiel.bank - belegt(spiel) < SCHRITT) continue;
        return { sitz: i, aktion: "setzen", betrag: botEinsatz(i) };
      }
      if (bankBot && alleGesetzt(spiel)) return { sitz: spiel.bankSitz, aktion: "geben" };
      return null;
    }
    if (spiel.status === "spiel") {
      if (spiel.zug >= 0 && spiel.spieler[spiel.zug] && spiel.spieler[spiel.zug].bot) {
        return {
          sitz: spiel.zug,
          aktion: botZiehen(spiel.zug) ? "ziehen" : "halten"
        };
      }
    }
    return null;
  }

  function planeBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online || pausiert) return;
    const auftrag = botAuftrag();
    if (!auftrag) return;
    botTimer = setTimeout(() => {
      botTimer = 0;
      if (online || pausiert || !spiel) return;
      const a = botAuftrag();
      if (!a) return;
      let r;
      if (a.aktion === "bank") r = bankLegenFuer(a.sitz, a.betrag, true);
      else if (a.aktion === "setzen") r = setzenFuer(a.sitz, a.betrag, false, true);
      else if (a.aktion === "geben") r = gebenFuerBot(a.sitz);
      else if (a.aktion === "ziehen") r = ziehenFuerBot(a.sitz);
      else if (a.aktion === "halten") r = haltenFuerBot(a.sitz);
      if (r && !r.ok) render();
    }, 550);
  }

  // Bot-Aktionen laufen durch eigene Hüllen, weil die öffentlichen Funktionen
  // Bot-Sitze ablehnen – geprüft wird trotzdem mit denselben Regeln.
  function gebenFuerBot(sitz) {
    if (!spiel || spiel.status !== "setzen" || sitz !== spiel.bankSitz) return fehler("nur-bank");
    if (belegt(spiel) <= 0) return fehler("keine-karten");
    geben(spiel);
    tick++;
    render();
    planeBot();
    return ok();
  }

  function ziehenFuerBot(sitz) {
    if (!spiel || spiel.status !== "spiel" || sitz !== spiel.zug) return fehler("nicht-am-zug");
    const p = spiel.spieler[sitz];
    if (!p || p.status !== "spielt") return fehler("nicht-am-zug");
    return zieheKarte(sitz);
  }

  function haltenFuerBot(sitz) {
    if (!spiel || spiel.status !== "spiel" || sitz !== spiel.zug) return fehler("nicht-am-zug");
    const p = spiel.spieler[sitz];
    if (!p || p.status !== "spielt") return fehler("nicht-am-zug");
    return halte(sitz);
  }

  // ------------------------------------------------------------- Anzeige
  function zeige(id, an) {
    const el = $(id);
    if (el) el.hidden = !an;
  }

  function spielerStatusText(p, i, g) {
    if (i === g.bankSitz) return "Bank";
    if (p.status === "pleite") return "Kasse leer";
    if (p.status === "ueberkauft") return "überkauft";
    if (p.status === "haelt") return "hält";
    if (g.status === "spiel" && i === g.zug) return "dran";
    if (p.einsatz > 0) return "Einsatz " + euro(p.einsatz);
    return "wartet";
  }

  function zeichneStart() {
    zeige("start", true); zeige("spiel", false); zeige("wertung", false);
    const onlineGewaehlt = online || wahl.modus === "online";
    const feldStil = $("stilFeld");
    if (feldStil) feldStil.hidden = stilExtern || online;
    const feldStufe = $("stufeFeld");
    if (feldStufe) feldStufe.hidden = onlineGewaehlt || wahl.modus !== "bot";
    const feldSpieler = $("spielerFeld");
    if (feldSpieler) feldSpieler.hidden = wahl.modus !== "lokal";
    const feldOnline = $("onlineFeld");
    if (feldOnline) feldOnline.hidden = !onlineGewaehlt;
    const knopf = $("btnSolo");
    if (knopf) {
      if (onlineGewaehlt) knopf.textContent = imConnectorRahmen() ? "Mitspieler im Connector einladen" : "Online im Connector spielen";
      else knopf.textContent = "Spiel starten";
    }
    const hinweis = $("startHinweis");
    if (hinweis) {
      hinweis.textContent = onlineGewaehlt ? "" : (wahl.modus === "bot"
        ? "Du gegen zwei Computer (" + wahl.stufe + "). Einer hält die Bank."
        : wahl.spielerzahl + " Menschen am selben Gerät. Alle Karten liegen offen.");
    }
    const onlineText = $("onlineText");
    if (onlineText) {
      if (spiel && spiel.online && spiel.status === "invited") {
        const namen = (spiel.spieler || []).map((p) => p.name).filter(Boolean).join(", ");
        onlineText.textContent = "Warte auf Mitspieler" + (namen ? " (" + namen + ")" : "") + " …";
      } else if (onlineHinweis) {
        onlineText.textContent = onlineHinweis;
      } else {
        onlineText.textContent = imConnectorRahmen()
          ? "Online gegen Mitspieler. Der Connector lädt Spieler aus dem Raum ein; das Spiel startet, sobald ihr beisammen seid."
          : "Online gegen Mitspieler. Raum und Einladung verwaltet der Connector; das Spiel startet, sobald ihr beisammen seid.";
      }
    }
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", (onlineGewaehlt ? "online" : wahl.modus) === b.dataset.modus ? "true" : "false");
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stufe === wahl.stufe ? "true" : "false");
    });
    document.querySelectorAll("#spielerWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.zahl) === wahl.spielerzahl ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
  }

  function sitzKartenHtml(p) {
    if (!p.karten || !p.karten.length) return "";
    return sortiereKarten(p.karten).map((w) => karteHtml(w, false)).join("");
  }

  function einsatzKnoepfe(p, i) {
    const frei = spiel.bank - belegt(spiel);
    let html = "";
    [10, 50, 100, 200, 500].forEach((wert) => {
      const geht = wert <= frei && wert <= p.kasse;
      html += '<button type="button" class="still" data-setzen="' + wert + '" data-sitz="' + i + '"' +
        (geht ? "" : " disabled") + ">" + euro(wert) + "</button>";
    });
    const banco = Math.min(frei, p.kasse);
    html += '<button type="button" data-banco="1" data-sitz="' + i + '"' +
      (banco >= SCHRITT ? "" : " disabled") + ">Banco " + euro(banco) + "</button>";
    return html;
  }

  function zeichneTisch() {
    zeige("start", false); zeige("lobby", false); zeige("spiel", true); zeige("wertung", false);
    $("btnPause").hidden = online;
    $("btnStop").hidden = online;
    $("fehlerSpiel").textContent = "";

    const g = spiel;
    const ichSitz = meinIndex();
    const meine = meineSpieler();
    const bank = g.spieler[g.bankSitz];
    $("tischTitel").textContent = online ? "Online-Tisch" : "Einzelspieler";
    $("bankWer").textContent = "Bank · " + (bank ? bank.name : "–");
    $("bankSumme").textContent = euro(g.bank);

    let bankKarten = g.bankKarten.slice();
    const verdeckt = !!(g.bankDeckt || (g.status === "spiel" && bankKarten.length > 1));
    if (verdeckt) bankKarten = bankKarten.slice(0, 1);
    $("bankKarten").innerHTML = bankKarten.length
      ? bankKarten.map((w) => karteHtml(w, false)).join("") + (verdeckt ? karteHtml(0, true) : "")
      : karteHtml(null);
    $("bankInfo").textContent = "Einsätze: " + euro(belegt(g)) + " von " + euro(g.bank) + " gedeckt" +
      (bank ? " · Kasse der Bank: " + euro(bank.kasse) : "");

    const bankMensch = bank && !bank.bot;
    const bankDarf = g.status === "bank" && !pausiert && bankMensch &&
      (online ? ichSitz === g.bankSitz : true);
    zeige("bankAktion", bankDarf);
    if (bankDarf) {
      const hoechste = Math.floor(bank.kasse / 100) * 100;
      if (bankBetrag > hoechste) bankBetrag = hoechste;
      if (bankBetrag < BANK_MIN) bankBetrag = Math.min(hoechste, BANK_MIN);
      $("bankBetrag").textContent = euro(bankBetrag);
      $("btnBankWeniger").disabled = bankBetrag <= BANK_MIN;
      $("btnBankMehr").disabled = bankBetrag >= hoechste;
      $("btnBankLegen").disabled = bankBetrag < BANK_MIN;
    }

    $("sitze").innerHTML = g.spieler.map((p, i) => {
      const istBank = i === g.bankSitz;
      const dran = g.status === "spiel" && i === g.zug;
      const ich = online && i === ichSitz;
      const raus = p.kasse <= 0 && !istBank;
      const marken = [];
      if (istBank) marken.push("Bank");
      if (p.feuer) marken.push("Feuer");
      if (p.status === "ueberkauft") marken.push("überkauft");
      else if (p.status === "haelt") marken.push("hält");
      else if (dran) marken.push("dran");
      if (p.einsatz > 0) marken.push("Einsatz " + euro(p.einsatz));
      if (raus) marken.push("Kasse leer");
      const summe = p.karten && p.karten.length ? " · " + SiebzehnRegeln.summe(p.karten) + " Punkte" : "";

      let bedienung = "";
      if (g.status === "setzen" && !pausiert && !p.bot && i !== g.bankSitz &&
          p.einsatz === 0 && p.status !== "pleite" && p.kasse >= SCHRITT &&
          (online ? i === ichSitz : true)) {
        const frei = g.bank - belegt(g);
        if (frei >= SCHRITT) bedienung = '<div class="zeile">' + einsatzKnoepfe(p, i) + "</div>";
      }
      if (g.status === "spiel" && !pausiert && dran && !p.bot && (online ? i === ichSitz : true)) {
        bedienung += '<div class="zeile"><button type="button" data-ziehen="1" data-sitz="' + i +
          '">Ziehen</button><button type="button" class="still" data-halten="1" data-sitz="' + i +
          '">Halten (' + SiebzehnRegeln.summe(p.karten) + ")</button></div>";
      }

      return '<div class="sitz' + (dran ? " dran" : "") + (ich ? " ich" : "") + (raus ? " raus" : "") + '">' +
        '<div class="kopf"><span class="name">' + escapeHtml(p.name) + (ich ? " (du)" : "") +
        '</span><span class="info">Kasse ' + euro(p.kasse) + " · " + spielerStatusText(p, i, g) + summe + "</span></div>" +
        '<div class="karten">' + sitzKartenHtml(p) + "</div>" +
        (marken.length ? '<div class="marke">' + marken.join(" · ") + "</div>" : "") +
        bedienung + "</div>";
    }).join("");

    const chips = $("chips");
    chips.innerHTML = "";
    if (g.status === "setzen" && !pausiert && bankMensch && belegt(g) > 0 &&
        (online ? ichSitz === g.bankSitz : true)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Karten geben";
      b.dataset.geben = "1";
      b.dataset.sitz = String(g.bankSitz);
      chips.appendChild(b);
    }
    if (g.status === "setzen" && !pausiert && !bankMensch) {
      chips.innerHTML = '<span class="klein">' + escapeHtml(bank ? bank.name : "Die Bank") +
        " legt die Bank und gibt die Karten.</span>";
    }

    const zug = $("zug");
    zug.innerHTML = "";
    const dranSpieler = g.status === "spiel" && g.zug >= 0 ? g.spieler[g.zug] : null;
    if (pausiert) {
      zug.innerHTML = '<span class="klein">Pause – der Tisch wartet.</span>';
    } else if (g.status === "bank") {
      zug.innerHTML = '<span class="klein">' + escapeHtml(bank ? bank.name : "Die Bank") +
        " legt die Bank.</span>";
    } else if (g.status === "setzen") {
      zug.innerHTML = '<span class="klein">Setzt eure Einsätze' +
        (online && meine && meine.einsatz > 0 ? " – dein Einsatz steht." : ".") + "</span>";
    } else if (g.status === "spiel") {
      const ichDran = dranSpieler && !dranSpieler.bot && (online ? g.zug === ichSitz : true);
      if (!ichDran) {
        zug.innerHTML = '<span class="klein">' + escapeHtml(dranSpieler ? dranSpieler.name : "Die Bank") +
          " ist am Zug.</span>";
      }
    }

    $("note").textContent = g.note || "";
    if (online && onlineHinweis && Date.now() - onlineHinweisZeit < 10000) {
      $("fehlerSpiel").textContent = onlineHinweis;
    }
  }

  function zeichneWertung() {
    zeige("start", false); zeige("lobby", false); zeige("spiel", false); zeige("wertung", true);
    const g = spiel;
    const ende = g.status === "ende";
    $("wertungTitel").textContent = ende ? "Partie beendet" : "Abrechnung – Runde " + g.runde;
    const bankSumme = g.bankKarten.length ? SiebzehnRegeln.summe(g.bankKarten) : 0;
    const bankText = g.bankKarten.length
      ? SiebzehnRegeln.name(g.bankKarten) + " = " + bankSumme
      : "–";
    let html = '<div class="klein" style="margin-bottom:8px">Bank: ' + bankText +
      " · Kasse der Bank danach " + euro(g.bank) + "</div>";
    if (g.ergebnisse && g.ergebnisse.length) {
      html += g.ergebnisse.map((e) => {
        const klasse = e.netto > 0 ? "plus" : (e.netto < 0 ? "minus" : "");
        return '<div class="zeileWert"><span>' + escapeHtml(e.name) +
          ' <span class="klein">' + escapeHtml(AUSGANG_TEXT[e.ausgang] || e.ausgang) + "</span></span>" +
          '<span class="' + klasse + '">' + (e.netto > 0 ? "+" : "") + euro(e.netto) +
          " · " + SiebzehnRegeln.name(e.karten) + " = " + e.summe + "</span></div>";
      }).join("");
    } else {
      html += '<p class="klein">Keine Einsätze in dieser Runde.</p>';
    }
    html += '<p class="note">' + escapeHtml(g.note || "") + "</p>";
    $("wertungInhalt").innerHTML = html;
    $("btnWeiter").hidden = ende;
    $("btnAbgeben").hidden = ende || !(g.spieler[g.bankSitz] && !g.spieler[g.bankSitz].bot) ||
      (online && meinIndex() !== g.bankSitz);
    $("btnNeu").hidden = !ende;
    $("btnEndeStart").hidden = online || !ende;
    $("fehlerWertung").textContent = "";
    if (online && onlineHinweis && Date.now() - onlineHinweisZeit < 10000) {
      $("fehlerWertung").textContent = onlineHinweis;
    }
  }

  // Klang-Schlüssel: ändert sich mit jedem echten Zug, nicht mit Auswahl oder Anzeige.
  function zugSchluessel() {
    if (!spiel) return "";
    return [
      spiel.status, spiel.runde, spiel.zug, spiel.bank, spiel.bankSitz,
      spiel.bankKarten ? spiel.bankKarten.length : 0, spiel.bankDeckt ? 1 : 0,
      spiel.feuerSitz, (spiel.ergebnisse || []).length,
      spiel.spieler.map((p) => (p.karten ? p.karten.length : 0) + "/" + p.einsatz + "/" +
        p.kasse + "/" + p.status + "/" + (p.feuer ? 1 : 0)).join(",")
    ].join("|");
  }
  function render() {
    if (window.Kartensound) Kartensound.zug(zugSchluessel());
    const regeln = $("regeln");
    if (regeln) regeln.hidden = !spiel;
    zeige("pauseBlatt", !!pausiert && !!spiel && !online);
    if (!spiel && !online) {
      zeichneStart();
      return;
    }
    if (online && (!spiel || spiel.status === "invited")) {
      zeichneStart();
      return;
    }
    zeige("start", false);
    if (spiel.status === "runde" || spiel.status === "ende") {
      zeichneWertung();
      if (spiel.status === "ende" && !endGemeldet) {
        endGemeldet = true;
        const meiner = meinIndex();
        const siegerIndex = spiel.spieler.findIndex((p) => p.name === spiel.sieger);
        const gewonnen = meiner >= 0 && siegerIndex === meiner;
        emit("ende", {
          grund: gewonnen ? "gewonnen" : "verloren",
          punkte: meiner >= 0 ? spiel.spieler[meiner].kasse : 0,
          level: 1, levelAnzahl: 1, tick: tick,
          gewinner: spiel.sieger
        });
      }
      return;
    }
    zeichneTisch();
    planeBot();
  }

  // ------------------------------------------------------------- API
  function zustand() {
    const basis = {
      laeuft: !!(spiel && (spiel.status === "bank" || spiel.status === "setzen" || spiel.status === "spiel")),
      pausiert: pausiert, tick: tick, level: 1, punkte: 0, extras: [],
      startbildschirm: !spiel || (online && spiel.status === "invited"),
      spielerzahl: spiel ? spiel.spieler.length : wahl.spielerzahl,
      modus: online ? "online" : (spiel ? spiel.modus : wahl.modus),
      stufe: spiel ? spiel.stufe : wahl.stufe, stil: stil, online: online,
      status: spiel ? spiel.status : "start", you: meinIndex()
    };
    if (!spiel) return basis;
    const meine = meineSpieler();
    return Object.assign(basis, {
      runde: spiel.runde, bank: spiel.bank, bankSitz: spiel.bankSitz,
      bankKarten: (spiel.bankDeckt || (spiel.status === "spiel" && spiel.bankKarten.length > 1)
        ? spiel.bankKarten.slice(0, 1) : spiel.bankKarten.slice()),
      bankDeckt: !!(spiel.bankDeckt || (spiel.status === "spiel" && spiel.bankKarten.length > 1)),
      belegt: belegt(spiel), zug: spiel.zug, note: spiel.note || "",
      sieger: spiel.sieger || "", feuerSitz: spiel.feuerSitz,
      ergebnisse: kopie(spiel.ergebnisse || []),
      kasse: meine ? meine.kasse : 0, einsatz: meine ? meine.einsatz : 0,
      hand: meine ? sortiereKarten(meine.karten) : [],
      spieler: spiel.spieler.map((p) => ({
        id: p.id, name: p.name, kasse: p.kasse, einsatz: p.einsatz,
        karten: sortiereKarten(p.karten), summe: SiebzehnRegeln.summe(p.karten),
        status: p.status, bot: !!p.bot, feuer: !!p.feuer
      })),
      startbildschirm: !!(online && spiel && spiel.status === "invited")
    });
  }

  function einstellungen() {
    return {
      version: VERSION, modi: ["bot", "online"], modus: online ? "online" : wahl.modus,
      stufe: wahl.stufe, stufen: STUFEN.slice(),
      spielerzahl: wahl.spielerzahl,
      spielerzahlen: [2, 3, 4, 5, 6],
      stil: stil, stile: STILE.slice(),
      stilWahl: !stilExtern && !online
    };
  }

  function start(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    let konfig = konfiguration;
    if (konfig === undefined || konfig === null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online"];
    for (const feld in konfig) {
      if (!hat(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined && typeof konfig.stil !== "string") return fehler("stil-muss-text-sein");
    const nurStil = konfig.stil !== undefined && Object.keys(konfig).length === 1;
    if (spiel && spiel.status !== "runde" && spiel.status !== "ende" && !nurStil) return fehler("spiel-laeuft");

    let modus = konfig.modus !== undefined ? konfig.modus : wahl.modus;
    if (modus !== "bot" && modus !== "lokal" && modus !== "online") return fehler("unbekannter-modus");
    if (modus === "online" && konfig.online === undefined) return fehler("unbekannter-modus");
    if (konfig.online !== undefined) {
      if (!konfig.online || typeof konfig.online !== "object" || Array.isArray(konfig.online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
      online = true;
      wahl.modus = "online";
      onlineInfo = kopie(konfig.online);
      spiel = null;
      pausiert = false;
      endGemeldet = false;
      onlineHinweis = "";
      onlineHinweisZeit = 0;
      tick = 0;
      render();
      return ok({ modus: "online", stil: stil });
    }

    const stufe = konfig.stufe !== undefined ? konfig.stufe : wahl.stufe;
    if (typeof stufe !== "string") return fehler("stufe-muss-text-sein");
    if (STUFEN.indexOf(stufe) < 0) return fehler("unbekannte-stufe");
    let anzahl = konfig.spielerzahl !== undefined ? konfig.spielerzahl : wahl.spielerzahl;
    if (!Number.isInteger(anzahl) || anzahl < 2 || anzahl > MAX_SPIELER) {
      return fehler("spielerzahl-muss-2-bis-6-sein");
    }
    if (modus === "bot") anzahl = 3;
    if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
    if (nurStil) return ok({ stil: stil });
    onlineBeenden();
    wahl.modus = modus;
    wahl.stufe = stufe;
    wahl.spielerzahl = modus === "bot" ? 2 : anzahl;
    starteLokal(modus, stufe, anzahl);
    return ok({ modus: modus, stufe: stufe, spielerzahl: spiel.spieler.length, stil: stil });
  }

  function startbildschirm() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online) {
      const warImRahmen = imConnectorRahmen();
      online = false;
      onlineInfo = null;
      spiel = null;
      if (warImRahmen) meldeConnector({ tg: "spiel", art: "verlassen", hinweis: "17 und 4 geschlossen." });
    }
    spiel = null;
    if (wahl.modus === "online") wahl.modus = "bot";
    pausiert = false;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick = 0;
    render();
    return ok();
  }

  function stop() { return startbildschirm(); }

  function pause() {
    if (!spiel || (spiel.status !== "bank" && spiel.status !== "setzen" && spiel.status !== "spiel")) {
      return fehler("spiel-laeuft-nicht");
    }
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    botTimer = 0;
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!spiel || (spiel.status !== "bank" && spiel.status !== "setzen" && spiel.status !== "spiel")) {
      return fehler("spiel-laeuft-nicht");
    }
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    emit("weiter", { tick: tick });
    render();
    return ok({ pausiert: false });
  }

  // ------------------------------------------------------------- Online
  function onlineAktion(name, daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    tick++;
    emit(name, daten || {});
    return ok({ aktion: name });
  }

  function standUebernehmen(daten, hinweis) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    const d = daten || {};
    onlineHinweis = typeof hinweis === "string" ? hinweis : (d.hinweis || "");
    if (onlineHinweis) onlineHinweisZeit = Date.now();
    const g = d.spiel || null;
    if (!g) {
      spiel = null;
      pausiert = false;
      render();
      return ok();
    }
    const meineId = onlineInfo && onlineInfo.id;
    const spieler = (Array.isArray(g.spieler) ? g.spieler : []).map((p) => ({
      id: p.id, name: p.name, kasse: p.kasse || 0, einsatz: p.einsatz || 0,
      karten: Array.isArray(p.karten) ? p.karten.slice() : [],
      status: p.status || "wartet", bot: !!p.bot, feuer: !!p.feuer
    }));
    spiel = {
      id: g.id || "", hostId: g.hostId || "", status: g.status || "invited",
      runde: g.runde || 0, bank: g.bank || 0,
      bankSitz: typeof g.bankSitz === "number" ? g.bankSitz : 0,
      bankKarten: Array.isArray(g.bankKarten) ? g.bankKarten.slice() : [],
      bankDeckt: !!g.bankDeckt,
      stapel: [], spieler: spieler,
      zug: typeof g.zug === "number" ? g.zug : -1,
      note: g.note || "", sieger: g.sieger || "",
      ergebnisse: Array.isArray(g.ergebnisse) ? kopie(g.ergebnisse) : [],
      feuerSitz: typeof g.feuerSitz === "number" ? g.feuerSitz : -1,
      modus: "online", stufe: g.botStufe || wahl.stufe, online: true
    };
    pausiert = false;
    render();
    return ok();
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) {
      return fehler("daten-muessen-objekt-sein");
    }
    const erlaubt = ["bank", "setzen", "banco", "geben", "ziehen", "halten", "naechste", "abgeben",
      "reset", "stand"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "stand") return standUebernehmen(daten, daten.hinweis);
    if (online) {
      if (["bank", "setzen", "banco", "geben", "ziehen", "halten", "naechste", "abgeben",
        "reset"].indexOf(name) < 0) {
        return fehler("unbekannte-aktion");
      }
      return onlineAktion(name, daten);
    }

    const sitz = daten.sitz !== undefined ? daten.sitz : standardSitz();
    if (name === "bank") return bankLegenFuer(sitz, Number(daten.betrag));
    if (name === "setzen") return setzenFuer(sitz, Number(daten.betrag), false);
    if (name === "banco") return setzenFuer(sitz, 0, true);
    if (name === "geben") return gebenFuer(sitz);
    if (name === "ziehen") return ziehenFuer(sitz);
    if (name === "halten") return haltenFuer(sitz);
    if (name === "naechste") return naechsteFuer(sitz);
    if (name === "abgeben") return abgebenFuer(sitz);
    if (name === "reset") return resetSpiel();
    return fehler("unbekannte-aktion");
  }

  // ------------------------------------------------------------- Bedienung
  function onlineStarten() {
    // Online gibt es keine eigene Tischverwaltung: Der Connector öffnet seine
    // vorhandene Einladung für Spieler aus dem Raum.
    if (online || imConnectorRahmen()) {
      meldeConnector({ tg: "siebzehn", art: "einladen" });
      return;
    }
    window.location.href = "/connector?spiel=siebzehn&online=1";
  }

  function bindeBedienung() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        if (b.dataset.modus === "online") {
          wahl.modus = "online";
          render();
          return;
        }
        onlineBeenden();
        wahl.modus = "bot";
        render();
      });
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.addEventListener("click", () => { wahl.stufe = b.dataset.stufe; render(); });
    });
    document.querySelectorAll("#spielerWahl button").forEach((b) => {
      b.addEventListener("click", () => { wahl.spielerzahl = Number(b.dataset.zahl); render(); });
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        if (stilExtern) return;
        if (window.TGStil && TGStil.setze) TGStil.setze(b.dataset.stil === "normal" ? "klassisch" : b.dataset.stil);
        else setzeStil(b.dataset.stil, false);
      });
    });
    $("btnSolo").addEventListener("click", () => {
      if (wahl.modus === "online") { onlineStarten(); return; }
      const r = start({ modus: wahl.modus, stufe: wahl.stufe, spielerzahl: wahl.spielerzahl });
      if (!r.ok) $("fehlerStart").textContent = "Das Spiel konnte nicht gestartet werden: " + fehlerText(r);
    });
    $("btnPause").addEventListener("click", () => pause());
    $("btnStop").addEventListener("click", () => stop());
    $("btnWeiterSpielen").addEventListener("click", () => resume());
    $("btnPauseStop").addEventListener("click", () => { pausiert = false; stop(); });
    $("btnBankWeniger").addEventListener("click", () => { bankBetrag = Math.max(BANK_MIN, bankBetrag - 100); render(); });
    $("btnBankMehr").addEventListener("click", () => {
      bankBetrag = bankBetrag + 100;
      render();
    });
    $("btnBankLegen").addEventListener("click", () => {
      const r = aktion("bank", { betrag: bankBetrag });
      if (!r.ok) $("fehlerSpiel").textContent = fehlerText(r);
    });
    $("btnWeiter").addEventListener("click", () => {
      const r = aktion("naechste", {});
      if (!r.ok) $("fehlerWertung").textContent = fehlerText(r);
    });
    $("btnAbgeben").addEventListener("click", () => {
      const r = aktion("abgeben", {});
      if (!r.ok) $("fehlerWertung").textContent = fehlerText(r);
    });
    $("btnNeu").addEventListener("click", () => {
      const r = aktion("reset", {});
      if (!r.ok) $("fehlerWertung").textContent = fehlerText(r);
    });
    $("btnEndeStart").addEventListener("click", () => stop());

    document.addEventListener("click", (ev) => {
      const ziel = ev.target && ev.target.closest ? ev.target.closest("button[data-setzen],button[data-banco],button[data-geben],button[data-ziehen],button[data-halten]") : null;
      if (!ziel) return;
      const sitz = Number(ziel.dataset.sitz);
      let r;
      if (ziel.dataset.setzen) r = aktion("setzen", { betrag: Number(ziel.dataset.setzen), sitz: sitz });
      else if (ziel.dataset.banco) r = aktion("banco", { sitz: sitz });
      else if (ziel.dataset.geben) r = aktion("geben", { sitz: sitz });
      else if (ziel.dataset.ziehen) r = aktion("ziehen", { sitz: sitz });
      else if (ziel.dataset.halten) r = aktion("halten", { sitz: sitz });
      if (r && !r.ok) $("fehlerSpiel").textContent = fehlerText(r);
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!$("pauseBlatt").hidden) resume();
    });
  }

  function initialisiere() {
    setzeStil(stilAusZentral(window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch"), false);
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel((wertNeu) => { if (!stilExtern) setzeStil(wertNeu, false); });
    }
    bindeBedienung();
    render();
    bereit = true;
    emit("bereit", { version: VERSION });
    if (bereitLoeser) {
      bereitLoeser({ ok: true, version: VERSION });
      bereitLoeser = null;
    }
  }

  const api = {
    version: VERSION,
    get bereit() { return bereit; },
    whenReady: function () {
      return bereit ? Promise.resolve({ ok: true, version: VERSION }) : bereitVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirm,
    stop: stop,
    pause: pause,
    resume: resume,
    aktion: aktion
  };
  Object.freeze(api);
  window.Siebzehn = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
