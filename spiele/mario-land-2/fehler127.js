/* Phase 127: Pruefung der drei Spielfehler im echten Browser (Chromium).

   1) Start klein, erster Pilz -> echter grosser Mario (Bild 16x32, kein Weiss).
   2) Kamera beim Vor- und Zuruecklaufen: gleichmaessig, kein Rueckwaertsruck.
   3) Herz (Art 21 und Art 15) wird aufgenommen, auch mit Stern; der Stern
      blockiert andere Items nicht.

   Aufruf: node fehler127.js [Pfad zu mario-land-2.html]
   Bilder: <temp>/bilder/*.png  (Standard: C:/Users/DarkP/Documents/arbeit/temp/phase127/browser)
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/DarkP/Documents/arbeit/node_modules/playwright-core');

const URL = process.argv[2] ||
  'file:///C:/Users/DarkP/Documents/Homepage/spiele/mario-land-2/mario-land-2.html';
const AUS = process.env.BILDER || 'C:/Users/DarkP/Documents/arbeit/temp/phase127/browser';
let fehler = 0;
function pruefe(name, ist, soll) {
  const ok = ist === soll;
  if (!ok) fehler++;
  console.log((ok ? 'OK   ' : 'FEHL ') + name + ': ' + JSON.stringify(ist) +
    (ok ? '' : ' (erwartet ' + JSON.stringify(soll) + ')'));
}

(async () => {
  fs.mkdirSync(AUS, { recursive: true });
  const browser = await chromium.launch({
    headless: true, args: ['--allow-file-access-from-files'],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  const seitenfehler = [];
  page.on('pageerror', e => seitenfehler.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.selectOption('#start-level', '1');
  await page.click('#start-level-knopf');
  await page.waitForTimeout(600);

  const zustand = () => page.evaluate(() => {
    const s = window.TGKern.state();
    return {
      x: s.x, y: s.y, power: s.power, leben: s.leben, unv: s.unverwundbar,
      cam: s.cam.x, camy: s.cam.y, tot: s.tot,
    };
  });
  const bild = async name => {
    await page.locator('#screen').screenshot({ path: path.join(AUS, name) });
  };

  /* ---------- 1: Start klein, Pilz macht gross ---------- */
  let s = await zustand();
  pruefe('Start: kleiner Mario (power 0)', s.power, 0);
  await bild('1-start-klein.png');

  /* Kurzer Weg bis zum Pilzblock bei x 680 (die Gegner bei 472 und 584
     wuerden den kleinen Mario sonst vorher toeten). Ab da echte Tasten. */
  await page.evaluate(() => window.TGKern.setze(600, 420));
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight');
  let frei = false;
  for (let i = 0; i < 30 && !frei; i++) {
    /* Sprungtaste lang halten: das Spiel macht den Sprung hoeher, solange
       sie gedrueckt bleibt (Tippen reicht nicht bis zum Block). */
    await page.keyboard.down('Space');
    await page.waitForTimeout(220);
    await page.keyboard.up('Space');
    await page.waitForTimeout(200);
    frei = await page.evaluate(() => window.TGKern.state().objekte
      .some(o => o.kind === 17 && !o.versteckt));
    s = await zustand();
    if (s.power > 0) break;
  }
  if (!frei && s.power === 0) {
    console.log('     Zustand ohne Pilz: x ' + Math.round(s.x) + ' y ' + Math.round(s.y) +
      ' tot ' + s.tot);
  }
  pruefe('Pilzblock gibt den Pilz frei', frei || s.power > 0, true);
  await page.keyboard.up('ArrowRight');
  /* Der Pilz laeuft nach rechts: stehen bleiben bzw. zurueckgehen und ihn
     aufnehmen. */
  for (let i = 0; i < 20 && s.power === 0; i++) {
    if (i === 6) { await page.keyboard.down('ArrowLeft'); }
    await page.waitForTimeout(250);
    s = await zustand();
  }
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(300);
  s = await zustand();
  pruefe('Nach dem ersten Pilz: power 1', s.power, 1);
  if (s.power > 0) await bild('1-nach-pilz-gross.png');

  /* Bild der Form pruefen: 80x32, kein Weiss, sichtbare Pixel */
  const form = await page.evaluate(async () => {
    const laden = src => new Promise((ok, weg) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => weg(new Error(src));
      i.src = src;
    });
    const b = await laden('tiles/mario_f1.png');
    const c = document.createElement('canvas');
    c.width = b.width; c.height = b.height;
    const g = c.getContext('2d');
    g.drawImage(b, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let weiss = 0, sichtbar = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      sichtbar++;
      if (d[i] > 250 && d[i + 1] > 250 && d[i + 2] > 250) weiss++;
    }
    return { breite: c.width, hoehe: c.height, sichtbar, weiss };
  });
  pruefe('Formbild 16x32-Blatt (80x32)', form.breite + 'x' + form.hoehe, '80x32');
  pruefe('Formbild ohne weisse Pixel', form.weiss, 0);
  pruefe('Formbild hat sichtbare Pixel', form.sichtbar > 300, true);

  /* ---------- 2: Kamera vor und zurueck ---------- */
  await page.evaluate(() => {
    window.__kam = [];
    const id = setInterval(() => {
      try {
        const t = window.TGKern.state();
        window.__kam.push({ x: t.x, cam: t.cam.x });
      } catch (e) { /* egal */ }
      if (window.__kam.length > 900) clearInterval(id);
    }, 8);
    window.__kamId = id;
  });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1600);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(200);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1800);
  await page.keyboard.up('ArrowLeft');
  const kam = await page.evaluate(() => { clearInterval(window.__kamId); return window.__kam; });

  /* Doppelte Abtastungen (gleiches x und cam) entfernen */
  const reihe = [];
  for (const k of kam) {
    const vorher = reihe[reihe.length - 1];
    if (!vorher || Math.round(vorher.x) !== Math.round(k.x) || vorher.cam !== k.cam) reihe.push(k);
  }
  let zurueck = 0, rueckwaerts = 0, zuweit = 0, stehen = 0;
  for (let i = 1; i < reihe.length; i++) {
    const dx = reihe[i].x - reihe[i - 1].x;
    const dc = reihe[i].cam - reihe[i - 1].cam;
    if (dx >= 0) continue;
    zurueck++;
    if (dc > 0) rueckwaerts++;                       // Kamera laeuft rueckwaerts
    if (dc < -3) zuweit++;                           // Sprung groesser als 3 px
    if (dx < 0 && dc === 0) stehen++;                // Mario laeuft, Kamera steht
  }
  const bildX = reihe.slice(-1)[0].x - reihe.slice(-1)[0].cam + 80;
  pruefe('Ruecklauf: Bilder mit Bewegung', zurueck > 20, true);
  pruefe('Ruecklauf: Kamera laeuft nie rueckwaerts', rueckwaerts, 0);
  pruefe('Ruecklauf: kein Sprung groesser 3 px', zuweit, 0);
  pruefe('Ruecklauf: Kamera steht nicht bei laufendem Mario', stehen, 0);
  pruefe('Ruecklauf: Bild-X erreicht das Band 96', bildX >= 95 && bildX <= 97, true);
  console.log('     Ruecklauf: ' + zurueck + ' Bewegungsbilder, Bild-X ' + Math.round(bildX));

  /* ---------- 3: Herz mit und ohne Stern ---------- */
  await page.evaluate(() => window.TGKern.setze(2400, 424));
  await page.waitForTimeout(250);
  let vorher = await zustand();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(300);
  s = await zustand();
  pruefe('Herz Art 21 ohne Stern: Leben +1', s.leben, vorher.leben + 1);
  await bild('3-herz-ohne-stern.png');

  await page.evaluate(() => window.TGKern.gibItem(4));
  await page.waitForTimeout(700);
  s = await zustand();
  pruefe('Stern aufgenommen (unverwundbar)', s.unv > 0, true);
  await bild('3-mit-stern.png');

  await page.evaluate(() => window.TGKern.setze(3160, 470));
  await page.waitForTimeout(250);
  vorher = await zustand();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(300);
  s = await zustand();
  pruefe('Herz Art 15 mit Stern: Leben +1', s.leben, vorher.leben + 1);
  await bild('3-herz-mit-stern.png');

  /* Pilz bei aktivem Stern: Zustand zuruecksetzen, damit die Aufnahme
     eindeutig ist (Super + Pilz bleibt Super). */
  await page.evaluate(() => window.TGKern.setPower(0));
  s = await zustand();
  pruefe('Power fuer die Pilzprobe zurueckgesetzt', s.power, 0);
  await page.evaluate(() => window.TGKern.gibItem(1));
  await page.waitForTimeout(900);
  s = await zustand();
  pruefe('Pilz nach Stern: power 1', s.power, 1);
  pruefe('Stern laeuft nach dem Pilz weiter', s.unv > 0, true);

  pruefe('Keine Seitenfehler', seitenfehler.length, 0);
  if (seitenfehler.length) console.log('     ' + seitenfehler.join(' | '));
  console.log(fehler === 0 ? 'ALLE PRUEFUNGEN BESTANDEN' : fehler + ' FEHLER');
  await browser.close();
  process.exit(fehler === 0 ? 0 : 1);
})().catch(e => { console.error('ABBRUCH ' + e.stack); process.exit(1); });
