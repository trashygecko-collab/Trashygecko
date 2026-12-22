/* Binokel – Regel- und Logikprüfung (node pruefen.js, ohne Browser). */
"use strict";
const R = require("./regeln.js");
const B = require("./bot.js");

let ok = 0, fail = 0;
const fehlerListe = [];
function pruefe(name, bedingung, extra) {
  if (bedingung) { ok++; return; }
  fail++;
  fehlerListe.push(name + (extra !== undefined ? " — " + JSON.stringify(extra) : ""));
  console.log("ROT: " + name + (extra !== undefined ? " — " + JSON.stringify(extra) : ""));
}
function teil(name, fn) {
  try { fn(); } catch (e) { fail++; fehlerListe.push(name + ": " + e.message); console.log("ROT (Ausnahme) " + name + ": " + (e.stack || e.message)); }
}

function karte(farbe, wert, kopie) { return { id: farbe + "-" + wert + "-" + (kopie === 2 || kopie === "b" ? "b" : "a"), farbe: farbe, wert: wert }; }
function karten(liste) { return liste.map(function (x) { return karte(x[0], x[1], x[2]); }); }
function handVoll(hand) { return hand.slice(); }
function meldPunkte(hand, trumpf) { return R.meldungenFuerHand(hand, trumpf).punkte; }

/* Hilfszustand direkt für Stichprüfungen */
function spielZustand(haende, trumpf, stich, zug, opts) {
  opts = opts || {};
  var st = R.neuesSpiel({ bots: true, seed: 7, ziel: opts.ziel || 1000, haende: [[karte("eichel", 7), karte("eichel", 7, 2)], [karte("gras", 7), karte("gras", 7, 2)], [karte("herz", 7), karte("herz", 7, 2)], [karte("schellen", 7), karte("schellen", 7, 2)]], dabb: [karte("eichel", 10)] });
  st.phase = "spiel";
  st.trumpf = trumpf || "herz";
  st.haende = haende.map(function (h) { return R.kopiereKarten(h); });
  st.stich = (stich || []).map(function (x) { return { sitz: x.sitz, karte: R.kopiereKarte(x.karte) }; });
  st.zug = zug;
  st.stichNr = opts.stichNr || 1;
  st.reizer = opts.reizer !== undefined ? opts.reizer : 0;
  st.reizerTeam = R.teamVon(st.reizer);
  st.reiz = { hoechstes: opts.gebot || 150, bieter: st.reizer, amZug: -1, aktive: [st.reizer], gebote: [] };
  st.vorhand = opts.vorhand !== undefined ? opts.vorhand : 1;
  st.sticheTeam = opts.sticheTeam || [0, 0];
  st.sticheSitze = opts.sticheSitze || [0, 0, 0, 0];
  st.augenTeam = opts.augenTeam || [0, 0];
  st.stand = opts.stand || [0, 0];
  st.meldungen = [0, 1, 2, 3].map(function (s) {
    var m = R.meldungenFuerHand(st.haende[s], st.trumpf);
    return { sitz: s, name: st.spieler[s].name, punkte: m.punkte, teile: m.teile, details: m.details };
  });
  return st;
}

/* Reizt mit den ersten aktiven Spielern abwechselnd bis ein Spielmacher feststeht. */
function reizeBisSpielmacher(st, bieterFolge) {
  var max = 200;
  var i = 0;
  while (st.phase === "reizen" && max-- > 0) {
    var sitz = st.reiz.amZug;
    var sollBieten = bieterFolge && bieterFolge.indexOf(i) >= 0;
    if (sollBieten) R.bieten(st, sitz); else R.passen(st, sitz);
    i++;
  }
  return st;
}

const statsGlobal = {
  partien: 0, runden: 0, gebote: 0, eingepasst: 0, gemacht: 0, verfehlt: 0,
  meldungen: 0, binokel: 0, doppelteFamilien: 0, achtGleiche: 0, doppelteBinokel: 0, stiche: 0
};

/* ------------------------------------------------------------ 1. Karten */
teil("Deck", function () {
  var deck = R.neuesDeck();
  pruefe("48 Karten im Blatt", deck.length === 48, deck.length);
  pruefe("alle IDs eindeutig", new Set(deck.map(function (k) { return k.id; })).size === 48);
  var gesichter = new Set(deck.map(function (k) { return k.farbe + "-" + k.wert; }));
  pruefe("24 verschiedene Karten, jede zweimal", gesichter.size === 24 && deck.filter(function (k) { return k.id.endsWith("-a"); }).length === 24 && deck.filter(function (k) { return k.id.endsWith("-b"); }).length === 24, gesichter.size);
  pruefe("240 Augen im Blatt", deck.reduce(function (a, k) { return a + R.augen(k); }, 0) === 240);
  var werte = deck.map(function (k) { return k.wert; });
  pruefe("Ränge 7,10,Unter,Ober,König,Ass", R.WERTE.join(",") === "7,10,11,12,13,14" && werte.indexOf(8) < 0 && werte.indexOf(9) < 0);
  pruefe("Augenwerte A11/10/K4/O3/U2/7=0", R.augen({ wert: 14 }) === 11 && R.augen({ wert: 10 }) === 10 && R.augen({ wert: 13 }) === 4 && R.augen({ wert: 12 }) === 3 && R.augen({ wert: 11 }) === 2 && R.augen({ wert: 7 }) === 0);
  pruefe("Farben Eichel, Gras, Herz, Schellen", R.FARBEN.join(",") === "eichel,gras,herz,schellen");
  pruefe("Kartennamen und Kurzzeichen", R.kartenName(karte("herz", 14)) === "Ass Herz" && R.kartenKurz(karte("schellen", 12)) === "OS");
});

/* ------------------------------------------------------------ 2. Stiche */
teil("Stiche", function () {
  var trumpf = "herz";
  var k = function (f, w, c) { return karte(f, w, c); };
  pruefe("Höchste Karte der angespielten Farbe gewinnt",
    R.stichGewinner([{ sitz: 0, karte: k("eichel", 10) }, { sitz: 1, karte: k("eichel", 14) }, { sitz: 2, karte: k("gras", 14) }], trumpf) === 1);
  pruefe("Trumpf schlägt jede Farbe",
    R.stichGewinner([{ sitz: 0, karte: k("eichel", 14) }, { sitz: 1, karte: k("herz", 7) }], trumpf) === 1);
  pruefe("Höherer Trumpf schlägt tieferen Trumpf",
    R.stichGewinner([{ sitz: 0, karte: k("herz", 10) }, { sitz: 1, karte: k("herz", 14) }, { sitz: 2, karte: k("herz", 13) }], trumpf) === 1);
  pruefe("Gleiche Karte: die zuerst gespielte gewinnt",
    R.stichGewinner([{ sitz: 0, karte: k("eichel", 14, 1) }, { sitz: 2, karte: k("eichel", 14, 2) }], trumpf) === 0);
  pruefe("Fremde Farbe ohne Trumpf kann nicht stechen",
    R.stichGewinner([{ sitz: 0, karte: k("eichel", 7) }, { sitz: 1, karte: k("gras", 14) }], "herz") === 0);
  pruefe("Stichaugen summiert A11+10+4+3", R.stichAugen([{ sitz: 0, karte: k("eichel", 14) }, { sitz: 1, karte: k("gras", 10) }, { sitz: 2, karte: k("herz", 13) }, { sitz: 3, karte: k("schellen", 12) }]) === 28);
  pruefe("Leerer Stich liefert -1", R.stichGewinner([], trumpf) === -1);
});

