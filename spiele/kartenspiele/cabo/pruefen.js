/* Prüfungen für Cabo nach der verbindlichen Fassung
   (Bezier Games, zweite Ausgabe 2019). Aufruf: node pruefen.js */
const R = require("./regeln.js");
const B = require("./bot.js");

let gut = 0, schlecht = 0;
function pruefe(name, bed, info) {
  if (bed) { gut++; return; }
  schlecht++;
  console.log("FEHLT: " + name + (info !== undefined ? "  [" + info + "]" : ""));
}
function gleich(name, ist, soll) {
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), JSON.stringify(ist) + " != " + JSON.stringify(soll));
}
function fehlerBei(name, r) {
  pruefe(name, r && r.ok === false && typeof r.fehler === "string", JSON.stringify(r));
}
function rng(saat) {
  let a = saat >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hand = (g, s) => g.spieler[s].hand;
const oben = (g) => g.ablage[g.ablage.length - 1];
function bestand(g) {
  const a = g.deck.slice();
  for (const w of g.ablage) a.push(w);
  for (const p of g.spieler) for (const w of p.hand) if (w !== null) a.push(w);
  if (g.gezogen) a.push(g.gezogen.wert);
  return a;
}
function gleicherBestand(g) {
  const a = bestand(g);
  if (a.length !== 52) return false;
  const soll = R.vollesDeck().slice().sort((x, y) => x - y);
  const ist = a.slice().sort((x, y) => x - y);
  return JSON.stringify(ist) === JSON.stringify(soll);
}

// ---------------------------------------------------------------- 1 Karten und Aufbau
{
  const deck = R.vollesDeck();
  const haeufig = {};
  for (const w of deck) haeufig[w] = (haeufig[w] || 0) + 1;
  let genau = deck.length === 52 && haeufig[0] === 2 && haeufig[13] === 2 && Object.keys(haeufig).length === 14;
  for (let w = 1; w <= 12; w++) if (haeufig[w] !== 4) genau = false;
  pruefe("1 Deck = 0/13 je 2, 1..12 je 4, zusammen 52", genau, haeufig);
  const misch = R.mischen(deck, rng(3));
  pruefe("1 Mischen erhält den Bestand", JSON.stringify(misch.slice().sort((x, y) => x - y)) === JSON.stringify(deck.slice().sort((x, y) => x - y)));
  pruefe("1 Mischen verändert die Reihenfolge", JSON.stringify(misch) !== JSON.stringify(deck));
}
for (const n of [2, 3, 4]) {
  const g = R.neuesSpiel({ namen: ["A", "B", "C", "D"].slice(0, n), bots: new Array(n).fill(true), rnd: rng(n + 10) });
  pruefe("1 " + n + " Spieler: je vier Karten", g.spieler.length === n && g.spieler.every(p => p.hand.length === 4 && R.anzahl(p.hand) === 4));
  pruefe("1 " + n + " Spieler: Stapel " + (52 - 4 * n - 1) + ", Ablage 1", g.deck.length === 52 - 4 * n - 1 && g.ablage.length === 1);
  pruefe("1 " + n + " Spieler: Bestand 52", gleicherBestand(g));
  pruefe("1 " + n + " Spieler: Phase anschauen", g.phase === "anschauen" && g.spieler.every(p => p.anschauen === 0));
  pruefe("1 " + n + " Spieler: Startspieler gültig", g.start >= 0 && g.start < n);
}
{
  const g5 = R.neuesSpiel({ namen: ["A", "B", "C", "D", "E"], bots: [true, true, true, true, true], rnd: rng(5) });
  pruefe("1 fünf Spieler werden auf vier begrenzt", g5.spieler.length === 4);
  const g = R.neuesSpiel({ namen: ["A", "B", "C"], bots: [false, true, true], rnd: rng(1) });
  const vorher = g.spieler.map(p => p.hand.slice());
  const w0 = g.spieler[0].hand[0];
  const a = R.anschauen(g, 0, 0);
  pruefe("1 Startblick zeigt die Karte", a.ok && a.zeigen.art === "start" && a.zeigen.wert === w0);
  pruefe("1 Startblick bleibt privat", g.wissen[0]["0:0"] === w0 && g.wissen[1]["0:0"] === undefined);
  fehlerBei("1 dieselbe Karte nicht zweimal ansehen", R.anschauen(g, 0, 0));
  fehlerBei("1 nicht mehr als zwei Karten ansehen", (() => { R.anschauen(g, 0, 1); return R.anschauen(g, 0, 2); })());
  pruefe("1 Reihenfolge bleibt beim Ansehen", JSON.stringify(g.spieler[0].hand) === JSON.stringify(vorher[0]));
  R.anschauen(g, 1, 0); R.anschauen(g, 1, 1);
  R.anschauen(g, 2, 0); R.anschauen(g, 2, 1);
  pruefe("1 danach aktiv, Startspieler dran", g.phase === "aktiv" && g.zug === g.start);
  pruefe("1 eigene Sicht kennt zwei Werte", R.sicht(g, 0).hand.filter(h => h.wert !== null).length === 2);
  pruefe("1 fremde Sicht kennt keine Werte", R.sicht(g, 1).spieler[0].karten.every(k => k.wert === null));
  fehlerBei("1 nach dem Start nicht mehr anschauen", R.anschauen(g, 0, 2));
}

// ---------------------------------------------------------------- 2 Ziehen, Tauschen, Abwerfen
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [11, 3] });
  const r = R.ziehen(g, 0);
  pruefe("2 ziehen", r.ok && g.gezogen.wert === 3 && g.gezogen.quelle === "stapel");
  pruefe("2 gezogene Karte bleibt vorerst geheim", R.sicht(g, 1).gezogen.quelle === "stapel" && R.sicht(g, 1).gezogen.wert === undefined);
  fehlerBei("2 nicht zweimal ziehen", R.ziehen(g, 0));
  R.tauschen(g, 0, 0);
  gleich("2 Karte behalten ersetzt an fester Position", hand(g, 0), [3, 5, 7, 4]);
  pruefe("2 alte Karte offen auf Ablage", oben(g) === 9 && g.ablage.length === 1);
  pruefe("2 neue Karte verdeckt, nur selbst bekannt", g.offen["0:0"] === undefined && g.wissen[0]["0:0"] === 3 && g.wissen[1]["0:0"] === undefined);
  pruefe("2 Zug weiter", g.zug === 1 && g.gezogen === null);
  fehlerBei("2 nicht am Zug", R.ziehen(g, 0));
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8, 6] });
  R.ziehen(g, 0);
  R.abwerfen(g, 0);
  gleich("2 Hand bleibt beim Abwerfen", hand(g, 0), [9, 5, 7, 4]);
  pruefe("2 Karte abgeworfen", oben(g) === 6 && g.ablage.length === 0 + 1 && g.zug === 1 && g.gezogen === null);
}
{
  // Öffentliche Notiz darf eine verdeckt gezogene Karte nicht verraten.
  const g = R.testZustand({ haende: [[9, 5, 8, 4], [1, 2, 3, 4]], deck: [6, 7], bots: [true, false] });
  R.ziehen(g, 0);
  R.tauschen(g, 0, 0);
  pruefe("2 Notiz verrät keine verdeckte Zieh-Karte", !g.note.includes("7"), g.note);
  const h = R.testZustand({ haende: [[8, 8, 5, 3], [1, 2, 3, 4]], deck: [6, 9], bots: [true, false] });
  R.ziehen(h, 0);
  R.satz(h, 0, [0, 1]);
  pruefe("2 Satz-Notiz verrät keine verdeckte Zieh-Karte", !h.note.includes("9"), h.note);
}

