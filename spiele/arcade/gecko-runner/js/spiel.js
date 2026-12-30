/* ===========================================================================
   GECKO RUNNER – Mechanik, Steuerung, Ton und Schnittstelle 2.0
   ---------------------------------------------------------------------------
   Endless-Runner für Trashy Gecko. Einzelspieler läuft ganz ohne Netz; im
   Zweispieler-Rennen über den Connector läuft die Physik lokal, der Server
   führt nur Tisch, gemeinsamen Seed, Startzeit und Fortschritt (Distanz,
   Münzen, Höhe, lebt). Die Brücke im Connector vermittelt; dieses Spiel ruft
   niemals selbst /api/ auf und liest keine Raumkennung aus der Adresse.

   Öffentlich ist ausschließlich window.GeckoRunner (eingefroren):
     version, bereit, whenReady(), start(), einstellungen(), zustand(),
     startbildschirm(), stop(), pause(), resume(), aktion(name, daten)
   Ereignisse: geckorunner:bereit|ende|pausiert|weiter
   Zusätzlich für die Connector-Brücke:
     geckorunner:onlineSync|onlineTot|onlineAufgeben|onlineStarten|
               onlineNochmal|onlineVerlassen
   Aktionen: start, nochmal, sprung, ducken, pause, weiter, onlineStand,
             onlineWeg, vorspulen (nur Prüfung), strecke (nur Prüfung)
   Speicher: gecko-runner-rekord-v1, gecko-runner-optionen-v1
   ========================================================================= */