/* ------------------------------------------------------------ 3. Geben */
teil("Geben", function () {
  var st = R.neuesSpiel({ bots: true, seed: 12345 });
  pruefe("Standardziel 1000", st.ziel === 1000 && R.START_ZIEL === 1000);
  pruefe("4 Spieler, Team 0 = 0+2, Team 1 = 1+3", st.spieler.length === 4 && st.spieler[0].team === 0 && st.spieler[2].team === 0 && st.spieler[1].team === 1 && st.spieler[3].team === 1);
  pruefe("Partner gegenüber", st.spieler[0].partner === 2 && st.spieler[1].partner === 3 && st.spieler[2].partner === 0 && st.spieler[3].partner === 1);
  pruefe("Je 11 Karten + 4 im Dabb", st.haende.every(function (h) { return h.length === 11; }) && st.dabb.length === 4);
  var alle = [].concat(st.haende[0], st.haende[1], st.haende[2], st.haende[3], st.dabb);
  pruefe("Alle 48 Karten verteilt, keine doppelt", alle.length === 48 && new Set(alle.map(function (k) { return k.id; })).size === 48);
  pruefe("Vorhand rechts vom Geber: (geber+1)%4", st.geber === 0 && st.vorhand === 1 && st.reiz.amZug === st.vorhand);
  pruefe("Mindestgebot 150, Start bei 140", st.reiz.hoechstes === 140 && R.MINDESTGEBOT === 150 && st.reiz.bieter === null);
  var st2 = R.neuesSpiel({ bots: true, seed: 999, ziel: 1500 });
  pruefe("Ziel 1500 wird übernommen", st2.ziel === 1500);
  var st3 = R.neuesSpiel({ bots: true, seed: 999, ziel: 777 });
  pruefe("Ungültiges Ziel fällt auf 1000 zurück", st3.ziel === 1000);
  /* Gebefolge 4-2-3-2-4: erste 4 Karten an Süd, nächste 4 an West usw. */
  var st4 = R.neuesSpiel({ bots: true, seed: 4242 });
  var st5 = R.neuesSpiel({ bots: true, seed: 4242 });
  pruefe("Gleicher Seed liefert gleiches Blatt", JSON.stringify(st4.haende) === JSON.stringify(st5.haende) && JSON.stringify(st4.dabb) === JSON.stringify(st5.dabb));
  var st6 = R.neuesSpiel({ bots: [false, true, true, false], seed: 1, namen: ["Anna", "Bot1", "Bot2", "Bert"], stufe: "schwer" });
  pruefe("Eigene Namen und Bot-Markierung", st6.spieler[0].name === "Anna" && st6.spieler[0].bot === false && st6.spieler[1].bot === true && st6.spieler[3].name === "Bert" && st6.spieler[2].stufe === "schwer");
});

/* ------------------------------------------------------------ 4. Reizen */
teil("Reizen", function () {
  var st = R.neuesSpiel({ bots: true, seed: 11 });
  var v = st.vorhand;
  pruefe("Falscher Spieler darf nicht bieten", R.bieten(st, (v + 1) % 4).ok === false && st.reiz.hoechstes === 140);
  var r = R.bieten(st, v);
  pruefe("Vorhand bietet 150", r.ok && st.reiz.hoechstes === 150 && st.reiz.bieter === v && st.reiz.amZug === (v + 1) % 4 && st.reiz.gebote.length === 1);
  pruefe("Nächster Spieler passt", R.passen(st, (v + 1) % 4).ok && st.reiz.aktive.indexOf((v + 1) % 4) < 0 && st.reiz.amZug === (v + 2) % 4);
  pruefe("Nächster bietet 160", R.bieten(st, (v + 2) % 4).ok && st.reiz.hoechstes === 160 && st.reiz.bieter === (v + 2) % 4);
  pruefe("Passen und Bieten 170, letzter Aktiver wird Spielmacher", R.passen(st, (v + 3) % 4).ok && R.passen(st, v).ok === true && st.phase === "druecken" && st.reizer === (v + 2) % 4 && st.reizerTeam === R.teamVon((v + 2) % 4));
  pruefe("Spielmacher hat 15 Karten (11 + Dabb)", st.haende[st.reizer].length === 15 && st.dabb.length === 4);
  pruefe("Sicht während Drücken: eigene 15 Karten, Dabb sichtbar, fremde Hände verborgen",
    (function () { var s = R.sicht(st, st.reizer), a = R.sicht(st, (st.reizer + 1) % 4); return s.hand.length === 15 && s.dabb.length === 4 && a.hand.length === 11 && a.dabb.length === 4 && s.spieler.every(function (p) { return p.hand === undefined; }); })());
  pruefe("Bieten nach Auktionsende abgelehnt", R.bieten(st, st.reizer).ok === false);

  /* Alle passen → eingepasst und neu geben */
  var st2 = R.neuesSpiel({ bots: true, seed: 22 });
  var rundeVor = st2.runde, geberVor = st2.geber;
  var schutz = 0;
  var letzte;
  while (st2.phase === "reizen" && schutz++ < 10) {
    letzte = R.passen(st2, st2.reiz.amZug);
    if (letzte.eingepasst) break;
  }
  pruefe("Alle passen: eingepasst, neu gegeben, Geber wechselt",
    letzte && letzte.eingepasst === true && st2.phase === "reizen" && st2.reiz.hoechstes === 140 && st2.reiz.bieter === null && st2.runde === rundeVor + 1 && st2.geber === (geberVor + 1) % 4 && st2.haende.every(function (h) { return h.length === 11; }));
  pruefe("Nach Eingepasst keine Punkte verändert", st2.stand[0] === 0 && st2.stand[1] === 0 && st2.ergebnis === null);
  var st3 = R.neuesSpiel({ bots: true, seed: 33 });
  var bieter3 = st3.reiz.amZug;
  R.bieten(st3, bieter3);
  var passGueltig = true;
  var schutz3 = 0;
  while (st3.phase === "reizen" && schutz3++ < 8) {
    if (!R.passen(st3, st3.reiz.amZug).ok) { passGueltig = false; break; }
  }
  pruefe("Erster Bieter bleibt allein übrig → sofort Spielmacher", passGueltig && st3.phase === "druecken" && st3.reizer === bieter3);
  var st4 = R.neuesSpiel({ bots: true, seed: 44 });
  R.passen(st4, st4.reiz.amZug);
  R.bieten(st4, st4.reiz.amZug);
  R.passen(st4, st4.reiz.amZug);
  R.passen(st4, st4.reiz.amZug);
  pruefe("Drei Passen nach einem Gebot → Bieter ist Spielmacher", st4.phase === "druecken" && st4.reizerTeam === R.teamVon(st4.reizer));
});