// ---------------------------------------------------------------- 3 Ablagestapel
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 2] });
  const r = R.vonAblage(g, 0);
  pruefe("3 Ablagekarte genommen", r.ok && g.gezogen.wert === 2 && g.gezogen.quelle === "ablage");
  fehlerBei("3 Ablagekarte löst keine Aktion aus", R.aktion(g, 0, "peek", -1, 0, -1));
  fehlerBei("3 Ablagekarte nicht abwerfbar", R.abwerfen(g, 0));
  R.tauschen(g, 0, 3);
  gleich("3 getauscht", hand(g, 0), [9, 5, 7, 2]);
  pruefe("3 alte Karte auf Ablage", oben(g) === 4 && g.ablage.length === 2);
  pruefe("3 genommene Karte liegt offen", R.sicht(g, 1).spieler[0].karten[3].offen === true && R.sicht(g, 1).spieler[0].karten[3].wert === 2);
  pruefe("3 alle kennen die offene Karte", g.wissen[0]["0:3"] === 2 && g.wissen[1]["0:3"] === 2);
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 2] });
  R.vonAblage(g, 0);
  R.zurueck(g, 0);
  pruefe("3 zurücklegen vor der Wahl", g.gezogen === null && oben(g) === 2 && g.zug === 0);
  fehlerBei("3 Zurücklegen nur mit Ablagekarte", (() => { R.ziehen(g, 0); return R.zurueck(g, 0); })());
}

