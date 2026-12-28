/* ===========================================================================
   SECHSUNDSECHZIG – Schnittstelle 2.0
   Regeln, Startbildschirm, Bots, Hotseat und Anzeige liegen hier. Online führt
   der Go-Server den Stand; der Connector schiebt ihn über aktion("stand")
   herein. Das Spiel ruft selbst kein /api/ auf und liest keinen Raum aus der
   Adresse.

   Lokale Aktionen: spielen {karte}, heiraten {farbe}, sperren, melden,
   naechste, reset. Online zusätzlich: create, beitreten, start, stand.
   =========================================================================== */
(function () {
  "use strict";

  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName
    ? TGBotNamen.connectorName("") : "") || "Du";
  const VERSION = "2.0.0";
  const STILE = ["normal", "maedchen", "buben"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const START_BUMMEL = SechsundsechzigRegeln.bummerl;
  const KARTEN_WERTE = [9, 10, 11, 12, 13, 14];
  const FARBEN = ["♥", "♦", "♠", "♣"];
  const FARBNAMEN = ["Herz", "Karo", "Pik", "Kreuz"];
  const RANGNAMEN = { 9: "9", 10: "10", 11: "B", 12: "D", 13: "K", 14: "A" };
  const GRUND_TEXT = {
    gemeldet: "66 gemeldet",
    falsch: "falsch gemeldet",
    letzter: "letzter Stich",
    sperre: "Talon gesperrt"
  };
  const FEHLER_TEXT = {
    "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht möglich.",
    "karte-nicht-auf-der-hand": "Diese Karte liegt nicht auf deiner Hand.",
    "karte-nicht-erlaubt": "Diese Karte ist nicht erlaubt – Farb- und Stichzwang.",
    "farbe-unbekannt": "Diese Farbe gibt es nicht.",
    "ansage-schon-gemacht": "Diese Ansage hast du schon gemacht.",
    "ansage-nicht-moeglich": "Für eine Ansage brauchst du König und Dame einer Farbe.",
    "talon-schon-zu": "Der Talon ist schon zugedreht.",
    "talon-zu-klein": "Zu wenig im Talon – jetzt wird nur noch gespielt.",
    "spiel-laeuft": "Es läuft bereits eine Partie.",
    "spiel-laeuft-nicht": "Gerade läuft keine Partie.",
    "unbekannte-aktion": "Diese Aktion kennt das Spiel nicht.",
    "unbekannte-stufe": "Diese Schwierigkeit gibt es nicht.",
    "unbekannter-modus": "Diese Spielart gibt es nicht.",
    "spielerzahl-muss-2-sein": "Sechsundsechzig braucht genau zwei Spieler.",
    "konfiguration-muss-objekt-sein": "Die Startangaben sind ungültig.",
    "unbekanntes-feld": "Die Startangaben enthalten ein unbekanntes Feld.",
    "stil-muss-text-sein": "Die Ansicht muss als Text angegeben werden.",
    "stufe-muss-text-sein": "Die Schwierigkeit muss als Text angegeben werden."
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
  let passOffen = false;
  let letzterPassSitz = -1;
  let botTimer = 0;
  let endGemeldet = false;
  let onlineHinweis = "";
  let onlineHinweisZeit = 0;
  let stil = "normal";
  let stilExtern = false;
  let wahl = { modus: "bot", stufe: "mittel", stil: "normal" };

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
    if (warOnline) meldeConnector({ tg: "sechsundsechzig", art: "lokal" });
  }
  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("sechsundsechzig:" + name, { detail: detail || {} }));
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

  function farbe(karte) { return Math.floor(Number(karte) / 100); }
  function wert(karte) { return Number(karte) % 100; }
  function kartenName(karte) { return FARBEN[farbe(karte)] + (RANGNAMEN[wert(karte)] || wert(karte)); }

  function punkte(karte) { return SechsundsechzigRegeln.punktwert(karte); }

  function sortiereHand(hand) {
    return hand.slice().sort((a, b) => {
      if (farbe(a) !== farbe(b)) return farbe(a) - farbe(b);
      return wert(b) - wert(a);
    });
  }

  function deckMischen() {
    const deck = [];
    for (let f = 0; f < 4; f++) {
      for (const w of KARTEN_WERTE) deck.push(f * 100 + w);
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    return deck;
  }

  function neueSpieler(id, name, bot) {
    return { id: id, name: name, hand: [], angesagt: [false, false, false, false],
      stiche: 0, augen: 0, ansage: 0, rest: START_BUMMEL, bot: !!bot };
  }

  function meinIndex() {
    if (!spiel) return -1;
    if (online) {
      const id = onlineInfo && onlineInfo.id;
      return spiel.spieler.findIndex((p) => p.id === id);
    }
    if (spiel.modus === "lokal" && spiel.status === "spiel") return spiel.zug;
    return 0;
  }

  function meineSpieler() {
    const i = meinIndex();
    return i >= 0 && spiel ? spiel.spieler[i] : null;
  }

  function zwang() {
    return !!spiel && (spiel.gesperrt || spiel.talon.length === 0);
  }

  // ------------------------------------------------------------- Regeln
  function folgeErlaubt(g, sitz, karte) {
    const hand = g.spieler[sitz].hand;
    const lead = g.tisch[0].karte;
    const leadFarbe = farbe(lead);
    const leadWert = wert(lead);
    let hatFarbe = false, hoeher = false;
    for (const k of hand) {
      if (farbe(k) === leadFarbe) {
        hatFarbe = true;
        if (wert(k) > leadWert) hoeher = true;
      }
    }
    if (hatFarbe) {
      if (farbe(karte) !== leadFarbe) return false;
      if (hoeher && wert(karte) <= leadWert) return false;
      return true;
    }
    if (leadFarbe !== g.trumpf) {
      const hatTrumpf = hand.some((k) => farbe(k) === g.trumpf);
      if (hatTrumpf && farbe(karte) !== g.trumpf) return false;
    }
    return true;
  }

  function karteErlaubt(g, sitz, karte) {
    const hand = g.spieler[sitz].hand;
    if (hand.indexOf(karte) < 0) return false;
    if (g.tisch.length === 0) {
      if (g.ansagePflicht >= 0) {
        if (farbe(karte) !== g.ansagePflicht) return false;
        const w = wert(karte);
        if (w !== 12 && w !== 13) return false;
      }
      return true;
    }
    if (!zwang()) return true;
    return folgeErlaubt(g, sitz, karte);
  }

  function stichGewinner(g) {
    const erste = g.tisch[0];
    const zweite = g.tisch[1];
    const ersteTrumpf = farbe(erste.karte) === g.trumpf;
    const zweiteTrumpf = farbe(zweite.karte) === g.trumpf;
    if (zweiteTrumpf && !ersteTrumpf) return zweite.von;
    if (zweiteTrumpf && ersteTrumpf) {
      return wert(zweite.karte) > wert(erste.karte) ? zweite.von : erste.von;
    }
    if (ersteTrumpf) return erste.von;
    if (farbe(zweite.karte) === farbe(erste.karte) && wert(zweite.karte) > wert(erste.karte)) {
      return zweite.von;
    }
    return erste.von;
  }

  function punkteFuer(sieger) {
    if (!spiel) return 0;
    return SechsundsechzigRegeln.punkteFuer({
      gesperrt: spiel.gesperrt,
      sperrer: spiel.sperrer,
      gegnerSticheBeimSperren: spiel.gegnerSticheBeimSperren,
      stiche: spiel.spieler.map((p) => p.stiche),
      augen: spiel.spieler.map((p) => p.augen),
      ansage: spiel.spieler.map((p) => p.ansage)
    }, sieger);
  }

  function werten(sieger, grund, punkteWert) {
    if (!spiel) return null;
    for (const p of spiel.spieler) {
      p.ansage = SechsundsechzigRegeln.ansageZaehlt(p.stiche, p.ansage);
    }
    let pwert = punkteWert || 0;
    if (pwert <= 0) pwert = punkteFuer(sieger);
    const ergebnis = {
      sieger: sieger, punkte: pwert, grund: grund,
      augen: [0, 0], stiche: [0, 0], ansagen: [0, 0], rest: [0, 0]
    };
    for (let i = 0; i < 2; i++) {
      ergebnis.augen[i] = spiel.spieler[i].augen + spiel.spieler[i].ansage;
      ergebnis.stiche[i] = spiel.spieler[i].stiche;
      ergebnis.ansagen[i] = spiel.spieler[i].ansage;
    }
    spiel.spieler[sieger].rest -= pwert;
    if (spiel.spieler[sieger].rest <= 0) spiel.spieler[sieger].rest = 0;
    for (let i = 0; i < 2; i++) ergebnis.rest[i] = spiel.spieler[i].rest;
    spiel.ergebnis = ergebnis;
    spiel.tisch = [];
    spiel.ansagePflicht = -1;
    spiel.status = "runde";
    spiel.note = spiel.spieler[sieger].name + (spiel.spieler[sieger].name === "Du" ? " gewinnst" : " gewinnt") + " die Runde mit " +
      ergebnis.augen[sieger] + ":" + ergebnis.augen[1 - sieger] + " Augen · " +
      pwert + " Punkt(e).";
    if (spiel.spieler[sieger].rest === 0) {
      spiel.status = "ende";
      spiel.sieger = spiel.spieler[sieger].name;
      spiel.note += " Damit ist die Partie gewonnen – " + spiel.sieger + " hat alle Bummerl abgegeben.";
    }
    emit("runde", kopie(ergebnis));
    return ergebnis;
  }

  function geben() {
    const deck = deckMischen();
    spiel.spieler[0].hand = deck.slice(0, 6);
    spiel.spieler[1].hand = deck.slice(6, 12);
    spiel.trumpfKarte = deck[12];
    spiel.trumpf = farbe(deck[12]);
    spiel.talon = deck.slice(13).concat([spiel.trumpfKarte]);
    spiel.gesperrt = false;
    spiel.sperrer = -1;
    spiel.gegnerSticheBeimSperren = 0;
    spiel.tisch = [];
    spiel.ansagePflicht = -1;
    spiel.ergebnis = null;
    spiel.sieger = "";
    for (const p of spiel.spieler) {
      p.stiche = 0;
      p.augen = 0;
      p.ansage = 0;
      p.angesagt = [false, false, false, false];
    }
    spiel.vorhand = (spiel.geber + 1) % 2;
    spiel.zug = spiel.vorhand;
    spiel.status = "spiel";
    const vorhandName = spiel.spieler[spiel.vorhand].name;
    spiel.note = vorhandName + (vorhandName === "Du" ? " bist" : " ist") + " Vorhand und " +
      (vorhandName === "Du" ? "spielst" : "spielt") + " aus · Trumpf " +
      FARBNAMEN[spiel.trumpf] + " (" + kartenName(spiel.trumpfKarte) + ").";
    letzterPassSitz = -1;
    passOffen = false;
  }

  function neueRunde() {
    spiel.runde++;
    geben();
    if (window.Kartensound) Kartensound.mischen();
    if (spiel.modus === "lokal") {
      passOffen = true;
      letzterPassSitz = -1;
    }
  }

  function heben(gewinner) {
    const verlierer = 1 - gewinner;
    if (spiel.talon.length > 0) {
      spiel.spieler[gewinner].hand.push(spiel.talon[0]);
      spiel.talon = spiel.talon.slice(1);
    }
    if (spiel.talon.length > 0) {
      spiel.spieler[verlierer].hand.push(spiel.talon[0]);
      spiel.talon = spiel.talon.slice(1);
    }
  }

  // ------------------------------------------------------------- Spielstart
  function starteLokal(modus, stufe) {
    clearTimeout(botTimer);
    botTimer = 0;
    online = false;
    onlineInfo = null;
    pausiert = false;
    passOffen = false;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick = 0;

    const bot = modus === "bot";
    const namen = bot
      ? [MENSCH_NAME, botNamenZiehen(1, [MENSCH_NAME])[0] || "Klappstuhl"]
      : [MENSCH_NAME, "Spieler 2"];
    const ids = bot ? ["du", "computer"] : ["mensch-1", "mensch-2"];
    spiel = {
      id: "", hostId: ids[0], status: "spiel", runde: 0, geber: 1, vorhand: 0,
      trumpf: 0, trumpfKarte: 0, talon: [], gesperrt: false, sperrer: -1,
      gegnerSticheBeimSperren: 0, spieler: [], zug: 0, tisch: [],
      ansagePflicht: -1, note: "", sieger: "", ergebnis: null,
      modus: modus, stufe: stufe, you: 0, online: false
    };
    spiel.spieler.push(neueSpieler(ids[0], namen[0], false));
    spiel.spieler.push(neueSpieler(ids[1], namen[1], bot));
    neueRunde();
    render();
  }

  // ------------------------------------------------------------- Aktionen
  function spieleKarte(karte, automatisch) {
    if (!spiel || spiel.status !== "spiel" || online || pausiert) return fehler("aktion-nicht-erlaubt");
    const sitz = spiel.zug;
    if (spiel.zug !== meinIndex() && spiel.modus === "lokal" && passOffen) {
      return fehler("aktion-nicht-erlaubt");
    }
    if (sitz < 0 || sitz > 1) return fehler("aktion-nicht-erlaubt");
    const p = spiel.spieler[sitz];
    const i = p.hand.indexOf(karte);
    if (i < 0) return fehler("karte-nicht-auf-der-hand");
    if (!karteErlaubt(spiel, sitz, karte)) return fehler("karte-nicht-erlaubt");
    p.hand.splice(i, 1);
    spiel.tisch.push({ karte: karte, von: sitz });
    if (spiel.ansagePflicht >= 0 && spiel.tisch.length === 1) spiel.ansagePflicht = -1;
    tick++;
    passOffen = false;

    if (spiel.tisch.length < 2) {
      spiel.zug = 1 - sitz;
      spiel.note = p.name + (p.name === "Du" ? " spielst " : " spielt ") + kartenName(karte) + ".";
      if (!automatisch && spiel.modus === "lokal" && spiel.spieler[spiel.zug]) {
        if (spiel.spieler[spiel.zug].bot === false) {
          passOffen = true;
          letzterPassSitz = -1;
        }
      }
      render();
      return ok({ karte: karte });
    }

    const gewinner = stichGewinner(spiel);
    let augen = 0;
    for (const z of spiel.tisch) augen += punkte(z.karte);
    spiel.spieler[gewinner].stiche++;
    spiel.spieler[gewinner].augen += augen;
    spiel.note = spiel.spieler[gewinner].name + (spiel.spieler[gewinner].name === "Du" ? " nimmst" : " nimmt") + " den Stich (" + augen +
      " Augen, zusammen " + (spiel.spieler[gewinner].augen + spiel.spieler[gewinner].ansage) + ").";
    spiel.tisch = [];
    heben(gewinner);
    spiel.zug = gewinner;

    if (spiel.spieler[0].hand.length === 0 && spiel.spieler[1].hand.length === 0) {
      if (!spiel.gesperrt) {
        spiel.spieler[gewinner].augen += 10;
        spiel.note += " Letzter Stich: zehn Augen extra für " + (spiel.spieler[gewinner].name === "Du" ? "dich" : spiel.spieler[gewinner].name) + ".";
      }
      const augen0 = spiel.spieler[0].augen + spiel.spieler[0].ansage;
      const augen1 = spiel.spieler[1].augen + spiel.spieler[1].ansage;
      let sieger = gewinner;
      if (augen0 !== augen1) sieger = augen0 > augen1 ? 0 : 1;
      werten(sieger, "letzter", 0);
      spiel.note = spiel.note;
      passOffen = false;
    } else {
      if (spiel.modus === "lokal" && !spiel.spieler[spiel.zug].bot && !automatisch) {
        if (spiel.zug !== letzterPassSitz) {
          passOffen = true;
          letzterPassSitz = -1;
        }
      }
    }
    render();
    if (spiel.status === "spiel" && spiel.modus === "bot") planeBot();
    return ok({ karte: karte });
  }

  function heiraten(farbeWert) {
    if (!spiel || spiel.status !== "spiel" || online || pausiert) return fehler("aktion-nicht-erlaubt");
    const sitz = spiel.zug;
    const p = spiel.spieler[sitz];
    if (!p || spiel.tisch.length !== 0) return fehler("aktion-nicht-erlaubt");
    if (!Number.isInteger(farbeWert) || farbeWert < 0 || farbeWert > 3) return fehler("farbe-unbekannt");
    if (p.angesagt[farbeWert]) return fehler("ansage-schon-gemacht");
    let k = false, d = false;
    for (const karte of p.hand) {
      if (farbe(karte) !== farbeWert) continue;
      if (wert(karte) === 13) k = true;
      if (wert(karte) === 12) d = true;
    }
    if (!k || !d) return fehler("ansage-nicht-moeglich");
    p.angesagt[farbeWert] = true;
    p.ansage += SechsundsechzigRegeln.ansageWert(farbeWert, spiel.trumpf);
    spiel.ansagePflicht = farbeWert;
    spiel.note = p.name + (p.name === "Du" ? " sagst " : " sagt ") + FARBNAMEN[farbeWert] + " an: +" +
      SechsundsechzigRegeln.ansageWert(farbeWert, spiel.trumpf) + " Augen. Jetzt muss König oder Dame folgen.";
    render();
    if (spiel.modus === "bot") planeBot();
    return ok({ farbe: farbeWert, ansage: p.ansage });
  }

  function sperren() {
    if (!spiel || spiel.status !== "spiel" || online || pausiert) return fehler("aktion-nicht-erlaubt");
    const sitz = spiel.zug;
    if (spiel.tisch.length !== 0) return fehler("aktion-nicht-erlaubt");
    if (spiel.gesperrt) return fehler("talon-schon-zu");
    if (spiel.talon.length <= 1) return fehler("talon-zu-klein");
    spiel.gesperrt = true;
    spiel.sperrer = sitz;
    spiel.gegnerSticheBeimSperren = spiel.spieler[1 - sitz].stiche;
    spiel.note = spiel.spieler[sitz].name + (spiel.spieler[sitz].name === "Du" ? " drehst" : " dreht") + " den Talon zu – ab jetzt gilt Farb- und Stichzwang, " +
      "der letzte Stich bringt keine zehn Augen.";
    render();
    if (spiel.modus === "bot") planeBot();
    return ok({ gesperrt: true });
  }

  function meldenVon(sitz) {
    if (!spiel || spiel.status !== "spiel" || online || pausiert) return fehler("aktion-nicht-erlaubt");
    if (!Number.isInteger(sitz) || sitz < 0 || sitz > 1) return fehler("aktion-nicht-erlaubt");
    const p = spiel.spieler[sitz];
    const augen = p.augen + p.ansage;
    if (augen < SechsundsechzigRegeln.ziel) {
      const pwert = punkteFuer(sitz);
      werten(1 - sitz, "falsch", pwert);
      spiel.note = p.name + (p.name === "Du" ? " meldest" : " meldet") + " 66 mit nur " + augen + " Augen – der Gegner bekommt " +
        pwert + " Punkt(e).";
    } else {
      werten(sitz, "gemeldet", 0);
      spiel.note = p.name + (p.name === "Du" ? " meldest" : " meldet") + " 66 mit " + augen + " Augen und " + (p.name === "Du" ? "gewinnst" : "gewinnt") + " die Runde.";
    }
    render();
    return ok({ gemeldet: augen });
  }

  function melden() {
    return meldenVon(meinIndex());
  }

  function naechste() {
    if (!spiel || spiel.status !== "runde") return fehler("aktion-nicht-erlaubt");
    if (online) return onlineAktion("naechste", {});
    spiel.geber = 1 - spiel.geber;
    neueRunde();
    endGemeldet = false;
    render();
    return ok({ runde: spiel.runde });
  }

  function reset() {
    if (!spiel || spiel.status !== "ende") return fehler("aktion-nicht-erlaubt");
    if (online) return onlineAktion("reset", {});
    const modus = spiel.modus;
    const stufe = spiel.stufe;
    starteLokal(modus, stufe);
    return ok({ modus: modus, stufe: stufe });
  }

  // ------------------------------------------------------------- Bot
  function botHoechste(karten) {
    let beste = karten[0];
    for (const k of karten.slice(1)) {
      const bT = farbe(beste) === spiel.trumpf;
      const kT = farbe(k) === spiel.trumpf;
      if (kT !== bT) {
        if (kT) beste = k;
        continue;
      }
      if (wert(k) > wert(beste)) beste = k;
    }
    return beste;
  }

  function botKosten(karte, trumpfZuschlag) {
    let kosten = punkte(karte) * 10 + wert(karte);
    if (farbe(karte) === spiel.trumpf) kosten += trumpfZuschlag;
    return kosten;
  }

  function botGuenstigste(karten, trumpfZuschlag) {
    let beste = karten[0];
    for (const k of karten.slice(1)) {
      if (botKosten(k, trumpfZuschlag) < botKosten(beste, trumpfZuschlag)) beste = k;
    }
    return beste;
  }

  function botGewinnt(lead, karte) {
    const leadT = farbe(lead) === spiel.trumpf;
    const kT = farbe(karte) === spiel.trumpf;
    if (kT && !leadT) return true;
    if (kT && leadT) return wert(karte) > wert(lead);
    if (leadT) return false;
    return farbe(karte) === farbe(lead) && wert(karte) > wert(lead);
  }

  function botErlaubte(sitz) {
    return spiel.spieler[sitz].hand.filter((k) => karteErlaubt(spiel, sitz, k));
  }

  function ansagbarFuer(p) {
    if (!p || !Array.isArray(p.hand)) return [];
    if (online && Array.isArray(p.ansagbar)) return p.ansagbar.slice();
    const out = [];
    const angesagt = Array.isArray(p.angesagt) ? p.angesagt : [false, false, false, false];
    for (let f = 0; f < 4; f++) {
      if (angesagt[f]) continue;
      let k = false, d = false;
      for (const karte of p.hand) {
        if (farbe(karte) !== f) continue;
        if (wert(karte) === 13) k = true;
        if (wert(karte) === 12) d = true;
      }
      if (k && d) out.push(f);
    }
    return out;
  }

  function botAnsagbar(sitz) {
    const p = spiel.spieler[sitz];
    const out = [];
    for (let f = 0; f < 4; f++) {
      if (p.angesagt[f]) continue;
      let k = false, d = false;
      for (const karte of p.hand) {
        if (farbe(karte) !== f) continue;
        if (wert(karte) === 13) k = true;
        if (wert(karte) === 12) d = true;
      }
      if (k && d) out.push(f);
    }
    return out;
  }

  function botAuftrag() {
    if (!spiel || spiel.status !== "spiel" || !spiel.spieler[spiel.zug].bot) return null;
    const sitz = spiel.zug;
    const p = spiel.spieler[sitz];
    const stufe = spiel.stufe;
    if (p.augen + p.ansage >= SechsundsechzigRegeln.ziel) return { aktion: "melden" };
    if (spiel.tisch.length === 0) {
      if (spiel.ansagePflicht < 0) {
        const ansagbar = botAnsagbar(sitz);
        if (ansagbar.length) {
          if (stufe !== "leicht" || Math.random() < 0.5) {
            let farbeWahl = ansagbar[0];
            if (ansagbar.indexOf(spiel.trumpf) >= 0) farbeWahl = spiel.trumpf;
            return { aktion: "heiraten", farbe: farbeWahl };
          }
        }
        if (stufe === "schwer" && !spiel.gesperrt && spiel.talon.length > 1 &&
            p.augen + p.ansage >= 40) {
          const hatAss = p.hand.some((k) => farbe(k) === spiel.trumpf && wert(k) === 14);
          const hatZehn = p.hand.some((k) => farbe(k) === spiel.trumpf && wert(k) === 10);
          if (hatAss && hatZehn) return { aktion: "sperren" };
        }
      }
    }
    const erlaubt = botErlaubte(sitz);
    if (!erlaubt.length) return null;
    if (spiel.tisch.length === 0) {
      if (stufe === "leicht") return { aktion: "spielen", karte: erlaubt[Math.floor(Math.random() * erlaubt.length)] };
      if (stufe === "mittel") return { aktion: "spielen", karte: botHoechste(erlaubt) };
      const trumps = p.hand.filter((k) => farbe(k) === spiel.trumpf);
      const hatAss = trumps.some((k) => wert(k) === 14);
      const hatZehn = trumps.some((k) => wert(k) === 10);
      if (hatAss && hatZehn || trumps.length >= 3) {
        return { aktion: "spielen", karte: botHoechste(erlaubt) };
      }
      const fehl = erlaubt.filter((k) => farbe(k) !== spiel.trumpf);
      return { aktion: "spielen", karte: fehl.length ? botHoechste(fehl) : botHoechste(erlaubt) };
    }

    const lead = spiel.tisch[0].karte;
    const gewinner = erlaubt.filter((k) => botGewinnt(lead, k));
    const letzter = spiel.spieler[0].hand.length <= 1 && spiel.spieler[1].hand.length <= 1;
    if (!gewinner.length) return { aktion: "spielen", karte: botGuenstigste(erlaubt, 100) };
    if (stufe === "schwer" && !letzter && punkte(lead) < 10) {
      const ohneTrumpf = erlaubt.filter((k) => farbe(k) !== spiel.trumpf);
      if (ohneTrumpf.length) return { aktion: "spielen", karte: botGuenstigste(ohneTrumpf, 100) };
    }
    return { aktion: "spielen", karte: botGuenstigste(gewinner, 0) };
  }

  function planeBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online || pausiert || passOffen || !spiel || spiel.status !== "spiel") return;
    const p = spiel.spieler[spiel.zug];
    if (!p || !p.bot) return;
    botTimer = setTimeout(() => {
      botTimer = 0;
      if (online || pausiert || passOffen || !spiel || spiel.status !== "spiel") return;
      if (!spiel.spieler[spiel.zug] || !spiel.spieler[spiel.zug].bot) return;
      const a = botAuftrag();
      if (!a) return;
      if (a.aktion === "spielen") spieleKarte(a.karte, true);
      else if (a.aktion === "heiraten") heiraten(a.farbe);
      else if (a.aktion === "sperren") sperren();
      else if (a.aktion === "melden") meldenVon(spiel.zug);
    }, 450);
  }

  // ------------------------------------------------------------- Anzeige
  function zeige(id, an) {
    const el = $(id);
    if (el) el.hidden = !an;
  }

  function karteHtml(karte, zusatz, alsKnopf) {
    const f = farbe(karte);
    const rot = f === 0 || f === 1 ? " rot" : "";
    const tag = alsKnopf ? "button" : "div";
    const typ = alsKnopf ? ' type="button"' : "";
    return "<" + tag + typ + ' class="karte' + rot + (zusatz || "") + '" data-karte="' + Number(karte) + '">' +
      TGKarten.html(RANGNAMEN[wert(karte)], FARBEN[f]) + "</" + tag + ">";
  }

  function zeichneStart() {
    zeige("start", true); zeige("spiel", false); zeige("wertung", false);
    const onlineGewaehlt = online || wahl.modus === "online";
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern || online;
    const stufe = $("stufeFeld");
    if (stufe) stufe.hidden = onlineGewaehlt || wahl.modus !== "bot";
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
        ? "Du gegen einen Computer (" + wahl.stufe + ")."
        : "Zwei Menschen am selben Gerät mit Übergabe.");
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
          ? "Online gegen Mitspieler. Der Connector lädt Spieler aus dem Raum ein; das Spiel startet, sobald ihr zu zweit seid."
          : "Online gegen Mitspieler. Raum und Einladung verwaltet der Connector; das Spiel startet, sobald ihr zu zweit seid.";
      }
    }
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", (onlineGewaehlt ? "online" : wahl.modus) === b.dataset.modus ? "true" : "false");
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stufe === wahl.stufe ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
  }

  function spielerZeile(p, i, g) {
    const ich = i === meinIndex();
    const dran = g.status === "spiel" && i === g.zug;
    const marken = [];
    if (i === g.geber) marken.push("gibt");
    if (dran && !g.tisch.length) marken.push("spielt aus");
    const anzahl = p.hand ? p.hand.length : (p.anzahl || 0);
    return '<div class="sitz' + (dran ? " dran" : "") + (ich ? " ich" : "") + '">' +
      '<div class="kopf"><span class="name">' + escapeHtml(p.name) + (ich ? " (du)" : "") + "</span>" +
      '<span class="info">' + (p.augen + p.ansage) + " Augen · " + p.rest + " Bummerl</span></div>" +
      '<div class="info">' + anzahl + " Karten · " + (p.stiche === 1 ? "1 Stich" : p.stiche + " Stiche") +
      (marken.length ? ' · <span style="color:var(--gold)">' + marken.join(" · ") + "</span>" : "") +
      "</div></div>";
  }

  function zeichneTisch() {
    zeige("start", false); zeige("lobby", false); zeige("spiel", true); zeige("wertung", false);
    $("btnPause").hidden = online;
    $("btnStop").hidden = online;
    $("btnEndeStart").hidden = true;
    $("fehlerSpiel").textContent = "";

    const meine = meineSpieler();
    const ichSitz = meinIndex();
    const binDran = spiel.zug === ichSitz;
    const fuehrt = binDran && spiel.tisch.length === 0;
    $("tischTitel").textContent = online ? "Online-Tisch" : "Einzelspieler";
    $("markeTrumpf").innerHTML = "Trumpf " + (spiel.trumpf >= 0 ? FARBEN[spiel.trumpf] : "–") +
      (spiel.trumpfKarte ? ' <span style="opacity:.75">(' + kartenName(spiel.trumpfKarte) + ")</span>" : "");
    $("markeTalon").textContent = "Talon " + spiel.talon.length;
    $("markeZwang").hidden = !zwang();
    $("markeZwang").textContent = spiel.gesperrt ? "Talon zu – Zwang" : "Talon leer – Zwang";

    $("mittetisch").innerHTML = spiel.tisch && spiel.tisch.length
      ? spiel.tisch.map((z) => karteHtml(z.karte, " klein2")).join("")
      : (() => { const n = spiel.spieler[spiel.zug] ? spiel.spieler[spiel.zug].name : "jemand"; return '<span class="leer">Noch kein Stich – ' + escapeHtml(n) + (n === "Du" ? " spielst" : " spielt") + " aus.</span>"; })();

    $("sitze").innerHTML = spiel.spieler.map((p, i) => spielerZeile(p, i, spiel)).join("");

    $("handTitel").textContent = "Deine Hand" + (fuehrt ? " – du spielst aus" : (binDran ? " – du bist dran" : ""));
    $("handAugen").textContent = meine ? "Stiche: " + meine.stiche + " · " +
      (meine.augen + meine.ansage) + " Augen" + (meine.ansage ? " (inkl. Ansage " + meine.ansage + ")" : "") : "";
    const hand = $("hand");
    hand.innerHTML = "";
    if (!passOffen && meine) {
      sortiereHand(meine.hand).forEach((karte) => {
        const spielbar = binDran && !pausiert && (online || !spiel.spieler[ichSitz].bot) &&
          karteErlaubt(spiel, ichSitz, karte);
        const el = document.createElement("button");
        el.type = "button";
        el.innerHTML = TGKarten.html(RANGNAMEN[wert(karte)], FARBEN[farbe(karte)]);
        el.className = "karte" + ((farbe(karte) === 0 || farbe(karte) === 1) ? " rot" : "") +
          (spielbar ? " spielbar" : "") + (spiel.ansagePflicht === farbe(karte) && binDran ? " gesagt" : "");
        el.dataset.karte = String(karte);
        el.disabled = !spielbar;
        if (spielbar) el.onclick = () => {
          const r = aktion("spielen", { karte: karte });
          if (!r.ok) $("fehlerSpiel").textContent = fehlerText(r);
        };
        hand.appendChild(el);
      });
    }
    if (!meine || !meine.hand.length) hand.innerHTML = '<span class="klein">' + (passOffen ? "Gerät weitergeben …" : "Keine Karten auf der Hand.") + "</span>";

    const aktionen = $("aktionen");
    aktionen.innerHTML = "";
    if (!pausiert && !passOffen && meine && fuehrt && spiel.ansagePflicht < 0) {
      ansagbarFuer(meine).forEach((f) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "still";
        b.textContent = "Ansage " + FARBEN[f] + " (" + (f === spiel.trumpf ? "40" : "20") + ")";
        b.onclick = () => {
          const r = aktion("heiraten", { farbe: f });
          if (!r.ok) $("fehlerSpiel").textContent = fehlerText(r);
        };
        aktionen.appendChild(b);
      });
      if (!spiel.gesperrt && spiel.talon.length > 1) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "still";
        b.textContent = "Talon zudrehen";
        b.onclick = () => {
          const r = aktion("sperren", {});
          if (!r.ok) $("fehlerSpiel").textContent = fehlerText(r);
        };
        aktionen.appendChild(b);
      }
    }
    if (!pausiert && !passOffen && meine && meine.augen + meine.ansage >= SechsundsechzigRegeln.ziel) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "66 melden";
      b.onclick = () => {
        const r = aktion("melden", {});
        if (!r.ok) $("fehlerSpiel").textContent = fehlerText(r);
      };
      aktionen.appendChild(b);
    }
    if (!aktionen.children.length) {
      aktionen.innerHTML = '<span class="klein">' + (passOffen ? "Gerät weitergeben …" : (binDran ? "Spiele eine Karte." : "Der andere ist am Zug.")) + "</span>";
    }
    $("note").textContent = spiel.note || "";
    if (online && onlineHinweis && Date.now() - onlineHinweisZeit < 10000) {
      $("fehlerSpiel").textContent = onlineHinweis;
    }
    renderPass();
  }

  function zeichneWertung() {
    zeige("start", false); zeige("lobby", false); zeige("spiel", false); zeige("wertung", true);
    const ende = spiel.status === "ende";
    $("wertungTitel").textContent = ende ? "Partie gewonnen" : "Runde " + spiel.runde;
    const e = spiel.ergebnis;
    let html = "";
    if (e) {
      const meiner = meinIndex();
      html += '<div class="klein">' + escapeHtml(GRUND_TEXT[e.grund] || e.grund) + " · " +
        e.punkte + " Punkt(e) für " + escapeHtml(spiel.spieler[e.sieger] ? spiel.spieler[e.sieger].name : "?") + "</div>";
      spiel.spieler.forEach((p, i) => {
        const gewonnen = i === e.sieger;
        html += '<div class="zeileWert"><span>' + escapeHtml(p.name) + (gewonnen ? " <b>· gewinnt</b>" : "") +
          "</span><span class=\"" + (gewonnen ? "plus" : "minus") + "\">" + e.augen[i] + " Augen · " +
          e.stiche[i] + " Stich(e) · " + e.rest[i] + " Bummerl</span></div>";
      });
      if (meiner >= 0 && e.sieger === meiner) html += '<p class="klein plus">Du hast die Runde gewonnen.</p>';
    }
    html += '<p class="note">' + escapeHtml(spiel.note || "") + "</p>";
    $("wertungInhalt").innerHTML = html;
    $("btnWeiter").hidden = ende;
    $("btnNeu").hidden = !ende;
    $("btnEndeStart").hidden = online || !ende;
    $("fehlerWertung").textContent = "";
    if (online && onlineHinweis && Date.now() - onlineHinweisZeit < 10000) $("fehlerWertung").textContent = onlineHinweis;
  }

  function renderPass() {
    if (!passOffen || !spiel || online || spiel.status !== "spiel") {
      zeige("passBlatt", false);
      return;
    }
    const naechster = spiel.spieler[spiel.zug] ? spiel.spieler[spiel.zug].name : "den nächsten Spieler";
    $("passName").textContent = "Gib das Gerät an " + (naechster === "Du" ? "dich" : naechster) + " weiter.";
    zeige("passBlatt", true);
  }

  // Klang-Schlüssel: ändert sich mit jedem echten Zug, nicht mit Auswahl oder Anzeige.
  function zugSchluessel() {
    if (!spiel) return "";
    return [
      spiel.status, spiel.runde, spiel.zug, spiel.geber, spiel.vorhand,
      spiel.trumpf, spiel.talon ? spiel.talon.length : 0, spiel.gesperrt ? 1 : 0,
      spiel.tisch.map((z) => z.von + ":" + z.karte).join(","),
      spiel.spieler.map((p) => (p.hand ? p.hand.length : 0) + "/" + (p.anzahl || 0) + "/" +
        p.stiche + "/" + p.augen + "/" + p.ansage).join(",")
    ].join("|");
  }
  function render() {
    if (window.Kartensound) Kartensound.zug(zugSchluessel());
    const regelnFeld = $("regeln");
    if (regelnFeld) regelnFeld.hidden = !spiel;
    if (!spiel && !online) {
      zeige("pauseBlatt", false);
      zeige("passBlatt", false);
      zeichneStart();
      return;
    }
    zeige("start", false);
    zeige("pauseBlatt", !!pausiert && !!spiel && spiel.status === "spiel" && !online);
    if (online && (!spiel || spiel.status === "invited")) {
      zeichneStart();
      return;
    }
    if (spiel.status === "runde" || spiel.status === "ende") {
      zeichneWertung();
      if (spiel.status === "ende" && !endGemeldet) {
        endGemeldet = true;
        const meiner = meinIndex();
        const siegerIndex = spiel.spieler.findIndex((p) => p.name === spiel.sieger);
        const gewonnen = meiner >= 0 && siegerIndex === meiner;
        emit("ende", {
          grund: gewonnen ? "gewonnen" : "verloren",
          punkte: meiner >= 0
            ? spiel.spieler[meiner].augen + spiel.spieler[meiner].ansage
            : 0,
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
    const meine = meineSpieler();
    const basis = {
      laeuft: !!(spiel && spiel.status === "spiel"),
      pausiert: pausiert, tick: tick, level: 1, punkte: 0, extras: [],
      startbildschirm: !spiel || (online && spiel.status === "invited"), spielerzahl: 2,
      modus: online ? "online" : (spiel ? spiel.modus : wahl.modus),
      stufe: spiel ? spiel.stufe : wahl.stufe, stil: stil, online: online,
      status: spiel ? spiel.status : "start", you: meinIndex()
    };
    if (!spiel) return basis;
    return Object.assign(basis, {
      runde: spiel.runde, geber: spiel.geber, vorhand: spiel.vorhand,
      trumpf: spiel.trumpf, trumpfKarte: spiel.trumpfKarte,
      talonRest: spiel.talon.length, gesperrt: spiel.gesperrt, zwang: zwang(),
      zug: spiel.zug, hand: meine ? sortiereHand(meine.hand) : [],
      tisch: spiel.tisch.map((z) => ({ karte: z.karte, von: z.von })),
      note: spiel.note || "", ansagePflicht: spiel.ansagePflicht,
      ergebnis: spiel.ergebnis ? kopie(spiel.ergebnis) : null,
      sieger: spiel.sieger || "",
      spieler: spiel.spieler.map((p) => ({
        id: p.id, name: p.name, hand: p === meine ? sortiereHand(p.hand) : [],
        anzahl: p.hand.length, stiche: p.stiche, augen: p.augen, ansage: p.ansage,
        rest: p.rest, bot: !!p.bot,
        ansagbar: p === meine ? ansagbarFuer(p) : []
      })),
      startbildschirm: !!(online && spiel && spiel.status === "invited")
    });
  }

  function einstellungen() {
    return {
      version: VERSION, modi: ["bot", "online"], modus: online ? "online" : wahl.modus,
      stufe: wahl.stufe, stufen: STUFEN.slice(), spielerzahl: 2,
      spielerzahlen: [2], stil: stil, stile: STILE.slice(),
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
    if (spiel && spiel.status === "spiel" && !nurStil) return fehler("spiel-laeuft");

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
      passOffen = false;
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
    const anzahl = konfig.spielerzahl !== undefined ? konfig.spielerzahl : 2;
    if (anzahl !== 2) return fehler("spielerzahl-muss-2-sein");
    if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
    if (nurStil) return ok({ stil: stil });
    onlineBeenden();
    wahl.modus = modus;
    wahl.stufe = stufe;
    starteLokal(modus, stufe);
    return ok({ modus: modus, stufe: stufe, spielerzahl: 2, stil: stil });
  }

  function startbildschirm() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online) {
      const warImRahmen = imConnectorRahmen();
      online = false;
      onlineInfo = null;
      spiel = null;
      if (warImRahmen) meldeConnector({ tg: "spiel", art: "verlassen", hinweis: "Sechsundsechzig geschlossen." });
    }
    spiel = null;
    if (wahl.modus === "online") wahl.modus = "bot";
    pausiert = false;
    passOffen = false;
    letzterPassSitz = -1;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick = 0;
    render();
    return ok();
  }

  function stop() { return startbildschirm(); }

  function pause() {
    if (!spiel || spiel.status !== "spiel") return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    botTimer = 0;
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!spiel || spiel.status !== "spiel") return fehler("spiel-laeuft-nicht");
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
      passOffen = false;
      render();
      return ok();
    }
    const meineId = onlineInfo && onlineInfo.id;
    const spieler = (Array.isArray(g.spieler) ? g.spieler : []).map((p) => ({
      id: p.id, name: p.name, hand: Array.isArray(p.hand) ? p.hand.slice() : [],
      anzahl: p.anzahl || 0, stiche: p.stiche || 0, augen: p.augen || 0,
      ansage: p.ansage || 0, rest: p.rest || 0, bot: !!p.bot,
      ansagbar: Array.isArray(p.ansagbar) ? p.ansagbar.slice() : []
    }));
    spiel = {
      id: g.id || "", hostId: g.hostId || "", status: g.status || "invited",
      runde: g.runde || 0, geber: g.geber || 0, vorhand: g.vorhand || 0,
      trumpf: typeof g.trumpf === "number" ? g.trumpf : -1,
      trumpfKarte: g.trumpfKarte || 0, talon: new Array(Math.max(0, g.talonRest || 0)),
      gesperrt: !!g.gesperrt, sperrer: -1, gegnerSticheBeimSperren: 0,
      spieler: spieler, zug: typeof g.zug === "number" ? g.zug : -1,
      tisch: Array.isArray(g.tisch) ? g.tisch.map((z) => ({ karte: z.karte, von: z.von })) : [],
      ansagePflicht: typeof g.ansagePflicht === "number" ? g.ansagePflicht : -1,
      note: g.note || "", sieger: g.sieger || "", ergebnis: g.ergebnis ? kopie(g.ergebnis) : null,
      modus: "online", stufe: g.botStufe || wahl.stufe, online: true,
      you: spieler.findIndex((p) => p.id === meineId)
    };
    // talon ist nur eine Platzhalterliste für die Anzeige; die Zahl bleibt exakt.
    spiel.talon = new Array(Math.max(0, Number(g.talonRest) || 0));
    pausiert = false;
    passOffen = false;
    render();
    return ok();
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) {
      return fehler("daten-muessen-objekt-sein");
    }
    const erlaubt = ["spielen", "heiraten", "sperren", "melden", "naechste", "reset", "stand"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "stand") return standUebernehmen(daten, daten.hinweis);
    if (online) {
      if (name === "stand") return fehler("aktion-nicht-erlaubt");
      if (["spielen", "heiraten", "sperren", "melden", "naechste", "reset"].indexOf(name) < 0) {
        return fehler("unbekannte-aktion");
      }
      return onlineAktion(name, daten);
    }
    if (name === "spielen") return spieleKarte(Number(daten.karte), false);
    if (name === "heiraten") return heiraten(Number(daten.farbe));
    if (name === "sperren") return sperren();
    if (name === "melden") return melden();
    if (name === "naechste") return naechste();
    if (name === "reset") return reset();
    return fehler("aktion-nicht-erlaubt");
  }

  // ------------------------------------------------------------- Bedienung
  function onlineStarten() {
    // Online gibt es keine eigene Tischverwaltung: Der Connector öffnet seine
    // vorhandene Einladung für Spieler aus dem Raum.
    if (online || imConnectorRahmen()) {
      meldeConnector({ tg: "sechsundsechzig", art: "einladen" });
      return;
    }
    window.location.href = "/connector?spiel=sechsundsechzig&online=1";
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
      b.addEventListener("click", () => {
        wahl.stufe = b.dataset.stufe;
        render();
      });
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
      const r = start({ modus: wahl.modus, stufe: wahl.stufe, spielerzahl: 2 });
      if (!r.ok) $("fehlerStart").textContent = "Das Spiel konnte nicht gestartet werden: " + fehlerText(r);
    });
    $("btnPause").addEventListener("click", () => pause());
    $("btnStop").addEventListener("click", () => stop());
    $("btnWeiterSpielen").addEventListener("click", () => resume());
    $("btnPauseStop").addEventListener("click", () => { pausiert = false; stop(); });
    $("btnPassWeiter").addEventListener("click", () => {
      passOffen = false;
      letzterPassSitz = spiel ? spiel.zug : -1;
      render();
    });
    $("btnWeiter").addEventListener("click", () => {
      const r = aktion("naechste", {});
      if (!r.ok) $("fehlerWertung").textContent = fehlerText(r);
    });
    $("btnNeu").addEventListener("click", () => {
      const r = aktion("reset", {});
      if (!r.ok) $("fehlerWertung").textContent = fehlerText(r);
    });
    $("btnEndeStart").addEventListener("click", () => stop());
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!$("pauseBlatt").hidden) { resume(); return; }
      if (!$("passBlatt").hidden) {
        passOffen = false;
        letzterPassSitz = spiel ? spiel.zug : -1;
        render();
      }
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
  window.Sechsundsechzig = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
