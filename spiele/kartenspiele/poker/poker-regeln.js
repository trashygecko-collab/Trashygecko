/* Regeln für Poker – nur die Bewertung der Karten, kein Spielstand.
   Die Hände der Mitspieler bleiben bis zum Showdown geheim, darum bleibt der
   Server der Schiedsrichter: Er wertet die Hände selbst (pokerWert5,
   pokerBest in poker.go). Diese Datei rechnet dieselben Zahlen für die
   Anzeige und die lokale Partie; der gemeinsame Prüfvektor (poker-vektor.json)
   hält beide Fassungen gleich. */
const PokerRegeln = (() => {
  function rang(karte) {
    const r = String(karte || "").charAt(0);
    if (r === "T") return 10;
    if (r === "J") return 11;
    if (r === "Q") return 12;
    if (r === "K") return 13;
    if (r === "A") return 14;
    return Number(r) || 0;
  }

  // Bewertet genau fünf Karten. Die Zahl ist wie in poker.go aufgebaut:
  // Kategorie * 16^5 + fünf Stichwerte; sie bleibt unter 2^31.
  function wert5(karten) {
    if (!Array.isArray(karten) || karten.length !== 5) return 0;
    const raenge = [];
    const anzahl = {};
    const farbe = karten[0][1];
    let flush = true;
    karten.forEach((karte) => {
      const r = rang(karte);
      raenge.push(r);
      anzahl[r] = (anzahl[r] || 0) + 1;
      if (karte[1] !== farbe) flush = false;
    });
    raenge.sort((a, b) => b - a);

    let straight = false;
    let hoch = 0;
    if (Object.keys(anzahl).length === 5) {
      if (raenge[0] - raenge[4] === 4) {
        straight = true;
        hoch = raenge[0];
      }
      if (raenge[0] === 14 && raenge[1] === 5) {
        straight = true;
        hoch = 5;
      }
    }

    const gruppen = Object.keys(anzahl).map(Number).sort((a, b) => {
      if (anzahl[a] !== anzahl[b]) return anzahl[b] - anzahl[a];
      return b - a;
    });

    let kategorie = 0;
    let folge = gruppen.slice();
    if (straight && flush) {
      kategorie = 8; folge = [hoch];
    } else if (anzahl[gruppen[0]] === 4) {
      kategorie = 7;
    } else if (anzahl[gruppen[0]] === 3 && gruppen.length > 1 && anzahl[gruppen[1]] === 2) {
      kategorie = 6;
    } else if (flush) {
      kategorie = 5;
    } else if (straight) {
      kategorie = 4; folge = [hoch];
    } else if (anzahl[gruppen[0]] === 3) {
      kategorie = 3;
    } else if (anzahl[gruppen[0]] === 2 && gruppen.length > 1 && anzahl[gruppen[1]] === 2) {
      kategorie = 2;
    } else if (anzahl[gruppen[0]] === 2) {
      kategorie = 1;
    }

    let wert = kategorie;
    for (let i = 0; i < 5; i++) wert = wert * 16 + (folge[i] || 0);
    return wert;
  }

  // Beste Fünf aus bis zu sieben Karten.
  function best(karten) {
    if (!Array.isArray(karten) || karten.length < 5) return 0;
    let beste = 0;
    const n = karten.length;
    for (let a = 0; a < n - 4; a++) {
      for (let b = a + 1; b < n - 3; b++) {
        for (let c = b + 1; c < n - 2; c++) {
          for (let d = c + 1; d < n - 1; d++) {
            for (let e = d + 1; e < n; e++) {
              const wert = wert5([karten[a], karten[b], karten[c], karten[d], karten[e]]);
              if (wert > beste) beste = wert;
            }
          }
        }
      }
    }
    return beste;
  }

  return { rang, wert5, best };
})();
if (typeof module !== "undefined" && module.exports) module.exports = PokerRegeln;
