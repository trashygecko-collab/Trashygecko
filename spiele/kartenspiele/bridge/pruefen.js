/* Bridge – Regelprüfung (Aufruf: node pruefen.js).
   Prüft Deck, Geben, Reizung, Kontra/Rekontra, Dummy, Bedienpflicht,
   Stichgewinner, vollständige Runden, alle Wertungsfälle des Rubber-Bridge
   und die Sicht (keine fremden Hände vor dem Aufdecken). */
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
function ohneHonors(opts) {
  const st = R.neuesSpiel(Object.assign({ seed: 42, rubber: 2 }, opts || {}));
  st.startHaende = [[], [], [], []];
  return st;
}
/* Stellt einen Kontrakt ein und rechnet sofort ab. */
function werteFall(o) {
  const st = ohneHonors({ rubber: o.rubberZiel || 2 });
  if (o.ziel) st.rubberZiel = o.ziel;
  if (o.rubber) {
    st.rubber.spiele = (o.rubber.spiele || [0, 0]).slice();
    st.rubber.unter = (o.rubber.unter || [0, 0]).slice();
    st.rubber.ueber = (o.rubber.ueber || [0, 0]).slice();
    st.rubber.gesichert = (o.rubber.gesichert || [0, 0]).slice();
  }
  st.phase = "spiel";
  st.stichNr = 14;
  st.haende = [[], [], [], []];
  st.ergebnis = null;
  st.kontrakt = {
    level: o.level, strain: o.strain, sitz: o.declarer === undefined ? 0 : o.declarer,
    verdoppelt: !!o.verdoppelt, nochmal: !!o.nochmal,
    zielStiche: 6 + o.level
  };
  st.declarer = st.kontrakt.sitz;
  st.dummy = (st.declarer + 2) % 4;
  const partei = R.teamVon(st.declarer);
  st.sticheTeam = [0, 0];
  st.sticheTeam[partei] = o.tricksDeclarer;
  st.sticheTeam[1 - partei] = 13 - o.tricksDeclarer;
  if (o.startHaende) st.startHaende = o.startHaende;
  R.beendeSpiel(st);
  return st;
}
function summePosten(e, team) {
  return (e.posten || []).filter(function (p) { return p.team === team; })
    .reduce(function (s, p) { return s + p.punkte; }, 0);
}

/* ------------------------------------------------------------ 1. Deck */
(function () {
  const deck = R.neuesDeck();
  gleich("Deck hat 52 Karten", deck.length, 52);
  gleich("Deck hat 52 verschiedene Karten", new Set(deck.map(function (k) { return k.id; })).size, 52);
  gleich("13 Werte je Farbe", R.FARBEN.map(function (f) { return deck.filter(function (k) { return k.farbe === f; }).length; }), [13, 13, 13, 13]);
  const st = R.neuesSpiel({ seed: 555, rubber: 2 });
  const alle = [].concat(st.haende[0], st.haende[1], st.haende[2], st.haende[3]);
  gleich("13 Karten je Spieler", st.haende.map(function (h) { return h.length; }), [13, 13, 13, 13]);
  gleich("alle 52 Karten ausgeteilt", new Set(alle.map(function (k) { return k.id; })).size, 52);
  gleich("Startphase ist bieten", st.phase, "bieten");
  gleich("Geber beginnt", st.zug, st.geber);
  gleich("Runde 1", st.runde, 1);
  gleich("Rubber-Stand leer", R.rubberKopie(st), { spiele: [0, 0], unter: [0, 0], ueber: [0, 0], gesichert: [0, 0], gesamt: [0, 0] });
})();

/* ----------------------------------------------------------- 2. Reizung */
(function () {
  const st = R.neuesSpiel({ seed: 555, rubber: 2 });
  // Sitz 0 (Geber) passt
  pruefe("Pass von Sitz 0", R.passen(st, 0).ok);
  gleich("danach ist Sitz 1 dran", st.zug, 1);
  pruefe("falscher Sitz kann nicht reizen", !R.bieten(st, 0, 1, "kreuz").ok);
  pruefe("1 Kreuz von Sitz 1", R.bieten(st, 1, 1, "kreuz").ok);
  pruefe("falscher Sitz kann nicht reizen (nach 1♣)", !R.bieten(st, 0, 1, "karo").ok);
  pruefe("1 Kreuz ist nicht noch einmal möglich", !R.bieten(st, 2, 1, "kreuz").ok);
  pruefe("1 Herz über 1 Kreuz", R.bieten(st, 2, 1, "herz").ok);
  pruefe("1 Karo unter 1 Herz verboten", !R.bieten(st, 3, 1, "karo").ok);
  pruefe("1 Pik über 1 Herz", R.bieten(st, 3, 1, "pik").ok);
  pruefe("Sans Atout über 1 Pik", R.bieten(st, 0, 1, "sa").ok);
  pruefe("2 Kreuz über 1 SA", R.bieten(st, 1, 2, "kreuz").ok);
  pruefe("Stufe 0 verboten", !R.bieten(st, 2, 0, "kreuz").ok);
  pruefe("Stufe 8 verboten", !R.bieten(st, 2, 8, "kreuz").ok);
  pruefe("unbekannte Farbe verboten", !R.bieten(st, 2, 3, "joker").ok);
  gleich("Reizprotokoll zählt", st.auktion.gebote.length, 6);

  // Drei Pässe nach Gebot beenden die Reizung.
  const st2 = R.neuesSpiel({ seed: 556, rubber: 2 });
  R.passen(st2, 0);
  R.bieten(st2, 1, 1, "herz");
  R.passen(st2, 2);
  R.passen(st2, 3);
  gleich("nach zwei Pässen läuft die Reizung noch", st2.phase, "bieten");
  R.passen(st2, 0);
  gleich("drei Pässe beenden die Reizung", st2.phase, "spiel");
  gleich("Kontrakt 1 Herz", st2.kontrakt.level + st2.kontrakt.strain, "1herz");
  gleich("Alleinspieler ist der Bieter", st2.declarer, 1);
  gleich("Dummy ist der Partner", st2.dummy, 3);
  gleich("Ausspiel links vom Alleinspieler", st2.zug, 2);

  // Declarer ist der erste der Partei, der die endgültige Farbe nannte.
  const st3 = R.neuesSpiel({ seed: 557, rubber: 2 });
  R.passen(st3, 0);
  R.bieten(st3, 1, 1, "herz"); // West nennt Herz
  R.passen(st3, 2);
  R.bieten(st3, 3, 2, "herz"); // Ost erhöht Herz
  R.passen(st3, 0);
  R.passen(st3, 1);
  R.passen(st3, 2);
  gleich("Declarer ist West (erster Herz-Bieter)", st3.declarer, 1);
  gleich("Dummy ist Ost", st3.dummy, 3);
  gleich("Ausspiel Nord", st3.zug, 2);

  // Vier Pässe: eingepasst.
  const st4 = R.neuesSpiel({ seed: 558, rubber: 2 });
  for (let i = 0; i < 4; i++) R.passen(st4, st4.zug);
  gleich("vier Pässe: Runde vorbei", st4.phase, "runde");
  pruefe("eingepasst vermerkt", st4.ergebnis && st4.ergebnis.eingepasst === true);
  gleich("kein Punkt geändert", R.rubberKopie(st4).gesamt, [0, 0]);
  const geberVor = st4.geber;
  pruefe("nächste Runde nach eingepasst", R.naechsteRunde(st4).ok);
  gleich("neuer Geber", st4.geber, (geberVor + 1) % 4);
  gleich("wieder in der Reizung", st4.phase, "bieten");
})();

