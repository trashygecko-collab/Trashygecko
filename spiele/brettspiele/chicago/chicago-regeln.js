/* Regeln für Chicago (Bierfilz) – nur die Rechenregeln, kein Spielstand.
   Die Seite bindet dieses Modul ein und rechnet damit. Der Server prüft nur
   Grenzen; eigenes Rechnen gibt es nur beim Chic und beim dritten Wurf. */
const ChicagoRegeln = (() => {
  // Wert eines Wurfs: Eins zählt 100, Sechs zählt 60, sonst die Augenzahl.
  // Drei gleiche Würfel heißen Drilling; es gibt keinen Zusatzbonus, es zählen
  // dieselben Werte je Auge. Drei Einser (Chic) sind mit 300 der höchste
  // Drilling.
  function wert(wuerfel) {
    let s = 0;
    for (const a of (wuerfel || [])) s += (a === 1 ? 100 : a === 6 ? 60 : a);
    return s;
  }

  // Chic: drei Einser in einem Wurf.
  function istChic(wuerfel) {
    const w = wuerfel || [];
    return w.length === 3 && w[0] === 1 && w[1] === 1 && w[2] === 1;
  }

  // Drilling: drei gleiche Augen in einem Wurf.
  function istDrilling(wuerfel) {
    const w = wuerfel || [];
    return w.length === 3 && w[0] === w[1] && w[1] === w[2];
  }

  // Würfe je Runde; 0 heißt: noch nicht festgelegt, dann gelten 3.
  function maxWuerfe(wurfzahl) {
    return wurfzahl > 0 ? wurfzahl : 3;
  }

  // Sechser drehen: aus zwei Sechsen wird eine Eins, aus drei zwei Einsen.
  // Die übrige Sechs fällt weg. Weniger als zwei Sechsen: kein Zug (null).
  function drehen(wuerfel) {
    const w = wuerfel || [];
    const sechsen = w.filter((a) => a === 6).length;
    if (sechsen < 2) return null;
    const neu = [];
    for (let i = 0; i < sechsen - 1; i++) neu.push(1);
    for (const a of w) if (a !== 6) neu.push(a);
    return neu;
  }

  return { wert, istChic, istDrilling, maxWuerfe, drehen };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ChicagoRegeln;
