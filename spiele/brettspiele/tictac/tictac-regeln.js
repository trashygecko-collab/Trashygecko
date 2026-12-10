/* ===========================================================================
   TIC-TAC-TOE – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Brett: neun Felder, "" leer, "X" und "O" gesetzt (Index 0–8, zeilenweise).
   Der Server (tictactoe.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, Bot und den lokalen Zweierspiel-Modus.
   =========================================================================== */
(function (root) {
  "use strict";

  var REIHEN = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  /* Die Reihe aus drei gleichen Marken oder null. */
  function reihe(brett, marke) {
    for (var i = 0; i < REIHEN.length; i++) {
      var r = REIHEN[i];
      if (brett[r[0]] === marke && brett[r[1]] === marke && brett[r[2]] === marke) return r.slice();
    }
    return null;
  }

  function sieger(brett) {
    if (reihe(brett, "X")) return "X";
    if (reihe(brett, "O")) return "O";
    return "";
  }

  function anzahl(brett) {
    var n = 0;
    for (var i = 0; i < 9; i++) if (brett[i]) n++;
    return n;
  }

  function voll(brett) {
    return anzahl(brett) === 9;
  }

  function gegner(marke) {
    return marke === "X" ? "O" : "X";
  }

  /* Ein Zug: prüft Feld und Belegung, setzt die Marke und sagt, was folgt.
     Rückgabe {ok:false, fehler:"feld"|"belegt"} oder
     {ok:true, brett, sieger, voll, naechste}. */
  function zug(brett, marke, feld) {
    if (typeof feld !== "number" || !Number.isInteger(feld) || feld < 0 || feld > 8) {
      return { ok: false, fehler: "feld" };
    }
    if (brett[feld]) return { ok: false, fehler: "belegt" };
    var neu = brett.slice();
    neu[feld] = marke;
    var s = sieger(neu);
    return { ok: true, brett: neu, sieger: s, voll: !s && voll(neu), naechste: gegner(marke) };
  }

  var A = {
    REIHEN: REIHEN,
    reihe: reihe,
    sieger: sieger,
    anzahl: anzahl,
    zug: zug
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.TicTacRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