/* --------------------------------------------------- 3. Kontra/Rekontra */
(function () {
  const st = R.neuesSpiel({ seed: 600, rubber: 2 });
  R.bieten(st, 0, 1, "pik");
  pruefe("eigene Partei darf nicht kontrieren", !R.kontra(st, 2).ok);
  pruefe("Gegenpartei kontriert", R.kontra(st, 1).ok);
  pruefe("nicht zweimal kontrieren", !R.kontra(st, 3).ok);
  pruefe("Gegenpartei darf nicht rekontrieren", !R.rekontra(st, 3).ok);
  pruefe("Bietpartei rekontriert", R.rekontra(st, 2).ok);
  pruefe("nicht zweimal rekontrieren", !R.rekontra(st, 2).ok);
  R.passen(st, 3);
  R.passen(st, 0);
  gleich("zwei Pässe nach Rekontra", st.phase, "bieten");
  R.passen(st, 1);
  gleich("drei Pässe beenden auch das Rekontra", st.phase, "spiel");
  pruefe("Kontrakt ist verdoppelt und rekontriert", st.kontrakt.verdoppelt && st.kontrakt.nochmal);
  gleich("Declarer bleibt Süd", st.declarer, 0);

  // Ein neues Gebot setzt Kontra zurück.
  const st2 = R.neuesSpiel({ seed: 601, rubber: 2 });
  R.bieten(st2, 0, 1, "herz");
  R.kontra(st2, 1);
  R.bieten(st2, 2, 2, "herz");
  pruefe("neues Gebot hebt Kontra auf", st2.auktion.letztes.verdoppelt === false && st2.auktion.letztes.nochmal === false);
  pruefe("Gegenpartei kann erneut kontrieren", R.kontra(st2, 3).ok);
  // Gebote vor dem aktuellen Zug werden angeboten.
  const st3 = R.neuesSpiel({ seed: 602, rubber: 2 });
  const gf0 = R.geboteFuer(st3, 0);
  gleich("35 Eröffnungsgebote", gf0.bieten.length, 35);
  pruefe("Pass erlaubt, kein Kontra", gf0.pass && !gf0.kontra && !gf0.rekontra);
  R.passen(st3, 0);
  R.bieten(st3, 1, 1, "sa");
  const gf2 = R.geboteFuer(st3, 2);
  pruefe("über 1 SA nur Stufe 2 bis 7", gf2.bieten.every(function (g) { return g.level >= 2; }) && gf2.bieten.length === 30);
  pruefe("Kontra über 1 SA erlaubt", gf2.kontra && !gf2.rekontra);
})();

