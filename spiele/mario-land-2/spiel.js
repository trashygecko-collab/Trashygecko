/* Super Mario Land 2 – Zeichnen, Eingabe, Trainer und Spielschnittstelle 2.0.
 *
 * Engine: kern.js (TGKern) – unveränderte Phase-9/10/11-Logik, nur um
 * setOptionen/optionen ergänzt (Trainer "unendlich Leben").
 * Daten: daten.js (window.ML2Daten) – 32 Level, Trainer-Geheimausgänge,
 *        als JS eingebettet, damit das Spiel auch per file:// läuft.
 *
 * Öffentlich: window.MarioLand2 (ein Global, Object.freeze)
 *   version, bereit, whenReady(), start({level?, stil?}), einstellungen(),
 *   zustand(), startbildschirm(), stop(), pause(), resume(), aktion(name, daten)
 *
 * Ereignisse auf window: marioland2:bereit | :ende | :pausiert | :weiter
 *
 * Aktionen: pause, weiter, startseite, neu, level {level}, richtung {x,y},
 *   links, rechts, springen, runter, rennen {an}, trainer {unendlichLeben}
 *
 * Speicher: mario-land-2-trainer, mario-land-2-level (nur lokal)
 * Trainerdaten liegen ausschließlich im Browser des Spielers.
 */
