/* Doppelkopf – automatisierte Regel-, Bot- und Abrechnungsprüfungen (Node).
   Aufruf: node pruefen.js */
const assert = require("assert");
const R = require("./regeln.js");
const B = require("./bot.js");

let tests = 0;
function test(name, fn) {
  try { fn(); tests++; console.log("  ok  " + name); }
  catch (e) { console.error("FEHLER: " + name); throw e; }
}
function k(farbe, wert, nr) { return { id: farbe + "-" + wert + "-" + (nr || 1), farbe, wert, nr: nr || 1 }; }
function neuesTestSpiel(opts) {
  return R.neuesSpiel(Object.assign({
    seed: 42, namen: ["Anna", "Ben", "Carl", "Dora"],
    bots: [false, true, true, true], stufen: "mittel", runden: 12
  }, opts || {}));
}
function setzeVerteilt(st, vorgaben) {
  const used = new Set(vorgaben.flat().map((c) => c.id));
  const rest = R.neuesDeck().filter((c) => !used.has(c.id)).map((c) => R.kopiereKarte(c));
  st.haende = [0, 1, 2, 3].map((s) => {
    const h = (vorgaben[s] || []).map((c) => R.kopiereKarte(c));
    while (h.length < 12) h.push(rest.shift());
    return h;
  });
  st.startHaende = st.haende.map((h) => R.kopiereKarten(h));
}
function alleIds(st) { return st.haende.flat().map((c) => c.id); }

/* Ein Endspiel mit genau dem letzten Stich. letzteKarten ist eine Liste
   {sitz, karte} in Spielreihenfolge (beginnend beim Ausspieler). endPunkte und
   endStiche sind die Werte NACH dem letzten Stich. */
function stelleEndspiel(o) {
  const st = neuesTestSpiel({ seed: o.seed || 1, runden: o.runden || 12 });
  st.phase = "spiel";
  st.spielart = o.spielart || "normalspiel";
  st.trumpf = o.trumpf || null;
  st.soloist = o.soloist === undefined ? null : o.soloist;
  st.teams = (o.teams || [1, 1, 0, 0]).slice();
  st.hochzeiter = o.hochzeiter === undefined ? null : o.hochzeiter;
  st.rePartner = o.rePartner === undefined ? null : o.rePartner;
  st.klaerung = o.klaerung === undefined ? null : o.klaerung;
  st.ansagen = (o.ansagen || []).map((a) => ({ sitz: a.sitz, partei: a.partei || a.art, art: a.art }));
  st.absagen = (o.absagen || []).map((a) => ({ sitz: a.sitz, partei: a.partei, art: a.art }));
  st.sonderEreignisse = (o.sonderEreignisse || []).slice();
  st.offenRe = [];
  st.meldungen = [];
  st.stichNr = 12;
  st.stich = []; st.letzterStich = null; st.gespielt = [];
  const karten = o.letzteKarten;
  st.zug = karten[0].sitz;
  const arr = karten.map((x) => ({ sitz: x.sitz, karte: x.karte }));
  const gewinner = R.stichGewinner(arr, st.spielart, st.trumpf);
  const P = karten.reduce((a, x) => a + R.kartenWert(x.karte), 0);
  st.punkte = (o.endPunkte || [0, 0, 0, 0]).slice();
  st.punkte[gewinner] -= P;
  assert(st.punkte.every((x) => x >= 0), "Testaufbau: Punkte dürfen nicht negativ sein");
  st.stiche = (o.endStiche || [3, 3, 3, 3]).slice();
  st.stiche[gewinner] -= 1;
  assert(st.stiche.every((x) => x >= 0), "Testaufbau: Stiche dürfen nicht negativ sein");
  st.haende = [[], [], [], []];
  st.startHaende = [[], [], [], []];
  for (const x of karten) {
    st.haende[x.sitz] = [x.karte];
    st.startHaende[x.sitz].push(x.karte);
  }
  st.ergebnis = null;
  st.gespielteRunden = o.gespielteRunden || 0;
  st.runde = o.runde || 1;
  st.rundenZiel = o.rundenZiel || 12;
  for (let s = 0; s < 4; s++) st.spieler[s].gesamt = o.startGesamt ? o.startGesamt[s] : 0;
  for (const x of karten) {
    const r = R.karteSpielen(st, x.sitz, x.karte.id);
    assert(r.ok, "Testaufbau: Zug muss erlaubt sein: " + JSON.stringify(r));
  }
  return st;
}
/* Einfacher letzter Stich: die Dulle gewinnt, drei Neunen liegen dabei
   (10 Augen). Der Stich beginnt beim Sieger. */
function dulleStich(sieger) {
  const plaetze = [sieger, (sieger + 1) % 4, (sieger + 2) % 4, (sieger + 3) % 4];
  return [
    { sitz: plaetze[0], karte: k("herz", 10, 1) },
    { sitz: plaetze[1], karte: k("kreuz", 9, 1) },
    { sitz: plaetze[2], karte: k("pik", 9, 1) },
    { sitz: plaetze[3], karte: k("herz", 9, 1) }
  ];
}
function ohneSonder(o) { return Object.assign({ sonderEreignisse: [] }, o); }

/* ------------------------------------------------------------------ Deck */
test("Deck: 48 Karten, jede Karte zweimal, 240 Augen", () => {
  const d = R.neuesDeck();
  assert.strictEqual(d.length, 48);
  assert.strictEqual(new Set(d.map((c) => c.id)).size, 48);
  assert.strictEqual(d.reduce((s, c) => s + R.kartenWert(c), 0), 240);
  for (const f of R.FARBEN) {
    assert.strictEqual(d.filter((c) => c.farbe === f).length, 12);
    for (const w of R.WERTE) assert.strictEqual(d.filter((c) => c.farbe === f && c.wert === w).length, 2);
  }
  assert.strictEqual(R.kartenWert(k("kreuz", 14)), 11);
  assert.strictEqual(R.kartenWert(k("pik", 10)), 10);
  assert.strictEqual(R.kartenWert(k("herz", 13)), 4);
  assert.strictEqual(R.kartenWert(k("karo", 12)), 3);
  assert.strictEqual(R.kartenWert(k("kreuz", 11)), 2);
  assert.strictEqual(R.kartenWert(k("herz", 9)), 0);
});

test("Geben: 12 Karten je Spieler, alle 48 verschieden, Vorhand und Geber, Seed deterministisch", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const st = R.neuesSpiel({ seed, namen: ["A", "B", "C", "D"], bots: [false, true, true, true] });
    assert.strictEqual(st.phase, "vorbehalt");
    for (const h of st.haende) assert.strictEqual(h.length, 12);
    assert.strictEqual(new Set(alleIds(st)).size, 48);
    assert.strictEqual(st.vorhand, (st.geber + 1) % 4);
    assert.strictEqual(st.zug, st.vorhand);
    assert.strictEqual(st.runde, 1);
    assert.strictEqual(st.rundenZiel, 12);
    assert.strictEqual(st.gespielteRunden, 0);
    assert.strictEqual(st.spielart, null);
  }
  const a = R.neuesSpiel({ seed: 123 });
  const b = R.neuesSpiel({ seed: 123 });
  const c = R.neuesSpiel({ seed: 124 });
  assert.deepStrictEqual(a.haende, b.haende);
  assert.notDeepStrictEqual(a.haende, c.haende);
  assert.strictEqual(R.neuesSpiel({ seed: 1, runden: 6 }).rundenZiel, 6);
  assert.strictEqual(R.neuesSpiel({ seed: 1, runden: 24 }).rundenZiel, 24);
});

/* ---------------------------------------------------------------- Trumpf */
test("Normalspiel: 26 Trümpfe, Dulle > Damen > Buben > Karo, Fehlfarben A>10>K>9", () => {
  const folge = [
    k("herz", 10, 1),
    k("kreuz", 12, 1), k("pik", 12, 1), k("herz", 12, 1), k("karo", 12, 1),
    k("kreuz", 11, 1), k("pik", 11, 1), k("herz", 11, 1), k("karo", 11, 1),
    k("karo", 14, 1), k("karo", 10, 1), k("karo", 13, 1), k("karo", 9, 1)
  ];
  for (const c of folge) assert(R.istTrumpf(c, "normalspiel", null), R.kartenName(c) + " muss Trumpf sein");
  for (let i = 0; i + 1 < folge.length; i++) {
    assert(R.kartenRang(folge[i], "normalspiel", null) > R.kartenRang(folge[i + 1], "normalspiel", null),
      R.kartenName(folge[i]) + " muss vor " + R.kartenName(folge[i + 1]) + " stehen");
  }
  const deck = R.neuesDeck();
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "normalspiel", null)).length, 26);
  for (const f of ["kreuz", "pik", "herz"]) {
    for (const w of [14, 10, 13, 9]) {
      if (w === 10 && f === "herz") continue;
      assert(!R.istTrumpf(k(f, w, 1), "normalspiel", null), f + w + " ist Fehlfarbe");
    }
  }
  const fehl = [k("kreuz", 14, 1), k("kreuz", 10, 1), k("kreuz", 13, 1), k("kreuz", 9, 1)];
  for (let i = 0; i + 1 < fehl.length; i++) {
    assert(R.kartenRang(fehl[i], "normalspiel", null) > R.kartenRang(fehl[i + 1], "normalspiel", null));
  }
  assert(R.kartenRang(k("karo", 9, 1), "normalspiel", null) > R.kartenRang(k("kreuz", 14, 1), "normalspiel", null),
    "selbst die Karo-Neun (Trumpf) schlägt ein Kreuz-Ass");
  assert(R.kartenRang(k("herz", 10, 1), "normalspiel", null) > R.kartenRang(k("kreuz", 12, 1), "normalspiel", null));
  assert.strictEqual(R.kartenRang(k("herz", 10, 1), "normalspiel", null), R.kartenRang(k("herz", 10, 2), "normalspiel", null),
    "beide Dullen sind gleich stark; die zuerst gespielte gewinnt");
});

