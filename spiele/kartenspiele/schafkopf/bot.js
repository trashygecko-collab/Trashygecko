/* Schafkopf – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch (eigene Hand, Bietstand,
   Stich, eigene Rolle, öffentlich bekanntes Wissen). Sie wählen niemals
   zufällig: Gebot, Sauwahl und jede Karte folgen aus der Spielsituation und
   der Stufe. Jede Aktion geht durch dieselben Regelprüfungen wie beim
   Menschen. */
(function (root, factory) {
  var R = root.SchafkopfRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.SchafkopfBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function istTr(k, sicht) { return R.istTrumpf(k, sicht.spielart, sicht.trumpf); }
  function rang(k, sicht) { return R.kartenRang(k, sicht.spielart, sicht.trumpf); }
  function anzahlTrumpf(hand, spielart, trumpf) {
    return hand.filter(function (k) { return R.istTrumpf(k, spielart, trumpf); }).length;
  }
  function nichtTrumpfSau(hand, spielart, trumpf) {
    return hand.filter(function (k) { return k.wert === 14 && !R.istTrumpf(k, spielart, trumpf); }).length;
  }

  /* ------------------------------------------------------------- Bieten */
  function rufStaerke(hand) {
    if (!R.hatRufOption(hand)) return -1;
    var tr = hand.filter(function (k) { return R.istTrumpf(k, "rufspiel", "herz"); });
    var ob = tr.filter(function (k) { return k.wert === 12; }).length;
    var un = tr.filter(function (k) { return k.wert === 11; }).length;
    var herzHoch = tr.filter(function (k) { return (k.wert === 14 || k.wert === 10) && k.farbe === "herz"; }).length;
    var sau = nichtTrumpfSau(hand, "rufspiel", "herz");
    var punkte = hand.reduce(function (a, k) { return a + R.kartenWert(k); }, 0);
    return tr.length * 2 + ob * 2.2 + un * 1.1 + herzHohe(herzHoechste(hand)) * 0.6 + sau * 1.8 + punkte * 0.025;
  }
  function herzHohe(x) { return x; }
  function herzHoechste(hand) {
    return hand.filter(function (k) { return k.farbe === "herz" && (k.wert === 14 || k.wert === 10 || k.wert === 13); }).length;
  }
  function rufStark(hand, stufe) {
    var s = rufStaerke(hand);
    if (s < 0) return false;
    var grenze = stufe === "leicht" ? 15 : stufe === "schwer" ? 12.5 : 14;
    return s >= grenze;
  }
  function wenzStark(hand, stufe) {
    var un = hand.filter(function (k) { return k.wert === 11; }).length;
    var sau = hand.filter(function (k) { return k.wert === 14; }).length;
    var punkte = hand.reduce(function (a, k) { return a + R.kartenWert(k); }, 0);
    if (stufe === "leicht") return un >= 4 || (un >= 3 && sau >= 2);
    if (stufe === "mittel") return un >= 3 && (sau >= 1 || punkte >= 42) || (un === 2 && sau >= 3);
    return un >= 3 && (sau >= 1 || punkte >= 38) || (un === 2 && sau >= 3);
  }
  function soloStaerke(hand, trumpf) {
    if (!hand.some(function (k) { return k.farbe === trumpf; })) return -1;
    var tr = hand.filter(function (k) { return R.istTrumpf(k, "solo", trumpf); });
    var ob = tr.filter(function (k) { return k.wert === 12; }).length;
    var un = tr.filter(function (k) { return k.wert === 11; }).length;
    var farbTrumpf = tr.filter(function (k) { return k.farbe === trumpf && k.wert !== 12 && k.wert !== 11; }).length;
    var sau = nichtTrumpfSau(hand, "solo", trumpf);
    var punkte = hand.reduce(function (a, k) { return a + R.kartenWert(k); }, 0);
    return tr.length * 2 + ob * 2.2 + un * 1.1 + farbTrumpf * 1.0 + sau * 1.7 + punkte * 0.02;
  }
  function besterSolo(hand, stufe) {
    var beste = null;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var f = R.FARBEN[i];
      var s = soloStaerke(hand, f);
      if (s < 0) continue;
      var tr = anzahlTrumpf(hand, "solo", f);
      var ob = hand.filter(function (k) { return k.wert === 12; }).length;
      var sau = nichtTrumpfSau(hand, "solo", f);
      var stark = false;
      if (stufe === "leicht") stark = tr >= 7 && ob >= 3 && sau >= 2;
      else if (stufe === "mittel") stark = tr >= 6 && ob >= 2 && sau >= 1;
      else stark = tr >= 6 && (ob >= 2 || (ob + hand.filter(function (k) { return k.wert === 11; }).length >= 4)) && sau >= 1;
      if (!stark) continue;
      if (!beste || s > beste.score) beste = { trumpf: f, score: s };
    }
    return beste;
  }
  function toutStark(hand, trumpf, stufe) {
    if (stufe === "leicht") return false;
    var tr = hand.filter(function (k) { return R.istTrumpf(k, "tout", trumpf); });
    var ob = tr.filter(function (k) { return k.wert === 12; }).length;
    var un = tr.filter(function (k) { return k.wert === 11; }).length;
    var sau = nichtTrumpfSau(hand, "tout", trumpf);
    return tr.length >= 7 && ob >= 3 && (ob + un) >= 7 && sau >= 1;
  }
  function besterTout(hand, stufe) {
    for (var i = 0; i < R.FARBEN.length; i++) {
      if (toutStark(hand, R.FARBEN[i], stufe)) return R.FARBEN[i];
    }
    return null;
  }

  /* Gibt das höchste sinnvolle Gebot zurück, das den bisherigen Höchststand
     überbietet, oder null für „weiter“. */
  function bietenWahl(sicht) {
    var hand = sicht.hand || [];
    var stufe = stufeVon(sicht);
    var bisher = sicht.bieten && sicht.bieten.bisher ? R.SPIEL_RANG[sicht.bieten.bisher.art] || 0 : 0;
    var kandidaten = [];
    if (rufStark(hand, stufe)) kandidaten.push({ art: "rufspiel", trumpf: null, rang: 1 });
    if (wenzStark(hand, stufe)) kandidaten.push({ art: "wenz", trumpf: null, rang: 2 });
    var solo = besterSolo(hand, stufe);
    if (solo) kandidaten.push({ art: "solo", trumpf: solo.trumpf, rang: 3 });
    var tout = besterTout(hand, stufe);
    if (tout) kandidaten.push({ art: "tout", trumpf: tout, rang: 4 });
    kandidaten.sort(function (a, b) { return b.rang - a.rang; });
    for (var i = 0; i < kandidaten.length; i++) {
      if (kandidaten[i].rang > bisher) return kandidaten[i];
    }
    return null;
  }

  function sauWahl(sicht) {
    var opt = R.rufOptionen(sicht.hand || []);
    if (!opt.length) return null;
    var beste = opt[0], besteZahl = -1;
    for (var i = 0; i < opt.length; i++) {
      var f = opt[i];
      var zahl = (sicht.hand || []).filter(function (k) { return k.farbe === f && k.wert !== 12 && k.wert !== 11; }).length;
      if (zahl > besteZahl) { beste = f; besteZahl = zahl; }
    }
    return beste;
  }

  /* ------------------------------------------------------------- Karten */
  function kartenMap(hand) {
    var m = {};
    for (var i = 0; i < hand.length; i++) m[hand[i].id] = hand[i];
    return m;
  }
  function erlaubteListe(sicht) {
    var m = kartenMap(sicht.hand || []);
    var ids = Array.isArray(sicht.erlaubt) && sicht.erlaubt.length
      ? sicht.erlaubt : (sicht.hand || []).map(function (k) { return k.id; });
    var liste = [];
    for (var i = 0; i < ids.length; i++) if (m[ids[i]]) liste.push(m[ids[i]]);
    return liste;
  }
  function stichPunkte(sicht) {
    var s = 0;
    var stich = sicht.stich || [];
    for (var i = 0; i < stich.length; i++) s += R.kartenWert(stich[i].karte);
    return s;
  }
  function gewinntKarte(sicht, karte) {
    var stich = (sicht.stich || []).concat([{ sitz: sicht.sitz, karte: karte }]);
    return R.stichGewinner(stich, sicht.spielart, sicht.trumpf) === sicht.sitz;
  }
  function unseenKarten(sicht, hand) {
    var bekannt = {};
    var i;
    for (i = 0; i < hand.length; i++) bekannt[hand[i].id] = true;
    var ges = sicht.gespielt || [];
    for (i = 0; i < ges.length; i++) bekannt[ges[i].id] = true;
    var stich = sicht.stich || [];
    for (i = 0; i < stich.length; i++) bekannt[stich[i].karte.id] = true;
    return R.neuesDeck().filter(function (k) { return !bekannt[k.id]; });
  }
  function istMeister(k, sicht, unseen) {
    if (!unseen || !unseen.length) return true;
    var tr = istTr(k, sicht);
    var rk = rang(k, sicht);
    for (var i = 0; i < unseen.length; i++) {
      var u = unseen[i];
      if (istTr(u, sicht)) {
        if (!tr || rang(u, sicht) > rk) return false;
      } else if (!tr && u.farbe === k.farbe && rang(u, sicht) > rk) {
        return false;
      }
    }
    return true;
  }
  function sortiereNiedrig(liste, sicht) {
    return liste.slice().sort(function (a, b) {
      var ka = (istTr(a, sicht) ? 100 : 0) + rang(a, sicht);
      var kb = (istTr(b, sicht) ? 100 : 0) + rang(b, sicht);
      if (ka !== kb) return ka - kb;
      return a.id < b.id ? -1 : 1;
    });
  }
  function sortiereHoch(liste, sicht) {
    return sortiereNiedrig(liste, sicht).reverse();
  }
  function abwurfWert(k, sicht) {
    var s = 0;
    if (istTr(k, sicht)) s += 45;
    s += R.kartenWert(k) * 6;
    s += rang(k, sicht) * 0.15;
    return s;
  }
  function besterAbwurf(liste, sicht, ohneGewinner) {
    var pool = liste;
    if (ohneGewinner) {
      var verlierer = liste.filter(function (k) { return !gewinntKarte(sicht, k); });
      if (verlierer.length) pool = verlierer;
    }
    var sortiert = pool.slice().sort(function (a, b) {
      var wa = abwurfWert(a, sicht), wb = abwurfWert(b, sicht);
      if (wa !== wb) return wa - wb;
      return a.id < b.id ? -1 : 1;
    });
    return sortiert[0];
  }
  function billigsterGewinner(liste, sicht) {
    var gewinner = liste.filter(function (k) { return gewinntKarte(sicht, k); });
    if (!gewinner.length) return null;
    gewinner.sort(function (a, b) {
      var ka = (istTr(a, sicht) ? 100 : 0) + rang(a, sicht);
      var kb = (istTr(b, sicht) ? 100 : 0) + rang(b, sicht);
      if (ka !== kb) return ka - kb;
      return a.id < b.id ? -1 : 1;
    });
    return gewinner[0];
  }
  function teamVon(sicht) {
    var team = Array.isArray(sicht.teamBekannt) ? sicht.teamBekannt.slice() : [];
    if (team.indexOf(sicht.sitz) < 0) team.push(sicht.sitz);
    return team;
  }
  function punkteHoechste(liste, sicht, darfGewinnen) {
    var pool = darfGewinnen ? liste : liste.filter(function (k) { return !gewinntKarte(sicht, k); });
    if (!pool.length) return null;
    var sortiert = pool.slice().sort(function (a, b) {
      var pa = R.kartenWert(a), pb = R.kartenWert(b);
      if (pb !== pa) return pb - pa;
      var ta = istTr(a, sicht) ? 1 : 0, tb = istTr(b, sicht) ? 1 : 0;
      if (ta !== tb) return ta - tb;
      return rang(a, sicht) - rang(b, sicht);
    });
    return sortiert[0];
  }

  function leadWahl(sicht, karten, stufe, unseen) {
    var trumps = karten.filter(function (k) { return istTr(k, sicht); });
    var nicht = karten.filter(function (k) { return !istTr(k, sicht); });
    if (stufe === "leicht") {
      if (nicht.length) return sortiereNiedrig(nicht, sicht)[0];
      return sortiereNiedrig(trumps, sicht)[0];
    }
    var rolle = sicht.eigeneRolle;
    if (rolle === "spieler" && trumps.length >= 3) {
      if (stufe === "schwer") {
        var meisterT = trumps.filter(function (k) { return istMeister(k, sicht, unseen); });
        if (meisterT.length) return sortiereHoch(meisterT, sicht)[0];
      }
      if (trumps.length >= 4 || stufe === "mittel") return sortiereHoch(trumps, sicht)[0];
    }
    if (stufe === "schwer") {
      var meister = karten.filter(function (k) { return istMeister(k, sicht, unseen); });
      var meisterNicht = meister.filter(function (k) { return !istTr(k, sicht); });
      if (meisterNicht.length) return sortiereHoch(meisterNicht, sicht)[0];
      var meisterTrumpf = meister.filter(function (k) { return istTr(k, sicht); });
      if (meisterTrumpf.length) return sortiereHoch(meisterTrumpf, sicht)[0];
    }
    var sau = nicht.filter(function (k) { return k.wert === 14; });
    if (sau.length) return sortiereNiedrig(sau, sicht)[0];
    if (nicht.length) {
      var farbZahl = {};
      for (var i = 0; i < nicht.length; i++) {
        var f = nicht[i].farbe;
        farbZahl[f] = (farbZahl[f] || 0) + 1;
      }
      var beste = null, besteZahl = -1;
      for (var j = 0; j < R.FARBEN.length; j++) {
        var ff = R.FARBEN[j];
        if ((farbZahl[ff] || 0) > besteZahl) { beste = ff; besteZahl = farbZahl[ff] || 0; }
      }
      var derFarbe = nicht.filter(function (k) { return k.farbe === beste; });
      var ohnePunkte = derFarbe.filter(function (k) { return R.kartenWert(k) === 0; });
      return sortiereNiedrig(ohnePunkte.length ? ohnePunkte : derFarbe, sicht)[0];
    }
    return sortiereNiedrig(trumps.length ? trumps : karten, sicht)[0];
  }

  function karteWaehlen(sicht) {
    if (!sicht) return null;
    var karten = erlaubteListe(sicht);
    if (!karten.length) return null;
    if (karten.length === 1) return karten[0].id;
    var stufe = stufeVon(sicht);
    var stich = sicht.stich || [];
    var position = stich.length;
    var unseen = stufe === "schwer" ? unseenKarten(sicht, sicht.hand || []) : null;
    if (position === 0) return leadWahl(sicht, karten, stufe, unseen).id;

    var punkte = stichPunkte(sicht);
    var gewinner = R.stichGewinner(stich, sicht.spielart, sicht.trumpf);
    var team = teamVon(sicht);
    var partnerGewinnt = team.indexOf(gewinner) >= 0;

    if (partnerGewinnt) {
      if (stufe === "leicht") return besterAbwurf(karten, sicht, false).id;
      /* Der Partner holt den Stich: keine hohen Trümpfe verschwenden, beim
         letzten Spieler Punkte sicher dazuwerfen. */
      if (position === 3) {
        var schmieren = punkteHoechste(karten, sicht, false);
        if (schmieren) return schmieren.id;
        return besterAbwurf(karten, sicht, false).id;
      }
      var schonen = karten.filter(function (k) { return !istTr(k, sicht); });
      return besterAbwurf(schonen.length ? schonen : karten, sicht, false).id;
    }

    var bester = billigsterGewinner(karten, sicht);
    if (stufe === "leicht") {
      if (bester && punkte >= 10) return bester.id;
      return besterAbwurf(karten, sicht, true).id;
    }
    var besterMeister = bester && stufe === "schwer" ? istMeister(bester, sicht, unseen) : false;
    var lohnt = false;
    if (bester) {
      if (punkte >= 10) lohnt = true;
      else if (position === 3 && punkte > 0) lohnt = true;
      else if (punkte >= 4 && (besterMeister || !istTr(bester, sicht))) lohnt = true;
      else if (stufe === "schwer" && besterMeister && (punkte > 0 || !istTr(bester, sicht))) lohnt = true;
    }
    if (lohnt && bester) {
      /* Keinen hohen Trumpf für einen wertlosen Stich opfern, wenn eine
         Nicht-Trumpf-Karte denselben Stich gewinnt. */
      if (punkte < 10 && istTr(bester, sicht) && stufe !== "schwer") {
        var ohneT = karten.filter(function (k) { return !istTr(k, sicht) && gewinntKarte(sicht, k); });
        if (ohneT.length) return billigsterGewinner(ohneT, sicht).id;
      }
      return bester.id;
    }
    return besterAbwurf(karten, sicht, true).id;
  }

  /* Ein vollständiger Bot-Schritt als Aktion (für Oberfläche und Tests). */
  function aktion(sicht) {
    if (!sicht || sicht.zug !== sicht.sitz) return null;
    var phase = sicht.phase;
    if (phase === "bieten") {
      var w = bietenWahl(sicht);
      if (w) return { art: "bieten", spielart: w.art, trumpf: w.trumpf };
      return { art: "weiter" };
    }
    if (phase === "sauWahl") {
      var f = sauWahl(sicht);
      return f ? { art: "sauWaehlen", farbe: f } : null;
    }
    if (phase === "spiel") {
      var id = karteWaehlen(sicht);
      return id ? { art: "karte", karte: id } : null;
    }
    return null;
  }

  return {
    stufeVon: stufeVon, rufStaerke: rufStaerke, bietenWahl: bietenWahl,
    sauWahl: sauWahl, karteWaehlen: karteWaehlen, aktion: aktion
  };
});
