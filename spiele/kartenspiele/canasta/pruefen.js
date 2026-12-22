/* Canasta – automatisierte Regel- und Bot-Prüfungen (Node, ohne Browser).
   Aufruf: node pruefen.js */
const assert = require("assert");
const R = require("./regeln.js");
const B = require("./bot.js");

let tests = 0;
function test(name, fn) {
  try { fn(); tests++; }
  catch (e) { console.error("FEHLER: " + name); throw e; }
}

let uid = 0;
function k(farbe, wert) {
  return { id: "t" + (++uid), farbe, wert };
}
function joker(farbe) {
  return { id: "t" + (++uid), farbe: farbe || "joker", wert: 0 };
}
function rot3() { return k("herz", 3); }
function ids(cards) { return cards.map((c) => c.id); }

function offenesSpiel(hand0, opts) {
  const st = R.neuesSpiel({ seed: 7, stufe: "mittel", ziel: (opts && opts.ziel) || 5000 });
  st.phase = "handeln";
  st.zug = 0;
  st.stock = [k("pik", 4)];
  st.ablage = [];
  st.tisch = [];
  st.entwurf = [];
  st.gezogen = { quelle: "stapel", karteId: "test" };
  st.vomAblagestapel = null;
  st.offen = [false, false];
  st.rot3 = [[], []];
  st.teamPunkte = [0, 0];
  st.teamRundenSiege = [0, 0];
  st.zugBeginnOffen = false;
  st.haende = [[], [], [], []];
  st.haende[0] = hand0.slice();
  return st;
}
function wendeAn(st, a) {
  switch (a.art) {
    case "ziehen": return R.ziehen(st, st.zug, a.quelle);
    case "neu": return R.neueFigur(st, st.zug, a.karten);
    case "entwurfZurueck": return R.entwurfZurueck(st, st.zug, a.index);
    case "anlegen": return R.anlegen(st, st.zug, a.karte, a.meldId);
    case "abwerfen": return R.abwerfen(st, st.zug, a.karte);
    default: return { ok: false, fehler: "Unbekannte Aktion " + a.art };
  }
}
function tischMeld(st, team, wert, anzahl, von) {
  const farben = ["herz", "karo", "pik", "kreuz"];
  const karten = [];
  for (let i = 0; i < anzahl; i++) karten.push(k(farben[i % 4], wert));
  const a = R.analysiereMeld(karten);
  st.tisch.push(R.neuerMeld(a, von || 0, team === undefined ? 0 : team, "tm" + (st.tisch.length + 1), false));
  return st.tisch[st.tisch.length - 1];
}

/* ---------------------------------------------------------------- Deck */
test("Deck: 108 Karten, jede Naturkarte doppelt, 4 Joker, eindeutige Kennungen", () => {
  const d = R.neuesDeck();
  assert.strictEqual(d.length, 108);
  assert.strictEqual(d.filter(R.istJoker).length, 4);
  assert.strictEqual(new Set(d.map((c) => c.id)).size, 108);
  for (const f of R.FARBEN) for (const w of R.WERTE) {
    assert.strictEqual(d.filter((c) => c.farbe === f && c.wert === w).length, 2, f + "/" + w);
  }
  assert.strictEqual(d.filter(R.istRot3).length, 4);
});

test("Geben: 4 Spieler je 11 Karten, rote Dreien offen, Ablage ohne Wild/Drei, 108 Karten", () => {
  const st = R.neuesSpiel({ seed: 11, spielerAnzahl: 4 });
  assert.strictEqual(st.spieler.length, 4);
  assert.strictEqual(st.haende.length, 4);
  for (const h of st.haende) {
    assert.strictEqual(h.length, 11);
    assert(!h.some(R.istRot3), "rote Drei auf der Hand");
  }
  assert.strictEqual(st.ablage.length, 1);
  assert(!R.istWild(st.ablage[0]) && st.ablage[0].wert >= 4, "Ablagekarte muss natürlich sein");
  const rot = st.rot3[0].length + st.rot3[1].length;
  const gesamt = st.haende.flat().length + st.stock.length + st.ablage.length + rot;
  assert.strictEqual(gesamt, 108);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.zug, 0);
  assert.strictEqual(st.runde, 1);
  for (let s = 0; s < 4; s++) assert.strictEqual(st.spieler[s].team, s % 2);
});

