/* Schnelle Node-Pruefungen fuer Mario Land 2 (ohne Browser).
   Aufruf: node pruefung.js
   Nur die im Browser reproduzierten Punkte: Feuerball-Anker und der
   Hoehenversatz von Art 91. Die 949 ROM-Records werden mit
   temp/rom_vergleich.py byteweise gegen daten.js geprueft. */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = {};
eval(fs.readFileSync(path.join(__dirname, 'daten.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'kern.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'anim.js'), 'utf8'));   // Phase 106: Palette von Art 9
const D = window.ML2Daten;
const K = global.TGKern;
const b64 = s => Uint8Array.from(Buffer.from(s, 'base64'));
const T = o => Object.assign({ left: false, right: false, jump: false, run: false, down: false }, o || {});
const lade = n => K.init(D.level[String(n)], D.physik, b64(D.level[String(n)].raster));

let ok = 0, fehler = [];
function pruefe(name, bedingung, detail) {
  if (bedingung) { ok++; return; }
  fehler.push(name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}
function nah(a, b, tol) { return Math.abs(a - b) <= tol; }

/* ---------- 1. Datenbestand ---------- */
let anzahl = 0, doppel = 0;
for (let n = 1; n <= 32; n++) {
  const os = D.level[String(n)].objekte;
  anzahl += os.length;
  const seen = new Set();
  for (const o of os) {
    const k = o.x + '|' + o.y;
    if (seen.has(k)) doppel++;
    seen.add(k);
  }
}
pruefe('949 ROM-Objekte in daten.js', anzahl === 949, anzahl);
pruefe('keine exakten Objektdoppel', doppel === 0, doppel);

/* ---------- 2. Feuerball an Marios Anker ---------- */
function feuerTest(links) {
  lade(1);
  K.setze(1000, 400);
  if (links) { K.schritt(T({ left: true })); K.schritt(T()); }
  K.setPower(3);
  const vor = K.state();
  K.schritt(T({ run: true }));
  const s = K.state();
  const f = s.objekte.filter(o => o.klasse === 'feuer').slice(-1)[0];
  pruefe('Feuerball vorhanden', !!f);
  if (!f) return;
  const richtung = f.richtung > 0 ? 1 : -1;
  const sx = f.x - 4 * richtung;         // Position im Spawnbild
  const sy = f.y - 1;                    // er faellt im ersten Bild 1 px
  const dx = sx - vor.x;
  const dy = sy - vor.y;
  pruefe(links ? 'Feuerball-X links -7' : 'Feuerball-X rechts +15',
    links ? dx === -7 : dx === 15, dx);
  pruefe('Feuerball-Y -16', dy === -16, dy);
  pruefe(links ? 'Feuerball-Richtung links' : 'Feuerball-Richtung rechts',
    links ? richtung === -1 : richtung === 1, richtung);
}
feuerTest(false);
feuerTest(true);

/* ---------- 3. Echte Level-Items und Startzustand ---------- */
for (let n = 1; n <= 32; n++) {
  const st = lade(n);
  pruefe('kein Power-up beim Start L' + n, st.objekte.every(o => o.klasse !== 'power'));
  for (const o of st.objekte) {
    if ([15, 21].includes(o.kind)) pruefe('Art ' + o.kind + ' ist Item L' + n, o.klasse === 'item', o.klasse);
    /* Phase 97: 18/19/20/25 sind die Item-Posen ($2F72), keine Gegner. */
    if ([18, 19, 20, 25].includes(o.kind)) pruefe('Art ' + o.kind + ' ist Pose L' + n, o.klasse === 'pose', o.klasse);
  }
}

/* ---------- 3a. Der versteckende Block ist eine Kachel der Levelkarte ----------
   Gemessen an allen 70 Posen: die Blockkachel steht in der Zelle eine Reihe
   unter der Pose (44x $01, 21x $7E, 5x $00), zwei Reihen tiefer nie. */
{
  const ZELLE = 256;
  let posen = 0, mitBlock = 0, zeilen = {};
  for (let n = 1; n <= 32; n++) {
    const lv = D.level[String(n)];
    const ras = Buffer.from(lv.raster, 'base64');
    for (const o of lv.objekte) {
      if (![18, 19, 20, 25].includes(o.kind)) continue;
      posen++;
      const id = ras[((o.y >> 4) + 1) * ZELLE + (o.x >> 4)];
      if ([0x00, 0x01, 0x02, 0x03, 0x7e].includes(id)) mitBlock++;
      zeilen[id] = (zeilen[id] || 0) + 1;
    }
  }
  pruefe('Pose hat Blockkachel eine Reihe tiefer', posen === 70 && mitBlock === 70,
    posen + '/' + mitBlock + ' ' + JSON.stringify(zeilen));
  pruefe('Blockkacheln unter Posen sind $00/$01/$7E',
    Object.keys(zeilen).every(k => ['0', '1', '126'].includes(k)), JSON.stringify(zeilen));
}

/* ---------- 3b. Blockstoesse nach $1993/$5960/$5997 ---------- */
function blockStoss(c, r, power, id) {
  lade(1);
  if (id !== undefined) K.setzeZelle(c, r, id);
  K.setPower(power);
  K.setze(c * 16 + 4, 468);
  K.schritt(T());                       // Sprungkante zuruecksetzen
  let st = K.state();
  for (let i = 0; i < 24; i++) {
    st = K.schritt(T({ jump: true }));
    if (st.meldungen.includes('block') || st.meldungen.includes('muenze')) break;
  }
  return st;
}
function weiter(n) { for (let i = 0; i < n; i++) K.schritt(T()); }
const b00 = [[36, 28], [37, 28], [82, 28], [83, 28], [84, 28], [85, 28], [86, 28], [87, 28], [88, 28],
  [149, 28], [150, 28], [153, 28], [154, 28], [197, 28], [198, 28], [199, 28], [200, 28], [201, 28], [202, 28]];
const b03 = [[240, 28], [242, 26], [244, 24], [247, 24]];
for (const [c, r] of b00) {
  /* Klein: $19B0 -> Typ 2, Bild 2 $18, Bild 8 wieder $00, kein Item. */
  const s = blockStoss(c, r, 0);
  pruefe('0x00 klein kein Item c' + c, s.objekte.every(o => o.klasse !== 'power'));
  weiter(2);
  pruefe('0x00 klein Bild 2 $18 c' + c, K.zelle(c, r) === 0x18, K.zelle(c, r));
  weiter(6);
  pruefe('0x00 klein Bild 8 $00 c' + c, K.zelle(c, r) === 0x00, K.zelle(c, r));
  /* Gross: $19B0 -> Typ 1, Bild 2 $60, bleibt bis Bild 40. */
  const f = blockStoss(c, r, 1);
  pruefe('0x00 gross kein Item c' + c, f.objekte.every(o => o.klasse !== 'power'));
  weiter(2);
  pruefe('0x00 gross Bild 2 $60 c' + c, K.zelle(c, r) === 0x60, K.zelle(c, r));
  weiter(38);
  pruefe('0x00 gross Bild 40 $60 c' + c, K.zelle(c, r) === 0x60, K.zelle(c, r));
}
/* c240 liegt auf dem begehbaren Boden (Zeile 28); die drei hoeheren
   0x03-Zellen 242/244/247 sind von unten nicht erreichbar. */
for (const [c, r] of b03.filter(([c]) => c === 240)) {
  const s = blockStoss(c, r, 0);
  pruefe('0x03 klein kein Item c' + c, s.objekte.every(o => o.klasse !== 'power'));
  weiter(2);
  pruefe('0x03 klein Bild 2 $18 c' + c, K.zelle(c, r) === 0x18, K.zelle(c, r));
  weiter(6);
  pruefe('0x03 klein Bild 8 $03 c' + c, K.zelle(c, r) === 0x03, K.zelle(c, r));
  const f = blockStoss(c, r, 1);
  pruefe('0x03 gross kein Item c' + c, f.objekte.every(o => o.klasse !== 'power'));
  weiter(2);
  pruefe('0x03 gross Bild 2 $7F c' + c, K.zelle(c, r) === 0x7F, K.zelle(c, r));
}
/* $19D2: $01 gibt eine Muenze und wird zu $07; $7E wird nur zu $07. */
{
  const c = 84, r = 28;
  const s = blockStoss(c, r, 0, 0x01);
  pruefe('0x01 gibt Muenze', s.muenzen === 1, s.muenzen);
  weiter(2);
  pruefe('0x01 Bild 2 $18', K.zelle(c, r) === 0x18, K.zelle(c, r));
  weiter(6);
  pruefe('0x01 Bild 8 $07', K.zelle(c, r) === 0x07, K.zelle(c, r));
  const h = blockStoss(c, r, 0, 0x7E);
  pruefe('0x7E gibt keine Muenze', h.muenzen === 0, h.muenzen);
  weiter(8);
  pruefe('0x7E Bild 8 $07', K.zelle(c, r) === 0x07, K.zelle(c, r));
}
pruefe('Level 1 hat 19x 0x00', b00.length === 19);
pruefe('Level 1 hat 4x 0x03', b03.length === 4);

/* $3489: Stern setzt $A271=4/$A272=64; $5D39 zaehlt 1088 Bilder. */
{
  lade(1);
  K.ohneObjekte();
  K.setze(1000, 400);
  K.gibItem(4);
  for (let i = 0; i < 17; i++) K.schritt(T());
  K.setze(1000, 400);
  const st = K.schritt(T());
  pruefe('Stern setzt 1088 Bilder', st.unverwundbar > 1000, st.unverwundbar);
}

/* ---------- 4. Laeufer und Flieger ---------- */
for (const [n, kind, versatz] of [[1, 1, 0], [1, 9, 0], [2, 32, 0], [2, 33, 0], [7, 77, 0], [18, 91, 80]]) {
  lade(n);
  const o = K.state().objekte.find(x => x.kind === kind && !x.tot);
  pruefe('Laeufer ' + kind + ' vorhanden L' + n, !!o);
  if (!o) continue;
  pruefe('Laeufer ' + kind + ' Hoehenversatz ' + versatz, o.yVersatz === versatz, o.yVersatz);
}
lade(1);
K.setze(400, 480);
let lauf = null;
for (let i = 0; i < 80; i++) {
  const st = K.schritt(T());
  lauf = st.objekte.find(o => o.kind === 9 && o.aktiv && !o.tot);
  if (lauf) break;
}
pruefe('Laeufer 9 wird aktiv', !!lauf);
if (lauf) {
  const x0 = lauf.x, y0 = lauf.y;
  for (let i = 0; i < 40; i++) K.schritt(T());
  const st = K.state();
  const o = st.objekte.find(x => x.kind === 9 && x.aktiv && !x.tot);
  pruefe('Laeufer 9 laeuft horizontal', !!o && o.x < x0, o && { x0, x: o.x });
  pruefe('Laeufer 9 haelt Bodenhoehe', !!o && o.y === y0, o && { y0, y: o.y });
  pruefe('Laeufer 9 bleibt im Bild', !!o && o.x > st.cam.x - 176 && o.x < st.cam.x + 176,
    o && { x: o.x, cam: st.cam.x });
}

lade(2);
const fl = K.state().objekte.find(o => o.kind === 31);
pruefe('Flieger 0x1F ohne Bodenanker', !!fl && fl.yVersatz === 0, fl && fl.yVersatz);
K.setze(700, 400);
let fst = K.state();
const fys = new Set();
for (let i = 0; i < 100; i++) {
  fst = K.schritt(T());
  const q = fst.objekte.find(o => o.kind === 31 && o.aktiv && !o.tot);
  if (q) fys.add(q.y);
}
pruefe('Flieger 0x1F fliegt eigenen Hoehenzyklus', fys.size > 1, [...fys].slice(0, 10));

/* ---------- 5. Bewegungsroutinen aus Bank 22 (Phase 91) ---------- */
function beobachte(level, kind, bilder) {
  lade(level);
  const liste = K.state().objekte.filter(o => o.kind === kind);
  if (!liste.length) return null;
  const roh = liste[0];
  K.setze(roh.x - 40, roh.y - 28);
  const ys = [];
  for (let i = 0; i < bilder; i++) {
    const st = K.schritt(T());
    const q = st.objekte.find(o => o.kind === kind && o.aktiv && !o.tot);
    ys.push(q ? Math.round(q.y) : null);
  }
  return { y0: roh.y, ys };
}

/* $58541: 32 px hoch (1 px/Bild), 48 Bilder offen, 32 zurueck, 32 Ruhe. */
{
  const m = beobachte(5, 13, 150);
  pruefe('Art 13 vorhanden L5', !!m);
  if (m) {
    const hoch = m.ys.indexOf(m.y0 - 32);
    pruefe('Art 13 steigt 32 px', hoch >= 30 && hoch <= 34, hoch);
    pruefe('Art 13 haelt 48 Bilder', m.ys.slice(hoch, hoch + 46).every(y => y === m.y0 - 32));
    pruefe('Art 13 kehrt zurueck', m.ys.slice(hoch + 48, hoch + 84).some(y => y === m.y0));
    pruefe('Art 13 ruht 32 Bilder', m.ys.slice(hoch + 80, hoch + 112).every(y => y === m.y0));
  }
}

/* $59E06: 48 px, 1 px je zwei Bilder, 16 Takte Pause, dann zurueck. */
for (const [level, kind] of [[15, 7], [8, 95]]) {
  const m = beobachte(level, kind, 280);
  pruefe('Vertikalschweber vorhanden L' + level + ' Art ' + kind, !!m);
  if (m) {
    const oben = m.ys.indexOf(m.y0 - 48);
    pruefe('Art ' + kind + ' steigt 48 px', oben >= 95 && oben <= 99, oben);
    pruefe('Art ' + kind + ' haelt 16 Takte',
      m.ys.slice(oben, oben + 31).every(y => y === m.y0 - 48));
    pruefe('Art ' + kind + ' sinkt wieder',
      m.ys.slice(oben + 32, oben + 132).some(y => y === m.y0));
  }
}

/* Art 25 teilt die Item-Pose $4758 mit 18/19 und steht deshalb still. */
{
  const m = beobachte(12, 25, 60);
  pruefe('Art 25 vorhanden L12', !!m);
  if (m) pruefe('Art 25 steht still', m.ys.every(y => y === null || y === m.y0), m.ys.slice(0, 10));
}

/* ---------- 6. Weitere Bank-22-Routinen (Phase 92) ---------- */
function stelle(level, kind, dx, dy, xWahl) {
  lade(level);
  const liste = K.state().objekte.filter(o => o.kind === kind);
  if (!liste.length) return null;
  const roh = liste.find(o => o.x === xWahl) || liste[0];
  K.setze(roh.x + dx, roh.y + dy);
  for (let i = 0; i < 100; i++) {
    const st = K.schritt(T());
    const q = st.objekte.find(o => o.kind === kind && o.aktiv && !o.tot);
    if (q) return { y0: roh.y, x0: q.x, q };
  }
  return null;
}

/* $59545 Boo: steht, solange Mario hinsieht; verfolgt, wenn er wegschaut. */
{
  const a = stelle(7, 77, -40, -20);
  pruefe('Boo vorhanden L7', !!a);
  if (a) {
    const xs = [];
    for (let i = 0; i < 16; i++) {
      const st = K.schritt(T({ right: true }));
      const q = st.objekte.find(o => o.kind === 77 && o.aktiv && !o.tot);
      xs.push(q ? q.x : null);
    }
    pruefe('Boo steht bei Blickkontakt', xs.every(x => x === xs[0]), xs.slice(0, 6));
    const vor = K.state().objekte.find(o => o.kind === 77 && o.aktiv);
    for (let i = 0; i < 24; i++) K.schritt(T({ left: true }));
    const nach = K.state().objekte.find(o => o.kind === 77 && o.aktiv);
    pruefe('Boo verfolgt bei weggeschaut', !!vor && !!nach && nach.x < vor.x,
      vor && nach && [vor.x, nach.x]);
  }
}

/* ---------- Phase 93: Plattformen 40/41/47/97 ----------
   $58BBA/$58BCB (40/41) und $58E12 (47/97). Geprueft wird, dass Mario auf
   der Oberkante steht, jedes Bild mit demselben dy mitgeht und dabei kein
   Leben verliert (Kontakt $20/$24 traegt, statt zu schaden). Art 41 und 97
   brauchen den QS-Haken, weil ihre Kamera-Y im Nachbau nicht zur Levelstelle
   passt; 40 und 47 laufen ohne Haken im normalen Fenster. */
function plattformLauf(level, art, qs, bilder) {
  const s0 = lade(level);
  const roh = s0.objekte.find(o => o.kind === art);
  if (!roh) return null;
  const oben = roh.y + roh.box.y;
  if (qs) { K.kameraQS(roh.x - 80, oben - 40); K.aktiviereQS(art, 0); }
  K.setze(roh.x, oben - 44);
  const lebenVor = K.state().leben;
  let maxAbw = 0, weg = false, letzteOben = oben;
  for (let i = 0; i < bilder; i++) {
    K.schritt(T());
    const st = K.state();
    const q = st.objekte.find(o => o.kind === art);
    if (!q || !q.aktiv) { weg = true; break; }
    const top = q.y + q.box.y;
    letzteOben = top;
    maxAbw = Math.max(maxAbw, Math.abs((st.y + 44) - top));
  }
  const st = K.state();
  return { oben, top: letzteOben, maxAbw, weg, leben: st.leben, lebenVor, y: st.y };
}
{
  const a = plattformLauf(5, 40, false, 40);
  pruefe('Art 40 vorhanden L5', !!a);
  if (a) {
    pruefe('Art 40 traegt Mario (max 1 px Abweichung)', !a.weg && a.maxAbw <= 1, a.maxAbw);
    pruefe('Art 40: 20 hoch und 20 zurueck', !a.weg && Math.abs(a.top - a.oben) <= 1, [a.oben, a.top]);
    pruefe('Art 40 schadet nicht', a.leben === a.lebenVor, a.leben);
  }
  const b = plattformLauf(5, 41, true, 30);
  pruefe('Art 41 vorhanden L5', !!b);
  if (b) {
    pruefe('Art 41 traegt Mario (max 1 px Abweichung)', !b.weg && b.maxAbw <= 1, b.maxAbw);
    pruefe('Art 41 steigt 30 px', !b.weg && Math.abs((b.oben - b.top) - 30) <= 1, [b.oben, b.top]);
    pruefe('Art 41 schadet nicht', b.leben === b.lebenVor, b.leben);
  }
  const c = plattformLauf(16, 47, false, 40);
  pruefe('Art 47 vorhanden L16', !!c);
  if (c) {
    pruefe('Art 47 traegt Mario (max 1 px Abweichung)', !c.weg && c.maxAbw <= 1, c.maxAbw);
    /* Zustand 3 (Warten) erkennt den Fahrgast erst im zweiten Bild; danach
       1 px je Bild. In 40 Bildern also 38 px. */
    pruefe('Art 47 steigt 38 px (2 Bilder Anlauf)', !c.weg && Math.abs((c.oben - c.top) - 38) <= 1, [c.oben, c.top]);
    pruefe('Art 47 schadet nicht', c.leben === c.lebenVor, c.leben);
  }
  const d = plattformLauf(25, 97, true, 30);
  pruefe('Art 97 vorhanden L25', !!d);
  if (d) {
    pruefe('Art 97 traegt Mario (max 1 px Abweichung)', !d.weg && d.maxAbw <= 1, d.maxAbw);
    pruefe('Art 97 steigt 30 px', !d.weg && Math.abs((d.oben - d.top) - 30) <= 1, [d.oben, d.top]);
    pruefe('Art 97 schadet nicht', d.leben === d.lebenVor, d.leben);
  }
}

/* $58E12 Absteigen (Art 47 und 97): nach dem Verlassen 16 Bilder Verzoegerung,
   dann 1 px/Bild zurueck bis zur Starthoehe, dort bleibt die Plattform; ein
   neuer Fahrgast startet den Aufstieg erneut. Der Test haelt das Objekt mit
   `aktiviereQS` im Speicher; ohne den Haken raeumt $42D5 es beim Wegsetzen ab
   und es startet neu auf der Levelposition. */
function plattformAbfahrt(level, art) {
  lade(level);
  K.aktiviereQS(art, 0);
  const roh = K.state().objekte.filter(o => o.kind === art)[0];
  if (!roh) return null;
  const xFix = roh.x, oben0 = roh.y + roh.box.y;
  const hol = () => K.state().objekte.find(o => o.kind === art && o.x === xFix);
  K.setze(xFix, oben0 - 44);
  for (let i = 0; i < 20; i++) K.schritt(T());
  const p = hol();
  const obenLos = p.y + p.box.y;
  K.setze(xFix - 60, K.state().y);   // Mario verlaesst die Plattform seitlich
  const reihe = [];
  for (let i = 0; i < 60; i++) { K.schritt(T()); reihe.push(hol().y + hol().box.y); }
  const still = reihe.findIndex(v => v !== obenLos);
  const frei = K.state().plattform;
  /* Neuer Fahrgast: Aufstieg muss wieder beginnen. Mario wird jedes Bild auf
     die Oberkante gesetzt, weil L25 Mondphysik hat und ihn sonst hochzieht. */
  /* In L25 landet Mario beim Verlassen auf einer Tuer ($80). Solange der
     Tuerobergang laeuft, ruht die Objektschleife; erst danach neu aufsetzen. */
  for (let i = 0; i < 150 && K.state().uebergang; i++) K.schritt(T());
  const obenUnten = hol().y + hol().box.y;
  for (let i = 0; i < 10; i++) {
    const q = hol();
    K.setze(xFix, q.y + q.box.y - 44);
    K.schritt(T());
  }
  const wieder = hol();
  return { oben0, obenLos, reihe, still, frei, obenUnten,
    wiederOben: wieder.y + wieder.box.y, wiederLeg: wieder.rsLeg, wiederZ: wieder.rsZustand };
}
for (const [level, art] of [[16, 47], [25, 97]]) {
  const a = plattformAbfahrt(level, art);
  pruefe('Art ' + art + ' fuer den Abstieg vorhanden L' + level, !!a);
  if (a) {
    pruefe('Art ' + art + ' steigt vor dem Absteigen', a.obenLos <= a.oben0 - 15,
      [a.oben0, a.obenLos]);
    pruefe('Art ' + art + ' wartet 16 Bilder nach dem Verlassen', a.still === 16, a.still);
    pruefe('Art ' + art + ' sinkt 1 px je Bild', a.reihe[a.still] === a.obenLos + 1 &&
      a.reihe.slice(a.still).every((v, i, arr) => i === 0 || v === arr[i - 1] + 1 ||
        v === arr[arr.length - 1]),
      a.reihe.slice(a.still, a.still + 10));
    pruefe('Art ' + art + ' endet auf der Starthoehe',
      Math.abs(a.reihe[a.reihe.length - 1] - a.oben0) <= 1, [a.oben0, a.reihe[a.reihe.length - 1]]);
    pruefe('Art ' + art + ' bleibt unten stehen',
      a.reihe.slice(-10).every(v => v === a.reihe[a.reihe.length - 1]), a.reihe.slice(-10));
    pruefe('Art ' + art + ' traegt nach dem Verlassen nicht mehr', a.frei === null, a.frei);
    pruefe('Art ' + art + ' steigt mit neuem Fahrgast wieder',
      a.wiederOben <= a.obenUnten - 6 && (a.wiederZ === 1 || a.wiederZ === 2),
      [a.obenUnten, a.wiederOben, a.wiederZ, a.wiederLeg]);
  }
}

/* $5945A Landing-Walker (Art 66, L4): faellt bis zum Grund, laeuft dann
   1 px je 2 Bilder im geteilten Koerper $582FB und dreht an Wand/Kante. */
{
  const a = stelle(4, 66, -60, 20, 2088);
  pruefe('Art 66 vorhanden L4', !!a);
  if (a) {
    const finde = st => st.objekte.find(o => o.kind === 66 && o.aktiv && !o.tot && o.x > 2000);
    /* erst den Fall bis y 240 abwarten ($5B451 bis zum Grund) */
    let q = null;
    for (let i = 0; i < 40 && !q; i++) {
      K.schritt(T());
      const p = finde(K.state());
      if (p && (p.lwZustand === 1 || p.lwZustand === 2) && Math.abs(p.y - 240) <= 1) q = p;
    }
    pruefe('Art 66 erreicht den Grund', !!q, q && q.y);
    if (q) {
      /* $5B3C6: Mario links von der Figur -> Zustand 1. */
      pruefe('Art 66 landet mit Zustand 1 (Mario links)', q.lwZustand === 1, q.lwZustand);
      let letzte = q.x, rueck = 0, yFehler = 0;
      const x0 = q.x, lebenVor = K.state().leben;
      for (let i = 0; i < 40; i++) {
        K.schritt(T());
        const p = finde(K.state());
        if (!p) { yFehler = 99; break; }
        if (p.x > letzte + 1) rueck++;
        letzte = p.x;
        if (Math.abs(p.y - 240) > 1) yFehler++;
      }
      pruefe('Art 66 laeuft nach links', letzte <= x0 - 4, [x0, letzte]);
      pruefe('Art 66 springt nicht zurueck', rueck === 0, rueck);
      pruefe('Art 66 haelt den Grund', yFehler === 0, yFehler);
      pruefe('Art 66 schadet beim Stehen nicht', K.state().leben === lebenVor);
    }
  }
}

/* $5B3C6: Mario rechts von der Figur -> Zustand 2, Lauf nach rechts. */
{
  const a = stelle(4, 66, 40, 100, 2088);
  pruefe('Art 66 fuer Rechtslauf vorhanden L4', !!a);
  if (a) {
    const finde = st => st.objekte.find(o => o.kind === 66 && o.aktiv && !o.tot && o.x > 2000);
    let q = null;
    for (let i = 0; i < 40 && !q; i++) {
      K.schritt(T());
      const p = finde(K.state());
      if (p && (p.lwZustand === 1 || p.lwZustand === 2) && Math.abs(p.y - 240) <= 1) q = p;
    }
    pruefe('Art 66 erreicht den Grund (Mario rechts)', !!q, q && q.y);
    if (q) {
      pruefe('Art 66 landet mit Zustand 2 (Mario rechts)', q.lwZustand === 2, q.lwZustand);
      const x0 = q.x;
      for (let i = 0; i < 20; i++) K.schritt(T());
      const p = finde(K.state());
      pruefe('Art 66 laeuft nach rechts', !!p && p.x >= x0 + 4, p && [x0, p.x]);
    }
  }
}

/* $5934A Emergence-Tracker (Art 62, L4): acht Startoffsets aus $59082/$5908A,
   48 Slotbilder Zustand 3 (= 96 Bilder), 48 Slotbilder Zustand 4, danach
   Verfolgung mit Tempo 3 - |dy| aus $59125. Der Slot laeuft nur in jedem
   zweiten Bild, darum sind alle Zeiten Bildzahlen des Spiels. */
function p62Hol() { return K.state().objekte.find(o => o.kind === 62 && o.y0 === 448); }
{
  /* Alle acht Offsets: die Richtung kommt im Original aus rDIV & 7, an
     Bildgrenzen ist rDIV dort immer gerade. Der QS-Haken erzwingt jede
     Richtung einzeln. */
  const P62Y = [4, -20, -32, 40, 28, 16, -44, -8];
  const P62X = [0, -16, 24, -24, 32, -40, -16, 40];
  const fehler = [];
  for (let n = 0; n < 8; n++) {
    lade(4);
    K.setze(3210, 420);
    K.p62RichtungQS(n);
    K.aktiviereQS(62, 2);
    let q = null;
    for (let i = 0; i < 6 && !q; i++) {
      K.schritt(T());
      const p = p62Hol();
      if (p && p.p62Zustand === 3) q = p;
    }
    if (!q || q.p62Richtung !== n || q.x - 3296 !== P62X[n] ||
        q.y - 448 !== P62Y[n] || q.p62Timer !== 48)
      fehler.push([n, q && q.p62Richtung, q && q.x - 3296, q && q.y - 448, q && q.p62Timer]);
  }
  pruefe('Art 62: alle acht Startoffsets', fehler.length === 0, fehler);
}
{
  /* Zustandsdauern und Ruhe: Zustand 3 und 4 bewegen nichts. */
  lade(4);
  K.setze(3210, 420);
  K.aktiviereQS(62, 2);
  let z3 = 0, z4 = 0, bewegt = 0, q0 = null;
  for (let i = 0; i < 200; i++) {
    K.schritt(T());
    const p = p62Hol();
    if (!p) break;
    if (p.p62Zustand === 3) {
      if (!q0) q0 = p;
      z3++;
      if (p.x !== q0.x || p.y !== q0.y) bewegt++;
    } else if (p.p62Zustand === 4) z4++;
  }
  pruefe('Art 62: Zustand 3 dauert 96 Bilder', z3 === 96, z3);
  pruefe('Art 62: Zustand 4 dauert 96 Bilder', z4 === 96, z4);
  pruefe('Art 62 steht in Zustand 3 und 4 still', bewegt === 0, bewegt);
  const p = p62Hol();
  pruefe('Art 62 verfolgt nach Zustand 4', !!p && (p.p62Zustand === 1 || p.p62Zustand === 2),
    p && p.p62Zustand);
}
{
  /* Verfolgung: Stufe +-1 je Takt, dy aus $59125, x um 3 - |dy|, danach
     Blick zu Mario. Mario steht unter der Figur und wird nicht verletzt. */
  lade(4);
  K.setze(3140, 468);
  K.setOptionen({ unverwundbar: true });
  K.aktiviereQS(62, 2);
  let p = null, legStart = -1, yStart = 0;
  for (let i = 0; i < 220; i++) {
    K.schritt(T());
    const q = p62Hol();
    if (q && (q.p62Zustand === 1 || q.p62Zustand === 2)) {
      p = q; legStart = q.p62Leg; yStart = q.y;
      break;
    }
  }
  pruefe('Art 62 beginnt die Verfolgung auf Stufe 8', legStart === 8, legStart);
  for (let i = 0; i < 64; i++) K.schritt(T());
  p = p62Hol();
  pruefe('Art 62 steigt auf Stufe 16 (Mario unten)', p.p62Leg === 16, p.p62Leg);
  pruefe('Art 62 sinkt 3 px je 4 Bilder', p.y >= yStart + 24, [yStart, p.y]);
  const yUnter = p.y, xUnter = p.x;
  /* Mario bleibt ueber der Figur: Stufe faellt auf 0, y muss sinken. */
  for (let i = 0; i < 80; i++) {
    const q = p62Hol();
    K.setze(q.x - 20, q.y - 60);
    K.schritt(T());
  }
  p = p62Hol();
  pruefe('Art 62 steigt bei Mario oben wieder', p.p62Leg <= 2 && p.y < yUnter,
    [p.p62Leg, p.y, yUnter]);
  pruefe('Art 62 laeuft in Zustand 1 nach links', p.x <= xUnter, [xUnter, p.x]);
  K.setOptionen({ unverwundbar: false });
}
{
  /* Kontakt 0 in Zustand 0/3/4: Mario im Objekt verliert kein Leben. */
  lade(4);
  K.aktiviereQS(62, 2);
  K.schritt(T());
  const lebenVor = K.state().leben;
  for (let i = 0; i < 60; i++) {
    K.schritt(T());
    const p = p62Hol();
    K.setze(p.x, p.y - 20);
  }
  pruefe('Art 62 schadet in Zustand 3 nicht', K.state().leben === lebenVor,
    [lebenVor, K.state().leben]);
}

/* ---------- Phase 95: Level 11+ (65, 77, 87) und Art 102 ---------- */
/* $5A30E horizontal_pacer (T2 Art 65, L11): Kontakt $48, Spanne 56,
   Nachladen 112, 1 px je Slotbild = 0,5 px/Bild, am Legende Zustand ^= 3. */
{
  lade(11);
  K.setOptionen({ unverwundbar: true });
  const o0 = K.state().objekte.filter(o => o.kind === 65)[0];
  pruefe('Art 65 vorhanden L11', !!o0);
  const x0 = o0.x, y0 = o0.y;
  K.kameraQS(x0 - 80, y0 - 40);
  K.aktiviereQS(65, 0);
  const hol = () => K.state().objekte.find(o => o.kind === 65 && o.aktiv && !o.tot);
  const mit = () => { const q = hol(); if (q) K.setze(q.x - 60, y0 - 8); return q; };
  /* Der Slot laeuft nur in jedem zweiten Bild; der erste Aufruf richtet ein. */
  mit(); K.schritt(T()); K.schritt(T()); let q = mit();
  pruefe('Art 65 startet mit Spanne 56 nach links', q.hpZustand === 1 && q.hpSpanne === 56,
    [q.hpZustand, q.hpSpanne]);
  let n = 0;
  while (q && q.hpZustand === 1 && n < 400) { K.schritt(T()); q = mit(); n++; }
  pruefe('Art 65 dreht nach 56 px und laedt 112 nach',
    q.hpZustand === 2 && q.hpSpanne === 112 && q.x === x0 - 56 && n <= 120,
    [q.hpZustand, q.hpSpanne, q.x - x0, n]);
  n = 0;
  while (q && q.hpZustand === 2 && n < 400) { K.schritt(T()); q = mit(); n++; }
  pruefe('Art 65 laeuft 112 px zurueck und dreht wieder',
    q.hpZustand === 1 && q.x === x0 + 56 && n <= 232, [q.hpZustand, q.x - x0, n]);
}
/* $5A773 cannon_ant (T2 Art 77, L12/L19): Budget 24, Lauf 0,5 px/Bild,
   Zielphase 16 (Sprite $93/$94), Schuss, Erholung 32, dann Richtung ^= 3. */
{
  lade(12);
  K.setOptionen({ unverwundbar: true });
  const o0 = K.state().objekte.filter(o => o.kind === 77)[0];
  pruefe('Art 77 vorhanden L12', !!o0);
  const x0 = o0.x, y0 = o0.y;
  K.kameraQS(x0 - 80, y0 - 40);
  K.aktiviereQS(77, 0);
  const hol = () => K.state().objekte.find(o => o.kind === 77 && o.aktiv && !o.tot);
  const mit = () => { const q = hol(); if (q) K.setze(q.x + 60, y0 - 8); return q; };
  mit(); K.schritt(T()); K.schritt(T()); let q = mit();
  pruefe('Art 77 startet nach rechts mit Budget 24', q.caZustand === 2 && q.caBudget === 24,
    [q.caZustand, q.caBudget]);
  let n = 0;
  while (q && q.caZustand !== 3 && n < 200) { K.schritt(T()); q = mit(); n++; }
  pruefe('Art 77 laeuft 24 px in 48 Bildern', n >= 46 && n <= 50 && q.x === x0 + 24, [n, q.x - x0]);
  pruefe('Art 77 zielt 16 Bilder', q.caZustand === 3 && q.caTimer === 16, [q.caZustand, q.caTimer]);
  n = 0;
  while (q && q.caZustand !== 4 && n < 100) { K.schritt(T()); q = mit(); n++; }
  pruefe('Art 77 feuert nach 32 Bildern Zielen', n >= 30 && n <= 34 && q.caTimer === 32, [n, q.caTimer]);
  n = 0;
  while (q && (q.caZustand === 4) && n < 100) { K.schritt(T()); q = mit(); n++; }
  pruefe('Art 77 dreht nach 32 Bildern Erholung mit Budget 48',
    q.caZustand === 1 && q.caBudget === 48 && q.x === x0 + 24, [q.caZustand, q.caBudget, q.x - x0]);
}
/* $5AA71 waiting_bobber (T2 Art 87, L18): Zustand 3 mit Stufe 8 wartet auf
   Mario unter 32 px, dann 8 px auf und ab, 0,5 px/Bild. */
{
  lade(18);
  K.setOptionen({ unverwundbar: true });
  const o0 = K.state().objekte.filter(o => o.kind === 87)[0];
  pruefe('Art 87 vorhanden L18', !!o0);
  const x0 = o0.x, y0 = o0.y;
  K.kameraQS(x0 - 80, y0 - 40);
  K.aktiviereQS(87, 0);
  const hol = () => K.state().objekte.find(o => o.kind === 87 && o.aktiv && !o.tot);
  const mit = dx => { const q = hol(); if (q) K.setze(q.x + dx, y0 - 8); return q; };
  mit(80); K.schritt(T()); K.schritt(T()); let q = mit(80);
  pruefe('Art 87 wartet mit Stufe 8', q.wbZustand === 3 && q.wbLeg === 8, [q.wbZustand, q.wbLeg]);
  let ruhig = true;
  for (let i = 0; i < 40; i++) { K.schritt(T()); q = mit(80); if (q.y !== y0 || q.wbZustand !== 3) ruhig = false; }
  pruefe('Art 87 steht bei Mario ausser Reichweite still', ruhig);
  let oben = y0, unten = y0, z1 = false, z2 = false;
  for (let i = 0; i < 120; i++) {
    K.schritt(T()); q = mit(20);
    oben = Math.min(oben, q.y); unten = Math.max(unten, q.y);
    if (q.wbZustand === 1) z1 = true;
    if (q.wbZustand === 2) z2 = true;
  }
  pruefe('Art 87 steigt 8 px auf und faellt 8 px', oben === y0 - 8 && unten === y0,
    [oben - y0, unten - y0]);
  pruefe('Art 87 wechselt zwischen Zustand 1 und 2', z1 && z2, [z1, z2]);
}
/* $5AC3C proximity_dropper (T2 Art 102, L25): Zustand 3 wartet auf Mario
   unter 48 px, Zustand 1 faellt auf $7488 + 1, Zustand 2 steigt 1 px je
   Slotbild bis zur Decke 32 px ueber dem Anker, dann zurueck in 3. */
{
  lade(25);
  K.setOptionen({ unverwundbar: true });
  const o0 = K.state().objekte.filter(o => o.kind === 102)[0];
  pruefe('Art 102 vorhanden L25', !!o0);
  const x0 = o0.x, y0 = o0.y;
  K.kameraQS(x0 - 80, y0 - 40);
  K.aktiviereQS(102, 0);
  const hol = () => K.state().objekte.find(o => o.kind === 102 && o.aktiv && !o.tot);
  const mit = dx => { const q = hol(); if (q) K.setze(q.x + dx, y0 - 8); return q; };
  mit(60); K.schritt(T()); K.schritt(T()); let q = mit(60);
  pruefe('Art 102 wartet in Zustand 3', q.pdZustand === 3, q.pdZustand);
  let ruhig = true;
  for (let i = 0; i < 40; i++) { K.schritt(T()); q = mit(60); if (q.y !== y0 || q.pdZustand !== 3) ruhig = false; }
  pruefe('Art 102 steht bei Mario ausser Reichweite still', ruhig);
  let tief = y0;
  for (let i = 0; i < 100 && q.pdZustand === 3; i++) { K.schritt(T()); q = mit(40); }
  pruefe('Art 102 faellt bei Mario unter 48 px', q.pdZustand === 1, q.pdZustand);
  let gefallen = false, gestiegen = false, zurueck = false, hoch = y0;
  for (let i = 0; i < 300; i++) {
    K.schritt(T()); q = mit(40);
    tief = Math.max(tief, q.y);
    if (q.pdZustand === 2) { gestiegen = true; hoch = Math.min(hoch, q.y); }
    if (q.pdZustand === 3 && tief > y0 + 40) { zurueck = true; break; }
  }
  gefallen = tief > y0 + 40;
  pruefe('Art 102 faellt ueber 40 px tief', gefallen, tief - y0);
  pruefe('Art 102 steigt wieder', gestiegen && hoch < tief, [gestiegen, hoch, tief]);
  pruefe('Art 102 kehrt in Zustand 3 zurueck', zurueck, [zurueck, q.pdZustand]);
  pruefe('Art 102 stoppt 32 px unter dem Anker an der Decke', hoch >= y0 - 40 && hoch <= y0,
    hoch - y0);
}
/* $584CB pipe_bobber (T2 Art 66, L23/L24): gleicher Handler wie L11, kein
   Levelzweig im Original. 32 px ab, 32 px auf, 24 Bilder Ruhe. */
{
  lade(23);
  K.setOptionen({ unverwundbar: true });
  const o0 = K.state().objekte.filter(o => o.kind === 66)[0];
  pruefe('Art 66 vorhanden L23', !!o0);
  const y0 = o0.y, x0 = o0.x;
  K.kameraQS(x0 - 80, y0 - 40);
  K.aktiviereQS(66, 0);
  const hol = () => K.state().objekte.find(o => o.kind === 66 && o.aktiv && !o.tot);
  const mit = () => { const q = hol(); if (q) K.setze(q.x + 40, y0 - 40); return q; };
  mit();
  let tief = y0, hoch = y0, xs = true;
  for (let i = 0; i < 200; i++) {
    K.schritt(T()); const q = mit();
    tief = Math.max(tief, q.y); hoch = Math.min(hoch, q.y);
    if (q.x !== x0) xs = false;
  }
  pruefe('Art 66 sinkt 32 px in L23', tief - y0 >= 30 && tief - y0 <= 32, tief - y0);
  pruefe('Art 66 kommt auf die Starthoehe zurueck', hoch === y0, hoch - y0);
  pruefe('Art 66 bleibt in L23 am Rohr', xs);
}

/* ---------- Phase 95: Grafik von Art 53/62 in Level 1-10 ($C0B1) ---------- */
/* Eintrag 108 ist in der Modus-A-Tabelle leer; der Leveldatensatz fuehrt ihn
   nur als Platzhalter. Zustand 3 wechselt 108/109 (8 Bilder), Zustand 4
   wechselt 112/113 (Art 62) bzw. 110/111 (Art 53) alle 4 Bilder. */
const P62_S109 = [[-8, -8, 227, 0], [-8, 0, 227, 32]];
const P62_S112 = [[-24, -5, 176, 0], [-16, -8, 185, 0], [-16, 0, 186, 0], [-8, -8, 187, 0], [-8, 0, 188, 0]];
const P62_S113 = [[-24, -5, 176, 0], [-16, -8, 189, 0], [-16, 0, 190, 0], [-8, -8, 191, 0], [-8, 0, 192, 0]];
const P62_S110 = [[-24, -5, 176, 0], [-16, -8, 177, 0], [-16, 0, 178, 0], [-8, -8, 179, 0], [-8, 0, 180, 0]];
const P62_S111 = [[-24, -5, 176, 0], [-16, -8, 181, 0], [-16, 0, 182, 0], [-8, -8, 183, 0], [-8, 0, 184, 0]];
{
  lade(4);
  K.setOptionen({ unverwundbar: true });
  K.kameraQS(3210, 420);
  K.setze(3210, 420);
  K.aktiviereQS(62, 2);
  const hol = () => K.state().objekte.find(o => o.kind === 62 && o.aktiv && !o.tot);
  const gesehen = new Set();
  let falsch = [];
  for (let i = 0; i < 120; i++) {
    K.schritt(T());
    const q = hol();
    if (!q) { falsch.push(['weg', i]); break; }
    gesehen.add(q.sprite);
    if (q.p62Zustand === 3) {
      if (q.sprite === 108 && q.teile.length !== 0) falsch.push(['108', q.teile.length]);
      if (q.sprite === 109 && JSON.stringify(q.teile) !== JSON.stringify(P62_S109)) falsch.push(['109', q.teile]);
      if (q.sprite !== 108 && q.sprite !== 109) falsch.push(['sprite3', q.sprite]);
    }
  }
  pruefe('Art 62 in L4 wechselt in Zustand 3 nur 108/109', falsch.length === 0, falsch.slice(0, 3));
  pruefe('Art 62 zeigt in L4 beide Zustand-3-Bilder', gesehen.has(108) && gesehen.has(109), [...gesehen]);
  const q = hol();
  pruefe('Art 62 wechselt nach 96 Bildern in Zustand 4', !!q && q.p62Zustand === 4, q && q.p62Zustand);
  pruefe('Art 62 nutzt in Zustand 4 Sprite 112/113', !!q && (q.sprite === 112 || q.sprite === 113), q && q.sprite);
  const liste = q && q.sprite === 112 ? P62_S112 : P62_S113;
  pruefe('Art 62 zeichnet in Zustand 4 die 5 Teile aus $C0B1',
    !!q && JSON.stringify(q.teile) === JSON.stringify(liste), q && q.teile);
  pruefe('Art 62 hat in Zustand 4 die neue Box 16 x 24',
    !!q && q.box.x === -8 && q.box.w === 16 && q.box.h === 24, q && q.box);
  K.setOptionen({ unverwundbar: false });
}
{
  /* Art 53 in L4 (Muster "Laeufer"): darf nicht laufen, sondern taucht auf. */
  lade(4);
  K.setOptionen({ unverwundbar: true });
  K.kameraQS(3010, 400);
  K.setze(3010, 420);
  K.aktiviereQS(53, 4);
  const hol = () => K.state().objekte.find(o => o.kind === 53 && o.aktiv && !o.tot && o.x > 2900);
  hol();
  K.schritt(T()); K.schritt(T());
  let q = hol();
  const x0 = q && q.x, y0 = q && q.y;
  let bewegt = 0, spr = new Set();
  for (let i = 0; i < 40; i++) {
    K.schritt(T());
    q = hol();
    if (!q) break;
    spr.add(q.sprite);
    if (q.p62Zustand === 3 && (q.x !== x0 || q.y !== y0)) bewegt++;
  }
  pruefe('Art 53 steht in Zustand 3 still', bewegt === 0, bewegt);
  pruefe('Art 53 nutzt in L4 die Bilder 108/109', spr.has(108) || spr.has(109), [...spr]);
  let vier = null;
  for (let i = 0; i < 80; i++) {
    K.schritt(T()); q = hol();
    if (q && q.p62Zustand === 4) { vier = q; break; }
  }
  pruefe('Art 53 geht nach 48 Bildern in Zustand 4', !!vier, q && q.p62Zustand);
  pruefe('Art 53 nutzt in Zustand 4 Sprite 110/111', !!vier && (vier.sprite === 110 || vier.sprite === 111),
    vier && vier.sprite);
  const liste = vier && vier.sprite === 110 ? P62_S110 : P62_S111;
  pruefe('Art 53 zeichnet die 5 Teile aus $C0B1',
    !!vier && JSON.stringify(vier.teile) === JSON.stringify(liste), vier && vier.teile);
  K.setOptionen({ unverwundbar: false });
}

/* $5B28C Floater (T2 Art 95): 18 Schritte, 32 px, dann zurueck. */
{
  const a = stelle(20, 95, -80, 20);
  pruefe('Art 95 vorhanden L20', !!a);
  if (a) {
    const yStart = a.q.y;
    for (let i = 0; i < 18; i++) K.schritt(T());
    const q = K.state().objekte.find(o => o.kind === 95 && o.aktiv && !o.tot);
    pruefe('Art 95 schwebt 32 px nach links', !!q && q.x <= a.q.x - 27, q && q.x);
    pruefe('Art 95 haelt seine Hoehe', !!q && q.y === yStart, q && q.y);
  }
}

/* $59AAD Blink-Drifter (Art 87): 1 px X je 2 Bilder, Y auf der Kurve. */
{
  const a = stelle(9, 87, -60, 20);
  pruefe('Art 87 vorhanden L9', !!a);
  if (a) {
    const x0 = a.q.x, yStart = a.q.y;
    for (let i = 0; i < 30; i++) K.schritt(T());
    const q = K.state().objekte.find(o => o.kind === 87 && o.aktiv && !o.tot);
    pruefe('Art 87 laeuft links', !!q && q.x <= x0 - 14, q && [x0, q.x]);
    pruefe('Art 87 sinkt auf der Kurve', !!q && q.y > yStart && q.y <= yStart + 24,
      q && [yStart, q.y]);
  }
}

/* $584CB Rohr-Piranha (unten): 32 px, 0,5 px/Bild, 32 zurueck, 24 Ruhe. */
for (const [level, kind, xWahl] of [[5, 7, 800], [23, 66]]) {
  const a = stelle(level, kind, -100, 60, xWahl);
  pruefe('Rohr-Piranha vorhanden L' + level + ' Art ' + kind, !!a);
  if (a) {
    /* 10 Bilder nach der Aktivierung: 1 px je 2 Bilder = 5 px. */
    for (let i = 0; i < 10; i++) K.schritt(T());
    const q = K.state().objekte.find(o => o.kind === kind && o.aktiv && !o.tot);
    pruefe('Art ' + kind + ' faehrt aus (0,5 px/Bild)',
      !!q && q.y >= a.y0 + 4 && q.y <= a.y0 + 6, q && q.y);
  }
}

/* Art 80 ($5A992) ist umgesetzt, aber das einzige Levelobjekt (L11, y 176)
   wird vom Aktivfenster sofort wieder entfernt; im Test nicht messbar. */

/* ---------- Phase 97: Rueckweg durch die Roehre (ROM $1600/$11C0/$1114) ---------- */
function rohrRueckweg() {
  lade(1);
  K.setze(1464, 550);                 // im Geheimraum unter der Roehrenmuendung
  K.kameraQS(1408, 584);
  K.schritt(T());
  let st = K.schritt(T({ up: true }));
  pruefe('Aufwaertsfahrt startet an $0A/$0B', st.a221 === 0x20, st.a221);
  let n = 0;
  while (st.a221 && n < 400) { st = K.schritt(T()); n++; }
  pruefe('Aufwaertsfahrt endet', st.a221 === 0, st.a221);
  pruefe('Mario verlaesst den Geheimraum nach oben', st.y <= 440, st.y);
  pruefe('Bild folgt der Ausfahrt', st.cam.y <= 470, st.cam.y);
}
rohrRueckweg();

/* Abwaertsfahrt aus dem Hauptlevel muss weiter funktionieren. */
function rohrHinweg() {
  lade(1);
  K.setze(1464, 436);                 // auf der oberen Muendung (Zeile 29)
  K.kameraQS(1408, 448);
  K.schritt(T());
  let st = K.schritt(T({ down: true }));
  pruefe('Abwaertsfahrt startet an $08/$09', st.a221 === 16, st.a221);
  for (let i = 0; i < 200; i++) st = K.schritt(T());
  pruefe('Mario landet im Geheimraum', st.y >= 600, st.y);
}
rohrHinweg();

/* ---------- Phase 107: Ausgang des Geheimraums und Kamera ----------
   Eingangsroehre L01: Spalten 71/72, Mündung Rasterzeile 28 (x 1136..1167).
   Ausgangsroehre: Spalten 91/92 (x 1456..1487), Rand $0A/$0B in Zeile 37,
   haengt von der Decke des Raums (Boden y 640). Die Ränder beider Roehren
   sind $0A/$0B; der Rand der Eingangsroehre liegt in Zeile 33 (y 528), also
   oberhalb der Raumdecke, und ist im Raum nicht erreichbar. */
const bildX107 = s => Math.round(s.x - (s.cam.x - 80));
function raumBetreten() {
  lade(1);
  K.kameraQS(1072, 448);
  K.setze(1144, 404);
  let st = K.schritt(T());
  for (let i = 0; i < 20 && st.a221 !== 1; i++) st = K.schritt(T());
  pruefe('Raum: Eingangsroehre erkannt (a221 1)', st.a221 === 1, st.a221);
  for (let i = 0; i < 4; i++) st = K.schritt(T({ down: true }));
  pruefe('Raum: Abwaertsfahrt startet', st.a221 === 16, st.a221);
  for (let i = 0; i < 200; i++) st = K.schritt(T());
  return st;
}
const r107 = raumBetreten();
pruefe('Raum: Mario landet auf dem Raumfboden', r107.y >= 600 && r107.boden, [r107.y, r107.boden]);
pruefe('Raum: Kamera folgt nach unten', r107.cam.y >= 580, r107.cam.y);
pruefe('Raum: Eingangsrand in Zeile 33 (nicht erreichbar)',
  (K.blockId(1144, 550) & 0xFE) === 0x0A && (K.blockId(1464, 600) & 0xFE) === 0x0A,
  [K.blockId(1144, 550).toString(16), K.blockId(1464, 600).toString(16)]);

/* Der erste Rand (Eingangsroehre) loest am Raumfboden nicht aus. */
function randUnten(x, y) {
  lade(1);
  K.kameraQS(x - 44, 584);
  K.setze(x, y);
  let st = K.schritt(T());
  for (let i = 0; i < 30; i++) st = K.schritt(T({ up: true }));
  return st;
}
const unten1144 = randUnten(1144, 600);
pruefe('Raum: Eingangsrand loest am Boden nicht aus', unten1144.a221 === 0, unten1144.a221);
const unten1466 = randUnten(1466, 600);
pruefe('Raum: Ausgangsrand loest am Boden nicht aus', unten1466.a221 === 0, unten1466.a221);

/* Sprung unter die Ausgangsroehre + Hoch: Fahrt nach oben bis zum Hauptlevel. */
function raumVerlassen() {
  const st0 = raumBetreten();
  let st = st0;
  while (st.x < 1462) st = K.schritt(T({ right: true }));
  for (let i = 0; i < 10; i++) st = K.schritt(T());
  const xStart = st.x;
  let start = -1;
  for (let i = 0; i < 120; i++) {
    st = K.schritt(T({ jump: i < 30, up: true }));
    if (start < 0 && st.a221 === 0x20) start = i;
    if (start >= 0 && st.a221 === 0) break;
  }
  return { st, xStart, start };
}
const v107 = raumVerlassen();
pruefe('Raum: Ausgangsroehre startet die Aufwaertsfahrt', v107.start >= 0, v107.start);
pruefe('Raum: Mario verlaesst den Raum nach oben', v107.st.y <= 460, v107.st.y);
pruefe('Raum: Kamera folgt nach oben', v107.st.cam.y <= 480, v107.st.cam.y);
pruefe('Raum: Rueckkehr an derselben Stelle', Math.abs(v107.st.x - v107.xStart) <= 8, [v107.xStart, v107.st.x]);
/* Phase 108: ROM L01 im Emulator 3x gemessen (echte Tasten: Sprung unter den
   Rand, Oben halten). Ausfahrt endet bei y 436 auf der Muendung, camY 442,
   also Bild-Y 72 (y - cam + 78); danach steht Mario auf $08/$09 (a221 1). */
pruefe('Raum: Bild steht nach der Ausfahrt wie im ROM (camY = y + 6)',
  nah(v107.st.cam.y, v107.st.y + 6, 1), [v107.st.y, v107.st.cam.y]);
const n107 = (() => { const s = v107.st; for (let i = 0; i < 100; i++) K.schritt(T()); return K.state(); })();
pruefe('Raum: Mario bleibt nach der Ausfahrt sichtbar',
  n107.boden && bildX107(n107) > 0 && bildX107(n107) < 240, [bildX107(n107), n107.boden]);
pruefe('Raum: Rueckkehr auf der Muendung wie im ROM (y 436, a221 1)',
  n107.y === 436 && n107.a221 === 1, [n107.y, n107.a221]);
pruefe('Raum: Rueckkehr im Hauptlevel', n107.level === 1, n107.level);
pruefe('Raum: Bild bleibt nach der Ausfahrt oben (camY 448 statt 466)',
  n107.cam.y <= 448, n107.cam.y);
/* Kamera nach links im Hauptlevel: Band 96, Mario bleibt im Bild. */
const l107 = (() => {
  lade(1); K.kameraQS(1256, 448); K.setze(1300, 440);
  let st = K.schritt(T());
  const bx = [];
  for (let i = 0; i < 140; i++) { st = K.schritt(T({ left: true })); bx.push(bildX107(st)); }
  return { st, bx };
})();
pruefe('Kamera links: Mario bleibt im Band (max 100)',
  Math.max(...l107.bx.slice(-40)) <= 100, Math.max(...l107.bx.slice(-40)));
pruefe('Kamera links: Mario bleibt im Bild', Math.min(...l107.bx) > 40 && Math.max(...l107.bx) < 240,
  [Math.min(...l107.bx), Math.max(...l107.bx)]);
/* An der linken Wand stand Mario still: die Kamera darf nicht weiterlaufen. */
const w107 = (() => {
  lade(1); K.kameraQS(1256, 448); K.setze(1300, 440);
  let st = K.schritt(T());
  for (let i = 0; i < 60; i++) st = K.schritt(T({ left: true }));
  const camVor = st.cam.x, xVor = st.x;
  for (let i = 0; i < 60; i++) st = K.schritt(T({ left: true }));
  return { camVor, xVor, st };
})();
pruefe('Kamera links an der Wand: Bild-X bleibt im Band',
  Math.abs(w107.st.x - w107.xVor) < 4 && bildX107(w107.st) <= 97,
  [w107.xVor, w107.st.x, Math.round(w107.st.cam.x), bildX107(w107.st)]);

/* ---------- Phase 99: Art 17 (dritter Gegner L1) ist harmlos ----------
   ROM $4712 (Bank 22) ist der Handler von Art 17 und Art 21. Emulator L1:
   Mario springt in das Objekt bei 680/440, power bleibt 0, kein Tod, der
   Slot steht unveraendert (+$17 = 0). */
function art17Test() {
  lade(1);
  const o = D.level['1'].objekte.find(x => x.kind === 17);
  K.kameraQS(o.x - 80, o.y);
  K.setPower(0);
  let st = K.schritt(T());
  const vor = st;
  K.setze(o.x - 12, o.y - 28);
  for (let i = 0; i < 20; i++) st = K.schritt(T());
  const p = st.objekte.find(x => x.kind === 17);
  pruefe('Art 17 L1 ist Pilz-Pose', !!p && p.klasse === 'pose' && p.art === 'pilz', p && [p.klasse, p.art]);
  pruefe('Art 17 nimmt kein Leben', st.leben === vor.leben, [vor.leben, st.leben]);
  pruefe('Art 17 macht keinen Schaden', st.tot === 0 && st.power === 0, [st.tot, st.power]);
  pruefe('Art 17 ist vor dem Stoss unsichtbar', !!p && p.versteckt === true, p && p.versteckt);
  pruefe('Art 17 bleibt an seiner Blockposition', !!p && p.x === 680 && p.y === 440, p && [p.x, p.y]);
}
art17Test();

/* Gegenprobe: ein echter Gegner (Art 9) schadet weiterhin. */
function gegnerSchadet() {
  lade(1);
  const o = D.level['1'].objekte.find(x => x.kind === 9);
  K.kameraQS(o.x - 80, o.y - 20);
  K.setPower(1);
  let st = K.schritt(T());
  const powerVor = st.power;
  K.setze(o.x - 8, o.y - 28);
  for (let i = 0; i < 20; i++) st = K.schritt(T());
  pruefe('Art 9 zieht weiterhin einen Zustand ab',
    st.power < powerVor || st.leben < 3, [powerVor, st.power, st.leben]);
}
gegnerSchadet();

/* ---------- Phase 100: Blockstoss besiegt die Schildkroete (L01) ----------
   ROM $2F72 setzt Bit 5 von +$17 bei jedem Objekt im Stossfenster (16 px
   senkrecht, 20 px waagerecht um die getroffene Zelle). Gemessen L01:
   Ziegel 576..608, Koopa Art 1 auf y 448 -> Art 2, y 448 -> 424. */
function stossLauf(x, y) {
  lade(1);
  K.kameraQS(x - 60, 440);
  let st = K.schritt(T());
  K.setze(x, 440);
  for (let i = 0; i < 40; i++) st = K.schritt(T());   // landen
  const stand = Math.round(st.y);
  for (let i = 0; i < 30; i++) st = K.schritt(T({ jump: true }));
  return { st, stand };
}
const s100 = stossLauf(584, 440);
const koopa = s100.st.objekte.find(o => o.kind0 === 1 || o.kind === 1 || o.kind === 2);
pruefe('Blockstoss: Koopa steht unter dem Ziegel', !!koopa && Math.abs(koopa.x0 - 584) < 24, koopa && koopa.x0);
pruefe('Blockstoss macht aus Art 1 die Panzerform Art 2', !!koopa && koopa.kind === 2, koopa && koopa.kind);
pruefe('Blockstoss laesst den Panzer aufsteigen',
  !!koopa && koopa.y < 448, koopa && Math.round(koopa.y));
pruefe('Blockstoss verletzt Mario nicht', s100.st.tot === 0 && s100.st.power === 0,
  [s100.st.tot, s100.st.power]);
/* Gegenprobe: derselbe Ziegel ohne Gegner darueber (Panzer ist weg). */
let st2 = s100.st;
for (let i = 0; i < 120; i++) st2 = K.schritt(T());
const panzerWeg = st2.objekte.filter(o => o.kind === 2 && !o.tot).length === 0;
pruefe('Panzer verschwindet nach dem Bogen', panzerWeg);
/* Der 0x01-Block bei x 672 traegt nur den Pilz (Art 17, Deko) – der Stoss
   darf ihn nicht anfassen (keine kuenstliche Reichweite). */
/* Phase 100: Fragezeichenblock -> Pilz (Art 17). ROM L01: +$12 $80 -> $81,
   y 440 -> 456 -> 448, dann 0,5 px/Bild nach rechts, Fall auf den Boden und
   beim Aufnehmen Mario gross (+$A26C = 1, +$A216 = 1). */
function pilzSequenz() {
  lade(1);
  K.kameraQS(600, 440);
  let st = K.schritt(T());
  const vor = st.objekte.find(o => o.kind === 17);
  K.setze(668, 440);
  for (let i = 0; i < 40; i++) st = K.schritt(T());
  for (let i = 0; i < 26; i++) st = K.schritt(T({ jump: true }));
  return { st, vor };
}
const q = pilzSequenz();
const qp = q.st.objekte.find(o => o.kind === 17);
pruefe('Pilz ist vor dem Stoss versteckt', !!q.vor && q.vor.versteckt === true, q.vor && q.vor.versteckt);
pruefe('Fragezeichenblock gibt den Pilz frei', !!qp && qp.versteckt === false, qp && qp.versteckt);
pruefe('Pilz steht danach auf dem Block', !!qp && qp.y === qp.y0 + 8, qp && [qp.y0, qp.y]);
pruefe('Pilz bleibt Art 17', !!qp && qp.kind === 17, qp && qp.kind);
pruefe('Pilzblock gibt keine Muenze', q.st.muenzen === 0, q.st.muenzen);
pruefe('Pilz verletzt Mario nicht', q.st.tot === 0 && q.st.power === 0, [q.st.tot, q.st.power]);
let stP = q.st;
const px0 = qp.x;
for (let i = 0; i < 140; i++) stP = K.schritt(T());
const pp = stP.objekte.find(o => o.kind === 17);
pruefe('Pilz laeuft nach rechts', !!pp && pp.x > px0 + 40, pp && [Math.round(px0), Math.round(pp.x)]);
/* Phase 102: Tempo im festen 60-Hz-Schritt (Original: x 681 -> 707 in 54
   Bildern = 0,48 px je Bild; Nachbau 0,5 px je Bild). */
pruefe('Pilz laeuft 0,5 px je Bild', !!pp && Math.abs((pp.x - px0) - 70) <= 1,
  pp && [Math.round(px0), Math.round(pp.x), pp.x - px0]);
pruefe('Pilz faellt auf den Boden', !!pp && pp.y === 496, pp && pp.y);
for (let i = 0; i < 60; i++) stP = K.schritt(T());
const pp2 = stP.objekte.find(o => o.kind === 17);
pruefe('Pilz bleibt auf dem Boden (kein Durchfallen)', !!pp2 && pp2.y === 496, pp2 && pp2.y);
if (pp2) {
  K.setze(Math.round(pp2.x) - 4, pp2.y - 24);
  for (let i = 0; i < 8; i++) stP = K.schritt(T());
}
pruefe('Pilz macht Mario gross', stP.power === 1, stP.power);
/* Tod: Mario faellt ins Leere und kommt klein wieder (ROM $A216 = 0). */
K.setze(4008, 700);
let stT = stP;
for (let i = 0; i < 400; i++) stT = K.schritt(T());
pruefe('Tod setzt Mario wieder auf klein', stT.power === 0, stT.power);
pruefe('Pilz ist nach der Aufnahme weg',
  !stP.objekte.some(o => o.kind === 17 && !o.tot), stP.objekte.filter(o => o.kind === 17).length);

/* Phase 161: Seitenkontakt zur Schildkroete kostet Mario den Zustand, der
   Koopa bleibt stehen (vorher wurde er zum Panzer und Mario blieb heil). */
function seitenKontakt() {
  lade(1);
  K.kameraQS(520, 440);
  let st = K.schritt(T());
  K.setze(566, 440);
  for (let i = 0; i < 16; i++) st = K.schritt(T());
  return st;
}
const s102 = seitenKontakt();
const k2 = s102.objekte.find(o => o.kind <= 2);
pruefe('Seitenkontakt laesst den Koopa stehen', !!k2 && k2.kind === 1, k2 && k2.kind);
pruefe('Seitenkontakt verletzt Mario', s102.tot > 0 || s102.power < 0 || s102.kontakt > 0,
  [s102.tot, s102.power, s102.kontakt]);

/* Phase 103: Art 9 haelt seine Hoehe. Original L01 (Bild 294-400): y bleibt
   496, x laeuft 472 -> 450; keine Schwerkraft. */
function hoeheArt9() {
  lade(1);
  K.kameraQS(400, 440);
  let st = K.schritt(T());
  for (let i = 0; i < 200; i++) st = K.schritt(T());
  return st;
}
const h9 = hoeheArt9();
const a9h = h9.objekte.find(o => o.kind === 9);
pruefe('Art 9 haelt seine Hoehe (y 496)', !!a9h && a9h.y === 496, a9h && a9h.y);
pruefe('Art 9 laeuft dabei nach links', !!a9h && a9h.x < 472, a9h && Math.round(a9h.x));

/* Phase 104: Art 9 faellt, wo kein Grund unter dem Anker liegt. Original
   (PyBoy L01, Slot x 1080/y 464, Bild 903-1109): erst 464 -> 480 in 36
   Bildern, 116 Bilder auf 480, dann 480 -> 496; x laeuft dabei weiter.
   Standkacheln: x 1080 Reihe 30 `$27`, ab x 1040 Reihe 30 `$7a` (Luft). */
function fallArt9() {
  lade(1);
  K.kameraQS(985, 440);
  K.schritt(T());
  const hol = () => K.state().objekte.find(o => o.kind === 9 && Math.abs(o.x0 - 1080) < 8);
  const start = hol();
  const ys = [];
  for (let i = 0; i < 260; i++) {
    K.schritt(T());
    const o = hol();
    if (o) ys.push(Math.round(o.y));
  }
  return { start, ys, ende: hol() };
}
const f9 = fallArt9();
pruefe('Art 9 L1 erscheint in der Luft (y 464)', !!f9.start && f9.start.y === 464, f9.start && f9.start.y);
pruefe('Art 9 L1 faellt auf die Kante y 480', f9.ys.includes(480), Math.max(...f9.ys));
pruefe('Art 9 L1 faellt weiter auf den Boden y 496', !!f9.ende && Math.round(f9.ende.y) === 496,
  f9.ende && Math.round(f9.ende.y));
pruefe('Art 9 L1 bleibt nach der Landung auf 496', f9.ys.slice(-20).every(y => y === 496),
  f9.ys.slice(-3).join(','));
pruefe('Art 9 L1 laeuft beim Fallen weiter nach links', !!f9.ende && f9.ende.x < 1060,
  f9.ende && Math.round(f9.ende.x));

/* Phase 105: Takt der Fallkurve. Original L01: erste Aenderung bei Bild 937
   (464 -> 465), y 480 bei Bild 973 = 36 Bilder spaeter. Der Slot rechnet
   nur jedes 4. Bild. */
const f9aend = [];
for (let i = 1; i < f9.ys.length; i++) if (f9.ys[i] !== f9.ys[i - 1]) f9aend.push(i);
pruefe('Art 9 L1 aendert y nur im 4-Bild-Takt',
  f9aend.every((v, i) => i === 0 || (v - f9aend[i - 1]) % 4 === 0), f9aend.slice(0, 6).join(','));
const f9bis480 = f9aend.find(i => f9.ys[i] === 480);
pruefe('Art 9 L1 braucht 36 Bilder bis y 480', f9bis480 !== undefined && f9bis480 - f9aend[0] === 36,
  f9bis480 !== undefined && f9bis480 - f9aend[0]);

/* Phase 105, Gegenprobe: Art 1 dreht an der Kante um und bleibt auf y 448
   (Original L01: Wendepunkt x 575, y konstant 448). */
lade(1);
K.kameraQS(520, 440);
let s1 = K.schritt(T());
let minx1 = 9999, maxx1 = 0;
const y1 = new Set();
for (let i = 0; i < 400; i++) {
  s1 = K.schritt(T());
  const o = s1.objekte.find(o => o.kind === 1 && Math.abs(o.x0 - 584) < 8);
  if (!o) continue;
  minx1 = Math.min(minx1, o.x); maxx1 = Math.max(maxx1, o.x);
  y1.add(Math.round(o.y));
}
pruefe('Art 1 dreht an der Kante (x 576)', minx1 >= 574 && minx1 <= 578, Math.round(minx1));
pruefe('Art 1 laeuft nach der Drehung zurueck', maxx1 >= 600, Math.round(maxx1));
pruefe('Art 1 bleibt dabei auf y 448', y1.size === 1 && y1.has(448), [...y1].join(','));

/* Phase 106: Art 9 zeichnet die ROM mit Palette OBP1. Beleg: OAM in L01
   (Bild 407, Slot art 9 x 458/y 496) = Attr $10/$30 an allen vier Teilen;
   OBP1 = $38, OBP0 = $D0. Die Teile aus $C0B1 tragen das Bit nicht. */
const saetze9 = [window.ML2Anim.saetze['1']['9'], window.ML2Anim.saetze['2']['9']];
/* Phase 109: die Kopien beginnen bei 300, aber nicht mehr jede Art bei 300/301
   – die Nummern vergibt baue_anim.py je Haelfte der Reihe nach. Deshalb die
   Teile ueber die eigenen Frames der Art holen, nicht ueber eine feste Nummer. */
const teile9 = window.ML2Anim.teile['1'][String(saetze9[0].frames[0])] || [];
const teile9alle = saetze9.flatMap(s => s.frames.map(i => window.ML2Anim.teile['1'][String(i)] ||
  window.ML2Anim.teile['2'][String(i)] || []));
/* Ein Satz, eine Bedingung: Art 9 zeigt auf Kopien ab 300, und die Kopien
   tragen an allen vier Teilen das OBP1-Bit. Getrennte Pruefungen sagten
   dasselbe zweimal. */
pruefe('Art 9 zeichnet mit eigenen OBP1-Teilen (ab 300, Bit $10)',
  saetze9.every(s => s && s.frames.length === 2 && s.frames.every(i => i >= 300)) &&
  teile9alle.length === 4 && teile9alle.every(t => t.length && t.every(p => (p[3] & 0x10) !== 0)),
  [saetze9.map(s => s && s.frames.join('/')).join(' '), teile9.map(t => t[3]).join(',')]);
pruefe('Art 9-Kacheln bleiben 176/177/178/180',
  JSON.stringify(teile9.map(t => t[2])) === JSON.stringify([176, 176, 180, 178]),
  teile9.map(t => t[2]).join(','));
pruefe('Art 59 behaelt die alten Teile (0/1)',
  JSON.stringify(window.ML2Anim.saetze['2']['59'].frames) === JSON.stringify([0, 1]),
  window.ML2Anim.saetze['2']['59'].frames.join('/'));

/* Phase 106: Mario beginnt klein. Neues Spiel und Levelwechsel setzen den
   Zustand auf 0 (Phase 100/101); Pilz und Tod sind oben schon geprueft. */
let s106 = K.init(D.level['1'], D.physik, b64(D.level['1'].raster));
pruefe('Neues Spiel startet klein (power 0)', s106.power === 0, s106.power);
K.setPower(1);
pruefe('Super vor dem Levelwechsel', K.state().power === 1, K.state().power);
let s106b = lade(2);
pruefe('Levelwechsel beginnt wieder klein', s106b.power === 0, s106b.power);

/* Phase 104, Gegenprobe: Art 53 in L4 schwebt (Original y 192 ueber 2400
   Bilder unveraendert, Phase 103) - kein Fallen fuer Flieger. */
lade(4);
K.kameraQS(380, 192);
K.schritt(T());
const fl53 = () => K.state().objekte.find(o => o.kind === 53 && Math.abs(o.x0 - 416) < 8);
const s53 = fl53();
for (let i = 0; i < 200; i++) K.schritt(T());
const e53 = fl53();
pruefe('Art 53 L4 haelt seine Hoehe (y 192, Flieger)', !!s53 && !!e53 && e53.y === 192,
  e53 && e53.y);

/* ---------- Phase 98: alle Roehrenmuendungen in allen Leveln ----------
   Muendungen stehen als Paar $08/$09 (abwaerts) bzw. $0A/$0B (aufwaerts) in
   der Karte. Jede Fahrt muss mit Zustand 16 bzw. $20 starten, mit a221 0
   enden und den Spieler mindestens 16 px bewegen. */
function rohrAlle() {
  const W = 256;
  const istAb = id => id === 0x08 || id === 0x09;
  const istAuf = id => id === 0x0a || id === 0x0b;
  let paare = 0, level = 0;
  for (let n = 1; n <= 32; n++) {
    const ras = b64(D.level[String(n)].raster);
    const H = Math.floor(ras.length / W);
    const funde = [];
    for (let row = 0; row < H; row++) {
      for (let col = 0; col < W - 1; col++) {
        const id = ras[row * W + col], re = ras[row * W + col + 1];
        const art = istAb(id) && istAb(re) ? 'ab' : istAuf(id) && istAuf(re) ? 'auf' : null;
        if (!art) continue;
        const li = col > 0 ? ras[row * W + col - 1] : 0;
        if ((art === 'ab' ? istAb(li) : istAuf(li))) continue;   // zweite Zelle
        funde.push({ art, col, row });
      }
    }
    if (!funde.length) continue;
    level++;
    const falsch = [];
    for (const f of funde) {
      paare++;
      lade(n);
      const x = f.col * 16 + 8, y = f.row * 16 - 28;
      K.kameraQS(x, y);
      K.setze(x, y);
      let st = K.schritt(T());
      const y0 = st.y;
      st = K.schritt(T(f.art === 'ab' ? { down: true } : { up: true }));
      const start = st.a221;
      let i = 0;
      while (st.a221 && i < 600) { st = K.schritt(T()); i++; }
      const soll = f.art === 'ab' ? 16 : 0x20;
      if (start !== soll || st.a221 !== 0 || Math.abs(st.y - y0) < 16) {
        falsch.push(f.art + ' ' + f.col + ',' + f.row + ': start ' + start + ', dy ' + (st.y - y0));
      }
    }
    pruefe('Roehrenfahrten L' + n, falsch.length === 0, falsch);
  }
  pruefe('Roehren in 15 Leveln', level === 15, level);
  pruefe('85 Muendungspaare', paare === 85, paare);
}
rohrAlle();

/* Seitenrohr L08 (Spalte 126, Reihe 18; Phase 8: Zustand 3 ab y=257). */
function rohrSeite() {
  lade(8);
  K.kameraQS(2004, 256);
  K.setze(2004, 256);
  K.schritt(T());
  let st = K.schritt(T({ right: true }));
  pruefe('Seitenrohr wird erkannt (a221 3)', st.a221 === 3, st.a221);
  const x0 = st.x;
  let i = 0;
  while (st.a221 && i < 200) { st = K.schritt(T({ right: true })); i++; }
  pruefe('Seitenfahrt endet', st.a221 === 0, st.a221);
  pruefe('Seitenfahrt geht nach rechts', st.x - x0 >= 32, st.x - x0);
}
rohrSeite();

/* ---------- Phase 97: Glocke (Art 23) und Wiedereinstieg ---------- */
function glockenTest() {
  lade(1);
  K.kameraQS(2792, 448);
  K.setze(2792, 404);                 // in der Glocke
  let st = K.schritt(T());
  const cp = st.checkpoint;
  pruefe('Glocke setzt Wiedereinstieg', !!cp && Math.abs(cp.x - 2796) <= 8 && Math.abs(cp.y - 452) <= 8, cp);
  pruefe('Glocke meldet sich', st.meldungen.includes('glocke'), st.meldungen);
  /* Phase 161: die Glocke bleibt stehen und schwingt aus. */
  const gl = K.state().objekte.find(o => o.kind === 23);
  pruefe('Glocke bleibt nach dem Kontakt', !!gl && !gl.tot, gl && gl.tot);
  pruefe('Glocke schwingt nach', !!gl && gl.schwing > 60, gl && gl.schwing);
  pruefe('Glocke zieht kein Leben ab', st.leben === 3 && st.power === 0, [st.leben, st.power]);
  /* Tod: Sturz ins Leere, dann Wiedereinstieg pruefen. */
  K.setze(4080, 760);
  let tot = false, r = st;
  for (let i = 0; i < 600; i++) {
    r = K.schritt(T());
    if (r.tot) tot = true;
    if (tot && !r.tot) break;
  }
  pruefe('Tod nach dem Sturz', tot);
  pruefe('Neustart an der Glocke', !!cp && Math.abs(r.x - cp.x) <= 4 && Math.abs(r.y - cp.y) <= 4, [r.x, r.y]);
  /* Phase 161: die gelaeutete Glocke bleibt auch nach einem Tod stehen. */
  pruefe('Glocke bleibt nach dem Tod stehen',
    K.state().objekte.filter(o => o.kind === 23 && !o.tot).length === 1);
}
glockenTest();

/* Ohne Glocke beginnt der Neustart am Levelanfang. */
function todOhneGlocke() {
  lade(1);
  const start = D.level['1'].start;
  K.setze(4080, 760);
  let tot = false, r = null;
  for (let i = 0; i < 600; i++) {
    r = K.schritt(T());
    if (r.tot) tot = true;
    if (tot && !r.tot) break;
  }
  pruefe('Tod ohne Glocke', tot);
  pruefe('Neustart am Levelanfang', Math.abs(r.x - start[0]) <= 4, [r.x, start[0]]);
}
todOhneGlocke();

/* ---------- Phase 97: Item-Posen ($2F72 + $2DC6) ---------- */
function posenTest(kind, erwartung) {
  const pose = D.level['1'].objekte.find(o => o.kind === kind)
    || D.level['3'].objekte.find(o => o.kind === kind);
  if (!pose) { pruefe('Pose Art ' + kind + ' vorhanden', false); return; }
  const lvl = D.level['1'].objekte.includes(pose) ? 1 : 3;
  lade(lvl);
  K.kameraQS(pose.x - 100, pose.y);
  const col = pose.x >> 4, row = pose.y >> 4;
  /* Block eine Reihe unter der Pose (so steht er in allen 70 Leveln), Boden
     vier Reihen tiefer: der Kopfstoss trifft den Block im $2F72-Fenster. */
  K.setzeZelle(col, row + 1, 0x00);
  for (let c = col - 1; c <= col + 1; c++) K.setzeZelle(c, row + 4, 0x27);
  K.setze(col * 16 + 4, (row + 4) * 16 - 28);
  K.schritt(T());
  const vor = K.state().objekte.find(o => o.kind === kind && o.x0 === pose.x && o.y0 === pose.y);
  pruefe('Pose Art ' + kind + ' wartet unsichtbar', !!vor && vor.versteckt === true && vor.klasse === 'pose', vor && vor.klasse);
  let st = null;
  for (let i = 0; i < 30; i++) {
    st = K.schritt(T({ jump: true }));
    if (st.meldungen.includes('block')) break;
  }
  const nach = K.state().objekte.find(o => o.kind === kind && o.x0 === pose.x && o.y0 === pose.y);
  pruefe('Pose Art ' + kind + ' wird freigegeben', !!nach && nach.versteckt === false);
  for (let i = 0; i < 20; i++) K.schritt(T());
  const ruh = K.state().objekte.find(o => o.kind === kind && o.x0 === pose.x && o.y0 === pose.y);
  pruefe('Pose Art ' + kind + ' steigt 8 px auf', !!ruh && ruh.y === pose.y - 8, ruh && ruh.y - pose.y);
  /* Aufnehmen */
  K.setPower(0);
  K.setze(pose.x, pose.y - 8 - 22);
  K.kameraQS(pose.x - 100, pose.y);        // Pose wieder im Aktivfenster
  const a = K.schritt(T());
  if (erwartung === 'power') pruefe('Art ' + kind + ' gibt Zustand 3', a.power === 3, a.power);
  if (erwartung === 'stern') pruefe('Art ' + kind + ' gibt Sternzeit', a.unverwundbar > 0, a.unverwundbar);
  if (erwartung === 'muenze') pruefe('Art ' + kind + ' gibt 80 Muenzen', a.muenzen === 80, a.muenzen);
}
posenTest(18, 'power');
posenTest(20, 'stern');
posenTest(25, 'muenze');

/* Phase 98: $01-Block unter einer Pose gibt keine Muenze.
   ROM $19E5: $A256 gesetzt -> Rueckkehr vor dem Muenzruf $2C7A. */
function poseMuenzeTest() {
  const pose = D.level['1'].objekte.find(o => o.kind === 18);
  lade(1);
  const col = pose.x >> 4, row = pose.y >> 4;
  K.kameraQS(pose.x - 100, pose.y);
  K.setzeZelle(col, row + 1, 0x01);
  for (let c = col - 1; c <= col + 1; c++) K.setzeZelle(c, row + 4, 0x27);
  K.setze(col * 16 + 4, (row + 4) * 16 - 28);
  K.schritt(T());
  const vor = K.state();
  let st = vor;
  for (let i = 0; i < 30; i++) {
    st = K.schritt(T({ jump: true }));
    if (st.meldungen.includes('block')) break;
  }
  pruefe('0x01 unter Pose meldet Block', st.meldungen.includes('block'), st.meldungen);
  pruefe('0x01 unter Pose gibt keine Muenze', st.muenzen === vor.muenzen,
    [vor.muenzen, st.muenzen]);
  const p = st.objekte.find(o => o.kind === 18 && o.x0 === pose.x && o.y0 === pose.y);
  pruefe('Pose wird trotzdem frei', !!p && p.versteckt === false, p && p.versteckt);
}
poseMuenzeTest();

/* Gegenprobe: derselbe Block am selben Platz, aber ohne Pose im Level. */
function muenzeOhnePose() {
  const os = D.level['1'].objekte;
  const pose = os.find(o => o.kind === 18);
  const idx = os.indexOf(pose);
  os.splice(idx, 1);
  lade(1);
  const col = pose.x >> 4, row = pose.y >> 4;
  K.kameraQS(pose.x - 100, pose.y);
  K.setzeZelle(col, row + 1, 0x01);
  for (let c = col - 1; c <= col + 1; c++) K.setzeZelle(c, row + 4, 0x27);
  K.setze(col * 16 + 4, (row + 4) * 16 - 28);
  K.schritt(T());
  const vor = K.state();
  let st = vor;
  for (let i = 0; i < 30; i++) {
    st = K.schritt(T({ jump: true }));
    if (st.meldungen.includes('muenze') || st.meldungen.includes('block')) break;
  }
  pruefe('0x01 ohne Pose gibt eine Muenze', st.muenzen === vor.muenzen + 1,
    [vor.muenzen, st.muenzen]);
  os.splice(idx, 0, pose);
}
muenzeOhnePose();

/* ---------- Ausgabe ---------- */
if (fehler.length) {
  console.error('FEHLER (' + fehler.length + '), bestanden: ' + ok);
  for (const f of fehler) console.error(' - ' + f);
  process.exit(1);
}
console.log('Alle ' + ok + ' Pruefungen bestanden.');
