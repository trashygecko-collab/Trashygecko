/* Skat – automatisierte Regel- und Bot-Prüfungen (Node, ohne Browser).
   Aufruf: node pruefen.js */
const assert = require("assert");
const R = require("./regeln.js");
const B = require("./bot.js");

let tests = 0;
function test(name, fn) {
  try { fn(); tests++; console.log("  ok  " + name); }
  catch (e) { console.error("FEHLER: " + name); throw e; }
}

function k(farbe, wert) { return { id: farbe + "-" + wert, farbe, wert }; }
function alleIds(st) {
  return st.haende.flat().map((c) => c.id).concat(st.skat.map((c) => c.id));
}
function neuesTestSpiel(opts) {
  const st = R.neuesSpiel(Object.assign({ seed: 42, namen: ["Anna", "Ben", "Carl"], bots: [false, true, true], runden: 12 }, opts || {}));
  return st;
}
/* Setzt einen Zustand für die Abrechnung: genau ein letzter Stich wird gespielt. */
function abrechnungsStelle(o) {
  const st = neuesTestSpiel({ seed: 1, runden: o.runden || 12 });
  st.phase = "spiel";
  st.geber = 2; st.vorhand = 0; st.mittelhand = 1; st.hinterhand = 2;
  st.alleinspieler = o.declarer === undefined ? 0 : o.declarer;
  st.spielart = o.spielart;
  st.trumpf = ["karo", "herz", "pik", "kreuz"].indexOf(o.spielart) >= 0 ? o.spielart : null;
  st.hand = !!o.hand;
  st.schneiderAngesagt = !!o.schneiderAngesagt;
  st.schwarzAngesagt = !!o.schwarzAngesagt;
  st.ouvert = !!o.ouvert;
  st.reizwert = o.reizwert;
  st.spitzen = o.spitzen || { anzahl: 0, mit: false, text: "ohne 0" };
  st.spielwert = 0;
  st.skat = o.skat || [k("karo", 7), k("karo", 8)];
  const d = st.alleinspieler;
  st.zug = o.leader === undefined ? d : o.leader;
  st.stichNr = 10;
  st.stich = [];
  st.letzterStich = null;
  st.gespielt = [];
  st.stiche = o.stiche || [6, 3, 0];
  if (d !== 0) st.stiche = [3, 6, 0];
  st.punkte = o.punkte || [0, 0, 0];
  st.haende = [[], [], []];
  st.haende[st.zug] = [o.karten[st.zug]];
  st.haende[(st.zug + 1) % 3] = [o.karten[(st.zug + 1) % 3]];
  st.haende[(st.zug + 2) % 3] = [o.karten[(st.zug + 2) % 3]];
  return st;
}
function letztenStichSpielen(st) {
  const leader = st.zug;
  for (let i = 0; i < 3; i++) {
    const seat = (leader + i) % 3;
    const res = R.karteSpielen(st, seat, st.haende[seat][0].id);
    assert(res.ok, "Zug muss erlaubt sein: " + JSON.stringify(res));
  }
}
function wendeAn(st, a) {
  switch (a.art) {
    case "bieten": return R.bieten(st, st.zug, a.wert);
    case "halten": return R.halten(st, st.zug);
    case "passen": return R.passen(st, st.zug);
    case "vorhandSpielen": return R.vorhandSpielen(st, st.zug);
    case "skatAufnehmen": return R.skatAufnehmen(st, st.zug);
    case "handSpielen": return R.handSpielen(st, st.zug);
    case "druecken": return R.druecken(st, st.zug, a.karten);
    case "ansagen": return R.ansagen(st, st.zug, a.angabe);
    case "karte": return R.karteSpielen(st, st.zug, a.karte);
    default: throw new Error("Unbekannte Aktion " + a.art);
  }
}

/* ---------------------------------------------------------------- Deck */
test("Deck: 32 Karten, 4 Farben × 8 Werte, Summe 120 Augen", () => {
  const d = R.neuesDeck();
  assert.strictEqual(d.length, 32);
  assert.strictEqual(new Set(d.map((c) => c.id)).size, 32);
  assert.strictEqual(d.reduce((s, c) => s + R.kartenWert(c), 0), 120);
  for (const f of R.FARBEN) assert.strictEqual(d.filter((c) => c.farbe === f).length, 8);
  assert.strictEqual(R.kartenWert(k("kreuz", 14)), 11);
  assert.strictEqual(R.kartenWert(k("herz", 10)), 10);
  assert.strictEqual(R.kartenWert(k("pik", 13)), 4);
  assert.strictEqual(R.kartenWert(k("karo", 12)), 3);
  assert.strictEqual(R.kartenWert(k("kreuz", 11)), 2);
  assert.strictEqual(R.kartenWert(k("herz", 9)), 0);
});

test("Geben: 10 Karten je Spieler, 2 im Skat, alle 32 verschieden, Geber wechselt", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const st = R.neuesSpiel({ seed, namen: ["A", "B", "C"], bots: [false, true, true] });
    assert.strictEqual(st.phase, "reizen");
    assert.strictEqual(st.haende.length, 3);
    for (const h of st.haende) assert.strictEqual(h.length, 10);
    assert.strictEqual(st.skat.length, 2);
    const ids = alleIds(st);
    assert.strictEqual(new Set(ids).size, 32);
    assert.strictEqual(st.vorhand, (st.geber + 1) % 3);
    assert.strictEqual(st.mittelhand, (st.geber + 2) % 3);
    assert.strictEqual(st.hinterhand, st.geber);
    assert.strictEqual(st.reiz.zug, st.mittelhand);
  }
});

