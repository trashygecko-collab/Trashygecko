/*
 * GECKO WARS - hochwertiges Grafiksystem
 *
 * Alle Figuren, Waffen und Effekte werden hier gezeichnet bzw. einmalig in
 * Offscreen-Canvases zwischengespeichert. Die Spielmechanik kennt diese Datei
 * nicht. Die drei Welten unterscheiden sich in Silhouette, Material, Farbe und
 * Effektsprache, nicht in Trefferboxen oder Werten.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var W = GW.WORLD.width;
  var H = GW.WORLD.height;

  var IMAGE_SOURCES = {
    normal: 'assets/backgrounds/normal.webp',
    maedchen: 'assets/backgrounds/maedchen.webp',
    buben: 'assets/backgrounds/buben.webp'
  };
  var backgrounds = {};
  var assetsStarted = false;
  var bodyCache = {};
  var portraitCache = {};
  var iconCache = {};
  var fireballCache = {};
  var smokeCache = {};
  var previewTerrainCache = {};

  var ROLE_NAMES = ['SPÄHER', 'SCHWER', 'PIONIER', 'SCHÜTZE'];
  var ROLE_SHORT = ['SPÄH', 'SCHWER', 'PION', 'SCHÜTZ'];

  var ART = {
    normal: {
      outline: '#17351c',
      skin: '#8fcf63',
      skinLight: '#c5ef8e',
      skinDark: '#4d8638',
      belly: '#d8f0a8',
      cloth: '#6f8a48',
      clothDark: '#40552e',
      metal: '#aab6a6',
      metalDark: '#58645b',
      boot: '#4b3827',
      glow: '#fff2a2',
      eye: '#19331a',
      accentInk: '#263d1c'
    },
    maedchen: {
      outline: '#74345f',
      skin: '#b9f1d6',
      skinLight: '#edfff4',
      skinDark: '#7ec9b0',
      belly: '#fff4fa',
      cloth: '#ffb2d6',
      clothDark: '#d66da2',
      metal: '#fff2ab',
      metalDark: '#dfa45e',
      boot: '#cc76a4',
      glow: '#fff6bd',
      eye: '#472052',
      accentInk: '#602643'
    },
    buben: {
      outline: '#0d0c0d',
      skin: '#6e7c62',
      skinLight: '#a7b18f',
      skinDark: '#3d4939',
      belly: '#a0a78c',
      cloth: '#343a36',
      clothDark: '#15191a',
      metal: '#717c7e',
      metalDark: '#303638',
      boot: '#1d1f20',
      glow: '#ff5b36',
      eye: '#ff4c35',
      accentInk: '#f3e7da'
    }
  };

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function alpha(hex, a) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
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

  function ellipse(ctx, x, y, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  }

  function line(ctx, x1, y1, x2, y2, width, color, cap) {
    ctx.save();
    ctx.lineCap = cap || 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function shade(hex, amount) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    var r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
    var b = Math.max(0, Math.min(255, (n & 255) + amount));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function baseStyle(styleId) {
    return ART[GW.Util.normalizeStyle(styleId)] || ART.normal;
  }

  function roleOf(f) {
    if (!f) return 0;
    var m = String(f.id || '').match(/f(\d+)$/);
    if (m) return (Number(m[1]) - 1) % 4;
    return Math.abs(Number(f.playerIndex) || 0) % 4;
  }

  function roleName(f) {
    return ROLE_NAMES[roleOf(f)] || ROLE_NAMES[0];
  }

  function roleShort(f) {
    return ROLE_SHORT[roleOf(f)] || ROLE_SHORT[0];
  }

  function getBackground(styleId) {
    var key = GW.Util.normalizeStyle(styleId);
    return backgrounds[key] || null;
  }

  function loadBackgrounds() {
    if (assetsStarted) return;
    assetsStarted = true;
    Object.keys(IMAGE_SOURCES).forEach(function (key) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        if (GW.Styles && GW.Styles.redrawPreviews) GW.Styles.redrawPreviews();
      };
      img.src = IMAGE_SOURCES[key];
      backgrounds[key] = img;
    });
  }

  // ---------------------------------------------------------------------
  // Hintergrund und Atmosphaere
  // ---------------------------------------------------------------------

  var ambient = {
    normal: [
      { x: 80, y: 160, s: 3, v: 0.2 }, { x: 350, y: 210, s: 2, v: 0.13 },
      { x: 710, y: 130, s: 2.5, v: 0.17 }, { x: 1000, y: 250, s: 3, v: 0.11 },
      { x: 1190, y: 170, s: 2, v: 0.15 }, { x: 560, y: 305, s: 2, v: 0.09 }
    ],
    maedchen: [
      { x: 40, y: 160, s: 3, v: 0.2 }, { x: 260, y: 240, s: 2, v: 0.15 },
      { x: 470, y: 100, s: 2.5, v: 0.1 }, { x: 760, y: 210, s: 3, v: 0.18 },
      { x: 990, y: 140, s: 2, v: 0.25 }, { x: 1160, y: 310, s: 2.5, v: 0.12 }
    ],
    buben: [
      { x: 100, y: 220, s: 2, v: 0.25 }, { x: 360, y: 120, s: 2.5, v: 0.17 },
      { x: 630, y: 260, s: 3, v: 0.22 }, { x: 870, y: 100, s: 2, v: 0.13 },
      { x: 1090, y: 210, s: 3.5, v: 0.19 }, { x: 1220, y: 320, s: 2, v: 0.14 }
    ]
  };

  function drawBackground(ctx, styleId, t) {
    styleId = GW.Util.normalizeStyle(styleId);
    var img = getBackground(styleId);
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, 0, 0, W, H);
    } else {
      drawFallbackSky(ctx, styleId, t);
    }

    if (styleId === 'normal') drawNormalAtmosphere(ctx, t);
    else if (styleId === 'maedchen') drawMaedchenAtmosphere(ctx, t);
    else drawBubenAtmosphere(ctx, t);
  }

  function drawFallbackSky(ctx, styleId, t) {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    if (styleId === 'maedchen') {
      sky.addColorStop(0, '#f7c8e5'); sky.addColorStop(0.55, '#eadcff'); sky.addColorStop(1, '#fff0c8');
    } else if (styleId === 'buben') {
      sky.addColorStop(0, '#120d13'); sky.addColorStop(0.55, '#3b141a'); sky.addColorStop(1, '#09090a');
    } else {
      sky.addColorStop(0, '#69c9f2'); sky.addColorStop(0.55, '#c8edfa'); sky.addColorStop(1, '#e6f3c5');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Weiche Huegel als Rueckfall, bis das lokale Bild geladen ist.
    ctx.fillStyle = styleId === 'buben' ? '#241b1c' : (styleId === 'maedchen' ? '#efb9d8' : '#84c477');
    ctx.beginPath();
    ctx.moveTo(0, 530);
    for (var x = 0; x <= W; x += 50) ctx.lineTo(x, 500 + Math.sin(x / 110) * 24);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  }

  function drawNormalAtmosphere(ctx, t) {
    var glow = ctx.createRadialGradient(1060, 115, 5, 1060, 115, 260);
    glow.addColorStop(0, 'rgba(255,245,180,.22)');
    glow.addColorStop(1, 'rgba(255,245,180,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(800, 0, 420, 360);
    // Warme Luft und wenige Blaetter.
    for (var i = 0; i < ambient.normal.length; i++) {
      var p = ambient.normal[i];
      var x = (p.x + t * p.v * 13) % (W + 40) - 20;
      var y = p.y + Math.sin(t * 0.4 + i) * 8;
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = i % 2 ? '#f7e59a' : '#d4edb0';
      ctx.beginPath();
      ctx.ellipse(x, y, p.s * 1.8, p.s * 0.65, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Ferne Voegel.
    ctx.save();
    ctx.strokeStyle = 'rgba(30,70,65,.28)';
    ctx.lineWidth = 1.4;
    for (var b = 0; b < 4; b++) {
      var bx = 860 + b * 28 + Math.sin(t * 0.1 + b) * 12;
      var by = 170 + b * 9 + Math.sin(t * 0.15 + b) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.quadraticCurveTo(bx, by - 4, bx + 5, by);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMaedchenAtmosphere(ctx, t) {
    var wash = ctx.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, 'rgba(255,255,255,.13)');
    wash.addColorStop(0.7, 'rgba(255,202,235,.05)');
    wash.addColorStop(1, 'rgba(170,115,210,.1)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < ambient.maedchen.length; i++) {
      var p = ambient.maedchen[i];
      var x = (p.x + t * p.v * 17) % (W + 30) - 15;
      var y = p.y + Math.sin(t * 0.7 + i * 1.2) * 16;
      ctx.save();
      ctx.globalAlpha = 0.55;
      if (i % 3 === 0) {
        ctx.fillStyle = '#ff94c8';
        star(ctx, x, y, p.s * 2.2, 4, p.s * 0.2);
        ctx.fill();
      } else {
        ctx.fillStyle = i % 2 ? '#fff8b8' : '#f5b8ff';
        ctx.beginPath();
        ctx.arc(x, y, p.s * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#fff5fd';
    heart(ctx, 210 + Math.sin(t * 0.3) * 25, 330 + Math.cos(t * 0.4) * 18, 7);
    ctx.fill();
    heart(ctx, 800 + Math.cos(t * 0.27) * 30, 190 + Math.sin(t * 0.35) * 18, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawBubenAtmosphere(ctx, t) {
    var haze = ctx.createLinearGradient(0, 0, 0, H);
    haze.addColorStop(0, 'rgba(100,12,22,.08)');
    haze.addColorStop(0.6, 'rgba(55,8,12,.15)');
    haze.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < ambient.buben.length; i++) {
      var p = ambient.buben[i];
      var x = (p.x + t * p.v * 9) % (W + 40) - 20;
      var y = p.y + Math.sin(t * 0.5 + i) * 20 - (t * p.v * 4) % 80;
      ctx.save();
      ctx.globalAlpha = 0.36 + (i % 2) * 0.15;
      ctx.fillStyle = i % 3 ? '#ff5b36' : '#b7a08a';
      ctx.beginPath();
      ctx.arc(x, y, p.s * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Schwaden am unteren Rand.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#140f11';
    for (var s = 0; s < 4; s++) {
      ctx.beginPath();
      ctx.ellipse(150 + s * 310 + Math.sin(t * 0.12 + s) * 36, 530 + s * 7, 180, 25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Figuren
  // ---------------------------------------------------------------------

  function bodyKey(styleId, role, f, facing) {
    return [styleId, role, f.color || '', f.colorLight || '', f.colorDark || '', facing].join('|');
  }

  function getBody(styleId, role, f, facing) {
    var key = bodyKey(styleId, role, f, facing);
    if (!bodyCache[key]) {
      var canvas = makeCanvas(200, 160);
      var ctx = canvas.getContext('2d');
      ctx.save();
      ctx.translate(100, 145);
      ctx.scale(facing, 1);
      drawBaseBody(ctx, styleId, role, f);
      ctx.restore();
      bodyCache[key] = canvas;
    }
    return bodyCache[key];
  }

  function drawBaseBody(ctx, styleId, role, f) {
    var C = baseStyle(styleId);
    var accent = f.color || '#37b6ff';
    var accentLight = f.colorLight || shade(accent, 45);
    var accentDark = f.colorDark || shade(accent, -50);
    var outline = C.outline;

    // Jede Rolle bekommt eine eigene Silhouette, damit man die vier Geckos
    // schon vor dem Lesen der Namen auseinanderhalten kann.
    if (role === 0) ctx.scale(0.92, 0.97);
    else if (role === 1) ctx.scale(1.1, 1.03);
    else if (role === 2) ctx.scale(1.02, 0.98);

    // Rueckenpack / Rollenausruestung zuerst.
    drawBackpack(ctx, styleId, role, accent, C);

    // Schwanz.
    if (styleId === 'maedchen') drawGirlTail(ctx, C, accentLight);
    else if (styleId === 'buben') drawMetalTail(ctx, C);
    else drawGeckoTail(ctx, C, accent);

    // Beine und Stiefel.
    drawLegs(ctx, styleId, C, role);

    // Grundkoerper.
    drawTorso(ctx, styleId, role, C, accent, accentLight, accentDark);
    drawTeamIdentity(ctx, styleId, role, C, accent, accentLight, accentDark);

    // Kopf und Gesicht.
    drawHead(ctx, styleId, role, C, accent, accentLight);

    // Arme bleiben Teil des Grundsprites; der vordere Arm wird dynamisch
    // ueber die Waffe gezeichnet.
    drawArm(ctx, styleId, C, accent, f, role === 1);
  }

  function drawBackpack(ctx, styleId, role, accent, C) {
    ctx.save();
    if (styleId === 'maedchen') {
      ctx.fillStyle = role === 2 ? '#fff1b0' : '#ffd5eb';
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 2.6;
      roundRect(ctx, -28, -49, 16, 24, 7);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      heart(ctx, -20, -38, 4.5); ctx.fill();
    } else if (styleId === 'buben') {
      ctx.fillStyle = '#29302d';
      ctx.strokeStyle = '#0b0c0c';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -29, -48, 18, 29, 3);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#59615a';
      ctx.fillRect(-26, -44, 12, 3);
      ctx.fillRect(-26, -37, 12, 3);
      ctx.strokeStyle = '#a5352f';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-27, -45); ctx.lineTo(-16, -33); ctx.stroke();
    } else {
      ctx.fillStyle = role === 2 ? '#7d633d' : '#5b6b39';
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 2.4;
      roundRect(ctx, -29, -50, 18, 28, 5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c7a363';
      ctx.fillRect(-26, -46, 11, 4);
      ctx.fillStyle = C.skinDark;
      ctx.beginPath(); ctx.arc(-20, -37, 3.2, 0, Math.PI * 2); ctx.fill();
      if (role === 1) {
        // Raketentrommeln auf dem Rucksack des Schweren.
        for (var rr = 0; rr < 2; rr++) {
          ctx.fillStyle = '#6b735b';
          roundRect(ctx, -27 + rr * 9, -71, 7, 25, 3); ctx.fill();
          ctx.strokeStyle = C.outline; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = '#b63c2f';
          ctx.beginPath(); ctx.moveTo(-27 + rr * 9, -71); ctx.lineTo(-23.5 + rr * 9, -79); ctx.lineTo(-20 + rr * 9, -71); ctx.closePath(); ctx.fill();
        }
      } else if (role === 0) {
        ctx.strokeStyle = '#8d9b87'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-12, -49); ctx.lineTo(-25, -75); ctx.stroke();
        ctx.fillStyle = '#ffd35e';
        ctx.beginPath(); ctx.arc(-25, -76, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (role === 2) {
        // Pionier: Klappspaten und Werkzeuggriff.
        ctx.strokeStyle = '#8d6c48'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-25, -44); ctx.lineTo(-34, -72); ctx.stroke();
        ctx.fillStyle = '#aeb5a5';
        ctx.beginPath(); ctx.moveTo(-38, -80); ctx.lineTo(-28, -71); ctx.lineTo(-36, -68); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1.1; ctx.stroke();
      } else if (role === 3) {
        ctx.fillStyle = '#8d6c48';
        roundRect(ctx, -32, -25, 22, 6, 3); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1.2; ctx.stroke();
        // Schuetze: Zielfernrohr ueber der Schulter.
        ctx.strokeStyle = '#354a37'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(-23, -54); ctx.lineTo(-34, -80); ctx.stroke();
        ctx.fillStyle = '#8fa18b';
        roundRect(ctx, -38, -88, 8, 9, 2); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGeckoTail(ctx, C, accent) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-8, -29);
    ctx.bezierCurveTo(-36, -35, -55, -24, -48, -7);
    ctx.stroke();
    ctx.strokeStyle = C.skinDark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-8, -29);
    ctx.bezierCurveTo(-36, -35, -55, -24, -48, -7);
    ctx.stroke();
    ctx.strokeStyle = C.skin;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-8, -29);
    ctx.bezierCurveTo(-36, -35, -55, -24, -48, -7);
    ctx.stroke();
    // Schwanzringe.
    ctx.strokeStyle = alpha(C.skinDark, 0.8);
    ctx.lineWidth = 2;
    for (var i = 0; i < 3; i++) {
      var x = -22 - i * 7;
      ctx.beginPath();
      ctx.arc(x, -26, 6, 2.5, 5.2);
      ctx.stroke();
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-41, -21);
    ctx.lineTo(-48, -17);
    ctx.stroke();
    ctx.restore();
  }

  function drawGirlTail(ctx, C, accent) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-8, -28);
    ctx.bezierCurveTo(-32, -37, -49, -22, -39, -9);
    ctx.stroke();
    ctx.strokeStyle = C.skin;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-8, -28);
    ctx.bezierCurveTo(-32, -37, -49, -22, -39, -9);
    ctx.stroke();
    ctx.fillStyle = accent;
    heart(ctx, -38, -7, 7);
    ctx.fill();
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawMetalTail(ctx, C) {
    ctx.save();
    ctx.fillStyle = C.skinDark;
    ctx.strokeStyle = '#090a0a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -26);
    ctx.lineTo(-22, -33);
    ctx.lineTo(-34, -31);
    ctx.lineTo(-48, -18);
    ctx.lineTo(-42, -10);
    ctx.lineTo(-29, -22);
    ctx.lineTo(-18, -20);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7b827b';
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-22 - i * 8, -26 - i * 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a5352f';
    ctx.beginPath();
    ctx.moveTo(-44, -20); ctx.lineTo(-51, -24); ctx.lineTo(-45, -15); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawLegs(ctx, styleId, C, role) {
    ctx.save();
    if (styleId === 'maedchen') {
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-7, -14); ctx.lineTo(-9, -3); ctx.moveTo(7, -14); ctx.lineTo(9, -3); ctx.stroke();
      ctx.strokeStyle = C.clothDark;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-7, -13); ctx.lineTo(-9, -4); ctx.moveTo(7, -13); ctx.lineTo(9, -4); ctx.stroke();
      ctx.fillStyle = C.boot;
      roundRect(ctx, -15, -7, 13, 7, 4); ctx.fill();
      roundRect(ctx, 3, -7, 13, 7, 4); ctx.fill();
    } else if (styleId === 'buben') {
      ctx.fillStyle = C.clothDark;
      ctx.strokeStyle = '#080808';
      ctx.lineWidth = 2.4;
      roundRect(ctx, -14, -13, 11, 9, 2); ctx.fill(); ctx.stroke();
      roundRect(ctx, 3, -13, 11, 9, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.metalDark;
      roundRect(ctx, -16, -9, 15, 10, 2); ctx.fill(); ctx.stroke();
      roundRect(ctx, 1, -9, 15, 10, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a5352f';
      ctx.fillRect(-9, -8, 9, 2);
      ctx.fillRect(4, -8, 9, 2);
    } else {
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-7, -14); ctx.lineTo(-10, -3); ctx.moveTo(7, -14); ctx.lineTo(10, -3); ctx.stroke();
      ctx.strokeStyle = C.skinDark;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-7, -13); ctx.lineTo(-10, -4); ctx.moveTo(7, -13); ctx.lineTo(10, -4); ctx.stroke();
      ctx.fillStyle = C.boot;
      roundRect(ctx, -16, -7, 14, 7, 3); ctx.fill();
      roundRect(ctx, 2, -7, 14, 7, 3); ctx.fill();
    }
    ctx.restore();
  }

  function drawTorso(ctx, styleId, role, C, accent, accentLight, accentDark) {
    ctx.save();
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 2.8;
    if (styleId === 'maedchen') {
      // Kleid mit weichem Saum und Schuerze.
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-13, -24);
      ctx.quadraticCurveTo(-20, -10, -18, -2);
      ctx.quadraticCurveTo(-9, 3, 0, -1);
      ctx.quadraticCurveTo(9, 3, 18, -2);
      ctx.quadraticCurveTo(20, -10, 13, -24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentLight;
      ctx.beginPath();
      ctx.moveTo(-8, -23);
      ctx.quadraticCurveTo(-10, -9, -3, -4);
      ctx.quadraticCurveTo(3, -6, 8, -23);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff7fc';
      ctx.beginPath();
      ctx.moveTo(-12, -22);
      ctx.lineTo(12, -22);
      ctx.lineTo(9, -12);
      ctx.quadraticCurveTo(0, -7, -9, -12);
      ctx.closePath();
      ctx.fill();
      // Schleife und Herz.
      ctx.fillStyle = C.clothDark;
      roundRect(ctx, -13, -20, 26, 3, 2); ctx.fill();
      ctx.fillStyle = C.metal;
      heart(ctx, 8, -15, 3.2); ctx.fill();
      ctx.fillStyle = C.skin;
      ellipse(ctx, 0, -28, 11, 11, 0); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.stroke();
    } else if (styleId === 'buben') {
      // Gepanzerter Brustkorb mit Schulterplatten.
      ctx.fillStyle = C.cloth;
      roundRect(ctx, -16, -42, 32, 30, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.metalDark;
      roundRect(ctx, -19, -39, 11, 15, 3); ctx.fill(); ctx.stroke();
      roundRect(ctx, 8, -39, 11, 15, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentDark;
      roundRect(ctx, -13, -37, 26, 18, 3); ctx.fill();
      ctx.strokeStyle = '#090909'; ctx.stroke();
      ctx.fillStyle = C.metal;
      ctx.fillRect(-11, -32, 22, 2.5);
      ctx.fillRect(-8, -26, 16, 2.5);
      ctx.fillStyle = '#a5352f';
      ctx.beginPath(); ctx.moveTo(2, -22); ctx.lineTo(9, -14); ctx.lineTo(2, -10); ctx.closePath(); ctx.fill();
      // Riemen und Nieten.
      ctx.strokeStyle = '#8a8c80'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, -40); ctx.lineTo(12, -17); ctx.stroke();
      ctx.fillStyle = '#d2b36d';
      ctx.beginPath(); ctx.arc(-11, -34, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(11, -34, 1.5, 0, Math.PI * 2); ctx.fill();
      // Guertel.
      ctx.fillStyle = '#151515';
      ctx.fillRect(-16, -21, 32, 5);
      ctx.fillStyle = '#bf4336';
      ctx.fillRect(-4, -22, 8, 7);
      ctx.fillStyle = C.skin;
      ellipse(ctx, 0, -30, 12, 13, 0); ctx.fill();
    } else {
      // Rundlicher Gecko mit Einsatzweste.
      ctx.fillStyle = C.skin;
      ellipse(ctx, 0, -31, 16, 19, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.belly;
      ellipse(ctx, 4, -30, 10, 14, 0); ctx.fill();
      ctx.fillStyle = C.cloth;
      ctx.beginPath();
      ctx.moveTo(-14, -40);
      ctx.quadraticCurveTo(-19, -27, -14, -18);
      ctx.lineTo(-2, -20);
      ctx.lineTo(2, -39);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.clothDark;
      roundRect(ctx, -15, -26, 17, 3, 1); ctx.fill();
      ctx.fillStyle = '#c7a363';
      roundRect(ctx, -12, -35, 6, 7, 1); ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-13, -42, 12, 3);
      // Guertel und Werkzeug.
      ctx.fillStyle = C.boot;
      ctx.fillRect(-14, -20, 29, 4);
      ctx.fillStyle = C.metal;
      roundRect(ctx, 10, -24, 4, 9, 1); ctx.fill();
      ctx.fillStyle = C.skinLight;
      ellipse(ctx, 1, -35, 7, 9, 0); ctx.fill();
    }
    ctx.restore();
  }

  function drawHead(ctx, styleId, role, C, accent, accentLight) {
    ctx.save();
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 2.8;
    if (styleId === 'maedchen') {
      // Grosser Chibi-Kopf.
      ctx.fillStyle = C.skin;
      ellipse(ctx, 3, -67, 18, 17, -0.05); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.skinLight;
      ellipse(ctx, 12, -63, 9, 8, -0.1); ctx.fill();
      // Ohren.
      ctx.fillStyle = C.skin; ctx.strokeStyle = C.outline;
      ctx.beginPath(); ctx.ellipse(-9, -80, 5, 10, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(13, -82, 4, 9, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb4d8';
      ctx.beginPath(); ctx.ellipse(-9, -81, 2.5, 6, -0.35, 0, Math.PI * 2); ctx.fill();
      // Riesige Augen.
      drawGirlEye(ctx, 10, -69, 7.4, 9.6);
      drawGirlEye(ctx, 19, -66, 4.6, 7);
      // Wangen und Mund.
      ctx.fillStyle = 'rgba(255,102,157,.58)';
      ellipse(ctx, 3, -57, 4.5, 2.7, 0); ctx.fill();
      ellipse(ctx, 16, -56, 3.4, 2.2, 0); ctx.fill();
      ctx.strokeStyle = '#7a2a51'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(11, -57, 3, 0.2, Math.PI - 0.2); ctx.stroke();
      // Haar und Schleife.
      ctx.fillStyle = '#ff9cc8';
      ctx.beginPath();
      ctx.moveTo(-12, -78);
      ctx.quadraticCurveTo(-2, -92, 12, -82);
      ctx.quadraticCurveTo(4, -86, -4, -77);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.stroke();
      ctx.fillStyle = C.metal;
      ctx.beginPath(); ctx.moveTo(-2, -84); ctx.lineTo(-14, -91); ctx.lineTo(-11, -78); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(11, -92); ctx.lineTo(10, -79); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1;
      ctx.stroke();
      drawHeadgear(ctx, styleId, role, C, accent, accentLight);
    } else if (styleId === 'buben') {
      // Stahlhelm und Gasmaske.
      ctx.fillStyle = C.skin;
      ellipse(ctx, 2, -68, 17, 16, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.skinDark;
      ellipse(ctx, 11, -63, 10, 8, 0); ctx.fill();
      ctx.strokeStyle = C.outline;
      // Maske.
      ctx.fillStyle = '#3b4241';
      roundRect(ctx, 2, -73, 22, 13, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0c1011';
      roundRect(ctx, 4, -71, 10, 8, 2); ctx.fill();
      ctx.fillStyle = '#ff4a33';
      ctx.fillRect(7, -69, 5, 3);
      ctx.fillStyle = '#7a7770';
      roundRect(ctx, 14, -67, 10, 6, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a2e2e';
      ctx.beginPath(); ctx.arc(12, -78, 3, 0, Math.PI * 2); ctx.fill();
      // Zahnreihe und Narbe.
      ctx.fillStyle = '#d7c7a1';
      ctx.beginPath(); ctx.moveTo(5, -60); ctx.lineTo(9, -58); ctx.lineTo(5, -56); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a56a55'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-8, -65); ctx.lineTo(-2, -68); ctx.moveTo(-4, -67); ctx.lineTo(-1, -63); ctx.stroke();
      drawHeadgear(ctx, styleId, role, C, accent, accentLight);
    } else {
      // Cartoon-Gecko mit Helm und Kulleraugen.
      ctx.fillStyle = C.skin;
      ellipse(ctx, 2, -67, 17, 16, -0.04); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.skinLight;
      ellipse(ctx, 11, -61, 11, 9, -0.1); ctx.fill();
      // Auge.
      ctx.fillStyle = '#fffce7';
      ellipse(ctx, 10, -70, 5.3, 6.6, 0); ctx.fill();
      ctx.fillStyle = C.eye;
      ellipse(ctx, 11.5, -70, 3.2, 4.6, 0); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(12.5, -72, 1.5, 0, Math.PI * 2); ctx.fill();
      // Zweites Auge.
      ctx.fillStyle = '#fffce7';
      ellipse(ctx, 18, -66, 3.2, 4.2, 0); ctx.fill();
      ctx.fillStyle = C.eye;
      ellipse(ctx, 18.5, -66, 2, 3, 0); ctx.fill();
      // Mund/Nase.
      ctx.strokeStyle = '#315725'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(12, -56, 3.2, 0.15, Math.PI - 0.1); ctx.stroke();
      ctx.fillStyle = '#315725';
      ctx.beginPath(); ctx.arc(19, -61, 0.9, 0, Math.PI * 2); ctx.fill();
      drawHeadgear(ctx, styleId, role, C, accent, accentLight);
    }
    ctx.restore();
  }

  function drawGirlEye(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.fillStyle = '#fffaff';
    ellipse(ctx, x, y, rx, ry, 0); ctx.fill();
    ctx.strokeStyle = '#7a3b6a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#48215e';
    ellipse(ctx, x + 1, y + 0.5, rx * 0.55, ry * 0.66, 0); ctx.fill();
    ctx.fillStyle = '#ff71b0';
    ellipse(ctx, x + 2, y - 0.5, rx * 0.28, ry * 0.38, 0); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + 2.7, y - ry * 0.35, rx * 0.23, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawHeadgear(ctx, styleId, role, C, accent, accentLight) {
    ctx.save();
    if (styleId === 'maedchen') {
      // Rollenspezifische Kopfbedeckung.
      if (role === 0) {
        ctx.fillStyle = '#ffb4d8';
        ctx.beginPath(); ctx.ellipse(-8, -82, 4.5, 11, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1.4; ctx.stroke();
      } else if (role === 1) {
        ctx.fillStyle = '#fff4b0';
        star(ctx, 4, -86, 7, 5, 3); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1; ctx.stroke();
      } else if (role === 2) {
        ctx.fillStyle = '#ffd3ea';
        roundRect(ctx, -14, -80, 30, 5, 3); ctx.fill();
        ctx.fillStyle = '#a8e6c9';
        ellipse(ctx, 5, -86, 6, 3, 0); ctx.fill();
        ctx.fillStyle = '#ff8dbb';
        ellipse(ctx, 5, -87, 2.5, 1.5, 0); ctx.fill();
      } else {
        ctx.fillStyle = '#fff4b0';
        star(ctx, 4, -87, 6, 5, 2.6); ctx.fill();
      }
    } else if (styleId === 'buben') {
      // Helmkamm, Spikes oder Cyber-Auge.
      ctx.fillStyle = C.metalDark;
      ctx.strokeStyle = '#080909'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-13, -78); ctx.quadraticCurveTo(2, -92, 19, -78); ctx.lineTo(15, -73);
      ctx.quadraticCurveTo(2, -85, -10, -73); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (role === 0) {
        ctx.fillStyle = '#a5352f';
        for (var i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(-7 + i * 7, -81); ctx.lineTo(-4 + i * 7, -91); ctx.lineTo(-1 + i * 7, -81);
          ctx.closePath(); ctx.fill();
        }
      } else if (role === 2) {
        ctx.fillStyle = '#66706c';
        roundRect(ctx, -18, -78, 9, 8, 2); ctx.fill();
        ctx.strokeStyle = '#e3c16d'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-16, -80); ctx.lineTo(-11, -72); ctx.stroke();
      } else if (role === 3) {
        ctx.strokeStyle = '#ff4a33'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(15, -70, 5, -0.7, 1.8); ctx.stroke();
        ctx.fillStyle = '#ff4a33';
        ctx.beginPath(); ctx.arc(17, -70, 1.7, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Feldhelm / Baskenmuetze / Barett je nach Rolle.
      ctx.fillStyle = role === 2 ? '#b29a5c' : C.metal;
      ctx.strokeStyle = C.outline; ctx.lineWidth = 2;
      if (role === 0) {
        ctx.beginPath();
        ctx.ellipse(1, -78, 18, 9, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(19, -77); ctx.lineTo(-17, -77); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#536258'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-13, -78); ctx.lineTo(15, -78); ctx.stroke();
      } else if (role === 1) {
        ctx.beginPath();
        ctx.ellipse(1, -77, 19, 10, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(20, -75); ctx.lineTo(-18, -75); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.metalDark;
        ctx.fillRect(-16, -77, 32, 4);
      } else if (role === 2) {
        ctx.fillStyle = '#b29a5c';
        ctx.beginPath();
        ctx.ellipse(2, -79, 17, 8, -0.08, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.stroke();
        ctx.fillStyle = '#8f7645';
        ctx.fillRect(14, -80, 10, 2);
      } else {
        ctx.fillStyle = '#5c4836';
        ctx.beginPath();
        ctx.ellipse(-2, -80, 15, 8, -0.12, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(-10, -82, 8, 3);
      }
      // Rollenspezifische Gesichts- und Kopfdetails.
      if (role === 0) {
        ctx.fillStyle = '#d8e4d3';
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(8, -82, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(16, -80, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#40665a';
        ctx.beginPath(); ctx.arc(9, -82, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(16.5, -80, 1.9, 0, Math.PI * 2); ctx.fill();
      } else if (role === 2) {
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath(); ctx.arc(15, -82, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,236,150,.35)';
        ctx.beginPath(); ctx.arc(15, -82, 7, 0, Math.PI * 2); ctx.fill();
      } else if (role === 3) {
        ctx.strokeStyle = '#d3b36e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(18, -66, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(150,220,255,.22)';
        ctx.beginPath(); ctx.arc(18, -66, 4.2, 0, Math.PI * 2); ctx.fill();
      }
      // Schmales teamfarbenes Helmband, darunter bleibt die Rollenform sichtbar.
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(1, -78.5, 17, 7.5, 0, Math.PI + 0.2, Math.PI * 2 - 0.2);
      ctx.stroke();
      ctx.restore();
      // Rolle: Kopfhoerer/Antenne.
      if (role === 0 || role === 3) {
        ctx.strokeStyle = '#69766b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-11, -68, 7, 1.6, 4.4); ctx.stroke();
        ctx.fillStyle = '#3e4d3f';
        ctx.beginPath(); ctx.arc(-15, -67, 2.3, 0, Math.PI * 2); ctx.fill();
        if (role === 0) {
          ctx.strokeStyle = '#9aa797'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(-14, -74); ctx.lineTo(-20, -88); ctx.stroke();
          ctx.fillStyle = '#ffcf57'; ctx.beginPath(); ctx.arc(-20, -89, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawTeamIdentity(ctx, styleId, role, C, accent, accentLight, accentDark) {
    ctx.save();
    ctx.lineJoin = 'round';
    if (styleId === 'normal') {
      // Teamfarbenes Halstuch und ein kleines Rollenabzeichen.
      ctx.fillStyle = accent;
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, -49);
      ctx.quadraticCurveTo(-2, -43, 15, -49);
      ctx.lineTo(11, -44);
      ctx.quadraticCurveTo(0, -39, -11, -44);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-11, -46);
      ctx.lineTo(-21, -40);
      ctx.lineTo(-9, -41);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentLight;
      ctx.fillRect(-5, -46, 9, 1.7);
      // Rollenabzeichen auf der Weste.
      ctx.fillStyle = role === 2 ? '#f2d36e' : accentLight;
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 1.3;
      if (role === 1) {
        // Schwere Schulterplatte.
        ctx.fillStyle = C.metalDark;
        roundRect(ctx, -23, -45, 12, 11, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(-20, -42, 7, 2);
        ctx.fillStyle = accentLight;
        ctx.beginPath(); ctx.moveTo(8, -37); ctx.lineTo(13, -30); ctx.lineTo(8, -24); ctx.lineTo(3, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (role === 0) {
        ctx.beginPath(); ctx.moveTo(9, -37); ctx.lineTo(2, -31); ctx.lineTo(7, -30); ctx.lineTo(4, -23); ctx.lineTo(14, -31); ctx.lineTo(9, -31); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (role === 2) {
        ctx.beginPath(); ctx.arc(9, -32, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(6, -35); ctx.lineTo(12, -29); ctx.stroke();
      } else {
        star(ctx, 9, -31, 5, 6, 2.1); ctx.fill(); ctx.stroke();
      }
    } else if (styleId === 'buben') {
      // Warmer Teamstreifen auf der Schulter und eine Kerbe im Helm.
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-17, -43, 5, 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = accentLight;
      ctx.fillRect(-16, -41, 2, 7);
      ctx.strokeStyle = '#080808';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(3, -31); ctx.lineTo(9, -26); ctx.lineTo(15, -31);
      ctx.stroke();
      ctx.fillStyle = role === 2 ? '#d8c16b' : accentLight;
      ctx.beginPath(); ctx.arc(9, -31, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // Pastellschleife und ein Glitzerstern als Teamzeichen.
      ctx.fillStyle = accent;
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-2, -46); ctx.lineTo(-12, -51); ctx.lineTo(-10, -41); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(9, -52); ctx.lineTo(9, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accentLight;
      ctx.beginPath(); ctx.arc(0, -46, 2.2, 0, Math.PI * 2); ctx.fill();
      star(ctx, 9, -31, role === 1 ? 5.5 : 4.2, 5, 1.8); ctx.fill();
    }
    ctx.restore();
  }

  function drawArm(ctx, styleId, C, accent, f, heavy) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = heavy ? 9 : 7;
    ctx.beginPath();
    ctx.moveTo(8, -38);
    ctx.quadraticCurveTo(17, -34, 20, -26);
    ctx.stroke();
    ctx.strokeStyle = styleId === 'buben' ? C.metalDark : (styleId === 'maedchen' ? C.skin : C.skinDark);
    ctx.lineWidth = heavy ? 5.5 : 4;
    ctx.beginPath();
    ctx.moveTo(8, -38);
    ctx.quadraticCurveTo(17, -34, 20, -26);
    ctx.stroke();
    ctx.fillStyle = C.skin;
    ctx.beginPath(); ctx.arc(20, -26, 3.8, 0, Math.PI * 2); ctx.fill();
    // Teamfarbenes Armband direkt vor der Hand.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(16.5, -29.5, 4.4, -0.2, 1.55); ctx.stroke();
    ctx.restore();
  }

  function drawFighter(ctx, f, game, t) {
    if (!f) return;
    var styleId = game ? game.style : (f._style || 'normal');
    var role = roleOf(f);
    var dir = f.facing ? f.facing() : 1;
    var body = getBody(styleId, role, f, dir);
    var C = baseStyle(styleId);
    ctx.save();
    ctx.translate(f.x, f.y);
    if (!f.alive) {
      var p = Math.min(1, (f.deathTime || 0) / 0.85);
      ctx.globalAlpha = 1 - p * 0.9;
      ctx.rotate(p * dir * 0.55);
      ctx.translate(0, -p * 10);
    }
    var bob = f.grounded ? Math.sin(t * 4 + f.x * 0.04) * 0.9 : 0;
    ctx.translate(0, bob);
    // Bodenschatten.
    ctx.save();
    ctx.globalAlpha = f.alive ? 0.25 : 0.1;
    ctx.fillStyle = '#0d160d';
    ctx.beginPath();
    ctx.ellipse(0, 1, 23, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(body, -100, -145);
    // Dynamischer Schussarm und Waffe.
    if (f.alive || (f.deathTime || 0) < 0.35) drawWeaponAt(ctx, f, styleId, t);
    ctx.restore();
  }

  function drawWeaponAt(ctx, f, styleId, t) {
    var rad = f.angle * Math.PI / 180;
    var dir = f.facing ? f.facing() : 1;
    var sx = dir * 8;
    var sy = -39;
    var gx = dir * 7;
    var gy = -44;
    // Arm vom Koerper zur Waffe.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = baseStyle(styleId).outline;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    ctx.strokeStyle = styleId === 'buben' ? baseStyle(styleId).metalDark : (styleId === 'maedchen' ? baseStyle(styleId).skin : baseStyle(styleId).skinDark);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(gx, gy);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(-rad);
    drawWeaponShape(ctx, f.weaponId || 'bazooka', styleId, 1.16, t);
    ctx.restore();
  }

  function weaponPalette(styleId) {
    if (styleId === 'maedchen') return {
      body: '#ff9dcb', light: '#fff0a8', dark: '#c45191', metal: '#c2a3ff',
      outline: '#74345f', highlight: '#fff9fc', spark: '#fff2a0'
    };
    if (styleId === 'buben') return {
      body: '#4b5151', light: '#b8c0b3', dark: '#151819', metal: '#8a3a32',
      outline: '#070808', highlight: '#d4d8c9', spark: '#ff5a35'
    };
    return {
      body: '#7e9167', light: '#e6efd0', dark: '#2f4634', metal: '#c0a86d',
      outline: '#142a17', highlight: '#f7fbdf', spark: '#ffc84f'
    };
  }

  function drawWeaponShape(ctx, id, styleId, scale, t) {
    var C = weaponPalette(styleId);
    ctx.save();
    ctx.scale(scale || 1, scale || 1);
    ctx.lineJoin = 'round';
    if (id === 'grenade') {
      // handgehaltene Granate / Herz
      ctx.fillStyle = C.body;
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 1.5;
      if (styleId === 'maedchen') {
        heart(ctx, 3, -1, 7); ctx.fill(); ctx.stroke();
      } else {
        ellipse(ctx, 3, -1, 6.5, 7, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.light;
        ctx.fillRect(-0.5, -8, 4, 4);
      }
      ctx.strokeStyle = C.light; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(5, -8); ctx.quadraticCurveTo(10, -14, 7, -17); ctx.stroke();
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.arc(7, -18, 1.6 + Math.sin(t * 10) * 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'bazooka') {
      ctx.fillStyle = C.body;
      roundRect(ctx, -8, -3, 34, 8, 3); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.fillRect(2, -2.5, 11, 2.5);
      ctx.fillStyle = C.metal;
      ctx.fillRect(19, -5, 6, 12);
      ctx.fillStyle = C.dark;
      ctx.beginPath(); ctx.moveTo(25, -5); ctx.lineTo(34, -2); ctx.lineTo(34, 2); ctx.lineTo(25, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.fillRect(7, -6, 4, 3);
      ctx.fillStyle = C.dark;
      roundRect(ctx, 1, 3, 6, 8, 2); ctx.fill();
    } else if (id === 'cluster') {
      ctx.fillStyle = C.dark;
      roundRect(ctx, -7, -5, 25, 12, 5); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.6; ctx.stroke();
      for (var c = 0; c < 3; c++) {
        ctx.fillStyle = c === 1 ? C.light : C.body;
        roundRect(ctx, 1 + c * 6, -7, 5, 5, 2); ctx.fill();
      }
      ctx.fillStyle = C.metal;
      roundRect(ctx, -6, 4, 8, 8, 2); ctx.fill();
    } else if (id === 'rocket') {
      ctx.fillStyle = C.body;
      roundRect(ctx, -10, -4, 37, 8, 3); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.metal;
      ctx.fillRect(18, -6, 5, 12);
      ctx.fillStyle = C.light;
      ctx.beginPath(); ctx.moveTo(27, -5); ctx.lineTo(38, 0); ctx.lineTo(27, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.stroke();
      ctx.fillStyle = C.dark;
      roundRect(ctx, 2, -9, 9, 4, 2); ctx.fill();
      ctx.strokeStyle = C.light; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(7, -5); ctx.lineTo(7, 5); ctx.stroke();
    } else if (id === 'dynamite') {
      ctx.rotate(-0.2);
      for (var d = 0; d < 3; d++) {
        ctx.fillStyle = d === 1 ? C.dark : C.body;
        roundRect(ctx, -5 + d * 4, -10, 6, 23, 2); ctx.fill();
        ctx.strokeStyle = C.outline; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.light;
        ctx.fillRect(-4 + d * 4, -8, 2, 5);
      }
      ctx.strokeStyle = '#6d4a2a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(5, -16, 8, -12); ctx.stroke();
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.arc(8, -12, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'airstrike') {
      ctx.fillStyle = C.dark;
      roundRect(ctx, -6, -8, 18, 15, 3); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.fillRect(0, -5, 7, 4);
      ctx.strokeStyle = C.light; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(1, -8); ctx.lineTo(1, -20); ctx.stroke();
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.arc(1, -20, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.metal;
      ctx.beginPath(); ctx.arc(-3, 3, 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'mine') {
      ctx.fillStyle = C.dark;
      ellipse(ctx, 3, 0, 9, 5, 0); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = C.body;
      ellipse(ctx, 3, -3, 7, 4.5, 0); ctx.fill();
      ctx.strokeStyle = C.spark; ctx.lineWidth = 1.2;
      for (var m = 0; m < 5; m++) {
        var a = m * Math.PI * 2 / 5;
        ctx.beginPath(); ctx.moveTo(3 + Math.cos(a) * 4, -3 + Math.sin(a) * 3); ctx.lineTo(3 + Math.cos(a) * 8, -3 + Math.sin(a) * 6); ctx.stroke();
      }
    } else if (id === 'boomerang') {
      ctx.strokeStyle = C.body; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, 8); ctx.quadraticCurveTo(8, -7, 22, -3); ctx.stroke();
      ctx.strokeStyle = C.light; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-2, 7); ctx.quadraticCurveTo(10, -5, 20, -2); ctx.stroke();
      ctx.fillStyle = C.dark;
      ctx.beginPath(); ctx.arc(21, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = C.body;
      roundRect(ctx, -8, -3, 28, 7, 3); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.fillRect(1, -2, 10, 2);
    }
    // Handschuh am Griff.
    ctx.fillStyle = C.outline;
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = styleId === 'maedchen' ? '#fff0f7' : (styleId === 'buben' ? '#2f3330' : '#786044');
    ctx.beginPath(); ctx.arc(0, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Portraits und Waffen-Icons fuer HUD
  // ---------------------------------------------------------------------

  function getPortrait(styleId, role, f) {
    var key = [styleId, role, f.color, f.colorLight, f.colorDark].join('|');
    if (portraitCache[key]) return portraitCache[key];
    var c = makeCanvas(96, 96);
    var ctx = c.getContext('2d');
    var C = baseStyle(styleId);
    var bg = ctx.createLinearGradient(0, 0, 96, 96);
    if (styleId === 'maedchen') { bg.addColorStop(0, '#fff2fa'); bg.addColorStop(1, '#efc6e2'); }
    else if (styleId === 'buben') { bg.addColorStop(0, '#2a2020'); bg.addColorStop(1, '#0b0a0b'); }
    else { bg.addColorStop(0, '#e7f2cf'); bg.addColorStop(1, '#a7c98b'); }
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, 96, 96, 18); ctx.fill();
    ctx.strokeStyle = f.color || C.outline;
    ctx.lineWidth = 3;
    roundRect(ctx, 2, 2, 92, 92, 16); ctx.stroke();
    var body = getBody(styleId, role, f, 1);
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, 4, 4, 88, 88, 14);
    ctx.clip();
    ctx.drawImage(body, 40, 22, 108, 86, 0, -2, 96, 76);
    ctx.restore();
    portraitCache[key] = c;
    return c;
  }

  function paintPortrait(canvas, styleId, role, f) {
    if (!canvas) return;
    var src = getPortrait(styleId, role, f);
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  }

  function getWeaponIcon(styleId, weaponId) {
    var key = styleId + '|' + weaponId;
    if (iconCache[key]) return iconCache[key];
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    var C = weaponPalette(styleId);
    ctx.save();
    ctx.translate(8, 39);
    ctx.scale(1.35, 1.35);
    ctx.rotate(-0.18);
    drawWeaponShape(ctx, weaponId, styleId, 1, 1);
    ctx.restore();
    iconCache[key] = c;
    return c;
  }

  function paintWeaponIcon(canvas, styleId, weaponId) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(getWeaponIcon(styleId, weaponId), 0, 0, canvas.width, canvas.height);
  }

  // ---------------------------------------------------------------------
  // Projektile, Minen, Ladungen
  // ---------------------------------------------------------------------

  function drawProjectile(ctx, p, styleId, t) {
    var C = weaponPalette(styleId);
    var C2 = baseStyle(styleId);
    var ang = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    // Schweif wird vom Renderer gezeichnet; hier nur der Koerper.
    if (p.weaponId === 'grenade') {
      ctx.fillStyle = styleId === 'maedchen' ? '#ff91c6' : (styleId === 'buben' ? '#454a47' : '#586c38');
      ctx.strokeStyle = C2.outline; ctx.lineWidth = 1.6;
      if (styleId === 'maedchen') { heart(ctx, 0, 0, 8); ctx.fill(); ctx.stroke(); }
      else { ellipse(ctx, 0, 0, 7, 7, 0); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = C.light;
      ctx.fillRect(-1, -9, 3, 3);
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.arc(2 + Math.sin(t * 12), -11, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (p.weaponId === 'cluster') {
      ctx.fillStyle = C.dark;
      roundRect(ctx, -9, -5, 17, 10, 4); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = C.light;
      roundRect(ctx, -4, -3, 5, 6, 2); ctx.fill();
      ctx.strokeStyle = C.spark; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
    } else if (p.weaponId === 'rocket') {
      ctx.fillStyle = C.body;
      roundRect(ctx, -12, -5, 25, 10, 3); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.beginPath(); ctx.moveTo(13, -5); ctx.lineTo(22, 0); ctx.lineTo(13, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.stroke();
      ctx.fillStyle = C.dark;
      roundRect(ctx, -10, -8, 6, 4, 1); ctx.fill();
      roundRect(ctx, -10, 4, 6, 4, 1); ctx.fill();
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-22 - Math.sin(t * 30) * 3, 0); ctx.lineTo(-12, 3); ctx.closePath(); ctx.fill();
    } else if (p.weaponId === 'boomerang') {
      ctx.rotate(p.spin || 0);
      ctx.strokeStyle = styleId === 'maedchen' ? '#ff75b2' : (styleId === 'buben' ? '#b5443e' : '#e0ae55');
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, 9); ctx.quadraticCurveTo(3, -11, 17, -4); ctx.stroke();
      ctx.strokeStyle = C.light; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-7, 7); ctx.quadraticCurveTo(4, -8, 15, -3); ctx.stroke();
    } else if (p.weaponId === 'airstrike') {
      ctx.fillStyle = styleId === 'buben' ? '#555b58' : C.body;
      ellipse(ctx, 0, 0, 5, 10, 0); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = C.light;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(3, -4); ctx.lineTo(-3, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.metal; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.stroke();
    } else {
      // Bazooka und unbekannte Projektile.
      ctx.fillStyle = C.body;
      roundRect(ctx, -9, -3, 18, 6, 2); ctx.fill();
      ctx.fillStyle = styleId === 'maedchen' ? '#fff0a8' : (styleId === 'buben' ? '#b56c4b' : '#c7d4b4');
      ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(17, 0); ctx.lineTo(9, 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = C.spark;
      ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(-17 - Math.sin(t * 20) * 2, 0); ctx.lineTo(-9, 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawMine(ctx, m, styleId, t) {
    var C = baseStyle(styleId);
    var p = weaponPalette(styleId);
    ctx.save();
    ctx.translate(m.x, m.y - 4);
    if (styleId === 'maedchen') {
      ctx.fillStyle = '#ff9acb';
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.6;
      ellipse(ctx, 0, 2, 14, 7, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe1ef';
      ellipse(ctx, 0, -4, 8, 7, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.light;
      heart(ctx, 0, -3, 4); ctx.fill();
      ctx.strokeStyle = '#c26da0'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(3, -10); ctx.lineTo(8, -16); ctx.stroke();
    } else if (styleId === 'buben') {
      ctx.fillStyle = '#141719';
      ellipse(ctx, 0, 3, 15, 7, 0); ctx.fill();
      ctx.fillStyle = '#5b6360';
      ellipse(ctx, 0, -3, 9, 5, 0); ctx.fill();
      ctx.strokeStyle = '#a5352f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(7, -3); ctx.stroke();
      ctx.fillStyle = '#292e2c';
      for (var i = 0; i < 5; i++) {
        var a = i * Math.PI * 2 / 5;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 9, -3 + Math.sin(a) * 6, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      if (Math.sin(t * 12 + m.x) > 0.2) {
        ctx.fillStyle = '#ff4a31';
        ctx.beginPath(); ctx.arc(0, -5, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#4d563b';
      ellipse(ctx, 0, 3, 14, 7, 0); ctx.fill();
      ctx.fillStyle = '#8fa66b';
      ellipse(ctx, 0, -3, 8, 5, 0); ctx.fill();
      ctx.fillStyle = '#fee260';
      ctx.beginPath(); ctx.arc(0, -3, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3e4b2c'; ctx.lineWidth = 1.4;
      for (var s = 0; s < 4; s++) {
        ctx.beginPath(); ctx.moveTo(Math.cos(s * 1.57) * 5, -3 + Math.sin(s * 1.57) * 3); ctx.lineTo(Math.cos(s * 1.57) * 10, -3 + Math.sin(s * 1.57) * 6); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHazard(ctx, h, styleId, t) {
    var C = baseStyle(styleId);
    var p = weaponPalette(styleId);
    ctx.save();
    ctx.translate(h.x, h.y);
    if (styleId === 'maedchen') {
      ctx.fillStyle = '#ff9acb';
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.5;
      roundRect(ctx, -12, -18, 24, 16, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.light;
      star(ctx, 0, -10, 5, 5, 2.2); ctx.fill();
      ctx.strokeStyle = '#d66da2'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(3, -18); ctx.quadraticCurveTo(9, -23, 6, -27); ctx.stroke();
    } else if (styleId === 'buben') {
      ctx.fillStyle = '#242827';
      ctx.strokeStyle = '#080909'; ctx.lineWidth = 1.5;
      roundRect(ctx, -12, -17, 24, 15, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8b3c30';
      ctx.fillRect(-9, -14, 18, 3);
      ctx.fillStyle = p.light;
      for (var s = 0; s < 3; s++) ctx.fillRect(-8 + s * 7, -10, 2, 5);
      ctx.strokeStyle = '#d2b36d'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(6, -23, 4, -27); ctx.stroke();
    } else {
      ctx.fillStyle = '#a93627';
      ctx.strokeStyle = C.outline; ctx.lineWidth = 1.4;
      roundRect(ctx, -12, -17, 24, 15, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2d05a';
      ctx.fillRect(-9, -13, 18, 3);
      ctx.fillStyle = '#2b271e';
      ctx.fillRect(-2, -19, 4, 4);
      ctx.strokeStyle = '#e6d59d'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(5, -23, 2, -27); ctx.stroke();
    }
    if (Math.sin(t * 16 + h.x) > 0.15) {
      ctx.fillStyle = p.spark;
      ctx.beginPath(); ctx.arc(2, -19, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Explosionen und Partikel
  // ---------------------------------------------------------------------

  function fireball(styleId) {
    if (fireballCache[styleId]) return fireballCache[styleId];
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
    if (styleId === 'maedchen') {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.15, 'rgba(255,244,252,.98)');
      g.addColorStop(0.32, 'rgba(255,184,224,.9)');
      g.addColorStop(0.6, 'rgba(255,113,184,.62)');
      g.addColorStop(0.82, 'rgba(166,105,226,.22)');
      g.addColorStop(1, 'rgba(150,90,220,0)');
    } else if (styleId === 'buben') {
      g.addColorStop(0, 'rgba(255,244,201,1)');
      g.addColorStop(0.12, 'rgba(255,207,100,.98)');
      g.addColorStop(0.3, 'rgba(255,101,38,.9)');
      g.addColorStop(0.56, 'rgba(180,32,24,.72)');
      g.addColorStop(0.78, 'rgba(42,15,15,.42)');
      g.addColorStop(1, 'rgba(17,8,9,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,244,1)');
      g.addColorStop(0.15, 'rgba(255,249,184,.98)');
      g.addColorStop(0.3, 'rgba(255,205,73,.94)');
      g.addColorStop(0.56, 'rgba(255,112,35,.68)');
      g.addColorStop(0.8, 'rgba(132,44,19,.28)');
      g.addColorStop(1, 'rgba(66,22,12,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Ein paar asymmetrische Feuerzungen.
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 10; i++) {
      var a = i * Math.PI * 2 / 10 + 0.3;
      var d = 42 + (i % 3) * 16;
      var x = 128 + Math.cos(a) * d;
      var y = 128 + Math.sin(a) * d * 0.7;
      var rg = ctx.createRadialGradient(x, y, 1, x, y, 44);
      rg.addColorStop(0, styleId === 'maedchen' ? 'rgba(255,232,248,.6)' : 'rgba(255,232,155,.55)');
      rg.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
    }
    fireballCache[styleId] = c;
    return c;
  }

  function smokeSprite(styleId) {
    if (smokeCache[styleId]) return smokeCache[styleId];
    var c = makeCanvas(96, 96);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(48, 48, 2, 48, 48, 46);
    if (styleId === 'maedchen') {
      g.addColorStop(0, 'rgba(255,240,249,.75)');
      g.addColorStop(0.55, 'rgba(255,186,222,.42)');
      g.addColorStop(1, 'rgba(220,160,220,0)');
    } else if (styleId === 'buben') {
      g.addColorStop(0, 'rgba(94,88,82,.7)');
      g.addColorStop(0.5, 'rgba(37,32,31,.45)');
      g.addColorStop(1, 'rgba(10,9,9,0)');
    } else {
      g.addColorStop(0, 'rgba(255,249,224,.72)');
      g.addColorStop(0.5, 'rgba(170,151,119,.42)');
      g.addColorStop(1, 'rgba(100,82,64,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    smokeCache[styleId] = c;
    return c;
  }

  function drawExplosion(ctx, e, styleId, t) {
    var p = Math.min(1, e.age / e.duration);
    var ease = 1 - Math.pow(1 - p, 3);
    var r = e.radius * (0.4 + ease * 0.84);
    var alpha = 1 - p;
    var img = fireball(styleId);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Kernblitz: hell, aber nur fuer den ersten Wimpernschlag.
    var flash = Math.max(0, 1 - p * 4.4);
    if (flash > 0) {
      ctx.globalAlpha = flash * 0.5;
      ctx.fillStyle = styleId === 'maedchen' ? '#fff8ff' : '#fff8cf';
      ctx.beginPath();
      star(ctx, e.x, e.y, r * 0.8, 8, r * 0.24);
      ctx.fill();
    }
    ctx.globalAlpha = Math.max(0, alpha * 0.82);
    ctx.drawImage(img, e.x - r * 1.15, e.y - r * 1.15, r * 2.3, r * 2.3);
    // Druckwelle.
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0, alpha * 0.55);
    ctx.strokeStyle = styleId === 'buben' ? '#2b1512' : (styleId === 'maedchen' ? '#fff2b2' : '#fff2b0');
    ctx.lineWidth = Math.max(1, 3 * alpha);
    ctx.beginPath(); ctx.ellipse(e.x, e.y + r * 0.32, r * 0.95, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = Math.max(0, alpha * 0.34);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.88, 0, Math.PI * 2); ctx.stroke();
    if (styleId === 'maedchen') {
      for (var i = 0; i < 6; i++) {
        var a = i * Math.PI * 2 / 6 + p * 2;
        ctx.globalAlpha = Math.max(0, alpha * 0.7);
        ctx.fillStyle = i % 2 ? '#fff4b0' : '#ff9dce';
        heart(ctx, e.x + Math.cos(a) * r * 0.72, e.y + Math.sin(a) * r * 0.55, 4 + (i % 3) * 2);
        ctx.fill();
      }
    } else if (styleId === 'buben') {
      ctx.globalAlpha = Math.max(0, alpha * 0.45);
      ctx.fillStyle = '#0e0b0b';
      for (var s = 0; s < 5; s++) {
        var sa = s * 1.3 + p;
        ctx.beginPath();
        ctx.ellipse(e.x + Math.cos(sa) * r * 0.7, e.y + Math.sin(sa) * r * 0.45, r * 0.32, r * 0.18, sa, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawParticle(ctx, p, styleId) {
    var C = baseStyle(styleId);
    var life = Math.max(0, Math.min(1, p.life / p.maxLife)) * p.alpha;
    if (life <= 0) return;
    if (p.kind === 'text') {
      ctx.save();
      ctx.globalAlpha = life;
      ctx.font = styleId === 'maedchen' ? '800 20px "Trebuchet MS", sans-serif' : '900 20px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = styleId === 'buben' ? 'rgba(0,0,0,.9)' : (styleId === 'maedchen' ? 'rgba(105,38,84,.7)' : 'rgba(16,38,18,.8)');
      ctx.lineWidth = 5;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = life;
    if (p.kind === 'smoke') {
      var size = p.size * (1.25 - (p.life / p.maxLife) * 0.25);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(smokeSprite(styleId), p.x - size * 1.5, p.y - size * 1.5, size * 3, size * 3);
    } else if (p.kind === 'impact') {
      // Trefferblitz: Ring + Strahlen, bewusst kurz und gut lesbar.
      var r = p.size * (1.5 - life);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = p.color;
      for (var k = 0; k < 6; k++) {
        var a = k * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.4, p.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(p.x + Math.cos(a) * r * 1.1, p.y + Math.sin(a) * r * 1.1);
        ctx.lineTo(p.x + Math.cos(a + 0.12) * r * 0.4, p.y + Math.sin(a + 0.12) * r * 0.4);
        ctx.fill();
      }
    } else if (p.kind === 'heart') {
      ctx.fillStyle = p.color;
      heart(ctx, p.x, p.y, p.size * 1.8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(p.x - p.size * 0.7, p.y - p.size * 0.7, p.size * 0.33, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'star') {
      ctx.fillStyle = p.color;
      star(ctx, p.x, p.y, p.size * 1.8, 5, p.size * 0.6); ctx.fill();
    } else if (p.kind === 'blood') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.7, p.size * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath(); ctx.arc(-p.size * 0.9, p.size * 0.8, p.size * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'debris') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-p.size, -p.size * 0.4);
      ctx.lineTo(p.size * 0.6, -p.size);
      ctx.lineTo(p.size, p.size * 0.5);
      ctx.lineTo(-p.size * 0.5, p.size);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // Funken mit kleinem Schweif.
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.6, p.size * 0.7), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = life * 0.4;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
    }
    ctx.restore();
  }

  function drawAim(ctx, points, styleId) {
    if (!points || points.length < 2) return;
    var C = styleId === 'maedchen' ? { line: 'rgba(255,139,196,.55)', dot: '#ff8bc4', end: '#fff3ae' }
      : (styleId === 'buben' ? { line: 'rgba(255,64,49,.42)', dot: '#ff5b47', end: '#ffd39a' }
        : { line: 'rgba(218,255,157,.48)', dot: '#d8ff9c', end: '#fff3ae' });
    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 1; i < points.length; i++) {
      if (i % 3 !== 0 && i !== points.length - 1) continue;
      var p = points[i];
      ctx.globalAlpha = 0.45 + (i / points.length) * 0.35;
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1.1;
      ctx.setLineDash(styleId === 'buben' ? [3, 6] : [2, 8]);
      ctx.beginPath();
      ctx.moveTo(points[i - 1].x, points[i - 1].y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.dot;
      ctx.beginPath(); ctx.arc(p.x, p.y, i === points.length - 1 ? 3.2 : 1.7, 0, Math.PI * 2); ctx.fill();
    }
    var end = points[points.length - 1];
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = C.end;
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(end.x, end.y, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x - 14, end.y); ctx.lineTo(end.x - 5, end.y);
    ctx.moveTo(end.x + 5, end.y); ctx.lineTo(end.x + 14, end.y);
    ctx.moveTo(end.x, end.y - 14); ctx.lineTo(end.x, end.y - 5);
    ctx.moveTo(end.x, end.y + 5); ctx.lineTo(end.x, end.y + 14);
    ctx.stroke();
    ctx.fillStyle = C.end;
    if (styleId === 'maedchen') { heart(ctx, end.x, end.y - 18, 5); ctx.fill(); }
    else if (styleId === 'buben') { star(ctx, end.x, end.y - 18, 4, 4, 2); ctx.fill(); }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Vorschau
  // ---------------------------------------------------------------------

  function previewTerrain(styleId) {
    if (!previewTerrainCache[styleId] && GW.Terrain) {
      var terrain = new GW.Terrain('huegel', 7421, styleId);
      previewTerrainCache[styleId] = terrain.canvas;
    }
    return previewTerrainCache[styleId] || null;
  }

  GW.Art = {
    loadBackgrounds: loadBackgrounds,
    drawBackground: drawBackground,
    drawFighter: drawFighter,
    drawProjectile: drawProjectile,
    drawMine: drawMine,
    drawHazard: drawHazard,
    drawExplosion: drawExplosion,
    drawParticle: drawParticle,
    drawAim: drawAim,
    drawWeaponShape: drawWeaponShape,
    drawPortrait: paintPortrait,
    drawWeaponIcon: paintWeaponIcon,
    previewTerrain: previewTerrain,
    roleOf: roleOf,
    roleName: roleName,
    roleShort: roleShort,
    getPortrait: getPortrait,
    getWeaponIcon: getWeaponIcon,
    fireball: fireball,
    baseStyle: baseStyle,
    weaponPalette: weaponPalette,
    images: backgrounds
  };

  loadBackgrounds();
})();
