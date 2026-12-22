/* Gaigel – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch (eigene Hand, Trumpf,
   erlaubte Karten, Stich, Talonstand). Sie wählen nie zufällig; die Kartenwahl
   folgt aus der Stichsituation und der Augenzahl. Jede Aktion geht durch
   dieselben Regelprüfungen wie beim Menschen.

   Stufen:
     leicht  – spielt die niedrigste erlaubte Karte (wenig Trumpf, wenig Augen)
     mittel  – sticht so billig wie möglich, wirft billig ab, wenn der Stich
               verloren ist, und übernimmt nicht vom Partner
     schwer  – wie mittel, zusätzlich Kartenzählung: schont Trumpf, wenn noch
               Talon kommt, führt hohe Karten und Trümpfe gezielt aus und
               wirft keine Asse/10er weg, wenn es sich vermeiden lässt */
(function (root, factory) {
  var R = root.GaigelRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.GaigelBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function istTrumpf(k, trumpf) { return k.farbe === trumpf; }
  function staerke(k, trumpf) {
    var r = R.RANG[k.wert] || 1;
    return (istTrumpf(k, trumpf) ? 100 : 0) + r * 10 + k.wert / 100;
  }
  function augen(k) { return R.kartenWert(k); }

  function niedrigste(liste, trumpf) {
    return liste.slice().sort(function (a, b) {
      var ta = istTrumpf(a, trumpf) ? 1 : 0, tb = istTrumpf(b, trumpf) ? 1 : 0;
      if (ta !== tb) return ta - tb;
      var ra = R.RANG[a.wert] || 1, rb = R.RANG[b.wert] || 1;
      if (ra !== rb) return ra - rb;
      return augen(a) - augen(b);
    })[0];
  }
  function staerkste(liste, trumpf) {
    return liste.slice().sort(function (a, b) { return staerke(b, trumpf) - staerke(a, trumpf); })[0];
  }
  function billigste(liste, trumpf) {
    return liste.slice().sort(function (a, b) { return staerke(a, trumpf) - staerke(b, trumpf); })[0];
  }
  function gewinnt(karte, sicht) {
    var stich = (sicht.stich || []).slice();
    stich.push({ sitz: sicht.sitz, karte: karte });
    return R.stichGewinner(stich, sicht.trumpf, !!sicht.ersterStich) === sicht.sitz;
  }

  function karteWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    var erlaubtIds = sicht.erlaubt || [];
    var trumpf = sicht.trumpf;
    var spielbar = hand.filter(function (k) { return erlaubtIds.indexOf(k.id) >= 0; });
    if (!spielbar.length) spielbar = hand.slice();
    if (!spielbar.length) return null;
    if (stufe === "leicht") return niedrigste(spielbar, trumpf);

    var stich = sicht.stich || [];
    var erste = !!sicht.ersterStich;
    if (!stich.length) {
      /* Ausspiel: im ersten Stich keine Trümpfe (Regel verbietet sie ohnehin,
         außer bei reiner Trumpfhand). Sonst hohe Nicht-Trümpfe führen, erst
         später Trumpf ziehen. */
      if (erste) {
        var ohneT = spielbar.filter(function (k) { return !istTrumpf(k, trumpf); });
        var pool = ohneT.length ? ohneT : spielbar;
        /* Ass oder 10 einer Farbe anspielen, sonst die stärkste Karte. */
        var hohe = pool.filter(function (k) { return k.wert === 14 || k.wert === 10; });
        return hohe.length ? staerkste(hohe, trumpf) : staerkste(pool, trumpf);
      }
      if (stufe === "schwer" && !sicht.talonLeer) {
        /* Talon offen: keine Trumpfverschwendung, hohe Farbkarten führen. */
        var farb = spielbar.filter(function (k) { return !istTrumpf(k, trumpf); });
        if (farb.length) {
          var as = farb.filter(function (k) { return k.wert === 14; });
          if (as.length) return staerkste(as, trumpf);
          var zehner = farb.filter(function (k) { return k.wert === 10; });
          if (zehner.length) return staerkste(zehner, trumpf);
          return staerkste(farb, trumpf);
        }
      }
      var trumps = spielbar.filter(function (k) { return istTrumpf(k, trumpf); });
      if (trumps.length && (sicht.talonLeer || stufe !== "schwer")) return staerkste(trumps, trumpf);
      var hoheFarb = spielbar.filter(function (k) { return k.wert === 14 || k.wert === 10; });
      if (hoheFarb.length) return staerkste(hoheFarb, trumpf);
      return staerkste(spielbar, trumpf);
    }

    var gewinnerBisher = R.stichGewinner(stich, trumpf, erste);
    var partnerVorn = gewinnerBisher === sicht.partner;
    var siege = spielbar.filter(function (k) { return gewinnt(k, sicht); });
    var namen = {};
    for (var i = 0; i < spielbar.length; i++) namen[spielbar[i].id] = spielbar[i];
    if (partnerVorn) {
      /* Partner gewinnt: günstig zugeben, keine hohen Augen opfern. */
      var ohneHohe = spielbar.filter(function (k) { return augen(k) === 0; });
      var poolP = ohneHohe.length ? ohneHohe : spielbar;
      return niedrigste(poolP, trumpf);
    }
    if (siege.length) {
      /* Stich gewinnen: so billig wie möglich, aber Augen mitnehmen. */
      var sortiert = siege.slice().sort(function (a, b) {
        var da = (istTrumpf(a, trumpf) ? 50 : 0) - augen(a) * 0.05;
        var db = (istTrumpf(b, trumpf) ? 50 : 0) - augen(b) * 0.05;
        if (da !== db) return da - db;
        return staerke(a, trumpf) - staerke(b, trumpf);
      });
      if (stufe === "schwer") {
        var nichtTrumpfSieg = siege.filter(function (k) { return !istTrumpf(k, trumpf); });
        if (nichtTrumpfSieg.length && !sicht.talonLeer) return billigste(nichtTrumpfSieg, trumpf);
      }
      return sortiert[0];
    }
    /* Stich verloren: billig abwerfen, wenige Augen, keine Trümpfe. */
    var ohneT2 = spielbar.filter(function (k) { return !istTrumpf(k, trumpf); });
    var poolV = ohneT2.length ? ohneT2 : spielbar;
    if (stufe === "schwer") {
      var sichere = poolV.filter(function (k) { return augen(k) === 0; });
      if (sichere.length) return niedrigste(sichere, trumpf);
      return poolV.slice().sort(function (a, b) {
        if (augen(a) !== augen(b)) return augen(a) - augen(b);
        return (R.RANG[a.wert] || 1) - (R.RANG[b.wert] || 1);
      })[0];
    }
    return niedrigste(poolV, trumpf);
  }

  function aktion(sicht) {
    if (!sicht || sicht.phase !== "spiel") return null;
    var stufe = stufeVon(sicht);
    var karte = karteWaehlen(sicht, stufe);
    if (!karte) return null;
    return { art: "karte", karte: karte.id };
  }

  return { aktion: aktion, karteWaehlen: karteWaehlen, stufeVon: stufeVon };
});
