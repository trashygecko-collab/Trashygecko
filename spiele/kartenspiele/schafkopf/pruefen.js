/* Schafkopf – automatisierte Regel-, Bot- und Abrechnungsprüfungen (Node).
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
function neuesTestSpiel(opts) {
  return R.neuesSpiel(Object.assign({
    seed: 42, namen: ["Anna", "Ben", "Carl", "Dora"],
    bots: [false, true, true, true], stufen: "mittel", runden: 12
  }, opts || {}));
}
function setzeHaende(st, hands) {
  st.haende = hands.map((h) => R.kopiereKarten(h));
}
function handMit(cards) {
  const ids = new Set(cards.map((c) => c.id));
  const rest = R.neuesDeck().filter((c) => !ids.has(c.id));
  return cards.concat(rest.slice(0, 8 - cards.length)).map((c) => R.kopiereKarte(c));
}
/* Verteilt vorgegebene Karten auf vier Hände und füllt mit noch freien Karten
   auf acht Karten je Hand auf (alle 32 Karten bleiben verschieden). */
function setzeVerteilt(st, vorgaben) {
  const used = new Set(vorgaben.flat().map((c) => c.id));
  const rest = R.neuesDeck().filter((c) => !used.has(c.id)).map((c) => R.kopiereKarte(c));
  st.haende = [0, 1, 2, 3].map((s) => {
    const h = vorgaben[s].map((c) => R.kopiereKarte(c));
    while (h.length < 8) h.push(rest.shift());
    return h;
  });
  st.startHaende = st.haende.map((h) => R.kopiereKarten(h));
}
function alleIds(st) { return st.haende.flat().map((c) => c.id); }

/* ----------------------------------------------------------- Abrechnung */
/* Baut eine Rufspiel-Runde mit genau einem letzten Stich. Declarer ist Sitz 0,
   Partner Sitz 1. teamPunkte ist die Augenzahl von Declarer + Partner nach
   dem letzten Stich (11 Augen, wenn der Stich an die Spielerpartei geht). */
function stelleRufAbrechnung(o) {
  const st = neuesTestSpiel({ seed: o.seed || 1, runden: o.runden || 12 });
  st.phase = "spiel"; st.spielart = "rufspiel"; st.trumpf = "herz"; st.tout = false;
  st.declarer = 0; st.soloSitz = null;
  st.rufPartner = 1; st.rufFarbe = "eichel";
  st.rufSau = { farbe: "eichel", wert: 14, id: "eichel-14" };
  st.rufPartnerBekannt = true; st.eingepasst = false;
  st.stichNr = 8; st.stich = []; st.letzterStich = null; st.gespielt = [];
  st.stiche = (o.stiche || [4, 2, 1, 0]).slice();
  const siegerSitz = o.siegerSitz === undefined ? 0 : o.siegerSitz;
  st.zug = siegerSitz;
  const teamPunkte = o.teamPunkte === undefined ? 91 : o.teamPunkte;
  const finalPoints = 11;
  const finalPunkte = [teamPunkte, 0, 120 - teamPunkte, 0];
  st.punkte = finalPunkte.slice();
  st.punkte[siegerSitz] -= finalPoints;
  assert(st.punkte.every((p) => p >= 0), "Testaufbau: Punkte dürfen nicht negativ sein");
  st.haende = [[], [], [], []];
  const lowFarben = R.FARBEN.filter((f) => f !== "herz");
  let li = 0;
  for (let s = 0; s < 4; s++) {
    if (s === siegerSitz) st.haende[s] = [k("herz", 14)];
    else st.haende[s] = [k(lowFarben[li++], 7)];
  }
  const sieger = teamPunkte >= 61 ? [0, 1] : [2, 3];
  const losSeat = sieger.indexOf(0) >= 0 ? 2 : 0;
  st.startHaende = [[k("herz", 7)], [k("herz", 8)], [k("herz", 9)], [k("herz", 10)]];
  st.startHaende[losSeat] = [k("eichel", 12)];
  return st;
}
function letztenStichSpielen(st) {
  const leader = st.zug;
  for (let i = 0; i < 4; i++) {
    const seat = (leader + i) % 4;
    const res = R.karteSpielen(st, seat, st.haende[seat][0].id);
    assert(res.ok, "Zug muss erlaubt sein: " + JSON.stringify(res));
  }
}
function stelleSoloAbrechnung(o) {
  const art = o.spielart || "solo";
  const st = neuesTestSpiel({ seed: o.seed || 1, runden: o.runden || 12 });
  st.phase = "spiel"; st.spielart = art; st.tout = art === "tout";
  st.trumpf = o.trumpf || "eichel"; st.declarer = 0; st.soloSitz = 0;
  st.rufPartner = null; st.rufFarbe = null; st.rufSau = null; st.rufPartnerBekannt = false;
  st.eingepasst = false;
  st.stichNr = 8; st.stich = []; st.letzterStich = null; st.gespielt = [];
  st.stiche = (o.stiche || [3, 2, 2, 0]).slice();
  const siegerSitz = o.gewinnerSitz === undefined ? 0 : o.gewinnerSitz;
  st.zug = siegerSitz;
  const declarerPunkte = o.declarerPunkte === undefined ? 91 : o.declarerPunkte;
  const finalPoints = 11;
  st.punkte = [declarerPunkte, 0, 120 - declarerPunkte, 0];
  st.punkte[siegerSitz] -= finalPoints;
  assert(st.punkte.every((p) => p >= 0), "Testaufbau: Punkte dürfen nicht negativ sein");
  st.haende = [[], [], [], []];
  const lowFarben = R.FARBEN.filter((f) => f !== st.trumpf);
  let li = 0;
  for (let s = 0; s < 4; s++) {
    if (s === siegerSitz) st.haende[s] = [k(st.trumpf, 14)];
    else st.haende[s] = [k(lowFarben[li++], 7)];
  }
  const losSeat = declarerPunkte >= 61 ? 1 : 0;
  st.startHaende = [[k("herz", 7)], [k("herz", 8)], [k("herz", 9)], [k("herz", 10)]];
  st.startHaende[losSeat] = [k("eichel", 12)];
  return st;
}

/* ----------------------------------------------------------------- Deck */
test("Deck: 32 Karten, 4 Farben × 8 Werte, Summe 120 Augen", () => {
  const d = R.neuesDeck();
  assert.strictEqual(d.length, 32);
  assert.strictEqual(new Set(d.map((c) => c.id)).size, 32);
  assert.strictEqual(d.reduce((s, c) => s + R.kartenWert(c), 0), 120);
  for (const f of R.FARBEN) assert.strictEqual(d.filter((c) => c.farbe === f).length, 8);
  assert.strictEqual(R.kartenWert(k("eichel", 14)), 11);
  assert.strictEqual(R.kartenWert(k("gras", 10)), 10);
  assert.strictEqual(R.kartenWert(k("herz", 13)), 4);
  assert.strictEqual(R.kartenWert(k("schellen", 12)), 3);
  assert.strictEqual(R.kartenWert(k("eichel", 11)), 2);
  assert.strictEqual(R.kartenWert(k("herz", 9)), 0);
  assert.strictEqual(R.kartenWert(k("gras", 7)), 0);
  assert.strictEqual(R.kartenWert(k("schellen", 8)), 0);
});

