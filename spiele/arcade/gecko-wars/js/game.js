/*
 * GECKO WARS - Spiellogik
 *
 * Diese Datei ist die einzige Stelle, die den Spielzustand veraendert. Sie
 * kennt weder DOM noch Connector. UI und API rufen ausschliesslich Methoden
 * dieses Objekts auf; spaetere Online-Synchronisation kann denselben Zustand
 * uebertragen und dieselben Aktionen abspielen.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var W = GW.WORLD.width;
  var H = GW.WORLD.height;
  var MOVE_RANGE = 120;
  var FIXED_DT = 1 / 60;

  function Game(canvas, config, hooks) {
    this.canvas = canvas;
    this.hooks = hooks || {};
    this.config = GW.Util.normalizeConfig(config);
    this.seed = this.config.seed == null
      ? (Math.floor(Math.random() * 0xFFFFFFFE) + 1)
      : (this.config.seed >>> 0);
    this.config.seed = this.seed;
    this.rng = GW.Util.makeRng(this.seed);
    this.style = this.config.stil;
    this.grenadeFuse = this.config.grenadeFuse;
    this.terrain = new GW.Terrain(this.config.map, this.seed, this.style);
    this.players = [];
    this.projectiles = [];
    this.mines = [];
    this.hazards = [];
    this.particles = [];
    this.explosions = [];
    this.turn = {
      index: 0,
      previousIndex: null,
      round: 1,
      serial: 0,
      activeId: null,
      moveLeft: MOVE_RANGE,
      moved: 0,
      locked: false,
      shotFired: false,
      moveTargetX: null,
      weaponId: 'bazooka',
      botState: null,
      botTimer: 0,
      botPlan: null
    };
    this.state = 'aiming';
    this.paused = false;
    this.gameOver = false;
    this.winner = null;
    this.winText = '';
    this.wind = 0;
    this.craters = [];
    this.revision = 0;
    this.time = 0;
    this.running = false;
    this.lastTime = 0;
    this._raf = null;
    this.inputMove = 0;
    this.activePlayer = null;
    this.activeFighter = null;
    this.renderer = new GW.Renderer(canvas, this);
    this.createPlayers();
    this.beginTurn(0, true);
    this.loop = this.loop.bind(this);
  }

  Game.prototype.createPlayers = function () {
    var config = this.config;
    var defs = config.players || GW.Util.createDefaultPlayers(config);
    var count = config.playerCount;
    var fightersPer = config.fightersPerPlayer;
    var margin = 76;
    var usable = W - margin * 2;

    defs = defs.slice(0, count);
    while (defs.length < count) {
      defs.push({
        id: 'player-' + (defs.length + 1),
        name: 'Spieler ' + (defs.length + 1),
        isBot: config.mode === 'bots' && defs.length > 0,
        colorIndex: defs.length
      });
    }

    for (var i = 0; i < count; i++) {
      var def = defs[i] || {};
      var color = GW.PLAYER_COLORS[(Number(def.colorIndex) || i) % GW.PLAYER_COLORS.length];
      var player = {
        id: def.id || ('player-' + (i + 1)),
        name: def.name || ('Spieler ' + (i + 1)),
        isBot: !!def.isBot,
        colorIndex: Number(def.colorIndex) || i,
        color: color,
        alliance: config.battle === 'team' ? (i % 2) : i,
        ammo: GW.Util.createAmmo(config.arsenal),
        fighters: [],
        shots: 0,
        kills: 0,
        damage: 0,
        lastWeapon: 'bazooka'
      };
      var center = margin + usable * (i + 0.5) / count;
      for (var j = 0; j < fightersPer; j++) {
        var x = center + (j - (fightersPer - 1) / 2) * 62;
        x = GW.Util.clamp(x, 28, W - 28);
        var surface = this.findSpawnSurface(x);
        var fighter = new GW.Entities.Fighter({
          id: player.id + ':f' + (j + 1),
          playerId: player.id,
          playerIndex: i,
          name: player.name + ' ' + (j + 1),
          color: color.main,
          colorLight: color.light,
          colorDark: color.dark,
          x: x,
          y: surface,
          angle: 45,
          power: 62
        });
        fighter.spawnX = x;
        fighter.spawnY = surface;
        player.fighters.push(fighter);
      }
      this.players.push(player);
    }
  };

  Game.prototype.findSpawnSurface = function (x) {
    var candidates = [x, x + 18, x - 18, x + 34, x - 34, x + 52, x - 52];
    for (var i = 0; i < candidates.length; i++) {
      var cx = GW.Util.clamp(candidates[i], 24, W - 24);
      var y = this.terrain.surfaceY(cx);
      if (y > 80 && y < H - 8) return y;
    }
    return H - 10;
  };

  Game.prototype.start = function () {
    if (this.running) return this;
    this.running = true;
    this.lastTime = 0;
    this._raf = requestAnimationFrame(this.loop);
    this.emitSync();
    return this;
  };

  Game.prototype.loop = function (now) {
    if (!this.running) return;
    var dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : FIXED_DT;
    this.lastTime = now;
    if (!this.paused && !this.gameOver) this.update(dt);
    this.renderer.render(now);
    this._raf = requestAnimationFrame(this.loop);
  };

  Game.prototype.stop = function () {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    this.inputMove = 0;
    return this;
  };

  Game.prototype.pause = function () {
    if (!this.running || this.gameOver) return false;
    if (this.paused) return true;
    this.paused = true;
    this.inputMove = 0;
    this.emitSync();
    this.emitEvent('pause', { tick: this.revision });
    return true;
  };

  Game.prototype.resume = function () {
    if (!this.running || this.gameOver) return false;
    if (!this.paused) return true;
    this.paused = false;
    this.lastTime = 0;
    this.emitSync();
    this.emitEvent('resume', { tick: this.revision });
    return true;
  };

  Game.prototype.setStyle = function (styleId) {
    var next = GW.Util.normalizeStyle(styleId);
    this.style = next;
    this.config.stil = next;
    this.terrain.setStyle(next);
    this.revision++;
    this.emitSync();
    return next;
  };

  Game.prototype.playersAlive = function () {
    return this.players.filter(function (p) {
      return p.fighters.some(function (f) { return f.alive; });
    });
  };

  Game.prototype.fighters = function () {
    var all = [];
    this.players.forEach(function (p) {
      p.fighters.forEach(function (f) { all.push(f); });
    });
    return all;
  };

  Game.prototype.playerOf = function (playerId) {
    return this.players.find(function (p) { return p.id === playerId; }) || null;
  };

  Game.prototype.fighterOf = function (fighterId) {
    return this.fighters().find(function (f) { return f.id === fighterId; }) || null;
  };

  Game.prototype.isEnemy = function (player, other) {
    if (!player || !other || player.id === other.id) return false;
    if (this.config.battle === 'ffa') return true;
    return player.alliance !== other.alliance;
  };

  Game.prototype.isEnemyFighter = function (a, b) {
    return this.isEnemy(this.playerOf(a.playerId), this.playerOf(b.playerId));
  };

  Game.prototype.weaponFor = function (fighter) {
    return GW.WEAPON_BY_ID[fighter.weaponId] || GW.WEAPON_BY_ID.bazooka;
  };

  Game.prototype.availableWeapons = function (player) {
    return GW.WEAPONS.filter(function (weapon) {
      return player.ammo[weapon.id] === 999 || player.ammo[weapon.id] > 0;
    }).map(function (weapon) { return weapon.id; });
  };

  Game.prototype.rollWind = function () {
    var raw = this.rng() * 2 - 1;
    if (Math.abs(raw) < 0.055) return 0;
    return Math.round(raw * 90);
  };

  Game.prototype.beginTurn = function (index, initial) {
    if (this.gameOver) return;
    var previous = this.turn.index;
    var guard = 0;
    while (guard++ < this.players.length + 1) {
      if (index < 0 || index >= this.players.length) index = 0;
      var candidate = this.players[index];
      if (candidate && candidate.fighters.some(function (f) { return f.alive; })) {
        break;
      }
      index = (index + 1) % this.players.length;
    }
    var player = this.players[index];
    if (!player || !player.fighters.some(function (f) { return f.alive; })) {
      this.checkVictory();
      return;
    }
    if (initial) {
      this.turn.round = 1;
    } else if (index <= previous) {
      this.turn.round++;
    }
    this.turn.previousIndex = index;
    this.turn.index = index;
    this.turn.serial++;
    this.turn.activeId = null;
    this.turn.moveLeft = MOVE_RANGE;
    this.turn.moved = 0;
    this.turn.locked = false;
    this.turn.shotFired = false;
    this.turn.moveTargetX = null;
    this.turn.botState = null;
    this.turn.botTimer = 0;
    this.turn.botPlan = null;
    this.activePlayer = player;
    this.activeFighter = player.fighters.find(function (f) { return f.alive; });
    if (!this.activeFighter) return this.beginTurn((index + 1) % this.players.length, initial);
    this.turn.activeId = this.activeFighter.id;
    var preferred = player.lastWeapon;
    if (!preferred || (player.ammo[preferred] !== 999 && player.ammo[preferred] <= 0)) {
      preferred = 'bazooka';
    }
    this.turn.weaponId = preferred;
    this.activeFighter.weaponId = preferred;
    var weapon = this.weaponFor(this.activeFighter);
    this.activeFighter.angle = weapon.defaultAngle;
    this.activeFighter.power = weapon.defaultPower;
    this.activeFighter.turnMoved = 0;
    this.wind = this.rollWind();
    this.state = 'aiming';
    this.paused = false;
    if (player.isBot) {
      this.turn.botState = 'waiting';
      this.turn.botTimer = 0.72 + this.rng() * 0.28;
    }
    this.revision++;
    this.emitSync();
    this.emitEvent('turn', {
      player: player,
      fighter: this.activeFighter,
      round: this.turn.round
    });
    if (!player.isBot && !initial) {
      this.emitEvent('message', {
        text: player.name + ' ist am Zug. Waehle eine Figur und ziele mit Bedacht.'
      });
    }
  };

  Game.prototype.nextAlivePlayerIndex = function (from) {
    for (var step = 1; step <= this.players.length; step++) {
      var idx = (from + step) % this.players.length;
      var p = this.players[idx];
      if (p && p.fighters.some(function (f) { return f.alive; })) return idx;
    }
    return null;
  };

  Game.prototype.nextTurnIndex = function (from) {
    if (this.config.battle !== 'team') return this.nextAlivePlayerIndex(from);
    var current = this.players[from];
    if (!current) return this.nextAlivePlayerIndex(from);
    for (var step = 1; step <= this.players.length; step++) {
      var idx = (from + step) % this.players.length;
      var candidate = this.players[idx];
      if (!candidate || candidate.alliance === current.alliance) continue;
      if (candidate.fighters.some(function (f) { return f.alive; })) return idx;
    }
    return this.nextAlivePlayerIndex(from);
  };

  Game.prototype.selectFighter = function (fighterId) {
    if (this.paused || this.gameOver || this.state !== 'aiming' || !this.activePlayer || this.activePlayer.isBot) {
      return { ok: false, reason: 'Nicht in der Auswahlphase.' };
    }
    if (this.turn.moved > 0 || this.turn.locked) {
      return { ok: false, reason: 'Die Figur ist bereits bewegt.' };
    }
    var fighter = this.activePlayer.fighters.find(function (f) {
      return f.id === fighterId && f.alive;
    });
    if (!fighter) return { ok: false, reason: 'Figur gehoert nicht zum aktiven Spieler.' };
    this.activeFighter = fighter;
    this.turn.activeId = fighter.id;
    fighter.weaponId = this.turn.weaponId;
    var weapon = this.weaponFor(fighter);
    fighter.angle = weapon.defaultAngle;
    fighter.power = weapon.defaultPower;
    this.revision++;
    this.emitSync();
    return { ok: true };
  };

  Game.prototype.setMoveTarget = function (worldX) {
    if (this.paused || this.gameOver || this.state !== 'aiming' || !this.activeFighter || !this.activePlayer || this.activePlayer.isBot) {
      return false;
    }
    var target = GW.Util.clamp(worldX, this.activeFighter.x - this.turn.moveLeft, this.activeFighter.x + this.turn.moveLeft);
    target = GW.Util.clamp(target, 22, W - 22);
    if (this.terrain.surfaceY(target) >= H - 4) return false;
    this.turn.moveTargetX = target;
    this.inputMove = target > this.activeFighter.x ? 1 : (target < this.activeFighter.x ? -1 : 0);
    return true;
  };

  Game.prototype.moveActive = function (direction, dt) {
    if (this.paused || this.gameOver || this.state !== 'aiming' || !this.activeFighter || this.turn.moveLeft <= 0) return 0;
    if (direction !== -1 && direction !== 1) direction = 0;
    if (!direction) return 0;
    var step = Math.min(this.turn.moveLeft, 86 * dt);
    if (this.turn.moveTargetX != null) {
      var distance = this.turn.moveTargetX - this.activeFighter.x;
      if (Math.abs(distance) < 1) {
        this.turn.moveTargetX = null;
        this.inputMove = 0;
        return 0;
      }
      step = Math.min(step, Math.abs(distance));
      direction = distance > 0 ? 1 : -1;
    }
    var moved = this.activeFighter.move(direction * step, this.terrain);
    if (moved <= 0) {
      this.turn.moveTargetX = null;
      this.inputMove = 0;
      return 0;
    }
    this.turn.moveLeft = Math.max(0, this.turn.moveLeft - moved);
    this.turn.moved += moved;
    this.turn.locked = true;
    this.activeFighter.turnMoved = this.turn.moved;
    if (this.turn.moveLeft <= 0) {
      this.turn.moveTargetX = null;
      this.inputMove = 0;
    }
    this.revision++;
    this.emitSync();
    return moved;
  };

  Game.prototype.setGrenadeFuse = function (seconds) {
    var value = Number(seconds);
    if (!isFinite(value)) return false;
    this.grenadeFuse = GW.Util.clamp(value, 0.8, 5);
    this.config.grenadeFuse = this.grenadeFuse;
    this.revision++;
    this.emitSync();
    return true;
  };

  Game.prototype.setAim = function (angle, power) {
    if (!this.activeFighter || !this.activePlayer || this.gameOver || this.paused ||
        this.state !== 'aiming' || this.activePlayer.isBot) return false;
    this.activeFighter.angle = GW.Util.clamp(Number(angle) || 0, 0, 180);
    this.activeFighter.power = GW.Util.clamp(Number(power) || 10, 10, 100);
    this.revision++;
    this.emitSync();
    return true;
  };

  Game.prototype.selectWeapon = function (weaponId) {
    if (this.paused || this.gameOver || this.state !== 'aiming' || !this.activePlayer || !this.activeFighter || this.activePlayer.isBot) return false;
    var weapon = GW.WEAPON_BY_ID[weaponId];
    if (!weapon) return false;
    var ammo = this.activePlayer.ammo[weaponId];
    if (ammo !== 999 && ammo <= 0) return false;
    this.turn.weaponId = weaponId;
    this.activePlayer.lastWeapon = weaponId;
    this.activeFighter.weaponId = weaponId;
    this.activeFighter.angle = weapon.defaultAngle;
    this.activeFighter.power = weapon.defaultPower;
    this.turn.moveTargetX = null;
    this.revision++;
    this.emitSync();
    return true;
  };

  Game.prototype.airstrikeTargetX = function (originX, angle, power) {
    var direction = Math.cos(angle * Math.PI / 180) >= 0 ? 1 : -1;
    var distance = 80 + power * 5.2;
    return GW.Util.clamp(originX + direction * distance, 28, W - 28);
  };

  Game.prototype.placedTargetX = function () {
    if (!this.activeFighter) return W / 2;
    var direction = Math.cos(this.activeFighter.angle * Math.PI / 180) >= 0 ? 1 : -1;
    var distance = 70 + this.activeFighter.power * 1.3;
    return GW.Util.clamp(this.activeFighter.x + direction * distance, 16, W - 16);
  };

  Game.prototype.getAirstrikeTarget = function () {
    if (!this.activeFighter) return W / 2;
    return this.airstrikeTargetX(this.activeFighter.x, this.activeFighter.angle, this.activeFighter.power);
  };

  Game.prototype.fire = function () {
    if (this.paused || this.gameOver || this.state !== 'aiming' || !this.activeFighter || !this.activePlayer || this.turn.shotFired) {
      return { ok: false, reason: 'Jetzt kann nicht geschossen werden.' };
    }
    var weapon = GW.WEAPON_BY_ID[this.turn.weaponId];
    if (!weapon) return { ok: false, reason: 'Unbekannte Waffe.' };
    var ammo = this.activePlayer.ammo[weapon.id];
    if (ammo !== 999 && ammo <= 0) return { ok: false, reason: 'Keine Munition.' };

    if (ammo !== 999) this.activePlayer.ammo[weapon.id]--;
    this.activePlayer.shots++;
    this.activePlayer.lastWeapon = weapon.id;
    this.activeFighter.weaponId = weapon.id;
    this.turn.shotFired = true;
    this.turn.locked = true;
    this.turn.moveTargetX = null;
    this.inputMove = 0;
    this.activeFighter.vx -= Math.cos(this.activeFighter.angle * Math.PI / 180) * 18;
    var muzzle = this.activeFighter.muzzle(25);
    this.spawnMuzzleParticles(muzzle.x, muzzle.y, weapon);
    this.emitEvent('fire', { player: this.activePlayer, fighter: this.activeFighter, weapon: weapon });

    if (weapon.kind === 'placed') {
      var hx = this.placedTargetX();
      var hy = this.terrain.surfaceY(hx);
      if (hy >= H) hy = H - 8;
      this.hazards.push(new GW.Entities.Hazard({
        x: hx,
        y: hy,
        ownerId: this.activePlayer.id,
        playerId: this.activePlayer.id,
        fuse: weapon.fuse,
        damage: weapon.damage,
        radius: weapon.radius,
        type: 'dynamite'
      }));
      this.emitEvent('message', { text: weapon.names[this.style] + ' landet am Boden. Die Lunte brennt.' });
    } else if (weapon.kind === 'airstrike') {
      var targetX = this.getAirstrikeTarget();
      for (var i = 0; i < weapon.bombs; i++) {
        var spread = (i - (weapon.bombs - 1) / 2) * 46 + (this.rng() - 0.5) * 18;
        var bomb = new GW.Entities.Projectile({
          weaponId: weapon.id,
          playerId: this.activePlayer.id,
          ownerId: this.activePlayer.id + ':' + this.activeFighter.id,
          x: GW.Util.clamp(targetX + spread, 18, W - 18),
          y: -28 - i * 18,
          vx: (this.rng() - 0.5) * 16,
          vy: 80,
          radius: 4,
          gravity: weapon.gravity,
          windFactor: weapon.wind,
          kind: 'airstrike',
          delay: 0.16 + i * 0.16
        });
        this.projectiles.push(bomb);
      }
      this.emitEvent('message', { text: 'Luftangriff auf ' + Math.round(targetX) + ' m. Kopf einziehen!' });
    } else {
      var projectileOptions = {
        ownerId: this.activePlayer.id + ':' + this.activeFighter.id
      };
      if (weapon.id === 'grenade') projectileOptions.fuse = this.grenadeFuse;
      var projectile = GW.Entities.createProjectile(weapon, this.activeFighter, projectileOptions);
      this.projectiles.push(projectile);
      this.emitEvent('message', { text: this.activePlayer.name + ' feuert: ' + weapon.names[this.style] + '.' });
    }

    this.state = 'resolving';
    this.turn.botState = null;
    this.turn.botTimer = 0;
    this.turn.botPlan = null;
    this.resolveTimer = 0.95;
    this.revision++;
    this.emitSync();
    return { ok: true, weapon: weapon.id };
  };

  Game.prototype.startResolution = function (delay) {
    if (this.state === 'gameover') return;
    this.state = 'resolving';
    this.turn.botState = null;
    this.turn.moveTargetX = null;
    this.turn.shotFired = true;
    this.turn.locked = true;
    this.resolveTimer = delay == null ? 0.95 : delay;
    this.revision++;
    this.emitSync();
  };

  Game.prototype.update = function (dt) {
    if (this.paused || this.gameOver) return;
    this.time += dt;
    this.updateVisuals(dt);
    this.updateFighters(dt);
    this.updateMines(dt);
    this.updateHazards(dt);
    this.updateProjectiles(dt);

    if (this.state === 'aiming') {
      if (this.activePlayer && this.activePlayer.isBot) {
        this.updateBot(dt);
      } else {
        this.updatePlayerMovement(dt);
      }
    } else if (this.state === 'resolving') {
      this.resolveTimer -= dt;
      var waitingHazard = this.hazards.some(function (h) { return h.alive; });
      if (this.projectiles.length === 0 && !waitingHazard && this.resolveTimer <= 0) {
        this.finishTurn();
      }
    }
  };

  Game.prototype.updateVisuals = function (dt) {
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var particle = this.particles[i];
      particle.update(dt);
      if (particle.dead) this.particles.splice(i, 1);
    }
    for (var e = this.explosions.length - 1; e >= 0; e--) {
      this.explosions[e].update(dt);
      if (this.explosions[e].dead) this.explosions.splice(e, 1);
    }
    if (this.particles.length > 650) this.particles.splice(0, this.particles.length - 650);
  };

  Game.prototype.updatePlayerMovement = function (dt) {
    if (this.inputMove) {
      this.moveActive(this.inputMove, dt);
    } else if (this.turn.moveTargetX != null) {
      var direction = this.turn.moveTargetX > this.activeFighter.x ? 1 : -1;
      this.moveActive(direction, dt);
    }
  };

  Game.prototype.updateBot = function (dt) {
    if (!this.activePlayer || !this.activePlayer.isBot) return;
    if (this.turn.botState === 'waiting') {
      this.turn.botTimer -= dt;
      if (this.turn.botTimer <= 0) {
        var plan = GW.Bot.plan(this, this.activePlayer);
        if (!plan) {
          this.turn.botState = 'done';
          this.emitEvent('message', { text: 'Kein Ziel mehr gefunden.' });
          this.finishTurn();
          return;
        }
        this.turn.botPlan = plan;
        this.applyBotPlan(plan);
        this.turn.botState = 'aiming';
        this.turn.botTimer = 0.7;
        this.emitSync();
      }
    } else if (this.turn.botState === 'aiming') {
      this.turn.botTimer -= dt;
      if (this.turn.botTimer <= 0) {
        this.turn.botState = 'done';
        this.fire();
      }
    }
  };

  Game.prototype.applyBotPlan = function (plan) {
    if (!this.activeFighter) return;
    var dx = GW.Util.clamp(plan.moveTo - this.activeFighter.x, -this.turn.moveLeft, this.turn.moveLeft);
    if (Math.abs(dx) > 2) {
      this.activeFighter.x = GW.Util.clamp(this.activeFighter.x + dx, 22, W - 22);
      var surface = this.terrain.surfaceY(this.activeFighter.x);
      if (surface < H - 2) this.activeFighter.y = surface;
      this.turn.moveLeft = Math.max(0, this.turn.moveLeft - Math.abs(dx));
      this.turn.moved += Math.abs(dx);
      this.turn.locked = true;
    }
    this.turn.weaponId = plan.weaponId;
    this.activePlayer.lastWeapon = plan.weaponId;
    this.activeFighter.weaponId = plan.weaponId;
    this.activeFighter.angle = plan.angle;
    this.activeFighter.power = plan.power;
    this.revision++;
    this.emitSync();
  };

  Game.prototype.updateFighters = function (dt) {
    for (var i = 0; i < this.players.length; i++) {
      var fighters = this.players[i].fighters;
      for (var j = 0; j < fighters.length; j++) {
        this.updateFighter(fighters[j], dt);
      }
    }
  };

  Game.prototype.updateFighter = function (f, dt) {
    if (!f.alive) {
      f.deathTime = (f.deathTime || 0) + dt;
      return;
    }
    if (!f.grounded) {
      f.vy += 900 * dt;
      var oldY = f.y;
      f.x = GW.Util.clamp(f.x + f.vx * dt, 18, W - 18);
      f.y += f.vy * dt;
      var surface = this.terrain.surfaceY(f.x);
      if (f.y > H + 55) {
        this.killFighter(f, null, 'fall');
        return;
      }
      if (surface < H && f.y >= surface && f.vy >= 0) {
        var impact = f.vy;
        f.y = surface;
        f.vy = 0;
        f.vx *= 0.25;
        f.grounded = true;
        if (impact > 410) {
          var fallDamage = Math.min(24, Math.round((impact - 330) / 38));
          if (fallDamage > 0) {
            var wasAlive = f.alive;
            var killed = f.applyDamage(fallDamage);
            this.spawnDamageText(f, fallDamage);
            if (wasAlive && killed) this.killFighter(f, null, 'fall');
          }
        }
      } else if (f.y < oldY - 3) {
        f.grounded = false;
      }
      if (Math.abs(f.vx) > 2) f.vx *= Math.pow(0.12, dt);
    } else {
      var ground = this.terrain.surfaceY(f.x);
      if (ground >= H || ground > f.y + 2) {
        f.grounded = false;
        f.vy = 0;
      } else if (ground < f.y - 1) {
        f.y = ground;
      }
    }
  };

  Game.prototype.updateProjectiles = function (dt) {
    for (var i = this.projectiles.length - 1; i >= 0; i--) {
      var p = this.projectiles[i];
      if (!p || p.dead) {
        this.projectiles.splice(i, 1);
        continue;
      }
      var keep = this.updateProjectile(p, dt);
      if (!keep || p.dead) {
        if (!p.dead) p.dead = true;
        this.projectiles.splice(i, 1);
        this.resolveTimer = Math.max(this.resolveTimer || 0, 0.75);
      }
    }
  };

  Game.prototype.updateProjectile = function (p, dt) {
    if (!p.active) {
      p.delay -= dt;
      if (p.delay <= 0) p.active = true;
      return true;
    }
    p.age += dt;
    p.addTrail();
    if (p.age > 9) return false;

    if (p.returnAt != null && !p.returned && p.age >= p.returnAt) {
      p.returned = true;
      p.vx = -p.vx * 0.95;
      p.vy -= 110;
    }

    p.vy += p.gravity * dt;
    p.vx += this.wind * 0.9 * p.windFactor * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.spin += dt * 8;

    if (p.fuse != null) {
      p.fuse -= dt;
      if (p.fuse <= 0) {
        this.explode(p.x, p.y, this.weaponRadius(p.weaponId), this.weaponDamage(p.weaponId), p.playerId, p.weaponId);
        p.dead = true;
        return false;
      }
    }

    if (p.x < -20 || p.x > W + 20 || p.y > H + 30) {
      p.dead = true;
      return false;
    }
    if (p.y < -300) return true;

    // Terrain before fighters, damit ein direkter Bodentreffer kein
    // hindurchfliegendes Geschoss erzeugt.
    if (this.terrain.solid(p.x, p.y)) {
      if (p.weaponId === 'grenade' && p.bounces > 0) {
        p.bounces--;
        p.vy = -Math.abs(p.vy) * 0.43;
        p.vx *= 0.62;
        p.y -= 7;
        while (this.terrain.solid(p.x, p.y) && p.y > 0) p.y -= 2;
        this.spawnImpactParticles(p.x, p.y, p.weaponId);
        return true;
      }
      if (p.weaponId === 'mine') {
        this.mineLanded(p);
        p.dead = true;
        return false;
      }
      this.explode(p.x, p.y, this.weaponRadius(p.weaponId), this.weaponDamage(p.weaponId), p.playerId, p.weaponId);
      p.dead = true;
      return false;
    }

    if (p.splitAt != null && p.age >= p.splitAt) {
      this.spawnCluster(p);
      p.dead = true;
      return false;
    }

    // Figurentreffer. Der Schuetze selbst wird in den ersten 0.25 s
    // ausgenommen, damit das Geschoss nicht am eigenen Lauf explodiert.
    if (p.age > p.ownerGrace || p.weaponId === 'boomerang') {
      var all = this.fighters();
      for (var i = 0; i < all.length; i++) {
        var f = all[i];
        if (!f.alive) continue;
        if (p.playerId === f.playerId && (p.age <= p.ownerGrace || p.weaponId === 'boomerang')) continue;
        var dx = f.x - p.x;
        var dy = (f.y - 19) - p.y;
        if (dx * dx + dy * dy <= (f.hitRadius + p.radius + 3) * (f.hitRadius + p.radius + 3)) {
          if (p.weaponId === 'boomerang') p.hits = (p.hits || 0) + 1;
          this.explode(p.x, p.y, this.weaponRadius(p.weaponId), this.weaponDamage(p.weaponId), p.playerId, p.weaponId);
          if (p.weaponId === 'boomerang' && p.hits < p.maxHits) {
            // Der Bumerang bleibt nach dem ersten Treffer in der Luft und
            // kann auf dem Rueckweg ein zweites Ziel erwischen.
            return true;
          }
          p.dead = true;
          return false;
        }
      }
    }

    if (p.age > 7.5) return false;
    return true;
  };

  Game.prototype.weaponDamage = function (weaponId) {
    var weapon = GW.WEAPON_BY_ID[weaponId];
    return weapon ? weapon.damage : 20;
  };

  Game.prototype.weaponRadius = function (weaponId) {
    var weapon = GW.WEAPON_BY_ID[weaponId];
    return weapon ? weapon.radius : 40;
  };

  Game.prototype.spawnCluster = function (parent) {
    var weapon = GW.WEAPON_BY_ID.cluster;
    var base = Math.atan2(-parent.vy, parent.vx || 1);
    for (var i = 0; i < weapon.bomblets; i++) {
      var angle = base + (i - (weapon.bomblets - 1) / 2) * 0.22;
      var speed = 190 + this.rng() * 80;
      var child = new GW.Entities.Projectile({
        weaponId: 'cluster',
        ownerId: parent.ownerId,
        playerId: parent.playerId,
        x: parent.x,
        y: parent.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3.5,
        gravity: 560,
        windFactor: 1.15,
        kind: 'projectile'
      });
      this.projectiles.push(child);
    }
    this.spawnImpactParticles(parent.x, parent.y, 'cluster');
    this.emitEvent('message', { text: 'Die Streubombe oeffnet sich. Fuenf kleine Ueberraschungen!' });
    this.resolveTimer = Math.max(this.resolveTimer || 0, 0.8);
  };

  Game.prototype.spawnMine = function (projectile) {
    var surface = this.terrain.surfaceY(projectile.x);
    var weapon = GW.WEAPON_BY_ID.mine;
    this.mines.push(new GW.Entities.Mine({
      x: GW.Util.clamp(projectile.x, 18, W - 18),
      y: surface >= H ? H - 10 : surface,
      ownerId: projectile.playerId,
      playerId: projectile.playerId,
      radius: weapon.radius,
      damage: weapon.damage,
      trigger: weapon.trigger,
      armed: weapon.armTime
    }));
    this.emitEvent('message', { text: 'Mine scharf. Bitte nicht drauftreten.' });
    this.resolveTimer = Math.max(this.resolveTimer || 0, 0.75);
  };

  Game.prototype.updateMines = function (dt) {
    for (var i = this.mines.length - 1; i >= 0; i--) {
      var mine = this.mines[i];
      if (!mine.alive) {
        this.mines.splice(i, 1);
        continue;
      }
      mine.age += dt;
      mine.armed -= dt;
      if (mine.armed > 0) continue;
      var owner = this.playerOf(mine.playerId);
      var triggered = null;
      var all = this.fighters();
      for (var j = 0; j < all.length; j++) {
        var f = all[j];
        if (!f.alive) continue;
        if (!this.isEnemy(owner, this.playerOf(f.playerId))) continue;
        var d = Math.hypot(f.x - mine.x, f.y - mine.y);
        if (d <= mine.trigger) {
          triggered = f;
          break;
        }
      }
      if (triggered) {
        mine.alive = false;
        this.mines.splice(i, 1);
        this.explode(mine.x, mine.y, mine.radius, mine.damage, mine.playerId, 'mine');
        if (this.state === 'aiming') this.startResolution(1.05);
        else this.resolveTimer = Math.max(this.resolveTimer || 0, 1.05);
      }
    }
  };

  Game.prototype.updateHazards = function (dt) {
    for (var i = this.hazards.length - 1; i >= 0; i--) {
      var hazard = this.hazards[i];
      if (!hazard.alive) {
        this.hazards.splice(i, 1);
        continue;
      }
      hazard.fuse -= dt;
      if (hazard.fuse <= 0) {
        hazard.alive = false;
        this.explode(hazard.x, hazard.y, hazard.radius, hazard.damage, hazard.playerId, 'dynamite');
        this.hazards.splice(i, 1);
        this.resolveTimer = Math.max(this.resolveTimer || 0, 0.85);
      }
    }
  };

  Game.prototype.mineLanded = function (projectile) {
    this.spawnMine(projectile);
  };

  Game.prototype.explode = function (x, y, radius, damage, ownerPlayerId, weaponId) {
    this.terrain.carve(x, y, radius, this.style);
    // Krater für die Online-Ansicht merken: Der Gast baut dieselben Löcher.
    this.craters.push([x, y, radius]);
    this.explosions.push(new GW.Entities.Explosion({
      x: x,
      y: y,
      radius: radius,
      style: this.style,
      kind: weaponId || 'explosion'
    }));
    this.renderer.addShake(Math.min(24, radius * 0.2), this.style === 'buben' ? '#ff6b4a' : null);
    this.spawnExplosionParticles(x, y, radius, weaponId);
    this.applyExplosionDamage(x, y, radius, damage, ownerPlayerId);
    this.emitEvent('explosion', { x: x, y: y, radius: radius, weaponId: weaponId });
    this.resolveTimer = Math.max(this.resolveTimer || 0, 0.75);
  };

  Game.prototype.applyExplosionDamage = function (x, y, radius, damage, ownerPlayerId) {
    var owner = this.playerOf(ownerPlayerId);
    var all = this.fighters();
    for (var i = 0; i < all.length; i++) {
      var f = all[i];
      if (!f.alive) continue;
      var dx = f.x - x;
      var dy = (f.y - 19) - y;
      var distance = Math.hypot(dx, dy);
      var reach = radius + f.hitRadius;
      if (distance > reach) continue;
      var falloff = 1 - Math.max(0, distance - 8) / (reach + 8);
      var applied = Math.max(1, Math.round(damage * GW.Util.clamp(falloff, 0.14, 1)));
      var killed = f.applyDamage(applied);
      if (owner) owner.damage += applied;
      this.spawnDamageText(f, applied);
      this.emitEvent('hit', { fighter: f, amount: applied, killed: killed, owner: owner });
      // Kurzer, gut lesbarer Trefferring zusaetzlich zur Explosion.
      this.particles.push(new GW.Entities.Particle({
        x: f.x,
        y: f.y - 32,
        vx: 0,
        vy: -8,
        life: 0.34,
        size: 11 + Math.min(18, applied * 0.35),
        kind: 'impact',
        color: this.style === 'maedchen' ? '#ff8bc8' : (this.style === 'buben' ? '#ff5b3d' : '#fff0a0'),
        gravity: 0,
        drag: 1
      }));
      var force = (1 - Math.min(1, distance / reach)) * 210;
      if (distance > 0.1) {
        f.vx += (dx / distance) * force;
        f.vy -= 65 + force * 0.42;
        f.grounded = false;
      }
      if (killed) this.killFighter(f, owner, 'explosion');
      else if (f.alive) f.lastHitBy = ownerPlayerId;
    }
  };

  Game.prototype.spawnDamageText = function (fighter, amount) {
    if (amount <= 0) return;
    this.particles.push(new GW.Entities.Particle({
      x: fighter.x + (this.rng() - 0.5) * 12,
      y: fighter.y - 48,
      vx: (this.rng() - 0.5) * 18,
      vy: -55,
      life: 0.9,
      size: 12,
      kind: 'text',
      text: '-' + Math.round(amount),
      color: this.style === 'buben' ? '#ff6b5d' : (this.style === 'maedchen' ? '#ff5fa2' : '#ffe36e'),
      gravity: 40,
      drag: 0.98
    }));
  };

  Game.prototype.spawnExplosionParticles = function (x, y, radius, weaponId) {
    var colors = GW.Styles.colors[this.style];
    var count = Math.round(20 + radius * 0.22);
    for (var i = 0; i < count; i++) {
      var a = this.rng() * Math.PI * 2;
      var speed = 60 + this.rng() * Math.min(360, radius * 3.2);
      var kind = 'spark';
      var color = colors.explosion[Math.floor(this.rng() * colors.explosion.length)];
      if (this.style === 'maedchen') {
        kind = this.rng() > 0.62 ? 'heart' : (this.rng() > 0.45 ? 'star' : 'spark');
        color = kind === 'heart' ? '#ff78b8' : (kind === 'star' ? '#fff0a8' : '#ffd0e7');
      } else if (this.style === 'buben') {
        kind = this.rng() > 0.68 ? 'blood' : (this.rng() > 0.4 ? 'debris' : 'spark');
        color = kind === 'blood' ? '#a32226' : (kind === 'debris' ? '#6d625b' : '#ff7a3d');
      } else {
        // Im Cartoon-Look fliegen Erdklumpen und Holzsplitter mit.
        kind = this.rng() > 0.62 ? 'debris' : 'spark';
        color = kind === 'debris' ? (this.rng() > 0.5 ? '#6f5234' : '#8b7856') : colors.explosion[Math.floor(this.rng() * colors.explosion.length)];
      }
      this.particles.push(new GW.Entities.Particle({
        x: x + (this.rng() - 0.5) * radius * 0.35,
        y: y + (this.rng() - 0.5) * radius * 0.35,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 30,
        life: 0.35 + this.rng() * 0.9,
        size: 1.5 + this.rng() * (this.style === 'maedchen' ? 4 : 3),
        kind: kind,
        color: color,
        gravity: kind === 'smoke' ? -40 : 450,
        drag: 0.975,
        spin: (this.rng() - 0.5) * 8
      }));
    }
    for (var s = 0; s < 10; s++) {
      this.particles.push(new GW.Entities.Particle({
        x: x + (this.rng() - 0.5) * radius * 0.5,
        y: y + (this.rng() - 0.5) * 8,
        vx: (this.rng() - 0.5) * 42,
        vy: -20 - this.rng() * 55,
        life: 0.8 + this.rng() * 1.1,
        size: 7 + this.rng() * 15,
        kind: 'smoke',
        color: colors.smoke[Math.floor(this.rng() * colors.smoke.length)],
        gravity: -55,
        drag: 0.985
      }));
    }
    if (weaponId === 'dynamite' || weaponId === 'airstrike') {
      this.emitEvent('camera', { amount: 1.2 });
    }
  };

  Game.prototype.spawnImpactParticles = function (x, y, weaponId) {
    var colors = GW.Styles.colors[this.style];
    for (var i = 0; i < 8; i++) {
      this.particles.push(new GW.Entities.Particle({
        x: x,
        y: y,
        vx: (this.rng() - 0.5) * 140,
        vy: -this.rng() * 150,
        life: 0.25 + this.rng() * 0.35,
        size: 1 + this.rng() * 2,
        kind: this.style === 'maedchen' ? 'star' : 'spark',
        color: colors.explosion[i % colors.explosion.length],
        gravity: 300,
        drag: 0.98
      }));
    }
  };

  Game.prototype.spawnMuzzleParticles = function (x, y, weapon) {
    var colors = GW.Styles.colors[this.style];
    for (var i = 0; i < 8; i++) {
      this.particles.push(new GW.Entities.Particle({
        x: x,
        y: y,
        vx: (this.rng() - 0.5) * 90,
        vy: (this.rng() - 0.5) * 70,
        life: 0.18 + this.rng() * 0.2,
        size: 2 + this.rng() * 3,
        kind: this.style === 'maedchen' ? 'star' : 'spark',
        color: colors.explosion[i % colors.explosion.length],
        gravity: 20,
        drag: 0.97
      }));
    }
  };

  Game.prototype.spawnDeathParticles = function (fighter) {
    var colors = GW.Styles.colors[this.style];
    for (var i = 0; i < 24; i++) {
      var a = this.rng() * Math.PI * 2;
      var speed = 30 + this.rng() * 150;
      var kind;
      if (this.style === 'maedchen') kind = this.rng() > 0.35 ? 'heart' : 'star';
      else if (this.style === 'buben') kind = this.rng() > 0.55 ? 'blood' : 'debris';
      else kind = this.rng() > 0.7 ? 'star' : 'smoke';
      this.particles.push(new GW.Entities.Particle({
        x: fighter.x,
        y: fighter.y - 22,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 55,
        life: 0.7 + this.rng() * 0.9,
        size: 2 + this.rng() * 4,
        kind: kind,
        color: kind === 'blood' ? '#8f2027' : (kind === 'heart' ? '#ff7fbd' : colors.explosion[i % colors.explosion.length]),
        gravity: kind === 'smoke' ? -50 : 180,
        drag: 0.98,
        spin: (this.rng() - 0.5) * 6
      }));
    }
  };

  Game.prototype.killFighter = function (fighter, owner, cause) {
    // applyDamage() setzt hp bereits auf 0 und markiert die Figur als nicht
    // mehr lebendig. Der Todes-Handler muss in diesem Fall trotzdem einmal
    // laufen, damit Kill-Zaehler, Partikel und Meldungen nicht verloren gehen.
    if (!fighter || (fighter.deathHandled && !fighter.alive)) return;
    fighter.alive = false;
    fighter.deathHandled = true;
    fighter.hp = 0;
    fighter.deathTime = 0;
    fighter.grounded = false;
    fighter.vx = 0;
    fighter.vy = 0;
    if (owner) owner.kills++;
    this.spawnDeathParticles(fighter);
    this.emitEvent('kill', { fighter: fighter, owner: owner, cause: cause });
    var quips = GW.QUIPS[this.style] || GW.QUIPS.normal;
    this.emitEvent('message', { text: quips.kill[Math.floor(this.rng() * quips.kill.length)] });
    this.revision++;
  };

  Game.prototype.finishTurn = function () {
    if (this.gameOver) return;
    this.settleFighters();
    if (this.checkVictory()) return;
    var next = this.nextTurnIndex(this.turn.index);
    if (next == null) {
      this.checkVictory();
      return;
    }
    this.beginTurn(next, false);
  };

  Game.prototype.settleFighters = function () {
    var all = this.fighters();
    for (var i = 0; i < all.length; i++) {
      var f = all[i];
      if (!f.alive || f.grounded) continue;
      var surface = this.terrain.surfaceY(f.x);
      if (surface < H - 2 && f.y >= surface - 3) {
        f.y = surface;
        f.vy = 0;
        f.vx = 0;
        f.grounded = true;
      }
    }
  };

  Game.prototype.checkVictory = function () {
    if (this.gameOver) return true;
    var alivePlayers = this.playersAlive();
    if (this.config.battle === 'team') {
      var alliances = {};
      alivePlayers.forEach(function (p) { alliances[p.alliance] = true; });
      var keys = Object.keys(alliances);
      if (keys.length <= 1) {
        var winners = alivePlayers.slice();
        this.endGame(winners, keys.length ? keys[0] : null);
        return true;
      }
    } else if (alivePlayers.length <= 1) {
      this.endGame(alivePlayers.slice(), alivePlayers[0] ? alivePlayers[0].alliance : null);
      return true;
    }
    return false;
  };

  Game.prototype.endGame = function (winners, alliance) {
    this.gameOver = true;
    this.state = 'gameover';
    this.paused = false;
    this.inputMove = 0;
    this.winner = {
      alliance: alliance,
      players: winners.map(function (p) { return { id: p.id, name: p.name, isBot: p.isBot }; })
    };
    var quips = GW.QUIPS[this.style] || GW.QUIPS.normal;
    if (!winners.length) {
      this.winText = 'Unentschieden. Das Schlachtfeld hat gewonnen.';
    } else {
      this.winText = winners.map(function (p) { return p.name; }).join(' + ')
        + (winners.length > 1 ? ' gewinnen! ' : ' gewinnt! ')
        + quips.win[Math.floor(this.rng() * quips.win.length)];
    }
    this.revision++;
    this.emitEvent('gameover', { winners: this.winner, text: this.winText });
    this.emitSync();
  };

  Game.prototype.getAimPreview = function () {
    if (!this.activeFighter || !this.activePlayer) return [];
    var weapon = GW.WEAPON_BY_ID[this.turn.weaponId];
    if (!weapon || weapon.kind === 'airstrike' || weapon.kind === 'placed') return [];
    var sim = this.simulateShot(
      this.activeFighter.x,
      this.activeFighter.y,
      this.activeFighter.angle,
      this.activeFighter.power,
      weapon.id,
      this.activePlayer.id,
      { includePath: true, maxTime: 3.4 }
    );
    return sim.path || [];
  };

  Game.prototype.simulateShot = function (x, y, angle, power, weaponId, ownerPlayerId, options) {
    options = options || {};
    var weapon = GW.WEAPON_BY_ID[weaponId] || GW.WEAPON_BY_ID.bazooka;
    var path = [];
    var maxTime = options.maxTime || 4.2;
    var includePath = !!options.includePath;

    if (weapon.kind === 'airstrike') {
      var tx = this.airstrikeTargetX(x, angle, power);
      var ty = this.terrain.surfaceY(tx);
      if (ty >= H) ty = H - 8;
      if (includePath) {
        for (var q = 0; q <= 10; q++) path.push({ x: tx, y: 40 + (ty - 40) * q / 10 });
      }
      return { impactX: tx, impactY: ty, hitFighter: null, path: path, time: 0.8, terrainHit: true };
    }
    if (weapon.kind === 'placed') {
      return { impactX: x, impactY: y, hitFighter: null, path: [], time: 0.1, terrainHit: true };
    }

    var rad = angle * Math.PI / 180;
    var speed = weapon.speed * (0.25 + 0.75 * power / 100);
    var px = x + Math.cos(rad) * 24;
    var py = y - 25 - Math.sin(rad) * 24;
    var vx = Math.cos(rad) * speed;
    var vy = -Math.sin(rad) * speed;
    var age = 0;
    var fuse = weapon.id === 'grenade' ? this.grenadeFuse : (weapon.fuse == null ? null : weapon.fuse);
    var bounces = weapon.bounces || 0;
    var returned = false;
    var dt = 1 / 60;
    for (var step = 0; step < 280; step++) {
      age += dt;
      if (age > maxTime) break;
      vy += weapon.gravity * dt;
      vx += this.wind * 0.9 * weapon.wind * dt;
      px += vx * dt;
      py += vy * dt;
      if (includePath && step % 3 === 0) path.push({ x: px, y: py });
      if (fuse != null) {
        fuse -= dt;
        if (fuse <= 0) {
          return { impactX: px, impactY: py, hitFighter: null, path: path, time: age, terrainHit: false };
        }
      }
      if (px < -20 || px > W + 20 || py > H + 40) {
        return { impactX: px, impactY: py, hitFighter: null, path: path, time: age, terrainHit: false };
      }
      if (weapon.kind === 'boomerang' && !returned && age >= (weapon.returnAt || 1)) {
        returned = true;
        vx = -vx * 0.95;
        vy -= 110;
      }
      if (this.terrain.solid(px, py)) {
        if (weapon.kind === 'grenade' && bounces > 0) {
          bounces--;
          vy = -Math.abs(vy) * 0.43;
          vx *= 0.62;
          py -= 6;
          continue;
        }
        return { impactX: px, impactY: py, hitFighter: null, path: path, time: age, terrainHit: true };
      }
      if (weapon.kind === 'cluster' && weapon.splitAt != null && age >= weapon.splitAt) {
        return { impactX: px, impactY: py, hitFighter: null, path: path, time: age, terrainHit: false };
      }
      var all = this.fighters();
              for (var i = 0; i < all.length; i++) {
          var f = all[i];
          if (!f.alive) continue;
          // Der Bumerang darf den Werfer auch auf dem Rueckweg nicht treffen.
          if (f.playerId === ownerPlayerId && (age <= 0.25 || weapon.kind === 'boomerang')) continue;
          var dx = f.x - px;
        var dy = (f.y - 19) - py;
        if (dx * dx + dy * dy <= (f.hitRadius + 5) * (f.hitRadius + 5)) {
          return { impactX: px, impactY: py, hitFighter: f, path: path, time: age, terrainHit: false };
        }
      }
    }
    if (includePath && path.length === 0) {
      path.push({ x: x, y: y - 25 });
    }
    return { impactX: px, impactY: py, hitFighter: null, path: path, time: age, terrainHit: false };
  };

  Game.prototype.aimFromPointer = function (worldX, worldY) {
    if (!this.activeFighter || !this.activePlayer || this.activePlayer.isBot ||
        this.gameOver || this.paused || this.state !== 'aiming') return false;
    var dx = worldX - this.activeFighter.x;
    var dy = (this.activeFighter.y - 25) - worldY;
    var angle = Math.atan2(dy, dx) * 180 / Math.PI;
    angle = GW.Util.clamp(angle, 0, 180);
    var power = GW.Util.clamp(Math.hypot(dx, dy) / 2.6, 10, 100);
    return this.setAim(angle, power);
  };

  Game.prototype.emitSync = function () {
    if (this.hooks && typeof this.hooks.onSync === 'function') this.hooks.onSync(this);
  };

  Game.prototype.emitEvent = function (type, data) {
    if (this.hooks && typeof this.hooks.onEvent === 'function') this.hooks.onEvent(type, data, this);
  };

  Game.prototype.snapshot = function () {
    return {
      version: GW.VERSION,
      revision: this.revision,
      config: Object.assign({}, this.config),
      style: this.style,
      state: this.gameOver ? 'gameover' : this.state,
      paused: this.paused,
      gameOver: this.gameOver,
      winner: this.winner,
      winText: this.winText,
      round: this.turn.round,
      turn: {
        index: this.turn.index,
        serial: this.turn.serial,
        activeFighterId: this.turn.activeId,
        moveLeft: Math.round(this.turn.moveLeft),
        moved: Math.round(this.turn.moved),
        weaponId: this.turn.weaponId
      },
      wind: this.wind,
      activePlayerId: this.activePlayer ? this.activePlayer.id : null,
      activeFighterId: this.activeFighter ? this.activeFighter.id : null,
      players: this.players.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          alliance: p.alliance,
          colorIndex: p.colorIndex,
          ammo: Object.assign({}, p.ammo),
          shots: p.shots,
          kills: p.kills,
          damage: p.damage,
          fighters: p.fighters.map(function (f) { return f.serialize(); })
        };
      }),
      terrain: this.terrain.toJSON(),
      projectiles: this.projectiles.map(function (p) { return p.serialize(); }),
      mines: this.mines.map(function (m) { return m.serialize(); }),
      hazards: this.hazards.map(function (h) { return h.serialize(); })
    };
  };

  GW.Game = Game;
})();
