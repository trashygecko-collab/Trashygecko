/* Bridge – Regeln und Spielzustand (klassisches Rubber-Bridge zu viert).

   Diese Datei ist die einzige Regelquelle. Sie läuft im Browser, in Node
   (pruefen.js) und im Connector in goja (bridge.go). Oberfläche und Bots rufen
   ausschließlich diese Funktionen auf; jede Aktion wird hier geprüft.

   Sitze im Uhrzeigersinn: 0 = Süd, 1 = West, 2 = Nord, 3 = Ost.
   Teams: Nord-Süd (Sitze 0 und 2) gegen Ost-West (Sitze 1 und 3).

   - 52 Karten, 13 je Spieler, 13 Stiche.
   - Reizung: Pass, Reizen (1 ♣ bis 7 SA), Kontra, Rekontra. Ein Gebot muss
     höher sein als das letzte (höhere Stufe oder gleiche Stufe mit höherer
     Farbe: ♣ < ♦ < ♥ < ♠ < SA). Drei Pässe nach einem Gebot beenden die
     Reizung; vier Pässe ohne Gebot heißen „eingepasst“ (neu geben).
   - Alleinspieler (Declarer) ist der erste Spieler der Partei des letzten
     Bieters, der die endgültige Farbe genannt hat. Sein Partner ist der
     Dummy; seine Karten werden nach dem ersten Ausspiel offen gelegt und vom
     Alleinspieler gespielt.
   - Ausspiel: der Spieler links vom Alleinspieler (im Uhrzeigersinn danach).
     Bedienpflicht der angespielten Farbe; Trumpf ist die Kontraktfarbe, bei
     Sans Atout gibt es keinen Trumpf.
   - Wertung nach klassischem Rubber: Unter der Linie zählen die
     Kontraktstiche (kleine Farbe 20 je Stufe, große Farbe 30, SA 40 + 30 je
     weitere Stufe; Kontra ×2, Rekontra ×4). 100 Punkte unter der Linie
     gewinnen ein Spiel (Bonus 300, in Gefahr 500); das Spielergebnis wird
     gesichert, Teilpunkte beider Parteien verfallen. Wer zuerst die
     eingestellte Zahl Spiele (Rubber: 2) gewinnt, gewinnt das Rubber
     (Rubber-Bonus 500 bzw. 700, wenn der Gegner ein Spiel gewonnen hat).
     Über der Linie zählen Überstiche, Kontra/Rekontra, Schlemm-Boni,
     Teilspiel-Bonus 50, Ehrenpunkte und Strafpunkte für gefallene Kontrakte.
     Gefahr besteht, sobald eine Partei ein Spiel gewonnen hat.
   - Ehrenpunkte: 4 der 5 höchsten Trümpfe in einer Hand 100, alle 5 150;
     bei Sans Atout alle 4 Asse in einer Hand 150.

   Alle Aktionen sind reine Zustandsänderungen und liefern {ok:true,...} oder
   {ok:false, fehler:"…"}. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.BridgeRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FARBEN = ["kreuz", "karo", "herz", "pik"];
  const FARBE_TEXT = { kreuz: "Kreuz", karo: "Karo", herz: "Herz", pik: "Pik" };
  const FARBE_KURZ = { kreuz: "♣", karo: "♦", herz: "♥", pik: "♠" };
  const FARBE_ROT = { kreuz: false, karo: true, herz: true, pik: false };
  const WERTE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const WERT_TEXT = {
    2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
    10: "10", 11: "B", 12: "D", 13: "K", 14: "A"
  };
  const WERT_NAME = {
    2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8", 9: "9",
    10: "10", 11: "Bube", 12: "Dame", 13: "König", 14: "Ass"
  };
  const STRAINS = ["kreuz", "karo", "herz", "pik", "sa"];
  const STRAIN_INDEX = { kreuz: 0, karo: 1, herz: 2, pik: 3, sa: 4 };
  const STRAIN_TEXT = { kreuz: "Kreuz", karo: "Karo", herz: "Herz", pik: "Pik", sa: "Sans Atout" };
  const STRAIN_KURZ = { kreuz: "♣", karo: "♦", herz: "♥", pik: "♠", sa: "SA" };
  const SITZ_NAME = ["Süd", "West", "Nord", "Ost"];
  const TEAM_NAME = ["Nord-Süd", "Ost-West"];
  const TEAM_KURZ = ["N-S", "O-W"];
  const BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  const SPIELER = 4;
  const HANDKARTEN = 13;
  const STICHE = 13;
  const RUBBER_ZIELE = [1, 2];
  const START_RUBBER = 2;
  const HCP = { 14: 4, 13: 3, 12: 2, 11: 1 };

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
  function kartenWert(k) { return HCP[k.wert] || 0; }
  function handPunkte(hand) {
    return (hand || []).reduce(function (s, k) { return s + (HCP[k.wert] || 0); }, 0);
  }
  function kontraktKurz(k) {
    if (!k) return "";
    return k.level + " " + STRAIN_KURZ[k.strain] + (k.nochmal ? " Rekontra" : (k.verdoppelt ? " Kontra" : ""));
  }
  function kontraktText(k) {
    if (!k) return "";
    return k.level + " " + STRAIN_TEXT[k.strain] + (k.nochmal ? " Rekontra" : (k.verdoppelt ? " Kontra" : ""));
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
    let rubberZiel = Number(opts.rubber);
    if (!RUBBER_ZIELE.includes(rubberZiel)) rubberZiel = START_RUBBER;
    const seed = opts.seed === undefined || opts.seed === null
      ? Math.floor(Math.random() * 2147483647) : Number(opts.seed);
    const rng = typeof opts.rng === "function" ? opts.rng
      : (opts.seed !== undefined && opts.seed !== null ? mulberry32(seed) : Math.random);
    const geberStart = Number.isFinite(Number(opts.geber))
      ? (((Number(opts.geber) % 4) + 4) % 4) : 0;
    const st = {
      seed: seed >>> 0,
      rubberZiel: rubberZiel,
      spieler: neueSpieler(opts),
      geber: geberStart,
      runde: 0,
      phase: "bieten",
      haende: [[], [], [], []],
      startHaende: [[], [], [], []],
      zug: 0,
      auktion: null,
      kontrakt: null,
      declarer: null,
      dummy: null,
      dummyOffen: false,
      stich: [],
      letzterStich: null,
      stichNr: 1,
      sticheTeam: [0, 0],
      sticheSitze: [0, 0, 0, 0],
      gespielt: [],
      rubber: { spiele: [0, 0], unter: [0, 0], ueber: [0, 0], gesichert: [0, 0] },
      ergebnis: null,
      verlauf: [],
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
    st.phase = "bieten";
    st.stich = [];
    st.letzterStich = null;
    st.stichNr = 1;
    st.sticheTeam = [0, 0];
    st.sticheSitze = [0, 0, 0, 0];
    st.gespielt = [];
    st.kontrakt = null;
    st.declarer = null;
    st.dummy = null;
    st.dummyOffen = false;
    st.ergebnis = null;
    const deck = mischen(neuesDeck(), function () { return naechsteZufall(st); });
    const haende = [[], [], [], []];
    for (let i = 0; i < SPIELER; i++) {
      for (let j = 0; j < HANDKARTEN; j++) haende[i].push(kopiereKarte(deck[i * HANDKARTEN + j]));
    }
    st.haende = haende;
    st.startHaende = haende.map(function (h) { return kopiereKarten(h); });
    const folge = [];
    for (let i = 0; i < SPIELER; i++) folge.push((st.geber + i) % SPIELER);
    st.auktion = {
      folge: folge,
      index: 0,
      zug: st.geber,
      gebote: [],
      letztes: null,
      passe: 0,
      log: []
    };
    st.zug = st.geber;
    st.auktion.log.push("Runde " + st.runde + " · Geber: " + st.spieler[st.geber].name + ".");
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) {
    const o = { ok: true };
    if (extra) for (const k in extra) o[k] = extra[k];
    return o;
  }

  /* --------------------------------------------------------------- Reizen */
  function naechsterSitz(sitz) { return (sitz + 1) % SPIELER; }

  function gebotHoeher(level, strain, letztes) {
    if (!letztes) return true;
    if (level > letztes.level) return true;
    if (level < letztes.level) return false;
    return STRAIN_INDEX[strain] > STRAIN_INDEX[letztes.strain];
  }

  function geboteFuer(st, seat) {
    if (!st || st.phase !== "bieten" || st.zug !== seat) {
      return { pass: false, bieten: [], kontra: false, rekontra: false };
    }
    const a = st.auktion;
    const bieten = [];
    for (let level = 1; level <= 7; level++) {
      for (const strain of STRAINS) {
        if (gebotHoeher(level, strain, a.letztes)) bieten.push({ level: level, strain: strain });
      }
    }
    const l = a.letztes;
    const kontra = !!(l && !l.verdoppelt && !l.nochmal && teamVon(seat) !== teamVon(l.sitz));
    const rekontra = !!(l && l.verdoppelt && !l.nochmal && teamVon(seat) === teamVon(l.sitz));
    return { pass: true, bieten: bieten, kontra: kontra, rekontra: rekontra };
  }

  function auktionEintrag(st, seat, art, extra) {
    const e = { sitz: seat, art: art };
    if (extra) for (const k in extra) e[k] = extra[k];
    st.auktion.gebote.push(e);
    return e;
  }

  function auktionWeiter(st) {
    const a = st.auktion;
    a.index++;
    if (a.index >= 200) {
      /* Sicherung gegen Endlosschleifen; regulär nie erreicht. */
      return auktionAbschluss(st, true);
    }
    st.zug = (st.zug + 1) % SPIELER;
    a.zug = st.zug;
    return erfolg({ zug: st.zug });
  }

  function passen(st, seat) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht gereizt.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    const a = st.auktion;
    auktionEintrag(st, seat, "pass");
    a.passe++;
    a.log.push(st.spieler[seat].name + ": Pass.");
    if (!a.letztes) {
      if (a.passe >= 4) return auktionEingepasst(st);
      return auktionWeiter(st);
    }
    if (a.passe >= 3) return auktionAbschluss(st, false);
    return auktionWeiter(st);
  }

  function bieten(st, seat, level, strain) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht gereizt.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    level = Number(level);
    strain = String(strain || "").toLowerCase();
    if (!Number.isInteger(level) || level < 1 || level > 7) return fehler("Die Stufe muss zwischen 1 und 7 liegen.");
    if (STRAINS.indexOf(strain) < 0) return fehler("Diese Farbe gibt es nicht.");
    const a = st.auktion;
    if (!gebotHoeher(level, strain, a.letztes)) {
      return fehler("Das Gebot muss höher sein als das letzte (höhere Stufe oder höhere Farbe).");
    }
    auktionEintrag(st, seat, "reizen", { level: level, strain: strain });
    a.letztes = { level: level, strain: strain, sitz: seat, verdoppelt: false, nochmal: false };
    a.passe = 0;
    a.log.push(st.spieler[seat].name + ": " + level + " " + STRAIN_KURZ[strain] + ".");
    return auktionWeiter(st);
  }

  function kontra(st, seat) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht gereizt.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    const a = st.auktion;
    const l = a.letztes;
    if (!l) return fehler("Kontra geht nur nach einem Gebot.");
    if (l.verdoppelt) return fehler("Dieses Gebot ist schon kontriert.");
    if (teamVon(seat) === teamVon(l.sitz)) return fehler("Kontra darf nur die Gegenpartei sagen.");
    auktionEintrag(st, seat, "kontra");
    l.verdoppelt = true;
    a.passe = 0;
    a.log.push(st.spieler[seat].name + ": Kontra.");
    return auktionWeiter(st);
  }

  function rekontra(st, seat) {
    if (!st || st.phase !== "bieten") return fehler("Es wird gerade nicht gereizt.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    const a = st.auktion;
    const l = a.letztes;
    if (!l || !l.verdoppelt) return fehler("Rekontra geht nur nach einem Kontra.");
    if (l.nochmal) return fehler("Dieses Gebot ist schon rekontriert.");
    if (teamVon(seat) !== teamVon(l.sitz)) return fehler("Rekontra darf nur die kontrierte Partei sagen.");
    auktionEintrag(st, seat, "rekontra");
    l.nochmal = true;
    a.passe = 0;
    a.log.push(st.spieler[seat].name + ": Rekontra.");
    return auktionWeiter(st);
  }

  function auktionEingepasst(st) {
    st.phase = "runde";
    st.zug = -1;
    st.auktion.zug = -1;
    st.auktion.log.push("Alle vier passen – eingepasst. Es wird neu gegeben.");
    const r = st.rubber;
    st.ergebnis = {
      eingepasst: true, runde: st.runde, geber: st.geber,
      kontrakt: null, declarer: null, dummy: null,
      partei: -1, gemacht: true, tricksDeclarer: 0, tricksVerteidiger: 0,
      differenz: 0, zielStiche: 0, vulnerable: [r.spiele[0] === 1, r.spiele[1] === 1],
      punkte: { unter: [0, 0], ueber: [0, 0] }, posten: [],
      spielGewonnen: -1, rubberBeendet: false, rubberBonus: 0, siegerTeam: -1,
      teilen: false, spielEnde: false, haende: null,
      rubberNachher: rubberKopie(st), sticheTeam: [0, 0], sticheSitze: [0, 0, 0, 0],
      honors: null,
      text: "Alle vier passen – eingepasst. Es wird neu gegeben."
    };
    st.verlauf.push({ runde: st.runde, eingepasst: true, text: st.ergebnis.text });
    return erfolg({ eingepasst: true });
  }

  /* Reizung beenden: Kontrakt feststellen, Alleinspieler und Dummy bestimmen.
     Der Spieler links vom Alleinspieler spielt aus (erste Karte). */
  function auktionAbschluss(st, notfall) {
    const a = st.auktion;
    if (!a.letztes) return auktionEingepasst(st);
    const l = a.letztes;
    const partei = teamVon(l.sitz);
    let declarer = l.sitz;
    for (const g of a.gebote) {
      if (g.art === "reizen" && g.strain === l.strain && teamVon(g.sitz) === partei) {
        declarer = g.sitz;
        break;
      }
    }
    const dummy = partnerVon(declarer);
    st.kontrakt = {
      level: l.level, strain: l.strain, sitz: l.sitz,
      verdoppelt: !!l.verdoppelt, nochmal: !!l.nochmal,
      zielStiche: 6 + l.level
    };
    st.declarer = declarer;
    st.dummy = dummy;
    st.dummyOffen = false;
    st.phase = "spiel";
    st.stich = [];
    st.stichNr = 1;
    st.sticheTeam = [0, 0];
    st.sticheSitze = [0, 0, 0, 0];
    st.gespielt = [];
    st.zug = linksVon(declarer);
    a.zug = -1;
    a.log.push("Kontrakt: " + kontraktText(st.kontrakt) + " durch " + st.spieler[l.sitz].name + " (" + TEAM_NAME[partei] + ").");
    a.log.push("Alleinspieler: " + st.spieler[declarer].name + ", Dummy: " + st.spieler[dummy].name + ". Ausspiel: " + st.spieler[st.zug].name + ".");
    if (notfall) a.log.push("Reizung abgebrochen.");
    return erfolg({ kontrakt: Object.assign({}, st.kontrakt), declarer: declarer, dummy: dummy, zug: st.zug });
  }

  /* --------------------------------------------------------------- Stiche */
  function entscheider(st) {
    if (!st || st.phase !== "spiel") return -1;
    if (st.zug === st.dummy) return st.declarer;
    return st.zug;
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel") return [];
    if (seat !== entscheider(st)) return [];
    const hand = st.haende[st.zug] || [];
    if (!st.stich.length) return hand.map(function (k) { return k.id; });
    const lead = st.stich[0].karte;
    const gleiche = hand.filter(function (k) { return k.farbe === lead.farbe; });
    const pool = gleiche.length ? gleiche : hand;
    return pool.map(function (k) { return k.id; });
  }

  function schlaegt(kandidat, bisher, lead, strain) {
    const trumpf = strain === "sa" ? null : strain;
    function wert(k) {
      if (trumpf && k.farbe === trumpf) return 100 + k.wert;
      if (k.farbe === lead.farbe) return k.wert;
      return -1;
    }
    return wert(kandidat) > wert(bisher);
  }

  function stichGewinner(stich, strain) {
    if (!stich || !stich.length) return -1;
    const lead = stich[0].karte;
    let best = 0;
    for (let i = 1; i < stich.length; i++) {
      if (schlaegt(stich[i].karte, stich[best].karte, lead, strain)) best = i;
    }
    return stich[best].sitz;
  }

  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase !== "spiel") return fehler("Es läuft gerade kein Spiel.");
    const wer = entscheider(st);
    if (seat !== wer) return fehler("Du bist nicht am Zug.");
    const erlaubt = erlaubteKarten(st, seat);
    const id = String(karteId || "");
    const hand = st.haende[st.zug] || [];
    const karte = hand.find(function (k) { return k.id === id; });
    if (!karte) {
      if (erlaubt.indexOf(id) < 0) return fehler("Diese Karte darfst du nicht spielen.");
      return fehler("Diese Karte ist nicht auf der Hand.");
    }
    if (erlaubt.indexOf(id) < 0) return fehler("Bedienpflicht: Diese Karte darfst du nicht spielen.");
    st.haende[st.zug] = hand.filter(function (k) { return k.id !== id; });
    st.stich.push({ sitz: st.zug, karte: kopiereKarte(karte) });
    st.gespielt.push(kopiereKarte(karte));
    if (st.stich.length === 1 && !st.dummyOffen) {
      st.dummyOffen = true;
      st.auktion.log.push("Dummy " + st.spieler[st.dummy].name + " liegt offen.");
    }
    if (st.stich.length < 4) {
      st.zug = naechsterSitz(st.zug);
      return erfolg({ zug: entscheider(st), spielSitz: st.zug });
    }
    const gewinner = stichGewinner(st.stich, st.kontrakt.strain);
    st.sticheSitze[gewinner] += 1;
    st.sticheTeam[teamVon(gewinner)] += 1;
    st.letzterStich = {
      nr: st.stichNr,
      karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      gewinner: gewinner
    };
    st.stich = [];
    st.stichNr++;
    if (st.stichNr > STICHE) {
      beendeSpiel(st);
      return erfolg({ gewinner: gewinner, rundeBeendet: true, spielEnde: st.phase === "ende" });
    }
    st.zug = gewinner;
    return erfolg({ gewinner: gewinner, zug: entscheider(st), spielSitz: st.zug });
  }

  /* ------------------------------------------------------------- Wertung */
  function rubberKopie(st) {
    const r = st.rubber;
    const gesamt = [
      r.gesichert[0] + r.unter[0] + r.ueber[0],
      r.gesichert[1] + r.unter[1] + r.ueber[1]
    ];
    return {
      spiele: r.spiele.slice(), unter: r.unter.slice(), ueber: r.ueber.slice(),
      gesichert: r.gesichert.slice(), gesamt: gesamt
    };
  }

  function Ehrenpunkte(haende, strain) {
    if (strain === "sa") {
      for (let s = 0; s < SPIELER; s++) {
        const asse = (haende[s] || []).filter(function (k) { return k.wert === 14; }).length;
        if (asse === 4) {
          return { spieler: s, team: teamVon(s), punkte: 150, text: "Ehrenpunkte: alle 4 Asse in einer Hand" };
        }
      }
      return null;
    }
    const ehren = [14, 13, 12, 11, 10];
    for (let s = 0; s < SPIELER; s++) {
      const zahl = (haende[s] || []).filter(function (k) {
        return k.farbe === strain && ehren.indexOf(k.wert) >= 0;
      }).length;
      if (zahl === 5) {
        return { spieler: s, team: teamVon(s), punkte: 150, text: "Ehrenpunkte: alle 5 Trumpf-Ehren in einer Hand" };
      }
      if (zahl === 4) {
        return { spieler: s, team: teamVon(s), punkte: 100, text: "Ehrenpunkte: 4 Trumpf-Ehren in einer Hand" };
      }
    }
    return null;
  }

  function beendeSpiel(st) {
    st.zug = -1;
    if (st.auktion) st.auktion.zug = -1;
    const k = st.kontrakt;
    const teamD = teamVon(k.sitz);
    const teamV = 1 - teamD;
    const r = st.rubber;
    const vul = [r.spiele[0] === 1, r.spiele[1] === 1];
    const tricksD = st.sticheTeam[teamD];
    const tricksV = STICHE - tricksD;
    const diff = tricksD - k.zielStiche;
    const gemacht = diff >= 0;
    const mult = k.nochmal ? 4 : (k.verdoppelt ? 2 : 1);
    const punkte = { unter: [0, 0], ueber: [0, 0] };
    const posten = [];
    function add(team, text, wert, art) {
      if (!wert) return;
      punkte[art][team] += wert;
      posten.push({ team: team, text: text, punkte: wert, art: art });
    }
    const klein = k.strain === "kreuz" || k.strain === "karo";
    let spielGewonnen = -1;
    let basis = 0;
    let kontraktPunkte = 0;
    if (gemacht) {
      basis = klein ? 20 * k.level : (k.strain === "sa" ? 40 + 30 * (k.level - 1) : 30 * k.level);
      kontraktPunkte = basis * mult;
      add(teamD, "Kontrakt " + kontraktKurz(k) + " unter Linie" + (mult > 1 ? " (" + basis + " × " + mult + ")" : ""), kontraktPunkte, "unter");
      /* Ein Spiel ist gewonnen, sobald die Partei zusammen 100 Punkte unter
         der Linie hat – auch aus angesammelten Teilpunkten. */
      const spielErreicht = r.unter[teamD] + punkte.unter[teamD] >= 100;
      if (diff > 0) {
        const pro = k.nochmal ? (vul[teamD] ? 400 : 200)
          : k.verdoppelt ? (vul[teamD] ? 200 : 100)
          : (klein ? 20 : 30);
        add(teamD, "Überstiche (" + diff + ")", diff * pro, "ueber");
      }
      if (k.verdoppelt) add(teamD, k.nochmal ? "Rekontra" : "Kontra", k.nochmal ? 100 : 50, "ueber");
      if (k.level === 6) add(teamD, "Kleiner Schlemm", vul[teamD] ? 750 : 500, "ueber");
      if (k.level === 7) add(teamD, "Großer Schlemm", vul[teamD] ? 1500 : 1000, "ueber");
      if (spielErreicht) {
        add(teamD, "Spielgewinn" + (vul[teamD] ? " in Gefahr" : ""), vul[teamD] ? 500 : 300, "ueber");
        spielGewonnen = teamD;
      } else {
        add(teamD, "Teilspiel-Bonus", 50, "ueber");
      }
    } else {
      /* Die Höhe der Strafpunkte richtet sich nach der Gefahr der Partei,
         die den Kontrakt angesagt hat; die Punkte bekommen die Verteidiger. */
      const faller = -diff;
      let strafe;
      if (!k.verdoppelt) strafe = faller * (vul[teamD] ? 100 : 50);
      else {
        const erst = k.nochmal ? (vul[teamD] ? 400 : 200) : (vul[teamD] ? 200 : 100);
        const weitere = k.nochmal ? (vul[teamD] ? 600 : 400) : (vul[teamD] ? 300 : 200);
        strafe = erst + (faller - 1) * weitere;
      }
      add(teamV, "Strafpunkte (" + faller + " Faller)", strafe, "ueber");
    }
    /* Rubin-Punkte verbuchen: unter Linie sammeln; ein Spielgewinn sichert
       die eigenen Punkte, die Teilpunkte des Gegners verfallen. */
    r.unter[teamD] += punkte.unter[teamD];
    r.unter[teamV] += punkte.unter[teamV];
    r.ueber[teamD] += punkte.ueber[teamD];
    r.ueber[teamV] += punkte.ueber[teamV];
    if (spielGewonnen >= 0) {
      r.gesichert[spielGewonnen] += r.unter[spielGewonnen];
      r.unter = [0, 0];
      r.spiele[spielGewonnen] += 1;
    }
    /* Ehrenpunkte zählen zusätzlich, unabhängig vom Ausgang des Kontrakts. */
    const honors = Ehrenpunkte(st.startHaende, k.strain);
    if (honors) {
      add(honors.team, honors.text + " (" + st.spieler[honors.spieler].name + ")", honors.punkte, "ueber");
      r.ueber[honors.team] += honors.punkte;
    }
    /* Rubber-Ende und Rubber-Bonus. */
    let rubberBeendet = false;
    let rubberBonus = 0;
    if (spielGewonnen >= 0 && r.spiele[spielGewonnen] >= st.rubberZiel) {
      rubberBeendet = true;
      rubberBonus = r.spiele[1 - spielGewonnen] === 0 ? 500 : 700;
      add(spielGewonnen, "Rubber-Bonus", rubberBonus, "ueber");
      r.ueber[spielGewonnen] += rubberBonus;
    }
    const nachher = rubberKopie(st);
    let siegerTeam = -1;
    let teilen = false;
    if (rubberBeendet) {
      if (nachher.gesamt[0] === nachher.gesamt[1]) { siegerTeam = -1; teilen = true; }
      else siegerTeam = nachher.gesamt[0] > nachher.gesamt[1] ? 0 : 1;
    }
    const teile = [];
    if (gemacht) {
      teile.push(kontraktText(k) + " durch " + st.spieler[st.declarer].name);
      teile.push("erfüllt: " + tricksD + " von " + k.zielStiche + " Stichen" + (diff > 0 ? " (+" + diff + ")" : ""));
      teile.push(TEAM_NAME[teamD] + " +" + (punkte.unter[teamD] + punkte.ueber[teamD]) + " Punkte");
    } else {
      teile.push(kontraktText(k) + " durch " + st.spieler[st.declarer].name);
      teile.push("gefallen: " + tricksD + " Stiche, " + (-diff) + " " + (diff === -1 ? "Faller" : "Faller"));
      teile.push(TEAM_NAME[teamV] + " +" + punkte.ueber[teamV] + " Punkte");
    }
    if (rubberBeendet) {
      teile.push(teilen ? "Rubber punktgleich" : ("Rubber gewonnen: " + TEAM_NAME[siegerTeam]));
    }
    st.ergebnis = {
      eingepasst: false, runde: st.runde, geber: st.geber,
      kontrakt: Object.assign({}, k),
      declarer: st.declarer, dummy: st.dummy,
      partei: teamD, gemacht: gemacht,
      zielStiche: k.zielStiche, tricksDeclarer: tricksD, tricksVerteidiger: tricksV,
      differenz: diff, basis: basis, kontraktPunkte: kontraktPunkte, multiplikator: mult,
      vulnerable: vul,
      punkte: punkte,
      posten: posten,
      spielGewonnen: spielGewonnen,
      rubberBeendet: rubberBeendet, rubberBonus: rubberBonus,
      siegerTeam: siegerTeam, teilen: teilen,
      spielEnde: rubberBeendet,
      rubberNachher: nachher,
      sticheTeam: st.sticheTeam.slice(),
      sticheSitze: st.sticheSitze.slice(),
      honors: honors,
      haende: st.haende.map(function (h) { return kopiereKarten(h); }),
      startHaende: st.startHaende.map(function (h) { return kopiereKarten(h); }),
      text: teile.join(" · ") + "."
    };
    st.verlauf.push({
      runde: st.runde, eingepasst: false,
      kontrakt: kontraktKurz(k), declarer: st.declarer, gemacht: gemacht,
      punkte: punkte, text: st.ergebnis.text
    });
    st.phase = rubberBeendet ? "ende" : "runde";
    return st.ergebnis;
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "runde") return fehler("Die nächste Runde ist jetzt nicht möglich.");
    if (st.ergebnis && st.ergebnis.rubberBeendet) return fehler("Das Rubber ist beendet – eine neue Partie beginnt mit neuem Stand.");
    st.geber = (st.geber + 1) % SPIELER;
    neueGeben(st);
    return erfolg();
  }

  /* ------------------------------------------------------------- Sicht */
  function sicht(st, idx) {
    if (!st) return null;
    let me = Number(idx);
    if (!(me >= 0 && me < SPIELER)) me = 0;
    const laeuft = st.phase === "spiel";
    const wer = laeuft ? entscheider(st) : -1;
    const a = st.auktion;
    const auktion = a ? {
      zug: st.phase === "bieten" ? st.zug : -1,
      folge: a.folge.slice(),
      index: a.index,
      letztes: a.letztes ? Object.assign({}, a.letztes) : null,
      passe: a.passe,
      gebote: a.gebote.map(function (g) { return Object.assign({}, g); }),
      log: a.log.slice(-18)
    } : null;
    const r = rubberKopie(st);
    const spieler = [];
    for (let i = 0; i < SPIELER; i++) {
      const p = st.spieler[i];
      spieler.push({
        sitz: i, team: teamVon(i), name: p.name, bot: !!p.bot,
        stufe: p.bot ? p.stufe : null,
        handAnzahl: (st.haende[i] || []).length,
        istDeclarer: st.declarer === i,
        istDummy: st.dummy === i,
        istGeber: st.geber === i
      });
    }
    const dummySichtbar = !!(st.dummyOffen || st.phase === "runde" || st.phase === "ende");
    const erlaubt = (laeuft && me === wer) ? erlaubteKarten(st, me) : [];
    const gf = st.phase === "bieten" && st.zug === me ? geboteFuer(st, me) : null;
    let eigeneRolle = null;
    if (laeuft || st.phase === "runde" || st.phase === "ende") {
      if (st.declarer !== null) {
        if (me === st.declarer) eigeneRolle = "declarer";
        else if (me === st.dummy) eigeneRolle = "dummy";
        else eigeneRolle = "verteidiger";
      }
    }
    return {
      sitz: me,
      team: teamVon(me),
      partner: partnerVon(me),
      spieler: spieler,
      rubberZiel: st.rubberZiel,
      runde: st.runde,
      phase: st.phase,
      status: st.phase === "ende" ? "finished" : "active",
      geber: st.geber,
      zug: st.phase === "bieten" ? st.zug : (laeuft ? wer : -1),
      spielSitz: laeuft ? st.zug : -1,
      hand: sortiereHand(st.haende[me] || []),
      erlaubt: erlaubt,
      dummyOffen: !!st.dummyOffen,
      dummyHand: dummySichtbar && st.dummy !== null ? sortiereHand(st.haende[st.dummy] || []) : [],
      auktion: auktion,
      geboteFuer: gf,
      kontrakt: st.kontrakt ? Object.assign({}, st.kontrakt) : null,
      kontraktKurz: st.kontrakt ? kontraktKurz(st.kontrakt) : "",
      kontraktText: st.kontrakt ? kontraktText(st.kontrakt) : "",
      declarer: st.declarer,
      dummy: st.dummy,
      eigeneRolle: eigeneRolle,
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
      rubber: r,
      ergebnis: st.ergebnis || null,
      verlauf: (st.verlauf || []).slice()
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME,
    STRAINS: STRAINS, STRAIN_INDEX: STRAIN_INDEX, STRAIN_TEXT: STRAIN_TEXT, STRAIN_KURZ: STRAIN_KURZ,
    SITZ_NAME: SITZ_NAME, TEAM_NAME: TEAM_NAME, TEAM_KURZ: TEAM_KURZ, BOT_NAMEN: BOT_NAMEN,
    SPIELER: SPIELER, HANDKARTEN: HANDKARTEN, STICHE: STICHE,
    RUBBER_ZIELE: RUBBER_ZIELE, START_RUBBER: START_RUBBER, HCP: HCP,
    teamVon: teamVon, partnerVon: partnerVon, linksVon: linksVon,
    kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    kartenName: kartenName, kartenKurz: kartenKurz, kartenWert: kartenWert, handPunkte: handPunkte,
    kontraktKurz: kontraktKurz, kontraktText: kontraktText, escapeHtml: escapeHtml,
    neuesDeck: neuesDeck, mischen: mischen, sortiereHand: sortiereHand,
    neuesSpiel: neuesSpiel, naechsteRunde: naechsteRunde,
    geboteFuer: geboteFuer, gebotHoeher: gebotHoeher,
    passen: passen, bieten: bieten, kontra: kontra, rekontra: rekontra,
    entscheider: entscheider, erlaubteKarten: erlaubteKarten,
    schlaegt: schlaegt, stichGewinner: stichGewinner, karteSpielen: karteSpielen,
    Ehrenpunkte: Ehrenpunkte, rubberKopie: rubberKopie, beendeSpiel: beendeSpiel,
    sicht: sicht
  };
});