test("Geben: 8 Karten je Spieler, alle 32 verschieden, Vorhand und Geber, Seed deterministisch", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const st = R.neuesSpiel({ seed, namen: ["A", "B", "C", "D"], bots: [false, true, true, true] });
    assert.strictEqual(st.phase, "bieten");
    assert.strictEqual(st.haende.length, 4);
    for (const h of st.haende) assert.strictEqual(h.length, 8);
    assert.strictEqual(new Set(alleIds(st)).size, 32);
    assert.strictEqual(st.vorhand, (st.geber + 1) % 4);
    assert.strictEqual(st.zug, st.vorhand);
    assert.strictEqual(st.gespielteRunden, 0);
    assert.strictEqual(st.runde, 1);
    assert.strictEqual(st.rundenZiel, 12);
  }
  const a = R.neuesSpiel({ seed: 123 });
  const b = R.neuesSpiel({ seed: 123 });
  const c = R.neuesSpiel({ seed: 124 });
  assert.deepStrictEqual(a.haende, b.haende);
  assert.notDeepStrictEqual(a.haende, c.haende);
  assert.strictEqual(a.rundenZiel, 12);
  assert.strictEqual(R.neuesSpiel({ seed: 1, runden: 6 }).rundenZiel, 6);
  assert.strictEqual(R.neuesSpiel({ seed: 1, runden: 24 }).rundenZiel, 24);
});

test("Sicht verrät keine fremden Hände, keinen Partner und keine interne Sau", () => {
  const st = neuesTestSpiel({ seed: 7 });
  const s = R.sicht(st, 0);
  assert.strictEqual(s.sitz, 0);
  assert.strictEqual(s.hand.length, 8);
  assert.strictEqual(s.zug, 0);
  const json = JSON.stringify(s);
  for (let i = 1; i < 4; i++) {
    for (const c of st.haende[i]) assert(!json.includes('"' + c.id + '"'), "fremde Karte " + c.id + " in Sicht");
    assert.strictEqual(s.spieler[i].handAnzahl, 8);
  }
  assert.strictEqual(s.eigeneRolle, null);
  assert.strictEqual(s.rufPartner, null);
});

/* --------------------------------------------------------------- Trumpf */
test("Rufspiel: Ober > Unter > Herz, richtige Reihenfolge und Nicht-Trumpf-Ränge", () => {
  const folge = [
    k("eichel", 12), k("gras", 12), k("herz", 12), k("schellen", 12),
    k("eichel", 11), k("gras", 11), k("herz", 11), k("schellen", 11),
    k("herz", 14), k("herz", 10), k("herz", 13), k("herz", 9), k("herz", 8), k("herz", 7)
  ];
  for (const c of folge) assert(R.istTrumpf(c, "rufspiel", "herz"), R.kartenName(c) + " muss Trumpf sein");
  for (let i = 0; i + 1 < folge.length; i++) {
    assert(R.kartenRang(folge[i], "rufspiel", "herz") > R.kartenRang(folge[i + 1], "rufspiel", "herz"),
      R.kartenName(folge[i]) + " muss vor " + R.kartenName(folge[i + 1]) + " stehen");
  }
  assert(!R.istTrumpf(k("eichel", 10), "rufspiel", "herz"));
  assert(!R.istTrumpf(k("eichel", 14), "rufspiel", "herz"));
  const nicht = [k("eichel", 14), k("eichel", 10), k("eichel", 13), k("eichel", 9), k("eichel", 8), k("eichel", 7)];
  for (const c of nicht) assert(!R.istTrumpf(c, "rufspiel", "herz"));
  for (let i = 0; i + 1 < nicht.length; i++) {
    assert(R.kartenRang(nicht[i], "rufspiel", "herz") > R.kartenRang(nicht[i + 1], "rufspiel", "herz"));
  }
  assert(R.kartenRang(k("eichel", 12), "rufspiel", "herz") > R.kartenRang(k("eichel", 14), "rufspiel", "herz"),
    "Ober schlägt jede Fehlfarbe");
});

test("Wenz: nur die vier Unter sind Trumpf, Ober zählen als Farbe", () => {
  for (const f of R.FARBEN) assert(R.istTrumpf(k(f, 11), "wenz", null), f + "-Unter");
  for (const f of R.FARBEN) {
    assert(!R.istTrumpf(k(f, 12), "wenz", null), f + "-Ober ist kein Trumpf");
    assert(!R.istTrumpf(k(f, 14), "wenz", null));
  }
  const unter = [k("eichel", 11), k("gras", 11), k("herz", 11), k("schellen", 11)];
  for (let i = 0; i + 1 < unter.length; i++) {
    assert(R.kartenRang(unter[i], "wenz", null) > R.kartenRang(unter[i + 1], "wenz", null));
  }
  const nicht = [k("herz", 14), k("herz", 10), k("herz", 13), k("herz", 12), k("herz", 9), k("herz", 8), k("herz", 7)];
  for (let i = 0; i + 1 < nicht.length; i++) {
    assert(R.kartenRang(nicht[i], "wenz", null) > R.kartenRang(nicht[i + 1], "wenz", null));
  }
  assert(R.kartenRang(k("eichel", 11), "wenz", null) > R.kartenRang(k("eichel", 14), "wenz", null));
});

test("Farbsolo und Tout: Ober, Unter und gewählte Farbe als Trumpf", () => {
  for (const art of ["solo", "tout"]) {
    for (const f of ["eichel", "gras", "herz", "schellen"]) {
      const trumpf = f;
      const folge = [
        k("eichel", 12), k("gras", 12), k("herz", 12), k("schellen", 12),
        k("eichel", 11), k("gras", 11), k("herz", 11), k("schellen", 11),
        k(f, 14), k(f, 10), k(f, 13), k(f, 9), k(f, 8), k(f, 7)
      ];
      for (const c of folge) assert(R.istTrumpf(c, art, trumpf), art + " " + trumpf + ": " + c.id);
      for (let i = 0; i + 1 < folge.length; i++) {
        assert(R.kartenRang(folge[i], art, trumpf) > R.kartenRang(folge[i + 1], art, trumpf));
      }
      const andere = R.FARBEN.find((x) => x !== f);
      assert(!R.istTrumpf(k(andere, 14), art, trumpf));
      assert(!R.istTrumpf(k(andere, 10), art, trumpf));
    }
  }
  assert(R.istTrumpf(k("herz", 14), "solo", "herz"));
  assert(!R.istTrumpf(k("herz", 14), "solo", "gras"));
  assert(R.kartenRang(k("herz", 12), "solo", "gras") > R.kartenRang(k("gras", 14), "solo", "gras"));
});

