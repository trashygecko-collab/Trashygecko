/* Der Turm – eigene Stichzahl ermitteln, dann Treffer in Turmsteine tauschen. */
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

/* Klang für bewegte Steine – ohne Tonbibliothek bleibt es still. */
function ton(name) {
  if (typeof TGSound === "undefined") return;
  try { TGSound.spielen(name); } catch (e) { /* Ton ist Beiwerk */ }
}

TGW.anmelden({
  id: "der-turm",
  titel: "Der Turm",
  unter: "Drei Würfel · eigene Stichzahl · gemeinsamer Turm",
  botNamen: BOT_NAMEN,
  botNamenZiehen: botNamenZiehen,
  /* Ein Wurf pro Zug, keine Wahl: deshalb keine Bot-Stufen. */
  bot: function () { return { art: "wurf" }; },
  botStufen: [],
  spieler: { min: 2, max: 6, standard: 2 },
  kurz: "Jeder hat eine eigene Stichzahl; Treffer holen Steine aus dem Turm – oder geben sie weiter.",
  erklaerung: {
    ziel: "Als Erster keine Steine mehr haben, während der Turm leer ist.",
    zug: "Zuerst würfelt jeder einmal mit einem Würfel seine persönliche Stichzahl. Danach wirft jeder pro Zug drei Würfel.",
    wuerfel: "Drei Würfel; jeder Würfel mit der eigenen Stichzahl ist ein Treffer.",
    nochmal: "Nein, ein Wurf pro Zug.",
    sieg: "Wer keine Steine mehr hat, sobald der Turm leer ist.",
    besonders: [
      "Solange Steine im Turm liegen, nimmt man für jeden Treffer einen Stein zu sich.",
      "Ist der Turm leer, gibt man für jeden Treffer einen eigenen Stein an den nächsten Spieler weiter.",
      "Der Turm hat drei Steine je Spieler."
    ]
  },
  regeln: [
    "Zuerst würfelt jeder Spieler einmal mit einem Würfel – das ist seine persönliche Stichzahl.",
    "Aus allen Steinen wird ein gemeinsamer Turm gebaut: drei Steine je Spieler.",
    "Wer am Zug ist, würfelt mit drei Würfeln. Jeder Würfel, der die eigene Stichzahl zeigt, ist ein Treffer.",
    "Solange der Turm steht, nimmt man für jeden Treffer einen Stein aus dem Turm zu sich.",
    "Ist der Turm leer, gibt man für jeden Treffer einen eigenen Stein an den nächsten Spieler weiter.",
    "Wer keinen Stein mehr hat, während der Turm leer ist, gewinnt."
  ],
  start: function (z) {
    z.spieler.forEach(function (p) { p.stich = null; p.steine = 0; });
    z.turm = 0;
    z.phase = "stich";
  },
  sicht: function (z) {
    var p = z.spieler[z.dran];
    var stichphase = z.phase === "stich";
    return {
      wuerfel: z.wuerfel,
      summe: stichphase ? null : z.turm,
      summeText: "im Turm",
      hinweis: stichphase
        ? p.name + " ermittelt die Stichzahl"
        : "Deine Stichzahl: " + p.stich + " · Turm " + z.turm,
      klein: stichphase
        ? "Ein Wurf mit einem Würfel je Spieler."
        : (z.turm > 0 ? "Treffer nehmen Steine aus dem Turm." : "Turm leer: Treffer geben Steine weiter."),
      knopf: stichphase ? { text: "Stichzahl würfeln", art: "wurf" } : { text: "Würfeln", art: "wurf" },
      spieler: z.spieler.map(function (q) {
        return {
          name: q.name,
          wert: q.stich === null ? "—" : q.stich,
          neben: q.stich === null
            ? "Stichzahl offen"
            : ("Stichzahl " + q.stich + " · " + q.steine + " Steine")
        };
      }),
      tabelle: {
        titel: "Turm",
        spalten: ["Spieler", "Stichzahl", "Steine"],
        zeilen: z.spieler.map(function (q) {
          return [q.name, q.stich === null ? "—" : q.stich, q.steine];
        })
      }
    };
  },
  aktion: function (z, art) {
    if (art !== "wurf") return false;
    var p = z.spieler[z.dran];
    if (z.phase === "stich") {
      var zahl = z.wurf(1)[0];
      p.stich = zahl;
      TGW.note(z, p.name + " hat die Stichzahl " + zahl);
      TGW.naechster(z);
      if (z.spieler.every(function (q) { return q.stich !== null; })) {
        z.phase = "spiel";
        z.turm = 3 * z.spieler.length;
        z.dran = 0;
        TGW.note(z, "Der Turm hat " + z.turm + " Steine");
      }
      return;
    }
    var w = z.wurf(3);
    var treffer = w.filter(function (x) { return x === p.stich; }).length;
    var bewegt = 0;
    if (z.turm > 0) {
      var nehmen = Math.min(treffer, z.turm);
      z.turm -= nehmen;
      p.steine += nehmen;
      bewegt = nehmen;
      TGW.note(z, p.name + ": " + treffer + " Treffer · " + nehmen + " Steine aus dem Turm");
    } else {
      var geben = Math.min(treffer, p.steine);
      p.steine -= geben;
      var naechster = z.spieler[(z.dran + 1) % z.spieler.length];
      if (naechster !== p) naechster.steine += geben;
      bewegt = geben;
      TGW.note(z, p.name + ": " + treffer + " Treffer · " + geben + " Steine weiter");
    }
    /* Ein Klang je Wurf, und nur wenn wirklich Steine wandern. */
    if (bewegt > 0) ton("stein");
    if (z.turm === 0 && p.steine === 0) {
      TGW.sieger(z, [z.dran], "Turm leer und keine Steine mehr.");
      return;
    }
    TGW.naechster(z);
    if (treffer === 0) {
      TGW.meldung(z, p.name + " trifft die " + p.stich + " nicht (" +
        w.join(" · ") + "). Jetzt ist " + z.spieler[z.dran].name + " dran.");
    }
  }
});
