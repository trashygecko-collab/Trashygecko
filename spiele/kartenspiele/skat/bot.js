/* Skat – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch (eigene Hand, Reizstand,
   Stich, Punkte, Spielart). Sie wählen niemals zufällig: Reizwert, Ansage,
   Drücken und jede Karte folgen aus der Spielsituation und der Stufe.
   Jede Aktion geht durch dieselben Regelprüfungen wie beim Menschen.

   Stufen:
     leicht  – reizt vorsichtiger, spielt folgsam die höchste Karte beim
               Ausspielen und wirft sonst die niedrigste ab
     mittel  – reizt nach Spielwert, wählt die beste Farb-/Grand-/Null-Idee,
               bedient, trumpft und wirft Punkte nur ab, wenn es nicht schadet
     schwer  – zählt zusätzlich die noch unseen Karten (Meisterkarten),
               spielt mit dem Partner zusammen und hält Trümpfe zurück */
(function (root, factory) {
  var R = root.SkatRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.SkatBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function farbKarten(hand, farbe) {
    return hand.filter(function (k) { return k.farbe === farbe && !(k.wert === 11 && falschTrumpf(k)); });
  }
  /* kleine Hilfe: Buben werden oben in istTrumpf behandelt; hier nur zählen */
  function falschTrumpf() { return true; }

  function anzahlTrumpf(hand, spielart) {
    return hand.filter(function (k) { return R.istTrumpf(k, spielart, spielart === "grand" ? null : spielart); }).length;
  }
  function seitAugen(hand, spielart) {
    var summe = 0;
    for (var i = 0; i < hand.length; i++) {
      if (!R.istTrumpf(hand[i], spielart, spielart === "grand" ? null : spielart)) summe += R.kartenWert(hand[i]);
    }
    return summe;
  }
  function besterFarbPlan(hand, handFlag) {
    var möglich = [];
    var arten = ["karo", "herz", "pik", "kreuz", "grand"];
    for (var i = 0; i < arten.length; i++) {
      var art = arten[i];
      var trumpf = art === "grand" ? null : art;
      var sp = R.spitzenBerechnen(hand, art);
      var stufen = R.stufenBasis(handFlag, false, false, false);
      var wert = R.GRUNDWERT[art] * (sp.anzahl + stufen);
      var trumpfAnzahl = 0;
      var aesen = 0, zehnen = 0, punkte = 0;
      for (var j = 0; j < hand.length; j++) {
        var k = hand[j];
        punkte += R.kartenWert(k);
        if (R.istTrumpf(k, art, trumpf)) {
          trumpfAnzahl++;
        } else {
          if (k.wert === 14) aesen++;
          if (k.wert === 10) zehnen++;
        }
      }
      var trumpfKarten = hand.filter(function (k2) { return R.istTrumpf(k2, art, trumpf); }).length;
      var laengste = 0;
      for (var f = 0; f < R.FARBEN.length; f++) {
        if (art !== "grand" && R.FARBEN[f] === art) continue;
        var n = 0;
        for (var q = 0; q < hand.length; q++) {
          if (hand[q].farbe === R.FARBEN[f] && !R.istTrumpf(hand[q], art, trumpf)) n++;
        }
        if (n > laengste) laengste = n;
      }
      var score = wert + trumpfKarten * 3 + aesen * 4 + zehnen * 1.5 + laengste * 1.2 + punkte * 0.05;
      if (trumpfKarten < 3) score -= (3 - trumpfKarten) * 5;
      if (art === "grand" && trumpfKarten < 2) score -= 15;
      möglich.push({
        spielart: art, wert: wert, spitzen: sp, trumpfAnzahl: trumpfKarten,
        aesen: aesen, score: score, hand: !!handFlag, art: "farb"
      });
    }
    return möglich;
  }

  function nullRisiko(k) {
    switch (k.wert) {
      case 14: return 6;
      case 10: return 5;
      case 13: return 3.5;
      case 12: return 2.5;
      case 11: return 2;
      case 9: return 1.5;
      case 8: return 1;
      case 7: return 0.5;
    }
    return 2;
  }
  function nullRisikoSumme(hand) {
    var s = 0;
    for (var i = 0; i < hand.length; i++) s += nullRisiko(hand[i]);
    return s;
  }
  function nullRisikoNachAbwurf(hand) {
    var sortiert = hand.slice().sort(function (a, b) { return nullRisiko(b) - nullRisiko(a); });
    return nullRisikoSumme(sortiert.slice(2));
  }
  function nullMoeglich(hand, handFlag, stufe) {
    var wert = R.nullWert(handFlag, false);
    var risiko = handFlag ? nullRisikoSumme(hand) : nullRisikoNachAbwurf(hand) + 2.0;
    var grenze = handFlag ? 10 : 13;
    if (stufe === "leicht") grenze -= 2;
    if (stufe === "schwer") grenze += 1;
    return risiko <= grenze ? { risiko: risiko, wert: wert } : null;
  }

  /* Wählt das beste Spiel aus der Hand. Reizwert wird bevorzugt eingehalten. */
  function plane(hand, handFlag, reizwert, stufe) {
    var kandidaten = besterFarbPlan(hand, handFlag);
    var nullInfo = nullMoeglich(hand, handFlag, stufe);
    if (nullInfo) {
      var nullWert = nullInfo.wert;
      if (nullWert >= (reizwert || 0)) {
        kandidaten.push({
          spielart: "null", wert: nullWert, hand: !!handFlag, art: "null",
          spitzen: { anzahl: 0, mit: false, text: "ohne 0" }, trumpfAnzahl: 0, aesen: 0,
          risiko: nullInfo.risiko,
          score: 140 - nullInfo.risiko * 7 + (stufe === "schwer" ? 12 : stufe === "leicht" ? -12 : 0)
        });
      }
    }
    var gueltig = kandidaten.filter(function (p) { return p.wert >= (reizwert || 0); });
    var pool = gueltig.length ? gueltig : kandidaten;
    pool.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (b.wert !== a.wert) return b.wert - a.wert;
      return a.spielart < b.spielart ? -1 : 1;
    });
    return pool[0];
  }

  /* Reizlimit: höchster Wert, den der Bot für sein geplantes Spiel hält. */
  function reizLimit(sicht) {
    if (!sicht || !Array.isArray(sicht.hand) || sicht.hand.length !== 10) return 0;
    var stufe = stufeVon(sicht);
    var plan = plane(sicht.hand, false, 0, stufe);
    var limit = plan ? plan.wert : 0;
    if (stufe === "leicht") limit = Math.max(0, limit - 2);
    if (limit < 18) return 0;
    return limit;
  }

  function skatWahl(sicht) {
    var stufe = stufeVon(sicht);
    var pick = plane(sicht.hand, false, sicht.reizwert, stufe);
    /* Hand nur bei sehr starkem Blatt und wenn der Reizwert sicher gedeckt ist. */
    var handPlan = plane(sicht.hand, true, sicht.reizwert, stufe);
    if (handPlan && handPlan.art === "farb" && handPlan.wert >= sicht.reizwert &&
        handPlan.trumpfAnzahl >= 6 && handPlan.spitzen.anzahl >= 3 &&
        (!pick || handPlan.wert >= pick.wert)) {
      return { hand: true, plan: handPlan };
    }
    return { hand: false, plan: pick };
  }

  function druecken(sicht) {
    var stufe = stufeVon(sicht);
    var hand = sicht.hand;
    var plan = plane(hand, false, sicht.reizwert, stufe);
    if (!plan) return hand.slice(0, 2).map(function (k) { return k.id; });
    var art = plan.spielart;
    var trumpf = art === "grand" ? null : art;
    var kandidaten = hand.slice();
    kandidaten.sort(function (a, b) {
      var da, db;
      if (art === "null") {
        da = nullRisiko(a); db = nullRisiko(b);
      } else {
        var ta = R.istTrumpf(a, art, trumpf), tb = R.istTrumpf(b, art, trumpf);
        var fa = hand.filter(function (x) { return x.farbe === a.farbe; }).length;
        var fb = hand.filter(function (x) { return x.farbe === b.farbe; }).length;
        da = (10 - R.kartenWert(a)) * 4 + (ta ? -60 : 20) + (ta ? 0 : (7 - fa) * 2) - a.wert * 0.05;
        db = (10 - R.kartenWert(b)) * 4 + (tb ? -60 : 20) + (tb ? 0 : (7 - fb) * 2) - b.wert * 0.05;
      }
      if (db !== da) return db - da;
      return a.id < b.id ? -1 : 1;
    });
    return [kandidaten[0].id, kandidaten[1].id];
  }

  function ansage(sicht) {
    var stufe = stufeVon(sicht);
    var handFlag = !!sicht.handSpiel;
    var plan = plane(sicht.hand, handFlag, sicht.reizwert, stufe);
    if (!plan) plan = plane(sicht.hand, handFlag, 0, stufe);
    return { spielart: plan.spielart, schneider: false, schwarz: false, ouvert: false };
  }

  /* ------------------------------------------------------------- Karten */
  function kartenMap(hand) {
    var m = {};
    for (var i = 0; i < hand.length; i++) m[hand[i].id] = hand[i];
    return m;
  }
  function erlaubteListe(sicht) {
    var m = kartenMap(sicht.hand || []);
    var ids = Array.isArray(sicht.erlaubt) && sicht.erlaubt.length ? sicht.erlaubt : (sicht.hand || []).map(function (k) { return k.id; });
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
  function rang(k, sicht) { return R.kartenRang(k, sicht.spielart, sicht.trumpf); }
  function istTr(k, sicht) { return R.istTrumpf(k, sicht.spielart, sicht.trumpf); }

  function unseenKarten(sicht, hand) {
    var bekannt = {};
    var i;
    for (i = 0; i < hand.length; i++) bekannt[hand[i].id] = true;
    var ges = sicht.gespielt || [];
    for (i = 0; i < ges.length; i++) bekannt[ges[i].id] = true;
    var stich = sicht.stich || [];
    for (i = 0; i < stich.length; i++) bekannt[stich[i].karte.id] = true;
    var alle = R.neuesDeck();
    return alle.filter(function (k) { return !bekannt[k.id]; });
  }
  function istMeister(k, sicht, unseen) {
    if (!unseen || !unseen.length) return false;
    var sp = sicht.spielart, tr = sicht.trumpf;
    if (R.istTrumpf(k, sp, tr)) {
      var rk = rang(k, sicht);
      for (var i = 0; i < unseen.length; i++) {
        if (R.istTrumpf(unseen[i], sp, tr) && rang(unseen[i], sicht) > rk) return false;
      }
      return true;
    }
    var r2 = rang(k, sicht);
    for (var j = 0; j < unseen.length; j++) {
      var u = unseen[j];
      if (R.istTrumpf(u, sp, tr)) return false; /* jeder unseen Trumpf kann stechen */
      if (u.farbe === k.farbe && rang(u, sicht) > r2) return false;
    }
    return true;
  }

  function sortiereNiedrig(liste, sicht) {
    return liste.slice().sort(function (a, b) {
      var ra = rang(a, sicht), rb = rang(b, sicht);
      if (ra !== rb) return ra - rb;
      return a.id < b.id ? -1 : 1;
    });
  }
  function sortiereHoch(liste, sicht) {
    var l = sortiereNiedrig(liste, sicht);
    return l.reverse();
  }
  /* Karte zum Abwerfen: 0-Punkte und Nicht-Trumpf zuerst, niedrige Trümpfe zuletzt. */
  function abwurfWert(k, sicht) {
    var s = 0;
    if (istTr(k, sicht)) s += (k.wert === 11 ? 120 : 55);
    s += R.kartenWert(k) * 6;
    s -= (14 - k.wert) * 0.2;
    return s;
  }
  function besterAbwurf(liste, sicht, stufe, ohneGewinner) {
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
  function partnerSitz(sicht) {
    if (sicht.alleinspieler === null || sicht.alleinspieler === undefined) return -1;
    if (sicht.alleinspieler === sicht.sitz) return -1;
    return 3 - sicht.alleinspieler - sicht.sitz;
  }

  function leadWahl(sicht, karten, stufe, istAllein, partner, unseen) {
    if (stufe === "leicht") return sortiereHoch(karten, sicht)[0];
    var sp = sicht.spielart, tr = sicht.trumpf;
    var trumps = karten.filter(function (k) { return istTr(k, sicht); });
    var nicht = karten.filter(function (k) { return !istTr(k, sicht); });
    if (istAllein) {
      if (stufe === "schwer") {
        var meister = karten.filter(function (k) { return istMeister(k, sicht, unseen); });
        if (trumps.length && (trumps.length >= 2 || meister.some(function (k) { return istTr(k, sicht); }))) {
          /* Trumpf ziehen, höchster zuerst */
          var th = sortiereHoch(trumps, sicht)[0];
          if (meister.indexOf(th) >= 0 || trumps.length >= 3) return th;
        }
        var mNicht = meister.filter(function (k) { return !istTr(k, sicht); });
        if (mNicht.length) return sortiereHoch(mNicht, sicht)[0];
        if (trumps.length >= 2) return sortiereHoch(trumps, sicht)[0];
      } else {
        if (trumps.length >= 2) return sortiereHoch(trumps, sicht)[0];
        var aesen = nicht.filter(function (k) { return k.wert === 14; });
        if (aesen.length) return sortiereHoch(aesen, sicht)[0];
      }
      /* lange Nicht-Trumpf-Farbe niedrig anspielen */
      if (nicht.length) {
        var farbZahl = {};
        for (var i = 0; i < nicht.length; i++) farbZahl[nicht[i].farbe] = (farbZahl[nicht[i].farbe] || 0) + 1;
        var beste = null, besteZahl = -1;
        for (var f in farbZahl) if (farbZahl[f] > besteZahl) { beste = f; besteZahl = farbZahl[f]; }
        var derFarbe = nicht.filter(function (k) { return k.farbe === beste; });
        var ohnePunkte = derFarbe.filter(function (k) { return R.kartenWert(k) === 0; });
        return sortiereNiedrig(ohnePunkte.length ? ohnePunkte : derFarbe, sicht)[0];
      }
      return sortiereNiedrig(karten, sicht)[0];
    }
    /* Verteidiger */
    if (stufe === "schwer") {
      var meisterD = karten.filter(function (k) { return istMeister(k, sicht, unseen); });
      var mNichtD = meisterD.filter(function (k) { return !istTr(k, sicht); });
      if (mNichtD.length) return sortiereHoch(mNichtD, sicht)[0];
    }
    if (nicht.length) {
      var zahl = {};
      for (var j = 0; j < nicht.length; j++) zahl[nicht[j].farbe] = (zahl[nicht[j].farbe] || 0) + 1;
      var wahl = null, maxZahl = -1;
      for (var ff in zahl) if (zahl[ff] > maxZahl) { wahl = ff; maxZahl = zahl[ff]; }
      var kandidaten = nicht.filter(function (k) { return k.farbe === wahl; });
      var nullen = kandidaten.filter(function (k) { return R.kartenWert(k) === 0; });
      return sortiereNiedrig(nullen.length ? nullen : kandidaten, sicht)[0];
    }
    return sortiereNiedrig(trumps.length ? trumps : karten, sicht)[0];
  }

  function nullWahl(sicht, karten, istAllein, stufe) {
    var stich = sicht.stich || [];
    var position = stich.length;
    if (position === 0) return sortiereNiedrig(karten, sicht)[0];
    var verlierer = karten.filter(function (k) { return !gewinntKarte(sicht, k); });
    if (istAllein) {
      if (verlierer.length) {
        if (stufe === "leicht") return sortiereNiedrig(verlierer, sicht)[0];
        /* hohe gefährliche Karte loswerden, solange der Stich verloren geht */
        return sortiereHoch(verlierer, sicht)[0];
      }
      return sortiereNiedrig(karten, sicht)[0];
    }
    /* Verteidiger: Alleinspieler soll den Stich machen. */
    var dekl = sicht.alleinspieler;
    var deklImStich = stich.some(function (x) { return x.sitz === dekl; });
    var gewinner = R.stichGewinner(stich, sicht.spielart, sicht.trumpf);
    if (deklImStich && gewinner === dekl) {
      if (verlierer.length) return sortiereNiedrig(verlierer, sicht)[0];
      return sortiereNiedrig(karten, sicht)[0];
    }
    if (deklImStich) {
      /* Partner gewinnt gerade: nicht übernehmen */
      if (verlierer.length) return sortiereNiedrig(verlierer, sicht)[0];
      return sortiereNiedrig(karten, sicht)[0];
    }
    return sortiereNiedrig(karten, sicht)[0];
  }

  function ramschWahl(sicht, karten, stufe) {
    var stich = sicht.stich || [];
    if (stich.length === 0) {
      return sortiereNiedrig(karten, sicht)[0];
    }
    var verlierer = karten.filter(function (k) { return !gewinntKarte(sicht, k); });
    if (verlierer.length) {
      if (stufe === "leicht") return sortiereNiedrig(verlierer, sicht)[0];
      /* Punkte loswerden, ohne den Stich zu gewinnen */
      var sortiert = verlierer.slice().sort(function (a, b) {
        var pa = R.kartenWert(a), pb = R.kartenWert(b);
        if (pb !== pa) return pb - pa;
        return rang(a, sicht) - rang(b, sicht);
      });
      return sortiert[0];
    }
    return sortiereNiedrig(karten, sicht)[0];
  }

  function karteWaehlen(sicht) {
    if (!sicht) return null;
    var karten = erlaubteListe(sicht);
    if (!karten.length) return null;
    if (karten.length === 1) return karten[0].id;
    var stufe = stufeVon(sicht);
    var istAllein = sicht.alleinspieler === sicht.sitz;
    var partner = partnerSitz(sicht);
    var stich = sicht.stich || [];
    var position = stich.length;
    var sp = sicht.spielart;

    if (sp === "null") {
      return nullWahl(sicht, karten, istAllein, stufe).id;
    }
    if (sp === "ramsch") {
      return ramschWahl(sicht, karten, stufe).id;
    }

    var unseen = stufe === "schwer" ? unseenKarten(sicht, sicht.hand || []) : null;
    if (position === 0) {
      return leadWahl(sicht, karten, stufe, istAllein, partner, unseen).id;
    }

    var punkte = stichPunkte(sicht);
    var gewinner = R.stichGewinner(stich, sp, sicht.trumpf);
    var partnerGewinnt = partner >= 0 && gewinner === partner;

    if (stufe === "leicht") {
      var gw = billigsterGewinner(karten, sicht);
      if (gw && punkte >= 4) return gw.id;
      return sortiereNiedrig(karten.filter(function (k) { return R.kartenWert(k) === 0; }), sicht).concat(sortiereNiedrig(karten, sicht))[0].id;
    }

    /* Partner gewinnt beim Verteidiger: hohe Punkte sicher dazuwerfen,
       ohne den Partner zu übernehmen. */
    if (!istAllein && partnerGewinnt) {
      if (position === 2) {
        var unterPartner = karten.filter(function (k) { return !gewinntKarte(sicht, k); });
        if (unterPartner.length) {
          unterPartner.sort(function (a, b) {
            var pa = R.kartenWert(a), pb = R.kartenWert(b);
            if (pb !== pa) return pb - pa;
            var ta = istTr(a, sicht) ? 1 : 0, tb = istTr(b, sicht) ? 1 : 0;
            if (ta !== tb) return ta - tb;
            return rang(a, sicht) - rang(b, sicht);
          });
          return unterPartner[0].id;
        }
        return billigsterGewinner(karten, sicht).id;
      }
      /* Partner ist noch nicht dran (wir sitzen als Zweiter): niedrig abgeben */
      return besterAbwurf(karten, sicht, stufe, false).id;
    }

    var bester = billigsterGewinner(karten, sicht);
    if (!istAllein) {
      /* Verteidiger gegen den Alleinspieler */
      if (gewinner === sicht.alleinspieler) {
        if (bester) {
          var istTrumpfKarte = istTr(bester, sicht);
          var meister = unseen ? istMeister(bester, sicht, unseen) : false;
          var lohnt = position === 2 || punkte >= 10 || meister || !istTrumpfKarte;
          if (stufe === "schwer") {
            if (position === 2) lohnt = true;
            else if (!lohnt && punkte >= 4 && !istTrumpfKarte) lohnt = true;
          }
          if (lohnt) {
            /* hohen Trumpf nicht für einen 0-Punkte-Stich opfern, wenn billigere
               Nicht-Trumpf-Karte gewinnt */
            if (position < 2 && punkte === 0 && istTrumpfKarte && !meister) {
              var ohneTrumpf = karten.filter(function (k) { return !istTr(k, sicht) && gewinntKarte(sicht, k); });
              if (ohneTrumpf.length) return billigsterGewinner(ohneTrumpf, sicht).id;
              return besterAbwurf(karten, sicht, stufe, true).id;
            }
            return bester.id;
          }
        }
        return besterAbwurf(karten, sicht, stufe, true).id;
      }
      /* Kein Alleinspieler gewinnt gerade (z. B. Partner oder noch offen) */
      if (bester) {
        var nurNonTrump = !istTr(bester, sicht);
        var M = unseen ? istMeister(bester, sicht, unseen) : false;
        if (position === 2 || M || (nurNonTrump && punkte >= 10) || (punkte >= 10)) return bester.id;
      }
      return besterAbwurf(karten, sicht, stufe, true).id;
    }

    /* Alleinspieler */
    if (bester) {
      if (position === 2) return bester.id;
      var bTr = istTr(bester, sicht);
      var bMeister = unseen ? istMeister(bester, sicht, unseen) : false;
      if (schwer_oder_mittel(stufe)) {
        if (bMeister) return bester.id;
        if (!bTr) return bester.id; /* mit gleicher Farbe billig gewinnen */
        if (punkte >= 10) return bester.id;
        if (punkte >= 4 && stufe === "schwer") return bester.id;
      }
      return besterAbwurf(karten, sicht, stufe, true).id;
    }
    return besterAbwurf(karten, sicht, stufe, true).id;
  }
  function schwer_oder_mittel(stufe) { return stufe === "mittel" || stufe === "schwer"; }

  /* Ein vollständiger Bot-Schritt als Aktion (für Oberfläche und Connector). */
  function aktion(sicht) {
    if (!sicht || sicht.zug !== sicht.sitz) return null;
    var phase = sicht.phase;
    if (phase === "reizen") {
      var rz = sicht.reiz;
      if (!rz || rz.zug !== sicht.sitz) return null;
      var limit = reizLimit(sicht);
      if (sicht.sitz === rz.anbieter) {
        var next = rz.naechster;
        if (next && next <= limit) return { art: "bieten", wert: next };
        return { art: "passen" };
      }
      if (rz.hoerer === sicht.sitz && rz.wert > 0) {
        if (rz.wert <= limit) return { art: "halten" };
        return { art: "passen" };
      }
      return null;
    }
    if (phase === "vorhandWahl") {
      return reizLimit(sicht) >= 18 ? { art: "vorhandSpielen" } : { art: "passen" };
    }
    if (phase === "skatWahl") {
      var w = skatWahl(sicht);
      return w.hand ? { art: "handSpielen" } : { art: "skatAufnehmen" };
    }
    if (phase === "druecken") {
      return { art: "druecken", karten: druecken(sicht) };
    }
    if (phase === "ansage") {
      return { art: "ansagen", angabe: ansage(sicht) };
    }
    if (phase === "spiel") {
      var id = karteWaehlen(sicht);
      return id ? { art: "karte", karte: id } : null;
    }
    return null;
  }

  return {
    reizLimit: reizLimit, skatWahl: skatWahl, druecken: druecken, ansage: ansage,
    karteWaehlen: karteWaehlen, aktion: aktion, plane: plane,
    nullMoeglich: nullMoeglich
  };
});