/* ---------------------------------------------------------------- Bieten */
test("Bieten: Reihenfolge, alle weiter = eingepasst, nächste Runde ohne Rundenwechsel", () => {
  const st = neuesTestSpiel({ seed: 1 });
  assert.strictEqual(st.zug, 0);
  assert(!R.bieten(st, 1, "wenz").ok, "falscher Sitz");
  assert(!R.sauWaehlen(st, 0, "eichel").ok, "falsche Phase");
  assert(!R.karteSpielen(st, 0, st.haende[0][0].id).ok, "falsche Phase");
  assert(R.weiter(st, 0).ok);
  assert.strictEqual(st.zug, 1);
  assert(!R.weiter(st, 0).ok);
  assert(R.weiter(st, 1).ok);
  assert(R.weiter(st, 2).ok);
  assert.strictEqual(st.zug, 3);
  const res = R.weiter(st, 3);
  assert(res.ok && res.eingepasst === true);
  assert.strictEqual(st.phase, "runde");
  assert.strictEqual(st.eingepasst, true);
  assert(st.ergebnis.eingepasst);
  assert.strictEqual(st.ergebnis.gesamt.reduce((a, b) => a + b, 0), 0);
  assert.strictEqual(st.gespielteRunden, 0);
  const handVorher = JSON.stringify(st.haende);
  assert(R.naechsteRunde(st).ok);
  assert.strictEqual(st.phase, "bieten");
  assert.strictEqual(st.eingepasst, false);
  assert.strictEqual(st.geber, 0);
  assert.strictEqual(st.vorhand, 1);
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.runde, 1, "eingepasste Runde zählt nicht als gespielte Runde");
  assert.notStrictEqual(JSON.stringify(st.haende), handVorher);
  assert.strictEqual(st.spieler[0].gesamt, 0);
});

test("Bieten: Rufspiel, Wenz, Farbsolo und Tout müssen den bisherigen Höchststand überbieten", () => {
  const st = neuesTestSpiel({ seed: 3 });
  setzeHaende(st, [
    handMit([k("eichel", 7), k("gras", 7), k("herz", 7), k("schellen", 7), k("eichel", 8), k("gras", 8), k("herz", 8), k("schellen", 8)]),
    handMit([k("eichel", 14), k("gras", 9), k("herz", 9), k("schellen", 9), k("eichel", 13), k("gras", 13), k("herz", 13), k("schellen", 13)]),
    handMit([k("eichel", 10), k("gras", 10), k("herz", 10), k("schellen", 10), k("eichel", 9), k("gras", 9), k("herz", 9), k("schellen", 9)]),
    handMit([k("eichel", 14), k("gras", 14), k("herz", 14), k("schellen", 14), k("eichel", 7), k("gras", 7), k("herz", 7), k("schellen", 7)])
  ]);
  assert(!R.bieten(st, 0, "quatsch").ok);
  assert(!R.bieten(st, 1, "solo").ok, "falscher Sitz");
  assert(R.bieten(st, 0, "rufspiel").ok);
  assert.strictEqual(st.zug, 1);
  assert(!R.bieten(st, 1, "rufspiel").ok, "gleicher Rang muss weiter sagen");
  assert(R.bieten(st, 1, "wenz").ok);
  assert.strictEqual(st.zug, 2);
  assert(!R.bieten(st, 2, "rufspiel").ok, "niedriger als Wenz");
  assert(!R.bieten(st, 2, "wenz").ok, "gleicher Rang");
  assert(!R.bieten(st, 2, "solo", "quatsch").ok);
  assert(!R.bieten(st, 2, "solo", null).ok);
  assert(R.bieten(st, 2, "solo", "herz").ok);
  assert.strictEqual(st.zug, 3);
  assert(!R.bieten(st, 3, "solo", "herz").ok, "gleicher Rang");
  assert(R.bieten(st, 3, "tout", "eichel").ok);
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.declarer, 3);
  assert.strictEqual(st.spielart, "tout");
  assert.strictEqual(st.tout, true);
  assert.strictEqual(st.trumpf, "eichel");
  assert.strictEqual(st.zug, st.vorhand);
});

test("Bieten: gleicher Rang entscheidet für den früheren Sitz (kein Überbieten möglich)", () => {
  const st = neuesTestSpiel({ seed: 4 });
  assert(R.weiter(st, 0).ok);
  assert(R.bieten(st, 1, "wenz").ok);
  assert(!R.bieten(st, 2, "wenz").ok);
  assert(R.weiter(st, 2).ok);
  assert(R.weiter(st, 3).ok);
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.declarer, 1);
  assert.strictEqual(st.spielart, "wenz");
  assert.strictEqual(st.trumpf, null);
  assert.strictEqual(st.zug, st.vorhand);
});

test("Bieten: ungültige Ansagen werden abgelehnt (keine rufbare Sau, fehlende Trumpffarbe)", () => {
  const st = neuesTestSpiel({ seed: 5 });
  setzeHaende(st, [
    handMit([k("eichel", 14), k("gras", 14), k("schellen", 14), k("eichel", 7), k("gras", 7), k("schellen", 7), k("herz", 7), k("herz", 8)]),
    handMit([]), handMit([]), handMit([])
  ]);
  assert.deepStrictEqual(R.rufOptionen(st.haende[0]), []);
  assert(!R.bieten(st, 0, "rufspiel").ok);

  const st2 = neuesTestSpiel({ seed: 6 });
  const ohneSchellen = [];
  for (let w = 7; w <= 13; w++) ohneSchellen.push(k("eichel", w));
  ohneSchellen.push(k("herz", 7));
  setzeHaende(st2, [handMit(ohneSchellen), handMit([]), handMit([]), handMit([])]);
  assert.deepStrictEqual(R.rufOptionen(st2.haende[0]), ["eichel"]);
  assert(!R.bieten(st2, 0, "solo", "schellen").ok);
  assert(R.bieten(st2, 0, "solo", "eichel").ok);
});

test("Rufspiel: Sau rufen, Partner bestimmen, Sau-Zugeben und Geheimhaltung", () => {
  const st = neuesTestSpiel({ seed: 2 });
  setzeVerteilt(st, [
    [k("eichel", 7), k("gras", 7), k("herz", 7), k("schellen", 7), k("eichel", 8), k("gras", 8), k("herz", 8), k("gras", 14)],
    [k("gras", 9), k("herz", 9), k("schellen", 9), k("eichel", 9), k("gras", 13), k("herz", 13), k("schellen", 13), k("eichel", 13)],
    [k("eichel", 14), k("eichel", 10), k("herz", 10), k("schellen", 10), k("eichel", 11), k("gras", 12), k("herz", 11), k("schellen", 11)],
    [k("gras", 10), k("gras", 11), k("herz", 12), k("schellen", 12), k("eichel", 12), k("herz", 14), k("schellen", 14), k("schellen", 8)]
  ]);
  assert(R.bieten(st, 0, "rufspiel").ok);
  assert(R.weiter(st, 1).ok);
  assert(R.weiter(st, 2).ok);
  assert(R.weiter(st, 3).ok);
  assert.strictEqual(st.phase, "sauWahl");
  assert.strictEqual(st.declarer, 0);
  assert.strictEqual(st.zug, 0);
  assert.strictEqual(st.spielart, "rufspiel");
  assert.strictEqual(st.trumpf, "herz");
  assert(!R.sauWaehlen(st, 1, "eichel").ok, "nur Declarer ruft");
  assert(!R.sauWaehlen(st, 0, "herz").ok, "Herz ist nicht rufbar");
  assert(!R.sauWaehlen(st, 0, "gras").ok, "Declarer hält die Gras-Sau selbst");
  assert(R.sauWaehlen(st, 0, "eichel").ok);
  assert.strictEqual(st.phase, "spiel");
  assert.strictEqual(st.zug, st.vorhand);
  assert.strictEqual(st.rufFarbe, "eichel");
  assert.strictEqual(st.rufPartner, 2);
  assert.strictEqual(st.rufPartnerBekannt, false);
  assert.strictEqual(st.rufSau.id, "eichel-14");

  const d = R.sicht(st, 0), p = R.sicht(st, 2), g1 = R.sicht(st, 1), g2 = R.sicht(st, 3);
  assert.strictEqual(d.eigeneRolle, "spieler");
  assert.strictEqual(d.rufPartner, null, "Declarer kennt den Partner noch nicht");
  assert.deepStrictEqual(d.teamBekannt, []);
  assert.strictEqual(p.eigeneRolle, "spieler");
  assert.strictEqual(p.rufPartner, 2);
  assert.deepStrictEqual(p.teamBekannt, [0]);
  assert.strictEqual(g1.eigeneRolle, "gegner");
  assert.strictEqual(g1.rufPartner, null);
  assert.deepStrictEqual(g1.teamBekannt, []);
  assert.strictEqual(g2.rufPartner, null);
  for (const s of [d, p, g1, g2]) {
    const js = JSON.stringify(s);
    for (let i = 0; i < 4; i++) {
      for (const c of st.haende[i]) {
        if (i !== s.sitz && c.id !== st.rufSau.id) {
          assert(!js.includes('"' + c.id + '"'), "fremde Karte " + c.id + " in Sicht von " + s.sitz);
        }
      }
    }
  }
  assert(!JSON.stringify(g1).includes('"rufPartner":2'), "Partner darf nicht durchsickern");
});