test("Sicht verrät keine fremden Hände und nicht den Skat", () => {
  const st = neuesTestSpiel({ seed: 7 });
  const s = R.sicht(st, 0);
  assert.strictEqual(s.sitz, 0);
  assert.strictEqual(s.hand.length, 10);
  assert.strictEqual(s.skat.length, 0);
  const json = JSON.stringify(s);
  assert(!json.includes(st.skat[0].id), "Skat darf nicht in der Sicht stehen");
  for (let i = 1; i < 3; i++) {
    for (const c of st.haende[i]) assert(!json.includes('"' + c.id + '"'), "fremde Karte " + c.id + " in Sicht");
    assert.strictEqual(s.spieler[i].handAnzahl, 10);
  }
  assert.strictEqual(st.haende.flat().length, 30);
});

/* ----------------------------------------------------------- Reizwerte */
test("Reizwerte: offizielle Folge, nur gültige Werte, nächster Wert", () => {
  const r = R.REIZWERTE;
  assert.deepStrictEqual(r.slice(0, 16), [18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50]);
  for (const w of [18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55, 59, 60, 264]) {
    assert(R.istReizwert(w), w + " muss Reizwert sein");
  }
  assert(!R.istReizwert(19) && !R.istReizwert(21) && !R.istReizwert(17) && !R.istReizwert(265));
  assert.strictEqual(R.naechsterReizwert(0), 18);
  assert.strictEqual(R.naechsterReizwert(18), 20);
  assert.strictEqual(R.naechsterReizwert(23), 24);
  assert.strictEqual(R.naechsterReizwert(264), 0);
  assert.strictEqual(r[r.length - 1], 264);
});

/* -------------------------------------------------------------- Reizen */
test("Reizen: Mittelhand gegen Vorhand, Vorhand hält gleiche Werte, Hinterhand gegen Verbliebenen", () => {
  const st = neuesTestSpiel({ seed: 3 });
  assert.strictEqual(st.reiz.anbieter, 1);
  assert.strictEqual(st.reiz.hoerer, 0);
  assert(R.bieten(st, 1, 18).ok);
  assert(R.halten(st, 0).ok);
  assert.strictEqual(st.reiz.zug, 1);
  assert(R.bieten(st, 1, 20).ok);
  assert(R.passen(st, 0).ok, "Vorhand passt");
  assert.strictEqual(st.reiz.teil, "RH");
  assert.strictEqual(st.reiz.anbieter, 2, "Hinterhand");
  assert.strictEqual(st.reiz.hoerer, 1, "Mittelhand verblieben");
  assert.strictEqual(st.reiz.zug, 2);
  assert(R.passen(st, 2).ok);
  assert.strictEqual(st.alleinspieler, 1);
  assert.strictEqual(st.reizwert, 20);
  assert.strictEqual(st.phase, "skatWahl");
});

test("Reizen: Vorhand passt sofort, Hinterhand reizt Mittelhand, dieser hält", () => {
  const st = neuesTestSpiel({ seed: 3 });
  assert(R.bieten(st, 1, 18).ok);
  assert(R.passen(st, 0).ok);
  assert.strictEqual(st.reiz.anbieter, 2);
  assert.strictEqual(st.reiz.hoerer, 1);
  assert(R.bieten(st, 2, 20).ok);
  assert(R.halten(st, 1).ok);
  assert.strictEqual(st.reiz.zug, 2);
  assert(R.bieten(st, 2, 22).ok);
  assert(R.passen(st, 1).ok);
  assert.strictEqual(st.alleinspieler, 2);
  assert.strictEqual(st.reizwert, 22);
});

test("Reizen: Mittelhand passt sofort, Hinterhand reizt Vorhand", () => {
  const st = neuesTestSpiel({ seed: 3 });
  assert(R.passen(st, 1).ok);
  assert.strictEqual(st.reiz.teil, "RH");
  assert.strictEqual(st.reiz.anbieter, 2);
  assert.strictEqual(st.reiz.hoerer, 0);
  assert.strictEqual(st.reiz.zug, 2);
  assert(R.bieten(st, 2, 18).ok);
  assert(R.halten(st, 0).ok);
  assert(R.passen(st, 2).ok);
  assert.strictEqual(st.alleinspieler, 0);
  assert.strictEqual(st.reizwert, 18);
});

test("Reizen: Mittelhand und Hinterhand passen, Vorhand darf für 18 spielen oder passen", () => {
  const st1 = neuesTestSpiel({ seed: 3 });
  assert(R.passen(st1, 1).ok);
  assert(R.passen(st1, 2).ok);
  assert.strictEqual(st1.phase, "vorhandWahl");
  assert.strictEqual(st1.zug, 0);
  assert(R.vorhandSpielen(st1, 0).ok);
  assert.strictEqual(st1.phase, "skatWahl");
  assert.strictEqual(st1.alleinspieler, 0);
  assert.strictEqual(st1.reizwert, 18);

  const st2 = neuesTestSpiel({ seed: 3, ramsch: false });
  assert(R.passen(st2, 1).ok);
  assert(R.passen(st2, 2).ok);
  assert(R.passen(st2, 0).ok);
  assert.strictEqual(st2.phase, "runde");
  assert.strictEqual(st2.eingepasst, true);
  assert(st2.ergebnis.eingepasst);
  assert.strictEqual(st2.gespielteRunden, 0);
  assert.deepStrictEqual(st2.ergebnis.abrechnung, [0, 0, 0]);
});

