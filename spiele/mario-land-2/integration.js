/* Integrationstest fuer den echten Spieleinstieg (Phase 126).
   Aufruf: node integration.js
   Laedt dieselben Dateien wie die Seite (daten.js, kern.js, anim.js) und
   spielt den Ablauf Level 1: Start, Laufen, Springen, Blockstoss,
   Gegnerkontakt, Levelausgang. Kein Ersatz fuer den Browser-Test. */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'anim.js'), 'utf8'));
const D = window.ML2Daten;
const K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const lade = n => K.init(D.level[String(n)], D.physik, b64(D.level[String(n)].raster));

let ok = 0;
const fehler = [];
function pruefe(name, bedingung, detail) {
  if (bedingung) { ok++; console.log('ok   ' + name); return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
  console.log('FEHL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
}
function weiter(n, tasten) { for (let i = 0; i < n; i++) K.schritt(tasten || T()); }

/* 1. Start */
lade(1);
weiter(1);                     // erster Bildtakt setzt den Bodenkontakt
let s = K.state();
pruefe('Level 1 startet an der Levelposition', s.x === 34 && s.y === 468, [s.x, s.y]);
pruefe('Mario steht auf dem Boden', s.boden === true, s.boden);
pruefe('Kamera steht am Levelanfang', s.cam.x === 80 && s.cam.y === 448, s.cam);
pruefe('drei Leben und 400 Zeit', s.leben === 3 && s.zeit === 400, [s.leben, s.zeit]);

/* 2. Laufen */
weiter(60, T({ right: true }));
s = K.state();
pruefe('Rechts laufen bewegt Mario', s.x > 90, s.x);
pruefe('Laufen kostet kein Leben', s.leben === 3, s.leben);
pruefe('Kamera folgt Mario', s.cam.x > 80, s.cam.x);

/* 3. Springen */
const y0 = s.y;
weiter(20, T({ jump: true }));
const yHoch = K.state().y;
weiter(80);
s = K.state();
pruefe('Sprung hebt Mario mindestens 30 px', y0 - yHoch >= 30, [y0, yHoch]);
pruefe('Mario landet wieder auf dem Boden', s.boden === true && Math.abs(s.y - y0) <= 1, [s.y, s.boden]);

/* 4. Blockstoss: 0x01 bei Spalte 22, Reihe 28 */
lade(1);
K.setze(344, 468);
weiter(10);
pruefe('Block vor dem Stoss ist 0x01', K.blockId(22 * 16 + 8, 28 * 16 + 16) === 0x01);
const muenz0 = K.state().muenzen;
weiter(20, T({ jump: true }));
weiter(20);
s = K.state();
pruefe('Blockstoss gibt eine Muenze', s.muenzen === muenz0 + 1, [muenz0, s.muenzen]);
pruefe('Block wird zu 0x07', K.blockId(22 * 16 + 8, 28 * 16 + 16) === 0x07, K.blockId(22 * 16 + 8, 28 * 16 + 16));

/* 5. Gegnerkontakt: Art 9 bei x 472, von links anlaufen */
lade(1);
K.setze(400, 468);
let kontakt = null;
for (let i = 0; i < 120; i++) {
  K.schritt(T({ right: true }));
  const z = K.state();
  if (z.kontakt > 0 || z.tot > 0) { kontakt = z; break; }
}
pruefe('Gegnerkontakt startet die Todesfolge', !!kontakt && kontakt.tot > 0, kontakt && kontakt.tot);
pruefe('Gegnerkontakt kostet ein Leben', !!kontakt && kontakt.leben === 2, kontakt && kontakt.leben);
weiter(200);
s = K.state();
pruefe('Nach dem Tod beginnt Level 1 neu', s.x === 34 && s.y === 468 && s.tot === 0, [s.x, s.y, s.tot]);

/* 6. Levelausgang: Zielblock 0x4A bei Spalte 254, Reihe 30 */
lade(1);
K.setze(4000, 400);
let sieg = null;
for (let i = 0; i < 200; i++) {
  K.schritt(T({ right: true }));
  const z = K.state();
  if (z.sieg) { sieg = z; break; }
}
pruefe('Levelausgang wird ausgeloest', !!sieg && sieg.sieg === 'normal', sieg && sieg.sieg);
pruefe('Ausgang liegt am Levelende', !!sieg && sieg.x > 4000, sieg && sieg.x);

/* 7. Alle 32 Level laden und 60 Bilder rechnen (kein Absturz) */
let kaputt = [];
for (let n = 1; n <= 32; n++) {
  try {
    lade(n);
    weiter(60, T({ right: true }));
    const z = K.state();
    if (!z || typeof z.x !== 'number' || !isFinite(z.x)) kaputt.push(n);
  } catch (e) {
    kaputt.push(n + ': ' + e.message);
  }
}
pruefe('alle 32 Level laufen 60 Bilder ohne Fehler', kaputt.length === 0, kaputt);

console.log('');
if (fehler.length) {
  console.log(fehler.length + ' Fehler, ' + ok + ' bestanden.');
  process.exit(1);
}
console.log('Alle ' + ok + ' Integrationstests bestanden.');
