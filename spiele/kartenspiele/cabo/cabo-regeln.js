/* Regeln für Cabo – nur die Rechenregeln der Runde, kein Spielstand.
   Die Hände sind bis zur Wertung geheim, darum bleibt der Server der
   Schiedsrichter: Er rechnet die Punkte selbst (caboWertung in cabo.go).
   Diese Datei rechnet dieselben Zahlen für die Anzeige und für die lokale
   Partie; der gemeinsame Prüfvektor hält beide Fassungen gleich. */
const CaboRegeln = (() => {
  const ziel = 101;          // ab hier ist die Partie zu Ende
  const caboStrafe = 5;      // Cabo gerufen und nicht vorn: 5 Punkte extra
  const kamikazePunkte = 50; // alle anderen bei einem Kamikaze

  function summe(karten) {
    return (Array.isArray(karten) ? karten : []).reduce((a, b) => a + b, 0);
  }

  function hat(karten, wert) {
    return (Array.isArray(karten) ? karten : []).filter((k) => k === wert).length;
  }

  // Kamikaze: mindestens zwei 12 und mindestens zwei 13 auf einer Hand.
  function istKamikaze(karten) {
    return hat(karten, 12) >= 2 && hat(karten, 13) >= 2;
  }

  // Rundenpunkte aus den Händen. caboVon ist der Sitz, der Cabo gerufen hat
  // (-1 = niemand). Ergebnis: { punkte: [...], gewinner: [...], kamikaze: sitz }.
  function rundenPunkte(haende, caboVon) {
    const summen = haende.map(summe);
    let kamikaze = -1;
    haende.forEach((karten, i) => { if (istKamikaze(karten)) kamikaze = i; });
    const punkte = summen.map(() => 0);
    if (kamikaze >= 0) {
      summen.forEach((_, i) => { punkte[i] = i === kamikaze ? 0 : kamikazePunkte; });
      return { punkte, gewinner: [kamikaze], kamikaze };
    }
    const minimum = Math.min(...summen);
    let gewinner = [];
    summen.forEach((s, i) => { if (s === minimum) gewinner.push(i); });
    // Der Cabo-Ansager gewinnt einen Gleichstand für sich allein.
    if (caboVon >= 0 && summen[caboVon] === minimum) gewinner = [caboVon];
    summen.forEach((s, i) => { if (gewinner.indexOf(i) < 0) punkte[i] = s; });
    if (caboVon >= 0 && summen[caboVon] !== minimum) punkte[caboVon] += caboStrafe;
    return { punkte, gewinner, kamikaze };
  }

  // Neuer Gesamtstand nach einer Runde. Genau 100 wird zu 50.
  function neuePunkte(alt, dazu) {
    const stand = (Number(alt) || 0) + (Number(dazu) || 0);
    return stand === 100 ? 50 : stand;
  }

  // Partie zu Ende, sobald jemand 101 oder mehr hat.
  function istEnde(punkte) {
    return (Array.isArray(punkte) ? punkte : []).some((p) => p >= ziel);
  }

  return { ziel, caboStrafe, kamikazePunkte, summe, hat, istKamikaze, rundenPunkte, neuePunkte, istEnde };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CaboRegeln;
