/* 10.000 – Bot-Entscheidungen für die drei Schwierigkeitsstufen.
   Reine Rechenhilfe ohne Zugriff auf die Seite: Die Regeln kommen aus
   zehntausend-regeln.js, gewürfelt wird immer mit denselben echten Würfeln.

   Leicht  – einfache Auswahl, gelegentlich ungünstige Würfel, sichert früh.
   Normal  – nimmt die lohnendste Würfelauswahl und spielt ausgewogen;
             Punktestand und nahes Ziel werden berücksichtigt.
   Schwer  – rechnet erwartbare Punkte und Gewinnchancen: exakte
             Erwartungswerte über alle Würfe und Auswahlen, Risiko gegen
             Nutzen abgewogen, Mitspieler an der Spitze und das nahe Ziel
             im Blick. */
(function (root) {
  "use strict";

  const STUFEN = ["leicht", "normal", "schwer"];
  const STANDARD = "normal";
  const TEXTE = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };
  const SCHRITT = 50;              // alle Punktwerte sind Vielfache von 50
  const EV_DECKEL = 4000;          // darüber ist Sichern immer richtig
  const CACHE = {};

  function regeln() {
    const r = root.ZehnTausendRegeln;
    if (!r) throw new Error("ZehnTausendRegeln fehlt");
    return r;
  }

  function normalisieren(wert) {
    const s = String(wert == null ? "" : wert).trim().toLowerCase();
    return STUFEN.indexOf(s) >= 0 ? s : STANDARD;
  }

  function zahl(wert, ersatz) {
    const n = Number(wert);
    return Number.isFinite(n) ? n : (ersatz || 0);
  }

  function zufallsWert(zufall) {
    if (typeof zufall === "function") {
      const w = Number(zufall());
      if (Number.isFinite(w)) return Math.min(0.999999999, Math.max(0, w));
    }
    return Math.random();
  }

  /* ------------------------------------------------------------ Würfelauswahl */

  // Alle gültigen Auswahlen eines Wurfs. wuerfel ist die Liste der Augen,
  // gesichert optional die Lage je Würfel; zurück kommen die Indizes in
  // wuerfel, die Punkte und die Zahl der beiseitegelegten Würfel.
  function auswahlOptionen(wuerfel, gesichert) {
    const R = regeln();
    const frei = [];
    for (let i = 0; i < wuerfel.length; i++) {
      const w = wuerfel[i];
      if (gesichert && gesichert[i]) continue;
      if (!(w >= 1 && w <= 6)) continue;
      frei.push(i);
    }
    const n = frei.length;
    const optionen = [];
    for (let maske = 1; maske < (1 << n); maske++) {
      const werte = [];
      const zahl = [0, 0, 0, 0, 0, 0, 0];
      const indizes = [];
      for (let j = 0; j < n; j++) {
        if (!(maske & (1 << j))) continue;
        const i = frei[j];
        const w = wuerfel[i];
        werte.push(w);
        zahl[w]++;
        indizes.push(i);
      }
      let gueltig = R.istGrosseStrasse(werte);
      if (!gueltig) {
        gueltig = werte.length > 0;
        for (let w = 1; w <= 6; w++) {
          if (zahl[w] && !R.zaehlt(w, zahl[w])) { gueltig = false; break; }
        }
      }
      if (!gueltig) continue;
      const punkte = R.punkte(werte);
      if (punkte <= 0) continue;
      optionen.push({ punkte: punkte, k: werte.length, indizes: indizes });
    }
    return optionen;
  }

  function besteSofort(optionen) {
    let beste = null;
    for (let i = 0; i < optionen.length; i++) {
      const o = optionen[i];
      if (!beste || o.punkte > beste.punkte ||
          (o.punkte === beste.punkte && o.k > beste.k)) {
        beste = o;
      }
    }
    return beste;
  }

  /* ------------------------------------------------------------ Würfe und Erwartungswerte */

  // Alle verschiedenen Würfe mit n Würfeln (als Multimenge) samt
  // Wahrscheinlichkeit und den gültigen Auswahlen.
  const ROLL_DATEN = (function () {
    const daten = [];
    for (let n = 0; n <= 6; n++) daten.push(null);
    for (let n = 1; n <= 6; n++) {
      const liste = [];
      const anzahl = new Array(7).fill(0);
      const fak = [1, 1, 2, 6, 24, 120, 720];
      (function baue(wert, rest) {
        if (wert === 6) {
          anzahl[6] = rest;
          const werte = [];
          for (let w = 1; w <= 6; w++) for (let j = 0; j < anzahl[w]; j++) werte.push(w);
          let nenner = 1;
          for (let w = 1; w <= 6; w++) nenner *= fak[anzahl[w]];
          const prob = fak[n] / nenner / Math.pow(6, n);
          const alle = auswahlOptionen(werte, null);
          const gesehen = {};
          const optionen = [];
          for (let i = 0; i < alle.length; i++) {
            const o = alle[i];
            const schluessel = o.punkte + ":" + o.k;
            if (gesehen[schluessel]) continue;
            gesehen[schluessel] = true;
            optionen.push({ punkte: o.punkte, k: o.k });
          }
          liste.push({ werte: werte, prob: prob, optionen: optionen });
          return;
        }
        for (let c = 0; c <= rest; c++) {
          anzahl[wert] = c;
          baue(wert + 1, rest - c);
        }
      })(1, n);
      daten[n] = liste;
    }
    return daten;
  })();

  function optionBesser(a, b) {
    if (!b) return true;
    if (a.wert > b.wert + 1e-9) return true;
    if (a.wert < b.wert - 1e-9) return false;
    if (a.punkte !== b.punkte) return a.punkte > b.punkte;
    return a.k < b.k;
  }

  // Erwartungswert-Tabellen: V[n][z] = bester erwartbarer Zugwert (Punkte)
  // bei z Punkten (in 50er-Schritten) im Zug und n freien Würfeln vor dem
  // nächsten Wurf; R[n][z] = nur der Wert des Weiterwürfelns. M1/M2 sind
  // die ersten beiden Momente des am Zugende gesicherten Zugergebnisses
  // (0 bei Fehlwurf) unter dieser optimalen Spielweise.
  function evTabelle(einstieg) {
    const einstiegNorm = Math.max(SCHRITT, Math.round(zahl(einstieg, 350) / SCHRITT) * SCHRITT);
    const schluessel = String(einstiegNorm);
    if (CACHE[schluessel]) return CACHE[schluessel];
    const zmax = Math.max(EV_DECKEL, einstiegNorm + 2000) / SCHRITT;
    const zein = einstiegNorm / SCHRITT;
    const V = [], R = [], M1 = [], M2 = [];
    for (let n = 0; n <= 6; n++) {
      V.push(new Float64Array(zmax + 1));
      R.push(new Float64Array(zmax + 1));
      M1.push(new Float64Array(zmax + 1));
      M2.push(new Float64Array(zmax + 1));
    }
    for (let n = 1; n <= 6; n++) {
      V[n][zmax] = zmax * SCHRITT;
      M1[n][zmax] = zmax * SCHRITT;
      M2[n][zmax] = (zmax * SCHRITT) * (zmax * SCHRITT);
    }
    for (let z = zmax - 1; z >= 0; z--) {
      for (let n = 1; n <= 6; n++) {
        const ausgaenge = ROLL_DATEN[n];
        let rollWert = 0;
        let m1 = 0, m2 = 0;
        for (let a = 0; a < ausgaenge.length; a++) {
          const ausgang = ausgaenge[a];
          let best = null;
          for (let o = 0; o < ausgang.optionen.length; o++) {
            const opt = ausgang.optionen[o];
            const z2 = Math.min(zmax, z + Math.round(opt.punkte / SCHRITT));
            const nNext = (opt.k === n) ? 6 : n - opt.k;
            const wert = V[nNext][z2];
            const kandidat = { wert: wert, punkte: opt.punkte, k: opt.k, z2: z2, nNext: nNext };
            if (optionBesser(kandidat, best)) best = kandidat;
          }
          if (!best) continue; // Fehlwurf: 0 Punkte am Zugende
          rollWert += ausgang.prob * best.wert;
          if (best.z2 >= zein && V[best.nNext][best.z2] <= best.z2 * SCHRITT + 1e-7) {
            const ende = best.z2 * SCHRITT;
            m1 += ausgang.prob * ende;
            m2 += ausgang.prob * ende * ende;
          } else {
            m1 += ausgang.prob * M1[best.nNext][best.z2];
            m2 += ausgang.prob * M2[best.nNext][best.z2];
          }
        }
        R[n][z] = rollWert;
        const bank = z >= zein ? z * SCHRITT : -1;
        V[n][z] = bank > rollWert ? bank : rollWert;
        M1[n][z] = m1;
        M2[n][z] = m2;
      }
    }
    const mu = M1[6][0];
    const varianz = Math.max(0, M2[6][0] - mu * mu);
    const tab = {
      einstieg: einstiegNorm, zein: zein, zmax: zmax,
      V: V, R: R, M1: M1, M2: M2,
      mu: mu, sigma: Math.sqrt(varianz)
    };
    CACHE[schluessel] = tab;
    return tab;
  }

  /* ------------------------------------------------------------ Gewinnchance (Schwer) */

  // Normalverteilung: schnelle, monotone Näherung der Verteilungsfunktion.
  function normalCdf(x) {
    return 1 / (1 + Math.exp(-1.702 * x));
  }

  // Geschätzte Gewinnchance aus den Kontoständen. Jeder Spieler braucht im
  // Schnitt (Ziel − Konto) / mu Züge; die Streuung eines Zuges (sigma) geht
  // in die Breite ein. Der Gegner an der Spitze ist am Zug, deshalb muss
  // der eigene Zugplan einen halben Zug Vorsprung aufholen. Das ist ein
  // Renndauer-Modell aus Erwartungswert und Streuung der Zugpunkte.
  function siegChance(meinKonto, gegnerKonto, ziel, mu, sigma) {
    if (meinKonto >= ziel) return 1;
    if (gegnerKonto >= ziel) return 0;
    if (!(mu > 0)) return meinKonto > gegnerKonto ? 1 : 0;
    const ds = Math.max(0, ziel - meinKonto);
    const dg = Math.max(0, ziel - gegnerKonto);
    const ts = ds / mu;
    const tg = dg / mu;
    const varianz = (ds + dg) * sigma * sigma / Math.max(1, mu * mu * mu);
    const sd = Math.sqrt(Math.max(0.25, varianz + 0.25));
    return normalCdf((tg - (ts + 0.5)) / sd);
  }

  function lageWerte(lage) {
    const l = lage || {};
    const spieler = Array.isArray(l.spieler) ? l.spieler : [];
    const dran = Math.max(0, Math.min(spieler.length - 1, Math.floor(zahl(l.dran, 0))));
    const selbst = spieler[dran] || { punkte: 0 };
    let gegnerMax = 0;
    for (let i = 0; i < spieler.length; i++) {
      if (i === dran) continue;
      gegnerMax = Math.max(gegnerMax, zahl(spieler[i] && spieler[i].punkte, 0));
    }
    return {
      wuerfel: Array.isArray(l.wuerfel) ? l.wuerfel : [],
      gesichert: Array.isArray(l.gesichert) ? l.gesichert : [],
      zugPunkte: Math.max(0, zahl(l.zugPunkte, 0)),
      wuerfe: Math.max(0, Math.floor(zahl(l.wuerfe, 0))),
      ziel: Math.max(1, zahl(l.ziel, 10000)),
      einstieg: Math.max(1, zahl(l.einstieg, 350)),
      meinKonto: Math.max(0, zahl(selbst.punkte, 0)),
      gegnerMax: gegnerMax,
      anzahlSpieler: Math.max(1, spieler.length)
    };
  }

  function kontextSchwer(lage) {
    const tab = evTabelle(lage.einstieg);
    return {
      tab: tab,
      ziel: lage.ziel,
      einstieg: lage.einstieg,
      meinKonto: lage.meinKonto,
      gegnerMax: lage.gegnerMax,
      mu: tab.mu,
      sigma: tab.sigma
    };
  }

  function bankNutzen(zugPunkte, ctx) {
    if (zugPunkte < ctx.einstieg) return -Infinity;
    return siegChance(ctx.meinKonto + zugPunkte, ctx.gegnerMax, ctx.ziel, ctx.mu, ctx.sigma);
  }

  const QUANTILE = [-1.2816, -0.5244, 0, 0.5244, 1.2816];

  function weiterNutzen(zugPunkte, n, ctx) {
    const tab = ctx.tab;
    if (n < 1) n = 6;
    let z = Math.round(zugPunkte / SCHRITT);
    if (z >= tab.zmax) return bankNutzen(zugPunkte, ctx);
    if (z < 0) z = 0;
    const m1 = tab.M1[n][z];
    const varianz = Math.max(0, tab.M2[n][z] - m1 * m1);
    const sd = Math.sqrt(varianz);
    if (sd < 1e-6) {
      return siegChance(ctx.meinKonto + m1, ctx.gegnerMax, ctx.ziel, ctx.mu, ctx.sigma);
    }
    const rest = Math.max(0, ctx.ziel - ctx.meinKonto);
    let summe = 0;
    for (let i = 0; i < QUANTILE.length; i++) {
      let ende = m1 + sd * QUANTILE[i];
      if (ende < 0) ende = 0;
      if (ende > rest) ende = rest;
      summe += siegChance(ctx.meinKonto + ende, ctx.gegnerMax, ctx.ziel, ctx.mu, ctx.sigma);
    }
    return summe / QUANTILE.length;
  }

  function zugWertSchwer(zugPunkte, n, ctx) {
    const bank = bankNutzen(zugPunkte, ctx);
    const weiter = weiterNutzen(zugPunkte, n, ctx);
    return bank >= weiter ? bank : weiter;
  }

  /* ------------------------------------------------------------ Entscheidungen */

  function auswahl(lage, stufe, zufall) {
    const st = normalisieren(stufe);
    const w = lageWerte(lage);
    const optionen = auswahlOptionen(w.wuerfel, w.gesichert);
    if (!optionen.length) return [];
    if (st === "leicht") {
      if (zufallsWert(zufall) < 0.42) {
        const zufallOpt = optionen[Math.floor(zufallsWert(zufall) * optionen.length)];
        return zufallOpt.indizes.slice();
      }
      return besteSofort(optionen).indizes.slice();
    }
    if (st === "normal") {
      const beste = besteSofort(optionen);
      // Bei gleicher Sofortpunktzahl lieber mehr Würfel beiseitelegen.
      return beste.indizes.slice();
    }
    const ctx = kontextSchwer(w);
    const tab = ctx.tab;
    let nFrei = 0;
    for (let i = 0; i < w.wuerfel.length; i++) {
      if (w.gesichert[i]) continue;
      if (w.wuerfel[i] >= 1 && w.wuerfel[i] <= 6) nFrei++;
    }
    let beste = null;
    let besterWert = -Infinity;
    for (let i = 0; i < optionen.length; i++) {
      const opt = optionen[i];
      const zugNeu = w.zugPunkte + opt.punkte;
      const nNext = (opt.k === nFrei) ? 6 : nFrei - opt.k;
      let wert;
      if (zugNeu >= tab.zmax * SCHRITT) {
        wert = bankNutzen(zugNeu, ctx);
      } else {
        wert = zugWertSchwer(zugNeu, nNext, ctx);
      }
      if (!beste || wert > besterWert + 1e-12 ||
          (Math.abs(wert - besterWert) <= 1e-12 && (opt.punkte > beste.punkte ||
            (opt.punkte === beste.punkte && opt.k < beste.k)))) {
        beste = Object.assign({}, opt);
        besterWert = wert;
      }
    }
    return beste ? beste.indizes.slice() : besteSofort(optionen).indizes.slice();
  }

  function sichert(lage, stufe, zufall) {
    const st = normalisieren(stufe);
    const w = lageWerte(lage);
    const zug = w.zugPunkte;
    if (zug < w.einstieg) return false;
    if (w.meinKonto + zug >= w.ziel) return true;
    let frei = 0;
    for (let i = 0; i < w.gesichert.length; i++) if (!w.gesichert[i]) frei++;
    if (frei === 0) frei = 6; // alle sechs verbraucht: sie kommen zurück
    if (st === "leicht") {
      // Sichert häufig schon beim ersten möglichen Betrag.
      const chance = zug >= 650 ? 0.86 : 0.64;
      if (zufallsWert(zufall) < chance) return true;
      if (frei <= 1) return true;
      if (w.wuerfe >= 3) return true;
      return false;
    }
    if (st === "normal") {
      if (frei <= 1) return true;
      if (zug >= 1000) return true;
      if (w.wuerfe >= 4) return true;
      if (zug >= 600 && frei <= 3) return true;
      const nahAmZiel = w.meinKonto >= w.ziel - 1500;
      const gegnerNah = w.gegnerMax >= w.ziel - 1500;
      if (nahAmZiel && zug >= 450) return true;
      if (gegnerNah && zug >= 350) return true;
      if (frei <= 2 && zug >= 400) return true;
      return false;
    }
    const ctx = kontextSchwer(w);
    const tab = ctx.tab;
    const bank = bankNutzen(zug, ctx);
    if (Math.round(zug / SCHRITT) >= tab.zmax) return true;
    const weiter = weiterNutzen(zug, frei, ctx);
    return bank >= weiter;
  }

  root.ZehnTausendBot = Object.freeze({
    STUFEN: STUFEN.slice(),
    STANDARD: STANDARD,
    TEXTE: TEXTE,
    normalisieren: normalisieren,
    auswahl: auswahl,
    sichert: sichert,
    siegChance: siegChance,
    _test: {
      auswahlOptionen: auswahlOptionen,
      besteSofort: besteSofort,
      evTabelle: evTabelle,
      lageWerte: lageWerte
    }
  });
})(typeof window !== "undefined" ? window : globalThis);
