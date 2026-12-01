/*
 * GECKO WARS - die drei visuellen Welten
 *
 * Diese Datei enthaelt nur noch die Stilfassaden und die Vorschauen. Die
 * aufwendige Zeichenarbeit liegt in js/art.js; die Spielmechanik kennt keine
 * Stilabfragen.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var W = GW.WORLD.width;
  var H = GW.WORLD.height;

  var COLORS = {
    normal: {
      ink: '#17351b', glow: '#ffd45a', flash: '#fff8cc', trail: '#ffc24e',
      explosion: ['#fff4a8', '#ffd34d', '#ff8b2e', '#d94420'],
      smoke: ['#5b4a39', '#8b755b'], aim: '#eaffaa'
    },
    maedchen: {
      ink: '#4d1b3f', glow: '#ff8fca', flash: '#fff6fb', trail: '#ffb6df',
      explosion: ['#fff5fb', '#ffd0e7', '#ff83bc', '#b46ee8'],
      smoke: ['#d69ac1', '#f4c7df'], aim: '#fff0a8'
    },
    buben: {
      ink: '#160b0c', glow: '#ff4e3e', flash: '#ffd5aa', trail: '#ff3b2f',
      explosion: ['#fff0c2', '#ff8b35', '#d62d24', '#301013'],
      smoke: ['#1b1718', '#4b3a38'], aim: '#ff6b5a'
    }
  };

  function styleFacade(id) {
    return {
      id: id,
      background: function (ctx, t) {
        GW.Art.drawBackground(ctx, id, t || 0);
      },
      fighter: function (ctx, f, game, t) {
        GW.Art.drawFighter(ctx, f, game && game.style ? game : { style: id }, t || 0);
      },
      projectile: function (ctx, p, game, t) {
        GW.Art.drawProjectile(ctx, p, id, t || 0);
      },
      mine: function (ctx, m, game, t) {
        GW.Art.drawMine(ctx, m, id, t || 0);
      },
      hazard: function (ctx, h, game, t) {
        GW.Art.drawHazard(ctx, h, id, t || 0);
      },
      explosion: function (ctx, e, t) {
        GW.Art.drawExplosion(ctx, e, id, t || 0);
      },
      particle: function (ctx, p) {
        GW.Art.drawParticle(ctx, p, id);
      },
      aim: function (ctx, points) {
        GW.Art.drawAim(ctx, points, id);
      }
    };
  }

  var STYLES = {
    normal: styleFacade('normal'),
    maedchen: styleFacade('maedchen'),
    buben: styleFacade('buben')
  };

  function get(styleId) {
    return STYLES[GW.Util.normalizeStyle(styleId)] || STYLES.normal;
  }

  function drawPreview(canvas, styleId, hero) {
    if (!canvas) return;
    styleId = GW.Util.normalizeStyle(styleId);
    var ctx = canvas.getContext('2d');
    var cw = canvas.width;
    var ch = canvas.height;
    ctx.save();
    ctx.clearRect(0, 0, cw, ch);
    ctx.scale(cw / W, ch / H);
    GW.Art.drawBackground(ctx, styleId, 1.2);

    var terrain = GW.Art.previewTerrain(styleId);
    if (terrain) ctx.drawImage(terrain, 0, 0);

    // Zwei Figuren mit unterschiedlichen Rollen und echten Waffen.
    var f1 = {
      id: 'preview:f1', playerIndex: 0, playerId: 'preview-p0',
      x: hero ? 306 : 282, y: 496, color: GW.PLAYER_COLORS[0].main,
      colorLight: GW.PLAYER_COLORS[0].light, colorDark: GW.PLAYER_COLORS[0].dark,
      angle: 52, power: 62, weaponId: hero ? 'rocket' : 'bazooka',
      alive: true, grounded: true, hp: 100, _style: styleId,
      facing: function () { return 1; }
    };
    var f2 = {
      id: 'preview:f3', playerIndex: 1, playerId: 'preview-p1',
      x: hero ? 884 : 836, y: 506, color: GW.PLAYER_COLORS[1].main,
      colorLight: GW.PLAYER_COLORS[1].light, colorDark: GW.PLAYER_COLORS[1].dark,
      angle: 128, power: 70, weaponId: hero ? 'cluster' : 'bazooka',
      alive: true, grounded: true, hp: 100, _style: styleId,
      facing: function () { return -1; }
    };
    GW.Art.drawFighter(ctx, f1, { style: styleId }, 1.5);
    GW.Art.drawFighter(ctx, f2, { style: styleId }, 1.5);

    // Ein kleiner Vorschau-Einschlag macht die Effektsprache sichtbar.
    if (hero) {
      GW.Art.drawExplosion(ctx, {
        x: 1040, y: 486, radius: 60, age: 0.18, duration: 0.6, kind: 'rocket'
      }, styleId, 1.5);
    }

    var vignette = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.35, W * 0.5, H * 0.5, H * 0.88);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, styleId === 'maedchen' ? 'rgba(94,38,88,.2)' : (styleId === 'buben' ? 'rgba(0,0,0,.38)' : 'rgba(20,53,24,.16)'));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawStyleCards(root) {
    if (!root) return;
    var cards = root.querySelectorAll('[data-style-preview]');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      drawPreview(el, el.getAttribute('data-style-preview'), false);
    }
  }

  function redrawPreviews() {
    if (typeof document === 'undefined') return;
    drawStyleCards(document);
    var hero = document.getElementById('heroPreview');
    if (hero) drawPreview(hero, GW.UI ? GW.UI.getStyle() : 'normal', true);
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function heart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.75);
    ctx.bezierCurveTo(x - size * 1.15, y - size * 0.25, x - size * 0.55, y - size, x, y - size * 0.32);
    ctx.bezierCurveTo(x + size * 0.55, y - size, x + size * 1.15, y - size * 0.25, x, y + size * 0.75);
    ctx.closePath();
  }

  function star(ctx, x, y, r, points, inner) {
    points = points || 5;
    inner = inner || r * 0.45;
    ctx.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var angle = -Math.PI / 2 + i * Math.PI / points;
      var radius = i % 2 ? inner : r;
      var px = x + Math.cos(angle) * radius;
      var py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  GW.Styles = Object.freeze({
    get: get,
    all: STYLES,
    colors: COLORS,
    drawPreview: drawPreview,
    drawStyleCards: drawStyleCards,
    redrawPreviews: redrawPreviews,
    roundRect: roundRect,
    star: star,
    heart: heart
  });
})();
