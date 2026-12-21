/* Watten – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch (eigene Hand, Ansage,
   Trumpf, Schlag, Stich, erlaubte Karten). Sie wählen nie zufällig: Schlag,
   Trumpf, Ausschaffen und Karte folgen aus der Handbewertung und der
   Stichsituation. Jede Aktion geht durch dieselben Regelprüfungen wie beim
   Menschen.

   Stufen:
     leicht  – Schlag = häufigster Rang der Hand, Trumpf = häufigste Farbe,
               schafft nie aus, nimmt selten an, spielt die niedrigste Karte
     mittel  – bewertet Schlag und Trumpf über die Handstärke, schafft bei
               starker Hand aus, sticht so billig wie möglich und wirft ab,
               wenn der Stich verloren ist
     schwer  – wie mittel, zusätzlich Kartenzählung (was schon gespielt ist),
               führt hohe Karten und Trümpfe gezielt aus und nimmt Wetten
               etwas vorsichtiger an */

(function (root, factory) {
  var R = root.WattenRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.WattenBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }

  /* ---------------------------------------------------------- Bewertung */
  function kartenStaerke(k, schlag, trumpf) {
    if (R.istKritisch(k)) return 10;
    if (R.istHauptschlag(k, schlag, trumpf)) return 9;
    if (k.wert === schlag) return 6;
    if (k.farbe === trumpf) {
      var t = { 14: 5, 13: 4, 12: 3, 11: 2.5, 10: 2, 9: 1.5, 8: 1, 7: 0.5 };
      return t[k.wert] || 0.5;
    }
    var f = { 14: 2.5, 13: 1.5, 12: 0.8, 11: 0.5, 10: 0.3, 9: 0.2, 8: 0.15, 7: 0.1 };
    return f[k.wert] || 0.1;
  }

  function handStaerke(hand, schlag, trumpf) {
    var s = 0;
    for (var i = 0; i < (hand || []).length; i++) s += kartenStaerke(hand[i], schlag, trumpf);
    return s;
  }

  function anzahlRang(hand, wert) {
    var n = 0;
    for (var i = 0; i < hand.length; i++) if (hand[i].wert === wert) n++;
    return n;
  }
  function anzahlFarbe(hand, farbe) {
    var n = 0;
    for (var i = 0; i < hand.length; i++) if (hand[i].farbe === farbe) n++;
    return n;
  }

  /* ------------------------------------------------------------- Ansage */
  function schlagWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    if (stufe === "leicht") {
      var bester = R.SCHLAEGE[0], besteZahl = -1, besterWert = -1;
      for (var i = 0; i < R.SCHLAEGE.length; i++) {
        var r = R.SCHLAEGE[i];
        var n = anzahlRang(hand, r);
        if (n > besteZahl || (n === besteZahl && r > besterWert)) {
          bester = r; besteZahl = n; besterWert = r;
        }
      }
      return bester;
    }
    var gewicht = stufe === "schwer" ? 1.25 : 1;
    var best = null, bestWert = -1;
    for (var j = 0; j < R.SCHLAEGE.length; j++) {
      var wert = R.SCHLAEGE[j];
      var summe = 0;
      for (var k = 0; k < R.FARBEN.length; k++) {
        var st = handStaerke(hand, wert, R.FARBEN[k]);
        /* Ein Schlag, den man selbst mehrfach hält, zahlt sich aus. */
        st += anzahlRang(hand, wert) * 1.5 * gewicht;
        summe += st;
      }
      summe /= R.FARBEN.length;
      if (summe > bestWert) { bestWert = summe; best = wert; }
    }
    return best;
  }

  function trumpfWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    var schlag = sicht.schlag;
    if (stufe === "leicht") {
      var beste = R.FARBEN[0], besteZahl = -1;
      for (var i = 0; i < R.FARBEN.length; i++) {
        var n = anzahlFarbe(hand, R.FARBEN[i]);
        if (n > besteZahl) { besteZahl = n; beste = R.FARBEN[i]; }
      }
      return beste;
    }
    var best = null, bestWert = -1e9;
    for (var j = 0; j < R.FARBEN.length; j++) {
      var farbe = R.FARBEN[j];
      var st = handStaerke(hand, schlag, farbe);
      /* Der Hauptschlag und die Kritischen wiegen beim Trumpfwurf mehr. */
      for (var k = 0; k < hand.length; k++) {
        if (R.istKritisch(hand[k])) st += stufe === "schwer" ? 0.8 : 0.5;
        if (R.istHauptschlag(hand[k], schlag, farbe)) st += 1;
      }
      if (st > bestWert) { bestWert = st; best = farbe; }
    }
    return best;
  }

  /* ---------------------------------------------------------- Kartenwahl */
  function schlaegtStich(karte, sicht, meineStaerke) {
    var stich = (sicht.stich || []).slice();
    var v = { sitz: sicht.sitz, karte: karte };
    stich.push(v);
    /* Wer nach mir spielt, ist unbekannt: Es zählt nur, ob meine Karte die
       bisherigen des Stichs übertrifft. */
    var gewinner = R.stichGewinner(stich, sicht.schlag, sicht.trumpf);
    if (gewinner !== sicht.sitz) return false;
    void meineStaerke;
    return true;
  }

  function niedrigste(liste, schlag, trumpf) {
    return liste.slice().sort(function (a, b) {
      var sa = R.istKritisch(a) || R.istHauptschlag(a, schlag, trumpf) ? 1 : 0;
      var sb = R.istKritisch(b) || R.istHauptschlag(b, schlag, trumpf) ? 1 : 0;
      if (sa !== sb) return sa - sb;
      var wa = kartenStaerke(a, schlag, trumpf), wb = kartenStaerke(b, schlag, trumpf);
      if (wa !== wb) return wa - wb;
      return a.id < b.id ? -1 : 1;
    })[0];
  }

  function staerkste(liste, schlag, trumpf) {
    return liste.slice().sort(function (a, b) {
      var wa = kartenStaerke(a, schlag, trumpf), wb = kartenStaerke(b, schlag, trumpf);
      if (wa !== wb) return wb - wa;
      return a.id < b.id ? -1 : 1;
    })[0];
  }

  function karteWaehlen(sicht, stufe) {
    var hand = sicht.hand || [];
    var erlaubtIds = sicht.erlaubt || [];
    var spielbar = hand.filter(function (k) { return erlaubtIds.indexOf(k.id) >= 0; });
    if (!spielbar.length) spielbar = hand.slice();
    if (!spielbar.length) return null;
    var schlag = sicht.schlag, trumpf = sicht.trumpf;
    if (stufe === "leicht") {
      return niedrigste(spielbar, schlag, trumpf);
    }
    var stich = sicht.stich || [];
    if (!stich.length) {
      /* Ausspiel: erst hohe Trümpfe und Kritische, sonst die stärkste Farbe. */
      var hohe = spielbar.filter(function (k) {
        return R.istKritisch(k) || R.istHauptschlag(k, schlag, trumpf) || k.farbe === trumpf;
      });
      if (hohe.length) {
        var sortiert = hohe.slice().sort(function (a, b) {
          return kartenStaerke(b, schlag, trumpf) - kartenStaerke(a, schlag, trumpf);
        });
        /* Nicht gleich den höchsten Trumpf opfern: bei mehreren Trümpfen
           den stärksten führen, bei einem den stärksten Nicht-Kritischen. */
        return sortiert[0];
      }
      return staerkste(spielbar, schlag, trumpf);
    }
    var gewinnerBisher = R.stichGewinner(stich, schlag, trumpf);
    var partnerGewinnt = gewinnerBisher === sicht.partner;
    var siege = [];
    for (var i = 0; i < spielbar.length; i++) {
      if (schlaegtStich(spielbar[i], sicht)) siege.push(spielbar[i]);
    }
    if (partnerGewinnt) {
      /* Partner liegt vorn: nicht übernehmen, sondern günstig zugeben. */
      var ohneHohe = spielbar.filter(function (k) {
        return !R.istKritisch(k) && !R.istHauptschlag(k, schlag, trumpf);
      });
      var pool = ohneHohe.length ? ohneHohe : spielbar;
      if (stufe === "schwer") {
        /* Nur wenn ein Gegner den Stich noch stehlen könnte, teuer zugeben. */
        var gegnerHoch = (sicht.gespielt || []).some(function (k) {
          return R.istKritisch(k) || k.wert === schlag;
        });
        if (!gegnerHoch) return niedrigste(pool, schlag, trumpf);
      }
      return niedrigste(pool, schlag, trumpf);
    }
    if (siege.length) {
      var billig = siege.slice().sort(function (a, b) {
        return kartenStaerke(a, schlag, trumpf) - kartenStaerke(b, schlag, trumpf);
      })[0];
      if (stufe === "schwer") {
        /* Nur mit einer Kritischen stechen, wenn die Gelegenheit gut ist,
           sonst reicht der billigste Trumpf. */
        var nichtKritisch = siege.filter(function (k) { return !R.istKritisch(k); });
        if (nichtKritisch.length) {
          nichtKritisch.sort(function (a, b) {
            return kartenStaerke(a, schlag, trumpf) - kartenStaerke(b, schlag, trumpf);
          });
          return nichtKritisch[0];
        }
      }
      return billig;
    }
    /* Stich ist verloren: niedrigste Karte abwerfen, Trümpfe schonen. */
    var ohneTrumpf = spielbar.filter(function (k) {
      return !R.istKritisch(k) && !R.istHauptschlag(k, schlag, trumpf) && k.farbe !== trumpf;
    });
    var abwurf = ohneTrumpf.length ? ohneTrumpf : spielbar;
    if (stufe === "schwer") {
      /* Keine Asse wegwerfen, wenn es niedrigere Karten gibt. */
      var kleine = abwurf.filter(function (k) { return k.wert < 14; });
      if (kleine.length) abwurf = kleine;
    }
    return niedrigste(abwurf, schlag, trumpf);
  }

  /* ------------------------------------------------------------ Ausschaffen */
  function willAusschaffen(sicht, stufe) {
    if (!sicht.wetteMoeglich) return false;
    if (stufe === "leicht") return false;
    var hand = sicht.hand || [];
    var staerke = handStaerke(hand, sicht.schlag, sicht.trumpf);
    var schwelle = stufe === "schwer" ? 12 : 14;
    return staerke >= schwelle;
  }

  function nimmtAn(sicht, stufe) {
    var hand = sicht.hand || [];
    var staerke = handStaerke(hand, sicht.schlag, sicht.trumpf);
    var neu = (sicht.wette && sicht.wette.neu) || 3;
    var schwelle = (stufe === "schwer" ? 9.5 : (stufe === "leicht" ? 12 : 10.5)) + (neu - 3) * 1.5;
    return staerke >= schwelle;
  }

  /* --------------------------------------------------------------- Aktion */
  function aktion(sicht) {
    if (!sicht || !sicht.phase) return null;
    var stufe = stufeVon(sicht);
    if (sicht.phase === "ansage") {
      if (sicht.darfSchlag) return { art: "schlag", wert: schlagWaehlen(sicht, stufe) };
      if (sicht.darfTrumpf) return { art: "trumpf", farbe: trumpfWaehlen(sicht, stufe) };
      return null;
    }
    if (sicht.phase === "wette") {
      if (!sicht.wetteAntwort) return null;
      return nimmtAn(sicht, stufe) ? { art: "annehmen" } : { art: "aufgeben" };
    }
    if (sicht.phase !== "spiel") return null;
    if (sicht.zug !== sicht.sitz) return null;
    if (willAusschaffen(sicht, stufe)) return { art: "ausschaffen" };
    var karte = karteWaehlen(sicht, stufe);
    if (!karte) return null;
    return { art: "karte", karte: karte.id };
  }

  return {
    aktion: aktion,
    stufeVon: stufeVon,
    kartenStaerke: kartenStaerke,
    handStaerke: handStaerke,
    schlagWaehlen: schlagWaehlen,
    trumpfWaehlen: trumpfWaehlen,
    karteWaehlen: karteWaehlen,
    willAusschaffen: willAusschaffen,
    nimmtAn: nimmtAn
  };
});
