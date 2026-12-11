/* Phase 156: kurze Pruefung der drei Korrekturen.
   Aufruf: node pruefung156.js   (Exitcode 0 = alles bestanden) */
'use strict';
const fs = require('fs');
const path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
const D = window.ML2Daten, K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const raus = n => K.init(D.level[String(n)], D.physik, b64(D.level[String(n)].raster));
let ok = 0, fehl = 0;
function pruefe(name, bed, detail) {
  if (bed) { ok++; console.log('ok   ' + name); return; }
  fehl++; console.log('FEHL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
}

/* 1. Gegner 3: Die Box von Art 9 ist die gemalte Figur (y−16…y). */
raus(1);
K.setze(1000, 468);
let st = K.schritt(T());
let g9 = st.objekte.find(o => o.kind === 9 && o.x0 === 1080);
pruefe('Art 9 (Gegner 3) ist aktiv', !!g9 && g9.aktiv, g9 && g9.aktiv);
pruefe('Art 9 Box = Figur (y−16…y)', !!g9 && g9.box.y === -16 && g9.box.h === 16, g9 && g9.box);
for (let i = 0; i < 90; i++) st = K.schritt(T({ right: true }));
g9 = st.objekte.find(o => o.kind === 9 && o.x0 === 1080);
pruefe('Art 9 faellt auf den Boden (y 480)', !!g9 && g9.y === 480, g9 && g9.y);
pruefe('Art 9 Box bleibt am Koerper', !!g9 && g9.y + g9.box.y + g9.box.h === g9.y, g9 && g9.y + g9.box.y + g9.box.h);

/* 2. Panzer: stampfen, aufnehmen, tragen, werfen, rollen, Gegner treffen. */
raus(1);
/* Phase 161: Seitenkontakt mit Art 1 kostet jetzt Zustand/Leben; die
   Panzer-Kette wird darum ohne Gegnerschaden geprueft. */
K.setOptionen({ unverwundbar: true });
K.kameraQS(2860, 440);
K.setze(2902, 340);   // Phase 161: von oben auf die Box fallen (echter Stampfer)
let panzer = null;
for (let f = 0; f < 120 && !panzer; f++) {
  K.schritt(T());
  const o = K.state().objekte.find(x => x.panzer);
  if (o) panzer = o;
}
pruefe('Koopa gestampft -> Panzer liegbar', !!panzer, panzer && panzer.y);
const oi = K.state().objekte.findIndex(o => o.panzer);
st = K.state();
K.setze(st.objekte[oi].x - 10, st.objekte[oi].y - 30);
for (let f = 0; f < 10; f++) st = K.schritt(T({ run: true }));
pruefe('B nimmt den Panzer auf', st.traegt === true, st.traegt);
st = K.schritt(T({ run: true }));
const getragen = st.objekte[oi];
pruefe('Panzer wird sichtbar ueber dem Kopf getragen',
  getragen.getragen === true && getragen.aktiv === true &&
  getragen.x === st.x + 7 && getragen.y === st.y - 1,
  [getragen.getragen, getragen.aktiv, getragen.x - st.x, getragen.y - st.y]);
for (let f = 0; f < 20; f++) st = K.schritt(T({ right: true, run: true }));
pruefe('Tragen haelt 20 Bilder', st.traegt === true && st.objekte[oi].getragen === true, st.traegt);
for (let f = 0; f < 6; f++) st = K.schritt(T());
pruefe('B loslassen wirft den Panzer', st.traegt === false && st.objekte[oi].fliegt === true,
  [st.traegt, st.objekte[oi].fliegt]);
for (let f = 0; f < 40; f++) st = K.schritt(T());
const gerollt = st.objekte[oi];
pruefe('Panzer landet und rollt weiter', !!gerollt && gerollt.rollt === true && gerollt.aktiv === true,
  gerollt && [gerollt.y, gerollt.rollt, gerollt.aktiv]);
/* Rollenden Panzer mit B wieder aufnehmen. */
K.setze(gerollt.x - 10, gerollt.y - 30);
let wieder = false;
for (let f = 0; f < 30 && !wieder; f++) {
  st = K.schritt(T({ run: true }));
  wieder = st.traegt === true;
}
pruefe('B nimmt den rollenden Panzer wieder auf', wieder, st.traegt);
K.setOptionen({ unverwundbar: false });

/* 3. Kamera: Rueckwaertslaufen und Sprung ohne Ruecksetzer. */
function lauf(fn, n) {
  raus(1); K.setze(700, 468);
  const r = [];
  for (let f = 0; f < n; f++) { K.schritt(fn(f)); const s = K.state(); r.push([s.x, s.y, s.cam.x, s.cam.y]); }
  return r;
}
function pruefeKamera(name, r) {
  let max = 0, rueck = 0, alt = null;
  for (const [x, y, cx, cy] of r) {
    if (alt) {
      const dx = x - alt[0], dc = cx - alt[2];
      max = Math.max(max, Math.abs(dc), Math.abs(cy - alt[3]));
      if (dx !== 0 && dc !== 0 && Math.sign(dx) !== Math.sign(dc)) rueck++;
    }
    alt = [x, y, cx, cy];
  }
  pruefe(name + ': kein Schritt ueber 3 px', max <= 3, max);
  pruefe(name + ': kein Gegenlauf der Kamera', rueck === 0, rueck);
}
const links = lauf(f => T({ left: true }), 70);
pruefeKamera('Rueckwaertslaufen', links);
const bx = links.map(v => v[0] - (v[2] - 80));
let monoton = true;
for (let i = 1; i < bx.length; i++) if (bx[i] < bx[i - 1] || bx[i] > 96) monoton = false;
pruefe('Rueckwaertslaufen: Bild-X laeuft einmalig auf 96 (kein Vor und Zurueck)',
  monoton && bx[bx.length - 1] === 96, [bx[0], bx[20], bx[bx.length - 1]]);
pruefeKamera('Sprung links', lauf(f => T({ left: true, jump: f >= 6 && f < 30 }), 70));
pruefeKamera('Sprung rechts', lauf(f => T({ right: true, jump: f >= 6 && f < 30 }), 70));

console.log(fehl === 0 ? 'Alle ' + ok + ' Pruefungen bestanden.' : 'FEHLER (' + fehl + '), bestanden: ' + ok);
process.exit(fehl === 0 ? 0 : 1);
