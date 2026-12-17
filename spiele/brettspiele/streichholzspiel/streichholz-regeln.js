/* Regeln für das Streichholzspiel (21 Hölzer), gemeinsam für Seite und Server.
   21 Hölzer liegen aus. Abwechselnd nimmt ein Spieler 1 bis 3 Hölzer. Wer das
   letzte Holz nimmt, verliert. Reine Rechnung, keine Anzeige, kein Netz. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.StreichholzRegeln = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TOTAL = 21;
  const MAX = 3;

  function andere(farbe) {
    return farbe === "red" ? "blue" : "red";
  }

  /* Darf dieser Spieler jetzt so viele Hölzer nehmen? */
  function erlaubt(anzahl, rest, max) {
    const n = Number(anzahl);
    const m = max === undefined ? MAX : Number(max);
    return Number.isInteger(n) && m >= 1 && n >= 1 && n <= m && n <= rest;
  }

  /* Ein Zug: neuer Rest, wer danach dran ist, und ob die Partie endet. */
  function nehmen(rest, anzahl, farbe, letzter, max) {
    const n = Number(anzahl);
    if (!erlaubt(n, rest, max)) return null;
    const restNeu = rest - n;
    if (restNeu === 0) {
      const gewinnt = letzter === "gewinnt";
      return {
        rest: 0, naechste: farbe, beendet: true,
        verlierer: gewinnt ? andere(farbe) : farbe,
        sieger: gewinnt ? farbe : andere(farbe)
      };
    }
    return { rest: restNeu, naechste: andere(farbe), beendet: false, verlierer: "", sieger: "" };
  }

  return { TOTAL: TOTAL, MAX: MAX, erlaubt: erlaubt, nehmen: nehmen };
});