/* --------------------------------------------------- 4. Dummy und Sicht */
(function () {
  const st = R.neuesSpiel({ seed: 700, rubber: 2 });
  R.bieten(st, 0, 1, "sa");
  R.passen(st, 1); R.passen(st, 2); R.passen(st, 3);
  gleich("Kontrakt 1 SA", st.kontrakt.strain, "sa");
  gleich("Declarer Süd", st.declarer, 0);
  gleich("Dummy Nord", st.dummy, 2);
  let sS = R.sicht(st, 0);
  gleich("Dummy vor dem Ausspiel verborgen", sS.dummyHand, []);
  pruefe("Dummy noch nicht offen", sS.dummyOffen === false);
  const dummyIds = st.haende[2].map(function (k) { return k.id; });
  const textS = JSON.stringify(sS);
  pruefe("Declarer sieht vor dem Ausspiel keine Dummy-Karte", dummyIds.every(function (id) { return textS.indexOf('"' + id + '"') < 0; }));
  const fremdIds = st.haende[1].map(function (k) { return k.id; }).concat(st.haende[3].map(function (k) { return k.id; }));
  pruefe("Declarer sieht keine Gegnerkarten", fremdIds.every(function (id) { return textS.indexOf('"' + id + '"') < 0; }));
  // Erster Ausspiel durch West (Sitz 1), danach liegt der Dummy offen.
  const zug = st.zug;
  gleich("Ausspiel durch West", zug, 1);
  const k0 = st.haende[1][0];
  const r0 = R.karteSpielen(st, zug, k0.id);
  pruefe("Ausspiel akzeptiert", r0.ok, r0);
  pruefe("Dummy jetzt offen", st.dummyOffen === true);
  sS = R.sicht(st, 0);
  gleich("Declarer sieht alle 13 Dummy-Karten", sS.dummyHand.length, 13);
  const sO = R.sicht(st, 3);
  gleich("auch Ost sieht den Dummy", sO.dummyHand.length, 13);
  const textO = JSON.stringify(sO);
  pruefe("Ost sieht weiterhin keine Handkarten von Süd oder West", st.haende[0].concat(st.haende[1].filter(function (k) { return k.id !== k0.id; })).every(function (k) { return textO.indexOf('"' + k.id + '"') < 0; }));
  pruefe("Süd sieht weiterhin keine West-/Ost-Karten", [].concat(st.haende[1].filter(function (k) { return k.id !== k0.id; }), st.haende[3]).every(function (k) { return JSON.stringify(R.sicht(st, 0)).indexOf('"' + k.id + '"') < 0; }));

  // Declarer spielt die Dummy-Karten, wenn der Dummy am Zug ist.
  function folgeKarte() {
    const wer = R.entscheider(st);
    const id = R.erlaubteKarten(st, wer)[0];
    return R.karteSpielen(st, wer, id);
  }
  pruefe("Declarer spielt die Dummy-Karte", folgeKarte().ok && st.stich[1].sitz === 2);
  pruefe("Ost folgt", folgeKarte().ok);
  pruefe("Süd spielt die vierte Karte", folgeKarte().ok);
  pruefe("Stich 1 gespielt", st.stichNr === 2 || st.phase === "runde");
  // Dummy-Spiel nur durch Declarer, nicht durch den Dummy selbst.
  const st2 = R.neuesSpiel({ seed: 701, rubber: 2 });
  R.bieten(st2, 0, 1, "herz"); R.passen(st2, 1); R.passen(st2, 2); R.passen(st2, 3);
  R.karteSpielen(st2, 1, st2.haende[1][0].id);
  st2.stich = [];
  st2.zug = 2; // Dummy am Zug
  st2.phase = "spiel";
  gleich("Entscheider beim Dummy ist der Declarer", R.entscheider(st2), 0);
  pruefe("Dummy selbst darf nicht spielen", !R.karteSpielen(st2, 2, st2.haende[2][0].id).ok);
  pruefe("Declarer spielt die Dummy-Karte", R.karteSpielen(st2, 0, st2.haende[2][0].id).ok);
})();

/* -------------------------------------------- 5. Bedienpflicht und Stich */
(function () {
  const st = R.neuesSpiel({ seed: 800, rubber: 2 });
  st.phase = "spiel";
  st.kontrakt = { level: 1, strain: "sa", sitz: 0, verdoppelt: false, nochmal: false, zielStiche: 7 };
  st.declarer = 0; st.dummy = 2; st.dummyOffen = true;
  st.haende = [[karte("herz-5"), karte("pik-14")], [karte("herz-10"), karte("karo-14")], [], []];
  st.stich = [{ sitz: 3, karte: karte("herz-13") }];
  st.zug = 0;
  gleich("Bedienpflicht: nur Herz", R.erlaubteKarten(st, 0), ["herz-5"]);
  pruefe("falsche Farbe wird abgelehnt", !R.karteSpielen(st, 0, "pik-14").ok);
  st.haende[0] = [karte("pik-14"), karte("kreuz-2")];
  gleich("ohne Herz darf jede Karte gespielt werden", R.erlaubteKarten(st, 0).sort(), ["kreuz-2", "pik-14"]);
  pruefe("erlaubte Karte wird genommen", R.karteSpielen(st, 0, "kreuz-2").ok);

  // Stichgewinner.
  function gewinner(ids, strain) {
    const stich = ids.map(function (id, i) { return { sitz: i, karte: karte(id) }; });
    return R.stichGewinner(stich, strain);
  }
  gleich("höchste Karte der angespielten Farbe gewinnt", gewinner(["herz-5", "herz-13", "pik-14", "herz-10"], "sa"), 1);
  gleich("abgeworfene Fremdfarbe sticht nicht", gewinner(["herz-5", "herz-13", "pik-14", "herz-10"], "sa"), 1);
  gleich("Trumpf schlägt höhere Nicht-Trumpf-Karte", gewinner(["herz-14", "pik-2", "herz-13", "herz-10"], "pik"), 1);
  gleich("höherer Trumpf schlägt niedrigeren Trumpf", gewinner(["herz-14", "pik-2", "pik-13", "pik-10"], "pik"), 2);
  gleich("kein Trumpf bei Sans Atout", gewinner(["herz-14", "pik-2", "herz-13", "herz-10"], "sa"), 0);
  gleich("Karo-Trumpf schlägt Pik", gewinner(["pik-14", "karo-2", "pik-13", "karo-3"], "karo"), 3);
  gleich("leerer Stich ergibt -1", gewinner([], "sa"), -1);

  // Komplette Runde mit Bots: 52 Karten, 13 Stiche, eine Wertung.
  for (const seed of [901, 902, 903]) {
    const st2 = R.neuesSpiel({ seed, rubber: 2, stufen: ["mittel", "mittel", "mittel", "mittel"] });
    for (const p of st2.spieler) p.bot = true;
    let zuege = 0, schutz = 0;
    while (st2.phase === "bieten" && schutz++ < 300) {
      const seat = st2.zug;
      const a = B.aktion(R.sicht(st2, seat));
      let r;
      if (!a || a.art === "pass") r = R.passen(st2, seat);
      else if (a.art === "reizen") r = R.bieten(st2, seat, a.level, a.strain);
      else if (a.art === "kontra") r = R.kontra(st2, seat);
      else r = R.rekontra(st2, seat);
      pruefe("Bot-Reizung gültig (Seed " + seed + ")", r && r.ok, r);
      zuege++;
    }
    if (st2.phase === "spiel") {
      while (st2.phase === "spiel" && schutz++ < 600) {
        const seat = R.entscheider(st2);
        const sicht = R.sicht(st2, seat);
        const a = B.aktion(sicht);
        pruefe("Bot-Karte vorhanden (Seed " + seed + ")", !!a && a.art === "karte", a);
        if (!a) break;
        const r = R.karteSpielen(st2, seat, a.karte);
        pruefe("Bot-Karte gültig (Seed " + seed + ")", r && r.ok, r);
        zuege++;
      }
      pruefe("Runde beendet (Seed " + seed + ")", st2.phase === "runde" || st2.phase === "ende", st2.phase);
      gleich("13 Stiche verteilt (Seed " + seed + ")", st2.sticheTeam[0] + st2.sticheTeam[1], 13);
      gleich("13 Stiche auf Sitze verteilt (Seed " + seed + ")", st2.sticheSitze.reduce(function (a, b) { return a + b; }, 0), 13);
      gleich("52 Karten gespielt (Seed " + seed + ")", st2.gespielt.length, 52);
      gleich("alle Hände leer (Seed " + seed + ")", st2.haende.map(function (h) { return h.length; }), [0, 0, 0, 0]);
      pruefe("Ergebnis vorhanden (Seed " + seed + ")", !!st2.ergebnis);
      gleich("Stichzahlen im Ergebnis stimmen (Seed " + seed + ")", st2.ergebnis.sticheTeam, st2.sticheTeam);
      pruefe("Runde 1 im Verlauf (Seed " + seed + ")", st2.verlauf.length === 1);
    } else {
      pruefe("eingepasst möglich (Seed " + seed + ")", st2.phase === "runde" && st2.ergebnis.eingepasst === true);
    }
  }
})();