/* ------------------------------------------------------------ 5. Dabb, Drücken, Trumpf */
teil("Druecken und Trumpf", function () {
  var st = R.neuesSpiel({ bots: true, seed: 55 });
  reizeBisSpielmacher(st, [0]);
  pruefe("Auktion beendet", st.phase === "druecken" && st.reizer === st.reiz.bieter);
  var rz = st.reizer;
  var hand15 = st.haende[rz].map(function (k) { return k.id; });
  pruefe("Falscher Spieler darf nicht drücken", R.druecken(st, (rz + 1) % 4, hand15.slice(0, 4)).ok === false);
  pruefe("Nur drei Karten: abgelehnt", R.druecken(st, rz, hand15.slice(0, 3)).ok === false);
  pruefe("Doppelte Karte: abgelehnt", R.druecken(st, rz, [hand15[0], hand15[0], hand15[1], hand15[2]]).ok === false);
  pruefe("Fremde Karte: abgelehnt", R.druecken(st, rz, [hand15[0], hand15[1], hand15[2], "herz-14-x"]).ok === false);
  var gewaehlt = hand15.slice(0, 4);
  var rd = R.druecken(st, rz, gewaehlt);
  pruefe("Vier Karten drücken: 11 bleiben, Phase Trumpf", rd.ok && st.haende[rz].length === 11 && st.gedrueckt.length === 4 && st.phase === "trumpf" && st.zug === rz);
  pruefe("Gedrückte Karten nicht mehr auf der Hand", st.haende[rz].every(function (k) { return gewaehlt.indexOf(k.id) < 0; }) && st.gedrueckt.map(function (k) { return k.id; }).sort().join() === gewaehlt.slice().sort().join());
  pruefe("Falscher Spieler / falsche Farbe beim Trumpf abgelehnt", R.trumpfSagen(st, (rz + 1) % 4, "herz").ok === false && R.trumpfSagen(st, rz, "karo").ok === false && R.trumpfSagen(st, rz, "").ok === false);
  var rt = R.trumpfSagen(st, rz, "schellen");
  pruefe("Trumpf Schellen: Phase Spiel, Vorhand spielt aus", rt.ok && st.phase === "spiel" && st.trumpf === "schellen" && st.zug === st.vorhand && st.stichNr === 1 && st.stich.length === 0);
  pruefe("Meldungen für alle vier Spieler berechnet", st.meldungen.length === 4 && st.meldungen.every(function (m) { return typeof m.punkte === "number"; }));
  var s0 = R.sicht(st, rz);
  pruefe("Sicht: Trumpfname, Meldungen öffentlich, keine gedrückten Karten", s0.trumpfName === "Schellen" && s0.meldungen.length === 4 && s0.gedrueckt === undefined && s0.dabb.length === 4);
  pruefe("Sicht: fremde Hände fehlen immer", [0, 1, 2, 3].every(function (i) {
    var s = R.sicht(st, i);
    return s.hand.length === 11 && s.spieler.every(function (p) { return p.hand === undefined; }) && s.spieler.every(function (p) { return typeof p.handAnzahl === "number"; });
  }));
  pruefe("Vorhand darf jede Karte ausspielen", st.haende[st.vorhand].every(function (k) { return R.erlaubteKarten(st, st.vorhand).indexOf(k.id) >= 0; }));
  var st2 = R.neuesSpiel({ bots: true, seed: 66 });
  reizeBisSpielmacher(st2, [0]);
  var vorDabb = st2.dabb.map(function (k) { return k.id; });
  pruefe("Dabb bleibt beim Drücken unverändert erhalten (4 Karten)", vorDabb.length === 4 && st2.haende[st2.reizer].filter(function (k) { return vorDabb.indexOf(k.id) >= 0; }).length === 4);
  pruefe("Drücken vor dem Reizen abgelehnt", R.druecken(R.neuesSpiel({ bots: true, seed: 77 }), 0, []).ok === false);
});

