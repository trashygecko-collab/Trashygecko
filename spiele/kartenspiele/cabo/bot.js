/* Cabo-Bot: entscheidet nur aus der eigenen Sicht (sicht()). Er liest keine
   fremden Karten und keine verdeckten Werte. Ein Aufruf liefert genau eine
   Aktion; die Oberfläche führt sie aus und fragt danach neu.
   Drei Stufen:
   - leicht: einfache Regeln, viel Zufall, nutzt Aktionen selten.
   - mittel: gute Standardheuristik, unbekannte Karten zählen als 6,5.
   - schwer: wägt Aktionen und bekannte gegnerische Karten gegen den
     erwarteten Punktgewinn ab und ruft Cabo vorsichtiger/zielgenauer. */
const CaboBot = (() => {
  "use strict";
  const R = typeof require === "function" ? require("./regeln.js") : CaboRegeln;
  const UNBEKANNT = 6.5;

  function wertErwartet(k) { return k.wert === null ? UNBEKANNT : k.wert; }
  function eigene(s) { return s.hand.filter(h => !h.leer); }
  function eigeneVerdeckt(s) { return s.hand.filter(h => !h.leer && !h.offen); }
  function eigeneUnbekannt(s) { return s.hand.filter(h => !h.leer && h.wert === null); }
  function eigeneUnbekanntVerdeckt(s) { return s.hand.filter(h => !h.leer && !h.offen && h.wert === null); }
  function gegner(s) {
    const a = [];
    for (const p of s.spieler) {
      if (p.sitz === s.sitz) continue;
      for (const k of p.karten) if (!k.leer) a.push({ sitz: p.sitz, pos: k.pos, wert: k.wert, offen: k.offen });
    }
    return a;
  }
  function waehle(arr, zufall) {
    if (!arr.length) return null;
    return arr[Math.floor(zufall() * arr.length) % arr.length];
  }
  function hoechsteBekannte(s) {
    let best = null;
    for (const h of eigene(s)) {
      if (h.wert === null) continue;
      if (!best || h.wert > best.wert) best = h;
    }
    return best;
  }
  function hoechsteErwartete(s) {
    let best = null, bestW = -1;
    for (const h of eigene(s)) {
      const w = wertErwartet(h);
      if (w > bestW) { best = h; bestW = w; }
    }
    return best;
  }
  function zufallsPose(s, zufall) {
    const a = eigene(s);
    return a.length ? waehle(a, zufall).pos : 0;
  }

  // Bester einzelner Austausch gegen die gezogene Karte. Delta = neuer Wert -
  // erwarteter alter Wert; negativ ist besser. Für die Ablage ist auch ein
  // verschlechternder Tausch erlaubt (Zwang), für den Stapel nur mit Gewinn.
  function besteErsetzung(s, w, zufall, stufe) {
    const a = eigene(s);
    if (!a.length) return null;
    if (stufe === "leicht") {
      const bekannt = a.filter(h => h.wert !== null && h.wert > w + 1);
      if (bekannt.length) {
        const z = bekannt.reduce((x, y) => (y.wert > x.wert ? y : x));
        return { ziel: z, delta: w - z.wert };
      }
      const unbekannt = a.filter(h => h.wert === null);
      if (unbekannt.length && w <= 3) {
        const z = waehle(unbekannt, zufall);
        return { ziel: z, delta: w - UNBEKANNT };
      }
      const z = waehle(a, zufall);
      return { ziel: z, delta: w - wertErwartet(z) };
    }
    let best = null;
    for (const h of a) {
      const delta = w - wertErwartet(h);
      if (!best || delta < best.delta) best = { ziel: h, delta };
    }
    return best;
  }

  // Bester Satz aus bekannten eigenen Karten (nur gleiche Werte).
  function satzKandidat(s, w, stufe, zufall) {
    const gruppen = {};
    for (const h of eigene(s)) {
      if (h.wert === null) continue;
      (gruppen[h.wert] = gruppen[h.wert] || []).push(h.pos);
    }
    let best = null;
    for (const wert of Object.keys(gruppen)) {
      const pos = gruppen[wert];
      if (pos.length < 2) continue;
      const summe = Number(wert) * pos.length;
      const gewinn = summe - w;
      if (!best || gewinn > best.gewinn) best = { pos: pos.slice(), gewinn, wert: Number(wert), summe };
    }
    if (!best) return null;
    if (stufe === "leicht") {
      if (best.gewinn >= 4 && zufall() < 0.7) return best;
      return null;
    }
    if (stufe === "mittel") return best.gewinn > 0 ? best : null;
    return best.gewinn > 0 ? best : null;
  }

  // Bester blinder Tausch: eigene hohe Karte gegen möglichst niedrige Karte
  // eines Gegners. Bekannte gegnerische Karten werden bevorzugt.
  function tauschKandidat(s, stufe, zufall) {
    const meine = eigene(s);
    if (!meine.length) return null;
    const gk = gegner(s);
    if (!gk.length) return null;
    let eigeneKarte;
    if (stufe === "leicht") {
      eigeneKarte = hoechsteBekannte(s);
      if (!eigeneKarte || eigeneKarte.wert < 9) return null;
    } else {
      eigeneKarte = hoechsteErwartete(s);
    }
    let ziel;
    if (stufe === "leicht") {
      const verdeckt = gk.filter(k => !k.offen);
      ziel = waehle(verdeckt.length ? verdeckt : gk, zufall);
    } else {
      // Niedrigster erwarteter Wert; bekannte niedrige Karten schlagen
      // unbekannte Karten, bekannte hohe Karten werden gemieden.
      let bestW = Infinity;
      for (const k of gk) {
        const w = k.wert === null ? UNBEKANNT : k.wert;
        if (w < bestW) { bestW = w; ziel = k; }
      }
      if (stufe === "mittel") {
        // Mittel nutzt bekannte Ziele, weicht aber unbekannten hohen Risiken
        // eher aus; nur bei klarem Gewinn.
        if (!ziel || bestW > wertErwartet(eigeneKarte) - 1.5) return null;
      } else if (!ziel || bestW > wertErwartet(eigeneKarte) - 1) {
        return null;
      }
    }
    if (!ziel) return null;
    const gewinn = wertErwartet(eigeneKarte) - (ziel.wert === null ? UNBEKANNT : ziel.wert);
    if (gewinn <= 0) return null;
    return { ziel, eigeneKarte, gewinn };
  }

  function infoZielEigen(s) {
    const a = eigeneUnbekanntVerdeckt(s);
    return a.length ? a[0] : null;
  }
  function infoZielGegner(s, zufall) {
    const a = gegner(s).filter(k => !k.offen && k.wert === null);
    return a.length ? waehle(a, zufall) : null;
  }

  function caboPruefen(s, stufe, zufall) {
    if (!s.darfCabo) return false;
    const meine = eigene(s);
    if (!meine.length) return false;
    const bekannt = meine.filter(h => h.wert !== null);
    const unbekannt = meine.filter(h => h.wert === null);
    const bekanntSumme = bekannt.reduce((a, h) => a + h.wert, 0);
    const schaetzung = bekanntSumme + unbekannt.length * UNBEKANNT;
    const n = s.spieler.length;
    const rest = s.stapel;

    if (stufe === "leicht") {
      if (unbekannt.length === 0 && bekanntSumme <= (n === 2 ? 11 : 9)) return true;
      if (unbekannt.length <= 1 && schaetzung <= 12 && zufall() < 0.3) return true;
      if (rest <= 4 && unbekannt.length <= 1 && schaetzung <= 13 && zufall() < 0.35) return true;
      return false;
    }
    if (stufe === "mittel") {
      const schwelle = n === 2 ? 14 : n === 3 ? 12.5 : 11.5;
      if (unbekannt.length === 0 && bekanntSumme <= schwelle + 1) return true;
      if (schaetzung <= schwelle && unbekannt.length <= 1) return true;
      if (rest <= 3 && unbekannt.length === 0 && bekanntSumme <= 13) return true;
      return false;
    }
    // schwer: zusätzlich die bekannten gegnerischen Karten schätzen.
    const schwelle = n === 2 ? 14.5 : n === 3 ? 12.5 : 11.5;
    let minGegner = Infinity;
    for (const p of s.spieler) {
      if (p.sitz === s.sitz) continue;
      let summe = 0, unbek = 0, anzahl = 0;
      for (const k of p.karten) {
        if (k.leer) continue;
        anzahl++;
        if (k.wert === null) unbek++;
        else summe += k.wert;
      }
      if (anzahl > 0) minGegner = Math.min(minGegner, summe + unbek * UNBEKANNT);
    }
    if (unbekannt.length === 0) {
      if (bekanntSumme > schwelle) return false;
      if (bekanntSumme <= minGegner + 1.5) return true;
      return bekanntSumme <= schwelle - 2;
    }
    if (schaetzung > schwelle - 1.5) return false;
    return schaetzung <= minGegner - 0.5;
  }

  function ablageLohnend(s, stufe, zufall) {
    const oben = s.ablageOben;
    if (oben === null) return false;
    const a = eigene(s);
    if (!a.length) return false;
    if (stufe === "leicht") {
      const hoch = hoechsteBekannte(s);
      if (hoch && hoch.wert >= oben + 2) return zufall() < 0.8;
      if (oben <= 2) return zufall() < 0.8;
      if (oben <= 4) return zufall() < 0.4;
      return false;
    }
    const beste = hoechsteErwartete(s);
    if (!beste) return false;
    const gewinn = wertErwartet(beste) - oben;
    if (stufe === "mittel") {
      if (oben <= 2) return true;
      if (gewinn >= 1.5 && oben <= 5) return true;
      if (gewinn >= 2) return true;
      return false;
    }
    return gewinn >= 1;
  }

  function entscheide(g, sitz, rnd) {
    const zufall = rnd || Math.random;
    const s = R.sicht(g, sitz);
    const stufe = g.spieler[sitz].stufe || "mittel";

    if (s.phase === "anschauen") {
      const frei = eigeneUnbekannt(s);
      return { art: "anschauen", pos: frei.length ? waehle(frei, zufall).pos : zufallsPose(s, zufall) };
    }
    if (s.phase !== "aktiv" || s.zug !== sitz) return null;

    if (!s.gezogen) {
      if (caboPruefen(s, stufe, zufall) === true) return { art: "cabo" };
      if (ablageLohnend(s, stufe, zufall)) return { art: "vonAblage" };
      return { art: "ziehen" };
    }

    const w = s.gezogen.wert;
    const quelle = s.gezogen.quelle;
    if (quelle === "ablage") {
      // Zwangstausch (oder Satz). Die Aktion der Karte ist nicht nutzbar.
      const satz = satzKandidat(s, w, stufe, zufall);
      if (satz) return { art: "satz", plaetze: satz.pos };
      const ers = besteErsetzung(s, w, zufall, stufe);
      return { art: "tauschen", pos: ers ? ers.ziel.pos : zufallsPose(s, zufall) };
    }

    const akt = R.aktionFuer(w);
    const ers = besteErsetzung(s, w, zufall, stufe);
    const satz = satzKandidat(s, w, stufe, zufall);

    if (stufe === "leicht") {
      if (zufall() < 0.25) return { art: "abwerfen" };
      if (satz) return { art: "satz", plaetze: satz.pos };
      if (ers && ((ers.ziel.wert !== null && ers.ziel.wert > w + 1) || (ers.ziel.wert === null && w <= 3))) {
        return { art: "tauschen", pos: ers.ziel.pos };
      }
      if (akt) {
        if (akt.art === "peek") {
          const z = waehle(eigeneVerdeckt(s), zufall);
          if (z) return { art: "peek", pos: z.pos };
        } else if (akt.art === "spy") {
          const verdeckt = gegner(s).filter(k => !k.offen);
          const z = waehle(verdeckt, zufall);
          if (z) return { art: "spy", ziel: z.sitz, pos: z.pos };
        } else if (akt.art === "swap") {
          const t = tauschKandidat(s, stufe, zufall);
          if (t) return { art: "swap", ziel: t.ziel.sitz, pos: t.eigeneKarte.pos, pos2: t.ziel.pos };
        }
      }
      if (ers && w <= 5 && zufall() < 0.3) return { art: "tauschen", pos: ers.ziel.pos };
      return { art: "abwerfen" };
    }

    // mittel und schwer: Optionen mit erwartetem Gewinn vergleichen.
    const optionen = [];
    if (ers && ers.delta < 0) {
      optionen.push({ art: "tauschen", pos: ers.ziel.pos, gewinn: -ers.delta });
    }
    if (satz && satz.gewinn > 0) {
      optionen.push({ art: "satz", plaetze: satz.pos, gewinn: satz.gewinn });
    }
    if (akt) {
      if (akt.art === "swap") {
        const t = tauschKandidat(s, stufe, zufall);
        if (t) optionen.push({ art: "swap", ziel: t.ziel.sitz, pos: t.eigeneKarte.pos, pos2: t.ziel.pos, gewinn: t.gewinn });
      } else if (akt.art === "peek") {
        const z = infoZielEigen(s);
        if (z) optionen.push({ art: "peek", pos: z.pos, gewinn: stufe === "schwer" ? 0.7 : 1.0 });
      } else if (akt.art === "spy") {
        const z = infoZielGegner(s, zufall);
        if (z) optionen.push({ art: "spy", ziel: z.sitz, pos: z.pos, gewinn: stufe === "schwer" ? 0.7 : 1.0 });
      }
    }
    optionen.sort((a, b) => b.gewinn - a.gewinn);
    let wahl = optionen.length ? optionen[0] : null;
    // Mittel spielt gelegentlich nicht die beste Option, schwer nie.
    if (stufe === "mittel" && wahl && wahl.gewinn < 2 && zufall() < 0.1) {
      wahl = null;
    }
    if (wahl) {
      if (wahl.art === "tauschen") return { art: "tauschen", pos: wahl.pos };
      if (wahl.art === "satz") return { art: "satz", plaetze: wahl.plaetze };
      if (wahl.art === "peek") return { art: "peek", pos: wahl.pos };
      if (wahl.art === "spy") return { art: "spy", ziel: wahl.ziel, pos: wahl.pos };
      if (wahl.art === "swap") return { art: "swap", ziel: wahl.ziel, pos: wahl.pos, pos2: wahl.pos2 };
    }
    // Ohne lohnende Option: Karte abwerfen. Eine Aktionskarte nicht unnötig
    // als hohen Wert behalten.
    return { art: "abwerfen" };
  }

  // Führt eine Entscheidung im Regelwerk aus (für Tests und die Oberfläche).
  function ausfuehren(g, sitz, a) {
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