/* ----------------------------------------------------- 6. Wertung: erfüllt */
(function () {
  // 1 Kreuz, genau erfüllt, ungefährdet: 20 unter Linie + 50 Teilspiel.
  let st = werteFall({ level: 1, strain: "kreuz", tricksDeclarer: 7 });
  let e = st.ergebnis;
  pruefe("1♣ erfüllt", e.gemacht === true);
  gleich("1♣ unter Linie 20", e.punkte.unter, [20, 0]);
  gleich("1♣ über Linie 50 Teilspiel", e.punkte.ueber, [50, 0]);
  gleich("1♣ gesamt 70", R.rubberKopie(st).gesamt, [70, 0]);
  gleich("1♣ noch kein Spiel", R.rubberKopie(st).spiele, [0, 0]);
  gleich("1♣ Runde bleibt offen", st.phase, "runde");

  // 3 SA, genau erfüllt, ungefährdet: 100 unter, 300 Spielbonus.
  st = werteFall({ level: 3, strain: "sa", tricksDeclarer: 9 });
  e = st.ergebnis;
  gleich("3 SA unter 100", e.punkte.unter, [100, 0]);
  gleich("3 SA über 300", e.punkte.ueber, [300, 0]);
  gleich("3 SA Spiel gewonnen", R.rubberKopie(st).spiele, [1, 0]);
  gleich("3 SA gesichert 100", R.rubberKopie(st).gesichert, [100, 0]);
  gleich("3 SA unter Linie geleert", R.rubberKopie(st).unter, [0, 0]);
  gleich("3 SA gesamt 400", R.rubberKopie(st).gesamt, [400, 0]);
  gleich("3 SA kein Teilspiel-Bonus", e.posten.some(function (p) { return p.text.indexOf("Teilspiel") >= 0; }), false);

  // 4 Herz mit 11 Stichen: 120 unter, 1 Überstich 30, Spielbonus 300.
  st = werteFall({ level: 4, strain: "herz", tricksDeclarer: 11 });
  e = st.ergebnis;
  gleich("4♥ unter 120", e.punkte.unter, [120, 0]);
  gleich("4♥ über 330", e.punkte.ueber, [330, 0]);
  gleich("4♥ gesamt 450", R.rubberKopie(st).gesamt, [450, 0]);
  gleich("4♥ gesichert 120", R.rubberKopie(st).gesichert, [120, 0]);

  // 4 Pik in Gefahr (schon ein Spiel gewonnen, Ziel hier 3): Spielbonus 500.
  st = werteFall({ level: 4, strain: "pik", tricksDeclarer: 10, ziel: 3, rubber: { spiele: [1, 0] } });
  e = st.ergebnis;
  gleich("4♠ in Gefahr: über 500", e.punkte.ueber, [500, 0]);
  gleich("4♠ in Gefahr: Spiel 2", R.rubberKopie(st).spiele, [2, 0]);
  pruefe("4♠ bei Ziel 3 noch kein Rubber-Ende", e.rubberBeendet === false && st.phase === "runde");
  gleich("4♠ gesichert 120", R.rubberKopie(st).gesichert, [120, 0]);
  gleich("4♠ gesamt: 120 + 500", R.rubberKopie(st).gesamt, [620, 0]);

  // Rubber-Ziel 2: zweites Spielgewinn in Gefahr beendet das Rubber (Bonus 500).
  st = werteFall({ level: 4, strain: "pik", tricksDeclarer: 10, rubber: { spiele: [1, 0] } });
  e = st.ergebnis;
  pruefe("4♠ beendet Rubber (Ziel 2)", e.rubberBeendet === true && st.phase === "ende");
  gleich("4♠ in Gefahr: über 1000 (500 Spiel + 500 Rubber)", e.punkte.ueber, [1000, 0]);
  gleich("4♠ In Gefahr gesamt: 120 + 1000", R.rubberKopie(st).gesamt, [1120, 0]);
  gleich("4♠ Sieger Team 0", e.siegerTeam, 0);

  // 2 Kreuz kontriert, genau erfüllt, ungefährdet: 40×2 = 80 unter, Teilspiel 50, Kontra 50.
  st = werteFall({ level: 2, strain: "kreuz", tricksDeclarer: 8, verdoppelt: true });
  e = st.ergebnis;
  gleich("2♣ Kontra unter 80", e.punkte.unter, [80, 0]);
  gleich("2♣ Kontra über 100 (50 Teilspiel + 50 Kontra)", e.punkte.ueber, [100, 0]);
  gleich("2♣ Kontra gesamt 180", R.rubberKopie(st).gesamt, [180, 0]);

  // 1 SA kontriert mit 8 Stichen: 40×2 = 80 unter, Teilspiel 50, Kontra 50, Überstich 100.
  st = werteFall({ level: 1, strain: "sa", tricksDeclarer: 8, verdoppelt: true });
  e = st.ergebnis;
  gleich("1 SA Kontra unter 80", e.punkte.unter, [80, 0]);
  gleich("1 SA Kontra über 200 (50+50+100)", e.punkte.ueber, [200, 0]);

  // 6 Herz, ungefährdet: 180 unter, Spiel 300, kleiner Schlemm 500.
  st = werteFall({ level: 6, strain: "herz", tricksDeclarer: 12 });
  e = st.ergebnis;
  gleich("6♥ unter 180", e.punkte.unter, [180, 0]);
  gleich("6♥ über 800 (300 + 500)", e.punkte.ueber, [800, 0]);
  gleich("6♥ gesichert 180", R.rubberKopie(st).gesichert, [180, 0]);

  // 7 SA in Gefahr, mit 13 Stichen: 220 unter, Spiel 500, großer Schlemm 1500.
  st = werteFall({ level: 7, strain: "sa", tricksDeclarer: 13, rubber: { spiele: [1, 0] } });
  e = st.ergebnis;
  gleich("7 SA in Gefahr unter 220", e.punkte.unter, [220, 0]);
  equal70();
  function equal70() {
    // 500 Spielbonus + 1500 Schlemm + 500 Rubberbonus = 2500 über Linie
    gleich("7 SA über 2500 (500 + 1500 + 500 Rubber)", e.punkte.ueber, [2500, 0]);
    gleich("7 SA gesamt 2720", R.rubberKopie(st).gesamt, [2720, 0]);
  }

  // 2 Herz rekontriert, in Gefahr, mit 10 Stichen:
  // 60×4 = 240 unter, Spiel 500, Rekontra 100, 2 Überstiche × 400 = 800.
  st = werteFall({ level: 2, strain: "herz", tricksDeclarer: 10, verdoppelt: true, nochmal: true, ziel: 3, rubber: { spiele: [1, 0] } });
  e = st.ergebnis;
  gleich("2♥ Rekontra in Gefahr unter 240", e.punkte.unter, [240, 0]);
  gleich("2♥ Rekontra in Gefahr über 1400 (500+100+800)", e.punkte.ueber, [1400, 0]);
  gleich("2♥ Rekontra gesamt 1640", R.rubberKopie(st).gesamt, [1640, 0]);

  // Declarer ist Team 1 (West): Punkte gehen an Team 1.
  st = werteFall({ level: 3, strain: "sa", declarer: 1, tricksDeclarer: 9 });
  gleich("Declarer West: unter an Team 1", st.ergebnis.punkte.unter, [0, 100]);
  gleich("Declarer West: gesamt Team 1 400", R.rubberKopie(st).gesamt, [0, 400]);
})();