// ---------------------------------------------------------------- 4 Peek, Spy, Swap
for (const w of [7, 8]) {
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [9, w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "peek", -1, 2, -1);
  pruefe("4 Peek " + w, r.ok && r.zeigen.wert === 3 && g.wissen[0]["0:2"] === 3);
  pruefe("4 Peek legt Aktionskarte ab", oben(g) === w && g.zug === 1 && R.anzahl(hand(g, 0)) === 4);
  pruefe("4 Peek bleibt privat und verdeckt", g.wissen[1]["0:2"] === undefined && g.offen["0:2"] === undefined);
  fehlerBei("4 Peek nicht auf offene Karte", (() => {
    const h = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [w], offen: { "0:2": true } });
    R.ziehen(h, 0);
    return R.aktion(h, 0, "peek", -1, 2, -1);
  })());
}
for (const w of [9, 10]) {
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [9, w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "spy", 1, 1, -1);
  pruefe("4 Spy " + w, r.ok && r.zeigen.wert === 6 && g.wissen[0]["1:1"] === 6);
  pruefe("4 Spy bleibt privat und verdeckt", g.wissen[1]["1:1"] === undefined && g.offen["1:1"] === undefined);
  pruefe("4 Spy legt Aktionskarte ab", oben(g) === w && g.zug === 1);
  fehlerBei("4 Spy nicht auf sich selbst", (() => {
    const h = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [w] });
    R.ziehen(h, 0);
    return R.aktion(h, 0, "spy", 0, 0, -1);
  })());
  fehlerBei("4 Spy nicht auf offene Karte", (() => {
    const h = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [w], offen: { "1:1": true } });
    R.ziehen(h, 0);
    return R.aktion(h, 0, "spy", 1, 1, -1);
  })());
}
for (const w of [11, 12]) {
  const g = R.testZustand({ haende: [[9, 1, 1, 1], [5, 6, 7, 8]], deck: [9, w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4 Swap " + w, r.ok);
  gleich("4 Karten getauscht", [hand(g, 0)[0], hand(g, 1)[2]], [7, 9]);
  pruefe("4 Swap ist blind", g.wissen[0]["0:0"] === undefined && g.wissen[0]["1:2"] === undefined && g.offen["0:0"] === undefined && g.offen["1:2"] === undefined);
  pruefe("4 Swap legt Aktionskarte ab", oben(g) === w && g.zug === 1);
  pruefe("4 Swap im Protokoll ohne Werte", !g.note.includes("9") && !g.note.includes("7"), g.note);
}
{
  // Wissen nach einem blinden Tausch: jeder behält nur, was er selbst kannte.
  const g = R.testZustand({ haende: [[7, 2, 3, 4], [5, 6, 9, 8]], deck: [9, 11], wissen: [{}, { "0:0": 7 }] });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4b kein Leck zu mir", g.wissen[0]["0:0"] === undefined && g.wissen[0]["1:2"] === undefined);
  pruefe("4b Gegner kennt seine neue 7", g.wissen[1]["1:2"] === 7);
  pruefe("4b Gegner kennt seine alte Karte nicht mehr am alten Platz", g.wissen[1]["0:0"] === undefined);
}
{
  const g = R.testZustand({ haende: [[7, 2, 3, 4], [5, 6, 9, 8]], deck: [9, 11], wissen: [{ "0:0": 7, "1:2": 9 }, { "0:0": 7, "1:2": 9 }] });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4c beidseitiges Wissen wandert mit", g.wissen[0]["0:0"] === 9 && g.wissen[0]["1:2"] === 7 && g.wissen[1]["0:0"] === 9 && g.wissen[1]["1:2"] === 7);
}
{
  // Ausrichtung bleibt bei der Karte: offene eigene Karte bleibt beim Gegner offen.
  const g = R.testZustand({
    haende: [[9, 2, 3, 4], [5, 6, 7, 8]], deck: [9, 11],
    offen: { "0:0": true }, wissen: [{ "0:0": 9, "1:2": 7 }, { "0:0": 9, "1:2": 7 }]
  });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4d offene Karte bleibt offen", g.offen["1:2"] === true && g.offen["0:0"] === undefined);
  pruefe("4d offene Karte für alle sichtbar", R.sicht(g, 0).spieler[1].karten[2].offen === true && R.sicht(g, 1).spieler[1].karten[2].wert === 9);
  pruefe("4d verdeckte Karte bleibt verdeckt", R.sicht(g, 1).spieler[0].karten[0].offen === false && g.wissen[0]["0:0"] === 7);
}
{
  // Umgekehrt: offene gegnerische Karte kommt offen zu mir, eigene bleibt verdeckt.
  const g = R.testZustand({
    haende: [[9, 2, 3, 4], [5, 6, 7, 8]], deck: [9, 11],
    offen: { "1:2": true }, wissen: [{ "0:0": 9, "1:2": 7 }, { "1:2": 7 }]
  });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4e Ziel offen -> bei mir offen", g.offen["0:0"] === true && R.sicht(g, 1).spieler[0].karten[0].wert === 7);
  pruefe("4e eigene verdeckte Karte bleibt verdeckt", g.offen["1:2"] === undefined && g.wissen[1]["1:2"] === undefined && g.wissen[0]["1:2"] === 9);
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [7, 9] });
  R.ziehen(g, 0);
  fehlerBei("4f Peek mit 9 verboten", R.aktion(g, 0, "peek", -1, 0, -1));
  const h = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [9, 7] });
  R.ziehen(h, 0);
  fehlerBei("4g Spy mit 7 verboten", R.aktion(h, 0, "spy", 1, 0, -1));
  fehlerBei("4h Swap mit 7 verboten", R.aktion(h, 0, "swap", 1, 0, 0));
  const i = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 7] });
  R.vonAblage(i, 0);
  fehlerBei("4i keine Aktion von der Ablage", R.aktion(i, 0, "swap", 1, 0, 0));
}

