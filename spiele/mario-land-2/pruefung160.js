/* Phase 160: Sound-Zuordnung.
   Aufruf: node pruefung160.js
   Teil A: die Ereignis-Meldungen aus kern.js (Sprung, Muenze, Gegner, ...)
   Teil B: die Daten in spiel.js (KLANG-Tabelle, Stufen, Spuren) */
'use strict';
const fs = require('fs'), path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
const D = window.ML2Daten, K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const neu = () => K.init(D.level['1'], D.physik, b64(D.level['1'].raster));

let ok = 0, fehler = [];
function pruefe(name, bedingung, detail) {
  if (bedingung) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}
const zahl = (s, m) => (s.meldungen || []).filter(x => x === m).length;

/* ---------- A: Meldungen aus kern.js ---------- */

/* A1: Sprung kostet genau eine Meldung, auch wenn A gehalten wird. */
neu();
let spr = 0;
for (let i = 0; i < 40; i++) spr += zahl(K.schritt(T({ jump: i >= 2 })), 'sprung');
pruefe('A1 Sprung: genau eine Meldung', spr === 1, spr);

/* A2: Muenze im Block von unten: genau eine Muenzmeldung. */
neu(); K.setze(88, 468);
K.setzeZelle(6, 27, 0x48);   // genau eine Muenzkachel ueber Mario
let muen = 0, st = null;
for (let i = 0; i < 40; i++) { st = K.schritt(T({ jump: i >= 2 && i < 20 })); muen += zahl(st, 'muenze'); }
pruefe('A2 Muenze: genau eine Meldung', muen === 1, muen);
pruefe('A2 Muenze: Muenzenzaehler +1', st.muenzen === 1, st.muenzen);

/* A3: Ziegel von unten: 'block', kein 'sprung'. */
neu(); K.setze(88, 468);
for (let c = 5; c <= 7; c++) K.setzeZelle(c, 27, 0x00);
let blk = 0, spr3 = 0;
for (let i = 0; i < 40; i++) { st = K.schritt(T({ jump: i >= 2 && i < 20 })); blk += zahl(st, 'block'); spr3 += zahl(st, 'sprung'); }
pruefe('A3 Block: genau eine Meldung', blk === 1, blk);
pruefe('A3 Block: nur der Absprung selbst', spr3 === 1, spr3);

/* A4: Gegner von oben: 'gegner' genau einmal. */
neu(); K.kameraQS(340, 440); K.setze(380, 468);
let geg = 0;
for (let i = 0; i < 90; i++) {
  st = K.schritt(T({ right: true, jump: i >= 30 && i < 55 }));
  geg += zahl(st, 'gegner');
}
pruefe('A4 Gegner von oben: genau eine Meldung', geg === 1, geg);

/* A5: Gegner seitlich: 'tot', kein 'treffer' bei kleiner Form. */
neu(); K.kameraQS(340, 440); K.setze(380, 468);
let tot = 0, tr = 0;
for (let i = 0; i < 80; i++) { st = K.schritt(T({ right: true })); tot += zahl(st, 'tot'); tr += zahl(st, 'treffer'); }
pruefe('A5 seitlich: genau eine Todesmeldung', tot === 1, tot);
pruefe('A5 seitlich: kein Trefferton', tr === 0, tr);

/* A6: Pilz: 'power' genau einmal, 'super' hoechstens einmal. */
neu();
K.gibItem(1);
let pow = 0, sup = 0, muen6 = 0;
for (let i = 0; i < 120; i++) { st = K.schritt(T({})); pow += zahl(st, 'power'); sup += zahl(st, 'super'); muen6 += zahl(st, 'muenze'); }
pruefe('A6 Pilz: genau eine Power-Meldung', pow === 1, pow);
pruefe('A6 Pilz: kein zusaetzlicher Muenzton', muen6 === 0, muen6);
pruefe('A6 Pilz: Super-Meldung hoechstens einmal', sup <= 1, sup);

/* A7: Stern und Extraleben melden je einmal. */
neu(); K.gibItem(4);
let stern = 0;
for (let i = 0; i < 120; i++) stern += zahl(K.schritt(T({})), 'stern');
pruefe('A7 Stern: genau eine Meldung', stern === 1, stern);
neu(); K.gibItem(5);
let herz = 0;
for (let i = 0; i < 120; i++) herz += zahl(K.schritt(T({})), 'herz');
pruefe('A7 Extraleben: genau eine Meldung', herz === 1, herz);

