/* Schafkopf – Regeln (32 Karten, 4 Spieler, bayerisches Blatt).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (schafkopf.go). Die Oberfläche und die
   Bots rufen ausschließlich diese Funktionen auf; jede Aktion wird hier
   geprüft.

   Spielarten: Rufspiel (zwei gegen zwei, gerufene Sau), Wenz (nur die vier
   Unter sind Trumpf), Farbsolo (Ober, Unter und eine gewählte Farbe) und Tout
   (Farbsolo, das alle acht Stiche gewinnen muss).
   Bieten: Vorhand beginnt, jeder sagt einmal „weiter“ oder nennt ein Spiel.
   Rangfolge: Rufspiel < Wenz < Farbsolo < Tout; gleicher Rang entscheidet
   nach Sitzfolge ab Vorhand. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.SchafkopfRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FARBEN = ["eichel", "gras", "herz", "schellen"];
  var FARBE_TEXT = { eichel: "Eichel", gras: "Gras", herz: "Herz", schellen: "Schellen" };
  var FARBE_KURZ = { eichel: "♣", gras: "♠", herz: "♥", schellen: "♦" };
  var FARBE_ROT = { eichel: false, gras: false, herz: true, schellen: true };
  var WERTE = [7, 8, 9, 10, 11, 12, 13, 14];
  var WERT_TEXT = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "U", 12: "O", 13: "K", 14: "A" };
  var WERT_NAME = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "Unter", 12: "Ober", 13: "König", 14: "Sau" };
  var AUGEN = { 7: 0, 8: 0, 9: 0, 10: 10, 11: 2, 12: 3, 13: 4, 14: 11 };
  var SPIELARTEN = ["rufspiel", "wenz", "solo", "tout"];
  var SPIEL_RANG = { rufspiel: 1, wenz: 2, solo: 3, tout: 4 };
  var SPIELART_TEXT = { rufspiel: "Rufspiel", wenz: "Wenz", solo: "Farbsolo", tout: "Tout" };
  var GRUNDWERT = { rufspiel: 1, wenz: 5, solo: 5, tout: 10 };
  var BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  var RUF_FARBEN = ["eichel", "gras", "schellen"];
  var TRUMPF_FOLGE = [14, 10, 13, 9, 8, 7];
  var WENZ_FOLGE = [14, 10, 13, 12, 9, 8, 7];

  /* --------------------------------------------------------------- Karten */
  function neuesDeck() {
    var deck = [];
    for (var f = 0; f < FARBEN.length; f++) {
      for (var w = 0; w < WERTE.length; w++) {
        deck.push({ id: FARBEN[f] + "-" + WERTE[w], farbe: FARBEN[f], wert: WERTE[w] });
      }
    }
    return deck;
  }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return (liste || []).map(kopiereKarte); }
  function kartenWert(k) { return AUGEN[k.wert] || 0; }
  function kartenName(k) { return WERT_NAME[k.wert] + " " + FARBE_TEXT[k.farbe]; }
  function kartenKurz(k) { return WERT_TEXT[k.wert] + FARBE_KURZ[k.farbe]; }

  function istTrumpf(karte, spielart, trumpf) {
    if (!karte || !spielart) return false;
    if (spielart === "wenz") return karte.wert === 11;
    if (spielart === "rufspiel") return karte.wert === 12 || karte.wert === 11 || karte.farbe === "herz";
    if (spielart === "solo" || spielart === "tout") {
      return karte.wert === 12 || karte.wert === 11 || karte.farbe === (trumpf || "herz");
    }
    return false;
  }

  function kartenRang(karte, spielart, trumpf) {
    var fi = FARBEN.indexOf(karte.farbe);
    if (istTrumpf(karte, spielart, trumpf)) {
      if (spielart === "wenz") return 100 + (4 - fi);
      if (karte.wert === 12) return 200 + (4 - fi);
      if (karte.wert === 11) return 100 + (4 - fi);
      var pos = TRUMPF_FOLGE.indexOf(karte.wert);
      return 50 + (TRUMPF_FOLGE.length - pos);
    }
    if (spielart === "wenz") {
      return WENZ_FOLGE.length - WENZ_FOLGE.indexOf(karte.wert);
    }
    return TRUMPF_FOLGE.length - TRUMPF_FOLGE.indexOf(karte.wert);
  }

  function kartenSort(a, b) {
    var fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
    if (fa !== fb) return fa - fb;
    return a.wert - b.wert;
  }
  function handSortieren(hand, spielart, trumpf) {
    return (hand || []).slice().sort(function (a, b) {
      var ta = istTrumpf(a, spielart, trumpf);
      var tb = istTrumpf(b, spielart, trumpf);
      if (ta !== tb) return ta ? -1 : 1;
      if (ta && tb) return kartenRang(b, spielart, trumpf) - kartenRang(a, spielart, trumpf);
      var fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
      if (fa !== fb) return fa - fb;
      return kartenRang(b, spielart, trumpf) - kartenRang(a, spielart, trumpf);
    });
  }

  function trumpfName(spielart, trumpf) {
    if (spielart === "rufspiel") return "Ober, Unter und Herz";
    if (spielart === "wenz") return "nur die vier Unter";
    if (spielart === "solo" || spielart === "tout") {
      return "Ober, Unter und " + FARBE_TEXT[trumpf || "herz"];
    }
    return "";
  }
  function spielartName(spielart, trumpf) {
    if (!spielart) return "";
    if (spielart === "solo" || spielart === "tout") {
      return SPIELART_TEXT[spielart] + " " + FARBE_TEXT[trumpf || "herz"];
    }
    return SPIELART_TEXT[spielart] || spielart;
  }
  function beschreibeGebot(art, trumpf) {
    if (art === "solo" || art === "tout") return SPIELART_TEXT[art] + " " + FARBE_TEXT[trumpf || "herz"];
    return SPIELART_TEXT[art] || art;
  }

  /* ------------------------------------------------------------- Rufsau */
  function rufOptionen(hand) {
    var out = [];
    for (var i = 0; i < RUF_FARBEN.length; i++) {
      var f = RUF_FARBEN[i];
      var hatSau = (hand || []).some(function (k) { return k.farbe === f && k.wert === 14; });
      var hatFarbe = (hand || []).some(function (k) {
        return k.farbe === f && k.wert !== 12 && k.wert !== 11;
      });
      if (!hatSau && hatFarbe) out.push(f);
    }
    return out;
  }
  function hatRufOption(hand) { return rufOptionen(hand).length > 0; }

  function trumpfReihe(spielart, trumpf) {
    var ids = [];
    if (spielart === "wenz") {
      for (var i = 0; i < FARBEN.length; i++) ids.push(FARBEN[i] + "-11");
      return ids;
    }
    if (spielart === "rufspiel" || spielart === "solo" || spielart === "tout") {
      for (var o = 0; o < FARBEN.length; o++) ids.push(FARBEN[o] + "-12");
      for (var u = 0; u < FARBEN.length; u++) ids.push(FARBEN[u] + "-11");
      var tf = spielart === "rufspiel" ? "herz" : (trumpf || "herz");
      for (var k = 0; k < TRUMPF_FOLGE.length; k++) ids.push(tf + "-" + TRUMPF_FOLGE[k]);
    }
    return ids;
  }

  /* ---------------------------------------------------------- Spielstand */
  function neueSpieler(opts) {
    opts = opts || {};
    var namen = Array.isArray(opts.namen) ? opts.namen.slice(0, 4) : ["Du", BOT_NAMEN[0], BOT_NAMEN[1], BOT_NAMEN[2]];
    while (namen.length < 4) namen.push(BOT_NAMEN[namen.length - 1] || ("Spieler " + (namen.length + 1)));
    var bots = Array.isArray(opts.bots) ? opts.bots : [false, true, true, true];
    var stufenOpt = opts.stufen;
    function stufeFuer(i) {
      var s = Array.isArray(stufenOpt) ? stufenOpt[i] : (typeof stufenOpt === "string" ? stufenOpt : null);
      return s === "leicht" || s === "schwer" ? s : "mittel";
    }
    var spieler = [];
    for (var i = 0; i < 4; i++) {
      spieler.push({
        sitz: i, name: String(namen[i] || ("Spieler " + (i + 1))),
        bot: !!bots[i], stufe: bots[i] ? stufeFuer(i) : null,
        gesamt: 0, rundenSiege: 0
      });
    }
    return spieler;
  }

  function neuesSpiel(opts) {
    opts = opts || {};
    var runden = Number(opts.runden) || 12;
    var seed = opts.seed === undefined || opts.seed === null
      ? Math.floor(Math.random() * 2147483647) : Number(opts.seed);
    var st = {
      seed: seed >>> 0,
      rngState: (seed >>> 0) || 1,
      rundenZiel: Math.max(1, Math.min(36, runden)),
      spieler: neueSpieler(opts),
      geber: opts.geber === undefined ? 3 : ((Number(opts.geber) % 4) + 4) % 4,
      runde: 1, gespielteRunden: 0,
      haende: [[], [], [], []],
      startHaende: [[], [], [], []],
      phase: "bieten", zug: 0, vorhand: 0,
      bieten: null,
      spielart: null, trumpf: null, tout: false,
      declarer: null, soloSitz: null,
      rufFarbe: null, rufSau: null, rufPartner: null, rufPartnerBekannt: false,
      eingepasst: false,
      stich: [], letzterStich: null, stichNr: 1,
      stiche: [0, 0, 0, 0], punkte: [0, 0, 0, 0],
      gespielt: [],
      ergebnis: null,
      verlauf: []
    };
    neueGeben(st);
    return st;
  }

  function zufall(st) {
    var t = st.rngState = (st.rngState + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function mischen(st, deck) {
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(zufall(st) * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    return deck;
  }

  function neueGeben(st) {
    var deck = mischen(st, neuesDeck());
    st.haende = [[], [], [], []];
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 8; j++) st.haende[i].push(kopiereKarte(deck[i * 8 + j]));
    }
    st.startHaende = [0, 1, 2, 3].map(function (s) { return kopiereKarten(st.haende[s]); });
    st.vorhand = (st.geber + 1) % 4;
    st.phase = "bieten";
    st.zug = st.vorhand;
    st.bieten = {
      reihe: [st.vorhand, (st.vorhand + 1) % 4, (st.vorhand + 2) % 4, (st.vorhand + 3) % 4],
      index: 0,
      bisher: null,
      gebote: [],
      log: []
    };
    st.spielart = null; st.trumpf = null; st.tout = false;
    st.declarer = null; st.soloSitz = null;
    st.rufFarbe = null; st.rufSau = null; st.rufPartner = null; st.rufPartnerBekannt = false;
    st.eingepasst = false;
    st.stich = []; st.letzterStich = null; st.stichNr = 1;
    st.stiche = [0, 0, 0, 0]; st.punkte = [0, 0, 0, 0];
    st.gespielt = [];
    st.ergebnis = null;
    st.bieten.log.push("Geber: " + st.spieler[st.geber].name + ". Vorhand: " + st.spieler[st.vorhand].name + ".");
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) { var o = { ok: true }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

  /* --------------------------------------------------------------- Bieten */
  function naechsterBieter(st) {
    var b = st.bieten;
    b.zug = null;
    if (b.index >= 4) { return auktionAbschluss(st); }
    st.zug = b.reihe[b.index];
    b.zug = st.zug;
    return erfolg({ zug: st.zug });
  }

  function weiter(st, seat) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht geboten.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    var b = st.bieten;
    b.gebote.push({ sitz: seat, art: null, trumpf: null });
    b.log.push(st.spieler[seat].name + " sagt weiter.");
    b.index++;
    return naechsterBieter(st);
  }

  function bieten(st, seat, art, trumpf) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht geboten.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    art = String(art || "").toLowerCase();
    trumpf = trumpf === undefined || trumpf === null ? null : String(trumpf).toLowerCase();
    if (!SPIEL_RANG[art]) return fehler("Diese Spielart gibt es nicht.");
    var hand = st.haende[seat] || [];
    if (art === "rufspiel" && !hatRufOption(hand)) {
      return fehler("Du hast keine rufbare Sau (Sau nicht selbst halten und eine Farbkarte der Farbe besitzen).");
    }
    if (art === "solo" || art === "tout") {
      if (FARBEN.indexOf(trumpf) < 0) return fehler("Bitte eine Trumpffarbe wählen.");
      if (!hand.some(function (k) { return k.farbe === trumpf; })) {
        return fehler("Für ein Farbsolo brauchst du mindestens eine Karte dieser Farbe.");
      }
    } else {
      trumpf = null;
    }
    var b = st.bieten;
    if (b.bisher && SPIEL_RANG[art] <= SPIEL_RANG[b.bisher.art]) {
      return fehler("Nur ein höherwertiges Spiel ist möglich (Rufspiel < Wenz < Farbsolo < Tout).");
    }
    var eintrag = { sitz: seat, art: art, trumpf: trumpf };
    b.gebote.push(eintrag);
    b.bisher = eintrag;
    b.log.push(st.spieler[seat].name + " sagt " + beschreibeGebot(art, trumpf) + ".");
    b.index++;
    return naechsterBieter(st);
  }

  function auktionAbschluss(st) {
    var b = st.bieten;
    b.zug = null;
    if (!b.bisher) {
      st.phase = "runde";
      st.zug = -1;
      st.eingepasst = true;
      b.log.push("Alle vier sagen weiter – eingepasst.");
      st.ergebnis = ergebnisEingepasst(st);
      return erfolg({ eingepasst: true });
    }
    var w = b.bisher;
    st.declarer = w.sitz;
    st.spielart = w.art;
    st.tout = w.art === "tout";
    st.soloSitz = w.art === "rufspiel" ? null : w.sitz;
    if (w.art === "rufspiel") {
      st.trumpf = "herz";
      st.phase = "sauWahl";
      st.zug = w.sitz;
      b.log.push(st.spieler[w.sitz].name + " spielt ein Rufspiel und ruft eine Sau.");
      return erfolg({ zug: st.zug });
    }
    st.trumpf = w.art === "wenz" ? null : w.trumpf;
    st.phase = "spiel";
    st.zug = st.vorhand;
    b.log.push(st.spieler[w.sitz].name + " spielt " + beschreibeGebot(w.art, st.trumpf) + ".");
    return erfolg({ zug: st.zug });
  }

  function sauWaehlen(st, seat, farbe) {
    if (!st || st.phase !== "sauWahl") return fehler("Es wird gerade keine Sau gerufen.");
    if (seat !== st.zug || seat !== st.declarer) return fehler("Du bist nicht am Zug.");
    farbe = String(farbe || "").toLowerCase();
    var opt = rufOptionen(st.haende[seat] || []);
    if (opt.indexOf(farbe) < 0) return fehler("Diese Sau kannst du nicht rufen.");
    var partner = -1;
    for (var i = 0; i < 4; i++) {
      if ((st.haende[i] || []).some(function (k) { return k.farbe === farbe && k.wert === 14; })) {
        partner = i;
        break;
      }
    }
    if (partner < 0 || partner === seat) return fehler("Die gerufene Sau ist nicht im Spiel.");
    st.rufFarbe = farbe;
    st.rufSau = { farbe: farbe, wert: 14, id: farbe + "-14" };
    st.rufPartner = partner;
    st.rufPartnerBekannt = false;
    st.phase = "spiel";
    st.zug = st.vorhand;
    st.bieten.log.push(st.spieler[seat].name + " ruft die " + FARBE_TEXT[farbe] + "-Sau.");
    return erfolg({ zug: st.zug });
  }

  /* --------------------------------------------------------------- Stiche */
  function schlaegt(kandidat, bisher, lead, spielart, trumpf) {
    var ct = istTrumpf(kandidat, spielart, trumpf);
    var bt = istTrumpf(bisher, spielart, trumpf);
    if (ct && !bt) return true;
    if (!ct && bt) return false;
    if (ct && bt) return kartenRang(kandidat, spielart, trumpf) > kartenRang(bisher, spielart, trumpf);
    if (kandidat.farbe !== lead.farbe) return false;
    if (bisher.farbe !== lead.farbe) return true;
    return kartenRang(kandidat, spielart, trumpf) > kartenRang(bisher, spielart, trumpf);
  }

  function stichGewinner(stich, spielart, trumpf) {
    if (!stich || !stich.length) return -1;
    var lead = stich[0].karte;
    var best = 0;
    for (var i = 1; i < stich.length; i++) {
      if (schlaegt(stich[i].karte, stich[best].karte, lead, spielart, trumpf)) best = i;
    }
    return stich[best].sitz;
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel" || st.zug !== seat) return [];
    var hand = st.haende[seat] || [];
    if (!st.stich.length) return hand.map(function (k) { return k.id; });
    var lead = st.stich[0].karte;
    var sp = st.spielart, tr = st.trumpf;
    var leadTrumpf = istTrumpf(lead, sp, tr);
    var pool;
    if (leadTrumpf) {
      var trumps = hand.filter(function (k) { return istTrumpf(k, sp, tr); });
      pool = trumps.length ? trumps : hand.slice();
    } else {
      var gleiche = hand.filter(function (k) { return k.farbe === lead.farbe && !istTrumpf(k, sp, tr); });
      pool = gleiche.length ? gleiche : hand.slice();
    }
    /* Die gerufene Sau bleibt beim Partner, bis ihre Farbe angespielt wird.
       Wird die Ruffarbe angespielt, muss er die Sau zugeben; vorher darf er
       sie nicht auf eine andere Farbe abwerfen (außer im letzten Stich). */
    if (sp === "rufspiel" && seat === st.rufPartner) {
      var sau = hand.find(function (k) { return k.farbe === st.rufFarbe && k.wert === 14; });
      if (sau) {
        if (!leadTrumpf && lead.farbe === st.rufFarbe) return [sau.id];
        if (st.stichNr < 8) {
          pool = pool.filter(function (k) { return k.id !== sau.id; });
          if (!pool.length) pool = [sau];
        }
      }
    }
    return pool.map(function (k) { return k.id; });
  }

  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    var erlaubt = erlaubteKarten(st, seat);
    var id = String(karteId || "");
    if (erlaubt.indexOf(id) < 0) {
      var hat = (st.haende[seat] || []).some(function (k) { return k.id === id; });
      if (!hat) return fehler("Diese Karte hast du nicht auf der Hand.");
      return fehler("Bedienpflicht: Diese Karte darfst du nicht spielen.");
    }
    var hand = st.haende[seat];
    var karte = hand.find(function (k) { return k.id === id; });
    st.haende[seat] = hand.filter(function (k) { return k.id !== id; });
    st.stich.push({ sitz: seat, karte: kopiereKarte(karte) });
    st.gespielt.push(kopiereKarte(karte));
    if (st.stich.length < 4) {
      st.zug = (seat + 1) % 4;
      return erfolg({ zug: st.zug });
    }
    var gewinner = stichGewinner(st.stich, st.spielart, st.trumpf);
    var augen = 0;
    for (var i = 0; i < st.stich.length; i++) augen += kartenWert(st.stich[i].karte);
    st.punkte[gewinner] += augen;
    st.stiche[gewinner] += 1;
    st.letzterStich = { nr: st.stichNr, karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }), gewinner: gewinner, punkte: augen };
    if (st.spielart === "rufspiel" && !st.rufPartnerBekannt &&
        st.stich.some(function (x) { return x.karte.farbe === st.rufFarbe && x.karte.wert === 14; })) {
      st.rufPartnerBekannt = true;
      st.bieten.log.push(st.spieler[st.rufPartner].name + " zeigt die gerufene Sau.");
    }
    st.stich = [];
    st.stichNr++;
    if (st.stichNr > 8) return beendeRunde(st);
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, punkte: augen });
  }

  /* ----------------------------------------------------------- Abrechnung */
  function laufendeBerechnen(st, gewinnerSitze) {
    var reihe = trumpfReihe(st.spielart, st.trumpf);
    var besitzer = {};
    for (var s = 0; s < 4; s++) {
      var hs = st.startHaende[s] || [];
      for (var h = 0; h < hs.length; h++) besitzer[hs[h].id] = s;
    }
    var anzahl = 0;
    for (var i = 0; i < reihe.length; i++) {
      var wer = besitzer[reihe[i]];
      if (wer === undefined || gewinnerSitze.indexOf(wer) < 0) break;
      anzahl++;
    }
    var minimum = st.spielart === "wenz" ? 2 : 3;
    return anzahl >= minimum ? anzahl : 0;
  }

  function ergebnisEingepasst(st) {
    return {
      eingepasst: true, runde: st.runde, spielart: null, trumpf: null,
      trumpfAnzeige: "", rufFarbe: null, rufPartner: null, declarer: null,
      spielerPunkte: 0, gegnerPunkte: 0, spielerStiche: 0, gegnerStiche: 0,
      gewonnen: false, schneider: false, schwarz: false, laufende: 0,
      grundwert: 0, tarif: 0,
      punkte: [0, 0, 0, 0], stiche: [0, 0, 0, 0],
      abrechnung: [0, 0, 0, 0], gesamt: st.spieler.map(function (p) { return p.gesamt; }),
      spielEnde: false, gesamtsieger: [],
      text: "Alle vier sagen weiter – eingepasst. Es wird neu gegeben."
    };
  }

  function beendeRunde(st) {
    st.zug = -1;
    var istRuf = st.spielart === "rufspiel";
    var declarer = st.declarer;
    var spielerSitze = istRuf ? [declarer, st.rufPartner] : [declarer];
    var spielerPunkte = 0, spielerStiche = 0;
    for (var i = 0; i < spielerSitze.length; i++) {
      spielerPunkte += st.punkte[spielerSitze[i]];
      spielerStiche += st.stiche[spielerSitze[i]];
    }
    var gegnerPunkte = 120 - spielerPunkte;
    var gegnerStiche = 8 - spielerStiche;
    var gewonnen = st.tout ? spielerStiche === 8 : spielerPunkte >= 61;
    var schneider = gewonnen ? spielerPunkte >= 91 : gegnerPunkte >= 90;
    var schwarz = gewonnen ? gegnerStiche === 0 : spielerStiche === 0;
    var siegerSitze = gewonnen ? spielerSitze : [0, 1, 2, 3].filter(function (s) { return spielerSitze.indexOf(s) < 0; });
    var laufende = laufendeBerechnen(st, siegerSitze);
    var grundwert = GRUNDWERT[st.spielart] || 1;
    var tarif = grundwert + (schneider ? 1 : 0) + (schwarz ? 2 : 0) + laufende;
    var abrechnung = [0, 0, 0, 0];
    if (istRuf) {
      var sieger = gewonnen ? spielerSitze : [0, 1, 2, 3].filter(function (s) { return spielerSitze.indexOf(s) < 0; });
      var verlierer = [0, 1, 2, 3].filter(function (s) { return sieger.indexOf(s) < 0; });
      for (var a = 0; a < sieger.length; a++) abrechnung[sieger[a]] += tarif;
      for (var b = 0; b < verlierer.length; b++) abrechnung[verlierer[b]] -= tarif;
    } else {
      for (var k = 0; k < 4; k++) {
        if (k === declarer) abrechnung[k] = gewonnen ? 3 * tarif : -3 * tarif;
        else abrechnung[k] = gewonnen ? -tarif : tarif;
      }
    }
    for (var p = 0; p < 4; p++) {
      st.spieler[p].gesamt += abrechnung[p];
      if (abrechnung[p] > 0) st.spieler[p].rundenSiege += 1;
    }
    st.gespielteRunden++;
    var spielEnde = st.gespielteRunden >= st.rundenZiel;
    var gesamt = st.spieler.map(function (sp) { return sp.gesamt; });
    var max = Math.max.apply(null, gesamt);
    var gesamtsieger = [];
    if (spielEnde) {
      for (var g = 0; g < 4; g++) if (gesamt[g] === max) gesamtsieger.push(g);
    }
    st.phase = spielEnde ? "ende" : "runde";
    var teile = [];
    if (st.tout) teile.push(spielartName(st.spielart, st.trumpf));
    else if (istRuf) teile.push("Rufspiel mit der " + FARBE_TEXT[st.rufFarbe] + "-Sau");
    else teile.push(spielartName(st.spielart, st.trumpf));
    if (!st.tout) teile.push((gewonnen ? "Spielerpartei " : "Gegenpartei ") + spielerPunkte + " : " + gegnerPunkte + " Augen");
    else teile.push("Spielerpartei " + spielerStiche + " : " + gegnerStiche + " Stiche");
    teile.push(gewonnen ? "gewonnen" : "verloren");
    if (schneider) teile.push("Schneider");
    if (schwarz) teile.push("Schwarz");
    if (laufende) teile.push(laufende + " Laufende");
    teile.push("Tarif " + tarif);
    st.ergebnis = {
      runde: st.runde, spielart: st.spielart, trumpf: st.trumpf,
      trumpfAnzeige: trumpfName(st.spielart, st.trumpf),
      rufFarbe: st.rufFarbe, rufPartner: st.rufPartner,
      declarer: st.declarer, partner: istRuf ? st.rufPartner : null,
      istRufspiel: istRuf, tout: !!st.tout,
      spielerPunkte: spielerPunkte, gegnerPunkte: gegnerPunkte,
      spielerStiche: spielerStiche, gegnerStiche: gegnerStiche,
      gewonnen: gewonnen, schneider: schneider, schwarz: schwarz,
      laufende: laufende, grundwert: grundwert, tarif: tarif,
      punkte: st.punkte.slice(), stiche: st.stiche.slice(),
      abrechnung: abrechnung.slice(), gesamt: gesamt.slice(),
      spielEnde: spielEnde, gesamtsieger: gesamtsieger,
      text: teile.join(" · ") + "."
    };
    st.verlauf.push({
      runde: st.runde, spielart: st.spielart, declarer: st.declarer,
      gewonnen: gewonnen, tarif: tarif, text: st.ergebnis.text
    });
    return erfolg({ gewinner: st.ergebnis.declarer, rundeBeendet: true, spielEnde: spielEnde });
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "runde") return fehler("Die nächste Runde ist jetzt nicht möglich.");
    var warEingepasst = !!st.eingepasst;
    st.geber = (st.geber + 1) % 4;
    if (!warEingepasst) st.runde += 1;
    neueGeben(st);
    return erfolg();
  }

  /* ------------------------------------------------------------- Sicht */
  function sicht(st, spielerIdx) {
    if (!st) return null;
    var idx = Number(spielerIdx);
    if (!(idx >= 0 && idx < 4)) idx = 0;
    var hand = kopiereKarten(st.haende[idx] || []);
    var erlaubt = st.phase === "spiel" && st.zug === idx ? erlaubteKarten(st, idx) : [];
    var phase = st.phase;
    var spieler = [];
    for (var i = 0; i < 4; i++) {
      var p = st.spieler[i];
      spieler.push({
        sitz: i, name: p.name, bot: !!p.bot,
        stufe: p.bot ? p.stufe : null,
        gesamt: p.gesamt, rundenSiege: p.rundenSiege || 0,
        punkte: st.punkte[i] || 0, stiche: st.stiche[i] || 0,
        handAnzahl: (st.haende[i] || []).length,
        istGeber: st.geber === i,
        istVorhand: st.vorhand === i,
        istDeclarer: st.declarer === i
      });
    }
    var laeuft = phase === "spiel" || phase === "runde" || phase === "ende";
    var eigenenRolle = null;
    if (laeuft && st.spielart) {
      if (st.spielart === "rufspiel") {
        eigenenRolle = (idx === st.declarer || idx === st.rufPartner) ? "spieler" : "gegner";
      } else {
        eigenenRolle = idx === st.declarer ? "spieler" : "gegner";
      }
    }
    var teamBekannt = [];
    if (laeuft && st.spielart) {
      if (st.spielart === "rufspiel") {
        if (idx === st.declarer) {
          if (st.rufPartnerBekannt && st.rufPartner !== null && st.rufPartner !== idx) teamBekannt.push(st.rufPartner);
        } else if (idx === st.rufPartner) {
          if (st.declarer !== null && st.declarer !== idx) teamBekannt.push(st.declarer);
        } else if (st.rufPartnerBekannt && st.rufPartner !== null) {
          for (var d = 0; d < 4; d++) {
            if (d !== idx && d !== st.declarer && d !== st.rufPartner) teamBekannt.push(d);
          }
        }
      } else if (idx !== st.declarer) {
        for (var q = 0; q < 4; q++) if (q !== idx && q !== st.declarer) teamBekannt.push(q);
      }
    }
    var partnerSicht = null;
    if (st.spielart === "rufspiel" && st.rufPartner !== null) {
      if (phase === "runde" || phase === "ende" || st.rufPartnerBekannt || idx === st.rufPartner) {
        partnerSicht = st.rufPartner;
      }
    }
    var b = st.bieten;
    var bieten = null;
    if (b) {
      bieten = {
        zug: b.zug === undefined ? null : b.zug,
        index: b.index,
        bisher: b.bisher ? { sitz: b.bisher.sitz, art: b.bisher.art, trumpf: b.bisher.trumpf } : null,
        gebote: (b.gebote || []).map(function (g) { return { sitz: g.sitz, art: g.art, trumpf: g.trumpf }; }),
        log: (b.log || []).slice(-14)
      };
    }
    return {
      sitz: idx,
      phase: phase,
      status: phase === "ende" ? "finished" : "active",
      runde: st.runde, gespielteRunden: st.gespielteRunden, rundenZiel: st.rundenZiel,
      geber: st.geber, vorhand: st.vorhand,
      zug: st.zug === undefined ? -1 : st.zug,
      hand: hand,
      erlaubt: erlaubt,
      spieler: spieler,
      bieten: bieten,
      spielart: st.spielart, trumpf: st.trumpf, tout: !!st.tout,
      trumpfAnzeige: st.spielart ? trumpfName(st.spielart, st.trumpf) : "",
      spielartName: st.spielart ? spielartName(st.spielart, st.trumpf) : "",
      declarer: st.declarer, soloSitz: st.soloSitz,
      rufFarbe: st.rufFarbe,
      rufSau: st.rufSau ? { farbe: st.rufSau.farbe, wert: st.rufSau.wert, id: st.rufSau.id } : null,
      rufPartner: partnerSicht,
      rufPartnerBekannt: !!st.rufPartnerBekannt,
      eigeneRolle: eigenenRolle,
      teamBekannt: teamBekannt,
      eingepasst: !!st.eingepasst,
      stich: (st.stich || []).map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      letzterStich: st.letzterStich ? {
        nr: st.letzterStich.nr,
        karten: st.letzterStich.karten.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
        gewinner: st.letzterStich.gewinner, punkte: st.letzterStich.punkte
      } : null,
      stichNr: st.stichNr,
      stiche: (st.stiche || []).slice(),
      punkte: (st.punkte || []).slice(),
      gespielt: kopiereKarten(st.gespielt || []),
      ergebnis: st.ergebnis || null,
      verlauf: (st.verlauf || []).slice()
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME, AUGEN: AUGEN,
    SPIELARTEN: SPIELARTEN, SPIEL_RANG: SPIEL_RANG, SPIELART_TEXT: SPIELART_TEXT,
    GRUNDWERT: GRUNDWERT, BOT_NAMEN: BOT_NAMEN, RUF_FARBEN: RUF_FARBEN,
    neuesDeck: neuesDeck, kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenWert: kartenWert, kartenName: kartenName, kartenKurz: kartenKurz,
    kartenSort: kartenSort, handSortieren: handSortieren,
    istTrumpf: istTrumpf, kartenRang: kartenRang, trumpfName: trumpfName,
    spielartName: spielartName, beschreibeGebot: beschreibeGebot,
    rufOptionen: rufOptionen, hatRufOption: hatRufOption,
    trumpfReihe: trumpfReihe, laufendeBerechnen: laufendeBerechnen,
    neuesSpiel: neuesSpiel, naechsteRunde: naechsteRunde,
    bieten: bieten, weiter: weiter, sauWaehlen: sauWaehlen,
    stichGewinner: stichGewinner, erlaubteKarten: erlaubteKarten, karteSpielen: karteSpielen,
    sicht: sicht
  };
});
