/* Cabo – Regelwerk. Verbindliche Fassung: Bezier Games, zweite Ausgabe 2019.
   Diese Datei ist die einzige Regelquelle für Anzeige, Bots und Tests.
   Die Hände sind feste Plätze 0..n; ein Platz kann leer werden (Satzablage),
   die übrigen Plätze bleiben stehen und rutschen nicht nach. Ein misslungener
   Satz fügt Karten hinzu, deshalb kann eine Reihe länger als vier werden.
   Wer welche Karte kennt, steht in g.wissen; offen sichtbare Karten in g.offen. */
const CaboRegeln = (() => {
  "use strict";
  const PLAETZE = 4, BLICK = 2, ZIEL = 100, STRAFE = 10, KAMIKAZE = 50, MAX_SPIELER = 4;

  // ---------------------------------------------------------------- Karten
  // 52 Karten: zwei Nullen, je vier Karten 1..12, zwei Dreizehner.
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
    const namen = (opt.namen || ["Du", "Bot 1", "Bot 2"]).slice(0, MAX_SPIELER);
    const bots = opt.bots || namen.map((_, i) => i > 0);
    const rnd = opt.rnd || Math.random;
    const g = {
      rnd, runde: 0, phase: "anschauen", spieler: [], deck: [], ablage: [],
      zug: 0, start: 0, caboVon: -1, rest: 0, gezogen: null, zuege: 0,
      wissen: [], offen: {}, rundenPunkte: [], rundenSieger: [], sieger: "", note: ""
    };
    namen.forEach((name, i) => {
      g.spieler.push({
        name, bot: !!bots[i], stufe: opt.stufe || "mittel", hand: [null, null, null, null],
        punkte: 0, ruecksetzer: false, anschauen: 0, caboRufe: 0
      });
      g.wissen.push({});
    });
    neueRunde(g, Math.floor(rnd() * g.spieler.length));
    return g;
  }

  function neueRunde(g, start) {
    const n = g.spieler.length;
    const deck = mischen(vollesDeck(), g.rnd);
    g.deck = deck;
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
    g.sieger = "";
    g.wissen = g.spieler.map(() => ({}));
    for (const p of g.spieler) {
      p.hand = [g.deck.pop(), g.deck.pop(), g.deck.pop(), g.deck.pop()];
      p.anschauen = 0;
    }
    g.ablage.push(g.deck.pop());
    g.start = start % n;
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
      sieger: o.sieger || "", note: o.note || ""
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
  function nachfuellen(g) {
    if (g.deck.length > 0) return true;
    if (g.ablage.length <= 1) return false;
    const oben = g.ablage.pop();
    g.deck = mischen(g.ablage, g.rnd);
    g.ablage = [oben];
    g.note = "Nachziehstapel neu gemischt.";
    return g.deck.length > 0;
  }

  function ziehen(g, sitz) {
    const e = zugFehler(g, sitz);
    if (e) return e;
    if (g.gezogen) return fehler("Du hast schon eine Karte gezogen.");
    if (!nachfuellen(g)) return fehler("Es ist keine Karte mehr da.");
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
    const vonAblageStapel = g.gezogen.quelle === "ablage";
    p.hand[pos] = neu;
    g.ablage.push(alt);
    vergessenAlle(g, sitz, pos);
    // Die vom Ablagestapel genommene Karte bleibt offen liegen; eine vom
    // Nachziehstapel gezogene Karte kennt nur der Spieler selbst.
    if (vonAblageStapel) zeigenAllen(g, sitz, pos, neu);
    else merken(g, sitz, sitz, pos, neu);
    g.note = (p.bot ? p.name + ": " : "") + "Die " + neu + " auf Platz " + (pos + 1) + " gelegt, die " + alt + " kommt auf die Ablage.";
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
    const prefix = p.bot ? p.name + ": " : "";

    if (!werte.every(w => w === werte[0])) {
      /* Misserfolg: die gezeigten Karten bleiben offen liegen, die gezogene Karte
         kommt offen in die eigene Reihe, ab drei Karten zusätzlich eine verdeckte. */
      const gezeigt = pos.map(x => ({ pos: x, wert: p.hand[x] }));
      for (const z of gezeigt) zeigenAllen(g, sitz, z.pos, z.wert);
      p.hand.push(neu);
      merken(g, sitz, sitz, p.hand.length - 1, neu);
      const extra = pos.length >= 3 && nachfuellen(g);
      if (extra) p.hand.push(g.deck.pop());     // verdeckt und ungesehen
      g.note = prefix + "Kein Satz: " + werte.join(", ") + ". Die " + neu + " kommt dazu"
        + (extra ? ", außerdem eine verdeckte Karte." : ".");
      g.gezogen = null;
      zugWeiter(g);
      return gut({ zeigen: { art: "satzFalsch", karten: gezeigt, neu, extra }, falsch: true });
    }

    /* Erfolg: die gewählten Karten auf die Ablage, die gezogene Karte auf den
       ersten Platz, die übrigen Plätze werden leer. */
    for (const x of pos) {
      g.ablage.push(p.hand[x]);
      vergessenAlle(g, sitz, x);
      p.hand[x] = null;
    }
    p.hand[pos[0]] = neu;
    merken(g, sitz, sitz, pos[0], neu);
    g.note = prefix + pos.length + " gleiche " + werte[0] + "er abgelegt, die " + neu + " liegt jetzt auf Platz " + (pos[0] + 1) + ".";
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
    const moeglich = (art === "peek" && (wert === 7 || wert === 8)) ||
      (art === "spy" && (wert === 9 || wert === 10)) ||
      (art === "swap" && (wert === 11 || wert === 12));
    if (!moeglich) return fehler("Diese Karte hat keine solche Aktion.");
    let zeigen = null;
    if (art === "peek") {
      if (!platzDa(p, pos) || p.hand[pos] === null) return fehler("Wähle eine deiner Karten.");
      merken(g, sitz, sitz, pos, p.hand[pos]);
      zeigen = { art, pos, wert: p.hand[pos] };
      g.note = (p.bot ? p.name + ": " : "") + "Peek: Platz " + (pos + 1) + " angesehen.";
    } else if (art === "spy") {
      if (!Number.isInteger(ziel) || ziel < 0 || ziel >= g.spieler.length || ziel === sitz) return fehler("Wähle einen Mitspieler.");
      const z = g.spieler[ziel];
      if (!platzDa(z, pos) || z.hand[pos] === null) return fehler("Diese Karte gibt es nicht.");
      merken(g, sitz, ziel, pos, z.hand[pos]);
      zeigen = { art, ziel, pos, wert: z.hand[pos] };
      g.note = (p.bot ? p.name + ": " : "") + "Spy bei " + z.name + ": Platz " + (pos + 1) + " angesehen.";
    } else {
      if (!Number.isInteger(ziel) || ziel < 0 || ziel >= g.spieler.length || ziel === sitz) return fehler("Wähle einen Mitspieler.");
      const z = g.spieler[ziel];
      if (!platzDa(p, pos) || p.hand[pos] === null) return fehler("Wähle zuerst deine Karte.");
      if (!platzDa(z, pos2) || z.hand[pos2] === null) return fehler("Wähle danach eine gegnerische Karte.");
      // Bekanntes Wissen wandert mit, aber nichts wird aufgedeckt.
      const ichKenneMeine = bekannt(g, sitz, sitz, pos);
      const ichKenneSeine = bekannt(g, sitz, ziel, pos2);
      const erKenntMeine = bekannt(g, ziel, sitz, pos);
      const erKenntSeine = bekannt(g, ziel, ziel, pos2);
      const offenMeine = offenKarte(g, sitz, pos) ? p.hand[pos] : null;
      const offenSeine = offenKarte(g, ziel, pos2) ? z.hand[pos2] : null;
      const a = p.hand[pos], b = z.hand[pos2];
      p.hand[pos] = b; z.hand[pos2] = a;
      vergessenAlle(g, sitz, pos);
      vergessenAlle(g, ziel, pos2);
      // Vier unabhaengige Wissensfaelle: Jeder behaelt nur, was er selbst kannte.
      if (ichKenneSeine !== null) merken(g, sitz, sitz, pos, ichKenneSeine);
      if (erKenntMeine !== null) merken(g, ziel, ziel, pos2, erKenntMeine);
      if (ichKenneMeine !== null) merken(g, sitz, ziel, pos2, ichKenneMeine);
      if (erKenntSeine !== null) merken(g, ziel, sitz, pos, erKenntSeine);
      // Offen liegende Karten bleiben offen – jetzt an ihrem neuen Platz.
      if (offenMeine !== null) zeigenAllen(g, ziel, pos2, offenMeine);
      if (offenSeine !== null) zeigenAllen(g, sitz, pos, offenSeine);
      g.note = (p.bot ? p.name + ": " : "") + "Blinder Tausch mit " + z.name + ".";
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
      if (g.rest <= 0) { werten(g); return; }
    }
    g.zug = (g.zug + 1) % g.spieler.length;
  }

  function werten(g) {
    const n = g.spieler.length;
    const summen = g.spieler.map(p => summe(p.hand));
    let kam = -1;
    g.spieler.forEach((p, i) => { if (hat(p.hand, 12) === 2 && hat(p.hand, 13) === 2) kam = i; });
    const rp = new Array(n).fill(0);
    let sieger = [];
    if (kam >= 0) {
      rp.fill(KAMIKAZE);
      rp[kam] = 0;
      sieger = [kam];
      g.note = "Kamikaze! Zwei 12er und beide 13er: 0 Punkte, alle anderen 50.";
    } else {
      const min = Math.min.apply(null, summen);
      // Jeder bekommt zuerst seine Summe.
      for (let i = 0; i < n; i++) rp[i] = summen[i];
      if (g.caboVon >= 0 && summen[g.caboVon] === min) {
        // Erfolgreiches Cabo: nur der Rufer 0, alle anderen ihre Summe.
        rp[g.caboVon] = 0;
        sieger = [g.caboVon];
        g.note = "Cabo erfolgreich. Runde gewertet, kleinste Summe: " + min + ".";
      } else {
        for (let i = 0; i < n; i++) if (summen[i] === min) { rp[i] = 0; sieger.push(i); }
        if (g.caboVon >= 0) {
          rp[g.caboVon] = summen[g.caboVon] + STRAFE;
          g.note = "Cabo daneben: " + summen[g.caboVon] + " + " + STRAFE + " Strafpunkte.";
        } else {
          g.note = "Runde gewertet. Kleinste Summe: " + min + ".";
        }
      }
    }
    g.rundenPunkte = rp;
    g.rundenSieger = sieger;
    g.spieler.forEach((p, i) => {
      p.punkte += rp[i];
      // Genau 100 wird zu 50 – in der zweiten Ausgabe nur einmal je Spieler.
      if (p.punkte === 100 && !p.ruecksetzer) {
        p.ruecksetzer = true;
        p.punkte = 50;
        g.note += " " + p.name + " hat genau 100 und steht jetzt bei 50.";
      }
    });
    g.phase = "wertung";
    const ende = g.spieler.some(p => p.punkte > ZIEL);
    if (ende) {
      const min = Math.min.apply(null, g.spieler.map(p => p.punkte));
      let kandidaten = [];
      g.spieler.forEach((p, i) => { if (p.punkte === min) kandidaten.push(i); });
      // Gleichstand: die niedrigere Punktzahl der letzten Runde entscheidet.
      if (kandidaten.length > 1) {
        const rmin = Math.min.apply(null, kandidaten.map(i => g.rundenPunkte[i] || 0));
        kandidaten = kandidaten.filter(i => (g.rundenPunkte[i] || 0) === rmin);
      }
      g.sieger = kandidaten.map(i => g.spieler[i].name).join(" und ");
      g.phase = "ende";
      g.note = "Partie beendet. Kleinste Summe: " + min + " Punkte.";
    }
    return rp;
  }

  function weiter(g) {
    if (g.phase !== "wertung") return fehler("Die Runde ist noch nicht gewertet.");
    const kandidaten = g.rundenSieger.length ? g.rundenSieger : [0];
    const min = Math.min(...kandidaten.map(i => g.spieler[i].punkte));
    const k = kandidaten.filter(i => g.spieler[i].punkte === min);
    const start = k.length === 1 ? k[0] : k[Math.floor(g.rnd() * k.length)];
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
      stapel: g.deck.length, ablageOben: g.ablage.length ? g.ablage[g.ablage.length - 1] : null,
      ablageAnzahl: g.ablage.length,
      gezogen: g.gezogen && g.zug === sitz ? { wert: g.gezogen.wert, quelle: g.gezogen.quelle } : (g.gezogen ? { quelle: g.gezogen.quelle } : null),
      hand: ich.karten, spieler, rundenPunkte: g.rundenPunkte.slice(), rundenSieger: g.rundenSieger.slice(),
      darfCabo: g.phase === "aktiv" && g.zug === sitz && !g.gezogen && g.caboVon < 0,
      mussTauschen: !!(g.gezogen && g.gezogen.quelle === "ablage" && g.zug === sitz)
    };
  }

  return {
    PLAETZE, BLICK, ZIEL, STRAFE, KAMIKAZE, MAX_SPIELER,
    vollesDeck, mischen, summe, anzahl, hat, key, platzDa,
    neuesSpiel, testZustand, neueRunde, anschauen, ziehen, vonAblage, zurueck,
    tauschen, abwerfen, satz, aktion, cabo, weiter, sicht, werten
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CaboRegeln;
if (typeof window !== "undefined") window.CaboRegeln = CaboRegeln;