// ---------------------------------------------------------------- 5 Satz gleicher Karten
{
  const g = R.testZustand({ haende: [[8, 5, 8, 3], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, [2, 0]);
  pruefe("5 Zweiersatz erfolgreich", r.ok && !r.falsch);
  gleich("5 Hand danach (erster Platz, Lücke bleibt)", hand(g, 0), [2, 5, null, 3]);
  pruefe("5 Kartenzahl 3, Summe 10", R.anzahl(hand(g, 0)) === 3 && R.summe(hand(g, 0)) === 10);
  pruefe("5 keine Extra-Karte, Ablage 8/8", g.gezogen === null && g.ablage.length === 2 && oben(g) === 8);
  pruefe("5 Zug weiter", g.zug === 1);
  pruefe("5 neue Karte nur selbst bekannt", g.wissen[0]["0:0"] === 2 && g.wissen[1]["0:0"] === undefined && g.offen["0:0"] === undefined);
}
{
  const g = R.testZustand({ haende: [[4, 4, 4, 9], [1, 2, 3, 4]], deck: [9, 1] });
  R.ziehen(g, 0);
  R.satz(g, 0, [0, 1, 2]);
  gleich("5 Dreiersatz", hand(g, 0), [1, null, null, 9]);
  pruefe("5 Dreiersatz: zwei Karten", R.anzahl(hand(g, 0)) === 2);
}
{
  const g = R.testZustand({ haende: [[6, 6, 6, 6], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  R.satz(g, 0, [0, 1, 2, 3]);
  gleich("5 Vierersatz", hand(g, 0), [2, null, null, null]);
  pruefe("5 Vierersatz: eine Karte", R.anzahl(hand(g, 0)) === 1);
}
{
  // Erfolgreicher Satz mit Karte vom Ablagestapel: neue Karte bleibt offen.
  const g = R.testZustand({ haende: [[8, 8, 5, 3], [1, 2, 3, 4]], deck: [9, 0], ablage: [4, 2] });
  R.vonAblage(g, 0);
  const r = R.satz(g, 0, [0, 1]);
  pruefe("5 Satz auch mit Ablagekarte", r.ok && !r.falsch && hand(g, 0)[0] === 2 && R.anzahl(hand(g, 0)) === 3);
  pruefe("5 Ablagekarte im Satz bleibt offen", g.offen["0:0"] === true && R.sicht(g, 1).spieler[0].karten[0].wert === 2);
}
{
  // Zweier-Misserfolg: offen liegen bleiben, gezogene Karte ans Ende, keine Zusatzkarte.
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  const vorher = hand(g, 0).slice();
  const r = R.satz(g, 0, [0, 1]);
  pruefe("5 Misserfolg Zweiersatz", r.ok && r.falsch === true && r.zeigen.karten.length === 2 && r.zeigen.extra === false);
  gleich("5 Misserfolg: Plätze unverändert", hand(g, 0).slice(0, 4), vorher);
  pruefe("5 Misserfolg: gezogene Karte am Ende", hand(g, 0).length === 5 && hand(g, 0)[4] === 2);
  pruefe("5 Misserfolg: gezogene Karte nur selbst bekannt", g.wissen[0]["0:4"] === 2 && g.wissen[1]["0:4"] === undefined && g.offen["0:4"] === undefined);
  pruefe("5 Misserfolg: aufgedeckte Karten offen", R.sicht(g, 1).spieler[0].karten[0].offen && R.sicht(g, 1).spieler[0].karten[1].offen);
  pruefe("5 Misserfolg: Zug weiter, Bestand unverändert", g.zug === 1 && g.gezogen === null && bestand(g).length === 10);
}
for (const anzahl of [3, 4]) {
  const pos = anzahl === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [9, 7, 2] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, pos);
  const name = "5 Misserfolg " + anzahl + "er-Satz";
  pruefe(name + ": genau eine Zusatzkarte", r.ok && r.falsch && r.zeigen.extra === true);
  pruefe(name + ": zwei Karten dazu", hand(g, 0).length === 4 + 2 && hand(g, 0)[4] === 2 && hand(g, 0)[5] === 7);
  pruefe(name + ": Zusatzkarte unbekannt und verdeckt", g.wissen[0]["0:5"] === undefined && g.wissen[1]["0:5"] === undefined && R.sicht(g, 0).hand[5].wert === null && R.sicht(g, 0).hand[5].offen === false);
  pruefe(name + ": Bestand unverändert", bestand(g).length === 11);
}
{
  // Nur teilweise gleich (5,5,7) ist kein Satz; bei drei Karten eine Zusatzkarte.
  const g = R.testZustand({ haende: [[5, 5, 7, 1], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, [0, 1, 2]);
  pruefe("5 5,5,7 ist kein Satz", r.ok && r.falsch === true && r.zeigen.extra === true);
  pruefe("5 5,5,7: alle drei bleiben offen", [0, 1, 2].every(p => R.sicht(g, 1).spieler[0].karten[p].offen));
}
{
  // 11 und 12 sind trotz gleicher Aktion kein Satz.
  const g = R.testZustand({ haende: [[11, 12, 5, 3], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, [0, 1]);
  pruefe("5 11 und 12 kein Satz", r.ok && r.falsch === true);
}
{
  // Misserfolg mit Ablagekarte: gezogene Karte kommt offen ans Ende.
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [7], ablage: [2, 9] });
  R.vonAblage(g, 0);
  const r = R.satz(g, 0, [0, 1]);
  pruefe("5 Misserfolg mit Ablagekarte", r.ok && r.falsch && hand(g, 0)[4] === 9);
  pruefe("5 Misserfolg: Ablagekarte bleibt offen", g.offen["0:4"] === true && R.sicht(g, 1).spieler[0].karten[4].wert === 9);
  pruefe("5 Misserfolg: Ablagekarte nicht verdeckt", R.sicht(g, 0).hand[4].offen === true);
}
{
  // Kein zusätzlicher Zug, ungültige Auswahl.
  const g = R.testZustand({ haende: [[2, 2, 2, 2], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  R.satz(g, 0, [0, 1]);
  fehlerBei("5 nur eine Aktion je Zug", R.satz(g, 0, [2, 3]));
  const h = R.testZustand({ haende: [[2, 2, 3, 4], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(h, 0);
  fehlerBei("5 Satz braucht zwei Karten", R.satz(h, 0, [0]));
  fehlerBei("5 Satz nicht mit leerem Platz", (() => { h.spieler[0].hand[1] = null; return R.satz(h, 0, [0, 1]); })());
}
{
  // Deck Ende beim misslungenen Dreiersatz: keine Zusatzkarte, Runde endet.
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [9] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, [0, 1, 2]);
  pruefe("5 Misserfolg bei leerem Stapel: keine Zusatzkarte", r.ok && r.falsch && r.zeigen.extra === false && hand(g, 0).length === 5);
  pruefe("5 Misserfolg bei leerem Stapel: Runde endet", g.phase === "wertung" && g.rundenGrund === "stapel");
}

// ---------------------------------------------------------------- 6 Cabo und letzte Züge
{
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2]], deck: [9, 9, 9] });
  const r = R.cabo(g, 0);
  pruefe("6 Cabo", r.ok && g.caboVon === 0 && g.spieler[0].caboRufe === 1);
  pruefe("6 einer weniger Zug übrig", g.rest === 1 && g.zug === 1);
  fehlerBei("6 zweites Cabo verboten", R.cabo(g, 1));
  fehlerBei("6 Cabo nicht nach dem Ziehen", (() => {
    const h = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2]], deck: [9, 9, 9] });
    R.ziehen(h, 0);
    return R.cabo(h, 0);
  })());
}
{
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3]], deck: [9, 9, 9, 9] });
  R.cabo(g, 0);
  gleich("6 nach Cabo: B dran", [g.zug, g.rest], [1, 2]);
  R.ziehen(g, 1); R.abwerfen(g, 1);
  gleich("6 B hatte seinen Zug", [g.zug, g.rest], [2, 1]);
  R.ziehen(g, 2); R.abwerfen(g, 2);
  pruefe("6 C hatte seinen Zug, Wertung", g.phase === "wertung" && g.zug === 2);
  pruefe("6 Rufer nicht noch einmal dran", g.rundenPunkte[0] === 0 && g.rundenPunkte[1] === 8 && g.rundenPunkte[2] === 12);
}
{
  // Spy und Swap bleiben in den letzten Zügen erlaubt.
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2]], deck: [5, 9], caboVon: 0, rest: 1, zug: 1 });
  R.ziehen(g, 1);
  const r = R.aktion(g, 1, "spy", 0, 0, -1);
  pruefe("6 Spy nach Cabo erlaubt", r.ok && r.zeigen.wert === 1);
  const h = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2]], deck: [5, 11], caboVon: 0, rest: 1, zug: 1 });
  R.ziehen(h, 1);
  const s = R.aktion(h, 1, "swap", 0, 0, 1);
  pruefe("6 Swap nach Cabo erlaubt", s.ok && hand(h, 1)[0] === 1 && hand(h, 0)[1] === 2);
}

