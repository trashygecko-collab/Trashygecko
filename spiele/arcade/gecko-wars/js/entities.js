/*
 * GECKO WARS - Entitäten und kleine Physikobjekte
 *
 * Keine Zeichenlogik in dieser Datei: Figuren, Geschosse und Partikel kennen
 * nur ihre Daten. Die Darstellung liegt in styles.js/renderer.js, die Regeln
 * in game.js. Das hält den Zustand fuer eine spaetere Online-Synchronisation
 * flach und serialisierbar.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};

  function Fighter(options) {
    options = options || {};
    this.id = options.id;
    this.playerId = options.playerId;
    this.playerIndex = options.playerIndex;
    this.name = options.name || 'Gecko';
    this.color = options.color || '#37b6ff';
    this.colorLight = options.colorLight || '#9be3ff';
    this.colorDark = options.colorDark || '#0b547b';
    this.x = Number(options.x) || 100;
    this.y = Number(options.y) || 500;
    this.spawnX = this.x;
    this.spawnY = this.y;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;
    this.deathTime = 0;
    this.angle = 45;
    this.power = 62;
    this.weaponId = 'bazooka';
    this.vx = 0;
    this.vy = 0;
    this.grounded = true;
    this.width = 26;
    this.height = 38;
    this.hitRadius = 18;
    this.damageDealt = 0;
    this.kills = 0;
    this.lastHitBy = null;
    this.turnMoved = 0;
  }

  Fighter.prototype.center = function () {
    return { x: this.x, y: this.y - 19 };
  };

  Fighter.prototype.containsPoint = function (x, y, padding) {
    padding = padding == null ? 8 : padding;
    return this.alive
      && x >= this.x - this.width / 2 - padding
      && x <= this.x + this.width / 2 + padding
      && y >= this.y - this.height - padding
      && y <= this.y + padding;
  };

  Fighter.prototype.muzzle = function (extraDistance) {
    var distance = extraDistance == null ? 24 : extraDistance;
    var rad = this.angle * Math.PI / 180;
    return {
      x: this.x + Math.cos(rad) * distance,
      y: this.y - 25 - Math.sin(rad) * distance
    };
  };

  Fighter.prototype.facing = function () {
    return Math.cos(this.angle * Math.PI / 180) >= 0 ? 1 : -1;
  };

  Fighter.prototype.applyDamage = function (amount) {
    if (!this.alive) return false;
    var damage = Math.max(0, Math.round(amount));
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.deathTime = 0;
      this.grounded = false;
      return true;
    }
    return false;
  };

  Fighter.prototype.settle = function (terrain) {
    if (!this.alive) return;
    var surface = terrain.surfaceY(this.x);
    if (surface < terrain.height) {
      this.y = surface;
      this.vy = 0;
      this.grounded = true;
    }
  };

  Fighter.prototype.move = function (dx, terrain) {
    if (!this.alive || Math.abs(dx) < 0.01) return 0;
    var startX = this.x;
    var targetX = GW.Util.clamp(this.x + dx, 20, terrain.width - 20);
    if (Math.abs(targetX - startX) < 0.01) return 0;
    var sign = targetX > startX ? 1 : -1;
    var remaining = Math.abs(targetX - startX);
    // In kleinen Schritten laufen: So erklimmt die Figur moderate Haenge,
    // bleibt aber vor einer echten Wand stehen. Ein einzelner 20-px-Sprung
    // hätte auf steilen Startpositionen jede Bewegung blockiert.
    while (remaining > 0.01) {
      var step = Math.min(4, remaining);
      var nextX = GW.Util.clamp(this.x + sign * step, 20, terrain.width - 20);
      if (Math.abs(nextX - this.x) < 0.01) break;
      var surface = terrain.surfaceY(nextX);
      if (surface < terrain.height && surface < this.y - 13) break;
      this.x = nextX;
      remaining -= step;
      if (surface >= terrain.height) {
        this.grounded = false;
        this.vy = 0;
      } else if (surface > this.y + 13) {
        // Kante: Die Figur geht in den Fall ueber, statt zu schweben.
        this.grounded = false;
        this.vy = 0;
      } else {
        this.y = surface;
        this.grounded = true;
      }
    }
    return Math.abs(this.x - startX);
  };

  Fighter.prototype.serialize = function () {
    return {
      id: this.id,
      playerId: this.playerId,
      name: this.name,
      x: Math.round(this.x * 100) / 100,
      y: Math.round(this.y * 100) / 100,
      hp: this.hp,
      maxHp: this.maxHp,
      alive: this.alive,
      angle: this.angle,
      power: this.power,
      weaponId: this.weaponId,
      grounded: this.grounded,
      damageDealt: this.damageDealt,
      kills: this.kills
    };
  };

  function Projectile(options) {
    options = options || {};
    this.id = options.id || ('p-' + Math.random().toString(36).slice(2));
    this.weaponId = options.weaponId || 'bazooka';
    this.ownerId = options.ownerId || null;
    this.playerId = options.playerId || null;
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.vx = options.vx || 0;
    this.vy = options.vy || 0;
    this.radius = options.radius || 5;
    this.age = 0;
    this.delay = options.delay || 0;
    this.active = this.delay <= 0;
    this.gravity = options.gravity == null ? 420 : options.gravity;
    this.windFactor = options.windFactor == null ? 1 : options.windFactor;
    this.fuse = options.fuse == null ? null : options.fuse;
    this.bounces = options.bounces == null ? 0 : options.bounces;
    this.splitAt = options.splitAt == null ? null : options.splitAt;
    this.returnAt = options.returnAt == null ? null : options.returnAt;
    this.maxHits = options.maxHits == null ? 1 : options.maxHits;
    this.hits = 0;
    this.ownerGrace = 0.25;
    this.trail = [];
    this.kind = options.kind || 'projectile';
    this.spin = 0;
    this.dead = false;
  }

  Projectile.prototype.addTrail = function () {
    this.trail.push({ x: this.x, y: this.y, age: this.age });
    if (this.trail.length > 42) this.trail.shift();
  };

  Projectile.prototype.serialize = function () {
    return {
      id: this.id,
      weaponId: this.weaponId,
      ownerId: this.ownerId,
      x: Math.round(this.x * 100) / 100,
      y: Math.round(this.y * 100) / 100,
      vx: Math.round(this.vx * 100) / 100,
      vy: Math.round(this.vy * 100) / 100,
      age: Math.round(this.age * 1000) / 1000,
      active: this.active,
      delay: this.delay,
      fuse: this.fuse,
      kind: this.kind,
      hits: this.hits,
      maxHits: this.maxHits
    };
  };

  function Mine(options) {
    options = options || {};
    this.id = options.id || ('m-' + Math.random().toString(36).slice(2));
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.ownerId = options.ownerId || null;
    this.playerId = options.playerId || null;
    this.radius = options.radius || 70;
    this.damage = options.damage || 44;
    this.trigger = options.trigger || 34;
    this.armed = options.armed == null ? 0.8 : options.armed;
    this.alive = true;
    this.age = 0;
  }

  Mine.prototype.serialize = function () {
    return {
      id: this.id,
      x: Math.round(this.x * 100) / 100,
      y: Math.round(this.y * 100) / 100,
      ownerId: this.ownerId,
      playerId: this.playerId,
      armed: Math.round(this.armed * 100) / 100,
      alive: this.alive
    };
  };

  function Hazard(options) {
    options = options || {};
    this.id = options.id || ('h-' + Math.random().toString(36).slice(2));
    this.type = options.type || 'dynamite';
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.ownerId = options.ownerId || null;
    this.playerId = options.playerId || null;
    this.fuse = options.fuse == null ? 2.2 : options.fuse;
    this.damage = options.damage || 62;
    this.radius = options.radius || 96;
    this.alive = true;
    this.age = 0;
  }

  Hazard.prototype.serialize = function () {
    return {
      id: this.id,
      type: this.type,
      x: Math.round(this.x * 100) / 100,
      y: Math.round(this.y * 100) / 100,
      ownerId: this.ownerId,
      fuse: Math.round(this.fuse * 100) / 100,
      alive: this.alive
    };
  };

  function Particle(options) {
    options = options || {};
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.vx = options.vx || 0;
    this.vy = options.vy || 0;
    this.life = options.life || 0.6;
    this.maxLife = this.life;
    this.size = options.size || 4;
    this.kind = options.kind || 'spark';
    this.color = options.color || '#ffcc66';
    this.text = options.text || '';
    this.gravity = options.gravity == null ? 400 : options.gravity;
    this.drag = options.drag == null ? 0.99 : options.drag;
    this.rot = options.rot || 0;
    this.spin = options.spin || 0;
    this.alpha = options.alpha == null ? 1 : options.alpha;
    this.dead = false;
  }

  Particle.prototype.update = function (dt) {
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      return;
    }
    this.vy += this.gravity * dt;
    this.vx *= Math.pow(this.drag, dt * 60);
    this.vy *= Math.pow(this.drag, dt * 60);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.spin * dt;
  };

  function Explosion(options) {
    options = options || {};
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.radius = options.radius || 60;
    this.age = 0;
    this.duration = options.duration || 0.58;
    this.dead = false;
    this.style = options.style || 'normal';
    this.kind = options.kind || 'normal';
  }

  Explosion.prototype.update = function (dt) {
    this.age += dt;
    if (this.age >= this.duration) this.dead = true;
  };

  function createProjectile(weapon, fighter, options) {
    options = options || {};
    var rad = fighter.angle * Math.PI / 180;
    var speed = weapon.speed * (0.25 + 0.75 * fighter.power / 100);
    var muzzle = fighter.muzzle(24);
    return new Projectile({
      weaponId: weapon.id,
      ownerId: options.ownerId || fighter.playerId + ':' + fighter.id,
      playerId: fighter.playerId,
      x: options.x == null ? muzzle.x : options.x,
      y: options.y == null ? muzzle.y : options.y,
      vx: options.vx == null ? Math.cos(rad) * speed : options.vx,
      vy: options.vy == null ? -Math.sin(rad) * speed : options.vy,
      radius: options.radius || 5,
      gravity: weapon.gravity,
      windFactor: weapon.wind,
      fuse: options.fuse !== undefined ? options.fuse : (weapon.fuse == null ? null : weapon.fuse),
      bounces: weapon.bounces || 0,
      splitAt: weapon.splitAt == null ? null : weapon.splitAt,
      returnAt: weapon.returnAt == null ? null : weapon.returnAt,
      maxHits: weapon.maxHits || 1,
      kind: weapon.kind,
      delay: options.delay || 0
    });
  }

  GW.Entities = Object.freeze({
    Fighter: Fighter,
    Projectile: Projectile,
    Mine: Mine,
    Hazard: Hazard,
    Particle: Particle,
    Explosion: Explosion,
    createProjectile: createProjectile
  });
})();