test("Soli: Damensolo, Bubensolo, Fleischlos, Farbsolo, Trumpfsolo", () => {
  /* Damensolo: nur die acht Damen sind Trumpf; Fehlfarben A 10 K B 9 */
  const deck = R.neuesDeck();
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "damensolo", null)).length, 8);
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "bubensolo", null)).length, 8);
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "fleischlos", null)).length, 0);
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "farbsolo", "herz")).length, 24, "Dullen, Damen, Buben und Herz A/K/9");
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "farbsolo", "kreuz")).length, 26);
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "farbsolo", "karo")).length, 26, "Karosolo ist das Trumpfsolo");
  assert.strictEqual(deck.filter((c) => R.istTrumpf(c, "trumpfsolo", null)).length, 26);
  /* Damensolo: Damen > alles; in der Fehlfarbe Dame zwischen König und Bube */
  assert(R.kartenRang(k("karo", 12, 1), "damensolo", null) > R.kartenRang(k("kreuz", 14, 1), "damensolo", null));
  assert(!R.istTrumpf(k("herz", 10, 1), "damensolo", null), "Dulle ist im Damensolo keine Trumpf");
  assert(R.kartenRang(k("herz", 10, 1), "damensolo", null) > R.kartenRang(k("herz", 13, 1), "damensolo", null));
  assert(R.kartenRang(k("herz", 13, 1), "damensolo", null) > R.kartenRang(k("herz", 11, 1), "damensolo", null),
    "Damensolo: König vor Bube");
  /* Bubensolo: nur Buben trumpf, Dulle und Damen sind Farbe */
  assert(!R.istTrumpf(k("herz", 10, 1), "bubensolo", null));
  assert(!R.istTrumpf(k("kreuz", 12, 1), "bubensolo", null));
  assert(R.kartenRang(k("kreuz", 12, 1), "bubensolo", null) > R.kartenRang(k("kreuz", 9, 1), "bubensolo", null));
  assert(R.kartenRang(k("kreuz", 12, 1), "bubensolo", null) < R.kartenRang(k("kreuz", 13, 1), "bubensolo", null));
  /* Fleischlos: jede Farbe A 10 K D B 9 */
  assert(R.kartenRang(k("kreuz", 14, 1), "fleischlos", null) > R.kartenRang(k("kreuz", 10, 1), "fleischlos", null));
  assert(R.kartenRang(k("kreuz", 10, 1), "fleischlos", null) > R.kartenRang(k("kreuz", 13, 1), "fleischlos", null));
  assert(R.kartenRang(k("kreuz", 13, 1), "fleischlos", null) > R.kartenRang(k("kreuz", 12, 1), "fleischlos", null));
  assert(R.kartenRang(k("kreuz", 12, 1), "fleischlos", null) > R.kartenRang(k("kreuz", 11, 1), "fleischlos", null));
  /* Farbsolo Herz: Dullen, Damen, Buben und Herz A, K, 9 */
  const h = R.istTrumpf(k("herz", 14, 1), "farbsolo", "herz");
  assert(h && R.istTrumpf(k("herz", 13, 1), "farbsolo", "herz") && R.istTrumpf(k("herz", 9, 1), "farbsolo", "herz"));
  assert(!R.istTrumpf(k("kreuz", 14, 1), "farbsolo", "herz"));
  assert(!R.istTrumpf(k("karo", 14, 1), "farbsolo", "herz"), "Karo ist im Farbsolo Herz keine Trumpffarbe");
  assert(R.istTrumpf(k("kreuz", 14, 1), "farbsolo", "kreuz"));
  assert(R.kartenRang(k("herz", 10, 2), "farbsolo", "herz") > R.kartenRang(k("herz", 14, 1), "farbsolo", "herz"));
  assert(R.kartenRang(k("herz", 14, 1), "farbsolo", "herz") > R.kartenRang(k("karo", 10, 1), "farbsolo", "herz"),
    "Herz-Ass ist Trumpf, Karo-Zehn nicht");
});

/* ------------------------------------------------------------ Stichregeln */
test("Stichgewinner: höchster Trumpf gewinnt, Fehlfarbe sticht nicht, gleiche Karte: zuerst gespielt gewinnt", () => {
  const s1 = [
    { sitz: 0, karte: k("kreuz", 14, 1) }, { sitz: 1, karte: k("karo", 9, 1) },
    { sitz: 2, karte: k("karo", 10, 1) }, { sitz: 3, karte: k("pik", 9, 1) }
  ];
  assert.strictEqual(R.stichGewinner(s1, "normalspiel", null), 2, "Karo-Zehn schlägt Karo-Neun und Kreuz-Ass");
  const s2 = [
    { sitz: 0, karte: k("kreuz", 9, 1) }, { sitz: 1, karte: k("kreuz", 14, 1) },
    { sitz: 2, karte: k("kreuz", 10, 1) }, { sitz: 3, karte: k("pik", 14, 1) }
  ];
  assert.strictEqual(R.stichGewinner(s2, "normalspiel", null), 1, "Kreuz-Ass gewinnt, Pik-Ass ist Fehlfarbe");
  assert.strictEqual(R.stichGewinner(s2, "fleischlos", null), 1);
  /* Gleiche Karten: die zuerst gespielte gewinnt (auch bei der Dulle). */
  const s3 = [
    { sitz: 0, karte: k("kreuz", 14, 1) }, { sitz: 1, karte: k("kreuz", 14, 2) },
    { sitz: 2, karte: k("kreuz", 10, 1) }, { sitz: 3, karte: k("pik", 9, 1) }
  ];
  assert.strictEqual(R.stichGewinner(s3, "normalspiel", null), 0, "gleiche Karte: zuerst gespielt gewinnt");
  const dullen = [
    { sitz: 0, karte: k("herz", 10, 2) }, { sitz: 1, karte: k("herz", 10, 1) },
    { sitz: 2, karte: k("kreuz", 9, 1) }, { sitz: 3, karte: k("pik", 9, 1) }
  ];
  assert.strictEqual(R.stichGewinner(dullen, "normalspiel", null), 0, "auch die erste Dulle gewinnt (DDV)");
  /* Ein Trumpf schlägt jede Fehlfarbe. */
  const s4 = [
    { sitz: 0, karte: k("pik", 14, 1) }, { sitz: 1, karte: k("pik", 10, 1) },
    { sitz: 2, karte: k("pik", 13, 1) }, { sitz: 3, karte: k("karo", 9, 2) }
  ];
  assert.strictEqual(R.stichGewinner(s4, "normalspiel", null), 3, "Karo-Neun (Trumpf) schlägt Pik-Ass");
  /* Im Damensolo ist die Dulle Fehlfarbe. */
  const s5 = [
    { sitz: 0, karte: k("herz", 10, 1) }, { sitz: 1, karte: k("herz", 12, 1) },
    { sitz: 2, karte: k("herz", 13, 1) }, { sitz: 3, karte: k("kreuz", 9, 1) }
  ];
  assert.strictEqual(R.stichGewinner(s5, "damensolo", null), 1, "Herz-Dame ist Trumpf im Damensolo");
});

test("Bedienpflicht: Trumpf und Farbe bedienen, keine Trumpfpflicht bei fehlender Farbe", () => {
  function spielMit(hand, stich, spielart, trumpf, zug) {
    const st = neuesTestSpiel({ seed: 9 });
    st.phase = "spiel"; st.spielart = spielart; st.trumpf = trumpf;
    st.zug = zug === undefined ? 1 : zug; st.stich = stich; st.stichNr = 1;
    st.teams = [1, 1, 0, 0];
    st.haende = [[], hand, [], []];
    return st;
  }
  const leadKreuz9 = [{ sitz: 0, karte: k("kreuz", 9, 1) }];
  /* Kreuz-Dame ist Trumpf und zählt nicht als Kreuz-Farbe */
  let st = spielMit([k("kreuz", 12, 1), k("herz", 10, 1), k("kreuz", 13, 1)], leadKreuz9, "normalspiel", null);
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["kreuz-13-1"], "nur Kreuz-König bedient Kreuz, Dame und Dulle sind Trumpf");
  /* Keine Kreuz-Farbe: jede Karte erlaubt (keine Trumpfpflicht) */
  st = spielMit([k("herz", 10, 1), k("kreuz", 12, 1), k("pik", 9, 1)], leadKreuz9, "normalspiel", null);
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 3);
  /* Trumpf angespielt: Trumpf zugeben, wenn vorhanden */
  const leadDulle = [{ sitz: 0, karte: k("herz", 10, 1) }];
  st = spielMit([k("karo", 9, 1), k("kreuz", 12, 1), k("kreuz", 9, 1)], leadDulle, "normalspiel", null);
  assert.deepStrictEqual(R.erlaubteKarten(st, 1).slice().sort(), ["karo-9-1", "kreuz-12-1"].sort());
  st = spielMit([k("kreuz", 9, 1), k("pik", 14, 1)], leadDulle, "normalspiel", null);
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 2, "kein Trumpf: jede Karte erlaubt");
  /* Im Farbsolo ist die gewählte Farbe Trumpf */
  st = spielMit([k("herz", 14, 1), k("herz", 9, 1), k("pik", 9, 1)], [{ sitz: 0, karte: k("herz", 13, 1) }], "farbsolo", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1).slice().sort(), ["herz-14-1", "herz-9-1"].sort());
  /* Unerlaubte Karte und fremde Karte werden abgelehnt */
  st = spielMit([k("kreuz", 14, 1), k("herz", 10, 1)], leadKreuz9, "normalspiel", null);
  let res = R.karteSpielen(st, 1, "herz-10-1");
  assert(!res.ok && /Bedien/.test(res.fehler));
  assert(!R.karteSpielen(st, 1, "pik-9-2").ok, "Karte nicht auf der Hand");
  assert(!R.karteSpielen(st, 0, "kreuz-14-1").ok, "falscher Sitz");
});

