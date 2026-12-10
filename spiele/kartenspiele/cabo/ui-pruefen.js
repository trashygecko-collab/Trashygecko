/* Bedienprüfung der neuen Cabo-Seite.
   Voraussetzung: ein statischer Server auf 127.0.0.1:8098 im Ordner spiele/
   und Playwright (npm i playwright oder NODE_PATH auf eine Installation).
   Aufruf: BASE=http://127.0.0.1:8098 node ui-pruefen.js */
const { chromium } = require("playwright");
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || "http://127.0.0.1:8098";
const URL = BASE + "/kartenspiele/cabo/cabo.html";
let gut = 0, schlecht = 0;
function pruefe(name, bed, info) {
  if (bed) { gut++; return; }
  schlecht++;
  console.log("FEHLT: " + name + (info ? " [" + info + "]" : ""));
}
async function mass(p) {
  return p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth }));
}
async function klick(p, text) {
  await p.locator("#knoepfe button", { hasText: text }).first().click();
}
async function warteAufMich(p, ms) {
  const ende = Date.now() + (ms || 30000);
  while (Date.now() < ende) {
    const neu = p.locator("#naechsteRunde");
    if (await neu.count() && await neu.isVisible().catch(() => false)) { await neu.click(); await warte(350); continue; }
    const t = await p.locator("#hinweis").textContent().catch(() => "");
    if (t.includes("Du bist dran")) return true;
    await warte(150);
  }
  return false;
}
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const fehler = [];
  p.on("pageerror", (e) => fehler.push(String(e).slice(0, 140)));
  await p.goto(URL, { waitUntil: "load" });
  pruefe("Startbildschirm", await p.locator("#start").isVisible());
  let m = await mass(p);
  pruefe("kein Scrollen beim Start", m.sh <= m.ih && m.sw <= m.iw, JSON.stringify(m));
  await p.locator('#wahlSpieler button[data-n="3"]').click();
  await p.click("#los");
  await warte(300);
  pruefe("vier Plätze", (await p.locator("#meine .platz").count()) === 4);
  for (let i = 0; i < 2; i++) {
    await p.locator("#meine .platz").nth(i).click();
    await warte(180);
    pruefe("Anschau-Blatt " + (i + 1), await p.locator("#blatt").isVisible());
    pruefe("Anschau-Wert sichtbar", (await p.locator("#blatt .zeigeWert").count()) === 1);
    await p.click("#blattZu");
    await warte(180);
    pruefe("eigene Werte nach Blick " + (i + 1) + " verdeckt", (await p.locator("#meine .wert").count()) === 0);
  }
  pruefe("zwei gemerkt-Marker", (await p.locator("#meine .marke").count()) === 2);
  const arien = await p.locator("#meine .platz").evaluateAll(ns => ns.map(n => n.getAttribute("aria-label") || ""));
  pruefe("eigene aria ohne Wert", arien.every(a => !a.includes("Wert")));
  const gegnerText = await p.locator("#gegner .mini").allTextContents();
  pruefe("Gegnerkarten ohne Zahl", gegnerText.every(t => t.trim() === ""));
  const dran = await warteAufMich(p);
  pruefe("Mensch ist am Zug", dran);
  m = await mass(p);
  pruefe("kein Scrollen im Zug", m.sh <= m.ih && m.sw <= m.iw, JSON.stringify(m));
  if (dran) {
    await klick(p, "Ziehen");
    await warte(250);
    pruefe("gezogene Karte sichtbar", (await p.locator("#gezogenChip").textContent()).includes("Gezogen"));
    await klick(p, "Tauschen");
    await warte(150);
    pruefe("Tausch-Aufforderung", (await p.locator("#hinweis").textContent()).includes("ersetzen"));
    await klick(p, "Abbrechen");
    await warte(150);
    await klick(p, "Satz");
    await warte(150);
    await p.locator("#meine .platz").nth(0).click();
    await p.locator("#meine .platz").nth(1).click();
    await warte(150);
    pruefe("Satz mit zwei Karten", (await p.locator("#knoepfe .gold").first().textContent()).includes("2"));
    await klick(p, "Abbrechen");
    await warte(150);
    await klick(p, "Abwerfen");
    await warte(300);
  }
  const dran2 = await warteAufMich(p);
  if (dran2) {
    const ablage = p.locator("#knoepfe button", { hasText: "Ablage nehmen" });
    if (await ablage.count() && await ablage.first().isEnabled()) {
      await ablage.first().click();
      await warte(250);
      pruefe("Satz auch nach Ablage nehmen", (await p.locator("#knoepfe button", { hasText: "Satz" }).count()) > 0);
      pruefe("Zurücklegen möglich", (await p.locator("#knoepfe button", { hasText: "Zurücklegen" }).count()) > 0);
      await klick(p, "Zurücklegen");
    }
  }
  pruefe("keine Seitenfehler", fehler.length === 0, JSON.stringify(fehler));

  /* Mausziehen mit echten Zeigerereignissen (eigene Seite, kein Touch):
     gezogene Karte auf eine eigene Karte und Karte auf Karte im Satzmodus. */
  const maus = await b.newPage({ viewport: { width: 900, height: 900 } });
  const mausFehler = [];
  maus.on("pageerror", (e) => mausFehler.push(String(e).slice(0, 140)));
  await maus.goto(URL, { waitUntil: "load" });
  await warte(400);
  await maus.locator('#wahlSpieler button[data-n="2"]').click().catch(() => {});
  await maus.click("#los");
  await warte(250);
  for (let i = 0; i < 2; i++) {
    await maus.locator("#meine .platz").nth(i).click();
    if (await maus.locator("#blattZu").count()) await maus.click("#blattZu");
    await warte(200);
  }
  await warteAufMich(maus);
  await maus.locator("#knoepfe button", { hasText: "Ziehen" }).first().click();
  await warte(250);
  const chipVor = (await maus.locator("#gezogenChip").textContent()).trim();
  await maus.locator("#gezogenChip").dragTo(maus.locator("#meine .platz").nth(1));
  await warte(300);
  const chipNach = (await maus.locator("#gezogenChip").textContent()).trim();
  const notizA = (await maus.locator("#notiz").textContent()).replace(/\s+/g, " ").trim();
  pruefe("Maus: gezogene Karte landet auf eigener Karte", chipVor.includes("Gezogen") && !chipNach.includes("Gezogen"), notizA);
  await warteAufMich(maus);
  await maus.locator("#knoepfe button", { hasText: "Ziehen" }).first().click();
  await warte(250);
  await maus.locator("#knoepfe button", { hasText: "Satz" }).first().click();
  await warte(200);
  await maus.locator("#meine .platz").nth(0).dragTo(maus.locator("#meine .platz").nth(2));
  await warte(250);
  pruefe("Maus: Karte auf Karte im Satzmodus wählt zwei", (await maus.locator("#meine .platz.gewaehlt").count()) === 2,
    String(await maus.locator("#meine .platz.gewaehlt").count()));
  pruefe("Maus-Prüfung ohne Seitenfehler", mausFehler.length === 0, JSON.stringify(mausFehler));
  await maus.close();

  for (const [w, h] of [[360, 640], [320, 568], [430, 932]]) {
    const q = await b.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    await q.goto(URL, { waitUntil: "load" });
    await warte(200);
    const mm = await mass(q);
    pruefe("kein Scrollen " + w + "x" + h, mm.sh <= mm.ih && mm.sw <= mm.iw, JSON.stringify(mm));
    await q.close();
  }
  await b.close();
  console.log((schlecht ? "ROT" : "GRÜN") + ": " + gut + " Bedienprüfungen bestanden, " + schlecht + " fehlgeschlagen.");
  process.exit(schlecht ? 1 : 0);
})();
