/* Phase 159: Kollision Mario/Gegner — die in Phase 157 ungeprüften Fälle.
   Aufruf: node pruefung159.js */
'use strict';
const fs = require('fs'), path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'anim.js'), 'utf8'));
const D = window.ML2Daten, K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const neu = () => K.init(D.level['1'], D.physik, b64(D.level['1'].raster));

let ok = 0, fehler = [];
function pruefe(name, bedingung, detail) {
  if (bedingung) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}

/* Lauf ab x 380 mit Sprung ab Bild k, h Bilder lang, 160 Bilder. */
function lauf(k, h) {
  neu(); K.kameraQS(340, 440); K.setze(380, 468);
  let s = K.state(), tod = null;
  for (let i = 0; i < 160; i++) {
    s = K.schritt(T({ right: true, jump: i >= k && i < k + h }));
    if (s.tot > 0 && !tod) {
      const o = s.objekte.find(q => q.kind === 9);
      tod = { x: Math.round(s.x), y: Math.round(s.y), d: o ? s.y + 28 - (o.y + o.box.y) : null };
    }
    if (s.tot > 0) break;
  }
  return { s, tod, flach: s.objekte.some(o => o.kind === 10) };
}

/* 1. Seitlicher Kontakt mit Art 9 kostet ein Leben (ROM: $319F/$315C). */
const seit = lauf(9999, 0);
pruefe('seitlich: ein Leben verloren', seit.s.leben === 2, seit.s.leben);
pruefe('seitlich: Todesfolge laeuft', seit.s.tot > 0, seit.s.tot);

/* 2. Sprung von oben besiegt Art 9 ohne Lebensverlust. */
const oben = lauf(30, 23);
pruefe('von oben: kein Tod', oben.s.tot === 0 && oben.tod === null, oben.tod);
pruefe('von oben: Leben bleibt 3', oben.s.leben === 3, oben.s.leben);
pruefe('von oben: Art 9 wird flach (10)', oben.flach, oben.s.objekte.filter(o => o.kind === 9 || o.kind === 10).map(o => o.kind));

/* 3. Sprung, der die Box 8 px ueber der Fusslinie trifft, darf nicht toeten.
      Vor der Reparatur starb Mario in genau diesem Lauf (Fusslinie 8 px
      ueber der Box, Fallweg 2 -> Stampffenster nur +-6). */
const drueber = lauf(23, 15);
pruefe('hoher Sprung: kein Tod', drueber.s.tot === 0, drueber.tod);
pruefe('hoher Sprung: Leben bleibt 3', drueber.s.leben === 3, drueber.s.leben);
pruefe('hoher Sprung: Art 9 wird flach', drueber.flach, 0);

/* 4. Fall von oben (ohne Sprung) stampft Art 9. */
neu(); K.kameraQS(412, 440);
const g = K.state().objekte.find(o => o.kind === 9);
K.setze(g.x, g.y - 60);
let fall = K.state();
for (let i = 0; i < 40; i++) { fall = K.schritt(T()); if (fall.tot > 0) break; }
pruefe('Fall von oben: kein Tod', fall.tot === 0, fall.tot);
pruefe('Fall von oben: Art 10 entsteht', fall.objekte.some(o => o.kind === 10),
  fall.objekte.filter(o => o.kind === 9 || o.kind === 10).map(o => o.kind));

/* 5. Koopa (Art 1): seitlicher Kontakt kostet Mario den Zustand/Leben,
      der Koopa bleibt stehen (Phase 161). Nur der Stampfer macht den Panzer. */
neu(); K.kameraQS(500, 400);
const k1 = K.state().objekte.find(o => o.kind === 1);
K.setze(k1.x - 24, k1.y - 28);
let ko = K.state();
for (let i = 0; i < 30; i++) { ko = K.schritt(T({ right: true })); if (ko.tot > 0) break; }
pruefe('Koopa seitlich: Mario nimmt Schaden', ko.tot > 0 || ko.kontakt > 0, [ko.tot, ko.kontakt]);
pruefe('Koopa seitlich: Koopa bleibt Art 1', ko.objekte.some(o => o.kind === 1),
  ko.objekte.filter(o => o.kind === 1 || o.kind === 2).map(o => o.kind));

/* 6. Dieselbe Szene mit Art 34 und 77 (beide teilen das Fenster).
      Der Art-9-Gegner bei x 472 wird dafuer umbenannt, alles andere bleibt. */
function szeneMit(art) {
  const ebene = Object.assign({}, D.level['1']);
  ebene.objekte = D.level['1'].objekte.map(o => o.kind === 9 ? Object.assign({}, o, { kind: art }) : o);
  return () => { K.init(ebene, D.physik, b64(D.level['1'].raster)); K.kameraQS(340, 440); K.setze(380, 468); };
}
function laufMit(setze, k, h) {
  setze();
  let s = K.state(), tod = null;
  for (let i = 0; i < 160; i++) {
    s = K.schritt(T({ right: true, jump: i >= k && i < k + h }));
    if (s.tot > 0 && !tod) {
      const o = s.objekte.find(q => q.x > 440 && q.x < 520 && q.klasse === 'gegner');
      tod = o ? s.y + 28 - (o.y + o.box.y) : 'x';
    }
    if (s.tot > 0) break;
  }
  const weg = !s.objekte.some(q => q.x > 440 && q.x < 520 && !q.tot && q.klasse === 'gegner');
  return { s, tod, weg };
}
/* Die Bildpaare sind die gemessenen Fehltoetungen des alten Stands
   (Art 34: Bild 23/15, Art 77: Bild 38/15, jeweils Fusslinie 8 px ueber
   der Box). */
for (const [art, k, h] of [[34, 23, 15], [77, 38, 15]]) {
  const setze = szeneMit(art);
  const hoch = laufMit(setze, k, h);
  pruefe('Art ' + art + ': hoher Sprung toetet nicht', hoch.s.tot === 0, hoch.tod);
  pruefe('Art ' + art + ': Gegner ist danach weg', hoch.weg, 0);
  const seit6 = laufMit(setze, 9999, 0);
  pruefe('Art ' + art + ': seitlich kostet ein Leben', seit6.s.leben === 2, seit6.s.leben);
}

console.log('Alle ' + ok + ' Pruefungen bestanden.');
if (fehler.length) { console.log('FEHLER:'); for (const f of fehler) console.log('  ' + f); process.exit(1); }
