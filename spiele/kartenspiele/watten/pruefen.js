/* Watten – Regelprüfung (Aufruf: node pruefen.js).
   Prüft Deck, Geben, Ansage (Schlag/Trumpf), die drei Kritischen, Hauptschlag,
   Blinde, Rangordnung, „Trumpf oder Kritisch“, Stichgewinner, Rundenende,
   Ausschaffen (annehmen/aufgeben, gespannt), Wertung, Partieende, Maschine,
   Sicht (keine fremden Hände) und volle Partien aller drei Botstufen. */
"use strict";
const R = require("./regeln.js");
const B = require("./bot.js");

let ok = 0, fehler = 0;
function pruefe(name, bedingung, zusatz) {
  if (bedingung) { ok++; return; }
  fehler++;
  console.error("ROT: " + name + (zusatz !== undefined ? " – " + JSON.stringify(zusatz) : ""));
}
function gleich(name, ist, soll) {
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll });
}
function karte(id) {
  const teile = id.split("-");
  return { id, farbe: teile[0], wert: Number(teile[1]) };
}
function karten(ids) { return ids.map(karte); }

/* Baut einen Spielstand mitten im Stichspiel mit festen Händen. */
function spielSt(o) {
  o = o || {};
  const st = R.neuesSpiel({ seed: o.seed || 1, ziel: o.ziel || 11, bots: [true, true, true, true], stufen: "mittel" });
  st.geber = o.geber === undefined ? 3 : o.geber;
  st.vorhand = R.linksVon(st.geber);
  st.phase = "spiel";
  st.schlag = o.schlag === undefined ? 10 : o.schlag;
  st.trumpf = o.trumpf || "herz";
  st.ansageSchritt = null;
  st.stich = [];
  st.letzterStich = null;
  st.stichNr = o.stichNr || 1;
  st.sticheTeam = (o.sticheTeam || [0, 0]).slice();
  st.sticheSitze = [0, 0, 0, 0];
  st.gespielt = [];
  st.hauptschlagLaeuft = false;
  st.einsatz = o.einsatz || 2;
  st.wette = null;
  st.wetteTeam = null;
  st.stand = (o.stand || [0, 0]).slice();
  st.ergebnis = null;
  st.gesperrt = false;
  const roh = o.haende || [
    ["eichel-8", "gras-7", "herz-12", "schellen-9", "eichel-14"],
    ["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"],
    ["eichel-9", "herz-8", "schellen-8", "eichel-10", "gras-9"],
    ["herz-14", "herz-11", "schellen-14", "schellen-13", "schellen-12"]
  ];
  st.haende = roh.map(karten);
  st.startHaende = st.haende.map(function (h) { return R.kopiereKarten(h); });
  st.zug = o.zug === undefined ? st.vorhand : o.zug;
  return st;
}

/* ------------------------------------------------------------ 1. Deck */
(function () {
  const deck = R.neuesDeck();
  gleich("Deck hat 32 Karten", deck.length, 32);
  gleich("Deck hat 32 verschiedene Karten", new Set(deck.map(function (k) { return k.id; })).size, 32);
  gleich("8 Werte je Farbe", R.FARBEN.map(function (f) { return deck.filter(function (k) { return k.farbe === f; }).length; }), [8, 8, 8, 8]);
  const st = R.neuesSpiel({ seed: 555, bots: [true, true, true, true] });
  const alle = [].concat(st.haende[0], st.haende[1], st.haende[2], st.haende[3]);
  gleich("5 Karten je Spieler", st.haende.map(function (h) { return h.length; }), [5, 5, 5, 5]);
  gleich("20 Karten ausgeteilt, 20 verschiedene", new Set(alle.map(function (k) { return k.id; })).size, 20);
  gleich("Startphase ist ansage", st.phase, "ansage");
  gleich("Vorhand ist links vom Geber", st.vorhand, R.linksVon(st.geber));
  gleich("Vorhand ist am Zug", st.zug, st.vorhand);
  gleich("Runde 1", st.runde, 1);
  gleich("Einsatz startet bei 2", st.einsatz, 2);
  gleich("Stand leer", st.stand, [0, 0]);
  gleich("Ziel standardmäßig 11", st.ziel, 11);
  pruefe("Ziel 15 wird angenommen", R.neuesSpiel({ seed: 1, ziel: 15 }).ziel === 15);
  pruefe("ungültiges Ziel fällt auf 11 zurück", R.neuesSpiel({ seed: 1, ziel: 99 }).ziel === 11);
  pruefe("kein Hauptschlag, wenn Schlagkarte kritisch ist", !R.hatHauptschlag(13, "herz") && !R.hatHauptschlag(7, "eichel") && !R.hatHauptschlag(7, "schellen"));
  pruefe("Hauptschlag bei Schlag 10 / Trumpf Herz", R.hatHauptschlag(10, "herz"));
  pruefe("Maschine erkannt", R.hatMaschine(karten(["herz-13", "schellen-7", "eichel-7", "gras-7", "herz-8"])));
  pruefe("Maschine ohne Welle nicht erkannt", !R.hatMaschine(karten(["herz-13", "eichel-7", "gras-7", "herz-8", "herz-9"])));
})();