(function () {
  "use strict";
  if (window.GeckoRunner) return;

  var GRAFIK = window.TGGeckoRunnerGrafik;
  try { delete window.TGGeckoRunnerGrafik; } catch (e) { /* nur aufräumen */ }

  var VERSION = "2.0.0";
  var W = 960, H = 540, BODEN = 438, PLAYER_X = 226;
  var PX_PER_M = 20;
  var START_X = 68 * PX_PER_M;
  var SPEED_START = 330, SPEED_MAX = 800, SPEED_ZUNAHME = 0.34;
  var GRAV = 2300, SPRUNG_V = 830;
  var STAND_H = 90, DUCK_H = 44;
  var FENSTER_MS = 450;       // zwei Tode innerhalb dieser Spanne: Distanz entscheidet
  var MAX_DISTANZ_M = 400000;
  var SPEICHER_REKORD = "gecko-runner-rekord-v1";
  var SPEICHER_OPTIONEN = "gecko-runner-optionen-v1";
  var STIL_NAMEN = { normal: true, maedchen: true, buben: true };
  var SHARED_STIL = { normal: "klassisch", maedchen: "maedchen", buben: "buben" };
  var SHARED_ZU_STIL = { klassisch: "normal", normal: "normal", maedchen: "maedchen", buben: "buben" };
  var STIL_TEXTE = { normal: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
  var BIOM_ANZAHL = 4;
  var PARTNER_VORHERSAGE_MAX = 0.40; // s, höchstens so weit wird bei Paketlücken vorhergesagt
  var PARTNER_PUFFER_MAX = 12;
  var PARTNER_KORREKTUR_TAU = 0.075; // s, weiche Angleichung nach Korrekturen
  var PARTNER_KORREKTUR_MIN_D = 12; // m/s, kleine Korrekturen bleiben ruhig
  var PARTNER_KORREKTUR_MAX_D = 180; // m/s, große Korrekturen holen zügig auf
  var PARTNER_KORREKTUR_MAX_H = 600; // px/s
  var PARTNER_SOFORT_AB = 40; // m, ab hier liegt der Gegner sicher außerhalb des Bildes
  var TODES_ART_TEXT = {
    stein: "Stein", stamm: "Stamm", niedrig: "niedriges Hindernis", grube: "Grube",
    duck: "Überhänger", walze: "Walze", pendel: "Pendel"
  };

  /* -------------------------------------------------------------- Werkzeug */
  function $(id) { return document.getElementById(id); }
  function fehler(code, extra) {
    var a = { ok: false, fehler: code };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    return a;
  }
  function kopie(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rund(v, n) { var f = Math.pow(10, n || 0); return Math.round(v * f) / f; }
  function zahlOder(v, ersatz) { var n = Number(v); return isFinite(n) ? n : ersatz; }
  function emit(name, detail) {
    try {
      var ev = new CustomEvent("geckorunner:" + name, { detail: detail || {} });
      window.dispatchEvent(ev);
    } catch (e) { /* Ereignisse sind Beiwerk */ }
  }
  function melde(text) {
    if (!dom.sr) return;
    dom.sr.textContent = text;
  }

  /* --------------------------------------------------------- Spielstände */
  function optionenLaden() {
    var o = { rekordGeist: true, ton: true, musik: true };
    try {
      var roh = JSON.parse(localStorage.getItem(SPEICHER_OPTIONEN) || "null");
      if (roh && typeof roh === "object") {
        o.rekordGeist = roh.rekordGeist !== false;
        o.ton = roh.ton !== false;
        o.musik = roh.musik !== false;
      }
    } catch (e) { /* Speicher ist optional */ }
    return o;
  }
  function optionenSpeichern() {
    try { localStorage.setItem(SPEICHER_OPTIONEN, JSON.stringify(S.optionen)); } catch (e) { /* egal */ }
  }
  function rekordLaden() {
    var r = { distanz: 0, muenzen: 0, punkte: 0, trace: [] };
    try {
      var roh = JSON.parse(localStorage.getItem(SPEICHER_REKORD) || "null");
      if (roh && typeof roh === "object" && isFinite(Number(roh.distanz))) {
        r.distanz = Math.max(0, Number(roh.distanz) || 0);
        r.muenzen = Math.max(0, Math.floor(Number(roh.muenzen) || 0));
        r.punkte = Math.max(0, Math.floor(Number(roh.punkte) || 0));
        if (Array.isArray(roh.trace)) {
          r.trace = roh.trace.filter(function (z) {
            return Array.isArray(z) && z.length >= 3 && isFinite(z[0]) && isFinite(z[1]) && isFinite(z[2]);
          }).slice(0, 6000);
        }
      }
    } catch (e) { /* egal */ }
    return r;
  }
  function rekordSpeichern(r) {
    try { localStorage.setItem(SPEICHER_REKORD, JSON.stringify(r)); } catch (e) { /* voll/gesperrt */ }
  }

  /* ------------------------------------------------- deterministische Strecke */
  function rngBauen(seed) {
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function tempoFuerMeter(m) {
    return Math.min(SPEED_MAX, SPEED_START + Math.max(0, m) * SPEED_ZUNAHME);
  }
  function hindernisBreite(art, meter) {
    if (art === "stein") return 58;
    if (art === "stamm") return 112;
    if (art === "niedrig") return 66;
    if (art === "duck") return 112;
    if (art === "walze") return 58;
    if (art === "pendel") return 54;
    if (art === "grube") return Math.round(112 + clamp((meter - 180) / 1400, 0, 1) * 58);
    return 60;
  }
  function hindernisHoehe(art) {
    if (art === "stein") return 54;
    if (art === "stamm") return 44;
    if (art === "niedrig") return 46;
    if (art === "duck") return 50;     // lichte Höhe unter dem Hindernis
    if (art === "walze") return 54;
    if (art === "pendel") return 50;   // lichte Höhe unter der Kugel
    return 0;
  }
  function sprungBogen(o, speed, muenze) {
    var mitte = o.x + o.w / 2;
    var offs = [-0.34, -0.17, 0, 0.17, 0.34];
    var hs = [56, 106, 128, 106, 56];
    for (var i = 0; i < 5; i++) muenze(mitte + offs[i] * speed, hs[i]);
  }
  function grubenBogen(o, speed, muenze) {
    var mitte = o.x + o.w / 2;
    var offs = [-0.24, -0.12, 0, 0.12, 0.24];
    var hs = [58, 104, 128, 104, 58];
    for (var i = 0; i < 5; i++) muenze(mitte + offs[i] * speed, hs[i]);
  }
  function tiefeReihe(o, muenze) {
    var mitte = o.x + o.w / 2;
    for (var i = -1; i <= 1; i++) muenze(mitte + i * 30, 22);
  }

  /* Baut das nächste Muster ab startX (Welt-Pixel) und gibt den Start des
     nächsten Musters zurück. Rein aus Seed und MusterNummer – dieselbe
     Funktion liefert auf beiden Geräten dieselbe Strecke. */
  function erzeugeMuster(k, startX) {
    var nr = k.nr++;
    var r = k.rng;
    var meter = startX / PX_PER_M;
    var speed = tempoFuerMeter(meter);
    var d = clamp((meter - 100) / 1100, 0, 1);
    var obs = [], münzen = [];
    function muenze(x, h) { münzen.push({ art: "muenze", x: x, h: h }); }
    function hinzu(art, dx) {
      var w = hindernisBreite(art, meter);
      var o = { art: art, x: startX + dx, w: w, h: hindernisHoehe(art), phase: r() * Math.PI * 2 };
      obs.push(o);
      return o;
    }
    function ab(artA, artB, centerAbstand) {
      return centerAbstand + (hindernisBreite(artA, meter) - hindernisBreite(artB, meter)) / 2;
    }
    function ende() {
      var maxX = startX;
      for (var i = 0; i < obs.length; i++) maxX = Math.max(maxX, obs[i].x + obs[i].w);
      return maxX - startX;
    }
    function ausgeben() {
      for (var i = 0; i < obs.length; i++) k.obj(obs[i]);
      for (var j = 0; j < münzen.length; j++) k.muenze(münzen[j]);
    }

    // --- Die ersten fünf Muster: jeder Hindernistyp einzeln, viel Platz.
    if (nr < 5) {
      var intro = ["stein", "stamm", "niedrig", "grube", "duck"];
      var art0 = intro[nr];
      var o0 = hinzu(art0, 0);
      if (art0 === "grube") grubenBogen(o0, speed, muenze);
      else if (art0 === "duck") tiefeReihe(o0, muenze);
      else sprungBogen(o0, speed, muenze);
      ausgeben();
      return startX + o0.w + 2.35 * speed;
    }

    // --- Ab hier: einzelne Hindernisse und langsam mehr Kombinationen.
    var pCombo = clamp((meter - 150) / 800, 0, 0.62);
    var combo = meter >= 150 && r() < pCombo;
    var gap;
    if (combo) {
      var moeglich = ["stein+stein", "stamm+duck", "niedrig+stein", "grube+duck", "duck+stein"];
      if (meter >= 190) moeglich.push("walze+duck");
      if (meter >= 300) moeglich.push("grube+stein");
      if (meter >= 380) {
        moeglich.push("pendel+stein");
        if (d > 0.28) moeglich.push("stein+duck+stein");
      }
      var id = moeglich[Math.floor(r() * moeglich.length)];
      var a1 = hinzu, a2, a3, o1, o2, o3;
      if (id === "stein+stein") {
        o1 = hinzu("stein", 0);
        o2 = hinzu("stein", ab("stein", "stein", 1.02 * speed));
        sprungBogen(o1, speed, muenze);
        if (r() < 0.55) sprungBogen(o2, speed, muenze);
      } else if (id === "stamm+duck") {
        o1 = hinzu("stamm", 0);
        o2 = hinzu("duck", ab("stamm", "duck", 1.05 * speed));
        sprungBogen(o1, speed, muenze); tiefeReihe(o2, muenze);
      } else if (id === "niedrig+stein") {
        o1 = hinzu("niedrig", 0);
        o2 = hinzu("stein", ab("niedrig", "stein", 0.98 * speed));
        sprungBogen(o1, speed, muenze);
      } else if (id === "grube+duck") {
        o1 = hinzu("grube", 0);
        o2 = hinzu("duck", o1.w + 0.95 * speed);
        grubenBogen(o1, speed, muenze); tiefeReihe(o2, muenze);
      } else if (id === "duck+stein") {
        o1 = hinzu("duck", 0);
        o2 = hinzu("stein", ab("duck", "stein", 0.98 * speed));
        tiefeReihe(o1, muenze); sprungBogen(o2, speed, muenze);
      } else if (id === "walze+duck") {
        o1 = hinzu("walze", 0);
        o2 = hinzu("duck", ab("walze", "duck", 1.10 * speed));
        sprungBogen(o1, speed, muenze); tiefeReihe(o2, muenze);
      } else if (id === "grube+stein") {
        o1 = hinzu("grube", 0);
        o2 = hinzu("stein", o1.w + 1.0 * speed);
        grubenBogen(o1, speed, muenze); sprungBogen(o2, speed, muenze);
      } else if (id === "pendel+stein") {
        o1 = hinzu("pendel", 0);
        o2 = hinzu("stein", ab("pendel", "stein", 1.0 * speed));
        tiefeReihe(o1, muenze); sprungBogen(o2, speed, muenze);
      } else {
        o1 = hinzu("stein", 0);
        o2 = hinzu("duck", ab("stein", "duck", 1.0 * speed));
        o3 = hinzu("stein", (o2.x - o1.x) + ab("duck", "stein", 1.0 * speed));
        sprungBogen(o1, speed, muenze); tiefeReihe(o2, muenze);
      }
      gap = 1.95 - 0.72 * d + r() * 0.22;
      if (gap < 1.05) gap = 1.05;
      var laengeC = ende();
    } else {
      var typen = ["stein", "stamm", "niedrig", "grube", "duck"];
      if (meter >= 190) typen.push("walze");
      if (meter >= 380) typen.push("pendel");
      var art = typen[Math.floor(r() * typen.length)];
      var oe = hinzu(art, 0);
      if (art === "grube") grubenBogen(oe, speed, muenze);
      else if (art === "duck" || art === "pendel") tiefeReihe(oe, muenze);
      else {
        sprungBogen(oe, speed, muenze);
        // Sprungserie: drei Münzen hinter dem Hindernis, die eine zweite Runde in der Luft belohnen.
        if (meter > 120 && r() < 0.38) {
          var mx = oe.x + oe.w + 0.42 * speed;
          muenze(mx, 62); muenze(mx + 35, 104); muenze(mx + 70, 62);
          // diese drei liegen innerhalb des Abstands und werden als Sprungserie gesammelt
        }
      }
      gap = 2.08 - 0.82 * d + r() * 0.28;
      if (gap < 1.12) gap = 1.12;
    }

    var laenge = ende();
    var endeX = startX + laenge;
    // --- Besondere Sammelobjekte und gelegentliche Power-ups im Abstand.
    var powerupGemacht = false;
    if (k.powerups === undefined) k.powerups = 0;
    if (nr >= 7 && nr % 8 === 7) {
      var pArt = (k.powerups % 2 === 0) ? "schild" : "magnet";
      k.powerups++;
      k.extra({ art: pArt, x: endeX + 0.52 * speed, h: 58 });
      powerupGemacht = true;
    } else if (nr >= 3 && nr % 4 === 3) {
      k.extra({ art: "goldgecko", x: endeX + 0.42 * speed, h: 106 });
    }
    ausgeben();
    return startX + laenge + gap * speed;
  }

  function liveGenerieren(alle) {
    if (!S.gen) return;
    var ziel = S.weltX + 1500;
    var schutz = 0;
    while (S.gen.nextX < ziel && schutz++ < 40) {
      S.gen.nextX = erzeugeMuster(S.gen, S.gen.nextX);
    }
  }
  function streckeBauen(seed, bisMeter) {
    var bis = clamp(zahlOder(bisMeter, 300), 20, 4000);
    var k = {
      rng: rngBauen(seed), nr: 0, powerups: 0,
      hindernisse: [], muenzen: [], extras: [],
      obj: function (o) { k.hindernisse.push({ meter: rund(o.x / PX_PER_M, 1), art: o.art, breite: o.w }); },
      muenze: function (c) { k.muenzen.push({ meter: rund(c.x / PX_PER_M, 1), hoehe: c.h, art: c.art }); },
      extra: function (c) { k.extras.push({ meter: rund(c.x / PX_PER_M, 1), hoehe: c.h, art: c.art }); }
    };
    var x = START_X, schutz = 0;
    while (x / PX_PER_M < bis && schutz++ < 600) x = erzeugeMuster(k, x);
    return k;
  }

  /* ------------------------------------------------------------ Zustand */
  var dom = {};
  var canvas = null, ctx = null;
  var bereit = false, loeseBereit = null;
  var bereitVersprechen = new Promise(function (auf) { loeseBereit = auf; });
  var zuletztFrame = 0, letzteHudZeit = 0, letzterSync = 0, letzterCountdownWert = -1;
  var bannerBis = 0, toastBis = 0, letzteAufgebenFrage = 0;
  var letzterBiomName = "";
  var audio = { ctx: null, master: null, musikGain: null, sfxGain: null, next: 0, step: 0, musikZiel: -1 };
  var touchFaehig = false;
  var geistLaeuft = null;

  function partnerLeer() {
    return {
      name: "", distanz: 0, muenzen: 0, punkte: 0, h: 0, vy: 0, ducken: false,
      lebt: true, fertig: false, stil: "normal", zeit: 0, seq: 0, aktualisiert: 0, todesArt: ""
    };
  }
  function onlineLeer() {
    return {
      aktiv: false, status: "", seed: 0, startAt: 0, eigeneId: "", eigeneName: "",
      partnerId: "", partnerName: "", rolle: "", du: "",
      partner: partnerLeer(),
      partnerNetz: null, partnerPuffer: [], partnerAnzeigeBereit: false,
      partnerZielD: 0, partnerZielH: 0,
      partnerTotGemeldet: false, partnerTotAt: 0, partnerTodesArt: "", partnerSpin: 0,
      partnerInLuft: false, partnerSprungBis: 0, partnerLandungBis: 0,
      sendeSeq: 0,
      ergebnis: null, totGemeldet: false, endeFuerSeed: 0, clockOffset: 0, lobbyText: ""
    };
  }

  var S = {
    phase: "start", pausiert: false, laeuft: false,
    zeit: 0, distanz: 0, weltX: 0, temp: SPEED_START, muenzen: 0, punkte: 0,
    h: 0, vy: 0, onGround: true, sprungPuffer: 0, coyote: 0,
    duckTastatur: false, duckTouch: false, duckHeld: false, duckSperre: false, ducking: false,
    schild: false, magnet: 0, unverwundbar: 0, schutzBonus: 0,
    lebt: true, todesArt: "", todHindernis: "", todesTimer: 0, todVy: 0, todFall: 0, todSpin: 0,
    seed: 1, gen: null,
    hindernisse: [], muenzenListe: [], partikel: [], shake: 0,
    laufTrace: [], geistTrace: [], geistAktiv: false, geistIdx: 0, naechsterTrace: 0,
    rekord: rekordLaden(), geistRekord: { distanz: 0, muenzen: 0, punkte: 0 },
    optionen: optionenLaden(), stil: "normal", ergebnis: null, endeGemeldet: false,
    statistik: { spruenge: 0, ducken: 0, muenzen: 0, goldgeckos: 0, schild: 0, magnet: 0, treffer: 0 },
    online: onlineLeer(), countdownBis: 0, countdownLetzterText: "",
    biome: GRAFIK.biomeInfo(0), attractZeit: 0, attractDistanz: 0, qualitaet: 1,
    bildFenster: { n: 0, summe: 0 }, slider: 0
  };

  function liveKontextBauen(seed) {
    var k = {
      rng: rngBauen(seed), nr: 0, nextX: START_X, powerups: 0,
      obj: function (o) {
        if (S.gen === k && o.x + o.w > S.weltX - 560) S.hindernisse.push(o);
      },
      muenze: function (c) {
        if (S.gen !== k || c.x <= S.weltX - 560) return;
        S.muenzenListe.push({ art: "muenze", x: c.x, h: c.h, wert: 1, genommen: false, phase: c.x * 0.013 });
      },
      extra: function (c) {
        if (S.gen !== k || c.x <= S.weltX - 560) return;
        S.muenzenListe.push({
          art: c.art, x: c.x, h: c.h, wert: c.art === "goldgecko" ? 5 : 0,
          genommen: false, phase: c.x * 0.017
        });
      }
    };
    return k;
  }

  function laufZuruecksetzen(seed) {
    S.phase = "start"; S.pausiert = false; S.laeuft = false;
    S.zeit = 0; S.distanz = 0; S.weltX = 0; S.temp = SPEED_START; S.muenzen = 0; S.punkte = 0;
    S.h = 0; S.vy = 0; S.onGround = true; S.sprungPuffer = 0; S.coyote = 0;
    S.duckTastatur = false; S.duckTouch = false; S.duckHeld = false; S.duckSperre = false; S.ducking = false;
    S.schild = false; S.magnet = 0; S.unverwundbar = 0; S.schutzBonus = 0;
    S.lebt = true; S.todesArt = ""; S.todHindernis = ""; S.todesTimer = 0; S.todVy = 0; S.todFall = 0; S.todSpin = 0;
    S.hindernisse = []; S.muenzenListe = []; S.partikel = []; S.shake = 0;
    S.laufTrace = []; S.geistTrace = []; S.geistAktiv = false; S.geistIdx = 0; S.naechsterTrace = 0;
    geistLaeuft = null;
    S.ergebnis = null; S.endeGemeldet = false;
    letzterBiomName = "";
    S.statistik = { spruenge: 0, ducken: 0, muenzen: 0, goldgeckos: 0, schild: 0, magnet: 0, treffer: 0 };
    S.seed = (Number(seed) >>> 0) || 1;
    S.gen = liveKontextBauen(S.seed);
    S.countdownBis = 0; S.countdownLetzterText = "";
    letzterSync = 0; letzterCountdownWert = -1;
  }

  function soloSeed() {
    var s = ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    return s || 1;
  }

  /* ------------------------------------------------------------------ Ton */
  function audioKontextStarten() {
    if (audio.ctx) {
      if (audio.ctx.state === "suspended") { try { audio.ctx.resume(); } catch (e) { /* egal */ } }
      return audio.ctx;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      var c = new AC();
      audio.ctx = c;
      audio.master = c.createGain(); audio.master.gain.value = 0.55; audio.master.connect(c.destination);
      audio.musikGain = c.createGain(); audio.musikGain.gain.value = 0; audio.musikGain.connect(audio.master);
      audio.sfxGain = c.createGain(); audio.sfxGain.gain.value = 1; audio.sfxGain.connect(audio.master);
      audio.next = c.currentTime + 0.1; audio.step = 0; audio.musikZiel = -1;
      return c;
    } catch (e) { audio.ctx = null; return null; }
  }
  function tonFrequenz(t, f1, f2, dauer, typ, laut, verzoegerung) {
    var c = audio.ctx; if (!c) return;
    var start = t + (verzoegerung || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = !typ || typ === "sine" ? "sine" : "triangle";
    o.frequency.setValueAtTime(Math.max(20, f1), start);
    if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dauer);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut || 0.15), start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
    o.connect(g); g.connect(audio.sfxGain);
    o.start(start); o.stop(start + dauer + 0.02);
  }
  function ton(name) {
    if (!S.optionen.ton) return;
    var c = audio.ctx; if (!c || c.state !== "running") return;
    var t = c.currentTime;
    if (name === "start") { tonFrequenz(t, 392, 392, 0.09, "triangle", 0.16); tonFrequenz(t, 587, 587, 0.14, "triangle", 0.16, 0.09); }
    else if (name === "sprung") tonFrequenz(t, 300, 660, 0.14, "triangle", 0.17);
    else if (name === "land") tonFrequenz(t, 150, 80, 0.08, "sine", 0.12);
    else if (name === "rutsch") tonFrequenz(t, 280, 120, 0.1, "sawtooth", 0.05);
    else if (name === "muenze") { tonFrequenz(t, 1040, 1040, 0.06, "sine", 0.13); tonFrequenz(t, 1480, 1480, 0.09, "sine", 0.13, 0.055); }
    else if (name === "gold") { tonFrequenz(t, 880, 880, 0.08, "triangle", 0.15); tonFrequenz(t, 1175, 1175, 0.08, "triangle", 0.15, 0.07); tonFrequenz(t, 1568, 1568, 0.14, "triangle", 0.16, 0.14); }
    else if (name === "schild") { tonFrequenz(t, 520, 1040, 0.24, "sine", 0.18); tonFrequenz(t, 780, 780, 0.22, "triangle", 0.11, 0.04); }
    else if (name === "magnet") { tonFrequenz(t, 392, 392, 0.08, "triangle", 0.14); tonFrequenz(t, 523, 523, 0.08, "triangle", 0.14, 0.07); tonFrequenz(t, 659, 659, 0.12, "triangle", 0.15, 0.14); }
    else if (name === "power") { tonFrequenz(t, 523, 523, 0.07, "square", 0.1); tonFrequenz(t, 659, 659, 0.07, "square", 0.1, 0.06); tonFrequenz(t, 784, 784, 0.07, "square", 0.1, 0.12); tonFrequenz(t, 1047, 1047, 0.14, "square", 0.11, 0.18); }
    else if (name === "treffer") { tonFrequenz(t, 190, 55, 0.34, "sawtooth", 0.2); tonFrequenz(t, 95, 45, 0.28, "square", 0.1, 0.02); }
    else if (name === "spielende") { tonFrequenz(t, 392, 392, 0.13, "triangle", 0.15); tonFrequenz(t, 311, 311, 0.13, "triangle", 0.15, 0.13); tonFrequenz(t, 247, 247, 0.13, "triangle", 0.15, 0.26); tonFrequenz(t, 196, 175, 0.3, "triangle", 0.16, 0.39); }
    else if (name === "sieg") { tonFrequenz(t, 523, 523, 0.1, "square", 0.1); tonFrequenz(t, 659, 659, 0.1, "square", 0.1, 0.1); tonFrequenz(t, 784, 784, 0.1, "square", 0.1, 0.2); tonFrequenz(t, 1047, 1047, 0.26, "square", 0.12, 0.3); }
    else if (name === "tick") tonFrequenz(t, 520, 520, 0.06, "square", 0.08);
    else tonFrequenz(t, 660, 660, 0.04, "sine", 0.08);
  }
  var MELODIEN = [
    [0, 2, 4, 7, 4, 2, 4, 2, 0, 2, 4, 9, 7, 4, 2, 0],
    [0, 3, 5, 7, 5, 3, 5, 7, 0, 3, 7, 10, 7, 5, 3, 0],
    [0, 2, 3, 7, 10, 7, 3, 2, 0, 2, 5, 12, 10, 7, 5, 2],
    [0, 4, 7, 11, 7, 4, 2, 4, 0, 4, 9, 12, 11, 7, 4, 0]
  ];
  var MUSIK_GRUND = [196.0, 174.61, 146.83, 220.0];
  function musikPflegen() {
    var c = audio.ctx; if (!c) return;
    var soll = S.optionen.musik && S.phase === "spiel" && !S.pausiert;
    if (c.state !== "running") return;
    var ziel = soll ? 0.5 : 0;
    if (audio.musikZiel !== ziel) {
      audio.musikZiel = ziel;
      try { audio.musikGain.gain.setTargetAtTime(ziel, c.currentTime, 0.14); } catch (e) {}
    }
    if (!soll) { audio.next = Math.max(audio.next, c.currentTime + 0.05); return; }
    if (audio.next < c.currentTime - 0.4) audio.next = c.currentTime + 0.05;
    var schritt = 0.2;
    var biom = S.biome && S.biome.index !== undefined ? S.biome.index : 0;
    var noten = MELODIEN[biom % MELODIEN.length];
    var grund = MUSIK_GRUND[biom % MUSIK_GRUND.length];
    var sicher = 0;
    while (audio.next < c.currentTime + 0.35 && sicher++ < 8) {
      var st = audio.step;
      var note = noten[st % noten.length];
      var f = grund * Math.pow(2, note / 12);
      var start = audio.next;
      var o = c.createOscillator(), g = c.createGain();
      o.type = "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.13, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + schritt * 1.35);
      o.connect(g); g.connect(audio.musikGain); o.start(start); o.stop(start + schritt * 1.5);
      if (st % 4 === 0) {
        var b = c.createOscillator(), bg = c.createGain();
        b.type = "sine"; b.frequency.value = grund / 2;
        bg.gain.setValueAtTime(0.0001, start);
        bg.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
        b.connect(bg); bg.connect(audio.musikGain); b.start(start); b.stop(start + 0.5);
        // leiser Takt
        var h = c.createOscillator(), hg = c.createGain();
        h.type = "square"; h.frequency.value = grund * 4;
        hg.gain.setValueAtTime(0.0001, start + schritt * 0.5);
        hg.gain.exponentialRampToValueAtTime(0.025, start + schritt * 0.5 + 0.01);
        hg.gain.exponentialRampToValueAtTime(0.0001, start + schritt * 0.5 + 0.06);
        h.connect(hg); hg.connect(audio.musikGain); h.start(start + schritt * 0.5); h.stop(start + schritt * 0.5 + 0.08);
      }
      audio.step++;
      audio.next += schritt;
    }
  }

  /* ---------------------------------------------------------- Oberfläche */
  function punkteBerechnen() { return Math.floor(S.distanz) + S.muenzen * 10; }

  function alleOverlaysAus() {
    dom.start.hidden = true; dom.lobby.hidden = true; dom.pause.hidden = true;
    dom.ergebnis.hidden = true; dom.onlineWeg.hidden = true;
  }
  function optionKnopfSetzen(el, name, an) {
    if (!el) return;
    el.textContent = name + ": " + (an ? "An" : "Aus");
    el.setAttribute("aria-pressed", an ? "true" : "false");
  }
  function startUIAktualisieren() {
    dom.startRekord.textContent = Math.floor(S.rekord.distanz) + " m";
    dom.startRekordMuenzen.textContent = S.rekord.muenzen + (S.rekord.muenzen === 1 ? " Münze" : " Münzen");
    optionKnopfSetzen(dom.geistKnopf, "Rekord-Geist", S.optionen.rekordGeist);
    optionKnopfSetzen(dom.soundKnopf, "Ton", S.optionen.ton);
    optionKnopfSetzen(dom.musikKnopf, "Musik", S.optionen.musik);
  }
  function zeigeStart() {
    alleEingabenLoeschen();
    S.online = onlineLeer();
    laufZuruecksetzen(soloSeed());
    S.phase = "start"; S.laeuft = false; S.pausiert = false;
    alleOverlaysAus();
    dom.start.hidden = false; dom.hud.hidden = true; dom.gegner.hidden = true;
    dom.countdown.hidden = true; dom.banner.hidden = true;
    dom.pauseKnopf.hidden = true; dom.aufgebenKnopf.hidden = true; dom.aufgebenKnopf.textContent = "Aufgeben";
    dom.lobbyStartKnopf.disabled = false; dom.lobbyStartKnopf.textContent = "RENNEN STARTEN";
    startUIAktualisieren();
    updateSichtbarkeit();
    melde("Startbildschirm");
  }
  function updateSichtbarkeit() {
    if (!dom.touch) return;
    var imLauf = S.phase === "spiel" || S.phase === "countdown" || S.phase === "tot";
    dom.touch.hidden = !(touchFaehig && imLauf);
    document.body.classList.toggle("gr-touch-an", touchFaehig);
    document.body.classList.toggle("gr-laeuft", S.phase === "spiel" || S.phase === "countdown");
    dom.pauseKnopf.hidden = !(S.phase === "spiel" && !S.online.aktiv);
    var onlineLauf = S.online.aktiv && (S.phase === "spiel" || S.phase === "countdown");
    dom.aufgebenKnopf.hidden = !onlineLauf;
    if (!onlineLauf) dom.aufgebenKnopf.textContent = "Aufgeben";
    dom.hud.hidden = S.phase === "start" || S.phase === "lobby";
    if (!(S.online.aktiv && (S.phase === "spiel" || S.phase === "countdown" || S.phase === "tot"))) dom.gegner.hidden = true;
  }
  function zeigeBanner(text, dauer) {
    if (!dom.banner) return;
    dom.banner.textContent = text;
    dom.banner.hidden = false;
    try { dom.banner.style.animation = "none"; void dom.banner.offsetWidth; dom.banner.style.animation = ""; } catch (e) {}
    bannerBis = Date.now() + (dauer || 1.2) * 1000;
  }
  function zeigeToast(text, dauer) {
    if (!dom.toast) return;
    dom.toast.textContent = text;
    dom.toast.hidden = false;
    toastBis = Date.now() + (dauer || 2.2) * 1000;
  }

  function alleEingabenLoeschen() {
    S.duckTastatur = false; S.duckTouch = false; S.duckHeld = false; S.duckSperre = false; S.ducking = false;
    if (dom.touchSprung) dom.touchSprung.classList.remove("gedrueckt");
    if (dom.touchDuck) dom.touchDuck.classList.remove("gedrueckt");
  }
  function pausieren() {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert || S.online.aktiv) return false;
    S.pausiert = true; S.phase = "pause";
    alleEingabenLoeschen();
    dom.pause.hidden = false; dom.pauseKnopf.hidden = true; dom.touch.hidden = true;
    document.body.classList.remove("gr-laeuft");
    emit("pausiert", { tick: Math.round(S.zeit * 60) });
    updateSichtbarkeit();
    return true;
  }
  function fortsetzen() {
    if (S.phase !== "pause" || !S.pausiert) return false;
    S.pausiert = false; S.phase = "spiel"; zuletztFrame = 0;
    dom.pause.hidden = true;
    emit("weiter", { tick: Math.round(S.zeit * 60) });
    updateSichtbarkeit();
    try { if (canvas) canvas.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  function lobbyPaar(name, unter, klasse) {
    var d = document.createElement("div");
    d.className = "gr-lobby-paar " + klasse;
    var b = document.createElement("b"); b.textContent = name;
    var s = document.createElement("span"); s.textContent = unter;
    d.appendChild(b); d.appendChild(s);
    return d;
  }
  function lobbyAktualisieren() {
    if (!dom.lobby) return;
    var o = S.online;
    var ichName = o.eigeneName || "Du";
    var gegnerName = o.partnerName || "Wartet auf Mitspieler …";
    dom.lobbyPaare.innerHTML = "";
    var ichRolle = o.rolle === "host" ? "Gastgeber" : (o.rolle === "guest" ? "Herausforderer" : "Du");
    dom.lobbyPaare.appendChild(lobbyPaar(ichName, ichRolle + " · " + STIL_TEXTE[stilNormalisieren(S.stil)], "ich"));
    var vs = document.createElement("span"); vs.className = "gr-lobby-vs"; vs.textContent = "VS";
    dom.lobbyPaare.appendChild(vs);
    var gegnerUnter = "Gegner" + (o.partnerId ? " · " + STIL_TEXTE[stilNormalisieren(o.partner.stil)] : "");
    dom.lobbyPaare.appendChild(lobbyPaar(gegnerName, gegnerUnter, "gegner"));
    var bereit = !!(o.partnerId);
    if (o.rolle === "host") {
      dom.lobbyText.textContent = bereit ? "Beide Geckos sind da. Starte das Rennen, sobald du bereit bist." : "Warte auf einen Mitspieler …";
      dom.lobbyStartKnopf.hidden = !bereit;
      dom.lobbyStartKnopf.disabled = !bereit || !!o.startVersucht;
      dom.lobbyStartKnopf.textContent = o.startVersucht ? "STARTE …" : "RENNEN STARTEN";
    } else {
      dom.lobbyText.textContent = bereit ? "Warte auf den Start des Gastgebers …" : "Verbinde mit dem Tisch …";
      dom.lobbyStartKnopf.hidden = true;
    }
    dom.lobbyHinweis.textContent = "Beide laufen auf derselben Strecke. Wer zuerst scheitert, verliert. Bei fast gleichzeitigem Scheitern entscheidet die Distanz, bei Gleichstand die Münzen.";
  }
  function lobbyAnzeigen() {
    alleOverlaysAus();
    dom.lobby.hidden = false; dom.hud.hidden = true; dom.gegner.hidden = true;
    dom.countdown.hidden = true; dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true; dom.aufgebenKnopf.hidden = true;
    lobbyAktualisieren();
    updateSichtbarkeit();
  }

  function wertKachel(label, wert, klasse) {
    var d = document.createElement("div");
    d.className = "gr-wert" + (klasse ? " " + klasse : "");
    var s = document.createElement("span"); s.textContent = label;
    var b = document.createElement("b"); b.textContent = wert;
    d.appendChild(s); d.appendChild(b);
    return d;
  }
  function zeigeErgebnis(e) {
    if (!dom.ergebnis) return;
    S.ergebnis = e;
    dom.ergebnisMarke.textContent = e.marke || "GAME OVER";
    dom.ergebnisTitel.textContent = e.titel || "Guter Lauf!";
    dom.ergebnisText.textContent = e.text || "";
    dom.ergebnisWerte.innerHTML = "";
    var d = Math.floor(e.distanz || 0);
    var m = Math.floor(e.muenzen || 0);
    var p = Math.floor(e.punkte || 0);
    if (e.online && e.gegner) {
      dom.ergebnisWerte.appendChild(wertKachel("Deine Distanz", d + " m", e.grund === "gewonnen" ? "positiv" : (e.grund === "verloren" ? "negativ" : "")));
      dom.ergebnisWerte.appendChild(wertKachel("Deine Münzen", String(m)));
      dom.ergebnisWerte.appendChild(wertKachel("Gegner: " + e.gegner.name, Math.floor(e.gegner.distanz || 0) + " m"));
      dom.ergebnisWerte.appendChild(wertKachel("Münzen Gegner", String(Math.floor(e.gegner.muenzen || 0))));
      if (e.gegner.distanz === undefined) {
        dom.ergebnisWerte.appendChild(wertKachel("Punkte", String(p)));
      }
    } else {
      dom.ergebnisWerte.appendChild(wertKachel("Distanz", d + " m", e.neuerRekord ? "positiv" : ""));
      dom.ergebnisWerte.appendChild(wertKachel("Münzen", String(m)));
      dom.ergebnisWerte.appendChild(wertKachel("Punkte", String(p)));
      dom.ergebnisWerte.appendChild(wertKachel("Rekord", Math.floor(S.rekord.distanz) + " m", e.neuerRekord ? "positiv" : ""));
    }
    dom.ergebnisWarten.hidden = e.grund !== "ausstehend";
    dom.ergebnisNochmal.disabled = e.grund === "ausstehend";
    dom.ergebnisNochmal.textContent = e.online ? "REVANCHE" : "NOCHMAL";
    dom.ergebnisZweit.textContent = e.online ? "ZUM CHAT" : "ZUR AUSWAHL";
    alleOverlaysAus();
    dom.ergebnis.hidden = false;
    dom.touch.hidden = true;
    document.body.classList.remove("gr-laeuft");
    dom.pauseKnopf.hidden = true; dom.aufgebenKnopf.hidden = true;
    dom.gegner.hidden = true;
    dom.countdown.hidden = true;
    updateSichtbarkeit();
    dom.ergebnis.hidden = false;
    try { dom.ergebnisNochmal.focus({ preventScroll: true }); } catch (err) {}
  }

  function hudAktualisieren() {
    if (!dom.hud) return;
    dom.hudDistanz.textContent = Math.floor(S.distanz) + " m";
    dom.hudMuenzen.textContent = String(S.muenzen);
    dom.hudPunkte.textContent = punkteBerechnen() + " P";
    dom.hudBiom.textContent = S.biome ? S.biome.name : "Wald";
    dom.hudRekord.textContent = S.online.aktiv ? (S.online.partnerName ? "gegen " + S.online.partnerName : "Online-Rennen") : "Rekord " + Math.floor(S.rekord.distanz) + " m";
    dom.hudSchild.hidden = !S.schild;
    dom.hudMagnet.hidden = !(S.magnet > 0);
    if (S.magnet > 0) dom.hudMagnet.textContent = "Magnet " + Math.ceil(S.magnet) + " s";
    var on = S.online.aktiv && (S.phase === "spiel" || S.phase === "countdown" || S.phase === "tot" || S.phase === "pause");
    dom.gegner.hidden = !on;
    if (on) {
      var p = S.online.partner || {};
      var totPartner = !!(p.fertig || p.lebt === false);
      var gap = (p.distanz || 0) - S.distanz;
      var abstand;
      if (S.phase === "countdown") abstand = "0 m";
      else if (gap > 0.5) abstand = "+" + Math.round(gap) + " m vor";
      else if (gap < -0.5) abstand = "-" + Math.round(-gap) + " m zurück";
      else abstand = "0 m · gleichauf";
      dom.gegnerName.textContent = S.online.partnerName || "Gegner";
      dom.gegnerWert.textContent = Math.floor(p.distanz || 0) + " m · " + (p.muenzen || 0) + " Münzen";
      if (dom.gegnerAbstand) dom.gegnerAbstand.textContent = abstand;
      var status = partnerAktionText();
      if (!status) status = gap > 0.5 ? "vorn" : (gap < -0.5 ? "hinter dir" : "gleichauf");
      dom.gegnerStatus.textContent = status;
      dom.gegner.classList.toggle("gestorben", totPartner);
      dom.gegner.classList.toggle("fuehrt", !totPartner && gap > 0.5);
    }
    if (dom.banner && !dom.banner.hidden && Date.now() > bannerBis) dom.banner.hidden = true;
    if (dom.toast && !dom.toast.hidden && Date.now() > toastBis) dom.toast.hidden = true;
  }

  function onlineUhrJetzt() { return Date.now() + (S.online.clockOffset || 0); }

  /* ------------------------------------------------------------- Eingaben */
  function sprungJetzt() {
    if (!S.lebt || S.phase !== "spiel") return;
    S.onGround = false; S.vy = SPRUNG_V; S.h = 0.2; S.sprungPuffer = 0; S.sprungPuffer = 0;
    S.ducking = false;
    S.duckSperre = false;
    S.statistik.spruenge++;
    staubWolke(PLAYER_X, BODEN, 5);
    ton("sprung");
  }
  function sprungAktion() {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert || !S.lebt) return false;
    S.sprungPuffer = 0.14;
    if (S.onGround && S.h <= 0.01) sprungJetzt();
    return true;
  }
  function setzeDuck(quelle, an) {
    if (quelle === "tastatur") S.duckTastatur = !!an;
    else S.duckTouch = !!an;
    var vorher = S.duckHeld;
    S.duckHeld = S.duckTastatur || S.duckTouch;
    if (!S.duckHeld) S.duckSperre = false;
    if (S.phase === "spiel" && S.onGround) S.ducking = !!(S.duckHeld && S.h <= 0.01);
    if (S.duckHeld && !vorher && S.phase === "spiel" && S.onGround && S.lebt) {
      S.statistik.ducken++;
      staubWolke(PLAYER_X - 18, BODEN, 4);
      ton("rutsch");
    }
  }
  function bindeTouchKnopf(el, runter, hoch) {
    if (!el) return;
    var zeiger = {};
    var anzahl = 0;
    function start(e) {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (zeiger[e.pointerId]) return;
      zeiger[e.pointerId] = true; anzahl++;
      if (anzahl === 1) { el.classList.add("gedrueckt"); runter(e); }
    }
    function ende(e) {
      if (!zeiger[e.pointerId]) return;
      delete zeiger[e.pointerId]; anzahl--;
      if (anzahl <= 0) { anzahl = 0; el.classList.remove("gedrueckt"); hoch(e); }
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", ende);
    el.addEventListener("pointercancel", ende);
    el.addEventListener("lostpointercapture", ende);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  function aufgebenKlick() {
    if (!S.online.aktiv || !(S.phase === "spiel" || S.phase === "countdown")) return;
    var jetzt = Date.now();
    if (jetzt - letzteAufgebenFrage > 2600) {
      letzteAufgebenFrage = jetzt;
      dom.aufgebenKnopf.textContent = "Wirklich aufgeben?";
      setTimeout(function () {
        if (S.phase === "spiel" || S.phase === "countdown") dom.aufgebenKnopf.textContent = "Aufgeben";
      }, 2600);
      return;
    }
    letzteAufgebenFrage = 0;
    dom.aufgebenKnopf.hidden = true;
    ton("klick");
    emit("onlineAufgeben", {});
  }
  function nochmalKlick() {
    if (S.online.aktiv) {
      if (S.phase !== "ergebnis" || (S.ergebnis && S.ergebnis.grund === "ausstehend")) return;
      dom.ergebnisNochmal.disabled = true;
      dom.ergebnisNochmal.textContent = "STARTE …";
      ton("klick");
      emit("onlineNochmal", {});
      setTimeout(function () {
        if (S.phase === "ergebnis" && S.ergebnis && S.ergebnis.grund !== "ausstehend") {
          dom.ergebnisNochmal.disabled = false;
          dom.ergebnisNochmal.textContent = "REVANCHE";
        }
      }, 4000);
      return;
    }
    ton("klick");
    starteSolo();
  }
  function lobbyStartKlick() {
    if (!S.online.aktiv || S.phase !== "lobby") return;
    if (S.online.rolle !== "host" || !S.online.partnerId) return;
    S.online.startVersucht = true;
    dom.lobbyStartKnopf.disabled = true;
    dom.lobbyStartKnopf.textContent = "STARTE …";
    ton("klick");
    emit("onlineStarten", {});
    setTimeout(function () {
      if (S.phase === "lobby") {
        S.online.startVersucht = false;
        lobbyAktualisieren();
      }
    }, 4500);
  }

  function bindeEingaben() {
    window.addEventListener("pointerdown", function () { audioKontextStarten(); }, { passive: true });
    window.addEventListener("keydown", function (e) {
      var ziel = (e.target && e.target.tagName) || "";
      if (ziel === "INPUT" || ziel === "TEXTAREA" || ziel === "SELECT") return;
      var code = e.code || "";
      var k = e.key || "";
      if (code === "" && (k === " " || k === "Spacebar")) code = "Space";
      var springen = code === "Space" || code === "ArrowUp" || code === "KeyW";
      var ducken = code === "ArrowDown" || code === "KeyS";
      if (springen && (S.phase === "spiel" || S.phase === "countdown")) {
        e.preventDefault();
        if (!e.repeat) sprungAktion();
        return;
      }
      if (ducken && (S.phase === "spiel" || S.phase === "countdown")) {
        e.preventDefault();
        if (!e.repeat) setzeDuck("tastatur", true);
        return;
      }
      if ((code === "KeyP" || k === "p" || k === "P" || k === "Escape") && !e.repeat) {
        if (S.phase === "spiel" && !S.online.aktiv) { e.preventDefault(); pausieren(); return; }
        if (S.phase === "pause") { e.preventDefault(); fortsetzen(); return; }
        if (S.phase === "spiel" && S.online.aktiv && (k === "p" || k === "P" || k === "Escape")) {
          zeigeToast("Im Rennen nicht pausierbar – Aufgeben über den Knopf oben.", 1.8);
        }
      }
    });
    window.addEventListener("keyup", function (e) {
      var code = e.code || "";
      if (code === "ArrowDown" || code === "KeyS") setzeDuck("tastatur", false);
    });
    window.addEventListener("blur", function () { alleEingabenLoeschen(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        alleEingabenLoeschen();
        if (S.phase === "spiel" && !S.online.aktiv && !S.pausiert) pausieren();
      }
    });
    document.addEventListener("contextmenu", function (e) {
      if (dom.rahmen && dom.rahmen.contains(e.target)) e.preventDefault();
    });

    if (dom.startKnopf) dom.startKnopf.addEventListener("click", function () {
      audioKontextStarten(); ton("klick"); starteSolo(); try { dom.startKnopf.blur(); } catch (e) {}
    });
    var stilKnoepfe = document.querySelectorAll("[data-gr-stil-wert]");
    for (var si = 0; si < stilKnoepfe.length; si++) {
      (function (el) {
        el.addEventListener("click", function () {
          audioKontextStarten();
          stilWaehlen(el.getAttribute("data-gr-stil-wert"));
          try { el.blur(); } catch (e) {}
        });
      })(stilKnoepfe[si]);
    }
    if (dom.geistKnopf) dom.geistKnopf.addEventListener("click", function () {
      S.optionen.rekordGeist = !S.optionen.rekordGeist; optionenSpeichern(); startUIAktualisieren(); ton("klick");
      try { dom.geistKnopf.blur(); } catch (e) {}
    });
    if (dom.soundKnopf) dom.soundKnopf.addEventListener("click", function () {
      S.optionen.ton = !S.optionen.ton; optionenSpeichern(); startUIAktualisieren();
      if (S.optionen.ton) { audioKontextStarten(); ton("klick"); }
      try { dom.soundKnopf.blur(); } catch (e) {}
    });
    if (dom.musikKnopf) dom.musikKnopf.addEventListener("click", function () {
      S.optionen.musik = !S.optionen.musik; optionenSpeichern(); startUIAktualisieren();
      if (S.optionen.musik) { audioKontextStarten(); ton("klick"); }
      try { dom.musikKnopf.blur(); } catch (e) {}
    });
    if (dom.pauseKnopf) dom.pauseKnopf.addEventListener("click", function () { pausieren(); try { dom.pauseKnopf.blur(); } catch (e) {} });
    if (dom.aufgebenKnopf) dom.aufgebenKnopf.addEventListener("click", function () { aufgebenKlick(); try { dom.aufgebenKnopf.blur(); } catch (e) {} });
    if (dom.weiterKnopf) dom.weiterKnopf.addEventListener("click", function () { fortsetzen(); });
    if (dom.pauseNeustart) dom.pauseNeustart.addEventListener("click", function () { starteSolo(); });
    if (dom.pauseStart) dom.pauseStart.addEventListener("click", function () { zeigeStart(); });
    if (dom.lobbyStartKnopf) dom.lobbyStartKnopf.addEventListener("click", function () { lobbyStartKlick(); try { dom.lobbyStartKnopf.blur(); } catch (e) {} });
    if (dom.lobbyVerlassen) dom.lobbyVerlassen.addEventListener("click", function () { ton("klick"); emit("onlineVerlassen", {}); });
    if (dom.ergebnisNochmal) dom.ergebnisNochmal.addEventListener("click", function () { nochmalKlick(); try { dom.ergebnisNochmal.blur(); } catch (e) {} });
    if (dom.ergebnisZweit) dom.ergebnisZweit.addEventListener("click", function () {
      ton("klick");
      if (S.online.aktiv) emit("onlineVerlassen", {}); else zeigeStart();
    });
    if (dom.onlineWegSolo) dom.onlineWegSolo.addEventListener("click", function () { zeigeStart(); starteSolo(); });
    if (dom.onlineWegChat) dom.onlineWegChat.addEventListener("click", function () { ton("klick"); emit("onlineVerlassen", {}); });
    bindeTouchKnopf(dom.touchSprung, function () { sprungAktion(); }, function () {});
    bindeTouchKnopf(dom.touchDuck, function () { setzeDuck("touch", true); }, function () { setzeDuck("touch", false); });
    window.addEventListener("resize", function () { touchFaehig = istTouchGeraet(); updateSichtbarkeit(); });
  }
  function istTouchGeraet() {
    try {
      if (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) return true;
      if (typeof window.ontouchstart !== "undefined" && "ontouchstart" in window) return true;
      if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
    } catch (e) { /* egal */ }
    return false;
  }

  /* ------------------------------------------------------- Lauf starten */
  function starteSolo(seed) {
    S.online = onlineLeer();
    var s = seed === undefined ? soloSeed() : ((Number(seed) >>> 0) || 1);
    laufZuruecksetzen(s);
    S.phase = "spiel"; S.laeuft = true; S.pausiert = false;
    S.geistTrace = S.rekord.trace || [];
    S.geistAktiv = !!(S.optionen.rekordGeist && S.geistTrace.length > 1);
    S.geistIdx = 0;
    liveGenerieren();
    alleOverlaysAus();
    dom.hud.hidden = false; dom.gegner.hidden = true;
    dom.countdown.hidden = true; dom.banner.hidden = true;
    zuletztFrame = 0; letzteHudZeit = 0; letzteSyncZeit = 0;
    audioKontextStarten(); ton("start");
    zeigeBanner("LOS!", 0.8);
    updateSichtbarkeit();
    hudAktualisieren();
    melde("Lauf gestartet");
    return { ok: true, seed: S.seed };
  }
  var letzteSyncZeit = 0;

  function onlineDatenAusKonfig(k) {
    var o = onlineLeer();
    o.aktiv = true;
    o.status = k.status || "spiel";
    o.seed = (Number(k.seed) >>> 0) || 0;
    o.startAt = Number(k.startAt) || 0;
    o.eigeneId = String(k.eigeneId || "");
    o.eigeneName = String(k.eigeneName || "");
    o.partnerId = String(k.partnerId || "");
    o.partnerName = String(k.partnerName || "");
    o.partner.stil = stilNormalisieren(k.partnerStil);
    o.rolle = k.rolle === "guest" ? "guest" : (k.rolle === "host" ? "host" : "");
    o.clockOffset = (isFinite(Number(k.jetzt)) ? Number(k.jetzt) : Date.now()) - Date.now();
    return o;
  }

  function countdownBeenden() {
    if (S.phase !== "countdown") return;
    S.phase = "spiel"; S.laeuft = true; S.pausiert = false; S.lebt = true;
    S.zeit = 0; S.distanz = 0; S.weltX = 0; S.h = 0; S.vy = 0; S.onGround = true;
    S.ducking = false; S.duckSperre = false; S.duckHeld = false; S.duckTastatur = false; S.duckTouch = false;
    S.sprungPuffer = 0; S.muenzen = 0; S.punkte = 0;
    S.hindernisse = []; S.muenzenListe = []; S.gen = liveKontextBauen(S.seed); liveGenerieren();
    if (S.online.aktiv) {
      S.online.partnerPuffer = []; S.online.partnerNetz = null; S.online.partnerAnzeigeBereit = false;
      S.online.partnerZielD = 0; S.online.partnerZielH = 0; S.online.partnerInLuft = false;
      S.online.partnerSprungBis = 0; S.online.partnerLandungBis = 0;
      S.online.partnerTotGemeldet = false; S.online.partnerTotAt = 0; S.online.partnerTodesArt = ""; S.online.partnerSpin = 0;
      if (S.online.partner) {
        S.online.partner.distanz = 0; S.online.partner.h = 0; S.online.partner.vy = 0; S.online.partner.ducken = false;
        S.online.partner.lebt = true; S.online.partner.fertig = false; S.online.partner.todesArt = "";
      }
    }
    S.phase = "spiel"; S.laeuft = true;
    dom.countdown.hidden = true;
    zuletztFrame = 0; letzteSyncZeit = 0; letzterSync = 0;
    zeigeBanner("LOS!", 0.8);
    ton("start");
    updateSichtbarkeit();
    melde("Rennen gestartet");
  }

  function starteOnline(k) {
    var status = k.status || "spiel";
    if (status === "invited") {
      if (!S.online.aktiv) {
        laufZuruecksetzen((Number(k.seed) >>> 0) || 1);
        S.online = onlineDatenAusKonfig(k);
        S.online.status = "invited"; S.online.seed = (Number(k.seed) >>> 0) || 0;
      } else {
        var oI = S.online;
        if (k.eigeneId) oI.eigeneId = String(k.eigeneId);
        if (k.eigeneName) oI.eigeneName = String(k.eigeneName);
        if (k.rolle) oI.rolle = k.rolle === "guest" ? "guest" : "host";
        if (k.partnerId !== undefined) oI.partnerId = String(k.partnerId || "");
        if (k.partnerName !== undefined) oI.partnerName = String(k.partnerName || "");
        if (k.partnerStil !== undefined) oI.partner.stil = stilNormalisieren(k.partnerStil);
        if (isFinite(Number(k.jetzt))) oI.clockOffset = Number(k.jetzt) - Date.now();
        if (S.phase === "spiel" || S.phase === "countdown") return { ok: true, online: true };
        if (S.phase === "lobby") { S.online.status = "invited"; lobbyAktualisieren(); return { ok: true, online: true }; }
      }
      S.phase = "lobby"; S.laeuft = false; S.pausiert = false;
      S.online.status = "invited"; S.online.startAt = 0;
      S.online.startVersucht = false;
      S.online.partner = partnerLeer();
      S.online.partner.name = S.online.partnerName || "";
      S.online.partner.stil = stilNormalisieren(k.partnerStil);
      S.online.partnerPuffer = []; S.online.partnerNetz = null; S.online.partnerAnzeigeBereit = false;
      S.online.partnerTotGemeldet = false; S.online.partnerTotAt = 0; S.online.partnerTodesArt = "";
      S.online.partnerInLuft = false; S.online.sendeSeq = 0;
      lobbyAnzeigen();
      onlineStilMelden();
      return { ok: true, online: true };
    }

    if (status === "ergebnis") {
      laufZuruecksetzen((Number(k.seed) >>> 0) || 1);
      S.online = onlineDatenAusKonfig(k);
      S.online.status = "ergebnis";
      S.phase = "ergebnis"; S.laeuft = false;
      zeigeErgebnis({ grund: "ausstehend", online: true, distanz: 0, muenzen: 0, punkte: 0, marke: "ONLINE-RENNEN", titel: "Ergebnis wird geladen …", text: "Die Partie ist beendet.", gegner: { name: S.online.partnerName || "Gegner", distanz: 0, muenzen: 0, punkte: 0 }, neuerRekord: false, rekord: S.rekord.distanz });
      return { ok: true, online: true };
    }

    // status === "spiel"
    var seed = (Number(k.seed) >>> 0) || 0;
    var startAt = Number(k.startAt) || 0;
    if (!seed || !startAt) return fehler("online-konfiguration-ungueltig");
    var schonAktiv = S.online.aktiv && S.online.status === "spiel" && S.online.seed === seed &&
      (S.phase === "spiel" || S.phase === "countdown" || S.phase === "tot" || S.phase === "pause" ||
        (S.phase === "ergebnis" && S.online.endeFuerSeed === seed && S.endeGemeldet));
    if (schonAktiv) {
      if (k.partnerName) S.online.partnerName = String(k.partnerName);
      if (k.partnerId) S.online.partnerId = String(k.partnerId);
      if (k.partnerStil !== undefined) S.online.partner.stil = stilNormalisieren(k.partnerStil);
      if (k.eigeneName) S.online.eigeneName = String(k.eigeneName);
      if (isFinite(Number(k.jetzt))) S.online.clockOffset = Number(k.jetzt) - Date.now();
      onlineStilMelden();
      return { ok: true, online: true, fortgesetzt: true };
    }
    var resume = k.resume && typeof k.resume === "object" ? k.resume : null;
    laufZuruecksetzen(seed);
    var o = onlineDatenAusKonfig(k);
    o.status = "spiel";
    S.online = o;
    onlineStilMelden();
    var jetzt = onlineUhrJetzt();
    var rest = startAt - jetzt;
    alleOverlaysAus();
    dom.hud.hidden = false; dom.countdown.hidden = true; dom.banner.hidden = true;
    dom.pauseKnopf.hidden = true; dom.aufgebenKnopf.hidden = false; dom.aufgebenKnopf.textContent = "Aufgeben";

    if (resume && rest <= 150) {
      var rd = clamp(zahlOder(resume.distanz, 0), 0, MAX_DISTANZ_M);
      var rm = Math.max(0, Math.floor(zahlOder(resume.muenzen, 0)));
      if (resume.fertig || resume.lebt === false) {
        S.distanz = rd; S.weltX = rd * PX_PER_M; S.muenzen = rm; S.punkte = Math.floor(rd) + rm * 10;
        S.lebt = false; S.phase = "ergebnis"; S.laeuft = false;
        S.ergebnis = { grund: "ausstehend", online: true, distanz: rd, muenzen: rm, punkte: S.punkte, marke: "ONLINE-RENNEN", titel: "Ausgeschieden", text: "Dein Ergebnis wurde gemeldet – das Rennen läuft noch.", gegner: { name: S.online.partnerName || "Gegner", distanz: 0, muenzen: 0, punkte: 0 }, neuerRekord: false, rekord: S.rekord.distanz };
        zeigeErgebnis(S.ergebnis);
        return { ok: true, online: true };
      }
      S.distanz = rd; S.weltX = rd * PX_PER_M; S.muenzen = rm;
      S.punkte = Math.floor(rd) + rm * 10;
      S.zeit = Math.max(0, zahlOder(resume.zeit, 0));
      liveGenerieren();
      S.unverwundbar = 1.8;
      S.phase = "spiel"; S.laeuft = true;
      zuletztFrame = 0; letzteSyncZeit = 0;
      zeigeBanner("WEITER – LOS!", 1.0);
      updateSichtbarkeit(); hudAktualisieren();
      return { ok: true, online: true, fortgesetzt: true };
    }

    liveGenerieren();
    S.phase = "countdown"; S.laeuft = false; S.countdownBis = startAt; letzterCountdownWert = -1;
    if (rest <= 60) countdownBeenden();
    else {
      dom.countdown.hidden = false;
      dom.countdown.textContent = String(Math.min(9, Math.ceil(rest / 1000)));
      dom.countdown.classList.remove("klein");
    }
    updateSichtbarkeit(); hudAktualisieren();
    return { ok: true, online: true };
  }

  function findeSpieler(g, id) {
    if (!g || !Array.isArray(g.spieler)) return null;
    for (var i = 0; i < g.spieler.length; i++) {
      if (g.spieler[i] && g.spieler[i].id === id) return g.spieler[i];
    }
    return null;
  }
  function onlineErgebnisUebernehmen(g, eigen, gegner) {
    if (!g) return;
    if (S.online.endeFuerSeed === g.seed && S.endeGemeldet) return;
    if (S.phase === "tot" && S.todesTimer < 0.95) {
      S.online.ergebnis = { g: g, eigen: eigen, gegner: gegner };
      return;
    }
    S.online.ergebnis = null;
    var eigeneId = S.online.eigeneId;
    var siegerId = g.siegerId || "";
    var grund = siegerId === "" ? "unentschieden" : (siegerId === eigeneId ? "gewonnen" : "verloren");
    var dst = eigen ? Math.max(0, zahlOder(eigen.distanz, 0)) : S.distanz;
    var mue = eigen ? Math.max(0, Math.floor(zahlOder(eigen.muenzen, 0))) : S.muenzen;
    var pkt = eigen ? Math.max(0, Math.floor(zahlOder(eigen.punkte, 0))) : Math.floor(dst) + mue * 10;
    S.laeuft = false; S.pausiert = false; S.phase = "ergebnis";
    if (eigen) { S.distanz = dst; S.weltX = dst * PX_PER_M; S.muenzen = mue; S.punkte = pkt; S.lebt = eigen.lebt !== false; }
    S.online.endeFuerSeed = g.seed;
    var gegnerDaten = gegner ? {
      name: gegner.name || S.online.partnerName || "Gegner",
      distanz: Math.max(0, zahlOder(gegner.distanz, 0)),
      muenzen: Math.max(0, Math.floor(zahlOder(gegner.muenzen, 0))),
      punkte: Math.max(0, Math.floor(zahlOder(gegner.punkte, 0)))
    } : { name: S.online.partnerName || "Gegner", distanz: 0, muenzen: 0, punkte: 0 };
    var e = {
      grund: grund, online: true, distanz: dst, muenzen: mue, punkte: pkt,
      neuerRekord: false, rekord: S.rekord.distanz, todesArt: S.todesArt,
      siegerName: g.siegerName || "", serverGrund: g.grund || "",
      text: g.text || "", gegner: gegnerDaten
    };
    if (grund === "gewonnen") { e.marke = "SIEG"; e.titel = "Du hast gewonnen!"; e.text = g.text || "Dein Gegner ist ausgeschieden."; }
    else if (grund === "unentschieden") { e.marke = "GLEICHSTAND"; e.titel = "Kopf-an-Kopf!"; e.text = g.text || "Beide waren gleich weit und gleich schnell."; }
    else { e.marke = "NIEDERLAGE"; e.titel = "Diesmal verloren"; e.text = g.text || (gegnerDaten.name + " hat länger durchgehalten."); }
    S.ergebnis = e;
    zeigeErgebnis(e);
    if (!S.endeGemeldet) {
      S.endeGemeldet = true;
      emit("ende", {
        grund: grund, punkte: pkt, level: (S.biome ? S.biome.index : 0) + 1,
        levelAnzahl: BIOM_ANZAHL, tick: Math.round(S.zeit * 60),
        distanz: dst, muenzen: mue, online: true, sieger: siegerId, text: e.text
      });
    }
    ton(grund === "gewonnen" ? "sieg" : "spielende");
    if (grund === "gewonnen") konfettiSpielen();
    melde("Ergebnis: " + e.titel);
  }

  function partnerUhrMs() {
    return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  }

  function partnerStaub(distanz, anzahl) {
    var x = PLAYER_X + (distanz - S.distanz) * PX_PER_M;
    if (x < 8 || x > W - 8) return;
    for (var i = 0; i < anzahl; i++) {
      var leben = 0.25 + Math.random() * 0.25;
      partikelHinzu({
        art: "staub", x: x + (Math.random() - 0.5) * 26, y: BODEN - Math.random() * 5,
        vx: -20 - Math.random() * 80, vy: -10 - Math.random() * 40,
        schwerkraft: 60, groesse: 4 + Math.random() * 4, leben: leben, maxLeben: leben,
        farbe: "rgba(255,242,214,0.8)", alpha: 0.85
      });
    }
  }

  function partnerTreffer(snap, x) {
    if (x < 12 || x > W - 12) return;
    var y = BODEN - clamp(snap.h || 0, 0, 420) - 42;
    for (var i = 0; i < 14; i++) {
      var a = Math.random() * Math.PI * 2, s = 110 + Math.random() * 230;
      var leben = 0.3 + Math.random() * 0.35;
      partikelHinzu({
        art: "treffer", x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70,
        schwerkraft: 460, groesse: 8 + Math.random() * 7, leben: leben, maxLeben: leben,
        winkel: Math.random() * 6, farbe: i % 3 === 0 ? "#ff8a5c" : (i % 3 === 1 ? "#ffe36a" : "#ffffff")
      });
    }
  }

  function partnerDistanzVorhersage(d, dt) {
    if (!(dt > 0)) return d;
    var schritte = Math.max(1, Math.min(8, Math.ceil(dt / 0.025)));
    var step = dt / schritte;
    for (var i = 0; i < schritte; i++) {
      d += tempoFuerMeter(d) * step / PX_PER_M;
      if (d >= MAX_DISTANZ_M) return MAX_DISTANZ_M;
    }
    return clamp(d, 0, MAX_DISTANZ_M);
  }

  function partnerZiel() {
    var o = S.online, hist = o.partnerPuffer || [];
    if (!hist.length) return null;
    var letzte = hist[hist.length - 1];
    if (S.phase === "countdown") {
      return { distanz: 0, h: 0, vy: 0, ducken: false, lebt: true, fertig: false };
    }
    var ziel = { distanz: letzte.d, h: letzte.h, vy: letzte.vy, ducken: letzte.ducken, lebt: letzte.lebt, fertig: letzte.fertig };
    if (S.phase !== "spiel" || !letzte.lebt || letzte.fertig) return ziel;
    var t = S.zeit;
    var a = null, b = null;
    for (var i = 0; i < hist.length; i++) {
      if (hist[i].z <= t) a = hist[i];
      else { b = hist[i]; break; }
    }
    if (a && b && b.z > a.z && (b.z - a.z) <= 0.5 && (t - a.z) <= 0.5 && (b.z - t) <= 0.5) {
      // Zwischen zwei dicht beieinanderliegenden empfangenen Stützstellen
      // auf derselben Rennzeit-Achse interpolieren.
      var f = clamp((t - a.z) / (b.z - a.z), 0, 1);
      ziel.distanz = a.d + (b.d - a.d) * f;
      ziel.h = a.h + (b.h - a.h) * f;
      ziel.ducken = f < 0.5 ? a.ducken : b.ducken;
      ziel.lebt = b.lebt; ziel.fertig = b.fertig;
      return ziel;
    }
    var dtZeit = t - letzte.z;
    var dtEmpfang = (partnerUhrMs() - letzte.empfangen) / 1000;
    // Normaler Netzabstand: seit dem Sendezeitpunkt des Partners weiterrechnen.
    // Bei sehr großer Abweichung (anderer Client deutlich vor/nach oder sehr
    // langsamer Takt) nicht mit der fremden Rennuhr rechnen, sondern seit
    // Empfang und seit dem Serverzeitpunkt des Standes.
    var dt = dtZeit;
    if (!(dtZeit > 0 && dtZeit <= 0.65)) {
      var dtServer = 0;
      if (letzte.aktualisiert > 0) {
        dtServer = clamp((onlineUhrJetzt() - letzte.aktualisiert) / 1000, 0, PARTNER_VORHERSAGE_MAX);
      }
      dt = dtEmpfang + dtServer;
    }
    dt = clamp(dt, 0, PARTNER_VORHERSAGE_MAX);
    ziel.distanz = partnerDistanzVorhersage(letzte.d, dt);
    if (letzte.hatVy) {
      var schritte = Math.max(1, Math.ceil(dt / 0.02));
      var step = dt / schritte;
      for (var k = 0; k < schritte; k++) {
        ziel.h += ziel.vy * step;
        ziel.vy -= GRAV * step;
        if (ziel.h <= 0) { ziel.h = 0; ziel.vy = 0; break; }
      }
    } else {
      ziel.vy = 0;
    }
    ziel.h = clamp(ziel.h, 0, 420);
    ziel.ducken = letzte.ducken && ziel.h <= 1;
    return ziel;
  }

  function partnerAktionText() {
    var o = S.online, p = o.partner;
    if (!p) return "";
    if (p.fertig || p.lebt === false) {
      var art = o.partnerTodesArt || p.todesArt;
      return art ? "Treffer: " + (TODES_ART_TEXT[art] || art) : "ausgeschieden";
    }
    if (S.phase === "countdown") return "am Start";
    var jetzt = Date.now();
    if (p.h > 2 || p.vy > 24) return "springt";
    if (jetzt < o.partnerLandungBis) return "Landung";
    if (p.ducken) return "rutscht";
    if (jetzt < o.partnerSprungBis) return "Sprung";
    return "";
  }

  function onlinePartnerAktualisieren(dt) {
    var o = S.online, p = o.partner;
    if (!o.aktiv || !p) return;
    var ziel = partnerZiel();
    if (!ziel) return;
    var jetzt = Date.now();
    var erster = !o.partnerAnzeigeBereit;
    var warInLuft = !!o.partnerInLuft;
    if (erster) {
      p.distanz = ziel.distanz; p.h = ziel.h; p.vy = ziel.vy; p.ducken = ziel.ducken;
      o.partnerZielD = ziel.distanz; o.partnerZielH = ziel.h;
      o.partnerAnzeigeBereit = true;
    } else if (dt > 0) {
      if (Math.abs(ziel.distanz - p.distanz) > PARTNER_SOFORT_AB) {
        // Weit außerhalb des Bildes: den Abstand sofort korrekt setzen;
        // sichtbar ist nur der Randpfeil mit Meterangabe.
        p.distanz = ziel.distanz; p.h = ziel.h; p.ducken = ziel.ducken;
        o.partnerZielD = ziel.distanz; o.partnerZielH = ziel.h;
      } else {
        // Natürliche Zielbewegung vorwegnehmen und nur den Fehler weich und
        // begrenzt ausgleichen. So entsteht weder ein fester Rückstand noch ein
        // Sprung nach einer verspäteten Korrektur. Große Fehler werden zügiger
        // aufgeholt, kleine bleiben ruhig.
        var vD = clamp((ziel.distanz - o.partnerZielD) / dt, 0, SPEED_MAX / PX_PER_M + 2);
        var vH = clamp((ziel.h - o.partnerZielH) / dt, -900, 900);
        var neuD = p.distanz + vD * dt;
        var neuH = p.h + vH * dt;
        var alpha = 1 - Math.exp(-dt / PARTNER_KORREKTUR_TAU);
        var fehlerD = ziel.distanz - neuD;
        var maxTempoD = clamp(Math.abs(fehlerD) / 0.25, PARTNER_KORREKTUR_MIN_D, PARTNER_KORREKTUR_MAX_D);
        var maxD = maxTempoD * dt;
        var maxH = PARTNER_KORREKTUR_MAX_H * dt;
        neuD += clamp(fehlerD * alpha, -maxD, maxD);
        neuH += clamp((ziel.h - neuH) * alpha, -maxH, maxH);
        p.distanz = clamp(neuD, 0, MAX_DISTANZ_M);
        p.h = clamp(neuH, 0, 420);
        p.vy = ziel.vy;
        p.ducken = ziel.ducken;
        o.partnerZielD = ziel.distanz; o.partnerZielH = ziel.h;
      }
    } else {
      return;
    }
    p.lebt = ziel.lebt; p.fertig = ziel.fertig;
    if (ziel.lebt === false || ziel.fertig) { p.ducken = false; p.vy = 0; }
    var inLuft = p.lebt !== false && !p.fertig && (p.h > 1.2 || p.vy > 20);
    if (!erster) {
      if (inLuft && !warInLuft) { o.partnerSprungBis = jetzt + 320; partnerStaub(p.distanz, 4); }
      if (warInLuft && !inLuft && p.lebt !== false) { o.partnerLandungBis = jetzt + 280; partnerStaub(p.distanz, 5); }
    }
    o.partnerInLuft = inLuft;
    if (!p.lebt) o.partnerInLuft = false;
    if (o.partnerTotAt > 0) o.partnerSpin = Math.min(5.2, (jetzt - o.partnerTotAt) / 1000 * 5.5);
  }

  function onlinePartnerAusServer(s) {
    var o = S.online, p = o.partner, jetzt = Date.now();
    var name = s.name || o.partnerName || p.name || "Gegner";
    var stil = stilNormalisieren(s.stil);
    o.partnerId = s.id || o.partnerId;
    o.partnerName = s.name || o.partnerName;
    p.name = name; p.stil = stil;
    p.muenzen = Math.max(0, Math.floor(zahlOder(s.muenzen, 0)));
    p.punkte = Math.max(0, Math.floor(zahlOder(s.punkte, 0)));
    var seq = Math.max(0, Math.floor(zahlOder(s.seq, 0)));
    var akt = Math.max(0, zahlOder(s.aktualisiert, 0));
    var alt = o.partnerNetz;
    if (alt) {
      if (seq > 0 && alt.seq > 0 && seq < alt.seq) return;
      if (akt > 0 && alt.aktualisiert > 0 && akt < alt.aktualisiert && seq <= alt.seq) return;
    }
    var snap = {
      seq: seq, aktualisiert: akt,
      z: Math.max(0, zahlOder(s.zeit, S.zeit)),
      d: Math.max(0, zahlOder(s.distanz, 0)),
      h: Math.max(0, zahlOder(s.hoehe, 0)),
      vy: clamp(zahlOder(s.vy, 0), -1400, 1400),
      hatVy: s.vy !== undefined && s.vy !== null && isFinite(Number(s.vy)),
      ducken: !!s.ducken,
      lebt: s.lebt !== false, fertig: !!s.fertig,
      todesArt: String(s.todesArt || ""),
      empfangen: partnerUhrMs(), name: name, stil: stil
    };
    if (seq === 0 && alt && Math.abs(alt.d - snap.d) < 0.001 && Math.abs(alt.z - snap.z) < 0.001 &&
        alt.h === snap.h && alt.ducken === snap.ducken && alt.lebt === snap.lebt && alt.fertig === snap.fertig) return;
    var hist = o.partnerPuffer;
    var letzter = hist.length ? hist[hist.length - 1] : null;
    if (letzter) {
      if (seq > 0 && letzter.seq > 0 && seq <= letzter.seq && snap.z <= letzter.z) return;
      if (snap.z + 0.001 < letzter.z) {
        if (seq > letzter.seq) hist.length = 0;
        else return;
      }
    }
    o.partnerNetz = snap;
    hist.push(snap);
    if (hist.length > PARTNER_PUFFER_MAX) hist.splice(0, hist.length - PARTNER_PUFFER_MAX);
    p.zeit = snap.z; p.seq = seq; p.aktualisiert = akt; p.todesArt = snap.todesArt;
    if (!snap.lebt || snap.fertig) {
      p.lebt = false; p.fertig = true;
      if (!o.partnerTotGemeldet) {
        o.partnerTotGemeldet = true;
        o.partnerTotAt = jetzt;
        o.partnerTodesArt = snap.todesArt || "";
        p.todesArt = o.partnerTodesArt;
        var txt = name + " ist bei " + Math.floor(snap.d) + " m ausgeschieden";
        if (o.partnerTodesArt) txt += " (" + (TODES_ART_TEXT[o.partnerTodesArt] || o.partnerTodesArt) + ")";
        txt += ".";
        zeigeToast(txt, 2.4);
        partnerTreffer(snap, PLAYER_X + (snap.d - S.distanz) * PX_PER_M);
      }
    } else {
      p.lebt = true; p.fertig = false;
      o.partnerTodesArt = ""; o.partnerTotAt = 0; o.partnerTotGemeldet = false;
    }
    onlinePartnerAktualisieren(0);
  }

  function onlineStandVerarbeiten(d) {
    if (!d || typeof d !== "object") return;
    if (isFinite(Number(d.jetzt))) S.online.clockOffset = Number(d.jetzt) - Date.now();
    var g = d.game;
    if (!g) return;
    if (isFinite(Number(g.jetzt))) S.online.clockOffset = Number(g.jetzt) - Date.now();
    if (!S.online.aktiv) return;
    var eigeneId = S.online.eigeneId || String(d.du || "");
    if (!S.online.eigeneId && eigeneId) S.online.eigeneId = eigeneId;
    var eigen = findeSpieler(g, S.online.eigeneId);
    var gegner = null;
    if (Array.isArray(g.spieler)) {
      for (var i = 0; i < g.spieler.length; i++) {
        var s = g.spieler[i];
        if (s && s.id !== S.online.eigeneId) { gegner = s; break; }
      }
    }
    if (eigen && eigen.name) S.online.eigeneName = eigen.name;
    if (gegner) {
      S.online.partnerId = gegner.id || S.online.partnerId;
      S.online.partnerName = gegner.name || S.online.partnerName;
      if (g.status === "invited") {
        var pL = S.online.partner;
        pL.name = gegner.name || S.online.partnerName || "Gegner";
        pL.stil = stilNormalisieren(gegner.stil);
        pL.distanz = 0; pL.h = 0; pL.vy = 0; pL.ducken = false; pL.lebt = true; pL.fertig = false;
        pL.muenzen = 0; pL.punkte = 0; pL.todesArt = "";
        S.online.partnerTodesArt = ""; S.online.partnerTotAt = 0; S.online.partnerTotGemeldet = false;
      } else {
        onlinePartnerAusServer(gegner);
      }
    }
    if (g.status === "invited") {
      if (S.phase === "lobby") lobbyAktualisieren();
      return;
    }
    if (g.status === "ergebnis") {
      onlineErgebnisUebernehmen(g, eigen, gegner);
    }
  }

  function onlineWegVerarbeiten(d) {
    if (!S.online.aktiv) return;
    S.laeuft = false; S.phase = "ergebnis";
    alleOverlaysAus();
    dom.onlineWeg.hidden = false;
    if (d && d.text) dom.onlineWegText.textContent = d.text;
    dom.hud.hidden = true; dom.gegner.hidden = true; dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true; dom.aufgebenKnopf.hidden = true; dom.countdown.hidden = true;
    document.body.classList.remove("gr-laeuft");
  }

  /* ------------------------------------------------------ Rekord & Tot */
  function rekordPruefen() {
    var dist = rund(S.distanz, 1);
    var mue = S.muenzen;
    var pkt = Math.floor(S.distanz) + mue * 10;
    var neu = dist > (S.rekord.distanz || 0) + 0.05;
    if (neu) {
      var trace = S.laufTrace.slice();
      trace.push([rund(S.zeit, 2), dist, rund(Math.max(0, S.h), 0), S.ducking ? 1 : 0]);
      if (trace.length > 6000) trace = trace.slice(trace.length - 6000);
      S.rekord = { distanz: dist, muenzen: mue, punkte: pkt, trace: trace };
      rekordSpeichern(S.rekord);
    }
    return { neu: neu, dist: dist, mue: mue, pkt: pkt };
  }

  function tod(art, hindernisArt) {
    if (S.phase !== "spiel" || !S.lebt) return;
    S.lebt = false; S.phase = "tot"; S.todesArt = art || "hindernis";
    S.todHindernis = hindernisArt || ""; S.todesTimer = 0; S.todSpin = 0; S.todFall = 0;
    S.ducking = false; S.sprungPuffer = 0; S.shake = 0.45;
    if (art === "grube") { S.todFall = 90; S.todVy = 0; }
    else { S.vy = 250; S.todVy = 250; if (S.h < 18) S.h = 18; }
    spawnTreffer(art);
    ton("treffer");
    if (!S.online.aktiv) {
      var r = rekordPruefen();
      S.ergebnis = {
        grund: "verloren", online: false, distanz: r.dist, muenzen: r.mue, punkte: r.pkt,
        neuerRekord: r.neu, rekord: S.rekord.distanz, todesArt: S.todesArt, gegner: null,
        marke: r.neu ? "NEUER REKORD" : "GAME OVER",
        titel: r.neu ? "Neuer Rekord!" : "Guter Lauf!",
        text: (r.neu ? "Neue Bestmarke: " : "Du bist ") + Math.floor(r.dist) + " m gelaufen" + (r.neu ? "!" : " weit. Noch ein Versuch?") + (art === "grube" ? " (Abgrund!)" : "")
      };
      if (!S.endeGemeldet) {
        S.endeGemeldet = true;
        emit("ende", {
          grund: "verloren", punkte: r.pkt, level: (S.biome ? S.biome.index : 0) + 1,
          levelAnzahl: BIOM_ANZAHL, tick: Math.round(S.zeit * 60),
          distanz: r.dist, muenzen: r.mue, rekord: S.rekord.distanz, neuerRekord: r.neu
        });
      }
    } else {
      S.ergebnis = {
        grund: "ausstehend", online: true, distanz: rund(S.distanz, 1), muenzen: S.muenzen,
        punkte: punkteBerechnen(), marke: "ONLINE-RENNEN", titel: "Ausgeschieden",
        text: "Dein Ergebnis wurde gemeldet – das Rennen läuft noch.",
        gegner: { name: S.online.partnerName || "Gegner", distanz: S.online.partner.distanz, muenzen: S.online.partner.muenzen, punkte: S.online.partner.punkte },
        neuerRekord: false, rekord: S.rekord.distanz
      };
      if (!S.online.totGemeldet) {
        S.online.totGemeldet = true;
        S.online.sendeSeq = (S.online.sendeSeq || 0) + 1;
        emit("onlineTot", {
          seq: S.online.sendeSeq,
          distanz: rund(S.distanz, 1), muenzen: S.muenzen, punkte: punkteBerechnen(),
          lebt: false, zeit: rund(S.zeit, 2), hoehe: rund(Math.max(0, S.h), 1), vy: rund(S.vy, 1), ducken: false, stil: S.stil,
          todesArt: S.todHindernis || S.todesArt || ""
        });
      }
    }
    updateSichtbarkeit();
  }

  /* ------------------------------------------------------ Spielmechanik */
  function pendelVersatz(o) { return Math.sin(S.zeit * 2.6 + (o.phase || 0)) * 44; }
  function walzeVersatz(o) { return Math.sin(S.zeit * 2.0 + (o.phase || 0)) * 26; }
  function ueberGrube(x) {
    for (var i = 0; i < S.hindernisse.length; i++) {
      var o = S.hindernisse[i];
      if (o.art !== "grube" || o.zerbrochen) continue;
      if (x > o.x + 6 && x < o.x + o.w - 6) return true;
    }
    return false;
  }
  function kreisRechteck(cx, cy, r, l, rgt, top, bot) {
    var nx = clamp(cx, l, rgt), ny = clamp(cy, top, bot);
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function partikelHinzu(p) {
    if (S.partikel.length > 170) S.partikel.shift();
    S.partikel.push(p);
  }
  function staubWolke(x, y, n) {
    for (var i = 0; i < n; i++) {
      var leben = 0.3 + Math.random() * 0.3;
      partikelHinzu({
        art: "staub", x: x + (Math.random() - 0.5) * 24, y: y - Math.random() * 6,
        vx: -30 - Math.random() * 110, vy: -12 - Math.random() * 55,
        schwerkraft: 60, groesse: 4 + Math.random() * 5, leben: leben, maxLeben: leben,
        farbe: "rgba(255,242,214,0.8)", alpha: 0.9
      });
    }
  }
  function muenzFunken(x, y, farbe, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 130;
      var leben = 0.24 + Math.random() * 0.22;
      partikelHinzu({
        art: "muenze", x: x, y: y, vx: Math.cos(a) * s - 40, vy: Math.sin(a) * s - 30,
        schwerkraft: 220, groesse: 3 + Math.random() * 3, leben: leben, maxLeben: leben, farbe: farbe
      });
    }
  }
  function spawnTreffer(art) {
    var x = PLAYER_X, y = BODEN - Math.max(10, S.h) - 40;
    var n = art === "grube" ? 8 : 16;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, s = 120 + Math.random() * 260;
      var leben = 0.3 + Math.random() * 0.35;
      partikelHinzu({
        art: "treffer", x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
        schwerkraft: 460, groesse: 10 + Math.random() * 9, leben: leben, maxLeben: leben,
        winkel: Math.random() * 6, farbe: i % 3 === 0 ? "#ff8a5c" : (i % 3 === 1 ? "#ffe36a" : "#ffffff")
      });
    }
    for (var j = 0; j < 8; j++) {
      var l2 = 0.4 + Math.random() * 0.3;
      partikelHinzu({
        art: "staub", x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 90,
        schwerkraft: 90, groesse: 5 + Math.random() * 6, leben: l2, maxLeben: l2, farbe: "rgba(255,235,200,0.75)"
      });
    }
  }
  function konfettiSpielen() {
    var farben = ["#ffd166", "#ff8a5c", "#7be0c3", "#8ad0ff", "#ff9ad2", "#b6e86a"];
    for (var i = 0; i < 70; i++) {
      var leben = 1.4 + Math.random() * 1.1;
      partikelHinzu({
        art: "konfetti", x: Math.random() * W, y: -20 - Math.random() * 80,
        vx: -60 + Math.random() * 120, vy: 110 + Math.random() * 170,
        schwerkraft: 130, groesse: 6, leben: leben, maxLeben: leben,
        winkel: Math.random() * 6, farbe: farben[i % farben.length]
      });
    }
  }
  function partikelAktualisieren(dt) {
    for (var i = S.partikel.length - 1; i >= 0; i--) {
      var p = S.partikel[i];
      p.leben -= dt;
      if (p.leben <= 0) { S.partikel.splice(i, 1); continue; }
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      if (p.schwerkraft) p.vy = (p.vy || 0) + p.schwerkraft * dt;
      if (p.art === "konfetti") p.x -= S.temp * 0.25 * dt;
    }
  }

  function sammleMuenze(c, sx, sy) {
    if (c.genommen) return;
    c.genommen = true;
    if (c.art === "muenze") {
      S.muenzen += (c.wert || 1);
      ton("muenze");
      muenzFunken(sx, sy, "#ffe36a", 5);
    } else if (c.art === "goldgecko") {
      S.muenzen += 5;
      S.statistik.goldgeckos++;
      ton("gold");
      muenzFunken(sx, sy, "#ffd23f", 12);
      zeigeToast("Goldgecko! +5 Münzen", 1.2);
    } else if (c.art === "schild") {
      S.schild = true;
      S.statistik.schild++;
      ton("schild");
      muenzFunken(sx, sy, "#9fe6ff", 12);
      zeigeBanner("SCHILD!", 1.0);
    } else if (c.art === "magnet") {
      S.magnet = Math.max(S.magnet, 8);
      S.statistik.magnet++;
      ton("magnet");
      muenzFunken(sx, sy, "#ff9ad2", 12);
      zeigeBanner("MAGNET!", 1.0);
    }
    S.statistik.muenzen = S.muenzen;
  }

  function muenzenAktualisieren(dt) {
    var pl = PLAYER_X - 20, pr = PLAYER_X + 24;
    var kH = S.ducking ? DUCK_H : STAND_H;
    var pTop = BODEN - S.h - kH, pBot = BODEN - S.h;
    var magnetAn = S.magnet > 0;
    var zielY = BODEN - S.h - kH * 0.55;
    for (var i = S.muenzenListe.length - 1; i >= 0; i--) {
      var c = S.muenzenListe[i];
      if (c.genommen) { S.muenzenListe.splice(i, 1); continue; }
      var sx = c.x - S.weltX, sy = BODEN - c.h;
      if (sx < -90) { S.muenzenListe.splice(i, 1); continue; }
      if (sx > W + 240) continue;
      if (magnetAn && (c.art === "muenze" || c.art === "goldgecko")) {
        var dx = PLAYER_X - sx, dy = zielY - sy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1 && dist < 330) {
          var zug = Math.min(dist, 640 * dt);
          c.x += dx / dist * zug;
          c.h -= dy / dist * zug;
          sx = c.x - S.weltX; sy = BODEN - c.h;
          if (dist - zug < 36) { sammleMuenze(c, sx, sy); S.muenzenListe.splice(i, 1); continue; }
        }
      }
      var rad = c.art === "goldgecko" ? 26 : ((c.art === "schild" || c.art === "magnet") ? 30 : 20);
      var nx = clamp(sx, pl, pr), ny = clamp(sy, pTop, pBot);
      var ddx = sx - nx, ddy = sy - ny;
      if (ddx * ddx + ddy * ddy <= rad * rad) {
        sammleMuenze(c, sx, sy);
        S.muenzenListe.splice(i, 1);
      }
    }
  }

  function kollisionenPruefen() {
    if (S.phase !== "spiel" || !S.lebt) return;
    if (S.onGround && S.h <= 0.01 && ueberGrube(S.weltX + PLAYER_X)) { tod("grube", "grube"); return; }
    if (S.unverwundbar > 0) return;
    var pl = S.weltX + PLAYER_X - 18, pr = S.weltX + PLAYER_X + 22;
    var kH = S.ducking ? DUCK_H : STAND_H;
    var pTop = BODEN - S.h - kH, pBot = BODEN - S.h;
    for (var i = 0; i < S.hindernisse.length; i++) {
      var o = S.hindernisse[i];
      if (o.zerbrochen || o.art === "grube") continue;
      var sx = o.x - S.weltX;
      if (sx + o.w < -40 || sx > W + 40) continue;
      var treffer = false;
      if (o.art === "duck") {
        if (pr > o.x + 5 && pl < o.x + o.w - 5) {
          var unten = BODEN - o.h, oben = unten - 150;
          treffer = pBot > oben + 2 && pTop < unten - 1;
        }
      } else if (o.art === "pendel") {
        var pcx = o.x + o.w / 2 + pendelVersatz(o), pcy = BODEN - o.h - 25;
        treffer = kreisRechteck(pcx, pcy, 22, pl, pr, pTop, pBot);
      } else if (o.art === "walze") {
        var wcx = o.x + o.w / 2 + walzeVersatz(o), wcy = BODEN - 27;
        treffer = kreisRechteck(wcx, wcy, 25, pl, pr, pTop, pBot);
      } else {
        if (pr > o.x + 5 && pl < o.x + o.w - 5) {
          var top = BODEN - o.h + 3;
          treffer = pBot > top && pTop < BODEN;
        }
      }
      if (!treffer) continue;
      if (S.schild) {
        S.schild = false;
        o.zerbrochen = true;
        S.unverwundbar = 1.0;
        S.shake = 0.3;
        S.statistik.treffer++;
        var hx = clamp(o.x + o.w / 2 - S.weltX, 40, W - 40), hy = BODEN - 40;
        muenzFunken(hx, hy, "#9fe6ff", 14);
        staubWolke(hx, hy + 20, 6);
        ton("power");
        zeigeToast("Schild hat den Treffer abgefangen!", 1.3);
        hudAktualisieren();
        continue;
      }
      tod("hindernis", o.art);
      return;
    }
  }

  function updateSpiel(dt) {
    if (S.phase !== "spiel" || !S.lebt || dt <= 0) return;
    S.zeit += dt;
    var biome = GRAFIK.biomeInfo(S.distanz);
    if (letzterBiomName && biome.name !== letzterBiomName) zeigeToast("Neues Gebiet: " + biome.name, 1.5);
    letzterBiomName = biome.name;
    S.biome = biome;
    if (S.unverwundbar > 0) S.unverwundbar = Math.max(0, S.unverwundbar - dt);
    if (S.magnet > 0) {
      S.magnet = Math.max(0, S.magnet - dt);
      if (S.magnet === 0) zeigeToast("Magnet vorbei.", 1.1);
    }
    if (S.sprungPuffer > 0) S.sprungPuffer = Math.max(0, S.sprungPuffer - dt);
    if (!S.onGround) {
      S.vy -= GRAV * dt;
      S.h += S.vy * dt;
      if (S.h <= 0) {
        if (ueberGrube(S.weltX + PLAYER_X)) {
          S.h = 0; S.vy = 0; S.onGround = false;
          tod("grube", "grube");
          return;
        }
        S.h = 0; S.vy = 0; S.onGround = true;
        staubWolke(PLAYER_X, BODEN, 5);
        ton("land");
        if (S.sprungPuffer > 0) {
          S.sprungPuffer = 0;
          sprungJetzt();
          if (S.phase !== "spiel") return;
        }
      }
    } else {
      S.vy = 0;
    }
    S.ducking = !!(S.duckHeld && S.onGround && S.h <= 0.01);
    S.temp = tempoFuerMeter(S.distanz);
    S.distanz = Math.min(MAX_DISTANZ_M, S.distanz + S.temp * dt / PX_PER_M);
    S.weltX = S.distanz * PX_PER_M;
    liveGenerieren();
    muenzenAktualisieren(dt);
    kollisionenPruefen();
    if (S.phase !== "spiel" || !S.lebt) return;
    if (S.laufTrace.length === 0) S.laufTrace.push([0, 0, 0, 0]);
    if (S.zeit >= S.naechsterTrace) {
      S.laufTrace.push([rund(S.zeit, 2), rund(S.distanz, 1), rund(Math.max(0, S.h), 0), S.ducking ? 1 : 0]);
      S.naechsterTrace = S.zeit + 0.09;
      if (S.laufTrace.length > 6000) S.laufTrace.shift();
    }
  }

  function updateTod(dt) {
    S.todesTimer += dt;
    S.zeit += dt;
    if (S.todesArt === "grube") {
      S.todFall += 340 * dt;
      S.todSpin += dt * 4.5;
    } else {
      S.todVy -= 1700 * dt;
      S.h = Math.max(0, S.h + S.todVy * dt);
      S.todSpin += dt * 5.5;
    }
    partikelAktualisieren(dt);
    if (S.todesTimer >= 0.95) {
      if (S.phase === "tot" && S.online.aktiv && S.online.ergebnis) {
        var p = S.online.ergebnis;
        onlineErgebnisUebernehmen(p.g, p.eigen, p.gegner);
        return;
      }
      if (S.phase === "tot" && S.ergebnis) {
        S.phase = "ergebnis";
        zeigeErgebnis(S.ergebnis);
        ton(S.ergebnis.grund === "gewonnen" ? "sieg" : "spielende");
        if (S.ergebnis.grund === "gewonnen") konfettiSpielen();
        melde(S.ergebnis.titel || "Spielende");
      }
    }
  }

  function sendeSync() {
    if (!S.online.aktiv) return;
    S.online.sendeSeq = (S.online.sendeSeq || 0) + 1;
    emit("onlineSync", {
      seq: S.online.sendeSeq,
      distanz: rund(S.distanz, 1), muenzen: S.muenzen, punkte: punkteBerechnen(),
      lebt: S.lebt, fertig: false, zeit: rund(S.zeit, 2),
      hoehe: rund(Math.max(0, S.h), 1), vy: rund(S.vy, 1), ducken: !!S.ducking, stil: S.stil,
      todesArt: S.lebt ? "" : (S.todHindernis || S.todesArt || "")
    });
  }

  function vorspulen(sekunden) {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("spiel-laeuft-nicht");
    var rest = clamp(zahlOder(sekunden, 0), 0, 600);
    if (rest <= 0) return fehler("sekunden-ungueltig");
    var schritt = 1 / 120;
    var schutz = 0;
    while (rest > 0.000001 && S.phase === "spiel" && S.lebt && schutz++ < 200000) {
      var d = Math.min(schritt, rest);
      updateSpiel(d);
      rest -= d;
    }
    hudAktualisieren();
    return {
      ok: true, phase: S.phase, zeit: rund(S.zeit, 2), distanz: rund(S.distanz, 1),
      muenzen: S.muenzen, lebt: S.lebt, h: rund(Math.max(0, S.h), 1), duckend: !!S.ducking,
      tempo: rund(S.temp, 1), schild: !!S.schild, magnet: rund(S.magnet, 1)
    };
  }

  /* ----------------------------------------------------------- Zeichnung */
  function rundPfad(x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function partnerAbstandKurz(gap) {
    var m = Math.round(Math.abs(gap));
    return (gap > 0.5 ? "+" : (gap < -0.5 ? "-" : "")) + m + " m";
  }

  function zeichnePartnerGeist() {
    var o = S.online;
    if (!o.aktiv || !o.partner) return;
    if (S.phase !== "spiel" && S.phase !== "countdown") return;
    var p = o.partner;
    var totPartner = !!(p.fertig || p.lebt === false);
    var gx = PLAYER_X + (p.distanz - S.distanz) * PX_PER_M;
    var gh = clamp(p.h || 0, 0, 420);
    var anim;
    var spin = 0;
    if (S.phase === "countdown") anim = "lauf";
    else if (totPartner) { anim = "treffer"; spin = o.partnerSpin || 0; }
    else if (gh > 2 || (p.vy || 0) > 24) anim = "sprung";
    else if (p.ducken) anim = "rutsch";
    else anim = "lauf";
    var labelName = p.name || o.partnerName || "Gegner";
    var aktion = partnerAktionText();
    var label = labelName + (aktion ? " · " + aktion : "");
    var gap = (p.distanz || 0) - S.distanz;
    var sichtbar = gx > 0 && gx < W;
    ctx.save();
    ctx.font = "bold 15px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (sichtbar) {
      // Bei fast gleicher Position den Geist leicht versetzt zeichnen, damit
      // beide Figuren sichtbar bleiben; die Abstandsrechnung bleibt unberührt.
      var sx = Math.abs(gx - PLAYER_X) < 30 ? PLAYER_X - 34 : gx;
      var feetY = BODEN - gh;
      if (totPartner && o.partnerTodesArt === "grube") {
        feetY += Math.min(110, Math.max(0, (Date.now() - o.partnerTotAt) / 1000) * 120);
      }
      GRAFIK.zeichneGecko(ctx, sx, feetY, stilNormalisieren(p.stil), {
        anim: anim, t: S.phase === "countdown" ? S.attractZeit : S.zeit, vy: totPartner ? 0 : (p.vy || 0),
        geist: true, alpha: totPartner ? 0.42 : 0.5, groundY: BODEN, spin: spin
      });
      var tw = Math.min(360, ctx.measureText(label).width + 22);
      var lx = clamp(sx, tw / 2 + 6, W - tw / 2 - 6);
      var ly = Math.max(28, BODEN - gh - 106);
      ctx.fillStyle = "rgba(10,32,26,0.78)";
      rundPfad(lx - tw / 2, ly - 13, tw, 26, 13); ctx.fill();
      ctx.fillStyle = totPartner ? "#ffb0a0" : "#d6fbff";
      ctx.fillText(label, lx, ly + 1, tw - 12);
      if (totPartner) {
        ctx.font = "bold 11px system-ui, -apple-system, Segoe UI, sans-serif";
        ctx.fillStyle = "#fff0c8";
        ctx.fillText("bei " + Math.floor(p.distanz || 0) + " m", lx, ly + 22);
      }
    } else {
      // Außerhalb des Bildes: Randpfeil mit Name und echtem Abstand in Metern.
      var rechts = gx >= W;
      var markerText = labelName + " · " + partnerAbstandKurz(gap);
      var mw = Math.min(W - 110, ctx.measureText(markerText).width + 24);
      var px = rechts ? W - 38 - mw : 38;
      px = clamp(px, 6, W - 6 - mw);
      var my = Math.max(134, BODEN - gh - 72);
      ctx.fillStyle = totPartner ? "rgba(255,150,130,0.92)" : "rgba(130,235,255,0.92)";
      ctx.beginPath();
      if (rechts) { ctx.moveTo(W - 12, my); ctx.lineTo(W - 30, my - 10); ctx.lineTo(W - 30, my + 10); }
      else { ctx.moveTo(12, my); ctx.lineTo(30, my - 10); ctx.lineTo(30, my + 10); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(10,32,26,0.82)";
      rundPfad(px, my - 13, mw, 26, 13); ctx.fill();
      ctx.fillStyle = totPartner ? "#ffb0a0" : "#d6fbff";
      ctx.fillText(markerText, px + mw / 2, my + 1, mw - 12);
    }
    ctx.restore();
  }

  function zeichneRekordGeist() {
    if (S.online.aktiv || !S.geistAktiv || S.geistTrace.length < 2) return;
    if (S.phase !== "spiel") return;
    while (S.geistIdx < S.geistTrace.length - 1 && S.geistTrace[S.geistIdx + 1][0] <= S.zeit) S.geistIdx++;
    var a = S.geistTrace[S.geistIdx];
    var b = S.geistTrace[Math.min(S.geistIdx + 1, S.geistTrace.length - 1)];
    var t0 = a[0], t1 = b[0];
    var f = t1 > t0 ? clamp((S.zeit - t0) / (t1 - t0), 0, 1) : 1;
    var gd = a[1] + (b[1] - a[1]) * f;
    var gh = a[2] + (b[2] - a[2]) * f;
    var gduck = (f < 0.5 ? a[3] : b[3]) === 1;
    var letzteT = S.geistTrace[S.geistTrace.length - 1][0];
    var alpha = 0.4;
    if (S.zeit > letzteT + 0.25) alpha = 0.4 * clamp(1 - (S.zeit - letzteT - 0.25) / 1.3, 0, 1);
    if (alpha <= 0.02) return;
    var gx = PLAYER_X + (gd - S.distanz) * PX_PER_M;
    if (Math.abs(gx - PLAYER_X) < 62) gx = PLAYER_X - 60;
    if (gx < -120 || gx > W + 120) return;
    GRAFIK.zeichneGecko(ctx, gx, BODEN - gh, S.stil, {
      anim: gh > 2 ? "sprung" : (gduck ? "rutsch" : "lauf"),
      t: S.zeit, vy: 0, geist: true, alpha: alpha, groundY: BODEN
    });
  }

  function zeichnen() {
    if (!ctx) return;
    var imMenue = S.phase === "start" || S.phase === "lobby";
    var biome = imMenue ? GRAFIK.biomeInfo(0) : (S.biome || GRAFIK.biomeInfo(S.distanz));
    var weltX = imMenue ? S.attractDistanz : S.weltX;
    var zeit = imMenue ? S.attractZeit : S.zeit;
    var shx = 0, shy = 0;
    if (S.shake > 0.01) {
      shx = (Math.random() - 0.5) * S.shake * 22;
      shy = (Math.random() - 0.5) * S.shake * 16;
    }
    ctx.save();
    if (shx || shy) ctx.translate(shx, shy);
    GRAFIK.zeichneHintergrund(ctx, biome.index, biome.next, biome.blend, weltX, zeit, S.qualitaet);
    var gruben = [];
    if (!imMenue) {
      for (var g = 0; g < S.hindernisse.length; g++) {
        var go = S.hindernisse[g];
        if (go.art !== "grube" || go.zerbrochen) continue;
        var gsx = go.x - weltX;
        if (gsx + go.w < -20 || gsx > W + 20) continue;
        gruben.push({ sx: gsx, w: go.w });
      }
    }
    GRAFIK.zeichneBoden(ctx, biome.index, biome.next, biome.blend, weltX, zeit, gruben, S.qualitaet);

    if (!imMenue) {
      for (var mi = 0; mi < S.muenzenListe.length; mi++) {
        var c = S.muenzenListe[mi];
        if (c.genommen) continue;
        var csx = c.x - weltX;
        if (csx < -70 || csx > W + 70) continue;
        GRAFIK.zeichneMuenze(ctx, c.art, csx, BODEN - c.h, c.phase + zeit * 6, zeit);
      }
      for (var hi = 0; hi < S.hindernisse.length; hi++) {
        var o = S.hindernisse[hi];
        if (o.zerbrochen || o.art === "grube") continue;
        var ox = o.x - weltX;
        if (ox + o.w < -80 || ox > W + 80) continue;
        var info = {};
        if (o.art === "walze") info.roll = weltX / 29;
        else if (o.art === "pendel") info.dx = pendelVersatz(o);
        GRAFIK.zeichneHindernis(ctx, o.art, biome.index, ox + o.w / 2, o.w, o.h, info, biome.next, biome.blend);
      }
      zeichneRekordGeist();
      zeichnePartnerGeist();
    }

    if (imMenue) {
      GRAFIK.zeichneGecko(ctx, PLAYER_X, BODEN, S.stil, {
        anim: "lauf", t: zeit, vy: 0, geist: false, alpha: 1, schild: false, magnet: 0,
        groundY: BODEN, blink: ((zeit % 3.4) < 0.11) ? 1 : 0, blick: 1
      });
    } else {
      var anim, feetY;
      var tot = S.phase === "tot" || ((S.phase === "ergebnis" || S.phase === "pause") && !S.lebt);
      if (tot) {
        anim = "treffer";
        feetY = BODEN - S.h + (S.todesArt === "grube" ? S.todFall : 0);
      } else if (S.phase === "countdown") {
        anim = "lauf"; feetY = BODEN;
      } else if (!S.onGround || S.h > 1) {
        anim = "sprung"; feetY = BODEN - S.h;
      } else if (S.ducking) {
        anim = "rutsch"; feetY = BODEN;
      } else if (S.phase === "ergebnis") {
        anim = "stehen"; feetY = BODEN - S.h;
      } else {
        anim = "lauf"; feetY = BODEN;
      }
      GRAFIK.zeichneGecko(ctx, PLAYER_X, feetY, S.stil, {
        anim: anim, t: S.phase === "countdown" ? S.attractZeit : S.zeit, vy: tot ? 0 : S.vy,
        geist: false, alpha: 1,
        schild: S.schild && S.lebt, schildBlinken: S.schild && S.unverwundbar > 0,
        magnet: S.lebt ? S.magnet : 0, groundY: BODEN,
        blink: ((S.zeit % 3.4) < 0.11) ? 1 : 0, spin: tot ? S.todSpin : 0, blick: 1
      });
    }

    if (!imMenue) {
      for (var pi = 0; pi < S.partikel.length; pi++) GRAFIK.zeichnePartikel(ctx, S.partikel[pi]);
    }
    ctx.restore();
  }

  /* --------------------------------------------------------------- API */
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function pruefeDaten(daten) {
    if (daten === undefined) return {};
    if (!daten || typeof daten !== "object" || Array.isArray(daten)) return null;
    return daten;
  }
  function stilNormalisieren(wert) {
    return STIL_NAMEN[wert] ? wert : "normal";
  }
  function stilUIAktualisieren() {
    var knoepfe = document.querySelectorAll("[data-gr-stil-wert]");
    for (var i = 0; i < knoepfe.length; i++) {
      var an = knoepfe[i].getAttribute("data-gr-stil-wert") === S.stil;
      knoepfe[i].classList.toggle("aktiv", an);
      knoepfe[i].setAttribute("aria-pressed", an ? "true" : "false");
    }
  }
  function stilSpeichern(wert) {
    var shared = SHARED_STIL[wert] || "klassisch";
    if (window.TGStil && typeof TGStil.setze === "function") {
      try { TGStil.setze(shared); return; } catch (e) { /* Fallback unten */ }
    }
    try { localStorage.setItem("tg-stil", shared); } catch (e) { /* egal */ }
  }
  function stilWaehlen(wert) {
    if (!STIL_NAMEN[wert]) return;
    stilSpeichern(wert);
    stilUebernehmen(wert);
    ton("klick");
  }
  function onlineStilMelden() {
    if (S.online.aktiv) emit("onlineStil", { stil: S.stil });
  }
  function stilUebernehmen(wert) {
    if (!STIL_NAMEN[wert]) return;
    var geaendert = S.stil !== wert;
    S.stil = wert;
    try {
      document.body.setAttribute("data-gr-stil", wert);
      document.documentElement.setAttribute("data-gr-stil", wert);
    } catch (e) { /* egal */ }
    stilUIAktualisieren();
    if (S.phase === "lobby" && S.online.aktiv) lobbyAktualisieren();
    if (geaendert && S.online.aktiv) emit("onlineStil", { stil: wert });
  }

  function onlineKonfigPruefen(roh) {
    if (!roh || typeof roh !== "object" || Array.isArray(roh)) return null;
    var erlaubt = ["status", "seed", "startAt", "eigeneId", "eigeneName", "partnerId", "partnerName", "partnerStil", "rolle", "resume", "jetzt"];
    for (var key in roh) {
      if (hat(roh, key) && erlaubt.indexOf(key) < 0) return null;
    }
    var status = typeof roh.status === "string" ? roh.status : "spiel";
    if (status !== "invited" && status !== "spiel" && status !== "ergebnis") return null;
    var rolle = roh.rolle === "guest" ? "guest" : (roh.rolle === "host" ? "host" : "");
    if (!rolle) return null;
    var o = {
      status: status, rolle: rolle,
      seed: Number(roh.seed) ? Number(roh.seed) >>> 0 : 0,
      startAt: Math.max(0, zahlOder(roh.startAt, 0)),
      eigeneId: typeof roh.eigeneId === "string" ? roh.eigeneId.slice(0, 80) : "",
      eigeneName: typeof roh.eigeneName === "string" ? roh.eigeneName.slice(0, 40) : "",
      partnerId: typeof roh.partnerId === "string" ? roh.partnerId.slice(0, 80) : "",
      partnerName: typeof roh.partnerName === "string" ? roh.partnerName.slice(0, 40) : "",
      partnerStil: stilNormalisieren(roh.partnerStil),
      jetzt: isFinite(Number(roh.jetzt)) && Number(roh.jetzt) > 0 ? Number(roh.jetzt) : Date.now(),
      resume: null
    };
    if (roh.resume !== undefined && roh.resume !== null) {
      if (typeof roh.resume !== "object" || Array.isArray(roh.resume)) return null;
      var r = roh.resume;
      o.resume = {
        distanz: clamp(zahlOder(r.distanz, 0), 0, MAX_DISTANZ_M),
        muenzen: Math.max(0, Math.floor(zahlOder(r.muenzen, 0))),
        lebt: r.lebt !== false, fertig: !!r.fertig,
        zeit: Math.max(0, zahlOder(r.zeit, 0))
      };
    }
    if (status === "spiel" && (!o.seed || !o.startAt)) return null;
    return o;
  }

  function apiStart(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    var k = konfiguration;
    if (k === undefined || k === null) k = {};
    if (!k || typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");
    var erlaubt = ["stil", "online"];
    for (var key in k) {
      if (hat(k, key) && erlaubt.indexOf(key) < 0) return fehler("unbekanntes-feld", { feld: key });
    }
    if (hat(k, "stil")) {
      if (typeof k.stil !== "string") return fehler("stil-muss-text-sein");
      if (!STIL_NAMEN[k.stil]) return fehler("unbekannter-stil");
    }
    var nurStil = hat(k, "stil") && !hat(k, "online");
    if (hat(k, "stil")) stilUebernehmen(k.stil);
    if (nurStil) return { ok: true, gestartet: false, stil: S.stil };
    var online = null;
    if (hat(k, "online")) {
      online = onlineKonfigPruefen(k.online);
      if (!online) return fehler("online-konfiguration-ungueltig");
    }
    if (!online) {
      if (S.phase === "spiel" && S.laeuft && !S.pausiert) return fehler("spiel-laeuft");
      var r = starteSolo();
      return { ok: true, gestartet: true, online: false, stil: S.stil, seed: r.seed };
    }
    var antwort = starteOnline(online);
    if (!antwort.ok) return antwort;
    return {
      ok: true, gestartet: online.status === "spiel" || online.status === "invited",
      online: true, stil: S.stil, status: online.status, rolle: online.rolle, seed: online.seed
    };
  }

  function apiEinstellungen() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    return kopie({
      stile: ["normal", "maedchen", "buben"],
      stil: S.stil,
      version: VERSION,
      optionen: S.optionen,
      rekord: { distanz: S.rekord.distanz, muenzen: S.rekord.muenzen, punkte: S.rekord.punkte }
    });
  }

  function apiZustand() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    var sichtbar = S.hindernisse.filter(function (o) {
      if (o.zerbrochen) return false;
      var sx = o.x - S.weltX;
      return sx + o.w > -20 && sx < W + 20;
    }).map(function (o) {
      return {
        art: o.art, meter: rund(o.x / PX_PER_M, 1), breite: o.w, hoehe: o.h,
        distanz: rund((o.x + o.w / 2 - PLAYER_X - S.weltX) / PX_PER_M, 2),
        sx: rund(o.x - S.weltX, 1)
      };
    });
    var gegenstaende = S.muenzenListe.filter(function (c) {
      if (c.genommen) return false;
      var sx = c.x - S.weltX;
      return sx > -40 && sx < W + 120;
    }).map(function (c) {
      return { art: c.art, x: rund(c.x, 1), hoehe: rund(c.h, 1), sx: rund(c.x - S.weltX, 1) };
    });
    var o = S.online;
    return kopie({
      version: VERSION,
      phase: S.phase,
      laeuft: Boolean(S.phase === "spiel" && S.laeuft && !S.pausiert),
      pausiert: Boolean(S.pausiert),
      startbildschirm: S.phase === "start",
      distanz: rund(S.distanz, 1),
      muenzen: S.muenzen,
      punkte: punkteBerechnen(),
      tempo: rund(S.temp, 1),
      gelebt: rund(S.zeit, 2),
      biom: S.biome ? S.biome.name : "Wald",
      biomIndex: S.biome ? S.biome.index : 0,
      biomName: S.biome ? S.biome.name : "Wald",
      lebt: Boolean(S.lebt),
      h: rund(Math.max(0, S.h), 1),
      duckend: Boolean(S.ducking),
      schild: Boolean(S.schild),
      magnet: rund(S.magnet, 1),
      hindernisse: sichtbar,
      gegenstaende: gegenstaende,
      rekord: { distanz: rund(S.rekord.distanz, 1), muenzen: S.rekord.muenzen, punkte: S.rekord.punkte },
      rekordGeist: Boolean(S.geistAktiv),
      ergebnis: S.ergebnis,
      online: {
        aktiv: Boolean(o.aktiv), status: o.status, seed: o.seed, startAt: o.startAt,
        eigeneId: o.eigeneId, eigeneName: o.eigeneName, partnerId: o.partnerId,
        partnerName: o.partnerName, rolle: o.rolle,
        partner: {
          name: o.partner.name, distanz: rund(o.partner.distanz, 1), muenzen: o.partner.muenzen,
          punkte: o.partner.punkte, h: rund(o.partner.h, 1), vy: rund(o.partner.vy || 0, 1), ducken: !!o.partner.ducken,
          lebt: o.partner.lebt !== false, fertig: !!o.partner.fertig,
          stil: stilNormalisieren(o.partner.stil), zeit: rund(o.partner.zeit || 0, 2),
          seq: o.partner.seq || 0, todesArt: o.partner.todesArt || ""
        },
        abstand: rund((o.partner.distanz || 0) - S.distanz, 1),
        partnerAktion: partnerAktionText(),
        netzDistanz: o.partnerNetz ? rund(o.partnerNetz.d, 1) : null,
        pufferAnzahl: o.partnerPuffer ? o.partnerPuffer.length : 0
      },
      stats: S.statistik
    });
  }

  function apiStartbildschirm() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    zeigeStart();
    return { ok: true };
  }
  function apiStop() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    zeigeStart();
    return { ok: true };
  }
  function apiPause() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert || S.online.aktiv) return fehler("spiel-laeuft-nicht");
    pausieren();
    return { ok: true, pausiert: true };
  }
  function apiResume() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (S.phase !== "pause" || !S.pausiert) return fehler("spiel-laeuft-nicht");
    fortsetzen();
    return { ok: true, pausiert: false };
  }
  function apiWhenReady() {
    if (bereit) return Promise.resolve({ ok: true, version: VERSION });
    return bereitVersprechen;
  }

  function apiAktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string") return fehler("unbekannte-aktion");
    var d = pruefeDaten(daten);
    if (d === null) return fehler("daten-muessen-objekt-sein");
    var bekannt = [
      "start", "nochmal", "sprung", "ducken", "pause", "weiter",
      "onlineStand", "onlineWeg", "onlineAufgeben", "onlineStarten",
      "onlineNochmal", "onlineVerlassen", "vorspulen", "strecke"
    ];
    if (bekannt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "start") return apiStart(d);
    if (name === "nochmal") {
      if (S.online.aktiv) {
        if (S.phase !== "ergebnis") return fehler("aktion-nicht-erlaubt");
        if (S.ergebnis && S.ergebnis.grund === "ausstehend") return fehler("ergebnis-ausstehend");
        emit("onlineNochmal", {});
        return { ok: true, online: true };
      }
      if (S.phase === "spiel" && S.laeuft) return fehler("spiel-laeuft");
      starteSolo();
      return { ok: true };
    }
    if (name === "sprung") {
      if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("spiel-laeuft-nicht");
      sprungAktion();
      return { ok: true, h: rund(Math.max(0, S.h), 1), onGround: S.onGround };
    }
    if (name === "ducken") {
      if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("spiel-laeuft-nicht");
      var an = d.an !== false;
      setzeDuck("tastatur", an);
      return { ok: true, duckend: !!S.ducking };
    }
    if (name === "pause") return apiPause();
    if (name === "weiter") return apiResume();
    if (name === "onlineStand") {
      if (!S.online.aktiv) return fehler("aktion-nicht-erlaubt");
      onlineStandVerarbeiten(d);
      return { ok: true };
    }
    if (name === "onlineWeg") {
      onlineWegVerarbeiten(d);
      return { ok: true };
    }
    if (name === "onlineAufgeben") {
      if (!S.online.aktiv || !(S.phase === "spiel" || S.phase === "countdown")) return fehler("aktion-nicht-erlaubt");
      emit("onlineAufgeben", {});
      return { ok: true };
    }
    if (name === "onlineStarten") {
      if (!S.online.aktiv || S.online.rolle !== "host" || !S.online.partnerId || S.phase !== "lobby") return fehler("aktion-nicht-erlaubt");
      emit("onlineStarten", {});
      return { ok: true };
    }
    if (name === "onlineNochmal") {
      if (!S.online.aktiv || S.phase !== "ergebnis") return fehler("aktion-nicht-erlaubt");
      if (S.ergebnis && S.ergebnis.grund === "ausstehend") return fehler("ergebnis-ausstehend");
      emit("onlineNochmal", {});
      return { ok: true };
    }
    if (name === "onlineVerlassen") { emit("onlineVerlassen", {}); return { ok: true }; }
    if (name === "vorspulen") {
      return vorspulen(d.sekunden !== undefined ? d.sekunden : d.sek);
    }
    if (name === "strecke") {
      var seed = (Number(d.seed) >>> 0) || 1;
      var bis = d.bisMeter !== undefined ? d.bisMeter : d.bis;
      var k = streckeBauen(seed, bis);
      return {
        ok: true, seed: seed, pxPerM: PX_PER_M,
        biome: GRAFIK.BIOME.map(function (b) { return b.name; }),
        hindernisse: k.hindernisse, muenzen: k.muenzen, extras: k.extras
      };
    }
    return fehler("unbekannte-aktion");
  }

  function apiBauen() {
    var api = {};
    Object.defineProperty(api, "version", { value: VERSION, enumerable: true });
    Object.defineProperty(api, "bereit", { get: function () { return bereit; }, enumerable: true });
    api.whenReady = function () { return apiWhenReady(); };
    api.start = function (k) { try { return apiStart(k); } catch (e) { return fehler("interner-fehler"); } };
    api.einstellungen = function () { try { return apiEinstellungen(); } catch (e) { return fehler("interner-fehler"); } };
    api.zustand = function () { try { return apiZustand(); } catch (e) { return fehler("interner-fehler"); } };
    api.startbildschirm = function () { try { return apiStartbildschirm(); } catch (e) { return fehler("interner-fehler"); } };
    api.stop = function () { try { return apiStop(); } catch (e) { return fehler("interner-fehler"); } };
    api.pause = function () { try { return apiPause(); } catch (e) { return fehler("interner-fehler"); } };
    api.resume = function () { try { return apiResume(); } catch (e) { return fehler("interner-fehler"); } };
    api.aktion = function (name, daten) { try { return apiAktion(name, daten); } catch (e) { return fehler("interner-fehler"); } };
    return Object.freeze(api);
  }

  /* ---------------------------------------------------------------- Schleife */
  function messeQualitaet(dt) {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert) { S.bildFenster.n = 0; S.bildFenster.summe = 0; return; }
    var f = S.bildFenster;
    f.n++; f.summe += dt;
    if (f.n < 90) return;
    var schnitt = f.summe / f.n;
    if (schnitt > 0.036) S.qualitaet = 0;
    else if (schnitt < 0.021 && S.qualitaet < 1) S.qualitaet = 1;
    f.n = 0; f.summe = 0;
  }

  function vorschauZeichnen() {
    if (!dom.vorschau || !dom.vorschau.length) return;
    if (S.phase !== "start" && S.phase !== "lobby") return;
    for (var i = 0; i < dom.vorschau.length; i++) {
      var v = dom.vorschau[i];
      if (!v.ctx) continue;
      v.ctx.setTransform(2, 0, 0, 2, 0, 0);
      GRAFIK.zeichneVorschau(v.ctx, 132, 88, v.stil, S.attractZeit + i * 0.35);
    }
  }

  function schleife(ts) {
    window.requestAnimationFrame(schleife);
    var dt = zuletztFrame ? (ts - zuletztFrame) / 1000 : 0;
    zuletztFrame = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.05) dt = 0.05;
    if (S.phase === "countdown") {
      var rem = S.countdownBis - onlineUhrJetzt();
      if (rem <= 0) {
        countdownBeenden();
      } else {
        var text = rem > 10500 ? "GLEICH GEHT'S LOS" : String(Math.max(1, Math.ceil(rem / 1000)));
        if (text !== S.countdownLetzterText) {
          S.countdownLetzterText = text;
          if (dom.countdown) {
            dom.countdown.hidden = false;
            dom.countdown.textContent = text;
            dom.countdown.classList.toggle("klein", text.length > 2);
          }
          var zc = parseInt(text, 10);
          if (isFinite(zc) && zc >= 1 && zc <= 3) ton("tick");
        }
      }
    }
    if (S.phase === "spiel" && S.laeuft && !S.pausiert) {
      updateSpiel(dt);
      messeQualitaet(dt);
      partikelAktualisieren(dt);
      if (S.phase === "spiel" && S.online.aktiv) {
        var jetztMs = Date.now();
        if (jetztMs - letzteSyncZeit >= 100) {
          letzteSyncZeit = jetztMs;
          sendeSync();
        }
      }
    } else if (S.phase === "tot") {
      updateTod(dt);
    } else if (S.phase === "ergebnis") {
      partikelAktualisieren(dt);
    }
    if (S.online.aktiv && (S.phase === "spiel" || S.phase === "countdown" || S.phase === "tot")) {
      onlinePartnerAktualisieren(dt);
    }
    if (S.phase === "start" || S.phase === "lobby") {
      S.attractZeit += dt;
      S.attractDistanz += dt * 12;
    }
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.5);
    if (S.phase !== "start" && S.phase !== "lobby" && S.phase !== "pause") {
      if (ts - letzteHudZeit > 70) { letzteHudZeit = ts; hudAktualisieren(); }
    }
    musikPflegen();
    zeichnen();
    vorschauZeichnen();
  }

  /* ---------------------------------------------------------------- Start */
  function initialisieren() {
    dom = {
      rahmen: $("grRahmen"),
      start: $("startBildschirm"), lobby: $("lobbyBildschirm"), pause: $("pauseBildschirm"),
      ergebnis: $("ergebnisBildschirm"), onlineWeg: $("onlineWeg"),
      hud: $("hud"), hudDistanz: $("hudDistanz"), hudMuenzen: $("hudMuenzen"), hudPunkte: $("hudPunkte"),
      hudBiom: $("hudBiom"), hudRekord: $("hudRekord"), hudSchild: $("hudSchild"), hudMagnet: $("hudMagnet"),
      gegner: $("gegnerAnzeige"), gegnerName: $("gegnerName"), gegnerWert: $("gegnerWert"), gegnerStatus: $("gegnerStatus"), gegnerAbstand: $("gegnerAbstand"),
      banner: $("banner"), countdown: $("countdown"),
      startKnopf: $("startKnopf"), geistKnopf: $("geistKnopf"), soundKnopf: $("soundKnopf"), musikKnopf: $("musikKnopf"),
      startRekord: $("startRekord"), startRekordMuenzen: $("startRekordMuenzen"),
      lobbyText: $("lobbyText"), lobbyPaare: $("lobbyPaare"), lobbyStartKnopf: $("lobbyStartKnopf"),
      lobbyHinweis: $("lobbyHinweis"), lobbyVerlassen: $("lobbyVerlassen"),
      weiterKnopf: $("weiterKnopf"), pauseNeustart: $("pauseNeustart"), pauseStart: $("pauseStart"),
      ergebnisMarke: $("ergebnisMarke"), ergebnisTitel: $("ergebnisTitel"), ergebnisText: $("ergebnisText"),
      ergebnisWerte: $("ergebnisWerte"), ergebnisWarten: $("ergebnisWarten"),
      ergebnisNochmal: $("ergebnisNochmal"), ergebnisZweit: $("ergebnisZweit"),
      onlineWegText: $("onlineWegText"), onlineWegSolo: $("onlineWegSolo"), onlineWegChat: $("onlineWegChat"),
      toast: $("toast"), sr: $("srMeldung"),
      pauseKnopf: $("pauseKnopf"), aufgebenKnopf: $("aufgebenKnopf"), vollbild: $("vollbildKnopf"),
      touch: $("touchSteuerung"), touchSprung: $("touchSprung"), touchDuck: $("touchDuck")
    };
    canvas = $("feld");
    ctx = canvas ? canvas.getContext("2d") : null;
    dom.vorschau = [];
    var vorschauKnoepfe = document.querySelectorAll("[data-gr-vorschau]");
    for (var vi = 0; vi < vorschauKnoepfe.length; vi++) {
      var vc = vorschauKnoepfe[vi];
      dom.vorschau.push({ canvas: vc, ctx: vc.getContext("2d"), stil: vc.getAttribute("data-gr-vorschau") });
    }
    S.optionen = optionenLaden();
    S.rekord = rekordLaden();
    var startStil = "normal";
    if (window.TGStil) {
      try {
        var lokal = TGStil.lokal(SHARED_STIL);
        if (STIL_NAMEN[lokal]) startStil = lokal;
      } catch (e) { /* shared ist optional */ }
      try {
        if (TGStil.beiWechsel) TGStil.beiWechsel(function (wert) {
          var neu = SHARED_ZU_STIL[wert];
          if (neu) stilUebernehmen(neu);
        });
      } catch (e) { /* egal */ }
    }
    stilUebernehmen(startStil);
    if (dom.vollbild && window.TGSpiel && TGSpiel.vollbild && typeof TGSpiel.vollbild.knopf === "function") {
      try {
        TGSpiel.vollbild.knopf(dom.vollbild, {
          textAn: "Vollbild aus", textAus: "Vollbild",
          titelAn: "Vollbild verlassen (Escape)", titelAus: "Vollbild einschalten"
        });
      } catch (e) { /* egal */ }
    }
    touchFaehig = istTouchGeraet();
    if (dom.hud) dom.hud.hidden = true;
    if (dom.touch) dom.touch.hidden = true;
    bindeEingaben();
    zeigeStart();
    window.GeckoRunner = apiBauen();
    bereit = true;
    if (loeseBereit) loeseBereit({ ok: true, version: VERSION });
    window.requestAnimationFrame(schleife);
    setTimeout(function () { emit("bereit", { version: VERSION }); }, 0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialisieren, { once: true });
  else initialisieren();
})();
