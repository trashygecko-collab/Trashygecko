/* Bingo: gemeinsame Regeln für Seite und Server.
   Karte: 25 Felder, Spalte s hat Zahlen s*15+1 … s*15+15, Feld 12 ist frei (0).
   Marken: ein Wahrheitswert je Feld; das Mittelfeld ist von Anfang an markiert. */
(function (global) {
  "use strict";
  const BUCHSTABEN = ["B", "I", "N", "G", "O"];
  const SPALTEN = 15, FELDER = 25, FREI = 12, MAXZAHL = 75;

  function buchstabe(zahl) {
    return zahl < 1 || zahl > MAXZAHL ? "?" : BUCHSTABEN[Math.floor((zahl - 1) / SPALTEN)];
  }

  function zahlText(zahl) {
    return zahl < 1 || zahl > MAXZAHL ? String(zahl) : buchstabe(zahl) + zahl;
  }

  // Karte legen: je Spalte fünf Zahlen aus ihrem Bereich, Mitte frei.
  function karteBauen(zufall) {
    const karte = new Array(FELDER);
    for (let spalte = 0; spalte < 5; spalte++) {
      const zahlen = [];
      for (let i = 0; i < SPALTEN; i++) zahlen.push(spalte * SPALTEN + i + 1);
      for (let i = zahlen.length - 1; i > 0; i--) {
        const j = Math.floor(zufall() * (i + 1));
        [zahlen[i], zahlen[j]] = [zahlen[j], zahlen[i]];
      }
      for (let zeile = 0; zeile < 5; zeile++) karte[zeile * 5 + spalte] = zahlen[zeile];
    }
    karte[FREI] = 0;
    return karte;
  }

  function marken() {
    const m = new Array(FELDER).fill(false);
    m[FREI] = true;
    return m;
  }

  // Volle Reihen, Spalten und beide Diagonalen.
  function linien(marken) {
    let zahl = 0;
    for (let zeile = 0; zeile < 5; zeile++) {
      let voll = true;
      for (let spalte = 0; spalte < 5; spalte++) if (!marken[zeile * 5 + spalte]) voll = false;
      if (voll) zahl++;
    }
    for (let spalte = 0; spalte < 5; spalte++) {
      let voll = true;
      for (let zeile = 0; zeile < 5; zeile++) if (!marken[zeile * 5 + spalte]) voll = false;
      if (voll) zahl++;
    }
    let abwaerts = true, aufwaerts = true;
    for (let i = 0; i < 5; i++) {
      if (!marken[i * 5 + i]) abwaerts = false;
      if (!marken[i * 5 + (4 - i)]) aufwaerts = false;
    }
    if (abwaerts) zahl++;
    if (aufwaerts) zahl++;
    return zahl;
  }

  function anzahl(marken) {
    return marken.filter(Boolean).length;
  }

  // Marke setzen oder nehmen; das Mittelfeld bleibt frei.
  function markieren(karte, marken, zahl) {
    const feld = karte.indexOf(zahl);
    if (feld < 0) return { fehler: "nichtAufKarte" };
    if (feld === FREI) return { fehler: "frei" };
    marken[feld] = !marken[feld];
    return { ok: true, feld, marke: marken[feld] };
  }

  // Noch nicht gezogene Zahlen, aufsteigend.
  function offen(gezogen) {
    const liste = [];
    for (let zahl = 1; zahl <= MAXZAHL; zahl++) if (!gezogen.includes(zahl)) liste.push(zahl);
    return liste;
  }

  // Eine offene Zahl ziehen; ohne offene Zahl endet die Runde.
  function ziehen(gezogen, zufall) {
    const liste = offen(gezogen);
    if (!liste.length) return { fehler: "alle" };
    const zahl = liste[Math.floor(zufall() * liste.length)];
    gezogen.push(zahl);
    return { ok: true, zahl };
  }

  // Gilt die Bingo-Meldung? Eine volle Linie und keine Marke auf einer Zahl,
  // die noch nicht gezogen wurde.
  function pruefen(karte, marken, gezogen) {
    if (linien(marken) === 0) return { ok: false, grund: "keineReihe", zahl: 0 };
    for (let feld = 0; feld < FELDER; feld++) {
      if (!marken[feld] || feld === FREI) continue;
      if (!gezogen.includes(karte[feld])) return { ok: false, grund: "nichtGezogen", zahl: karte[feld] };
    }
    return { ok: true, grund: "", zahl: 0 };
  }

  const api = { BUCHSTABEN, SPALTEN, FELDER, FREI, MAXZAHL,
    buchstabe, zahlText, karteBauen, marken, linien, anzahl, markieren, ziehen, pruefen };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.BingoRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
