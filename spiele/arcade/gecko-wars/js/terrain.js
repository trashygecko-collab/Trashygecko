/*
 * GECKO WARS - zerstörbares Gelände
 *
 * Das Gelände ist eine echte Pixelmaske. Jede Explosion entfernt Pixel aus
 * dieser Maske; Kollisionen und Figuren lesen anschliessend dieselbe Maske.
 * Dadurch bleiben Krater, Tunnel und abgesprengte Plateaus dauerhaft bestehen.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var W = GW.WORLD.width;
  var H = GW.WORLD.height;

  var PALETTES = {
    normal: {
      top: '#71c75c', top2: '#3f8f39', topEdge: '#b9ef7a',
      fill: '#7a5635', fill2: '#4d3424', stone: '#575b55', stone2: '#343936',
      accent: '#d9ff9a', decoration: '#95e36d'
    },
    maedchen: {
      top: '#ffb2da', top2: '#e87bbb', topEdge: '#fff2fa',
      fill: '#f5c1dc', fill2: '#c47fae', stone: '#a989df', stone2: '#745aa7',
      accent: '#fff7cf', decoration: '#ff7dbd'
    },
    buben: {
      top: '#633638', top2: '#301a1d', topEdge: '#8f4b42',
      fill: '#282528', fill2: '#151316', stone: '#42474c', stone2: '#22272b',
      accent: '#b53a36', decoration: '#7e2a2a'
    }
  };

  function toByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function Terrain(mapId, seed, styleId) {
    this.width = W;
    this.height = H;
    this.seed = (Number(seed) >>> 0) || 1;
    this.style = GW.Util.normalizeStyle(styleId);
    this.mask = new Uint8Array(W * H);
    this.top = new Int16Array(W);
    this.mapId = mapId || 'zufall';
    this.actualMap = this.mapId;
    this.generate();
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.redraw();
  }

  Terrain.prototype.generate = function () {
    var GameMap = this;
    var util = GW.Util;
    var rng = util.makeRng(this.seed ^ util.hashSeed(this.mapId));
    var map = this.mapId;
    if (map === 'zufall' || GW.BASE_MAP_IDS.indexOf(map) === -1) {
      var choices = GW.BASE_MAP_IDS;
      map = choices[util.randomInt(rng, 0, choices.length - 1)];
    }
    this.actualMap = map;
    var phase = rng() * Math.PI * 2;
    var surface = new Float32Array(this.width);

    for (var x = 0; x < this.width; x++) {
      var y;
      if (map === 'huegel') {
        y = 505
          + 58 * Math.sin(x / 118 + phase)
          + 23 * Math.sin(x / 41 + phase * 2.1)
          + 10 * Math.sin(x / 17 + phase * 0.7);
      } else if (map === 'canyon') {
        var leftDrop = util.smoothstep(220, 430, x);
        var rightRise = util.smoothstep(850, 1060, x);
        y = 418 + 196 * leftDrop * (1 - rightRise)
          + 10 * Math.sin(x / 33 + phase)
          + 5 * Math.sin(x / 11 + phase * 1.8);
      } else if (map === 'inseln') {
        y = 535
          + 37 * Math.sin(x / 93 + phase)
          + 16 * Math.sin(x / 37 + phase * 2.4)
          + 8 * Math.sin(x / 15 + phase * 0.8);
      } else {
        // Alte Festung: zwei erhöhte Plateaus, dazwischen ein flacher Hof.
        var leftWall = util.smoothstep(80, 210, x);
        var rightWall = 1 - util.smoothstep(1060, 1180, x);
        var shelf = Math.max(leftWall, rightWall);
        y = 560 - 120 * shelf
          + 16 * Math.sin(x / 57 + phase)
          + 6 * Math.sin(x / 19 + phase * 2.2);
        if (x > 230 && x < 330) y -= 36;
        if (x > 950 && x < 1050) y -= 36;
      }
      surface[x] = util.clamp(y, 180, H - 70);
    }

    for (var col = 0; col < this.width; col++) {
      var start = Math.round(surface[col]);
      for (var row = start; row < this.height; row++) {
        this.mask[row * this.width + col] = 1;
      }
    }
    // Vor den Hoehlen muss die Oberflaeche bekannt sein, sonst liegen die
    // Hohlraeume im leeren Himmel statt im Fels.
    this.recomputeTop();

    // Hohlräume und Deckungen machen die Karten taktisch unterschiedlich.
    var caveCount = map === 'inseln' ? 6 : (map === 'canyon' ? 3 : 2);
    for (var c = 0; c < caveCount; c++) {
      var cx = util.randomInt(rng, 90, this.width - 90);
      var baseY = this.surfaceY(cx);
      if (baseY >= this.height) baseY = this.height - 80;
      var cy = baseY + util.randomInt(rng, 45, 150);
      var radius = util.randomInt(rng, 20, map === 'inseln' ? 58 : 38);
      this.carveRaw(cx, cy, radius, rng);
    }

    if (map === 'inseln' || map === 'festung') {
      this.addPlatform(util.randomInt(rng, 210, 300), util.randomInt(rng, 300, 355), util.randomInt(rng, 120, 190), 18);
      this.addPlatform(util.randomInt(rng, 820, 930), util.randomInt(rng, 315, 370), util.randomInt(rng, 120, 190), 18);
    }

    if (map === 'festung') {
      this.addPlatform(150, 350, 26, 120);
      this.addPlatform(this.width - 176, 350, 26, 120);
    }

    this.recomputeTop();

    // Eine schmale, immer solide untere Kante verhindert, dass Projektile
    // durch den Bildschirm fallen, ohne dass ein Krater entsteht.
    for (var bx = 0; bx < this.width; bx++) {
      for (var by = this.height - 6; by < this.height; by++) {
        this.mask[by * this.width + bx] = 1;
      }
    }
    this.recomputeTop();
  };

  Terrain.prototype.addPlatform = function (x, y, width, height) {
    for (var py = Math.max(0, y); py < Math.min(this.height, y + height); py++) {
      for (var px = Math.max(0, x); px < Math.min(this.width, x + width); px++) {
        this.mask[py * this.width + px] = 1;
      }
    }
  };

  Terrain.prototype.recomputeTop = function () {
    for (var x = 0; x < this.width; x++) {
      var top = this.height;
      for (var y = 0; y < this.height; y++) {
        if (this.mask[y * this.width + x]) {
          top = y;
          break;
        }
      }
      this.top[x] = top;
    }
  };

  Terrain.prototype.solid = function (x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || x >= this.width) return false;
    if (y < 0) return false;
    if (y >= this.height) return true;
    return this.mask[y * this.width + x] === 1;
  };

  Terrain.prototype.surfaceY = function (x) {
    x = Math.floor(x);
    if (x < 0 || x >= this.width) return this.height;
    return this.top[x];
  };

  Terrain.prototype.carveRaw = function (cx, cy, radius, rng) {
    var removed = 0;
    var r2 = radius * radius;
    var wobble = rng ? rng() * 6 : 0;
    for (var y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(this.height - 1, Math.ceil(cy + radius)); y++) {
      for (var x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(this.width - 1, Math.ceil(cx + radius)); x++) {
        var dx = x - cx;
        var dy = y - cy;
        var angle = Math.atan2(dy, dx);
        var edge = radius * (0.88 + 0.12 * Math.sin(angle * 3 + wobble));
        if (dx * dx + dy * dy <= edge * edge) {
          var idx = y * this.width + x;
          if (this.mask[idx]) {
            this.mask[idx] = 0;
            removed++;
          }
        }
      }
    }
    return removed;
  };

  Terrain.prototype.carve = function (cx, cy, radius, styleId) {
    var rng = GW.Util.makeRng((this.seed ^ Math.floor(cx * 31 + cy * 17 + radius * 7)) >>> 0);
    var removed = this.carveRaw(cx, cy, radius, rng);
    if (removed > 0) {
      this.recomputeTop();
      this.redraw(styleId || this.style);
    }
    return removed;
  };

  Terrain.prototype.setStyle = function (styleId) {
    var next = GW.Util.normalizeStyle(styleId);
    if (next !== this.style) {
      this.style = next;
      this.redraw();
    }
  };

  Terrain.prototype.redraw = function (styleId) {
    if (styleId) this.style = GW.Util.normalizeStyle(styleId);
    var palette = PALETTES[this.style] || PALETTES.normal;
    var image = this.ctx.createImageData(this.width, this.height);
    var data = image.data;
    var seed = this.seed;
    var rgbCache = {};
    var rgbFor = function (hex) {
      if (!rgbCache[hex]) rgbCache[hex] = hexToRgb(hex);
      return rgbCache[hex];
    };
    var noise = function (x, y) {
      var n = (x * 7349 + y * 9151 + seed * 13) & 255;
      return n / 255;
    };

    for (var x = 0; x < this.width; x++) {
      var top = this.top[x];
      for (var y = 0; y < this.height; y++) {
        var idx = (y * this.width + x) * 4;
        var maskIdx = y * this.width + x;
        if (!this.mask[maskIdx]) {
          data[idx + 3] = 0;
          continue;
        }
        var depth = y - top;
        var n = noise(x, y);
        var color;
        if (depth < 4) {
          color = palette.top;
        } else if (depth < 12) {
          color = palette.top2;
        } else if (depth < 28 && n > 0.54) {
          color = palette.topEdge;
        } else if (depth > 170 && n > 0.55) {
          color = n > 0.78 ? palette.stone2 : palette.stone;
        } else {
          color = n > 0.48 ? palette.fill : palette.fill2;
        }

        // Dezente horizontale Schichten und Stiltextur.
        if (depth > 14 && (y + Math.floor(n * 7)) % 23 === 0) {
          color = this.style === 'maedchen' ? palette.top2 : palette.fill2;
        }
        if (this.style === 'buben' && depth > 35 && n > 0.72) {
          color = palette.accent;
        }
        if (this.style === 'maedchen' && depth > 20 && n > 0.82) {
          color = palette.accent;
        }

        var rgb = rgbFor(color);
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }

    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ctx.putImageData(image, 0, 0);
    this.drawSurfaceRim(palette);
    this.drawDecorations(palette);
  };

  Terrain.prototype.drawSurfaceRim = function (palette) {
    var ctx = this.ctx;
    var style = this.style;
    ctx.save();
    // Eine feine Lichtkante macht die begehbare Oberflaeche auch vor dem
    // detaillierten Hintergrund sofort lesbar.
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette.topEdge;
    ctx.globalAlpha = style === 'buben' ? 0.3 : 0.42;
    ctx.lineWidth = 1.3;
    var drawing = false;
    for (var x = 1; x < this.width; x++) {
      var y = this.top[x];
      var py = this.top[x - 1];
      if (y >= this.height - 5 || py >= this.height - 5) { drawing = false; continue; }
      if (Math.abs(y - py) > 9) { drawing = false; continue; }
      if (!drawing) { ctx.beginPath(); ctx.moveTo(x, y + 0.5); drawing = true; }
      else ctx.lineTo(x, y + 0.5);
      if (x === this.width - 1 || Math.abs(this.top[x + 1] - y) > 9) {
        ctx.stroke(); drawing = false;
      }
    }
    // Schattensaum direkt unter der Oberflaeche.
    ctx.globalAlpha = style === 'buben' ? 0.32 : 0.2;
    ctx.strokeStyle = palette.fill2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    var started = false;
    for (var sx = 1; sx < this.width; sx += 2) {
      var sy = this.top[sx];
      if (sy >= this.height - 6) { started = false; continue; }
      if (!started) { ctx.moveTo(sx, sy + 3); started = true; }
      else ctx.lineTo(sx, sy + 3);
    }
    ctx.stroke();
    ctx.restore();
  };

  Terrain.prototype.drawDecorations = function (palette) {
    var ctx = this.ctx;
    var rng = GW.Util.makeRng((this.seed ^ 0xA53C9E1) >>> 0);
    var style = this.style;
    ctx.save();
    ctx.lineCap = 'round';

    // Gras, Blueten und kleine Bewuchsdetails entlang der gesamten Oberflaeche.
    for (var x = 10; x < this.width - 10; x += 13) {
      var top = this.top[x];
      if (top >= this.height - 8 || top <= 0) continue;
      var h = 4 + rng() * 11;
      var jitter = rng() * 6;
      if (style === 'normal') {
        ctx.strokeStyle = palette.decoration;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, top + 1);
        ctx.quadraticCurveTo(x - 2, top - h * 0.55, x - 3 - jitter, top - h);
        ctx.stroke();
        if (rng() > 0.55) {
          ctx.beginPath();
          ctx.moveTo(x + 2, top + 1);
          ctx.quadraticCurveTo(x + 6, top - h * 0.4, x + 7 + jitter, top - h * 0.8);
          ctx.stroke();
        }
        if (rng() > 0.78) {
          ctx.fillStyle = rng() > 0.5 ? '#ffe36e' : '#ff9b83';
          ctx.beginPath(); ctx.arc(x + 4, top - 2, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff6cf';
          ctx.beginPath(); ctx.arc(x + 4, top - 2, 0.9, 0, Math.PI * 2); ctx.fill();
        }
      } else if (style === 'maedchen') {
        ctx.strokeStyle = palette.decoration;
        ctx.globalAlpha = 0.9;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, top + 1);
        ctx.quadraticCurveTo(x + 2, top - h * 0.45, x + jitter - 2, top - h);
        ctx.stroke();
        if (rng() > 0.45) {
          var candy = ['#fff0a8', '#ff8dca', '#a7e7ff', '#d5b6ff'][Math.floor(rng() * 4)];
          ctx.fillStyle = candy;
          ctx.beginPath(); ctx.arc(x + 4, top - 3, 2.7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fffaff';
          ctx.beginPath(); ctx.arc(x + 4, top - 3, 0.85, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.strokeStyle = palette.decoration;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, top + 1);
        ctx.lineTo(x + jitter - 2, top - h);
        ctx.stroke();
        if (rng() > 0.8) {
          ctx.fillStyle = palette.accent;
          ctx.beginPath(); ctx.arc(x + 3, top - 2, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Groessere, wiedererkennbare Details: Steine, Straeucher und Relikte.
    for (var d = 0; d < 28; d++) {
      var dx = 28 + rng() * (this.width - 56);
      var dy = this.top[Math.floor(dx)];
      if (dy >= this.height - 12) continue;
      var r = 2.5 + rng() * 5;
      ctx.globalAlpha = 0.75;
      if (style === 'normal') {
        if (rng() > 0.55) {
          ctx.fillStyle = '#5a7847';
          ctx.beginPath(); ctx.arc(dx, dy - 2, r * 1.9, Math.PI, Math.PI * 2); ctx.arc(dx + r * 2.2, dy - 2, r * 1.3, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#8eba60';
          ctx.beginPath(); ctx.arc(dx - 1, dy - 3, r * 0.85, Math.PI, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#7a725f';
          ctx.beginPath(); ctx.ellipse(dx, dy - 1, r * 1.3, r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#b2a88b';
          ctx.beginPath(); ctx.ellipse(dx - 1, dy - 2, r * 0.5, r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (style === 'maedchen') {
        ctx.fillStyle = ['#ff8ec8', '#b69cff', '#ffd65a'][Math.floor(rng() * 3)];
        for (var p = 0; p < 5; p++) {
          var a = p * Math.PI * 2 / 5;
          ctx.beginPath(); ctx.ellipse(dx + Math.cos(a) * r, dy - 2 + Math.sin(a) * r * 0.6, r * 0.55, r * 0.4, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fff8cc';
        ctx.beginPath(); ctx.arc(dx, dy - 2, r * 0.35, 0, Math.PI * 2); ctx.fill();
      } else {
        if (rng() > 0.55) {
          ctx.fillStyle = '#3b3430';
          ctx.beginPath(); ctx.ellipse(dx, dy - 1, r * 1.4, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#8a3a31';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(dx - r, dy - 2); ctx.lineTo(dx + r, dy - 3); ctx.stroke();
        } else {
          ctx.fillStyle = '#4d4740';
          ctx.beginPath(); ctx.moveTo(dx - r, dy); ctx.lineTo(dx - r * 0.4, dy - r); ctx.lineTo(dx + r * 0.8, dy - r * 0.6); ctx.lineTo(dx + r, dy); ctx.closePath(); ctx.fill();
        }
      }
    }

    // Stil- und kartenspezifische Atmosphaere im Boden.
    if (this.actualMap === 'canyon') {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = this.style === 'buben' ? '#c63d32' : '#ffbd75';
      ctx.fillRect(0, this.height - 24, this.width, 7);
      ctx.globalAlpha = 1;
    }
    if (style === 'buben') {
      // Stacheldraht und Blechreste auf einigen Plateau-Kanten.
      for (var w = 0; w < 3; w++) {
        var wx = 120 + w * 360 + rng() * 80;
        var wy = this.top[Math.floor(wx)];
        if (wy >= this.height - 15) continue;
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#80766c';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(wx, wy - 4); ctx.lineTo(wx + 54, wy - 9); ctx.stroke();
        for (var b = 0; b < 5; b++) {
          var bx = wx + 5 + b * 10;
          var by = wy - 5 - b * 0.9;
          ctx.beginPath(); ctx.moveTo(bx - 3, by - 4); ctx.lineTo(bx + 2, by + 1); ctx.moveTo(bx + 3, by - 4); ctx.lineTo(bx - 2, by + 1); ctx.stroke();
        }
      }
    } else if (style === 'maedchen') {
      // Ein paar Glitzerpunkte im Boden.
      for (var s = 0; s < 16; s++) {
        var gx = (s * 137 + 37) % this.width;
        var gy = this.top[gx] + 10 + (s * 23) % 60;
        if (gy >= this.height - 4 || this.top[gx] >= this.height - 6) continue;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#fff4b0';
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }
    ctx.restore();
  };

  Terrain.prototype.draw = function (ctx) {
    ctx.drawImage(this.canvas, 0, 0);
  };

  Terrain.prototype.encodeMask = function () {
    var bytes = this.mask;
    var chunk = 0x8000;
    var parts = [];
    for (var i = 0; i < bytes.length; i += chunk) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunk)));
    }
    return btoa(parts.join(''));
  };

  Terrain.prototype.toJSON = function () {
    return {
      map: this.mapId,
      actualMap: this.actualMap,
      width: this.width,
      height: this.height,
      seed: this.seed,
      style: this.style,
      mask: this.encodeMask()
    };
  };

  function hexToRgb(hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  GW.Terrain = Terrain;
  GW.TERRAIN_PALETTES = PALETTES;
})();
