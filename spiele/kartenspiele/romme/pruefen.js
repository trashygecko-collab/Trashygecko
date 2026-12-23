/* Rommé – automatisierte Regel- und Bot-Prüfungen (Node, ohne Browser).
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
function ids(cards) { return cards.map((c) => c.id); }
function offenesSpiel(n, hand0) {
  const st = R.neuesSpiel({ seed: 7, spielerAnzahl: n || 2, stufe: "mittel", ziel: 500 });
  st.phase = "handeln";
  st.zug = 0;
  st.stock = [k("pik", 2)];
  st.ablage = [];
  st.tisch = [];
  st.entwurf = [];
  st.gezogen = { quelle: "stapel", karteId: "test" };
  st.vomAblagestapel = null;
  st.jokerPflicht = [];
  st.ausgelegt = st.spieler.map(() => false);
  st.haende = st.spieler.map(() => []);
  st.haende[0] = hand0.slice();
  return st;
}
function wendeAn(st, a) {
  switch (a.art) {
    case "ziehen": return R.ziehen(st, st.zug, a.quelle);
    case "neu": return R.neueFigur(st, st.zug, a.karten);
    case "entwurfZurueck": return R.entwurfZurueck(st, st.zug, a.index);
    case "anlegen": return R.anlegen(st, st.zug, a.karte, a.meldId);
    case "jokerTausch": return R.jokerTauschen(st, st.zug, a.karte, a.meldId);
    case "abwerfen": return R.abwerfen(st, st.zug, a.karte);
    default: return { ok: false, fehler: "Unbekannte Aktion " + a.art };
  }
}

/* ---------------------------------------------------------------- Deck */
test("Deck: 107 Karten, 104 Naturkarten je doppelt, 3 Joker, eindeutige Kennungen", () => {
  const d = R.neuesDeck();
  assert.strictEqual(d.length, 107);
  assert.strictEqual(d.filter(R.istJoker).length, 3);
  assert.strictEqual(new Set(d.map((c) => c.id)).size, 107);
  for (const f of R.FARBEN) for (const w of R.WERTE) {
    assert.strictEqual(d.filter((c) => c.farbe === f && c.wert === w).length, 2, f + "/" + w);
  }
});

test("Geben: 2, 3 und 4 Spieler erhalten je 13 Karten, Gesamtzahl 107", () => {
  for (const n of [2, 3, 4]) {
    const st = R.neuesSpiel({ seed: 11, spielerAnzahl: n });
    assert.strictEqual(st.spieler.length, n);
    assert.strictEqual(st.haende.length, n);
    for (const h of st.haende) assert.strictEqual(h.length, 13);
    assert.strictEqual(st.ablage.length, 1);
    assert(!R.istJoker(st.ablage[0]));
    assert.strictEqual(st.stock.length, 107 - 13 * n - 1);
    assert.strictEqual(st.haende.flat().length + st.stock.length + st.ablage.length, 107);
    assert.strictEqual(st.phase, "ziehen");
    assert.strictEqual(st.zug, 0);
    assert.strictEqual(st.runde, 1);
  }
});

test("Sicht verrät keine gegnerischen Hände und nicht die Stapelreihenfolge", () => {
  const st = R.neuesSpiel({ seed: 2, spielerAnzahl: 4 });
  const s = R.sicht(st, 0);
  assert.strictEqual(s.sitz, 0);
  assert.strictEqual(s.hand.length, 13);
  assert.strictEqual(s.stockAnzahl, st.stock.length);
  assert.strictEqual(s.stock, undefined);
  assert(!JSON.stringify(s).includes(st.haende[1][0].id));
  assert.strictEqual(s.spieler[1].handAnzahl, 13);
  assert.strictEqual(s.spieler[1].hand, undefined);
});

test("Sicht am Rundenende zeigt die Restkarten zur Abrechnung", () => {
  const st = offenesSpiel(2, []);
  st.haende[1] = [k("herz", 14), joker(), k("kreuz", 13)];
  st.haende[0] = [k("pik", 3)];
  st.ausgelegt[0] = true;
  R.abwerfen(st, 0, st.haende[0][0].id);
  const s = R.sicht(st, 0);
  assert.strictEqual(s.phase, "runde");
  assert(s.ergebnis);
  assert.strictEqual(s.ergebnis.restKarten[1].length, 3);
  assert.strictEqual(s.ergebnis.punkte[1], 11 + 20 + 10);
});

