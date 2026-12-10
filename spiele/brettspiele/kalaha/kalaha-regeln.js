/* ===========================================================================
   KALAHA – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Mulden: 14 Felder. 0–5 sind die Mulden von Rot, 6 das Lager von Rot,
   7–12 die Mulden von Blau, 13 das Lager von Blau.
   Farben heißen „red“ und „blue“ (wie im Server); die Seite führt 0 und 1.

   Der Server (kalaha.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, den lokalen Zweierspiel-Modus und den Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  var MULDEN = 14;

  function lager(farbe) {
    return farbe === "red" ? 6 : 13;
  }

  function gegnerLager(farbe) {
    return farbe === "red" ? 13 : 6;
  }

  function eigeneMulde(index, farbe) {
    if (farbe === "red") return index >= 0 && index <= 5;
    return index >= 7 && index <= 12;
  }

  function gegenueber(index) {
    return 12 - index;
  }

  /* Ist die Seite einer Farbe leer? Dann ist die Partie zu Ende. */
  function seiteLeer(pits, farbe) {
    var von = farbe === "blue" ? 7 : 0;
    for (var i = von; i < von + 6; i++) {
      if (pits[i] !== 0) return false;
    }
    return true;
  }

  /* Ein Zug: Steine verteilen (gegnerisches Lager überspringen), fangen,
     Bonuszug und Ende melden. Das Brett bleibt unverändert. */
  function saeen(pits, farbe, mulde) {
    var neu = pits.slice();
    var steine = neu[mulde];
    neu[mulde] = 0;
    var position = mulde;
    var verteilt = [];

    while (steine > 0) {
      position = (position + 1) % MULDEN;
      if (position === gegnerLager(farbe)) continue;
      neu[position]++;
      verteilt.push(position);
      steine--;
    }

    var gefangen = 0;
    if (eigeneMulde(position, farbe) && neu[position] === 1) {
      var geg = gegenueber(position);
      if (neu[geg] > 0) {
        gefangen = neu[geg] + neu[position];
        neu[lager(farbe)] += gefangen;
        neu[position] = 0;
        neu[geg] = 0;
      }
    }

    return {
      pits: neu,
      ziel: position,
      verteilt: verteilt,
      gefangen: gefangen,
      bonus: position === lager(farbe),
      ende: seiteLeer(neu, "red") || seiteLeer(neu, "blue")
    };
  }

  /* Reste in die Lager räumen und den Sieger bestimmen (am Partieende). */
  function einsammeln(pits) {
    var neu = pits.slice();
    for (var i = 0; i < 6; i++) {
      neu[6] += neu[i];
      neu[i] = 0;
      neu[13] += neu[i + 7];
      neu[i + 7] = 0;
    }
    var rot = neu[6];
    var blau = neu[13];
    return { pits: neu, rot: rot, blau: blau, sieger: rot > blau ? "red" : blau > rot ? "blue" : "draw" };
  }

  var A = {
    lager: lager,
    eigeneMulde: eigeneMulde,
    seiteLeer: seiteLeer,
    saeen: saeen,
    einsammeln: einsammeln
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.KalahaRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
