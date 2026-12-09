/* Domino: gemeinsame Regeln für Seite und Server.
   Zustand: { kette:[[a,b]], enden:[links,rechts], vorrat:[[a,b]],
              haende:[[[a,b],…]], zug, punkte:[], runden:[], status, gewinner } */
(function (global) {
  "use strict";
  const AUGEN = 6;

  // Alle 28 Steine des Doppelsechs-Satzes.
  function satz() {
    const alle = [];
    for (let a = 0; a <= AUGEN; a++) for (let b = a; b <= AUGEN; b++) alle.push([a, b]);
    return alle;
  }

  // Zwei Steine sind gleich, auch wenn die Hälften getauscht sind.
  function gleich(a, b) {
    return (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
  }

  function sortiert(hand) {
    return hand.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }

  function augenSumme(hand) {
    return hand.reduce((s, k) => s + k[0] + k[1], 0);
  }

  // Ein Stein passt, wenn die Kette leer ist oder eine Hälfte an ein Ende passt.
  function passtAn(sp, stein) {
    if (!sp.kette.length) return true;
    return sp.enden.some((e) => stein[0] === e || stein[1] === e);
  }

  function kannLegen(sp, sitz) {
    return sp.haende[sitz].some((k) => passtAn(sp, k));
  }

  // Seiten, an die der Stein passt; ohne Kette nur rechts.
  function seiten(sp, stein) {
    if (!sp.kette.length) return ["rechts"];
    const aus = [];
    if (stein[0] === sp.enden[0] || stein[1] === sp.enden[0]) aus.push("links");
    if (stein[0] === sp.enden[1] || stein[1] === sp.enden[1]) aus.push("rechts");
    return aus;
  }

  function naechster(sp) {
    sp.zug = (sp.zug + 1) % sp.haende.length;
  }

  // Runde schließen. gewinner < 0 heißt gesperrt: die kleinere Augensumme gewinnt.
  function beenden(sp, gewinner) {
    sp.status = "ende";
    if (gewinner < 0) {
      let best = -1, bestAugen = 0, unentschieden = false;
      sp.haende.forEach((hand, i) => {
        const a = augenSumme(hand);
        if (best < 0 || a < bestAugen) { best = i; bestAugen = a; unentschieden = false; }
        else if (a === bestAugen) unentschieden = true;
      });
      if (unentschieden) { sp.gewinner = -1; return { gewinner: -1, punkte: 0, unentschieden: true }; }
      gewinner = best;
    }
    const punkte = sp.haende.reduce((s, hand, i) => (i === gewinner ? s : s + augenSumme(hand)), 0);
    sp.punkte[gewinner] += punkte;
    sp.runden[gewinner] += 1;
    sp.gewinner = gewinner;
    return { gewinner, punkte, unentschieden: false };
  }

  // Stein anlegen; liefert { ok, ende } oder { fehler }.
  function legen(sp, sitz, stein, seite) {
    if (sp.status !== "spiel") return { fehler: "Gerade läuft keine Runde." };
    if (sitz !== sp.zug) return { fehler: "Du bist nicht an der Reihe." };
    const i = sp.haende[sitz].findIndex((k) => gleich(k, stein));
    if (i < 0) return { fehler: "Dieser Stein ist nicht auf deiner Hand." };
    const moeglich = seiten(sp, stein);
    if (!moeglich.length) return { fehler: "Dieser Stein passt an keine Seite." };
    if (seite && !moeglich.includes(seite)) {
      return { fehler: "Dieser Stein passt nicht an die " + (seite === "links" ? "linke" : "rechte") + " Seite." };
    }
    if (!seite) seite = moeglich.includes("rechts") ? "rechts" : "links";
    const hand = sp.haende[sitz];
    hand.splice(i, 1);
    if (!sp.kette.length) {
      sp.kette.push([stein[0], stein[1]]);
      sp.enden = [stein[0], stein[1]];
    } else if (seite === "links") {
      const neu = stein[1] === sp.enden[0] ? [stein[0], stein[1]] : [stein[1], stein[0]];
      sp.kette.unshift(neu);
      sp.enden[0] = neu[0];
    } else {
      const neu = stein[0] === sp.enden[1] ? [stein[0], stein[1]] : [stein[1], stein[0]];
      sp.kette.push(neu);
      sp.enden[1] = neu[1];
    }
    if (!hand.length) { beenden(sp, sitz); return { ok: true, ende: true }; }
    naechster(sp);
    return { ok: true, ende: false };
  }

  // Stein ziehen; passt er nicht, geht der Zug weiter.
  function ziehen(sp, sitz) {
    if (sp.status !== "spiel") return { fehler: "Gerade läuft keine Runde." };
    if (sitz !== sp.zug) return { fehler: "Du bist nicht an der Reihe." };
    if (kannLegen(sp, sitz)) return { fehler: "Du kannst noch legen." };
    if (!sp.vorrat.length) return { fehler: "Der Vorrat ist leer – bitte passen." };
    const stein = sp.vorrat.shift();
    sp.haende[sitz] = sortiert(sp.haende[sitz].concat([stein]));
    const passt = passtAn(sp, stein);
    if (!passt) naechster(sp);
    return { ok: true, stein, passt };
  }

  // Passen, wenn kein Stein passt und der Vorrat leer ist. Danach kann die Runde gesperrt sein.
  function passen(sp, sitz) {
    if (sp.status !== "spiel") return { fehler: "Gerade läuft keine Runde." };
    if (sitz !== sp.zug) return { fehler: "Du bist nicht an der Reihe." };
    if (kannLegen(sp, sitz)) return { fehler: "Du kannst noch legen." };
    if (sp.vorrat.length) return { fehler: "Du musst erst ziehen." };
    naechster(sp);
    const blockiert = !sp.haende.some((_, i) => kannLegen(sp, i));
    if (blockiert) beenden(sp, -1);
    return { ok: true, blockiert };
  }

  const api = { satz, gleich, sortiert, passtAn, kannLegen, seiten, beenden, legen, ziehen, passen };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.DominoRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