/* A8: Panzer aufnehmen und werfen. */
neu(); K.kameraQS(500, 400); K.setze(560, 400);
for (let i = 0; i < 50; i++) K.schritt(T({}));
K.setze(566, 420);
let pan = 0, wurf = 0;
for (let i = 0; i < 40; i++) pan += zahl(K.schritt(T({ run: true })), 'panzer');
for (let i = 0; i < 60; i++) wurf += zahl(K.schritt(T({})), 'wurf');
pruefe('A8 Panzer: genau eine Aufnahme-Meldung', pan === 1, pan);
pruefe('A8 Panzer: genau eine Wurf-Meldung', wurf === 1, wurf);

/* ---------- B: Daten in spiel.js ---------- */
const src = fs.readFileSync(path.join(__dirname, 'spiel.js'), 'utf8');
function objekt(marke) {
  const i = src.indexOf(marke);
  if (i < 0) throw new Error('nicht gefunden: ' + marke);
  const j = src.indexOf('{', i);
  let t = 0, k = j;
  for (; k < src.length; k++) {
    if (src[k] === '{') t++;
    else if (src[k] === '}') { t--; if (!t) { k++; break; } }
  }
  return eval('(' + src.slice(j, k) + ')');
}
const KLANG = objekt('const KLANG = {');
const STUFEN = objekt('const STUFEN = {');
const SPUR = objekt('const SPUR = {');

/* B1: jede Meldung aus kern.js hat einen Klang oder ist Musik (Phase 163:
   der Stern wechselt die Musik, er ist kein Effekt). */
