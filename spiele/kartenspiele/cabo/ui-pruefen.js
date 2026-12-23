/* Bedien- und Darstellungsprüfung für Cabo (Playwright, echtes Chrome).
   Voraussetzung: statischer Server auf 127.0.0.1:8098 im Ordner spiele/.
   Aufruf: NODE_PATH="…/node_modules" BASE=http://127.0.0.1:8098 node ui-pruefen.js
   Screenshots landen außerhalb des Projekts in caboscreenshot/ (oder SHOT=…). */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || "http://127.0.0.1:8098";
const URL = BASE + "/kartenspiele/cabo/cabo.html";
const SHOT = process.env.SHOT || "C:/Users/DarkP/Documents/arbeit/temp/cabo-ui";
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
let gut = 0, schlecht = 0;
const notizen = [];

function pruefe(name, bed, info) {
  if (bed) { gut++; return true; }
  schlecht++;
  console.log("FEHLT: " + name + (info !== undefined ? " [" + String(info).slice(0, 220) + "]" : ""));
  return false;
}
function info(text) { notizen.push(text); console.log("INFO: " + text); }

async function starteBrowser() {
  const opt = { headless: true, args: ["--disable-gpu"] };
  if (fs.existsSync(CHROME)) opt.executablePath = CHROME;
  return chromium.launch(opt);
}

async function neueSeite(b, w, h, opt = {}) {
  const kontext = await b.newContext({
    viewport: { width: w, height: h },
    isMobile: !!opt.mobile, hasTouch: !!opt.mobile, deviceScaleFactor: 1
  });
  const p = await kontext.newPage();
  p.setDefaultTimeout(6000);
  p._fehler = [];
  p._ctx = kontext;
  p.on("pageerror", (e) => p._fehler.push("pageerror: " + String(e).slice(0, 160)));
  p.on("console", (m) => { if (m.type() === "error") p._fehler.push("console: " + m.text().slice(0, 160)); });
  if (opt.seed !== undefined) {
    await p.addInitScript((seed) => {
      let s = seed >>> 0;
      Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    }, opt.seed);
  }
  await p.goto(URL, { waitUntil: "load" });
  await warte(80);
  return p;
}
async function schliesse(p) { try { await p._ctx.close(); } catch (_) {} }
async function schuss(p, name) {
  fs.mkdirSync(SHOT, { recursive: true });
  await p.screenshot({ path: path.join(SHOT, name + ".png") });
}

async function starteSpiel(p, opt = {}) {
  if (opt.spieler) await p.locator('#wahlSpieler button[data-n="' + opt.spieler + '"]').click();
  if (opt.stufe) await p.locator('#wahlStufe button[data-s="' + opt.stufe + '"]').click();
  if (opt.name) await p.fill("#name", opt.name);
  await p.click("#los");
  await warte(120);
}

async function startMessen(p) {
  return await p.evaluate(() => {
    const b = document.querySelector("#start .blattKarte").getBoundingClientRect();
    const s = document.querySelector("#start .blattKarte");
    const btns = [...document.querySelectorAll("#start button")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.offsetParent !== null; }).map(e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, text: e.textContent.trim(), bottom: r.bottom, right: r.right }; });
    return {
      vw: innerWidth, vh: innerHeight, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth,
      l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height,
      sch: s.scrollHeight, clh: s.clientHeight, btns
    };
  });
}
function pruefeStart(label, m) {
  pruefe(label + " Start: kein Scrollen", m.sh <= m.vh + 1 && m.sw <= m.vw + 1, JSON.stringify(m));
  pruefe(label + " Start: Blatt ganz im Bild", m.l >= -1 && m.t >= -1 && m.r <= m.vw + 1 && m.b <= m.vh + 1, JSON.stringify(m));
  pruefe(label + " Start: Blatt ohne eigenes Scrollen", m.sch <= m.clh + 2, m.sch + " > " + m.clh);
  pruefe(label + " Start: Knöpfe im Bild und groß genug", m.btns.every(x => x.bottom <= m.vh + 1 && x.right <= m.vw + 1 && x.w >= 44 && x.h >= 38), JSON.stringify(m.btns.map(x => x.text + "@" + Math.round(x.w) + "x" + Math.round(x.h) + " r" + Math.round(x.right) + " b" + Math.round(x.bottom))));
}

// Startphase: Karten an ihrem Platz kurz offen, danach wieder verdeckt.
async function schaueStartkarten(p) {
  for (let schutz = 0; schutz < 4; schutz++) {
    const k = p.locator("#meine .karte.platz.waehlbar");
    if (await k.count() === 0) break;
    await k.first().click();
    await warte(90);
  }
  await p.waitForFunction(() => document.querySelectorAll("#meine .karte.platz.offen").length === 0, null, { timeout: 5000 }).catch(() => {});
  await warte(80);
}

async function warteAufMich(p, ms = 20000) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) {
    const erg = p.locator("#naechsteRunde, #neuePartie");
    if (await erg.count() && await erg.first().isVisible().catch(() => false)) return "ergebnis";
    if (await p.locator("#blatt").isVisible().catch(() => false)) {
      const h = ((await p.locator("#blatt h2").textContent().catch(() => "")) || "").trim();
      if (h === "Kein Satz") { await p.click("#blattZu"); await warte(60); continue; }
      return "blatt";
    }
    const hinweis = (await p.locator("#hinweis").textContent().catch(() => "")) || "";
    if (hinweis.includes("zwei deiner Karten") || hinweis.includes("Warte auf die anderen")) {
      await schaueStartkarten(p); await warte(90); continue;
    }
    if (hinweis.includes("Du bist dran")) return "dran";
    await warte(100);
  }
  return "timeout";
}

async function klickText(p, text) {
  const b = p.locator("#knoepfe button", { hasText: text }).first();
  await b.waitFor({ state: "visible", timeout: 4000 });
  if (!(await b.isEnabled())) throw new Error("Knopf ist gesperrt: " + text);
  await b.click();
  await warte(120);
  return b;
}

async function layoutMessen(p) {
  return await p.evaluate(() => {
    const rect = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    const q = (s) => document.querySelector(s);
    const qa = (s) => [...document.querySelectorAll(s)];
    const sichtbar = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const vw = innerWidth, vh = innerHeight;
    const kopf = rect(q("#kopf")), gegner = rect(q("#gegner")), tisch = rect(q("#tisch")), ich = rect(q("#ich")), leiste = rect(q("#leiste"));
    const overflow = [];
    for (const e of qa("#kopf, #kopf *, #gegner, #tisch, #ich, #meine .karte, #gegner .karte, .gegner, #leiste, #knoepfe button")) {
      if (!sichtbar(e)) continue;
      const b = e.getBoundingClientRect();
      if (b.left < -1 || b.top < -1 || b.right > vw + 1 || b.bottom > vh + 1) {
        overflow.push((e.id || e.className || e.tagName) + ":" + [b.left, b.top, b.right, b.bottom].map(x => Math.round(x)).join(","));
      }
    }
    const own = qa("#meine .karte").filter(sichtbar).map(rect);
    const opp = qa("#gegner .karte").filter(sichtbar).map(rect);
    const overlaps = [];
    const schnitt = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) if (schnitt(own[i], own[j])) overlaps.push("eigene " + i + "/" + j);
    for (let i = 0; i < opp.length; i++) for (let j = i + 1; j < opp.length; j++) if (schnitt(opp[i], opp[j])) overlaps.push("gegner " + i + "/" + j);
    const aktionen = qa(".karte.offen .karteAktion").filter(sichtbar).map((a) => {
      const c = a.closest(".karte").getBoundingClientRect();
      const name = a.querySelector(".karteAktionName"), text = a.querySelector(".karteAktionText");
      const nr = name ? name.getBoundingClientRect() : null, tr = text ? text.getBoundingClientRect() : null;
      return {
        name: name ? name.textContent : "", text: text ? text.textContent : "",
        nameSize: name ? parseFloat(getComputedStyle(name).fontSize) : 0,
        textSize: text ? parseFloat(getComputedStyle(text).fontSize) : 0,
        inside: !!(nr && tr && nr.left >= c.left - 1 && nr.right <= c.right + 1 && nr.top >= c.top - 1 && nr.bottom <= c.bottom + 1
          && tr.left >= c.left - 1 && tr.right <= c.right + 1 && tr.top >= c.top - 1 && tr.bottom <= c.bottom + 1)
      };
    });
    const knoepfe = qa("#knoepfe button").filter(sichtbar).map((b) => { const r = rect(b); return { ...r, text: b.textContent.trim(), disabled: b.disabled, schW: b.scrollWidth, clW: b.clientWidth, schH: b.scrollHeight, clH: b.clientHeight }; });
    return {
      vw, vh, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth,
      kopf, gegner, tisch, ich, leiste, own, opp, overlaps, overflow, aktionen, knoepfe,
      luecken: { gegner_tisch: tisch.t - gegner.b, tisch_ich: ich.t - tisch.b, ich_leiste: leiste.t - ich.b },
      knopfOK: knoepfe.every(b => b.schW <= b.clW + 2 && b.schH <= b.clH + 2),
      chip: qa("#gezogenChip .karte").filter(sichtbar).map(rect),
      chipAktion: qa("#gezogenChip .karteAktionName").map(e => e.textContent),
      chipText: qa("#gezogenChip .karteAktionText").map(e => e.textContent)
    };
  });
}

