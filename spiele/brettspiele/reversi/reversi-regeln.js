/* Reversi: gemeinsame Regeln für Seite und Server.
   Brett 8×8, Farben "B" (schwarz, beginnt) und "W" (weiß), freie Felder
   null/"" (Seite) bzw. 0 (Server). Ein Zug muss in einer geraden oder
   diagonalen Linie mindestens einen gegnerischen Stein einschließen. */
(function (global) {
  "use strict";

  const N = 8;
  const RICHTUNGEN = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1], [0, 1],
    [1, -1], [1, 0], [1, 1]
  ];

  function drin(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }

  function start() {
    const b = Array.from({ length: N }, function () { return new Array(N).fill(null); });
    b[3][3] = "W"; b[3][4] = "B"; b[4][3] = "B"; b[4][4] = "W";
    return b;
  }

  // Felder, die ein Zug auf (r, c) umdreht. Leer heißt: kein gültiger Zug.
  function flips(brett, r, c, farbe) {
    const alle = [];
    if (!drin(r, c) || brett[r][c]) return alle;
    const gegner = farbe === "B" ? "W" : "B";
    for (let d = 0; d < RICHTUNGEN.length; d++) {
      const dr = RICHTUNGEN[d][0], dc = RICHTUNGEN[d][1];
      let rr = r + dr, cc = c + dc;
      const linie = [];
      while (drin(rr, cc) && brett[rr][cc] === gegner) {
        linie.push([rr, cc]);
        rr += dr; cc += dc;
      }
      if (linie.length && drin(rr, cc) && brett[rr][cc] === farbe) {
        for (let i = 0; i < linie.length; i++) alle.push(linie[i]);
      }
    }
    return alle;
  }

  function hatZug(brett, farbe) {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) if (flips(brett, r, c, farbe).length) return true;
    }
    return false;
  }

  function anzahl(brett) {
    let B = 0, W = 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (brett[r][c] === "B") B++;
        else if (brett[r][c] === "W") W++;
      }
    }
    return { B: B, W: W };
  }

  const api = { N, drin, start, flips, hatZug, anzahl };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.ReversiRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
