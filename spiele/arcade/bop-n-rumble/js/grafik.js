/* BOP 'N RUMBLE – Grafik
   Alles wird mit Canvas-Formen gezeichnet: Figuren, neun Straßenkulissen,
   Partikel und Comic-Effekte. Keine Bilddateien, keine Fremdgrafiken. */
(function () {
  "use strict";

  var BODEN = 468;
  var G = { BODEN: BODEN };

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function kreis(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
  }

  function rgba(hex, a) {
    var h = String(hex).replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function zufall(i) {
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function schatten(c, x, breite, hoehe) {
    var s = Math.max(0.45, 1 - Math.abs(hoehe) / 260);
    c.save();
    c.globalAlpha = 0.28 * s;
    c.fillStyle = "#000000";
    c.beginPath();
    c.ellipse(x, BODEN + 3, breite * s, 7 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  /* ------------------------------------------------------------- Hintergrund */

  function himmel(c, st, W, H) {
    var g = c.createLinearGradient(0, 0, 0, BODEN);
    g.addColorStop(0, st.himmel[0]);
    g.addColorStop(0.58, st.himmel[1]);
    g.addColorStop(1, st.himmel[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, W, BODEN + 4);
  }

  function mondUndSterne(c, st, cam, W, t) {
    var mx = 795 - (cam * 0.035) % 120;
    var my = 86;
    var schein = c.createRadialGradient(mx, my, 10, mx, my, 96);
    schein.addColorStop(0, rgba(st.mond, 0.28));
    schein.addColorStop(1, rgba(st.mond, 0));
    c.fillStyle = schein;
    c.fillRect(mx - 100, my - 100, 200, 200);
    c.fillStyle = st.mond;
    kreis(c, mx, my, 30);
    c.fill();
    c.fillStyle = rgba("#000000", 0.08);
    kreis(c, mx + 9, my - 7, 7);
    c.fill();
    kreis(c, mx - 8, my + 9, 4);
    c.fill();

    for (var i = 0; i < 46; i++) {
      var x = (zufall(i + 4) * (W + 240) - (cam * 0.06) % (W + 240) + W + 240) % (W + 240);
      var y = 18 + zufall(i + 90) * 190;
      var a = 0.2 + 0.5 * Math.abs(Math.sin(t * 0.8 + i));
      if (zufall(i + 30) > 0.6) {
        c.fillStyle = rgba(st.mond, a);
        c.fillRect(x, y, 2, 2);
      }
    }
  }

  function skyline(c, st, cam, W, faktor, dichte, basis, minH, maxH, farbe, fenster) {
    var versatz = (cam * faktor) % dichte;
    var start = Math.floor((cam * faktor) / dichte) - 1;
    for (var i = 0; i < Math.ceil(W / dichte) + 3; i++) {
      var idx = start + i;
      var x = i * dichte - versatz;
      var h = minH + zufall(idx * 3.1) * (maxH - minH);
      var w = dichte - 8 - zufall(idx * 7.7) * 16;
      c.fillStyle = farbe;
      c.fillRect(x, basis - h, w, h + 4);
      if (zufall(idx + 2) > 0.55) {
        c.fillRect(x + w * 0.2, basis - h - 13, w * 0.18, 13);
        c.fillRect(x + w * 0.55, basis - h - 22, w * 0.12, 22);
      }
      if (zufall(idx + 5) > 0.7) {
        c.strokeStyle = farbe;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + w * 0.5, basis - h);
        c.lineTo(x + w * 0.5, basis - h - 26);
        c.stroke();
      }
      if (fenster) {
        for (var wy = basis - h + 14; wy < basis - 16; wy += 22) {
          for (var wx = x + 8; wx < x + w - 10; wx += 19) {
            var an = zufall(idx * 17 + wx * 0.3 + wy * 0.7) > 0.62;
            if (!an) continue;
            c.fillStyle = rgba(st.fenster, 0.28 + zufall(wx + wy) * 0.5);
            c.fillRect(wx, wy, 7, 9);
          }
        }
      }
    }
  }

  function rechteckFenster(c, x, y, w, h, st, idx) {
    c.fillStyle = rgba(st.fenster, 0.1 + zufall(idx) * 0.18);
    c.fillRect(x, y, w, h);
    c.strokeStyle = rgba("#000000", 0.2);
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    if (zufall(idx + 2) > 0.45) {
      c.fillStyle = rgba(st.fenster, 0.38);
      c.fillRect(x + 5, y + 5, w - 10, h * 0.35);
    }
  }

  function kulisse(c, st, cam, W, t) {
    var v = cam * 0.72;
    var i, x, w;
    if (st.deko === "hof" || st.deko === "stadt" || st.deko === "disco") {
      /* Häuserzeile mit Schaufenstern und Türen. */
      var d = st.deko === "stadt" ? 236 : 278;
      var off = v % d;
      var start = Math.floor(v / d) - 1;
      for (i = 0; i < Math.ceil(W / d) + 3; i++) {
        var idx = start + i;
        x = i * d - off;
        var hh = t > 0 ? 0 : 0;
        var hoch = st.deko === "stadt" ? 250 + zufall(idx) * 70 : 168 + zufall(idx) * 48;
        c.fillStyle = st.deko === "stadt" ? (idx % 2 ? "#142228" : "#101d23") : (idx % 2 ? "#1a2b31" : "#15242a");
        c.fillRect(x, BODEN - hoch, d - 5, hoch);
        c.fillStyle = rgba("#ffffff", 0.045);
        c.fillRect(x, BODEN - hoch, 4, hoch);
        /* Fenster oben */
        for (var fy = BODEN - hoch + 26; fy < BODEN - 118; fy += 48) {
          for (var fx = x + 18; fx < x + d - 30; fx += 52) {
            rechteckFenster(c, fx, fy, 30, 26, st, idx * 10 + fx + fy);
          }
        }
        /* Ladenfront */
        var ladenY = BODEN - 108;
        c.fillStyle = "#0a1114";
        c.fillRect(x + 16, ladenY, d - 52, 108);
        c.fillStyle = rgba(st.fenster, 0.2);
        c.fillRect(x + 26, ladenY + 12, d - 72, 66);
        c.fillStyle = rgba("#ffffff", 0.07);
        c.fillRect(x + 26, ladenY + 12, d - 72, 12);
        c.fillStyle = rgba(st.akzent, 0.85);
        c.fillRect(x + 26, ladenY + 88, d - 72, 5);
        if (zufall(idx + 4) > 0.5) {
          c.fillStyle = rgba(st.akzent, 0.22);
          c.fillRect(x + 26, ladenY + 74, d - 72, 10);
        }
      }
    } else if (st.deko === "park") {
      /* Hecke, Bäume und Lattenzaun. */
      c.fillStyle = "#162b24";
      c.fillRect(0, BODEN - 120, W, 120);
      c.fillStyle = "#1b362c";
      for (i = 0; i < 70; i++) {
        var hx = (i * 97 - (cam * 0.55) % 97 + W + 97) % (W + 97) - 40;
        var hy = BODEN - 128 + zufall(i) * 18;
        kreis(c, hx, hy, 24 + zufall(i + 2) * 18);
        c.fill();
      }
      var bd = 330;
      var boff = (cam * 0.8) % bd;
      for (i = 0; i < Math.ceil(W / bd) + 2; i++) {
        x = i * bd - boff + 40;
        c.fillStyle = "#2c2119";
        c.fillRect(x - 7, BODEN - 190, 14, 190);
        c.fillStyle = "#173a2b";
        kreis(c, x, BODEN - 210, 62);
        c.fill();
        kreis(c, x - 40, BODEN - 184, 40);
        c.fill();
        kreis(c, x + 42, BODEN - 178, 44);
        c.fill();
        c.fillStyle = "#22503a";
        kreis(c, x - 12, BODEN - 226, 34);
        c.fill();
      }
      c.fillStyle = "#2b3a2c";
      c.fillRect(0, BODEN - 74, W, 4);
      c.fillRect(0, BODEN - 40, W, 4);
      for (i = 0; i < 50; i++) {
        x = (i * 34 - (cam * 0.9) % 34 + W + 34) % (W + 34) - 20;
        c.fillStyle = "#31462f";
        c.fillRect(x, BODEN - 74, 4, 38);
      }
    } else if (st.deko === "markt") {
      /* Marktstände mit gestreiften Markisen. */
      var md = 300;
      var moff = (cam * 0.78) % md;
      for (i = 0; i < Math.ceil(W / md) + 2; i++) {
        x = i * md - moff + 20;
        var farbe = i % 2 ? "#8f3d3d" : "#3f6b5a";
        c.fillStyle = "#201a18";
        c.fillRect(x, BODEN - 132, 190, 132);
        c.fillStyle = "#2b211c";
        c.fillRect(x + 8, BODEN - 92, 174, 92);
        for (var stx = 0; stx < 6; stx++) {
          c.fillStyle = stx % 2 ? "#e8d6b0" : farbe;
          c.fillRect(x + stx * 32, BODEN - 156, 32, 30);
        }
        c.fillStyle = farbe;
        c.beginPath();
        c.moveTo(x, BODEN - 126);
        for (var sx2 = 0; sx2 <= 6; sx2++) {
          c.lineTo(x + sx2 * 32, BODEN - 126 + (sx2 % 2 ? 12 : 0));
        }
        c.lineTo(x + 192, BODEN - 126);
        c.closePath();
        c.fill();
        c.fillStyle = rgba(st.fenster, 0.75);
        for (var kx = 0; kx < 4; kx++) {
          kreis(c, x + 26 + kx * 44, BODEN - 72, 7);
          c.fill();
        }
        c.fillStyle = "#3b2b22";
        c.fillRect(x + 2, BODEN - 30, 186, 30);
      }
      c.fillStyle = rgba(st.fenster, 0.22);
      c.fillRect(0, BODEN - 118, W, 3);
    } else if (st.deko === "hafen") {
      /* Container, Kräne, Wasser. */
      c.fillStyle = "#0a1b28";
      c.fillRect(0, BODEN - 238, W, 238);
      c.fillStyle = "#0d2b3d";
      c.fillRect(0, BODEN - 120, W, 120);
      c.fillStyle = rgba("#7fb7e8", 0.16);
      for (i = 0; i < 30; i++) {
        var wx = (i * 61 - (cam * 0.2) % 61 + W + 61) % (W + 61) - 30;
        c.fillRect(wx, BODEN - 108 + (i % 4) * 22, 34, 2);
      }
      var cd = 210;
      var coff = (cam * 0.8) % cd;
      for (i = 0; i < Math.ceil(W / cd) + 2; i++) {
        x = i * cd - coff;
        var ch = 62 + zufall(i + 7) * 36;
        var cf = i % 3 === 0 ? "#b85c3a" : i % 3 === 1 ? "#3a6b7a" : "#7a5c3a";
        c.fillStyle = cf;
        c.fillRect(x, BODEN - 120 - ch, 184, ch);
        c.strokeStyle = rgba("#000000", 0.28);
        c.lineWidth = 3;
        for (var cx2 = x + 14; cx2 < x + 180; cx2 += 26) {
          c.beginPath();
          c.moveTo(cx2, BODEN - 120 - ch + 5);
          c.lineTo(cx2, BODEN - 122);
          c.stroke();
        }
        c.strokeStyle = rgba("#ffffff", 0.08);
        c.strokeRect(x + 4, BODEN - 116 - ch, 176, ch - 8);
      }
      /* Kran */
      c.strokeStyle = "#263a44";
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(660 - (cam * 0.55) % 1400, BODEN - 120);
      c.lineTo(660 - (cam * 0.55) % 1400, BODEN - 310);
      c.lineTo(860 - (cam * 0.55) % 1400, BODEN - 310);
      c.stroke();
      c.strokeStyle = "#3f5c67";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(660 - (cam * 0.55) % 1400, BODEN - 310);
      c.lineTo(660 - (cam * 0.55) % 1400, BODEN - 270);
      c.stroke();
    } else if (st.deko === "disco") {
      /* Fassade mit Leuchtreklame und Lichtstrahlen. */
      c.fillStyle = "#160f2b";
      c.fillRect(0, BODEN - 250, W, 250);
      for (i = 0; i < 8; i++) {
        var lx = i * 150 - (cam * 0.4) % 150;
        c.save();
        c.globalAlpha = 0.09;
        c.fillStyle = i % 2 ? "#6dffd8" : "#ff5fc0";
        c.beginPath();
        c.moveTo(lx + 60, 0);
        c.lineTo(lx + 150, BODEN);
        c.lineTo(lx + 20, BODEN);
        c.closePath();
        c.fill();
        c.restore();
      }
      var dd = 260;
      var doff = (cam * 0.76) % dd;
      for (i = 0; i < Math.ceil(W / dd) + 2; i++) {
        x = i * dd - doff;
        c.fillStyle = "#1d1438";
        c.fillRect(x, BODEN - 196, 230, 196);
        c.fillStyle = "#0b0718";
        c.fillRect(x + 18, BODEN - 130, 194, 130);
        c.fillStyle = rgba("#6dffd8", 0.24);
        c.fillRect(x + 30, BODEN - 112, 170, 90);
        c.strokeStyle = rgba("#ff5fc0", 0.9);
        c.lineWidth = 3;
        c.strokeRect(x + 26, BODEN - 116, 178, 98);
        c.fillStyle = rgba("#ff5fc0", 0.8);
        c.font = '900 15px "Arial Black", Impact, sans-serif';
        c.fillText(i % 2 ? "KOMET" : "TANZ", x + 36, BODEN - 150);
      }
      c.fillStyle = rgba("#ff5fc0", 0.12);
      c.beginPath();
      c.arc(W * 0.5, 120, 170, 0, Math.PI * 2);
      c.fill();
    } else if (st.deko === "stadion") {
      /* Tribüne mit Publikum, Flutlichtmasten, Rasen. */
      c.fillStyle = "#0b1c22";
      c.fillRect(0, BODEN - 260, W, 260);
      c.fillStyle = "#142b30";
      c.fillRect(0, BODEN - 190, W, 120);
      for (var row = 0; row < 4; row++) {
        for (i = 0; i < 40; i++) {
          var px = (i * 27 - (cam * 0.3) % 27 + W + 27) % (W + 27) - 20;
          var py = BODEN - 180 + row * 26;
          c.fillStyle = ["#e8cd8e", "#7fb7e8", "#8fd0a8", "#ef9e9e"][(i + row) % 4];
          c.globalAlpha = 0.55;
          c.fillRect(px, py, 6, 6);
          c.globalAlpha = 1;
        }
      }
      c.fillStyle = "#0e2118";
      c.fillRect(0, BODEN - 70, W, 70);
      for (i = 0; i < 12; i++) {
        var pole = 80 + i * 170 - (cam * 0.6) % 170;
        c.strokeStyle = "#233a40";
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(pole, BODEN - 190);
        c.lineTo(pole, BODEN - 330);
        c.stroke();
        c.fillStyle = "#d9f4ff";
        c.fillRect(pole - 34, BODEN - 344, 68, 16);
        c.save();
        c.globalAlpha = 0.13;
        c.fillStyle = "#d9f4ff";
        c.beginPath();
        c.moveTo(pole - 30, BODEN - 330);
        c.lineTo(pole + 30, BODEN - 330);
        c.lineTo(pole + 140, BODEN);
        c.lineTo(pole - 140, BODEN);
        c.closePath();
        c.fill();
        c.restore();
      }
    } else if (st.deko === "dojo") {
      /* Holzwand, Schiebetüren, Laternen. */
      c.fillStyle = "#2a1915";
      c.fillRect(0, BODEN - 270, W, 270);
      var jd = 250;
      var joff = (cam * 0.74) % jd;
      for (i = 0; i < Math.ceil(W / jd) + 2; i++) {
        x = i * jd - joff;
        c.fillStyle = "#3a241b";
        c.fillRect(x + 10, BODEN - 214, 210, 214);
        c.fillStyle = "#e8d9b4";
        c.fillRect(x + 22, BODEN - 196, 186, 150);
        c.strokeStyle = "#6b4a35";
        c.lineWidth = 6;
        for (var gx = 0; gx < 4; gx++) {
          c.strokeRect(x + 22 + gx * 47, BODEN - 196, 47, 150);
        }
        c.strokeRect(x + 22, BODEN - 196, 186, 150);
        c.fillStyle = "#6b4a35";
        c.fillRect(x + 18, BODEN - 46, 194, 10);
        c.fillStyle = "#d43b3b";
        c.fillRect(x + 2, BODEN - 236, 226, 16);
        if (i % 2 === 0) {
          c.fillStyle = "#ffbd72";
          kreis(c, x + 120, BODEN - 254, 11);
          c.fill();
          c.fillStyle = rgba("#ffbd72", 0.18);
          kreis(c, x + 120, BODEN - 254, 28);
          c.fill();
        }
      }
    } else if (st.deko === "autobahn") {
      /* Überführung, Leitplanken, Lichtstreifen. */
      c.fillStyle = "#061019";
      c.fillRect(0, BODEN - 250, W, 250);
      c.fillStyle = "#0b1d29";
      c.fillRect(0, BODEN - 170, W, 170);
      for (i = 0; i < 9; i++) {
        var tx = (i * 160 - (cam * 0.35) % 160) % W;
        c.strokeStyle = "#1b3542";
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(tx, BODEN - 250);
        c.lineTo(tx, BODEN - 120);
        c.stroke();
        c.fillStyle = "#e5fbff";
        c.fillRect(tx - 24, BODEN - 254, 48, 8);
      }
      c.fillStyle = "#0e2531";
      c.fillRect(0, BODEN - 120, W, 34);
      c.fillStyle = "#07141c";
      c.fillRect(0, BODEN - 86, W, 30);
      c.fillStyle = rgba("#38d7ff", 0.35);
      for (i = 0; i < 6; i++) {
        c.fillRect((i * 210 - (cam * 0.5) % 210) % W, BODEN - 72, 90, 3);
      }
      /* Vorbeiziehende Lichter */
      for (i = 0; i < 6; i++) {
        var lx2 = (t * (120 + i * 23) + i * 250) % (W + 220) - 110;
        c.fillStyle = rgba(i % 2 ? "#fff2b0" : "#ff5f6d", 0.5);
        c.fillRect(lx2, BODEN - 48 + (i % 3) * 12, 28, 4);
      }
    }
  }

  function strassenDeko(c, st, cam, W, t) {
    /* Laternen und Kleinkram am Bürgersteig, eigene Perspektive. */
    var d = 430;
    var off = cam % d;
    for (var i = 0; i < Math.ceil(W / d) + 2; i++) {
      var x = i * d - off;
      var wob = Math.sin(t * 0.7 + i) * 1.5;
      /* Laterne */
      c.strokeStyle = "#26383b";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(x, BODEN - 2);
      c.lineTo(x, BODEN - 190);
      c.quadraticCurveTo(x, BODEN - 214, x + 30, BODEN - 214);
      c.stroke();
      c.fillStyle = "#ffe0a0";
      kreis(c, x + 31 + wob, BODEN - 211, 8);
      c.fill();
      var gl = c.createRadialGradient(x + 31, BODEN - 211, 4, x + 31, BODEN - 211, 76);
      gl.addColorStop(0, rgba("#ffd88a", 0.28));
      gl.addColorStop(1, rgba("#ffd88a", 0));
      c.fillStyle = gl;
      c.fillRect(x - 50, BODEN - 290, 165, 165);
      c.save();
      c.globalAlpha = 0.07;
      c.fillStyle = "#ffe0a0";
      c.beginPath();
      c.moveTo(x + 24, BODEN - 204);
      c.lineTo(x + 38, BODEN - 204);
      c.lineTo(x + 92, BODEN);
      c.lineTo(x - 30, BODEN);
      c.closePath();
      c.fill();
      c.restore();
      /* Kiste/Mülleimer je Straße */
      var px = x + 210;
      if (st.deko === "markt") {
        c.fillStyle = "#6b4a2e";
        c.fillRect(px, BODEN - 44, 44, 44);
        c.fillStyle = "#3d2a1c";
        c.fillRect(px + 5, BODEN - 40, 34, 4);
        c.fillRect(px + 5, BODEN - 26, 34, 4);
      } else if (st.deko === "park") {
        c.fillStyle = "#3c2c22";
        c.fillRect(px, BODEN - 38, 76, 8);
        c.fillRect(px + 6, BODEN - 30, 6, 30);
        c.fillRect(px + 64, BODEN - 30, 6, 30);
        c.fillRect(px + 6, BODEN - 58, 6, 20);
      } else if (st.deko === "dojo") {
        c.fillStyle = "#2a1b15";
        c.fillRect(px, BODEN - 60, 26, 60);
        c.fillStyle = "#ffbd72";
        c.fillRect(px + 5, BODEN - 55, 16, 18);
      } else if (st.deko === "autobahn") {
        c.fillStyle = "#d9dfe2";
        c.beginPath();
        c.moveTo(px, BODEN);
        c.lineTo(px + 14, BODEN - 54);
        c.lineTo(px + 30, BODEN);
        c.closePath();
        c.fill();
        c.fillStyle = "#c33a3a";
        c.fillRect(px + 10, BODEN - 44, 8, 18);
      } else if (st.deko === "hafen") {
        c.fillStyle = "#38525b";
        c.fillRect(px, BODEN - 54, 30, 54);
        c.fillStyle = "#263a40";
        c.fillRect(px - 3, BODEN - 60, 36, 8);
      } else {
        c.fillStyle = "#2a3a37";
        c.fillRect(px, BODEN - 50, 34, 50);
        c.fillStyle = "#1a2725";
        c.fillRect(px - 3, BODEN - 56, 40, 8);
        c.fillStyle = "#8fd0a8";
        c.globalAlpha = 0.35;
        c.fillRect(px + 7, BODEN - 40, 20, 3);
        c.globalAlpha = 1;
      }
    }
  }

  function boden(c, st, cam, W) {
    /* Bürgersteig */
    c.fillStyle = st.boden;
    c.fillRect(0, BODEN, W, 42);
    c.fillStyle = rgba("#ffffff", 0.045);
    c.fillRect(0, BODEN, W, 3);
    c.strokeStyle = rgba("#000000", 0.18);
    c.lineWidth = 1;
    var d = 96;
    var off = cam % d;
    for (var i = 0; i < Math.ceil(W / d) + 2; i++) {
      var x = i * d - off;
      c.beginPath();
      c.moveTo(x, BODEN + 4);
      c.lineTo(x - 10, BODEN + 42);
      c.stroke();
      c.beginPath();
      c.moveTo(x, BODEN + 23);
      c.lineTo(x + d, BODEN + 23);
      c.stroke();
    }
    /* Bordsteinkante */
    c.fillStyle = st.kante;
    c.fillRect(0, BODEN + 42, W, 7);
    c.fillStyle = rgba("#ffffff", 0.1);
    c.fillRect(0, BODEN + 42, W, 2);
    /* Straße */
    c.fillStyle = st.strasse;
    c.fillRect(0, BODEN + 49, W, 540 - BODEN - 49);
    c.strokeStyle = rgba("#ffffff", 0.16);
    c.lineWidth = 3;
    c.setLineDash([34, 30]);
    c.beginPath();
    c.moveTo(-cam % 64, BODEN + 60);
    c.lineTo(W, BODEN + 60);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = rgba("#ffffff", 0.04);
    for (var p = 0; p < 8; p++) {
      c.fillRect((p * 137 - cam * 0.9) % (W + 160) - 80, BODEN + 20 + (p % 3) * 9, 52, 3);
    }
  }

  G.zeichneHintergrund = function (c, st, cam, t, W, H) {
    himmel(c, st, W, H);
    mondUndSterne(c, st, cam, W, t);
    skyline(c, st, cam, W, 0.14, 118, 392, 60, 190, rgba(st.stadt2, 0.55), false);
    skyline(c, st, cam, W, 0.3, 152, 424, 70, 210, st.stadt, true);
    kulisse(c, st, cam, W, t);
    strassenDeko(c, st, cam, W, t);
    boden(c, st, cam, W);
    /* Vignette */
    var v = c.createRadialGradient(W / 2, H * 0.48, H * 0.2, W / 2, H * 0.5, H * 0.95);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.4)");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  };

  /* ---------------------------------------------------------------- Figuren */

  function kopf(c, x, y, r, haut, augen, blick) {
    c.fillStyle = haut;
    kreis(c, x, y, r);
    c.fill();
    c.fillStyle = rgba("#000000", 0.08);
    c.beginPath();
    c.ellipse(x - r * 0.15, y + r * 0.18, r * 0.82, r * 0.7, 0, 0, Math.PI * 2);
    c.fill();
    if (augen !== false) {
      c.fillStyle = "#ffffff";
      kreis(c, x + r * 0.38 + blick * 2, y - r * 0.1, Math.max(3, r * 0.25));
      c.fill();
      kreis(c, x + r * 0.1 + blick * 2, y - r * 0.1, Math.max(2.6, r * 0.22));
      c.fill();
      c.fillStyle = "#121212";
      kreis(c, x + r * 0.42 + blick * 2, y - r * 0.08, Math.max(1.6, r * 0.1));
      c.fill();
      kreis(c, x + r * 0.13 + blick * 2, y - r * 0.08, Math.max(1.4, r * 0.09));
      c.fill();
    }
  }

  function schuhe(c, x, y, farbe) {
    c.fillStyle = farbe || "#242424";
    c.beginPath();
    c.ellipse(x + 4, y, 12, 6, 0, 0, Math.PI * 2);
    c.fill();
  }

  G.zeichneSpieler = function (c, p, x, t, sichtbar) {
    if (sichtbar === false) return;
    var y = p.y || 0;
    schatten(c, x, 34, y);
    c.save();
    c.translate(x, BODEN + y);
    c.scale(p.facing || 1, 1);
    var duck = p.ducken && y >= 0;
    var walk = Math.sin((p.lauf || 0) * 9);
    var walk2 = Math.cos((p.lauf || 0) * 9);
    var zust = p.zustand || "idle";
    var zt = p.zustandT || 0;
    if (zust === "ko") {
      c.rotate(-1.18);
      c.translate(-24, 4);
    } else if (duck) {
      c.scale(1.06, 0.72);
    }
    if (zust === "spezial") {
      var fortschritt = Math.min(1, zt / 0.42);
      c.rotate((p.facing || 1) * fortschritt * Math.PI * 2);
      c.translate(-10, 0);
    }
    /* Schwanz */
    c.save();
    c.strokeStyle = "#4c9b55";
    c.lineWidth = 11;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-16, -42);
    c.bezierCurveTo(-52, -50 + walk2 * 5, -66, -18 + walk * 4, -48, -2 + walk * 2);
    c.stroke();
    c.strokeStyle = "#66b96b";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-20, -43);
    c.bezierCurveTo(-48, -48 + walk2 * 4, -58, -20 + walk * 3, -46, -5);
    c.stroke();
    c.restore();
    /* Beine */
    var beinA = walk * 13;
    var beinB = -walk * 13;
    if (zust === "tritt") {
      beinA = 46;
      beinB = -8;
    } else if (y < 0) {
      beinA = 8;
      beinB = -12;
    } else if (duck) {
      beinA = 12;
      beinB = -12;
    }
    c.strokeStyle = "#2f7d43";
    c.lineWidth = 13;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-11, -46);
    c.lineTo(-11 + beinB * 0.55, -24);
    c.lineTo(-13 + beinB, -5);
    c.stroke();
    c.beginPath();
    c.moveTo(11, -46);
    c.lineTo(11 + beinA * 0.55, -24);
    c.lineTo(13 + beinA, -5);
    c.stroke();
    schuhe(c, -13 + beinB, -4, "#243b2c");
    schuhe(c, 13 + beinA, -4, "#243b2c");
    /* Hose */
    c.fillStyle = "#b8323c";
    rr(c, -25, -56, 50, 26, 9);
    c.fill();
    c.fillStyle = "#8e2029";
    c.fillRect(-3, -55, 6, 20);
    /* Körper */
    var body = c.createLinearGradient(-20, -96, 24, -48);
    body.addColorStop(0, "#71c46f");
    body.addColorStop(1, "#3f8f4c");
    c.fillStyle = body;
    rr(c, -23, -96, 46, 54, 17);
    c.fill();
    c.fillStyle = "#a7de9b";
    c.beginPath();
    c.ellipse(4, -68, 15, 20, -0.12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = rgba("#ffffff", 0.13);
    c.beginPath();
    c.ellipse(-8, -83, 9, 15, 0.4, 0, Math.PI * 2);
    c.fill();
    /* Arme */
    var armA = walk * 10;
    var armB = -walk * 10;
    c.strokeStyle = "#4f9f55";
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-17, -88);
    c.lineTo(-27, -74 - armA * 0.3);
    c.lineTo(-30, -59 - armA);
    c.stroke();
    var vorderArmX = 26;
    var vorderArmY = -60 + armB;
    if (zust === "schlag") {
      vorderArmX = 40 + 22 * Math.min(1, zt / 0.14);
      vorderArmY = -73;
    } else if (zust === "spezial") {
      vorderArmX = 44;
      vorderArmY = -66;
    } else if (zust === "getroffen") {
      vorderArmX = 12;
      vorderArmY = -84;
    }
    c.strokeStyle = "#5cae60";
    c.beginPath();
    c.moveTo(17, -88);
    c.lineTo(vorderArmX * 0.6, vorderArmY + 8);
    c.lineTo(vorderArmX, vorderArmY);
    c.stroke();
    /* Boxhandschuhe */
    c.fillStyle = "#e8c24a";
    kreis(c, -31, -58 - armA, 9);
    c.fill();
    kreis(c, vorderArmX, vorderArmY, zust === "schlag" ? 12 : 9.5);
    c.fill();
    c.fillStyle = "#b8932c";
    kreis(c, -31, -58 - armA, 5);
    c.fill();
    kreis(c, vorderArmX, vorderArmY, zust === "schlag" ? 7 : 5);
    c.fill();
    c.fillStyle = "#f6edda";
    c.fillRect(vorderArmX - 9, vorderArmY + 7, 18, 4);
    /* Kopf */
    var kx = 3;
    var ky = -112;
    if (zust === "getroffen") {
      kx = -6;
      ky = -108;
    }
    c.save();
    if (zust === "getroffen") c.rotate(0.16);
    /* Kehlsack */
    c.fillStyle = "#79c979";
    c.beginPath();
    c.ellipse(kx + 1, ky + 13, 17, 11, 0.05, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#62b565";
    c.beginPath();
    c.ellipse(kx + 5, ky + 2, 19, 18, 0, 0, Math.PI * 2);
    c.fill();
    /* Augenwülste */
    c.fillStyle = "#4f9f55";
    kreis(c, kx + 7, ky - 8, 8);
    c.fill();
    kreis(c, kx - 6, ky - 7, 7);
    c.fill();
    c.fillStyle = "#f8f8ee";
    kreis(c, kx + 9, ky - 9, 6);
    c.fill();
    kreis(c, kx - 5, ky - 8, 5);
    c.fill();
    c.fillStyle = "#162018";
    var blick = zust === "getroffen" ? -1 : 1;
    kreis(c, kx + 11 + blick, ky - 9, 2.8);
    c.fill();
    kreis(c, kx - 3 + blick, ky - 8, 2.4);
    c.fill();
    /* Pupillen-Glanz */
    c.fillStyle = "#ffffff";
    kreis(c, kx + 12 + blick, ky - 10, 1);
    c.fill();
    /* Mund */
    c.strokeStyle = "#2a5e33";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(kx + 4, ky + 9);
    c.quadraticCurveTo(kx + 11, ky + 13, kx + 16, ky + 7);
    c.stroke();
    /* Stirnband */
    c.fillStyle = "#c9303c";
    c.fillRect(kx - 19, ky - 19, 38, 7);
    c.beginPath();
    c.moveTo(kx - 18, ky - 17);
    c.lineTo(kx - 40 - Math.sin(t * 5) * 5, ky - 8);
    c.lineTo(kx - 39 - Math.sin(t * 5) * 5, ky - 15);
    c.lineTo(kx - 18, ky - 20);
    c.closePath();
    c.fill();
    c.fillStyle = "#f0e6d0";
    c.fillRect(kx - 19, ky - 19, 38, 2);
    c.restore();
    c.restore();

    if (p.spezialGlut > 0) {
      c.save();
      c.globalAlpha = Math.min(0.5, p.spezialGlut);
      var au = c.createRadialGradient(x, BODEN - 62, 10, x, BODEN - 62, 96);
      au.addColorStop(0, "rgba(255,220,120,0.8)");
      au.addColorStop(1, "rgba(255,220,120,0)");
      c.fillStyle = au;
      c.fillRect(x - 110, BODEN - 170, 220, 220);
      c.restore();
    }
  };

  function gegnerKoerper(c, e, walk) {
    var h = e.hoehe;
    var farbe = e.farbe;
    var haut = e.haut;
    var breite = e.breite;
    var armW = Math.max(8, breite * 0.19);
    /* Beine */
    c.strokeStyle = "#2a2a30";
    c.lineWidth = Math.max(8, breite * 0.17);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-breite * 0.2, -h * 0.36);
    c.lineTo(-breite * 0.24 - walk * 7, -h * 0.18);
    c.lineTo(-breite * 0.26 - walk * 12, -4);
    c.stroke();
    c.beginPath();
    c.moveTo(breite * 0.2, -h * 0.36);
    c.lineTo(breite * 0.24 + walk * 7, -h * 0.18);
    c.lineTo(breite * 0.26 + walk * 12, -4);
    c.stroke();
    schuhe(c, -breite * 0.26 - walk * 12, -4, "#22262a");
    schuhe(c, breite * 0.26 + walk * 12, -4, "#22262a");
    /* Rumpf */
    c.fillStyle = farbe;
    rr(c, -breite * 0.42, -h * 0.8, breite * 0.84, h * 0.46, breite * 0.2);
    c.fill();
    c.fillStyle = rgba("#ffffff", 0.09);
    rr(c, -breite * 0.3, -h * 0.77, breite * 0.26, h * 0.3, breite * 0.1);
    c.fill();
    /* Arme */
    c.strokeStyle = e.armfarbe || farbe;
    c.lineWidth = armW;
    c.beginPath();
    c.moveTo(-breite * 0.36, -h * 0.72);
    c.lineTo(-breite * 0.52, -h * 0.54 + walk * 5);
    c.lineTo(-breite * 0.5, -h * 0.4 + walk * 9);
    c.stroke();
    c.beginPath();
    c.moveTo(breite * 0.36, -h * 0.72);
    c.lineTo(breite * (e.werfer ? 0.62 : 0.52), -h * (e.werfer ? 0.7 : 0.54) - walk * 5);
    c.lineTo(breite * (e.werfer ? 0.7 : 0.5), -h * (e.werfer ? 0.66 : 0.4) - walk * 9);
    c.stroke();
    /* Hände */
    c.fillStyle = haut;
    kreis(c, -breite * 0.5, -h * 0.4 + walk * 9, armW * 0.62);
    c.fill();
    kreis(c, breite * (e.werfer ? 0.7 : 0.5), -h * (e.werfer ? 0.66 : 0.4) - walk * 9, armW * 0.62);
    c.fill();
  }

  function kopfMitGesicht(c, x, y, r, haut, zorn, blick) {
    c.fillStyle = haut;
    kreis(c, x, y, r);
    c.fill();
    c.fillStyle = "#ffffff";
    kreis(c, x + r * 0.34 + blick * 2, y - r * 0.12, r * 0.24);
    c.fill();
    kreis(c, x - r * 0.22 + blick * 2, y - r * 0.12, r * 0.22);
    c.fill();
    c.fillStyle = "#171717";
    kreis(c, x + r * 0.38 + blick * 2, y - r * 0.1, r * 0.1);
    c.fill();
    kreis(c, x - r * 0.18 + blick * 2, y - r * 0.1, r * 0.09);
    c.fill();
    c.strokeStyle = "#3a2018";
    c.lineWidth = Math.max(2, r * 0.11);
    c.beginPath();
    if (zorn) {
      c.moveTo(x - r * 0.44, y - r * 0.5);
      c.lineTo(x - r * 0.1, y - r * 0.36);
      c.moveTo(x + r * 0.4, y - r * 0.48);
      c.lineTo(x + r * 0.08, y - r * 0.36);
    } else {
      c.moveTo(x - r * 0.28, y - r * 0.4);
      c.lineTo(x - r * 0.08, y - r * 0.44);
      c.moveTo(x + r * 0.28, y - r * 0.4);
      c.lineTo(x + r * 0.08, y - r * 0.44);
    }
    c.stroke();
    c.strokeStyle = "#6b3a2c";
    c.lineWidth = Math.max(1.6, r * 0.08);
    c.beginPath();
    if (zorn) {
      c.moveTo(x - r * 0.24, y + r * 0.46);
      c.quadraticCurveTo(x, y + r * 0.18, x + r * 0.28, y + r * 0.44);
    } else {
      c.moveTo(x - r * 0.2, y + r * 0.4);
      c.lineTo(x + r * 0.26, y + r * 0.4);
    }
    c.stroke();
  }

  function krone(c, x, y, skala) {
    skala = skala || 1;
    c.fillStyle = "#e8c24a";
    c.beginPath();
    c.moveTo(x - 17 * skala, y);
    c.lineTo(x - 18 * skala, y - 14 * skala);
    c.lineTo(x - 8 * skala, y - 6 * skala);
    c.lineTo(x, y - 18 * skala);
    c.lineTo(x + 8 * skala, y - 6 * skala);
    c.lineTo(x + 18 * skala, y - 14 * skala);
    c.lineTo(x + 17 * skala, y);
    c.closePath();
    c.fill();
    c.fillStyle = "#d43b3b";
    kreis(c, x, y - 3 * skala, 2.6 * skala);
    c.fill();
  }

  function hpBalken(c, e, x, y) {
    if (e.hp >= e.maxHp && !e.boss) return;
    var w = e.boss ? 90 : 54;
    var p = Math.max(0, e.hp / e.maxHp);
    c.fillStyle = "rgba(0,0,0,0.6)";
    rr(c, x - w / 2 - 2, y - 2, w + 4, 9, 4);
    c.fill();
    c.fillStyle = p > 0.55 ? "#8fd0a8" : p > 0.25 ? "#e8cd8e" : "#ef7a6b";
    rr(c, x - w / 2, y, w * p, 5, 2.5);
    c.fill();
    if (e.boss) {
      c.fillStyle = "#f6edda";
      c.font = '700 11px "Atkinson Hyperlegible", Arial, sans-serif';
      c.textAlign = "center";
      c.fillText(e.name, x, y - 8);
      c.textAlign = "left";
    }
  }

  G.zeichneGegner = function (c, e, x, t) {
    if (e.entfernt) return;
    schatten(c, x, e.breite * 0.72, 0);
    c.save();
    c.translate(x, BODEN);
    c.scale(e.facing || 1, 1);
    if (e.tot) {
      c.globalAlpha = Math.max(0, 1 - e.totT / 0.7);
      c.rotate(-1.35);
      c.translate(-e.hoehe * 0.3, -e.hoehe * 0.12);
    }
    if (e.hurtT > 0) {
      c.translate(-(e.facing || 1) * 4, 0);
    }
    var walk = Math.sin((e.lauf || 0) * 8);
    var zust = e.zustand;
    if (e.typ === "dog") {
      G.zeichneHund(c, e, t, walk);
    } else if (e.typ === "gorilla" || e.typ === "riese") {
      G.zeichneGorilla(c, e, t, walk);
    } else if (e.typ === "basketballer") {
      G.zeichneBasketballer(c, e, t, walk, zust);
    } else if (e.typ === "biker") {
      G.zeichneBiker(c, e, t, walk, zust);
    } else if (e.typ === "oma") {
      G.zeichneOma(c, e, t, walk, zust);
    } else if (e.typ === "maedchen") {
      G.zeichneMaedchen(c, e, t, walk);
    } else if (e.typ === "zwerg") {
      G.zeichneZwerg(c, e, t, walk, zust);
    } else if (e.typ === "bauch" || e.typ === "koenig") {
      G.zeichneBauch(c, e, t, walk, zust);
    } else if (e.typ === "karate" || e.typ === "meister") {
      G.zeichneKarate(c, e, t, walk, zust);
    } else {
      G.zeichneSchlaeger(c, e, t, walk, zust);
    }
    if (e.hurtT > 0) {
      c.save();
      c.globalAlpha = Math.min(0.5, e.hurtT * 2);
      c.fillStyle = "#ff5f6d";
      kreis(c, 0, -e.hoehe * 0.55, e.breite * 0.7);
      c.fill();
      c.restore();
    }
    c.restore();
    hpBalken(c, e, x, BODEN - e.hoehe - 18);
    if (zust === "ausholen" && !e.tot) {
      c.fillStyle = "#ffd34a";
      c.font = '900 22px "Arial Black", Impact, sans-serif';
      c.textAlign = "center";
      c.fillText("!", x, BODEN - e.hoehe - 28);
      c.textAlign = "left";
    }
  };

  G.zeichneSchlaeger = function (c, e, t, walk, zust) {
    gegnerKoerper(c, e, walk);
    var h = e.hoehe;
    kopfMitGesicht(c, 0, -h * 0.92, h * 0.15, e.haut, true, 1);
    /* Kapuze */
    c.fillStyle = e.farbe;
    c.beginPath();
    c.arc(0, -h * 0.93, h * 0.18, Math.PI * 0.92, Math.PI * 2.08);
    c.fill();
    /* Kappe */
    c.fillStyle = "#2b2b33";
    c.beginPath();
    c.arc(0, -h * 1.01, h * 0.145, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(0, -h * 1.01, h * 0.18, 5);
    /* Knüppel */
    c.save();
    c.translate(e.breite * 0.52, -h * 0.43);
    c.rotate(zust === "ausholen" ? -1.1 - (e.zustandT || 0) * 2 : 0.45);
    c.fillStyle = "#8a5a32";
    rr(c, -3, -34, 7, 40, 3);
    c.fill();
    c.fillStyle = "#5c3a20";
    c.fillRect(-4, 2, 9, 9);
    c.restore();
  };

  G.zeichneGorilla = function (c, e, t, walk) {
    var h = e.hoehe;
    var b = e.breite;
    /* Beine */
    c.strokeStyle = "#252b31";
    c.lineWidth = b * 0.22;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-b * 0.2, -h * 0.3);
    c.lineTo(-b * 0.26, -4);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.2, -h * 0.3);
    c.lineTo(b * 0.26, -4);
    c.stroke();
    /* Körper */
    c.fillStyle = e.farbe;
    c.beginPath();
    c.ellipse(0, -h * 0.5, b * 0.48, h * 0.27, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = e.haut;
    c.beginPath();
    c.ellipse(2, -h * 0.48, b * 0.28, h * 0.16, 0, 0, Math.PI * 2);
    c.fill();
    /* Arme */
    c.strokeStyle = e.farbe;
    c.lineWidth = b * 0.24;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-b * 0.38, -h * 0.63);
    c.lineTo(-b * 0.6, -h * 0.34 + walk * 4);
    c.lineTo(-b * 0.54, -h * 0.1);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.38, -h * 0.63);
    c.lineTo(b * 0.6, -h * 0.34 - walk * 4);
    c.lineTo(b * 0.54, -h * 0.1);
    c.stroke();
    c.fillStyle = "#1e2429";
    kreis(c, -b * 0.54, -h * 0.08, b * 0.13);
    c.fill();
    kreis(c, b * 0.54, -h * 0.08, b * 0.13);
    c.fill();
    /* Kopf */
    c.fillStyle = e.farbe;
    kreis(c, 0, -h * 0.8, h * 0.13);
    c.fill();
    c.fillStyle = e.haut;
    c.beginPath();
    c.ellipse(3, -h * 0.77, b * 0.2, h * 0.1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff";
    kreis(c, 8, -h * 0.84, 5);
    c.fill();
    kreis(c, -6, -h * 0.84, 5);
    c.fill();
    c.fillStyle = "#111";
    kreis(c, 9, -h * 0.84, 2.4);
    c.fill();
    kreis(c, -5, -h * 0.84, 2.2);
    c.fill();
    c.strokeStyle = "#1b1f23";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-11, -h * 0.9);
    c.lineTo(-3, -h * 0.87);
    c.moveTo(11, -h * 0.9);
    c.lineTo(3, -h * 0.87);
    c.stroke();
    if (e.boss) krone(c, 0, -h * 0.95, 1.2);
  };

  G.zeichneHund = function (c, e, t, walk) {
    var b = e.breite;
    var h = e.hoehe;
    c.strokeStyle = "#7a4c26";
    c.lineWidth = 6;
    c.lineCap = "round";
    for (var i = 0; i < 2; i++) {
      var bx = -b * 0.28 + i * b * 0.5;
      c.beginPath();
      c.moveTo(bx, -h * 0.45);
      c.lineTo(bx + walk * 6, -2);
      c.stroke();
      c.beginPath();
      c.moveTo(bx + b * 0.18, -h * 0.45);
      c.lineTo(bx + b * 0.18 - walk * 6, -2);
      c.stroke();
    }
    c.fillStyle = e.farbe;
    c.beginPath();
    c.ellipse(-2, -h * 0.55, b * 0.42, h * 0.3, -0.08, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = e.haut;
    c.beginPath();
    c.ellipse(b * 0.32, -h * 0.6, b * 0.22, h * 0.22, -0.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = e.farbe;
    c.beginPath();
    c.ellipse(b * 0.45, -h * 0.66, b * 0.18, h * 0.2, 0, 0, Math.PI * 2);
    c.fill();
    /* Ohren */
    c.fillStyle = "#6b3f20";
    c.beginPath();
    c.ellipse(b * 0.3, -h * 0.82, 6, 13, -0.3, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(b * 0.5, -h * 0.82, 5, 12, 0.3, 0, Math.PI * 2);
    c.fill();
    /* Augen */
    c.fillStyle = "#fff";
    kreis(c, b * 0.4, -h * 0.66, 4.5);
    c.fill();
    c.fillStyle = "#111";
    kreis(c, b * 0.42, -h * 0.66, 2.2);
    c.fill();
    /* Nase */
    c.fillStyle = "#1d1d1d";
    kreis(c, b * 0.6, -h * 0.58, 3.5);
    c.fill();
    /* Schwanz */
    c.strokeStyle = e.farbe;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-b * 0.38, -h * 0.62);
    c.quadraticCurveTo(-b * 0.62, -h * 0.8 + walk * 5, -b * 0.56, -h * 0.95);
    c.stroke();
    /* Zunge */
    if (e.zustand === "ausholen" || Math.sin(t * 5) > 0.4) {
      c.fillStyle = "#ff7f8f";
      c.beginPath();
      c.ellipse(b * 0.56, -h * 0.48, 4, 7, 0.2, 0, Math.PI * 2);
      c.fill();
    }
  };

  G.zeichneZwerg = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#232323";
    c.lineWidth = 8;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-8, -h * 0.3);
    c.lineTo(-9 - walk * 5, -3);
    c.stroke();
    c.beginPath();
    c.moveTo(8, -h * 0.3);
    c.lineTo(9 + walk * 5, -3);
    c.stroke();
    /* Mantel */
    c.fillStyle = e.farbe;
    c.beginPath();
    c.moveTo(-b * 0.45, -h * 0.72);
    c.lineTo(b * 0.45, -h * 0.72);
    c.lineTo(b * 0.55, -h * 0.18);
    c.lineTo(-b * 0.55, -h * 0.18);
    c.closePath();
    c.fill();
    c.fillStyle = "#2e5039";
    c.fillRect(-2, -h * 0.7, 4, h * 0.5);
    /* Kopf */
    c.fillStyle = e.haut;
    c.beginPath();
    c.ellipse(2, -h * 0.82, b * 0.26, h * 0.13, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#2b2b33";
    c.beginPath();
    c.arc(2, -h * 0.86, b * 0.3, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(-b * 0.3, -h * 0.87, b * 0.7, 4);
    c.fillStyle = "#111";
    kreis(c, 8, -h * 0.83, 2.2);
    c.fill();
    /* Flasche */
    c.save();
    c.translate(b * 0.48, -h * 0.48);
    c.rotate(zust === "ausholen" ? -1.2 : 0.2);
    c.fillStyle = "#3f8f5f";
    rr(c, -3, -18, 6, 20, 2);
    c.fill();
    c.fillStyle = "#2b6b45";
    c.fillRect(-2, -24, 4, 8);
    c.restore();
  };

  G.zeichneBasketballer = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#7a5236";
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-8, -h * 0.38);
    c.lineTo(-10 - walk * 5, -h * 0.2);
    c.lineTo(-12 - walk * 10, -4);
    c.stroke();
    c.beginPath();
    c.moveTo(8, -h * 0.38);
    c.lineTo(10 + walk * 5, -h * 0.2);
    c.lineTo(12 + walk * 10, -4);
    c.stroke();
    /* Trikot */
    c.fillStyle = e.farbe;
    rr(c, -b * 0.44, -h * 0.8, b * 0.88, h * 0.45, 8);
    c.fill();
    c.fillStyle = "#f6edda";
    c.font = '900 17px "Arial Black", Impact, sans-serif';
    c.textAlign = "center";
    c.fillText("23", 0, -h * 0.56);
    c.textAlign = "left";
    c.fillStyle = "#2a2a30";
    rr(c, -b * 0.4, -h * 0.42, b * 0.8, h * 0.09, 4);
    c.fill();
    /* Arme */
    c.strokeStyle = e.haut;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-b * 0.4, -h * 0.72);
    c.lineTo(-b * 0.62, -h * 0.45 + walk * 3);
    c.lineTo(-b * 0.58, -h * 0.22);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.4, -h * 0.72);
    c.lineTo(b * 0.64, -h * 0.5 - walk * 3);
    c.lineTo(b * 0.6, -h * 0.28);
    c.stroke();
    /* Ball */
    c.save();
    c.translate(b * 0.72, -h * 0.22 - (zust === "ausholen" ? 22 : 0));
    c.fillStyle = "#c86b2e";
    kreis(c, 0, 0, 12);
    c.fill();
    c.strokeStyle = "#5e2f14";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 12, 0, Math.PI * 2);
    c.moveTo(-12, 0);
    c.lineTo(12, 0);
    c.moveTo(0, -12);
    c.lineTo(0, 12);
    c.stroke();
    c.restore();
    /* Kopf weit oben */
    kopfMitGesicht(c, 2, -h * 0.87, h * 0.085, e.haut, true, 1);
    c.fillStyle = "#2a2a30";
    c.beginPath();
    c.arc(2, -h * 0.9, h * 0.09, Math.PI, Math.PI * 2);
    c.fill();
  };

  G.zeichneBauch = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#2a2a30";
    c.lineWidth = 10;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-b * 0.18, -h * 0.34);
    c.lineTo(-b * 0.22, -4);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.18, -h * 0.34);
    c.lineTo(b * 0.22, -4);
    c.stroke();
    /* Bauch */
    var g = c.createRadialGradient(-6, -h * 0.48, 6, 0, -h * 0.48, b * 0.58);
    g.addColorStop(0, e.haut);
    g.addColorStop(1, e.farbe);
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(2, -h * 0.48, b * 0.56, h * 0.24, 0, 0, Math.PI * 2);
    c.fill();
    /* Brust */
    c.fillStyle = e.farbe;
    rr(c, -b * 0.42, -h * 0.78, b * 0.84, h * 0.24, 12);
    c.fill();
    c.fillStyle = "#f0d6a0";
    c.beginPath();
    c.ellipse(0, -h * 0.48, b * 0.42, h * 0.15, 0, 0, Math.PI * 2);
    c.fill();
    /* Arme */
    c.strokeStyle = e.haut;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(-b * 0.4, -h * 0.7);
    c.lineTo(-b * 0.6, -h * 0.44 + walk * 4);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.4, -h * 0.7);
    c.lineTo(b * 0.66, -h * 0.52 - walk * 4);
    c.stroke();
    /* Flasche in der Hand */
    c.save();
    c.translate(b * 0.66, -h * 0.52 - walk * 4);
    c.rotate(-0.5);
    c.fillStyle = "#7a4a1e";
    rr(c, -3, -14, 6, 18, 2);
    c.fill();
    c.fillStyle = "#3a2410";
    c.fillRect(-2, -19, 4, 6);
    c.restore();
    /* Kopf */
    kopfMitGesicht(c, 0, -h * 0.87, h * 0.13, e.haut, true, 1);
    if (e.typ === "koenig") {
      krone(c, 0, -h * 0.97, 1.25);
      c.fillStyle = "#e8c24a";
      c.beginPath();
      c.arc(0, -h * 0.76, 9, 0, Math.PI);
      c.fill();
    } else {
      c.fillStyle = e.haut;
      c.beginPath();
      c.arc(2, -h * 0.93, h * 0.1, Math.PI, Math.PI * 2);
      c.fill();
    }
  };

  G.zeichneKarate = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#e7e3d6";
    c.lineWidth = 10;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-b * 0.18, -h * 0.33);
    c.lineTo(-b * 0.24 - walk * 6, -h * 0.16);
    c.lineTo(-b * 0.26 - walk * 12, -3);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.18, -h * 0.33);
    c.lineTo(b * 0.24 + walk * 6, -h * 0.16);
    c.lineTo(b * 0.26 + walk * 12, -3);
    c.stroke();
    /* Gi */
    c.fillStyle = e.farbe;
    rr(c, -b * 0.44, -h * 0.78, b * 0.88, h * 0.46, 10);
    c.fill();
    c.strokeStyle = "#c9c4b6";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -h * 0.76);
    c.lineTo(0, -h * 0.42);
    c.moveTo(-b * 0.3, -h * 0.63);
    c.lineTo(b * 0.3, -h * 0.63);
    c.stroke();
    /* Gürtel */
    c.fillStyle = e.gurt;
    c.fillRect(-b * 0.44, -h * 0.43, b * 0.88, 8);
    c.fillRect(-b * 0.4, -h * 0.41, 8, 20);
    /* Arme */
    c.strokeStyle = e.farbe;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(-b * 0.38, -h * 0.7);
    c.lineTo(-b * 0.58, -h * 0.56 + walk * 4);
    c.lineTo(-b * 0.5, -h * 0.45);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.38, -h * 0.7);
    c.lineTo(b * 0.6, -h * 0.58 - walk * 4);
    c.lineTo(b * 0.55, -h * 0.47);
    c.stroke();
    c.fillStyle = e.haut;
    kreis(c, -b * 0.5, -h * 0.44, 5);
    c.fill();
    kreis(c, b * 0.55, -h * 0.46, 5);
    c.fill();
    /* Kopf */
    kopfMitGesicht(c, 1, -h * 0.87, h * 0.13, e.haut, true, 1);
    c.fillStyle = "#d43b3b";
    c.fillRect(-b * 0.2, -h * 0.95, b * 0.4, 5);
    if (e.typ === "meister") {
      c.fillStyle = "#c9c4b6";
      c.beginPath();
      c.ellipse(0, -h * 0.77, b * 0.24, h * 0.06, 0, 0, Math.PI);
      c.fill();
      c.fillStyle = "#3a3a40";
      c.beginPath();
      c.arc(0, -h * 1.02, 8, Math.PI, Math.PI * 2);
      c.fill();
    }
  };

  G.zeichneOma = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#8a5a4a";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-5, -h * 0.28);
    c.lineTo(-6 - walk * 4, -3);
    c.stroke();
    c.beginPath();
    c.moveTo(5, -h * 0.28);
    c.lineTo(6 + walk * 4, -3);
    c.stroke();
    /* Rock */
    c.fillStyle = e.farbe;
    c.beginPath();
    c.moveTo(-b * 0.3, -h * 0.72);
    c.lineTo(b * 0.3, -h * 0.72);
    c.lineTo(b * 0.5, -h * 0.24);
    c.lineTo(-b * 0.5, -h * 0.24);
    c.closePath();
    c.fill();
    c.fillStyle = rgba("#ffffff", 0.22);
    for (var i = 0; i < 4; i++) {
      kreis(c, -b * 0.24 + i * b * 0.16, -h * 0.5 + (i % 2) * 12, 3);
      c.fill();
    }
    /* Schultern */
    c.fillStyle = "#7d4a62";
    rr(c, -b * 0.34, -h * 0.8, b * 0.68, 16, 8);
    c.fill();
    /* Kopf */
    c.fillStyle = e.haut;
    kreis(c, 3, -h * 0.88, h * 0.13);
    c.fill();
    c.fillStyle = "#d9d9d9";
    c.beginPath();
    c.arc(3, -h * 0.93, h * 0.135, Math.PI, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(-7, -h * 0.98, 8, 0, Math.PI * 2);
    c.fill();
    /* Brille */
    c.strokeStyle = "#3a3a40";
    c.lineWidth = 1.6;
    kreis(c, 9, -h * 0.88, 6);
    c.stroke();
    kreis(c, -3, -h * 0.88, 6);
    c.stroke();
    c.beginPath();
    c.moveTo(2, -h * 0.88);
    c.lineTo(4, -h * 0.88);
    c.stroke();
    c.fillStyle = "#111";
    kreis(c, 9, -h * 0.88, 1.6);
    c.fill();
    kreis(c, -3, -h * 0.88, 1.6);
    c.fill();
    /* Handtasche */
    c.save();
    c.translate(-b * 0.5, -h * 0.5);
    c.rotate(zust === "ausholen" ? -1.4 : 0.15);
    c.fillStyle = "#6b3a2c";
    rr(c, -9, -8, 18, 18, 4);
    c.fill();
    c.strokeStyle = "#6b3a2c";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, -8, 7, Math.PI, Math.PI * 2);
    c.stroke();
    c.restore();
  };

  G.zeichneMaedchen = function (c, e, t, walk) {
    var h = e.hoehe;
    var b = e.breite;
    c.strokeStyle = "#d9a273";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-4, -h * 0.32);
    c.lineTo(-5 - walk * 4, -2);
    c.stroke();
    c.beginPath();
    c.moveTo(4, -h * 0.32);
    c.lineTo(5 + walk * 4, -2);
    c.stroke();
    /* Kleid */
    c.fillStyle = e.farbe;
    c.beginPath();
    c.moveTo(-b * 0.26, -h * 0.7);
    c.lineTo(b * 0.26, -h * 0.7);
    c.lineTo(b * 0.46, -h * 0.26);
    c.lineTo(-b * 0.46, -h * 0.26);
    c.closePath();
    c.fill();
    c.fillStyle = rgba("#ffffff", 0.4);
    c.beginPath();
    c.arc(0, -h * 0.26, b * 0.36, 0, Math.PI);
    c.fill();
    /* Arme */
    c.strokeStyle = e.haut;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-b * 0.26, -h * 0.66);
    c.lineTo(-b * 0.42, -h * 0.48 + walk * 3);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.26, -h * 0.66);
    c.lineTo(b * 0.42, -h * 0.5 - walk * 3);
    c.stroke();
    /* Kopf */
    c.fillStyle = e.haut;
    kreis(c, 1, -h * 0.82, h * 0.14);
    c.fill();
    c.fillStyle = "#6b3a2c";
    c.beginPath();
    c.arc(1, -h * 0.85, h * 0.15, Math.PI, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(-b * 0.25, -h * 0.88, 7, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(b * 0.25, -h * 0.88, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#111";
    kreis(c, 6, -h * 0.81, 1.8);
    c.fill();
    kreis(c, -3, -h * 0.81, 1.8);
    c.fill();
    c.strokeStyle = "#b04a5a";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(2, -h * 0.77, 4, 0.2, Math.PI - 0.2);
    c.stroke();
    /* Lutscher */
    c.strokeStyle = "#f6edda";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(b * 0.42, -h * 0.5);
    c.lineTo(b * 0.5, -h * 0.7);
    c.stroke();
    c.fillStyle = "#ff5f9e";
    kreis(c, b * 0.51, -h * 0.74, 7);
    c.fill();
  };

  G.zeichneBiker = function (c, e, t, walk, zust) {
    var h = e.hoehe;
    var b = e.breite;
    var rasen = e.zustand === "rasen";
    if (rasen) {
      /* Motorrad */
      c.fillStyle = "#1b1b20";
      kreis(c, -b * 0.46, -12, 17);
      c.fill();
      kreis(c, b * 0.46, -12, 17);
      c.fill();
      c.strokeStyle = "#5c646b";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(-b * 0.46, -12, 17, 0, Math.PI * 2);
      c.arc(b * 0.46, -12, 17, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#a8323c";
      rr(c, -b * 0.4, -34, b * 0.8, 14, 5);
      c.fill();
      c.strokeStyle = "#d9dfe2";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(b * 0.42, -34);
      c.lineTo(b * 0.5, -66);
      c.stroke();
    }
    /* Beine */
    c.strokeStyle = "#1f1f24";
    c.lineWidth = 11;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-8, -h * 0.34);
    c.lineTo(-12, -h * 0.18);
    c.lineTo(-14, -6);
    c.stroke();
    c.beginPath();
    c.moveTo(8, -h * 0.34);
    c.lineTo(12, -h * 0.18);
    c.lineTo(14, -6);
    c.stroke();
    /* Jacke */
    c.fillStyle = e.farbe;
    rr(c, -b * 0.44, -h * 0.78, b * 0.88, h * 0.46, 10);
    c.fill();
    c.fillStyle = "#8f2f2f";
    c.fillRect(-b * 0.44, -h * 0.47, b * 0.88, 5);
    c.fillStyle = "#d9dfe2";
    for (var i = 0; i < 3; i++) {
      kreis(c, -4 + i * 5, -h * 0.6, 1.5);
      c.fill();
    }
    /* Arme */
    c.strokeStyle = e.farbe;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(-b * 0.38, -h * 0.7);
    c.lineTo(-b * 0.58, -h * 0.52);
    c.stroke();
    c.beginPath();
    c.moveTo(b * 0.38, -h * 0.7);
    c.lineTo(b * 0.62, -h * 0.58);
    c.stroke();
    /* Helm */
    c.fillStyle = "#24242a";
    kreis(c, 2, -h * 0.88, h * 0.14);
    c.fill();
    c.fillStyle = "#38d7ff";
    c.beginPath();
    c.ellipse(8, -h * 0.88, 9, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#8f2f2f";
    c.fillRect(-10, -h * 0.96, 20, 3);
    if (rasen) {
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = 2;
      for (var s = 0; s < 4; s++) {
        c.beginPath();
        c.moveTo(-b * (0.6 + s * 0.18), -h * (0.55 - s * 0.07));
        c.lineTo(-b * (0.9 + s * 0.2), -h * (0.55 - s * 0.07));
        c.stroke();
      }
    }
  };

  G.zeichneHelfer = function (c, h, x, t) {
    /* Mantelzwerg: wirft Herz oder Bombe, kämpft nicht. */
    schatten(c, x, 22, 0);
    c.save();
    c.translate(x, BODEN);
    c.scale(h.facing || -1, 1);
    var walk = Math.sin(h.lauf * 8);
    c.strokeStyle = "#2a2a30";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-8, -26);
    c.lineTo(-9 - walk * 4, -3);
    c.stroke();
    c.beginPath();
    c.moveTo(8, -26);
    c.lineTo(9 + walk * 4, -3);
    c.stroke();
    c.fillStyle = "#3e6b6a";
    c.beginPath();
    c.moveTo(-21, -70);
    c.lineTo(21, -70);
    c.lineTo(27, -18);
    c.lineTo(-27, -18);
    c.closePath();
    c.fill();
    c.fillStyle = "#2c5050";
    c.fillRect(-2, -68, 4, 50);
    c.fillStyle = "#e0b38a";
    c.beginPath();
    c.ellipse(2, -82, 11, 12, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#2b2b33";
    c.beginPath();
    c.arc(2, -86, 13, Math.PI, Math.PI * 2);
    c.fill();
    c.fillRect(-12, -87, 30, 4);
    c.fillStyle = "#111";
    kreis(c, 7, -82, 1.8);
    c.fill();
    c.fillStyle = "#f6edda";
    c.beginPath();
    c.ellipse(3, -76, 5, 3, 0, 0, Math.PI * 2);
    c.fill();
    /* Hand mit Geschenk */
    var hand = -h.wurf || 0;
    c.fillStyle = "#e0b38a";
    kreis(c, 24, -62 + hand * 8, 5);
    c.fill();
    c.restore();
  };

  /* ------------------------------------------------------------ Gegenstände */

  G.zeichneProjektil = function (c, q) {
    c.save();
    c.translate(q.x, BODEN + q.y);
    c.rotate(q.dreh || 0);
    if (q.art === "bombe") {
      c.fillStyle = "#24262b";
      kreis(c, 0, -12, 13);
      c.fill();
      c.fillStyle = "#41464e";
      kreis(c, -4, -16, 4);
      c.fill();
      c.fillStyle = "#111";
      c.fillRect(-3, -28, 6, 5);
      c.strokeStyle = "#b8854a";
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(0, -27);
      c.quadraticCurveTo(8, -38, 14, -32);
      c.stroke();
      c.fillStyle = "#ffb03a";
      kreis(c, 14, -32, 3.4);
      c.fill();
    } else if (q.art === "herz") {
      c.fillStyle = "#ff5f7e";
      c.beginPath();
      c.moveTo(0, 9);
      c.bezierCurveTo(-16, -3, -9, -17, 0, -8);
      c.bezierCurveTo(9, -17, 16, -3, 0, 9);
      c.fill();
      c.fillStyle = "#ffd0dc";
      kreis(c, -5, -4, 3);
      c.fill();
    } else if (q.art === "handtasche") {
      c.fillStyle = "#6b3a2c";
      rr(c, -12, -8, 24, 18, 5);
      c.fill();
      c.strokeStyle = "#6b3a2c";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -8, 9, Math.PI, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#e8c24a";
      c.fillRect(-3, 1, 6, 4);
    } else {
      c.fillStyle = "#3f8f5f";
      rr(c, -4, -13, 8, 24, 3);
      c.fill();
      c.fillStyle = "#2b6b45";
      c.fillRect(-2, -20, 4, 8);
      c.fillStyle = rgba("#ffffff", 0.4);
      c.fillRect(-2, -8, 2, 12);
    }
    c.restore();
  };

  G.zeichneBombe = function (c, b, t) {
    var puls = 1 + Math.sin(t * (b.fuse < 1 ? 22 : 8)) * 0.04;
    c.save();
    c.translate(b.x, BODEN + b.y);
    if (b.defused) {
      c.globalAlpha = 0.7;
    }
    c.save();
    c.scale(puls, puls);
    c.fillStyle = "#24262b";
    kreis(c, 0, -14, 15);
    c.fill();
    c.fillStyle = "#41464e";
    kreis(c, -4, -19, 5);
    c.fill();
    c.fillStyle = "#111";
    c.fillRect(-4, -32, 8, 6);
    c.strokeStyle = "#b8854a";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, -31);
    c.quadraticCurveTo(8, -42, 15, -36);
    c.stroke();
    if (!b.defused) {
      c.fillStyle = b.fuse < 1 ? "#fff6a0" : "#ffb03a";
      kreis(c, 15, -36, 4 + Math.sin(t * 26) * 1.4);
      c.fill();
      c.fillStyle = rgba("#ff6a2a", 0.5);
      kreis(c, 15, -36, 8);
      c.fill();
    }
    c.restore();
    if (!b.defused && b.y >= 0) {
      c.fillStyle = rgba("#ff6a2a", 0.22);
      c.beginPath();
      c.ellipse(0, 0, 24, 8, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (b.defused) {
      c.fillStyle = "#8fd0a8";
      c.font = '900 18px "Arial Black", Impact, sans-serif';
      c.textAlign = "center";
      c.fillText("ENTSCHÄRFT", 0, -62);
      c.textAlign = "left";
    }
    c.restore();
  };

  G.zeichneBeute = function (c, d, t) {
    var bob = Math.sin(t * 4 + d.x * 0.01) * 4;
    c.save();
    c.translate(d.x, BODEN + d.y + bob);
    c.globalAlpha = 0.9;
    var gl = c.createRadialGradient(0, -12, 4, 0, -12, 34);
    gl.addColorStop(0, "rgba(255,220,120,0.35)");
    gl.addColorStop(1, "rgba(255,220,120,0)");
    c.fillStyle = gl;
    c.fillRect(-38, -50, 76, 76);
    c.globalAlpha = 1;
    c.rotate(-0.5);
    if (d.art === "knueppel") {
      c.fillStyle = "#8a5a32";
      rr(c, -3, -22, 7, 30, 3);
      c.fill();
      c.fillStyle = "#5c3a20";
      c.fillRect(-4, 4, 9, 9);
    } else if (d.art === "handtasche") {
      c.fillStyle = "#6b3a2c";
      rr(c, -12, -14, 24, 20, 5);
      c.fill();
      c.strokeStyle = "#6b3a2c";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, -14, 9, Math.PI, Math.PI * 2);
      c.stroke();
    } else {
      c.fillStyle = "#3f8f5f";
      rr(c, -4, -16, 8, 27, 3);
      c.fill();
      c.fillStyle = "#2b6b45";
      c.fillRect(-2, -23, 4, 8);
    }
    c.restore();
  };

  /* ------------------------------------------------------------- Effekte */

  G.zeichnePartikel = function (c, p) {
    var a = Math.max(0, p.leben / p.max);
    c.save();
    c.globalAlpha = a;
    c.fillStyle = p.farbe;
    if (p.art === "stern") {
      c.translate(p.x, p.y);
      c.rotate(p.dreh || 0);
      c.beginPath();
      for (var i = 0; i < 5; i++) {
        var r1 = p.groesse;
        var r2 = p.groesse * 0.42;
        var w1 = (i / 5) * Math.PI * 2 - Math.PI / 2;
        var w2 = w1 + Math.PI / 5;
        c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1);
        c.lineTo(Math.cos(w2) * r2, Math.sin(w2) * r2);
      }
      c.closePath();
      c.fill();
    } else if (p.art === "ring") {
      c.strokeStyle = p.farbe;
      c.lineWidth = 3;
      kreis(c, p.x, p.y, p.groesse * (1.6 - a * 0.6));
      c.stroke();
    } else {
      kreis(c, p.x, p.y, p.groesse * (0.4 + a * 0.6));
      c.fill();
    }
    c.restore();
  };

  G.zeichneText = function (c, tx) {
    var a = Math.min(1, tx.leben * 3);
    var auf = 1 + Math.max(0, 0.22 - tx.leben) * 2.4;
    c.save();
    c.globalAlpha = a;
    c.translate(tx.x, tx.y);
    c.rotate(tx.dreh || 0);
    c.scale(auf, auf);
    c.font = '900 ' + (tx.groesse || 26) + 'px "Arial Black", Impact, sans-serif';
    c.textAlign = "center";
    c.lineWidth = 7;
    c.strokeStyle = "rgba(10,10,10,0.85)";
    c.strokeText(tx.text, 0, 0);
    c.fillStyle = tx.farbe || "#ffffff";
    c.fillText(tx.text, 0, 0);
    c.textAlign = "left";
    c.restore();
  };

  /* -------------------------------------------------------------- Startbild */

  G.zeichneStartfigur = function (c, w, h, t) {
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0a1b22");
    g.addColorStop(1, "#173b36");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    /* Sterne */
    for (var i = 0; i < 40; i++) {
      c.fillStyle = "rgba(255,231,174," + (0.15 + zufall(i) * 0.5) + ")";
      c.fillRect(zufall(i + 5) * w, zufall(i + 9) * h * 0.6, 2, 2);
    }
    /* Skyline */
    for (i = 0; i < 14; i++) {
      var bw = 28 + zufall(i) * 38;
      var bh = 40 + zufall(i + 3) * 90;
      var bx = i * (w / 14) - 8;
      c.fillStyle = i % 2 ? "#0c2029" : "#102832";
      c.fillRect(bx, h - 56 - bh, bw, bh + 56);
      for (var wy = h - 48 - bh; wy < h - 20; wy += 14) {
        if (zufall(i * 13 + wy) > 0.55) {
          c.fillStyle = "rgba(255,203,114,0.4)";
          c.fillRect(bx + 6, wy, 5, 6);
          c.fillRect(bx + 17, wy, 5, 6);
        }
      }
    }
    /* Boden */
    c.fillStyle = "#1b2c2e";
    c.fillRect(0, h - 34, w, 34);
    c.fillStyle = "#38565a";
    c.fillRect(0, h - 34, w, 4);
    /* Scheinwerfer */
    var gl = c.createRadialGradient(w * 0.5, h - 40, 10, w * 0.5, h - 40, w * 0.7);
    gl.addColorStop(0, "rgba(240,163,94,0.22)");
    gl.addColorStop(1, "rgba(240,163,94,0)");
    c.fillStyle = gl;
    c.fillRect(0, 0, w, h);
    /* Held */
    c.save();
    c.translate(0, -34);
    var dummy = {
      y: 0, facing: 1, lauf: t * 0.55, zustand: "idle", zustandT: 0,
      ducken: false, spezialGlut: 0
    };
    G.zeichneSpieler(c, dummy, w * 0.5, t, true);
    c.restore();
    /* Comic-Knall */
    c.save();
    c.translate(w * 0.72, h * 0.35);
    c.rotate(-0.16);
    c.fillStyle = "#e8c24a";
    c.beginPath();
    for (i = 0; i < 10; i++) {
      var r1 = i % 2 ? 18 : 44;
      var w1 = (i / 10) * Math.PI * 2;
      c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1);
    }
    c.closePath();
    c.fill();
    c.fillStyle = "#7b2d3a";
    c.font = '900 22px "Arial Black", Impact, sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("BOP!", 0, 0);
    c.restore();
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
  };

  window.BopGrafik = G;
})();
