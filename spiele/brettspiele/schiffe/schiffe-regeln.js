/* Schiffe versenken: gemeinsame Regeln für Seite und Server.
   Schiff: {x, y, laenge, waagerecht, treffer, versenkt}
   Feld: 10×10, -1 Wasser, sonst Index des Schiffes
   Beschuss: 0 nichts, 1 Wasser, 2 Treffer, 3 versenkt */
(function (global) {
  "use strict";
  const GROESSE = 10;
  const FLOTTE = [5, 4, 3, 2, 1];
  const NAMEN = { 5: "Flugzeugträger", 4: "Zerstörer", 3: "Patrouillenboot", 2: "U-Boot", 1: "Ente" };

  function name(laenge) {
    return NAMEN[laenge] || "Schiff";
  }

  function zellen(laenge, x, y, waagerecht) {
    const out = [];
    for (let k = 0; k < laenge; k++) out.push(waagerecht ? [x + k, y] : [x, y + k]);
    return out;
  }

  function zellenVon(s) {
    return zellen(s.laenge, s.x, s.y, s.waagerecht);
  }

  function imFeld(x, y) {
    return x >= 0 && y >= 0 && x < GROESSE && y < GROESSE;
  }

  // Passt ein Schiff an diese Stelle? Rand und andere Schiffe zählen.
  function passt(schiffe, ausser, laenge, x, y, waagerecht) {
    const z = zellen(laenge, x, y, waagerecht);
    for (const [zx, zy] of z) if (!imFeld(zx, zy)) return false;
    for (let i = 0; i < schiffe.length; i++) {
      const s = schiffe[i];
      if (i === ausser || !s) continue;
      for (const [sx, sy] of zellenVon(s)) {
        if (z.some(([zx, zy]) => zx === sx && zy === sy)) return false;
      }
    }
    return true;
  }

  // Ganze Flotte prüfen und ins Feld eintragen; wie auf dem Server.
  function setzen(schiffe) {
    if (schiffe.length !== FLOTTE.length) return { fehler: "Die Flotte besteht aus " + FLOTTE.length + " Schiffen." };
    const soll = FLOTTE.slice().sort((a, b) => a - b);
    const ist = schiffe.map((s) => s.laenge).sort((a, b) => a - b);
    if (soll.some((l, i) => l !== ist[i])) {
      return { fehler: "Die Schiffsgrößen passen nicht – erwartet sind " + FLOTTE.join(", ") + "." };
    }
    const feld = Array.from({ length: GROESSE }, () => new Array(GROESSE).fill(-1));
    for (let i = 0; i < schiffe.length; i++) {
      const s = schiffe[i];
      if (s.laenge < 1) return { fehler: "Ungültige Schiffsgröße." };
      for (const [x, y] of zellenVon(s)) {
        if (!imFeld(x, y)) return { fehler: "Ein Schiff ragt über den Rand hinaus." };
        if (feld[y][x] !== -1) return { fehler: "Die Schiffe dürfen sich nicht berühren." };
        feld[y][x] = i;
      }
    }
    return { feld };
  }

  // Schuss auswerten: art = wasser, treffer, versenkt oder schon.
  function schuss(schiffe, beschuss, x, y) {
    if (beschuss[y][x] !== 0) return { art: "schon", schiff: null };
    const idx = schiffe.findIndex((s) => zellenVon(s).some(([zx, zy]) => zx === x && zy === y));
    if (idx < 0) {
      beschuss[y][x] = 1;
      return { art: "wasser", schiff: null };
    }
    const s = schiffe[idx];
    s.treffer++;
    beschuss[y][x] = 2;
    if (s.treffer >= s.laenge) {
      s.versenkt = true;
      for (const [zx, zy] of zellenVon(s)) if (beschuss[zy][zx] === 2) beschuss[zy][zx] = 3;
      return { art: "versenkt", schiff: s };
    }
    return { art: "treffer", schiff: s };
  }

  function alleVersenkt(schiffe) {
    return schiffe.every((s) => s.versenkt);
  }

  const api = { GROESSE, FLOTTE, name, zellen, passt, setzen, schuss, alleVersenkt };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SchiffeRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
