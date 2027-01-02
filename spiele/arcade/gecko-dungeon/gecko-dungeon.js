(function () {
"use strict";
/* ---- 00_kern.js ---- */
/* =====================================================================
   GECKO DUNGEON ESCAPE – Kern: Konstanten, Zufall, Zustand, Hilfen
   ===================================================================== */

const VERSION = "2.0.0";
const SPIEL_NAME = "Gecko Dungeon Escape";
const SPEICHER_TON = "geckodungeon-ton";
const SPEICHER_LAUT = "geckodungeon-auswahl";
const MAX_GEGNER = 28;
const TAKT_SEK = 1 / 60;
const GEGNER_TAKT_SEK = 1 / 30;
const SPIELER_TEMPO = 3.15;          // Kacheln je Sekunde
const SPIELER_RADIUS = 0.26;
const KONTAKT_RADIUS = 0.60;
const LICHT_WEITE = 11.5;            // Kacheln
const LICHT_WINKEL = 0.68;           // halber Kegelwinkel in Radiant (ca. 39°)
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
  var k = $("tonKnopf");
  if (k) {
    k.textContent = S.ton ? "♪ Ton" : "♪ Aus";
    k.setAttribute("aria-pressed", S.ton ? "true" : "false");
    k.setAttribute("aria-label", S.ton ? "Ton ausblenden" : "Ton einschalten");
  }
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
    raeume: [], tueren: [], dekos: [], gegner: [], sackgassen: [],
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

/* ---- 22_deko.js ---- */
/* =====================================================================
   Prozedurales, regelbasiertes Dekorationssystem
   ---------------------------------------------------------------------
   1. Katalog (DEKO_KATALOG): Jeder Gegenstand traegt Ort, Groesse,
      Seltenheit, Raumthemen, Blockierung, Ausrichtung, Kosten und
      moegliche Begleitobjekte. Neue Grafiken brauchen nur einen
      Katalogeintrag (dekoDefiniere) und eine Zeichenfunktion bzw. ein
      Bild - die Generierung bleibt unveraendert.
   2. Ensembles (DEKO_ENSEMBLEN): seltene, bewusst surreale Kombinationen
      fuer die Fiebertraum-Atmosphaere.
   3. Regeln: Raumstufe (leer / minimal / normal / reich), Raumthema,
      Budget, Abstand, Ueberlappungsschutz, Erreichbarkeitspruefung.
   ===================================================================== */

var DEKO_KATALOG = {};

function dekoDefiniere(art, daten) {
  var e = {
    art: art, ort: "boden", groesse: [0.8, 0.8], seltenheit: 1,
    themen: {}, blockiert: false, ausrichtung: ["h"], raster: 0,
    kosten: 1, begleiter: [], seite: null, reihe: null, mindestRaum: [0, 0],
    grafik: null // optional: Dateiname unter deko/ (z. B. "fass.webp"); sonst gilt die gezeichnete Darstellung
  };
  if (daten) for (var k in daten) if (Object.prototype.hasOwnProperty.call(daten, k)) e[k] = daten[k];
  DEKO_KATALOG[art] = e;
  return e;
}

/* ---------- Katalog: Boden-Dekorationen (nicht blockierend) ---------- */
dekoDefiniere("riss", {
  groesse: [0.7, 0.7], kosten: 0.7, seltenheit: 1,
  themen: { keller: 2.4, modrig: 2.2, gefaengnis: 0.8, gruft: 1.2, halle: 0.9, folter: 0.8, lager: 0.9, start: 1.2, treppe: 1.4, kinder: 0.5 }
});
dekoDefiniere("kiesel", {
  groesse: [0.6, 0.6], kosten: 0.7, seltenheit: 1,
  themen: { keller: 2.2, lager: 1.2, halle: 0.8, modrig: 1.0, gefaengnis: 0.8, start: 1.0, treppe: 1.0, kinder: 0.5 }
});
dekoDefiniere("knochen", {
  groesse: [0.7, 0.7], kosten: 0.8, seltenheit: 0.9,
  themen: { gruft: 1.8, folter: 1.2, gefaengnis: 1.0, keller: 0.8, kinder: 1.0, modrig: 0.6, wache: 0.4, treppe: 0.5 }
});
dekoDefiniere("stroh", {
  groesse: [0.8, 0.8], kosten: 0.8, seltenheit: 1,
  themen: { gefaengnis: 3, lager: 1.2, kinder: 1.0 }
});
dekoDefiniere("blut", {
  groesse: [0.8, 0.8], kosten: 0.8, seltenheit: 0.75,
  themen: { folter: 2.4, gruft: 0.7, kinder: 0.6 }
});
dekoDefiniere("pfuetze", {
  groesse: [0.8, 0.8], kosten: 0.8, seltenheit: 0.9,
  themen: { modrig: 2.6, keller: 1.4, kinder: 0.6 }
});
dekoDefiniere("stuhl", {
  groesse: [0.46, 0.56], kosten: 0.5, seltenheit: 1, themen: {}
}); // Stuehle kommen nur als Begleiter von Tischen oder Ensembles

/* ---------- Katalog: Moebel und Hindernisse (blockierend) ---------- */
dekoDefiniere("fass", {
  groesse: [0.78, 0.95], blockiert: true, kosten: 1.6, seltenheit: 1,
  themen: { lager: 3, keller: 2, wache: 1, kinder: 0.7, folter: 0.4, halle: 0.4 },
  begleiter: [
    { art: "eimer", chance: 0.3, anzahl: [1, 1], rel: "neben" },
    { art: "kiste", chance: 0.26, anzahl: [1, 1], rel: "neben" }
  ]
});
dekoDefiniere("kiste", {
  groesse: [0.86, 0.78], blockiert: true, kosten: 1.6, seltenheit: 1,
  themen: { lager: 3, keller: 1.6, wache: 0.8, halle: 0.4, kinder: 0.4 },
  begleiter: [{ art: "sack", chance: 0.3, anzahl: [1, 1], rel: "neben" }]
});
dekoDefiniere("sack", {
  groesse: [0.74, 0.68], blockiert: true, kosten: 1.3, seltenheit: 1,
  themen: { lager: 3, keller: 1.4, kinder: 0.4 }
});
dekoDefiniere("eimer", {
  groesse: [0.55, 0.62], blockiert: true, kosten: 1.0, seltenheit: 0.9,
  themen: { folter: 1.6, gefaengnis: 1.8, lager: 1.0, keller: 0.8, kinder: 0.3 }
});
dekoDefiniere("sarkophag", {
  groesse: [0.98, 1.28], blockiert: true, ausrichtung: ["h", "v"], kosten: 3.2, seltenheit: 0.85,
  themen: { gruft: 4.5, kult: 2, kinder: 0.5 },
  begleiter: [
    { art: "kerze", chance: 0.75, anzahl: [1, 2], rel: "wand" },
    { art: "knochen", chance: 0.35, anzahl: [1, 1], rel: "neben" }
  ]
});
dekoDefiniere("tisch", {
  groesse: [1.18, 0.86], blockiert: true, ausrichtung: ["h", "v"], kosten: 2.6, seltenheit: 0.95,
  themen: { wache: 3.2, folter: 1.4, kinder: 1.2, halle: 1.0, lager: 0.6 },
  begleiter: [
    { art: "stuhl", chance: 0.85, anzahl: [1, 2], rel: "neben" },
    { art: "kerze", chance: 0.4, anzahl: [1, 1], rel: "wand" }
  ]
});
dekoDefiniere("truhe", {
  groesse: [0.86, 0.72], blockiert: true, kosten: 2.0, seltenheit: 0.75,
  themen: { wache: 2, lager: 2, gruft: 1.2, kinder: 0.7, halle: 0.5 },
  begleiter: [{ art: "kiste", chance: 0.25, anzahl: [1, 1], rel: "neben" }]
});
dekoDefiniere("streckbank", {
  groesse: [1.18, 0.74], blockiert: true, ausrichtung: ["h", "v"], kosten: 3.0, seltenheit: 0.9,
  themen: { folter: 4.5, kinder: 0.5 },
  begleiter: [
    { art: "blut", chance: 0.7, anzahl: [1, 1], rel: "neben" },
    { art: "eimer", chance: 0.4, anzahl: [1, 1], rel: "neben" },
    { art: "kette", chance: 0.5, anzahl: [1, 1], rel: "wand" }
  ]
});
dekoDefiniere("kaefig", {
  groesse: [0.74, 0.98], blockiert: true, kosten: 2.0, seltenheit: 0.85,
  themen: { folter: 2.4, gefaengnis: 2.0, lager: 0.7, kinder: 0.8 },
  begleiter: [
    { art: "stroh", chance: 0.65, anzahl: [1, 2], rel: "neben" },
    { art: "knochen", chance: 0.35, anzahl: [1, 1], rel: "neben" }
  ]
});
dekoDefiniere("saeule", {
  groesse: [0.64, 1.25], blockiert: true, raster: 3, kosten: 2.4, seltenheit: 0.9,
  themen: { halle: 4.5, kult: 1.2 }
});
dekoDefiniere("puppe", {
  groesse: [0.5, 0.68], blockiert: true, kosten: 1.1, seltenheit: 0.45,
  themen: { kinder: 2.4, gruft: 0.4, keller: 0.3 }
});
dekoDefiniere("wiege", {
  groesse: [1.05, 0.85], blockiert: true, ausrichtung: ["h", "v"], kosten: 2.8, seltenheit: 0.3,
  themen: { kinder: 4.5, gruft: 0.7, folter: 0.5 },
  begleiter: [
    { art: "puppe", chance: 0.75, anzahl: [1, 1], rel: "neben" },
    { art: "kerze", chance: 0.5, anzahl: [1, 1], rel: "wand" }
  ]
});
dekoDefiniere("torte", {
  groesse: [0.55, 0.5], blockiert: true, kosten: 1.1, seltenheit: 0.2,
  themen: { kinder: 1.2, wache: 0.3 }
});

/* ---------- Katalog: Wanddekoration ---------- */
dekoDefiniere("gitter", {
  ort: "wand", seite: ["N"], groesse: [1.0, 1.0], reihe: [2, 3], kosten: 1.6, seltenheit: 1,
  themen: { gefaengnis: 4 },
  begleiter: [{ art: "kette", chance: 0.35, anzahl: [1, 1], rel: "wand" }]
});
dekoDefiniere("spinne", {
  ort: "wand", seite: ["N", "W", "O", "S"], groesse: [0.74, 0.74], kosten: 0.8, seltenheit: 1,
  themen: { keller: 1.8, gefaengnis: 1.4, gruft: 1.4, lager: 1.2, halle: 0.8, modrig: 1.6, kinder: 0.5, start: 1.0, treppe: 1.0, wache: 0.7, folter: 0.7 }
});
dekoDefiniere("kette", {
  ort: "wand", seite: ["N", "W", "O"], groesse: [0.36, 0.74], kosten: 0.8, seltenheit: 1,
  themen: { folter: 2.4, gefaengnis: 2.2, gruft: 1.0, wache: 1.0, keller: 0.8, start: 1.2, treppe: 0.6 }
});
dekoDefiniere("fackel", {
  ort: "wand", seite: ["N", "S", "W", "O"], groesse: [0.34, 0.62], kosten: 0.7, seltenheit: 1,
  themen: { start: 1.5, treppe: 1.6, halle: 1.6, wache: 1.2, folter: 1.2, gruft: 1.0, keller: 1.2, lager: 0.8, gefaengnis: 0.6, modrig: 0.8, kult: 1.0, kinder: 0.6 }
});
dekoDefiniere("waffenstaender", {
  ort: "wand", seite: ["N", "W", "O"], groesse: [0.72, 0.92], kosten: 1.6, seltenheit: 0.8,
  themen: { wache: 3.2, halle: 1.2, lager: 0.6, kult: 0.5 },
  begleiter: [{ art: "schild", chance: 0.55, anzahl: [1, 1], rel: "wand" }]
});
dekoDefiniere("schild", {
  ort: "wand", seite: ["N", "S", "W", "O"], groesse: [0.56, 0.72], kosten: 1.0, seltenheit: 0.8,
  themen: { wache: 1.4, halle: 1.3, kult: 0.9 }
});
dekoDefiniere("banner", {
  ort: "wand", seite: ["N", "S"], groesse: [0.56, 1.02], kosten: 1.2, seltenheit: 0.8,
  themen: { halle: 2.4, wache: 1.4, kult: 1.6, gruft: 0.6, treppe: 0.8 }
});
dekoDefiniere("bogen", {
  ort: "wand", seite: ["N"], groesse: [0.9, 1.1], kosten: 2.0, seltenheit: 1,
  themen: { start: 4 }
});
dekoDefiniere("kerze", {
  ort: "wand", seite: ["N", "S", "W", "O"], groesse: [0.28, 0.42], kosten: 0.7, seltenheit: 1,
  themen: { gruft: 2.4, kult: 2.0, keller: 0.8, kinder: 1.3, treppe: 0.6, start: 0.8, wache: 0.4 },
  begleiter: [{ art: "kerze", chance: 0.45, anzahl: [1, 2], rel: "wand" }]
});
dekoDefiniere("spiegel", {
  ort: "wand", seite: ["N", "W", "O"], groesse: [0.62, 0.98], kosten: 1.4, seltenheit: 0.4,
  themen: { gruft: 0.9, kult: 1.5, kinder: 1.2, wache: 0.5, halle: 0.7 }
});

/* ---------- Raumthemen und Raumstufen ---------- */
var DEKO_RAUMTHEMEN = {
  start: [["start", 1]],
  treppe: [["treppe", 1]],
  halle: [["halle", 4], ["kult", 1]],
  zelle: [["gefaengnis", 4]],
  lager: [["lager", 4], ["keller", 1]],
  gruft: [["gruft", 4], ["kult", 0.7]],
  wachraum: [["wache", 4], ["lager", 0.5]],
  folter: [["folter", 4], ["kinder", 0.3]],
  gewoelbe: [["keller", 3], ["modrig", 2], ["kult", 1], ["kinder", 0.7], ["wache", 0.6], ["lager", 0.6]]
};

/* Verteilung der Raumstufen: ein erheblicher Teil bleibt leer oder minimal */
var DEKO_STUFEN = {
  start: [["leer", 10], ["minimal", 50], ["normal", 40]],
  treppe: [["leer", 8], ["minimal", 34], ["normal", 44], ["reich", 14]],
  zelle: [["leer", 34], ["minimal", 36], ["normal", 25], ["reich", 5]],
  halle: [["leer", 18], ["minimal", 26], ["normal", 38], ["reich", 18]],
  gewoelbe: [["leer", 24], ["minimal", 32], ["normal", 32], ["reich", 12]],
  lager: [["leer", 22], ["minimal", 30], ["normal", 34], ["reich", 14]],
  gruft: [["leer", 22], ["minimal", 30], ["normal", 34], ["reich", 14]],
  wachraum: [["leer", 22], ["minimal", 30], ["normal", 34], ["reich", 14]],
  folter: [["leer", 22], ["minimal", 28], ["normal", 36], ["reich", 14]]
};

/* Seltene, bewusst surreale Kombinationen (Fiebertraum) */
var DEKO_ENSEMBLEN = [
  {
    id: "gastmahl", name: "Gastmahl", gewicht: 2, minRaum: [4, 4], kosten: 3.2,
    themen: { wache: 1.2, halle: 1, folter: 1.2, keller: 0.7, kinder: 0.5, lager: 0.5, kult: 1 },
    teile: [
      { art: "tisch", anker: true },
      { art: "stuhl", rel: "neben", anzahl: [1, 2], chance: 0.9 },
      { art: "torte", rel: "neben", anzahl: [1, 1], chance: 0.85 },
      { art: "kerze", rel: "wand", anzahl: [1, 2], chance: 0.8 },
      { art: "knochen", rel: "neben", anzahl: [1, 2], chance: 0.7 },
      { art: "blut", rel: "neben", anzahl: [1, 1], chance: 0.4 }
    ]
  },
  {
    id: "wiegenfest", name: "Wiegenfest", gewicht: 2, minRaum: [4, 4], kosten: 3.2,
    themen: { kinder: 2, gruft: 0.8, keller: 0.6, gefaengnis: 0.4, folter: 0.6 },
    teile: [
      { art: "wiege", anker: true },
      { art: "puppe", rel: "neben", anzahl: [1, 1], chance: 0.85 },
      { art: "kerze", rel: "wand", anzahl: [2, 2], chance: 0.85 },
      { art: "torte", rel: "neben", anzahl: [1, 1], chance: 0.7 },
      { art: "blut", rel: "neben", anzahl: [1, 1], chance: 0.45 }
    ]
  },
  {
    id: "brautgemach", name: "Brautgemach", gewicht: 2, minRaum: [4, 5], kosten: 4.2,
    themen: { gruft: 2, kult: 1.2, kinder: 0.6 },
    teile: [
      { art: "sarkophag", anker: true },
      { art: "kerze", rel: "wand", anzahl: [2, 3], chance: 0.9 },
      { art: "puppe", rel: "neben", anzahl: [1, 1], chance: 0.8 },
      { art: "spiegel", rel: "wand", anzahl: [1, 1], chance: 0.75 },
      { art: "blut", rel: "neben", anzahl: [1, 1], chance: 0.5 }
    ]
  },
  {
    id: "spiegelzimmer", name: "Spiegelzimmer", gewicht: 2, minRaum: [4, 4], kosten: 4.0,
    themen: { halle: 1.4, wache: 0.8, kult: 1.2, gruft: 0.6, kinder: 0.4, keller: 0.4 },
    teile: [
      { art: "spiegel", anker: true, wandAnker: true },
      { art: "spiegel", rel: "wand", anzahl: [1, 2], chance: 0.8 },
      { art: "stuhl", rel: "neben", anzahl: [2, 3], chance: 0.85 },
      { art: "kerze", rel: "wand", anzahl: [1, 2], chance: 0.7 },
      { art: "puppe", rel: "neben", anzahl: [1, 1], chance: 0.55 }
    ]
  }
];

/* ---------- Grundfunktionen ---------- */
function dekoEintrag(art) { return DEKO_KATALOG[art] || null; }
function dekoGroesse(art) { var e = DEKO_KATALOG[art]; return e ? e.groesse : [0.8, 0.8]; }

function dekoWaehleGewichtet(rng, liste) {
  var summe = 0, i;
  for (i = 0; i < liste.length; i++) if (liste[i].gewicht > 0) summe += liste[i].gewicht;
  if (summe <= 0) return null;
  var r = rng() * summe;
  for (i = 0; i < liste.length; i++) {
    if (liste[i].gewicht <= 0) continue;
    r -= liste[i].gewicht;
    if (r <= 0) return liste[i].wert;
  }
  return liste[liste.length - 1].wert;
}

function dekoMischen(rng, liste) {
  for (var i = liste.length - 1; i > 0; i--) {
    var j = Math.floor(rng() * (i + 1));
    var t = liste[i]; liste[i] = liste[j]; liste[j] = t;
  }
  return liste;
}

function dekoMapKopie(m) {
  var k = {};
  for (var s in m) if (Object.prototype.hasOwnProperty.call(m, s)) k[s] = m[s];
  return k;
}

/* Rechtecke in Kachelkoordinaten, dieselben Bezugspunkte wie im Zeichner */
function dekoMischRechteck(a, b, rand) {
  rand = rand || 0;
  return !(a.x1 + rand <= b.x0 || a.x0 - rand >= b.x1 || a.y1 + rand <= b.y0 || a.y0 - rand >= b.y1);
}
function dekoBodenRechteck(x, y, bw, bh, ausr) {
  var cx = x + 0.5, cy = y + 0.68 - bh / 2;
  if (ausr === "v") return { x0: cx - bh / 2, y0: cy - bw / 2, x1: cx + bh / 2, y1: cy + bw / 2 };
  return { x0: cx - bw / 2, y0: cy - bh / 2, x1: cx + bw / 2, y1: cy + bh / 2 };
}
function dekoWandRechteck(x, y, seite, bw, bh) {
  var cx = x + 0.5, cy = y + 0.5;
  if (seite === "N") return { x0: cx - bw / 2, y0: y + 1 - bh, x1: cx + bw / 2, y1: y + 1 };
  if (seite === "S") return { x0: cx - bw / 2, y0: y - bh * 0.28, x1: cx + bw / 2, y1: y + bh * 0.72 };
  if (seite === "W") return { x0: x + 1 - bw * 0.72, y0: cy - bh / 2, x1: x + 1 + bw * 0.28, y1: cy + bh / 2 };
  return { x0: x - bw * 0.28, y0: cy - bh / 2, x1: x + bw * 0.72, y1: cy + bh / 2 };
}

/* ---------- Raumvorbereitung ---------- */
function dekoThemaWaehlen(rng, r) {
  var quelle = DEKO_RAUMTHEMEN[r.typ] || DEKO_RAUMTHEMEN.gewoelbe;
  var liste = [];
  for (var i = 0; i < quelle.length; i++) liste.push({ wert: quelle[i][0], gewicht: quelle[i][1] });
  return dekoWaehleGewichtet(rng, liste) || "keller";
}
function dekoStufeWaehlen(rng, r) {
  var quelle = DEKO_STUFEN[r.typ] || DEKO_STUFEN.gewoelbe;
  var liste = [];
  for (var i = 0; i < quelle.length; i++) liste.push({ wert: quelle[i][0], gewicht: quelle[i][1] });
  return dekoWaehleGewichtet(rng, liste) || "normal";
}

function dekoWandKandidatenRaum(w, r) {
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

function dekoKontext(w, rng, r, ri) {
  return {
    w: w, rng: rng, r: r, ri: ri,
    furn: [], wand: [], blockListe: [],
    wandZellen: {}, wandVergeben: {}, wandFront: {}, decalZellen: {},
    punkte: 0, budget: 0, anzahlBlock: 0, anzahlWand: 0, anzahlDecal: 0,
    maxBlock: 99, maxWand: 99, maxDecal: 99,
    thema: "", stufe: "", ensembleId: null, _reihe: false,
    wandListe: dekoWandKandidatenRaum(w, r)
  };
}

/* ---------- Pruefungen fuer einen Platz ---------- */
function dekoZellFreiFuerBlock(ctx, x, y) {
  var w = ctx.w;
  if (!imFeld(w, x, y)) return false;
  var i = zellIndex(w, x, y);
  if (w.felder[i] !== 1 || w.blockiert[i]) return false;
  if (x === w.startZelle.x && y === w.startZelle.y) return false;
  if (x === w.treppeZelle.x && y === w.treppeZelle.y) return false;
  // Tuerzellen und ihre Nachbarschaft freihalten
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var nx = x + dx, ny = y + dy;
    if (!imFeld(w, nx, ny)) continue;
    if (w.felder[zellIndex(w, nx, ny)] === 2) return false;
  }
  // mindestens eine freie Zelle Abstand zu anderen Hindernissen
  for (var dy2 = -1; dy2 <= 1; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) {
    if (!dx2 && !dy2) continue;
    var mx = x + dx2, my = y + dy2;
    if (!imFeld(w, mx, my)) continue;
    if (w.blockiert[zellIndex(w, mx, my)]) return false;
  }
  return true;
}

function dekoWandFrei(ctx, k) {
  var w = ctx.w;
  var key = k.x + ":" + k.y;
  if (ctx.wandVergeben[key]) return false;
  if (!ctx._reihe && ctx.wandZellen[key]) return false;
  if (!imFeld(w, k.fx, k.fy)) return false;
  var fi = zellIndex(w, k.fx, k.fy);
  if (w.felder[fi] !== 1 || w.blockiert[fi]) return false;
  if ((k.fx === w.startZelle.x && k.fy === w.startZelle.y) || (k.fx === w.treppeZelle.x && k.fy === w.treppeZelle.y)) return false;
  if (ctx.wandFront[k.fx + ":" + k.fy]) return false;
  // nicht direkt an einer Tuer (Boden davor oder Wandstueck daneben)
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var nx = k.fx + dx, ny = k.fy + dy;
    if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) return false;
    var wx = k.x + dx, wy = k.y + dy;
    if (imFeld(w, wx, wy) && w.felder[zellIndex(w, wx, wy)] === 2) return false;
  }
  return true;
}

function dekoDecalFrei(ctx, x, y) {
  var w = ctx.w, r = ctx.r;
  if (x < r.x || x >= r.x + r.w || y < r.y || y >= r.y + r.h) return false;
  if (!imFeld(w, x, y)) return false;
  var i = zellIndex(w, x, y);
  if (w.felder[i] !== 1 || w.blockiert[i]) return false;
  if (x === w.startZelle.x && y === w.startZelle.y) return false;
  if (x === w.treppeZelle.x && y === w.treppeZelle.y) return false;
  if (ctx.decalZellen[x + ":" + y]) return false;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
    var nx = x + dx, ny = y + dy;
    if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) return false;
  }
  return true;
}

/* ---------- Merken und Zuruecknehmen (fuer Ensembles und Reihen) ---------- */
function dekoMerken(ctx) {
  return {
    dekoLen: ctx.w.dekos.length, furnLen: ctx.furn.length, wandLen: ctx.wand.length,
    blockLen: ctx.blockListe.length, punkte: ctx.punkte, anzahlBlock: ctx.anzahlBlock,
    anzahlWand: ctx.anzahlWand, anzahlDecal: ctx.anzahlDecal, maxWand: ctx.maxWand,
    wandZellen: dekoMapKopie(ctx.wandZellen), wandVergeben: dekoMapKopie(ctx.wandVergeben),
    wandFront: dekoMapKopie(ctx.wandFront), decalZellen: dekoMapKopie(ctx.decalZellen)
  };
}
function dekoZurueck(ctx, m) {
  while (ctx.w.dekos.length > m.dekoLen) ctx.w.dekos.pop();
  while (ctx.blockListe.length > m.blockLen) {
    var i = ctx.blockListe.pop();
    ctx.w.blockiert[i] = 0;
  }
  ctx.furn.length = m.furnLen; ctx.wand.length = m.wandLen;
  ctx.punkte = m.punkte; ctx.anzahlBlock = m.anzahlBlock; ctx.anzahlWand = m.anzahlWand;
  ctx.anzahlDecal = m.anzahlDecal; ctx.maxWand = m.maxWand;
  ctx.wandZellen = m.wandZellen; ctx.wandVergeben = m.wandVergeben;
  ctx.wandFront = m.wandFront; ctx.decalZellen = m.decalZellen;
  ctx.ensembleId = null;
}