test("Sicht verrät keine gegnerischen Hände und nicht die Stapelreihenfolge", () => {
  const st = R.neuesSpiel({ seed: 2 });
  const s = R.sicht(st, 0);
  assert.strictEqual(s.sitz, 0);
  assert.strictEqual(s.team, 0);
  assert.strictEqual(s.partner, 2);
  assert.strictEqual(s.hand.length, 11);
  assert.strictEqual(s.stock, undefined);
  assert.strictEqual(s.stockAnzahl, st.stock.length);
  assert(!JSON.stringify(s).includes('"hand":[' + st.haende[1][0].id));
  const sichtIds = new Set(s.hand.map((c) => c.id));
  for (const m of s.tisch) for (const c of m.karten) sichtIds.add(c.id);
  for (const t of s.rot3) for (const c of t) sichtIds.add(c.id);
  if (s.ablageOben) sichtIds.add(s.ablageOben.id);
  for (const other of [1, 2, 3]) {
    for (const c of st.haende[other]) assert(!sichtIds.has(c.id), "fremde Handkarte sichtbar: " + c.id);
  }
  for (const p of s.spieler) assert.strictEqual(p.hand, undefined);
});

/* ----------------------------------------------------------- Figuren */
test("Figuren: gleiche Zahlenkarten, 2 bis 3 Wild, Dreien nicht meldbar", () => {
  const a = R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 7)]);
  assert(a && a.art === "satz" && a.wert === 7 && a.punkte === 21);
  assert.strictEqual(a.canasta, null);
  assert.strictEqual(a.jokerAnzahl, 0);
  const b = R.analysiereMeld([k("herz", 9), k("karo", 9), joker()]);
  assert(b && b.punkte === 9 + 9 + 50 && b.jokerAnzahl === 1 && b.naturAnzahl === 2);
  const c = R.analysiereMeld([k("herz", 12), k("karo", 12), k("pik", 12), k("kreuz", 12), k("herz", 2), k("karo", 2), joker()]);
  assert(c && c.canasta === "gemischt" && c.jokerAnzahl === 3 && c.naturAnzahl === 4);
  assert.strictEqual(c.punkte, 40 + 20 + 20 + 50);
  const d = R.analysiereMeld([k("pik", 5), k("pik", 5), k("herz", 5), k("karo", 5), k("pik", 5), k("herz", 5), k("karo", 5)]);
  assert(d && d.canasta === "natuerlich" && d.punkte === 35);
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("karo", 7)]), null, "zwei Karten");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), joker(), joker(), k("karo", 7), k("pik", 7), joker(), joker()]), null, "4 Wild");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), joker(), joker()]), null, "nur 1 natürliche Karte");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("herz", 7), joker()]).naturAnzahl, 2, "zwei gleiche Naturkarten aus zwei Blättern");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 8)]), null, "verschiedene Werte");
  assert.strictEqual(R.analysiereMeld([k("herz", 3), k("karo", 3), k("pik", 3)]), null, "Dreien nicht meldbar");
  assert.strictEqual(R.analysiereMeld([k("pik", 3), k("kreuz", 3), k("pik", 3)]), null, "schwarze Dreien nicht meldbar");
  const acht = [k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 7), k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 7)];
  assert.strictEqual(R.analysiereMeld(acht), null, "höchstens 7 Karten");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 7), joker(), joker(), joker(), joker()]), null);
});

test("Kartenwerte: Joker 50, Ass und 2 je 20, Bilder 10, Zahlen ihr Wert, schwarze Drei 5", () => {
  assert.strictEqual(R.kartenWert(joker()), 50);
  assert.strictEqual(R.kartenWert(k("pik", 2)), 20);
  assert.strictEqual(R.kartenWert(k("herz", 14)), 20);
  assert.strictEqual(R.kartenWert(k("karo", 13)), 10);
  assert.strictEqual(R.kartenWert(k("pik", 12)), 10);
  assert.strictEqual(R.kartenWert(k("kreuz", 11)), 10);
  assert.strictEqual(R.kartenWert(k("herz", 8)), 8);
  assert.strictEqual(R.kartenWert(k("pik", 4)), 4);
  assert.strictEqual(R.kartenWert(k("kreuz", 3)), 5);
  assert(R.istRot3(k("herz", 3)) && R.istRot3(k("karo", 3)));
  assert(R.istSchwarz3(k("pik", 3)) && R.istSchwarz3(k("kreuz", 3)));
});

test("Eröffnungsbedarf steigt mit dem Punktestand", () => {
  assert.strictEqual(R.bedarfFuer(-200), 15);
  assert.strictEqual(R.bedarfFuer(0), 50);
  assert.strictEqual(R.bedarfFuer(1499), 50);
  assert.strictEqual(R.bedarfFuer(1500), 90);
  assert.strictEqual(R.bedarfFuer(3000), 120);
  assert.strictEqual(R.bedarfFuer(4999), 120);
  assert.strictEqual(R.bedarfFuer(5000), 150);
  assert.strictEqual(R.bedarfFuer(12000), 150);
});