test("Stich spielen: Karten verlassen die Hand, Augen und Stiche werden gebucht, Gewinner spielt aus", () => {
  const st = neuesTestSpiel({ seed: 11 });
  st.phase = "spiel"; st.spielart = "normalspiel"; st.trumpf = null; st.teams = [1, 1, 0, 0];
  st.zug = 0; st.stich = []; st.stichNr = 1; st.stiche = [0, 0, 0, 0]; st.punkte = [0, 0, 0, 0]; st.gespielt = [];
  st.haende = [
    [k("kreuz", 14, 1), k("kreuz", 9, 1)],
    [k("kreuz", 10, 1), k("pik", 9, 1)],
    [k("kreuz", 13, 1), k("pik", 10, 1)],
    [k("kreuz", 9, 2), k("pik", 13, 1)]
  ];
  st.startHaende = st.haende.map((h) => R.kopiereKarten(h));
  assert(R.karteSpielen(st, 0, "kreuz-14-1").ok);
  assert.strictEqual(st.zug, 1);
  assert(R.karteSpielen(st, 1, "kreuz-10-1").ok);
  assert.strictEqual(st.haende[1].length, 1);
  assert(R.karteSpielen(st, 2, "kreuz-13-1").ok);
  assert(R.karteSpielen(st, 3, "kreuz-9-2").ok);
  assert.strictEqual(st.stich.length, 0);
  assert.strictEqual(st.stiche[0], 1);
  assert.strictEqual(st.punkte[0], 11 + 10 + 4 + 0);
  assert.strictEqual(st.zug, 0, "Stichgewinner spielt aus");
  assert.strictEqual(st.letzterStich.gewinner, 0);
  assert.strictEqual(st.letzterStich.punkte, 25);
  assert.strictEqual(st.gespielt.length, 4);
});

/* -------------------------------------------------------------- Vorbehalt */
test("Vorbehalt: Reihenfolge ab Vorhand, gesund ergibt Normalspiel mit Re/Kontra aus den Kreuz-Damen", () => {
  const st = neuesTestSpiel({ seed: 2 });
  assert.strictEqual(st.phase, "vorbehalt");
  assert.strictEqual(st.zug, 0);
  assert(!R.vorbehalt(st, 1, "gesund").ok, "falscher Sitz");
  assert(!R.vorbehalt(st, 0, "hochzeit").ok, "Hochzeit ohne beide Kreuz-Damen");
  assert(!R.vorbehalt(st, 0, "farbsolo", null).ok, "Farbsolo ohne Farbe");
  assert(!R.vorbehalt(st, 0, "quatsch").ok);
  assert(!R.ansage(st, 0, "re").ok, "Ansage erst im Spiel");
  assert(R.vorbehalt(st, 0, "gesund").ok);
  assert.strictEqual(st.zug, 1);
  assert(R.vorbehalt(st, 1, "gesund").ok);
  assert(R.vorbehalt(st, 2, "gesund").ok);
  assert(R.vorbehalt(st, 3, "gesund").ok);
  const doppel = st.startHaende.findIndex((h) => R.hatBeideKreuzDamen(h));
  if (doppel >= 0) {
    assert.strictEqual(st.spielart, "stillesolo");
    assert.strictEqual(st.soloist, doppel);
  } else {
    assert.strictEqual(st.spielart, "normalspiel");
    assert.strictEqual(st.phase, "spiel");
    assert.strictEqual(st.zug, st.vorhand);
    const reSitze = [0, 1, 2, 3].filter((s) => st.teams[s] === 1);
    assert.strictEqual(reSitze.length, 2, "zwei Kreuz-Damen, zwei Re-Spieler");
    for (const s of reSitze) assert(st.startHaende[s].some((c) => c.farbe === "kreuz" && c.wert === 12));
    for (const s of [0, 1, 2, 3].filter((x) => !reSitze.includes(x))) {
      assert(!st.startHaende[s].some((c) => c.farbe === "kreuz" && c.wert === 12));
      assert.strictEqual(R.sicht(st, s).eigeneRolle, "kontra");
    }
    for (const s of reSitze) assert.strictEqual(R.sicht(st, s).eigeneRolle, "re");
  }
});

test("Vorbehalt: Solo geht vor Hochzeit, unter mehreren Soli spielt der zuerst sitzende", () => {
  /* Sitz 0 spielt Farbsolo, Sitz 1 hat beide Kreuz-Damen und sagt Hochzeit. */
  const st = neuesTestSpiel({ seed: 5 });
  setzeVerteilt(st, [
    [k("herz", 9, 1), k("herz", 13, 1), k("herz", 14, 1)],
    [k("kreuz", 12, 1), k("kreuz", 12, 2)],
    [], []
  ]);
  st.zug = 0; st.vorbehalt.index = 0;
  assert(R.vorbehalt(st, 0, "farbsolo", "herz").ok);
  assert(R.vorbehalt(st, 1, "hochzeit").ok);
  assert(R.vorbehalt(st, 2, "gesund").ok);
  assert(R.vorbehalt(st, 3, "gesund").ok);
  assert.strictEqual(st.spielart, "farbsolo");
  assert.strictEqual(st.trumpf, "herz");
  assert.strictEqual(st.soloist, 0);
  assert.deepStrictEqual(st.teams, [1, 0, 0, 0]);
  assert.strictEqual(st.zug, st.vorhand);

  /* Zwei Soli: Sitz 1 (Bubensolo) vor Sitz 2 (Damensolo). */
  const st2 = neuesTestSpiel({ seed: 6 });
  st2.zug = 0; st2.vorbehalt.index = 0;
  assert(R.vorbehalt(st2, 0, "gesund").ok);
  assert(R.vorbehalt(st2, 1, "bubensolo").ok);
  assert(R.vorbehalt(st2, 2, "damensolo").ok);
  assert(R.vorbehalt(st2, 3, "fleischlos").ok);
  assert.strictEqual(st2.spielart, "bubensolo", "zuerst sitzender Solist spielt");
  assert.strictEqual(st2.soloist, 1);
  assert.deepStrictEqual(st2.teams, [0, 1, 0, 0]);
  assert.strictEqual(st2.trumpf, null);
});

test("Stille Hochzeit: beide Kreuz-Damen und gesund = heimliches Solo (Trumpfsolo)", () => {
  const st = neuesTestSpiel({ seed: 8 });
  setzeVerteilt(st, [
    [k("kreuz", 12, 1), k("kreuz", 12, 2)],
    [], [], []
  ]);
  st.zug = 0; st.vorbehalt.index = 0;
  for (let s = 0; s < 4; s++) assert(R.vorbehalt(st, s, "gesund").ok);
  assert.strictEqual(st.spielart, "stillesolo");
  assert.strictEqual(st.soloist, 0);
  assert.deepStrictEqual(st.teams, [1, 0, 0, 0]);
  const s0 = R.sicht(st, 0), s1 = R.sicht(st, 1), s2 = R.sicht(st, 2);
  assert.strictEqual(s0.eigeneRolle, "solo");
  assert.strictEqual(s0.spielart, "stillesolo");
  assert.strictEqual(s0.soloist, 0);
  assert.strictEqual(s1.eigeneRolle, "kontra");
  assert.strictEqual(s1.spielart, "normalspiel", "die anderen halten es für ein Normalspiel");
  assert.strictEqual(s1.soloist, null);
  assert.strictEqual(s1.trumpf, null);
  assert.deepStrictEqual(s1.partnerBekannt, []);
  assert.deepStrictEqual(s1.gegnerBekannt, []);
  assert(s1.ansageOptionen.includes("kontra"), "Kontra darf angesagt werden");
  assert(!s1.ansageOptionen.includes("re"));
  assert.deepStrictEqual(s0.ansageOptionen, [], "der heimliche Solist sagt nichts an");
  for (const s of [s0, s1, s2]) {
    const js = JSON.stringify(s);
    for (let i = 0; i < 4; i++) {
      if (i === s.sitz) continue;
      for (const c of st.haende[i]) assert(!js.includes('"' + c.id + '"'), "fremde Karte " + c.id + " in Sicht von " + s.sitz);
    }
  }
  assert(!JSON.stringify(s1).includes('"soloist":0'));
});