// ---------------------------------------------------------------- 7 Wertung
{
  // Erfolgreiches Cabo, allein kleinste Summe.
  const g = R.testZustand({ haende: [[0, 0, null, null], [1, 1, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("7 erfolgreiches Cabo: Rufer 0, anderer Summe", g.rundenPunkte, [0, 2]);
  pruefe("7 erfolgreiches Cabo: Runde gewertet", g.phase === "wertung" && g.rundenGrund === "cabo");
}
{
  // Erfolgreiches Cabo bei Gleichstand: nur Rufer 0, anderer bekommt seine Summe.
  const g = R.testZustand({ haende: [[5, 5, null, null], [5, 5, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("7 Cabo mit Gleichstand: nur der Rufer 0", g.rundenPunkte, [0, 10]);
}
{
  // Gescheitertes Cabo: der eigentliche kleinste Spieler bekommt seine Summe, nicht 0.
  const g = R.testZustand({ haende: [[5, 5, null, null], [2, 3, null, null], [1, 1, 1, 1]], deck: [9], punkte: [0, 0, 0], caboVon: 0 });
  R.werten(g);
  gleich("7 gescheitertes Cabo: Rufer +10, andere ihre Summe", g.rundenPunkte, [20, 5, 4]);
  pruefe("7 gescheitertes Cabo: kein 0 für den kleineren Spieler", g.rundenPunkte[1] === 5 && g.rundenPunkte[2] === 4);
}
{
  // Runde ohne Cabo (Stapel leer): alle bekommen ihre Summe, niemand 0.
  const g = R.testZustand({ haende: [[2, 3, null, null], [4, 4, null, null], [0, 1, null, null]], deck: [], punkte: [0, 0, 0] });
  R.werten(g);
  gleich("7 ohne Cabo: alle ihre Summe", g.rundenPunkte, [5, 8, 1]);
  pruefe("7 ohne Cabo: Grund Stapel", g.rundenGrund === "stapel");
  pruefe("7 ohne Cabo: kleinster bekommt keine 0", g.rundenPunkte[2] === 1);
}
{
  // Kamikaze nur mit genau zwei 12ern, beiden 13ern und keinen weiteren Karten.
  const g = R.testZustand({ haende: [[12, 12, 13, 13], [0, 0, null, null]], deck: [9], punkte: [0, 0], caboVon: 1 });
  R.werten(g);
  gleich("7 Kamikaze", g.rundenPunkte, [0, 50]);
  pruefe("7 Kamikaze gibt allen anderen 50", g.spieler[1].punkte === 50);
  const h = R.testZustand({ haende: [[12, 12, 13, 12], [1, 1, null, null]], deck: [9], punkte: [0, 0] });
  R.werten(h);
  pruefe("7 kein Kamikaze ohne beide 13er", h.rundenPunkte[0] !== 0);
  const i = R.testZustand({ haende: [[12, 12, 13, 13, 5], [1, 1, null, null]], deck: [9], punkte: [0, 0] });
  R.werten(i);
  gleich("7 kein Kamikaze mit Zusatzkarte", i.rundenPunkte, [55, 2]);
  const j = R.testZustand({ haende: [[12, 12, 13, 13, null, null], [1, 1, null, null]], deck: [9], punkte: [0, 0] });
  R.werten(j);
  gleich("7 Kamikaze trotz leerer Plätze", j.rundenPunkte, [0, 50]);
  const k = R.testZustand({ haende: [[12, 12, 13, 13], [1, 1, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(k);
  gleich("7 Kamikaze trotz Cabo des Betroffenen", k.rundenPunkte, [0, 50]);
}

// ---------------------------------------------------------------- 8 Hundert, Spielende, Startspieler
{
  const g = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [95, 0] });
  R.werten(g);
  pruefe("8 genau 100 wird 50", g.spieler[0].punkte === 50 && g.spieler[0].ruecksetzer === true);
  pruefe("8 Partie läuft weiter", g.phase === "wertung");
  g.spieler[0].punkte = 95; g.phase = "aktiv"; g.rundenPunkte = [];
  R.werten(g);
  pruefe("8 zweites Mal genau 100 bleibt 100", g.spieler[0].punkte === 100);
  pruefe("8 Rücksetzer nur einmal", g.spieler[0].ruecksetzer === true);
}
{
  const g = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [98, 0] });
  R.werten(g);
  pruefe("8 über 100 beendet", g.spieler[0].punkte === 103 && g.phase === "ende");
  pruefe("8 Sieger ist der niedrigste", g.sieger === "S2");
}
{
  // Genau 100 beendet nicht; 101 schon.
  const h = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [95, 0] });
  R.werten(h);
  pruefe("8 genau 100 beendet nicht", h.phase === "wertung");
  const i = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [96, 0] });
  R.werten(i);
  pruefe("8 101 beendet", i.phase === "ende" && i.sieger === "S2");
}
{
  // Gleichstand beim Spielende: die niedrigere Punktzahl der letzten Runde gewinnt.
  const h = R.testZustand({ haende: [[1, 1, null, null], [1, 1, 2, null], [9, 9, null, null]], deck: [9], punkte: [103, 101, 120] });
  R.werten(h);
  pruefe("8 Gleichstand 105/105 über die letzte Runde", h.phase === "ende" && h.spieler[0].punkte === 105 && h.spieler[1].punkte === 105 && h.sieger === "S1");
  const g = R.testZustand({ haende: [[1, 1, null, null], [1, 1, null, null]], deck: [9], punkte: [101, 101] });
  R.werten(g);
  pruefe("8 Gleichstand bleibt Gleichstand (geteilte Sieger)", g.phase === "ende" && g.sieger === "S1 und S2");
}
{
  // Startspieler der nächsten Runde: niedrigste Rundenpunkte, nicht niedrigste Gesamtpunkte.
  const g = R.testZustand({ haende: [[5, 5], [0, 1], [2, 2]], deck: [9], punkte: [10, 80, 30], caboVon: -1 });
  g.rundenPunkte = [10, 2, 4]; g.phase = "wertung"; g.start = 0;
  R.weiter(g);
  pruefe("8 Startspieler = niedrigste Rundenpunkte (B)", g.start === 1 && g.zug === 1);
  pruefe("8 neue Runde beginnt", g.phase === "anschauen" && g.runde === 2 && g.spieler.every(p => p.anschauen === 0));
  pruefe("8 neue Runde: Bestand 52 und Stapel voll", gleicherBestand(g) && g.deck.length === 52 - 4 * 3 - 1 && g.ablage.length === 1);
  pruefe("8 neue Runde: Wissen/Offen/Cabo/Zug zurückgesetzt", g.wissen.every(m => Object.keys(m).length === 0) && Object.keys(g.offen).length === 0 && g.caboVon === -1 && g.gezogen === null && g.zuege === 0 && g.rundenPunkte.length === 0);
  pruefe("8 Gesamtpunkte bleiben erhalten", g.spieler[0].punkte === 10 && g.spieler[1].punkte === 80 && g.spieler[2].punkte === 30);
}
{
  // Gleichstand der Rundenpunkte: dem bisherigen Startspieler am nächsten (im Uhrzeigersinn).
  const g = R.testZustand({ haende: [[1], [2], [3], [4]], deck: [9], punkte: [0, 0, 0, 0] });
  g.rundenPunkte = [6, 2, 4, 2]; g.phase = "wertung"; g.start = 0;
  R.weiter(g);
  pruefe("8 Gleichstand: nächster im Uhrzeigersinn (Sitz 1)", g.start === 1);
  const h = R.testZustand({ haende: [[1], [2], [3], [4]], deck: [9], punkte: [0, 0, 0, 0] });
  h.rundenPunkte = [2, 2, 4, 2]; h.phase = "wertung"; h.start = 3;
  R.weiter(h);
  pruefe("8 Gleichstand: bisheriger Startspieler bleibt bei Abstand 0", h.start === 3);
  const i = R.testZustand({ haende: [[1], [2], [3], [4]], deck: [9], punkte: [0, 0, 0, 0] });
  i.rundenPunkte = [2, 2, 4, 4]; i.phase = "wertung"; i.start = 3;
  R.weiter(i);
  pruefe("8 Gleichstand: Sitz 0 ist von 3 am nächsten", i.start === 0);
}
{
  // Rücksetzer-Flag bleibt über Runden erhalten.
  const g = R.testZustand({ haende: [[1], [2]], deck: [9], punkte: [50, 10], ruecksetzer: [true, false] });
  R.werten(g);
  R.weiter(g);
  pruefe("8 Rücksetzer-Flag bleibt erhalten", g.spieler[0].ruecksetzer === true && g.spieler[1].ruecksetzer === false);
}
{
  // Nach dem Ende ist kein weiterer Rundenwechsel möglich.
  const g = R.testZustand({ haende: [[9, 9], [0, 0]], deck: [9], punkte: [98, 0] });
  R.werten(g);
  fehlerBei("8 nach Partieende keine nächste Runde", R.weiter(g));
}

// ---------------------------------------------------------------- 9 Leerer Nachziehstapel
{
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [9], ablage: [4] });
  R.ziehen(g, 0);
  pruefe("9 letzte Karte gezogen, Runde noch nicht vorbei", g.deck.length === 0 && g.gezogen.wert === 9 && g.phase === "aktiv");
  R.abwerfen(g, 0);
  pruefe("9 nach dem Zug endet die Runde", g.phase === "wertung" && g.rundenGrund === "stapel");
  gleich("9 Wertung ohne Cabo: alle Summen", g.rundenPunkte, [10, 26]);
  pruefe("9 kein Nachmischen", g.deck.length === 0 && g.ablage.length === 2 && g.ablage[0] === 4 && g.ablage[1] === 9);
}
{
  // Aktion mit der letzten Karte: Aktion wird ausgeführt, danach endet die Runde.
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [7] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "peek", -1, 2, -1);
  pruefe("9 letzte Karte als Peek nutzbar", r.ok && r.zeigen.wert === 3 && g.phase === "wertung" && g.rundenGrund === "stapel");
  pruefe("9 Peek-Karte auf Ablage", oben(g) === 7 && g.deck.length === 0);
}
{
  // Cabo läuft, aber der Stapel ist vor den letzten Zügen leer: Runde endet sofort.
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [5, 5, null, null], [6, 6, null, null]], deck: [2], start: 0, zug: 0 });
  R.cabo(g, 0);
  pruefe("9 Cabo gestartet, noch zwei Züge", g.rest === 2 && g.zug === 1);
  R.ziehen(g, 1);
  R.abwerfen(g, 1);
  pruefe("9 Stapel leer beendet Cabo-Runde vorzeitig", g.phase === "wertung" && g.rundenGrund === "stapel");
  gleich("9 Cabo-Wertung bleibt erhalten", g.rundenPunkte, [0, 10, 12]);
  fehlerBei("9 kein Zug nach Rundenende", R.ziehen(g, 2));
}
{
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [], ablage: [4, 5, 6] });
  fehlerBei("9 Ziehen bei leerem Stapel unmöglich", R.ziehen(g, 0));
  pruefe("9 leerer Stapel wird nicht nachgemischt", g.deck.length === 0 && g.ablage.length === 3 && g.zug === 0);
}