/* ------------------------------------------------------- Eröffnung */
test("Eröffnung: unter Bedarf nur vorgemerkt, Entwurf zurücknehmbar, Ablegen gesperrt", () => {
  const sieben = [k("herz", 7), k("karo", 7), k("pik", 7)];      // 21
  const koenige = [k("kreuz", 13), k("pik", 13), k("herz", 13)];  // 30
  const extra = k("pik", 4);
  const st = offenesSpiel(sieben.concat(koenige, [extra]));
  const r = R.neueFigur(st, 0, ids(sieben));
  assert(r.ok && r.eroeffnet === false && r.vorlaeufig === true && r.summe === 21 && r.bedarf === 50);
  assert.strictEqual(st.entwurf.length, 1);
  assert.strictEqual(st.offen[0], false);
  assert.strictEqual(st.haende[0].length, 4);
  const ab = R.abwerfen(st, 0, extra.id);
  assert(!ab.ok, "Ablegen mit offenem Entwurf muss scheitern");
  const z = R.entwurfZurueck(st, 0, 0);
  assert(z.ok && z.summe === 0);
  assert.strictEqual(st.haende[0].length, 7);
  assert.strictEqual(st.entwurf.length, 0);
});

test("Eröffnung: mehrere Figuren zusammen ab Bedarf werden gemeinsam ausgelegt", () => {
  const sieben = [k("herz", 7), k("karo", 7), k("pik", 7)];
  const koenige = [k("kreuz", 13), k("pik", 13), k("herz", 13)];
  const extra = k("pik", 4);
  const st = offenesSpiel(sieben.concat(koenige, [extra]));
  assert(R.neueFigur(st, 0, ids(sieben)).vorlaeufig);
  const r2 = R.neueFigur(st, 0, ids(koenige));
  assert(r2.ok && r2.eroeffnet === true && r2.summe === 51 && r2.bedarf === 50);
  assert.strictEqual(st.offen[0], true);
  assert.strictEqual(st.entwurf.length, 0);
  assert.strictEqual(st.tisch.length, 2);
  assert(st.tisch.every((m) => m.von === 0 && m.team === 0 && !m.entwurf));
  assert.strictEqual(st.haende[0].length, 1);
  assert(R.abwerfen(st, 0, extra.id).ok);
});

test("Bedarf richtet sich nach dem Team-Punktestand", () => {
  const sieben = [k("herz", 7), k("karo", 7), k("pik", 7)]; // 21
  const extra = k("pik", 4);
  const st = offenesSpiel(sieben.concat([extra]));
  st.teamPunkte[0] = 1500; // Bedarf 90
  const r = R.neueFigur(st, 0, ids(sieben));
  assert(r.ok && r.vorlaeufig && r.bedarf === 90 && r.fehlen === 69);
  assert.strictEqual(st.offen[0], false);
  assert(!R.abwerfen(st, 0, extra.id).ok);
});

test("Anlegen erst nach der Eröffnung, an eigene und fremde Figuren, Grenzen", () => {
  const st = offenesSpiel([k("kreuz", 7), k("kreuz", 3), k("herz", 9), k("karo", 8)]);
  const fremd = tischMeld(st, 1, 7, 3, 1);
  const vor = R.anlegen(st, 0, st.haende[0][0].id, fremd.id);
  assert(!vor.ok, "vor der Eröffnung kein Anlegen");
  st.offen[0] = true;
  assert(R.anlegen(st, 0, st.haende[0][0].id, fremd.id).ok, "an fremde Figur anlegen");
  assert.strictEqual(fremd.karten.length, 4);
  assert(!R.anlegen(st, 0, st.haende[0][1].id, fremd.id).ok, "Drei passt nicht");
  const voll = tischMeld(st, 1, 9, 7, 1);
  const neun = st.haende[0].find((c) => c.wert === 9);
  assert(!R.anlegen(st, 0, neun.id, voll.id).ok, "Figur ist voll");
  const acht = tischMeld(st, 0, 8, 4, 0);
  const w2 = st.haende[0].find((c) => c.wert === 2);
  st.haende[0].push(k("pik", 2), k("pik", 6));
  assert(!R.anlegen(st, 0, st.haende[0][st.haende[0].length - 2].id, acht.id).ok, "keine 2 anlegen");
  const r = R.anlegen(st, 0, st.haende[0].find((c) => c.id !== neun.id && c.wert === 8).id, acht.id);
  assert(r.ok && r.karten === 5);
  assert.strictEqual(st.tisch.find((m) => m.id === acht.id).canasta, null);
});

