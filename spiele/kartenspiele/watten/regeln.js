/* Watten – Regeln und Spielzustand (bayerisches Watten zu viert).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (watten.go). Oberfläche und Bots rufen
   ausschließlich diese Funktionen auf; jede Aktion wird hier geprüft.

   Sitze im Uhrzeigersinn: 0 = Süd, 1 = West, 2 = Nord, 3 = Ost.
   Teams: Nord-Süd (Sitze 0 und 2) gegen Ost-West (Sitze 1 und 3); Partner
   sitzen sich gegenüber.

   - 32 Karten im deutschen Blatt: Eichel, Gras, Herz, Schellen; Werte 7, 8,
     9, 10, Unter, Ober, König, Ass (Sau). Jeder bekommt 5 Karten, der Rest
     bleibt ungenutzt. 5 Stiche; wer zuerst 3 Stiche hat, gewinnt die Runde.
   - Ansage: Vorhand (links vom Geber) sagt den Schlag an (einen Rang von 7 bis
     Ass), der Geber die Trumpffarbe (Eichel, Gras, Herz oder Schellen).
   - Die drei Kritischen sind immer Trumpf und die höchsten Karten:
     Max = Herz-König, Welle = Schellen-7, Spitz = Eichel-7.
   - Hauptschlag = die Karte, die Schlag UND Trumpffarbe ist (vierthöchste),
     sofern sie kein Kritischer ist. Danach folgen die übrigen Schläge
     (Blinde, gleich hoch – die zuerst gespielte sticht), dann die weiteren
     Trümpfe (Ass bis 7), zuletzt die Farbkarten (nur die angespielte Farbe
     sticht, höchste Karte gewinnt).
   - Kein Farb- oder Stichzwang. Ausnahme: Wird der Hauptschlag zum ersten
     Stich ausgespielt („Trumpf oder Kritisch“), muss jeder folgende Spieler
     eine Kritische oder eine Karte der Trumpffarbe spielen, wenn er eine hat.
     Sobald eine Kritische den Hauptschlag sticht, entfällt die Pflicht.
   - Ausschaffen: Jedes Team darf (abwechselnd, nicht im gespannten Stand)
     den Einsatz um 1 Punkt erhöhen. Das andere Team nimmt an (weiter um den
     höheren Einsatz) oder gibt auf (der Erhöher bekommt den bisherigen
     Einsatz). Gespannt ist ein Team ab Ziel−2 Punkten (9 oder 10 bei 11,
     13 oder 14 bei 15).
   - Hat ein Spieler alle drei Kritischen (Maschine), gewinnt sein Team die
     Runde sofort mit 2 Punkten, ohne Spiel und ohne Ausschaffen.
   - Die Runde bringt dem Sieger den Einsatz (2, 3, … Punkte). Wer zuerst das
     Ziel (11 oder 15) erreicht, gewinnt die Partie. Der Geber wechselt nach
     jeder Runde im Uhrzeigersinn.

   Alle Aktionen sind reine Zustandsänderungen und liefern {ok:true,...} oder
   {ok:false, fehler:"…"}. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.WattenRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FARBEN = ["eichel", "gras", "herz", "schellen"];
  const FARBE_TEXT = { eichel: "Eichel", gras: "Gras", herz: "Herz", schellen: "Schellen" };
  const FARBE_KURZ = { eichel: "♣", gras: "♠", herz: "♥", schellen: "♦" };
  const FARBE_ROT = { eichel: false, gras: false, herz: true, schellen: true };
  const WERTE = [7, 8, 9, 10, 11, 12, 13, 14];
  const WERT_TEXT = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "U", 12: "O", 13: "K", 14: "A" };
  const WERT_NAME = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "Unter", 12: "Ober", 13: "König", 14: "Ass" };
  const SCHLAEGE = [7, 8, 9, 10, 11, 12, 13, 14];
  const SCHLAEGE_TEXT = { 7: "7", 8: "8", 9: "9", 10: "10", 11: "Unter", 12: "Ober", 13: "König", 14: "Ass (Sau)" };
  const KRITISCHE = [
    { farbe: "herz", wert: 13, name: "Max" },
    { farbe: "schellen", wert: 7, name: "Welle" },
    { farbe: "eichel", wert: 7, name: "Spitz" }
  ];
  const SITZ_NAME = ["Süd", "West", "Nord", "Ost"];
  const TEAM_NAME = ["Nord-Süd", "Ost-West"];
  const TEAM_KURZ = ["N-S", "O-W"];
  const BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  const SPIELER = 4;
  const HANDKARTEN = 5;
  const STICHE = 5;
  const SIEG_STICHE = 3;
  const ZIELE = [11, 15];
  const START_ZIEL = 11;
  const START_EINSATZ = 2;
  const GESPANNT_ABSTAND = 2;

  function teamVon(sitz) { return ((sitz % 4) + 4) % 4 % 2; }
  function partnerVon(sitz) { return (sitz + 2) % 4; }
  function linksVon(sitz) { return (sitz + 1) % 4; }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return (liste || []).map(kopiereKarte); }
  function kartenName(k) {
    if (!k) return "";
    return FARBE_TEXT[k.farbe] + "-" + WERT_NAME[k.wert];
  }
  function kartenKurz(k) {
    if (!k) return "";
    return WERT_TEXT[k.wert] + FARBE_KURZ[k.farbe];
  }
  function schlagName(wert) { return SCHLAEGE_TEXT[wert] || String(wert); }
  function trumpfName(farbe) { return FARBE_TEXT[farbe] || String(farbe); }
  function schlagText(wert, trumpf) {
    if (wert === undefined || wert === null) return "";
    return "Schlag " + schlagName(wert) + (trumpf ? ", Trumpf " + trumpfName(trumpf) : "");
  }
  function escapeHtml(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* --------------------------------------------------------------- Deck */
  function neuesDeck() {
    const deck = [];
    for (const farbe of FARBEN) {
      for (const wert of WERTE) {
        deck.push({ id: farbe + "-" + wert, farbe: farbe, wert: wert });
      }
    }
    return deck;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mischen(deck, rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    const a = deck.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function sortiereHand(hand) {
    return (hand || []).slice().sort(function (a, b) {
      const fa = FARBEN.indexOf(a.farbe), fb = FARBEN.indexOf(b.farbe);
      if (fa !== fb) return fa - fb;
      return b.wert - a.wert;
    });
  }

  /* ---------------------------------------------------- Kartenordnung */
  function istKritisch(k) {
    if (!k) return false;
    for (const kr of KRITISCHE) if (kr.farbe === k.farbe && kr.wert === k.wert) return true;
    return false;
  }
  function kritischName(k) {
    for (const kr of KRITISCHE) if (kr.farbe === k.farbe && kr.wert === k.wert) return kr.name;
    return "";
  }
  function istHauptschlag(k, schlag, trumpf) {
    return !!(k && schlag !== null && schlag !== undefined && k.farbe === trumpf && k.wert === schlag && !istKritisch(k));
  }
  function istTrumpf(k, trumpf) {
    return !!(k && k.farbe === trumpf);
  }
  function istBlinde(k, schlag, trumpf) {
    return !!(k && schlag !== null && schlag !== undefined && k.wert === schlag &&
      !istKritisch(k) && !(k.farbe === trumpf && !istKritisch(k)));
  }
  function hatHauptschlag(schlag, trumpf) {
    return !!(schlag !== null && schlag !== undefined && !KRITISCHE.some(function (kr) {
      return kr.farbe === trumpf && kr.wert === schlag;
    }));
  }
  function hatMaschine(hand) {
    let n = 0;
    for (const k of (hand || [])) if (istKritisch(k)) n++;
    return n === 3;
  }

  /* Stichwert einer Karte. Höhere Zahl sticht; gleiche Zahl (nur Blinde)
     entscheidet die Spielreihenfolge (der zuerst gespielte gewinnt). */
  function stichRang(karte, schlag, trumpf, leadFarbe) {
    if (!karte) return -1;
    if (karte.farbe === "herz" && karte.wert === 13) return 900;      /* Max */
    if (karte.farbe === "schellen" && karte.wert === 7) return 800;  /* Welle */
    if (karte.farbe === "eichel" && karte.wert === 7) return 700;    /* Spitz */
    if (istHauptschlag(karte, schlag, trumpf)) return 600;
    if (karte.wert === schlag) return 500;                            /* Blinde */
    if (karte.farbe === trumpf) return 400 + (karte.wert - 6);       /* Trumpf Ass(8) … 7(1) */
    if (leadFarbe && karte.farbe === leadFarbe) return 100 + (karte.wert - 6);
    return 0;
  }

  function stichGewinner(stich, schlag, trumpf) {
    if (!stich || !stich.length) return -1;
    const lead = stich[0].karte;
    const leadFarbe = (lead && !istKritisch(lead) && !istHauptschlag(lead, schlag, trumpf) &&
      lead.farbe !== trumpf && lead.wert !== schlag) ? lead.farbe : null;
    let best = 0;
    let bestRang = stichRang(stich[0].karte, schlag, trumpf, leadFarbe);
    for (let i = 1; i < stich.length; i++) {
      const r = stichRang(stich[i].karte, schlag, trumpf, leadFarbe);
      if (r > bestRang) { best = i; bestRang = r; }
    }
    return stich[best].sitz;
  }

  /* ------------------------------------------------------------ Spielstand */
  function neueSpieler(opts) {
    opts = opts || {};
    const namen = Array.isArray(opts.namen) ? opts.namen.slice(0, 4) : [];
    const bots = Array.isArray(opts.bots) ? opts.bots : [false, true, true, true];
    const stufenOpt = opts.stufen;
    function stufeFuer(i) {
      const s = Array.isArray(stufenOpt) ? stufenOpt[i] : (typeof stufenOpt === "string" ? stufenOpt : null);
      return s === "leicht" || s === "schwer" ? s : "mittel";
    }
    const spieler = [];
    for (let i = 0; i < SPIELER; i++) {
      const standard = i === 0 ? "Du" : (BOT_NAMEN[i - 1] || ("Spieler " + (i + 1)));
      spieler.push({
        sitz: i, team: teamVon(i),
        name: String(namen[i] || standard),
        bot: !!bots[i], stufe: bots[i] ? stufeFuer(i) : null
      });
    }
    return spieler;
  }

  function neuesSpiel(opts) {
    opts = opts || {};
    let ziel = Number(opts.ziel);
    if (!ZIELE.includes(ziel)) ziel = START_ZIEL;
    const seed = opts.seed === undefined || opts.seed === null
      ? Math.floor(Math.random() * 2147483647) : Number(opts.seed);
    const rng = typeof opts.rng === "function" ? opts.rng
      : (opts.seed !== undefined && opts.seed !== null ? mulberry32(seed) : Math.random);
    const geberStart = Number.isFinite(Number(opts.geber))
      ? (((Number(opts.geber) % 4) + 4) % 4) : 0;
    const st = {
      seed: seed >>> 0,
      ziel: ziel,
      spieler: neueSpieler(opts),
      geber: geberStart,
      runde: 0,
      phase: "ansage",
      haende: [[], [], [], []],
      startHaende: [[], [], [], []],
      vorhand: 0,
      zug: 0,
      ansageSchritt: "schlag",
      schlag: null,
      trumpf: null,
      einsatz: START_EINSATZ,
      wette: null,
      wetteTeam: null,
      stich: [],
      letzterStich: null,
      stichNr: 1,
      sticheTeam: [0, 0],
      sticheSitze: [0, 0, 0, 0],
      gespielt: [],
      hauptschlagLaeuft: false,
      stand: [0, 0],
      ergebnis: null,
      verlauf: [],
      log: [],
      _rng: rng
    };
    neueGeben(st);
    return st;
  }

  function naechsteZufall(st) {
    const r = st._rng || Math.random;
    return r();
  }

  function neueGeben(st) {
    st.runde = (st.runde || 0) + 1;
    st.phase = "ansage";
    st.stich = [];
    st.letzterStich = null;
    st.stichNr = 1;
    st.sticheTeam = [0, 0];
    st.sticheSitze = [0, 0, 0, 0];
    st.gespielt = [];
    st.hauptschlagLaeuft = false;
    st.schlag = null;
    st.trumpf = null;
    st.ansageSchritt = "schlag";
    st.einsatz = START_EINSATZ;
    st.wette = null;
    st.wetteTeam = null;
    st.ergebnis = null;
    st.log = [];
    st.vorhand = linksVon(st.geber);
    let deck;
    let haende = [[], [], [], []];
    if (Array.isArray(st._testHaende) && st._testHaende.length === 4) {
      /* Nur für die Regelprüfung: feste Hände statt gemischter Karten. */
      haende = st._testHaende.map(function (h) { return kopiereKarten(h); });
      st._testHaende = null;
    } else {
      deck = mischen(neuesDeck(), function () { return naechsteZufall(st); });
      for (let i = 0; i < SPIELER; i++) {
        for (let j = 0; j < HANDKARTEN; j++) haende[i].push(kopiereKarte(deck[i * HANDKARTEN + j]));
      }
    }
    st.haende = haende;
    st.startHaende = haende.map(function (h) { return kopiereKarten(h); });
    st.zug = st.vorhand;
    st.log.push("Runde " + st.runde + " · Geber: " + st.spieler[st.geber].name +
      " · Vorhand: " + st.spieler[st.vorhand].name + ".");
    /* Maschine: ein Spieler hat alle drei Kritischen – sofort 2 Punkte. */
    for (let s = 0; s < SPIELER; s++) {
      if (hatMaschine(st.haende[s])) {
        st.log.push(st.spieler[s].name + " hat die Maschine (Max, Welle, Spitz) – " +
          TEAM_NAME[teamVon(s)] + " gewinnt die Runde mit 2 Punkten.");
        beendeHand(st, teamVon(s), { maschineSitz: s, punkte: 2 });
        return;
      }
    }
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) {
    const o = { ok: true };
    if (extra) for (const k in extra) o[k] = extra[k];
    return o;
  }

  /* -------------------------------------------------------------- Ansage */
  function schlagSagen(st, seat, wert) {
    if (!st || st.phase !== "ansage") return fehler("Es wird gerade kein Schlag angesagt.");
    if (st.ansageSchritt !== "schlag") return fehler("Der Schlag ist schon angesagt – jetzt wählt der Geber den Trumpf.");
    if (seat !== st.zug || seat !== st.vorhand) return fehler("Den Schlag sagt Vorhand (links vom Geber) an.");
    wert = Number(wert);
    if (!Number.isInteger(wert) || SCHLAEGE.indexOf(wert) < 0) return fehler("Diesen Schlag gibt es nicht (zulässig sind 7 bis Ass).");
    st.schlag = wert;
    st.ansageSchritt = "trumpf";
    st.zug = st.geber;
    st.log.push(st.spieler[seat].name + " sagt Schlag " + schlagName(wert) + " an.");
    return erfolg({ schritt: "trumpf", zug: st.geber });
  }

  function trumpfSagen(st, seat, farbe) {
    if (!st || st.phase !== "ansage") return fehler("Es wird gerade kein Trumpf angesagt.");
    if (st.ansageSchritt !== "trumpf") return fehler("Zuerst sagt Vorhand den Schlag an.");
    if (seat !== st.zug || seat !== st.geber) return fehler("Den Trumpf sagt der Geber an.");
    farbe = String(farbe || "").toLowerCase();
    if (FARBEN.indexOf(farbe) < 0) return fehler("Diese Trumpffarbe gibt es nicht (Eichel, Gras, Herz, Schellen).");
    st.trumpf = farbe;
    st.ansageSchritt = null;
    st.phase = "spiel";
    st.zug = st.vorhand;
    st.stich = [];
    st.stichNr = 1;
    st.hauptschlagLaeuft = false;
    st.log.push(st.spieler[seat].name + " sagt Trumpf " + trumpfName(farbe) + " an.");
    const hs = hatHauptschlag(st.schlag, farbe);
    let extra = "";
    if (hs) {
      for (const f of FARBEN) {
        const wert = st.schlag;
        if (istKritisch({ farbe: f, wert: wert })) continue;
        if (f === farbe) extra = "Hauptschlag: " + kartenName({ farbe: f, wert: wert }) + ".";
      }
    } else {
      extra = "Kein Hauptschlag (die Schlagkarte ist eine Kritische).";
    }
    st.log.push(schlagText(st.schlag, farbe) + ". " + extra);
    return erfolg({
      phase: "spiel", zug: st.zug, schlag: st.schlag, trumpf: st.trumpf,
      hauptschlag: hs ? { farbe: farbe, wert: st.schlag } : null
    });
  }

  /* --------------------------------------------------------------- Stiche */
  function zurueckZuSpiel(st) {
    st.phase = "spiel";
    st.wette = null;
    if (st.spieler[st.zug] && st.zug >= 0) return;
    st.zug = st.vorhand;
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel") return [];
    if (seat !== st.zug) return [];
    const hand = st.haende[st.zug] || [];
    if (!hand.length) return [];
    /* „Trumpf oder Kritisch“: Hauptschlag im ersten Stich angespielt, noch
       keine Kritische gefallen – jeder Folgende muss Trumpf oder Kritisch
       spielen, wenn er eines hat. */
    if (st.hauptschlagLaeuft && st.stich.length > 0) {
      const pflicht = hand.filter(function (k) {
        return istKritisch(k) || k.farbe === st.trumpf;
      });
      if (pflicht.length) return pflicht.map(function (k) { return k.id; });
    }
    return hand.map(function (k) { return k.id; });
  }

  function beendeHand(st, siegerTeam, opts) {
    opts = opts || {};
    const r = st;
    let punkte = Number(opts.punkte);
    if (!Number.isFinite(punkte)) punkte = st.einsatz;
    const alt = st.wette ? st.wette.alt : punkte;
    r.stand[siegerTeam] += punkte;
    r.wette = null;
    r.hauptschlagLaeuft = false;
    r.zug = -1;
    const beendet = r.stand[siegerTeam] >= r.ziel;
    r.phase = beendet ? "ende" : "hand";
    const standNachher = r.stand.slice();
    const posten = [{
      team: siegerTeam,
      text: opts.maschineSitz !== undefined && opts.maschineSitz !== null
        ? "Maschine (alle drei Kritischen) – Sieg ohne Spiel"
        : opts.aufgegeben
          ? "Gegner gibt auf – Einsatz " + alt + " Punkte"
          : "Rundengewinn mit " + (r.sticheTeam[siegerTeam] || 0) + " Stichen (Einsatz " + punkte + " Punkte)",
      punkte: punkte
    }];
    const teile = [];
    if (opts.maschineSitz !== undefined && opts.maschineSitz !== null) {
      teile.push("Maschine bei " + r.spieler[opts.maschineSitz].name + " (Max, Welle, Spitz)");
      teile.push(TEAM_NAME[siegerTeam] + " gewinnt mit " + punkte + " Punkten");
    } else {
      teile.push(schlagText(r.schlag, r.trumpf));
      teile.push("Stiche " + TEAM_KURZ[0] + " " + r.sticheTeam[0] + " : " + r.sticheTeam[1] + " " + TEAM_KURZ[1]);
      if (opts.aufgegeben) teile.push("Gegner gibt auf");
      teile.push(TEAM_NAME[siegerTeam] + " +" + punkte + " Punkte");
    }
    if (beendet) teile.push("Partie gewonnen: " + TEAM_NAME[siegerTeam] + " (Ziel " + r.ziel + ")");
    const ergebnis = {
      runde: r.runde, geber: r.geber, vorhand: r.vorhand,
      schlag: r.schlag, trumpf: r.trumpf,
      schlagName: r.schlag ? schlagName(r.schlag) : "",
      trumpfName: r.trumpf ? trumpfName(r.trumpf) : "",
      partie: siegerTeam,
      punkte: punkte,
      einsatz: punkte,
      letzterEinsatz: r.einsatz,
      aufgegeben: !!opts.aufgegeben,
      maschine: opts.maschineSitz !== undefined && opts.maschineSitz !== null
        ? { sitz: opts.maschineSitz, name: r.spieler[opts.maschineSitz].name } : null,
      sticheTeam: r.sticheTeam.slice(),
      sticheSitze: r.sticheSitze.slice(),
      standNachher: standNachher,
      ziel: r.ziel,
      beendet: beendet,
      siegerTeam: beendet ? siegerTeam : -1,
      gespannt: [standNachher[0] >= r.ziel - GESPANNT_ABSTAND, standNachher[1] >= r.ziel - GESPANNT_ABSTAND],
      posten: posten,
      haende: r.haende.map(function (h) { return kopiereKarten(h); }),
      startHaende: r.startHaende.map(function (h) { return kopiereKarten(h); }),
      text: teile.join(" · ") + "."
    };
    r.ergebnis = ergebnis;
    r.verlauf.push({
      runde: r.runde, schlag: r.schlag, trumpf: r.trumpf, partie: siegerTeam,
      punkte: punkte, aufgegeben: !!opts.aufgegeben, stand: standNachher.slice(),
      text: ergebnis.text
    });
    return ergebnis;
  }

  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase === "wette") return fehler("Erst die Frage zum Ausschaffen beantworten (annehmen oder aufgeben).");
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    const erlaubt = erlaubteKarten(st, seat);
    const id = String(karteId || "");
    const hand = st.haende[seat] || [];
    const karte = hand.find(function (k) { return k.id === id; });
    if (!karte) {
      if (erlaubt.indexOf(id) < 0) return fehler("Diese Karte darfst du nicht spielen.");
      return fehler("Diese Karte ist nicht auf der Hand.");
    }
    if (erlaubt.indexOf(id) < 0) return fehler("Trumpf oder Kritisch: Du musst eine Kritische oder eine Trumpfkarte spielen.");
    const warHauptschlag = st.stich.length === 0 && st.stichNr === 1 && istHauptschlag(karte, st.schlag, st.trumpf);
    st.haende[seat] = hand.filter(function (k) { return k.id !== id; });
    st.stich.push({ sitz: seat, karte: kopiereKarte(karte) });
    st.gespielt.push(kopiereKarte(karte));
    if (warHauptschlag) {
      st.hauptschlagLaeuft = true;
      st.log.push(st.spieler[seat].name + " spielt den Hauptschlag " + kartenName(karte) + " aus – Trumpf oder Kritisch!");
    }
    if (istKritisch(karte) && st.hauptschlagLaeuft) {
      st.hauptschlagLaeuft = false;
      if (warHauptschlag) {
        /* Kann nicht eintreten: der Hauptschlag ist keine Kritische. */
      } else {
        st.log.push(st.spieler[seat].name + " sticht mit " + kritischName(karte) + " – Trumpfzwang endet.");
      }
    }
    if (st.stich.length < 4) {
      st.zug = linksVon(st.zug);
      return erfolg({ zug: st.zug, karte: kopiereKarte(karte) });
    }
    const gewinner = stichGewinner(st.stich, st.schlag, st.trumpf);
    st.sticheSitze[gewinner] += 1;
    st.sticheTeam[teamVon(gewinner)] += 1;
    st.letzterStich = {
      nr: st.stichNr,
      karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      gewinner: gewinner
    };
    st.log.push("Stich " + st.stichNr + " an " + st.spieler[gewinner].name + " (" + TEAM_NAME[teamVon(gewinner)] + ").");
    st.stich = [];
    st.stichNr++;
    st.hauptschlagLaeuft = false;
    const siegerTeam = st.sticheTeam[0] >= SIEG_STICHE ? 0 : (st.sticheTeam[1] >= SIEG_STICHE ? 1 : -1);
    if (siegerTeam >= 0 || st.stichNr > STICHE) {
      const team = siegerTeam >= 0 ? siegerTeam : (st.sticheTeam[0] > st.sticheTeam[1] ? 0 : 1);
      beendeHand(st, team, { punkte: st.einsatz });
      return erfolg({
        gewinner: gewinner, handBeendet: true, partie: team,
        phase: st.phase, beendet: st.phase === "ende", ziel: st.ziel
      });
    }
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, zug: st.zug });
  }

  /* ---------------------------------------------------- Ausschaffen (Wette) */
  function istGespannt(st, team) {
    return st.stand[team] >= st.ziel - GESPANNT_ABSTAND;
  }

  function ausschaffen(st, seat) {
    if (!st || st.phase === "wette") return fehler("Es läuft schon eine Frage zum Ausschaffen.");
    if (!st || st.phase !== "spiel") return fehler("Ausschaffen geht nur während des Spiels.");
    if (seat !== 0 && seat !== 1 && seat !== 2 && seat !== 3) return fehler("Diesen Platz gibt es nicht.");
    const team = teamVon(seat);
    if (istGespannt(st, team)) return fehler("Gespannter Stand: Dieses Team darf nicht mehr ausschaffen.");
    if (st.wetteTeam === team) return fehler("Dieses Team hat zuletzt erhöht – jetzt ist zuerst das andere Team wieder dran.");
    const alt = st.einsatz;
    const neu = alt + 1;
    st.wette = { vonTeam: team, vonSitz: seat, alt: alt, neu: neu };
    st.phase = "wette";
    st.log.push(st.spieler[seat].name + " schafft aus: „" + neu + " Punkte?“ (bisher " + alt + ").");
    return erfolg({ wette: Object.assign({}, st.wette), phase: "wette" });
  }

  function wetteAnnehmen(st, seat) {
    if (!st || st.phase !== "wette" || !st.wette) return fehler("Es liegt gerade keine Frage zum Ausschaffen vor.");
    if (seat !== 0 && seat !== 1 && seat !== 2 && seat !== 3) return fehler("Diesen Platz gibt es nicht.");
    const team = teamVon(seat);
    if (team === st.wette.vonTeam) return fehler("Nur das andere Team antwortet auf das Ausschaffen.");
    const w = st.wette;
    st.einsatz = w.neu;
    st.wetteTeam = w.vonTeam;
    st.wette = null;
    st.phase = "spiel";
    st.log.push(st.spieler[seat].name + " nimmt an – das Spiel gilt jetzt " + st.einsatz + " Punkte.");
    return erfolg({ einsatz: st.einsatz, phase: "spiel", zug: st.zug });
  }

  function wetteAufgeben(st, seat) {
    if (!st || st.phase !== "wette" || !st.wette) return fehler("Es liegt gerade keine Frage zum Ausschaffen vor.");
    if (seat !== 0 && seat !== 1 && seat !== 2 && seat !== 3) return fehler("Diesen Platz gibt es nicht.");
    const team = teamVon(seat);
    if (team === st.wette.vonTeam) return fehler("Nur das andere Team antwortet auf das Ausschaffen.");
    const w = st.wette;
    const siegerTeam = w.vonTeam;
    st.log.push(st.spieler[seat].name + " gibt auf – " + TEAM_NAME[siegerTeam] + " bekommt " + w.alt + " Punkte.");
    const erg = beendeHand(st, siegerTeam, { aufgegeben: true, punkte: w.alt });
    return erfolg({ aufgegeben: true, partie: siegerTeam, phase: st.phase, beendet: st.phase === "ende", ergebnis: erg });
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "hand") return fehler("Die nächste Runde ist jetzt nicht möglich.");
    if (st.ergebnis && st.ergebnis.beendet) return fehler("Die Partie ist beendet – eine neue Partie beginnt mit neuem Stand.");
    st.geber = linksVon(st.geber);
    neueGeben(st);
    return erfolg({ geber: st.geber, runde: st.runde, phase: st.phase });
  }

  /* --------------------------------------------------------------- Sicht */
  function sicht(st, idx) {
    if (!st) return null;
    let me = Number(idx);
    if (!(me >= 0 && me < SPIELER)) me = 0;
    const team = teamVon(me);
    const spieler = [];
    for (let i = 0; i < SPIELER; i++) {
      const p = st.spieler[i];
      spieler.push({
        sitz: i, team: teamVon(i), name: p.name, bot: !!p.bot,
        stufe: p.bot ? p.stufe : null,
        handAnzahl: (st.haende[i] || []).length,
        istGeber: st.geber === i,
        istVorhand: st.vorhand === i
      });
    }
    const laeuft = st.phase === "spiel" || st.phase === "wette";
    const erlaubt = st.phase === "spiel" && st.zug === me ? erlaubteKarten(st, me) : [];
    const darfSchlag = st.phase === "ansage" && st.ansageSchritt === "schlag" && me === st.vorhand && st.zug === me;
    const darfTrumpf = st.phase === "ansage" && st.ansageSchritt === "trumpf" && me === st.geber && st.zug === me;
    const wette = st.wette ? { vonTeam: st.wette.vonTeam, vonSitz: st.wette.vonSitz, alt: st.wette.alt, neu: st.wette.neu } : null;
    const wetteAntwort = !!(st.phase === "wette" && wette && team !== wette.vonTeam);
    const wetteMoeglich = !!(st.phase === "spiel" && !istGespannt(st, team) && st.wetteTeam !== team);
    return {
      sitz: me,
      team: team,
      partner: partnerVon(me),
      spieler: spieler,
      ziel: st.ziel,
      runde: st.runde,
      phase: st.phase,
      status: st.phase === "ende" ? "finished" : "active",
      geber: st.geber,
      vorhand: st.vorhand,
      zug: laeuft || st.phase === "ansage" ? st.zug : -1,
      ansageSchritt: st.ansageSchritt,
      darfSchlag: darfSchlag,
      darfTrumpf: darfTrumpf,
      schlag: st.schlag,
      trumpf: st.trumpf,
      schlagName: st.schlag ? schlagName(st.schlag) : "",
      trumpfName: st.trumpf ? trumpfName(st.trumpf) : "",
      schlagText: schlagText(st.schlag, st.trumpf),
      einsatz: st.einsatz,
      wette: wette,
      wetteTeam: st.wetteTeam,
      wetteMoeglich: wetteMoeglich,
      wetteAntwort: wetteAntwort,
      gespannt: [istGespannt(st, 0), istGespannt(st, 1)],
      hand: sortiereHand(st.haende[me] || []),
      erlaubt: erlaubt,
      stich: (st.stich || []).map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      letzterStich: st.letzterStich ? {
        nr: st.letzterStich.nr,
        gewinner: st.letzterStich.gewinner,
        karten: st.letzterStich.karten.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; })
      } : null,
      stichNr: st.stichNr,
      sticheTeam: st.sticheTeam.slice(),
      sticheSitze: st.sticheSitze.slice(),
      gespielt: kopiereKarten(st.gespielt || []),
      hauptschlagLaeuft: !!st.hauptschlagLaeuft,
      hauptschlag: hatHauptschlag(st.schlag, st.trumpf) ? { farbe: st.trumpf, wert: st.schlag } : null,
      stand: st.stand.slice(),
      ergebnis: st.ergebnis || null,
      verlauf: (st.verlauf || []).slice(),
      log: (st.log || []).slice(-14)
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME,
    SCHLAEGE: SCHLAEGE, SCHLAEGE_TEXT: SCHLAEGE_TEXT, KRITISCHE: KRITISCHE,
    SITZ_NAME: SITZ_NAME, TEAM_NAME: TEAM_NAME, TEAM_KURZ: TEAM_KURZ, BOT_NAMEN: BOT_NAMEN,
    SPIELER: SPIELER, HANDKARTEN: HANDKARTEN, STICHE: STICHE, SIEG_STICHE: SIEG_STICHE,
    ZIELE: ZIELE, START_ZIEL: START_ZIEL, START_EINSATZ: START_EINSATZ, GESPANNT_ABSTAND: GESPANNT_ABSTAND,
    teamVon: teamVon, partnerVon: partnerVon, linksVon: linksVon,
    kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenName: kartenName, kartenKurz: kartenKurz,
    schlagName: schlagName, trumpfName: trumpfName, schlagText: schlagText, escapeHtml: escapeHtml,
    neuesDeck: neuesDeck, mischen: mischen, sortiereHand: sortiereHand,
    istKritisch: istKritisch, kritischName: kritischName, istHauptschlag: istHauptschlag,
    istTrumpf: istTrumpf, istBlinde: istBlinde, hatHauptschlag: hatHauptschlag, hatMaschine: hatMaschine,
    stichRang: stichRang, stichGewinner: stichGewinner,
    neuesSpiel: neuesSpiel, neueGeben: neueGeben, naechsteRunde: naechsteRunde,
    schlagSagen: schlagSagen, trumpfSagen: trumpfSagen,
    erlaubteKarten: erlaubteKarten, karteSpielen: karteSpielen,
    istGespannt: istGespannt, ausschaffen: ausschaffen, wetteAnnehmen: wetteAnnehmen, wetteAufgeben: wetteAufgeben,
    beendeHand: beendeHand, sicht: sicht
  };
});