/* ------------------------------------------------- 7. Wertung: gefallen */
(function () {
  // 4 Herz, 8 Stiche (2 Faller), ungefährdet, unkontriert: 100 an die Gegner.
  let st = werteFall({ level: 4, strain: "herz", tricksDeclarer: 8 });
  let e = st.ergebnis;
  pruefe("4♥ gefallen", e.gemacht === false);
  gleich("4♥ 2 Faller ungefährdet: 100 an Ost-West", e.punkte.ueber, [0, 100]);
  gleich("Declarer bekommt nichts", e.punkte.unter, [0, 0]);
  gleich("Stand Team 0 0, Team 1 100", R.rubberKopie(st).gesamt, [0, 100]);
  gleich("kein Spiel gewonnen", R.rubberKopie(st).spiele, [0, 0]);

  // 4 Herz kontriert, 9 Stiche (1 Faller), ungefährdet: 100.
  st = werteFall({ level: 4, strain: "herz", tricksDeclarer: 9, verdoppelt: true });
  gleich("4♥ Kontra 1 Faller ungefährdet: 100", st.ergebnis.punkte.ueber, [0, 100]);

  // 4 Herz kontriert, 7 Stiche (3 Faller), ungefährdet: 100 + 2×200 = 500.
  st = werteFall({ level: 4, strain: "herz", tricksDeclarer: 7, verdoppelt: true });
  gleich("4♥ Kontra 3 Faller ungefährdet: 500", st.ergebnis.punkte.ueber, [0, 500]);

  // 3 SA kontriert, 7 Stiche (2 Faller), in Gefahr: 200 + 300 = 500.
  st = werteFall({ level: 3, strain: "sa", tricksDeclarer: 7, verdoppelt: true, rubber: { spiele: [1, 0], gesichert: [100, 0] } });
  gleich("3 SA Kontra 2 Faller in Gefahr: 500", st.ergebnis.punkte.ueber, [0, 500]);

  // 3 SA rekontriert, 7 Stiche (2 Faller), in Gefahr: 400 + 600 = 1000.
  st = werteFall({ level: 3, strain: "sa", tricksDeclarer: 7, verdoppelt: true, nochmal: true, rubber: { spiele: [1, 0] } });
  gleich("3 SA Rekontra 2 Faller in Gefahr: 1000", st.ergebnis.punkte.ueber, [0, 1000]);

  // 2 SA, 5 Stiche (3 Faller), ungefährdet, unkontriert: 150.
  st = werteFall({ level: 2, strain: "sa", tricksDeclarer: 5 });
  gleich("2 SA 3 Faller ungefährdet: 150", st.ergebnis.punkte.ueber, [0, 150]);

  // 4 Herz, 7 Stiche (3 Faller), in Gefahr, unkontriert: 300.
  st = werteFall({ level: 4, strain: "herz", tricksDeclarer: 7, rubber: { spiele: [1, 0] } });
  gleich("4♥ 3 Faller in Gefahr: 300", st.ergebnis.punkte.ueber, [0, 300]);

  // Gefallener Kontrakt in eigener Gefahr (Team 0 hatte 1 Spiel): Team 0 ist gefährdet.
  st = werteFall({ level: 4, strain: "herz", declarer: 0, tricksDeclarer: 8, rubber: { spiele: [1, 0], gesichert: [120, 0] } });
  gleich("4♥ 2 Faller in eigener Gefahr: 200", st.ergebnis.punkte.ueber, [0, 200]);
})();

