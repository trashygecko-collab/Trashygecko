/* Bingo: gemeinsame Regeln für Seite und Server.
   Karte: 5×5 mit 25 verschiedenen Zahlen aus 1–75, kein Freifeld, keine Buchstaben.
   Ziehung: jede Zahl 1–75 genau einmal, im Fünf-Sekunden-Takt.
   Gewinn: 5 waagerechte, 5 senkrechte und 2 diagonale Reihen.
   Ziele: eine Reihe (Standard), zwei Reihen oder die volle Karte (25 Marken). */
(function (global) {
  "use strict";

  const FELDER = 25, REIHEN = 5, SPALTEN = 5, MAXZAHL = 75, ZIEHEN_MS = 5000;

  const ZIELE = Object.freeze({
    eins: Object.freeze({ id: "eins", titel: "Eine Reihe", linien: 1, voll: false }),
    zwei: Object.freeze({ id: "zwei", titel: "Zwei Reihen", linien: 2, voll: false }),
    voll: Object.freeze({ id: "voll", titel: "Volle Karte", linien: 0, voll: true })
  });
  const ZIEL_IDS = Object.freeze(["eins", "zwei", "voll"]);

  // Die 12 Gewinnlinien als Feldfolgen (Zeile, Spalte, Diagonale).
  const LINIEN = (function () {
    const listen = [];
    for (let zeile = 0; zeile < REIHEN; zeile++) {
      const felder = [];
      for (let spalte = 0; spalte < SPALTEN; spalte++) felder.push(zeile * SPALTEN + spalte);
      listen.push(Object.freeze(felder));
    }
    for (let spalte = 0; spalte < SPALTEN; spalte++) {
      const felder = [];
      for (let zeile = 0; zeile < REIHEN; zeile++) felder.push(zeile * SPALTEN + spalte);
      listen.push(Object.freeze(felder));
    }
    listen.push(Object.freeze([0, 6, 12, 18, 24]));
    listen.push(Object.freeze([4, 8, 12, 16, 20]));
    return Object.freeze(listen);
  })();

  function zielNormal(ziel) {
    if (ziel && typeof ziel === "object" && ziel.id && ZIELE[ziel.id]) return ZIELE[ziel.id];
    if (typeof ziel === "string" && ZIELE[ziel]) return ZIELE[ziel];
    return ZIELE.eins;
  }

  function zielTitel(ziel) {
    return zielNormal(ziel).titel;
  }

  // Eine Zahl wird immer nur als reine Zahl dargestellt – nie mit Buchstabe.
  function zahlText(zahl) {
    const n = Number(zahl);
    return Number.isInteger(n) && n >= 1 && n <= MAXZAHL ? String(n) : String(zahl);
  }

  // Zufällige Karte: 25 verschiedene Zahlen aus 1–75 in zufälliger Reihenfolge.
  function karteBauen(zufall) {
    const rnd = typeof zufall === "function" ? zufall : Math.random;
    const pool = [];
    for (let zahl = 1; zahl <= MAXZAHL; zahl++) pool.push(zahl);
    for (let i = pool.length - 1; i > 0; i--) {
      let j = Math.floor(rnd() * (i + 1));
      if (!Number.isFinite(j) || j < 0) j = 0;
      if (j > i) j = i;
      const tausch = pool[i];
      pool[i] = pool[j];
      pool[j] = tausch;
    }
    return pool.slice(0, FELDER);
  }

  function kartenGleich(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // Mehrere Karten, die sich garantiert unterscheiden (lokal zwei Spieler).
  function kartenBauen(anzahl, zufall) {
    const n = Math.max(1, Math.floor(Number(anzahl)) || 1);
    const rnd = typeof zufall === "function" ? zufall : Math.random;
    const karten = [];
    let versuche = 0;
    while (karten.length < n) {
      const karte = karteBauen(rnd);
      if (!karten.some((andere) => kartenGleich(andere, karte))) karten.push(karte);
      if (++versuche > 10000) throw new Error("Keine unterschiedlichen Karten gefunden");
    }
    return karten;
  }

  function marken() {
    return new Array(FELDER).fill(false);
  }

  function anzahl(markenListe) {
    if (!Array.isArray(markenListe)) return 0;
    let n = 0;
    for (let i = 0; i < FELDER; i++) if (markenListe[i]) n++;
    return n;
  }

  function linien(markenListe) {
    if (!Array.isArray(markenListe) || markenListe.length !== FELDER) return 0;
    let n = 0;
    for (const linie of LINIEN) {
      let voll = true;
      for (const feld of linie) if (!markenListe[feld]) { voll = false; break; }
      if (voll) n++;
    }
    return n;
  }

  // Felder, die zu mindestens einer vollen Linie gehören (Hervorhebung).
  function linienFelder(markenListe) {
    const felder = new Array(FELDER).fill(false);
    if (!Array.isArray(markenListe) || markenListe.length !== FELDER) return felder;
    for (const linie of LINIEN) {
      let voll = true;
      for (const feld of linie) if (!markenListe[feld]) { voll = false; break; }
      if (voll) for (const feld of linie) felder[feld] = true;
    }
    return felder;
  }

  // Marke setzen oder wieder entfernen. Nur gezogene Zahlen der eigenen Karte.
  function markieren(karte, markenListe, zahl, gezogen) {
    if (!Array.isArray(karte) || !Array.isArray(markenListe) ||
        karte.length !== FELDER || markenListe.length !== FELDER) {
      return { fehler: "karte-ungueltig" };
    }
    const zahlWert = Number(zahl);
    const feld = karte.indexOf(zahlWert);
    if (feld < 0) return { fehler: "nichtAufKarte" };
    if (Array.isArray(gezogen) && gezogen.indexOf(zahlWert) < 0) {
      return { fehler: "nichtGezogen" };
    }
    markenListe[feld] = !markenListe[feld];
    return { ok: true, feld: feld, marke: markenListe[feld] };
  }

  // Noch nicht gezogene Zahlen, aufsteigend.
  function offen(gezogen) {
    const liste = [];
    const gesetzt = Array.isArray(gezogen) ? gezogen : [];
    for (let zahl = 1; zahl <= MAXZAHL; zahl++) {
      if (gesetzt.indexOf(zahl) < 0) liste.push(zahl);
    }
    return liste;
  }

  // Eine offene Zahl ziehen, ohne die Vorlage zu verändern.
  function ziehen(gezogen, zufall) {
    const liste = offen(gezogen);
    if (!liste.length) return { fehler: "alle" };
    const rnd = typeof zufall === "function" ? zufall : Math.random;
    let i = Math.floor(rnd() * liste.length);
    if (!Number.isFinite(i) || i < 0) i = 0;
    if (i >= liste.length) i = liste.length - 1;
    return { ok: true, zahl: liste[i] };
  }

  function zielErreicht(markenListe, ziel) {
    const z = zielNormal(ziel);
    if (!Array.isArray(markenListe) || markenListe.length !== FELDER) return false;
    if (z.voll) return anzahl(markenListe) === FELDER;
    return linien(markenListe) >= z.linien;
  }

  const api = {
    FELDER, REIHEN, SPALTEN, MAXZAHL, ZIEHEN_MS, ZIELE, ZIEL_IDS, LINIEN,
    zielNormal, zielTitel, zahlText, karteBauen, kartenBauen, kartenGleich,
    marken, anzahl, linien, linienFelder, markieren, offen, ziehen, zielErreicht
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.BingoRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
