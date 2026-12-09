/* Regeln für Siebzehn – Kartensumme, Kartennamen, Ausgang, Blackjack und
   Feuer. Kein Spielstand. Die Karten sind bis zum Aufdecken geheim, darum
   bleibt der Server der Schiedsrichter: Er zählt und rechnet ab
   (siebzehnSumme, siebzehnAbrechnen in siebzehn.go). Diese Datei rechnet
   dieselben Regeln für die Anzeige und die lokale Partie; der gemeinsame
   Prüfvektor (siebzehn-vektor.json) hält beide Fassungen gleich. */
const SiebzehnRegeln = (() => {
  const kasse = 1000; // 10 € Startgeld in Cent
  const schritt = 10; // kleinste Einheit: 10 Cent
  const bankMin = 100; // 1 € kleinste Bank
  const maxSpieler = 6;

  // Asse zählen erst 11 und sinken, solange die Summe über 21 liegt.
  function summe(karten) {
    let wert = 0, asse = 0;
    for (const karte of karten || []) {
      if (karte === 14) { wert += 11; asse++; }
      else if (karte >= 11) wert += 10;
      else wert += karte;
    }
    while (wert > 21 && asse > 0) { wert -= 10; asse--; }
    return wert;
  }

  // Kurzname einer Karte: B, D, K, A oder die Zahl.
  function kartenName(karte) {
    return { 11: "B", 12: "D", 13: "K", 14: "A" }[karte] || String(karte);
  }

  // Namen einer ganzen Hand, mit Leerzeichen getrennt.
  function name(karten) {
    return (karten || []).map(kartenName).join(" ");
  }

  // Blackjack: 21 mit genau zwei Karten.
  function blackjack(karten) {
    return (karten || []).length === 2 && summe(karten) === 21;
  }

  // Feuer: zwei Asse als erste zwei Karten.
  function feuer(karten) {
    return (karten || []).length >= 2 && karten[0] === 14 && karten[1] === 14;
  }

  // Die Bank zieht, solange sie unter 17 steht.
  function bankZieht(bankSumme) {
    return bankSumme < 17;
  }

  // Ausgang aus Sicht des Spielers.
  function ausgang(handSumme, bankSumme) {
    if (handSumme > 21) return "ueberkauft";
    if (bankSumme > 21 || handSumme > bankSumme) return "gewonnen";
    if (handSumme === bankSumme) return "gleichstand";
    return "verloren";
  }

  return { kasse, schritt, bankMin, maxSpieler, summe, kartenName, name, blackjack, feuer, bankZieht, ausgang };
})();
if (typeof module !== "undefined" && module.exports) module.exports = SiebzehnRegeln;