test("Reizen: unerlaubte Gebote und falscher Zug werden abgelehnt", () => {
  const st = neuesTestSpiel({ seed: 3 });
  assert(!R.bieten(st, 0, 18).ok, "Vorhand ist nicht Anbieter");
  assert(!R.halten(st, 0).ok, "Halten ohne Gebot");
  assert(!R.bieten(st, 1, 19).ok, "19 ist kein Reizwert");
  assert(!R.bieten(st, 1, 17).ok);
  assert(R.bieten(st, 1, 24).ok, "Werte dürfen übersprungen werden");
  assert.strictEqual(st.reiz.wert, 24);
  assert(!R.bieten(st, 1, 27).ok, "Anbieter ist nicht am Zug");
  assert(!R.halten(st, 1).ok);
  assert(!R.passen(st, 2).ok, "Hinterhand ist noch nicht dran");
  assert(R.passen(st, 0).ok);
});

test("Reizen: Vorhand kann nur den gleichen Wert halten, Hinterhand muss höher bieten", () => {
  const st = neuesTestSpiel({ seed: 5 });
  assert(R.bieten(st, 1, 18).ok);
  assert(R.halten(st, 0).ok);
  assert(!R.bieten(st, 1, 18).ok, "Mittelhand muss erhöhen");
  assert(R.bieten(st, 1, 20).ok);
  assert(R.passen(st, 0).ok);
  assert(!R.bieten(st, 2, 20).ok, "Hinterhand muss über 20 bieten");
  assert(R.bieten(st, 2, 22).ok);
  assert(R.halten(st, 1).ok, "Mittelhand hält 22");
});

/* -------------------------------------------------------------- Trumpf */
test("Spitzen: mit/ohne, Buben zuerst, Skat zählt mit", () => {
  const mit2 = [k("kreuz", 11), k("pik", 11), k("herz", 7)];
  assert.deepStrictEqual(R.spitzenBerechnen(mit2, "herz").anzahl, 2);
  assert.strictEqual(R.spitzenBerechnen(mit2, "herz").mit, true);
  const ohne2 = [k("herz", 11), k("karo", 11)];
  const s = R.spitzenBerechnen(ohne2, "herz");
  assert.strictEqual(s.mit, false);
  assert.strictEqual(s.anzahl, 2);
  assert.strictEqual(s.text, "ohne 2");
  /* Grand: höchstens 4 Spitzen */
  assert.strictEqual(R.spitzenBerechnen(R.neuesDeck().filter((c) => c.wert === 11), "grand").anzahl, 4);
  assert.strictEqual(R.spitzenBerechnen([], "grand").anzahl, 4);
  /* nach den Buben zählt die Trumpffarbe weiter */
  const mit6 = [k("kreuz", 11), k("pik", 11), k("herz", 11), k("karo", 11), k("pik", 14), k("pik", 10), k("pik", 9)];
  assert.strictEqual(R.spitzenBerechnen(mit6, "pik").anzahl, 6);
  assert.strictEqual(R.spitzenBerechnen(mit6, "pik").mit, true);
});

test("Trumpfreihenfolge: Kreuz-Bube > Pik-Bube > Herz-Bube > Karo-Bube > Trumpffarbe A,10,K,D,9,8,7", () => {
  const folge = [
    k("kreuz", 11), k("pik", 11), k("herz", 11), k("karo", 11),
    k("herz", 14), k("herz", 10), k("herz", 13), k("herz", 12),
    k("herz", 9), k("herz", 8), k("herz", 7)
  ];
  for (let i = 0; i + 1 < folge.length; i++) {
    assert(R.kartenRang(folge[i], "herz", "herz") > R.kartenRang(folge[i + 1], "herz", "herz"),
      R.kartenName(folge[i]) + " muss vor " + R.kartenName(folge[i + 1]) + " stehen");
  }
  for (const b of [k("kreuz", 11), k("pik", 11), k("herz", 11), k("karo", 11)]) {
    assert(R.istTrumpf(b, "herz", "herz"));
    assert(R.istTrumpf(b, "grand", null));
    assert(R.istTrumpf(b, "ramsch", null));
    assert(!R.istTrumpf(b, "null", null));
  }
  assert(!R.istTrumpf(k("herz", 14), "grand", null));
  assert(R.istTrumpf(k("karo", 7), "karo", "karo"));
  assert(!R.istTrumpf(k("karo", 7), "herz", "herz"));
  /* Null: A > K > D > B > 10 > 9 > 8 > 7 */
  const nullFolge = [14, 13, 12, 11, 10, 9, 8, 7].map((w) => k("kreuz", w));
  for (let i = 0; i + 1 < nullFolge.length; i++) {
    assert(R.kartenRang(nullFolge[i], "null", null) > R.kartenRang(nullFolge[i + 1], "null", null));
  }
});

/* ------------------------------------------------------- Stichregeln */
test("Stichgewinner: Trumpf sticht, höchster Trumpf gewinnt, Fehlfarbe bedient", () => {
  const stich1 = [
    { sitz: 0, karte: k("kreuz", 14) },
    { sitz: 1, karte: k("herz", 7) },
    { sitz: 2, karte: k("herz", 8) }
  ];
  assert.strictEqual(R.stichGewinner(stich1, "herz", "herz"), 2);
  const stich2 = [
    { sitz: 0, karte: k("kreuz", 14) },
    { sitz: 1, karte: k("kreuz", 11) },
    { sitz: 2, karte: k("herz", 14) }
  ];
  assert.strictEqual(R.stichGewinner(stich2, "herz", "herz"), 1, "Kreuz-Bube schlägt Herz-Ass");
  const stich3 = [
    { sitz: 0, karte: k("pik", 14) },
    { sitz: 1, karte: k("kreuz", 14) },
    { sitz: 2, karte: k("kreuz", 10) }
  ];
  assert.strictEqual(R.stichGewinner(stich3, "herz", "herz"), 0, "Fehlfarbe sticht nicht");
  const stich4 = [
    { sitz: 0, karte: k("pik", 14) },
    { sitz: 1, karte: k("pik", 10) },
    { sitz: 2, karte: k("pik", 7) }
  ];
  assert.strictEqual(R.stichGewinner(stich4, "herz", "herz"), 0);
  const stichNull = [
    { sitz: 0, karte: k("kreuz", 14) },
    { sitz: 1, karte: k("kreuz", 13) },
    { sitz: 2, karte: k("kreuz", 11) }
  ];
  assert.strictEqual(R.stichGewinner(stichNull, "null", null), 0);
  const stichNull2 = [
    { sitz: 0, karte: k("herz", 11) },
    { sitz: 1, karte: k("herz", 10) },
    { sitz: 2, karte: k("herz", 12) }
  ];
  assert.strictEqual(R.stichGewinner(stichNull2, "null", null), 2, "Null: Dame über Bube und 10");
});