/* ------------------------------------------------------------ 6. Meldungen */
teil("Meldungen", function () {
  var k = karte;
  /* Paar */
  pruefe("Paar König+Ober in Nicht-Trumpf = 20", meldPunkte(handVoll(karten([["herz", 13], ["herz", 12]]), "herz"), "eichel") === 20);
  pruefe("Paar König+Ober in Trumpf = 40", meldPunkte(handVoll(karten([["herz", 13], ["herz", 12]]), "herz"), "herz") === 40);
  pruefe("König+Ober in verschiedenen Farben kein Paar", meldPunkte(handVoll(karten([["herz", 13], ["gras", 12]]), "herz"), "eichel") === 0);
  pruefe("Doppelpaar = 40 (Nicht-Trumpf)", meldPunkte(handVoll(karten([["herz", 13, 1], ["herz", 13, 2], ["herz", 12, 1], ["herz", 12, 2]]), "herz"), "eichel") === 40);
  pruefe("Doppelpaar in Trumpf = 80", meldPunkte(handVoll(karten([["herz", 13, 1], ["herz", 13, 2], ["herz", 12, 1], ["herz", 12, 2]]), "herz"), "herz") === 80);
  /* Familie */
  var familieHerz = karten([["herz", 14], ["herz", 10], ["herz", 13], ["herz", 12], ["herz", 11]]);
  pruefe("Familie Nicht-Trumpf = 100", meldPunkte(handVoll(familieHerz, "herz"), "eichel") === 100);
  pruefe("Familie in Trumpf = 150", meldPunkte(handVoll(familieHerz, "herz"), "herz") === 150);
  var ohneUnter = R.meldungenFuerHand(karten([["herz", 14], ["herz", 10], ["herz", 13], ["herz", 12]]), "eichel");
  pruefe("Familie ohne Unter ist keine Familie (nur das Paar König+Ober = 20)", ohneUnter.punkte === 20 && !ohneUnter.teile.some(function (t) { return /Familie/.test(t); }), ohneUnter);
  var doppelFam = [];
  R.FARBEN.forEach(function (f) {
    if (f !== "gras") return;
    ["14", 10, 13, 12, 11].forEach(function (w) { doppelFam.push(k(f, Number(w), 1)); doppelFam.push(k(f, Number(w), 2)); });
  });
  pruefe("Doppelte Familie Nicht-Trumpf = 1000", meldPunkte(doppelFam, "herz") === 1000);
  pruefe("Doppelte Familie in Trumpf = 1500", meldPunkte(doppelFam, "gras") === 1500);
  /* Vierergruppen und Acht Gleiche */
  function vierGleiche(wert) { return R.FARBEN.map(function (f) { return k(f, wert, 1); }); }
  pruefe("Vier Asse = 100", meldPunkte(vierGleiche(14), "eichel") === 100);
  pruefe("Vier Könige = 80, Vier Ober = 60, Vier Unter = 40",
    meldPunkte(vierGleiche(13), "eichel") === 80 && meldPunkte(vierGleiche(12), "eichel") === 60 && meldPunkte(vierGleiche(11), "eichel") === 40);
  pruefe("Vier Zehnen zählen nicht als Meldung", meldPunkte(vierGleiche(10), "eichel") === 0);
  var siebenVier = R.meldungenFuerHand(vierGleiche(7), "herz");
  pruefe("Vier Siebener zählen nicht als Vierergruppe (nur der Trumpf-Siebener als Dissle)", siebenVier.punkte === 10 && siebenVier.details.length === 1 && siebenVier.details[0].art === "Dissle", siebenVier);
  var vierAsseKoenige = vierGleiche(14).concat(vierGleiche(13));
  pruefe("Vier Asse + Vier Könige zusammen = 180", meldPunkte(vierAsseKoenige, "eichel") === 180);
  var achtAsse = R.FARBEN.reduce(function (acc, f) { acc.push(k(f, 14, 1), k(f, 14, 2)); return acc; }, []);
  pruefe("Acht Gleiche (8 Asse) = 1000", meldPunkte(achtAsse, "eichel") === 1000);
  var achtKoenige = R.FARBEN.reduce(function (acc, f) { acc.push(k(f, 13, 1), k(f, 13, 2)); return acc; }, []);
  pruefe("Acht Gleiche (8 Könige) = 1000", meldPunkte(achtKoenige, "eichel") === 1000);
  /* Binokel */
  var bino = [k("gras", 12), k("schellen", 11)];
  pruefe("Binokel (Gras-Ober + Schellen-Unter) = 40", meldPunkte(bino, "eichel") === 40);
  var binoDoppel = [k("gras", 12, 1), k("gras", 12, 2), k("schellen", 11, 1), k("schellen", 11, 2)];
  pruefe("Doppelter Binokel = 300", meldPunkte(binoDoppel, "eichel") === 300);
  pruefe("Zwei Gras-Ober, ein Schellen-Unter = 40", meldPunkte([k("gras", 12, 1), k("gras", 12, 2), k("schellen", 11, 1)], "eichel") === 40);
  /* Dissle */
  pruefe("Ein Trumpf-Siebener = 10, zwei = 20",
    meldPunkte(handVoll([k("herz", 7, 1)], "herz"), "herz") === 10 && meldPunkte(handVoll([k("herz", 7, 1), k("herz", 7, 2)], "herz"), "herz") === 20);
  pruefe("Nicht-Trumpf-Siebener zählen nicht als Dissle", meldPunkte(handVoll([k("gras", 7, 1)], "herz"), "herz") === 0);
  /* Überschneidungsregeln */
  var extraPaar = handVoll(karten([["herz", 14], ["herz", 10], ["herz", 13, 1], ["herz", 13, 2], ["herz", 12, 1], ["herz", 12, 2], ["herz", 11]]), "herz");
  pruefe("Familie + zusätzliches Paar derselben Farbe = 120 (Nicht-Trumpf)", meldPunkte(extraPaar, "gras") === 120);
  pruefe("Familie + zusätzliches Paar in Trumpf = 150 + 40 = 190", meldPunkte(extraPaar, "herz") === 190);
  var einPaar = handVoll(karten([["herz", 14], ["herz", 10], ["herz", 13, 1], ["herz", 13, 2], ["herz", 12, 1], ["herz", 11]]), "herz");
  pruefe("K-K-O ergibt nur ein Paar, Familie zählt nicht doppelt (100)", meldPunkte(einPaar, "gras") === 100);
  var famPlusBino = handVoll(familieHerz.concat([k("gras", 12), k("schellen", 11)]), "herz");
  pruefe("Familie + Binokel (Karte aus Familie im Binokel erlaubt) = 140", meldPunkte(famPlusBino, "eichel") === 140);
  var famPlusVier = handVoll(familieHerz.concat([k("eichel", 13), k("gras", 13), k("schellen", 13)]), "herz");
  pruefe("Familie + Vier Könige (Herz-König doppelt genutzt) = 180", meldPunkte(famPlusVier, "eichel") === 180);
  var kartenAusSicht = R.sicht(R.neuesSpiel({ bots: true, seed: 88 }), 0);
  pruefe("Sicht enthält vor Trumpf keine Meldungen", Array.isArray(kartenAusSicht.meldungen) && kartenAusSicht.meldungen.length === 0);
  /* Beispiel aus Pagat: Schippe K + Herz O + Schellen O + Schippe O + Eichel O + Schellen U = 120 */
  var pagat = karten([["gras", 13], ["herz", 12], ["schellen", 12], ["gras", 12], ["eichel", 12], ["schellen", 11]]);
  pruefe("Pagat-Beispiel: Paar + Vier Ober + Binokel = 120", meldPunkte(handVoll(pagat, "eichel"), "eichel") === 120);
});

