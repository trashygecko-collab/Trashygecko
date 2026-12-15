/* ===========================================================================
   HALMA – Computergegner

   Drei Stufen, alle mit denselben Regeln wie Menschen:
   * leicht – wählt unter den fast gleich guten Zügen einen aus (nicht
     immer den besten), damit Anfänger mitkommen.
   * mittel – nimmt den besten Zug nach vollständiger Bewertung (Fortschritt,
     Sprungketten, Figuren im Ziel).
   * schwer – prüft zusätzlich die beste Antwort des Gegners und meidet Züge,
     die ihm helfen (kleine Zwei-Zug-Suche).

   Der Zufall ist ein fester Generator: dieselbe Stellung ergibt dieselbe
   Wahl, damit sich Fehler nachstellen lassen.
   =========================================================================== */
(function (HB) {
  "use strict";

  function zufall(seed) {
    var a = (seed || 1) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Wie tief liegt ein Zielfeld im Ziel? Felder an der Öffnung haben 0,
     die Spitze den größten Wert. So wird das Ziel von hinten gefüllt und
     die Öffnung bleibt für die übrigen Figuren frei. */
  function zielTiefen(brett, platz) {
    if (!brett.__halmaTiefen) brett.__halmaTiefen = {};
    if (brett.__halmaTiefen[platz]) return brett.__halmaTiefen[platz];
    var zone = HB.Regeln.zielZone(brett, platz);
    var drin = {};
    zone.forEach(function (f) { drin[f] = true; });
    var tiefe = {}, rand = [];
    zone.forEach(function (f) {
      if (brett.nachbar[f].some(function (n) { return !drin[n]; })) {
        tiefe[f] = 0;
        rand.push(f);
      }
    });
    while (rand.length) {
      var naechste = [];
      rand.forEach(function (f) {
        brett.nachbar[f].forEach(function (n) {
          if (!drin[n] || tiefe[n] !== undefined) return;
          tiefe[n] = tiefe[f] + 1;
          naechste.push(n);
        });
      });
      rand = naechste;
    }
    brett.__halmaTiefen[platz] = tiefe;
    return tiefe;
  }

  function feldAbstand(brett, a, b) {
    var f = brett.felder[a], g = brett.felder[b];
    if (brett.art === "stern") {
      var dq = f.q - g.q, dr = f.r - g.r;
      return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
    }
    return Math.max(Math.abs(f.x - g.x), Math.abs(f.y - g.y));
  }

  /* Abstand zum nächsten freien Zielfeld. Besetzte Felder zählen nicht:
     sonst steht die KI vor einer geschlossenen Zielöffnung und pendelt. */
  function freierZielAbstand(brett, belegung, feld, spieler) {
    var zone = HB.Regeln.zielZone(brett, spieler);
    var best = Infinity;
    for (var i = 0; i < zone.length; i++) {
      if (belegung[zone[i]] >= 0) continue;
      var d = feldAbstand(brett, feld, zone[i]);
      if (d < best) best = d;
    }
    return best;
  }

  /* Bewertung einer Stellung aus Sicht von spieler (höher ist besser). */
  function bewerten(brett, belegung, spieler) {
    var R = HB.Regeln;
    var wert = 0;
    var drin = 0;
    var tiefen = zielTiefen(brett, spieler);
    for (var f = 0; f < belegung.length; f++) {
      if (belegung[f] !== spieler) continue;
      var d = R.zielAbstand(brett, f, spieler);
      if (d === 0) {
        drin++;
        wert += 14 + (tiefen[f] || 0) * 10;   // tiefe Ziele zuerst füllen
      } else {
        var frei = freierZielAbstand(brett, belegung, f, spieler);
        wert -= (frei === Infinity ? d : frei) * 6;
      }
    }
    wert += drin * drin * 2;              // geschlossene Reihe im Ziel zählt extra
    return wert;
  }

  function zugWert(brett, vorher, nachher, spieler, zug) {
    var w = bewerten(brett, nachher, spieler) - bewerten(brett, vorher, spieler);
    /* Ketten nur belohnen, wenn sie wirklich vorankommen. Sonst springt die
       KI im Ziel endlos zwischen zwei Feldern hin und her. */
    if (zug.art === "sprung" && w > 0) w += 4 + zug.weg.length * 2;
    return w;
  }

  /* Gegnerische Figuren im eigenen Ziel, die keinen Zug mehr haben.
     Sie können nur heraus, wenn der Spieler eine Figur aus dem Weg zieht.
     Zählt nur kurz vor Schluss (Ziel fast voll), sonst wären die Figuren
     in der Startecke des Gegners ein falscher Alarm. */
  function gefangeneGegner(brett, belegung, varianteId, spieler) {
    var R = HB.Regeln;
    var zone = R.zielZone(brett, spieler);
    var liste = [];
    for (var i = 0; i < zone.length; i++) {
      var f = zone[i], v = belegung[f];
      if (v >= 0 && v !== spieler && R.zuegeVon(brett, belegung, varianteId, f).length === 0) {
        liste.push(f);
      }
    }
    return liste;
  }

  /* Alle Züge mit Wert, absteigend sortiert. */
  function kandidaten(brett, belegung, varianteId, spieler) {
    var R = HB.Regeln;
    var zone = R.zielZone(brett, spieler);
    var endspiel = R.imZiel(brett, belegung, spieler) >= zone.length - 3;
    var vorherGefangen = endspiel ? gefangeneGegner(brett, belegung, varianteId, spieler).length : 0;
    var zuege = R.alleZuege(brett, belegung, varianteId, spieler);
    var liste = zuege.map(function (zug) {
      var nachher = R.ziehe(belegung, zug);
      var wert = zugWert(brett, belegung, nachher, spieler, zug);
      if (endspiel) {
        /* Eine gefangene Figur im eigenen Ziel muss erst wieder heraus können,
           sonst ist das Ziel nicht zu füllen. Befreien belohnen, Einsperren meiden. */
        var nachherGefangen = gefangeneGegner(brett, nachher, varianteId, spieler).length;
        wert += (vorherGefangen - nachherGefangen) * 500;
      }
      return { zug: zug, wert: wert, nachher: nachher };
    });
    liste.sort(function (a, b) { return b.wert - a.wert; });
    return liste;
  }

  function waehleZug(brett, belegung, varianteId, spieler, stufe, seed) {
    var R = HB.Regeln;
    var zuf = zufall((seed || 1) + spieler * 7919 + belegung.filter(function (v) { return v >= 0; }).length);
    var liste = kandidaten(brett, belegung, varianteId, spieler);
    if (!liste.length) return null;
    if (stufe === "leicht") {
      /* Nicht der beste Zug jedes Mal – aber nur Züge, die fast so viel
         bringen wie der beste und wirklich vorankommen. */
      var beste = liste[0].wert;
      var nah = liste.filter(function (k) { return k.wert >= beste - 4 && k.wert > 0; });
      if (!nah.length) return liste[0].zug;
      var grenze = Math.min(nah.length, 4);
      return nah[Math.floor(zuf() * grenze)].zug;
    }
    if (stufe !== "schwer") return liste[0].zug;

    /* Schwer: die besten Kandidaten gegen die beste Gegnerantwort prüfen. */
    var gegner = [];
    for (var s = 0; s < 6; s++) {
      if (s !== spieler && belegung.indexOf(s) >= 0) gegner.push(s);
    }
    var beste = null, besteWert = -Infinity;
    var enge = liste.slice(0, 10);
    for (var k = 0; k < enge.length; k++) {
      var kandidat = enge[k];
      var wert = kandidat.wert;
      if (gegner.length && kandidat.zug.art !== "sprung") {
        /* Was kann der stärkste Gegner als Antwort tun? */
        for (var g = 0; g < gegner.length; g++) {
          var antworten = kandidaten(brett, kandidat.nachher, varianteId, gegner[g]);
          if (antworten.length) {
            var besteAntwort = antworten[0];
            wert -= Math.max(0, besteAntwort.wert) * 0.35;
            break;
          }
        }
      }
      wert += zuf() * 0.4;                       // Gleichstand auflösen
      if (wert > besteWert) { besteWert = wert; beste = kandidat.zug; }
    }
    return beste || liste[0].zug;
  }

  /* Denkzeit je Stufe – reine Anzeige, die Regeln bleiben gleich. */
  var TEMPO = { leicht: 260, mittel: 420, schwer: 620 };

  HB.KI = {
    waehleZug: waehleZug,
    bewerten: bewerten,
    kandidaten: kandidaten,
    tempo: function (stufe) { return TEMPO[stufe] || 400; },
    zufall: zufall
  };
})(window.HB = window.HB || {});