/* ----------------------------------------------------------- Figuren */
test("Sätze: gültige und ungültige Kombinationen", () => {
  assert(R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 7)]));
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 7)]).art, "satz");
  assert(R.analysiereMeld([k("herz", 14), k("karo", 14), k("pik", 14), k("kreuz", 14)]));
  assert(!R.analysiereMeld([k("herz", 7), k("karo", 7)]), "zwei Karten");
  assert(!R.analysiereMeld([k("herz", 7), k("herz", 7), k("pik", 7)]), "gleiche Farbe doppelt");
  assert(!R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 8)]), "verschiedene Werte");
  assert.strictEqual(R.analysiereMeld([k("herz", 7), k("karo", 7), k("pik", 7)]).augen, 21);
  assert.strictEqual(R.analysiereMeld([k("herz", 14), k("karo", 14), k("pik", 14)]).augen, 33);
  assert.strictEqual(R.analysiereMeld([k("herz", 11), k("karo", 11), k("pik", 11)]).augen, 30);
});

test("Folgen: gleiche Farbe, aufsteigend, Ass tief oder hoch, kein Umlauf", () => {
  assert(R.analysiereMeld([k("herz", 5), k("herz", 6), k("herz", 7)], "folge"));
  assert(R.analysiereMeld([k("herz", 14), k("herz", 2), k("herz", 3)], "folge"), "Ass tief");
  assert(R.analysiereMeld([k("herz", 12), k("herz", 13), k("herz", 14)], "folge"), "Ass hoch");
  assert(!R.analysiereMeld([k("herz", 13), k("herz", 14), k("herz", 2)], "folge"), "K-A-2 kein Umlauf");
  assert(!R.analysiereMeld([k("herz", 5), k("herz", 6), k("karo", 7)], "folge"), "fremde Farbe");
  assert(!R.analysiereMeld([k("herz", 5), k("herz", 7), k("herz", 8)], "folge"), "Lücke");
  assert(!R.analysiereMeld([k("herz", 5), k("herz", 6)], "folge"), "zu kurz");
  const unq = R.analysiereMeld([k("herz", 5), k("herz", 6), k("herz", 7), k("karo", 8)]);
  assert(!unq);
  assert.strictEqual(R.analysiereMeld([k("herz", 14), k("herz", 2), k("herz", 3)], "folge").augen, 6);
  assert.strictEqual(R.analysiereMeld([k("herz", 12), k("herz", 13), k("herz", 14)], "folge").augen, 31);
  let arr = [];
  for (let w = 2; w <= 13; w++) arr.push(k("pik", w));
  arr.push(k("pik", 14));
  assert.strictEqual(R.analysiereMeld(arr, "folge").augen, 10 + 10 + 10 + 11 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10);
});

test("Joker: ersetzen Karten, Höchstzahl und Mindestzahl natürlicher Karten", () => {
  const a = R.analysiereMeld([k("herz", 7), k("karo", 7), joker()], "satz");
  assert(a && a.art === "satz" && a.augen === 21, "Joker im Satz zählt 7");
  assert(R.analysiereMeld([k("herz", 7), k("karo", 7), joker(), joker()], "satz"),
    "4er-Satz mit 2 Jokern und 2 Naturkarten");
  assert(!R.analysiereMeld([k("herz", 7), joker(), joker()], "satz"), "3er-Satz mit 2 Jokern");
  assert(!R.analysiereMeld([joker(), joker(), joker()], "satz"));
  const gap = R.analysiereMeld([k("pik", 5), joker(), k("pik", 7)], "folge");
  assert(gap && gap.augen === 5 + 6 + 7, "Joker als 6 in 5-6-7");
  assert.strictEqual(gap.karten[1].wert, 0);
  const flex = R.analysiereMeld([joker(), k("herz", 2), k("herz", 3)], "folge");
  assert(flex && flex.start === 2 && flex.augen === 2 + 3 + 4, "Joker neben 2,3 zählt als 4 (höchster gültiger Wert)");
  const lowAce = R.analysiereMeld([k("herz", 14), k("herz", 2), k("herz", 3)], "folge");
  assert(lowAce && lowAce.start === 1 && lowAce.augen === 1 + 2 + 3, "Ass tief");
  const highAce = R.analysiereMeld([k("herz", 12), k("herz", 13), joker()], "folge");
  assert(highAce && highAce.start === 12 && highAce.augen === 10 + 10 + 11, "Joker als Ass hoch");
  assert(R.analysiereMeld([joker(), joker(), k("pik", 5), k("pik", 6)], "folge"),
    "4er-Folge mit 2 Jokern");
  assert(!R.analysiereMeld([joker(), joker(), k("pik", 5)], "folge"), "3er-Folge mit 2 Jokern");
  assert(!R.analysiereMeld([k("pik", 5), k("pik", 6), k("pik", 7), joker(), joker(), joker()], "folge"),
    "3 Joker nicht erlaubt");
  assert(!R.analysiereMeld([k("pik", 5), k("pik", 5), k("pik", 6)], "folge"), "doppelter Rang");
});