/* ------------------------------------------------------------ 7. Bedienpflicht */
teil("Bedienpflicht", function () {
  var k = karte;
  var trumpf = "herz";
  var h = function (liste) { return liste.map(function (x) { return k(x[0], x[1], x[2]); }); };
  var stich = [{ sitz: 0, karte: k("eichel", 10) }];
  /* Spieler 1 hat Eichel-König (schlägt nicht) und Eichel-7 sowie Herz-Ass */
  var s1 = spielZustand([h([["eichel", 13], ["eichel", 7], ["herz", 14], ["gras", 14], ["schellen", 14]]), h([["eichel", 13], ["eichel", 7], ["herz", 14], ["gras", 14], ["schellen", 14]]), h([["eichel", 13], ["herz", 14], ["gras", 14]]), h([["eichel", 13], ["herz", 14], ["gras", 14]])], trumpf, stich, 1);
  var e = R.erlaubteKarten(s1, 1);
  pruefe("Farbe bedienen: nur Eichel erlaubt (König und 7 schlagen die 10 nicht)", e.length === 2 && e.every(function (id) { return id.indexOf("eichel") === 0; }), e);
  stich = [{ sitz: 0, karte: k("eichel", 7) }];
  s1.stich = stich;
  e = R.erlaubteKarten(s1, 1);
  pruefe("Überbieten möglich: nur der schlagende Eichel-König ist erlaubt", e.length === 1 && e[0].indexOf("eichel-13") === 0, e);
  /* Spieler hat keine Eichel, aber Trümpfe (Herz-7 und Herz-10) → Trumpfpflicht, überbieten wenn möglich */
  var hand2 = h([["herz", 7], ["herz", 10], ["gras", 14], ["schellen", 13]]);
  var s2 = spielZustand([h([["eichel", 10]]), hand2, h([["gras", 7]]), h([["schellen", 7]])], trumpf, [{ sitz: 0, karte: k("eichel", 10) }], 1);
  e = R.erlaubteKarten(s2, 1);
  pruefe("Keine Farbe: Trumpf spielen, beide Trümpfe schlagen die angespielte Farbe",
    e.length === 2 && e.every(function (id) { return id.indexOf("herz") === 0; }), e);
  /* Wenn kein Trumpf überbietet (Gegner hat Herz-Ass gespielt), alle Trümpfe erlaubt */
  var s3 = spielZustand([h([["eichel", 7]]), h([["herz", 7], ["herz", 10], ["gras", 14]]), h([["gras", 7]]), h([["schellen", 7]])], trumpf, [{ sitz: 0, karte: k("eichel", 7) }, { sitz: 3, karte: k("herz", 14) }], 1);
  e = R.erlaubteKarten(s3, 1);
  pruefe("Trumpfpflicht ohne Überbietmöglichkeit: alle Trümpfe", e.length === 2 && e.every(function (id) { return id.indexOf("herz") === 0; }), e);
  /* Keine Farbe, kein Trumpf → jede Karte */
  var s4 = spielZustand([h([["eichel", 10]]), h([["gras", 14], ["gras", 7], ["schellen", 13]]), h([["gras", 7]]), h([["schellen", 7]])], trumpf, [{ sitz: 0, karte: k("eichel", 10) }], 1);
  e = R.erlaubteKarten(s4, 1);
  pruefe("Weder Farbe noch Trumpf: jede Karte erlaubt", e.length === 3);
  /* Trumpf angespielt: Trumpf bedienen */
  var s5 = spielZustand([h([["herz", 13]]), h([["herz", 7], ["herz", 10], ["eichel", 14]]), h([["gras", 7]]), h([["schellen", 7]])], trumpf, [{ sitz: 0, karte: k("herz", 13) }], 1);
  e = R.erlaubteKarten(s5, 1);
  pruefe("Trumpf angespielt: Trumpf bedienen, Herz-10 überbietet (nur sie erlaubt)", e.length === 1 && e[0].indexOf("herz-10") === 0, e);
  /* Duplikat: erste Karte bleibt vorn; zweite gleiche Karte überbietet nicht → alle Farbkarten erlaubt */
  var s6 = spielZustand([h([["eichel", 14, 1]]), h([["eichel", 14, 2], ["eichel", 7], ["gras", 14]]), h([["gras", 7]]), h([["schellen", 7]])], trumpf, [{ sitz: 0, karte: k("eichel", 14, 1) }], 1);
  e = R.erlaubteKarten(s6, 1);
  pruefe("Gleiche Karte überbietet nicht: alle Eicheln erlaubt", e.length === 2 && e.every(function (id) { return id.indexOf("eichel") === 0; }), e);
  /* Ausspiel frei */
  var s7 = spielZustand([h([["eichel", 14]]), h([["herz", 7], ["gras", 14], ["schellen", 7]]), h([["gras", 7]]), h([["schellen", 7]])], trumpf, [], 1);
  pruefe("Ausspiel: alle Handkarten erlaubt", R.erlaubteKarten(s7, 1).length === 3);
});

/* ------------------------------------------------------------ 8. Karte spielen und Stichablauf */
teil("Stichspiel", function () {
  var k = karte;
  var h = function (liste) { return liste.map(function (x) { return k(x[0], x[1], x[2]); }); };
  var st = spielZustand([h([["eichel", 14]]), h([["eichel", 10], ["gras", 7]]), h([["eichel", 13], ["gras", 13]]), h([["eichel", 7], ["gras", 14]])], "herz", [], 1, { vorhand: 1, reizer: 1, gebot: 150 });
  pruefe("Falscher Spieler abgelehnt", R.karteSpielen(st, 2, st.haende[2][0].id).ok === false);
  pruefe("Fremde Karte abgelehnt", R.karteSpielen(st, 1, st.haende[0][0].id).ok === false);
  pruefe("Karte nicht erlaubt wird abgelehnt", (function () {
    var st2 = spielZustand([h([["eichel", 14]]), h([["eichel", 10], ["gras", 7]]), h([["eichel", 13]]), h([["eichel", 7]])], "herz", [{ sitz: 0, karte: k("eichel", 14) }], 1);
    return R.karteSpielen(st2, 1, st2.haende[1].find(function (c) { return c.farbe === "gras"; }).id).ok === false;
  })());
  var r = R.karteSpielen(st, 1, st.haende[1].find(function (c) { return c.farbe === "eichel"; }).id);
  pruefe("Erste Karte gespielt, Zug wechselt", r.ok && st.stich.length === 1 && st.zug === 2 && st.haende[1].length === 1);
  R.karteSpielen(st, 2, st.haende[2].find(function (c) { return c.farbe === "eichel"; }).id);
  R.karteSpielen(st, 3, st.haende[3].find(function (c) { return c.farbe === "eichel"; }).id);
  R.karteSpielen(st, 0, st.haende[0][0].id);
  pruefe("Stich an Eichel-Ass (Sitz 0): 11+10+4+0 = 25 Augen, Gewinner spielt aus",
    st.stich.length === 0 && st.sticheTeam[0] === 1 && st.sticheSitze[0] === 1 && st.augenTeam[0] === 25 && st.zug === 0 && st.stichNr === 2 && st.letzterStich.gewinner === 0 && st.letzterStich.punkte === 25,
    { stiche: st.sticheTeam, augen: st.augenTeam, zug: st.zug, letzter: st.letzterStich });
  /* Letzter Stich zählt 10 extra: 11 Stiche mit je einer Karte je Spieler */
  var haende = [0, 1, 2, 3].map(function (s) { return R.neuesDeck().filter(function (c) { return c.id.endsWith("-a"); }).slice(s * 11, s * 11 + 11); });
  /* Sicherstellen, dass jede Karte genau einmal vorkommt: 11 Karten je Spieler aus den 24 Gesichtern ist knapp;
     stattdessen je Spieler 11 Karten aus dem vollen Deck ohne Überschneidung. */
  var deck = R.neuesDeck();
  haende = [0, 1, 2, 3].map(function (s) { return deck.slice(s * 11, s * 11 + 11); });
  var st3 = spielZustand(haende, "herz", [], 1, { vorhand: 1, reizer: 0, gebot: 150 });
  st3.gedrueckt = deck.slice(44, 48).map(function (c) { return R.kopiereKarte(c); });
  var schutz = 0;
  while (st3.phase === "spiel" && schutz++ < 100) {
    var sitz = st3.zug;
    var erl = R.erlaubteKarten(st3, sitz);
    var rr = R.karteSpielen(st3, sitz, erl[0]);
    if (!rr.ok) { pruefe("Spielzug im Langtest", false, rr); break; }
  }
  pruefe("11 Stiche gespielt: Runde endet in Phase hand", st3.phase === "hand" || st3.phase === "ende");
  pruefe("Alle 240 Augen + 10 letzter Stich = 250 verteilt (Stiche + Gedrücktes)", st3.augenTeam[0] + st3.augenTeam[1] + (st3.ergebnis ? st3.ergebnis.gedruecktPunkte : 0) === 250, { augen: st3.augenTeam, gedrueckt: st3.ergebnis && st3.ergebnis.gedruecktPunkte });
  pruefe("Stiche gesamt 11 und 22 gespielte Hände (11 je Spieler)", st3.sticheTeam[0] + st3.sticheTeam[1] === 11 && [0, 1, 2, 3].every(function (s) { return st3.haende[s].length === 0; }), st3.sticheTeam);
  pruefe("Ergebnis liegt vor, Zug -1", st3.ergebnis !== null && st3.zug === -1 && R.sicht(st3, 0).ergebnis !== null);
  pruefe("Karte spielen nach Rundenende abgelehnt", R.karteSpielen(st3, 0, "eichel-14-a").ok === false);
});

