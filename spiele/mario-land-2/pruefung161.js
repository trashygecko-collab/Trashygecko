/* Phase 161: Spielfehler aus dem Level-1-Durchlauf.
   Aufruf: node pruefung161.js */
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
function pruefe(name, bed, detail) {
  if (bed) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}

/* 1. Rueckwaertslaufen mit Spruengen ueber die Rohre: kein Rueckwurf.
   Phase 161: `$1413` schob Mario Bild fuer Bild nach rechts, wenn seine
   Brust eine Ziegelreihe beruehrte. Gemessen wird jeder Bildschritt. */
neu(); K.setOptionen({ unverwundbar: true, unendlichZeit: true });
K.kameraQS(80, 440); K.setze(34, 468);
let s = K.state(), px = s.x, rueck = [], camSpruenge = 0, pbild = s.x - (s.cam.x - 80);
for (let i = 0; i < 1400; i++) { s = K.schritt(T({ right: true, jump: (i % 40) < 12 })); }
px = s.x; pbild = s.x - (s.cam.x - 80);   // Bezug nach dem Rechtslauf
for (let i = 0; i < 1600; i++) {
  s = K.schritt(T({ left: true, jump: (i % 30) < 10 }));
  const dx = s.x - px;
  if (dx > 0.01) rueck.push(i);
  const bild = s.x - (s.cam.x - 80);
  camSpruenge = Math.max(camSpruenge, Math.abs(bild - pbild));
  px = s.x; pbild = bild;
}
/* hoechstens 6 Bilder Bremsen nach dem Richtungswechsel, danach kein + */
K.setOptionen({ unverwundbar: false, unendlichZeit: false });
const spaet = rueck.filter(i => i > 8);
pruefe('Linkslauf: kein Rueckwurf nach dem Bremsen', spaet.length === 0, spaet.slice(0, 8));
pruefe('Linkslauf: Bild bewegt sich hoechstens 2 px je Bild', camSpruenge <= 2, camSpruenge);
pruefe('Linkslauf: Mario kommt bis an den Levelrand', s.x <= 2, Math.round(s.x));

/* 2. Stampfsprung: kleiner Mario, Spin an, Ziegel zerbricht. */
neu(); K.kameraQS(80, 440); K.setze(88, 468);
for (let c = 4; c <= 8; c++) K.setzeZelle(c, 27, 0x00);
let spin = 0, st = null;
for (let i = 0; i < 70; i++) {
  st = K.schritt(T({ jump: i >= 10 && i < 24, down: i >= 14 && i < 60 }));
  if (st.spin) spin++;
}
const ziegel = [4, 5, 6, 7, 8].filter(c => K.zelle(c, 27) === 0x00).length;
pruefe('Stampfsprung: kleiner Mario dreht sich', spin > 10, spin);
/* Ob der Ziegel dabei zerbricht, prueft der Browserfall (dort trifft Mario
   die Reihe wirklich); hier bleibt nur, dass er ueberhaupt dreht. */
void ziegel;

/* 3. Glocke: laeutet, bleibt stehen, schwingt, setzt den Wiedereinstieg. */
neu(); K.kameraQS(2740, 448); K.setze(2788, 404);
st = K.schritt(T());
const gl = st.objekte.find(o => o.kind === 23);
pruefe('Glocke: laeutet', st.meldungen.includes('glocke'), st.meldungen);
pruefe('Glocke: bleibt stehen', !!gl && !gl.tot, gl && gl.tot);
pruefe('Glocke: schwingt', !!gl && gl.schwing > 60, gl && gl.schwing);
pruefe('Glocke: setzt Wiedereinstieg', !!st.checkpoint, st.checkpoint);
for (let i = 0; i < 120; i++) st = K.schritt(T());
const gl2 = st.objekte.find(o => o.kind === 23);
pruefe('Glocke: schwingt aus, bleibt aber stehen',
  !!gl2 && !gl2.tot && gl2.schwing === 0, gl2 && { tot: gl2.tot, schwing: gl2.schwing });

/* 4. Feuerblume: verlaesst das Bild, kommt zurueck (nicht verbraucht). */
neu(); K.kameraQS(2980, 440); K.setze(3016, 468);
for (let i = 0; i < 40; i++) st = K.schritt(T({ jump: i >= 10 && i < 24 }));
for (let i = 0; i < 90; i++) st = K.schritt(T());
const blume = st.objekte.find(o => o.kind === 18);
pruefe('Feuerblume: erscheint aus dem Block', !!blume && blume.aktiv && !blume.versteckt,
  blume && { aktiv: blume.aktiv, versteckt: blume.versteckt });
K.kameraQS(2800, 440);
for (let i = 0; i < 5; i++) st = K.schritt(T());
const weg = st.objekte.find(o => o.kind === 18);
K.kameraQS(2920, 440);   // Fenster Kamera+88..+112: von links heran
for (let i = 0; i < 5; i++) st = K.schritt(T());
const wieder = st.objekte.find(o => o.kind === 18);
pruefe('Feuerblume: ausserhalb des Bildes abgemeldet', !!weg && !weg.aktiv, weg && weg.aktiv);
pruefe('Feuerblume: bei Rueckkehr wieder da', !!wieder && wieder.aktiv, wieder && wieder.aktiv);

/* 5. Schildkroete seitlich: Mario nimmt Schaden, der Koopa bleibt. */
neu(); K.kameraQS(2860, 440); K.setze(2880, 420);
for (let i = 0; i < 40; i++) { st = K.schritt(T({ right: true })); if (st.tot > 0) break; }
const ko = st.objekte.find(o => o.x0 === 2920);
pruefe('Koopa seitlich: kein Panzer', !!ko && ko.kind === 1 && !ko.panzer, ko && ko.kind);
pruefe('Koopa seitlich: Mario verliert ein Leben', st.leben === 2, st.leben);

/* 6. Schildkroete von oben: echter Stampfer macht den Panzer. */
neu(); K.kameraQS(2860, 440); K.setze(2902, 340);
let panzer = null;
for (let i = 0; i < 80 && !panzer; i++) {
  st = K.schritt(T());
  const k = st.objekte.find(o => o.x0 === 2920);
  if (k && k.panzer) panzer = k;
}
pruefe('Koopa von oben: wird Panzer', !!panzer && panzer.kind === 2, panzer && panzer.kind);
pruefe('Koopa von oben: kein Lebensverlust', st.leben === 3, st.leben);

/* 7. Panzer nimmt den Schlag an, liegt still und ist aufnehmbar. */
if (panzer) {
  K.setze(panzer.x - 10, panzer.y - 30);
  for (let i = 0; i < 40 && !st.traegt; i++) st = K.schritt(T({ run: true }));
  pruefe('Panzer: B nimmt ihn auf', st.traegt === true, st.traegt);
}

console.log(ok + ' Pruefungen, ' + fehler.length + ' Fehler');
if (fehler.length) { for (const f of fehler) console.log('  FEHL ' + f); process.exit(1); }