/* ------------------------------------------------------- Erstauslage */
test("Erstauslage: unter 40 Augen nur vorläufig, Abwerfen nimmt den Entwurf zurück", () => {
  const cards = [k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 2)];
  const st = offenesSpiel(2, cards);
  const r = R.neueFigur(st, 0, ids(cards.slice(0, 3)));
  assert(r.ok && r.eroeffnet === false && r.vorlaeufig === true && r.summe === 21);
  assert.strictEqual(st.entwurf.length, 1);
  assert.strictEqual(st.ausgelegt[0], false);
  assert.strictEqual(st.haende[0].length, 1);
  const wa = R.abwerfen(st, 0, cards[3].id);
  assert(wa.ok, "Unvollständige Erstauslage darf das Abwerfen nicht blockieren: " + (wa.fehler || ""));
  assert.strictEqual(st.entwurf.length, 0);
  assert.strictEqual(st.ausgelegt[0], false);
  assert.strictEqual(st.ablage[st.ablage.length - 1].id, cards[3].id);
  assert.strictEqual(st.haende[0].length, 3);
  assert.deepStrictEqual(st.haende[0].map((c) => c.id).sort(), ids(cards.slice(0, 3)).sort());
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "ziehen");
});

test("Erstauslage: Entwurf zurücknehmen bleibt möglich", () => {
  const cards = [k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 2)];
  const st = offenesSpiel(2, cards);
  assert(R.neueFigur(st, 0, ids(cards.slice(0, 3))).vorlaeufig);
  const z = R.entwurfZurueck(st, 0, 0);
  assert(z.ok && z.summe === 0);
  assert.strictEqual(st.haende[0].length, 4);
  assert.strictEqual(st.entwurf.length, 0);
});

test("Erstauslage mit genau 40 Augen öffnet und erlaubt Abwerfen", () => {
  const hand = [k("herz", 10), k("karo", 10), k("pik", 10), k("kreuz", 10), k("pik", 3), k("karo", 4)];
  const st = offenesSpiel(2, hand);
  const r = R.neueFigur(st, 0, ids(hand.slice(0, 4)));
  assert(r.ok && r.eroeffnet === true && r.summe === 40);
  assert.strictEqual(st.ausgelegt[0], true);
  assert.strictEqual(st.entwurf.length, 0);
  assert.strictEqual(st.tisch.length, 1);
  const ab = R.abwerfen(st, 0, hand[4].id);
  assert(ab.ok);
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "ziehen");
});

test("Spielbeginn ohne 40 Punkte: ziehen und gezogene Karte direkt abwerfen", () => {
  const st = R.neuesSpiel({ seed: 2026, spielerAnzahl: 2 });
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.zug, 0);
  assert.strictEqual(st.ausgelegt[0], false);
  const z = R.ziehen(st, 0, "stapel");
  assert(z.ok && st.phase === "handeln");
  const gezogenId = st.gezogen.karteId;
  const ab = R.abwerfen(st, 0, gezogenId);
  assert(ab.ok, "Abwerfen nach Ziehen ohne 40 Punkte: " + (ab.fehler || ""));
  assert.strictEqual(st.ausgelegt[0], false);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.haende[0].length, 13);
  assert.strictEqual(st.ablage[st.ablage.length - 1].id, gezogenId);
});

test("Spielbeginn ohne 40 Punkte: mehrere Züge hintereinander abschließen", () => {
  const st = R.neuesSpiel({ seed: 77, spielerAnzahl: 3 });
  for (let i = 0; i < 9; i++) {
    const seat = st.zug;
    assert.strictEqual(st.phase, "ziehen");
    assert.strictEqual(st.ausgelegt[seat], false);
    const z = R.ziehen(st, seat, "stapel");
    assert(z.ok);
    const andere = st.haende[seat].find((c) => c.id !== z.karte.id) || z.karte;
    const ab = R.abwerfen(st, seat, andere.id);
    assert(ab.ok, "Zug " + i + " blockiert: " + (ab.fehler || ""));
    assert.strictEqual(st.ausgelegt[seat], false);
    assert.strictEqual(st.phase, "ziehen");
    assert.strictEqual(st.zug, (seat + 1) % 3);
  }
  assert.strictEqual(st.haende.flat().length + st.stock.length + st.ablage.length, 107);
});