/* ------------------------------------------------------------ 9. Abrechnung */
teil("Abrechnung", function () {
  function mockEnde(opts) {
    var st = spielZustand([[karte("eichel", 7)], [karte("gras", 7)], [karte("herz", 7)], [karte("schellen", 7)]], "herz", [], 0, opts);
    st.phase = "spiel";
    st.stichNr = 12;
    st.stich = [{ sitz: 0, karte: karte("eichel", 14) }, { sitz: 1, karte: karte("gras", 7) }, { sitz: 2, karte: karte("herz", 7) }, { sitz: 3, karte: karte("schellen", 7) }];
    st.haende = [[karte("eichel", 14)], [karte("gras", 7)], [karte("herz", 7)], [karte("schellen", 7)]];
    st.zug = 0;
    st.gedrueckt = opts.gedrueckt || [karte("eichel", 10)];
    st.meldungen = [0, 1, 2, 3].map(function (s) {
      var p = opts.meldPunkte[s];
      return { sitz: s, name: st.spieler[s].name, punkte: p, teile: p ? ["Test (" + p + ")"] : [], details: p ? [{ art: "Test", name: "Test", punkte: p, ids: [] }] : [] };
    });
    st.augenTeam = opts.augen || [0, 0];
    st.sticheTeam = [0, 0];
    st.sticheSitze = opts.sticheSitze || [0, 0, 0, 0];
    st.stichNr = 12;
    /* letzter Stich direkt beenden (11. Stich) */
    st.stichNr = 11;
    st.stich = [{ sitz: 0, karte: karte("herz", 7) }, { sitz: 1, karte: karte("eichel", 7) }, { sitz: 2, karte: karte("gras", 7) }, { sitz: 3, karte: karte("schellen", 7) }];
    st.haende = [[karte("herz", 7)], [karte("eichel", 7)], [karte("gras", 7)], [karte("schellen", 7)]];
    st.zug = 0;
    var r = R.karteSpielen(st, 0, "herz-7-a");
    return { st: st, r: r };
  }
  /* Team 0 reizt 200, hat 120 Augen (ohne letzter Stich) + Meldungen 50+30(zählt nicht) = 170 < 200 → −400.
     Team 1 hat 90 Augen + 40 + 70 = 200. Der letzte Stich (Herz-7 gewinnt, 0 Augen +10) geht an Team 0. */
  var a = mockEnde({ reizer: 0, gebot: 200, augen: [120, 90], meldPunkte: [50, 40, 30, 70], sticheSitze: [2, 1, 0, 3], stand: [0, 0] });
  var e = a.st.ergebnis;
  pruefe("Letzter Stich: +10 für Gewinner (Team 0)", e.letzterStich.punkte === 10 && e.augenTeam[0] === 130 && e.augenTeam[1] === 90, e.augenTeam);
  pruefe("Meldung zählt nur mit eigenem Stich (Sitz 2 ohne Stich = 0)", e.meldungenSpieler[0].zaehlt === true && e.meldungenSpieler[2].zaehlt === false && e.meldungenSpieler[2].gutschrift === 0);
  pruefe("Team 0: 130 + 50 + 10 (Gedrücktes) = 190 < Gebot 200 → Gebot verfehlt", e.punkteTeam[0] === 190 && e.punkteTeam[1] === 200 && e.gemacht === false, e.punkteTeam);
  pruefe("Verfehlt: −2×Gebot = −400 für Reizer-Team, Gegner +200", a.st.stand[0] === -400 && a.st.stand[1] === 200, a.st.stand);
  pruefe("Verfehlt: Abzug ausgewiesen, kein Sieger, Phase hand", e.abzug === -400 && e.beendet === false && e.siegerTeam === null && a.st.phase === "hand");

  var b = mockEnde({ reizer: 0, gebot: 150, augen: [120, 90], meldPunkte: [50, 40, 30, 70], sticheSitze: [2, 1, 0, 3], stand: [100, 50] });
  var eb = b.st.ergebnis;
  pruefe("Gebot erreicht: Team 0 190 ≥ 150 → +190, Team 1 +200",
    eb.gemacht === true && eb.punkteTeam[0] === 190 && eb.punkteTeam[1] === 200 && b.st.stand[0] === 290 && b.st.stand[1] === 250, b.st.stand);
  pruefe("Team-Wertung: Augen und Meldungen getrennt ausgewiesen", eb.augenTeam[0] === 130 && eb.meldungenTeam[0] === 50 && eb.meldungenTeam[1] === 110);

  /* Ziel 1000: Team 1 (Nicht-Reizer) erreicht 1000 → Partie beendet, Sieger Team 1 */
  var c = mockEnde({ reizer: 0, gebot: 150, augen: [120, 90], meldPunkte: [50, 40, 30, 70], sticheSitze: [2, 1, 0, 3], stand: [700, 800] });
  var ec = c.st.ergebnis;
  pruefe("Ziel 1000 durch Gegen-Team: beendet, Sieger Ost-West",
    ec.beendet === true && ec.siegerTeam === 1 && c.st.phase === "ende" && c.st.stand[1] === 1000 && c.st.stand[0] === 890 && ec.standNachher[1] === 1000, { stand: c.st.stand, sieger: ec.siegerTeam, phase: c.st.phase });

  /* Ziel 1000: beide erreichen gleichzeitig → Reizer-Team gewinnt */
  var d = mockEnde({ reizer: 0, gebot: 150, augen: [120, 90], meldPunkte: [50, 40, 30, 70], sticheSitze: [2, 1, 0, 3], stand: [830, 800] });
  var ed = d.st.ergebnis;
  pruefe("Beide erreichen Ziel: Reizer-Team gewinnt", ed.beendet === true && ed.siegerTeam === 0 && d.st.stand[0] === 1020 && d.st.stand[1] === 1000, d.st.stand);

  /* Ziel 500 mit Team 1 als Reizer: Tests der anderen Team-Richtung */
  var f = mockEnde({ reizer: 1, gebot: 300, augen: [50, 50], meldPunkte: [0, 200, 0, 100], sticheSitze: [1, 1, 1, 2], stand: [300, 400], ziel: 500 });
  var ef = f.st.ergebnis;
  pruefe("Reizer-Team 1: 60 + 300 = 360 ≥ 300 → +360, Team 0 +60; Ziel 500 erreicht",
    ef.reizerTeam === 1 && ef.gemacht === true && ef.punkteTeam[1] === 360 && ef.punkteTeam[0] === 60 && f.st.stand[1] === 760 && f.st.stand[0] === 360 && ef.beendet === true && ef.siegerTeam === 1,
    { punkte: ef.punkteTeam, stand: f.st.stand, sieger: ef.siegerTeam });

  var g = spielZustand([[karte("eichel", 7)], [karte("gras", 7)], [karte("herz", 7)], [karte("schellen", 7)]], "herz", [], 0, { ziel: 500 });
  g.phase = "hand"; g.stand = [510, 0]; g.ergebnis = { beendet: true };
  pruefe("naechsteRunde in Phase hand: neue Runde, Geber wechselt, Ziel bleibt",
    (function () { var geber = g.geber; var r = R.naechsteRunde(g); return r.ok && g.phase === "reizen" && g.geber === (geber + 1) % 4 && g.ziel === 500 && g.stand[0] === 510; })());
  pruefe("naechsteRunde in Phase reizen abgelehnt", R.naechsteRunde(g).ok === false);
  /* Sicht am Ende zeigt gedrückte Karten öffentlich und Ergebnis */
  var sEnde = R.sicht(a.st, 1);
  pruefe("Sicht am Rundenende: Ergebnis mit gedrückten Karten, Hand verborgen", sEnde.ergebnis !== null && Array.isArray(sEnde.ergebnis.gedrueckt) && sEnde.ergebnis.gedrueckt.length === 1 && sEnde.ergebnis.gedrueckt[0].wert === 10 && sEnde.phase === "hand");
});

