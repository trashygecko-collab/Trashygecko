/* Phase 163: Musik und Effekte getrennt wie im Original.
   Aufruf: node pruefung163.js */
'use strict';
const fs = require('fs'), path = require('path');
const spiel = fs.readFileSync(path.join(__dirname, 'spiel.js'), 'utf8');
const kern = fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8');

let ok = 0, fehler = [];
function pruefe(name, bed, detail) {
  if (bed) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}
function objekt(marke) {
  const i = spiel.indexOf(marke); if (i < 0) return null;
  let j = spiel.indexOf('{', i), t = 0, k = j;
  for (; k < spiel.length; k++) {
    if (spiel[k] === '{') t++;
    else if (spiel[k] === '}') { t--; if (!t) { k++; break; } }
  }
  return eval('(' + spiel.slice(j, k) + ')');
}
const KLANG = objekt('const KLANG = {');
const MUSIK_ZEIT = objekt('const MUSIK_ZEIT = {');
const STUFEN = objekt('const STUFEN = {');
const SPUR = objekt('const SPUR = {');
/* FAHRT verweist auf ROM-Tabellen (TAB_4B04 ...), darum nur die Namen. */
const fahrtBlock = (() => {
  const i = spiel.indexOf('const FAHRT = {'); if (i < 0) return '';
  let t = 0, k = spiel.indexOf('{', i);
  for (; k < spiel.length; k++) { if (spiel[k] === '{') t++; else if (spiel[k] === '}') { t--; if (!t) { k++; break; } } }
  return spiel.slice(i, k);
})();
const FAHRT = {};
for (const mm of fahrtBlock.matchAll(/([a-z]+):\s*\{/g)) FAHRT[mm[1]] = true;

/* 1. Der Stern ist Musik, kein Effekt (ROM: Bank 0 $3488 setzt $A271/$A272
   und schickt Musikwunsch 4). */
pruefe('Stern ist kein Effekt', KLANG && !KLANG.stern, KLANG && KLANG.stern);
pruefe('Stern ist ein Musikereignis', !!MUSIK_ZEIT && !!MUSIK_ZEIT.stern,
  MUSIK_ZEIT && Object.keys(MUSIK_ZEIT));
pruefe('Sternmusik nimmt Song 4 (ROM-Wunsch 4)', MUSIK_ZEIT.stern.song === 4, MUSIK_ZEIT.stern);
pruefe('Sternmusik dauert $0440 = 1088 Bilder', MUSIK_ZEIT.stern.bilder === 1088, MUSIK_ZEIT.stern.bilder);

/* 2. Dieselbe Dauer wie die Unverwundbarkeit im Kern (ROM $A271/$A272). */
const m = kern.match(/const STERN_DAUER = ([^;]+);/);
const dauer = m ? Function('return ' + m[1])() : -1;
pruefe('Kern laesst den Stern 1088 Bilder gelten', dauer === 1088, dauer);
pruefe('Musikdauer gleich Unverwundbarkeit', MUSIK_ZEIT.stern.bilder === dauer, [MUSIK_ZEIT.stern.bilder, dauer]);

/* 3. Song 4 ist vorhanden, sonst faellt musikSetzen auf Song 2 zurueck. */
pruefe('Song 4 ist im Musikvorrat', /MUSIK\[4\] = \{/.test(spiel), /MUSIK\[4\]/.test(spiel));

/* 4. Effekte fassen die Musik nicht an: klang(), tonRom() und tonSpur()
   enthalten keinen Musik-Aufruf. */
function rumpf(name) {
  const i = spiel.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let t = 0, k = spiel.indexOf('{', i), start = k;
  for (; k < spiel.length; k++) {
    if (spiel[k] === '{') t++;
    else if (spiel[k] === '}') { t--; if (!t) { k++; break; } }
  }
  return spiel.slice(start, k);
}
for (const f of ['klang', 'tonRom', 'tonSpur']) {
  const r = rumpf(f);
  pruefe(f + '() stoppt oder startet keine Musik',
    !!r && !/musikStopp|starteMusik|musikSetzen/.test(r), f);
}

/* 5. Der Musikzustand: Wechsel ersetzt, Zeitlimit bringt die Basis zurueck. */
const setz = rumpf('musikSetzen');
pruefe('musikSetzen ersetzt den laufenden Zustand',
  !!setz && /musikAktiv = nr/.test(setz) && /starteMusik\(nr\)/.test(setz), !!setz);
const bild = rumpf('musikBild');
pruefe('musikBild zaehlt herunter und holt die Basis zurueck',
  !!bild && /--musikRest/.test(bild) && /musikSetzen\(musikBasis/.test(bild), !!bild);
pruefe('Basis wird beim Levelstart gesetzt', /musikBasisSetzen\(songFuerLevel\(levelNr\)\)/.test(spiel), false);

/* 6. Die Reihenfolge im Bild: Musikereignis vor Effekt. */
const schritt = rumpf('schritt');
const iMus = schritt.indexOf('musikEreignis(name)');
const iKlang = schritt.indexOf('klang(art)');
pruefe('Musikereignis wird vor dem Effekt geprueft',
  iMus >= 0 && iKlang > iMus, [iMus, iKlang]);

/* 7. Jeder Effekt hat weiter Daten; die Musikereignisse nicht. */
const ohne = Object.entries(KLANG)
  .filter(([, a]) => !(STUFEN[a] || SPUR[a] || FAHRT[a] || a === 'schuss' || a === 'tod'))
  .map(([k]) => k);
pruefe('Jeder Effekt hat Daten', ohne.length === 0, ohne);
pruefe('Musikereignisse stehen nicht im Effektvorrat',
  Object.keys(MUSIK_ZEIT).every(k => !KLANG[k]), Object.keys(MUSIK_ZEIT));

console.log(ok + ' Pruefungen, ' + fehler.length + ' Fehler');
if (fehler.length) { for (const f of fehler) console.log('  FEHL ' + f); process.exit(1); }