test("Hochzeit: Klärungsstich bestimmt den Partner, danach Ansagen mit verschobener Frist", () => {
  const st = neuesTestSpiel({ seed: 12 });
  setzeVerteilt(st, [
    [k("kreuz", 12, 1), k("kreuz", 12, 2), k("herz", 10, 1)],
    [k("herz", 10, 2)],
    [], []
  ]);
  st.zug = 0; st.vorbehalt.index = 0;
  assert(R.vorbehalt(st, 0, "hochzeit").ok);
  for (let s = 1; s < 4; s++) assert(R.vorbehalt(st, s, "gesund").ok);
  assert.strictEqual(st.spielart, "hochzeit");
  assert.strictEqual(st.hochzeiter, 0);
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.zug, st.vorhand);
  for (let s = 0; s < 4; s++) assert.deepStrictEqual(R.ansageOptionen(st, s), [], "vor dem Klärungsstich keine Ansage");
  const s0 = R.sicht(st, 0), s1 = R.sicht(st, 1);
  assert.strictEqual(s0.eigeneRolle, "re");
  assert.strictEqual(s1.eigeneRolle, "unklar");
  assert.strictEqual(s0.hochzeiter, 0);
  assert.deepStrictEqual(s0.partnerBekannt, []);

  /* Stich 1: Hochzeiter (Sitz 0) gewinnt mit der Dulle. */
  st.haende = [[k("herz", 10, 1)], [k("kreuz", 9, 1)], [k("pik", 9, 1)], [k("herz", 9, 1)]];
  st.zug = 0; st.stich = []; st.stichNr = 1;
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.strictEqual(st.klaerung, null, "nach Stich 1 ist die Hochzeit noch offen");
  assert.strictEqual(st.stichNr, 2);
  assert.strictEqual(st.zug, 0);

  /* Stich 2: Sitz 1 gewinnt mit der zweiten Dulle = Klärungsstich. */
  st.haende = [[k("kreuz", 9, 1)], [k("herz", 10, 2)], [k("pik", 9, 2)], [k("herz", 9, 2)]];
  st.zug = 0;
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.deepStrictEqual(st.klaerung, { stichNr: 2, partner: 1, solo: false });
  assert.strictEqual(st.rePartner, 1);
  assert.deepStrictEqual(st.teams, [1, 1, 0, 0]);
  assert.strictEqual(st.spielart, "hochzeit", "die Hochzeit bleibt ein Normalspiel mit Partnern");
  const v0 = R.sicht(st, 0), v1 = R.sicht(st, 1), v2 = R.sicht(st, 2), v3 = R.sicht(st, 3);
  assert.strictEqual(v0.eigeneRolle, "re");
  assert.deepStrictEqual(v0.partnerBekannt, [1]);
  assert.deepStrictEqual(v0.gegnerBekannt, [2, 3]);
  assert.strictEqual(v1.eigeneRolle, "re");
  assert.deepStrictEqual(v1.partnerBekannt, [0]);
  assert.strictEqual(v2.eigeneRolle, "kontra");
  assert.deepStrictEqual(v2.partnerBekannt, [3]);
  assert.deepStrictEqual(v2.gegnerBekannt, [0, 1]);

  /* Frist: Klärungsstich 2 verschiebt um eine Karte. Mit 10 Handkarten ist
     die Erstansage erlaubt, mit 9 nicht mehr. */
  st.haende = [0, 1, 2, 3].map((s) => st.startHaende[s].slice(0, 10));
  assert(R.ansageOptionen(st, 2).includes("kontra"), "mit 10 Karten erlaubt (11 - Verschiebung 1)");
  st.haende[2] = st.haende[2].slice(0, 9);
  assert(!R.ansageOptionen(st, 2).includes("kontra"), "mit 9 Karten nicht mehr erlaubt");
  assert(!R.ansage(st, 2, "re").ok, "Kontra darf nicht Re ansagen");
  st.haende[2] = st.startHaende[2].slice(0, 10);
  assert(R.ansage(st, 2, "kontra").ok);
  assert.strictEqual(st.ansagen.length, 1);
});

test("Hochzeit: holt der Hochzeiter die ersten drei Stiche, spielt er allein (Trumpfsolo)", () => {
  const st = neuesTestSpiel({ seed: 14 });
  setzeVerteilt(st, [[k("kreuz", 12, 1), k("kreuz", 12, 2)], [], [], []]);
  st.phase = "spiel"; st.spielart = "hochzeit"; st.hochzeiter = 0; st.trumpf = null;
  st.teams = null; st.stichNr = 1; st.zug = 0; st.stich = [];
  st.haende[0] = [k("herz", 10, 1)];
  st.haende[1] = [k("kreuz", 9, 1)]; st.haende[2] = [k("pik", 9, 1)]; st.haende[3] = [k("herz", 9, 1)];
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.strictEqual(st.klaerung, null);
  st.haende[0] = [k("herz", 10, 2)];
  st.haende[1] = [k("kreuz", 9, 2)]; st.haende[2] = [k("pik", 9, 2)]; st.haende[3] = [k("herz", 9, 2)];
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.strictEqual(st.klaerung, null);
  st.haende[0] = [k("karo", 14, 1)];
  st.haende[1] = [k("kreuz", 14, 1)]; st.haende[2] = [k("pik", 14, 1)]; st.haende[3] = [k("karo", 9, 1)];
  /* Sitz 3 hat Trumpf (Karo 9) und muss Trumpf zugeben; Sitz 0 gewinnt mit Karo-Ass. */
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.strictEqual(st.spielart, "trumpfsolo");
  assert.strictEqual(st.soloist, 0);
  assert.deepStrictEqual(st.teams, [1, 0, 0, 0]);
  assert.deepStrictEqual(st.klaerung, { stichNr: 3, partner: null, solo: true });
  assert.strictEqual(st.trumpf, null);
  assert.strictEqual(R.sicht(st, 0).eigeneRolle, "solo");
  assert.strictEqual(R.sicht(st, 1).eigeneRolle, "kontra");
  assert.strictEqual(R.sicht(st, 1).spielart, "trumpfsolo");
  assert.deepStrictEqual(R.ansageOptionen(st, 1), [], "im Solo keine Ansagen");
  for (const s of [0, 1, 2, 3]) assert.deepStrictEqual(st.sonderEreignisse, [], "im Solo keine Sonderpunkte");
});

/* --------------------------------------------------- Ansagen und Absagen */
function normalspielBasis(seed) {
  const st = neuesTestSpiel({ seed: seed || 1 });
  st.phase = "spiel"; st.spielart = "normalspiel"; st.trumpf = null;
  st.teams = [1, 1, 0, 0]; st.zug = 0; st.stich = []; st.stichNr = 1;
  st.ansagen = []; st.absagen = [];
  return st;
}

test("Ansagen: nur die eigene Partei, einmal je Spieler, Frist 11 Karten und Erwiderung eine Karte später", () => {
  const st = normalspielBasis(1);
  assert.deepStrictEqual(R.ansageOptionen(st, 0).slice(0, 1), ["re"]);
  assert.deepStrictEqual(R.ansageOptionen(st, 2).slice(0, 1), ["kontra"]);
  assert(!R.ansage(st, 0, "kontra").ok);
  assert(!R.ansage(st, 2, "re").ok);
  assert(R.ansage(st, 0, "re").ok);
  assert(!R.ansage(st, 0, "re").ok, "jeder Spieler sagt höchstens einmal an");
  assert(R.ansage(st, 1, "re").ok, "auch der Partner darf Re ansagen");
  assert(R.ansage(st, 2, "kontra").ok);
  assert(R.ansage(st, 3, "kontra").ok);
  assert.strictEqual(st.ansagen.length, 4);
  /* Frist: 10 Karten ohne andere Ansage reichen nicht mehr. */
  const st2 = normalspielBasis(2);
  st2.haende[0] = st2.haende[0].slice(0, 10);
  assert(!R.ansageOptionen(st2, 0).includes("re"), "mit 10 Karten keine eigene Ansage mehr");
  st2.haende[0] = st2.startHaende[0].slice(0, 11);
  assert(R.ansageOptionen(st2, 0).includes("re"), "mit 11 Karten erlaubt");
  /* Erwiderung: hat die andere Partei angesagt, darf diese Partei noch mit
     10 Karten antworten. */
  const st3 = normalspielBasis(3);
  st3.ansagen = [{ sitz: 0, partei: "re", art: "re" }];
  st3.haende[2] = st3.haende[2].slice(0, 10);
  assert(R.ansageOptionen(st3, 2).includes("kontra"), "Erwiderung mit 10 Karten erlaubt");
  st3.haende[1] = st3.startHaende[1].slice(0, 10);
  assert(!R.ansageOptionen(st3, 1).includes("re"), "eigene Partei hat schon angesagt: keine zweite Frist");
  st3.haende[2] = st3.haende[2].slice(0, 9);
  assert(!R.ansageOptionen(st3, 2).includes("kontra"), "mit 9 Karten auch die Erwiderung nicht mehr");
  /* Keine Ansagen im angesagten Solo. */
  const st4 = normalspielBasis(4);
  st4.spielart = "bubensolo"; st4.soloist = 0; st4.teams = [1, 0, 0, 0];
  for (let s = 0; s < 4; s++) assert.deepStrictEqual(R.ansageOptionen(st4, s), []);
});

test("Absagen: nur nach eigener Ansage, der Reihe nach und mit den Fristen 10/9/8/7", () => {
  const st = normalspielBasis(5);
  assert(!R.ansage(st, 0, "keine90").ok, "Absage erst nach eigener Ansage");
  assert(R.ansage(st, 0, "re").ok);
  assert(!R.ansage(st, 0, "keine60").ok, "keine 60 erst nach keine 90");
  assert(!R.ansage(st, 2, "keine90").ok, "Kontra hat noch nicht angesagt");
  st.haende[0] = st.haende[0].slice(0, 10);
  assert(R.ansageOptionen(st, 0).includes("keine90"));
  assert(R.ansage(st, 0, "keine90").ok);
  assert(!R.ansage(st, 0, "keine90").ok, "keine Absage doppelt");
  assert.deepStrictEqual(R.ansageOptionen(st, 0).filter((x) => x.startsWith("keine") || x === "schwarz"), ["keine60"],
    "mit 10 Karten ist nach keine 90 nur noch keine 60 möglich");
  st.haende[1] = st.haende[1].slice(0, 10);
  assert.deepStrictEqual(R.ansageOptionen(st, 1).filter((x) => x.startsWith("keine") || x === "schwarz"), ["keine60"],
    "auch der Partner darf die nächste Stufe ansagen");
  assert(!R.ansage(st, 1, "keine90").ok, "keine 90 ist von der Partei schon gesagt");
  st.haende[0] = st.haende[0].slice(0, 9);
  assert(R.ansage(st, 0, "keine60").ok);
  assert(!R.ansage(st, 1, "keine60").ok, "Absage je Stufe nur einmal pro Partei");
  st.haende[1] = st.haende[1].slice(0, 8);
  assert.deepStrictEqual(R.ansageOptionen(st, 1).filter((x) => x.startsWith("keine") || x === "schwarz"), ["keine30"],
    "mit 8 Karten ist keine 30 möglich");
  assert(R.ansage(st, 1, "keine30").ok);
  st.haende[0] = st.haende[0].slice(0, 7);
  assert(R.ansage(st, 0, "schwarz").ok);
  assert.deepStrictEqual(R.ansageOptionen(st, 0).filter((x) => x.startsWith("keine") || x === "schwarz"), []);
  assert.strictEqual(st.absagen.length, 4, "jede Absage zählt einmal");
  /* Frist: keine 90 erst mit 10 Karten. */
  const st2 = normalspielBasis(6);
  assert(R.ansage(st2, 0, "re").ok);
  st2.haende[0] = st2.startHaende[0].slice(0, 9);
  assert(!R.ansageOptionen(st2, 0).includes("keine90"), "mit 9 Karten keine keine 90 mehr");
  st2.haende[0] = st2.startHaende[0].slice(0, 10);
  assert(R.ansageOptionen(st2, 0).includes("keine90"), "mit 10 Karten erlaubt");
});

