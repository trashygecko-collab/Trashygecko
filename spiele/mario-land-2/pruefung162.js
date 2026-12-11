/* Phase 162: Nichts verschwindet, nur weil es das Bild verlaesst.
   Aufruf: node pruefung162.js */
'use strict';
const fs = require('fs'), path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
const D = window.ML2Daten, K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const neu = () => K.init(D.level['1'], D.physik, b64(D.level['1'].raster));
const LUFT = 0x60;   // fest = id < 0x48: 0x60 ist die leere Kachel (Luecke)

let ok = 0, fehler = [];
function pruefe(name, bed, detail) {
  if (bed) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}

/* 1. Koopa von oben tod, Panzer faellt in eine Luecke: er bleibt an der
   Fallstelle stehen (schlafend), statt geloescht zu werden. */
neu(); K.setOptionen({ unverwundbar: true });
K.kameraQS(2860, 440); K.setze(2902, 340);
let st = K.state();
for (let i = 0; i < 80; i++) st = K.schritt(T());
const iP = st.objekte.findIndex(o => o.panzer);
pruefe('Stampfer: Koopa wird Panzer', iP >= 0 && st.objekte[iP].kind === 2,
  iP >= 0 ? { kind: st.objekte[iP].kind } : 'kein Panzer');
const fallX = st.objekte[iP].x, fallY = st.objekte[iP].y;
K.setze(2560, 468);                    // Mario aus dem Weg
for (let r = 28; r <= 40; r++) for (let c = 178; c <= 184; c++) K.setzeZelle(c, r, LUFT);
let tief = fallY;
for (let i = 0; i < 400; i++) {
  st = K.schritt(T());
  if (st.objekte[iP].y > tief) tief = st.objekte[iP].y;
}
const pz = st.objekte[iP];
pruefe('Fallender Panzer: faellt ueberhaupt', tief > fallY + 40, { von: fallY, bis: tief });
pruefe('Fallender Panzer: nicht geloescht', !!pz && pz.tot === false, pz && { tot: pz.tot, y: Math.round(pz.y) });
pruefe('Fallender Panzer: liegt schlafend (fern), nicht weg', !!pz && pz.fern === true && pz.aktiv === false,
  pz && { fern: pz.fern, aktiv: pz.aktiv, y: Math.round(pz.y) });
pruefe('Fallender Panzer: kein Listeneintrag verbraucht', !!pz && pz.verbraucht === false, pz && pz.verbraucht);
pruefe('Fallender Panzer: X bleibt an der Fallstelle', !!pz && Math.abs(pz.x - fallX) < 2,
  { vorher: Math.round(fallX), nachher: pz && Math.round(pz.x) });

/* 2./3. Panzer rollen lassen, dabei einen Koopa umfahren: der Koppa ist
   besiegt und bleibt weg, der Panzer existiert ausserhalb des Bildes weiter. */
neu(); K.setOptionen({ unverwundbar: true });
K.kameraQS(2860, 440); K.setze(2902, 340);
for (let i = 0; i < 80; i++) st = K.schritt(T());
const iRoll = st.objekte.findIndex(o => o.panzer);
const iKoopa = st.objekte.findIndex(o => o.kind === 1 && o.x0 === 2976);
K.setze(2560, 468);                    // Mario aus dem Weg
K.rollQS(iRoll, 1);
const rollX0 = K.state().objekte[iRoll].x;
for (let i = 0; i < 90; i++) st = K.schritt(T());
const rollX1 = st.objekte[iRoll].x;
pruefe('Rollender Panzer: rollt', rollX1 > rollX0 + 20, { von: Math.round(rollX0), bis: Math.round(rollX1) });
pruefe('Rollender Panzer: toetet den Koopa', iKoopa >= 0 && st.objekte[iKoopa].tot === true,
  iKoopa >= 0 ? st.objekte[iKoopa].tot : 'Koopa nicht gefunden');
