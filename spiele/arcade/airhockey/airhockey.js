/* ===========================================================================
   AIRHOCKEY – TrashyGecko
   Eigenständiges Arcade-Spiel. Fester Tisch 1000 × 640 in Draufsicht:
   Spieler 0 (links) und Spieler 1 (rechts), je ein runder Schläger mit Griff,
   ein Puck, zwei gegenüberliegende Tore. Lokal rechnet diese Datei die Physik
   selbst (Bot, zwei Spieler am Gerät). Online führt der Connector die Partie;
   die Brücke (spiele/airhockey-bruecke.js) schiebt den Stand über aktion("stand")
   herein und schickt die eigene Schlägerposition über airhockey:onlineEingabe.
   Schnittstelle 2.0: window.AirHockey. Kein /api/ und keine Raumkennung hier.
   =========================================================================== */
(function () {
  "use strict";

  const API_VERSION = "2.0.0";

/* Klänge über die gemeinsame Soundsteuerung (sound.js). Ohne TGSound, bei Stummschaltung oder vor der ersten Bedienung bleibt das Spiel still. */
const Klang=(()=>{
 const letzte={};
 let geste=false;
 try{["pointerdown","keydown","touchstart"].forEach(t=>addEventListener(t,()=>{geste=true;},{once:true,capture:true,passive:true}));}catch(e){}
 function bereit(){
  try{return geste&&typeof TGSound!=="undefined"&&TGSound&&typeof TGSound.spielen==="function"&&(typeof TGSound.an!=="function"||TGSound.an());}catch(e){return false;}
 }
 function spiele(name,abstand){
  if(!bereit())return false;
  const jetzt=performance.now(),m=abstand==null?55:abstand;
  if(letzte[name]!=null&&jetzt-letzte[name]<m)return false;
  letzte[name]=jetzt;
  try{return TGSound.spielen("arcade-"+name)!==false;}catch(e){return false;}
 }
 return {spiele:spiele};
})();

  /* ------------------------------------------------------------- Geometrie */
  const W = 1000, H = 640, RAND = 34, PUCK_R = 16, PUSH_R = 44, TOR_B = 190, PFOSTEN_R = 8;
  const MITTE_X = W / 2, MITTE_Y = H / 2;
  const MAXV = 1500, E_WAND = 0.94, E_PUSH = 0.9, REIB = 0.02, PUSH_TEMPO = 1400;
  const TRENN = 70, WANDMIN = 60;
  const PAUSE_TOR = 1.15, PAUSE_AUF = 0.85, PAUSE_START = 1.0;
  const SERVE_V = 330, SERVE_W = 0.42;
  const KBD_SPEED = 640;
  const ZIELE = [3, 5, 7, 10];
  const MODI = ["computer", "lokal", "online"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const STILE = ["normal", "maedchen", "buben"];
  const BOT = {
    leicht: { tempo: 330, reaktion: 0.30, fehler: 95, name: "Leicht" },
    mittel: { tempo: 560, reaktion: 0.16, fehler: 45, name: "Mittel" },
    schwer: { tempo: 840, reaktion: 0.07, fehler: 16, name: "Schwer" }
  };
  const SPEICHER = "tg-airhockey";

  /* ---------------------------------------------------------------- Paletten */
  const PALETTEN = {
    normal: {
      korpus1: "#6a4a26", korpus2: "#3a2411", korpus3: "#1a0f07",
      korpusStruktur: "#1c0f05", korpusStrukturAlpha: 0.5,
      kanteHell: "#f6e0ab", kanteMitte: "#b98d4a", kanteDunkel: "#24160a",
      bandeHell: "#f3d593", bandeMitte: "#bd8f45", bandeDunkel: "#77511d", bandeTief: "#3a2610",
      glanzKante: "rgba(255,244,210,.85)", bandeLicht: "#ffd77a",
      eis1: "#23836c", eis2: "#155845", eis3: "#082c23",
      eisTeam0: "rgba(255,206,110,.10)", eisTeam1: "rgba(255,132,96,.10)",
      eisSpot: "rgba(190,255,232,.24)", eisVignette: "rgba(2,16,12,.62)",
      lipHell: "rgba(255,246,214,.6)", lipMitte: "rgba(255,230,170,.2)", lipDunkel: "rgba(0,0,0,.55)",
      linie: "#eafff5", linieGlut: "rgba(190,255,230,.75)",
      postenHell: "#fff3cf", postenMitte: "#c79a52", postenDunkel: "#3b2710",
      rand: "#d9bc7c",
      p1: { hell: "#fff3c4", mitte: "#f0b53a", tief: "#8b5a12", tief2: "#4a2c07", kante: "#ffe9b0", kanteDunkel: "#6d440d", ring: "#fff1c9",
            griffHell: "#f0cf96", griffMitte: "#9a6a2c", griffTief: "#3a2209", griffRing: "#ffe6ae",
            griffDeckelHell: "#fff0c8", griffDeckel: "#d9a84e", griffDeckelTief: "#7c5216", glut: "#ffcf5a" },
      p2: { hell: "#ffd8c4", mitte: "#ec6f48", tief: "#8c3218", tief2: "#4a180a", kante: "#ffe3d4", kanteDunkel: "#6d2711", ring: "#ffe0cf",
            griffHell: "#f0b79c", griffMitte: "#9a4e36", griffTief: "#3a170c", griffRing: "#ffd8c2",
            griffDeckelHell: "#ffe4d4", griffDeckel: "#d97a55", griffDeckelTief: "#7c3219", glut: "#ff8258" },
      puck1: "#93a7b6", puck2: "#3d4b56", puck3: "#121a20", puck4: "#05080b",
      puckStrukturHell: "rgba(205,230,245,.35)", puckStrukturDunkel: "rgba(0,0,0,.45)",
      puckGlanz: "rgba(255,255,255,.32)", puckLicht: "rgba(255,255,255,.42)",
      puckKanteHell: "#e6f4ff", puckKante: "#8fa5b6", puckKanteDunkel: "#1d2831",
      puckRing: "#8fe6ff", puckHalo: "#6fdcff",
      puckMitteHell: "#5d6f7d", puckMitte: "#222d35", puckMitteTief: "#080c10",
      tor0: "#5fe3b4", tor1: "#ff9a70", torSpill: 0.32, torGlut: 0.26
    },
    maedchen: {
      korpus1: "#f6cfe0", korpus2: "#d991b5", korpus3: "#8d4568",
      korpusStruktur: "#ffffff", korpusStrukturAlpha: 0.2,
      kanteHell: "#ffffff", kanteMitte: "#ffd3e6", kanteDunkel: "#7c3457",
      bandeHell: "#fff2f9", bandeMitte: "#f6bbd8", bandeDunkel: "#c06f99", bandeTief: "#82395e",
      glanzKante: "rgba(255,255,255,.95)", bandeLicht: "#ff4f9e",
      eis1: "#ffe4f1", eis2: "#ffc6e1", eis3: "#e595bd",
      eisTeam0: "rgba(255,120,180,.12)", eisTeam1: "rgba(150,110,240,.12)",
      eisSpot: "rgba(255,255,255,.34)", eisVignette: "rgba(130,40,85,.42)",
      lipHell: "rgba(255,255,255,.95)", lipMitte: "rgba(255,214,235,.55)", lipDunkel: "rgba(120,40,80,.45)",
      linie: "#96205a", linieGlut: "rgba(255,255,255,.9)",
      postenHell: "#ffffff", postenMitte: "#f3b4d1", postenDunkel: "#8a4569",
      rand: "#fff4fa",
      p1: { hell: "#ffe3ef", mitte: "#ea5c9c", tief: "#8a1f4d", tief2: "#4a0d29", kante: "#fff0f7", kanteDunkel: "#7c1a44", ring: "#ffe3f0",
            griffHell: "#fff3fa", griffMitte: "#e8b3ce", griffTief: "#8c4a6e", griffRing: "#ffffff",
            griffDeckelHell: "#fffafd", griffDeckel: "#f1bfd9", griffDeckelTief: "#a35c83", glut: "#ff7fb6" },
      p2: { hell: "#e9dfff", mitte: "#8c5dd8", tief: "#3f2573", tief2: "#200f45", kante: "#f4edff", kanteDunkel: "#35205f", ring: "#e3d6ff",
            griffHell: "#f2ebff", griffMitte: "#b79ce6", griffTief: "#5a3d91", griffRing: "#ffffff",
            griffDeckelHell: "#f8f4ff", griffDeckel: "#c7b0f0", griffDeckelTief: "#6b4aa8", glut: "#a884ff" },
      puck1: "#fff0f8", puck2: "#e59cbe", puck3: "#9a5b7e", puck4: "#5a2d49",
      puckStrukturHell: "rgba(255,255,255,.55)", puckStrukturDunkel: "rgba(120,55,90,.4)",
      puckGlanz: "rgba(255,255,255,.5)", puckLicht: "rgba(255,255,255,.7)",
      puckKanteHell: "#ffffff", puckKante: "#f2a9c9", puckKanteDunkel: "#6f3f5d",
      puckRing: "#ff4f9e", puckHalo: "#ff7fb8",
      puckMitteHell: "#ffe9f4", puckMitte: "#e7a9c8", puckMitteTief: "#96607f",
      tor0: "#ff4f9e", tor1: "#7f5bff", torSpill: 0.17, torGlut: 0.18
    },
    buben: {
      korpus1: "#3b434e", korpus2: "#161b22", korpus3: "#05070a",
      korpusStruktur: "rgba(160,190,220,.10)", korpusStrukturAlpha: 0.55,
      kanteHell: "#c9d6e4", kanteMitte: "#55616e", kanteDunkel: "#080b0f",
      bandeHell: "#8d9aab", bandeMitte: "#4a5461", bandeDunkel: "#232a33", bandeTief: "#0e1217",
      glanzKante: "rgba(215,255,250,.55)", bandeLicht: "#ff4a4f",
      eis1: "#2a3545", eis2: "#131a24", eis3: "#05080d",
      eisTeam0: "rgba(255,64,72,.12)", eisTeam1: "rgba(215,255,74,.10)",
      eisSpot: "rgba(130,190,255,.20)", eisVignette: "rgba(0,0,0,.72)",
      lipHell: "rgba(200,230,255,.55)", lipMitte: "rgba(140,170,200,.16)", lipDunkel: "rgba(0,0,0,.65)",
      linie: "#e3f4ff", linieGlut: "rgba(130,220,255,.8)",
      postenHell: "#f2f7ff", postenMitte: "#7c8a9b", postenDunkel: "#1a2028",
      rand: "#e13a43",
      p1: { hell: "#ffc0ae", mitte: "#e13a43", tief: "#6e0d14", tief2: "#33060a", kante: "#ffd6cc", kanteDunkel: "#5a0a10", ring: "#ffb3a4",
            griffHell: "#6c7683", griffMitte: "#2c333c", griffTief: "#0b0e13", griffRing: "#ff9a8c",
            griffDeckelHell: "#b9c4d0", griffDeckel: "#4a535f", griffDeckelTief: "#151a21", glut: "#ff4b48" },
      p2: { hell: "#f5ffca", mitte: "#c6ee3a", tief: "#5b7710", tief2: "#2a3a05", kante: "#fbffe2", kanteDunkel: "#4d660b", ring: "#edffb0",
            griffHell: "#6c7683", griffMitte: "#2c333c", griffTief: "#0b0e13", griffRing: "#d7ff4a",
            griffDeckelHell: "#c3cdd8", griffDeckel: "#525b68", griffDeckelTief: "#171c23", glut: "#d7ff4a" },
      puck1: "#a3b1bf", puck2: "#404b57", puck3: "#131920", puck4: "#05080b",
      puckStrukturHell: "rgba(215,235,255,.32)", puckStrukturDunkel: "rgba(0,0,0,.5)",
      puckGlanz: "rgba(200,235,255,.26)", puckLicht: "rgba(230,245,255,.38)",
      puckKanteHell: "#eef6ff", puckKante: "#9bafc2", puckKanteDunkel: "#222d38",
      puckRing: "#ffa14a", puckHalo: "#ff8a3a",
      puckMitteHell: "#63717f", puckMitte: "#222c36", puckMitteTief: "#070b0f",
      tor0: "#ff454c", tor1: "#d7ff4a", torSpill: 0.32, torGlut: 0.26
    }
  };

  /* ------------------------------------------------------------------ DOM */
  const $ = (id) => document.getElementById(id);
  const feld = $("feld");
  const buehne = $("buehne");
  const ctx = feld.getContext("2d");

  /* --------------------------------------------------------------- Zustand */
  let modus = "computer";
  let letzterLokalerModus = "computer";
  let stufe = "mittel";
  let ziel = 7;
  let stil = "normal";
  let stilVorgabe = false;
  let startbildschirm = true;
  let laeuft = false;
  let pausiert = false;
  let L = null;                 // lokale Partie (computer / lokal)
  let onlineStand = null;       // letzter Stand vom Server (online)
  let onlineZiel = null;        // lokales Ziel des eigenen Schlägers
  let onlineEigene = null;      // lokal weiterbewegter eigener Schläger
  let onlineSitz = 0;
  let onlineDu = "host";
  let onlineTick = 0;
  let onlineBlattKey = "";
  let endGemeldet = false;
  let blattArt = "";
  let bannerKey = "";
  let startHinweisText = "";
  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("") : "";
  function neuerBotName(belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(1, belegt || [])[0] || "Gegner";
    return "Gegner";
  }
  let aktuellerBotName = neuerBotName([MENSCH_NAME || "Du"]);
  let drehung = 0;
  let bot = { t: 0 };
  let akk = 0;
  let letzteZeit = 0;
  let letzteOnlineSende = 0;
  let onlineSendeWartet = false;
  let hudCache = "";
  const FX = { spuren: [], effekte: [], puckPuls: 0, pusherPuls: [0, 0], torBlitz: 0, torSeite: -1, zeit: 0, demo: 0 };

  /* ------------------------------------------------------------- Hilfsmittel */
  function emit(was, detail) {
    try { window.dispatchEvent(new CustomEvent("airhockey:" + was, { detail: detail || {} })); } catch (e) {}
  }
  function fehler(code, extra) { return Object.assign({ ok: false, fehler: code }, extra || {}); }
  function istObjekt(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function runden(v) { return Math.round((Number(v) || 0) * 10) / 10; }
  function startX(sitz) { return sitz === 0 ? RAND + PUSH_R + 120 : W - RAND - PUSH_R - 120; }
  function mitteKlemmen(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // Schläger bleibt in seiner Hälfte: ganzer Schläger zwischen Bande und Mittellinie.
  function clampPusher(sitz, x, y) {
    const minY = RAND + PUSH_R, maxY = H - RAND - PUSH_R;
    if (!Number.isFinite(x)) x = startX(sitz);
    if (!Number.isFinite(y)) y = MITTE_Y;
    let minX, maxX;
    if (sitz === 0) { minX = RAND + PUSH_R; maxX = MITTE_X - PUSH_R; }
    else { minX = MITTE_X + PUSH_R; maxX = W - RAND - PUSH_R; }
    return [mitteKlemmen(x, minX, maxX), mitteKlemmen(y, minY, maxY)];
  }
  function yReflect(y) {
    const oben = RAND + PUCK_R, unten = H - RAND - PUCK_R;
    let spanne = unten - oben;
    if (spanne <= 0) return MITTE_Y;
    let v = (y - oben) % (2 * spanne);
    if (v < 0) v += 2 * spanne;
    if (v > spanne) v = 2 * spanne - v;
    return oben + v;
  }

  /* ---------------------------------------------------------------- Einstellungen */
  function stilAusTG() {
    try {
      if (window.TGStil && typeof TGStil.lokal === "function") {
        const s = TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
        if (STILE.indexOf(s) >= 0) return s;
      }
      if (window.TGStil && typeof TGStil.hole === "function") {
        const s = TGStil.hole();
        if (s === "klassisch") return "normal";
        if (STILE.indexOf(s) >= 0) return s;
      }
    } catch (e) {}
    try {
      const s = localStorage.getItem("tg-stil");
      if (s === "klassisch") return "normal";
      if (STILE.indexOf(s) >= 0) return s;
    } catch (e) {}
    return "normal";
  }
  function stilSetzen(s, extern) {
    s = s === "klassisch" ? "normal" : s;
    if (STILE.indexOf(s) < 0) return false;
    stil = s;
    document.documentElement.dataset.stil = s;
    document.body.dataset.stil = s;
    if (extern) stilVorgabe = true;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", s === "maedchen" ? "#fff1f8" : s === "buben" ? "#1c0b10" : "#0b2413");
    return true;
  }
  function einstellungenLaden() {
    try {
      const d = JSON.parse(localStorage.getItem(SPEICHER) || "{}");
      if (d.modus === "computer" || d.modus === "lokal") { modus = d.modus; letzterLokalerModus = d.modus; }
      if (STUFEN.indexOf(d.stufe) >= 0) stufe = d.stufe;
      if (ZIELE.indexOf(Number(d.ziel)) >= 0) ziel = Number(d.ziel);
    } catch (e) {}
  }
  function einstellungenSpeichern() {
    if (modus === "online") return;
    try { localStorage.setItem(SPEICHER, JSON.stringify({ modus, stufe, ziel })); } catch (e) {}
  }

  /* --------------------------------------------------------------- Spielaufbau */
  function neuerPusher(name, sitz) {
    const [x, y] = clampPusher(sitz, startX(sitz), MITTE_Y);
    return { x, y, zieleX: x, zieleY: y, name, puls: 0 };
  }
  function fxLeeren() {
    FX.spuren.length = 0; FX.effekte.length = 0; FX.puckPuls = 0; FX.pusherPuls = [0, 0];
    FX.torBlitz = 0; FX.torSeite = -1; bannerKey = "";
    const b = $("torBanner"); if (b) b.classList.remove("an");
  }

  function starteLokal(m, s, z) {
    const mensch = MENSCH_NAME || (m === "computer" ? "Du" : "Spieler 1");
    if (m === "computer") aktuellerBotName = neuerBotName([mensch]);
    const p0 = neuerPusher(mensch, 0);
    const p1 = neuerPusher(m === "computer" ? aktuellerBotName : "Spieler 2", 1);
    L = {
      modus: m, stufe: s, ziel: z, status: "spiel", phase: "aufschlag", pause: PAUSE_START,
      punkte: [0, 0], puck: { x: MITTE_X, y: MITTE_Y, vx: 0, vy: 0 },
      spieler: [p0, p1], aufschlagZiel: 0, letzterTaeter: -1,
      sieger: "", siegerSitz: -1, meldung: "", tick: 0, t: 0, du: "host", sitz: 0
    };
    bot = { t: 0 };
    onlineStand = null; onlineZiel = null; onlineEigene = null;
    document.body.classList.remove("spiel-online");
    laeuft = true; pausiert = false;
    endGemeldet = false;
    akk = 0;
    fxLeeren();
    blattZu();
    zeigeStart(false);
    $("pauseSymbol").textContent = "Ⅱ";
    passeFeld();
    hudAktualisieren();
  }

  function allePusherHeim(g) {
    for (let i = 0; i < 2; i++) {
      const [x, y] = clampPusher(i, startX(i), MITTE_Y);
      g.spieler[i].x = x; g.spieler[i].y = y;
      g.spieler[i].zieleX = x; g.spieler[i].zieleY = y;
    }
  }
  function puckMitte(g) { g.puck.x = MITTE_X; g.puck.y = MITTE_Y; g.puck.vx = 0; g.puck.vy = 0; }

  function beginneAufschlag(g) {
    g.phase = "aufschlag"; g.pause = PAUSE_AUF;
    allePusherHeim(g);
    puckMitte(g);
  }
  function aufschlag(g) {
    const dir = g.aufschlagZiel === 1 ? 1 : -1;
    const winkel = (Math.random() * 2 - 1) * SERVE_W;
    puckMitte(g);
    g.puck.vx = dir * Math.cos(winkel) * SERVE_V;
    g.puck.vy = Math.sin(winkel) * SERVE_V;
    g.phase = "spiel"; g.pause = 0;
  }

  function torLokal(wer) {
    const g = L;
    if (!g || (wer !== 0 && wer !== 1)) return;
    const P = PALETTEN[stil] || PALETTEN.normal;
    g.punkte[wer]++;
    g.letzterTaeter = wer;
    g.puck.vx = 0; g.puck.vy = 0;
    g.puck.y = Math.max(MITTE_Y - TOR_B / 2 + PUCK_R, Math.min(MITTE_Y + TOR_B / 2 - PUCK_R, g.puck.y));
    g.puck.x = wer === 0 ? W - RAND + 8 : RAND - 8;
    FX.torSeite = 1 - wer; FX.torBlitz = 1.6;
    const zielFarbe = wer === 0 ? P.tor1 : P.tor0;
    const torMitte = wer === 0 ? W - RAND : RAND;
    fxRing(g.puck.x, g.puck.y, zielFarbe, 18, 180, 0.6);
    fxRing(torMitte, MITTE_Y, zielFarbe, 26, 250, 0.78);
    fxRing(g.puck.x, g.puck.y, zielFarbe, 10, 96, 0.34);
    fxFunken(g.puck.x, g.puck.y, wer === 0 ? 1 : -1, 0, zielFarbe, 34);
    fxFunken(torMitte, MITTE_Y, wer === 0 ? 1 : -1, 0, P.tor0, 10);
    const name = g.spieler[wer].name;
    g.aufschlagZiel = 1 - wer;
    if (g.punkte[wer] >= g.ziel) {
      g.status = "ende"; g.phase = "ende"; g.pause = 0;
      g.sieger = name; g.siegerSitz = wer;
      g.meldung = name + " gewinnt " + g.punkte[wer] + " : " + g.punkte[1 - wer] + ".";
      fxLeerenFuerEnde();
      zeigeErgebnisLokal();
      emit("ende", { modus: g.modus, punkte: g.punkte.slice(), sieger: name, siegerSitz: wer });
    } else {
      g.phase = "tor"; g.pause = PAUSE_TOR;
      g.meldung = "Tor für " + name + " – " + g.punkte[0] + " : " + g.punkte[1] + ".";
    }
    if (g.punkte[wer] >= g.ziel) Klang.spiele(g.modus === "lokal" || wer === 0 ? "sieg" : "niederlage", 350);
    else Klang.spiele("tor", 250);
    hudAktualisieren();
  }
  function fxLeerenFuerEnde() { /* Effekte dürfen ausklingen */ }

  /* ------------------------------------------------------------------ Physik */
  function pusherStoss(g, px, py, pvx, pvy, sitz) {
    const rs = PUCK_R + PUSH_R;
    const dx = g.puck.x - px, dy = g.puck.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rs * rs) return false;
    const d = Math.sqrt(d2);
    let nx = 1, ny = 0;
    if (d > 0.0001) { nx = dx / d; ny = dy / d; }
    g.puck.x = px + nx * (rs + 0.05);
    g.puck.y = py + ny * (rs + 0.05);
    const rvx = g.puck.vx - pvx, rvy = g.puck.vy - pvy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      g.puck.vx = (rvx - (1 + E_PUSH) * vn * nx) + pvx * 0.55;
      g.puck.vy = (rvy - (1 + E_PUSH) * vn * ny) + pvy * 0.55;
    }
    const vn2 = g.puck.vx * nx + g.puck.vy * ny;
    if (vn2 < TRENN) {
      g.puck.vx += nx * (TRENN - vn2);
      g.puck.vy += ny * (TRENN - vn2);
    }
    const sp = Math.hypot(g.puck.vx, g.puck.vy);
    if (sp > MAXV) { g.puck.vx *= MAXV / sp; g.puck.vy *= MAXV / sp; }
    // Kollisionseffekt nur bei echtem Aufprall
    if (-vn > 70) {
      const P = PALETTEN[stil] || PALETTEN.normal;
      const farbe = sitz === 0 ? P.p1.glut : P.p2.glut;
      const hx = px + nx * PUSH_R, hy = py + ny * PUSH_R;
      fxFunken(hx, hy, nx, ny, farbe, 9);
      fxRing(hx, hy, farbe, 10, 64, 0.3);
      FX.puckPuls = 1; FX.pusherPuls[sitz] = 1;
      g.treffer = (g.treffer || 0) + 1;
      Klang.spiele("schlaeger", 45);
    }
    return true;
  }

  function pfostenStoss(g, px, py) {
    const rs = PUCK_R + PFOSTEN_R;
    const dx = g.puck.x - px, dy = g.puck.y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rs * rs) return false;
    const d = Math.sqrt(d2);
    let nx = 1, ny = 0;
    if (d > 0.0001) { nx = dx / d; ny = dy / d; }
    g.puck.x = px + nx * (rs + 0.05);
    g.puck.y = py + ny * (rs + 0.05);
    const vn = g.puck.vx * nx + g.puck.vy * ny;
    if (vn < 0) {
      const speed = Math.hypot(g.puck.vx, g.puck.vy);
      g.puck.vx -= 1.9 * vn * nx;
      g.puck.vy -= 1.9 * vn * ny;
      if (speed > 120) {
        const P = PALETTEN[stil] || PALETTEN.normal;
        fxFunken(px, py, nx, ny, P.puckRing, 6);
        FX.puckPuls = 0.8;
        Klang.spiele("wand", 50);
      }
    }
    const vn2 = g.puck.vx * nx + g.puck.vy * ny;
    if (vn2 < WANDMIN) { g.puck.vx += nx * (WANDMIN - vn2); g.puck.vy += ny * (WANDMIN - vn2); }
    const sp = Math.hypot(g.puck.vx, g.puck.vy);
    if (sp > MAXV) { g.puck.vx *= MAXV / sp; g.puck.vy *= MAXV / sp; }
    return true;
  }

  function wandFunke(x, y, nx, ny, speed) {
    if (speed < 120) return;
    const P = PALETTEN[stil] || PALETTEN.normal;
    fxFunken(x, y, nx, ny, P.puckRing, 5);
    FX.puckPuls = Math.max(FX.puckPuls, 0.7);
    Klang.spiele("wand", 50);
  }

  // Bande, Pfosten und Tore. true = Tor gefallen (Partie in Torpause/Ende).
  function wandUndTor(g) {
    const torOben = MITTE_Y - TOR_B / 2, torUnten = MITTE_Y + TOR_B / 2;
    const imMund = g.puck.y > torOben && g.puck.y < torUnten;

    if (g.puck.x <= RAND && imMund && g.puck.x < RAND - 8) { torLokal(1); return true; }
    if (g.puck.x >= W - RAND && imMund && g.puck.x > W - RAND + 8) { torLokal(0); return true; }

    pfostenStoss(g, RAND, torOben);
    pfostenStoss(g, RAND, torUnten);
    pfostenStoss(g, W - RAND, torOben);
    pfostenStoss(g, W - RAND, torUnten);

    // Obere und untere Bande
    if (g.puck.y - PUCK_R < RAND) {
      g.puck.y = RAND + PUCK_R;
      if (g.puck.vy < 0) { wandFunke(g.puck.x, RAND, 0, 1, Math.abs(g.puck.vy)); g.puck.vy = -g.puck.vy * E_WAND; }
      if (g.puck.vy < WANDMIN) g.puck.vy = WANDMIN;
    }
    if (g.puck.y + PUCK_R > H - RAND) {
      g.puck.y = H - RAND - PUCK_R;
      if (g.puck.vy > 0) { wandFunke(g.puck.x, H - RAND, 0, -1, Math.abs(g.puck.vy)); g.puck.vy = -g.puck.vy * E_WAND; }
      if (g.puck.vy > -WANDMIN) g.puck.vy = -WANDMIN;
    }
    // Linke Bande (im Torraum offen)
    if (!imMund && g.puck.x - PUCK_R < RAND) {
      g.puck.x = RAND + PUCK_R;
      if (g.puck.vx < 0) { wandFunke(RAND, g.puck.y, 1, 0, Math.abs(g.puck.vx)); g.puck.vx = -g.puck.vx * E_WAND; }
      if (g.puck.vx < WANDMIN) g.puck.vx = WANDMIN;
    }
    // Rechte Bande (im Torraum offen)
    if (!imMund && g.puck.x + PUCK_R > W - RAND) {
      g.puck.x = W - RAND - PUCK_R;
      if (g.puck.vx > 0) { wandFunke(W - RAND, g.puck.y, -1, 0, Math.abs(g.puck.vx)); g.puck.vx = -g.puck.vx * E_WAND; }
      if (g.puck.vx > -WANDMIN) g.puck.vx = -WANDMIN;
    }

    // Sicherheitsnetz: Puck verlässt den Tisch nie.
    if (g.puck.x < RAND - 12) g.puck.x = RAND - 12;
    if (g.puck.x > W - RAND + 12) g.puck.x = W - RAND + 12;
    if (g.puck.y < RAND + PUCK_R * 0.5) g.puck.y = RAND + PUCK_R * 0.5;
    if (g.puck.y > H - RAND - PUCK_R * 0.5) g.puck.y = H - RAND - PUCK_R * 0.5;
    return false;
  }

  function pusherFolgen(g, dt) {
    for (let i = 0; i < 2; i++) {
      const p = g.spieler[i];
      const tempo = (g.modus === "computer" && i === 1) ? BOT[g.stufe].tempo : PUSH_TEMPO;
      const c = clampPusher(i, p.zieleX, p.zieleY);
      p.zieleX = c[0]; p.zieleY = c[1];
      const dx = c[0] - p.x, dy = c[1] - p.y, d = Math.hypot(dx, dy), mv = tempo * dt;
      if (d <= mv) { p.x = c[0]; p.y = c[1]; }
      else { p.x += dx / d * mv; p.y += dy / d * mv; }
    }
  }

  // Ein Simulationsschritt für die lokale Partie (Bot oder zwei Spieler).
  function schritt(g, dt) {
    if (!g || g.status !== "spiel" || dt <= 0) return;

    if (g.phase === "tor" || g.phase === "aufschlag" || g.phase === "ende") {
      pusherFolgen(g, dt);
      g.pause -= dt;
      if (g.phase === "tor" && g.pause <= 0) beginneAufschlag(g);
      else if (g.phase === "aufschlag" && g.pause <= 0) aufschlag(g);
      return;
    }
    if (g.phase !== "spiel") { pusherFolgen(g, dt); return; }

    const alt = [[g.spieler[0].x, g.spieler[0].y], [g.spieler[1].x, g.spieler[1].y]];
    const neu = [[0, 0], [0, 0]];
    const pv = [[0, 0], [0, 0]];
    for (let i = 0; i < 2; i++) {
      const p = g.spieler[i];
      const tempo = (g.modus === "computer" && i === 1) ? BOT[g.stufe].tempo : PUSH_TEMPO;
      const c = clampPusher(i, p.zieleX, p.zieleY);
      p.zieleX = c[0]; p.zieleY = c[1];
      const dx = c[0] - alt[i][0], dy = c[1] - alt[i][1], d = Math.hypot(dx, dy), mv = tempo * dt;
      if (d <= mv) { neu[i][0] = c[0]; neu[i][1] = c[1]; }
      else { neu[i][0] = alt[i][0] + dx / d * mv; neu[i][1] = alt[i][1] + dy / d * mv; }
      pv[i][0] = (neu[i][0] - alt[i][0]) / dt;
      pv[i][1] = (neu[i][1] - alt[i][1]) / dt;
    }
    const setzePusher = () => {
      for (let i = 0; i < 2; i++) { g.spieler[i].x = neu[i][0]; g.spieler[i].y = neu[i][1]; }
    };

    let maxMove = Math.hypot(g.puck.vx, g.puck.vy) * dt;
    for (let i = 0; i < 2; i++) {
      const d = Math.hypot(neu[i][0] - alt[i][0], neu[i][1] - alt[i][1]);
      if (d > maxMove) maxMove = d;
    }
    let n = Math.ceil(maxMove / 3);
    if (n < 1) n = 1;
    if (n > 48) n = 48;
    const h = dt / n;
    const damp = Math.exp(-REIB * h);

    for (let s = 1; s <= n; s++) {
      const f = s / n;
      const pos = [[0, 0], [0, 0]];
      for (let i = 0; i < 2; i++) {
        pos[i][0] = alt[i][0] + (neu[i][0] - alt[i][0]) * f;
        pos[i][1] = alt[i][1] + (neu[i][1] - alt[i][1]) * f;
      }
      g.puck.x += g.puck.vx * h;
      g.puck.y += g.puck.vy * h;
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < 2; i++) pusherStoss(g, pos[i][0], pos[i][1], pv[i][0], pv[i][1], i);
      }
      g.puck.vx *= damp; g.puck.vy *= damp;
      const sp = Math.hypot(g.puck.vx, g.puck.vy);
      if (sp > MAXV) { g.puck.vx *= MAXV / sp; g.puck.vy *= MAXV / sp; }
      if (wandUndTor(g)) { setzePusher(); return; }
    }
    setzePusher();
  }

  /* -------------------------------------------------------------------- Bot */
  function botEntscheiden(b) {
    const g = L, puck = g.puck, p = g.spieler[1];
    const fehler = b.fehler * (0.35 + 0.5 * Math.sin(g.t * 1.9 + g.ziel * 0.7)) + (Math.random() * 2 - 1) * b.fehler * 0.45;
    let zx, zy;
    if (puck.x > MITTE_X + 6) {
      // Puck in der eigenen Hälfte: schlagen.
      const d = Math.hypot(p.x - puck.x, p.y - puck.y);
      if (d < 150) { zx = puck.x - 130; zy = puck.y + fehler * 0.15; }
      else { zx = puck.x + 52; zy = puck.y + fehler * 0.3; }
    } else {
      // Abwehrreihe vor dem Tor; Puck quer abfangen.
      const linie = 596;
      let py;
      if (puck.vx > 40) {
        const t = (linie - puck.x) / puck.vx;
        py = yReflect(puck.y + puck.vy * Math.max(0, Math.min(0.9, t)));
      } else {
        py = MITTE_Y + (puck.y - MITTE_Y) * 0.45;
      }
      zx = linie; zy = py + fehler;
    }
    const c = clampPusher(1, zx, zy);
    p.zieleX = c[0]; p.zieleY = c[1];
  }
  function botDenken(dt) {
    if (!L || L.modus !== "computer") return;
    bot.t -= dt;
    if (bot.t <= 0 && L.phase === "spiel") {
      bot.t = BOT[stufe].reaktion;
      botEntscheiden(BOT[stufe]);
    }
  }

  /* ------------------------------------------------------------------ Effekte */
  function fxFunken(x, y, nx, ny, farbe, anzahl) {
    for (let i = 0; i < anzahl; i++) {
      const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2.2;
      const s = 90 + Math.random() * 260;
      FX.effekte.push({ art: "funke", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, leben: 0, max: 0.26 + Math.random() * 0.22, farbe, r: 1.8 + Math.random() * 1.8 });
    }
    if (FX.effekte.length > 220) FX.effekte.splice(0, FX.effekte.length - 220);
  }
  function fxRing(x, y, farbe, r0, r1, dauer) {
    FX.effekte.push({ art: "ring", x, y, leben: 0, max: dauer || 0.36, farbe, r0: r0 || 10, r1: r1 || 70 });
  }
  function effekteWeiter(dt) {
    for (let i = FX.effekte.length - 1; i >= 0; i--) {
      const e = FX.effekte[i];
      e.leben += dt;
      if (e.leben >= e.max) { FX.effekte.splice(i, 1); continue; }
      if (e.art === "funke") {
        e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 0.94; e.vy *= 0.94;
      }
    }
    FX.puckPuls = Math.max(0, FX.puckPuls - dt * 4.5);
    FX.pusherPuls[0] = Math.max(0, FX.pusherPuls[0] - dt * 4);
    FX.pusherPuls[1] = Math.max(0, FX.pusherPuls[1] - dt * 4);
    FX.torBlitz = Math.max(0, FX.torBlitz - dt * 1.4);
    if (FX.torBlitz <= 0) FX.torSeite = -1;
    const A = ansichtFuerZeichnung();
    if (A && A.status === "spiel" && A.phase === "spiel") {
      const s = Math.hypot(A.puck.vx, A.puck.vy);
      if (s > 120) { FX.spuren.push({ x: A.puck.x, y: A.puck.y }); if (FX.spuren.length > 16) FX.spuren.shift(); }
      else if (FX.spuren.length) FX.spuren.shift();
    } else if (FX.spuren.length) FX.spuren.length = 0;
  }

  /* ---------------------------------------------------------------- Zeichnen */
  function rr(c, x, y, w, h, r, weiter) {
    r = Math.min(r, w / 2, h / 2);
    if (!weiter) c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r);
    c.closePath();
  }

  function ansichtFuerZeichnung() {
    if (modus === "online") {
      if (!onlineStand || onlineStand.status === "invited") return null;
      return onlineStand;
    }
    return L;
  }

  /* Grafische Bausteine: Farben, Sprite-Zwischenspeicher, weiche Lichter. */
  const G_SPRITES = new Map();
  const G_GLOW = new Map();
  let G_TISCH = { schluessel: "", canvas: null };

  function spriteCanvas(bw, bh, malen) {
    const cv = document.createElement("canvas");
    cv.width = bw; cv.height = bh;
    const g = cv.getContext("2d");
    malen(g, bw, bh);
    return cv;
  }
  function hexRgb(hex) {
    const h = String(hex).replace("#", "");
    const v = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
    const n = parseInt(v, 16);
    if (!Number.isFinite(n)) return "255,255,255";
    return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
  }
  function rgba(hex, a) { return "rgba(" + hexRgb(hex) + "," + a + ")"; }
  function rngSaat(s) {
    let x = (s >>> 0) || 1;
    return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
  }
  // Weicher Lichtschein (additiv) als fertiges Sprite – spart Gradienten je Bild.
  function glowSprite(farbe) {
    const key = String(farbe);
    let cv = G_GLOW.get(key);
    if (cv) return cv;
    const rgb = hexRgb(farbe);
    cv = spriteCanvas(128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, `rgba(${rgb},0.9)`);
      gr.addColorStop(0.28, `rgba(${rgb},0.5)`);
      gr.addColorStop(0.62, `rgba(${rgb},0.14)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    G_GLOW.set(key, cv);
    return cv;
  }
  // Sehr feine Körnung der Eisfläche (als Muster, einmal gebaut).
  function koernung(c) {
    const key = "korn";
    let cv = G_SPRITES.get(key);
    if (!cv) {
      cv = spriteCanvas(96, 96, (g) => {
        const rnd = rngSaat(1337);
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.055)" : "rgba(0,0,0,.065)";
          g.fillRect(rnd() * 96, rnd() * 96, 1 + rnd() * 1.6, 1);
        }
      });
      G_SPRITES.set(key, cv);
    }
    return c.createPattern(cv, "repeat");
  }

  /* ------------------------------------------------------------------ Tisch */
  function kreuzMarken(c, cx, cy, r) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
      c.lineTo(cx + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7));
      c.stroke();
    }
  }

  function tischZeichnen(c, P, stilName) {
    const flx = RAND, fly = RAND, flw = W - 2 * RAND, flh = H - 2 * RAND;
    const torO = MITTE_Y - TOR_B / 2, torU = MITTE_Y + TOR_B / 2;

    // 1. Schattenwurf unter dem Tisch
    c.save();
    c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 22; c.shadowOffsetY = 9;
    rr(c, 5, 5, W - 10, H - 10, 42); c.fillStyle = "#040404"; c.fill();
    c.restore();

    // 2. Korpus mit Materialstruktur
    c.save();
    rr(c, 3, 3, W - 6, H - 6, 44); c.clip();
    const korpus = c.createLinearGradient(0, 0, W * 0.35, H);
    korpus.addColorStop(0, P.korpus1); korpus.addColorStop(0.5, P.korpus2); korpus.addColorStop(1, P.korpus3);
    c.fillStyle = korpus; c.fillRect(0, 0, W, H);
    if (stilName === "buben") {
      // Gebürsteter Stahl: feine schräge Faser
      c.save(); c.globalAlpha = P.korpusStrukturAlpha; c.strokeStyle = P.korpusStruktur; c.lineWidth = 1;
      for (let i = -H; i < W + H; i += 7) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); }
      c.restore();
    } else if (stilName === "maedchen") {
      // Perlglanz: weiche Bänder
      const sch = c.createLinearGradient(0, 0, W, H);
      sch.addColorStop(0, "rgba(255,255,255,.5)"); sch.addColorStop(0.32, "rgba(255,255,255,.04)");
      sch.addColorStop(0.62, "rgba(255,170,215,.22)"); sch.addColorStop(1, "rgba(255,255,255,.3)");
      c.fillStyle = sch; c.fillRect(0, 0, W, H);
    } else {
      // Holzmaserung (deterministisch, einmal je Neuaufbau)
      c.save(); c.strokeStyle = P.korpusStruktur; c.lineWidth = 1.4;
      const rnd = rngSaat(4242);
      for (let i = 0; i < 46; i++) {
        const y0 = rnd() * H, ph = rnd() * 6.28, amp = 2 + rnd() * 5;
        c.beginPath();
        for (let x = 0; x <= W; x += 20) {
          const y = y0 + Math.sin(x * 0.012 + ph) * amp + Math.sin(x * 0.031 + ph * 2) * amp * 0.3;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.globalAlpha = P.korpusStrukturAlpha * (0.5 + rnd() * 0.5);
        c.stroke();
      }
      c.restore();
    }
    // Licht oben, Schatten unten, Seitenverlauf
    const kLicht = c.createLinearGradient(0, 0, 0, H);
    kLicht.addColorStop(0, "rgba(255,255,255,.24)"); kLicht.addColorStop(0.1, "rgba(255,255,255,.03)");
    kLicht.addColorStop(0.82, "rgba(0,0,0,0)"); kLicht.addColorStop(1, "rgba(0,0,0,.45)");
    c.fillStyle = kLicht; c.fillRect(0, 0, W, H);
    const kQuer = c.createLinearGradient(0, 0, W, 0);
    kQuer.addColorStop(0, "rgba(255,255,255,.12)"); kQuer.addColorStop(0.16, "rgba(255,255,255,0)");
    kQuer.addColorStop(0.85, "rgba(0,0,0,0)"); kQuer.addColorStop(1, "rgba(0,0,0,.3)");
    c.fillStyle = kQuer; c.fillRect(0, 0, W, H);
    c.restore();

    // 3. Lichtkante des Korpus (Licht von oben links)
    c.save();
    const kante = c.createLinearGradient(0, 0, W, H);
    kante.addColorStop(0, P.kanteHell); kante.addColorStop(0.45, P.kanteMitte); kante.addColorStop(1, P.kanteDunkel);
    rr(c, 4.5, 4.5, W - 9, H - 9, 42); c.lineWidth = 3; c.strokeStyle = kante; c.stroke();
    rr(c, 7.5, 7.5, W - 15, H - 15, 39); c.lineWidth = 1.1; c.strokeStyle = "rgba(255,255,255,.16)"; c.stroke();
    c.restore();

    // 4. Bande: erhabener, leicht metallischer Rahmen
    const bx = RAND - 19, by = RAND - 19, bB = flw + 38, bH = flh + 38, bR = 34;
    c.save();
    const bande = c.createLinearGradient(bx, by, bx + bB, by + bH);
    bande.addColorStop(0, P.bandeHell); bande.addColorStop(0.34, P.bandeMitte);
    bande.addColorStop(0.7, P.bandeDunkel); bande.addColorStop(1, P.bandeTief);
    rr(c, bx, by, bB, bH, bR); c.fillStyle = bande; c.fill();
    // äußere Glanzkante
    rr(c, bx + 0.8, by + 0.8, bB - 1.6, bH - 1.6, bR - 1); c.lineWidth = 1.8;
    const randLicht = c.createLinearGradient(bx, by, bx + bB, by + bH);
    randLicht.addColorStop(0, P.glanzKante); randLicht.addColorStop(0.5, "rgba(255,255,255,.08)"); randLicht.addColorStop(1, "rgba(0,0,0,.45)");
    c.strokeStyle = randLicht; c.stroke();
    // feine Metallstreifen nur auf der Bande
    c.save();
    c.beginPath(); rr(c, bx, by, bB, bH, bR, true); rr(c, flx, fly, flw, flh, 22, true);
    c.clip("evenodd");
    c.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const a = i / 24;
      c.strokeStyle = i % 2 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.06)";
      c.beginPath(); c.moveTo(bx, by + a * bH); c.lineTo(bx + bB, by + a * bH); c.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12;
      c.strokeStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.05)";
      c.beginPath(); c.moveTo(bx + a * bB, by); c.lineTo(bx + a * bB, by + bH); c.stroke();
    }
    c.restore();
    // dezente Lichtlinie an der Innenkante der Bande
    c.save();
    rr(c, flx - 4.6, fly - 4.6, flw + 9.2, flh + 9.2, 25);
    c.lineWidth = 2; c.strokeStyle = P.bandeLicht; c.globalAlpha = 0.7;
    c.shadowColor = P.bandeLicht; c.shadowBlur = 7; c.stroke();
    c.restore();
    // kleine Schrauben auf den Bandenecken (Metall-Look)
    for (const [sx, sy] of [[bx + 15, by + 15], [bx + bB - 15, by + 15], [bx + 15, by + bH - 15], [bx + bB - 15, by + bH - 15]]) {
      c.save();
      c.beginPath(); c.arc(sx, sy, 5.2, 0, Math.PI * 2);
      const sg = c.createRadialGradient(sx - 1.8, sy - 1.8, 0.4, sx, sy, 5.6);
      sg.addColorStop(0, P.postenHell); sg.addColorStop(0.6, P.postenMitte); sg.addColorStop(1, P.postenDunkel);
      c.fillStyle = sg; c.fill();
      c.lineWidth = 1; c.strokeStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.moveTo(sx - 2.6, sy + 2.2); c.lineTo(sx + 2.6, sy - 2.2); c.stroke();
      c.restore();
    }
    c.restore();

    // 5. Spielfläche
    c.save();
    rr(c, flx, fly, flw, flh, 22); c.clip();
    const eis = c.createLinearGradient(flx, fly, flx + flw * 0.8, fly + flh);
    eis.addColorStop(0, P.eis1); eis.addColorStop(0.52, P.eis2); eis.addColorStop(1, P.eis3);
    c.fillStyle = eis; c.fillRect(flx - 2, fly - 2, flw + 4, flh + 4);
    // sanfte Tönung der beiden Hälften in Teamfarbe
    const hg1 = c.createLinearGradient(flx, 0, MITTE_X, 0);
    hg1.addColorStop(0, P.eisTeam0); hg1.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = hg1; c.fillRect(flx, fly, flw / 2, flh);
    const hg2 = c.createLinearGradient(W - flx, 0, MITTE_X, 0);
    hg2.addColorStop(0, P.eisTeam1); hg2.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = hg2; c.fillRect(MITTE_X, fly, flw / 2, flh);
    // große weiche Lichtfläche oben links
    const spot = c.createRadialGradient(flx + flw * 0.3, fly + flh * 0.12, 20, flx + flw * 0.3, fly + flh * 0.12, flw * 0.62);
    spot.addColorStop(0, P.eisSpot); spot.addColorStop(0.55, "rgba(255,255,255,.04)"); spot.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = spot; c.fillRect(flx, fly, flw, flh);
    // schräge, weich auslaufende Fensterreflexe
    c.save();
    c.translate(MITTE_X, MITTE_Y); c.rotate(-0.3);
    for (const [sx, sw, sa] of [[-360, 95, 0.10], [-245, 34, 0.07], [40, 150, 0.055], [225, 26, 0.05]]) {
      const g = c.createLinearGradient(sx - sw, 0, sx + sw, 0);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, `rgba(255,255,255,${sa})`); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.fillRect(sx - sw, -520, sw * 2, 1040);
    }
    c.restore();
    // feine Körnung
    const korn = koernung(c);
    if (korn) { c.save(); c.globalAlpha = 0.55; c.fillStyle = korn; c.fillRect(flx, fly, flw, flh); c.restore(); }
    // Vignette
    const vig = c.createRadialGradient(MITTE_X, MITTE_Y, 140, MITTE_X, MITTE_Y, 680);
    vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(0.62, "rgba(0,0,0,.06)"); vig.addColorStop(1, P.eisVignette);
    c.fillStyle = vig; c.fillRect(flx, fly, flw, flh);
    // Schattenwurf der Bande auf das Eis
    c.save();
    c.shadowColor = "rgba(0,0,0,.85)"; c.shadowBlur = 16; c.shadowOffsetY = 5;
    c.lineWidth = 16; c.strokeStyle = "rgba(0,0,0,.5)";
    rr(c, flx - 8, fly - 8, flw + 16, flh + 16, 27); c.stroke();
    c.restore();
    // helle Lichtkante zum Eis hin
    c.save();
    const lip = c.createLinearGradient(flx, fly, flx + flw, fly + flh);
    lip.addColorStop(0, P.lipHell); lip.addColorStop(0.5, P.lipMitte); lip.addColorStop(1, P.lipDunkel);
    rr(c, flx + 1.3, fly + 1.3, flw - 2.6, flh - 2.6, 21); c.lineWidth = 2.4; c.strokeStyle = lip; c.stroke();
    c.restore();

    // Markierungen
    c.save();
    c.lineCap = "round"; c.lineJoin = "round";
    c.shadowColor = P.linieGlut; c.shadowBlur = 5;
    // Mittellinie, zu den Enden weich auslaufend
    const ml = c.createLinearGradient(0, fly, 0, fly + flh);
    ml.addColorStop(0, "rgba(255,255,255,0)"); ml.addColorStop(0.08, P.linie);
    ml.addColorStop(0.92, P.linie); ml.addColorStop(1, "rgba(255,255,255,0)");
    c.strokeStyle = ml; c.globalAlpha = 0.62; c.lineWidth = 3;
    c.beginPath(); c.moveTo(MITTE_X, fly + 6); c.lineTo(MITTE_X, fly + flh - 6); c.stroke();
    c.strokeStyle = P.linie; c.globalAlpha = 0.3; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(MITTE_X - 5, fly + 16); c.lineTo(MITTE_X - 5, fly + flh - 16); c.stroke();
    c.beginPath(); c.moveTo(MITTE_X + 5, fly + 16); c.lineTo(MITTE_X + 5, fly + flh - 16); c.stroke();
    // Mittelkreis (doppelter Ring) und Anspielpunkt
    c.globalAlpha = 0.55; c.lineWidth = 3;
    c.beginPath(); c.arc(MITTE_X, MITTE_Y, 78, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.26; c.lineWidth = 1.2;
    c.beginPath(); c.arc(MITTE_X, MITTE_Y, 86, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.62;
    c.beginPath(); c.arc(MITTE_X, MITTE_Y, 5.5, 0, Math.PI * 2); c.fillStyle = P.linie; c.fill();
    c.globalAlpha = 0.38; c.lineWidth = 1.6;
    c.beginPath(); c.arc(MITTE_X, MITTE_Y, 10.5, 0, Math.PI * 2); c.stroke();
    // Anspielkreise links und rechts
    for (const cx of [250, 750]) {
      c.globalAlpha = 0.36; c.lineWidth = 2.4;
      c.beginPath(); c.arc(cx, MITTE_Y, 48, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 0.18; c.lineWidth = 1.2;
      c.beginPath(); c.arc(cx, MITTE_Y, 56, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 0.45;
      c.beginPath(); c.arc(cx, MITTE_Y, 3.5, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.3; c.lineWidth = 2;
      kreuzMarken(c, cx, MITTE_Y, 48);
    }
    // Torräume: dezente Fläche, Bogen und feine Zweitlinie
    for (let seite = 0; seite < 2; seite++) {
      const links = seite === 0;
      const farbe = links ? P.tor0 : P.tor1;
      const gx = links ? RAND : W - RAND;
      c.save();
      c.shadowBlur = 4;
      const bogen = c.createRadialGradient(gx, MITTE_Y, 20, gx, MITTE_Y, 132);
      bogen.addColorStop(0, rgba(farbe, 0.2)); bogen.addColorStop(1, rgba(farbe, 0.02));
      c.beginPath();
      if (links) { c.arc(gx, MITTE_Y, 132, -0.95, 0.95); c.lineTo(gx, MITTE_Y); }
      else { c.arc(gx, MITTE_Y, 132, Math.PI - 0.95, Math.PI + 0.95); c.lineTo(gx, MITTE_Y); }
      c.closePath(); c.fillStyle = bogen; c.fill();
      c.strokeStyle = P.linie; c.fillStyle = P.linie;
      c.globalAlpha = 0.5; c.lineWidth = 2.6;
      c.beginPath();
      if (links) c.arc(gx, MITTE_Y, 132, -0.95, 0.95);
      else c.arc(gx, MITTE_Y, 132, Math.PI - 0.95, Math.PI + 0.95);
      c.stroke();
      c.globalAlpha = 0.2; c.lineWidth = 1.2;
      c.beginPath();
      if (links) c.arc(gx, MITTE_Y, 141, -0.95, 0.95);
      else c.arc(gx, MITTE_Y, 141, Math.PI - 0.95, Math.PI + 0.95);
      c.stroke();
      c.restore();
    }
    // dezentes Logo auf dem Eis
    c.save();
    c.globalAlpha = 0.10; c.fillStyle = P.linie; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "900 26px system-ui, 'Segoe UI', sans-serif";
    try { c.letterSpacing = "5px"; } catch (e) {}
    c.fillText("TRASHY GECKO", MITTE_X, MITTE_Y + 148);
    c.font = "700 12px system-ui, 'Segoe UI', sans-serif";
    try { c.letterSpacing = "9px"; } catch (e2) {}
    c.globalAlpha = 0.08;
    c.fillText("AIRHOCKEY", MITTE_X, MITTE_Y + 170);
    c.restore();
    c.restore(); // Spielfläche

    // 6. Tore: dunkle Kammer, Netz, leuchtende Umrandung, Pfosten
    for (let seite = 0; seite < 2; seite++) {
      const links = seite === 0;
      const farbe = seite === 0 ? P.tor0 : P.tor1;
      const gx0 = links ? RAND - 22 : W - RAND - 8;
      const gw = 30;
      const mx = links ? RAND + 4 : W - RAND - 4;
      // Lichtschein auf dem Eis vor dem Tor
      c.save();
      c.globalCompositeOperation = "lighter"; c.globalAlpha = P.torSpill != null ? P.torSpill : 0.32;
      const rg = c.createRadialGradient(mx, MITTE_Y, 8, mx, MITTE_Y, 190);
      rg.addColorStop(0, rgba(farbe, 0.9)); rg.addColorStop(0.4, rgba(farbe, 0.35)); rg.addColorStop(1, rgba(farbe, 0));
      c.fillStyle = rg; c.beginPath(); c.arc(mx, MITTE_Y, 190, 0, Math.PI * 2); c.fill();
      c.restore();
      // dunkle Torluke
      c.save();
      rr(c, gx0, torO - 5, gw, TOR_B + 10, 12);
      const kammer = c.createLinearGradient(links ? gx0 + gw : gx0, 0, links ? gx0 : gx0 + gw, 0);
      kammer.addColorStop(0, "#071015"); kammer.addColorStop(0.55, "#03080b"); kammer.addColorStop(1, "#010304");
      c.fillStyle = kammer; c.fill();
      c.save();
      rr(c, gx0 + 2, torO - 3, gw - 4, TOR_B + 6, 10); c.clip();
      c.strokeStyle = farbe; c.globalAlpha = 0.2; c.lineWidth = 1;
      for (let yy = torO - 12; yy < torU + 16; yy += 9) { c.beginPath(); c.moveTo(gx0, yy); c.lineTo(gx0 + gw, yy + 7); c.stroke(); }
      for (let xx = gx0 - 12; xx < gx0 + gw + 12; xx += 9) { c.beginPath(); c.moveTo(xx, torO); c.lineTo(xx + 6, torU); c.stroke(); }
      c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.6;
      const innen = c.createLinearGradient(links ? gx0 + gw : gx0, MITTE_Y, links ? gx0 : gx0 + gw, MITTE_Y);
      innen.addColorStop(0, rgba(farbe, 0.85)); innen.addColorStop(1, rgba(farbe, 0));
      c.fillStyle = innen; c.fillRect(gx0, torO - 4, gw, TOR_B + 8);
      c.restore();
      // Neonrahmen um die Torluke
      c.save();
      c.shadowColor = farbe; c.shadowBlur = 12;
      c.lineWidth = 2.4; c.strokeStyle = farbe; c.globalAlpha = 0.95;
      rr(c, gx0, torO - 5, gw, TOR_B + 10, 12); c.stroke();
      c.restore();
      // helle Torlinie am Eisrand
      c.save();
      c.shadowColor = farbe; c.shadowBlur = 8;
      c.strokeStyle = "#ffffff"; c.globalAlpha = 0.82; c.lineWidth = 2;
      const lx = links ? RAND + 1 : W - RAND - 1;
      c.beginPath(); c.moveTo(lx, torO + 2); c.lineTo(lx, torU - 2); c.stroke();
      c.restore();
      c.restore();
      // Pfosten (Metallkugeln mit farbigem Lichtsaum)
      for (const py of [torO, torU]) {
        const px = links ? RAND : W - RAND;
        c.save();
        c.shadowColor = "rgba(0,0,0,.65)"; c.shadowBlur = 6; c.shadowOffsetY = 2;
        c.beginPath(); c.arc(px, py, PFOSTEN_R + 0.8, 0, Math.PI * 2);
        const pg = c.createRadialGradient(px - 3, py - 3.2, 0.8, px, py, PFOSTEN_R + 2);
        pg.addColorStop(0, P.postenHell); pg.addColorStop(0.5, P.postenMitte); pg.addColorStop(1, P.postenDunkel);
        c.fillStyle = pg; c.fill();
        c.restore();
        c.save();
        c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.5; c.strokeStyle = farbe; c.lineWidth = 1.4;
        c.beginPath(); c.arc(px, py, PFOSTEN_R - 0.4, 0, Math.PI * 2); c.stroke();
        c.restore();
        c.beginPath(); c.arc(px, py, PFOSTEN_R + 0.8, 0, Math.PI * 2);
        c.lineWidth = 1.2; c.strokeStyle = "rgba(0,0,0,.5)"; c.stroke();
      }
    }
  }

  function tischBauen(P, stilName, bw, bh, dreh) {
    return spriteCanvas(bw, bh, (c) => {
      c.save();
      c.translate(bw / 2, bh / 2);
      c.rotate(dreh * Math.PI / 2);
      const sk = dreh === 0 ? bw / W : bh / W;
      c.scale(sk, sk);
      c.translate(-W / 2, -H / 2);
      tischZeichnen(c, P, stilName);
      c.restore();
    });
  }

  /* -------------------------------------------------------- Puck & Schläger */
  // Puck: 256 px für 64 Welteinheiten (4 px je Einheit) – inkl. Schatten.
  function puckSprite(P) {
    const key = "puck:" + stil;
    let cv = G_SPRITES.get(key);
    if (cv) return cv;
    const S = 256, M = S / 2, u = S / 64, R = PUCK_R * u;
    cv = spriteCanvas(S, S, (g) => {
      // weicher Schlagschatten (Licht oben links)
      g.save();
      let sh = g.createRadialGradient(M + 5 * u, M + 7 * u, R * 0.2, M + 5 * u, M + 7 * u, R * 1.3);
      sh.addColorStop(0, "rgba(0,0,0,.46)"); sh.addColorStop(0.6, "rgba(0,0,0,.26)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sh; g.beginPath(); g.arc(M + 5 * u, M + 7 * u, R * 1.3, 0, Math.PI * 2); g.fill();
      sh = g.createRadialGradient(M + 1.2 * u, M + 1.8 * u, R * 0.2, M + 1.2 * u, M + 1.8 * u, R * 1.08);
      sh.addColorStop(0, "rgba(0,0,0,.6)"); sh.addColorStop(0.85, "rgba(0,0,0,.42)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sh; g.beginPath(); g.arc(M + 1.2 * u, M + 1.8 * u, R * 1.08, 0, Math.PI * 2); g.fill();
      g.restore();

      // Metallkörper
      g.save();
      g.beginPath(); g.arc(M, M, R, 0, Math.PI * 2); g.clip();
      const body = g.createLinearGradient(M - R, M - R, M + R, M + R);
      body.addColorStop(0, P.puck1); body.addColorStop(0.42, P.puck2); body.addColorStop(0.78, P.puck3); body.addColorStop(1, P.puck4);
      g.fillStyle = body; g.fillRect(M - R, M - R, R * 2, R * 2);
      // konzentrische Drehriefen (gebrüstetes Metall)
      const rnd = rngSaat(7331);
      for (let i = 0; i < 46; i++) {
        g.beginPath(); g.arc(M, M, R * (0.2 + rnd() * 0.78), 0, Math.PI * 2);
        g.lineWidth = 0.7 + rnd() * 1.4;
        g.strokeStyle = rnd() > 0.5 ? P.puckStrukturHell : P.puckStrukturDunkel;
        g.globalAlpha = 0.35 + rnd() * 0.4;
        g.stroke();
      }
      g.globalAlpha = 1;
      // breiter Glanz oben links
      const gl = g.createLinearGradient(M - R, M - R, M + R * 0.4, M + R * 0.5);
      gl.addColorStop(0, P.puckGlanz); gl.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gl; g.beginPath(); g.ellipse(M, M, R, R, 0, 0, Math.PI * 2); g.fill();
      // schräger Lichtreflex
      g.save(); g.rotate(-0.62);
      const band = g.createLinearGradient(0, -R * 0.78, 0, -R * 0.3);
      band.addColorStop(0, "rgba(255,255,255,0)"); band.addColorStop(0.5, P.puckLicht); band.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = band; g.fillRect(-R * 1.2, -R * 0.78, R * 2.4, R * 0.48);
      g.restore();
      g.restore();

      // Außenfase
      const kante = g.createLinearGradient(M - R, M - R, M + R, M + R);
      kante.addColorStop(0, P.puckKanteHell); kante.addColorStop(0.5, P.puckKante); kante.addColorStop(1, P.puckKanteDunkel);
      g.lineWidth = 2.6 * u; g.strokeStyle = kante;
      g.beginPath(); g.arc(M, M, R - 1.3 * u, 0, Math.PI * 2); g.stroke();

      // dunkle Nut + farbiger Zierring
      g.lineWidth = 0.9 * u; g.strokeStyle = "rgba(0,0,0,.55)";
      g.beginPath(); g.arc(M, M, R * 0.86, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(M, M, R * 0.70, 0, Math.PI * 2); g.stroke();
      g.save();
      g.shadowColor = P.puckHalo; g.shadowBlur = 3 * u;
      g.lineWidth = 1.6 * u; g.strokeStyle = P.puckRing;
      g.beginPath(); g.arc(M, M, R * 0.78, 0, Math.PI * 2); g.stroke();
      g.restore();

      // vertiefte Mitte
      const mitte = g.createRadialGradient(M - R * 0.22, M - R * 0.26, R * 0.02, M, M, R * 0.62);
      mitte.addColorStop(0, P.puckMitteHell); mitte.addColorStop(0.55, P.puckMitte); mitte.addColorStop(1, P.puckMitteTief);
      g.beginPath(); g.arc(M, M, R * 0.58, 0, Math.PI * 2); g.fillStyle = mitte; g.fill();
      g.lineWidth = 1.2 * u; g.strokeStyle = "rgba(0,0,0,.45)";
      g.beginPath(); g.arc(M, M, R * 0.58, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 0.8 * u; g.strokeStyle = P.puckKanteHell; g.globalAlpha = 0.5;
      g.beginPath(); g.arc(M, M, R * 0.52, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      g.globalAlpha = 1;
      // dezenter Glanzpunkt
      const punkt = g.createRadialGradient(M - R * 0.34, M - R * 0.38, 0, M - R * 0.34, M - R * 0.38, R * 0.3);
      punkt.addColorStop(0, "rgba(255,255,255,.85)"); punkt.addColorStop(0.4, "rgba(255,255,255,.35)"); punkt.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = punkt; g.beginPath(); g.arc(M - R * 0.34, M - R * 0.38, R * 0.3, 0, Math.PI * 2); g.fill();
      // Reflex der Bande unten rechts
      g.globalAlpha = 0.35; g.lineWidth = 0.9 * u; g.strokeStyle = P.puckHalo;
      g.beginPath(); g.arc(M, M, R - 2.4 * u, Math.PI * 0.12, Math.PI * 0.62); g.stroke();
    });
    G_SPRITES.set(key, cv);
    return cv;
  }

  // Schläger: 576 px für 144 Welteinheiten (4 px je Einheit) – inkl. Schatten.
  function pusherSprite(P, sitz) {
    const key = "pusher:" + stil + ":" + sitz;
    let cv = G_SPRITES.get(key);
    if (cv) return cv;
    const f = sitz === 0 ? P.p1 : P.p2;
    const S = 576, M = S / 2, u = S / 144, R = PUSH_R * u;
    cv = spriteCanvas(S, S, (g) => {
      // Schattenwurf + Kontaktschatten
      g.save();
      let sh = g.createRadialGradient(M + 5 * u, M + 7 * u, R * 0.25, M + 5 * u, M + 7 * u, R * 1.28);
      sh.addColorStop(0, "rgba(0,0,0,.48)"); sh.addColorStop(0.62, "rgba(0,0,0,.26)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sh; g.beginPath(); g.arc(M + 5 * u, M + 7 * u, R * 1.28, 0, Math.PI * 2); g.fill();
      sh = g.createRadialGradient(M + 1.4 * u, M + 2 * u, R * 0.3, M + 1.4 * u, M + 2 * u, R * 1.05);
      sh.addColorStop(0, "rgba(0,0,0,.58)"); sh.addColorStop(0.86, "rgba(0,0,0,.4)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = sh; g.beginPath(); g.arc(M + 1.4 * u, M + 2 * u, R * 1.05, 0, Math.PI * 2); g.fill();
      g.restore();

      // Scheibenkörper
      g.save();
      g.beginPath(); g.arc(M, M, R, 0, Math.PI * 2); g.clip();
      const body = g.createRadialGradient(M - R * 0.36, M - R * 0.42, R * 0.05, M + R * 0.12, M + R * 0.2, R * 1.22);
      body.addColorStop(0, f.hell); body.addColorStop(0.42, f.mitte); body.addColorStop(0.82, f.tief); body.addColorStop(1, f.tief2);
      g.fillStyle = body; g.fillRect(M - R, M - R, R * 2, R * 2);
      // feine Drehriefen
      const rnd = rngSaat(8800 + sitz * 77);
      for (let i = 0; i < 30; i++) {
        g.beginPath(); g.arc(M, M, R * (0.56 + rnd() * 0.4), 0, Math.PI * 2);
        g.lineWidth = 0.8 + rnd() * 1.6;
        g.strokeStyle = rnd() > 0.5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.10)";
        g.stroke();
      }
      // Lichtkeil oben links
      const gl = g.createLinearGradient(M - R, M - R, M, M);
      gl.addColorStop(0, "rgba(255,255,255,.5)"); gl.addColorStop(0.5, "rgba(255,255,255,.12)"); gl.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gl; g.beginPath(); g.arc(M, M, R, 0, Math.PI * 2); g.fill();
      // heller Glanzbogen
      g.save(); g.lineCap = "round";
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2.2 * u;
      g.shadowColor = "rgba(255,255,255,.7)"; g.shadowBlur = 2 * u;
      g.beginPath(); g.arc(M, M, R - 4 * u, Math.PI * 1.08, Math.PI * 1.55); g.stroke();
      g.restore();
      // acht Mulden am Rand (Luftlöcher)
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.39;
        const hx = M + Math.cos(a) * R * 0.72, hy = M + Math.sin(a) * R * 0.72;
        g.beginPath(); g.arc(hx, hy, R * 0.055, 0, Math.PI * 2);
        g.fillStyle = "rgba(0,0,0,.3)"; g.fill();
        g.beginPath(); g.arc(hx - u, hy - u, R * 0.05, Math.PI * 0.1, Math.PI * 0.9);
        g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 0.9 * u; g.stroke();
      }
      // Randreflex unten rechts in Teamfarbe
      g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.3;
      g.strokeStyle = f.glut; g.lineWidth = 2.4 * u;
      g.beginPath(); g.arc(M, M, R - 3 * u, Math.PI * 0.1, Math.PI * 0.6); g.stroke();
      g.restore();
      g.restore(); // Scheibe

      // Außenfase
      let kante = g.createLinearGradient(M - R, M - R, M + R, M + R);
      kante.addColorStop(0, "#ffffff"); kante.addColorStop(0.35, f.kante); kante.addColorStop(1, f.kanteDunkel);
      g.lineWidth = 2.4 * u; g.strokeStyle = kante;
      g.beginPath(); g.arc(M, M, R - 1.2 * u, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.0 * u; g.strokeStyle = "rgba(0,0,0,.5)";
      g.beginPath(); g.arc(M, M, R + 0.2 * u, 0, Math.PI * 2); g.stroke();

      // Griff (Knauf) mit Schattenwurf
      const rk = R * 0.44;
      g.save();
      g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 4 * u; g.shadowOffsetY = 2.5 * u; g.shadowOffsetX = 1.5 * u;
      g.beginPath(); g.arc(M, M, rk, 0, Math.PI * 2);
      const seite = g.createLinearGradient(M - rk, M - rk, M + rk, M + rk);
      seite.addColorStop(0, f.griffHell); seite.addColorStop(0.45, f.griffMitte); seite.addColorStop(1, f.griffTief);
      g.fillStyle = seite; g.fill();
      g.restore();
      // Rändelung am Knaufrand
      g.save();
      g.beginPath(); g.arc(M, M, rk, 0, Math.PI * 2); g.clip();
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        g.beginPath();
        g.moveTo(M + Math.cos(a) * rk * 0.74, M + Math.sin(a) * rk * 0.74);
        g.lineTo(M + Math.cos(a) * rk, M + Math.sin(a) * rk);
        g.strokeStyle = i % 2 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.24)";
        g.lineWidth = rk * 0.07; g.stroke();
      }
      g.restore();
      // Knaufdeckel
      const deckel = g.createRadialGradient(M - rk * 0.34, M - rk * 0.4, rk * 0.04, M + rk * 0.1, M + rk * 0.12, rk * 0.92);
      deckel.addColorStop(0, f.griffDeckelHell); deckel.addColorStop(0.55, f.griffDeckel); deckel.addColorStop(1, f.griffDeckelTief);
      g.beginPath(); g.arc(M, M, rk * 0.76, 0, Math.PI * 2); g.fillStyle = deckel; g.fill();
      g.lineWidth = 1.3 * u; g.strokeStyle = f.griffRing; g.globalAlpha = 0.85;
      g.beginPath(); g.arc(M, M, rk * 0.76, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      // Farbmarke in der Mitte
      g.beginPath(); g.arc(M, M, rk * 0.34, 0, Math.PI * 2); g.fillStyle = f.mitte; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
      g.lineWidth = 0.9 * u; g.strokeStyle = "rgba(0,0,0,.35)";
      g.beginPath(); g.arc(M, M, rk * 0.34, 0, Math.PI * 2); g.stroke();
      // Glanzpunkt
      const pkt = g.createRadialGradient(M - rk * 0.36, M - rk * 0.4, 0, M - rk * 0.36, M - rk * 0.4, rk * 0.36);
      pkt.addColorStop(0, "rgba(255,255,255,.9)"); pkt.addColorStop(0.45, "rgba(255,255,255,.35)"); pkt.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = pkt; g.beginPath(); g.arc(M - rk * 0.36, M - rk * 0.4, rk * 0.36, 0, Math.PI * 2); g.fill();
      // Lichtkante des Knaufs
      g.lineWidth = 1.4 * u;
      const kr = g.createLinearGradient(M - rk, M - rk, M + rk, M + rk);
      kr.addColorStop(0, "rgba(255,255,255,.75)"); kr.addColorStop(0.5, f.griffRing); kr.addColorStop(1, "rgba(0,0,0,.4)");
      g.strokeStyle = kr; g.beginPath(); g.arc(M, M, rk - 0.7 * u, 0, Math.PI * 2); g.stroke();
    });
    G_SPRITES.set(key, cv);
    return cv;
  }

  function torGlutZeichnen(c, P, t, torSeite) {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let seite = 0; seite < 2; seite++) {
      const farbe = seite === 0 ? P.tor0 : P.tor1;
      const glow = torSeite === seite ? Math.min(1, FX.torBlitz / 1.6) : 0;
      const puls = 0.5 + 0.5 * Math.sin(t * 2.1 + seite * 1.7);
      const staerke = (P.torGlut != null ? P.torGlut : 0.26) + 0.08 * puls + glow * 0.62;
      const gx = seite === 0 ? RAND : W - RAND;
      const gr = 190 + glow * 110 + puls * 10;
      c.globalAlpha = Math.min(1, staerke);
      c.drawImage(glowSprite(farbe), gx - gr, MITTE_Y - gr, gr * 2, gr * 2);
    }
    c.restore();
  }

  function puckZeichnen(c, P, p, puls, tempo) {
    const skala = 1 + 0.10 * puls;
    // Halo (additiv, dezent)
    c.save();
    c.globalCompositeOperation = "lighter";
    const hr = PUCK_R * (2.1 + 0.5 * puls);
    c.globalAlpha = 0.14 + 0.2 * Math.max(0, puls) + 0.12 * Math.min(1, (tempo || 0) / 900);
    c.drawImage(glowSprite(P.puckHalo), p.x - hr, p.y - hr, hr * 2, hr * 2);
    c.restore();
    const hb = PUCK_R * 2 * skala;
    c.drawImage(puckSprite(P), p.x - hb, p.y - hb, hb * 2, hb * 2);
  }

  function pusherZeichnen(c, P, x, y, sitz, puls) {
    const f = sitz === 0 ? P.p1 : P.p2;
    // Farb-Glut (additiv, dezent)
    c.save();
    c.globalCompositeOperation = "lighter";
    const hr = PUSH_R * (1.7 + 0.3 * puls);
    c.globalAlpha = 0.1 + 0.26 * puls;
    c.drawImage(glowSprite(f.glut), x - hr, y - hr, hr * 2, hr * 2);
    c.restore();
    const hb = 72 * (1 + 0.045 * puls);
    c.drawImage(pusherSprite(P, sitz), x - hb, y - hb, hb * 2, hb * 2);
  }

  function effekteZeichnen(c, P) {
    // Bewegungsspur des Pucks (weich, additiv)
    if (FX.spuren.length) {
      c.save(); c.globalCompositeOperation = "lighter";
      const spr = glowSprite(P.puckHalo);
      for (let i = 0; i < FX.spuren.length; i++) {
        const q = FX.spuren[i], a = (i + 1) / FX.spuren.length;
        const rad = PUCK_R * (1.4 + 1.7 * a);
        c.globalAlpha = 0.045 + 0.09 * a * a;
        c.drawImage(spr, q.x - rad, q.y - rad, rad * 2, rad * 2);
      }
      c.restore();
    }
    for (const e of FX.effekte) {
      const a = 1 - e.leben / e.max;
      if (e.art === "funke") {
        c.save(); c.globalCompositeOperation = "lighter";
        c.lineCap = "round"; c.strokeStyle = e.farbe;
        c.globalAlpha = Math.max(0, Math.min(1, a));
        c.lineWidth = e.r * (0.35 + 0.65 * a);
        c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x - e.vx * 0.03, e.y - e.vy * 0.03); c.stroke();
        c.globalAlpha *= 0.3; c.lineWidth *= 2.8;
        c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x - e.vx * 0.02, e.y - e.vy * 0.02); c.stroke();
        c.restore();
      } else if (e.art === "ring") {
        const r = e.r0 + (e.r1 - e.r0) * (1 - a);
        c.save(); c.globalCompositeOperation = "lighter";
        c.strokeStyle = e.farbe; c.globalAlpha = Math.max(0, Math.min(1, a * 0.9));
        c.lineWidth = 1 + 4.2 * a * a;
        c.beginPath(); c.arc(e.x, e.y, r, 0, Math.PI * 2); c.stroke();
        c.globalAlpha *= 0.32; c.lineWidth *= 3;
        c.beginPath(); c.arc(e.x, e.y, r, 0, Math.PI * 2); c.stroke();
        c.restore();
      }
    }
  }

  function zeichnen() {
    const c = ctx, cw = feld.width, ch = feld.height;
    if (!c || !cw || !ch) return;
    const P = PALETTEN[stil] || PALETTEN.normal;
    const t = FX.zeit;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    // Der Tisch wird nur nach Größe, Stil oder Drehung neu gebacken.
    const schluessel = cw + "x" + ch + ":" + stil + ":" + drehung;
    if (G_TISCH.schluessel !== schluessel || !G_TISCH.canvas) {
      G_TISCH = { schluessel, canvas: tischBauen(P, stil, cw, ch, drehung) };
    }
    c.clearRect(0, 0, cw, ch);
    c.drawImage(G_TISCH.canvas, 0, 0);

    c.save();
    c.translate(cw / 2, ch / 2);
    c.rotate(drehung * Math.PI / 2);
    const sk = drehung === 0 ? cw / W : ch / W;
    c.scale(sk, sk);
    c.translate(-W / 2, -H / 2);

    const A = ansichtFuerZeichnung();
    const torSeite = FX.torSeite >= 0 ? FX.torSeite : (A && A.phase === "tor" && A.status === "spiel" && A.letzterTaeter >= 0 ? 1 - A.letzterTaeter : -1);
    torGlutZeichnen(c, P, t, torSeite);
    effekteZeichnen(c, P);

    if (A && A.status !== "invited") {
      const puck = A.puck;
      const tempo = Math.hypot(puck.vx || 0, puck.vy || 0);
      const puls = FX.puckPuls + (A.phase === "aufschlag" ? 0.25 + 0.2 * Math.sin(t * 5) : 0);
      for (let i = 0; i < 2; i++) {
        const p = (modus === "online" && i === onlineSitz && onlineEigene) ? onlineEigene : A.spieler[i];
        if (!p) continue;
        pusherZeichnen(c, P, p.x, p.y, i, FX.pusherPuls[i]);
      }
      // Aufschlag-Hinweis auf dem Eis
      if (A.phase === "aufschlag" || A.phase === "tor") {
        c.save();
        c.globalCompositeOperation = "lighter";
        const rr0 = PUCK_R + 14 + 6 * Math.sin(t * 6);
        c.strokeStyle = P.linie;
        c.globalAlpha = 0.45 + 0.25 * Math.sin(t * 6);
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(MITTE_X, MITTE_Y, rr0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 0.16; c.lineWidth = 7;
        c.beginPath(); c.arc(MITTE_X, MITTE_Y, rr0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 0.4; c.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a0 = t * 0.9 + i * Math.PI / 2;
          c.beginPath(); c.arc(MITTE_X, MITTE_Y, PUCK_R + 26, a0, a0 + 0.5); c.stroke();
        }
        c.restore();
      }
      if (A.phase !== "ende") puckZeichnen(c, P, puck, Math.max(0, puls), tempo);
    } else {
      // Startbildschirm: ruhige Vorschau mit langsam schwebendem Puck
      pusherZeichnen(c, P, startX(0), MITTE_Y, 0, 0.25 + 0.2 * Math.sin(t * 1.6));
      pusherZeichnen(c, P, startX(1), MITTE_Y, 1, 0.25 + 0.2 * Math.sin(t * 1.6 + 1.4));
      const dx = MITTE_X + Math.sin(t * 0.55) * 210;
      const dy = MITTE_Y + Math.sin(t * 0.83) * 95;
      // kleine Spur
      c.save(); c.globalCompositeOperation = "lighter";
      const spr = glowSprite(P.puckHalo);
      for (let i = 5; i >= 1; i--) {
        const tx = MITTE_X + Math.sin((t - i * 0.06) * 0.55) * 210;
        const ty = MITTE_Y + Math.sin((t - i * 0.06) * 0.83) * 95;
        const rad = PUCK_R * (1.7 - i * 0.16);
        c.globalAlpha = 0.05 * (6 - i);
        c.drawImage(spr, tx - rad, ty - rad, rad * 2, rad * 2);
      }
      c.restore();
      puckZeichnen(c, P, { x: dx, y: dy }, 0.2 + 0.15 * Math.sin(t * 2), 0);
    }
    c.restore();
  }

  /* ------------------------------------------------------------- Anzeige/HUD */
  function namenAnzeige() {
    if (modus === "online") {
      if (onlineStand && onlineStand.spieler.length >= 2) return [onlineStand.spieler[0].name, onlineStand.spieler[1].name];
      return [MENSCH_NAME || "Host", "Gast"];
    }
    if (!startbildschirm && L && L.spieler && L.spieler.length >= 2) return [L.spieler[0].name, L.spieler[1].name];
    if (modus === "computer") return [MENSCH_NAME || "Du", aktuellerBotName];
    return [MENSCH_NAME || "Spieler 1", "Spieler 2"];
  }
  function rollenAnzeige() {
    if (modus === "online") return ["Host · links", "Gast · rechts"];
    if (modus === "computer") return ["Maus · WASD", "Bot · " + BOT[stufe].name];
    return ["WASD", "Pfeile"];
  }
  function punktePuls(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }
  function hudAktualisieren() {
    const A = ansichtFuerZeichnung();
    const punkte = A ? A.punkte : [0, 0];
    const namen = namenAnzeige();
    const rollen = rollenAnzeige();
    const zielJetzt = (modus === "online" && onlineStand) ? onlineStand.ziel : (L ? L.ziel : ziel);
    const schluessel = [punkte[0], punkte[1], namen[0], namen[1], rollen[0], rollen[1], zielJetzt, laeuft, pausiert, modus].join("|");
    if (schluessel !== hudCache) {
      const altTeile = hudCache ? hudCache.split("|") : null;
      const neuLinks = String(punkte[0]), neuRechts = String(punkte[1]);
      hudCache = schluessel;
      $("punkteLinks").textContent = neuLinks;
      $("punkteRechts").textContent = neuRechts;
      if (altTeile) {
        if (altTeile[0] !== neuLinks) punktePuls("punkteLinks");
        if (altTeile[1] !== neuRechts) punktePuls("punkteRechts");
      }
      $("nameLinks").textContent = namen[0] || "Spieler 1";
      $("nameRechts").textContent = namen[1] || "Spieler 2";
      $("rolleLinks").textContent = rollen[0];
      $("rolleRechts").textContent = rollen[1];
      $("zielText").textContent = "Ziel " + zielJetzt;
      $("standText").textContent = punkte[0] + " : " + punkte[1];
      document.body.classList.toggle("spiel-laeuft", !!(laeuft && !pausiert && !startbildschirm));
    }
  }

  function bannerZeigen(wer, A) {
    const el = $("torBanner");
    if (!el || !A || wer < 0 || wer > 1) return;
    const name = A.spieler && A.spieler[wer] ? A.spieler[wer].name : "Tor";
    $("torWer").textContent = name + " · " + A.punkte[0] + " : " + A.punkte[1];
    el.classList.remove("an");
    void el.offsetWidth;
    el.classList.add("an");
  }
  function bannerAus() {
    if (bannerKey === "") return;
    bannerKey = "";
    const el = $("torBanner");
    if (el) el.classList.remove("an");
  }

  /* ------------------------------------------------------------ Overlays/DOM */
  function zeigeStart(an, hinweis) {
    startbildschirm = an;
    $("startBildschirm").hidden = !an;
    if (an) {
      laeuft = false; pausiert = false; L = null;
      $("pauseSymbol").textContent = "Ⅱ";
    }
    if (typeof hinweis === "string") startHinweisText = hinweis;
    wahlAktualisieren();
    hudCache = "";
    hudAktualisieren();
  }
  function zeigeBlatt(art, titel, text, knoepfe) {
    blattArt = art;
    $("blattTitel").textContent = titel;
    $("blattText").textContent = text || "";
    const box = $("blattKnoepfe");
    box.innerHTML = "";
    (knoepfe || []).forEach((k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "blatt-knopf" + (k.haupt ? " haupt" : "");
      b.textContent = k.text;
      b.addEventListener("click", k.fn);
      box.appendChild(b);
    });
    $("blatt").hidden = false;
  }
  function blattZu() { blattArt = ""; $("blatt").hidden = true; $("blattKnoepfe").innerHTML = ""; }

  function zeigeErgebnisLokal() {
    if (!L) return;
    zeigeBlatt("ergebnis", "Sieg!", L.meldung, [
      { text: "Nochmal", haupt: true, fn: () => apiStart({ modus: L.modus, stufe: L.stufe, ziel: L.ziel }) },
      { text: "Zur Auswahl", fn: () => apiStop() }
    ]);
    hudAktualisieren();
  }
  function zeigeErgebnisOnline() {
    if (!onlineStand) return;
    const name = onlineStand.sieger || (onlineStand.spieler[onlineStand.siegerSitz] ? onlineStand.spieler[onlineStand.siegerSitz].name : "Niemand");
    const text = onlineStand.meldung || (name + " gewinnt " + onlineStand.punkte[0] + " : " + onlineStand.punkte[1] + ".");
    zeigeBlatt("ergebnis", "Sieg!", text, [
      { text: "Nochmal", haupt: true, fn: () => emit("onlineNochmal", {}) },
      { text: "Zur Auswahl", fn: () => { emit("onlineVerlassen", {}); verlasseOnline("Online-Partie beendet."); } }
    ]);
  }

  function wahlAktualisieren() {
    const lokalModus = modus === "online" ? letzterLokalerModus : modus;
    const modiKnoepfe = document.querySelectorAll("#modusWahl [data-modus]");
    modiKnoepfe.forEach((b) => b.setAttribute("aria-pressed", b.dataset.modus === modus ? "true" : "false"));
    document.querySelectorAll("#stufeWahl [data-stufe]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.stufe === stufe ? "true" : "false"));
    document.querySelectorAll("#zielWahl [data-ziel]").forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.ziel) === ziel ? "true" : "false"));
    $("stufeBlock").hidden = modus !== "computer";
    const modusText = { computer: "Gegen Bot", lokal: "Zwei Spieler", online: "Online" };
    $("modusKurz").textContent = modusText[modus] || "Gegen Bot";
    $("stufeKurz").textContent = BOT[stufe].name;
    $("zielKurz").textContent = ziel + " Tore";
    const btn = $("btnStarten");
    btn.textContent = modus === "online" ? "Im Connector online spielen" : (modus === "lokal" ? "Zu zweit starten" : "Gegen Bot starten");
    const standard = {
      computer: "Maus, Finger oder Tastatur – der Schläger folgt direkt.",
      lokal: "Spieler 1: WASD oder linke Hälfte. Spieler 2: Pfeile oder rechte Hälfte.",
      online: "Online im Connector: Tisch teilen, Gegner einladen, loslegen."
    };
    $("startHinweis").textContent = startHinweisText || standard[modus] || standard.computer;
    const fuss = $("fuss");
    if (modus === "online") fuss.innerHTML = "<span><b>Maus / Finger</b> eigener Schläger</span><span><b>WASD / Pfeile</b> eigener Schläger</span><span><b>Erstes Ziel</b> gewinnt die Partie</span>";
    else if (modus === "lokal") fuss.innerHTML = "<span><b>Maus / Finger</b> linke Hälfte Spieler 1, rechte Hälfte Spieler 2</span><span><b>WASD</b> Spieler 1</span><span><b>Pfeile</b> Spieler 2</span><span><b>P</b> Pause</span>";
    else fuss.innerHTML = "<span><b>Maus / Finger</b> Schläger bewegen</span><span><b>WASD / Pfeile</b> Schläger bewegen</span><span><b>P</b> Pause</span>";
    void lokalModus;
  }

  /* ------------------------------------------------------------------ Pause */
  function togglePause() {
    if (modus === "online" || startbildschirm || !L || L.status === "ende") return { ok: false, fehler: "pause-nicht-moeglich" };
    pausiert = !pausiert;
    L.pausiert = pausiert;
    $("pauseSymbol").textContent = pausiert ? "▶" : "Ⅱ";
    if (pausiert) {
      zeigeBlatt("pause", "Pause", "Das Spiel steht. Der Puck wartet.", [
        { text: "Weiter", haupt: true, fn: () => togglePause() },
        { text: "Neustart", fn: () => apiStart({ modus: L.modus, stufe: L.stufe, ziel: L.ziel }) },
        { text: "Zur Auswahl", fn: () => apiStop() }
      ]);
      emit("pausiert", {});
    } else {
      if (blattArt === "pause") blattZu();
      emit("weiter", {});
    }
    hudCache = "";
    hudAktualisieren();
    return { ok: true, pausiert };
  }

  /* -------------------------------------------------------------- Online-Teil */
  function starteOnline() {
    modus = "online";
    document.body.classList.add("spiel-online");
    L = null; onlineStand = null; onlineZiel = null; onlineEigene = null;
    onlineSitz = 0; onlineDu = "host"; onlineTick = 0; endGemeldet = false; onlineBlattKey = "";
    laeuft = false; pausiert = false; startbildschirm = false; akk = 0;
    fxLeeren();
    zeigeStart(false);
    zeigeBlatt("online", "Airhockey · Online", "Verbinde mit dem Connector …", []);
    passeFeld();
    hudCache = "";
    hudAktualisieren();
  }

  function verlasseOnline(hinweis) {
    modus = letzterLokalerModus || "computer";
    document.body.classList.remove("spiel-online");
    onlineStand = null; onlineZiel = null; onlineEigene = null; onlineSitz = 0; onlineDu = "host";
    endGemeldet = false; onlineBlattKey = "";
    // Ohne den Online-Marker in der Adresse lädt die Brücke den Rahmen nicht
    // erneut in den Online-Modus (sonst würde sofort ein neuer Tisch entstehen).
    try {
      const u = new URL(location.href);
      if ((u.searchParams.get("modus") || "").toLowerCase() === "online") {
        u.searchParams.delete("modus");
        history.replaceState(null, "", u.pathname + (u.search === "?" ? "" : u.search) + u.hash);
      }
    } catch (e) {}
    blattZu();
    fxLeeren();
    if (hinweis) startHinweisText = hinweis;
    zeigeStart(true, hinweis || "");
  }

  function onlineSendeJetzt() {
    if (!onlineStand || !laeuft || !onlineZiel) return;
    const c = clampPusher(onlineSitz, onlineZiel.x, onlineZiel.y);
    emit("onlineEingabe", { x: runden(c[0]), y: runden(c[1]) });
  }
  function onlineEingabeMelden() {
    if (!onlineStand || !laeuft) return;
    const jetzt = performance.now();
    if (jetzt - letzteOnlineSende < 20) { onlineSendeWartet = true; return; }
    letzteOnlineSende = jetzt;
    onlineSendeWartet = false;
    onlineSendeJetzt();
  }

  function onlineUebernehmen(view) {
    if (!view || typeof view !== "object") return;
    if (modus !== "online") return;
    const vorherStatus = onlineStand ? onlineStand.status : "";
    const vorherSitz = onlineStand ? onlineStand.sitz : -1;
    let sitz = 0;
    if (Number.isInteger(view.sitz)) sitz = view.sitz === 1 ? 1 : 0;
    else if (view.du === "guest") sitz = 1;
    const sp = Array.isArray(view.spieler) ? view.spieler : [];
    const st = {
      status: String(view.status || "invited"),
      phase: String(view.phase || "aufschlag"),
      ziel: ZIELE.indexOf(Number(view.ziel)) >= 0 ? Number(view.ziel) : ziel,
      punkte: Array.isArray(view.punkte) ? [Number(view.punkte[0]) || 0, Number(view.punkte[1]) || 0] : [0, 0],
      puck: {
        x: Number(view.puck && view.puck.x) || 0, y: Number(view.puck && view.puck.y) || 0,
        vx: Number(view.puck && view.puck.vx) || 0, vy: Number(view.puck && view.puck.vy) || 0
      },
      spieler: sp.map((p, i) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0, name: p.name || (i === 0 ? "Spieler 1" : "Spieler 2"), id: p.id || "", punkte: Number(p.punkte) || 0 })),
      pause: Number(view.pause) || 0,
      letzterTaeter: Number.isInteger(view.letzterTaeter) ? view.letzterTaeter : -1,
      sieger: view.sieger || "",
      siegerSitz: Number.isInteger(view.siegerSitz) ? view.siegerSitz : -1,
      meldung: view.meldung || "",
      sitz, du: sitz === 1 ? "guest" : "host",
      tick: Number(view.tick) || 0, bereit: true
    };
    while (st.spieler.length < 2) st.spieler.push({ x: startX(st.spieler.length), y: MITTE_Y, name: st.spieler.length === 0 ? "Spieler 1" : "Spieler 2", id: "", punkte: 0 });
    const alterTick = onlineStand ? onlineStand.tick : 0;
    if (alterTick && st.tick && st.tick < alterTick) return;
    const vorKlang = onlineStand;
    onlineStand = st;
    onlineSitz = sitz; onlineDu = st.du; onlineTick = st.tick;
    if (vorKlang && vorKlang.status === "spiel" && st.status === "spiel") {
      const altSumme = vorKlang.punkte ? vorKlang.punkte[0] + vorKlang.punkte[1] : 0;
      const neuSumme = st.punkte[0] + st.punkte[1];
      if (neuSumme > altSumme) Klang.spiele("tor", 250);
    }
    if (vorKlang && vorKlang.status === "spiel" && st.status === "ende") {
      Klang.spiele(st.siegerSitz === sitz ? "sieg" : "niederlage", 350);
    }
    ziel = st.ziel;
    if (vorherSitz !== sitz) {
      onlineZiel = { x: st.spieler[sitz].x, y: st.spieler[sitz].y };
      onlineEigene = { x: st.spieler[sitz].x, y: st.spieler[sitz].y };
      passeFeld();
    } else if (!onlineZiel) {
      onlineZiel = { x: st.spieler[sitz].x, y: st.spieler[sitz].y };
      onlineEigene = { x: st.spieler[sitz].x, y: st.spieler[sitz].y };
    }
    if (st.status === "invited") {
      laeuft = false;
      // Der Gastgeber eröffnet die Partie, sobald beide am Tisch sitzen (wie bei Pong).
      const key = "inv:" + st.spieler.length + ":" + st.du;
      if (blattArt !== "online" || onlineBlattKey !== key) {
        onlineBlattKey = key;
        if (st.spieler.length >= 2) {
          if (st.du === "host") {
            zeigeBlatt("online", "Airhockey · Online", "Beide sitzen am Tisch. Du eröffnest die Partie.", [
              { text: "Partie starten", haupt: true, fn: () => emit("onlineStart", {}) }
            ]);
          } else {
            zeigeBlatt("online", "Airhockey · Online", "Beide sitzen am Tisch. Der Gastgeber eröffnet die Partie.", []);
          }
        } else {
          zeigeBlatt("online", "Airhockey · Online", "Warte auf Mitspieler …", []);
        }
      }
      hudCache = "";
      hudAktualisieren();
      return;
    }
    onlineBlattKey = "";
    // Partie läuft (oder ist beendet)
    if (!laeuft) {
      FX.spuren.length = 0;
    }
    laeuft = true; startbildschirm = false;
    $("startBildschirm").hidden = true;
    if (blattArt === "online") blattZu();
    if (st.status === "ende") {
      if (!endGemeldet) {
        endGemeldet = true;
        if (blattArt !== "ergebnis") zeigeErgebnisOnline();
        emit("ende", { online: true, punkte: st.punkte.slice(), sieger: st.sieger, siegerSitz: st.siegerSitz });
      }
    } else {
      if (st.status !== "ende" && vorherStatus === "ende") {
        endGemeldet = false;
        if (blattArt === "ergebnis") blattZu();
      }
      if (vorherStatus !== "ende" && blattArt === "ergebnis") blattZu();
    }
    hudCache = "";
    hudAktualisieren();
  }

  /* -------------------------------------------------------------- Eingaben */
  const gedrueckt = new Set();
  const pointerSitze = new Map();

  function weltPunkt(clientX, clientY) {
    const r = feld.getBoundingClientRect();
    if (!r.width || !r.height) return { x: MITTE_X, y: MITTE_Y };
    const u = (clientX - r.left) / r.width - 0.5;
    const v = (clientY - r.top) / r.height - 0.5;
    if (drehung === 0) return { x: MITTE_X + u * W, y: MITTE_Y + v * H };
    if (drehung === -1) return { x: MITTE_X - v * W, y: MITTE_Y + u * H };
    return { x: MITTE_X + v * W, y: MITTE_Y - u * H };
  }
  function weltRichtung(sx, sy) {
    if (drehung === 0) return [sx, sy];
    if (drehung === -1) return [-sy, sx];
    return [sy, -sx];
  }

  function spielLaeuftJetzt() {
    if (startbildschirm || pausiert) return false;
    if (modus === "online") return !!(onlineStand && onlineStand.status === "spiel" && laeuft);
    return !!(L && L.status === "spiel" && laeuft);
  }

  function eigenSitzFuerPunkt(pt) {
    if (modus === "online") return onlineSitz;
    if (modus === "computer") return 0;
    return pt.x < MITTE_X ? 0 : 1;
  }

  function zielSetzen(sitz, pt) {
    if (!spielLaeuftJetzt()) return;
    const c = clampPusher(sitz, pt.x, pt.y);
    if (modus === "online") {
      if (sitz !== onlineSitz) return;
      onlineZiel = { x: c[0], y: c[1] };
      onlineEingabeMelden();
      return;
    }
    if (!L) return;
    L.spieler[sitz].zieleX = c[0];
    L.spieler[sitz].zieleY = c[1];
  }

  function pointerAktiv(e, neu) {
    if (e.pointerType === "mouse") {
      if (startbildschirm || !spielLaeuftJetzt()) return;
      const pt = weltPunkt(e.clientX, e.clientY);
      const sitz = eigenSitzFuerPunkt(pt);
      if (modus === "lokal") {
        // Maus bewegt den Schläger in der Hälfte, über der sie steht.
        zielSetzen(sitz, pt);
      } else {
        zielSetzen(modus === "online" ? onlineSitz : 0, pt);
      }
      return;
    }
    // Touch / Stift
    if (neu) {
      if (!spielLaeuftJetzt()) return;
      const pt = weltPunkt(e.clientX, e.clientY);
      const sitz = eigenSitzFuerPunkt(pt);
      if (modus === "lokal") {
        for (const s of pointerSitze.values()) if (s === sitz) return;
      }
      pointerSitze.set(e.pointerId, sitz);
      zielSetzen(sitz, pt);
      return;
    }
    if (!pointerSitze.has(e.pointerId)) return;
    const sitz = pointerSitze.get(e.pointerId);
    zielSetzen(sitz, weltPunkt(e.clientX, e.clientY));
  }

  feld.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.pointerType === "mouse" && e.button !== 0) return;
    if (spielLaeuftJetzt()) e.preventDefault();
    try { feld.setPointerCapture(e.pointerId); } catch (err) {}
    pointerAktiv(e, true);
  });
  feld.addEventListener("pointermove", (e) => {
    if (spielLaeuftJetzt()) e.preventDefault();
    pointerAktiv(e, false);
  });
  function pointerEnde(e) {
    pointerSitze.delete(e.pointerId);
  }
  feld.addEventListener("pointerup", pointerEnde);
  feld.addEventListener("pointercancel", pointerEnde);
  feld.addEventListener("lostpointercapture", pointerEnde);
  feld.addEventListener("contextmenu", (e) => e.preventDefault());

  function keysFuerSpieler(sitz) {
    if (modus === "online") {
      // Eigener Schläger: WASD und Pfeile
      let sx = 0, sy = 0;
      if (gedrueckt.has("KeyA") || gedrueckt.has("ArrowLeft")) sx -= 1;
      if (gedrueckt.has("KeyD") || gedrueckt.has("ArrowRight")) sx += 1;
      if (gedrueckt.has("KeyW") || gedrueckt.has("ArrowUp")) sy -= 1;
      if (gedrueckt.has("KeyS") || gedrueckt.has("ArrowDown")) sy += 1;
      return [sx, sy];
    }
    let sx = 0, sy = 0;
    if (sitz === 0) {
      if (gedrueckt.has("KeyA")) sx -= 1;
      if (gedrueckt.has("KeyD")) sx += 1;
      if (gedrueckt.has("KeyW")) sy -= 1;
      if (gedrueckt.has("KeyS")) sy += 1;
      if (modus === "computer") {
        if (gedrueckt.has("ArrowLeft")) sx -= 1;
        if (gedrueckt.has("ArrowRight")) sx += 1;
        if (gedrueckt.has("ArrowUp")) sy -= 1;
        if (gedrueckt.has("ArrowDown")) sy += 1;
      }
    } else {
      if (gedrueckt.has("ArrowLeft")) sx -= 1;
      if (gedrueckt.has("ArrowRight")) sx += 1;
      if (gedrueckt.has("ArrowUp")) sy -= 1;
      if (gedrueckt.has("ArrowDown")) sy += 1;
    }
    return [sx, sy];
  }

  function keyboardAnwenden(dt) {
    if (!spielLaeuftJetzt()) return;
    if (modus === "online") {
      const d = keysFuerSpieler(onlineSitz);
      if (!d[0] && !d[1]) return;
      const [wx, wy] = weltRichtung(d[0], d[1]);
      if (!onlineZiel) return;
      const c = clampPusher(onlineSitz, onlineZiel.x + wx * KBD_SPEED * dt, onlineZiel.y + wy * KBD_SPEED * dt);
      onlineZiel.x = c[0]; onlineZiel.y = c[1];
      onlineEingabeMelden();
      return;
    }
    if (!L) return;
    const anzahl = L.modus === "computer" ? 1 : 2;
    for (let sitz = 0; sitz < anzahl; sitz++) {
      const d = keysFuerSpieler(sitz);
      if (!d[0] && !d[1]) continue;
      const [wx, wy] = weltRichtung(d[0], d[1]);
      const p = L.spieler[sitz];
      const c = clampPusher(sitz, p.zieleX + wx * KBD_SPEED * dt, p.zieleY + wy * KBD_SPEED * dt);
      p.zieleX = c[0]; p.zieleY = c[1];
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const code = e.code;
    const spielTasten = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
    if (code === "KeyP") {
      if (!startbildschirm && modus !== "online") { e.preventDefault(); togglePause(); }
      return;
    }
    if (e.key === "Escape" && blattArt === "pause") { e.preventDefault(); togglePause(); return; }
    if (spielTasten.indexOf(code) >= 0) {
      if (spielLaeuftJetzt() || (!startbildschirm && blattArt === "pause")) e.preventDefault();
      gedrueckt.add(code);
    }
  });
  window.addEventListener("keyup", (e) => { gedrueckt.delete(e.code); });
  window.addEventListener("blur", () => { gedrueckt.clear(); pointerSitze.clear(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { gedrueckt.clear(); pointerSitze.clear(); }
  });

  /* ---------------------------------------------------------- Feldgröße/Drehung */
  let letzteBuehne = "";
  function drehungBerechnen() {
    const hoch = window.innerHeight > window.innerWidth * 1.02;
    if (!hoch) return 0;
    if (modus === "online" && onlineSitz === 1) return 1;
    return -1;
  }
  function passeFeld() {
    const d = drehungBerechnen();
    drehung = d;
    const platzB = Math.max(80, buehne.clientWidth - 8);
    const platzH = Math.max(80, buehne.clientHeight - 8);
    const seiten = drehung === 0 ? W / H : H / W;
    let cw = Math.min(platzB, platzH * seiten);
    let ch = cw / seiten;
    if (ch > platzH) { ch = platzH; cw = ch * seiten; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(2, Math.round(cw * dpr)), bh = Math.max(2, Math.round(ch * dpr));
    feld.style.width = Math.round(cw) + "px";
    feld.style.height = Math.round(ch) + "px";
    if (feld.width !== bw || feld.height !== bh) { feld.width = bw; feld.height = bh; }
    letzteBuehne = Math.round(buehne.clientWidth) + "x" + Math.round(buehne.clientHeight) + ":" + drehung + ":" + dpr;
  }
  window.addEventListener("resize", passeFeld);
  window.addEventListener("orientationchange", () => setTimeout(passeFeld, 120));
  if (window.visualViewport) window.visualViewport.addEventListener("resize", passeFeld);
  if (window.ResizeObserver) {
    try { new ResizeObserver(() => { const s = Math.round(buehne.clientWidth) + "x" + Math.round(buehne.clientHeight); if (!letzteBuehne.startsWith(s)) passeFeld(); }).observe(buehne); } catch (e) {}
  }

  /* ---------------------------------------------------------------- Hauptschleife */
  function tickLokal(dt) {
    const g = L;
    if (!g) return;
    g.t += dt; g.tick++;
    if (g.modus === "computer") botDenken(dt);
    schritt(g, dt);
    if (g.status === "ende" && !endGemeldet) {
      endGemeldet = true;
    }
  }

  function schleife(ts) {
    if (!letzteZeit) letzteZeit = ts;
    let dt = (ts - letzteZeit) / 1000;
    letzteZeit = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    FX.zeit += dt; FX.demo += dt;

    if (L && !pausiert && !startbildschirm) {
      if (L.phase === "spiel" || L.phase === "tor" || L.phase === "aufschlag") {
        akk += dt;
        let schritte = 0;
        while (akk >= 1 / 60 && schritte < 6) { tickLokal(1 / 60); akk -= 1 / 60; schritte++; }
        if (schritte >= 6) akk = 0;
      }
    }
    if (modus === "online" && onlineStand && onlineStand.status === "spiel" && onlineZiel && onlineEigene) {
      const c = clampPusher(onlineSitz, onlineZiel.x, onlineZiel.y);
      const dx = c[0] - onlineEigene.x, dy = c[1] - onlineEigene.y, d = Math.hypot(dx, dy), mv = PUSH_TEMPO * dt;
      if (d > 0.01) { const k = Math.min(1, mv / d); onlineEigene.x += dx * k; onlineEigene.y += dy * k; }
    }
    if (onlineSendeWartet) {
      const jetzt = performance.now();
      if (jetzt - letzteOnlineSende >= 20) { letzteOnlineSende = jetzt; onlineSendeWartet = false; onlineSendeJetzt(); }
    }
    keyboardAnwenden(dt);
    effekteWeiter(dt);

    // Toranzeige steuern
    const A = ansichtFuerZeichnung();
    if (A && A.status !== "ende" && A.phase === "tor" && A.letzterTaeter >= 0) {
      const key = A.letzterTaeter + ":" + A.punkte[0] + ":" + A.punkte[1];
      if (bannerKey !== key) { bannerKey = key; bannerZeigen(A.letzterTaeter, A); }
    } else if (bannerKey !== "" && (!A || A.phase !== "tor")) {
      bannerAus();
    }

    zeichnen();
    hudAktualisieren();
    requestAnimationFrame(schleife);
  }

  /* --------------------------------------------------------------------- API */
  function konfigurationPruefen(k) {
    if (!k || typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "ziel", "stil", "online"];
    for (const key of Object.keys(k)) if (erlaubt.indexOf(key) < 0) return fehler("unbekanntes-feld", { feld: key });
    if (hat(k, "modus") && MODI.indexOf(k.modus) < 0) return fehler("unbekannter-modus");
    if (hat(k, "stufe") && STUFEN.indexOf(k.stufe) < 0) return fehler("unbekannte-stufe");
    if (hat(k, "ziel") && (!Number.isInteger(k.ziel) || ZIELE.indexOf(k.ziel) < 0)) return fehler("ziel-muss-3-5-7-oder-10-sein");
    if (hat(k, "stil") && k.stil !== "klassisch" && STILE.indexOf(k.stil) < 0) return fehler("unbekannter-stil");
    if (hat(k, "online") && !istObjekt(k.online)) return fehler("online-muss-objekt-sein");
    return null;
  }

  function apiStart(konfiguration) {
    if (!feld) return fehler("spiel-nicht-bereit");
    if (konfiguration == null) konfiguration = {};
    if (!istObjekt(konfiguration)) return fehler("konfiguration-muss-objekt-sein");
    const pruef = konfigurationPruefen(konfiguration);
    if (pruef) return pruef;
    const k = konfiguration;
    const neuerStil = hat(k, "stil") ? (k.stil === "klassisch" ? "normal" : k.stil) : null;
    const nurStil = Object.keys(k).length > 0 && Object.keys(k).every((x) => x === "stil");
    if (nurStil) {
      if (neuerStil) stilSetzen(neuerStil, true);
      return { ok: true, stil, nurAnsicht: true, modus, stufe, ziel };
    }
    const willOnline = hat(k, "online") || k.modus === "online";
    if (neuerStil) stilSetzen(neuerStil, true);
    if (willOnline) {
      if (hat(k, "ziel") && ZIELE.indexOf(k.ziel) >= 0) ziel = k.ziel;
      if (hat(k, "stufe")) stufe = k.stufe;
      startHinweisText = "";
      starteOnline();
      return { ok: true, modus: "online", stufe, ziel, stil, online: true };
    }
    if (modus === "online" && onlineStand) {
      // Aus einer Online-Partie zurück in den lokalen Modus: Tisch freigeben.
      emit("onlineVerlassen", {});
    }
    const neuerModus = hat(k, "modus") ? k.modus : (modus === "online" ? letzterLokalerModus : modus);
    const neueStufe = hat(k, "stufe") ? k.stufe : stufe;
    const neuesZiel = hat(k, "ziel") ? k.ziel : ziel;
    modus = neuerModus === "online" ? letzterLokalerModus : neuerModus;
    letzterLokalerModus = modus;
    stufe = neueStufe; ziel = neuesZiel;
    startHinweisText = "";
    einstellungenSpeichern();
    starteLokal(modus, stufe, ziel);
    return { ok: true, modus, stufe, ziel, stil, online: false };
  }

  function apiEinstellungen() {
    return {
      modi: MODI.slice(), modus, stufen: STUFEN.slice(), stufe, ziele: ZIELE.slice(), ziel,
      stil, stile: STILE.slice(), online: modus === "online", stilWahl: !stilVorgabe,
      breite: W, hoehe: H
    };
  }

  function apiZustand() {
    const online = modus === "online";
    const A = online ? onlineStand : L;
    const start = !!startbildschirm;
    let status = "start";
    if (online) status = onlineStand ? onlineStand.status : "verbindung";
    else if (L) status = L.status;
    else if (!start) status = "verbindung";
    const puck = A && A.puck ? { x: runden(A.puck.x), y: runden(A.puck.y), vx: runden(A.puck.vx), vy: runden(A.puck.vy) } : { x: MITTE_X, y: MITTE_Y, vx: 0, vy: 0 };
    const punkte = A && A.punkte ? A.punkte.slice(0, 2) : [0, 0];
    const spieler = [];
    if (A && Array.isArray(A.spieler)) {
      for (let i = 0; i < A.spieler.length; i++) {
        const p = A.spieler[i];
        spieler.push({ x: runden(p.x), y: runden(p.y), name: p.name || "", punkte: punkte[i] || 0 });
      }
    }
    return {
      version: API_VERSION, bereit: true, startbildschirm: start, laeuft: !!(laeuft && !pausiert),
      pausiert: !!pausiert, status, modus, stufe, ziel: A && A.ziel ? A.ziel : ziel, stil, online,
      du: online ? (onlineStand ? onlineStand.du : "") : "host", sitz: online ? (onlineStand ? onlineStand.sitz : -1) : 0,
      phase: A && A.phase ? A.phase : "", puck, punkte, spieler,
      sieger: A && A.sieger ? A.sieger : "", siegerSitz: A && Number.isInteger(A.siegerSitz) ? A.siegerSitz : -1,
      meldung: A && A.meldung ? A.meldung : "",
      pause: A && A.pause ? A.pause : 0, tick: online && onlineStand ? onlineStand.tick : 0,
      serverStatus: online ? status : "", breite: W, hoehe: H, drehung,
      torSichtbar: !!(A && A.phase === "tor" && $("torBanner").classList.contains("an")),
      blatt: blattArt || "", kontrolliert: [0, 1]
    };
  }

  function apiStop() {
    if (modus === "online") return { ok: true, ignoriert: true };
    blattZu();
    fxLeeren();
    gedrueckt.clear(); pointerSitze.clear();
    startHinweisText = "";
    zeigeStart(true);
    return { ok: true };
  }

  function apiAktion(name, daten) {
    if (daten == null) daten = {};
    if (!istObjekt(daten)) return fehler("daten-muessen-objekt-sein");
    if (name === "onlineStart") {
      if (modus !== "online" || !onlineStand || onlineStand.status !== "invited") return fehler("aktion-nicht-erlaubt");
      emit("onlineStart", {});
      return { ok: true, online: true };
    }
    if (name === "stand") {
      if (modus !== "online") return fehler("aktion-nicht-erlaubt");
      onlineUebernehmen(daten.spiel || daten);
      return { ok: true, online: true };
    }
    if (name === "onlineWeg") {
      if (modus !== "online") return fehler("aktion-nicht-erlaubt");
      verlasseOnline(typeof daten.hinweis === "string" ? daten.hinweis : "Der Online-Tisch wurde geschlossen.");
      return { ok: true };
    }
    if (name === "start") return apiStart({});
    if (name === "pause") {
      if (modus === "online" || !L || L.status === "ende") return fehler("pause-nicht-moeglich");
      if (!pausiert) togglePause();
      return { ok: true, pausiert };
    }
    if (name === "weiter") {
      if (!pausiert) return { ok: true, pausiert: false };
      togglePause();
      return { ok: true, pausiert };
    }
    if (name === "neu") {
      if (modus === "online") {
        if (!onlineStand || onlineStand.status !== "ende") return fehler("aktion-nicht-erlaubt");
        emit("onlineNochmal", {});
        return { ok: true, online: true };
      }
      if (L) return apiStart({ modus: L.modus, stufe: L.stufe, ziel: L.ziel });
      return apiStart({});
    }
    if (name === "startseite" || name === "verlassen") {
      if (modus === "online") {
        emit("onlineVerlassen", {});
        verlasseOnline("Online-Partie beendet.");
        return { ok: true, online: true };
      }
      return apiStop();
    }
    if (name === "stil") {
      const s = daten.stil === "klassisch" ? "normal" : daten.stil;
      if (STILE.indexOf(s) < 0) return fehler("unbekannter-stil");
      stilSetzen(s, true);
      return { ok: true, stil };
    }
    if (name === "schlaeger") {
      const sitz = hat(daten, "spieler") ? Number(daten.spieler) : (modus === "online" ? onlineSitz : 0);
      if (!Number.isInteger(sitz) || sitz < 0 || sitz > 1) return fehler("aktion-nicht-erlaubt");
      const x = Number(daten.x), y = Number(daten.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return fehler("ungueltige-position");
      if (modus === "online") {
        if (sitz !== onlineSitz) return fehler("aktion-nicht-erlaubt");
        if (!onlineStand || onlineStand.status !== "spiel") return fehler("spiel-laeuft-nicht");
        const c = clampPusher(sitz, x, y);
        onlineZiel = { x: c[0], y: c[1] };
        onlineEigene = { x: c[0], y: c[1] };
        onlineEingabeMelden();
        return { ok: true, spieler: sitz, x: runden(c[0]), y: runden(c[1]) };
      }
      if (!L || L.status !== "spiel") return fehler("spiel-laeuft-nicht");
      if (L.modus === "computer" && sitz !== 0) return fehler("aktion-nicht-erlaubt");
      const c = clampPusher(sitz, x, y);
      L.spieler[sitz].zieleX = c[0];
      L.spieler[sitz].zieleY = c[1];
      return { ok: true, spieler: sitz, x: runden(c[0]), y: runden(c[1]) };
    }
    return fehler("unbekannte-aktion");
  }

  const schnittstelle = Object.freeze({
    version: API_VERSION,
    bereit: true,
    whenReady: () => Promise.resolve({ ok: true, version: API_VERSION }),
    start: apiStart,
    einstellungen: apiEinstellungen,
    zustand: apiZustand,
    startbildschirm: apiStop,
    stop: apiStop,
    pause: () => apiAktion("pause"),
    resume: () => apiAktion("weiter"),
    aktion: apiAktion
  });
  window.AirHockey = schnittstelle;

  /* ------------------------------------------------------------------ Klicks */
  $("modusWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-modus]");
    if (!b) return;
    modus = b.dataset.modus;
    if (modus !== "online") { letzterLokalerModus = modus; einstellungenSpeichern(); }
    startHinweisText = "";
    wahlAktualisieren();
  });
  $("stufeWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-stufe]");
    if (!b) return;
    stufe = b.dataset.stufe; einstellungenSpeichern(); startHinweisText = ""; wahlAktualisieren();
  });
  $("zielWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ziel]");
    if (!b) return;
    ziel = Number(b.dataset.ziel); einstellungenSpeichern(); startHinweisText = ""; wahlAktualisieren();
  });
  $("btnStarten").addEventListener("click", () => {
    if (modus === "online") {
      const adresse = (window.TGNAV && typeof TGNAV.connectorZiel === "function")
        ? TGNAV.connectorZiel()
        : new URL("../../connector/connector.html", location.href).href;
      location.href = adresse;
      return;
    }
    apiStart({ modus, stufe, ziel });
  });
  $("btnPause").addEventListener("click", () => { togglePause(); });
  if (window.TGSpiel && TGSpiel.vollbild) {
    try {
      TGSpiel.vollbild.knopf($("btnVollbild"), { textAus: "Vollbild", textAn: "Vollbild aus" });
      TGSpiel.vollbild.beiWechsel(() => passeFeld());
    } catch (e) {}
  }
  if (window.TGStil && typeof TGStil.beiWechsel === "function") {
    TGStil.beiWechsel(() => {
      const neuerStil = stilAusTG();
      if (neuerStil && !stilVorgabe) stilSetzen(neuerStil, false);
      else if (neuerStil && startbildschirm && modus !== "online") stilSetzen(neuerStil, false);
    });
  }

  /* ------------------------------------------------------------------ Start */
  einstellungenLaden();
  stilSetzen(stilAusTG(), false);
  wahlAktualisieren();
  passeFeld();
  zeigeStart(true);
  requestAnimationFrame(schleife);
  setTimeout(() => emit("bereit", { version: API_VERSION }), 0);

  try {
    const params = new URLSearchParams(location.search);
    if ((params.get("modus") || "").toLowerCase() === "online") {
      apiStart({ modus: "online", online: {} });
    }
  } catch (e) {}
})();
