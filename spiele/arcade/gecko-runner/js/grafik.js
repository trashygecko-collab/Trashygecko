/* ===========================================================================
   GECKO RUNNER – Grafik (eigene Canvas-2D-Zeichnung, keine fremden Assets)
   ---------------------------------------------------------------------------
   Fenster.TGGeckoRunnerGrafik ist nur für spiel.js da und wird dort sofort
   wieder gelöscht. Enthält: Biome (Wald, Wüste, Dschungel, Eis), Parallax-
   Hintergründe, Boden, Hindernisse, Münzen, Partikel und die Gecko-Figur.
   ========================================================================= */
(function () {
  "use strict";

  var W = 960, H = 540, BODEN = 438;

  var BIOME = [
    { name: "Wald", himmel: ["#73bfe4", "#c9eee7", "#ffe6b0"], sonne: "#fff1b8", sonnenX: 760, sonnenY: 112,
      fern: "#5c9d8c", fern2: "#7bb79e", mittel: "#2f6e52", mittel2: "#3f8460", nah: "#22533e",
      boden: ["#7fbf5e", "#3c6b45", "#4e3a2a"], bodenKante: "#a9df7b", text: "#e9ffe2", wetter: "blatt" },
    { name: "Wüste", himmel: ["#ffb168", "#ffd998", "#fff0c8"], sonne: "#fff7d6", sonnenX: 700, sonnenY: 138,
      fern: "#c9825b", fern2: "#df9c6d", mittel: "#b86645", mittel2: "#cf7f52", nah: "#9b5338",
      boden: ["#f0c47a", "#c98d4f", "#8f5f3c"], bodenKante: "#ffe3a4", text: "#fff6df", wetter: "sand" },
    { name: "Dschungel", himmel: ["#2f8e8b", "#7bcbb0", "#d6f4c6"], sonne: "#f6ffc8", sonnenX: 800, sonnenY: 96,
      fern: "#256b66", fern2: "#37877a", mittel: "#1c5b45", mittel2: "#287a55", nah: "#123f33",
      boden: ["#4f9a58", "#315d3e", "#3b2e22"], bodenKante: "#8fdc7e", text: "#e6ffe9", wetter: "gluehwuermchen" },
    { name: "Eis", himmel: ["#5e96d0", "#b6e0fb", "#f3fbff"], sonne: "#ffffff", sonnenX: 770, sonnenY: 108,
      fern: "#7ba7ce", fern2: "#a5cbe8", mittel: "#5f8fbc", mittel2: "#86b5da", nah: "#4a78a6",
      boden: ["#f4fbff", "#a8d3ec", "#6f9dc0"], bodenKante: "#ffffff", text: "#f2fbff", wetter: "schnee" }
  ];

  var BIOME_STRECKE = 1200, BIOME_UEBERGANG = 240, BIOME_BLOCK = BIOME_STRECKE + BIOME_UEBERGANG;

  function farbMisch(a, b, t) {
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    function zahlAus(s, i) { return parseInt(s.slice(i, i + 2), 16); }
    var r = Math.round(zahlAus(a, 1) + (zahlAus(b, 1) - zahlAus(a, 1)) * t);
    var g = Math.round(zahlAus(a, 3) + (zahlAus(b, 3) - zahlAus(a, 3)) * t);
    var bl = Math.round(zahlAus(a, 5) + (zahlAus(b, 5) - zahlAus(a, 5)) * t);
    return "rgb(" + r + "," + g + "," + bl + ")";
  }

  // Stabile Zufallszahl aus einem Index (Gelände bleibt an seinem Platz).
  function zahl(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function biomeInfo(meter) {
    meter = Math.max(0, Number(meter) || 0);
    var block = Math.floor(meter / BIOME_BLOCK);
    var lokal = meter - block * BIOME_BLOCK;
    var biome = block % 4;
    var next = (biome + 1) % 4;
    var blend = lokal > BIOME_STRECKE ? clamp((lokal - BIOME_STRECKE) / BIOME_UEBERGANG, 0, 1) : 0;
    return {
      index: biome, next: next, blend: blend, name: BIOME[biome].name,
      ende: (block + 1) * BIOME_BLOCK, uebergang: lokal > BIOME_STRECKE,
      runde: Math.floor(block / 4) + 1
    };
  }

  function glattMisch(t) {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function jedesElement(offset, spacing, cb) {
    var first = Math.floor((offset - spacing) / spacing);
    var last = Math.ceil((offset + W + spacing) / spacing);
    for (var i = first; i <= last; i++) cb(i * spacing - offset, i);
  }

  /* ---------------------------------------------------------- Hintergrund */
  function sonneGemischt(ctx, biome, pal, biomeN, palN, misch) {
    var xA = pal.sonnenX, yA = pal.sonnenY, xB = palN.sonnenX, yB = palN.sonnenY;
    var x = xA + (xB - xA) * misch, y = yA + (yB - yA) * misch;
    var rA = biome === 1 ? 54 : (biome === 3 ? 36 : 42);
    var rB = biomeN === 1 ? 54 : (biomeN === 3 ? 36 : 42);
    var r = rA + (rB - rA) * misch;
    var farbe = farbMisch(pal.sonne, palN.sonne, misch);
    var glanzA = biome === 3 ? 0.55 : 0.42, glanzB = biomeN === 3 ? 0.55 : 0.42;
    var kernA = biome === 3 ? 0.9 : 0.95, kernB = biomeN === 3 ? 0.9 : 0.95;
    var g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.4);
    g.addColorStop(0, farbe);
    g.addColorStop(0.28, farbe);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.save();
    ctx.globalAlpha = glanzA + (glanzB - glanzA) * misch;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = kernA + (kernB - kernA) * misch;
    ctx.fillStyle = farbe;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function wolken(ctx, weltX, zeit, farbe, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = farbe;
    jedesElement(weltX * 0.045 + zeit * 3, 330, function (sx, i) {
      var r = zahl(i * 3.1 + 7);
      var y = 64 + r * 110;
      var s = 0.7 + zahl(i * 5.3) * 0.8;
      ctx.beginPath();
      ctx.ellipse(sx, y, 62 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx - 28 * s, y + 4 * s, 34 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 30 * s, y - 3 * s, 36 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function ferneWald(ctx, pal, weltX, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.1;
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (var x = 0; x <= W; x += 24) {
      var y = 300 + Math.sin((x + off) * 0.006) * 42 + Math.sin((x + off) * 0.013 + 1) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.fern2;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (x = 0; x <= W; x += 24) {
      y = 342 + Math.sin((x + off * 1.7) * 0.008 + 2) * 32 + Math.sin((x + off * 1.7) * 0.019) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    // Ferne Baumkronen
    ctx.fillStyle = pal.fern;
    jedesElement(off * 1.4, 120, function (sx, i) {
      var h = 42 + zahl(i * 2.7) * 44;
      var bx = sx + zahl(i * 9.1) * 50;
      ctx.beginPath();
      ctx.arc(bx, 306 - h * 0.45, 26 + zahl(i) * 12, 0, Math.PI * 2);
      ctx.arc(bx - 18, 310 - h * 0.3, 20, 0, Math.PI * 2);
      ctx.arc(bx + 20, 312 - h * 0.35, 22, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function mittelWald(ctx, pal, weltX, alpha, zeit) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.34;
    // Mittlere Hügel
    ctx.fillStyle = pal.fern2;
    ctx.globalAlpha = alpha * 0.55;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (var x = 0; x <= W; x += 30) {
      var y = 390 + Math.sin((x + off * 0.7) * 0.01) * 26;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha;
    jedesElement(off, 190, function (sx, i) {
      var r = zahl(i * 4.3 + 2);
      var art = r < 0.45 ? 0 : (r < 0.8 ? 1 : 2);
      var s = 0.8 + zahl(i * 7.7) * 0.55;
      var bx = sx + 95;
      ctx.fillStyle = "#4a3627";
      ctx.fillRect(bx - 5 * s, BODEN - 104 * s, 10 * s, 110 * s);
      if (art === 0) { // Nadelbaum
        ctx.fillStyle = pal.mittel2;
        for (var k = 0; k < 3; k++) {
          var yy = BODEN - 70 * s - k * 40 * s;
          ctx.beginPath();
          ctx.moveTo(bx, yy - 68 * s);
          ctx.lineTo(bx + (36 - k * 6) * s, yy);
          ctx.lineTo(bx - (36 - k * 6) * s, yy);
          ctx.closePath(); ctx.fill();
        }
      } else if (art === 1) { // Laubbaum
        ctx.fillStyle = pal.mittel;
        ctx.beginPath();
        ctx.arc(bx, BODEN - 130 * s, 42 * s, 0, Math.PI * 2);
        ctx.arc(bx - 30 * s, BODEN - 108 * s, 30 * s, 0, Math.PI * 2);
        ctx.arc(bx + 30 * s, BODEN - 112 * s, 32 * s, 0, Math.PI * 2);
        ctx.arc(bx, BODEN - 168 * s, 28 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.beginPath(); ctx.arc(bx - 12 * s, BODEN - 150 * s, 17 * s, 0, Math.PI * 2); ctx.fill();
      } else { // Buschgruppe
        ctx.fillStyle = pal.mittel;
        ctx.beginPath();
        ctx.arc(bx - 26 * s, BODEN - 34 * s, 28 * s, 0, Math.PI * 2);
        ctx.arc(bx + 24 * s, BODEN - 30 * s, 26 * s, 0, Math.PI * 2);
        ctx.arc(bx, BODEN - 46 * s, 34 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  function ferneWueste(ctx, pal, weltX, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.09;
    // Dünen
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (var x = 0; x <= W; x += 24) {
      var y = 300 + Math.sin((x + off) * 0.005 + 0.6) * 42 + Math.sin((x + off) * 0.012) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    // Tafelberge
    ctx.fillStyle = pal.fern2;
    jedesElement(off * 1.2, 360, function (sx, i) {
      var r = zahl(i * 3.3 + 5);
      var bx = sx + 140 + zahl(i) * 80;
      var hh = 70 + r * 90, ww = 70 + zahl(i * 6.1) * 80;
      ctx.beginPath();
      ctx.moveTo(bx - ww, BODEN);
      ctx.lineTo(bx - ww * 0.72, BODEN - hh);
      ctx.lineTo(bx + ww * 0.65, BODEN - hh * 0.94);
      ctx.lineTo(bx + ww, BODEN);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.moveTo(bx + ww * 0.2, BODEN - hh * 0.96);
      ctx.lineTo(bx + ww * 0.65, BODEN - hh * 0.94);
      ctx.lineTo(bx + ww, BODEN);
      ctx.lineTo(bx + ww * 0.35, BODEN);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.fern2;
    });
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (x = 0; x <= W; x += 24) {
      y = 356 + Math.sin((x + off * 1.5) * 0.007 + 2.4) * 32;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function mittelWueste(ctx, pal, weltX, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.33;
    jedesElement(off, 230, function (sx, i) {
      var bx = sx + 115;
      var r = zahl(i * 4.7 + 1);
      if (r < 0.55) { // Kaktus
        var s = 0.75 + zahl(i * 2.2) * 0.5;
        ctx.fillStyle = pal.mittel;
        ctx.strokeStyle = pal.mittel;
        ctx.lineWidth = 15 * s; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, BODEN); ctx.lineTo(bx, BODEN - 86 * s);
        ctx.moveTo(bx, BODEN - 46 * s); ctx.lineTo(bx - 24 * s, BODEN - 46 * s); ctx.lineTo(bx - 24 * s, BODEN - 66 * s);
        ctx.moveTo(bx, BODEN - 56 * s); ctx.lineTo(bx + 24 * s, BODEN - 56 * s); ctx.lineTo(bx + 24 * s, BODEN - 78 * s);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.fillRect(bx - 3 * s, BODEN - 84 * s, 4 * s, 78 * s);
      } else { // Felsen
        var ww = 42 + zahl(i * 8.3) * 42, hh = 24 + zahl(i * 1.7) * 32;
        ctx.fillStyle = pal.mittel2;
        ctx.beginPath();
        ctx.moveTo(bx - ww, BODEN);
        ctx.lineTo(bx - ww * 0.6, BODEN - hh);
        ctx.lineTo(bx + ww * 0.2, BODEN - hh * 1.15);
        ctx.lineTo(bx + ww, BODEN - hh * 0.35);
        ctx.lineTo(bx + ww * 0.86, BODEN);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.beginPath();
        ctx.moveTo(bx - ww * 0.6, BODEN - hh);
        ctx.lineTo(bx + ww * 0.2, BODEN - hh * 1.15);
        ctx.lineTo(bx + ww * 0.05, BODEN - hh * 0.55);
        ctx.closePath(); ctx.fill();
      }
    });
    ctx.restore();
  }

  function ferneDschungel(ctx, pal, weltX, alpha, zeit) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.08;
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (var x = 0; x <= W; x += 24) {
      var y = 290 + Math.sin((x + off) * 0.007) * 34 + Math.sin((x + off) * 0.017 + 1) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    // Dschungeldach
    ctx.fillStyle = pal.fern2;
    jedesElement(off * 1.5, 150, function (sx, i) {
      var bx = sx + zahl(i * 3.9) * 80;
      var r = 46 + zahl(i * 7.1) * 34;
      ctx.beginPath();
      ctx.arc(bx, 280 - zahl(i * 1.3) * 30, r, 0, Math.PI * 2);
      ctx.arc(bx - r * 0.8, 304, r * 0.74, 0, Math.PI * 2);
      ctx.arc(bx + r * 0.8, 300, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (x = 0; x <= W; x += 24) {
      y = 350 + Math.sin((x + off * 1.6) * 0.009 + 2) * 30 + Math.sin((x + off * 1.6) * 0.021) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function mittelDschungel(ctx, pal, weltX, alpha, zeit) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.35;
    jedesElement(off, 200, function (sx, i) {
      var bx = sx + 100;
      var r = zahl(i * 6.3 + 4);
      if (r < 0.7) { // Palme
        var hh = 110 + zahl(i * 2.9) * 76;
        var neigung = (zahl(i * 9.3) - 0.5) * 36;
        ctx.strokeStyle = "#4d3b2a";
        ctx.lineCap = "round";
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(bx, BODEN + 4);
        ctx.quadraticCurveTo(bx + neigung * 0.3, BODEN - hh * 0.55, bx + neigung, BODEN - hh);
        ctx.stroke();
        var tx = bx + neigung, ty = BODEN - hh;
        ctx.fillStyle = pal.mittel;
        for (var k = 0; k < 7; k++) {
          var wink = -Math.PI * 0.92 + k * (Math.PI * 1.84 / 6) + Math.sin(zeit * 1.1 + i + k) * 0.05;
          var len = 48 + zahl(i * 3.1 + k) * 20;
          ctx.save();
          ctx.translate(tx, ty); ctx.rotate(wink);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(len * 0.55, -13, len, 4);
          ctx.quadraticCurveTo(len * 0.55, 12, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = pal.mittel2;
        ctx.beginPath(); ctx.arc(tx - 8, ty + 6, 7, 0, Math.PI * 2); ctx.arc(tx + 7, ty + 7, 7, 0, Math.PI * 2); ctx.fill();
      } else { // Breitblätterbusch
        ctx.fillStyle = pal.mittel;
        for (var j = 0; j < 5; j++) {
          var a = -Math.PI * 0.9 + j * 0.45;
          ctx.save();
          ctx.translate(bx, BODEN);
          ctx.rotate(a + Math.sin(zeit * 1.3 + j) * 0.04);
          ctx.beginPath();
          ctx.ellipse(34 + j * 4, -12, 42, 14, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    });
    ctx.restore();
  }

  function ferneEis(ctx, pal, weltX, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.09;
    // Gletscherwand
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (var x = 0; x <= W; x += 24) {
      var y = 300 + Math.sin((x + off) * 0.006) * 26 + Math.abs(Math.sin((x + off) * 0.02)) * 34;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    // Zackige Gipfel
    jedesElement(off * 1.3, 260, function (sx, i) {
      var bx = sx + 120 + zahl(i * 3.7) * 70;
      var hh = 110 + zahl(i * 5.9 + 2) * 110;
      var ww = 78 + zahl(i * 2.1) * 70;
      ctx.fillStyle = pal.fern2;
      ctx.beginPath();
      ctx.moveTo(bx - ww, BODEN);
      ctx.lineTo(bx - ww * 0.25, BODEN - hh);
      ctx.lineTo(bx + ww * 0.08, BODEN - hh * 0.76);
      ctx.lineTo(bx + ww * 0.4, BODEN - hh * 0.9);
      ctx.lineTo(bx + ww, BODEN);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.beginPath();
      ctx.moveTo(bx - ww * 0.25, BODEN - hh);
      ctx.lineTo(bx + ww * 0.08, BODEN - hh * 0.76);
      ctx.lineTo(bx + ww * 0.4, BODEN - hh * 0.9);
      ctx.lineTo(bx + ww * 0.52, BODEN - hh * 0.62);
      ctx.lineTo(bx + ww * 0.18, BODEN - hh * 0.7);
      ctx.lineTo(bx - ww * 0.1, BODEN - hh * 0.56);
      ctx.lineTo(bx - ww * 0.46, BODEN - hh * 0.72);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = pal.fern;
    ctx.beginPath(); ctx.moveTo(0, BODEN + 20);
    for (x = 0; x <= W; x += 24) {
      y = 366 + Math.sin((x + off * 1.6) * 0.01 + 1) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, BODEN + 20); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function mittelEis(ctx, pal, weltX, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.34;
    jedesElement(off, 205, function (sx, i) {
      var bx = sx + 100;
      var r = zahl(i * 5.1 + 3);
      if (r < 0.48) { // Eispalast / Spitze
        var hh = 86 + zahl(i * 3.3) * 92;
        var ww = 22 + zahl(i * 7.7) * 22;
        ctx.fillStyle = pal.mittel;
        ctx.beginPath();
        ctx.moveTo(bx - ww, BODEN);
        ctx.lineTo(bx - ww * 0.35, BODEN - hh * 0.72);
        ctx.lineTo(bx, BODEN - hh);
        ctx.lineTo(bx + ww * 0.4, BODEN - hh * 0.66);
        ctx.lineTo(bx + ww, BODEN);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.moveTo(bx - ww * 0.35, BODEN - hh * 0.72);
        ctx.lineTo(bx, BODEN - hh);
        ctx.lineTo(bx + ww * 0.3, BODEN - hh * 0.6);
        ctx.lineTo(bx - ww * 0.1, BODEN - hh * 0.5);
        ctx.closePath(); ctx.fill();
      } else { // verschneiter Nadelbaum
        var s = 0.72 + zahl(i * 2.4) * 0.42;
        ctx.fillStyle = "#4c5d6e";
        ctx.fillRect(bx - 4 * s, BODEN - 38 * s, 8 * s, 42 * s);
        for (var k = 0; k < 3; k++) {
          var yy = BODEN - 34 * s - k * 34 * s;
          ctx.fillStyle = pal.mittel;
          ctx.beginPath();
          ctx.moveTo(bx, yy - 60 * s);
          ctx.lineTo(bx + (34 - k * 6) * s, yy);
          ctx.lineTo(bx - (34 - k * 6) * s, yy);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.88)";
          ctx.beginPath();
          ctx.moveTo(bx, yy - 60 * s);
          ctx.lineTo(bx + (19 - k * 4) * s, yy - 24 * s);
          ctx.lineTo(bx - (17 - k * 4) * s, yy - 26 * s);
          ctx.closePath(); ctx.fill();
        }
      }
    });
    ctx.restore();
  }

  function naheEbene(ctx, biome, pal, weltX, alpha, zeit) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX * 0.63;
    jedesElement(off, 170, function (sx, i) {
      var bx = sx + 60 + zahl(i * 7.3) * 60;
      var r = zahl(i * 3.1 + 9);
      if (biome === 0) { // Grasbüschel & Blumen
        ctx.strokeStyle = pal.nah; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (var k = -2; k <= 2; k++) {
          ctx.beginPath(); ctx.moveTo(bx + k * 4, BODEN + 2);
          ctx.quadraticCurveTo(bx + k * 7, BODEN - 16, bx + k * 9 + Math.sin(zeit * 2 + i) * 2, BODEN - 28 - Math.abs(k) * -3);
          ctx.stroke();
        }
        if (r < 0.3) { ctx.fillStyle = "#ffe28a"; ctx.beginPath(); ctx.arc(bx + 8, BODEN - 27, 5, 0, Math.PI * 2); ctx.fill(); }
      } else if (biome === 1) { // Steine & Sandgras
        ctx.fillStyle = pal.nah;
        ctx.beginPath(); ctx.ellipse(bx, BODEN + 1, 26 + r * 20, 9 + r * 6, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = "#b78b4e"; ctx.lineWidth = 2;
        for (var g = 0; g < 4; g++) {
          ctx.beginPath(); ctx.moveTo(bx - 12 + g * 8, BODEN);
          ctx.lineTo(bx - 18 + g * 9, BODEN - 14 - r * 8); ctx.stroke();
        }
      } else if (biome === 2) { // Farne
        ctx.strokeStyle = pal.nah; ctx.lineWidth = 4; ctx.lineCap = "round";
        for (var f = -2; f <= 2; f++) {
          ctx.beginPath();
          ctx.moveTo(bx, BODEN + 2);
          ctx.quadraticCurveTo(bx + f * 12, BODEN - 20, bx + f * 22 + Math.sin(zeit * 1.5 + i + f) * 2, BODEN - 34);
          ctx.stroke();
        }
      } else { // Eisschollen
        ctx.fillStyle = "rgba(255,255,255,0.78)";
        ctx.beginPath();
        ctx.moveTo(bx - 30, BODEN);
        ctx.lineTo(bx - 16, BODEN - 16 - r * 12);
        ctx.lineTo(bx + 8, BODEN - 22 - r * 8);
        ctx.lineTo(bx + 26, BODEN - 9);
        ctx.lineTo(bx + 32, BODEN);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(126,180,224,0.6)";
        ctx.beginPath(); ctx.moveTo(bx + 2, BODEN); ctx.lineTo(bx + 30, BODEN); ctx.lineTo(bx + 20, BODEN - 8); ctx.closePath(); ctx.fill();
      }
    });
    ctx.restore();
  }

  function uebergangMittel(ctx, biome, pal, palN, weltX, zeit, bruecke) {
    if (bruecke <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = bruecke;
    var off = weltX * 0.34;
    jedesElement(off, 250, function (sx, i) {
      if (zahl(i * 4.1 + 5) < 0.32) return;
      var bx = sx + 70 + zahl(i * 2.7 + 1) * 130;
      var s = 0.8 + zahl(i * 6.1 + 3) * 0.45;
      if (biome === 0) { // Wald wird lichter: kahle Stämme und trockene Büsche
        ctx.fillStyle = "#5d4a35";
        ctx.fillRect(bx - 3 * s, BODEN - 88 * s, 6 * s, 92 * s);
        ctx.strokeStyle = "#5d4a35"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, BODEN - 64 * s); ctx.lineTo(bx - 22 * s, BODEN - 86 * s);
        ctx.moveTo(bx, BODEN - 72 * s); ctx.lineTo(bx + 20 * s, BODEN - 96 * s);
        ctx.stroke();
        ctx.fillStyle = "#a98654";
        ctx.beginPath(); ctx.ellipse(bx - 24 * s, BODEN - 18 * s, 30 * s, 14 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx + 28 * s, BODEN - 14 * s, 26 * s, 12 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
      } else if (biome === 1) { // Wüste wird grün: erste Büsche und junge Palmen
        ctx.strokeStyle = "#6b5236"; ctx.lineWidth = 7 * s; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(bx, BODEN + 2);
        ctx.quadraticCurveTo(bx - 8 * s, BODEN - 42 * s, bx + 4 * s, BODEN - 76 * s); ctx.stroke();
        ctx.fillStyle = palN.mittel;
        for (var k = 0; k < 5; k++) {
          ctx.save(); ctx.translate(bx + 4 * s, BODEN - 76 * s);
          ctx.rotate(-Math.PI * 0.9 + k * 0.45 + Math.sin(zeit + i + k) * 0.04);
          ctx.beginPath(); ctx.ellipse(30 * s, 0, 32 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = palN.mittel2;
        ctx.beginPath(); ctx.ellipse(bx - 34 * s, BODEN - 10 * s, 34 * s, 16 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
      } else if (biome === 2) { // Dschungel kühler: kahle Äste mit Frost und Schnee
        ctx.fillStyle = "#5a5d63";
        ctx.fillRect(bx - 3 * s, BODEN - 82 * s, 6 * s, 86 * s);
        ctx.strokeStyle = "#5a5d63"; ctx.lineWidth = 3 * s; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, BODEN - 58 * s); ctx.lineTo(bx - 24 * s, BODEN - 78 * s);
        ctx.moveTo(bx, BODEN - 66 * s); ctx.lineTo(bx + 22 * s, BODEN - 88 * s);
        ctx.stroke();
        ctx.fillStyle = "rgba(240,250,255,0.88)";
        ctx.beginPath(); ctx.ellipse(bx, BODEN - 82 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(bx - 24 * s, BODEN - 79 * s, 10 * s, 3 * s, -0.4, 0, Math.PI * 2); ctx.fill();
      } else { // Eis taut auf: kahle Felsen und erste junge Bäume
        ctx.fillStyle = "#7f8388";
        ctx.beginPath();
        ctx.moveTo(bx - 40 * s, BODEN); ctx.lineTo(bx - 22 * s, BODEN - 28 * s);
        ctx.lineTo(bx + 4 * s, BODEN - 38 * s); ctx.lineTo(bx + 34 * s, BODEN - 16 * s);
        ctx.lineTo(bx + 42 * s, BODEN); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.moveTo(bx - 22 * s, BODEN - 28 * s); ctx.lineTo(bx + 4 * s, BODEN - 38 * s);
        ctx.lineTo(bx + 12 * s, BODEN - 26 * s); ctx.lineTo(bx - 12 * s, BODEN - 18 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#5f452f";
        ctx.fillRect(bx - 34 * s, BODEN - 52 * s, 5 * s, 54 * s);
        ctx.fillStyle = palN.mittel;
        ctx.beginPath();
        ctx.arc(bx - 32 * s, BODEN - 66 * s, 20 * s, 0, Math.PI * 2);
        ctx.arc(bx - 46 * s, BODEN - 56 * s, 14 * s, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  function uebergangNahe(ctx, biome, weltX, zeit, bruecke) {
    if (bruecke <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = bruecke;
    var off = weltX * 0.63;
    jedesElement(off, 210, function (sx, i) {
      if (zahl(i * 5.7 + 4) < 0.28) return;
      var bx = sx + 50 + zahl(i * 3.3 + 2) * 110;
      var s = 0.8 + zahl(i * 2.1 + 7) * 0.4;
      if (biome === 0) { // Wald wird lichter: trockene Grasbüschel und erste Steine
        ctx.strokeStyle = "#9b8150"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
        for (var k = -2; k <= 2; k++) {
          ctx.beginPath(); ctx.moveTo(bx + k * 4, BODEN + 2);
          ctx.quadraticCurveTo(bx + k * 6, BODEN - 12, bx + k * 8 + Math.sin(zeit * 1.6 + i) * 2, BODEN - 22 - Math.abs(k) * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(155,120,90,0.8)";
        ctx.beginPath(); ctx.ellipse(bx + 26 * s, BODEN + 1, 15 * s, 7 * s, 0, Math.PI, 0); ctx.fill();
      } else if (biome === 1) { // Wüste bekommt Grün: Farnsprossen
        ctx.strokeStyle = "#3f7f4a"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
        for (var f = -2; f <= 2; f++) {
          ctx.beginPath(); ctx.moveTo(bx, BODEN + 2);
          ctx.quadraticCurveTo(bx + f * 9, BODEN - 16, bx + f * 17 + Math.sin(zeit * 1.4 + i + f) * 2, BODEN - 30 * s);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(107,176,90,0.75)";
        ctx.beginPath(); ctx.ellipse(bx - 18, BODEN + 1, 20, 6, 0, Math.PI, 0); ctx.fill();
      } else if (biome === 2) { // Dschungel kühlt ab: Schneehügel und Frostklumpen
        ctx.fillStyle = "rgba(244,252,255,0.92)";
        ctx.beginPath();
        ctx.moveTo(bx - 30, BODEN); ctx.quadraticCurveTo(bx - 18, BODEN - 22 * s, bx + 4, BODEN - 18 * s);
        ctx.quadraticCurveTo(bx + 24, BODEN - 14 * s, bx + 34, BODEN); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(176,220,244,0.75)";
        ctx.beginPath(); ctx.ellipse(bx + 8, BODEN - 4, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      } else { // Eis taut auf: erste Setzlinge und kahle Steine
        ctx.fillStyle = "rgba(130,132,136,0.9)";
        ctx.beginPath(); ctx.ellipse(bx - 22, BODEN + 1, 20 * s, 10 * s, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = "#5d452e"; ctx.lineWidth = 4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(bx + 14, BODEN + 2); ctx.lineTo(bx + 14, BODEN - 28 * s); ctx.stroke();
        ctx.fillStyle = "#4f9b4e";
        ctx.beginPath();
        ctx.arc(bx + 14, BODEN - 36 * s, 13 * s, 0, Math.PI * 2);
        ctx.arc(bx + 25, BODEN - 28 * s, 10 * s, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  function wetter(ctx, biome, weltX, zeit, alpha, qualitaet) {
    var pal = BIOME[biome];
    var anzahl = qualitaet > 0.5 ? 34 : 18;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (var i = 0; i < anzahl; i++) {
      var r1 = zahl(i * 3.7 + biome * 11), r2 = zahl(i * 7.1 + biome * 5), r3 = zahl(i * 1.9 + 3);
      var x, y;
      if (pal.wetter === "blatt") {
        x = ((r1 * (W + 120) - weltX * (0.45 + r3 * 0.25) - zeit * (18 + r2 * 22)) % (W + 120) + (W + 120)) % (W + 120) - 60;
        y = ((r2 * (BODEN - 60) + zeit * (16 + r3 * 18) + Math.sin(zeit * 2 + i) * 18) % (BODEN - 40)) + 10;
        ctx.save(); ctx.translate(x, y); ctx.rotate(zeit * (1 + r3) + i);
        ctx.fillStyle = r3 > 0.5 ? "rgba(255,214,120,0.85)" : "rgba(126,200,110,0.8)";
        ctx.beginPath(); ctx.ellipse(0, 0, 7 + r2 * 4, 3.5 + r1 * 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (pal.wetter === "sand") {
        x = ((r1 * (W + 200) - weltX * (0.7 + r3 * 0.4) - zeit * 120) % (W + 200) + (W + 200)) % (W + 200) - 100;
        y = 190 + r2 * (BODEN - 230) + Math.sin(zeit * 1.6 + i) * 8;
        ctx.strokeStyle = "rgba(255,240,200,0.42)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + r3 * 30, y + 2); ctx.stroke();
      } else if (pal.wetter === "gluehwuermchen") {
        x = ((r1 * (W + 80) - weltX * (0.22 + r3 * 0.15)) % (W + 80) + (W + 80)) % (W + 80) - 40;
        y = 180 + r2 * (BODEN - 200) + Math.sin(zeit * (0.8 + r3) + i * 2) * 24;
        var gl = 0.45 + 0.45 * Math.sin(zeit * 3 + i * 1.7);
        ctx.fillStyle = "rgba(255,246,150," + (0.25 + gl * 0.55) + ")";
        ctx.beginPath(); ctx.arc(x, y, 2.4 + gl * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,250,190,0.14)";
        ctx.beginPath(); ctx.arc(x, y, 10 + gl * 5, 0, Math.PI * 2); ctx.fill();
      } else {
        x = ((r1 * (W + 80) - weltX * (0.18 + r3 * 0.22) - zeit * (26 + r2 * 40)) % (W + 80) + (W + 80)) % (W + 80) - 40;
        y = ((r2 * (BODEN + 30) + zeit * (32 + r3 * 42)) % (BODEN + 20)) - 10;
        ctx.fillStyle = "rgba(255,255,255," + (0.5 + r3 * 0.45) + ")";
        ctx.beginPath(); ctx.arc(x, y, 1.6 + r2 * 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function zeichneHintergrund(ctx, biome, nextBiome, blend, weltX, zeit, qualitaet) {
    var pal = BIOME[biome], palN = BIOME[nextBiome];
    var misch = glattMisch(blend);
    var alt = 1 - glattMisch(blend / 0.72);
    var neu = glattMisch((blend - 0.28) / 0.72);
    var bruecke = 4 * misch * (1 - misch);
    var g = ctx.createLinearGradient(0, 0, 0, BODEN + 60);
    g.addColorStop(0, farbMisch(pal.himmel[0], palN.himmel[0], misch));
    g.addColorStop(0.55, farbMisch(pal.himmel[1], palN.himmel[1], misch));
    g.addColorStop(1, farbMisch(pal.himmel[2], palN.himmel[2], misch));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    sonneGemischt(ctx, biome, pal, nextBiome, palN, misch);
    wolken(ctx, weltX, zeit, "#ffffff", 0.55);

    function weit(b, p, a) {
      if (a <= 0.001) return;
      if (b === 0) ferneWald(ctx, p, weltX, a);
      else if (b === 1) ferneWueste(ctx, p, weltX, a);
      else if (b === 2) ferneDschungel(ctx, p, weltX, a, zeit);
      else ferneEis(ctx, p, weltX, a);
    }
    function mitte(b, p, a) {
      if (a <= 0.001) return;
      if (b === 0) mittelWald(ctx, p, weltX, a, zeit);
      else if (b === 1) mittelWueste(ctx, p, weltX, a);
      else if (b === 2) mittelDschungel(ctx, p, weltX, a, zeit);
      else mittelEis(ctx, p, weltX, a);
    }
    weit(biome, pal, alt);
    weit(nextBiome, palN, neu);
    mitte(biome, pal, alt);
    mitte(nextBiome, palN, neu);
    uebergangMittel(ctx, biome, pal, palN, weltX, zeit, bruecke);
    if (qualitaet > 0.5) {
      naheEbene(ctx, biome, pal, weltX, alt, zeit);
      if (neu > 0.001) naheEbene(ctx, nextBiome, palN, weltX, neu, zeit);
      uebergangNahe(ctx, biome, weltX, zeit, bruecke);
    }
    wetter(ctx, biome, weltX, zeit, alt, qualitaet);
    if (neu > 0.001) wetter(ctx, nextBiome, weltX, zeit, neu, qualitaet);
    // Leichter Dunst zum Boden hin für Tiefe
    var dunst = ctx.createLinearGradient(0, BODEN - 130, 0, BODEN + 10);
    dunst.addColorStop(0, "rgba(255,255,255,0)");
    dunst.addColorStop(1, farbMisch(pal.bodenKante, palN.bodenKante, misch).replace("rgb", "rgba").replace(")", ",0.16)"));
    ctx.fillStyle = dunst;
    ctx.fillRect(0, BODEN - 130, W, 140);
  }

  /* ---------------------------------------------------------------- Boden */
  function bodenStruktur(ctx, biome, weltX, alpha) {
    if (alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    var off = weltX % 90;
    if (off < 0) off += 90;
    for (var x = -off - 90; x < W + 90; x += 90) {
      var i = Math.round((x + off + weltX) / 90);
      var r = zahl(i * 3.4 + biome * 7);
      if (biome === 0) {
        ctx.strokeStyle = "rgba(30,70,40,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (var k = -1; k <= 1; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * 8, BODEN + 1);
          ctx.quadraticCurveTo(x + k * 9 + 2, BODEN - 8, x + k * 10 + 3, BODEN - 14 - r * 6);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(60,40,25,0.28)";
        ctx.beginPath(); ctx.ellipse(x + 40, BODEN + 34 + r * 24, 18 + r * 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      } else if (biome === 1) {
        ctx.strokeStyle = "rgba(255,235,190,0.38)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 12, BODEN + 16 + r * 22);
        ctx.quadraticCurveTo(x + 42, BODEN + 9 + r * 22, x + 78, BODEN + 17 + r * 22); ctx.stroke();
      } else if (biome === 2) {
        ctx.strokeStyle = "rgba(25,55,35,0.5)"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + 20, BODEN + 4);
        ctx.quadraticCurveTo(x + 30, BODEN + 22, x + 58, BODEN + 26 + r * 16); ctx.stroke();
        ctx.fillStyle = "rgba(120,190,90,0.28)";
        ctx.beginPath(); ctx.ellipse(x + 62, BODEN + 44 + r * 18, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = "rgba(110,160,205,0.55)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 8, BODEN + 8); ctx.lineTo(x + 30, BODEN + 24 + r * 10);
        ctx.lineTo(x + 58, BODEN + 18 + r * 8); ctx.lineTo(x + 82, BODEN + 32); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function bodenUebergang(ctx, biome, weltX, bruecke) {
    if (bruecke <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = bruecke;
    jedesElement(weltX, 150, function (sx, i) {
      if (zahl(i * 4.9 + 8) < 0.22) return;
      var bx = sx + 40 + zahl(i * 3.1 + 2) * 90;
      var yy = BODEN + 14 + zahl(i * 6.3 + 1) * 28;
      if (biome === 0) { // sandige lichte Stellen im Waldboden
        ctx.fillStyle = "rgba(244,205,143,0.5)";
        ctx.beginPath(); ctx.ellipse(bx, yy, 34 + zahl(i) * 18, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(170,140,80,0.45)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx - 14, yy - 2); ctx.lineTo(bx + 12, yy - 2); ctx.stroke();
      } else if (biome === 1) { // erste Gras- und Moosflecken im Sand
        ctx.fillStyle = "rgba(107,176,90,0.48)";
        ctx.beginPath(); ctx.ellipse(bx, yy, 30 + zahl(i) * 20, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(61,127,69,0.65)"; ctx.lineWidth = 2; ctx.lineCap = "round";
        for (var g = -1; g <= 1; g++) {
          ctx.beginPath(); ctx.moveTo(bx + g * 7, yy + 1); ctx.lineTo(bx + g * 8, yy - 8); ctx.stroke();
        }
      } else if (biome === 2) { // Raureif und erste Schneeflecken
        ctx.fillStyle = "rgba(235,249,255,0.58)";
        ctx.beginPath(); ctx.ellipse(bx, yy, 36 + zahl(i) * 22, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(160,210,240,0.55)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(bx - 20, yy + 2); ctx.lineTo(bx + 16, yy + 1); ctx.stroke();
      } else { // auftauende Erde und erste Grasnarbe
        ctx.fillStyle = "rgba(126,96,62,0.42)";
        ctx.beginPath(); ctx.ellipse(bx, yy, 32 + zahl(i) * 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(127,191,94,0.48)";
        ctx.beginPath(); ctx.ellipse(bx + 18, yy + 4, 24 + zahl(i) * 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();
  }

  function zeichneBoden(ctx, biome, nextBiome, blend, weltX, zeit, gruben, qualitaet) {
    var pal = BIOME[biome], palN = BIOME[nextBiome];
    var misch = glattMisch(blend);
    var alt = 1 - glattMisch(blend / 0.72);
    var neu = glattMisch((blend - 0.28) / 0.72);
    var bruecke = 4 * misch * (1 - misch);
    var cOben = farbMisch(pal.boden[0], palN.boden[0], misch);
    var cMitte = farbMisch(pal.boden[1], palN.boden[1], misch);
    var cUnten = farbMisch(pal.boden[2], palN.boden[2], misch);
    var cKante = farbMisch(pal.bodenKante, palN.bodenKante, misch);
    var g = ctx.createLinearGradient(0, BODEN, 0, H);
    g.addColorStop(0, cOben); g.addColorStop(0.22, cMitte); g.addColorStop(1, cUnten);
    ctx.fillStyle = g;
    ctx.fillRect(0, BODEN, W, H - BODEN);

    // Struktur im Boden (bewegt sich mit der Welt)
    bodenStruktur(ctx, biome, weltX, alt);
    bodenStruktur(ctx, nextBiome, weltX, neu);
    bodenUebergang(ctx, biome, weltX, bruecke);
    ctx.save();
    // Kante oben
    ctx.fillStyle = cKante;
    ctx.fillRect(0, BODEN - 4, W, 6);
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.fillRect(0, BODEN + 2, W, 4);
    ctx.restore();

    // Gruben: dunkle Abgründe mit Felswänden
    for (var p = 0; p < gruben.length; p++) {
      var gr = gruben[p];
      var px = gr.sx, pw = gr.w;
      if (px + pw < -20 || px > W + 20) continue;
      var gg = ctx.createLinearGradient(0, BODEN, 0, H);
      gg.addColorStop(0, "#1a1a26"); gg.addColorStop(0.55, "#11121b"); gg.addColorStop(1, "#07080e");
      ctx.fillStyle = gg;
      ctx.fillRect(px, BODEN - 2, pw, H - BODEN + 2);
      // Abgrund links/rechts abschrägen
      ctx.fillStyle = cMitte;
      ctx.beginPath();
      ctx.moveTo(px - 10, BODEN); ctx.lineTo(px + 6, BODEN); ctx.lineTo(px - 12, BODEN + 28); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + pw + 10, BODEN); ctx.lineTo(px + pw - 6, BODEN); ctx.lineTo(px + pw + 12, BODEN + 28); ctx.closePath(); ctx.fill();
      // Kantenlichter
      ctx.fillStyle = cKante;
      ctx.fillRect(px - 10, BODEN - 4, 18, 5);
      ctx.fillRect(px + pw - 8, BODEN - 4, 18, 5);
      // Dunkle Tiefe & Schatten
      var sg = ctx.createLinearGradient(0, BODEN, 0, BODEN + 70);
      sg.addColorStop(0, "rgba(0,0,0,0.45)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(px, BODEN, pw, 72);
      // Kleine Felszacken in der Tiefe
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      for (var q = 0; q < 4; q++) {
        var zx = px + 10 + (q + 0.5) * (pw - 20) / 4;
        var zh = 26 + zahl(px * 0.1 + q) * 40;
        ctx.beginPath();
        ctx.moveTo(zx - 10, H); ctx.lineTo(zx, H - zh); ctx.lineTo(zx + 10, H); ctx.closePath(); ctx.fill();
      }
      // Warnmarkierung an der Kante
      ctx.fillStyle = "rgba(255,220,140,0.7)";
      ctx.fillRect(px - 4, BODEN + 3, 4, 10);
      ctx.fillRect(px + pw, BODEN + 3, 4, 10);
    }
  }

  /* ---------------------------------------------------------- Hindernisse */
  function schatten(ctx, x, w, h) {
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath(); ctx.ellipse(x, BODEN + 3, w * 0.56, h * 0.16 + 4, 0, 0, Math.PI * 2); ctx.fill();
  }

  function stein(ctx, biome, nextBiome, misch, x, w, h) {
    schatten(ctx, x, w, h);
    var paletten = [
      ["#8b8d96", "#c9ccd4", "#5c5f6b"],
      ["#b87850", "#e1a678", "#7d4b30"],
      ["#64756a", "#93a797", "#3f4f45"],
      ["#9fbdd6", "#e7f5ff", "#6488aa"]
    ];
    var farben = paletten[biome].map(function (f, idx) { return farbMisch(f, paletten[nextBiome][idx], misch); });
    var top = BODEN - h;
    ctx.fillStyle = farben[2];
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, BODEN);
    ctx.quadraticCurveTo(x - w * 0.62, BODEN - h * 0.5, x - w * 0.26, top + h * 0.12);
    ctx.quadraticCurveTo(x - w * 0.05, top - h * 0.08, x + w * 0.28, top + h * 0.08);
    ctx.quadraticCurveTo(x + w * 0.6, BODEN - h * 0.42, x + w * 0.5, BODEN);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = farben[0];
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, BODEN - 3);
    ctx.quadraticCurveTo(x - w * 0.52, BODEN - h * 0.5, x - w * 0.22, top + h * 0.14);
    ctx.quadraticCurveTo(x - w * 0.02, top, x + w * 0.22, top + h * 0.12);
    ctx.quadraticCurveTo(x + w * 0.5, BODEN - h * 0.46, x + w * 0.42, BODEN - 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = farben[1];
    ctx.beginPath();
    ctx.moveTo(x - w * 0.28, BODEN - h * 0.48);
    ctx.quadraticCurveTo(x - w * 0.14, top + h * 0.12, x + w * 0.06, top + h * 0.15);
    ctx.quadraticCurveTo(x + w * 0.3, top + h * 0.3, x + w * 0.26, BODEN - h * 0.42);
    ctx.quadraticCurveTo(x, BODEN - h * 0.56, x - w * 0.28, BODEN - h * 0.48);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(30,30,45,0.35)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + 4, top + h * 0.34); ctx.lineTo(x - 8, BODEN - h * 0.3); ctx.lineTo(x + 3, BODEN - h * 0.18); ctx.stroke();
    function moos(alpha, b) {
      if (alpha <= 0.001) return;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = b === 0 ? "rgba(120,180,90,0.9)" : "rgba(100,170,90,0.85)";
      ctx.beginPath(); ctx.ellipse(x - w * 0.14, top + h * 0.16, w * 0.2, 5, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function schnee(alpha) {
      if (alpha <= 0.001) return;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.ellipse(x, top + h * 0.1, w * 0.3, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (biome === 0 || biome === 2) moos(1 - misch, biome);
    else if (biome === 3) schnee(1 - misch);
    if (nextBiome !== biome) {
      if (nextBiome === 0 || nextBiome === 2) moos(misch, nextBiome);
      else if (nextBiome === 3) schnee(misch);
    }
  }

  function stamm(ctx, biome, nextBiome, misch, x, w, h) {
    schatten(ctx, x, w, h);
    var top = BODEN - h;
    var rinden = ["#7a5232", "#a57248", "#4e6a45", "#7b92a5"];
    var helle = ["#a8784d", "#c99a66", "#75905f", "#bcd7e6"];
    var dunkle = ["#4f3420", "#6e4528", "#2e4630", "#4e6578"];
    var rinde = farbMisch(rinden[biome], rinden[nextBiome], misch);
    var hell = farbMisch(helle[biome], helle[nextBiome], misch);
    var dunkel = farbMisch(dunkle[biome], dunkle[nextBiome], misch);
    ctx.fillStyle = dunkel;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, BODEN);
    ctx.lineTo(x - w * 0.5, top + 3);
    ctx.quadraticCurveTo(x - w * 0.46, top - 4, x - w * 0.36, top + 2);
    ctx.lineTo(x + w * 0.38, top + 2);
    ctx.quadraticCurveTo(x + w * 0.5, top - 4, x + w * 0.5, top + 6);
    ctx.lineTo(x + w * 0.5, BODEN);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rinde;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.46, BODEN - 4);
    ctx.lineTo(x - w * 0.46, top + 6);
    ctx.quadraticCurveTo(x, top - 1, x + w * 0.46, top + 6);
    ctx.lineTo(x + w * 0.46, BODEN - 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(30,20,15,0.38)"; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (var i = -2; i <= 2; i++) {
      var xx = x + i * w * 0.16;
      ctx.beginPath(); ctx.moveTo(xx, top + 10); ctx.quadraticCurveTo(xx + 4, (top + BODEN) / 2, xx - 2, BODEN - 8); ctx.stroke();
    }
    ctx.fillStyle = hell;
    ctx.beginPath(); ctx.ellipse(x + w * 0.46, BODEN - h * 0.5, 8, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dunkel; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x + w * 0.46, BODEN - h * 0.5, 5, h * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
    function laub(alpha) {
      if (alpha <= 0.001) return;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = "#5da35a";
      ctx.beginPath(); ctx.ellipse(x - w * 0.16, top + 4, w * 0.16, 6, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7cc66c"; ctx.beginPath(); ctx.ellipse(x + w * 0.1, top + 9, 8, 4, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function schnee(alpha) {
      if (alpha <= 0.001) return;
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath(); ctx.ellipse(x, top + 4, w * 0.42, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (biome === 0) laub(1 - misch);
    else if (biome === 3) schnee(1 - misch);
    if (nextBiome !== biome) {
      if (nextBiome === 0) laub(misch);
      else if (nextBiome === 3) schnee(misch);
    }
  }

  function niedrig(ctx, biome, x, w, h) {
    schatten(ctx, x, w, h);
    var top = BODEN - h, left = x - w * 0.5;
    if (biome === 0) {
      ctx.fillStyle = "#8a5d36";
      ctx.fillRect(left, top + 8, w, 8);
      ctx.fillRect(left, top + 24, w, 8);
      ctx.fillStyle = "#a87445";
      for (var i = 0; i < 3; i++) {
        var px = left + 4 + i * (w - 8) / 3;
        ctx.beginPath();
        ctx.moveTo(px, BODEN); ctx.lineTo(px, top + 2); ctx.lineTo(px + 8, top - 4); ctx.lineTo(px + 16, top + 2); ctx.lineTo(px + 16, BODEN);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "rgba(60,35,15,0.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(left + 2, top + 12); ctx.lineTo(left + w - 2, top + 12); ctx.stroke();
    } else if (biome === 1) {
      ctx.fillStyle = "#c88a54";
      ctx.beginPath(); ctx.moveTo(left + 2, top + 4); ctx.lineTo(x + w * 0.42, top); ctx.lineTo(left + w, top + 8); ctx.lineTo(left + w - 3, BODEN); ctx.lineTo(left + 3, BODEN); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e8b47d";
      ctx.beginPath(); ctx.moveTo(left + 4, top + 6); ctx.lineTo(x + w * 0.4, top + 2); ctx.lineTo(x + w * 0.34, top + 16); ctx.lineTo(left + 6, top + 19); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a16b3f";
      ctx.fillRect(left + 4, top + 28, w - 8, 3);
      ctx.fillRect(x - 2, top + 18, 3, 16);
    } else if (biome === 2) {
      for (var j = 0; j < 4; j++) {
        var bx = left + 3 + j * (w - 6) / 4;
        ctx.fillStyle = j % 2 ? "#6fa34c" : "#89b85c";
        ctx.fillRect(bx, top, 13, h);
        ctx.fillStyle = "rgba(30,60,20,0.4)";
        ctx.fillRect(bx, top + 16, 13, 3); ctx.fillRect(bx, top + 34, 13, 3);
      }
      ctx.strokeStyle = "#b9955a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(left, top + 22); ctx.lineTo(left + w, top + 22); ctx.stroke();
    } else {
      ctx.fillStyle = "#8fc2e6";
      ctx.beginPath(); ctx.moveTo(left + 4, top + 3); ctx.lineTo(x + w * 0.36, top - 2); ctx.lineTo(left + w - 1, top + 5); ctx.lineTo(left + w - 2, BODEN); ctx.lineTo(left + 2, BODEN); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.beginPath(); ctx.moveTo(left + 6, top + 5); ctx.lineTo(x + w * 0.34, top + 1); ctx.lineTo(left + w * 0.42, top + 22); ctx.lineTo(left + 12, top + 26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 6, top + 26); ctx.lineTo(x - 4, top + 38); ctx.lineTo(x + 8, BODEN - 4); ctx.stroke();
    }
  }

  function duckHindernis(ctx, biome, x, w, h) {
    var unten = BODEN - h;
    var oben = unten - 150;
    if (biome === 0) {
      ctx.fillStyle = "#6d4729";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.6, unten - 20);
      ctx.quadraticCurveTo(x - w * 0.2, unten - 12, x + w * 0.5, oben + 18);
      ctx.lineTo(x + w * 0.5, oben - 10);
      ctx.quadraticCurveTo(x + w * 0.1, oben + 60, x - w * 0.16, unten - 40);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#805634";
      ctx.beginPath(); ctx.moveTo(x - w * 0.62, unten - 16); ctx.quadraticCurveTo(x - w * 0.2, unten - 26, x + w * 0.1, unten - 58); ctx.quadraticCurveTo(x - w * 0.18, unten - 4, x - w * 0.62, unten - 8); ctx.closePath(); ctx.fill();
      var farben = ["#4f9b4e", "#73bd5d", "#3d7f45"];
      for (var i = 0; i < 7; i++) {
        var rx = x - w * 0.5 + i * w * 0.17;
        var ry = unten - 28 - (i % 3) * 13;
        ctx.fillStyle = farben[i % 3];
        ctx.save(); ctx.translate(rx, ry); ctx.rotate(-0.5 + (i % 4) * 0.3);
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(45,26,12,0.5)";
      ctx.fillRect(x - w * 0.5, unten - 6, w * 0.9, 5);
    } else if (biome === 1) {
      ctx.fillStyle = "#9c5b3c";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.58, unten); ctx.lineTo(x - w * 0.5, oben + 26);
      ctx.lineTo(x + w * 0.2, oben - 10); ctx.lineTo(x + w * 0.56, oben + 50);
      ctx.lineTo(x + w * 0.52, unten - 14); ctx.lineTo(x + w * 0.2, unten);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#c37e56";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.5, oben + 30); ctx.lineTo(x + w * 0.18, oben); ctx.lineTo(x + w * 0.46, oben + 56); ctx.lineTo(x + w * 0.2, oben + 74); ctx.lineTo(x - w * 0.28, oben + 64);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#7d442d";
      ctx.beginPath(); ctx.moveTo(x - w * 0.56, unten); ctx.lineTo(x + w * 0.2, unten); ctx.lineTo(x + w * 0.1, unten - 12); ctx.lineTo(x - w * 0.4, unten - 10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(50,25,15,0.4)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - w * 0.12, oben + 34); ctx.lineTo(x + 4, unten - 26); ctx.stroke();
    } else if (biome === 2) {
      ctx.strokeStyle = "#3f6c35"; ctx.lineWidth = 8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x - w * 0.52, oben - 6); ctx.quadraticCurveTo(x - w * 0.2, oben + 70, x - w * 0.4, unten); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w * 0.5, oben - 8); ctx.quadraticCurveTo(x + w * 0.18, oben + 74, x + w * 0.42, unten); ctx.stroke();
      ctx.fillStyle = "#2e6a3d";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.56, unten); ctx.quadraticCurveTo(x - w * 0.42, oben + 42, x, oben + 26);
      ctx.quadraticCurveTo(x + w * 0.46, oben + 42, x + w * 0.56, unten);
      ctx.lineTo(x + w * 0.28, unten - 10); ctx.lineTo(x, unten - 2); ctx.lineTo(x - w * 0.28, unten - 10);
      ctx.closePath(); ctx.fill();
      var bl = ["#4d9150", "#6ab35e", "#3a7a45"];
      for (var j = 0; j < 6; j++) {
        ctx.fillStyle = bl[j % 3];
        ctx.save(); ctx.translate(x - w * 0.46 + j * w * 0.19, oben + 58 + (j % 2) * 24); ctx.rotate(0.4 + j * 0.2);
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#8a5a36";
      ctx.fillRect(x - 3, unten - 10, 6, 12);
    } else {
      ctx.fillStyle = "#6ea8d4";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.58, unten); ctx.lineTo(x - w * 0.44, oben + 30);
      ctx.lineTo(x, oben - 6); ctx.lineTo(x + w * 0.46, oben + 34); ctx.lineTo(x + w * 0.58, unten);
      ctx.lineTo(x + w * 0.3, unten); ctx.lineTo(x + w * 0.22, unten - 22); ctx.lineTo(x + w * 0.04, unten);
      ctx.lineTo(x - w * 0.12, unten - 28); ctx.lineTo(x - w * 0.3, unten);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, oben + 36); ctx.lineTo(x, oben + 2); ctx.lineTo(x + w * 0.38, oben + 36);
      ctx.lineTo(x + w * 0.2, oben + 62); ctx.lineTo(x - w * 0.1, oben + 52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a9d8f2";
      ctx.beginPath(); ctx.moveTo(x - w * 0.28, unten); ctx.lineTo(x - w * 0.16, unten - 6); ctx.lineTo(x - w * 0.04, unten); ctx.closePath(); ctx.fill();
    }
  }

  function walze(ctx, biome, nextBiome, misch, x, w, h, info) {
    var r = w * 0.5;
    var cy = BODEN - r + 2;
    schatten(ctx, x, w * 1.2, h);
    var paletten = [
      ["#8a8c95", "#c4c7cf", "#5b5e69"],
      ["#b87850", "#e6ad80", "#7b4a31"],
      ["#63766a", "#9bb09f", "#3d4d44"],
      ["#9bbbd4", "#e8f6ff", "#5f84a6"]
    ];
    var farben = paletten[biome].map(function (f, idx) { return farbMisch(f, paletten[nextBiome][idx], misch); });
    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(info.roll || 0);
    ctx.fillStyle = farben[2];
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = farben[0];
    ctx.beginPath(); ctx.arc(-1, -1, r - 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = farben[1];
    ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(30,30,40,0.45)"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(-r * 0.1, r * 0.16); ctx.lineTo(r * 0.2, -r * 0.12); ctx.lineTo(r * 0.56, r * 0.3); ctx.stroke();
    ctx.fillStyle = "rgba(40,40,55,0.35)";
    ctx.beginPath(); ctx.arc(r * 0.3, r * 0.34, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.16, r * 0.48, r * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function pendel(ctx, biome, nextBiome, misch, x, w, h, info) {
    var r = 25;
    var px = x + (info.dx || 0);
    var cy = BODEN - h - r;
    var felsPal = ["#6d4c33", "#c78358", "#6d4c33", "#d9f3ff"];
    var seilPal = ["#6d4c33", "#a86f45", "#3e6e3f", "#7aa9cc"];
    var c1Pal = ["#7b5a3a", "#b97a4d", "#4b6f45", "#8db8d8"];
    var c2Pal = ["#a98058", "#d99d6b", "#6f9560", "#c9e8fa"];
    var kerbePal = ["#5a3c26", "#5a3c26", "#e8c77a", "#e6f7ff"];
    var fels = farbMisch(felsPal[biome], felsPal[nextBiome], misch);
    ctx.fillStyle = fels;
    ctx.fillRect(x - 34, -6, 68, 20);
    ctx.strokeStyle = farbMisch(seilPal[biome], seilPal[nextBiome], misch);
    ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(px, cy - r + 6); ctx.stroke();
    ctx.save();
    ctx.translate(px, cy);
    ctx.rotate((info.dx || 0) * 0.008);
    var c1 = farbMisch(c1Pal[biome], c1Pal[nextBiome], misch);
    var c2 = farbMisch(c2Pal[biome], c2Pal[nextBiome], misch);
    ctx.fillStyle = c1;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c2;
    ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.28, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = farbMisch(kerbePal[biome], kerbePal[nextBiome], misch);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(r - 2, -5); ctx.lineTo(r + 10, 0); ctx.lineTo(r - 2, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function zeichneHindernis(ctx, art, biome, sx, w, h, info, nextBiome, blend) {
    info = info || {};
    if (info.zerbrochen) return;
    var nb = (nextBiome === undefined || nextBiome === null) ? biome : nextBiome;
    var misch = glattMisch(clamp(Number(blend) || 0, 0, 1));
    if (art === "stein") stein(ctx, biome, nb, misch, sx, w, h);
    else if (art === "stamm") stamm(ctx, biome, nb, misch, sx, w, h);
    else if (art === "niedrig") {
      if (misch < 0.999) {
        ctx.save(); ctx.globalAlpha = 1 - misch; niedrig(ctx, biome, sx, w, h); ctx.restore();
      }
      if (misch > 0.001 && nb !== biome) {
        ctx.save(); ctx.globalAlpha = misch; niedrig(ctx, nb, sx, w, h); ctx.restore();
      }
    } else if (art === "duck") {
      if (misch < 0.999) {
        ctx.save(); ctx.globalAlpha = 1 - misch; duckHindernis(ctx, biome, sx, w, h); ctx.restore();
      }
      if (misch > 0.001 && nb !== biome) {
        ctx.save(); ctx.globalAlpha = misch; duckHindernis(ctx, nb, sx, w, h); ctx.restore();
      }
    } else if (art === "walze") walze(ctx, biome, nb, misch, sx, w, h, info);
    else if (art === "pendel") pendel(ctx, biome, nb, misch, sx, w, h, info);
  }

  /* ------------------------------------------------------- Münzen & Extras */
  function zeichneMuenze(ctx, art, sx, sy, phase, zeit) {
    var bob = Math.sin(zeit * 3 + phase) * 3;
    ctx.save();
    ctx.translate(sx, sy + bob);
    if (art === "muenze" || art === "goldgecko") {
      var gross = art === "goldgecko";
      var r = gross ? 24 : 15;
      if (gross) {
        ctx.save(); ctx.rotate(zeit * 1.4 + phase);
        ctx.fillStyle = "rgba(255,230,130,0.35)";
        for (var s = 0; s < 8; s++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath(); ctx.moveTo(0, -r - 4); ctx.lineTo(6, -r - 16); ctx.lineTo(-6, -r - 16); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      var w = Math.max(0.22, Math.abs(Math.cos(phase)));
      ctx.scale(w, 1);
      ctx.fillStyle = "rgba(255,220,90,0.25)";
      ctx.beginPath(); ctx.arc(0, 0, r + 7, 0, Math.PI * 2); ctx.fill();
      var g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, "#fff4a8"); g.addColorStop(0.45, "#ffd23f"); g.addColorStop(1, "#d98a12");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#a8640a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r - 4, -2.2, -0.6); ctx.stroke();
      if (gross) {
        ctx.fillStyle = "#9a5c08";
        ctx.beginPath(); ctx.ellipse(-2, 3, 9, 5, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(7, -1, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#9a5c08"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(-9, 4); ctx.quadraticCurveTo(-16, 3, -16, -4); ctx.stroke();
      } else {
        ctx.fillStyle = "#9a5c08";
        ctx.font = "bold 17px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("G", 0, 1);
      }
    } else if (art === "schild") {
      ctx.fillStyle = "rgba(120,220,255,0.28)";
      ctx.beginPath(); ctx.arc(0, 0, 30 + Math.sin(zeit * 4 + phase) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#c9f2ff"; ctx.strokeStyle = "#2d8ec4"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -21); ctx.quadraticCurveTo(12, -15, 19, -14); ctx.quadraticCurveTo(18, 8, 0, 21);
      ctx.quadraticCurveTo(-18, 8, -19, -14); ctx.quadraticCurveTo(-12, -15, 0, -21); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2d8ec4"; ctx.fillRect(-3, -11, 6, 20); ctx.fillRect(-10, -4, 20, 6);
    } else if (art === "magnet") {
      ctx.fillStyle = "rgba(255,130,200,0.26)";
      ctx.beginPath(); ctx.arc(0, 0, 29 + Math.cos(zeit * 4 + phase) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e8507a"; ctx.lineWidth = 9; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.arc(0, 2, 15, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, 2); ctx.lineTo(-15, -14); ctx.moveTo(15, 2); ctx.lineTo(15, -14); ctx.stroke();
      ctx.fillStyle = "#eaf4ff"; ctx.fillRect(-20, -20, 10, 9); ctx.fillRect(10, -20, 10, 9);
      ctx.strokeStyle = "#8a2a4a"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-15, -11); ctx.lineTo(-15, -14); ctx.moveTo(15, -11); ctx.lineTo(15, -14); ctx.stroke();
    }
    ctx.restore();
  }

  function zeichnePartikel(ctx, p) {
    var a = Math.max(0, Math.min(1, p.leben / p.maxLeben));
    ctx.save();
    ctx.globalAlpha = a * (p.alpha === undefined ? 1 : p.alpha);
    if (p.art === "staub") {
      ctx.fillStyle = p.farbe || "rgba(255,240,210,0.8)";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.groesse * (1.2 - a * 0.4), 0, Math.PI * 2); ctx.fill();
    } else if (p.art === "muenze") {
      ctx.fillStyle = p.farbe || "#ffe36a";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.groesse * a, 0, Math.PI * 2); ctx.fill();
    } else if (p.art === "treffer") {
      ctx.translate(p.x, p.y); ctx.rotate(p.winkel || 0);
      ctx.strokeStyle = p.farbe || "#ffd166"; ctx.lineWidth = 3; ctx.lineCap = "round";
      var r = p.groesse * (1.6 - a);
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    } else if (p.art === "konfetti") {
      ctx.translate(p.x, p.y); ctx.rotate((p.winkel || 0) + (1 - a) * 6);
      ctx.fillStyle = p.farbe || "#ffd166";
      ctx.fillRect(-4, -2.5, 8, 5);
    } else {
      ctx.fillStyle = p.farbe || "#ffffff";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.groesse * a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

    /* ------------------------------------------------------------ Der Gecko */
  var STILE = {
    normal: { koerper: "#5fb85a", dunkel: "#2f7d45", hell: "#a8e37f", bauch: "#f6e3a3", kamm: "#f29b38", fleck: "#2e7a45", wange: "#f5a26b", pupille: "#1d2a20" },
    maedchen: { koerper: "#ef7fae", dunkel: "#b84a7c", hell: "#ffc4dc", bauch: "#fff0d8", kamm: "#ffd166", fleck: "#c2547e", wange: "#ff9ab8", pupille: "#3a1d2e" },
    buben: { koerper: "#3f9fd4", dunkel: "#1f5f94", hell: "#93d9f7", bauch: "#e8f6d9", kamm: "#ff8a3d", fleck: "#1f5f94", wange: "#7fd0ff", pupille: "#132b40" },
    geist: { koerper: "#8fe9ff", dunkel: "#3d9ed6", hell: "#e2fbff", bauch: "#c2f3ff", kamm: "#ffffff", fleck: "#4db5e8", wange: "#b9f4ff", pupille: "#215a7d" }
  };

  function geckoBein(ctx, hx, hy, fx, fy, kx, ky, farbe, breite) {
    ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = farbe;
    ctx.beginPath(); ctx.ellipse(fx + 4, fy + 1, 8, 4.5, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx + 10, fy + 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx + 12, fy - 1, 2, 0, Math.PI * 2); ctx.fill();
  }

  function zeichneGeckoNormal(ctx, sx, feetY, stil, z) {
    z = z || {};
    var anim = z.anim || "lauf";
    var t = z.t || 0;
    var phase = t * 13;
    var pal = STILE[z.geist ? "geist" : "normal"];
    // Schatten auf dem Boden
    if (!z.geist) {
      var gy = z.groundY === undefined ? BODEN : z.groundY;
      var luft = Math.max(0, gy - feetY);
      if (feetY < gy + 46) {
        var sch = Math.max(0.35, 1 - luft / 260);
        ctx.save();
        ctx.globalAlpha = 0.22 * sch;
        ctx.fillStyle = "#000000";
        ctx.beginPath(); ctx.ellipse(sx, gy + 3, 32 * sch, 8 * sch, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.globalAlpha = z.alpha === undefined ? 1 : z.alpha;
    if (z.geist) { ctx.shadowColor = "rgba(130,235,255,0.9)"; ctx.shadowBlur = 14; }
    ctx.translate(sx, feetY);

    var lauf = anim === "lauf" || anim === "stehen";
    var sprung = anim === "sprung";
    var rutsch = anim === "rutsch";
    var treffer = anim === "treffer";
    var bob = lauf ? Math.sin(phase * 2) * 2.2 : 0;
    ctx.translate(0, bob);
    if (treffer) {
      ctx.translate(0, -42); ctx.rotate(z.spin || 0); ctx.translate(0, 42);
    } else if (sprung) {
      var rot = Math.max(-0.22, Math.min(0.26, (z.vy || 0) * 0.00024));
      ctx.translate(0, -42); ctx.rotate(rot); ctx.translate(0, 42);
    } else if (rutsch) {
      ctx.translate(4, 2); ctx.rotate(-0.12); ctx.scale(1.08, 0.56);
    }

    // --- Schwanz
    var sw = lauf ? Math.sin(phase) * 9 : 0;
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 14; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-28, -46);
    if (rutsch) { ctx.quadraticCurveTo(-58, -22 + sw * 0.4, -88, -10); }
    else if (sprung) { ctx.quadraticCurveTo(-62, -44, -82, -70 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-60, -38, -78, -64 + sw); }
    ctx.stroke();
    ctx.strokeStyle = pal.koerper; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-28, -46);
    if (rutsch) { ctx.quadraticCurveTo(-58, -22 + sw * 0.4, -88, -10); }
    else if (sprung) { ctx.quadraticCurveTo(-62, -44, -82, -70 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-60, -38, -78, -64 + sw); }
    ctx.stroke();

    // --- Beine hinten (fern)
    if (rutsch) {
      geckoBein(ctx, -20, -30, -52, -8, -34, -18, pal.dunkel, 9);
      geckoBein(ctx, 14, -30, 46, -8, 30, -18, pal.dunkel, 9);
    } else if (sprung) {
      geckoBein(ctx, -18, -32, -36, -10, -24, -24, pal.dunkel, 9);
      geckoBein(ctx, 14, -30, 28, -20, 20, -32, pal.dunkel, 9);
    } else if (treffer) {
      geckoBein(ctx, -18, -32, -26, -12, -22, -24, pal.dunkel, 9);
      geckoBein(ctx, 14, -30, 24, -10, 20, -24, pal.dunkel, 9);
    } else {
      var b1 = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
      geckoBein(ctx, -18, -32, -18 + b1 * 21, -2 - Math.max(0, Math.cos(phase)) * 9, -16 + b1 * 10, -18, pal.dunkel, 9);
      geckoBein(ctx, 14, -30, 14 + b2 * 21, -2 - Math.max(0, -Math.cos(phase)) * 9, 14 + b2 * 10, -17, pal.dunkel, 9);
    }

    // --- Körper
    var bg = ctx.createLinearGradient(-34, -72, 26, -26);
    bg.addColorStop(0, pal.hell); bg.addColorStop(0.45, pal.koerper); bg.addColorStop(1, pal.dunkel);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(-2, -50, 35, 23, -0.1, 0, Math.PI * 2); ctx.fill();
    // Bauch
    ctx.fillStyle = pal.bauch;
    ctx.beginPath(); ctx.ellipse(-4, -42, 25, 12.5, -0.12, 0, Math.PI * 2); ctx.fill();
    // Rückenkamm
    ctx.fillStyle = pal.kamm;
    for (var k = 0; k < 4; k++) {
      var kx = -26 + k * 13, ky = -68 + k * 3.1;
      ctx.beginPath(); ctx.moveTo(kx - 5, ky + 5); ctx.lineTo(kx, ky - 6); ctx.lineTo(kx + 6, ky + 5); ctx.closePath(); ctx.fill();
    }
    // Flecken
    ctx.fillStyle = pal.fleck;
    ctx.globalAlpha *= 0.55;
    ctx.beginPath(); ctx.arc(-20, -58, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-6, -62, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-14, -46, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha /= 0.55;

    // --- Kopf
    ctx.fillStyle = pal.koerper;
    ctx.beginPath(); ctx.ellipse(27, -66, 25, 21, -0.1, 0, Math.PI * 2); ctx.fill();
    // Schnauze
    ctx.fillStyle = pal.koerper;
    ctx.beginPath();
    ctx.moveTo(32, -82); ctx.quadraticCurveTo(56, -82, 62, -64);
    ctx.quadraticCurveTo(64, -52, 48, -48); ctx.quadraticCurveTo(30, -46, 22, -54); ctx.closePath(); ctx.fill();
    // Kehle / Kinn hell
    ctx.fillStyle = pal.bauch;
    ctx.beginPath();
    ctx.moveTo(28, -54); ctx.quadraticCurveTo(46, -48, 60, -58);
    ctx.quadraticCurveTo(58, -48, 46, -46); ctx.quadraticCurveTo(34, -45, 24, -50); ctx.closePath(); ctx.fill();
    // Mund
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(38, -53); ctx.quadraticCurveTo(48, -49, 57, -55); ctx.stroke();
    // Nasenloch
    ctx.fillStyle = pal.dunkel; ctx.beginPath(); ctx.arc(56, -64, 1.8, 0, Math.PI * 2); ctx.fill();
    // Wange
    ctx.fillStyle = pal.wange; ctx.globalAlpha *= 0.55;
    ctx.beginPath(); ctx.ellipse(30, -57, 6.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha /= 0.55;
    // Auge
    if (treffer) {
      ctx.strokeStyle = pal.pupille; ctx.lineWidth = 3.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(33, -76); ctx.lineTo(44, -65); ctx.moveTo(44, -76); ctx.lineTo(33, -65); ctx.stroke();
    } else {
      ctx.fillStyle = "#fffaf0";
      ctx.beginPath(); ctx.arc(38, -70, 9.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(38, -70, 9.5, 0, Math.PI * 2); ctx.stroke();
      if ((z.blink || 0) > 0) {
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(31, -70); ctx.lineTo(45, -70); ctx.stroke();
      } else {
        var blick = z.blick || 0;
        ctx.fillStyle = pal.pupille;
        ctx.beginPath(); ctx.ellipse(40 + blick, -70, 4.8, 6.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(41.5 + blick, -73, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      // Augenbraue
      ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(29, -81); ctx.quadraticCurveTo(37, -84, 45, -80); ctx.stroke();
    }
    // Kopfkamm
    ctx.fillStyle = pal.kamm;
    ctx.beginPath(); ctx.moveTo(8, -80); ctx.lineTo(12, -93); ctx.lineTo(20, -83); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, -84); ctx.lineTo(26, -95); ctx.lineTo(32, -84); ctx.closePath(); ctx.fill();
    // --- Beine vorne (nah)
    ctx.fillStyle = pal.koerper;
    if (rutsch) {
      geckoBein(ctx, -16, -30, -56, -4, -36, -16, pal.koerper, 10);
      geckoBein(ctx, 16, -28, 48, -4, 32, -16, pal.koerper, 10);
      // kleiner Arm vorn
      geckoBein(ctx, 24, -34, 42, -22, 34, -28, pal.koerper, 8);
    } else if (sprung) {
      geckoBein(ctx, -16, -32, -38, -12, -26, -24, pal.koerper, 10);
      geckoBein(ctx, 16, -30, 30, -22, 22, -32, pal.koerper, 10);
      geckoBein(ctx, 22, -54, 48, -64, 36, -60, pal.koerper, 8);
      ctx.fillStyle = pal.koerper;
    } else if (treffer) {
      geckoBein(ctx, -16, -32, -30, -10, -24, -24, pal.koerper, 10);
      geckoBein(ctx, 16, -30, 30, -10, 24, -24, pal.koerper, 10);
      geckoBein(ctx, 22, -54, 44, -46, 34, -50, pal.koerper, 8);
    } else {
      var v1 = Math.sin(phase + Math.PI), v2 = Math.sin(phase);
      geckoBein(ctx, -14, -32, -14 + v1 * 23, -2 - Math.max(0, -Math.cos(phase)) * 9, -14 + v1 * 11, -18, pal.koerper, 10);
      geckoBein(ctx, 16, -30, 16 + v2 * 23, -2 - Math.max(0, Math.cos(phase)) * 9, 16 + v2 * 11, -17, pal.koerper, 10);
      // Arm vorn schwingt gegenläufig
      var arm = Math.sin(phase + 0.4) * 8;
      geckoBein(ctx, 22, -53, 36 + arm, -40 + Math.abs(arm) * 0.2, 30 + arm * 0.5, -47, pal.koerper, 8);
    }
    ctx.restore();

    // --- Schild & Magnet (außerhalb der Rutsch-Verzerrung)
    if (z.schild || z.schildBlinken) {
      var cy = rutsch ? -22 : -46;
      ctx.save();
      ctx.translate(sx, feetY + cy);
      var r = 62 + Math.sin(t * 5) * 3;
      var sg = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
      sg.addColorStop(0, "rgba(140,230,255,0)"); sg.addColorStop(0.8, "rgba(140,230,255,0.28)"); sg.addColorStop(1, "rgba(220,250,255,0.72)");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = z.schildBlinken ? "rgba(160,235,255,0.5)" : "rgba(225,250,255,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, t * 1.5, t * 1.5 + 4.2); ctx.stroke();
      ctx.restore();
    }
    if (z.magnet > 0) {
      ctx.save();
      ctx.translate(sx, feetY - 46);
      for (var q = 0; q < 3; q++) {
        var wa = t * 3.2 + q * 2.1;
        ctx.fillStyle = q === 1 ? "rgba(255,150,220,0.95)" : "rgba(140,235,255,0.95)";
        ctx.beginPath(); ctx.arc(Math.cos(wa) * 48, Math.sin(wa) * 52, 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,160,220,0.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(t * 4) * 4, t * 1.2, t * 1.2 + 1.6); ctx.stroke();
      ctx.restore();
    }
  }

  /* ---------------------------------------------------- Mädchen & Buben */
  function geckoSchattenZeichnen(ctx, sx, feetY, z) {
    if (z.geist) return;
    var gy = z.groundY === undefined ? BODEN : z.groundY;
    var luft = Math.max(0, gy - feetY);
    if (feetY < gy + 46) {
      var sch = Math.max(0.35, 1 - luft / 260);
      ctx.save();
      ctx.globalAlpha = 0.22 * sch;
      ctx.fillStyle = "#000000";
      ctx.beginPath(); ctx.ellipse(sx, gy + 3, 32 * sch, 8 * sch, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function geckoExtrasZeichnen(ctx, sx, feetY, t, rutsch, z) {
    if (z.schild || z.schildBlinken) {
      var cy = rutsch ? -22 : -46;
      ctx.save();
      ctx.translate(sx, feetY + cy);
      var r = 62 + Math.sin(t * 5) * 3;
      var sg = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
      sg.addColorStop(0, "rgba(140,230,255,0)"); sg.addColorStop(0.8, "rgba(140,230,255,0.28)"); sg.addColorStop(1, "rgba(220,250,255,0.72)");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = z.schildBlinken ? "rgba(160,235,255,0.5)" : "rgba(225,250,255,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, t * 1.5, t * 1.5 + 4.2); ctx.stroke();
      ctx.restore();
    }
    if (z.magnet > 0) {
      ctx.save();
      ctx.translate(sx, feetY - 46);
      for (var q = 0; q < 3; q++) {
        var wa = t * 3.2 + q * 2.1;
        ctx.fillStyle = q === 1 ? "rgba(255,150,220,0.95)" : "rgba(140,235,255,0.95)";
        ctx.beginPath(); ctx.arc(Math.cos(wa) * 48, Math.sin(wa) * 52, 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,160,220,0.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 44 + Math.sin(t * 4) * 4, t * 1.2, t * 1.2 + 1.6); ctx.stroke();
      ctx.restore();
    }
  }

  function bubenBein(ctx, hx, hy, fx, fy, kx, ky, farbe, breite, schuh, akzent) {
    ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.fillStyle = schuh;
    ctx.beginPath(); ctx.ellipse(fx + 5, fy + 1, 10, 5.2, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = akzent;
    ctx.beginPath(); ctx.ellipse(fx + 5, fy + 3.2, 9.5, 2.2, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = farbe;
    ctx.beginPath(); ctx.arc(fx + 12, fy + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  function bubenArm(ctx, hx, hy, fx, fy, kx, ky, farbe, breite, akzent) {
    ctx.strokeStyle = farbe; ctx.lineWidth = breite; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    var wx = fx + (kx - fx) * 0.3, wy = fy + (ky - fy) * 0.3;
    ctx.strokeStyle = akzent; ctx.lineWidth = breite * 0.95; ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(wx - 2.5, wy - 2.5); ctx.lineTo(wx + 2.5, wy + 2.5); ctx.stroke();
    ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(fx, fy, breite * 0.52, 0, Math.PI * 2); ctx.fill();
  }

  function zeichneGeckoMaedchen(ctx, sx, feetY, stil, z) {
    z = z || {};
    var anim = z.anim || "lauf";
    var t = z.t || 0;
    var phase = t * 13;
    var pal = z.geist ? STILE.geist : STILE.maedchen;
    var schleife = z.geist ? pal.kamm : "#ff6aa8";
    var schleifeHell = z.geist ? pal.hell : "#ffd3e6";
    var herz = z.geist ? pal.kamm : "#ff5f9e";
    geckoSchattenZeichnen(ctx, sx, feetY, z);
    ctx.save();
    ctx.globalAlpha = z.alpha === undefined ? 1 : z.alpha;
    if (z.geist) { ctx.shadowColor = "rgba(130,235,255,0.9)"; ctx.shadowBlur = 14; }
    ctx.translate(sx, feetY);

    var lauf = anim === "lauf" || anim === "stehen";
    var sprung = anim === "sprung";
    var rutsch = anim === "rutsch";
    var treffer = anim === "treffer";
    var bob = lauf ? Math.sin(phase * 2) * 3.0 : 0;
    ctx.translate(0, bob);
    if (treffer) {
      ctx.translate(0, -42); ctx.rotate(z.spin || 0); ctx.translate(0, 42);
    } else if (sprung) {
      var rot = Math.max(-0.24, Math.min(0.28, (z.vy || 0) * 0.00026));
      ctx.translate(0, -42); ctx.rotate(rot); ctx.translate(0, 42);
    } else if (rutsch) {
      ctx.translate(4, 2); ctx.rotate(-0.10); ctx.scale(1.06, 0.58);
    } else if (lauf) {
      ctx.rotate(Math.sin(phase) * 0.025);
    }

    // --- geschwungener Schwanz mit Herzspitze
    var sw = lauf ? Math.sin(phase) * 11 : (sprung ? Math.sin(phase * 0.5) * 5 : 0);
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-24, -44);
    if (rutsch) { ctx.quadraticCurveTo(-54, -20 + sw * 0.3, -84, -10); }
    else if (sprung) { ctx.quadraticCurveTo(-58, -42, -78, -72 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-58, -38, -76, -58 + sw); }
    ctx.stroke();
    ctx.strokeStyle = pal.koerper; ctx.lineWidth = 8.5;
    ctx.beginPath(); ctx.moveTo(-24, -44);
    if (rutsch) { ctx.quadraticCurveTo(-54, -20 + sw * 0.3, -84, -10); }
    else if (sprung) { ctx.quadraticCurveTo(-58, -42, -78, -72 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-58, -38, -76, -58 + sw); }
    ctx.stroke();
    var hx = rutsch ? -86 : (sprung ? -80 : -78);
    var hy = rutsch ? -8 : (sprung ? -74 + sw * 0.4 : -60 + sw);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(rutsch ? 0.5 : (sprung ? -0.5 : 0.2 + Math.sin(phase) * 0.12));
    ctx.fillStyle = herz;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-10, -3, -8, -11, -2, -8);
    ctx.bezierCurveTo(0, -7, 0, -6, 0, -6);
    ctx.bezierCurveTo(0, -6, 0, -7, 2, -8);
    ctx.bezierCurveTo(8, -11, 10, -3, 0, 5);
    ctx.closePath(); ctx.fill();
    if (!z.geist) { ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.ellipse(-3, -4, 2, 1.4, -0.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();

    // --- Beine hinten
    if (rutsch) {
      geckoBein(ctx, -18, -28, -48, -8, -32, -18, pal.dunkel, 7.5);
      geckoBein(ctx, 12, -28, 42, -8, 28, -18, pal.dunkel, 7.5);
    } else if (sprung) {
      geckoBein(ctx, -16, -30, -34, -14, -24, -24, pal.dunkel, 7.5);
      geckoBein(ctx, 12, -28, 24, -18, 18, -30, pal.dunkel, 7.5);
    } else if (treffer) {
      geckoBein(ctx, -16, -30, -26, -12, -22, -24, pal.dunkel, 7.5);
      geckoBein(ctx, 12, -28, 22, -10, 18, -24, pal.dunkel, 7.5);
    } else {
      var b1 = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
      geckoBein(ctx, -16, -30, -16 + b1 * 18, -2 - Math.max(0, Math.cos(phase)) * 7, -14 + b1 * 9, -17, pal.dunkel, 7.5);
      geckoBein(ctx, 12, -28, 12 + b2 * 18, -2 - Math.max(0, -Math.cos(phase)) * 7, 12 + b2 * 9, -16, pal.dunkel, 7.5);
    }

    // --- runder Körper
    var bg = ctx.createLinearGradient(-32, -70, 24, -26);
    bg.addColorStop(0, pal.hell); bg.addColorStop(0.45, pal.koerper); bg.addColorStop(1, pal.dunkel);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(-2, -48, 33, 22, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.bauch;
    ctx.beginPath(); ctx.ellipse(-2, -40, 22, 11.5, -0.1, 0, Math.PI * 2); ctx.fill();
    // weiche Rückenwölbungen
    ctx.fillStyle = pal.hell;
    for (var k = 0; k < 3; k++) {
      var kx = -24 + k * 13, ky = -66 + k * 2.4;
      ctx.beginPath(); ctx.arc(kx, ky, 5.5, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = pal.fleck; ctx.globalAlpha *= 0.4;
    ctx.beginPath(); ctx.arc(-18, -56, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-5, -60, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-12, -45, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha /= 0.4;

    // --- Rüschenröckchen
    var sway = lauf ? Math.sin(phase * 2 + 0.5) * 2 : (sprung ? -3 : (rutsch ? 4 : 0));
    ctx.fillStyle = schleifeHell;
    ctx.beginPath();
    ctx.moveTo(-26, -36);
    ctx.quadraticCurveTo(-2, -30, 20, -36);
    ctx.quadraticCurveTo(24 + sway, -27, 16 + sway, -22);
    ctx.quadraticCurveTo(8 + sway, -26, 2 + sway, -21);
    ctx.quadraticCurveTo(-6 + sway, -26, -12 + sway, -21);
    ctx.quadraticCurveTo(-20 + sway, -26, -28 + sway, -23);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = schleife; ctx.lineWidth = 2; ctx.stroke();

    // --- großer runder Kopf
    ctx.fillStyle = pal.koerper;
    ctx.beginPath(); ctx.ellipse(24, -66, 27, 23, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(47, -58, 16, 12.5, 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.bauch;
    ctx.beginPath(); ctx.ellipse(42, -51, 15, 6.5, 0.05, 0, Math.PI * 2); ctx.fill();
    // rosa Wangen
    ctx.fillStyle = pal.wange; ctx.globalAlpha *= 0.65;
    ctx.beginPath(); ctx.ellipse(19, -57, 6.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(51, -55, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha /= 0.65;
    // Mund
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 2.1; ctx.lineCap = "round";
    if (sprung) {
      ctx.fillStyle = "#7a2a4a";
      ctx.beginPath(); ctx.ellipse(45, -51, 5.5, 4.2, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(45, -51, 5.5, 4.2, 0.1, 0, Math.PI * 2); ctx.stroke();
    } else if (treffer) {
      ctx.beginPath(); ctx.moveTo(40, -52); ctx.quadraticCurveTo(45, -48, 50, -52); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(38, -53); ctx.quadraticCurveTo(45, -48, 54, -53); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(54, -53); ctx.lineTo(56, -55); ctx.stroke();
    }
    ctx.fillStyle = pal.dunkel; ctx.beginPath(); ctx.arc(59, -61, 1.6, 0, Math.PI * 2); ctx.fill();
    // große freundliche Augen
    var augen = [[25, -71, 9.5], [44, -69, 8.5]];
    for (var ai = 0; ai < 2; ai++) {
      var ax = augen[ai][0], ay = augen[ai][1], ar = augen[ai][2];
      if (treffer) {
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.55, ay - ar * 0.55); ctx.lineTo(ax + ar * 0.55, ay + ar * 0.55);
        ctx.moveTo(ax + ar * 0.55, ay - ar * 0.55); ctx.lineTo(ax - ar * 0.55, ay + ar * 0.55); ctx.stroke();
      } else if ((z.blink || 0) > 0) {
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 2.6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.75, ay); ctx.quadraticCurveTo(ax, ay + ar * 0.35, ax + ar * 0.75, ay); ctx.stroke();
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(ax + ar * 0.65, ay + 1); ctx.lineTo(ax + ar * 0.95, ay - 2); ctx.stroke();
      } else {
        ctx.fillStyle = "#fffaf5"; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
        var blick = z.blick || 0;
        ctx.fillStyle = pal.pupille; ctx.beginPath(); ctx.ellipse(ax + 1.5 + blick * 0.8, ay + 0.5, ar * 0.52, ar * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(ax + ar * 0.18 + blick * 0.8, ay - ar * 0.28, ar * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.beginPath(); ctx.arc(ax - ar * 0.25 + blick * 0.8, ay + ar * 0.3, ar * 0.14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 1.8; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.55, ay - ar * 0.78); ctx.lineTo(ax - ar * 0.85, ay - ar * 1.05); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.15, ay - ar * 0.95); ctx.lineTo(ax - ar * 0.3, ay - ar * 1.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ax + ar * 0.35, ay - ar * 0.88); ctx.lineTo(ax + ar * 0.55, ay - ar * 1.15); ctx.stroke();
      }
    }
    // feine Brauen
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(16, -82); ctx.quadraticCurveTo(24, -86, 32, -82); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(37, -81); ctx.quadraticCurveTo(44, -84, 51, -80); ctx.stroke();
    // Schleifchen
    var bowW = Math.sin(phase * 2 + 0.6) * 0.12 + (sprung ? -0.18 : (rutsch ? 0.25 : 0));
    ctx.save(); ctx.translate(10, -88); ctx.rotate(bowW);
    ctx.fillStyle = schleife; ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-2, 2); ctx.quadraticCurveTo(-10, 12, -16, 10); ctx.quadraticCurveTo(-10, 6, -5, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, 2); ctx.quadraticCurveTo(10, 12, 16, 8); ctx.quadraticCurveTo(9, 5, 5, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = schleife;
    ctx.beginPath(); ctx.ellipse(-9, -2, 9, 6.5, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -2, 9, 6.5, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = schleifeHell;
    ctx.beginPath(); ctx.ellipse(-9, -3, 4.5, 3, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -3, 4.5, 3, 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = schleifeHell; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();

    // --- Beine und Ärmchen vorn
    if (rutsch) {
      geckoBein(ctx, -14, -28, -50, -4, -34, -16, pal.koerper, 8.5);
      geckoBein(ctx, 14, -26, 44, -4, 30, -16, pal.koerper, 8.5);
      geckoBein(ctx, 22, -34, 38, -22, 32, -28, pal.koerper, 7);
    } else if (sprung) {
      geckoBein(ctx, -14, -30, -34, -12, -24, -24, pal.koerper, 8.5);
      geckoBein(ctx, 14, -28, 28, -20, 20, -30, pal.koerper, 8.5);
      geckoBein(ctx, 20, -50, 42, -66, 32, -58, pal.koerper, 7);
      geckoBein(ctx, -6, -48, -26, -62, -16, -55, pal.koerper, 7);
    } else if (treffer) {
      geckoBein(ctx, -14, -30, -28, -10, -22, -22, pal.koerper, 8.5);
      geckoBein(ctx, 14, -28, 28, -10, 22, -22, pal.koerper, 8.5);
      geckoBein(ctx, 20, -50, 40, -42, 30, -46, pal.koerper, 7);
    } else {
      var v1 = Math.sin(phase + Math.PI), v2 = Math.sin(phase);
      geckoBein(ctx, -12, -30, -12 + v1 * 19, -2 - Math.max(0, -Math.cos(phase)) * 7, -12 + v1 * 9, -17, pal.koerper, 8.5);
      geckoBein(ctx, 14, -28, 14 + v2 * 19, -2 - Math.max(0, Math.cos(phase)) * 7, 14 + v2 * 9, -16, pal.koerper, 8.5);
      var arm = Math.sin(phase + 0.4) * 7;
      geckoBein(ctx, 20, -49, 34 + arm, -38 + Math.abs(arm) * 0.2, 28 + arm * 0.5, -44, pal.koerper, 7);
    }
    ctx.restore();
    geckoExtrasZeichnen(ctx, sx, feetY, t, rutsch, z);
  }

  function zeichneGeckoBuben(ctx, sx, feetY, stil, z) {
    z = z || {};
    var anim = z.anim || "lauf";
    var t = z.t || 0;
    var phase = t * 13;
    var pal = z.geist ? STILE.geist : STILE.buben;
    var cap = z.geist ? pal.dunkel : "#16324f";
    var capHell = z.geist ? pal.hell : "#2a557f";
    var akzent = z.geist ? pal.kamm : "#ff8a3d";
    var schuh = z.geist ? pal.hell : "#f4f7fb";
    var schuhAkzent = z.geist ? pal.koerper : "#ff8a3d";
    geckoSchattenZeichnen(ctx, sx, feetY, z);
    ctx.save();
    ctx.globalAlpha = z.alpha === undefined ? 1 : z.alpha;
    if (z.geist) { ctx.shadowColor = "rgba(130,235,255,0.9)"; ctx.shadowBlur = 14; }
    ctx.translate(sx, feetY);

    var lauf = anim === "lauf" || anim === "stehen";
    var sprung = anim === "sprung";
    var rutsch = anim === "rutsch";
    var treffer = anim === "treffer";
    var bob = lauf ? Math.sin(phase * 2) * 2.4 : 0;
    ctx.translate(0, bob);
    if (treffer) {
      ctx.translate(0, -42); ctx.rotate(z.spin || 0); ctx.translate(0, 42);
    } else if (sprung) {
      var rot = Math.max(-0.28, Math.min(0.30, (z.vy || 0) * 0.00028));
      ctx.translate(0, -42); ctx.rotate(rot); ctx.translate(0, 42);
    } else if (rutsch) {
      ctx.translate(6, 2); ctx.rotate(-0.16); ctx.scale(1.10, 0.54);
    } else if (lauf) {
      ctx.rotate(0.035 + Math.sin(phase) * 0.018);
    }

    // --- kräftiger Schwanz mit Blitzspitze
    var sw = lauf ? Math.sin(phase + 0.3) * 10 : (sprung ? Math.sin(phase * 0.5) * 4 : 0);
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 15; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(-26, -46);
    if (rutsch) { ctx.lineTo(-58, -24); ctx.lineTo(-86, -14); }
    else if (sprung) { ctx.lineTo(-56, -46); ctx.lineTo(-82, -72 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-58, -38, -78, -62 + sw); }
    ctx.stroke();
    ctx.strokeStyle = pal.koerper; ctx.lineWidth = 9.5;
    ctx.beginPath(); ctx.moveTo(-26, -46);
    if (rutsch) { ctx.lineTo(-58, -24); ctx.lineTo(-86, -14); }
    else if (sprung) { ctx.lineTo(-56, -46); ctx.lineTo(-82, -72 + sw * 0.4); }
    else { ctx.quadraticCurveTo(-58, -38, -78, -62 + sw); }
    ctx.stroke();
    var bx = rutsch ? -88 : (sprung ? -84 : -80);
    var by = rutsch ? -12 : (sprung ? -74 + sw * 0.4 : -64 + sw);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(rutsch ? 0.3 : (sprung ? -0.5 : 0.15));
    ctx.fillStyle = akzent;
    ctx.beginPath(); ctx.moveTo(-2, -12); ctx.lineTo(8, -2); ctx.lineTo(2, -1); ctx.lineTo(7, 10); ctx.lineTo(-6, 0); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
    ctx.restore();

    // --- Beine hinten
    if (rutsch) {
      bubenBein(ctx, -20, -30, -58, -8, -38, -18, pal.dunkel, 9, schuh, schuhAkzent);
      bubenBein(ctx, 12, -28, 44, -8, 28, -18, pal.dunkel, 9, schuh, schuhAkzent);
    } else if (sprung) {
      bubenBein(ctx, -18, -32, -38, -12, -26, -24, pal.dunkel, 9, schuh, schuhAkzent);
      bubenBein(ctx, 14, -30, 30, -20, 22, -32, pal.dunkel, 9, schuh, schuhAkzent);
    } else if (treffer) {
      bubenBein(ctx, -18, -32, -28, -12, -24, -24, pal.dunkel, 9, schuh, schuhAkzent);
      bubenBein(ctx, 14, -30, 26, -10, 22, -24, pal.dunkel, 9, schuh, schuhAkzent);
    } else {
      var b1 = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
      bubenBein(ctx, -18, -32, -18 + b1 * 25, -2 - Math.max(0, Math.cos(phase)) * 10, -16 + b1 * 12, -18, pal.dunkel, 9, schuh, schuhAkzent);
      bubenBein(ctx, 14, -30, 14 + b2 * 25, -2 - Math.max(0, -Math.cos(phase)) * 10, 14 + b2 * 12, -17, pal.dunkel, 9, schuh, schuhAkzent);
    }

    // --- sportlicher Körper
    var bg = ctx.createLinearGradient(-34, -72, 26, -26);
    bg.addColorStop(0, pal.hell); bg.addColorStop(0.45, pal.koerper); bg.addColorStop(1, pal.dunkel);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(-2, -50, 35, 21, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.bauch;
    ctx.beginPath(); ctx.ellipse(-2, -42, 23, 10.5, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = akzent; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(8, -58); ctx.quadraticCurveTo(16, -50, 10, -40); ctx.stroke();
    // Zackenkamm
    ctx.fillStyle = pal.kamm;
    for (var k = 0; k < 4; k++) {
      var kx = -28 + k * 13, ky = -67 + k * 2.8;
      ctx.beginPath(); ctx.moveTo(kx - 5, ky + 5); ctx.lineTo(kx, ky - 8); ctx.lineTo(kx + 6, ky + 5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = pal.fleck; ctx.globalAlpha *= 0.5;
    ctx.beginPath(); ctx.arc(-20, -58, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-6, -62, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha /= 0.5;

    // --- Kopf mit selbstbewusstem Ausdruck
    ctx.fillStyle = pal.koerper;
    ctx.beginPath(); ctx.ellipse(26, -66, 25, 21, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(32, -82); ctx.quadraticCurveTo(56, -82, 64, -65);
    ctx.quadraticCurveTo(66, -54, 50, -49); ctx.quadraticCurveTo(32, -46, 22, -54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.bauch;
    ctx.beginPath(); ctx.moveTo(30, -54); ctx.quadraticCurveTo(48, -48, 62, -58); ctx.quadraticCurveTo(60, -48, 48, -46); ctx.quadraticCurveTo(36, -45, 26, -50); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = akzent; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(16, -58); ctx.lineTo(22, -54); ctx.lineTo(18, -51); ctx.stroke();
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    if (sprung) {
      ctx.fillStyle = "#1b3550"; ctx.beginPath(); ctx.ellipse(46, -52, 6, 4.5, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(46, -52, 6, 4.5, 0.1, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(50, -55); ctx.lineTo(52, -50); ctx.lineTo(54, -55); ctx.closePath(); ctx.fill();
    } else if (treffer) {
      ctx.beginPath(); ctx.moveTo(40, -52); ctx.quadraticCurveTo(46, -48, 52, -52); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(38, -54); ctx.quadraticCurveTo(48, -50, 58, -57); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(58, -57); ctx.lineTo(60, -59); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(50, -52); ctx.lineTo(52, -48); ctx.lineTo(54, -52); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = pal.dunkel; ctx.beginPath(); ctx.arc(58, -64, 1.8, 0, Math.PI * 2); ctx.fill();
    // markante Augen
    var augen = [[29, -72, 8.8], [47, -70, 7.8]];
    for (var ai = 0; ai < 2; ai++) {
      var ax = augen[ai][0], ay = augen[ai][1], ar = augen[ai][2];
      if (treffer) {
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.55, ay - ar * 0.55); ctx.lineTo(ax + ar * 0.55, ay + ar * 0.55);
        ctx.moveTo(ax + ar * 0.55, ay - ar * 0.55); ctx.lineTo(ax - ar * 0.55, ay + ar * 0.55); ctx.stroke();
      } else if ((z.blink || 0) > 0) {
        ctx.strokeStyle = pal.pupille; ctx.lineWidth = 2.6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ax - ar * 0.75, ay); ctx.lineTo(ax + ar * 0.75, ay); ctx.stroke();
      } else {
        ctx.fillStyle = "#fffdf4"; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.stroke();
        var blick = z.blick || 0;
        ctx.fillStyle = pal.pupille; ctx.beginPath(); ctx.ellipse(ax + 1.8 + blick * 0.8, ay + 0.4, ar * 0.48, ar * 0.68, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(ax + ar * 0.2 + blick * 0.8, ay - ar * 0.3, ar * 0.24, 0, Math.PI * 2); ctx.fill();
      }
    }
    // schräge, coole Brauen
    ctx.strokeStyle = pal.dunkel; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(19, -82); ctx.lineTo(34, -77); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(40, -78); ctx.lineTo(54, -82); ctx.stroke();
    // wilde Haare unter der Kappe
    ctx.fillStyle = pal.kamm;
    ctx.beginPath(); ctx.moveTo(34, -84); ctx.lineTo(44, -96); ctx.lineTo(44, -82); ctx.lineTo(54, -90); ctx.lineTo(50, -78); ctx.closePath(); ctx.fill();
    // coole Kappe (verkehrt herum)
    var capW = Math.sin(phase * 2 + 0.4) * 0.05 + (sprung ? -0.12 : (rutsch ? 0.16 : 0));
    ctx.save(); ctx.translate(16, -80); ctx.rotate(capW);
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.moveTo(-22, -4); ctx.quadraticCurveTo(-22, -18, 0, -18); ctx.quadraticCurveTo(22, -18, 22, -4); ctx.quadraticCurveTo(0, 4, -22, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = akzent;
    ctx.beginPath(); ctx.moveTo(-18, -2); ctx.quadraticCurveTo(-36, -4, -40, 2); ctx.quadraticCurveTo(-32, 6, -16, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = capHell; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(0, -16, 10, -12); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(8, -5); ctx.lineTo(4, -4); ctx.lineTo(7, 2); ctx.lineTo(-2, -6); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = akzent; ctx.beginPath(); ctx.arc(0, -16, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // --- Beine und Arme vorn
    if (rutsch) {
      bubenBein(ctx, -16, -30, -60, -4, -38, -16, pal.koerper, 10, schuh, schuhAkzent);
      bubenBein(ctx, 14, -28, 46, -4, 30, -16, pal.koerper, 10, schuh, schuhAkzent);
      bubenArm(ctx, 18, -40, -2, -28, 8, -34, pal.koerper, 8, akzent);
    } else if (sprung) {
      bubenBein(ctx, -16, -32, -38, -12, -26, -24, pal.koerper, 10, schuh, schuhAkzent);
      bubenBein(ctx, 16, -30, 30, -20, 22, -32, pal.koerper, 10, schuh, schuhAkzent);
      bubenArm(ctx, 22, -52, 48, -66, 36, -60, pal.koerper, 8, akzent);
      bubenArm(ctx, -8, -50, -28, -62, -18, -56, pal.koerper, 8, akzent);
    } else if (treffer) {
      bubenBein(ctx, -16, -32, -30, -10, -24, -24, pal.koerper, 10, schuh, schuhAkzent);
      bubenBein(ctx, 16, -30, 30, -10, 24, -24, pal.koerper, 10, schuh, schuhAkzent);
      bubenArm(ctx, 22, -52, 44, -44, 34, -48, pal.koerper, 8, akzent);
    } else {
      var v1 = Math.sin(phase + Math.PI), v2 = Math.sin(phase);
      bubenBein(ctx, -16, -32, -16 + v1 * 26, -2 - Math.max(0, -Math.cos(phase)) * 10, -16 + v1 * 12, -18, pal.koerper, 10, schuh, schuhAkzent);
      bubenBein(ctx, 16, -30, 16 + v2 * 26, -2 - Math.max(0, Math.cos(phase)) * 10, 16 + v2 * 12, -17, pal.koerper, 10, schuh, schuhAkzent);
      var arm = Math.sin(phase + 0.5) * 10;
      bubenArm(ctx, 22, -52, 38 + arm, -40 + Math.abs(arm) * 0.2, 30 + arm * 0.5, -46, pal.koerper, 8, akzent);
    }
    ctx.restore();
    geckoExtrasZeichnen(ctx, sx, feetY, t, rutsch, z);
  }

  function zeichneGecko(ctx, sx, feetY, stil, z) {
    if (stil === "maedchen") return zeichneGeckoMaedchen(ctx, sx, feetY, stil, z);
    if (stil === "buben") return zeichneGeckoBuben(ctx, sx, feetY, stil, z);
    return zeichneGeckoNormal(ctx, sx, feetY, "normal", z);
  }

  function zeichneVorschau(ctx, w, h, stil, t) {
    var key = stil === "maedchen" ? "maedchen" : (stil === "buben" ? "buben" : "normal");
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createLinearGradient(0, 0, 0, h);
    if (key === "maedchen") { g.addColorStop(0, "#5a2a44"); g.addColorStop(1, "#2d1624"); }
    else if (key === "buben") { g.addColorStop(0, "#1c3a5c"); g.addColorStop(1, "#0a111c"); }
    else { g.addColorStop(0, "#1c4d3a"); g.addColorStop(1, "#071a14"); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var rg = ctx.createRadialGradient(w * 0.52, h * 0.48, 4, w * 0.52, h * 0.48, h * 0.55);
    rg.addColorStop(0, key === "maedchen" ? "rgba(255,180,215,0.28)" : (key === "buben" ? "rgba(127,212,255,0.24)" : "rgba(142,224,122,0.22)"));
    rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(0, h - 9, w, 1.5);
    var zy = ((t % 4.2) + 4.2) % 4.2;
    var anim = "lauf", hh = 0, vy = 0;
    if (zy >= 1.7 && zy < 2.5) {
      anim = "sprung"; var u = (zy - 1.7) / 0.8;
      hh = Math.sin(u * Math.PI) * 26; vy = Math.cos(u * Math.PI) * 520;
    } else if (zy >= 2.5 && zy < 3.4) {
      anim = "rutsch";
    }
    var scale = Math.min(w / 165, h / 138);
    ctx.save();
    ctx.translate(w * 0.52, h - 6);
    ctx.scale(scale, scale);
    zeichneGecko(ctx, 0, -hh, key, {
      anim: anim, t: t, vy: vy, geist: false, alpha: 1, groundY: 0,
      blink: ((t % 3.4) < 0.11) ? 1 : 0, blick: 1, schild: false, magnet: 0
    });
    ctx.restore();
  }

  window.TGGeckoRunnerGrafik = {
    W: W, H: H, BODEN: BODEN, BIOME: BIOME, biomeInfo: biomeInfo, zahl: zahl,
    zeichneHintergrund: zeichneHintergrund, zeichneBoden: zeichneBoden,
    zeichneHindernis: zeichneHindernis, zeichneMuenze: zeichneMuenze,
    zeichneGecko: zeichneGecko, zeichneVorschau: zeichneVorschau, zeichnePartikel: zeichnePartikel
  };

})();
