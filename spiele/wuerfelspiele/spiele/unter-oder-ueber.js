/* Unter oder über sieben – Ansage vor dem Wurf, virtuelle Punkte, keine Wetten. */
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
  id: "unter-oder-ueber",
  titel: "Unter oder über sieben",
  unter: "Zwei Würfel · Ansage vor dem Wurf · nur Spielpunkte",
  botNamen: BOT_NAMEN,
  botNamenZiehen: botNamenZiehen,
  /* Stufen: leicht rät auch mal auf die Sieben, mittel nimmt unter oder über,
     schwer immer die Seite mit dem besseren Erwartungswert (unter). */
  bot: function (z) {
    var p = z.spieler[z.dran];
    if (!p.tipp) {
      var stufe = z.botStufe || "mittel";
      var tipp = "unter";
      if (stufe === "leicht") tipp = ["unter", "ueber", "sieben"][Math.floor(Math.random() * 3)];
      else if (stufe === "mittel") tipp = Math.random() < 0.5 ? "unter" : "ueber";
      return { art: "ansage", daten: { tipp: tipp } };
    }
    return { art: "wurf" };
  },
  spieler: { min: 1, max: 6, standard: 2 },
  kurz: "Sage vor dem Wurf unter, über oder genau sieben an – richtig bringt Punkte, falsch kostet.",
  erklaerung: {
    ziel: "Nach acht Zügen die meisten Spielpunkte haben. Jeder startet mit 50.",
    zug: "Erst ansagen – unter sieben, über sieben oder genau sieben –, dann würfeln.",
    wuerfel: "Zwei Würfel, Summe 2 bis 12. Unter sieben sind 2–6, über sieben sind 8–12.",
    nochmal: "Nein, ein Wurf pro Zug.",
    sieg: "Höchste Punktzahl nach acht Zügen je Spieler.",
    besonders: [
      "Richtige Ansage: +5, falsche: −5.",
      "Genau sieben ist doppelt: richtig +10, falsch −10.",
      "Wer unter oder über ansagt und eine Sieben würfelt, verliert 10 Punkte.",
      "Es geht ausschließlich um Spielpunkte, niemals um Geld."
    ]
  },
  regeln: [
    "Jeder Spieler startet mit 50 virtuellen Punkten.",
    "Vor jedem Wurf wird angesagt: unter sieben (2–6), über sieben (8–12) oder genau sieben.",
    "Ein richtiger Tipp bringt 5 Punkte, ein falscher kostet 5.",
    "Genau sieben ist der Sonderfall: Der Einsatz ist verdoppelt – richtig bringt 10 Punkte, falsch kostet 10.",
    "Wer auf unter oder über setzt und eine Sieben würfelt, verliert ebenfalls 10 Punkte.",
    "Es wird ausschließlich mit Spielpunkten gespielt, niemals mit Geld. Nach acht Zügen je Spieler gewinnt die höchste Punktzahl."
  ],
  START: 50,
  ZUEGE: 8,
  start: function (z) {
    z.spieler.forEach(function (p) { p.punkte = this.START; p.zuege = 0; p.tipp = null; p.fertig = false; }, this);
  },
  sicht: function (z) {
    var p = z.spieler[z.dran];
    var namen = { unter: "unter sieben", ueber: "über sieben", sieben: "genau sieben" };
    /* Die Würfel im Zustand gehören immer dem Vorgänger: Wer am Zug ist,
       sagt erst an und würfelt dann. Während der Ansage wären sie nur ein
       altes Bild und würden den Tipp verleiten – deshalb bleibt die
       Würfelfläche leer. Der letzte Wurf steht als Text in der Kurzzeile. */
    var letzter = z.letzter && z.letzter.text ? z.letzter.name + ": " + z.letzter.text + " · " : "";
    return {
      wuerfel: [],
      summe: null,
      summeText: "Summe",
      hinweis: p.tipp ? "Tipp: " + namen[p.tipp] : "Was sagst du voraus?",
      klein: letzter + "Zug " + (p.zuege + 1) + " von " + this.ZUEGE + " · Sieben zählt doppelt",
      knopf: { text: "Würfeln", art: "wurf", an: !!p.tipp },
      auswahl: [
        { text: "Unter sieben (+5)", art: "ansage", daten: { tipp: "unter" } },
        { text: "Über sieben (+5)", art: "ansage", daten: { tipp: "ueber" } },
        { text: "Genau sieben (±10)", art: "ansage", daten: { tipp: "sieben" } }
      ],
      tabelle: {
        titel: "Punkte",
        spalten: ["Spieler", "Züge", "Punkte"],
        zeilen: z.spieler.map(function (q) { return [q.name, q.zuege + "/" + this.ZUEGE, q.punkte]; }, this)
      }
    };
  },
  aktion: function (z, art, daten) {
    var p = z.spieler[z.dran];
    if (art === "ansage") {
      p.tipp = daten.tipp;
      return;
    }
    if (art !== "wurf" || !p.tipp) return false;
    var w = z.wurf(2);
    var summe = w[0] + w[1];
    var tipp = p.tipp;
    var punkte = 0;
    if (summe === 7) punkte = tipp === "sieben" ? 10 : -10;
    else if (summe < 7) punkte = tipp === "unter" ? 5 : (tipp === "ueber" ? -5 : -10);
    else punkte = tipp === "ueber" ? 5 : (tipp === "unter" ? -5 : -10);
    p.punkte += punkte;
    p.zuege += 1;
    z.letzter = { name: p.name, text: w[0] + "+" + w[1] + " = " + summe + " · " + (punkte > 0 ? "+" : "") + punkte };
    TGW.note(z, p.name + ": " + w[0] + "+" + w[1] + " = " + summe + " · " + (punkte > 0 ? "+" : "") + punkte + " (" + p.punkte + ")");
    p.tipp = null;
    if (p.zuege >= this.ZUEGE) p.fertig = true;
    if (TGW.endeNachHoechstem(z, function (q) { return q.punkte; }, "Höchste Punktzahl")) return;
    TGW.naechster(z);
  }
});