/* ---------------------------------------------------------- 2. Ansage */
(function () {
  const st = R.neuesSpiel({ seed: 556, bots: [true, true, true, true] });
  const vor = st.vorhand, geb = st.geber;
  const anderer = [0, 1, 2, 3].find(function (s) { return s !== vor && s !== geb; });
  pruefe("Schlag nur durch Vorhand", !R.schlagSagen(st, geb, 10).ok && !R.schlagSagen(st, anderer, 10).ok);
  pruefe("ungültiger Schlag abgelehnt (6)", !R.schlagSagen(st, vor, 6).ok);
  pruefe("ungültiger Schlag abgelehnt (15)", !R.schlagSagen(st, vor, 15).ok);
  pruefe("ungültiger Schlag abgelehnt (Text)", !R.schlagSagen(st, vor, "Ober").ok);
  pruefe("Vorhand sagt Schlag 10 an", R.schlagSagen(st, vor, 10).ok);
  gleich("nach dem Schlag ist der Geber dran", st.zug, geb);
  gleich("Ansageschritt ist trumpf", st.ansageSchritt, "trumpf");
  pruefe("zu früh Trumpf abgelehnt", !R.trumpfSagen(st, anderer, "herz").ok);
  pruefe("Schlag noch einmal abgelehnt", !R.schlagSagen(st, vor, 11).ok);
  pruefe("ungültige Trumpffarbe abgelehnt", !R.trumpfSagen(st, geb, "karo").ok);
  pruefe("Geber sagt Trumpf Herz an", R.trumpfSagen(st, geb, "herz").ok);
  gleich("danach läuft das Spiel", st.phase, "spiel");
  gleich("Vorhand spielt aus", st.zug, vor);
  gleich("Schlag gespeichert", st.schlag, 10);
  gleich("Trumpf gespeichert", st.trumpf, "herz");
  pruefe("Ansage nach Spielstart abgelehnt", !R.trumpfSagen(st, geb, "gras").ok && !R.schlagSagen(st, vor, 7).ok);

  // Andere Geberrollen: Vorhand und Geber wandern mit.
  for (const geber of [0, 1, 2, 3]) {
    const s2 = R.neuesSpiel({ seed: 600 + geber, geber: geber });
    gleich("Geber " + geber + " → Vorhand " + ((geber + 1) % 4), s2.vorhand, (geber + 1) % 4);
    pruefe("Geber " + geber + ": Vorhand sagt an", R.schlagSagen(s2, (geber + 1) % 4, 14).ok);
    pruefe("Geber " + geber + ": Geber sagt Trumpf", R.trumpfSagen(s2, geber, "schellen").ok);
  }
})();

/* ------------------------------------------------- 3. Rangordnung / Stiche */
(function () {
  const sieger = function (ids, schlag, trumpf) {
    const stich = karten(ids).map(function (k, i) { return { sitz: i, karte: k }; });
    return stich[R.stichGewinner(stich, schlag, trumpf)].karte.id;
  };
  /* Max > Welle > Spitz > Hauptschlag > Blinde > Trumpf > Farbe */
  gleich("Max sticht Hauptschlag", sieger(["herz-10", "herz-13", "eichel-14", "gras-14"], 10, "herz"), "herz-13");
  gleich("Max (Herz-König) ist auch als Trumpf die höchste", sieger(["herz-13", "schellen-7", "eichel-7", "herz-14"], 10, "gras"), "herz-13");
  gleich("Welle sticht Spitz", sieger(["eichel-7", "schellen-7", "herz-14", "gras-14"], 10, "herz"), "schellen-7");
  gleich("Spitz sticht Hauptschlag", sieger(["herz-10", "eichel-7", "schellen-8", "herz-14"], 10, "herz"), "eichel-7");
  gleich("Spitz sticht auch Trumpf-Ass", sieger(["herz-14", "eichel-7", "gras-14", "herz-12"], 10, "herz"), "eichel-7");
  gleich("Hauptschlag sticht Blinde", sieger(["gras-10", "herz-10", "eichel-10", "eichel-14"], 10, "herz"), "herz-10");
  gleich("Hauptschlag sticht Trumpf-Ass", sieger(["herz-14", "herz-10", "gras-14", "schellen-14"], 10, "herz"), "herz-10");
  /* Blinde sind gleich hoch: die zuerst gespielte sticht. */
  gleich("Blinde: zuerst gespielte Eichel-10 sticht Gras-10", sieger(["eichel-10", "gras-10", "schellen-8", "herz-8"], 10, "herz"), "eichel-10");
  gleich("Blinde: zuerst gespielte Gras-10 sticht Eichel-10", sieger(["gras-10", "eichel-10", "schellen-8", "herz-8"], 10, "herz"), "gras-10");
  gleich("Blinde sticht Trumpf", sieger(["eichel-10", "herz-14", "gras-14", "schellen-14"], 10, "herz"), "eichel-10");
  /* Trumpf schlägt Farbkarten. */
  gleich("Herz-7 (Trumpf) sticht Eichel-Ass", sieger(["eichel-14", "herz-7", "gras-14", "schellen-14"], 10, "herz"), "herz-7");
  gleich("Trumpf-Ass schlägt Trumpf-7", sieger(["herz-7", "herz-14", "gras-14", "schellen-14"], 10, "herz"), "herz-14");
  gleich("Trumpf-König schlägt Trumpf-Ober", sieger(["herz-12", "herz-13", "gras-14", "schellen-14"], 10, "herz"), "herz-13");
  /* Farbstich: nur die angespielte Farbe sticht, höchste Karte gewinnt. */
  gleich("Farbstich: höchste angespielte Farbe gewinnt", sieger(["gras-9", "gras-14", "eichel-14", "gras-8"], 10, "herz"), "gras-14");
  gleich("Farbstich: andere Farbe kann nicht stechen", sieger(["gras-9", "eichel-14", "schellen-14", "gras-8"], 10, "herz"), "gras-9");
  /* Beispiel Pagat: Schlag 10, Trumpf Herz → Trumpffolge Max, Welle, Spitz, Herz-10, Zehnen, Herz-A, O, U, 9, 8, 7 */
  const folge = ["herz-14", "herz-12", "herz-11", "herz-9", "herz-8", "herz-7"];
  for (let i = 0; i + 1 < folge.length; i++) {
    gleich("Trumpffolge: " + folge[i] + " schlägt " + folge[i + 1], sieger([folge[i + 1], folge[i], "gras-14", "eichel-14"], 10, "herz"), folge[i]);
  }
  gleich("Hauptschlag Herz-10 sticht Herz-Ass", sieger(["herz-14", "herz-10", "gras-14", "eichel-14"], 10, "herz"), "herz-10");
  /* Schlag 7, Trumpf Eichel: Eichel-7 ist Spitz (Kritische), kein Hauptschlag;
     Blinde sind Herz-7 und Gras-7, Schellen-7 ist Welle. */
  pruefe("Schlag 7 / Trumpf Eichel: kein Hauptschlag", !R.hatHauptschlag(7, "eichel"));
  gleich("Schlag 7 / Trumpf Eichel: Gras-7 (Blinde) sticht Eichel-Ass (Trumpf)", sieger(["eichel-14", "gras-7", "herz-8", "schellen-8"], 7, "eichel"), "gras-7");
  gleich("Schlag 7 / Trumpf Eichel: Herz-7 (Blinde) sticht Gras-7 nicht, erste bleibt", sieger(["gras-7", "herz-7", "eichel-14", "schellen-14"], 7, "eichel"), "gras-7");
  gleich("Schlag 7 / Trumpf Eichel: Welle sticht Blinde", sieger(["gras-7", "schellen-7", "eichel-14", "herz-7"], 7, "eichel"), "schellen-7");
  /* Schlag König, Trumpf Herz: Herz-König ist Max, kein Hauptschlag; andere Könige sind Blinde. */
  pruefe("Schlag König / Trumpf Herz: kein Hauptschlag", !R.hatHauptschlag(13, "herz"));
  gleich("Schlag König / Trumpf Herz: Eichel-König (Blinde) sticht Herz-Ass (Trumpf)", sieger(["herz-14", "eichel-13", "herz-11", "herz-12"], 13, "herz"), "eichel-13");
  gleich("Schlag König / Trumpf Herz: Max (Herz-König) sticht Blinde", sieger(["gras-13", "herz-13", "herz-14", "schellen-13"], 13, "herz"), "herz-13");
  /* Hauptschlag existiert z. B. bei Schlag 7 / Trumpf Herz (Herz-7), Blinde nur Gras-7 (Schelle-7 Welle, Eichel-7 Spitz). */
  pruefe("Schlag 7 / Trumpf Herz: Hauptschlag Herz-7", R.hatHauptschlag(7, "herz"));
  gleich("Schlag 7 / Trumpf Herz: Hauptschlag Herz-7 sticht Trumpf-Ass", sieger(["herz-14", "herz-7", "gras-7", "schellen-14"], 7, "herz"), "herz-7");
  gleich("Schlag 7 / Trumpf Herz: Gras-7 (Blinde) sticht Herz-Ass", sieger(["herz-14", "gras-7", "herz-12", "schellen-14"], 7, "herz"), "gras-7");
})();

