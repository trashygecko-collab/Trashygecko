/* Gemeinsame Spielbrett-Bibliothek der Brettspiele (Schach, Dame, Mühle).
   Schach/Dame: aus den drei gelieferten Schachbrettgrafiken optimiert (WebP),
   Klassisch und Buben seitenverkehrt gespiegelt, damit unten rechts ein
   helles Feld liegt. xs/ys: tatsächliche Feldgrenzen in Quellpixeln (1254).
   Klassisch/Buben enthalten bereits die gespiegelten Grenzen.

   Mühle: die drei eigenständigen Mühle-Bretter (WebP, volle Grafik samt
   Rahmen). punkte: die 24 tatsächlichen Spielpositionen je Bild, einzeln in
   Quellpixeln (1254) vermessen; marke: Außenradius der Positionsmarkierung;
   stein: Breite des Steinbildes im Quellmaß. */
(function () {
  "use strict";
  var basis = new URL(".", document.currentScript.src);
  var KANTE = 1254;
  var MUEHLE_VERSION = "20261228";
  var DATEIEN = {
    schach: { normal: "brett-klassisch.webp", maedchen: "brett-maedchen.webp", buben: "brett-buben.webp" },
    muehle: { normal: "muehle-klassisch.webp", maedchen: "muehle-maedchen.webp", buben: "muehle-buben.webp" }
  };
  var SCHACH = {
    normal: {
      xs: [90, 226, 359, 492, 626, 759, 891, 1024, 1161],
      ys: [93, 235, 370, 506, 639, 776, 908, 1040, 1174],
      radius: 2.7
    },
    maedchen: {
      xs: [127, 252, 380, 506, 626, 751, 873, 1001, 1126],
      ys: [115, 244, 373, 500, 628, 755, 882, 1007, 1134],
      radius: 3.3
    },
    buben: {
      xs: [86, 225, 360, 493, 629, 759, 893, 1028, 1171],
      ys: [84, 219, 355, 493, 626, 760, 897, 1028, 1168],
      radius: 1.7
    }
  };
  var MUEHLE = {
    normal: {
      marke: 31, stein: 98,
      punkte: [
        [153,139], [627,138], [1102,138], [1103,597],
        [1103,1063], [628,1062], [153,1063], [152,597],
        [305,281], [627,281], [948,281], [949,597],
        [949,913], [627,913], [305,913], [304,597],
        [457,425], [627,424], [797,425], [797,597],
        [797,766], [627,766], [457,766], [456,597]
      ]
    },
    maedchen: {
      marke: 32, stein: 98,
      punkte: [
        [138,132], [626,132], [1114,132], [1115,610],
        [1114,1079], [627,1079], [138,1079], [137,610],
        [294,281], [626,281], [957,281], [958,611],
        [958,926], [627,926], [295,926], [294,610],
        [449,439], [627,436], [804,439], [804,610],
        [804,779], [627,779], [449,779], [449,610]
      ]
    },
    buben: {
      marke: 40, stein: 112,
      punkte: [
        [131,134], [627,134], [1122,134], [1125,612],
        [1122,1100], [627,1099], [132,1100], [129,612],
        [294,297], [626,293], [956,297], [959,611],
        [958,924], [626,925], [295,924], [294,611],
        [451,445], [626,444], [801,445], [801,611],
        [801,775], [626,776], [451,775], [452,612]
      ]
    }
  };
  function satz(s) { return (s === "maedchen" || s === "buben") ? s : "normal"; }
  function bild(art, stil) {
    var a = DATEIEN[art] ? art : "schach";
    var s = satz(stil);
    var u = new URL(DATEIEN[a][s], basis).href;
    if (a === "muehle") u += "?v=" + MUEHLE_VERSION;
    return u;
  }
  function schach(stil) {
    var s = satz(stil), g = SCHACH[s];
    return { satz: s, xs: g.xs.slice(), ys: g.ys.slice(), radius: g.radius, bild: bild("schach", s) };
  }
  function zelle(stil, r, c) {
    var g = SCHACH[satz(stil)];
    var x0 = g.xs[c], x1 = g.xs[c + 1], y0 = g.ys[r], y1 = g.ys[r + 1];
    return {
      links: x0 / KANTE * 100, oben: y0 / KANTE * 100,
      breite: (x1 - x0) / KANTE * 100, hoehe: (y1 - y0) / KANTE * 100
    };
  }
  function muehle(stil) {
    var s = satz(stil), g = MUEHLE[s];
    var punkte = g.punkte.map(function (p) {
      return { x: p[0] / KANTE * 700, y: p[1] / KANTE * 700 };
    });
    var abstand = Infinity;
    for (var i = 0; i < punkte.length; i++) {
      for (var j = i + 1; j < punkte.length; j++) {
        var dx = punkte[i].x - punkte[j].x, dy = punkte[i].y - punkte[j].y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < abstand) abstand = d;
      }
    }
    return {
      satz: s, bild: bild("muehle", s), kante: KANTE,
      punkte: punkte,
      punkteQuelle: g.punkte.map(function (p) { return [p[0], p[1]]; }),
      marke: g.marke / KANTE * 700,
      stein: g.stein / KANTE * 700,
      abstand: abstand
    };
  }
  window.Spielbretter = Object.freeze({
    basis: basis.href, kante: KANTE, bild: bild, schach: schach, zelle: zelle, muehle: muehle
  });
})();
