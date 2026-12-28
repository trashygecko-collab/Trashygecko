/* Skat – Regeln (32 Karten, 3 Spieler, deutscher Skat nach ISkO-Grundregeln).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (skat.go). Die Oberfläche und die
   Bots rufen ausschließlich diese Funktionen auf; jede Aktion wird hier
   geprüft.

   Modi: Farbspiel (Karo/Herz/Pik/Kreuz), Grand, Null, optional Ramsch
   (Hausregel, nur wenn alle passen). Reizen nach Mittelhand/Vorhand/
   Hinterhand mit Vorrang Vorhand > Mittelhand > Hinterhand. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.SkatRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FARBEN = ["karo", "herz", "pik", "kreuz"];
  var FARBE_TEXT = { karo: "Karo", herz: "Herz", pik: "Pik", kreuz: "Kreuz" };
  var FARBE_KURZ = { karo: "♦", herz: "♥", pik: "♠", kreuz: "♣" };
  var FARBE_ROT = { karo: true, herz: true, pik: false, kreuz: false };
  var WERTE = [7, 8, 9, 10, 11, 12, 13, 14];
  var WERT_TEXT = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "B", 12: "D", 13: "K", 14: "A" };
  var WERT_NAME = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "Bube", 12: "Dame", 13: "König", 14: "Ass" };
  var AUGEN = { 7: 0, 8: 0, 9: 0, 10: 10, 11: 2, 12: 3, 13: 4, 14: 11 };
  var BUBEN = ["kreuz-11", "pik-11", "herz-11", "karo-11"];
  var SPIELARTEN = ["karo", "herz", "pik", "kreuz", "grand", "null"];
  var SPIELART_TEXT = { karo: "Karo", herz: "Herz", pik: "Pik", kreuz: "Kreuz", grand: "Grand", null: "Null", ramsch: "Ramsch" };
  var GRUNDWERT = { karo: 9, herz: 10, pik: 11, kreuz: 12, grand: 24 };
  var NULLWERT = { null: 23, nullHand: 35, nullOuvert: 46, nullOuvertHand: 59 };
  var TRUMPF_FOLGE = [14, 10, 13, 12, 9, 8, 7];
  var BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  var RUMSCH_HAUSREGEL = "Ramsch (Hausregel): Nur die vier Buben sind Trumpf (Kreuz > Pik > Herz > Karo), Fehlfarben A, 10, K, D, 9, 8, 7. Der Skat bleibt verdeckt und zählt dem Spieler mit dem letzten Stich. Wer die meisten Augen hat, verliert und schreibt seine Augen als Minuspunkte; bei Gleichstand schreiben alle Betroffenen ihren Betrag. Keine Sonderwertung für Jungfrau oder Durchmarsch.";

  /* --------------------------------------------------------------- Karten */
  function neuesDeck() {
    var deck = [];
    for (var f = 0; f < FARBEN.length; f++) {
      for (var w = 0; w < WERTE.length; w++) {
        var farbe = FARBEN[f], wert = WERTE[w];
        deck.push({ id: farbe + "-" + wert, farbe: farbe, wert: wert });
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
    if (spielart === "null") return false;
    if (karte.wert === 11) return spielart === "karo" || spielart === "herz" || spielart === "pik" || spielart === "kreuz" || spielart === "grand" || spielart === "ramsch";
    if (spielart === "grand" || spielart === "ramsch") return false;
    return karte.farbe === (trumpf || spielart);
  }

  function kartenRang(karte, spielart, trumpf) {
    if (istTrumpf(karte, spielart, trumpf)) {
      if (karte.wert === 11) {
        var bube = ["kreuz", "pik", "herz", "karo"].indexOf(karte.farbe);
        return 100 + (4 - bube);
      }
      return 90 + (6 - TRUMPF_FOLGE.indexOf(karte.wert));
    }
    var folge;
    if (spielart === "null") folge = [14, 13, 12, 11, 10, 9, 8, 7];
    else if (spielart === "ramsch") folge = [14, 10, 13, 12, 9, 8, 7];
    else folge = [14, 10, 13, 12, 9, 8, 7];
    var pos = folge.indexOf(karte.wert);
    return folge.length - 1 - pos; /* 7..0 innerhalb der Farbe */
  }

  function trumpfName(spielart, trumpf) {
    if (spielart === "grand") return "Grand – nur die vier Buben";
    if (spielart === "null") return "Null – kein Trumpf";
    if (spielart === "ramsch") return "Ramsch – nur die vier Buben";
    return FARBE_TEXT[spielart || trumpf] + " (Buben und " + FARBE_TEXT[spielart || trumpf] + ")";
  }

  /* ------------------------------------------------------------ Reizwerte */
  function reizwerteBauen() {
    var menge = {};
    function dazu(v) { if (v >= 18 && v <= 264) menge[v] = true; }
    var farbGrund = [9, 10, 11, 12];
    for (var i = 0; i < farbGrund.length; i++) {
      for (var m = 1; m <= 18; m++) dazu(farbGrund[i] * m);
    }
    for (var g = 1; g <= 11; g++) dazu(24 * g);
    [23, 35, 46, 59].forEach(dazu);
    return Object.keys(menge).map(Number).sort(function (a, b) { return a - b; });
  }
  var REIZWERTE = reizwerteBauen();
  function istReizwert(w) { return REIZWERTE.indexOf(Number(w)) >= 0; }
  function naechsterReizwert(w) {
    for (var i = 0; i < REIZWERTE.length; i++) if (REIZWERTE[i] > w) return REIZWERTE[i];
    return 0;
  }

  /* -------------------------------------------------------------- Spitzen */
  function trumpfReihe(spielart) {
    if (spielart === "grand") return BUBEN.slice();
    if (spielart === "karo" || spielart === "herz" || spielart === "pik" || spielart === "kreuz") {
      var reihe = BUBEN.slice();
      for (var i = 0; i < TRUMPF_FOLGE.length; i++) reihe.push(spielart + "-" + TRUMPF_FOLGE[i]);
      return reihe;
    }
    return [];
  }
  function spitzenBerechnen(alleKarten, spielart) {
    var reihe = trumpfReihe(spielart);
    if (!reihe.length) return { anzahl: 0, mit: false, text: "ohne 0" };
    var haben = {};
    for (var i = 0; i < alleKarten.length; i++) haben[alleKarten[i].id] = true;
    var mit = !!haben[reihe[0]];
    var n = 0;
    if (mit) {
      for (var a = 0; a < reihe.length; a++) { if (haben[reihe[a]]) n++; else break; }
    } else {
      for (var b = 0; b < reihe.length; b++) { if (!haben[reihe[b]]) n++; else break; }
    }
    return { anzahl: n, mit: mit, text: (mit ? "mit " : "ohne ") + n };
  }

  /* ---------------------------------------------------------- Spielwerte */
  function ansageNormalisieren(spielart, hand, angabe) {
    angabe = angabe || {};
    var istNull = spielart === "null";
    var schneider = !istNull && !!angabe.schneider;
    var schwarz = !istNull && !!angabe.schwarz;
    var ouvert = !!angabe.ouvert;
    if (istNull) { schneider = false; schwarz = false; }
    if (ouvert && !istNull) { schneider = true; schwarz = true; hand = true; }
    if (schwarz && !istNull) schneider = true;
    if ((schneider || schwarz) && !hand) return null; /* nur als Handspiel */
    return {
      spielart: spielart, hand: !!hand,
      schneiderAngesagt: schneider, schwarzAngesagt: schwarz, ouvert: ouvert
    };
  }
  function stufenBasis(hand, schneiderAngesagt, schwarzAngesagt, ouvert) {
    var stufen = 1;
    if (hand) stufen += 1;
    if (schneiderAngesagt) stufen += 2; /* Schneider + angesagt */
    if (schwarzAngesagt) stufen += 2;    /* Schwarz + angesagt */
    if (ouvert) stufen += 1;
    return stufen;
  }
  function nullWert(hand, ouvert) {
    if (hand && ouvert) return NULLWERT.nullOuvertHand;
    if (ouvert) return NULLWERT.nullOuvert;
    if (hand) return NULLWERT.nullHand;
    return NULLWERT.null;
  }
  /* Vorläufiger Spielwert einer Ansage (ohne erreichtes Schneider/Schwarz). */
  function spielwertAnsage(spielart, hand, angabe, spitzen) {
    var norm = ansageNormalisieren(spielart, hand, angabe);
    if (!norm) return null;
    if (spielart === "null") {
      return { spielwert: nullWert(norm.hand, norm.ouvert), stufen: 0, spitzen: { anzahl: 0, mit: false, text: "ohne 0" }, norm: norm };
    }
    var wert = GRUNDWERT[spielart] * (spitzen.anzahl + stufenBasis(norm.hand, norm.schneiderAngesagt, norm.schwarzAngesagt, norm.ouvert));
    return {
      spielwert: wert,
      stufen: stufenBasis(norm.hand, norm.schneiderAngesagt, norm.schwarzAngesagt, norm.ouvert),
      spitzen: spitzen, norm: norm
    };
  }

  /* ----------------------------------------------------------- Spielstand */
  function neueSpieler(opts) {
    opts = opts || {};
    var namen = Array.isArray(opts.namen) ? opts.namen.slice(0, 3) : ["Du", BOT_NAMEN[0], BOT_NAMEN[1]];
    while (namen.length < 3) namen.push(BOT_NAMEN[namen.length]);
    var bots = Array.isArray(opts.bots) ? opts.bots : [false, true, true];
    var stufen = Array.isArray(opts.stufen) ? opts.stufen : [];
    var spieler = [];
    for (var i = 0; i < 3; i++) {
      spieler.push({
        sitz: i, name: String(namen[i] || ("Spieler " + (i + 1))),
        bot: !!bots[i],
        stufe: stufen[i] === "leicht" || stufen[i] === "schwer" ? stufen[i] : "mittel",
        gesamt: 0, rundenSiege: 0
      });
    }
    return spieler;
  }

  function neuesSpiel(opts) {
    opts = opts || {};
    var runden = Number(opts.runden) || 12;
    var seed = opts.seed === undefined || opts.seed === null ? Math.floor(Math.random() * 2147483647) : Number(opts.seed);
    var st = {
      seed: seed >>> 0,
      rngState: (seed >>> 0) || 1,
      rundenZiel: Math.max(1, Math.min(36, runden)),
      ramsch: !!opts.ramsch,
      spieler: neueSpieler(opts),
      geber: opts.geber === undefined ? 2 : ((Number(opts.geber) % 3) + 3) % 3,
      runde: 0, gespielteRunden: 0,
      haende: [[], [], []], skat: [],
      phase: "reizen", zug: -1,
      vorhand: 0, mittelhand: 1, hinterhand: 2,
      reiz: null, alleinspieler: null,
      spielart: null, trumpf: null,
      hand: false, schneiderAngesagt: false, schwarzAngesagt: false, ouvert: false,
      reizwert: 0, angesagt: null,
      spitzen: { anzahl: 0, mit: false, text: "ohne 0" },
      spielwert: 0, stufen: 0,
      stich: [], letzterStich: null, stichNr: 1,
      stiche: [0, 0, 0], punkte: [0, 0, 0],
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

  function reizStarten(st) {
    st.vorhand = (st.geber + 1) % 3;
    st.mittelhand = (st.geber + 2) % 3;
    st.hinterhand = st.geber;
    st.phase = "reizen";
    st.reiz = {
      teil: "MV", anbieter: st.mittelhand, hoerer: st.vorhand,
      wert: 0, hoechstbieter: -1, zug: st.mittelhand, naechster: 18,
      log: []
    };
    st.zug = st.mittelhand;
    st.reiz.log.push(st.spieler[st.geber].name + " gibt. " +
      st.spieler[st.vorhand].name + " ist Vorhand, " +
      st.spieler[st.mittelhand].name + " Mittelhand, " +
      st.spieler[st.hinterhand].name + " Hinterhand.");
  }

  function neueGeben(st) {
    st.runde++;
    var deck = mischen(st, neuesDeck());
    var idx = 0;
    st.haende = [[], [], []];
    var reihe = [(st.geber + 1) % 3, (st.geber + 2) % 3, st.geber];
    function gib(anzahl) {
      for (var r = 0; r < 3; r++) {
        for (var a = 0; a < anzahl; a++) {
          st.haende[reihe[r]].push(deck[idx++]);
        }
      }
    }
    gib(3);
    st.skat = [deck[idx++], deck[idx++]];
    gib(4);
    gib(3);
    for (var i = 0; i < 3; i++) {
      st.haende[i].sort(kartenSort);
    }
    st.eingepasst = false;
    st.alleinspieler = null;
    st.spielart = null; st.trumpf = null;
    st.hand = false; st.schneiderAngesagt = false; st.schwarzAngesagt = false; st.ouvert = false;
    st.reizwert = 0; st.angesagt = null;
    st.spitzen = { anzahl: 0, mit: false, text: "ohne 0" };
    st.spielwert = 0; st.stufen = 0;
    st.stich = []; st.letzterStich = null; st.stichNr = 1;
    st.stiche = [0, 0, 0]; st.punkte = [0, 0, 0];
    st.gespielt = [];
    st.ergebnis = null;
    reizStarten(st);
  }

  function kartenSort(a, b) {
    var fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
    if (fa !== fb) return fa - fb;
    return a.wert - b.wert;
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) { var o = { ok: true }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }

  /* --------------------------------------------------------------- Reizen */
  function bieten(st, seat, wert) {
    if (!st || st.phase !== "reizen") return fehler("Es wird gerade nicht gereizt.");
    var rz = st.reiz;
    if (seat !== rz.zug || seat !== rz.anbieter) return fehler("Du bist nicht am Reizen.");
    var w = (wert === undefined || wert === null || wert === "") ? rz.naechster : Number(wert);
    if (!istReizwert(w) || w <= rz.wert) return fehler("Dieser Reizwert ist nicht möglich.");
    rz.wert = w;
    rz.hoechstbieter = seat;
    rz.zug = rz.hoerer;
    rz.naechster = naechsterReizwert(w);
    rz.log.push(st.spieler[seat].name + " bietet " + w + ".");
    st.zug = rz.zug;
    return erfolg({ wert: w });
  }

  function halten(st, seat) {
    if (!st || st.phase !== "reizen") return fehler("Es wird gerade nicht gereizt.");
    var rz = st.reiz;
    if (seat !== rz.zug || seat !== rz.hoerer) return fehler("Du kannst jetzt nicht halten.");
    if (rz.wert <= 0) return fehler("Es liegt noch kein Gebot vor.");
    rz.hoechstbieter = seat;
    rz.zug = rz.anbieter;
    rz.log.push(st.spieler[seat].name + " hält " + rz.wert + ".");
    st.zug = rz.zug;
    return erfolg();
  }

  function passen(st, seat) {
    if (!st || (st.phase !== "reizen" && st.phase !== "vorhandWahl")) return fehler("Du kannst jetzt nicht passen.");
    if (st.phase === "vorhandWahl") {
      if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
      return allePassen(st);
    }
    var rz = st.reiz;
    if (seat !== rz.zug) return fehler("Du bist nicht am Zug.");
    var warAnbieter = seat === rz.anbieter;
    rz.log.push(st.spieler[seat].name + " passt.");
    if (warAnbieter) {
      if (rz.hoechstbieter >= 0) {
        return reizGewonnen(st, rz.hoechstbieter, rz.wert);
      }
      if (rz.teil === "MV") {
        /* Mittelhand passt sofort: Hinterhand reizt Vorhand. */
        rz.teil = "RH";
        rz.anbieter = st.hinterhand;
        rz.hoerer = st.vorhand;
        rz.wert = 0; rz.hoechstbieter = -1;
        rz.zug = st.hinterhand; rz.naechster = 18;
        st.zug = rz.zug;
        return erfolg();
      }
      /* Hinterhand passt sofort, Mittelhand hatte gepasst: Vorhand entscheidet. */
      st.phase = "vorhandWahl";
      rz.zug = st.vorhand;
      st.zug = st.vorhand;
      rz.log.push(st.spieler[st.vorhand].name + " darf für 18 spielen oder passen.");
      return erfolg();
    }
    /* Hoerer passt. */
    if (rz.teil === "MV") {
      /* Vorhand passt auf Mittelhands Gebot: Hinterhand reizt Mittelhand weiter. */
      var verbleibend = rz.anbieter;
      rz.teil = "RH";
      rz.anbieter = st.hinterhand;
      rz.hoerer = verbleibend;
      rz.zug = st.hinterhand;
      rz.naechster = naechsterReizwert(rz.wert) || rz.wert;
      st.zug = rz.zug;
      return erfolg();
    }
    /* RH: der Verbliebene passt auf Hinterhands Gebot -> Hinterhand gewinnt. */
    return reizGewonnen(st, rz.anbieter, rz.wert);
  }

  function vorhandSpielen(st, seat) {
    if (!st || st.phase !== "vorhandWahl") return fehler("Vorhand entscheidet jetzt über ein Spiel für 18.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    st.reiz.log.push(st.spieler[seat].name + " spielt für 18.");
    return reizGewonnen(st, seat, 18);
  }

  function allePassen(st) {
    if (st.ramsch) return starteRamsch(st);
    st.eingepasst = true;
    st.ergebnis = ergebnisEingepasst(st);
    st.phase = "runde";
    st.zug = -1;
    st.reiz.zug = -1;
    return erfolg({ eingepasst: true });
  }

  function ergebnisEingepasst(st) {
    return {
      eingepasst: true, ramsch: false, runde: st.runde,
      spielEnde: false, gesamtsieger: [],
      gesamt: st.spieler.map(function (p) { return p.gesamt; }),
      punkte: st.punkte.slice(), stiche: st.stiche.slice(),
      abrechnung: [0, 0, 0], skat: kopiereKarten(st.skat),
      text: "Alle haben gepasst – eingepasst. Es wird neu gegeben."
    };
  }

  function reizGewonnen(st, winner, wert) {
    st.alleinspieler = winner;
    st.reizwert = wert;
    st.reiz.ergebnis = { gewinner: winner, wert: wert };
    st.reiz.zug = -1;
    st.zug = winner;
    st.phase = "skatWahl";
    st.reiz.log.push(st.spieler[winner].name + " wird Alleinspieler bei " + wert + ".");
    return erfolg({ alleinspieler: winner, reizwert: wert });
  }

  function starteRamsch(st) {
    st.alleinspieler = null;
    st.reizwert = 0;
    st.spielart = "ramsch";
    st.trumpf = null;
    st.hand = false; st.schneiderAngesagt = false; st.schwarzAngesagt = false; st.ouvert = false;
    st.angesagt = { spielart: "ramsch" };
    st.phase = "spiel";
    st.zug = st.vorhand;
    st.stich = []; st.stichNr = 1; st.letzterStich = null;
    st.reiz.zug = -1;
    st.reiz.ergebnis = { gewinner: -1, wert: 0, ramsch: true };
    st.reiz.log.push("Alle haben gepasst – Ramsch (Hausregel). " + st.spieler[st.vorhand].name + " spielt aus.");
    return erfolg({ ramsch: true });
  }

  /* --------------------------------------------------- Skat / Ansage */
  function skatAufnehmen(st, seat) {
    if (!st || st.phase !== "skatWahl") return fehler("Jetzt wird kein Skat aufgenommen.");
    if (seat !== st.alleinspieler) return fehler("Nur der Alleinspieler darf den Skat aufnehmen.");
    if (st.haende[seat].length !== 10) return fehler("Der Skat wurde bereits aufgenommen.");
    st.haende[seat] = st.haende[seat].concat(st.skat);
    st.haende[seat].sort(kartenSort);
    st.skat = [];
    st.phase = "druecken";
    st.zug = seat;
    return erfolg();
  }

  function handSpielen(st, seat) {
    if (!st || st.phase !== "skatWahl") return fehler("Jetzt wird kein Handspiel gewählt.");
    if (seat !== st.alleinspieler) return fehler("Nur der Alleinspieler entscheidet über Hand.");
    st.hand = true;
    st.phase = "ansage";
    st.zug = seat;
    return erfolg();
  }

  function druecken(st, seat, kartenIds) {
    if (!st || st.phase !== "druecken") return fehler("Jetzt wird nicht gedrückt.");
    if (seat !== st.alleinspieler) return fehler("Nur der Alleinspieler drückt.");
    var ids = Array.isArray(kartenIds) ? kartenIds.map(String) : [];
    if (ids.length !== 2 || ids[0] === ids[1]) return fehler("Bitte genau zwei verschiedene Karten drücken.");
    var hand = st.haende[seat];
    var gewaehlt = [];
    for (var i = 0; i < ids.length; i++) {
      var k = hand.find(function (c) { return c.id === ids[i]; });
      if (!k) return fehler("Diese Karte ist nicht auf der Hand.");
      gewaehlt.push(k);
    }
    st.haende[seat] = hand.filter(function (c) { return ids.indexOf(c.id) < 0; });
    st.skat = gewaehlt.sort(kartenSort);
    st.phase = "ansage";
    st.zug = seat;
    return erfolg();
  }

  function ansagen(st, seat, angabe) {
    if (!st || st.phase !== "ansage") return fehler("Jetzt wird kein Spiel angesagt.");
    if (seat !== st.alleinspieler) return fehler("Nur der Alleinspieler sagt an.");
    angabe = angabe || {};
    var spielart = String(angabe.spielart || "").toLowerCase();
    if (SPIELARTEN.indexOf(spielart) < 0) return fehler("Unbekannte Spielart.");
    var norm = ansageNormalisieren(spielart, st.hand, angabe);
    if (!norm) return fehler("Schneider, Schwarz und Ouvert gibt es nur als Handspiel.");
    var alleKarten = st.haende[seat].concat(st.skat);
    var spitzen = spielart === "null" ? { anzahl: 0, mit: false, text: "ohne 0" } : spitzenBerechnen(alleKarten, spielart);
    var vor = spielwertAnsage(spielart, st.hand, angabe, spitzen);
    if (spielart === "null" && vor.spielwert < st.reizwert) {
      return fehler("Null ist mit " + vor.spielwert + " Punkten unter dem Reizwert " + st.reizwert + " nicht ansagbar.");
    }
    st.spielart = spielart;
    st.trumpf = spielart === "null" || spielart === "grand" ? null : spielart;
    st.hand = norm.hand;
    st.schneiderAngesagt = norm.schneiderAngesagt;
    st.schwarzAngesagt = norm.schwarzAngesagt;
    st.ouvert = norm.ouvert;
    st.spitzen = spitzen;
    st.stufen = vor.stufen;
    st.spielwert = vor.spielwert;
    st.angesagt = norm;
    st.phase = "spiel";
    st.zug = st.vorhand;
    st.stich = []; st.stichNr = 1; st.letzterStich = null;
    st.gespielt = [];
    st.reiz.log.push(st.spieler[seat].name + " sagt " + SPIELART_TEXT[spielart] +
      (norm.ouvert ? " Ouvert" : "") + (spielart !== "null" ? " (Hand" + (norm.schneiderAngesagt ? ", Schneider" : "") + (norm.schwarzAngesagt ? ", Schwarz" : "") + ")" : (norm.hand ? " Hand" : "")) +
      " – Spielwert " + vor.spielwert + ".");
    return erfolg({ spielwert: vor.spielwert });
  }

  /* ----------------------------------------------------------- Stiche */
  function stichGewinner(stich, spielart, trumpf) {
    if (!stich || !stich.length) return -1;
    var lead = stich[0].karte;
    var leadTrumpf = istTrumpf(lead, spielart, trumpf);
    var best = stich[0];
    var bestTrumpf = leadTrumpf;
    var bestRang = kartenRang(best.karte, spielart, trumpf);
    for (var i = 1; i < stich.length; i++) {
      var s = stich[i], k = s.karte;
      var tr = istTrumpf(k, spielart, trumpf);
      var rang = kartenRang(k, spielart, trumpf);
      if (tr && !bestTrumpf) {
        best = s; bestTrumpf = true; bestRang = rang;
      } else if (tr === bestTrumpf) {
        if (tr) {
          if (rang > bestRang) { best = s; bestRang = rang; }
        } else if (k.farbe === lead.farbe && rang > bestRang) {
          best = s; bestRang = rang;
        }
      }
    }
    return best.sitz;
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel" || st.zug !== seat) return [];
    var hand = st.haende[seat] || [];
    if (!st.stich.length) return hand.map(function (k) { return k.id; });
    var lead = st.stich[0].karte;
    var sp = st.spielart, tr = st.trumpf;
    var mitTrumpf = sp !== "null";
    var leadTrumpf = istTrumpf(lead, sp, tr);
    if (mitTrumpf && leadTrumpf) {
      var trumps = hand.filter(function (k) { return istTrumpf(k, sp, tr); });
      if (trumps.length) return trumps.map(function (k) { return k.id; });
      return hand.map(function (k) { return k.id; });
    }
    var gleiche = hand.filter(function (k) { return k.farbe === lead.farbe && !istTrumpf(k, sp, tr); });
    if (gleiche.length) return gleiche.map(function (k) { return k.id; });
    if (mitTrumpf) {
      var trumpfKarten = hand.filter(function (k) { return istTrumpf(k, sp, tr); });
      if (trumpfKarten.length) return trumpfKarten.map(function (k) { return k.id; });
    }
    return hand.map(function (k) { return k.id; });
  }

  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    var erlaubt = erlaubteKarten(st, seat);
    var id = String(karteId || "");
    if (erlaubt.indexOf(id) < 0) {
      var handHat = (st.haende[seat] || []).some(function (k) { return k.id === id; });
      if (!handHat) return fehler("Diese Karte hast du nicht auf der Hand.");
      return fehler("Bedien- oder Trumpfpflicht: Diese Karte darfst du nicht spielen.");
    }
    var hand = st.haende[seat];
    var karte = hand.find(function (k) { return k.id === id; });
    st.haende[seat] = hand.filter(function (k) { return k.id !== id; });
    st.stich.push({ sitz: seat, karte: kopiereKarte(karte) });
    st.gespielt.push(kopiereKarte(karte));
    if (st.stich.length < 3) {
      st.zug = (seat + 1) % 3;
      return erfolg();
    }
    var gewinner = stichGewinner(st.stich, st.spielart, st.trumpf);
    var augen = 0;
    for (var i = 0; i < st.stich.length; i++) augen += kartenWert(st.stich[i].karte);
    st.punkte[gewinner] += augen;
    st.stiche[gewinner] += 1;
    st.letzterStich = {
      nr: st.stichNr, karten: st.stich.slice(), gewinner: gewinner, punkte: augen
    };
    st.stich = [];
    st.stichNr++;
    if (st.stichNr > 10) {
      return beendeRunde(st);
    }
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, punkte: augen });
  }

  /* ------------------------------------------------------- Abrechnung */
  function multiplikatorBerechnen(st, schneiderErreicht, schwarzErreicht) {
    var stufen = 1;
    if (st.hand) stufen += 1;
    if (st.schneiderAngesagt || schneiderErreicht) stufen += 1;
    if (st.schneiderAngesagt) stufen += 1;
    if (st.schwarzAngesagt || schwarzErreicht) stufen += 1;
    if (st.schwarzAngesagt) stufen += 1;
    if (st.ouvert) stufen += 1;
    return stufen;
  }

  function beendeRunde(st) {
    var sp = st.spielart;
    var ergebnis;
    if (sp === "ramsch") ergebnis = ramschAbrechnen(st);
    else if (sp === "null") ergebnis = nullAbrechnen(st);
    else ergebnis = farbAbrechnen(st);

    for (var i = 0; i < 3; i++) {
      st.spieler[i].gesamt += ergebnis.abrechnung[i];
      if (ergebnis.sieger === i) st.spieler[i].rundenSiege += 1;
    }
    st.gespielteRunden++;
    ergebnis.gesamt = st.spieler.map(function (p) { return p.gesamt; });
    ergebnis.runde = st.runde;
    ergebnis.gespielteRunden = st.gespielteRunden;
    ergebnis.rundenZiel = st.rundenZiel;
    if (st.gespielteRunden >= st.rundenZiel) {
      st.phase = "ende";
      ergebnis.spielEnde = true;
      var max = Math.max.apply(null, ergebnis.gesamt);
      ergebnis.gesamtsieger = [];
      for (var s = 0; s < 3; s++) if (ergebnis.gesamt[s] === max) ergebnis.gesamtsieger.push(s);
      ergebnis.sieger = ergebnis.gesamtsieger.length === 1 ? ergebnis.gesamtsieger[0] : -1;
    } else {
      st.phase = "runde";
      ergebnis.spielEnde = false;
      ergebnis.gesamtsieger = [];
    }
    st.ergebnis = ergebnis;
    st.zug = -1;
    st.verlauf.push({
      runde: st.runde, spielart: sp, reizwert: st.reizwert,
      spielwert: ergebnis.spielwert, gewonnen: ergebnis.gewonnen,
      abrechnung: ergebnis.abrechnung.slice()
    });
    return erfolg({ ergebnis: true });
  }

  function farbAbrechnen(st) {
    var d = st.alleinspieler;
    var grund = GRUNDWERT[st.spielart];
    var skatAugen = 0;
    for (var i = 0; i < st.skat.length; i++) skatAugen += kartenWert(st.skat[i]);
    var declarerPunkte = st.punkte[d] + skatAugen;
    var schneiderErreicht = declarerPunkte >= 91;
    var schwarzErreicht = st.stiche[d] === 10;
    var stufen = multiplikatorBerechnen(st, schneiderErreicht, schwarzErreicht);
    var spielwert = grund * (st.spitzen.anzahl + stufen);
    var ueberreizt = spielwert < st.reizwert;
    var wert;
    if (ueberreizt) {
      wert = Math.ceil(st.reizwert / grund) * grund;
      if (wert < 18) wert = 18;
    } else {
      wert = spielwert;
    }
    var gewonnen = !ueberreizt && declarerPunkte >= 61 &&
      (!st.schneiderAngesagt || schneiderErreicht) &&
      (!st.schwarzAngesagt || schwarzErreicht);
    if (!gewonnen && ueberreizt) wert = Math.ceil(st.reizwert / grund) * grund;
    var abrechnung = [0, 0, 0];
    abrechnung[d] = gewonnen ? wert : -2 * wert;
    var sieger = gewonnen ? d : -1;
    return {
      rundensieger: sieger,
      eingepasst: false, ramsch: false,
      alleinspieler: d, spielart: st.spielart, trumpf: st.trumpf,
      hand: st.hand, schneiderAngesagt: st.schneiderAngesagt,
      schwarzAngesagt: st.schwarzAngesagt, ouvert: st.ouvert,
      reizwert: st.reizwert, spitzen: st.spitzen, spitzenText: st.spitzen.text,
      stufen: stufen, spielwert: spielwert, abgerechneterWert: wert,
      ueberreizt: ueberreizt, schneiderErreicht: schneiderErreicht,
      schwarzErreicht: schwarzErreicht, gewonnen: gewonnen, sieger: sieger,
      declarerPunkte: declarerPunkte, punkte: st.punkte.slice(),
      stiche: st.stiche.slice(), skat: kopiereKarten(st.skat), skatAugen: skatAugen,
      abrechnung: abrechnung,
      text: (gewonnen ? st.spieler[d].name + " gewinnt " : st.spieler[d].name + " verliert ") +
        st.spielart + " mit " + (gewonnen ? wert : wert) + " Punkten" +
        (ueberreizt ? " (überreizt: " + st.reizwert + " geboten)" : "") + "."
    };
  }

  function nullAbrechnen(st) {
    var d = st.alleinspieler;
    var wert = nullWert(st.hand, st.ouvert);
    var ueberreizt = wert < st.reizwert;
    var gewonnen = !ueberreizt && st.stiche[d] === 0;
    var abrechnung = [0, 0, 0];
    abrechnung[d] = gewonnen ? wert : -2 * wert;
    var artText = "Null" + (st.hand && st.ouvert ? " ouvert Hand" : st.ouvert ? " ouvert" : st.hand ? " Hand" : "");
    return {
      rundensieger: gewonnen ? d : -1,
      eingepasst: false, ramsch: false,
      alleinspieler: d, spielart: "null", trumpf: null,
      hand: st.hand, schneiderAngesagt: false, schwarzAngesagt: false, ouvert: st.ouvert,
      reizwert: st.reizwert, spitzen: { anzahl: 0, mit: false, text: "ohne 0" },
      spitzenText: "ohne 0", stufen: 0, spielwert: wert, abgerechneterWert: wert,
      ueberreizt: ueberreizt, schneiderErreicht: false, schwarzErreicht: false,
      gewonnen: gewonnen, sieger: gewonnen ? d : -1,
      declarerPunkte: st.punkte[d], punkte: st.punkte.slice(), stiche: st.stiche.slice(),
      skat: kopiereKarten(st.skat), skatAugen: st.skat.reduce(function (a, k) { return a + kartenWert(k); }, 0),
      abrechnung: abrechnung, nullArt: artText,
      text: st.spieler[d].name + (gewonnen ? " gewinnt " : " verliert ") + artText + " (" + wert + " Punkte)" +
        (ueberreizt ? " – überreizt" : "") + "."
    };
  }

  function ramschAbrechnen(st) {
    var punkte = st.punkte.slice();
    var skatAugen = st.skat.reduce(function (a, k) { return a + kartenWert(k); }, 0);
    var letzterGewinner = st.letzterStich ? st.letzterStich.gewinner : -1;
    if (letzterGewinner >= 0) punkte[letzterGewinner] += skatAugen;
    var max = Math.max(punkte[0], punkte[1], punkte[2]);
    var verlieren = [];
    for (var i = 0; i < 3; i++) if (punkte[i] === max) verlieren.push(i);
    var abrechnung = [0, 0, 0];
    for (var v = 0; v < verlieren.length; v++) abrechnung[verlieren[v]] = -punkte[verlieren[v]];
    var namen = verlieren.map(function (i) { return st.spieler[i].name; }).join(" und ");
    return {
      rundensieger: -1,
      eingepasst: false, ramsch: true,
      alleinspieler: -1, spielart: "ramsch", trumpf: "buben",
      hand: false, schneiderAngesagt: false, schwarzAngesagt: false, ouvert: false,
      reizwert: 0, spitzen: { anzahl: 0, mit: false, text: "ohne 0" },
      spitzenText: "ohne 0", stufen: 0, spielwert: 0, abgerechneterWert: 0,
      ueberreizt: false, schneiderErreicht: false, schwarzErreicht: false,
      gewonnen: false, sieger: -1,
      declarerPunkte: 0, punkte: punkte, stiche: st.stiche.slice(),
      skat: kopiereKarten(st.skat), skatAugen: skatAugen,
      letzterStichGewinner: letzterGewinner,
      ramschVerlierer: verlieren, ramschHoechst: max,
      abrechnung: abrechnung,
      text: "Ramsch: " + namen + (verlieren.length > 1 ? " haben" : " hat") +
        " die meisten Augen (" + max + ") und " + (verlieren.length > 1 ? "schreiben" : "schreibt") +
        " Minuspunkte."
    };
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "runde") return fehler("Die nächste Runde ist jetzt nicht möglich.");
    st.geber = (st.geber + 1) % 3;
    st.eingepasst = false;
    neueGeben(st);
    return erfolg();
  }

  /* ------------------------------------------------------------- Sicht */
  function sicht(st, spielerIdx) {
    if (!st) return null;
    if (st.phase === "ende" || st.phase === "runde") {
      /* full skat shown at round end */
    }
    var idx = Number(spielerIdx);
    if (!(idx >= 0 && idx < 3)) idx = 0;
    var hand = kopiereKarten(st.haende[idx] || []);
    var erlaubt = st.phase === "spiel" && st.zug === idx ? erlaubteKarten(st, idx) : [];
    /* Nach dem Aufnehmen kennt der Alleinspieler seine gedrückten Karten.
       Beim Handspiel bleibt der Skat bis Rundenende verdeckt. */
    var skatBekannt = null;
    if (idx === st.alleinspieler && st.phase === "ansage" && !st.hand) {
      skatBekannt = kopiereKarten(st.skat);
    }
    var spieler = [];
    for (var i = 0; i < 3; i++) {
      var p = st.spieler[i];
      spieler.push({
        sitz: i, name: p.name, bot: !!p.bot,
        stufe: p.bot ? p.stufe : null,
        gesamt: p.gesamt, rundenSiege: p.rundenSiege || 0,
        punkte: st.punkte[i] || 0, stiche: st.stiche[i] || 0,
        handAnzahl: (st.haende[i] || []).length,
        istGeber: st.geber === i,
        istVorhand: st.vorhand === i,
        istMittelhand: st.mittelhand === i,
        istHinterhand: st.hinterhand === i,
        alleinspieler: st.alleinspieler === i
      });
    }
    var offen = st.phase === "spiel" && st.ouvert && st.alleinspieler !== null && st.alleinspieler !== undefined;
    var offeneHand = offen ? kopiereKarten(st.haende[st.alleinspieler] || []) : null;
    var reiz = null;
    if (st.reiz) {
      reiz = {
        teil: st.reiz.teil, anbieter: st.reiz.anbieter, hoerer: st.reiz.hoerer,
        wert: st.reiz.wert, hoechstbieter: st.reiz.hoechstbieter,
        zug: st.reiz.zug, naechster: st.reiz.naechster,
        log: (st.reiz.log || []).slice(-12)
      };
    }
    return {
      sitz: idx,
      phase: st.phase,
      status: st.phase === "ende" ? "finished" : "active",
      runde: st.runde, gespielteRunden: st.gespielteRunden,
      rundenZiel: st.rundenZiel, ramsch: !!st.ramsch,
      geber: st.geber, vorhand: st.vorhand, mittelhand: st.mittelhand, hinterhand: st.hinterhand,
      zug: st.zug === undefined ? -1 : st.zug,
      reiz: reiz,
      hand: hand,
      erlaubt: erlaubt,
      skatBekannt: skatBekannt,
      spieler: spieler,
      alleinspieler: st.alleinspieler,
      spielart: st.spielart, trumpf: st.trumpf,
      trumpfAnzeige: st.spielart ? trumpfName(st.spielart, st.trumpf) : "",
      handSpiel: !!st.hand,
      schneiderAngesagt: !!st.schneiderAngesagt,
      schwarzAngesagt: !!st.schwarzAngesagt,
      ouvert: !!st.ouvert,
      offen: offen, offeneHand: offeneHand,
      reizwert: st.reizwert,
      spitzen: st.spitzen,
      spielwert: st.spielwert,
      angesagt: st.angesagt,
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
      skatSichtbar: st.phase === "runde" || st.phase === "ende",
      skat: (st.phase === "runde" || st.phase === "ende") ? kopiereKarten(st.skat) : [],
      skatAnzahl: st.phase === "druecken" || st.phase === "spiel" ? st.skat.length : (st.phase === "reizen" || st.phase === "skatWahl" || st.phase === "ansage" ? 2 : st.skat.length),
      eingepasst: !!st.eingepasst,
      ergebnis: st.ergebnis || null,
      verlauf: (st.verlauf || []).slice()
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME, AUGEN: AUGEN,
    BUBEN: BUBEN, SPIELARTEN: SPIELARTEN, SPIELART_TEXT: SPIELART_TEXT,
    GRUNDWERT: GRUNDWERT, NULLWERT: NULLWERT, REIZWERTE: REIZWERTE,
    BOT_NAMEN: BOT_NAMEN, RUMSCH_HAUSREGEL: RUMSCH_HAUSREGEL,
    neuesDeck: neuesDeck, kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenWert: kartenWert, kartenName: kartenName, kartenKurz: kartenKurz,
    kartenSort: kartenSort,
    istTrumpf: istTrumpf, kartenRang: kartenRang, trumpfName: trumpfName,
    istReizwert: istReizwert, naechsterReizwert: naechsterReizwert,
    trumpfReihe: trumpfReihe, spitzenBerechnen: spitzenBerechnen,
    ansageNormalisieren: ansageNormalisieren, stufenBasis: stufenBasis,
    nullWert: nullWert, spielwertAnsage: spielwertAnsage,
    neuesSpiel: neuesSpiel, naechsteRunde: naechsteRunde,
    bieten: bieten, halten: halten, passen: passen, vorhandSpielen: vorhandSpielen,
    skatAufnehmen: skatAufnehmen, handSpielen: handSpielen, druecken: druecken, ansagen: ansagen,
    stichGewinner: stichGewinner, erlaubteKarten: erlaubteKarten, karteSpielen: karteSpielen,
    sicht: sicht
  };
});