test("Canasta: siebte Karte schließt die Figur, natürlich und gemischt", () => {
  const sechs = [k("herz", 10), k("karo", 10), k("pik", 10), k("kreuz", 10), k("herz", 10), k("karo", 10)];
  const st = offenesSpiel(sechs.concat([k("pik", 10), k("pik", 4)]));
  st.offen[0] = true;
  const m = tischMeld(st, 0, 10, 3, 1);
  m.karten = sechs.slice();
  m.punkte = 60; m.naturAnzahl = 6; m.canasta = null;
  const r = R.anlegen(st, 0, st.haende[0][6].id, m.id);
  assert(r.ok && r.canasta === "natuerlich" && m.karten.length === 7 && m.punkte === 70);
  assert.strictEqual(m.canasta, "natuerlich");
  const gem = R.analysiereMeld([k("herz", 6), k("karo", 6), k("pik", 6), k("kreuz", 6), k("herz", 2), joker(), k("pik", 2)]);
  assert(gem.canasta === "gemischt" && gem.punkte === 24 + 20 + 50 + 20);
});

/* --------------------------------------------------------- Ziehen */
test("Zug: vom Stapel ziehen, abwerfen, nächster Spieler, falscher Spieler abgelehnt", () => {
  const st = R.neuesSpiel({ seed: 5 });
  const stockVorher = st.stock.length;
  const r = R.ziehen(st, 0, "stapel");
  assert(r.ok && r.karte && st.phase === "handeln" && st.haende[0].length === 12);
  assert.strictEqual(st.stock.length, stockVorher - 1);
  assert(!R.ziehen(st, 0, "stapel").ok, "schon gezogen");
  const ab = st.haende[0].find((c) => !R.istRot3(c));
  assert(R.abwerfen(st, 0, ab.id).ok && st.zug === 1 && st.phase === "ziehen");
  assert(!R.ziehen(st, 0, "stapel").ok, "nicht am Zug");
  assert(!R.abwerfen(st, 1, st.haende[1][0].id).ok, "erst ziehen");
  assert(R.ziehen(st, 1, "stapel").ok && st.haende[1].length === 12);
});

test("Rote Drei: offen auf den Tisch, Ersatzkarte nachgezogen", () => {
  const st = offenesSpiel([k("pik", 4), k("pik", 5)]);
  st.phase = "ziehen";
  st.zug = 0;
  st.rot3 = [[], []];
  st.stock = [k("pik", 6), rot3()]; // pop: rote Drei, dann Ersatz Pik 6
  st.ablage = [k("kreuz", 9)];
  const r = R.ziehen(st, 0, "stapel");
  assert(r.ok && r.roteDrei === 1 && r.rot3 === 1);
  assert.strictEqual(st.rot3[0].length, 1);
  assert.strictEqual(st.haende[0].length, 3);
  assert.strictEqual(r.karte.wert, 6);
  assert.strictEqual(st.stock.length, 0);
  assert.strictEqual(st.phase, "handeln");
  const nurRot = offenesSpiel([k("pik", 4), k("pik", 5)]);
  nurRot.phase = "ziehen";
  nurRot.zug = 0;
  nurRot.rot3 = [[], []];
  nurRot.stock = [rot3()];
  nurRot.ablage = [k("kreuz", 9)];
  const r2 = R.ziehen(nurRot, 0, "stapel");
  assert(r2.ok && r2.karte === null && r2.roteDrei === 1);
  assert.strictEqual(nurRot.rot3[0].length, 1);
  assert.strictEqual(nurRot.haende[0].length, 2);
  assert.strictEqual(nurRot.phase, "handeln");
});

test("Stapel leer zu Beginn des Zuges beendet die Runde ohne Ausgehen", () => {
  const st = offenesSpiel([k("pik", 4), k("pik", 5), k("herz", 8)]);
  st.haende[1] = [k("herz", 8)];
  st.haende[2] = [];
  st.haende[3] = [k("karo", 7)];
  st.stock = [];
  st.offen[0] = true;
  st.teamPunkte = [100, 50];
  const r = R.abwerfen(st, 0, st.haende[0][2].id);
  assert(r.ok && !r.rundeBeendet);
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "runde");
  assert.strictEqual(st.ergebnis.grund, "stapel-leer");
  assert.strictEqual(st.ergebnis.sieger, -1);
  assert.strictEqual(st.ergebnis.verdeckt, false);
  assert.strictEqual(st.ergebnis.teamDetails[0].ausgehen, 0);
  assert.strictEqual(st.ergebnis.teamDetails[1].ausgehen, 0);
  assert.strictEqual(st.ergebnis.rundenTeamPunkte[0], -9);
  assert.strictEqual(st.ergebnis.rundenTeamPunkte[1], -15);
});

