/*
 * GECKO WARS - Canvas-Renderer
 *
 * Der Renderer liest ausschliesslich den Spielzustand und zeichnet ihn. Er
 * veraendert keine HP, keine Munition und keine Positionen. Das erleichtert
 * eine spaetere Trennung von Simulation und Darstellung.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var W = GW.WORLD.width;
  var H = GW.WORLD.height;

  function Renderer(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.flashAlpha = 0;
    this.lastFrame = 0;
  }

  Renderer.prototype.fit = function () {
    var parent = this.canvas.parentElement;
    if (!parent) return this;

    // clientWidth/clientHeight beschreiben den Innenbereich ohne Rahmen und
    // Scrollleiste. Die frueheren getBoundingClientRect-Werte enthielten den
    // 1-px-Rahmen; dadurch wurde die Canvas minimal zu gross und an einer
    // Kante abgeschnitten. Hier wird nur der tatsaechlich freie Innenraum
    // verwendet, damit 16:9 und die sichtbare Groesse exakt zusammenpassen.
    var css = window.getComputedStyle(parent);
    var padX = (parseFloat(css.paddingLeft) || 0) + (parseFloat(css.paddingRight) || 0);
    var padY = (parseFloat(css.paddingTop) || 0) + (parseFloat(css.paddingBottom) || 0);
    var availableW = Math.max(1, parent.clientWidth - padX);
    var availableH = Math.max(1, parent.clientHeight - padY);
    var scale = Math.min(availableW / W, availableH / H);
    // Eine Kante gibt das Mass vor, die andere wird daraus gerundet. So bleibt
    // das Seitenverhaeltnis auch bei ungeraden Pixeln erhalten und keine Kante
    // wird durch zwei unabhaengig gerundete Werte verzerrt.
    var cssW, cssH;
    if (availableW / W < availableH / H) {
      cssW = Math.max(1, Math.floor(availableW));
      cssH = Math.max(1, Math.round(cssW * H / W));
    } else {
      cssH = Math.max(1, Math.floor(availableH));
      cssW = Math.max(1, Math.round(cssH * W / H));
    }

    // Mehrfache Aufrufe von ResizeObserver, Fenster-Resize und Start sind
    // normal. Nur eine echte Aenderung darf das sichtbare Feld anfassen.
    if (this._fitW === availableW && this._fitH === availableH &&
        this._cssW === cssW && this._cssH === cssH) {
      return this;
    }

    this._fitW = availableW;
    this._fitH = availableH;
    this._cssW = cssW;
    this._cssH = cssH;
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.compact = scale < 0.44;
    return this;
  };

  Renderer.prototype.addShake = function (strength, color) {
    this.shake = Math.max(this.shake, strength || 8);
    if (color) {
      this.flashColor = color;
      this.flashAlpha = Math.min(0.34, this.flashAlpha + 0.23);
    }
  };

  Renderer.prototype.updateEffects = function (dt) {
    this.shake *= Math.pow(0.02, dt);
    if (this.shake < 0.1) this.shake = 0;
    this.flashAlpha *= Math.pow(0.08, dt);
    if (this.flashAlpha < 0.005) this.flashAlpha = 0;
  };

  Renderer.prototype.worldPoint = function (event) {
    var rect = this.canvas.getBoundingClientRect();
    var x = (event.clientX - rect.left) / rect.width * W;
    var y = (event.clientY - rect.top) / rect.height * H;
    return { x: x, y: y };
  };

  Renderer.prototype.render = function (now) {
    var ctx = this.ctx;
    var game = this.game;
    var style = GW.Styles.get(game.style);
    // Das Feld wird ausschliesslich vom koordinierten Resize-Pfad in ui.js
    // neu vermessen. Keine zweite Messung pro Frame: sonst koennen
    // ResizeObserver und Renderer sich gegenseitig immer wieder ausloesen.
    this.time = now / 1000;
    var dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 0.016;
    this.lastFrame = now;
    this.updateEffects(dt);

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    var sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    var sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    ctx.translate(sx, sy);

    style.background(ctx, this.time, game);
    game.terrain.draw(ctx);

    this.drawMovementRange(ctx, game, style);
    this.drawAirstrikeTarget(ctx, game, style);
    this.drawPlacedTarget(ctx, game, style);
    this.drawMines(ctx, game, style);
    this.drawHazards(ctx, game, style);
    this.drawAimPreview(ctx, game, style);

    game.fighters().forEach(function (fighter) {
      if (!fighter.alive && fighter.deathTime > 0.9) return;
      var active = game.activeFighter && game.activeFighter.id === fighter.id;
      this.drawFighterAura(ctx, fighter, active, style);
      style.fighter(ctx, fighter, game, this.time);
      if (!this.compact) this.drawFighterHud(ctx, fighter, active, game, style);
    }, this);

    game.projectiles.forEach(function (projectile) {
      if (!projectile.active) return;
      this.drawTrail(ctx, projectile, style);
      style.projectile(ctx, projectile, game, this.time);
    }, this);

    game.explosions.forEach(function (explosion) {
      style.explosion(ctx, explosion, this.time);
    }, this);

    game.particles.forEach(function (particle) {
      style.particle(ctx, particle);
    }, this);

    this.drawVignette(ctx, game, style);
    ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  };

  Renderer.prototype.drawMovementRange = function (ctx, game, style) {
    var f = game.activeFighter;
    if (!f || !f.alive || game.state !== 'aiming' || game.paused) return;
    var left = f.x - game.turn.moveLeft;
    var right = f.x + game.turn.moveLeft;
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    var low = Math.min(game.terrain.height - 3, f.y + 24);
    ctx.moveTo(Math.max(8, left), low);
    ctx.lineTo(Math.min(W - 8, right), low);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, low, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.prototype.drawFighterAura = function (ctx, f, active, style) {
    if (!f.alive) return;
    if (!active) return;
    ctx.save();
    var pulse = 0.48 + Math.sin(this.time * 4) * 0.12;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = f.colorLight || f.color;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(style.id === 'buben' ? [3, 4] : [2, 7]);
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - 46, 31, 55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = f.color || '#ffffff';
    if (style.id === 'maedchen') {
      GW.Styles.heart(ctx, f.x, f.y - 106, 4);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(f.x, f.y - 108);
      ctx.lineTo(f.x - 5, f.y - 116);
      ctx.lineTo(f.x + 5, f.y - 116);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  Renderer.prototype.drawFighterHud = function (ctx, f, active, game, style) {
    if (!f.alive) return;
    var barW = 44;
    var x = f.x - barW / 2;
    var all = game.fighters();
    var slot = all.indexOf(f);
    var y = f.y - 102 - (slot % 2 ? 12 : 0);
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = style.id === 'maedchen' ? 'rgba(82,36,72,.38)' : 'rgba(8,12,13,.8)';
    GW.Styles.roundRect(ctx, x - 3, y - 2, barW + 6, 6, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = f.hp > 50 ? '#73d35b' : (f.hp > 25 ? '#ffc84d' : '#ff5650');
    GW.Styles.roundRect(ctx, x, y, Math.max(0, f.hp / f.maxHp) * barW, 3, 2);
    ctx.fill();
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = style.id === 'maedchen' ? 'rgba(255,250,253,.72)' : 'rgba(8,12,13,.82)';
    ctx.strokeText(f.name, f.x, y - 8);
    ctx.fillStyle = style.id === 'maedchen' ? (f.colorDark || '#602643') : (f.colorLight || '#ffffff');
    ctx.fillText(f.name, f.x, y - 8);
    if (active) {
      ctx.fillStyle = f.colorLight || '#ffffff';
      ctx.beginPath();
      ctx.moveTo(f.x, y - 21);
      ctx.lineTo(f.x - 5, y - 29);
      ctx.lineTo(f.x + 5, y - 29);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  Renderer.prototype.drawTrail = function (ctx, projectile, style) {
    if (!projectile.trail || projectile.trail.length < 2) return;
    var color = GW.Styles.colors[style.id].trail;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = style.id === 'maedchen' ? 'source-over' : 'lighter';
    for (var i = 1; i < projectile.trail.length; i++) {
      var a = projectile.trail[i - 1];
      var b = projectile.trail[i];
      var k = i / projectile.trail.length;
      ctx.globalAlpha = k * (style.id === 'buben' ? 0.35 : 0.42);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1 + k * 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    // Kleiner Glutkern an der Geschossspitze.
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, style.id === 'buben' ? 2 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.prototype.drawMines = function (ctx, game, style) {
    game.mines.forEach(function (mine) {
      if (mine.alive) style.mine(ctx, mine, this.time);
    }, this);
  };

  Renderer.prototype.drawHazards = function (ctx, game, style) {
    game.hazards.forEach(function (hazard) {
      if (!hazard.alive) return;
      style.hazard(ctx, hazard, game, this.time);
    }, this);
  };

  Renderer.prototype.drawAimPreview = function (ctx, game, style) {
    if (game.state !== 'aiming' || game.paused || !game.activeFighter || !game.activeFighter.alive) return;
    var points = game.getAimPreview();
    if (!points || points.length < 2) return;
    style.aim(ctx, points, game);
  };

  Renderer.prototype.drawAirstrikeTarget = function (ctx, game, style) {
    if (!game.activeFighter || game.activeFighter.weaponId !== 'airstrike' || game.state !== 'aiming') return;
    var target = game.getAirstrikeTarget();
    var y = game.terrain.surfaceY(target);
    if (y >= game.terrain.height) y = game.terrain.height - 12;
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = GW.Styles.colors[style.id].aim;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(target, 30);
    ctx.lineTo(target, y - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(target, y - 4, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(target - 14, y - 4);
    ctx.lineTo(target + 14, y - 4);
    ctx.moveTo(target, y - 18);
    ctx.lineTo(target, y + 10);
    ctx.stroke();
    ctx.restore();
  };

  Renderer.prototype.drawPlacedTarget = function (ctx, game, style) {
    if (!game.activeFighter || game.turn.weaponId !== 'dynamite' || game.state !== 'aiming' || game.activePlayer.isBot) return;
    var x = game.placedTargetX();
    var y = game.terrain.surfaceY(x);
    if (y >= game.terrain.height) y = game.terrain.height - 10;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = GW.Styles.colors[style.id].aim;
    ctx.fillStyle = GW.Styles.colors[style.id].aim;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(game.activeFighter.x, game.activeFighter.y - 22);
    ctx.lineTo(x, y - 5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y - 5, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  Renderer.prototype.drawVignette = function (ctx, game, style) {
    var g = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.85);
    if (style.id === 'maedchen') {
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(101,39,93,.15)');
    } else if (style.id === 'buben') {
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.42)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(24,58,24,.12)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  GW.Renderer = Renderer;
})();