function pruefeLayout(label, m, opt = {}) {
  const mobil = m.vw <= 780;
  if (opt.vw !== undefined) pruefe(label + ": Layoutbreite bleibt " + opt.vw, Math.abs(m.vw - opt.vw) <= 1, "ist " + m.vw);
  if (opt.vh !== undefined) pruefe(label + ": Layouthöhe bleibt " + opt.vh, Math.abs(m.vh - opt.vh) <= 1, "ist " + m.vh);
  pruefe(label + ": kein Dokument-Scrollen", m.sh <= m.vh + 1 && m.sw <= m.vw + 1, JSON.stringify({ sh: m.sh, vh: m.vh, sw: m.sw, vw: m.vw }));
  pruefe(label + ": alle Elemente ganz im Bild", m.overflow.length === 0, m.overflow.join(" | "));
  pruefe(label + ": Reihen überlappen nicht", m.overlaps.length === 0, m.overlaps.join(", "));
  pruefe(label + ": Reihenfolge Kopf–Gegner–Tisch–Ich–Leiste", m.luecken.gegner_tisch >= -1 && m.luecken.tisch_ich >= -1 && m.luecken.ich_leiste >= -1, JSON.stringify(m.luecken));
  pruefe(label + ": Kopf passt", m.kopf.t >= -1 && m.kopf.l >= -1 && m.kopf.r <= m.vw + 1, JSON.stringify(m.kopf));
  const minEigen = opt.minEigen !== undefined ? opt.minEigen : (mobil ? 72 : 100);
  const minGegner = opt.minGegner !== undefined ? opt.minGegner : (mobil ? 40 : 64);
  pruefe(label + ": vier eigene Karten sichtbar", m.own.length === (opt.eigene || 4), "sind " + m.own.length);
  pruefe(label + ": vier Gegnerkarten je Gegner sichtbar", m.opp.length === (opt.gegner || 8), "sind " + m.opp.length);
  const kleinEigen = m.own.length ? Math.min(...m.own.map(x => x.w)) : 0;
  const kleinGegner = m.opp.length ? Math.min(...m.opp.map(x => x.w)) : 0;
  pruefe(label + ": eigene Karten groß genug", kleinEigen >= minEigen, "kleinste Breite " + kleinEigen.toFixed(1) + " < " + minEigen);
  pruefe(label + ": Gegnerkarten groß genug", kleinGegner >= minGegner, "kleinste Breite " + kleinGegner.toFixed(1) + " < " + minGegner);
  pruefe(label + ": Seitenverhältnis eigene Karten 5:7", m.own.every(x => Math.abs(x.w / x.h - 5 / 7) < 0.035), m.own.map(x => (x.w / x.h).toFixed(3)).join(","));
  pruefe(label + ": Knöpfe nicht abgeschnitten", m.knopfOK, JSON.stringify(m.knoepfe.filter(b => b.schW > b.clW + 2 || b.schH > b.clH + 2)));
  pruefe(label + ": Knöpfe hoch genug", m.knoepfe.every(b => b.h >= 33), m.knoepfe.map(b => b.text + ":" + b.h.toFixed(0)).join(","));
  for (const a of m.aktionen) {
    pruefe(label + ": Aktion " + a.name + " vollständig in der Karte", a.inside, JSON.stringify(a));
    pruefe(label + ": Aktion " + a.name + " lesbar (Schriftgröße)", a.nameSize >= 8 && a.textSize >= 6.4, JSON.stringify(a));
  }
  return { kleinEigen, kleinGegner, ...m };
}

async function keineVerdecktenWerte(p, label, erwartetOffen) {
  const r = await p.evaluate(() => {
    const cards = [...document.querySelectorAll("#meine .karte, #gegner .karte")].filter(e => !e.classList.contains("leer"));
    let offen = 0, offenEigen = 0, wertAufVerdeckt = 0;
    const leaks = [];
    for (const el of cards) {
      if (el.classList.contains("offen")) { offen++; if (el.closest("#meine")) offenEigen++; continue; }
      if (el.querySelector(".karteWert")) wertAufVerdeckt++;
      const klon = el.cloneNode(true);
      klon.querySelectorAll(".karteNr").forEach(n => n.remove());
      const txt = (klon.textContent || "").replace(/\s+/g, " ").trim();
      if (/\d/.test(txt)) leaks.push("text:" + txt);
      for (const a of ["aria-label", "title"]) {
        const v = (el.getAttribute(a) || "").replace(/Platz \d+/g, "");
        if (/\d/.test(v)) leaks.push(a + ":" + v);
      }
    }
    return { offen, offenEigen, wertAufVerdeckt, leaks };
  });
  pruefe(label + ": kein Wert im DOM verdeckter Karten", r.wertAufVerdeckt === 0, JSON.stringify(r));
  pruefe(label + ": keine Zahlen in verdeckten Karten/aria/title", r.leaks.length === 0, JSON.stringify(r.leaks));
  if (erwartetOffen !== undefined) pruefe(label + ": Anzahl offener eigener Karten", r.offenEigen === erwartetOffen, "ist " + r.offenEigen + ", erwartet " + erwartetOffen);
  return r;
}

async function abschnitt(name, fn) {
  try { await fn(); }
  catch (e) { schlecht++; const msg = String(e && e.message ? e.message : e).split("\n"); console.log("ABBRUCH " + name + ": " + msg[0]); console.log(msg.slice(1, 16).map(s => "  " + s.trim()).join("\n")); if (e && e.stack) console.log(e.stack.split("\n").slice(1, 5).map(s => "  " + s.trim()).join("\n")); }
}

