/* Cabo-Bot: entscheidet nur aus der eigenen Sicht (sicht()). Er liest keine
   fremden Karten. Ein Aufruf liefert genau eine Aktion; die Oberfläche führt
   sie aus und fragt danach neu. */
const CaboBot = (() => {
  "use strict";
  const R = typeof require === "function" ? require("./regeln.js") : CaboRegeln;
  function bekannt(s) { return s.hand.filter(h => !h.leer && h.wert !== null); }
  function unbekannt(s) { return s.hand.filter(h => !h.leer && h.wert === null); }
  function hoechste(s) {
    let best = null;
    for (const h of bekannt(s)) if (!best || h.wert > best.wert) best = h;
    return best;
  }
  function zufallPose(s, rnd) {
    const da = s.hand.filter(h => !h.leer);
    return da.length ? da[Math.floor(rnd() * da.length)].pos : 0;
  }
  function gegnerKarten(s) {
    const a = [];
    for (const p of s.spieler) {
      if (p.sitz === s.sitz) continue;
      for (const k of p.karten) if (!k.leer) a.push({ sitz: p.sitz, pos: k.pos, wert: k.wert });
    }
    return a;
  }
  function unbekanntesZiel(s, rnd) {
    const a = gegnerKarten(s).filter(k => k.wert === null);
    return a.length ? a[Math.floor(rnd() * a.length)] : null;
  }
  // Gruppen gleicher bekannter Werte: ein Satz lohnt, wenn die Karten
  // zusammen mehr Punkte haben als die gezogene Karte.
  function satzKandidat(s, gezogen) {
    const gruppen = {};
    for (const h of bekannt(s)) (gruppen[h.wert] = gruppen[h.wert] || []).push(h.pos);
    let best = null;
    for (const w in gruppen) {
      const pos = gruppen[w];
      if (pos.length < 2) continue;
      if (Number(w) * pos.length <= gezogen) continue;
      if (!best || pos.length > best.length) best = pos.slice();
    }
    return best;
  }

  function entscheide(g, sitz, rnd) {
    const zufall = rnd || Math.random;
    const s = R.sicht(g, sitz);
    if (s.phase === "anschauen") {
      const frei = unbekannt(s);
      return { art: "anschauen", pos: frei.length ? frei[Math.floor(zufall() * frei.length)].pos : zufallPose(s, zufall) };
    }
    if (s.phase !== "aktiv" || s.zug !== sitz) return null;
    const stufe = g.spieler[sitz].stufe || "mittel";
    const leicht = stufe === "leicht";
    const schwer = stufe === "schwer";

    if (!s.gezogen) {
      if (s.darfCabo) {
        const offen = bekannt(s);
        const offenSumme = offen.reduce((a, h) => a + h.wert, 0);
        // Vier bekannte Karten sind eine gute Schätzung; drei reichen bei
        // sehr niedriger Summe. Nach 60 Zügen ruft jeder, damit keine Runde
        // ohne Cabo endlos läuft (eine Partie darf nicht hängen).
        if (offen.length === 4 && offenSumme <= (schwer ? 12 : 11)) return { art: "cabo" };
        if (offen.length === 3 && offenSumme <= (schwer ? 8 : 6)) return { art: "cabo" };
        if (s.zuege > 60) return { art: "cabo" };
        if (s.zuege > 36 && offen.length >= 3 && offenSumme <= 14) return { art: "cabo" };
      }
      const oben = s.ablageOben;
      const hoch = hoechste(s);
      if (oben !== null && hoch && hoch.wert >= oben + 3 && oben <= 4) return { art: "vonAblage" };
      return { art: "ziehen" };
    }

    const w = s.gezogen.wert;
    const quelle = s.gezogen.quelle;
    if (leicht && zufall() < 0.3 && quelle === "stapel") return { art: "abwerfen" };

    if (quelle === "stapel") {
      const satz = satzKandidat(s, w);
      if (satz && (!leicht || zufall() < 0.6)) return { art: "satz", plaetze: satz };
    }

    const hoch = hoechste(s);
    const offen = unbekannt(s);

    if (quelle === "ablage") {
      if (hoch) return { art: "tauschen", pos: hoch.pos };
      if (offen.length) return { art: "tauschen", pos: offen[0].pos };
      return { art: "tauschen", pos: zufallPose(s, zufall) };
    }

    if (w === 7 || w === 8) {
      if (hoch && hoch.wert > w + 1) return { art: "tauschen", pos: hoch.pos };
      if (offen.length) return { art: "peek", pos: offen[0].pos };
      return { art: "abwerfen" };
    }
    if (w === 9 || w === 10) {
      if (hoch && hoch.wert > w + 1) return { art: "tauschen", pos: hoch.pos };
      const z = unbekanntesZiel(s, zufall);
      if (z) return { art: "spy", ziel: z.sitz, pos: z.pos };
      return { art: "abwerfen" };
    }
    if (w === 11 || w === 12) {
      if (hoch && hoch.wert >= 6) {
        const z = unbekanntesZiel(s, zufall);
        if (z) return { art: "swap", ziel: z.sitz, pos: hoch.pos, pos2: z.pos };
      }
      return { art: "abwerfen" };
    }
    if (hoch && hoch.wert > w + 2) return { art: "tauschen", pos: hoch.pos };
    if (offen.length && w <= 5) return { art: "tauschen", pos: offen[0].pos };
    return { art: "abwerfen" };
  }

  // Führt eine Entscheidung im Regelwerk aus (für Tests und die Oberfläche).
  function ausfuehren(g, sitz, a, rnd) {
    if (!a) return { ok: false, fehler: "keine Aktion" };
    if (a.art === "anschauen") return R.anschauen(g, sitz, a.pos);
    if (a.art === "ziehen") return R.ziehen(g, sitz);
    if (a.art === "vonAblage") return R.vonAblage(g, sitz);
    if (a.art === "tauschen") return R.tauschen(g, sitz, a.pos);
    if (a.art === "abwerfen") return R.abwerfen(g, sitz);
    if (a.art === "satz") return R.satz(g, sitz, a.plaetze);
    if (a.art === "peek") return R.aktion(g, sitz, "peek", -1, a.pos, -1);
    if (a.art === "spy") return R.aktion(g, sitz, "spy", a.ziel, a.pos, -1);
    if (a.art === "swap") return R.aktion(g, sitz, "swap", a.ziel, a.pos, a.pos2);
    if (a.art === "cabo") return R.cabo(g, sitz);
    return { ok: false, fehler: "unbekannt" };
  }

  return { entscheide, ausfuehren };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CaboBot;
if (typeof window !== "undefined") window.CaboBot = CaboBot;
