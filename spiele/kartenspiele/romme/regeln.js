/* Rommé – Regeln und Spielzustand.

   Eine vollständige lokale Umsetzung der verbreiteten deutschen Rommé-Regeln:
   - 2 Kartenspiele (104 Karten) + 3 Joker = 107 Karten
   - 2 bis 4 Spieler, 13 Handkarten
   - Erstauslage mit mindestens 40 Augen (auch mehrere Figuren zusammen)
   - Sätze (3–4 gleiche Werte, verschiedene Farben) und Folgen
     (mindestens 3 aufeinanderfolgende Karten einer Farbe; Ass tief oder hoch)
   - Joker ersetzen eine Karte; höchstens 1 Joker in einer Dreierfigur,
     höchstens 2 Joker in einer Figur mit 4+ Karten, mindestens 2 natürliche Karten
   - Nach dem Auslegen darf an alle Tischfiguren angelegt und ein Joker gegen
     die passende Karte getauscht werden; der getauschte Joker muss im selben
     Zug wieder ausgelegt oder angelegt werden
   - Ein Zug: Karte aufnehmen (verdeckt oder oberste Ablage), auslegen/anlegen,
     zum Schluss genau eine Karte abwerfen. Die von der Ablage genommene Karte
     muss im selben Zug verwendet werden und darf nicht sofort abgeworfen werden.
     Die 40-Augen-Regel gilt nur fürs erstmalige Auslegen. Eine vorläufige
     Erstauslage unter 40 Augen blockiert das Abwerfen nicht: Beim Abwerfen
     kommen die vorgemerkten Figuren zurück auf die Hand.
   - Runde endet, sobald jemand seine letzte Karte abwirft, oder wenn der
     Nachziehstapel zu Beginn eines Zuges leer ist.
   - Wertung: Gewinner erhält die Summe der Restkarten der Mitspieler gut,
     Verlierer schreiben ihre Restkarten als Minuspunkte. Joker zählt 20,
     Ass 11, Bube/Dame/König 10, Zahlen ihren Wert. Bei leerem Stapel ohne
     Gewinner zählen alle ihre Restkarten als Minuspunkte.
   - Partie bis zur gewählten Zielpunktzahl (Standard 500). Bei Punktgleichheit
     entscheiden die meisten RundenSiege; bleibt es gleich, teilen sie sich den Sieg.

   Alle Aktionen sind reine Zustandsänderungen auf dem übergebenen Spiel und
   liefern {ok:true,...} oder {ok:false,fehler:"…"}. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.RommeRegeln = R;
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
  const BOT_NAMEN = ["Klappstuhl", "Denkpause", "Toastbrot"];
  const START_AUGEN = 40;
  const HANDKARTEN = 13;
  const MAX_SPIELER = 4;
  const MIN_SPIELER = 2;
  const JOKER_ANZAHL = 3;
  const ZIELE = [300, 500, 1000];

  function istJoker(k) { return !!k && k.wert === 0; }
  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return liste.map(kopiereKarte); }

  /* Punkte, die eine Karte in der Endabrechnung als Handkarte kostet. */
  function kartenWert(k) {
    if (istJoker(k)) return 20;
    if (k.wert === 14) return 11;
    if (k.wert >= 11) return 10;
    return k.wert;
  }

  /* Wert eines Ranges für Sätze und für die Erstauslage. */
  function rangAugen(wert) {
    if (wert === 14) return 11;
    if (wert >= 11) return 10;
    return wert;
  }

  /* Wert eines Platzes in einer Folge (1 = Ass tief, 14 = Ass hoch). */
  function folgenSlotAugen(slot) {
    if (slot === 1) return 1;
    if (slot === 14) return 11;
    if (slot >= 11) return 10;
    return slot;
  }

  function handWert(hand) {
    return hand.reduce((s, k) => s + kartenWert(k), 0);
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
    for (let j = 0; j < JOKER_ANZAHL; j++) {
      deck.push({ id: "j" + j, farbe: "joker", wert: 0 });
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

  /* --------------------------------------------------- Figuren erkennen */

  function satzAnalyse(karten) {
    const n = karten.length;
    if (n < 3 || n > 4) return null;
    const joker = karten.filter(istJoker);
    const nat = karten.filter((k) => !istJoker(k));
    if (nat.length < 2 || joker.length > 2) return null;
    if (joker.length > (n === 3 ? 1 : 2)) return null;
    const wert = nat[0].wert;
    if (wert === 0) return null;
    const natFarben = new Set();
    for (const k of nat) {
      if (k.wert !== wert) return null;
      if (natFarben.has(k.farbe)) return null;
      natFarben.add(k.farbe);
    }
    const slots = {};
    let ji = 0;
    for (const f of FARBEN) {
      const k = nat.find((x) => x.farbe === f);
      if (k) slots[f] = k;
      else if (ji < joker.length) slots[f] = joker[ji++];
    }
    const sortiert = [];
    for (const f of FARBEN) if (slots[f]) sortiert.push(slots[f]);
    if (sortiert.length !== n) return null;
    return {
      art: "satz", wert, slots, karten: sortiert, jokerAnzahl: joker.length,
      augen: n * rangAugen(wert)
    };
  }

  function folgeAnalyse(karten) {
    const n = karten.length;
    if (n < 3 || n > 13) return null;
    const joker = karten.filter(istJoker);
    const nat = karten.filter((k) => !istJoker(k));
    if (nat.length < 2 || joker.length > 2) return null;
    if (joker.length > (n === 3 ? 1 : 2)) return null;
    const farbe = nat[0].farbe;
    if (!FARBEN.includes(farbe)) return null;
    for (const k of nat) if (k.farbe !== farbe) return null;

    const optionen = nat.map((k) => (k.wert === 14 ? [1, 14] : [k.wert]));
    let bester = null;

    function pruefe(zuordnung) {
      const belegt = new Set();
      for (const w of zuordnung) {
        if (w < 1 || w > 14 || belegt.has(w)) return;
        belegt.add(w);
      }
      const min = Math.min.apply(null, zuordnung);
      const max = Math.max.apply(null, zuordnung);
      const startMin = Math.max(1, max - n + 1);
      const startMax = Math.min(min, 15 - n);
      for (let start = startMin; start <= startMax; start++) {
        const ende = start + n - 1;
        if (ende > 14) continue;
        if (start === 1 && ende === 14) continue;
        const slots = {};
        for (let i = 0; i < nat.length; i++) slots[zuordnung[i]] = nat[i];
        let ji = 0;
        let augen = 0;
        const sortiert = [];
        let vollstaendig = true;
        for (let s = start; s <= ende; s++) {
          if (!slots[s]) {
            if (ji >= joker.length) { vollstaendig = false; break; }
            slots[s] = joker[ji++];
          }
          sortiert.push(slots[s]);
          augen += folgenSlotAugen(s);
        }
        if (!vollstaendig || sortiert.length !== n) continue;
        if (!bester || augen > bester.augen ||
            (augen === bester.augen && start < bester.start)) {
          bester = {
            art: "folge", farbe, start, slots, karten: sortiert,
            jokerAnzahl: joker.length, augen
          };
        }
      }
    }

    (function rek(i, arr) {
      if (i === optionen.length) { pruefe(arr); return; }
      for (const w of optionen[i]) {
        arr.push(w); rek(i + 1, arr); arr.pop();
      }
    })(0, []);
    return bester;
  }

  /* Erkennt eine Figur aus Karten. artWunsch: "satz" | "folge" | undefined. */
  function analysiereMeld(karten, artWunsch) {
    if (!Array.isArray(karten) || karten.length === 0) return null;
    const ids = new Set();
    for (const k of karten) {
      if (!k || !k.id || ids.has(k.id)) return null;
      ids.add(k.id);
    }
    let bester = null;
    if (!artWunsch || artWunsch === "satz") {
      const s = satzAnalyse(karten);
      if (s) bester = s;
    }
    if (!artWunsch || artWunsch === "folge") {
      const f = folgeAnalyse(karten);
      if (f && (!bester || f.augen > bester.augen)) bester = f;
    }
    return bester;
  }

  function neuerMeld(analyse, von, id, entwurf) {
    return {
      id, von, art: analyse.art, karten: analyse.karten,
      augen: analyse.augen, wert: analyse.wert, farbe: analyse.farbe,
      start: analyse.start, jokerAnzahl: analyse.jokerAnzahl,
      entwurf: !!entwurf
    };
  }

  /* --------------------------------------------------------- Spielaufbau */

  function neuesSpiel(opts) {
    opts = opts || {};
    let anzahl = Math.floor(Number(opts.spielerAnzahl || 3));
    if (!Number.isFinite(anzahl) || anzahl < MIN_SPIELER || anzahl > MAX_SPIELER) anzahl = 3;
    let ziel = Number(opts.ziel || 500);
    if (!ZIELE.includes(ziel)) ziel = 500;
    const stufe = ["leicht", "mittel", "schwer"].includes(opts.stufe) ? opts.stufe : "mittel";
    const namen = Array.isArray(opts.namen) ? opts.namen.slice() : [];
    const spieler = [];
    spieler.push({
      name: String(namen[0] || "Du"), bot: false, stufe: null,
      gesamt: 0, rundenSiege: 0
    });
    for (let i = 1; i < anzahl; i++) {
      spieler.push({
        name: String(namen[i] || BOT_NAMEN[i - 1] || ("Bot " + i)),
        bot: true, stufe, gesamt: 0, rundenSiege: 0
      });
    }
    let rng = typeof opts.rng === "function" ? opts.rng
      : (opts.seed !== undefined ? mulberry32(opts.seed) : Math.random);
    const state = {
      spieler,
      ziel,
      runde: 0,
      startspieler: Number.isFinite(Number(opts.startspieler)) ? Number(opts.startspieler) % anzahl : 0,
      zug: 0,
      phase: "ziehen",
      stock: [],
      ablage: [],
      tisch: [],
      haende: spieler.map(() => []),
      ausgelegt: spieler.map(() => false),
      entwurf: [],
      gezogen: null,
      vomAblagestapel: null,
      jokerPflicht: [],
      naechsteMeldId: 1,
      ergebnis: null,
      _rng: rng
    };
    starteRunde(state);
    return state;
  }

  function starteRunde(state) {
    const n = state.spieler.length;
    state.runde += 1;
    state.tisch = [];
    state.entwurf = [];
    state.ausgelegt = state.spieler.map(() => false);
    state.ergebnis = null;
    state.gezogen = null;
    state.vomAblagestapel = null;
    state.jokerPflicht = [];
    state.naechsteMeldId = 1;
    const deck = mischen(neuesDeck(), state._rng);
    state.haende = state.spieler.map(() => []);
    for (let i = 0; i < n * HANDKARTEN; i++) {
      state.haende[i % n].push(deck[i]);
    }
    state.stock = deck.slice(n * HANDKARTEN);
    state.ablage = [];
    /* Als erste Ablage keine Joker liegen lassen: den letzten Nicht-Joker
       nach oben tauschen, damit der Ablagestapel mit einer echten Karte beginnt. */
    let letzter = state.stock.length - 1;
    if (letzter >= 0 && istJoker(state.stock[letzter])) {
      const tausch = state.stock.findIndex((k) => !istJoker(k));
      if (tausch >= 0) {
        const tmp = state.stock[tausch];
        state.stock[tausch] = state.stock[letzter];
        state.stock[letzter] = tmp;
      }
    }
    if (state.stock.length) state.ablage.push(state.stock.pop());
    state.zug = ((state.startspieler % n) + n) % n;
    state.phase = "ziehen";
    starteZug(state);
    return state;
  }

  function starteZug(state) {
    state.gezogen = null;
    state.vomAblagestapel = null;
    state.jokerPflicht = [];
    state.entwurf = [];
    state.phase = "ziehen";
    if (state.stock.length === 0) {
      beendeRunde(state, "stapel-leer", -1);
    }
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
    if (state.phase !== "ziehen" && state.phase !== "handeln") {
      return "Die Runde ist beendet.";
    }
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
    if (quelle === "ablage") {
      if (state.ablage.length === 0) return { ok: false, fehler: "Der Ablagestapel ist leer." };
      const karte = state.ablage.pop();
      state.haende[spieler].push(karte);
      state.gezogen = { quelle: "ablage", karteId: karte.id };
      state.vomAblagestapel = karte.id;
      state.phase = "handeln";
      return { ok: true, karte: kopiereKarte(karte) };
    }
    if (quelle !== "stapel") return { ok: false, fehler: "Unbekannte Quelle." };
    if (state.stock.length === 0) {
      beendeRunde(state, "stapel-leer", -1);
      return { ok: true, rundeBeendet: true, ergebnis: state.ergebnis };
    }
    const karte = state.stock.pop();
    state.haende[spieler].push(karte);
    state.gezogen = { quelle: "stapel", karteId: karte.id };
    state.vomAblagestapel = null;
    state.phase = "handeln";
    return { ok: true, karte: kopiereKarte(karte) };
  }

  function neueFigur(state, spieler, kartenIds) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (!Array.isArray(kartenIds) || kartenIds.length < 3) {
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
    const analyse = analysiereMeld(karten);
    if (!analyse) {
      return { ok: false, fehler: "Das ist keine gültige Figur (Satz oder Folge, Joker-Regeln beachten)." };
    }
    const meldId = "m" + (state.naechsteMeldId++);
    const vorlaeufig = !state.ausgelegt[spieler];
    const meld = neuerMeld(analyse, spieler, meldId, vorlaeufig);
    for (const k of karten) entferneAusHand(state, spieler, k.id);
    if (vorlaeufig) {
      state.entwurf.push(meld);
      const summe = state.entwurf.reduce((s, m) => s + m.augen, 0);
      if (summe >= START_AUGEN) {
        const offen = state.entwurf.slice();
        state.entwurf = [];
        for (const m of offen) {
          m.entwurf = false;
          state.tisch.push(m);
        }
        state.ausgelegt[spieler] = true;
        return { ok: true, eroeffnet: true, summe, karten: karten.length };
      }
      return {
        ok: true, eroeffnet: false, vorlaeufig: true, summe,
        fehlen: START_AUGEN - summe, karten: karten.length
      };
    }
    state.tisch.push(meld);
    return { ok: true, eroeffnet: false, karten: karten.length };
  }

  function entwurfZurueck(state, spieler, index) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (state.ausgelegt[spieler]) return { ok: false, fehler: "Die Erstauslage ist bereits abgeschlossen." };
    if (!Number.isInteger(index) || index < 0 || index >= state.entwurf.length) {
      return { ok: false, fehler: "Keine vorläufige Figur vorhanden." };
    }
    const meld = state.entwurf.splice(index, 1)[0];
    for (const k of meld.karten) state.haende[spieler].push(k);
    return { ok: true, summe: state.entwurf.reduce((s, m) => s + m.augen, 0) };
  }

  function anlegen(state, spieler, kartenId, meldId) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (!state.ausgelegt[spieler]) {
      return { ok: false, fehler: "Lege zuerst deine Erstauslage mit mindestens 40 Augen aus." };
    }
    const meld = state.tisch.find((m) => m.id === meldId);
    if (!meld) return { ok: false, fehler: "Diese Figur liegt nicht auf dem Tisch." };
    const ausHand = karteAusHand(state, spieler, kartenId);
    if (!ausHand) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
    if (state.haende[spieler].length - 1 < 1) {
      return { ok: false, fehler: "Eine Karte musst du zum Ablegen behalten." };
    }
    const karten = meld.karten.concat([ausHand.karte]);
    const analyse = analysiereMeld(karten, meld.art);
    if (!analyse) return { ok: false, fehler: "Die Karte passt nicht an diese Figur." };
    entferneAusHand(state, spieler, kartenId);
    meld.karten = analyse.karten;
    meld.augen = analyse.augen;
    meld.wert = analyse.wert;
    meld.farbe = analyse.farbe;
    meld.start = analyse.start;
    meld.jokerAnzahl = analyse.jokerAnzahl;
    return { ok: true, meldId: meld.id };
  }

  function jokerTauschen(state, spieler, kartenId, meldId) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    if (!state.ausgelegt[spieler]) {
      return { ok: false, fehler: "Lege zuerst deine Erstauslage mit mindestens 40 Augen aus." };
    }
    const meld = state.tisch.find((m) => m.id === meldId);
    if (!meld) return { ok: false, fehler: "Diese Figur liegt nicht auf dem Tisch." };
    const ausHand = karteAusHand(state, spieler, kartenId);
    if (!ausHand) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
    if (istJoker(ausHand.karte)) return { ok: false, fehler: "Ein Joker kann keinen Joker tauschen." };
    if (!meld.karten.some(istJoker)) return { ok: false, fehler: "In dieser Figur liegt kein Joker." };
    for (let i = 0; i < meld.karten.length; i++) {
      if (!istJoker(meld.karten[i])) continue;
      const ersetzt = meld.karten.slice();
      const joker = ersetzt[i];
      ersetzt[i] = ausHand.karte;
      const analyse = analysiereMeld(ersetzt, meld.art);
      if (!analyse) continue;
      entferneAusHand(state, spieler, kartenId);
      state.haende[spieler].push(joker);
      meld.karten = analyse.karten;
      meld.augen = analyse.augen;
      meld.wert = analyse.wert;
      meld.farbe = analyse.farbe;
      meld.start = analyse.start;
      meld.jokerAnzahl = analyse.jokerAnzahl;
      state.jokerPflicht.push(joker.id);
      return { ok: true, jokerId: joker.id, meldId: meld.id };
    }
    return { ok: false, fehler: "Die Karte passt nicht als Ersatz für den Joker." };
  }

  function abwerfen(state, spieler, kartenId) {
    const fehler = pruefeZug(state, spieler);
    if (fehler) return { ok: false, fehler };
    if (state.phase !== "handeln") return { ok: false, fehler: "Ziehe zuerst eine Karte." };
    const ausHand = karteAusHand(state, spieler, kartenId);
    if (!ausHand) return { ok: false, fehler: "Die Karte ist nicht auf deiner Hand." };
    const hand = state.haende[spieler];
    const offenerEntwurf = !state.ausgelegt[spieler] && state.entwurf.length > 0;
    if (state.vomAblagestapel) {
      const genommen = hand.find((k) => k.id === state.vomAblagestapel);
      const imEntwurf = offenerEntwurf &&
        state.entwurf.some((m) => m.karten.some((k) => k.id === state.vomAblagestapel));
      if (genommen || imEntwurf) {
        return { ok: false, fehler: "Die vom Ablagestapel genommene Karte muss zuerst ausgelegt oder angelegt werden." };
      }
    }
    if (state.jokerPflicht.some((id) => hand.some((k) => k.id === id))) {
      return { ok: false, fehler: "Der getauschte Joker muss im selben Zug ausgelegt oder angelegt werden." };
    }
    /* Die vorläufige Erstauslage ist noch nicht ausgelegt. Die 40-Augen-Regel
       gilt nur fürs Auslegen und darf das Abwerfen nicht blockieren: Wer den
       Entwurf nicht fortsetzt, wirft ab, und die Figuren kommen zurück auf die
       Hand. */
    if (offenerEntwurf) {
      for (const m of state.entwurf) {
        for (const k of m.karten) hand.push(k);
      }
      state.entwurf = [];
    }
    entferneAusHand(state, spieler, kartenId);
    state.ablage.push(ausHand.karte);
    state.entwurf = [];
    state.gezogen = null;
    state.vomAblagestapel = null;
    state.jokerPflicht = [];
    if (state.haende[spieler].length === 0) {
      beendeRunde(state, "hand-aus", spieler);
      return { ok: true, rundeBeendet: true, ergebnis: state.ergebnis };
    }
    state.zug = (spieler + 1) % state.spieler.length;
    starteZug(state);
    return { ok: true, rundeBeendet: state.phase !== "ziehen" && state.phase !== "handeln", ergebnis: state.ergebnis || undefined };
  }

  /* ----------------------------------------------------- Runde und Wertung */

  function beendeRunde(state, grund, sieger) {
    const n = state.spieler.length;
    const rest = state.haende.map((h) => kopiereKarten(h));
    const punkte = rest.map((h) => handWert(h));
    const rundenPunkte = [];
    let gewinn = 0;
    if (sieger >= 0) {
      gewinn = punktSumme(punkte) - punkte[sieger];
      for (let i = 0; i < n; i++) {
        rundenPunkte.push(i === sieger ? gewinn : -punkte[i]);
      }
      state.spieler[sieger].rundenSiege += 1;
    } else {
      for (let i = 0; i < n; i++) rundenPunkte.push(-punkte[i]);
    }
    for (let i = 0; i < n; i++) state.spieler[i].gesamt += rundenPunkte[i];
    const gesamt = state.spieler.map((p) => p.gesamt);
    const spielEnde = gesamt.some((p) => p >= state.ziel);
    let gesamtsieger = [];
    if (spielEnde) {
      let best = -Infinity;
      let bestSiege = -Infinity;
      for (const p of state.spieler) {
        if (p.gesamt > best || (p.gesamt === best && p.rundenSiege > bestSiege)) {
          best = p.gesamt; bestSiege = p.rundenSiege;
        }
      }
      gesamtsieger = state.spieler
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => p.gesamt === best && p.rundenSiege === bestSiege)
        .map(({ i }) => i);
    }
    state.startspieler = sieger >= 0 ? sieger : (state.startspieler + 1) % n;
    state.ergebnis = {
      grund, sieger, punkte, rundenPunkte, gewinn,
      gesamt: gesamt.slice(),
      rundenSiege: state.spieler.map((p) => p.rundenSiege),
      restKarten: rest,
      spielEnde, gesamtsieger, ziel: state.ziel,
      runde: state.runde
    };
    state.phase = spielEnde ? "ende" : "runde";
    return state.ergebnis;
  }

  function punktSumme(arr) { return arr.reduce((s, x) => s + x, 0); }

  /* ------------------------------------------------------------- Sicht */

  /* Öffentliche Sicht für einen Spieler. Gegnerische Hände und die Reihenfolge
     des Nachziehstapels werden nicht weitergegeben. Am Rundenende werden die
     Restkarten zur Abrechnung offen gezeigt. */
  function sicht(state, spieler) {
    const eigeneHand = state.haende[spieler] || [];
    const ergebnis = state.ergebnis ? {
      grund: state.ergebnis.grund,
      sieger: state.ergebnis.sieger,
      punkte: state.ergebnis.punkte.slice(),
      rundenPunkte: state.ergebnis.rundenPunkte.slice(),
      gewinn: state.ergebnis.gewinn,
      gesamt: state.ergebnis.gesamt.slice(),
      rundenSiege: state.ergebnis.rundenSiege.slice(),
      restKarten: state.ergebnis.restKarten.map(kopiereKarten),
      spielEnde: state.ergebnis.spielEnde,
      gesamtsieger: state.ergebnis.gesamtsieger.slice(),
      ziel: state.ergebnis.ziel,
      runde: state.ergebnis.runde
    } : null;
    return {
      sitz: spieler,
      spieler: state.spieler.map((p, i) => ({
        sitz: i, name: p.name, bot: p.bot, stufe: p.stufe,
        handAnzahl: state.haende[i] ? state.haende[i].length : 0,
        ausgelegt: !!state.ausgelegt[i],
        gesamt: p.gesamt, rundenSiege: p.rundenSiege
      })),
      ziel: state.ziel,
      runde: state.runde,
      phase: state.phase,
      zug: state.zug,
      startspieler: state.startspieler,
      hand: kopiereKarten(eigeneHand),
      ausgelegt: !!state.ausgelegt[spieler],
      entwurf: state.zug === spieler ? state.entwurf.map((m) => meldKopie(m)) : [],
      tisch: state.tisch.map((m) => meldKopie(m)),
      ablageOben: state.ablage.length ? kopiereKarte(state.ablage[state.ablage.length - 1]) : null,
      ablageAnzahl: state.ablage.length,
      stockAnzahl: state.stock.length,
      gezogen: state.zug === spieler && state.gezogen ? { quelle: state.gezogen.quelle, karteId: state.gezogen.karteId } : null,
      vomAblagestapel: state.zug === spieler ? state.vomAblagestapel : null,
      jokerPflicht: state.zug === spieler ? state.jokerPflicht.slice() : [],
      naechsterStart: state.startspieler,
      ergebnis,
      startAugen: START_AUGEN
    };
  }

  function meldKopie(m) {
    return {
      id: m.id, von: m.von, art: m.art, karten: kopiereKarten(m.karten),
      augen: m.augen, wert: m.wert, farbe: m.farbe, start: m.start,
      jokerAnzahl: m.jokerAnzahl, entwurf: !!m.entwurf
    };
  }

  function gesamtStand(state) {
    return state.spieler.map((p, i) => ({
      sitz: i, name: p.name, gesamt: p.gesamt, rundenSiege: p.rundenSiege
    }));
  }

  return {
    FARBEN, FARBE_KURZ, FARBE_TEXT, WERTE, WERT_TEXT, BOT_NAMEN,
    START_AUGEN, HANDKARTEN, MIN_SPIELER, MAX_SPIELER, ZIELE,
    istJoker, kopiereKarte, kopiereKarten, kartenWert, rangAugen,
    folgenSlotAugen, handWert, escapeHtml,
    neuesDeck, mischen, analysiereMeld, neuerMeld,
    neuesSpiel, starteRunde, naechsteRunde,
    ziehen, neueFigur, entwurfZurueck, anlegen, jokerTauschen, abwerfen,
    sicht, meldKopie, gesamtStand, beendeRunde
  };
});
