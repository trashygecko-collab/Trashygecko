/* Domino: gemeinsame Regeln für Seite und Server.
   Klassische Ziehvariante mit Doppelsechs-Satz (28 Steine):
   - 2 Spieler, je 7 Steine, 14 im Vorrat.
   - Höchstes Doppel beginnt, sonst der höchste Stein (Summe, dann Augenzahl).
   - Nur an offene Enden mit gleicher Augenzahl anlegen; links oder rechts.
   - Wer nicht legen kann, zieht einen Stein nach dem anderen, bis ein
     passender kommt; der Zug bleibt beim selben Spieler. Ist der Vorrat leer
     und nichts passt, wird gepasst.
   - Wer zuerst alle Steine weg hat, gewinnt und bekommt die Augen des Gegners.
   - Sind beide blockiert, gewinnt die kleinere Augensumme; Gleichstand ergibt
     keine Punkte.
   Zustand: { kette:[[a,b]], enden:[links,rechts], vorrat:[[a,b]],
              haende:[[[a,b],…]], zug, punkte:[], runden:[], status, gewinner,
              startSitz, startStein, startIndex } */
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
    return !!a && !!b && ((a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]));
  }

  function sortiert(hand) {
    return hand.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }

  function augenSumme(hand) {
    return hand.reduce((s, k) => s + k[0] + k[1], 0);
  }

  function istDoppel(stein) {
    return stein[0] === stein[1];
  }

  // Höchstes Doppel beginnt, sonst der höchste Stein (Summe, dann Augenzahl).
  function eroeffnungFinden(haende) {
    let best = null;
    for (let sitz = 0; sitz < haende.length; sitz++) {
      for (const stein of haende[sitz]) {
        if (!istDoppel(stein)) continue;
        if (!best || stein[0] > best.stein[0]) best = { sitz, stein: [stein[0], stein[1]] };
      }
    }
    if (best) return best;
    for (let sitz = 0; sitz < haende.length; sitz++) {
      for (const stein of haende[sitz]) {
        const summe = stein[0] + stein[1];
        const max = Math.max(stein[0], stein[1]);
        if (!best) { best = { sitz, stein: [stein[0], stein[1]], summe, max }; continue; }
        const bSumme = best.summe !== undefined ? best.summe : best.stein[0] + best.stein[1];
        const bMax = best.max !== undefined ? best.max : Math.max(best.stein[0], best.stein[1]);
        if (summe > bSumme || (summe === bSumme && max > bMax)) {
          best = { sitz, stein: [stein[0], stein[1]], summe, max };
        }
      }
    }
    return best ? { sitz: best.sitz, stein: best.stein } : null;
  }

  // Setzt die Eröffnung für eine neue Runde: Startspieler und erster Stein.
  function startSetzen(sp) {
    const e = eroeffnungFinden(sp.haende);
    if (!e) { sp.startSitz = -1; sp.startStein = null; return null; }
    sp.startSitz = e.sitz;
    sp.startStein = e.stein.slice();
    sp.zug = e.sitz;
    return { sitz: e.sitz, stein: e.stein.slice() };
  }

  // Ein Stein passt grundsätzlich, wenn die Kette leer ist oder eine Hälfte an
  // ein Ende passt. Die Eröffnungsregel prüft passtJetzt().
  function passtAn(sp, stein) {
    if (!sp.kette.length) return true;
    return sp.enden.some((e) => stein[0] === e || stein[1] === e);
  }

  // Passt der Stein für den aktuellen Zug (inklusive Eröffnungsregel)?
  function passtJetzt(sp, sitz, stein) {
    if (!sp.kette.length) {
      if (sp.startSitz !== undefined && sp.startSitz >= 0) {
        return sitz === sp.startSitz && !!sp.startStein && gleich(stein, sp.startStein);
      }
      return true;
    }
    return passtAn(sp, stein);
  }

  function kannLegen(sp, sitz) {
    if (!sp.haende[sitz]) return false;
    return sp.haende[sitz].some((k) => passtJetzt(sp, sitz, k));
  }

  // Seiten, an die der Stein für den aktuellen Zug passt; ohne Kette nur rechts.
  function seiten(sp, stein) {
    if (!sp.kette.length) {
      if (sp.startSitz !== undefined && sp.startSitz >= 0) {
        if (sp.zug !== sp.startSitz || !sp.startStein || !gleich(stein, sp.startStein)) return [];
      }
      return ["rechts"];
    }
    const aus = [];
    if (stein[0] === sp.enden[0] || stein[1] === sp.enden[0]) aus.push("links");
    if (stein[0] === sp.enden[1] || stein[1] === sp.enden[1]) aus.push("rechts");
    return aus;
  }

  function naechster(sp) {
    sp.zug = (sp.zug + 1) % sp.haende.length;
  }

  // Runde schließen. gewinner < 0 heißt gesperrt: die kleinere Augensumme
  // gewinnt, Gleichstand ergibt keine Punkte.
  function beenden(sp, gewinner) {
    sp.status = "ende";
    if (gewinner < 0) {
      let best = -1, bestAugen = 0, unentschieden = false;
      sp.haende.forEach((hand, i) => {
        const a = augenSumme(hand);
        if (best < 0 || a < bestAugen) { best = i; bestAugen = a; unentschieden = false; }
        else if (a === bestAugen) unentschieden = true;
      });
      if (unentschieden || best < 0) {
        sp.gewinner = -1;
        return { gewinner: -1, punkte: 0, unentschieden: true };
      }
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
    const hand = sp.haende[sitz];
    const i = hand.findIndex((k) => gleich(k, stein));
    if (i < 0) return { fehler: "Dieser Stein ist nicht auf deiner Hand." };
    const moeglich = seiten(sp, stein);
    if (!moeglich.length) {
      if (!sp.kette.length && sp.startSitz !== undefined && sp.startSitz >= 0) {
        if (sitz !== sp.startSitz) return { fehler: "Du bist nicht an der Reihe." };
        return { fehler: "Die Runde beginnt mit " + (sp.startStein ? "[" + sp.startStein[0] + "|" + sp.startStein[1] + "]" : "dem höchsten Stein") + "." };
      }
      return { fehler: "Dieser Stein passt an keine Seite." };
    }
    if (seite && seite !== "links" && seite !== "rechts") return { fehler: "Unbekannte Seite." };
    if (seite && !moeglich.includes(seite)) {
      return { fehler: "Dieser Stein passt nicht an die " + (seite === "links" ? "linke" : "rechte") + " Seite." };
    }
    if (!seite) seite = moeglich.includes("rechts") ? "rechts" : "links";
    hand.splice(i, 1);
    if (!sp.kette.length) {
      sp.kette.push([stein[0], stein[1]]);
      sp.enden = [stein[0], stein[1]];
      sp.startIndex = 0;
    } else if (seite === "links") {
      const neu = stein[1] === sp.enden[0] ? [stein[0], stein[1]] : [stein[1], stein[0]];
      sp.kette.unshift(neu);
      sp.enden[0] = neu[0];
      sp.startIndex = (sp.startIndex || 0) + 1;
    } else {
      const neu = stein[0] === sp.enden[1] ? [stein[0], stein[1]] : [stein[1], stein[0]];
      sp.kette.push(neu);
      sp.enden[1] = neu[1];
    }
    if (!hand.length) { beenden(sp, sitz); return { ok: true, ende: true, seite }; }
    naechster(sp);
    return { ok: true, ende: false, seite };
  }

  // Einen Stein ziehen. Passt er, bleibt der Zug beim selben Spieler und er
  // muss ihn legen. Passt er nicht, darf er weiterziehen (solange Vorrat da
  // ist) oder bei leerem Vorrat passen. Der Zug wechselt hier nie.
  function ziehen(sp, sitz) {
    if (sp.status !== "spiel") return { fehler: "Gerade läuft keine Runde." };
    if (sitz !== sp.zug) return { fehler: "Du bist nicht an der Reihe." };
    if (kannLegen(sp, sitz)) return { fehler: "Du kannst noch legen." };
    if (!sp.vorrat.length) return { fehler: "Der Vorrat ist leer – bitte passen." };
    const stein = sp.vorrat.shift();
    sp.haende[sitz] = sortiert(sp.haende[sitz].concat([stein]));
    const passt = passtJetzt(sp, sitz, stein);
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

  const api = {
    satz, gleich, sortiert, augenSumme, istDoppel, eroeffnungFinden, startSetzen,
    passtAn, passtJetzt, kannLegen, seiten, beenden, legen, ziehen, passen
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.DominoRegeln = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