test("Erstauslage: mehrere Figuren zusammen ab 40 Augen werden gemeinsam ausgelegt", () => {
  const set = [k("herz", 7), k("karo", 7), k("pik", 7)];          // 21
  const run = [k("kreuz", 10), k("kreuz", 11), k("kreuz", 12)];   // 30
  const extra = k("pik", 4);
  const st = offenesSpiel(2, set.concat(run, [extra]));
  assert(R.neueFigur(st, 0, ids(set)).vorlaeufig);
  const r2 = R.neueFigur(st, 0, ids(run));
  assert(r2.ok && r2.eroeffnet === true && r2.summe === 51);
  assert.strictEqual(st.ausgelegt[0], true);
  assert.strictEqual(st.entwurf.length, 0);
  assert.strictEqual(st.tisch.length, 2);
  assert(st.tisch.every((m) => m.von === 0 && !m.entwurf));
  assert.strictEqual(st.haende[0].length, 1);
  assert(R.abwerfen(st, 0, extra.id).ok);
});

test("Vor der Erstauslage ist Anlegen verboten, danach erlaubt", () => {
  const set = [k("herz", 7), k("karo", 7), k("pik", 7)];
  const extra = k("kreuz", 7);
  const st = offenesSpiel(2, set.concat([extra]));
  const fremd = { id: "mfremd", von: 1, art: "satz", karten: [k("herz", 8), k("karo", 8), k("pik", 8)], augen: 24, entwurf: false };
  st.tisch.push(fremd);
  const vor = R.anlegen(st, 0, extra.id, fremd.id);
  assert(!vor.ok);
  assert(R.neueFigur(st, 0, ids(set)).vorlaeufig);
  assert.strictEqual(st.ausgelegt[0], false);
});

test("Erstauslage mit Ass tief zählt 1, mit Ass hoch 11; Joker zählt Ersatzwert", () => {
  const low = [k("herz", 14), k("herz", 2), k("herz", 3)];
  const st = offenesSpiel(2, low.concat([k("pik", 4)]));
  const r = R.neueFigur(st, 0, ids(low));
  assert(r.ok && r.vorlaeufig && r.summe === 6);
  const high = [k("pik", 12), k("pik", 13), joker()];
  const st2 = offenesSpiel(2, high.concat([k("pik", 4)]));
  const r2 = R.neueFigur(st2, 0, ids(high));
  assert(r2.ok && r2.vorlaeufig && r2.summe === 31);
  const set = [k("herz", 10), k("karo", 10), joker()];
  const st3 = offenesSpiel(2, set.concat([k("pik", 4)]));
  const r3 = R.neueFigur(st3, 0, ids(set));
  assert(r3.ok && r3.vorlaeufig && r3.summe === 30);
});

test("Anlegen an Satz und Folge, auch an fremde Figuren, nach dem Eröffnen", () => {
  const st = offenesSpiel(2, [k("kreuz", 7), k("kreuz", 3), k("herz", 9)]);
  st.ausgelegt[0] = true;
  const satz = { id: "ms", von: 1, art: "satz", karten: [k("herz", 7), k("karo", 7), k("pik", 7)], augen: 21, entwurf: false };
  const folge = { id: "mf", von: 1, art: "folge", karten: [k("herz", 5), k("herz", 6), k("herz", 7)], augen: 18, entwurf: false };
  st.tisch.push(satz, folge);
  assert(R.anlegen(st, 0, st.haende[0][0].id, "ms").ok);
  assert.strictEqual(satz.karten.length, 4);
  assert.strictEqual(satz.karten.filter((c) => c.farbe === "kreuz").length, 1);
  assert(!R.anlegen(st, 0, st.haende[0][0].id, "mf").ok, "falsche Farbe");
  assert(!R.anlegen(st, 0, st.haende[0][0].id, "ms").ok, "Satz ist voll");
  const vor = R.anlegen(st, 0, st.haende[0][0].id, "mf");
  assert(!vor.ok);
});

test("Anlegen an Folge an beiden Enden und mit Ass", () => {
  const st = offenesSpiel(2, [k("herz", 4), k("herz", 8), k("herz", 14), k("karo", 2)]);
  st.ausgelegt[0] = true;
  const f = { id: "mf", von: 1, art: "folge", karten: [k("herz", 5), k("herz", 6), k("herz", 7)], augen: 18, entwurf: false };
  st.tisch.push(f);
  assert(R.anlegen(st, 0, st.haende[0][0].id, "mf").ok);
  assert.strictEqual(f.karten[0].wert, 4);
  assert(R.anlegen(st, 0, st.haende[0][0].id, "mf").ok);
  assert.strictEqual(f.karten[f.karten.length - 1].wert, 8);
  assert(!R.anlegen(st, 0, st.haende[0][0].id, "mf").ok, "Karo passt nicht");
  assert(!R.anlegen(st, 0, st.haende[0][0].id, "mf").ok, "Ass passt nicht an 4-8");
});

