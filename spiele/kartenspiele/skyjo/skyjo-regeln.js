/* Regeln für Skyjo – nur die Rechenregeln der Runde, kein Spielstand.
   Am Rundenende liegen alle Karten offen; die Seite rechnet damit ihre
   Anzeige und die lokale Partie selbst. Der Server hält den Stand und
   rechnet dieselben Zahlen (skyjoRundenWerte in skyjo.go). Der gemeinsame
   Prüfvektor (skyjo-vektor.json) hält beide Fassungen gleich. */
const SkyjoRegeln = (() => {
  const ziel = 100; // wer am Ende 100 oder mehr hat, löst das Spielende aus

  // Punkte einer Hand: entfernte Spalten zählen null.
  function punkte(karten) {
    return (Array.isArray(karten) ? karten : []).reduce((s, k) => (k.weg ? s : s + k.w), 0);
  }

  // Rundenwerte aller Spieler. finisher ist der Sitz, der zuerst alle Karten
  // offen hatte (-1 = niemand). Er verdoppelt sich, wenn er nicht unter allen
  // anderen liegt und nicht bei 0 steht.
  function rundenWerte(spieler, finisher) {
    const werte = spieler.map((p) => punkte(p.karten));
    if (finisher >= 0 && finisher < werte.length) {
      let minAndere = Infinity;
      werte.forEach((w, i) => { if (i !== finisher && w < minAndere) minAndere = w; });
      if (werte[finisher] >= minAndere && werte[finisher] > 0) werte[finisher] *= 2;
    }
    return werte;
  }

  // Partie zu Ende, sobald jemand 100 oder mehr Gesamtpunkte hat.
  function istEnde(gesamt) {
    return (Array.isArray(gesamt) ? gesamt : []).some((p) => p >= ziel);
  }

  return { ziel, punkte, rundenWerte, istEnde };
})();
if (typeof module !== "undefined" && module.exports) module.exports = SkyjoRegeln;