/* ------------------------------------------- 4. Bedienpflicht / Trumpf oder Kritisch */
(function () {
  /* Ohne Hauptschlag-Ausspiel: keine Bedienpflicht, alle 5 Karten erlaubt. */
  const s0 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["eichel-7", "gras-7", "herz-12", "schellen-9", "eichel-14"],
    ["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"],
    ["eichel-8", "herz-8", "schellen-8", "eichel-9", "gras-9"],
    ["herz-14", "herz-11", "schellen-14", "schellen-13", "eichel-10"]
  ], zug: 0 });
  gleich("Ausspiel: alle 5 Karten erlaubt", R.erlaubteKarten(s0, 0).length, 5);
  pruefe("Ausspiel Eichel-7 (kein Hauptschlag)", R.karteSpielen(s0, 0, "eichel-7").ok);
  gleich("danach ist West dran", s0.zug, 1);
  gleich("kein Farbzwang: West darf jede Karte spielen", R.erlaubteKarten(s0, 1).length, 5);
  pruefe("falscher Sitz abgelehnt", !R.karteSpielen(s0, 0, "herz-13").ok && !R.karteSpielen(s0, 2, "eichel-8").ok);

  /* Hauptschlag im ersten Stich: Trumpf oder Kritisch. */
  const s1 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["herz-10", "gras-7", "herz-8", "schellen-8", "eichel-8"],
    ["eichel-10", "gras-7", "herz-9", "schellen-8", "gras-9"],
    ["eichel-13", "gras-14", "schellen-14", "eichel-14", "gras-13"],
    ["herz-14", "schellen-13", "gras-12", "eichel-12", "schellen-12"]
  ], zug: 0 });
  pruefe("Hauptschlag im ersten Stich ausgespielt", R.karteSpielen(s1, 0, "herz-10").ok);
  gleich("Hauptschlag läuft", s1.hauptschlagLaeuft, true);
  gleich("West muss Trumpf oder Kritische spielen (nur Herz-9 zulässig)", R.erlaubteKarten(s1, 1), ["herz-9"]);
  pruefe("West darf keine Blinde spielen", !R.karteSpielen(s1, 1, "eichel-10").ok);
  pruefe("West darf keine Farbkarte spielen", !R.karteSpielen(s1, 1, "gras-7").ok);
  pruefe("West spielt Herz-9", R.karteSpielen(s1, 1, "herz-9").ok);
  gleich("ohne Kritische bleibt die Pflicht für Nord?", s1.hauptschlagLaeuft, true);
  gleich("Nord hat keine Trumpfkarte/Kritische → alle Karten erlaubt", R.erlaubteKarten(s1, 2).length, 5);
  pruefe("Nord spielt Eichel-13", R.karteSpielen(s1, 2, "eichel-13").ok);
  gleich("Ost hat Herz-Ass → nur Herz-Ass erlaubt", R.erlaubteKarten(s1, 3), ["herz-14"]);
  pruefe("Ost spielt Herz-Ass", R.karteSpielen(s1, 3, "herz-14").ok);
  gleich("Stich 1 geht an Süd (Hauptschlag Herz-10 schlägt Herz-Ass)", s1.sticheSitze[0], 1);
  gleich("Stichzähler steht auf 2", s1.stichNr, 2);

  /* Kritische beendet die Pflicht sofort. */
  const s2 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["herz-10", "gras-7", "herz-8", "schellen-8", "eichel-8"],
    ["eichel-7", "gras-7", "herz-9", "schellen-8", "gras-9"],
    ["eichel-13", "gras-14", "schellen-14", "eichel-14", "gras-13"],
    ["herz-14", "schellen-13", "gras-12", "eichel-12", "schellen-12"]
  ], zug: 0 });
  R.karteSpielen(s2, 0, "herz-10");
  gleich("West: Kritische und Trumpf erlaubt (Spitz, Herz-9)", R.erlaubteKarten(s2, 1).slice().sort(), ["eichel-7", "herz-9"]);
  pruefe("West sticht mit Spitz", R.karteSpielen(s2, 1, "eichel-7").ok);
  gleich("nach der Kritischen endet der Trumpfzwang", s2.hauptschlagLaeuft, false);
  gleich("Nord darf nun jede Karte spielen (auch ohne Trumpf)", R.erlaubteKarten(s2, 2).length, 5);
  /* Nord hält Herz-König (Max) und darf trotzdem jede Karte spielen. */
  const s2b = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["herz-10", "gras-7", "herz-8", "schellen-8", "eichel-8"],
    ["eichel-7", "gras-7", "herz-9", "schellen-8", "gras-9"],
    ["herz-13", "gras-14", "schellen-14", "eichel-14", "gras-13"],
    ["herz-14", "schellen-13", "gras-12", "eichel-12", "schellen-12"]
  ], zug: 0 });
  R.karteSpielen(s2b, 0, "herz-10");
  R.karteSpielen(s2b, 1, "eichel-7");
  pruefe("Nord hält Max, darf aber Gras-14 spielen", R.karteSpielen(s2b, 2, "gras-14").ok);

  /* Pflicht gilt nur im ERSTEN Stich. */
  const s3 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stichNr: 2, haende: [
    ["herz-10", "gras-7", "herz-8", "schellen-8", "eichel-8"],
    ["eichel-10", "gras-7", "herz-9", "schellen-8", "gras-9"],
    ["eichel-13", "gras-14", "schellen-14", "eichel-14", "gras-13"],
    ["herz-14", "schellen-13", "gras-12", "eichel-12", "schellen-12"]
  ], zug: 0 });
  pruefe("Hauptschlag im zweiten Stich ausgespielt", R.karteSpielen(s3, 0, "herz-10").ok);
  gleich("im zweiten Stich keine Trumpf-oder-Kritisch-Pflicht", s3.hauptschlagLaeuft, false);
  gleich("West darf jede Karte spielen", R.erlaubteKarten(s3, 1).length, 5);

  /* Auch im ersten Stich: Hauptschlag erst als zweite Karte gespielt ist keine Ausspiel-Pflicht. */
  const s4 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["gras-7", "herz-10", "herz-8", "schellen-8", "eichel-8"],
    ["herz-10", "eichel-10", "herz-9", "schellen-8", "gras-9"],
    ["eichel-13", "gras-14", "schellen-14", "eichel-14", "gras-13"],
    ["herz-14", "schellen-13", "gras-12", "eichel-12", "schellen-12"]
  ], zug: 0 });
  R.karteSpielen(s4, 0, "gras-7");
  pruefe("West spielt Hauptschlag in den Stich (nicht ausgespielt)", R.karteSpielen(s4, 1, "herz-10").ok);
  gleich("kein Ausspiel → keine Pflicht", s4.hauptschlagLaeuft, false);
  gleich("Nord darf jede Karte spielen", R.erlaubteKarten(s4, 2).length, 5);
})();

