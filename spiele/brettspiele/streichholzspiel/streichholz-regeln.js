/* Regeln für das Streichholzspiel (21 Hölzer), gemeinsam für Seite und Server.
   21 Hölzer liegen aus. Abwechselnd nimmt ein Spieler 1 bis 3 Hölzer. Wer das
   letzte Holz nimmt, verliert. Reine Rechnung, keine Anzeige, kein Netz. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.StreichholzRegeln = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TOTAL = 21;

  function andere(farbe) {
    return farbe === "red" ? "blue" : "red";
  }

  /* Darf dieser Spieler jetzt so viele Hölzer nehmen? */
  function erlaubt(anzahl, rest) {
    const n = Number(anzahl);
    return Number.isInteger(n) && n >= 1 && n <= 3 && n <= rest;
  }

  /* Ein Zug: neuer Rest, wer danach dran ist, und ob die Partie endet. */
  function nehmen(rest, anzahl, farbe) {
    const n = Number(anzahl);
    if (!erlaubt(n, rest)) return null;
    const restNeu = rest - n;
    if (restNeu === 0) {
      return { rest: 0, naechste: farbe, beendet: true, verlierer: farbe, sieger: andere(farbe) };
    }
    return { rest: restNeu, naechste: andere(farbe), beendet: false, verlierer: "", sieger: "" };
  }

  return { TOTAL: TOTAL, erlaubt: erlaubt, nehmen: nehmen };
});