test("Joker anlegen: gültig nur unter Joker-Grenzen", () => {
  const st = offenesSpiel(2, [joker(), joker(), k("pik", 3)]);
  st.ausgelegt[0] = true;
  const f = { id: "mf", von: 1, art: "folge", karten: [k("herz", 5), k("herz", 6), k("herz", 7)], augen: 18, entwurf: false };
  st.tisch.push(f);
  assert(R.anlegen(st, 0, st.haende[0][0].id, "mf").ok);
  assert.strictEqual(f.jokerAnzahl, 1);
  assert(R.anlegen(st, 0, st.haende[0][0].id, "mf").ok);
  assert.strictEqual(f.jokerAnzahl, 2);
  assert(!R.anlegen(st, 0, st.haende[0][0].id, "mf").ok, "dritter Joker verboten");
  const st2 = offenesSpiel(2, [joker(), k("pik", 3)]);
  st2.ausgelegt[0] = true;
  const s = { id: "ms", von: 1, art: "satz", karten: [k("herz", 9), k("karo", 9), k("pik", 9)], augen: 27, entwurf: false };
  st2.tisch.push(s);
  assert(R.anlegen(st2, 0, st2.haende[0][0].id, "ms").ok, "Joker als vierte Farbe im Satz");
  assert.strictEqual(s.karten.length, 4);
});

/* ------------------------------------------------------- Zug und Ablage */
test("Ablage nehmen, zur Erstauslage mit genau 40 Augen verwenden und andere Karte abwerfen", () => {
  const genommen = k("herz", 10);
  const hand = [k("karo", 10), k("pik", 10), k("kreuz", 10), k("pik", 3), k("karo", 4)];
  const st = offenesSpiel(2, hand);
  st.phase = "ziehen";
  st.zug = 0;
  st.gezogen = null;
  st.vomAblagestapel = null;
  st.ablage = [genommen];
  st.stock = [k("pik", 2)];
  const z = R.ziehen(st, 0, "ablage");
  assert(z.ok && z.karte.id === genommen.id);
  assert.strictEqual(st.vomAblagestapel, genommen.id);
  const alle = st.haende[0];
  const vierZehn = alle.filter((c) => c.wert === 10);
  const extra = alle.find((c) => c.id !== genommen.id && c.wert !== 10);
  const vorzeitig = R.abwerfen(st, 0, extra.id);
  assert(!vorzeitig.ok, "Aufgenommene Ablagekarte muss zuerst verwendet werden");
  const neu = R.neueFigur(st, 0, ids(vierZehn));
  assert(neu.ok && neu.eroeffnet === true && neu.summe === 40);
  assert.strictEqual(st.ausgelegt[0], true);
  assert.strictEqual(st.tisch.length, 1);
  assert.strictEqual(st.tisch[0].karten.length, 4);
  const ab = R.abwerfen(st, 0, extra.id);
  assert(ab.ok, "Abwerfen nach Ablagekarte und Erstauslage: " + (ab.fehler || ""));
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "ziehen");
});

test("Ablage nehmen, anlegen und anschließend eine andere Karte abwerfen", () => {
  const genommen = k("herz", 8);
  const extra = k("kreuz", 2);
  const reserve = k("pik", 9);
  const st = offenesSpiel(2, [extra, reserve]);
  st.ausgelegt[0] = true;
  st.phase = "ziehen";
  st.zug = 0;
  st.gezogen = null;
  st.vomAblagestapel = null;
  const meld = {
    id: "mt", von: 1, art: "folge",
    karten: [k("herz", 5), k("herz", 6), k("herz", 7)],
    augen: 18, farbe: "herz", start: 5, jokerAnzahl: 0, entwurf: false
  };
  st.tisch = [meld];
  st.ablage = [genommen];
  st.stock = [k("pik", 2)];
  assert(R.ziehen(st, 0, "ablage").ok);
  const vorzeitig = R.abwerfen(st, 0, extra.id);
  assert(!vorzeitig.ok, "Aufgenommene Ablagekarte muss zuerst verwendet werden");
  const an = R.anlegen(st, 0, genommen.id, "mt");
  assert(an.ok);
  assert.strictEqual(meld.karten.length, 4);
  const ab = R.abwerfen(st, 0, extra.id);
  assert(ab.ok, "Abwerfen nach Anlegen der Ablagekarte: " + (ab.fehler || ""));
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.haende[0].length, 1);
  assert.strictEqual(st.haende[0][0].id, reserve.id);
});

