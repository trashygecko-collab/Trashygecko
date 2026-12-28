/* Gemeinsame Spielbrett-Bibliothek der Brettspiele (Schach, Dame, Mühle).
   Bilder: aus den drei gelieferten Schachbrettgrafiken optimiert (WebP),
   Klassisch und Buben seitenverkehrt gespiegelt, damit unten rechts ein
   helles Feld liegt. xs/ys: tatsächliche Feldgrenzen in Quellpixeln (1254).
   Klassisch/Buben enthalten bereits die gespiegelten Grenzen. */
(function () {
  "use strict";
  var basis = new URL(".", document.currentScript.src);
  var KANTE = 1254;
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
    normal: { xs: SCHACH.normal.xs, ys: SCHACH.normal.ys, radius: 34 },
    maedchen: { xs: SCHACH.maedchen.xs, ys: SCHACH.maedchen.ys, radius: 42 },
    buben: { xs: SCHACH.buben.xs, ys: SCHACH.buben.ys, radius: 20 }
  };
  function satz(s) { return (s === "maedchen" || s === "buben") ? s : "normal"; }
  function bild(art, stil) {
    var a = DATEIEN[art] ? art : "schach";
    var s = satz(stil);
    return new URL(DATEIEN[a][s], basis).href;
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
    var x0 = g.xs[0], y0 = g.ys[0], x1 = g.xs[8], y1 = g.ys[8];
    return {
      satz: s, x: x0 / KANTE * 700, y: y0 / KANTE * 700,
      w: (x1 - x0) / KANTE * 700, h: (y1 - y0) / KANTE * 700,
      radius: g.radius / KANTE * 700, bild: bild("muehle", s)
    };
  }
  window.Spielbretter = Object.freeze({
    basis: basis.href, kante: KANTE, bild: bild, schach: schach, zelle: zelle, muehle: muehle
  });
})();