/* ---------- Platzieren ---------- */
function dekoSetzeBlock(ctx, x, y, art, ausr, extra) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.blockiert || e.ort !== "boden") return false;
  if (ctx.anzahlBlock >= ctx.maxBlock) return false;
  if (!dekoZellFreiFuerBlock(ctx, x, y)) return false;
  if (ctx.wandFront[x + ":" + y]) return false;
  var ausrListe = e.ausrichtung || ["h"];
  if (ausrListe.indexOf(ausr) < 0) ausr = ausrListe[0];
  var g = dekoGroesse(art);
  var rect = dekoBodenRechteck(x, y, g[0], g[1], ausr);
  var r = ctx.r;
  if (rect.x0 < r.x - 0.02 || rect.x1 > r.x + r.w + 0.02) return false;
  if (rect.y0 < r.y - 0.24 || rect.y1 > r.y + r.h - 0.04) return false;
  for (var i = 0; i < ctx.furn.length; i++) if (dekoMischRechteck(rect, ctx.furn[i], 0.1)) return false;
  for (var j = 0; j < ctx.wand.length; j++) if (dekoMischRechteck(rect, ctx.wand[j].rect, 0.03)) return false;
  var w = ctx.w, zi = zellIndex(w, x, y);
  w.blockiert[zi] = 1;
  if (!alleErreichbar(w)) { w.blockiert[zi] = 0; return false; }
  var d = { art: art, x: x, y: y, wand: false, thema: ctx.thema, raum: ctx.ri };
  if (ausr === "v") d.ausr = "v";
  if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) d[k] = extra[k];
  w.dekos.push(d);
  ctx.furn.push(rect);
  ctx.blockListe.push(zi);
  ctx.anzahlBlock++;
  ctx.punkte += e.kosten || 1;
  return true;
}

function dekoSetzeDecal(ctx, x, y, art, extra) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "boden" || e.blockiert) return false;
  if (ctx.anzahlDecal >= ctx.maxDecal) return false;
  if (!dekoDecalFrei(ctx, x, y)) return false;
  var d = { art: art, x: x, y: y, wand: false, thema: ctx.thema, raum: ctx.ri };
  if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) d[k] = extra[k];
  ctx.w.dekos.push(d);
  ctx.decalZellen[x + ":" + y] = 1;
  ctx.anzahlDecal++;
  ctx.punkte += e.kosten || 1;
  return true;
}

function dekoSetzeWand(ctx, k, art, extra) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "wand" || !k) return false;
  if (ctx.anzahlWand >= ctx.maxWand) return false;
  if (e.seite && e.seite.indexOf(k.seite) < 0) return false;
  if (!dekoWandFrei(ctx, k)) return false;
  var g = dekoGroesse(art);
  var rect = dekoWandRechteck(k.x, k.y, k.seite, g[0], g[1]);
  for (var i = 0; i < ctx.furn.length; i++) if (dekoMischRechteck(rect, ctx.furn[i], 0.03)) return false;
  for (var j = 0; j < ctx.wand.length; j++) if (dekoMischRechteck(rect, ctx.wand[j].rect, 0.02)) return false;
  var d = { art: art, x: k.x, y: k.y, wand: true, seite: k.seite, fx: k.fx, fy: k.fy, thema: ctx.thema, raum: ctx.ri };
  if (extra) for (var kk in extra) if (Object.prototype.hasOwnProperty.call(extra, kk)) d[kk] = extra[kk];
  ctx.w.dekos.push(d);
  var key = k.x + ":" + k.y;
  ctx.wandVergeben[key] = 1;
  if (!ctx._reihe) {
    var nx = (k.seite === "N" || k.seite === "S") ? 1 : 0, ny = nx ? 0 : 1;
    ctx.wandZellen[(k.x + nx) + ":" + (k.y + ny)] = 1;
    ctx.wandZellen[(k.x - nx) + ":" + (k.y - ny)] = 1;
  }
  ctx.wandFront[k.fx + ":" + k.fy] = 1;
  ctx.wand.push({ rect: rect, k: k, art: art });
  ctx.anzahlWand++;
  ctx.punkte += e.kosten || 1;
  return true;
}

function dekoGewichtFuerThema(e, thema) {
  var g = e.themen && e.themen[thema] ? e.themen[thema] : 0;
  if (g <= 0) return 0;
  return g * (e.seltenheit || 1);
}

function dekoArtWaehlen(ctx, filter) {
  var liste = [];
  for (var art in DEKO_KATALOG) {
    if (!Object.prototype.hasOwnProperty.call(DEKO_KATALOG, art)) continue;
    var e = DEKO_KATALOG[art];
    var gew = dekoGewichtFuerThema(e, ctx.thema);
    if (gew <= 0) continue;
    if (filter && !filter(e)) continue;
    liste.push({ wert: art, gewicht: gew });
  }
  return dekoWaehleGewichtet(ctx.rng, liste);
}

/* ---------- Zufaellige Plaetze ---------- */
function dekoRaumZellenListe(w, r) {
  var liste = [];
  for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) {
    if (w.felder[zellIndex(w, x, y)] === 1) liste.push({ x: x, y: y });
  }
  return liste;
}

function dekoZufallsBlock(ctx, art, versuche, extra, nahe) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.blockiert) return false;
  var zellen = dekoRaumZellenListe(ctx.w, ctx.r);
  if (nahe) zellen = zellen.filter(function (z) { return Math.max(Math.abs(z.x - nahe.x), Math.abs(z.y - nahe.y)) <= nahe.max; });
  dekoMischen(ctx.rng, zellen);
  var ausrListe = e.ausrichtung || ["h"];
  var max = Math.min(versuche || 24, zellen.length);
  for (var n = 0; n < max; n++) {
    var z = zellen[n];
    var ausr = ausrListe[Math.floor(ctx.rng() * ausrListe.length)] || "h";
    if (dekoSetzeBlock(ctx, z.x, z.y, art, ausr, extra)) return true;
  }
  return false;
}

function dekoZufallsDecal(ctx, art, extra, nahe) {
  var e = DEKO_KATALOG[art];
  if (!e || e.blockiert || e.ort !== "boden") return false;
  var zellen = dekoRaumZellenListe(ctx.w, ctx.r);
  if (nahe) zellen = zellen.filter(function (z) { return Math.max(Math.abs(z.x - nahe.x), Math.abs(z.y - nahe.y)) <= nahe.max; });
  dekoMischen(ctx.rng, zellen);
  for (var n = 0; n < zellen.length; n++) {
    if (dekoSetzeDecal(ctx, zellen[n].x, zellen[n].y, art, extra)) return true;
  }
  return false;
}

function dekoZufallsWand(ctx, art, extra, nahe) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "wand") return false;
  var kands = [];
  for (var i = 0; i < ctx.wandListe.length; i++) {
    var k = ctx.wandListe[i];
    if (e.seite && e.seite.indexOf(k.seite) < 0) continue;
    if (!dekoWandFrei(ctx, k)) continue;
    if (nahe && Math.max(Math.abs(k.fx - nahe.x), Math.abs(k.fy - nahe.y)) > nahe.max) continue;
    kands.push(k);
  }
  if (!kands.length) return false;
  dekoMischen(ctx.rng, kands);
  for (var n = 0; n < Math.min(8, kands.length); n++) {
    if (dekoSetzeWand(ctx, kands[n], art, extra)) return true;
  }
  return false;
}

/* Ganze Reihe eines Wandstuecks (z. B. Gitter in einer Gefaengniszelle) */
function dekoWandReihe(ctx, art, extra) {
  var e = DEKO_KATALOG[art];
  if (!e || e.ort !== "wand" || !e.reihe) return false;
  var seiten = e.seite || ["N", "S", "W", "O"];
  for (var s = 0; s < seiten.length; s++) {
    var seite = seiten[s];
    var kands = ctx.wandListe.filter(function (k) { return k.seite === seite; });
    if (!kands.length) continue;
    kands.sort(function (a, b) { return (seite === "N" || seite === "S") ? a.x - b.x : a.y - b.y; });
    var bezahlbar = Math.floor((ctx.budget - ctx.punkte + 0.6) / (e.kosten || 1));
    var len = Math.min(e.reihe[1], kands.length, Math.max(1, bezahlbar));
    if (len < e.reihe[0]) len = Math.min(e.reihe[0], kands.length, Math.max(1, bezahlbar));
    var starts = [];
    for (var i = 0; i + len <= kands.length; i++) {
      var ok = true;
      for (var j = 0; j < len && ok; j++) {
        var k = kands[i + j];
        if (j > 0) {
          var pv = kands[i + j - 1];
          var d = (seite === "N" || seite === "S") ? (k.x - pv.x) : (k.y - pv.y);
          if (d !== 1) ok = false;
        }
        if (!dekoWandFrei(ctx, k)) ok = false;
      }
      if (ok) starts.push(i);
    }
    if (!starts.length) continue;
    // mittlere Reihe bevorzugen, zwischen den zwei mittigsten leicht waehlen
    starts.sort(function (a, b) { return Math.abs(a - (kands.length - len) / 2) - Math.abs(b - (kands.length - len) / 2); });
    var start = starts[Math.min(starts.length - 1, Math.floor(ctx.rng() * Math.min(2, starts.length)))];
    ctx._reihe = true;
    ctx.maxWand = Math.max(ctx.maxWand, ctx.anzahlWand + len);
    var gesetzt = 0;
    for (var q = 0; q < len; q++) {
      if (dekoSetzeWand(ctx, kands[start + q], art, extra)) gesetzt++;
    }
    ctx._reihe = false;
    if (gesetzt > 0) return true;
  }
  return false;
}

/* ---------- Begleiter ---------- */
function dekoBegleiterSetzen(ctx, art, bc, cx, cy, extraBasis) {
  var e = DEKO_KATALOG[art];
  if (!e) return 0;
  var anzahl = bc.anzahl ? (bc.anzahl[0] + Math.floor(ctx.rng() * (bc.anzahl[1] - bc.anzahl[0] + 1))) : 1;
  var gesetzt = 0;
  for (var n = 0; n < anzahl; n++) {
    var extra = {};
    if (extraBasis) for (var k in extraBasis) if (Object.prototype.hasOwnProperty.call(extraBasis, k)) extra[k] = extraBasis[k];
    var ok = false;
    if (e.ort === "wand") {
      ok = dekoZufallsWand(ctx, art, extra, { x: cx, y: cy, max: bc.rel === "wand" ? 5 : 3 });
    } else if (e.blockiert) {
      ok = dekoZufallsBlock(ctx, art, 12, extra, { x: cx, y: cy, max: bc.rel === "neben" ? 1 : 2 });
    } else {
      ok = dekoZufallsDecal(ctx, art, extra, { x: cx, y: cy, max: bc.rel === "neben" ? 1 : 2 });
    }
    if (ok) gesetzt++;
  }
  return gesetzt;
}

function dekoBegleiterAnwenden(ctx, art, x, y) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.begleiter) return;
  for (var i = 0; i < e.begleiter.length; i++) {
    var bc = e.begleiter[i];
    if (ctx.rng() > (bc.chance == null ? 1 : bc.chance)) continue;
    var extra = { herkunft: "begleiter" };
    if (ctx.ensembleId) extra.ensemble = ctx.ensembleId;
    dekoBegleiterSetzen(ctx, bc.art, bc, x, y, extra);
  }
}

/* ---------- Surreale Ensembles ---------- */
function dekoEnsembleWaehlen(ctx) {
  var r = ctx.r, liste = [];
  for (var i = 0; i < DEKO_ENSEMBLEN.length; i++) {
    var ens = DEKO_ENSEMBLEN[i];
    if (ens.minRaum && (r.w < ens.minRaum[0] || r.h < ens.minRaum[1])) continue;
    var g = ens.themen && ens.themen[ctx.thema] ? ens.themen[ctx.thema] : 0;
    if (g <= 0) continue;
    liste.push({ wert: ens, gewicht: g * ens.gewicht });
  }
  return dekoWaehleGewichtet(ctx.rng, liste);
}

function dekoEnsembleSetzen(ctx, ens) {
  var w = ctx.w, rng = ctx.rng;
  var merker = dekoMerken(ctx);
  ctx.ensembleId = ens.id;
  var ankerTeil = null;
  for (var a = 0; a < ens.teile.length; a++) if (ens.teile[a].anker) { ankerTeil = ens.teile[a]; break; }
  if (!ankerTeil) { dekoZurueck(ctx, merker); return false; }
  var eA = DEKO_KATALOG[ankerTeil.art];
  if (!eA) { dekoZurueck(ctx, merker); return false; }
  // Budget fuer den Anker sicherstellen (Ensemble hat Vorrang)
  ctx.budget = Math.max(ctx.budget, ctx.punkte + (ens.kosten || 3) + 1.5);
  ctx.maxBlock = Math.max(ctx.maxBlock, ctx.anzahlBlock + 2);
  ctx.maxWand = Math.max(ctx.maxWand, ctx.anzahlWand + 3);
  var okAnker = false;
  var extra = { herkunft: "ensemble", ensemble: ens.id };
  for (var t = 0; t < 6 && !okAnker; t++) {
    if (eA.ort === "wand") okAnker = dekoZufallsWand(ctx, ankerTeil.art, extra, null);
    else okAnker = dekoZufallsBlock(ctx, ankerTeil.art, 14, extra, null);
  }
  if (!okAnker) { dekoZurueck(ctx, merker); return false; }
  var anker = w.dekos[w.dekos.length - 1];
  var cx = anker.wand ? anker.fx : anker.x, cy = anker.wand ? anker.fy : anker.y;
  var teile = 0;
  for (var i = 0; i < ens.teile.length; i++) {
    var teil = ens.teile[i];
    if (teil.anker) continue;
    if (rng() > (teil.chance == null ? 1 : teil.chance)) continue;
    var extra2 = { herkunft: "ensemble", ensemble: ens.id };
    var bc = { anzahl: teil.anzahl || [1, 1], rel: teil.rel || "neben" };
    teile += dekoBegleiterSetzen(ctx, teil.art, bc, cx, cy, extra2);
  }
  if (teile < 1) { dekoZurueck(ctx, merker); return false; }
  // Ensembles zaehlen pauschal, damit das Budget nicht gesprengt wird
  ctx.punkte = Math.max(ctx.punkte, merker.punkte + (ens.kosten || 3));
  return true;
}

/* ---------- Saeulenraster in der Halle ---------- */
function dekoSaeulenRaster(ctx, art, maxAnz) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.raster) return 0;
  var r = ctx.r, rng = ctx.rng, r2 = ctx.r;
  var felder = [];
  var dx0 = 2 + Math.floor(rng() * 1.01);
  var dy0 = 2 + Math.floor(rng() * 1.01);
  for (var yy = r.y + dy0; yy < r.y + r.h - 1; yy += e.raster) {
    for (var xx = r.x + dx0; xx < r.x + r.w - 1; xx += e.raster) felder.push({ x: xx, y: yy });
  }
  dekoMischen(rng, felder);
  var gesetzt = 0;
  for (var i = 0; i < felder.length && gesetzt < maxAnz; i++) {
    if (rng() < 0.22) continue;
    if (dekoSetzeBlock(ctx, felder[i].x, felder[i].y, art, "h", { herkunft: "thema" })) gesetzt++;
  }
  return gesetzt;
}

/* ---------- Auffuellen nach Thema und Budget ---------- */
function dekoAuffuellen(ctx, stufe) {
  var w = ctx.w, r = ctx.r;
  var maxItems = stufe === "minimal" ? 2 : Math.max(3, Math.min(16, Math.floor((r.w * r.h) / 4)));
  var fehl = 0;
  while (ctx.punkte < ctx.budget - 0.35 && fehl < 10 && (ctx.anzahlBlock + ctx.anzahlWand + ctx.anzahlDecal) < maxItems) {
    var art = dekoArtWaehlen(ctx, function (e) {
      if ((e.kosten || 1) > ctx.budget - ctx.punkte + 0.01) return false;
      if (stufe === "minimal" && (e.kosten || 1) > 1.3) return false;
      if (e.ort === "wand") return ctx.anzahlWand < ctx.maxWand;
      if (e.blockiert) return ctx.anzahlBlock < ctx.maxBlock && !e.raster;
      return ctx.anzahlDecal < ctx.maxDecal;
    });
    if (!art) { fehl++; continue; }
    var e = DEKO_KATALOG[art];
    var extra = { herkunft: "thema" };
    var ok = false;
    if (e.ort === "wand") {
      if (stufe !== "minimal" && e.reihe) ok = dekoWandReihe(ctx, art, extra) || dekoZufallsWand(ctx, art, extra);
      else ok = dekoZufallsWand(ctx, art, extra);
    } else if (e.blockiert) {
      ok = dekoZufallsBlock(ctx, art, 14, extra, null);
    } else {
      ok = dekoZufallsDecal(ctx, art, extra, null);
    }
    if (ok) {
      fehl = 0;
      if (stufe !== "minimal" && (e.ort === "wand" || e.blockiert)) {
        var nd = w.dekos[w.dekos.length - 1];
        dekoBegleiterAnwenden(ctx, art, nd.wand ? nd.fx : nd.x, nd.wand ? nd.fy : nd.y);
      }
    } else fehl++;
  }
}

/* ---------- Hauptfunktion fuer einen Raum ---------- */
function weltDekoFuerRaum(w, rng, r) {
  var ri = w.raeume.indexOf(r);
  if (ri < 0) return;
  if (!r.thema) r.thema = dekoThemaWaehlen(rng, r);
  var stufe = dekoStufeWaehlen(rng, r);
  r.dekoStufe = stufe;
  if (r.fiebertraum == null) r.fiebertraum = "";
  if (stufe === "leer") return;
  var ctx = dekoKontext(w, rng, r, ri);
  ctx.thema = r.thema; ctx.stufe = stufe;
  var flaeche = r.w * r.h;
  if (stufe === "minimal") {
    ctx.budget = 1.9;
    ctx.maxBlock = r.typ === "start" ? 0 : 1;
    ctx.maxWand = 1;
    ctx.maxDecal = 2;
  } else {
    ctx.budget = stufe === "reich" ? 6.5 + Math.min(6, flaeche / 11) : 3.4 + Math.min(4, flaeche / 13);
    if (r.typ === "zelle") ctx.budget = Math.min(ctx.budget, 3.8);
    if (r.typ === "start") ctx.budget = Math.min(ctx.budget, 3.0);
    if (r.typ === "halle") ctx.budget += 1.2;
    ctx.maxBlock = Math.max(1, Math.floor(flaeche * 0.17));
    if (r.typ === "zelle") ctx.maxBlock = 1;
    if (r.typ === "start") ctx.maxBlock = 0;
    if (r.typ === "halle") ctx.maxBlock = Math.max(2, Math.floor(flaeche * 0.16));
    ctx.maxWand = Math.max(2, Math.min(5, Math.floor(flaeche / 10) + 1));
    ctx.maxDecal = Math.max(1, Math.min(4, Math.floor(flaeche / 11) + 1));
  }

  // 1. Halle: Saeulen in einem regelmaessigen Raster
  if (r.typ === "halle" && stufe !== "minimal") {
    var saeulen = Math.max(1, Math.floor((ctx.budget * 0.55) / 2.4));
    dekoSaeulenRaster(ctx, "saeule", Math.min(saeulen, ctx.maxBlock));
  }

  // 2. Seltener Fiebertraum: surreales Ensemble ersetzt die normale Einrichtung
  var ensGesetzt = false;
  if (stufe !== "minimal" && r.typ !== "start" && r.typ !== "treppe" && rng() < (stufe === "reich" ? 0.12 : 0.07)) {
    var ens = dekoEnsembleWaehlen(ctx);
    if (ens && dekoEnsembleSetzen(ctx, ens)) {
      r.fiebertraum = ens.name;
      ctx.budget = Math.min(ctx.budget, ctx.punkte + 0.9);
      ensGesetzt = true;
    }
  }

  // 3. Themenanker: blockierende Moebel passend zum Raumthema
  if (stufe !== "minimal" && !ensGesetzt) {
    var ankerZahl = stufe === "reich" ? (rng() < 0.7 ? 2 : 1) : (rng() < 0.4 ? 2 : 1);
    for (var a = 0; a < ankerZahl; a++) {
      var okA = false;
      for (var v = 0; v < 4 && !okA; v++) {
        var art = dekoArtWaehlen(ctx, function (e) {
          if (e.ort !== "boden" || !e.blockiert) return false;
          if (e.raster) return false;
          if ((e.kosten || 1) > ctx.budget - ctx.punkte) return false;
          if (Math.max(e.groesse[0], e.groesse[1]) > 1.3 && flaeche < 20) return false;
          return true;
        });
        if (!art) break;
        okA = dekoZufallsBlock(ctx, art, 16, { herkunft: "thema" }, null);
        if (okA) {
          var nd = w.dekos[w.dekos.length - 1];
          dekoBegleiterAnwenden(ctx, art, nd.x, nd.y);
        }
      }
    }
    // Gefaengniszelle: Gitterreihe an der Rueckwand; Start: Bogen, wenn moeglich
    if (r.typ === "zelle" && rng() < 0.7) {
      ctx.budget = Math.max(ctx.budget, ctx.punkte + 2.6);
      ctx.maxWand = Math.max(ctx.maxWand, 3);
      dekoWandReihe(ctx, "gitter", { herkunft: "thema" });
    } else if (r.typ === "start" && rng() < 0.55) {
      dekoZufallsWand(ctx, "bogen", { herkunft: "thema" }, null);
    }
  }

  // 4. Mit thematischen Stuecken und Begleitern auffuellen
  dekoAuffuellen(ctx, stufe);
}

/* ---------- Gaenge: sparsame, themenfreie Wegzeichen ---------- */
function weltGangDeko(w, rng) {
  var b = w.breite, h = w.hoehe;
  var wandBesetzt = {};
  function sperreWand(x, y) {
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) wandBesetzt[(x + dx) + ":" + (y + dy)] = 1;
  }
  for (var i = 0; i < w.dekos.length; i++) if (w.dekos[i].wand) sperreWand(w.dekos[i].x, w.dekos[i].y);
  function istGang(x, y) {
    if (!imFeld(w, x, y)) return false;
    var idx = zellIndex(w, x, y);
    if (w.felder[idx] !== 1 || w.blockiert[idx]) return false;
    return raumIndexAt(w, x, y) < 0;
  }
  function beiTuer(x, y, rad) {
    for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) {
      var nx = x + dx, ny = y + dy;
      if (imFeld(w, nx, ny) && w.felder[zellIndex(w, nx, ny)] === 2) return true;
    }
    return false;
  }
  var gang = [];
  for (var y = 1; y < h - 1; y++) for (var x = 1; x < b - 1; x++) if (istGang(x, y)) gang.push({ x: x, y: y });
  if (!gang.length) return;
  var seiten = [["N", 0, -1], ["W", -1, 0], ["O", 1, 0], ["S", 0, 1]];
  var wandKand = [];
  for (var g = 0; g < gang.length; g++) {
    var z = gang[g];
    if (z.x === w.startZelle.x && z.y === w.startZelle.y) continue;
    if (beiTuer(z.x, z.y, 1)) continue;
    for (var s = 0; s < 4; s++) {
      var wx = z.x + seiten[s][1], wy = z.y + seiten[s][2];
      if (!imFeld(w, wx, wy) || w.felder[zellIndex(w, wx, wy)] !== 0) continue;
      if (wandBesetzt[wx + ":" + wy]) continue;
      wandKand.push({ x: wx, y: wy, fx: z.x, fy: z.y, seite: seiten[s][0] });
    }
  }
  var frontFrei = {};
  var anzahl = Math.min(6, 2 + Math.floor(rng() * 3));
  var versuche = 0, gesetzt = 0;
  while (gesetzt < anzahl && versuche < 80 && wandKand.length) {
    versuche++;
    var k = wandKand[Math.floor(rng() * wandKand.length)];
    if (frontFrei[k.fx + ":" + k.fy]) continue;
    if (wandBesetzt[k.x + ":" + k.y]) continue;
    var r2 = rng();
    var art = r2 < 0.55 ? "fackel" : (r2 < 0.8 ? "kette" : (r2 < 0.94 ? "spinne" : "spiegel"));
    var e = DEKO_KATALOG[art];
    if (e.seite && e.seite.indexOf(k.seite) < 0) continue;
    w.dekos.push({ art: art, x: k.x, y: k.y, wand: true, seite: k.seite, fx: k.fx, fy: k.fy, herkunft: "gang", raum: -1 });
    frontFrei[k.fx + ":" + k.fy] = 1;
    sperreWand(k.x, k.y);
    gesetzt++;
  }
  // staubige Spuren auf dem Gangboden
  var belegt = {};
  for (var d = 0; d < w.dekos.length; d++) if (!w.dekos[d].wand) belegt[w.dekos[d].x + ":" + w.dekos[d].y] = 1;
  var boden = Math.min(8, 3 + Math.floor(rng() * 4));
  var bVersuche = 0, bGesetzt = 0;
  while (bGesetzt < boden && bVersuche < 80) {
    bVersuche++;
    var bz = gang[Math.floor(rng() * gang.length)];
    if (belegt[bz.x + ":" + bz.y]) continue;
    if ((bz.x === w.startZelle.x && bz.y === w.startZelle.y) || (bz.x === w.treppeZelle.x && bz.y === w.treppeZelle.y)) continue;
    if (beiTuer(bz.x, bz.y, 1)) continue;
    var r3 = rng();
    var art2 = r3 < 0.36 ? "riss" : (r3 < 0.6 ? "kiesel" : (r3 < 0.74 ? "pfuetze" : (r3 < 0.86 ? "knochen" : "stroh")));
    w.dekos.push({ art: art2, x: bz.x, y: bz.y, wand: false, herkunft: "gang", raum: -1 });
    belegt[bz.x + ":" + bz.y] = 1; bGesetzt++;
  }
  // Sackgassen bekommen ein kleines Zeichen
  for (var q = 0; q < w.sackgassen.length; q++) {
    var sg = w.sackgassen[q];
    if (!istGang(sg.x, sg.y)) continue;
    if (belegt[sg.x + ":" + sg.y]) continue;
    var sa = rng() < 0.5 ? "knochen" : "kiesel";
    w.dekos.push({ art: sa, x: sg.x, y: sg.y, wand: false, herkunft: "gang", raum: -1 });
    belegt[sg.x + ":" + sg.y] = 1;
  }
}