/* --------------------------------------------- 8. Teilpunkte und Rubber */
(function () {
  // Teilpunkte sammeln bis 100: 1♣ (20) + 1♦ (20) + 1♥ (30) + 1♠ (30) = 100.
  let st = ohneHonors({ rubber: 2 });
  st.phase = "spiel";
  st.kontrakt = { level: 1, strain: "kreuz", sitz: 0, verdoppelt: false, nochmal: false, zielStiche: 7 };
  st.declarer = 0; st.dummy = 2; st.sticheTeam = [7, 6];
  R.beendeSpiel(st);
  pruefe("1. Teilkontrakt noch kein Spiel", st.phase === "runde" && R.rubberKopie(st).spiele[0] === 0);
  gleich("nach 1♣ unter 20, über 50", [R.rubberKopie(st).unter[0], R.rubberKopie(st).ueber[0]], [20, 50]);
  function weiter(level, strain, tricksD) {
    R.naechsteRunde(st);
    st.startHaende = [[], [], [], []];
    st.phase = "spiel";
    st.haende = [[], [], [], []];
    st.kontrakt = { level: level, strain: strain, sitz: 0, verdoppelt: false, nochmal: false, zielStiche: 6 + level };
    st.declarer = 0; st.dummy = 2;
    st.sticheTeam = [tricksD, 13 - tricksD];
    R.beendeSpiel(st);
  }
  weiter(1, "karo", 7);
  gleich("nach 1♦ unter 40, über 100", [R.rubberKopie(st).unter[0], R.rubberKopie(st).ueber[0]], [40, 100]);
  weiter(1, "herz", 7);
  gleich("nach 1♥ unter 70, über 150", [R.rubberKopie(st).unter[0], R.rubberKopie(st).ueber[0]], [70, 150]);
  pruefe("noch kein Spiel vor dem vierten Kontrakt", st.phase === "runde" && R.rubberKopie(st).spiele[0] === 0);
  weiter(1, "pik", 7);
  pruefe("vierter Teilkontrakt gewinnt das Spiel", R.rubberKopie(st).spiele[0] === 1);
  gleich("gesichert 100", R.rubberKopie(st).gesichert[0], 100);
  gleich("unter Linie geleert", R.rubberKopie(st).unter[0], 0);
  gleich("über: 3×50 Teilspiel + 300 Spielbonus", R.rubberKopie(st).ueber[0], 450);

  // Teilpunkte des Gegners verfallen beim Spielgewinn.
  st = werteFall({ level: 3, strain: "sa", declarer: 0, tricksDeclarer: 9, rubber: { unter: [20, 30] } });
  gleich("eigene Teilpunkte 20 + 100 gesichert", R.rubberKopie(st).gesichert, [120, 0]);
  gleich("gegnerische Teilpunkte 30 verfallen", R.rubberKopie(st).unter, [0, 0]);
  gleich("Gesamt Team 0: 120 + 300", R.rubberKopie(st).gesamt, [420, 0]);
  gleich("Gesamt Team 1: 0", R.rubberKopie(st).gesamt[1], 0);

  // Rubber 2:1 – Bonus 700.
  st = werteFall({ level: 4, strain: "herz", declarer: 0, tricksDeclarer: 10, rubber: { spiele: [1, 1], gesichert: [120, 120] } });
  pruefe("Rubber 2:1 beendet", st.ergebnis.rubberBeendet === true);
  gleich("Rubber-Bonus 700 bei 2:1", st.ergebnis.rubberBonus, 700);
  gleich("Rubber 2:1 Spielstand", R.rubberKopie(st).spiele, [2, 1]);

  // Rubber-Ziel 1: erstes Spiel beendet sofort.
  st = werteFall({ level: 3, strain: "sa", tricksDeclarer: 9, rubberZiel: 1 });
  pruefe("Rubber-Ziel 1 beendet nach einem Spiel", st.ergebnis.rubberBeendet === true && st.phase === "ende");
  gleich("Rubber-Ziel 1 Bonus 500", st.ergebnis.rubberBonus, 500);
  pruefe("nach Rubber-Ende keine nächste Runde", !R.naechsteRunde(st).ok);

  // Punktgleichheit: geteiltes Rubber.
  st = werteFall({ level: 3, strain: "sa", declarer: 0, tricksDeclarer: 9, rubberZiel: 1, rubber: { ueber: [0, 0] } });
  // Team 0: 100 + 300 + 500 = 900. Für Gleichstand müsste Team 1 ebenso viel haben – eigener Fall:
  const stGleich = ohneHonors({ rubber: 1 });
  stGleich.phase = "spiel";
  stGleich.rubber.ueber = [0, 0];
  stGleich.rubber.unter = [80, 0];
  stGleich.kontrakt = { level: 1, strain: "kreuz", sitz: 0, verdoppelt: false, nochmal: false, zielStiche: 7 };
  stGleich.declarer = 0; stGleich.dummy = 2; stGleich.haende = [[], [], [], []];
  stGleich.rubber.spiele = [0, 1];
  stGleich.sticheTeam = [7, 6];
  R.beendeSpiel(stGleich);
  // Team 0 gewinnt das Spiel mit 80 + 20 = 100 unter der Linie: gesichert 100,
  // 300 Spielbonus + 700 Rubberbonus = 1100. Team 1 hat keine Punkte.
  gleich("Sieger bei 1:1 und eigenem Spielgewinn ist Team 0", stGleich.ergebnis.siegerTeam, 0);
  gleich("Rubber 1:1 mit Teilpunkten: gesamt Team 0", R.rubberKopie(stGleich).gesamt, [1100, 0]);
})();