// ---------------------------------------------------------------- 10 Bots und ganze Partien
{
  // Bot-Sicht enthält keine fremden Werte und kein Handfeld.
  const g = R.neuesSpiel({ namen: ["A", "B", "C"], bots: [false, true, true], rnd: rng(3) });
  R.anschauen(g, 0, 0); R.anschauen(g, 0, 1);
  R.anschauen(g, 1, 0); R.anschauen(g, 1, 1);
  R.anschauen(g, 2, 0); R.anschauen(g, 2, 1);
  const s = R.sicht(g, 1);
  const fremd = s.spieler.filter(p => p.sitz !== 1).flatMap(p => p.karten.filter(k => k.wert !== null));
  pruefe("10 Bot-Sicht ohne fremde Werte", fremd.length === 0);
  pruefe("10 Gegner-Objekte ohne Handfeld", s.spieler.filter(p => p.sitz !== 1).every(p => !("hand" in p)));
}
{
  // Gleiche sicht, andere verdeckte Werte -> gleiche Entscheidung mit gleichem Zufall.
  const a = R.testZustand({ haende: [[2, 3, 4, 5], [6, 7, 8, 9]], deck: [11, 2], wissen: [{ "0:0": 2, "0:1": 3, "0:2": 4, "0:3": 5 }, {}] });
  const b = R.testZustand({ haende: [[2, 3, 4, 5], [1, 1, 1, 13]], deck: [11, 2], wissen: [{ "0:0": 2, "0:1": 3, "0:2": 4, "0:3": 5 }, {}] });
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    a.spieler[0].stufe = stufe; b.spieler[0].stufe = stufe;
    R.ziehen(a, 0); R.ziehen(b, 0);
    const da = B.entscheide(a, 0, rng(42));
    const db = B.entscheide(b, 0, rng(42));
    gleich("10 Bot nutzt keine verdeckten Werte (" + stufe + ")", da, db);
  }
}
{
  // Taktik: niedrige gezogene Karte ersetzt hohe bekannte Karte.
  for (const stufe of ["mittel", "schwer"]) {
    const g = R.testZustand({ haende: [[10, 2, 3, 4], [5, 6, 7, 8]], deck: [9, 1], wissen: [{ "0:0": 10, "0:1": 2, "0:2": 3, "0:3": 4 }, {}] });
    g.spieler[0].stufe = stufe;
    R.ziehen(g, 0);
    const a = B.entscheide(g, 0, rng(1));
    pruefe("10 " + stufe + ": ersetzt hohe 10 durch 1", a && a.art === "tauschen" && a.pos === 0, JSON.stringify(a));
  }
  // Unbekannte Karte wird gegen eine 4 eher ersetzt als eine bekannte 2/3.
  for (const stufe of ["mittel", "schwer"]) {
    const g = R.testZustand({ haende: [[1, 2, 3, 8], [5, 6, 7, 8]], deck: [9, 4], wissen: [{ "0:0": 1, "0:1": 2, "0:2": 3 }, {}] });
    g.spieler[0].stufe = stufe;
    R.ziehen(g, 0);
    const a = B.entscheide(g, 0, rng(1));
    pruefe("10 " + stufe + ": ersetzt unbekannte Karte durch 4", a && a.art === "tauschen" && a.pos === 3, JSON.stringify(a));
  }
}
{
  // Taktik: Satz nutzen, wenn er die Summe senkt.
  for (const stufe of ["mittel", "schwer"]) {
    const g = R.testZustand({ haende: [[8, 8, 2, 3], [5, 6, 7, 8]], deck: [9, 1], wissen: [{ "0:0": 8, "0:1": 8, "0:2": 2, "0:3": 3 }, {}] });
    g.spieler[0].stufe = stufe;
    R.ziehen(g, 0);
    const a = B.entscheide(g, 0, rng(1));
    pruefe("10 " + stufe + ": nutzt Satz 8/8 für 1", a && a.art === "satz" && JSON.stringify(a.plaetze) === JSON.stringify([0, 1]), JSON.stringify(a));
  }
}
{
  // Taktik: Peek/Spy nur mit sinnvollem Ziel; sonst abwerfen.
  const g = R.testZustand({ haende: [[0, 1, 2, 8], [5, 6, 7, 8]], deck: [9, 7], wissen: [{ "0:0": 0, "0:1": 1, "0:2": 2 }, {}] });
  g.spieler[0].stufe = "schwer"; R.ziehen(g, 0);
  const a = B.entscheide(g, 0, rng(1));
  pruefe("10 schwer: Peek auf unbekannte eigene Karte", a && a.art === "peek" && a.pos === 3, JSON.stringify(a));
  const h = R.testZustand({ haende: [[0, 1, 2, 3], [5, 6, 7, 8]], deck: [9, 9], wissen: [{ "0:0": 0, "0:1": 1, "0:2": 2, "0:3": 3 }, {}] });
  h.spieler[0].stufe = "schwer"; R.ziehen(h, 0);
  const b = B.entscheide(h, 0, rng(1));
  pruefe("10 schwer: Spy findet unbekanntes Gegnerziel", b && b.art === "spy" && b.ziel === 1, JSON.stringify(b));
  const i = R.testZustand({ haende: [[0, 1, 2, 3], [5, 6, 7, 8]], deck: [9, 7], wissen: [{ "0:0": 0, "0:1": 1, "0:2": 2, "0:3": 3 }, {}] });
  i.spieler[0].stufe = "schwer"; R.ziehen(i, 0);
  const c = B.entscheide(i, 0, rng(1));
  pruefe("10 schwer: Peek ohne unbekannte Karte wird verworfen", c && c.art === "abwerfen", JSON.stringify(c));
}
{
  // Taktik: Swap nutzt bekannte niedrige gegnerische Karte.
  for (const stufe of ["mittel", "schwer"]) {
    const g = R.testZustand({
      haende: [[12, 1, 2, 3], [5, 1, 7, 8]], deck: [9, 11],
      wissen: [{ "0:0": 12, "0:1": 1, "0:2": 2, "0:3": 3, "1:1": 1 }, {}]
    });
    g.spieler[0].stufe = stufe;
    R.ziehen(g, 0);
    const a = B.entscheide(g, 0, rng(2));
    pruefe("10 " + stufe + ": Swap gibt 12 gegen bekannte 1", a && a.art === "swap" && a.ziel === 1 && a.pos === 0 && a.pos2 === 1, JSON.stringify(a));
  }
}
{
  // Taktik: Cabo ansagen bei niedriger Hand, nicht bei hoher Hand.
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    const low = R.testZustand({ haende: [[0, 1, 2, 3], [5, 6, 7, 8]], deck: [9, 9], wissen: [{ "0:0": 0, "0:1": 1, "0:2": 2, "0:3": 3 }, {}] });
    low.spieler[0].stufe = stufe;
    const a = B.entscheide(low, 0, rng(1));
    pruefe("10 " + stufe + ": Cabo bei 0+1+2+3", a && a.art === "cabo", JSON.stringify(a));
    const high = R.testZustand({ haende: [[10, 11, 12, 13], [5, 6, 7, 8]], deck: [9, 9], wissen: [{ "0:0": 10, "0:1": 11, "0:2": 12, "0:3": 13 }, {}] });
    high.spieler[0].stufe = stufe;
    const b = B.entscheide(high, 0, rng(1));
    pruefe("10 " + stufe + ": kein Cabo bei 10+11+12+13", b && b.art !== "cabo", JSON.stringify(b));
  }
}
{
  // Bot-Partie mit Detailprüfung und 500 Partien mit 2 bis 4 Spielern.
  const g = R.neuesSpiel({ namen: ["A", "B", "C", "D"], bots: [true, true, true, true], rnd: rng(7) });
  pruefe("10 Startbestand 52", gleicherBestand(g));
  let schritte = 0, runden = 0, kaputt = 0;
  const zufall = rng(99);
  while (g.phase !== "ende" && schritte < 20000) {
    schritte++;
    if (g.phase === "wertung") { runden++; R.weiter(g); }
    else {
      const sitz = g.phase === "anschauen" ? g.spieler.findIndex(p => p.anschauen < 2) : g.zug;
      const r = B.ausfuehren(g, sitz, B.entscheide(g, sitz, zufall));
      if (!r || !r.ok) { kaputt++; console.log("  Bot-Aktion abgelehnt:", r && r.fehler); break; }
    }
    if (!gleicherBestand(g)) { kaputt++; console.log("  Bestand kaputt nach Schritt", schritte); break; }
    if (g.phase === "aktiv" && g.deck.length === 0) { kaputt++; console.log("  Aktive Runde mit leerem Stapel"); break; }
  }
  pruefe("10 ganze Bot-Partie ohne Fehler", kaputt === 0);
  pruefe("10 Partie endet", g.phase === "ende" && g.sieger.length > 0, "Schritte " + schritte);
  console.log("  Bot-Partie: " + schritte + " Schritte, " + runden + " Runden, Sieger " + g.sieger);
}
{
  let haengen = 0, runden = 0, maxSchritte = 0, ruecksetzer = 0;
  for (let saat = 1; saat <= 500; saat++) {
    const zahl = 2 + (saat % 3);
    const stufen = ["leicht", "mittel", "schwer"];
    const namen = ["A", "B", "C", "D"].slice(0, zahl);
    const g = R.neuesSpiel({
      namen, bots: namen.map(() => true), rnd: rng(saat),
      stufen: namen.map((_, i) => stufen[(saat + i) % 3])
    });
    const zufall = rng(saat * 7919);
    let schritte = 0;
    while (g.phase !== "ende" && schritte < 20000) {
      schritte++;
      if (g.phase === "wertung") {
        runden++;
        for (const p of g.spieler) if (p.ruecksetzer) ruecksetzer++;
        R.weiter(g);
        continue;
      }
      const sitz = g.phase === "anschauen" ? g.spieler.findIndex(p => p.anschauen < 2) : g.zug;
      const r = B.ausfuehren(g, sitz, B.entscheide(g, sitz, zufall));
      if (!r || !r.ok) { haengen++; break; }
      if (!gleicherBestand(g)) { haengen++; break; }
    }
    if (g.phase !== "ende") haengen++;
    if (schritte > maxSchritte) maxSchritte = schritte;
  }
  pruefe("10 500 Partien mit 2 bis 4 Spielern enden", haengen === 0, "haengen " + haengen);
  pruefe("10 Rücksetzer wird genutzt", ruecksetzer > 0, "Rücksetzer " + ruecksetzer);
  console.log("  500 Partien: " + runden + " Runden, längste " + maxSchritte + " Schritte, " + ruecksetzer + " Rücksetzer");
}

console.log((schlecht ? "ROT" : "GRÜN") + ": " + gut + " Prüfungen bestanden, " + schlecht + " fehlgeschlagen.");
process.exit(schlecht ? 1 : 0);
