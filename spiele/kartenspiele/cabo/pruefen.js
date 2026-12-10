/* Prüfungen für das Cabo-Regelwerk nach der verbindlichen Ausgabe
   (Bezier Games, zweite Ausgabe 2019). Aufruf: node pruefen.js */
const R = require("./regeln.js");
const B = require("./bot.js");

let gut = 0, schlecht = 0;
function pruefe(name, bed, info) {
  if (bed) { gut++; return; }
  schlecht++;
  console.log("FEHLT: " + name + (info ? "  [" + info + "]" : ""));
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

// ---------------------------------------------------------------- 1 Aufbau
{
  const g = R.neuesSpiel({ namen: ["A", "B"], bots: [false, true], rnd: rng(1) });
  pruefe("1 vier Karten je Spieler", g.spieler.every(p => p.hand.length === 4 && R.anzahl(p.hand) === 4));
  pruefe("1 Stapel 43, Ablage 1", g.deck.length === 43 && g.ablage.length === 1);
  pruefe("1 Phase anschauen", g.phase === "anschauen" && g.spieler.every(p => p.anschauen === 0));
  const wert0 = g.spieler[0].hand[0];
  const a = R.anschauen(g, 0, 0);
  pruefe("1 erste Karte gezeigt", a.ok && a.zeigen.wert === wert0);
  pruefe("1 Wissen privat", g.wissen[0]["0:0"] === wert0 && g.wissen[1]["0:0"] === undefined);
  fehlerBei("1 dieselbe Karte nicht zweimal", R.anschauen(g, 0, 0));
  R.anschauen(g, 0, 1);
  pruefe("1 nach zwei Karten noch anschauen (B fehlt)", g.phase === "anschauen");
  R.anschauen(g, 1, 0); R.anschauen(g, 1, 1);
  pruefe("1 danach aktiv, Startspieler dran", g.phase === "aktiv" && g.zug === g.start);
  pruefe("1 eigene Sicht kennt zwei Werte", R.sicht(g, 0).hand.filter(h => h.wert !== null).length === 2);
  pruefe("1 fremde Sicht kennt keine", R.sicht(g, 1).spieler[0].karten.every(k => k.wert === null));
}
{
  const g2 = R.neuesSpiel({ namen: ["A", "B"], bots: [true, true], rnd: rng(2) });
  const g3 = R.neuesSpiel({ namen: ["A", "B", "C"], bots: [true, true, true], rnd: rng(3) });
  const g4 = R.neuesSpiel({ namen: ["A", "B", "C", "D"], bots: [true, true, true, true], rnd: rng(4) });
  const g5 = R.neuesSpiel({ namen: ["A", "B", "C", "D", "E"], bots: [true, true, true, true, true], rnd: rng(5) });
  pruefe("1 zwei Spieler erlaubt", g2.spieler.length === 2);
  pruefe("1 drei Spieler erlaubt", g3.spieler.length === 3);
  pruefe("1 vier Spieler erlaubt", g4.spieler.length === 4);
  pruefe("1 fünf Spieler werden abgewiesen", g5.spieler.length === 4);
  for (const g of [g2, g3, g4]) {
    const alle = g.deck.slice().concat(g.ablage);
    for (const p of g.spieler) for (const w of p.hand) alle.push(w);
    const soll = R.vollesDeck().slice().sort((x, y) => x - y), ist = alle.slice().sort((x, y) => x - y);
    pruefe("1 Bestand 52 bei " + g.spieler.length + " Spielern", JSON.stringify(ist) === JSON.stringify(soll));
  }
  pruefe("1 Deck hat zwei Nullen und zwei Dreizehner", R.vollesDeck().filter(w => w === 0).length === 2 && R.vollesDeck().filter(w => w === 13).length === 2 && R.vollesDeck().length === 52);
  /* Deckangabe wie im Regelheft der Ausgabe (Abschnitt „Spielmaterial“):
     52 Karten, Werte 0 und 13 je zweimal, 1 bis 12 je viermal
     (4 x 12 + 2 + 2 = 52). „Je vier Werte 0 bis 13“ waeren 56 Karten. */
  const haeufig = {};
  for (const w of R.vollesDeck()) haeufig[w] = (haeufig[w] || 0) + 1;
  let genau = haeufig[0] === 2 && haeufig[13] === 2 && Object.keys(haeufig).length === 14;
  for (let w = 1; w <= 12; w++) if (haeufig[w] !== 4) genau = false;
  pruefe("1 Deck = 0/13 je 2, 1..12 je 4, zusammen 52", genau && R.vollesDeck().length === 52, haeufig);
}

// ---------------------------------------------------------------- 2 Ziehen und Tauschen
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [11, 3] });
  const r = R.ziehen(g, 0);
  pruefe("2 ziehen", r.ok && g.gezogen.wert === 3);
  R.tauschen(g, 0, 0);
  gleich("2 Karte behalten", hand(g, 0), [3, 5, 7, 4]);
  pruefe("2 alte Karte offen auf Ablage", oben(g) === 9);
  pruefe("2 Zug weiter", g.zug === 1 && g.gezogen === null);
  pruefe("2 Plätze bleiben", hand(g, 0).length === 4);
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8, 6] });
  R.ziehen(g, 0);
  R.abwerfen(g, 0);
  gleich("2 Hand bleibt beim Abwerfen", hand(g, 0), [9, 5, 7, 4]);
  pruefe("2 Karte abgeworfen", oben(g) === 6 && g.zug === 1);
}

