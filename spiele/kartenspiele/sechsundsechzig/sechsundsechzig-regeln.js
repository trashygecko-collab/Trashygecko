/* Regeln für Sechsundsechzig – nur die Rechenregeln, kein Spielstand.
   Die Karten sind bis zum Stich geheim, darum bleibt der Server der
   Schiedsrichter: Er rechnet Augen, Ansagen und Punkte selbst
   (sechsundsechzig.go). Diese Datei rechnet dieselben Zahlen für die
   Anzeige und die lokale Partie; der gemeinsame Prüfvektor
   (sechsundsechzig-vektor.json) hält beide Fassungen gleich. */
const SechsundsechzigRegeln = (() => {
  const ziel = 66;    // so viele Augen gewinnen die Runde
  const bummerl = 7;  // damit startet jeder; wer auf 0 fällt, hat verloren

  function farbe(karte) { return Math.floor(Number(karte) / 100); }
  function wert(karte) { return Number(karte) % 100; }

  // Kartenwert in Augen: Ass 11, Zehn 10, König 4, Dame 3, Bube 2, Rest 0.
  function punktwert(karte) {
    switch (wert(karte)) {
      case 14: return 11;
      case 10: return 10;
      case 13: return 4;
      case 12: return 3;
      case 11: return 2;
      default: return 0;
    }
  }

  // Eine Ansage (König und Dame einer Farbe) zählt 40 in Trumpf, sonst 20.
  function ansageWert(farbeNr, trumpf) {
    return farbeNr === trumpf ? 40 : 20;
  }

  // Eine Ansage zählt nur, wenn der Ansager mindestens einen Stich hat.
  function ansageZaehlt(stiche, ansage) {
    return stiche === 0 ? 0 : ansage;
  }

  // Punkte für den Sieger einer Runde. stand = {gesperrt, sperrer,
  // gegnerSticheBeimSperren, stiche: [..], augen: [..], ansage: [..]}.
  function punkteFuer(stand, sieger) {
    const verlierer = 1 - sieger;
    if (stand.gesperrt && stand.sperrer === verlierer) {
      return stand.gegnerSticheBeimSperren === 0 ? 3 : 2;
    }
    if (stand.stiche[verlierer] === 0) return 3;
    if (stand.augen[verlierer] + stand.ansage[verlierer] <= 32) return 2;
    return 1;
  }

  return { ziel, bummerl, farbe, wert, punktwert, ansageWert, ansageZaehlt, punkteFuer };
})();
if (typeof module !== "undefined" && module.exports) module.exports = SechsundsechzigRegeln;