K.kameraQS(2400, 440);
for (let i = 0; i < 20; i++) st = K.schritt(T());
const rollWeg = st.objekte[iRoll], koWeg = iKoopa >= 0 ? st.objekte[iKoopa] : null;
pruefe('Rollender Panzer: existiert neben dem Bild weiter',
  !!rollWeg && rollWeg.tot === false && rollWeg.kind === 2,
  rollWeg && { tot: rollWeg.tot, kind: rollWeg.kind, x: Math.round(rollWeg.x) });
pruefe('Besiegter Koopa: bleibt tot, kein Listeneintrag verbraucht',
  !!koWeg && koWeg.tot === true && koWeg.aktiv === false, koWeg && { tot: koWeg.tot, aktiv: koWeg.aktiv });
K.kameraQS(Math.round(rollWeg.x), 440);
for (let i = 0; i < 3; i++) st = K.schritt(T());
pruefe('Rollender Panzer: nach Rueckkehr noch da',
  !!st.objekte[iRoll] && st.objekte[iRoll].tot === false,
  st.objekte[iRoll] && { tot: st.objekte[iRoll].tot, aktiv: st.objekte[iRoll].aktiv });

/* 4. Lebende Schildkroete laeuft aus dem Bild und kommt zurueck: Weltposition
   und Zustand bleiben, der Eintrag wird nicht verbraucht. */
neu(); K.setOptionen({ unverwundbar: true });
K.kameraQS(2900, 440); K.setze(2900, 468);
for (let i = 0; i < 50; i++) st = K.schritt(T());   // Koopa laeuft los
const iLaeufer = st.objekte.findIndex(o => o.kind === 1 && o.x0 === 2976);
const koVor = st.objekte[iLaeufer];
pruefe('Koopa: vor dem Verlassen aktiv', !!koVor && koVor.aktiv === true, koVor && koVor.aktiv);
K.kameraQS(2500, 440);                 // Kamera weg, Objekt bleibt draussen
for (let i = 0; i < 4; i++) st = K.schritt(T());
const koWeg2 = st.objekte[iLaeufer];
pruefe('Koopa: ausserhalb des Bildes nicht geloescht', !!koWeg2 && koWeg2.tot === false,
  koWeg2 && { tot: koWeg2.tot, x: Math.round(koWeg2.x) });
pruefe('Koopa: ausserhalb nur schlafend', !!koWeg2 && koWeg2.fern === true && koWeg2.aktiv === false,
  koWeg2 && { fern: koWeg2.fern, aktiv: koWeg2.aktiv });
pruefe('Koopa: kein Listeneintrag verbraucht', !!koWeg2 && koWeg2.verbraucht === false, koWeg2 && koWeg2.verbraucht);
pruefe('Koopa: Weltposition bleibt (kein Ruecksprung auf x0)', !!koWeg2 &&
  Math.abs(koWeg2.x - koWeg2.x0) > 4 && Math.abs(koWeg2.y - 448) < 2,
  koWeg2 && { x: Math.round(koWeg2.x), x0: koWeg2.x0, y: koWeg2.y });
const koX = koWeg2.x, koY = koWeg2.y, koR = koWeg2.richtung;
K.kameraQS(Math.round(koX) - 40, 440);
for (let i = 0; i < 2; i++) st = K.schritt(T());
const koZurueck = st.objekte[iLaeufer];
pruefe('Koopa: bei Rueckkehr wieder da', !!koZurueck && koZurueck.aktiv === true,
  koZurueck && { aktiv: koZurueck.aktiv, fern: koZurueck.fern });
pruefe('Koopa: Zustand unveraendert (x, y, Richtung)', !!koZurueck &&
  Math.abs(koZurueck.x - koX) <= 4 && Math.abs(koZurueck.y - koY) < 1 && koZurueck.richtung === koR,
  koZurueck && { x: Math.round(koZurueck.x), vorher: Math.round(koX), r: koZurueck.richtung, vorherR: koR });

/* 5. Feuerblume verlaesst das Bild: Position bleibt, Rueckkehr an derselben
   Stelle. */
