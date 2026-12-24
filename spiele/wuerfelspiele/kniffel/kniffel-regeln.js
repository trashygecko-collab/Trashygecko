/* Kniffel – Regeln an einer Stelle.

   Eine Quelle für die Zahlen: Punkte, oberer Block, Bonus und Feldwahl.
   Der Prüfvektor kniffel-vektor.json hält sie fest; arbeit/kniffel_regeln_pruefen.js
   vergleicht ihn mit diesem Modul, spiele/connector/kniffel_vektor_test.go mit
   dem, was der Server noch rechnet (Feldreihenfolge, Höchstwert, oberer
   Block, offene Felder, Gesamt).

   Die Seite benutzt nur dieses Modul: Anzeige, lokale Partie, Bots und die
   Online-Rückmeldung. */
(function (root) {
  "use strict";

  /* Reihenfolge wie im Server (kniffelCategories): sie entscheidet bei
     Gleichstand, welches Feld gewählt wird. */
  const KATEGORIEN = [
    { id: "ones", name: "Einser", gruppe: "OBERER BLOCK" },
    { id: "twos", name: "Zweier", gruppe: "" },
    { id: "threes", name: "Dreier", gruppe: "" },
    { id: "fours", name: "Vierer", gruppe: "" },
    { id: "fives", name: "Fünfer", gruppe: "" },
    { id: "sixes", name: "Sechser", gruppe: "" },
    { id: "three", name: "Dreierpasch", gruppe: "UNTERER BLOCK" },
    { id: "four", name: "Viererpasch", gruppe: "" },
    { id: "full", name: "Full House", gruppe: "" },
    { id: "small", name: "Kleine Straße", gruppe: "" },
    { id: "large", name: "Große Straße", gruppe: "" },
    { id: "kniffel", name: "Kniffel", gruppe: "" },
    { id: "chance", name: "Chance", gruppe: "" }
  ];

  const AUGEN = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6 };

  function summe(w) {
    let s = 0;
    for (const v of w) s += v;
    return s;
  }

  function summeAuge(w, auge) {
    let n = 0;
    for (const v of w) if (v === auge) n++;
    return n * auge;
  }

  function gleichMindestens(w, anzahl) {
    let bestes = 0;
    for (let auge = 1; auge <= 6; auge++) {
      let n = 0;
      for (const v of w) if (v === auge) n++;
      if (n > bestes) bestes = n;
    }
    return bestes >= anzahl;
  }

  /* Full House: genau zwei verschiedene Augenzahlen, drei und zwei. */
  function fullHouse(w) {
    const zahlen = [];
    for (let auge = 1; auge <= 6; auge++) {
      let n = 0;
      for (const v of w) if (v === auge) n++;
      if (n > 0) zahlen.push(n);
    }
    if (zahlen.length !== 2) return false;
    return (zahlen[0] === 3 && zahlen[1] === 2) || (zahlen[0] === 2 && zahlen[1] === 3);
  }

  /* Straße: die längste Folge aufeinanderfolgender Augenzahlen. */
  function strasse(w, braucht) {
    const da = [false, false, false, false, false, false, false];
    for (const v of w) if (v >= 1 && v <= 6) da[v] = true;
    let bestes = 0;
    let lauf = 0;
    for (let auge = 1; auge <= 6; auge++) {
      if (da[auge]) {
        lauf++;
        if (lauf > bestes) bestes = lauf;
      } else {
        lauf = 0;
      }
    }
    return bestes >= braucht;
  }

  function punkte(id, w) {
    switch (id) {
      case "ones":
      case "twos":
      case "threes":
      case "fours":
      case "fives":
      case "sixes":
        return summeAuge(w, AUGEN[id]);
      case "three":
        return gleichMindestens(w, 3) ? summe(w) : 0;
      case "four":
        return gleichMindestens(w, 4) ? summe(w) : 0;
      case "full":
        return fullHouse(w) ? 25 : 0;
      case "small":
        return strasse(w, 4) ? 30 : 0;
      case "large":
        return strasse(w, 5) ? 40 : 0;
      case "kniffel":
        return gleichMindestens(w, 5) ? 50 : 0;
      case "chance":
        return summe(w);
    }
    return 0;
  }

  function wert(scores, id) {
    const v = scores ? scores[id] : null;
    return v == null ? 0 : v;
  }

  function obererTeil(scores) {
    let s = 0;
    for (let i = 0; i < 6; i++) s += wert(scores, KATEGORIEN[i].id);
    return s;
  }

  /* Gesamt wie kniffelTotal: oberer Block + Zusatzboni, ab 63 im oberen
     Block 35 Bonus, dazu der untere Block. */
  function gesamt(scores, kniffelBonus) {
    const oben = obererTeil(scores);
    let s = oben + (Number(kniffelBonus) || 0);
    if (oben >= 63) s += 35;
    for (let i = 6; i < KATEGORIEN.length; i++) s += wert(scores, KATEGORIEN[i].id);
    return s;
  }

  function offen(scores) {
    let n = 0;
    for (const k of KATEGORIEN) if (!scores || scores[k.id] == null) n++;
    return n;
  }

  /* 100 Punkte, wenn nach einem gewerteten Kniffel (50) wieder fünf gleiche
     fallen und das Feld nicht „kniffel“ selbst ist. */
  function zusatzBonus(scores, kategorieId, w) {
    if (kategorieId === "kniffel") return 0;
    if (!scores || scores.kniffel == null || scores.kniffel !== 50) return 0;
    return gleichMindestens(w, 5) ? 100 : 0;
  }

  /* Ohne Ansage: das offene Feld mit den meisten Punkten. Bei Gleichstand das
     erste in der Reihenfolge – genau wie im Server. */
  function bestesFeld(scores, w) {
    let feld = "";
    let besterWert = -1;
    for (const k of KATEGORIEN) {
      if (scores && scores[k.id] != null) continue;
      const p = punkte(k.id, w);
      if (p > besterWert) {
        besterWert = p;
        feld = k.id;
      }
    }
    return feld;
  }

  /* Beim Streichen: das offene Feld, das am wenigsten bringt. */
  function schlechtestesFeld(scores, w) {
    let feld = "";
    let kleinsterWert = -1;
    for (const k of KATEGORIEN) {
      if (scores && scores[k.id] != null) continue;
      const p = punkte(k.id, w);
      if (kleinsterWert < 0 || p < kleinsterWert) {
        kleinsterWert = p;
        feld = k.id;
      }
    }
    return feld;
  }

  root.KniffelRegeln = Object.freeze({
    KATEGORIEN: KATEGORIEN,
    punkte: punkte,
    summe: summe,
    gleichMindestens: gleichMindestens,
    fullHouse: fullHouse,
    strasse: strasse,
    obererTeil: obererTeil,
    gesamt: gesamt,
    offen: offen,
    zusatzBonus: zusatzBonus,
    bestesFeld: bestesFeld,
    schlechtestesFeld: schlechtestesFeld
  });
})(typeof window !== "undefined" ? window : globalThis);
