/* ===========================================================================
   POKER (TEXAS HOLD'EM) – Schnittstelle 2.0
   Lokale Regeln, Startbildschirm, Bots und Hotseat liegen hier. Online führt
   der Go-Server den Stand; der Connector schiebt ihn über aktion("stand")
   herein. Das Spiel ruft selbst kein /api/ auf und liest keinen Raum aus der
   Adresse.

   Varianten: "klassisch" und "strip". Beide nutzen dieselbe Poker-Engine.
   Strip-Poker ergänzt nur die virtuelle Garderobe und eigene Spielziele.

   Aktionen: fold, check, call, raise {betrag}, allin, naechste, reset,
             aussteigen.
   Online zusätzlich: create, beitreten, start, stand.
   =========================================================================== */
(function () {
  "use strict";

  // Eigene Bot-Namen dieses Spiels (keine gemeinsame Datei, kein Connector).
  const BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Busenwunder|Kurvenwunder|Schürzenjäger|Lustmolch|Fummel-Vroni|Nippel-Norbert|Betthupferl|Pralle-Resi|Sitzpinkler|Pantoffelheld|Schmuddelkind|Lustknabe".split("|");
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt);
    const besetzt = new Set((belegt || []).map(n => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter(n => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName
    ? TGBotNamen.connectorName("") : "") || "Du";
  const VERSION = "2.1.0";
  const STILE = ["normal", "maedchen", "buben"];
  const START_CHIPS = 1000;
  const KLEINER_BLIND = 10;
  const GROSSER_BLIND = 20;
  const SCHRITT = 10;
  const MAX_SPIELER = 6;

  const VARIANTEN = ["klassisch", "strip"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const STUFEN_TEXT = { leicht: "Anfänger", mittel: "Fortgeschritten", schwer: "Profi" };
  const TYPEN = ["taktiker", "draufgaenger", "vorsichtig", "bluffer", "passiv"];
  const TYPEN_TEXT = {
    taktiker: "Taktiker", draufgaenger: "Draufgänger", vorsichtig: "Vorsichtig",
    bluffer: "Bluffer", passiv: "Gemütlich"
  };
  const KLEIDUNG_ITEMS = [
    { id: "jacke", name: "Jacke", kurz: "Jacke", icon: "🧥" },
    { id: "oberteil", name: "Oberteil", kurz: "Top", icon: "👕" },
    { id: "strümpfe", name: "Strümpfe", kurz: "Strümpfe", icon: "🧦" },
    { id: "hose", name: "Hose/Rock", kurz: "Hose", icon: "👖" },
    { id: "schuhe", name: "Schuhe", kurz: "Schuhe", icon: "👟" },
    { id: "accessoire", name: "Accessoire", kurz: "Acc.", icon: "🎀" }
  ];
  const KLEIDUNG_MAP = {};
  KLEIDUNG_ITEMS.forEach((x) => { KLEIDUNG_MAP[x.id] = x; });
  const KLEIDUNG_STANDARD = KLEIDUNG_ITEMS.map((x) => x.id);
  const REIHENFOLGE_PRESETS = {
    standard: KLEIDUNG_STANDARD.slice(),
    hausordnung: ["jacke", "schuhe", "strümpfe", "hose", "oberteil", "accessoire"],
    laessig: ["jacke", "oberteil", "hose", "strümpfe", "schuhe", "accessoire"],
    umgekehrt: ["accessoire", "schuhe", "hose", "strümpfe", "oberteil", "jacke"]
  };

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
  let ziel = 0;
  let botTimer = 0;
  let autoTimer = 0;
  let endGemeldet = false;
  let onlineHinweis = "";
  let onlineHinweisZeit = 0;
  let stil = "normal";
  let stilExtern = false;
  let kleidungVorher = {};

  function neueGegnerListe() {
    return Array.from({ length: MAX_SPIELER - 1 }, (_, i) => ({
      stufe: "mittel", typ: TYPEN[i % TYPEN.length]
    }));
  }

  let wahl = {
    modus: "bot", stufe: "mittel", spielerzahl: 3, stil: "normal",
    variante: "klassisch", ziel: "chips", zielwert: 3,
    kleidungMax: 6, reihenfolge: KLEIDUNG_STANDARD.slice(),
    gegner: neueGegnerListe()
  };

  // ------------------------------------------------------------- Grundwerte
  function euro(cent) {
    if (cent == null) return "—";
    const v = Math.max(0, Math.round(Number(cent) || 0));
    return (v / 100).toFixed(2).replace(".", ",") + " €";
  }

  function schrittFuer(g) {
    const s = g && Number.isFinite(Number(g.schritt)) ? Number(g.schritt) : 0;
    return s > 0 ? s : SCHRITT;
  }

  function blindsFuer(g) {
    const b = g && Array.isArray(g.blinds) && g.blinds.length >= 2 ? g.blinds : null;
    let klein = b ? Number(b[0]) : KLEINER_BLIND;
    let gross = b ? Number(b[1]) : GROSSER_BLIND;
    if (!Number.isFinite(klein) || klein <= 0) klein = KLEINER_BLIND;
    if (!Number.isFinite(gross) || gross < klein) gross = Math.max(klein, GROSSER_BLIND);
    return [klein, gross];
  }

  function startChipsFuer(g) {
    const n = g && Number.isFinite(Number(g.startChips)) ? Number(g.startChips) : 0;
    return n > 0 ? n : START_CHIPS;
  }

  function chipKurz(c) {
    const n = Math.max(0, Math.round(Number(c) || 0));
    return n < 100 ? n + " ct" : euro(n);
  }

  function kleidungName(id) {
    return KLEIDUNG_MAP[id] ? KLEIDUNG_MAP[id].name : String(id || "");
  }

  function kleidungIcon(id) {
    return KLEIDUNG_MAP[id] ? KLEIDUNG_MAP[id].icon : "•";
  }

  function reihenfolgeNormalisieren(roh) {
    let liste = roh;
    if (typeof liste === "string") {
      if (hat(REIHENFOLGE_PRESETS, liste)) liste = REIHENFOLGE_PRESETS[liste].slice();
      else liste = liste.split(",").map((x) => x.trim()).filter(Boolean);
    }
    if (!Array.isArray(liste)) return { fehler: "reihenfolge-muss-liste-sein" };
    const out = [];
    for (const rohId of liste) {
      const id = String(rohId || "").trim().toLowerCase();
      if (!hat(KLEIDUNG_MAP, id)) return { fehler: "unbekanntes-kleidungsstueck", stueck: rohId };
      if (out.indexOf(id) < 0) out.push(id);
    }
    if (!out.length) return { fehler: "reihenfolge-muss-liste-sein" };
    return { reihenfolge: out };
  }

  function varianteVon(g) {
    return g && g.variante === "strip" ? "strip" : "klassisch";
  }

  function konfigHinweis(g) {
    const blinds = blindsFuer(g);
    let text = "Jeder beginnt mit " + euro(startChipsFuer(g)) + ". Kleiner Blind " + chipKurz(blinds[0]) +
      ", großer Blind " + chipKurz(blinds[1]) + " · Schritt " + chipKurz(schrittFuer(g)) + ".";
    if (varianteVon(g) === "strip") {
      const anzahl = Array.isArray(g.reihenfolge) ? Math.min(Number(g.kleidungMax) || 6, g.reihenfolge.length) : 6;
      text += " Strip-Poker: " + anzahl + " virtuelle Kleidungsstücke, Abgabe von außen nach innen.";
    }
    return text;
  }

  function regelnAktualisieren(g) {
    const chips = startChipsFuer(g);
    const blinds = blindsFuer(g);
    const schritt = schrittFuer(g);
    const start = document.getElementById("regelStart");
    if (start) start.innerHTML = "<b>Startgeld:</b> Jeder bekommt " + euro(chips) + " (" + chips +
      " Chips). Gesetzt wird in Schritten von " + chipKurz(schritt) + ", kleiner Blind " + chipKurz(blinds[0]) +
      ", großer Blind " + chipKurz(blinds[1]) + ".";
    const setzen = document.getElementById("regelSetzen");
    if (setzen) setzen.innerHTML = "<b>Setzen:</b> Reihum kannst du <b>passen</b>, <b>schieben</b> (ohne Einsatz, wenn niemand vor dir gesetzt hat), " +
      "<b>mitgehen</b> oder <b>erhöhen</b>. Wer erhöht, setzt mindestens " + chipKurz(schritt) + " mehr als der höchste Einsatz.";
    const stripRegel = document.getElementById("regelStrip");
    if (stripRegel) stripRegel.hidden = varianteVon(g) !== "strip";
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"]/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
    }[c]));
  }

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
    if (!spiel || spiel.modus === "online") spiel = null;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    if (wahl.modus === "online") wahl.modus = "bot";
    if (warOnline) meldeConnector({ tg: "poker", art: "lokal" });
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("poker:" + name, { detail: detail || {} }));
    } catch (e) { /* alte Browser ohne CustomEvent-Konstruktor */ }
  }

  function satz(name, du, er) {
    return name === "Du" ? du : name + " " + er;
  }

  function stilAusZentral(wert) {
    return wert === "maedchen" || wert === "buben" ? wert : "normal";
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

  // ------------------------------------------------------------- Karten
  function pokerDeck() {
    const raenge = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
    const deck = [];
    ["s", "h", "d", "c"].forEach((farbe) => raenge.forEach((rang) => deck.push(rang + farbe)));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  const pokerRang = (karte) => PokerRegeln.rang(karte);
  const pokerWert5 = (karten) => PokerRegeln.wert5(karten);
  const pokerBest = (karten) => PokerRegeln.best(karten);

  const HAND_NAMEN = [
    "Hohe Karte", "Ein Paar", "Zwei Paare", "Drilling", "Straße",
    "Flush", "Full House", "Vierling", "Straight Flush"
  ];
  function pokerHandName(karten) {
    if (!Array.isArray(karten) || karten.length < 5) return "";
    const wert = pokerBest(karten);
    const kat = Math.floor(wert / 1048576);
    if (kat === 8) {
      const hoch = Math.floor((wert % 1048576) / 65536);
      if (hoch === 14) return "Royal Flush";
    }
    return HAND_NAMEN[kat] || "Hand";
  }

  function neuerSpieler(id, name, istBot, chips, optionen) {
    const start = Number.isFinite(Number(chips)) && Number(chips) > 0 ? Number(chips) : START_CHIPS;
    const o = optionen || {};
    return {
      id: id, name: name, chips: start, einsatz: 0, gesetzt: 0,
      hand: [], raus: false, allIn: false,
      gezeigt: false, gehandelt: false, bot: !!istBot,
      stufe: istBot ? (o.stufe || "mittel") : "",
      typ: istBot ? (o.typ || "taktiker") : "",
      kleidung: [], kleidungStart: 0, rundenGewonnen: 0, verloren: 0,
      ausgestiegen: false
    };
  }

  function pokerSitz(g, id) {
    return g.spieler.findIndex((p) => p.id === id);
  }

  function pokerAktiv(g) {
    return g.spieler.filter((p) => !p.raus).length;
  }

  function pokerAktiveSpieler(g) {
    return g.spieler.filter((p) => !p.ausgestiegen).length;
  }

  function pokerMitChips(g) {
    return g.spieler.filter((p) => p.chips > 0).length;
  }

  function pokerNaechster(g, von) {
    const n = g.spieler.length;
    for (let i = 1; i <= n; i++) {
      const k = (von + i) % n;
      const p = g.spieler[k];
      if (p.ausgestiegen) continue;
      if (p.chips > 0 || !p.raus) return k;
    }
    return von;
  }

  function pokerNaechsterZumSetzen(g, von) {
    const n = g.spieler.length;
    for (let i = 1; i <= n; i++) {
      const k = (von + i) % n;
      const p = g.spieler[k];
      if (p.raus || p.allIn || p.chips <= 0 || p.ausgestiegen) continue;
      if (p.einsatz < g.hoechster || !p.gehandelt) return k;
    }
    return -1;
  }

  function pokerLege(g, sitz, betrag) {
    if (betrag <= 0) return 0;
    const p = g.spieler[sitz];
    betrag = Math.min(betrag, p.chips);
    p.chips -= betrag;
    p.einsatz += betrag;
    p.gesetzt += betrag;
    if (p.chips === 0) p.allIn = true;
    if (p.einsatz > g.hoechster) g.hoechster = p.einsatz;
    return betrag;
  }

  function pokerNeueHand(g) {
    g.deck = pokerDeck();
    g.tisch = [];
    g.pot = 0;
    g.hoechster = 0;
    g.hand++;
    g.runde = "preflop";
    g.gewinner = "";
    g.letzteRunde = null;
    g.spieler.forEach((p) => {
      p.hand = [];
      p.einsatz = 0;
      p.gesetzt = 0;
      p.raus = p.chips <= 0 || !!p.ausgestiegen;
      p.allIn = false;
      p.gezeigt = false;
      p.gehandelt = false;
    });

    for (let runde = 0; runde < 2; runde++) {
      for (let sitz = 0; sitz < g.spieler.length; sitz++) {
        const k = (g.dealer + 1 + sitz) % g.spieler.length;
        if (g.spieler[k].raus) continue;
        g.spieler[k].hand.push(g.deck.shift());
      }
    }

    const klein = pokerNaechster(g, g.dealer);
    const gross = pokerNaechster(g, klein);
    const blinds = blindsFuer(g);
    pokerLege(g, klein, blinds[0]);
    pokerLege(g, gross, blinds[1]);
    g.amZug = pokerNaechster(g, gross);
    const p = g.spieler[g.amZug];
    if (!p || p.raus || p.allIn) {
      const naechster = pokerNaechsterZumSetzen(g, gross);
      if (naechster < 0) {
        pokerWeiter(g);
        return;
      }
      g.amZug = naechster;
    }
    g.note = "Neue Hand – " + g.spieler[klein].name + " setzt " + chipKurz(blinds[0]) + ", " +
      g.spieler[gross].name + " " + chipKurz(blinds[1]) + ". " +
      (g.spieler[g.amZug].name === "Du" ? "Du bist dran." : g.spieler[g.amZug].name + " ist dran.");
  }

  function pokerWeiter(g) {
    g.spieler.forEach((p) => {
      g.pot += p.einsatz;
      p.einsatz = 0;
      p.gehandelt = false;
    });
    g.hoechster = 0;
    if (pokerAktiv(g) <= 1) {
      pokerShowdown(g);
      return;
    }
    if (g.runde === "preflop") {
      g.runde = "flop"; pokerGebeTisch(g, 3);
    } else if (g.runde === "flop") {
      g.runde = "turn"; pokerGebeTisch(g, 1);
    } else if (g.runde === "turn") {
      g.runde = "river"; pokerGebeTisch(g, 1);
    } else {
      pokerShowdown(g);
      return;
    }
    g.amZug = pokerNaechster(g, g.dealer);
    const p = g.spieler[g.amZug];
    if (!p || p.raus || p.allIn || p.ausgestiegen) {
      pokerWeiter(g);
      return;
    }
    g.note = "Nächste Straße: " + pokerStrassenName(g.runde) + " – " +
      (g.spieler[g.amZug].name === "Du" ? "Du beginnst." : g.spieler[g.amZug].name + " beginnt.");
  }

  function pokerGebeTisch(g, anzahl) {
    for (let i = 0; i < anzahl && g.deck.length > 0; i++) g.tisch.push(g.deck.shift());
  }

  function pokerStrassenName(runde) {
    return { preflop: "die ersten zwei Karten", flop: "der Flop", turn: "der Turn", river: "der River" }[runde] || runde;
  }

  function pokerZielWert(g) {
    const n = Number(g && g.zielwert) || 0;
    if (n > 0) return n;
    if (g && g.ziel === "runden") return 5;
    if (g && g.ziel === "siege") return 3;
    return 0;
  }

  function pokerZielErreicht(g) {
    const zielArt = g.ziel || (g.variante === "strip" ? "kleidung" : "chips");
    if (zielArt === "kleidung" && g.variante === "strip") {
      const ohne = g.spieler.filter((p) => !p.ausgestiegen && (p.kleidungStart || 0) > 0 &&
        Array.isArray(p.kleidung) && p.kleidung.length === 0);
      if (ohne.length) {
        g.status = "ende";
        const uebrige = g.spieler.filter((p) => !p.ausgestiegen).slice().sort((a, b) =>
          (b.kleidung ? b.kleidung.length : 0) - (a.kleidung ? a.kleidung.length : 0) || b.chips - a.chips);
        const sieger = uebrige[0];
        g.gewinner = sieger ? sieger.name : "";
        const namen = ohne.map((p) => p.name);
        const verb = namen.length === 1 ? (namen[0] === "Du" ? " hast" : " hat") : " haben";
        g.note += " " + namen.join(" und ") + verb +
          " alle Kleidungsstücke verloren – die Partie ist beendet.";
        if (g.gewinner) g.note += g.gewinner === "Du" ? " Du gewinnst." : " " + g.gewinner + " gewinnt.";
        return true;
      }
    }
    if (zielArt === "siege") {
      const zw = pokerZielWert(g);
      const sieger = g.spieler.find((p) => !p.ausgestiegen && (p.rundenGewonnen || 0) >= zw);
      if (sieger) {
        g.status = "ende";
        g.gewinner = sieger.name;
        g.note += sieger.name === "Du"
          ? " Du gewinnst die Partie mit " + sieger.rundenGewonnen + " gewonnenen Runden."
          : " " + sieger.name + " gewinnt die Partie mit " + sieger.rundenGewonnen + " gewonnenen Runden.";
        return true;
      }
    }
    if (zielArt === "runden") {
      const zw = pokerZielWert(g);
      if ((g.rundenGespielt || 0) >= zw) {
        g.status = "ende";
        const rang = g.spieler.filter((p) => !p.ausgestiegen).slice().sort((a, b) =>
          (b.rundenGewonnen || 0) - (a.rundenGewonnen || 0) || b.chips - a.chips);
        const oben = rang[0];
        const gleich = rang.length > 1 && (rang[0].rundenGewonnen || 0) === (rang[1].rundenGewonnen || 0);
        if (gleich) {
          g.gewinner = "Gleichstand";
          g.note += " Nach " + zw + " Runden Gleichstand an der Spitze.";
        } else if (oben) {
          g.gewinner = oben.name;
          g.note += " Nach " + zw + " Runden gewinnt " + (oben.name === "Du" ? "du" : oben.name) +
            " mit " + (oben.rundenGewonnen || 0) + " Runden.";
        }
        return true;
      }
    }
    return false;
  }

  function pokerShowdown(g) {
    g.spieler.forEach((p) => { g.pot += p.einsatz; p.einsatz = 0; });
    g.runde = "showdown";
    const werte = g.spieler.map(() => 0);
    g.spieler.forEach((p, i) => {
      if (p.raus || p.ausgestiegen) return;
      p.gezeigt = true;
      werte[i] = pokerBest(p.hand.concat(g.tisch));
    });

    const stufen = [];
    g.spieler.forEach((p) => { if (p.gesetzt > 0) stufen.push(p.gesetzt); });
    stufen.sort((a, b) => a - b);
    const gewinne = {};
    let vorher = 0;
    stufen.forEach((stufe) => {
      if (stufe <= vorher) return;
      let summe = 0;
      const teilnehmer = [];
      g.spieler.forEach((p, i) => {
        if (p.gesetzt < stufe) return;
        summe += stufe - vorher;
        if (!p.raus && !p.ausgestiegen) teilnehmer.push(i);
      });
      vorher = stufe;
      if (summe === 0 || teilnehmer.length === 0) return;
      let best = -1;
      let sieger = [];
      teilnehmer.forEach((i) => {
        if (werte[i] > best) {
          best = werte[i]; sieger = [i];
        } else if (werte[i] === best) sieger.push(i);
      });
      const anteil = Math.floor(summe / sieger.length);
      let rest = summe - anteil * sieger.length;
      sieger.forEach((i, k) => {
        g.spieler[i].chips += anteil + (k === 0 ? rest : 0);
        gewinne[i] = (gewinne[i] || 0) + anteil + (k === 0 ? rest : 0);
      });
    });

    g.pot = 0;
    const beschreibung = Object.keys(gewinne).map(Number)
      .sort((a, b) => gewinne[b] - gewinne[a])
      .map((i) => satz(g.spieler[i].name, "Du gewinnst ", "gewinnt ") + euro(gewinne[i]));

    // Rundenwertung: bester Blattwert unter den verbliebenen Spielern.
    let bestWert = -1;
    let rundenSieger = [];
    g.spieler.forEach((p, i) => {
      if (p.raus || p.ausgestiegen) return;
      if (werte[i] > bestWert) {
        bestWert = werte[i]; rundenSieger = [i];
      } else if (werte[i] === bestWert) rundenSieger.push(i);
    });
    const gleichstand = rundenSieger.length > 1;
    const siegerSitz = rundenSieger.length === 1 ? rundenSieger[0] : -1;
    g.rundenGespielt = (g.rundenGespielt || 0) + 1;
    const lr = {
      hand: g.hand, nummer: g.rundenGespielt, gleichstand: gleichstand,
      siegerId: siegerSitz >= 0 ? g.spieler[siegerSitz].id : "",
      siegerName: siegerSitz >= 0 ? g.spieler[siegerSitz].name : "",
      gewinner: rundenSieger.map((i) => g.spieler[i].name),
      abgelegt: [], hinweis: ""
    };

    if (g.variante === "strip") {
      if (gleichstand) {
        lr.hinweis = "Gleichstand – es wird kein Kleidungsstück abgelegt.";
      } else if (siegerSitz >= 0) {
        const w = g.spieler[siegerSitz];
        w.rundenGewonnen = (w.rundenGewonnen || 0) + 1;
        g.spieler.forEach((p, i) => {
          if (i === siegerSitz || p.ausgestiegen) return;
          if (Array.isArray(p.kleidung) && p.kleidung.length) {
            const item = p.kleidung.shift();
            p.verloren = (p.verloren || 0) + 1;
            lr.abgelegt.push({ id: p.id, name: p.name, item: item, itemName: kleidungName(item) });
          }
        });
        const abgelegtText = lr.abgelegt.map((a) =>
          (a.name === "Du" ? "Du legst " : a.name + " legt ") + a.itemName + " ab").join(", ");
        lr.hinweis = w.name === "Du"
          ? "Du gewinnst die Runde und behältst deine Kleidung."
          : w.name + " gewinnt die Runde und behält Kleidung.";
        lr.hinweis += abgelegtText ? " " + abgelegtText + "." : " Niemand hatte noch ein Kleidungsstück zum Ablegen.";
      } else {
        lr.hinweis = "Keine Wertung – es wird kein Kleidungsstück abgelegt.";
      }
    } else {
      if (siegerSitz >= 0) {
        g.spieler[siegerSitz].rundenGewonnen = (g.spieler[siegerSitz].rundenGewonnen || 0) + 1;
      }
      if (gleichstand) lr.hinweis = "Gleichstand – der Pot wird geteilt.";
    }

    g.letzteRunde = lr;
    g.note = (beschreibung.length ? "Showdown – " + beschreibung.join(", ") + "." : "Showdown.") +
      (lr.hinweis ? " " + lr.hinweis : "");

    g.spieler.forEach((p) => { if (!p.raus && !p.ausgestiegen) p.gezeigt = true; });

    if (pokerZielErreicht(g)) return;
    if (pokerMitChips(g) <= 1 || pokerAktiveSpieler(g) <= 1) {
      g.status = "ende";
      const sieger = g.spieler.find((p) => p.chips > 0 && !p.ausgestiegen);
      g.gewinner = sieger ? sieger.name : "";
      if (g.gewinner) {
        g.note += g.gewinner === "Du"
          ? " Du hast den Tisch abgeräumt."
          : " " + g.gewinner + " hat den Tisch abgeräumt.";
      }
    }
  }

  // ------------------------------------------------------------- Bots
  function botStaerke(hand, tisch, gegnerAnzahl) {
    if (!Array.isArray(hand) || hand.length < 2) return 0;
    let staerke;
    if (tisch.length < 3) {
      const r1 = pokerRang(hand[0]);
      const r2 = pokerRang(hand[1]);
      const hoch = Math.max(r1, r2);
      const tief = Math.min(r1, r2);
      if (r1 === r2) staerke = 0.45 + hoch / 14 * 0.5;
      else {
        staerke = 0.12 + (hoch + tief) / 28 * 0.36;
        if (hand[0][1] === hand[1][1]) staerke += 0.05;
        if (hoch - tief <= 2) staerke += 0.04;
        if (hoch === 14 && tief >= 10) staerke += 0.04;
      }
    } else {
      const best = pokerBest(hand.concat(tisch));
      if (best <= 0) staerke = 0.2;
      else {
        const kategorie = Math.floor(best / 1048576);
        const kicker = (best % 1048576) / 1048576;
        if (kategorie === 0) staerke = 0.18 + 0.12 * kicker;
        else if (kategorie === 1) staerke = 0.45 + 0.05 * kicker;
        else if (kategorie === 2) staerke = 0.6 + 0.05 * kicker;
        else if (kategorie === 3) staerke = 0.72 + 0.04 * kicker;
        else if (kategorie === 4) staerke = 0.78 + 0.04 * kicker;
        else if (kategorie === 5) staerke = 0.82 + 0.04 * kicker;
        else if (kategorie === 6) staerke = 0.88 + 0.03 * kicker;
        else if (kategorie === 7) staerke = 0.94 + 0.03 * kicker;
        else staerke = 1;
      }
      // Einfache Draw-Unterstützung: gleiche Farbe oder offene Straße.
      if (tisch.length >= 3 && tisch.length <= 4) {
        const alle = hand.concat(tisch);
        const farben = {};
        alle.forEach((k) => { farben[k[1]] = (farben[k[1]] || 0) + 1; });
        if (Object.keys(farben).some((f) => farben[f] === 4)) staerke += 0.05;
      }
    }
    const n = Math.max(1, Number(gegnerAnzahl) || 1);
    return Math.max(0, Math.min(1, staerke - Math.max(0, n - 1) * 0.025));
  }

  function botProfil(p, g) {
    const stufe = STUFEN.indexOf(p && p.stufe) >= 0 ? p.stufe : (g && g.stufe) || "mittel";
    const typ = TYPEN.indexOf(p && p.typ) >= 0 ? p.typ : "taktiker";
    const typWerte = {
      taktiker: { raise: 0.64, call: 0.0, bluff: 0.03, aggro: 1.0, loose: 0.0 },
      draufgaenger: { raise: 0.57, call: -0.04, bluff: 0.14, aggro: 1.4, loose: 0.04 },
      vorsichtig: { raise: 0.72, call: 0.08, bluff: 0.0, aggro: 0.7, loose: -0.06 },
      bluffer: { raise: 0.65, call: 0.02, bluff: 0.22, aggro: 1.2, loose: 0.02 },
      passiv: { raise: 0.75, call: 0.1, bluff: 0.0, aggro: 0.6, loose: 0.06 }
    }[typ];
    const stufenWerte = {
      leicht: { raise: 0.14, call: 0.05, bluff: 0.5, aggro: 0.8, loose: 0.05 },
      mittel: { raise: 0.0, call: 0.0, bluff: 1.0, aggro: 1.0, loose: 0.0 },
      schwer: { raise: -0.08, call: -0.05, bluff: 1.1, aggro: 1.1, loose: -0.02 }
    }[stufe];
    return {
      stufe: stufe, typ: typ,
      raise: typWerte.raise + stufenWerte.raise,
      call: typWerte.call + stufenWerte.call,
      bluff: typWerte.bluff * stufenWerte.bluff,
      aggro: typWerte.aggro * stufenWerte.aggro,
      loose: typWerte.loose + stufenWerte.loose
    };
  }

  function botZiel(g, sitz, zuschlag) {
    const p = g.spieler[sitz];
    const schritt = schrittFuer(g);
    let z = g.hoechster + zuschlag;
    if (z < g.hoechster + schritt) z = g.hoechster + schritt;
    z = Math.floor(z / schritt) * schritt;
    if (z > p.einsatz + p.chips) z = p.einsatz + p.chips;
    return z;
  }

  function botErhoehe(g, sitz, zuschlag) {
    const p = g.spieler[sitz];
    const z = botZiel(g, sitz, zuschlag);
    if (z <= p.einsatz || z - p.einsatz < schrittFuer(g)) {
      return g.hoechster > p.einsatz ? ["call", 0] : ["check", 0];
    }
    if (z === p.einsatz + p.chips) return ["allin", 0];
    return ["raise", z];
  }

  function botEntscheidung(g, sitz) {
    const p = g.spieler[sitz];
    const profil = botProfil(p, g);
    const gegner = g.spieler.filter((x, i) => i !== sitz && !x.raus && !x.ausgestiegen).length;
    let staerke = botStaerke(p.hand, g.tisch, gegner);
    staerke = Math.max(0, Math.min(1, staerke + profil.loose * 0.12));
    const zu = Math.max(0, g.hoechster - p.einsatz);
    let pot = g.pot;
    g.spieler.forEach((x) => { pot += x.einsatz || 0; });
    const quote = zu > 0 ? zu / (pot + zu) : 0;
    const allIn = zu >= p.chips;
    const wurf = Math.random();

    const stufe = profil.stufe;
    const bluffChance = profil.bluff;

    // Ohne Einsatz: starke Hände setzen, gelegentlich ein kontrollierter Bluff.
    if (zu === 0) {
      const stark = staerke >= profil.raise;
      if (stark) {
        const zuschlag = Math.max(schrittFuer(g), Math.floor(pot * (0.35 + 0.2 * profil.aggro)));
        if (stufe === "leicht" && staerke < 0.82) return ["check", 0];
        return botErhoehe(g, sitz, zuschlag);
      }
      if (staerke < 0.38 && bluffChance > 0 && wurf < bluffChance && pot > 0) {
        return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * 0.4)));
      }
      return ["check", 0];
    }

    if (allIn) {
      if (stufe === "leicht") return staerke >= 0.74 ? ["call", 0] : ["fold", 0];
      if (stufe === "mittel") return staerke >= Math.max(0.5, quote + 0.16) ? ["call", 0] : ["fold", 0];
      return staerke >= Math.max(0.52, quote + 0.08) ? ["call", 0] : ["fold", 0];
    }

    if (stufe === "leicht") {
      // Anfänger: geht billig mit, passt bei teuren Einsätzen oder schwacher Hand.
      const billig = zu <= Math.max(KLEINER_BLIND, Math.floor(pot * 0.18));
      if (staerke >= 0.8 && staerke >= quote + 0.2 && wurf < 0.6) {
        return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * 0.4)));
      }
      if (billig || staerke >= quote + 0.3 || (staerke > 0.58 && wurf < 0.35)) return ["call", 0];
      return ["fold", 0];
    }

    const schwelle = quote + 0.14 + profil.call - profil.loose * 0.06;
    if (stufe === "mittel") {
      if (staerke >= 0.84 && staerke >= schwelle && wurf < 0.8) {
        return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * (0.6 + 0.25 * profil.aggro))));
      }
      if (staerke >= schwelle) return ["call", 0];
      if (staerke < 0.38 && bluffChance > 0 && wurf < bluffChance * 0.6) {
        return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * 0.55)));
      }
      return ["fold", 0];
    }

    // Profi: Pot-Odds, sauberer Value-Raise und seltene, kontrollierte Bluffs.
    if (staerke >= Math.max(0.72, quote + 0.24) && staerke >= profil.raise - 0.02) {
      return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * (0.75 + 0.25 * profil.aggro))));
    }
    if (staerke >= schwelle) return ["call", 0];
    if (staerke < 0.4 && bluffChance > 0 && wurf < bluffChance * 0.5 && quote < 0.35) {
      return botErhoehe(g, sitz, Math.max(schrittFuer(g), Math.floor(pot * 0.65)));
    }
    return ["fold", 0];
  }

  function planenBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online || !spiel || spiel.status !== "active" || pausiert) return;
    if (spiel.runde === "showdown") {
      const menschImSpiel = spiel.spieler.some((p) => p.id === "du" && !p.raus && !p.ausgestiegen);
      if (!menschImSpiel) {
        autoTimer = setTimeout(() => {
          if (!pausiert && spiel && spiel.status === "active" && spiel.runde === "showdown") {
            spieleAktion("naechste", {}, true);
          }
        }, 2000);
      }
      return;
    }
    const p = spiel.spieler[spiel.amZug];
    if (!p || !p.bot || p.ausgestiegen) return;
    botTimer = setTimeout(() => {
      botTimer = 0;
      if (pausiert || !spiel || spiel.status !== "active" || spiel.runde === "showdown") return;
      const aktuell = spiel.spieler[spiel.amZug];
      if (!aktuell || !aktuell.bot || aktuell.ausgestiegen) return;
      const entscheidung = botEntscheidung(spiel, spiel.amZug);
      spieleAktion(entscheidung[0], { betrag: entscheidung[1] }, true);
    }, 650);
  }

  // ------------------------------------------------------------- Lokales Spiel
  function ichIndex() {
    if (!spiel) return -1;
    if (online) return onlineInfo ? spiel.spieler.findIndex((p) => p.id === onlineInfo.id) : -1;
    if (spiel.modus === "lokal") return spiel.amZug >= 0 ? spiel.amZug : 0;
    return spiel.spieler.findIndex((p) => p.id === "du");
  }

  function startKleidungFuer(g) {
    const order = Array.isArray(g.reihenfolge) && g.reihenfolge.length ? g.reihenfolge : KLEIDUNG_STANDARD;
    const max = Math.max(1, Math.min(Number(g.kleidungMax) || 6, order.length));
    return order.slice(0, max);
  }

  function starteLokal(modus, stufe, anzahl, regeln) {
    const r = regeln || {};
    const variante = r.variante === "strip" ? "strip" : "klassisch";
    const zielArt = r.ziel || (variante === "strip" ? "kleidung" : "chips");
    const spieler = [];
    const gegner = Array.isArray(r.gegner) ? r.gegner : [];
    if (modus === "bot") {
      spieler.push(neuerSpieler("du", MENSCH_NAME, false));
      const botNamen = botNamenZiehen(anzahl - 1, [MENSCH_NAME]);
      for (let i = 1; i < anzahl; i++) {
        const g = gegner[i - 1] || {};
        spieler.push(neuerSpieler("bot-" + i, botNamen[i - 1], true, START_CHIPS, {
          stufe: STUFEN.indexOf(g.stufe) >= 0 ? g.stufe : stufe,
          typ: TYPEN.indexOf(g.typ) >= 0 ? g.typ : TYPEN[(i - 1) % TYPEN.length]
        }));
      }
    } else {
      for (let i = 0; i < anzahl; i++) spieler.push(neuerSpieler("spieler-" + (i + 1), i === 0 ? MENSCH_NAME : "Spieler " + (i + 1), false));
    }
    const reihenfolge = Array.isArray(r.reihenfolge) && r.reihenfolge.length ? r.reihenfolge.slice() : KLEIDUNG_STANDARD.slice();
    const kleidungMax = Number.isInteger(Number(r.kleidungMax)) ? Number(r.kleidungMax) : 6;
    spiel = {
      id: "lokal", hostId: spieler[0].id, status: "active", spieler: spieler,
      tisch: [], pot: 0, hoechster: 0, amZug: 0, runde: "preflop", hand: 0,
      dealer: spieler.length - 1, note: "", gewinner: "", blinds: [KLEINER_BLIND, GROSSER_BLIND],
      startChips: START_CHIPS, schritt: SCHRITT,
      deck: [], modus: modus, stufe: stufe, spielerzahl: anzahl,
      variante: variante, ziel: zielArt, zielwert: Number(r.zielwert) || 0,
      kleidungMax: Math.min(kleidungMax, reihenfolge.length), reihenfolge: reihenfolge,
      rundenGespielt: 0, letzteRunde: null
    };
    if (variante === "strip") {
      const basis = startKleidungFuer(spiel);
      spiel.spieler.forEach((p) => {
        p.kleidung = basis.slice();
        p.kleidungStart = basis.length;
      });
    }
    tick = 0;
    pausiert = false;
    passOffen = modus === "lokal";
    endGemeldet = false;
    ziel = 0;
    kleidungVorher = {};
    pokerNeueHand(spiel);
    if (window.Kartensound) Kartensound.mischen();
    render();
    planenBot();
  }

  function spieleAktion(name, daten, vonBot) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");

    if (name === "naechste") {
      if (spiel.status !== "active" || spiel.runde !== "showdown") return fehler("aktion-nicht-erlaubt");
      if (pokerMitChips(spiel) < 2 || pokerAktiveSpieler(spiel) < 2) {
        spiel.status = "ende";
        spiel.note = "Nur noch ein Spieler ist dabei – die Partie ist vorbei.";
        render();
        return ok({ status: "ende" });
      }
      spiel.dealer = pokerNaechster(spiel, spiel.dealer);
      tick++;
      pokerNeueHand(spiel);
    if (window.Kartensound) Kartensound.mischen();
      passOffen = spiel.modus === "lokal";
      render();
      planenBot();
      return ok();
    }

    if (name === "reset") {
      if (spiel.modus === "online") return fehler("aktion-nicht-erlaubt");
      const basis = varianteVon(spiel) === "strip" ? startKleidungFuer(spiel) : [];
      spiel.spieler.forEach((p) => {
        p.chips = startChipsFuer(spiel); p.hand = []; p.einsatz = 0; p.gesetzt = 0;
        p.raus = false; p.allIn = false; p.gezeigt = false; p.gehandelt = false;
        p.ausgestiegen = false; p.rundenGewonnen = 0; p.verloren = 0;
        p.kleidung = basis.slice(); p.kleidungStart = basis.length;
      });
      spiel.status = "active";
      spiel.dealer = spiel.spieler.length - 1;
      spiel.hand = 0;
      spiel.gewinner = "";
      spiel.note = "";
      spiel.rundenGespielt = 0;
      spiel.letzteRunde = null;
      tick++;
      endGemeldet = false;
      passOffen = spiel.modus === "lokal";
      kleidungVorher = {};
      pokerNeueHand(spiel);
    if (window.Kartensound) Kartensound.mischen();
      render();
      planenBot();
      return ok();
    }

    if (name === "aussteigen") {
      if (spiel.status !== "active") return fehler("aktion-nicht-erlaubt");
      const sitz = spiel.modus === "lokal" ? spiel.amZug : pokerSitz(spiel, "du");
      if (sitz < 0 || !spiel.spieler[sitz]) return fehler("aktion-nicht-erlaubt");
      const p = spiel.spieler[sitz];
      if (p.ausgestiegen) return ok();
      p.ausgestiegen = true;
      p.raus = true;
      p.gehandelt = true;
      spiel.status = "ende";
      const uebrige = spiel.spieler.filter((x) => !x.ausgestiegen).slice()
        .sort((a, b) => b.chips - a.chips || (b.kleidung ? b.kleidung.length : 0) - (a.kleidung ? a.kleidung.length : 0));
      spiel.gewinner = uebrige.length ? uebrige[0].name : "";
      spiel.note = (p.name === "Du" ? "Du steigst aus" : p.name + " steigt aus") +
        " – die Partie ist beendet." +
        (spiel.gewinner ? (spiel.gewinner === "Du" ? " Du gewinnst." : " " + spiel.gewinner + " gewinnt.") : "");
      clearTimeout(botTimer);
      clearTimeout(autoTimer);
      botTimer = 0;
      autoTimer = 0;
      tick++;
      render();
      return ok({ ausgestiegen: true });
    }

    if (["fold", "check", "call", "raise", "allin"].indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (spiel.status !== "active" || spiel.runde === "showdown") return fehler("aktion-nicht-erlaubt");
    const sitz = spiel.amZug;
    const p = spiel.spieler[sitz];
    if (!p) return fehler("aktion-nicht-erlaubt");
    if (!vonBot && p.bot) return fehler("aktion-nicht-erlaubt");

    if (name === "fold") {
      p.raus = true;
      p.gehandelt = true;
      spiel.note = satz(p.name, "Du passt.", "passt.");
    } else if (name === "check") {
      if (p.einsatz < spiel.hoechster) return fehler("aktion-nicht-erlaubt", { grund: "mitgehen-noetig" });
      p.gehandelt = true;
      spiel.note = satz(p.name, "Du schiebst.", "schiebt.");
    } else if (name === "call") {
      const fehlt = spiel.hoechster - p.einsatz;
      if (fehlt <= 0) {
        p.gehandelt = true;
        spiel.note = satz(p.name, "Du schiebst.", "schiebt.");
      } else {
        const gezahlt = pokerLege(spiel, sitz, fehlt);
        p.gehandelt = true;
        spiel.note = p.allIn
          ? satz(p.name, "Du gehst mit " + euro(gezahlt) + " all-in.", "geht mit " + euro(gezahlt) + " all-in.")
          : satz(p.name, "Du gehst mit (" + euro(gezahlt) + ").", "geht mit (" + euro(gezahlt) + ").");
      }
    } else {
      let z = name === "allin" ? p.einsatz + p.chips : Number(daten && daten.betrag);
      if (!Number.isFinite(z) || z <= p.einsatz) return fehler("betrag-ungueltig");
      const schritt = schrittFuer(spiel);
      if (name !== "allin") {
        z = Math.floor(z / schritt) * schritt;
        if (z > p.einsatz + p.chips) z = p.einsatz + p.chips;
      }
      const minimum = spiel.hoechster + schritt;
      if (z < minimum && z < p.einsatz + p.chips) return fehler("betrag-zu-klein", { minimum: minimum });
      const gezahlt = pokerLege(spiel, sitz, z - p.einsatz);
      p.gehandelt = true;
      spiel.spieler.forEach((x, i) => { if (i !== sitz) x.gehandelt = false; });
      spiel.note = p.allIn
        ? satz(p.name, "Du gehst all-in (" + euro(p.einsatz) + ").", "geht all-in (" + euro(p.einsatz) + ").")
        : satz(p.name, "Du erhöhst auf " + euro(p.einsatz) + " (+" + euro(gezahlt) + ").",
          "erhöht auf " + euro(p.einsatz) + " (+" + euro(gezahlt) + ").");
    }

    const naechster = pokerNaechsterZumSetzen(spiel, sitz);
    if (pokerAktiv(spiel) <= 1 || naechster < 0) {
      pokerWeiter(spiel);
    } else {
      spiel.amZug = naechster;
    }
    tick++;
    if (spiel.modus === "lokal" && spiel.status === "active" && spiel.runde !== "showdown") passOffen = true;
    render();
    planenBot();
    return ok();
  }

  // ------------------------------------------------------------- Start / API
  function start(konfig) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (konfig == null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online", "variante", "ziel", "zielwert", "kleidung", "reihenfolge", "gegner"];
    for (const feld in konfig) {
      if (!hat(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined && typeof konfig.stil !== "string") return fehler("stil-muss-text-sein");
    const nurStil = konfig.stil !== undefined && Object.keys(konfig).length === 1;
    const laeuft = spiel && spiel.status === "active";
    if (laeuft && !nurStil) return fehler("spiel-laeuft");
    if (nurStil) {
      setzeStil(konfig.stil, true);
      return ok({ stil: stil });
    }

    let modus = konfig.modus !== undefined ? konfig.modus : wahl.modus;
    if (modus !== "bot" && modus !== "lokal" && modus !== "online") return fehler("unbekannter-modus");
    if (modus === "online" && konfig.online === undefined) return fehler("unbekannter-modus");
    if (konfig.online !== undefined) {
      if (!konfig.online || typeof konfig.online !== "object" || Array.isArray(konfig.online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
      online = true;
      onlineInfo = kopie(konfig.online);
      wahl.modus = "online";
      spiel = null;
      pausiert = false;
      passOffen = false;
      endGemeldet = false;
      onlineHinweis = "";
      onlineHinweisZeit = 0;
      kleidungVorher = {};
      $("pauseBlatt").hidden = true;
      tick = 0;
      render();
      return ok({ modus: "online", stil: stil });
    }

    const stufe = konfig.stufe !== undefined ? konfig.stufe : wahl.stufe;
    if (typeof stufe !== "string") return fehler("stufe-muss-text-sein");
    if (STUFEN.indexOf(stufe) < 0) return fehler("unbekannte-stufe");
    const anzahl = konfig.spielerzahl !== undefined ? konfig.spielerzahl : wahl.spielerzahl;
    if (!Number.isInteger(anzahl) || anzahl < 2 || anzahl > MAX_SPIELER) {
      return fehler("spielerzahl-muss-2-bis-6-sein");
    }

    const variante = konfig.variante !== undefined ? konfig.variante : wahl.variante;
    if (VARIANTEN.indexOf(variante) < 0) return fehler("unbekannte-variante");
    let zielArt = konfig.ziel !== undefined ? konfig.ziel : (variante === "strip" ? "kleidung" : "chips");
    if (["chips", "kleidung", "siege", "runden"].indexOf(zielArt) < 0) return fehler("unbekanntes-ziel");
    if (variante === "klassisch" && zielArt === "kleidung") return fehler("ziel-passt-nicht-zur-variante");
    if (variante === "strip" && zielArt === "chips") return fehler("ziel-passt-nicht-zur-variante");

    let zielwert = konfig.zielwert !== undefined ? Number(konfig.zielwert) : Number(wahl.zielwert) || 0;
    if (zielArt === "siege" || zielArt === "runden") {
      const maxWert = zielArt === "siege" ? 20 : 50;
      if (!Number.isInteger(zielwert) || zielwert < 1 || zielwert > maxWert) {
        return fehler("zielwert-ungueltig", { max: maxWert });
      }
    } else {
      zielwert = 0;
    }

    let kleidungMax = konfig.kleidung !== undefined ? Number(konfig.kleidung) : Number(wahl.kleidungMax);
    if (!Number.isInteger(kleidungMax) || kleidungMax < 1 || kleidungMax > KLEIDUNG_ITEMS.length) {
      return fehler("kleidung-muss-1-bis-6-sein");
    }
    let reihenfolge = konfig.reihenfolge !== undefined ? konfig.reihenfolge : wahl.reihenfolge;
    const rf = reihenfolgeNormalisieren(reihenfolge);
    if (rf.fehler) return fehler(rf.fehler, rf.stueck !== undefined ? { stueck: rf.stueck } : {});
    reihenfolge = rf.reihenfolge;
    kleidungMax = Math.min(kleidungMax, reihenfolge.length);

    let gegner = null;
    if (modus === "bot") {
      const roh = konfig.gegner !== undefined ? konfig.gegner : null;
      if (roh !== null && !Array.isArray(roh)) return fehler("gegner-muessen-liste-sein");
      gegner = [];
      for (let i = 0; i < anzahl - 1; i++) {
        const quelle = roh && roh[i] && typeof roh[i] === "object"
          ? roh[i]
          : (wahl.gegner[i] || {});
        const gs = quelle.stufe !== undefined ? quelle.stufe : stufe;
        const gt = quelle.typ !== undefined ? quelle.typ : TYPEN[i % TYPEN.length];
        if (STUFEN.indexOf(gs) < 0) return fehler("unbekannte-stufe");
        if (TYPEN.indexOf(gt) < 0) return fehler("unbekannte-persoenlichkeit");
        gegner.push({ stufe: gs, typ: gt });
      }
    }

    if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
    onlineBeenden();
    wahl.modus = modus;
    wahl.stufe = stufe;
    wahl.spielerzahl = anzahl;
    wahl.variante = variante;
    wahl.ziel = zielArt;
    wahl.zielwert = zielwert || wahl.zielwert;
    wahl.kleidungMax = kleidungMax;
    wahl.reihenfolge = reihenfolge.slice();
    if (gegner) {
      for (let i = 0; i < MAX_SPIELER - 1; i++) {
        if (gegner[i]) wahl.gegner[i] = { stufe: gegner[i].stufe, typ: gegner[i].typ };
      }
    }
    starteLokal(modus, stufe, anzahl, {
      variante: variante, ziel: zielArt, zielwert: zielwert,
      kleidungMax: kleidungMax, reihenfolge: reihenfolge, gegner: gegner
    });
    return ok({
      modus: modus, stufe: stufe, spielerzahl: anzahl, stil: stil,
      variante: variante, ziel: zielArt, zielwert: zielwert,
      kleidung: kleidungMax, reihenfolge: reihenfolge.slice()
    });
  }

  function zustand() {
    const meine = ichIndex();
    const v = spiel ? varianteVon(spiel) : wahl.variante;
    const basis = {
      laeuft: !!(spiel && spiel.status === "active"),
      pausiert: pausiert,
      tick: tick,
      level: 1,
      punkte: 0,
      extras: [],
      startbildschirm: !spiel || (online && spiel.status === "invited"),
      spielerzahl: spiel ? spiel.spieler.length : wahl.spielerzahl,
      modus: online ? "online" : (spiel ? spiel.modus : wahl.modus),
      stufe: spiel ? spiel.stufe : wahl.stufe,
      stil: stil,
      online: online,
      variante: v,
      ziel: spiel ? (spiel.ziel || (v === "strip" ? "kleidung" : "chips")) : wahl.ziel,
      zielwert: spiel ? (spiel.zielwert || 0) : wahl.zielwert,
      kleidungMax: spiel ? (spiel.kleidungMax || 0) : wahl.kleidungMax,
      reihenfolge: spiel && Array.isArray(spiel.reihenfolge) ? spiel.reihenfolge.slice() : wahl.reihenfolge.slice(),
      status: spiel ? spiel.status : "start",
      you: meine
    };
    if (!spiel) return basis;
    return Object.assign(basis, {
      runde: spiel.runde,
      hand: spiel.hand,
      rundenGespielt: spiel.rundenGespielt || 0,
      pot: spiel.pot,
      hoechster: spiel.hoechster,
      startChips: startChipsFuer(spiel), blinds: blindsFuer(spiel), schritt: schrittFuer(spiel),
      amZug: spiel.amZug,
      dealer: spiel.dealer,
      gewinner: spiel.gewinner,
      note: spiel.note,
      letzteRunde: spiel.letzteRunde ? kopie(spiel.letzteRunde) : null,
      spieler: spiel.spieler.map((p) => ({
        id: p.id, name: p.name, chips: p.chips, einsatz: p.einsatz,
        gesetzt: p.gesetzt, hand: p.hand.slice(), raus: p.raus,
        allIn: p.allIn, gezeigt: p.gezeigt,
        gehandelt: p.gehandelt, bot: !!p.bot,
        stufe: p.stufe || "", typ: p.typ || "",
        kleidung: Array.isArray(p.kleidung) ? p.kleidung.slice() : [],
        kleidungStart: p.kleidungStart || 0,
        rundenGewonnen: p.rundenGewonnen || 0,
        verloren: p.verloren || 0,
        ausgestiegen: !!p.ausgestiegen
      })),
      tisch: spiel.tisch.slice()
    });
  }

  function einstellungen() {
    return {
      version: VERSION,
      modi: ["bot", "online"],
      modus: online ? "online" : wahl.modus,
      stufe: wahl.stufe,
      stufen: STUFEN.slice(),
      stufenText: kopie(STUFEN_TEXT),
      spielerzahl: wahl.spielerzahl,
      spielerzahlen: [2, 3, 4, 5, 6],
      stil: stil,
      stile: STILE.slice(),
      stilWahl: !stilExtern && !online,
      varianten: VARIANTEN.slice(),
      variante: wahl.variante,
      ziel: wahl.ziel,
      zielwert: wahl.zielwert,
      kleidung: wahl.kleidungMax,
      reihenfolge: wahl.reihenfolge.slice(),
      reihenfolgeOptionen: KLEIDUNG_ITEMS.map((x) => ({ id: x.id, name: x.name })),
      reihenfolgePresets: kopie(REIHENFOLGE_PRESETS),
      gegner: kopie(wahl.gegner),
      persoenlichkeiten: TYPEN.slice(),
      persoenlichkeitenText: kopie(TYPEN_TEXT)
    };
  }

  function startbildschirm() {
    clearTimeout(botTimer);
    clearTimeout(autoTimer);
    botTimer = 0;
    autoTimer = 0;
    if (online) {
      const warImRahmen = imConnectorRahmen();
      online = false;
      onlineInfo = null;
      spiel = null;
      if (warImRahmen) meldeConnector({ tg: "spiel", art: "verlassen", hinweis: "Poker geschlossen." });
    }
    spiel = null;
    if (wahl.modus === "online") wahl.modus = "bot";
    pausiert = false;
    passOffen = false;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    kleidungVorher = {};
    tick = 0;
    $("pauseBlatt").hidden = true;
    render();
    return ok();
  }

  function stop() {
    return startbildschirm();
  }

  function pause() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    clearTimeout(autoTimer);
    $("pauseBlatt").hidden = false;
    $("pauseNote").textContent = online ? "Der Tisch wartet auf dich." : "Der Tisch wartet.";
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    $("pauseBlatt").hidden = true;
    emit("weiter", { tick: tick });
    render();
    planenBot();
    return ok({ pausiert: false });
  }

  // ------------------------------------------------------------- Online
  function standUebernehmen(daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    const neu = daten && daten.spiel ? kopie(daten.spiel) : null;
    spiel = neu;
    passOffen = false;
    if (daten && typeof daten.hinweis === "string" && daten.hinweis) {
      onlineHinweis = daten.hinweis;
      onlineHinweisZeit = Date.now();
    }
    if (spiel) {
      spiel.modus = "online";
      spiel.stufe = spiel.stufe || "mittel";
      spiel.variante = spiel.variante === "strip" ? "strip" : "klassisch";
      if (!spiel.ziel) spiel.ziel = spiel.variante === "strip" ? "kleidung" : "chips";
      if (!Array.isArray(spiel.reihenfolge) || !spiel.reihenfolge.length) spiel.reihenfolge = KLEIDUNG_STANDARD.slice();
      if (!Number.isFinite(Number(spiel.startChips)) || Number(spiel.startChips) <= 0) spiel.startChips = START_CHIPS;
      if (!Array.isArray(spiel.blinds) || spiel.blinds.length < 2) spiel.blinds = [KLEINER_BLIND, GROSSER_BLIND];
      if (!Number.isFinite(Number(spiel.schritt)) || Number(spiel.schritt) <= 0) spiel.schritt = schrittFuer(spiel);
      if (!Array.isArray(spiel.spieler)) spiel.spieler = [];
      spiel.spieler.forEach((p) => {
        if (typeof p.bot !== "boolean") p.bot = false;
        if (!Array.isArray(p.kleidung)) p.kleidung = [];
        if (!Number.isFinite(Number(p.kleidungStart))) p.kleidungStart = 0;
        if (!Number.isFinite(Number(p.rundenGewonnen))) p.rundenGewonnen = 0;
        if (!Number.isFinite(Number(p.verloren))) p.verloren = 0;
        p.ausgestiegen = !!p.ausgestiegen;
      });
      if (onlineHinweis && Date.now() - onlineHinweisZeit < 10000) spiel.hinweis = onlineHinweis;
      if (spiel.status === "ende") {
        pausiert = false;
        $("pauseBlatt").hidden = true;
      }
    }
    render();
    return ok();
  }

  function onlineAktion(name, daten) {
    if (name === "stand") return standUebernehmen(daten);
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    const erlaubt = ["fold", "check", "call", "raise", "allin", "naechste", "reset", "aussteigen"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "raise") {
      if (!daten || !Number.isFinite(Number(daten.betrag))) return fehler("betrag-ungueltig");
    }
    const detail = name === "raise" ? { betrag: Number(daten.betrag) } : {};
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick++;
    emit(name, detail);
    return ok({ gesendet: true });
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) return fehler("daten-muessen-objekt-sein");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    if (online) return onlineAktion(name, daten);
    if (["fold", "check", "call", "raise", "allin", "naechste", "reset", "aussteigen"].indexOf(name) < 0) {
      return fehler("unbekannte-aktion");
    }
    return spieleAktion(name, daten, false);
  }

  // ------------------------------------------------------------- Oberfläche
  function karteHtml(code) {
    const namen = { s: "♠", h: "♥", d: "♦", c: "♣" };
    if (!code) return '<div class="karte leer"></div>';
    const rang = code[0] === "T" ? "10" : code[0];
    const farbe = namen[code[1]] || "?";
    const rot = code[1] === "h" || code[1] === "d";
    return '<div class="karte' + (rot ? " rot" : "") + '">' + TGKarten.html(rang, farbe) + "</div>";
  }

  function zeige(id, an) {
    const el = $(id);
    if (el) el.hidden = !an;
  }

  function fehlerWo(text) {
    const box = $("fehlerTisch") && !$("fehlerTisch").offsetParent ? ($("fehlerLobby") || $("fehlerTisch")) : $("fehlerTisch");
    if (!box) return;
    box.textContent = text;
    clearTimeout(box._zeit);
    box._zeit = setTimeout(() => { box.textContent = ""; }, 6000);
  }

  function ich() {
    if (!spiel) return null;
    const i = ichIndex();
    return i >= 0 ? spiel.spieler[i] : null;
  }

  function zielOptionen(variante) {
    return variante === "strip"
      ? ["kleidung", "siege", "runden"]
      : ["chips", "siege", "runden"];
  }

  function zielText(art, variante) {
    const texte = {
      chips: "Tisch abräumen", kleidung: "Alle Kleidungsstücke verloren",
      siege: "Bis zu einer Anzahl gewonnener Runden", runden: "Feste Rundenzahl"
    };
    return texte[art] || art;
  }

  function zielwertOptionen(art) {
    if (art === "siege") return [2, 3, 5];
    if (art === "runden") return [5, 10, 15, 20];
    return [];
  }

  function zeichneStart() {
    zeige("start", true);
    zeige("spiel", false);
    zeige("pauseBlatt", false);
    zeige("passBlatt", false);
    const variante = wahl.variante === "strip" ? "strip" : "klassisch";
    document.documentElement.dataset.variante = variante;
    const onlineGewaehlt = online || wahl.modus === "online";
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern || online;
    const feldOnline = $("onlineFeld");
    if (feldOnline) feldOnline.hidden = !onlineGewaehlt;
    if ($("anzahlFeld")) $("anzahlFeld").hidden = onlineGewaehlt;
    const onlineText = $("onlineText");
    if (onlineText) {
      if (spiel && spiel.status === "invited") {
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

    const marke = $("szeneMarke");
    if (marke) marke.textContent = variante === "strip" ? "STRIP POKER" : "TEXAS HOLD'EM";
    const braue = $("startAugenbraue");
    if (braue) braue.textContent = variante === "strip" ? "Strip-Poker · Virtuelle Garderobe" : "Texas Hold'em";
    const unter = $("startUntertitel");
    if (unter) {
      unter.textContent = variante === "strip"
        ? "Dieselben Pokerregeln, aber jede verlorene Runde kostet ein virtuelles Kleidungsstück. Nur Spielfiguren und Garderobe – keine Nacktdarstellung."
        : "Zwei Karten, fünf offene, ein Pot. Setze geschickt, bluffe mit Bedacht und nimm den Tisch mit.";
    }

    document.querySelectorAll("#variantenWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.variante === variante ? "true" : "false");
    });
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", (onlineGewaehlt ? "online" : wahl.modus) === b.dataset.modus ? "true" : "false");
    });
    const bots = !onlineGewaehlt && wahl.modus === "bot";
    if ($("stufeFeld")) $("stufeFeld").hidden = !bots;
    if ($("gegnerFeld")) $("gegnerFeld").hidden = !bots;
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      const aktiv = bots && wahl.gegner.slice(0, Math.max(0, wahl.spielerzahl - 1))
        .every((g) => g.stufe === b.dataset.stufe);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
    });
    document.querySelectorAll("#anzahlWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.anzahl) === wahl.spielerzahl ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
    document.querySelectorAll("#kleidungWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.kleidung) === Number(wahl.kleidungMax) ? "true" : "false");
    });

    // Gegnerauswahl: je Computer eine eigene Stärke und Persönlichkeit.
    const gegnerBox = $("gegnerWahl");
    if (gegnerBox) {
      if (!bots) {
        gegnerBox.innerHTML = "";
      } else {
        const anzahlBots = Math.max(0, wahl.spielerzahl - 1);
        let html = "";
        for (let i = 0; i < anzahlBots; i++) {
          const g = wahl.gegner[i] || { stufe: wahl.stufe, typ: TYPEN[i % TYPEN.length] };
          const stufeOptionen = STUFEN.map((s) => '<option value="' + s + '"' + (g.stufe === s ? " selected" : "") + ">" + STUFEN_TEXT[s] + "</option>").join("");
          const typOptionen = TYPEN.map((t) => '<option value="' + t + '"' + (g.typ === t ? " selected" : "") + ">" + TYPEN_TEXT[t] + "</option>").join("");
          html += '<div class="gegnerZeile" data-gegner="' + i + '">' +
            '<span class="gegnerName">Gegner ' + (i + 1) + "</span>" +
            '<select class="gegnerStufe" aria-label="Stärke Gegner ' + (i + 1) + '">' + stufeOptionen + "</select>" +
            '<select class="gegnerTyp" aria-label="Persönlichkeit Gegner ' + (i + 1) + '">' + typOptionen + "</select>" +
            "</div>";
        }
        gegnerBox.innerHTML = html;
      }
    }

    // Spielziel und Zielwert.
    const ziele = zielOptionen(variante);
    if (ziele.indexOf(wahl.ziel) < 0) {
      wahl.ziel = variante === "strip" ? "kleidung" : "chips";
    }
    const zielBox = $("zielWahl");
    if (zielBox) {
      zielBox.innerHTML = ziele.map((z) =>
        '<button type="button" data-ziel="' + z + '" aria-pressed="' + (wahl.ziel === z ? "true" : "false") + '">' +
        escapeHtml(zielText(z, variante)) + "</button>").join("");
    }
    const zwOptionen = zielwertOptionen(wahl.ziel);
    const zwFeld = $("zielwertFeld");
    const zwWahl = $("zielwertWahl");
    if (zwFeld && zwWahl) {
      zwFeld.hidden = zwOptionen.length === 0;
      if (zwOptionen.length) {
        if (zwOptionen.indexOf(Number(wahl.zielwert)) < 0) wahl.zielwert = zwOptionen[0];
        zwWahl.innerHTML = zwOptionen.map((n) => '<option value="' + n + '"' + (Number(wahl.zielwert) === n ? " selected" : "") + ">" + n + "</option>").join("");
        $("zielwertLabel").textContent = wahl.ziel === "siege" ? "Gewonnene Runden bis zum Sieg" : "Anzahl der Runden";
      }
    }

    // Strip-Einstellungen
    const stripFeld = $("stripFeld");
    if (stripFeld) stripFeld.hidden = variante !== "strip";
    const liste = $("reihenfolgeListe");
    if (liste) {
      liste.innerHTML = wahl.reihenfolge.map((id, idx) => {
        const item = KLEIDUNG_MAP[id] || { name: id, icon: "•" };
        const inaktiv = idx >= Number(wahl.kleidungMax);
        return '<li class="' + (inaktiv ? "inaktiv" : "") + '" data-index="' + idx + '">' +
          '<span class="reihenfolgePos">' + (idx + 1) + ".</span>" +
          '<span class="reihenfolgeIcon" aria-hidden="true">' + item.icon + "</span>" +
          '<span class="reihenfolgeName">' + escapeHtml(item.name) + "</span>" +
          '<span class="reihenfolgePfeile">' +
          '<button type="button" class="still pfeilKnopf" data-richtung="hoch" aria-label="' + escapeHtml(item.name) + ' nach oben"' + (idx === 0 ? " disabled" : "") + ">↑</button>" +
          '<button type="button" class="still pfeilKnopf" data-richtung="runter" aria-label="' + escapeHtml(item.name) + ' nach unten"' + (idx === wahl.reihenfolge.length - 1 ? " disabled" : "") + ">↓</button>" +
          "</span></li>";
      }).join("");
    }
    const kleidungHinweis = $("kleidungHinweis");
    if (kleidungHinweis) {
      const aktiv = wahl.reihenfolge.slice(0, Math.min(Number(wahl.kleidungMax), wahl.reihenfolge.length));
      kleidungHinweis.textContent = "Jeder startet mit " + aktiv.length + " virtuellen Kleidungsstücken (" +
        aktiv.map((id) => kleidungName(id)).join(", ") + "). Nur Spielfiguren und Garderobe – keine echte Kleidung, keine Nacktdarstellung.";
    }

    const knopf = $("btnSolo");
    if (knopf) {
      if (onlineGewaehlt) knopf.textContent = imConnectorRahmen() ? "Mitspieler im Connector einladen" : "Online im Connector spielen";
      else knopf.textContent = (variante === "strip" ? "Strip-Poker" : "Klassisches Poker") +
        (wahl.modus === "bot" ? " gegen Computer starten" : " am Gerät starten");
    }
    const hinweis = $("anzahlHinweis");
    if (hinweis) {
      hinweis.textContent = onlineGewaehlt ? "" : (wahl.modus === "bot"
        ? "Du und " + (wahl.spielerzahl - 1) + (wahl.spielerzahl - 1 === 1 ? " Computer." : " Computer.")
        : wahl.spielerzahl + " Menschen am Gerät.");
    }
    const startHinweis = $("startHinweis");
    if (startHinweis) {
      startHinweis.textContent = variante === "strip"
        ? "Jeder beginnt mit " + euro(START_CHIPS) + " und vollständig bekleidet (" + Math.min(wahl.kleidungMax, wahl.reihenfolge.length) + " virtuelle Stücke). Blinds 10 / 20 ct."
        : "Jeder beginnt mit " + euro(START_CHIPS) + ". Kleiner Blind " + chipKurz(KLEINER_BLIND) + ", großer Blind " + chipKurz(GROSSER_BLIND) + ".";
    }
  }

  function strassenText(g) {
    if (g.runde === "showdown") return "Showdown";
    const namen = { preflop: "Vor dem Flop", flop: "Flop", turn: "Turn", river: "River" };
    return (namen[g.runde] || g.runde) + " · " + (g.variante === "strip" ? "Runde " : "Hand ") + (g.hand || 1) +
      (g.ziel === "runden" ? " / " + (g.zielwert || 5) : "");
  }

  function kleidungHtml(p, abgelegt, gross) {
    if (!spiel || varianteVon(spiel) !== "strip" || !p) return "";
    const order = Array.isArray(spiel.reihenfolge) && spiel.reihenfolge.length ? spiel.reihenfolge : KLEIDUNG_STANDARD;
    const anzahlStart = Math.max(Number(p.kleidungStart) || 0,
      Math.min(Number(spiel.kleidungMax) || order.length, order.length),
      Array.isArray(p.kleidung) ? p.kleidung.length : 0);
    const slots = order.slice(0, Math.min(order.length, anzahlStart));
    const rest = new Set(Array.isArray(p.kleidung) ? p.kleidung : []);
    const ab = new Set(Array.isArray(abgelegt) ? abgelegt : []);
    const noch = Math.min(slots.length, rest.size);
    const anteil = slots.length ? Math.round(noch / slots.length * 100) : 0;
    const labels = slots.map((id) => {
      const hat = rest.has(id);
      return kleidungName(id) + " " + (hat ? "an" : "abgelegt");
    }).join(", ");
    const slotHtml = slots.map((id) => {
      const item = KLEIDUNG_MAP[id] || { name: id, icon: "•", kurz: id };
      const hat = rest.has(id);
      const frischAb = !hat && ab.has(id);
      return '<span class="kleidungsSlot ' + (hat ? "an" : "ab") + (frischAb ? " verlust" : "") +
        '" title="' + escapeHtml(item.name) + '"><span class="slotIcon" aria-hidden="true">' + item.icon +
        '</span><span class="slotName">' + escapeHtml(gross ? item.name : item.kurz) + "</span></span>";
    }).join("");
    return '<div class="garderobe' + (gross ? " gross" : "") + (ab.size ? " verlust" : "") + '" aria-label="Garderobe von ' +
      escapeHtml(p.name) + ": " + escapeHtml(labels) + '">' +
      '<div class="garderobeKopf"><span>Garderobe</span><b>' + noch + " / " + slots.length + " an</b></div>" +
      '<div class="fortschritt" role="progressbar" aria-valuemin="0" aria-valuemax="' + slots.length +
      '" aria-valuenow="' + (slots.length - noch) + '" aria-label="Abgelegte Kleidungsstücke"><i style="width:' + anteil + '%"></i></div>' +
      '<div class="kleidungsSlots">' + slotHtml + "</div>" +
      "</div>";
  }

  function rundenErgebnisHtml() {
    if (!spiel || spiel.runde !== "showdown") return "";
    const lr = spiel.letzteRunde;
    if (!lr) return "";
    const strip = varianteVon(spiel) === "strip";
    const titel = lr.gleichstand
      ? (strip ? "Gleichstand – keine Kleidung abgelegt" : "Gleichstand – der Pot wird geteilt")
      : (lr.siegerName ? "Rundensieger: " + lr.siegerName : "Runde beendet");
    const teile = [];
    teile.push('<h3 class="ergebnisTitel">' + escapeHtml(titel) + "</h3>");
    if (strip && Array.isArray(lr.abgelegt) && lr.abgelegt.length) {
      teile.push('<ul class="abgelegtListe">' + lr.abgelegt.map((a) =>
        "<li><b>" + escapeHtml(a.name) + "</b> " + (a.name === "Du" ? "legst" : "legt") +
        " <span class=\"abgelegtItem\"><span aria-hidden=\"true\">" +
        kleidungIcon(a.item) + "</span> " + escapeHtml(a.itemName || kleidungName(a.item)) + "</span> ab.</li>"
      ).join("") + "</ul>");
    } else if (strip && !lr.gleichstand && lr.siegerName) {
      teile.push('<p class="ergebnisKlein">Niemand hatte noch ein Kleidungsstück zum Ablegen.</p>');
    } else if (lr.hinweis) {
      teile.push('<p class="ergebnisKlein">' + escapeHtml(lr.hinweis) + "</p>");
    }
    if (strip || spiel.ziel === "siege" || spiel.ziel === "runden") {
      const stand = spiel.spieler.map((p) => escapeHtml(p.name) + " " + (p.rundenGewonnen || 0)).join(" · ");
      teile.push('<p class="rundenStand">Rundensiege: ' + stand + "</p>");
    }
    return teile.join("");
  }

  function zeichneTisch() {
    zeige("lobby", false);
    zeige("spieltisch", true);
    const strip = varianteVon(spiel) === "strip";
    document.documentElement.dataset.variante = strip ? "strip" : "klassisch";
    if ($("spielAugenbraue")) $("spielAugenbraue").textContent = strip ? "Strip-Poker · Virtuelle Garderobe" : "Texas Hold'em";
    if ($("spielTitel")) $("spielTitel").textContent = "Poker";
    const meine = ich();
    const zeigeHand = !passOffen;
    const schritt = schrittFuer(spiel);
    const hilfe = $("lobbyHilfe");
    if (hilfe) hilfe.textContent = konfigHinweis(spiel);
    regelnAktualisieren(spiel);

    // Kleidungswechsel gegenüber dem letzten Zeichnen erkennen (für die Animation).
    const abgelegtJetzt = {};
    if (strip) {
      const neuMap = {};
      spiel.spieler.forEach((p) => {
        const neu = Array.isArray(p.kleidung) ? p.kleidung.slice() : [];
        const alt = kleidungVorher[p.id];
        const ab = [];
        if (Array.isArray(alt)) alt.forEach((id) => { if (neu.indexOf(id) < 0) ab.push(id); });
        if (ab.length) abgelegtJetzt[p.id] = ab;
        neuMap[p.id] = neu;
      });
      kleidungVorher = neuMap;
    }

    $("btnWeniger").textContent = "− " + chipKurz(schritt);
    $("btnMehr").textContent = "+ " + chipKurz(schritt);
    $("strasse").textContent = strassenText(spiel);
    const potAnzeige = spiel.spieler.reduce((summe, p) => summe + (p.einsatz || 0), spiel.pot);
    $("pot").textContent = euro(potAnzeige);
    $("tischkarten").innerHTML = [0, 1, 2, 3, 4].map((i) => spiel.tisch[i] ? karteHtml(spiel.tisch[i]) : '<div class="karte leer"></div>').join("");

    const ergebnis = $("rundenErgebnis");
    if (ergebnis) {
      const html = rundenErgebnisHtml();
      ergebnis.innerHTML = html;
      ergebnis.hidden = !html;
    }

    $("gegner").innerHTML = spiel.spieler.filter((p) => !meine || p.id !== meine.id).map((p) => {
      const hand = p.gezeigt || (spiel.modus === "lokal" && spiel.runde === "showdown")
        ? p.hand.map(karteHtml).join("")
        : (p.raus || p.ausgestiegen ? "" : '<div class="karte ruecken"></div><div class="karte ruecken"></div>');
      const marken = [];
      if (p.ausgestiegen) marken.push("ausgestiegen");
      if (p.raus && !p.ausgestiegen) marken.push("gepasst");
      else if (p.allIn) marken.push("all-in");
      if (spiel.status === "active" && spiel.amZug === spiel.spieler.indexOf(p) && spiel.runde !== "showdown") marken.push("dran");
      const nameTeile = [];
      if (p.bot && p.stufe) nameTeile.push(STUFEN_TEXT[p.stufe] || p.stufe);
      if (p.bot && p.typ) nameTeile.push(TYPEN_TEXT[p.typ] || p.typ);
      const handName = p.gezeigt ? pokerHandName(p.hand.concat(spiel.tisch)) : "";
      const ab = abgelegtJetzt[p.id] || [];
      const sitzKlassen = ["sitz",
        marken.indexOf("dran") >= 0 ? "dran" : "",
        p.raus ? "raus" : "",
        p.ausgestiegen ? "ausgestiegen" : "",
        ab.length ? "verlust" : ""].filter(Boolean).join(" ");
      return '<div class="' + sitzKlassen + '">' +
        '<div class="sitzKopf"><span class="figur" aria-hidden="true">' + escapeHtml(String(p.name || "?").trim().charAt(0).toUpperCase()) + "</span>" +
        '<div class="sitzDaten"><div class="name">' + escapeHtml(p.name) + "</div>" +
        '<div class="chips">' + euro(p.chips) + (nameTeile.length ? " · " + escapeHtml(nameTeile.join(" · ")) : "") + "</div></div></div>" +
        (p.einsatz > 0 ? '<div class="einsatz">im Einsatz: ' + euro(p.einsatz) + "</div>" : "") +
        '<div class="hand">' + hand + "</div>" +
        (handName ? '<div class="handName">' + escapeHtml(handName) + "</div>" : "") +
        (marken.length ? '<div class="einsatz marken">' + marken.join(" · ") + "</div>" : "") +
        kleidungHtml(p, ab, false) + "</div>";
    }).join("");

    $("meinName").textContent = meine ? meine.name + " · " + euro(meine.chips) : "";
    $("meine").innerHTML = meine && zeigeHand && meine.hand.length
      ? meine.hand.map(karteHtml).join("")
      : '<div class="karte ruecken"></div><div class="karte ruecken"></div>';
    const infoTeile = [];
    if (meine && zeigeHand) {
      if (meine.einsatz > 0) infoTeile.push("im Einsatz: " + euro(meine.einsatz));
      if (meine.hand.length) {
        const hn = spiel.tisch.length >= 3 ? pokerHandName(meine.hand.concat(spiel.tisch)) : "";
        infoTeile.push(hn ? "Hand: " + hn : "Startkarten");
      }
    }
    $("meineInfo").textContent = infoTeile.join(" · ");
    const eigeneGarderobe = $("meineGarderobe");
    if (eigeneGarderobe) {
      eigeneGarderobe.innerHTML = meine ? kleidungHtml(meine, abgelegtJetzt[meine.id] || [], true) : "";
    }
    $("note").textContent = [spiel.note, spiel.hinweis].filter(Boolean).join(" ");

    // Kopfknöpfe: Neue Partie (lokal), Aussteigen (jederzeit in der laufenden Partie).
    const btnNeustart = $("btnNeustart");
    if (btnNeustart) btnNeustart.hidden = online || !spiel;
    const btnAussteigen = $("btnAussteigen");
    if (btnAussteigen) {
      const darfAussteigen = spiel.status === "active" && !(meine && meine.ausgestiegen) && !passOffen;
      btnAussteigen.hidden = !darfAussteigen;
    }

    const zug = $("zug");
    zug.innerHTML = "";
    $("erhoehen").hidden = true;
    const showdown = spiel.runde === "showdown";
    const dran = spiel.status === "active" && !showdown && !pausiert && !passOffen && meine &&
      spiel.amZug === spiel.spieler.indexOf(meine) && !meine.raus && !meine.allIn && !meine.ausgestiegen;

    if (showdown && spiel.status === "active") {
      const naechste = document.createElement("button");
      naechste.textContent = strip ? "Nächste Runde" : "Nächste Hand";
      naechste.onclick = () => online ? onlineAktion("naechste", {}) : spieleAktion("naechste", {}, false);
      zug.appendChild(naechste);
    }
    if (dran) {
      const passen = document.createElement("button");
      passen.className = "still";
      passen.textContent = "Passen";
      passen.onclick = () => führeAktion("fold");
      zug.appendChild(passen);
      const fehlt = spiel.hoechster - meine.einsatz;
      if (fehlt <= 0) {
        const schieben = document.createElement("button");
        schieben.textContent = "Schieben";
        schieben.onclick = () => führeAktion("check");
        zug.appendChild(schieben);
      } else {
        const mit = document.createElement("button");
        mit.textContent = "Mitgehen " + euro(Math.min(fehlt, meine.chips));
        mit.onclick = () => führeAktion("call");
        zug.appendChild(mit);
      }
      const allin = document.createElement("button");
      allin.className = "still";
      allin.textContent = "All-In " + euro(meine.chips);
      allin.disabled = meine.chips <= 0;
      allin.onclick = () => führeAktion("allin");
      zug.appendChild(allin);

      const minimum = spiel.hoechster + schritt;
      const maximum = meine.einsatz + meine.chips;
      if (maximum >= minimum) {
        $("erhoehen").hidden = false;
        if (ziel < minimum || ziel > maximum) ziel = Math.min(maximum, minimum + schritt);
        ziel = Math.max(minimum, Math.min(maximum, Math.floor(ziel / schritt) * schritt));
        $("zielBetrag").textContent = euro(ziel);
        $("btnWeniger").disabled = ziel <= minimum;
        $("btnMehr").disabled = ziel >= maximum;
        $("btnErhoehen").textContent = "Erhöhen auf " + euro(ziel);
        $("btnErhoehen").onclick = () => führeAktion("raise", { betrag: ziel });
      }
    }

    if (spiel.status === "ende") {
      zeige("ende", true);
      $("endeTitel").textContent = "Partie beendet";
      $("endeNote").textContent = spiel.note || "";
    } else {
      zeige("ende", false);
    }
    if (passOffen) {
      $("passName").textContent = meine ? "Gib das Gerät an " + meine.name + " weiter." : "Gib das Gerät weiter.";
      zeige("passBlatt", true);
    } else {
      zeige("passBlatt", false);
    }
    $("btnEndeStart").hidden = online;
  }

  function führeAktion(name, daten) {
    const r = online ? onlineAktion(name, daten || {}) : spieleAktion(name, daten || {}, false);
    if (!r.ok) {
      const texte = {
        "betrag-ungueltig": "Der Einsatz muss eine Zahl in Cent sein.",
        "betrag-zu-klein": "Der Einsatz ist zu klein.",
        "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht möglich.",
        "spiel-laeuft-nicht": "Es läuft gerade keine Partie."
      };
      fehlerWo(texte[r.fehler] || r.fehler);
    }
    return r;
  }

  /* Kartenklang: ein Schlüssel je echtem Zug. Gleicher Stand → still, damit
     Statusabfragen und wiederholte Renderdurchläufe keinen Ton auslösen. */
  function zugSchluessel() {
    if (!spiel) return "";
    const leute = spiel.spieler.map((p) => [
      p.chips || 0, p.einsatz || 0, p.gesetzt || 0, p.raus ? 1 : 0,
      p.allIn ? 1 : 0, (p.hand || []).length, p.gehandelt ? 1 : 0,
      (p.kleidung || []).length, p.ausgestiegen ? 1 : 0
    ].join("/")).join("|");
    return [spiel.runde, spiel.hand, spiel.status, spiel.amZug, spiel.dealer,
      spiel.pot, spiel.hoechster, (spiel.tisch || []).join(","), leute].join(":");
  }

  function render() {
    $("btnStart").hidden = online;
    $("btnPauseStop").hidden = online;
    if (!spiel && !online) {
      zeichneStart();
      return;
    }
    if (online && (!spiel || spiel.status === "invited")) {
      zeichneStart();
      return;
    }
    zeige("start", false);
    zeige("spiel", true);
    zeichneTisch();
    if (spiel && window.Kartensound) Kartensound.zug(zugSchluessel());
    if (spiel && spiel.status === "ende" && !endGemeldet) {
      endGemeldet = true;
      const meine = ich();
      const gewonnen = !!(meine && spiel.gewinner && meine.name === spiel.gewinner);
      emit("ende", {
        grund: gewonnen ? "gewonnen" : "verloren",
        punkte: meine ? meine.chips : 0,
        level: 1, levelAnzahl: 1, tick: tick,
        gewinner: spiel.gewinner
      });
    }
    if (!spiel) $("pauseBlatt").hidden = true;
  }

  // ------------------------------------------------------------- Bedienung
  function onlineStarten() {
    // Online gibt es keine eigene Tischverwaltung: Der Connector öffnet seine
    // vorhandene Einladung für Spieler aus dem Raum.
    if (online || imConnectorRahmen()) {
      meldeConnector({ tg: "poker", art: "einladen" });
      return;
    }
    window.location.href = "/connector?spiel=poker&online=1";
  }

  function bindeBedienung() {
    document.querySelectorAll("#variantenWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        const v = b.dataset.variante === "strip" ? "strip" : "klassisch";
        if (wahl.variante === v) return;
        wahl.variante = v;
        if (v === "strip") {
          if (wahl.ziel === "chips") { wahl.ziel = "kleidung"; }
        } else if (wahl.ziel === "kleidung") {
          wahl.ziel = "chips";
        }
        render();
      });
    });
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
        const anzahlBots = Math.max(0, wahl.spielerzahl - 1);
        for (let i = 0; i < anzahlBots; i++) {
          if (!wahl.gegner[i]) wahl.gegner[i] = { stufe: wahl.stufe, typ: TYPEN[i % TYPEN.length] };
          wahl.gegner[i].stufe = wahl.stufe;
        }
        render();
      });
    });
    $("gegnerWahl").addEventListener("change", (ev) => {
      const zeile = ev.target.closest(".gegnerZeile");
      if (!zeile) return;
      const i = Number(zeile.dataset.gegner);
      if (!wahl.gegner[i]) wahl.gegner[i] = { stufe: "mittel", typ: TYPEN[i % TYPEN.length] };
      if (ev.target.classList.contains("gegnerStufe")) wahl.gegner[i].stufe = ev.target.value;
      if (ev.target.classList.contains("gegnerTyp")) wahl.gegner[i].typ = ev.target.value;
      render();
    });
    document.querySelectorAll("#anzahlWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.spielerzahl = Number(b.dataset.anzahl);
        render();
      });
    });
    $("zielWahl").addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-ziel]");
      if (!b) return;
      wahl.ziel = b.dataset.ziel;
      const opt = zielwertOptionen(wahl.ziel);
      if (opt.length && opt.indexOf(Number(wahl.zielwert)) < 0) {
        wahl.zielwert = wahl.ziel === "siege" ? 3 : 5;
      }
      render();
    });
    $("zielwertWahl").addEventListener("change", (ev) => {
      wahl.zielwert = Number(ev.target.value);
    });
    $("kleidungWahl").addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-kleidung]");
      if (!b) return;
      wahl.kleidungMax = Number(b.dataset.kleidung);
      render();
    });
    $("reihenfolgeListe").addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-richtung]");
      if (!b) return;
      const li = b.closest("li[data-index]");
      if (!li) return;
      const i = Number(li.dataset.index);
      const j = b.dataset.richtung === "hoch" ? i - 1 : i + 1;
      if (j < 0 || j >= wahl.reihenfolge.length) return;
      const t = wahl.reihenfolge[i];
      wahl.reihenfolge[i] = wahl.reihenfolge[j];
      wahl.reihenfolge[j] = t;
      render();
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
      const cfg = {
        modus: wahl.modus, stufe: wahl.stufe, spielerzahl: wahl.spielerzahl,
        variante: wahl.variante, ziel: wahl.ziel, zielwert: wahl.zielwert,
        kleidung: wahl.kleidungMax, reihenfolge: wahl.reihenfolge.slice()
      };
      if (wahl.modus === "bot") {
        cfg.gegner = wahl.gegner.slice(0, Math.max(0, wahl.spielerzahl - 1)).map((g) => ({
          stufe: (g && g.stufe) || wahl.stufe,
          typ: (g && g.typ) || "taktiker"
        }));
      }
      const r = start(cfg);
      if (!r.ok) fehlerWo(r.fehler);
    });
    $("btnPause").addEventListener("click", () => {
      const r = pause();
      if (!r.ok) fehlerWo(r.fehler);
    });
    $("btnStart").addEventListener("click", () => stop());
    $("btnWeiter").addEventListener("click", () => resume());
    $("btnPauseStop").addEventListener("click", () => {
      $("pauseBlatt").hidden = true;
      stop();
    });
    $("btnPassWeiter").addEventListener("click", () => {
      passOffen = false;
      render();
    });
    $("btnEndeStart").addEventListener("click", () => stop());
    $("btnNeu").addEventListener("click", () => führeAktion("reset"));
    $("btnNeustart").addEventListener("click", () => führeAktion("reset"));
    $("btnAussteigen").addEventListener("click", () => führeAktion("aussteigen"));
    $("btnWeniger").addEventListener("click", () => {
      const schritt = schrittFuer(spiel);
      ziel = Math.max((spiel ? spiel.hoechster : 0) + schritt, ziel - schritt);
      render();
    });
    $("btnMehr").addEventListener("click", () => {
      const meine = ich();
      if (!meine) return;
      const schritt = schrittFuer(spiel);
      ziel = Math.min(meine.einsatz + meine.chips, ziel + schritt);
      render();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (!$("pauseBlatt").hidden) { $("pauseBlatt").hidden = true; resume(); }
        else if (!$("passBlatt").hidden) { $("passBlatt").hidden = true; passOffen = false; render(); }
      }
    });
  }

  // ------------------------------------------------------------- Start
  function initialisiere() {
    wahl.stil = stilAusZentral(window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch");
    setzeStil(wahl.stil, false);
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel((wert) => { if (!stilExtern) setzeStil(wert, false); });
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
  window.Poker = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