neu(); K.setOptionen({ unverwundbar: true, unendlichZeit: true });
K.kameraQS(2980, 440); K.setze(3016, 468);
for (let i = 0; i < 40; i++) st = K.schritt(T({ jump: i >= 10 && i < 24 }));
for (let i = 0; i < 90; i++) st = K.schritt(T());
const iBlume = st.objekte.findIndex(o => o.kind === 18 && o.x > 2950);
const blumeVor = st.objekte[iBlume];
pruefe('Feuerblume: erscheint', !!blumeVor && blumeVor.aktiv, blumeVor && blumeVor.aktiv);
K.kameraQS(2700, 440);
for (let i = 0; i < 5; i++) st = K.schritt(T());
const blumeWeg = st.objekte[iBlume];
pruefe('Feuerblume: draussen schlafend, nicht weg',
  !!blumeWeg && blumeWeg.fern === true && blumeWeg.tot === false,
  blumeWeg && { fern: blumeWeg.fern, tot: blumeWeg.tot, x: Math.round(blumeWeg.x) });
const bX = blumeWeg.x, bY = blumeWeg.y;
K.kameraQS(Math.round(bX) - 60, bY);
for (let i = 0; i < 3; i++) st = K.schritt(T());
const blumeZurueck = st.objekte[iBlume];
pruefe('Feuerblume: an derselben Weltposition zurueck', !!blumeZurueck &&
  Math.abs(blumeZurueck.x - bX) < 1 && Math.abs(blumeZurueck.y - bY) < 1,
  blumeZurueck && { x: Math.round(blumeZurueck.x), y: Math.round(blumeZurueck.y), war: [Math.round(bX), Math.round(bY)] });

/* 6. Aufgesammeltes Item darf nicht zurueckkommen. */
K.setPower(0);
K.setze(bX - 24, bY - 28);
K.kameraQS(bX - 24, bY);
let nahm = false;
for (let i = 0; i < 200; i++) {
  st = K.schritt(T({ right: i > 10 }));
  if (st.objekte[iBlume] && st.objekte[iBlume].tot) { nahm = true; break; }
}
pruefe('Feuerblume: wird aufgenommen (tot)', nahm, st.power);
K.kameraQS(2700, 440);
for (let i = 0; i < 6; i++) st = K.schritt(T());
K.kameraQS(Math.round(bX) - 60, bY);
for (let i = 0; i < 6; i++) st = K.schritt(T());
const blumeNach = st.objekte[iBlume];
pruefe('Aufgenommene Feuerblume: bleibt weg',
  !!blumeNach && blumeNach.tot === true && blumeNach.fern === false,
  blumeNach && { tot: blumeNach.tot, aktiv: blumeNach.aktiv, fern: blumeNach.fern });
pruefe('Aufgenommene Feuerblume: erscheint nicht neu',
  !st.objekte.some(o => o.kind === 18 && !o.tot && Math.abs(o.x - bX) < 24), true);

/* 7. Levelneustart: nichts bleibt schlafend liegen, alles steht wieder auf
   seiner Levelposition. */
neu(); K.setOptionen({ unverwundbar: true });
K.kameraQS(2940, 440); K.setze(2950, 468);
for (let i = 0; i < 4; i++) st = K.schritt(T());
K.kameraQS(2400, 440);
for (let i = 0; i < 5; i++) st = K.schritt(T());
const schlaf = st.objekte.filter(o => o.fern).length;
pruefe('Vor dem Neustart schlafen Objekte', schlaf > 0, schlaf);
neu(); st = K.state();
pruefe('Neustart: keine schlafenden Objekte mehr', st.objekte.every(o => !o.fern),
  st.objekte.filter(o => o.fern).length);
pruefe('Neustart: Objekte wieder an ihrer Levelposition',
  st.objekte.every(o => Math.abs(o.x - o.x0) < 0.01 && Math.abs(o.y - o.y0) < 0.01), true);

K.setOptionen({ unverwundbar: false, unendlichZeit: false });
console.log(ok + ' Pruefungen, ' + fehler.length + ' Fehler');
if (fehler.length) { for (const f of fehler) console.log('  FEHL ' + f); process.exit(1); }
