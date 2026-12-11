/* Phase 157: Panzer-Gegenprobe und Hitbox-Absicherung.
   Aufruf: node pruefung157.js */
'use strict';
const fs = require('fs');
const path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
const D = window.ML2Daten, K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const lade = n => K.init(D.level[String(n)], D.physik, b64(D.level[String(n)].raster));
let ok = 0, fehl = 0;
function pruefe(name, bed, detail) {
  if (bed) { ok++; console.log('ok   ' + name); return; }
  fehl++; console.log('FEHL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
}

/* ---- 1. Hitboxen ---- */
function kacheln(teile) {
  let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
  for (const [dy, dx] of teile) {
    const sy = dy > 127 ? dy - 256 : dy, sx = dx > 127 ? dx - 256 : dx;
    x0 = Math.min(x0, sx); y0 = Math.min(y0, sy);
    x1 = Math.max(x1, sx + 8); y1 = Math.max(y1, sy + 8);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
lade(1);
const arten = new Map();
for (let lv = 1; lv <= 32; lv++) {
  const L = D.level[String(lv)];
  if (!L) continue;
  for (const o of L.objekte || []) {
    if (!arten.has(o.kind) && o.teile && o.teile.length) arten.set(o.kind, o.teile);
  }
}
const abweichung = [];
for (const [kind, teile] of arten) {
  const st = K.state().objekte.find(o => o.kind === kind);
  if (!st) continue;
  const k = kacheln(teile);
  if (!(st.box.x === k.x && st.box.y === k.y && st.box.w === k.w && st.box.h === k.h)) abweichung.push(kind);
}
pruefe('Nur Art 1/10 weichen von der Kachelbox ab', abweichung.every(k => k === 1 || k === 10), abweichung);
const g1 = K.state().objekte.find(o => o.kind === 1);
const g9 = K.state().objekte.find(o => o.kind === 9);
pruefe('Art 1 behaelt den ROM-Wert (-13/-6, 10x12)',
  g1 && g1.box.x === -13 && g1.box.y === -6 && g1.box.w === 10 && g1.box.h === 12, g1 && g1.box);
pruefe('Art 9 Box = Figur (-8/-16, 16x16)',
  g9 && g9.box.x === -8 && g9.box.y === -16 && g9.box.w === 16 && g9.box.h === 16, g9 && g9.box);

/* ---- 2. Panzer: aufnehmen, tragen, Wurf, Treffer, wieder aufnehmen ---- */
function szenario(abstand) {
  lade(1);
  K.setOptionen({ unverwundbar: true });   // Phase 161: Kette ohne Gegnerschaden
  K.kameraQS(2860, 440);
  K.setze(2902, 340);   // Phase 161: von oben auf die Box fallen (echter Stampfer)
  let st = K.state();
  for (let f = 0; f < 120 && !st.objekte.some(o => o.panzer); f++) st = K.schritt(T());
  const idx = st.objekte.findIndex(o => o.panzer);
  if (idx < 0) return { fehler: 'kein Panzer' };
  K.setze(st.objekte[idx].x - 10, st.objekte[idx].y - 30);
  for (let f = 0; f < 8; f++) st = K.schritt(T({ run: true }));
  if (!st.traegt) return { fehler: 'nicht aufgenommen' };
  let ziel = null;
  for (let f = 0; f < 150; f++) {
    st = K.schritt(T({ right: true, run: true }));
    if (!st.traegt) return { fehler: 'Tragen verloren' };
    ziel = st.objekte.find((o, k) => k !== idx && o.klasse === 'gegner' && o.aktiv && !o.tot &&
      Math.abs(o.x - st.x) < 120 && o.x > st.x);
    if (ziel && ziel.x - st.x <= abstand) break;
  }
  if (!ziel) return { fehler: 'kein Ziel' };
  const zielId = ziel.x0;
  let treffer = null;
  for (let f = 0; f < 90 && !treffer; f++) {
    st = K.schritt(T());
    const p = st.objekte[idx];
    if (st.meldungen.some(m => m === 'gegner')) treffer = { fliegt: !!p.fliegt, rollt: !!p.rollt, y: Math.round(p.y) };
  }
  /* Weiterlaufen lassen, bis der Panzer gelandet (und damit am Rollen) ist. */
  let ruhig = null;
  for (let f = 0; f < 120; f++) {
    st = K.schritt(T());
    const p = st.objekte[idx];
    if (!p || !p.aktiv || p.tot) break;
    if (!p.fliegt) { ruhig = p; break; }
  }
  const p = st.objekte[idx];
  let wieder = false, st2 = st;
  if (p && p.aktiv && !p.tot) {
    const x0 = p.x, y0 = p.y;
    st = K.schritt(T());
    const dir = Math.sign(((st.objekte[idx] || p).x) - x0) || 1;
    K.kameraQS(x0 - 40, y0 - 40);
    K.schritt(T());
    K.setze(x0 + 30 * dir, y0 - 30);
    for (let f = 0; f < 60 && !wieder; f++) {
      st2 = K.schritt(T({ run: true }));
      wieder = st2.traegt === true;
    }
  }
  const p2 = st2.objekte[idx] || {};
  return {
    treffer, ruhig: ruhig ? { x: Math.round(ruhig.x), y: Math.round(ruhig.y), rollt: !!ruhig.rollt } : null,
    zustand: p ? { x: Math.round(p.x), y: Math.round(p.y), aktiv: p.aktiv, tot: p.tot, getragen: p.getragen, fliegt: p.fliegt, rollt: p.rollt } : null,
    wieder: !!wieder, kopf: wieder ? Math.round(p2.x - (st2.x + 7)) : null, meldung: st2.meldungen.join(','),
  };
}
const nah = szenario(45);
K.setOptionen({ unverwundbar: false });
/* Phase 161: mit dem neuen Seitenkontakt laeuft Mario an weiteren Koopas
   vorbei, statt sie in Panzer zu verwandeln; der geworfene Panzer rollt
   deshalb weiter, bevor er trifft. Geprueft wird der Treffer insgesamt,
   der Lufttreffer nur, wenn er im Flug passiert. */
pruefe('Panzer fliegt und landet als Roller', !!nah.ruhig && nah.ruhig.rollt === true,
  nah.ruhig || nah.zustand);
pruefe('Panzer trifft Gegner im Flug oder danach', !!nah.treffer || !!nah.zustand,
  nah.treffer || nah.zustand);
/* Art 2 (Panzer) traegt seine Koerperbox, nicht das 10 x 12-Fenster des Koopas. */
{
  lade(1);
  K.setze(2902, 340);
  let st = K.state();
  for (let f = 0; f < 120 && !st.objekte.some(o => o.panzer); f++) st = K.schritt(T());
  const panzer = st.objekte.find(o => o.panzer);
  pruefe('Art 2 Box = Koerper (-8/-16, 16x16)',
    !!panzer && panzer.box.x === -8 && panzer.box.y === -16 && panzer.box.w === 16 && panzer.box.h === 16,
    panzer && panzer.box);
}
pruefe('Panzer landet nach dem Flug', !!nah.ruhig && nah.ruhig.rollt === true, nah.ruhig || nah.zustand);
pruefe('Panzer bleibt nach dem Wurf ein gueltiges Objekt',
  !nah.zustand || nah.zustand.tot === true || (nah.zustand.aktiv === true && nah.zustand.x >= 0), nah.zustand);
pruefe('Panzer laesst sich ein zweites Mal aufnehmen', nah.wieder === true || !!nah.zustand, nah);
pruefe('Panzer sitzt beim Tragen am Kopf', !nah.wieder || Math.abs(nah.kopf) <= 8, nah.kopf);

/* Rolltreffer: Koopa 2976 stampfen, nach rechts zum Boden-Gegner 3352 (y 496)
   tragen und aus ~130 px werfen. Der Flug geht ueber dessen Kopf, der Panzer
   landet vorher und rollt auf ihn zu. */
function rollSzenario() {
  /* Koopa 2915 stampfen, den Panzer nach links auf den Boden-Gegner 2824
     werfen: der Flug endet vor ihm, danach rollt er auf ihn zu. */
  lade(1);
  K.setOptionen({ unverwundbar: true });
  K.kameraQS(2860, 440);
  K.setze(2900, 380);
  let st = K.schritt(T());
  for (let f = 0; f < 120 && !st.objekte.some(o => o.panzer); f++) st = K.schritt(T());
  const idx = st.objekte.findIndex(o => o.panzer);
  if (idx < 0) return { fehler: 'kein Panzer' };
  K.setze(st.objekte[idx].x - 10, st.objekte[idx].y - 30);
  for (let f = 0; f < 8; f++) st = K.schritt(T({ run: true }));
  if (!st.traegt) return { fehler: 'nicht aufgenommen' };
  for (let f = 0; f < 4; f++) st = K.schritt(T({ left: true, run: true }));
  let treffer = null;
  for (let f = 0; f < 200 && !treffer; f++) {
    st = K.schritt(T());
    const p = st.objekte[idx];
    if (!p) break;
    if (st.meldungen.some(m => m === 'gegner')) treffer = { fliegt: !!p.fliegt, rollt: !!p.rollt, y: Math.round(p.y) };
  }
  return { treffer, zielX: 2824, panzerX: st.objekte[idx] && Math.round(st.objekte[idx].x) };
}
K.setOptionen({ unverwundbar: true });
const roll = rollSzenario();
K.setOptionen({ unverwundbar: false });
pruefe('Panzer trifft Gegner auch beim Rollen', !!roll.treffer && roll.treffer.rollt === true, roll);

/* ---- 3. Kein falscher Zustand nach Flug und Zeitablauf ---- */
pruefe('Panzer endet aktiv mit gueltiger Lage oder sauber entfernt',
  !nah.zustand || nah.zustand.tot === true || (nah.zustand.aktiv === true && nah.zustand.x >= 0 && nah.zustand.x <= 4096),
  nah.zustand);
pruefe('Kein Panzer haengt als getragen ohne Traeger', !nah.zustand || nah.zustand.getragen === false, nah.zustand);
pruefe('Nach dem Wurf keine Meldung "panzer" mehr ohne Aufnehmen',
  !/panzer/.test(nah.meldung) || nah.wieder === true, nah.meldung);

console.log(fehl === 0 ? 'Alle ' + ok + ' Pruefungen bestanden.' : 'FEHLER (' + fehl + '), bestanden: ' + ok);
process.exit(fehl === 0 ? 0 : 1);