'use strict';
(function () {
  const VERSION = '1.0.0';
  const LEVEL_ANZAHL = 32;
  const SP_TRAINER = 'mario-land-2-trainer';
  const SP_LEVEL = 'mario-land-2-level';

  const $ = id => document.getElementById(id);
  const cvs = $('screen');
  const ctx = cvs.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const elHudLevel = $('hud-level');
  const elHudMuenzen = $('hud-muenzen');
  const elHudLeben = $('hud-leben');
  const elHudZeit = $('hud-zeit');
  const elHudZiel = $('hud-ziel');
  const elHinweis = $('hinweis');
  const elLevel = $('level');
  const elStart = $('startbildschirm');
  const elSpiel = $('spiel');
  const elKarte = $('karte');
  const elKarteTitel = $('karte-titel');
  const elKarteText = $('karte-text');
  const elKarteKnopf = $('karte-knopf');
  const elKarteZweit = $('karte-zweit');
  const elStartLevel = $('start-level');
  const elStartInfo = $('start-info');

  const tasten = { left: false, right: false, jump: false, run: false, down: false };
  let daten = null, physik = null, zustand = null, tiles = null, mappingBytes = null;
  let levelNr = 1, geheimStart = false;
  let tick = 0, siegGemeldet = false;
  let laeuft = false, pausiert = false, karteOffen = false;
  let letzteLeben = 3, totGesehen = false;
  let bilder = {}, acc = 0, letzteZeit = 0, raf = null;
  let endGrund = '';

  const trainer = { aktiv: false, leben: false, ausgaenge: false };
  let gespeichertesLevel = 1;

  /* ---------------- Hilfen ---------------- */
  function b64(bytes) {
    const s = atob(bytes);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function kachel(sheet, idx, dx, dy, flipX, flipY) {
    const sx = (idx % 16) * 8, sy = Math.floor(idx / 16) * 8;
    if (flipX || flipY) {
      ctx.save();
      ctx.translate(dx + (flipX ? 8 : 0), dy + (flipY ? 8 : 0));
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(sheet, sx, sy, 8, 8, 0, 0, 8, 8);
      ctx.restore();
    } else {
      ctx.drawImage(sheet, sx, sy, 8, 8, dx, dy, 8, 8);
    }
  }
  function bild(src) {
    if (bilder[src]) return Promise.resolve(bilder[src]);
    return new Promise((ok, fehler) => {
      const img = new Image();
      img.onload = () => { bilder[src] = img; ok(img); };
      img.onerror = () => fehler(new Error('Bild fehlt: ' + src));
      img.src = src;
    });
  }

  /* ---------------- Trainer (nur lokal) ---------------- */
  function trainerLaden() {
    try {
      const g = JSON.parse(localStorage.getItem(SP_TRAINER) || '{}');
      trainer.aktiv = !!g.aktiv;
      trainer.leben = trainer.aktiv && !!g.leben;
      trainer.ausgaenge = trainer.aktiv && !!g.ausgaenge;
    } catch (e) { /* egal */ }
  }
  function trainerSpeichern() {
    try {
      localStorage.setItem(SP_TRAINER, JSON.stringify({
        aktiv: trainer.aktiv, leben: trainer.leben, ausgaenge: trainer.ausgaenge,
      }));
    } catch (e) { /* egal */ }
  }
  function trainerAnwenden() {
    if (typeof TGKern !== 'undefined' && TGKern.setOptionen) {
      TGKern.setOptionen({ unendlichLeben: trainer.leben });
    }
    const karte = $('trainer');
    if (karte) karte.classList.toggle('an', trainer.aktiv);
    const a = $('tr-aktiv'), l = $('tr-leben'), g = $('tr-ausgaenge');
    if (a) a.checked = trainer.aktiv;
    if (l) { l.checked = trainer.leben; l.disabled = !trainer.aktiv; }
    if (g) { g.checked = trainer.ausgaenge; g.disabled = !trainer.aktiv; }
    const status = $('tr-status');
    if (status) {
      const teile = [];
      if (trainer.leben) teile.push('unendlich Leben');
      if (trainer.ausgaenge) teile.push('alle Level und 7 geheime Ausgänge');
      status.textContent = trainer.aktiv
        ? 'Trainer aktiv' + (teile.length ? ' · ' + teile.join(' · ') : ' · keine Option gewählt')
        : 'Normalmodus · Mechanik unverändert';
    }
    baueLevelListen();
    trainerSpeichern();
  }
  function trainerSetzen(feld, wert) {
    if (feld === 'aktiv') {
      trainer.aktiv = !!wert;
      if (!trainer.aktiv) { trainer.leben = false; trainer.ausgaenge = false; }
    } else if (feld === 'leben') {
      trainer.leben = trainer.aktiv && !!wert;
    } else if (feld === 'ausgaenge') {
      trainer.ausgaenge = trainer.aktiv && !!wert;
    } else {
      return false;
    }
    trainerAnwenden();
    return true;
  }

  /* ---------------- Levelauswahl ---------------- */
  function optText(nr, geheim) {
    const zone = (ML2Daten.index[nr] && ML2Daten.index[nr].zone) || '';
    const l = 'L' + String(nr).padStart(2, '0') + ' · ' + zone;
    return geheim ? l + ' · geheimer Ausgang' : l;
  }
  function baueSelect(sel, wert) {
    if (!sel) return;
    const alt = wert != null ? String(wert) : sel.value;
    sel.innerHTML = '';
    for (let nr = 1; nr <= LEVEL_ANZAHL; nr++) {
      const o = document.createElement('option');
      o.value = String(nr);
      o.textContent = optText(nr, false);
      sel.appendChild(o);
    }
    if (trainer.ausgaenge && ML2Daten.geheim) {
      const gruppe = document.createElement('optgroup');
      gruppe.label = 'Geheime Ausgänge ($4B)';
      for (let nr = 1; nr <= LEVEL_ANZAHL; nr++) {
        if (!ML2Daten.geheim[String(nr)]) continue;
        const o = document.createElement('option');
        o.value = nr + ':geheim';
        o.textContent = optText(nr, true);
        gruppe.appendChild(o);
      }
      sel.appendChild(gruppe);
    }
    if (alt && alt.indexOf(':geheim') > 0 && ![...sel.options].some(o => o.value === alt)) {
      /* aktiver geheimer Ausgang bleibt sichtbar, auch ohne Trainer-Option */
      const o = document.createElement('option');
      o.value = alt;
      o.textContent = optText(Number(alt.split(':')[0]), true);
      sel.appendChild(o);
    }
    if (alt && [...sel.options].some(o => o.value === alt)) sel.value = alt;
  }
  function baueLevelListen() {
    baueSelect(elLevel, laeuft ? (geheimStart ? levelNr + ':geheim' : levelNr) : gespeichertesLevel);
    baueSelect(elStartLevel, gespeichertesLevel);
  }
  function levelAusWert(wert) {
    const [nr, g] = String(wert).split(':');
    return { nr: Number(nr), geheim: g === 'geheim' };
  }

  /* ---------------- Zeichnen ---------------- */
  function zeichneLevel(z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const c0 = Math.max(0, Math.floor(ox / 16)), c1 = Math.min(256 - 1, Math.floor((ox + 159) / 16));
    const r0 = Math.max(0, Math.floor(oy / 16)), r1 = Math.min(48 - 1, Math.floor((oy + 143) / 16));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const id = TGKern.blockId(c * 16 + 8, r * 16 + 16);
        const dx = c * 16 - ox, dy = r * 16 - oy;
        const m = id * 4;
        kachel(tiles.bg, mappingBytes[m], dx, dy, false, false);
        kachel(tiles.bg, mappingBytes[m + 1], dx + 8, dy, false, false);
        kachel(tiles.bg, mappingBytes[m + 2], dx, dy + 8, false, false);
        kachel(tiles.bg, mappingBytes[m + 3], dx + 8, dy + 8, false, false);
      }
    }
  }
  function zeichneObjekt(o, z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const sheet = (o.teile.some(t => t[3] & 0x10)) ? tiles.o1 : tiles.o0;
    for (const [dy, dx, tile, attr] of o.teile) {
      const sy = dy > 127 ? dy - 256 : dy, sx = dx > 127 ? dx - 256 : dx;
      kachel(sheet, tile, o.x + sx - ox, o.y + sy - oy, !!(attr & 0x20), !!(attr & 0x40));
    }
  }
  function zeichneMario(z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const blick = z.blick < 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const dx = z.x - ox + (blick < 0 ? (1 - c) * 8 : c * 8);
        ctx.drawImage(tiles.mario, c * 8, r * 8, 8, 8, dx, z.y - oy + r * 8, 8, 8);
      }
    }
  }
  function zeichne(z) {
    if (!z || !tiles) return;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 160, 144);
    zeichneLevel(z);
    for (const o of z.objekte) if (!o.tot) zeichneObjekt(o, z);
    if (z.tot === 0 || Math.floor(z.frame / 4) % 2 === 0) zeichneMario(z);
  }
  function hud(z) {
    if (!z) return;
    elHudLevel.textContent = daten ? daten.zone : '–';
    elHudMuenzen.textContent = z.muenzen;
    elHudLeben.textContent = z.leben;
    elHudZeit.textContent = z.zeit;
    if (z.sieg === 'normal') elHudZiel.textContent = 'Ziel erreicht ($4A)';
    else if (z.sieg === 'geheim') elHudZiel.textContent = 'Geheimer Ausgang ($4B)';
    else elHudZiel.textContent = '';
    elHinweis.textContent = z.a221 === 16 ? 'Röhrenfahrt …' : '';
  }

  /* ---------------- Spielablauf ---------------- */
  if (typeof ML2Daten === 'undefined') {
    $('start-info').textContent = 'Leveldaten fehlen (daten.js).';
  }

  function levelLaden(nr, geheim) {
    const d = ML2Daten.level[String(nr)];
    if (!d) return Promise.reject(new Error('Level ' + nr + ' fehlt'));
    geheimStart = !!geheim;
    levelNr = nr;
    return Promise.all([
      bild(d.tiles + '_bg.png'), bild(d.tiles + '_o0.png'),
      bild(d.tiles + '_o1.png'), bild('mario.png'),
    ]).then(([bg, o0, o1, mario]) => {
      daten = d;
      physik = ML2Daten.physik;
      /* mapping ist base64 (512 Byte, 4 Kacheln je Block) */
      mappingBytes = b64(d.mapping);
      tiles = { bg, o0, o1, mario };
      zustand = TGKern.init(daten, physik, b64(daten.raster));
      TGKern.setOptionen({ unendlichLeben: trainer.leben });
      if (geheim) {
        const g = ML2Daten.geheim[String(nr)];
        if (g && g.spalte != null) {
          zustand = TGKern.setze(g.spalte * 16 + 8 - 32, g.zeile * 16 - 28);
        }
      }
      letzteLeben = zustand.leben;
      totGesehen = false;
      siegGemeldet = false;
      tick = 0;
      gespeichertesLevel = nr;
      try { localStorage.setItem(SP_LEVEL, String(nr)); } catch (e) { /* egal */ }
      baueLevelListen();
      if (elLevel) elLevel.value = geheim ? nr + ':geheim' : String(nr);
      if (elStartLevel) elStartLevel.value = geheim ? nr + ':geheim' : String(nr);
      hud(zustand);
      zeichne(zustand);
      return zustand;
    });
  }

  function schritt() {
    if (!zustand) return null;
    zustand = TGKern.schritt(tasten);
    tick++;
    if (zustand.tot > 0) totGesehen = true;
    if (totGesehen && zustand.tot === 0) {
      if (letzteLeben <= 1 && zustand.leben >= 3) {
        totGesehen = false;
        letzteLeben = zustand.leben;
        laeuft = false;
        karteZeigen('verloren', 'Alle Leben verbraucht',
          'Mario hat kein Leben mehr. Der Trainer kann helfen – oder ein neuer Versuch.',
          'Nochmal', 'Startbildschirm');
        return zustand;
      }
      letzteLeben = zustand.leben;
      totGesehen = false;
    }
    if (zustand.sieg && !siegGemeldet) {
      siegGemeldet = true;
      endGrund = zustand.sieg;
      laeuft = false;
      const geheim = zustand.sieg === 'geheim';
      karteZeigen('gewonnen',
        geheim ? 'Geheimer Ausgang gefunden' : 'Ziel erreicht',
        geheim
          ? 'Der Block $4B ist erreicht – das ist der geheime Ausgang dieses Levels.'
          : 'Der Zielblock $4A ist erreicht. Münzen: ' + zustand.muenzen + '.',
        'Nochmal', 'Startbildschirm');
      melden('ende', {
        grund: 'gewonnen', sieg: zustand.sieg, punkte: zustand.muenzen,
        level: levelNr, levelAnzahl: LEVEL_ANZAHL, tick: tick,
      });
    }
    return zustand;
  }

  function schleife(t) {
    raf = requestAnimationFrame(schleife);
    if (!letzteZeit) letzteZeit = t;
    acc += Math.min(120, t - letzteZeit);
    letzteZeit = t;
    const schrittMs = 1000 / 60;
    if (laeuft && !pausiert) {
      while (acc >= schrittMs) {
        schritt();
        acc -= schrittMs;
        if (!laeuft) break;
      }
    } else {
      acc = 0;
    }
    if (zustand) { hud(zustand); zeichne(zustand); }
  }

  /* ---------------- Karte (Pause / Ende) ---------------- */
  function karteZeigen(art, titel, text, knopf, zweit) {
    karteOffen = true;
    elKarte.hidden = false;
    elKarte.dataset.art = art;
    elKarteTitel.textContent = titel;
    elKarteText.textContent = text;
    elKarteKnopf.textContent = knopf || 'Weiter';
    elKarteZweit.textContent = zweit || '';
    elKarteZweit.hidden = !zweit;
    elKarteKnopf.focus({ preventScroll: true });
  }
  function karteSchliessen() {
    karteOffen = false;
    elKarte.hidden = true;
  }

  function ansichtStart() {
    laeuft = false;
    pausiert = false;
    karteSchliessen();
    elStart.hidden = false;
    elSpiel.hidden = true;
    document.body.classList.add('zeigt-start');
    document.body.classList.remove('zeigt-spiel');
    if (elStartInfo) {
      elStartInfo.textContent = '32 Level aus der ROM nachgebaut · Trainer optional · ' +
        'Level ' + gespeichertesLevel + ' zuletzt';
    }
    baueLevelListen();
  }
  function passeFeld() {
    const buehne = document.querySelector('.buehne');
    if (!buehne || elSpiel.hidden) return;
    const r = buehne.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    const s = Math.min(r.width / 160, r.height / 144);
    cvs.style.width = Math.max(160, Math.floor(160 * s)) + 'px';
    cvs.style.height = Math.max(144, Math.floor(144 * s)) + 'px';
  }
  function ansichtSpiel() {
    elStart.hidden = true;
    elSpiel.hidden = false;
    document.body.classList.remove('zeigt-start');
    document.body.classList.add('zeigt-spiel');
    zeichne(zustand);
    hud(zustand);
    passeFeld();
    requestAnimationFrame(passeFeld);
    setTimeout(passeFeld, 80);
  }

  function starten(nr, geheim) {
    const n = (Number.isInteger(nr) && nr >= 1 && nr <= LEVEL_ANZAHL) ? nr : 1;
    return levelLaden(n, geheim).then(() => {
      ansichtSpiel();
      karteSchliessen();
      laeuft = true;
      pausiert = false;
      letzteZeit = 0;
      acc = 0;
      return { ok: true, gestartet: true, level: levelNr, levelAnzahl: LEVEL_ANZAHL };
    });
  }

  /* ---------------- Eingabe ---------------- */
  const mapKey = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down',
    KeyA: 'left', KeyD: 'right', KeyS: 'down',
    Space: 'jump', KeyZ: 'jump', KeyX: 'run', ShiftLeft: 'run', ShiftRight: 'run',
  };
  function eingabeErlaubt(e) {
    const t = e.target;
    return !(t && (t.tagName === 'SELECT' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' ||
      t.tagName === 'BUTTON' || t.tagName === 'A' || t.isContentEditable));
  }
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyP' && laeuft) { e.preventDefault(); pausieren(); return; }
    if (e.code === 'Escape' && karteOffen) { e.preventDefault(); karteSchliessen(); if (!laeuft) ansichtStart(); return; }
    const k = mapKey[e.code];
    if (!k || !eingabeErlaubt(e)) return;
    tasten[k] = true;
    e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    const k = mapKey[e.code];
    if (!k) return;
    tasten[k] = false;
    if (eingabeErlaubt(e)) e.preventDefault();
  });
  window.addEventListener('blur', () => {
    for (const k in tasten) tasten[k] = false;
  });

  function padKnopf(el, taste) {
    const an = e => { e.preventDefault(); tasten[taste] = true; el.classList.add('an'); };
    const aus = e => { e.preventDefault(); tasten[taste] = false; el.classList.remove('an'); };
    el.addEventListener('pointerdown', an);
    el.addEventListener('pointerup', aus);
    el.addEventListener('pointercancel', aus);
    el.addEventListener('pointerleave', aus);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  /* ---------------- API 2.0 ---------------- */
  function melden(was, detail) {
    try { window.dispatchEvent(new CustomEvent('marioland2:' + was, { detail: detail || {} })); } catch (e) { /* egal */ }
  }
  function fehler(code, feld) {
    const a = { ok: false, fehler: code };
    if (feld) a.feld = feld;
    return a;
  }
  function stilAktuell() {
    const s = document.documentElement.dataset.stil;
    return s === 'maedchen' || s === 'buben' ? s : 'klassisch';
  }
  function stilSetzen(stil) {
    if (typeof stil !== 'string') return null;
    if (stil === 'normal') stil = 'klassisch';
    if (['klassisch', 'maedchen', 'buben'].indexOf(stil) < 0) return null;
    document.documentElement.dataset.stil = stil;
    document.documentElement.style.colorScheme = stil === 'buben' ? 'dark' : 'light';
    if (typeof TGStil !== 'undefined' && TGStil.setze) TGStil.setze(stil);
    return stil;
  }
  function einstellungen() {
    return {
      stufen: [], stil: stilAktuell(), stilWahl: !!window.TGStil,
      level: gespeichertesLevel, levelAnzahl: LEVEL_ANZAHL, levelWahl: true,
      levelGeheim: Object.keys(ML2Daten.geheim || {}).map(Number).sort((a, b) => a - b),
      version: VERSION,
    };
  }
  function zustandKopie() {
    const z = zustand || {};
    return {
      laeuft: !!laeuft, pausiert: !!pausiert, tick: tick,
      level: levelNr, levelAnzahl: LEVEL_ANZAHL, punkte: z.muenzen || 0,
      muenzen: z.muenzen || 0, leben: z.leben || 0, zeit: z.zeit || 0,
      x: z.x || 0, y: z.y || 0, richtung: { x: 0, y: 0 },
      extras: [], startbildschirm: !laeuft && !karteOffen,
      beendet: karteOffen && !laeuft, grund: endGrund,
      sieg: z.sieg || null, geheim: geheimStart,
      modus: z.modus || 0, frame: z.frame || 0,
      trainer: { aktiv: trainer.aktiv, unendlichLeben: trainer.leben, ausgaenge: trainer.ausgaenge },
      stil: stilAktuell(),
    };
  }
  function pausieren() {
    if (!laeuft || pausiert) return fehler('spiel-laeuft-nicht');
    pausiert = true;
    karteZeigen('pause', 'Pause', 'Das Spiel steht. Weiter mit dem Knopf oder P.', 'Weiterspielen', 'Startbildschirm');
    melden('pausiert', { tick: tick });
    return { ok: true, pausiert: true };
  }
  function weiter() {
    if (!laeuft || !pausiert) return fehler('spiel-laeuft-nicht');
    pausiert = false;
    karteSchliessen();
    melden('weiter', { tick: tick });
    return { ok: true, pausiert: false };
  }
  function apiStart(konfiguration) {
    const k = (konfiguration === undefined || konfiguration === null) ? {} : konfiguration;
    if (typeof k !== 'object' || Array.isArray(k)) return fehler('konfiguration-muss-objekt-sein');
    const erlaubt = ['level', 'stil'];
    for (const feld of Object.keys(k)) if (erlaubt.indexOf(feld) < 0) return fehler('unbekanntes-feld', feld);
    if (Object.prototype.hasOwnProperty.call(k, 'stil')) {
      if (!stilSetzen(k.stil)) return fehler('unbekannter-stil', 'stil');
    }
    if (Object.keys(k).length === 0 || Object.prototype.hasOwnProperty.call(k, 'level')) {
      if (laeuft) return fehler('spiel-laeuft');
      const nr = Object.prototype.hasOwnProperty.call(k, 'level') ? Number(k.level) : 1;
      if (!Number.isInteger(nr) || nr < 1 || nr > LEVEL_ANZAHL) {
        return fehler('level-muss-1-bis-' + LEVEL_ANZAHL + '-sein', 'level');
      }
      starten(nr, false);
      return { ok: true, gestartet: true, level: nr, levelAnzahl: LEVEL_ANZAHL };
    }
    return { ok: true, gestartet: false, stil: stilAktuell(), nurAnsicht: true };
  }
  function apiAktion(name, datenArg) {
    if (datenArg !== undefined && (typeof datenArg !== 'object' || datenArg === null || Array.isArray(datenArg))) {
      return fehler('daten-muessen-objekt-sein');
    }
    const d = datenArg || {};
    if (name === 'start') return apiStart(d);
    if (name === 'pause') return pausieren();
    if (name === 'weiter' || name === 'resume' || name === 'fortsetzen') return weiter();
    if (name === 'startseite' || name === 'stop') { ansichtStart(); return { ok: true, startbildschirm: true }; }
    if (name === 'neu') {
      karteSchliessen(); laeuft = false;
      starten(levelNr, geheimStart);
      return { ok: true, gestartet: true, level: levelNr };
    }
    if (name === 'level') {
      const nr = Number(d.level);
      if (!Number.isInteger(nr) || nr < 1 || nr > LEVEL_ANZAHL) {
        return fehler('level-muss-1-bis-' + LEVEL_ANZAHL + '-sein', 'level');
      }
      starten(nr, !!d.geheim);
      return { ok: true, level: nr, levelAnzahl: LEVEL_ANZAHL };
    }
    if (name === 'stil') {
      const s = stilSetzen(d.stil);
      return s ? { ok: true, stil: s, nurAnsicht: true } : fehler('unbekannter-stil', 'stil');
    }
    if (name === 'trainer') {
      let geaendert = false;
      if (Object.prototype.hasOwnProperty.call(d, 'aktiv')) geaendert = trainerSetzen('aktiv', d.aktiv) || geaendert;
      if (Object.prototype.hasOwnProperty.call(d, 'unendlichLeben')) geaendert = trainerSetzen('leben', d.unendlichLeben) || geaendert;
      if (Object.prototype.hasOwnProperty.call(d, 'ausgaenge')) geaendert = trainerSetzen('ausgaenge', d.ausgaenge) || geaendert;
      if (!geaendert) return fehler('unbekannte-aktion');
      return { ok: true, trainer: { aktiv: trainer.aktiv, unendlichLeben: trainer.leben, ausgaenge: trainer.ausgaenge } };
    }
    const richtungen = { links: 'left', rechts: 'right', hoch: 'jump', runter: 'down' };
    if (richtungen[name]) {
      if (!laeuft || pausiert) return fehler('aktion-nicht-erlaubt');
      tasten[richtungen[name]] = true;
      setTimeout(() => { tasten[richtungen[name]] = false; }, 120);
      return { ok: true };
    }
    if (name === 'richtung') {
      const x = Number(d.x), y = Number(d.y);
      if (!Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) > 1 || Math.abs(y) > 1 || (x === 0 && y === 0)) {
        return fehler('richtung-ungueltig');
      }
      if (!laeuft || pausiert) return fehler('aktion-nicht-erlaubt');
      tasten.right = x > 0; tasten.left = x < 0; tasten.down = y > 0;
      setTimeout(() => { tasten.right = tasten.left = tasten.down = false; }, 120);
      return { ok: true };
    }
    if (name === 'springen') {
      if (!laeuft || pausiert) return fehler('aktion-nicht-erlaubt');
      tasten.jump = true;
      setTimeout(() => { tasten.jump = false; }, 120);
      return { ok: true };
    }
    if (name === 'rennen') {
      if (!laeuft || pausiert) return fehler('aktion-nicht-erlaubt');
      tasten.run = !!d.an;
      return { ok: true, rennen: tasten.run };
    }
    if (name === 'tick') {
      /* Nur für Automaten und Prüfskripte: rechnet Bildern nach, ohne auf
         requestAnimationFrame zu warten (im Hintergrund-Tab pausiert der Browser). */
      if (!laeuft || pausiert) return fehler('spiel-laeuft-nicht');
      const n = Math.max(1, Math.min(600, Number(d && d.bilder) || 1));
      for (let i = 0; i < n && laeuft; i++) schritt();
      if (zustand) { hud(zustand); zeichne(zustand); }
      return { ok: true, tick: tick, x: Math.round(zustand.x), y: Math.round(zustand.y), leben: zustand.leben };
    }
    return fehler('unbekannte-aktion');
  }

  /* ---------------- Start ---------------- */
  function binden() {
    for (const b of document.querySelectorAll('[data-taste]')) padKnopf(b, b.dataset.taste);

    const startKnopf = $('start-knopf');
    if (startKnopf) startKnopf.addEventListener('click', () => {
      const { nr, geheim } = levelAusWert(elStartLevel.value);
      starten(nr, geheim);
    });
    if (elStartLevel) elStartLevel.addEventListener('change', () => {
      const { nr, geheim } = levelAusWert(elStartLevel.value);
      gespeichertesLevel = nr;
      geheimStart = geheim;
      baueSelect(elStartLevel, elStartLevel.value);
      try { localStorage.setItem(SP_LEVEL, String(nr)); } catch (e) { /* egal */ }
    });
    if (elLevel) elLevel.addEventListener('change', () => {
      const { nr, geheim } = levelAusWert(elLevel.value);
      starten(nr, geheim);
    });
    const pauseKnopf = $('knopf-pause');
    if (pauseKnopf) pauseKnopf.addEventListener('click', () => { if (laeuft) { pausiert ? weiter() : pausieren(); } });
    const vollbild = $('knopf-vollbild');
    if (vollbild) vollbild.addEventListener('click', vollbildUmschalten);
    const startseite = $('knopf-startseite');
    if (startseite) startseite.addEventListener('click', () => { ansichtStart(); });
    const trainerKnopf = $('knopf-trainer');
    if (trainerKnopf) trainerKnopf.addEventListener('click', () => {
      const p = $('trainer');
      p.hidden = !p.hidden;
      trainerKnopf.setAttribute('aria-expanded', String(!p.hidden));
    });
    elKarteKnopf.addEventListener('click', () => {
      if (elKarte.dataset.art === 'pause') { weiter(); return; }
      karteSchliessen();
      starten(levelNr, geheimStart);
    });
    elKarteZweit.addEventListener('click', () => { karteSchliessen(); ansichtStart(); });
    $('karte-schliessen').addEventListener('click', () => {
      karteSchliessen();
      if (!laeuft) ansichtStart();
    });

    const a = $('tr-aktiv'), l = $('tr-leben'), g = $('tr-ausgaenge');
    if (a) a.addEventListener('change', () => trainerSetzen('aktiv', a.checked));
    if (l) l.addEventListener('change', () => trainerSetzen('leben', l.checked));
    if (g) g.addEventListener('change', () => trainerSetzen('ausgaenge', g.checked));
    for (const lab of document.querySelectorAll('label[for]')) {
      lab.addEventListener('click', e => {
        e.preventDefault();
        const ziel = document.getElementById(lab.htmlFor);
        if (!ziel || ziel.disabled) return;
        ziel.checked = !ziel.checked;
        ziel.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    for (const el of [elStart, elSpiel]) {
      if (el) el.addEventListener('click', e => e.stopPropagation());
    }
  }

  function vollbildUmschalten() {
    const doc = document;
    if (!doc.fullscreenElement) {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => {});
    }
  }
  window.addEventListener('resize', () => requestAnimationFrame(passeFeld));
  window.addEventListener('orientationchange', () => setTimeout(passeFeld, 120));
  if (window.ResizeObserver) {
    const buehne = document.querySelector('.buehne');
    if (buehne) new ResizeObserver(() => passeFeld()).observe(buehne);
    passeFeld();
  }
  document.addEventListener('fullscreenchange', () => {
    setTimeout(passeFeld, 120);
    const b = $('knopf-vollbild');
    if (!b) return;
    const an = !!document.fullscreenElement;
    b.textContent = an ? 'Vollbild aus' : 'Vollbild';
    b.setAttribute('aria-pressed', String(an));
  });

  /* ---------------- Initialisierung ---------------- */
  function init() {
    if (typeof ML2Daten === 'undefined') return;
    const buehne = document.querySelector('.buehne');
    if (buehne) buehne.addEventListener('transitionend', passeFeld);
    trainerLaden();
    try { gespeichertesLevel = Number(localStorage.getItem(SP_LEVEL)) || 1; } catch (e) { gespeichertesLevel = 1; }
    if (gespeichertesLevel < 1 || gespeichertesLevel > LEVEL_ANZAHL) gespeichertesLevel = 1;
    binden();
    trainerAnwenden();
    elStartLevel.value = String(gespeichertesLevel);
    levelLaden(gespeichertesLevel, false).then(() => {
      laeuft = false;
      ansichtStart();
      raf = requestAnimationFrame(schleife);
      melden('bereit', { version: VERSION });
    }).catch(err => {
      if (elStartInfo) elStartInfo.textContent = 'Fehler beim Laden: ' + err.message;
      raf = requestAnimationFrame(schleife);
      melden('bereit', { version: VERSION });
    });
  }

  window.MarioLand2 = Object.freeze({
    name: 'Super Mario Land 2', version: VERSION, bereit: true,
    whenReady: function () { return Promise.resolve({ ok: true, version: VERSION }); },
    start: apiStart,
    einstellungen: einstellungen,
    zustand: zustandKopie,
    startbildschirm: function () { ansichtStart(); return { ok: true, startbildschirm: true }; },
    stop: function () { ansichtStart(); return { ok: true }; },
    pause: pausieren,
    resume: weiter,
    aktion: apiAktion,
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
