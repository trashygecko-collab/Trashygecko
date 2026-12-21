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

/* Varianten: Originalregeln (bisherige Variante, unverändert) und
   Hausvariante – Strategisches Fensterwürfeln (nur ein Wurf zählt). */
var FENSTER_VARIANTEN = {
  original: {
    name: "Originalregeln",
    kurzName: "Originalregeln",
    kurz: "Alle Würfe zählen: Jeder Wurf wird sofort gutgeschrieben – bis zu drei Würfe pro Zug.",
    beispiel: "Beispiel: 2, 4, 5 → 1 Punkt; danach 2, 2, 5 → 4 Punkte. Zusammen 5 Punkte.",
    spielKurz: "Originalregeln: bis zu drei Würfe, alle Zweien zählen (1 / 4 / 9), Ziel 30.",
    banner: "Gewählte Variante: Originalregeln",
    warnung: "",
    abschnitte: [
      ["Ziel", ["Zuerst 30 Zweierpunkte sammeln."]],
      ["Ein Zug", ["Mit drei Würfeln bis zu dreimal würfeln. Jeder Wurf zählt sofort. Nach jedem Wurf kannst du „Zug beenden“ oder weiterwürfeln; nach dem dritten Wurf endet der Zug automatisch."]],
      ["Wertung", ["Gezählt werden nur Zweien: eine Zwei = 1 Punkt, zwei Zweien = 4 Punkte, drei Zweien = 9 Punkte. Alle anderen Zahlen bringen nichts."]],
      ["Sammeln", ["Die Zweierpunkte aller Würfe im Zug werden zusammengezählt. Nichts geht verloren: Auch ein späterer Wurf ohne Zwei ändert die bereits gutgeschriebenen Punkte nicht."]],
      ["Beispiel", ["Wurf 1: 2, 4, 5 → 1 Punkt. Wurf 2: 2, 2, 5 → 4 Punkte. Beide Würfe zählen: zusammen 5 Punkte."]],
      ["Gewinnen", ["Wer zuerst 30 Zweierpunkte erreicht, gewinnt."]]
    ]
  },
  haus: {
    name: "Hausvariante – Strategisches Fensterwürfeln",
    kurzName: "Hausvariante",
    kurz: "Nur ein Wurf zählt: Nach jedem Wurf behalten oder neu würfeln. Frühere Würfe verfallen.",
    beispiel: "Beispiel: 2, 4, 5 → 1 Punkt; neu würfeln mit 2, 2, 5 → nur 4 Punkte (nicht 5).",
    spielKurz: "Hausvariante: nur ein Wurf zählt – behalten oder neu würfeln (1 / 4 / 9), Ziel 30.",
    banner: "Gewählte Variante: Hausvariante – Strategisches Fensterwürfeln",
    warnung: "Wichtig: Nur ein einziger Wurf zählt. Behältst du einen Wurf, zählt allein dieser. Würfelst du noch einmal, ist der vorherige Wurf endgültig verloren. Nach dem dritten Wurf wird das Ergebnis automatisch übernommen.",
    abschnitte: [
      ["Ziel", ["Zuerst 30 Zweierpunkte sammeln."]],
      ["Ein Zug", ["Mit drei Würfeln höchstens dreimal würfeln. Nach jedem Wurf entscheidest du: „Ergebnis behalten“ oder „Nochmal würfeln“. Spätestens nach dem dritten Wurf musst du das Ergebnis nehmen – es wird automatisch übernommen."]],
      ["Wertung", ["Gezählt werden nur Zweien: eine Zwei = 1 Punkt, zwei Zweien = 4 Punkte, drei Zweien = 9 Punkte. Alle anderen Zahlen bringen nichts."]],
      ["Nur ein Wurf", ["Es zählt ausschließlich der eine Wurf, den du behältst. Frühere Würfe desselben Zuges zählen nicht. Beim Weiterwürfeln werden alle drei Würfel neu geworfen; der vorherige Wurf ist dann endgültig verloren."]],
      ["Beispiel", ["Wurf 1: 2, 4, 5 → 1 Punkt. Du würfelst noch einmal; Wurf 1 ist verloren. Wurf 2: 2, 2, 5 → 4 Punkte. Du behältst ihn: Der Zug bringt 4 Punkte – nicht 5."]],
      ["Gewinnen", ["Wer zuerst 30 Zweierpunkte erreicht, gewinnt."]]
    ]
  }
};
var FENSTER_VARIANTE_KEY = "fenster-variante";
var fensterGewaehlteVariante = "original";
var fensterAktiveVariante = null;
try {
  var fensterGespeichert = localStorage.getItem(FENSTER_VARIANTE_KEY);
  if (fensterGespeichert === "haus" || fensterGespeichert === "original") fensterGewaehlteVariante = fensterGespeichert;
} catch (e) { /* ohne Speicher gilt Originalregeln */ }
function fensterNormVariante(v) { return v === "haus" ? "haus" : "original"; }
function fensterWert(w) { return [0, 1, 4, 9][w.filter(function (x) { return x === 2; }).length]; }
function fensterVarianteMerken(v) {
  fensterGewaehlteVariante = fensterNormVariante(v);
  try { localStorage.setItem(FENSTER_VARIANTE_KEY, fensterGewaehlteVariante); } catch (e) { /* egal */ }
}

