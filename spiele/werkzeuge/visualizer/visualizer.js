/* Gecko Visualizer – App, Audioanalyse, Übergänge, Bedienung, Qualität. */
(function () {
  'use strict';

  const SPEICHER = 'tg-visualizer-v1';
  const STANDARD = {
    favoriten: [], kat: 'alle', auto: true, wechsel: 40, zufall: false,
    empfindlich: 1.1, intensitaet: 1.0, qualitaet: 'auto', letzte: '', lautstaerke: 0.8
  };
  let S = Object.assign({}, STANDARD);
  try {
    const g = JSON.parse(localStorage.getItem(SPEICHER) || '{}');
    if (g && typeof g === 'object') S = Object.assign(S, g);
  } catch (e) { /* Speicher nicht verfügbar */ }
  if (!Array.isArray(S.favoriten)) S.favoriten = [];
  S.wechsel = Math.min(180, Math.max(6, Number(S.wechsel) || 40));
  S.empfindlich = Math.min(2.4, Math.max(0.4, Number(S.empfindlich) || 1.1));
  S.intensitaet = Math.min(2, Math.max(0.3, Number(S.intensitaet) || 1));
  S.lautstaerke = Math.min(1, Math.max(0, Number(S.lautstaerke)));
  if (isNaN(S.lautstaerke)) S.lautstaerke = 0.8;
  if (!['auto', 'hoch', 'mittel', 'niedrig'].includes(S.qualitaet)) S.qualitaet = 'auto';
  function sichern() {
    try {
      localStorage.setItem(SPEICHER, JSON.stringify(S));
      if (typeof TGStil !== 'undefined' && TGStil && typeof TGStil.speichern === 'function') { /* Stil bleibt unberührt */ }
    } catch (e) { /* z.B. privater Modus */ }
  }

  const $ = function (id) { return document.getElementById(id); };
  const el = {
    buehne: $('buehne'), b1: $('b1'), b2: $('b2'), bc: $('bc'), start: $('start'), ui: $('ui'),
    szeneName: $('szene-name'), szeneKat: $('szene-kat'), tonText: $('ton-text'),
    knopfFav: $('knopf-fav'), knopfVoll: $('knopf-voll'),
    knopfZurueck: $('knopf-zurueck'), knopfPlay: $('knopf-play'), iconPlay: $('icon-play'), iconPause: $('icon-pause'),
    knopfWeiter: $('knopf-weiter'), knopfBib: $('knopf-bib'), knopfQuelle: $('knopf-quelle'), knopfOpt: $('knopf-opt'),
    panelBibliothek: $('panel-bibliothek'), suche: $('suche'), katLeiste: $('kat-leiste'), szeneRaster: $('szene-raster'),
    panelQuelle: $('panel-quelle'), lautstaerke: $('lautstaerke'), lautWert: $('laut-wert'),
    playlistWrap: $('playlist-wrap'), playlist: $('playlist'), knopfBeenden: $('knopf-beenden'),
    panelOptionen: $('panel-optionen'), optAuto: $('opt-auto'), optWechsel: $('opt-wechsel'), wechselWert: $('wechsel-wert'),
    optZufall: $('opt-zufall'), optEmpf: $('opt-empf'), empfWert: $('empf-wert'), optIntens: $('opt-intens'),
    intensWert: $('intens-wert'), qualiHinweis: $('quali-hinweis'), qualiSegmente: $('quali-segmente'),
    hinweis: $('hinweis'), datei: $('datei'), tonDatei: $('ton-datei'), startText: $('start-text')
  };

  /* ---------------------------------------------------------------- Szenen */
  const KATS = ['Fraktale', 'Räume', 'Flüssig', 'Kosmos', 'Show', 'Ruhig', 'Geometrie'];
  const szenen = [];
  for (const e of (window.TGEffekte || [])) {
    szenen.push({ id: 'e:' + e.id, art: 'eigen', name: e.name, kat: e.kat, glsl: e.glsl, such: (e.name + ' ' + e.kat).toLowerCase() });
  }
  const presetListe = [];
  function nimmPresets(lib) {
    if (!lib) return;
    let p = null;
    try { p = lib.getPresets ? lib.getPresets() : null; } catch (e) { p = null; }
    if (!p) return;
    for (const name of Object.keys(p)) {
      if (presetListe.some(x => x.name === name)) continue;
      presetListe.push({ name: name, preset: p[name] });
    }
  }
  nimmPresets(window.butterchurnPresets);
  nimmPresets(window.butterchurnPresetsExtra);
  nimmPresets(window.butterchurnPresetsExtra2);
  presetListe.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  for (const p of presetListe) {
    szenen.push({ id: 'm:' + p.name, art: 'milkdrop', name: p.name, preset: p.preset, kat: 'MilkDrop', such: (p.name + ' milkdrop').toLowerCase() });
  }
  const nachId = new Map(szenen.map(s => [s.id, s]));
  const ANZAHL_EIGEN = (window.TGEffekte || []).length;
  const ANZAHL_MILKDROP = presetListe.length;
  // Reihenfolge fuer „Alle“: eigene Effekte gleichmaessig zwischen die
  // MilkDrop-Vorlagen mischen, damit ein automatischer Durchlauf abwechslungsreich bleibt.
  const alleReihenfolge = (function () {
    const eigen = szenen.filter(s => s.art === 'eigen');
    const milk = szenen.filter(s => s.art !== 'eigen');
    if (!eigen.length) return szenen.slice();
    if (!milk.length) return eigen.slice();
    const block = Math.max(1, Math.round(milk.length / eigen.length));
    const liste = [];
    let mi = 0, ei = 0;
    while (ei < eigen.length || mi < milk.length) {
      if (ei < eigen.length) { liste.push(eigen[ei]); ei++; }
      for (let k = 0; k < block && mi < milk.length; k++) { liste.push(milk[mi]); mi++; }
    }
    return liste;
  })();
  const wunschStart = S.letzte && nachId.has(S.letzte) ? S.letzte : '';

  /* ------------------------------------------------------------------ Audio */
  let ac = null, analyse = null, butterAnalyse = null, bus = null;
  let freqDaten = null, zeitDaten = null, spektrumDaten = null, freqAlt = null;
  let mediaKnoten = null, quellKnoten = null, quellStream = null, demoSynth = null;
  let quelle = 'keine', laeuft = false, testModus = false, testAudio = null;
  const tracks = [];
  let trackIdx = 0;
  let bassSchnitt = 0.05, letzterBeat = -10, fluxGlatt = 0;
  const A = { bass: 0, mid: 0, hoehen: 0, pegel: 0, beat: 0, flux: 0 };

  function audioStarten() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { ac = new AC(); }
    bus = ac.createGain();
    bus.gain.value = 1;
    analyse = ac.createAnalyser();
    analyse.fftSize = 2048;
    analyse.smoothingTimeConstant = 0.78;
    analyse.minDecibels = -95;
    analyse.maxDecibels = -15;
    butterAnalyse = ac.createAnalyser();
    butterAnalyse.fftSize = 2048;
    butterAnalyse.smoothingTimeConstant = 0.65;
    bus.connect(analyse);
    bus.connect(butterAnalyse);
    freqDaten = new Uint8Array(analyse.frequencyBinCount);
    zeitDaten = new Float32Array(analyse.fftSize);
    freqAlt = new Uint8Array(analyse.frequencyBinCount);
    spektrumDaten = new Uint8Array(256 * 4);
    return ac;
  }
  function audioFortsetzen() {
    if (!ac) return Promise.resolve();
    if (ac.state === 'suspended') {
      try { return ac.resume(); } catch (e) { /* egal */ }
    }
    return Promise.resolve();
  }

  function analysieren(dt) {
    if (!spektrumDaten) { spektrumDaten = new Uint8Array(256 * 4); }
    if (testAudio) {
      A.bass = testAudio.bass; A.mid = testAudio.mid; A.hoehen = testAudio.hoehen;
      A.pegel = testAudio.pegel; A.beat = testAudio.beat; A.flux = testAudio.flux;
      for (let i = 0; i < 256; i++) {
        const x = i / 255;
        const v = Math.min(1, Math.max(0,
          testAudio.bass * (1 - x) * 0.9 +
          testAudio.mid * Math.exp(-Math.pow((x - 0.45) * 3.2, 2)) +
          testAudio.hoehen * Math.exp(-Math.pow((x - 0.85) * 4.0, 2)) * 0.9));
        spektrumDaten[i * 4] = spektrumDaten[i * 4 + 1] = spektrumDaten[i * 4 + 2] = (v * 255) | 0;
        spektrumDaten[i * 4 + 3] = 255;
      }
      return;
    }
    if (!analyse) {
      A.bass = A.mid = A.hoehen = A.pegel = A.beat = A.flux = 0;
      spektrumDaten.fill(0);
      return;
    }
    analyse.getByteFrequencyData(freqDaten);
    analyse.getFloatTimeDomainData(zeitDaten);
    const bins = freqDaten.length;
    const hz = (ac.sampleRate * 0.5) / bins;
    function band(lo, hi) {
      const a = Math.max(1, Math.round(lo / hz));
      const b = Math.min(bins - 1, Math.max(a, Math.round(hi / hz)));
      let s = 0;
      for (let i = a; i <= b; i++) s += freqDaten[i];
      return s / (b - a + 1) / 255;
    }
    const rB = band(28, 150), rM = band(250, 2000), rH = band(2500, 12000);
    let sum = 0;
    for (let i = 0; i < zeitDaten.length; i += 2) sum += zeitDaten[i] * zeitDaten[i];
    const rms = Math.sqrt(sum * 2 / zeitDaten.length);
    const emp = S.empfindlich;
    const zielB = Math.min(1.8, Math.pow(rB, 0.8) * emp * 1.35);
    const zielM = Math.min(1.8, Math.pow(rM, 0.8) * emp * 1.5);
    const zielH = Math.min(1.8, Math.pow(rH, 0.75) * emp * 1.9);
    const zielP = Math.min(1.8, Math.pow(rms, 0.8) * emp * 3.2);
    const auf = 1 - Math.exp(-dt * 16), ab = 1 - Math.exp(-dt * 3.6);
    A.bass += (zielB - A.bass) * (zielB > A.bass ? auf : ab);
    A.mid += (zielM - A.mid) * (zielM > A.mid ? auf : ab);
    A.hoehen += (zielH - A.hoehen) * (zielH > A.hoehen ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 4.2));
    A.pegel += (zielP - A.pegel) * (zielP > A.pegel ? 1 - Math.exp(-dt * 12) : ab);
    // Rhythmus: Bass-Spitzen gegen gleitenden Mittelwert
    bassSchnitt += (rB - bassSchnitt) * Math.min(1, dt * 2.2);
    const jetzt = performance.now() / 1000;
    if (rB > bassSchnitt * 1.28 + 0.045 && jetzt - letzterBeat > 0.17 && rB * emp > 0.07) {
      letzterBeat = jetzt;
      A.beat = Math.min(1.4, 0.72 + (rB / Math.max(0.05, bassSchnitt) - 1.2) * 0.5);
    }
    A.beat *= Math.exp(-dt * 4.3);
    // Musikalische Veränderung: Spektralfluss
    let fl = 0;
    for (let i = 3; i < 200; i++) {
      const d = freqDaten[i] - freqAlt[i];
      if (d > 0) fl += d;
    }
    fluxGlatt += (fl / (197 * 255) - fluxGlatt) * Math.min(1, dt * 9);
    A.flux = Math.min(1.6, fluxGlatt * emp * 4.2);
    freqAlt.set(freqDaten);
    // Spektrumstextur, logarithmisch von 35 Hz bis 16 kHz
    const fLo = 35, fHi = Math.min(16000, ac.sampleRate * 0.48);
    for (let i = 0; i < 256; i++) {
      const f0 = fLo * Math.pow(fHi / fLo, i / 256);
      const f1 = fLo * Math.pow(fHi / fLo, (i + 1) / 256);
      const a = Math.min(bins - 1, Math.floor(f0 / hz));
      const b = Math.min(bins - 1, Math.max(a, Math.floor(f1 / hz)));
      let m = 0;
      for (let k = a; k <= b; k++) m += freqDaten[k];
      let v = m / (b - a + 1) / 255;
      v = Math.min(1, Math.pow(v, 0.75) * emp * 1.5 * (1 + 1.1 * i / 256));
      spektrumDaten[i * 4] = spektrumDaten[i * 4 + 1] = spektrumDaten[i * 4 + 2] = (v * 255) | 0;
      spektrumDaten[i * 4 + 3] = 255;
    }
  }

  /* ------------------------------------------------------------ Demo-Synth */
  function DemoKlang(ctx, zielBus, ausgang, laut) {
    this.ac = ctx;
    this.bus = zielBus;
    this.master = ctx.createGain();
    this.master.gain.value = laut * 0.85;
    this.master.connect(zielBus);
    this.master.connect(ausgang);
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.rauschen = buf;
    this.komp = ctx.createDynamicsCompressor();
    this.komp.threshold.value = -16;
    this.komp.ratio.value = 4;
    this.komp.connect(this.master);
    this.bpm = 96;
    this.stepDauer = 60 / this.bpm / 4;
    this.next = ctx.currentTime + 0.12;
    this.step = 0;
    this.pausiert = false;
    this.gestoppt = false;
    this.tick = this.tick.bind(this);
    this.timer = null;
  }
  DemoKlang.prototype.start = function () {
    this.tick();
    this.timer = setInterval(this.tick, 90);
  };
  DemoKlang.prototype.stop = function () {
    this.gestoppt = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { this.master.disconnect(); } catch (e) { /* egal */ }
  };
  DemoKlang.prototype.setzePause = function (an) {
    this.pausiert = !!an;
    const t = this.ac.currentTime;
    try {
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(an ? 0.0001 : S.lautstaerke * 0.85, t, 0.03);
    } catch (e) { /* egal */ }
    if (!an) this.next = t + 0.06;
  };
  DemoKlang.prototype.setzeLaut = function (laut) {
    if (this.pausiert) return;
    try { this.master.gain.setTargetAtTime(laut * 0.85, this.ac.currentTime, 0.03); } catch (e) { /* egal */ }
  };
  DemoKlang.prototype.tick = function () {
    if (this.gestoppt) return;
    const jetzt = this.ac.currentTime;
    if (this.pausiert) { this.next = jetzt + 0.06; return; }
    if (this.next < jetzt - 0.4) this.next = jetzt + 0.02;
    while (this.next < jetzt + 0.24) {
      try { this.spiele(this.step, this.next); } catch (e) { /* einzelne Note egal */ }
      this.step++;
      this.next += this.stepDauer;
    }
  };
  DemoKlang.prototype.ton = function (freq, t, dauer, typ, laut, ziel, gleit) {
    const osc = this.ac.createOscillator();
    const g = this.ac.createGain();
    osc.type = typ;
    osc.frequency.setValueAtTime(freq, t);
    if (gleit) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * gleit), t + dauer);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(laut, t + Math.min(0.02, dauer * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    osc.connect(g);
    g.connect(ziel || this.komp);
    osc.start(t);
    osc.stop(t + dauer + 0.06);
  };
  DemoKlang.prototype.pluck = function (freq, t, dauer, laut, cutoff) {
    const osc = this.ac.createOscillator();
    const osc2 = this.ac.createOscillator();
    const f = this.ac.createBiquadFilter();
    const g = this.ac.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc2.type = 'sawtooth';
    osc2.frequency.value = freq * 1.005;
    osc2.detune.value = 4;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.25), t + dauer);
    f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(laut, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    osc.connect(f);
    osc2.connect(f);
    f.connect(g);
    g.connect(this.komp);
    osc.start(t); osc2.start(t);
    osc.stop(t + dauer + 0.05); osc2.stop(t + dauer + 0.05);
  };
  DemoKlang.prototype.rausch = function (t, dauer, laut, typ, freq, q, anstieg) {
    const src = this.ac.createBufferSource();
    src.buffer = this.rauschen;
    src.loop = true;
    const f = this.ac.createBiquadFilter();
    f.type = typ;
    f.frequency.value = freq;
    f.Q.value = q || 0.8;
    const g = this.ac.createGain();
    if (anstieg) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(laut, t + dauer);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer + 0.05);
    } else {
      g.gain.setValueAtTime(laut, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    }
    src.connect(f);
    f.connect(g);
    g.connect(this.komp);
    src.start(t);
    src.stop(t + dauer + 0.1);
  };
  DemoKlang.prototype.spiele = function (step, t) {
    const pos = step % 16;
    const bar = Math.floor(step / 16);
    const takt = bar % 4;
    const akkorde = [
      [110.00, 130.81, 164.81, 220.00],
      [87.31, 110.00, 130.81, 174.61],
      [130.81, 164.81, 196.00, 261.63],
      [98.00, 123.47, 146.83, 196.00]
    ];
    const ak = akkorde[takt];
    const root = ak[0];
    // Flächenakkord je Takt
    if (pos === 0) {
      const pd = this.stepDauer * 16 * 0.97;
      for (const freq of ak) {
        for (const det of [-7, 7]) {
          const osc = this.ac.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = freq * 2;
          osc.detune.value = det;
          const lp = this.ac.createBiquadFilter();
          lp.type = 'lowpass';
          lp.Q.value = 0.7;
          lp.frequency.setValueAtTime(500 + 180 * Math.sin(bar * 0.7), t);
          lp.frequency.linearRampToValueAtTime(1100 + 500 * Math.sin(bar * 0.43 + 1), t + pd * 0.5);
          lp.frequency.linearRampToValueAtTime(620, t + pd);
          const g = this.ac.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.026, t + pd * 0.28);
          g.gain.setValueAtTime(0.026, t + pd * 0.72);
          g.gain.linearRampToValueAtTime(0.0001, t + pd);
          osc.connect(lp); lp.connect(g); g.connect(this.komp);
          osc.start(t); osc.stop(t + pd + 0.06);
        }
      }
    }
    // Schlagzeug
    if (pos % 4 === 0 || (takt % 2 === 1 && pos === 14)) {
      this.ton(135, t, pos % 4 === 0 ? 0.28 : 0.18, 'sine', pos % 4 === 0 ? 0.8 : 0.4, this.komp, 0.34);
    }
    if (pos === 4 || pos === 12) {
      this.rausch(t, 0.15, 0.14, 'bandpass', 1900, 1.1);
      this.ton(185, t, 0.08, 'triangle', 0.1);
    }
    if (pos % 4 === 2) this.rausch(t, 0.045, 0.065, 'highpass', 7600, 0.7);
    if (pos % 2 === 1 && takt === 3) this.rausch(t, 0.03, 0.03, 'highpass', 9000, 0.7);
    // Bass
    if (pos % 2 === 0) {
      const muster = [0, 0, 7, 0, -5, 0, 7, 12];
      const f = root * Math.pow(2, muster[Math.floor(pos / 2) % 8] / 12);
      this.ton(f, t, this.stepDauer * 1.75, 'sine', 0.26);
      this.ton(f * 2, t, this.stepDauer * 0.9, 'triangle', 0.055);
    }
    // Arpeggio / Melodie
    const arp = [0, -1, 2, 1, 3, 2, -1, 3, 0, 2, 3, -1, 1, 3, 2, -1];
    const ai = arp[pos];
    if (ai >= 0) {
      const ok = takt % 2 === 0 ? 4 : 2;
      this.pluck(ak[ai] * ok, t, 0.24, 0.045, 2300 + 900 * Math.sin(bar * 0.5 + pos));
    }
    // Rauschen als Steigerung vor dem Akkordwechsel
    if (bar % 4 === 3 && pos === 8) {
      this.rausch(t, this.stepDauer * 7.8, 0.055, 'highpass', 1400, 0.9, true);
    }
  };

  /* -------------------------------------------------------- Quellensteuerung */
  function hinweis(text, dauer) {
    if (!el.hinweis) return;
    el.hinweis.textContent = text;
    el.hinweis.hidden = false;
    el.hinweis.style.opacity = '1';
    clearTimeout(hinweis._t);
    hinweis._t = setTimeout(function () {
      el.hinweis.style.opacity = '0';
      setTimeout(function () { if (el.hinweis.style.opacity === '0') el.hinweis.hidden = true; }, 320);
    }, dauer || 3600);
  }

  function tonAnzeige(text) { el.tonText.textContent = text || ''; }

  function quellenBeenden() {
    if (el.tonDatei) {
      try { el.tonDatei.pause(); } catch (e) { /* egal */ }
      try { el.tonDatei.removeAttribute('src'); el.tonDatei.load(); } catch (e) { /* egal */ }
    }
    if (quellStream) {
      try { quellStream.getTracks().forEach(t => t.stop()); } catch (e) { /* egal */ }
      quellStream = null;
    }
    if (quellKnoten) {
      try { quellKnoten.disconnect(); } catch (e) { /* egal */ }
      quellKnoten = null;
    }
    if (demoSynth) {
      try { demoSynth.stop(); } catch (e) { /* egal */ }
      demoSynth = null;
    }
    laeuft = false;
  }

  function startVerbergen() {
    el.start.classList.add('weg');
    document.body.classList.remove('starten');
    setTimeout(function () {
      if (!document.body.classList.contains('starten')) el.start.hidden = true;
    }, 680);
  }
  function startZeigen() {
    el.start.hidden = false;
    void el.start.offsetWidth;
    el.start.classList.remove('weg');
    document.body.classList.add('starten');
  }

  function quelleAktivieren(art, titel) {
    quelle = art;
    laeuft = true;
    startVerbergen();
    wechselSeit = 0;
    letzteAktivitaet = performance.now();
    if (el.buehne.classList.contains('ruhig')) el.buehne.classList.remove('ruhig');
    tonAnzeige(titel || '');
    playIconAktualisieren();
    if (panelOffen) panelSchliessen(true);
    const zielId = wunschStart;
    if (zielId && nachId.has(zielId) && (!aktiv || aktiv.sz.id !== zielId)) {
      if (nachId.get(zielId).art === 'eigen' || ac) zeige(nachId.get(zielId));
    }
    quellePanelAktualisieren();
    audioFortsetzen();
  }

  function starteDemo() {
    const c = audioStarten();
    if (!c) { hinweis('Web Audio wird von diesem Browser nicht unterstützt.'); return; }
    quellenBeenden();
    demoSynth = new DemoKlang(ac, bus, ac.destination, S.lautstaerke);
    demoSynth.start();
    quelleAktivieren('demo', 'Demo-Sound');
  }

  function spieleTrack(i) {
    if (!tracks.length) return;
    trackIdx = (i + tracks.length) % tracks.length;
    const t = tracks[trackIdx];
    quelle = 'datei';
    if (!mediaKnoten) {
      try {
        mediaKnoten = ac.createMediaElementSource(el.tonDatei);
        mediaKnoten.connect(bus);
        mediaKnoten.connect(ac.destination);
      } catch (e) { /* MediaElementSource bereits gesetzt */ }
    }
    try { el.tonDatei.pause(); } catch (e) { /* egal */ }
    el.tonDatei.src = t.url;
    el.tonDatei.volume = S.lautstaerke;
    const p = el.tonDatei.play();
    if (p && p.then) {
      p.then(function () { quelleAktivieren('datei', '♪ ' + t.name); })
        .catch(function () { hinweis('Wiedergabe blockiert – bitte noch einmal tippen.'); });
    } else {
      quelleAktivieren('datei', '♪ ' + t.name);
    }
    playlistAktualisieren();
  }

  async function starteMikro() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      hinweis('Mikrofon wird von diesem Browser nicht unterstützt.');
      return;
    }
    const c = audioStarten();
    if (!c) { hinweis('Web Audio wird von diesem Browser nicht unterstützt.'); return; }
    await audioFortsetzen();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      quellenBeenden();
      quellStream = stream;
      quellKnoten = ac.createMediaStreamSource(stream);
      quellKnoten.connect(bus);
      const spur = stream.getAudioTracks()[0];
      if (spur) spur.addEventListener('ended', function () { if (quelle === 'mikro') quelleBeenden(); });
      quelleAktivieren('mikro', 'Mikrofon');
    } catch (e) {
      console.warn('Mikrofon nicht verfügbar:', e);
      hinweis('Mikrofon nicht verfügbar oder abgelehnt.');
    }
  }

  async function starteAnzeige() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      hinweis('Bildschirm-Ton wird von diesem Browser nicht unterstützt.');
      return;
    }
    const c = audioStarten();
    if (!c) { hinweis('Web Audio wird von diesem Browser nicht unterstützt.'); return; }
    await audioFortsetzen();
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const tonSpuren = stream.getAudioTracks();
      if (!tonSpuren.length) {
        stream.getTracks().forEach(t => t.stop());
        hinweis('Kein Ton geteilt – bitte beim Teilen „Ton“ aktivieren.');
        return;
      }
      stream.getVideoTracks().forEach(t => t.stop());
      quellenBeenden();
      quellStream = new MediaStream(tonSpuren);
      quellKnoten = ac.createMediaStreamSource(quellStream);
      quellKnoten.connect(bus);
      tonSpuren[0].addEventListener('ended', function () { if (quelle === 'anzeige') quelleBeenden(); });
      quelleAktivieren('anzeige', 'Bildschirm-Ton');
    } catch (e) {
      if (!e || e.name !== 'NotAllowedError') { console.warn('Bildschirm-Ton nicht verfügbar:', e); hinweis('Bildschirm-Ton nicht verfügbar.'); }
    }
  }

  async function quelleWaehlen(art) {
    if (art === 'datei') {
      audioStarten();
      await audioFortsetzen();
      el.datei.value = '';
      el.datei.click();
      return;
    }
    if (art === 'demo') {
      audioStarten();
      await audioFortsetzen();
      starteDemo();
      return;
    }
    if (art === 'mikro') { starteMikro(); return; }
    if (art === 'anzeige') { starteAnzeige(); return; }
  }

  function quelleBeenden() {
    quellenBeenden();
    quelle = 'keine';
    tonAnzeige('');
    if (panelOffen) panelSchliessen();
    startZeigen();
    playIconAktualisieren();
    quellePanelAktualisieren();
  }

  function playPause() {
    if (quelle === 'datei') {
      if (el.tonDatei.paused) {
        audioFortsetzen();
        el.tonDatei.play().catch(function () { hinweis('Wiedergabe blockiert.'); });
      } else {
        el.tonDatei.pause();
      }
    } else if (quelle === 'demo' && demoSynth) {
      if (laeuft) { demoSynth.setzePause(true); laeuft = false; }
      else { audioFortsetzen(); demoSynth.setzePause(false); laeuft = true; }
      playIconAktualisieren();
    }
  }
  function playIconAktualisieren() {
    const live = quelle === 'mikro' || quelle === 'anzeige';
    el.knopfPlay.disabled = live || quelle === 'keine';
    el.iconPlay.hidden = laeuft;
    el.iconPause.hidden = !laeuft;
    el.knopfPlay.setAttribute('aria-label', laeuft ? 'Pause' : 'Wiedergabe');
  }
  el.tonDatei.addEventListener('play', function () {
    if (quelle === 'datei' && !el.tonDatei.paused) { laeuft = true; playIconAktualisieren(); }
  });
  el.tonDatei.addEventListener('pause', function () {
    if (quelle === 'datei' && !el.tonDatei.ended) { laeuft = false; playIconAktualisieren(); }
  });
  el.tonDatei.addEventListener('ended', function () {
    if (quelle === 'datei' && tracks.length) spieleTrack(trackIdx + 1);
  });
  el.datei.addEventListener('change', function () {
    const files = Array.from(el.datei.files || []).filter(function (f) {
      return (f.type && f.type.indexOf('audio') === 0) || /\.(mp3|m4a|aac|ogg|oga|flac|wav|opus|webm)$/i.test(f.name);
    });
    if (!files.length) { hinweis('Keine Musikdatei ausgewählt.'); return; }
    tracks.forEach(function (t) { try { URL.revokeObjectURL(t.url); } catch (e) { /* egal */ } });
    tracks.length = 0;
    files.forEach(function (f, i) {
      tracks.push({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) });
    });
    trackIdx = 0;
    if (quelle !== 'datei') quellenBeenden();
    playlistAktualisieren();
    spieleTrack(0);
  });
  el.buehne.addEventListener('dragover', function (e) { e.preventDefault(); });
  el.buehne.addEventListener('drop', function (e) {
    e.preventDefault();
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter(function (f) {
      return (f.type && f.type.indexOf('audio') === 0) || /\.(mp3|m4a|aac|ogg|oga|flac|wav|opus|webm)$/i.test(f.name);
    });
    if (!files.length) { hinweis('Keine Musikdatei erkannt.'); return; }
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    el.datei.files = dt.files;
    el.datei.dispatchEvent(new Event('change'));
  });

  /* --------------------------------------------------------------- Rendern */
  const DAUER = 1800;
  const SKALEN = [1, 0.8, 0.62, 0.48];
  const butterDefekt = new Set();
  const VERT = `#version 300 es\nin vec2 aPos;\nvoid main(){ gl_Position=vec4(aPos,0.0,1.0); }`;
  const KOPF = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uHoehen;