/* ------------------------------------------------- 9. Ehrenpunkte */
(function () {
  // 5 Trumpf-Ehren (A K D B 10) in einer Hand → 150.
  const ehrenHerz = [karte("herz-14"), karte("herz-13"), karte("herz-12"), karte("herz-11"), karte("herz-10")];
  let haende = [[], [], [], []];
  haende[1] = ehrenHerz.slice();
  let st = werteFall({ level: 1, strain: "herz", tricksDeclarer: 7, startHaende: haende });
  gleich("5 Trumpf-Ehren: 150 an Team 1", st.ergebnis.punkte.ueber, [50, 150]);
  gleich("Ehrenpunkte erkannt", st.ergebnis.honors && st.ergebnis.honors.punkte, 150);

  // 4 Trumpf-Ehren → 100.
  haende = [[], [], [], []];
  haende[0] = ehrenHerz.slice(0, 4);
  st = werteFall({ level: 1, strain: "herz", tricksDeclarer: 7, startHaende: haende });
  gleich("4 Trumpf-Ehren: 100 an Team 0", st.ergebnis.punkte.ueber, [150, 0]);
  gleich("Honors: 100", st.ergebnis.honors.punkte, 100);

  // Sans Atout: alle 4 Asse in einer Hand → 150.
  haende = [[], [], [], []];
  haende[2] = [karte("kreuz-14"), karte("karo-14"), karte("herz-14"), karte("pik-14")];
  st = werteFall({ level: 1, strain: "sa", tricksDeclarer: 7, startHaende: haende });
  gleich("4 Asse bei SA: 150 an Team 0", st.ergebnis.punkte.ueber, [200, 0]);
  gleich("Asse-Honors: 150", st.ergebnis.honors.punkte, 150);

  // Keine Ehrenpunkte bei verteilten Ehren.
  haende = [[], [], [], []];
  haende[0] = [karte("herz-14"), karte("herz-13")];
  haende[1] = [karte("herz-12"), karte("herz-11"), karte("herz-10")];
  st = werteFall({ level: 1, strain: "herz", tricksDeclarer: 7, startHaende: haende });
  gleich("verteilte Ehren geben nichts", st.ergebnis.honors, null);

  // Ehrenpunkte auch bei gefallenem Kontrakt.
  haende = [[], [], [], []];
  haende[3] = ehrenHerz.slice(0, 4);
  st = werteFall({ level: 4, strain: "herz", declarer: 0, tricksDeclarer: 8, startHaende: haende });
  gleich("4♥ 2 Faller (100 an Team 1) + 4 Ehren (100) = 200", st.ergebnis.punkte.ueber, [0, 200]);
  // Bei eingepasst gibt es keine Ehrenpunkte.
  const st5 = R.neuesSpiel({ seed: 42, rubber: 2 });
  for (let i = 0; i < 4; i++) R.passen(st5, st5.zug);
  gleich("eingepasst: keine Ehrenpunkte", st5.ergebnis.honors, null);
})();

