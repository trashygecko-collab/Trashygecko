/* Mühle: gemeinsame Regeln für Seite und Server.
   24 Punkte in drei Ringen zu je 8, im Uhrzeigersinn ab außen:
   Ring 0 = 0…7, Ring 1 = 8…15, Ring 2 = 16…23. Ein Brett ist eine Liste
   von 24 Feldern: null/"" (frei), "red" oder "blue". */
(function (global) {
  "use strict";

  // Kanten um die Ringe und vier Mühlen je Ring (i, i+1, i+2 im Winkel).
  const KANTEN = [], MILLEN = [];
  for (let ring = 0; ring < 3; ring++) {
    const o = ring * 8;
    for (let i = 0; i < 8; i++) {
      KANTEN.push([o + i, o + (i + 1) % 8]);
      if (i % 2 === 0) MILLEN.push([o + i, o + i + 1, o + (i + 2) % 8]);
    }
  }
  // Die vier Stege verbinden die Ringe an den Mittelpunkten 1, 3, 5 und 7.
  [1, 3, 5, 7].forEach(function (i) {
    KANTEN.push([i, 8 + i], [8 + i, 16 + i]);
    MILLEN.push([i, 8 + i, 16 + i]);
  });

  const NACHBARN = Array.from({ length: 24 }, function () { return []; });
  KANTEN.forEach(function (e) { NACHBARN[e[0]].push(e[1]); NACHBARN[e[1]].push(e[0]); });

  function anzahl(brett, farbe) {
    let n = 0;
    for (let i = 0; i < 24; i++) if (brett[i] === farbe) n++;
    return n;
  }

  function muehle(brett, feld, farbe) {
    for (let m = 0; m < MILLEN.length; m++) {
      const t = MILLEN[m];
      if (t[0] !== feld && t[1] !== feld && t[2] !== feld) continue;
      if (brett[t[0]] === farbe && brett[t[1]] === farbe && brett[t[2]] === farbe) return true;
    }
    return false;
  }

  function muehlen(brett, farbe) {
    let n = 0;
    for (let m = 0; m < MILLEN.length; m++) {
      const t = MILLEN[m];
      if (brett[t[0]] === farbe && brett[t[1]] === farbe && brett[t[2]] === farbe) n++;
    }
    return n;
  }

  // Steine in einer Mühle sind geschützt, solange der Gegner noch einen Stein
  // außerhalb einer Mühle hat. Sonst darf jeder gegnerische Stein weg.
  function darfSchlagen(brett, feld, farbe) {
    const gegner = farbe === "red" ? "blue" : "red";
    if (brett[feld] !== gegner) return false;
    let draussen = false;
    for (let i = 0; i < 24 && !draussen; i++) if (brett[i] === gegner && !muehle(brett, i, gegner)) draussen = true;
    return !draussen || !muehle(brett, feld, gegner);
  }

  // Mit genau drei Steinen darf springen (jedes freie Feld), sonst nur auf
  // einen Nachbarpunkt.
  function hatZug(brett, farbe) {
    if (anzahl(brett, farbe) === 3) {
      for (let i = 0; i < 24; i++) if (!brett[i]) return true;
      return false;
    }
    for (let i = 0; i < 24; i++) {
      if (brett[i] !== farbe) continue;
      const n = NACHBARN[i];
      for (let k = 0; k < n.length; k++) if (!brett[n[k]]) return true;
    }
    return false;
  }

  const api = { KANTEN, NACHBARN, MILLEN, anzahl, muehle, muehlen, darfSchlagen, hatZug };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.MuehleRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