/* ------------------------------------------------- 5. Stichablauf / Rundenende */
(function () {
  const st = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["herz-13", "eichel-14", "eichel-13", "eichel-12", "eichel-11"],
    ["gras-7", "gras-8", "gras-9", "gras-10", "gras-11"],
    ["schellen-14", "schellen-13", "schellen-12", "schellen-11", "schellen-10"],
    ["herz-14", "herz-12", "herz-11", "herz-9", "herz-8"]
  ], zug: 0 });
  /* Stich 1: Süd Max, West Gras-7, Nord Schellen-14, Ost Herz-14 → Süd. */
  R.karteSpielen(st, 0, "herz-13");
  R.karteSpielen(st, 1, "gras-7");
  R.karteSpielen(st, 2, "schellen-14");
  const r = R.karteSpielen(st, 3, "herz-14");
  gleich("Stichgewinner Süd", r.gewinner, 0);
  gleich("Süd führt Stich 2 aus", st.zug, 0);
  gleich("Süd 1 Stich, Nord-Süd führt", st.sticheTeam, [1, 0]);
  gleich("Stich 2 beginnt", st.stichNr, 2);
  /* Stich 2: Süd Eichel-14, West Gras-8, Nord Schellen-13, Ost Herz-12 → Ost (Trumpf). */
  R.karteSpielen(st, 0, "eichel-14");
  R.karteSpielen(st, 1, "gras-8");
  R.karteSpielen(st, 2, "schellen-13");
  const r2 = R.karteSpielen(st, 3, "herz-12");
  gleich("Stichgewinner Ost (Trumpf)", r2.gewinner, 3);
  gleich("Ost führt Stich 3 aus", st.zug, 3);
  gleich("Stiche 1:1", st.sticheTeam, [1, 1]);
  /* Stich 3: Ost Herz-11, Süd Eichel-13, West Gras-9, Nord Schellen-12 → Ost (Herz-11 Trumpf schlägt Schellen). */
  R.karteSpielen(st, 3, "herz-11");
  R.karteSpielen(st, 0, "eichel-13");
  R.karteSpielen(st, 1, "gras-9");
  const r3 = R.karteSpielen(st, 2, "schellen-12");
  gleich("Stich 3 an Ost", r3.gewinner, 3);
  gleich("Ost-West führt 1:2", st.sticheTeam, [1, 2]);
  /* Stich 4: Ost Herz-9, Süd Eichel-12, West Gras-10 (Blinde!), Nord Schellen-11 → Ost Herz-9? Nein: Gras-10 ist Blinde (Schlag 10) → West! */
  R.karteSpielen(st, 3, "herz-9");
  R.karteSpielen(st, 0, "eichel-12");
  R.karteSpielen(st, 1, "gras-10");
  const r4 = R.karteSpielen(st, 2, "schellen-11");
  gleich("Stich 4 an West mit Blinder Gras-10", r4.gewinner, 1);
  gleich("Ost-West hat 3 Stiche → Runde beendet", st.sticheTeam, [1, 3]);
  pruefe("Runde endet beim dritten Stich (nicht erst nach 5)", r4.handBeendet === true && r4.partie === 1, r4);
  gleich("Phase hand", st.phase, "hand");
  gleich("Stand 0:2 (Einsatz 2)", st.stand, [0, 2]);
  gleich("Ergebnis nennt Ost-West als Sieger", st.ergebnis.partie, 1);
  gleich("Ergebnis: 3 Punkte? nein, Einsatz 2", st.ergebnis.punkte, 2);
  gleich("Ergebnis: Stiche 1:3", st.ergebnis.sticheTeam, [1, 3]);
  gleich("kein fünfter Stich gespielt (1 Karte übrig je Spieler? Nord hat noch 1)", st.haende[2].length, 1);
  pruefe("Spiel nach Rundenende abgelehnt", !R.karteSpielen(st, 1, "gras-11").ok && !R.ausschaffen(st, 1).ok);

  /* Fünfter Stich, wenn nach vier Stichen 2:2 steht. */
  const st2 = spielSt({ geber: 3, schlag: 13, trumpf: "gras", sticheTeam: [2, 2], haende: [
    ["herz-13", "eichel-14", "eichel-13", "eichel-12", "eichel-11"],
    ["gras-7", "gras-8", "gras-9", "gras-10", "gras-11"],
    ["schellen-14", "schellen-13", "schellen-12", "schellen-11", "schellen-10"],
    ["herz-14", "herz-12", "herz-11", "herz-9", "herz-8"]
  ], zug: 0 });
  R.karteSpielen(st2, 0, "herz-13");
  R.karteSpielen(st2, 1, "gras-7");
  R.karteSpielen(st2, 2, "schellen-14");
  R.karteSpielen(st2, 3, "herz-14");
  gleich("Max gewinnt den Entscheidungsstich für Süd", st2.sticheTeam, [3, 2]);
  gleich("Runde beendet", st2.phase, "hand");
  gleich("Stand 2:0", st2.stand, [2, 0]);
})();