/* ------------------------------------------------------- Ablage nehmen */
test("Ablage nehmen: zwei gleiche natürliche Karten nötig, ganze Ablage kommt auf die Hand", () => {
  const h = [k("herz", 7), k("karo", 7), k("pik", 4), k("pik", 5)];
  const st = offenesSpiel(h);
  st.offen[0] = true;
  st.phase = "ziehen";
  st.zug = 0;
  st.ablage = [k("kreuz", 9), k("herz", 4), k("pik", 7)];
  const r = R.ziehen(st, 0, "ablage");
  assert(r.ok && st.haende[0].length === 7);
  assert.strictEqual(st.ablage.length, 0);
  assert.strictEqual(st.vomAblagestapel, st.haende[0][h.length + 2].id);
  const top = st.haende[0][st.haende[0].length - 1];
  assert.strictEqual(top.wert, 7);
  assert(!R.abwerfen(st, 0, h[2].id).ok);
  assert(!R.abwerfen(st, 0, top.id).ok, "aufgenommene Karte nicht abwerfbar");
});

test("Ablage nehmen: nur mit zwei gleichen Karten, keine 2/Joker/Drei oben", () => {
  const st = offenesSpiel([k("herz", 7), k("karo", 9), k("pik", 4), k("pik", 5)]);
  st.phase = "ziehen";
  st.zug = 0;
  st.ablage = [k("pik", 7)];
  assert(!R.ziehen(st, 0, "ablage").ok, "nur eine 7 auf der Hand");
  st.ablage = [k("herz", 2)];
  st.haende[0].push(k("karo", 2), k("pik", 2));
  assert(!R.ziehen(st, 0, "ablage").ok, "Wild oben");
  st.ablage = [joker()];
  st.haende[0] = [k("herz", 7), k("karo", 7), k("pik", 4), k("pik", 5)];
  assert(!R.ziehen(st, 0, "ablage").ok, "Joker oben");
  st.ablage = [k("pik", 3)];
  st.haende[0].push(k("kreuz", 3), k("herz", 3));
  assert(!R.ziehen(st, 0, "ablage").ok, "Drei oben");
});

test("Ablage nehmen: Eröffnung mit der Ablagekarte wird geprüft", () => {
  /* Bedarf 50: 7+7+7 = 21 und 9+9+9 = 27 zusammen 48 – zu wenig. */
  const h = [k("herz", 7), k("karo", 7), k("herz", 9), k("karo", 9), k("pik", 4)];
  const st = offenesSpiel(h);
  st.phase = "ziehen";
  st.zug = 0;
  st.ablage = [k("pik", 7)];
  const r = R.ziehen(st, 0, "ablage");
  assert(!r.ok, "Eröffnung mit 48 Punkten darf nicht gehen");
  assert(st.teamPunkte[0] === 0);
  /* Mit Königspaar auf der Hand: 7er (21) + Könige mit Ablage? Nein: Ablage ist 7.
     Also 7er mit Ablage (21) + Könige 3er (30) = 51. */
  const st2 = offenesSpiel([k("herz", 7), k("karo", 7), k("herz", 13), k("karo", 13), k("pik", 13), k("pik", 4)]);
  st2.phase = "ziehen";
  st2.zug = 0;
  st2.ablage = [k("kreuz", 8), k("pik", 7)];
  const r2 = R.ziehen(st2, 0, "ablage");
  assert(r2.ok, "Eröffnung mit 51 Punkten muss gehen");
  const topId = st2.vomAblagestapel;
  const siebenKreuz = st2.haende[0].find((c) => c.id === topId);
  const siebenHerz = st2.haende[0].find((c) => c.wert === 7 && c.id !== topId);
  const siebenKaro = st2.haende[0].find((c) => c.wert === 7 && c.id !== topId && c.id !== siebenHerz.id);
  assert(!R.neueFigur(st2, 0, ids([siebenHerz, siebenKaro, st2.haende[0].find((c) => c.wert === 13)])).ok, "falsche Figur");
  const ohneTop = st2.haende[0].filter((c) => c.wert === 13);
  assert(!R.neueFigur(st2, 0, ids(ohneTop)).ok, "aufgenommene Karte muss in die neue Figur");
  const r3 = R.neueFigur(st2, 0, ids([siebenKreuz, siebenHerz, siebenKaro]));
  assert(r3.ok && r3.vorlaeufig && r3.summe === 21);
  const r4 = R.neueFigur(st2, 0, ids(ohneTop));
  assert(r4.ok && r4.eroeffnet === true && st2.offen[0] === true);
  assert(!R.anlegen(st2, 0, topId, "gibt-es-nicht").ok);
  const rest = st2.haende[0][0];
  assert(R.abwerfen(st2, 0, rest.id).ok, "nach Eröffnung darf abgeworfen werden");
});