/* ------------------------------------------------ 10. Sicht und Verlauf */
(function () {
  const st = R.neuesSpiel({ seed: 1001, rubber: 2 });
  R.bieten(st, 0, 1, "pik");
  R.passen(st, 1); R.passen(st, 2); R.passen(st, 3);
  // Ausspiel und ein Stich
  let sicht;
  const ids = st.haende.map(function (h) { return h.map(function (k) { return k.id; }); });
  const alleIds = [].concat(ids[0], ids[1], ids[2], ids[3]);
  // Alle Spieler sehen nur eigene Hand (plus Dummy nach Aufdecken)
  R.karteSpielen(st, st.zug, st.haende[st.zug][0].id);
  for (let s = 0; s < 4; s++) {
    sicht = R.sicht(st, s);
    pruefe("Sicht " + s + " hat keine Start-Hände", sicht.haende === undefined && sicht.startHaende === undefined);
    const text = JSON.stringify(sicht);
    const eigen = sicht.hand.map(function (k) { return k.id; });
    for (let t = 0; t < 4; t++) {
      if (t === s) continue;
      for (const id of ids[t]) {
        if (eigen.indexOf(id) >= 0) continue;
        if (sicht.dummyOffen && sicht.dummy === t) continue;
        if (sicht.gespielt.some(function (k) { return k.id === id; })) continue;
        if (sicht.stich.some(function (x) { return x.karte.id === id; })) continue;
        if (text.indexOf('"' + id + '"') >= 0) {
          pruefe("Sicht " + s + " enthält keine Karte von Sitz " + t + " (" + id + ")", false);
          break;
        }
      }
    }
  }
  // Nach dem Ausspiel ist der Dummy für alle sichtbar, aber weiter keine fremden Hände.
  const dIds = ids[2];
  for (let s = 0; s < 4; s++) {
    sicht = R.sicht(st, s);
    gleich("Dummy-Hand für Sitz " + s + " sichtbar", sicht.dummyHand.length, 13);
    const text = JSON.stringify(sicht);
    if (s !== 0) {
      const gegnerIds = ids[0].concat(ids[1], ids[3]);
      for (const id of gegnerIds) {
        if (sicht.hand.some(function (k) { return k.id === id; })) continue;
        if (sicht.gespielt.some(function (k) { return k.id === id; })) continue;
        if (sicht.stich.some(function (x) { return x.karte.id === id; })) continue;
        if (text.indexOf('"' + id + '"') >= 0) {
          pruefe("Sitz " + s + " sieht keine Karte von Süd/West/Ost (" + id + ")", false);
          break;
        }
      }
    }
  }
  pruefe("Sicht nennt eigenes Team", R.sicht(st, 0).team === 0 && R.sicht(st, 1).team === 1);
  pruefe("Sicht nennt Partner", R.sicht(st, 0).partner === 2 && R.sicht(st, 1).partner === 3);
  pruefe("Erlaubte nur beim Entscheider", R.sicht(st, R.entscheider(st)).erlaubt.length > 0 && R.sicht(st, 1).erlaubt.length === 0 && R.sicht(st, 3).erlaubt.length === 0);
})();

/* ------------------------------------------- 11. Bot-Grundverhalten */
(function () {
  // Ein Bot mit 13 Punkten und ausgeglichener Hand eröffnet 1 SA oder eine Farbe.
  const bal = [karte("pik-14"), karte("pik-13"), karte("pik-3"), karte("herz-12"), karte("herz-11"), karte("herz-2"), karte("karo-14"), karte("karo-7"), karte("karo-6"), karte("kreuz-13"), karte("kreuz-5"), karte("kreuz-4"), karte("kreuz-8")];
  const gfAlle = { pass: true, bieten: [] };
  for (let l = 1; l <= 7; l++) for (const s of R.STRAINS) gfAlle.bieten.push({ level: l, strain: s });
  const wahl = B.eroeffnungsGebot(bal, "mittel", gfAlle);
  pruefe("Bot eröffnet mit 17 Punkten ausgeglichen mit 1 SA", !!wahl && wahl.level === 1 && wahl.strain === "sa", wahl);
  // Schwache Hand passt.
  const hand = [karte("pik-7"), karte("herz-5"), karte("karo-3"), karte("kreuz-2"), karte("pik-6"), karte("herz-4"), karte("karo-8"), karte("kreuz-9"), karte("pik-10"), karte("herz-11"), karte("karo-12"), karte("kreuz-13"), karte("pik-14")];
  // HCP hier: Bube 1 + Dame 2 + König 3 + Ass 4 = 10 → passt (unter 12).
  pruefe("Bot passt mit 10 Punkten als Eröffner", B.eroeffnungsGebot(hand, "mittel", gfAlle) === null);
  // Bot wählt in jedem Zug eine erlaubte Karte und tritt nie illegal.
  const st = R.neuesSpiel({ seed: 1100, rubber: 2, stufen: ["schwer", "schwer", "schwer", "schwer"] });
  for (const p of st.spieler) p.bot = true;
  let n = 0;
  while (st.phase !== "ende" && n++ < 20000) {
    if (st.phase === "runde") { R.naechsteRunde(st); continue; }
    const seat = st.phase === "spiel" ? R.entscheider(st) : st.zug;
    const sicht = R.sicht(st, seat);
    const a = B.aktion(sicht);
    pruefe("Bot-Aktion vorhanden", !!a);
    if (!a) break;
    let r;
    if (a.art === "pass") r = R.passen(st, seat);
    else if (a.art === "reizen") r = R.bieten(st, seat, a.level, a.strain);
    else if (a.art === "kontra") r = R.kontra(st, seat);
    else if (a.art === "rekontra") r = R.rekontra(st, seat);
    else r = R.karteSpielen(st, seat, a.karte);
    pruefe("Bot-Aktion gültig (schwer)", r && r.ok, r && r.fehler);
    if (!r || !r.ok) break;
  }
  pruefe("schwere Bots spielen ein ganzes Rubber zu Ende", st.phase === "ende");
  pruefe("Rubber hat einen Sieger", st.ergebnis && (st.ergebnis.siegerTeam === 0 || st.ergebnis.siegerTeam === 1));
})();

if (fehler === 0) console.log("GRÜN: " + ok + " Prüfungen bestanden, 0 fehlgeschlagen.");
else { console.log("ROT: " + ok + " bestanden, " + fehler + " fehlgeschlagen."); process.exit(1); }
