/* Regeln für Arschloch – Werte, was gelegt werden darf, Kartentausch und
   Rangnamen. Kein Spielstand. Die Hände sind geheim, darum bleibt der Server
   der Schiedsrichter: Er prüft die Züge selbst (arschPlayable, arschAktion in
   arschloch.go). Diese Datei rechnet dieselben Regeln für die Anzeige und die
   lokale Partie; der gemeinsame Prüfvektor (arschloch-vektor.json) hält beide
   Fassungen gleich. */
const ArschlochRegeln = (() => {
  // Wert und Rang jeder Karte; Ass ist am höchsten.
  const werte = [["2", 2], ["3", 3], ["4", 4], ["5", 5], ["6", 6], ["7", 7],
    ["8", 8], ["9", 9], ["10", 10], ["B", 11], ["D", 12], ["K", 13], ["A", 14]];
  const maxStich = 4; // höchstens vier gleiche Karten auf einmal

  // Indizes, die jetzt gelegt werden dürfen. need 0 heißt: neuer Stich, alles
  // ist erlaubt. Sonst genau so viele Karten wie im Stich und ein höherer Wert.
  function erlaubt(hand, need, trickRang) {
    const h = Array.isArray(hand) ? hand : [];
    const out = [];
    if (!need) {
      for (let i = 0; i < h.length; i++) out.push(i);
      return out;
    }
    const gruppen = {};
    for (let i = 0; i < h.length; i++) {
      const r = h[i].r;
      (gruppen[r] = gruppen[r] || []).push(i);
    }
    Object.keys(gruppen).forEach((r) => {
      if (Number(r) > trickRang && gruppen[r].length >= need) out.push(...gruppen[r]);
    });
    return out.sort((a, b) => a - b);
  }

  // Grund, warum eine Auswahl nicht auf den Stich passt; "" heißt: passt.
  function stichFehler(anzahl, rang, need, trickRang) {
    if (!anzahl) return "leer";
    if (need) {
      if (anzahl !== need) return "anzahl";
      if (rang <= trickRang) return "rang";
      return "";
    }
    return anzahl > maxStich ? "zu-viele" : "";
  }

  // Kartentausch nach der Runde: Präsident und Arschloch tauschen zwei Karten
  // (bei drei Spielern eine), Vizepräsident und Vize-Arschloch eine.
  function tauschPaare(n) {
    const paare = [{ oben: 1, unten: n, anzahl: n === 3 ? 1 : 2 }];
    if (n >= 4) paare.push({ oben: 2, unten: n - 1, anzahl: 1 });
    return paare;
  }

  // Name eines Platzes; bei drei Spielern ist Platz 2 Vizepräsident.
  function rangName(rang, n) {
    if (rang === 1) return "Präsident";
    if (rang === 2) return "Vizepräsident";
    if (rang === n) return "Arschloch";
    if (rang === n - 1) return "Vize-Arschloch";
    return "Bürger";
  }

  return { werte, maxStich, erlaubt, stichFehler, tauschPaare, rangName };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ArschlochRegeln;