test("Ablage nehmen mit offenem Team: aufgenommene Karte muss in neue Figur, nicht anlegen", () => {
  const st = offenesSpiel([k("herz", 7), k("karo", 7), k("pik", 4), k("pik", 5)]);
  st.offen[0] = true;
  st.phase = "ziehen";
  st.zug = 0;
  st.ablage = [k("pik", 7)];
  const r = R.ziehen(st, 0, "ablage");
  assert(r.ok);
  const topId = st.vomAblagestapel;
  const acht = tischMeld(st, 0, 8, 3, 0);
  const top = st.haende[0].find((c) => c.id === topId);
  assert(!R.anlegen(st, 0, topId, acht.id).ok, "aufgenommene Karte nicht anlegen");
  assert(!R.abwerfen(st, 0, st.haende[0][2].id).ok, "erst Figur mit der Karte");
  const a = st.haende[0].find((c) => c.wert === 7 && c.id !== topId);
  const b = st.haende[0].find((c) => c.wert === 7 && c.id !== topId && c.id !== a.id);
  assert(a && b, "zwei Siebenen fehlen");
  assert(!R.neueFigur(st, 0, ids([a, b, st.haende[0].find((c) => c.wert === 4)])).ok, "Figur ohne aufgenommene Karte");
  const n = R.neueFigur(st, 0, ids([top, a, b]));
  assert(n.ok, "neue Figur mit aufgenommener Karte: " + (n.fehler || ""));
  assert(R.abwerfen(st, 0, st.haende[0].find((c) => c.wert === 4).id).ok, "danach darf abgeworfen werden");
});

test("Ablage nehmen verlangt eine Karte zum Ablegen", () => {
  const h = [k("herz", 7), k("karo", 7)];
  const st = offenesSpiel(h);
  st.offen[0] = true;
  st.phase = "ziehen";
  st.zug = 0;
  st.ablage = [k("pik", 7)];
  assert(!R.ziehen(st, 0, "ablage").ok, "nach dem Melden bleibt keine Karte zum Ablegen");
  st.haende[0].push(k("pik", 4));
  assert(R.ziehen(st, 0, "ablage").ok, "mit einer Karte mehr erlaubt");
});

/* --------------------------------------------------- Wertung und Runden */
test("Ausgehen: letzte Karte abgeworfen, +100, Wertung beider Teams", () => {
  const st = offenesSpiel([k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 4)]);
  st.offen[0] = true;
  st.zugBeginnOffen = true;
  st.haende[1] = [k("herz", 14), k("karo", 2)]; // Team 2: 20 + 20 = 40
  st.haende[2] = [k("kreuz", 13)];               // Team 1: 10
  st.haende[3] = [k("pik", 5), k("pik", 6)];     // Team 2: 11
  st.tisch.push(R.neuerMeld(R.analysiereMeld([k("herz", 9), k("karo", 9), k("pik", 9)]), 2, 0, "m9", false)); // 27
  const r = R.neueFigur(st, 0, ids([st.haende[0][0], st.haende[0][1], st.haende[0][2]]));
  assert(r.ok);
  const ab = R.abwerfen(st, 0, st.haende[0][0].id);
  assert(ab.ok && ab.rundeBeendet && ab.ausgegangen && st.phase === "runde");
  const e = st.ergebnis;
  assert.strictEqual(e.grund, "hand-aus");
  assert.strictEqual(e.sieger, 0);
  assert.strictEqual(e.verdeckt, false);
  const d0 = e.teamDetails[0], d1 = e.teamDetails[1];
  assert.strictEqual(d0.meldPunkte, 21 + 27);
  assert.strictEqual(d0.ausgehen, 100);
  assert.strictEqual(d0.handPunkte, 10);
  assert.strictEqual(d0.summe, 48 + 100 - 10);
  assert.strictEqual(d1.handPunkte, 40 + 11);
  assert.strictEqual(d1.summe, -51);
  assert.deepStrictEqual(e.rundenTeamPunkte, [138, -51]);
  assert.deepStrictEqual(e.gesamtTeam, [138, -51]);
  assert.strictEqual(st.teamPunkte[0], 138);
  assert.strictEqual(e.spielEnde, false);
  assert.strictEqual(e.handKarten[1].length, 2);
});

test("Verdeckt ausgehen: Team noch nicht eröffnet, keine Ablage genommen, +200", () => {
  const hand = [k("herz", 7), k("karo", 7), k("pik", 7), k("herz", 13), k("karo", 13), k("pik", 13), k("kreuz", 4)];
  const st = offenesSpiel(hand);
  st.haende[1] = [k("herz", 5)];
  st.haende[2] = [];
  st.haende[3] = [k("karo", 6)];
  assert(R.neueFigur(st, 0, ids(hand.slice(0, 3))).vorlaeufig);
  const r2 = R.neueFigur(st, 0, ids(hand.slice(3, 6)));
  assert(r2.ok && r2.eroeffnet);
  const ab = R.abwerfen(st, 0, hand[6].id);
  assert(ab.ok && ab.rundeBeendet);
  const e = st.ergebnis;
  assert.strictEqual(e.verdeckt, true);
  assert.strictEqual(e.teamDetails[0].ausgehen, 200);
  assert.strictEqual(e.teamDetails[0].summe, 21 + 30 + 200 - 0);
  assert.strictEqual(e.teamDetails[1].handPunkte, 5 + 6);
});