uniform float uPegel;
uniform float uBeat;
uniform float uFlux;
uniform float uIntens;
uniform sampler2D uSpektrum;
out vec4 ausFarbe;
#define PI 3.14159265359
float spek(float x){ return texture(uSpektrum, vec2(clamp(x,0.0,1.0),0.5)).r; }
vec3 palette(float t){ return 0.5+0.5*cos(6.28318*(vec3(0.0,0.33,0.67)+t)); }
float hash21(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float rauschen(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float a=hash21(i), b=hash21(i+vec2(1.0,0.0)), c=hash21(i+vec2(0.0,1.0)), d=hash21(i+vec2(1.0,1.0)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*rauschen(p); p=m*p; a*=0.5; } return s; }
float fbm3(vec2 p){ float s=0.0, a=0.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<3;i++){ s+=a*rauschen(p); p=m*p; a*=0.5; } return s; }
`;
  const FUSS = `\nvoid main(){ vec2 p=(gl_FragCoord.xy*2.0-uRes)/min(uRes.x,uRes.y); vec3 c=szene(p); c=max(c,0.0); c=1.0-exp(-c*1.25); c=pow(c,vec3(0.84)); ausFarbe=vec4(c,1.0); }`;

  function glLayer(canvas) {
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (!gl) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(256 * 4));
    return { canvas: canvas, gl: gl, buf: buf, tex: tex, programme: new Map(), breite: 0, hoehe: 0, szId: null };
  }
  const L1 = glLayer(el.b1);
  const L2 = L1 ? glLayer(el.b2) : null;

  let butter = null, butterFehler = false;
  let aktiv = null;
  let ausblend = [];
  let wechselSeit = 0;
  let letzteAktivitaet = performance.now();
  let panelOffen = null;
  let zeit = 0, testZeit = null;
  const animAktiv = true;
  let letzteFrame = performance.now();
  const quali = {
    auto: S.qualitaet === 'auto',
    stufe: S.qualitaet === 'hoch' || S.qualitaet === 'auto' ? 0 : (S.qualitaet === 'mittel' ? 1 : 3),
    fenster: 0, bilder: 0, fps: 60, gut: 0
  };

  function programm(layer, id, glsl) {
    if (layer.programme.has(id)) return layer.programme.get(id);
    const gl = layer.gl;
    function shader(typ, src) {
      const s = gl.createShader(typ);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error('Shader ' + id + ': ' + log);
      }
      return s;
    }
    let vs = null, fs = null, p = null;
    try {
      vs = shader(gl.VERTEX_SHADER, VERT);
      fs = shader(gl.FRAGMENT_SHADER, KOPF + glsl + FUSS);
      p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link ' + id + ': ' + gl.getProgramInfoLog(p));
      const u = {};
      ['uRes', 'uTime', 'uBass', 'uMid', 'uHoehen', 'uPegel', 'uBeat', 'uFlux', 'uIntens', 'uSpektrum'].forEach(function (n) {
        u[n] = gl.getUniformLocation(p, n);
      });
      gl.useProgram(p);
      gl.uniform1i(u.uSpektrum, 0);
      const info = { p: p, u: u, a: gl.getAttribLocation(p, 'aPos') };
      layer.programme.set(id, info);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return info;
    } catch (e) {
      console.error(e && e.message ? e.message : e);
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      if (p) gl.deleteProgram(p);
      return null;
    }
  }

  function groesseEigen(layer) {
    const w = Math.max(160, Math.round(el.buehne.clientWidth || window.innerWidth || 1280));
    const h = Math.max(120, Math.round(el.buehne.clientHeight || window.innerHeight || 720));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let sk = dpr * (SKALEN[quali.stufe] || 1);
    const maxPx = 3.2e6;
    if (w * h * sk * sk > maxPx) sk = Math.sqrt(maxPx / (w * h));
    const bw = Math.max(120, Math.round(w * sk)), bh = Math.max(90, Math.round(h * sk));
    if (layer.breite !== bw || layer.hoehe !== bh) {
      layer.breite = bw;
      layer.hoehe = bh;
      layer.canvas.width = bw;
      layer.canvas.height = bh;
    }
  }

  function eigenLayerZeichnen(layer, id, t) {
    const sz = nachId.get(id);
    if (!sz || sz.art !== 'eigen') return false;
    const info = layer.programme.get(id) || programm(layer, id, sz.glsl);
    if (!info) return false;
    const gl = layer.gl;
    groesseEigen(layer);
    gl.viewport(0, 0, layer.breite, layer.hoehe);
    gl.useProgram(info.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, layer.buf);
    gl.enableVertexAttribArray(info.a);
    gl.vertexAttribPointer(info.a, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, layer.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, spektrumDaten || new Uint8Array(1024));
    const u = info.u;
    gl.uniform2f(u.uRes, layer.breite, layer.hoehe);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uBass, A.bass);
    gl.uniform1f(u.uMid, A.mid);
    gl.uniform1f(u.uHoehen, A.hoehen);
    gl.uniform1f(u.uPegel, A.pegel);
    gl.uniform1f(u.uBeat, A.beat);
    gl.uniform1f(u.uFlux, A.flux);
    gl.uniform1f(u.uIntens, S.intensitaet);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  function butterHolen() {
    if (butterFehler) return null;
    if (butter) return butter;
    const modul = window.butterchurn && (typeof window.butterchurn.createVisualizer === 'function' ? window.butterchurn : (window.butterchurn.default && typeof window.butterchurn.default.createVisualizer === 'function' ? window.butterchurn.default : null));
    if (!modul) { butterFehler = true; return null; }
    const c = audioStarten();
    if (!c) return null;
    try {
      const w = Math.max(160, Math.round(el.buehne.clientWidth || window.innerWidth || 1280));
      const h = Math.max(120, Math.round(el.buehne.clientHeight || window.innerHeight || 720));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const v = modul.createVisualizer(c, el.bc, { width: w, height: h, pixelRatio: dpr, meshWidth: 48, meshHeight: 36 });
      v.connectAudio(butterAnalyse);
      butter = { visualizer: v, breite: 0, hoehe: 0, pr: 0, fehler: 0 };
      butterGroesse();
      return butter;
    } catch (e) {
      console.warn('Butterchurn konnte nicht starten:', e);
      butterFehler = true;
      return null;
    }
  }

  function butterGroesse() {
    if (!butter) return;
    const w = Math.max(160, Math.round(el.buehne.clientWidth || window.innerWidth || 1280));
    const h = Math.max(120, Math.round(el.buehne.clientHeight || window.innerHeight || 720));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pr = dpr * (SKALEN[quali.stufe] || 1);
    const maxPx = 2.2e6;
    if (w * h * pr * pr > maxPx) pr = Math.sqrt(maxPx / (w * h));
    pr = Math.max(0.35, pr);
    if (butter.breite === w && butter.hoehe === h && Math.abs(butter.pr - pr) < 0.01) return;
    butter.breite = w;
    butter.hoehe = h;
    butter.pr = pr;
    try { butter.visualizer.setRendererSize(w, h, { pixelRatio: pr }); } catch (e) { /* egal */ }
  }

  /* ------------------------------------------------------------ Übergänge */
  function sofortBeenden() {
    for (const a of ausblend) {
      if (a.art === 'eigen' && a.layer) a.layer.canvas.classList.remove('an');
    }
    ausblend = [];
    if (aktiv && aktiv.art === 'eigen' && aktiv.layer) {
      [L1, L2].forEach(function (l) { if (l && l !== aktiv.layer) l.canvas.classList.remove('an'); });
      el.bc.classList.remove('an');
      aktiv.layer.canvas.classList.add('an');
    } else if (aktiv && aktiv.art === 'butter') {
      [L1, L2].forEach(function (l) { if (l) l.canvas.classList.remove('an'); });
      el.bc.classList.add('an');
    }
  }

  function layerFrei() {
    if (!L1) return null;
    if (!L2) return L1;
    if (aktiv && aktiv.art === 'eigen' && aktiv.layer) return aktiv.layer === L1 ? L2 : L1;
    return L1;
  }

  function szeneAnzeige(sz) {
    el.szeneName.textContent = sz.name;
    el.szeneKat.textContent = sz.kat;
    document.title = 'Gecko Visualizer – ' + sz.name;
  }
  function favoritAnzeige() {
    const fa = !!(aktiv && S.favoriten.indexOf(aktiv.sz.id) >= 0);
    el.knopfFav.classList.toggle('aktiv', fa);
    el.knopfFav.setAttribute('aria-pressed', fa ? 'true' : 'false');
  }
  function bibliothekMarkieren() {
    const id = aktiv && aktiv.sz.id;
    el.szeneRaster.querySelectorAll('.szene-knopf').forEach(function (b) {
      b.classList.toggle('aktiv', b.dataset.id === id);
    });
  }

  function zeige(sz, still) {
    if (!sz) return;
    if (aktiv && aktiv.sz && aktiv.sz.id === sz.id) return;
    if (ausblend.length) sofortBeenden();
    const vorher = aktiv;
    if (sz.art === 'milkdrop') {
      if (!ac) { audioStarten(); audioFortsetzen(); }
      const b = butterHolen();
      if (!b) { hinweis('MilkDrop ist auf diesem Gerät nicht verfügbar (WebGL 2 fehlt).'); return; }
      butterGroesse();
      // Bei Eintritt regelt der CSS-Uebergang; zwischen MilkDrop-Vorlagen
      // blendet Butterchurn selbst. Butterchurn zaehlt Frames fuer 60 fps,
      // daher wird die Blenddauer an die gemessene Bildrate angepasst.
      const fpsFaktor = Math.min(1, Math.max(0.2, (quali.fps || 60) / 60));
      const uebergang = vorher && vorher.art === 'milkdrop' ? 1.9 * fpsFaktor : 0;
      b.fehler = 0;
      try {
        b.visualizer.loadPreset(sz.preset, uebergang);
      } catch (e) {
        console.warn('Vorlage nicht ladbar:', sz.name, e);
        butterDefekt.add(sz.id);
        hinweis('Vorlage „' + sz.name + '“ ließ sich nicht laden.');
        return;
      }
      if (!el.bc.classList.contains('an')) {
        el.bc.classList.remove('an');
        void el.bc.offsetWidth;
        el.bc.classList.add('an');
      }
      if (vorher && vorher.art === 'eigen' && vorher.layer) {
        vorher.layer.canvas.classList.remove('an');
        ausblend.push({ art: 'eigen', layer: vorher.layer, szId: vorher.sz.id, bis: performance.now() + DAUER });
      }
      aktiv = { art: 'butter', sz: sz };
    } else {
      const layer = layerFrei();
      if (!layer) { hinweis('WebGL 2 wird von diesem Gerät nicht unterstützt.'); return; }
      if (!layer.programme.has(sz.id) && !programm(layer, sz.id, sz.glsl)) {
        hinweis('Effekt „' + sz.name + '“ konnte nicht geladen werden.');
        return;
      }
      layer.szId = sz.id;
      layer.canvas.classList.remove('an');
      void layer.canvas.offsetWidth;
      layer.canvas.classList.add('an');
      if (vorher) {
        if (vorher.art === 'eigen' && vorher.layer && vorher.layer !== layer) {
          vorher.layer.canvas.classList.remove('an');
          ausblend.push({ art: 'eigen', layer: vorher.layer, szId: vorher.sz.id, bis: performance.now() + DAUER });
        } else if (vorher.art === 'butter') {
          el.bc.classList.remove('an');
          ausblend.push({ art: 'butter', bis: performance.now() + DAUER });
        }
      }
      aktiv = { art: 'eigen', sz: sz, layer: layer };
    }
    if (!still) { S.letzte = sz.id; sichern(); }
    szeneAnzeige(sz);
    wechselSeit = 0;
    favoritAnzeige();
    if (panelOffen === 'bibliothek') bibliothekMarkieren();
  }

  function kandidaten() {
    let l;
    if (S.kat === 'favoriten') l = szenen.filter(function (s) { return S.favoriten.indexOf(s.id) >= 0; });
    else if (S.kat === 'alle') l = alleReihenfolge.slice();
    else l = szenen.filter(function (s) { return s.kat === S.kat; });
    const ohneDefekt = l.filter(function (s) { return s.art !== 'milkdrop' || !butterDefekt.has(s.id); });
    return ohneDefekt;
  }

  function naechste(dir, auto) {
    const l = kandidaten();
    if (!l.length) {
      if (!auto) hinweis(S.kat === 'favoriten' ? 'Noch keine Favoriten – tippe oben auf das Herz.' : 'Keine Visualisierung verfügbar.');
      return;
    }
    if (l.length === 1) {
      if (!aktiv || aktiv.sz.id !== l[0].id) zeige(l[0]);
      return;
    }
    let ziel = null;
    if (S.zufall) {
      let versuche = 0;
      do {
        ziel = l[Math.floor(Math.random() * l.length)];
        versuche++;
      } while (aktiv && ziel.id === aktiv.sz.id && versuche < 20);
    } else {
      let i = aktiv ? l.findIndex(function (s) { return s.id === aktiv.sz.id; }) : -1;
      if (i < 0) i = dir >= 0 ? -1 : l.length;
      ziel = l[(i + dir + l.length) % l.length];
    }
    if (ziel) zeige(ziel);
  }

  function setzeKategorie(k) {
    S.kat = k;
    sichern();
    const l = kandidaten();
    if (k === 'favoriten' && !l.length) {
      hinweis('Noch keine Favoriten – tippe oben auf das Herz.');
    } else if (l.length && (!aktiv || !l.some(function (s) { return s.id === aktiv.sz.id; }))) {
      zeige(S.zufall ? l[Math.floor(Math.random() * l.length)] : l[0]);
    }
    wechselSeit = 0;
    bibliothekAktualisieren();
  }

  function favoritUmschalten() {
    if (!aktiv) return;
    const id = aktiv.sz.id;
    const i = S.favoriten.indexOf(id);
    if (i >= 0) S.favoriten.splice(i, 1);
    else S.favoriten.push(id);
    sichern();
    favoritAnzeige();
    if (panelOffen === 'bibliothek') bibliothekAktualisieren();
    else if (S.kat === 'favoriten' && !S.favoriten.length) hinweis('Keine Favoriten mehr in dieser Auswahl.');
  }

  /* -------------------------------------------------------------- Bedienung */
  const KAT_CHIPS = [['alle', 'Alle'], ['favoriten', '♥ Favoriten'], ['MilkDrop', 'MilkDrop']].concat(KATS.map(function (k) { return [k, k]; }));
  function baueKategorien() {
    el.katLeiste.textContent = '';
    for (const paar of KAT_CHIPS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kat-chip';
      b.dataset.kat = paar[0];
      b.textContent = paar[1];
      if (S.kat === paar[0]) b.classList.add('aktiv');
      b.addEventListener('click', function () { setzeKategorie(paar[0]); });
      el.katLeiste.appendChild(b);
    }
  }
  function katLeisteMarkieren() {
    el.katLeiste.querySelectorAll('.kat-chip').forEach(function (b) {
      b.classList.toggle('aktiv', b.dataset.kat === S.kat);
    });
  }
  function bibliothekAktualisieren() {
    if (!el.szeneRaster) return;
    katLeisteMarkieren();
    const suche = (el.suche.value || '').trim().toLowerCase();
    let l = kandidaten();
    if (suche) {
      l = szenen.filter(function (s) {
        if (s.art === 'milkdrop' && butterDefekt.has(s.id)) return false;
        if (s.such.indexOf(suche) < 0) return false;
        if (S.kat === 'favoriten') return S.favoriten.indexOf(s.id) >= 0;
        if (S.kat !== 'alle') return s.kat === S.kat;
        return true;
      });
    }
    el.szeneRaster.textContent = '';
    if (!l.length) {
      const d = document.createElement('div');
      d.className = 'leer';
      d.textContent = suche ? 'Keine Treffer.' : (S.kat === 'favoriten' ? 'Noch keine Favoriten – tippe oben auf das Herz.' : 'Keine Visualisierungen in dieser Kategorie.');
      el.szeneRaster.appendChild(d);
      return;
    }
    const frag = document.createDocumentFragment();
    const fav = new Set(S.favoriten);
    const aktuId = aktiv && aktiv.sz.id;
    for (const s of l) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'szene-knopf';
      b.dataset.id = s.id;
      if (s.id === aktuId) b.classList.add('aktiv');
      const span = document.createElement('span');
      span.textContent = s.name;
      b.appendChild(span);
      if (fav.has(s.id)) {
        const h = document.createElement('em');
        h.className = 'herz';
        h.style.fontStyle = 'normal';
        h.textContent = '♥';
        b.appendChild(h);
      }
      b.title = s.kat + ' · ' + s.name;
      b.addEventListener('click', function () {
        const sz = nachId.get(s.id);
        if (!sz) return;
        zeige(sz);
        wechselSeit = 0;
        if (sz.art === 'eigen' || ac) panelSchliessen();
      });
      frag.appendChild(b);
    }
    el.szeneRaster.appendChild(frag);
  }

  function playlistAktualisieren() {
    if (!el.playlist) return;
    el.playlistWrap.hidden = tracks.length === 0;
    el.playlist.textContent = '';
    tracks.forEach(function (t, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'listen-zeile' + (i === trackIdx && quelle === 'datei' ? ' aktiv' : '');
      const nr = document.createElement('em');
      nr.textContent = String(i + 1).padStart(2, '0');
      nr.style.fontStyle = 'normal';
      nr.style.color = 'var(--muted)';
      nr.style.fontSize = '11px';
      const span = document.createElement('span');
      span.textContent = t.name;
      b.appendChild(nr);
      b.appendChild(span);
      b.title = t.name;
      b.addEventListener('click', function () {
        audioFortsetzen();
        spieleTrack(i);
        panelSchliessen();
      });
      el.playlist.appendChild(b);
    });
  }
  function quellePanelAktualisieren() {
    if (!el.panelQuelle) return;
    el.panelQuelle.querySelectorAll('.quelle-knopf').forEach(function (b) {
      b.classList.toggle('aktiv', b.dataset.quelle === quelle);
    });
    el.knopfBeenden.hidden = quelle === 'keine';
    el.lautstaerke.value = Math.round(S.lautstaerke * 100);
    el.lautWert.textContent = Math.round(S.lautstaerke * 100) + ' %';
    playlistAktualisieren();
  }
  function optionenAktualisieren() {
    if (!el.panelOptionen) return;
    el.optAuto.setAttribute('aria-checked', S.auto ? 'true' : 'false');
    el.optZufall.setAttribute('aria-checked', S.zufall ? 'true' : 'false');
    el.optWechsel.value = S.wechsel;
    el.optWechsel.disabled = !S.auto;
    el.optWechsel.closest('.schieber').classList.toggle('disabled', !S.auto);
    el.wechselWert.textContent = S.auto ? S.wechsel + ' s' : 'aus';
    el.optEmpf.value = S.empfindlich;
    el.empfWert.textContent = Number(S.empfindlich).toFixed(2).replace('.', ',');
    el.optIntens.value = S.intensitaet;
    el.intensWert.textContent = Number(S.intensitaet).toFixed(2).replace('.', ',');
    el.qualiSegmente.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('aktiv', b.dataset.quali === S.qualitaet);
    });
    el.qualiHinweis.textContent = (quali.auto ? 'Auto · Stufe ' + (quali.stufe + 1) + ' · ' : '') + Math.round(quali.fps) + ' fps';
  }

  function panelSchliessen(leise) {
    panelOffen = null;
    el.panelBibliothek.hidden = true;
    el.panelQuelle.hidden = true;
    el.panelOptionen.hidden = true;
    [el.knopfBib, el.knopfQuelle, el.knopfOpt].forEach(function (b) {
      b.setAttribute('aria-expanded', 'false');
      b.classList.remove('aktiv');
    });
    if (!leise) aktivitaet();
  }
  function panelUmschalten(name) {
    if (panelOffen === name) { panelSchliessen(); return; }
    panelSchliessen(true);
    panelOffen = name;
    const karte = { bibliothek: [el.panelBibliothek, el.knopfBib], quelle: [el.panelQuelle, el.knopfQuelle], optionen: [el.panelOptionen, el.knopfOpt] };
    karte[name][0].hidden = false;
    karte[name][1].setAttribute('aria-expanded', 'true');
    karte[name][1].classList.add('aktiv');
    aktivitaet();
    if (name === 'bibliothek') bibliothekAktualisieren();
    if (name === 'quelle') quellePanelAktualisieren();
    if (name === 'optionen') optionenAktualisieren();
  }

  function aktivitaet() {
    letzteAktivitaet = performance.now();
    if (el.buehne.classList.contains('ruhig')) el.buehne.classList.remove('ruhig');
  }
  document.addEventListener('pointermove', aktivitaet, { passive: true });
  document.addEventListener('pointerdown', aktivitaet, { passive: true });
  document.addEventListener('keydown', aktivitaet, { passive: true });
  el.buehne.addEventListener('pointerdown', function (e) {
    if (panelOffen && !e.target.closest('.panel') && !e.target.closest('.dock') && !e.target.closest('.kopf')) panelSchliessen(true);
  });

  /* --------------------------------------------------------------- Vollbild */
  function vollAktualisieren() {
    const voll = !!document.fullscreenElement || document.body.classList.contains('voll');
    el.knopfVoll.setAttribute('aria-pressed', voll ? 'true' : 'false');
    el.knopfVoll.setAttribute('aria-label', voll ? 'Vollbild beenden' : 'Vollbild');
  }
  async function vollbildUmschalten() {
    if (panelOffen) panelSchliessen(true);
    const istVoll = !!document.fullscreenElement || document.body.classList.contains('voll');
    if (istVoll) {
      if (document.fullscreenElement) {
        try { await document.exitFullscreen(); } catch (e) { /* egal */ }
      }
      document.body.classList.remove('voll');
      vollAktualisieren();
      return;
    }
    try {
      if (el.buehne.requestFullscreen) {
        await el.buehne.requestFullscreen({ navigationUI: 'hide' });
        document.body.classList.add('voll');
      } else {
        document.body.classList.add('voll');
      }
    } catch (e) {
      document.body.classList.add('voll');
    }
    vollAktualisieren();
    aktivitaet();
  }
  document.addEventListener('fullscreenchange', function () {
    document.body.classList.toggle('voll', !!document.fullscreenElement);
    vollAktualisieren();
  });

  /* --------------------------------------------------------------- Qualität */
  function qualitaetAngewendet() {
    if (butter) {
      try {
        butter.visualizer.setInternalMeshSize(quali.stufe >= 2 ? 24 : 48, quali.stufe >= 2 ? 18 : 36);
      } catch (e) { /* egal */ }
    }
  }
  function qualitaetSetzen(q) {
    S.qualitaet = q;
    sichern();
    quali.auto = q === 'auto';
    quali.stufe = q === 'hoch' || q === 'auto' ? 0 : (q === 'mittel' ? 1 : 3);
    quali.fenster = 0;
    quali.bilder = 0;
    quali.gut = 0;
    qualitaetAngewendet();
    optionenAktualisieren();
  }
  function leistungMessen(dt) {
    if (document.hidden || !animAktiv) return;
    quali.fenster += dt;
    quali.bilder++;
    if (quali.fenster < 1.6) return;
    const fps = quali.bilder / quali.fenster;
    quali.fps = quali.fps ? quali.fps * 0.45 + fps * 0.55 : fps;
    quali.fenster = 0;
    quali.bilder = 0;
    if (quali.auto) {
      if (quali.fps < 34 && quali.stufe < 3) {
        quali.stufe++;
        quali.gut = 0;
        qualitaetAngewendet();
      } else if (quali.fps > 52 && quali.stufe > 0) {
        quali.gut++;
        if (quali.gut >= 2) {
          quali.stufe--;
          quali.gut = 0;
          qualitaetAngewendet();
        }
      } else {
        quali.gut = 0;
      }
    }
    if (panelOffen === 'optionen') optionenAktualisieren();
  }

  /* ---------------------------------------------------------- Verwaltung/Loop */
  function verwaltung(ms, dt) {
    const spielt = laeuft || testModus;
    if (S.auto && spielt && !panelOffen && aktiv) {
      wechselSeit += dt;
      if (wechselSeit >= S.wechsel) {
        wechselSeit = 0;
        naechste(1, true);
      }
    }
    if (ms - letzteAktivitaet > 2800 && spielt && !panelOffen) {
      if (!el.buehne.classList.contains('ruhig')) el.buehne.classList.add('ruhig');
    }
  }

  function schleife(ms) {
    requestAnimationFrame(schleife);
    let dt = (ms - letzteFrame) / 1000;
    letzteFrame = ms;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.1) dt = 0.1;
    if (animAktiv) {
      if (testZeit === null) zeit += dt;
      analysieren(dt);
    }
    const t = testZeit !== null ? testZeit : zeit;
    if (aktiv) {
      if (aktiv.art === 'eigen' && aktiv.layer) {
        eigenLayerZeichnen(aktiv.layer, aktiv.sz.id, t);
      } else if (aktiv.art === 'butter' && butter) {
        butterGroesse();
        try {
          butter.visualizer.render();
          butter.fehler = 0;
        } catch (e) {
          butter.fehler++;
          if (butter.fehler > 12) {
            butterDefekt.add(aktiv.sz.id);
            butter.fehler = 0;
            naechste(1, true);
          }
        }
      }
    }
    for (const a of ausblend) {
      if (a.art === 'eigen' && a.layer) {
        eigenLayerZeichnen(a.layer, a.szId, t);
      } else if (a.art === 'butter' && butter) {
        butterGroesse();
        try { butter.visualizer.render(); } catch (e) { /* egal */ }
      }
    }
    while (ausblend.length && ausblend[0].bis <= ms) {
      const a = ausblend.shift();
      if (a.art === 'eigen' && a.layer && (!aktiv || aktiv.layer !== a.layer)) a.layer.canvas.classList.remove('an');
    }
    verwaltung(ms, dt);
    leistungMessen(dt);
  }

  /* ------------------------------------------------------------- Ereignisse */
  document.querySelectorAll('[data-quelle]').forEach(function (b) {
    b.addEventListener('click', function () { quelleWaehlen(b.dataset.quelle); });
  });
  el.knopfWeiter.addEventListener('click', function () { naechste(1, false); wechselSeit = 0; aktivitaet(); });
  el.knopfZurueck.addEventListener('click', function () { naechste(-1, false); wechselSeit = 0; aktivitaet(); });
  el.knopfPlay.addEventListener('click', function () { playPause(); aktivitaet(); });
  el.knopfFav.addEventListener('click', function () { favoritUmschalten(); aktivitaet(); });
  el.knopfVoll.addEventListener('click', function () { vollbildUmschalten(); });
  el.knopfBib.addEventListener('click', function () { panelUmschalten('bibliothek'); });
  el.knopfQuelle.addEventListener('click', function () { panelUmschalten('quelle'); });
  el.knopfOpt.addEventListener('click', function () { panelUmschalten('optionen'); });
  el.knopfBeenden.addEventListener('click', quelleBeenden);
  el.suche.addEventListener('input', bibliothekAktualisieren);
  el.buehne.addEventListener('dblclick', function (e) {
    if (!e.target.closest('.panel') && !e.target.closest('.dock') && !e.target.closest('.kopf')) vollbildUmschalten();
  });
  el.optAuto.addEventListener('click', function () { S.auto = !S.auto; sichern(); wechselSeit = 0; optionenAktualisieren(); });
  el.optWechsel.addEventListener('input', function () {
    S.wechsel = Math.min(180, Math.max(6, Number(el.optWechsel.value) || 40));
    el.wechselWert.textContent = S.auto ? S.wechsel + ' s' : 'aus';
    wechselSeit = 0;
  });
  el.optWechsel.addEventListener('change', sichern);
  el.optZufall.addEventListener('click', function () { S.zufall = !S.zufall; sichern(); optionenAktualisieren(); });
  el.optEmpf.addEventListener('input', function () {
    S.empfindlich = Number(el.optEmpf.value);
    el.empfWert.textContent = Number(S.empfindlich).toFixed(2).replace('.', ',');
  });
  el.optEmpf.addEventListener('change', sichern);
  el.optIntens.addEventListener('input', function () {
    S.intensitaet = Number(el.optIntens.value);
    el.intensWert.textContent = Number(S.intensitaet).toFixed(2).replace('.', ',');
  });
  el.optIntens.addEventListener('change', sichern);
  el.qualiSegmente.addEventListener('click', function (e) {
    const b = e.target.closest('button[data-quali]');
    if (b) qualitaetSetzen(b.dataset.quali);
  });
  el.lautstaerke.addEventListener('input', function () {
    S.lautstaerke = Math.min(1, Math.max(0, Number(el.lautstaerke.value) / 100));
    el.lautWert.textContent = Math.round(S.lautstaerke * 100) + ' %';
    el.tonDatei.volume = S.lautstaerke;
    if (demoSynth) demoSynth.setzeLaut(S.lautstaerke);
  });
  el.lautstaerke.addEventListener('change', sichern);
  document.addEventListener('keydown', function (e) {
    const tag = ((e.target && e.target.tagName) || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      if (e.key === 'Escape' && e.target.blur) e.target.blur();
      return;
    }
    if (e.key === 'Escape') { if (panelOffen) panelSchliessen(); return; }
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); playPause(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); naechste(1, false); wechselSeit = 0; return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); naechste(-1, false); wechselSeit = 0; return; }
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); vollbildUmschalten(); return; }
    if (e.key === 'h' || e.key === 'H') { e.preventDefault(); favoritUmschalten(); return; }
  });
  document.addEventListener('visibilitychange', function () {
    letzteFrame = performance.now();
    quali.fenster = 0;
    quali.bilder = 0;
  });

  /* ------------------------------------------------------------ Testschnittstelle */
  function testBild() {
    if (!aktiv || aktiv.art !== 'eigen' || !aktiv.layer) return null;
    const layer = aktiv.layer;
    if (!eigenLayerZeichnen(layer, aktiv.sz.id, testZeit !== null ? testZeit : zeit)) return null;
    const gl = layer.gl, w = layer.breite, h = layer.hoehe;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sr = 0, sg = 0, sb = 0, n = 0, hsh = 2166136261;
    const schritt = Math.max(1, Math.floor((w * h) / 6000));
    for (let i = 0; i < w * h; i += schritt) {
      const o = i * 4;
      sr += px[o]; sg += px[o + 1]; sb += px[o + 2]; n++;
      hsh = Math.imul(hsh ^ px[o], 16777619) >>> 0;
      hsh = Math.imul(hsh ^ px[o + 1], 16777619) >>> 0;
      hsh = Math.imul(hsh ^ px[o + 2], 16777619) >>> 0;
    }
    return { mittel: [sr / n / 255, sg / n / 255, sb / n / 255], hash: hsh, breite: w, hoehe: h };
  }
  function testButterBild() {
    if (!butter) return null;
    try { butter.visualizer.render(); } catch (e) { return null; }
    const c = document.createElement('canvas');
    c.width = 96; c.height = 54;
    const ctx = c.getContext('2d');
    try { ctx.drawImage(el.bc, 0, 0, 96, 54); } catch (e) { return null; }
    const d = ctx.getImageData(0, 0, 96, 54).data;
    let sr = 0, sg = 0, sb = 0, n = 0, hsh = 2166136261;
    for (let i = 0; i < d.length; i += 4) {
      sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++;
      hsh = Math.imul(hsh ^ d[i], 16777619) >>> 0;
      hsh = Math.imul(hsh ^ d[i + 1], 16777619) >>> 0;
      hsh = Math.imul(hsh ^ d[i + 2], 16777619) >>> 0;
    }
    return { mittel: [sr / n / 255, sg / n / 255, sb / n / 255], hash: hsh };
  }

  window.TGVisualizer = {
    stand: function () {
      return {
        szene: aktiv ? aktiv.sz.id : null,
        name: aktiv ? aktiv.sz.name : '',
        art: aktiv ? aktiv.art : '',
        kat: S.kat,
        quelle: quelle,
        laeuft: laeuft,
        favoriten: S.favoriten.slice(),
        einstellungen: {
          auto: S.auto, wechsel: S.wechsel, zufall: S.zufall, empfindlich: S.empfindlich,
          intensitaet: S.intensitaet, qualitaet: S.qualitaet, lautstaerke: S.lautstaerke
        },
        quali: { auto: quali.auto, stufe: quali.stufe, fps: quali.fps, skala: SKALEN[quali.stufe] },
        audio: { bass: A.bass, mid: A.mid, hoehen: A.hoehen, pegel: A.pegel, beat: A.beat, flux: A.flux },
        szenen: szenen.length,
        eigen: ANZAHL_EIGEN,
        milkdrop: ANZAHL_MILKDROP,
        kategorien: KATS.slice(),
        layer: [L1 && [L1.breite, L1.hoehe], L2 && [L2.breite, L2.hoehe]],
        ebene: aktiv && aktiv.art === 'eigen' && aktiv.layer ? [aktiv.layer.breite, aktiv.layer.hoehe] : null,
        butter: butter ? { breite: butter.breite, hoehe: butter.hoehe, pr: butter.pr } : null,
        defekt: Array.from(butterDefekt)
      };
    },
    szenen: function () {
      return szenen.map(function (s) { return { id: s.id, name: s.name, kat: s.kat, art: s.art }; });
    },
    zeige: function (id) {
      const s = nachId.get(id);
      if (!s) return false;
      zeige(s);
      wechselSeit = 0;
      return true;
    },
    naechste: naechste,
    favorit: favoritUmschalten,
    kategorie: setzeKategorie,
    quelle: quelleWaehlen,
    _test: {
      klang: function (w) {
        testAudio = w ? Object.assign({ bass: 0, mid: 0, hoehen: 0, pegel: 0, beat: 0, flux: 0 }, w) : null;
        analysieren(0);
      },
      zeit: function (t) { testZeit = (t === null || t === undefined) ? null : Number(t); },
      testModus: function (an) { testModus = !!an; },
      setzeSzene: function (id) { const s = nachId.get(id); if (s) zeige(s, true); return !!s; },
      bild: testBild,
      butterBild: testButterBild,
      ausblendend: function () { return ausblend.map(function (a) { return { art: a.art, bis: a.bis }; }); }
    }
  };

  /* ------------------------------------------------------------------ Start */
  function start() {
    baueKategorien();
    optionenAktualisieren();
    el.lautstaerke.value = Math.round(S.lautstaerke * 100);
    el.lautWert.textContent = Math.round(S.lautstaerke * 100) + ' %';
    if (!L1) {
      el.startText.textContent = 'WebGL 2 wird von diesem Browser oder Gerät nicht unterstützt.';
      document.querySelectorAll('.start-quellen button').forEach(function (b) { b.disabled = true; });
    }
    let startSz = wunschStart && nachId.get(wunschStart) && nachId.get(wunschStart).art === 'eigen' ? nachId.get(wunschStart) : null;
    if (!startSz) startSz = szenen.find(function (s) { return s.id === 'e:polarlicht'; }) || szenen[0];
    if (startSz) zeige(startSz, true);
    playIconAktualisieren();
    quellePanelAktualisieren();
    vollAktualisieren();
    requestAnimationFrame(schleife);
  }
  start();
})();