/* -------------------------------------------------- 6. Ausschaffen (Wette) */
(function () {
  const st = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["eichel-7", "gras-7", "herz-12", "schellen-9", "eichel-14"],
    ["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"],
    ["eichel-8", "herz-8", "schellen-8", "eichel-9", "gras-9"],
    ["herz-14", "herz-11", "schellen-14", "schellen-13", "eichel-10"]
  ], stand: [0, 0], ziel: 11, zug: 0 });
  const a = R.ausschaffen(st, 0);
  pruefe("Ausschaffen von Nord-Süd erlaubt", a.ok && a.phase === "wette");
  gleich("Wette: bisher 2, angeboten 3", { alt: st.wette.alt, neu: st.wette.neu, vonTeam: st.wette.vonTeam }, { alt: 2, neu: 3, vonTeam: 0 });
  pruefe("während der Frage keine Karte spielbar", !R.karteSpielen(st, 0, "eichel-7").ok);
  pruefe("während der Frage kein zweites Ausschaffen", !R.ausschaffen(st, 1).ok);
  pruefe("eigenes Team antwortet nicht", !R.wetteAnnehmen(st, 0).ok && !R.wetteAufgeben(st, 2).ok);
  pruefe("ungültiger Sitz abgelehnt", !R.wetteAnnehmen(st, 7).ok);
  const b = R.wetteAnnehmen(st, 1);
  pruefe("Ost-West nimmt an", b.ok && st.phase === "spiel");
  gleich("Einsatz jetzt 3", st.einsatz, 3);
  gleich("zuletzt erhöht hat Team 0", st.wetteTeam, 0);
  gleich("Zug bleibt bei Süd", st.zug, 0);
  pruefe("derselbe Zug darf nicht noch einmal ausschaffen", !R.ausschaffen(st, 0).ok && !R.ausschaffen(st, 2).ok);
  const c = R.ausschaffen(st, 1);
  pruefe("Ost-West darf ausschaffen", c.ok && c.wette.alt === 3 && c.wette.neu === 4);
  const d = R.wetteAufgeben(st, 2);
  pruefe("Nord-Süd gibt auf", d.ok && d.aufgegeben === true);
  gleich("Ost-West bekommt den bisherigen Einsatz 3", st.stand, [0, 3]);
  gleich("Phase hand nach Aufgabe", st.phase, "hand");
  pruefe("Ergebnis: aufgegeben, Partie 1, 3 Punkte", st.ergebnis.aufgegeben === true && st.ergebnis.partie === 1 && st.ergebnis.punkte === 3);

  /* Erste Erhöhung, Gegner gibt sofort auf → 2 Punkte. */
  const st2 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [0, 0] });
  R.ausschaffen(st2, 2);
  const f = R.wetteAufgeben(st2, 3);
  pruefe("erste Erhöhung, Aufgabe → 2 Punkte für Nord-Süd", f.ok && st2.stand[0] === 2 && st2.ergebnis.punkte === 2 && st2.ergebnis.partie === 0);

  /* Gespannt: bei Ziel 11 ab 9, bei Ziel 15 ab 13. */
  pruefe("Ziel 11: 8 ist nicht gespannt, 9 ist gespannt", !R.istGespannt({ stand: [8, 0], ziel: 11 }, 0) && R.istGespannt({ stand: [9, 0], ziel: 11 }, 0) && R.istGespannt({ stand: [10, 0], ziel: 11 }, 0));
  pruefe("Ziel 15: 12 nicht gespannt, 13 und 14 gespannt", !R.istGespannt({ stand: [12, 0], ziel: 15 }, 0) && R.istGespannt({ stand: [13, 0], ziel: 15 }, 0) && R.istGespannt({ stand: [14, 0], ziel: 15 }, 0));
  const g = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [9, 3], ziel: 11 });
  pruefe("gespanntes Team darf nicht ausschaffen", !R.ausschaffen(g, 0).ok && !R.ausschaffen(g, 2).ok);
  pruefe("nicht gespanntes Team darf ausschaffen", R.ausschaffen(g, 1).ok);
  const g2 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [9, 3], ziel: 11 });
  R.ausschaffen(g2, 1);
  pruefe("gespanntes Team darf auf eine Erhöhung antworten (annehmen)", R.wetteAnnehmen(g2, 0).ok && g2.einsatz === 3);
  const g3 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [9, 3], ziel: 11 });
  R.ausschaffen(g3, 1);
  pruefe("gespanntes Team darf auch aufgeben", R.wetteAufgeben(g3, 2).ok && g3.stand[1] === 5 && g3.phase === "hand");

  /* Verlorener Stich nach angenommenem Ausschaffen zählt den erhöhten Einsatz. */
  const st3 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", haende: [
    ["eichel-13", "gras-7", "herz-12", "schellen-9", "eichel-14"],
    ["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"],
    ["eichel-8", "herz-8", "schellen-8", "eichel-9", "gras-9"],
    ["herz-14", "herz-11", "schellen-14", "schellen-13", "eichel-10"]
  ], stand: [0, 0], zug: 0 });
  R.ausschaffen(st3, 0);
  R.wetteAnnehmen(st3, 1);
  st3.sticheTeam = [2, 2];
  R.karteSpielen(st3, 0, "eichel-13");
  R.karteSpielen(st3, 1, "gras-14");
  R.karteSpielen(st3, 2, "eichel-8");
  const rr = R.karteSpielen(st3, 3, "herz-14");
  pruefe("Entscheidungsstich nach Erhöhung bringt 3 Punkte", rr.handBeendet && st3.stand[1] === 3 && st3.ergebnis.punkte === 3, { stand: st3.stand, e: st3.ergebnis && st3.ergebnis.punkte });
})();