test("Rufspiel: gerufene Sau wird beim Anspielen ihrer Farbe zugegeben und danach aufgedeckt", () => {
  const st = neuesTestSpiel({ seed: 2 });
  setzeHaende(st, [
    handMit([k("gras", 7), k("herz", 8), k("schellen", 8), k("eichel", 8), k("gras", 8), k("herz", 9), k("schellen", 9), k("eichel", 9)]),
    handMit([k("gras", 8), k("herz", 10), k("schellen", 10), k("eichel", 10), k("gras", 10), k("herz", 13), k("schellen", 13), k("eichel", 13)]),
    handMit([k("eichel", 14), k("eichel", 11), k("gras", 14), k("herz", 11), k("schellen", 11), k("eichel", 12), k("gras", 12), k("herz", 12)]),
    handMit([k("schellen", 7), k("eichel", 7), k("gras", 9), k("herz", 7), k("schellen", 11), k("herz", 14), k("schellen", 12), k("gras", 13)])
  ]);
  assert(R.bieten(st, 0, "rufspiel").ok);
  assert(R.weiter(st, 1).ok && R.weiter(st, 2).ok && R.weiter(st, 3).ok);
  assert(R.sauWaehlen(st, 0, "eichel").ok);
  assert.strictEqual(st.rufPartner, 2);
  st.phase = "spiel"; st.zug = 0; st.stichNr = 1; st.stich = []; st.punkte = [0, 0, 0, 0]; st.stiche = [0, 0, 0, 0]; st.gespielt = [];
  setzeHaende(st, [
    [k("eichel", 7)],
    [k("eichel", 8)],
    [k("eichel", 14)],
    [k("eichel", 9)]
  ]);
  assert(R.karteSpielen(st, 0, "eichel-7").ok);
  assert(R.karteSpielen(st, 1, "eichel-8").ok);
  assert.deepStrictEqual(R.erlaubteKarten(st, 2), ["eichel-14"], "Sau muss zugegeben werden");
  assert(R.karteSpielen(st, 2, "eichel-14").ok);
  assert.strictEqual(st.rufPartnerBekannt, false, "noch ist der Stich nicht zu Ende");
  assert(R.karteSpielen(st, 3, "eichel-9").ok);
  assert.strictEqual(st.rufPartnerBekannt, true);
  assert.strictEqual(st.punkte[2], 11);
  assert.strictEqual(st.zug, 2);
  for (const s of [0, 1, 2, 3]) assert.strictEqual(R.sicht(st, s).rufPartner, 2);
  assert.deepStrictEqual(R.sicht(st, 0).teamBekannt, [2]);
  assert.deepStrictEqual(R.sicht(st, 1).teamBekannt, [3]);
  assert.deepStrictEqual(R.sicht(st, 2).teamBekannt, [0]);
  assert.deepStrictEqual(R.sicht(st, 3).teamBekannt, [1]);
});

test("Rufspiel: Partner darf die gerufene Sau nicht auf eine andere Farbe abwerfen", () => {
  const st = neuesTestSpiel({ seed: 12 });
  st.phase = "spiel"; st.spielart = "rufspiel"; st.trumpf = "herz";
  st.declarer = 0; st.rufPartner = 2; st.rufFarbe = "eichel"; st.rufPartnerBekannt = false;
  st.stichNr = 1; st.zug = 2;
  st.stich = [{ sitz: 0, karte: k("gras", 7) }];
  st.haende[2] = [k("eichel", 14), k("eichel", 9), k("herz", 7), k("schellen", 7)];
  let erlaubt = R.erlaubteKarten(st, 2);
  assert(!erlaubt.includes("eichel-14"), "Sau nicht auf Gras abwerfen");
  assert(erlaubt.includes("eichel-9") && erlaubt.includes("herz-7") && erlaubt.includes("schellen-7"));
  st.stich = [{ sitz: 0, karte: k("eichel", 8) }];
  erlaubt = R.erlaubteKarten(st, 2);
  assert.deepStrictEqual(erlaubt, ["eichel-14"], "Ruffarbe angespielt: Sau zugeben");
  st.stichNr = 8;
  st.stich = [{ sitz: 0, karte: k("gras", 7) }];
  erlaubt = R.erlaubteKarten(st, 2);
  assert(erlaubt.includes("eichel-14"), "Im letzten Stich darf die Sau abgeworfen werden");
});