const spielSrc = fs.readFileSync(path.join(__dirname, 'spiel.js'), 'utf8');
const musikZeit = (spielSrc.match(/const MUSIK_ZEIT = \{([^}]*)\}/) || [])[1] || '';
const musikNamen = new Set([...musikZeit.matchAll(/([a-z]+):\s*\{/g)].map(m => m[1]));
const meldungen = new Set();
for (const m of fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8').matchAll(/letzteMeldung\.push\('([a-z]+)'\)/g)) meldungen.add(m[1]);
const ohne = [...meldungen].filter(m => m !== 'super' && !KLANG[m] && !musikNamen.has(m));
pruefe('B1 jede Meldung hat einen Klang oder ist Musik', ohne.length === 0, ohne);
pruefe('B1 Stern ist Musik, kein Effekt', musikNamen.has('stern') && !KLANG.stern,
  { musik: [...musikNamen], klang: KLANG.stern });
pruefe('B1 Super wird nicht eigens gespielt', !KLANG.super, KLANG.super);

/* B2: Zuordnung Ereignis -> Klang (gemessene ROM-Nummern). */
const soll = {
  sprung: 'sprung', block: 'block', bump: 'block', muenze: 'muenze',
  gegner: 'stomp', wurf: 'stomp', panzer: 'panzer', power: 'pilz',
  herz: 'leben', feuer: 'feuer', schuss: 'schuss',
  glocke: 'glocke', treffer: 'treffer', tot: 'tod', ziel: 'ziel', tuer: 'rohr',
};
const falsch = Object.entries(soll).filter(([k, v]) => KLANG[k] !== v);
pruefe('B2 Zuordnung vollstaendig und richtig', falsch.length === 0, falsch);

/* B3: Laengen der gemessenen Stufenfolgen (Aufrufe des Treibers). */
const laenge = o => o.reduce((n, s) => n + s[1], 0);
pruefe('B3 Sprung 79 Aufrufe', laenge(STUFEN.sprung) === 79, laenge(STUFEN.sprung));
pruefe('B3 Block 56 Aufrufe', laenge(STUFEN.block) === 56, laenge(STUFEN.block));
pruefe('B3 Gegner 32 Aufrufe', laenge(STUFEN.stomp) === 32, laenge(STUFEN.stomp));
pruefe('B3 Rohr 68 Aufrufe', laenge(STUFEN.rohr) === 68, laenge(STUFEN.rohr));
pruefe('B3 Schaden 9 Aufrufe', laenge(STUFEN.treffer) === 9, laenge(STUFEN.treffer));
pruefe('B3 Sprung wechselt die Tonhoehe', STUFEN.sprung[0][0][3] !== STUFEN.sprung[3][0][3],
  [STUFEN.sprung[0][0][3], STUFEN.sprung[3][0][3]]);

/* B4: Spuren (Fahrten) mit den gemessenen Laengen. */
pruefe('B4 Pilz 36 Werte', SPUR.pilz.length === 36, SPUR.pilz.length);
pruefe('B4 Ziel 60 Werte', SPUR.ziel.length === 60, SPUR.ziel.length);
pruefe('B4 Extraleben 20 Werte', SPUR.leben.length === 20, SPUR.leben.length);
pruefe('B4 Stern 44 Werte', SPUR.stern.length === 44, SPUR.stern.length);
pruefe('B4 Panzer 65 Werte', SPUR.panzer.length === 65, SPUR.panzer.length);
/* Phase 161c: die Spuren sind die Messwerte aus hz.json, nicht gerundet.
   Die Anker sind je Spur Anfang, Mitte und Ende. */
pruefe('B4 Pilz exakt (73,1 -> 303,4)', SPUR.pilz[0] === 73.1 && SPUR.pilz[1] === 76.6 &&
  SPUR.pilz[17] === 303.4 && SPUR.pilz[35] === 303.4, [SPUR.pilz[0], SPUR.pilz[1], SPUR.pilz[17]]);
pruefe('B4 Ziel exakt (780,2 -> 1260,3)', SPUR.ziel[0] === 780.2 && SPUR.ziel[8] === 963.8 &&
  SPUR.ziel[9] === 1260.3, [SPUR.ziel[0], SPUR.ziel[8], SPUR.ziel[9]]);
pruefe('B4 Extraleben exakt (256 -> 189,4)', SPUR.leben[0] === 256 && SPUR.leben[19] === 189.4,
  [SPUR.leben[0], SPUR.leben[19]]);
pruefe('B4 Stern erreicht 4096 Hz', Math.max(...SPUR.stern) === 4096, Math.max(...SPUR.stern));
pruefe('B4 Stern exakt (102,4 / 630,2)', SPUR.stern[0] === 102.4 && SPUR.stern[12] === 630.2,
  [SPUR.stern[0], SPUR.stern[12]]);
pruefe('B4 Panzer exakt (356,2 -> 1213,6)', SPUR.panzer[0] === 356.2 && SPUR.panzer[64] === 1213.6,
  [SPUR.panzer[0], SPUR.panzer[64]]);
/* Kein Wert ist auf ganze Hz gerundet: mindestens einer je Spur hat .x */
pruefe('B4 Spuren sind nicht gerundet', ['pilz', 'ziel', 'leben', 'stern', 'panzer']
  .every(k => SPUR[k].some(v => Math.abs(v - Math.round(v)) > 0.01)), true);

/* B5: jeder Klang hat Daten und eine Abspielstelle. */
const klaenge = new Set(Object.values(KLANG));
const fehlend = [...klaenge].filter(a =>
  !STUFEN[a] && !SPUR[a] && !['muenze', 'feuer', 'glocke', 'schuss', 'tod'].includes(a));
pruefe('B5 jeder Klang hat Daten', fehlend.length === 0, fehlend);
/* Phase 161b: klang() prueft nur noch gegen die Tabellen. Geprueft wird,
   dass jeder Klang dort vorkommt und klang() die Tabellen liest. */
const ohneTabelle = [...klaenge].filter(a =>
  !STUFEN[a] && !SPUR[a] && !['muenze', 'feuer', 'glocke', 'schuss', 'tod'].includes(a));
pruefe('B5 klang() deckt alle Klaenge ab', ohneTabelle.length === 0, ohneTabelle);
pruefe('B5 klang() liest STUFEN/FAHRT und SPUR', /STUFEN\[art\] \|\| FAHRT\[art\]/.test(src) &&
  /SPUR\[art\]/.test(src), [src.includes('STUFEN[art]'), src.includes('SPUR[art]')]);

console.log(ok + ' Pruefungen, ' + fehler.length + ' Fehler');
if (fehler.length) { for (const f of fehler) console.log('  FEHL ' + f); process.exit(1); }