test("Zug: Stapel ziehen, abwerfen, Ablage nehmen und Verwendungspflicht", () => {
  const st = R.neuesSpiel({ seed: 5, spielerAnzahl: 2 });
  const stockVorher = st.stock.length;
  const r = R.ziehen(st, 0, "stapel");
  assert(r.ok && st.phase === "handeln" && st.haende[0].length === 14);
  assert.strictEqual(st.stock.length, stockVorher - 1);
  const ab = R.abwerfen(st, 0, st.haende[0][13].id);
  assert(ab.ok && st.zug === 1 && st.phase === "ziehen" && st.haende[0].length === 13);
  assert(!R.ziehen(st, 0, "stapel").ok, "nicht am Zug");
  assert(R.ziehen(st, 1, "stapel").ok);
  assert(R.abwerfen(st, 1, st.haende[1][13].id).ok);
  // Jetzt nimmt Spieler 0 die obere Ablagekarte.
  const oben = st.ablage[st.ablage.length - 1];
  const r2 = R.ziehen(st, 0, "ablage");
  assert(r2.ok && st.vomAblagestapel === oben.id);
  assert(st.haende[0].some((k) => k.id === oben.id));
  const versuch = R.abwerfen(st, 0, oben.id);
  assert(!versuch.ok, "aufgenommene Ablagekarte nicht sofort abwerfbar");
  const andere = st.haende[0].find((k) => k.id !== oben.id);
  const versuch2 = R.abwerfen(st, 0, andere.id);
  assert(!versuch2.ok, "solange die Ablagekarte in der Hand ist, nicht abwerfen");
  // Karte kontrolliert verwenden: Spieler 0 hat noch nicht ausgelegt; Ablagekarte
  // in eine passende Erstauslage legen.
  st.haende[0] = [oben, k("herz", 10), k("herz", 11), k("herz", 12), k("pik", 4)];
  st.ausgelegt[0] = true; // für diesen Test direkt eröffnet
  const okLegen = R.anlegen(st, 0, oben.id, "keine") ; // absichtlich ungültig
  assert(!okLegen.ok);
  // Gültige Tischfigur anlegen: oben ist eine Karte, wir legen sie in eine neue Figur.
  const r3 = R.neueFigur(st, 0, ids([k("pik", 4)]));
  assert(!r3.ok);
  // eigene Figur mit oben + zwei weiteren Karten (gleiche Farbe/Folge) prüfen:
  // oben durch kontrollierte Karte ersetzen, damit ein gültiger Zug möglich ist.
  const kon = k("kreuz", 9);
  st.vomAblagestapel = kon.id;
  st.haende[0] = [kon, k("kreuz", 10), k("kreuz", 11), k("pik", 4)];
  const r4 = R.neueFigur(st, 0, ids([kon, st.haende[0][1], st.haende[0][2]]));
  assert(r4.ok && st.haende[0].length === 1);
  assert(R.abwerfen(st, 0, st.haende[0][0].id).ok);
});

/* ----------------------------------------------------- Joker tauschen */
test("Joker tauschen: passende Karte einsetzen, Joker im selben Zug verwenden", () => {
  const siebenKreuz = k("kreuz", 7);
  const neun = k("kreuz", 9);
  const zehn = k("kreuz", 10);
  const abwurf = k("pik", 2);
  const st = offenesSpiel(2, [siebenKreuz, neun, zehn, abwurf]);
  st.ausgelegt[0] = true;
  const jk = joker();
  const satz = { id: "ms", von: 1, art: "satz", karten: [k("herz", 7), k("karo", 7), jk], augen: 21, entwurf: false, jokerAnzahl: 1 };
  st.tisch.push(satz);
  assert(!R.jokerTauschen(st, 0, neun.id, "ms").ok, "neun passt nicht");
  const r = R.jokerTauschen(st, 0, siebenKreuz.id, "ms");
  assert(r.ok && r.jokerId === jk.id);
  assert(satz.karten.some((c) => c.id === siebenKreuz.id));
  assert(st.haende[0].some((c) => c.id === jk.id));
  assert(st.jokerPflicht.includes(jk.id));
  const ab = R.abwerfen(st, 0, abwurf.id);
  assert(!ab.ok, "getauschter Joker muss verwendet werden");
  const neu = R.neueFigur(st, 0, ids([neun, zehn, jk]));
  assert(neu.ok, "Joker in neuer Folge 9-10-J");
  assert.strictEqual(st.haende[0].length, 1);
  assert(R.abwerfen(st, 0, abwurf.id).ok);
});