test("Bedienpflicht und Trumpfpflicht", () => {
  function spielMit(hand0, stich, spielart, trumpf) {
    const st = neuesTestSpiel({ seed: 9 });
    st.phase = "spiel";
    st.zug = 1;
    st.alleinspieler = 0;
    st.spielart = spielart;
    st.trumpf = trumpf;
    st.stich = stich;
    st.haende[0] = [];
    st.haende[1] = hand0;
    st.haende[2] = [];
    return st;
  }
  const leadKreuzA = [{ sitz: 0, karte: k("kreuz", 14) }];
  /* Farbspiel Herz: Kreuz bedienen, nicht Trumpf spielen, obwohl Trumpf da ist */
  let st = spielMit([k("kreuz", 7), k("herz", 14), k("pik", 11), k("karo", 11)], leadKreuzA, "herz", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["kreuz-7"]);
  /* keine Kreuzfarbe mehr: Trumpfpflicht */
  st = spielMit([k("herz", 14), k("pik", 11), k("karo", 11), k("pik", 7)], leadKreuzA, "herz", "herz");
  const erlaubt = R.erlaubteKarten(st, 1);
  assert.strictEqual(erlaubt.length, 3);
  assert(erlaubt.includes("herz-14") && erlaubt.includes("pik-11") && erlaubt.includes("karo-11"));
  assert(!erlaubt.includes("pik-7"));
  /* Trumpf ausgespielt: Trumpfpflicht */
  const leadTrumpf = [{ sitz: 0, karte: k("kreuz", 11) }];
  st = spielMit([k("herz", 7), k("pik", 11), k("karo", 11), k("kreuz", 14)], leadTrumpf, "herz", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1).slice().sort(), ["herz-7", "karo-11", "pik-11"].sort());
  /* Trumpf ausgespielt, keine Trümpfe: jede Karte */
  st = spielMit([k("karo", 7), k("kreuz", 14), k("pik", 7)], leadTrumpf, "herz", "herz");
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 3);
  /* Null: keine Trumpfpflicht, nur Bedienpflicht */
  st = spielMit([k("herz", 7), k("pik", 11), k("pik", 7)], leadKreuzA, "null", null);
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 3);
  st = spielMit([k("pik", 11), k("kreuz", 7)], leadKreuzA, "null", null);
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["kreuz-7"]);
  /* Ramsch: Buben sind Trumpf */
  st = spielMit([k("herz", 7), k("pik", 11), k("pik", 7)], leadKreuzA, "ramsch", null);
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["pik-11"]);
  /* unerlaubte Karte wird abgelehnt */
  st = spielMit([k("kreuz", 7), k("herz", 14)], leadKreuzA, "herz", "herz");
  const res = R.karteSpielen(st, 1, "herz-14");
  assert(!res.ok && /Bedien|Trumpf/.test(res.fehler));
});

test("Stich spielen: Karten verlassen die Hand, Punkte und Stiche werden gebucht", () => {
  const st = neuesTestSpiel({ seed: 11 });
  st.phase = "spiel"; st.spielart = "herz"; st.trumpf = "herz";
  st.alleinspieler = 0; st.zug = 0; st.stich = []; st.stichNr = 1; st.stiche = [0, 0, 0]; st.punkte = [0, 0, 0];
  st.haende = [[k("pik", 14), k("pik", 7)], [k("pik", 10), k("herz", 7)], [k("pik", 13), k("pik", 8)]];
  assert(R.karteSpielen(st, 0, "pik-14").ok);
  assert.strictEqual(st.zug, 1);
  assert(R.karteSpielen(st, 1, "pik-10").ok);
  assert.strictEqual(st.haende[1].length, 1);
  assert(R.karteSpielen(st, 2, "pik-13").ok);
  assert.strictEqual(st.stich.length, 0);
  assert.strictEqual(st.stiche[0], 1);
  assert.strictEqual(st.punkte[0], 11 + 10 + 4);
  assert.strictEqual(st.zug, 0);
  assert.strictEqual(st.letzterStich.gewinner, 0);
});

