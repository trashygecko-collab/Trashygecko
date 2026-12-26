/*
 * GECKO WARS - DOM-Oberflaeche
 *
 * Diese Datei darf Spielzustand nur ueber oeffentliche Game-Methoden aendern.
 * Alle sichtbaren Werte werden aus dem Game gelesen; so bleibt die UI auch
 * fuer eine spaetere externe Steuerung austauschbar.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var UI = {};
  var els = {};
  var selectedStyle = 'normal';
  var configuredGrenadeFuse = 2.7;
  var currentGame = null;
  var lastConfig = null;
  var syncScheduled = false;
  var fighterSignature = '';
  var weaponSignature = '';
  var canvasToastTimer = null;
  var topToastTimer = null;
  var dragAim = null;
  var gameoverTimer = null;
  var helpPausedGame = false;
  var readyResolve = null;
  var ready = false;
  var resizeScheduled = false;

  /* Klänge über die gemeinsame Soundsteuerung (sound.js). Ohne TGSound,
     bei Stummschaltung oder vor der ersten Bedienung bleibt das Spiel still. */
  var Klang = (function () {
    var letzte = {};
    var geste = false;
    try {
      ["pointerdown", "keydown", "touchstart"].forEach(function (t) {
        window.addEventListener(t, function () { geste = true; }, { once: true, capture: true, passive: true });
      });
    } catch (e) {}
    function bereit() {
      try {
        return geste && typeof TGSound !== "undefined" && TGSound &&
          typeof TGSound.spielen === "function" &&
          (typeof TGSound.an !== "function" || TGSound.an());
      } catch (e) { return false; }
    }
    function spiele(name, abstand) {
      if (!bereit()) return false;
      var jetzt = performance.now(), m = abstand == null ? 55 : abstand;
      if (letzte[name] != null && jetzt - letzte[name] < m) return false;
      letzte[name] = jetzt;
      try { return TGSound.spielen("arcade-" + name) !== false; } catch (e) { return false; }
    }
    return { spiele: spiele };
  })();

  function spielKlang(type, data, game) {
    if (type === "fire" && data && data.weapon) {
      var art = data.weapon.kind === "placed" ? "bombe" : (data.weapon.kind === "airstrike" ? "wurf" : "schuss");
      Klang.spiele(art, 55);
    } else if (type === "hit") {
      Klang.spiele("treffer", 65);
    } else if (type === "explosion") {
      Klang.spiele("explosion", 70);
    } else if (type === "kill") {
      if (data && data.cause === "fall") Klang.spiele("tod", 120);
    } else if (type === "gameover") {
      var ws = game && game.winner && game.winner.players ? game.winner.players : [];
      var menschGewinnt = ws.some(function (p) { return p && !p.isBot; });
      Klang.spiele(menschGewinnt ? "sieg" : "niederlage", 150);
    }
  }

  function $(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function styleLabel() { return GW.STYLES[selectedStyle].label; }
  function ammoText(value) { return value === 999 ? '∞' : String(value); }

  UI.init = function () {
    if (UI.initialized) return;
    UI.initialized = true;
    [
      'startScreen', 'gameScreen', 'heroPreview', 'heroStyleLabel', 'heroModeLabel',
      'styleCards', 'playerCount', 'mode',
      'battle', 'fightersPerPlayer', 'difficulty', 'map', 'arsenal', 'setupHint',
      'startButton', 'quickHelpButton', 'menuButton', 'turnBanner', 'turnHint',
      'roundLabel', 'windLabel', 'styleBadge', 'pauseButton', 'helpButton',
      'activePlayerLabel', 'ammoSummary', 'canvasWrap', 'gameCanvas', 'canvasToast',
      'controlsToggle', 'controlPanel', 'botBadge', 'fighterCards', 'squadOwner', 'weaponList', 'ammoHint', 'weaponInfo', 'fuseRow',
      'angleRange', 'powerRange', 'angleValue', 'powerValue', 'fireButton', 'fireHint',
      'moveValue', 'moveLeftButton', 'moveRightButton', 'moveTrackFill', 'restartButton',
      'stopButton', 'toastRegion', 'modalLayer', 'helpModal', 'pauseModal', 'gameoverModal',
      'resumeButton', 'pauseRestartButton', 'pauseMenuButton', 'gameoverTitle',
      'gameoverText', 'gameoverStats', 'gameoverRestartButton', 'gameoverMenuButton',
      'gameoverEmblem'
    ].forEach(function (id) { els[id] = $(id); });

    // Der Stil kommt aus der gemeinsamen Homepage-Wahl (spiele/stil.js).
    // Nur fuer eine alte direkte Kopie ohne stil.js bleibt der bisherige
    // lokale Schluessel als Rueckfall erhalten.
    var saved = null;
    if (window.TGStil) {
      saved = window.TGStil.lokal({ klassisch: 'normal', maedchen: 'maedchen', buben: 'buben' });
    } else {
      try { saved = window.localStorage.getItem('gecko-wars-stil'); } catch (ignore) {}
    }
    if (saved && GW.STYLE_IDS.indexOf(saved) !== -1) selectedStyle = saved;

    if (window.TGStil) {
      window.TGStil.beiWechsel(function (siteStyle) {
        var mapped = siteStyle === 'klassisch' ? 'normal' : siteStyle;
        if (GW.STYLE_IDS.indexOf(mapped) === -1 || mapped === selectedStyle) return;
        applyStyle(mapped, { updateGame: !!currentGame, persist: false });
        showTopToast('Welt gewechselt: ' + styleLabel());
      });
    }

    bindStart();
    bindGameControls();
    bindCanvas();
    bindKeyboard();
    bindModals();
    bindResize();

    applyStyle(selectedStyle, { updateGame: false, persist: false });
    updateModeHelp();
    syncStartLabels();
    ready = true;
    if (readyResolve) readyResolve(GW.API || API);
  };

  UI.whenReady = function (callback) {
    if (!ready) {
      return new Promise(function (resolve) {
        readyResolve = resolve;
        if (ready) resolve(GW.API || API);
      }).then(function (api) {
        if (typeof callback === 'function') callback(api);
        return api;
      });
    }
    if (typeof callback === 'function') callback(GW.API || API);
    return Promise.resolve(GW.API || API);
  };

  // Wird von api.js gesetzt, bevor main.js startet.
  UI.setReadyResolver = function (resolver) { readyResolve = resolver; };

  function bindStart() {
    document.querySelectorAll('[data-style]').forEach(function (card) {
      card.addEventListener('click', function () {
        var style = card.getAttribute('data-style');
        applyStyle(style, { updateGame: true, persist: !window.TGStil });
        if (window.TGStil) {
          window.TGStil.setze(style === 'normal' ? 'klassisch' : style);
        }
        showTopToast('Welt gewechselt: ' + styleLabel());
      });
    });

    els.mode.addEventListener('change', updateModeHelp);
    els.playerCount.addEventListener('change', syncStartLabels);
    els.battle.addEventListener('change', syncStartLabels);
    els.map.addEventListener('change', syncStartLabels);
    els.arsenal.addEventListener('change', syncStartLabels);
    els.startButton.addEventListener('click', function () {
      try {
        UI.start(readConfig());
      } catch (error) {
        showTopToast('Start fehlgeschlagen: ' + (error && error.message ? error.message : 'unbekannter Fehler'));
      }
    });
    els.quickHelpButton.addEventListener('click', function () { openModal('helpModal'); });
  }

  function bindGameControls() {
    els.angleRange.addEventListener('input', function () {
      if (!currentGame) return;
      currentGame.setAim(Number(els.angleRange.value), Number(els.powerRange.value));
      els.angleValue.textContent = Math.round(Number(els.angleRange.value)) + '°';
    });
    els.powerRange.addEventListener('input', function () {
      if (!currentGame) return;
      currentGame.setAim(Number(els.angleRange.value), Number(els.powerRange.value));
      els.powerValue.textContent = Math.round(Number(els.powerRange.value)) + '%';
    });
    document.querySelectorAll('[data-adjust]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!currentGame || !currentGame.activeFighter) return;
        var kind = button.getAttribute('data-adjust');
        var delta = Number(button.getAttribute('data-delta')) || 0;
        var f = currentGame.activeFighter;
        if (kind === 'angle') currentGame.setAim(f.angle + delta, f.power);
        else currentGame.setAim(f.angle, f.power + delta);
      });
    });
    els.fireButton.addEventListener('click', function () {
      if (!currentGame) return;
      var result = currentGame.fire();
      if (!result.ok) showCanvasToast(result.reason || 'Schuss nicht möglich.');
    });
    bindMoveButton(els.moveLeftButton, -1);
    bindMoveButton(els.moveRightButton, 1);

    els.pauseButton.addEventListener('click', togglePause);
    els.helpButton.addEventListener('click', function () { openModal('helpModal'); });
    els.controlsToggle.addEventListener('click', function () {
      els.gameScreen.classList.toggle('controls-collapsed');
      updateControlsToggle();
      requestFit();
    });
    els.menuButton.addEventListener('click', function () { UI.stopToMenu(); });
    els.restartButton.addEventListener('click', UI.restart);
    els.stopButton.addEventListener('click', UI.stopToMenu);
    els.resumeButton.addEventListener('click', function () { closeModal(); currentGame && currentGame.resume(); });
    els.pauseRestartButton.addEventListener('click', function () { closeModal(); UI.restart(); });
    els.pauseMenuButton.addEventListener('click', function () { closeModal(); UI.stopToMenu(); });
    els.gameoverRestartButton.addEventListener('click', function () { closeModal(); UI.restart(); });
    els.gameoverMenuButton.addEventListener('click', function () { closeModal(); UI.stopToMenu(); });

    els.fighterCards.addEventListener('click', function (event) {
      var card = event.target.closest('[data-fighter-id]');
      if (!card || !currentGame || card.disabled) return;
      var result = currentGame.selectFighter(card.getAttribute('data-fighter-id'));
      if (result && result.ok === false) showCanvasToast(result.reason);
    });
    els.weaponList.addEventListener('click', function (event) {
      var card = event.target.closest('[data-weapon-id]');
      if (!card || !currentGame || card.disabled) return;
      if (!currentGame.selectWeapon(card.getAttribute('data-weapon-id'))) {
        showCanvasToast('Diese Waffe ist leer.');
      }
    });
    if (els.fuseRow) {
      els.fuseRow.addEventListener('click', function (event) {
        var option = event.target.closest('[data-fuse]');
        if (!option || !currentGame || option.disabled) return;
        currentGame.setGrenadeFuse(Number(option.getAttribute('data-fuse')));
        configuredGrenadeFuse = currentGame.grenadeFuse;
        if (lastConfig) lastConfig.grenadeFuse = currentGame.grenadeFuse;
        syncUI();
      });
    }
  }

  function bindMoveButton(button, direction) {
    var downAt = 0;
    button.addEventListener('pointerdown', function (event) {
      if (!currentGame || currentGame.paused || currentGame.gameOver || !currentGame.activePlayer || currentGame.activePlayer.isBot) return;
      if (currentGame.state !== 'aiming' || currentGame.turn.moveLeft <= 0) return;
      downAt = performance.now();
      currentGame.turn.moveTargetX = null;
      currentGame.inputMove = direction;
      if (button.setPointerCapture) {
        try { button.setPointerCapture(event.pointerId); } catch (ignore) {}
      }
      event.preventDefault();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
      button.addEventListener(name, function () {
        if (!currentGame) return;
        var held = performance.now() - downAt;
        currentGame.inputMove = 0;
        if (held < 230 && currentGame.state === 'aiming' && !currentGame.paused) {
          currentGame.moveActive(direction, 0.24);
        }
        downAt = 0;
      });
    });
  }

  function bindCanvas() {
    var canvas = els.gameCanvas;
    canvas.addEventListener('pointerdown', function (event) {
      if (!currentGame || currentGame.paused || currentGame.gameOver || !currentGame.activePlayer) return;
      if (currentGame.activePlayer.isBot) return;
      var p = currentGame.renderer.worldPoint(event);
      var active = currentGame.activeFighter;
      var own = currentGame.activePlayer.fighters.filter(function (f) { return f.alive; });
      var hitOwn = own.find(function (f) { return f.containsPoint(p.x, p.y, 17); });
      if (hitOwn) {
        if (hitOwn.id !== active.id) {
          var result = currentGame.selectFighter(hitOwn.id);
          if (result && result.ok === false) showCanvasToast(result.reason);
          return;
        }
        dragAim = { x: p.x, y: p.y };
        if (canvas.setPointerCapture) {
          try { canvas.setPointerCapture(event.pointerId); } catch (ignore) {}
        }
        event.preventDefault();
        return;
      }
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if (currentGame.setMoveTarget(p.x)) {
        showCanvasToast('Bewegungsziel gesetzt.');
      }
    });
    canvas.addEventListener('pointermove', function (event) {
      if (!dragAim || !currentGame || !currentGame.activeFighter) return;
      var p = currentGame.renderer.worldPoint(event);
      currentGame.aimFromPointer(p.x, p.y);
      event.preventDefault();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
      canvas.addEventListener(name, function () { dragAim = null; });
    });
  }

  function bindKeyboard() {
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (!els.modalLayer.hidden) {
          if (els.gameoverModal.hidden === false) {
            // Das Ergebnis bleibt stehen, bis der Spieler eine Aktion waehlt.
          } else if (els.pauseModal.hidden === false) {
            closeModal();
            if (currentGame && currentGame.paused) currentGame.resume();
          } else {
            closeModal();
          }
        } else if (currentGame && !currentGame.gameOver) {
          togglePause();
        }
        return;
      }
      if (!currentGame || currentGame.paused || currentGame.gameOver) return;
      if (!els.modalLayer.hidden) return;
      var target = event.target;
      var tag = target && target.tagName ? target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      var shift = event.shiftKey ? 5 : 1;
      var f = currentGame.activeFighter;
      if (!f || currentGame.activePlayer.isBot) return;
      if (event.key === 'ArrowLeft') {
        currentGame.setAim(f.angle - shift, f.power);
        event.preventDefault();
      } else if (event.key === 'ArrowRight') {
        currentGame.setAim(f.angle + shift, f.power);
        event.preventDefault();
      } else if (event.key === 'ArrowUp') {
        currentGame.setAim(f.angle, f.power + shift);
        event.preventDefault();
      } else if (event.key === 'ArrowDown') {
        currentGame.setAim(f.angle, f.power - shift);
        event.preventDefault();
      } else if (event.key === 'a' || event.key === 'A') {
        currentGame.inputMove = -1;
        event.preventDefault();
      } else if (event.key === 'd' || event.key === 'D') {
        currentGame.inputMove = 1;
        event.preventDefault();
      } else if (event.key === ' ' || event.key === 'Enter') {
        if (tag === 'button') return;
        currentGame.fire();
        event.preventDefault();
      } else if (/^[1-8]$/.test(event.key)) {
        var weapon = GW.WEAPONS[Number(event.key) - 1];
        if (weapon) currentGame.selectWeapon(weapon.id);
        event.preventDefault();
      }
    });
    document.addEventListener('keyup', function (event) {
      if (!currentGame) return;
      if (event.key === 'a' || event.key === 'A' || event.key === 'd' || event.key === 'D') {
        currentGame.inputMove = 0;
      }
    });
  }

  /* Ein Resize-Pfad fuer Fenster, Geraetedrehung, weiche Tastatur und den
     Behaelter. Alle Quellen werden auf einen Frame zusammengefasst; der
     Renderer ignoriert anschliessend unveraenderte Masse. */
  function requestFit() {
    if (resizeScheduled) return;
    resizeScheduled = true;
    window.requestAnimationFrame(function () {
      resizeScheduled = false;
      if (currentGame) currentGame.renderer.fit();
    });
  }

  function bindResize() {
    // Fenstergroesse und Geraetedrehung sind der zuverlaessige Pfad. Der
    // ResizeObserver kommt fuer Aenderungen nur am Behaelter dazu; beide
    // Quellen laufen in requestFit zusammen. Mehrfache Messungen sind
    // unschaedlich, weil fit() unveraenderte Masse nicht erneut setzt.
    window.addEventListener('resize', requestFit, { passive: true });
    window.addEventListener('orientationchange', requestFit, { passive: true });
    if (window.ResizeObserver && els.canvasWrap) {
      var observer = new ResizeObserver(requestFit);
      observer.observe(els.canvasWrap);
    }
  }

  function bindModals() {
    document.querySelectorAll('[data-close-modal]').forEach(function (button) {
      button.addEventListener('click', function () {
        var id = button.getAttribute('data-close-modal');
        closeModal(id);
      });
    });
    els.modalLayer.addEventListener('click', function (event) {
      if (event.target !== els.modalLayer || !els.gameoverModal.hidden) return;
      var wasPause = !els.pauseModal.hidden;
      closeModal();
      if (wasPause && currentGame && currentGame.paused) currentGame.resume();
    });
  }

  function readConfig() {
    return {
      playerCount: Number(els.playerCount.value),
      fightersPerPlayer: Number(els.fightersPerPlayer.value),
      mode: els.mode.value,
      battle: els.battle.value,
      difficulty: els.difficulty.value,
      map: els.map.value,
      arsenal: els.arsenal.value,
      stil: selectedStyle,
      grenadeFuse: configuredGrenadeFuse
    };
  }

  function applyConfigToControls(config) {
    if (!config) return;
    els.playerCount.value = String(config.playerCount);
    els.mode.value = config.mode;
    els.battle.value = config.battle;
    els.fightersPerPlayer.value = String(config.fightersPerPlayer);
    els.difficulty.value = config.difficulty;
    els.map.value = config.map;
    els.arsenal.value = config.arsenal;
    updateModeHelp();
  }

  function updateModeHelp() {
    var isLocal = els.mode.value === 'local';
    els.difficulty.disabled = isLocal;
    if (isLocal) {
      els.setupHint.textContent = 'Lokaler Mehrspieler: Alle Spieler teilen sich ein Gerät. Im Teamkampf wechseln sich die Allianzen ab.';
    } else {
      var diff = GW.DIFFICULTIES[els.difficulty.value] || GW.DIFFICULTIES.normal;
      els.setupHint.textContent = 'Einzelspieler: Du steuerst Spieler 1, alle anderen werden Bots. ' + diff.hint;
    }
    els.setupHint.textContent += ' Kämpfer pro Team: ' + els.fightersPerPlayer.value + '.';
  }

  function syncStartLabels() {
    els.heroStyleLabel.textContent = styleLabel();
    els.heroModeLabel.textContent = GW.STYLES[selectedStyle].title.toUpperCase();
    updateModeHelp();
  }

  UI.start = function (rawConfig) {
    var config = GW.Util.normalizeConfig(rawConfig);
    if (currentGame) currentGame.stop();
    currentGame = null;
    if (gameoverTimer) { clearTimeout(gameoverTimer); gameoverTimer = null; }
    helpPausedGame = false;
    lastConfig = Object.assign({}, config);
    applyConfigToControls(config);
    applyStyle(config.stil, { updateGame: false, persist: false });
    els.startScreen.hidden = true;
    els.gameScreen.hidden = false;
    els.gameScreen.classList.remove('controls-collapsed');
    updateControlsToggle();
    els.modalLayer.hidden = true;
    document.body.classList.remove('modal-open');
    document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; });
    window.scrollTo(0, 0);
    currentGame = new GW.Game(els.gameCanvas, config, {
      onSync: scheduleSync,
      onEvent: handleGameEvent
    });
    currentGame.start();
    syncUI();
    currentGame.renderer.fit();
    requestFit();
    return currentGame;
  };

  UI.restart = function () {
    if (!currentGame && !lastConfig) return;
    var config = Object.assign({}, lastConfig || readConfig(), { seed: null });
    closeModal();
    UI.start(config);
  };

  UI.stopToMenu = function () {
    if (gameoverTimer) { clearTimeout(gameoverTimer); gameoverTimer = null; }
    if (currentGame) {
      currentGame.stop();
      currentGame = null;
    }
    closeModal();
    els.gameScreen.hidden = true;
    els.startScreen.hidden = false;
    applyStyle(selectedStyle, { updateGame: false, persist: false });
    syncStartLabels();
    window.scrollTo(0, 0);
  };

  UI.applyStyle = function (style, options) {
    return applyStyle(style, options || {});
  };

  function applyStyle(style, options) {
    options = options || {};
    var next = GW.Util.normalizeStyle(style);
    selectedStyle = next;
    document.body.dataset.stil = next;
    // Die Homepage kennt den Stil unter "klassisch"; das Spiel intern unter
    // "normal". Die beiden Werte bleiben hier bewusst getrennt.
    document.documentElement.dataset.stil = next === 'normal' ? 'klassisch' : next;
    document.documentElement.style.colorScheme = next === 'buben' ? 'dark' : 'light';
    if (options.persist) {
      try { window.localStorage.setItem('gecko-wars-stil', next); } catch (ignore) {}
    }
    document.querySelectorAll('[data-style]').forEach(function (card) {
      var active = card.getAttribute('data-style') === next;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-checked', active ? 'true' : 'false');
    });
    els.heroStyleLabel.textContent = styleLabel();
    els.heroModeLabel.textContent = GW.STYLES[next].title.toUpperCase();
    if (els.styleBadge) els.styleBadge.textContent = styleLabel();
    GW.Styles.drawStyleCards(document);
    if (els.heroPreview) GW.Styles.drawPreview(els.heroPreview, next, true);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', next === 'maedchen' ? '#fff0f8' : (next === 'buben' ? '#0c090a' : '#17251f'));
    }
    if (options.updateGame && currentGame) {
      currentGame.setStyle(next);
      scheduleSync();
    }
    return next;
  }

  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    var run = function () {
      syncScheduled = false;
      syncUI();
    };
    if (document.hidden) setTimeout(run, 30);
    else requestAnimationFrame(run);
  }

  function updateControlsToggle() {
    if (!els.controlsToggle || !els.gameScreen) return;
    var collapsed = els.gameScreen.classList.contains('controls-collapsed');
    els.controlsToggle.textContent = collapsed ? 'STEUERUNG ▲' : 'STEUERUNG ▼';
    els.controlsToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function syncUI() {
    if (!currentGame) return;
    var game = currentGame;
    var player = game.activePlayer;
    var fighter = game.activeFighter;
    var over = game.gameOver;
    els.turnBanner.textContent = over
      ? 'GEFECHT BEENDET'
      : 'RUNDE ' + game.turn.round + ' · ' + (player ? player.name : '—');
    if (over) {
      els.turnHint.textContent = 'Das Schlachtfeld ist abgeschlossen.';
    } else if (game.paused) {
      els.turnHint.textContent = 'Pause. Die Geckos warten.';
    } else if (game.state === 'resolving') {
      els.turnHint.textContent = 'Geschoss unterwegs · Auswertung läuft …';
    } else if (player && player.isBot) {
      els.turnHint.textContent = 'Bot denkt nach · Winkel, Wind und Gelände werden geprüft.';
    } else if (game.turn.shotFired) {
      els.turnHint.textContent = 'Schuss abgegeben. Nächster Zug folgt.';
    } else {
      els.turnHint.textContent = 'Wähle eine Figur und stelle deinen Schuss ein.';
    }
    els.roundLabel.textContent = 'RUNDE ' + game.turn.round;
    els.styleBadge.textContent = styleLabel();
    var wind = game.wind;
    els.windLabel.textContent = 'WIND ' + Math.abs(wind / 10).toFixed(1) + ' ' + (wind > 0 ? '→' : (wind < 0 ? '←' : '·'));
    els.activePlayerLabel.textContent = player ? player.name : '—';
    // Online: „DU“ nur für den eigenen Platz, sonst „GEGNER“. Lokal (ohne
    // Marke) bleibt der aktive Spieler wie bisher „DU“.
    var lokal = typeof window.GeckoWarsLokal === 'number' ? window.GeckoWarsLokal : -1;
    var eigener = lokal < 0 || (player && currentGame && player === currentGame.players[lokal]);
    els.squadOwner.textContent = player
      ? player.name + (player.isBot ? ' · BOT' : (eigener ? ' · DU' : ' · GEGNER'))
      : '—';
    var weapon = GW.WEAPON_BY_ID[game.turn.weaponId] || GW.WEAPON_BY_ID.bazooka;
    els.ammoSummary.textContent = GW.Util.weaponName(weapon.id, selectedStyle) + ' ' + ammoText(player ? player.ammo[weapon.id] : 0);
    els.ammoHint.textContent = 'Aktuell: ' + GW.Util.weaponName(weapon.id, selectedStyle);
    els.botBadge.hidden = !(player && player.isBot && game.state === 'aiming' && !game.paused && !over);
    els.botBadge.innerHTML = '<span class="bot-spinner"></span> ' + (player ? esc(player.name).toUpperCase() : 'BOT') + ' RECHNET …';

    var fSig = game.players.map(function (p) {
      return p.id + ':' + p.fighters.map(function (f) { return (f.alive ? '1' : '0') + f.hp; }).join(',');
    }).join('|') + '#' + game.turn.serial + '#' + game.turn.activeId + '#' + selectedStyle +
      '#' + game.state + '#' + game.paused + '#' + game.turn.moved + '#' + (player && player.isBot ? 'bot' : 'human');
    if (fSig !== fighterSignature) {
      fighterSignature = fSig;
      renderFighters(game);
    }
    var wSig = selectedStyle + '#' + (player ? player.id : '') + '#' + game.turn.weaponId + '#' +
      (player ? Object.keys(player.ammo).map(function (k) { return k + '=' + player.ammo[k]; }).join(',') : '') +
      '#' + game.state + '#' + game.paused + '#' + game.turn.shotFired + '#' + (player && player.isBot ? 'bot' : 'human');
    if (wSig !== weaponSignature) {
      weaponSignature = wSig;
      renderWeapons(game);
    }

    if (fighter) {
      if (document.activeElement !== els.angleRange) els.angleRange.value = String(Math.round(fighter.angle));
      if (document.activeElement !== els.powerRange) els.powerRange.value = String(Math.round(fighter.power));
      els.angleValue.textContent = Math.round(fighter.angle) + '°';
      els.powerValue.textContent = Math.round(fighter.power) + '%';
      els.weaponInfo.textContent = weapon.description;
    }
    var canAct = !over && !game.paused && game.state === 'aiming' && player && !player.isBot && !game.turn.shotFired;
    var canMove = canAct && game.turn.moveLeft > 0;
    var currentAmmo = player ? player.ammo[weapon.id] : 0;
    els.fireButton.disabled = !canAct || (currentAmmo !== 999 && currentAmmo <= 0);
    els.angleRange.disabled = !canAct;
    els.powerRange.disabled = !canAct;
    document.querySelectorAll('[data-adjust]').forEach(function (b) { b.disabled = !canAct; });
    els.moveLeftButton.disabled = !canMove;
    els.moveRightButton.disabled = !canMove;
    els.moveValue.textContent = Math.round(game.turn.moveLeft) + ' px';
    els.moveTrackFill.style.width = (game.turn.moveLeft / 120 * 100) + '%';
    els.fuseRow.hidden = weapon.id !== 'grenade';
    if (weapon.id === 'grenade') {
      els.fuseRow.querySelectorAll('[data-fuse]').forEach(function (option) {
        var active = Math.abs(Number(option.getAttribute('data-fuse')) - game.grenadeFuse) < 0.01;
        option.classList.toggle('is-active', active);
        option.setAttribute('aria-pressed', active ? 'true' : 'false');
        option.disabled = !canAct;
      });
    }
    els.fireHint.textContent = over ? 'Das Gefecht ist vorbei.'
      : (game.paused ? 'Pause aktiv.'
        : (player && player.isBot ? 'Der Bot übernimmt. Du kannst zusehen.'
          : (weapon.kind === 'airstrike' ? 'Ziel: Winkel bestimmt die Richtung, Kraft die Entfernung.'
            : (weapon.kind === 'placed' ? 'Winkel zeigt die Richtung, Kraft die Wurfweite. Die Lunte läuft.'
              : (weapon.kind === 'mine' ? 'Mine wird geworfen und scharf, sobald sie landet.'
                : 'Die gepunktete Linie ist eine echte ballistische Vorschau.')))));
    els.pauseButton.textContent = game.paused ? 'WEITER' : 'PAUSE';
    els.pauseButton.disabled = over;
    els.restartButton.disabled = false;
    els.stopButton.disabled = false;
  }

  function renderFighters(game) {
    var html = '';
    game.players.forEach(function (player) {
      player.fighters.forEach(function (f) {
        var isMine = game.activePlayer && f.playerId === game.activePlayer.id;
        var active = game.turn.activeId === f.id;
        var selectable = isMine && f.alive && game.activePlayer && !game.activePlayer.isBot && !game.paused &&
          game.state === 'aiming' && game.turn.moved === 0 && !game.turn.locked && !game.turn.shotFired;
        var classes = 'fighter-card';
        if (active) classes += ' is-active';
        if (!f.alive) classes += ' is-dead';
        if (!isMine) classes += ' is-enemy';
        if (selectable) classes += ' is-selectable';
        var status = !f.alive ? 'AUS' : (active ? 'AKTIV' : (isMine ? 'BEREIT' : (player.isBot ? 'BOT' : 'GEGNER')));
        html += '<button type="button" class="' + classes + '" style="--fighter-color:' + esc(player.color.main) + '" ' +
          'data-fighter-id="' + esc(f.id) + '" ' + (selectable ? '' : 'disabled') + '>' +
          '<span class="fighter-avatar"><canvas class="fighter-portrait" width="84" height="84" data-portrait="' + esc(f.id) + '" aria-hidden="true"></canvas></span>' +
          '<span class="fighter-main"><span class="fighter-name">' + esc(f.name) + '</span>' +
          '<span class="fighter-role">' + esc(GW.Art.roleName(f)) + '</span>' +
          '<span class="fighter-hp"><span class="hp-track"><span class="hp-fill' + (f.hp <= 30 ? ' low' : '') + '" style="width:' + (f.hp / f.maxHp * 100) + '%"></span></span>' +
          '<span class="hp-value">' + f.hp + '</span></span></span>' +
          '<span class="fighter-status ' + (isMine ? '' : 'enemy-status') + '">' + status + '</span></button>';
      });
    });
    els.fighterCards.innerHTML = html;
    var fighters = game.fighters();
    els.fighterCards.querySelectorAll('canvas[data-portrait]').forEach(function (canvas) {
      var id = canvas.getAttribute('data-portrait');
      var f = fighters.find(function (item) { return item.id === id; });
      if (f) GW.Art.drawPortrait(canvas, selectedStyle, GW.Art.roleOf(f), f);
    });
  }

  function renderWeapons(game) {
    var player = game.activePlayer;
    var html = '';
    GW.WEAPONS.forEach(function (weapon, index) {
      var ammo = player ? player.ammo[weapon.id] : 0;
      var empty = ammo !== 999 && ammo <= 0;
      var active = game.turn.weaponId === weapon.id;
      var disabled = empty || !player || player.isBot || game.paused || game.gameOver || game.state !== 'aiming';
      html += '<button type="button" class="weapon-button' + (active ? ' is-active' : '') + (empty ? ' is-empty' : '') + '" ' +
        'data-weapon-id="' + weapon.id + '" ' + (disabled ? 'disabled' : '') + ' title="' + esc(weapon.description) + '">' +
        '<canvas class="weapon-icon" width="48" height="48" data-weapon-icon="' + esc(weapon.id) + '" aria-hidden="true"></canvas>' +
        '<span class="weapon-name">' + esc(GW.Util.weaponName(weapon.id, selectedStyle)) + '</span>' +
        '<span class="weapon-ammo">' + ammoText(ammo) + '</span>' +
        '</button>';
    });
    els.weaponList.innerHTML = html;
    els.weaponList.querySelectorAll('canvas[data-weapon-icon]').forEach(function (canvas) {
      GW.Art.drawWeaponIcon(canvas, selectedStyle, canvas.getAttribute('data-weapon-icon'));
    });
  }

  function dispatchGameEvent(name, detail) {
    if (typeof window.CustomEvent !== 'function') return;
    try {
      window.dispatchEvent(new CustomEvent('geckowars:' + name, { detail: detail }));
    } catch (ignore) {}
  }

  function handleGameEvent(type, data, game) {
    spielKlang(type, data, game);
    if (type === 'message' && data && data.text) {
      showCanvasToast(data.text);
    } else if (type === 'turn' && data) {
      if (!data.player.isBot) showCanvasToast('Runde ' + data.round + ' · ' + data.player.name + ' ist dran.');
    } else if (type === 'kill') {
      // Die Meldung wird bereits als message-Event geliefert.
    } else if (type === 'pause') {
      dispatchGameEvent('pausiert', { tick: game.revision });
    } else if (type === 'resume') {
      dispatchGameEvent('weiter', { tick: game.revision });
    } else if (type === 'gameover') {
      if (!game._endeGemeldet) {
        game._endeGemeldet = true;
        var winners = game.winner && game.winner.players ? game.winner.players : [];
        dispatchGameEvent('ende', {
          grund: winners.length ? 'gewonnen' : 'unentschieden',
          punkte: game.players.reduce(function (sum, player) { return sum + (player.damage || 0); }, 0),
          level: 1,
          levelAnzahl: 1,
          tick: game.revision
        });
      }
      if (gameoverTimer) clearTimeout(gameoverTimer);
      gameoverTimer = setTimeout(function () { showGameover(game); }, 750);
    }
    scheduleSync();
  }

  function showGameover(game) {
    if (!game || !game.gameOver) return;
    var winnerNames = game.winner && game.winner.players && game.winner.players.length
      ? game.winner.players.map(function (p) { return p.name; }).join(' + ')
      : 'Niemand';
    els.gameoverTitle.textContent = game.winner && game.winner.players.length
      ? winnerNames + (game.winner.players.length > 1 ? ' gewinnen!' : ' gewinnt!')
      : 'Unentschieden';
    els.gameoverText.textContent = game.winText || 'Das Schlachtfeld schweigt.';
    var shots = game.players.reduce(function (sum, p) { return sum + p.shots; }, 0);
    var damage = game.players.reduce(function (sum, p) { return sum + p.damage; }, 0);
    var kills = game.players.reduce(function (sum, p) { return sum + p.kills; }, 0);
    els.gameoverStats.innerHTML =
      '<span><b>' + game.turn.round + '</b>Runden</span>' +
      '<span><b>' + shots + '</b>Schüsse</span>' +
      '<span><b>' + damage + '</b>Schaden</span>' +
      '<span><b>' + kills + '</b>Abschüsse</span>';
    els.gameoverEmblem.textContent = selectedStyle === 'maedchen' ? '♥' : (selectedStyle === 'buben' ? '☠' : '✦');
    openModal('gameoverModal');
  }

  function togglePause() {
    if (!currentGame || currentGame.gameOver) return;
    if (currentGame.paused) {
      currentGame.resume();
      closeModal();
    } else {
      currentGame.pause();
      openModal('pauseModal');
    }
  }

  function openModal(id) {
    if (!els[id]) return;
    els.modalLayer.hidden = false;
    document.querySelectorAll('.modal').forEach(function (modal) { modal.hidden = true; });
    els[id].hidden = false;
    if (id === 'helpModal' && currentGame && !currentGame.paused && !currentGame.gameOver) {
      currentGame.pause();
      helpPausedGame = true;
    }
    document.body.classList.add('modal-open');
  }

  function closeModal(id) {
    if (id && els[id]) els[id].hidden = true;
    var anyOpen = Array.prototype.some.call(document.querySelectorAll('.modal'), function (m) { return !m.hidden; });
    if (!id || !anyOpen) {
      document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; });
      els.modalLayer.hidden = true;
      document.body.classList.remove('modal-open');
      if (helpPausedGame && currentGame && !currentGame.gameOver) {
        currentGame.resume();
      }
      helpPausedGame = false;
    }
  }

  function showCanvasToast(text) {
    if (!els.canvasToast) return;
    els.canvasToast.textContent = text;
    els.canvasToast.classList.add('is-visible');
    if (canvasToastTimer) clearTimeout(canvasToastTimer);
    canvasToastTimer = setTimeout(function () {
      els.canvasToast.classList.remove('is-visible');
    }, 3000);
  }

  function showTopToast(text) {
    if (!els.toastRegion) return;
    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = text;
    els.toastRegion.appendChild(toast);
    requestAnimationFrame(function () { toast.classList.add('is-visible'); });
    if (topToastTimer) clearTimeout(topToastTimer);
    topToastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
      setTimeout(function () { toast.remove(); }, 220);
    }, 2400);
  }

  // Oeffentliche API fuer api.js. Die UI bleibt die einzige Stelle, die die
  // Startfelder liest; die API kann trotzdem direkt starten.
  UI.getGame = function () { return currentGame; };
  UI.getStyle = function () { return selectedStyle; };
  UI.readConfig = readConfig;
  UI.showToast = showTopToast;
  UI.openModal = openModal;
  UI.closeModal = closeModal;
  UI.configure = function (config) {
    if (!UI.initialized) return false;
    var merged = Object.assign({}, readConfig(), config || {});
    var normalized = GW.Util.normalizeConfig(merged);
    if (config && config.grenadeFuse != null) configuredGrenadeFuse = normalized.grenadeFuse;
    applyConfigToControls(normalized);
    if (config && config.stil != null) {
      applyStyle(normalized.stil, { updateGame: false, persist: false });
    }
    syncStartLabels();
    return true;
  };

  GW.UI = UI;
})();
