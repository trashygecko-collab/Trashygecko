/* Gaigel – Regeln und Spielzustand (württembergisches Gaigel zu viert).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (gaigel.go). Oberfläche und Bots rufen
   ausschließlich diese Funktionen auf; jede Aktion wird hier geprüft.

   Sitze im Uhrzeigersinn: 0 = Süd, 1 = West, 2 = Nord, 3 = Ost.
   Teams: Nord-Süd (Sitze 0 und 2) gegen Ost-West (Sitze 1 und 3); Partner
   sitzen sich gegenüber.

   - 48 Karten = 2 Kopien von 24: Eichel, Gras (Schippe/Blatt), Herz,
     Schellen; Werte 7, 10, Unter, Ober, König, Ass (Daus). Augen: Ass 11,
     10 = 10, König 4, Ober 3, Unter 2, 7 = 0; zusammen 240 Augen.
   - Jeder bekommt 5 Karten, eine Karte wird offen als Trumpfkarte
     aufgedeckt (ihre Farbe ist Trumpf), die übrigen 27 Karten bilden den
     Talon; die offene Trumpfkarte liegt als letzte Karte darunter.
   - Erster Stich: Vorhand spielt eine Nicht-Trumpf-Karte an; Trumpf ist nur
     erlaubt, wenn die ganze Hand nur aus Trümpfen besteht. Im ersten Stich
     gilt Trumpf nicht als Trumpf; es gewinnt die höchste Karte der
     angespielten Farbe.
   - Nach jedem Stich ziehen alle vier Spieler eine Karte vom Talon, zuerst
     der Stichgewinner, dann reihum. Die zuletzt liegende offene Trumpfkarte
     erhält der letzte Zieher. Nach 7 Ziehrunden ist der Talon leer; dann
     gelten Farbzwang, Trumpfzwang und Überbietpflicht.
   - Solange der Talon nicht leer ist, besteht kein Farb-, Trumpf- oder
     Stichzwang (außer dem Trumpfverbot im ersten Stich).
   - Meldungen: König + Ober derselben Farbe = 20 Augen (Nicht-Trumpf) bzw.
     40 (Trumpf); Doppelpaare zählen doppelt. Die Meldungen werden nach dem
     Geben aus der Starthand ermittelt und zählen nur, wenn das Team
     mindestens einen Stich macht.
   - Wer 101 Augen erreicht (Stichaugen + Meldungen), gewinnt die Runde mit
     1 Punkt; hat der Gegner keinen Stich, ist es ein Gigackel (2 Punkte).
     Hat ein Spieler nach dem Geben alle fünf Siebener, gewinnt sein Team
     sofort mit 1 Punkt. Die Partie geht bis zum eingestellten Ziel
     (3, 5 oder 10 Siege, Standard 5).
   - Der Geber wechselt nach jeder Runde um einen Platz; Vorhand ist
     (Geber+1)%4.

   Alle Aktionen sind reine Zustandsänderungen und liefern {ok:true,...} oder
   {ok:false, fehler:"…"}. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.GaigelRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FARBEN = ["eichel", "gras", "herz", "schellen"];
  const FARBE_TEXT = { eichel: "Eichel", gras: "Gras", herz: "Herz", schellen: "Schellen" };
  const FARBE_KURZ = { eichel: "♣", gras: "♠", herz: "♥", schellen: "♦" };
  const WERTE = [7, 10, 11, 12, 13, 14];
  const WERT_TEXT = { 7: "7", 10: "10", 11: "U", 12: "O", 13: "K", 14: "A" };
  const WERT_NAME = { 7: "7", 10: "10", 11: "Unter", 12: "Ober", 13: "König", 14: "Ass" };
  const AUGEN = { 14: 11, 10: 10, 13: 4, 12: 3, 11: 2, 7: 0 };
  /* Stichkraft: höhere Zahl sticht. Gleiche Karte → zuerst gespielte gewinnt. */
  const RANG = { 14: 6, 10: 5, 13: 4, 12: 3, 11: 2, 7: 1 };
  const SITZ_NAME = ["Süd", "West", "Nord", "Ost"];
  const TEAM_NAME = ["Nord-Süd", "Ost-West"];
  const TEAM_KURZ = ["N-S", "O-W"];
  const BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  const SPIELER = 4;
  const HANDKARTEN = 5;
  const STICHE_GESAMT = 12;
  const ZIEH_RUNDEN = 7;
  const AUGEN_ZIEL = 101;
  const GIGACKEL_PUNKTE = 2;
  const ZIELE = [3, 5, 10];
  const START_ZIEL = 5;

  function teamVon(sitz) { return ((sitz % 4) + 4) % 4 % 2; }
  function partnerVon(sitz) { return (sitz + 2) % 4; }
  function linksVon(sitz) { return (sitz + 1) % 4; }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return (liste || []).map(kopiereKarte); }
  function kartenName(k) { return k ? FARBE_TEXT[k.farbe] + "-" + WERT_NAME[k.wert] : ""; }
  function kartenKurz(k) { return k ? WERT_TEXT[k.wert] + FARBE_KURZ[k.farbe] : ""; }
  function trumpfName(farbe) { return FARBE_TEXT[farbe] || String(farbe || ""); }
  function kartenWert(k) { return (k && AUGEN[k.wert]) || 0; }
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
        for (const kopie of ["a", "b"]) {
          deck.push({ id: farbe + "-" + wert + "-" + kopie, farbe: farbe, wert: wert });
        }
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
      if (a.wert !== b.wert) return b.wert - a.wert;
      return a.id < b.id ? -1 : 1;
    });
  }
  function naechsteZufall(st) {
    const r = st._rng || Math.random;
    return r();
  }

  /* ------------------------------------------------------------ Meldungen */
  /* Beste disjunkte König+Ober-Paare einer Hand. Gleiche Farbe zweimal
     (2×König + 2×Ober) gibt zwei Paare. Trumpf zählt 40, sonst 20. */
  function meldeDetails(hand, trumpf) {
    const out = [];
    for (const f of FARBEN) {
      const koenige = (hand || []).filter(function (k) { return k.farbe === f && k.wert === 13; }).length;
      const ober = (hand || []).filter(function (k) { return k.farbe === f && k.wert === 12; }).length;
      const anzahl = Math.min(koenige, ober);
      if (anzahl > 0) {
        const wert = f === trumpf ? 40 : 20;
        for (let i = 0; i < anzahl; i++) out.push({ farbe: f, punkte: wert, trumpf: f === trumpf });
      }
    }
    return out;
  }
  function meldeWert(hand, trumpf) {
    return meldeDetails(hand, trumpf).reduce(function (s, m) { return s + m.punkte; }, 0);
  }
  function meldungenSichtbar(hand, trumpf) {
    const d = meldeDetails(hand, trumpf);
    return { punkte: d.reduce(function (s, m) { return s + m.punkte; }, 0), details: d };
  }

  /* ---------------------------------------------------------- Spielstand */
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
    const bots = Array.isArray(opts.bots) ? opts.bots : [false, true, true, true];
    const stufen = Array.isArray(opts.stufen) ? opts.stufen
      : [null, opts.stufe || "mittel", opts.stufe || "mittel", opts.stufe || "mittel"];
    const st = {
      seed: seed >>> 0,
      ziel: ziel,
      spieler: neueSpieler({ namen: opts.namen, bots: bots, stufen: stufen }),
      geber: geberStart,
      runde: 0,
      phase: "spiel",
      haende: [[], [], [], []],
      startHaende: [[], [], [], []],
      trumpf: null,
      trumpfKarte: null,
      trumpfKarteImTalon: false,
      talon: [],
      talonLeer: false,
      vorhand: 0,
      zug: 0,
      stich: [],
      letzterStich: null,
      stichNr: 1,
      sticheTeam: [0, 0],
      sticheSitze: [0, 0, 0, 0],
      augenTeam: [0, 0],
      meldStart: [0, 0, 0, 0],
      meldDetails: [[], [], [], []],
      stand: [0, 0],
      ergebnis: null,
      verlauf: [],
      log: [],
      _rng: rng,
      _testGeben: opts._testGeben || null
    };
    neueGeben(st);
    return st;
  }

  function talonAnzahl(st) {
    if (!st) return 0;
    return (st.talon ? st.talon.length : 0) + (st.trumpfKarteImTalon ? 1 : 0);
  }

  function neueGeben(st) {
    st.runde = (st.runde || 0) + 1;
    st.phase = "spiel";
    st.stich = [];
    st.letzterStich = null;
    st.stichNr = 1;
    st.sticheTeam = [0, 0];
    st.sticheSitze = [0, 0, 0, 0];
    st.augenTeam = [0, 0];
    st.meldStart = [0, 0, 0, 0];
    st.meldDetails = [[], [], [], []];
    st.ergebnis = null;
    st.log = [];
    st.vorhand = linksVon(st.geber);
    st.zug = st.vorhand;
    st.trumpfKarteImTalon = true;
    st.talonLeer = false;
    st.talon = [];
    st.trumpfKarte = null;
    st.trumpf = null;

    let haende = [[], [], [], []];
    let trumpfKarte = null;
    let talon = [];
    const test = st._testGeben;
    if (test && Array.isArray(test.haende) && test.haende.length === 4) {
      haende = test.haende.map(function (h) { return kopiereKarten(h); });
      trumpfKarte = kopiereKarte(test.trumpfKarte);
      talon = kopiereKarten(test.talon || []);
      st._testGeben = null;
    } else {
      const deck = mischen(neuesDeck(), function () { return naechsteZufall(st); });
      let pos = 0;
      for (let i = 0; i < SPIELER; i++) {
        for (let j = 0; j < HANDKARTEN; j++) haende[i].push(kopiereKarte(deck[pos++]));
      }
      trumpfKarte = kopiereKarte(deck[pos++]);
      talon = deck.slice(pos).map(kopiereKarte);
    }
    st.haende = haende;
    st.startHaende = haende.map(function (h) { return kopiereKarten(h); });
    st.trumpfKarte = trumpfKarte;
    st.trumpf = trumpfKarte ? trumpfKarte.farbe : null;
    st.talon = talon;
    for (let s = 0; s < SPIELER; s++) {
      const d = meldeDetails(st.haende[s], st.trumpf);
      st.meldDetails[s] = d;
      st.meldStart[s] = d.reduce(function (sum, m) { return sum + m.punkte; }, 0);
    }
    st.log.push("Runde " + st.runde + " · Geber: " + st.spieler[st.geber].name +
      " · Vorhand: " + st.spieler[st.vorhand].name + " · Trumpf: " + trumpfName(st.trumpf) +
      " (offene Karte " + kartenName(trumpfKarte) + ").");
    if (st.meldStart.some(function (v) { return v > 0; })) {
      const teile = [];
      for (let s = 0; s < SPIELER; s++) {
        if (st.meldStart[s] > 0) teile.push(st.spieler[s].name + " " + st.meldStart[s]);
      }
      st.log.push("Meldungen: " + teile.join(", ") + " (zählen mit mindestens einem Stich).");
    }
    /* Fünf Siebener: sofortiger einfacher Sieg für das Team des Spielers. */
    for (let s = 0; s < SPIELER; s++) {
      if (st.haende[s].length === HANDKARTEN && st.haende[s].every(function (k) { return k.wert === 7; })) {
        st.log.push(st.spieler[s].name + " hat fünf Siebener – " + TEAM_NAME[teamVon(s)] + " gewinnt die Runde sofort.");
        beendeHand(st, teamVon(s), { fuenfSiebener: true, siegerSitz: s });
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

  /* ------------------------------------------------------ Stiche / Zwang */
  function istTrumpf(karte, trumpf) { return !!(karte && karte.farbe === trumpf); }

  /* Stichwert: Trumpf > angespielte Farbe > Rest. Im ersten Stich zählt
     Trumpf nicht als Trumpf; es gewinnt die höchste Karte der angespielten
     Farbe. Gleiche Karten: der zuerst gespielte bleibt vorn (strikt >). */
  function stichRang(karte, trumpf, leadFarbe, ersterStich) {
    if (!karte) return -1;
    if (ersterStich) {
      return leadFarbe && karte.farbe === leadFarbe ? 100 + RANG[karte.wert] : 0;
    }
    if (karte.farbe === trumpf) return 1000 + RANG[karte.wert];
    if (leadFarbe && karte.farbe === leadFarbe) return 100 + RANG[karte.wert];
    return 0;
  }
  function stichGewinner(stich, trumpf, ersterStich) {
    if (!stich || !stich.length) return -1;
    const leadFarbe = stich[0].karte ? stich[0].karte.farbe : null;
    let best = 0;
    let bestRang = stichRang(stich[0].karte, trumpf, leadFarbe, !!ersterStich);
    for (let i = 1; i < stich.length; i++) {
      const r = stichRang(stich[i].karte, trumpf, leadFarbe, !!ersterStich);
      if (r > bestRang) { best = i; bestRang = r; }
    }
    return stich[best].sitz;
  }

  function schlaegt(karte, bisher, trumpf, leadFarbe, ersterStich) {
    if (!bisher || !bisher.length) return true;
    const r = stichRang(karte, trumpf, leadFarbe, ersterStich);
    let best = -1;
    for (const x of bisher) {
      const rx = stichRang(x.karte, trumpf, leadFarbe, ersterStich);
      if (rx > best) best = rx;
    }
    return r > best;
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel") return [];
    if (seat !== st.zug) return [];
    const hand = st.haende[st.zug] || [];
    if (!hand.length) return [];
    const alle = function () { return hand.map(function (k) { return k.id; }); };
    /* Erster Stich: kein Zwang, aber Trumpf nur bei reiner Trumpfhand. */
    if (st.stichNr === 1) {
      const nurTrumpf = hand.every(function (k) { return k.farbe === st.trumpf; });
      if (nurTrumpf) return alle();
      return hand.filter(function (k) { return k.farbe !== st.trumpf; }).map(function (k) { return k.id; });
    }
    /* Solange der Talon nicht leer ist: kein Farb-, Trumpf- oder Stichzwang. */
    if (!st.talonLeer) return alle();
    if (!st.stich.length) return alle();
    const lead = st.stich[0].karte;
    const leadFarbe = lead.farbe;
    const bisher = st.stich;
    const passend = hand.filter(function (k) { return k.farbe === leadFarbe; });
    const trumpfImStich = st.stich.some(function (x) { return x.karte.farbe === st.trumpf; });
    if (passend.length) {
      /* Bedienpflicht; wenn möglich überbieten. */
      if (st.trumpf === leadFarbe) {
        const siege = passend.filter(function (k) { return schlaegt(k, bisher, st.trumpf, leadFarbe, false); });
        return (siege.length ? siege : passend).map(function (k) { return k.id; });
      }
      if (trumpfImStich) {
        /* Mit Farbe kann man einen Trumpf nicht schlagen. */
        return passend.map(function (k) { return k.id; });
      }
      const siege = passend.filter(function (k) { return schlaegt(k, bisher, st.trumpf, leadFarbe, false); });
      return (siege.length ? siege : passend).map(function (k) { return k.id; });
    }
    if (leadFarbe !== st.trumpf) {
      const trumps = hand.filter(function (k) { return k.farbe === st.trumpf; });
      if (trumps.length) {
        /* Trumpfzwang; wenn möglich überbieten. */
        const siege = trumps.filter(function (k) { return schlaegt(k, bisher, st.trumpf, leadFarbe, false); });
        return (siege.length ? siege : trumps).map(function (k) { return k.id; });
      }
    }
    return alle();
  }

  /* ------------------------------------------------------------- Wertung */
  function rundenWerte(st) {
    const augen = [st.augenTeam[0] || 0, st.augenTeam[1] || 0];
    const meld = [0, 0];
    for (let t = 0; t < 2; t++) {
      if (st.sticheTeam[t] > 0) {
        for (let s = 0; s < SPIELER; s++) {
          if (teamVon(s) === t) meld[t] += st.meldStart[s] || 0;
        }
      }
    }
    return {
      augen: augen,
      melden: meld,
      gesamt: [augen[0] + meld[0], augen[1] + meld[1]],
      meldProSitz: [0, 0, 0, 0].map(function (_, s) {
        return st.sticheTeam[teamVon(s)] > 0 ? (st.meldStart[s] || 0) : 0;
      })
    };
  }

  function beendeHand(st, siegerTeam, opts) {
    opts = opts || {};
    const werte = rundenWerte(st);
    const gigackel = !!opts.gigackel;
    const punkte = gigackel ? GIGACKEL_PUNKTE : 1;
    st.stand[siegerTeam] += punkte;
    st.zug = -1;
    const beendet = st.stand[siegerTeam] >= st.ziel;
    st.phase = beendet ? "ende" : "hand";
    const standNachher = st.stand.slice();
    const teile = [];
    if (opts.fuenfSiebener) {
      teile.push("Fünf Siebener bei " + st.spieler[opts.siegerSitz].name);
    } else {
      teile.push("Aus! " + TEAM_NAME[siegerTeam] + " hat " + werte.gesamt[siegerTeam] + " Augen" +
        " (" + werte.augen[siegerTeam] + " Stiche, " + werte.melden[siegerTeam] + " Meldungen)");
      if (gigackel) teile.push("Gigackel – Gegner ohne Stich");
    }
    teile.push(TEAM_NAME[siegerTeam] + " +" + punkte + " " + (punkte === 1 ? "Punkt" : "Punkte"));
    if (beendet) teile.push("Partie gewonnen: " + TEAM_NAME[siegerTeam] + " (Ziel " + st.ziel + ")");
    const posten = [{
      team: siegerTeam,
      text: opts.fuenfSiebener
        ? "Fünf Siebener – Sieg ohne Spiel"
        : "Aus! " + werte.gesamt[siegerTeam] + " Augen" + (gigackel ? " · Gigackel" : ""),
      punkte: punkte
    }];
    const ergebnis = {
      runde: st.runde, geber: st.geber, vorhand: st.vorhand,
      trumpf: st.trumpf, trumpfName: trumpfName(st.trumpf),
      trumpfKarte: kopiereKarte(st.trumpfKarte),
      partie: siegerTeam, siegerTeam: siegerTeam,
      siegerSitz: opts.siegerSitz !== undefined ? opts.siegerSitz : -1,
      punkte: punkte,
      gigackel: gigackel,
      aus: !!opts.aus,
      fuenfSiebener: !!opts.fuenfSiebener,
      sticheTeam: st.sticheTeam.slice(),
      sticheSitze: st.sticheSitze.slice(),
      augenTeam: werte.augen.slice(),
      meldungenTeam: werte.melden.slice(),
      meldungenSpieler: werte.meldProSitz.slice(),
      meldDetails: st.meldDetails.map(function (d) { return d.map(function (m) { return { farbe: m.farbe, punkte: m.punkte, trumpf: !!m.trumpf }; }); }),
      gesamtTeam: werte.gesamt.slice(),
      standNachher: standNachher,
      ziel: st.ziel,
      beendet: beendet,
      siegerPartie: beendet ? siegerTeam : -1,
      posten: posten,
      startHaende: st.startHaende.map(function (h) { return kopiereKarten(h); }),
      restHaende: st.haende.map(function (h) { return kopiereKarten(h); }),
      text: teile.join(" · ") + "."
    };
    st.ergebnis = ergebnis;
    st.verlauf.push({
      runde: st.runde, partie: siegerTeam, punkte: punkte,
      gigackel: gigackel, aus: !!opts.aus, fuenfSiebener: !!opts.fuenfSiebener,
      gesamt: werte.gesamt.slice(), stand: standNachher.slice(), text: ergebnis.text
    });
    return ergebnis;
  }

  function naechsteZiehen(st, gewinner) {
    const reihenfolge = [gewinner, linksVon(gewinner), linksVon(linksVon(gewinner)), linksVon(linksVon(linksVon(gewinner)))];
    for (const s of reihenfolge) {
      if (st.talon.length > 0) {
        st.haende[s].push(kopiereKarte(st.talon.shift()));
      } else if (st.trumpfKarteImTalon) {
        st.haende[s].push(kopiereKarte(st.trumpfKarte));
        st.trumpfKarteImTalon = false;
        st.log.push(st.spieler[s].name + " zieht die offene Trumpfkarte " + kartenName(st.trumpfKarte) + ".");
      }
    }
  }

  /* --------------------------------------------------------------- Spiel */
  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    const id = String(karteId || "");
    const hand = st.haende[seat] || [];
    const karte = hand.find(function (k) { return k.id === id; });
    if (!karte) return fehler("Diese Karte ist nicht auf der Hand.");
    const erlaubt = erlaubteKarten(st, seat);
    if (erlaubt.indexOf(id) < 0) {
      if (st.stichNr === 1) return fehler("Im ersten Stich ist Trumpf nur erlaubt, wenn du nur Trümpfe hast.");
      return fehler("Farbzwang: Du musst die angespielte Farbe bedienen, sonst Trumpf spielen und wenn möglich überbieten.");
    }
    st.haende[seat] = hand.filter(function (k) { return k.id !== id; });
    st.stich.push({ sitz: seat, karte: kopiereKarte(karte) });
    if (st.stich.length < 4) {
      st.zug = linksVon(st.zug);
      return erfolg({ zug: st.zug, karte: kopiereKarte(karte) });
    }
    const ersterStich = st.stichNr === 1;
    const gewinner = stichGewinner(st.stich, st.trumpf, ersterStich);
    const teamGewinner = teamVon(gewinner);
    let augen = 0;
    for (const x of st.stich) augen += kartenWert(x.karte);
    st.augenTeam[teamGewinner] += augen;
    st.sticheSitze[gewinner] += 1;
    st.sticheTeam[teamGewinner] += 1;
    st.letzterStich = {
      nr: st.stichNr,
      karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      gewinner: gewinner,
      augen: augen
    };
    st.log.push("Stich " + st.stichNr + " (" + augen + " Augen) an " + st.spieler[gewinner].name +
      " · " + TEAM_NAME[teamGewinner] + ".");
    st.stich = [];

    /* Aus! – 101 Augen (Stiche + Meldungen) prüfen. */
    const werte = rundenWerte(st);
    const t0 = werte.gesamt[0], t1 = werte.gesamt[1];
    let sieger = -1;
    if (t0 >= AUGEN_ZIEL || t1 >= AUGEN_ZIEL) {
      if (t0 >= AUGEN_ZIEL && t1 >= AUGEN_ZIEL) sieger = t0 > t1 ? 0 : (t1 > t0 ? 1 : teamGewinner);
      else sieger = t0 >= AUGEN_ZIEL ? 0 : 1;
    }
    if (sieger >= 0) {
      const gigackel = st.sticheTeam[1 - sieger] === 0;
      if (gigackel) st.log.push("Gigackel! " + TEAM_NAME[1 - sieger] + " hat keinen Stich.");
      st.log.push("Aus! " + TEAM_NAME[sieger] + " hat " + werte.gesamt[sieger] + " Augen.");
      beendeHand(st, sieger, { aus: true, gigackel: gigackel });
      return erfolg({
        gewinner: gewinner, handBeendet: true, partie: sieger,
        phase: st.phase, beendet: st.phase === "ende", ziel: st.ziel,
        aus: true, gigackel: gigackel
      });
    }
    if (st.stichNr >= STICHE_GESAMT) {
      /* Sicherheitsnetz: höhere Augenzahl gewinnt, sonst der Stichgewinner. */
      const w = t0 > t1 ? 0 : (t1 > t0 ? 1 : teamGewinner);
      beendeHand(st, w, { aus: false, gigackel: st.sticheTeam[1 - w] === 0 });
      return erfolg({
        gewinner: gewinner, handBeendet: true, partie: w,
        phase: st.phase, beendet: st.phase === "ende", ziel: st.ziel
      });
    }
    /* Nachziehen, solange der Talon Karten hat (7 Runden à 4 = 28). */
    if (talonAnzahl(st) > 0) naechsteZiehen(st, gewinner);
    st.talonLeer = talonAnzahl(st) === 0;
    if (st.talonLeer && st.stichNr === ZIEH_RUNDEN) {
      st.log.push("Talon leer – ab jetzt gelten Farbzwang, Trumpfzwang und Überbietpflicht.");
    }
    st.stichNr += 1;
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, zug: st.zug, stichNr: st.stichNr, talonLeer: st.talonLeer });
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
    const werte = rundenWerte(st);
    const talon = talonAnzahl(st);
    const darf = st.phase === "spiel" && st.zug === me;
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
      zug: st.phase === "spiel" ? st.zug : -1,
      trumpf: st.trumpf,
      trumpfName: trumpfName(st.trumpf),
      trumpfKarte: st.trumpfKarte ? kopiereKarte(st.trumpfKarte) : null,
      trumpfKarteImTalon: !!st.trumpfKarteImTalon,
      talonAnzahl: talon,
      talonLeer: !!st.talonLeer,
      ersterStich: st.stichNr === 1,
      zwang: !!st.talonLeer && st.stichNr > 1,
      hand: sortiereHand(st.haende[me] || []),
      erlaubt: darf ? erlaubteKarten(st, me) : [],
      stich: (st.stich || []).map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      letzterStich: st.letzterStich ? {
        nr: st.letzterStich.nr,
        gewinner: st.letzterStich.gewinner,
        augen: st.letzterStich.augen,
        karten: st.letzterStich.karten.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; })
      } : null,
      stichNr: st.stichNr,
      sticheGesamt: STICHE_GESAMT,
      sticheTeam: st.sticheTeam.slice(),
      sticheSitze: st.sticheSitze.slice(),
      augenTeam: st.augenTeam.slice(),
      meldungen: {
        spieler: st.meldStart.slice(),
        team: werte.melden.slice(),
        gesamt: werte.gesamt.slice(),
        details: st.meldDetails.map(function (d) { return d.map(function (m) { return { farbe: m.farbe, punkte: m.punkte, trumpf: !!m.trumpf }; }); })
      },
      stand: st.stand.slice(),
      ergebnis: st.ergebnis || null,
      verlauf: (st.verlauf || []).slice(),
      log: (st.log || []).slice(-14)
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME, AUGEN: AUGEN, RANG: RANG,
    SITZ_NAME: SITZ_NAME, TEAM_NAME: TEAM_NAME, TEAM_KURZ: TEAM_KURZ, BOT_NAMEN: BOT_NAMEN,
    SPIELER: SPIELER, HANDKARTEN: HANDKARTEN, STICHE_GESAMT: STICHE_GESAMT, ZIEH_RUNDEN: ZIEH_RUNDEN,
    AUGEN_ZIEL: AUGEN_ZIEL, GIGACKEL_PUNKTE: GIGACKEL_PUNKTE, ZIELE: ZIELE, START_ZIEL: START_ZIEL,
    teamVon: teamVon, partnerVon: partnerVon, linksVon: linksVon,
    kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenName: kartenName, kartenKurz: kartenKurz, kartenWert: kartenWert,
    trumpfName: trumpfName, escapeHtml: escapeHtml,
    neuesDeck: neuesDeck, mischen: mischen, sortiereHand: sortiereHand,
    meldeWert: meldeWert, meldeDetails: meldeDetails,
    istTrumpf: istTrumpf, stichRang: stichRang, stichGewinner: stichGewinner,
    erlaubteKarten: erlaubteKarten, rundenWerte: rundenWerte,
    neuesSpiel: neuesSpiel, neueGeben: neueGeben, naechsteRunde: naechsteRunde,
    karteSpielen: karteSpielen, beendeHand: beendeHand,
    talonAnzahl: talonAnzahl, sicht: sicht
  };
});