test("Rote Dreien: 100 je Drei, 800 für alle vier, Minuspunkte ohne Eröffnung", () => {
  const st = offenesSpiel([k("pik", 4)]);
  st.offen = [true, false];
  st.rot3 = [[k("herz", 3), k("karo", 3)], [k("herz", 3), k("karo", 3)]];
  st.haende = [[k("pik", 4)], [], [], []];
  const e1 = R.beendeRunde(st, "hand-aus", 0);
  assert.strictEqual(e1.teamDetails[0].rot3Anzahl, 2);
  assert.strictEqual(e1.teamDetails[0].rot3Punkte, 200);
  assert.strictEqual(e1.teamDetails[1].rot3Punkte, -200, "ohne Eröffnung zählen rote Dreien minus");
  assert.strictEqual(e1.rot3[0].length, 2);
  const st2 = offenesSpiel([k("pik", 4)]);
  st2.offen = [true, true];
  st2.rot3 = [[k("herz", 3), k("karo", 3), k("herz", 3), k("karo", 3)], []];
  st2.haende = [[k("pik", 4)], [], [], []];
  const e2 = R.beendeRunde(st2, "hand-aus", 0);
  assert.strictEqual(e2.teamDetails[0].rot3Anzahl, 4);
  assert.strictEqual(e2.teamDetails[0].rot3Punkte, 800, "alle vier roten Dreien in einem Team = 800");
  assert.strictEqual(e2.teamDetails[1].rot3Punkte, 0);
});

test("Canasta-Boni: natürlich 500, gemischt 300", () => {
  const st = offenesSpiel([k("pik", 4)]);
  st.offen = [true, true];
  st.haende = [[k("pik", 4)], [], [], []];
  tischMeld(st, 0, 7, 7, 0); // natürlich: 7 * 7 = 49 + 500
  const gem = [k("herz", 12), k("karo", 12), k("pik", 12), k("kreuz", 12), k("herz", 2), k("karo", 2), joker()];
  st.tisch.push(R.neuerMeld(R.analysiereMeld(gem), 2, 0, "mg", false));
  tischMeld(st, 1, 5, 3, 1); // 15
  const e = R.beendeRunde(st, "hand-aus", 0);
  assert.strictEqual(e.teamDetails[0].canastaNat, 1);
  assert.strictEqual(e.teamDetails[0].canastaGem, 1);
  assert.strictEqual(e.teamDetails[0].canastaBonus, 800);
  assert.strictEqual(e.teamDetails[0].meldPunkte, 49 + 40 + 20 + 20 + 50);
  assert.strictEqual(e.teamDetails[1].canastaBonus, 0);
});

test("Partieende bei Zielpunktzahl, Gesamtsieger sind beide Sitze des Teams", () => {
  const st = offenesSpiel([k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 4)]);
  st.ziel = 100;
  st.offen = [true, true];
  st.teamPunkte = [80, 40];
  st.zugBeginnOffen = true;
  assert(R.neueFigur(st, 0, ids(st.haende[0].slice(0, 3))).ok);
  const ab = R.abwerfen(st, 0, st.haende[0][0].id);
  assert(ab.ok && st.phase === "ende");
  const e = st.ergebnis;
  assert.strictEqual(e.spielEnde, true);
  assert(e.gesamtTeam[0] >= 100);
  assert.deepStrictEqual(e.gesamtsieger, [0, 2]);
  assert(!R.naechsteRunde(st).ok, "nach Spielende keine nächste Runde");
});

test("Nächste Runde: neues Blatt, Tisch leer, Sieger beginnt", () => {
  const st = offenesSpiel([k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 4)]);
  st.offen = [true, true];
  st.zugBeginnOffen = true;
  R.neueFigur(st, 0, ids(st.haende[0].slice(0, 3)));
  R.abwerfen(st, 0, st.haende[0][0].id);
  assert.strictEqual(st.phase, "runde");
  const vorher = st.teamPunkte.slice();
  const r = R.naechsteRunde(st);
  assert(r.ok);
  assert.strictEqual(st.runde, 2);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.tisch.length, 0);
  assert.deepStrictEqual(st.offen, [false, false]);
  assert(st.rot3[0].concat(st.rot3[1]).every(R.istRot3));
  assert.strictEqual(st.startspieler, 0);
  assert.strictEqual(st.zug, 0);
  for (const h of st.haende) assert.strictEqual(h.length, 11);
  assert.deepStrictEqual(st.teamPunkte, vorher);
  assert.strictEqual(st.haende.flat().length + st.stock.length + st.ablage.length +
    st.rot3[0].length + st.rot3[1].length, 108);
});

