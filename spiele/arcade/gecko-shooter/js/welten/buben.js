/* GECKO SHOOTER – Welt BUBEN: Friedhof, verlassene Stadt, schräge Zombies.
   Comicartig, nicht brutal; alle Figuren sind eigene Entwürfe. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.welten.buben = {
    id: "buben",
    name: "Friedhofsfieber",
    marke: "WELT 02 · NACHTSCHICHT",
    beschreibung: "Zombies, Skelette und Kürbisköpfe wanken durch den Friedhof. Kopfnuss für Kopfnuss – ohne Blut, mit viel Gruselhumor.",
    sprueche: ["Hirn ist auch nur Gemüse.", "Der Friedhof hat Überstunden.", "Knochenarbeit!", "Bitte nicht den Kürbis verwechseln."],
    farben: {
      akzent: "#8ee36f",
      akzent2: "#5bc7b4",
      dunkel: "#090f0d",
      panel: "#16211d",
      hell: "#e8f4df",
      text: "#dfe9df",
      muted: "#94ad9d",
      schatten: "#000000aa"
    },
    hintergrund: "assets/buben/hintergruende/friedhof.svg",
    hintergruende: ["assets/buben/hintergruende/friedhof.svg", "assets/buben/hintergruende/stadt.svg", "assets/buben/hintergruende/fabrik.svg"],
    panzerFigur: "zombie",
    bosse: { waechter: "Gruftwächter", sturm: "Schattenreiter", regen: "Geisterbeschwörer", titan: "Friedhofskönig" },
    vordergrund: "assets/buben/vordergrund.svg",
    karte: "assets/buben/hintergruende/friedhof.svg",
    held: "assets/buben/figuren/zombie-1.svg",
    deckung: 0.77,
    versteckFarben: {
      buschDunkel: "#241a2e", buschMid: "#3a3346", buschHell: "#6c7f4a", bluete: "#b58cff",
      steinDunkel: "#353b3b", steinMid: "#606a65", steinHell: "#a3b08e",
      holzDunkel: "#2f241d", holzMid: "#5a4030", holzHell: "#9a7446", stroh: "#9aa65d",
      extra: "#8ee36f"
    },
    verstecke: [
      { art: "busch", x: 0.11, breite: 1.04 },
      { art: "stein", x: 0.31, breite: 0.86 },
      { art: "kiste", x: 0.50, breite: 1.0 },
      { art: "stamm", x: 0.70, breite: 1.08 },
      { art: "busch", x: 0.89, breite: 1.0 }
    ],
    umgebung: {
      bild: "assets/effekte/rauch.svg",
      anzahl: 9,
      groesse: [12, 26],
      tempo: [5, 15],
      deckkraft: 0.17
    },
    musik: "assets/sounds/musik-buben.wav",
    effektTreffer: "assets/buben/animationen/treffer.svg",
    bonusText: "Goldener Zombie!",
    flugFiguren: {
      normal: ["zombie", "kuerbis", "gespenst", "skelet"],
      sturz: ["kuerbis", "gespenst"],
      zickzack: ["fledermaus"],
      schwarm: ["fledermaus"],
      schnell: ["fledermaus"],
      nah: ["zombie", "kuerbis"]
    },
    figuren: {
      zombie: {
        name: "Zombie", dateien: ["assets/buben/figuren/zombie-1.svg", "assets/buben/figuren/zombie-2.svg"],
        breite: 108, hoehe: 92, punkte: 30, tempo: 61, bewegung: "laufen",
        gewicht: 30, treffer: { x: 0.15, y: 0.12, w: 0.7, h: 0.78 }
      },
      skelet: {
        name: "Skelett", dateien: ["assets/buben/figuren/skelet-1.svg", "assets/buben/figuren/skelet-2.svg"],
        breite: 104, hoehe: 90, punkte: 35, tempo: 82, bewegung: "huepfen",
        gewicht: 22, treffer: { x: 0.15, y: 0.1, w: 0.7, h: 0.8 }
      },
      kuerbis: {
        name: "Kürbiskopf", dateien: ["assets/buben/figuren/kuerbis-1.svg", "assets/buben/figuren/kuerbis-2.svg"],
        breite: 104, hoehe: 92, punkte: 40, tempo: 57, bewegung: "huepfen",
        gewicht: 20, treffer: { x: 0.16, y: 0.12, w: 0.68, h: 0.76 }
      },
      gespenst: {
        name: "Gespenst", dateien: ["assets/buben/figuren/gespenst-1.svg", "assets/buben/figuren/gespenst-2.svg"],
        breite: 100, hoehe: 90, punkte: 45, tempo: 73, bewegung: "schweben",
        gewicht: 22, treffer: { x: 0.16, y: 0.1, w: 0.68, h: 0.8 }
      },
      fledermaus: {
        name: "Fledermaus", dateien: ["assets/buben/figuren/fledermaus-1.svg", "assets/buben/figuren/fledermaus-2.svg"],
        breite: 92, hoehe: 76, punkte: 25, tempo: 111, bewegung: "fliegen", wellen: true,
        gewicht: 16, treffer: { x: 0.1, y: 0.12, w: 0.8, h: 0.72 }
      },
      goldzombie: {
        name: "Goldener Zombie", dateien: ["assets/buben/figuren/goldzombie-1.svg", "assets/buben/figuren/goldzombie-2.svg"],
        breite: 116, hoehe: 98, punkte: 180, tempo: 91, bewegung: "laufen",
        gewicht: 4, gold: true, bonus: "gold", treffer: { x: 0.13, y: 0.1, w: 0.74, h: 0.8 }
      },
      sarg: {
        name: "Sargkiste", dateien: ["assets/buben/figuren/sarg-1.svg", "assets/buben/figuren/sarg-2.svg"],
        breite: 108, hoehe: 86, punkte: 70, tempo: 41, bewegung: "schweben",
        gewicht: 7, bonus: "munition", treffer: { x: 0.12, y: 0.1, w: 0.76, h: 0.8 }
      },
      multiplikator: {
        name: "Multiplikator", dateien: ["assets/buben/figuren/multiplikator-1.svg", "assets/buben/figuren/multiplikator-2.svg"],
        breite: 94, hoehe: 94, punkte: 50, tempo: 75, bewegung: "schweben",
        gewicht: 5, bonus: "multiplikator", treffer: { x: 0.08, y: 0.08, w: 0.84, h: 0.84 }
      },
      boss: {
        name: "Friedhofsboss", dateien: ["assets/buben/figuren/boss-1.svg", "assets/buben/figuren/boss-2.svg"],
        breite: 276, hoehe: 242, punkte: 700, tempo: 40, bewegung: "fliegen", wellen: true,
        gewicht: 0, hp: 20, boss: true, treffer: { x: 0.11, y: 0.08, w: 0.78, h: 0.85 }
      }
    }
  };
})();
