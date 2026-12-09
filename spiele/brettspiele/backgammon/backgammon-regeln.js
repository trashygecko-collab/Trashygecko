/* Regeln für Backgammon – Grundstellung, Zugprüfung, Schlagen, Bar, Auswürfeln
   und die Siegwertung. Kein Spielstand, keine Anzeige.

   Spieler 0 (Rot) zieht von Punkt 23 nach 0, Spieler 1 (Blau) von 0 nach 23.
   Positive Werte in points gehören Spieler 0, negative Spieler 1.
   Zustand: {points: Zahl[24], bar: [a, b], off: [a, b]}.

   Der Server prüft eine Online-Partie selbst (backgammon.go: bgLegalMoves,
   bgApply, bgHasMove, bgFinish). Diese Datei rechnet dieselben Regeln für die
   lokale Partie, den Bot und die Anzeige; der gemeinsame Prüfvektor
   (backgammon-vektor.json) hält beide Fassungen gleich. */
const BackgammonRegeln = (() => {
  function initial() {
    const s = { points: Array(24).fill(0), bar: [0, 0], off: [0, 0] };
    s.points[23] = 2; s.points[12] = 5; s.points[7] = 3; s.points[5] = 5;
    s.points[0] = -2; s.points[11] = -5; s.points[16] = -3; s.points[18] = -5;
    return s;
  }

  function countOn(s, p, point) {
    return p === 0 ? Math.max(0, s.points[point]) : Math.max(0, -s.points[point]);
  }

  // Alle 15 Steine in der Heimat und keiner auf der Bar.
  function isHomeFor(s, p) {
    if (s.bar[p] > 0) return false;
    for (let i = 0; i < 24; i++) if (countOn(s, p, i) > 0) {
      if (p === 0 && i > 5) return false;
      if (p === 1 && i < 18) return false;
    }
    return true;
  }

  // Erlaubte Züge mit einem Würfel. Ziele: Zahl = Punkt, "off" = auswürfeln,
  // Start "bar" = von der Bar.
  function legalMovesForDie(s, p, die) {
    const moves = [];
    const add = (from, to) => {
      if (to !== "off") {
        if (p === 0 && s.points[to] <= -2) return;
        if (p === 1 && s.points[to] >= 2) return;
      }
      moves.push({ from, to, die });
    };
    if (s.bar[p] > 0) { add("bar", p === 0 ? 24 - die : die - 1); return moves; }
    const home = isHomeFor(s, p);
    for (let from = 0; from < 24; from++) {
      if (countOn(s, p, from) === 0) continue;
      const to = p === 0 ? from - die : from + die;
      if (to >= 0 && to < 24) { add(from, to); continue; }
      if (!home) continue;
      if (to === -1 || to === 24) { add(from, "off"); continue; }
      if (p === 0 && to < 0) {
        let farther = false;
        for (let j = from + 1; j <= 5; j++) if (s.points[j] > 0) farther = true;
        if (!farther) add(from, "off");
      } else if (p === 1 && to > 23) {
        let farther = false;
        for (let j = 18; j < from; j++) if (s.points[j] < 0) farther = true;
        if (!farther) add(from, "off");
      }
    }
    return moves;
  }

  // Ein Zug auf einer Kopie; ein einzelner gegnerischer Stein geht auf die Bar.
  function applyMove(s, p, m) {
    const n = { points: s.points.slice(), bar: s.bar.slice(), off: s.off.slice() };
    const sign = p === 0 ? 1 : -1, opp = 1 - p;
    if (m.from === "bar") n.bar[p]--; else n.points[m.from] -= sign;
    if (m.to === "off") { n.off[p]++; return n; }
    if ((p === 0 && n.points[m.to] === -1) || (p === 1 && n.points[m.to] === 1)) {
      n.points[m.to] = 0; n.bar[opp]++;
    }
    n.points[m.to] += sign;
    return n;
  }

  // Hat die Seite mit den noch freien Würfeln überhaupt einen Zug?
  function hasAnyMove(s, p, dice) {
    return dice.some((d) => !d.used && legalMovesForDie(s, p, d.value).length > 0);
  }

  // Siegwertung: 1 einfach, 2 Gammon (Gegner hat keinen Stein raus),
  // 3 Backgammon (dazu Stein auf der Bar oder in der Heimat des Siegers).
  function siegerArt(s, winner) {
    const loser = 1 - winner;
    if (s.off[loser] > 0) return { art: "Einfacher Sieg", mult: 1 };
    let back = s.bar[loser] > 0;
    for (let i = 0; i < 24 && !back; i++) {
      if (winner === 0 && s.points[i] < 0 && i <= 5) back = true;
      if (winner === 1 && s.points[i] > 0 && i >= 18) back = true;
    }
    return back ? { art: "Backgammon", mult: 3 } : { art: "Gammon", mult: 2 };
  }

  return { initial, countOn, isHomeFor, legalMovesForDie, applyMove, hasAnyMove, siegerArt };
})();
if (typeof module !== "undefined" && module.exports) module.exports = BackgammonRegeln;
