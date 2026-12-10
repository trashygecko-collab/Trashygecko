/* Go: gemeinsame Regeln für Seite und Server.
   Brett 9×9, Farben "B" (schwarz, beginnt) und "W" (weiß), freie Punkte
   null/"" (Seite) bzw. 0 (Server). Ein Zug ist erlaubt, wenn danach die
   eigene Gruppe Luft hat und die Stellung nicht schon einmal vorkam (Ko). */
(function (global) {
  "use strict";

  const N = 9;
  const KOMI = 6.5;                       // Ausgleich für Weiß
  const SCHRITTE = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function drin(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }

  function nachbarn(r, c) {
    return SCHRITTE.map(function (s) { return [r + s[0], c + s[1]]; })
      .filter(function (p) { return drin(p[0], p[1]); });
  }

  function leer() { return Array.from({ length: N }, function () { return new Array(N).fill(null); }); }

  function schluessel(brett) { return brett.map(function (z) { return z.map(function (x) { return x || "."; }).join(""); }).join(""); }

  // Steine einer Gruppe und die Zahl ihrer Freiheiten.
  function gruppe(brett, r, c) {
    const farbe = brett[r][c];
    if (!farbe) return { steine: [], freiheiten: 0 };
    const steine = [], frei = new Set(), gesehen = new Set(), stapel = [[r, c]];
    while (stapel.length) {
      const p = stapel.pop(), rr = p[0], cc = p[1], id = rr + "," + cc;
      if (gesehen.has(id)) continue;
      gesehen.add(id); steine.push([rr, cc]);
      for (const n of nachbarn(rr, cc)) {
        if (!brett[n[0]][n[1]]) frei.add(n[0] + "," + n[1]);
        else if (brett[n[0]][n[1]] === farbe && !gesehen.has(n[0] + "," + n[1])) stapel.push(n);
      }
    }
    return { steine: steine, freiheiten: frei.size };
  }

  // Zug auf einer Kopie: erst schlagen, dann Selbstmord und Ko prüfen.
  function versuch(brett, positionen, r, c, farbe) {
    const nein = { ok: false, brett: brett, gefangen: 0 };
    if (!drin(r, c) || brett[r][c]) return nein;
    const next = brett.map(function (z) { return z.slice(); });
    next[r][c] = farbe;
    const gegner = farbe === "B" ? "W" : "B";
    let gefangen = 0;
    for (const n of nachbarn(r, c)) {
      if (next[n[0]][n[1]] !== gegner) continue;
      const g = gruppe(next, n[0], n[1]);
      if (g.freiheiten !== 0) continue;
      for (const s of g.steine) { next[s[0]][s[1]] = null; gefangen++; }
    }
    if (gruppe(next, r, c).freiheiten === 0) return nein;
    if (positionen.indexOf(schluessel(next)) >= 0) return nein;
    return { ok: true, brett: next, gefangen: gefangen };
  }

  // Steine plus umschlossenes Gebiet; neutrale Flächen zählen nicht.
  function punkte(brett) {
    const gesehen = Array.from({ length: N }, function () { return new Array(N).fill(false); });
    let schwarz = 0, weiss = 0, neutral = 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (brett[r][c] === "B") schwarz++;
        else if (brett[r][c] === "W") weiss++;
      }
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (brett[r][c] || gesehen[r][c]) continue;
        const stapel = [[r, c]], raender = new Set();
        let groesse = 0;
        gesehen[r][c] = true;
        while (stapel.length) {
          const p = stapel.pop();
          groesse++;
          for (const n of nachbarn(p[0], p[1])) {
            if (!brett[n[0]][n[1]]) {
              if (!gesehen[n[0]][n[1]]) { gesehen[n[0]][n[1]] = true; stapel.push(n); }
            } else raender.add(brett[n[0]][n[1]]);
          }
        }
        if (raender.size === 1) {
          if (raender.has("B")) schwarz += groesse;
          else weiss += groesse;
        } else neutral += groesse;
      }
    }
    return { schwarz: schwarz, weiss: weiss, weissGesamt: weiss + KOMI, neutral: neutral };
  }

  const api = { N, KOMI, drin, nachbarn, leer, schluessel, gruppe, versuch, punkte };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.GoRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