/* ------------------------------------------------------------ 10. Bot-Partien */
teil("Bot-Partien", function () {
  var stufen = ["leicht", "mittel", "schwer"];
  var fehler = [];
  for (var i = 0; i < 30; i++) {
    var stufe = stufen[i % 3];
    var ziel = i % 5 === 0 ? 1000 : 500;
    var st = R.neuesSpiel({ bots: true, seed: 1000 + i * 37, stufe: stufe, ziel: ziel });
    var zuege = 0, sicherung = 0;
    var rundenInPartie = 0;
    while (st.phase !== "ende" && sicherung++ < 40000) {
      var s = R.sicht(st, st.phase === "reizen" ? st.reiz.amZug : (st.phase === "druecken" || st.phase === "trumpf" ? st.reizer : (st.phase === "spiel" ? st.zug : 0)));
      if (!s) { fehler.push("keine Sicht"); break; }
      if (s.phase === "hand") {
        rundenInPartie++;
        statsGlobal.runden++;
        var e = s.ergebnis;
        if (e.gemacht) statsGlobal.gemacht++; else statsGlobal.verfehlt++;
        if (s.meldungen && s.meldungen.some(function (m) { return m.punkte > 0 && m.zaehlt; })) statsGlobal.meldungen++;
        s.meldungen.forEach(function (m) {
          (m.teile || []).forEach(function (t) {
            if (/Doppelter Binokel/.test(t)) statsGlobal.doppelteBinokel++;
            else if (/^Binokel \(/.test(t)) statsGlobal.binokel++;
            if (/Doppelte Familie/.test(t)) statsGlobal.doppelteFamilien++;
            if (/Acht Gleiche/.test(t)) statsGlobal.achtGleiche++;
          });
        });
        var w = R.naechsteRunde(st);
        if (!w.ok) { fehler.push("naechsteRunde: " + w.fehler); break; }
        continue;
      }
      var sitzAktiv;
      if (s.phase === "reizen") sitzAktiv = s.reiz.amZug;
      else if (s.phase === "druecken" || s.phase === "trumpf") sitzAktiv = s.reizer;
      else sitzAktiv = s.zug;
      var ss = R.sicht(st, sitzAktiv);
      var a = B.aktion(ss);
      if (!a) { fehler.push("keine Bot-Aktion in " + s.phase + " für Sitz " + sitzAktiv); break; }
      var r;
      if (a.art === "bieten") { r = R.bieten(st, sitzAktiv); statsGlobal.gebote++; }
      else if (a.art === "passen") r = R.passen(st, sitzAktiv);
      else if (a.art === "druecken") r = R.druecken(st, sitzAktiv, a.karten);
      else if (a.art === "trumpf") r = R.trumpfSagen(st, sitzAktiv, a.farbe);
      else if (a.art === "karte") { r = R.karteSpielen(st, sitzAktiv, a.karte); statsGlobal.stiche++; }
      else { fehler.push("unbekannte Bot-Aktion " + a.art); break; }
      if (r && r.eingepasst) statsGlobal.eingepasst++;
      if (!r || !r.ok) { fehler.push("Aktion " + a.art + " in " + s.phase + " abgelehnt: " + (r && r.fehler)); break; }
      zuege++;
    }
    if (st.phase !== "ende") fehler.push("Partie " + i + " nicht beendet (Phase " + st.phase + ", Runde " + st.runde + ")");
    else {
      statsGlobal.partien++;
      if (!(st.stand[0] >= ziel || st.stand[1] >= ziel)) fehler.push("Partie " + i + ": Ziel nicht erreicht (" + st.stand.join(":") + ")");
      if (st.ergebnis && st.ergebnis.siegerTeam !== (st.stand[0] >= ziel ? 0 : 1) && !(st.stand[0] >= ziel && st.ergebnis.siegerTeam === 0)) {
        if (!(st.ergebnis.beendet && st.ergebnis.siegerTeam === st.ergebnis.reizerTeam)) fehler.push("Partie " + i + ": falscher Sieger");
      }
    }
    void zuege;
  }
  pruefe("30 Bot-Partien (alle 3 Stufen, Ziel 500/1000) ohne Fehler beendet", statsGlobal.partien === 30 && fehler.length === 0, { partien: statsGlobal.partien, fehler: fehler.slice(0, 5) });
  pruefe("Bot-Statistik plausibel: Runden, Gebote, Entscheidungen",
    statsGlobal.runden >= 30 && statsGlobal.gebote > 0 && statsGlobal.gemacht > 0 && statsGlobal.verfehlt >= 0 && statsGlobal.stiche > 0,
    { runden: statsGlobal.runden, gebote: statsGlobal.gebote, eingepasst: statsGlobal.eingepasst, gemacht: statsGlobal.gemacht, verfehlt: statsGlobal.verfehlt, meldungen: statsGlobal.meldungen, binokel: statsGlobal.binokel, doppelterBinokel: statsGlobal.doppelteBinokel, doppelteFamilien: statsGlobal.doppelteFamilien, achtGleiche: statsGlobal.achtGleiche, stiche: statsGlobal.stiche });
  /* Jede Stufe schafft es für sich: 3 kurze Partien je Stufe */
  ["leicht", "mittel", "schwer"].forEach(function (stufe) {
    var st = R.neuesSpiel({ bots: true, seed: 7000 + stufe.length, stufe: stufe, ziel: 500 });
    var gueltig = true, schutz = 0;
    while (st.phase !== "ende" && schutz++ < 30000) {
      if (st.phase === "hand") { if (!R.naechsteRunde(st).ok) { gueltig = false; break; } continue; }
      var sitz = st.phase === "reizen" ? st.reiz.amZug : ((st.phase === "druecken" || st.phase === "trumpf") ? st.reizer : st.zug);
      var a = B.aktion(R.sicht(st, sitz));
      var r = a.art === "bieten" ? R.bieten(st, sitz) : a.art === "passen" ? R.passen(st, sitz) : a.art === "druecken" ? R.druecken(st, sitz, a.karten) : a.art === "trumpf" ? R.trumpfSagen(st, sitz, a.farbe) : R.karteSpielen(st, sitz, a.karte);
      if (!r.ok) { gueltig = false; break; }
    }
    pruefe("Bot-Stufe " + stufe + " spielt eine Partie bis zum Ende", gueltig && st.phase === "ende" && (st.stand[0] >= 500 || st.stand[1] >= 500), { stand: st.stand, runde: st.runde });
  });
  /* Bot-Aktion null, wenn nicht am Zug; Drückwahl genau 4 Handkarten */
  var sx = R.sicht(R.neuesSpiel({ bots: true, seed: 1 }), 0);
  pruefe("Bot ohne Zug liefert null", B.aktion(sx) === null || sx.zug === 0);
  var stq = R.neuesSpiel({ bots: true, seed: 5 });
  reizeBisSpielmacher(stq, [0]);
  var sd = R.sicht(stq, stq.reizer);
  var dw = B.drueckenWaehlen(sd, "schwer");
  pruefe("Drückwahl: genau 4 verschiedene Karten aus der eigenen Hand", dw.length === 4 && new Set(dw).size === 4 && dw.every(function (id) { return sd.hand.some(function (k) { return k.id === id; }); }), dw);
  var sb = R.sicht(stq, stq.reizer);
  var aDr = B.aktion(sb);
  pruefe("Bot wählt in Phase Drücken eine Drückaktion", aDr && aDr.art === "druecken" && aDr.karten.length === 4, aDr && aDr.art);
});

/* Feste Prüfungen, die immer gelten */
teil("API", function () {
  var st = R.neuesSpiel({ bots: true, seed: 3 });
  var s = R.sicht(st, 0);
  ["runde", "phase", "ziel", "geber", "vorhand", "sitz", "team", "partner", "zug", "reiz", "trumpf", "trumpfName", "spieler", "hand", "dabb", "erlaubt", "stich", "stichNr", "sticheTeam", "meldungen", "stand", "ergebnis", "log"].forEach(function (feld) {
    pruefe("Sicht enthält Feld " + feld, Object.prototype.hasOwnProperty.call(s, feld));
  });
  var sv = R.sicht(st, st.vorhand);
  pruefe("Sicht vor dem Reizen: Dabb verborgen, nur Vorhand darf reizen", s.dabb.length === 0 && s.dabbAnzahl === 4 && s.darfReizen === false && sv.darfReizen === true);
  pruefe("Sicht: Sitz 0 Team 0, Partner 2", s.team === 0 && s.partner === 2 && s.sitz === 0);
  var sb = R.sicht(st, 2);
  pruefe("Sicht für Partner Nord: Sitz 2, Team 0, Partner 0", sb.sitz === 2 && sb.team === 0 && sb.partner === 0 && sb.hand.length === 11);
  pruefe("Sicht enthält keine fremden Handkarten", sb.spieler.every(function (p) { return p.hand === undefined; }));
  pruefe("Regelmodul exportiert Pflichtfunktionen",
    typeof R.neuesSpiel === "function" && typeof R.neueGeben === "function" && typeof R.sicht === "function" && typeof R.meldungenFuerHand === "function" && typeof R.erlaubteKarten === "function" && typeof R.karteSpielen === "function" && typeof R.beendeHand === "function" && typeof R.teamVon === "function" && typeof R.bieten === "function" && typeof R.passen === "function" && typeof R.druecken === "function" && typeof R.trumpfSagen === "function" && typeof R.naechsteRunde === "function");
  pruefe("Bot exportiert Pflichtfunktionen", typeof B.aktion === "function" && typeof B.trumpfWaehlen === "function" && typeof B.drueckenWaehlen === "function" && typeof B.karteWaehlen === "function");
  pruefe("Team-Funktionen", R.teamVon(0) === 0 && R.teamVon(1) === 1 && R.teamVon(2) === 0 && R.teamVon(3) === 1 && R.partnerVon(0) === 2 && R.partnerVon(3) === 1);
});

console.log((fail === 0 ? "GRÜN" : "ROT") + ": " + ok + " Prüfungen bestanden, " + fail + " fehlgeschlagen.");
if (statsGlobal.partien) {
  console.log("Bot-Partien: " + statsGlobal.partien + " Partien, " + statsGlobal.runden + " Runden, " +
    statsGlobal.gebote + " Gebote, " + statsGlobal.eingepasst + " eingepasst, " +
    statsGlobal.gemacht + " Gebote erreicht, " + statsGlobal.verfehlt + " verfehlt, " +
    statsGlobal.binokel + " Binokel, " + statsGlobal.doppelteBinokel + " doppelte Binokel, " +
    statsGlobal.doppelteFamilien + " doppelte Familien, " + statsGlobal.stiche + " Kartenzüge.");
}
if (fail) {
  console.log("Fehler:");
  fehlerListe.slice(0, 20).forEach(function (f) { console.log(" - " + f); });
  process.exit(1);
}
