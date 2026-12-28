/* Canasta – Regeln und Spielzustand.

   Klassisches Canasta zu viert (zwei Partner gegen zwei Partner, Sitze 0 und 2
   gegen Sitze 1 und 3) nach den verbreiteten Regeln, ohne Hausregeln:
   - 2 Kartenspiele zu je 52 Karten + 4 Joker = 108 Karten, 11 Handkarten
   - Figuren sind Sätze gleicher Zahlenkarten (3 bis 7 Karten). 2en und Joker
     sind Wild: sie ersetzen jede Zahlenkarte. Höchstens 3 Wild in einer Figur,
     mindestens 2 natürliche Karten. Rote und schwarze Dreien werden nicht
     ausgelegt (rote Dreien wandern offen auf den Tisch, schwarze Dreien zählen
     5 Punkte).
   - Sieben Karten einer Figur sind eine Canasta: natürlich (ohne Wild) 500
     Punkte, gemischt (mit Wild) 300 Punkte.
   - Ein Zug: eine Karte vom Stapel ziehen oder die ganze Ablage nehmen (nur
     wenn die obere Karte keine 2, kein Joker und keine Drei ist und man zwei
     gleiche natürliche Karten auf der Hand hat); auslegen, an Figuren anlegen;
     zum Schluss eine Karte abwerfen. Die aufgenommene Ablagekarte muss im
     selben Zug in einer neuen Figur ausgelegt werden.
   - Vor der ersten eigenen Figur (Eröffnung) braucht das Team je nach
     Punktestand 15, 50, 90, 120 oder 150 Punkte (siehe BEDARF_TABELLE). Bis
     dahin werden neue Figuren vorgemerkt; anlegen darf man erst nach der
     Eröffnung.
   - Rote Dreien: 100 Punkte je Drei, 800 für alle vier – oder Minuspunkte,
     wenn das Team am Rundenende keine ausgelegte Figur hat.
   - Wer seine letzte Karte ablegt, geht aus (+100; verdeckt +200, wenn das Team
     vor dem Zug noch nicht eröffnet hatte und keine Ablage genommen wurde).
   - Wertung je Team: Figuren + Canasta-Boni + rote Dreien + Ausgehen - Karten
     auf den Händen. Partie bis zur Zielpunktzahl (Standard 5000).
   - Ist der Nachziehstapel zu Beginn eines Zuges leer, endet die Runde ohne
     Ausgehen.

   Alle Aktionen sind reine Zustandsänderungen auf dem übergebenen Spiel und
   liefern {ok:true,...} oder {ok:false,fehler:"…"}. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.CanastaRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FARBEN = ["herz", "karo", "pik", "kreuz"];
  const FARBE_KURZ = { herz: "♥", karo: "♦", pik: "♠", kreuz: "♣" };
  const FARBE_TEXT = { herz: "Herz", karo: "Karo", pik: "Pik", kreuz: "Kreuz" };
  const WERTE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // 11=B, 12=D, 13=K, 14=A
  const WERT_TEXT = {
    0: "Joker", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7", 8: "8",
    9: "9", 10: "10", 11: "B", 12: "D", 13: "K", 14: "A"
  };
  const MELDBARE_WERTE = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  const HANDKARTEN = 11;
  const SPIELER = 4;
  const MIN_SPIELER = 4;
  const MAX_SPIELER = 4;
  const ZIELE = [3000, 5000, 10000];
  const START_ZIEL = 5000;
  const MELD_MIN = 3;
  const MELD_MAX = 7;
  const WILD_MAX = 3;
  const CANASTA_NATUERLICH = 500;
  const CANASTA_GEMISCHT = 300;
  const ROT3_BONUS = 100;
  const ROT3_ALLE = 800;
  const AUSGEHEN = 100;
  const AUSGEHEN_VERDECKT = 200;
  /* Eröffnungsbedarf: [ab Team-Punktestand, benötigte Punkte]. Negative Stände
     brauchen 15, danach steigt der Bedarf mit dem Punktestand. */
  const BEDARF_TABELLE = [[0, 50], [1500, 90], [3000, 120], [5000, 150]];

  function istJoker(k) { return !!k && k.wert === 0; }
  function istWild(k) { return !!k && (k.wert === 0 || k.wert === 2); }
  function istRot3(k) { return !!k && k.wert === 3 && (k.farbe === "herz" || k.farbe === "karo"); }
  function istSchwarz3(k) { return !!k && k.wert === 3 && !istRot3(k); }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return liste.map(kopiereKarte); }

  /* Kartenwert: Joker 50, Ass und 2 (Wild) 20, Bube/Dame/König 10, Zahlen ihren
     Wert, schwarze Drei 5, rote Drei 100 (Bonus, nie in einer Figur). */
  function kartenWert(k) {
    if (istJoker(k)) return 50;
    if (k.wert === 3) return istRot3(k) ? ROT3_BONUS : 5;
    if (k.wert === 2) return 20;
    if (k.wert === 14) return 20;
    if (k.wert >= 11) return 10;
    return k.wert;
  }

  function handWert(hand) {
    return hand.reduce((s, k) => s + kartenWert(k), 0);
  }

  function teamVon(sitz) { return sitz % 2; }

  function bedarfFuer(punkte) {
    const p = Number(punkte) || 0;
    if (p < 0) return 15;
    let bedarf = BEDARF_TABELLE[0][1];
    for (const [ab, wert] of BEDARF_TABELLE) if (p >= ab) bedarf = wert;
    return bedarf;
  }

  function escapeHtml(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  /* ---------------------------------------------------------------- Deck */

  function neuesDeck() {
    const deck = [];
    let nr = 0;
    for (let d = 0; d < 2; d++) {
      for (const farbe of FARBEN) {
        for (const wert of WERTE) {
          deck.push({ id: "c" + (nr++), farbe, wert });
        }
      }
    }
    for (let j = 0; j < 4; j++) deck.push({ id: "j" + j, farbe: "joker", wert: 0 });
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

  /* --------------------------------------------------- Figuren erkennen */

  /* Eine Figur ist ein Satz gleicher Zahlenkarten mit 2 bis 3 Wild
     (2en/Joker). Rot- und Schwarzdreien sind nicht meldbar. */
  function analysiereMeld(karten, artWunsch) {
    if (!Array.isArray(karten) || karten.length < MELD_MIN || karten.length > MELD_MAX) return null;
    if (artWunsch && artWunsch !== "satz") return null;
    const ids = new Set();
    for (const k of karten) {
      if (!k || !k.id || ids.has(k.id)) return null;
      ids.add(k.id);
    }
    const wild = karten.filter(istWild);
    const nat = karten.filter((k) => !istWild(k));
    if (nat.length < 2 || wild.length > WILD_MAX) return null;
    for (const k of nat) {
      if (k.wert < 4) return null;
      if (istRot3(k) || istSchwarz3(k)) return null;
    }
    const wert = nat[0].wert;
    for (const k of nat) if (k.wert !== wert) return null;
    const farbRang = (f) => FARBEN.indexOf(f);
    const natSort = nat.slice().sort((a, b) => farbRang(a.farbe) - farbRang(b.farbe));
    const wildSort = wild.slice().sort((a, b) => {
      const aj = istJoker(a) ? 1 : 0, bj = istJoker(b) ? 1 : 0;
      if (aj !== bj) return aj - bj;
      return farbRang(a.farbe) - farbRang(b.farbe);
    });
    const sortiert = natSort.concat(wildSort);
    return {
      art: "satz", wert, karten: sortiert,
      jokerAnzahl: wild.length, naturAnzahl: nat.length,
      punkte: karten.reduce((s, k) => s + kartenWert(k), 0),
      canasta: karten.length === MELD_MAX ? (wild.length ? "gemischt" : "natuerlich") : null
    };
  }

  function neuerMeld(analyse, von, team, id, entwurf) {
    return {
      id, von, team, wert: analyse.wert, karten: analyse.karten,
      punkte: analyse.punkte, jokerAnzahl: analyse.jokerAnzahl,
      naturAnzahl: analyse.naturAnzahl, canasta: analyse.canasta,
      entwurf: !!entwurf
    };
  }

  /* Sucht eine Eröffnung aus einer oder mehreren Figuren, die zusammen
     mindestens bedarf Punkte bringt. pflichtId (die aufgenommene Ablagekarte)
     muss dabei in einer Figur liegen. Es bleibt immer mindestens eine Karte
     zum Ablegen übrig. Liefert [{wert, ids, punkte}] oder null. */
  function findeEroeffnung(hand, bedarf, pflichtId) {
    if (!Array.isArray(hand) || hand.length < 3) return null;
    const maxUse = hand.length - 1;
    const pflicht = pflichtId ? hand.find((k) => k.id === pflichtId) : null;
    const wilds = hand.filter(istWild);
    const gruppen = [];
    for (const wert of MELDBARE_WERTE) {
      let nat = hand.filter((k) => !istWild(k) && k.wert === wert);
      if (nat.length < 2) continue;
      /* Die aufgenommene Ablagekarte steht vorn, damit jede Figur dieses
         Ranges sie enthält. */
      if (pflicht && !istWild(pflicht) && pflicht.wert === wert && nat.some((k) => k.id === pflicht.id)) {
        nat = [pflicht].concat(nat.filter((k) => k.id !== pflicht.id));
      }
      const opts = [];
      const n0 = Math.min(nat.length, MELD_MAX);
      if (n0 >= MELD_MIN) {
        const ks = nat.slice(0, n0);
        opts.push({ wert, karten: ks, ids: ks.map((k) => k.id), punkte: ks.reduce((s, k) => s + kartenWert(k), 0) });
      }
      const wMax = Math.min(WILD_MAX, wilds.length);
      for (let w = 1; w <= wMax; w++) {
        const used = Math.min(nat.length, MELD_MAX - w);
        if (used < 2 || used + w < MELD_MIN) continue;
        const ks = nat.slice(0, used).concat(wilds.slice(0, w));
        const ana = analysiereMeld(ks);
        if (ana) opts.push({ wert, karten: ks, ids: ks.map((k) => k.id), punkte: ana.punkte });
      }
      if (opts.length) gruppen.push({ wert, opts, hatPflicht: !!(pflicht && pflicht.wert === wert && !istWild(pflicht)) });
    }
    if (pflicht && !gruppen.some((g) => g.hatPflicht)) return null;
    let nodes = 0;
    let bester = null;
    function suche(i, used, punkte, anzahl, gewaehlt, pflichtOk, wildFrei) {
      if (++nodes > 30000) return;
      if (punkte >= bedarf && pflichtOk) {
        if (!bester || gewaehlt.length < bester.length || (gewaehlt.length === bester.length && punkte < besterPunkte)) {
          bester = gewaehlt.map((m) => ({ wert: m.wert, ids: m.ids.slice(), punkte: m.punkte }));
          besterPunkte = punkte;
        }
        return;
      }
      if (i >= gruppen.length) return;
      if (bester && gewaehlt.length >= bester.length) return;
      suche(i + 1, used, punkte, anzahl, gewaehlt, pflichtOk, wildFrei);
      const g = gruppen[i];
      for (const o of g.opts) {
        if (anzahl + o.ids.length > maxUse) continue;
        let kollision = false;
        for (const id of o.ids) if (used.has(id)) { kollision = true; break; }
        if (kollision) continue;
        for (const id of o.ids) used.add(id);
        gewaehlt.push(o);
        suche(i + 1, used, punkte + o.punkte, anzahl + o.ids.length, gewaehlt, pflichtOk || g.hatPflicht, wildFrei);
        gewaehlt.pop();
        for (const id of o.ids) used.delete(id);
      }
    }
    let besterPunkte = Infinity;
    suche(0, new Set(), 0, 0, [], !pflicht, true);
    return bester;
  }

  /* Darf der Spieler die Ablage nehmen? hand ist die Hand ohne Ablagekarten,
     ablageAnzahl die Zahl der Karten auf dem Ablagestapel. Liefert "" oder
     den Grund, warum es nicht geht. */
  function ablagePruefen(hand, teamOffen, bedarf, oben, ablageAnzahl) {
    if (!oben) return "Der Ablagestapel ist leer.";
    if (istWild(oben)) return "Eine 2 oder ein Joker auf der Ablage darf nicht aufgenommen werden.";
    if (oben.wert === 3) return "Eine Drei auf der Ablage darf nicht aufgenommen werden.";
    const nat = hand.filter((k) => !istWild(k) && k.wert === oben.wert);
    if (nat.length < 2) return "Zum Aufnehmen brauchst du zwei gleiche Karten wie die obere Ablagekarte auf der Hand.";
    const gesamt = hand.length + Math.max(1, Number(ablageAnzahl) || 1);
    if (gesamt - MELD_MIN < 1) return "Du brauchst danach noch eine Karte zum Ablegen.";
    if (!teamOffen) {
      const handPlus = hand.concat([oben]);
      const plan = findeEroeffnung(handPlus, bedarf, oben.id);
      if (!plan) return "Mit der Ablagekarte schaffst du die Eröffnung (" + bedarf + " Punkte) nicht.";
    }
    return "";
  }

  /* --------------------------------------------------------- Spielaufbau */

  function neuesSpiel(opts) {
    opts = opts || {};
    let ziel = Number(opts.ziel || START_ZIEL);
    if (!ZIELE.includes(ziel)) ziel = START_ZIEL;
    const stufe = ["leicht", "mittel", "schwer"].includes(opts.stufe) ? opts.stufe : "mittel";
    const namen = Array.isArray(opts.namen) ? opts.namen.slice() : [];
    const spieler = [];
    for (let i = 0; i < SPIELER; i++) {
      spieler.push({
        sitz: i, team: i % 2,
        name: String(namen[i] || (i === 0 ? "Du" : (BOT_NAMEN[i - 1] || ("Bot " + i)))),
        bot: i !== 0, stufe: i !== 0 ? stufe : null
      });
    }
    const rng = typeof opts.rng === "function" ? opts.rng
      : (opts.seed !== undefined ? mulberry32(opts.seed) : Math.random);
    const state = {
      spieler,
      ziel,
      runde: 0,
      startspieler: Number.isFinite(Number(opts.startspieler)) ? ((Number(opts.startspieler) % SPIELER) + SPIELER) % SPIELER : 0,
      zug: 0,
      phase: "ziehen",
      stock: [],
      ablage: [],
      tisch: [],
      haende: spieler.map(() => []),
      rot3: [[], []],
      offen: [false, false],
      teamPunkte: [0, 0],
      teamRundenSiege: [0, 0],
      entwurf: [],
      gezogen: null,
      vomAblagestapel: null,
      zugBeginnOffen: false,
      naechsteMeldId: 1,
      ergebnis: null,
      _rng: rng
    };
    starteRunde(state);
    return state;
  }

  function starteRunde(state) {
    state.runde += 1;
    state.tisch = [];
    state.entwurf = [];
    state.ergebnis = null;
    state.gezogen = null;
    state.vomAblagestapel = null;
    state.offen = [false, false];
    state.rot3 = [[], []];
    state.naechsteMeldId = 1;
    const rng = state._rng || Math.random;
    const deck = mischen(neuesDeck(), rng);
    const haende = [[], [], [], []];
    let pos = 0;
    for (let r = 0; r < HANDKARTEN; r++) {
      for (let s = 0; s < SPIELER; s++) haende[s].push(deck[pos++]);
    }
    const stock = deck.slice(pos);
    /* Obere Ablagekarte: keine 2, kein Joker, keine Drei. Ungeeignete Karten
       wandern an eine zufällige Stelle zurück in den Stapel. */
    let oben = null;
    let versuche = 0;
    const grenze = stock.length * 3 + 10;
    while (stock.length && versuche++ < grenze) {
      const c = stock.pop();
      if (istWild(c) || istRot3(c) || istSchwarz3(c)) {
        const i = Math.floor(rng() * (stock.length + 1));
        stock.splice(i, 0, c);
        continue;
      }
      oben = c;
      break;
    }
    state.ablage = oben ? [oben] : [];
    /* Rote Dreien sofort offen auf den Tisch legen, Ersatzkarten nachziehen. */
    for (let s = 0; s < SPIELER; s++) {
      const t = teamVon(s);
      let i = 0;
      while (i < haende[s].length) {
        if (istRot3(haende[s][i])) {
          state.rot3[t].push(haende[s].splice(i, 1)[0]);
          while (stock.length) {
            const n = stock.pop();
            if (istRot3(n)) { state.rot3[t].push(n); continue; }
            haende[s].push(n);
            break;
          }
        } else {
          i++;
        }
      }
    }
    state.haende = haende;
    state.stock = stock;
    state.zug = ((state.startspieler % SPIELER) + SPIELER) % SPIELER;
    state.phase = "ziehen";
    starteZug(state);
    return state;
  }

  function starteZug(state) {
    state.gezogen = null;
    state.vomAblagestapel = null;
    state.entwurf = [];
    state.phase = "ziehen";
    state.zugBeginnOffen = !!state.offen[teamVon(state.zug)];
    if (state.stock.length === 0) beendeRunde(state, "stapel-leer", -1);
  }

  function naechsteRunde(state) {
    if (state.phase !== "runde") {
      return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    }
    starteRunde(state);
    return { ok: true };
  }

  /* ------------------------------------------------------------- Zug */

  function pruefeZug(state, spieler) {
    if (!state || !Number.isInteger(spieler) || spieler < 0 || spieler >= state.spieler.length) {
      return "Ungültiger Spieler.";
    }
    if (state.phase !== "ziehen" && state.phase !== "handeln") return "Die Runde ist beendet.";
    if (state.zug !== spieler) return "Du bist nicht am Zug.";
    return "";
  }

  function karteAusHand(state, spieler, karteId) {
    const i = state.haende[spieler].findIndex((k) => k.id === karteId);
    return i < 0 ? null : { index: i, karte: state.haende[spieler][i] };
  }

  function entferneAusHand(state, spieler, karteId) {
    const i = state.haende[spieler].findIndex((k) => k.id === karteId);
    if (i < 0) return null;
    return state.haende[spieler].splice(i, 1)[0];
  }

  function ziehen(state, spieler, quelle) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "ziehen") return { ok: false, fehler: "Du hast in diesem Zug schon eine Karte aufgenommen." };
    const hand = state.haende[spieler];
    const team = teamVon(spieler);
    if (quelle === "ablage") {
      const oben = state.ablage.length ? state.ablage[state.ablage.length - 1] : null;
      const grund = ablagePruefen(hand, !!state.offen[team], bedarfFuer(state.teamPunkte[team]), oben, state.ablage.length);
      if (grund) return { ok: false, fehler: grund };
      const karten = state.ablage.splice(0);
      for (const k of karten) hand.push(k);
      state.vomAblagestapel = oben.id;
      state.gezogen = { quelle: "ablage", karteId: oben.id };
      state.phase = "handeln";
      return { ok: true, karten: kopiereKarten(karten), karte: kopiereKarte(oben) };
    }
    if (quelle !== "stapel") return { ok: false, fehler: "Unbekannte Quelle." };
    if (state.stock.length === 0) {
      beendeRunde(state, "stapel-leer", -1);
      return { ok: true, rundeBeendet: true, ergebnis: state.ergebnis };
    }
    let karte = null;
    let roteDrei = 0;
    while (state.stock.length) {
      const c = state.stock.pop();
      if (istRot3(c)) { state.rot3[team].push(c); roteDrei++; continue; }
      karte = c;
      break;
    }
    if (karte) {
      hand.push(karte);
      state.gezogen = { quelle: "stapel", karteId: karte.id };
    }
    state.vomAblagestapel = null;
    state.phase = "handeln";
    if (state.stock.length === 0 && !karte) {
      /* Nur rote Dreien gezogen und der Stapel ist leer: Zug trotzdem normal
         zu Ende spielen (die Hand hat weiterhin Karten). */
    }
    return {
      ok: true, karte: karte ? kopiereKarte(karte) : null,
      roteDrei, rot3: state.rot3[team].length
    };
  }

  function neueFigur(state, spieler, kartenIds) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (!Array.isArray(kartenIds) || kartenIds.length < MELD_MIN) {
      return { ok: false, fehler: "Eine Figur braucht mindestens 3 Karten." };
    }
    const ids = new Set(kartenIds);
    if (ids.size !== kartenIds.length) return { ok: false, fehler: "Eine Karte wurde doppelt gewählt." };
    const hand = state.haende[spieler];
    const karten = [];
    for (const id of kartenIds) {
      const k = hand.find((x) => x.id === id);
      if (!k) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
      karten.push(k);
    }
    if (hand.length - karten.length < 1) {
      return { ok: false, fehler: "Eine Karte musst du zum Ablegen behalten." };
    }
    if (state.vomAblagestapel && hand.some((k) => k.id === state.vomAblagestapel) &&
        !kartenIds.includes(state.vomAblagestapel)) {
      return { ok: false, fehler: "Die aufgenommene Ablagekarte muss in einer neuen Figur ausgelegt werden." };
    }
    const analyse = analysiereMeld(karten);
    if (!analyse) {
      return { ok: false, fehler: "Das ist keine gültige Figur: 3 bis 7 gleiche Zahlenkarten, mindestens 2 natürliche, höchstens 3 Wild (2en/Joker); Dreien sind nicht meldbar." };
    }
    const team = teamVon(spieler);
    const meldId = "m" + (state.naechsteMeldId++);
    for (const k of karten) entferneAusHand(state, spieler, k.id);
    if (!state.offen[team]) {
      state.entwurf.push(neuerMeld(analyse, spieler, team, meldId, true));
      const summe = state.entwurf.reduce((s, m) => s + m.punkte, 0);
      const bedarf = bedarfFuer(state.teamPunkte[team]);
      if (summe >= bedarf) {
        const offen = state.entwurf.slice();
        state.entwurf = [];
        for (const m of offen) { m.entwurf = false; state.tisch.push(m); }
        state.offen[team] = true;
        return { ok: true, eroeffnet: true, summe, bedarf, karten: karten.length, canasta: analyse.canasta };
      }
      return {
        ok: true, eroeffnet: false, vorlaeufig: true, summe, bedarf,
        fehlen: bedarf - summe, karten: karten.length
      };
    }
    state.tisch.push(neuerMeld(analyse, spieler, team, meldId, false));
    return { ok: true, eroeffnet: false, karten: karten.length, canasta: analyse.canasta };
  }

  function entwurfZurueck(state, spieler, index) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (state.offen[teamVon(spieler)]) return { ok: false, fehler: "Die Eröffnung ist bereits abgeschlossen." };
    if (!Number.isInteger(index) || index < 0 || index >= state.entwurf.length) {
      return { ok: false, fehler: "Keine vorgemerkte Figur vorhanden." };
    }
    const meld = state.entwurf.splice(index, 1)[0];
    for (const k of meld.karten) state.haende[spieler].push(k);
    const summe = state.entwurf.reduce((s, m) => s + m.punkte, 0);
    return { ok: true, summe, bedarf: bedarfFuer(state.teamPunkte[teamVon(spieler)]) };
  }

  function anlegen(state, spieler, karteId, meldId) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    const team = teamVon(spieler);
    if (!state.offen[team]) {
      return { ok: false, fehler: "Öffne zuerst mit einer eigenen Figur (Eröffnung); erst danach darfst du anlegen." };
    }
    if (state.vomAblagestapel && karteId === state.vomAblagestapel) {
      return { ok: false, fehler: "Die aufgenommene Ablagekarte kann nur in einer neuen Figur ausgelegt werden." };
    }
    const meld = state.tisch.find((m) => m.id === meldId);
    if (!meld) return { ok: false, fehler: "Diese Figur liegt nicht auf dem Tisch." };
    if (meld.karten.length >= MELD_MAX) return { ok: false, fehler: "Diese Figur ist voll (7 Karten)." };
    const ausHand = karteAusHand(state, spieler, karteId);
    if (!ausHand) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
    if (istWild(ausHand.karte)) return { ok: false, fehler: "Nur gleiche Zahlenkarten können angelegt werden (keine 2 und kein Joker)." };
    if (ausHand.karte.wert === 3) return { ok: false, fehler: "Dreien können nicht angelegt werden." };
    if (ausHand.karte.wert !== meld.wert) return { ok: false, fehler: "Die Karte passt nicht zu dieser Figur." };
    if (state.haende[spieler].length - 1 < 1) {
      return { ok: false, fehler: "Eine Karte musst du zum Ablegen behalten." };
    }
    const karten = meld.karten.concat([ausHand.karte]);
    const analyse = analysiereMeld(karten, "satz");
    if (!analyse) return { ok: false, fehler: "Die Karte passt nicht an diese Figur." };
    entferneAusHand(state, spieler, karteId);
    meld.karten = analyse.karten;
    meld.punkte = analyse.punkte;
    meld.jokerAnzahl = analyse.jokerAnzahl;
    meld.naturAnzahl = analyse.naturAnzahl;
    meld.canasta = analyse.canasta;
    return { ok: true, meldId: meld.id, karten: meld.karten.length, canasta: meld.canasta };
  }

  function abwerfen(state, spieler, karteId) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    const hand = state.haende[spieler];
    const ausHand = karteAusHand(state, spieler, karteId);
    if (!ausHand) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
    if (istRot3(ausHand.karte)) return { ok: false, fehler: "Rote Dreien werden offen auf den Tisch gelegt und nicht abgeworfen." };
    const team = teamVon(spieler);
    if (!state.offen[team] && state.entwurf.length > 0) {
      const summe = state.entwurf.reduce((s, m) => s + m.punkte, 0);
      return {
        ok: false,
        fehler: "Die Eröffnung braucht noch " + (bedarfFuer(state.teamPunkte[team]) - summe) +
          " Punkte. Lege eine weitere Figur aus oder nimm den Entwurf zurück."
      };
    }
    if (state.vomAblagestapel && hand.some((k) => k.id === state.vomAblagestapel)) {
      return { ok: false, fehler: "Die aufgenommene Ablagekarte muss zuerst in einer neuen Figur ausgelegt werden." };
    }
    entferneAusHand(state, spieler, karteId);
    state.ablage.push(ausHand.karte);
    state.entwurf = [];
    state.gezogen = null;
    state.vomAblagestapel = null;
    if (state.haende[spieler].length === 0) {
      beendeRunde(state, "hand-aus", spieler);
      return { ok: true, rundeBeendet: true, ausgegangen: true, ergebnis: state.ergebnis };
    }
    state.zug = (spieler + 1) % SPIELER;
    starteZug(state);
    return { ok: true, rundeBeendet: false };
  }

  /* ----------------------------------------------------- Runde und Wertung */

  function rundePunkteTeam(state) {
    const details = [];
    for (let t = 0; t < 2; t++) {
      let meldPunkte = 0;
      let canastaNat = 0;
      let canastaGem = 0;
      for (const m of state.tisch) {
        if (m.team !== t) continue;
        meldPunkte += m.punkte;
        if (m.canasta === "natuerlich") canastaNat++;
        else if (m.canasta === "gemischt") canastaGem++;
      }
      const canastaBonus = canastaNat * CANASTA_NATUERLICH + canastaGem * CANASTA_GEMISCHT;
      const rot3Anzahl = state.rot3[t].length;
      let rot3Punkte = rot3Anzahl === 4 ? ROT3_ALLE : rot3Anzahl * ROT3_BONUS;
      if (!state.offen[t]) rot3Punkte = -rot3Punkte;
      details.push({
        team: t, meldPunkte, canastaNat, canastaGem, canastaBonus,
        rot3Anzahl, rot3Punkte, ausgehen: 0, handPunkte: 0, summe: 0
      });
    }
    return details;
  }

  function beendeRunde(state, grund, sieger) {
    state.entwurf = [];
    const verdeckt = sieger >= 0 && !state.zugBeginnOffen && !state.vomAblagestapel;
    const details = rundePunkteTeam(state);
    for (let t = 0; t < 2; t++) {
      const d = details[t];
      if (sieger >= 0 && teamVon(sieger) === t) d.ausgehen = verdeckt ? AUSGEHEN_VERDECKT : AUSGEHEN;
      let handPunkte = 0;
      for (let s = 0; s < state.spieler.length; s++) {
        if (teamVon(s) === t) handPunkte += handWert(state.haende[s]);
      }
      d.handPunkte = handPunkte;
      d.summe = d.meldPunkte + d.canastaBonus + d.rot3Punkte + d.ausgehen - d.handPunkte;
      state.teamPunkte[t] += d.summe;
      if (sieger >= 0 && teamVon(sieger) === t) state.teamRundenSiege[t] += 1;
    }
    const spielEnde = state.teamPunkte[0] >= state.ziel || state.teamPunkte[1] >= state.ziel;
    let gesamtsieger = [];
    if (spielEnde) {
      const best = Math.max(state.teamPunkte[0], state.teamPunkte[1]);
      const siegerTeams = [0, 1].filter((t) => state.teamPunkte[t] === best);
      gesamtsieger = state.spieler.map((p) => p.sitz).filter((s) => siegerTeams.includes(teamVon(s)));
    }
    state.startspieler = sieger >= 0 ? sieger : (state.startspieler + 1) % state.spieler.length;
    state.ergebnis = {
      grund, sieger, verdeckt, runde: state.runde,
      rundenTeamPunkte: details.map((d) => d.summe),
      gesamtTeam: state.teamPunkte.slice(),
      teamRundenSiege: state.teamRundenSiege.slice(),
      teamDetails: details,
      rot3: [kopiereKarten(state.rot3[0]), kopiereKarten(state.rot3[1])],
      handKarten: state.haende.map((h) => kopiereKarten(h)),
      offen: state.offen.slice(),
      spielEnde, gesamtsieger, ziel: state.ziel
    };
    state.phase = spielEnde ? "ende" : "runde";
    return state.ergebnis;
  }

  /* ------------------------------------------------------------- Sicht */

  function meldKopie(m) {
    return {
      id: m.id, von: m.von, team: m.team, wert: m.wert, karten: kopiereKarten(m.karten),
      punkte: m.punkte, jokerAnzahl: m.jokerAnzahl, naturAnzahl: m.naturAnzahl,
      canasta: m.canasta, entwurf: !!m.entwurf
    };
  }

  /* Öffentliche Sicht für einen Spieler. Fremde Hände und die Reihenfolge des
     Nachziehstapels werden nie weitergegeben; am Rundenende werden die
     Restkarten zur Abrechnung offen gezeigt. */
  function sicht(state, spieler) {
    const eigeneHand = state.haende[spieler] || [];
    const team = teamVon(spieler);
    const partner = (spieler + 2) % state.spieler.length;
    const ergebnis = state.ergebnis ? JSON.parse(JSON.stringify(state.ergebnis)) : null;
    return {
      sitz: spieler,
      team,
      partner,
      spieler: state.spieler.map((p, i) => ({
        sitz: i, team: teamVon(i), name: p.name, bot: p.bot, stufe: p.stufe,
        handAnzahl: state.haende[i] ? state.haende[i].length : 0
      })),
      ziel: state.ziel,
      runde: state.runde,
      phase: state.phase,
      zug: state.zug,
      startspieler: state.startspieler,
      hand: kopiereKarten(eigeneHand),
      offen: state.offen.slice(),
      teamOffen: !!state.offen[team],
      teamPunkte: state.teamPunkte.slice(),
      teamRundenSiege: state.teamRundenSiege.slice(),
      bedarf: bedarfFuer(state.teamPunkte[team]),
      tisch: state.tisch.map(meldKopie),
      rot3: [kopiereKarten(state.rot3[0]), kopiereKarten(state.rot3[1])],
      ablageOben: state.ablage.length ? kopiereKarte(state.ablage[state.ablage.length - 1]) : null,
      ablageAnzahl: state.ablage.length,
      stockAnzahl: state.stock.length,
      entwurf: state.zug === spieler ? state.entwurf.map(meldKopie) : [],
      gezogen: state.zug === spieler && state.gezogen ? { quelle: state.gezogen.quelle, karteId: state.gezogen.karteId } : null,
      vomAblagestapel: state.zug === spieler ? state.vomAblagestapel : null,
      ablageMoeglich: state.phase === "ziehen" && state.zug === spieler
        ? ablagePruefen(eigeneHand, !!state.offen[team], bedarfFuer(state.teamPunkte[team]),
            state.ablage.length ? state.ablage[state.ablage.length - 1] : null, state.ablage.length)
        : "",
      naechsterStart: state.startspieler,
      ergebnis
    };
  }

  function gesamtStand(state) {
    return state.spieler.map((p, i) => ({
      sitz: i, team: teamVon(i), name: p.name,
      teamPunkte: state.teamPunkte.slice()
    }));
  }

  return {
    FARBEN, FARBE_KURZ, FARBE_TEXT, WERTE, WERT_TEXT, MELDBARE_WERTE, BOT_NAMEN,
    HANDKARTEN, SPIELER, MIN_SPIELER, MAX_SPIELER, ZIELE, START_ZIEL,
    MELD_MIN, MELD_MAX, WILD_MAX, CANASTA_NATUERLICH, CANASTA_GEMISCHT,
    ROT3_BONUS, ROT3_ALLE, AUSGEHEN, AUSGEHEN_VERDECKT, BEDARF_TABELLE,
    istJoker, istWild, istRot3, istSchwarz3, kopiereKarte, kopiereKarten,
    kartenWert, handWert, teamVon, bedarfFuer, escapeHtml,
    neuesDeck, mischen, analysiereMeld, neuerMeld,
    findeEroeffnung, ablagePruefen, rundePunkteTeam,
    neuesSpiel, starteRunde, naechsteRunde,
    ziehen, neueFigur, entwurfZurueck, anlegen, abwerfen,
    sicht, meldKopie, gesamtStand, beendeRunde
  };
});
