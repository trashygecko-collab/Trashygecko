/*
 * GECKO WARS - oeffentliche Schnittstelle 2.0
 *
 * Eigenstaendig, ohne Connector, ohne Raum- oder Serverannahme. Die API ist
 * die einzige oeffentliche Steuerstelle und arbeitet ausschliesslich ueber
 * die vorhandenen UI- und Game-Methoden.
 *
 * Aktionen:
 *   waehlen   {fighterId}
 *   bewegen   {x}
 *   zielen    {angle,power}
 *   waffe     {weaponId}
 *   zuenden   {seconds} oder {fuse}
 *   feuer
 *   pause
 *   weiter
 *   stil      {stil} (auch waehrend einer Partie)
 *   neu
 *   stopp
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var VERSION = '2.0.0';
  var api = {};
  var readyResolve = null;
  var readyPromise = new Promise(function (resolve) { readyResolve = resolve; });
  var markedReady = false;
  var allowedStartFields = [
    'stil', 'playerCount', 'fightersPerPlayer', 'mode', 'battle',
    'difficulty', 'map', 'arsenal', 'grenadeFuse', 'seed', 'players'
  ];

  function ok(extra) {
    var result = { ok: true };
    if (extra) Object.keys(extra).forEach(function (key) { result[key] = extra[key]; });
    return result;
  }

  function fail(fehler, feld) {
    var result = { ok: false, fehler: fehler };
    if (feld) result.feld = feld;
    return result;
  }

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function isInteger(value) {
    return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
  }

  function game() {
    return GW.UI ? GW.UI.getGame() : null;
  }

  function ready() {
    return !!(GW.UI && GW.UI.initialized && markedReady);
  }

  function currentConfig() {
    return GW.UI ? GW.UI.readConfig() : {};
  }

  function siteStyle(style) {
    return style === 'normal' ? 'klassisch' : style;
  }

  function normalizeStyle(value) {
    if (typeof value !== 'string') return null;
    var key = value.toLowerCase();
    if (key === 'klassisch') key = 'normal';
    return GW.STYLE_IDS.indexOf(key) === -1 ? null : key;
  }

  function validateConfig(input, running) {
    if (input == null) input = {};
    if (!isObject(input)) return fail('konfiguration-muss-objekt-sein');

    var keys = Object.keys(input);
    for (var i = 0; i < keys.length; i++) {
      if (allowedStartFields.indexOf(keys[i]) === -1) {
        return fail('unbekanntes-feld', keys[i]);
      }
    }

    if (running && keys.some(function (key) { return key !== 'stil'; })) {
      return fail('spiel-laeuft');
    }

    if (Object.prototype.hasOwnProperty.call(input, 'stil')) {
      if (typeof input.stil !== 'string') return fail('stil-muss-text-sein', 'stil');
      if (!normalizeStyle(input.stil)) return fail('unbekannter-stil', 'stil');
    }

    if (Object.prototype.hasOwnProperty.call(input, 'playerCount') &&
        (!isInteger(input.playerCount) || input.playerCount < 2 || input.playerCount > 4)) {
      return fail('ungueltiger-wert', 'playerCount');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'fightersPerPlayer') &&
        (!isInteger(input.fightersPerPlayer) || input.fightersPerPlayer < 1 || input.fightersPerPlayer > 4)) {
      return fail('ungueltiger-wert', 'fightersPerPlayer');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'mode') &&
        (typeof input.mode !== 'string' || ['local', 'bots'].indexOf(input.mode) === -1)) {
      return fail('ungueltiger-wert', 'mode');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'battle') &&
        (typeof input.battle !== 'string' || ['ffa', 'team'].indexOf(input.battle) === -1)) {
      return fail('ungueltiger-wert', 'battle');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'difficulty') &&
        (typeof input.difficulty !== 'string' || GW.DIFFICULTY_IDS.indexOf(input.difficulty) === -1)) {
      return fail('ungueltiger-wert', 'difficulty');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'map') &&
        (typeof input.map !== 'string' || GW.MAP_IDS.indexOf(input.map) === -1)) {
      return fail('ungueltiger-wert', 'map');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'arsenal') &&
        (typeof input.arsenal !== 'string' || GW.ARSENAL_IDS.indexOf(input.arsenal) === -1)) {
      return fail('ungueltiger-wert', 'arsenal');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'grenadeFuse') &&
        (typeof input.grenadeFuse !== 'number' || !isFinite(input.grenadeFuse) ||
         input.grenadeFuse < 0.8 || input.grenadeFuse > 5)) {
      return fail('ungueltiger-wert', 'grenadeFuse');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'seed') &&
        input.seed !== null && !isInteger(input.seed)) {
      return fail('ungueltiger-wert', 'seed');
    }
    if (Object.prototype.hasOwnProperty.call(input, 'players')) {
      if (input.players !== null && !Array.isArray(input.players)) {
        return fail('ungueltiger-wert', 'players');
      }
      if (Array.isArray(input.players) &&
          input.players.some(function (player) { return !isObject(player); })) {
        return fail('ungueltiger-wert', 'players');
      }
    }
    return ok();
  }

  function startResult(g) {
    return ok({
      gestartet: true,
      stil: g.style,
      playerCount: g.config.playerCount,
      fightersPerPlayer: g.config.fightersPerPlayer,
      mode: g.config.mode,
      battle: g.config.battle,
      map: g.config.map,
      arsenal: g.config.arsenal,
      level: 1,
      levelAnzahl: 1
    });
  }

  function copyPlayers(g) {
    return g.players.map(function (player) {
      return {
        id: player.id,
        name: player.name,
        isBot: !!player.isBot,
        alliance: player.alliance,
        colorIndex: player.colorIndex,
        shots: player.shots,
        kills: player.kills,
        damage: player.damage,
        ammo: Object.assign({}, player.ammo),
        fighters: player.fighters.map(function (fighter) {
          return {
            id: fighter.id,
            name: fighter.name,
            x: fighter.x,
            y: fighter.y,
            hp: fighter.hp,
            maxHp: fighter.maxHp,
            alive: !!fighter.alive,
            angle: fighter.angle,
            power: fighter.power,
            weaponId: fighter.weaponId
          };
        })
      };
    });
  }

  function stateResult() {
    var g = game();
    if (!g) {
      return {
        laeuft: false,
        pausiert: false,
        tick: 0,
        richtung: { x: 0, y: 0 },
        level: 1,
        punkte: 0,
        extras: [],
        startbildschirm: true,
        phase: 'start',
        style: GW.UI ? GW.UI.getStyle() : 'normal'
      };
    }
    var extras = [];
    g.mines.forEach(function (mine) {
      if (mine.alive) extras.push({ x: mine.x, y: mine.y, type: 'mine' });
    });
    g.hazards.forEach(function (hazard) {
      if (hazard.alive) extras.push({ x: hazard.x, y: hazard.y, type: hazard.type || 'hazard' });
    });
    return {
      laeuft: !!g.running && !g.gameOver,
      pausiert: !!g.paused,
      tick: g.revision,
      richtung: { x: 0, y: 0 },
      level: 1,
      punkte: g.players.reduce(function (sum, player) { return sum + (player.damage || 0); }, 0),
      extras: extras,
      startbildschirm: false,
      phase: g.gameOver ? 'gameover' : g.state,
      style: g.style,
      round: g.turn.round,
      activePlayerId: g.activePlayer ? g.activePlayer.id : null,
      activeFighterId: g.activeFighter ? g.activeFighter.id : null,
      winkel: g.activeFighter ? g.activeFighter.angle : null,
      kraft: g.activeFighter ? g.activeFighter.power : null,
      spieler: copyPlayers(g)
    };
  }

  function pauseGame() {
    var g = game();
    if (!g) return fail('spiel-laeuft-nicht');
    if (g.gameOver) return fail('aktion-nicht-erlaubt');
    if (!g.pause()) return fail('aktion-nicht-erlaubt');
    return ok({ pausiert: true });
  }

  function resumeGame() {
    var g = game();
    if (!g) return fail('spiel-laeuft-nicht');
    if (g.gameOver) return fail('aktion-nicht-erlaubt');
    if (!g.resume()) return fail('aktion-nicht-erlaubt');
    return ok({ pausiert: false });
  }

  api.version = VERSION;
  api.name = 'GeckoWars';
  api.bereit = false;
  api.whenReady = function () {
    return readyPromise.then(function () { return { ok: true, version: VERSION }; });
  };

  api.start = function (input) {
    if (!ready()) return fail('spiel-nicht-bereit');
    var g = game();
    var running = !!(g && g.running && !g.gameOver);
    var config = input == null ? {} : input;
    var check = validateConfig(config, running);
    if (!check.ok) return check;
    var keys = Object.keys(config);
    var styleOnly = !!g && keys.length === 1 && keys[0] === 'stil';
    if (!g && keys.length === 1 && keys[0] === 'stil') {
      var style = normalizeStyle(config.stil);
      GW.UI.applyStyle(style, { updateGame: false, persist: false });
      return ok({ gestartet: false, stil: style });
    }
    if (styleOnly) {
      var runningStyle = normalizeStyle(config.stil);
      GW.UI.applyStyle(runningStyle, { updateGame: true, persist: false });
      return ok({ gestartet: false, stil: runningStyle });
    }
    var merged = Object.assign({}, currentConfig(), config);
    if (config.stil != null) merged.stil = normalizeStyle(config.stil);
    var started = GW.UI.start(merged);
    if (!started) return fail('start-fehlgeschlagen');
    return startResult(started);
  };

  api.einstellungen = function () {
    if (!ready()) return fail('spiel-nicht-bereit');
    var config = currentConfig();
    return {
      ok: true,
      styles: GW.STYLE_IDS.slice(),
      style: GW.UI.getStyle(),
      playerCount: { min: 2, max: 4, value: config.playerCount },
      fightersPerPlayer: { min: 1, max: 4, value: config.fightersPerPlayer },
      modes: ['local', 'bots'],
      battles: ['ffa', 'team'],
      difficulties: GW.DIFFICULTY_IDS.slice(),
      maps: GW.MAP_IDS.slice(),
      arsenals: GW.ARSENAL_IDS.slice(),
      grenadeFuse: { min: 0.8, max: 5, value: config.grenadeFuse },
      level: 1,
      levelAnzahl: 1
    };
  };

  api.zustand = function () {
    return stateResult();
  };

  api.pause = pauseGame;
  api.resume = resumeGame;

  api.stop = function () {
    if (game() && GW.UI) GW.UI.stopToMenu();
    return ok();
  };
  api.startbildschirm = function () {
    return api.stop();
  };

  api.aktion = function (name, daten) {
    if (!ready()) return fail('spiel-nicht-bereit');
    var actionNames = [
      'waehlen', 'bewegen', 'zielen', 'waffe', 'zuenden', 'feuer',
      'pause', 'weiter', 'stil', 'neu', 'stopp'
    ];
    if (typeof name !== 'string' || actionNames.indexOf(name) === -1) {
      return fail('unbekannte-aktion');
    }
    var g = game();
    if (!g) return fail('spiel-laeuft-nicht');
    if (daten == null) daten = {};
    if (!isObject(daten)) return fail('daten-muessen-objekt-sein');

    var result;
    try {
      switch (name) {
        case 'waehlen':
          if (typeof daten.fighterId !== 'string') return fail('ungueltiger-wert', 'fighterId');
          result = g.selectFighter(daten.fighterId);
          break;
        case 'bewegen':
          if (typeof daten.x !== 'number' || !isFinite(daten.x)) return fail('ungueltiger-wert', 'x');
          result = { ok: g.setMoveTarget(daten.x) };
          break;
        case 'zielen':
          if (typeof daten.angle !== 'number' || !isFinite(daten.angle) ||
              typeof daten.power !== 'number' || !isFinite(daten.power)) {
            return fail('ungueltiger-wert', 'angle/power');
          }
          result = { ok: g.setAim(daten.angle, daten.power) };
          break;
        case 'waffe':
          if (typeof daten.weaponId !== 'string') return fail('ungueltiger-wert', 'weaponId');
          result = { ok: g.selectWeapon(daten.weaponId) };
          break;
        case 'zuenden':
          var seconds = daten.seconds != null ? daten.seconds : daten.fuse;
          if (typeof seconds !== 'number' || !isFinite(seconds)) return fail('ungueltiger-wert', 'seconds');
          result = { ok: g.setGrenadeFuse(seconds) };
          break;
        case 'feuer':
          result = g.fire();
          break;
        case 'pause':
          return pauseGame();
        case 'weiter':
          return resumeGame();
        case 'stil':
          var style = normalizeStyle(daten.stil || daten.style);
          if (!style) return fail('unbekannter-stil', 'stil');
          GW.UI.applyStyle(style, { updateGame: true, persist: false });
          result = { ok: true };
          break;
        case 'neu':
          GW.UI.restart();
          return ok({ aktion: name });
        case 'stopp':
          GW.UI.stopToMenu();
          return ok({ aktion: name });
        default:
          return fail('unbekannte-aktion');
      }
    } catch (error) {
      return fail('aktion-nicht-erlaubt');
    }

    if (!result || result.ok === false) {
      return fail('aktion-nicht-erlaubt');
    }
    var next = game();
    return ok({
      aktion: name,
      tick: next ? next.revision : null,
      phase: next ? (next.gameOver ? 'gameover' : next.state) : null
    });
  };

  api._markReady = function () {
    if (markedReady) return;
    markedReady = true;
    api.bereit = true;
    GW.bereit = true;
    if (readyResolve) readyResolve({ ok: true, version: VERSION });
    try {
      window.dispatchEvent(new CustomEvent('geckowars:bereit', { detail: { version: VERSION } }));
    } catch (ignore) {}
    try { Object.freeze(api); } catch (ignore) {}
    try { Object.freeze(GW); } catch (ignore) {}
  };

  // Ein oeffentlicher Namensraum: window.GeckoWars. Kein zweiter Alias.
  GW.API = api;
  GW.version = VERSION;
  GW.name = 'GeckoWars';
  GW.bereit = false;
  GW.whenReady = api.whenReady;
  GW.start = api.start;
  GW.einstellungen = api.einstellungen;
  GW.zustand = api.zustand;
  GW.aktion = api.aktion;
  GW.pause = api.pause;
  GW.resume = api.resume;
  GW.stop = api.stop;
  GW.startbildschirm = api.startbildschirm;
})();