(async () => {
  const b = await starteBrowser();

  /* ---------- A: Startblatt auf allen Größen ---------- */
  const groessen = [[390, 844, true], [1280, 800, false], [360, 640, true], [320, 568, true], [430, 932, true]];
  await abschnitt("Startblatt", async () => {
    for (const [w, h, mobil] of groessen) {
      const p = await neueSeite(b, w, h, { mobile: mobil });
      try {
        const label = w + "x" + h;
        pruefe(label + ": Start sichtbar", await p.locator("#start").isVisible());
        pruefe(label + ": zwei Modi", (await p.locator("#wahlModus button").count()) === 2);
        pruefe(label + ": Einzelspieler ist Standard", (await p.locator("#wahlModus button.an").getAttribute("data-m")) === "solo");
        pruefe(label + ": Einzelspieler-Felder sichtbar", await p.locator("#soloFeld").isVisible() && !(await p.locator("#onlineFeld").isVisible()));
        await p.locator('#wahlModus button[data-m="online"]').click();
        await warte(50);
        pruefe(label + ": Online-Modus zeigt Online-Feld", await p.locator("#onlineFeld").isVisible() && !(await p.locator("#soloFeld").isVisible()));
        const onlineText = (await p.locator("#onlineFeld").innerText()) || "";
        pruefe(label + ": Online-Text nennt Connector und echte Mitspieler", /Connector/.test(onlineText) && /2 bis 4/.test(onlineText) && /Bots spielen nicht mit/.test(onlineText), onlineText);
        const mOnline = await startMessen(p);
        pruefeStart(label + " online", mOnline);
        await p.locator('#wahlModus button[data-m="solo"]').click();
        await warte(50);
        pruefe(label + ": zurück zu Einzelspieler", await p.locator("#soloFeld").isVisible() && !(await p.locator("#onlineFeld").isVisible()));
        pruefe(label + ": drei Spielerzahlen", (await p.locator("#wahlSpieler button").count()) === 3);
        pruefe(label + ": drei Stufen", (await p.locator("#wahlStufe button").count()) === 3);
        const m = await startMessen(p);
        pruefe(label + ": Start-Layoutbreite bleibt " + w, Math.abs(m.vw - w) <= 1, "ist " + m.vw);
        pruefeStart(label, m);
        if (w === 390) await schuss(p, "m_start_390");
        if (w === 1280) await schuss(p, "d_start_1280");
        if (w === 320) await schuss(p, "s_start_320");
        // Regeln vom Start aus
        await p.click("#startHilfe");
        await warte(80);
        pruefe(label + ": Regelblatt vom Start", await p.locator("#hilfeBlatt").isVisible());
        const txt = await p.locator("#hilfeBlatt").innerText();
        pruefe(label + ": Regeln nennt PEEK/SPY/SWAP", /PEEK/.test(txt) && /SPY/.test(txt) && /SWAP/.test(txt));
        pruefe(label + ": Regeln ohne Tippfehler simply", !/simply/i.test(txt) && /einfach als Zahlenwert/.test(txt));
        await p.click("#hilfeZu");
        pruefe(label + ": Regelblatt schließt", !(await p.locator("#hilfeBlatt").isVisible()));
        pruefe(label + ": keine Seitenfehler Start", p._fehler.length === 0, JSON.stringify(p._fehler));
      } finally { await schliesse(p); }
    }
  });

  /* ---------- B: 390x844 – Startansicht, verdeckte Werte, Layout, PEEK-Ablauf, Cabo/Wertung ---------- */
  await abschnitt("Mobil 390 PEEK + Wertung", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 3 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel", name: "Test" });
      pruefe("390: Startblatt zu", !(await p.locator("#start").isVisible()));
      pruefe("390: vier eigene Plätze", (await p.locator("#meine .karte.platz").count()) === 4);
      pruefe("390: Gegneranzahl 3 Spieler", (await p.locator("#gegner .gegner").count()) === 2);
      pruefe("390: Regelknopf sichtbar", await p.locator("#hilfe").isVisible());
      pruefe("390: Kopf zeigt Runde 1", (await p.locator("#kopfStatus").textContent()).includes("Runde 1"));
      await keineVerdecktenWerte(p, "390 Start", 0);

      // Startphase: Karte an ihrer normalen Position kurz offen, kein Popup.
      const rectVon = (nth) => p.locator("#meine .karte.platz").nth(nth).evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
      const rectVor1 = await rectVon(0);
      const alleBreiten = await p.locator("#meine .karte.platz").evaluateAll(ns => ns.map(n => n.getBoundingClientRect().width));
      await p.locator("#meine .karte.platz.waehlbar").first().click();
      await p.waitForSelector("#meine .karte.platz.offen", { timeout: 2500 });
      pruefe("390: Startkarte klappt an ihrem Platz auf", (await p.locator("#meine .karte.platz.offen").count()) === 1);
      pruefe("390: kein Start-Popup", !(await p.locator("#blatt").isVisible()) && (await p.locator(".modalKarte").count()) === 0 && (await p.evaluate(() => document.fullscreenElement === null)));
      const k1 = p.locator("#meine .karte.platz").nth(0);
      const wert1 = ((await k1.locator(".karteWert").textContent()) || "").trim();
      pruefe("390: Startkarte zeigt Wert", /^(?:[0-9]|1[0-3])$/.test(wert1), wert1);
      const rectOffen1 = await rectVon(0);
      const kartenGroessen = await p.locator("#meine .karte.platz").evaluateAll(ns => ns.map(n => { const r = n.getBoundingClientRect(); return { w: r.width, h: r.height }; }));
      pruefe("390: Startkarte behält Position und Größe beim Aufdecken",
        Math.abs(rectOffen1.l - rectVor1.l) < 0.6 && Math.abs(rectOffen1.t - rectVor1.t) < 0.6 && Math.abs(rectOffen1.w - rectVor1.w) < 0.6 && Math.abs(rectOffen1.h - rectVor1.h) < 0.6,
        JSON.stringify({ vor: rectVor1, offen: rectOffen1 }));
      pruefe("390: Startkarte bleibt in normaler Spielkartengröße",
        Math.abs(rectOffen1.w - alleBreiten[0]) < 0.6 && kartenGroessen.every(x => Math.abs(x.w - kartenGroessen[0].w) < 0.6 && Math.abs(x.h - kartenGroessen[0].h) < 0.6),
        JSON.stringify(kartenGroessen));
      if (wert1 === "7" || wert1 === "11") info("390 Startkarte 1: " + wert1 + " (Aktion " + (wert1 === "7" ? "PEEK" : "SWAP") + " auf der Karte sichtbar)");
      await schuss(p, "m_anschauen_390");
      await p.waitForFunction(() => {
        const k = document.querySelectorAll("#meine .karte.platz")[0];
        return k && !k.classList.contains("offen") && k.classList.contains("verdeckt") && k.classList.contains("bekannt");
      }, null, { timeout: 4500 });
      await warte(60);
      pruefe("390: Startkarte klappt nach Betrachtungszeit wieder zu", await k1.evaluate(e => e.classList.contains("verdeckt") && e.classList.contains("bekannt") && !e.classList.contains("offen") && !e.querySelector(".karteWert")));
      const rectZu1 = await rectVon(0);
      pruefe("390: Startkarte bleibt beim Verdecken an derselben Position",
        Math.abs(rectZu1.l - rectVor1.l) < 0.6 && Math.abs(rectZu1.t - rectVor1.t) < 0.6 && Math.abs(rectZu1.w - rectVor1.w) < 0.6 && Math.abs(rectZu1.h - rectVor1.h) < 0.6,
        JSON.stringify({ vor: rectVor1, zu: rectZu1 }));
      pruefe("390: Startkarte bleibt ohne Popup beim Verdecken", !(await p.locator("#blatt").isVisible()));
      const aria1 = await k1.getAttribute("aria-label");
      pruefe("390: aria nach Blick nur gemerkt", /gemerkt/.test(aria1) && !/offen/.test(aria1), aria1);
      await keineVerdecktenWerte(p, "390 nach Blick 1", 0);
      // Zweite Karte: Position im eigenen Feld bleibt gleich (nur die Leiste
      // bekommt mit der aktiven Phase Knöpfe und der Tisch rückt nach oben).
      const relVon = (nth) => p.evaluate((i) => {
        const m = document.querySelector("#meine").getBoundingClientRect();
        const r = document.querySelectorAll("#meine .karte.platz")[i].getBoundingClientRect();
        return { dl: r.left - m.left, dt: r.top - m.top, w: r.width, h: r.height };
      }, nth);
      const zweitIndex = await p.locator("#meine .karte.platz").evaluateAll(ns => ns.findIndex(n => n.classList.contains("waehlbar")));
      const relVor2 = await relVon(zweitIndex);
      await p.locator("#meine .karte.platz").nth(zweitIndex).click();
      await p.waitForSelector("#meine .karte.platz.offen", { timeout: 2500 });
      const k2 = p.locator("#meine .karte.platz").nth(zweitIndex);
      const wert2 = ((await k2.locator(".karteWert").textContent()) || "").trim();
      pruefe("390: zweite Startkarte zeigt Wert an ihrem Platz", /^(?:[0-9]|1[0-3])$/.test(wert2), wert2);
      const relOffen2 = await relVon(zweitIndex);
      pruefe("390: zweite Startkarte ohne Positionswechsel im Feld", Math.abs(relOffen2.dl - relVor2.dl) < 0.6 && Math.abs(relOffen2.dt - relVor2.dt) < 0.6 && Math.abs(relOffen2.w - relVor2.w) < 0.6 && Math.abs(relOffen2.h - relVor2.h) < 0.6, JSON.stringify({ vor: relVor2, offen: relOffen2 }));
      await p.waitForFunction(() => document.querySelectorAll("#meine .karte.platz.offen").length === 0, null, { timeout: 4500 });
      await warte(80);
      pruefe("390: zwei Karten gemerkt", (await p.locator("#meine .karte.verdeckt.bekannt").count()) === 2);
      pruefe("390: keine eigene Karte mehr offen", (await p.locator("#meine .karte.offen").count()) === 0);
      await keineVerdecktenWerte(p, "390 nach zwei Blicken", 0);
      const geg = await p.locator("#gegner .karte").evaluateAll(ns => ns.map(n => ({ wert: !!n.querySelector(".karteWert"), text: n.textContent.replace(/\s+/g, " ").trim() })));
      pruefe("390: Gegnerkarten ohne Wert", geg.every(g => !g.wert), JSON.stringify(geg));
      pruefe("390: Gegnerkarten zeigen nur Rückseite", geg.every(g => g.text.replace(/[0-9]+/g, "").includes("CABO")), JSON.stringify(geg));

      const zustand = await warteAufMich(p);
      pruefe("390: Mensch kommt an die Reihe", zustand === "dran", zustand);
      pruefe("390: Kopf zeigt Du bist dran", (await p.locator("#kopfName").textContent()) === "Du bist dran");
      pruefe("390: Hinweis nennt Zugmöglichkeiten", /Karte ziehen/.test(await p.locator("#hinweis").textContent()));
      pruefe("390: kein Satz/Karten behalten vor dem Ziehen", (await p.locator("#knoepfe button", { hasText: "Karte behalten" }).count()) === 0);
      const layoutVor = pruefeLayout("390 Zug vor Ziehen", await layoutMessen(p), { vw: 390, vh: 844 });
      info("390 eigene Karte " + layoutVor.kleinEigen.toFixed(1) + " px breit (vorher ca. 69 px), Gegner " + layoutVor.kleinGegner.toFixed(1) + " px (vorher ca. 16 px)");

      // Ziehen (Seed 3: blaue 7 = PEEK)
      await klickText(p, "Karte ziehen");
      const chipWert = ((await p.locator("#gezogenChip .karteWert").textContent()) || "").trim();
      pruefe("390: gezogene Karte zeigt Wert 7", chipWert === "7", chipWert);
      pruefe("390: gezogene Karte zeigt PEEK", (await p.locator("#gezogenChip .karteAktionName").textContent()) === "PEEK");
      const peekText = (await p.locator("#gezogenChip .karteAktionText").textContent()) || "";
      pruefe("390: PEEK-Kurzbeschreibung auf Karte", /Eigene Karte/.test(peekText), peekText);
      pruefe("390: Aktionen nach Ziehen sichtbar", (await p.locator("#knoepfe button", { hasText: "Karte behalten" }).count()) === 1
        && (await p.locator("#knoepfe button", { hasText: "Satz" }).count()) === 1
        && (await p.locator("#knoepfe button", { hasText: "PEEK nutzen" }).count()) === 1
        && (await p.locator("#knoepfe button", { hasText: "Abwerfen" }).count()) === 1);
      const layoutZug = pruefeLayout("390 Zug mit gezogener Karte", await layoutMessen(p), { eigene: 4, gegner: 8, vw: 390, vh: 844 });
      pruefe("390: gezogene Karte im Bild", layoutZug.chip.length === 1);
      info("390 mit 4 Knöpfen: eigene " + layoutZug.kleinEigen.toFixed(1) + " px, Gegner " + layoutZug.kleinGegner.toFixed(1)
        + " px; Knopfhöhe " + layoutZug.knoepfe.map(k => Math.round(k.h)).join("/") + " px");
      await schuss(p, "m_zug_390");

      // PEEK-Modus: Abbrechen und erneut starten
      await klickText(p, "PEEK nutzen");
      pruefe("390: PEEK-Aufforderung", /PEEK/.test(await p.locator("#hinweis").textContent()));
      pruefe("390: gezogene Karte bleibt beim Modus", (await p.locator("#gezogenChip .karteWert").count()) === 1);
      await klickText(p, "Abbrechen");
      pruefe("390: Abbrechen führt zurück", (await p.locator("#knoepfe button", { hasText: "PEEK nutzen" }).count()) === 1 && (await p.locator("#gezogenChip .karteWert").count()) === 1);
      await klickText(p, "PEEK nutzen");
      const peekZiel = p.locator("#meine .karte.platz.waehlbar:not(.bekannt)").first();
      pruefe("390: PEEK markiert verdeckte eigene Ziele", (await p.locator("#meine .karte.platz.waehlbar").count()) === 4 && (await p.locator("#meine .karte.platz.waehlbar:not(.bekannt)").count()) === 2);
      await peekZiel.click();
      await p.waitForSelector("#blatt:not([hidden])", { timeout: 2500 });
      pruefe("390: PEEK-Blatt offen", ((await p.locator("#blatt h2").textContent()) || "").trim() === "PEEK");
      const peekWert = ((await p.locator("#blatt .modalKarte .karteWert").textContent()) || "").trim();
      pruefe("390: PEEK zeigt Wert", /^(?:[0-9]|1[0-3])$/.test(peekWert), peekWert);
      const peekTxt = await p.locator("#blatt").innerText();
      pruefe("390: PEEK-Text erklärt Verdecktbleiben", /nur du siehst sie/i.test(peekTxt) && /bleibt verdeckt/i.test(peekTxt), peekTxt);
      await schuss(p, "m_peek_390");
      await p.click("#blattZu"); await warte(150);
      pruefe("390: PEEK-Karte bleibt verdeckt", (await p.locator("#meine .karte.platz.offen").count()) === 0);
      pruefe("390: PEEK-Ziel als gemerkt markiert", (await p.locator("#meine .karte.verdeckt.bekannt").count()) === 3);
      await keineVerdecktenWerte(p, "390 nach PEEK", 0);
      pruefe("390: nach PEEK ist Zug beendet", (await p.locator("#gezogenChip .karte").count()) === 0);
      const karteNach = await p.locator("#meine .karte.platz").evaluateAll(ns => ns.map(n => ({ kl: n.className, nr: n.querySelector(".karteNr") ? n.querySelector(".karteNr").textContent : "", wert: n.querySelector(".karteWert") ? n.querySelector(".karteWert").textContent : null, text: n.textContent.replace(/\s+/g, " ").trim() })));
      pruefe("390: PEEK-Wert nicht im sichtbaren Text", karteNach.every(k => k.wert === null && !k.text.includes(peekWert)), JSON.stringify(karteNach));
      const weiter = await warteAufMich(p);
      pruefe("390: nach PEEK wieder Spielzug möglich", weiter === "dran" || weiter === "ergebnis", weiter);

      // Regelblatt im laufenden Spiel über den sichtbaren Kopfknopf
      await p.click("#hilfe"); await warte(80);
      pruefe("390: Regelblatt im Spiel offen", await p.locator("#hilfeBlatt").isVisible());
      const regeln = await p.locator("#hilfeBlatt").innerText();
      pruefe("390: Regelblatt nennt Aktionsnamen und Kurztexte", /PEEK/.test(regeln) && /SPY/.test(regeln) && /SWAP/.test(regeln)
        && /eigene verdeckte Karte geheim ansehen/i.test(regeln) && /verdeckte Karte eines Mitspielers/i.test(regeln) && /blind/i.test(regeln));
      await schuss(p, "m_regeln_390");
      await p.click("#hilfeZu"); await warte(80);
      pruefe("390: Regelblatt zu", !(await p.locator("#hilfeBlatt").isVisible()));
      await p.click("#hilfe"); await warte(60); await p.keyboard.press("Escape"); await warte(80);
      pruefe("390: Regelblatt schließt mit Escape", !(await p.locator("#hilfeBlatt").isVisible()));

      // Cabo ansagen und Runde abschließen (falls noch nicht Runde beendet)
      let w = await warteAufMich(p);
      if (w === "ergebnis") {
        // Falls ein Bot vorher Cabo gerufen hat, direkt mit der Wertung weitermachen.
      } else {
        pruefe("390: Cabo ist ansagbar", await p.locator("#knoepfe button", { hasText: "CABO ansagen" }).isEnabled());
        await klickText(p, "CABO ansagen");
        const status = await p.locator("#kopfStatus").textContent();
        pruefe("390: Kopf zeigt Cabo-Restzüge", /Cabo: noch 2 Züge/.test(status), status);
        pruefe("390: während Cabo keine eigenen Zugknöpfe", (await p.locator("#knoepfe button", { hasText: "Bitte warten" }).count()) === 1);
      }
      await p.waitForSelector("#naechsteRunde", { timeout: 20000 });
      await warte(120);
      pruefe("390: Ergebnisblatt offen", await p.locator("#blatt").isVisible());
      const ergebnis = await p.evaluate(() => {
        const bl = document.querySelector("#blattInhalt");
        const b = bl.getBoundingClientRect();
        const rows = [...bl.querySelectorAll("#ergebnisTabelle tr")].slice(1).map(tr => ({
          name: tr.children[0].textContent.trim(), kleine: tr.querySelectorAll(".kleineKarte").length,
          zahlen: [...tr.children].slice(2).map(td => td.textContent.trim())
        }));
        return {
          h2: bl.querySelector("h2").textContent.trim(), text: bl.innerText,
          rows, next: !!bl.querySelector("#naechsteRunde"), regeln: [...bl.querySelectorAll("button")].some(x => /Regeln/.test(x.textContent)),
          blattRechts: b.right, blattUnten: b.bottom, vw: innerWidth, vh: innerHeight,
          schW: bl.scrollWidth, clW: bl.clientWidth, inhaltSchW: bl.scrollWidth
        };
      });
      pruefe("390: Ergebnis nennt Runde", /Runde \d+ gewertet/.test(ergebnis.h2), ergebnis.h2);
      pruefe("390: Ergebnis hat 3 Spielerzeilen", ergebnis.rows.length === 3, JSON.stringify(ergebnis.rows));
      pruefe("390: Ergebnis zeigt alle Karten (mind. 4 je Zeile)", ergebnis.rows.every(r => r.kleine >= 4), JSON.stringify(ergebnis.rows));
      pruefe("390: Ergebnis enthält Summe/Runde/Gesamt als Zahlen", ergebnis.rows.every(r => r.zahlen.length === 3 && r.zahlen.every(z => /^\d+$/.test(z))), JSON.stringify(ergebnis.rows));
      pruefe("390: Ergebnis nennt Cabo-Wertung", /Cabo/.test(ergebnis.text), ergebnis.text.slice(0, 120));
      pruefe("390: Ergebnisblatt ganz im Bild", ergebnis.blattRechts <= ergebnis.vw + 1 && ergebnis.blattUnten <= ergebnis.vh + 1, JSON.stringify(ergebnis));
      pruefe("390: Ergebnisblatt ohne waagerechtes Scrollen", ergebnis.inhaltSchW <= ergebnis.clW + 2, ergebnis.inhaltSchW + " > " + ergebnis.clW);
      pruefe("390: Knopf Nächste Runde", ergebnis.next);
      pruefe("390: Regeln auch im Ergebnis erreichbar", ergebnis.regeln);
      await schuss(p, "m_ergebnis_390");
      // Regeln aus dem Ergebnisblatt öffnen und schließen, Ergebnis bleibt
      await p.locator("#blattInhalt button", { hasText: "Regeln" }).click(); await warte(80);
      pruefe("390: Regeln über Ergebnisblatt offen", await p.locator("#hilfeBlatt").isVisible());
      await p.click("#hilfeZu"); await warte(80);
      pruefe("390: Ergebnis bleibt nach Regeln", await p.locator("#naechsteRunde").isVisible());

      // Mehrere Runden hintereinander, bis das Spiel endet oder 5 Runden gespielt sind
      let neuePartieGeprueft = false;
      for (let runde = 2; runde <= 5; runde++) {
        await p.click("#naechsteRunde"); await warte(200);
        pruefe("390: Runde " + runde + " gestartet", ((await p.locator("#rundNr").textContent()) || "").trim() === String(runde));
        pruefe("390: Runde " + runde + " eigene Karten wieder verdeckt", (await p.locator("#meine .karte.offen").count()) === 0);
        const w2 = await warteAufMich(p);
        if (w2 === "dran") {
          await klickText(p, "CABO ansagen");
          await p.waitForSelector("#naechsteRunde, #neuePartie", { timeout: 25000 });
        }
        await warte(150);
        const partieEnde = await p.locator("#neuePartie").isVisible().catch(() => false);
        if (partieEnde) {
          const endeText = await p.locator("#blattInhalt").innerText();
          pruefe("390: Partieende wird angezeigt", /Partie beendet/.test(endeText) && /Sieger:/.test(endeText), endeText.slice(0, 160));
          pruefe("390: Partieende bietet Regeln und Neustart", (await p.locator("#neuePartie").isVisible()) && (await p.locator("#blattInhalt button", { hasText: "Regeln" }).count()) === 1);
          await schuss(p, "m_partieende_390");
          await p.click("#neuePartie"); await warte(200);
          pruefe("390: Neue Partie startet direkt bei Runde 1", ((await p.locator("#rundNr").textContent()) || "").trim() === "1");
          pruefe("390: Neue Partie zeigt vier verdeckte Karten", (await p.locator("#meine .karte.platz").count()) === 4 && (await p.locator("#meine .karte.offen").count()) === 0);
          pruefe("390: Neue Partie ohne Ergebnisblatt", !(await p.locator("#blatt").isVisible()));
          const w3 = await warteAufMich(p);
          pruefe("390: Neue Partie spielbar", w3 === "dran" || w3 === "ergebnis", w3);
          neuePartieGeprueft = true;
          break;
        } else {
          pruefe("390: Runde " + runde + " gewertet", await p.locator("#naechsteRunde").isVisible());
        }
      }
      pruefe("390: Partieende und Neue Partie geprüft", neuePartieGeprueft);
      pruefe("390: mehrere Runden ohne Hänger", (await p.locator("#rundNr").textContent() || "").trim() !== "");
      await keineVerdecktenWerte(p, "390 am Rundenende", 0);
      pruefe("390: keine Seiten-/Konsolenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  /* ---------- C: Aktionen SPY und SWAP mit festen Zufallsfolgen ---------- */
  await abschnitt("SPY", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 13 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      // Falls der Mensch nicht beginnt, bis zum Zug warten (Seed 13: Mensch beginnt).
      let w = await warteAufMich(p);
      pruefe("SPY: Mensch am Zug", w === "dran", w);
      if (w === "dran") {
        await klickText(p, "Karte ziehen");
        pruefe("SPY: gezogene Karte ist 10", ((await p.locator("#gezogenChip .karteWert").textContent()) || "").trim() === "10");
        pruefe("SPY: Karte zeigt SPY", (await p.locator("#gezogenChip .karteAktionName").textContent()) === "SPY");
        const t = (await p.locator("#gezogenChip .karteAktionText").textContent()) || "";
        pruefe("SPY: Kurztext auf Karte", /Gegnerkarte ansehen/.test(t), t);
        await klickText(p, "SPY nutzen");
        pruefe("SPY: Aufforderung", /SPY/.test(await p.locator("#hinweis").textContent()));
        const ziele = p.locator("#gegner .karte.waehlbar");
        pruefe("SPY: nur verdeckte Gegnerkarten wählbar", (await ziele.count()) === 8, String(await ziele.count()));
        const zielName = ((await ziele.first().locator("xpath=ancestor::div[contains(@class,'gegner')]").locator(".gegnerName").textContent()) || "").trim();
        const zielPos = (await ziele.first().getAttribute("data-pos")) || "";
        await ziele.first().click();
        await p.waitForSelector("#blatt:not([hidden])", { timeout: 2500 });
        pruefe("SPY: Blatt heißt SPY", ((await p.locator("#blatt h2").textContent()) || "").trim() === "SPY");
        const spyWert = ((await p.locator("#blatt .modalKarte .karteWert").textContent()) || "").trim();
        pruefe("SPY: Blatt zeigt Wert", /^(?:[0-9]|1[0-3])$/.test(spyWert), spyWert);
        const blattText = await p.locator("#blatt").innerText();
        pruefe("SPY: Blatt nennt Ziel und Platz", blattText.includes(zielName) && blattText.includes("Platz " + (Number(zielPos) + 1)), blattText);
        await schuss(p, "m_spy_390");
        await p.click("#blattZu"); await warte(150);
        // Zielkarte über data-pos und Nachbarschaft des Gegners prüfen
        const bekannt = await p.evaluate(({ name, pos }) => {
          const boxen = [...document.querySelectorAll("#gegner .gegner")].filter(b => b.querySelector(".gegnerName").textContent.trim() === name);
          if (!boxen.length) return null;
          const k = boxen[0].querySelector('.karte[data-pos="' + pos + '"]');
          return k ? { kl: k.className, wert: !!k.querySelector(".karteWert"), text: k.textContent.replace(/\s+/g, " ").trim(), aria: k.getAttribute("aria-label"), title: k.getAttribute("title") } : null;
        }, { name: zielName, pos: zielPos });
        pruefe("SPY: Ziel bleibt verdeckt und gemerkt", !!bekannt && /verdeckt/.test(bekannt.kl) && /bekannt/.test(bekannt.kl) && !bekannt.wert, JSON.stringify(bekannt));
        pruefe("SPY: aria nennt nur gemerkt", !!bekannt && /gemerkt/.test(bekannt.aria) && !/offen/.test(bekannt.aria), bekannt && bekannt.aria);
        pruefe("SPY: Zielkarte nach Spy ohne Zahl im Text", !!bekannt && !/\d/.test(bekannt.text.replace(/^\d+/, "")), bekannt && bekannt.text);
        await keineVerdecktenWerte(p, "SPY nach Aktion", 0);
        await warteAufMich(p);
      }
      pruefe("SPY: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  await abschnitt("SWAP", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 4 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      const w = await warteAufMich(p);
      pruefe("SWAP: Mensch am Zug", w === "dran", w);
      if (w === "dran") {
        await klickText(p, "Karte ziehen");
        pruefe("SWAP: gezogene Karte ist 11", ((await p.locator("#gezogenChip .karteWert").textContent()) || "").trim() === "11");
        pruefe("SWAP: Karte zeigt SWAP", (await p.locator("#gezogenChip .karteAktionName").textContent()) === "SWAP");
        const t = (await p.locator("#gezogenChip .karteAktionText").textContent()) || "";
        pruefe("SWAP: Kurztext auf Karte", /tauschen/i.test(t), t);
        await klickText(p, "SWAP nutzen");
        pruefe("SWAP: Aufforderung eigene Karte", /eigene Karte/.test(await p.locator("#hinweis").textContent()));
        const eigeneWahl = p.locator("#meine .karte.platz.waehlbar");
        pruefe("SWAP: eigene Karten wählbar", (await eigeneWahl.count()) === 4);
        await eigeneWahl.nth(1).click(); await warte(100);
        pruefe("SWAP: zweite Aufforderung Gegnerkarte", /gegnerische/.test(await p.locator("#hinweis").textContent()) || /Karte eines Gegners/.test(await p.locator("#hinweis").textContent()));
        const gegnerWahl = p.locator("#gegner .karte.waehlbar");
        pruefe("SWAP: Gegnerkarten wählbar", (await gegnerWahl.count()) === 8);
        await gegnerWahl.first().click(); await warte(100);
        const hinweis = await p.locator("#hinweis").textContent();
        pruefe("SWAP: vor Bestätigung letzter Hinweis", /Beide Karten sind gewählt/.test(hinweis) && /blind/.test(hinweis), hinweis);
        pruefe("SWAP: Tauschen-Knopf vorhanden", (await p.locator("#knoepfe button", { hasText: /^Tauschen$/ }).count()) === 1);
        await klickText(p, "Tauschen");
        const notiz = await p.locator("#notiz").textContent();
        pruefe("SWAP: Rückmeldung nennt blinden Tausch", /Blinder Tausch/.test(notiz) && /nichts wird aufgedeckt/.test(notiz), notiz);
        pruefe("SWAP: gezogene Karte weg", (await p.locator("#gezogenChip .karte").count()) === 0);
        await keineVerdecktenWerte(p, "SWAP nach Tausch", 0);
        pruefe("SWAP: keine Karte aufgedeckt", (await p.locator("#meine .karte.offen, #gegner .karte.offen").count()) === 0);
        await warteAufMich(p);
      }
      pruefe("SWAP: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  /* ---------- D: Ablage nehmen, Zurücklegen, offene Karte mit Aktion ---------- */
  await abschnitt("Ablage", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 3 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      let w = await warteAufMich(p);
      if (w === "dran") {
        const ablageText = await p.locator("#knoepfe button", { hasText: "Ablage nehmen" }).textContent();
        pruefe("Ablage: offene Ablage wird angeboten", /\(12\)/.test(ablageText), ablageText);
        await klickText(p, "Ablage nehmen");
        pruefe("Ablage: gezogene Karte von der Ablage", /von der ablage/i.test(await p.locator("#gezogenChip").innerText()) && ((await p.locator("#gezogenChip .karteWert").textContent()) || "").trim() === "12");
        pruefe("Ablage: Kein Abwerfen/Karte behalten", (await p.locator("#knoepfe button", { hasText: "Abwerfen" }).count()) === 0 && (await p.locator("#knoepfe button", { hasText: "Karte behalten" }).count()) === 0);
        pruefe("Ablage: Satz und Zurücklegen angeboten", (await p.locator("#knoepfe button", { hasText: "Satz tauschen" }).count()) === 1 && (await p.locator("#knoepfe button", { hasText: "Zurücklegen" }).count()) === 1);
        await klickText(p, "Zurücklegen");
        pruefe("Ablage: nach Zurücklegen wieder Ablage 12", ((await p.locator("#ablageBild .karteWert").textContent()) || "").trim() === "12" && (await p.locator("#gezogenChip .karte").count()) === 0);
        pruefe("Ablage: nach Zurücklegen wieder Zugknöpfe", (await p.locator("#knoepfe button", { hasText: "Karte ziehen" }).count()) === 1);
        await klickText(p, "Ablage nehmen");
        await p.locator("#meine .karte.platz.waehlbar").nth(0).click();
        await warte(180);
        const k0 = p.locator("#meine .karte.platz").nth(0);
        pruefe("Ablage: gelegte Karte ist offen", await k0.evaluate(e => e.classList.contains("offen")));
        pruefe("Ablage: offene Karte zeigt 12", ((await k0.locator(".karteWert").textContent()) || "").trim() === "12");
        pruefe("Ablage: offene Karte zeigt SWAP", ((await k0.locator(".karteAktionName").textContent()) || "").trim() === "SWAP");
        const at = (await k0.locator(".karteAktionText").textContent()) || "";
        pruefe("Ablage: offene Aktionskarte zeigt Kurztext", /tauschen/i.test(at), at);
        const notiz = await p.locator("#notiz").textContent();
        pruefe("Ablage: Notiz nennt offene 12", /offen auf Platz 1/.test(notiz) && /12/.test(notiz), notiz);
        const mL = await layoutMessen(p);
        pruefeLayout("390 mit offener Aktionskarte", mL, { eigene: 4, gegner: 8, vw: 390, vh: 844 });
        await schuss(p, "m_offen_390");
        const w2 = await warteAufMich(p);
        pruefe("Ablage: danach wieder Zug oder Wertung", w2 === "dran" || w2 === "ergebnis", w2);
        if (w2 !== "ergebnis") await keineVerdecktenWerte(p, "Ablage später", 1);
      } else {
        pruefe("Ablage: Mensch am Zug", false, w);
      }
      pruefe("Ablage: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  /* ---------- E: Karte behalten und Satz (Erfolg und Fehlversuch) ---------- */
  await abschnitt("Karte behalten", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 4 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      const w = await warteAufMich(p);
      if (w === "dran") {
        await klickText(p, "Karte ziehen");
        await klickText(p, "Karte behalten");
        pruefe("Behalten: Aufforderung ersetzt", /ersetzen/.test(await p.locator("#hinweis").textContent()));
        await p.locator("#meine .karte.platz.waehlbar").nth(2).click();
        await warte(180);
        const k2 = p.locator("#meine .karte.platz").nth(2);
        pruefe("Behalten: Platz 3 verdeckt und gemerkt", await k2.evaluate(e => e.classList.contains("verdeckt") && e.classList.contains("bekannt")));
        pruefe("Behalten: Platz 3 ohne Wert im DOM", (await k2.locator(".karteWert").count()) === 0);
        pruefe("Behalten: alte Karte 10 liegt offen auf Ablage", ((await p.locator("#ablageBild .karteWert").textContent()) || "").trim() === "10");
        const notiz = await p.locator("#notiz").textContent();
        pruefe("Behalten: Notiz ohne verdeckten Ziehwert", /Platz 3/.test(notiz) && !/11/.test(notiz), notiz);
        await keineVerdecktenWerte(p, "Behalten", 0);
        await warteAufMich(p);
      } else pruefe("Behalten: Mensch am Zug", false, w);
      pruefe("Behalten: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  await abschnitt("Satz Erfolg", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 2 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      const w = await warteAufMich(p);
      if (w === "dran") {
        await klickText(p, "Karte ziehen");
        await klickText(p, "Satz");
        const wahl = p.locator("#meine .karte.platz.waehlbar");
        pruefe("Satz Erfolg: vier Karten wählbar", (await wahl.count()) === 4);
        await wahl.nth(2).click(); await wahl.nth(3).click(); await warte(100);
        pruefe("Satz Erfolg: zwei Karten gewählt", (await p.locator("#meine .karte.platz.gewaehlt").count()) === 2);
        const bt = await p.locator("#knoepfe button.gold").textContent();
        pruefe("Satz Erfolg: Knopf zeigt Anzahl", /Satz tauschen \(2\)/.test(bt), bt);
        await klickText(p, "Satz tauschen");
        await warte(150);
        pruefe("Satz Erfolg: kein Fehlerblatt", !(await p.locator("#blatt").isVisible()));
        pruefe("Satz Erfolg: Platz 4 ist leer", await p.locator("#meine .karte.platz").nth(3).evaluate(e => e.classList.contains("leer")));
        pruefe("Satz Erfolg: Platz 3 ist verdeckt und gemerkt", await p.locator("#meine .karte.platz").nth(2).evaluate(e => e.classList.contains("verdeckt") && e.classList.contains("bekannt")));
        pruefe("Satz Erfolg: noch vier Plätze", (await p.locator("#meine .karte.platz").count()) === 4);
        const notiz = await p.locator("#notiz").textContent();
        pruefe("Satz Erfolg: Notiz nennt zwei gleiche Karten", /2 gleiche Karten mit Wert 9/.test(notiz), notiz);
        await keineVerdecktenWerte(p, "Satz Erfolg", 0);
        await warteAufMich(p);
      } else pruefe("Satz Erfolg: Mensch am Zug", false, w);
      pruefe("Satz Erfolg: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  await abschnitt("Satz Fehlversuch", async () => {
    const p = await neueSeite(b, 390, 844, { mobile: true, seed: 3 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "mittel" });
      await schaueStartkarten(p);
      const w = await warteAufMich(p);
      if (w === "dran") {
        await p.click("#hilfe"); await warte(60); await p.click("#hilfeZu"); // nur Regelknopf-Test
        await klickText(p, "Karte ziehen");
        await klickText(p, "Satz");
        const wahl = p.locator("#meine .karte.platz.waehlbar");
        await wahl.nth(0).click(); await wahl.nth(1).click(); await wahl.nth(2).click(); await warte(100);
        pruefe("Satz Fehlversuch: drei Karten gewählt", (await p.locator("#meine .karte.platz.gewaehlt").count()) === 3);
        await klickText(p, "Satz tauschen");
        await p.waitForSelector("#blatt:not([hidden])", { timeout: 3000 });
        pruefe("Satz Fehlversuch: Blatt Kein Satz", ((await p.locator("#blatt h2").textContent()) || "").trim() === "Kein Satz");
        const text = await p.locator("#blatt").innerText();
        pruefe("Satz Fehlversuch: erklärt offene Karten und Zusatzkarte", /bleiben offen/.test(text) && /dazu eine verdeckte Karte vom Stapel/.test(text), text);
        const zeile = await p.locator("#blatt .kleineKarte").evaluateAll(ns => ns.map(n => n.textContent.trim()));
        pruefe("Satz Fehlversuch:Blatt zeigt 3 aufgedeckte + gezogene + verdeckte", zeile.length === 5 && zeile[3] === "7" && zeile[4] === "?", JSON.stringify(zeile));
        await schuss(p, "m_satzfalsch_390");
        await p.click("#blattZu"); await warte(180);
        pruefe("Satz Fehlversuch: drei Karten bleiben offen", (await p.locator("#meine .karte.platz.offen").count()) === 3);
        pruefe("Satz Fehlversuch: Reihe hat 6 Plätze", (await p.locator("#meine .karte.platz").count()) === 6);
        const arten = await p.locator("#meine .karte.platz").evaluateAll(ns => ns.map(n => n.classList.contains("offen") ? "offen" : n.classList.contains("verdeckt") ? (n.classList.contains("bekannt") ? "verdeckt-bekannt" : "verdeckt") : "leer"));
        pruefe("Satz Fehlversuch: gezogene 7 und Zusatzkarte verdeckt am Ende", arten[3] === "verdeckt" && arten[4] === "verdeckt-bekannt" && arten[5] === "verdeckt", JSON.stringify(arten));
        const notiz = await p.locator("#notiz").textContent();
        pruefe("Satz Fehlversuch: Notiz nennt offene Karten", /Kein Satz/.test(notiz) && /offen/.test(notiz) && /verdeckte Karte/.test(notiz), notiz);
        await keineVerdecktenWerte(p, "Satz Fehlversuch", 3);
        await schuss(p, "m_satzfalsch_ergebnis_390");
        const w2 = await warteAufMich(p);
        pruefe("Satz Fehlversuch: danach weiter", w2 === "dran" || w2 === "ergebnis", w2);
      } else pruefe("Satz Fehlversuch: Mensch am Zug", false, w);
      pruefe("Satz Fehlversuch: keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  /* ---------- F: Desktop 1280x800 – Layout, Mausziehen, mehrere Züge ---------- */
  await abschnitt("Desktop 1280", async () => {
    const p = await neueSeite(b, 1280, 800, { mobile: false, seed: 3 });
    try {
      await starteSpiel(p, { spieler: 3, stufe: "schwer", name: "Ada" });
      await schaueStartkarten(p);
      const w = await warteAufMich(p);
      pruefe("1280: Mensch am Zug", w === "dran", w);
      if (w === "dran") {
        const vor = pruefeLayout("1280 Zug vor Ziehen", await layoutMessen(p), { vw: 1280, vh: 800 });
        info("1280 eigene Karte " + vor.kleinEigen.toFixed(1) + " px breit, Gegner " + vor.kleinGegner.toFixed(1) + " px");
        await klickText(p, "Karte ziehen");
        const mD = pruefeLayout("1280 Zug mit gezogener Karte", await layoutMessen(p), { vw: 1280, vh: 800 });
        pruefe("1280: PEEK auf gezogener Karte sichtbar", (await p.locator("#gezogenChip .karteAktionName").textContent()) === "PEEK" && mD.chip.length === 1);
        await schuss(p, "d_zug_1280");
        // Mausziehen: gezogene Karte auf eigene Karte
        const chipVor = ((await p.locator("#gezogenChip").innerText()) || "").trim();
        await p.locator("#gezogenChip .karte").dragTo(p.locator("#meine .karte.platz").nth(1));
        await warte(250);
        const chipNach = ((await p.locator("#gezogenChip").innerText()) || "").trim();
        const notizA = await p.locator("#notiz").textContent();
        pruefe("1280 Maus: gezogene Karte auf eigener Karte abgelegt", /gezogen/i.test(chipVor) && !/gezogen/i.test(chipNach) && /Platz 2/.test(notizA), chipVor + " → " + chipNach + " / " + notizA);
        const wNext = await warteAufMich(p);
        if (wNext === "dran") {
          await klickText(p, "Karte ziehen");
          await klickText(p, "Satz");
          await p.locator("#meine .karte.platz").nth(0).dragTo(p.locator("#meine .karte.platz").nth(2));
          await warte(200);
          pruefe("1280 Maus: Karte auf Karte wählt zwei im Satzmodus", (await p.locator("#meine .karte.platz.gewaehlt").count()) === 2, String(await p.locator("#meine .karte.platz.gewaehlt").count()));
          await klickText(p, "Abbrechen");
          await klickText(p, "Abwerfen");
          await warte(200);
          const wh = await warteAufMich(p);
          pruefe("1280: nach Abwerfen wieder Zug oder Wertung", wh === "dran" || wh === "ergebnis", wh);
        } else {
          pruefe("1280: zweiter Zug oder Wertung", wNext === "ergebnis", wNext);
        }
        // Ganze Runde bis zur Wertung: ggf. Cabo oder einfach ablegen
        let w3 = await warteAufMich(p);
        let schutz = 0;
        while (w3 === "dran" && schutz < 12) {
          await klickText(p, "CABO ansagen");
          await warte(250);
          w3 = await warteAufMich(p);
          schutz++;
          if (w3 === "dran") break;
        }
        if (w3 === "ergebnis" || await p.locator("#naechsteRunde").isVisible().catch(() => false)) {
          const eM = await p.evaluate(() => { const b = document.querySelector("#blattInhalt").getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, vw: innerWidth, vh: innerHeight, sw: document.querySelector("#blattInhalt").scrollWidth, cw: document.querySelector("#blattInhalt").clientWidth }; });
          pruefe("1280: Ergebnisblatt im Bild", eM.l >= -1 && eM.t >= -1 && eM.r <= eM.vw + 1 && eM.b <= eM.vh + 1 && eM.sw <= eM.cw + 2, JSON.stringify(eM));
          await schuss(p, "d_ergebnis_1280");
          await p.click("#naechsteRunde"); await warte(180);
          pruefe("1280: nächste Runde startet", ((await p.locator("#rundNr").textContent()) || "").trim() === "2");
          const w4 = await warteAufMich(p);
          pruefe("1280: zweite Runde spielbar", w4 === "dran" || w4 === "ergebnis", w4);
        } else {
          pruefe("1280: Runde erreicht Wertung", false, w3);
        }
      }
      pruefe("1280: keine Seiten-/Konsolenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
    } finally { await schliesse(p); }
  });

  /* ---------- G: Kleine Größen im laufenden Spiel ---------- */
  await abschnitt("Kleine Größen", async () => {
    for (const [w, h] of [[360, 640], [320, 568], [430, 932]]) {
      const p = await neueSeite(b, w, h, { mobile: true, seed: 3 });
      try {
        const label = w + "x" + h;
        await starteSpiel(p, { spieler: 3, stufe: "mittel" });
        await schaueStartkarten(p);
        const zustand = await warteAufMich(p);
        if (zustand === "dran") {
          const optK = Object.assign({ vw: w, vh: h }, w <= 320 ? { minEigen: 78, minGegner: 34 } : {});
          const m0 = pruefeLayout(label + " Zug", await layoutMessen(p), optK);
          await klickText(p, "Karte ziehen");
          const m1 = pruefeLayout(label + " mit gezogener Karte", await layoutMessen(p), optK);
          info(label + ": eigene " + m1.kleinEigen.toFixed(1) + " px, Gegner " + m1.kleinGegner.toFixed(1) + " px, Knöpfe " + m1.knoepfe.map(k => Math.round(k.h)).join("/") + " px");
          if (w === 320) await schuss(p, "s_zug_320");
          await klickText(p, "Abwerfen");
          await warte(150);
        } else {
          pruefe(label + ": Mensch am Zug", false, zustand);
        }
        pruefe(label + ": keine Seitenfehler", p._fehler.length === 0, JSON.stringify(p._fehler));
      } finally { await schliesse(p); }
    }
  });

  await b.close();
  console.log((schlecht ? "ROT" : "GRÜN") + ": " + gut + " Bedien-/Darstellungsprüfungen bestanden, " + schlecht + " fehlgeschlagen.");
  console.log("MESSWERTE:\n" + notizen.join("\n"));
  process.exit(schlecht ? 1 : 0);
})();