/* ---------------------------------------------------------------- Bots */
function simuliere(stufe, seed, maxRunden, ziel) {
  const st = R.neuesSpiel({ seed, stufe, ziel: ziel || 5000 });
  for (const p of st.spieler) { p.bot = true; p.stufe = stufe; }
  let runden = 0, zuege = 0, meldungen = 0, canastas = 0, ablagen = 0, ausgehen = 0;
  while (st.phase !== "ende" && runden < (maxRunden || 40)) {
    if (st.phase === "runde") {
      assert(R.naechsteRunde(st).ok);
      runden++;
      continue;
    }
    const seat = st.zug;
    const sicht = R.sicht(st, seat);
    const aktionen = B.aktionen(sicht);
    if (!aktionen || aktionen.length === 0) {
      throw new Error("Bot " + seat + " hat keine Aktion (Stufe " + stufe + ", seed " + seed +
        ", phase=" + st.phase + ", offen=" + st.offen + ", Hand=" +
        st.haende[seat].map((c) => R.WERT_TEXT[c.wert] + R.FARBE_KURZ[c.farbe]).join(" ") + ")");
    }
    for (const a of aktionen) {
      if (st.phase === "runde" || st.phase === "ende") break;
      if (st.zug !== seat) throw new Error("Bot plant Aktion nach Zugende: " + JSON.stringify(a));
      if (a.art === "neu") {
        const karten = st.haende[seat].filter((c) => a.karten.includes(c.id));
        const ana = R.analysiereMeld(karten);
        assert(ana, "Bot meldet ungültige Figur: " + JSON.stringify(a));
        meldungen++;
        if (ana.canasta) canastas++;
      }
      if (a.art === "ziehen" && a.quelle === "ablage") ablagen++;
      const r = wendeAn(st, a);
      if (!r || !r.ok) {
        throw new Error("Bot " + seat + " ungültige Aktion " + JSON.stringify(a) + ": " + (r && r.fehler) +
          " | Hand: " + st.haende[seat].map((c) => R.WERT_TEXT[c.wert] + R.FARBE_KURZ[c.farbe]).join(" ") +
          " | Tisch: " + JSON.stringify(st.tisch.map((m) => m.wert + ":" + m.karten.length + (m.canasta ? "*" : ""))));
      }
      if (r.ausgegangen) ausgehen++;
      zuege++;
      if (zuege > 60000) throw new Error("Endlosschleife");
    }
  }
  assert(st.phase === "ende", "Spiel muss nach " + maxRunden + " Runden enden (Stufe " + stufe + ", seed " + seed + "), war " + st.phase + " nach " + st.runde + " Runden");
  return { runden: st.runde, zuege, meldungen, canastas, ablagen, ausgehen, gesamt: st.teamPunkte.slice() };
}

test("Bots: alle drei Stufen spielen regelkonform bis zum Spielende", () => {
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    const r = simuliere(stufe, 200 + stufe.length, 60, 5000);
    assert(r.meldungen > 0, "Bot muss Figuren auslegen: " + stufe);
    assert(r.ausgehen > 0, "Es muss ausgegangen werden: " + stufe);
    assert(r.gesamt[0] >= 5000 || r.gesamt[1] >= 5000);
  }
});

test("Bots: mehrere Seeds je Stufe", () => {
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    for (let s = 1; s <= 3; s++) {
      const r = simuliere(stufe, 700 + s * 13 + stufe.length, 60, 3000);
      assert(r.gesamt[0] >= 3000 || r.gesamt[1] >= 3000, stufe + "/" + s);
      assert(r.zuege > 30);
    }
  }
});

test("Bot-Sicht: fremde Handkarten sind nie sichtbar", () => {
  const st = R.neuesSpiel({ seed: 42 });
  for (let seat = 0; seat < 4; seat++) {
    const s = R.sicht(st, seat);
    assert.strictEqual(s.stock, undefined);
    const sichtIds = new Set();
    for (const x of s.hand) sichtIds.add(x.id);
    for (const m of s.tisch) for (const x of m.karten) sichtIds.add(x.id);
    if (s.ablageOben) sichtIds.add(s.ablageOben.id);
    for (const team of s.rot3) for (const x of team) sichtIds.add(x.id);
    for (let other = 0; other < 4; other++) {
      if (other === seat) continue;
      for (const karte of st.haende[other]) {
        assert(!sichtIds.has(karte.id), "Fremde Handkarte in der Sicht: " + karte.id);
      }
    }
  }
});

console.log("GRÜN: " + tests + " Prüfungen bestanden, 0 fehlgeschlagen.");
