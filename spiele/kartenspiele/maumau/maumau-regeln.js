/* Regeln für MauMau – nur die Prüfregeln, kein Spielstand.
   Die Hände sind bis zum Ausspielen geheim, darum bleibt der Server der
   Schiedsrichter: Er prüft, was passt, und wendet die Sonderkarten an
   (maumauPlayable, maumauFinishTurn in maumau.go). Diese Datei rechnet
   dieselben Entscheidungen für die Anzeige und die lokale Partie; der
   gemeinsame Prüfvektor (maumau-vektor.json) hält beide Fassungen gleich.

   Regelvarianten:
     klassisch    – bisherige Regeln: 7 zieht zwei Karten und setzt aus,
                    8 setzt aus, Bube wünscht eine Farbe.
     ohne-sonder  – 7 und 2 sind normale Karten (kein Ziehen, kein Aussetzen);
                    8 setzt weiterhin aus, Bube wünscht weiterhin eine Farbe. */
const MauMauRegeln = (() => {
  const VARIANTEN = Object.freeze({ klassisch: "klassisch", ohneSonder: "ohne-sonder" });

  // Unbekannte oder fehlende Angaben gelten als bisherige Regeln.
  function varianteNormal(wert) {
    const s = String(wert == null ? "" : wert).trim().toLowerCase();
    return s === VARIANTEN.ohneSonder ? VARIANTEN.ohneSonder : VARIANTEN.klassisch;
  }
  function ohneSonder(variante) {
    return varianteNormal(variante) === VARIANTEN.ohneSonder;
  }

  // Passt die Karte auf die offene Karte? wunsch ist die Wunschfarbe nach
  // einem Buben ("" = keine).
  function spielbar(karte, oben, wunsch) {
    if (!karte) return false;
    if (!oben) return true; // ohne offene Karte passt jede
    const farbe = wunsch || oben.suit;
    return karte.suit === farbe || karte.value === oben.value || karte.value === "B";
  }

  // 7, 8 und Bube taugen nicht als Startkarte: sie würden sofort treffen.
  // Ohne Sonderaktionen ist die 7 eine normale Karte und darf starten.
  function startkarteErlaubt(wert, variante) {
    if (ohneSonder(variante)) return wert !== "8" && wert !== "B";
    return wert !== "7" && wert !== "8" && wert !== "B";
  }

  // Die 7 lässt den Nächsten zwei Karten ziehen. Ohne Sonderaktionen zieht
  // weder die 7 noch die 2 Karten.
  function ziehtKarten(wert, variante) {
    if (ohneSonder(variante)) return 0;
    return wert === "7" ? 2 : 0;
  }

  // Nach der 7 und der 8 fällt der Nächste aus. Ohne Sonderaktionen nur nach
  // der 8; die 7 und die 2 sind normale Karten.
  function ueberspringt(wert, variante) {
    if (ohneSonder(variante)) return wert === "8";
    return wert === "7" || wert === "8";
  }

  return { spielbar, startkarteErlaubt, ziehtKarten, ueberspringt, varianteNormal, VARIANTEN };
})();
if (typeof module !== "undefined" && module.exports) module.exports = MauMauRegeln;