/* ------------------------------------------------------------- Stiche */
test("Bedienpflicht: Farbe und Trumpf, keine Trumpfpflicht bei fehlender Farbe", () => {
  function spielMit(hand, stich, spielart, trumpf, zug) {
    const st = neuesTestSpiel({ seed: 9 });
    st.phase = "spiel"; st.zug = zug === undefined ? 1 : zug;
    st.declarer = 0; st.spielart = spielart; st.trumpf = trumpf;
    st.stich = stich; st.stichNr = 1;
    st.haende = [[], hand, [], []];
    return st;
  }
  const leadEichel7 = [{ sitz: 0, karte: k("eichel", 7) }];
  let st = spielMit([k("eichel", 8), k("herz", 14), k("eichel", 12), k("gras", 7)], leadEichel7, "rufspiel", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["eichel-8"], "Eichel Ober ist Trumpf, keine Eichel-Farbe");
  st = spielMit([k("herz", 14), k("eichel", 12), k("gras", 7)], leadEichel7, "rufspiel", "herz");
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 3, "keine Trumpfpflicht bei fehlender Farbe");
  const leadHerzA = [{ sitz: 0, karte: k("herz", 14) }];
  st = spielMit([k("eichel", 12), k("herz", 7), k("gras", 7)], leadHerzA, "rufspiel", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1).slice().sort(), ["eichel-12", "herz-7"].sort());
  st = spielMit([k("gras", 7), k("eichel", 14)], leadHerzA, "rufspiel", "herz");
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 2, "kein Trumpf: jede Karte");
  /* Wenz: Eichel-Unter ist Trumpf, also keine Eichel-Farbe */
  st = spielMit([k("eichel", 8), k("eichel", 11), k("gras", 7)], leadEichel7, "wenz", null);
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["eichel-8"]);
  st = spielMit([k("eichel", 11), k("gras", 7)], leadEichel7, "wenz", null);
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 2, "keine Trumpfpflicht im Wenz");
  /* Farbsolo: Trumpffarbe zählt als Trumpf */
  const leadGras7 = [{ sitz: 0, karte: k("gras", 7) }];
  st = spielMit([k("gras", 8), k("herz", 14), k("herz", 7)], leadGras7, "solo", "herz");
  assert.deepStrictEqual(R.erlaubteKarten(st, 1), ["gras-8"]);
  st = spielMit([k("herz", 14), k("eichel", 14)], leadGras7, "solo", "herz");
  assert.strictEqual(R.erlaubteKarten(st, 1).length, 2, "keine Trumpfpflicht im Solo");
  /* unerlaubte Karte wird abgelehnt */
  st = spielMit([k("eichel", 8), k("herz", 14)], leadEichel7, "rufspiel", "herz");
  const res = R.karteSpielen(st, 1, "herz-14");
  assert(!res.ok && /Bedien|Trumpf/.test(res.fehler));
  assert(!R.karteSpielen(st, 1, "gras-7").ok, "Karte nicht auf der Hand");
});

test("Stichgewinner: Trumpf sticht, höchster Trumpf gewinnt, Fehlfarbe verliert", () => {
  const s1 = [{ sitz: 0, karte: k("eichel", 14) }, { sitz: 1, karte: k("herz", 7) }, { sitz: 2, karte: k("herz", 8) }, { sitz: 3, karte: k("eichel", 10) }];
  assert.strictEqual(R.stichGewinner(s1, "rufspiel", "herz"), 2, "Herz 8 (Trumpf) schlägt Eichel A");
  const s2 = [{ sitz: 0, karte: k("herz", 14) }, { sitz: 1, karte: k("herz", 10) }, { sitz: 2, karte: k("herz", 13) }, { sitz: 3, karte: k("eichel", 14) }];
  assert.strictEqual(R.stichGewinner(s2, "rufspiel", "herz"), 0, "Herz A > Herz 10 > Herz K (Eichel A ist Fehlfarbe)");
  assert.strictEqual(R.stichGewinner(s2, "wenz", null), 0, "Wenz: Herz A ist Farbe und gewinnt gegen Herz 10/Herz K");
  const s2b = [{ sitz: 0, karte: k("herz", 14) }, { sitz: 1, karte: k("herz", 10) }, { sitz: 2, karte: k("herz", 13) }, { sitz: 3, karte: k("eichel", 12) }];
  assert.strictEqual(R.stichGewinner(s2b, "rufspiel", "herz"), 3, "Eichel Ober schlägt Herz A");
  /* Wenz: nur Unter trumpft */
  const s3 = [{ sitz: 0, karte: k("herz", 14) }, { sitz: 1, karte: k("herz", 10) }, { sitz: 2, karte: k("gras", 11) }, { sitz: 3, karte: k("eichel", 11) }];
  assert.strictEqual(R.stichGewinner(s3, "wenz", null), 3, "Eichel-Unter > Gras-Unter");
  /* Fehlfarbe sticht nicht */
  const s4 = [{ sitz: 0, karte: k("eichel", 14) }, { sitz: 1, karte: k("gras", 14) }, { sitz: 2, karte: k("eichel", 10) }, { sitz: 3, karte: k("schellen", 14) }];
  assert.strictEqual(R.stichGewinner(s4, "rufspiel", "herz"), 0, "Eichel A vor Eichel 10 (Trumpf fehlt)");
  /* Farbsolo: gewählte Farbe trumpft */
  const s5 = [{ sitz: 0, karte: k("eichel", 14) }, { sitz: 1, karte: k("gras", 7) }, { sitz: 2, karte: k("gras", 10) }, { sitz: 3, karte: k("herz", 12) }];
  assert.strictEqual(R.stichGewinner(s5, "solo", "gras"), 3, "Herz-Ober ist Trumpf im Solo");
  assert.strictEqual(R.stichGewinner(s5, "solo", "herz"), 3, "Herz-Ober Trumpf");
});

test("Stich spielen: Karten verlassen die Hand, Punkte und Stiche werden gebucht, Gewinner spielt aus", () => {
  const st = neuesTestSpiel({ seed: 11 });
  st.phase = "spiel"; st.spielart = "rufspiel"; st.trumpf = "herz";
  st.declarer = 0; st.zug = 0; st.stich = []; st.stichNr = 1;
  st.stiche = [0, 0, 0, 0]; st.punkte = [0, 0, 0, 0]; st.gespielt = []; st.stich = [];
  setzeHaende(st, [
    [k("eichel", 14), k("eichel", 7)],
    [k("eichel", 10), k("herz", 7)],
    [k("eichel", 13), k("eichel", 8)],
    [k("eichel", 9), k("gras", 7)]
  ]);
  st.haende = [[k("eichel", 14), k("eichel", 7)], [k("eichel", 10), k("herz", 7)], [k("eichel", 13), k("eichel", 8)], [k("eichel", 9), k("gras", 7)]];
  st.haende[1] = [k("eichel", 10), k("herz", 7)];
  for (const h of st.haende) assert.strictEqual(h.length, 2);
  assert(!R.karteSpielen(st, 1, "eichel-10").ok, "falscher Sitz");
  assert(R.karteSpielen(st, 0, "eichel-14").ok);
  assert.strictEqual(st.zug, 1);
  assert(R.karteSpielen(st, 1, "eichel-10").ok);
  assert.strictEqual(st.haende[1].length, 1);
  assert(R.karteSpielen(st, 2, "eichel-13").ok);
  assert(R.karteSpielen(st, 3, "eichel-9").ok);
  assert.strictEqual(st.stich.length, 0);
  assert.strictEqual(st.stiche[0], 1);
  assert.strictEqual(st.punkte[0], 11 + 10 + 4 + 0);
  assert.strictEqual(st.zug, 0, "Stichgewinner spielt aus");
  assert.strictEqual(st.letzterStich.gewinner, 0);
  assert.strictEqual(st.letzterStich.punkte, 25);
  assert.strictEqual(st.gespielt.length, 4);
});