/* ------------------------------------------- 7. Wertung, Partieende, Geberwechsel */
(function () {
  const st = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [7, 4], ziel: 11 });
  const e1 = R.beendeHand(st, 0, { punkte: 2 });
  gleich("Stand 9:4 nach Rundengewinn", st.stand, [9, 4]);
  pruefe("noch nicht beendet", e1.beendet === false && st.phase === "hand" && e1.siegerTeam === -1);
  gleich("9 Punkte bei Ziel 11 → gespannt", e1.gespannt, [true, false]);
  const naechste = R.naechsteRunde(st);
  pruefe("nächste Runde erlaubt", naechste.ok);
  gleich("Geber wechselt im Uhrzeigersinn (3 → 0)", st.geber, 0);
  gleich("neue Runde 2, Ansage, 5 Karten", { runde: st.runde, phase: st.phase, hand: st.haende[0].length }, { runde: 2, phase: "ansage", hand: 5 });
  gleich("Stand bleibt 9:4", st.stand, [9, 4]);
  gleich("Einsatz wieder 2", st.einsatz, 2);
  gleich("Vorhand jetzt West (links von Süd)", st.vorhand, 1);

  const st2 = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [9, 4], ziel: 11 });
  const e2 = R.beendeHand(st2, 0, { punkte: 2 });
  gleich("Sieg: Stand 11:4", st2.stand, [11, 4]);
  pruefe("Partie beendet bei 11", e2.beendet === true && st2.phase === "ende" && e2.siegerTeam === 0 && e2.ziel === 11);
  pruefe("nach Partieende keine nächste Runde", !R.naechsteRunde(st2).ok);
  pruefe("nach Partieende kein Ausschaffen und keine Karte", !R.ausschaffen(st2, 1).ok && !R.karteSpielen(st2, 0, "x").ok);

  const st3 = spielSt({ geber: 0, schlag: 10, trumpf: "herz", stand: [14, 11], ziel: 15 });
  const e3 = R.beendeHand(st3, 1, { punkte: 3 });
  pruefe("Ziel 15: 11+3=14 reicht nicht", e3.beendet === false && st3.phase === "hand" && st3.stand[1] === 14);
  const st4 = spielSt({ geber: 0, schlag: 10, trumpf: "herz", stand: [10, 13], ziel: 15 });
  const e4 = R.beendeHand(st4, 0, { punkte: 2 });
  pruefe("Ziel 15: 10+2=12 reicht nicht", e4.beendet === false);
  const st5 = spielSt({ geber: 0, schlag: 10, trumpf: "herz", stand: [10, 13], ziel: 15 });
  const e5 = R.beendeHand(st5, 1, { punkte: 2 });
  pruefe("Ziel 15: 13+2=15 gewinnt", e5.beendet === true && e5.siegerTeam === 1 && st5.phase === "ende");
})();