// ---------------------------------------------------------------- 3 Ablagestapel
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 2] });
  const r = R.vonAblage(g, 0);
  pruefe("3 Ablagekarte genommen", r.ok && g.gezogen.wert === 2 && g.gezogen.quelle === "ablage");
  fehlerBei("3 Ablagekarte hat keine Aktion", R.aktion(g, 0, "peek", -1, 0, -1));
  R.tauschen(g, 0, 3);
  gleich("3 getauscht", hand(g, 0), [9, 5, 7, 2]);
  pruefe("3 alte Karte auf Ablage", oben(g) === 4 && g.ablage.length === 2);
  pruefe("3 genommene Karte liegt offen", R.sicht(g, 1).spieler[0].karten[3].offen === true && R.sicht(g, 1).spieler[0].karten[3].wert === 2);
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 2] });
  R.vonAblage(g, 0);
  R.zurueck(g, 0);
  pruefe("3 zurücklegen vor der Wahl", g.gezogen === null && oben(g) === 2 && g.zug === 0);
  fehlerBei("3 Ablagekarte nicht abwerfbar", (() => { R.vonAblage(g, 1); return R.abwerfen(g, 1); })());
}

// ---------------------------------------------------------------- 4 Peek, Spy, Swap
for (const w of [7, 8]) {
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "peek", -1, 2, -1);
  pruefe("4 Peek " + w, r.ok && r.zeigen.wert === 3 && g.wissen[0]["0:2"] === 3);
  pruefe("4 Peek legt Aktionskarte ab", oben(g) === w && g.zug === 1 && R.anzahl(hand(g, 0)) === 4);
  pruefe("4 Peek bleibt privat", g.wissen[1]["0:2"] === undefined);
}
for (const w of [9, 10]) {
  const g = R.testZustand({ haende: [[1, 2, 3, 4], [5, 6, 7, 8]], deck: [w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "spy", 1, 1, -1);
  pruefe("4 Spy " + w, r.ok && r.zeigen.wert === 6 && g.wissen[0]["1:1"] === 6);
  pruefe("4 Spy bleibt privat", g.wissen[1]["1:1"] === undefined);
  pruefe("4 Spy legt Aktionskarte ab", oben(g) === w && g.zug === 1);
}
for (const w of [11, 12]) {
  const g = R.testZustand({ haende: [[9, 1, 1, 1], [5, 6, 7, 8]], deck: [w] });
  R.ziehen(g, 0);
  const r = R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4 Swap " + w, r.ok);
  gleich("4 Karten getauscht", [hand(g, 0)[0], hand(g, 1)[2]], [7, 9]);
  pruefe("4 Swap ist blind", g.wissen[0]["0:0"] === undefined && g.wissen[0]["1:2"] === undefined);
  pruefe("4 Swap legt Aktionskarte ab", oben(g) === w && g.zug === 1);
}
// Wissen nach einem blinden Tausch: jeder behält nur, was er selbst kannte.
{
  const g = R.testZustand({ haende: [[7, 2, 3, 4], [5, 6, 9, 8]], deck: [11], wissen: [{}, { "0:0": 7 }] });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4b kein Leck zu mir", g.wissen[0]["0:0"] === undefined && g.wissen[0]["1:2"] === undefined);
  pruefe("4b Gegner kennt seine neue 7", g.wissen[1]["1:2"] === 7);
}
{
  const g = R.testZustand({ haende: [[7, 2, 3, 4], [5, 6, 9, 8]], deck: [11], wissen: [{ "0:0": 7, "1:2": 9 }, { "0:0": 7, "1:2": 9 }] });
  R.ziehen(g, 0);
  R.aktion(g, 0, "swap", 1, 0, 2);
  pruefe("4c beidseitiges Wissen wandert mit", g.wissen[0]["0:0"] === 9 && g.wissen[0]["1:2"] === 7 && g.wissen[1]["0:0"] === 9 && g.wissen[1]["1:2"] === 7);
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [7, 9] });
  R.ziehen(g, 0);
  fehlerBei("4d Peek mit 9 verboten", R.aktion(g, 0, "peek", -1, 0, -1));
  const h = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [9, 7] });
  R.ziehen(h, 0);
  fehlerBei("4e Spy mit 7 verboten", R.aktion(h, 0, "spy", 1, 0, -1));
  fehlerBei("4f Swap mit 7 verboten", R.aktion(h, 0, "swap", 1, 0, 0));
}
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [8], ablage: [1, 7] });
  R.vonAblage(g, 0);
  fehlerBei("4g keine Aktion von der Ablage", R.aktion(g, 0, "swap", 1, 0, 0));
}

