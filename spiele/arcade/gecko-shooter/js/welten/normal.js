/* GECKO SHOOTER – Welt NORMAL: Bauernhof, Felder, Comic-Geflügel.
   Alle Grafikpfade stehen nur hier; die Spiellogik liest sie aus dieser Datei. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.welten.normal = {
    id: "normal",
    name: "Moor & Huhn",
    marke: "WELT 01 · LANDLUFT",
    beschreibung: "Hühner, Enten und Gänse treiben über Höfe, Felder und Wälder. Goldene Hühner bringen fette Beute.",
    sprueche: ["Federn lassen!", "Hahn im Glück!", "Das war knapp über der Hecke.", "Der Fuchs wäre neidisch."],
    farben: {
      akzent: "#f0c96b",
      akzent2: "#d9853f",
      dunkel: "#0c211a",
      panel: "#123329",
      hell: "#f6e8c4",
      text: "#eee6d4",
      muted: "#a7c0b0",
      schatten: "#00000088"
    },
    hintergrund: "assets/normal/hintergruende/hof.svg",
    vordergrund: "assets/normal/vordergrund.svg",
    karte: "assets/normal/hintergruende/hof.svg",
    held: "assets/normal/figuren/huhn-1.svg",
    deckung: 0.76,
    umgebung: {
      bild: "assets/effekte/feder.svg",
      anzahl: 10,
      groesse: [8, 17],
      tempo: [7, 20],
      deckkraft: 0.46
    },
    musik: "assets/sounds/musik-normal.wav",
    effektTreffer: "assets/normal/animationen/treffer.svg",
    bonusText: "Goldenes Huhn!",
    figuren: {
      huhn: {
        name: "Huhn", dateien: ["assets/normal/figuren/huhn-1.svg", "assets/normal/figuren/huhn-2.svg"],
        breite: 108, hoehe: 86, punkte: 25, tempo: 64, bewegung: "fliegen", wellen: true,
        gewicht: 30, treffer: { x: 0.14, y: 0.12, w: 0.72, h: 0.76 }
      },
      hahn: {
        name: "Hahn", dateien: ["assets/normal/figuren/hahn-1.svg", "assets/normal/figuren/hahn-2.svg"],
        breite: 118, hoehe: 94, punkte: 35, tempo: 57, bewegung: "fliegen", wellen: true,
        gewicht: 32, treffer: { x: 0.14, y: 0.11, w: 0.72, h: 0.78 }
      },
      ente: {
        name: "Ente", dateien: ["assets/normal/figuren/ente-1.svg", "assets/normal/figuren/ente-2.svg"],
        breite: 104, hoehe: 82, punkte: 30, tempo: 84, bewegung: "fliegen", wellen: false,
        gewicht: 24, treffer: { x: 0.13, y: 0.16, w: 0.74, h: 0.7 }
      },
      gans: {
        name: "Gans", dateien: ["assets/normal/figuren/gans-1.svg", "assets/normal/figuren/gans-2.svg"],
        breite: 120, hoehe: 96, punkte: 40, tempo: 51, bewegung: "fliegen", wellen: true,
        gewicht: 20, treffer: { x: 0.16, y: 0.12, w: 0.7, h: 0.78 }
      },
      goldhuhn: {
        name: "Goldenes Huhn", dateien: ["assets/normal/figuren/goldhuhn-1.svg", "assets/normal/figuren/goldhuhn-2.svg"],
        breite: 116, hoehe: 92, punkte: 150, tempo: 108, bewegung: "fliegen", wellen: true,
        gewicht: 4, gold: true, bonus: "gold", treffer: { x: 0.12, y: 0.1, w: 0.76, h: 0.8 }
      },
      kiste: {
        name: "Heukiste", dateien: ["assets/normal/figuren/kiste-1.svg", "assets/normal/figuren/kiste-2.svg"],
        breite: 104, hoehe: 84, punkte: 60, tempo: 43, bewegung: "schweben",
        gewicht: 7, bonus: "munition", treffer: { x: 0.1, y: 0.12, w: 0.8, h: 0.76 }
      },
      multiplikator: {
        name: "Multiplikator", dateien: ["assets/normal/figuren/multiplikator-1.svg", "assets/normal/figuren/multiplikator-2.svg"],
        breite: 92, hoehe: 92, punkte: 50, tempo: 72, bewegung: "schweben",
        gewicht: 6, bonus: "multiplikator", treffer: { x: 0.08, y: 0.08, w: 0.84, h: 0.84 }
      },
      boss: {
        name: "Großer Farmhahn", dateien: ["assets/normal/figuren/boss-1.svg", "assets/normal/figuren/boss-2.svg"],
        breite: 210, hoehe: 184, punkte: 300, tempo: 37, bewegung: "fliegen", wellen: true,
        gewicht: 0, hp: 5, boss: true, treffer: { x: 0.13, y: 0.1, w: 0.74, h: 0.82 }
      }
    }
  };
})();
