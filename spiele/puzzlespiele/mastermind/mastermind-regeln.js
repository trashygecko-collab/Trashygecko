/* ===========================================================================
   MASTERMIND – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Ein Code aus vier Farben (0 … farben−1), Farben dürfen sich wiederholen.
   Farben heißen „red“ und „blue“ (wie im Server); die Seite führt Plätze 0/1.

   Der Server (mastermind.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, lokale Partie, Solo und Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  var PLATZ = 4;

  function andere(farbe) { return farbe === "red" ? "blue" : "red"; }

  /* Rate gegen Code: schwarze Treffer sitzen richtig, weiße Treffer haben die
     richtige Farbe an falscher Stelle. Jede Farbe zählt nur so oft, wie sie im
     Code noch übrig ist. */
  function werten(rate, code) {
    var schwarz = 0, restRate = [], restCode = [];
    for (var i = 0; i < PLATZ; i++) {
      if (rate[i] === code[i]) schwarz++;
      else { restRate.push(rate[i]); restCode.push(code[i]); }
    }
    var weiss = 0, zaehler = {};
    restCode.forEach(function (c) { zaehler[c] = (zaehler[c] || 0) + 1; });
    restRate.forEach(function (r) { if (zaehler[r] > 0) { weiss++; zaehler[r]--; } });
    return { schwarz: schwarz, weiss: weiss, geknackt: schwarz === PLATZ };
  }

  /* Geheimer Code: vier Zahlen von 0 bis farben−1. Die Zufallsquelle lässt
     sich austauschen, damit der Testvektor feste Werte bekommt. */
  function zufallsCode(farben, zufall) {
    var rnd = zufall || Math.random;
    var code = [];
    for (var i = 0; i < PLATZ; i++) code.push(Math.floor(rnd() * farben));
    return code;
  }

  /* Wer ist nach diesem Versuch dran? Wer keine Versuche mehr hat, setzt aus. */
  function naechster(farbe, zuege, max) {
    var gegner = andere(farbe);
    return zuege[gegner] >= max ? farbe : gegner;
  }

  /* Bei aufgebrauchten Versuchen: bestes Einzelergebnis zählt. Ist es gleich,
     gewinnt, wer überhaupt geraten hat, sonst unentschieden. */
  function bester(rot, blau) {
    function best(rows) {
      var b = -1;
      rows.forEach(function (r) { if (r.schwarz > b) b = r.schwarz; });
      return b;
    }
    var bRot = best(rot), bBlau = best(blau);
    if (bRot > bBlau) return "red";
    if (bBlau > bRot) return "blue";
    if (rot.length > 0 && blau.length === 0) return "red";
    if (blau.length > 0 && rot.length === 0) return "blue";
    return "draw";
  }

  var A = {
    werten: werten,
    zufallsCode: zufallsCode,
    naechster: naechster,
    bester: bester
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.MastermindRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