/* ---------- Pruefung der Einrichtung (fuer weltPruefen und Tests) ---------- */
function dekoPruefen(w, fehler) {
  var dekoArten = {};
  var wandFront = {}, decalZellen = {}, blockZellen = {}, wandPos = {};
  var raumAnzahl = w.raeume.length;
  var rechtecke = [];
  var ensembleIds = {};
  for (var ei = 0; ei < DEKO_ENSEMBLEN.length; ei++) ensembleIds[DEKO_ENSEMBLEN[ei].id] = 1;
  var proRaum = [], blockProRaum = [];
  for (var ri = 0; ri < raumAnzahl; ri++) { proRaum.push(0); blockProRaum.push(0); }

  for (var i = 0; i < w.dekos.length; i++) {
    var d = w.dekos[i];
    var e = DEKO_KATALOG[d.art];
    if (!e) { fehler.push("unbekannte Deko-Art: " + d.art); continue; }
    dekoArten[d.art] = true;
    if (d.raum == null || d.raum < -1 || d.raum >= raumAnzahl) { fehler.push("Deko ohne gueltigen Raum"); continue; }
    if (d.raum >= 0) proRaum[d.raum]++;
    if (d.herkunft === "ensemble") {
      if (!ensembleIds[d.ensemble]) fehler.push("unbekanntes Ensemble: " + d.ensemble);
      else if (d.raum < 0) fehler.push("Ensemble im Gang");
    }
    if (d.herkunft === "thema" && d.raum >= 0) {
      var th = w.raeume[d.raum].thema;
      if (!e.themen || !(e.themen[th] > 0)) fehler.push("Deko passt nicht zum Raumthema: " + d.art + " / " + th);
    }
    if (d.wand) {
      if (e.ort !== "wand") { fehler.push("Wanddeko falscher Ort: " + d.art); continue; }
      if (!imFeld(w, d.x, d.y) || w.felder[zellIndex(w, d.x, d.y)] !== 0) { fehler.push("Wanddeko nicht in Wand: " + d.art); continue; }
      if (!imFeld(w, d.fx, d.fy) || w.felder[zellIndex(w, d.fx, d.fy)] === 0) { fehler.push("Wanddeko ohne Boden davor: " + d.art); continue; }
      if (e.seite && e.seite.indexOf(d.seite) < 0) fehler.push("Wanddeko falsche Seite: " + d.art);
      var frontKey = d.fx + ":" + d.fy;
      if (wandFront[frontKey]) fehler.push("zwei Wanddekos vor derselben Zelle");
      wandFront[frontKey] = d;
      var wpKey = d.x + ":" + d.y;
      if (wandPos[wpKey]) fehler.push("zwei Wanddekos in derselben Wandzelle");
      wandPos[wpKey] = d;
      if (w.blockiert[zellIndex(w, d.fx, d.fy)]) fehler.push("Wanddeko hinter Hindernis: " + d.art);
      if (d.raum >= 0) {
        var rr = w.raeume[d.raum];
        if (!istImRaum(rr, d.fx, d.fy)) fehler.push("Wanddeko zeigt nicht in ihren Raum: " + d.art);
      } else if (raumIndexAt(w, d.fx, d.fy) >= 0) {
        fehler.push("Gang-Wanddeko zeigt in einen Raum: " + d.art);
      }
      var wr = dekoWandRechteck(d.x, d.y, d.seite, e.groesse[0], e.groesse[1]);
      rechtecke.push({ rect: wr, art: d.art });
    } else {
      if (!imFeld(w, d.x, d.y)) { fehler.push("Deko ausserhalb der Karte"); continue; }
      var di = zellIndex(w, d.x, d.y);
      var feld = w.felder[di];
      if (feld === 0) { fehler.push("Bodendeko in Wand: " + d.art); continue; }
      if (feld === 2) { fehler.push("Bodendeko auf Tuer: " + d.art); continue; }
      if ((d.x === w.startZelle.x && d.y === w.startZelle.y) || (d.x === w.treppeZelle.x && d.y === w.treppeZelle.y)) fehler.push("Deko auf Start oder Treppe: " + d.art);
      var dkey = d.x + ":" + d.y;
      if (e.blockiert) {
        if (e.ort !== "boden") fehler.push("Bodendeko falscher Ort: " + d.art);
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
        var br = dekoBodenRechteck(d.x, d.y, e.groesse[0], e.groesse[1], d.ausr === "v" ? "v" : "h");
        rechtecke.push({ rect: br, art: d.art });
      } else {
        if (w.blockiert[di]) fehler.push("Bodendeko auf Hindernis: " + d.art);
        if (decalZellen[dkey]) fehler.push("zwei Bodendekos in einer Zelle");
        decalZellen[dkey] = 1;
        for (var dy2 = -1; dy2 <= 1; dy2++) for (var dx2 = -1; dx2 <= 1; dx2++) {
          var nx2 = d.x + dx2, ny2 = d.y + dy2;
          if (imFeld(w, nx2, ny2) && w.felder[zellIndex(w, nx2, ny2)] === 2) fehler.push("Bodendeko an einer Tuer: " + d.art);
        }
        if (d.raum >= 0) {
          if (!istImRaum(w.raeume[d.raum], d.x, d.y)) fehler.push("Bodendeko ausserhalb ihres Raums: " + d.art);
        } else if (raumIndexAt(w, d.x, d.y) >= 0) fehler.push("Gang-Deko in einem Raum: " + d.art);
      }
    }
  }

  // Wandabstand: nur eine Reihe gleicher Art (Gitter) darf dicht nebeneinander liegen
  for (var wk in wandPos) {
    if (!Object.prototype.hasOwnProperty.call(wandPos, wk)) continue;
    var wd = wandPos[wk];
    var teile = wk.split(":");
    var nx = Number(teile[0]) + ((wd.seite === "N" || wd.seite === "S") ? 1 : 0);
    var ny = Number(teile[1]) + ((wd.seite === "N" || wd.seite === "S") ? 0 : 1);
    var nachbar = wandPos[nx + ":" + ny];
    if (!nachbar) continue;
    var e2 = DEKO_KATALOG[nachbar.art];
    if (nachbar.art !== wd.art || !e2 || !e2.reihe || nachbar.seite !== wd.seite) fehler.push("Wanddeko zu dicht: " + wd.art);
  }

  // Grafiken duerfen sich nicht ueberlappen
  for (var a = 0; a < rechtecke.length; a++) {
    for (var b2 = a + 1; b2 < rechtecke.length; b2++) {
      if (dekoMischRechteck(rechtecke[a].rect, rechtecke[b2].rect, 0.015)) {
        fehler.push("Grafiken ueberlappen: " + rechtecke[a].art + " / " + rechtecke[b2].art);
      }
    }
  }

  // Raumstufen: leer bleibt leer, minimal bleibt sparsam, nie ueberfuellt
  for (var q = 0; q < raumAnzahl; q++) {
    var r2 = w.raeume[q];
    var stufe = r2.dekoStufe;
    if (["leer", "minimal", "normal", "reich"].indexOf(stufe) < 0) { fehler.push("Raumstufe fehlt"); continue; }
    var flaeche = r2.w * r2.h;
    if (stufe === "leer") {
      if (proRaum[q] !== 0) fehler.push("leerer Raum hat Deko");
      if (r2.fiebertraum) fehler.push("leerer Raum hat ein Ensemble");
      continue;
    }
    if (stufe === "minimal" && proRaum[q] > 2) fehler.push("minimaler Raum zu voll");
    if (stufe !== "minimal") {
      var blockCap = r2.typ === "start" ? 0 : (r2.typ === "zelle" ? 1 : Math.max(1, Math.floor(flaeche * 0.2)));
      if (blockProRaum[q] > blockCap) fehler.push("zu viele Hindernisse im Raum");
      if (proRaum[q] > Math.max(3, Math.floor(flaeche / 2))) fehler.push("Raum ueberfuellt");
    }
    if (r2.fiebertraum) {
      var hatEns = false;
      for (var d3 = 0; d3 < w.dekos.length; d3++) {
        if (w.dekos[d3].raum === q && w.dekos[d3].herkunft === "ensemble") { hatEns = true; break; }
      }
      if (!hatEns) fehler.push("Fiebertraum ohne Ensemble");
    }
  }
  return dekoArten;
}

/* ---- 30_sicht.js ---- */
/* =====================================================================
   Darstellung: Steinplatten, gemauerte Wände, Einrichtung, Figuren,
   Gegner und die geometrische Lichtmaske (Sichtpolygone mit DDA-
   Strahlen gegen Wände und geschlossene Türen).
   ===================================================================== */

var PALETTEN = {
  klassisch: {
    lamp: [255, 222, 166],
    boden: ["#54524c", "#484641", "#5d5a53"],
    bodenFuge: "#23221f",
    wand: ["#625d54", "#4f4b44", "#6d675c"],
    wandFuge: "#1d1b18",
    holz: ["#5a3d25", "#3c2817", "#7a5632"],
    eisen: "#2b2d30",
    stoff: "#5a2620",
    akzent: "#d8b46a",
    dunkel: "#020303"
  },
  maedchen: {
    lamp: [255, 205, 222],
    boden: ["#544650", "#473b44", "#5f4f5b"],
    bodenFuge: "#221a20",
    wand: ["#5f505b", "#4c3f49", "#6c5a67"],
    wandFuge: "#1c151a",
    holz: ["#55384a", "#38232f", "#735068"],
    eisen: "#312a33",
    stoff: "#6b2646",
    akzent: "#e2a3bc",
    dunkel: "#050305"
  },
  buben: {
    lamp: [218, 232, 255],
    boden: ["#434e5a", "#37414c", "#4c5866"],
    bodenFuge: "#141a20",
    wand: ["#4d5865", "#3c4652", "#5a6675"],
    wandFuge: "#11161c",
    holz: ["#4b3a2c", "#30241a", "#6a523b"],
    eisen: "#242b33",
    stoff: "#5c1c1d",
    akzent: "#e0483f",
    dunkel: "#020407"
  }
};

var TEXTE = {};
var SPRITES = {};
var DEKO_BILDER = {};
var SZENE = null, LICHT = null, SZENE_CTX = null, LICHT_CTX = null;
var HAUPT = null, HAUPT_CTX = null;
var WELT_ZU_BILD = { x: 0, y: 0, t: 1 };

/* ---------- Bilddateien unter grafik/ (fehlt eine, bleibt die Zeichnung) ---------- */
var GRAFIK_PFAD = "grafik/";
var GRAFIK_DATEIEN = {
  boden: ["boden-steine.webp", "boden-pflaster.webp", "boden-erde.webp"],
  wand: ["wand-front.webp", "wand-krone.webp"],
  kante: "wand-kante.webp",
  treppe: "treppe.webp",
  tuerBlatt: "tuer-blatt.webp",
  tuerRahmen: "tuer-rahmen.webp",
  tuerGitter: "tuer-gitter.webp",
  junge: "spieler-junge.webp",
  maedchen: "spieler-maedchen.webp",
  tot: "spieler-tot.webp",
  geist: "gegner-geist.webp",
  skelett: "gegner-skelett.webp",
  zombie: "gegner-zombie.webp",
  spinne: "gegner-spinne.webp"
};
var GRAFIK_TINT = {
  klassisch: "rgb(255,244,228)",
  maedchen: "rgb(238,198,222)",
  buben: "rgb(190,206,236)"
};
var GRAFIK = { bilder: {}, geladen: 0, gestartet: false, zwischen: {} };

function grafikLaden() {
  if (GRAFIK.gestartet || typeof Image === "undefined") return;
  GRAFIK.gestartet = true;
  var liste = [];
  for (var k in GRAFIK_DATEIEN) {
    var v = GRAFIK_DATEIEN[k];
    if (typeof v === "string") liste.push(v);
    else for (var i = 0; i < v.length; i++) liste.push(v[i]);
  }
  for (var n = 0; n < liste.length; n++) {
    (function (datei) {
      var img = new Image();
      img.onload = function () {
        if (!img.naturalWidth || !img.naturalHeight) return;
        GRAFIK.bilder[datei] = img;
        GRAFIK.geladen++;
        GRAFIK.zwischen = {};
        TEXTE = {};
        if (S.phase === "start") startVorschauZeichnen();
      };
      img.onerror = function () { /* Rückfall: gezeichnete Darstellung bleibt */ };
      img.src = GRAFIK_PFAD + datei;
    })(liste[n]);
  }
}
function grafikBild(name, index) {
  var datei = GRAFIK_DATEIEN[name];
  if (typeof datei !== "string") datei = (datei && datei[index | 0]) || null;
  return (datei && GRAFIK.bilder[datei]) || null;
}
function grafikGetoent(name, stil, index) {
  var img = grafikBild(name, index);
  if (!img) return null;
  var key = stil + ":" + name + ":" + (index | 0);
  if (GRAFIK.zwischen[key]) return GRAFIK.zwischen[key];
  var c = document.createElement("canvas");
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  var x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  var tint = GRAFIK_TINT[stil];
  if (tint) {
    x.globalCompositeOperation = "multiply";
    x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "destination-in";
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = "source-over";
  }
  GRAFIK.zwischen[key] = c;
  return c;
}
function richtungsZeile(aim) {
  var dx = Math.cos(aim || 0), dy = Math.sin(aim || 0);
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 1 : 2;
  return dy < 0 ? 3 : 0;
}

function mulberryText(seed) { return mulberry32((seed >>> 0) || 1); }


var SCHATTEN_BILDER = null;
function schattenSicherstellen() {
  if (SCHATTEN_BILDER) return SCHATTEN_BILDER;
  function streifen(w, h, vert, stops) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d");
    var g = vert ? x.createLinearGradient(0, 0, 0, h) : x.createLinearGradient(0, 0, w, 0);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    return c;
  }
  SCHATTEN_BILDER = {
    sued: streifen(4, 32, true, [[0, "rgba(0,0,0,0.74)"], [0.42, "rgba(0,0,0,0.36)"], [1, "rgba(0,0,0,0)"]]),
    krone: streifen(4, 32, true, [[0, "rgba(0,0,0,0.32)"], [0.55, "rgba(0,0,0,0.14)"], [1, "rgba(0,0,0,0.03)"]]),
    flaeche: streifen(4, 48, true, [[0, "rgba(0,0,0,0.0)"], [0.45, "rgba(0,0,0,0.15)"], [1, "rgba(0,0,0,0.56)"]]),
    ost: streifen(32, 4, false, [[0, "rgba(0,0,0,0.56)"], [1, "rgba(0,0,0,0)"]]),
    west: streifen(32, 4, false, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.56)"]])
  };
  return SCHATTEN_BILDER;
}

/* Rückfall nur, falls eine neue Texturdatei fehlt: nahtlose 512er-Kachel zeichnen. */
function baueBodenKachelFallback(pal, art) {
  var c = document.createElement("canvas"); c.width = 512; c.height = 512;
  var x = c.getContext("2d");
  var rng = mulberryText(4000 + art * 97);
  x.fillStyle = art === 2 ? "#2e261d" : pal.bodenFuge; x.fillRect(0, 0, 512, 512);
  if (art === 2) {
    for (var i = 0; i < 520; i++) {
      x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.10)" : "rgba(255,240,215,0.05)";
      var r2 = 2 + rng() * 14;
      x.beginPath(); x.arc(rng() * 512, rng() * 512, r2, 0, Math.PI * 2); x.fill();
    }
  } else {
    var spalten = art === 1 ? 10 : 6, kachel = 512 / spalten, fuge = art === 1 ? 7 : 6;
    var farben = [pal.boden[0], pal.boden[1], pal.boden[2]];
    for (var ry = 0; ry < spalten; ry++) {
      for (var rx = 0; rx < spalten; rx++) {
        var ox = (ry % 2 ? kachel * 0.5 : 0);
        var bx = rx * kachel + ox, by = ry * kachel;
        var ton = 0.82 + rng() * 0.32;
        var farbe = farben[Math.floor(rng() * farben.length)];
        for (var wy = -1; wy <= 0; wy++) for (var wx = -1; wx <= 0; wx++) {
          if (wx) continue;
          if (!wy || by + kachel <= 512) {
            x.globalAlpha = Math.min(1, ton * 0.9);
            x.fillStyle = farbe;
            x.fillRect(bx + fuge / 2, by + wy * 0 + (wy ? -512 : 0) + fuge / 2, kachel - fuge, kachel - fuge);
            x.globalAlpha = 1;
            x.fillStyle = "rgba(255,255,255,0.08)";
            x.fillRect(bx + fuge / 2, by + (wy ? -512 : 0) + fuge / 2, kachel - fuge, 2);
            x.fillStyle = "rgba(0,0,0,0.22)";
            x.fillRect(bx + fuge / 2, by + (wy ? -512 : 0) + kachel - fuge / 2 - 3, kachel - fuge, 3);
          }
        }
        if (bx + kachel > 512) {
          x.globalAlpha = Math.min(1, ton * 0.9);
          x.fillStyle = farbe;
          x.fillRect(bx - 512 + fuge / 2, by + fuge / 2, kachel - fuge, kachel - fuge);
          x.globalAlpha = 1;
        }
      }
    }
  }
  for (var k = 0; k < 1400; k++) {
    x.fillStyle = rng() < 0.5 ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.045)";
    x.fillRect(rng() * 512, rng() * 512, 1 + rng() * 2.2, 1 + rng() * 2.2);
  }
  return c;
}
function baueWandFrontFallback(pal) {
  var c = document.createElement("canvas"); c.width = 512; c.height = 512;
  var x = c.getContext("2d"); var rng = mulberryText(5201);
  x.fillStyle = pal.wandFuge; x.fillRect(0, 0, 512, 512);
  var rh = 64;
  for (var r = 0; r < 8; r++) {
    var y0 = r * rh, px = -(r % 2 ? 60 : 0);
    while (px < 512) {
      var bw = 110 + Math.floor(rng() * 60);
      x.fillStyle = pal.wand[Math.floor(rng() * pal.wand.length)];
      x.fillRect(px + 3, y0 + 3, bw - 6, rh - 6);
      x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(px + 3, y0 + 3, bw - 6, 2.4);
      x.fillStyle = "rgba(0,0,0,0.34)"; x.fillRect(px + 3, y0 + rh - 6, bw - 6, 3);
      px += bw;
    }
  }
  for (var k = 0; k < 900; k++) {
    x.fillStyle = rng() < 0.55 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.05)";
    var sr = 1 + rng() * 4;
    x.beginPath(); x.arc(rng() * 512, rng() * 512, sr, 0, Math.PI * 2); x.fill();
  }
  return c;
}
function baueWandKroneFallback(pal) {
  var c = document.createElement("canvas"); c.width = 256; c.height = 256;
  var x = c.getContext("2d"); var rng = mulberryText(5301);
  x.fillStyle = pal.wandFuge; x.fillRect(0, 0, 256, 256);
  for (var r = 0; r < 4; r++) for (var sc = 0; sc < 4; sc++) {
    x.fillStyle = pal.boden[Math.floor(rng() * pal.boden.length)];
    x.fillRect(sc * 64 + 3, r * 64 + 3, 58, 58);
    x.fillStyle = "rgba(255,255,255,0.07)"; x.fillRect(sc * 64 + 3, r * 64 + 3, 58, 2);
    x.fillStyle = "rgba(0,0,0,0.26)"; x.fillRect(sc * 64 + 3, r * 64 + 59, 58, 2.5);
  }
  for (var k = 0; k < 500; k++) {
    x.fillStyle = rng() < 0.55 ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.04)";
    x.fillRect(rng() * 256, rng() * 256, 1 + rng() * 3, 1 + rng() * 3);
  }
  return c;
}

