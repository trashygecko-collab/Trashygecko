/* Regeln für "31 Schwimmen" – nur die Rechenregeln, kein Spielstand.
   Die Hände sind bis zur Auswertung geheim, darum bleibt der Server der
   Schiedsrichter: Er rechnet Punkte, Feuer und Verlierer selbst
   (schwimmen.go). Diese Datei rechnet dieselben Zahlen für die Anzeige und
   die lokale Partie; der gemeinsame Prüfvektor (schwimmen-vektor.json) hält
   beide Fassungen gleich. */
const SchwimmenRegeln = (() => {
  const ziel = 31;                          // so viele Punkte beenden die Runde
  const suits = ["♥", "♦", "♠", "♣"];
  const werte = ["7", "8", "9", "10", "B", "D", "K", "A"];

  // Kartenwert: Ass 11, König/Dame/Bube 10, Zahlen wie geschrieben.
  function kartenPunkte(karte) {
    if (!karte) return 0;
    if (karte.value === "A") return 11;
    if (karte.value === "K" || karte.value === "D" || karte.value === "B") return 10;
    return Number(karte.value) || 0;
  }

  // Beste Farbe zählt. Drei gleiche Werte zählen 30,5.
  function handPunkte(hand) {
    if (!Array.isArray(hand) || !hand.length) return 0;
    if (hand.length === 3 && hand.every((c) => c.value === hand[0].value)) return 30.5;
    let best = 0;
    for (const suit of suits) {
      const summe = hand.filter((c) => c.suit === suit)
        .reduce((sum, c) => sum + kartenPunkte(c), 0);
      if (summe > best) best = summe;
    }
    return best;
  }

  // Feuer: drei Asse. Wer es hat, beendet die Runde sofort.
  function istFeuer(hand) {
    return Array.isArray(hand) && hand.length === 3 && hand.every((c) => c.value === "A");
  }

  // Niedrigste Punktzahl der noch im Spiel befindlichen Hände.
  function niedrigste(punkte) {
    const liste = Array.isArray(punkte) ? punkte : [];
    if (!liste.length) return 0;
    return liste.reduce((min, p) => (p < min ? p : min), liste[0]);
  }

  function punkteText(punkte) {
    return punkte === 30.5 ? "30½" : String(punkte);
  }

  return { ziel, suits, werte, kartenPunkte, handPunkte, istFeuer, niedrigste, punkteText };
})();
if (typeof module !== "undefined" && module.exports) module.exports = SchwimmenRegeln;
