/* Bridge – Computergegner (leicht, mittel, schwer).

   Die Bots bekommen dieselbe Sicht wie ein Mensch (eigene Hand, Reizung,
   offener Dummy, Stich, erlaubte Karten). Sie wählen nie zufällig: Gebot und
   Karte folgen aus der Handbewertung (Punkte, Verteilung, Länge) und der
   Stichsituation. Jede Aktion geht durch dieselben Regelprüfungen wie beim
   Menschen.

   Stufen:
     leicht  – öffnet erst ab 13 Punkten ohne Verteilungspunkte, überbietet
               nicht, spielt die niedrigste erlaubte Karte
     mittel  – natürliches Reizen (12 Punkte, Verteilung, Überruf, Antworten),
               zweite Hand niedrig, dritte Hand hoch, billig stechen
     schwer  – öffnet auch mit 11 Punkten und Verteilung, nutzt Meisterkarten
               (alle noch fehlenden Karten liegen niedriger), zeichnet Trumpf
               und doublet seltene gegnerische Kontrakte ab Stufe 4 */

(function (root, factory) {
  var R = root.BridgeRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.BridgeBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    var p = sicht && sicht.spieler && sicht.spieler[sicht.sitz];
    var s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }
  function kartenMap(liste) {
    var m = {};
    for (var i = 0; i < (liste || []).length; i++) m[liste[i].id] = liste[i];
    return m;
  }
  function sortiereNiedrig(liste) {
    return (liste || []).slice().sort(function (a, b) {
      if (a.wert !== b.wert) return a.wert - b.wert;
      return a.id < b.id ? -1 : 1;
    });
  }
  function sortiereHoch(liste) {
    return sortiereNiedrig(liste).reverse();
  }
  function farbLaengen(hand) {
    var l = { kreuz: 0, karo: 0, herz: 0, pik: 0 };
    for (var i = 0; i < hand.length; i++) l[hand[i].farbe]++;
    return l;
  }
  function langisteFarbe(hand, nurFuenfer) {
    var l = farbLaengen(hand);
    var beste = null, besteZahl = -1;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var f = R.FARBEN[i];
      if (nurFuenfer && l[f] < 5) continue;
      if (l[f] > besteZahl) { beste = f; besteZahl = l[f]; }
    }
    return { farbe: beste, laenge: besteZahl < 0 ? 0 : besteZahl };
  }
  function istBalanciert(hand) {
    var l = farbLaengen(hand);
    var zweier = 0;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var n = l[R.FARBEN[i]];
      if (n === 0 || n === 1) return false;
      if (n === 2) zweier++;
    }
    return zweier <= 1;
  }
  function verteilungsPunkte(hand) {
    var l = farbLaengen(hand);
    var p = 0;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var n = l[R.FARBEN[i]];
      if (n === 0) p += 3;
      else if (n === 1) p += 2;
      else if (n === 2) p += 1;
    }
    return p;
  }
  function hatKarte(hand, farbe) {
    for (var i = 0; i < hand.length; i++) if (hand[i].farbe === farbe) return true;
    return false;
  }

  /* ------------------------------------------------------------- Reizen */
  function legal(gebote, level, strain) {
    for (var i = 0; i < gebote.length; i++) {
      if (gebote[i].level === level && gebote[i].strain === strain) return true;
    }
    return false;
  }
  function gebot(level, strain, gf) {
    return legal(gf.bieten, level, strain) ? { art: "reizen", level: level, strain: strain } : null;
  }
  function guenstigsteStufe(letztes, strain) {
    if (!letztes) return 1;
    var idx = R.STRAIN_INDEX[strain], lastIdx = R.STRAIN_INDEX[letztes.strain];
    if (letztes.level > 7) return 8;
    return letztes.level + (idx > lastIdx ? 0 : 1);
  }

  function eroeffnungsGebot(hand, stufe, gf) {
    var hcp = R.handPunkte(hand);
    var dist = verteilungsPunkte(hand);
    var bal = istBalanciert(hand);
    var lang = langisteFarbe(hand, true);
    if (stufe === "leicht" ? hcp < 13 : stufe === "mittel" ? hcp < 12 : (hcp < 12 && !(hcp >= 11 && dist >= 2))) return null;
    if (bal && hcp >= 15 && hcp <= 17) {
      var g1 = gebot(1, "sa", gf);
      if (g1) return g1;
    }
    if (bal && hcp >= 20 && hcp <= 21) {
      var g2 = gebot(2, "sa", gf);
      if (g2) return g2;
    }
    /* Längste Farbe, bei gleicher Länge die höherwertige (Pik vor Herz …). */
    var wahl = null;
    if (lang.laenge >= 5) wahl = lang.farbe;
    else if (bal) {
      var l = farbLaengen(hand);
      wahl = l.karo > l.kreuz ? "karo" : "kreuz";
    } else {
      wahl = lang.farbe;
    }
    if (!wahl) return null;
    return gebot(1, wahl, gf);
  }

  function ueberruf(hand, stufe, gf, letztes) {
    var hcp = R.handPunkte(hand);
    var bal = istBalanciert(hand);
    var lang = langisteFarbe(hand, true);
    var schwelle = stufe === "leicht" ? 14 : stufe === "schwer" ? 9 : 10;
    if (stufe !== "leicht" && gf.kontra) {
      var kontraGrenze = stufe === "schwer" ? 15 : 17;
      if (letztes.level >= 3 && hcp >= kontraGrenze && (!bal || letztes.strain !== "sa")) {
        return { art: "kontra" };
      }
    }
    if (bal && hcp >= 15 && hcp <= 18) {
      var nt = gebot(1, "sa", gf);
      if (nt) return nt;
    }
    if (lang.laenge < 5 || hcp < schwelle) return null;
    var lvl = guenstigsteStufe(letztes, lang.farbe);
    if (lvl > 2) {
      if (!(stufe === "schwer" && lvl === 3 && hcp >= 13 && lang.laenge >= 6)) return null;
    }
    return gebot(lvl, lang.farbe, gf);
  }

  function antwortAufPartner(hand, stufe, gf, partnerBid, letztes) {
    var hcp = R.handPunkte(hand);
    var dist = verteilungsPunkte(hand);
    var bal = istBalanciert(hand);
    var ps = partnerBid.strain, pl = partnerBid.level;
    if (bal && hcp >= 20) {
      var g = gebot(pl + 1, "sa", gf);
      if (g) return g;
    }
    if (ps === "sa") {
      if (pl === 1) {
        if (hcp >= 10) {
          var g3 = gebot(3, "sa", gf);
          if (g3) return g3;
        }
        if (hcp >= 8 && bal) {
          var g2 = gebot(2, "sa", gf);
          if (g2) return g2;
        }
      } else if (pl === 2) {
        if (hcp >= 4) {
          var g4 = gebot(3, "sa", gf);
          if (g4) return g4;
        }
      }
      return null;
    }
    var l = farbLaengen(hand);
    var unterst = l[ps] || 0;
    var major = ps === "herz" || ps === "pik";
    var total = hcp + dist;
    if (unterst >= 3) {
      var stufe2 = total >= 13 ? 4 : total >= 10 ? 3 : total >= 6 ? 2 : 0;
      if (stufe === "leicht") stufe2 = total >= 14 ? 4 : total >= 11 ? 3 : total >= 7 ? 2 : 0;
      if (stufe2 > 0) {
        if (major) {
          if (stufe2 >= 3) {
            var spiel = gebot(4, ps, gf);
            if (spiel) return spiel;
            var drei = gebot(3, ps, gf);
            if (drei) return drei;
          }
          var zwei = gebot(2, ps, gf);
          if (zwei) return zwei;
        } else {
          if (total >= 13) {
            if (bal && hcp >= 13) {
              var nt3 = gebot(3, "sa", gf);
              if (nt3) return nt3;
            }
            var fuenf = gebot(5, ps, gf);
            if (fuenf) return fuenf;
          }
          if (stufe2 >= 2) {
            var dreiM = gebot(3, ps, gf);
            if (dreiM) return dreiM;
          }
          var zweiM = gebot(2, ps, gf);
          if (zweiM) return zweiM;
        }
      }
    }
    /* Neue Farbe zeigen (ab 5 Karten, genug Punkte). */
    var lang = langisteFarbe(hand, true);
    if (lang.farbe && lang.farbe !== ps && hcp >= (stufe === "leicht" ? 12 : 10)) {
      var lvl = guenstigsteStufe(letztes, lang.farbe);
      if (lvl <= 2) {
        var neu = gebot(lvl, lang.farbe, gf);
        if (neu && lvl > pl) return neu;
        if (neu && lvl === pl) return neu;
      }
    }
    if (bal) {
      if (hcp >= 13) {
        var ntG = gebot(3, "sa", gf);
        if (ntG) return ntG;
      }
      if (hcp >= 10 && hcp <= 12) {
        var ntE = gebot(2, "sa", gf);
        if (ntE) return ntE;
      }
    }
    return null;
  }

  function bietenWahl(sicht) {
    var hand = sicht.hand || [];
    var gf = sicht.geboteFuer;
    if (!gf || !gf.pass) return null;
    var stufe = stufeVon(sicht);
    var auk = sicht.auktion || {};
    var gebote = auk.gebote || [];
    var letztes = auk.letztes || null;
    var partner = (sicht.sitz + 2) % 4;
    var partnerBid = null;
    var wirHaben = false;
    var gegnerHaben = false;
    for (var i = 0; i < gebote.length; i++) {
      var g = gebote[i];
      if (g.art !== "reizen") continue;
      if (g.sitz === partner) partnerBid = g;
      if (R.teamVon(g.sitz) === R.teamVon(sicht.sitz)) wirHaben = true;
      else gegnerHaben = true;
    }
    /* Rekontra auf ein kontriertes eigenes Gebot mit starker Hand. */
    if (gf.rekontra && stufe === "schwer" && R.handPunkte(hand) >= 13) return { art: "rekontra" };
    if (!letztes) {
      if (partnerBid || wirHaben) return null;
      return eroeffnungsGebot(hand, stufe, gf);
    }
    var gegnerAmGebot = R.teamVon(letztes.sitz) !== R.teamVon(sicht.sitz);
    if (gegnerAmGebot && !partnerBid && !wirHaben) {
      return ueberruf(hand, stufe, gf, letztes);
    }
    if (partnerBid && R.teamVon(partnerBid.sitz) === R.teamVon(sicht.sitz)) {
      /* Wenn der Partner schon viel geboten hat, nicht weiter hochtreiben. */
      if (partnerBid.level >= 4 && !(partnerBid.strain === "sa" && partnerBid.level === 4)) {
        if (!(partnerBid.strain === "herz" || partnerBid.strain === "pik") || partnerBid.level >= 4) return null;
      }
      if (partnerBid.level >= 5) return null;
      if (partnerBid.level >= 3 && partnerBid.strain === "sa") return null;
      var antwort = antwortAufPartner(hand, stufe, gf, partnerBid, letztes);
      if (antwort) return antwort;
      return null;
    }
    if (wirHaben && !partnerBid) {
      /* Wir haben eröffnet, der Partner passt: mit langer Farbe wiederholen. */
      var eigene = null;
      for (var j = gebote.length - 1; j >= 0; j--) {
        if (gebote[j].art === "reizen" && R.teamVon(gebote[j].sitz) === R.teamVon(sicht.sitz)) { eigene = gebote[j]; break; }
      }
      if (!eigene) return null;
      if (eigene.strain !== "sa") {
        var laenge = farbLaengen(hand)[eigene.strain] || 0;
        var lvl = guenstigsteStufe(letztes, eigene.strain);
        if (laenge >= 6 && lvl <= 3) {
          var wieder = gebot(lvl, eigene.strain, gf);
          if (wieder) return wieder;
        }
      }
      return null;
    }
    if (partnerBid) {
      var ant = antwortAufPartner(hand, stufe, gf, partnerBid, letztes);
      if (ant) return ant;
    }
    if (gegnerAmGebot) return ueberruf(hand, stufe, gf, letztes);
    return null;
  }

  /* ------------------------------------------------------------- Karten */
  function aktiveHand(sicht) {
    if (sicht.dummyOffen && sicht.spielSitz === sicht.dummy) return sicht.dummyHand || [];
    return sicht.hand || [];
  }
  function erlaubteListe(sicht) {
    var hand = aktiveHand(sicht);
    var m = kartenMap(hand);
    var ids = Array.isArray(sicht.erlaubt) && sicht.erlaubt.length
      ? sicht.erlaubt : hand.map(function (k) { return k.id; });
    var out = [];
    for (var i = 0; i < ids.length; i++) if (m[ids[i]]) out.push(m[ids[i]]);
    return out;
  }
  function trumpfVon(sicht) {
    var k = sicht.kontrakt;
    if (!k) return null;
    return k.strain === "sa" ? null : k.strain;
  }
  function unseenKarten(sicht) {
    var bekannt = {};
    var i;
    var eigene = sicht.hand || [];
    for (i = 0; i < eigene.length; i++) bekannt[eigene[i].id] = true;
    if (sicht.dummyOffen && Array.isArray(sicht.dummyHand)) {
      for (i = 0; i < sicht.dummyHand.length; i++) bekannt[sicht.dummyHand[i].id] = true;
    }
    var ges = sicht.gespielt || [];
    for (i = 0; i < ges.length; i++) bekannt[ges[i].id] = true;
    var stich = sicht.stich || [];
    for (i = 0; i < stich.length; i++) bekannt[stich[i].karte.id] = true;
    return R.neuesDeck().filter(function (k) { return !bekannt[k.id]; });
  }
  function istMeister(karte, sicht, unseen) {
    var trumpf = trumpfVon(sicht);
    var rk = karte.wert;
    for (var i = 0; i < unseen.length; i++) {
      var u = unseen[i];
      if (trumpf && u.farbe === trumpf) {
        if (karte.farbe !== trumpf) return false;
        if (u.wert > rk) return false;
      } else if (u.farbe === karte.farbe && u.wert > rk) {
        return false;
      }
    }
    /* Bei Trumpfspiel kann ein fehlender Trumpf die Karte stechen. */
    if (trumpf && karte.farbe !== trumpf) {
      for (var j = 0; j < unseen.length; j++) if (unseen[j].farbe === trumpf) return false;
    }
    return true;
  }
  function gewinntKarte(sicht, karte) {
    var stich = (sicht.stich || []).concat([{ sitz: sicht.sitz, karte: karte }]);
    return R.stichGewinner(stich, sicht.kontrakt.strain) === sicht.sitz;
  }
  function staerke(karte, sicht) {
    var trumpf = trumpfVon(sicht);
    return (trumpf && karte.farbe === trumpf ? 100 : 0) + karte.wert;
  }
  function billigsterGewinner(liste, sicht) {
    var siege = liste.filter(function (k) { return gewinntKarte(sicht, k); });
    if (!siege.length) return null;
    siege.sort(function (a, b) {
      var sa = staerke(a, sicht), sb = staerke(b, sicht);
      if (sa !== sb) return sa - sb;
      return a.id < b.id ? -1 : 1;
    });
    return siege[0];
  }
  function hoechste(liste, sicht) {
    if (!liste.length) return null;
    var sort = liste.slice().sort(function (a, b) {
      var sa = staerke(a, sicht), sb = staerke(b, sicht);
      if (sa !== sb) return sb - sa;
      return a.id < b.id ? -1 : 1;
    });
    return sort[0];
  }
  function niedrigste(liste) {
    var sort = sortiereNiedrig(liste);
    return sort[0] || null;
  }

  function leadWahl(sicht, karten, stufe, unseen) {
    if (stufe === "leicht") return niedrigste(karten);
    var trumpf = trumpfVon(sicht);
    var trumps = karten.filter(function (k) { return trumpf && k.farbe === trumpf; });
    var nicht = karten.filter(function (k) { return !(trumpf && k.farbe === trumpf); });
    var rolle = sicht.eigeneRolle;
    /* Alleinspieler zeigt Trumpf, wenn er mehr Trümpfe hält als noch fehlen. */
    if (stufe === "schwer" && rolle === "declarer" && trumpf && trumps.length >= 2) {
      var fehlende = unseen.filter(function (k) { return k.farbe === trumpf; }).length;
      if (trumps.length > fehlende) {
        var hoechsterT = hoechste(trumps, sicht);
        if (hoechsterT) return hoechsterT;
      }
    }
    if (stufe === "schwer") {
      var meister = nicht.filter(function (k) { return istMeister(k, sicht, unseen); });
      if (meister.length) {
        var best = meister.slice().sort(function (a, b) {
          var la = farbLaengen(karten)[a.farbe] || 0, lb = farbLaengen(karten)[b.farbe] || 0;
          if (lb !== la) return lb - la;
          return b.wert - a.wert;
        });
        return best[0];
      }
    }
    /* Niedrige Karte aus der längsten Nicht-Trumpf-Farbe. */
    var pool = nicht.length ? nicht : karten;
    var l = farbLaengen(pool);
    var beste = null, besteZahl = -1;
    for (var i = 0; i < R.FARBEN.length; i++) {
      var f = R.FARBEN[i];
      if ((l[f] || 0) > besteZahl) { beste = f; besteZahl = l[f] || 0; }
    }
    var derFarbe = pool.filter(function (k) { return k.farbe === beste; });
    var pool2 = derFarbe.length ? derFarbe : pool;
    if (stufe === "schwer") {
      var meister2 = pool2.filter(function (k) { return istMeister(k, sicht, unseen); });
      if (meister2.length) {
        /* Meisterkarten halten, sonst niedrig ausspielen. */
        return hoechste(meister2, sicht);
      }
    }
    return niedrigste(pool2);
  }

  function karteWaehlen(sicht) {
    if (!sicht) return null;
    var karten = erlaubteListe(sicht);
    if (!karten.length) return null;
    if (karten.length === 1) return karten[0].id;
    var stufe = stufeVon(sicht);
    var stich = sicht.stich || [];
    var position = stich.length;
    var unseen = stufe === "schwer" ? unseenKarten(sicht) : null;
    if (position === 0) {
      var lead = leadWahl(sicht, karten, stufe, unseen);
      return lead ? lead.id : karten[0].id;
    }
    if (stufe === "leicht") return niedrigste(karten).id;
    var strain = sicht.kontrakt.strain;
    var gewinner = R.stichGewinner(stich, strain);
    var team = R.teamVon(sicht.sitz);
    var partnerGewinnt = team === R.teamVon(gewinner);
    var partner = (sicht.sitz + 2) % 4;
    var partnerHatAngespielt = stich[0].sitz === partner;

    if (partnerGewinnt) {
      if (position === 3) return niedrigste(karten).id;
      if (position === 2 && partnerHatAngespielt) {
        /* Dritte Hand: hoch, damit der vierte Spieler nicht billig sticht –
           außer die Karte des Partners ist bereits Meister. */
        if (stufe === "schwer" && unseen) {
          if (istMeister(stich[0].karte, sicht, unseen)) return niedrigste(karten).id;
        }
        var hoch = hoechste(karten, sicht);
        /* Keinen Trumpf auf einen Stich des Partners verschwenden. */
        var trumpf = trumpfVon(sicht);
        if (trumpf && hoch && hoch.farbe === trumpf) {
          var ohneT = karten.filter(function (k) { return k.farbe !== trumpf; });
          if (ohneT.length) hoch = hoechste(ohneT, sicht);
        }
        return hoch ? hoch.id : niedrigste(karten).id;
      }
      return niedrigste(karten).id;
    }

    /* Gegner gewinnt den Stich (oder noch offen). */
    if (position === 1) {
      /* Zweite Hand niedrig. */
      return niedrigste(karten).id;
    }
    if (position === 2) {
      /* Dritte Hand hoch / billig gewinnen. */
      if (stufe === "schwer" && unseen) {
        var meister = karten.filter(function (k) { return istMeister(k, sicht, unseen) && gewinntKarte(sicht, k); });
        if (meister.length) return niedrigste(meister).id;
      }
      var sieg = billigsterGewinner(karten, sicht);
      if (sieg) {
        /* Keinen Trumpf opfern, wenn eine Nicht-Trumpf-Karte denselben Stich holt. */
        var trumpf2 = trumpfVon(sicht);
        if (trumpf2 && sieg.farbe === trumpf2) {
          var ohneT2 = karten.filter(function (k) { return k.farbe !== trumpf2 && gewinntKarte(sicht, k); });
          if (ohneT2.length) sieg = billigsterGewinner(ohneT2, sicht);
        }
        return sieg.id;
      }
      return niedrigste(karten).id;
    }
    /* Letzter Spieler: billig stechen, sonst abwerfen. */
    var letzterSieg = billigsterGewinner(karten, sicht);
    if (letzterSieg) {
      var trumpf3 = trumpfVon(sicht);
      if (trumpf3 && letzterSieg.farbe === trumpf3) {
        var ohneT3 = karten.filter(function (k) { return k.farbe !== trumpf3 && gewinntKarte(sicht, k); });
        if (ohneT3.length) letzterSieg = billigsterGewinner(ohneT3, sicht);
      }
      return letzterSieg.id;
    }
    /* Abwerfen: niedrigste Karte, bei schwer möglichst aus kurzer Nebenfarbe. */
    return niedrigste(karten).id;
  }

  /* Ein vollständiger Bot-Schritt als Aktion (für Oberfläche und Tests). */
  function aktion(sicht) {
    if (!sicht || sicht.zug !== sicht.sitz) return null;
    if (sicht.phase === "bieten") {
      if (!sicht.geboteFuer || !sicht.geboteFuer.pass) return null;
      var w = bietenWahl(sicht);
      if (w) return w;
      return { art: "pass" };
    }
    if (sicht.phase === "spiel") {
      var id = karteWaehlen(sicht);
      return id ? { art: "karte", karte: id } : null;
    }
    return null;
  }

  return {
    stufeVon: stufeVon, istBalanciert: istBalanciert,
    verteilungsPunkte: verteilungsPunkte, eroeffnungsGebot: eroeffnungsGebot,
    bietenWahl: bietenWahl, karteWaehlen: karteWaehlen, aktion: aktion
  };
});
