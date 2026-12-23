/* Regeln für Baccara (Punto Banco) – Kartenwerte, Punkte, die festen
   Ziehungsregeln für Spieler und Bank, Ausgang und Auszahlung.
   Kein Spielstand. Der Connector rechnet dieselben Regeln auf dem Server
   (baccara.go); der gemeinsame Prüfvektor (baccara-vektor.json) hält beide
   Fassungen gleich.

   Karten sind 0 bis 51 je Deck: Farbe * 13 + (Rang - 1).
   Farben: 0 = Kreuz ♣, 1 = Pik ♠, 2 = Herz ♥, 3 = Karo ♦. */
const BaccaraRegeln = (() => {
  const kasse = 1000; // 10 € Startgeld in Cent
  const schritt = 10; // kleinste Einheit: 10 Cent
  const pakete = 8; // acht Spiele à 52 Karten im Schuh
  const provisionProzent = 5; // Bankprovision auf den Gewinn
  const auszahlung = { spieler: 1, bank: 1, unentschieden: 8 };
  const farben = ["♣", "♠", "♥", "♦"];

  function basis(karte) {
    return ((Number(karte) % 52) + 52) % 52;
  }

  // Rang 1 (Ass) bis 13 (König).
  function rang(karte) {
    return basis(karte) % 13 + 1;
  }

  // 0 Kreuz, 1 Pik, 2 Herz, 3 Karo.
  function farbe(karte) {
    return Math.floor(basis(karte) / 13);
  }

  function rot(karte) {
    return farbe(karte) >= 2;
  }

  function rangText(karte) {
    const r = rang(karte);
    if (r === 1) return "A";
    if (r === 11) return "B";
    if (r === 12) return "D";
    if (r === 13) return "K";
    return String(r);
  }

  function kartenName(karte) {
    return rangText(karte) + farben[farbe(karte)];
  }

  // Zählwert: Ass 1, Zwei bis Neun ihre Zahl, Zehn und Bilder 0.
  function wert(karte) {
    const r = rang(karte);
    return r >= 10 ? 0 : r;
  }

  // Nur die Einerstelle zählt: 7 + 5 = 12 zählt 2.
  function punkte(karten) {
    let summe = 0;
    (karten || []).forEach((k) => { summe += wert(k); });
    return summe % 10;
  }

  function werteText(karten) {
    return (karten || []).map((k) => wert(k)).join(" + ");
  }

  // Offizielle Punto-Banco-Regel für die Spieler-Hand: Naturel (8/9) steht,
  // 0 bis 5 ziehen eine dritte Karte, 6 und 7 bleiben stehen.
  function spielerZieht(spielerP, bankP) {
    if (spielerP >= 8 || bankP >= 8) return false;
    return spielerP <= 5;
  }

  // Zieht die Bank? dritte ist der Wert der dritten Spieler-Karte, -1 wenn
  // der Spieler nur zwei Karten hat (stehen geblieben ist).
  // Tableau: 0–2 immer, 3 außer 8, 4 bei 2–7, 5 bei 4–7, 6 bei 6–7, 7 nie.
  function bankZieht(bankP, dritte) {
    if (bankP >= 8) return false;
    if (dritte < 0) return bankP <= 5;
    if (bankP <= 2) return true;
    if (bankP === 3) return dritte !== 8;
    if (bankP === 4) return dritte >= 2 && dritte <= 7;
    if (bankP === 5) return dritte >= 4 && dritte <= 7;
    if (bankP === 6) return dritte === 6 || dritte === 7;
    return false;
  }

  // Ausgang der Runde: "spieler", "bank" oder "unentschieden".
  function ausgang(spielerP, bankP) {
    if (spielerP > bankP) return "spieler";
    if (bankP > spielerP) return "bank";
    return "unentschieden";
  }

  // 5 % Bankprovision auf den Gewinn, auf ganze Cent abgerundet.
  function provision(einsatz) {
    return Math.floor((Number(einsatz) || 0) * provisionProzent / 100);
  }

  // Auszahlung eines Einsatzes. Rückgabe: Ausgang aus Sicht des Spielers
  // (gewonnen, verloren, gleichstand), Netto-Gewinn (negativ = Verlust) und
  // Provision. Der Einsatz selbst wird bei Gewinn/Gleichstand zurückgezahlt.
  function gewinn(ziel, einsatz, ergebnis) {
    const betrag = Math.max(0, Math.round(Number(einsatz) || 0));
    if (ergebnis === "unentschieden") {
      if (ziel === "unentschieden") {
        return { ausgang: "gewonnen", netto: betrag * auszahlung.unentschieden, provision: 0 };
      }
      return { ausgang: "gleichstand", netto: 0, provision: 0 };
    }
    if (ziel === ergebnis) {
      if (ziel === "bank") {
        const p = provision(betrag);
        return { ausgang: "gewonnen", netto: betrag - p, provision: p };
      }
      return { ausgang: "gewonnen", netto: betrag, provision: 0 };
    }
    return { ausgang: "verloren", netto: -betrag, provision: 0 };
  }

  // Rechnet eine ganze Runde mit vorgegebenen Karten nach. naechste()
  // liefert die nächste Karte aus dem Schuh (nur aufgerufen, wenn gezogen
  // wird). So lassen sich alle Ziehungsfälle mit festen Karten prüfen.
  function spiele(spielerKarten, bankKarten, naechste) {
    const s = (spielerKarten || []).slice();
    const b = (bankKarten || []).slice();
    const verlauf = [];
    const liste = (karten) => karten.map(kartenName).join(" ");
    verlauf.push("Spieler: " + liste(s) + " = " + punkte(s) + " Punkte");
    verlauf.push("Bank: " + liste(b) + " = " + punkte(b) + " Punkte");
    let ps = punkte(s);
    let pb = punkte(b);
    if (ps >= 8 || pb >= 8) {
      verlauf.push(ps >= 8 && pb >= 8 ? "Naturel auf beiden Seiten – keine dritte Karte."
        : (ps >= 8 ? "Naturel beim Spieler – keine dritte Karte." : "Naturel bei der Bank – keine dritte Karte."));
    } else {
      if (spielerZieht(ps, pb)) {
        const k = naechste();
        s.push(k);
        verlauf.push("Spieler zieht " + kartenName(k) + " – nun " + punkte(s) + " Punkte.");
      } else {
        verlauf.push("Spieler steht bei " + ps + ".");
      }
      const dritte = s.length >= 3 ? wert(s[2]) : -1;
      if (bankZieht(pb, dritte)) {
        const k = naechste();
        b.push(k);
        verlauf.push("Bank zieht " + kartenName(k) + " – nun " + punkte(b) + " Punkte.");
      } else {
        verlauf.push("Bank bleibt bei " + pb + " stehen.");
      }
    }
    ps = punkte(s);
    pb = punkte(b);
    const aus = ausgang(ps, pb);
    verlauf.push(aus === "spieler" ? "Spieler gewinnt " + ps + ":" + pb + "."
      : (aus === "bank" ? "Bank gewinnt " + pb + ":" + ps + "." : "Gleichstand " + ps + ":" + pb + "."));
    return {
      spielerKarten: s,
      bankKarten: b,
      spielerPunkte: ps,
      bankPunkte: pb,
      ausgang: aus,
      verlauf
    };
  }

  return {
    kasse, schritt, pakete, provisionProzent, auszahlung, farben,
    basis, rang, farbe, rot, rangText, kartenName, wert, punkte, werteText,
    spielerZieht, bankZieht, ausgang, provision, gewinn, spiele
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = BaccaraRegeln;
