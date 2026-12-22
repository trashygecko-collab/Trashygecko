/* Binokel – Computergegner (leicht, mittel, schwer).
   Die Bots erhalten dieselbe Sicht wie ein Mensch. Reizen, Drücken, Trumpf und
   Kartenwahl folgen aus der Handbewertung; jede Aktion läuft durch dieselben
   Regelprüfungen wie beim Menschen. */
(function (root, factory) {
  var R = root.BinokelRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.BinokelBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function augenSumme(hand) {
    var s = 0;
    for (var i = 0; i < (hand || []).length; i++) s += R.augen(hand[i]);
    return s;
  }
  function trumpfWert(hand, farbe) {
    var meld = R.meldungenFuerHand(hand, farbe).punkte;
    var s = 0;
    for (var i = 0; i < hand.length; i++) {
      var k = hand[i];
      if (k.farbe === farbe) {
        s += ({ 14: 16, 10: 12, 13: 5, 12: 4, 11: 3, 7: 1 })[k.wert] || 0;
      } else if (k.wert === 14) s += 7;
      else if (k.wert === 10) s += 5;
    }
    return meld + s + augenSumme(hand) * 0.45;
  }
  function handWert(hand, stufe) {
    var bester = 0;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var w = trumpfWert(hand || [], R.FARBEN[i]);
      if (w > bester) bester = w;
    }
    return bester;
  }
  /* Höchstes Gebot, das der Bot noch mitgeht. */
  function reizLimit(sicht, stufe) {
    var hand = sicht.hand || [];
    var basis = handWert(hand, stufe);
    var faktor = stufe === "leicht" ? 0.8 : (stufe === "schwer" ? 1.1 : 0.95);
    var limit = Math.floor((basis * faktor + 40) / 10) * 10;
    if (stufe !== "leicht" && limit < 150) limit = 150;
    if (limit > 900) limit = 900;
    return limit;
  }
  function willBieten(sicht, stufe) {
    var naechstes = (sicht.reiz ? sicht.reiz.hoechstes : 140) + 10;
    if (sicht.reiz && sicht.reiz.aktive && sicht.reiz.aktive.length === 1) return naechstes <= reizLimit(sicht, stufe);
    if (stufe === "leicht") return naechstes <= Math.min(200, reizLimit(sicht, stufe));
    return naechstes <= reizLimit(sicht, stufe);
  }

  function trumpfWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    if (stufe === "leicht") {
      var beste = R.FARBEN[0], besteZahl = -1;
      for (var i = 0; i < R.FARBEN.length; i++) {
        var n = 0;
        for (var j = 0; j < hand.length; j++) if (hand[j].farbe === R.FARBEN[i]) n++;
        if (n > besteZahl) { besteZahl = n; beste = R.FARBEN[i]; }
      }
      return beste;
    }
    var best = R.FARBEN[0], bestWert = -1;
    for (var f = 0; f < R.FARBEN.length; f++) {
      var w = trumpfWert(hand, R.FARBEN[f]);
      if (w > bestWert) { bestWert = w; best = R.FARBEN[f]; }
    }
    return best;
  }

  function behaltenWert(karte, hand, stufe) {
    var best = 0;
    for (var f = 0; f < R.FARBEN.length; f++) {
      var farbe = R.FARBEN[f];
      var m = R.meldungenFuerHand(hand, farbe);
      var inMeld = false;
      for (var d = 0; d < m.details.length; d++) {
        if (m.details[d].ids.indexOf(karte.id) >= 0) { inMeld = true; break; }
      }
      var w = (inMeld ? 80 : 0);
      if (karte.farbe === farbe) w += ({ 14: 30, 10: 22, 13: 10, 12: 9, 11: 7, 7: 2 })[karte.wert] || 0;
      else if (karte.wert === 14) w += 12;
      else if (karte.wert === 10) w += 8;
      w += R.augen(karte) * 0.4;
      if (w > best) best = w;
    }
    if (stufe === "schwer") best += R.augen(karte) * 0.2;
    return best;
  }
  /* Vier Karten zum Drücken: die mit dem geringsten Behaltewert. */
  function drueckenWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    var sortiert = hand.slice().sort(function (a, b) {
      var wa = behaltenWert(a, hand, stufe), wb = behaltenWert(b, hand, stufe);
      if (wa !== wb) return wa - wb;
      var ea = R.augen(a), eb = R.augen(b);
      if (ea !== eb) return ea - eb;
      return a.id < b.id ? -1 : 1;
    });
    return sortiert.slice(0, R.DABB).map(function (k) { return k.id; });
  }

  function kartenKosten(k, trumpf) {
    return (k.farbe === trumpf ? 35 : 0) + R.stichKraft(k) * 4 + R.augen(k) * 0.35;
  }
  function karteWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    var erlaubt = sicht.erlaubt || [];
    var spielbar = hand.filter(function (k) { return erlaubt.indexOf(k.id) >= 0; });
    if (!spielbar.length) spielbar = hand.slice();
    if (!spielbar.length) return null;
    var trumpf = sicht.trumpf;
    if (stufe === "leicht") {
      return spielbar.slice().sort(function (a, b) {
        var wa = R.stichKraft(a) + R.augen(a) * 0.05, wb = R.stichKraft(b) + R.augen(b) * 0.05;
        if (wa !== wb) return wa - wb;
        return a.id < b.id ? -1 : 1;
      })[0];
    }
    var stich = sicht.stich || [];
    if (!stich.length) {
      /* Ausspiel: hohe Nicht-Trumpf-Karten (Ass, 10) oder der stärkste Trumpf. */
      var leadWert = function (k) {
        if (k.farbe === trumpf) return 60 + R.stichKraft(k) * 5;
        if (k.wert === 14) return 110;
        if (k.wert === 10) return 95;
        return R.stichKraft(k) * 4;
      };
      return spielbar.slice().sort(function (a, b) {
        var wa = leadWert(a), wb = leadWert(b);
        if (wa !== wb) return wb - wa;
        return a.id < b.id ? -1 : 1;
      })[0];
    }
    var gewinner = R.stichGewinner(stich, trumpf);
    var partnerVorn = gewinner === sicht.partner;
    var siege = spielbar.filter(function (k) {
      var test = stich.concat([{ sitz: sicht.sitz, karte: k }]);
      return R.stichGewinner(test, trumpf) === sicht.sitz;
    });
    var nachKosten = function (liste) {
      return liste.slice().sort(function (a, b) {
        var wa = kartenKosten(a, trumpf), wb = kartenKosten(b, trumpf);
        if (wa !== wb) return wa - wb;
        var ea = R.augen(a), eb = R.augen(b);
        if (ea !== eb) return ea - eb;
        return a.id < b.id ? -1 : 1;
      });
    };
    if (partnerVorn && stufe !== "schwer") {
      /* Partner gewinnt: günstig zugeben, keine Trumpf verschwenden. */
      return nachKosten(spielbar)[0];
    }
    if (partnerVorn) {
      /* Schwer: nur übernehmen, wenn Gegner noch hoch stechen könnten. */
      var gegnerKann = (sicht.erlaubt || []).length > 0 && sicht.stich.length < 3;
      if (!gegnerKann) return nachKosten(spielbar)[0];
    }
    if (siege.length) return nachKosten(siege)[0];
    /* Stich verloren: günstig abwerfen, Trümpfe und Asse schonen. */
    var ohneTrumpf = spielbar.filter(function (k) { return k.farbe !== trumpf; });
    var abwurf = ohneTrumpf.length ? ohneTrumpf : spielbar;
    var kleine = abwurf.filter(function (k) { return k.wert < 14 && k.wert !== 10; });
    if (kleine.length) abwurf = kleine;
    return nachKosten(abwurf)[0];
  }

  function aktion(sicht) {
    if (!sicht || !sicht.phase) return null;
    var stufe = stufeVon(sicht);
    if (sicht.phase === "reizen") {
      if (sicht.zug !== sicht.sitz) return null;
      return willBieten(sicht, stufe) ? { art: "bieten" } : { art: "passen" };
    }
    if (sicht.phase === "druecken") {
      if (sicht.reizer !== sicht.sitz) return null;
      return { art: "druecken", karten: drueckenWaehlen(sicht, stufe) };
    }
    if (sicht.phase === "trumpf") {
      if (sicht.reizer !== sicht.sitz) return null;
      return { art: "trumpf", farbe: trumpfWaehlen(sicht, stufe) };
    }
    if (sicht.phase === "spiel") {
      if (sicht.zug !== sicht.sitz) return null;
      var karte = karteWaehlen(sicht, stufe);
      if (!karte) return null;
      return { art: "karte", karte: karte.id };
    }
    return null;
  }

  return {
    aktion: aktion, stufeVon: stufeVon, handWert: handWert, trumpfWert: trumpfWert,
    reizLimit: reizLimit, willBieten: willBieten, trumpfWaehlen: trumpfWaehlen,
    drueckenWaehlen: drueckenWaehlen, karteWaehlen: karteWaehlen
  };
});