function baueTreppenTextur(pal) {
  var c = document.createElement("canvas"); c.width = 96; c.height = 96;
  var x = c.getContext("2d");
  x.fillStyle = pal.bodenFuge; x.fillRect(0, 0, 96, 96);
  // Steinstufen, die nach oben (hinten) schmaler und heller werden
  for (var i2 = 0; i2 < 7; i2++) {
    var t = i2 / 6;
    var y0 = 8 + t * 76;
    var hh = 9 + t * 4;
    var rand = 18 * (1 - t) + 5;
    x.fillStyle = i2 % 2 ? "#6f6c66" : "#5e5b55";
    x.fillRect(rand, y0, 96 - rand * 2, hh - 1.5);
    x.fillStyle = "rgba(255,255,255,0.16)";
    x.fillRect(rand, y0, 96 - rand * 2, 1.6);
    x.fillStyle = "rgba(0,0,0,0.35)";
    x.fillRect(rand, y0 + hh - 2.8, 96 - rand * 2, 2.6);
  }
  // dunkler Schacht oben
  var gr = x.createLinearGradient(0, 0, 0, 30);
  gr.addColorStop(0, "rgba(0,0,0,0.92)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 96, 36);
  return c;
}

function texturenSicherstellen() {
  var stil = S.stil;
  if (TEXTE[stil]) return;
  var pal = PALETTEN[stil] || PALETTEN.klassisch;
  var t = { boden: [], wandFront: null, wandKrone: null, treppe: null, kante: null, pal: pal };
  for (var b = 0; b < 3; b++) t.boden.push(grafikGetoent("boden", stil, b) || baueBodenKachelFallback(pal, b));
  t.wandFront = grafikGetoent("wand", stil, 0) || baueWandFrontFallback(pal);
  t.wandKrone = grafikGetoent("wand", stil, 1) || baueWandKroneFallback(pal);
  t.kante = grafikGetoent("kante", stil);
  t.treppe = grafikGetoent("treppe", stil) || baueTreppenTextur(pal);
  TEXTE[stil] = t;
}

/* ---------- Einrichtungs-Sprites (prozedural, je Stil zwischengespeichert) ---------- */
var DEKO_MASSE = {
  fass: [0.78, 0.95], kiste: [0.86, 0.78], sack: [0.74, 0.68], eimer: [0.55, 0.62],
  sarkophag: [0.98, 1.28], tisch: [1.18, 0.86], stuhl: [0.46, 0.56], truhe: [0.86, 0.72],
  streckbank: [1.18, 0.74], kaefig: [0.74, 0.98], saeule: [0.64, 1.25],
  spinne: [0.74, 0.74], kette: [0.36, 0.74], gitter: [1.0, 1.0], fackel: [0.34, 0.62],
  waffenstaender: [0.72, 0.92], schild: [0.56, 0.72], banner: [0.56, 1.02], bogen: [0.9, 1.1],
  kerze: [0.28, 0.42]
};
// Groessen kommen aus dem Dekorationskatalog (22_deko.js): neue Gegenstaende
// brauchen nur dort einen Eintrag, der Zeichner uebernimmt sie automatisch.
for (var dekoName in DEKO_KATALOG) {
  if (Object.prototype.hasOwnProperty.call(DEKO_KATALOG, dekoName)) DEKO_MASSE[dekoName] = DEKO_KATALOG[dekoName].groesse;
}

function rrPfad(x, a, b, c, d, r) {
  x.beginPath();
  x.moveTo(a + r, b); x.lineTo(a + c - r, b); x.quadraticCurveTo(a + c, b, a + c, b + r);
  x.lineTo(a + c, b + d - r); x.quadraticCurveTo(a + c, b + d, a + c - r, b + d);
  x.lineTo(a + r, b + d); x.quadraticCurveTo(a, b + d, a, b + d - r);
  x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
}

/* Optionale Bilddatei unter deko/<grafik>: nur Arten mit Katalogeintrag "grafik"
   werden geladen; fehlt sie, bleibt die gezeichnete Darstellung. */
function dekoBild(stil, art) {
  var e = DEKO_KATALOG[art];
  if (!e || !e.grafik) return null;
  var key = stil + ":" + art;
  if (DEKO_BILDER[key]) return DEKO_BILDER[key];
  var rohKey = "@" + art;
  if (DEKO_BILDER[rohKey] === undefined) {
    if (typeof Image === "undefined") { DEKO_BILDER[rohKey] = null; return null; }
    var img = new Image();
    DEKO_BILDER[rohKey] = null;
    img.onload = function () {
      if (!img.naturalWidth || !img.naturalHeight) return;
      DEKO_BILDER[rohKey] = img;
      for (var k in DEKO_BILDER) if (k !== rohKey && k.slice(-(art.length + 1)) === ":" + art) delete DEKO_BILDER[k];
      for (var sk in SPRITES) if (sk.slice(-(art.length + 1)) === ":" + art) delete SPRITES[sk];
      if (typeof startVorschauZeichnen === "function" && S.phase === "start") startVorschauZeichnen();
    };
    img.onerror = function () { /* Rueckfall: gezeichnete Darstellung bleibt */ };
    img.src = "deko/" + e.grafik;
    return null;
  }
  var roh = DEKO_BILDER[rohKey];
  if (!roh) return null;
  var c = document.createElement("canvas");
  c.width = roh.naturalWidth; c.height = roh.naturalHeight;
  var x = c.getContext("2d");
  x.drawImage(roh, 0, 0);
  var tint = GRAFIK_TINT[stil];
  if (tint) {
    x.globalCompositeOperation = "multiply"; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "destination-in"; x.drawImage(roh, 0, 0);
    x.globalCompositeOperation = "source-over";
  }
  DEKO_BILDER[key] = c;
  return c;
}

function baueDekoSprite(stil, art) {
  var schluessel = stil + ":" + art;
  if (SPRITES[schluessel]) return SPRITES[schluessel];
  var dekoExtern = dekoBild(stil, art);
  if (dekoExtern) return dekoExtern;
  var pal = PALETTEN[stil] || PALETTEN.klassisch;
  var c = document.createElement("canvas"); c.width = 128; c.height = 160;
  var x = c.getContext("2d");
  var rng = mulberryText(9000 + art.length * 71 + stil.length * 17);
  var holz = pal.holz;
  function schatten(w2, h2) {
    x.fillStyle = "rgba(0,0,0,0.42)";
    x.beginPath(); x.ellipse(64, 150, w2, h2, 0, 0, Math.PI * 2); x.fill();
  }
  if (art === "fass") {
    schatten(40, 10);
    x.fillStyle = holz[1];
    rrPfad(x, 24, 42, 80, 108, 16); x.fill();
    x.fillStyle = holz[2];
    for (var s = 0; s < 5; s++) { x.fillRect(26 + s * 15.5, 44, 11, 104); }
    x.fillStyle = "rgba(0,0,0,0.3)";
    for (var s2 = 0; s2 < 5; s2++) x.fillRect(36 + s2 * 15.5, 44, 2, 104);
    x.fillStyle = pal.eisen;
    for (var b = 0; b < 3; b++) { rrPfad(x, 22, 54 + b * 34, 84, 10, 3); x.fill(); }
    x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(30, 46, 6, 100);
    x.fillStyle = holz[2];
    x.beginPath(); x.ellipse(64, 43, 40, 12, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = holz[1]; x.lineWidth = 4; x.stroke();
    x.fillStyle = "rgba(0,0,0,0.3)";
    x.beginPath(); x.ellipse(64, 43, 27, 7, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "kiste") {
    schatten(42, 9);
    x.fillStyle = holz[1]; rrPfad(x, 16, 56, 96, 86, 3); x.fill();
    x.fillStyle = holz[2];
    for (var k = 0; k < 5; k++) { x.fillRect(18, 60 + k * 16, 92, 13); }
    x.fillStyle = "rgba(0,0,0,0.33)";
    for (var k2 = 0; k2 < 5; k2++) x.fillRect(18, 72 + k2 * 16, 92, 2.5);
    x.strokeStyle = pal.eisen; x.lineWidth = 7;
    x.strokeRect(22, 61, 84, 75);
    x.beginPath(); x.moveTo(22, 61); x.lineTo(106, 136); x.moveTo(106, 61); x.lineTo(22, 136); x.stroke();
    x.fillStyle = "rgba(255,255,255,0.14)"; x.fillRect(28, 62, 8, 70);
    x.fillStyle = "#b89b52"; x.beginPath(); x.arc(64, 98, 6, 0, Math.PI * 2); x.fill();
  } else if (art === "sack") {
    schatten(34, 9);
    x.fillStyle = "#7b6a4d";
    x.beginPath(); x.ellipse(64, 108, 44, 42, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#8f7c5b"; x.beginPath(); x.ellipse(54, 96, 24, 26, -0.3, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#6a5a40"; x.beginPath(); x.moveTo(46, 68); x.lineTo(82, 68); x.lineTo(72, 46); x.lineTo(56, 46); x.closePath(); x.fill();
    x.strokeStyle = "#3e3222"; x.lineWidth = 5; x.beginPath(); x.moveTo(45, 68); x.lineTo(83, 68); x.stroke();
    x.fillStyle = "rgba(0,0,0,0.3)"; x.beginPath(); x.ellipse(64, 148, 46, 8, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "eimer") {
    schatten(26, 7);
    x.fillStyle = holz[1]; x.beginPath(); x.moveTo(32, 70); x.lineTo(96, 70); x.lineTo(86, 144); x.lineTo(42, 144); x.closePath(); x.fill();
    x.fillStyle = holz[2]; x.beginPath(); x.moveTo(36, 74); x.lineTo(48, 74); x.lineTo(54, 140); x.lineTo(44, 140); x.closePath(); x.fill();
    x.fillStyle = pal.eisen; x.fillRect(31, 88, 66, 7); x.fillRect(36, 126, 56, 7);
    x.strokeStyle = pal.eisen; x.lineWidth = 4; x.beginPath(); x.arc(64, 70, 32, Math.PI, 0); x.stroke();
    x.fillStyle = "#1e1d1c"; x.beginPath(); x.ellipse(64, 70, 32, 8, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "sarkophag") {
    schatten(54, 11);
    x.fillStyle = pal.wand[1]; rrPfad(x, 14, 34, 100, 118, 10); x.fill();
    x.fillStyle = pal.wand[0]; rrPfad(x, 20, 38, 88, 106, 8); x.fill();
    x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 3; x.stroke();
    // Deckelrelief: Schwert
    x.fillStyle = "rgba(0,0,0,0.28)"; x.fillRect(60, 52, 8, 72);
    x.fillRect(42, 82, 44, 7);
    x.fillStyle = "#9c8f73"; x.beginPath(); x.arc(64, 48, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(22, 40, 6, 98);
    x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(15, 140, 98, 8);
    if (pal === PALETTEN.maedchen) {
      x.strokeStyle = pal.akzent; x.lineWidth = 3;
      x.beginPath(); x.moveTo(64, 112); x.bezierCurveTo(46, 98, 54, 84, 64, 92); x.bezierCurveTo(74, 84, 82, 98, 64, 112); x.stroke();
    }
  } else if (art === "tisch") {
    schatten(58, 11);
    x.fillStyle = holz[1];
    x.fillRect(14, 76, 16, 66); x.fillRect(98, 76, 16, 66);
    x.fillStyle = holz[0]; rrPfad(x, 8, 54, 112, 34, 4); x.fill();
    x.fillStyle = holz[2]; x.fillRect(12, 58, 104, 8);
    x.fillStyle = "rgba(0,0,0,0.28)";
    for (var p = 0; p < 3; p++) x.fillRect(18 + p * 34, 62, 30, 2.5);
    // Kerze und Becher
    x.fillStyle = "#d8cfae"; x.fillRect(28, 34, 8, 22);
    x.fillStyle = "#ffd27a"; x.beginPath(); x.ellipse(32, 30, 4, 7, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = pal.eisen; x.fillRect(88, 42, 14, 14);
    x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(10, 56, 100, 3);
  } else if (art === "stuhl") {
    schatten(20, 6);
    x.fillStyle = holz[1]; x.fillRect(30, 86, 9, 58); x.fillRect(88, 86, 9, 58);
    x.fillRect(30, 52, 9, 40); x.fillRect(88, 52, 9, 40);
    x.fillRect(34, 52, 60, 9); x.fillRect(34, 72, 60, 7);
    x.fillStyle = holz[0]; rrPfad(x, 26, 92, 76, 16, 3); x.fill();
  } else if (art === "truhe") {
    schatten(42, 9);
    x.fillStyle = holz[1]; rrPfad(x, 14, 68, 100, 76, 5); x.fill();
    x.fillStyle = holz[0]; x.beginPath(); x.moveTo(14, 70); x.quadraticCurveTo(64, 32, 114, 70); x.closePath(); x.fill();
    x.strokeStyle = pal.eisen; x.lineWidth = 7;
    x.beginPath(); x.moveTo(24, 68); x.lineTo(24, 140); x.moveTo(104, 68); x.lineTo(104, 140); x.moveTo(14, 76); x.lineTo(114, 76); x.stroke();
    x.fillStyle = "#c9a24a"; rrPfad(x, 54, 68, 20, 24, 4); x.fill();
    x.fillStyle = "#3a2c14"; x.beginPath(); x.arc(64, 82, 3.5, 0, Math.PI * 2); x.fill();
  } else if (art === "streckbank") {
    schatten(60, 12);
    x.fillStyle = holz[1]; x.fillRect(16, 96, 14, 48); x.fillRect(98, 96, 14, 48);
    x.fillStyle = holz[0]; rrPfad(x, 8, 66, 112, 46, 5); x.fill();
    x.fillStyle = holz[2]; x.fillRect(12, 74, 104, 8);
    // Ledergurte
    x.fillStyle = "#4b2c20"; x.fillRect(38, 62, 10, 54); x.fillRect(80, 62, 10, 54);
    x.fillStyle = "#8b7a5c"; x.fillRect(35, 86, 16, 6); x.fillRect(77, 86, 16, 6);
    // Kurbel
    x.strokeStyle = pal.eisen; x.lineWidth = 6;
    x.beginPath(); x.moveTo(118, 92); x.lineTo(136, 80); x.stroke();
    x.fillStyle = pal.eisen; x.beginPath(); x.arc(118, 92, 8, 0, Math.PI * 2); x.fill();
  } else if (art === "kaefig") {
    schatten(34, 9);
    x.strokeStyle = pal.eisen; x.lineWidth = 6;
    x.beginPath(); x.arc(64, 150, 40, Math.PI, 0); x.stroke();
    x.fillStyle = "rgba(10,10,12,0.75)";
    x.beginPath(); x.moveTo(24, 150); x.lineTo(24, 92); x.quadraticCurveTo(64, 22, 104, 92); x.lineTo(104, 150); x.closePath(); x.fill();
    x.strokeStyle = "#5f6870"; x.lineWidth = 4;
    for (var g = 0; g < 6; g++) {
      var bx = 30 + g * 14;
      x.beginPath(); x.moveTo(bx, 150); x.lineTo(bx, 92 - Math.sin(g / 5 * Math.PI) * 34); x.stroke();
    }
    x.beginPath(); x.moveTo(24, 100); x.lineTo(104, 100); x.moveTo(28, 122); x.lineTo(100, 122); x.stroke();
    x.strokeStyle = pal.eisen; x.lineWidth = 7; x.beginPath(); x.arc(64, 34, 12, Math.PI, 0); x.stroke();
  } else if (art === "saeule") {
    schatten(28, 9);
    x.fillStyle = pal.wand[1]; x.fillRect(30, 26, 68, 120);
    x.fillStyle = pal.wand[0]; x.fillRect(36, 32, 20, 108);
    x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(82, 32, 14, 108);
    x.fillStyle = pal.wand[2]; rrPfad(x, 22, 14, 84, 18, 4); x.fill(); rrPfad(x, 22, 136, 84, 18, 4); x.fill();
    x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 2;
    for (var f = 0; f < 4; f++) { x.beginPath(); x.moveTo(38 + f * 14, 36); x.lineTo(38 + f * 14, 134); x.stroke(); }
    x.fillStyle = "rgba(255,255,255,0.09)"; x.fillRect(48, 34, 6, 102);
  } else if (art === "spinne") {
    // Spinnweben an der Wand
    x.strokeStyle = "rgba(225,228,232,0.5)"; x.lineWidth = 2;
    for (var a = 0; a < 5; a++) {
      var w2 = a * 0.34;
      x.beginPath(); x.moveTo(2, 2); x.lineTo(2 + Math.cos(w2) * 120, 2 + Math.sin(w2) * 120); x.stroke();
    }
    for (var bogen = 0; bogen < 4; bogen++) {
      var rr = 26 + bogen * 24;
      x.beginPath();
      for (var s3 = 0; s3 < 5; s3++) {
        var w3 = s3 * 0.34;
        x.lineTo(2 + Math.cos(w3) * rr, 2 + Math.sin(w3) * rr);
        if (s3 < 4) {
          var wm = (s3 + 0.5) * 0.34;
          x.quadraticCurveTo(2 + Math.cos(wm) * rr * 0.86, 2 + Math.sin(wm) * rr * 0.86, 2 + Math.cos((s3 + 1) * 0.34) * rr, 2 + Math.sin((s3 + 1) * 0.34) * rr);
        }
      }
      x.stroke();
    }
  } else if (art === "kette") {
    x.strokeStyle = "#4a4f55"; x.lineWidth = 6;
    for (var k3 = 0; k3 < 5; k3++) {
      x.beginPath(); x.ellipse(64, 20 + k3 * 26, 10, 15, 0, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = k3 % 2 ? "#5c626a" : "#3d4247";
    }
    x.fillStyle = "#2a2e32"; x.beginPath(); x.arc(64, 148, 12, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#5c626a"; x.lineWidth = 5; x.beginPath(); x.arc(64, 148, 17, 0, Math.PI * 2); x.stroke();
  } else if (art === "gitter") {
    x.fillStyle = "rgba(8,9,11,0.85)"; x.fillRect(6, 20, 116, 124);
    x.strokeStyle = "#4d555d"; x.lineWidth = 8;
    for (var gi = 0; gi < 7; gi++) { x.beginPath(); x.moveTo(14 + gi * 17, 16); x.lineTo(14 + gi * 17, 148); x.stroke(); }
    x.lineWidth = 9;
    x.beginPath(); x.moveTo(2, 26); x.lineTo(126, 26); x.moveTo(2, 86); x.lineTo(126, 86); x.moveTo(2, 144); x.lineTo(126, 144); x.stroke();
    x.fillStyle = "rgba(255,255,255,0.14)"; x.fillRect(10, 20, 3, 124);
  } else if (art === "fackel") {
    x.fillStyle = "#3a2a1a"; x.fillRect(56, 54, 16, 72);
    x.fillStyle = pal.eisen; x.fillRect(48, 92, 32, 12);
    x.fillStyle = "#2a2e32"; x.beginPath(); x.moveTo(46, 52); x.lineTo(82, 52); x.lineTo(72, 74); x.lineTo(56, 74); x.closePath(); x.fill();
    // rußige Spitze, kein brennendes Licht
    x.fillStyle = "#1b1815"; x.beginPath(); x.ellipse(64, 50, 12, 8, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "waffenstaender") {
    x.fillStyle = holz[1]; x.fillRect(14, 42, 100, 12); x.fillRect(22, 128, 84, 12);
    x.strokeStyle = "#8a9298"; x.lineWidth = 6;
    x.beginPath(); x.moveTo(36, 128); x.lineTo(36, 36); x.stroke();
    x.fillStyle = "#9aa3aa"; x.beginPath(); x.moveTo(36, 14); x.lineTo(50, 42); x.lineTo(36, 52); x.lineTo(22, 42); x.closePath(); x.fill();
    x.strokeStyle = "#7b8388"; x.lineWidth = 5;
    x.beginPath(); x.moveTo(68, 128); x.lineTo(68, 30); x.stroke();
    x.beginPath(); x.moveTo(68, 30); x.quadraticCurveTo(94, 34, 94, 64); x.stroke();
    x.strokeStyle = "#6e5a3f"; x.lineWidth = 6;
    x.beginPath(); x.moveTo(100, 128); x.lineTo(96, 56); x.stroke();
    x.fillStyle = "#7a848a"; x.beginPath(); x.moveTo(96, 44); x.lineTo(112, 62); x.lineTo(96, 68); x.lineTo(82, 58); x.closePath(); x.fill();
  } else if (art === "schild") {
    x.fillStyle = pal.eisen; x.beginPath(); x.moveTo(16, 26); x.lineTo(112, 26); x.lineTo(112, 92); x.quadraticCurveTo(64, 156, 16, 92); x.closePath(); x.fill();
    x.strokeStyle = pal.holz[2]; x.lineWidth = 8; x.stroke();
    x.fillStyle = pal.akzent; x.beginPath(); x.moveTo(64, 44); x.lineTo(82, 74); x.lineTo(64, 114); x.lineTo(46, 74); x.closePath(); x.fill();
  } else if (art === "banner") {
    x.fillStyle = holz[1]; x.fillRect(8, 10, 112, 10);
    x.fillStyle = pal.stoff; x.beginPath(); x.moveTo(24, 22); x.lineTo(104, 22); x.lineTo(104, 146); x.lineTo(84, 128); x.lineTo(64, 148); x.lineTo(44, 128); x.lineTo(24, 146); x.closePath(); x.fill();
    x.fillStyle = "rgba(0,0,0,0.25)"; x.beginPath(); x.moveTo(70, 22); x.lineTo(104, 22); x.lineTo(104, 146); x.lineTo(88, 132); x.lineTo(70, 144); x.closePath(); x.fill();
    x.fillStyle = pal.akzent;
    if (stil === "maedchen") { x.beginPath(); x.moveTo(64, 92); x.bezierCurveTo(42, 72, 54, 54, 64, 66); x.bezierCurveTo(74, 54, 86, 72, 64, 92); x.fill(); }
    else { x.beginPath(); x.moveTo(64, 52); x.lineTo(80, 86); x.lineTo(64, 112); x.lineTo(48, 86); x.closePath(); x.fill(); }
  } else if (art === "bogen") {
    x.fillStyle = pal.wand[1]; rrPfad(x, 2, 2, 124, 156, 8); x.fill();
    x.fillStyle = pal.wandFuge; rrPfad(x, 16, 14, 96, 142, 30); x.fill();
    x.fillStyle = holz[1]; rrPfad(x, 22, 22, 84, 132, 26); x.fill();
    x.strokeStyle = pal.eisen; x.lineWidth = 7;
    x.beginPath(); x.moveTo(24, 58); x.lineTo(104, 58); x.moveTo(24, 112); x.lineTo(104, 112); x.moveTo(64, 24); x.lineTo(64, 152); x.stroke();
    x.fillStyle = "#171a1e"; x.fillRect(30, 26, 68, 130);
    x.fillStyle = "rgba(255,255,255,0.08)"; x.fillRect(26, 26, 4, 124);
  } else if (art === "kerze") {
    x.fillStyle = pal.eisen; x.fillRect(44, 130, 40, 12);
    x.fillStyle = "#d7cfb4"; x.fillRect(54, 60, 20, 72);
    x.fillStyle = "rgba(255,255,255,0.2)"; x.fillRect(57, 64, 4, 62);
    x.fillStyle = "#2b241a"; x.fillRect(62, 46, 4, 14);
    // erloschener Docht, kleiner Wachstropfen
    x.fillStyle = "#c9bfa2"; x.beginPath(); x.ellipse(58, 92, 5, 12, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "spiegel") {
    // Wandspiegel mit Sprung und dunklem Schatten darin
    x.fillStyle = pal.eisen; rrPfad(x, 20, 8, 88, 142, 36); x.fill();
    var grSp = x.createLinearGradient(32, 20, 96, 130);
    grSp.addColorStop(0, "#7f9aa3"); grSp.addColorStop(0.45, "#c9d8da"); grSp.addColorStop(0.55, "#5e727b"); grSp.addColorStop(1, "#9db2b6");
    x.fillStyle = grSp; rrPfad(x, 30, 18, 68, 122, 28); x.fill();
    x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 4;
    x.beginPath(); x.moveTo(42, 38); x.lineTo(60, 62); x.stroke();
    x.strokeStyle = "rgba(20,28,32,0.6)"; x.lineWidth = 2;
    x.beginPath(); x.moveTo(64, 40); x.lineTo(56, 66); x.lineTo(70, 78); x.lineTo(62, 104); x.stroke();
    x.fillStyle = "rgba(30,36,42,0.55)"; x.beginPath(); x.ellipse(80, 104, 9, 13, 0.3, 0, Math.PI * 2); x.fill();
    x.fillStyle = "rgba(240,235,225,0.22)"; x.beginPath(); x.ellipse(48, 98, 14, 26, -0.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = pal.akzent; x.beginPath(); x.arc(64, 12, 6, 0, Math.PI * 2); x.fill();
  } else if (art === "wiege") {
    // Alte Holzwiege mit Kissen und Decke
    schatten(52, 11);
    x.strokeStyle = holz[1]; x.lineWidth = 9; x.lineCap = "round";
    x.beginPath(); x.moveTo(14, 144); x.quadraticCurveTo(64, 132, 114, 144); x.stroke();
    x.beginPath(); x.moveTo(22, 150); x.quadraticCurveTo(64, 140, 106, 150); x.stroke();
    x.fillStyle = holz[0]; rrPfad(x, 12, 80, 98, 48, 12); x.fill();
    x.fillStyle = holz[2];
    for (var wr = 0; wr < 6; wr++) x.fillRect(20 + wr * 15, 88, 9, 34);
    x.fillStyle = "rgba(0,0,0,0.28)";
    for (var wr2 = 0; wr2 < 6; wr2++) x.fillRect(29 + wr2 * 15, 88, 2, 34);
    x.fillStyle = holz[1]; x.beginPath(); x.moveTo(78, 82); x.quadraticCurveTo(96, 22, 124, 78); x.closePath(); x.fill();
    x.fillStyle = "rgba(0,0,0,0.22)"; x.beginPath(); x.moveTo(92, 82); x.quadraticCurveTo(102, 36, 122, 78); x.closePath(); x.fill();
    x.fillStyle = "#e9e1cf"; x.beginPath(); x.ellipse(34, 84, 20, 11, -0.1, 0, Math.PI * 2); x.fill();
    x.fillStyle = pal === PALETTEN.maedchen ? "#e78bb8" : (pal === PALETTEN.buben ? "#3fb8c9" : pal.stoff);
    x.beginPath(); x.moveTo(48, 82); x.quadraticCurveTo(76, 72, 96, 88); x.lineTo(92, 114); x.quadraticCurveTo(68, 104, 46, 110); x.closePath(); x.fill();
    x.fillStyle = "rgba(255,255,255,0.16)"; x.fillRect(50, 84, 3, 22);
    x.fillStyle = pal === PALETTEN.maedchen ? "#ffe08a" : "#cfd7de"; x.beginPath(); x.arc(74, 32, 5, 0, Math.PI * 2); x.fill();
  } else if (art === "puppe") {
    // Sitzende Puppe mit Knopfaugen und genaehtem Mund
    schatten(24, 6);
    x.fillStyle = pal === PALETTEN.maedchen ? "#d9679e" : "#6b3f4a";
    x.beginPath(); x.moveTo(46, 92); x.lineTo(82, 92); x.lineTo(98, 142); x.lineTo(30, 142); x.closePath(); x.fill();
    x.fillStyle = "rgba(255,255,255,0.14)"; x.beginPath(); x.moveTo(52, 96); x.lineTo(60, 96); x.lineTo(54, 140); x.lineTo(42, 140); x.closePath(); x.fill();
    x.fillStyle = "#ece4d4";
    for (var sp = 0; sp < 5; sp++) { x.beginPath(); x.arc(50 + sp * 7, 92, 5, 0, Math.PI); x.fill(); }
    x.fillStyle = "#efd9c4"; x.beginPath(); x.arc(64, 66, 24, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#4a2f24"; x.beginPath(); x.arc(64, 58, 25, Math.PI, 0); x.fill();
    x.beginPath(); x.ellipse(38, 74, 8, 16, 0.2, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(90, 74, 8, 16, -0.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#1a1412"; x.beginPath(); x.arc(54, 68, 4.6, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(74, 68, 4.6, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#f4f0e8"; x.beginPath(); x.arc(55.5, 66.5, 1.4, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(75.5, 66.5, 1.4, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#8c2f33"; x.lineWidth = 1.8; x.beginPath(); x.moveTo(56, 80); x.lineTo(60, 78); x.lineTo(64, 80); x.lineTo(68, 78); x.lineTo(72, 80); x.stroke();
    x.strokeStyle = "rgba(60,40,30,0.65)"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(82, 68); x.lineTo(88, 76); x.lineTo(84, 82); x.stroke();
    x.fillStyle = "#efd9c4"; x.fillRect(44, 142, 8, 10); x.fillRect(76, 142, 8, 10);
    x.fillStyle = "#2a2320"; x.beginPath(); x.ellipse(47, 153, 8, 4, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(81, 153, 8, 4, 0, 0, Math.PI * 2); x.fill();
  } else if (art === "torte") {
    // Geburtstagstorte mit einer Kerze
    schatten(34, 8);
    x.fillStyle = "#cfd4d6"; x.beginPath(); x.ellipse(64, 138, 46, 11, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#eef0f0"; x.beginPath(); x.ellipse(64, 134, 42, 9, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#e8c99a"; rrPfad(x, 24, 100, 80, 34, 6); x.fill();
    x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(24, 118, 80, 3);
    x.fillStyle = "#f3a9c4"; x.beginPath(); x.moveTo(24, 102); x.quadraticCurveTo(40, 92, 56, 100); x.quadraticCurveTo(72, 108, 88, 98); x.quadraticCurveTo(98, 94, 104, 102); x.lineTo(104, 112); x.quadraticCurveTo(88, 122, 70, 114); x.quadraticCurveTo(52, 106, 34, 116); x.lineTo(24, 112); x.closePath(); x.fill();
    x.fillStyle = "#f6e3c2"; rrPfad(x, 38, 70, 52, 34, 6); x.fill();
    x.fillStyle = "#f7bfd4"; x.beginPath(); x.ellipse(64, 70, 26, 9, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#b3263a"; x.beginPath(); x.arc(64, 62, 5, 0, Math.PI * 2); x.fill();
    x.fillStyle = "rgba(255,255,255,0.3)"; x.beginPath(); x.arc(62, 60, 1.6, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#e9e2cf"; x.fillRect(60, 32, 8, 26);
    x.fillStyle = "rgba(255,160,60,0.45)"; x.beginPath(); x.ellipse(64, 24, 10, 14, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#ffd27a"; x.beginPath(); x.ellipse(64, 24, 5, 9, 0, 0, Math.PI * 2); x.fill();
  } else {
    x.fillStyle = pal.wand[1]; rrPfad(x, 34, 50, 60, 80, 8); x.fill();
  }
  SPRITES[schluessel] = c;
  return c;
}

/* ---------- Sicht und Licht ---------- */
function sichtLinieWelt(w, x0, y0, x1, y1) {
  var dx = x1 - x0, dy = y1 - y0;
  var zx = Math.floor(x1), zy = Math.floor(y1);
  if (!imFeld(w, zx, zy)) return false;
  // DDA durch die Zellen
  var cx = Math.floor(x0), cy = Math.floor(y0);
  if (cx === zx && cy === zy) return true;
  var schrittX = dx > 0 ? 1 : -1, schrittY = dy > 0 ? 1 : -1;
  var tDeltaX = dx === 0 ? Infinity : Math.abs(1 / dx);
  var tDeltaY = dy === 0 ? Infinity : Math.abs(1 / dy);
  var tMaxX = dx === 0 ? Infinity : ((dx > 0 ? (cx + 1 - x0) : (x0 - cx)) / Math.abs(dx));
  var tMaxY = dy === 0 ? Infinity : ((dy > 0 ? (cy + 1 - y0) : (y0 - cy)) / Math.abs(dy));
  var schutz = 0;
  while (schutz++ < 300) {
    if (tMaxX < tMaxY) { cx += schrittX; tMaxX += tDeltaX; }
    else { cy += schrittY; tMaxY += tDeltaY; }
    if (cx === zx && cy === zy) return true;
    if (tuerBlockiertLicht(w, cx, cy)) return false;
  }
  return true;
}

function imLicht(ox, oy, aim, x, y, radius, halb, rand) {
  var dx = x - ox, dy = y - oy;
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d > radius + (rand || 0)) return false;
  if (d < 0.35) return true;
  var a = Math.atan2(dy, dx);
  return Math.abs(winkelDifferenz(a, aim)) <= halb + 0.1;
}

/* Sichtpolygon eines Lichtkegels (Weltkoordinaten).
   Strahlen laufen zusätzlich zu festen Winkeln exakt durch die Ecken der
   blockierenden Zellen (Wände, geschlossene Türen). Dadurch bleiben Schatten-
   kanten beim Laufen und Drehen ruhig, statt zwischen Zellen zu springen.
   Trifft ein Strahl auf eine Wand, leuchtet er die Wandfläche selbst bis knapp
   an deren Rückseite aus – dahinter bleibt es dunkel. */
function sichtPolygonWelt(w, ox, oy, aim, radius, halb, strahlen) {
  var treffer = [];
  var rel = [];
  var n = Math.max(8, Math.round(strahlen || 40));
  for (var i = 1; i < n; i++) rel.push(-halb + (2 * halb) * (i / n));
  rel.push(-halb, halb);
  var eps = 0.0009;
  var r2 = (radius + 1.6) * (radius + 1.6);
  var rx0 = Math.max(0, Math.floor(ox - radius - 1.5)), rx1 = Math.min(w.breite - 1, Math.floor(ox + radius + 1.5));
  var ry0 = Math.max(0, Math.floor(oy - radius - 1.5)), ry1 = Math.min(w.hoehe - 1, Math.floor(oy + radius + 1.5));
  var ecken = [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (var cy2 = ry0; cy2 <= ry1; cy2++) {
    for (var cx2 = rx0; cx2 <= rx1; cx2++) {
      if (!tuerBlockiertLicht(w, cx2, cy2)) continue;
      for (var e2 = 0; e2 < 4; e2++) {
        var ex = cx2 + ecken[e2][0] - ox, ey = cy2 + ecken[e2][1] - oy;
        if (ex * ex + ey * ey > r2) continue;
        var ed = winkelDifferenz(Math.atan2(ey, ex), aim);
        if (Math.abs(ed) > halb + eps) continue;
        if (ed - eps >= -halb) rel.push(ed - eps);
        if (ed + eps <= halb) rel.push(ed + eps);
      }
    }
  }
  rel.sort(function (a, b2) { return a - b2; });
  var punkte = [[ox, oy]];
  var letzte = -99;
  for (var ri = 0; ri < rel.length; ri++) {
    var dr = rel[ri];
    if (dr - letzte < 0.00004) continue;
    letzte = dr;
    var a = aim + dr;
    var dx = Math.cos(a), dy = Math.sin(a);
    var cx = Math.floor(ox), cy = Math.floor(oy);
    var sx = dx >= 0 ? 1 : -1, sy = dy >= 0 ? 1 : -1;
    var tdx = dx === 0 ? Infinity : Math.abs(1 / dx);
    var tdy = dy === 0 ? Infinity : Math.abs(1 / dy);
    var tmx = dx === 0 ? Infinity : ((dx > 0 ? (cx + 1 - ox) : (ox - cx)) / Math.abs(dx));
    var tmy = dy === 0 ? Infinity : ((dy > 0 ? (cy + 1 - oy) : (oy - cy)) / Math.abs(dy));
    var t = radius;
    var blockiert = false, tEnde = 0;
    var schutz = 0;
    while (schutz++ < 260) {
      var stepX = tmx <= tmy;
      var tn = stepX ? tmx : tmy;
      if (blockiert) {
        if (tn >= tEnde - 0.0005) { t = tEnde; break; }
      } else if (tn > radius + 0.45) { t = radius; break; }
      if (stepX) { cx += sx; tmx += tdx; } else { cy += sy; tmy += tdy; }
      if (tuerBlockiertLicht(w, cx, cy)) {
        if (!blockiert) {
          // Erste Wandzelle: Licht leuchtet die Wandfläche selbst aus, bis zu einer
          // Kacheltiefe entlang des Strahls, nie durch die Wand hindurch.
          blockiert = true;
          tEnde = Math.min(radius + 0.4, tn + 1.0);
          var ht = tn + Math.min(0.24, (tEnde - tn) * 0.5);
          treffer.push([ox + dx * ht, oy + dy * ht, tn]);
        }
        t = tn;
        if (tn >= tEnde - 0.0005) { t = tEnde; break; }
        continue;
      }
      if (blockiert) { t = tn; break; } // Wand endet hier: Licht endet an der Wandfläche
      t = tn;
    }
    punkte.push([ox + dx * t, oy + dy * t]);
  }
  punkte.treffer = treffer;
  return punkte;
}


/* ---------- Weltdarstellung: Bodenbelag je Raum, Abnutzung, Wände ---------- */
var RAUM_PX = 40;
var GANG_CHUNK = 8, GANG_PX = 32;
var CAP_ANTEIL = 0.36;

function raumBodenMaterial(w, r, ri) {
  var th = r.thema || "";
  var h = mische32((w.seed ^ ((ri + 1) * 2654435761) ^ (r.x * 73856093) ^ (r.y * 19349663)) >>> 0);
  if (th === "lager" || th === "keller") return (h % 4 === 0) ? 1 : 2;
  if (th === "gruft" || th === "kult") return (h % 3 === 0) ? 2 : 0;
  if (th === "gefaengnis") return (h % 4 === 0) ? 0 : 1;
  if (th === "folter") return (h % 3 === 0) ? 1 : 0;
  if (th === "halle") return (h % 4 === 0) ? 1 : 0;
  if (th === "wache") return (h % 5 === 0) ? 2 : 0;
  if (th === "start" || th === "treppe") return (h % 3 === 0) ? 1 : 0;
  if (r.typ === "zelle") return 1;
  if (r.typ === "halle") return 0;
  return h % 3;
}

function weltDarstellung(w) {
  if (w._darstellung) return w._darstellung;
  var n = w.felder.length;
  var d = { mat: new Uint8Array(n), raumVon: new Int16Array(n), overlays: {}, gangChunks: {} };
  d.raumVon.fill(-1);
  for (var ri = 0; ri < w.raeume.length; ri++) {
    var r = w.raeume[ri];
    var mat = raumBodenMaterial(w, r, ri);
    for (var y = r.y; y < r.y + r.h; y++) {
      for (var x = r.x; x < r.x + r.w; x++) {
        if (x < 0 || y < 0 || x >= w.breite || y >= w.hoehe) continue;
        var i = zellIndex(w, x, y);
        if (w.felder[i] === 0) continue;
        d.raumVon[i] = ri;
        d.mat[i] = mat;
      }
    }
  }
  for (var k = 0; k < n; k++) {
    if (w.felder[k] !== 0 && d.raumVon[k] < 0) d.mat[k] = 1;
  }
  w._darstellung = d;
  return d;
}

function malWeicherFleck(x, px, py, rx, ry, rot, r, g, b, a) {
  if (a <= 0.002 || rx <= 0 || ry <= 0) return;
  x.save();
  x.translate(px, py);
  if (rot) x.rotate(rot);
  x.scale(rx, ry);
  var gr = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, "rgba(" + r + "," + g + "," + b + "," + a.toFixed(3) + ")");
  gr.addColorStop(0.55, "rgba(" + r + "," + g + "," + b + "," + (a * 0.55).toFixed(3) + ")");
  gr.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
  x.fillStyle = gr;
  x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill();
  x.restore();
}

function malRiss(x, rng, sx, sy, zellPx, alpha) {
  var px = sx, py = sy, winkel = rng() * Math.PI * 2;
  var schritte = 5 + Math.floor(rng() * 6);
  var pts = [[px, py]];
  var zweige = [];
  for (var i = 0; i < schritte; i++) {
    winkel += (rng() - 0.5) * 1.05;
    var l = zellPx * (0.09 + rng() * 0.17);
    px += Math.cos(winkel) * l; py += Math.sin(winkel) * l;
    pts.push([px, py]);
    if (rng() < 0.24) {
      var zw = [[px, py]], w2 = winkel + (rng() < 0.5 ? 1 : -1) * (0.5 + rng() * 0.6);
      var qx = px, qy = py;
      for (var j = 0; j < 3; j++) {
        w2 += (rng() - 0.5) * 0.7;
        var l2 = zellPx * (0.06 + rng() * 0.12);
        qx += Math.cos(w2) * l2; qy += Math.sin(w2) * l2;
        zw.push([qx, qy]);
      }
      zweige.push(zw);
    }
  }
  x.save();
  x.lineJoin = "round"; x.lineCap = "round";
  x.strokeStyle = "rgba(8,7,6," + alpha.toFixed(3) + ")";
  x.lineWidth = Math.max(1, zellPx * 0.032);
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  for (var k = 1; k < pts.length; k++) x.lineTo(pts[k][0], pts[k][1]);
  x.stroke();
  x.strokeStyle = "rgba(225,218,200,0.07)";
  x.lineWidth = Math.max(0.7, zellPx * 0.014);
  x.beginPath(); x.moveTo(pts[0][0] - 1, pts[0][1] - 1);
  for (var k2 = 1; k2 < pts.length; k2++) x.lineTo(pts[k2][0] - 1, pts[k2][1] - 1);
  x.stroke();
  x.strokeStyle = "rgba(8,7,6," + (alpha * 0.8).toFixed(3) + ")";
  x.lineWidth = Math.max(0.8, zellPx * 0.024);
  for (var z = 0; z < zweige.length; z++) {
    var zw2 = zweige[z];
    x.beginPath(); x.moveTo(zw2[0][0], zw2[0][1]);
    for (var q = 1; q < zw2.length; q++) x.lineTo(zw2[q][0], zw2[q][1]);
    x.stroke();
  }
  x.restore();
}

function malMoos(x, rng, cx, cy, zellPx, stil) {
  var farben = stil === "maedchen" ? [[72, 94, 50], [102, 90, 72]] : (stil === "buben" ? [[44, 82, 68], [78, 98, 80]] : [[50, 90, 34], [90, 104, 46]]);
  var n = 12 + Math.floor(rng() * 14);
  for (var i = 0; i < n; i++) {
    var a = rng() * 6.283, d = Math.pow(rng(), 0.7) * zellPx * (0.26 + rng() * 0.52);
    var fx = cx + Math.cos(a) * d, fy = cy + Math.sin(a) * d * 0.72;
    var r = zellPx * (0.04 + rng() * 0.11);
    var f = farben[Math.floor(rng() * farben.length)];
    malWeicherFleck(x, fx, fy, r * 1.5, r, rng() * 3, f[0], f[1], f[2], 0.20 + rng() * 0.20);
  }
}

function malPfuetze(x, rng, cx, cy, zellPx) {
  var basis = zellPx * (0.42 + rng() * 0.55);
  var k = 3 + Math.floor(rng() * 4);
  for (var p = 0; p < k; p++) {
    var pa = rng() * 6.283, pd = basis * rng() * 0.7;
    malWeicherFleck(x, cx + Math.cos(pa) * pd, cy + Math.sin(pa) * pd * 0.7, basis * (0.55 + rng() * 0.5), basis * (0.3 + rng() * 0.25), rng() * 3, 10, 22, 24, 0.18 + rng() * 0.14);
  }
  x.save();
  x.strokeStyle = "rgba(185,208,214,0.07)"; x.lineWidth = Math.max(1, zellPx * 0.026);
  x.beginPath(); x.ellipse(cx - basis * 0.1, cy - basis * 0.08, basis * 0.32, basis * 0.12, 0, 0, Math.PI); x.stroke();
  x.restore();
}

function malSchaden(x, rng, cx, cy, zellPx) {
  var n = 5 + Math.floor(rng() * 4), r = zellPx * (0.24 + rng() * 0.18);
  var pts = [], w0 = rng() * 6.283;
  for (var i = 0; i < n; i++) {
    var a = w0 + i / n * 6.283;
    var rr = r * (0.62 + rng() * 0.55);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.78]);
  }
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  for (var k = 1; k < pts.length; k++) x.lineTo(pts[k][0], pts[k][1]);
  x.closePath();
  x.fillStyle = "rgba(12,11,10,0.62)"; x.fill();
  x.strokeStyle = "rgba(196,188,170,0.16)"; x.lineWidth = Math.max(1, zellPx * 0.03);
  x.stroke();
  for (var s = 0; s < 8; s++) {
    var a2 = rng() * 6.283, d2 = r * (1.1 + rng() * 0.8);
    x.fillStyle = rng() < 0.5 ? "rgba(120,114,102,0.5)" : "rgba(30,28,25,0.55)";
    x.beginPath(); x.ellipse(cx + Math.cos(a2) * d2, cy + Math.sin(a2) * d2 * 0.8, zellPx * (0.02 + rng() * 0.035), zellPx * (0.015 + rng() * 0.025), rng() * 3, 0, Math.PI * 2); x.fill();
  }
}

function baueRaumOverlay(w, d, ri, r) {
  var key = ri + ":" + S.stil;
  if (d.overlays[key] !== undefined) return d.overlays[key];
  var px = RAUM_PX, cw = Math.max(32, Math.round(r.w * px)), ch = Math.max(32, Math.round(r.h * px));
  var c = document.createElement("canvas"); c.width = cw; c.height = ch;
  var x = c.getContext("2d");
  var seed = mische32((w.seed ^ ((ri + 1) * 2654435761) ^ (r.x * 73856093) ^ (r.y * 19349663)) >>> 0);
  var rng = mulberry32(seed);
  var flaeche = r.w * r.h, i, n, fx, fy, rr;
  // großflächige Tönung, Schmutz und Ablaufspuren
  n = Math.round(6 + flaeche * 0.55);
  for (i = 0; i < n; i++) {
    fx = rng() * cw; fy = rng() * ch;
    rr = px * (0.55 + rng() * 1.3);
    if (rng() < 0.22) malWeicherFleck(x, fx, fy, rr, rr * 0.8, rng() * 3, 255, 246, 228, 0.028 + rng() * 0.03);
    else malWeicherFleck(x, fx, fy, rr, rr * 0.75, rng() * 3, 10, 9, 8, 0.07 + rng() * 0.12);
  }
  // Staub und Schmutz an den Wandrändern
  for (i = 0; i < Math.round(flaeche * 0.42); i++) {
    var seite = Math.floor(rng() * 4), t = rng();
    if (seite === 0) { fx = t * cw; fy = rng() * px * 0.32; }
    else if (seite === 1) { fx = t * cw; fy = ch - rng() * px * 0.32; }
    else if (seite === 2) { fx = rng() * px * 0.32; fy = t * ch; }
    else { fx = cw - rng() * px * 0.32; fy = t * ch; }
    rr = px * (0.28 + rng() * 0.5);
    malWeicherFleck(x, fx, fy, rr * 1.25, rr * 0.7, rng() * 3, 34, 28, 20, 0.09 + rng() * 0.11);
  }
  // Feuchtigkeit
  n = Math.round((0.6 + flaeche * 0.09) * (0.5 + rng()));
  for (i = 0; i < n; i++) {
    fx = px * (0.7 + rng() * Math.max(0.1, r.w - 1.4));
    fy = px * (0.7 + rng() * Math.max(0.1, r.h - 1.4));
    malPfuetze(x, rng, fx, fy, px);
  }
  // Moos: bevorzugt an Ecken und Wandrändern
  n = (rng() < 0.85 ? 1 : 0) + Math.floor(rng() * 2 + flaeche * 0.06);
  for (i = 0; i < n; i++) {
    if (rng() < 0.55) {
      fx = (rng() < 0.5) ? px * (0.3 + rng() * 0.8) : cw - px * (0.3 + rng() * 0.8);
      fy = (rng() < 0.5) ? rng() * px * 1.1 : ch - rng() * px * 1.1;
    } else {
      fx = px * (0.4 + rng() * Math.max(0.1, r.w - 0.8));
      fy = px * (0.4 + rng() * Math.max(0.1, r.h - 0.8));
    }
    malMoos(x, rng, fx, fy, px, S.stil);
  }
  // Risse
  n = 1 + Math.floor(flaeche / 26) + (rng() < 0.35 ? 1 : 0);
  for (i = 0; i < n; i++) {
    fx = px * (0.45 + rng() * Math.max(0.1, r.w - 0.9));
    fy = px * (0.45 + rng() * Math.max(0.1, r.h - 0.9));
    malRiss(x, rng, fx, fy, px, 0.52 + rng() * 0.24);
  }
  // beschädigte / fehlende Steinplatten
  n = (flaeche > 15 ? 1 : 0) + (rng() < 0.55 ? 1 : 0);
  for (i = 0; i < n; i++) {
    fx = px * (0.8 + rng() * Math.max(0.1, r.w - 1.6));
    fy = px * (0.8 + rng() * Math.max(0.1, r.h - 1.6));
    malSchaden(x, rng, fx, fy, px);
  }
  // Sand und Krümel
  n = Math.round(flaeche * 0.5);
  for (i = 0; i < n; i++) {
    fx = rng() * cw; fy = rng() * ch;
    x.fillStyle = rng() < 0.5 ? "rgba(20,18,15,0.22)" : "rgba(190,180,160,0.12)";
    x.fillRect(fx, fy, 1 + (rng() < 0.25 ? 1 : 0), 1);
  }
  // thematische Spuren
  var th = r.thema || "";
  if (th === "lager" || th === "keller") {
    x.save(); x.strokeStyle = "rgba(168,146,88,0.20)"; x.lineWidth = Math.max(0.8, px * 0.02);
    for (i = 0; i < Math.round(flaeche * 0.35); i++) {
      fx = rng() * cw; fy = rng() * ch;
      var w4 = rng() * 6.283, l4 = px * (0.1 + rng() * 0.16);
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(w4) * l4, fy + Math.sin(w4) * l4); x.stroke();
    }
    x.restore();
  } else if (th === "folter" || th === "kult") {
    for (i = 0; i < 2; i++) if (rng() < 0.6) {
      fx = px * (0.8 + rng() * Math.max(0.1, r.w - 1.6));
      fy = px * (0.8 + rng() * Math.max(0.1, r.h - 1.6));
      malWeicherFleck(x, fx, fy, px * (0.35 + rng() * 0.3), px * (0.24 + rng() * 0.2), rng() * 3, 72, 20, 16, 0.16);
    }
  }
  d.overlays[key] = c;
  return c;
}

function baueGangChunk(w, d, cx, cy) {
  var key = cx + ":" + cy;
  if (d.gangChunks[key] !== undefined) return d.gangChunks[key];
  var px = GANG_PX, cw = GANG_CHUNK * px, ch = cw;
  var c = document.createElement("canvas"); c.width = cw; c.height = ch;
  var x = c.getContext("2d");
  var rng = mulberry32(mische32((w.seed ^ ((cx + 97) * 73856093) ^ ((cy + 57) * 19349663)) >>> 0));
  var hat = false, cells = [];
  for (var gy = cy * GANG_CHUNK; gy < (cy + 1) * GANG_CHUNK; gy++) {
    for (var gx = cx * GANG_CHUNK; gx < (cx + 1) * GANG_CHUNK; gx++) {
      if (gx < 0 || gy < 0 || gx >= w.breite || gy >= w.hoehe) continue;
      var i = zellIndex(w, gx, gy);
      if (w.felder[i] === 0 || d.raumVon[i] >= 0) continue;
      hat = true; cells.push([gx - cx * GANG_CHUNK, gy - cy * GANG_CHUNK, gx, gy]);
    }
  }
  if (!hat) { d.gangChunks[key] = null; return null; }
  for (var n = 0; n < cells.length; n++) {
    var ox = cells[n][0] * px, oy = cells[n][1] * px, gxx = cells[n][2], gyy = cells[n][3];
    if (rng() < 0.75) {
      var rr = px * (0.35 + rng() * 0.5);
      malWeicherFleck(x, ox + rng() * px, oy + rng() * px, rr, rr * 0.8, rng() * 3, 12, 10, 9, 0.06 + rng() * 0.09);
    }
    var randO = gyy > 0 && w.felder[zellIndex(w, gxx, gyy - 1)] === 0;
    var randS = gyy < w.hoehe - 1 && w.felder[zellIndex(w, gxx, gyy + 1)] === 0;
    var randW = gxx > 0 && w.felder[zellIndex(w, gxx - 1, gyy)] === 0;
    var randE = gxx < w.breite - 1 && w.felder[zellIndex(w, gxx + 1, gyy)] === 0;
    if (randO) malWeicherFleck(x, ox + px * 0.5, oy + px * 0.18, px * 0.62, px * 0.2, 0, 24, 20, 15, 0.22);
    if (randS) malWeicherFleck(x, ox + px * 0.5, oy + px * 0.84, px * 0.62, px * 0.22, 0, 10, 9, 8, 0.26);
    if (randW) malWeicherFleck(x, ox + px * 0.15, oy + px * 0.5, px * 0.22, px * 0.62, 0, 24, 20, 15, 0.22);
    if (randE) malWeicherFleck(x, ox + px * 0.85, oy + px * 0.5, px * 0.22, px * 0.62, 0, 24, 20, 15, 0.22);
    if (rng() < 0.10) malRiss(x, rng, ox + px * (0.2 + rng() * 0.6), oy + px * (0.2 + rng() * 0.6), px * 0.85, 0.42 + rng() * 0.2);
    if (rng() < 0.08) malPfuetze(x, rng, ox + px * 0.5, oy + px * 0.5, px * 0.8);
    if (rng() < 0.14) malMoos(x, rng, ox + px * rng(), oy + px * (randO ? 0.2 : 0.8), px * 0.8, S.stil);
    if (rng() < 0.2) {
      for (var s = 0; s < 4; s++) { x.fillStyle = "rgba(190,180,160,0.10)"; x.fillRect(ox + rng() * px, oy + rng() * px, 1, 1); }
    }
  }
  d.gangChunks[key] = c;
  return c;
}

/* ---------- Szene zeichnen ---------- */
function zeichneSzene(ctx, w, A, jetzt) {
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  var tex = TEXTE[S.stil];
  if (!tex) return;
  var TS = A.kachel, cam = S.kamera;
  var b = A.b, h = A.h;
  var sch = schattenSicherstellen();
  var dar = weltDarstellung(w);
  ctx.fillStyle = pal.dunkel; ctx.fillRect(0, 0, b, h);
  var x0 = Math.max(0, Math.floor(cam.x - b / (2 * TS)) - 2);
  var y0 = Math.max(0, Math.floor(cam.y - h / (2 * TS)) - 2);
  var x1 = Math.min(w.breite - 1, Math.ceil(cam.x + b / (2 * TS)) + 2);
  var y1 = Math.min(w.hoehe - 1, Math.ceil(cam.y + h / (2 * TS)) + 2);
  function zx(px) { return (px - cam.x) * TS + b / 2; }
  function zy(py) { return (py - cam.y) * TS + h / 2; }

  // 1. Boden: eine zusammenhängende Textur je Raum (Gänge: Pflaster), keine Kachel-Zufallsauswahl
  for (var gy = y0; gy <= y1; gy++) {
    for (var gx = x0; gx <= x1; gx++) {
      var i = zellIndex(w, gx, gy);
      var f = w.felder[i];
      if (f === 0) continue;
      var px = zx(gx), py = zy(gy);
      var mat = dar.mat[i];
      if (mat > 2) mat = 0;
      var bt = tex.boden[mat] || tex.boden[0];
      var bsx = ((gx * 128) % 512 + 512) % 512;
      var bsy = ((gy * 128) % 512 + 512) % 512;
      ctx.drawImage(bt, bsx, bsy, 128, 128, px - 0.5, py - 0.5, TS + 1.5, TS + 1.5);
    }
  }
  // 1a. Treppen
  for (var ty2 = y0; ty2 <= y1; ty2++) {
    for (var tx2 = x0; tx2 <= x1; tx2++) {
      var ti2 = zellIndex(w, tx2, ty2);
      if (w.felder[ti2] !== 3) continue;
      var tpx = zx(tx2), tpy = zy(ty2);
      ctx.drawImage(tex.treppe, tpx, tpy, TS, TS);
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = Math.max(1, TS * 0.04);
      ctx.strokeRect(tpx + 1, tpy + 1, TS - 2, TS - 2);
    }
  }
  // 1b. Großflächige Abnutzung: Raum-Ebenen (Risse, Schmutz, Feuchte, Moos, Staub, Schäden)
  for (var ri = 0; ri < w.raeume.length; ri++) {
    var rr0 = w.raeume[ri];
    if (rr0.x > x1 + 1 || rr0.x + rr0.w < x0 - 1 || rr0.y > y1 + 1 || rr0.y + rr0.h < y0 - 1) continue;
    var ov = baueRaumOverlay(w, dar, ri, rr0);
    ctx.drawImage(ov, zx(rr0.x), zy(rr0.y), rr0.w * TS, rr0.h * TS);
  }
  // 1c. Gang-Abnutzung in 8x8-Kacheln
  var gx0 = Math.floor(x0 / GANG_CHUNK), gx1 = Math.floor(x1 / GANG_CHUNK);
  var gyc0 = Math.floor(y0 / GANG_CHUNK), gyc1 = Math.floor(y1 / GANG_CHUNK);
  for (var ccy = gyc0; ccy <= gyc1; ccy++) {
    for (var ccx = gx0; ccx <= gx1; ccx++) {
      var cv = baueGangChunk(w, dar, ccx, ccy);
      if (cv) ctx.drawImage(cv, zx(ccx * GANG_CHUNK), zy(ccy * GANG_CHUNK), GANG_CHUNK * TS, GANG_CHUNK * TS);
    }
  }
  // 1d. Boden-Dekorationen (Knochen, Stroh, Blut, Stühle …)
  for (var di = 0; di < w.dekos.length; di++) {
    var d = w.dekos[di];
    if (d.wand) continue;
    if (d.x < x0 - 1 || d.x > x1 + 1 || d.y < y0 - 1 || d.y > y1 + 1) continue;
    if (w.blockiert[zellIndex(w, d.x, d.y)]) continue;
    var ddx = zx(d.x), ddy = zy(d.y);
    zeichneBodenDeko(ctx, d.art, ddx, ddy, TS, pal);
  }

  // 2. Wände: Nordwände mit sichtbarer Wandfläche, Mauerkante, Sockel und Schattenwurf;
  //    Seiten- und Südmauern als durchgehende dunkle Mauerkrone mit Lichtkante und Schatten.
  var capH = TS * CAP_ANTEIL;
  var faceH = TS - capH;
  for (var wi = 0; wi < w.wandZellen.length; wi++) {
    var wz = w.wandZellen[wi];
    if (wz.x < x0 - 1 || wz.x > x1 + 1 || wz.y < y0 - 1 || wz.y > y1 + 1) continue;
    var gx2 = wz.x, gy2 = wz.y;
    var wx = zx(gx2), wy = zy(gy2);
    var si = (gy2 + 1 < w.hoehe) ? zellIndex(w, gx2, gy2 + 1) : -1;
    var southFloor = si >= 0 && w.felder[si] !== 0;
    var nordFloor = gy2 > 0 && w.felder[zellIndex(w, gx2, gy2 - 1)] !== 0;
    var ostFloor = gx2 + 1 < w.breite && w.felder[zellIndex(w, gx2 + 1, gy2)] !== 0;
    var westFloor = gx2 > 0 && w.felder[zellIndex(w, gx2 - 1, gy2)] !== 0;
    if (southFloor) ctx.drawImage(sch.sued, wx - 0.5, wy + TS, TS + 1, TS * 0.40);
    if (ostFloor) ctx.drawImage(sch.ost, wx + TS, wy, TS * 0.21, TS);
    if (westFloor) ctx.drawImage(sch.west, wx - TS * 0.21, wy, TS * 0.21, TS);
    ctx.fillStyle = pal.wandFuge; ctx.fillRect(wx - 0.5, wy - 0.5, TS + 1, TS + 1);
    var ksx = ((gx2 * 128) % 256 + 256) % 256;
    var ksy = ((gy2 * 128) % 256 + 256) % 256;
    if (southFloor) {
      // Nordwand: dunkle Krone oben, gemauerte Wandfläche unten
      ctx.drawImage(tex.wandKrone, ksx, ksy, 128, 128, wx - 0.5, wy - 0.5, TS + 1, capH + 1);
      ctx.fillStyle = "rgba(6,8,10,0.16)";
      ctx.fillRect(wx - 0.5, wy - 0.5, TS + 1, capH + 1);
      ctx.drawImage(sch.krone, wx - 0.5, wy - 0.5, TS + 1, capH + 1);
      var fsx = ((gx2 * 256) % 512 + 512) % 512;
      var fsy = ((gy2 * 256) % 512 + 512) % 512;
      var fsh = Math.max(32, Math.round((faceH / TS) * 256));
      ctx.drawImage(tex.wandFront, fsx, fsy, 256, fsh, wx - 0.5, wy + capH - 0.5, TS + 1, faceH + 1);
      ctx.drawImage(sch.flaeche, wx - 0.5, wy + capH - 0.5, TS + 1, faceH + 1);
      // Mauerkante (heller Sims) mit Schattenfuge darunter
      var kantenH = Math.max(1.3, TS * 0.048);
      ctx.fillStyle = "rgba(255,244,224,0.26)";
      ctx.fillRect(wx - 0.5, wy + capH - 0.5, TS + 1, kantenH);
      ctx.fillStyle = "rgba(0,0,0,0.46)";
      ctx.fillRect(wx - 0.5, wy + capH - 0.5 + kantenH, TS + 1, Math.max(1, TS * 0.04));
      // dunkler Sockel am Boden
      var sockH = Math.max(2, TS * 0.075);
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.fillRect(wx - 0.5, wy + TS - sockH, TS + 1, sockH);
      // schräge Lichtkante der Krone
      ctx.fillStyle = "rgba(255,246,228,0.10)";
      ctx.fillRect(wx, wy, TS - 1, Math.max(1, TS * 0.025));
    } else {
      // durchgehende dunkle Mauerkrone (Seitenmauern, Südmauern, Mauerecken)
      ctx.drawImage(tex.wandKrone, ksx, ksy, 128, 128, wx - 0.5, wy - 0.5, TS + 1, TS + 1);
      ctx.fillStyle = "rgba(6,8,10,0.14)";
      ctx.fillRect(wx - 0.5, wy - 0.5, TS + 1, TS + 1);
      ctx.drawImage(sch.krone, wx - 0.5, wy - 0.5, TS + 1, TS + 1);
      if (ostFloor) {
        var rimW = Math.max(1.2, TS * 0.038);
        ctx.fillStyle = "rgba(255,244,224,0.22)";
        ctx.fillRect(wx + TS - rimW, wy, rimW, TS);
        ctx.fillStyle = "rgba(0,0,0,0.36)";
        ctx.fillRect(wx + TS - rimW - Math.max(1, TS * 0.022), wy, Math.max(1, TS * 0.022), TS);
      }
      if (westFloor) {
        ctx.fillStyle = "rgba(255,244,224,0.16)";
        ctx.fillRect(wx, wy, Math.max(1.2, TS * 0.038), TS);
      }
      if (nordFloor) {
        ctx.fillStyle = "rgba(0,0,0,0.36)";
        ctx.fillRect(wx, wy, TS + 0.5, Math.max(1.5, TS * 0.055));
      }
    }
  }

  // 3. Sichtbarkeit für Figuren und Einrichtung (Lichtursprung an der Lampe)
  function sichtObj(x, y, aim, radius, halb) {
    var u = lichtUrsprung(w, x, y, aim);
    return { x: u.x, y: u.y, aim: aim, r: radius, h: halb };
  }
  var lOwn = sichtObj(S.spieler.x, S.spieler.y, S.spieler.aim, LICHT_WEITE, LICHT_WINKEL);
  var lPar = S.partner ? sichtObj(S.partner.x, S.partner.y, S.partner.aim || 0, LICHT_WEITE, LICHT_WINKEL) : null;
  if (S.spieler.tot && S.partner && !S.partner.tot) {
    lOwn = sichtObj(S.partner.x, S.partner.y, S.partner.aim || 0, LICHT_WEITE, LICHT_WINKEL);
    lPar = null;
  }
  var sichtbarCache = {};
  function sichtbarBei(x, y, boden) {
    var key = Math.floor(x) + ":" + Math.floor(y) + (boden ? "b" : "");
    if (sichtbarCache[key] != null) return sichtbarCache[key];
    var ok = false;
    if (sichtLinieWelt(w, lOwn.x, lOwn.y, x, y) && imLicht(lOwn.x, lOwn.y, lOwn.aim, x, y, lOwn.r, lOwn.h, 0.4)) ok = true;
    else if (lPar && sichtLinieWelt(w, lPar.x, lPar.y, x, y) && imLicht(lPar.x, lPar.y, lPar.aim, x, y, lPar.r, lPar.h, 0.4)) ok = true;
    sichtbarCache[key] = ok;
    return ok;
  }

  // 4. Wandeinrichtung (Ketten, Gitter, Fackeln, Banner, Spinnweben …)
  for (var wd = 0; wd < w.dekos.length; wd++) {
    var wdk = w.dekos[wd];
    if (!wdk.wand) continue;
    if (wdk.x < x0 - 2 || wdk.x > x1 + 2 || wdk.y < y0 - 2 || wdk.y > y1 + 2) continue;
    if (!sichtbarBei(wdk.fx + 0.5, wdk.fy + 0.5, true)) continue;
    var spr = baueDekoSprite(S.stil, wdk.art);
    var mass = DEKO_MASSE[wdk.art] || [0.7, 0.7];
    var bw = TS * mass[0], bh = TS * mass[1];
    var cx = zx(wdk.x + 0.5), cy = zy(wdk.y + 0.5);
    var px2 = cx - bw / 2, py2 = cy - bh / 2;
    if (wdk.seite === "N" || wdk.seite === "S") { py2 = zy(wdk.y + 1) - bh; }
    else if (wdk.seite === "W") { px2 = zx(wdk.x + 1) - bw * 0.72; }
    else if (wdk.seite === "O") { px2 = zx(wdk.x) - bw * 0.28; }
    ctx.globalAlpha = wdk.art === "spinne" ? 0.82 : 0.96;
    ctx.drawImage(spr, px2, py2, bw, bh);
    ctx.globalAlpha = 1;
  }

  // 5. Türen und 6. Möbel einsammeln (nach Grundlinie sortiert)
  var objekte = [];
  for (var ti = 0; ti < w.tueren.length; ti++) {
    var tu = w.tueren[ti];
    if (tu.x < x0 - 1 || tu.x > x1 + 1 || tu.y < y0 - 1 || tu.y > y1 + 1) continue;
    var seiteT = tuerSeite(w, tu);
    var syT = (seiteT === "W" || seiteT === "O") ? tu.y + 0.5 : tu.y + 0.95;
    objekte.push({ art: "tuer", x: tu.x + 0.5, y: syT, tu: tu });
  }
  for (var od = 0; od < w.dekos.length; od++) {
    var dk = w.dekos[od];
    if (dk.wand) continue;
    if (dk.x < x0 - 2 || dk.x > x1 + 2 || dk.y < y0 - 2 || dk.y > y1 + 2) continue;
    if (!w.blockiert[zellIndex(w, dk.x, dk.y)]) continue;
    objekte.push({ art: "deko", x: dk.x + 0.5, y: dk.y + 0.64, w: dk });
  }
  // 7. Figuren sammeln
  var figuren = [];
  if (S.partner && S.partner.sichtbar && sichtbarBei(S.partner.x, S.partner.y, false)) {
    figuren.push({ art: "partner", x: S.partner.x, y: S.partner.y, partner: S.partner });
  }
  for (var gi = 0; gi < w.gegner.length; gi++) {
    var e = w.gegner[gi];
    if (e.x < x0 - 1 || e.x > x1 + 2 || e.y < y0 - 1 || e.y > y1 + 2) continue;
    if (!sichtbarBei(e.x, e.y, false)) continue;
    var rest = S.gegnerRest || 0;
    var ex = e.vonX + (e.x - e.vonX) * rest;
    var ey = e.vonY + (e.y - e.vonY) * rest;
    figuren.push({ art: "gegner", typ: e.art, x: ex, y: ey, e: e });
  }
  figuren.sort(function (a, b2) { return a.y - b2.y; });
  var alle = objekte.concat(figuren.map(function (f) { return { art: f.art === "gegner" ? "gegner" : "partner", x: f.x, y: f.y, f: f }; }));
  alle.sort(function (a, b2) { return a.y - b2.y; });
  for (var ai = 0; ai < alle.length; ai++) {
    var ob = alle[ai];
    if (ob.art === "tuer") {
      zeichneTuer(ctx, ob.tu, w, zx, zy, TS, pal, jetzt);
      continue;
    }
    var sx = zx(ob.x), sy = zy(ob.y);
    if (ob.art === "gegner") {
      zeichneGegner(ctx, ob.f.typ, sx, sy, TS, ob.f.e, jetzt);
    } else if (ob.art === "partner") {
      var p = ob.f.partner;
      zeichneFigur(ctx, sx, sy, TS, !!p.bewegt, p.schrittPhase || 0, p.aim || 0, p.tot ? "tot" : (p.rolle === "girl" ? "girl" : "boy"), "partner", p);
    } else {
      // Möbelstück: Fußpunkt auf der Bodenebene, Schatten direkt darunter
      var dkOb = ob.w;
      if (!dkOb) continue;
      if (!sichtbarBei(dkOb.x + 0.5, dkOb.y + 0.5, true)) continue;
      var spr2 = baueDekoSprite(S.stil, dkOb.art);
      var mass2 = DEKO_MASSE[dkOb.art] || [0.8, 0.8];
      var bw2 = TS * mass2[0], bh2 = TS * mass2[1];
      var quer = dkOb.ausr === "v";
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      ctx.ellipse(sx, sy - TS * 0.03, (quer ? bh2 : bw2) * 0.4, TS * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      if (quer) {
        ctx.save();
        ctx.translate(sx, sy - bw2 * 0.5);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(spr2, -bw2 / 2, -bh2 / 2, bw2, bh2);
        ctx.restore();
      } else {
        ctx.drawImage(spr2, sx - bw2 / 2, sy - bh2, bw2, bh2);
      }
    }
  }
}

function zeichneBodenDeko(ctx, art, x, y, TS, pal) {
  var cx = x + TS / 2, cy = y + TS / 2;
  ctx.save();
  var dekoExt = typeof dekoBild === "function" ? dekoBild(S.stil, art) : null;
  if (dekoExt) {
    var gm = DEKO_MASSE[art] || [0.7, 0.7];
    ctx.globalAlpha = 0.92;
    ctx.drawImage(dekoExt, cx - TS * gm[0] / 2, cy - TS * gm[1] / 2, TS * gm[0], TS * gm[1]);
    ctx.restore();
    return;
  }
  if (art === "riss") {
    ctx.strokeStyle = "rgba(0,0,0,0.42)"; ctx.lineWidth = Math.max(1, TS * 0.035);
    ctx.beginPath(); ctx.moveTo(cx - TS * 0.3, cy - TS * 0.1);
    ctx.lineTo(cx - TS * 0.08, cy + TS * 0.05); ctx.lineTo(cx + TS * 0.1, cy - TS * 0.05); ctx.lineTo(cx + TS * 0.32, cy + TS * 0.18);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - TS * 0.3, cy - TS * 0.12); ctx.lineTo(cx - TS * 0.08, cy + TS * 0.03); ctx.stroke();
  } else if (art === "kiesel") {
    for (var i = 0; i < 5; i++) {
      var a = i * 1.7;
      ctx.fillStyle = i % 2 ? "rgba(0,0,0,0.32)" : "rgba(200,200,195,0.16)";
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * TS * (0.1 + i * 0.035), cy + Math.sin(a) * TS * 0.16, TS * 0.045, TS * 0.028, a, 0, Math.PI * 2); ctx.fill();
    }
  } else if (art === "knochen") {
    ctx.strokeStyle = "rgba(214,208,190,0.62)"; ctx.lineWidth = Math.max(1.5, TS * 0.055); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx - TS * 0.2, cy + TS * 0.04); ctx.lineTo(cx + TS * 0.18, cy - TS * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - TS * 0.12, cy + TS * 0.22); ctx.lineTo(cx + TS * 0.2, cy + TS * 0.16); ctx.stroke();
    ctx.fillStyle = "rgba(214,208,190,0.6)";
    ctx.beginPath(); ctx.arc(cx - TS * 0.24, cy + TS * 0.03, TS * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - TS * 0.01, cy - TS * 0.09, TS * 0.045, 0, Math.PI * 2); ctx.fill();
  } else if (art === "stroh") {
    ctx.strokeStyle = "rgba(170,146,80,0.42)"; ctx.lineWidth = Math.max(1, TS * 0.025);
    for (var s = 0; s < 9; s++) {
      var w2 = (s * 1.31 + x * 0.1) % 3;
      ctx.beginPath(); ctx.moveTo(cx - TS * 0.32 + s * TS * 0.075, cy + TS * 0.2 * Math.sin(s * 2.1));
      ctx.lineTo(cx - TS * 0.22 + s * TS * 0.075, cy - TS * 0.15 + TS * 0.18 * Math.cos(s * 1.7));
      ctx.stroke();
    }
  } else if (art === "blut") {
    ctx.fillStyle = "rgba(70,12,12,0.42)";
    ctx.beginPath(); ctx.ellipse(cx, cy, TS * 0.28, TS * 0.17, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + TS * 0.22, cy + TS * 0.12, TS * 0.09, TS * 0.06, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx - TS * 0.25, cy - TS * 0.14, TS * 0.06, TS * 0.04, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (art === "pfuetze") {
    ctx.fillStyle = "rgba(30,42,48,0.4)";
    ctx.beginPath(); ctx.ellipse(cx, cy + TS * 0.05, TS * 0.3, TS * 0.16, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(190,210,220,0.12)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx - TS * 0.05, cy, TS * 0.14, TS * 0.06, 0.1, 0, Math.PI * 2); ctx.stroke();
  } else if (art === "stuhl") {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath(); ctx.ellipse(cx, cy + TS * 0.12, TS * 0.2, TS * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.holz[1]; ctx.fillRect(cx - TS * 0.16, cy - TS * 0.05, TS * 0.32, TS * 0.22);
    ctx.fillStyle = pal.holz[2]; ctx.fillRect(cx - TS * 0.16, cy - TS * 0.18, TS * 0.32, TS * 0.06);
    ctx.fillRect(cx - TS * 0.16, cy - TS * 0.18, TS * 0.06, TS * 0.35);
    ctx.fillRect(cx + TS * 0.1, cy - TS * 0.18, TS * 0.06, TS * 0.35);
  }
  ctx.restore();
}


function tuerSeite(w, tu) {
  var r = w.raeume && w.raeume[tu.raum];
  if (!r) return tu.achse === "x" ? "W" : "N";
  if (tu.y === r.y) return "N";
  if (tu.y === r.y + r.h - 1) return "S";
  if (tu.x === r.x) return "W";
  if (tu.x === r.x + r.w - 1) return "O";
  return tu.achse === "x" ? "W" : "N";
}

/* Türen: Nord/Süd stehen als Türblatt in der Türzelle (Blick auf die Fläche),
   West/Ost liegen als Schwelle im Durchgang zwischen den Wandpfeilern. */
function zeichneTuer(ctx, tu, w, zx, zy, TS, pal, jetzt) {
  var seite = tuerSeite(w, tu);
  var offen = Math.max(0, Math.min(1, tu.oeffnung || 0));
  var raum = w.raeume && w.raeume[tu.raum];
  var blattBild = grafikGetoent("tuerBlatt", S.stil);
  if (blattBild && raum && raum.typ === "zelle") blattBild = grafikGetoent("tuerGitter", S.stil) || blattBild;
  var winkel = offen * 1.25;
  var cx = zx(tu.x + 0.5), cy = zy(tu.y + 0.5);
  var seiteSign = ((tu.x + tu.y) & 1) ? 1 : -1;
  if (seite === "N" || seite === "S") {
    var basis = zy(tu.y + 1) + 0.5;
    var tH = TS * 0.96, tB = TS * 0.66;
    // Kontaktschatten auf dem Boden
    ctx.fillStyle = "rgba(0,0,0,0.36)";
    ctx.beginPath(); ctx.ellipse(cx, basis - 1, tB * 0.62, TS * 0.10, 0, 0, Math.PI * 2); ctx.fill();
    // dunkler Durchgang hinter dem Blatt
    ctx.fillStyle = "#070605";
    ctx.fillRect(cx - tB * 0.56, basis - tH, tB * 1.12, tH);
    // steinerner Türrahmen (Pfosten und Sturz)
    var pf = TS * 0.15;
    ctx.fillStyle = pal.wand[1];
    ctx.fillRect(cx - tB / 2 - pf, basis - tH - pf * 0.35, pf, tH + pf * 0.35);
    ctx.fillRect(cx + tB / 2, basis - tH - pf * 0.35, pf, tH + pf * 0.35);
    ctx.fillRect(cx - tB / 2 - pf, basis - tH - pf * 0.9, tB + pf * 2, pf * 0.9);
    ctx.fillStyle = "rgba(255,245,225,0.15)";
    ctx.fillRect(cx - tB / 2 - pf, basis - tH - pf * 0.9, tB + pf * 2, Math.max(1.2, TS * 0.035));
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(cx - tB / 2 - pf, basis - tH - pf * 0.35, pf, Math.max(1, TS * 0.04));
    ctx.fillRect(cx + tB / 2, basis - tH - pf * 0.35, pf, Math.max(1, TS * 0.04));
    // Türblatt (schwenkt bei Annäherung zur Seite)
    var skala = Math.max(0.14, Math.cos(winkel));
    var schatten = 0.22 + 0.3 * (1 - skala);
    ctx.save();
    ctx.translate(cx, basis);
    if (seiteSign > 0) {
      ctx.translate(-tB / 2, 0);
      ctx.scale(skala, 1);
    } else {
      ctx.translate(tB / 2, 0);
      ctx.scale(-skala, 1);
      ctx.translate(-tB, 0);
    }
    ctx.fillStyle = "rgba(0,0,0," + schatten.toFixed(3) + ")";
    ctx.fillRect(0, -tH, tB, tH);
    if (blattBild) {
      ctx.globalAlpha = 0.94;
      ctx.drawImage(blattBild, 0, -tH, tB, tH);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(0,0,0," + (schatten * 0.85).toFixed(3) + ")";
      ctx.fillRect(0, -tH, tB, tH);
      ctx.fillStyle = "rgba(255,245,225,0.10)";
      ctx.fillRect(0, -tH, Math.max(1, TS * 0.03), tH);
    } else {
      ctx.fillStyle = pal.holz[1]; ctx.fillRect(0, -tH, tB, tH);
      ctx.fillStyle = pal.holz[0]; ctx.fillRect(tB * 0.1, -tH * 0.94, tB * 0.8, tH * 0.1);
      ctx.fillRect(tB * 0.1, -tH * 0.28, tB * 0.8, tH * 0.08);
      ctx.fillStyle = pal.eisen;
      ctx.fillRect(tB * 0.16, -tH * 0.96, tB * 0.1, tH * 0.92);
      ctx.fillRect(tB * 0.74, -tH * 0.96, tB * 0.1, tH * 0.92);
      ctx.fillStyle = pal.akzent;
      ctx.beginPath(); ctx.arc(tB * 0.72, -tH * 0.46, Math.max(1.4, TS * 0.045), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else {
    // Seitentür (West/Ost): Schwelle und Blatt in der Türzelle, Gangrichtung x
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(cx - TS * 0.46, cy - TS * 0.46, TS * 0.92, TS * 0.92);
    ctx.fillStyle = "rgba(104,98,88,0.36)";
    ctx.fillRect(cx - TS * 0.42, cy - TS * 0.42, TS * 0.84, TS * 0.84);
    // steinerne Türpfosten oben und unten
    ctx.fillStyle = pal.wand[1];
    ctx.fillRect(cx - TS * 0.46, cy - TS * 0.5, TS * 0.92, TS * 0.14);
    ctx.fillRect(cx - TS * 0.46, cy + TS * 0.36, TS * 0.92, TS * 0.14);
    ctx.fillStyle = "rgba(255,245,225,0.14)";
    ctx.fillRect(cx - TS * 0.46, cy - TS * 0.5, TS * 0.92, Math.max(1, TS * 0.03));
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(cx - TS * 0.46, cy - TS * 0.36, TS * 0.92, Math.max(1, TS * 0.03));
    // Türblatt: lang in Gangrichtung (y), schwenkt um die Angel
    var w2 = 0.84 * TS, d2 = 0.27 * TS;
    var winkel2 = winkel * seiteSign;
    var skala2 = Math.max(0.18, Math.cos(winkel2));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.translate(0, -w2 * 0.5);
    ctx.scale(1, skala2);
    ctx.translate(0, w2 * 0.5);
    ctx.fillStyle = "rgba(0,0,0,0.36)";
    ctx.fillRect(-d2 * 0.5 + 2, -w2 * 0.5, d2, w2);
    if (blattBild) {
      ctx.drawImage(blattBild, 0, 0, 128, 192, -d2 * 0.5, -w2 * 0.5, d2, w2);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(-d2 * 0.5, -w2 * 0.5, d2, w2);
    } else {
      ctx.fillStyle = pal.holz[1]; ctx.fillRect(-d2 * 0.5, -w2 * 0.5, d2, w2);
      ctx.fillStyle = pal.eisen; ctx.fillRect(-d2 * 0.5, -w2 * 0.36, d2, TS * 0.06); ctx.fillRect(-d2 * 0.5, w2 * 0.3, d2, TS * 0.06);
      ctx.fillStyle = pal.akzent; ctx.beginPath(); ctx.arc(0, -w2 * 0.24, TS * 0.045, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
}

/* ---------- Figuren ---------- */

/* Arm mit Taschenlampe: Die Linse sitzt immer knapp vor dem Oberkörper
   (Ost/West ausgestreckt, Nord/Süd näher am Körper), nie über dem Kopf oder an den Füßen. */
function zeichneLampeAmArm(ctx, u, aim, sleeve, dunkel) {
  var lxA = Math.cos(aim || 0), lyA = Math.sin(aim || 0);
  var seiteX = 3.5 * u;
  var sxA = lxA * 8 * u + seiteX * 0.6, syA = -25 * u;
  var ltx = lxA * 23.5 * u + seiteX, lty = -23.5 * u + lyA * 5.7 * u;
  var vx = ltx - sxA, vy = lty - syA, len = Math.sqrt(vx * vx + vy * vy) || 1;
  var dx = vx / len, dy = vy / len;
  var lampLen = 13.2 * u;
  var bx = ltx - dx * lampLen, by = lty - dy * lampLen;
  var hx = bx - dx * 1.2 * u, hy = by - dy * 1.2 * u;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = dunkel; ctx.lineWidth = 7.4 * u;
  ctx.beginPath(); ctx.moveTo(sxA, syA); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = sleeve; ctx.lineWidth = 5.2 * u;
  ctx.beginPath(); ctx.moveTo(sxA, syA); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = "#e8bb92"; ctx.beginPath(); ctx.arc(hx, hy, 2.9 * u, 0, Math.PI * 2); ctx.fill();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = "#b89b52"; rrPfad(ctx, 0, -4.4 * u, 8.5 * u, 8.8 * u, 2 * u); ctx.fill();
  ctx.fillStyle = "#2a2d33"; rrPfad(ctx, 7.5 * u, -5.4 * u, 5 * u, 10.8 * u, 1.6 * u); ctx.fill();
  ctx.fillStyle = "#fff2c6"; rrPfad(ctx, 11.5 * u, -4 * u, 3.4 * u, 8 * u, 1.2 * u); ctx.fill();
  var gl = ctx.createRadialGradient(13.2 * u, 0, 0, 13.2 * u, 0, 13 * u);
  gl.addColorStop(0, "rgba(255,236,176,0.46)"); gl.addColorStop(1, "rgba(255,236,176,0)");
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(13.2 * u, 0, 13 * u, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function zeichneFigurBlatt(ctx, sx, sy, TS, bewegt, phase, aim, art, daten, blatt) {
  var u = TS / 56;
  var maedchen = art === "girl";
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "rgba(0,0,0,0.46)";
  ctx.beginPath(); ctx.ellipse(0, 1 * u, 15 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (art === "tot") {
    var totBild = grafikGetoent("tot", S.stil);
    if (totBild) {
      var maedchenTot = daten && daten.rolle === "girl";
      var gr = TS * 2.15;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(totBild, maedchenTot ? 128 : 0, 0, 128, 128, -gr / 2, -gr / 2 - TS * 0.12, gr, gr);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    return;
  }
  var zeile = richtungsZeile(aim);
  var spalte;
  if (bewegt) spalte = Math.floor((phase / (Math.PI * 2)) * 8) % 8;
  else spalte = Math.floor((S.zeit || 0) * 1.4 + ((daten && daten.x) || 0) * 2) % 2;
  if (spalte < 0) spalte += 8;
  var reihe = zeile + (bewegt ? 0 : 4);
  var groesse = TS * 1.34;
  ctx.drawImage(blatt, spalte * 96, reihe * 96, 96, 96, -groesse / 2, -groesse * (87 / 96), groesse, groesse);
  // Arm mit Taschenlampe
  zeichneLampeAmArm(ctx, u, aim, maedchen ? "#523262" : "#344c62", "rgba(14,10,16,0.92)");
  ctx.restore();
}

function zeichneFigur(ctx, sx, sy, TS, bewegt, phase, aim, art, rolle, daten) {
  var u = TS / 56;
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  var maedchen = art === "girl";
  var tot = art === "tot";
  if (!tot || grafikBild("tot")) {
    var figurBlatt = tot ? grafikBild("tot") : grafikGetoent(maedchen ? "maedchen" : "junge", S.stil);
    if (figurBlatt) {
      if (!tot) figurBlatt = grafikGetoent(maedchen ? "maedchen" : "junge", S.stil);
      zeichneFigurBlatt(ctx, sx, sy, TS, bewegt, phase, aim, art, daten, figurBlatt);
      return;
    }
  }
  var bob = bewegt ? Math.abs(Math.sin(phase * 2)) * 1.8 * u : 0;
  var schritt = bewegt ? Math.sin(phase * 2) : 0;
  ctx.save();
  ctx.translate(sx, sy);
  // Bodenschatten
  ctx.fillStyle = "rgba(0,0,0,0.46)";
  ctx.beginPath(); ctx.ellipse(0, 1 * u, 15 * u, 5.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (tot) {
    ctx.rotate(1.25);
    ctx.globalAlpha = 0.7;
  }
  var blickX = Math.cos(aim || 0);
  var flip = blickX < -0.15 ? -1 : 1;
  ctx.scale(flip, 1);
  if (bewegt) ctx.translate(0, -bob * 0.6);

  // Beine / Stiefel
  ctx.fillStyle = maedchen ? "#241c2b" : "#1c1b22";
  if (bewegt) {
    ctx.save(); ctx.translate(-5 * u, -11 * u); ctx.rotate(schritt * 0.35); ctx.fillRect(-3 * u, 0, 6 * u, 13 * u); ctx.restore();
    ctx.save(); ctx.translate(5 * u, -11 * u); ctx.rotate(-schritt * 0.35); ctx.fillRect(-3 * u, 0, 6 * u, 13 * u); ctx.restore();
  } else {
    ctx.fillRect(-7 * u, -12 * u, 5.5 * u, 12 * u); ctx.fillRect(1.5 * u, -12 * u, 5.5 * u, 12 * u);
  }
  // Stiefelspitzen
  ctx.fillStyle = "#0d0c0e";
  ctx.fillRect(-8 * u, -2 * u, 7 * u, 3.4 * u); ctx.fillRect(1 * u, -2 * u, 7 * u, 3.4 * u);

  // Körper
  if (maedchen) {
    // dunkles Kleid mit Mieder und Umhang
    ctx.fillStyle = S.stil === "buben" ? "#394b58" : (S.stil === "maedchen" ? "#5b3a5e" : "#3f5852");
    ctx.beginPath(); ctx.moveTo(-9 * u, -13 * u); ctx.lineTo(9 * u, -13 * u); ctx.lineTo(11 * u, -27 * u); ctx.lineTo(-11 * u, -27 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.beginPath(); ctx.moveTo(-7 * u, -14 * u); ctx.lineTo(-2 * u, -14 * u); ctx.lineTo(-4 * u, -26 * u); ctx.lineTo(-9 * u, -26 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = maedchen && S.stil === "maedchen" ? "#c27a9c" : "#7d6a52";
    ctx.fillRect(-10 * u, -21 * u, 20 * u, 3 * u);
    // Umhang/Schärpe
    ctx.fillStyle = S.stil === "maedchen" ? "#7c355f" : pal.stoff;
    ctx.beginPath(); ctx.moveTo(7 * u, -27 * u); ctx.lineTo(13 * u, -25 * u); ctx.lineTo(11 * u, -11 * u); ctx.lineTo(6 * u, -13 * u); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = S.stil === "buben" ? "#35424e" : "#33475c";
    rrPfad(ctx, -10 * u, -29 * u, 20 * u, 20 * u, 4 * u); ctx.fill();
    // Lederveste
    ctx.fillStyle = S.stil === "maedchen" ? "#5c4352" : "#4c3624";
    ctx.beginPath(); ctx.moveTo(-6 * u, -29 * u); ctx.lineTo(6 * u, -29 * u); ctx.lineTo(5 * u, -12 * u); ctx.lineTo(-5 * u, -12 * u); ctx.closePath(); ctx.fill();
    ctx.fillRect(-10 * u, -15 * u, 20 * u, 3 * u);
    ctx.fillStyle = pal.akzent; ctx.fillRect(-1.5 * u, -15 * u, 3 * u, 3 * u);
    ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.beginPath(); ctx.moveTo(-8 * u, -28 * u); ctx.lineTo(-4 * u, -28 * u); ctx.lineTo(-4 * u, -16 * u); ctx.lineTo(-8 * u, -16 * u); ctx.closePath(); ctx.fill();
  }

  // Arm mit Lampe (zeigt in Blickrichtung)
  zeichneLampeAmArm(ctx, u, aim, maedchen ? "#4c3a52" : "#3c4f60", "rgba(14,10,16,0.85)");

  // Zweiter Arm (schwingt)
  ctx.strokeStyle = maedchen ? "#4c3a52" : "#3c4f60"; ctx.lineWidth = 5 * u; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-7 * u, -25 * u);
  ctx.lineTo(-11 * u - schritt * 2 * u, -16 * u + (bewegt ? schritt * 2 * u : 0));
  ctx.stroke();

  // Kopf
  ctx.fillStyle = "#e8bb92";
  ctx.beginPath(); ctx.arc(0, -35 * u, 9.2 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.beginPath(); ctx.arc(3 * u, -33 * u, 8 * u, 0, Math.PI); ctx.fill();
  // Augen (Blickrichtung)
  var augX = blickX >= 0 ? 3.2 * u : -1.8 * u;
  ctx.fillStyle = "#1e1814";
  ctx.beginPath(); ctx.arc(augX, -36 * u, 1.25 * u, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(augX + 4.2 * u, -36 * u, 1.25 * u, 0, Math.PI * 2); ctx.fill();
  // Haare
  if (maedchen) {
    ctx.fillStyle = S.stil === "buben" ? "#2f201d" : "#6d3a26";
    ctx.beginPath(); ctx.arc(0, -38 * u, 9.6 * u, Math.PI * 0.95, Math.PI * 2.1); ctx.fill();
    // Zopf über die Schulter
    ctx.beginPath(); ctx.ellipse(-8 * u, -31 * u, 4.2 * u, 9 * u, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = S.stil === "maedchen" ? "#e2a3bc" : pal.akzent;
    ctx.beginPath(); ctx.arc(-9 * u, -25 * u, 2.3 * u, 0, Math.PI * 2); ctx.fill();
    if (S.stil === "maedchen") {
      ctx.fillStyle = "#e2a3bc"; ctx.beginPath(); ctx.arc(7.5 * u, -41 * u, 2.8 * u, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = S.stil === "buben" ? "#241d19" : "#3b2a1c";
    ctx.beginPath(); ctx.arc(0, -38.5 * u, 9.7 * u, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9 * u, -37 * u); ctx.lineTo(-3 * u, -45 * u); ctx.lineTo(2 * u, -40 * u); ctx.lineTo(7 * u, -45 * u); ctx.lineTo(10 * u, -36 * u); ctx.closePath(); ctx.fill();
    // kleiner Schal/Kragen
    ctx.fillStyle = S.stil === "buben" ? "#8c2a26" : "#6b5b42";
    ctx.fillRect(-7 * u, -28.5 * u, 14 * u, 3.2 * u);
  }
  // Hals
  ctx.fillStyle = "#d4a67f"; ctx.fillRect(-3 * u, -28 * u, 6 * u, 4 * u);
  ctx.restore();
}

function zeichneGegnerBlatt(ctx, art, sx, sy, TS, e, jetzt, blatt) {
  var u = TS / 56;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath(); ctx.ellipse(0, 2 * u, 15 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (art === "geist") {
    var gphase = (e.schritt || 0) * 0.14 + (e.id || 0) * 0.37 + jetzt * 0.0016;
    var gf = Math.floor(((gphase % 1) + 1) % 1 * 16) % 16;
    var gs = TS * 1.74;
    var bobG = Math.sin(jetzt * 0.0022 + (e.id || 0)) * 2.0 * u;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(blatt, (gf % 4) * 128, Math.floor(gf / 4) * 128, 128, 128, -gs / 2, -gs * 0.72 + bobG, gs, gs);
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }
  var rx = e.richtungX || 0, ry = e.richtungY || 0;
  var zeile;
  if (rx || ry) {
    if (Math.abs(rx) >= Math.abs(ry)) zeile = rx < 0 ? 1 : 2;
    else zeile = ry < 0 ? 3 : 0;
  } else zeile = richtungsZeile(e.blick || 0);
  var spalte;
  if (art === "spinne") spalte = Math.floor((e.schritt || 0) * ((e.pause || 0) > 0 ? 0.05 : 0.3) + (e.id || 0)) % 4;
  else if (art === "zombie") spalte = Math.floor((e.schritt || 0) * 0.15 + (e.id || 0)) % 4;
  else spalte = Math.floor((e.schritt || 0) * 0.22 + (e.id || 0)) % 4;
  if (spalte < 0) spalte += 4;
  var groesse = TS * (art === "spinne" ? 1.5 : 1.46);
  var oben = art === "spinne" ? -groesse * 0.56 : -groesse * 0.90;
  ctx.drawImage(blatt, spalte * 128, zeile * 128, 128, 128, -groesse / 2, oben, groesse, groesse);
  ctx.restore();
}

function zeichneGegner(ctx, art, sx, sy, TS, e, jetzt) {
  var u = TS / 56;
  var phase = (e.schritt || 0) * 0.6 + (e.id || 0);
  var gegnerBlatt = grafikGetoent(art, S.stil);
  if (gegnerBlatt) { zeichneGegnerBlatt(ctx, art, sx, sy, TS, e, jetzt, gegnerBlatt); return; }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath(); ctx.ellipse(0, 2 * u, 15 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (art === "geist") {
    var schweben = Math.sin(phase * 0.55 + jetzt * 0.002) * 5 * u;
    ctx.translate(0, -8 * u + schweben);
    ctx.globalAlpha = 0.72;
    var gr = ctx.createRadialGradient(0, -20 * u, 4 * u, 0, -18 * u, 26 * u);
    gr.addColorStop(0, "rgba(210,228,240,0.92)"); gr.addColorStop(0.55, "rgba(150,180,200,0.55)"); gr.addColorStop(1, "rgba(90,120,145,0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(-13 * u, -14 * u);
    ctx.quadraticCurveTo(-20 * u, -38 * u, 0, -43 * u);
    ctx.quadraticCurveTo(20 * u, -38 * u, 13 * u, -14 * u);
    ctx.quadraticCurveTo(9 * u, -4 * u, 5 * u, -12 * u);
    ctx.quadraticCurveTo(0, 2 * u, -5 * u, -10 * u);
    ctx.quadraticCurveTo(-9 * u, -3 * u, -13 * u, -14 * u);
    ctx.fill();
    // Augen und Mund
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#0b1219";
    ctx.beginPath(); ctx.ellipse(-4.6 * u, -28 * u, 2.6 * u, 3.8 * u, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.6 * u, -28 * u, 2.6 * u, 3.8 * u, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -17 * u, 3.6 * u, 2.6 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(190,220,240,0.55)";
    ctx.beginPath(); ctx.ellipse(-4.6 * u, -28.8 * u, 1 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.6 * u, -28.8 * u, 1 * u, 1.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  } else if (art === "skelett") {
    var wackeln = Math.sin(phase) * 0.1;
    ctx.rotate(wackeln * 0.55);
    // Beine
    ctx.strokeStyle = "#d8d2c0"; ctx.lineWidth = 3.4 * u; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-4 * u, -16 * u); ctx.lineTo(-6 * u + Math.sin(phase) * 3 * u, -2 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4 * u, -16 * u); ctx.lineTo(6 * u - Math.sin(phase) * 3 * u, -2 * u); ctx.stroke();
    // Becken und Wirbelsäule
    ctx.fillStyle = "#cfc8b4"; ctx.beginPath(); ctx.ellipse(0, -17 * u, 7 * u, 4 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.6 * u, -37 * u, 3.2 * u, 21 * u);
    // Rippen
    ctx.strokeStyle = "#ddd6c3"; ctx.lineWidth = 2.4 * u;
    for (var r = 0; r < 4; r++) {
      var yy = -34 * u + r * 4.2 * u;
      ctx.beginPath(); ctx.moveTo(-8.5 * u + Math.abs(r - 1.5) * 0.8 * u, yy + 2 * u);
      ctx.quadraticCurveTo(-3 * u, yy - 2 * u, 0, yy + 1 * u);
      ctx.quadraticCurveTo(3 * u, yy - 2 * u, 8.5 * u - Math.abs(r - 1.5) * 0.8 * u, yy + 2 * u);
      ctx.stroke();
    }
    // Arme
    ctx.strokeStyle = "#d3ccb8"; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -33 * u); ctx.lineTo(-13 * u, -22 * u + Math.sin(phase + 1) * 3 * u); ctx.lineTo(-11 * u, -13 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8 * u, -33 * u); ctx.lineTo(13 * u, -23 * u - Math.sin(phase + 1) * 3 * u); ctx.lineTo(11 * u, -14 * u); ctx.stroke();
    // Schädel
    ctx.fillStyle = "#e4decc";
    ctx.beginPath(); ctx.ellipse(0, -44 * u, 9 * u, 9.6 * u, 0, 0, Math.PI * 2); ctx.fill();
    rrPfad(ctx, -6 * u, -39 * u, 12 * u, 7 * u, 2 * u); ctx.fill();
    ctx.fillStyle = "#141210";
    ctx.beginPath(); ctx.ellipse(-3.6 * u, -45 * u, 2.6 * u, 3 * u, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3.6 * u, -45 * u, 2.6 * u, 3 * u, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -40 * u); ctx.lineTo(-1.6 * u, -37 * u); ctx.lineTo(1.6 * u, -37 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#a8a08c";
    for (var z = 0; z < 4; z++) ctx.fillRect(-4.5 * u + z * 2.6 * u, -35.5 * u, 1.3 * u, 2.6 * u);
  } else if (art === "zombie") {
    var schwanken = Math.sin(phase * 0.5) * 0.09;
    ctx.rotate(schwanken);
    ctx.fillStyle = "#2e3a34";
    ctx.fillRect(-9 * u, -15 * u, 7 * u, 14 * u);
    ctx.fillRect(2 * u, -15 * u, 7 * u, 14 * u);
    ctx.fillStyle = "#1d2521"; ctx.fillRect(-11 * u, -2.5 * u, 9 * u, 3 * u); ctx.fillRect(1 * u, -2.5 * u, 9 * u, 3 * u);
    // gebeugter Körper
    ctx.fillStyle = "#5d6b5a";
    rrPfad(ctx, -11 * u, -34 * u, 22 * u, 21 * u, 7 * u); ctx.fill();
    ctx.fillStyle = "#475447"; rrPfad(ctx, -8 * u, -33 * u, 16 * u, 9 * u, 3 * u); ctx.fill();
    ctx.fillStyle = "#7a4a40"; ctx.fillRect(-10 * u, -25 * u, 4 * u, 10 * u);
    // ausgestreckte Arme
    ctx.fillStyle = "#6f8068";
    rrPfad(ctx, 7 * u, -30 * u, 19 * u, 6.2 * u, 3 * u); ctx.fill();
    rrPfad(ctx, 4 * u, -23 * u, 20 * u, 6.2 * u, 3 * u); ctx.fill();
    ctx.fillStyle = "#98a88d"; ctx.beginPath(); ctx.arc(26 * u, -27 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24 * u, -20 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
    // Kopf, schief
    ctx.save(); ctx.translate(1 * u, -41 * u); ctx.rotate(0.15);
    ctx.fillStyle = "#879a7e";
    ctx.beginPath(); ctx.ellipse(0, 0, 9 * u, 10 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3e4a38"; rrPfad(ctx, -9.5 * u, -8 * u, 19 * u, 8 * u, 3 * u); ctx.fill();
    ctx.fillStyle = "#1a2218";
    ctx.beginPath(); ctx.ellipse(-3.6 * u, 1 * u, 2.4 * u, 2.7 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3.6 * u, 1 * u, 2.4 * u, 2.7 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2b1414"; ctx.beginPath(); ctx.ellipse(0, 6.3 * u, 3.8 * u, 1.9 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else {
    // Riesenspinne
    var bewegung = e.pause > 0 ? 0.25 : 1;
    var klapp = Math.sin(phase * 2.2) * 0.28 * bewegung;
    ctx.fillStyle = "#1b181d";
    for (var s = 0; s < 4; s++) {
      var seite = s < 2 ? -1 : 1;
      var basis = -0.65 + (s % 2) * 0.6;
      ctx.strokeStyle = s % 2 ? "#2a252d" : "#221d24"; ctx.lineWidth = 2.6 * u; ctx.lineCap = "round";
      for (var seite2 = -1; seite2 <= 1; seite2 += 2) {
        ctx.beginPath();
        ctx.moveTo(seite * 4 * u, -10 * u + basis * 4 * u);
        var kx = seite * (13 + s * 1.2) * u;
        var ky = (-24 + s * 3.5) * u + basis * 4 * u;
        var fx = seite * (24 + s * 2.2) * u;
        var fy = (0 + basis * 7 + klapp * seite2 * 8) * u;
        ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
        ctx.stroke();
      }
    }
    // Hinterleib
    ctx.fillStyle = "#2c2530";
    ctx.beginPath(); ctx.ellipse(-2 * u, -18 * u, 13 * u, 11 * u, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.beginPath(); ctx.ellipse(-5 * u, -22 * u, 6 * u, 4 * u, 0.2, 0, Math.PI * 2); ctx.fill();
    // Zeichnung auf dem Rücken
    ctx.strokeStyle = "#6b4c5c"; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -16 * u); ctx.lineTo(-2 * u, -22 * u); ctx.lineTo(3 * u, -15 * u); ctx.stroke();
    // Vorderleib / Kopf
    ctx.fillStyle = "#231d26";
    ctx.beginPath(); ctx.ellipse(7 * u, -8 * u, 7 * u, 6 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c93030";
    ctx.beginPath(); ctx.arc(5.5 * u, -10 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9.5 * u, -10 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c93030"; ctx.beginPath(); ctx.arc(7.5 * u, -5.5 * u, 1.2 * u, 0, Math.PI * 2); ctx.fill();
    // Beißwerkzeuge
    ctx.strokeStyle = "#d8cfc0"; ctx.lineWidth = 1.4 * u;
    ctx.beginPath(); ctx.moveTo(6 * u, -4 * u); ctx.lineTo(5 * u, -1 * u); ctx.moveTo(9 * u, -4 * u); ctx.lineTo(10 * u, -1 * u); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- Lichtmaske ---------- */
/* Die Lichtschicht ist jetzt eine Dunkelschicht: Sie liegt über der Szene und wird
   an den beleuchteten Stellen wieder ausgestanzt (destination-out). So entfällt das
   separate Maskieren und Kopieren einer zweiten Szenenfläche (zwei volle Bilddurchgänge
   weniger pro Bild). Die Vignette ist in die Dunkelschicht eingerechnet. */
var LICHT_SPUREN = [];
var GLUT_BILD = null;
var VIGNETTE_BILD = null, VIGNETTE_B = 0, VIGNETTE_H = 0;
var STAUB = null;
// Gestufte Kegel für weiche Seiten. q ist der Anteil, der in dieser Stufe von der
// verbleibenden Dunkelheit weggenommen wird; zusammen ergibt das den Lichtverlauf.

var LICHT_ARM_X = 0.42;          // Vorwärtsversatz der Lampe seitlich (Kacheln)
var LICHT_ARM_Y = 0.10;          // Vorwärtsversatz der Lampe nach Nord/Süd (Kacheln)
var LICHT_LINSE_HOEHE = 0.42;    // Linsenhöhe über dem Bodenkegel (Kacheln)
var LICHT_KEGEL_BILD = null;

/* Ursprung des Lichtkegels: Bodenpunkt direkt unter der Taschenlampe vor der Figur.
   Liegt der Punkt in einer Wand oder hinter einer geschlossenen Tür, rückt er näher an die Figur. */
function lichtUrsprung(w, x, y, aim) {
  var dx = Math.cos(aim || 0) * LICHT_ARM_X, dy = Math.sin(aim || 0) * LICHT_ARM_Y;
  for (var f = 1; f >= 0.1; f -= 0.15) {
    var px = x + dx * f, py = y + dy * f;
    var cx = Math.floor(px), cy = Math.floor(py);
    if (!imFeld(w, cx, cy)) continue;
    if (tuerBlockiertLicht(w, cx, cy)) continue;
    return { x: px, y: py };
  }
  return { x: x, y: y };
}

/* Weicher Lichtkegel als Sprite: Winkel- und Entfernungsabfall fließen ohne Stufen;
   die Wandblockierung liefert weiterhin das exakte Sichtpolygon. */
function lichtKegelBild() {
  if (LICHT_KEGEL_BILD) return LICHT_KEGEL_BILD;
  var W = 384, H = 256;
  var c = document.createElement("canvas"); c.width = W; c.height = H;
  var x = c.getContext("2d");
  var img = x.createImageData(W, H);
  var dat = img.data;
  var halb = LICHT_WINKEL;
  var latMax = Math.sin(halb) * 1.03;
  for (var py = 0; py < H; py++) {
    var latN = ((py + 0.5) / H - 0.5) * 2 * latMax;
    for (var px = 0; px < W; px++) {
      var fwdN = (px + 0.5) / W;
      var rn = Math.sqrt(fwdN * fwdN + latN * latN);
      var alpha = 0;
      if (rn < 1 && fwdN > 0) {
        var rel = Math.abs(Math.atan2(latN, fwdN)) / halb;
        if (rel < 1) {
          var tA = 1 - rel;
          var angF = tA * tA * (3 - 2 * tA);
          angF = Math.pow(angF, 1.35);
          var dF = Math.pow(Math.max(0, 1 - rn * rn), 1.12);
          var nah = Math.min(1, rn / 0.03);
          alpha = angF * dF * nah;
        }
      }
      var idx = (py * W + px) * 4;
      dat[idx] = 255; dat[idx + 1] = 255; dat[idx + 2] = 255; dat[idx + 3] = Math.round(alpha * 255);
    }
  }
  x.putImageData(img, 0, 0);
  LICHT_KEGEL_BILD = c;
  return c;
}

/* Vignette als kleine, gecachte schwarze Randmaske (nur Darstellung). */
function vignetteBild() {
  var A = S.ansicht;
  if (!VIGNETTE_BILD || VIGNETTE_B !== A.b || VIGNETTE_H !== A.h) {
    var k = 0.25;
    var c = document.createElement("canvas");
    c.width = Math.max(48, Math.round(A.b * k)); c.height = Math.max(48, Math.round(A.h * k));
    var x = c.getContext("2d");
    var vg = x.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.32, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.55)");
    x.fillStyle = vg; x.fillRect(0, 0, c.width, c.height);
    VIGNETTE_BILD = c; VIGNETTE_B = A.b; VIGNETTE_H = A.h;
  }
  return VIGNETTE_BILD;
}


/* Licht in die Dunkelschicht stanzen: weicher Kegel (Winkel- und Entfernungsabfall ohne Stufen)
   und dezentes Streulicht direkt an der Lampe im vorderen Kegel, exakt durch das Sichtpolygon begrenzt.
   Hinter der Figur bleibt es dunkel (kein Rundum-Schein). */
function zeichneLichtIn(ctx, w, ox, oy, aim, staerke, A) {
  if (staerke <= 0) return;
  var TS = A.kachel, cam = S.kamera, b = A.b, h = A.h;
  var oxp = (ox - cam.x) * TS + b / 2, oyp = (oy - cam.y) * TS + h / 2;
  var weite = LICHT_WEITE * TS;
  var punkte = sichtPolygonWelt(w, ox, oy, aim, LICHT_WEITE, LICHT_WINKEL, 40);
  var pfad = new Path2D();
  for (var i = 0; i < punkte.length; i++) {
    var px = (punkte[i][0] - cam.x) * TS + b / 2, py = (punkte[i][1] - cam.y) * TS + h / 2;
    if (i === 0) pfad.moveTo(px, py); else pfad.lineTo(px, py);
  }
  pfad.closePath();
  LICHT_SPUREN.push({ pfad: pfad, ox: ox, oy: oy, aim: aim, staerke: staerke, treffer: punkte.treffer || [] });

  // weicher Kegel aus dem vorberechneten Sprite
  var latMax = weite * Math.sin(LICHT_WINKEL) * 1.03;
  var kegel = lichtKegelBild();
  ctx.save();
  ctx.clip(pfad);
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = Math.min(1, staerke);
  ctx.translate(oxp, oyp);
  ctx.rotate(aim);
  ctx.drawImage(kegel, 0, -latMax, weite, latMax * 2);
  ctx.restore();

  // Dezentes Streulicht nur unmittelbar an der Lampe und im vorderen Lichtkegel.
  // Kein Rundum-Schein: hinter der Figur bleibt der Kerker dunkel, die Wandblockierung
  // kommt weiterhin aus demselben Sichtpolygon wie der Kegel.
  var rN = TS * 1.05;
  var lg = ctx.createRadialGradient(oxp, oyp, 0, oxp, oyp, rN);
  lg.addColorStop(0, "rgba(255,255,255," + (0.22 * staerke).toFixed(3) + ")");
  lg.addColorStop(0.5, "rgba(255,255,255," + (0.09 * staerke).toFixed(3) + ")");
  lg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.save();
  ctx.clip(pfad);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = lg;
  ctx.fillRect(oxp - rN, oyp - rN, rN * 2, rN * 2);
  ctx.restore();
}

function glutBild() {
  if (GLUT_BILD) return GLUT_BILD;
  var c = document.createElement("canvas"); c.width = 64; c.height = 64;
  var x = c.getContext("2d");
  var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,243,218,1)");
  g.addColorStop(0.45, "rgba(255,237,204,0.4)");
  g.addColorStop(1, "rgba(255,233,195,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  GLUT_BILD = c;
  return c;
}

/* Hellerer, warmer Lichtkern und dezentes reflektiertes Licht an getroffenen
   Oberflächen. Wird nach der Dunkelschicht nur innerhalb der Sichtpolygone
   aufgetragen: dadurch scheint nichts durch Wände. */
function zeichneLichtReflex(ctx, A) {
  if (!LICHT_SPUREN.length) return;
  var TS = A.kachel, cam = S.kamera, b = A.b, h = A.h;
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  var c0 = pal.lamp;
  var glut = glutBild();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (var li = 0; li < LICHT_SPUREN.length; li++) {
    var l = LICHT_SPUREN[li];
    if (l.staerke <= 0.05) continue;
    var oxp = (l.ox - cam.x) * TS + b / 2, oyp = (l.oy - cam.y) * TS + h / 2;
    ctx.save();
    ctx.clip(l.pfad);
    var r = LICHT_WEITE * TS * 0.6;
    var cx = oxp + Math.cos(l.aim) * TS * 0.22, cy = oyp + Math.sin(l.aim) * TS * 0.22;
    var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    cg.addColorStop(0, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + "," + (0.22 * l.staerke).toFixed(3) + ")");
    cg.addColorStop(0.45, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + "," + (0.11 * l.staerke).toFixed(3) + ")");
    cg.addColorStop(1, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0)");
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, b, h);
    var tr = l.treffer, letzteX = -9999, letzteY = -9999, gezeichnet = 0;
    for (var i = 0; i < tr.length && gezeichnet < 42; i++) {
      var hx = (tr[i][0] - cam.x) * TS + b / 2, hy = (tr[i][1] - cam.y) * TS + h / 2;
      if (hx < -TS || hy < -TS || hx > b + TS || hy > h + TS) continue;
      var ddx = hx - letzteX, ddy = hy - letzteY;
      if (ddx * ddx + ddy * ddy < TS * TS * 0.16) continue;
      letzteX = hx; letzteY = hy; gezeichnet++;
      var anteil = Math.min(1, tr[i][2] / LICHT_WEITE);
      var gr = TS * (0.72 + 0.3 * anteil);
      ctx.globalAlpha = 0.2 * l.staerke * (1 - 0.55 * anteil);
      ctx.drawImage(glut, hx - gr, hy - gr, gr * 2, gr * 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.restore();
}


/* Ruhig schwebende Staubflocken im Lampenschein (feste Bahnen, kein Neu-Würfeln). */
function staubZeichnen(ctx, A, jetzt) {
  if (!S.welt) return;
  if (!STAUB) {
    STAUB = [];
    var rr = mulberry32(9157);
    for (var i = 0; i < 12; i++) {
      STAUB.push({ dx: (rr() - 0.5) * 7.2, dy: (rr() - 0.5) * 5.4, ph: rr() * 6.283, sp: 0.5 + rr() * 0.9, r: 0.6 + rr() * 0.9, a: 0.10 + rr() * 0.16 });
    }
  }
  var sp = S.spieler, TS = A.kachel, cam = S.kamera;
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  var lu = lichtUrsprung(S.welt, sp.x, sp.y, sp.aim || 0);
  var t = (jetzt || 0) * 0.001;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (var d = 0; d < STAUB.length; d++) {
    var p = STAUB[d];
    var wx = sp.x + p.dx + Math.sin(t * 0.35 * p.sp + p.ph) * 0.16;
    var wy = sp.y + p.dy + Math.cos(t * 0.28 * p.sp + p.ph * 1.7) * 0.14;
    if (!imLicht(lu.x, lu.y, sp.aim || 0, wx, wy, LICHT_WEITE * 0.8, LICHT_WINKEL * 0.7, 0)) continue;
    if (!sichtLinieWelt(S.welt, lu.x, lu.y, wx, wy)) continue;
    var px = (wx - cam.x) * TS + A.b / 2, py = (wy - cam.y) * TS + A.h / 2;
    ctx.fillStyle = "rgba(" + pal.lamp[0] + "," + pal.lamp[1] + "," + pal.lamp[2] + "," + p.a.toFixed(3) + ")";
    ctx.beginPath(); ctx.arc(px, py, Math.max(0.6, p.r * TS / 56), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* Warmer Schein an der Taschenlampe selbst: Glut an der Linse und kurzer Lichtschlauch zum Bodenkegel. */
function zeichneLampenSchein(ctx, A) {
  if (S.phase === "start" || !S.spieler || S.spieler.tot) return;
  var sp = S.spieler, TS = A.kachel, cam = S.kamera, b = A.b, h = A.h;
  var aim = sp.aim || 0;
  var lu = S.welt ? lichtUrsprung(S.welt, sp.x, sp.y, aim) : { x: sp.x + Math.cos(aim) * LICHT_ARM_X, y: sp.y + Math.sin(aim) * LICHT_ARM_Y };
  var ax = (lu.x - cam.x) * TS + b / 2;
  var ay = (lu.y - cam.y) * TS + h / 2;
  var lx = ax, ly = ay - LICHT_LINSE_HOEHE * TS;
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  var c0 = pal.lamp;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  var r = TS * 0.30;
  var g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
  g.addColorStop(0, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0.34)");
  g.addColorStop(0.4, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0.11)");
  g.addColorStop(1, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2); ctx.fill();
  // kurzer Lichtschlauch von der Linse bis zum Bodenkegel, begrenzt durch die nächste Wand
  var maxD = 1.2;
  if (S.welt) {
    for (var wd = 0.25; wd <= 1.2; wd += 0.12) {
      var tx = lu.x + Math.cos(aim) * wd, ty = lu.y + Math.sin(aim) * wd;
      var cxw = Math.floor(tx), cyw = Math.floor(ty);
      if (!imFeld(S.welt, cxw, cyw) || tuerBlockiertLicht(S.welt, cxw, cyw)) { maxD = Math.max(0.22, wd - 0.12); break; }
    }
  }
  var bR = Math.min(maxD, 1.15) * TS;
  var bH = 0.55;
  var b1x = ax + Math.cos(aim - bH) * bR, b1y = ay + Math.sin(aim - bH) * bR;
  var b2x = ax + Math.cos(aim + bH) * bR, b2y = ay + Math.sin(aim + bH) * bR;
  var rB = Math.max(TS * 0.6, Math.hypot(b1x - lx, b1y - ly));
  var g3 = ctx.createRadialGradient(lx, ly, TS * 0.05, lx, ly, rB);
  g3.addColorStop(0, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0.30)");
  g3.addColorStop(0.45, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0.11)");
  g3.addColorStop(1, "rgba(" + c0[0] + "," + c0[1] + "," + c0[2] + ",0)");
  ctx.fillStyle = g3;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(b1x, b1y);
  ctx.lineTo(b2x, b2y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function zeichneRahmen(jetzt) {
  if (!S.welt || !HAUPT_CTX) return;
  var w = S.welt, A = S.ansicht;
  if (!LICHT || LICHT.width !== HAUPT.width || LICHT.height !== HAUPT.height) {
    LICHT = document.createElement("canvas"); LICHT.width = HAUPT.width; LICHT.height = HAUPT.height;
    LICHT_CTX = LICHT.getContext("2d");
  }
  var dpr = A.pw / Math.max(1, A.b);
  var pf = S.prof, tp = pf ? performance.now() : 0;
  // 1. Dunkelschicht schwarz aufsetzen (deckend); das Licht wird danach wieder ausgestanzt.
  LICHT_CTX.setTransform(1, 0, 0, 1, 0, 0);
  LICHT_CTX.globalCompositeOperation = "source-over";
  LICHT_CTX.globalAlpha = 1;
  LICHT_CTX.fillStyle = "#000";
  LICHT_CTX.fillRect(0, 0, LICHT.width, LICHT.height);
  LICHT_CTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  LICHT_SPUREN = [];
  HAUPT_CTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  zeichneSzene(HAUPT_CTX, w, A, jetzt);
  if (pf) { var t1 = performance.now(); pf.szene += t1 - tp; tp = t1; }
  // 2. Licht in die Dunkelschicht stanzen: Ursprung jeweils an der Taschenlampe
  LICHT_CTX.globalCompositeOperation = "destination-out";
  var luS = lichtUrsprung(w, S.spieler.x, S.spieler.y, S.spieler.aim);
  zeichneLichtIn(LICHT_CTX, w, luS.x, luS.y, S.spieler.aim, S.spieler.tot ? 0.3 : 1, A);
  if (S.partner && !S.partner.tot) {
    var pdx = S.partner.x - S.kamera.x, pdy = S.partner.y - S.kamera.y;
    var sichtW = A.b / A.kachel / 2 + LICHT_WEITE, sichtH = A.h / A.kachel / 2 + LICHT_WEITE;
    if (Math.abs(pdx) < sichtW && Math.abs(pdy) < sichtH) {
      var luP = lichtUrsprung(w, S.partner.x, S.partner.y, S.partner.aim || 0);
      zeichneLichtIn(LICHT_CTX, w, luP.x, luP.y, S.partner.aim || 0, S.spieler.tot ? 1 : 0.62, A);
    }
  } else if (S.partner && S.partner.tot) {
    // Eine erloschene Laterne wirft nur einen schwachen Schein
    var luT = lichtUrsprung(w, S.partner.x, S.partner.y, S.partner.aim || 0);
    zeichneLichtIn(LICHT_CTX, w, luT.x, luT.y, S.partner.aim || 0, 0.2, A);
  }
  if (pf) { var t2 = performance.now(); pf.licht += t2 - tp; tp = t2; }
  // Vignette zuletzt auf die Dunkelschicht (dunkelt helle Ränder ab; außerhalb des Lichts bleibt alles schwarz).
  LICHT_CTX.setTransform(1, 0, 0, 1, 0, 0);
  LICHT_CTX.globalCompositeOperation = "source-over";
  LICHT_CTX.globalAlpha = 1;
  LICHT_CTX.drawImage(vignetteBild(), 0, 0, LICHT.width, LICHT.height);
  // 3. Dunkelschicht über die Szene legen (ein Blitt; die Lichtpolygone sind darin schon ausgestanzt)
  HAUPT_CTX.setTransform(1, 0, 0, 1, 0, 0);
  HAUPT_CTX.globalCompositeOperation = "source-over";
  HAUPT_CTX.globalAlpha = 1;
  HAUPT_CTX.drawImage(LICHT, 0, 0);
  HAUPT_CTX.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (pf) { var t3 = performance.now(); pf.maske += t3 - tp; tp = t3; }
  // 4. Hellerer, warmer Lichtkern und schwaches Streulicht an getroffenen Oberflächen
  zeichneLichtReflex(HAUPT_CTX, A);
  if (pf) { var th1 = performance.now(); pf.hb = (pf.hb || 0) + th1 - tp; tp = th1; }
  // 5. Eigene Figur über die Dunkelschicht legen: in jeder Blickrichtung sichtbar, Licht bleibt gerichtet.
  if (S.phase !== "start") {
    var spx = (S.spieler.x - S.kamera.x) * A.kachel + A.b / 2;
    var spy = (S.spieler.y - S.kamera.y) * A.kachel + A.h / 2;
    zeichneFigur(HAUPT_CTX, spx, spy, A.kachel, S.spieler.bewegt, S.spieler.schrittPhase, S.spieler.aim, S.spieler.tot ? "tot" : (S.spieler.rolle === "girl" ? "girl" : "boy"), "ich", S.spieler);
  }
  if (pf) { var th2 = performance.now(); pf.hf = (pf.hf || 0) + th2 - tp; tp = th2; }
  zeichneLampenSchein(HAUPT_CTX, A);
  // 6. Ruhige Staubflocken im Lampenschein
  if ((S.phase === "spiel" || S.phase === "pause") && !S.spieler.tot) staubZeichnen(HAUPT_CTX, A, jetzt);
  if (pf) { pf.haupt += performance.now() - tp; pf.n++; }
}


/* ---------- Vorschau auf dem Startbildschirm ---------- */
function startVorschauZeichnen() {
  var can = $("startSzene");
  if (!can) return;
  var w = can.clientWidth || 640, h = can.clientHeight || 220;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  can.width = Math.max(320, Math.round(w * dpr));
  can.height = Math.max(120, Math.round(h * dpr));
  var ctx = can.getContext("2d");
  var pal = PALETTEN[S.stil] || PALETTEN.klassisch;
  texturenSicherstellen();
  var tex = TEXTE[S.stil];
  if (!tex) return;
  var sch = schattenSicherstellen();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = pal.dunkel; ctx.fillRect(0, 0, w, h);
  var TS = Math.max(38, Math.min(62, h / 4.2));
  // durchgehender Boden (eine Textur, keine Kachel-Zufallsauswahl)
  for (var fy = 1; fy * TS < h + TS; fy++) {
    for (var fx = 0; fx * TS < w + TS; fx++) {
      var bsx = ((fx * 128) % 512 + 512) % 512, bsy = ((fy * 128) % 512 + 512) % 512;
      ctx.drawImage(tex.boden[0], bsx, bsy, 128, 128, fx * TS, fy * TS, TS + 1.5, TS + 1.5);
    }
  }
  // Wandreihe oben mit Krone, Fläche und Schatten
  var capH = TS * CAP_ANTEIL;
  for (var wx = 0; wx * TS < w + TS; wx++) {
    var px0 = wx * TS, py0 = TS * 0.1;
    ctx.fillStyle = pal.wandFuge; ctx.fillRect(px0 - 0.5, py0 - 0.5, TS + 1, TS + 1);
    ctx.drawImage(tex.wandKrone, ((wx * 128) % 256 + 256) % 256, 0, 128, 128, px0 - 0.5, py0 - 0.5, TS + 1, capH + 1);
    ctx.drawImage(sch.krone, px0 - 0.5, py0 - 0.5, TS + 1, capH + 1);
    var pvsh = Math.max(32, Math.round(((TS - capH) / TS) * 256));
    ctx.drawImage(tex.wandFront, ((wx * 256) % 512 + 512) % 512, 0, 256, pvsh, px0 - 0.5, py0 + capH - 0.5, TS + 1, TS - capH + 1);
    ctx.drawImage(sch.flaeche, px0 - 0.5, py0 + capH - 0.5, TS + 1, TS - capH + 1);
    ctx.fillStyle = "rgba(255,244,224,0.20)"; ctx.fillRect(px0 - 0.5, py0 + capH - 0.5, TS + 1, Math.max(1.2, TS * 0.042));
    ctx.drawImage(sch.sued, px0 - 0.5, py0 + TS, TS + 1, TS * 0.34);
  }
  // ein paar Einrichtungsstücke (Fußpunkt bündig auf dem Boden)
  var fass = baueDekoSprite(S.stil, "fass"), kiste = baueDekoSprite(S.stil, "kiste");
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath(); ctx.ellipse(w * 0.08 + TS * 0.37, h - TS * 0.45, TS * 0.32, TS * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(fass, w * 0.08, h - TS * 1.35, TS * 0.74, TS * 0.9);
  ctx.beginPath(); ctx.ellipse(w * 0.82 + TS * 0.41, h - TS * 0.31, TS * 0.34, TS * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(kiste, w * 0.82, h - TS * 1.05, TS * 0.82, TS * 0.74);
  // weicher Lichtkegel aus der Lampe
  var px = w * 0.3, py = h * 0.72, aim = -0.12;
  var keg = lichtKegelBild();
  var weite = w * 0.64, latM = weite * Math.sin(LICHT_WINKEL) * 1.03;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(px + Math.cos(aim) * LICHT_ARM_X * TS, py + Math.sin(aim) * LICHT_ARM_Y * TS);
  ctx.rotate(aim);
  ctx.globalAlpha = 0.34;
  ctx.drawImage(keg, 0, -latM, weite, latM * 2);
  ctx.restore();
  // Vignette
  var vg = ctx.createRadialGradient(px, py, 20, w * 0.5, h * 0.5, w * 0.7);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.82)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  // Figuren: Junge mit Lampe, dahinter ein Skelett in der Dunkelheit
  ctx.save();
  ctx.globalAlpha = 0.35;
  zeichneGegner(ctx, "skelett", w * 0.64, h * 0.76, TS * 0.98, { schritt: 3, id: 2, pause: 0 }, performance.now());
  ctx.restore();
  zeichneFigur(ctx, px, py, TS, false, 0, aim, "boy", "ich", null);
  zeichneGegner(ctx, "spinne", w * 0.8, h * 0.9, TS * 0.7, { schritt: 1, id: 1, pause: 0 }, performance.now());
  S.startVorschauGezeichnet = true;
}

/* ---- 40_spiel.js ---- */
/* =====================================================================
   Spielablauf: Bewegung, Türen, Gegner (unabhängig vom Spieler),
   Kontakt/Tod, Online-Koop, Treppe, HUD, Overlays, Schleife.
   ===================================================================== */

var LETZTE_HINWEIS_BIS = 0;

/* ---------- Ansicht und Kamera ---------- */
var PIXEL_BUDGET = 2000000;
function ansichtAnpassen() {
  var buehne = $("buehne"), can = $("feld");
  if (!buehne || !can) return;
  var b = Math.max(160, buehne.clientWidth || window.innerWidth || 360);
  var h = Math.max(160, buehne.clientHeight || window.innerHeight || 640);
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Große Bildflächen kosten viel Rechenzeit; über dem Budget wird die Auflösung sanft begrenzt.
  if (b * h * dpr * dpr > PIXEL_BUDGET) dpr = Math.max(0.75, Math.sqrt(PIXEL_BUDGET / (b * h)));
  dpr *= (S.qualitaet || 1);
  dpr = Math.max(0.55, Math.min(2.2, dpr));
  var ts = begrenze(Math.min(b / 11.5, h / 8.5), 34, 72);
  if (b > h * 1.75) ts = begrenze(Math.min(b / 19, h / 8.5), 34, 72);
  var pw = Math.max(1, Math.round(b * dpr)), ph = Math.max(1, Math.round(h * dpr));
  var alt = S.ansicht;
  // Nichts geändert? Dann auch keine Zeichenfläche neu anlegen (verhindert Ruckler bei Resize-Meldungen).
  if (alt && alt.b === b && alt.h === h && alt.kachel === ts && alt.pw === pw && alt.ph === ph && HAUPT) return;
  S.ansicht = { b: b, h: h, kachel: ts, dpr: dpr, pw: pw, ph: ph };
  can.width = pw; can.height = ph;
  HAUPT = can;
  HAUPT_CTX = can.getContext("2d", { alpha: false });
  if (HAUPT_CTX) HAUPT_CTX.imageSmoothingEnabled = true;
  SZENE = null; LICHT = null;
  // Die Kamera bleibt an ihrer Stelle und zieht weich nach (kein Sprung bei Größen- oder Qualitätswechsel).
  if (S.phase === "start") startVorschauZeichnen();
}

function kameraZielBerechnen() {
  var w = S.welt, A = S.ansicht;
  if (!w || !A || !A.b) return { x: 54, y: 35 };
  var zx = S.spieler.x, zy = S.spieler.y;
  if (S.spieler.tot && S.partner && !S.partner.tot) { zx = S.partner.x; zy = S.partner.y; }
  else if (!S.spieler.tot) {
    // leichte Vorschau in Laufrichtung: mehr Überblick und ein ruhigeres Bild
    zx += (S.spieler.bewegX || 0) * 0.22; zy += (S.spieler.bewegY || 0) * 0.22;
  }
  var halbB = A.b / (2 * A.kachel), halbH = A.h / (2 * A.kachel);
  var cx = w.breite <= halbB * 2 ? w.breite / 2 : begrenze(zx, halbB, w.breite - halbB);
  var cy = w.hoehe <= halbH * 2 ? w.hoehe / 2 : begrenze(zy, halbH, w.hoehe - halbH);
  return { x: cx, y: cy };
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
  texturenSicherstellen();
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
  if (mausAktiv && A && A.kachel) {
    var mwx = S.kamera.x + (S.mausX - A.b / 2) / A.kachel;
    var mwy = S.kamera.y + (S.mausY - A.h / 2) / A.kachel;
    var mdx = mwx - sp.x, mdy = mwy - sp.y;
    if (mdx * mdx + mdy * mdy > 0.0004) {
      sp.aim = winkelFolgen(sp.aim, Math.atan2(mdy, mdx), dt, 18);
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
  S.modus = "solo";
  S.online.aktiv = false;
  S.online.letzterStand = null;
  S.partner = null;
  S.levelAnzahl = LAENGEN[S.laenge].stockwerke || 0;
  S.versuch = 0; S.tode = 0; S.zeit = 0; S.tick = 0; S.endeGesendet = false; S.pausiert = false;
  S.runSeed = (opt.seed != null && isFinite(Number(opt.seed))) ? (Math.floor(Number(opt.seed)) >>> 0) || 1 : neueSaat();
  S.level = 1;
  if (opt.level != null && isFinite(Number(opt.level))) S.level = Math.max(1, Math.min(999, Math.floor(Number(opt.level))));
  S.spieler.rolle = "boy";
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
  if (S.welt && (S.phase === "spiel" || S.phase === "pause" || S.phase === "ende")) {
    zeichneRahmen(ts);
  }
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
          ansichtAnpassen();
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
    fps: Math.round(S.fps || 0), qualitaet: Math.round(S.qualitaet * 100) / 100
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
    texturenSicherstellen();
    grafikLaden();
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
      sichtPolygonWelt: function (w, ox, oy, aim, radius, halb, strahlen) { return sichtPolygonWelt(w, ox, oy, aim, radius, halb, strahlen); },
      sichtLinieWelt: function (w, x0, y0, x1, y1) { return sichtLinieWelt(w, x0, y0, x1, y1); },
      kollisionsFrei: function (w, x, y, r) { return kollisionsFrei(w, x, y, r == null ? SPIELER_RADIUS : r); },
      grafik: function () {
        var namen = Object.keys(GRAFIK.bilder).sort();
        return { geladen: GRAFIK.geladen, gesamt: 17, dateien: namen };
      },
      zielAim: function (a) {
        if (!S.testModus || !isFinite(Number(a))) return false;
        S.spieler.aim = Number(a);
        return true;
      },
      profil: function (an) {
        if (!S.testModus) return false;
        S.prof = an ? { n: 0, szene: 0, licht: 0, maske: 0, haupt: 0, hb: 0, hf: 0, hv: 0, ht: 0, schritt: 0, gesamt: 0, max: 0, letzte: 0 } : null;
        return true;
      },
      profilWerte: function () { return S.prof ? kopie(S.prof) : null; },
      tuerBlockiertLicht: function (w, x, y) { return tuerBlockiertLicht(w, x, y); },
      dekoKatalog: function () { return kopie(DEKO_KATALOG); },
      dekoBildGeladen: function (art, stil) { return !!(typeof dekoBild === "function" && dekoBild(stil || S.stil, art)); },
      dekoEnsembles: function () { return kopie(DEKO_ENSEMBLEN); },
      dekoRegistrieren: function (art, daten) {
        if (typeof art !== "string" || !art || DEKO_KATALOG[art]) return false;
        var e = dekoDefiniere(art, daten || {});
        DEKO_MASSE[art] = e.groesse;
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
