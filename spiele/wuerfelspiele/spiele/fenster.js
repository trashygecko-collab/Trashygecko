/* Fenster würfeln – drei Würfel, nur Zweien zählen (1 / 4 / 9), Ziel 30. */
/* Eigene lokale Bot-Namen – nur für dieses Spiel, keine gemeinsame Datei. */
var BOT_NAMEN = [
  "Klappstuhl",
  "Denkpause",
  "Toastbrot",
  "BinGleichWeg",
  "WarIchNicht",
  "KeinPlan",
  "FastWach",
  "Huch",
  "Gießkanne",
  "GuckNurZu",
  "Blumentopf",
  "BisschenMüde",
  "Büroklammer",
  "SendHelp",
  "Oopsie",
  "Kunibert",
  "Rüdiger",
  "Gottfried",
  "Detlef",
  "Waltraud",
  "Brunhilde",
  "Kunigunde",
  "Gertrud",
  "Pumpernickel",
  "Bimmel",
  "Schimmelpfennig",
  "Krawinkel",
  "Mumpitz",
  "Kevin",
  "Chantal",
  "Jacqueline",
  "Bärbel",
  "Horst",
  "Karlheinz",
  "Herbert",
  "Dieter",
  "Willi",
  "Hannelore",
  "Anneliese",
  "Ingeborg",
  "Brigitte",
  "Hanspeter",
  "Klausdieter",
  "Annegret",
  "Lieselotte",
  "Sepp",
  "Schorsch",
  "Vroni",
  "Resi",
  "Zensi",
  "Traudl",
  "Frauke",
  "Poppo",
  "Busenwunder",
  "Kurvenwunder",
  "Schürzenjäger",
  "Lustmolch",
  "Fummel-Vroni",
  "Nippel-Norbert",
  "Betthupferl",
  "Pralle-Resi",
  "Sitzpinkler",
  "Pantoffelheld",
  "Schmuddelkind",
  "Lustknabe"
];

function botNamenZiehen(anzahl, belegt) {
  var besetzt = {};
  (belegt || []).forEach(function (n) { var t = String(n || "").trim(); if (t) besetzt[t] = true; });
  var frei = BOT_NAMEN.filter(function (n) { return !besetzt[n]; });
  for (var i = frei.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tausch = frei[i]; frei[i] = frei[j]; frei[j] = tausch;
  }
  return frei.slice(0, Math.max(0, anzahl));
}

TGW.anmelden({
  id: "fenster",
  titel: "Fenster würfeln",
  unter: "Drei Würfel · bis zu drei Würfe · nur Zweien zählen · Ziel 30",
  botNamen: BOT_NAMEN,
  botNamenZiehen: botNamenZiehen,
  /* Weiterwürfeln lohnt immer – es gibt keinen Fehlwurf. Damit fehlt dem Bot
     jede Wahl, also gibt es auch keine Bot-Stufen. */
  bot: function (z) {
    var p = z.spieler[z.dran];
    return p.wuerfe < 3 ? { art: "wurf" } : { art: "halten" };
  },
  botStufen: [],
  spieler: { min: 1, max: 6, standard: 2 },
  kurz: "Drei Würfel, nur Zweien zählen: eine = 1, zwei = 4, drei = 9. Ziel sind 30.",
  erklaerung: {
    ziel: "Zuerst 30 Zweierpunkte sammeln.",
    zug: "Mit drei Würfeln werfen; gezählt werden nur Zweien. Danach „Zug beenden“ oder weiterwürfeln.",
    wuerfel: "Eine Zwei = 1 Punkt, zwei Zweien = 4 Punkte, drei Zweien = 9 Punkte. Alle anderen Zahlen bringen nichts.",
    nochmal: "Bis zu drei Würfe pro Zug. Jeder Wurf zählt sofort, auch wenn später nichts mehr kommt.",
    sieg: "Wer zuerst 30 Punkte erreicht.",
    besonders: [
      "„Zug beenden“ beendet den Zug früher – die Punkte bleiben in jedem Fall.",
      "Drei Zweien auf einmal sind fast ein Drittel des Ziels."
    ]
  },
  regeln: [
    "Wer am Zug ist, hat bis zu drei Würfe mit drei Würfeln.",
    "Es zählen nur Zweien: eine einzelne Zwei bringt 1 Punkt, ein Zweierpasch 4 Punkte, drei Zweien 9 Punkte.",
    "Alle anderen Augenzahlen bringen nichts.",
    "Nach jedem Wurf darf man den Zug beenden („Zug beenden“) oder weiterwürfeln.",
    "Wer zuerst 30 Zweierpunkte erreicht, gewinnt."
  ],
  ZIEL: 30,
  wert: function (w) {
    return [0, 1, 4, 9][w.filter(function (x) { return x === 2; }).length];
  },
  start: function (z) {
    z.spieler.forEach(function (p) { p.punkte = 0; p.wuerfe = 0; });
  },
  sicht: function (z) {
    var p = z.spieler[z.dran];
    var wert = z.wuerfel.length === 3 ? this.wert(z.wuerfel) : null;
    return {
      wuerfel: z.wuerfel,
      summe: wert,
      summeText: "Zweier",
      hinweis: "Wurf " + Math.min(p.wuerfe + 1, 3) + " von 3 · " + p.punkte + " Punkte",
      klein: (z.wuerfel.length
        ? "Letzter Wurf: " + (wert ? "+" + wert : "nichts") + " · "
        : "") + "Punkte bleiben beim Beenden erhalten",
      knopf: { text: "Würfeln", art: "wurf", an: p.wuerfe < 3 },
      knopf2: z.wuerfel.length ? { text: "Zug beenden", art: "halten" } : null,
      tabelle: {
        titel: "Zweierpunkte",
        spalten: ["Spieler", "Punkte"],
        zeilen: z.spieler.map(function (q) { return [q.name, q.punkte]; })
      }
    };
  },
  aktion: function (z, art) {
    var p = z.spieler[z.dran];
    if (art === "halten") {
      p.wuerfe = 0;
      z.wuerfel = [];
      TGW.naechster(z);
      return;
    }
    if (art !== "wurf" || p.wuerfe >= 3) return false;
    var w = z.wurf(3);
    var wert = this.wert(w);
    p.wuerfe += 1;
    p.punkte += wert;
    TGW.note(z, p.name + ": " + w.join(" ") + " · " + (wert ? "+" + wert : "nichts") + " (" + p.punkte + ")");
    if (p.punkte >= this.ZIEL) {
      TGW.sieger(z, [z.dran], p.punkte + " Zweierpunkte erreicht.");
      return;
    }
    if (p.wuerfe >= 3) {
      p.wuerfe = 0;
      TGW.naechster(z);
      if (wert === 0) {
        TGW.meldung(z, p.name + " würfelt " + w.join(" · ") +
          " – keine Zweierpunkte im letzten Wurf. Jetzt ist " +
          z.spieler[z.dran].name + " dran.");
      }
    }
  }
});
