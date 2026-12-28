/* Cabo – Regelwerk. Verbindliche Fassung: Bezier Games, zweite Ausgabe 2019.
   Diese Datei ist die einzige Regelquelle für Anzeige, Bots und Tests.
   Die Hände sind feste Plätze 0..n; ein Platz kann leer werden (Satzablage),
   die übrigen Plätze bleiben stehen und rutschen nicht nach. Ein misslungener
   Satz fügt Karten hinzu, deshalb kann eine Reihe länger als vier werden.
   Wer welche Karte kennt, steht in g.wissen; offen sichtbare Karten in g.offen.

   Unterschiede zur ersten Ausgabe / deutschen Ausgabe (bewusst so):
   - 2 bis 4 Spieler statt 2 bis 5.
   - Karten vom Ablagestapel bleiben offen vor dem Spieler liegen.
   - Fehlgeschlagener Satz: Karten bleiben offen liegen, gezogene Karte kommt
     dazu; bei drei oder mehr gewählten Karten eine zusätzliche verdeckte Karte.
   - 10 Strafpunkte für ein verfehltes Cabo.
   - Alle erhalten ihre Kartensumme; nur der Cabo-Rufer bekommt 0 (bei
     kleinster Summe oder Gleichstand) bzw. Summe + 10.
   - Eine Runde endet auch, wenn der Nachziehstapel leer ist (kein Nachmischen).
   - Genau 100 -> 50 nur einmal je Spieler und Partie.
*/
const CaboRegeln = (() => {
  "use strict";
  const PLAETZE = 4, BLICK = 2, ZIEL = 100, STRAFE = 10, KAMIKAZE = 50, MAX_SPIELER = 4;

  // ---------------------------------------------------------------- Karten
  // 52 Karten: zwei Nullen, je vier Karten 1..12, zwei Dreizehner.
  const AKTIONEN = {
    7: { art: "peek", name: "PEEK", text: "Eigene Karte ansehen" },
    8: { art: "peek", name: "PEEK", text: "Eigene Karte ansehen" },
    9: { art: "spy", name: "SPY", text: "Gegnerkarte ansehen" },
    10: { art: "spy", name: "SPY", text: "Gegnerkarte ansehen" },
    11: { art: "swap", name: "SWAP", text: "Blind tauschen" },
    12: { art: "swap", name: "SWAP", text: "Blind tauschen" }
  };
  function aktionFuer(wert) {
    return Object.prototype.hasOwnProperty.call(AKTIONEN, wert) ? AKTIONEN[wert] : null;
  }
  function vollesDeck() {
    const a = [0, 0];
    for (let w = 1; w <= 12; w++) for (let i = 0; i < 4; i++) a.push(w);
    a.push(13, 13);
    return a;
  }
  function mischen(a, rnd) {
    const d = a.slice();
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = d[i]; d[i] = d[j]; d[j] = t;
    }
    return d;
  }
  function summe(hand) {
    let s = 0;
    for (const w of hand) if (w !== null) s += w;
    return s;
  }
  function anzahl(hand) {
    let n = 0;
    for (const w of hand) if (w !== null) n++;
    return n;
  }
  function hat(hand, wert) {
    let n = 0;
    for (const w of hand) if (w === wert) n++;
    return n;
  }
  const key = (sitz, pos) => sitz + ":" + pos;
  const fehler = (text) => ({ ok: false, fehler: text });
  const gut = (extra) => Object.assign({ ok: true }, extra || {});

  // Ein Platz ist gültig, solange die Reihe so lang ist. Reihen wachsen nur
  // durch einen misslungenen Satz.
  function platzDa(p, pos) {
    return Number.isInteger(pos) && pos >= 0 && pos < p.hand.length;
  }

  // Gemeinsame Vorbedingung aller Züge: richtige Phase, richtiger Sitz.
  function zugFehler(g, sitz) {
    if (g.phase !== "aktiv") return fehler("Gerade läuft kein Zug.");
    if (sitz !== g.zug) return fehler("Du bist nicht an der Reihe.");
    return null;
  }

  // ---------------------------------------------------------------- Wissen
  function merken(g, wer, ziel, pos, wert) {
    g.wissen[wer][key(ziel, pos)] = wert;
  }
  function vergessenAlle(g, ziel, pos) {
    for (let s = 0; s < g.spieler.length; s++) delete g.wissen[s][key(ziel, pos)];
    delete g.offen[key(ziel, pos)];
  }
  function zeigenAllen(g, ziel, pos, wert) {
    for (let s = 0; s < g.spieler.length; s++) g.wissen[s][key(ziel, pos)] = wert;
    g.offen[key(ziel, pos)] = true;
  }
  function bekannt(g, wer, ziel, pos) {
    const w = g.wissen[wer][key(ziel, pos)];
    return w === undefined ? null : w;
  }
  function offenKarte(g, ziel, pos) {
    return g.offen[key(ziel, pos)] === true;
  }

  // ---------------------------------------------------------------- Aufbau
  function neuesSpiel(o) {
    const opt = o || {};
    const namen = (opt.namen || ["Du", "Klappstuhl", "Denkpause", "Toastbrot"]).slice(0, MAX_SPIELER);
    const bots = opt.bots || namen.map((_, i) => i > 0);
    const rnd = opt.rnd || Math.random;
    const g = {
      rnd, runde: 0, phase: "anschauen", spieler: [], deck: [], ablage: [],
      zug: 0, start: 0, caboVon: -1, rest: 0, gezogen: null, zuege: 0,
      wissen: [], offen: {}, rundenPunkte: [], rundenSieger: [], rundenGrund: "",
      sieger: "", note: ""
    };
    namen.forEach((name, i) => {
      g.spieler.push({
        name, bot: !!bots[i],
        stufe: (opt.stufen && opt.stufen[i]) || opt.stufe || "mittel",
        hand: [null, null, null, null], punkte: 0, ruecksetzer: false,
        anschauen: 0, caboRufe: 0
      });
      g.wissen.push({});
    });
    neueRunde(g, Math.floor(rnd() * g.spieler.length));
    return g;
  }

  function neueRunde(g, start) {
    const n = g.spieler.length;
    g.deck = mischen(vollesDeck(), g.rnd);
    g.ablage = [];
    g.runde++;
    g.phase = "anschauen";
    g.caboVon = -1;
    g.rest = 0;
    g.gezogen = null;
    g.zuege = 0;
    g.offen = {};
    g.rundenPunkte = [];
    g.rundenSieger = [];
    g.rundenGrund = "";
    g.sieger = "";
    g.wissen = g.spieler.map(() => ({}));
    for (const p of g.spieler) {
      p.hand = [g.deck.pop(), g.deck.pop(), g.deck.pop(), g.deck.pop()];
      p.anschauen = 0;
    }
    g.ablage.push(g.deck.pop());
    g.start = ((start % n) + n) % n;
    g.zug = g.start;
    g.note = "Runde " + g.runde + ". Start: " + g.spieler[g.start].name + ".";
  }

  // Testhilfe: ein Stand mit vorgegebenen Händen und bekanntem Nachziehstapel.
  function testZustand(o) {
    const haende = o.haende;
    const g = {
      rnd: o.rnd || Math.random, runde: o.runde || 1, phase: o.phase || "aktiv",
      spieler: [], deck: (o.deck || []).slice(), ablage: (o.ablage || []).slice(),
      zug: o.zug || 0, start: o.start || 0, caboVon: o.caboVon === undefined ? -1 : o.caboVon,
      rest: o.rest || 0, gezogen: o.gezogen === undefined ? null : o.gezogen,
      wissen: [], offen: Object.assign({}, o.offen || {}),
      rundenPunkte: o.rundenPunkte || [], rundenSieger: o.rundenSieger || [],
      rundenGrund: o.rundenGrund || "", sieger: o.sieger || "", note: o.note || ""
    };
    haende.forEach((h, i) => {
      g.spieler.push({
        name: (o.namen && o.namen[i]) || ("S" + (i + 1)),
        bot: !!(o.bots && o.bots[i]), stufe: "mittel", hand: h.slice(),
        punkte: (o.punkte && o.punkte[i]) || 0,
        ruecksetzer: !!(o.ruecksetzer && o.ruecksetzer[i]),
        anschauen: 2, caboRufe: 0
      });
      g.wissen.push({});
    });
    (o.wissen || []).forEach((m, i) => { if (m) Object.assign(g.wissen[i], m); });
    return g;
  }

  // ---------------------------------------------------------------- Blick
  function anschauen(g, sitz, pos) {
    if (g.phase !== "anschauen") return fehler("Gerade wird nicht angeschaut.");
    const p = g.spieler[sitz];
    if (!p) return fehler("Unbekannter Spieler.");
    if (p.anschauen >= BLICK) return fehler("Du hast schon zwei Karten gesehen.");
    if (!platzDa(p, pos)) return fehler("Diese Karte gibt es nicht.");
    if (p.hand[pos] === null) return fehler("Dieser Platz ist leer.");
    if (bekannt(g, sitz, sitz, pos) !== null) return fehler("Diese Karte kennst du schon – nimm eine andere.");
    p.anschauen++;
    merken(g, sitz, sitz, pos, p.hand[pos]);
    if (g.spieler.every(x => x.anschauen >= BLICK)) {
      g.phase = "aktiv";
      g.zug = g.start;
      g.note = "Los geht's. Start: " + g.spieler[g.zug].name + ".";
    }
    return gut({ zeigen: { art: "start", pos, wert: p.hand[pos] } });
  }

  // ---------------------------------------------------------------- Nachziehen
  function ziehen(g, sitz) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (g.gezogen) return fehler("Du hast schon eine Karte gezogen.");
    if (g.deck.length === 0) return fehler("Der Nachziehstapel ist leer – die Runde endet.");
    const wert = g.deck.pop();
    g.gezogen = { wert, quelle: "stapel" };
    const p = g.spieler[sitz];
    g.note = (p.bot ? p.name + ": " : "") + "Karte vom Stapel gezogen.";
    return gut();
  }

  function vonAblage(g, sitz) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (g.gezogen) return fehler("Du hast schon eine Karte gezogen.");
    if (!g.ablage.length) return fehler("Der Ablagestapel ist leer.");
    const wert = g.ablage.pop();
    g.gezogen = { wert, quelle: "ablage" };
    g.note = (g.spieler[sitz].bot ? g.spieler[sitz].name + ": " : "") + "Die " + wert + " von der Ablage genommen.";
    return gut();
  }

  // Nur vor der Wahl eines Platzes: die Ablagekarte zurücklegen.
  function zurueck(g, sitz) {
    if (!g.gezogen) return fehler("Es liegt keine Karte bereit.");
    if (sitz !== g.zug) return fehler("Du bist nicht an der Reihe.");
    if (g.gezogen.quelle !== "ablage") return fehler("Eine gezogene Karte bleibt.");
    g.ablage.push(g.gezogen.wert);
    g.gezogen = null;
    g.note = "Karte zurückgelegt.";
    return gut();
  }

  // ---------------------------------------------------------------- Austausch
  function tauschen(g, sitz, pos) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (!g.gezogen) return fehler("Zieh zuerst eine Karte.");
    const p = g.spieler[sitz];
    if (!platzDa(p, pos) || p.hand[pos] === null) return fehler("Wähle eine deiner Karten.");
    const alt = p.hand[pos];
    const neu = g.gezogen.wert;
    const quelle = g.gezogen.quelle;
    p.hand[pos] = neu;
    g.ablage.push(alt);
    vergessenAlle(g, sitz, pos);
    // Karten vom Ablagestapel bleiben offen; vom Nachziehstapel nur für den
    // Spieler selbst sichtbar.
    if (quelle === "ablage") zeigenAllen(g, sitz, pos, neu);
    else merken(g, sitz, sitz, pos, neu);
    const prefix = p.bot ? p.name + ": " : "";
    // Keine verdeckte Karte aus dem Stapel im öffentlichen Protokoll nennen.
    g.note = quelle === "ablage"
      ? prefix + "Die " + neu + " offen auf Platz " + (pos + 1) + " gelegt; die " + alt + " kommt auf die Ablage."
      : prefix + "Karte auf Platz " + (pos + 1) + " gelegt; die " + alt + " kommt auf die Ablage.";
    g.gezogen = null;
    zugWeiter(g);
    return gut();
  }

  function abwerfen(g, sitz) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (!g.gezogen) return fehler("Du hast keine Karte.");
    if (g.gezogen.quelle === "ablage") return fehler("Die Karte von der Ablage muss getauscht werden.");
    g.ablage.push(g.gezogen.wert);
    g.note = (g.spieler[sitz].bot ? g.spieler[sitz].name + ": " : "") + "Die " + g.gezogen.wert + " abgeworfen.";
    g.gezogen = null;
    zugWeiter(g);
    return gut();
  }

  // ---------------------------------------------------------------- Satz
  function satz(g, sitz, plaetze) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (!g.gezogen) return fehler("Zieh zuerst eine Karte.");
    if (!Array.isArray(plaetze)) return fehler("Wähle deine Karten.");
    const p = g.spieler[sitz];
    // Doppelte fallen weg, unbekannte Plätze auch; leere Plätze sind ein eigener Fehler.
    const pos = [...new Set(plaetze.map(Number))].filter(x => platzDa(p, x)).sort((a, b) => a - b);
    if (pos.length < 2) return fehler("Wähle zwei oder mehr Karten.");
    if (pos.some(x => p.hand[x] === null)) return fehler("Diese Karten hast du nicht.");
    const werte = pos.map(x => p.hand[x]);
    const neu = g.gezogen.wert;
    const quelle = g.gezogen.quelle;
    const prefix = p.bot ? p.name + ": " : "";

    if (!werte.every(w => w === werte[0])) {
      /* Misserfolg (2. Ausgabe): Die aufgedeckten Karten kommen offen an ihren
         Platz zurück. Die gezogene Karte kommt ans Ende der Reihe (von der
         Ablage offen, vom Stapel verdeckt und nur dem Spieler bekannt). Bei
         drei oder mehr gewählten Karten kommt eine zusätzliche verdeckte Karte
         vom Nachziehstapel dazu, ohne dass sie jemand ansieht. */
      const gezeigt = pos.map(x => ({ pos: x, wert: p.hand[x] }));
      for (const z of gezeigt) zeigenAllen(g, sitz, z.pos, z.wert);
      p.hand.push(neu);
      const neupos = p.hand.length - 1;
      if (quelle === "ablage") zeigenAllen(g, sitz, neupos, neu);
      else merken(g, sitz, sitz, neupos, neu);
      let extra = false;
      if (pos.length >= 3 && g.deck.length > 0) {
        p.hand.push(g.deck.pop());     // verdeckt und ungesehen
        extra = true;
      }
      g.note = prefix + "Kein Satz: " + werte.join(", ") + ". Die Karten bleiben offen liegen; die gezogene Karte kommt ans Ende der Reihe"
        + (quelle === "ablage" ? " (offen)" : "")
        + (extra ? ", dazu eine verdeckte Karte vom Stapel." : ".");
      g.gezogen = null;
      zugWeiter(g);
      return gut({ zeigen: { art: "satzFalsch", karten: gezeigt, neu, extra, quelle }, falsch: true });
    }

    /* Erfolg: die gewählten Karten auf die Ablage, die gezogene Karte auf den
       ersten Platz, die übrigen Plätze werden leer. Die neue Karte liegt bei
       einer Karte vom Ablagestapel offen, sonst verdeckt. */
    for (const x of pos) {
      g.ablage.push(p.hand[x]);
      vergessenAlle(g, sitz, x);
      p.hand[x] = null;
    }
    p.hand[pos[0]] = neu;
    if (quelle === "ablage") zeigenAllen(g, sitz, pos[0], neu);
    else merken(g, sitz, sitz, pos[0], neu);
    g.note = prefix + pos.length + " gleiche Karten mit Wert " + werte[0] + " abgelegt. "
      + (quelle === "ablage" ? "Die " + neu + " liegt offen auf Platz " + (pos[0] + 1) + "."
        : "Die neue Karte liegt verdeckt auf Platz " + (pos[0] + 1) + ".");
    g.gezogen = null;
    zugWeiter(g);
    return gut();
  }

  // ---------------------------------------------------------------- Aktionen
  function aktion(g, sitz, art, ziel, pos, pos2) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (!g.gezogen) return fehler("Dafür musst du zuerst eine Karte ziehen.");
    if (g.gezogen.quelle !== "stapel") return fehler("Vom Ablagestapel genommene Karten haben keine Aktion.");
    const wert = g.gezogen.wert;
    const p = g.spieler[sitz];
    const möglich = (art === "peek" && (wert === 7 || wert === 8)) ||
      (art === "spy" && (wert === 9 || wert === 10)) ||
      (art === "swap" && (wert === 11 || wert === 12));
    if (!möglich) return fehler("Diese Karte hat keine solche Aktion.");
    let zeigen = null;
    if (art === "peek") {
      if (!platzDa(p, pos) || p.hand[pos] === null) return fehler("Wähle eine deiner Karten.");
      if (offenKarte(g, sitz, pos)) return fehler("Diese Karte liegt offen – Peek gilt nur für verdeckte Karten.");
      merken(g, sitz, sitz, pos, p.hand[pos]);
      zeigen = { art, pos, wert: p.hand[pos] };
      g.note = (p.bot ? p.name + ": " : "") + "Peek: Platz " + (pos + 1) + " angesehen.";
    } else if (art === "spy") {
      if (!Number.isInteger(ziel) || ziel < 0 || ziel >= g.spieler.length || ziel === sitz) return fehler("Wähle einen Mitspieler.");
      const z = g.spieler[ziel];
      if (!platzDa(z, pos) || z.hand[pos] === null) return fehler("Diese Karte gibt es nicht.");
      if (offenKarte(g, ziel, pos)) return fehler("Diese Karte liegt offen – Spy gilt nur für verdeckte Karten.");
      merken(g, sitz, ziel, pos, z.hand[pos]);
      zeigen = { art, ziel, pos, wert: z.hand[pos] };
      g.note = (p.bot ? p.name + ": " : "") + "Spy bei " + z.name + ": Platz " + (pos + 1) + " angesehen.";
    } else {
      if (!Number.isInteger(ziel) || ziel < 0 || ziel >= g.spieler.length || ziel === sitz) return fehler("Wähle einen Mitspieler.");
      const z = g.spieler[ziel];
      if (!platzDa(p, pos) || p.hand[pos] === null) return fehler("Wähle zuerst deine Karte.");
      if (!platzDa(z, pos2) || z.hand[pos2] === null) return fehler("Wähle danach eine gegnerische Karte.");
      // Bekanntes Wissen wandert mit; die Karten werden nicht aufgedeckt.
      // Die Ausrichtung (offen/verdeckt) bleibt bei der jeweiligen Karte.
      const ichKenneMeine = bekannt(g, sitz, sitz, pos);
      const ichKenneSeine = bekannt(g, sitz, ziel, pos2);
      const erKenntMeine = bekannt(g, ziel, sitz, pos);
      const erKenntSeine = bekannt(g, ziel, ziel, pos2);
      const offenMeine = offenKarte(g, sitz, pos);
      const offenSeine = offenKarte(g, ziel, pos2);
      const a = p.hand[pos], b = z.hand[pos2];
      p.hand[pos] = b;
      z.hand[pos2] = a;
      vergessenAlle(g, sitz, pos);
      vergessenAlle(g, ziel, pos2);
      // Eigener Platz (jetzt Karte b):
      if (offenSeine) zeigenAllen(g, sitz, pos, b);
      else {
        if (ichKenneSeine !== null) merken(g, sitz, sitz, pos, ichKenneSeine);
        if (erKenntSeine !== null) merken(g, ziel, sitz, pos, erKenntSeine);
      }
      // Gegnerischer Platz (jetzt Karte a):
      if (offenMeine) zeigenAllen(g, ziel, pos2, a);
      else {
        if (erKenntMeine !== null) merken(g, ziel, ziel, pos2, erKenntMeine);
        if (ichKenneMeine !== null) merken(g, sitz, ziel, pos2, ichKenneMeine);
      }
      g.note = (p.bot ? p.name + ": " : "") + "Blinder Tausch mit " + z.name + " (nichts wird aufgedeckt).";
    }
    g.ablage.push(wert);
    g.gezogen = null;
    zugWeiter(g);
    return gut(zeigen ? { zeigen } : {});
  }

  // ---------------------------------------------------------------- Cabo
  function cabo(g, sitz) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (g.caboVon >= 0) return fehler("Cabo wurde in dieser Runde schon gerufen.");
    if (g.gezogen) return fehler("Cabo ruft man, bevor man eine Karte zieht.");
    g.caboVon = sitz;
    g.spieler[sitz].caboRufe++;
    g.rest = g.spieler.length;
    g.note = (g.spieler[sitz].bot ? g.spieler[sitz].name + ": " : "") + "CABO! Alle anderen sind noch einmal dran.";
    zugWeiter(g);
    return gut();
  }

  // ---------------------------------------------------------------- Runde
  function zugWeiter(g) {
    g.zuege++;
    if (g.caboVon >= 0) {
      g.rest--;
      if (g.rest <= 0) { werten(g, "cabo"); return; }
    }
    // Zweite Ausgabe: Ist der Nachziehstapel leer, endet die Runde sofort.
    if (g.deck.length === 0) { werten(g, "stapel"); return; }
    g.zug = (g.zug + 1) % g.spieler.length;
  }

  function werten(g, grund) {
    const n = g.spieler.length;
    const summen = g.spieler.map(p => summe(p.hand));
    const rundeGrund = grund || (g.caboVon >= 0 ? "cabo" : (g.deck.length === 0 ? "stapel" : "wertung"));
    g.rundenGrund = rundeGrund;
    let kam = -1;
    // Kamikaze nur mit genau zwei 12ern, beiden 13ern und keinen weiteren Karten.
    g.spieler.forEach((p, i) => {
      if (anzahl(p.hand) === 4 && hat(p.hand, 12) === 2 && hat(p.hand, 13) === 2) kam = i;
    });
    const rp = new Array(n).fill(0);
    if (kam >= 0) {
      rp.fill(KAMIKAZE);
      rp[kam] = 0;
      g.note = "Kamikaze! Genau zwei 12er und beide 13er: 0 Punkte für " + g.spieler[kam].name + ", 50 für alle anderen.";
    } else if (g.caboVon >= 0) {
      // Zweite Ausgabe: Zuerst erhält jeder seine Kartensumme.
      for (let i = 0; i < n; i++) rp[i] = summen[i];
      const min = Math.min.apply(null, summen);
      const rufer = g.caboVon;
      if (summen[rufer] === min) {
        rp[rufer] = 0;
        g.note = "Cabo erfolgreich: " + g.spieler[rufer].name + " hat die kleinste Summe (" + min + ") und bekommt 0 Punkte. Alle anderen erhalten ihre Kartensumme.";
      } else {
        rp[rufer] = summen[rufer] + STRAFE;
        g.note = "Cabo daneben: " + g.spieler[rufer].name + " erhält " + summen[rufer] + " + " + STRAFE + " Strafpunkte. Alle anderen erhalten ihre Kartensumme.";
      }
    } else {
      // Ohne Cabo (Runde durch leeren Nachziehstapel beendet): jeder seine Summe.
      for (let i = 0; i < n; i++) rp[i] = summen[i];
      g.note = (rundeGrund === "stapel" ? "Nachziehstapel leer – die Runde endet. " : "Runde gewertet. ")
        + "Niemand hat Cabo gerufen; jeder erhält die Summe seiner Karten.";
    }
    g.rundenPunkte = rp;
    const minR = Math.min.apply(null, rp);
    g.rundenSieger = [];
    g.spieler.forEach((_, i) => { if (rp[i] === minR) g.rundenSieger.push(i); });

    g.spieler.forEach((p, i) => {
      p.punkte += rp[i];
      // Genau 100 wird zu 50 – in der zweiten Ausgabe nur einmal je Spieler.
      if (p.punkte === 100 && !p.ruecksetzer) {
        p.ruecksetzer = true;
        p.punkte = 50;
        g.note += " " + p.name + " hat genau 100 und steht jetzt bei 50 (einmalig).";
      }
    });
    g.phase = "wertung";
    const ende = g.spieler.some(p => p.punkte > ZIEL);
    if (ende) {
      const min = Math.min.apply(null, g.spieler.map(p => p.punkte));
      let kandidaten = [];
      g.spieler.forEach((p, i) => { if (p.punkte === min) kandidaten.push(i); });
      // Gleichstand beim Spielende: die niedrigere Punktzahl der letzten Runde entscheidet.
      if (kandidaten.length > 1) {
        const rmin = Math.min.apply(null, kandidaten.map(i => g.rundenPunkte[i] || 0));
        kandidaten = kandidaten.filter(i => (g.rundenPunkte[i] || 0) === rmin);
      }
      g.sieger = kandidaten.map(i => g.spieler[i].name).join(" und ");
      g.phase = "ende";
      g.note += " Partie beendet: " + g.sieger + (kandidaten.length > 1 ? " gewinnen" : " gewinnt")
        + " mit " + min + " Punkten.";
    }
    return rp;
  }

  function weiter(g) {
    if (g.phase !== "wertung") return fehler("Die Runde ist noch nicht gewertet.");
    const n = g.spieler.length;
    const vorherStart = g.start;
    const min = Math.min.apply(null, g.rundenPunkte);
    const k = [];
    g.rundenPunkte.forEach((p, i) => { if (p === min) k.push(i); });
    let start = k.length ? k[0] : vorherStart;
    if (k.length > 1) {
      // Zweite Ausgabe: Bei Gleichstand beginnt der dem bisherigen Startspieler
      // am nächsten sitzende Spieler (im Uhrzeigersinn, Abstand 0 = er selbst).
      let besterAbstand = Infinity;
      for (const i of k) {
        const abstand = (i - vorherStart + n) % n;
        if (abstand < besterAbstand) { besterAbstand = abstand; start = i; }
      }
    }
    neueRunde(g, start);
    g.note = "Runde " + g.runde + ": " + g.spieler[start].name + " beginnt.";
    return gut();
  }

  // ---------------------------------------------------------------- Sicht
  function sicht(g, sitz) {
    const offen = g.phase === "wertung" || g.phase === "ende";
    const spieler = g.spieler.map((p, i) => {
      const karten = [];
      for (let pos = 0; pos < p.hand.length; pos++) {
        const leer = p.hand[pos] === null;
        const istOffen = !leer && (offen || offenKarte(g, i, pos));
        karten.push({
          pos, leer,
          offen: istOffen,
          wert: leer ? null : (istOffen ? p.hand[pos] : bekannt(g, sitz, i, pos))
        });
      }
      return {
        sitz: i, name: p.name, bot: p.bot, punkte: p.punkte, anzahl: anzahl(p.hand),
        zug: i === g.zug, caboRufe: p.caboRufe, karten
      };
    });
    const ich = spieler[sitz];
    return {
      sitz, runde: g.runde, zuege: g.zuege, phase: g.phase, zug: g.zug, start: g.start, meinZug: g.zug === sitz,
      caboVon: g.caboVon, rest: g.rest, note: g.note, sieger: g.sieger,
      rundenGrund: g.rundenGrund || "",
      stapel: g.deck.length, ablageOben: g.ablage.length ? g.ablage[g.ablage.length - 1] : null,
      ablageAnzahl: g.ablage.length,
      gezogen: g.gezogen && g.zug === sitz ? { wert: g.gezogen.wert, quelle: g.gezogen.quelle } : (g.gezogen ? { quelle: g.gezogen.quelle } : null),
      hand: ich.karten, spieler, rundenPunkte: g.rundenPunkte.slice(), rundenSieger: g.rundenSieger.slice(),
      darfCabo: g.phase === "aktiv" && g.zug === sitz && !g.gezogen && g.caboVon < 0,
      mussTauschen: !!(g.gezogen && g.gezogen.quelle === "ablage" && g.zug === sitz)
    };
  }

  return {
    PLAETZE, BLICK, ZIEL, STRAFE, KAMIKAZE, MAX_SPIELER, AKTIONEN, aktionFuer,
    vollesDeck, mischen, summe, anzahl, hat, key, platzDa,
    neuesSpiel, testZustand, neueRunde, anschauen, ziehen, vonAblage, zurueck,
    tauschen, abwerfen, satz, aktion, cabo, weiter, sicht, werten
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CaboRegeln;
if (typeof window !== "undefined") window.CaboRegeln = CaboRegeln;