/* ------------------------------------------------------------- Abrechnung */
test("Abrechnung Normalspiel: Re braucht 121, Kontra 120; nur Kontra angesagt dreht die Grenze", () => {
  let st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [61, 60, 60, 59], endStiche: [4, 3, 3, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re", "121 Augen gewinnen");
  assert.strictEqual(st.ergebnis.reAugen, 121);
  assert.strictEqual(st.ergebnis.kontraAugen, 119);
  assert.strictEqual(st.ergebnis.wert, 1);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [1, 1, -1, -1]);
  assert.strictEqual(st.ergebnis.abrechnung.reduce((a, b) => a + b, 0), 0);

  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [60, 60, 60, 60], endStiche: [4, 2, 3, 3]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "kontra", "120 zu 120: Kontra gewinnt");
  assert.strictEqual(st.ergebnis.wert, 2, "Sieg 1 + gegen die Alten 1");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-2, -2, 2, 2]);

  /* Nur Kontra hat angesagt: Re reichen 120, Kontra braucht 121. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0], ansagen: [{ sitz: 2, art: "kontra" }],
    letzteKarten: dulleStich(0), endPunkte: [60, 60, 62, 58], endStiche: [4, 2, 4, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re", "nur Kontra angesagt: Re gewinnt mit 120");
  assert.strictEqual(st.ergebnis.wert, 1 + 2, "Sieg 1 + Kontra-Ansage 2 (Vorsprung 120)");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [3, 3, -3, -3]);

  /* Nur Re hat angesagt: Grenze bleibt 121. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0], ansagen: [{ sitz: 0, art: "re" }],
    letzteKarten: dulleStich(0), endPunkte: [60, 60, 60, 60], endStiche: [4, 2, 3, 3]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "kontra");
  assert.strictEqual(st.ergebnis.wert, 1 + 1 + 2, "Sieg 1 + gegen die Alten 1 + Re-Ansage 2");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-4, -4, 4, 4]);
});

test("Abrechnung: unter 90/60/30 und schwarz zählen für die Siegerpartei", () => {
  let st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [80, 80, 40, 40], endStiche: [4, 4, 2, 2]
  }));
  assert.strictEqual(st.ergebnis.wert, 2, "Sieg 1 + Verlierer unter 90 1");
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [106, 105, 15, 14], endStiche: [4, 4, 2, 2]
  }));
  assert.strictEqual(st.ergebnis.kontraAugen, 29);
  assert.strictEqual(st.ergebnis.wert, 4, "Sieg + unter 90 + unter 60 + unter 30");
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [120, 120, 0, 0], endStiche: [6, 6, 0, 0]
  }));
  assert.strictEqual(st.ergebnis.kontraStiche, 0);
  assert.strictEqual(st.ergebnis.wert, 1 + 1 + 1 + 1 + 1, "Sieg + unter 90/60/30 + schwarz");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [5, 5, -5, -5]);
  /* Verlorene Re-Partei unter 90: auch die Gegenseite bekommt die Stufen. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: dulleStich(2), endPunkte: [40, 40, 80, 80], endStiche: [2, 2, 4, 4]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "kontra");
  assert.strictEqual(st.ergebnis.wert, 1 + 1 + 1, "Sieg + unter 90 + gegen die Alten");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-3, -3, 3, 3]);
});

test("Absagen in der Abrechnung: erfüllte und geplatzte Absage, Gegenpunkte, beide Absagen platzen", () => {
  /* Re sagt Re und keine 90 an und gewinnt 151:89. */
  let st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    ansagen: [{ sitz: 0, art: "re" }], absagen: [{ sitz: 1, partei: "re", art: "keine90" }],
    letzteKarten: dulleStich(0), endPunkte: [76, 75, 45, 44], endStiche: [5, 4, 2, 1]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re", "151 Augen erfüllen keine 90");
  assert.strictEqual(st.ergebnis.wert, 1 + 1 + 2 + 1, "Sieg + unter 90 + Ansage 2 + Absage 1");

  /* Re sagt Re und keine 90 an, Kontra macht 125: Kontra gewinnt mit 6. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    ansagen: [{ sitz: 0, art: "re" }], absagen: [{ sitz: 1, partei: "re", art: "keine90" }],
    letzteKarten: dulleStich(2), endPunkte: [60, 55, 65, 60], endStiche: [3, 3, 3, 3]
  }));
  assert.strictEqual(st.ergebnis.reAugen, 115);
  assert.strictEqual(st.ergebnis.kontraAugen, 125);
  assert.strictEqual(st.ergebnis.gewinner, "kontra", "geplatzte Absage: Kontra gewinnt");
  assert.strictEqual(st.ergebnis.wert, 6, "1 Sieg + 1 gegen die Alten + 2 Re-Ansage + 1 Absage + 1 gegen keine 90");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-6, -6, 6, 6]);

  /* Re sagt keine 60 an (also auch keine 90), Kontra macht 90. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    absagen: [{ sitz: 0, partei: "re", art: "keine90" }, { sitz: 0, partei: "re", art: "keine60" }],
    letzteKarten: dulleStich(2), endPunkte: [75, 75, 45, 45], endStiche: [4, 4, 2, 2]
  }));
  assert.strictEqual(st.ergebnis.reAugen, 150);
  assert.strictEqual(st.ergebnis.kontraAugen, 90);
  assert.strictEqual(st.ergebnis.gewinner, "kontra", "keine 60 verlangt 181 Augen");
  assert.strictEqual(st.ergebnis.wert, 1 + 1 + 2 + 1, "Sieg 1 + gegen die Alten 1 + keine 90 + keine 60 (2 Absagen) + 90 gegen keine 60 (1)");

  /* Beide Parteien sagen keine 90 an und beide platzen: kein Sieger. */
  st = stelleEndspiel(ohneSonder({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    ansagen: [{ sitz: 0, art: "re" }, { sitz: 2, art: "kontra" }],
    absagen: [{ sitz: 0, partei: "re", art: "keine90" }, { sitz: 2, partei: "kontra", art: "keine90" }],
    letzteKarten: dulleStich(0), endPunkte: [60, 60, 60, 60], endStiche: [4, 2, 3, 3]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "keine");
  assert.strictEqual(st.ergebnis.wert, 0, "Gegenpunkte heben sich auf");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [0, 0, 0, 0]);
  assert(/kein Sieger/.test(st.ergebnis.text));
});

test("Sonderpunkte: Fuchs gefangen, Doppelkopf ab 40 Augen, Karlchen im letzten Stich, gegen die Alten", () => {
  /* Fuchs: Sitz 2 (Re) fängt den Karo-Ass von Sitz 1 (Kontra). */
  let st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 0, 1, 0],
    letzteKarten: [
      { sitz: 0, karte: k("kreuz", 9, 1) }, { sitz: 1, karte: k("karo", 14, 1) },
      { sitz: 2, karte: k("herz", 10, 1) }, { sitz: 3, karte: k("pik", 9, 1) }
    ],
    endPunkte: [80, 0, 81, 79], endStiche: [4, 2, 4, 2]
  });
  assert.strictEqual(st.ergebnis.punkte.reduce((a, b) => a + b, 0), 240);
  assert.strictEqual(st.ergebnis.gewinner, "re");
  assert.strictEqual(st.ergebnis.sonder.re, 1);
  assert.strictEqual(st.ergebnis.sonder.kontra, 0);
  assert(st.ergebnis.sonderDetails.some((x) => x.art === "Fuchs gefangen"));
  assert.strictEqual(st.ergebnis.wert, 3, "Sieg 1 + Verlierer unter 90 1 + Fuchs 1");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [3, -3, 3, -3]);

  /* Eigener Fuchs im eigenen Stich zählt nicht. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("karo", 14, 1) }, { sitz: 1, karte: k("kreuz", 9, 1) },
      { sitz: 2, karte: k("pik", 9, 1) }, { sitz: 3, karte: k("herz", 9, 1) }
    ],
    endPunkte: [90, 0, 81, 69], endStiche: [4, 2, 4, 2]
  });
  assert.strictEqual(st.ergebnis.punkte.reduce((a, b) => a + b, 0), 240);
  assert.strictEqual(st.ergebnis.sonder.re, 0, "der eigene Fuchs bringt keinen Sonderpunkt");
  assert.strictEqual(st.ergebnis.sonder.kontra, 0);

  /* Doppelkopf: 42 Augen in einem Stich. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("kreuz", 14, 1) }, { sitz: 1, karte: k("kreuz", 14, 2) },
      { sitz: 2, karte: k("kreuz", 10, 1) }, { sitz: 3, karte: k("kreuz", 10, 2) }
    ],
    endPunkte: [70, 70, 50, 50], endStiche: [4, 4, 2, 2]
  });
  assert.strictEqual(st.punkte.reduce((a, b) => a + b, 0), 240);
  assert.strictEqual(st.ergebnis.sonder.re, 1);
  assert(st.ergebnis.sonderDetails.some((x) => x.art === "Doppelkopf" && x.punkte === 1));
  assert.strictEqual(st.ergebnis.wert, 2, "Sieg 1 + Doppelkopf 1");
  assert.strictEqual(st.ergebnis.reAugen, 140);

  /* 36 Augen sind kein Doppelkopf. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("kreuz", 14, 1) }, { sitz: 1, karte: k("kreuz", 14, 2) },
      { sitz: 2, karte: k("kreuz", 10, 1) }, { sitz: 3, karte: k("kreuz", 13, 1) }
    ],
    endPunkte: [70, 70, 50, 50], endStiche: [4, 4, 2, 2]
  });
  assert.strictEqual(st.ergebnis.sonder.re, 0, "36 Augen sind kein Doppelkopf");

  /* Karlchen: Kreuz-Bube gewinnt den letzten Stich. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("kreuz", 9, 1) }, { sitz: 1, karte: k("kreuz", 11, 1) },
      { sitz: 2, karte: k("kreuz", 9, 2) }, { sitz: 3, karte: k("kreuz", 10, 1) }
    ],
    endPunkte: [65, 65, 55, 55], endStiche: [4, 4, 2, 2]
  });
  assert.strictEqual(st.ergebnis.sonder.re, 1);
  assert(st.ergebnis.sonderDetails.some((x) => x.art === "Karlchen"));
  assert.strictEqual(st.ergebnis.wert, 2, "Sieg 1 + Karlchen 1");

  /* Karlchen zählt nicht, wenn der Kreuz-Bube im letzten Stich verliert. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("herz", 10, 1) }, { sitz: 1, karte: k("kreuz", 11, 1) },
      { sitz: 2, karte: k("kreuz", 9, 1) }, { sitz: 3, karte: k("kreuz", 9, 2) }
    ],
    endPunkte: [65, 65, 55, 55], endStiche: [4, 4, 2, 2]
  });
  assert.strictEqual(st.ergebnis.gewinner, "re");
  assert.strictEqual(st.ergebnis.sonder.re, 0, "Kreuz-Bube unter der Dulle: kein Karlchen");

  /* Sonderpunkte beider Parteien werden verrechnet. */
  st = stelleEndspiel({
    spielart: "normalspiel", teams: [1, 1, 0, 0],
    sonderEreignisse: [{ art: "fuchs", sieger: 2, besitzer: 0, stichNr: 5 }],
    letzteKarten: dulleStich(0), endPunkte: [80, 80, 40, 40], endStiche: [4, 4, 2, 2]
  });
  assert.strictEqual(st.ergebnis.sonder.re, 0);
  assert.strictEqual(st.ergebnis.sonder.kontra, 1);
  assert.strictEqual(st.ergebnis.wert, 1 + 1 - 1, "Sieg + unter 90 − Fuchs der Kontra");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [1, 1, -1, -1]);
});