TGW.anmelden({
  id: "fenster",
  titel: "Fenster würfeln",
  unter: "Drei Würfel · bis zu drei Würfe · nur Zweien zählen · Ziel 30",
  /* Der letzte Wurf bleibt 1,5 s sichtbar, bevor der nächste Zustand kommt. */
  wurfAnzeigeMs: 1500,
  botNamen: BOT_NAMEN,
  botNamenZiehen: botNamenZiehen,
  /* Originalregeln: Jeder Wurf zählt, also immer bis zum dritten Wurf würfeln.
     Hausvariante: hohe Werte behalten, sonst neu würfeln; nach dem zweiten
     Wurf wird auch eine einzelne Zwei behalten. */
  bot: function (z) {
    var p = z.spieler[z.dran];
    if (z.fensterVariante === "haus") {
      if (!z.wuerfel || !z.wuerfel.length) return { art: "wurf" };
      if (p.wuerfe >= 3) return { art: "halten" };
      var wert = fensterWert(z.wuerfel);
      if (wert >= 4 || (p.wuerfe === 2 && wert >= 1)) return { art: "halten" };
      return { art: "wurf" };
    }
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
  varianteSetzen: function (v) {
    fensterAktiveVariante = null;
    fensterVarianteMerken(v);
    var ein = document.querySelector(".einrichten");
    if (ein) {
      var radios = ein.querySelectorAll('input[name="fv-variante"]');
      for (var i = 0; i < radios.length; i++) radios[i].checked = (radios[i].value === fensterGewaehlteVariante);
      fensterUiAktualisieren();
    }
    return fensterGewaehlteVariante;
  },
  aktuelleVariante: function () { return fensterAktiveVariante || fensterGewaehlteVariante; },
  start: function (z) {
    var variante = fensterNormVariante(fensterGewaehlteVariante);
    fensterAktiveVariante = variante;
    z.fensterVariante = variante;
    z.spieler.forEach(function (p) { p.punkte = 0; p.wuerfe = 0; });
    fensterSpielKurzSetzen(variante);
    fensterRegelnFuellen(variante);
  },
  sicht: function (z) {
    var p = z.spieler[z.dran];
    var haus = z.fensterVariante === "haus";
    if (haus) {
      var w = z.wuerfel || [];
      var hatWurf = w.length === 3;
      var wertHaus = hatWurf ? fensterWert(w) : null;
      /* Offen ist nur ein Wurf, der zur laufenden Runde des Spielers gehört.
         Der automatisch übernommene dritte Wurf bleibt sichtbar, obwohl der
         Nächste schon am Zug ist (wuerfe = 0). */
      var offen = !z.ende && (p.wuerfe || 0) > 0 && hatWurf;
      var hinweisHaus = z.ende ? (p.punkte + " Punkte")
        : ((offen ? "Wurf " + Math.max(1, p.wuerfe) + " von 3 · " : "Wurf 1 von 3 · ") + p.punkte + " Punkte");
      var kleinHaus = z.ende ? "" : (offen
        ? "Dieser Wurf: " + (wertHaus ? "+" + wertHaus + " Zweier" : "0 Zweier") + " – zählt nur, wenn du ihn behältst."
        : (hatWurf
          ? "Der dritte Wurf wurde übernommen – es zählt nur dieser eine Wurf."
          : "Nur ein Wurf zählt: Behalte ihn – oder würfle neu und verliere den vorherigen."));
      var k1 = null, k2 = null;
      if (!z.ende) {
        if (!offen) k1 = { text: "Würfeln", art: "wurf" };
        else if (p.wuerfe < 3) {
          k1 = { text: "Ergebnis behalten", art: "halten" };
          k2 = { text: "Nochmal würfeln", art: "wurf" };
        } else {
          k1 = { text: "Ergebnis behalten", art: "halten" };
        }
      }
      return {
        wuerfel: w,
        summe: wertHaus,
        summeText: offen ? "Zweier (offen)" : "Zweier",
        hinweis: hinweisHaus,
        klein: kleinHaus,
        knopf: k1,
        knopf2: k2,
        tabelle: {
          titel: "Hausvariante · Zweierpunkte",
          spalten: ["Spieler", "Punkte"],
          zeilen: z.spieler.map(function (q) { return [q.name, q.punkte]; })
        }
      };
    }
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
        titel: "Originalregeln · Zweierpunkte",
        spalten: ["Spieler", "Punkte"],
        zeilen: z.spieler.map(function (q) { return [q.name, q.punkte]; })
      }
    };
  },
  aktion: function (z, art) {
    var p = z.spieler[z.dran];
    if (z.fensterVariante === "haus") {
      if (art === "wurf") return fensterHausWurf(this, z, p);
      if (art === "halten") {
        if (!p.wuerfe || !z.wuerfel || z.wuerfel.length !== 3) return false;
        fensterHausBehalten(this, z, p);
        return;
      }
      return false;
    }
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

/* Hausvariante: Ein Wurf wird nur dann gutgeschrieben, wenn er behalten wird.
   Beim dritten Wurf wird das Ergebnis automatisch übernommen. */
function fensterHausBehalten(spiel, z, p) {
  var w = (z.wuerfel || []).slice();
  var wert = w.length === 3 ? fensterWert(w) : 0;
  var neu = p.punkte + wert;
  TGW.note(z, p.name + " behält " + w.join(" ") + " · " + (wert ? "+" + wert : "nichts") + " (" + neu + ")");
  p.punkte = neu;
  p.wuerfe = 0;
  if (neu >= spiel.ZIEL) {
    TGW.sieger(z, [z.dran], neu + " Zweierpunkte erreicht.");
    return true;
  }
  z.wuerfel = [];
  TGW.naechster(z);
  return false;
}
function fensterHausWurf(spiel, z, p) {
  if (p.wuerfe >= 3) return false;
  if (p.wuerfe > 0 && z.wuerfel && z.wuerfel.length === 3) {
    var alt = fensterWert(z.wuerfel);
    TGW.note(z, p.name + " verwirft " + z.wuerfel.join(" ") + " · " + (alt ? "+" + alt : "nichts") + " – zählt nicht");
  }
  var w = z.wurf(3);
  var wert = fensterWert(w);
  p.wuerfe += 1;
  if (p.wuerfe >= 3) {
    var neu = p.punkte + wert;
    TGW.note(z, p.name + ": " + w.join(" ") + " · " + (wert ? "+" + wert : "nichts") + " – dritter Wurf, wird übernommen (" + neu + ")");
    p.punkte = neu;
    p.wuerfe = 0;
    if (neu >= spiel.ZIEL) {
      TGW.sieger(z, [z.dran], neu + " Zweierpunkte erreicht.");
      return true;
    }
    /* Der dritte Wurf bleibt stehen, damit das übernommene Ergebnis sichtbar
       bleibt. Der Nächste hat wuerfe = 0; ein „halten“ darauf ist gesperrt. */
    TGW.naechster(z);
    return true;
  }
  TGW.note(z, p.name + ": " + w.join(" ") + " · " + (wert ? "+" + wert : "nichts") + " – offen, zählt nur wenn behalten");
  return true;
}

/* --- Startbildschirm: Variantenwahl und Regeln ----------------------------- */
function fensterRegelnFuellen(v) {
  var wrap = document.querySelector(".regeln-blatt .regeln-inhalt");
  if (!wrap) return;
  var daten = FENSTER_VARIANTEN[fensterNormVariante(v)];
  wrap.innerHTML = "";
  var banner = document.createElement("div");
  banner.className = "fv-regel-banner";
  banner.textContent = daten.banner;
  wrap.appendChild(banner);
  if (daten.warnung) {
    var warnung = document.createElement("p");
    warnung.className = "fv-regel-warnung";
    warnung.textContent = daten.warnung;
    wrap.appendChild(warnung);
  }
  daten.abschnitte.forEach(function (abschnitt) {
    var box = document.createElement("section");
    box.className = "regeln-abschnitt" + (abschnitt[0] === "Beispiel" ? " fv-bsp" : "");
    var h = document.createElement("h3");
    h.textContent = abschnitt[0];
    box.appendChild(h);
    abschnitt[1].forEach(function (zeile) {
      var p = document.createElement("p");
      p.textContent = zeile;
      box.appendChild(p);
    });
    wrap.appendChild(box);
  });
}
function fensterSpielKurzSetzen(v) {
  var t = document.querySelector(".tafel .so-gehts .so-text");
  if (t) t.textContent = FENSTER_VARIANTEN[fensterNormVariante(v)].spielKurz;
}
function fensterUiRegelnOeffnen(v) {
  fensterRegelnFuellen(v);
  var schleier = document.querySelector(".regeln-schleier");
  if (!schleier) return;
  schleier.hidden = false;
  var zu = schleier.querySelector(".regeln-zu");
  if (zu && zu.focus) zu.focus();
}
function fensterUiAktualisieren() {
  var ein = document.querySelector(".einrichten");
  if (!ein) return;
  var optionen = ein.querySelectorAll(".fv-option");
  for (var i = 0; i < optionen.length; i++) {
    var input = optionen[i].querySelector("input");
    optionen[i].classList.toggle("an", !!(input && input.checked));
  }
  var knopf = ein.querySelector(".fv-regeln-knopf");
  if (knopf) knopf.textContent = "Regeln anzeigen: " + FENSTER_VARIANTEN[fensterGewaehlteVariante].kurzName;
  fensterSpielKurzSetzen(fensterGewaehlteVariante);
  fensterRegelnFuellen(fensterGewaehlteVariante);
}
function fensterUiBauen() {
  var ein = document.querySelector(".einrichten");
  if (!ein || ein.querySelector(".fv-box")) return;
  if (!document.querySelector(".regeln-blatt")) return;
  var altRegeln = ein.querySelector("details.regeln");
  if (altRegeln) altRegeln.parentNode.removeChild(altRegeln);
  var box = document.createElement("section");
  box.className = "fv-box";
  box.id = "fvBox";
  box.setAttribute("aria-labelledby", "fv-titel");
  var kopf = document.createElement("div");
  kopf.className = "fv-kopf";
  var titel = document.createElement("div");
  titel.className = "fv-titel";
  titel.id = "fv-titel";
  titel.textContent = "Spielvariante";
  var hilfe = document.createElement("span");
  hilfe.className = "fv-hilfe";
  hilfe.textContent = "Vor dem Start wählen";
  kopf.append(titel, hilfe);
  var optionen = document.createElement("div");
  optionen.className = "fv-optionen";
  optionen.setAttribute("role", "radiogroup");
  optionen.setAttribute("aria-labelledby", "fv-titel");
  ["original", "haus"].forEach(function (id) {
    var daten = FENSTER_VARIANTEN[id];
    var label = document.createElement("label");
    label.className = "fv-option";
    label.setAttribute("data-variante", id);
    var input = document.createElement("input");
    input.type = "radio";
    input.name = "fv-variante";
    input.value = id;
    input.checked = (fensterGewaehlteVariante === id);
    var text = document.createElement("span");
    text.className = "fv-option-text";
    var b = document.createElement("b");
    b.textContent = daten.name;
    var kurz = document.createElement("span");
    kurz.className = "fv-kurz";
    kurz.textContent = daten.kurz;
    var bsp = document.createElement("span");
    bsp.className = "fv-bsp";
    bsp.textContent = daten.beispiel;
    text.append(b, kurz, bsp);
    label.append(input, text);
    input.addEventListener("change", function () {
      if (!input.checked) return;
      fensterAktiveVariante = null;
      fensterVarianteMerken(id);
      fensterUiAktualisieren();
    });
    optionen.appendChild(label);
  });
  var regelnKnopf = document.createElement("button");
  regelnKnopf.type = "button";
  regelnKnopf.className = "knopf fv-regeln-knopf";
  regelnKnopf.id = "fvRegelnKnopf";
  regelnKnopf.addEventListener("click", function () { fensterUiRegelnOeffnen(fensterGewaehlteVariante); });
  box.append(kopf, optionen, regelnKnopf);
  ein.insertBefore(box, ein.firstChild);
  fensterUiAktualisieren();
}
document.addEventListener("click", function (e) {
  var ziel = e.target;
  if (ziel && ziel.closest && ziel.closest(".so-mehr")) {
    fensterRegelnFuellen(fensterAktiveVariante || fensterGewaehlteVariante);
  }
}, true);
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fensterUiBauen);
else fensterUiBauen();