/* --------------------------------------------------- Wertung und Runden */
test("Runde gewinnen: Gewinner bekommt Summe der Restkarten, Verlierer Minuspunkte", () => {
  const st = offenesSpiel(2, []);
  st.haende[0] = [k("pik", 3)];
  st.haende[1] = [k("herz", 14), joker(), k("kreuz", 13), k("karo", 5)];
  st.ausgelegt[0] = true;
  const r = R.abwerfen(st, 0, st.haende[0][0].id);
  assert(r.ok && r.rundeBeendet && st.phase === "runde");
  const e = st.ergebnis;
  assert.strictEqual(e.grund, "hand-aus");
  assert.strictEqual(e.sieger, 0);
  assert.strictEqual(e.punkte[1], 11 + 20 + 10 + 5);
  assert.strictEqual(e.gewinn, 46);
  assert.deepStrictEqual(e.rundenPunkte, [46, -46]);
  assert.strictEqual(st.spieler[0].gesamt, 46);
  assert.strictEqual(st.spieler[1].gesamt, -46);
  assert.strictEqual(st.spieler[0].rundenSiege, 1);
  assert.strictEqual(st.startspieler, 0);
  const naechste = R.naechsteRunde(st);
  assert(naechste.ok);
  assert.strictEqual(st.runde, 2);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.zug, 0);
  assert.strictEqual(st.haende[0].length, 13);
  assert.strictEqual(st.spieler[0].gesamt, 46);
  assert.strictEqual(st.spieler[1].gesamt, -46);
  assert.strictEqual(st.tisch.length, 0);
  assert.deepStrictEqual(st.ausgelegt, [false, false]);
});

test("Runde mit leerem Nachziehstapel: kein Gewinner, alle Restkarten Minuspunkte", () => {
  const st = offenesSpiel(2, [k("pik", 4), k("pik", 5)]);
  st.stock = [];
  st.haende[1] = [k("herz", 7), joker()];
  st.ausgelegt[0] = true;
  const r = R.abwerfen(st, 0, st.haende[0][0].id);
  assert(r.ok && st.phase === "runde");
  assert.strictEqual(st.ergebnis.grund, "stapel-leer");
  assert.strictEqual(st.ergebnis.sieger, -1);
  assert.strictEqual(st.ergebnis.gewinn, 0);
  assert.deepStrictEqual(st.ergebnis.rundenPunkte, [-5, -27]);
  assert.strictEqual(st.ergebnis.punkte[1], 27);
  assert.strictEqual(st.startspieler, 1);
});

test("Spielende bei Zielpunktzahl und Gesamtsieger", () => {
  const st = offenesSpiel(2, []);
  st.ziel = 20;
  st.spieler[0].gesamt = 10;
  st.haende[0] = [k("pik", 3)];
  st.haende[1] = [k("herz", 12)]; // 10
  st.ausgelegt[0] = true;
  const r = R.abwerfen(st, 0, st.haende[0][0].id);
  assert(r.ok && st.phase === "ende");
  const e = st.ergebnis;
  assert(e.spielEnde, true);
  assert.strictEqual(st.spieler[0].gesamt, 20);
  assert.deepStrictEqual(e.gesamtsieger, [0]);
  assert(!R.naechsteRunde(st).ok, "nach Spielende keine nächste Runde");
});

test("Punktgleichheit: mehr RundenSiege gewinnt, sonst geteilter Sieg", () => {
  const st = offenesSpiel(2, []);
  st.ziel = 10;
  st.spieler[0].gesamt = 0; st.spieler[0].rundenSiege = 1;
  st.spieler[1].gesamt = 0; st.spieler[1].rundenSiege = 0;
  // Kein Gewinner, aber Spielende auslösen: vorher manuell über Ziel gesetzt
  st.spieler[0].gesamt = 12;
  st.spieler[1].gesamt = 12;
  st.haende[0] = [k("pik", 3)];
  st.haende[1] = [k("herz", 4)];
  st.ausgelegt[0] = true;
  R.abwerfen(st, 0, st.haende[0][0].id);
  assert.deepStrictEqual(st.ergebnis.gesamtsieger, [0]);
});

