/* GECKO SHOOTER – Welt MÄDCHEN: Wolken, Regenbögen, Plüschwesen.
   Eigene Entwürfe; keine geschützten Originalfiguren. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.welten.maedchen = {
    id: "maedchen",
    name: "Wolkenzauber",
    marke: "WELT 03 · TRAUMLAND",
    beschreibung: "Plüschbären, Sternchen und Regenbogenwesen schweben durch ein pastellfarbenes Traumland. Jeder Treffer glitzert.",
    sprueche: ["Ein Sternchen für dich!", "Flauschalarm!", "Regenbogen geladen!", "Das war zauberhaft."],
    farben: {
      akzent: "#ffb4d6",
      akzent2: "#b98cf5",
      dunkel: "#2c1730",
      panel: "#3a2140",
      hell: "#fff5fb",
      text: "#f8e9f3",
      muted: "#d8b6ce",
      schatten: "#2a0d2666"
    },
    hintergrund: "assets/maedchen/hintergruende/wolkenland.svg",
    hintergruende: ["assets/maedchen/hintergruende/wolkenland.svg", "assets/maedchen/hintergruende/blumenwiese.svg", "assets/maedchen/hintergruende/regenbogen.svg"],
    panzerFigur: "baer",
    bosse: { waechter: "Wolkenhüter", sturm: "Sternenreiter", regen: "Zuckerwirbel", titan: "Traumkönigin" },
    vordergrund: "assets/maedchen/vordergrund.svg",
    karte: "assets/maedchen/hintergruende/wolkenland.svg",
    held: "assets/maedchen/figuren/baer-1.svg",
    deckung: 0.78,
    versteckFarben: {
      buschDunkel: "#c95f9e", buschMid: "#f08fc2", buschHell: "#ffd1e8", bluete: "#fff0a8",
      steinDunkel: "#8a6ba8", steinMid: "#b99bd6", steinHell: "#ecd7ff",
      holzDunkel: "#8a5f9c", holzMid: "#c48bd8", holzHell: "#ffd9f2", stroh: "#ffe3a8",
      extra: "#ffb4d6"
    },
    verstecke: [
      { art: "busch", x: 0.11, breite: 1.04 },
      { art: "stein", x: 0.31, breite: 0.86 },
      { art: "kiste", x: 0.50, breite: 1.0 },
      { art: "stamm", x: 0.70, breite: 1.08 },
      { art: "busch", x: 0.89, breite: 1.0 }
    ],
    umgebung: {
      bild: "assets/effekte/sparkle.svg",
      anzahl: 12,
      groesse: [7, 17],
      tempo: [6, 18],
      deckkraft: 0.78
    },
    musik: "assets/sounds/musik-maedchen.wav",
    effektTreffer: "assets/maedchen/animationen/treffer.svg",
    bonusText: "Regenbogenwesen!",
    flugFiguren: {
      normal: ["baer", "wolke", "herz", "hase"],
      sturz: ["stern", "hase"],
      zickzack: ["stern"],
      schwarm: ["stern", "herz"],
      schnell: ["stern"],
      nah: ["baer", "wolke"]
    },
    figuren: {
      baer: {
        name: "Plüschbär", dateien: ["assets/maedchen/figuren/baer-1.svg", "assets/maedchen/figuren/baer-2.svg"],
        breite: 108, hoehe: 92, punkte: 30, tempo: 58, bewegung: "schweben",
        gewicht: 30, treffer: { x: 0.15, y: 0.1, w: 0.7, h: 0.8 }
      },
      hase: {
        name: "Zauberhase", dateien: ["assets/maedchen/figuren/hase-1.svg", "assets/maedchen/figuren/hase-2.svg"],
        breite: 104, hoehe: 96, punkte: 35, tempo: 78, bewegung: "huepfen",
        gewicht: 24, treffer: { x: 0.16, y: 0.08, w: 0.68, h: 0.84 }
      },
      stern: {
        name: "Sternenwesen", dateien: ["assets/maedchen/figuren/stern-1.svg", "assets/maedchen/figuren/stern-2.svg"],
        breite: 92, hoehe: 88, punkte: 40, tempo: 101, bewegung: "fliegen", wellen: true,
        gewicht: 20, treffer: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }
      },
      herz: {
        name: "Herzflügel", dateien: ["assets/maedchen/figuren/herz-1.svg", "assets/maedchen/figuren/herz-2.svg"],
        breite: 96, hoehe: 84, punkte: 30, tempo: 73, bewegung: "schweben",
        gewicht: 24, treffer: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 }
      },
      wolke: {
        name: "Wolkenwesen", dateien: ["assets/maedchen/figuren/wolke-1.svg", "assets/maedchen/figuren/wolke-2.svg"],
        breite: 116, hoehe: 88, punkte: 50, tempo: 48, bewegung: "schweben",
        gewicht: 18, treffer: { x: 0.12, y: 0.18, w: 0.76, h: 0.68 }
      },
      regenbogen: {
        name: "Regenbogenwesen", dateien: ["assets/maedchen/figuren/regenbogen-1.svg", "assets/maedchen/figuren/regenbogen-2.svg"],
        breite: 132, hoehe: 106, punkte: 200, tempo: 87, bewegung: "fliegen", wellen: true,
        gewicht: 3, gold: true, bonus: "gold", treffer: { x: 0.08, y: 0.08, w: 0.84, h: 0.8 }
      },
      geschenk: {
        name: "Geschenkbox", dateien: ["assets/maedchen/figuren/geschenk-1.svg", "assets/maedchen/figuren/geschenk-2.svg"],
        breite: 104, hoehe: 88, punkte: 65, tempo: 42, bewegung: "schweben",
        gewicht: 7, bonus: "munition", treffer: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }
      },
      multiplikator: {
        name: "Multiplikator", dateien: ["assets/maedchen/figuren/multiplikator-1.svg", "assets/maedchen/figuren/multiplikator-2.svg"],
        breite: 92, hoehe: 92, punkte: 50, tempo: 81, bewegung: "schweben",
        gewicht: 5, bonus: "multiplikator", treffer: { x: 0.08, y: 0.08, w: 0.84, h: 0.84 }
      },
      boss: {
        name: "Traumkönigin", dateien: ["assets/maedchen/figuren/boss-1.svg", "assets/maedchen/figuren/boss-2.svg"],
        breite: 272, hoehe: 238, punkte: 650, tempo: 40, bewegung: "fliegen", wellen: true,
        gewicht: 0, hp: 18, boss: true, treffer: { x: 0.11, y: 0.08, w: 0.78, h: 0.85 }
      }
    }
  };
})();
