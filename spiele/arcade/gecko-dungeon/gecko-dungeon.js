import * as THREE from "./vendor/three.module.min.js";
(function () {
"use strict";
/* ---- 00_kern.js ---- */
/* =====================================================================
   GECKO DUNGEON ESCAPE – Kern: Konstanten, Zufall, Zustand, Hilfen
   ===================================================================== */

const VERSION = "3.0.0";
const SPIEL_NAME = "Gecko Dungeon Escape";
const SPEICHER_TON = "geckodungeon-ton";
const SPEICHER_LAUT = "geckodungeon-auswahl";
const MAX_GEGNER = 28;
const TAKT_SEK = 1 / 60;
const GEGNER_TAKT_SEK = 1 / 30;
const SPIELER_TEMPO = 3.15;          // Kacheln je Sekunde
const SPIELER_RADIUS = 0.26;
const KONTAKT_RADIUS = 0.60;
const LICHT_WEITE = 12.5;            // Kacheln (Taschenlampe)
const LICHT_WINKEL = 0.60;           // halber Kegelwinkel in Radiant (ca. 34°)
const WAND_HOEHE = 2.05;             // Kacheln (eine Kachel = ca. 1,5 m), Wand ca. 3,1 m
const WAND_DICKE = 0.40;             // Kacheln, Wandstaerke ca. 0,6 m
const FIGUR_HOEHE = 1.14;            // Kacheln (ca. 1,7 m)
const TOTEN_WARTE_MS = 6000;         // Mitspieler kehrt nach 6 s zurück
const SCHUTZ_MS = 2500;              // kurzer Schutz nach Wiederkehr
const START_SCHUTZ_MS = 3000;
const STUFEN = {
  leicht: { name: "Leicht", anzahl: 0.78, tempo: 0.86 },
  normal: { name: "Normal", anzahl: 1.0, tempo: 1.0 },
  schwer: { name: "Schwer", anzahl: 1.28, tempo: 1.14 }
};
const LAENGEN = {
  kurz: { name: "Kurz", stockwerke: 5 },
  mittel: { name: "Mittel", stockwerke: 8 },
  lang: { name: "Lang", stockwerke: 12 },
  endlos: { name: "Endlos", stockwerke: 0 }
};
const STILE = ["klassisch", "maedchen", "buben"];
const SCHATTEN_STUFEN = {
  niedrig: { name: "Niedrig", groesse: 512 },
  mittel: { name: "Mittel", groesse: 1024 },
  hoch: { name: "Hoch", groesse: 2048 }
};
const SPEICHER_SCHATTEN = "geckodungeon-schatten";
const GEGNER_ARTEN = ["geist", "skelett", "zombie", "spinne"];
const GEGNER_TEMPO = { geist: 1.55, skelett: 1.9, zombie: 1.05, spinne: 3.55 };
const GEGNER_NAME = { geist: "Geist", skelett: "Skelett", zombie: "Zombie", spinne: "Riesenspinne" };
const RAUM_TYPEN = ["start", "treppe", "zelle", "lager", "gruft", "wachraum", "folter", "halle", "gewoelbe"];

/* ---------- kleine Hilfen ---------- */
function $(id) { return document.getElementById(id); }
function begrenze(v, a, b) { return v < a ? a : (v > b ? b : v); }
function zahlOder(v, ersatz) { var n = Number(v); return isFinite(n) ? n : ersatz; }
function ganzzahlOder(v, ersatz) { var n = Number(v); return Number.isInteger(n) ? n : ersatz; }
function istObjekt(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
function kopie(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
function winkelDifferenz(a, b) {
  var d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function einheitsvektor(x, y) {
  var l = Math.sqrt(x * x + y * y);
  if (!l) return { x: 0, y: 0 };
  return { x: x / l, y: y / l };
}
function abstand(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
function mische32(h) {
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
function saatMischen(seed, a, b, c) {
  var h = (seed >>> 0) || 1;
  h = mische32(h ^ Math.imul(a | 0, 0x9e3779b1));
  h = mische32(h ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b));
  h = mische32(h ^ Math.imul((c | 0) + 0x165667b1, 0xc2b2ae35));
  return h >>> 0 || 1;
}
function mulberry32(seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function zufallGanz(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
function zufallWahl(rng, liste) { return liste[Math.floor(rng() * liste.length)]; }
function neueSaat() {
  var s = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  s = mische32(s ^ Math.floor(performance.now() * 1000));
  return s || 1;
}
function speichernLesen(schluessel) { try { return localStorage.getItem(schluessel); } catch (e) { return null; } }
function speichernSchreiben(schluessel, wert) { try { localStorage.setItem(schluessel, String(wert)); } catch (e) {} }
function meldung(text) { try { window.dispatchEvent(new CustomEvent("geckodungeon:meldung", { detail: { text: text } })); } catch (e) {} }

/* ---------- Zustand ---------- */
var S = {
  bereit: false,
  phase: "start",              // start | wait | spiel | pause | ende
  pausiert: false,
  stil: "klassisch",
  stilVonAussen: false,
  stilWahl: true,
  schatten: "mittel",
  schattenGewaehlt: false,
  stufe: "normal",
  laenge: "mittel",
  level: 1,
  levelAnzahl: 8,
  versuch: 0,
  seed: 1,
  runSeed: 1,
  tick: 0,
  zeit: 0,
  tode: 0,
  welt: null,
  spieler: {
    x: 0.5, y: 0.5, dir: 0, aim: 0, bewegt: false, schrittPhase: 0, schrittStrecke: 0,
    tot: false, downBis: 0, schutzBis: 0, treppe: false, treppeSeit: 0, funkel: 0, bewegX: 0, bewegY: 0
  },
  partner: null,
  richtung: { x: 0, y: 0 },
  apiRichtung: { x: 0, y: 0 },
  keys: Object.create(null),
  mausAktivBis: 0,
  mausX: 0,
  mausY: 0,
  touch: { aktiv: false, id: -1, basisX: 0, basisY: 0, x: 0, y: 0 },
  modus: "solo",
  online: {
    aktiv: false, id: "", name: "", partnerName: "", hostId: "", guestId: "",
    letzterStand: null, offset: 0, standSeq: 0, floorKey: "", treppeBereit: false,
    letzteSende: 0, sendeSeq: 0, downLokal: false, wartenText: ""
  },
  kamera: { x: 0, y: 0, bereit: false },
  ansicht: { b: 0, h: 0, kachel: 48, dpr: 1, pw: 0, ph: 0, innenB: 0, innenH: 0 },
  ergebnis: { grund: "", text: "", titel: "", erfolg: false },
  endeGesendet: false,
  naechsterKlang: { geist: 1.5, skelett: 1.0, zombie: 1.2, spinne: 0.8, tropfen: 2.0 },
  audioZufall: 12345,
  ton: true,
  audio: { bereit: false, laeuft: false, stumm: false, kontext: "aus", gespielt: { schritt: 0, schrittPartner: 0, tuer: 0, geist: 0, skelett: 0, zombie: 0, spinne: 0, tropfen: 0 } },
  qualitaet: 1,
  prof: null,
  fps: 60,
  fpsFenster: 0,
  fpsBilder: 0,
  fpsGut: 0,
  letzteFrame: 0,
  laeuftSchleife: false,
  letzteHinweisZeit: 0,
  startVorschauWelt: null,
  startVorschauGezeichnet: false,
  onlineStart: 0
};

/* ---- 10_audio.js ---- */
/* =====================================================================
   Raumklang: hallende Schritte, klappernde Knochen, Schlurfen,
   Spinnentiere, Geisterflüstern, Wassertropfen, knarrende Türen und
   eine leise, dunkle Grundstimmung. Alles wird zur Laufzeit erzeugt;
   keine Tondateien nötig. Gegnerklänge laufen über räumliche Panner
   (HRTF) relativ zur Blickrichtung des Spielers.
   ===================================================================== */

var KLANG = {
  ctx: null, master: null, hall: null, hallEingang: null, rauschen: null,
  atmo: null, atmoGain: null, aktiv: 0, gestartet: false
};

function klangInitialisieren() {
  if (KLANG.ctx) return true;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    KLANG.ctx = new AC();
  } catch (e) { return false; }
  var ctx = KLANG.ctx;

  KLANG.master = ctx.createGain();
  KLANG.master.gain.value = S.ton ? 0.85 : 0;
  KLANG.master.connect(ctx.destination);

  // Hall: selbst erzeugte Impulsantwort (2,4 s abklingendes Rauschen)
  try {
    var rate = ctx.sampleRate;
    var laenge = Math.floor(rate * 2.4);
    var impulse = ctx.createBuffer(2, laenge, rate);
    for (var k = 0; k < 2; k++) {
      var daten = impulse.getChannelData(k);
      var rnd = mulberry32(4711 + k * 97);
      for (var i = 0; i < laenge; i++) {
        var t = i / laenge;
        daten[i] = (rnd() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
      }
    }
    KLANG.hall = ctx.createConvolver();
    KLANG.hall.buffer = impulse;
    KLANG.hallEingang = ctx.createGain();
    KLANG.hallEingang.gain.value = 0.85;
    KLANG.hallEingang.connect(KLANG.hall);
    KLANG.hall.connect(KLANG.master);
  } catch (e) { KLANG.hall = null; }

  // Rauschpuffer (1,5 s)
  try {
    var nr = ctx.sampleRate * 1.5;
    var rb = ctx.createBuffer(1, nr, ctx.sampleRate);
    var rd = rb.getChannelData(0);
    var rnd2 = mulberry32(90210);
    for (var j = 0; j < nr; j++) rd[j] = rnd2() * 2 - 1;
    KLANG.rauschen = rb;
  } catch (e) { KLANG.rauschen = null; }

  klangAtmoBauen();
  S.audio.bereit = true;
  return true;
}

function klangResume() {
  if (!KLANG.ctx) klangInitialisieren();
  if (!KLANG.ctx) return;
  try { if (KLANG.ctx.state === "suspended") KLANG.ctx.resume(); } catch (e) {}
  S.audio.kontext = KLANG.ctx ? KLANG.ctx.state : "aus";
}

function klangSynchronisieren() {
  if (KLANG.master && KLANG.ctx) {
    var ziel = S.ton ? 0.85 : 0;
    try { KLANG.master.gain.setTargetAtTime(ziel, KLANG.ctx.currentTime, 0.08); } catch (e) { KLANG.master.gain.value = ziel; }
  }
  S.audio.stumm = !S.ton;
  if (KLANG.atmoGain && KLANG.ctx) {
    var an = S.ton && (S.phase === "spiel" || S.phase === "pause");
    try { KLANG.atmoGain.gain.setTargetAtTime(an ? 1 : 0, KLANG.ctx.currentTime, 0.5); } catch (e) {}
  }
  S.audio.kontext = KLANG.ctx ? KLANG.ctx.state : "aus";
  S.audio.laeuft = !!(KLANG.ctx && KLANG.ctx.state === "running" && S.ton);
}

function klangTonSetzen(an) {
  S.ton = !!an;
  speichernSchreiben(SPEICHER_TON, S.ton ? "1" : "0");
  if (S.ton) { klangResume(); klangInitialisieren(); klangSynchronisieren(); }
  else klangSynchronisieren();
  if (typeof tonAnzeigeAktualisieren === "function") tonAnzeigeAktualisieren();
}

function klangHoererAktualisieren() {
  if (!KLANG.ctx) return;
  var l = KLANG.ctx.listener;
  var x = S.spieler.x, y = S.spieler.y;
  var a = S.spieler.aim;
  var fx = Math.cos(a), fz = Math.sin(a);
  try {
    if (l.positionX) {
      l.positionX.value = x; l.positionY.value = 0; l.positionZ.value = y;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else if (l.setPosition) {
      l.setPosition(x, 0, y);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  } catch (e) {}
}

function klangRauschenQuelle() {
  var q = KLANG.ctx.createBufferSource();
  q.buffer = KLANG.rauschen;
  q.loop = true;
  return q;
}

function klangPanner(x, y, reichweite, rolloff) {
  var ctx = KLANG.ctx;
  var p = ctx.createPanner();
  p.panningModel = "HRTF";
  p.distanceModel = "inverse";
  p.refDistance = 1.4;
  p.maxDistance = reichweite || 14;
  p.rolloffFactor = rolloff == null ? 1.6 : rolloff;
  try {
    if (p.positionX) { p.positionX.value = x; p.positionY.value = 0; p.positionZ.value = y; }
    else if (p.setPosition) p.setPosition(x, 0, y);
  } catch (e) {}
  return p;
}

function klangAusgang(panner, hallMenge, zielGain) {
  var ctx = KLANG.ctx;
  var g = ctx.createGain();
  g.gain.value = zielGain == null ? 1 : zielGain;
  if (panner) {
    g.connect(panner);
    panner.connect(KLANG.master);
  } else {
    g.connect(KLANG.master);
  }
  if (KLANG.hallEingang && hallMenge > 0) {
    var hg = ctx.createGain();
    hg.gain.value = hallMenge;
    if (panner) hg.connect(panner);
    else hg.connect(KLANG.hallEingang);
    g.connect(hg);
    if (panner) panner.connect(KLANG.hallEingang);
  } else if (panner && KLANG.hallEingang) {
    panner.connect(KLANG.hallEingang);
  }
  return g;
}

function klangZaehlen(art) {
  if (S.audio.gespielt && S.audio.gespielt[art] != null) S.audio.gespielt[art] += 1;
  S.audio.laeuft = !!(KLANG.ctx && KLANG.ctx.state === "running" && S.ton);
}

function klangStarten(art, funktion) {
  if (!KLANG.ctx || !S.ton || !KLANG.rauschen) return false;
  if (S.audio.kontext === "suspended") { try { KLANG.ctx.resume(); } catch (e) {} }
  if (KLANG.aktiv > 22) return false;
  try {
    KLANG.aktiv += 1;
    funktion();
    setTimeout(function () { KLANG.aktiv = Math.max(0, KLANG.aktiv - 1); }, 900);
    klangZaehlen(art);
    return true;
  } catch (e) { return false; }
}

function klangHuelle(gainNode, start, dauer, spitze, abfall) {
  var g = gainNode.gain;
  g.cancelScheduledValues(start);
  g.setValueAtTime(0.0001, start);
  g.exponentialRampToValueAtTime(Math.max(0.0002, spitze), start + 0.012);
  g.exponentialRampToValueAtTime(0.0001, start + dauer * (abfall || 1));
}

/* Hallender Schritt */
function klangSchritt(x, y, eigen, phase) {
  klangStarten(eigen ? "schritt" : "schrittPartner", function () {
    var ctx = KLANG.ctx, t = ctx.currentTime;
    var panner = eigen ? null : klangPanner(x, y, 10, 1.4);
    var aus = klangAusgang(panner, eigen ? 0.5 : 0.28, 1);
    var q = klangRauschenQuelle();
    var f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = (eigen ? 300 : 260) * (phase ? 1.08 : 0.94); f.Q.value = 1.1;
    var g = ctx.createGain();
    q.connect(f); f.connect(g); g.connect(aus);
    klangHuelle(g, t, 0.11, eigen ? 0.24 : 0.16, 1);
    q.start(t); q.stop(t + 0.14);
    // dumpfer Aufschlag
    var o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    var og = ctx.createGain();
    o.connect(og); og.connect(aus);
    klangHuelle(og, t, 0.1, eigen ? 0.13 : 0.08, 1);
    o.start(t); o.stop(t + 0.12);
  });
}

/* Knarrende Tür */
function klangTuer(auf, x, y) {
  klangStarten("tuer", function () {
    var ctx = KLANG.ctx, t = ctx.currentTime;
    var panner = klangPanner(x, y, 12, 1.5);
    var aus = klangAusgang(panner, 0.35, 1);
    var dauer = auf ? 0.42 : 0.34;
    var o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(auf ? 150 : 230, t);
    o.frequency.linearRampToValueAtTime(auf ? 235 : 110, t + dauer);
    var f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = 640; f.Q.value = 3.2;
    var g = ctx.createGain();
    o.connect(f); f.connect(g); g.connect(aus);
    klangHuelle(g, t, dauer, 0.085, 1);
    o.start(t); o.stop(t + dauer + 0.03);
    // kratzendes Holz
    var q = klangRauschenQuelle();
    var qf = ctx.createBiquadFilter();
    qf.type = "bandpass"; qf.frequency.value = 1250; qf.Q.value = 2.4;
    var qg = ctx.createGain();
    q.connect(qf); qf.connect(qg); qg.connect(aus);
    klangHuelle(qg, t + 0.03, dauer * 0.75, 0.035, 1);
    q.start(t + 0.03); q.stop(t + dauer);
  });
}

/* Geisterflüstern: hauchende, wandernde Formanten */
function klangGeist(x, y) {
  klangStarten("geist", function () {
    var ctx = KLANG.ctx, t = ctx.currentTime;
    var panner = klangPanner(x, y, 13, 1.25);
    var aus = klangAusgang(panner, 0.65, 1);
    var q = klangRauschenQuelle();
    var f1 = ctx.createBiquadFilter();
    f1.type = "bandpass"; f1.Q.value = 5.5;
    f1.frequency.setValueAtTime(1050, t);
    f1.frequency.linearRampToValueAtTime(620, t + 0.85);
    var f2 = ctx.createBiquadFilter();
    f2.type = "bandpass"; f2.Q.value = 7;
    f2.frequency.setValueAtTime(2300, t);
    f2.frequency.linearRampToValueAtTime(1500, t + 0.85);
    var g = ctx.createGain();
    q.connect(f1); f1.connect(f2); f2.connect(g); g.connect(aus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    // zitternde Betonung
    var lfo = ctx.createOscillator(); lfo.frequency.value = 6.3;
    var lg = ctx.createGain(); lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(g.gain);
    lfo.start(t); lfo.stop(t + 0.95);
    q.start(t, 0.1); q.stop(t + 0.98);
  });
}

/* Klappernde Knochen */
function klangSkelett(x, y) {
  klangStarten("skelett", function () {
    var ctx = KLANG.ctx;
    var t0 = ctx.currentTime;
    var panner = klangPanner(x, y, 12, 1.5);
    var aus = klangAusgang(panner, 0.3, 1);
    var rnd = mulberry32(Math.floor((x * 73 + y * 131) * 1000) + (S.tick & 255));
    var anzahl = 3 + Math.floor(rnd() * 3);
    for (var i = 0; i < anzahl; i++) {
      var t = t0 + i * (0.045 + rnd() * 0.035);
      var q = klangRauschenQuelle();
      var f = ctx.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = 1300 + rnd() * 1100; f.Q.value = 4.2;
      var g = ctx.createGain();
      q.connect(f); f.connect(g); g.connect(aus);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11 + rnd() * 0.05, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      q.start(t, rnd()); q.stop(t + 0.05);
    }
  });
}

/* Schlurfender Zombie */
function klangZombie(x, y) {
  klangStarten("zombie", function () {
    var ctx = KLANG.ctx, t = ctx.currentTime;
    var panner = klangPanner(x, y, 10, 1.5);
    var aus = klangAusgang(panner, 0.25, 1);
    var o = ctx.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(64, t);
    o.frequency.linearRampToValueAtTime(46, t + 0.55);
    var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 290; f.Q.value = 1.5;
    var g = ctx.createGain();
    o.connect(f); f.connect(g); g.connect(aus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    var lfo = ctx.createOscillator(); lfo.frequency.value = 9;
    var lg = ctx.createGain(); lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(g.gain);
    lfo.start(t); lfo.stop(t + 0.6);
    o.start(t); o.stop(t + 0.62);
    var q = klangRauschenQuelle();
    var qf = ctx.createBiquadFilter(); qf.type = "bandpass"; qf.frequency.value = 300; qf.Q.value = 2;
    var qg = ctx.createGain();
    q.connect(qf); qf.connect(qg); qg.connect(aus);
    klangHuelle(qg, t, 0.42, 0.045, 1);
    q.start(t, 0.4); q.stop(t + 0.46);
  });
}

/* Leise Spinnentiere */
function klangSpinne(x, y) {
  klangStarten("spinne", function () {
    var ctx = KLANG.ctx, t0 = ctx.currentTime;
    var panner = klangPanner(x, y, 8, 1.7);
    var aus = klangAusgang(panner, 0.18, 1);
    var rnd = mulberry32(Math.floor((x * 41 + y * 59) * 1000) + (S.tick & 127));
    for (var i = 0; i < 4; i++) {
      var t = t0 + i * (0.035 + rnd() * 0.04);
      var q = klangRauschenQuelle();
      var f = ctx.createBiquadFilter();
      f.type = "bandpass"; f.frequency.value = 3600 + rnd() * 2400; f.Q.value = 6;
      var g = ctx.createGain();
      q.connect(f); f.connect(g); g.connect(aus);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045 + rnd() * 0.025, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      q.start(t, rnd()); q.stop(t + 0.04);
    }
  });
}

/* Tropfendes Wasser */
function klangTropfen(x, y) {
  klangStarten("tropfen", function () {
    var ctx = KLANG.ctx, t = ctx.currentTime;
    var panner = klangPanner(x, y, 18, 1.2);
    var aus = klangAusgang(panner, 0.8, 1);
    var o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(1080, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.11);
    var g = ctx.createGain();
    o.connect(g); g.connect(aus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.start(t); o.stop(t + 0.18);
    // zweiter, leiserer Tropfen im Hall
    var o2 = ctx.createOscillator(); o2.type = "sine";
    o2.frequency.setValueAtTime(830, t + 0.19);
    o2.frequency.exponentialRampToValueAtTime(540, t + 0.28);
    var g2 = ctx.createGain();
    o2.connect(g2); g2.connect(aus);
    g2.gain.setValueAtTime(0.0001, t + 0.19);
    g2.gain.exponentialRampToValueAtTime(0.03, t + 0.196);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o2.start(t + 0.19); o2.stop(t + 0.36);
  });
}

/* Dezente dunkle Hintergrundatmosphäre (sehr leise) */
function klangAtmoBauen() {
  if (!KLANG.ctx || KLANG.atmo) return;
  var ctx = KLANG.ctx;
  var g = ctx.createGain(); g.gain.value = 0; g.connect(KLANG.master);
  KLANG.atmoGain = g;
  var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 170; lp.Q.value = 0.7;
  lp.connect(g);
  var o1 = ctx.createOscillator(); o1.type = "sine"; o1.frequency.value = 43.5;
  var o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = 65.2;
  var o3 = ctx.createOscillator(); o3.type = "sine"; o3.frequency.value = 87.4;
  var g1 = ctx.createGain(); g1.gain.value = 0.5;
  var g2 = ctx.createGain(); g2.gain.value = 0.22;
  var g3 = ctx.createGain(); g3.gain.value = 0.1;
  o1.connect(g1); g1.connect(lp);
  o2.connect(g2); g2.connect(lp);
  o3.connect(g3); g3.connect(lp);
  var lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  var lg = ctx.createGain(); lg.gain.value = 0.16;
  lfo.connect(lg); lg.connect(g.gain);
  // leises fernes Grollen
  if (KLANG.rauschen) {
    var q = ctx.createBufferSource(); q.buffer = KLANG.rauschen; q.loop = true;
    var rf = ctx.createBiquadFilter(); rf.type = "lowpass"; rf.frequency.value = 85; rf.Q.value = 0.5;
    var rg = ctx.createGain(); rg.gain.value = 0.16;
    q.connect(rf); rf.connect(rg); rg.connect(lp);
    q.start();
  }
  o1.start(); o2.start(); o3.start(); lfo.start();
  KLANG.atmo = [o1, o2, o3, lfo];
}

/* Sucht den nächsten Gegner einer Art im Hörbereich und spielt dessen Laut */
function klangGegnerTakt(wZeit) {
  if (!S.welt || !S.welt.gegner || !S.welt.gegner.length) return;
  for (var a = 0; a < GEGNER_ARTEN.length; a++) {
    var art = GEGNER_ARTEN[a];
    if (wZeit < S.naechsterKlang[art]) continue;
    var reich = art === "geist" ? 11 : (art === "skelett" ? 9.5 : (art === "zombie" ? 8 : 6));
    var bester = null, besteD = reich + 1;
    for (var i = 0; i < S.welt.gegner.length; i++) {
      var e = S.welt.gegner[i];
      if (e.art !== art) continue;
      var d = abstand(e.x, e.y, S.spieler.x, S.spieler.y);
      if (d < besteD) { besteD = d; bester = e; }
    }
    if (bester) {
      if (art === "geist") klangGeist(bester.x, bester.y);
      else if (art === "skelett") klangSkelett(bester.x, bester.y);
      else if (art === "zombie") klangZombie(bester.x, bester.y);
      else klangSpinne(bester.x, bester.y);
    }
    S.naechsterKlang[art] = wZeit + (bester ? 1.6 + Math.random() * 2.6 : 0.9 + Math.random() * 1.2);
  }
  if (wZeit >= S.naechsterKlang.tropfen) {
    var w = S.welt;
    // Tropfen kommen von irgendwo aus der Nähe – nie im Takt, nie aufdringlich
    var winkel = Math.random() * Math.PI * 2;
    var dist = 4 + Math.random() * 7;
    var tx = S.spieler.x + Math.cos(winkel) * dist;
    var ty = S.spieler.y + Math.sin(winkel) * dist;
    if (tx > 1 && ty > 1 && tx < w.breite - 1 && ty < w.hoehe - 1) klangTropfen(tx, ty);
    S.naechsterKlang.tropfen = wZeit + 5 + Math.random() * 7;
  }
}

/* ---- 20_welt.js ---- */
/* =====================================================================
   Kerker-Generator: Räume, verwinkelte Gänge, Sackgassen, Türen,
   sinnvolle Einrichtung und faire Gegnerstartplätze.
   ===================================================================== */

function istImRaum(raum, x, y) {
  return x >= raum.x && x < raum.x + raum.w && y >= raum.y && y < raum.y + raum.h;
}
function raumIndexAt(w, x, y) {
  for (var i = 0; i < w.raeume.length; i++) {
    if (istImRaum(w.raeume[i], x, y)) return i;
  }
  return -1;
}
function zellIndex(w, x, y) { return y * w.breite + x; }
function imFeld(w, x, y) { return x >= 0 && y >= 0 && x < w.breite && y < w.hoehe; }
function istWandZelle(w, x, y) { return !imFeld(w, x, y) || w.felder[zellIndex(w, x, y)] === 0; }
function istBodenZelle(w, x, y) {
  if (!imFeld(w, x, y)) return false;
  var f = w.felder[zellIndex(w, x, y)];
  return (f === 1 || f === 2 || f === 3) && !w.blockiert[zellIndex(w, x, y)];
}
function istFreierBoden(w, x, y) {
  if (!imFeld(w, x, y)) return false;
  var f = w.felder[zellIndex(w, x, y)];
  return (f === 1 || f === 3) && !w.blockiert[zellIndex(w, x, y)];
}
function tuerAufZelle(w, x, y) {
  if (!imFeld(w, x, y)) return null;
  var ti = w.tuerIdx[zellIndex(w, x, y)];
  return ti >= 0 ? w.tueren[ti] : null;
}
function tuerBlockiertLicht(w, x, y) {
  if (!imFeld(w, x, y)) return true;
  var idx = zellIndex(w, x, y);
  if (w.felder[idx] === 0) return true;
  var ti = w.tuerIdx[idx];
  return ti >= 0 && !w.tueren[ti].offen;
}

function alleErreichbar(w) {
  var b = w.breite, h = w.hoehe;
  var gesehen = new Uint8Array(b * h);
  var startI = zellIndex(w, w.startZelle.x, w.startZelle.y);
  if (w.felder[startI] === 0 || w.blockiert[startI]) return false;
  var stapel = [startI];
  gesehen[startI] = 1;
  var anzahl = 0, gesamt = 0;
  for (var i = 0; i < b * h; i++) {
    if (w.felder[i] !== 0 && !w.blockiert[i]) gesamt++;
  }
  var dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  while (stapel.length) {
    var cur = stapel.pop();
    anzahl++;
    var cx = cur % b, cy = (cur / b) | 0;
    for (var d = 0; d < 4; d++) {
      var nx = cx + dx[d], ny = cy + dy[d];
      if (nx < 0 || ny < 0 || nx >= b || ny >= h) continue;
      var ni = ny * b + nx;
      if (gesehen[ni] || w.felder[ni] === 0 || w.blockiert[ni]) continue;
      gesehen[ni] = 1;
      stapel.push(ni);
    }
  }
  return anzahl === gesamt;
}

function entfernungFeld(w, sx, sy) {
  var b = w.breite, h = w.hoehe;
  var dist = new Int32Array(b * h).fill(-1);
  var si = zellIndex(w, sx, sy);
  dist[si] = 0;
  var schlange = new Int32Array(b * h), kopf = 0, fuss = 0;
  schlange[fuss++] = si;
  var dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  while (kopf < fuss) {
    var cur = schlange[kopf++];
    var cx = cur % b, cy = (cur / b) | 0;
    for (var d = 0; d < 4; d++) {
      var nx = cx + dx[d], ny = cy + dy[d];
      if (nx < 0 || ny < 0 || nx >= b || ny >= h) continue;
      var ni = ny * b + nx;
      if (dist[ni] >= 0) continue;
      if (w.felder[ni] === 0 || w.blockiert[ni]) continue;
      dist[ni] = dist[cur] + 1;
      schlange[fuss++] = ni;
    }
  }
  return dist;
}

function weltBaueRaeume(w, rng, level) {
  var b = w.breite, h = w.hoehe;
  var normalAnzahl = Math.min(12, 7 + Math.floor((level - 1) / 2));
  var zellAnzahl = Math.min(4, 2 + Math.floor((level - 1) / 4));
  var raeume = [];
  function passt(x, y, ww, hh) {
    if (x < 2 || y < 2 || x + ww > b - 2 || y + hh > h - 2) return false;
    for (var i = 0; i < raeume.length; i++) {
      var r = raeume[i];
      if (x < r.x + r.w + 2 && x + ww + 2 > r.x && y < r.y + r.h + 2 && y + hh + 2 > r.y) return false;
    }
    return true;
  }
  function setze(ww, hh, typ, versuche) {
    for (var t = 0; t < (versuche || 160); t++) {
      var x = 2 + Math.floor(rng() * Math.max(1, b - 4 - ww));
      var y = 2 + Math.floor(rng() * Math.max(1, h - 4 - hh));
      if (passt(x, y, ww, hh)) {
        var r = { x: x, y: y, w: ww, h: hh, typ: typ, name: typ, zentrumX: x + ww / 2, zentrumY: y + hh / 2 };
        raeume.push(r);
        return r;
      }
    }
    return null;
  }
  // Ein großer Saal zuerst, damit die Halle Platz hat
  setze(Math.min(12, 9 + Math.floor(rng() * 4)), Math.min(9, 6 + Math.floor(rng() * 4)), "halle", 220);
  for (var i = 0; i < normalAnzahl; i++) {
    var ww = 5 + Math.floor(rng() * 7);
    var hh = 4 + Math.floor(rng() * 5);
    if (!setze(ww, hh, "gewoelbe", 180)) {
      ww = 5 + Math.floor(rng() * 3); hh = 4 + Math.floor(rng() * 3);
      setze(ww, hh, "gewoelbe", 220);
    }
  }
  for (var z = 0; z < zellAnzahl; z++) {
    var zw = 3 + Math.floor(rng() * 2), zh = 3 + Math.floor(rng() * 2);
    if (!setze(zw, zh, "zelle", 220)) setze(3, 3, "zelle", 260);
  }
  return raeume;
}

function weltCarveRechteck(w, r) {
  for (var y = r.y; y < r.y + r.h; y++) {
    for (var x = r.x; x < r.x + r.w; x++) {
      if (x > 0 && y > 0 && x < w.breite - 1 && y < w.hoehe - 1) w.felder[zellIndex(w, x, y)] = 1;
    }
  }
}

function weltCarveGang(w, ax, ay, bx, by, rng) {
  ax = Math.round(ax); ay = Math.round(ay); bx = Math.round(bx); by = Math.round(by);
  function setzeFliese(x, y) {
    if (x < 1 || y < 1 || x >= w.breite - 1 || y >= w.hoehe - 1) return;
    var i = zellIndex(w, x, y);
    if (w.felder[i] === 0) w.felder[i] = 1;
  }
  function waagerecht(x0, x1, y) {
    var a = Math.min(x0, x1), e = Math.max(x0, x1);
    for (var x = a; x <= e; x++) setzeFliese(x, y);
  }
  function senkrecht(y0, y1, x) {
    var a = Math.min(y0, y1), e = Math.max(y0, y1);
    for (var y = a; y <= e; y++) setzeFliese(x, y);
  }
  if (rng() < 0.5) { waagerecht(ax, bx, ay); senkrecht(ay, by, bx); }
  else { senkrecht(ay, by, ax); waagerecht(ax, bx, by); }
}

function weltVerbindeRaeume(w, rng, level) {
  var raeume = w.raeume;
  if (raeume.length < 2) return;
  var drin = [0], kanten = [];
  var verbunden = new Uint8Array(raeume.length);
  verbunden[0] = 1;
  while (drin.length < raeume.length) {
    var beste = Infinity, ba = -1, bb = -1;
    for (var i = 0; i < raeume.length; i++) {
      if (!verbunden[i]) continue;
      for (var j = 0; j < raeume.length; j++) {
        if (verbunden[j]) continue;
        var a = raeume[i], b2 = raeume[j];
        var d = Math.abs(a.zentrumX - b2.zentrumX) + Math.abs(a.zentrumY - b2.zentrumY) + rng() * 6;
        if (d < beste) { beste = d; ba = i; bb = j; }
      }
    }
    if (bb < 0) break;
    verbunden[bb] = 1; drin.push(bb);
    kanten.push([ba, bb]);
  }
  for (var k = 0; k < kanten.length; k++) {
    var ra = raeume[kanten[k][0]], rb = raeume[kanten[k][1]];
    weltCarveGang(w, ra.zentrumX, ra.zentrumY, rb.zentrumX, rb.zentrumY, rng);
  }
  // Zusätzliche Ringe: mehrere Wege, Kreuzungen und Abkürzungen
  var extra = 2 + Math.floor(level / 4);
  for (var e = 0; e < extra && raeume.length > 3; e++) {
    var i1 = Math.floor(rng() * raeume.length), i2 = Math.floor(rng() * raeume.length);
    if (i1 === i2) continue;
    var r1 = raeume[i1], r2 = raeume[i2];
    if (Math.abs(r1.zentrumX - r2.zentrumX) + Math.abs(r1.zentrumY - r2.zentrumY) > 26) continue;
    weltCarveGang(w, r1.zentrumX, r1.zentrumY, r2.zentrumX, r2.zentrumY, rng);
  }
}

function weltSackgassen(w, rng, level) {
  var anzahl = 3 + Math.min(4, Math.floor(level / 3));
  var b = w.breite, h = w.hoehe;
  var dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  for (var n = 0; n < anzahl; n++) {
    for (var versuch = 0; versuch < 80; versuch++) {
      var x = 2 + Math.floor(rng() * (b - 4)), y = 2 + Math.floor(rng() * (h - 4));
      var idx = zellIndex(w, x, y);
      if (w.felder[idx] !== 1) continue;
      if (raumIndexAt(w, x, y) >= 0) continue;
      // nur an Gängen mit höchstens zwei offenen Nachbarn
      var offen = 0;
      for (var d = 0; d < 4; d++) if (w.felder[zellIndex(w, x + dx[d], y + dy[d])] !== 0) offen++;
      if (offen > 2) continue;
      var richtung = -1;
      for (var k = 0; k < 4; k++) {
        var dd = (d + k) % 4;
        if (w.felder[zellIndex(w, x + dx[dd], y + dy[dd])] === 0) { richtung = dd; break; }
      }
      if (richtung < 0) continue;
      var laenge = 2 + Math.floor(rng() * 5);
      var cx = x, cy = y, ok = true;
      var fliesen = [];
      for (var s = 0; s < laenge; s++) {
        cx += dx[richtung]; cy += dy[richtung];
        if (cx < 2 || cy < 2 || cx > b - 3 || cy > h - 3) { ok = false; break; }
        var ci = zellIndex(w, cx, cy);
        if (w.felder[ci] !== 0) { ok = false; break; }
        if (raumIndexAt(w, cx, cy) >= 0) { ok = false; break; }
        fliesen.push([cx, cy]);
        // kleiner Knick
        if (s === Math.floor(laenge / 2) && rng() < 0.5) {
          var seit = richtung < 2 ? (rng() < 0.5 ? 2 : 3) : (rng() < 0.5 ? 0 : 1);
          var nx = cx + dx[seit], ny = cy + dy[seit];
          if (nx >= 2 && ny >= 2 && nx <= b - 3 && ny <= h - 3 && w.felder[zellIndex(w, nx, ny)] === 0 && raumIndexAt(w, nx, ny) < 0) {
            fliesen.push([nx, ny]);
            cx = nx; cy = ny;
          }
        }
      }
      // kein Durchbruch in einen Raum oder in einen anderen Gang am Ende
      var ex = fliesen.length ? fliesen[fliesen.length - 1][0] : x;
      var ey = fliesen.length ? fliesen[fliesen.length - 1][1] : y;
      if (!ok || !fliesen.length) continue;
      var endeFrei = true;
      for (var q = 0; q < 4; q++) {
        var exn = ex + dx[q], eyn = ey + dy[q];
        if (exn === x && eyn === y) continue;
        if (fliesen.some(function (f) { return f[0] === exn && f[1] === eyn; })) continue;
        if (w.felder[zellIndex(w, exn, eyn)] !== 0) { endeFrei = false; break; }
      }
      if (!endeFrei) continue;
      for (var f2 = 0; f2 < fliesen.length; f2++) w.felder[zellIndex(w, fliesen[f2][0], fliesen[f2][1])] = 1;
      w.sackgassen.push({ x: fliesen[fliesen.length - 1][0], y: fliesen[fliesen.length - 1][1] });
      break;
    }
  }
}

function weltTuerenSetzen(w, rng) {
  var b = w.breite;
  var raeume = w.raeume;
  for (var ri = 0; ri < raeume.length; ri++) {
    var r = raeume[ri];
    var kandidaten = [];
    for (var y = r.y; y < r.y + r.h; y++) {
      for (var x = r.x; x < r.x + r.w; x++) {
        var amRand = x === r.x || x === r.x + r.w - 1 || y === r.y || y === r.y + r.h - 1;
        if (!amRand) continue;
        var i = zellIndex(w, x, y);
        if (w.felder[i] !== 1) continue;
        // Blick nach draußen
        var seiten = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var s = 0; s < seiten.length; s++) {
          var nx = x + seiten[s][0], ny = y + seiten[s][1];
          if (!imFeld(w, nx, ny)) continue;
          if (istImRaum(r, nx, ny)) continue;
          var ni = zellIndex(w, nx, ny);
          if (w.felder[ni] === 0) continue;
          if (raumIndexAt(w, nx, ny) >= 0) continue;
          // nicht direkt an eine bereits gesetzte Tür angrenzen
          var nah = false;
          for (var ddx = -1; ddx <= 1; ddx++) for (var ddy = -1; ddy <= 1; ddy++) {
            var tx = x + ddx, ty = y + ddy;
            if (imFeld(w, tx, ty) && w.tuerIdx[zellIndex(w, tx, ty)] >= 0) nah = true;
          }
          if (!nah) kandidaten.push({ x: x, y: y, achse: seiten[s][0] !== 0 ? "x" : "y" });
          break;
        }
      }
    }
    if (!kandidaten.length) continue;
    for (var k = kandidaten.length - 1; k > 0; k--) {
      var j = Math.floor(rng() * (k + 1));
      var tmp = kandidaten[k]; kandidaten[k] = kandidaten[j]; kandidaten[j] = tmp;
    }
    var maxTueren = r.typ === "zelle" ? 1 : 2;
    var gesetzt = 0;
    for (var q = 0; q < kandidaten.length && gesetzt < maxTueren; q++) {
      var kd = kandidaten[q];
      var ki = zellIndex(w, kd.x, kd.y);
      if (w.felder[ki] !== 1 || w.blockiert[ki]) continue;
      var wiederNah = false;
      for (var a = -1; a <= 1; a++) for (var bb = -1; bb <= 1; bb++) {
        var tx2 = kd.x + a, ty2 = kd.y + bb;
        if (imFeld(w, tx2, ty2) && w.tuerIdx[zellIndex(w, tx2, ty2)] >= 0) wiederNah = true;
      }
      if (wiederNah) continue;
      w.felder[ki] = 2;
      w.tuerIdx[ki] = w.tueren.length;
      w.tueren.push({ x: kd.x, y: kd.y, achse: kd.achse, offen: false, oeffnetSeit: -99, zuSeit: -99, zuletztKlang: -99, raum: ri });
      gesetzt++;
    }
  }
}

function weltRaumRollen(w, rng) {
  var raeume = w.raeume;
  var normal = raeume.filter(function (r) { return r.typ !== "zelle"; });
  // Start- und Treppenraum: möglichst weit auseinander
  var a = 0, b2 = 0, beste = -1;
  for (var i = 0; i < normal.length; i++) {
    for (var j = i + 1; j < normal.length; j++) {
      var d = Math.abs(normal[i].zentrumX - normal[j].zentrumX) + Math.abs(normal[i].zentrumY - normal[j].zentrumY);
      if (d > beste) { beste = d; a = i; b2 = j; }
    }
  }
  normal[a].typ = "start";
  normal[b2].typ = "treppe";
  var uebrig = normal.filter(function (r) { return r.typ !== "start" && r.typ !== "treppe"; });
  // Halle ist der größte übrige Raum
  if (uebrig.length) {
    var groesster = uebrig[0];
    for (var g = 1; g < uebrig.length; g++) {
      if (uebrig[g].w * uebrig[g].h > groesster.w * groesster.h) groesster = uebrig[g];
    }
    groesster.typ = "halle";
  }
  // Pflichtrollen einmal sicherstellen, den Rest gewichtet zufaellig vergeben
  var kandidaten = uebrig.filter(function (r) { return r.typ !== "halle"; });
  for (var m = kandidaten.length - 1; m > 0; m--) {
    var j = Math.floor(rng() * (m + 1));
    var tausch = kandidaten[m]; kandidaten[m] = kandidaten[j]; kandidaten[j] = tausch;
  }
  var pflicht = ["folter", "gruft", "lager", "wachraum"];
  var extraGew = [["gewoelbe", 3], ["lager", 1.2], ["wachraum", 1.0], ["gruft", 0.8], ["folter", 0.7]];
  for (var q = 0; q < kandidaten.length; q++) {
    if (q < pflicht.length) { kandidaten[q].typ = pflicht[q]; continue; }
    var rr = rng() * 6.7, art = "gewoelbe";
    for (var e2 = 0; e2 < extraGew.length; e2++) { rr -= extraGew[e2][1]; if (rr <= 0) { art = extraGew[e2][0]; break; } }
    kandidaten[q].typ = art;
  }
  // Ein paar Zellen liegen direkt bei der Folter oder dem Wachraum – das ist
  // nur die Rolle; Gänge verbinden ohnehin alles.
}

function weltSetzeStartUndTreppe(w, rng) {
  var startRaum = w.raeume.find(function (r) { return r.typ === "start"; });
  var treppenRaum = w.raeume.find(function (r) { return r.typ === "treppe"; });
  var sx = Math.floor(startRaum.zentrumX), sy = Math.floor(startRaum.zentrumY);
  // Falls die Mitte eine Tür ist, nimm eine freie Nachbarzelle
  if (w.felder[zellIndex(w, sx, sy)] !== 1) {
    for (var y = startRaum.y; y < startRaum.y + startRaum.h; y++) {
      for (var x = startRaum.x; x < startRaum.x + startRaum.w; x++) {
        if (w.felder[zellIndex(w, x, y)] === 1) { sx = x; sy = y; break; }
      }
    }
  }
  w.startZelle = { x: sx, y: sy };
  w.start = { x: sx + 0.5, y: sy + 0.5 };
  // Treppenplatz: freies Feld im Treppenraum mit größtem Weg vom Start
  var dist = entfernungFeld(w, sx, sy);
  var beste = -1, tx = Math.floor(treppenRaum.zentrumX), ty = Math.floor(treppenRaum.zentrumY);
  for (var y2 = treppenRaum.y; y2 < treppenRaum.y + treppenRaum.h; y2++) {
    for (var x2 = treppenRaum.x; x2 < treppenRaum.x + treppenRaum.w; x2++) {
      var i = zellIndex(w, x2, y2);
      if (w.felder[i] !== 1) continue;
      var d2 = dist[i];
      if (d2 > beste) { beste = d2; tx = x2; ty = y2; }
    }
  }
  w.treppeZelle = { x: tx, y: ty };
  w.treppe = { x: tx + 0.5, y: ty + 0.5 };
  w.felder[zellIndex(w, tx, ty)] = 3;
  w.wegLaenge = Math.max(0, beste);
}

/* Kleine Gefaengniszellen in den Zellraeumen: eine Reihe abgetrennter 1x1-Zellen an der
   Nordwand (Blick zur Kamera) oder ersatzweise an der Westwand. Jede Zelle ist abgesperrt;
   gelegentlich steht ein Untoter hinter dem Gitter, die uebrigen Zellen bleiben leer. */
function weltZellenBauen(w) {
  w.zellen = [];
  var zrng = mulberry32(saatMischen(w.seed, 8123, 5));
  for (var ri = 0; ri < w.raeume.length; ri++) {
    var r = w.raeume[ri];
    if (r.typ !== "zelle") continue;
    function nutzbar(x, y, wx, wy) {
      if (!imFeld(w, x, y) || !imFeld(w, wx, wy)) return false;
      var i = zellIndex(w, x, y);
      if (w.felder[i] !== 1 || w.blockiert[i] || w.tuerIdx[i] >= 0) return false;
      var wi = zellIndex(w, wx, wy);
      if (w.felder[wi] !== 0 || w.tuerIdx[wi] >= 0) return false;
      return true;
    }
    function laengsterLauf(laenge, hole) {
      var best = null, start = -1;
      for (var k = 0; k <= laenge; k++) {
        var ok = k < laenge && hole(k);
        if (ok && start < 0) start = k;
        if (!ok && start >= 0) {
          if (!best || k - start > best.ende - best.start) best = { start: start, ende: k };
          start = -1;
        }
      }
      return best;
    }
    var laufN = r.h >= 3 ? laengsterLauf(r.w, function (k) { return nutzbar(r.x + k, r.y, r.x + k, r.y - 1); }) : null;
    var laufW = r.w >= 3 ? laengsterLauf(r.h, function (k) { return nutzbar(r.x, r.y + k, r.x - 1, r.y + k); }) : null;
    var seite = null, lauf = null;
    if (laufN && (!laufW || (laufN.ende - laufN.start) >= (laufW.ende - laufW.start))) { seite = "N"; lauf = laufN; }
    else if (laufW) { seite = "W"; lauf = laufW; }
    if (!seite) continue;
    var neu = [];
    for (var z = lauf.start; z < lauf.ende; z++) {
      var cx = seite === "N" ? r.x + z : r.x;
      var cy = seite === "N" ? r.y : r.y + z;
      neu.push({ x: cx, y: cy, seite: seite, raum: ri, art: "leer", untot: -1, kette: false });
    }
    for (var b = 0; b < neu.length; b++) w.blockiert[zellIndex(w, neu[b].x, neu[b].y)] = 1;
    if (!alleErreichbar(w)) {
      for (var b2 = 0; b2 < neu.length; b2++) w.blockiert[zellIndex(w, neu[b2].x, neu[b2].y)] = 0;
      continue;
    }
    // Untote: gelegentlich, nie alle Zellen eines Raums
    for (var u = 0; u < neu.length; u++) {
      if (zrng() < 0.42) { neu[u].art = "untot"; neu[u].untot = Math.floor(zrng() * 6) % 6; }
    }
    var voll = true;
    for (var v = 0; v < neu.length; v++) if (neu[v].art === "leer") voll = false;
    if (voll && neu.length > 1) { var leerI = Math.floor(zrng() * neu.length) % neu.length; neu[leerI].art = "leer"; neu[leerI].untot = -1; }
    for (var k2 = 0; k2 < neu.length; k2++) {
      if (neu[k2].art === "leer" && zrng() < 0.45) neu[k2].kette = true;
      w.zellen.push(neu[k2]);
    }
  }
  // Mindestens eine Zelle mit Untotem und eine leere Zelle sicherstellen
  var hatUntot = false, hatLeer = false;
  for (var c = 0; c < w.zellen.length; c++) {
    if (w.zellen[c].art === "untot") hatUntot = true; else hatLeer = true;
  }
  if (w.zellen.length > 1 && !hatUntot) { w.zellen[0].art = "untot"; w.zellen[0].untot = Math.floor(zrng() * 6) % 6; w.zellen[0].kette = false; }
  if (w.zellen.length > 1 && !hatLeer) {
    // eine Zelle freigeben, damit auch leere Zellen vorkommen (mindestens eine bleibt besetzt)
    var anzahlUntot = 0;
    for (var c4 = 0; c4 < w.zellen.length; c4++) if (w.zellen[c4].art === "untot") anzahlUntot++;
    if (anzahlUntot > 1) {
      for (var c2 = 0; c2 < w.zellen.length; c2++) {
        if (w.zellen[c2].art === "untot") { w.zellen[c2].art = "leer"; w.zellen[c2].untot = -1; w.zellen[c2].kette = true; break; }
      }
    }
  }
}

function weltWandDeko(w, x, y, fx, fy, seite, art, extra) {
  var d = { art: art, x: x, y: y, wand: true, seite: seite, fx: fx, fy: fy };
  if (extra) for (var k in extra) d[k] = extra[k];
  w.dekos.push(d);
}
function weltBodenDeko(w, x, y, art, extra) {
  var d = { art: art, x: x, y: y, wand: false };
  if (extra) for (var k in extra) d[k] = extra[k];
  w.dekos.push(d);
}

/* Raum- und Gangdekoration: siehe 22_deko.js (Katalog, Ensembles, Regeln) */

function gegnerGewichte(level) {
  if (level <= 1) return [["geist", 1.1], ["skelett", 3.0]];
  if (level === 2) return [["geist", 1.2], ["skelett", 2.2], ["zombie", 1.6], ["spinne", 1.3]];
  return [["geist", 1.25], ["skelett", 2.0], ["zombie", 1.85], ["spinne", 1.75]];
}

function gegnerArtenListe(level, anzahl, rng) {
  var liste = [];
  if (anzahl <= 0) return liste;
  if (level <= 1) {
    liste.push("geist");
    for (var i = 1; i < anzahl; i++) liste.push(rng() < 0.3 ? "geist" : "skelett");
    return liste;
  }
  var basis = ["geist", "skelett", "zombie", "spinne"];
  for (var b = 0; b < basis.length && liste.length < anzahl; b++) liste.push(basis[b]);
  var gew = gegnerGewichte(level);
  var summe = 0;
  for (var g = 0; g < gew.length; g++) summe += gew[g][1];
  while (liste.length < anzahl) {
    var r = rng() * summe, k = 0;
    for (; k < gew.length - 1; k++) {
      r -= gew[k][1];
      if (r <= 0) break;
    }
    liste.push(gew[k][0]);
  }
  // mischen
  for (var m = liste.length - 1; m > 0; m--) {
    var j = Math.floor(rng() * (m + 1));
    var t = liste[m]; liste[m] = liste[j]; liste[j] = t;
  }
  return liste;
}

function neuerGegner(art, zx, zy, index, seed, level, stufeFaktor) {
  var cx = zx + 0.5, cy = zy + 0.5;
  var e = {
    id: index, art: art,
    x: cx, y: cy, vonX: cx, vonY: cy,
    zelleX: zx, zelleY: zy,
    zielX: zx, zielY: zy,
    richtungX: 0, richtungY: 0,
    tempo: GEGNER_TEMPO[art] * stufeFaktor * (1 + Math.min(level - 1, 12) * 0.012),
    rng: mulberry32(saatMischen(seed, index + 1, 991)),
    pause: 0, schritt: 0, wackeln: 0, blick: 0,
    letzterSchritt: 0
  };
  e.blick = e.rng() * Math.PI * 2;
  gegnerNaechsteRichtung(e, null);
  return e;
}

function gegnerNaechsteRichtung(e, w) {
  if (!w) { e.zielX = e.zelleX; e.zielY = e.zelleY; return; }
  var dx = [1, -1, 0, 0], dy = [0, 0, 1, -1];
  var cx = e.zelleX, cy = e.zelleY;
  var wahl = [];
  if (e.art === "geist") {
    // schwebt frei: auch durch Wände und Türen, nur nicht aus der Karte
    for (var d = 0; d < 4; d++) {
      var nx = cx + dx[d], ny = cy + dy[d];
      if (nx < 1 || ny < 1 || nx > w.breite - 2 || ny > w.hoehe - 2) continue;
      var rueck = (e.richtungX === -dx[d] && e.richtungY === -dy[d]);
      var gerade = (e.richtungX === dx[d] && e.richtungY === dy[d]);
      wahl.push({ d: d, nx: nx, ny: ny, gewicht: (gerade ? 1.3 : (rueck ? 0.65 : 1)) });
    }
  } else {
    var rueckung = null;
    for (var d2 = 0; d2 < 4; d2++) {
      var nx2 = cx + dx[d2], ny2 = cy + dy[d2];
      if (!imFeld(w, nx2, ny2)) continue;
      var i = zellIndex(w, nx2, ny2);
      var f = w.felder[i];
      if (f === 0 || w.blockiert[i]) continue;
      var istRueck = (e.richtungX === -dx[d2] && e.richtungY === -dy[d2]);
      var istGerade = (e.richtungX === dx[d2] && e.richtungY === dy[d2]);
      if (istRueck) { rueckung = { d: d2, nx: nx2, ny: ny2 }; continue; }
      var gw = 1;
      if (e.art === "zombie") gw = istGerade ? 2.6 : 1;
      else if (e.art === "spinne") gw = istGerade ? 0.9 : 1.35;
      else gw = istGerade ? 1.25 : 1;
      wahl.push({ d: d2, nx: nx2, ny: ny2, gewicht: gw });
    }
    if (!wahl.length && rueckung) wahl.push({ d: rueckung.d, nx: rueckung.nx, ny: rueckung.ny, gewicht: 1 });
  }
  if (!wahl.length) { e.richtungX = 0; e.richtungY = 0; e.zielX = cx; e.zielY = cy; return; }
  var summe = 0;
  for (var q = 0; q < wahl.length; q++) summe += wahl[q].gewicht;
  var r = e.rng() * summe, treffer = wahl[wahl.length - 1];
  for (var k = 0; k < wahl.length; k++) { r -= wahl[k].gewicht; if (r <= 0) { treffer = wahl[k]; break; } }
  e.zelleX = treffer.nx; e.zelleY = treffer.ny;
  e.zielX = treffer.nx; e.zielY = treffer.ny;
  e.richtungX = dx[treffer.d]; e.richtungY = dy[treffer.d];
  if (e.richtungX || e.richtungY) e.blick = Math.atan2(e.richtungY, e.richtungX);
}

/* Ein fester Gegnerschritt (1/30 s). Niemals liest er Spielerpositionen. */
function gegnerSchritt(w, e, dt) {
  e.vonX = e.x; e.vonY = e.y;
  if (e.pause > 0) { e.pause -= dt; return; }
  if (e.art === "spinne" && e.rng() < 0.045) {
    e.pause = 0.24 + e.rng() * 0.5;
    // Gelegentlicher Richtungswechsel: sie wählt am nächsten Ziel neu
    if (e.rng() < 0.5 && e.x === e.zielX + 0.5 && e.y === e.zielY + 0.5) gegnerNaechsteRichtung(e, w);
    return;
  }
  var rest = e.tempo * dt;
  var schutz = 0;
  while (rest > 0 && schutz < 4) {
    schutz++;
    var tx = e.zielX + 0.5, ty = e.zielY + 0.5;
    var ddx = tx - e.x, ddy = ty - e.y;
    var d = Math.sqrt(ddx * ddx + ddy * ddy);
    if (d < 1e-5) { gegnerNaechsteRichtung(e, w); continue; }
    if (rest >= d) {
      e.x = tx; e.y = ty;
      rest -= d;
      gegnerNaechsteRichtung(e, w);
    } else {
      e.x += ddx / d * rest; e.y += ddy / d * rest;
      rest = 0;
    }
  }
  e.schritt++;
}

function weltGegnerSetzen(w, rng, level, stufeId) {
  var stufe = STUFEN[stufeId] || STUFEN.normal;
  var anzahl = Math.max(2, Math.min(MAX_GEGNER, Math.round((4.2 + (level - 1) * 1.1) * stufe.anzahl)));
  var dist = entfernungFeld(w, w.startZelle.x, w.startZelle.y);
  var startRaum = w.raeume.find(function (r) { return r.typ === "start"; });
  function kandidaten(minBfs) {
    var liste = [];
    for (var y = 1; y < w.hoehe - 1; y++) for (var x = 1; x < w.breite - 1; x++) {
      var i = zellIndex(w, x, y);
      var f = w.felder[i];
      if (f !== 1 || w.blockiert[i]) continue;
      if (w.tuerIdx[i] >= 0) continue;
      if (x === w.startZelle.x && y === w.startZelle.y) continue;
      if (x === w.treppeZelle.x && y === w.treppeZelle.y) continue;
      if (startRaum && istImRaum(startRaum, x, y)) continue;
      var cx = x + 0.5, cy = y + 0.5;
      if (abstand(cx, cy, w.start.x, w.start.y) < 9) continue;
      if (abstand(cx, cy, w.treppe.x, w.treppe.y) < 4.2) continue;
      if (dist[i] < 0 || dist[i] < minBfs) continue;
      liste.push({ x: x, y: y });
    }
    return liste;
  }
  var kand = kandidaten(12);
  if (kand.length < anzahl) kand = kandidaten(9);
  if (kand.length < anzahl) {
    // Notfall: nur Startraum und Nähe zum Start bleiben tabu
    kand = [];
    for (var yy = 1; yy < w.hoehe - 1; yy++) for (var xx = 1; xx < w.breite - 1; xx++) {
      var ii = zellIndex(w, xx, yy);
      if (w.felder[ii] !== 1 || w.blockiert[ii] || w.tuerIdx[ii] >= 0) continue;
      if (startRaum && istImRaum(startRaum, xx, yy)) continue;
      if (abstand(xx + 0.5, yy + 0.5, w.start.x, w.start.y) < 8) continue;
      kand.push({ x: xx, y: yy });
    }
  }
  // mischen
  for (var m = kand.length - 1; m > 0; m--) {
    var j = Math.floor(rng() * (m + 1));
    var t = kand[m]; kand[m] = kand[j]; kand[j] = t;
  }
  var arten = gegnerArtenListe(level, anzahl, rng);
  var benutzt = {};
  w.gegner = [];
  for (var a = 0; a < arten.length; a++) {
    var platz = null;
    for (var k = 0; k < kand.length; k++) {
      var kk = kand[k];
      if (benutzt[kk.x + ":" + kk.y]) continue;
      // nicht direkt an einer Tür oder auf der Treppe
      var nah = false;
      for (var dyy = -1; dyy <= 1 && !nah; dyy++) for (var dxx = -1; dxx <= 1; dxx++) {
        var tx = kk.x + dxx, ty = kk.y + dyy;
        if (imFeld(w, tx, ty) && w.tuerIdx[zellIndex(w, tx, ty)] >= 0) { nah = true; break; }
      }
      if (nah) continue;
      platz = kk; break;
    }
    if (!platz) break;
    benutzt[platz.x + ":" + platz.y] = true;
    w.gegner.push(neuerGegner(arten[a], platz.x, platz.y, a, w.seed, level, stufe.tempo));
  }
  w.gegnerArten = arten.slice(0, w.gegner.length);
}

function weltPruefen(w, stufeId) {
  var fehler = [];
  if (!w || !w.felder) return { ok: false, fehler: ["keine Welt"] };
  var b = w.breite, h = w.hoehe;
  if (b < 30 || h < 24) fehler.push("Karte zu klein");
  if (!w.startZelle || !w.start || !w.treppeZelle || !w.treppe) fehler.push("Start oder Treppe fehlt");
  else {
    var si = zellIndex(w, w.startZelle.x, w.startZelle.y);
    var ti = zellIndex(w, w.treppeZelle.x, w.treppeZelle.y);
    if (w.felder[si] !== 1) fehler.push("Start kein Boden");
    if (w.felder[ti] !== 3) fehler.push("Treppe fehlt");
    if (w.blockiert[si] || w.blockiert[ti]) fehler.push("Start oder Treppe blockiert");
    if (w.tuerIdx[si] >= 0 || w.tuerIdx[ti] >= 0) fehler.push("Tür auf Start oder Treppe");
    // erreichbar
    var dist = entfernungFeld(w, w.startZelle.x, w.startZelle.y);
    if (dist[ti] < 0) fehler.push("Treppe nicht erreichbar");
    if (!alleErreichbar(w)) fehler.push("nicht alle begehbaren Felder erreichbar");
    var raumCount = {};
    for (var r = 0; r < w.raeume.length; r++) {
      var raum = w.raeume[r];
      raumCount[raum.typ] = (raumCount[raum.typ] || 0) + 1;
      var mx = Math.floor(raum.zentrumX), my = Math.floor(raum.zentrumY);
      if (!imFeld(w, mx, my) || dist[zellIndex(w, mx, my)] < 0) {
        // Raummitte kann verblockt sein; suche irgendein begehbares Feld im Raum
        var ok = false;
        for (var yy = raum.y; yy < raum.y + raum.h && !ok; yy++) for (var xx = raum.x; xx < raum.x + raum.w; xx++) {
          if (dist[zellIndex(w, xx, yy)] >= 0) { ok = true; break; }
        }
        if (!ok) fehler.push("Raum " + r + " nicht erreichbar");
      }
    }
    if ((raumCount.zelle || 0) < 2) fehler.push("zu wenige Gefängniszellen");
    if ((raumCount.lager || 0) < 1) fehler.push("kein Lagerraum");
    if ((raumCount.gruft || 0) < 1) fehler.push("keine Gruft");
    if ((raumCount.wachraum || 0) < 1) fehler.push("kein Wachraum");
    if ((raumCount.folter || 0) < 1) fehler.push("kein Folterraum");
    if ((raumCount.halle || 0) < 1) fehler.push("keine Halle");
    if (!raumCount.start || !raumCount.treppe) fehler.push("Start/Treppenraum fehlt");
    if (w.tueren.length < 2) fehler.push("zu wenige Türen");
    for (var t = 0; t < w.tueren.length; t++) {
      var tu = w.tueren[t];
      if (w.felder[zellIndex(w, tu.x, tu.y)] !== 2) fehler.push("Türzelle falsch");
      if (dist[zellIndex(w, tu.x, tu.y)] < 0) fehler.push("Tür nicht erreichbar");
      // jede Tür braucht begehbare Nachbarn (Durchgang)
      var nachbarn = 0;
      var dxs = [1, -1, 0, 0], dys = [0, 0, 1, -1];
      for (var q = 0; q < 4; q++) {
        var nx = tu.x + dxs[q], ny = tu.y + dys[q];
        if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] !== 0) nachbarn++;
      }
      if (nachbarn < 2) fehler.push("Tür ohne Durchgang");
    }
    // Wände am Kartenrand
    for (var x = 0; x < b; x++) {
      if (w.felder[x] !== 0 || w.felder[(h - 1) * b + x] !== 0) { fehler.push("Rand nicht geschlossen"); break; }
    }
    for (var y = 0; y < h; y++) {
      if (w.felder[y * b] !== 0 || w.felder[y * b + b - 1] !== 0) { fehler.push("Rand nicht geschlossen"); break; }
    }
    // Weg zum Ausgang lang genug
    var minWeg = 26;
    if (dist[ti] < minWeg) fehler.push("Weg zum Ausgang zu kurz (" + dist[ti] + ")");
    // Gegner
    var artenDa = {};
    var startRaum = w.raeume.find(function (rr) { return rr.typ === "start"; });
    for (var g = 0; g < w.gegner.length; g++) {
      var e = w.gegner[g];
      if (GEGNER_ARTEN.indexOf(e.art) < 0) fehler.push("unbekannte Gegnerart");
      artenDa[e.art] = true;
      var gx = Math.floor(e.x), gy = Math.floor(e.y);
      if (!imFeld(w, gx, gy)) { fehler.push("Gegner außerhalb der Karte"); continue; }
      var gi = zellIndex(w, gx, gy);
      if (w.felder[gi] === 0 || w.blockiert[gi]) fehler.push("Gegner in Wand oder Objekt");
      if (w.tuerIdx[gi] >= 0) fehler.push("Gegner in Tür");
      if (startRaum && istImRaum(startRaum, gx, gy)) fehler.push("Gegner im Startraum");
      if (abstand(e.x, e.y, w.start.x, w.start.y) < 8) fehler.push("Gegner zu nah am Start");
      if (abstand(e.x, e.y, w.treppe.x, w.treppe.y) < 4) fehler.push("Gegner zu nah an der Treppe");
      if (e.art !== "geist" && dist[gi] >= 0 && dist[gi] < 8) fehler.push("Gegner zu nah am Startweg");
    }
    if (!w.gegner.length) fehler.push("keine Gegner");
    // Gefaengniszellen: abgesperrt, Untote mit gueltigem Bild, auch leere Zellen
    var zellenDa = w.zellen || [], zUntot = 0, zLeer = 0;
    for (var zi = 0; zi < zellenDa.length; zi++) {
      var ze = zellenDa[zi];
      if (!imFeld(w, ze.x, ze.y) || w.felder[zellIndex(w, ze.x, ze.y)] === 0) { fehler.push("Zelle kein Boden"); continue; }
      if (!w.blockiert[zellIndex(w, ze.x, ze.y)]) fehler.push("Zelle nicht abgesperrt");
      if (ze.art === "untot") {
        if (!(ze.untot >= 0 && ze.untot <= 5)) fehler.push("Zelle mit unbekanntem Untoten");
        zUntot++;
      } else zLeer++;
    }
    if (zellenDa.length && !zUntot) fehler.push("keine Zelle mit Untotem");
    if (zellenDa.length && !zLeer) fehler.push("keine leere Zelle");
    var lvl = w.level || 1;
    if (lvl <= 1) { if (!artenDa.geist || !artenDa.skelett) fehler.push("Arten fehlen (Stufe 1)"); }
    else if (lvl === 2) { for (var a = 0; a < 4; a++) if (!artenDa[GEGNER_ARTEN[a]]) fehler.push("Art fehlt: " + GEGNER_ARTEN[a]); }
    else { for (var a2 = 0; a2 < 4; a2++) if (!artenDa[GEGNER_ARTEN[a2]]) fehler.push("Art fehlt: " + GEGNER_ARTEN[a2]); }
    // Einrichtung: Katalog, Platzierungsregeln, Abstaende, Ueberlappung, Raumstufen
    dekoPruefen(w, fehler);
  }
  return { ok: fehler.length === 0, fehler: fehler, wegLaenge: w.wegLaenge, raeume: w.raeume.length, tueren: w.tueren.length, gegner: w.gegner.length, dekos: w.dekos.length };
}

function baueWelt(seed, level, versuch, versuchsNr) {
  var rng = mulberry32(saatMischen(seed, level, versuch, versuchsNr));
  var breite = Math.min(66, 48 + Math.floor((level - 1) * 1.3));
  var hoehe = Math.min(48, 35 + Math.floor((level - 1) * 0.95));
  if (versuchsNr % 2 === 1) { breite = Math.min(66, breite + 2); hoehe = Math.min(48, hoehe + 1); }
  var w = {
    breite: breite, hoehe: hoehe,
    felder: new Uint8Array(breite * hoehe),
    blockiert: new Uint8Array(breite * hoehe),
    tuerIdx: new Int16Array(breite * hoehe).fill(-1),
    raeume: [], tueren: [], dekos: [], gegner: [], sackgassen: [], zellen: [],
    startZelle: { x: 1, y: 1 }, treppeZelle: { x: 2, y: 2 },
    start: { x: 1.5, y: 1.5 }, treppe: { x: 2.5, y: 2.5 },
    seed: saatMischen(seed, level, versuch, 3), level: level, versuch: versuch,
    stufe: S.stufe, raumAnzahl: 0, wegLaenge: 0
  };
  w.raeume = weltBaueRaeume(w, rng, level);
  if (w.raeume.length < 8) return null;
  var anzahlZellen = w.raeume.filter(function (r) { return r.typ === "zelle"; }).length;
  var anzahlNormal = w.raeume.length - anzahlZellen;
  if (anzahlNormal < 7 || anzahlZellen < 2) return null;
  for (var i = 0; i < w.raeume.length; i++) weltCarveRechteck(w, w.raeume[i]);
  weltRaumRollen(w, rng);
  weltVerbindeRaeume(w, rng, level);
  weltSackgassen(w, rng, level);
  weltTuerenSetzen(w, rng);
  weltSetzeStartUndTreppe(w, rng);
  weltZellenBauen(w);
  // Dekoration und Hindernisse
  var raeumeKopie = w.raeume.slice();
  for (var r = 0; r < raeumeKopie.length; r++) weltDekoFuerRaum(w, rng, raeumeKopie[r]);
  weltGangDeko(w, rng);
  // nach dem Blockieren nochmals prüfen, dass die Treppe erreichbar bleibt
  var dist = entfernungFeld(w, w.startZelle.x, w.startZelle.y);
  var ti = zellIndex(w, w.treppeZelle.x, w.treppeZelle.y);
  if (dist[ti] < 0 || !alleErreichbar(w)) return null;
  w.raumAnzahl = w.raeume.length;
  w.wegLaenge = dist[ti];
  weltGegnerSetzen(w, rng, level, S.stufe);
  w.gegnerArten = w.gegner.map(function (g) { return g.art; });
  wandZellenBerechnen(w);
  return w;
}

function wandZellenBerechnen(w) {
  var b = w.breite, h = w.hoehe;
  w.wandZellen = [];
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < b; x++) {
      if (w.felder[zellIndex(w, x, y)] !== 0) continue;
      var rand = false;
      for (var dy = -1; dy <= 1 && !rand; dy++) for (var dx = -1; dx <= 1; dx++) {
        var nx = x + dx, ny = y + dy;
        if (!imFeld(w, nx, ny)) continue;
        if (w.felder[zellIndex(w, nx, ny)] !== 0) { rand = true; break; }
      }
      if (rand) w.wandZellen.push({ x: x, y: y });
    }
  }
}

function erzeugeWelt(floorSeed, level, stufeId, versuch) {
  var altStufe = S.stufe;
  if (stufeId && STUFEN[stufeId]) S.stufe = stufeId;
  try {
    for (var n = 0; n < 40; n++) {
      var w = baueWelt(floorSeed, level, versuch || 0, n);
      if (!w) continue;
      var pruefung = weltPruefen(w, S.stufe);
      if (pruefung.ok) return w;
    }
  } finally { S.stufe = altStufe; }
  return null;
}

/* ---- 22_deko3d.js ---- */
/* =====================================================================
   Prozedurales, regelbasiertes 3D-Dekorationssystem
   ---------------------------------------------------------------------
   1. Bibliothek (DEKO_KATALOG): jeder Gegenstand traegt Name, Kategorie,
      Masse, Anker, Material, Schattenregeln und Platzierungsregeln.
      Neue 3D-Modelle: dekoModellRegistrieren(art, bauer, daten) oder ein
      Eintrag in dekoModell (30_modelle.js).
   2. Ensembles (DEKO_ENSEMBLEN): seltene, bewusst surreale Kombinationen
      fuer die Fiebertraum-Atmosphaere.
   3. Regeln: Raumstufe (leer / minimal / normal / reich), Raumtyp,
      Budget, Abstand, Tuerabstand, Erreichbarkeit, Ueberlappungsschutz.
   ===================================================================== */

/* =====================================================================
   Zentrale, erweiterbare 3D-Dekorationsbibliothek
   ---------------------------------------------------------------------
   Jeder Gegenstand wird ueber dekoDefiniere(art, definition) angemeldet.
   Einheitliche Angaben je Gegenstand:
     name        Anzeigename
     kategorie   spur | spielzeug | behaelter | moebel | folter | tragwerk | wand | licht
     masse       { b, h, t } in Kacheln (1 Kachel = 1,5 m), groesste Ausdehnung
     anker       boden (Ursprung Zellmitte, y=0) | wand (Ursprung an der Wandflaeche, +z in den Raum)
     material    Liste der Materialschluessel aus DEKO_MAT
     schatten    { wirft, empfaengt }
     modell      { art: "geometrie" | "extern", lods }
     platzierung { themen, kosten, seltenheit, blockiert, ausrichtung, raster, seite, mindestRaum }
   Die alten flachen Felder (ort, groesse, themen, blockiert ...) werden fuer
   die Platzierungsregeln und die API daraus abgeleitet.
   ===================================================================== */

/* =====================================================================
   Zentrale, erweiterbare 3D-Dekorationsbibliothek
   ---------------------------------------------------------------------
   Jeder Gegenstand wird ueber dekoDefiniere(art, definition) angemeldet.
   Einheitliche Angaben je Gegenstand:
     name        Anzeigename
     kategorie   spur | spielzeug | behaelter | moebel | folter | tragwerk | wand | licht
     masse       { b, h, t } in Kacheln (1 Kachel = 1,5 m), groesste Ausdehnung
     anker       boden (Ursprung Zellmitte, y=0) | wand (Ursprung an der Wandflaeche, +z in den Raum)
     material    Liste der Materialschluessel aus DEKO_MAT
     schatten    { wirft, empfaengt }
     modell      { art: "geometrie" | "extern", lods }
     platzierung { themen, kosten, seltenheit, blockiert, ausrichtung, raster, seite, mindestRaum }
   Die alten flachen Felder (ort, groesse, themen, blockiert ...) werden fuer
   die Platzierungsregeln und die API daraus abgeleitet.
   ===================================================================== */

var DEKO_KATALOG = {};
var DEKO_MODELL_BAUER = {};   // zusaetzliche/Externe Modellbauer: art -> function () -> BufferGeometry

/* Einheitliche Materialdefinitionen (Farbe fuer Vertexfarben, Rauheit/Metall fuer Dokumentation) */
var DEKO_MAT = {
  holz:    { farbe: 0x4a3320, rauheit: 0.84, metall: 0.00 },
  holzD:   { farbe: 0x2f2318, rauheit: 0.88, metall: 0.00 },
  eisen:   { farbe: 0x3b3f45, rauheit: 0.55, metall: 0.55 },
  rost:    { farbe: 0x6e4028, rauheit: 0.92, metall: 0.22 },
  stein:   { farbe: 0x8d9096, rauheit: 0.95, metall: 0.00 },
  steinD:  { farbe: 0x5c5f66, rauheit: 0.95, metall: 0.00 },
  knochen: { farbe: 0xd6cdb6, rauheit: 0.72, metall: 0.00 },
  stoff:   { farbe: 0x7a3347, rauheit: 0.96, metall: 0.00 },
  haut:    { farbe: 0xb9a58f, rauheit: 0.80, metall: 0.00 },
  wachs:   { farbe: 0xd9c9a0, rauheit: 0.62, metall: 0.00 },
  glas:    { farbe: 0xa9bfd0, rauheit: 0.12, metall: 0.10 },
  blut:    { farbe: 0x3e0807, rauheit: 0.35, metall: 0.00 },
  wasser:  { farbe: 0x141c22, rauheit: 0.06, metall: 0.05 },
  stroh:   { farbe: 0x8d7842, rauheit: 0.95, metall: 0.00 },
  glut:    { farbe: 0xffd070, rauheit: 0.50, metall: 0.00 }
};

/* Einheitliche Seltenheitsstufen (Zahlenwert = Gewichtsfaktor; niedriger = seltener) */
var DEKO_SELTENHEIT = { haeufig: 1, normal: 0.9, selten: 0.7, sehrSelten: 0.45, einzigartig: 0.25 };
/* Ist die Bild-/Modell-Datei im Manifest (src/23_deko_dateien.js, aus seite/deko/) vorhanden? */
function dekoBildDa(datei) { return typeof DEKO_DATEIEN !== "undefined" && DEKO_DATEIEN.indexOf(datei) >= 0; }
function dekoDateiFehlt(e) {
  if (!e) return true;
  if (e.bild && !dekoBildDa(e.bild.datei)) return true;
  if (e.modell && e.modell.art === "glb" && !dekoBildDa(e.modell.quelle)) return true;
  return false;
}
/* Kompatibilitaet: ist die Grafiksdatei der Art vorhanden? (API: dekoBildGeladen) */
function dekoBild(stil, art) { var e = DEKO_KATALOG[art]; return !!e && !dekoDateiFehlt(e); }

function dekoDefiniere(art, daten) {
  var d = daten || {};
  var pl = d.platzierung || {};
  var alt = d.groesse ? [d.groesse[0], d.groesse[1]] : null;
  var masse = d.masse
    ? { b: d.masse.b, h: d.masse.h, t: d.masse.t }
    : { b: alt ? alt[0] : 0.6, h: 0.6, t: alt ? alt[1] : 0.6 };
  var anker = d.anker || d.ort || "boden";
  var sch = d.schatten || {};
  var themen = pl.themen || d.themen || {};
  var kosten = pl.kosten !== undefined ? pl.kosten : (d.kosten !== undefined ? d.kosten : 1);
  var seltenheit = pl.seltenheit !== undefined ? pl.seltenheit : (d.seltenheit !== undefined ? d.seltenheit : 1);
  var seltenheitName = "";
  if (typeof seltenheit === "string") { seltenheitName = seltenheit; seltenheit = DEKO_SELTENHEIT[seltenheit] || 0.8; }
  var blockiert = pl.blockiert !== undefined ? !!pl.blockiert : !!d.blockiert;
  var ausrichtung = pl.ausrichtung || d.ausrichtung || ["h"];
  var raster = pl.raster || d.raster || 0;
  var seite = pl.seite || d.seite || null;
  var mindestRaum = pl.mindestRaum || d.mindestRaum || [0, 0];
  var kategorie = d.kategorie || (anker === "wand" ? "wand" : "boden");
  // Bildgrafik (PNG/WebP): Sprite, feste Flaeche, Boden-, Wandgrafik oder Textur auf einfacher Geometrie
  var bild = null;
  if (d.bild) {
    var b0 = d.bild;
    bild = {
      datei: b0.datei, typ: b0.typ || "billboard", form: b0.form || "",
      breite: b0.breite != null ? b0.breite : masse.b, hoehe: b0.hoehe != null ? b0.hoehe : masse.h,
      tiefe: b0.tiefe != null ? b0.tiefe : masse.t,
      drehung: b0.drehung || 0, hoeheY: b0.hoeheY != null ? b0.hoeheY : Math.round(masse.h * 0.55 * 100) / 100,
      transparent: !!b0.transparent, ausschnitt: b0.ausschnitt != null ? b0.ausschnitt : 0.35,
      doppelseitig: b0.doppelseitig !== false, leuchten: b0.leuchten || 0, kugel: !!b0.kugel,
      basisY: b0.basisY || 0, traeger: b0.traeger || "", licht: b0.licht || null
    };
  }
  var modell = d.modell || (bild ? { art: (bild.typ === "textur" ? "textur" : "bild"), lods: 1 } : { art: "geometrie", lods: 1 });
  var e = {
    art: art, name: d.name || art, kategorie: kategorie,
    masse: masse, anker: anker,
    material: (d.material || ["holz"]).slice(),
    schatten: { wirft: sch.wirft !== undefined ? !!sch.wirft : (anker === "boden" && kategorie !== "spur"), empfaengt: sch.empfaengt !== false },
    modell: modell, bild: bild, seltenheitName: seltenheitName,
    platzierung: {
      themen: themen, kosten: kosten, seltenheit: seltenheit, blockiert: blockiert,
      ausrichtung: ausrichtung.slice(), raster: raster, seite: seite ? seite.slice() : null, mindestRaum: mindestRaum.slice(),
      raumtypen: Object.keys(themen)
    },
    // Abgeleitete Felder fuer Platzierung und Pruefung
    ort: anker, groesse: [masse.b, masse.t], themen: themen, kosten: kosten, seltenheit: seltenheit,
    blockiert: blockiert, ausrichtung: ausrichtung.slice(), raster: raster, seite: seite ? seite.slice() : null, mindestRaum: mindestRaum.slice()
  };
  DEKO_KATALOG[art] = e;
  return e;
}
function dekoSchattenWirft(art) { var e = DEKO_KATALOG[art]; return !e || e.schatten.wirft; }
function dekoEmpfaengtSchatten(art) { var e = DEKO_KATALOG[art]; return !e || e.schatten.empfaengt; }
function dekoModellRegistrieren(art, bauer, daten) {
  if (typeof art !== "string" || !art || typeof bauer !== "function") return false;
  DEKO_MODELL_BAUER[art] = bauer;
  if (!DEKO_KATALOG[art]) dekoDefiniere(art, daten || {});
  if (DEKO_GEO_CACHE[art]) delete DEKO_GEO_CACHE[art];
  return true;
}
/* Vergleicht die angegebene Groesse mit der tatsaechlichen Geometrie (Huelle). */
function dekoMassePruefen() {
  var liste = [];
  for (var art in DEKO_KATALOG) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_KATALOG, art)) continue;
    var e = DEKO_KATALOG[art];
    if (e.bild || (e.modell && e.modell.art !== "geometrie")) continue;
    try {
      var g = dekoModell(art);
      if (!g.boundingBox) g.computeBoundingBox();
      var bb = g.boundingBox;
      var ist = { b: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, t: bb.max.z - bb.min.z };
      var abw = {
        b: Math.round((ist.b - e.masse.b) * 100) / 100,
        h: Math.round((ist.h - e.masse.h) * 100) / 100,
        t: Math.round((ist.t - e.masse.t) * 100) / 100
      };
      liste.push({ art: art, soll: e.masse, ist: { b: Math.round(ist.b * 100) / 100, h: Math.round(ist.h * 100) / 100, t: Math.round(ist.t * 100) / 100 }, abweichung: abw, ok: Math.abs(abw.b) <= 0.06 && Math.abs(abw.h) <= 0.06 && Math.abs(abw.t) <= 0.06 });
    } catch (err) {
      liste.push({ art: art, fehler: String(err && err.message || err), ok: false });
    }
  }
  return liste;
}
/* Kurzbeschreibung der Bibliothek fuer API und Doku */
function dekoBibliothekWerte() {
  var objekte = [];
  for (var art in DEKO_KATALOG) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_KATALOG, art)) continue;
    var e = DEKO_KATALOG[art];
    objekte.push({
      art: art, name: e.name, kategorie: e.kategorie, masse: e.masse, anker: e.anker, material: e.material,
      schatten: e.schatten, modell: e.modell, bild: e.bild || null, seltenheitName: e.seltenheitName || "",
      platzierung: e.platzierung, dateiVorhanden: !dekoDateiFehlt(e),
      gebaut: !dekoDateiFehlt(e) && e.modell.art !== "extern" 
    });
  }
  return { version: 2, kachelMeter: 1.5, seltenheit: kopie(DEKO_SELTENHEIT), materialien: kopie(DEKO_MAT), objekte: objekte, geplant: kopie(DEKO_GEPLANT), dateien: (typeof DEKO_DATEIEN !== "undefined" ? DEKO_DATEIEN.length : 0), bildTypen: ["billboard", "flaeche", "boden", "wand", "textur", "glb"] };
}

/* ---------- Gegenstandstypen (einheitliches Schema) ---------- */

/* Spuren und Abnutzung auf dem Boden (nicht blockierend, werfen keinen Schatten) */
dekoDefiniere("riss", {
  name: "Bodenriss", kategorie: "spur", masse: { b: 0.62, h: 0.01, t: 0.48 }, anker: "boden", material: ["fuge"],
  schatten: { wirft: false, empfaengt: true },
  platzierung: { kosten: 0.6, themen: { gewoelbe: 1.4, treppe: 1.4, start: 1.1, gruft: 1.0, zelle: 0.8, folter: 0.8, halle: 0.9, lager: 0.6, wachraum: 0.6 } }
});
dekoDefiniere("pfuetze", {
  name: "Pfuetze", kategorie: "spur", masse: { b: 0.71, h: 0.01, t: 0.6 }, anker: "boden", material: ["wasser"],
  schatten: { wirft: false, empfaengt: true },
  platzierung: { kosten: 0.7, themen: { gewoelbe: 1.8, lager: 1.0, zelle: 0.8, treppe: 0.8, halle: 0.5, gruft: 0.5 } }
});
dekoDefiniere("blut", {
  name: "Blutlache", kategorie: "spur", masse: { b: 0.71, h: 0.01, t: 0.58 }, anker: "boden", material: ["blut"],
  schatten: { wirft: false, empfaengt: true },
  platzierung: { kosten: 0.8, themen: { folter: 2.6, gruft: 0.8, zelle: 0.6, gewoelbe: 0.5 } }
});
dekoDefiniere("stroh", {
  name: "Stroh", kategorie: "spur", masse: { b: 0.9, h: 0.04, t: 0.79 }, anker: "boden", material: ["stroh"],
  schatten: { wirft: false, empfaengt: true },
  platzierung: { kosten: 0.8, themen: { zelle: 3.2, lager: 1.3, gewoelbe: 0.6 } }
});
dekoDefiniere("knochen", {
  name: "Knochenhaufen", kategorie: "spur", masse: { b: 0.47, h: 0.19, t: 0.42 }, anker: "boden", material: ["knochen"],
  platzierung: { kosten: 0.8, themen: { gruft: 2.4, folter: 1.4, zelle: 1.2, gewoelbe: 0.9, lager: 0.5 } }
});
dekoDefiniere("puppe", {
  name: "Puppe", kategorie: "spielzeug", masse: { b: 0.41, h: 0.58, t: 0.54 }, anker: "boden", material: ["haut", "stoff", "holzD"],
  platzierung: { kosten: 1.2, seltenheit: 0.85, themen: { zelle: 1.6, gewoelbe: 1.3, gruft: 0.9, lager: 0.6, halle: 0.4 } }
});
dekoDefiniere("teddy", {
  name: "Teddybaer", kategorie: "spielzeug", masse: { b: 0.33, h: 0.49, t: 0.5 }, anker: "boden", material: ["stoff", "holzD"],
  platzierung: { kosten: 1.2, seltenheit: 0.85, themen: { zelle: 1.4, gewoelbe: 1.3, lager: 0.8, gruft: 0.6 } }
});

/* Hindernisse, Behaelter, Moebel und Foltergeraete (blockierend) */
dekoDefiniere("fass", {
  name: "Fass", kategorie: "behaelter", masse: { b: 0.60, h: 0.64, t: 0.60 }, anker: "boden", material: ["holz", "eisen"],
  platzierung: { kosten: 1.6, blockiert: true, themen: { lager: 3.2, wachraum: 1.0, gewoelbe: 0.8, halle: 0.4 } }
});
dekoDefiniere("kiste", {
  name: "Kiste", kategorie: "behaelter", masse: { b: 0.68, h: 0.54, t: 0.54 }, anker: "boden", material: ["holz", "eisen"],
  platzierung: { kosten: 1.6, blockiert: true, ausrichtung: ["h", "v"], themen: { lager: 3.2, wachraum: 0.9, gruft: 0.7, gewoelbe: 0.5 } }
});
dekoDefiniere("tisch", {
  name: "Tisch", kategorie: "moebel", masse: { b: 0.96, h: 0.80, t: 0.68 }, anker: "boden", material: ["holz", "holzD", "rost"],
  platzierung: { kosten: 2.4, seltenheit: 0.95, blockiert: true, ausrichtung: ["h", "v"], themen: { wachraum: 3.2, folter: 1.3, lager: 0.8, halle: 0.7 } }
});
dekoDefiniere("stuhl", {
  name: "Stuhl", kategorie: "moebel", masse: { b: 0.44, h: 0.91, t: 0.44 }, anker: "boden", material: ["holz", "holzD"],
  platzierung: { kosten: 1.0, seltenheit: 0.9, blockiert: true, ausrichtung: ["h", "v"], themen: { wachraum: 2.2, folter: 1.0, halle: 0.8, lager: 0.4 } }
});
dekoDefiniere("sarg", {
  name: "Sarg", kategorie: "moebel", masse: { b: 0.66, h: 0.52, t: 1.0 }, anker: "boden", material: ["holzD", "eisen"],
  platzierung: { kosten: 3.0, seltenheit: 0.9, blockiert: true, ausrichtung: ["h", "v"], themen: { gruft: 4.4 } }
});
dekoDefiniere("streckbank", {
  name: "Streckbank", kategorie: "folter", masse: { b: 1.19, h: 0.89, t: 0.64 }, anker: "boden", material: ["holz", "holzD", "eisen", "stoff", "blut"],
  platzierung: { kosten: 3.0, seltenheit: 0.95, blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 4.6 } }
});
dekoDefiniere("kaefig", {
  name: "Kaefig", kategorie: "folter", masse: { b: 0.62, h: 1.05, t: 0.62 }, anker: "boden", material: ["eisen", "knochen"],
  platzierung: { kosten: 2.0, seltenheit: 0.9, blockiert: true, themen: { folter: 2.4, zelle: 2.0, lager: 0.6, gruft: 0.5 } }
});
dekoDefiniere("saeule", {
  name: "Steinsaeule", kategorie: "tragwerk", masse: { b: 0.46, h: 2.0, t: 0.46 }, anker: "boden", material: ["stein", "steinD"],
  platzierung: { kosten: 2.4, seltenheit: 0.9, blockiert: true, raster: 3, themen: { halle: 4.6, gruft: 0.6 } }
});
dekoDefiniere("eimer", {
  name: "Eimer", kategorie: "behaelter", masse: { b: 0.38, h: 0.31, t: 0.38 }, anker: "boden", material: ["eisen", "holzD"],
  platzierung: { kosten: 1.0, seltenheit: 0.9, blockiert: true, themen: { folter: 1.6, zelle: 1.4, lager: 0.9, wachraum: 0.5 } }
});

/* Wandstuecke: Ursprung an der Wandflaeche, +z zeigt in den Raum */
dekoDefiniere("kette", {
  name: "Kettenpaar", kategorie: "wand", masse: { b: 0.76, h: 0.91, t: 0.22 }, anker: "wand", material: ["eisen"],
  platzierung: { kosten: 1.2, seltenheit: 0.95, themen: { folter: 3.2, zelle: 2.6, gruft: 0.9, lager: 0.6, treppe: 0.6, gewoelbe: 0.6 } }
});
dekoDefiniere("gitter", {
  name: "Eisengitter", kategorie: "wand", masse: { b: 0.92, h: 1.44, t: 0.08 }, anker: "wand", material: ["eisen"],
  platzierung: { kosten: 1.4, seltenheit: 0.9, themen: { zelle: 3.4, folter: 0.8 } }
});
dekoDefiniere("spiegel", {
  name: "Spiegel", kategorie: "wand", masse: { b: 0.68, h: 1.2, t: 0.14 }, anker: "wand", material: ["holzD", "glas"],
  platzierung: { kosten: 1.8, seltenheit: 0.8, themen: { wachraum: 2.4, gruft: 1.2, halle: 1.0, gewoelbe: 0.9 } }
});
dekoDefiniere("werkzeug", {
  name: "Werkzeugbrett", kategorie: "wand", masse: { b: 0.86, h: 0.82, t: 0.08 }, anker: "wand", material: ["holzD", "rost", "eisen"],
  platzierung: { kosten: 1.2, seltenheit: 0.95, themen: { folter: 3.0, wachraum: 1.2, lager: 0.8 } }
});
dekoDefiniere("kerzenhalter", {
  name: "Kerzenhalter", kategorie: "licht", masse: { b: 0.30, h: 0.52, t: 0.28 }, anker: "wand", material: ["eisen", "wachs", "glut"],
  platzierung: { kosten: 0.8, themen: { gruft: 1.8, halle: 1.6, wachraum: 1.0, treppe: 0.8, gewoelbe: 0.8, start: 0.6 } }
});

/* ---------- Geplante Bibliothekserweiterung (noch nicht im Katalog, nicht in der Generierung) ----------
   bauart: "geometrie" = aus einfachen Grundkoerpern baubar,
           "modell"    = braucht ein hochwertiges externes 3D-Modell,
           "textur"    = Geometrie einfach, braucht aber hochwertige Texturen (z. B. Stoff, Gesicht),
           "beides"    = externes Modell und Texturen.
   Diese Eintraege sind nur vorgemerkt; die aktuelle Referenzversion erzeugt sie nicht. */
var DEKO_GEPLANT = [
  { id: "grossePuppe", name: "Lebensgrosse Porzellanpuppe", kategorie: "spielzeug", anker: "boden", masse: { b: 0.7, h: 1.1, t: 0.6 }, bauart: "beides", material: ["haut", "stoff", "glas"], hinweis: "Gliedmassen und Kleid aus Grundkoerpern moeglich; Gesicht und Porzellanglanz brauchen Modell und Texturen." },
  { id: "teddyGross", name: "Verwahrloster Teddy (gross)", kategorie: "spielzeug", anker: "boden", masse: { b: 0.8, h: 1.0, t: 0.8 }, bauart: "beides", material: ["stoff"], hinweis: "Fellstruktur, Nahte und Stopfmaterial nur mit Modell und Texturen glaubwuerdig." },
  { id: "jungfrau", name: "Eiserne Jungfrau", kategorie: "folter", anker: "boden", masse: { b: 0.9, h: 1.9, t: 0.8 }, bauart: "textur", material: ["eisen", "rost", "blut"], hinweis: "Korpus aus einfachen Koerpern; Innenleben, Angeln und Rost brauchen Texturen/Modell." },
  { id: "fleischerhaken", name: "Fleischerhaken mit Kette", kategorie: "decke", anker: "decke", masse: { b: 0.4, h: 1.2, t: 0.4 }, bauart: "geometrie", material: ["eisen", "rost", "blut"], hinweis: "Haken, Kette und Blutspur aus Zylindern und Ringen; braucht Deckenanker in der Verdeckungslogik." },
  { id: "folterrad", name: "Folterrad", kategorie: "folter", anker: "boden", masse: { b: 1.1, h: 1.6, t: 0.5 }, bauart: "geometrie", material: ["holz", "holzD", "eisen"], hinweis: "Rad, Speichen, Achse und Streben aus Grundkoerpern gut baubar." },
  { id: "daumenschraube", name: "Daumenschrauben (Tischgeraet)", kategorie: "folter", anker: "boden", masse: { b: 0.8, h: 0.9, t: 0.6 }, bauart: "geometrie", material: ["holz", "rost", "eisen"], hinweis: "Kleine Mechanik aus Zylindern und Gewinden; im Nahbild feine Details noetig." },
  { id: "skelettSitzend", name: "Skelett an der Wand", kategorie: "spur", anker: "wand", masse: { b: 0.6, h: 1.4, t: 0.35 }, bauart: "modell", material: ["knochen", "eisen"], hinweis: "Braucht ein echtes Skelettmodell; unsere Knochen sind zu grob." },
  { id: "kettenstuhl", name: "Stuhl mit Ketten", kategorie: "folter", anker: "boden", masse: { b: 0.6, h: 1.0, t: 0.6 }, bauart: "geometrie", material: ["holzD", "eisen"], hinweis: "Stuhl + Ketten aus dem Katalog kombinieren." },
  { id: "wiege", name: "Kinderwiege", kategorie: "moebel", anker: "boden", masse: { b: 0.6, h: 0.8, t: 1.1 }, bauart: "geometrie", material: ["holz", "stoff"], hinweis: "Holm, Wanne, Kufen baubar; Windel/Decke als Textur." },
  { id: "kinderwagen", name: "Alter Kinderwagen", kategorie: "moebel", anker: "boden", masse: { b: 0.7, h: 1.1, t: 1.2 }, bauart: "beides", material: ["stoff", "eisen", "holzD"], hinweis: "Verdeck, Raeder und Gestell brauchen ein Modell." },
  { id: "dia", name: "Diaprojektor / Laterna magica", kategorie: "licht", anker: "boden", masse: { b: 0.4, h: 0.5, t: 0.5 }, bauart: "geometrie", material: ["eisen", "glas", "glut"], hinweis: "Gehaeuse und Linse baubar; Lichtkegel optional mit Projektor-Textur." },
  { id: "portraet", name: "Verzerrtes Oelportraet", kategorie: "wand", anker: "wand", masse: { b: 0.8, h: 1.1, t: 0.08 }, bauart: "textur", material: ["holzD", "glas"], hinweis: "Rahmen Geometrie; Bild braucht gemalte Textur (Fiebertraum-Motiv)." },
  { id: "teppich", name: "Verfleckter Wandteppich", kategorie: "wand", anker: "wand", masse: { b: 1.2, h: 1.6, t: 0.06 }, bauart: "textur", material: ["stoff"], hinweis: "Flaeche Geometrie; Muster, Fransen und Flecken brauchen Textur." },
  { id: "spinnweben", name: "Spinnweben", kategorie: "decke", anker: "decke", masse: { b: 1.0, h: 1.0, t: 1.0 }, bauart: "textur", material: ["glas"], hinweis: "Alpha-Textur noetig; als billboard/Flaeche in Ecken." },
  { id: "grabstein", name: "Grabstein / Sarkophagdeckel", kategorie: "tragwerk", anker: "boden", masse: { b: 0.7, h: 1.0, t: 0.3 }, bauart: "geometrie", material: ["stein"], hinweis: "Steinplatte mit abgerundetem Kopf; Inschrift als Textur optional." },
  { id: "opferaltar", name: "Opferaltar", kategorie: "moebel", anker: "boden", masse: { b: 1.2, h: 0.95, t: 0.7 }, bauart: "geometrie", material: ["stein", "blut", "wachs"], hinweis: "Blockaltar mit Platte, Rinnsteinen und Kerzen baubar." },
  { id: "kandeleber", name: "Kandelaber", kategorie: "licht", anker: "boden", masse: { b: 0.5, h: 1.6, t: 0.5 }, bauart: "geometrie", material: ["eisen", "wachs", "glut"], hinweis: "Staender mit mehreren Kerzen aus Grundkoerpern; Lichtquelle optional." },
  { id: "regal", name: "Regal mit Glaesern", kategorie: "moebel", anker: "wand", masse: { b: 1.2, h: 1.8, t: 0.25 }, bauart: "geometrie", material: ["holz", "glas"], hinweis: "Bretter, Pfosten und Glaeser baubar; Glaeser mit Glas-Material." },
  { id: "seil", name: "Seil mit Schlinge", kategorie: "decke", anker: "decke", masse: { b: 0.3, h: 1.4, t: 0.3 }, bauart: "geometrie", material: ["stroh", "holzD"], hinweis: "Seil als Zylinderkette, Schlinge als Ring." },
];


/* ---------- Seltene Fiebertraum-Ensembles (nur nicht blockierende Teile) ---------- */
var DEKO_ENSEMBLEN = [
  {
    id: "puppenkreis", name: "Puppenkreis", raeume: ["halle", "gewoelbe", "gruft", "lager", "zelle"],
    boden: [["puppe", 0, 0], ["puppe", 1, 0], ["puppe", -1, 0], ["teddy", 0, 1], ["teddy", 0, -1]], wand: []
  },
  {
    id: "spiegelkammer", name: "Spiegelkammer", raeume: ["wachraum", "halle", "gruft", "gewoelbe"],
    boden: [["riss", 0, 0]], wand: [["spiegel", 0], ["spiegel", 1], ["kerzenhalter", 0], ["kerzenhalter", 1]]
  },
  {
    id: "kettenkammer", name: "Kettenkammer", raeume: ["folter", "zelle", "gruft", "gewoelbe"],
    boden: [["knochen", 0, 0], ["knochen", 1, 0], ["blut", 0, 1]], wand: [["kette", 0], ["kette", 1], ["kette", 2]]
  },
  {
    id: "puppenstube", name: "Puppenstube", raeume: ["zelle", "gewoelbe", "gruft", "wachraum"],
    boden: [["teddyBild", 0, 0], ["clownpuppeBild", 1, 0], ["matratzeBild", 0, 1], ["blutfuesse", 1, 1]],
    wand: [["spinnwebenEcke", 0], ["handabdruck", 1], ["wandKratzer", 2]]
  },
  {
    id: "folterkammerBild", name: "Folterkammer (Bilderraum)", raeume: ["folter", "zelle", "gruft"],
    boden: [["werkzeugkastenBild", 0, 0], ["blutLacheBild", 1, 0], ["blutfuesse", 0, 1]],
    wand: [["hakenBild", 0], ["kettenstrangBild", 1], ["blutschrift", 2]]
  },
  {
    id: "altarraum", name: "Altarraum", raeume: ["gruft", "halle", "folter"],
    boden: [["ritualkreis", 0, 0], ["kerzenkreis", 1, 0], ["schaedelhaufenBild", 0, 1]],
    wand: [["ritualzeichen", 0], ["spinnwebenEcke", 1]]
  },
  {
    id: "spiegelzimmer", name: "Spiegelzimmer", raeume: ["wachraum", "halle", "gruft", "gewoelbe"],
    boden: [["blutLacheBild", 0, 0], ["schaedelhaufenBild", 1, 0]],
    wand: [["spiegelBild", 0], ["spiegelBild", 1], ["hakenBild", 2]]
  },
  {
    id: "martergalerie", name: "Martergalerie", raeume: ["folter", "gruft", "halle"],
    boden: [["blut", 0, 0], ["blutfuesse", 1, 0]],
    wand: [["kreuzigung", 0], ["fackel", 1]]
  },
  {
    id: "kettenzelle", name: "Kettenzelle", raeume: ["zelle", "folter"],
    boden: [["knochen", 0, 0]],
    wand: [["kettenhalter", 0], ["wandring", 1]]
  }
];

/* ---------- Hilfen ---------- */
function dekoEintrag(art) { return DEKO_KATALOG[art] || null; }
function dekoGroesse(art) { var e = DEKO_KATALOG[art]; return e ? e.groesse : [0.6, 0.6]; }
function dekoGewicht(e, typ) {
  if (!e.themen || !(e.themen[typ] > 0)) return 0;
  if (dekoDateiFehlt(e)) return 0;
  return e.themen[typ] * (e.seltenheit == null ? 1 : e.seltenheit);
}
function dekoWaehle(rng, typ, filter) {
  var liste = [], summe = 0, art;
  for (art in DEKO_KATALOG) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_KATALOG, art)) continue;
    var e = DEKO_KATALOG[art];
    if (filter && !filter(e)) continue;
    var g = dekoGewicht(e, typ);
    if (g <= 0) continue;
    liste.push([art, g]); summe += g;
  }
  if (!liste.length) return null;
  var r = rng() * summe;
  for (var i = 0; i < liste.length; i++) { r -= liste[i][1]; if (r <= 0) return liste[i][0]; }
  return liste[liste.length - 1][0];
}
function dekoMischRechteck(a, b, rand) {
  return a.x0 < b.x1 + rand && a.x1 > b.x0 - rand && a.y0 < b.y1 + rand && a.y1 > b.y0 - rand;
}
function dekoBodenRechteck(x, y, bw, bh, ausr) {
  var cx = x + 0.5, cy = y + 0.5;
  var hx = (ausr === "v" ? bh : bw) / 2, hy = (ausr === "v" ? bw : bh) / 2;
  return { x0: cx - hx, x1: cx + hx, y0: cy - hy, y1: cy + hy };
}
function dekoWandRechteck(x, y, seite, bw, bh) {
  // schmale Projektion an der Wand (nur fuer Abstand und Pruefung)
  if (seite === "N") return { x0: x + 0.5 - bw / 2, x1: x + 0.5 + bw / 2, y0: y + 1 - 0.12, y1: y + 1 + 0.12 };
  if (seite === "S") return { x0: x + 0.5 - bw / 2, x1: x + 0.5 + bw / 2, y0: y - 0.12, y1: y + 0.12 };
  if (seite === "W") return { x0: x + 1 - 0.12, x1: x + 1 + 0.12, y0: y + 0.5 - bh / 2, y1: y + 0.5 + bh / 2 };
  return { x0: x - 0.12, x1: x + 0.12, y0: y + 0.5 - bh / 2, y1: y + 0.5 + bh / 2 };
}
function dekoKontext(w, rng, r, ri) {
  return {
    w: w, rng: rng, r: r, ri: ri,
    belegt: {}, wandBelegt: {}, wandFront: {}, rechtecke: [],
    punkte: 0, anzahlBlock: 0, anzahlWand: 0, anzahlBoden: 0,
    budget: 0, maxBlock: 0, maxWand: 0, maxBoden: 0
  };
}
function dekoBodenFrei(ctx, x, y) {
  var w = ctx.w, r = ctx.r;
  if (x < r.x || x >= r.x + r.w || y < r.y || y >= r.y + r.h) return false;
  if (!imFeld(w, x, y)) return false;
  var i = zellIndex(w, x, y);
  if (w.felder[i] !== 1 || w.blockiert[i]) return false;
  if (x === w.startZelle.x && y === w.startZelle.y) return false;
  if (x === w.treppeZelle.x && y === w.treppeZelle.y) return false;
  if (ctx.belegt[x + ":" + y]) return false;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var nx = x + dx, ny = y + dy;
    if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) return false;
  }
  return true;
}
function dekoBlockFrei(ctx, x, y) {
  if (!dekoBodenFrei(ctx, x, y)) return false;
  var w = ctx.w;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    var nx = x + dx, ny = y + dy;
    if (imFeld(w, nx, ny) && w.blockiert[zellIndex(w, nx, ny)]) return false;
  }
  return true;
}
function dekoBlockPlatzieren(ctx, x, y, art, ausr, herkunft) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.blockiert || e.ort !== "boden") return false;
  if (ctx.anzahlBlock >= ctx.maxBlock) return false;
  if (!dekoBlockFrei(ctx, x, y)) return false;
  var liste = e.ausrichtung || ["h"];
  if (liste.indexOf(ausr) < 0) ausr = liste[0];
  var rect = dekoBodenRechteck(x, y, e.groesse[0], e.groesse[1], ausr);
  var r = ctx.r;
  if (rect.x0 < r.x + 0.02 || rect.x1 > r.x + r.w - 0.02) return false;
  if (rect.y0 < r.y + 0.02 || rect.y1 > r.y + r.h - 0.02) return false;
  for (var i = 0; i < ctx.rechtecke.length; i++) if (dekoMischRechteck(rect, ctx.rechtecke[i], 0.12)) return false;
  var w = ctx.w, zi = zellIndex(w, x, y);
  w.blockiert[zi] = 1;
  if (!alleErreichbar(w)) { w.blockiert[zi] = 0; return false; }
  var d = { art: art, x: x, y: y, wand: false, raum: ctx.ri, thema: ctx.r.thema, herkunft: herkunft || "thema" };
  if (ausr === "v") d.ausr = "v";
  w.dekos.push(d);
  ctx.rechtecke.push(rect);
  ctx.belegt[x + ":" + y] = 1;
  ctx.anzahlBlock++;
  ctx.punkte += e.kosten || 1;
  return true;
}
function dekoBodenPlatzieren(ctx, x, y, art, herkunft) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "boden" || e.blockiert) return false;
  if (ctx.anzahlBoden >= ctx.maxBoden) return false;
  if (!dekoBodenFrei(ctx, x, y)) return false;
  var d = { art: art, x: x, y: y, wand: false, raum: ctx.ri, thema: ctx.r.thema, herkunft: herkunft || "thema" };
  ctx.w.dekos.push(d);
  ctx.belegt[x + ":" + y] = 1;
  ctx.anzahlBoden++;
  ctx.punkte += e.kosten || 1;
  return true;
}
function dekoWandKandidaten(w, r) {
  var liste = [];
  function istWand(x, y) { return imFeld(w, x, y) && w.felder[zellIndex(w, x, y)] === 0; }
  for (var x = r.x; x < r.x + r.w; x++) {
    if (istWand(x, r.y - 1)) liste.push({ x: x, y: r.y - 1, fx: x, fy: r.y, seite: "N" });
    if (istWand(x, r.y + r.h)) liste.push({ x: x, y: r.y + r.h, fx: x, fy: r.y + r.h - 1, seite: "S" });
  }
  for (var y = r.y; y < r.y + r.h; y++) {
    if (istWand(r.x - 1, y)) liste.push({ x: r.x - 1, y: y, fx: r.x, fy: y, seite: "W" });
    if (istWand(r.x + r.w, y)) liste.push({ x: r.x + r.w, y: y, fx: r.x + r.w - 1, fy: y, seite: "O" });
  }
  return liste;
}
function dekoWandFrei(ctx, k, art) {
  var w = ctx.w, e = DEKO_KATALOG[art];
  if (ctx.wandBelegt[k.x + ":" + k.y] || ctx.wandFront[k.fx + ":" + k.fy]) return false;
  if (!imFeld(w, k.x, k.y) || w.felder[zellIndex(w, k.x, k.y)] !== 0) return false;
  if (!imFeld(w, k.fx, k.fy)) return false;
  var fi = zellIndex(w, k.fx, k.fy);
  if (w.felder[fi] !== 1 || w.blockiert[fi]) return false;
  if ((k.fx === w.startZelle.x && k.fy === w.startZelle.y) || (k.fx === w.treppeZelle.x && k.fy === w.treppeZelle.y)) return false;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var nx = k.fx + dx, ny = k.fy + dy;
    if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) return false;
    var wx = k.x + dx, wy = k.y + dy;
    if (imFeld(w, wx, wy) && w.felder[zellIndex(w, wx, wy)] === 2) return false;
  }
  // kein benachbartes Wandstueck in derselben Wandflucht
  var nx2 = (k.seite === "N" || k.seite === "S") ? 1 : 0, ny2 = nx2 ? 0 : 1;
  if (ctx.wandBelegt[(k.x + nx2) + ":" + (k.y + ny2)] || ctx.wandBelegt[(k.x - nx2) + ":" + (k.y - ny2)]) return false;
  return true;
}
function dekoWandPlatzieren(ctx, k, art, herkunft) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "wand") return false;
  if (ctx.anzahlWand >= ctx.maxWand) return false;
  if (e.seite && e.seite.indexOf(k.seite) < 0) return false;
  if (!dekoWandFrei(ctx, k, art)) return false;
  var d = { art: art, x: k.x, y: k.y, wand: true, seite: k.seite, fx: k.fx, fy: k.fy, raum: ctx.ri, thema: ctx.r.thema, herkunft: herkunft || "thema" };
  ctx.w.dekos.push(d);
  ctx.wandBelegt[k.x + ":" + k.y] = 1;
  ctx.wandFront[k.fx + ":" + k.fy] = 1;
  ctx.anzahlWand++;
  ctx.punkte += e.kosten || 1;
  return true;
}
function dekoZufallsBlock(ctx, art, versuche) {
  var r = ctx.r, rng = ctx.rng;
  for (var v = 0; v < (versuche || 16); v++) {
    var x = r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2));
    var y = r.y + 1 + Math.floor(rng() * Math.max(1, r.h - 2));
    var ausr = rng() < 0.5 ? "h" : "v";
    if (dekoBlockPlatzieren(ctx, x, y, art, ausr)) return true;
  }
  return false;
}
function dekoZufallsBoden(ctx, art, versuche) {
  var r = ctx.r, rng = ctx.rng;
  for (var v = 0; v < (versuche || 14); v++) {
    var x = r.x + Math.floor(rng() * r.w);
    var y = r.y + Math.floor(rng() * r.h);
    if (dekoBodenPlatzieren(ctx, x, y, art)) return true;
  }
  return false;
}
function dekoZufallsWand(ctx, art, versuche) {
  var rng = ctx.rng, kand = dekoWandKandidaten(ctx.w, ctx.r);
  for (var v = 0; v < (versuche || 10) && kand.length; v++) {
    var k = kand[Math.floor(rng() * kand.length)];
    if (dekoWandPlatzieren(ctx, k, art)) return true;
  }
  return false;
}
function dekoEnsembleSetzen(ctx, ens) {
  var rng = ctx.rng, r = ctx.r, w = ctx.w;
  if (r.w < 5 || r.h < 4) return false;
  for (var versuch = 0; versuch < 6; versuch++) {
    var merke = {
      dekoLen: w.dekos.length, belegt: Object.assign({}, ctx.belegt), wandBelegt: Object.assign({}, ctx.wandBelegt),
      wandFront: Object.assign({}, ctx.wandFront), punkte: ctx.punkte,
      anzahlWand: ctx.anzahlWand, anzahlBoden: ctx.anzahlBoden, maxWand: ctx.maxWand, maxBoden: ctx.maxBoden
    };
    var cx = r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2));
    var cy = r.y + 1 + Math.floor(rng() * Math.max(1, r.h - 2));
    ctx.maxBoden = Math.max(ctx.maxBoden, ctx.anzahlBoden + ens.boden.length);
    ctx.maxWand = Math.max(ctx.maxWand, ctx.anzahlWand + ens.wand.length);
    var ok = true;
    for (var i = 0; i < ens.boden.length && ok; i++) {
      var b = ens.boden[i];
      if (!dekoBodenPlatzieren(ctx, cx + b[1], cy + b[2], b[0], "ensemble")) ok = false;
    }
    if (ok && ens.wand.length) {
      var kand = dekoWandKandidaten(w, r);
      var schon = {};
      for (var j = 0; j < ens.wand.length && ok; j++) {
        var wunsch = ens.wand[j][0], gesetzt = false;
        for (var t = 0; t < 12 && !gesetzt; t++) {
          var k = kand[Math.floor(rng() * kand.length)];
          if (!k || schon[k.x + ":" + k.y]) continue;
          var alt = ctx.w.dekos.slice();
          if (dekoWandPlatzieren(ctx, k, wunsch, "ensemble")) {
            schon[k.x + ":" + k.y] = 1;
            ctx.w.dekos[ctx.w.dekos.length - 1].ensemble = ens.id;
            gesetzt = true;
          }
        }
        if (!gesetzt) {
          // Ersatzstueck: nur ein Bodenstueck verlangen, Wandteil darf fehlen
          if (j === ens.wand.length - 1 && ens.wand.length <= 2) break;
          ok = false;
        }
      }
    }
    if (ok) {
      for (var q = merke.dekoLen; q < w.dekos.length; q++) {
        w.dekos[q].ensemble = ens.id;
        w.dekos[q].herkunft = "ensemble";
      }
      return true;
    }
    while (w.dekos.length > merke.dekoLen) w.dekos.pop();
    ctx.belegt = merke.belegt; ctx.wandBelegt = merke.wandBelegt; ctx.wandFront = merke.wandFront;
    ctx.punkte = merke.punkte; ctx.anzahlWand = merke.anzahlWand; ctx.anzahlBoden = merke.anzahlBoden;
    ctx.maxWand = merke.maxWand; ctx.maxBoden = merke.maxBoden;
  }
  return false;
}
function dekoStufeWaehlen(rng, typ) {
  var x = rng();
  if (typ === "start" || typ === "treppe") return x < 0.35 ? "minimal" : "normal";
  if (x < 0.07) return "leer";
  if (x < 0.28) return "minimal";
  if (x < 0.76) return "normal";
  return "reich";
}

/* ---------- Hauptfunktion fuer einen Raum ---------- */
function weltDekoFuerRaum(w, rng, r) {
  var ri = w.raeume.indexOf(r);
  if (ri < 0) return;
  if (!r.thema) r.thema = r.typ;
  var stufe = dekoStufeWaehlen(rng, r.typ);
  r.dekoStufe = stufe;
  if (r.fiebertraum == null) r.fiebertraum = "";
  if (stufe === "leer") return;
  var ctx = dekoKontext(w, rng, r, ri);
  var flaeche = r.w * r.h;
  if (stufe === "minimal") {
    ctx.budget = 1.8; ctx.maxBlock = (r.typ === "start" || r.typ === "treppe") ? 0 : 1;
    ctx.maxWand = 1; ctx.maxBoden = 2;
  } else {
    ctx.budget = stufe === "reich" ? 7.6 + Math.min(5.5, flaeche / 10) : 3.9 + Math.min(4.0, flaeche / 13);
    if (r.typ === "zelle") ctx.budget = Math.min(ctx.budget, 3.6);
    if (r.typ === "start" || r.typ === "treppe") { ctx.budget = Math.min(ctx.budget, 2.6); ctx.maxBlock = 0; }
    else ctx.maxBlock = Math.max(1, Math.floor(flaeche * 0.15));
    if (r.typ === "halle") { ctx.maxBlock = Math.max(2, Math.floor(flaeche * 0.14)); ctx.budget += 1.0; }
    ctx.maxWand = Math.max(2, Math.min(5, Math.floor(flaeche / 10) + 1));
    ctx.maxBoden = Math.max(1, Math.min(5, Math.floor(flaeche / 9) + 1));
  }

  // 1. Halle: Saeulen in einem regelmaessigen Raster
  if (r.typ === "halle" && stufe !== "minimal") {
    for (var sy = r.y + 1; sy < r.y + r.h - 1; sy += 3) {
      for (var sx = r.x + 1; sx < r.x + r.w - 1; sx += 3) {
        if (rng() < 0.7 && ctx.anzahlBlock < ctx.maxBlock && ctx.punkte + 2.4 <= ctx.budget + 1.0) {
          dekoBlockPlatzieren(ctx, sx, sy, "saeule", "h");
        }
      }
    }
  }

  // 2. Selten: surreales Ensemble (Fiebertraum)
  var ensGesetzt = false;
  if (stufe !== "minimal" && r.typ !== "start" && r.typ !== "treppe" && flaeche >= 16 && rng() < (stufe === "reich" ? 0.22 : 0.11)) {
    var moegliche = DEKO_ENSEMBLEN.filter(function (e) { return e.raeume.indexOf(r.typ) >= 0; });
    if (moegliche.length) {
      var ens = moegliche[Math.floor(rng() * moegliche.length)];
      if (dekoEnsembleSetzen(ctx, ens)) {
        r.fiebertraum = ens.name;
        ensGesetzt = true;
        ctx.budget = Math.min(ctx.budget, ctx.punkte + 0.8);
      }
    }
  }

  // 3. Themenanker: passende Hindernisse / Foltergeraete
  if (!ensGesetzt && r.typ !== "start" && r.typ !== "treppe") {
    var ankerZahl = stufe === "reich" ? (rng() < 0.65 ? 2 : 1) : 1;
    for (var a = 0; a < ankerZahl; a++) {
      for (var v = 0; v < 3; v++) {
        var art = dekoWaehle(rng, r.typ, function (e) {
          if (e.ort !== "boden" || !e.blockiert || e.raster) return false;
          if ((e.kosten || 1) > ctx.budget - ctx.punkte) return false;
          if (Math.max(e.groesse[0], e.groesse[1]) > 1.0 && flaeche < 16) return false;
          return true;
        });
        if (!art) break;
        if (dekoZufallsBlock(ctx, art, 14)) break;
      }
    }
  }

  // 3b. Erhoehte Horror-Requisiten: untere drei Motive auf Holzgestellen, gelegentlich in Folter/Gruft/Halle
  if (stufe !== "minimal" && !ensGesetzt && (r.typ === "folter" || r.typ === "gruft" || r.typ === "halle") && flaeche >= 14 && rng() < 0.55) {
    var hochArt = dekoWaehle(rng, r.typ, function (e) {
      return e.ort === "boden" && e.blockiert && e.bild && e.bild.traeger === "gestell" && (e.kosten || 1) <= ctx.budget - ctx.punkte + 2.0;
    });
    var blockGrenze = Math.max(1, Math.floor(flaeche * 0.2));
    if (hochArt && ctx.anzahlBlock < Math.min(ctx.maxBlock + 1, blockGrenze)) dekoZufallsBlock(ctx, hochArt, 50);
  }

  // 4. Wanddekoration: Ketten, Gitter, Spiegel, Werkzeug, Kerzen
  var wandZahl = Math.min(ctx.maxWand, stufe === "minimal" ? 1 : Math.max(1, Math.floor((ctx.budget - ctx.punkte) / 1.6) + 1));
  for (var wv = 0; wv < wandZahl; wv++) {
    var wart = dekoWaehle(rng, r.typ, function (e) { return e.ort === "wand" && (e.kosten || 1) <= ctx.budget - ctx.punkte + 0.6; });
    if (!wart) break;
    if (!dekoZufallsWand(ctx, wart, 10)) {
      var fallback = dekoWaehle(rng, r.typ, function (e) { return e.ort === "wand"; });
      if (!fallback || !dekoZufallsWand(ctx, fallback, 8)) break;
    }
  }

  // 5. Bodenstuecke (Spuren, Puppen, Teddys, Knochen) auffuellen
  var bodenZaehler = 0;
  while (ctx.anzahlBoden < ctx.maxBoden && ctx.punkte < ctx.budget + 1.2 && bodenZaehler < 6) {
    bodenZaehler++;
    var bart = dekoWaehle(rng, r.typ, function (e) { return e.ort === "boden" && !e.blockiert && (e.kosten || 1) <= ctx.budget - ctx.punkte + 0.9; });
    if (!bart) break;
    if (!dekoZufallsBoden(ctx, bart, 10)) {
      if (bodenZaehler >= 3) break;
    }
  }
}

/* ---------- Gaenge: sparsame Wegzeichen ---------- */
function weltGangDeko(w, rng) {
  var b = w.breite, h = w.hoehe, besetzt = {};
  function sperre(x, y) {
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) besetzt[(x + dx) + ":" + (y + dy)] = 1;
  }
  for (var i = 0; i < w.dekos.length; i++) if (w.dekos[i].wand) sperre(w.dekos[i].x, w.dekos[i].y);
  function gangZelle(x, y) {
    if (!imFeld(w, x, y)) return false;
    var idx = zellIndex(w, x, y);
    return w.felder[idx] === 1 && !w.blockiert[idx] && raumIndexAt(w, x, y) < 0;
  }
  var zellen = [];
  for (var y = 1; y < h - 1; y++) for (var x = 1; x < b - 1; x++) if (gangZelle(x, y)) zellen.push({ x: x, y: y });
  var seiten = [["N", 0, -1], ["S", 0, 1], ["W", -1, 0], ["O", 1, 0]];
  var anzahlWand = Math.min(10, Math.max(2, Math.floor(zellen.length / 16)));
  var gesetzt = 0;
  for (var versuch = 0; versuch < zellen.length * 2 && gesetzt < anzahlWand; versuch++) {
    var z = zellen[Math.floor(rng() * zellen.length)];
    if (!z || besetzt[z.x + ":" + z.y]) continue;
    var s = seiten[Math.floor(rng() * 4)];
    var wx = z.x + s[1], wy = z.y + s[2];
    if (!imFeld(w, wx, wy) || w.felder[zellIndex(w, wx, wy)] !== 0) continue;
    var k = { x: wx, y: wy, fx: z.x, fy: z.y, seite: s[0] };
    var art = rng() < 0.5 ? "kette" : (rng() < 0.65 ? "kerzenhalter" : "spiegel");
    // nicht direkt vor Tueren
    var beiTuer = false;
    for (var dy = -1; dy <= 1 && !beiTuer; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (imFeld(w, z.x + dx, z.y + dy) && w.felder[zellIndex(w, z.x + dx, z.y + dy)] === 2) { beiTuer = true; break; }
    }
    if (beiTuer) continue;
    var ctx = {
      w: w, rng: rng, r: { x: z.x, y: z.y, w: 1, h: 1, thema: "gang" }, ri: -1,
      belegt: {}, wandBelegt: besetzt, wandFront: besetzt, rechtecke: [],
      punkte: 0, anzahlBlock: 0, anzahlWand: 0, anzahlBoden: 0, budget: 9, maxBlock: 0, maxWand: 99, maxBoden: 0
    };
    var d = { art: art, x: k.x, y: k.y, wand: true, seite: k.seite, fx: k.fx, fy: k.fy, raum: -1, thema: "gang", herkunft: "gang" };
    w.dekos.push(d);
    besetzt[wx + ":" + wy] = 1; besetzt[z.x + ":" + z.y] = 1;
    gesetzt++;
  }
  // wenige Spuren auf dem Gangboden
  var anzahlBoden = Math.min(8, Math.floor(zellen.length / 22));
  for (var q = 0; q < anzahlBoden; q++) {
    var bz = zellen[Math.floor(rng() * zellen.length)];
    if (!bz) continue;
    var key = bz.x + ":" + bz.y;
    if (besetzt[key]) continue;
    var belegt = false;
    for (var di = 0; di < w.dekos.length; di++) {
      var dd = w.dekos[di];
      if (!dd.wand && dd.x === bz.x && dd.y === bz.y) { belegt = true; break; }
    }
    if (belegt) continue;
    var beiT = false;
    for (var dy2 = -1; dy2 <= 1 && !beiT; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) {
      if (imFeld(w, bz.x + dx2, bz.y + dy2) && w.felder[zellIndex(w, bz.x + dx2, bz.y + dy2)] === 2) { beiT = true; break; }
    }
    if (beiT) continue;
    var bArt = rng() < 0.6 ? "riss" : "pfuetze";
    w.dekos.push({ art: bArt, x: bz.x, y: bz.y, wand: false, raum: -1, thema: "gang", herkunft: "gang" });
    besetzt[key] = 1;
  }
}

/* ---------- Pruefung der Einrichtung ---------- */
function dekoPruefen(w, fehler) {
  var wandFront = {}, wandPos = {}, bodenZellen = {}, blockZellen = {};
  var ensembleIds = {};
  for (var ei = 0; ei < DEKO_ENSEMBLEN.length; ei++) ensembleIds[DEKO_ENSEMBLEN[ei].id] = 1;
  var proRaum = [], blockProRaum = [];
  for (var ri = 0; ri < w.raeume.length; ri++) { proRaum.push(0); blockProRaum.push(0); }
  for (var i = 0; i < w.dekos.length; i++) {
    var d = w.dekos[i];
    var e = DEKO_KATALOG[d.art];
    if (!e) { fehler.push("unbekannte Deko-Art: " + d.art); continue; }
    if (d.raum == null || d.raum < -1 || d.raum >= w.raeume.length) { fehler.push("Deko ohne gueltigen Raum"); continue; }
    if (d.raum >= 0) proRaum[d.raum]++;
    if (d.ensemble && !ensembleIds[d.ensemble]) fehler.push("unbekanntes Ensemble: " + d.ensemble);
    if (d.ensemble && d.raum < 0) fehler.push("Ensemble im Gang");
    if (d.wand) {
      if (e.ort !== "wand") { fehler.push("Wanddeko falscher Ort: " + d.art); continue; }
      if (!imFeld(w, d.x, d.y) || w.felder[zellIndex(w, d.x, d.y)] !== 0) { fehler.push("Wanddeko nicht in Wand: " + d.art); continue; }
      if (!imFeld(w, d.fx, d.fy) || w.felder[zellIndex(w, d.fx, d.fy)] === 0) { fehler.push("Wanddeko ohne Boden davor: " + d.art); continue; }
      if (e.seite && e.seite.indexOf(d.seite) < 0) fehler.push("Wanddeko falsche Seite: " + d.art);
      if (wandFront[d.fx + ":" + d.fy]) fehler.push("zwei Wanddekos vor derselben Zelle");
      wandFront[d.fx + ":" + d.fy] = d;
      if (wandPos[d.x + ":" + d.y]) fehler.push("zwei Wanddekos in derselben Wandzelle");
      wandPos[d.x + ":" + d.y] = d;
      if (w.blockiert[zellIndex(w, d.fx, d.fy)]) fehler.push("Wanddeko hinter Hindernis: " + d.art);
      if (d.raum >= 0) {
        if (!istImRaum(w.raeume[d.raum], d.fx, d.fy)) fehler.push("Wanddeko zeigt nicht in ihren Raum: " + d.art);
        if (d.herkunft === "thema" && d.art !== "kette" && !(e.themen && e.themen[w.raeume[d.raum].typ] > 0)) fehler.push("Wanddeko passt nicht zum Raumthema: " + d.art);
      } else if (raumIndexAt(w, d.fx, d.fy) >= 0) fehler.push("Gang-Wanddeko zeigt in einen Raum: " + d.art);
    } else {
      if (!imFeld(w, d.x, d.y)) { fehler.push("Deko ausserhalb der Karte"); continue; }
      var di = zellIndex(w, d.x, d.y), feld = w.felder[di];
      if (feld === 0) { fehler.push("Bodendeko in Wand: " + d.art); continue; }
      if (feld === 2) { fehler.push("Bodendeko auf Tuer: " + d.art); continue; }
      if ((d.x === w.startZelle.x && d.y === w.startZelle.y) || (d.x === w.treppeZelle.x && d.y === w.treppeZelle.y)) fehler.push("Deko auf Start oder Treppe: " + d.art);
      var dkey = d.x + ":" + d.y;
      if (e.blockiert) {
        if (!w.blockiert[di]) fehler.push("blockierende Deko blockiert nicht: " + d.art);
        if (blockZellen[dkey]) fehler.push("zwei Hindernisse in einer Zelle");
        blockZellen[dkey] = 1;
        if (d.ausr && (e.ausrichtung || ["h"]).indexOf(d.ausr) < 0) fehler.push("unzulaessige Ausrichtung: " + d.art);
        if (d.raum < 0) fehler.push("Hindernis im Gang: " + d.art);
        else {
          if (!istImRaum(w.raeume[d.raum], d.x, d.y)) fehler.push("Hindernis ausserhalb seines Raums: " + d.art);
          blockProRaum[d.raum]++;
        }
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var nx = d.x + dx, ny = d.y + dy;
          if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) fehler.push("Hindernis an einer Tuer: " + d.art);
        }
      } else {
        if (w.blockiert[di]) fehler.push("Bodendeko auf Hindernis: " + d.art);
        if (bodenZellen[dkey]) fehler.push("zwei Bodendekos in einer Zelle");
        bodenZellen[dkey] = 1;
        for (var dy2 = -1; dy2 <= 1; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) {
          var nx2 = d.x + dx2, ny2 = d.y + dy2;
          if (imFeld(w, nx2, ny2) && w.felder[zellIndex(w, nx2, ny2)] === 2) fehler.push("Bodendeko an einer Tuer: " + d.art);
        }
        if (d.raum >= 0) {
          if (!istImRaum(w.raeume[d.raum], d.x, d.y)) fehler.push("Bodendeko ausserhalb ihres Raums: " + d.art);
          if (d.herkunft === "thema" && !(e.themen && e.themen[w.raeume[d.raum].typ] > 0)) fehler.push("Deko passt nicht zum Raumthema: " + d.art);
        } else if (raumIndexAt(w, d.x, d.y) >= 0) fehler.push("Gang-Deko in einem Raum: " + d.art);
      }
    }
  }
  for (var q = 0; q < w.raeume.length; q++) {
    var r = w.raeume[q], stufe = r.dekoStufe;
    if (["leer", "minimal", "normal", "reich"].indexOf(stufe) < 0) { fehler.push("Raumstufe fehlt"); continue; }
    if (stufe === "leer" && proRaum[q] !== 0) fehler.push("leerer Raum hat Deko");
    if (stufe === "leer" && r.fiebertraum) fehler.push("leerer Raum hat ein Ensemble");
    if (blockProRaum[q] > Math.max(1, Math.floor(r.w * r.h * 0.2))) fehler.push("Raum ueberfuellt");
  }
}

/* ---- 23_deko_dateien.js ---- */
/* automatisch von bauen.py erzeugt: Dateien unter seite/deko/ */
var DEKO_DATEIEN = [
  "billboard/bluttisch.webp",
  "billboard/buecherregal.webp",
  "billboard/clownpuppe.webp",
  "billboard/fass_auge.webp",
  "billboard/folterstuhl.webp",
  "billboard/gargoyle_statue.webp",
  "billboard/haengekaefig.webp",
  "billboard/hexenkessel.webp",
  "billboard/holzgestell.webp",
  "billboard/kaefig.webp",
  "billboard/kaefig_klein.webp",
  "billboard/kaefigkorb.webp",
  "billboard/kandelaber.webp",
  "billboard/kapuzenfigur.webp",
  "billboard/kerzenleuchter.webp",
  "billboard/kette_haengend.webp",
  "billboard/kettenstuhl.webp",
  "billboard/kiste_fleisch.webp",
  "billboard/kriechende.webp",
  "billboard/kugelkette.webp",
  "billboard/leiche_haengend.webp",
  "billboard/opferaltar.webp",
  "billboard/pfahl.webp",
  "billboard/puppe_stehend.webp",
  "billboard/rollstuhl.webp",
  "billboard/sarg_offen.webp",
  "billboard/schaedelhaufen.webp",
  "billboard/schattenfigur.webp",
  "billboard/streckbank.webp",
  "billboard/teddy.webp",
  "billboard/untot_beterin.webp",
  "billboard/untot_gesicht.webp",
  "billboard/untot_gruen.webp",
  "billboard/untot_haare.webp",
  "billboard/untot_ketten.webp",
  "billboard/untot_schief.webp",
  "boden/blutfuesse.webp",
  "boden/blutlache.webp",
  "boden/kerzenkreis.webp",
  "boden/kratzer.webp",
  "boden/matratze.webp",
  "boden/ritualkreis.webp",
  "boden/werkzeugkasten.webp",
  "flaeche/kinderzeichnung.webp",
  "flaeche/tafel_gemaelde.webp",
  "flaeche/tafel_verbot.webp",
  "modelle/gargoyle.glb",
  "wand/blutschrift.webp",
  "wand/dornenthron.webp",
  "wand/fackel.webp",
  "wand/gittertuer.webp",
  "wand/haken.webp",
  "wand/handabdruck.webp",
  "wand/kettenhalter.webp",
  "wand/kettennische.webp",
  "wand/kettenstrang.webp",
  "wand/kratzer.webp",
  "wand/kreuzigung.webp",
  "wand/ritualzeichen.webp",
  "wand/spiegel.webp",
  "wand/spinnweben.webp",
  "wand/wandring.webp"
];

/* ---- 24_bilddeko.js ---- */
/* =====================================================================
   Hybrides Grafik- und Dekorationssystem (Bildgrafiken + GLB-Modelle)
   ---------------------------------------------------------------------
   Unterstuetzt sechs Objekttypen, alle ueber DEKO_KATALOG-Eintraege mit
   dem Feld "bild" bzw. modell.art = "glb":
     billboard  kameragerechte Bildflaeche (zylindrisch oder kugelfoermig)
     flaeche    fest ausgerichtete, stehende transparente Bildflaeche
     boden      flach auf dem Boden liegende Grafik (Decal)
     wand       Wandgrafik/Wanddekoration an der Wandflaeche
     textur     einfache 3D-Geometrie (Quader/Zylinder/Tafel) mit Bildtextur
     glb        vollstaendiges GLB-/glTF-Modell (GLTFLoader, drei.js 0.188)
   Alle Bildflaechen nutzen MeshStandardMaterial mit map und reagieren damit
   auf die Taschenlampe (SpotLight mit Schatten), das Eigenlicht und werden
   von Waenden ueber den Tiefentest verdeckt. Schatten: Alpha-Schnitt
   (customDepthMaterial) oder vereinfachter Schattenkoerper (schatten.koerper).
   Dateien liegen unter seite/deko/ und werden nach dist/deko/ kopiert; das
   Manifest DEKO_DATEIEN (src/23_deko_dateien.js) wird beim Bauen erzeugt.
   ===================================================================== */

var DEKO_BILD_BASIS = "deko/";
var DEKO_TEXTUREN = {};      // datei -> { tex, status: "laedt"|"fertig"|"fehler", fehler }
var DEKO_BILD_MAT = {};      // Material je Bild + Einstellungen
var DEKO_SCHATTEN_MAT = {};  // Alpha-Schnitt-Tiefenmaterial fuer Schattenwurf
var DEKO_GEO_BILD = {};      // Geometrie-Cache fuer Textur-Geometrien
var DEKO_GLB = {};           // quelle -> { status, szene, fehler, wartend }
var DEKO_GLTF_P = null;      // dynamischer Import des GLTFLoader-Moduls

function dekoTextur(datei) {
  var e = DEKO_TEXTUREN[datei];
  if (e) return e.tex;
  e = { tex: null, status: "laedt", fehler: "" };
  var tex = new THREE.TextureLoader().load(DEKO_BILD_BASIS + datei, function () { e.status = "fertig"; }, undefined, function () {
    e.status = "fehler"; e.fehler = "Bild nicht ladbar: " + datei;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  e.tex = tex; DEKO_TEXTUREN[datei] = e;
  return tex;
}

/* Material fuer Bildflaechen und Textur-Geometrien: beleuchtet, transparent per Alpha-Schnitt */
function dekoBildMaterial(datei, e) {
  var b = e.bild || {};
  var trans = !!b.transparent;
  var schnitt = trans ? 0.02 : (b.ausschnitt != null ? b.ausschnitt : 0.35);
  var doppelt = b.doppelseitig !== false;
  var leuchten = b.leuchten || 0;
  var schluessel = datei + "|" + schnitt + "|" + (trans ? 1 : 0) + "|" + (doppelt ? 1 : 0) + "|" + leuchten + "|" + (b.metall || 0);
  if (DEKO_BILD_MAT[schluessel]) return DEKO_BILD_MAT[schluessel];
  var tex = dekoTextur(datei);
  var mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: b.rauheit != null ? b.rauheit : 0.92, metalness: b.metall || 0,
    side: doppelt ? THREE.DoubleSide : THREE.FrontSide,
    transparent: trans, alphaTest: schnitt, depthWrite: !trans
  });
  if (leuchten > 0) { mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = tex; mat.emissiveIntensity = leuchten; }
  mat.name = "dekoBild:" + datei;
  DEKO_BILD_MAT[schluessel] = mat;
  return mat;
}

/* Tiefenmaterial mit Alpha-Schnitt: Bildflaechen werfen ihre eigene Umrissform als Schatten */
function dekoSchattenMaterial(datei, e) {
  var b = e.bild || {};
  if (b.transparent) return null;
  var schnitt = b.ausschnitt != null ? b.ausschnitt : 0.35;
  var schluessel = datei + "|" + schnitt;
  if (DEKO_SCHATTEN_MAT[schluessel]) return DEKO_SCHATTEN_MAT[schluessel];
  var m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: dekoTextur(datei), alphaTest: schnitt });
  DEKO_SCHATTEN_MAT[schluessel] = m;
  return m;
}

/* Vereinfachter Schattenkoerper (unsichtbar, nur Schattenwurf) aus der Bibliothek: schatten.koerper */
function dekoSchattenHuelle(d, e, gruppe) {
  var k = e.schatten && e.schatten.koerper;
  if (!k) return;
  var geo = eigenGeo(new THREE.BoxGeometry(k.b, k.h, k.t));
  geo.translate(0, k.h / 2, 0);
  var m = new THREE.Mesh(geo, MAT.schattenNur);
  var v = k.versatz || [0, 0, 0];
  m.position.set(d.x + 0.5 + v[0], v[1], d.y + 0.5 + v[2]);
  if (d.ausr === "v") m.rotation.y = Math.PI / 2;
  m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
  gruppe.add(m);
}

/* ---------- GLB-/glTF-Modelle ---------- */
function gltfLoaderHolen() {
  if (!DEKO_GLTF_P) {
    var url = new URL("gltf-loader.js", document.baseURI).href;
    DEKO_GLTF_P = import(url).then(function (m) { return m.GLTFLoader; });
  }
  return DEKO_GLTF_P;
}

function dekoGlbLaden(quelle, cb) {
  if (!dekoBildDa(quelle)) { cb(null, "Modelldatei fehlt: " + quelle); return; }
  var g = DEKO_GLB[quelle];
  if (g && g.status === "fertig") { cb(g.szene, ""); return; }
  if (g && g.status === "fehler") { cb(null, g.fehler); return; }
  if (!g) {
    g = DEKO_GLB[quelle] = { status: "laedt", szene: null, fehler: "", wartend: [] };
    gltfLoaderHolen().then(function (L) {
      var loader = new L();
      loader.load(DEKO_BILD_BASIS + quelle, function (gltf) {
        g.szene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        g.status = "fertig";
        var w = g.wartend; g.wartend = [];
        for (var i = 0; i < w.length; i++) w[i](g.szene, "");
      }, undefined, function (err) {
        g.status = "fehler";
        g.fehler = "GLB nicht ladbar: " + quelle + (err && err.message ? " (" + err.message + ")" : "");
        var w2 = g.wartend; g.wartend = [];
        for (var i = 0; i < w2.length; i++) w2[i](null, g.fehler);
      });
    }).catch(function (err) {
      g.status = "fehler";
      g.fehler = "GLTFLoader nicht verfuegbar: " + (err && err.message || err);
      var w3 = g.wartend; g.wartend = [];
      for (var i = 0; i < w3.length; i++) w3[i](null, g.fehler);
    });
  }
  g.wartend.push(cb);
}

function dekoGlbBauen(d, e, gruppe) {
  var art = d.art, quelle = e.modell.quelle;
  var halter = new THREE.Group();
  halter.position.set(d.x + 0.5, 0, d.y + 0.5);
  halter.rotation.y = (d.ausr === "v" ? Math.PI / 2 : 0) + (e.modell.drehung || 0) * Math.PI / 180;
  gruppe.add(halter);
  var eintrag = { art: art, typ: "glb", x: d.x, y: d.y, hybrid: !!d.hybrid, geladen: false, fehler: "" };
  if (R3.dekoGrafik) { R3.dekoGrafik.objekte.push(eintrag); R3.dekoGrafik.zahl.glb++; }
  dekoGlbLaden(quelle, function (szene, fehler) {
    if (!szene) { eintrag.fehler = fehler; return; }
    var modell = szene.clone(true);
    if (e.modell.normalisieren) {
      var bb = new THREE.Box3().setFromObject(modell);
      var hh = bb.max.y - bb.min.y;
      if (hh > 1e-4) modell.scale.multiplyScalar(e.masse.h / hh);
      var bb2 = new THREE.Box3().setFromObject(modell);
      modell.position.x -= (bb2.min.x + bb2.max.x) / 2;
      modell.position.z -= (bb2.min.z + bb2.max.z) / 2;
      modell.position.y -= bb2.min.y;
    }
    modell.traverse(function (o) {
      if (!o.isMesh && !o.isInstancedMesh) return;
      o.castShadow = dekoSchattenWirft(art);
      o.receiveShadow = dekoEmpfaengtSchatten(art);
      if (o.geometry) eigenGeo(o.geometry);
      var mat = o.material;
      if (mat && mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
    });
    halter.add(modell);
    eintrag.geladen = true;
  });
  dekoSchattenHuelle(d, e, gruppe);
}

/* ---------- Bau aller Bildtypen; wird aus dekoBauen (35_szene3d.js) gerufen ---------- */
function dekoGrafikBauen(d, e, gruppe) {
  if (!e) return false;
  var art = d.art, b = e.bild, typ = e.modell && e.modell.art === "glb" ? "glb" : (b ? b.typ : "");
  if (typ === "glb") { dekoGlbBauen(d, e, gruppe); return true; }
  if (!b) return false;
  if (!R3.dekoGrafik) R3.dekoGrafik = { zahl: { billboard: 0, flaeche: 0, boden: 0, wand: 0, textur: 0, glb: 0 }, objekte: [] };
  var mesh, geo, w = b.breite, h = b.hoehe, tiefe = b.tiefe;
  var mat = dekoBildMaterial(b.datei, e);
  if (typ === "textur") {
    // Einfache 3D-Geometrie mit Bildtextur
    var schluessel = art + "|" + b.form + "|" + w + "|" + h + "|" + tiefe;
    geo = DEKO_GEO_BILD[schluessel];
    if (!geo) {
      if (b.form === "zylinder") { geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, false); geo.scale(w, h, tiefe); geo.translate(0, h / 2, 0); }
      else if (b.form === "kugel") { geo = new THREE.SphereGeometry(0.5, 20, 14); geo.scale(w, h, tiefe); geo.translate(0, h / 2, 0); }
      else if (b.form === "tafel") { geo = new THREE.BoxGeometry(w, h, tiefe); geo.translate(0, h / 2, 0); }
      else { geo = new THREE.BoxGeometry(w, h, tiefe); geo.translate(0, h / 2, 0); }
      geo = eigenGeo(geo); DEKO_GEO_BILD[schluessel] = geo;
    }
    mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(d.x + 0.5, 0, d.y + 0.5);
    mesh.rotation.y = d.ausr === "v" ? Math.PI / 2 : 0;
  } else if (typ === "wand") {
    geo = eigenGeo(new THREE.PlaneGeometry(w, h));
    mesh = new THREE.Mesh(geo, mat);
    var px, pz, ry;
    if (d.seite === "N") { px = d.fx + 0.5; pz = d.fy; ry = 0; }
    else if (d.seite === "S") { px = d.fx + 0.5; pz = d.fy + 1; ry = Math.PI; }
    else if (d.seite === "W") { px = d.fx; pz = d.fy + 0.5; ry = Math.PI / 2; }
    else { px = d.fx + 1; pz = d.fy + 0.5; ry = -Math.PI / 2; }
    mesh.position.set(px, b.hoeheY, pz);
    mesh.rotation.y = ry;
    mesh.translateZ(0.025); // 2,5 cm vor der Wandflaeche
  } else if (typ === "boden") {
    geo = new THREE.PlaneGeometry(w, tiefe);
    geo.rotateX(-Math.PI / 2);
    mesh = new THREE.Mesh(eigenGeo(geo), mat);
    mesh.position.set(d.x + 0.5, 0.012, d.y + 0.5);
    mesh.rotation.y = (b.drehung || 0) * Math.PI / 180;
  } else if (typ === "flaeche") {
    geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    mesh = new THREE.Mesh(eigenGeo(geo), mat);
    mesh.position.set(d.x + 0.5, b.basisY || 0, d.y + 0.5);
    mesh.rotation.y = (d.ausr === "v" ? Math.PI / 2 : 0) + (b.drehung || 0) * Math.PI / 180;
  } else { // billboard
    geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    mesh = new THREE.Mesh(eigenGeo(geo), mat);
    mesh.position.set(d.x + 0.5, b.basisY || 0, d.y + 0.5);
    if (R3.billboards) R3.billboards.push({ mesh: mesh, art: art, kugel: !!b.kugel });
  }
  mesh.castShadow = dekoSchattenWirft(art);
  mesh.receiveShadow = dekoEmpfaengtSchatten(art);
  if (typ !== "textur" && b.transparent) mesh.castShadow = false; // weiche Transparenz wirft keinen harten Schnitt
  if (mesh.castShadow && typ !== "textur") {
    var sm = dekoSchattenMaterial(b.datei, e);
    if (sm) mesh.customDepthMaterial = sm;
  }
  gruppe.add(mesh);
  dekoSchattenHuelle(d, e, gruppe);
  var halter = dekoTraegerBauen(d, e, gruppe, mesh);
  dekoLichtMerken(d, e, mesh);
  var daten = { art: art, typ: typ, x: d.x, y: d.y, datei: b.datei, hybrid: !!d.hybrid, basisY: b.basisY || 0, geladen: false, fehler: "" };
  if (typ === "wand") {
    daten.seite = d.seite; daten.fx = d.fx; daten.fy = d.fy;
    // Bild und seine Wandhalterung (Kette) senken sich gemeinsam mit der Wand ab
    if (R3.dekoWandBild) R3.dekoWandBild.push({ mesh: mesh, halter: halter || null, wx: d.x, wy: d.y, art: art });
  }
  R3.dekoGrafik.objekte.push(daten);
  R3.dekoGrafik.zahl[typ]++;
  return true;
}

/* ---------- Holztraeger, Deckenketten und dynamische Lichtquellen der Bilddekoration ---------- */
var DEKO_BAU_MAT = null;
function dekoBauMaterial(art) {
  if (!DEKO_BAU_MAT) DEKO_BAU_MAT = {
    holz: new THREE.MeshStandardMaterial({ color: 0x3b2a1b, roughness: 0.9, metalness: 0.04 }),
    holzD: new THREE.MeshStandardMaterial({ color: 0x261b12, roughness: 0.92, metalness: 0.04 }),
    eisen: new THREE.MeshStandardMaterial({ color: 0x25272b, roughness: 0.62, metalness: 0.5 }),
    rost: new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 0.9, metalness: 0.25 }),
    stein: null
  };
  return DEKO_BAU_MAT[art];
}
function dekoTraegerKasten(gruppe, geo, mat, x, y0, z, sx, sy, sz) {
  var m = new THREE.Mesh(geo, mat);
  m.position.set(x, y0, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  m.updateMatrix(); m.matrixAutoUpdate = false;
  gruppe.add(m);
  return m;
}
function dekoTraegerBauen(d, e, gruppe, mesh) {
  var b = e.bild; if (!b || !b.traeger) return;
  var geo = DEKO_GEO_BILD["traegerQuader"];
  if (!geo) { geo = eigenGeo(new THREE.BoxGeometry(1, 1, 1)); geo.translate(0, 0.5, 0); DEKO_GEO_BILD["traegerQuader"] = geo; }
  var holz = dekoBauMaterial("holz"), holzD = dekoBauMaterial("holzD"), eisen = dekoBauMaterial("eisen");
  var halter = new THREE.Group();
  if (b.traeger === "gestell") {
    // Flache Holzbuehne: vier Pfosten reichen nur bis zur Planke unter dem Motiv.
    // Frueher liefen zwei Rueckwandpfosten und ein Querbalken bis zur Wandkrone (2,05) und
    // standen bei abgesenkten Waenden als schwebende Balken ueber der Wand.
    halter.position.set(mesh.position.x, 0, mesh.position.z);
    halter.rotation.y = mesh.rotation.y;
    var bw = b.breite + 0.10, bd = Math.max(0.40, Math.min(0.58, b.tiefe ? b.tiefe : 0.5));
    var oben = Math.max(0.15, b.basisY || 0);
    var ph = Math.max(0.1, oben - 0.07);
    dekoTraegerKasten(halter, geo, holz, 0, oben - 0.07, 0, bw, 0.07, bd);
    var px = bw / 2 - 0.08, pz = bd / 2 - 0.08;
    for (var ix = -1; ix <= 1; ix += 2) for (var iz = -1; iz <= 1; iz += 2) {
      dekoTraegerKasten(halter, geo, holzD, ix * px, 0, iz * pz, 0.09, ph, 0.09);
    }
    dekoTraegerKasten(halter, geo, holzD, 0, ph - 0.05, -pz, bw, 0.06, 0.06);
    dekoTraegerKasten(halter, geo, holz, -px, Math.min(ph - 0.08, Math.max(0.2, oben - 0.42)), bd / 2 - 0.06, 0.06, 0.06, pz * 2);
    dekoTraegerKasten(halter, geo, holz, px, Math.min(ph - 0.08, Math.max(0.2, oben - 0.42)), bd / 2 - 0.06, 0.06, 0.06, pz * 2);
    gruppe.add(halter);
    return halter;
  }
  if (b.traeger === "kette") {
    // Aufhaengung: Kette vom Motiv bis zur Decke (Wandoberkante)
    var top = (e.bild.typ === "wand" ? b.hoeheY + b.hoehe / 2 : (b.basisY || 0) + b.hoehe);
    var len = WAND_HOEHE - top;
    if (len < 0.03) return null;
    var mx = mesh.position.x, mz = mesh.position.z;
    if (e.bild.typ === "wand" && d.seite) {
      // an der Wandflaeche bleiben
      if (d.seite === "N") mz = d.fy; else if (d.seite === "S") mz = d.fy + 1;
      else if (d.seite === "W") mx = d.fx; else mx = d.fx + 1;
    }
    halter.position.set(mx, top, mz);
    dekoTraegerKasten(halter, geo, eisen, 0, 0, 0, 0.036, len, 0.036);
    gruppe.add(halter);
    return halter;
  }
  return null;
}
function dekoLichtMerken(d, e, mesh) {
  var b = e.bild;
  if (!b || !b.licht) return;
  if (!R3.dekoLichter) R3.dekoLichter = [];
  var l = b.licht;
  var lx = mesh.position.x, ly, lz = mesh.position.z;
  if (b.typ === "wand") {
    var nx = 0, nz = 0;
    if (d.seite === "N") nz = 1; else if (d.seite === "S") nz = -1;
    else if (d.seite === "W") nx = 1; else nx = -1;
    lx += nx * 0.26; lz += nz * 0.26;
    ly = l.y != null ? l.y : b.hoeheY + 0.12;
  } else {
    ly = (b.basisY || 0) + (l.y != null ? l.y : b.hoehe * 0.6);
  }
  R3.dekoLichter.push({
    art: d.art, x: Math.round(lx * 100) / 100, y: Math.round(ly * 100) / 100, z: Math.round(lz * 100) / 100,
    farbe: l.farbe || 0xffa552, leistung: l.leistung != null ? l.leistung : 7, radius: l.radius || 4.4,
    phase: (d.x * 1.71 + d.y * 2.37) % 6.283,
    wandZelle: b.typ === "wand" ? (d.x + ":" + d.y) : ""
  });
}

/* Billboards zur Kamera ausrichten (zylindrisch: nur Hochachse, kugel: volle Kamerapose) */
function dekoBildAusrichten() {
  if (!R3.billboards || !R3.billboards.length || !R3.kamera) return;
  var cam = R3.kamera.position;
  for (var i = 0; i < R3.billboards.length; i++) {
    var b = R3.billboards[i], m = b.mesh;
    if (b.kugel) m.quaternion.copy(R3.kamera.quaternion);
    else m.rotation.set(0, Math.atan2(cam.x - m.position.x, cam.z - m.position.z), 0);
  }
}

/* Zustand der Bild-/Modell-Dateien und der gebauten Grafikobjekte */
function dekoGrafikInfo() {
  var g = R3.dekoGrafik || { zahl: { billboard: 0, flaeche: 0, boden: 0, wand: 0, textur: 0, glb: 0 }, objekte: [] };
  var tex = { dateien: 0, fertig: 0, laedt: 0, fehler: [] }, glb = { dateien: 0, fertig: 0, laedt: 0, fehler: [] };
  var k;
  for (k in DEKO_TEXTUREN) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_TEXTUREN, k)) continue;
    tex.dateien++;
    var t = DEKO_TEXTUREN[k];
    if (t.status === "fertig") tex.fertig++; else if (t.status === "laedt") tex.laedt++; else tex.fehler.push(t.fehler || k);
  }
  for (k in DEKO_GLB) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_GLB, k)) continue;
    glb.dateien++;
    var q = DEKO_GLB[k];
    if (q.status === "fertig") glb.fertig++; else if (q.status === "laedt") glb.laedt++; else glb.fehler.push(q.fehler || k);
  }
  var fehler = tex.fehler.concat(glb.fehler);
  for (var i = 0; i < g.objekte.length; i++) if (g.objekte[i].fehler) fehler.push(g.objekte[i].fehler);
  var geladen = 0, objekte = [];
  for (var j = 0; j < g.objekte.length; j++) {
    var o = g.objekte[j];
    var fertig = false;
    if (o.typ === "glb") fertig = !!o.geladen;
    else { var te = DEKO_TEXTUREN[o.datei]; fertig = !!(te && te.status === "fertig"); }
    if (fertig) geladen++;
    objekte.push({ art: o.art, typ: o.typ, x: o.x, y: o.y, seite: o.seite || null, fx: o.fx, fy: o.fy, hybrid: !!o.hybrid, datei: o.datei || (DEKO_KATALOG[o.art] && DEKO_KATALOG[o.art].modell.quelle) || "", fertig: fertig, fehler: o.fehler || "" });
  }
  return {
    typen: kopie(g.zahl), objekte: objekte, objekteFertig: geladen,
    texturDateien: tex.dateien, texturFertig: tex.fertig, texturLaeuft: tex.laedt, texturFehler: tex.fehler,
    glbDateien: glb.dateien, glbFertig: glb.fertig, glbLaeuft: glb.laedt, glbFehler: glb.fehler,
    fehler: fehler, manifestDateien: (typeof DEKO_DATEIEN !== "undefined" ? DEKO_DATEIEN.length : 0),
    billboards: R3.billboards ? R3.billboards.length : 0,
    lichter: kopie(R3.dekoLichter || []), lichterAktiv: R3.dekoLichtAktiv || 0,
    wandBilder: R3.dekoWandBild ? R3.dekoWandBild.length : 0,
    wandBilderSichtbar: (function () { var n = 0; if (R3.dekoWandBild) for (var z = 0; z < R3.dekoWandBild.length; z++) if (R3.dekoWandBild[z].mesh.visible) n++; return n; })()
  };
}

/* =====================================================================
   Bild- und Modell-Deko der Bibliothek (Dateien unter seite/deko/)
   ===================================================================== */

/* --- Kameragerechte Billboards (transparente WebP, stehen auf dem Boden) --- */
dekoDefiniere("puppeStehend", {
  name: "Stehende Puppe (Bild)", kategorie: "spielzeug", masse: { b: 0.42, h: 1.02, t: 0.42 }, anker: "boden",
  material: ["haut", "stoff", "holzD"],
  bild: { datei: "billboard/puppe_stehend.webp", typ: "billboard", breite: 0.42, hoehe: 1.02, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.2, seltenheit: "selten", blockiert: true, themen: { zelle: 1.6, gewoelbe: 1.2, gruft: 0.8, wachraum: 0.6, halle: 0.4 } }
});
dekoDefiniere("schattenfigur", {
  name: "Schattenfigur (Bild)", kategorie: "spielzeug", masse: { b: 0.60, h: 1.36, t: 0.60 }, anker: "boden",
  material: ["glas", "stoff"],
  bild: { datei: "billboard/schattenfigur.webp", typ: "billboard", breite: 0.60, hoehe: 1.36, transparent: true, ausschnitt: 0.15 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.8, seltenheit: "sehrSelten", blockiert: false, themen: { gewoelbe: 1.4, gruft: 1.3, halle: 1.0, zelle: 0.8, treppe: 0.6 } }
});
dekoDefiniere("kapuzenfigur", {
  name: "Kapuzenfigur (Bild)", kategorie: "spielzeug", masse: { b: 0.50, h: 1.30, t: 0.50 }, anker: "boden",
  material: ["stoff", "haut"],
  bild: { datei: "billboard/kapuzenfigur.webp", typ: "billboard", breite: 0.50, hoehe: 1.30, ausschnitt: 0.4 },
  schatten: { wirft: true, koerper: { b: 0.34, h: 1.2, t: 0.34 } },
  platzierung: { kosten: 1.6, seltenheit: "selten", blockiert: true, themen: { folter: 1.5, gruft: 1.2, halle: 0.8, gewoelbe: 0.6, wachraum: 0.5 } }
});
dekoDefiniere("leicheHaengend", {
  name: "Haengende Leiche (Bild)", kategorie: "spielzeug", masse: { b: 0.40, h: 1.35, t: 0.24 }, anker: "boden",
  material: ["haut", "stoff", "stroh"],
  bild: { datei: "billboard/leiche_haengend.webp", typ: "billboard", breite: 0.40, hoehe: 1.35, transparent: true, ausschnitt: 0.2 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.0, seltenheit: "sehrSelten", blockiert: false, themen: { folter: 1.8, gruft: 1.2, wachraum: 0.9, zelle: 0.7 } }
});
dekoDefiniere("kettenstuhlBild", {
  name: "Stuhl mit Ketten (Bild)", kategorie: "folter", masse: { b: 0.74, h: 0.86, t: 0.74 }, anker: "boden",
  material: ["holz", "eisen", "blut"],
  bild: { datei: "billboard/kettenstuhl.webp", typ: "billboard", breite: 0.72, hoehe: 0.84, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.8, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 2.6, zelle: 1.2, gruft: 0.6, wachraum: 0.4 } }
});
dekoDefiniere("streckbankBild", {
  name: "Streckbank (Bild)", kategorie: "folter", masse: { b: 1.28, h: 0.86, t: 0.72 }, anker: "boden",
  material: ["holz", "eisen", "blut"],
  bild: { datei: "billboard/streckbank.webp", typ: "billboard", breite: 1.28, hoehe: 0.84, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.2, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 3.0, gruft: 0.5 } }
});
dekoDefiniere("kaefigBild", {
  name: "Haengekaefig (Bild)", kategorie: "folter", masse: { b: 0.56, h: 1.06, t: 0.56 }, anker: "boden",
  material: ["eisen", "knochen", "blut"],
  bild: { datei: "billboard/kaefig.webp", typ: "billboard", breite: 0.56, hoehe: 1.06, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.6, seltenheit: "selten", blockiert: true, themen: { folter: 2.0, zelle: 1.5, gruft: 0.6, halle: 0.4 } }
});
dekoDefiniere("kandelaberBild", {
  name: "Kandelaber (Bild)", kategorie: "licht", masse: { b: 0.52, h: 0.94, t: 0.52 }, anker: "boden",
  material: ["eisen", "wachs", "glut"],
  bild: { datei: "billboard/kandelaber.webp", typ: "billboard", breite: 0.52, hoehe: 0.94, ausschnitt: 0.4, leuchten: 0.35 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, themen: { gruft: 1.6, halle: 1.4, wachraum: 1.0, folter: 0.8, start: 0.4 } }
});
dekoDefiniere("bluttischBild", {
  name: "Blutiger Tisch (Bild)", kategorie: "moebel", masse: { b: 1.10, h: 0.79, t: 0.74 }, anker: "boden",
  material: ["holz", "blut", "eisen"],
  bild: { datei: "billboard/bluttisch.webp", typ: "billboard", breite: 1.10, hoehe: 0.79, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.0, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 2.2, wachraum: 0.8, lager: 0.6, gruft: 0.4 } }
});
dekoDefiniere("schaedelhaufenBild", {
  name: "Schaedelhaufen (Bild)", kategorie: "spur", masse: { b: 0.86, h: 0.68, t: 0.86 }, anker: "boden",
  material: ["knochen", "blut"],
  bild: { datei: "billboard/schaedelhaufen.webp", typ: "billboard", breite: 0.86, hoehe: 0.68, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 0.9, seltenheit: "normal", blockiert: false, themen: { gruft: 2.2, folter: 1.2, zelle: 0.8, gewoelbe: 0.8, halle: 0.4 } }
});
dekoDefiniere("teddyBild", {
  name: "Teddybaer (Bild)", kategorie: "spielzeug", masse: { b: 0.46, h: 0.56, t: 0.46 }, anker: "boden",
  material: ["stoff", "blut"],
  bild: { datei: "billboard/teddy.webp", typ: "billboard", breite: 0.46, hoehe: 0.56, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.0, seltenheit: "normal", blockiert: false, themen: { zelle: 1.8, gewoelbe: 1.0, lager: 0.8, gruft: 0.5, wachraum: 0.4 } }
});
dekoDefiniere("clownpuppeBild", {
  name: "Clownpuppe (Bild)", kategorie: "spielzeug", masse: { b: 0.72, h: 0.70, t: 0.72 }, anker: "boden",
  material: ["stoff", "haut", "blut"],
  bild: { datei: "billboard/clownpuppe.webp", typ: "billboard", breite: 0.72, hoehe: 0.70, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.2, seltenheit: "selten", blockiert: false, themen: { zelle: 1.6, gewoelbe: 1.0, halle: 0.6, gruft: 0.5, wachraum: 0.5 } }
});
dekoDefiniere("rollstuhlBild", {
  name: "Rollstuhl (Bild)", kategorie: "moebel", masse: { b: 0.66, h: 0.74, t: 0.66 }, anker: "boden",
  material: ["eisen", "stoff", "blut"],
  bild: { datei: "billboard/rollstuhl.webp", typ: "billboard", breite: 0.66, hoehe: 0.74, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { wachraum: 1.6, halle: 0.9, gewoelbe: 0.8, folter: 0.7, gruft: 0.4 } }
});
dekoDefiniere("opferaltarBild", {
  name: "Opferaltar (Bild)", kategorie: "moebel", masse: { b: 1.06, h: 0.82, t: 0.74 }, anker: "boden",
  material: ["stein", "knochen", "wachs", "blut"],
  bild: { datei: "billboard/opferaltar.webp", typ: "billboard", breite: 1.06, hoehe: 0.82, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.2, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { gruft: 2.2, folter: 1.0, halle: 0.8 } }
});
dekoDefiniere("buecherregalBild", {
  name: "Buecherregal (Bild)", kategorie: "moebel", masse: { b: 0.80, h: 0.90, t: 0.40 }, anker: "boden",
  material: ["holz", "holzD", "knochen"],
  bild: { datei: "billboard/buecherregal.webp", typ: "billboard", breite: 0.80, hoehe: 0.90, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.6, seltenheit: "selten", blockiert: true, themen: { wachraum: 1.5, halle: 0.9, gewoelbe: 0.8, lager: 0.5, gruft: 0.4 } }
});
dekoDefiniere("sargOffenBild", {
  name: "Offener Sarg (Bild)", kategorie: "moebel", masse: { b: 0.98, h: 0.86, t: 0.78 }, anker: "boden",
  material: ["holzD", "blut", "knochen"],
  bild: { datei: "billboard/sarg_offen.webp", typ: "billboard", breite: 0.98, hoehe: 0.86, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.0, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { gruft: 2.6, folter: 0.8, gewoelbe: 0.6 } }
});
dekoDefiniere("kesselBild", {
  name: "Blutkessel (Bild)", kategorie: "folter", masse: { b: 0.96, h: 0.84, t: 0.84 }, anker: "boden",
  material: ["eisen", "glut", "blut"],
  bild: { datei: "billboard/hexenkessel.webp", typ: "billboard", breite: 0.96, hoehe: 0.84, ausschnitt: 0.4, leuchten: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.8, seltenheit: "selten", blockiert: true, themen: { folter: 1.6, gruft: 1.1, halle: 0.7, gewoelbe: 0.5 } }
});
dekoDefiniere("gargoyleStatueBild", {
  name: "Wasserspeier-Statue (Bild)", kategorie: "tragwerk", masse: { b: 0.86, h: 0.66, t: 0.66 }, anker: "boden",
  material: ["stein"],
  bild: { datei: "billboard/gargoyle_statue.webp", typ: "billboard", breite: 0.86, hoehe: 0.66, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.8, seltenheit: "sehrSelten", blockiert: true, ausrichtung: ["h", "v"], themen: { gruft: 1.1, halle: 1.0, gewoelbe: 0.7, treppe: 0.5 } }
});

/* --- Fest ausgerichtete, stehende Bildflaechen --- */
dekoDefiniere("tafelGemaelde", {
  name: "Gemaeldetafel (Bildflaeche)", kategorie: "moebel", masse: { b: 0.72, h: 0.74, t: 0.16 }, anker: "boden",
  material: ["holz", "glas"],
  bild: { datei: "flaeche/tafel_gemaelde.webp", typ: "flaeche", breite: 0.72, hoehe: 0.74, tiefe: 0.16, drehung: 0, ausschnitt: 0.4 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.6, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { wachraum: 1.5, halle: 1.0, gewoelbe: 0.8, gruft: 0.6, zelle: 0.4 } }
});
dekoDefiniere("kinderzeichnung", {
  name: "Kinderzeichnung (Bildflaeche)", kategorie: "moebel", masse: { b: 0.78, h: 0.86, t: 0.20 }, anker: "boden",
  material: ["holz"],
  bild: { datei: "flaeche/kinderzeichnung.webp", typ: "flaeche", breite: 0.78, hoehe: 0.86, tiefe: 0.20, drehung: 0, ausschnitt: 0.4 },
  schatten: { wirft: true, koerper: { b: 0.62, h: 0.80, t: 0.08 } },
  platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { zelle: 1.6, lager: 0.8, gewoelbe: 0.7, wachraum: 0.6, gruft: 0.4 } }
});
dekoDefiniere("tafelVerbot", {
  name: "Verbotsschild (Bildflaeche)", kategorie: "moebel", masse: { b: 0.92, h: 0.70, t: 0.10 }, anker: "boden",
  material: ["holz"],
  bild: { datei: "flaeche/tafel_verbot.webp", typ: "flaeche", breite: 0.92, hoehe: 0.70, tiefe: 0.10, drehung: 0, ausschnitt: 0.3 },
  schatten: { wirft: true, koerper: { b: 0.84, h: 0.64, t: 0.08 } },
  platzierung: { kosten: 1.0, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { gewoelbe: 1.2, start: 0.7, treppe: 0.9, halle: 0.5, wachraum: 0.5, lager: 0.4 } }
});

/* --- Flach auf dem Boden liegende Grafiken --- */
dekoDefiniere("ritualkreis", {
  name: "Ritualkreis (Bodenbild)", kategorie: "spur", masse: { b: 1.5, h: 0.02, t: 1.5 }, anker: "boden",
  material: ["blut", "wachs"],
  bild: { datei: "boden/ritualkreis.webp", typ: "boden", breite: 1.5, tiefe: 1.5, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.0, seltenheit: "sehrSelten", blockiert: false, themen: { gruft: 1.6, folter: 1.4, halle: 0.8, gewoelbe: 0.6 } }
});
dekoDefiniere("blutfuesse", {
  name: "Blutige Fussspuren (Bodenbild)", kategorie: "spur", masse: { b: 0.86, h: 0.02, t: 0.86 }, anker: "boden",
  material: ["blut"],
  bild: { datei: "boden/blutfuesse.webp", typ: "boden", breite: 0.86, tiefe: 0.86, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.7, seltenheit: "normal", blockiert: false, themen: { folter: 1.6, gruft: 1.0, zelle: 0.8, gewoelbe: 0.8, treppe: 0.6, lager: 0.5 } }
});
dekoDefiniere("bodenKratzer", {
  name: "Kratzspuren (Bodenbild)", kategorie: "spur", masse: { b: 0.8, h: 0.02, t: 0.8 }, anker: "boden",
  material: ["fuge"],
  bild: { datei: "boden/kratzer.webp", typ: "boden", breite: 0.8, tiefe: 0.8, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.6, seltenheit: "normal", blockiert: false, themen: { zelle: 1.4, folter: 1.2, gewoelbe: 1.0, lager: 0.8, gruft: 0.5 } }
});
dekoDefiniere("kerzenkreis", {
  name: "Kerzenkreis (Bodenbild)", kategorie: "spur", masse: { b: 1.0, h: 0.02, t: 1.0 }, anker: "boden",
  material: ["wachs", "glut"],
  bild: { datei: "boden/kerzenkreis.webp", typ: "boden", breite: 1.0, tiefe: 1.0, transparent: true, ausschnitt: 0.05, leuchten: 0.35 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.9, seltenheit: "selten", blockiert: false, themen: { gruft: 1.6, folter: 1.2, halle: 0.8, gewoelbe: 0.6 } }
});
dekoDefiniere("blutLacheBild", {
  name: "Blutlache (Bodenbild)", kategorie: "spur", masse: { b: 0.9, h: 0.02, t: 0.9 }, anker: "boden",
  material: ["blut"],
  bild: { datei: "boden/blutlache.webp", typ: "boden", breite: 0.9, tiefe: 0.9, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.7, seltenheit: "normal", blockiert: false, themen: { folter: 1.8, gruft: 1.0, zelle: 0.9, gewoelbe: 0.7, lager: 0.5 } }
});
dekoDefiniere("werkzeugkastenBild", {
  name: "Werkzeugkasten (Bodenbild)", kategorie: "folter", masse: { b: 0.72, h: 0.02, t: 0.64 }, anker: "boden",
  material: ["eisen", "rost", "blut"],
  bild: { datei: "boden/werkzeugkasten.webp", typ: "boden", breite: 0.72, tiefe: 0.64, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.8, seltenheit: "normal", blockiert: false, themen: { folter: 1.8, wachraum: 0.9, lager: 0.7, zelle: 0.4 } }
});
dekoDefiniere("matratzeBild", {
  name: "Blutige Matratze (Bodenbild)", kategorie: "moebel", masse: { b: 1.24, h: 0.02, t: 0.72 }, anker: "boden",
  material: ["stoff", "blut"],
  bild: { datei: "boden/matratze.webp", typ: "boden", breite: 1.24, tiefe: 0.72, transparent: true, ausschnitt: 0.05, drehung: 0 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.9, seltenheit: "normal", blockiert: false, themen: { zelle: 2.0, folter: 0.9, gewoelbe: 0.6, lager: 0.6, gruft: 0.4 } }
});

/* --- Wandgrafiken und Wanddekorationen --- */
dekoDefiniere("handabdruck", {
  name: "Blutiger Handabdruck", kategorie: "wand", masse: { b: 0.40, h: 0.62, t: 0.03 }, anker: "wand",
  material: ["blut"],
  bild: { datei: "wand/handabdruck.webp", typ: "wand", breite: 0.40, hoehe: 0.62, hoeheY: 1.28, transparent: true, ausschnitt: 0.06 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.8, seltenheit: "normal", themen: { zelle: 1.6, folter: 1.8, gewoelbe: 1.0, gruft: 0.8, treppe: 0.6, lager: 0.4 } }
});
dekoDefiniere("blutschrift", {
  name: "Blutschrift", kategorie: "wand", masse: { b: 1.05, h: 0.52, t: 0.03 }, anker: "wand",
  material: ["blut"],
  bild: { datei: "wand/blutschrift.webp", typ: "wand", breite: 1.05, hoehe: 0.52, hoeheY: 1.25, transparent: true, ausschnitt: 0.08 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.9, seltenheit: "selten", themen: { zelle: 1.8, folter: 1.4, gewoelbe: 1.0, gruft: 0.8, wachraum: 0.5 } }
});
dekoDefiniere("spinnwebenEcke", {
  name: "Spinnweben", kategorie: "wand", masse: { b: 0.78, h: 0.78, t: 0.03 }, anker: "wand",
  material: ["glas"],
  bild: { datei: "wand/spinnweben.webp", typ: "wand", breite: 0.78, hoehe: 0.78, hoeheY: 1.62, transparent: true, ausschnitt: 0.04 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.6, seltenheit: "normal", themen: { gewoelbe: 1.6, gruft: 1.4, lager: 1.2, zelle: 0.9, treppe: 0.7, halle: 0.5 } }
});
dekoDefiniere("ritualzeichen", {
  name: "Ritualzeichen (Wand)", kategorie: "wand", masse: { b: 0.66, h: 0.66, t: 0.03 }, anker: "wand",
  material: ["blut", "knochen"],
  bild: { datei: "wand/ritualzeichen.webp", typ: "wand", breite: 0.66, hoehe: 0.66, hoeheY: 1.38, transparent: true, ausschnitt: 0.06 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.8, seltenheit: "selten", themen: { gruft: 1.5, folter: 0.9, halle: 0.7, gewoelbe: 0.6, wachraum: 0.4 } }
});
dekoDefiniere("wandKratzer", {
  name: "Kratzspuren (Wand)", kategorie: "wand", masse: { b: 0.70, h: 0.62, t: 0.03 }, anker: "wand",
  material: ["stein"],
  bild: { datei: "wand/kratzer.webp", typ: "wand", breite: 0.70, hoehe: 0.62, hoeheY: 1.24, transparent: true, ausschnitt: 0.06 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.6, seltenheit: "normal", themen: { zelle: 1.2, gewoelbe: 1.2, lager: 0.8, treppe: 0.5, folter: 0.6 } }
});
dekoDefiniere("spiegelBild", {
  name: "Spiegel (Wandbild)", kategorie: "wand", masse: { b: 0.58, h: 0.82, t: 0.05 }, anker: "wand",
  material: ["glas", "eisen"],
  bild: { datei: "wand/spiegel.webp", typ: "wand", breite: 0.58, hoehe: 0.82, hoeheY: 1.34, ausschnitt: 0.4 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.2, seltenheit: "selten", themen: { wachraum: 1.6, gruft: 1.2, halle: 1.0, gewoelbe: 0.9, zelle: 0.5 } }
});
dekoDefiniere("hakenBild", {
  name: "Fleischerhaken (Wandbild)", kategorie: "wand", masse: { b: 0.72, h: 0.78, t: 0.05 }, anker: "wand",
  material: ["eisen", "rost", "blut"],
  bild: { datei: "wand/haken.webp", typ: "wand", breite: 0.72, hoehe: 0.78, hoeheY: 1.52, ausschnitt: 0.4 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.0, seltenheit: "normal", themen: { folter: 2.2, zelle: 1.3, gruft: 0.6, lager: 0.5, gewoelbe: 0.4 } }
});
dekoDefiniere("kettenstrangBild", {
  name: "Kettenstrang (Wandbild)", kategorie: "wand", masse: { b: 0.18, h: 0.68, t: 0.03 }, anker: "wand",
  material: ["eisen", "rost"],
  bild: { datei: "wand/kettenstrang.webp", typ: "wand", breite: 0.18, hoehe: 0.68, hoeheY: 1.68, ausschnitt: 0.4 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.5, seltenheit: "normal", themen: { folter: 1.5, zelle: 1.3, gewoelbe: 0.9, treppe: 0.5, lager: 0.5 } }
});

/* --- Kisten und Faesser als Bild-Billboards (Ersatz fuer die Texturgeometrien) --- */
dekoDefiniere("kistenBemalt", {
  name: "Fleischkiste (Bild)", kategorie: "behaelter", masse: { b: 0.74, h: 0.58, t: 0.60 }, anker: "boden",
  material: ["holz", "blut"],
  bild: { datei: "billboard/kiste_fleisch.webp", typ: "billboard", breite: 0.74, hoehe: 0.58, ausschnitt: 0.4 },
  schatten: { wirft: true, koerper: { b: 0.66, h: 0.52, t: 0.52 } },
  platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { lager: 1.8, folter: 0.8, gewoelbe: 0.7, gruft: 0.5, zelle: 0.4 } }
});
dekoDefiniere("fassBemalt", {
  name: "Augenfaess (Bild)", kategorie: "behaelter", masse: { b: 0.58, h: 0.72, t: 0.58 }, anker: "boden",
  material: ["holz", "eisen", "blut"],
  bild: { datei: "billboard/fass_auge.webp", typ: "billboard", breite: 0.58, hoehe: 0.72, ausschnitt: 0.4 },
  schatten: { wirft: true, koerper: { b: 0.52, h: 0.66, t: 0.52 } },
  platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, themen: { lager: 1.5, folter: 0.8, gewoelbe: 0.7, halle: 0.4, gruft: 0.4 } }
});

/* =====================================================================
   Neue Motive aus den drei Vorlagen: stehende Untote, Gefaengnis-Requisiten
   (Ketten, Kaefige, Gittertuer, Wandhalter, Holzgestell, Stuhl, Fackel,
   Kerzenleuchter) sowie mittelalterliche Horror-Requisiten.
   ===================================================================== */
/* --- Sechs stehende Untote (Figuren; in Zellen hinter Gittern und als eigenstaendige Figur) --- */
var DEKO_UNTOTE = [
  ["untot_ketten", "Untote mit Handketten"], ["untot_gesicht", "Untote mit Haenden am Gesicht"],
  ["untot_gruen", "Untote im gruenen Kleid"], ["untot_haare", "Untote mit verhangenem Haar"],
  ["untot_beterin", "Betende Untote"], ["untot_schief", "Untote mit schiefem Kopf"]
];
for (var _u = 0; _u < DEKO_UNTOTE.length; _u++) {
  dekoDefiniere("untot" + (_u + 1), {
    name: DEKO_UNTOTE[_u][1] + " (Bild)", kategorie: "figur", masse: { b: 0.42, h: 1.42, t: 0.42 }, anker: "boden",
    material: ["haut", "stoff", "eisen"],
    bild: { datei: "billboard/" + DEKO_UNTOTE[_u][0] + ".webp", typ: "billboard", breite: 0.44, hoehe: 1.42, ausschnitt: 0.3 },
    schatten: { wirft: false },
    platzierung: { kosten: 1.4, seltenheit: "selten", blockiert: true, themen: {} }
  });
}

/* --- Requisiten aus der Dungeon-Vorlage (eigenstaendige Dekorationen) --- */
dekoDefiniere("fackel", {
  name: "Wandfackel (Licht)", kategorie: "licht", masse: { b: 0.30, h: 0.58, t: 0.30 }, anker: "wand",
  material: ["eisen", "glut"],
  bild: { datei: "wand/fackel.webp", typ: "wand", breite: 0.30, hoehe: 0.58, hoeheY: 1.42, leuchten: 0.55, ausschnitt: 0.25, licht: { farbe: 0xffa24a, leistung: 8, radius: 4.6, y: 1.56 } },
  schatten: { wirft: false },
  platzierung: { kosten: 1.0, seltenheit: "normal", themen: { gewoelbe: 1.2, halle: 1.2, zelle: 1.1, folter: 1.4, gruft: 1.3, start: 0.8, treppe: 0.8, lager: 0.9, wachraum: 1.0, gang: 0 } }
});
dekoDefiniere("wandring", {
  name: "Wandring", kategorie: "wand", masse: { b: 0.24, h: 0.44, t: 0.06 }, anker: "wand",
  material: ["eisen", "rost"],
  bild: { datei: "wand/wandring.webp", typ: "wand", breite: 0.24, hoehe: 0.44, hoeheY: 1.40, ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.6, seltenheit: "normal", themen: { zelle: 1.8, folter: 1.7, gruft: 1.1, gewoelbe: 1.0, lager: 0.8, wachraum: 0.8, halle: 0.7 } }
});
dekoDefiniere("kettenhalter", {
  name: "Kettenhalter", kategorie: "wand", masse: { b: 0.30, h: 0.52, t: 0.08 }, anker: "wand",
  material: ["eisen", "rost"],
  bild: { datei: "wand/kettenhalter.webp", typ: "wand", breite: 0.30, hoehe: 0.52, hoeheY: 1.46, ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.7, seltenheit: "normal", themen: { zelle: 1.8, folter: 1.8, gruft: 1.0, gewoelbe: 0.9, lager: 0.8, halle: 0.6 } }
});
dekoDefiniere("gittertuerBild", {
  name: "Rostige Gittertuer (Wand)", kategorie: "wand", masse: { b: 0.68, h: 0.92, t: 0.06 }, anker: "wand",
  material: ["eisen", "rost"],
  bild: { datei: "wand/gittertuer.webp", typ: "wand", breite: 0.68, hoehe: 0.92, hoeheY: 0.52, ausschnitt: 0.35 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.4, seltenheit: "selten", themen: { zelle: 1.5, folter: 1.0, gruft: 0.5 } }
});
dekoDefiniere("ketteHaengend", {
  name: "Herunterhaengende Kette", kategorie: "decke", masse: { b: 0.20, h: 1.26, t: 0.20 }, anker: "boden",
  material: ["eisen", "rost"],
  bild: { datei: "billboard/kette_haengend.webp", typ: "billboard", breite: 0.20, hoehe: 1.26, basisY: 0.76, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 0.6, seltenheit: "normal", blockiert: false, themen: { folter: 1.7, zelle: 1.7, gruft: 1.2, gewoelbe: 1.0, halle: 0.7, lager: 0.5, wachraum: 0.6 } }
});
dekoDefiniere("haengekaefigGross", {
  name: "Haengekaefig (gross)", kategorie: "folter", masse: { b: 0.56, h: 1.18, t: 0.56 }, anker: "boden",
  material: ["eisen", "rost"],
  bild: { datei: "billboard/haengekaefig.webp", typ: "billboard", breite: 0.56, hoehe: 1.18, basisY: 0.80, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.6, seltenheit: "selten", blockiert: false, themen: { folter: 1.9, zelle: 1.3, gruft: 0.9, halle: 0.7, gewoelbe: 0.5 } }
});
dekoDefiniere("kaefigKlein", {
  name: "Kleiner Haengekaefig", kategorie: "folter", masse: { b: 0.34, h: 0.90, t: 0.34 }, anker: "boden",
  material: ["eisen", "rost"],
  bild: { datei: "billboard/kaefig_klein.webp", typ: "billboard", breite: 0.34, hoehe: 0.90, basisY: 1.06, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.2, seltenheit: "normal", blockiert: false, themen: { zelle: 1.5, folter: 1.4, gruft: 0.9, gewoelbe: 0.7, halle: 0.5 } }
});
dekoDefiniere("kaefigkorb", {
  name: "Haengekorb aus Eisen", kategorie: "folter", masse: { b: 0.46, h: 0.95, t: 0.46 }, anker: "boden",
  material: ["eisen", "rost"],
  bild: { datei: "billboard/kaefigkorb.webp", typ: "billboard", breite: 0.46, hoehe: 0.95, basisY: 1.02, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 1.3, seltenheit: "normal", blockiert: false, themen: { folter: 1.4, zelle: 1.4, gruft: 1.0, gewoelbe: 0.8, halle: 0.5, lager: 0.5 } }
});
dekoDefiniere("holzgestell", {
  name: "Holzgestell mit Ketten", kategorie: "folter", masse: { b: 1.0, h: 0.86, t: 0.5 }, anker: "boden",
  material: ["holz", "eisen", "rost"],
  bild: { datei: "billboard/holzgestell.webp", typ: "billboard", breite: 1.0, hoehe: 0.86, ausschnitt: 0.3 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.8, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 1.8, wachraum: 1.0, lager: 0.9, halle: 0.6, gruft: 0.6 } }
});
dekoDefiniere("folterstuhlBild", {
  name: "Folterstuhl mit Ketten", kategorie: "folter", masse: { b: 0.56, h: 0.92, t: 0.56 }, anker: "boden",
  material: ["holz", "eisen", "rost"],
  bild: { datei: "billboard/folterstuhl.webp", typ: "billboard", breite: 0.56, hoehe: 0.92, ausschnitt: 0.3 },
  schatten: { wirft: true },
  platzierung: { kosten: 1.8, seltenheit: "selten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 2.2, zelle: 1.2, gruft: 0.8, wachraum: 0.5 } }
});
dekoDefiniere("kerzenleuchter", {
  name: "Haengender Kerzenleuchter (Licht)", kategorie: "licht", masse: { b: 0.72, h: 0.83, t: 0.72 }, anker: "boden",
  material: ["eisen", "wachs", "glut"],
  bild: { datei: "billboard/kerzenleuchter.webp", typ: "billboard", breite: 0.72, hoehe: 0.83, basisY: 1.18, traeger: "kette", leuchten: 0.45, ausschnitt: 0.25, licht: { farbe: 0xffb866, leistung: 9, radius: 5.0, y: 0.34 } },
  schatten: { wirft: false },
  platzierung: { kosten: 1.2, seltenheit: "normal", blockiert: false, themen: { gruft: 1.8, halle: 1.5, wachraum: 1.0, folter: 1.0, gewoelbe: 0.8, start: 0.5, zelle: 0.5 } }
});

/* --- Mittelalterliche Horror-Requisiten: obere drei erhoeht an der Wand --- */
dekoDefiniere("kreuzigung", {
  name: "Gekreuzigte (Wandmotive)", kategorie: "folter", masse: { b: 1.04, h: 1.38, t: 0.10 }, anker: "wand",
  material: ["haut", "stoff", "holz", "eisen", "stein"],
  bild: { datei: "wand/kreuzigung.webp", typ: "wand", breite: 1.04, hoehe: 1.38, hoeheY: 1.24, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.4, seltenheit: "selten", themen: { folter: 2.6, gruft: 1.6, halle: 0.8, zelle: 0.6 } }
});
dekoDefiniere("kettennische", {
  name: "Kettennische mit Frau (Wandmotiv)", kategorie: "folter", masse: { b: 1.06, h: 1.27, t: 0.12 }, anker: "wand",
  material: ["stein", "haut", "stoff", "eisen"],
  bild: { datei: "wand/kettennische.webp", typ: "wand", breite: 1.06, hoehe: 1.27, hoeheY: 1.30, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.4, seltenheit: "selten", themen: { folter: 2.0, gruft: 2.0, halle: 0.8, zelle: 0.7 } }
});
dekoDefiniere("dornenthron", {
  name: "Dornenthron (Wandmotiv)", kategorie: "folter", masse: { b: 0.88, h: 1.38, t: 0.12 }, anker: "wand",
  material: ["holzD", "eisen", "stoff", "haut"],
  bild: { datei: "wand/dornenthron.webp", typ: "wand", breite: 0.88, hoehe: 1.38, hoeheY: 1.24, traeger: "kette", ausschnitt: 0.3 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.4, seltenheit: "selten", themen: { gruft: 2.2, folter: 1.9, halle: 0.8, zelle: 0.5 } }
});

/* --- Untere drei Motive: weit oben auf erhoehten Holzgestellen --- */
dekoDefiniere("kriechende", {
  name: "Kriechende Gefangene (Grafik)", kategorie: "folter", masse: { b: 1.26, h: 1.04, t: 0.56 }, anker: "boden",
  material: ["haut", "stoff", "stein", "eisen"],
  bild: { datei: "billboard/kriechende.webp", typ: "flaeche", breite: 1.26, hoehe: 1.04, basisY: 1.0, traeger: "gestell", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 2.6, seltenheit: "sehrSelten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 1.8, gruft: 1.2, halle: 0.9, lager: 0.6, zelle: 0.6 } }
});
dekoDefiniere("kugelkette", {
  name: "Gefangene mit Kugelkette (Grafik)", kategorie: "folter", masse: { b: 0.86, h: 1.13, t: 0.50 }, anker: "boden",
  material: ["haut", "stoff", "stein", "eisen"],
  bild: { datei: "billboard/kugelkette.webp", typ: "flaeche", breite: 0.86, hoehe: 1.13, basisY: 0.90, traeger: "gestell", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 2.6, seltenheit: "sehrSelten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 1.7, gruft: 1.3, zelle: 1.0, halle: 0.8, lager: 0.6 } }
});
dekoDefiniere("pfahl", {
  name: "An den Pfahl Gebundene (Grafik)", kategorie: "folter", masse: { b: 1.10, h: 1.16, t: 0.55 }, anker: "boden",
  material: ["haut", "stoff", "holz", "stein", "stroh"],
  bild: { datei: "billboard/pfahl.webp", typ: "flaeche", breite: 1.10, hoehe: 1.16, basisY: 0.88, traeger: "gestell", ausschnitt: 0.3 },
  schatten: { wirft: false },
  platzierung: { kosten: 2.6, seltenheit: "sehrSelten", blockiert: true, ausrichtung: ["h", "v"], themen: { folter: 1.6, gruft: 1.4, halle: 0.8, zelle: 0.8, lager: 0.6 } }
});

/* --- Vollstaendige GLB-/glTF-Modelle --- */
dekoDefiniere("gargoyle", {
  name: "Wasserspeier (GLB-Modell)", kategorie: "tragwerk", masse: { b: 0.55, h: 1.15, t: 0.55 }, anker: "boden",
  material: ["stein"],
  modell: { art: "glb", quelle: "modelle/gargoyle.glb", normalisieren: true, lods: 1 },
  schatten: { wirft: true },
  platzierung: { kosten: 2.6, seltenheit: "sehrSelten", blockiert: true, ausrichtung: ["h", "v"], themen: { gruft: 1.0, halle: 1.0, gewoelbe: 0.6, treppe: 0.5 } }
});

/* =====================================================================
   Technische Testszene in einem zufaelligen Kerker
   ---------------------------------------------------------------------
   Platziert je einen Vertreter aller Objekttypen (Billboard, feste Flaeche,
   Bodenbild, Wandgrafik, Texturgeometrie, GLB-Modell) in den groessten Raum
   und stellt den Spieler in die Naehe. Wird ueber _test.hybridSzene() gerufen.
   ===================================================================== */
var DEKO_HYBRID_PLAN = [
  "blutschrift", "spinnwebenEcke", "handabdruck", "hakenBild", "spiegelBild", "kettenstrangBild",
  "ritualkreis", "blutfuesse", "bodenKratzer", "werkzeugkastenBild",
  "puppeStehend", "schattenfigur", "kapuzenfigur", "teddyBild",
  "kistenBemalt", "tafelGemaelde", "kinderzeichnung",
  "gargoyle", "kerzenkreis", "kesselBild"
];
function dekoHybridSzene(w) {
  if (!w || !w.raeume || !w.raeume.length || !w.dekos) return null;
  // Frueheren Testaufbau entfernen (Wiederholung moeglich)
  if (w.hybridZellen) {
    for (var hz = 0; hz < w.hybridZellen.length; hz++) {
      var hzz = w.hybridZellen[hz];
      if (hzz.blockiert && imFeld(w, hzz.x, hzz.y)) w.blockiert[zellIndex(w, hzz.x, hzz.y)] = 0;
    }
  }
  w.dekos = w.dekos.filter(function (d) { return !d.hybrid; });
  w.hybridZellen = [];
  // Groesster Raum, Startraum leicht bevorzugt; mindestens 25 Zellen fuer 5 Hindernisse
  var ri = 0, beste = -1;
  for (var i = 0; i < w.raeume.length; i++) {
    var r0 = w.raeume[i], fl = r0.w * r0.h;
    var sc = fl + (r0.typ === "start" ? 6 : 0) + (fl >= 25 ? 100 : 0);
    if (sc > beste) { beste = sc; ri = i; }
  }
  var r = w.raeume[ri];
  var rng = mulberry32(saatMischen(w.floorSeed || w.seed || 1, 777, 3, 0));
  var ctx = dekoKontext(w, rng, r, ri);
  ctx.maxBlock = 99; ctx.maxBoden = 99; ctx.maxWand = 99; ctx.budget = 999;
  // Bereits vorhandene Deko in die Platzierung uebernehmen
  for (var k = 0; k < w.dekos.length; k++) {
    var d0 = w.dekos[k];
    if (!d0.wand) { ctx.belegt[d0.x + ":" + d0.y] = 1; if (d0.raum === ri) ctx.anzahlBoden++; }
    else if (d0.raum === ri) { ctx.wandBelegt[d0.x + ":" + d0.y] = 1; ctx.wandFront[d0.fx + ":" + d0.fy] = 1; ctx.anzahlWand++; }
  }
  var gesetzt = [], fehlend = [];
  for (var p = 0; p < DEKO_HYBRID_PLAN.length; p++) {
    var art = DEKO_HYBRID_PLAN[p], e = DEKO_KATALOG[art];
    if (!e) { fehlend.push(art + ": nicht im Katalog"); continue; }
    if (dekoDateiFehlt(e)) { fehlend.push(art + ": Datei fehlt (" + (e.bild ? e.bild.datei : e.modell.quelle) + ")"); continue; }
    var ok = false;
    if (e.ort === "wand") ok = dekoZufallsWand(ctx, art, 80);
    else if (e.blockiert) ok = dekoZufallsBlock(ctx, art, 200);
    else ok = dekoZufallsBoden(ctx, art, 160);
    if (!ok) { fehlend.push(art + ": kein Platz im Raum"); continue; }
    var d = w.dekos[w.dekos.length - 1];
    d.herkunft = "hybrid"; d.hybrid = 1;
    if (e.blockiert) w.hybridZellen.push({ x: d.x, y: d.y, blockiert: 1 });
    gesetzt.push({ art: art, typ: e.bild ? e.bild.typ : "glb", x: d.x, y: d.y, wand: !!d.wand, blockiert: !!e.blockiert });
  }
  // Freie Zelle nahe der Raummitte fuer den Spieler
  var cx = r.zentrumX, cy = r.zentrumY, besteZelle = null, bestAbstand = 1e9;
  for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) {
    if (w.felder[zellIndex(w, x, y)] !== 1 || w.blockiert[zellIndex(w, x, y)]) continue;
    var ab = (x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy);
    if (ab < bestAbstand) { bestAbstand = ab; besteZelle = { x: x + 0.5, y: y + 0.5 }; }
  }
  if (!besteZelle) besteZelle = { x: cx, y: cy };
  // Blickrichtung: zur am weitesten entfernten Wandgrafik/Plakat (damit die Lampe sie zeigt)
  var blick = 0, ziel = null, zAb = -1;
  for (var g = 0; g < gesetzt.length; g++) {
    var gz = gesetzt[g];
    if (gz.typ !== "wand" && gz.art !== "tafelGemaelde" && gz.art !== "kinderzeichnung" && gz.typ !== "glb") continue;
    var dx = (gz.wand ? gz.x + 0.5 : gz.x + 0.5) - besteZelle.x, dy = (gz.wand ? gz.y + 0.5 : gz.y + 0.5) - besteZelle.y;
    var ab2 = dx * dx + dy * dy;
    if (ab2 > zAb) { zAb = ab2; ziel = { x: gz.x + 0.5, y: gz.y + 0.5 }; }
  }
  if (ziel) blick = Math.atan2(ziel.y - besteZelle.y, ziel.x - besteZelle.x);
  return { raum: ri, raumTyp: r.typ, raumGroesse: [r.w, r.h], mitte: { x: r.zentrumX, y: r.zentrumY }, spieler: besteZelle, blick: blick, gesetzt: gesetzt, fehlend: fehlend };
}

/* ---- 30_modelle.js ---- */
/* =====================================================================
   3D-Modelle und Materialien (three.js)
   ---------------------------------------------------------------------
   - Prozedurale Texturen (Canvas): Steinplatten, Pflaster, Erde, Mauer,
     Mauerkrone. Keine externen Bilddateien noetig.
   - Figuren, Gegner, Tueren und Deko-Modelle werden aus einfachen
     Grundkoerpern zusammengesetzt und zu je einem BufferGeometry mit
     Vertexfarben verschmolzen (wenige Zeichenaufrufe, Instancing moeglich).
   ===================================================================== */

var MAT = {};
var TEX = {};
var G = {};
var DEKO_MODELLE = {};
var DEKO_GEO_CACHE = {};

/* ---------- Zufall fuer Texturen ---------- */
function texturRng(seed) { return mulberry32(seed || 12345); }

/* ---------- Geometrie-Grundkoerper ---------- */
function basenSichern() {
  if (G.box) return;
  G.box = new THREE.BoxGeometry(1, 1, 1);
  G.kugel = new THREE.SphereGeometry(0.5, 10, 8);
  G.zyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  G.zylSpitz = new THREE.CylinderGeometry(0.5, 0.32, 1, 10);
  G.kegel = new THREE.ConeGeometry(0.5, 1, 10);
  G.ring = new THREE.TorusGeometry(0.5, 0.09, 6, 12);
  G.scheibe = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
}

function geoTeil(liste, basis, farbe, x, y, z, rx, ry, rz, sx, sy, sz) {
  var g = basis.clone();
  var m = new THREE.Matrix4().compose(
    new THREE.Vector3(x || 0, y || 0, z || 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
    new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)
  );
  g.applyMatrix4(m);
  var c = new THREE.Color(farbe);
  var n = g.attributes.position.count;
  var arr = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  liste.push(g);
  return g;
}

/* Strecke (Zylinder) zwischen zwei Punkten, optional mit Versatz */
function geoStrecke(liste, farbe, x1, y1, z1, x2, y2, z2, dicke, basis) {
  var dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < 1e-6) return;
  var g = (basis || G.zyl).clone();
  var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  var m = new THREE.Matrix4().compose(
    new THREE.Vector3((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), q,
    new THREE.Vector3(dicke, len, dicke)
  );
  g.applyMatrix4(m);
  var c = new THREE.Color(farbe);
  var n = g.attributes.position.count;
  var arr = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  liste.push(g);
}

function verschmelze(teile) {
  var ganz = [], i, g, gesamt = 0;
  for (i = 0; i < teile.length; i++) {
    g = teile[i].index ? teile[i].toNonIndexed() : teile[i];
    ganz.push(g);
    gesamt += g.attributes.position.count;
  }
  var pos = new Float32Array(gesamt * 3), nor = new Float32Array(gesamt * 3), col = new Float32Array(gesamt * 3);
  var o = 0;
  for (i = 0; i < ganz.length; i++) {
    g = ganz[i];
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  for (i = 0; i < teile.length; i++) if (teile[i].dispose && teile[i] !== ganz[i]) teile[i].dispose();
  var out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function meshAus(geo, material, schatten) {
  var m = new THREE.Mesh(geo, material || MAT.figur);
  m.castShadow = schatten !== false;
  m.receiveShadow = true;
  return m;
}

/* =====================================================================
   Prozedurale Texturen
   ===================================================================== */
function texturMalen(groesse, maler) {
  var c = document.createElement("canvas");
  c.width = groesse; c.height = groesse;
  var x = c.getContext("2d");
  maler(x, groesse);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function koernung(x, rng, groesse, anzahl, farben, maxR) {
  for (var i = 0; i < anzahl; i++) {
    var px = rng() * groesse, py = rng() * groesse;
    var r = 1 + rng() * (maxR || 3);
    x.fillStyle = farben[Math.floor(rng() * farben.length)];
    x.fillRect(px, py, r, r);
  }
}

function texturenErzeugen() {
  if (TEX.mauer) return;

  /* Verwittertes graues Mauerwerk: unregelmaessige Kurse, ausgebrochene Kanten,
     Moertel, Russ- und Feuchtigkeitslaeufer, Salzausbluehungen, Risse. */
  TEX.mauer = texturMalen(512, function (x, s) {
    var rng = texturRng(101);
    x.fillStyle = "#15161a"; x.fillRect(0, 0, s, s);
    koernung(x, rng, s, 6000, ["rgba(0,0,0,0.35)", "rgba(90,90,95,0.25)"], 2.2);
    var reihen = 8, bh = s / reihen;
    for (var r = 0; r < reihen; r++) {
      var by = r * bh, hoehe = bh - 5 - rng() * 2;
      var bx = -rng() * 60, ende = s + 20;
      while (bx < ende) {
        var bw = 62 + rng() * 78;
        var ton = 88 + Math.floor(rng() * 46);
        var blau = Math.floor(rng() * 8) - 2, warm = Math.floor(rng() * 6) - 2;
        var rr = Math.min(ton + warm, 255), gg = ton + 2, bb = Math.min(ton + 5 + blau, 255);
        // Steinflaeche mit leichter Woelbung (heller oben links, dunkler unten rechts)
        var g = x.createLinearGradient(bx, by, bx + bw, by + hoehe);
        g.addColorStop(0, "rgb(" + Math.min(rr + 14, 255) + "," + Math.min(gg + 14, 255) + "," + Math.min(bb + 14, 255) + ")");
        g.addColorStop(0.55, "rgb(" + rr + "," + gg + "," + bb + ")");
        g.addColorStop(1, "rgb(" + Math.max(rr - 22, 0) + "," + Math.max(gg - 22, 0) + "," + Math.max(bb - 22, 0) + ")");
        x.fillStyle = g;
        var px = bx + 2.5, py = by + 2.5, pw = bw - 5, ph = hoehe - 3;
        // ausgebrochene Ecken
        var e1 = rng() < 0.35 ? 3 + rng() * 6 : 0, e2 = rng() < 0.3 ? 3 + rng() * 6 : 0;
        x.beginPath();
        x.moveTo(px + e1, py); x.lineTo(px + pw - e2 * 0.4, py); x.lineTo(px + pw, py + e2 * 0.5);
        x.lineTo(px + pw, py + ph - e1 * 0.5); x.lineTo(px + pw - e2, py + ph); x.lineTo(px + e1 * 0.5, py + ph); x.lineTo(px, py + ph - e1);
        x.lineTo(px, py + e1 * 0.6); x.closePath(); x.fill();
        // Lichtkante oben, Schattenkante unten
        x.fillStyle = "rgba(255,255,255,0.10)"; x.fillRect(px + e1 + 1, py, pw - e1 - e2 - 2, 2.2);
        x.fillStyle = "rgba(0,0,0,0.32)"; x.fillRect(px + 1, py + ph - 3, pw - 2, 3);
        // Poren und Flecken
        for (var f = 0; f < 26; f++) {
          x.fillStyle = rng() < 0.6 ? "rgba(0,0,0,0.13)" : "rgba(255,255,255,0.06)";
          var fx = px + 3 + rng() * (pw - 8), fy = py + 3 + rng() * (ph - 8), fr = 0.6 + rng() * 2.2;
          x.beginPath(); x.ellipse(fx, fy, fr * 1.6, fr, 0, 0, Math.PI * 2); x.fill();
        }
        if (rng() < 0.22) { // dunkler feuchter Stein
          x.fillStyle = "rgba(12,20,16,0.28)"; x.fillRect(px, py, pw, ph);
        }
        if (rng() < 0.3) { // Riss im Stein
          x.strokeStyle = "rgba(10,10,12,0.6)"; x.lineWidth = 1 + rng() * 0.9;
          x.beginPath(); var sx = px + rng() * pw, sy = py;
          x.moveTo(sx, sy);
          x.lineTo(sx + (rng() - 0.5) * 24, sy + ph * (0.3 + rng() * 0.3));
          x.lineTo(sx + (rng() - 0.5) * 34, sy + ph * (0.6 + rng() * 0.3));
          x.lineTo(sx + (rng() - 0.5) * 30, py + ph); x.stroke();
        }
        bx += bw + 1.5 + rng() * 2;
      }
    }
    // Feuchtigkeit: dunkle Laeufer von oben, Salzraender, moosiger Sockel
    for (var d = 0; d < 9; d++) {
      var dx = rng() * s, dw = 14 + rng() * 34, dh = 90 + rng() * 260;
      var gg2 = x.createLinearGradient(0, 0, 0, dh);
      gg2.addColorStop(0, "rgba(6,10,9,0.42)"); gg2.addColorStop(0.7, "rgba(8,14,12,0.20)"); gg2.addColorStop(1, "rgba(8,14,12,0)");
      x.fillStyle = gg2; x.fillRect(dx, 0, dw, dh);
    }
    for (var d2 = 0; d2 < 7; d2++) {
      var dxx = rng() * s, dww = 6 + rng() * 16, dhh = 120 + rng() * 220;
      var gs = x.createLinearGradient(0, dhh, 0, dhh + 90);
      gs.addColorStop(0, "rgba(210,214,205,0)"); gs.addColorStop(0.75, "rgba(200,206,196,0.10)"); gs.addColorStop(1, "rgba(200,206,196,0)");
      x.fillStyle = gs; x.fillRect(dxx, dhh, dww, 90);
    }
    var gb = x.createLinearGradient(0, s * 0.72, 0, s);
    gb.addColorStop(0, "rgba(10,18,14,0)"); gb.addColorStop(1, "rgba(10,20,15,0.42)");
    x.fillStyle = gb; x.fillRect(0, s * 0.72, s, s * 0.28);
    for (var m = 0; m < 260; m++) {
      var my = s * (0.74 + rng() * 0.26);
      x.fillStyle = rng() < 0.5 ? "rgba(34,48,30,0.35)" : "rgba(18,26,18,0.45)";
      x.beginPath(); x.ellipse(rng() * s, my, 1 + rng() * 3.5, 1 + rng() * 2.2, 0, 0, Math.PI * 2); x.fill();
    }
    koernung(x, rng, s, 11000, ["rgba(0,0,0,0.12)", "rgba(255,255,255,0.05)"], 2.0);
  });

  /* Mauerkrone: abgetretene grosse Deckplatten mit Moos in den Fugen */
  TEX.krone = texturMalen(256, function (x, s) {
    var rng = texturRng(202);
    x.fillStyle = "#101310"; x.fillRect(0, 0, s, s);
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
      var ton = 112 + Math.floor(rng() * 30);
      var ox = i * s / 2 + 4, oy = j * s / 2 + 4, bw = s / 2 - 8;
      var g = x.createLinearGradient(ox, oy, ox + bw, oy + bw);
      g.addColorStop(0, "rgb(" + (ton + 12) + "," + (ton + 13) + "," + (ton + 12) + ")");
      g.addColorStop(1, "rgb(" + (ton - 12) + "," + (ton - 11) + "," + (ton - 12) + ")");
      x.fillStyle = g; x.fillRect(ox, oy, bw, bw);
      x.fillStyle = "rgba(255,255,255,0.10)"; x.fillRect(ox, oy, bw, 3);
      x.fillStyle = "rgba(0,0,0,0.36)"; x.fillRect(ox, oy + bw - 4, bw, 4);
      for (var f = 0; f < 90; f++) {
        x.fillStyle = rng() < 0.6 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.06)";
        x.fillRect(ox + rng() * bw, oy + rng() * bw, 1 + rng() * 5, 1 + rng() * 4);
      }
      for (var c = 0; c < 2; c++) {
        x.strokeStyle = "rgba(8,8,10,0.55)"; x.lineWidth = 1.2;
        x.beginPath(); var sx = ox + rng() * bw, sy = oy + rng() * bw;
        x.moveTo(sx, sy); x.lineTo(sx + (rng() - 0.5) * 60, sy + (rng() - 0.5) * 50); x.stroke();
      }
    }
    for (var m = 0; m < 70; m++) { // Moos in den Fugen
      var mx = (rng() < 0.5 ? rng() * 12 : s - rng() * 12) + (rng() < 0.3 ? s / 2 + (rng() - 0.5) * 10 : 0);
      x.fillStyle = rng() < 0.5 ? "rgba(44,58,34,0.5)" : "rgba(22,32,20,0.6)";
      x.beginPath(); x.ellipse(mx, rng() * s, 1.5 + rng() * 4, 1.2 + rng() * 3, 0, 0, Math.PI * 2); x.fill();
    }
    koernung(x, rng, s, 4000, ["rgba(0,0,0,0.12)", "rgba(255,255,255,0.06)"], 2);
  });

  /* Boden: unregelmaessige grosse Steinplatten (2x2 Kacheln je Textur),
     Risse, Schmutz, feuchte Stellen, abgetretene Kanten. */
  TEX.steine = texturMalen(512, function (x, s) {
    var rng = texturRng(303);
    x.fillStyle = "#13140f"; x.fillRect(0, 0, s, s);
    koernung(x, rng, s, 5000, ["rgba(30,38,24,0.5)", "rgba(0,0,0,0.5)"], 2.5);
    // Gitterpunkte: Ecken fest, Mittelpunkt verschoben, Kanten periodisch
    var jx = (rng() - 0.5) * 44, jy = (rng() - 0.5) * 44;
    var ex1 = 40 + rng() * 44, ex2 = 150 + rng() * 44;   // Zwischenpunkte oben/unten (x)
    var ey1 = 38 + rng() * 44, ey2 = 148 + rng() * 44;   // Zwischenpunkte links/rechts (y)
    var P = [
      [[0, 0], [ex1, 0], [s, 0]],
      [[0, ey1], [s / 2 + jx * 0.5, ey1 + jy], [s, ey2]],
      [[0, s], [ex2, s], [s, s]]
    ];
    function schrumpf(pt, cx, cy, d) { var vx = cx - pt[0], vy = cy - pt[1], l = Math.sqrt(vx * vx + vy * vy) || 1; return [pt[0] + vx / l * d, pt[1] + vy / l * d]; }
    for (var j3 = 0; j3 < 2; j3++) for (var i3 = 0; i3 < 2; i3++) {
      var A = P[j3][i3], B = P[j3][i3 + 1], C = P[j3 + 1][i3 + 1], D = P[j3 + 1][i3];
      var cx = (A[0] + B[0] + C[0] + D[0]) / 4, cy = (A[1] + B[1] + C[1] + D[1]) / 4;
      var ton = 92 + Math.floor(rng() * 34), warm = Math.floor(rng() * 10) - 4;
      var q = [schrumpf(A, cx, cy, 3.5), schrumpf(B, cx, cy, 3.5), schrumpf(C, cx, cy, 3.5), schrumpf(D, cx, cy, 3.5)];
      var g = x.createLinearGradient(q[0][0], q[0][1], q[2][0], q[2][1]);
      g.addColorStop(0, "rgb(" + (ton + 12 + warm) + "," + (ton + 10) + "," + (ton + 4) + ")");
      g.addColorStop(0.5, "rgb(" + (ton + warm) + "," + (ton - 1) + "," + (ton - 4) + ")");
      g.addColorStop(1, "rgb(" + (ton - 16 + warm) + "," + (ton - 17) + "," + (ton - 19) + ")");
      x.beginPath(); x.moveTo(q[0][0], q[0][1]); x.lineTo(q[1][0], q[1][1]); x.lineTo(q[2][0], q[2][1]); x.lineTo(q[3][0], q[3][1]); x.closePath();
      x.fillStyle = g; x.fill();
      x.save(); x.clip();
      // abgetretene helle und dunkle Stellen
      for (var p = 0; p < 4; p++) {
        var rx0 = cx + (rng() - 0.5) * 200, ry0 = cy + (rng() - 0.5) * 200, rr0 = 30 + rng() * 55;
        var rg = x.createRadialGradient(rx0, ry0, 2, rx0, ry0, rr0);
        rg.addColorStop(0, rng() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.17)"); rg.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = rg; x.fillRect(0, 0, s, s);
      }
      for (var f = 0; f < 240; f++) {
        x.fillStyle = rng() < 0.6 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.06)";
        x.fillRect(cx + (rng() - 0.5) * 300, cy + (rng() - 0.5) * 300, 1 + rng() * 6, 1 + rng() * 4);
      }
      // Risse
      var risse = 1 + Math.floor(rng() * 2);
      for (var r = 0; r < risse; r++) {
        x.strokeStyle = "rgba(9,9,10,0.62)"; x.lineWidth = 1 + rng() * 1.4;
        x.beginPath(); var rx = cx + (rng() - 0.5) * 160, ry = cy + (rng() - 0.5) * 160;
        x.moveTo(rx, ry);
        for (var seg = 0; seg < 4; seg++) { rx += (rng() - 0.5) * 46 + 10; ry += (rng() - 0.5) * 40 + 8; x.lineTo(rx, ry); }
        x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.05)"; x.lineWidth = 1; x.beginPath(); x.moveTo(rx + 1.5, ry + 1.5); x.lineTo(rx + 6, ry + 4); x.stroke();
      }
      // abgeplatzte Ecke
      if (rng() < 0.6) {
        var eck = [A, B, C, D][Math.floor(rng() * 4)];
        x.fillStyle = "rgba(18,18,16,0.7)";
        x.beginPath(); x.moveTo(eck[0], eck[1]);
        x.lineTo(eck[0] + (cx - eck[0]) * 0.18 + (rng() - 0.5) * 10, eck[1] + (cy - eck[1]) * 0.10);
        x.lineTo(eck[0] + (cx - eck[0]) * 0.10, eck[1] + (cy - eck[1]) * 0.2); x.closePath(); x.fill();
      }
      x.restore();
      // Kanten: Licht oben links, Schatten unten rechts
      x.strokeStyle = "rgba(255,255,255,0.10)"; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(q[3][0], q[3][1]); x.lineTo(q[0][0], q[0][1]); x.lineTo(q[1][0], q[1][1]); x.stroke();
      x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 2;
      x.beginPath(); x.moveTo(q[1][0], q[1][1]); x.lineTo(q[2][0], q[2][1]); x.lineTo(q[3][0], q[3][1]); x.stroke();
    }
    // Schmutz- und Feuchtschleier ueber allem
    for (var d = 0; d < 7; d++) {
      var dx = rng() * s, dy = rng() * s, dr = 60 + rng() * 110;
      var dg = x.createRadialGradient(dx, dy, 4, dx, dy, dr);
      dg.addColorStop(0, "rgba(10,14,10,0.28)"); dg.addColorStop(1, "rgba(10,14,10,0)");
      x.fillStyle = dg; x.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
    }
    koernung(x, rng, s, 9000, ["rgba(0,0,0,0.11)", "rgba(255,255,255,0.045)"], 2.2);
  });

  /* Boden: Kopfsteinpflaster, eng gepackt, Moos und Dreck in den Fugen */
  TEX.pflaster = texturMalen(512, function (x, s) {
    var rng = texturRng(404);
    x.fillStyle = "#16180f"; x.fillRect(0, 0, s, s);
    koernung(x, rng, s, 4000, ["rgba(34,44,26,0.5)", "rgba(0,0,0,0.5)"], 2.5);
    var n = 6, z = s / n;
    for (var j = 0; j < n; j++) for (var i = -1; i <= n; i++) {
      var ton = 88 + Math.floor(rng() * 38), warm = Math.floor(rng() * 8) - 4;
      var cx = ((i + 0.5 + (j % 2) * 0.5) * z + (rng() - 0.5) * 5 + s) % s, cy = (j + 0.5) * z + (rng() - 0.5) * 5;
      var rr = z * (0.46 + rng() * 0.05);
      if (rng() < 0.05) { // fehlender Stein: dunkles Loch
        x.fillStyle = "#0d0e0b"; x.beginPath(); x.ellipse(cx, cy, rr * 0.9, rr * 0.8, 0, 0, Math.PI * 2); x.fill(); continue;
      }
      var g = x.createRadialGradient(cx - rr * 0.25, cy - rr * 0.3, 1, cx, cy, rr * 1.1);
      g.addColorStop(0, "rgb(" + (ton + 22 + warm) + "," + (ton + 20) + "," + (ton + 14) + ")");
      g.addColorStop(0.7, "rgb(" + (ton + warm) + "," + (ton - 1) + "," + (ton - 5) + ")");
      g.addColorStop(1, "rgb(" + (ton - 22) + "," + (ton - 23) + "," + (ton - 25) + ")");
      x.fillStyle = g;
      x.beginPath(); x.ellipse(cx, cy, rr * (0.94 + rng() * 0.08), rr * (0.86 + rng() * 0.1), (rng() - 0.5) * 0.4, 0, Math.PI * 2); x.fill();
      x.fillStyle = "rgba(255,255,255,0.10)";
      x.beginPath(); x.ellipse(cx - rr * 0.24, cy - rr * 0.30, rr * 0.36, rr * 0.2, 0, 0, Math.PI * 2); x.fill();
    }
    for (var m = 0; m < 240; m++) {
      x.fillStyle = rng() < 0.5 ? "rgba(40,54,30,0.5)" : "rgba(12,14,10,0.6)";
      x.beginPath(); x.ellipse(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 2, 0, 0, Math.PI * 2); x.fill();
    }
    for (var d = 0; d < 6; d++) {
      var dx = rng() * s, dy = rng() * s, dr = 60 + rng() * 110;
      var dg = x.createRadialGradient(dx, dy, 4, dx, dy, dr);
      dg.addColorStop(0, "rgba(8,12,8,0.30)"); dg.addColorStop(1, "rgba(8,12,8,0)");
      x.fillStyle = dg; x.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
    }
    koernung(x, rng, s, 7000, ["rgba(0,0,0,0.11)", "rgba(255,255,255,0.05)"], 2.2);
  });

  /* Boden: festgetretene, feuchte Erde mit Steinen und Kiesel */
  TEX.erde = texturMalen(512, function (x, s) {
    var rng = texturRng(505);
    x.fillStyle = "#2a2119"; x.fillRect(0, 0, s, s);
    for (var d = 0; d < 14; d++) { // feuchte dunkle Stellen
      var dx = rng() * s, dy = rng() * s, dr = 30 + rng() * 80;
      var dg = x.createRadialGradient(dx, dy, 2, dx, dy, dr);
      dg.addColorStop(0, "rgba(12,10,8,0.55)"); dg.addColorStop(1, "rgba(12,10,8,0)");
      x.fillStyle = dg; x.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
    }
    koernung(x, rng, s, 16000, ["rgba(70,52,36,0.5)", "rgba(24,18,13,0.55)", "rgba(96,74,52,0.35)", "rgba(14,11,9,0.4)"], 5);
    for (var k = 0; k < 110; k++) { // Steine und Kiesel mit Schatten
      var px = rng() * s, py = rng() * s, r = 2 + rng() * 6, ton = 96 + rng() * 44;
      x.fillStyle = "rgba(0,0,0,0.45)"; x.beginPath(); x.ellipse(px + r * 0.25, py + r * 0.3, r, r * 0.68, rng() * 3, 0, Math.PI * 2); x.fill();
      x.fillStyle = "rgb(" + (ton + 6) + "," + (ton + 2) + "," + (ton - 4) + ")"; x.beginPath(); x.ellipse(px, py, r * 0.9, r * 0.6, rng() * 3, 0, Math.PI * 2); x.fill();
    }
    for (var m = 0; m < 70; m++) { // duerre Halme
      x.strokeStyle = rng() < 0.5 ? "rgba(110,92,52,0.5)" : "rgba(60,48,28,0.5)"; x.lineWidth = 1;
      var hx = rng() * s, hy = rng() * s, hw = (rng() - 0.5) * 16;
      x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + hw, hy - 6 - rng() * 10); x.stroke();
    }
  });
}

function materialienErzeugen() {
  if (MAT.figur) return;
  basenSichern();
  texturenErzeugen();
  MAT.figur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 });
  MAT.deko = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.06 });
  MAT.geist = new THREE.MeshStandardMaterial({
    color: 0xbcd4ff, transparent: true, opacity: 0.5, roughness: 0.9, depthWrite: false
  });
  MAT.wand = new THREE.MeshStandardMaterial({
    map: TEX.mauer, bumpMap: TEX.mauer, bumpScale: 3.2, roughness: 0.94, metalness: 0.0, color: 0xbfc1c4
  });
  MAT.krone = new THREE.MeshStandardMaterial({ map: TEX.krone, bumpMap: TEX.krone, bumpScale: 1.6, roughness: 0.93, metalness: 0.0, color: 0xb9bdc2 });
  MAT.boden = {
    steine: new THREE.MeshStandardMaterial({ map: TEX.steine, bumpMap: TEX.steine, bumpScale: 2.4, roughness: 0.90, metalness: 0.0, vertexColors: true, color: 0xd2d1ce }),
    pflaster: new THREE.MeshStandardMaterial({ map: TEX.pflaster, bumpMap: TEX.pflaster, bumpScale: 2.0, roughness: 0.88, metalness: 0.0, vertexColors: true, color: 0xd0d0cc }),
    erde: new THREE.MeshStandardMaterial({ map: TEX.erde, bumpMap: TEX.erde, bumpScale: 1.8, roughness: 0.97, metalness: 0.0, vertexColors: true, color: 0xe2dcd4 })
  };
  // Unsichtbare Schattenwerfer fuer abgesenkte Waende (Schattenpass zaehlt, Hauptbild nicht)
  MAT.schattenNur = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  MAT.glut = new THREE.MeshBasicMaterial({ color: 0xffb25e });
}

/* =====================================================================
   Spielfiguren (Junge / Maedchen), facing +x, Fuesse auf y=0
   ===================================================================== */
function modellFigur(rolle) {
  basenSicherin();
  var maedchen = rolle === "girl";
  var haupt = [], beinL = [], beinR = [], armFrei = [];
  var haut = 0xdcae88, shirt = maedchen ? 0x9a3560 : 0x3f6690, hose = maedchen ? 0x41283a : 0x2d3442;
  var haar = maedchen ? 0x5a2f1e : 0x2c211a, schuh = 0x1e1815;
  geoTeil(haupt, G.box, shirt, 0, 0.69, 0, 0, 0, 0, 0.20, 0.32, 0.30);
  geoTeil(haupt, G.kugel, shirt, 0, 0.845, 0, 0, 0, 0, 0.27, 0.17, 0.32);
  if (maedchen) geoTeil(haupt, G.kegel, shirt, 0, 0.50, 0, 0, 0, 0, 0.44, 0.28, 0.38);
  geoTeil(haupt, G.zyl, haut, 0, 0.905, 0, 0, 0, 0, 0.085, 0.07, 0.085);
  geoTeil(haupt, G.kugel, haut, 0, 1.0, 0, 0, 0, 0, 0.215, 0.235, 0.205);
  geoTeil(haupt, G.kugel, haar, -0.02, 1.035, 0, 0, 0, 0, 0.235, 0.19, 0.225);
  if (maedchen) {
    geoTeil(haupt, G.kugel, haar, -0.10, 1.05, 0.115, 0, 0, 0, 0.10, 0.17, 0.10);
    geoTeil(haupt, G.kugel, haar, -0.10, 1.05, -0.115, 0, 0, 0, 0.10, 0.17, 0.10);
    geoTeil(haupt, G.box, haar, -0.095, 0.86, 0, 0, 0, 0, 0.06, 0.26, 0.18);
  }
  geoTeil(haupt, G.box, 0x120e0c, 0.098, 1.01, 0.055, 0, 0, 0, 0.02, 0.03, 0.035);
  geoTeil(haupt, G.box, 0x120e0c, 0.098, 1.01, -0.055, 0, 0, 0, 0.02, 0.03, 0.035);
  // Lampenarm mit Taschenlampe (rechte Seite = -z)
  geoTeil(haupt, G.zyl, shirt, 0.10, 0.78, -0.19, 0, 0, -1.25, 0.075, 0.36, 0.075);
  geoTeil(haupt, G.kugel, haut, 0.27, 0.76, -0.19, 0, 0, 0, 0.085, 0.085, 0.085);
  geoTeil(haupt, G.zyl, 0x2a2e35, 0.375, 0.76, -0.19, 0, 0, Math.PI / 2, 0.07, 0.17, 0.07);
  geoTeil(haupt, G.zyl, 0x4c525a, 0.47, 0.76, -0.19, 0, 0, Math.PI / 2, 0.095, 0.05, 0.095);
  geoTeil(haupt, G.zyl, 0xfff0c0, 0.50, 0.76, -0.19, 0, 0, Math.PI / 2, 0.075, 0.012, 0.075);
  // freier Arm
  geoTeil(armFrei, G.zyl, shirt, 0, -0.16, 0, 0, 0, 0, 0.075, 0.32, 0.075);
  geoTeil(armFrei, G.kugel, haut, 0, -0.33, 0, 0, 0, 0, 0.082, 0.082, 0.082);
  // Beine
  geoTeil(beinL, G.zyl, hose, 0, -0.22, 0, 0, 0, 0, 0.095, 0.44, 0.095);
  geoTeil(beinL, G.box, schuh, 0.045, -0.47, 0, 0, 0, 0, 0.17, 0.075, 0.10);
  geoTeil(beinR, G.zyl, hose, 0, -0.22, 0, 0, 0, 0, 0.095, 0.44, 0.095);
  geoTeil(beinR, G.box, schuh, 0.045, -0.47, 0, 0, 0, 0, 0.17, 0.075, 0.10);
  var gruppe = new THREE.Group();
  var koerper = meshAus(verschmelze(haupt)); gruppe.add(koerper);
  var l = meshAus(verschmelze(beinL)); l.position.set(0, 0.52, 0.085); gruppe.add(l);
  var r = meshAus(verschmelze(beinR)); r.position.set(0, 0.52, -0.085); gruppe.add(r);
  var a = meshAus(verschmelze(armFrei)); a.position.set(0, 0.84, 0.19); gruppe.add(a);
  return { gruppe: gruppe, koerper: koerper, beinL: l, beinR: r, arm: a };
}
/* Kurze, glaubwuerdige Figurschatten: die Figur selbst wirft keinen Schatten, sondern ein
   flacher, unsichtbarer Schattenkoerper (ca. 0,28 hoch). Bei der niedrigen Taschenlampe
   (y = 0,76) reichte der Schatten der vollen Figur sonst ueber mehrere Kacheln.
   Der Schatten richtet sich weiter nach Position und Entfernung zur Lichtquelle.
   Geister werfen keinen Schatten. */
var FIGUR_SCHATTEN_GEO = null;
function figurSchattenSetzen(fig, art) {
  if (!fig || !fig.gruppe) return;
  fig.gruppe.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
  if (art === "geist") return;
  if (!FIGUR_SCHATTEN_GEO) {
    var teile = [];
    geoTeil(teile, G.box, 0xffffff, 0, 0.085, 0, 0, 0, 0, 0.24, 0.17, 0.20);
    geoTeil(teile, G.kugel, 0xffffff, 0, 0.20, 0, 0, 0, 0, 0.18, 0.14, 0.18);
    FIGUR_SCHATTEN_GEO = verschmelze(teile);
  }
  var m = new THREE.Mesh(FIGUR_SCHATTEN_GEO, MAT.schattenNur);
  m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
  m.name = "figurSchatten";
  fig.gruppe.add(m);
}
function basenSicherin() { basenSichern(); }

/* =====================================================================
   Gegner-Modelle
   ===================================================================== */
function modellGegner(art) {
  basenSichern();
  if (art === "geist") return modellGeist();
  if (art === "spinne") return modellSpinne();
  var haupt = [], beinL = [], beinR = [];
  if (art === "skelett") {
    var kno = 0xd9d2bd, dunkel = 0x3a3630;
    geoTeil(haupt, G.box, dunkel, 0, 0.54, 0, 0, 0, 0, 0.15, 0.12, 0.26);
    geoTeil(haupt, G.zyl, kno, 0, 0.70, 0, 0, 0, 0, 0.07, 0.26, 0.07);
    for (var i = 0; i < 3; i++) geoTeil(haupt, G.box, kno, 0.01, 0.64 + i * 0.07, 0, 0, 0, 0, 0.20, 0.035, 0.27 - i * 0.015);
    geoTeil(haupt, G.box, kno, 0, 0.87, 0, 0, 0, 0, 0.10, 0.05, 0.34);
    geoTeil(haupt, G.zyl, kno, 0, 0.90, 0, 0, 0, 0, 0.06, 0.07, 0.06);
    geoTeil(haupt, G.kugel, kno, 0.01, 1.02, 0, 0, 0, 0, 0.20, 0.22, 0.19);
    geoTeil(haupt, G.box, kno, 0.07, 0.93, 0, 0, 0, 0, 0.10, 0.06, 0.13);
    geoTeil(haupt, G.box, 0x0e0c0a, 0.105, 1.04, 0.045, 0, 0, 0, 0.03, 0.045, 0.045);
    geoTeil(haupt, G.box, 0x0e0c0a, 0.105, 1.04, -0.045, 0, 0, 0, 0.03, 0.045, 0.045);
    // Arme (haengend, leicht nach vorn)
    geoTeil(haupt, G.zyl, kno, 0.04, 0.70, 0.20, 0, 0, -0.25, 0.055, 0.38, 0.055);
    geoTeil(haupt, G.zyl, kno, 0.04, 0.70, -0.20, 0, 0, -0.25, 0.055, 0.38, 0.055);
    geoTeil(beinL, G.zyl, kno, 0, -0.24, 0, 0, 0, 0, 0.06, 0.48, 0.06);
    geoTeil(beinR, G.zyl, kno, 0, -0.24, 0, 0, 0, 0, 0.06, 0.48, 0.06);
  } else {
    // Zombie: gedrungen, vorgestreckte Arme, gruene Haut, Fetzenkleidung
    var haut = 0x7f9670, hemd = 0x4a4238, hose = 0x2a2e35;
    geoTeil(haupt, G.box, hemd, 0.04, 0.72, 0, 0, 0, -0.28, 0.24, 0.36, 0.34);
    geoTeil(haupt, G.box, hose, 0, 0.52, 0, 0, 0, 0, 0.20, 0.14, 0.30);
    geoTeil(haupt, G.kugel, haut, 0.19, 0.98, 0, 0, 0, -0.2, 0.22, 0.23, 0.21);
    geoTeil(haupt, G.kugel, 0x241c14, 0.17, 1.05, 0, 0, 0, 0, 0.22, 0.12, 0.215);
    geoTeil(haupt, G.box, 0x0f0c0a, 0.28, 1.0, 0.055, 0, 0, 0, 0.03, 0.035, 0.04);
    geoTeil(haupt, G.box, 0x0f0c0a, 0.28, 1.0, -0.055, 0, 0, 0, 0.03, 0.035, 0.04);
    geoTeil(haupt, G.zyl, haut, 0.30, 0.86, 0.20, 0, 0, Math.PI / 2 - 0.15, 0.08, 0.42, 0.08);
    geoTeil(haupt, G.zyl, haut, 0.34, 0.82, -0.20, 0, 0, Math.PI / 2 - 0.05, 0.08, 0.44, 0.08);
    geoTeil(beinL, G.zyl, hose, 0, -0.22, 0, 0, 0, 0, 0.10, 0.44, 0.10);
    geoTeil(beinL, G.box, 0x1a1613, 0.045, -0.47, 0, 0, 0, 0, 0.17, 0.075, 0.105);
    geoTeil(beinR, G.zyl, hose, 0, -0.22, 0, 0, 0, 0, 0.10, 0.44, 0.10);
    geoTeil(beinR, G.box, 0x1a1613, 0.045, -0.47, 0, 0, 0, 0, 0.17, 0.075, 0.105);
  }
  var gruppe = new THREE.Group();
  var koerper = meshAus(verschmelze(haupt)); gruppe.add(koerper);
  var l = meshAus(verschmelze(beinL)); l.position.set(0, 0.52, 0.09); gruppe.add(l);
  var r = meshAus(verschmelze(beinR)); r.position.set(0, 0.52, -0.09); gruppe.add(r);
  return { gruppe: gruppe, koerper: koerper, beinL: l, beinR: r };
}

function modellGeist() {
  var teile = [];
  var blass = 0xc4d8f5, augen = 0x101624;
  geoTeil(teile, G.kugel, blass, 0, 0.68, 0, 0, 0, 0, 0.46, 0.50, 0.42);
  geoTeil(teile, G.kegel, blass, 0, 0.34, 0, Math.PI, 0, 0, 0.52, 0.55, 0.46);
  geoTeil(teile, G.kugel, blass, 0.02, 0.95, 0, 0, 0, 0, 0.30, 0.32, 0.30);
  geoTeil(teile, G.kugel, blass, 0.05, 0.72, 0.27, 0, 0, 0.9, 0.13, 0.30, 0.13);
  geoTeil(teile, G.kugel, blass, 0.05, 0.72, -0.27, 0, 0, 0.9, 0.13, 0.30, 0.13);
  geoTeil(teile, G.box, augen, 0.155, 0.98, 0.07, 0, 0, 0, 0.03, 0.06, 0.06);
  geoTeil(teile, G.box, augen, 0.155, 0.98, -0.07, 0, 0, 0, 0.03, 0.06, 0.06);
  geoTeil(teile, G.box, augen, 0.16, 0.88, 0, 0, 0, 0, 0.03, 0.03, 0.09);
  var gruppe = new THREE.Group();
  var k = meshAus(verschmelze(teile), MAT.geist, false);
  gruppe.add(k);
  return { gruppe: gruppe, koerper: k, geist: true };
}

function modellSpinne() {
  var koerper = [];
  var dunkel = 0x2b2320, bauch = 0x362a25, rot = 0xb42014;
  geoTeil(koerper, G.kugel, bauch, -0.12, 0.23, 0, 0, 0, 0, 0.34, 0.27, 0.30);
  geoTeil(koerper, G.kugel, dunkel, 0.12, 0.20, 0, 0, 0, 0, 0.22, 0.18, 0.20);
  geoTeil(koerper, G.box, rot, 0.225, 0.24, 0.05, 0, 0, 0, 0.02, 0.035, 0.035);
  geoTeil(koerper, G.box, rot, 0.225, 0.24, -0.05, 0, 0, 0, 0.02, 0.035, 0.035);
  geoTeil(koerper, G.box, rot, 0.215, 0.28, 0, 0, 0, 0, 0.02, 0.03, 0.03);
  var gruppe = new THREE.Group();
  var k = meshAus(verschmelze(koerper)); gruppe.add(k);
  function beinSeite(vorzeichen) {
    var teile = [];
    var xs = [0.17, 0.07, -0.04, -0.15];
    for (var i = 0; i < 4; i++) {
      var x = xs[i], zk = vorzeichen * (0.40 + (i === 0 || i === 3 ? -0.04 : 0.04));
      geoStrecke(teile, dunkel, x, 0.22, vorzeichen * 0.08, x + (i < 2 ? 0.05 : -0.05), 0.40, zk, 0.045);
      geoStrecke(teile, dunkel, x + (i < 2 ? 0.05 : -0.05), 0.40, zk, x + (i < 2 ? 0.09 : -0.09), 0.02, zk + vorzeichen * 0.14, 0.035);
    }
    return meshAus(verschmelze(teile));
  }
  var bl = beinSeite(1), br = beinSeite(-1);
  gruppe.add(bl); gruppe.add(br);
  return { gruppe: gruppe, koerper: k, beinL: bl, beinR: br, spinne: true };
}

/* =====================================================================
   Tuer: Rahmen + bewegliches Blatt (Drehachse am Pfosten)
   ===================================================================== */
function modellTuer() {
  basenSichern();
  var rahmen = [], blatt = [];
  var stein = 0x474a50, steinD = 0x393b40;
  // Pfosten und Sturz: schliessen den Durchgang bis zur Wandkrone (Gesamthoehe 2,06)
  geoTeil(rahmen, G.box, stein, -0.455, 0.90, 0, 0, 0, 0, 0.13, 1.80, 0.24);
  geoTeil(rahmen, G.box, stein, 0.455, 0.90, 0, 0, 0, 0, 0.13, 1.80, 0.24);
  geoTeil(rahmen, G.box, stein, 0, 1.77, 0, 0, 0, 0, 1.04, 0.09, 0.27);
  geoTeil(rahmen, G.box, steinD, 0, 1.92, 0, 0, 0, 0, 1.06, 0.21, 0.30);
  geoTeil(rahmen, G.box, 0x33353a, 0, 2.03, 0, 0, 0, 0, 1.12, 0.05, 0.34);
  var holz = [0x35261a, 0x2f2117, 0x3a2a1c];
  // Geschlossenes Blatt bis knapp unter den Sturz (keine Lichtspalte zwischen den Planken)
  for (var i = 0; i < 3; i++) geoTeil(blatt, G.box, holz[i], 0.14 + i * 0.28, 0.87, 0, 0, 0, 0, 0.28, 1.72, 0.075);
  geoTeil(blatt, G.box, 0x2f343a, 0.43, 0.34, 0, 0, 0, 0, 0.84, 0.085, 0.095);
  geoTeil(blatt, G.box, 0x2f343a, 0.43, 1.26, 0, 0, 0, 0, 0.84, 0.085, 0.095);
  geoTeil(blatt, G.zyl, 0x363b42, 0.70, 0.80, 0.075, 0, 0, 0, 0.09, 0.035, 0.09);
  geoTeil(blatt, G.ring, 0x363b42, 0.70, 0.73, 0.085, 0, 0, 0, 0.13, 0.13, 0.05);
  var gruppe = new THREE.Group();
  gruppe.add(meshAus(verschmelze(rahmen)));
  var dreh = new THREE.Group();
  dreh.position.set(-0.44, 0, 0.045);
  var blattMesh = meshAus(verschmelze(blatt));
  dreh.add(blattMesh);
  gruppe.add(dreh);
  return { gruppe: gruppe, dreh: dreh, blatt: blattMesh };
}

/* =====================================================================
   Treppe nach oben (Sichtzeichen im Treppenraum)
   ===================================================================== */
function modellTreppe() {
  basenSichern();
  var teile = [];
  var stein = 0x8d9096, stein2 = 0x74777d, seite = 0x5c5f66, rahmen = 0x3e4046;
  // Sechs offene Stufen, die nach +x ansteigen; oben ein dunkles Tor mit warmem Schein
  for (var i = 0; i < 6; i++) {
    var top = 0.16 * (i + 1);
    geoTeil(teile, G.box, i % 2 ? stein : stein2, -0.40 + i * 0.165, top / 2, 0, 0, 0, 0, 0.17, top, 0.82);
  }
  geoTeil(teile, G.box, rahmen, -0.43, 0.06, 0.42, 0, 0, 0, 0.06, 0.12, 0.06);
  geoTeil(teile, G.box, rahmen, -0.43, 0.06, -0.42, 0, 0, 0, 0.06, 0.12, 0.06);
  // Torbogen am oberen Ende (etwas niedriger als die Wand)
  geoTeil(teile, G.box, rahmen, 0.52, 1.36, 0.40, 0, 0, 0, 0.14, 0.80, 0.12);
  geoTeil(teile, G.box, rahmen, 0.52, 1.36, -0.40, 0, 0, 0, 0.14, 0.80, 0.12);
  geoTeil(teile, G.box, rahmen, 0.50, 1.82, 0, 0, 0, 0, 0.18, 0.14, 0.94);
  geoTeil(teile, G.box, 0x26282d, 0.50, 1.34, 0, 0, 0, 0, 0.10, 0.76, 0.68);
  var gruppe = new THREE.Group();
  gruppe.add(meshAus(verschmelze(teile)));
  var licht = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.72), MAT.glut);
  licht.position.set(0.448, 1.34, 0);
  licht.rotation.y = Math.PI / 2;
  gruppe.add(licht);
  return gruppe;
}

/* =====================================================================
   Deko-Modelle (Boden: Ursprung in Zellmitte, y=0;
   Wand: Ursprung an der Wandflaeche, Blick nach +z)
   ===================================================================== */
function dekoModell(art) {
  if (DEKO_GEO_CACHE[art]) return DEKO_GEO_CACHE[art];
  // Angemeldete Modellbauer haben Vorrang (Bibliothek, auch extern geladene Modelle)
  if (typeof DEKO_MODELL_BAUER !== "undefined" && DEKO_MODELL_BAUER[art]) {
    var eigen = DEKO_MODELL_BAUER[art]();
    if (eigen) { DEKO_GEO_CACHE[art] = eigen; return eigen; }
  }
  basenSicherin();
  var t = [], ausschnitt = null;
  // Einheitliche Farben aus der Bibliothek (DEKO_MAT in 22_deko3d.js)
  var holz = 0x4a3320, holzD = 0x2f2318, eisen = 0x3b3f45, rost = 0x6e4028, kno = 0xd6cdb6;
  if (typeof DEKO_MAT !== "undefined") { holz = DEKO_MAT.holz.farbe; holzD = DEKO_MAT.holzD.farbe; eisen = DEKO_MAT.eisen.farbe; rost = DEKO_MAT.rost.farbe; kno = DEKO_MAT.knochen.farbe; }
  if (art === "riss") {
    for (var i = 0; i < 5; i++) geoTeil(t, G.box, 0x121110, -0.2 + i * 0.1, 0.008, (i % 2 ? 0.04 : -0.05), 0, i * 0.5 - 0.5, 0, 0.42, 0.006, 0.022);
  } else if (art === "pfuetze") {
    geoTeil(t, G.scheibe, 0x141c22, 0.05, 0.012, -0.04, 0, 0.4, 0, 0.72, 0.010, 0.56);
    geoTeil(t, G.scheibe, 0x0f1519, -0.14, 0.014, 0.12, 0, 0, 0, 0.36, 0.010, 0.30);
  } else if (art === "blut") {
    geoTeil(t, G.scheibe, 0x3e0807, 0, 0.012, 0, 0, 0, 0, 0.66, 0.010, 0.58);
    geoTeil(t, G.scheibe, 0x4a0b09, 0.26, 0.013, 0.14, 0, 0.6, 0, 0.26, 0.010, 0.20);
    geoTeil(t, G.scheibe, 0x350706, -0.22, 0.013, -0.18, 0, 1.0, 0, 0.22, 0.010, 0.17);
  } else if (art === "stroh") {
    var rngS = texturRng(77);
    for (var s = 0; s < 12; s++) {
      geoTeil(t, G.box, s % 3 ? 0x8d7842 : 0xa08a4e, (rngS() - 0.5) * 0.6, 0.02 + s * 0.002, (rngS() - 0.5) * 0.6, 0, rngS() * 3.14, 0, 0.30 + rngS() * 0.14, 0.016, 0.022);
    }
  } else if (art === "knochen") {
    geoStrecke(t, kno, -0.22, 0.05, 0.08, 0.22, 0.05, 0.02, 0.055);
    geoStrecke(t, kno, -0.12, 0.04, -0.16, 0.16, 0.04, -0.22, 0.05);
    geoStrecke(t, kno, 0.02, 0.04, 0.16, 0.20, 0.18, -0.06, 0.045);
    geoTeil(t, G.kugel, kno, -0.16, 0.10, -0.16, 0, 0, 0, 0.17, 0.16, 0.18);
    geoTeil(t, G.box, 0x120f0c, -0.105, 0.115, -0.12, 0, 0, 0, 0.04, 0.045, 0.045);
    geoTeil(t, G.box, 0x120f0c, -0.105, 0.115, -0.20, 0, 0, 0, 0.04, 0.045, 0.045);
  } else if (art === "puppe") {
    geoTeil(t, G.kugel, 0xb9a58f, 0, 0.24, 0, 0, 0.4, 0.12, 0.20, 0.30, 0.16);
    geoTeil(t, G.box, 0x7a3347, 0, 0.12, 0, 0, 0.4, 0.12, 0.20, 0.22, 0.24);
    geoTeil(t, G.kugel, 0xd8cbb8, 0.05, 0.42, 0.03, 0, 0.4, 0.12, 0.24, 0.24, 0.22);
    geoTeil(t, G.kugel, 0x3e1a14, -0.02, 0.49, 0, 0, 0.4, 0.12, 0.25, 0.17, 0.22);
    geoTeil(t, G.box, 0x141010, 0.16, 0.44, 0.085, 0, 0.4, 0.12, 0.02, 0.035, 0.04);
    geoTeil(t, G.box, 0x141010, 0.16, 0.44, 0.0, 0, 0.4, 0.12, 0.02, 0.035, 0.04);
    geoStrecke(t, 0xb9a58f, 0.13, 0.20, 0.10, 0.24, 0.05, 0.24, 0.05);
    geoStrecke(t, 0xb9a58f, 0.13, 0.20, -0.08, 0.18, 0.05, -0.26, 0.05);
  } else if (art === "teddy") {
    var br = 0x6b5138, brD = 0x4a3724;
    geoTeil(t, G.kugel, br, 0, 0.15, 0, 0, 0, 0, 0.30, 0.28, 0.24);
    geoTeil(t, G.kugel, br, 0.02, 0.35, 0.02, 0, 0, 0, 0.24, 0.23, 0.23);
    geoTeil(t, G.kugel, brD, -0.01, 0.46, 0.10, 0, 0, 0, 0.09, 0.09, 0.06);
    geoTeil(t, G.kugel, brD, -0.01, 0.46, -0.07, 0, 0, 0, 0.09, 0.09, 0.06);
    geoTeil(t, G.kugel, 0x8f7452, 0.13, 0.33, 0.02, 0, 0, 0, 0.10, 0.09, 0.09);
    geoTeil(t, G.box, 0x14100c, 0.138, 0.33, 0.02, 0, 0, 0, 0.02, 0.035, 0.06);
    geoTeil(t, G.kugel, br, 0.05, 0.10, 0.19, 0.5, 0, 0, 0.11, 0.16, 0.11);
    geoTeil(t, G.kugel, br, 0.05, 0.10, -0.19, -0.5, 0, 0, 0.11, 0.16, 0.11);
  } else if (art === "fass") {
    geoTeil(t, G.zyl, holz, 0, 0.31, 0, 0, 0, 0, 0.54, 0.62, 0.54);
    geoTeil(t, G.zyl, eisen, 0, 0.14, 0, 0, 0, 0, 0.57, 0.045, 0.57);
    geoTeil(t, G.zyl, eisen, 0, 0.48, 0, 0, 0, 0, 0.57, 0.045, 0.57);
    geoTeil(t, G.zyl, holzD, 0, 0.625, 0, 0, 0, 0, 0.48, 0.02, 0.48);
  } else if (art === "kiste") {
    geoTeil(t, G.box, holz, 0, 0.25, 0, 0, 0, 0, 0.66, 0.50, 0.52);
    geoTeil(t, G.box, eisen, -0.18, 0.25, 0, 0, 0, 0, 0.06, 0.52, 0.54);
    geoTeil(t, G.box, eisen, 0.18, 0.25, 0, 0, 0, 0, 0.06, 0.52, 0.54);
    geoTeil(t, G.box, holzD, 0, 0.51, 0, 0, 0, 0, 0.68, 0.05, 0.54);
  } else if (art === "tisch") {
    geoTeil(t, G.box, holz, 0, 0.72, 0, 0, 0, 0, 0.96, 0.06, 0.68);
    geoTeil(t, G.box, holzD, -0.40, 0.36, 0.26, 0, 0, 0, 0.07, 0.72, 0.07);
    geoTeil(t, G.box, holzD, 0.40, 0.36, 0.26, 0, 0, 0, 0.07, 0.72, 0.07);
    geoTeil(t, G.box, holzD, -0.40, 0.36, -0.26, 0, 0, 0, 0.07, 0.72, 0.07);
    geoTeil(t, G.box, holzD, 0.40, 0.36, -0.26, 0, 0, 0, 0.07, 0.72, 0.07);
    geoTeil(t, G.box, rost, 0.18, 0.78, 0.08, 0, 0.4, 0, 0.26, 0.03, 0.035);
  } else if (art === "stuhl") {
    geoTeil(t, G.box, holz, 0, 0.42, 0, 0, 0, 0, 0.40, 0.05, 0.40);
    geoTeil(t, G.box, holzD, -0.15, 0.66, 0, 0, 0, 0, 0.05, 0.50, 0.38);
    geoTeil(t, G.box, holzD, -0.17, 0.20, 0.16, 0, 0, 0, 0.05, 0.40, 0.05);
    geoTeil(t, G.box, holzD, 0.17, 0.20, 0.16, 0, 0, 0, 0.05, 0.40, 0.05);
    geoTeil(t, G.box, holzD, -0.17, 0.20, -0.16, 0, 0, 0, 0.05, 0.40, 0.05);
    geoTeil(t, G.box, holzD, 0.17, 0.20, -0.16, 0, 0, 0, 0.05, 0.40, 0.05);
  } else if (art === "sarg") {
    geoTeil(t, G.box, 0x352c25, 0, 0.22, 0, 0, 0, 0, 0.64, 0.42, 0.96);
    geoTeil(t, G.box, 0x40352c, 0, 0.45, 0, 0, 0, 0, 0.60, 0.07, 0.92);
    geoTeil(t, G.box, eisen, 0, 0.49, 0.30, 0, 0, 0, 0.64, 0.03, 0.05);
    geoTeil(t, G.box, eisen, 0, 0.49, -0.30, 0, 0, 0, 0.64, 0.03, 0.05);
    geoTeil(t, G.box, eisen, 0, 0.492, 0, 0, 0, 0, 0.06, 0.02, 0.42);
    geoTeil(t, G.box, eisen, 0, 0.492, 0.02, 0, 0, 0, 0.32, 0.02, 0.06);
  } else if (art === "streckbank") {
    geoTeil(t, G.box, holzD, 0, 0.56, 0, 0, 0, 0, 0.98, 0.08, 0.52);
    geoTeil(t, G.box, holz, -0.43, 0.28, 0.22, 0, 0, 0, 0.08, 0.56, 0.08);
    geoTeil(t, G.box, holz, 0.43, 0.28, 0.22, 0, 0, 0, 0.08, 0.56, 0.08);
    geoTeil(t, G.box, holz, -0.43, 0.28, -0.22, 0, 0, 0, 0.08, 0.56, 0.08);
    geoTeil(t, G.box, holz, 0.43, 0.28, -0.22, 0, 0, 0, 0.08, 0.56, 0.08);
    geoTeil(t, G.zyl, holz, -0.44, 0.66, 0, 0, 0, 0, 0.16, 0.46, 0.16);
    geoTeil(t, G.zyl, eisen, 0.50, 0.62, 0, 0, 0, Math.PI / 2, 0.22, 0.06, 0.22);
    geoTeil(t, G.box, eisen, 0.56, 0.62, 0, 0, 0, 0.6, 0.04, 0.34, 0.04);
    geoTeil(t, G.box, 0x2c211a, 0, 0.61, 0, 0, 0, 0, 0.86, 0.018, 0.08);
    geoTeil(t, G.box, 0x2c211a, 0.10, 0.61, 0.10, 0, 0.7, 0, 0.70, 0.018, 0.05);
    geoTeil(t, G.box, 0x2c211a, -0.12, 0.61, -0.10, 0, -0.6, 0, 0.62, 0.018, 0.05);
    geoTeil(t, G.scheibe, 0x3a0807, 0.05, 0.605, -0.02, 0, 0, 0, 0.30, 0.012, 0.22);
  } else if (art === "kaefig") {
    geoTeil(t, G.scheibe, eisen, 0, 0.03, 0, 0, 0, 0, 0.62, 0.05, 0.62);
    geoTeil(t, G.kegel, eisen, 0, 0.97, 0, 0, 0, 0, 0.62, 0.16, 0.62);
    geoTeil(t, G.ring, eisen, 0, 0.88, 0, Math.PI / 2, 0, 0, 0.56, 0.56, 0.10);
    geoTeil(t, G.ring, eisen, 0, 0.46, 0, Math.PI / 2, 0, 0, 0.56, 0.56, 0.10);
    geoTeil(t, G.ring, eisen, 0, 0.06, 0, Math.PI / 2, 0, 0, 0.56, 0.56, 0.10);
    for (var k = 0; k < 8; k++) {
      var ang = k * Math.PI / 4;
      geoTeil(t, G.zyl, eisen, Math.cos(ang) * 0.27, 0.48, Math.sin(ang) * 0.27, 0, 0, 0, 0.03, 0.88, 0.03);
    }
    geoTeil(t, G.box, kno, 0.02, 0.09, 0.05, 0, 0.5, 0, 0.20, 0.08, 0.16);
  } else if (art === "saeule") {
    geoTeil(t, G.box, 0x7e8188, 0, 0.07, 0, 0, 0, 0, 0.46, 0.14, 0.46);
    geoTeil(t, G.zyl, 0x8d9096, 0, 1.0, 0, 0, 0, 0, 0.34, 1.72, 0.34);
    geoTeil(t, G.box, 0x7e8188, 0, 1.93, 0, 0, 0, 0, 0.44, 0.14, 0.44);
  } else if (art === "eimer") {
    geoTeil(t, G.zylSpitz, 0x4b4640, 0, 0.14, 0, Math.PI, 0, 0, 0.28, 0.28, 0.28);
    geoTeil(t, G.ring, 0x3a3632, 0, 0.28, 0, Math.PI / 2, 0, 0, 0.30, 0.30, 0.05);
  } else if (art === "gitter") {
    geoTeil(t, G.box, eisen, 0, 0.85, 0, 0, 0, 0, 0.92, 1.42, 0.05);
    for (var gb = 0; gb < 5; gb++) geoTeil(t, G.box, 0x1c1e22, -0.34 + gb * 0.17, 0.85, 0.03, 0, 0, 0, 0.10, 1.30, 0.04);
    for (var gq = 0; gq < 3; gq++) geoTeil(t, G.box, eisen, 0, 0.35 + gq * 0.5, 0.035, 0, 0, 0, 0.90, 0.045, 0.04);
  } else if (art === "kette") {
    geoTeil(t, G.box, eisen, 0, 1.92, 0.04, 0, 0, 0, 0.76, 0.06, 0.08);
    for (var ks = 0; ks < 2; ks++) {
      var kx = ks ? 0.24 : -0.24;
      for (var kr = 0; kr < 6; kr++) {
        geoTeil(t, G.ring, eisen, kx + (kr % 2 ? 0.02 : -0.02), 1.80 - kr * 0.105, 0.085 + kr * 0.015, 0, kr % 2 ? Math.PI / 2 : 0, 0, 0.105, 0.16, 0.05);
      }
      geoTeil(t, G.box, eisen, kx, 1.12, 0.16, 0, 0, 0, 0.05, 0.16, 0.05);
    }
  } else if (art === "spiegel") {
    geoTeil(t, G.box, 0x3a2a1c, 0, 1.2, 0, 0, 0, 0, 0.62, 1.14, 0.07);
    geoTeil(t, G.box, 0xa9bfd0, 0, 1.2, 0.045, 0, 0, 0, 0.48, 0.98, 0.02);
    geoTeil(t, G.box, 0x2e2116, 0, 1.2, 0.06, 0, 0, 0, 0.035, 0.98, 0.02);
    geoTeil(t, G.box, 0x2e2116, 0, 1.2, 0.06, 0, 0, 0, 0.48, 0.035, 0.02);
    geoTeil(t, G.box, 0x3a2a1c, 0, 0.60, 0.055, 0, 0, 0, 0.68, 0.06, 0.09);
  } else if (art === "werkzeug") {
    geoTeil(t, G.box, holzD, 0, 1.32, 0, 0, 0, 0, 0.84, 0.72, 0.05);
    geoTeil(t, G.box, rost, -0.24, 1.42, 0.05, 0, 0, 0.12, 0.05, 0.46, 0.04);
    geoTeil(t, G.box, rost, -0.30, 1.63, 0.05, 0, 0, 0, 0.16, 0.06, 0.04);
    geoTeil(t, G.box, rost, -0.19, 1.63, 0.05, 0, 0, 0, 0.16, 0.06, 0.04);
    geoTeil(t, G.box, eisen, 0.05, 1.32, 0.05, 0, 0, 0.05, 0.30, 0.10, 0.03);
    geoTeil(t, G.box, holz, 0.24, 1.36, 0.05, 0, 0, 0.5, 0.10, 0.24, 0.05);
    geoTeil(t, G.box, rost, 0.22, 1.10, 0.05, 0, 0, -0.2, 0.045, 0.42, 0.04);
    geoTeil(t, G.box, rost, 0.18, 0.92, 0.05, 0, 0, 0.5, 0.14, 0.05, 0.04);
  } else if (art === "kerzenhalter") {
    geoTeil(t, G.box, eisen, 0, 1.30, 0.06, 0, 0, 0, 0.10, 0.16, 0.10);
    geoTeil(t, G.box, eisen, 0, 1.36, 0.16, 0, 0, 0, 0.26, 0.04, 0.22);
    geoTeil(t, G.zyl, 0xd9c9a0, 0, 1.50, 0.20, 0, 0, 0, 0.07, 0.24, 0.07);
    geoTeil(t, G.kegel, 0xffd070, 0, 1.67, 0.20, 0, 0, 0, 0.065, 0.11, 0.065);
    geoTeil(t, G.zyl, 0xd9c9a0, 0.09, 1.44, 0.20, 0, 0, 0, 0.055, 0.13, 0.055);
    geoTeil(t, G.kegel, 0xffd070, 0.09, 1.545, 0.20, 0, 0, 0, 0.05, 0.09, 0.05);
  } else {
    geoTeil(t, G.box, 0x6a6d73, 0, 0.2, 0, 0, 0, 0, 0.3, 0.4, 0.3);
  }
  DEKO_GEO_CACHE[art] = verschmelze(t);
  return DEKO_GEO_CACHE[art];
}

/* ---- 35_szene3d.js ---- */
/* =====================================================================
   Three.js-Szene: Kamera, Taschenlampe, Schatten, Weltaufbau, Schleife
   ---------------------------------------------------------------------
   - Feste, schraege Draufsicht (ca. 54 Grad), Kamera folgt der Figur.
   - Echte gerichtete Taschenlampe (SpotLight mit dynamischen Schatten),
     kleine Streulichtquelle unmittelbar an der Linse.
   - Waende sind massive Koerper in voller Hoehe; Waende zwischen Kamera
     und Figur werden als niedriger Sockel abgeschnitten (keine Verdeckung).
   - Deko, Waende und Mauerkronen laufen als InstancedMesh.
   ===================================================================== */

var R3 = {
  bereit: false, renderer: null, szene: null, kamera: null,
  spot: null, spotZiel: null, spill: null, hem: null,
  welt: null, gruppe: null,
  tueren: [], gegnerFiguren: [], spielerFigur: null, partnerFigur: null,
  wandBody: null, wandCap: null, wandListe: [], wandCut: {},
  dekoWandListe: [], dekoMeshes: 0, dekoLichter: [], dekoLichtPool: [], dekoLichtAktiv: 0, zellen: [],
  treppe: null, staub: null,
  vorschau: null,
  strahl: null, ebene: null, mausV: null, zielV: null,
  schattenAktuell: 0, letzteBildZeit: 0,
  held: null, wandSchatten: null, wandMap: null, tuerMap: null, wandMeshes: null,
  zeitLetzte: 0,
  CAM_HOEHE: 8.1, CAM_TIEFE: 5.4, STUB_HOEHE: 0.22, DOOR_SWING: 1.55,
  spotBasis: 160, spillBasis: 2.4
};
var PROF = null;

function profilStarten(an) {
  PROF = an ? { n: 0, szene: 0, haupt: 0, schritt: 0, gesamt: 0, max: 0, letzte: 0 } : null;
  S.prof = PROF;
  return true;
}
function profilWerte() { return PROF ? kopie(PROF) : null; }

/* Weicher Lichtkegel der Taschenlampe: heller Kern, weicher Rand, leicht schmutzige Linse */
function lampeKegelTextur() {
  var c = document.createElement("canvas"); c.width = c.height = 256;
  var x = c.getContext("2d");
  var g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0.0, "#ffffff");
  g.addColorStop(0.34, "#faf7f1");
  g.addColorStop(0.58, "#dcd6ca");
  g.addColorStop(0.78, "#9c968b");
  g.addColorStop(0.93, "#3d3b36");
  g.addColorStop(1.0, "#000000");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  var rng = texturRng(909);
  for (var i = 0; i < 26; i++) {
    var px = 40 + rng() * 176, py = 40 + rng() * 176, r = 4 + rng() * 14;
    var rg = x.createRadialGradient(px, py, 0, px, py, r);
    rg.addColorStop(0, "rgba(0,0,0," + (0.04 + rng() * 0.05) + ")"); rg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = rg; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  var t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------- Aufbau ---------- */
function szeneInitialisieren() {
  if (R3.bereit) return true;
  var can = $("feld");
  if (!can || typeof THREE === "undefined") return false;
  materialienErzeugen();
  var r = new THREE.WebGLRenderer({ canvas: can, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.28;
  r.setClearColor(0x000000, 1);
  R3.renderer = r;
  R3.szene = new THREE.Scene();
  R3.szene.background = new THREE.Color(0x000000);
  R3.szene.fog = new THREE.FogExp2(0x000000, 0.044);
  R3.kamera = new THREE.PerspectiveCamera(42, 16 / 10, 0.15, 90);
  // Keine Grundbeleuchtung: ausserhalb der Lampe, Fackeln und Kerzen bleibt das Bild #000000.
  // Hemi- und Fuelllicht bleiben nur als Objekte fuer die Testbelichtung erhalten (Intensitaet 0).
  R3.hem = new THREE.HemisphereLight(0x3c4c78, 0x050508, 0);
  R3.hem.visible = false;
  R3.szene.add(R3.hem);
  R3.fuell = new THREE.DirectionalLight(0x8093bb, 0);
  R3.fuell.visible = false;
  R3.fuellZiel = new THREE.Object3D();
  R3.szene.add(R3.fuellZiel);
  R3.fuell.target = R3.fuellZiel;
  R3.szene.add(R3.fuell);
  // Eigenlicht der Figur: aus (nur die Taschenlampe und echte Lichtquellen beleuchten).
  R3.held = new THREE.PointLight(0xffe0bc, 0, 1.15, 2);
  R3.held.visible = false;
  R3.szene.add(R3.held);
  var spot = new THREE.SpotLight(0xffe6c4, 160, 17, 0.66, 0.55, 1.15);
  spot.map = lampeKegelTextur();
  spot.castShadow = true;
  spot.shadow.bias = -0.0016;
  spot.shadow.normalBias = 0.045;
  spot.shadow.camera.near = 0.35;
  spot.shadow.camera.far = 17;
  R3.spotZiel = new THREE.Object3D();
  R3.szene.add(R3.spotZiel);
  spot.target = R3.spotZiel;
  R3.spot = spot;
  R3.szene.add(spot);
  R3.spill = new THREE.PointLight(0xffdcae, 2.4, 1.7, 2);
  R3.spill.castShadow = true;
  R3.spill.shadow.mapSize.set(256, 256);
  R3.spill.shadow.camera.near = 0.08;
  R3.spill.shadow.camera.far = 2.0;
  R3.spill.shadow.bias = -0.004;
  R3.spill.shadow.normalBias = 0.03;
  R3.szene.add(R3.spill);
  // Fester Lichtpool fuer Fackeln und Kerzenleuchter: konstante Lichtzahl (kein Shader-Neubau),
  // die naechsten Lichtquellen werden je Bild auf die Spielfigur gelegt.
  R3.dekoLichtPool = [];
  for (var lp = 0; lp < 3; lp++) {
    var dl = new THREE.PointLight(0xffa552, 0, 4.6, 2);
    dl.position.set(0, -50, 0);
    dl.userData.deko = true;
    R3.szene.add(dl);
    R3.dekoLichtPool.push(dl);
  }
  R3.dekoLichtAktiv = 0;
  R3.strahl = new THREE.Raycaster();
  R3.ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  R3.mausV = new THREE.Vector2();
  R3.zielV = new THREE.Vector3();
  R3.schattenAktuell = 0;
  schattenAnwenden();
  R3.bereit = true;
  if (S.testModus) { window.__gdR3 = R3; window.__gdTHREE = THREE; }
  return true;
}

function szeneAnpassen() {
  if (!R3.bereit) return;
  var b = S.ansicht.b, h = S.ansicht.h, dpr = S.ansicht.dpr;
  R3.renderer.setPixelRatio(dpr);
  R3.renderer.setSize(b, h, false);
  R3.kamera.aspect = b / Math.max(1, h);
  R3.kamera.updateProjectionMatrix();
}

function schattenGroesse() { var s = SCHATTEN_STUFEN[S.schatten] || SCHATTEN_STUFEN.mittel; return s.groesse; }
function schattenAnwenden() {
  if (!R3.spot) return;
  var groesse = schattenGroesse();
  if (R3.schattenAktuell === groesse) return;
  R3.spot.shadow.mapSize.set(groesse, groesse);
  if (R3.spot.shadow.map) { R3.spot.shadow.map.dispose(); R3.spot.shadow.map = null; }
  R3.schattenAktuell = groesse;
}
function schattenSetzen(wert, still) {
  if (!SCHATTEN_STUFEN[wert]) return false;
  S.schatten = wert;
  S.schattenGewaehlt = true;
  speichernSchreiben(SPEICHER_SCHATTEN, wert);
  schattenAnwenden();
  if (!still) optionenMarkieren();
  return true;
}
function qualitaetSenken() {
  if (S.qualitaet > 0.6) S.qualitaet = Math.max(0.58, S.qualitaet - 0.14);
  else if (S.schatten !== "niedrig") schattenSetzen("niedrig", true);
  else return false;
  szeneAnpassen();
  return true;
}

/* ---------- Hilfen fuer den Weltspeicher ---------- */
function eigenGeo(geo) { geo.userData.eigen = true; return geo; }
function gruppeEntsorgen(gruppe) {
  if (!gruppe) return;
  if (gruppe.parent) gruppe.parent.remove(gruppe);
  gruppe.traverse(function (o) {
    if (o.geometry && o.geometry.userData && o.geometry.userData.eigen) o.geometry.dispose();
    if (o.isInstancedMesh && o.dispose) o.dispose();
  });
}

function bodenSchluessel(w, x, y) {
  var ri = raumIndexAt(w, x, y);
  if (ri < 0) return "steine";
  var typ = w.raeume[ri].typ;
  if (typ === "halle" || typ === "wachraum") return "pflaster";
  if (typ === "lager") return "erde";
  if (typ === "gewoelbe") return (ri % 2) ? "erde" : "steine";
  if (typ === "zelle") return (ri % 3) ? "steine" : "erde";
  return "steine";
}

function bodenBauen(w, gruppe) {
  var b = w.breite, h = w.hoehe;
  var puffer = {};
  function hole(key) {
    if (!puffer[key]) puffer[key] = { pos: [], nor: [], uv: [], col: [] };
    return puffer[key];
  }
  var rng = mulberry32(saatMischen(w.seed, 4711, 3));
  var i, x, y;
  for (y = 0; y < h; y++) {
    for (x = 0; x < b; x++) {
      i = y * b + x;
      if (w.felder[i] === 0) continue;
      var key2 = w.felder[i] === 2 ? "steine" : bodenSchluessel(w, x, y);
      var p = hole(key2);
      var ton = 0.86 + rng() * 0.22;
      if (key2 === "pflaster") ton *= 0.93;
      if (key2 === "erde") ton *= 1.04;
      // Randverschmutzung an den Waenden und grobe Feuchtigkeitsflecken
      for (var rd = 0; rd < 4; rd++) {
        var rx2 = x + (rd === 0 ? 1 : rd === 1 ? -1 : 0), ry2 = y + (rd === 2 ? 1 : rd === 3 ? -1 : 0);
        if (imFeld(w, rx2, ry2) && w.felder[ry2 * b + rx2] === 0) { ton *= 0.74; break; }
      }
      ton *= 0.93 + 0.07 * Math.sin(x * 0.37 + w.seed * 0.001) * Math.cos(y * 0.29 - w.seed * 0.002);
      var r = ton, g = ton, bl = ton * 0.99;
      var px = [x, x, x + 1, x + 1], pz = [y, y + 1, y + 1, y];
      var reihen = [0, 1, 2, 0, 2, 3];
      var uvs = [[x * 0.5, y * 0.5], [x * 0.5, (y + 1) * 0.5], [(x + 1) * 0.5, (y + 1) * 0.5], [(x + 1) * 0.5, y * 0.5]];
      for (var q = 0; q < 6; q++) {
        var e = reihen[q];
        p.pos.push(px[e], 0, pz[e]);
        p.nor.push(0, 1, 0);
        p.uv.push(uvs[e][0], uvs[e][1]);
        p.col.push(r, g, bl);
      }
    }
  }
  Object.keys(puffer).forEach(function (key3) {
    var p = puffer[key3];
    if (!p.pos.length) return;
    var geo = eigenGeo(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(p.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(p.uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(p.col, 3));
    geo.computeBoundingSphere();
    var m = new THREE.Mesh(geo, MAT.boden[key3] || MAT.boden.steine);
    m.receiveShadow = true;
    m.castShadow = false;
    m.matrixAutoUpdate = false;
    gruppe.add(m);
  });
}

/* ---------- Waende: schlanke Mauern aus Platten, Ecken ohne Ueberlappung ---------- */
function wandPlattenGeometrie(xlen, zlen) {
  var H = WAND_HOEHE;
  var g = new THREE.BoxGeometry(xlen, H, zlen);
  g.translate(xlen / 2, H / 2, zlen / 2);
  // UV: Steine laufen mit der Wandlaenge mit, Hoehe = WAND_HOEHE
  var uv = g.attributes.uv;
  for (var i = 0; i < uv.count; i++) {
    var f = Math.floor(i / 4);
    var u = uv.getX(i), v = uv.getY(i);
    if (f === 0 || f === 1) uv.setXY(i, u * zlen, v * H);
    else if (f === 4 || f === 5) uv.setXY(i, u * xlen, v * H);
    else uv.setXY(i, u * xlen, v * zlen);
  }
  uv.needsUpdate = true;
  return eigenGeo(g);
}
function wandKronenGeometrie(xlen, zlen) {
  var H = WAND_HOEHE, h = 0.13, u = 0.05;
  var g = new THREE.BoxGeometry(xlen + u * 2, h, zlen + u * 2);
  g.translate(xlen / 2, H + h / 2, zlen / 2);
  var uv = g.attributes.uv;
  for (var i = 0; i < uv.count; i++) {
    var f = Math.floor(i / 4);
    var a = uv.getX(i), b = uv.getY(i);
    if (f === 0 || f === 1) uv.setXY(i, a * zlen, b * h * 2);
    else if (f === 4 || f === 5) uv.setXY(i, a * xlen, b * h * 2);
    else uv.setXY(i, a * xlen, b * zlen);
  }
  uv.needsUpdate = true;
  return eigenGeo(g);
}

function waendeBauen(w, gruppe) {
  var b = w.breite, h = w.hoehe, T = WAND_DICKE, H = WAND_HOEHE;
  var zellen = [];
  var stuecke = { x: 0, z1: 0, zt: 0, z2: 0 };
  function istBoden(x, y) { return imFeld(w, x, y) && w.felder[y * b + x] !== 0; }
  var x, y;
  for (y = 0; y < h; y++) for (x = 0; x < b; x++) {
    if (w.felder[y * b + x] !== 0) continue;
    var n = istBoden(x, y - 1), s = istBoden(x, y + 1), wst = istBoden(x - 1, y), o = istBoden(x + 1, y);
    if (!n && !s && !wst && !o) continue; // innere Wandzelle: kein sichtbarer Koerper
    zellen.push({ x: x, y: y });
    if (n) stuecke.x++;
    if (s) stuecke.x++;
    if (wst || o) {
      var zl = 1 - (n ? T : 0) - (s ? T : 0);
      if (zl > 0.01) {
        var art = (n && s) ? "z2" : ((n || s) ? "zt" : "z1");
        if (wst) stuecke[art]++;
        if (o) stuecke[art]++;
      }
    }
  }
  if (!zellen.length) return;
  var m4 = new THREE.Matrix4();
  var farbe = new THREE.Color();
  var rng = mulberry32(saatMischen(w.seed, 991, 7));
  var geos = {
    x: [wandPlattenGeometrie(1, T), wandKronenGeometrie(1, T)],
    z1: [wandPlattenGeometrie(T, 1), wandKronenGeometrie(T, 1)],
    zt: [wandPlattenGeometrie(T, 1 - T), wandKronenGeometrie(T, 1 - T)],
    z2: [wandPlattenGeometrie(T, 1 - 2 * T), wandKronenGeometrie(T, 1 - 2 * T)]
  };
  var meshes = {};
  Object.keys(stuecke).forEach(function (art) {
    var anzahl = stuecke[art];
    if (!anzahl) return;
    var body = new THREE.InstancedMesh(geos[art][0], MAT.wand, anzahl);
    var cap = new THREE.InstancedMesh(geos[art][1], MAT.krone, anzahl);
    // Schatten werfen die unsichtbaren Vollkoerper (siehe unten) - auch im abgesenkten Zustand
    body.castShadow = false; body.receiveShadow = true;
    cap.castShadow = false; cap.receiveShadow = true;
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cap.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    meshes[art] = { body: body, cap: cap, index: 0, anzahl: anzahl };
  });
  R3.wandListe = [];
  R3.wandMap = {};
  for (var z = 0; z < zellen.length; z++) {
    var ze = zellen[z];
    R3.wandMap[ze.x + ":" + ze.y] = z;
    R3.wandListe.push({ x: ze.x, z: ze.y, h: H, ziel: H, aktiv: false, teile: [] });
  }
  function anhaengen(zi, art, cx, cz) {
    var m = meshes[art], wl = R3.wandListe[zi];
    var k = m.index++;
    wl.teile.push({ art: art, i: k, bx: cx, bz: cz });
    m4.makeTranslation(cx, 0, cz);
    m.body.setMatrixAt(k, m4);
    m4.makeTranslation(cx, H, cz);
    m.cap.setMatrixAt(k, m4);
    var ton = 0.80 + rng() * 0.18;
    farbe.setRGB(ton, ton, ton * 1.015);
    m.body.setColorAt(k, farbe);
    farbe.setRGB(ton * 1.04, ton * 1.04, ton * 1.05);
    m.cap.setColorAt(k, farbe);
  }
  for (var zi = 0; zi < zellen.length; zi++) {
    var zx = zellen[zi].x, zy = zellen[zi].y;
    var nn = istBoden(zx, zy - 1), ss = istBoden(zx, zy + 1), ww = istBoden(zx - 1, zy), oo = istBoden(zx + 1, zy);
    if (nn) anhaengen(zi, "x", zx, zy);
    if (ss) anhaengen(zi, "x", zx, zy + 1 - T);
    if (ww || oo) {
      var z0 = nn ? T : 0, zl2 = 1 - (ss ? T : 0) - z0;
      if (zl2 > 0.01) {
        var art2 = (nn && ss) ? "z2" : ((nn || ss) ? "zt" : "z1");
        if (ww) anhaengen(zi, art2, zx, zy + z0);
        if (oo) anhaengen(zi, art2, zx + 1 - T, zy + z0);
      }
    }
  }
  Object.keys(meshes).forEach(function (art3) {
    var m = meshes[art3];
    m.body.instanceMatrix.needsUpdate = true; m.cap.instanceMatrix.needsUpdate = true;
    if (m.body.instanceColor) m.body.instanceColor.needsUpdate = true;
    if (m.cap.instanceColor) m.cap.instanceColor.needsUpdate = true;
    gruppe.add(m.body); gruppe.add(m.cap);
  });
  R3.wandMeshes = meshes;
  // Unsichtbarer, voller Schattenwerfer je Wandzelle: abgesenkte Waende blockieren
  // Licht und Schattenwurf dadurch weiterhin so, als stuenden sie in voller Hoehe.
  var og = eigenGeo(new THREE.BoxGeometry(1, H, 1));
  og.translate(0, H / 2, 0);
  var occ = new THREE.InstancedMesh(og, MAT.schattenNur, zellen.length);
  occ.castShadow = true; occ.receiveShadow = false;
  occ.frustumCulled = false;
  for (var oi = 0; oi < zellen.length; oi++) { m4.makeTranslation(zellen[oi].x + 0.5, 0, zellen[oi].y + 0.5); occ.setMatrixAt(oi, m4); }
  occ.instanceMatrix.needsUpdate = true;
  gruppe.add(occ);
  R3.wandSchatten = occ;
}

function wandTeilSetzen(wl) {
  var H = WAND_HOEHE, s = wl.h / H, meshes = R3.wandMeshes;
  if (!meshes) return;
  var m4 = R3._m4 || (R3._m4 = new THREE.Matrix4());
  for (var i = 0; i < wl.teile.length; i++) {
    var tl = wl.teile[i], m = meshes[tl.art];
    if (!m) continue;
    m4.makeScale(1, s, 1); m4.setPosition(tl.bx, 0, tl.bz);
    m.body.setMatrixAt(tl.i, m4);
    m4.makeTranslation(tl.bx, wl.h, tl.bz);
    m.cap.setMatrixAt(tl.i, m4);
    m.body.instanceMatrix.needsUpdate = true; m.cap.instanceMatrix.needsUpdate = true;
  }
}

/* Blickziele: eigene Figur (Koerper, Kopf, Umriss), Blickrichtung, Mitspieler */
function sichtzieleSammeln() {
  var ziele = [];
  if (S.phase !== "spiel" && S.phase !== "pause") return ziele;
  // Nur die Figuren selbst sind Blickziele. Das Zielkreuz am Boden (Blickrichtung) zaehlt
  // absichtlich NICHT: sonst wurden beim Drehen der Figur ganze Waende kurz absinken und
  // wieder auftauchen ("zeitweise verschwindende Mauern"), obwohl sie die Figur nicht verdecken.
  function figur(x, z) {
    ziele.push([x, 0.30, z], [x, 0.86, z]);
    for (var k = 0; k < 4; k++) {
      var a = k * Math.PI / 2 + Math.PI / 4;
      ziele.push([x + Math.cos(a) * 0.50, 0.25, z + Math.sin(a) * 0.50]);
    }
  }
  var sp = S.spieler;
  if (sp && !sp.tot) figur(sp.x, sp.y);
  if (S.partner && !S.partner.tot) figur(S.partner.x, S.partner.y);
  return ziele;
}

/* Verdeckungslogik: nur Waende, die wirklich zwischen Kamera und Blickziel liegen,
   werden gerade so weit abgesenkt, dass der Strahl frei wird. Alles andere bleibt stehen. */
function wandVerdeckungAktualisieren(dt) {
  if (!R3.wandListe || !R3.wandListe.length || !R3.kamera || !R3.wandMap) return;
  var H = WAND_HOEHE, minH = R3.STUB_HOEHE, cam = R3.kamera.position;
  var zellZiel = {}, tuerZiel = {};
  var ziele = sichtzieleSammeln();
  for (var z = 0; z < ziele.length; z++) {
    var tx = ziele[z][0], ty = ziele[z][1], tz = ziele[z][2];
    var dx = tx - cam.x, dy = ty - cam.y, dz = tz - cam.z;
    var len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.3) continue;
    var schritte = Math.ceil(len / 0.10);
    for (var i = 1; i < schritte; i++) {
      var t = i / schritte;
      var cx = Math.floor(cam.x + dx * t), cz = Math.floor(cam.z + dz * t);
      var key = cx + ":" + cz;
      var y = cam.y + dy * t;
      if (y >= H + 0.42) continue; // Strahl liegt ueber Wand und Krone
      var wi = R3.wandMap[key];
      if (wi !== undefined) {
        var req = y - 0.22;
        if (req < minH) req = minH;
        if (req < H && (zellZiel[key] === undefined || req < zellZiel[key])) zellZiel[key] = req;
      } else if (R3.tuerMap && R3.tuerMap[key] && R3.tuerMap[key].tu.oeffnung <= 0.08) {
        var tr = R3.tuerMap[key];
        var reqT = y - 0.16;
        if (reqT < 0.12) reqT = 0.12;
        if (reqT < tr.dh && (tuerZiel[key] === undefined || reqT < tuerZiel[key])) tuerZiel[key] = reqT;
      }
    }
  }
  var f = 1 - Math.exp(-(dt || 0.016) * 10);
  var dtt = dt || 0.016;
  for (var w = 0; w < R3.wandListe.length; w++) {
    var wl = R3.wandListe[w];
    var tgt = zellZiel[wl.x + ":" + wl.z];
    if (tgt === undefined) {
      // Hysterese: eine abgesenkte Wand richtet sich erst auf, wenn sie eine Weile frei ist
      if (wl.ziel < H) {
        wl.freizeit = (wl.freizeit || 0) + dtt;
        if (wl.freizeit < 0.24) tgt = wl.ziel;
      }
    } else wl.freizeit = 0;
    if (tgt === undefined) tgt = H;
    if (wl.ziel !== tgt) { wl.ziel = tgt; wl.aktiv = true; if (tgt < H) wl.freizeit = 0; }
    if (!wl.aktiv) continue;
    var neu = wl.h + (wl.ziel - wl.h) * f;
    if (Math.abs(neu - wl.ziel) < 0.008) { neu = wl.ziel; wl.aktiv = false; }
    if (neu !== wl.h) { wl.h = neu; wandTeilSetzen(wl); }
  }
  for (var d = 0; d < R3.tueren.length; d++) {
    var tu = R3.tueren[d];
    var tz2 = tuerZiel[tu.key];
    if (tz2 === undefined || tu.tu.oeffnung > 0.08) tz2 = tu.dh;
    tu.ziel = tz2;
    if (Math.abs(tu.h - tu.ziel) > 0.004) {
      tu.h += (tu.ziel - tu.h) * f;
      tu.gruppe.scale.y = tu.h / tu.dh;
    }
  }
  if (R3.dekoWandListe.length) {
    var m4 = R3._m4 || (R3._m4 = new THREE.Matrix4());
    var dg = false;
    for (var q = 0; q < R3.dekoWandListe.length; q++) {
      var dw = R3.dekoWandListe[q];
      var wi2 = R3.wandMap[dw.wx + ":" + dw.wy];
      var versteckt = !(wi2 !== undefined && R3.wandListe[wi2].h > H * 0.86);
      if (versteckt === dw.versteckt) continue;
      dw.versteckt = versteckt;
      m4.copy(dw.basis);
      if (versteckt) m4.setPosition(0, -60, 0);
      dw.mesh.setMatrixAt(dw.index, m4);
      dg = true;
    }
    if (dg) for (var q2 = 0; q2 < R3.dekoWandListe.length; q2++) R3.dekoWandListe[q2].mesh.instanceMatrix.needsUpdate = true;
  }
  // Wandgrafiken (Bildebenen an der Wand) verschwinden mit der abgesenkten Wand
  if (R3.dekoWandBild && R3.dekoWandBild.length) {
    for (var db = 0; db < R3.dekoWandBild.length; db++) {
      var bw = R3.dekoWandBild[db];
      var wi3 = R3.wandMap[bw.wx + ":" + bw.wy];
      var sichtbarW = !!(wi3 !== undefined && R3.wandListe[wi3].h > H * 0.86);
      bw.mesh.visible = sichtbarW;
      if (bw.halter) bw.halter.visible = sichtbarW;
    }
  }
}

function dekoBauen(w, gruppe) {
  var nachArt = {}, wandArt = {}, grafik = [];
  R3.dekoGrafik = { zahl: { billboard: 0, flaeche: 0, boden: 0, wand: 0, textur: 0, glb: 0 }, objekte: [] };
  R3.billboards = []; R3.dekoWandBild = []; R3.dekoLichter = [];
  for (var i = 0; i < w.dekos.length; i++) {
    var d = w.dekos[i];
    var katalog = DEKO_KATALOG[d.art];
    if (!katalog) continue;
    // Bildgrafiken (PNG/WebP) und GLB-Modelle werden einzeln gebaut (eigene Materialien/Ausrichtung)
    if (katalog.bild || (katalog.modell && katalog.modell.art === "glb")) { grafik.push(d); continue; }
    if (d.wand) {
      if (!wandArt[d.art]) wandArt[d.art] = [];
      wandArt[d.art].push(d);
    } else {
      if (!nachArt[d.art]) nachArt[d.art] = [];
      nachArt[d.art].push(d);
    }
  }
  var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  var achseY = new THREE.Vector3(0, 1, 0);
  Object.keys(nachArt).forEach(function (art) {
    var liste = nachArt[art];
    var geo = dekoModell(art);
    var mesh = new THREE.InstancedMesh(geo, MAT.deko, liste.length);
    // Schattenregeln kommen aus der Deko-Bibliothek
    mesh.castShadow = dekoSchattenWirft(art);
    mesh.receiveShadow = dekoEmpfaengtSchatten(art);
    for (var j = 0; j < liste.length; j++) {
      var d2 = liste[j];
      p.set(d2.x + 0.5, 0, d2.y + 0.5);
      q.setFromAxisAngle(achseY, d2.ausr === "v" ? Math.PI / 2 : 0);
      m4.compose(p, q, s);
      mesh.setMatrixAt(j, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = true;
    gruppe.add(mesh);
    R3.dekoMeshes++;
  });
  Object.keys(wandArt).forEach(function (art) {
    var liste = wandArt[art];
    var geo = dekoModell(art);
    var mesh = new THREE.InstancedMesh(geo, MAT.deko, liste.length);
    mesh.castShadow = dekoSchattenWirft(art);
    mesh.receiveShadow = dekoEmpfaengtSchatten(art);
    for (var j = 0; j < liste.length; j++) {
      var d2 = liste[j];
      var basis = new THREE.Matrix4();
      if (d2.seite === "N") { p.set(d2.fx + 0.5, 0, d2.fy); q.setFromAxisAngle(achseY, 0); }
      else if (d2.seite === "S") { p.set(d2.fx + 0.5, 0, d2.fy + 1); q.setFromAxisAngle(achseY, Math.PI); }
      else if (d2.seite === "W") { p.set(d2.fx, 0, d2.fy + 0.5); q.setFromAxisAngle(achseY, Math.PI / 2); }
      else { p.set(d2.fx + 1, 0, d2.fy + 0.5); q.setFromAxisAngle(achseY, -Math.PI / 2); }
      basis.compose(p, q, s);
      mesh.setMatrixAt(j, basis);
      R3.dekoWandListe.push({ mesh: mesh, index: j, basis: basis.clone(), wx: d2.x, wy: d2.y, versteckt: false });
    }
    mesh.instanceMatrix.needsUpdate = true;
    gruppe.add(mesh);
    R3.dekoMeshes++;
  });
  for (var gg = 0; gg < grafik.length; gg++) {
    if (dekoGrafikBauen(grafik[gg], DEKO_KATALOG[grafik[gg].art], gruppe)) R3.dekoMeshes++;
  }
}

/* ---------- Gefaengniszellen: Steintrennwaende, Sturz, Schwelle und eiserne Gittertuer ---------- */
function zellenBauen(w, gruppe) {
  R3.zellen = [];
  if (!R3.dekoGrafik) R3.dekoGrafik = { zahl: { billboard: 0, flaeche: 0, boden: 0, wand: 0, textur: 0, glb: 0 }, objekte: [] };
  var liste = w.zellen || [];
  if (!liste.length) return;
  var H = WAND_HOEHE;
  var gat = DEKO_KATALOG.gittertuerBild;
  if (!gat || !gat.bild) return;
  var gmat = dekoBildMaterial(gat.bild.datei, gat);
  var qgeo = DEKO_GEO_BILD.zelleQuader;
  if (!qgeo) { qgeo = eigenGeo(new THREE.BoxGeometry(1, 1, 1)); qgeo.translate(0, 0.5, 0); DEKO_GEO_BILD.zelleQuader = qgeo; }
  var gGeo = DEKO_GEO_BILD.zelleGitter;
  if (!gGeo) { gGeo = new THREE.PlaneGeometry(0.985, 1.78); gGeo.translate(0, 0.89, 0); gGeo = eigenGeo(gGeo); DEKO_GEO_BILD.zelleGitter = gGeo; }
  var istZelle = {};
  for (var i = 0; i < liste.length; i++) istZelle[liste[i].x + ":" + liste[i].y] = liste[i];
  var stein = [], gitter = [];
  for (var z = 0; z < liste.length; z++) {
    var c = liste[z];
    if (c.seite === "N") {
      if (!istZelle[(c.x - 1) + ":" + c.y]) stein.push([c.x + 0.05, 0, c.y + 0.49, 0.10, H, 0.98]);
      if (!istZelle[(c.x + 1) + ":" + c.y]) stein.push([c.x + 0.95, 0, c.y + 0.49, 0.10, H, 0.98]);
      else stein.push([c.x + 1.00, 0, c.y + 0.49, 0.10, H, 0.98]);
      stein.push([c.x + 0.5, 1.78, c.y + 1 - 0.075, 1.0, 0.27, 0.15]);
      stein.push([c.x + 0.5, 0, c.y + 1 - 0.06, 1.0, 0.07, 0.12]);
      gitter.push([c.x + 0.5, 0, c.y + 1 - 0.025, 0]);
    } else {
      if (!istZelle[c.x + ":" + (c.y - 1)]) stein.push([c.x + 0.49, 0, c.y + 0.05, 0.98, H, 0.10]);
      if (!istZelle[c.x + ":" + (c.y + 1)]) stein.push([c.x + 0.49, 0, c.y + 0.95, 0.98, H, 0.10]);
      else stein.push([c.x + 0.49, 0, c.y + 1.00, 0.98, H, 0.10]);
      stein.push([c.x + 1 - 0.075, 1.78, c.y + 0.5, 0.15, 0.27, 1.0]);
      stein.push([c.x + 1 - 0.06, 0, c.y + 0.5, 0.12, 0.07, 1.0]);
      gitter.push([c.x + 1 - 0.025, 0, c.y + 0.5, Math.PI / 2]);
    }
  }
  var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), achseY = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  var steinMesh = new THREE.InstancedMesh(qgeo, MAT.wand, stein.length);
  steinMesh.castShadow = true; steinMesh.receiveShadow = true;
  for (var si = 0; si < stein.length; si++) {
    var st = stein[si];
    p.set(st[0], st[1], st[2]); s.set(st[3], st[4], st[5]);
    m4.compose(p, q.identity(), s);
    steinMesh.setMatrixAt(si, m4);
  }
  steinMesh.instanceMatrix.needsUpdate = true;
  gruppe.add(steinMesh);
  var gitterMesh = new THREE.InstancedMesh(gGeo, gmat, gitter.length);
  gitterMesh.castShadow = false; gitterMesh.receiveShadow = true;
  for (var gi = 0; gi < gitter.length; gi++) {
    var gt = gitter[gi];
    p.set(gt[0], gt[1], gt[2]); s.set(1, 1, 1);
    q.setFromAxisAngle(achseY, gt[3]);
    m4.compose(p, q, s);
    gitterMesh.setMatrixAt(gi, m4);
  }
  gitterMesh.instanceMatrix.needsUpdate = true;
  gruppe.add(gitterMesh);
  function bildSetzen(art, datei, breite, hoehe, basisY, px, pz) {
    var e = DEKO_KATALOG[art];
    var mat = e ? dekoBildMaterial(datei, e) : null;
    if (!mat) return null;
    var geo = new THREE.PlaneGeometry(breite, hoehe);
    geo.translate(0, hoehe / 2, 0);
    var m = new THREE.Mesh(eigenGeo(geo), mat);
    m.position.set(px, basisY, pz);
    m.castShadow = false; m.receiveShadow = true;
    gruppe.add(m);
    return m;
  }
  for (var z2 = 0; z2 < liste.length; z2++) {
    var c2 = liste[z2];
    var fx, fz, gx, gz;
    if (c2.seite === "N") { gx = c2.x + 0.5; gz = c2.y + 1 - 0.025; fx = c2.x + 0.5; fz = c2.y + 0.56; }
    else { gx = c2.x + 1 - 0.025; gz = c2.y + 0.5; fx = c2.x + 0.56; fz = c2.y + 0.5; }
    var eintrag = { x: c2.x, y: c2.y, seite: c2.seite, art: c2.art, untot: c2.untot, kette: !!c2.kette,
      gitter: { x: Math.round(gx * 100) / 100, z: Math.round(gz * 100) / 100, hoehe: 1.78 }, figur: null };
    if (c2.art === "untot" && c2.untot >= 0) {
      var uArt = "untot" + (c2.untot + 1), uE = DEKO_KATALOG[uArt];
      if (uE && uE.bild) {
        var b = uE.bild;
        var fm = bildSetzen(uArt, b.datei, b.breite, b.hoehe, 0, fx, fz);
        if (fm) {
          R3.billboards.push({ mesh: fm, art: uArt, kugel: false });
          R3.dekoGrafik.objekte.push({ art: uArt, typ: "billboard", x: c2.x, y: c2.y, datei: b.datei, hybrid: false, behindGitter: true, fertig: false, fehler: "" });
          R3.dekoGrafik.zahl.billboard++;
          eintrag.figur = { x: Math.round(fx * 100) / 100, z: Math.round(fz * 100) / 100, hoehe: b.hoehe };
        }
      }
    }
    if (c2.kette) {
      var kE = DEKO_KATALOG.ketteHaengend;
      if (kE && kE.bild) {
        var km = bildSetzen("ketteHaengend", kE.bild.datei, 0.18, 0.92, 0.86, gx > fx ? fx + 0.12 : fx, gz > fz ? fz + 0.12 : fz);
        if (km) R3.billboards.push({ mesh: km, art: "ketteHaengend", kugel: false });
      }
    }
    R3.zellen.push(eintrag);
  }
}

function tuerenBauen(w, gruppe) {
  R3.tueren = [];
  R3.tuerMap = {};
  for (var i = 0; i < w.tueren.length; i++) {
    var tu = w.tueren[i];
    var r = w.raeume[tu.raum];
    // Tuer sitzt an der Raumgrenze zum Gang (dort, wo die Mauerflucht endet)
    var px = tu.x + 0.5, pz = tu.y + 0.5;
    if (r) {
      if (tu.achse === "x") px = (tu.x === r.x) ? tu.x : tu.x + 1;
      else pz = (tu.y === r.y) ? tu.y : tu.y + 1;
    }
    var modell = modellTuer();
    modell.gruppe.position.set(px, 0, pz);
    modell.gruppe.rotation.y = tu.achse === "x" ? Math.PI / 2 : 0;
    var dxr = r ? r.zentrumX - px : 0, dyr = r ? r.zentrumY - pz : 0;
    // lokale +z-Richtung in Welt: bei achse x zeigt sie nach +x, sonst nach +z
    var lz = tu.achse === "x" ? dxr : dyr;
    var schwung = lz >= 0 ? -1 : 1;
    modell.gruppe.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); });
    gruppe.add(modell.gruppe);
    var eintrag = { tu: tu, dreh: modell.dreh, schwung: schwung, gruppe: modell.gruppe, px: px, pz: pz, key: tu.x + ":" + tu.y, dh: 2.06, h: 2.06, ziel: 2.06 };
    R3.tueren.push(eintrag);
    R3.tuerMap[eintrag.key] = eintrag;
  }
}

function treppeBauen(w, gruppe) {
  if (!w.treppe) return;
  var modell = modellTreppe();
  modell.position.set(w.treppe.x, 0, w.treppe.y);
  // hohe Seite (Tor) moeglichst an eine Wand stellen
  var richtungen = [[0, -1], [1, 0], [-1, 0], [0, 1]];
  var zx = w.treppeZelle.x, zy = w.treppeZelle.y, beste = null;
  for (var i = 0; i < richtungen.length; i++) {
    var nx = zx + richtungen[i][0], ny = zy + richtungen[i][1];
    if (!imFeld(w, nx, ny) || w.felder[zellIndex(w, nx, ny)] === 0) { beste = richtungen[i]; break; }
  }
  if (beste) modell.rotation.y = -Math.atan2(beste[1], beste[0]);
  modell.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); });
  gruppe.add(modell);
  R3.treppe = modell;
}

function gegnerFigurBauen(e, gruppe) {
  var modell = modellGegner(e.art);
  modell.gruppe.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); });
  var startX = e.x, startY = e.y;
  modell.gruppe.position.set(startX, 0, startY);
  figurSchattenSetzen(modell, e.art);
  gruppe.add(modell.gruppe);
  return { e: e, modell: modell, art: e.art, basisY: 0 };
}

function welt3DAufbauen(w, alsVorschau) {
  if (!R3.bereit) return false;
  if (!alsVorschau) {
    if (R3.gruppe) { gruppeEntsorgen(R3.gruppe); R3.gruppe = null; }
    if (R3.vorschau) { gruppeEntsorgen(R3.vorschau.gruppe); R3.vorschau = null; }
    R3.welt = null; R3.tueren = []; R3.gegnerFiguren = [];
    R3.spielerFigur = null; R3.partnerFigur = null; R3.treppe = null; R3.staub = null;
    R3.wandBody = null; R3.wandCap = null; R3.wandListe = []; R3.wandCut = {}; R3.dekoWandListe = []; R3.dekoMeshes = 0;
    R3.billboards = []; R3.dekoWandBild = []; R3.dekoGrafik = null;
    R3.wandSchatten = null; R3.wandMap = null; R3.tuerMap = null; R3.wandMeshes = null;
    R3.dekoLichter = []; R3.dekoLichtAktiv = 0; R3.zellen = [];
  } else if (R3.vorschau) {
    gruppeEntsorgen(R3.vorschau.gruppe);
    R3.vorschau = null;
  }
  var gruppe = new THREE.Group();
  gruppe.matrixAutoUpdate = true;
  bodenBauen(w, gruppe);
  waendeBauen(w, gruppe);
  dekoBauen(w, gruppe);
  zellenBauen(w, gruppe);
  tuerenBauen(w, gruppe);
  treppeBauen(w, gruppe);
  if (alsVorschau) {
    R3.szene.add(gruppe);
    var sr = w.raeume.find(function (r) { return r.typ === "start"; }) || w.raeume[0];
    R3.vorschau = {
      gruppe: gruppe, welt: w,
      zx: sr.zentrumX, zz: sr.zentrumY,
      radius: Math.max(1.3, Math.min(2.1, Math.min(sr.w, sr.h) * 0.32)),
      hoehe: 3.4
    };
    // Figur und Licht fuer die Vorschau
    R3.dekoWandListe = []; R3.wandListe = []; R3.wandBody = null; R3.wandCap = null;
    var vfig = modellFigur("boy");
    vfig.gruppe.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); if (o.isMesh) o.layers.enable(1); });
    R3.vorschau.figur = vfig;
    R3.vorschau.szeneGroesse = Math.min(w.breite, w.hoehe);
    gruppe.add(vfig.gruppe);
    R3.spot.visible = true; R3.spill.visible = true;
    return true;
  }
  R3.spielerFigur = modellFigur(S.spieler.rolle === "girl" ? "girl" : "boy");
  R3.spielerFigur.gruppe.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); if (o.isMesh) o.layers.enable(1); });
  figurSchattenSetzen(R3.spielerFigur, "held");
  R3.spielerFigur.gruppe.visible = true;
  gruppe.add(R3.spielerFigur.gruppe);
  R3.partnerFigur = modellFigur("girl");
  R3.partnerFigur.gruppe.traverse(function (o) { if (o.geometry) eigenGeo(o.geometry); if (o.isMesh) o.layers.enable(1); });
  figurSchattenSetzen(R3.partnerFigur, "held");
  R3.partnerFigur.gruppe.visible = false;
  gruppe.add(R3.partnerFigur.gruppe);
  for (var i = 0; i < w.gegner.length; i++) R3.gegnerFiguren.push(gegnerFigurBauen(w.gegner[i], gruppe));
  R3.szene.add(gruppe);
  R3.gruppe = gruppe;
  R3.welt = w;
  R3.spot.visible = true; R3.spill.visible = true;
  if (S.kamera && S.kamera.bereit) kameraSetzen();
  // Shader vorwaermen, damit das erste Bild nicht haengt
  try { R3.renderer.compile(R3.szene, R3.kamera); } catch (err) {}
  return true;
}

function welt3DEntsorgen() {
  if (R3.gruppe) { gruppeEntsorgen(R3.gruppe); R3.gruppe = null; }
  if (R3.vorschau) { gruppeEntsorgen(R3.vorschau.gruppe); R3.vorschau = null; }
  R3.welt = null; R3.tueren = []; R3.gegnerFiguren = []; R3.spielerFigur = null; R3.partnerFigur = null;
  R3.treppe = null; R3.staub = null; R3.wandBody = null; R3.wandCap = null;
  R3.wandListe = []; R3.wandCut = {}; R3.dekoWandListe = []; R3.dekoMeshes = 0;
  R3.wandSchatten = null; R3.wandMap = null; R3.tuerMap = null; R3.wandMeshes = null;
  R3.dekoLichter = []; R3.dekoLichtAktiv = 0; R3.zellen = [];
}

/* ---------- Kamera ---------- */
function kameraPortraitFaktor() {
  var b = S.ansicht.b || 1280, h = S.ansicht.h || 800;
  var aspect = b / Math.max(1, h);
  return aspect < 1.15 ? Math.min(1.7, 1.15 / aspect) : 1;
}
function kameraSetzen() {
  if (!R3.kamera) return;
  var f = kameraPortraitFaktor();
  var zx = S.kamera.x, zz = S.kamera.y;
  R3.kamera.position.set(zx, R3.CAM_HOEHE * f, zz + R3.CAM_TIEFE * f);
  R3.kamera.lookAt(zx, 0.55, zz);
  if (R3.fuell) { R3.fuell.position.copy(R3.kamera.position); R3.fuellZiel.position.set(zx, 0, zz); R3.fuellZiel.updateMatrixWorld(); }
}
function mausWeltPunkt(mx, my) {
  if (!R3.bereit || !R3.kamera) return null;
  var b = S.ansicht.b || 1, h = S.ansicht.h || 1;
  var nx = (mx / b) * 2 - 1, ny = -(my / h) * 2 + 1;
  R3.kamera.updateMatrixWorld();
  R3.mausV.set(nx, ny);
  R3.strahl.setFromCamera(R3.mausV, R3.kamera);
  var treffer = R3.strahl.ray.intersectPlane(R3.ebene, R3.zielV);
  if (!treffer) return null;
  return { x: treffer.x, y: treffer.z };
}

/* ---------- Licht ---------- */
function lampeSetzen(px, pz, aim, an) {
  if (!R3.spot) return;
  var ax = Math.cos(aim), az = Math.sin(aim);
  var lx = px + ax * 0.50 + az * 0.19;
  var lz = pz + az * 0.50 - ax * 0.19;
  var ly = 0.76;
  R3.spot.position.set(lx, ly, lz);
  R3.spotZiel.position.set(lx + ax * 4.2, 0.0, lz + az * 4.2);
  R3.spotZiel.updateMatrixWorld();
  R3.spill.position.set(lx + ax * 0.10, ly + 0.04, lz + az * 0.10);
  R3.spot.visible = !!an; R3.spill.visible = !!an;
  var fl = 1 + Math.sin(S.zeit * 13.7) * 0.022 + Math.sin(S.zeit * 7.3 + 1.3) * 0.018;
  R3.spot.intensity = R3.spotBasis * fl;
  R3.spill.intensity = R3.spillBasis * fl;
}

function figurBewegen(fig, x, z, aim, bewegt, phase, sichtbar) {
  if (!fig) return;
  fig.gruppe.visible = !!sichtbar;
  if (!sichtbar) return;
  fig.gruppe.position.set(x, 0, z);
  fig.gruppe.rotation.y = -aim;
  if (fig.beinL) {
    var s = bewegt ? Math.sin(phase) : 0;
    fig.beinL.rotation.z = s * 0.62;
    fig.beinR.rotation.z = -s * 0.62;
    if (fig.arm) fig.arm.rotation.z = -s * 0.42;
    if (fig.koerper) fig.koerper.position.y = bewegt ? Math.abs(Math.cos(phase)) * 0.025 : 0;
  }
}

function gegnerBewegen() {
  if (!R3.gegnerFiguren.length) return;
  var rest = S.gegnerRest || 0;
  for (var i = 0; i < R3.gegnerFiguren.length; i++) {
    var g = R3.gegnerFiguren[i], e = g.e, m = g.modell;
    var ex = e.vonX + (e.x - e.vonX) * rest;
    var ez = e.vonY + (e.y - e.vonY) * rest;
    var phase = S.zeit * (e.tempo || 1.5) * (g.art === "spinne" ? 5.4 : 4.0) + e.id * 1.7;
    if (g.art === "geist") {
      var schweben = 0.26 + Math.sin(S.zeit * 1.7 + e.id) * 0.09;
      m.gruppe.position.set(ex, schweben, ez);
      m.gruppe.rotation.y = -e.blick;
      m.gruppe.rotation.z = Math.sin(S.zeit * 1.1 + e.id) * 0.07;
      var atem = 1 + Math.sin(S.zeit * 2.3 + e.id) * 0.03;
      m.gruppe.scale.set(atem, 1 / atem, atem);
      continue;
    }
    m.gruppe.position.set(ex, 0, ez);
    m.gruppe.rotation.y = -e.blick;
    if (g.art === "spinne") {
      var lauf = e.pause > 0 ? 0.4 : 1;
      var s = Math.sin(phase) * lauf;
      m.beinL.rotation.y = s * 0.32;
      m.beinR.rotation.y = -s * 0.32;
      m.koerper.position.y = Math.abs(Math.cos(phase)) * 0.018 * lauf;
    } else {
      var sw = e.pause > 0 ? 0 : Math.sin(phase);
      if (m.beinL) { m.beinL.rotation.z = sw * 0.55; m.beinR.rotation.z = -sw * 0.55; }
      if (m.koerper) m.koerper.position.y = Math.abs(Math.cos(phase)) * 0.018;
    }
  }
}

function sichtAktualisieren() {
  var jetztMs = performance.now();
  var dt = R3.zeitLetzte ? Math.min(0.1, (jetztMs - R3.zeitLetzte) / 1000) : 0.016;
  R3.zeitLetzte = jetztMs;
  var sp = S.spieler;
  // Spieler
  var partnerAktiv = !!(S.partner && !S.partner.tot);
  figurBewegen(R3.spielerFigur, sp.x, sp.y, sp.aim, sp.bewegt, sp.schrittPhase, !sp.tot);
  if (R3.partnerFigur) {
    if (partnerAktiv) {
      var p = S.partner;
      figurBewegen(R3.partnerFigur, p.x, p.y, p.aim || 0, p.bewegt, p.schrittPhase || 0, true);
    } else R3.partnerFigur.gruppe.visible = false;
  }
  // Taschenlampe: eigene, sonst die des lebenden Mitspielers
  if (!sp.tot) lampeSetzen(sp.x, sp.y, sp.aim, true);
  else if (partnerAktiv) lampeSetzen(S.partner.x, S.partner.y, S.partner.aim || 0, true);
  else lampeSetzen(sp.x, sp.y, sp.aim, false);
  // Eigenlicht folgt der eigenen Figur (bzw. dem Mitspieler, wenn man selbst gefallen ist)
  if (R3.held) {
    if (!sp.tot) { R3.held.position.set(sp.x, 1.05, sp.y + 0.60); R3.held.visible = true; }
    else if (partnerAktiv) { R3.held.position.set(S.partner.x, 1.05, S.partner.y + 0.60); R3.held.visible = true; }
    else R3.held.visible = false;
  }
  gegnerBewegen();
  // Tueren: Oeffnungswinkel; sanftes Absenken erledigt die Verdeckungslogik
  for (var i = 0; i < R3.tueren.length; i++) {
    var t = R3.tueren[i];
    t.dreh.rotation.y = t.schwung * R3.DOOR_SWING * (t.tu.oeffnung || 0);
  }
  kameraSetzen();
  dekoBildAusrichten();
  dekoLichterAktualisieren();
  wandVerdeckungAktualisieren(dt);
}

/* Sichtlinie in der Zellenkarte: Waende und geschlossene Tueren blockieren das Licht. */
function lichtLinieFrei(w, x0, z0, x1, z1) {
  var dx = x1 - x0, dz = z1 - z0, len = Math.sqrt(dx * dx + dz * dz);
  if (len < 0.05) return true;
  var n = Math.ceil(len / 0.1);
  for (var i = 1; i < n; i++) {
    var t = i / n;
    if (tuerBlockiertLicht(w, Math.floor(x0 + dx * t), Math.floor(z0 + dz * t))) return false;
  }
  return true;
}
/* Eine Fackel/ein Kerzenleuchter wirkt nur, wenn ihre Wand nicht abgesenkt ist und
   der Weg zum Spieler nicht durch eine Wand oder eine geschlossene Tuer fuehrt. */
function dekoLichtWirksam(w, sp, l) {
  if (l.wandZelle) {
    var wi = R3.wandMap && R3.wandMap[l.wandZelle];
    if (wi === undefined || !(R3.wandListe[wi].h > WAND_HOEHE * 0.86)) return false;
  }
  return lichtLinieFrei(w, sp.x, sp.y, l.x, l.z);
}

/* Fackeln und Kerzenleuchter: die naechsten Lichtquellen liegen auf dem festen Lichtpool und flackern */
function dekoLichterAktualisieren() {
  var pool = R3.dekoLichtPool;
  if (!pool || !pool.length) return;
  var liste = R3.dekoLichter || [];
  var sp = S.spieler || { x: 0, y: 0 };
  var w = R3.welt;
  var nah = [];
  for (var i = 0; i < liste.length; i++) {
    var l = liste[i];
    var dx = l.x - sp.x, dz = l.z - sp.y;
    var d2 = dx * dx + dz * dz;
    if (d2 < 121 && (!w || dekoLichtWirksam(w, sp, l))) nah.push({ l: l, d2: d2 });
  }
  nah.sort(function (a, b) { return a.d2 - b.d2; });
  var an = 0;
  for (var k = 0; k < pool.length; k++) {
    var pl = pool[k];
    if (k < nah.length && k < 3) {
      var q = nah[k].l;
      var fl = 0.86 + 0.10 * Math.sin(S.zeit * 11.3 + q.phase) + 0.06 * Math.sin(S.zeit * 23.7 + q.phase * 1.7);
      pl.position.set(q.x, q.y, q.z);
      pl.color.setHex(q.farbe);
      pl.distance = q.radius;
      pl.intensity = q.leistung * fl;
      an++;
    } else {
      pl.intensity = 0;
      pl.position.set(0, -50, 0);
    }
  }
  R3.dekoLichtAktiv = an;
}

/* ---------- Vorschau auf dem Startbildschirm ---------- */
function startVorschauZeichnen() {
  if (!R3.bereit || S.phase !== "start") return;
  if (!R3.vorschau) {
    var w = null;
    var seed = saatMischen(20270102, 1, 7, 0);
    for (var k = 0; k < 8 && !w; k++) w = erzeugeWelt(k === 0 ? seed : saatMischen(seed, k, 5, 1), 1, "normal", 0);
    if (w) welt3DAufbauen(w, true);
  }
}
function vorschauBild(ts) {
  var v = R3.vorschau;
  if (!v || !R3.bereit) return;
  var t = (typeof ts === "number" ? ts : performance.now()) * 0.001;
  var winkel = t * 0.16;
  // Kamera kreist langsam um den Startraum, die Figur schwenkt die Lampe
  R3.kamera.aspect = 640 / 220;
  R3.kamera.position.set(v.zx + Math.sin(winkel) * v.radius * 1.15, v.hoehe + Math.sin(t * 0.3) * 0.2, v.zz + 0.35 + Math.cos(winkel) * v.radius * 1.15);
  R3.kamera.lookAt(v.zx, 0.45, v.zz);
  R3.kamera.updateProjectionMatrix();
  var aim = -Math.PI / 2 + Math.sin(t * 0.42) * 0.55;
  var fx = v.zx + 0.1, fz = v.zz + 0.55;
  if (v.figur) {
    v.figur.gruppe.position.set(fx, 0, fz);
    v.figur.gruppe.rotation.y = -aim;
  }
  var ax = Math.cos(aim), az = Math.sin(aim);
  var lx = fx + ax * 0.50 + az * 0.19, lz = fz + az * 0.50 - ax * 0.19;
  R3.spot.position.set(lx, 0.76, lz);
  R3.spotZiel.position.set(lx + ax * 5, 0.25, lz + az * 5);
  R3.spotZiel.updateMatrixWorld();
  R3.spill.position.set(lx + ax * 0.1, 0.80, lz + az * 0.1);
  R3.spot.intensity = R3.spotBasis * 0.85; R3.spill.intensity = R3.spillBasis;
  if (R3.held) { R3.held.position.set(fx, 1.05, fz + 0.60); R3.held.visible = true; }
  if (R3.fuell) { R3.fuell.position.copy(R3.kamera.position); R3.fuellZiel.position.set(v.zx, 0.3, v.zz); R3.fuellZiel.updateMatrixWorld(); }
  R3.renderer.render(R3.szene, R3.kamera);
  var zielCan = $("startSzene");
  if (zielCan) {
    var ctx = zielCan.getContext("2d");
    if (ctx) try { ctx.drawImage(R3.renderer.domElement, 0, 0, zielCan.width, zielCan.height); } catch (e) {}
  }
}

/* ---------- Bildfunktion (wird aus der Hauptschleife gerufen) ---------- */
function zeichne3D(ts) {
  if (!R3.bereit) return;
  if (S.phase === "start") {
    if (R3.vorschau) vorschauBild(ts);
    return;
  }
  if (!R3.welt || !R3.kamera) return;
  var pf = PROF, tf = pf ? performance.now() : 0;
  sichtAktualisieren();
  if (pf) { var t1 = performance.now(); pf.szene += t1 - tf; tf = t1; }
  R3.renderer.render(R3.szene, R3.kamera);
  if (pf) {
    var t2 = performance.now();
    pf.haupt += t2 - tf; pf.n++; pf.letzte = t2 - tf; pf.gesamt += t2 - tf;
    if (t2 - tf > pf.max) pf.max = t2 - tf;
  }
}

/* ---------- Auskunft fuer API und Tests ---------- */
function szeneInfo() {
  if (!R3.bereit) return { bereit: false };
  var abgeschnitten = 0, maxTiefe = 0;
  for (var i = 0; i < R3.wandListe.length; i++) {
    if (R3.wandListe[i].h < WAND_HOEHE - 0.05) { abgeschnitten++; if (WAND_HOEHE - R3.wandListe[i].h > maxTiefe) maxTiefe = WAND_HOEHE - R3.wandListe[i].h; }
  }
  var info = R3.renderer.info;
  return {
    bereit: true, three: THREE.REVISION,
    schatten: S.schatten, schattenGroesse: R3.spot ? R3.spot.shadow.mapSize.x : 0, schattenAktiv: !!(R3.spot && R3.spot.castShadow),
    schattenTyp: R3.renderer.shadowMap.type,
    drawCalls: info.render.calls, triangles: info.render.triangles, punkte: info.render.points,
    geometrien: info.memory.geometries, texturen: info.memory.textures,
    lampen: R3.spot ? {
      spotIntensity: Math.round(R3.spot.intensity * 100) / 100, spotWinkel: R3.spot.angle, spotReichweite: R3.spot.distance, fuell: R3.fuell ? R3.fuell.intensity : 0,
      spillIntensity: Math.round(R3.spill.intensity * 100) / 100, spillRadius: R3.spill.distance, hemisphaere: R3.hem.intensity,
      eigenlicht: R3.held ? R3.held.intensity : 0, fuellZusatz: R3.fuell ? R3.fuell.intensity : 0, spotKegelTextur: !!(R3.spot.map), spotPenumbra: R3.spot.penumbra,
      position: { x: Math.round(R3.spot.position.x * 100) / 100, y: Math.round(R3.spot.position.y * 100) / 100, z: Math.round(R3.spot.position.z * 100) / 100 }
    } : null,
    kamera: { x: Math.round(R3.kamera.position.x * 100) / 100, y: Math.round(R3.kamera.position.y * 100) / 100, z: Math.round(R3.kamera.position.z * 100) / 100, fov: R3.kamera.fov, aspect: Math.round(R3.kamera.aspect * 1000) / 1000 },
    wandAbsenkungMax: Math.round(maxTiefe * 100) / 100,
    wandZellen: R3.wandListe.length, wandAbgeschnitten: abgeschnitten, wandSchatten: R3.wandSchatten ? R3.wandSchatten.count : 0,
    wandTeile: R3.wandMeshes ? Object.keys(R3.wandMeshes).length : 0, dekoMeshes: R3.dekoMeshes,
    dekoGrafik: R3.dekoGrafik ? { anzahl: R3.dekoGrafik.objekte.length, typen: kopie(R3.dekoGrafik.zahl) } : null,
    tueren: R3.tueren.length, gegnerFiguren: R3.gegnerFiguren.length,
    zellen: R3.zellen ? R3.zellen.length : 0,
    zellenMitUntotem: (function () { var n = 0; if (R3.zellen) for (var zi = 0; zi < R3.zellen.length; zi++) if (R3.zellen[zi].art === "untot") n++; return n; })(),
    dekoLichterGesamt: R3.dekoLichter ? R3.dekoLichter.length : 0, dekoLichtAktiv: R3.dekoLichtAktiv || 0,
    spielerSichtbar: !!(R3.spielerFigur && R3.spielerFigur.gruppe.visible),
    partnerSichtbar: !!(R3.partnerFigur && R3.partnerFigur.gruppe.visible),
    pixelRatio: R3.renderer.getPixelRatio(), groesse: { b: S.ansicht.b, h: S.ansicht.h }
  };
}
function wandVerdeckungInfo() {
  var liste = [], tueren = [];
  if (!R3.bereit) return { zellen: liste, tueren: tueren };
  for (var i = 0; i < R3.wandListe.length; i++) {
    var w = R3.wandListe[i];
    if (w.h < WAND_HOEHE - 0.02 || w.ziel < WAND_HOEHE - 0.02) liste.push({ x: w.x, z: w.z, h: Math.round(w.h * 1000) / 1000, ziel: Math.round(w.ziel * 1000) / 1000 });
  }
  for (var t = 0; t < R3.tueren.length; t++) {
    var tu = R3.tueren[t];
    if (tu.h < tu.dh - 0.02 || tu.ziel < tu.dh - 0.02) tueren.push({ key: tu.key, h: Math.round(tu.h * 1000) / 1000, ziel: Math.round(tu.ziel * 1000) / 1000 });
  }
  return { zellen: liste, tueren: tueren };
}
function szeneGrafikInfo() {
  return { geladen: 1, gesamt: 1, dateien: ["three.module.min.js"], three: (typeof THREE !== "undefined" ? THREE.REVISION : "") };
}
function belichtungSetzen(werte) {
  if (!R3.bereit || !werte) return false;
  if (isFinite(werte.spot)) R3.spotBasis = Number(werte.spot);
  if (isFinite(werte.spill)) R3.spillBasis = Number(werte.spill);
  if (isFinite(werte.hem)) R3.hem.intensity = Number(werte.hem);
  if (isFinite(werte.held)) R3.held.intensity = Number(werte.held);
  if (isFinite(werte.exposure)) R3.renderer.toneMappingExposure = Number(werte.exposure);
  return true;
}

/* ---- 40_spiel.js ---- */
/* =====================================================================
   Spielablauf: Bewegung, Türen, Gegner (unabhängig vom Spieler),
   Kontakt/Tod, Online-Koop, Treppe, HUD, Overlays, Schleife.
   ===================================================================== */

var LETZTE_HINWEIS_BIS = 0;

/* ---------- Ansicht und Kamera ---------- */
var PIXEL_BUDGET = 2200000;
function ansichtAnpassen() {
  var buehne = $("buehne"), can = $("feld");
  if (!buehne || !can) return;
  var b = Math.max(160, buehne.clientWidth || window.innerWidth || 360);
  var h = Math.max(160, buehne.clientHeight || window.innerHeight || 640);
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Grosse Bildflaechen kosten viel Rechenzeit; ueber dem Budget wird die Aufloesung sanft begrenzt.
  if (b * h * dpr * dpr > PIXEL_BUDGET) dpr = Math.max(0.75, Math.sqrt(PIXEL_BUDGET / (b * h)));
  dpr *= (S.qualitaet || 1);
  dpr = Math.max(0.55, Math.min(2, dpr));
  S.ansicht = { b: b, h: h, kachel: Math.max(34, Math.min(96, Math.sqrt(b * h) / 11)), dpr: dpr, pw: Math.max(1, Math.round(b * dpr)), ph: Math.max(1, Math.round(h * dpr)) };
  szeneAnpassen();
  if (S.phase === "start") startVorschauZeichnen();
}

function kameraZielBerechnen() {
  var w = S.welt;
  if (!w) return { x: 0, y: 0 };
  var zx = S.spieler.x, zy = S.spieler.y;
  if (S.spieler.tot && S.partner && !S.partner.tot) { zx = S.partner.x; zy = S.partner.y; }
  else if (!S.spieler.tot) {
    // leichte Vorschau in Blick- und Laufrichtung: mehr Ueberblick und ein ruhigeres Bild
    zx += (S.spieler.bewegX || 0) * 0.22 + Math.cos(S.spieler.aim || 0) * 0.26;
    zy += (S.spieler.bewegY || 0) * 0.22 + Math.sin(S.spieler.aim || 0) * 0.26;
  }
  return { x: zx, y: zy };
}
function kameraZielSetzen(sofort) {
  var z = kameraZielBerechnen();
  if (sofort || !S.kamera.bereit) {
    S.kamera.x = z.x; S.kamera.y = z.y; S.kamera.bereit = true;
  }
}
function kameraFolgen(dt) {
  var z = kameraZielBerechnen();
  var dx = z.x - S.kamera.x, dy = z.y - S.kamera.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d > 8) { S.kamera.x = z.x; S.kamera.y = z.y; return; }
  var f = 1 - Math.exp(-10 * dt);
  var sx = dx * f, sy = dy * f;
  var s = Math.sqrt(sx * sx + sy * sy);
  // Geschwindigkeitsbegrenzung: auch bei Größen- oder Formatwechsel zieht die Kamera ruhig nach, nie sprunghaft.
  var maxS = 7.5 * dt;
  if (s > maxS) { sx = sx / s * maxS; sy = sy / s * maxS; }
  S.kamera.x += sx; S.kamera.y += sy;
}

/* ---------- HUD und Blätter ---------- */
function hudSichtbar(an) {
  var hud = $("hud");
  if (hud) { if (an) hud.removeAttribute("hidden"); else hud.setAttribute("hidden", ""); }
}
function textSatz(el, txt) { if (el && el.textContent !== txt) el.textContent = txt; }
function hudAktualisieren() {
  var w = S.welt;
  if (!w) return;
  var max = S.laenge === "endlos" || !S.levelAnzahl ? 0 : S.levelAnzahl;
  var stock = $("hudStockwerk"), tiefe = $("hudTiefe"), extra = $("hudExtra");
  textSatz(stock, "Stockwerk " + S.level + (max ? " / " + max : " · Endlos"));
  if (tiefe) {
    var meter = 120 + (S.level - 1) * 85;
    textSatz(tiefe, meter + " m unter der Erde");
  }
  if (extra) {
    var txt = "";
    if (S.online.aktiv) {
      var name = S.partner ? S.partner.name : "Mitspieler";
      if (S.spieler.tot) txt = "Gefallen – Rückkehr in Kürze";
      else if (S.partner && S.partner.tot) txt = name + " ist gefallen – kehrt bald zurück";
      else if (S.spieler.treppe) txt = S.partner ? "Warte auf " + name + " an der Treppe" : "Treppe";
      else txt = "Mit " + name;
    }
    textSatz(extra, txt);
  }
  var pb = $("knopfPause");
  if (pb) {
    textSatz(pb, S.pausiert ? "▶ Weiter" : "⏸ Pause");
    var lab = S.pausiert ? "Weiter spielen" : "Pause";
    if (pb.getAttribute("aria-label") !== lab) pb.setAttribute("aria-label", lab);
  }
}
function blattZeigen(id) {
  if (id === "ende") id = "blattEnde";
  else if (id === "warten") id = "blattWarten";
  else if (id === "pause") id = "blattPause";
  var alle = ["startBildschirm", "blattPause", "blattEnde", "blattWarten"];
  for (var i = 0; i < alle.length; i++) {
    var el = $(alle[i]);
    if (!el) continue;
    if (alle[i] === id) el.removeAttribute("hidden"); else el.setAttribute("hidden", "");
  }
}
function hinweisZeigen(text, dauerMs) {
  var el = $("hinweis");
  if (!el) return;
  el.textContent = text || "";
  if (!text) { el.setAttribute("hidden", ""); return; }
  el.removeAttribute("hidden");
  LETZTE_HINWEIS_BIS = performance.now() + (dauerMs || 1800);
}
function hinweisTakt() {
  var el = $("hinweis");
  if (!el || el.hasAttribute("hidden")) return;
  if (performance.now() > LETZTE_HINWEIS_BIS) el.setAttribute("hidden", "");
}
function optionenMarkieren() {
  function mark(sel, attr, wert) {
    var liste = document.querySelectorAll(sel + " button[" + attr + "]");
    for (var i = 0; i < liste.length; i++) {
      var an = liste[i].getAttribute(attr) === wert;
      liste[i].setAttribute("aria-pressed", an ? "true" : "false");
      liste[i].classList.toggle("aktiv", an);
    }
  }
  mark("#schattenKnoepfe", "data-schatten", S.schatten);
  mark("#stufeKnoepfe", "data-stufe", S.stufe);
  mark("#laengeKnoepfe", "data-laenge", S.laenge);
  mark("#wartenStufeKnoepfe", "data-stufe", S.stufe);
  mark("#wartenLaengeKnoepfe", "data-laenge", S.laenge);
}
function stilSetzen(wert, vonAussen) {
  if (STILE.indexOf(wert) < 0) wert = "klassisch";
  S.stil = wert;
  S.stilVonAussen = !!vonAussen;
  document.documentElement.dataset.stil = wert;
  document.body.setAttribute("data-stil", wert);
  var block = $("stilBlock");
  if (block) { if (vonAussen) block.setAttribute("hidden", ""); else block.removeAttribute("hidden"); }
  if (S.phase === "start") startVorschauZeichnen();
}

/* ---------- Welt laden ---------- */
function weltLaden(floorSeed, level, versuch, onlineDaten) {
  var w = null;
  for (var k = 0; k < 14 && !w; k++) {
    var saat = k === 0 ? floorSeed : saatMischen(floorSeed, k, 99, level);
    var roh = erzeugeWelt(saat, level, S.stufe, versuch || 0);
    if (roh) w = roh;
  }
  if (!w) return false;
  var jetzt = performance.now();
  S.welt = w;
  S.level = level;
  S.seed = w.seed;
  S.gegnerRest = 0;
  S.gegnerSchritte = 0;
  S.online.offset = S.online.offset || 0;
  if (onlineDaten && onlineDaten.floorStartAt) S.floorStartMs = Number(onlineDaten.floorStartAt);
  else S.floorStartMs = jetzt;
  S.lokalPerfStart = jetzt;
  S.lokalWeltMs = jetzt;
  S.floorSeed = floorSeed;
  S.spieler.x = w.start.x; S.spieler.y = w.start.y;
  S.spieler.tot = false; S.spieler.bewegt = false; S.spieler.treppe = false;
  S.spieler.schrittPhase = 0; S.spieler.schrittStrecke = 0;
  S.spieler.schutzBis = S.zeit + START_SCHUTZ_MS / 1000;
  S.spieler.aim = Math.atan2(w.treppe.y - w.start.y, w.treppe.x - w.start.x);
  S.spieler.dir = S.spieler.aim;
  if (!S.spieler.rolle) S.spieler.rolle = "boy";
  for (var t = 0; t < w.tueren.length; t++) {
    w.tueren[t].offen = false; w.tueren[t].oeffnung = 0; w.tueren[t].naheSeit = -99; w.tueren[t].fernSeit = -99; w.tueren[t].zuletztKlang = -99;
  }
  S.kamera.bereit = false;
  kameraZielSetzen(true);
  welt3DAufbauen(w);
  return true;
}

function aktuellerServerMs() {
  if (S.online.aktiv) return performance.now() + (S.online.offset || 0);
  return performance.now();
}
function lokaleSpielzeitMs() {
  // Für die Gegner-Uhr: Solo läuft sie synchron zur lokalen Uhr, online zur Serveruhr.
  if (S.online.aktiv) return aktuellerServerMs();
  return performance.now();
}

/* ---------- Kollision, Bewegung ---------- */
function zelleFest(w, x, y) {
  if (!imFeld(w, x, y)) return true;
  var i = zellIndex(w, x, y);
  if (w.felder[i] === 0 || w.blockiert[i]) return true;
  var ti = w.tuerIdx[i];
  if (ti >= 0 && !(w.tueren[ti].oeffnung > 0.42)) return true;
  return false;
}
function kollisionsFrei(w, x, y, r) {
  if (x < r || y < r || x > w.breite - r || y > w.hoehe - r) return false;
  var x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  for (var gy = y0; gy <= y1; gy++) {
    for (var gx = x0; gx <= x1; gx++) {
      if (!zelleFest(w, gx, gy)) continue;
      var nx = begrenze(x, gx, gx + 1), ny = begrenze(y, gy, gy + 1);
      var dx = x - nx, dy = y - ny;
      if (dx * dx + dy * dy < r * r - 1e-7) return false;
    }
  }
  return true;
}
function winkelAnnaehern(ist, soll, faktor) {
  var d = winkelDifferenz(soll, ist);
  if (Math.abs(d) <= faktor) return soll;
  return ist + Math.sign(d) * faktor;
}
// Weiches, gleichmäßig auslaufendes Drehen (kein harter Start/Stopp des Lichtkegels).
function winkelFolgen(ist, soll, dt, rate) {
  var d = winkelDifferenz(soll, ist);
  return ist + d * (1 - Math.exp(-rate * dt));
}
function eingabeRichtung() {
  var kx = 0, ky = 0, k = S.keys;
  if (k.KeyA || k.ArrowLeft) kx -= 1;
  if (k.KeyD || k.ArrowRight) kx += 1;
  if (k.KeyW || k.ArrowUp) ky -= 1;
  if (k.KeyS || k.ArrowDown) ky += 1;
  kx += S.apiRichtung.x || 0; ky += S.apiRichtung.y || 0;
  if (S.touch.aktiv) {
    var tx = S.touch.x - S.touch.basisX, ty = S.touch.y - S.touch.basisY;
    var tl = Math.sqrt(tx * tx + ty * ty);
    if (tl > 12) {
      var m = Math.min(1, tl / 64);
      kx += tx / tl * m; ky += ty / tl * m;
    }
  }
  var l = Math.sqrt(kx * kx + ky * ky);
  if (l < 0.05) return { x: 0, y: 0, m: 0 };
  if (l > 1) { kx /= l; ky /= l; l = 1; }
  return { x: kx, y: ky, m: l };
}

function spielerAktualisieren(dt) {
  var w = S.welt, sp = S.spieler;
  if (!w) return;
  partnerAnimieren(dt);
  if (sp.tot) { sp.bewegt = false; sp.treppe = false; return; }
  var dir = eingabeRichtung();
  var A = S.ansicht;
  // Blickrichtung: Maus, sonst Bewegungsrichtung (auch Touch)
  var mausAktiv = S.zeit < S.mausAktivBis;
  if (mausAktiv && A) {
    var mw = mausWeltPunkt(S.mausX, S.mausY);
    if (mw) {
      var mdx = mw.x - sp.x, mdy = mw.y - sp.y;
      if (mdx * mdx + mdy * mdy > 0.0004) sp.aim = winkelFolgen(sp.aim, Math.atan2(mdy, mdx), dt, 18);
    }
  } else if (dir.m > 0.05) {
    // Ruhig und weich in die Laufrichtung schwenken (Tastatur und Touch), kein ruckartiger Sprung.
    var ziel = Math.atan2(dir.y, dir.x);
    sp.aim = winkelFolgen(sp.aim, ziel, dt, 9);
  }
  sp.aim = Math.atan2(Math.sin(sp.aim), Math.cos(sp.aim));
  sp.dir = sp.aim;

  var bewegt = false, strecke = 0;
  if (dir.m > 0.05) {
    var tempo = SPIELER_TEMPO * Math.max(0.42, Math.min(1, dir.m * 1.15));
    var vx = dir.x * tempo * dt, vy = dir.y * tempo * dt;
    var schritt = 0.09;
    var anzahl = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy) / schritt));
    var sx = vx / anzahl, sy = vy / anzahl;
    for (var i = 0; i < anzahl; i++) {
      var nx = sp.x, ny = sp.y;
      if (kollisionsFrei(w, sp.x + sx, sp.y + sy, SPIELER_RADIUS)) { nx = sp.x + sx; ny = sp.y + sy; }
      else if (kollisionsFrei(w, sp.x + sx, sp.y, SPIELER_RADIUS)) { nx = sp.x + sx; }
      else if (kollisionsFrei(w, sp.x, sp.y + sy, SPIELER_RADIUS)) { ny = sp.y + sy; }
      var dxm = nx - sp.x, dym = ny - sp.y;
      strecke += Math.sqrt(dxm * dxm + dym * dym);
      sp.x = nx; sp.y = ny;
    }
    if (strecke > 0.0005) {
      bewegt = true;
      sp.schrittStrecke += strecke;
      sp.schrittPhase += dt * 10.5 * (tempo / SPIELER_TEMPO);
      if (sp.schrittStrecke > 0.56) {
        sp.schrittStrecke = 0;
        klangSchritt(sp.x, sp.y, true, (Math.floor(sp.schrittPhase / Math.PI) % 2) === 0);
      }
    }
  }
  sp.bewegt = bewegt;
  var zx0 = (bewegt && dir.m > 0.05) ? dir.x : 0, zy0 = (bewegt && dir.m > 0.05) ? dir.y : 0;
  var bf = 1 - Math.exp(-9 * dt);
  sp.bewegX = (sp.bewegX || 0) + (zx0 - (sp.bewegX || 0)) * bf;
  sp.bewegY = (sp.bewegY || 0) + (zy0 - (sp.bewegY || 0)) * bf;
  if (!bewegt) sp.schrittStrecke = Math.min(sp.schrittStrecke, 0.2);
}

function partnerAnimieren(dt) {
  var p = S.partner;
  if (!p) return;
  var zx = p.sollX != null ? p.sollX : p.x, zy = p.sollY != null ? p.sollY : p.y;
  // Zwischen zwei Serverständen (250-ms-Takt) mit der zuletzt gemessenen Geschwindigkeit weiterlaufen:
  // der Mitspieler gleitet dadurch gleichmäßig, statt alle 250 ms anzuhalten und neu zu starten.
  if (p.vx || p.vy) {
    var lauf = Math.max(0, Math.min(0.4, (aktuellerServerMs() - (S.online.standJetzt || 0)) / 1000));
    var dzx = zx - p.x, dzy = zy - p.y;
    if (dzx * dzx + dzy * dzy < 9) { zx += p.vx * lauf; zy += p.vy * lauf; }
  }
  var dx = zx - p.x, dy = zy - p.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d > 6) { p.x = zx; p.y = zy; }
  else if (d > 0.0001) {
    var f = 1 - Math.exp(-22 * dt);
    p.x += dx * f; p.y += dy * f;
  }
  var aim = p.sollAim != null ? p.sollAim : (p.aim || 0);
  p.aim = winkelFolgen(p.aim || 0, aim, dt, 12);
  if (p.tot) { p.bewegt = false; p.vx = 0; p.vy = 0; return; }
  var temp = d / Math.max(0.001, dt);
  p.bewegt = (p.sollBewegt || temp > 0.5) && temp > 0.25;
  if (p.bewegt) p.schrittPhase = (p.schrittPhase || 0) + dt * 10;
}

/* ---------- Türen ---------- */
function tuerenAktualisieren(dt) {
  var w = S.welt;
  if (!w || !w.tueren.length) return;
  for (var i = 0; i < w.tueren.length; i++) {
    var tu = w.tueren[i];
    var cx = tu.x + 0.5, cy = tu.y + 0.5;
    var dmin = abstand(S.spieler.x, S.spieler.y, cx, cy);
    if (S.partner && !S.partner.tot) dmin = Math.min(dmin, abstand(S.partner.x, S.partner.y, cx, cy));
    if (dmin < 1.28) {
      tu.fernSeit = -99;
      if (tu.naheSeit < 0) {
        tu.naheSeit = S.zeit;
        if (tu.oeffnung <= 0.001 && S.zeit - tu.zuletztKlang > 0.35) {
          klangTuer(true, cx, cy); tu.zuletztKlang = S.zeit;
        }
      }
      // Rechtzeitig öffnen und schnell genug: man läuft ohne anzustoßen durch die Tür.
      tu.oeffnung = Math.min(1, tu.oeffnung + dt / 0.18);
    } else {
      tu.naheSeit = -99;
      if (tu.oeffnung > 0) {
        if (tu.fernSeit < 0) tu.fernSeit = S.zeit;
        if (S.zeit - tu.fernSeit > 1.25) {
          var vorher = tu.oeffnung;
          tu.oeffnung = Math.max(0, tu.oeffnung - dt / 0.3);
          if (vorher > 0.55 && tu.oeffnung <= 0.55 && S.zeit - tu.zuletztKlang > 0.3) {
            klangTuer(false, cx, cy); tu.zuletztKlang = S.zeit;
          }
        }
      } else tu.fernSeit = -99;
    }
    tu.offen = tu.oeffnung > 0.5;
  }
}

/* ---------- Gegner (hängen nie von Spielern ab) ---------- */
function gegnerSimulieren() {
  var w = S.welt;
  if (!w || !w.gegner.length) return;
  var jetzt;
  if (S.online.aktiv) jetzt = aktuellerServerMs();
  else jetzt = S.floorStartMs + (performance.now() - S.lokalPerfStart);
  var takt = 1000 / 30;
  var soll = Math.floor((jetzt - S.floorStartMs) / takt);
  if (soll < S.gegnerSchritte) { S.gegnerSchritte = soll; S.gegnerBasisKorrigiert = true; }
  var diff = soll - S.gegnerSchritte;
  if (diff > 6) diff = 6;
  var gelaufen = 0;
  for (var s = 0; s < diff; s++) {
    for (var i = 0; i < w.gegner.length; i++) gegnerSchritt(w, w.gegner[i], takt / 1000);
    S.gegnerSchritte++;
    gelaufen++;
  }
  var rest = ((jetzt - S.floorStartMs) / takt) - S.gegnerSchritte;
  S.gegnerRest = begrenze(rest, 0, 1);
}

/* ---------- Tod, Treppe, Ende ---------- */
function spielerStirbt() {
  if (S.spieler.tot || S.phase !== "spiel") return;
  S.tode++;
  S.spieler.tot = true;
  S.spieler.bewegt = false;
  S.spieler.treppe = false;
  if (S.touch.aktiv) { S.touch.aktiv = false; touchAnzeigeAktualisieren(); }
  if (S.online.aktiv) {
    S.spieler.downBis = S.zeit + TOTEN_WARTE_MS / 1000;
    hinweisZeigen("Du bist gefallen – du kehrst am Stockwerksanfang zurück, sobald dein Mitspieler noch lebt.", 3200);
    onlineSofortSenden();
    hudAktualisieren();
  } else {
    spielBeenden(false, "tod", "Von der Dunkelheit erwischt", "Etwas im Kerker hat dich berührt. Versuch es noch einmal – die Gänge sind jedes Mal neu.");
  }
}

function kollisionenPruefen() {
  if (S.phase !== "spiel" || S.spieler.tot) return;
  if (S.zeit < S.spieler.schutzBis) return;
  var w = S.welt, sp = S.spieler;
  for (var i = 0; i < w.gegner.length; i++) {
    var e = w.gegner[i];
    var rest = S.gegnerRest || 0;
    var ex = e.vonX + (e.x - e.vonX) * rest;
    var ey = e.vonY + (e.y - e.vonY) * rest;
    var dx = ex - sp.x, dy = ey - sp.y;
    if (dx * dx + dy * dy < KONTAKT_RADIUS * KONTAKT_RADIUS) { spielerStirbt(); return; }
  }
}

function treppePruefen() {
  if (S.phase !== "spiel" || S.spieler.tot) { S.spieler.treppe = false; return; }
  var w = S.welt;
  var d = abstand(S.spieler.x, S.spieler.y, w.treppe.x, w.treppe.y);
  var drauf = d < 0.62;
  if (drauf && !S.spieler.treppe) S.spieler.treppeSeit = S.zeit;
  S.spieler.treppe = drauf;
  if (!S.online.aktiv) {
    if (drauf) naechstesStockwerkSolo();
    return;
  }
  // Online: der Server hebt das Stockwerk, sobald beide an der Treppe stehen.
  S.online.treppeBereit = drauf;
  if (drauf && S.partner) {
    if (S.partner.tot) hinweisZeigen("Warte, bis " + S.partner.name + " zurück ist.", 1800);
    else if (!S.partner.treppe) hinweisZeigen("Warte an der Treppe auf " + S.partner.name + ".", 1800);
  }
}

function naechstesStockwerkSolo() {
  if (S.laenge !== "endlos" && S.level >= S.levelAnzahl) {
    spielBeenden(true, "sieg", "Der Ausgang!", "Du hast die Oberfläche erreicht und dem Kerker entkommen. " + S.level + (S.level === 1 ? " Stockwerk" : " Stockwerke") + " liegen hinter dir.");
    return;
  }
  var neuesLevel = S.level + 1;
  var fs = saatMischen(S.runSeed, neuesLevel, 11, S.versuch);
  if (!weltLaden(fs, neuesLevel, S.versuch, null)) {
    hinweisZeigen("Die Treppe ist eingestürzt – der Kerker formt sich neu.", 1600);
    fs = saatMischen(neuesLevel, S.runSeed, 5, S.tick);
    if (!weltLaden(fs, neuesLevel, S.versuch, null)) { spielBeenden(false, "fehler", "Eingestürzt", "Der Kerker ließ sich nicht neu formen."); return; }
  }
  S.phase = "spiel";
  S.endeGesendet = false;
  hinweisZeigen("Stockwerk " + S.level + (S.levelAnzahl ? " / " + S.levelAnzahl : " · Endlos") + " – die Treppe liegt woanders.", 1700);
  hudAktualisieren();
}

function spielBeenden(erfolg, grund, titel, text) {
  if (S.phase === "ende" && S.ergebnis && S.ergebnis.grund === grund && S.ergebnis.titel === titel) return;
  S.phase = "ende";
  S.pausiert = false;
  S.ergebnis = { erfolg: !!erfolg, grund: grund || "", titel: titel || "", text: text || "" };
  if (S.touch.aktiv) { S.touch.aktiv = false; touchAnzeigeAktualisieren(); }
  var et = $("endeTitel"), ex = $("endeText"), ed = $("endeDaten");
  if (et) et.textContent = titel || (erfolg ? "Entkommen" : "Gefallen");
  if (ex) ex.textContent = text || "";
  if (ed) {
    var w = S.welt;
    var teile = [];
    if (erfolg) teile.push("Stockwerke: " + S.level + (S.levelAnzahl ? " / " + S.levelAnzahl : ""));
    else teile.push("Stockwerk: " + S.level + (S.levelAnzahl ? " / " + S.levelAnzahl : ""));
    teile.push("Tode: " + S.tode);
    teile.push("Zeit: " + Math.floor(S.zeit) + " s");
    if (w) teile.push("Gegner in diesem Stockwerk: " + w.gegner.length);
    ed.textContent = teile.join(" · ");
  }
  var bNoch = $("knopfNochmal"), bVer = $("knopfVersuch"), bStart = $("knopfEndeStart");
  if (S.online.aktiv) {
    if (bNoch) bNoch.removeAttribute("hidden");
    if (bNoch) bNoch.textContent = "Neuer Lauf";
    if (bVer) { if (grund === "beide-tot") bVer.removeAttribute("hidden"); else bVer.setAttribute("hidden", ""); }
    if (bStart) bStart.setAttribute("hidden", "");
  } else {
    if (bNoch) { bNoch.removeAttribute("hidden"); bNoch.textContent = "Nochmal"; }
    if (bVer) bVer.setAttribute("hidden", "");
    if (bStart) bStart.removeAttribute("hidden");
  }
  blattZeigen("ende");
  hudSichtbar(false);
  klangSynchronisieren();
  if (!S.endeGesendet) {
    S.endeGesendet = true;
    fensterEreignis("geckodungeon:ende", { erfolg: !!erfolg, grund: grund || "", titel: titel || "", text: text || "", online: !!S.online.aktiv, stockwerk: S.level, tode: S.tode, zeit: Math.round(S.zeit * 100) / 100 });
  }
}
function fensterEreignis(name, detail) {
  try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {}
}

/* ---------- Online ---------- */
function onlineSpielStand() {
  return {
    x: Math.round(S.spieler.x * 1000) / 1000,
    y: Math.round(S.spieler.y * 1000) / 1000,
    dir: Math.round(S.spieler.aim * 1000) / 1000,
    bewegt: !!S.spieler.bewegt,
    tot: !!S.spieler.tot,
    treppe: !!S.spieler.treppe
  };
}
function onlineStandAusgeben() {
  if (!S.online.aktiv) return;
  S.online.letzteSende = performance.now();
  S.online.sendeSeq++;
  fensterEreignis("geckodungeon:position", { id: S.online.id, spiel: onlineSpielStand(), seq: S.online.sendeSeq });
}
function onlineSofortSenden() {
  if (!S.online.aktiv) return;
  onlineStandAusgeben();
}
function onlineStarten(opt) {
  var o = opt.online || {};
  S.modus = "online";
  S.online.aktiv = true;
  S.online.id = String(o.id != null ? o.id : "");
  if (!S.online.id) S.online.id = "spieler-" + Math.floor(Math.random() * 1e9);
  S.online.name = String(o.name || "Spieler");
  S.online.partnerName = "";
  S.online.hostId = ""; S.online.guestId = "";
  S.online.letzterStand = null;
  S.online.floorKey = "";
  S.online.offset = 0;
  S.online.treppeBereit = false;
  S.online.downLokal = false;
  S.online.letzteSende = 0;
  S.online.standJetzt = 0;
  S.partner = null;
  S.welt = null;
  S.phase = "wait";
  S.pausiert = false;
  S.ergebnis = { grund: "", text: "", titel: "", erfolg: false };
  S.endeGesendet = false;
  S.level = 1; S.versuch = 0; S.tode = 0; S.zeit = 0; S.tick = 0;
  S.spieler.tot = false; S.spieler.treppe = false; S.spieler.rolle = "boy";
  S.spieler.schutzBis = 0;
  S.floorStartMs = 0; S.lokalPerfStart = performance.now(); S.gegnerSchritte = 0; S.gegnerRest = 0;
  if (opt.stil && STILE.indexOf(opt.stil) >= 0) stilSetzen(opt.stil, true);
  document.body.classList.remove("zeigt-start");
  hudSichtbar(false);
  blattZeigen("warten");
  wartenAnzeige(null, [], null, null);
  klangResume(); klangSynchronisieren();
}

function wartenAnzeige(stand, spieler, ich, du) {
  var titel = $("wartenTitel"), text = $("wartenText"), host = $("wartenHost"), regeln = $("wartenRegeln"), startB = $("knopfOnlineStart");
  var istHost = S.online.hostId ? S.online.id === S.online.hostId : true;
  if (!stand) {
    if (titel) titel.textContent = "Noch keine Partie";
    if (text) text.textContent = "Eröffne die Partie im Connector oder tritt dort einem Raum bei. Sobald der Tisch steht, geht es hier weiter.";
    if (host) host.setAttribute("hidden", "");
    if (regeln) regeln.setAttribute("hidden", "");
    return;
  }
  if (!du) {
    if (titel) titel.textContent = istHost ? "Warte auf deinen Mitspieler" : "Warte auf den Gastgeber";
    if (text) text.textContent = istHost ? "Du hast den Tisch eröffnet. Sobald ein zweiter Spieler im Connector beitritt, kannst du loslegen." : "Der Gastgeber wartet noch auf den zweiten Spieler.";
  } else {
    if (titel) titel.textContent = istHost ? "Beide sind da" : "Der Kerker wartet";
    if (text) text.textContent = istHost ? "Stelle Schwierigkeit und Länge ein und öffne dann das Tor. Ihr beginnt gemeinsam auf demselben Stockwerk." : "Der Gastgeber startet die gemeinsame Flucht. Du spielst das Mädchen, der Gastgeber den Jungen.";
  }
  if (regeln) {
    regeln.removeAttribute("hidden");
    regeln.textContent = "Schwierigkeit: " + STUFEN[S.stufe].name + " · Länge: " + LAENGEN[S.laenge].name + " (" + (LAENGEN[S.laenge].stockwerke || "endlos") + ")";
  }
  if (host) {
    if (istHost && du) { host.removeAttribute("hidden"); if (startB) { startB.disabled = false; startB.textContent = "Gemeinsam hinabsteigen"; } }
    else if (istHost) { host.removeAttribute("hidden"); if (startB) { startB.disabled = true; startB.textContent = "Warte auf den zweiten Spieler …"; } }
    else host.setAttribute("hidden", "");
  }
  if (startB && !istHost) { startB.disabled = true; startB.textContent = "Der Gastgeber startet"; }
}

function onlineStandAnwenden(stand) {
  if (!S.online.aktiv) return { ok: false, fehler: "nur-online" };
  if (stand == null || typeof stand !== "object") {
    S.online.letzterStand = null;
    if (S.phase !== "spiel") { S.phase = "wait"; blattZeigen("warten"); hudSichtbar(false); wartenAnzeige(null, [], null, null); }
    return { ok: true };
  }
  var jetztMs = zahlOder(stand.jetzt, Date.now());
  S.online.offset = jetztMs - performance.now();
  S.online.letzterStand = kopie(stand);
  S.online.standSeq++;
  S.online.hostId = String(stand.hostId || "");
  S.online.guestId = String(stand.guestId || "");
  if (stand.schwierigkeit && STUFEN[stand.schwierigkeit]) S.stufe = stand.schwierigkeit;
  if (stand.laenge && LAENGEN[stand.laenge]) S.laenge = stand.laenge;
  S.levelAnzahl = LAENGEN[S.laenge].stockwerke || 0;
  var spieler = Array.isArray(stand.spieler) ? stand.spieler : [];
  var ich = null, du = null;
  for (var i = 0; i < spieler.length; i++) {
    var p = spieler[i];
    if (!p) continue;
    if (String(p.id) === S.online.id) ich = p;
    else if (!du) du = p;
  }
  var istHost = S.online.hostId ? S.online.id === S.online.hostId : (ich ? ich.rolle !== "guest" : true);
  S.online.istHost = istHost;
  S.online.partnerName = du ? String(du.name || "Mitspieler") : "";
  var status = String(stand.status || "invited");
  optionenMarkieren();

  if (status === "invited") {
    if (S.phase !== "wait") {
      S.phase = "wait"; S.welt = null; S.partner = null; S.spieler.tot = false; S.spieler.treppe = false; S.endeGesendet = false;
      S.gegnerSchritte = 0; S.gegnerRest = 0;
    }
    S.phase = "wait";
    document.body.classList.remove("zeigt-start");
    blattZeigen("warten"); hudSichtbar(false);
    wartenAnzeige(stand, spieler, ich, du);
    return { ok: true };
  }

  if (status === "active") {
    var key = String(stand.stockwerk) + ":" + String(stand.floorSeed) + ":" + String(stand.floorStartAt || "") + ":" + String(stand.versuch || 0);
    var neuerBoden = !S.welt || S.online.floorKey !== key || S.phase === "wait" || S.phase === "ende";
    if (neuerBoden) {
      S.online.floorKey = key;
      S.level = Math.max(1, Math.floor(zahlOder(stand.stockwerk, 1)));
      S.runSeed = Math.floor(zahlOder(stand.seed, 1)) >>> 0 || 1;
      S.versuch = Math.max(0, Math.floor(zahlOder(stand.versuch, 0)));
      var fs = Math.floor(zahlOder(stand.floorSeed, saatMischen(S.runSeed, S.level, 7, S.versuch))) >>> 0 || saatMischen(S.runSeed, S.level, 7, S.versuch);
      S.spieler.rolle = (ich && ich.rolle === "guest") || (!istHost) ? "girl" : "boy";
      S.spieler.tot = false; S.spieler.treppe = false; S.spieler.rolle = S.spieler.rolle;
      if (!weltLaden(fs, S.level, S.versuch, { floorStartAt: zahlOder(stand.floorStartAt, jetztMs + 500) })) {
        meldung("Der Kerker ließ sich nicht erzeugen.");
        return { ok: false, fehler: "welt" };
      }
      S.phase = "spiel"; S.pausiert = false; S.endeGesendet = false;
      S.ergebnis = { grund: "", text: "", titel: "", erfolg: false };
      blattZeigen(null); hudSichtbar(true);
      document.body.classList.remove("zeigt-start");
      S.letzteFrame = 0;
      fpsZuruecksetzen();
      if (S.partner) { S.partner.vx = 0; S.partner.vy = 0; }
      S.online.standJetzt = 0;
      kameraZielSetzen(true);
      klangResume(); klangSynchronisieren();
      hinweisZeigen("Stockwerk " + S.level + (S.levelAnzahl ? " / " + S.levelAnzahl : " · Endlos") + " – findet gemeinsam die Treppe.", 2100);
    } else {
      // eigene Wiederkehr nach dem Down
      if (ich) {
        if (S.spieler.tot && !ich.tot) {
          var restSchutz = ((zahlOder(ich.schutzBis, jetztMs) - jetztMs) / 1000);
          S.spieler.tot = false; S.spieler.bewegt = false; S.spieler.treppe = false;
          S.spieler.x = S.welt.start.x; S.spieler.y = S.welt.start.y;
          S.spieler.aim = Math.atan2(S.welt.treppe.y - S.welt.start.y, S.welt.treppe.x - S.welt.start.x);
          S.spieler.schutzBis = S.zeit + Math.max(0, restSchutz);
          S.online.floorKey = key;
          kameraZielSetzen(true);
          hinweisZeigen("Du bist zurück am Stockwerksanfang – kurz geschützt.", 2200);
        } else if (!S.spieler.tot && ich.tot) {
          S.spieler.tot = true; S.spieler.bewegt = false; S.spieler.treppe = false;
        } else if (ich.schutzBis) {
          var rs = ((zahlOder(ich.schutzBis, jetztMs) - jetztMs) / 1000);
          if (rs > 0) S.spieler.schutzBis = Math.max(S.spieler.schutzBis, S.zeit + rs);
        }
      }
    }
    // Partnerstand übernehmen
    if (!du) {
      S.partner = null;
    } else {
      var rolle = du.rolle === "guest" ? "girl" : "boy";
      if (!S.partner || S.partner.id !== du.id) {
        S.partner = {
          id: du.id, name: du.name || "Mitspieler", rolle: rolle,
          x: zahlOder(du.x, S.welt.start.x), y: zahlOder(du.y, S.welt.start.y),
          sollX: null, sollY: null, sollAim: null, sollBewegt: false,
          aim: zahlOder(du.dir, 0), bewegt: false, schrittPhase: 0, tot: !!du.tot, treppe: !!du.treppe, sichtbar: true
        };
        S.partner.sollX = S.partner.x; S.partner.sollY = S.partner.y; S.partner.sollAim = S.partner.aim;
      }
      S.partner.name = String(du.name || S.partner.name);
      S.partner.rolle = rolle;
      var nxp = zahlOder(du.x, S.partner.sollX != null ? S.partner.sollX : S.partner.x);
      var nyp = zahlOder(du.y, S.partner.sollY != null ? S.partner.sollY : S.partner.y);
      // Geschwindigkeit aus zwei Ständen schätzen, damit der Mitspieler zwischen den Ständen gleichmäßig läuft.
      if (S.partner.sollX != null && S.online.standJetzt && jetztMs > S.online.standJetzt) {
        var pdt = (jetztMs - S.online.standJetzt) / 1000;
        if (pdt > 0.02 && pdt < 0.9) {
          var pvx = (nxp - S.partner.sollX) / pdt, pvy = (nyp - S.partner.sollY) / pdt;
          if (Math.sqrt(pvx * pvx + pvy * pvy) < 5.5) {
            S.partner.vx = (S.partner.vx || 0) * 0.45 + pvx * 0.55;
            S.partner.vy = (S.partner.vy || 0) * 0.45 + pvy * 0.55;
          } else { S.partner.vx = 0; S.partner.vy = 0; }
        }
      }
      if (!du.bewegt || du.tot) { S.partner.vx = 0; S.partner.vy = 0; }
      S.online.standJetzt = jetztMs;
      S.partner.sollX = nxp; S.partner.sollY = nyp;
      S.partner.sollAim = zahlOder(du.dir, S.partner.aim || 0);
      S.partner.sollBewegt = !!du.bewegt;
      S.partner.tot = !!du.tot;
      S.partner.treppe = !!du.treppe;
      if (S.partner.tot) { S.partner.bewegt = false; S.partner.vx = 0; S.partner.vy = 0; }
    }
    return { ok: true };
  }

  if (status === "finished") {
    // Partner noch aktualisieren, damit das Bild stimmt
    if (du) {
      S.online.partnerName = String(du.name || "Mitspieler");
      if (S.partner) { S.partner.sollX = zahlOder(du.x, S.partner.sollX); S.partner.sollY = zahlOder(du.y, S.partner.sollY); S.partner.tot = !!du.tot; S.partner.treppe = !!du.treppe; }
    }
    var erfolg = !!stand.erfolg;
    var grund = String(stand.grund || (erfolg ? "sieg" : "beide-tot"));
    var titel, text;
    if (erfolg) {
      titel = "Der Ausgang!";
      text = "Ihr habt gemeinsam die Oberfläche erreicht und dem Kerker entkommen. " + (S.levelAnzahl ? S.level + " Stockwerke" : S.level + " Stockwerke") + " liegen hinter euch.";
    } else if (grund === "beide-tot") {
      titel = "Beide gefallen";
      text = "Keiner von euch hat es geschafft. Versucht dasselbe Stockwerk noch einmal – oder wagt einen ganz neuen Lauf.";
    } else {
      titel = "Vorbei";
      text = String(stand.text || "Die Flucht ist zu Ende.");
    }
    var warSchon = S.phase === "ende" && S.ergebnis && S.ergebnis.titel === titel && S.ergebnis.grund === grund;
    if (!warSchon) {
      S.endeGesendet = false;
      blattZeigen(null);
      spielBeenden(erfolg, grund, titel, text);
    }
    return { ok: true };
  }
  return { ok: true };
}

/* ---------- Start, Pause, Startbildschirm ---------- */
function starteSpiel(optionen) {
  var opt = istObjekt(optionen) ? optionen : {};
  if (opt.online && istObjekt(opt.online)) { onlineStarten(opt); return { ok: true, modus: "online" }; }
  if (opt.stil && opt.stufe == null && opt.laenge == null && opt.seed == null && opt.level == null) {
    if (STILE.indexOf(opt.stil) >= 0) { stilSetzen(opt.stil, true); return { ok: true, stil: S.stil }; }
  }
  if (opt.stil && STILE.indexOf(opt.stil) >= 0) stilSetzen(opt.stil, true);
  if (opt.schwierigkeit && STUFEN[opt.schwierigkeit]) S.stufe = opt.schwierigkeit;
  if (opt.stufe && STUFEN[opt.stufe]) S.stufe = opt.stufe;
  if (opt.laenge && LAENGEN[opt.laenge]) S.laenge = opt.laenge;
  if (opt.schatten && SCHATTEN_STUFEN[opt.schatten]) schattenSetzen(opt.schatten, true);
  S.modus = "solo";
  S.online.aktiv = false;
  S.online.letzterStand = null;
  S.partner = null;
  S.levelAnzahl = LAENGEN[S.laenge].stockwerke || 0;
  S.versuch = 0; S.tode = 0; S.zeit = 0; S.tick = 0; S.endeGesendet = false; S.pausiert = false;
  S.runSeed = (opt.seed != null && isFinite(Number(opt.seed))) ? (Math.floor(Number(opt.seed)) >>> 0) || 1 : neueSaat();
  S.level = 1;
  if (opt.level != null && isFinite(Number(opt.level))) S.level = Math.max(1, Math.min(999, Math.floor(Number(opt.level))));
  S.spieler.rolle = S.stil === "maedchen" ? "girl" : "boy";
  S.spieler.tot = false; S.spieler.treppe = false; S.spieler.schutzBis = 0;
  S.kamera.bereit = false;
  var fs = saatMischen(S.runSeed, S.level, 7, 0);
  if (!weltLaden(fs, S.level, 0, null)) {
    meldung("Der Kerker ließ sich nicht erzeugen. Bitte noch einmal versuchen.");
    return { ok: false, fehler: "welt" };
  }
  S.phase = "spiel";
  document.body.classList.remove("zeigt-start");
  blattZeigen(null);
  hudSichtbar(true);
  optionenMarkieren();
  klangResume(); klangSynchronisieren();
  hudAktualisieren();
  hinweisZeigen("Stockwerk 1" + (S.levelAnzahl ? " / " + S.levelAnzahl : " · Endlos") + " – finde die Treppe nach oben.", 2200);
  return { ok: true, modus: "solo", seed: S.runSeed, level: S.level };
}

function zurStart() {
  S.phase = "start";
  S.pausiert = false;
  S.welt = null;
  welt3DEntsorgen();
  S.modus = "solo";
  S.online.aktiv = false;
  S.partner = null;
  S.spieler.tot = false; S.spieler.treppe = false; S.spieler.bewegt = false;
  S.keys = Object.create(null);
  S.apiRichtung.x = 0; S.apiRichtung.y = 0;
  S.touch.aktiv = false; touchAnzeigeAktualisieren();
  document.body.classList.add("zeigt-start");
  blattZeigen("startBildschirm");
  hudSichtbar(false);
  hinweisZeigen("", 0);
  optionenMarkieren();
  klangSynchronisieren();
  startVorschauZeichnen();
}

function pauseUmschalten(an) {
  if (S.phase !== "spiel") return { ok: false, fehler: "phase" };
  if (S.online.aktiv) {
    hinweisZeigen("Im Online-Spiel läuft der Kerker weiter – Pause gibt es nur allein.", 2000);
    return { ok: false, fehler: "online" };
  }
  var ziel = an == null ? !S.pausiert : !!an;
  if (ziel === S.pausiert) return { ok: true, pausiert: S.pausiert };
  if (ziel) {
    S.pausiert = true;
    S.pauseStart = performance.now();
    blattZeigen("blattPause");
    fensterEreignis("geckodungeon:pausiert", {});
  } else {
    S.pausiert = false;
    var vergangen = performance.now() - S.pauseStart;
    if (S.floorStartMs) S.floorStartMs += vergangen;
    S.pauseStart = 0;
    blattZeigen(null);
    fensterEreignis("geckodungeon:weiter", {});
    S.letzteFrame = 0;
  }
  hudAktualisieren();
  klangSynchronisieren();
  return { ok: true, pausiert: S.pausiert };
}

/* ---------- Hauptschritt und Schleife ---------- */
function spielSchritt(dt) {
  S.zeit += dt; S.tick++;
  var w = S.welt;
  if (!w) return;
  spielerAktualisieren(dt);
  tuerenAktualisieren(dt);
  gegnerSimulieren();
  kollisionenPruefen();
  if (S.phase !== "spiel") return;
  treppePruefen();
  if (S.phase !== "spiel") return;
  kameraFolgen(dt);
  // Audio: Schritte des Partners, Gegnerklänge, Hörerposition
  if (S.partner && S.partner.bewegt && S.partner.schrittPhase >= (S.partner.letzteSchrittPhase || 0) + Math.PI) {
    S.partner.letzteSchrittPhase = (S.partner.letzteSchrittPhase || 0) + Math.PI;
    klangSchritt(S.partner.x, S.partner.y, false, ((Math.floor(S.partner.letzteSchrittPhase / Math.PI) % 2) === 0));
  }
  if (S.tick % 8 === 0) klangHoererAktualisieren();
  klangGegnerTakt(S.zeit);
  // Online: Stand regelmäßig melden
  if (S.online.aktiv && S.phase === "spiel") {
    if (performance.now() - (S.online.letzteSende || 0) > 90) onlineStandAusgeben();
  }
  if (S.tick % 6 === 0) hudAktualisieren();
}

function onlineWarteTakt() {
  if (!S.online.aktiv) return;
  var jetzt = performance.now();
  if (jetzt - (S.online.letzteSende || 0) > 130) onlineStandAusgeben();
}

var FPS_FENSTER_START = 0, FPS_BILDER = 0, LETZTE_QUALITAET = 0, FPS_SCHLECHT = 0;
function fpsZuruecksetzen() { FPS_FENSTER_START = 0; FPS_BILDER = 0; FPS_SCHLECHT = 0; }
function schleife(ts) {
  window.requestAnimationFrame(schleife);
  var roh = S.letzteFrame ? (ts - S.letzteFrame) / 1000 : 0;
  // Nach Pause, Tab-Wechsel oder langem Hänger die Bildratenmessung neu beginnen.
  if (roh > 0.25) fpsZuruecksetzen();
  var dt = S.letzteFrame ? roh : 0;
  S.letzteFrame = ts;
  if (dt > 0.06) dt = 0.06;
  if (dt < 0) dt = 0;
  S.dt = dt;
  var pf = S.prof, tf = pf ? performance.now() : 0;
  if (S.phase === "spiel" && !S.pausiert) {
    spielSchritt(dt);
  } else if (S.phase === "wait") {
    S.zeit += dt;
    onlineWarteTakt();
  }
  if (pf) { var ts1 = performance.now(); pf.schritt += ts1 - tf; tf = ts1; }
  hinweisTakt();
  zeichne3D(ts);
  if (pf) {
    var te = performance.now() - tf;
    pf.gesamt += te; pf.letzte = te; if (te > pf.max) pf.max = te;
  }
  // Bildrate messen; Qualität nur bei anhaltend niedriger Bildrate senken (nicht im Testmodus).
  // Kein automatisches Hochregeln mehr: das ständige Ändern der Zeichenfläche wirkte wie Ruckeln.
  if (!FPS_FENSTER_START) FPS_FENSTER_START = ts;
  if (document.hidden) {
    fpsZuruecksetzen(); FPS_FENSTER_START = ts;
  } else if (ts - FPS_FENSTER_START >= 1000) {
    var fps = FPS_BILDER;
    S.fps = fps;
    FPS_FENSTER_START = ts; FPS_BILDER = 0;
    if (!S.testModus && S.phase === "spiel" && !S.pausiert) {
      if (fps > 0 && fps < 38 && S.qualitaet > 0.58) {
        FPS_SCHLECHT++;
        if (FPS_SCHLECHT >= 3 && ts - LETZTE_QUALITAET > 4500) {
          S.qualitaet = Math.max(0.58, S.qualitaet - 0.14);
          LETZTE_QUALITAET = ts; FPS_SCHLECHT = 0;
          qualitaetSenken();
        }
      } else FPS_SCHLECHT = 0;
    }
  }
  if (!document.hidden) FPS_BILDER++;
}

/* ---------- Touch ---------- */
function touchAnzeigeAktualisieren() {
  var basis = $("touchBasis"), knopf = $("touchKnopf");
  if (!basis) return;
  if (!S.touch.aktiv) { basis.setAttribute("hidden", ""); return; }
  basis.removeAttribute("hidden");
  basis.style.left = S.touch.basisX + "px";
  basis.style.top = S.touch.basisY + "px";
  if (knopf) {
    var dx = S.touch.x - S.touch.basisX, dy = S.touch.y - S.touch.basisY;
    var l = Math.sqrt(dx * dx + dy * dy);
    if (l > 48) { dx = dx / l * 48; dy = dy / l * 48; }
    knopf.style.transform = "translate(" + dx + "px," + dy + "px)";
  }
}
function touchStarten(id, clientX, clientY) {
  if (S.phase !== "spiel" || S.pausiert || S.spieler.tot) return;
  var can = $("feld");
  if (!can) return;
  var r = can.getBoundingClientRect();
  S.touch.aktiv = true; S.touch.id = id;
  S.touch.basisX = clientX - r.left; S.touch.basisY = clientY - r.top;
  S.touch.x = S.touch.basisX; S.touch.y = S.touch.basisY;
  touchAnzeigeAktualisieren();
}
function touchBewegen(id, clientX, clientY) {
  if (!S.touch.aktiv || S.touch.id !== id) return;
  var can = $("feld");
  if (!can) return;
  var r = can.getBoundingClientRect();
  S.touch.x = clientX - r.left; S.touch.y = clientY - r.top;
  // Die Lampe schwenkt in spielerAktualisieren weich in die Bewegungsrichtung (kein Sprung am Finger).
  touchAnzeigeAktualisieren();
}
function touchBeenden(id) {
  if (!S.touch.aktiv || (id != null && S.touch.id !== id)) return;
  S.touch.aktiv = false; S.touch.id = -1;
  touchAnzeigeAktualisieren();
}

/* ---- 50_api.js ---- */
/* =====================================================================
   Öffentliche Schnittstelle 2.0, Ereignisse, Eingabe und Anlauf
   ===================================================================== */

function begrenztesZustand() {
  var w = S.welt;
  var z = {
    version: VERSION, name: SPIEL_NAME,
    startbildschirm: S.phase === "start",
    phase: S.phase,
    laeuft: S.phase === "spiel" && !S.pausiert,
    pausiert: !!S.pausiert,
    beendet: S.phase === "ende",
    tick: S.tick,
    zeit: Math.round(S.zeit * 100) / 100,
    modus: S.online.aktiv ? "online" : "solo",
    stufe: S.stufe, laenge: S.laenge,
    level: S.level, levelAnzahl: S.levelAnzahl,
    versuch: S.versuch, tode: S.tode,
    seed: S.runSeed, floorSeed: S.floorSeed || 0,
    stil: S.stil, stilWahl: !S.stilVonAussen && !S.online.aktiv,
    ergebnis: kopie(S.ergebnis),
    spieler: {
      x: Math.round(S.spieler.x * 1000) / 1000, y: Math.round(S.spieler.y * 1000) / 1000,
      dir: Math.round(S.spieler.dir * 1000) / 1000, aim: Math.round(S.spieler.aim * 1000) / 1000,
      bewegt: !!S.spieler.bewegt, tot: !!S.spieler.tot, treppe: !!S.spieler.treppe,
      schutzBis: Math.round(S.spieler.schutzBis * 100) / 100,
      rolle: S.spieler.rolle || "boy"
    },
    partner: S.partner ? {
      id: S.partner.id, name: S.partner.name, rolle: S.partner.rolle,
      x: Math.round(S.partner.x * 1000) / 1000, y: Math.round(S.partner.y * 1000) / 1000,
      aim: Math.round((S.partner.aim || 0) * 1000) / 1000, bewegt: !!S.partner.bewegt, tot: !!S.partner.tot, treppe: !!S.partner.treppe
    } : null,
    kamera: { x: Math.round(S.kamera.x * 1000) / 1000, y: Math.round(S.kamera.y * 1000) / 1000 },
    ansicht: { breite: S.ansicht.b, hoehe: S.ansicht.h, kachel: S.ansicht.kachel, dpr: S.ansicht.dpr, pw: S.ansicht.pw, ph: S.ansicht.ph },
    online: {
      aktiv: !!S.online.aktiv, id: S.online.id, name: S.online.name, partnerName: S.online.partnerName,
      status: (S.online.letzterStand && S.online.letzterStand.status) || "",
      hostId: S.online.hostId, guestId: S.online.guestId, istHost: !!S.online.istHost,
      standSeq: S.online.standSeq, offset: Math.round(S.online.offset || 0),
      treppeBereit: !!S.online.treppeBereit, downBis: Math.round((S.spieler.downBis || 0) * 100) / 100
    },
    audio: {
      bereit: !!S.audio.bereit, laeuft: !!S.audio.laeuft, kontext: S.audio.kontext || "aus",
      ton: !!S.ton, gespielt: kopie(S.audio.gespielt)
    },
    fps: Math.round(S.fps || 0), qualitaet: Math.round(S.qualitaet * 100) / 100,
    schatten: S.schatten
  };
  if (w) {
    var karte = [];
    for (var y = 0; y < w.hoehe; y++) {
      var zeile = "";
      for (var x = 0; x < w.breite; x++) {
        var i = y * w.breite + x;
        var f = w.felder[i];
        if (f === 0) zeile += w.blockiert[i] ? "X" : "#";
        else if (f === 2) zeile += "D";
        else if (f === 3) zeile += "T";
        else zeile += w.blockiert[i] ? "X" : ".";
      }
      karte.push(zeile);
    }
    z.welt = {
      breite: w.breite, hoehe: w.hoehe, seed: w.seed, level: w.level,
      start: { x: w.start.x, y: w.start.y, zelleX: w.startZelle.x, zelleY: w.startZelle.y },
      treppe: { x: w.treppe.x, y: w.treppe.y, zelleX: w.treppeZelle.x, zelleY: w.treppeZelle.y },
      wegLaenge: w.wegLaenge, raumAnzahl: w.raumAnzahl,
      raeume: w.raeume.map(function (r) { return { x: r.x, y: r.y, w: r.w, h: r.h, typ: r.typ, thema: r.thema || "", dekoStufe: r.dekoStufe || "", fiebertraum: r.fiebertraum || "" }; }),
      tueren: w.tueren.map(function (t) { return { x: t.x, y: t.y, achse: t.achse, offen: !!t.offen, oeffnung: Math.round(t.oeffnung * 100) / 100, raum: t.raum }; }),
      gegner: w.gegner.map(function (e) {
        return { id: e.id, art: e.art, x: e.x, y: e.y, vonX: e.vonX, vonY: e.vonY, zelleX: e.zelleX, zelleY: e.zelleY, zielX: e.zielX, zielY: e.zielY, richtungX: e.richtungX, richtungY: e.richtungY, tempo: e.tempo, pause: e.pause };
      }),
      gegnerArten: w.gegnerArten ? w.gegnerArten.slice() : [],
      dekos: w.dekos.map(function (d) {
        var o = { art: d.art, x: d.x, y: d.y, wand: !!d.wand };
        if (d.wand) { o.seite = d.seite; o.fx = d.fx; o.fy = d.fy; }
        if (d.ausr) o.ausr = d.ausr;
        return o;
      }),
      karte: karte,
      kartenBreite: w.breite, kartenHoehe: w.hoehe
    };
  }
  return z;
}

function einstellungenApi() {
  var stufen = [], laengen = [];
  for (var k in STUFEN) {
    if (!Object.prototype.hasOwnProperty.call(STUFEN, k)) continue;
    stufen.push({ id: k, name: STUFEN[k].name, anzahl: STUFEN[k].anzahl, tempo: STUFEN[k].tempo });
  }
  for (var l in LAENGEN) {
    if (!Object.prototype.hasOwnProperty.call(LAENGEN, l)) continue;
    laengen.push({ id: l, name: LAENGEN[l].name, stockwerke: LAENGEN[l].stockwerke });
  }
  return {
    version: VERSION, name: SPIEL_NAME,
    stil: S.stil, stile: STILE.slice(),
    stilWahl: !S.stilVonAussen && !S.online.aktiv,
    schatten: S.schatten,
    schattenStufen: Object.keys(SCHATTEN_STUFEN).map(function (id) { return { id: id, name: SCHATTEN_STUFEN[id].name, groesse: SCHATTEN_STUFEN[id].groesse }; }),
    stufen: stufen, stufe: S.stufe,
    laengen: laengen, laenge: S.laenge,
    modi: ["solo", "online"], modus: S.online.aktiv ? "online" : "solo",
    spieler: 2,
    steuerung: { pc: ["WASD", "Pfeiltasten", "Maus (Blickrichtung)"], touch: "Fingerbewegung richtet Lampe und Figur aus" }
  };
}

function startApi(konfiguration) {
  if (konfiguration !== undefined && konfiguration !== null && !istObjekt(konfiguration)) {
    return { ok: false, fehler: "daten-muessen-objekt-sein" };
  }
  var k = konfiguration || {};
  if (k.online !== undefined) {
    if (!istObjekt(k.online)) return { ok: false, fehler: "online-muss-objekt-sein" };
    if (k.online.id !== undefined && typeof k.online.id !== "string") return { ok: false, fehler: "online-id-muss-text-sein" };
    if (k.online.name !== undefined && typeof k.online.name !== "string") return { ok: false, fehler: "online-name-muss-text-sein" };
    if (S.phase === "spiel" && S.online.aktiv) {
      // Erneuter Aufruf durch den Connector (z. B. nach Neuladen des Rahmens): neu verbinden
    }
    if (k.stil !== undefined) {
      if (typeof k.stil !== "string" || STILE.indexOf(k.stil) < 0) return { ok: false, fehler: "unbekannter-stil" };
      stilSetzen(k.stil, true);
    } else S.stilVonAussen = true;
    onlineStarten(k);
    return { ok: true, stil: S.stil, modus: "online", online: true, gestartet: false };
  }
  if (k.stil !== undefined) {
    if (typeof k.stil !== "string" || STILE.indexOf(k.stil) < 0) return { ok: false, fehler: "unbekannter-stil" };
  }
  if (k.schwierigkeit !== undefined && !STUFEN[k.schwierigkeit]) return { ok: false, fehler: "unbekannte-schwierigkeit" };
  if (k.stufe !== undefined && !STUFEN[k.stufe]) return { ok: false, fehler: "unbekannte-schwierigkeit" };
  if (k.laenge !== undefined && !Object.prototype.hasOwnProperty.call(LAENGEN, k.laenge)) return { ok: false, fehler: "unbekannte-laenge" };
  if (k.schatten !== undefined && !SCHATTEN_STUFEN[k.schatten]) return { ok: false, fehler: "unbekannte-schattenqualitaet" };
  if (k.seed !== undefined && k.seed !== null && !isFinite(Number(k.seed))) return { ok: false, fehler: "seed-muss-zahl-sein" };
  if (k.level !== undefined && k.level !== null && (!isFinite(Number(k.level)) || Number(k.level) < 1)) return { ok: false, fehler: "level-muss-zahl-sein" };
  var nurStil = k.stil !== undefined && !Object.keys(k).some(function (s) { return s !== "stil"; });
  if (nurStil) {
    stilSetzen(k.stil, true);
    optionenMarkieren();
    return { ok: true, gestartet: false, stil: S.stil, modus: "solo" };
  }
  if (S.online.aktiv) return { ok: false, fehler: "spiel-laeuft" };
  var r = starteSpiel(k);
  if (!r.ok) return r;
  return {
    ok: true, gestartet: true, stil: S.stil, modus: r.modus, seed: r.seed, level: r.level,
    stufe: S.stufe, laenge: S.laenge, levelAnzahl: S.levelAnzahl
  };
}

function aktionApi(name, daten) {
  if (typeof name !== "string" || !name) return { ok: false, fehler: "unbekannte-aktion" };
  if (daten !== undefined && daten !== null && !istObjekt(daten)) return { ok: false, fehler: "daten-muessen-objekt-sein" };
  var d = daten || {};
  switch (name) {
    case "stand": {
      if (!S.online.aktiv) return { ok: false, fehler: "online-nicht-gestartet" };
      var stand = d.spiel !== undefined ? d.spiel : (d.game !== undefined ? d.game : d);
      return onlineStandAnwenden(stand);
    }
    case "schatten": {
      if (typeof d.wert !== "string" || !SCHATTEN_STUFEN[d.wert]) return { ok: false, fehler: "unbekannte-schattenqualitaet" };
      schattenSetzen(d.wert, false);
      return { ok: true, schatten: S.schatten };
    }
    case "stil": {
      if (typeof d.stil !== "string") return { ok: false, fehler: "stil-muss-text-sein" };
      if (STILE.indexOf(d.stil) < 0) return { ok: false, fehler: "unbekannter-stil" };
      stilSetzen(d.stil, false);
      return { ok: true, stil: S.stil };
    }
    case "start":
      if (S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      return startApi(d);
    case "zurStart":
      if (S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      zurStart();
      return { ok: true };
    case "pause": {
      if (S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (S.phase !== "spiel") return { ok: false, fehler: "spiel-laeuft-nicht" };
      if (S.pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      pauseUmschalten(true);
      return { ok: true, pausiert: true };
    }
    case "resume": {
      if (S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (!S.pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      pauseUmschalten(false);
      return { ok: true, pausiert: false };
    }
    case "weiter": {
      if (S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (S.pausiert) { pauseUmschalten(false); return { ok: true, pausiert: false, weiter: true }; }
      if (S.phase === "ende") { var rr = starteSpiel({ schwierigkeit: S.stufe, laenge: S.laenge }); return rr.ok ? { ok: true, neu: true, seed: S.runSeed, weiter: true } : rr; }
      return { ok: false, fehler: "aktion-nicht-erlaubt" };
    }
    case "neu": {
      if (S.online.aktiv) {
        if (S.phase !== "ende") return { ok: false, fehler: "aktion-nicht-erlaubt" };
        fensterEreignis("geckodungeon:neu", {});
        return { ok: true, gesendet: true };
      }
      if (S.phase === "start") return { ok: false, fehler: "spiel-laeuft-nicht" };
      var r = starteSpiel({ schwierigkeit: S.stufe, laenge: S.laenge });
      return r.ok ? { ok: true, neu: true, seed: S.runSeed, stufe: S.stufe, laenge: S.laenge } : r;
    }
    case "versuch": {
      if (!S.online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (S.phase !== "ende") return { ok: false, fehler: "aktion-nicht-erlaubt" };
      fensterEreignis("geckodungeon:versuch", {});
      return { ok: true, gesendet: true };
    }
    case "onlineStart": {
      if (!S.online.aktiv) return { ok: false, fehler: "online-nicht-gestartet" };
      fensterEreignis("geckodungeon:start", {});
      return { ok: true, gesendet: true };
    }
    case "regeln": {
      if (!S.online.aktiv) return { ok: false, fehler: "online-nicht-gestartet" };
      if (d.stufe !== undefined && !STUFEN[d.stufe]) return { ok: false, fehler: "unbekannte-schwierigkeit" };
      if (d.laenge !== undefined && !Object.prototype.hasOwnProperty.call(LAENGEN, d.laenge)) return { ok: false, fehler: "unbekannte-laenge" };
      if (d.stufe) S.stufe = d.stufe;
      if (d.laenge) S.laenge = d.laenge;
      optionenMarkieren();
      fensterEreignis("geckodungeon:regeln", { stufe: S.stufe, laenge: S.laenge });
      return { ok: true, gesendet: true };
    }
    default:
      return { ok: false, fehler: "unbekannte-aktion" };
  }
}

function stopApi() {
  if (S.online.aktiv) return { ok: true, ignoriert: true };
  zurStart();
  return { ok: true };
}
function startbildschirmApi() {
  if (S.online.aktiv) return { ok: true, ignoriert: true };
  zurStart();
  return { ok: true, startbildschirm: true };
}
function pauseApi() { return aktionApi("pause", {}); }
function resumeApi() { return aktionApi("resume", {}); }
function weiterApi() { return aktionApi("weiter", {}); }

/* ---------- Ereignis- und Tastenhilfen ---------- */
function tasteIstBedienung(el) {
  if (!el) return false;
  var tag = el.tagName;
  return tag === "BUTTON" || tag === "A" || tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || el.isContentEditable;
}

function tasteRunter(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  var code = e.code || e.key;
  if (code === "KeyP" || e.key === "p" || e.key === "P") {
    if (S.phase !== "spiel" && !S.pausiert) return;
    if (tasteIstBedienung(e.target) && e.target.getClientRects().length) return;
    e.preventDefault();
    if (S.pausiert) pauseUmschalten(false); else pauseUmschalten(true);
    return;
  }
  if (e.key === "Escape") {
    if (window.TGSpiel && TGSpiel.vollbild && TGSpiel.vollbild.ist()) return;
    if (S.pausiert) { e.preventDefault(); pauseUmschalten(false); }
    else if (S.phase === "spiel" && !S.online.aktiv) { e.preventDefault(); pauseUmschalten(true); }
    return;
  }
  if (code === "KeyW" || code === "KeyA" || code === "KeyS" || code === "KeyD" ||
      code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") {
    if (S.phase !== "spiel" || S.pausiert) return;
    if (tasteIstBedienung(e.target) && (code.indexOf("Arrow") === 0)) return;
    S.keys[code] = true;
    e.preventDefault();
    if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") {
      // Pfeiltasten sollen die Seite nicht scrollen
      e.stopPropagation();
    }
  }
}
function tasteHoch(e) {
  var code = e.code || e.key;
  if (S.keys[code]) delete S.keys[code];
  if (code === "KeyW" || code === "KeyA" || code === "KeyS" || code === "KeyD" || code.indexOf("Arrow") === 0) {
    if (S.phase === "spiel" && !tasteIstBedienung(e.target)) e.preventDefault();
  }
}

function eingabeBinden() {
  var can = $("feld");
  if (can) {
    can.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") { if (S.touch.aktiv) touchBewegen(e.pointerId, e.clientX, e.clientY); return; }
      if (S.phase !== "spiel" || S.pausiert) return;
      var r = can.getBoundingClientRect();
      S.mausX = e.clientX - r.left; S.mausY = e.clientY - r.top;
      S.mausAktivBis = S.zeit + 2.6;
    });
    can.addEventListener("pointerdown", function (e) {
      if (S.phase !== "spiel" || S.pausiert) return;
      if (e.pointerType === "touch" || e.pointerType === "pen") {
        e.preventDefault();
        touchStarten(e.pointerId, e.clientX, e.clientY);
        try { can.setPointerCapture(e.pointerId); } catch (err) {}
      } else if (e.pointerType === "mouse" || !e.pointerType) {
        var r = can.getBoundingClientRect();
        S.mausX = e.clientX - r.left; S.mausY = e.clientY - r.top;
        S.mausAktivBis = S.zeit + 2.6;
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      }
    });
    can.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") touchBeenden(e.pointerId); });
    can.addEventListener("pointercancel", function (e) { if (e.pointerType !== "mouse") touchBeenden(e.pointerId); });
    can.addEventListener("pointerleave", function (e) { if (e.pointerType !== "mouse" && S.touch.aktiv) touchBeenden(e.pointerId); });
    can.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  window.addEventListener("keydown", tasteRunter);
  window.addEventListener("keyup", tasteHoch);
  window.addEventListener("blur", function () {
    S.keys = Object.create(null);
    if (S.touch.aktiv) touchBeenden();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { S.keys = Object.create(null); if (S.touch.aktiv) touchBeenden(); fpsZuruecksetzen(); }
  });
  window.addEventListener("resize", function () { requestAnimationFrame(ansichtAnpassen); });
  window.addEventListener("orientationchange", function () { setTimeout(ansichtAnpassen, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", function () { requestAnimationFrame(ansichtAnpassen); });
  if (window.ResizeObserver) {
    var geplant = false;
    var ro = new ResizeObserver(function () {
      if (geplant) return; geplant = true;
      requestAnimationFrame(function () { geplant = false; ansichtAnpassen(); });
    });
    var bu = $("buehne"); if (bu) ro.observe(bu);
  }
}

function knoepfeBinden() {
  function klick(id, fn) {
    var el = $(id);
    if (el) el.addEventListener("click", function (e) { e.preventDefault(); try { fn(e); } catch (err) { /* nie werfen */ } });
  }
  function optionenBinden(containerId, attr, uebernehmen) {
    var cont = $(containerId);
    if (!cont) return;
    cont.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("button[" + attr + "]") : null;
      if (!b) return;
      e.preventDefault();
      var wert = b.getAttribute(attr);
      uebernehmen(wert);
      optionenMarkieren();
    });
  }
  optionenBinden("stufeKnoepfe", "data-stufe", function (w) { if (STUFEN[w]) S.stufe = w; });
  optionenBinden("laengeKnoepfe", "data-laenge", function (w) { if (Object.prototype.hasOwnProperty.call(LAENGEN, w)) S.laenge = w; });
  optionenBinden("schattenKnoepfe", "data-schatten", function (w) { schattenSetzen(w, false); });
  optionenBinden("wartenStufeKnoepfe", "data-stufe", function (w) {
    if (!STUFEN[w]) return;
    S.stufe = w;
    fensterEreignis("geckodungeon:regeln", { stufe: S.stufe, laenge: S.laenge });
  });
  optionenBinden("wartenLaengeKnoepfe", "data-laenge", function (w) {
    if (!Object.prototype.hasOwnProperty.call(LAENGEN, w)) return;
    S.laenge = w;
    fensterEreignis("geckodungeon:regeln", { stufe: S.stufe, laenge: S.laenge });
  });
  klick("knopfStarten", function () {
    S.stilVonAussen = S.stilVonAussen && false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    starteSpiel({ schwierigkeit: S.stufe, laenge: S.laenge });
  });
  klick("knopfTon", function () { klangTonSetzen(!S.ton); });
  klick("knopfPause", function () { if (S.pausiert) pauseUmschalten(false); else pauseUmschalten(true); });
  klick("knopfWeiter", function () { pauseUmschalten(false); });
  klick("knopfPauseNeustart", function () {
    S.pausiert = false;
    blattZeigen(null);
    starteSpiel({ schwierigkeit: S.stufe, laenge: S.laenge });
  });
  klick("knopfPauseStart", function () { S.pausiert = false; zurStart(); });
  klick("knopfNochmal", function () {
    if (S.online.aktiv) {
      if (S.phase === "ende") fensterEreignis("geckodungeon:neu", {});
    } else {
      starteSpiel({ schwierigkeit: S.stufe, laenge: S.laenge });
    }
  });
  klick("knopfVersuch", function () {
    if (S.online.aktiv && S.phase === "ende") fensterEreignis("geckodungeon:versuch", {});
  });
  klick("knopfEndeStart", function () { if (!S.online.aktiv) zurStart(); });
  klick("knopfOnlineStart", function () {
    if (!S.online.aktiv || S.phase !== "wait") return;
    if ($("wartenHost") && !$("wartenHost").hasAttribute("hidden")) fensterEreignis("geckodungeon:start", {});
  });
}

function tonAnzeigeAktualisieren() {
  var k = $("knopfTon");
  if (!k) return;
  k.textContent = S.ton ? "♪ Ton" : "♪ Ton aus";
  k.setAttribute("aria-pressed", S.ton ? "true" : "false");
  k.setAttribute("aria-label", S.ton ? "Ton ausblenden" : "Ton einschalten");
  k.title = S.ton ? "Ton ausblenden" : "Ton einschalten";
}

/* ---------- Anlauf ---------- */
function anlauf() {
  try {
    S.testModus = /[?&]test=1(&|$)/.test(location.search || "");
    if (S.testModus) S.qualitaet = 1;
    S.ton = speichernLesen(SPEICHER_TON) !== "0";
    S.stil = (window.TGStil && typeof TGStil.hole === "function") ? TGStil.hole() : "klassisch";
    if (STILE.indexOf(S.stil) < 0) S.stil = "klassisch";
    S.stilVonAussen = false;
    document.documentElement.dataset.stil = S.stil;
    document.body.setAttribute("data-stil", S.stil);
    var gs = speichernLesen(SPEICHER_SCHATTEN);
    if (gs && SCHATTEN_STUFEN[gs]) S.schatten = gs;
    if (!szeneInitialisieren()) {
      var hw = $("hinweis");
      if (hw) { hw.textContent = "WebGL wird fuer die 3D-Darstellung benoetigt."; hw.removeAttribute("hidden"); }
    }
    tonAnzeigeAktualisieren();
    if (window.TGStil && typeof TGStil.startSteuerung === "function") {
      var stelle = document.querySelector("#stilBlock [data-tg-start-stil]");
      if (stelle) { try { TGStil.startSteuerung(stelle); } catch (e) {} }
    }
    if (window.TGStil && typeof TGStil.beiWechsel === "function") {
      TGStil.beiWechsel(function (wert) {
        if (S.stilVonAussen || S.online.aktiv) return;
        stilSetzen(wert, false);
      });
    }
    if (window.TGSpiel && TGSpiel.vollbild) {
      TGSpiel.vollbild.knopf($("knopfVollbild"), { textAn: "Vollbild aus", textAus: "Vollbild" });
      TGSpiel.vollbild.beiWechsel(function () { setTimeout(ansichtAnpassen, 70); });
    }
    optionenMarkieren();
    S.phase = "start";
    document.body.classList.add("zeigt-start");
    blattZeigen("startBildschirm");
    hudSichtbar(false);
    ansichtAnpassen();
    startVorschauZeichnen();
    eingabeBinden();
    knoepfeBinden();
    window.requestAnimationFrame(schleife);
    S.bereit = true;
    setTimeout(function () { fensterEreignis("geckodungeon:bereit", { version: VERSION }); }, 0);
  } catch (fehler) {
    S.bereit = false;
  }
}

/* ---------- Schnittstelle ---------- */
function apiSicher(fn) {
  return function () {
    try { return fn.apply(null, arguments); }
    catch (fehler) { return { ok: false, fehler: "interner-fehler" }; }
  };
}
var schnittstelle = {
  version: VERSION,
  name: SPIEL_NAME,
  bereit: true,
  whenReady: function () { return Promise.resolve({ ok: true, version: VERSION }); },
  start: apiSicher(startApi),
  einstellungen: apiSicher(function () { return kopie(einstellungenApi()); }),
  zustand: apiSicher(function () { return kopie(begrenztesZustand()); }),
  aktion: apiSicher(aktionApi),
  startbildschirm: apiSicher(startbildschirmApi),
  stop: apiSicher(stopApi),
  pause: apiSicher(pauseApi),
  resume: apiSicher(resumeApi),
  weiter: apiSicher(weiterApi)
};
try {
  Object.defineProperty(schnittstelle, "_test", {
    enumerable: false, configurable: false, writable: false,
    value: Object.freeze({
      erzeugeWelt: function (floorSeed, level, stufe, versuch) { return kopie(erzeugeWelt(floorSeed, level, stufe || S.stufe, versuch || 0)); },
      weltPruefen: function (w, stufe) { return kopie(weltPruefen(w, stufe || S.stufe)); },
      szeneInfo: function () { return kopie(szeneInfo()); },
      mausWeltPunkt: function (mx, my) { return mausWeltPunkt(mx, my); },
      belichtung: function (werte) { return belichtungSetzen(werte); },
      schattenSetzen: function (wert) { return schattenSetzen(wert, true); },
      kollisionsFrei: function (w, x, y, r) { return kollisionsFrei(w, x, y, r == null ? SPIELER_RADIUS : r); },
      grafik: function () { return szeneGrafikInfo(); },
      zielAim: function (a) {
        if (!S.testModus || !isFinite(Number(a))) return false;
        S.spieler.aim = Number(a);
        return true;
      },
      profil: function (an) { if (!S.testModus) return false; return profilStarten(an); },
      verdeckung: function () { return kopie(wandVerdeckungInfo()); },
      zellen: function () { return kopie(R3.zellen || []); },
      schattenwerfer: function (an) { if (!S.testModus) return false; if (R3.wandSchatten) { R3.wandSchatten.visible = !!an; return true; } return false; },
      profilWerte: function () { return profilWerte(); },
      dekoGrafik: function () { return kopie(dekoGrafikInfo()); },
      hybridSzene: function () {
        if (!S.testModus || !S.welt || S.phase !== "spiel") return null;
        var info = dekoHybridSzene(S.welt);
        if (!info) return null;
        var zx = info.spieler.x, zy = info.spieler.y;
        S.spieler.x = zx; S.spieler.y = zy; S.spieler.tot = false; S.spieler.kameraBereit = false;
        S.spieler.schutzBis = performance.now() + 120000;
        if (info.blick != null) S.spieler.aim = info.blick;
        welt3DAufbauen(S.welt);
        return kopie(info);
      },
      dekoKatalog: function () { return kopie(DEKO_KATALOG); },
      dekoBibliothek: function () { return kopie(dekoBibliothekWerte()); },
      dekoMasse: function () { return kopie(dekoMassePruefen()); },
      dekoBildGeladen: function (art, stil) { return !!(typeof dekoBild === "function" && dekoBild(stil || S.stil, art)); },
      dekoEnsembles: function () { return kopie(DEKO_ENSEMBLEN); },
      dekoRegistrieren: function (art, daten) {
        if (typeof art !== "string" || !art || DEKO_KATALOG[art]) return false;
        var e = dekoDefiniere(art, daten || {});
        return true;
      },
      setzeSpieler: function (x, y, schutz) {
        if (!S.testModus || !S.welt || S.phase !== "spiel" || !isFinite(Number(x)) || !isFinite(Number(y))) return false;
        S.spieler.x = Number(x); S.spieler.y = Number(y);
        S.spieler.tot = false; S.spieler.kameraBereit = false;
        if (!schutz) S.spieler.schutzBis = 0;
        return true;
      },
      konst: { LICHT_WEITE: LICHT_WEITE, LICHT_WINKEL: LICHT_WINKEL, SPIELER_TEMPO: SPIELER_TEMPO, KONTAKT_RADIUS: KONTAKT_RADIUS, TOTEN_WARTE_MS: TOTEN_WARTE_MS, SCHUTZ_MS: SCHUTZ_MS, START_SCHUTZ_MS: START_SCHUTZ_MS, GEGNER_TEMPO: kopie(GEGNER_TEMPO) }
    })
  });
} catch (e) {}
if (Object.freeze) Object.freeze(schnittstelle);
window.GeckoDungeon = schnittstelle;

function startAnlauf() {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", anlauf, { once: true });
  else anlauf();
}
startAnlauf();
})();
