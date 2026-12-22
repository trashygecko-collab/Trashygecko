/* Doppelkopf – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch: eigene Hand, Vorbehalt,
   Stich, eigene Rolle (Re, Kontra, Soloist, unklar), bekannte Partner und
   bekannte Gegner, öffentliche Ansagen und Absagen. Sie spielen nie zufällig:
   Vorbehalt, Ansage, Absage und jede Karte folgen aus Blatt, Rolle, Wissen und
   Stufe. Jede Aktion geht durch dieselben Regelprüfungen wie beim Menschen. */
(function (root, factory) {
  var R = root.DoppelkopfRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.DoppelkopfBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function istTr(k, sicht) { return R.istTrumpf(k, sicht.spielart, sicht.trumpf); }
  function rang(k, sicht) { return R.kartenRang(k, sicht.spielart, sicht.trumpf); }
  function punkteSumme(hand) {
    var s = 0;
    for (var i = 0; i < hand.length; i++) s += R.kartenWert(hand[i]);
    return s;
  }

  /* Kraft eines Blattes im Normalspiel (Trumpfzahl, Dullen, Damen, Buben, Asse). */
  function normalKraft(hand) {
    var tr = 0, dullen = 0, damen = 0, buben = 0, asse = 0;
    for (var i = 0; i < (hand || []).length; i++) {
      var k = hand[i];
      if (R.istTrumpf(k, "normalspiel", null)) {
        tr++;
        if (k.farbe === "herz" && k.wert === 10) dullen++;
        else if (k.wert === 12) damen++;
        else if (k.wert === 11) buben++;
      } else if (k.wert === 14) {
        asse++;
      }
    }
    return tr * 1.0 + dullen * 2.5 + damen * 0.9 + buben * 0.7 + asse * 1.6 + punkteSumme(hand || []) * 0.02;
  }

  /* ------------------------------------------------------------ Vorbehalt */
  function soloKandidat(hand, stufe) {
    var tr = 0, dullen = 0, damen = 0, buben = 0, asse = 0, zehner = 0;
    for (var i = 0; i < hand.length; i++) {
      var k = hand[i];
      if (R.istTrumpf(k, "normalspiel", null)) {
        tr++;
        if (k.farbe === "herz" && k.wert === 10) dullen++;
        else if (k.wert === 12) damen++;
        else if (k.wert === 11) buben++;
      } else if (k.wert === 14) {
        asse++;
      } else if (k.wert === 10) {
        zehner++;
      }
    }
    var kraft = normalKraft(hand);
    var cands = [];
    var leicht = stufe === "leicht";
    var mittel = stufe === "mittel";
    /* Trumpfsolo: viele Trümpfe und hohe Karten */
    if (tr >= 9 && kraft >= (leicht ? 23 : mittel ? 20.5 : 19)) {
      cands.push({ art: "trumpfsolo", trumpf: null, score: kraft + tr * 0.5 });
    }
    /* Damensolo: mindestens fünf Damen */
    if (damen >= 5 && (leicht ? damen >= 6 && asse >= 1 : damen >= 6 || asse >= 1)) {
      cands.push({ art: "damensolo", trumpf: null, score: damen * 2.2 + asse * 1.2 + zehner * 0.3 });
    }
    /* Bubensolo: mindestens fünf Buben */
    if (buben >= 5 && (leicht ? buben >= 6 && asse >= 1 : buben >= 6 || asse >= 1)) {
      cands.push({ art: "bubensolo", trumpf: null, score: buben * 2.2 + asse * 1.2 + zehner * 0.3 });
    }
    /* Fleischlos: viele Asse und Zehnen */
    if (asse >= 3 && (asse + zehner) >= (leicht ? 6 : 5)) {
      cands.push({ art: "fleischlos", trumpf: null, score: asse * 2.4 + zehner * 1.1 + kraft * 0.2 });
    }
    /* Farbsolo: lange, starke Farbe */
    for (var f = 0; f < R.FARBEN.length; f++) {
      var farbe = R.FARBEN[f];
      if (farbe === "karo") continue; /* Farbsolo Karo ist das Trumpfsolo */
      var farbKarten = hand.filter(function (k) {
        return k.farbe === farbe && k.wert !== 12 && k.wert !== 11;
      });
      if (farbKarten.length >= 3 && farbKarten.some(function (k) { return k.wert === 14 || k.wert === 10; }) &&
          kraft >= (leicht ? 22 : mittel ? 18.5 : 17)) {
        cands.push({ art: "farbsolo", trumpf: farbe, score: kraft + farbKarten.length });
      }
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.score - a.score; });
    return cands[0];
  }

  function vorbehaltWahl(sicht) {
    var hand = sicht.hand || [];
    var stufe = stufeVon(sicht);
    var solo = soloKandidat(hand, stufe);
    if (solo) return { art: "vorbehalt", spielart: solo.art, trumpf: solo.trumpf };
    if (R.hatBeideKreuzDamen(hand)) return { art: "vorbehalt", spielart: "hochzeit", trumpf: null };
    return { art: "gesund" };
  }

  /* --------------------------------------------------------------- Ansagen */
  function ansageWahl(sicht) {
    var opt = Array.isArray(sicht.ansageOptionen) ? sicht.ansageOptionen : [];
    if (!opt.length) return null;
    var stufe = stufeVon(sicht);
    var hand = sicht.hand || [];
    var kraft = normalKraft(hand);
    for (var i = 0; i < opt.length; i++) {
      var a = opt[i];
      if (a === "re" || a === "kontra") {
        var grenze = stufe === "leicht" ? 19.5 : stufe === "mittel" ? 16.2 : 15;
        if (kraft >= grenze) return a;
      }
    }
    var idx = stufe === "leicht" ? 0 : stufe === "mittel" ? 1 : 2;
    var absGrenzen = {
      keine90: [999, 21.5, 19.5],
      keine60: [999, 26, 23],
      keine30: [999, 999, 27],
      schwarz: [999, 999, 34]
    };
    for (var j = 0; j < opt.length; j++) {
      var b = opt[j];
      if (absGrenzen[b] && kraft >= absGrenzen[b][idx]) return b;
    }
    return null;
  }

  /* ---------------------------------------------------------------- Karten */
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
  /* Kann eine unbekannte Karte diese (ausgespielte oder im Stich liegende)
     Karte noch überbieten? */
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
  function besterAbwurf(liste, sicht) {
    var verlierer = liste.filter(function (k) { return !gewinntKarte(sicht, k); });
    var pool = verlierer.length ? verlierer : liste;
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
  /* Augen auf einen sicheren Partnerstich geben: hohe Fehlkarten zuerst,
     Trumpf nur, wenn nichts anderes geht. */
  function schmierWahl(liste, sicht) {
    var nicht = liste.filter(function (k) { return !istTr(k, sicht); });
    var pool = nicht.length ? nicht : liste;
    var sortiert = pool.slice().sort(function (a, b) {
      var pa = R.kartenWert(a), pb = R.kartenWert(b);
      if (pb !== pa) return pb - pa;
      return rang(a, sicht) - rang(b, sicht);
    });
    return sortiert[0];
  }

  function leadWahl(sicht, karten, stufe, unseen) {
    var trumps = karten.filter(function (k) { return istTr(k, sicht); });
    var nicht = karten.filter(function (k) { return !istTr(k, sicht); });
    var rolle = sicht.eigeneRolle;
    if (stufe === "leicht") {
      if (nicht.length) return sortiereNiedrig(nicht, sicht)[0];
      return sortiereNiedrig(trumps, sicht)[0];
    }
    var trumpfZiel = rolle === "solo" ? 3 : rolle === "re" ? 5 : 6;
    if ((rolle === "solo" || rolle === "re" || rolle === "kontra") && trumps.length >= trumpfZiel) {
      if (stufe === "schwer") {
        var meisterT = trumps.filter(function (k) { return istMeister(k, sicht, unseen); });
        if (meisterT.length) return sortiereHoch(meisterT, sicht)[0];
      }
      return sortiereHoch(trumps, sicht)[0];
    }
    var asse = nicht.filter(function (k) { return k.wert === 14; });
    if (asse.length && !(rolle === "solo" && trumps.length >= 5)) {
      return sortiereNiedrig(asse, sicht)[0];
    }
    if (rolle === "solo" && trumps.length >= 3) return sortiereHoch(trumps, sicht)[0];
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
      return sortiereNiedrig(derFarbe, sicht)[0];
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
    var pos = stich.length;
    var unseen = stufe === "schwer" ? unseenKarten(sicht, sicht.hand || []) : null;
    if (pos === 0) return leadWahl(sicht, karten, stufe, unseen).id;

    var punkte = stichPunkte(sicht);
    var gewinner = R.stichGewinner(stich, sicht.spielart, sicht.trumpf);
    var rolle = sicht.eigeneRolle;
    var partner = Array.isArray(sicht.partnerBekannt) ? sicht.partnerBekannt : [];
    var gegner = Array.isArray(sicht.gegnerBekannt) ? sicht.gegnerBekannt : [];
    var partnerGewinnt = gewinner === sicht.sitz || partner.indexOf(gewinner) >= 0;
    var gegnerGewinnt = gegner.indexOf(gewinner) >= 0;

    if (partnerGewinnt) {
      if (stufe === "leicht") return besterAbwurf(karten, sicht).id;
      if (pos === 3) return schmierWahl(karten, sicht).id;
      var gewinnerKarte = null;
      for (var i = 0; i < stich.length; i++) if (stich[i].sitz === gewinner) gewinnerKarte = stich[i].karte;
      if (gewinnerKarte && unseen && istMeister(gewinnerKarte, sicht, unseen)) {
        return schmierWahl(karten, sicht).id;
      }
      /* Partner führt: keine hohen Trümpfe verschwenden, niedrig abwerfen. */
      var schonen = karten.filter(function (k) { return !istTr(k, sicht); });
      return besterAbwurf(schonen.length ? schonen : karten, sicht).id;
    }

    if (gegnerGewinnt || rolle === "solo") {
      var bester = billigsterGewinner(karten, sicht);
      var lohnt = false;
      if (bester) {
        if (punkte >= 10) lohnt = true;
        else if (pos === 3 && punkte > 0) lohnt = true;
        else if (stufe !== "leicht") {
          var bMeister = unseen ? istMeister(bester, sicht, unseen) : false;
          if (punkte >= 4 && (bMeister || !istTr(bester, sicht))) lohnt = true;
          else if (bMeister && (punkte > 0 || !istTr(bester, sicht))) lohnt = true;
        }
      }
      if (bester && lohnt) {
        /* Keinen hohen Trumpf für einen wertlosen Stich opfern, wenn eine
           Fehlkarte denselben Stich gewinnt. */
        if (punkte < 10 && istTr(bester, sicht) && stufe !== "schwer") {
          var ohneT = karten.filter(function (k) { return !istTr(k, sicht) && gewinntKarte(sicht, k); });
          if (ohneT.length) return billigsterGewinner(ohneT, sicht).id;
        }
        return bester.id;
      }
      return besterAbwurf(karten, sicht).id;
    }

    /* Partner noch unbekannt (Partner noch nicht erkannt oder Hochzeit noch
       offen): vorsichtig spielen, nur sichere Stiche selbst holen. */
    if (stufe === "leicht") return besterAbwurf(karten, sicht).id;
    var billig = billigsterGewinner(karten, sicht);
    if (billig) {
      if (pos === 3 && punkte > 0) return billig.id;
      if (punkte >= 10) return billig.id;
      if (!istTr(billig, sicht) && stufe === "schwer") return billig.id;
    }
    return besterAbwurf(karten, sicht).id;
  }

  /* Ein vollständiger Bot-Schritt als Aktion (für Oberfläche und Tests). */
  function aktion(sicht) {
    if (!sicht || sicht.zug !== sicht.sitz) return null;
    var phase = sicht.phase;
    if (phase === "vorbehalt") return vorbehaltWahl(sicht);
    if (phase === "spiel") {
      var a = ansageWahl(sicht);
      if (a) return { art: "ansage", ansage: a };
      var id = karteWaehlen(sicht);
      return id ? { art: "karte", karte: id } : null;
    }
    return null;
  }

  return {
    stufeVon: stufeVon, normalKraft: normalKraft, soloKandidat: soloKandidat,
    vorbehaltWahl: vorbehaltWahl, ansageWahl: ansageWahl,
    karteWaehlen: karteWaehlen, aktion: aktion
  };
});