/* ------------------------------------------------------------ Abrechnung */
test("Rufspiel-Abrechnung: 61 Augen gewinnen, 60 verlieren, Schneider und Laufende", () => {
  let st = stelleRufAbrechnung({ teamPunkte: 60, siegerSitz: 0, stiche: [4, 2, 1, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false, "60 Augen reichen nicht");
  assert.strictEqual(st.ergebnis.spielerPunkte, 60);
  assert.strictEqual(st.ergebnis.gegnerPunkte, 60);
  assert.strictEqual(st.ergebnis.schneider, false);
  assert.strictEqual(st.ergebnis.schwarz, false);
  assert.strictEqual(st.ergebnis.tarif, 1);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-1, -1, 1, 1]);
  assert.strictEqual(st.ergebnis.abrechnung.reduce((a, b) => a + b, 0), 0);

  st = stelleRufAbrechnung({ teamPunkte: 61, siegerSitz: 0, stiche: [4, 2, 1, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true, "61 Augen gewinnen");
  assert.strictEqual(st.ergebnis.spielerPunkte, 61);
  assert.strictEqual(st.ergebnis.schneider, false);
  assert.strictEqual(st.ergebnis.schwarz, false);
  assert.strictEqual(st.ergebnis.tarif, 1);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [1, 1, -1, -1]);

  st = stelleRufAbrechnung({ teamPunkte: 90, siegerSitz: 0, stiche: [4, 2, 1, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.schneider, false, "90 Augen sind noch kein Schneider");
  assert.strictEqual(st.ergebnis.tarif, 1);

  st = stelleRufAbrechnung({ teamPunkte: 91, siegerSitz: 0, stiche: [4, 2, 1, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.schneider, true, "ab 91 Augen Schneider");
  assert.strictEqual(st.ergebnis.schwarz, false);
  assert.strictEqual(st.ergebnis.tarif, 2);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [2, 2, -2, -2]);

  st = stelleRufAbrechnung({ teamPunkte: 30, siegerSitz: 2, stiche: [3, 1, 3, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.spielerPunkte, 30);
  assert.strictEqual(st.ergebnis.gegnerPunkte, 90);
  assert.strictEqual(st.ergebnis.schneider, true, "Gegnerschaft ab 90 Augen Schneider");
  assert.strictEqual(st.ergebnis.tarif, 2);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-2, -2, 2, 2]);
});

test("Rufspiel-Abrechnung: Schwarz, Tout, Laufende und Gesamtstand", () => {
  /* Schwarz: Siegerpartei holt alle 8 Stiche */
  let st = stelleRufAbrechnung({ teamPunkte: 100, siegerSitz: 0, stiche: [7, 0, 0, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.schneider, true);
  assert.strictEqual(st.ergebnis.schwarz, true);
  assert.strictEqual(st.ergebnis.spielerStiche, 8);
  assert.strictEqual(st.ergebnis.gegnerStiche, 0);
  assert.strictEqual(st.ergebnis.tarif, 1 + 1 + 2, "Grundwert 1 + Schneider 1 + Schwarz 2");
  assert.deepStrictEqual(st.ergebnis.abrechnung, [4, 4, -4, -4]);
  assert.deepStrictEqual(st.ergebnis.gesamt, [4, 4, -4, -4]);
  assert.strictEqual(st.gespielteRunden, 1);
  assert.strictEqual(st.phase, "runde");
  assert.strictEqual(st.verlauf.length, 1);
  assert(st.verlauf[0].text.includes("Rufspiel"));
  assert(st.verlauf[0].text.includes("Schneider"));
  assert(st.verlauf[0].text.includes("Schwarz"));

  /* Laufende zählen nur für die Siegerpartei, Mindestzahl 3 beim Rufspiel */
  st = stelleRufAbrechnung({ teamPunkte: 70, siegerSitz: 0, stiche: [4, 2, 1, 0] });
  st.startHaende = [
    [k("eichel", 12), k("gras", 12), k("herz", 12), k("schellen", 12)],
    [k("herz", 7)], [k("herz", 8)], [k("herz", 9)]
  ];
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.laufende, 4);
  assert.strictEqual(st.ergebnis.tarif, 1 + 4);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [5, 5, -5, -5]);

  /* Tout: alle 8 Stiche nötig, Solo-Auszahlung 3×Tarif, andere je 1×Tarif */
  st = stelleSoloAbrechnung({ spielart: "tout", trumpf: "eichel", declarerPunkte: 120, gewinnerSitz: 0, stiche: [7, 0, 0, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true, "Tout mit allen 8 Stichen gewonnen");
  assert.strictEqual(st.ergebnis.spielerStiche, 8);
  assert.strictEqual(st.ergebnis.schneider, true);
  assert.strictEqual(st.ergebnis.schwarz, true);
  assert.strictEqual(st.ergebnis.tarif, 10 + 1 + 2);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [39, -13, -13, -13]);
  assert.strictEqual(st.ergebnis.abrechnung.reduce((a, b) => a + b, 0), 0);

  /* Tout verloren: 7 Stiche reichen nicht, Auszahlung einfach negativ */
  st = stelleSoloAbrechnung({ spielart: "tout", trumpf: "eichel", declarerPunkte: 100, gewinnerSitz: 2, stiche: [6, 0, 1, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false, "Tout verloren");
  assert.strictEqual(st.ergebnis.schneider, false);
  assert.strictEqual(st.ergebnis.schwarz, false);
  assert.strictEqual(st.ergebnis.tarif, 10);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-30, 10, 10, 10]);
});

test("Solo-Abrechnung: 61/91-Schwellen, 3×Tarif für Soloist, Laufende ab 3", () => {
  let st = stelleSoloAbrechnung({ spielart: "solo", trumpf: "gras", declarerPunkte: 61, gewinnerSitz: 0, stiche: [3, 2, 2, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, true);
  assert.strictEqual(st.ergebnis.spielerPunkte, 61);
  assert.strictEqual(st.ergebnis.schneider, false);
  assert.strictEqual(st.ergebnis.tarif, 5);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [15, -5, -5, -5]);
  assert.strictEqual(st.ergebnis.trumpfAnzeige, "Ober, Unter und Gras");

  st = stelleSoloAbrechnung({ spielart: "solo", trumpf: "gras", declarerPunkte: 60, gewinnerSitz: 0, stiche: [3, 2, 2, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.tarif, 5);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-15, 5, 5, 5]);

  st = stelleSoloAbrechnung({ spielart: "solo", trumpf: "herz", declarerPunkte: 91, gewinnerSitz: 0, stiche: [3, 2, 2, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.schneider, true);
  assert.strictEqual(st.ergebnis.tarif, 6);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [18, -6, -6, -6]);

  st = stelleSoloAbrechnung({ spielart: "solo", trumpf: "herz", declarerPunkte: 30, gewinnerSitz: 2, stiche: [2, 2, 3, 0] });
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.gewonnen, false);
  assert.strictEqual(st.ergebnis.gegnerPunkte, 90);
  assert.strictEqual(st.ergebnis.schneider, true);
  assert.strictEqual(st.ergebnis.tarif, 6);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [-18, 6, 6, 6]);

  /* Laufende im Solo: drei-top-Trümpfe beim Soloisten */
  st = stelleSoloAbrechnung({ spielart: "solo", trumpf: "gras", declarerPunkte: 80, gewinnerSitz: 0, stiche: [3, 2, 2, 0] });
  st.startHaende = [
    [k("eichel", 12), k("gras", 12), k("herz", 12)],
    [k("gras", 7)], [k("gras", 8)], [k("gras", 9)]
  ];
  letztenStichSpielen(st);
  assert.strictEqual(st.ergebnis.laufende, 3);
  assert.strictEqual(st.ergebnis.tarif, 5 + 3);
  assert.deepStrictEqual(st.ergebnis.abrechnung, [24, -8, -8, -8]);
});

test("Laufende: Mindestzahlen 3 (Rufspiel/Solo) und 2 (Wenz), nur Siegerpartei", () => {
  const st = { spielart: "rufspiel", trumpf: "herz", startHaende: [[k("eichel", 12), k("gras", 12)], [], [], []] };
  assert.strictEqual(R.laufendeBerechnen(st, [0, 1]), 0, "nur 2 Laufende zählen beim Rufspiel nicht");
  st.startHaende[0].push(k("herz", 12));
  assert.strictEqual(R.laufendeBerechnen(st, [0, 1]), 3);
  assert.strictEqual(R.laufendeBerechnen(st, [2, 3]), 0, "Gegner hat keine Laufenden");
  const wenz = { spielart: "wenz", trumpf: null, startHaende: [[k("eichel", 11)], [k("gras", 11)], [], []] };
  assert.strictEqual(R.laufendeBerechnen(wenz, [0, 1]), 2, "Wenz zählt ab 2");
  assert.strictEqual(R.laufendeBerechnen(wenz, [0]), 0, "ein Laufender zählt auch im Wenz nicht");
  assert.strictEqual(R.laufendeBerechnen(wenz, [2, 3]), 0);
});

test("Spielende: nach der letzten Runde phase ende, Gesamtsieger, keine weitere Runde", () => {
  const st = neuesTestSpiel({ seed: 1, runden: 2 });
  st.gespielteRunden = 1;
  st.phase = "spiel"; st.spielart = "rufspiel"; st.trumpf = "herz"; st.declarer = 0; st.rufPartner = 1;
  st.rufFarbe = "eichel"; st.rufSau = { farbe: "eichel", wert: 14, id: "eichel-14" }; st.rufPartnerBekannt = true;
  st.stichNr = 8; st.stich = []; st.letzterStich = null; st.gespielt = [];
  st.stiche = [4, 2, 1, 0]; st.punkte = [80, 0, 29, 0];
  st.haende = [[k("herz", 14)], [k("eichel", 7)], [k("gras", 7)], [k("schellen", 7)]];
  st.zug = 0;
  st.startHaende = [[k("gras", 12)], [k("gras", 7)], [k("gras", 8)], [k("gras", 9)]];
  letztenStichSpielen(st);
  assert.strictEqual(st.phase, "ende");
  assert.strictEqual(st.gespielteRunden, 2);
  assert.strictEqual(st.ergebnis.spielEnde, true);
  assert.strictEqual(st.ergebnis.spielerPunkte, 91);
  assert(st.ergebnis.gesamtsieger.length >= 1);
  assert(st.ergebnis.gesamtsieger.every((s) => st.spieler[s].gesamt === Math.max(...st.spieler.map((p) => p.gesamt))));
  assert(!R.naechsteRunde(st).ok, "nach Spielende ist keine Runde mehr möglich");
});

/* ---------------------------------------------------------- Bot-Partien */
function botPartie(stufe, seed, runden) {
  const st = R.neuesSpiel({
    seed, runden: runden || 6, namen: ["A", "B", "C", "D"],
    bots: [true, true, true, true],
    stufen: Array.isArray(stufe) ? stufe : [stufe, stufe, stufe, stufe]
  });
  let steps = 0, gespielt = 0, eingepasst = 0;
  const gebote = {};
  while (st.phase !== "ende" && steps < 30000) {
    steps++;
    if (st.phase === "bieten" || st.phase === "sauWahl" || st.phase === "spiel") {
      const sicht = R.sicht(st, st.zug);
      assert.strictEqual(sicht.zug, st.zug);
      const a = B.aktion(sicht);
      assert(a, "Botaktion fehlt in Phase " + st.phase);
      let res;
      if (a.art === "bieten") {
        gebote[a.spielart] = (gebote[a.spielart] || 0) + 1;
        res = R.bieten(st, st.zug, a.spielart, a.trumpf);
      } else if (a.art === "weiter") {
        res = R.weiter(st, st.zug);
      } else if (a.art === "sauWaehlen") {
        res = R.sauWaehlen(st, st.zug, a.farbe);
      } else if (a.art === "karte") {
        res = R.karteSpielen(st, st.zug, a.karte);
      } else {
        throw new Error("Unbekannte Botaktion " + JSON.stringify(a));
      }
      assert(res && res.ok, "Botaktion abgelehnt: " + JSON.stringify(a) + " -> " + JSON.stringify(res));
      if (res.rundeBeendet) {
        gespielt++;
        const e = st.ergebnis;
        assert.strictEqual(e.punkte.reduce((x, y) => x + y, 0), 120, "Augen der Runde = 120");
        assert.strictEqual(e.stiche.reduce((x, y) => x + y, 0), 8, "Stiche der Runde = 8");
        assert.strictEqual(e.spielerPunkte + e.gegnerPunkte, 120);
        assert.strictEqual(e.abrechnung.reduce((x, y) => x + y, 0), 0, "Nullsumme");
        if (e.spielart !== "tout") assert.strictEqual(e.spielerPunkte + e.gegnerPunkte, 120);
        assert(e.text.length > 0);
      } else if (res.eingepasst) {
        eingepasst++;
        assert(st.ergebnis.eingepasst);
        assert.strictEqual(st.ergebnis.abrechnung.reduce((x, y) => x + y, 0), 0);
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
  const summe = st.spieler.reduce((a, p) => a + p.gesamt, 0);
  assert.strictEqual(summe, 0, "Gesamtstand ist Nullsumme");
  const max = Math.max(...st.spieler.map((p) => p.gesamt));
  assert(st.ergebnis.gesamtsieger.length >= 1);
  for (const s of st.ergebnis.gesamtsieger) assert.strictEqual(st.spieler[s].gesamt, max);
  return { st, gespielt, eingepasst, gebote, steps };
}

test("Bot-Partien: alle drei Stufen spielen vollständige Partien ohne Regelbruch", () => {
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    let gesamtGebote = {};
    for (const seed of [1, 2, 3, 4]) {
      const r = botPartie(stufe, seed, 6);
      for (const [art, n] of Object.entries(r.gebote)) gesamtGebote[art] = (gesamtGebote[art] || 0) + n;
      assert(r.steps < 30000);
    }
    assert(Object.keys(gesamtGebote).length > 0, "Stufe " + stufe + " muss Spiele bieten");
    assert((gesamtGebote.weiter || 0) > 0 || (gesamtGebote.rufspiel || 0) > 0);
  }
});

test("Bot-Partien: gemischte Tische, Wiederverbindung der Sicht und Determinismus", () => {
  const stufen = ["leicht", "mittel", "schwer", "mittel"];
  const a = botPartie(stufen, 77, 5);
  const b = botPartie(stufen, 77, 5);
  assert.deepStrictEqual(a.st.verlauf, b.st.verlauf, "gleicher Seed, gleiche Partie");
  assert.deepStrictEqual(a.st.spieler.map((p) => p.gesamt), b.st.spieler.map((p) => p.gesamt));
  assert.deepStrictEqual(a.gebote, b.gebote);
  assert.deepStrictEqual(a.st.ergebnis, b.st.ergebnis);
  for (let i = 0; i < 4; i++) {
    const s = R.sicht(a.st, i);
    assert.strictEqual(s.sitz, i);
    assert.strictEqual(s.status, "finished");
  }
});

test("Bot-Taktik: Bieten, Sauwahl, Trumpf ziehen, Stich gewinnen, Partner schonen und schmieren", () => {
  function sichtBasis(o) {
    const spieler = [0, 1, 2, 3].map((i) => ({ sitz: i, name: "P" + i, bot: true, stufe: o.stufe || "mittel", gesamt: 0, rundenSiege: 0, punkte: 0, stiche: 0, handAnzahl: 8, istGeber: i === 3, istVorhand: i === 0, istDeclarer: i === 0 }));
    return Object.assign({
      sitz: 0, phase: "spiel", zug: 0, spielart: "rufspiel", trumpf: "herz",
      hand: [], erlaubt: [], stich: [], gespielt: [], spieler,
      eigeneRolle: "spieler", teamBekannt: [], gespielt: [], letzterStich: null,
      bieten: { zug: 0, index: 0, bisher: null, gebote: [], log: [] }
    }, o);
  }
  /* Bieten: starkes Blatt ruft, schwaches sagt weiter */
  const stark = handMit([k("eichel", 12), k("gras", 12), k("herz", 12), k("eichel", 11), k("gras", 11), k("schellen", 7), k("eichel", 7), k("gras", 7)]);
  const schwach = handMit([k("eichel", 7), k("gras", 7), k("herz", 7), k("schellen", 7), k("eichel", 8), k("gras", 8), k("herz", 8), k("schellen", 8)]);
  let s = sichtBasis({ phase: "bieten", sitz: 0, zug: 0, hand: stark, spieler: [{ stufe: "mittel" }, { stufe: "mittel" }, { stufe: "mittel" }, { stufe: "mittel" }] });
  let b = B.bietenWahl(s);
  assert(b && b.art === "rufspiel", "starkes Blatt bietet mindestens Rufspiel");
  s = sichtBasis({ phase: "bieten", sitz: 0, zug: 0, hand: schwach, spieler: [0, 1, 2, 3].map(() => ({ stufe: "mittel" })) });
  assert.strictEqual(B.bietenWahl(s), null, "schwaches Blatt sagt weiter");
  s = sichtBasis({ phase: "bieten", sitz: 0, zug: 0, hand: stark, bieten: { zug: 0, index: 1, bisher: { sitz: 1, art: "solo", trumpf: "herz" }, gebote: [], log: [] }, spieler: [0, 1, 2, 3].map(() => ({ stufe: "mittel" })) });
  assert.strictEqual(B.bietenWahl(s), null, "über einem Farbsolo nicht mit Rufspiel/Wenz kommen");
  /* Tout nur mit sehr starkem Blatt */
  const toutHand = handMit([k("eichel", 12), k("gras", 12), k("herz", 12), k("schellen", 12), k("eichel", 11), k("gras", 11), k("herz", 11), k("schellen", 14)]);
  s = sichtBasis({ phase: "bieten", sitz: 0, zug: 0, hand: toutHand, spieler: [0, 1, 2, 3].map(() => ({ bot: true, stufe: "schwer" })) });
  b = B.bietenWahl(s);
  assert(b && b.art === "tout", "Tout-Bot erkennt sein Blatt: " + JSON.stringify(b));
  const stB = neuesTestSpiel({ seed: 1 });
  setzeHaende(stB, [toutHand, handMit([]), handMit([]), handMit([])]);
  assert(R.bieten(stB, 0, b.art, b.trumpf).ok || R.bieten(stB, 0, "tout", b.trumpf).ok, "Tout-Gebot ist regelkonform");

  /* Sauwahl: Farbe mit den meisten Karten */
  const sauHand = handMit([k("eichel", 7), k("eichel", 8), k("eichel", 9), k("gras", 7), k("gras", 8), k("herz", 7), k("schellen", 7), k("schellen", 8)]);
  assert.strictEqual(B.sauWahl({ hand: sauHand }), "eichel");

  /* Trumpf ziehen: Declarer mit drei Trümpfen spielt den höchsten Trumpf */
  const trHand = handMit([k("herz", 14), k("eichel", 12), k("schellen", 12), k("eichel", 7), k("gras", 7), k("gras", 8), k("schellen", 7), k("schellen", 8)]);
  for (const stufe of ["mittel", "schwer"]) {
    s = sichtBasis({
      sitz: 0, zug: 0, stufe, hand: trHand, erlaubt: trHand.map((c) => c.id),
      spieler: [0, 1, 2, 3].map((i) => ({ sitz: i, stufe, bot: true }))
    });
    assert.strictEqual(B.karteWaehlen(s), "eichel-12", "Stufe " + stufe + " zieht den höchsten Trumpf");
  }

  /* Stich gewinnen: letzter Spieler nimmt die 10 Augen mit der Gras-Sau */
  for (const stufe of ["mittel", "schwer"]) {
    const hand = [k("gras", 14), k("gras", 9), k("herz", 7)];
    s = sichtBasis({
      sitz: 3, zug: 3, stufe, hand, erlaubt: ["gras-14", "gras-9"],
      stich: [
        { sitz: 0, karte: k("gras", 10) },
        { sitz: 1, karte: k("gras", 7) },
        { sitz: 2, karte: k("gras", 8) }
      ],
      spieler: [0, 1, 2, 3].map((i) => ({ sitz: i, stufe, bot: true })),
      eigeneRolle: "gegner", teamBekannt: [1, 2]
    });
    assert.strictEqual(B.karteWaehlen(s), "gras-14", "Stufe " + stufe + " gewinnt den Stich");
  }

  /* Partner schonen und schmieren: Partner hält Eichel-Sau, Bot wirft keine hohen Punkte/Trümpfe ab */
  for (const stufe of ["mittel", "schwer"]) {
    const hand = [k("gras", 10), k("gras", 7), k("herz", 10)];
    s = sichtBasis({
      sitz: 3, zug: 3, stufe, hand, erlaubt: ["gras-10", "gras-7", "herz-10"],
      stich: [
        { sitz: 0, karte: k("eichel", 7) },
        { sitz: 1, karte: k("eichel", 8) },
        { sitz: 2, karte: k("eichel", 14) }
      ],
      spieler: [0, 1, 2, 3].map((i) => ({ sitz: i, stufe, bot: true })),
      eigeneRolle: "spieler", teamBekannt: [2]
    });
    assert.strictEqual(B.karteWaehlen(s), "gras-10", "Stufe " + stufe + " schmiert Punkte zum Partner");
  }
  for (const stufe of ["mittel", "schwer"]) {
    const hand = [k("gras", 10), k("gras", 7), k("herz", 10)];
    s = sichtBasis({
      sitz: 2, zug: 2, stufe, hand, erlaubt: ["gras-10", "gras-7", "herz-10"],
      stich: [{ sitz: 0, karte: k("eichel", 7) }, { sitz: 1, karte: k("eichel", 14) }],
      spieler: [0, 1, 2, 3].map((i) => ({ sitz: i, stufe, bot: true })),
      eigeneRolle: "spieler", teamBekannt: [1]
    });
    assert.strictEqual(B.karteWaehlen(s), "gras-7", "Stufe " + stufe + " übernimmt den Partner nicht");
  }
});

console.log("\n" + tests + " Prüfungen bestanden.");
