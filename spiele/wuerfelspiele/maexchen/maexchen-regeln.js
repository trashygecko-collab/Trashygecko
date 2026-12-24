/* Regeln für Mäxchen – Kombinationen, Rangfolge, Gültigkeit und die nächste
   Ansage. Kein Spielstand. Die Würfel sind bis zum Aufdecken geheim, darum
   bleibt der Server der Schiedsrichter: Er prüft Ansage und Aufdecken selbst
   (mxRang, mxGueltig, mxAufdecken in maexchen.go). Diese Datei rechnet
   dieselben Regeln für die Anzeige und die lokale Partie; der gemeinsame
   Prüfvektor (maexchen-vektor.json) hält beide Fassungen gleich. */
const MaexchenRegeln = (() => {
  const startEuro = 3; // so viele Leben hat jeder zu Beginn

  // Würfelpaar, Hoch >= Tief.
  function combo(a, b) {
    return { hoch: Math.max(a, b), tief: Math.min(a, b) };
  }

  // Mäxchen (2-1) schlägt alles.
  function istMax(c) {
    return !!c && c.hoch === 2 && c.tief === 1;
  }

  // Rangfolge: Mäxchen 1000, Pasche 500 + Auge, sonst Hoch*10 + Tief.
  function rang(c) {
    if (!c) return -1;
    if (istMax(c)) return 1000;
    if (c.hoch === c.tief) return 500 + c.hoch;
    return c.hoch * 10 + c.tief;
  }

  // Nur echte Würfelpaare von 1 bis 6, Hoch >= Tief.
  function gueltig(c) {
    return !!c && Number.isInteger(c.hoch) && Number.isInteger(c.tief) &&
      c.hoch >= 1 && c.hoch <= 6 && c.tief >= 1 && c.tief <= 6 && c.hoch >= c.tief;
  }

  // Liegt neu über alt? Ohne stehende Ansage ist alles erlaubt.
  function hoeher(neu, alt) {
    return !alt || rang(neu) > rang(alt);
  }

  // Alle 21 Ansagen, aufsteigend nach Rang.
  function alle() {
    const liste = [];
    for (let h = 1; h <= 6; h++) for (let t = 1; t <= h; t++) liste.push({ hoch: h, tief: t });
    return liste.sort((a, b) => rang(a) - rang(b));
  }

  // Kleinste Ansage über c; null, wenn c schon Mäxchen ist.
  function naechste(c) {
    const r = rang(c);
    return alle().find((k) => rang(k) > r) || null;
  }

  return { startEuro, combo, istMax, rang, gueltig, hoeher, alle, naechste };
})();
if (typeof module !== "undefined" && module.exports) module.exports = MaexchenRegeln;
