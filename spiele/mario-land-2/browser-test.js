/* Browser-Test fuer Mario Land 2 (Phase 126).
   Aufruf: node browser-test.js [url]
   Oeffnet die echte Seite in Chromium, startet Level 1 ueber den Knopf und
   spielt mit echten Tasten: laufen, springen, Block treffen, Gegner
   beruehren. Der Levelausgang wird mit TGKern.setze angesprungen, weil ein
   voller Durchlauf zu lang waere. Braucht playwright-core. */
'use strict';
const path = require('path');

function playwright() {
  try { return require('playwright-core'); }
  catch (e) {
    return require('C:/Users/DarkP/Documents/arbeit/node_modules/playwright-core');
  }
}

const URL = process.argv[2] ||
  'file:///C:/Users/DarkP/Documents/Homepage/spiele/mario-land-2/mario-land-2.html';

(async () => {
  const { chromium } = playwright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  const fehler = [];
  page.on('pageerror', e => fehler.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
  page.on('requestfailed', r => fehler.push('requestfailed: ' + r.url()));

  let ok = 0;
  const rot = [];
  const pruefe = (name, bedingung, detail) => {
    if (bedingung) { ok++; console.log('ok   ' + name); return; }
    rot.push(name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
    console.log('FEHL ' + name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  };
  const z = () => page.evaluate(() => window.MarioLand2.zustand());

  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  pruefe('Seite laedt ohne Fehler', fehler.length === 0, fehler);
  pruefe('Schnittstelle MarioLand2 vorhanden', await page.evaluate(() => !!window.MarioLand2));

  await page.selectOption('#start-level', '1');
  await page.click('#start-level-knopf');
  await page.waitForTimeout(500);
  let s = await z();
  pruefe('Level 1 startet', s.laeuft && s.level === 1, [s.laeuft, s.level]);
  pruefe('Mario steht an der Startposition', s.x === 34 && s.y === 468, [s.x, s.y]);
  pruefe('Spielfeld ist sichtbar', await page.evaluate(() => !document.getElementById('spiel').hidden));

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  s = await z();
  pruefe('Rechts laufen bewegt Mario', s.x > 60, s.x);
  await page.keyboard.down('Space');
  await page.waitForTimeout(200);
  const hoch = (await z()).y;
  await page.keyboard.up('Space');
  await page.waitForTimeout(700);
  s = await z();
  pruefe('Springen hebt Mario', 468 - hoch >= 25, hoch);
  pruefe('Mario landet wieder', s.y === 468, s.y);

  // Block bei x 352 (Spalte 22, Reihe 28): darunter laufen und springen
  await page.keyboard.up('ArrowRight');
  await page.evaluate(() => window.TGKern.setze(344, 468));
  await page.waitForTimeout(200);
  const muenz0 = (await z()).muenzen;
  await page.keyboard.down('Space');
  await page.waitForTimeout(220);
  await page.keyboard.up('Space');
  await page.waitForTimeout(500);
  s = await z();
  pruefe('Blockstoss gibt eine Muenze', s.muenzen === muenz0 + 1, [muenz0, s.muenzen]);

  // Gegner bei x 472 von links anlaufen
  await page.evaluate(() => window.TGKern.setze(400, 468));
  await page.waitForTimeout(200);
  await page.keyboard.down('ArrowRight');
  let tot = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(100);
    const t = await z();
    if (t.leben < 3) { tot = t; break; }
  }
  await page.keyboard.up('ArrowRight');
  pruefe('Gegnerkontakt kostet ein Leben', !!tot && tot.leben === 2, tot && tot.leben);
  await page.waitForTimeout(2500);
  s = await z();
  pruefe('Nach dem Tod beginnt Level 1 neu', s.x === 34 && s.y === 468, [s.x, s.y]);

  // Levelausgang anspringen
  await page.evaluate(() => window.TGKern.setze(4000, 400));
  await page.waitForTimeout(200);
  await page.keyboard.down('ArrowRight');
  let sieg = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(150);
    const t = await z();
    if (t.sieg) { sieg = t; break; }
  }
  await page.keyboard.up('ArrowRight');
  pruefe('Levelausgang wird ausgeloest', !!sieg && sieg.sieg === 'normal', sieg && sieg.sieg);
  pruefe('keine Fehler in der Konsole', fehler.length === 0, fehler);

  await browser.close();
  console.log('');
  if (rot.length) {
    console.log(rot.length + ' Fehler, ' + ok + ' bestanden.');
    process.exit(1);
  }
  console.log('Alle ' + ok + ' Browser-Tests bestanden.');
})().catch(e => { console.error('ABBRUCH ' + e.stack); process.exit(1); });
