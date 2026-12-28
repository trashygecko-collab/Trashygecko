/* Doppelkopf – Regeln (48 Karten, 4 Spieler, DDV-Turnierspielregeln).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (doppelkopf.go). Die Oberfläche und die
   Bots rufen ausschließlich diese Funktionen auf; jede Aktion wird hier
   geprüft.

   Umfang:
   - 48 Karten (je zweimal 9, 10, Bube, Dame, König, Ass in Kreuz, Pik, Herz,
     Karo), 12 Karten je Hand, 240 Augen.
   - Vorbehalt ab Vorhand: gesund, Hochzeit oder Solo (Trumpfsolo, Farbsolo,
     Bubensolo, Damensolo, Fleischlos). Ein Solo geht vor die Hochzeit, unter
     mehreren Soli spielt der zuerst sitzende. Wer beide Kreuz-Damen hält und
     gesund sagt, spielt eine stille Hochzeit (zählt als Trumpfsolo).
   - Normalspiel: Re (die beiden Kreuz-Damen) gegen Kontra. Re braucht 121
     Augen, Kontra 120; hat nur Kontra angesagt, reichen Re 120.
   - Hochzeit: Klärungsstich = erster Stich unter den ersten drei, den ein
     anderer Spieler als der Hochzeiter holt. Holt der Hochzeiter alle drei,
     spielt er allein (Trumpfsolo).
   - Ansagen (Re/Kontra) und Absagen (keine 90, keine 60, keine 30, schwarz)
     mit den DDV-Kartenfristen (11/10/9/8/7 Handkarten; nach einer Hochzeit um
     den Klärungsstich verschoben; Erwiderung eine Karte später).
   - Abrechnung nach DDV: Sieg, unter 90/60/30/schwarz, Ansagen (2 je Ansage),
     Absagen (1 je Absage), Gegenpunkte gegen Absagen, gegen die Alten,
     Sonderpunkte (Fuchs gefangen, Doppelkopf, Karlchen). Soli ohne
     Sonderpunkte, Solist dreifach.
   - Gleiche Karten: die zuerst gespielte gewinnt (auch bei der Dulle). */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.DoppelkopfRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FARBEN = ["kreuz", "pik", "herz", "karo"];
  var FARBE_TEXT = { kreuz: "Kreuz", pik: "Pik", herz: "Herz", karo: "Karo" };
  var FARBE_KURZ = { kreuz: "♣", pik: "♠", herz: "♥", karo: "♦" };
  var FARBE_ROT = { kreuz: false, pik: false, herz: true, karo: true };
  var WERTE = [9, 10, 11, 12, 13, 14];
  var WERT_TEXT = { 9: "9", 10: "10", 11: "B", 12: "D", 13: "K", 14: "A" };
  var WERT_NAME = { 9: "Neun", 10: "Zehn", 11: "Bube", 12: "Dame", 13: "König", 14: "Ass" };
  var AUGEN = { 9: 0, 10: 10, 11: 2, 12: 3, 13: 4, 14: 11 };
  var SPIELARTEN = ["normalspiel", "hochzeit", "trumpfsolo", "farbsolo", "bubensolo", "damensolo", "fleischlos"];
  var SOLO_ARTEN = ["trumpfsolo", "farbsolo", "bubensolo", "damensolo", "fleischlos"];
  var SPIELART_TEXT = {
    normalspiel: "Normalspiel", hochzeit: "Hochzeit", trumpfsolo: "Trumpfsolo",
    farbsolo: "Farbsolo", bubensolo: "Bubensolo", damensolo: "Damensolo",
    fleischlos: "Fleischlos", stillesolo: "Stille Hochzeit"
  };
  var ANSAGEN = ["re", "kontra"];
  var ANSAGE_TEXT = { re: "Re", kontra: "Kontra" };
  var ABSAGEN = ["keine90", "keine60", "keine30", "schwarz"];
  var ABSAGE_TEXT = { keine90: "keine 90", keine60: "keine 60", keine30: "keine 30", schwarz: "schwarz" };
  var ABSAGE_STUFE = { keine90: 1, keine60: 2, keine30: 3, schwarz: 4 };
  var GEGEN_SCHWELLE = [120, 90, 60, 30];
  var BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];

  /* --------------------------------------------------------------- Karten */
  function neuesDeck() {
    var deck = [];
    for (var f = 0; f < FARBEN.length; f++) {
      for (var w = 0; w < WERTE.length; w++) {
        for (var nr = 1; nr <= 2; nr++) {
          deck.push({ id: FARBEN[f] + "-" + WERTE[w] + "-" + nr, farbe: FARBEN[f], wert: WERTE[w], nr: nr });
        }
      }
    }
    return deck;
  }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert, nr: k.nr || 1 }; }
  function kopiereKarten(liste) { return (liste || []).map(kopiereKarte); }
  function kartenWert(k) { return AUGEN[k.wert] || 0; }
  function kartenName(k) { return WERT_NAME[k.wert] + " " + FARBE_TEXT[k.farbe]; }
  function kartenKurz(k) { return WERT_TEXT[k.wert] + FARBE_KURZ[k.farbe]; }
  function istDulle(k) { return k && k.farbe === "herz" && k.wert === 10; }

  function istTrumpf(karte, spielart, trumpf) {
    if (!karte || !spielart) return false;
    if (spielart === "bubensolo") return karte.wert === 11;
    if (spielart === "damensolo") return karte.wert === 12;
    if (spielart === "fleischlos") return false;
    /* Normalspiel, Hochzeit, stilles Solo, Trumpfsolo, Farbsolo */
    if (karte.farbe === "herz" && karte.wert === 10) return true;
    if (karte.wert === 12 || karte.wert === 11) return true;
    if (spielart === "farbsolo") return karte.farbe === trumpf;
    return karte.farbe === "karo";
  }

  function farbRang(wert) {
    if (wert === 14) return 4;
    if (wert === 10) return 3;
    if (wert === 13) return 2;
    return 1; /* 9 */
  }
  function fehlRang(wert) {
    if (wert === 14) return 6;
    if (wert === 10) return 5;
    if (wert === 13) return 4;
    if (wert === 12) return 3;
    if (wert === 11) return 2;
    return 1; /* 9 */
  }
  function kartenRang(karte, spielart, trumpf) {
    var fi = FARBEN.indexOf(karte.farbe);
    if (istTrumpf(karte, spielart, trumpf)) {
      if (karte.farbe === "herz" && karte.wert === 10) return 10000;
      if (karte.wert === 12) return 9000 - fi;
      if (karte.wert === 11) return 8000 - fi;
      return 7000 + farbRang(karte.wert);
    }
    return 100 + (3 - fi) * 10 + fehlRang(karte.wert);
  }

  function kartenSort(a, b) {
    var fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
    if (fa !== fb) return fa - fb;
    if (a.wert !== b.wert) return a.wert - b.wert;
    return (a.nr || 1) - (b.nr || 1);
  }
  function handSortieren(hand, spielart, trumpf) {
    var sp = spielart || "normalspiel";
    return (hand || []).slice().sort(function (a, b) {
      var ta = istTrumpf(a, sp, trumpf);
      var tb = istTrumpf(b, sp, trumpf);
      if (ta !== tb) return ta ? -1 : 1;
      if (ta && tb) {
        var d = kartenRang(b, sp, trumpf) - kartenRang(a, sp, trumpf);
        if (d !== 0) return d;
        return a.id < b.id ? -1 : 1;
      }
      var fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
      if (fa !== fb) return fa - fb;
      var d2 = kartenRang(b, sp, trumpf) - kartenRang(a, sp, trumpf);
      if (d2 !== 0) return d2;
      return a.id < b.id ? -1 : 1;
    });
  }

  function trumpfAnzeige(spielart, trumpf) {
    if (spielart === "bubensolo") return "nur die Buben";
    if (spielart === "damensolo") return "nur die Damen";
    if (spielart === "fleischlos") return "kein Trumpf";
    if (spielart === "farbsolo") {
      return "Herz-10, Damen, Buben, " + FARBE_TEXT[trumpf || "karo"];
    }
    return "Herz-10 (Dulle), Damen, Buben, Karo";
  }
  function spielartName(spielart, trumpf) {
    if (!spielart) return "";
    if (spielart === "farbsolo") return "Farbsolo " + FARBE_TEXT[trumpf || "karo"];
    if (spielart === "stillesolo") return "Stille Hochzeit (Trumpfsolo)";
    return SPIELART_TEXT[spielart] || spielart;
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
      phase: "vorbehalt", zug: 0, vorhand: 0,
      vorbehalt: null,
      spielart: null, trumpf: null, soloist: null,
      hochzeiter: null, rePartner: null, klaerung: null, teams: null,
      ansagen: [], absagen: [],
      meldungen: [],
      offenRe: [],
      sonderEreignisse: [],
      stich: [], letzterStich: null, stichNr: 1,
      stiche: [0, 0, 0, 0], punkte: [0, 0, 0, 0],
      gespielt: [],
      ergebnis: null,
      verlauf: []
    };
    st.meldungen = [];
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
      for (var j = 0; j < 12; j++) st.haende[i].push(kopiereKarte(deck[i * 12 + j]));
    }
    st.startHaende = [0, 1, 2, 3].map(function (s) { return kopiereKarten(st.haende[s]); });
    st.vorhand = (st.geber + 1) % 4;
    st.phase = "vorbehalt";
    st.zug = st.vorhand;
    st.vorbehalt = {
      reihe: [st.vorhand, (st.vorhand + 1) % 4, (st.vorhand + 2) % 4, (st.vorhand + 3) % 4],
      index: 0,
      entscheidungen: [],
      log: []
    };
    st.spielart = null; st.trumpf = null; st.soloist = null;
    st.hochzeiter = null; st.rePartner = null; st.klaerung = null; st.teams = null;
    st.ansagen = []; st.absagen = [];
    st.offenRe = [];
    st.sonderEreignisse = [];
    st.stich = []; st.letzterStich = null; st.stichNr = 1;
    st.stiche = [0, 0, 0, 0]; st.punkte = [0, 0, 0, 0];
    st.gespielt = [];
    st.ergebnis = null;
    st.meldungen = [];
    st.vorbehalt.log.push("Geber: " + st.spieler[st.geber].name + ". Vorhand: " + st.spieler[st.vorhand].name + ".");
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) { var o = { ok: true }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  function nameVon(st, sitz) { return st.spieler[sitz] ? st.spieler[sitz].name : ("Spieler " + (sitz + 1)); }

  /* ------------------------------------------------------- Vorbehalt */
  function hatBeideKreuzDamen(hand) {
    var n = 0;
    for (var i = 0; i < (hand || []).length; i++) {
      if (hand[i].farbe === "kreuz" && hand[i].wert === 12) n++;
    }
    return n === 2;
  }
  function vorbehaltText(art, trumpf) {
    if (art === "gesund") return "gesund";
    if (art === "hochzeit") return "Hochzeit";
    return spielartName(art, trumpf);
  }
  function teamsAusKreuzDamen(haende) {
    var teams = [0, 0, 0, 0];
    for (var s = 0; s < 4; s++) {
      var n = 0;
      for (var i = 0; i < (haende[s] || []).length; i++) {
        if (haende[s][i].farbe === "kreuz" && haende[s][i].wert === 12) n++;
      }
      if (n >= 1) teams[s] = 1;
    }
    return teams;
  }

  function vorbehalt(st, seat, art, trumpf) {
    if (!st || st.phase !== "vorbehalt") return fehler("Es läuft gerade keine Vorbehaltsabfrage.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    var v = st.vorbehalt;
    art = String(art || "").toLowerCase();
    var eintrag = { sitz: seat, art: art, trumpf: null };
    if (art === "hochzeit") {
      if (!hatBeideKreuzDamen(st.haende[seat])) return fehler("Eine Hochzeit geht nur mit beiden Kreuz-Damen.");
    } else if (SOLO_ARTEN.indexOf(art) >= 0) {
      if (art === "farbsolo") {
        trumpf = String(trumpf || "").toLowerCase();
        if (FARBEN.indexOf(trumpf) < 0) return fehler("Bitte für das Farbsolo eine Trumpffarbe wählen.");
        eintrag.trumpf = trumpf;
      }
    } else if (art !== "gesund") {
      return fehler("Diese Vorbehaltsart gibt es nicht.");
    } else {
      eintrag.trumpf = null;
    }
    v.entscheidungen.push(eintrag);
    v.log.push(nameVon(st, seat) + " sagt " + (art === "gesund" ? "gesund" : "Vorbehalt: " + vorbehaltText(art, eintrag.trumpf)) + ".");
    v.index++;
    if (v.index >= 4) return vorbehaltAbschluss(st);
    st.zug = v.reihe[v.index];
    return erfolg({ zug: st.zug });
  }

  function vorbehaltAbschluss(st) {
    var v = st.vorbehalt;
    st.zug = -1;
    var soloE = null, hzE = null;
    for (var i = 0; i < v.entscheidungen.length; i++) {
      var e = v.entscheidungen[i];
      if (SOLO_ARTEN.indexOf(e.art) >= 0 && !soloE) soloE = e;
      if (e.art === "hochzeit" && !hzE) hzE = e;
    }
    if (soloE) {
      st.spielart = soloE.art;
      st.trumpf = soloE.trumpf;
      st.soloist = soloE.sitz;
      st.teams = [0, 0, 0, 0];
      st.teams[soloE.sitz] = 1;
      v.log.push(nameVon(st, soloE.sitz) + " spielt " + spielartName(soloE.art, soloE.trumpf) + " gegen die drei anderen.");
    } else if (hzE) {
      st.spielart = "hochzeit";
      st.trumpf = null;
      st.hochzeiter = hzE.sitz;
      st.teams = null;
      st.rePartner = null;
      st.klaerung = null;
      v.log.push(nameVon(st, hzE.sitz) + " spielt eine Hochzeit.");
    } else {
      var doppel = -1;
      for (var s = 0; s < 4; s++) if (hatBeideKreuzDamen(st.haende[s])) doppel = s;
      if (doppel >= 0) {
        st.spielart = "stillesolo";
        st.trumpf = null;
        st.soloist = doppel;
        st.teams = [0, 0, 0, 0];
        st.teams[doppel] = 1;
        v.log.push("Vorbehaltsabfrage beendet.");
      } else {
        st.spielart = "normalspiel";
        st.trumpf = null;
        st.teams = teamsAusKreuzDamen(st.startHaende);
        v.log.push("Vorbehaltsabfrage beendet – Normalspiel.");
      }
    }
    st.phase = "spiel";
    st.zug = st.vorhand;
    return erfolg({ zug: st.zug, spielart: st.spielart });
  }

  /* ------------------------------------------------------ Rollen & Wissen */
  function istSolo(spielart) {
    return SOLO_ARTEN.indexOf(spielart) >= 0 || spielart === "stillesolo";
  }
  function spielartSolo(spielart) { return SOLO_ARTEN.indexOf(spielart) >= 0; }
  function hochzeitOffen(st) {
    return st.spielart === "hochzeit" && (!st.klaerung || st.klaerung.partner === null);
  }
  function hochzeitShift(st) {
    if (st.spielart === "hochzeit" && st.klaerung && st.klaerung.stichNr) return st.klaerung.stichNr - 1;
    return 0;
  }
  function eigeneRolle(st, seat) {
    if (!st || !st.spielart) return null;
    if (st.spielart === "hochzeit") {
      if (hochzeitOffen(st)) return seat === st.hochzeiter ? "re" : "unklar";
      return st.teams && st.teams[seat] === 1 ? "re" : "kontra";
    }
    if (st.spielart === "stillesolo") return seat === st.soloist ? "solo" : "kontra";
    if (SOLO_ARTEN.indexOf(st.spielart) >= 0) return seat === st.soloist ? "solo" : "kontra";
    return st.teams && st.teams[seat] === 1 ? "re" : "kontra";
  }

  /* Welche Ansagen und Absagen darf dieser Spieler jetzt machen? */
  function ansageOptionen(st, seat) {
    if (!st || st.phase !== "spiel") return [];
    var art = st.spielart;
    if (!(art === "normalspiel" || art === "stillesolo" || art === "hochzeit")) return [];
    if (art === "hochzeit" && hochzeitOffen(st)) return [];
    if (art === "stillesolo" && seat === st.soloist) return [];
    if (!st.teams) return [];
    var partei = st.teams[seat] === 1 ? "re" : "kontra";
    var handAnz = (st.haende[seat] || []).length;
    var shift = hochzeitShift(st);
    var out = [];
    var schon = st.ansagen.some(function (a) { return a.sitz === seat; });
    var parteiHat = st.ansagen.some(function (a) { return a.partei === partei; });
    var andereHat = st.ansagen.some(function (a) { return a.partei !== partei; });
    if (!schon) {
      var grenze = 11 - shift;
      if (andereHat && !parteiHat) grenze -= 1;
      if (handAnz >= grenze) out.push(partei);
    }
    if (parteiHat) {
      var stufe = 0;
      for (var i = 0; i < st.absagen.length; i++) {
        if (st.absagen[i].partei === partei) stufe = Math.max(stufe, ABSAGE_STUFE[st.absagen[i].art] || 0);
      }
      var naechste = stufe + 1;
      if (naechste <= 4) {
        var grenzen = [0, 10, 9, 8, 7];
        if (handAnz >= grenzen[naechste] - shift) out.push(ABSAGEN[naechste - 1]);
      }
    }
    return out;
  }

  function ansage(st, seat, art) {
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    art = String(art || "").toLowerCase();
    if (ANSAGEN.indexOf(art) < 0 && ABSAGEN.indexOf(art) < 0) return fehler("Diese Ansage gibt es nicht.");
    var opt = ansageOptionen(st, seat);
    if (opt.indexOf(art) < 0) {
      if (ANSAGEN.indexOf(art) >= 0) return fehler("Diese Ansage ist jetzt nicht möglich.");
      return fehler("Diese Absage ist jetzt nicht möglich.");
    }
    if (ANSAGEN.indexOf(art) >= 0) {
      st.ansagen.push({ sitz: seat, partei: art, art: art });
      var m = nameVon(st, seat) + " sagt " + ANSAGE_TEXT[art] + ".";
      st.meldungen.push(m);
      if (st.vorbehalt && st.vorbehalt.log) st.vorbehalt.log.push(m);
    } else {
      st.absagen.push({ sitz: seat, partei: st.teams[seat] === 1 ? "re" : "kontra", art: art });
      var m2 = nameVon(st, seat) + " sagt " + ABSAGE_TEXT[art] + " ab.";
      st.meldungen.push(m2);
      if (st.vorbehalt && st.vorbehalt.log) st.vorbehalt.log.push(m2);
    }
    return erfolg({ ansage: art, zug: st.zug });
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
    var pool;
    if (istTrumpf(lead, sp, tr)) {
      var trumps = hand.filter(function (k) { return istTrumpf(k, sp, tr); });
      pool = trumps.length ? trumps : hand.slice();
    } else {
      var gleiche = hand.filter(function (k) { return k.farbe === lead.farbe && !istTrumpf(k, sp, tr); });
      pool = gleiche.length ? gleiche : hand.slice();
    }
    return pool.map(function (k) { return k.id; });
  }

  function besitzerMap(st) {
    var m = {};
    for (var s = 0; s < 4; s++) {
      var hs = st.startHaende[s] || [];
      for (var i = 0; i < hs.length; i++) m[hs[i].id] = s;
    }
    return m;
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

    /* Kreuz-Dame aufgedeckt: im Normalspiel (und scheinbaren Normalspiel
       einer stillen Hochzeit) für alle sichtbar Re. */
    if ((st.spielart === "normalspiel" || st.spielart === "stillesolo") &&
        karte.farbe === "kreuz" && karte.wert === 12 && st.offenRe.indexOf(seat) < 0) {
      st.offenRe.push(seat);
    }

    if (st.stich.length < 4) {
      st.zug = (seat + 1) % 4;
      return erfolg({ zug: st.zug });
    }
    var gewinner = stichGewinner(st.stich, st.spielart, st.trumpf);
    var augen = 0;
    for (var i = 0; i < st.stich.length; i++) augen += kartenWert(st.stich[i].karte);
    st.punkte[gewinner] += augen;
    st.stiche[gewinner] += 1;

    /* Sonderpunkte nur im Normalspiel und bei der Hochzeit (nicht im Solo).
       Sie werden als Ereignis notiert und am Rundenende den Parteien
       zugeordnet, weil die Parteien bei einer Hochzeit erst später feststehen. */
    if (!istSolo(st.spielart)) {
      var besitzer = besitzerMap(st);
      for (var j = 0; j < st.stich.length; j++) {
        var kk = st.stich[j].karte;
        if (kk.farbe === "karo" && kk.wert === 14) {
          st.sonderEreignisse.push({ art: "fuchs", sieger: gewinner, besitzer: besitzer[kk.id], stichNr: st.stichNr });
        }
      }
      if (augen >= 40) {
        st.sonderEreignisse.push({ art: "doppelkopf", sieger: gewinner, besitzer: null, stichNr: st.stichNr, augen: augen });
      }
      if (st.stichNr === 12) {
        var siegerKarte = null;
        for (var w = 0; w < st.stich.length; w++) if (st.stich[w].sitz === gewinner) siegerKarte = st.stich[w].karte;
        if (siegerKarte && siegerKarte.farbe === "kreuz" && siegerKarte.wert === 11) {
          st.sonderEreignisse.push({ art: "karlchen", sieger: gewinner, besitzer: null, stichNr: st.stichNr });
        }
      }
    }

    /* Hochzeit: Klärungsstich in den ersten drei Stichen. */
    if (st.spielart === "hochzeit" && hochzeitOffen(st) && st.stichNr <= 3) {
      if (gewinner !== st.hochzeiter) {
        st.rePartner = gewinner;
        st.klaerung = { stichNr: st.stichNr, partner: gewinner, solo: false };
        st.teams = [0, 0, 0, 0];
        st.teams[st.hochzeiter] = 1;
        st.teams[gewinner] = 1;
        var m = nameVon(st, gewinner) + " wird Partner des Hochzeiters (Klärungsstich " + st.stichNr + ").";
        st.meldungen.push(m);
        st.vorbehalt.log.push(m);
      } else if (st.stichNr === 3) {
        st.klaerung = { stichNr: 3, partner: null, solo: true };
        st.spielart = "trumpfsolo";
        st.trumpf = null;
        st.soloist = st.hochzeiter;
        st.teams = [0, 0, 0, 0];
        st.teams[st.hochzeiter] = 1;
        st.sonderEreignisse = [];
        var m2 = nameVon(st, st.hochzeiter) + " holt die ersten drei Stiche – er spielt allein (Trumpfsolo).";
        st.meldungen.push(m2);
        st.vorbehalt.log.push(m2);
      }
    }

    st.letzterStich = {
      nr: st.stichNr,
      karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      gewinner: gewinner, punkte: augen
    };
    st.stich = [];
    st.stichNr++;
    if (st.stichNr > 12) return beendeRunde(st);
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, punkte: augen });
  }

  /* ----------------------------------------------------------- Abrechnung */
  function beendeRunde(st) {
    st.zug = -1;
    var solo = istSolo(st.spielart);
    var reSitze = [], kSitze = [];
    for (var s = 0; s < 4; s++) {
      if (st.teams[s] === 1) reSitze.push(s); else kSitze.push(s);
    }
    var reAugen = 0, reStiche = 0;
    for (var i = 0; i < reSitze.length; i++) { reAugen += st.punkte[reSitze[i]]; reStiche += st.stiche[reSitze[i]]; }
    var kAugen = 240 - reAugen;
    var kStiche = 12 - reStiche;

    var reAns = 0, kAns = 0;
    for (var a1 = 0; a1 < st.ansagen.length; a1++) {
      if (st.ansagen[a1].partei === "re") reAns++; else kAns++;
    }
    var reAbs = 0, kAbs = 0;
    for (var a2 = 0; a2 < st.absagen.length; a2++) {
      var stufe = ABSAGE_STUFE[st.absagen[a2].art] || 0;
      if (st.absagen[a2].partei === "re") reAbs = Math.max(reAbs, stufe); else kAbs = Math.max(kAbs, stufe);
    }

    /* Sonderpunkte den Parteien zuordnen (nur Normalspiel und Hochzeit). */
    var sonder = { re: 0, kontra: 0 };
    var sonderDetails = [];
    if (!solo) {
      for (var e = 0; e < st.sonderEreignisse.length; e++) {
        var ev = st.sonderEreignisse[e];
        var siegerP = st.teams[ev.sieger] === 1 ? "re" : "kontra";
        if (ev.art === "fuchs") {
          var besitzerP = st.teams[ev.besitzer] === 1 ? "re" : "kontra";
          if (siegerP !== besitzerP) {
            sonder[siegerP] += 1;
            sonderDetails.push({
              partei: siegerP, art: "Fuchs gefangen", punkte: 1,
              text: "Fuchs gefangen (Stich " + ev.stichNr + "): " + nameVon(st, ev.sieger) + " fängt den Karo-Ass von " + nameVon(st, ev.besitzer)
            });
          }
        } else if (ev.art === "doppelkopf") {
          sonder[siegerP] += 1;
          sonderDetails.push({
            partei: siegerP, art: "Doppelkopf", punkte: 1,
            text: "Doppelkopf (Stich " + ev.stichNr + "): " + ev.augen + " Augen, " + nameVon(st, ev.sieger) + " gewinnt"
          });
        } else if (ev.art === "karlchen") {
          sonder[siegerP] += 1;
          sonderDetails.push({
            partei: siegerP, art: "Karlchen", punkte: 1,
            text: "Karlchen: " + nameVon(st, ev.sieger) + " gewinnt den letzten Stich mit dem Kreuz-Buben"
          });
        }
      }
    }

    /* Sieger bestimmen. */
    var gewinner = null; /* "re" | "kontra" | "keine" */
    var reErfuellt = null, kErfuellt = null;
    var schwelle = [151, 181, 211];
    if (reAbs > 0) reErfuellt = reAbs === 4 ? (kStiche === 0) : (reAugen >= schwelle[reAbs - 1]);
    if (kAbs > 0) kErfuellt = kAbs === 4 ? (reStiche === 0) : (kAugen >= schwelle[kAbs - 1]);
    if (reAbs > 0 && kAbs > 0) {
      if (reErfuellt && !kErfuellt) gewinner = "re";
      else if (kErfuellt && !reErfuellt) gewinner = "kontra";
      else if (reErfuellt && kErfuellt) gewinner = reAugen >= kAugen ? "re" : "kontra";
      else gewinner = "keine";
    } else if (reAbs > 0) {
      gewinner = reErfuellt ? "re" : "kontra";
    } else if (kAbs > 0) {
      gewinner = kErfuellt ? "kontra" : "re";
    } else if (kAns > 0 && reAns === 0) {
      gewinner = reAugen >= 120 ? "re" : "kontra";
    } else {
      gewinner = reAugen >= 121 ? "re" : "kontra";
    }

    function gegenPunkte(eigeneAugen, fremdeAbs) {
      var p = 0;
      for (var l = 1; l <= fremdeAbs; l++) if (eigeneAugen >= GEGEN_SCHWELLE[l - 1]) p++;
      return p;
    }
    var reGegen = gegenPunkte(reAugen, kAbs);
    var kGegen = gegenPunkte(kAugen, reAbs);

    var wert = 0;
    var posten = [];
    if (gewinner === "keine") {
      wert = (reGegen + sonder.re) - (kGegen + sonder.kontra);
      posten.push({ text: "Kein Sieger – beide Absagen nicht erfüllt", punkte: 0 });
      if (reGegen) posten.push({ text: "Re gegen Absage", punkte: reGegen });
      if (kGegen) posten.push({ text: "Kontra gegen Absage", punkte: -kGegen });
      if (sonder.re) posten.push({ text: "Sonderpunkte Re", punkte: sonder.re });
      if (sonder.kontra) posten.push({ text: "Sonderpunkte Kontra", punkte: -sonder.kontra });
    } else {
      var sieger = gewinner;
      var verlierer = sieger === "re" ? "kontra" : "re";
      var siegerAugen = sieger === "re" ? reAugen : kAugen;
      var verliererAugen = sieger === "re" ? kAugen : reAugen;
      var verliererStiche = sieger === "re" ? kStiche : reStiche;
      wert = 1;
      posten.push({ text: "Sieg", punkte: 1 });
      if (verliererAugen < 90) { wert++; posten.push({ text: "Verlierer unter 90", punkte: 1 }); }
      if (verliererAugen < 60) { wert++; posten.push({ text: "Verlierer unter 60", punkte: 1 }); }
      if (verliererAugen < 30) { wert++; posten.push({ text: "Verlierer unter 30", punkte: 1 }); }
      if (verliererStiche === 0) { wert++; posten.push({ text: "Verlierer schwarz (kein Stich)", punkte: 1 }); }
      var ansPunkte = 2 * (reAns + kAns);
      if (ansPunkte) { wert += ansPunkte; posten.push({ text: "Ansagen (" + reAns + "× Re, " + kAns + "× Kontra)", punkte: ansPunkte }); }
      var absPunkte = reAbs + kAbs;
      if (absPunkte) { wert += absPunkte; posten.push({ text: "Absagen", punkte: absPunkte }); }
      var gegen = sieger === "re" ? reGegen : kGegen;
      if (gegen) { wert += gegen; posten.push({ text: sieger === "re" ? "Re gegen Absage" : "Kontra gegen Absage", punkte: gegen }); }
      if (!solo && sieger === "kontra") { wert += 1; posten.push({ text: "Gegen die Alten", punkte: 1 }); }
      if (!solo) {
        var nettoSonder = sonder[sieger] - sonder[verlierer];
        if (nettoSonder !== 0) {
          wert += nettoSonder;
          posten.push({ text: "Sonderpunkte", punkte: nettoSonder });
        }
      }
    }

    var abrechnung = [0, 0, 0, 0];
    if (gewinner === "keine") {
      for (var s1 = 0; s1 < 4; s1++) abrechnung[s1] = st.teams[s1] === 1 ? wert : (wert === 0 ? 0 : -wert);
    } else if (solo) {
      var soloSieg = gewinner === "re";
      for (var s2 = 0; s2 < 4; s2++) {
        if (s2 === st.soloist) abrechnung[s2] = soloSieg ? 3 * wert : -3 * wert;
        else abrechnung[s2] = soloSieg ? -wert : wert;
      }
    } else {
      for (var s3 = 0; s3 < 4; s3++) {
        var istSieger = (st.teams[s3] === 1) === (gewinner === "re");
        abrechnung[s3] = istSieger ? wert : -wert;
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

    var artText = spielartName(st.spielart, st.trumpf);
    var teile = [];
    teile.push(artText);
    if (solo) {
      teile.push("Soloist " + nameVon(st, st.soloist) + " " + reAugen + " : " + kAugen + " Augen");
    } else {
      teile.push("Re " + reAugen + " : " + kAugen + " Kontra Augen");
    }
    if (gewinner === "keine") teile.push("kein Sieger");
    else if (solo) teile.push(gewinner === "re" ? "Soloist gewinnt" : "Gegner gewinnen");
    else teile.push(gewinner === "re" ? "Re gewinnt" : "Kontra gewinnt");
    if (reAns + kAns > 0) {
      var an = [];
      for (var x = 0; x < st.ansagen.length; x++) an.push(nameVon(st, st.ansagen[x].sitz) + " " + ANSAGE_TEXT[st.ansagen[x].art]);
      teile.push("Ansagen: " + an.join(", "));
    }
    if (reAbs + kAbs > 0) {
      var ab = [];
      for (var y = 0; y < st.absagen.length; y++) ab.push(nameVon(st, st.absagen[y].sitz) + " " + ABSAGE_TEXT[st.absagen[y].art]);
      teile.push("Absagen: " + ab.join(", "));
    }
    for (var z = 0; z < sonderDetails.length; z++) teile.push(sonderDetails[z].art);
    if (!solo && gewinner === "kontra") teile.push("gegen die Alten");
    teile.push("Spielwert " + wert);

    st.ergebnis = {
      runde: st.runde, spielart: st.spielart, trumpf: st.trumpf,
      spielartText: artText,
      trumpfAnzeige: trumpfAnzeige(st.spielart, st.trumpf),
      solo: solo, soloist: st.soloist,
      hochzeiter: st.hochzeiter, rePartner: st.rePartner,
      klaerung: st.klaerung ? { stichNr: st.klaerung.stichNr, partner: st.klaerung.partner, solo: !!st.klaerung.solo } : null,
      teams: st.teams.slice(),
      reSitze: reSitze.slice(), kontraSitze: kSitze.slice(),
      reAugen: reAugen, kontraAugen: kAugen, reStiche: reStiche, kontraStiche: kStiche,
      punkte: st.punkte.slice(), stiche: st.stiche.slice(),
      ansagen: st.ansagen.map(function (q) { return { sitz: q.sitz, partei: q.partei, art: q.art }; }),
      absagen: st.absagen.map(function (q) { return { sitz: q.sitz, partei: q.partei, art: q.art }; }),
      sonder: { re: sonder.re, kontra: sonder.kontra },
      sonderDetails: sonderDetails,
      gewinner: gewinner, gewonnen: gewinner === "re",
      wert: wert, posten: posten,
      abrechnung: abrechnung.slice(), gesamt: gesamt.slice(),
      spielEnde: spielEnde, gesamtsieger: gesamtsieger,
      text: teile.join(" · ") + "."
    };
    st.verlauf.push({
      runde: st.runde, spielart: st.spielart, spielartText: artText,
      gewinner: gewinner, wert: wert, text: st.ergebnis.text
    });
    return erfolg({ gewinner: st.ergebnis.gewinner, rundeBeendet: true, spielEnde: spielEnde });
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "runde") return fehler("Die nächste Runde ist jetzt nicht möglich.");
    st.geber = (st.geber + 1) % 4;
    st.runde += 1;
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
    var laeuft = phase === "spiel" || phase === "runde" || phase === "ende";
    /* Stille Hochzeit: solange gespielt wird, sieht jeder andere ein Normalspiel. */
    var verdeckt = phase === "spiel" && st.spielart === "stillesolo" && idx !== st.soloist;
    var spielartSicht = null;
    if (st.spielart && (phase === "spiel" || phase === "runde" || phase === "ende")) {
      spielartSicht = verdeckt ? "normalspiel" : st.spielart;
    }
    var trumpfSicht = verdeckt ? null : st.trumpf;
    var rolle = eigeneRolle(st, idx);
    if (verdeckt) rolle = "kontra";

    var partner = [], gegner = [];
    if (laeuft && st.spielart) {
      var alle = [0, 1, 2, 3];
      if (phase === "runde" || phase === "ende") {
        /* Nach dem Spiel ist alles offen. */
        for (var q = 0; q < 4; q++) {
          if (q === idx) continue;
          if (st.teams[q] === st.teams[idx]) partner.push(q); else gegner.push(q);
        }
      } else if (st.spielart === "hochzeit" && hochzeitOffen(st)) {
        /* Hochzeiter weiß nur, dass er Re ist; die anderen wissen noch nichts. */
      } else if (st.spielart === "hochzeit") {
        for (var h = 0; h < 4; h++) {
          if (h === idx) continue;
          if (st.teams[h] === st.teams[idx]) partner.push(h); else gegner.push(h);
        }
      } else if (st.spielart === "normalspiel" || verdeckt) {
        var KR = [], KK = [];
        for (var a = 0; a < st.ansagen.length; a++) {
          if (st.ansagen[a].art === "re" && KR.indexOf(st.ansagen[a].sitz) < 0) KR.push(st.ansagen[a].sitz);
          if (st.ansagen[a].art === "kontra" && KK.indexOf(st.ansagen[a].sitz) < 0) KK.push(st.ansagen[a].sitz);
        }
        for (var o = 0; o < st.offenRe.length; o++) if (KR.indexOf(st.offenRe[o]) < 0) KR.push(st.offenRe[o]);
        if (rolle === "re") {
          var anderer = KR.filter(function (x) { return x !== idx; });
          var pSeat = null;
          if (anderer.length >= 1) pSeat = anderer[0];
          else if (KK.length >= 2) {
            for (var s4 = 0; s4 < 4; s4++) if (s4 !== idx && KK.indexOf(s4) < 0) { pSeat = s4; break; }
          }
          if (pSeat !== null) {
            partner = [pSeat];
            for (var s5 = 0; s5 < 4; s5++) if (s5 !== idx && s5 !== pSeat) gegner.push(s5);
          } else {
            gegner = KK.filter(function (x) { return x !== idx; });
          }
        } else {
          var andererK = KK.filter(function (x) { return x !== idx; });
          var pK = null;
          if (andererK.length >= 1) pK = andererK[0];
          else if (KR.length >= 2) {
            for (var s6 = 0; s6 < 4; s6++) if (s6 !== idx && KR.indexOf(s6) < 0) { pK = s6; break; }
          }
          if (pK !== null) {
            partner = [pK];
            for (var s7 = 0; s7 < 4; s7++) if (s7 !== idx && s7 !== pK) gegner.push(s7);
          } else {
            gegner = KR.filter(function (x) { return x !== idx; });
          }
        }
      } else if (st.spielart === "stillesolo" || SOLO_ARTEN.indexOf(st.spielart) >= 0) {
        for (var r = 0; r < 4; r++) {
          if (r === idx) continue;
          if (st.teams[r] === st.teams[idx]) partner.push(r); else gegner.push(r);
        }
      }
    }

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
        istVorhand: st.vorhand === i
      });
    }
    var v = st.vorbehalt;
    var vorbehaltSicht = null;
    if (v) {
      vorbehaltSicht = {
        zug: st.phase === "vorbehalt" ? st.zug : null,
        index: v.index,
        reihe: v.reihe.slice(),
        entscheidungen: v.entscheidungen.map(function (e) { return { sitz: e.sitz, art: e.art, trumpf: e.trumpf }; }),
        log: (v.log || []).slice(-16)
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
      vorbehalt: vorbehaltSicht,
      spielart: spielartSicht,
      trumpf: trumpfSicht,
      spielartName: spielartSicht ? spielartName(spielartSicht, trumpfSicht) : "",
      trumpfAnzeige: spielartSicht ? trumpfAnzeige(spielartSicht, trumpfSicht) : "",
      soloist: verdeckt ? null : st.soloist,
      hochzeiter: (st.spielart === "hochzeit" && !verdeckt) ? st.hochzeiter : null,
      klaerung: (!verdeckt && st.klaerung) ? { stichNr: st.klaerung.stichNr, partner: st.klaerung.partner, solo: !!st.klaerung.solo } : null,
      rePartner: (!verdeckt && st.klaerung && st.klaerung.partner !== null) ? st.klaerung.partner : null,
      eigeneRolle: rolle,
      partnerBekannt: partner,
      gegnerBekannt: gegner,
      teamBekannt: partner.concat(gegner),
      ansagen: st.ansagen.map(function (x) { return { sitz: x.sitz, partei: x.partei, art: x.art }; }),
      absagen: st.absagen.map(function (x) { return { sitz: x.sitz, partei: x.partei, art: x.art }; }),
      ansageOptionen: ansageOptionen(st, idx),
      meldungen: (st.meldungen || []).slice(-16),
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
      ergebnis: (phase === "runde" || phase === "ende") ? st.ergebnis : null,
      verlauf: (st.verlauf || []).slice()
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME, AUGEN: AUGEN,
    SPIELARTEN: SPIELARTEN, SOLO_ARTEN: SOLO_ARTEN, SPIELART_TEXT: SPIELART_TEXT,
    ANSAGEN: ANSAGEN, ANSAGE_TEXT: ANSAGE_TEXT, ABSAGEN: ABSAGEN, ABSAGE_TEXT: ABSAGE_TEXT,
    ABSAGE_STUFE: ABSAGE_STUFE, BOT_NAMEN: BOT_NAMEN,
    neuesDeck: neuesDeck, kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenWert: kartenWert, kartenName: kartenName, kartenKurz: kartenKurz, istDulle: istDulle,
    kartenSort: kartenSort, handSortieren: handSortieren,
    istTrumpf: istTrumpf, kartenRang: kartenRang, trumpfAnzeige: trumpfAnzeige,
    spielartName: spielartName, vorbehaltText: vorbehaltText,
    hatBeideKreuzDamen: hatBeideKreuzDamen, istSolo: istSolo,
    neuesSpiel: neuesSpiel, naechsteRunde: naechsteRunde,
    vorbehalt: vorbehalt, ansage: ansage, ansageOptionen: ansageOptionen,
    stichGewinner: stichGewinner, erlaubteKarten: erlaubteKarten, karteSpielen: karteSpielen,
    sicht: sicht
  };
});
