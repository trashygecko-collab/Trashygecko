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
  const VERSION = '1.25.28';
  const LEVEL_ANZAHL = 32;
  const SP_TRAINER = 'mario-land-2-trainer';
  const SP_LEVEL = 'mario-land-2-level';
  const SP_FORTSCHRITT = 'mario-land-2-fortschritt';

  /* Hintergrundkacheln: die Tile-Mappings enthalten BG-Kachelnummern.
     Bei LCDC.4 = 0 liegen die Nummern 0…$7F in $9000…$97FF, $80…$FF in
     $8800…$8FFF. Das Kachelblatt ist der VRAM-Abzug ab $8000, also
     Blattindex 256 + n (n < $80) bzw. n (n >= $80). Gegen phase4/bilder/
     level01.png geprüft: 100 % der dunklen Pixel stimmen überein. */
  const bgKachel = n => (n >= 0x80 ? n : 256 + n);

  const $ = id => document.getElementById(id);
  const cvs = $('screen');
  const ctx = cvs.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const elHudLevel = $('hud-level');
  const elHudMuenzen = $('hud-muenzen');
  const elHudLeben = $('hud-leben');
  const elHudZeit = $('hud-zeit');
  const elHudPower = $('hud-power');
  const elHudZiel = $('hud-ziel');
  const elHinweis = $('hinweis');
  const elPadUp = document.querySelector('[data-taste="up"]');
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
  let letzteMuenzen = 0;

  /* ---------------- Ton (Münze) ---------------- */
  /* Das Original spielt beim Blocktreffer $A460=7; Musik und Effekte waren
     bisher nicht nachgebaut. Hier nur der Münzton (zwei kurze Töne). */
  let tonKontext = null;
  function tonBereit() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!tonKontext && AC) { try { tonKontext = new AC(); } catch (e) { tonKontext = null; } }
    if (tonKontext && tonKontext.state === 'suspended') tonKontext.resume();
    return tonKontext;
  }
  function tonKurz(paare, typ, laut) {
    const c = tonBereit();
    if (!c) return;
    const t0 = c.currentTime;
    for (const p of paare) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = typ || 'square';
      o.frequency.setValueAtTime(p[0], t0 + p[1]);
      g.gain.setValueAtTime(0.0001, t0 + p[1]);
      g.gain.exponentialRampToValueAtTime(laut || 0.09, t0 + p[1] + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p[1] + 0.1);
      o.connect(g); g.connect(c.destination);
      o.start(t0 + p[1]); o.stop(t0 + p[1] + 0.12);
    }
  }
  function zaehleTon() { window.__ml2Toene = (window.__ml2Toene || 0) + 1; }
  function tonMuenze() { zaehleTon(); tonKurz([[988, 0], [1319, 0.07]], 'square', 0.09); }
  function tonGegner() { zaehleTon(); tonKurz([[196, 0], [147, 0.05]], 'square', 0.08); }
  function tonPanzer() { zaehleTon(); tonKurz([[147, 0], [110, 0.06]], 'square', 0.08); }
  function tonFeuer() { zaehleTon(); tonKurz([[523, 0], [294, 0.05]], 'square', 0.07); }
  let laeuft = false, pausiert = false, karteOffen = false;
  let letzteLeben = 3, totGesehen = false;
  let bilder = {}, acc = 0, letzteZeit = 0, raf = null;
  let endGrund = '';

  const trainer = { aktiv: false, level: false, leben: false,
    unverwundbar: false, zeit: false, ausgaenge: false };
  let gespeichertesLevel = 1;
  let trainerWahl = null;   // {nr, geheim}: im Trainer angetippt, noch nicht gestartet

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
  /* Mario trägt im Original die OBJ-Palette 0 des Levels (OBP0). Die Posen
     wurden in Level-1-Farben aufgenommen; hier werden sie auf die drei
     OBP0-Farben des aktuellen Levels umgefärbt (nach Helligkeit). */
  /* Mario-Bilder: mario.png ist die Grundfigur, die beiden Formen liegen
     fertig umgefärbt daneben (tiles/mario_f1.png bis _f3.png). Kein getImageData
     mehr: auf file:// sind Bildpixel gesperrt und warfen "The operation is
     insecure" bzw. "canvas has been tainted". */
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
  /* Jede Funktion ist einzeln schaltbar. Ohne Trainer ist alles aus, der Kern
     rechnet mit den Originalwerten. Die Levelauswahl ist eine reine
     Trainerfunktion: sie liest die Leveldaten, schreibt aber keinen
     Spielfortschritt und ändert keine Leveldaten. */
  function trainerLaden() {
    try {
      const g = JSON.parse(localStorage.getItem(SP_TRAINER) || '{}');
      trainer.aktiv = !!g.aktiv;
      /* Phase 14 zeigte die Levelauswahl schon mit dem Hauptschalter. Fehlt das
         Feld im gespeicherten Stand, bleibt dieses Verhalten erhalten. */
      trainer.level = trainer.aktiv && g.level !== false;
      trainer.leben = trainer.aktiv && !!g.leben;
      trainer.unverwundbar = trainer.aktiv && !!g.unverwundbar;
      trainer.zeit = trainer.aktiv && !!g.zeit;
      trainer.ausgaenge = trainer.aktiv && !!g.ausgaenge;
    } catch (e) { /* egal */ }
  }
  function trainerSpeichern() {
    try {
      localStorage.setItem(SP_TRAINER, JSON.stringify({
        aktiv: trainer.aktiv, level: trainer.level, leben: trainer.leben,
        unverwundbar: trainer.unverwundbar, zeit: trainer.zeit,
        ausgaenge: trainer.ausgaenge,
      }));
    } catch (e) { /* egal */ }
  }
  function startInfoText() {
    const { nr } = levelAusWert(elStartLevel ? elStartLevel.value : '1');
    const teile = ['Level ' + String(nr).padStart(2, '0') + ' gewählt'];
    if (trainer.aktiv) teile.push('Trainer aktiv');
    if (trainer.level) teile.push('alle Level frei');
    return teile.join(' \u00b7 ') + ' \u00b7 „Level starten“ oder Weltkarte';
  }
  function trainerAnwenden() {
    if (typeof TGKern !== 'undefined' && TGKern.setOptionen) {
      TGKern.setOptionen({
        unendlichLeben: trainer.leben,
        unverwundbar: trainer.unverwundbar,
        unendlichZeit: trainer.zeit,
      });
    }
    const karte = $('trainer');
    if (karte) karte.classList.toggle('an', trainer.aktiv);
    const schalter = {
      'tr-aktiv': trainer.aktiv,
      'tr-alle': trainer.level,
      'tr-leben': trainer.leben,
      'tr-unverwundbar': trainer.unverwundbar,
      'tr-zeit': trainer.zeit,
      'tr-ausgaenge': trainer.ausgaenge,
    };
    for (const id of Object.keys(schalter)) {
      const el = $(id);
      if (!el) continue;
      el.checked = schalter[id];
      el.disabled = !trainer.aktiv && id !== 'tr-aktiv';
    }
    /* Die Levelauswahl gehoert zu "Alle Level freischalten" - nicht schon zum
       Hauptschalter. So laesst sich der Trainer auch nur fuer Leben oder
       Unverwundbarkeit einschalten, ohne die Karte zu ersetzen. */
    const frei = trainer.aktiv && trainer.level;
    const raster = $('tr-level-feld');
    if (raster) raster.hidden = !frei;
    /* Die Direktauswahl im Startbildschirm bleibt immer sichtbar: sie ist der
       zweite Startweg neben der Weltkarte. Der Trainer schaltet nur das
       Levelraster frei, nicht die Auswahl selbst. */
    const startKarte = $('start-karte');
    if (startKarte) startKarte.hidden = true;
    if (elStartInfo && !laeuft) elStartInfo.textContent = startInfoText();
    const status = $('tr-status');
    if (status) {
      const teile = [];
      if (trainer.level) teile.push('Level 1\u201332 frei');
      if (trainer.leben) teile.push('unendlich Leben');
      if (trainer.unverwundbar) teile.push('unverwundbar');
      if (trainer.zeit) teile.push('Zeit steht');
      if (trainer.ausgaenge) teile.push('7 geheime Ausg\u00e4nge');
      status.textContent = trainer.aktiv
        ? 'Trainer aktiv' + (teile.length ? ' \u00b7 ' + teile.join(' \u00b7 ') : ' \u00b7 keine Option gew\u00e4hlt')
        : 'Normalmodus \u00b7 Mechanik unver\u00e4ndert';
    }
    baueLevelListen();
    baueLevelRaster();
    baueGeheimRaster();
    markiereLevel();
    trainerSpeichern();
  }
  function trainerStand() {
    return {
      aktiv: trainer.aktiv, alleLevel: trainer.level, unendlichLeben: trainer.leben,
      unverwundbar: trainer.unverwundbar, unendlichZeit: trainer.zeit,
      ausgaenge: trainer.ausgaenge, level: laeuft ? levelNr : gespeichertesLevel,
      levelAnzahl: LEVEL_ANZAHL,
    };
  }
  function trainerSetzen(feld, wert) {
    if (feld === 'aktiv') {
      trainer.aktiv = !!wert;
      if (!trainer.aktiv) {
        trainer.level = false; trainer.leben = false;
        trainer.unverwundbar = false; trainer.zeit = false;
        trainer.ausgaenge = false;
      }
    } else if (feld === 'level') {
      trainer.level = trainer.aktiv && !!wert;
    } else if (feld === 'leben') {
      trainer.leben = trainer.aktiv && !!wert;
    } else if (feld === 'unverwundbar') {
      trainer.unverwundbar = trainer.aktiv && !!wert;
    } else if (feld === 'zeit') {
      trainer.zeit = trainer.aktiv && !!wert;
    } else if (feld === 'ausgaenge') {
      trainer.ausgaenge = trainer.aktiv && !!wert;
    } else {
      return false;
    }
    trainerAnwenden();
    return true;
  }

  /* ---------------- Levelauswahl ---------------- */
  /* Sieben Level haben in den Originaldaten keinen Zielblock ($4A/$4B):
     06, 10, 14, 17, 20, 24, 25 (daten.js, ziele: []). Der Abschlussausloeser
     der ROM (Boss-Tod, Auto-Scroll-Ende, Timer, Event-Bytecode) ist nicht
     belegt; deshalb wird das Level sichtbar gekennzeichnet und keine
     Ersatz-Bossroutine eingebaut. */
  const ZIEL_HINWEIS = ' · Abschluss nicht belegt';
  function ohneZiel(nr) {
    const d = ML2Daten.level[String(nr)];
    return !!d && Array.isArray(d.ziele) && d.ziele.length === 0;
  }
  function optText(nr, geheim) {
    const zone = (ML2Daten.index[nr] && ML2Daten.index[nr].zone) || '';
    const l = 'L' + String(nr).padStart(2, '0') + ' · ' + zone;
    return (geheim ? l + ' · geheimer Ausgang' : l) + (ohneZiel(nr) ? ZIEL_HINWEIS : '');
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
  /* Levelraster 1-32: ein Knopf je Level, startbar ueber #tr-start (auch
     auf dem Smartphone). Es liest nur Zone und Fortschritt, schreibt nichts. */
  function baueLevelRaster() {
    const feld = $('tr-level');
    if (!feld) return;
    feld.textContent = '';
    for (let nr = 1; nr <= LEVEL_ANZAHL; nr++) {
      const zone = (ML2Daten.index[nr] && ML2Daten.index[nr].zone) || '';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tr-lvl';
      b.dataset.level = String(nr);
      b.textContent = 'L' + String(nr).padStart(2, '0');
      b.title = 'Level ' + nr + (zone ? ' · ' + zone : '') + (ohneZiel(nr) ? ZIEL_HINWEIS : '') + (fortschritt[nr] ? ' · geschafft' : '');
      b.setAttribute('aria-label', b.title);
      if (fortschritt[nr]) b.classList.add('fertig');
      feld.appendChild(b);
    }
    markiereLevel();
  }
  /* Nur die Markierung nachziehen – der Knopf, auf den geklickt wurde, bleibt
     erhalten (kein Neuaufbau, damit der Fokus nicht springt). */
  function markiereLevel() {
    const wahl = trainerWahl || { nr: laeuft ? levelNr : gespeichertesLevel, geheim: laeuft ? geheimStart : false };
    for (const id of ['tr-level', 'tr-geheim']) {
      const feld = $(id);
      if (!feld) continue;
      for (const b of feld.querySelectorAll('button[data-level]')) {
        const nr = Number(b.dataset.level);
        if (!nr) continue;
        const an = nr === wahl.nr && !!(b.dataset.geheim) === !!(wahl.geheim);
        b.classList.toggle('an', an);
        if (an) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      }
    }
    const anzeige = wahl.nr;
    const info = $('tr-levelinfo');
    if (info) {
      const zone = (ML2Daten.index[anzeige] && ML2Daten.index[anzeige].zone) || 'Level';
      info.textContent = ((laeuft && !trainerWahl) ? 'im Spiel: L' : 'gewählt: L') + String(anzeige).padStart(2, '0') + ' · ' + zone
        + (wahl.geheim ? ' · geheimer Ausgang' : '') + (ohneZiel(anzeige) ? ZIEL_HINWEIS : '');
    }
    const start = $('tr-start');
    if (start) {
      start.textContent = 'Level ' + String(wahl.nr).padStart(2, '0')
        + (wahl.geheim ? ' · geheimer Ausgang starten' : ' starten');
    }
  }
  /* Die sieben geheimen Ausgaenge als eigene Knopfreihe (nur mit der Option). */
  function baueGeheimRaster() {
    const feld = $('tr-geheim');
    if (!feld) return;
    feld.textContent = '';
    const liste = (trainer.aktiv && trainer.ausgaenge && ML2Daten.geheim)
      ? Object.keys(ML2Daten.geheim).map(Number).sort((a, b) => a - b) : [];
    feld.hidden = !liste.length;
    if (!liste.length) return;
    const t = document.createElement('p');
    t.className = 'tr-titel2';
    t.textContent = 'Geheime Ausgänge';
    feld.appendChild(t);
    const reihe = document.createElement('div');
    reihe.className = 'tr-level';
    for (const nr of liste) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tr-lvl geheim';
      b.dataset.level = String(nr);
      b.dataset.geheim = '1';
      b.textContent = '★' + String(nr).padStart(2, '0');
      b.title = 'Level ' + nr + ' · geheimer Ausgang';
      b.setAttribute('aria-label', b.title);
      reihe.appendChild(b);
    }
    feld.appendChild(reihe);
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
        kachel(tiles.bg, bgKachel(mappingBytes[m]), dx, dy, false, false);
        kachel(tiles.bg, bgKachel(mappingBytes[m + 1]), dx + 8, dy, false, false);
        kachel(tiles.bg, bgKachel(mappingBytes[m + 2]), dx, dy + 8, false, false);
        kachel(tiles.bg, bgKachel(mappingBytes[m + 3]), dx + 8, dy + 8, false, false);
      }
    }
  }
  /* Animation aus anim.js: Framesatz je Spielhaelfte (Level 1-10 / 11-32) und
     Art, Takt in Bildern. Quelle: Originalaufnahme (Slot+11 = $FFDB je Bild)
     und ROM-Mapping-Tabellen $CF11/$C0B1; ein Satz gilt nur fuer seine Art,
     fremde Gegner bleiben unberuehrt. */
  function objektTeile(o) {
    const a = window.ML2Anim;
    if (!a || !a.saetze) return o.teile;
    const h = levelNr <= 10 ? '1' : '2';
    const satz = a.saetze[h] && a.saetze[h][String(o.kind)];
    if (!satz || !satz.frames || !satz.frames.length) return o.teile;
    const takt = satz.takt && satz.takt.length === satz.frames.length ? satz.takt : null;
    let pos = 0;
    if (takt) {
      let summe = 0;
      for (const t of takt) summe += t;
      let r = (o.animT | 0) % summe;
      while (pos < takt.length - 1 && r >= takt[pos]) { r -= takt[pos]; pos++; }
    } else {
      pos = Math.floor((o.animT | 0) / 8) % satz.frames.length;
    }
    const idx = satz.frames[pos];
    const teile = a.teile[h] && a.teile[h][String(idx)];
    return teile && teile.length ? teile : o.teile;
  }
  function zeichneObjekt(o, z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const teile = objektTeile(o);
    /* Palette je Kachel (Attributbit 4 = OBP1), Blickrichtung als Spiegelung.
       Die Teile aus den ROM-Mapping-Tabellen ($C0B1/$CF11) zeigen ungespiegelt
       nach links (Messung L01 Art 1: Kopf und Fuehler links). Nach rechts
       (+1) wird deshalb gespiegelt, nach links (-1) bleibt das Bild stehen -
       das entspricht dem Flip-Bit $FFDD Bit 5 im Original. */
    let xmin = 999, xmax = -999;
    for (const t of teile) {
      const sx = t[1] > 127 ? t[1] - 256 : t[1];
      xmin = Math.min(xmin, sx); xmax = Math.max(xmax, sx + 8);
    }
    const gespiegelt = o.richtung > 0;
    for (const [dy, dx, tile, attr] of teile) {
      const sy = dy > 127 ? dy - 256 : dy;
      let sx = dx > 127 ? dx - 256 : dx;
      if (gespiegelt) sx = xmin + xmax - 8 - sx;
      const sheet = (attr & 0x10) ? tiles.o1 : tiles.o0;
      const fx = ((attr & 0x20) !== 0) !== gespiegelt;
      /* Phase 82: Slot-Y + Teile-dy ist die Sprite-Position (Originalmessung
         ueber 32 Level); der fruehere +16-Anker liess alle Gegner 16 px
         tiefer im Boden stehen. Zusatzversatz je Art nur bei belegter
         Ausnahme (Y_VERSATZ in kern.js). */
      kachel(sheet, tile, o.x + sx - ox,
        o.y + sy + (o.yVersatz === undefined ? 0 : o.yVersatz) - oy, fx, !!(attr & 0x40));
    }
  }

  /* ---------- Items und Feuerball (Phase 33) ---------- */
  /* Grafik: 16x16-Pixelbilder des Nachbaus. Die ROM-Kacheln des Items sind
     nicht zugeordnet (Phase 30 fand nur Kachelindizes im Bildpuffer), die
     Formen entsprechen den belegten Arten aus $3455. 1 = dunkel, 2 = mittel,
     3 = hell, . = durchsichtig. */
  const ITEM_BILDER = {
    pilz: [
      "................",
      ".....111111.....",
      "...1133333311...",
      "..133333333331..",
      "..133113311331..",
      ".13331113311331.",
      ".13311111111331.",
      ".13333333333331.",
      ".11333333333311.",
      "..113333333311..",
      "...1122222211...",
      "...1222222221...",
      "...1222222221...",
      "....12222221....",
      "....11111111....",
      "................",
    ],
    blume: [
      "................",
      ".....111111.....",
      "...1133333311...",
      "..133333333331..",
      "..133311133331..",
      "..133111113331..",
      "..133311133331..",
      "..133333333331..",
      "...1133333311...",
      ".....112211.....",
      "......1221......",
      "......1221......",
      "....11222211....",
      "......1221......",
      ".....112211.....",
      "................",
    ],
    karotte: [
      "................",
      ".....1.11.1.....",
      "....1121211.....",
      "...1122222211...",
      "..113333333311..",
      "..133333333331..",
      "..133333333331..",
      "...1333333331...",
      "....13333331....",
      ".....133331.....",
      "......1331......",
      "......1331......",
      ".......11.......",
      "................",
      "................",
      "................",
    ],
    stern: [
      "................",
      ".......11.......",
      "......1331......",
      "......1331......",
      "..111133331111..",
      "..133333333331..",
      "...1333333331...",
      "....13333331....",
      "....13333331....",
      ".....133331.....",
      "......1331......",
      "......1331......",
      ".......11.......",
      "................",
      "................",
      "................",
    ],
    einsup: [
      "................",
      "..1111..1111....",
      ".133331133331...",
      ".133333333331...",
      "..1333333331....",
      "...13333331.....",
      "....133331......",
      ".....1331.......",
      "......11........",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
    ],
  };
  /* Feste Farben je Art: die OBJ-Palette des Levels ist selbst gruen, ein
     gruenes Item waere im Levelhintergrund unsichtbar. 1 = Rand,
     2 = Nebenfarbe, 3 = Hauptfarbe. */
  const ITEM_FARBEN = {
    pilz: ['#0f380f', '#9bbc0f', '#ffffff'],
    blume: ['#0f380f', '#4a8f2a', '#f8d878'],
    karotte: ['#0f380f', '#4a8f2a', '#f09040'],
    stern: ['#0f380f', '#c8a020', '#f8e070'],
    einsup: ['#0f380f', '#d05070', '#ff90a8'],
  };
  function zeichneFund(o, z) {
    if (!tiles) return;
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const bild = ITEM_BILDER[o.art] || ITEM_BILDER.pilz;
    const f = ITEM_FARBEN[o.art] || ITEM_FARBEN.pilz;
    const x0 = Math.round(o.x - ox), y0 = Math.round(o.y - oy);
    for (let y = 0; y < 16; y++) {
      const zeile = bild[y];
      if (!zeile) continue;
      for (let x = 0; x < 16; x++) {
        const c = zeile[x];
        if (c === '.' || c === undefined) continue;
        ctx.fillStyle = f[c === '1' ? 0 : c === '2' ? 1 : 2];
        ctx.fillRect(x0 + x, y0 + y, 1, 1);
      }
    }
  }
  /* Feuerball: 8x8, weiss mit dunklem Rand und warmem Kern. */
  function zeichneFeuer(o, z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const x = Math.round(o.x - ox), y = Math.round(o.y - oy);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(x + 1, y, 6, 8);
    ctx.fillRect(x, y + 1, 8, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1, y + 1, 6, 6);
    ctx.fillStyle = '#f0a050';
    ctx.fillRect(x + 2, y + 2, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, y + 3, 2, 2);
  }

  /* Zustandsfarben (Phase 33): die ROM-Grafik der Formen (Super/Feuer/Hase)
     ist nicht zugeordnet, deshalb sind die Zustaende ueber Palette und
     Hasenohren gekennzeichnet. Die Faehigkeiten selbst sind echt. */
  let formBilder = null;
  function marioBild(power) {
    if (!tiles || !tiles.mario) return null;
    if (!power) return tiles.mario;
    return (formBilder && formBilder[power]) || tiles.mario;
  }
  /* Dunkler Umriss von Marios Bild fuer die Weltkarte. */
  let marioSchatten = null;
  function marioUmriss() {
    if (marioSchatten || !tiles || !tiles.mario) return marioSchatten;
    const base = tiles.mario;
    const c = document.createElement('canvas');
    c.width = base.width; c.height = base.height;
    const g = c.getContext('2d');
    g.drawImage(base, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#0f380f';
    g.fillRect(0, 0, c.width, c.height);
    marioSchatten = c;
    return c;
  }
  function zeichneOhren(dx, dy) {
    ctx.fillStyle = '#fff0f4';
    ctx.fillRect(dx + 3, dy - 6, 3, 7);
    ctx.fillRect(dx + 10, dy - 6, 3, 7);
    ctx.fillStyle = '#e08aa0';
    ctx.fillRect(dx + 4, dy - 4, 1, 4);
    ctx.fillRect(dx + 11, dy - 4, 1, 4);
  }

  /* Mario: fuenf Posen als 16x24-Frames (stehen, laufen 1/2, Sterben,
     Ducken). Im Original entsteht die Animation durch Umschreiben der Kacheln;
     die Posen zeigen nach rechts (Messung L02: Deckung 0,84 mit dem Original
     nach rechts, 0,72 gespiegelt). Die Todespose lag im Blatt gespiegelt vor
     und wurde in mario.png mitgedreht. Frame 4 ist der echte 16x16-Duckframe
     aus den ROM-Kacheln 47/46/63/62 (OAM y 122/130). */
  let landeBilder = 0;
  function marioPose(z) {
    if (z.tot > 0) return 3;
    if (z.duck && z.boden) return 4;                          // eigener ROM-Duckframe
    if (!z.boden) return 1 + (Math.floor(z.frame / 6) % 2);   // Sprung/Fall: Beinwechsel
    if (landeBilder > 0) return 0;                            // Landung: Standpose
    if (Math.abs(z.vx) < 0.05) return 0;
    return 1 + (Math.floor(tick / 6) % 2);
  }
  function zeichneMario(z) {
    const ox = z.cam.x - 80, oy = z.cam.y - 72;
    const pose = marioPose(z);
    /* Phase 36: Mario sitzt im Original 6 px tiefer als Objekte gleicher
       Welt-Y (L01: OAM-Oberkante 98 bei y 468/cam 448). */
    const dx = Math.round(z.x - ox);
    const dy = Math.round(z.y - oy) + 6;
    const bild = marioBild(z.power) || tiles.mario;
    /* Phase 48: Ducken ist im ROM eine eigene 16x16-Figur aus den Kacheln
       47/46/63/62 (OAM y 122/130). Frame 4 wird 8 px tiefer gesetzt, damit
       die Füße auf dem Boden bleiben. */
    const duck = z.duck && z.boden;
    const hoehe = duck ? 16 : 24;
    const dyBild = dy + (duck ? 8 : 0);
    /* Die Posen zeigen nach rechts. Nach rechts = Originalbild, nach links
       = gespiegelt (im Original Flip-Bit $FFDD Bit 5). */
    if (z.spin) {
      /* Phase 43: Down in der Luft (ROM $126F) dreht das Bild. */
      ctx.save();
      ctx.translate(dx + 8, dy + 12);
      ctx.rotate((Math.floor(z.frame / 4) % 4) * Math.PI / 2);
      if (z.blick < 0) ctx.scale(-1, 1);
      ctx.drawImage(bild, pose * 16, 0, 16, 24, -8, -12, 16, 24);
      ctx.restore();
    } else if (z.blick < 0) {
      ctx.save();
      ctx.translate(dx + 16, dyBild);
      ctx.scale(-1, 1);
      ctx.drawImage(bild, pose * 16, 0, 16, hoehe, 0, 0, 16, hoehe);
      ctx.restore();
    } else {
      ctx.drawImage(bild, pose * 16, 0, 16, hoehe, dx, dyBild, 16, hoehe);
    }
    if (z.power === 2) zeichneOhren(dx, dy);
  }
  /* Aufsteigende Münze über einem Block (aus kern.js: effekte). */
  function zeichneMuenzeEffekt(e, z) {
    const dx = Math.round(e.x - z.cam.x + 80);
    const dy = Math.round(e.y - (z.cam.y - 72));
    if (dx < -12 || dx > 172) return;
    const w = Math.max(2, Math.round(10 * Math.abs(Math.cos(e.t * 0.55))));
    ctx.fillStyle = '#a8791a';
    ctx.fillRect(dx - w / 2 - 1, dy - 1, w + 2, 14);
    ctx.fillStyle = '#f2cf3c';
    ctx.fillRect(dx - w / 2, dy, w, 12);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(dx - w / 2 + 1, dy + 1, Math.max(1, Math.round(w / 3)), 10);
  }
  function zeichne(z) {
    if (!z || !tiles) return;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 160, 144);
    zeichneLevel(z);
    if (z.effekte) for (const e of z.effekte) zeichneMuenzeEffekt(e, z);
    for (const o of z.objekte) {
      if (o.tot || !o.aktiv) continue;
      /* Phase 97: Item-Posen (Art 18/19/20/25) sind bis zum Blockstoss unsichtbar. */
      if (o.klasse === 'pose' && o.versteckt) continue;
      if (o.klasse === 'power' && o.auftauch > 0) {
        /* Phase 36: waehrend der Freigabe nur den Teil ueber der
           Blockoberkante zeigen, damit das Item sichtbar herauswaechst. */
        const kante = Math.round(o.y0 + 16 - (z.cam.y - 72));
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 160, kante); ctx.clip();
        zeichneFund(o, z); ctx.restore();
        continue;
      }
      if (o.klasse === 'power') zeichneFund(o, z);
      else if (o.klasse === 'feuer') zeichneFeuer(o, z);
      else zeichneObjekt(o, z);
    }
    const blinkt = (z.unverwundbar > 0 || z.schutz > 0) && Math.floor(z.frame / 2) % 2 === 1;
    if (!blinkt && (z.tot === 0 || Math.floor(z.frame / 4) % 2 === 0)) zeichneMario(z);
  }
  const POWER_NAMEN = ['Normal', 'Super', 'Hase', 'Feuer'];
  function hud(z) {
    if (!z) return;
    elHudLevel.textContent = daten ? daten.zone : '–';
    if (elHudPower) elHudPower.textContent = POWER_NAMEN[z.power | 0] || 'Normal';
    elHudMuenzen.textContent = z.muenzen;
    elHudLeben.textContent = z.leben;
    elHudZeit.textContent = z.zeit;
    if (z.sieg === 'normal') elHudZiel.textContent = 'Ziel erreicht ($4A)';
    else if (z.sieg === 'geheim') elHudZiel.textContent = 'Geheimer Ausgang ($4B)';
    else if (z.sieg === 'tuer') elHudZiel.textContent = 'Tür ($50/$51)';
    else if (z.sieg === 'rohr') elHudZiel.textContent = 'Röhre ($4C–$4F)';
    else if (Array.isArray(z.ziel) && z.ziel.length === 0) elHudZiel.textContent = 'Abschluss nicht belegt';
    else elHudZiel.textContent = '';
    elHinweis.textContent = z.a221 === 16 ? 'Röhrenfahrt …' : '';
  }

  /* ---------------- Weltkarte ---------------- */
  /* Daten: karte.js (aus phase3/weltkarte.json) – Knotenpunkte mit Level,
     Übergänge in andere Karten und Ausgangsverschiebungen. Die Zonenbilder
     sind die Originalkarten aus phase4/bilder (Knotenpositionen daraus
     geprüft). Der Hub hat in der ROM kein zusammenhängendes Kartenbild,
     deshalb wird er als Knotennetz mit den echten Übergängen gezeichnet. */
  const WK = window.ML2Karte || null;
  let wkAktiv = false, wkZ = null, wkBild = {}, fortschritt = {};
  let wkHerkunft = false;   // Level über die Weltkarte betreten?
  let wkMeldung = '', wkHinweis = 0;

  function fortschrittLaden() {
    try { fortschritt = JSON.parse(localStorage.getItem(SP_FORTSCHRITT) || '{}') || {}; }
    catch (e) { fortschritt = {}; }
  }
  function fortschrittSpeichern() {
    try { localStorage.setItem(SP_FORTSCHRITT, JSON.stringify(fortschritt)); } catch (e) { /* egal */ }
  }
  function wkKarte(id) {
    return WK.karten.find(k => k.id === id) || WK.karten[0];
  }
  function wkKnoten(node) {
    return WK.knoten.find(k => k.node === node) || WK.knoten[0];
  }
  function wkKnotenAuf(karteId) {
    return WK.knoten.filter(n => n.map === karteId);
  }
  /* Knoten aus dem ROM-Record ($5EE6, 8 Byte) und der Pfad-/Richtungstabelle:
       cx / cy  Kamerastand der Karte an diesem Knoten (+0…+3),
       ax / ay  Marios Bildanker (OAM-X/Y, +4/+5),
       dir      Richtungsmaske aus $6591 (über $650E/$4364), 0 = keine Vorgabe.
     Die Kamera wird auf die Kartengröße begrenzt: in den 160×144-Zonen steht
     sie fest, im 512×512-Hub folgt sie dem Knoten – genau wie im Original
     (gemessen: Hub SCX/SCY = Kamerastand, Mario bleibt auf dem Anker). */
  function wkKnotenPos(k) {
    const masse = wkMasse(wkKarte(k.map));
    const cx = Math.max(0, Math.min(k.cx | 0, Math.max(0, masse.w - WK_B)));
    const cy = Math.max(0, Math.min(k.cy | 0, Math.max(0, masse.h - WK_H)));
    return { x: cx + (k.ax | 0), y: cy + (k.ay | 0), cx, cy };
  }
  /* Richtungssperre: gemessen ist genau ein Fall – Knoten 40 lässt nur
     „unten“ zu (rechts/oben/links ohne Wirkung). Die Tabelle $6591 wird im
     ROM bei $435A über den LEVELindex ($650E + Knoten → $4364) gelesen, nicht
     über den Knoten; neun Knoten tragen im Record denselben Wert 64
     (33/34/36/40/42/60/80/81/82). Die allgemeine $6591-Regel steht unten;
     Knoten 40 behaelt zusaetzlich seinen gemessenen Kartenwechsel. */
  /* ROM $6591 (Tabelle ueber $650E/0x4364, je Knotenstatus): 0x10 rechts,
     0x20 links, 0x40 oben, 0x80 unten. Die Vorgabe gilt nur, solange der
     Levelknoten nicht geschafft ist ($A848 + Index, Bit 7). Knoten ohne
     Level oder ohne Maske (0) bleiben frei; Bossknoten haben 0. */
  const WK_MASKE = { 40: 'down' };
  const WK_DIRBIT = { right: 0x10, left: 0x20, up: 0x40, down: 0x80 };
  function wkBildLaden() {
    if (!WK) return Promise.resolve();
    return Promise.all(WK.karten.map(k => {
      if (wkBild[k.id] || !k.bild) return Promise.resolve();
      return bild('tiles/karte/' + k.bild + '.png')
        .then(img => { wkBild[k.id] = img; })
        .catch(() => { /* Bild fehlt: Karte bleibt einfarbig */ });
    }));
  }
  /* Übergänge dieser Karte in andere Karten: ein Knoten, an dem es weitergeht
     (aus den Kartenpaaren der Bewegungspfade). Je Zielkarte einer. */
  function wkTore(karteId) {
    const gesehen = new Set(), out = [];
    for (const e of WK.kanten) {
      const a = wkKnoten(e.a), b = wkKnoten(e.b);
      if (a.map === b.map) continue;
      let von = null, nach = null;
      if (a.map === karteId) { von = a; nach = b; }
      else if (b.map === karteId) { von = b; nach = a; }
      if (!von || !nach || gesehen.has(nach.map)) continue;
      gesehen.add(nach.map);
      const vp = wkKnotenPos(von);
      out.push({ x: vp.x, y: vp.y, node: von.node, map: nach.map, ziel: nach.node });
    }
    return out;
  }
  function wkTorHier() {
    if (!wkZ) return null;
    return wkTore(wkZ.karte).find(t => t.node === wkZ.node) || null;
  }
  function wkSetze(node) {
    const k = wkKnoten(node);
    const p = wkKnotenPos(k);
    wkZ = { node: k.node, x: p.x, y: p.y, ziel: null, lauf: 0, dauer: 1,
      vonX: p.x, vonY: p.y, nachX: p.x, nachY: p.y, torNach: null,
      ax: k.ax | 0, ay: k.ay | 0, karte: k.map, seite: (wkZ && wkZ.seite) || 1 };
    wkCam.x = p.cx; wkCam.y = p.cy;
  }
  function wkKarteAktuell() { return wkKarte(wkZ ? wkZ.karte : 0); }
  function wkStart() {
    if (!WK) return Promise.resolve(false);
    fortschrittLaden();
    if (!wkZ) wkSetze(WK.start);
    return wkBildLaden().then(() => {
      laeuft = false;
      pausiert = false;
      karteSchliessen();
      wkAktiv = true;
      wkHerkunft = true;
      padHochZeigen(true);
      wkMeldung = ''; wkHinweis = 0;
      elHinweis.textContent = 'Weltkarte: Richtungen laufen · A oder Tippen ins Bild betritt das Level';
      zeigeBuehne();
      wkZeichne();
      return true;
    }).then(() => bild('tiles/karte/mario-figur.png?v=' + VERSION)
      .then(i => { wkFigur = i; })
      .catch(() => { wkFigur = null; })
    ).then(() => { wkZeichne(); return true; });
  }
  /* Marsch über die ROM-Kette (Bank 24, $563A / Datei 0x6163A): vier Zeiger
     je Knoten (0 rechts, 1 links, 2 oben, 3 unten), Kette bis 00, danach der
     Zielknoten. Ein Kettenbyte = ein Abschnitt: 8 Bilder, bei Bit 4 nur 4,
     1 Pixel je Bild. Die Richtung ist eine Bitmaske: 1 = +X, 2 = -X,
     4 = -Y, 8 = +Y - Kombinationen (0x05, 0x0A, ...) laufen diagonal.
     0xA0 hat Richtung 0 und ist ein Pausenbyte ohne Bewegung. */
  const WK_SLOT = { right: 0, left: 1, up: 2, down: 3 };
  function wkWeg(node, dir) {
    const slot = WK_SLOT[dir];
    const liste = (WK.wege || {})[String(node)];
    if (!liste || slot === undefined) return null;
    return liste[slot] || null;
  }
  function wkMarsch(weg) {
    wkZ.marsch = { k: weg.k, i: 0, f: 0, z: weg.z };
    wkZ.ziel = weg.z;
    wkZ.ax0 = wkZ.ax; wkZ.ay0 = wkZ.ay;
  }
  /* Blickrichtung: das Original zeichnet Mario nach rechts, nach links
     gespiegelt, nach oben von hinten und nach unten von vorn (Phase 25 im
     ROM gemessen). Der Nachbau kann bisher nur die Seitenpose; gespiegelt
     wird nach der waagerechten Komponente des Kettenbytes, bei rein
     senkrechten Bytes bleibt die letzte Richtung stehen. */
  function wkBlick(d) {
    if (!wkZ) return;
    if (d & 2 && !(d & 1)) { wkZ.seite = -1; wkZ.blick = 'links'; }
    else if (d & 1 && !(d & 2)) { wkZ.seite = 1; wkZ.blick = 'rechts'; }
    else if (d & 4 && !(d & 8)) wkZ.blick = 'oben';
    else if (d & 8 && !(d & 4)) wkZ.blick = 'unten';
  }
  /* Richtung: nur über die ROM-Wege. Wo der Knoten eine Richtung vorgibt
     ($6591), ist jede andere gesperrt - solange sein Fortschritt offen ist. */
  function wkRichtung(dir) {
    if (!wkZ || wkZ.marsch || wkZ.uebergang) return false;
    const hier = wkKnoten(wkZ.node);
    /* ROM $6EF0/$43xx: die Richtungsvorgabe gilt nur, solange der Fortschritt
       des Knotens nicht gesetzt ist ($A848 + Index, Bit 7 = erledigt). */
    const erledigt = !!(hier.level && fortschritt[hier.level]);
    const alt = WK_MASKE[hier.node];
    if (!erledigt && alt && alt !== dir) return false;
    /* $61D7 prueft nur Levelknoten; Knoten ohne Level ($4218 = $FE) sind frei. */
    const romMaske = hier.level ? (hier.dir | 0) : 0;
    /* $61D7: nur die in $6591 gesetzte Richtung ist gesperrt; alle anderen
       Richtungen bleiben frei (Maske & gedrueckte Richtung == 0 -> frei). */
    if (!erledigt && (romMaske & WK_DIRBIT[dir])) return false;
    /* Gemessener Kartenwechsel (Original: Knoten 40 "unten" -> Knoten 28):
       Mario läuft aus der Karte heraus, danach steht der Zielknoten. */
    const ue = (WK.uebergaenge || []).find(u => u.von === hier.node && u.dir === dir);
    if (ue) {
      const vz = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
      wkZ.vonX = wkZ.x; wkZ.vonY = wkZ.y;
      wkZ.nachX = wkZ.x + vz[0] * 40; wkZ.nachY = wkZ.y + vz[1] * 40;
      wkZ.uebergang = true; wkZ.lauf = 0;
      wkZ.torNach = ue.nach;
      return true;
    }
    const weg = wkWeg(hier.node, dir);
    if (!weg) return false;
    if (dir === 'left') { wkZ.seite = -1; wkZ.blick = 'links'; }
    else if (dir === 'right') { wkZ.seite = 1; wkZ.blick = 'rechts'; }
    else if (dir === 'up') wkZ.blick = 'oben';
    else if (dir === 'down') wkZ.blick = 'unten';
    wkMarsch(weg);
    return true;
  }
  function wkBetreten() {
    if (!wkZ || wkZ.ziel != null) return false;
    const n = wkKnoten(wkZ.node);
    if (n.level) { starten(n.level, false, true); return true; }
    const tor = wkTorHier();
    if (tor) {
      wkSetze(tor.ziel);
      wkMeldung = wkKarte(tor.map).name;
      wkHinweis = 60;
      return true;
    }
    return false;
  }
  function wkZurueck() {
    if (!wkZ) return;
    if (wkZ.karte === 0) { ansichtStart(); return; }
    const tor = wkTore(wkZ.karte).find(t => t.map === 0);
    if (tor) {
      wkSetze(tor.ziel);
      wkMeldung = 'Marios Welt';
      wkHinweis = 60;
    }
  }
  function wkTick() {
    if (!wkZ) return;
    wkAnim++;
    let fertig = false;
    if (wkZ.uebergang) {
      /* gemessener Kartenwechsel: 40 px aus der Karte herauslaufen */
      wkZ.lauf++;
      const t = Math.min(1, wkZ.lauf / 40);
      wkZ.x = wkZ.vonX + (wkZ.nachX - wkZ.vonX) * t;
      wkZ.y = wkZ.vonY + (wkZ.nachY - wkZ.vonY) * t;
      if (t >= 1) {
        const ziel = wkZ.torNach;
        wkZ.torNach = null; wkZ.uebergang = false; wkZ.lauf = 0;
        wkSetze(ziel);
        wkMeldung = wkKarte(wkZ.karte).name;
        wkHinweis = 60;
        fertig = true;
      }
    } else if (wkZ.marsch) {
      /* ROM $4806: ein Kettenbyte je Abschnitt, 8 Bilder (Bit 4: 4),
         1 Pixel je Bild in die Richtungsmaske des Bytes. */
      const m = wkZ.marsch;
      const byte = m.k[m.i] || 0;
      const d = byte & 0x0F;
      wkBlick(d);
      if (d & 1) wkZ.x += 1;
      if (d & 2) wkZ.x -= 1;
      if (d & 4) wkZ.y -= 1;
      if (d & 8) wkZ.y += 1;
      m.f++;
      if (m.f >= ((byte & 0x10) ? 4 : 8)) {
        m.f = 0; m.i++;
        if (m.i >= m.k.length) {
          /* Kettenende: Zielknoten aus der Kette, dann Record laden */
          wkZ.marsch = null; wkZ.ziel = null;
          wkSetze(m.z);
          fertig = true;
        }
      }
      if (wkZ.marsch) { wkZ.ax = wkZ.ax0; wkZ.ay = wkZ.ay0; }
    }
    if (fertig) {
      if (wkHinweis > 0) wkHinweis--;
      return;
    }
    /* Kamera: harter Stand, Anker bleibt so lange es geht (Original: im Hub
       läuft die Kamera, in den 160x144-Zonen wandert der Anker). */
    wkKamSetze(wkZ.x - wkZ.ax, wkZ.y - wkZ.ay, wkMasse(wkKarteAktuell()));
    if (wkZ.marsch) { wkZ.ax = wkZ.x - wkCam.x; wkZ.ay = wkZ.y - wkCam.y; }
    if (wkHinweis > 0) wkHinweis--;
  }
  /* Die Karte ist ein Ausschnitt, kein Gesamtbild: der Hub besteht in der ROM
     aus vier Bildschirmen (tilemaps/overworld/overworld1x1|2x1|1x2|2x2), die
     hier zu tiles/karte/hub.png (512x512) zusammengesetzt sind. Gezeigt wird
     das Originalfenster 160x144, das Mario folgt - wie im Spiel. Die Zonen
     sind je 160x144 und werden ganz gezeigt. */
  const WK_B = 160, WK_H = 144;
  let wkCam = { x: 0, y: 0, zielX: 0, zielY: 0 };
  /* Figurentafel aus dem ROM-VRAM (Phase 27): 4 Spalten (rechts, links, oben,
     unten) x 3 Bilder (Stand + zwei Laufbilder), je 16x16. */
  let wkFigur = null;
  const WK_BLICK = { rechts: 0, links: 1, oben: 2, unten: 3 };
  let wkAnim = 0;
  function wkMasse(k) { return { w: k.w || 160, h: k.h || 144 }; }
  /* Kamera = Kartengrenzen beachten, sonst genau der Wert aus dem ROM */
  function wkKamSetze(x, y, masse) {
    wkCam.x = Math.max(0, Math.min(x, Math.max(0, masse.w - WK_B)));
    wkCam.y = Math.max(0, Math.min(y, Math.max(0, masse.h - WK_H)));
    wkCam.zielX = wkCam.x; wkCam.zielY = wkCam.y;
  }
  function wkZeichne() {
    if (!wkZ) return;
    const k = wkKarteAktuell();
    const masse = wkMasse(k);
    const img = wkBild[k.id];
    const pm = wkZ;
    const cx = Math.round(wkCam.x), cy = Math.round(wkCam.y);
    ctx.fillStyle = '#0d2a0d';
    ctx.fillRect(0, 0, 160, 144);
    if (img) {
      const w = Math.min(160, masse.w - cx), h = Math.min(144, masse.h - cy);
      if (w > 0 && h > 0) ctx.drawImage(img, cx, cy, w, h, 0, 0, w, h);
    }
    ctx.textBaseline = 'middle';
    const drin = (x, y) => x > -10 && x < 170 && y > -10 && y < 154;
    const marken = new Set();   // Knoten 5/26 teilen sich eine Stelle
    /* Knoten atmen leicht - die Karte soll sichtbar leben. */
    const puls = Math.sin(wkAnim / 12) > 0.55 ? 1 : 0;

    /* Knotenpunkte und Level - die Levelmarken pulsieren sichtbar. */
    for (const n of wkKnotenAuf(k.id)) {
      if (n.node === wkZ.node) continue;
      const np = wkKnotenPos(n);
      const sx = Math.round(np.x - cx), sy = Math.round(np.y - cy);
      if (!drin(sx, sy)) continue;
      if (n.level) {
        const marke = sx + ':' + sy;
        if (marken.has(marke)) continue;
        marken.add(marke);
        /* Levelmarke: kleiner Block mit pulsierendem Rand. Die Nummer selbst
           steht in der Kopfzeile, sobald Mario davor steht - bei 1:1 waere
           eine 6-px-Ziffer auf der Karte nicht lesbar. */
        const r = 3 + puls;
        if (puls) {
          ctx.fillStyle = '#ffe27a';
          ctx.fillRect(sx - r, sy - r, r * 2 + 1, r * 2 + 1);
        }
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(sx - 3, sy - 3, 7, 7);
        ctx.fillStyle = fortschritt[n.level] ? '#8bac0f' : '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 5, 5);
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
    }

    /* Übergänge in andere Zonen: farbige Tore ohne Beschriftung (die Namen
       überlappen sich sonst); der Name steht in der Fußzeile, sobald Mario
       darauf steht. */
    for (const t of wkTore(k.id)) {
      const sx = Math.round(t.x - cx), sy = Math.round(t.y - cy);
      if (!drin(sx, sy)) continue;
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(sx - 3, sy - 3, 7, 7);
      ctx.fillStyle = '#0d2a0d';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
    /* Mario: laeuft mit Beinwechsel und huepft leicht, solange er zwischen
       zwei Knoten unterwegs ist. */
    if (wkFigur || (tiles && tiles.mario)) {
      const laeuft = wkZ.ziel != null;
      const pose = laeuft ? 1 + (Math.floor(wkAnim / 8) % 2) : 0;
      /* Auch im Stand bewegt sich Mario leicht (Atmen), damit die Karte
         nicht wie ein Standbild wirkt. */
      const bob = laeuft
        ? Math.round(Math.abs(Math.sin(wkAnim / 5)) * 2)
        : (Math.floor(wkAnim / 18) % 2);
      /* ROM: OAM-Position ist der Anker, Sprite-Oberkante = Anker − (8|16) */
      /* ROM: Sprite-Oberkante = Anker - 8/-16, ohne Huepfen */
      const mx = Math.round(pm.x - cx) - 8, my = Math.round(pm.y - cy) - 16 - (wkFigur ? 0 : bob);
      /* Schatten und dunkler Umriss, damit Mario auf der gruenen Karte
         nicht untergeht (die Karte selbst ist gruen). */
      ctx.fillStyle = 'rgba(8,20,8,.45)';
      ctx.fillRect(mx + 2, my + (wkFigur ? 15 : 22), 12, 2);
      if (wkFigur) {
        /* Originalfigur: 16x16 an der OAM-Position (Anker - 8/-16).
           Phase 28 am ROM gemessen: die Laufbilder wechseln alle VIER Bilder,
           im Stand alle ACHT; im Stand zeigt das Original die Vorderseite,
           egal in welche Richtung zuletzt gelaufen wurde. Senkrecht laufen
           die Bilder hin und zurueck (oben 0-1-2-1, unten 0-1-0-2), waagerecht
           im Kreis 0-1-2. */
        const takt = Math.floor(wkAnim / 4);   /* Laufbildtakt (4 Bilder) */
        const ruh = Math.floor(wkAnim / 8);    /* Standtakt (8 Bilder) */
        let spalte, reihe;
        if (laeuft) {
          spalte = WK_BLICK[pm.blick] === undefined ? 3 : WK_BLICK[pm.blick];
          if (pm.blick === 'oben') reihe = [0, 1, 2, 1][takt % 4];
          else if (pm.blick === 'unten') reihe = [0, 1, 0, 2][takt % 4];
          else reihe = takt % 3;
        } else {
          spalte = 3;                      /* ROM: im Stand Vorderseite */
          reihe = [0, 1, 0, 2][ruh % 4];   /* ruhiges Atmen */
        }
        ctx.drawImage(wkFigur, spalte * 16, reihe * 16, 16, 16, mx, my, 16, 16);
      }
      const sil = wkFigur ? null : marioUmriss();
      const spiegel = pm.seite === -1;
      const mal = (bild, ox, oy) => {
        if (!spiegel) { ctx.drawImage(bild, pose * 16, 0, 16, 24, ox, oy, 16, 24); return; }
        ctx.save();
        ctx.translate(ox + 16, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(bild, pose * 16, 0, 16, 24, 0, 0, 16, 24);
        ctx.restore();
      };
      if (sil) {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          mal(sil, mx + (spiegel ? -dx : dx), my + dy);
        }
      }
      /* Posen zeigen nach rechts; nach links wird gespiegelt (ROM: OAM-X-Flip
         je Laufrichtung, Phase 25 gemessen). */
      if (!wkFigur && tiles && tiles.mario) mal(tiles.mario, mx, my);
    }
    /* Kopf- und Fußzeile */
    ctx.fillStyle = 'rgba(8,20,8,.9)';
    ctx.fillRect(0, 0, 160, 12);
    ctx.fillStyle = '#e8f5c8';
    ctx.font = '8px monospace';
    ctx.fillText(k.name, 3, 6);
    const hier = wkKnoten(wkZ.node);
    if (hier.level) {
      const txt = 'L' + String(hier.level).padStart(2, '0') + (fortschritt[hier.level] ? ' *' : '');
      ctx.fillText(txt, 132, 6);
    }
    ctx.fillStyle = 'rgba(8,20,8,.9)';
    ctx.fillRect(0, 132, 160, 12);
    ctx.fillStyle = '#e8f5c8';
    const tor = wkTorHier();
    let tipp;
    if (hier.level && wkZ.ziel == null) tipp = 'A/Leer: Level ' + hier.level + ' starten';
    else if (tor && wkZ.ziel == null) tipp = 'A/Leer: ' + wkKarte(tor.map).name;
    else tipp = 'Pfeile: gehen  ·  Esc: zurück';
    ctx.fillText(tipp.slice(0, 34), 3, 138);
    if (wkHinweis > 0 && wkMeldung) {
      ctx.fillStyle = 'rgba(8,20,8,.92)';
      ctx.fillRect(0, 58, 160, 18);
      ctx.fillStyle = '#ffe27a';
      ctx.font = '8px monospace';
      ctx.fillText(wkMeldung.slice(0, 30), 3, 67);
    }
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
      bild(d.tiles + '_o1.png'), bild('mario.png?v=' + VERSION),
      bild('tiles/mario_f1.png?v=' + VERSION), bild('tiles/mario_f2.png?v=' + VERSION),
      bild('tiles/mario_f3.png?v=' + VERSION),
    ]).then(([bg, o0, o1, mario, marioF1, marioF2, marioF3]) => {
      daten = d;
      physik = ML2Daten.physik;
      /* mapping ist base64 (512 Byte, 4 Kacheln je Block) */
      mappingBytes = b64(d.mapping);
      tiles = { bg, o0, o1, mario };
      formBilder = { 1: marioF1, 2: marioF2, 3: marioF3 };
      marioSchatten = null;
      zustand = TGKern.init(daten, physik, b64(daten.raster));
      letzteMuenzen = zustand.muenzen;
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
      markiereLevel();
      if (elLevel) elLevel.value = geheim ? nr + ':geheim' : String(nr);
      if (elStartLevel) elStartLevel.value = geheim ? nr + ':geheim' : String(nr);
      hud(zustand);
      zeichne(zustand);
      return zustand;
    });
  }

  function schritt() {
    if (!zustand) return null;
    landeBilder = Math.max(0, landeBilder - 1);
    const vorherBoden = zustand.boden;
    zustand = TGKern.schritt(tasten);
    if (zustand.muenzen > letzteMuenzen) { letzteMuenzen = zustand.muenzen; tonMuenze(); }
    else if (zustand.muenzen < letzteMuenzen) letzteMuenzen = zustand.muenzen;
    const meld = zustand.meldungen || [];
    if (meld.indexOf('panzer') >= 0) tonPanzer();
    if (meld.indexOf('feuer') >= 0) tonFeuer();
    if (meld.indexOf('gegner') >= 0) tonGegner();
    if (!vorherBoden && zustand.boden && zustand.tot === 0) landeBilder = 6;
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
      fortschritt[levelNr] = true;
      fortschrittSpeichern();
      baueLevelRaster();
      melden('ende', {
        grund: 'gewonnen', sieg: zustand.sieg, punkte: zustand.muenzen,
        level: levelNr, levelAnzahl: LEVEL_ANZAHL, tick: tick,
      });
      /* Zurück auf die Weltkarte; ein geheimer Ausgang verschiebt den Knoten
         (phase3/weltkarte.json: exitRelocations). Wer über den Trainer direkt
         gestartet hat, bekommt die Ergebniskarte. */
      const knoten = wkZ ? wkZ.node : -1;
      const ziel = geheim && WK ? WK.geheimZiel[knoten] : null;
      /* L29: der gemessene Abschluss laeuft Knoten 68 -> 69 -> 60, ohne den
         ueberlaufenden Status 41 ($A942) zu lesen. Der Nachbau setzt den
         Zielknoten direkt; die Kette selbst hat keinen eigenen Spielzustand. */
      const rueck = WK && WK.rueckkehr ? WK.rueckkehr[knoten] : null;
      if (ziel != null) wkSetze(ziel);
      else if (rueck != null) wkSetze(rueck);
      wkAktiv = wkHerkunft && !!WK;
      if (wkAktiv) {
        wkMeldung = geheim
          ? 'Geheimer Ausgang! Level ' + levelNr + ' geschafft'
          : 'Level ' + levelNr + ' geschafft – Ziel erreicht';
        wkHinweis = 120;
        zeigeBuehne();
        wkZeichne();
      } else {
        karteZeigen('gewonnen',
          geheim ? 'Geheimer Ausgang gefunden' : 'Ziel erreicht',
          'Level ' + levelNr + ' geschafft. Münzen: ' + zustand.muenzen + '.',
          'Nochmal', 'Startbildschirm');
      }
      return zustand;
    }
    return zustand;
  }

  function schleife(t) {
    raf = requestAnimationFrame(schleife);
    if (!letzteZeit) letzteZeit = t;
    acc += Math.min(120, t - letzteZeit);
    letzteZeit = t;
    const schrittMs = 1000 / 60;
    if (wkAktiv) {
      acc = 0;
      wkTick();
      wkZeichne();
      return;
    }
    if (laeuft && !pausiert) {
      while (acc >= schrittMs) {
        schritt();
        acc -= schrittMs;
        if (!laeuft || wkAktiv) break;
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
    /* Ein laufender Start wird verworfen; seine Antwort darf die Ansicht
       nicht mehr umschalten. */
    startZaehler++;
    startLaeuft = false;
    startKnoepfe(false);
    laeuft = false;
    pausiert = false;
    wkAktiv = false;
    padHochZeigen(false);
    karteSchliessen();
    elStart.hidden = false;
    elSpiel.hidden = true;
    document.body.classList.add('zeigt-start');
    document.body.classList.remove('zeigt-spiel');
    if (elStartInfo) elStartInfo.textContent = startInfoText();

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
  function zeigeBuehne() {
    elStart.hidden = true;
    elSpiel.hidden = false;
    document.body.classList.remove('zeigt-start');
    document.body.classList.add('zeigt-spiel');
    passeFeld();
    requestAnimationFrame(passeFeld);
    setTimeout(passeFeld, 80);
  }
  function ansichtSpiel() {
    wkAktiv = false;
    zeigeBuehne();
    zeichne(zustand);
    hud(zustand);
  }

  let startLaeuft = false;
  let startZaehler = 0;   // jede Startanfrage bekommt eine Nummer
  /* Waehrend des Ladens sind beide Startknoepfe gesperrt und sagen das auch -
     ein zweiter Klick darf nicht wie "nichts passiert" aussehen. */
  function startKnoepfe(sperren) {
    const a = $('start-level-knopf');
    if (a) {
      a.disabled = !!sperren;
      a.textContent = sperren ? 'LÄDT …' : 'LEVEL STARTEN';
    }
    const b = $('tr-start');
    if (b) b.disabled = !!sperren;
  }
  function starten(nr, geheim, vonKarte) {
    const n = (Number.isInteger(nr) && nr >= 1 && nr <= LEVEL_ANZAHL) ? nr : 1;
    if (startLaeuft) return Promise.resolve({ ok: false, fehler: 'start-laeuft', level: n });
    startLaeuft = true;
    const marke = ++startZaehler;
    startKnoepfe(true);
    wkAktiv = false;
    padHochZeigen(true);     // Phase 107: Hoch gehoert im Level dazu (Roehre)
    wkHerkunft = !!vonKarte;
    elHinweis.textContent = '';
    if (elStartInfo) elStartInfo.textContent = 'Level ' + String(n).padStart(2, '0') + ' wird geladen …';
    /* Ein Bild kann haengen bleiben; ohne Frist saehe das wie "nichts passiert"
       aus. Nach 8 s kommt eine Meldung statt eines stillen Wartens. */
    let frist = null;
    const geduld = new Promise((ok, fehler) => {
      frist = setTimeout(() => fehler(new Error('Zeitüberschreitung beim Laden')), 8000);
    });
    return Promise.race([levelLaden(n, geheim), geduld]).then(() => {
      clearTimeout(frist);
      if (marke !== startZaehler) return { ok: false, fehler: 'abgebrochen', level: n };
      startLaeuft = false;
      startKnoepfe(false);
      trainerWahl = null;
      ansichtSpiel();
      karteSchliessen();
      laeuft = true;
      pausiert = false;
      markiereLevel();
      /* Das Trainerblatt schwebt ueber dem Feld: beim Start einklappen, damit
         das Level sofort sichtbar ist. Es bleibt offen und aufklappbar. */
      const tr = $('trainer');
      if (tr && !tr.hidden) trainerMin(true);
      letzteZeit = 0;
      acc = 0;
      return { ok: true, gestartet: true, level: levelNr, levelAnzahl: LEVEL_ANZAHL };
    }).catch(err => {
      /* Kein stiller Fehlschlag: zurueck zur Auswahl, mit Meldung. */
      clearTimeout(frist);
      if (marke !== startZaehler) return { ok: false, fehler: 'abgebrochen', level: n };
      startLaeuft = false;
      startKnoepfe(false);
      laeuft = false;
      ansichtStart();
      console.error('Levelstart fehlgeschlagen:', err);
      if (elStartInfo) {
        const roh = err && err.message ? err.message : 'unbekannter Fehler';
        const gesperrt = /insecure|tainted|cross-origin|SecurityError/i.test(roh);
        elStartInfo.textContent = gesperrt
          ? 'Level ' + String(n).padStart(2, '0') + ' nicht gestartet: Der Browser sperrt den Zugriff auf lokale Dateien ('
            + roh + '). Lösung: im Ordner spiele einen lokalen Server starten – python -m http.server 8000 – '
            + 'und http://localhost:8000/mario-land-2/mario-land-2.html öffnen.'
          : 'Level ' + String(n).padStart(2, '0') + ' nicht gestartet: ' + roh;
      }
      return { ok: false, fehler: 'level-laden', level: n };
    });
  }

  /* ---------------- Eingabe ---------------- */
  const mapKey = {
    /* Phase 107: Hoch fehlte im Spiel - ohne diese Taste kam Mario nicht in
       die Roehre zurueck (Ausgang des Geheimraums prueft hKeysHeld Bit 6). */
    ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down',
    ArrowUp: 'up', KeyW: 'up',
    KeyA: 'left', KeyD: 'right', KeyS: 'down',
    Space: 'jump', KeyZ: 'jump', KeyX: 'run', ShiftLeft: 'run', ShiftRight: 'run',
  };
  function eingabeErlaubt(e) {
    const t = e.target;
    return !(t && (t.tagName === 'SELECT' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' ||
      t.tagName === 'BUTTON' || t.tagName === 'A' || t.isContentEditable));
  }
  const wkRichtungTaste = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  const wkAktionTaste = { Space: 1, KeyZ: 1, Enter: 1, KeyE: 1 };
  window.addEventListener('keydown', e => {
    if (wkAktiv) {
      if (wkAktionTaste[e.code]) { e.preventDefault(); wkBetreten(); return; }
      const dir = wkRichtungTaste[e.code];
      if (dir) { e.preventDefault(); wkRichtung(dir); return; }
      if (e.code === 'Escape') { e.preventDefault(); wkZurueck(); return; }
    }
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && laeuft) {
      e.preventDefault();
      if (pausiert) weiter(); else pausieren();
      return;
    }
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

  function padHochZeigen(an) {
    if (!elPadUp) return;
    elPadUp.hidden = !an;
    elPadUp.parentElement.classList.toggle('karte', !!an);
  }
  function padKnopf(el, taste) {
    const an = e => {
      e.preventDefault();
      if (wkAktiv) {
        /* Weltkarte: Richtungen und A direkt auswerten (dort gibt es keine
           tasten-Verarbeitung, nur wkRichtung/wkBetreten). */
        if (taste === 'jump') { wkBetreten(); return; }
        if (taste === 'left' || taste === 'right' || taste === 'up' || taste === 'down') {
          wkRichtung(taste); el.classList.add('an');
        }
        return;
      }
      tasten[taste] = true; el.classList.add('an');
    };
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
      karte: wkZ ? { aktiv: !!wkAktiv, node: wkZ.node, karte: wkZ.karte,
        level: wkKnoten(wkZ.node).level || null } : null,
      level: levelNr, levelAnzahl: LEVEL_ANZAHL, punkte: z.muenzen || 0,
      muenzen: z.muenzen || 0, leben: z.leben || 0, zeit: z.zeit || 0,
      x: z.x || 0, y: z.y || 0, richtung: { x: 0, y: 0 },
      extras: [], startbildschirm: !laeuft && !karteOffen,
      beendet: karteOffen && !laeuft, grund: endGrund,
      sieg: z.sieg || null, geheim: geheimStart,
      modus: z.modus || 0, frame: z.frame || 0,
      trainer: trainerStand(),
      stil: stilAktuell(),
    };
  }
  function pausieren() {
    if (!laeuft || pausiert) return fehler('spiel-laeuft-nicht');
    pausiert = true;
    karteZeigen('pause', 'Pause', 'Das Spiel steht. Weiter mit Enter, P oder dem Knopf.', 'Weiterspielen', 'Startbildschirm');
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
      if (Object.prototype.hasOwnProperty.call(d, 'alleLevel')) geaendert = trainerSetzen('level', d.alleLevel) || geaendert;
      if (Object.prototype.hasOwnProperty.call(d, 'unverwundbar')) geaendert = trainerSetzen('unverwundbar', d.unverwundbar) || geaendert;
      if (Object.prototype.hasOwnProperty.call(d, 'unendlichZeit')) geaendert = trainerSetzen('zeit', d.unendlichZeit) || geaendert;
      if (Object.prototype.hasOwnProperty.call(d, 'ausgaenge')) geaendert = trainerSetzen('ausgaenge', d.ausgaenge) || geaendert;
      if (!geaendert) return fehler('unbekannte-aktion');
      return { ok: true, trainer: trainerStand() };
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
    if (name === 'karteSpringe') {
      /* Nur für Prüfskripte: Knoten setzen, sonst nichts. */
      if (!wkAktiv || !wkZ) return fehler('karte-nicht-offen');
      const n = Number(d && d.node);
      if (!Number.isInteger(n) || !wkKnoten(n) || wkKnoten(n).node !== n) return fehler('knoten-unbekannt');
      wkSetze(n); wkZeichne();
      return { ok: true, karte: true, node: n };
    }
    if (name === 'karteStand') {
      /* Nur für Prüfskripte: Kartenzustand lesen, ohne etwas zu verändern. */
      if (!wkAktiv || !wkZ) return fehler('karte-nicht-offen');
      const k = wkKnoten(wkZ.node);
      return { ok: true, karte: true, node: k.node, map: k.map,
        x: Math.round(wkZ.x), y: Math.round(wkZ.y),
        ankerX: wkZ.ax, ankerY: wkZ.ay,
        camX: Math.round(wkCam.x), camY: Math.round(wkCam.y),
        laeuft: wkZ.ziel != null, dir: k.dir,
        level: k.level || null, fortschritt: !!fortschritt[k.level] };
    }
    if (name === 'tick') {
      /* Nur für Automaten und Prüfskripte: rechnet Bildern nach, ohne auf
         requestAnimationFrame zu warten (im Hintergrund-Tab pausiert der Browser). */
      if (wkAktiv) {
        const n = Math.max(1, Math.min(600, Number(d.bilder) || 1));
        for (let i = 0; i < n; i++) wkTick();
        wkZeichne();
        return { ok: true, karte: true, node: wkZ.node, level: wkKnoten(wkZ.node).level || null };
      }
      if (!laeuft || pausiert) return fehler('spiel-laeuft-nicht');
      const n = Math.max(1, Math.min(600, Number(d && d.bilder) || 1));
      for (let i = 0; i < n && laeuft; i++) schritt();
      if (zustand) { hud(zustand); zeichne(zustand); }
      return { ok: true, tick: tick, x: Math.round(zustand.x), y: Math.round(zustand.y), leben: zustand.leben };
    }
    return fehler('unbekannte-aktion');
  }

  /* ---------------- Start ---------------- */
  function trainerZeigen(an) {
    const p = $('trainer');
    if (!p) return false;
    p.hidden = !an;
    if (!an) p.classList.remove('min');
    const k = $('knopf-trainer');
    if (k) k.setAttribute('aria-expanded', String(!!an));
    if (an) {
      const m = $('tr-mini');
      if (m) {
        const min = p.classList.contains('min');
        m.textContent = min ? '+' : '\u2013';
        m.setAttribute('aria-label', min ? 'Trainer aufklappen' : 'Trainer minimieren');
        m.title = min ? 'Aufklappen' : 'Minimieren';
      }
    }
    return an;
  }
  function trainerMin(an) {
    const p = $('trainer');
    if (!p || p.hidden) return false;
    p.classList.toggle('min', !!an);
    const m = $('tr-mini');
    if (m) {
      m.textContent = an ? '+' : '\u2013';
      m.setAttribute('aria-label', an ? 'Trainer aufklappen' : 'Trainer minimieren');
      m.title = an ? 'Aufklappen' : 'Minimieren';
      m.setAttribute('aria-pressed', String(!!an));
    }
    return !!an;
  }
  function binden() {
    for (const b of document.querySelectorAll('[data-taste]')) padKnopf(b, b.dataset.taste);

    const startKnopf = $('start-knopf');
    if (startKnopf) startKnopf.addEventListener('click', () => { wkStart(); });
    /* Zweiter Startweg: das im Startbildschirm gewaehlte Level direkt laden. */
    const startLevelKnopf = $('start-level-knopf');
    if (startLevelKnopf) startLevelKnopf.addEventListener('click', () => {
      const { nr, geheim } = levelAusWert(elStartLevel.value);
      starten(nr, geheim);
    });
    const startKarte = $('start-karte');
    if (startKarte) startKarte.addEventListener('click', () => { wkStart(); });
    if (elStartLevel) elStartLevel.addEventListener('change', () => {
      /* Nur waehlen; gestartet wird mit "LEVEL STARTEN" oder der Weltkarte.
         Eine Auswahl, die sofort startet, sieht aus, als sei der Knopf kaputt. */
      const { nr, geheim } = levelAusWert(elStartLevel.value);
      gespeichertesLevel = nr;
      geheimStart = geheim;
      trainerWahl = null;
      baueSelect(elStartLevel, elStartLevel.value);
      try { localStorage.setItem(SP_LEVEL, String(nr)); } catch (e) { /* egal */ }
      markiereLevel();
      if (elStartInfo) elStartInfo.textContent = startInfoText();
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
      trainerZeigen($('trainer').hidden);
    });
    const trZu = $('tr-schliessen');
    if (trZu) trZu.addEventListener('click', () => {
      trainerZeigen(false);
      if (trainerKnopf && trainerKnopf.focus) trainerKnopf.focus();
    });
    const trMini = $('tr-mini');
    if (trMini) trMini.addEventListener('click', () => {
      trainerMin(!$('trainer').classList.contains('min'));
    });
    /* Weltkarte: Tippen oder Klicken ins Bild betritt den Knoten. Vorher
       brauchte die Karte Tastatur oder Steuerkreuz - am Handy ging nichts. */
    cvs.addEventListener('pointerdown', e => {
      if (!wkAktiv) return;
      e.preventDefault();
      wkBetreten();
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
    const frei = $('tr-alle'), u = $('tr-unverwundbar'), z = $('tr-zeit');
    if (a) a.addEventListener('change', () => trainerSetzen('aktiv', a.checked));
    if (frei) frei.addEventListener('change', () => trainerSetzen('level', frei.checked));
    if (l) l.addEventListener('change', () => trainerSetzen('leben', l.checked));
    if (u) u.addEventListener('change', () => trainerSetzen('unverwundbar', u.checked));
    if (z) z.addEventListener('change', () => trainerSetzen('zeit', z.checked));
    if (g) g.addEventListener('change', () => trainerSetzen('ausgaenge', g.checked));
    for (const feld of [$('tr-level'), $('tr-geheim')]) {
      if (!feld) continue;
      feld.addEventListener('click', e => {
        const b = e.target.closest ? e.target.closest('button[data-level]') : null;
        if (!b) return;
        /* Erst auswaehlen, dann mit dem Startknopf starten: der Klick allein
           zeigt sofort "gewählt: L07", damit niemand auf gut Glueck wartet. */
        trainerWahl = { nr: Number(b.dataset.level), geheim: !!b.dataset.geheim };
        /* Eine Wahl fuer alle Anzeigen: Startauswahl und Trainer zeigen
           danach dasselbe Level. */
        gespeichertesLevel = trainerWahl.nr;
        geheimStart = trainerWahl.geheim;
        baueSelect(elStartLevel, geheimStart ? trainerWahl.nr + ':geheim' : trainerWahl.nr);
        if (elStartInfo) elStartInfo.textContent = startInfoText();
        markiereLevel();
      });
    }
    const trStart = $('tr-start');
    if (trStart) trStart.addEventListener('click', () => {
      const wahl = trainerWahl || { nr: gespeichertesLevel, geheim: false };
      starten(wahl.nr, wahl.geheim);
    });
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
    fortschrittLaden();
    try { gespeichertesLevel = Number(localStorage.getItem(SP_LEVEL)) || 1; } catch (e) { gespeichertesLevel = 1; }
    if (gespeichertesLevel < 1 || gespeichertesLevel > LEVEL_ANZAHL) gespeichertesLevel = 1;
    binden();
    document.addEventListener('keydown', tonBereit, { once: true });
    document.addEventListener('pointerdown', tonBereit, { once: true });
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