/* ---------------------------------------------------------- Abrechnung */
test("Abrechnung Farbspiel: gewonnen +Spielwert, verloren −2×Spielwert", () => {
  /* Herz, 2 Spitzen, Spielwert 30, Reizwert 30, 61+ Punkte */
  let st = abrechnungsStelle({
    spielart: "herz", reizwert: 30, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [50, 50, 8],
    karten: [k("herz", 14), k("karo", 7), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.spielwert, 30);
  assert.strictEqual(st.ergebnis.spitzenText, "mit 2");
  assert.strictEqual(st.ergebnis.declarerPunkte, 50 + 11 + 0);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [30, 0, 0]);
  assert.strictEqual(st.spieler[0].gesamt, 30);

  /* Verloren: 59 Punkte */
  st = abrechnungsStelle({
    spielart: "herz", reizwert: 30, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [48, 50, 10],
    karten: [k("herz", 14), k("karo", 7), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.spielwert, 30);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-60, 0, 0]);
});

test("Abrechnung: Hand, Schneider, Schwarz, Ouvert und Spitzen", () => {
  /* Hand: +1 Stufe -> 10 × (2 + 2) = 40 */
  let st = abrechnungsStelle({
    spielart: "herz", hand: true, reizwert: 30, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [70, 30, 8],
    karten: [k("herz", 14), k("karo", 7), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.spielwert, 40);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [40, 0, 0]);

  /* Schneider erreicht (91+): +1 Stufe -> 10 × (2 + 2) = 40 */
  st = abrechnungsStelle({
    spielart: "herz", reizwert: 30, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [80, 15, 10], skat: [k("karo", 7), k("karo", 8)],
    karten: [k("herz", 14), k("karo", 9), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.declarerPunkte, 91);
  assert.strictEqual(st.ergebnis.schneiderErreicht, true);
  assert.strictEqual(st.ergebnis.spielwert, 40);
  assert.strictEqual(st.ergebnis.gewonnen, true);

  /* Schneider angesagt, nicht erreicht -> verloren, Wert mit Angabe */
  st = abrechnungsStelle({
    spielart: "herz", hand: true, schneiderAngesagt: true, reizwert: 40,
    spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [60, 40, 0], skat: [k("karo", 7), k("karo", 8)],
    karten: [k("herz", 14), k("karo", 9), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.declarerPunkte, 71);
  assert.strictEqual(st.ergebnis.schneiderErreicht, false);
  assert.strictEqual(st.ergebnis.spielwert, 60, "10 × (2 Spitzen + Spiel + Hand + Schneider + angesagt)");
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.abrechnung[0], -120);

  /* Schwarz erreicht (alle 10 Stiche): Schneider + Schwarz je +1 Stufe -> 10 × (2 + 3) = 50 */
  st = abrechnungsStelle({
    spielart: "herz", reizwert: 30, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    stiche: [9, 0, 0], punkte: [100, 0, 0], skat: [k("karo", 7), k("karo", 8)],
    karten: [k("herz", 14), k("karo", 9), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.schwarzErreicht, true);
  assert.strictEqual(st.ergebnis.spielwert, 50);
  assert.strictEqual(st.ergebnis.gewonnen, true);

  /* Ouvert: Hand + Schwarz angesagt + Ouvert = 7 Stufen -> 10 × (1 + 7) = 80 */
  st = abrechnungsStelle({
    spielart: "herz", hand: true, schneiderAngesagt: true, schwarzAngesagt: true, ouvert: true,
    reizwert: 80, spitzen: { anzahl: 1, mit: true, text: "mit 1" },
    stiche: [9, 0, 0], punkte: [100, 0, 0], skat: [k("karo", 7), k("karo", 8)],
    karten: [k("herz", 14), k("karo", 9), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.schwarzErreicht, true);
  assert.strictEqual(st.ergebnis.spielwert, 80);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.abrechnung[0], 80);

  /* Ouvert verloren, wenn ein Stich an die Gegner geht */
  st = abrechnungsStelle({
    spielart: "herz", hand: true, schneiderAngesagt: true, schwarzAngesagt: true, ouvert: true,
    reizwert: 80, spitzen: { anzahl: 1, mit: true, text: "mit 1" },
    stiche: [8, 1, 0], punkte: [95, 15, 0], skat: [k("karo", 7), k("karo", 8)],
    karten: [k("herz", 7), k("herz", 14), k("pik", 7)], leader: 1
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.schwarzErreicht, false);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.abrechnung[0], -160);
});

test("Abrechnung: überreizt ergibt kleinstes Vielfaches des Grundwerts, doppelt minus", () => {
  /* Herz, 2 Spitzen, kein Schneider, geboten 33 -> Spielwert 30 < 33, Verlustwert 40 -> -80 */
  const st = abrechnungsStelle({
    spielart: "herz", reizwert: 33, spitzen: { anzahl: 2, mit: true, text: "mit 2" },
    punkte: [50, 50, 8],
    karten: [k("herz", 14), k("karo", 7), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.ueberreizt, true);
  assert.strictEqual(st.ergebnis.spielwert, 30);
  assert.strictEqual(st.ergebnis.abgerechneterWert, 40);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.abrechnung[0], -80);

  /* Karo, 1 Spitze, geboten 20 -> Verlustwert 27 -> -54 */
  const st2 = abrechnungsStelle({
    spielart: "karo", reizwert: 20, spitzen: { anzahl: 1, mit: true, text: "mit 1" },
    punkte: [50, 50, 8],
    karten: [k("karo", 14), k("herz", 7), k("pik", 7)]
  });
  letztenStichSpielen(st2);
  assert.strictEqual(st2.ergebnis.abgerechneterWert, 27);
  assert.strictEqual(st2.ergebnis.abrechnung[0], -54);
});

test("Null: feste Werte 23/35/46/59, gewonnen nur ohne Stich", () => {
  /* Null gewonnen */
  let st = abrechnungsStelle({
    spielart: "null", reizwert: 23, skat: [k("karo", 14), k("karo", 10)],
    punkte: [0, 60, 30], stiche: [0, 5, 5],
    karten: [k("herz", 7), k("herz", 14), k("pik", 14)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.spielwert, 23);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [23, 0, 0]);

  /* Null verloren: ein Stich */
  st = abrechnungsStelle({
    spielart: "null", reizwert: 23, skat: [k("karo", 14), k("karo", 10)],
    punkte: [0, 60, 30], stiche: [1, 5, 4],
    karten: [k("herz", 14), k("herz", 7), k("pik", 7)]
  });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.abrechnung[0], -46);

  /* Null Hand 35, Null ouvert 46, Null ouvert Hand 59 */
  for (const [hand, ouvert, erwartet] of [[true, false, 35], [false, true, 46], [true, true, 59]]) {
    st = abrechnungsStelle({
      spielart: "null", hand, ouvert, reizwert: erwartet, skat: [k("karo", 14), k("karo", 10)],
      punkte: [0, 60, 30], stiche: [0, 10, 0],
      karten: [k("herz", 7), k("karo", 8), k("pik", 8)], leader: 1
    });
    letztenStichSpielen(st);
    /* Stich 10 geht an Seat 1: Declarer 0 hat keinen Stich -> gewinnt */
    assert.strictEqual(st.ergebnis.spielwert, erwartet, "Nullwert " + erwartet);
    assert.strictEqual(st.ergebnis.gewonnen, true);
    assert.strictEqual(st.ergebnis.abrechnung[0], erwartet);
  }
});

test("Ansage: Optionen und Null unter Reizwert werden geprüft", () => {
  const st = neuesTestSpiel({ seed: 21 });
  st.alleinspieler = 0; st.reizwert = 24; st.phase = "ansage"; st.zug = 0; st.hand = false;
  st.haende[0] = [k("kreuz", 14), k("pik", 14), k("herz", 14)];
  st.skat = [k("karo", 7), k("karo", 8)];
  assert(!R.ansagen(st, 0, { spielart: "null" }).ok, "Null 23 unter Reizwert 24");
  assert(!R.ansagen(st, 0, { spielart: "grand", schneider: true }).ok, "Schneider nur als Hand");
  assert(R.ansagen(st, 0, { spielart: "grand" }).ok);
  assert.strictEqual(st.spielart, "grand");
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.zug, st.vorhand, "Vorhand spielt aus");
  /* Hand-Spiel: Schneider/Schwarz/Ouvert erlaubt */
  const st2 = neuesTestSpiel({ seed: 22 });
  st2.alleinspieler = 0; st2.reizwert = 18; st2.phase = "ansage"; st2.zug = 0; st2.hand = true;
  st2.haende[0] = [k("kreuz", 11), k("pik", 11), k("herz", 11), k("karo", 11), k("herz", 14), k("herz", 10), k("herz", 13), k("herz", 12), k("herz", 9), k("herz", 8)];
  st2.skat = [k("karo", 7), k("karo", 8)];
  const r2 = R.ansagen(st2, 0, { spielart: "herz", schneider: true });
  assert(r2.ok, JSON.stringify(r2));
  assert.strictEqual(st2.schneiderAngesagt, true);
  assert.strictEqual(st2.schwarzAngesagt, false);
  assert.strictEqual(st2.spielwert, 10 * (10 + 1 + 1 + 1 + 1), "10 Spitzen, Spiel, Hand, Schneider, angesagt = 140");
  const st3 = neuesTestSpiel({ seed: 23 });
  st3.alleinspieler = 0; st3.reizwert = 18; st3.phase = "ansage"; st3.zug = 0; st3.hand = true;
  st3.haende[0] = st2.haende[0].slice(); st3.skat = st2.skat.slice();
  assert(R.ansagen(st3, 0, { spielart: "grand", ouvert: true }).ok);
  assert.strictEqual(st3.ouvert, true);
  assert.strictEqual(st3.schneiderAngesagt, true);
  assert.strictEqual(st3.schwarzAngesagt, true);
});

test("Skat aufnehmen, Drücken und Ansagefolge", () => {
  const st = neuesTestSpiel({ seed: 31 });
  st.alleinspieler = 1; st.reizwert = 18; st.phase = "skatWahl"; st.zug = 1;
  const vorher = st.haende[1].map((c) => c.id);
  assert(R.skatAufnehmen(st, 1).ok);
  assert.strictEqual(st.haende[1].length, 12);
  assert.strictEqual(st.phase, "druecken");
  assert(!R.druecken(st, 1, [st.haende[1][0].id]).ok, "genau zwei Karten");
  assert(!R.druecken(st, 0, [st.haende[1][0].id, st.haende[1][1].id]).ok, "falscher Spieler");
  const a = st.haende[1][0].id, b = st.haende[1][11].id;
  assert(R.druecken(st, 1, [a, b]).ok);
  assert.strictEqual(st.haende[1].length, 10);
  assert.strictEqual(st.phase, "ansage");
  assert.strictEqual(st.skat.length, 2);
  assert(R.ansagen(st, 1, { spielart: "karo" }).ok || R.ansagen(st, 1, { spielart: "herz" }).ok || R.ansagen(st, 1, { spielart: "pik" }).ok || R.ansagen(st, 1, { spielart: "kreuz" }).ok || R.ansagen(st, 1, { spielart: "grand" }).ok);
  /* Hand: Skat bleibt unberührt */
  const st2 = neuesTestSpiel({ seed: 32 });
  st2.alleinspieler = 0; st2.reizwert = 18; st2.phase = "skatWahl"; st2.zug = 0;
  const skatVorher = st2.skat.map((c) => c.id);
  assert(R.handSpielen(st2, 0).ok);
  assert.strictEqual(st2.phase, "ansage");
  assert.strictEqual(st2.hand, true);
  assert.strictEqual(st2.haende[0].length, 10);
  assert.deepStrictEqual(st2.skat.map((c) => c.id), skatVorher);
});

/* ---------------------------------------------------------------- Ramsch */
test("Ramsch: nur bei Hausregel, Buben Trumpf, Skat an letzten Stich, Verlierer mit meisten Augen", () => {
  const st = neuesTestSpiel({ seed: 41, ramsch: true });
  assert(R.passen(st, 1).ok);
  assert(R.passen(st, 2).ok);
  assert.strictEqual(st.phase, "vorhandWahl");
  assert(R.passen(st, 0).ok);
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.spielart, "ramsch");
  assert.strictEqual(st.alleinspieler, null);
  assert.strictEqual(st.zug, st.vorhand);
  /* Bube ist Trumpf, Fehlfarbe A > 10 > K > D > 9 > 8 > 7 */
  assert(R.istTrumpf(k("herz", 11), "ramsch", null));
  assert(!R.istTrumpf(k("herz", 14), "ramsch", null));
  assert(R.kartenRang(k("herz", 11), "ramsch", null) > R.kartenRang(k("herz", 14), "ramsch", null));
  /* Abrechnung: 1 Stich übrig, Seat 0 gewinnt letzten Stich (Pik-Ass), Skat 20 Augen */
  st.phase = "spiel"; st.spielart = "ramsch"; st.trumpf = null; st.alleinspieler = null;
  st.stichNr = 10; st.stich = []; st.letzterStich = null; st.gespielt = [];
  st.stiche = [3, 4, 3];
  st.punkte = [40, 50, 20];
  st.skat = [k("karo", 14), k("karo", 10)]; /* 21 Augen */
  st.zug = 0;
  st.haende = [[k("pik", 14)], [k("pik", 7)], [k("pik", 8)]];
  letztenStichSpielen(st);
  /* Seat 0: 40 + 11 + 21 = 72, Seat 1: 50, Seat 2: 20 -> Seat 0 verliert, -72 */
  assert.strictEqual(st.ergebnis.ramsch, true);
  assert.strictEqual(st.ergebnis.punkte[0], 40 + 11 + 21);
  assert.deepStrictEqual(st.ergebnis.ramschVerlierer, [0]);
  assert.strictEqual(st.ergebnis.abrechnung[0], -(40 + 11 + 21));
  assert.strictEqual(st.ergebnis.abrechnung[1], 0);
  /* Gleichstand: beide Betroffenen schreiben */
  const st2 = neuesTestSpiel({ seed: 42, ramsch: true });
  st2.phase = "spiel"; st2.spielart = "ramsch"; st2.trumpf = null; st2.alleinspieler = null;
  st2.stichNr = 10; st2.stich = []; st2.letzterStich = null; st2.gespielt = [];
  st2.stiche = [4, 3, 3]; st2.punkte = [40, 51, 10];
  st2.skat = [k("karo", 7), k("karo", 8)]; st2.zug = 0;
  st2.haende = [[k("pik", 14)], [k("pik", 7)], [k("pik", 8)]];
  letztenStichSpielen(st2);
  assert.strictEqual(st2.ergebnis.punkte[0], 51);
  assert.deepStrictEqual(st2.ergebnis.ramschVerlierer, [0, 1]);
  assert.strictEqual(st2.ergebnis.abrechnung[0], -51);
  assert.strictEqual(st2.ergebnis.abrechnung[1], -51);
});

/* ------------------------------------------------------ Partie mit Bots */
function botPartie(stufe, ramsch, runden, seed) {
  const st = R.neuesSpiel({
    seed, namen: ["Mensch", R.BOT_NAMEN[0], R.BOT_NAMEN[1]],
    bots: [false, true, true], stufen: [stufe, stufe, stufe],
    ramsch: !!ramsch, runden: runden || 6
  });
  let schritte = 0, deals = 0, reizAktionen = 0, kartenAktionen = 0;
  const spielarten = new Set();
  const ergebnisse = [];
  while (schritte < 40000) {
    schritte++;
    if (st.phase === "reizen" || st.phase === "vorhandWahl" || st.phase === "skatWahl" ||
        st.phase === "druecken" || st.phase === "ansage" || st.phase === "spiel") {
      const sicht = R.sicht(st, st.zug);
      const a = B.aktion(sicht);
      assert(a, "Bot muss in Phase " + st.phase + " eine Aktion liefern (Zug " + st.zug + ")");
      if (a.art === "bieten" || a.art === "halten" || a.art === "passen" || a.art === "vorhandSpielen") reizAktionen++;
      if (a.art === "karte") kartenAktionen++;
      const res = wendeAn(st, a);
      assert(res.ok, "Aktion " + JSON.stringify(a) + " abgelehnt: " + JSON.stringify(res));
      if (st.phase === "spiel" && st.angesagt) spielarten.add(st.angesagt.spielart);
      continue;
    }
    if (st.phase === "runde" || st.phase === "ende") {
      const e = st.ergebnis;
      assert(e, "Ergebnis fehlt");
      deals++;
      if (!e.eingepasst) {
        ergebnisse.push(e);
        /* Punkteerhaltung: alle Stichpunkte + Skat = 120 Augen */
        const summe = st.punkte[0] + st.punkte[1] + st.punkte[2] +
          st.skat.reduce((s2, c) => s2 + R.kartenWert(c), 0);
        assert.strictEqual(summe, 120, "Augen müssen zusammen 120 ergeben: " + summe);
        assert.strictEqual(st.stiche[0] + st.stiche[1] + st.stiche[2], 10, "zehn Stiche");
        assert.strictEqual(alleIds(st).length, 2, "Skat bleibt übrig");
        assert.strictEqual(new Set(alleIds(st)).size, 2);
        if (e.ramsch) {
          assert.strictEqual(e.spielwert, 0);
          assert(e.abrechnung.some((x) => x < 0), "Ramschverlierer schreibt Minuspunkte");
        } else {
          assert.strictEqual(e.reizwert >= 18, true);
          if (e.spielart !== "null") {
            assert(e.spielwert >= e.reizwert || e.ueberreizt, "Spielwert oder überreizt");
          }
          const erwartet = e.gewonnen ? e.abgerechneterWert : -2 * e.abgerechneterWert;
          assert.strictEqual(e.abrechnung[e.alleinspieler], erwartet);
          assert.strictEqual(e.abrechnung.filter((x, i) => i !== e.alleinspieler).every((x) => x === 0), true);
        }
      }
      if (st.phase === "ende") break;
      assert.strictEqual(st.phase, "runde");
      assert(R.naechsteRunde(st).ok);
      continue;
    }
    throw new Error("Unbekannte Phase " + st.phase);
  }
  assert.strictEqual(st.phase, "ende", "Partie muss enden");
  assert.strictEqual(st.gespielteRunden, runden || 6);
  assert(ergebnisse.length >= (runden || 6), "genug gewertete Spiele");
  assert(reizAktionen > 0 && kartenAktionen > 0);
  for (let i = 0; i < 3; i++) {
    assert.strictEqual(st.spieler[i].gesamt, st.ergebnis.gesamt[i]);
  }
  return { st, spielarten: [...spielarten], ergebnisse, deals, schritte };
}

for (const stufe of ["leicht", "mittel", "schwer"]) {
  test("Vollständige Partie gegen zwei Bots (" + stufe + "), 6 Runden, Regeln und Abrechnung", () => {
    const r = botPartie(stufe, false, 6, stufe === "leicht" ? 100 : stufe === "mittel" ? 200 : 300);
    assert(r.spielarten.length >= 1, "Bots müssen eine Spielart wählen");
    assert(r.ergebnisse.some((e) => !e.ramsch));
  });
}

test("Vollständige Partie mit Ramsch-Hausregel (schwer), 6 Runden", () => {
  const r = botPartie("schwer", true, 6, 777);
  assert(r.spielarten.length >= 1);
});

test("Bots reizen nicht zufällig: gleiche Hand und Stufe ergeben gleiche Entscheidung", () => {
  const st = neuesTestSpiel({ seed: 55 });
  const s1 = R.sicht(st, 1);
  const l1 = B.reizLimit(s1);
  const l2 = B.reizLimit(s1);
  assert.strictEqual(l1, l2);
  /* Bots mit 18+ auf der Hand bieten mindestens 18, sonst passen sie */
  assert(l1 === 0 || l1 >= 18);
});

test("Bots spielen taktisch: gewinnen einen Stich mit Punkten, wenn es geht", () => {
  const st = neuesTestSpiel({ seed: 66 });
  st.phase = "spiel"; st.spielart = "herz"; st.trumpf = "herz";
  st.alleinspieler = 0; st.zug = 1; st.zug = 1; st.stich = [{ sitz: 0, karte: k("herz", 10) }];
  st.stichNr = 1; st.stiche = [0, 0, 0]; st.punkte = [0, 0, 0]; st.gespielt = [];
  st.haende = [[], [k("herz", 14), k("herz", 7), k("karo", 10)], [k("herz", 8), k("herz", 9)]];
  /* Seat 1 ist Verteidiger, Alleinspieler (Seat 0) hat 10 Punkte im Stich.
     Seat 1 kann mit Herz-Ass gewinnen und soll das tun (Stufe mittel/schwer). */
  st.spieler[1].stufe = "mittel";
  const sicht = R.sicht(st, 1);
  assert.strictEqual(B.karteWaehlen(sicht), "herz-14");
  /* Auch leicht gewinnt den punktreichen Stich, aber mit der billigsten Gewinnerkarte */
  st.spieler[1].stufe = "leicht";
  const sichtL = R.sicht(st, 1);
  assert.strictEqual(B.karteWaehlen(sichtL), "herz-14");
});

test("Taktik: Verteidiger übernimmt den Partner nicht, wenn der Stich sicher ist", () => {
  const st = neuesTestSpiel({ seed: 67 });
  st.phase = "spiel"; st.spielart = "herz"; st.trumpf = "herz";
  st.alleinspieler = 0;
  st.zug = 2; st.stich = [{ sitz: 1, karte: k("herz", 14) }, { sitz: 0, karte: k("herz", 7) }];
  st.stichNr = 1; st.stiche = [0, 0, 0]; st.punkte = [0, 0, 0]; st.gespielt = [];
  st.haende = [[], [], [k("herz", 10), k("karo", 9), k("herz", 8)]];
  st.spieler[2].stufe = "schwer";
  const sicht = R.sicht(st, 2);
  /* Partner (Seat 1) gewinnt mit Ass; Seat 2 wirft die 10 (Punkte) ab, ohne zu übernehmen */
  const wahl = B.karteWaehlen(sicht);
  assert.strictEqual(wahl, "herz-10");
});

test("Taktik: Null-Alleinspieler vermeidet den Stich, wenn er abwerfen kann", () => {
  const st = neuesTestSpiel({ seed: 68 });
  st.phase = "spiel"; st.spielart = "null"; st.trumpf = null;
  st.alleinspieler = 0; st.zug = 0; st.stich = []; st.stichNr = 1; st.punkte = [0, 0, 0]; st.stiche = [0, 0, 0];
  st.haende = [[k("herz", 14), k("herz", 7), k("herz", 8)], [k("herz", 13)], [k("herz", 12)]];
  st.spieler[0].stufe = "mittel";
  const sicht = R.sicht(st, 0);
  assert.strictEqual(B.karteWaehlen(sicht), "herz-7", "Null: niedrige Karte anspielen");
});

console.log("\nBestanden: " + tests + " Prüfungen.");
