/* Regeln für MauMau – nur die Prüfregeln, kein Spielstand.
   Die Hände sind bis zum Ausspielen geheim, darum bleibt der Server der
   Schiedsrichter: Er prüft, was passt, und wendet die Sonderkarten an
   (maumauPlayable, maumauFinishTurn in maumau.go). Diese Datei rechnet
   dieselben Entscheidungen für die Anzeige und die lokale Partie; der
   gemeinsame Prüfvektor (maumau-vektor.json) hält beide Fassungen gleich. */
const MauMauRegeln = (() => {
  // Passt die Karte auf die offene Karte? wunsch ist die Wunschfarbe nach
  // einem Buben ("" = keine).
  function spielbar(karte, oben, wunsch) {
    if (!karte) return false;
    if (!oben) return true; // ohne offene Karte passt jede
    const farbe = wunsch || oben.suit;
    return karte.suit === farbe || karte.value === oben.value || karte.value === "B";
  }

  // 7, 8 und Bube taugen nicht als Startkarte: sie würden sofort treffen.
  function startkarteErlaubt(wert) {
    return wert !== "7" && wert !== "8" && wert !== "B";
  }

  // Die 7 lässt den Nächsten zwei Karten ziehen.
  function ziehtKarten(wert) {
    return wert === "7" ? 2 : 0;
  }

  // Nach der 7 und der 8 fällt der Nächste aus.
  function ueberspringt(wert) {
    return wert === "7" || wert === "8";
  }

  return { spielbar, startkarteErlaubt, ziehtKarten, ueberspringt };
})();
if (typeof module !== "undefined" && module.exports) module.exports = MauMauRegeln;
