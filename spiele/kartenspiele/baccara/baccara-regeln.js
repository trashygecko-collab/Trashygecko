/* Regeln für Baccara – Kartenwerte, Punkte, den Zug der Bank und den Ausgang.
   Kein Spielstand. Die Karten sind bis zum Aufdecken geheim, darum bleibt der
   Server der Schiedsrichter: Er zieht für die Bank und rechnet ab
   (baccaraBankZug, baccaraAbrechnen in baccara.go). Diese Datei rechnet
   dieselben Regeln für die Anzeige und die lokale Partie; der gemeinsame
   Prüfvektor (baccara-vektor.json) hält beide Fassungen gleich. */
const BaccaraRegeln = (() => {
  const kasse = 1000; // 10 € Startgeld in Cent
  const schritt = 10; // kleinste Einheit: 10 Cent
  const bankMin = 100; // 1 € kleinste Bank
  const pakete = 6; // sechs Spiele à 52 Karten

  // Zählwert: Ass 1, Zehn und Bilder 0.
  function wert(karte) {
    return karte >= 10 ? 0 : karte;
  }

  // Nur die Einerstelle zählt: 7 + 5 = 12 zählt 2.
  function punkte(karten) {
    let summe = 0;
    (karten || []).forEach((k) => { summe += wert(k); });
    return summe % 10;
  }

  // Was tut der Ponte? naturel (keine dritte Karte), ziehen, wahl (er
  // entscheidet) oder stehen.
  function ponteZug(ponte, bank) {
    if (ponte >= 8 || bank >= 8) return "naturel";
    if (ponte <= 4) return "ziehen";
    if (ponte === 5) return "wahl";
    return "stehen";
  }

  // Zieht die Bank? dritte ist der Wert der dritten Ponte-Karte, -1 wenn der
  // Ponte nur zwei Karten hat.
  function bankZieht(bankPunkte, dritte) {
    if (dritte < 0) return bankPunkte <= 5;
    if (bankPunkte <= 2) return true;
    if (bankPunkte === 3) return dritte !== 8;
    if (bankPunkte === 4) return dritte !== 1 && dritte !== 8 && dritte !== 9 && dritte !== 0;
    if (bankPunkte === 5) return dritte === 5 || dritte === 6 || dritte === 7;
    if (bankPunkte === 6) return dritte === 6 || dritte === 7;
    return false;
  }

  // Ausgang aus Sicht des Ponte: gewonnen, gleichstand oder verloren.
  function ausgang(ponte, bank) {
    if (ponte > bank) return "gewonnen";
    if (ponte === bank) return "gleichstand";
    return "verloren";
  }

  return { kasse, schritt, bankMin, pakete, wert, punkte, ponteZug, bankZieht, ausgang };
})();
if (typeof module !== "undefined" && module.exports) module.exports = BaccaraRegeln;