// ---------------------------------------------------------------- 5 Mehrfachtausch
function satzFall(pos, wert, saetze, deck) {
  const g = R.testZustand({ haende: [saetze || [8, 5, 8, 3], [1, 2, 3, 4]], deck: deck || [9, wert] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, pos);
  return { g, r };
}
{
  const { g, r } = satzFall([0, 2], 2);
  pruefe("5 Zweiersatz ok", r.ok && !r.falsch);
  gleich("5 Hand danach", hand(g, 0), [2, 5, null, 3]);
  pruefe("5 Kartenzahl 3", R.anzahl(hand(g, 0)) === 3 && R.summe(hand(g, 0)) === 10);
  pruefe("5 keine Extra-Karte", g.gezogen === null && oben(g) === 8);
  pruefe("5 Zug weiter", g.zug === 1);
}
{
  const { g } = satzFall([0, 1, 2], 1, [4, 4, 4, 9]);
  gleich("5 Dreiersatz", hand(g, 0), [1, null, null, 9]);
  pruefe("5 Dreiersatz: zwei Karten", R.anzahl(hand(g, 0)) === 2);
}
{
  const { g } = satzFall([0, 1, 2, 3], 2, [6, 6, 6, 6]);
  gleich("5 Vierersatz", hand(g, 0), [2, null, null, null]);
  pruefe("5 Vierersatz: eine Karte", R.anzahl(hand(g, 0)) === 1);
}
// Misslungener Satz mit zwei verschiedenen Karten: beide bleiben offen liegen,
// die gezogene Karte kommt zusätzlich in die Reihe, keine Zusatzkarte.
for (const pos of [[0, 1], [0, 2], [1, 3]]) {
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  const vorher = hand(g, 0).slice();
  const r = R.satz(g, 0, pos);
  const name = "6 misslungener Zweiersatz " + pos.join("+");
  pruefe(name, r.ok && r.falsch === true && r.zeigen.karten.length === 2 && r.zeigen.extra === false);
  gleich(name + ": Plätze unverändert", hand(g, 0).slice(0, 4), vorher);
  pruefe(name + ": gezogene Karte in der Reihe", hand(g, 0).length === 5 && hand(g, 0)[4] === 2);
  pruefe(name + ": keine Karte auf der Ablage", g.ablage.length === 0 && g.deck.length === 1);
  pruefe(name + ": aufgedeckte Karten offen", R.sicht(g, 1).spieler[0].karten[pos[0]].offen && R.sicht(g, 1).spieler[0].karten[pos[1]].offen);
  pruefe(name + ": Zug weiter", g.zug === 1 && g.gezogen === null);
  pruefe(name + ": Bestand unverändert", bestand(g).length === 10);
}
// Drei oder mehr verschiedene Karten: zusätzlich eine verdeckte Karte vom Stapel.
for (const pos of [[0, 1, 2], [0, 1, 2, 3]]) {
  const g = R.testZustand({ haende: [[8, 5, 3, 1], [1, 2, 3, 4]], deck: [9, 7, 2] });
  R.ziehen(g, 0);
  const r = R.satz(g, 0, pos);
  const name = "6 misslungener " + pos.length + "ersatz";
  pruefe(name, r.ok && r.falsch && r.zeigen.extra === true);
  pruefe(name + ": zwei Karten dazu", hand(g, 0).length === 6 && hand(g, 0)[4] === 2);
  pruefe(name + ": Zusatzkarte vom Stapel", hand(g, 0)[5] === 7 && g.deck.length === 1);
  pruefe(name + ": Zusatzkarte unbekannt", g.wissen[0]["0:5"] === undefined && g.wissen[1]["0:5"] === undefined);
  pruefe(name + ": Zusatzkarte verdeckt in der Sicht", R.sicht(g, 0).hand[5].wert === null && R.sicht(g, 0).hand[5].offen === false);
  pruefe(name + ": Bestand unverändert", bestand(g).length === 11);
}
{
  const g = R.testZustand({ haende: [[8, 8, 3, 1], [1, 2, 3, 4]], deck: [9, 0], ablage: [4, 2] });
  R.vonAblage(g, 0);
  const r = R.satz(g, 0, [0, 1]);
  pruefe("5 Satz auch mit Ablagekarte", r.ok && !r.falsch && hand(g, 0)[0] === 2 && R.anzahl(hand(g, 0)) === 3);
}
{
  const g = R.testZustand({ haende: [[8, 8, 3, 1], [1, 2, 3, 4]], deck: [9, 7] });
  R.ziehen(g, 0);
  R.satz(g, 0, [0, 1]);
  pruefe("5 Positionen bleiben", hand(g, 0)[0] === 7 && hand(g, 0)[1] === null && hand(g, 0)[2] === 3 && hand(g, 0)[3] === 1);
}
{
  const g = R.testZustand({ haende: [[2, 2, 2, 2], [1, 2, 3, 4]], deck: [9, 2] });
  R.ziehen(g, 0);
  R.satz(g, 0, [0, 1, 2, 3]);
  const r = R.satz(g, 0, [0, 1]);
  fehlerBei("5 nur eine Aktion je Zug", r);
}

// ---------------------------------------------------------------- 6 Cabo
{
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2]], deck: [9, 9, 9] });
  const r = R.cabo(g, 0);
  pruefe("6 Cabo", r.ok && g.caboVon === 0 && g.spieler[0].caboRufe === 1);
  pruefe("6 einer weniger Zug übrig", g.rest === 1 && g.zug === 1);
  fehlerBei("6 zweites Cabo verboten", R.cabo(g, 1));
}
{
  const g = R.testZustand({ haende: [[1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3]], deck: [9, 9, 9, 9] });
  R.cabo(g, 0);
  gleich("6 nach Cabo: B dran", [g.zug, g.rest], [1, 2]);
  R.ziehen(g, 1); R.abwerfen(g, 1);
  gleich("6 B hatte seinen Zug", [g.zug, g.rest], [2, 1]);
  R.ziehen(g, 2); R.abwerfen(g, 2);
  pruefe("6 C hatte seinen Zug, Wertung", g.phase === "wertung" && g.zug === 2);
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
{
  const g = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("6 gescheitertes Cabo: Summe + 10", g.rundenPunkte, [15, 0]);
}
{
  const g = R.testZustand({ haende: [[5, 5, null, null], [5, 5, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("6 Cabo mit Gleichstand: nur der Rufer 0", g.rundenPunkte, [0, 10]);
  const h = R.testZustand({ haende: [[3, 3, null, null], [2, 2, null, null], [2, 2, null, null]], deck: [9], punkte: [0, 0, 0] });
  R.werten(h);
  gleich("6 Gleichstand ohne Rufer: beide 0", h.rundenPunkte, [6, 0, 0]);
}
{
  const g = R.testZustand({ haende: [[0, 0, null, null], [1, 1, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("6 erfolgreiches Cabo: 0 für den Rufer", g.rundenPunkte, [0, 2]);
  pruefe("6 erfolgreiches Cabo: Runde gewertet", g.phase === "wertung" && g.rundenSieger[0] === 0);
}

// ---------------------------------------------------------------- 7 Kamikaze
{
  const g = R.testZustand({ haende: [[12, 12, 13, 13], [0, 0, null, null]], deck: [9], punkte: [0, 0], caboVon: 1 });
  R.werten(g);
  gleich("7 Kamikaze", g.rundenPunkte, [0, 50]);
  pruefe("7 Kamikaze gibt allen anderen 50", g.spieler[1].punkte === 50);
}
{
  const g = R.testZustand({ haende: [[12, 12, 13, 13], [1, 1, null, null]], deck: [9], punkte: [0, 0], caboVon: 0 });
  R.werten(g);
  gleich("7 Kamikaze trotz Cabo des Betroffenen", g.rundenPunkte, [0, 50]);
}
{
  const g = R.testZustand({ haende: [[12, 12, 13, 12], [1, 1, null, null]], deck: [9], punkte: [0, 0] });
  R.werten(g);
  pruefe("7 kein Kamikaze ohne zwei 13er", g.rundenPunkte[0] !== 0);
}

// ---------------------------------------------------------------- 8 Hundert und Ende
{
  const g = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [95, 0] });
  R.werten(g);
  pruefe("8 genau 100 wird 50", g.spieler[0].punkte === 50 && g.spieler[0].ruecksetzer === true);
  pruefe("8 Partie läuft weiter", g.phase === "wertung");
  g.spieler[0].punkte = 95;
  g.phase = "aktiv";
  g.rundenPunkte = [];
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
  const g = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [98, 0] });
  R.werten(g);
  pruefe("8 genau 100 beendet nicht", (() => {
    const h = R.testZustand({ haende: [[2, 3, null, null], [0, 0, null, null]], deck: [9], punkte: [95, 0] });
    R.werten(h);
    return h.phase === "wertung";
  })());
}
{
  // Gleichstand beim Spielende: die letzte Runde entscheidet.
  const g = R.testZustand({ haende: [[5, 5, null, null], [1, 1, null, null], [9, 9, null, null]], deck: [9], punkte: [95, 105, 20] });
  R.werten(g);
  gleich("8 Gleichstand: Rundenpunkte", g.rundenPunkte, [10, 0, 18]);
  pruefe("8 Gleichstand 105/105 über die letzte Runde", (() => {
    const h = R.testZustand({ haende: [[1, 1, null, null], [1, 1, 2, null], [9, 9, null, null]], deck: [9], punkte: [105, 101, 120] });
    R.werten(h);
    return h.phase === "ende" && h.spieler[0].punkte === 105 && h.spieler[1].punkte === 105 && h.sieger === "S1";
  })());
}
{
  const g = R.testZustand({ haende: [[1, 1, null, null], [1, 1, null, null]], deck: [9], punkte: [101, 101] });
  R.werten(g);
  pruefe("8 Gleichstand bleibt Gleichstand", g.phase === "ende" && g.sieger === "S1 und S2");
}

// ---------------------------------------------------------------- 9 Bestand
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
{
  const g = R.testZustand({ haende: [[9, 5, 7, 4], [1, 2, 3, 4]], deck: [], ablage: [9, 4, 5] });
  const r = R.ziehen(g, 0);
  pruefe("9 nachgemischt und gezogen", r.ok && g.gezogen !== null);
  pruefe("9 oberste Ablage bleibt", g.ablage.length === 1 && g.ablage[0] === 5);
  pruefe("9 neuer Stapel hat den Rest", g.deck.length + 1 === 2);
}

// ---------------------------------------------------------------- 10 Bots
{
  const g = R.neuesSpiel({ namen: ["A", "B", "C", "D"], bots: [true, true, true, true], rnd: rng(7) });
  pruefe("10 Startbestand 52", gleicherBestand(g));
  let schritte = 0, runden = 0, kaputt = 0;
  const zufall = rng(99);
  while (g.phase !== "ende" && schritte < 20000) {
    schritte++;
    if (g.phase === "wertung") { runden++; R.weiter(g); }
    else {
      const sitz = g.phase === "anschauen" ? g.spieler.findIndex(p => p.anschauen < 2) : g.zug;
      const r = B.ausfuehren(g, sitz, B.entscheide(g, sitz, zufall), zufall);
      if (!r || !r.ok) { kaputt++; if (kaputt < 4) console.log("  Bot-Aktion abgelehnt:", r && r.fehler); break; }
    }
    if (!gleicherBestand(g)) { kaputt++; console.log("  Bestand kaputt nach Schritt", schritte); break; }
  }
  pruefe("10 ganze Bot-Partie ohne Fehler", kaputt === 0);
  pruefe("10 Partie endet", g.phase === "ende" && g.sieger.length > 0, "Schritte " + schritte);
  console.log("  Bot-Partie: " + schritte + " Schritte, " + runden + " Runden, Sieger " + g.sieger);
}
{
  let haengen = 0, runden = 0, maxSchritte = 0, ruecksetzer = 0;
  for (let saat = 1; saat <= 500; saat++) {
    const zahl = 2 + (saat % 3);           // 2, 3 und 4 Spieler
    const namen = ["A", "B", "C", "D"].slice(0, zahl);
    const g = R.neuesSpiel({ namen, bots: namen.map(() => true), rnd: rng(saat) });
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
      const r = B.ausfuehren(g, sitz, B.entscheide(g, sitz, zufall), zufall);
      if (!r || !r.ok) { haengen++; break; }
      if (!gleicherBestand(g)) { haengen++; break; }
    }
    if (g.phase !== "ende") haengen++;
    if (schritte > maxSchritte) maxSchritte = schritte;
  }
  pruefe("10 500 Partien mit 2 bis 4 Spielern enden", haengen === 0, "haengen " + haengen);
  pruefe("10 Rücksetzer wird genutzt", ruecksetzer > 0, "Rücksetzer " + ruecksetzer);
  console.log("  500 Partien: " + runden + " Runden, laengste " + maxSchritte + " Schritte, " + ruecksetzer + " Ruecksetzer");
}
{
  const g = R.neuesSpiel({ namen: ["A", "B", "C"], bots: [false, true, true], rnd: rng(3) });
  R.anschauen(g, 0, 0); R.anschauen(g, 0, 1);
  R.anschauen(g, 1, 0); R.anschauen(g, 1, 1);
  R.anschauen(g, 2, 0); R.anschauen(g, 2, 1);
  const s = R.sicht(g, 1);
  const fremd = s.spieler.filter(p => p.sitz !== 1).flatMap(p => p.karten.filter(k => k.wert !== null));
  pruefe("10 Bot-Sicht ohne fremde Werte", fremd.length === 0);
  pruefe("10 Gegner-Objekte ohne Handfeld", s.spieler.filter(p => p.sitz !== 1).every(p => !("hand" in p)));
}

console.log((schlecht ? "ROT" : "GRÜN") + ": " + gut + " Prüfungen bestanden, " + schlecht + " fehlgeschlagen.");
process.exit(schlecht ? 1 : 0);
