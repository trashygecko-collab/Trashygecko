/* Teure Sieben – 2–6 und 8–12 abstreichen, die Sieben streicht doppelt. */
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
  id: "teure-sieben",
  titel: "Teure Sieben",
  unter: "Zwei Würfel · Zahlen 2–6 und 8–12 · Sieben streicht doppelt",
  botNamen: BOT_NAMEN,
  botNamenZiehen: botNamenZiehen,
  /* Stufen: leicht streicht zufällig, mittel die erste offene Zahl, schwer die
     seltenste – 2 und 12 kommen nur einmal in 36 Würfen. */
  bot: function (z) {
    if (z.phase === "wurf") return { art: "wurf" };
    var frei = this.frei(z.spieler[z.dran]);
    if (!frei.length) return null;
    var stufe = z.botStufe || "mittel";
    if (stufe === "leicht") {
      return { art: "waehlen", daten: { zahl: frei[Math.floor(Math.random() * frei.length)] } };
    }
    if (stufe === "schwer") {
      var def = this;
      var selten = frei.slice().sort(function (a, b) {
        return def.gewicht(a) - def.gewicht(b);
      });
      return { art: "waehlen", daten: { zahl: selten[0] } };
    }
    return { art: "waehlen", daten: { zahl: frei[0] } };
  },
  /* Wie oft eine Summe mit zwei Würfeln fällt (Anzahl der Möglichkeiten). */
  gewicht: function (n) {
    return { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 }[n] || 6;
  },
  spieler: { min: 2, max: 6, standard: 2 },
  kurz: "Streiche 2–6 und 8–12; die Sieben erlaubt zwei Striche, doppelte Zahlen wandern weiter.",
  erklaerung: {
    ziel: "Als Erster alle zehn Zahlen (2–6 und 8–12) streichen.",
    zug: "Zwei Würfel werfen. Ist die Summe noch offen, wird sie gestrichen.",
    wuerfel: "Summen von 2 bis 12; die Sieben fehlt auf dem Blatt und ist der Sonderfall.",
    nochmal: "Nein, ein Wurf pro Zug – außer bei einer Sieben: dann dürfen bis zu zwei beliebige offene Zahlen gestrichen werden.",
    sieg: "Wer zuerst alle zehn Zahlen gestrichen hat – auch durch einen Bonus.",
    besonders: [
      "Ist die gewürfelte Zahl schon gestrichen, wandert sie als Bonus zum nächsten Spieler und wird dort gestrichen, falls sie offen ist.",
      "Hat der Nächste sie auch schon, verfällt der Bonus.",
      "Ein Bonus kann dem Nächsten zum Sieg verhelfen – deshalb ist die Sieben teuer."
    ]
  },
  regeln: [
    "Jeder Spieler hat ein Blatt mit den Zahlen 2 bis 6 und 8 bis 12 – die Sieben fehlt.",
    "Wer am Zug ist, würfelt zwei Würfel; die Summe bestimmt die Zahl.",
    "Eine offene Zahl wird gestrichen.",
    "Ist die Zahl schon gestrichen, wandert sie als Bonus zum nächsten Spieler: Hat der sie noch offen, wird sie dort gestrichen.",
    "Eine gewürfelte Sieben erlaubt einen Mehrfachstrich: bis zu zwei beliebige offene Zahlen werden gestrichen.",
    "Wer zuerst alle zehn Zahlen gestrichen hat, gewinnt – auch durch einen Bonus."
  ],
  ZAHLEN: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12],
  start: function (z) {
    z.spieler.forEach(function (p) {
      p.aus = {};
      this.ZAHLEN.forEach(function (n) { p.aus[n] = false; }, this);
      p.wahl = 0;
    }, this);
    z.phase = "wurf";
  },
  frei: function (p) {
    return this.ZAHLEN.filter(function (n) { return !p.aus[n]; }, this);
  },
  voll: function (p) {
    return this.frei(p).length === 0;
  },
  sicht: function (z) {
    var p = z.spieler[z.dran];
    var frei = this.frei(p);
    return {
      wuerfel: z.wuerfel,
      summe: z.wuerfel.length === 2 ? z.wuerfel[0] + z.wuerfel[1] : null,
      summeText: "Summe",
      hinweis: z.phase === "waehlen"
        ? (p.wahl === 0
          ? "Sieben! Bis zu zwei Zahlen streichen – oder gleich Fertig"
          : "Sieben! Noch eine Zahl – oder Fertig")
        : "Würfeln",
      klein: "Schon gestrichene Zahlen gehen als Bonus an den Nächsten.",
      knopf: z.phase === "wurf" ? { text: "Würfeln", art: "wurf" } : null,
      auswahl: z.phase === "waehlen" ? frei.map(function (n) {
        return { text: "Streichen: " + n, art: "waehlen", daten: { zahl: n } };
      }).concat([{ text: "Fertig", art: "fertig" }]) : [],
      leisten: z.spieler.map(function (q) {
        return {
          titel: q.name + " – " + (this.ZAHLEN.length - this.frei(q).length) + "/10",
          zahlen: this.ZAHLEN.map(function (n) { return { wert: n, aus: q.aus[n] }; }, this)
        };
      }, this),
      spieler: z.spieler.map(function (q) {
        return { name: q.name, wert: this.ZAHLEN.length - this.frei(q).length + "/10", neben: "" };
      }, this)
    };
  },
  aktion: function (z, art, daten) {
    var p = z.spieler[z.dran];
    /* Nach einem Strich darf der Zug freiwillig enden: „bis zu zwei“ heißt
       null, eins oder zwei Striche. */
    if (art === "fertig") {
      if (z.phase !== "waehlen") return false;
      TGW.note(z, p.name + " beendet den Sieben-Zug nach " + p.wahl +
        (p.wahl === 1 ? " Strich" : " Strichen"));
      this.zugBeenden(z);
      return;
    }
    if (art === "wurf") {
      if (z.phase !== "wurf") return false;
      var w = z.wurf(2);
      var summe = w[0] + w[1];
      var schon = summe !== 7 && !!p.aus[summe];
      if (summe === 7) {
        p.wahl = 0;
        z.phase = "waehlen";
        TGW.note(z, p.name + " würfelt die Sieben – Mehrfachstrich");
        if (!this.frei(p).length) this.zugBeenden(z);
        return;
      }
      if (!p.aus[summe]) {
        p.aus[summe] = true;
        TGW.note(z, p.name + " streicht " + summe);
        if (this.voll(p)) { TGW.sieger(z, [z.dran], "Alle zehn Zahlen gestrichen."); return; }
      } else {
        this.bonus(z, summe);
      }
      this.zugBeenden(z);
      if (schon && !z.ende) {
        TGW.meldung(z, p.name + " würfelt " + summe + " – die Zahl ist schon " +
          "gestrichen. Jetzt ist " + z.spieler[z.dran].name + " dran.");
      }
      return;
    }
    if (art === "waehlen") {
      if (z.phase !== "waehlen" || p.aus[daten.zahl]) return false;
      p.aus[daten.zahl] = true;
      p.wahl += 1;
      TGW.note(z, p.name + " streicht " + daten.zahl + " (Sieben)");
      if (this.voll(p)) { TGW.sieger(z, [z.dran], "Alle zehn Zahlen gestrichen."); return; }
      if (p.wahl >= 2 || !this.frei(p).length) this.zugBeenden(z);
    }
  },
  bonus: function (z, zahl) {
    if (z.spieler.length < 2) return;
    var naechster = z.spieler[(z.dran + 1) % z.spieler.length];
    if (naechster.aus[zahl]) {
      TGW.note(z, "Bonus " + zahl + ": " + naechster.name + " hat sie schon");
      return;
    }
    naechster.aus[zahl] = true;
    TGW.note(z, "Bonus " + zahl + " an " + naechster.name);
    if (this.voll(naechster)) {
      TGW.sieger(z, [(z.dran + 1) % z.spieler.length], "Durch den Bonus alle zehn Zahlen gestrichen.");
    }
  },
  zugBeenden: function (z) {
    z.phase = "wurf";
    if (!z.ende) TGW.naechster(z);
  }
});
