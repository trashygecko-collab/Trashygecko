/* Regeln für Ship Captain Crew – nur die Rechenregeln, kein Spielstand.
   Die Seite rechnet damit; der Server prüft nur Grenzen und Zusammenhang.
   Eigenes Rechnen gibt es im Server nur beim dritten Wurf (die Würfel
   entstehen dort) und bei einem Bot ohne Wert. */
const ShipCrewRegeln = (() => {
  // Reihenfolge der Spezialwürfel: Schiff (6), Kapitän (5), Maat (4).
  const sonder = [6, 5, 4];
  const maxWuerfe = 3;
  const hoechstwert = 12; // zwei Ladungswürfel, höchstens 6 je Würfel

  // Welcher Spezialwürfel darf als Nächstes gesichert werden? 0 = keiner mehr.
  function erwartet(halten) {
    const n = Array.isArray(halten) ? halten.length : 0;
    return n >= sonder.length ? 0 : sonder[n];
  }

  // Ladung: Summe der beiden übrigen Würfel, erst wenn 6, 5 und 4 liegen.
  function ladung(halten, wuerfel) {
    const h = Array.isArray(halten) ? halten : [];
    if (h.length < sonder.length) return 0;
    return (Array.isArray(wuerfel) ? wuerfel : []).reduce((a, b) => a + b, 0);
  }

  return { sonder, maxWuerfe, hoechstwert, erwartet, ladung };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ShipCrewRegeln;