/* ------------------------------------------------------- 8. Maschine */
(function () {
  const st = R.neuesSpiel({ seed: 9, ziel: 11, bots: [true, true, true, true] });
  st.stand = [4, 5];
  st.phase = "ansage";
  st.runde = 3;
  st._testHaende = [
    karten(["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"]),
    karten(["herz-13", "schellen-7", "eichel-7", "herz-8", "gras-9"]),
    karten(["eichel-14", "eichel-13", "eichel-12", "eichel-11", "eichel-10"]),
    karten(["schellen-14", "schellen-13", "schellen-12", "schellen-11", "schellen-10"])
  ];
  R.neueGeben(st);
  gleich("Maschine: Team 1 gewinnt sofort mit 2 Punkten", st.stand, [4, 7]);
  pruefe("Maschine beendet die Runde ohne Spiel", st.phase === "hand" && st.ergebnis && st.ergebnis.maschine && st.ergebnis.maschine.sitz === 1 && st.ergebnis.punkte === 2 && st.ergebnis.aufgegeben === false, st.ergebnis && st.ergebnis.text);
  gleich("Maschine: keine Karten gespielt", st.gespielt.length, 0);
  pruefe("Maschine: keine Ansage möglich", !R.schlagSagen(st, st.vorhand, 10).ok);
  pruefe("Maschine: keine Wette möglich", !R.ausschaffen(st, 0).ok);
  /* Maschine, die das Ziel erreicht, beendet die Partie. */
  const st2 = R.neuesSpiel({ seed: 10, ziel: 11, bots: [true, true, true, true] });
  st2.stand = [9, 3];
  st2.phase = "ansage";
  st2._testHaende = [
    karten(["herz-13", "schellen-7", "eichel-7", "gras-8", "gras-9"]),
    karten(["gras-14", "gras-13", "gras-12", "gras-11", "gras-10"]),
    karten(["eichel-14", "eichel-13", "eichel-12", "eichel-11", "eichel-10"]),
    karten(["schellen-14", "schellen-13", "schellen-12", "schellen-11", "schellen-10"])
  ];
  R.neueGeben(st2);
  pruefe("Maschine bringt Partieende bei 11", st2.phase === "ende" && st2.stand[0] === 11 && st2.ergebnis.beendet === true && st2.ergebnis.siegerTeam === 0);
})();

/* ---------------------------------------------------------- 9. Sicht */
(function () {
  const st = R.neuesSpiel({ seed: 777, ziel: 11 });
  const s0 = R.sicht(st, 0);
  const s1 = R.sicht(st, 1);
  const ids0 = s0.hand.map(function (k) { return k.id; });
  const ids1 = s1.hand.map(function (k) { return k.id; });
  pruefe("Sicht: eigene Hand hat 5 Karten", ids0.length === 5 && ids1.length === 5);
  pruefe("Sicht: fremde Hand nicht enthalten", !("haende" in s0) && s0.spieler.every(function (p) { return p.hand === undefined; }));
  pruefe("Sicht: keine fremde Karten-ID in der eigenen Sicht", ids1.every(function (id) { return ids0.indexOf(id) < 0 && JSON.stringify(s0).indexOf('"' + id + '"') < 0; }));
  gleich("Sicht: Handanzahl aller Plätze 5", s0.spieler.map(function (p) { return p.handAnzahl; }), [5, 5, 5, 5]);
  gleich("Sicht: Vorhand (Sitz 1) darf Schlag ansagen, Süd nicht", [s0.darfSchlag, s0.darfTrumpf, s1.darfSchlag, s1.darfTrumpf], [false, false, true, false]);
  pruefe("Sicht: nur der Vorhand-Sitz darf Schlag ansagen", s0.darfSchlag === false && s1.darfSchlag === true);
  gleich("Sicht: erlaubt nur für den aktiven Sitz", [s0.erlaubt.length, s1.erlaubt.length], [0, 0]);
  pruefe("Sicht: Schlag/Trumpf vor der Ansage leer", s0.schlag === null && s0.trumpf === null && s1.schlag === null);
  const sitzS0 = s0.sitz, sitzS1 = s1.sitz;
  gleich("Sicht: Sitz und Team", [sitzS0, s0.team, s0.partner, sitzS1, s1.team], [0, 0, 2, 1, 1]);
  R.schlagSagen(st, st.vorhand, 12);
  const sGeber = R.sicht(st, st.geber);
  pruefe("Sicht: Geber darf nach dem Schlag Trumpf wählen", sGeber.darfTrumpf === true && sGeber.darfSchlag === false);
  pruefe("Sicht: Schlag ist öffentlich", sGeber.schlag === 12 && R.sicht(st, 1).schlag === 12);
  R.trumpfSagen(st, st.geber, "gras");
  const sA = R.sicht(st, st.vorhand);
  pruefe("Sicht: nach Ansage laufen 5 erlaubte Karten für Vorhand", sA.phase === "spiel" && sA.erlaubt.length === 5 && sA.schlag === 12 && sA.trumpf === "gras");
  const anderer = (st.vorhand + 1) % 4;
  gleich("Sicht: Wartender hat keine erlaubten Karten", R.sicht(st, anderer).erlaubt.length, 0);
  /* Wette in der Sicht */
  const stw = spielSt({ geber: 3, schlag: 10, trumpf: "herz", stand: [9, 3], ziel: 11 });
  const sw0 = R.sicht(stw, 0);
  pruefe("Sicht: gespanntes Team kann nicht ausschaffen", sw0.gespannt[0] === true && sw0.wetteMoeglich === false);
  const sw1 = R.sicht(stw, 1);
  pruefe("Sicht: anderes Team kann ausschaffen", sw1.wetteMoeglich === true);
  R.ausschaffen(stw, 1);
  const swA = R.sicht(stw, 0);
  pruefe("Sicht: nach Ausschaffen Antwort möglich für Gegenpartei", swA.phase === "wette" && swA.wetteAntwort === true && swA.wette && swA.wette.neu === 3 && swA.erlaubt.length === 0);
  pruefe("Sicht: Erhöher selbst kann nicht antworten", R.sicht(stw, 1).wetteAntwort === false);
})();