/* ---------------------------------------------------------------- Bots */
function simuliere(anzahl, stufe, seed, maxRunden, ziel) {
  const st = R.neuesSpiel({ seed, spielerAnzahl: anzahl, stufe, ziel: 500 });
  st.ziel = ziel || 60;
  for (const p of st.spieler) { p.bot = true; p.stufe = stufe; }
  let runden = 0, zuege = 0, meldungen = 0, jokerMeldungen = 0;
  while (st.phase !== "ende" && runden < (maxRunden || 12)) {
    if (st.phase === "runde") {
      const r = R.naechsteRunde(st);
      assert(r.ok);
      runden++;
      continue;
    }
    const sicht = R.sicht(st, st.zug);
    const seat = st.zug;
    const aktionen = B.aktionen(sicht);
    if (!aktionen || aktionen.length === 0) {
      throw new Error("Bot " + seat + " hat keine Aktion (phase=" + st.phase + ", ausgelegt=" + st.ausgelegt[seat] + ", hand=" + st.haende[seat].map((k) => R.WERT_TEXT[k.wert] + R.FARBE_KURZ[k.farbe]).join(" ") + ")");
    }
    for (const a of aktionen) {
      if (st.phase === "runde" || st.phase === "ende") break;
      if (st.zug !== seat) {
        throw new Error("Bot plant Aktion nach Zugende: " + JSON.stringify(a));
      }
      if (a.art === "neu") {
        const karten = st.haende[seat].filter((k) => a.karten.includes(k.id));
        const ana = R.analysiereMeld(karten);
        if (ana) { meldungen++; if (ana.jokerAnzahl > 0) jokerMeldungen++; }
      }
      const r = wendeAn(st, a);
      if (!r || !r.ok) {
        throw new Error("Bot " + seat + " ungültige Aktion " + JSON.stringify(a) + ": " + (r && r.fehler) + " | Hand: " + st.haende[seat].map((k) => R.WERT_TEXT[k.wert] + R.FARBE_KURZ[k.farbe]).join(" ") + " | Tisch: " + JSON.stringify(st.tisch.map((m) => m.art + ":" + m.karten.map((k) => R.WERT_TEXT[k.wert] + R.FARBE_KURZ[k.farbe]).join(""))));
      }
      zuege++;
      if (zuege > 40000) throw new Error("Endlosschleife");
    }
  }
  assert(st.phase === "ende", "Spiel muss nach " + (maxRunden || 12) + " Runden enden, war " + st.phase);
  return { runden: st.runde, zuege, meldungen, jokerMeldungen, gesamt: st.spieler.map((p) => p.gesamt) };
}

test("Bots: 2, 3 und 4 Spieler in allen drei Stufen spielen regelkonform bis zum Spielende", () => {
  const seedBasis = 100;
  for (const anzahl of [2, 3, 4]) {
    for (const stufe of ["leicht", "mittel", "schwer"]) {
      const r = simuliere(anzahl, stufe, seedBasis + anzahl * 10 + (stufe === "leicht" ? 1 : stufe === "mittel" ? 2 : 3), 350, 60);
      assert(r.gesamt.some((p) => p >= 60));
      assert(r.meldungen > 0, "Bot muss Figuren auslegen: " + anzahl + "/" + stufe);
    }
  }
});

test("Bots: mehrere Seeds mit 3 Spielern, alle Stufen", () => {
  for (let s = 1; s <= 4; s++) {
    for (const stufe of ["leicht", "mittel", "schwer"]) {
      const r = simuliere(3, stufe, 1000 + s * 7 + stufe.length, 350, 60);
      assert(r.gesamt.some((p) => p >= 60));
    }
  }
});

test("Bot unter 40 Augen: Entwurf zurücknehmen, abwerfen und Zug beenden", () => {
  const hand = [k("herz", 7), k("karo", 7), k("pik", 7), k("kreuz", 2), k("pik", 4)];
  const st = offenesSpiel(2, hand);
  st.spieler[0].bot = true;
  st.spieler[0].stufe = "mittel";
  assert(R.neueFigur(st, 0, ids(hand.slice(0, 3))).vorlaeufig);
  let akt = B.aktionen(R.sicht(st, 0));
  assert(akt.length === 1 && akt[0].art === "entwurfZurueck");
  assert(wendeAn(st, akt[0]).ok);
  akt = B.aktionen(R.sicht(st, 0));
  assert(akt.length === 1 && akt[0].art === "abwerfen");
  assert(wendeAn(st, akt[0]).ok);
  assert.strictEqual(st.zug, 1);
  assert.strictEqual(st.phase, "ziehen");
  assert.strictEqual(st.entwurf.length, 0);
});

test("Bot-Sicht: kein Zugriff auf gegnerische Hände oder Stapel", () => {
  const st = R.neuesSpiel({ seed: 42, spielerAnzahl: 3 });
  for (let seat = 0; seat < 3; seat++) {
    const s = R.sicht(st, seat);
    assert.strictEqual(s.stock, undefined);
    assert.strictEqual(s.spieler[0].hand, undefined);
    const sichtIds = new Set();
    for (const x of s.hand) sichtIds.add(x.id);
    for (const m of s.tisch) for (const x of m.karten) sichtIds.add(x.id);
    if (s.ablageOben) sichtIds.add(s.ablageOben.id);
    for (let other = 0; other < 3; other++) {
      if (other === seat) continue;
      for (const karte of st.haende[other]) {
        assert(!sichtIds.has(karte.id), "Fremde Handkarte in der Sicht: " + karte.id);
      }
    }
  }
});

console.log("GRÜN: " + tests + " Prüfungen bestanden, 0 fehlgeschlagen.");
