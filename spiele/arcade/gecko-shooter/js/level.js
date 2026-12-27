/* GECKO SHOOTER – Levelbau und Bossarten.
   18 Level mit eigenem Hintergrund, eigener Quote, Zeit, Tempo, Gegnerarten
   und Formationsfolge. Zwischenbosse und Endgegner wechseln sich ab.
   Die Endgegner nutzen dieselben Figuren wie bisher, verhalten sich aber je
   nach Art anders (Bewegung, Tempo, Teleport, Sturzlauf, Regen). */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;

  i.bossArten = {
    waechter: {
      label: "Wächter", hp: 9, groesse: 0.66, bewegung: 0.85, tele: 8.5, teleDauer: 0.8,
      angriffBasis: 4.8, eier: [2, 3, 4], eierBreite: 0.95, eierTempo: 1.0, sturzChance: 0,
      phasen: 2, punkte: 260, bonus: 220
    },
    sturm: {
      label: "Sturmjäger", hp: 12, groesse: 0.74, bewegung: 1.35, tele: 9.5, teleDauer: 0.65,
      angriffBasis: 3.1, eier: [2, 2, 3], eierBreite: 0.9, eierTempo: 1.12, sturzChance: 0.55,
      phasen: 3, punkte: 380, bonus: 320
    },
    regen: {
      label: "Regenmeister", hp: 14, groesse: 0.8, bewegung: 0.75, tele: 4.4, teleDauer: 0.7,
      angriffBasis: 3.7, eier: [3, 4, 6], eierBreite: 1.4, eierTempo: 0.95, sturzChance: 0.08,
      phasen: 3, punkte: 420, bonus: 360
    },
    titan: {
      label: "Titan", hp: 20, groesse: 0.94, bewegung: 1.0, tele: 6.0, teleDauer: 0.75,
      angriffBasis: 3.4, eier: [3, 4, 6], eierBreite: 1.45, eierTempo: 1.05, sturzChance: 0.35,
      phasen: 3, punkte: 700, bonus: 520
    }
  };

  /* bg: Index in welt.hintergruende (0, 1 oder 2).
     arten: erlaubte Flugarten (Gegnervielfalt steigt mit dem Level).
     formationen: werden reihum gemischt abgespielt.
     zwischenboss/boss: Archetyp aus bossArten und feste Lebenspunkte. */
  i.level = [
    {
      name: "Aufwärmrunde", bg: 0, quote: 8, zeit: 45, tempo: 1.0,
      arten: ["normal"], formationen: ["reihe", "trupp", "v"],
      zwischenboss: { archetyp: "waechter", at: 0.5, hp: 8 }, boss: null
    },
    {
      name: "Federschwarm", bg: 1, quote: 10, zeit: 46, tempo: 1.03,
      arten: ["normal", "sturz"], formationen: ["welle", "sturz", "v", "boden"],
      zwischenboss: null, boss: null
    },
    {
      name: "Hahn im Ring", bg: 2, quote: 11, zeit: 48, tempo: 1.06,
      arten: ["normal", "sturz", "zickzack"], formationen: ["v", "zickzack", "sturz", "welle"],
      zwischenboss: null, boss: { archetyp: "sturm", hp: 16 }
    },
    {
      name: "Zickzack-Rodeo", bg: 0, quote: 12, zeit: 50, tempo: 1.09,
      arten: ["normal", "sturz", "zickzack"], formationen: ["zickzack", "zickzack", "welle", "boden", "trupp"],
      zwischenboss: { archetyp: "waechter", at: 0.5, hp: 10 }, boss: null
    },
    {
      name: "Panzer & Federn", bg: 1, quote: 13, zeit: 52, tempo: 1.12,
      arten: ["normal", "sturz", "zickzack"], formationen: ["panzer", "sturz", "v", "boden", "reihe"],
      zwischenboss: null, boss: null
    },
    {
      name: "Sturmflug", bg: 2, quote: 14, zeit: 54, tempo: 1.15,
      arten: ["normal", "sturz", "zickzack", "schwarm"], formationen: ["schwarm", "sturz", "zickzack", "v"],
      zwischenboss: null, boss: { archetyp: "sturm", hp: 22 }
    },
    {
      name: "Schwarmalarm", bg: 0, quote: 15, zeit: 55, tempo: 1.18,
      arten: ["normal", "sturz", "zickzack", "schwarm"], formationen: ["schwarm", "schwarm", "panzer", "welle", "boden"],
      zwischenboss: { archetyp: "regen", at: 0.5, hp: 12 }, boss: null
    },
    {
      name: "Schattenspiel", bg: 1, quote: 16, zeit: 57, tempo: 1.22,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell"], formationen: ["schnell", "zickzack", "sturz", "boden", "staffel"],
      zwischenboss: null, boss: null
    },
    {
      name: "Wolkenbruch", bg: 2, quote: 16, zeit: 59, tempo: 1.25,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell"], formationen: ["schwarm", "sturz", "panzer", "v", "schnell"],
      zwischenboss: null, boss: { archetyp: "regen", hp: 26 }
    },
    {
      name: "Doppelzange", bg: 0, quote: 17, zeit: 61, tempo: 1.29,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell"], formationen: ["kreuz", "panzer", "schnell", "boden", "v"],
      zwischenboss: { archetyp: "sturm", at: 0.5, hp: 14 }, boss: null
    },
    {
      name: "Sturzsee", bg: 1, quote: 18, zeit: 62, tempo: 1.32,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell"], formationen: ["sturz", "sturz", "zickzack", "schwarm", "ueberraschung"],
      zwischenboss: null, boss: null
    },
    {
      name: "Sturmfalkes Rache", bg: 2, quote: 19, zeit: 64, tempo: 1.36,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["schnell", "sturz", "schwarm", "panzer", "nah", "ueberraschung"],
      zwischenboss: null, boss: { archetyp: "sturm", hp: 30 }
    },
    {
      name: "Überraschungsparty", bg: 0, quote: 20, zeit: 66, tempo: 1.39,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["ueberraschung", "panzer", "schwarm", "boden", "schnell", "nah"],
      zwischenboss: { archetyp: "regen", at: 0.5, hp: 16 }, boss: null
    },
    {
      name: "Flinke Beute", bg: 1, quote: 21, zeit: 68, tempo: 1.43,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["schnell", "schnell", "zickzack", "nah", "panzer", "sturz"],
      zwischenboss: null, boss: null
    },
    {
      name: "Wolkenbruch II", bg: 2, quote: 22, zeit: 69, tempo: 1.47,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["schwarm", "sturz", "schnell", "panzer", "ueberraschung", "boden"],
      zwischenboss: null, boss: { archetyp: "regen", hp: 36 }
    },
    {
      name: "Titanwache", bg: 0, quote: 23, zeit: 71, tempo: 1.51,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["panzer", "kreuz", "schwarm", "ueberraschung", "boden", "nah"],
      zwischenboss: { archetyp: "titan", at: 0.5, hp: 20 }, boss: null
    },
    {
      name: "Königsflug", bg: 1, quote: 24, zeit: 73, tempo: 1.55,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["schnell", "schwarm", "sturz", "v", "nah", "panzer"],
      zwischenboss: null, boss: null
    },
    {
      name: "Der große Auftritt", bg: 2, quote: 25, zeit: 76, tempo: 1.6,
      arten: ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"], formationen: ["schwarm", "sturz", "zickzack", "schnell", "panzer", "ueberraschung", "nah"],
      zwischenboss: null, boss: { archetyp: "titan", hp: 48 }
    }
  ];
})();