/* ------------------------------------------------ 10. Bot-Partien */
(function () {
  function sim(stufe, seed, ziel) {
    const st = R.neuesSpiel({ seed, ziel, bots: [true, true, true, true], stufen: [stufe, stufe, stufe, stufe] });
    const stat = { stufe, seed, ziel, runden: 0, zuege: 0, ausschaffen: 0, angenommen: 0, aufgegeben: 0, maschinen: 0, fehler: null };
    let schutz = 0;
    let letzteRunde = -1;
    while (st.phase !== "ende" && schutz++ < 200000) {
      if (st.phase === "hand") {
        const r = R.naechsteRunde(st);
        if (!r.ok) { stat.fehler = "naechsteRunde: " + r.fehler; break; }
        continue;
      }
      let seat;
      if (st.phase === "ansage" || st.phase === "spiel") seat = st.zug;
      else if (st.phase === "wette" && st.wette) seat = 1 - st.wette.vonTeam;
      else { stat.fehler = "unbekannte Phase " + st.phase; break; }
      const sicht = R.sicht(st, seat);
      const a = B.aktion(sicht);
      if (!a) { stat.fehler = "keine Bot-Aktion (" + st.phase + ", Sitz " + seat + ")"; break; }
      let r;
      if (a.art === "schlag") r = R.schlagSagen(st, seat, a.wert);
      else if (a.art === "trumpf") r = R.trumpfSagen(st, seat, a.farbe);
      else if (a.art === "karte") r = R.karteSpielen(st, seat, a.karte);
      else if (a.art === "ausschaffen") { stat.ausschaffen++; r = R.ausschaffen(st, seat); }
      else if (a.art === "annehmen") { stat.angenommen++; r = R.wetteAnnehmen(st, seat); }
      else if (a.art === "aufgeben") { stat.aufgegeben++; r = R.wetteAufgeben(st, seat); }
      else { stat.fehler = "unbekannte Aktion " + a.art; break; }
      if (!r || !r.ok) { stat.fehler = "ungültig " + JSON.stringify(a) + ": " + (r && r.fehler) + " in " + st.phase; break; }
      stat.zuege++;
      if ((st.phase === "hand" || st.phase === "ende") && st.runde !== letzteRunde) {
        letzteRunde = st.runde;
        stat.runden++;
        if (st.ergebnis && st.ergebnis.maschine) stat.maschinen++;
        const kartenAlle = [].concat(st.haende[0], st.haende[1], st.haende[2], st.haende[3]);
        if (new Set(kartenAlle.map(function (k) { return k.id; })).size !== kartenAlle.length) {
          stat.fehler = "doppelte Karte in Runde " + st.runde;
          break;
        }
      }
    }
    if (schutz >= 200000) stat.fehler = "Endlosschleife";
    if (!stat.fehler && st.phase !== "ende") stat.fehler = "Partie nicht beendet (Phase " + st.phase + ")";
    if (!stat.fehler) {
      if (!(st.stand[0] >= ziel || st.stand[1] >= ziel)) stat.fehler = "Ziel nicht erreicht: " + st.stand.join(":");
      if (st.stand[0] >= ziel && st.stand[1] >= ziel) stat.fehler = "beide über Ziel";
      if (st.ergebnis && !st.ergebnis.beendet) stat.fehler = "Ergebnis ohne Partieende";
      stat.stand = st.stand.slice();
      stat.sieger = st.stand[0] >= ziel ? 0 : 1;
      stat.runde = st.runde;
    }
    return stat;
  }
  let gesamt = { runden: 0, ausschaffen: 0, angenommen: 0, aufgegeben: 0, maschinen: 0 };
  for (const stufe of ["leicht", "mittel", "schwer"]) {
    for (const seed of [555, 777, 999, 1234]) {
      for (const ziel of [11, 15]) {
        const r = sim(stufe, seed, ziel);
        pruefe("Bot-Partie " + stufe + " seed " + seed + " Ziel " + ziel + " ohne Fehler", r.fehler === null, r.fehler || r);
        if (!r.fehler) {
          gesamt.runden += r.runden; gesamt.ausschaffen += r.ausschaffen; gesamt.angenommen += r.angenommen;
          gesamt.aufgegeben += r.aufgegeben; gesamt.maschinen += r.maschinen;
        }
      }
    }
  }
  console.log("Bot-Partien: 24 Partien, " + gesamt.runden + " Runden, " + gesamt.ausschaffen + "× ausgeschafft, " +
    gesamt.angenommen + "× angenommen, " + gesamt.aufgegeben + "× aufgegeben, " + gesamt.maschinen + "× Maschine.");
  pruefe("Bots schaffen aus (mindestens einmal in 24 Partien)", gesamt.ausschaffen > 0, gesamt.ausschaffen);
  pruefe("Bots nehmen an und geben auf", gesamt.angenommen > 0 && gesamt.aufgegeben > 0, { angenommen: gesamt.angenommen, aufgegeben: gesamt.aufgegeben });
})();

console.log(ok + " Prüfungen bestanden, " + fehler + " fehlgeschlagen.");
if (fehler) process.exit(1);
else console.log("GRÜN: " + ok + " Prüfungen bestanden, 0 fehlgeschlagen.");
