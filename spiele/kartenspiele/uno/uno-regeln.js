/* Regeln für UNO – nur Kartenwerte, Passen und Ziel, kein Spielstand.
   Die Hände sind bis zur Auswertung geheim, darum bleibt der Server der
   Schiedsrichter: Er prüft, was passt, und summiert die Rundenpunkte selbst
   (unoPlayable, unoKartenWert, unoRundeAuswerten in uno.go). Diese Datei
   rechnet dieselben Zahlen für die Anzeige und die lokale Partie; der
   gemeinsame Prüfvektor (uno-vektor.json) hält beide Fassungen gleich. */
const UnoRegeln = (() => {
  const ziel = 500; // wer so viele Punkte hat, gewinnt die Partie

  // Kartenwert: Aktionskarten 20, schwarze Karten 50, Zahlen wie geschrieben.
  function kartenWert(karte) {
    if (!karte) return 0;
    if (karte.farbe === "wild") return 50;
    if (karte.wert === "skip" || karte.wert === "reverse" || karte.wert === "draw2") return 20;
    return Number(karte.wert) || 0;
  }

  // Passt die Karte auf die offene? farbe ist die gerade gültige Farbe
  // (nach einer Farbwahl die gewählte).
  function passtAuf(karte, oben, farbe) {
    if (!karte) return false;
    if (!oben) return true;
    if (karte.farbe === "wild") return true;
    return karte.farbe === farbe || karte.wert === oben.wert;
  }

  // Punkte einer ganzen Hand.
  function handWert(hand) {
    return (Array.isArray(hand) ? hand : []).reduce((summe, k) => summe + kartenWert(k), 0);
  }

  return { ziel, kartenWert, passtAuf, handWert };
})();
if (typeof module !== "undefined" && module.exports) module.exports = UnoRegeln;