test("Solo-Abrechnung: Solist dreifach, keine Sonderpunkte, kein gegen die Alten", () => {
  /* Trumpfsolo gewonnen mit 121: 3×1, andere −1. */
  let st = stelleEndspiel(ohneSonder({
    spielart: "trumpfsolo", soloist: 0, teams: [1, 0, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [121, 40, 40, 39], endStiche: [6, 2, 2, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re");
  assert.strictEqual(st.ergebnis.wert, 1);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [3, -1, -1, -1]);
  assert.strictEqual(st.ergebnis.reAugen, 121);

  /* Solo mit 120 verliert (121 nötig): Solist −3, andere +1. */
  st = stelleEndspiel(ohneSonder({
    spielart: "trumpfsolo", soloist: 0, teams: [1, 0, 0, 0],
    letzteKarten: dulleStich(0), endPunkte: [100, 50, 50, 40], endStiche: [4, 3, 3, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "kontra");
  assert.strictEqual(st.ergebnis.wert, 1, "kein gegen die Alten im Solo");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-3, 1, 1, 1]);

  /* Solo mit 160 (Gegner 80): Wert 2, Solist +6. */
  st = stelleEndspiel(ohneSonder({
    spielart: "farbsolo", trumpf: "herz", soloist: 2, teams: [0, 0, 1, 0],
    letzteKarten: dulleStich(2), endPunkte: [40, 20, 160, 20], endStiche: [2, 1, 7, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re");
  assert.strictEqual(st.ergebnis.wert, 2);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-2, -2, 6, -2]);
  assert.strictEqual(st.ergebnis.trumpfAnzeige, "Herz-10, Damen, Buben, Herz");

  /* Fleischlos mit 42-Augen-Stich: kein Doppelkopf-Sonderpunkt. */
  st = stelleEndspiel({
    spielart: "fleischlos", soloist: 0, teams: [1, 0, 0, 0],
    letzteKarten: [
      { sitz: 0, karte: k("kreuz", 14, 1) }, { sitz: 1, karte: k("kreuz", 14, 2) },
      { sitz: 2, karte: k("kreuz", 10, 1) }, { sitz: 3, karte: k("kreuz", 10, 2) }
    ],
    endPunkte: [160, 30, 30, 20], endStiche: [8, 2, 1, 1]
  });
  assert.strictEqual(st.ergebnis.sonder.re, 0);
  assert.strictEqual(st.ergebnis.sonder.kontra, 0);
  assert.strictEqual(st.ergebnis.wert, 1 + 1, "Sieg + Verlierer unter 90; kein Doppelkopf im Solo");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [6, -2, -2, -2]);

  /* Stille Hochzeit: nur Kontra angesagt, Solist holt 120 → gewinnt mit 120. */
  st = stelleEndspiel(ohneSonder({
    spielart: "stillesolo", soloist: 0, teams: [1, 0, 0, 0],
    ansagen: [{ sitz: 1, art: "kontra" }],
    letzteKarten: dulleStich(0), endPunkte: [120, 40, 40, 40], endStiche: [6, 2, 2, 2]
  }));
  assert.strictEqual(st.ergebnis.gewinner, "re", "nur Kontra angesagt: Solist gewinnt mit 120");
  assert.strictEqual(st.ergebnis.wert, 1 + 2, "Sieg 1 + Kontra-Ansage 2");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [9, -3, -3, -3]);
});

test("Spielende: nach der letzten Runde phase ende, Gesamtsieger, keine weitere Runde; naechsteRunde erhöht Geber und Runde", () => {
  const st = neuesTestSpiel({ seed: 1, runden: 2 });
  st.gespielteRunden = 1;
  st.phase = "spiel"; st.spielart = "normalspiel"; st.trumpf = null; st.teams = [1, 1, 0, 0];
  st.ansagen = []; st.absagen = []; st.sonderEreignisse = [];
  st.stichNr = 12; st.stich = []; st.letzterStich = null; st.gespielt = [];
  st.punkte = [60, 51, 59, 60]; st.stiche = [3, 3, 3, 2];
  st.haende = [[k("herz", 10, 1)], [k("kreuz", 9, 1)], [k("pik", 9, 1)], [k("herz", 9, 1)]];
  st.startHaende = st.haende.map((h) => R.kopiereKarten(h));
  st.zug = 0;
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st, s, st.haende[s][0].id).ok);
  assert.strictEqual(st.phase, "ende");
  assert.strictEqual(st.gespielteRunden, 2);
  assert.strictEqual(st.ergebnis.spielEnde, true);
  assert.strictEqual(st.ergebnis.reAugen, 121);
  assert(st.ergebnis.gesamtsieger.length >= 1);
  const max = Math.max(...st.spieler.map((p) => p.gesamt));
  for (const s of st.ergebnis.gesamtsieger) assert.strictEqual(st.spieler[s].gesamt, max);
  assert.strictEqual(st.spieler.reduce((a, p) => a + p.gesamt, 0), 0, "Gesamtstand ist Nullsumme");
  assert(!R.naechsteRunde(st).ok, "nach Spielende ist keine Runde mehr möglich");

  /* Nächste Runde: Geber wechselt, Runde zählt hoch. */
  const st2 = neuesTestSpiel({ seed: 3, runden: 12 });
  const geber = st2.geber, runde = st2.runde;
  st2.phase = "spiel"; st2.spielart = "normalspiel"; st2.trumpf = null; st2.teams = [1, 1, 0, 0];
  st2.ansagen = []; st2.absagen = []; st2.sonderEreignisse = [];
  st2.stichNr = 12; st2.stich = []; st2.letzterStich = null; st2.gespielt = [];
  st2.punkte = [51, 60, 60, 59]; st2.stiche = [3, 3, 3, 2];
  st2.haende = [[k("herz", 10, 1)], [k("kreuz", 9, 1)], [k("pik", 9, 1)], [k("herz", 9, 1)]];
  st2.startHaende = st2.haende.map((h) => R.kopiereKarten(h));
  st2.zug = 0;
  for (const s of [0, 1, 2, 3]) assert(R.karteSpielen(st2, s, st2.haende[s][0].id).ok);
  assert.strictEqual(st2.phase, "runde");
  assert.strictEqual(st2.verlauf.length, 1);
  assert(R.naechsteRunde(st2).ok);
  assert.strictEqual(st2.phase, "vorbehalt");
  assert.strictEqual(st2.geber, (geber + 1) % 4);
  assert.strictEqual(st2.runde, runde + 1);
  assert.strictEqual(st2.vorhand, (st2.geber + 1) % 4);
  assert.strictEqual(st2.zug, st2.vorhand);
  assert.strictEqual(st2.ergebnis, null);
  assert.strictEqual(st2.gespielteRunden, 1, "jede Runde wird gewertet");
});

/* ------------------------------------------------------------------ Sicht */
test("Sicht: fremde Hände bleiben geheim, Rollen und Partnerwissen werden erst nach Aufdecken offen", () => {
  const st = neuesTestSpiel({ seed: 4 });
  setzeVerteilt(st, [
    [k("kreuz", 12, 1), k("herz", 10, 1), k("kreuz", 9, 1)],
    [k("kreuz", 12, 2), k("pik", 9, 1), k("pik", 10, 1)],
    [k("pik", 12, 1), k("herz", 9, 1), k("herz", 10, 2)],
    [k("karo", 12, 1), k("karo", 9, 1), k("pik", 14, 1)]
  ]);
  st.zug = 0; st.vorbehalt.index = 0;
  for (let s = 0; s < 4; s++) assert(R.vorbehalt(st, s, "gesund").ok);
  assert.strictEqual(st.spielart, "normalspiel");
  assert.deepStrictEqual(st.teams, [1, 1, 0, 0]);
  const v0 = R.sicht(st, 0), v2 = R.sicht(st, 2);
  assert.strictEqual(v0.eigeneRolle, "re");
  assert.deepStrictEqual(v0.partnerBekannt, []);
  assert.deepStrictEqual(v0.gegnerBekannt, []);
  assert.strictEqual(v2.eigeneRolle, "kontra");
  for (const s of [v0, v2]) {
    const js = JSON.stringify(s);
    for (let i = 0; i < 4; i++) {
      if (i === s.sitz) continue;
      for (const c of st.haende[i]) assert(!js.includes('"' + c.id + '"'), "fremde Karte " + c.id);
    }
    assert(!js.includes('"teams"'));
  }
  /* Ansage Re von Sitz 0: für Kontra ist Sitz 0 als Gegner bekannt. */
  assert(R.ansage(st, 0, "re").ok);
  const v2b = R.sicht(st, 2);
  assert.deepStrictEqual(v2b.gegnerBekannt, [0]);
  assert.deepStrictEqual(v2b.partnerBekannt, []);
  /* Beide Kreuz-Damen werden gespielt: danach kennen alle die Parteien. */
  st.haende = [[k("kreuz", 12, 1)], [k("kreuz", 12, 2)], [], []];
  st.ansagen = []; st.offenRe = [];
  st.zug = 0; st.stich = []; st.stichNr = 1;
  assert(R.karteSpielen(st, 0, "kreuz-12-1").ok);
  assert(R.karteSpielen(st, 1, "kreuz-12-2").ok);
  const k3 = k("kreuz", 9, 1), k4 = k("kreuz", 10, 1);
  st.haende[2] = [k3]; st.haende[3] = [k4];
  assert(R.karteSpielen(st, 2, k3.id).ok);
  assert(R.karteSpielen(st, 3, k4.id).ok);
  assert.deepStrictEqual(st.offenRe, [0, 1]);
  const a0 = R.sicht(st, 0), a1 = R.sicht(st, 1), a2 = R.sicht(st, 2), a3 = R.sicht(st, 3);
  assert.deepStrictEqual(a0.partnerBekannt, [1]);
  assert.deepStrictEqual(a0.gegnerBekannt, [2, 3]);
  assert.deepStrictEqual(a1.partnerBekannt, [0]);
  assert.deepStrictEqual(a2.partnerBekannt, [3]);
  assert.deepStrictEqual(a2.gegnerBekannt, [0, 1]);
  assert.deepStrictEqual(a3.partnerBekannt, [2]);
  assert.strictEqual(a2.stichNr, 2);
  assert.strictEqual(a0.stichNr, 2);
});

/* ---------------------------------------------------------- Bot-Partien */
function botPartie(stufe, seed, runden) {
  const st = R.neuesSpiel({
    seed, runden: runden || 6, namen: ["A", "B", "C", "D"],
    bots: [true, true, true, true],
    stufen: Array.isArray(stufe) ? stufe : [stufe, stufe, stufe, stufe]
  });
  let steps = 0, gespielt = 0;
  const stat = { spielarten: {}, ansagen: 0, absagen: 0, hochzeit: 0, stillesolo: 0, sonder: 0 };
  while (st.phase !== "ende" && steps < 80000) {
    steps++;
    if (st.phase === "vorbehalt") {
      const sicht = R.sicht(st, st.zug);
      assert.strictEqual(sicht.zug, st.zug);
      const a = B.aktion(sicht);
      assert(a, "Botaktion fehlt im Vorbehalt");
      let res;
      if (a.art === "vorbehalt") res = R.vorbehalt(st, st.zug, a.spielart, a.trumpf);
      else if (a.art === "gesund") res = R.vorbehalt(st, st.zug, "gesund", null);
      else throw new Error("Unbekannte Botaktion " + JSON.stringify(a));
      assert(res && res.ok, "Botaktion abgelehnt: " + JSON.stringify(a) + " -> " + JSON.stringify(res));
    } else if (st.phase === "spiel") {
      const sicht = R.sicht(st, st.zug);
      assert.strictEqual(sicht.zug, st.zug);
      const a = B.aktion(sicht);
      assert(a, "Botaktion fehlt in Phase spiel");
      let res;
      if (a.art === "ansage") {
        res = R.ansage(st, st.zug, a.ansage);
        assert(res && res.ok, "Ansage abgelehnt: " + JSON.stringify(a) + " -> " + JSON.stringify(res));
      } else if (a.art === "karte") {
        res = R.karteSpielen(st, st.zug, a.karte);
        assert(res && res.ok, "Karte abgelehnt: " + JSON.stringify(a) + " -> " + JSON.stringify(res));
        if (res.rundeBeendet) {
          gespielt++;
          const e = st.ergebnis;
          assert.strictEqual(e.punkte.reduce((x, y) => x + y, 0), 240, "Augen der Runde = 240");
          assert.strictEqual(e.stiche.reduce((x, y) => x + y, 0), 12, "Stiche der Runde = 12");
          assert.strictEqual(e.reAugen + e.kontraAugen, 240);
          assert.strictEqual(e.abrechnung.reduce((x, y) => x + y, 0), 0, "Nullsumme");
          assert(e.text.length > 0);
          assert(e.posten.reduce((x, p) => x + p.punkte, 0) === e.wert, "Posten ergeben den Spielwert");
          stat.spielarten[e.spielart] = (stat.spielarten[e.spielart] || 0) + 1;
          stat.ansagen += e.ansagen.length;
          stat.absagen += e.absagen.length;
          stat.sonder += e.sonder.re + e.sonder.kontra;
          if (e.spielart === "hochzeit") stat.hochzeit++;
          if (e.spielart === "stillesolo") stat.stillesolo++;
        }
      } else {
        throw new Error("Unbekannte Botaktion " + JSON.stringify(a));
      }
    } else if (st.phase === "runde") {
      const r = R.naechsteRunde(st);
      assert(r.ok, "naechsteRunde: " + JSON.stringify(r));
    } else {
      throw new Error("Unerwartete Phase " + st.phase);
    }
  }
  assert(st.phase === "ende", "Spiel muss nach " + runden + " Runden enden (Schritte " + steps + ")");
  assert.strictEqual(gespielt, runden);
  assert.strictEqual(st.gespielteRunden, runden);
  assert.strictEqual(st.verlauf.length, runden);
  assert.strictEqual(st.ergebnis.spielEnde, true);
  assert.strictEqual(st.spieler.reduce((a, p) => a + p.gesamt, 0), 0, "Gesamtstand ist Nullsumme");
  return { st, stat, steps };
}

test("Bot-Partien: alle drei Stufen spielen vollständige Partien ohne Regelbruch", () => {
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    const stat = { spielarten: {}, ansagen: 0, absagen: 0, spieler: {} };
    for (const seed of [1, 2, 3, 4]) {
      const r = botPartie(stufe, seed, 6);
      for (const [art, n] of Object.entries(r.stat.spielarten)) stat.spielarten[art] = (stat.spielarten[art] || 0) + n;
      stat.ansagen += r.stat.ansagen;
      stat.absagen += r.stat.absagen;
      assert(r.steps < 80000);
    }
    assert(Object.keys(stat.spielarten).length >= 1, "Stufe " + stufe + " muss Spiele bestreiten");
    assert(stat.spielarten.normalspiel > 0, "Stufe " + stufe + " spielt Normalspiele");
    assert(stat.ansagen > 0, "Stufe " + stufe + " sagt Re oder Kontra an");
  }
});

test("Bot-Partien: Vielfalt über viele Seeds (Soli, Hochzeit, Ansagen, Absagen, Sonderpunkte) und Determinismus", () => {
  const alle = {};
  let ans = 0, abs = 0, sonder = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const r = botPartie("mittel", seed, 6);
    for (const [art, n] of Object.entries(r.stat.spielarten)) alle[art] = (alle[art] || 0) + n;
    ans += r.stat.ansagen; abs += r.stat.absagen; sonder += r.stat.sonder;
  }
  assert(alle.normalspiel > 0);
  assert((alle.trumpfsolo || 0) + (alle.farbsolo || 0) + (alle.bubensolo || 0) + (alle.damensolo || 0) + (alle.fleischlos || 0) > 0,
    "Bots müssen auch Soli spielen: " + JSON.stringify(alle));
  assert(alle.hochzeit > 0 || alle.stillesolo > 0, "Bots müssen Hochzeiten spielen: " + JSON.stringify(alle));
  assert(ans > 0, "Ansagen kommen vor");
  assert(sonder > 0, "Sonderpunkte kommen vor");
  const a = botPartie(["leicht", "mittel", "schwer", "mittel"], 77, 5);
  const b = botPartie(["leicht", "mittel", "schwer", "mittel"], 77, 5);
  assert.deepStrictEqual(a.st.verlauf, b.st.verlauf, "gleicher Seed, gleiche Partie");
  assert.deepStrictEqual(a.st.spieler.map((p) => p.gesamt), b.st.spieler.map((p) => p.gesamt));
  for (let i = 0; i < 4; i++) {
    const s = R.sicht(a.st, i);
    assert.strictEqual(s.sitz, i);
    assert.strictEqual(s.status, "finished");
  }
});

/* ------------------------------------------------------------- Bot-Taktik */
function sichtBasis(o) {
  const spieler = [0, 1, 2, 3].map((i) => ({
    sitz: i, name: "P" + i, bot: true, stufe: o.stufe || "mittel", gesamt: 0, rundenSiege: 0,
    punkte: 0, stiche: 0, handAnzahl: (o.hand || []).length, istGeber: i === 3, istVorhand: i === 0
  }));
  return Object.assign({
    sitz: 0, phase: "spiel", zug: 0, spielart: "normalspiel", trumpf: null,
    eigeneRolle: "re", partnerBekannt: [], gegnerBekannt: [], ansageOptionen: [],
    hand: [], erlaubt: [], stich: [], gespielt: [], spieler,
    letzterStich: null
  }, o);
}
function mitErlaubt(hand) { return Object.assign({ hand, erlaubt: hand.map((c) => c.id) }, {}); }

test("Bot-Taktik: Vorbehalt, Ansage und Absage richten sich nach Blatt und Rolle", () => {
  /* Starkes Solo-Blatt: zwei Dullen, vier Damen, drei Buben, zwei Karo-Asse. */
  const soloHand = [
    k("herz", 10, 1), k("herz", 10, 2),
    k("kreuz", 12, 1), k("kreuz", 12, 2), k("pik", 12, 1), k("herz", 12, 1),
    k("kreuz", 11, 1), k("kreuz", 11, 2), k("pik", 11, 1),
    k("karo", 14, 1), k("karo", 14, 2), k("karo", 10, 1)
  ];
  let w = B.vorbehaltWahl(sichtBasis({ phase: "vorbehalt", zug: 0, hand: soloHand }));
  assert.strictEqual(w.art, "vorbehalt");
  assert(R.SOLO_ARTEN.includes(w.spielart), "starkes Blatt sagt ein Solo an: " + JSON.stringify(w));
  /* Beide Kreuz-Damen, sonst schwaches Blatt: Hochzeit. */
  const hzHand = [
    k("kreuz", 12, 1), k("kreuz", 12, 2), k("kreuz", 9, 1), k("kreuz", 9, 2), k("kreuz", 10, 1), k("kreuz", 13, 1),
    k("pik", 9, 1), k("pik", 9, 2), k("pik", 10, 1), k("pik", 13, 1), k("herz", 9, 1), k("herz", 13, 1)
  ];
  w = B.vorbehaltWahl(sichtBasis({ phase: "vorbehalt", zug: 0, hand: hzHand }));
  assert.deepStrictEqual(w, { art: "vorbehalt", spielart: "hochzeit", trumpf: null });
  /* Schwaches Blatt: gesund. */
  const schwach = [
    k("kreuz", 9, 1), k("kreuz", 9, 2), k("pik", 9, 1), k("pik", 9, 2), k("herz", 9, 1), k("herz", 9, 2),
    k("karo", 9, 1), k("karo", 9, 2), k("kreuz", 10, 1), k("pik", 10, 1), k("herz", 13, 1), k("karo", 13, 1)
  ];
  w = B.vorbehaltWahl(sichtBasis({ phase: "vorbehalt", zug: 0, hand: schwach }));
  assert.deepStrictEqual(w, { art: "gesund" });
  /* Ansage: starkes Blatt sagt Re, schwaches nicht. */
  const stark = sichtBasis(Object.assign(mitErlaubt(soloHand), { ansageOptionen: ["re", "keine90"] }));
  assert.strictEqual(B.ansageWahl(stark), "re", "starkes Re-Blatt sagt Re an");
  const schwachS = sichtBasis(Object.assign(mitErlaubt(schwach), { ansageOptionen: ["kontra"] }));
  assert.strictEqual(B.ansageWahl(schwachS), null, "schwaches Blatt sagt nichts an");
  /* Absage: starkes Blatt sagt keine 90 ab, wenn die Partei angesagt hat. */
  for (const stufe of ["mittel", "schwer"]) {
    const s = sichtBasis(Object.assign(mitErlaubt(soloHand), { stufe, ansageOptionen: ["keine90"] }));
    assert.strictEqual(B.ansageWahl(s), "keine90", "starke Hand sagt keine 90 ab (" + stufe + ")");
  }
  const seicht = sichtBasis(Object.assign(mitErlaubt(schwach), { stufe: "leicht", ansageOptionen: ["keine90"] }));
  assert.strictEqual(B.ansageWahl(seicht), null, "leichte Stufe sagt keine Absage ab");
});

test("Bot-Taktik: Partner schonen und schmieren, Gegner stechen, keinen Fuchs auf einen Gegnerstich werfen", () => {
  /* Partner (Sitz 1) gewinnt mit der Dulle, Bot (Sitz 2) ist noch nicht letzter:
     niedrige Fehlkarte abwerfen statt Augen zu geben. */
  let s = mitErlaubt([k("kreuz", 10, 1), k("kreuz", 9, 2)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, eigeneRolle: "re", partnerBekannt: [1], gegnerBekannt: [0, 3],
    stich: [{ sitz: 0, karte: k("kreuz", 9, 1) }, { sitz: 1, karte: k("herz", 10, 1) }]
  }));
  let id = B.karteWaehlen(s);
  assert.strictEqual(id, "kreuz-9-2", "Partnerstich: keine Augen opfern, niedrig abwerfen");

  /* Letzter Spieler, Partner gewinnt: Augen schmieren. */
  s = mitErlaubt([k("kreuz", 10, 1), k("kreuz", 10, 2)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, eigeneRolle: "re", partnerBekannt: [1], gegnerBekannt: [0, 3],
    stich: [
      { sitz: 0, karte: k("kreuz", 9, 1) }, { sitz: 1, karte: k("herz", 10, 1) },
      { sitz: 3, karte: k("kreuz", 9, 2) }
    ]
  }));
  id = B.karteWaehlen(s);
  assert(/^kreuz-10-/.test(id), "letzter Spieler schmiert die Zehn zum Partner: " + id);

  /* Gegner bestimmt den Stich, wertvoller Stich: mit dem billigsten Gewinner stechen. */
  s = mitErlaubt([k("kreuz", 14, 1), k("kreuz", 9, 2)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, eigeneRolle: "re", partnerBekannt: [1], gegnerBekannt: [0, 3],
    stich: [{ sitz: 0, karte: k("kreuz", 10, 1) }]
  }));
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "kreuz-14-1", "10 Augen im Stich: mit dem Ass stechen");

  /* Gegner gewinnt mit der Dulle, wertloser Stich, Bot ohne Trumpf: niedrige
     Fehlkarte abwerfen, kein Ass und kein Fuchs. */
  s = mitErlaubt([k("kreuz", 14, 1), k("kreuz", 9, 1)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, eigeneRolle: "re", partnerBekannt: [1], gegnerBekannt: [0, 3],
    stich: [{ sitz: 0, karte: k("karo", 9, 1) }, { sitz: 1, karte: k("herz", 10, 1) }]
  }));
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "kreuz-9-1", "kein Gewinn möglich: niedrige Karte abwerfen");

  /* Fuchs nicht auf einen Gegnerstich werfen: wertloser Stich, Fuchs und
     niedrige Fehlkarte erlaubt → die niedrige Fehlkarte. */
  s = mitErlaubt([k("karo", 14, 1), k("herz", 9, 1)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, eigeneRolle: "re", partnerBekannt: [1], gegnerBekannt: [0, 3],
    stich: [{ sitz: 0, karte: k("kreuz", 9, 1) }]
  }));
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "herz-9-1", "eigenen Fuchs nicht auf einen Gegnerstich werfen");

  /* Soloist behandelt alle drei als Gegner und holt einen wertvollen Stich. */
  s = mitErlaubt([k("karo", 10, 1), k("herz", 9, 1)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 0, zug: 0, spielart: "trumpfsolo", eigeneRolle: "solo",
    partnerBekannt: [], gegnerBekannt: [1, 2, 3],
    hand: [k("karo", 10, 1), k("herz", 9, 1)],
    erlaubt: ["karo-10-1", "herz-9-1"],
    haende: [[k("karo", 10, 1), k("herz", 9, 1)]],
    stich: [{ sitz: 3, karte: k("karo", 12, 1) }, { sitz: 1, karte: k("kreuz", 14, 1) }, { sitz: 2, karte: k("pik", 9, 1) }]
  }));
  /* Sitz 0 ist nicht am Zug (Sitz 0 hat Sitz 3 ausgespielt) – als letzter
     Spieler mit trumpfendem Karo-10 gegen Kreuz-Ass: Karo-10 (Trumpf) gewinnt. */
  s.sitz = 0; s.zug = 0;
  /* Stich mit drei Karten neu aufbauen, damit Sitz 0 der vierte Spieler ist. */
  s.stich = [{ sitz: 3, karte: k("karo", 12, 1) }, { sitz: 1, karte: k("kreuz", 14, 1) }, { sitz: 2, karte: k("pik", 9, 1) }];
  s.erlaubt = ["karo-10-1"];
  s.hand = [k("karo", 10, 1)];
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "karo-10-1");

  /* Unklare Rolle (Hochzeit noch offen): kein großes Risiko, niedrig abwerfen. */
  s = mitErlaubt([k("kreuz", 14, 1), k("kreuz", 9, 1)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, spielart: "hochzeit", eigeneRolle: "unklar",
    partnerBekannt: [], gegnerBekannt: [],
    stich: [{ sitz: 0, karte: k("kreuz", 10, 1) }, { sitz: 1, karte: k("herz", 10, 1) }]
  }));
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "kreuz-9-1", "unklare Rolle wirft lieber niedrig ab");

  /* Unklare Rolle mit sicherer Gewinnkarte und 10 Augen im Stich: die 10
     Augen nimmt sie mit, statt abzuwerfen. */
  s = mitErlaubt([k("kreuz", 14, 1), k("kreuz", 9, 1)]);
  s = sichtBasis(Object.assign(s, {
    sitz: 2, zug: 2, spielart: "hochzeit", eigeneRolle: "unklar",
    partnerBekannt: [], gegnerBekannt: [],
    stich: [{ sitz: 0, karte: k("kreuz", 10, 1) }]
  }));
  id = B.karteWaehlen(s);
  assert.strictEqual(id, "kreuz-14-1", "unklare Rolle nimmt einen wertvollen Stich mit dem Ass");
});

/* ------------------------------------------------------------------ Ende */
console.log("\nBestanden: " + tests + " Prüfungen.");
