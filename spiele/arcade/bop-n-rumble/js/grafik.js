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
    st = stilStufe(st);
    himmel(c, st, W, H);
    mondUndSterne(c, st, cam, W, t);
    skyline(c, st, cam, W, 0.14, 118, 392, 60, 190, rgba(st.stadt2, 0.55), false);
    skyline(c, st, cam, W, 0.3, 152, 424, 70, 210, st.stadt, true);
    kulisse(c, st, cam, W, t);
    strassenDeko(c, st, cam, W, t);
    boden(c, st, cam, W);
    /* Stilfarbe über die gesamte Kulisse: Die Fassaden behalten ihre Formen
       und Lichtkanten, bekommen aber den Ton ihres Stils (weiches Licht). */
    if (aktuellerStil !== "klassisch") {
      c.save();
      c.globalCompositeOperation = "soft-light";
      var sch = c.createLinearGradient(0, 0, 0, H);
      if (aktuellerStil === "maedchen") {
        sch.addColorStop(0, "rgba(255,150,195,0.30)");
        sch.addColorStop(0.6, "rgba(255,120,170,0.55)");
        sch.addColorStop(1, "rgba(255,140,190,0.35)");
      } else {
        sch.addColorStop(0, "rgba(60,140,220,0.30)");
        sch.addColorStop(0.6, "rgba(50,130,210,0.55)");
        sch.addColorStop(1, "rgba(60,140,220,0.35)");
      }
      c.fillStyle = sch;
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    /* Vignette */
    var v = c.createRadialGradient(W / 2, H * 0.48, H * 0.2, W / 2, H * 0.5, H * 0.95);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.4)");
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
  };

  /* --- fig-common.js --- */
  /* ---------------------------------------------------------------- Figuren */

  var STRICH = "rgba(7,10,14,0.62)";
  var SPEZIALE = {
    1: { farbe: "#ffd34a", farbe2: "#ff8f5e", schatten: "#ffb84a", shake: 12, blitz: 0.13, blitzFarbe: "#ffd76a" },
    2: { farbe: "#ff78b4", farbe2: "#5fe0cf", schatten: "#ff9ec4", shake: 13, blitz: 0.14, blitzFarbe: "#ff9ec4" },
    3: { farbe: "#8fe8ff", farbe2: "#fff6d6", schatten: "#b8f4ff", shake: 16, blitz: 0.17, blitzFarbe: "#8fe8ff" },
    4: { farbe: "#7fb7e8", farbe2: "#ffd36e", schatten: "#6f9fc4", shake: 18, blitz: 0.19, blitzFarbe: "#ffb45e" },
    5: { farbe: "#ff5fc0", farbe2: "#6dffd8", schatten: "#ff8ad6", shake: 14, blitz: 0.16, blitzFarbe: "#ff9ec4" },
    6: { farbe: "#c8ff8a", farbe2: "#ffe28a", schatten: "#9fd070", shake: 16, blitz: 0.17, blitzFarbe: "#f4ff9e" },
    7: { farbe: "#ff6a3a", farbe2: "#ffd34a", schatten: "#ff8a4a", shake: 18, blitz: 0.19, blitzFarbe: "#ff7a5c" },
    8: { farbe: "#ff9c4a", farbe2: "#b9c6cc", schatten: "#8a939a", shake: 19, blitz: 0.20, blitzFarbe: "#ffd0a0" },
    9: { farbe: "#ffd34a", farbe2: "#6de8ff", schatten: "#ff9ec4", shake: 24, blitz: 0.26, blitzFarbe: "#fff6dc" }
  };
  G.spezialStil = function (nr) { return SPEZIALE[nr] || SPEZIALE[1]; };

  function zig(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function eins(v) { return Math.max(0, Math.min(1, v)); }
  function glatt(t) { t = eins(t); return t * t * (3 - 2 * t); }
  function temp(t) { t = eins(t); return t * t; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function hexTeile(hex) {
    var h = String(hex || "#888888").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return [136, 136, 136];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function farbton(hex, f) {
    var t = hexTeile(hex);
    return "rgb(" + Math.round(zig(t[0] * f, 0, 255)) + "," + Math.round(zig(t[1] * f, 0, 255)) + "," + Math.round(zig(t[2] * f, 0, 255)) + ")";
  }
  function farbMisch(a, b, t) {
    var ta = hexTeile(a), tb = hexTeile(b);
    return "rgb(" + Math.round(lerp(ta[0], tb[0], t)) + "," + Math.round(lerp(ta[1], tb[1], t)) + "," + Math.round(lerp(ta[2], tb[2], t)) + ")";
  }

  /* Stile: Werte in lokalen Einheiten (100 = Körpergröße). */
  var STILE = {
    spieler: {
      H: 146, bulk: 1.06, armLen: 1.03, torsoLen: 29, legO: 23, legU: 22, headR: 8.6,
      skin: "#66b45f", skinDark: "#3b7a48", skinLight: "#9be08b",
      pants: "#bf2f3d", pants2: "#7f1b28", waist: "#e8c24a",
      shoe: "#f3ecdc", shoe2: "#bd2f3c", shoeDetail: "#ffffff",
      glove: "#e8c24a", glove2: "#b48625", stiefel: false
    },
    schlaeger: {
      H: 112, bulk: 1.06, armLen: 1.02, torsoLen: 29, headR: 8.5,
      hair: "#3a2a20", pants: "#282d3c", pants2: "#191d28",
      shirt: "#7c4bd0", shirt2: "#57309c",
      shoe: "#24272d", shoe2: "#121419", shoeDetail: "#9aa1a8",
      stiefel: true
    },
    gorilla: {
      H: 132, bulk: 1.28, armLen: 1.28, torsoLen: 27, legO: 20, legU: 19, headR: 9.8,
      hair: "#20252b", fur: "#3c4550", fur2: "#2a313a", skin: "#6d7480", skinDark: "#4c535e"
    },
    zwerg: {
      H: 84, bulk: 1.22, torsoLen: 29, legO: 22, legU: 21, headR: 10.2,
      hair: "#6b5a48", pants: "#3b342c", shoe: "#2c2620", shoe2: "#17130f", shoeDetail: "#8a7a66",
      coat: "#3f6b4f", coat2: "#294a36", stiefel: true
    },
    basketballer: {
      H: 164, bulk: 0.78, armLen: 1.10, torsoLen: 30, legO: 23.5, legU: 22.5, headR: 8.2,
      hair: "#231a16", pants: "#e0762e", pants2: "#a9521d",
      shirt: "#e0762e", shirt2: "#a9521d",
      shoe: "#f6f1e4", shoe2: "#d43b3b", shoeDetail: "#ffffff", stiefel: false
    },
    bauch: {
      H: 112, bulk: 1.30, torsoLen: 28, headR: 8.8,
      hair: "#5a4030", pants: "#4a3c30", pants2: "#2c241d",
      shirt: "#4d7f8f", shirt2: "#355c68",
      shoe: "#2e2620", shoe2: "#17120e", shoeDetail: "#8a7660", stiefel: true
    },
    karate: {
      H: 116, bulk: 0.96, torsoLen: 29, headR: 8.4,
      hair: "#1d1a18", pants: "#e7e3d6", pants2: "#b8b2a4",
      shirt: "#e7e3d6", shirt2: "#b8b2a4",
      shoe: "#e7e3d6", shoe2: "#b8b2a4", shoeDetail: "#8a8478"
    },
    biker: {
      H: 118, bulk: 1.08, torsoLen: 28, legO: 22, legU: 21, headR: 8.5,
      hair: "#25242a", pants: "#232b3a", pants2: "#141a25",
      shirt: "#33323c", shirt2: "#1d1c24",
      shoe: "#1b1a1f", shoe2: "#0d0c10", shoeDetail: "#d9dfe2", stiefel: true
    },
    oma: {
      H: 96, bulk: 1.0, torsoLen: 27, legO: 21.5, legU: 20.5, headR: 8.8,
      hair: "#d9d9d9", pants: "#e6d6bd", pants2: "#c9b598",
      shirt: "#b06b8f", shirt2: "#844a6c",
      shoe: "#5a3f36", shoe2: "#32221d", shoeDetail: "#d9c7a8"
    },
    maedchen: {
      H: 76, bulk: 0.86, torsoLen: 26, legO: 21.5, legU: 20.5, headR: 11.4,
      hair: "#6b3a2c", pants: "#f3eadf", pants2: "#d9cbbc",
      shirt: "#ff9ec4", shirt2: "#dc6f9c",
      shoe: "#7a2d3c", shoe2: "#3a141d", shoeDetail: "#ffd9e6"
    },
    meister: {
      H: 124, bulk: 1.04, torsoLen: 29, headR: 8.6,
      hair: "#b9b4aa", pants: "#2e2e38", pants2: "#191921",
      shirt: "#2e2e38", shirt2: "#191921",
      shoe: "#ded8c8", shoe2: "#8f897c", shoeDetail: "#6b655a"
    },
    riese: {
      H: 156, bulk: 1.44, torsoLen: 31, headR: 8.8, armLen: 1.08,
      hair: "#2a2220", pants: "#3d3228", pants2: "#241c16",
      shirt: "#46515c", shirt2: "#2d353e",
      shoe: "#2f2822", shoe2: "#14100d", shoeDetail: "#a8957a", stiefel: true
    },
    koenig: {
      H: 142, bulk: 1.32, torsoLen: 29, headR: 8.9,
      hair: "#3a2a20", pants: "#5e2232", pants2: "#37131e",
      shirt: "#7b2d3a", shirt2: "#4c1723",
      shoe: "#e8c24a", shoe2: "#8a5a1d", shoeDetail: "#fff3c0"
    },
    helfer: {
      H: 88, bulk: 1.16, torsoLen: 28, legO: 22, legU: 21, headR: 9.6,
      hair: "#8a7a6a", pants: "#2d3a37", pants2: "#1b2422",
      coat: "#3e6b6a", coat2: "#274946",
      shoe: "#2a2420", shoe2: "#15120f", shoeDetail: "#9a8a70", stiefel: true
    }
  };

  function macheCfg(st) {
    var b = st.bulk || 1;
    var cfg = {
      H: st.H, bulk: b,
      torsoLen: st.torsoLen || 29,
      neckLen: st.neckLen || 4.0,
      shoulderOff: 2.2 * Math.min(1.3, 0.85 + b * 0.15),
      hipOff: 1.6 + (b - 1) * 1.5,
      headR: st.headR || 8.5,
      armO: 18.5 * (st.armLen || 1),
      armU: 16.0 * (st.armLen || 1),
      legO: st.legO || 22.5,
      legU: st.legU || 21.5,
      hipW: 16.5 * b, waistW: 14.5 * b, chestW: 20.5 * b, shoulderW: 22.5 * b,
      armOberBreit: 7.2 * Math.pow(b, 0.72),
      armUnterBreit: 6.0 * Math.pow(b, 0.72),
      legOberBreit: 9.8 * Math.pow(b, 0.78),
      legUnterBreit: 7.8 * Math.pow(b, 0.78),
      standY: -((st.legO || 22.5) + (st.legU || 21.5)) - 1.2
    };
    if (cfg.standY > -40) cfg.standY = -40;
    return cfg;
  }
  for (var stilName in STILE) STILE[stilName].cfg = macheCfg(STILE[stilName]);

  function basisPose(st, t) {
    var cfg = st.cfg;
    return {
      hx: 0, hy: cfg.standY, lean: 0.04, head: 0, shift: 0,
      handN: [7, cfg.standY - 18], handF: [3, cfg.standY - 17],
      footN: [4, -3.2], footF: [-4, -3.2],
      footNA: 0, footFA: 0, bendNear: 1, bendFar: 1,
      handNOffen: 0, handFOffen: 0
    };
  }
  function poseKopie(p) {
    var r = {};
    for (var k in p) r[k] = Array.isArray(p[k]) ? [p[k][0], p[k][1]] : p[k];
    return r;
  }
  function poseMit(basis, over) {
    var r = poseKopie(basis);
    for (var k in over) {
      var v = over[k];
      r[k] = Array.isArray(v) ? [v[0], v[1]] : v;
    }
    return r;
  }
  function poseMisch(a, b, w) {
    w = eins(w);
    var r = {};
    for (var k in a) {
      var va = a[k], vb = b[k];
      if (Array.isArray(va) && Array.isArray(vb)) r[k] = [lerp(va[0], vb[0], w), lerp(va[1], vb[1], w)];
      else if (typeof va === "number" && typeof vb === "number") r[k] = lerp(va, vb, w);
      else r[k] = w < 0.5 ? va : vb;
    }
    return r;
  }
  function poseFolge(keys, poses, q) {
    if (q <= keys[0]) return poses[0];
    for (var i = 0; i < keys.length - 1; i++) {
      if (q <= keys[i + 1]) {
        var w = (q - keys[i]) / (keys[i + 1] - keys[i]);
        return poseMisch(poses[i], poses[i + 1], glatt(w));
      }
    }
    return poses[poses.length - 1];
  }

  function loeseIK(a, ziel, l1, l2, bend) {
    var dx = ziel[0] - a.x, dy = ziel[1] - a.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
    var maxD = l1 + l2 - 0.05;
    var minD = Math.abs(l1 - l2) + 0.05;
    var dd = Math.max(minD, Math.min(maxD, d));
    var ux = dx / d, uy = dy / d;
    var ad = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
    var h2 = l1 * l1 - ad * ad;
    var h = h2 > 0 ? Math.sqrt(h2) : 0;
    var mx = a.x + ux * ad, my = a.y + uy * ad;
    var nx = -uy, ny = ux;
    return {
      start: a,
      joint: { x: mx + nx * bend * h, y: my + ny * bend * h },
      end: { x: a.x + ux * dd, y: a.y + uy * dd },
      angle: Math.atan2(uy, ux),
      ziel: { x: ziel[0], y: ziel[1] }
    };
  }

  function rigBerechnen(pose, cfg) {
    var hip = { x: pose.hx || 0, y: pose.hy };
    var lean = pose.lean || 0;
    var upx = Math.sin(lean), upy = -Math.cos(lean);
    var fwx = Math.cos(lean), fwy = Math.sin(lean);
    var sh = { x: hip.x + upx * cfg.torsoLen, y: hip.y + upy * cfg.torsoLen };
    var shN = { x: sh.x + fwx * cfg.shoulderOff, y: sh.y + fwy * cfg.shoulderOff };
    var shF = { x: sh.x - fwx * cfg.shoulderOff, y: sh.y - fwy * cfg.shoulderOff };
    var hipN = { x: hip.x + fwx * cfg.hipOff, y: hip.y + fwy * cfg.hipOff };
    var hipF = { x: hip.x - fwx * cfg.hipOff, y: hip.y - fwy * cfg.hipOff };
    var neck = { x: sh.x + upx * cfg.neckLen + fwx * 1.1, y: sh.y + upy * cfg.neckLen + fwy * 1.1 };
    var hw = lean * 0.72 + (pose.head || 0);
    var kopf = { x: neck.x + Math.sin(hw) * cfg.headR * 1.08, y: neck.y - Math.cos(hw) * cfg.headR * 1.08 };
    var armF = loeseIK(shF, pose.handF, cfg.armO, cfg.armU, pose.bendFar || 1);
    var armN = loeseIK(shN, pose.handN, cfg.armO, cfg.armU, pose.bendNear || 1);
    var legF = loeseIK(hipF, pose.footF, cfg.legO, cfg.legU, -1);
    var legN = loeseIK(hipN, pose.footN, cfg.legO, cfg.legU, -1);
    armF.offen = !!pose.handFOffen;
    armN.offen = !!pose.handNOffen;
    return {
      hip: hip, hipN: hipN, hipF: hipF, sh: sh, shN: shN, shF: shF,
      neck: neck, kopf: kopf, kopfWinkel: hw,
      armF: armF, armN: armN, legF: legF, legN: legN,
      up: { x: upx, y: upy }, fwd: { x: fwx, y: fwy }, lean: lean
    };
  }

  function strich(c, pts, breite, farbe) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.strokeStyle = farbe;
    c.lineWidth = breite;
    c.stroke();
  }
  function glied(c, pts, breite, farbe) {
    strich(c, pts, breite + 1.7, STRICH);
    strich(c, pts, breite, farbe);
  }
  function form(c, pfad, farbe, rand) {
    c.beginPath();
    pfad();
    c.fillStyle = farbe;
    c.fill();
    if (rand !== false) {
      c.strokeStyle = STRICH;
      c.lineWidth = 1.25;
      c.stroke();
    }
  }
  function glatterPfad(c, pts) {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i], n = pts[i + 1];
      c.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
    }
    var l = pts[pts.length - 1];
    c.lineTo(l.x, l.y);
    c.closePath();
  }
  function rechteckPfad(x, y, w, h, r) {
    return function () { rr(c, x, y, w, h, r); };
  }

  /* --- fig-body.js --- */
  function zeichneHand(c, arm, cfg, typ, farben, groesse, blick) {
    var s = (groesse || 1) * (0.82 + cfg.bulk * 0.16);
    c.save();
    c.translate(arm.end.x, arm.end.y);
    c.rotate(arm.angle || 0);
    if (typ === "box") {
      c.fillStyle = farben.schatten;
      c.strokeStyle = STRICH; c.lineWidth = 1.2;
      rr(c, -3.2 * s, -2.9 * s, 3.9 * s, 5.8 * s, 1.2 * s); c.fill(); c.stroke();
      c.fillStyle = farben.detail || "#f6edda";
      c.fillRect(-2.7 * s, -2.9 * s, 1.0 * s, 5.8 * s);
      c.fillStyle = farben.haupt;
      c.beginPath(); c.ellipse(2.1 * s, 0, 4.8 * s, 4.0 * s, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = STRICH; c.lineWidth = 1.35; c.stroke();
      c.fillStyle = farben.haupt;
      c.beginPath(); c.arc(2.0 * s, 2.8 * s, 1.85 * s, 0, Math.PI * 2); c.fill();
      c.strokeStyle = STRICH; c.lineWidth = 1.1; c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.32); c.lineWidth = 1.0;
      c.beginPath(); c.arc(2.0 * s, -0.4 * s, 2.8 * s, Math.PI * 1.05, Math.PI * 1.62); c.stroke();
      c.strokeStyle = farben.schatten; c.lineWidth = 0.85;
      c.beginPath(); c.moveTo(0.3 * s, -2.5 * s); c.lineTo(1.5 * s, -1.7 * s);
      c.moveTo(0.3 * s, -1.4 * s); c.lineTo(1.5 * s, -0.6 * s); c.stroke();
    } else {
      var offen = !!arm.offen;
      if (offen) {
        c.fillStyle = farben.haupt;
        c.strokeStyle = STRICH; c.lineWidth = 1.15;
        c.beginPath(); c.ellipse(1.1 * s, 0, 2.9 * s, 2.8 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        for (var f = 0; f < 4; f++) {
          var fy = (-1.8 + f * 1.2) * s;
          c.beginPath(); c.moveTo(2.4 * s, fy); c.lineTo((5.1 - Math.abs(f - 1.5) * 0.35) * s, fy * 1.05); c.stroke();
        }
        c.beginPath(); c.moveTo(0.4 * s, 2.2 * s); c.lineTo(2.5 * s, 3.6 * s); c.stroke();
      } else {
        c.fillStyle = farben.haupt;
        c.strokeStyle = STRICH; c.lineWidth = 1.15;
        c.beginPath(); c.ellipse(2.0 * s, 0, 3.1 * s, 2.75 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.arc(1.4 * s, 2.35 * s, 1.25 * s, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = farben.schatten; c.lineWidth = 0.75;
        c.beginPath(); c.moveTo(2.6 * s, -1.7 * s); c.lineTo(2.6 * s, 0.9 * s);
        c.moveTo(3.7 * s, -1.3 * s); c.lineTo(3.7 * s, 0.7 * s); c.stroke();
      }
      if (typ === "glove" || typ === "wrap") {
        c.fillStyle = farben.schatten;
        c.strokeStyle = STRICH; c.lineWidth = 1.0;
        rr(c, -3.4 * s, -2.8 * s, 3.3 * s, 5.6 * s, 1.1 * s); c.fill(); c.stroke();
        c.strokeStyle = farben.detail || "#d9dfe2"; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(-2.7 * s, -2.1 * s); c.lineTo(-0.7 * s, 2.1 * s);
        c.moveTo(-1.4 * s, -2.2 * s); c.lineTo(0.3 * s, 1.7 * s); c.stroke();
      }
      if (typ === "tape") {
        c.strokeStyle = farben.detail || "#f6edda"; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(-0.2 * s, -2.5 * s); c.lineTo(2.4 * s, -0.5 * s);
        c.moveTo(-0.1 * s, -0.9 * s); c.lineTo(2.7 * s, 1.2 * s); c.stroke();
      }
    }
    c.restore();
  }

  function zeichneFuss(c, leg, winkel, cfg, style, art) {
    c.save();
    c.translate(leg.end.x, leg.end.y);
    c.rotate(winkel || 0);
    if (art === "bare") {
      c.fillStyle = style.skin || "#d9a273";
      c.strokeStyle = STRICH; c.lineWidth = 1.15;
      c.beginPath();
      c.moveTo(-3.2, -2.6);
      c.quadraticCurveTo(0.5, -4.0, 4.4, -1.8);
      c.quadraticCurveTo(8.0, -0.9, 8.8, 0.7);
      c.quadraticCurveTo(8.4, 2.5, 6.0, 2.7);
      c.lineTo(-2.8, 2.7);
      c.quadraticCurveTo(-4.2, 1.8, -3.2, -2.6);
      c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = farbton(style.skin || "#d9a273", 0.72); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(3.9, 1.5); c.lineTo(4.0, 2.7);
      c.moveTo(5.3, 1.0); c.lineTo(5.5, 2.5);
      c.moveTo(6.7, 0.4); c.lineTo(7.1, 2.1); c.stroke();
      c.fillStyle = rgba("#000000", 0.25);
      c.fillRect(-3.1, 2.2, 11.4, 0.8);
    } else {
      var st = style || {};
      c.fillStyle = st.shoe2 || "#2a2a2e";
      st.stiefel;
      rr(c, -4.2, 1.4, 13.2, 2.7, 1.3); c.fill();
      c.strokeStyle = STRICH; c.lineWidth = 1.15; c.stroke();
      c.fillStyle = st.shoe || "#333842";
      c.beginPath();
      c.moveTo(-3.8, 1.4);
      c.lineTo(-4.0, -2.7);
      c.quadraticCurveTo(-2.0, -4.5, 1.6, -4.0);
      c.quadraticCurveTo(5.2, -3.7, 8.4, -1.0);
      c.quadraticCurveTo(9.3, -0.1, 8.8, 1.5);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = rgba("#000000", 0.16);
      c.beginPath(); c.ellipse(6.4, 0.2, 2.5, 1.5, -0.08, 0, Math.PI * 2); c.fill();
      c.strokeStyle = st.shoeDetail || "#f6edda"; c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(0.2, -3.2); c.lineTo(2.3, -1.6);
      c.moveTo(1.7, -3.1); c.lineTo(3.7, -1.5);
      c.moveTo(3.2, -2.7); c.lineTo(5.0, -1.2);
      c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.25); c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(-2.6, -2.8); c.quadraticCurveTo(0.6, -3.5, 3.4, -2.0); c.stroke();
      if (st.stiefel) {
        c.strokeStyle = rgba("#000000", 0.25); c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(-3.9, -0.6); c.lineTo(-1.0, -0.6); c.stroke();
      }
    }
    c.restore();
  }

  function zeichneBein(c, rig, welche, cfg, style, thighFarbe, shinFarbe, fussArt) {
    var leg = welche === "N" ? rig.legN : rig.legF;
    var dunkelF = farbton(thighFarbe, 0.82);
    var dunkelS = farbton(shinFarbe, 0.82);
    strich(c, [leg.start, leg.joint, leg.end], Math.max(cfg.legOberBreit, cfg.legUnterBreit) + 1.7, STRICH);
    strich(c, [leg.start, leg.joint], cfg.legOberBreit, welche === "F" ? dunkelF : thighFarbe);
    strich(c, [leg.joint, leg.end], cfg.legUnterBreit, welche === "F" ? dunkelS : shinFarbe);
    c.fillStyle = welche === "F" ? dunkelF : thighFarbe;
    kreis(c, leg.joint.x, leg.joint.y, cfg.legUnterBreit * 0.47); c.fill();
    if (style.stiefel && fussArt !== "bare") {
      var u = loesePunkt(leg.joint, leg.end, 0.38);
      strich(c, [u, leg.end], cfg.legUnterBreit + 1.7, STRICH);
      strich(c, [u, leg.end], cfg.legUnterBreit + 0.2, style.shoe || "#24272d");
      c.strokeStyle = style.shoeDetail || "#9aa1a8"; c.lineWidth = 1.0;
      c.beginPath(); c.moveTo(u.x - 2.9, u.y); c.lineTo(u.x + 2.9, u.y); c.stroke();
    }
    c.strokeStyle = rgba("#ffffff", 0.12); c.lineWidth = 1.2;
    c.beginPath();
    var sh = loesePunkt(leg.start, leg.joint, 0.35);
    c.moveTo(sh.x - 1.2, sh.y); c.lineTo(sh.x - 1.2 + (leg.joint.x - sh.x) * 0.55, sh.y + (leg.joint.y - sh.y) * 0.55);
    c.stroke();
    zeichneFuss(c, leg, welche === "N" ? rig.footNA : rig.footFA, cfg, style, fussArt);
  }

  function loesePunkt(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  function zeichneArm(c, rig, welche, cfg, upperFarbe, lowerFarbe, handTyp, handFarben, handGroesse, dunkel) {
    var arm = welche === "N" ? rig.armN : rig.armF;
    var fo = dunkel ? farbton(upperFarbe, 0.8) : upperFarbe;
    var fu = dunkel ? farbton(lowerFarbe, 0.8) : lowerFarbe;
    strich(c, [arm.start, arm.joint, arm.end], Math.max(cfg.armOberBreit, cfg.armUnterBreit) + 1.7, STRICH);
    strich(c, [arm.start, arm.joint], cfg.armOberBreit, fo);
    strich(c, [arm.joint, arm.end], cfg.armUnterBreit, fu);
    c.fillStyle = fu;
    kreis(c, arm.joint.x, arm.joint.y, cfg.armUnterBreit * 0.46); c.fill();
    c.strokeStyle = rgba("#ffffff", dunkel ? 0.06 : 0.14); c.lineWidth = 1.15;
    c.beginPath();
    var m = loesePunkt(arm.start, arm.joint, 0.3);
    c.moveTo(m.x - 1.1, m.y); c.lineTo(m.x - 1.1 + (arm.joint.x - m.x) * 0.55, m.y + (arm.joint.y - m.y) * 0.55);
    c.stroke();
    if (handTyp) zeichneHand(c, arm, cfg, handTyp, handFarben, handGroesse);
  }

  function rumpfPfad(c, rig, cfg) {
    var hip = rig.hip, sh = rig.sh;
    var dx = sh.x - hip.x, dy = sh.y - hip.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / len, uy = dy / len;
    var fx = -uy, fy = ux;
    var ts = [0, 0.3, 0.64, 0.88, 1.05];
    var ws = [cfg.hipW, cfg.waistW, cfg.chestW, cfg.shoulderW, cfg.shoulderW * 0.45];
    function breite(t) {
      for (var i = 0; i < ts.length - 1; i++) {
        if (t <= ts[i + 1]) return lerp(ws[i], ws[i + 1], (t - ts[i]) / (ts[i + 1] - ts[i]));
      }
      return ws[ws.length - 1];
    }
    function P(t, seite) {
      var w = breite(zig(t, 0, 1.05));
      return { x: hip.x + dx * t + fx * seite * w * 0.5, y: hip.y + dy * t + fy * seite * w * 0.5 };
    }
    var pts = [
      P(-0.08, 0), P(-0.06, -0.7), P(0.12, -1), P(0.34, -1),
      P(0.66, -1), P(0.88, -1), P(1.03, -0.55), P(1.1, 0),
      P(1.03, 0.55), P(0.88, 1), P(0.66, 1), P(0.34, 1),
      P(0.12, 1), P(-0.06, 0.7)
    ];
    glatterPfad(c, pts);
  }

  function kopfForm(c, typ, r, skin, skinDark, skinLight) {
    c.save();
    /* Ohr */
    c.fillStyle = skinDark;
    c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.ellipse(-r * 0.56, r * 0.08, r * 0.24, r * 0.34, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = rgba("#000000", 0.25); c.lineWidth = 0.7;
    c.beginPath(); c.arc(-r * 0.58, r * 0.05, r * 0.12, -1.2, 1.4); c.stroke();
    /* Schädel / Kiefer / Nase */
    c.fillStyle = skin;
    c.strokeStyle = STRICH; c.lineWidth = 1.2;
    c.beginPath();
    if (typ === "ape") {
      c.moveTo(-r * 0.9, -r * 0.05);
      c.bezierCurveTo(-r * 0.95, -r * 0.85, -r * 0.25, -r * 1.12, r * 0.28, -r * 0.92);
      c.bezierCurveTo(r * 0.65, -r * 0.8, r * 0.98, -r * 0.45, r * 1.02, -r * 0.02);
      c.quadraticCurveTo(r * 1.15, r * 0.24, r * 1.12, r * 0.5);
      c.bezierCurveTo(r * 1.02, r * 0.95, r * 0.55, r * 1.05, r * 0.02, r * 0.98);
      c.bezierCurveTo(-r * 0.55, r * 0.95, -r * 0.88, r * 0.55, -r * 0.9, -r * 0.05);
    } else if (typ === "gecko") {
      c.moveTo(-r * 0.92, -r * 0.06);
      c.bezierCurveTo(-r * 0.98, -r * 0.88, -r * 0.2, -r * 1.08, r * 0.32, -r * 0.86);
      c.bezierCurveTo(r * 0.78, -r * 0.68, r * 0.94, -r * 0.22, r * 1.04, r * 0.04);
      c.quadraticCurveTo(r * 1.24, r * 0.18, r * 1.16, r * 0.36);
      c.quadraticCurveTo(r * 1.0, r * 0.82, r * 0.42, r * 0.9);
      c.bezierCurveTo(-r * 0.45, r * 1.0, -r * 0.9, r * 0.58, -r * 0.92, -r * 0.06);
    } else {
      c.moveTo(-r * 0.9, -r * 0.05);
      c.bezierCurveTo(-r * 0.95, -r * 0.9, -r * 0.2, -r * 1.1, r * 0.3, -r * 0.88);
      c.bezierCurveTo(r * 0.72, -r * 0.7, r * 0.94, -r * 0.28, r * 0.97, r * 0.02);
      c.quadraticCurveTo(r * 1.12, r * 0.12, r * 1.12, r * 0.24);
      c.quadraticCurveTo(r * 1.02, r * 0.34, r * 0.96, r * 0.38);
      c.bezierCurveTo(r * 0.95, r * 0.8, r * 0.55, r * 1.02, r * 0.04, r * 0.99);
      c.bezierCurveTo(-r * 0.55, r * 0.96, -r * 0.88, r * 0.58, -r * 0.9, -r * 0.05);
    }
    c.closePath(); c.fill(); c.stroke();
    /* Wangen- und Kieferschatten */
    c.fillStyle = rgba("#000000", typ === "ape" ? 0.12 : 0.07);
    c.beginPath(); c.ellipse(-r * 0.08, r * 0.5, r * 0.62, r * 0.38, 0.08, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(skinLight || "#ffffff", 0.22);
    c.beginPath(); c.ellipse(r * 0.52, -r * 0.42, r * 0.34, r * 0.18, -0.25, 0, Math.PI * 2); c.fill();
    if (typ === "gecko") {
      c.strokeStyle = rgba(skinDark, 0.65); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-r * 0.5, r * 0.34); c.quadraticCurveTo(-r * 0.15, r * 0.7, r * 0.25, r * 0.62); c.stroke();
      c.fillStyle = rgba("#e8f0b8", 0.5);
      kreis(c, r * 0.96, r * 0.1, r * 0.055); c.fill();
    } else if (typ === "ape") {
      c.fillStyle = rgba("#000000", 0.18);
      c.beginPath(); c.ellipse(r * 0.68, r * 0.28, r * 0.42, r * 0.35, 0.05, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#2a2422";
      c.beginPath(); c.ellipse(r * 0.94, r * 0.26, r * 0.10, r * 0.07, 0, 0, Math.PI * 2); c.fill();
    } else {
      c.strokeStyle = rgba("#000000", 0.22); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(r * 0.8, r * 0.2); c.quadraticCurveTo(r * 0.9, r * 0.28, r * 0.96, r * 0.22); c.stroke();
    }
    c.restore();
  }

  function kopfGesicht(c, r, skin, skinDark, opt) {
    opt = opt || {};
    var face = opt.face || "guard";
    var boese = opt.boese !== false;
    var blick = opt.blick || 0.15;
    var augen = [[r * 0.48, -r * 0.17, r * 0.17, r * 0.20], [r * 0.06, -r * 0.19, r * 0.145, r * 0.18]];
    if (opt.brille) {
      c.strokeStyle = "#2b2b30"; c.lineWidth = r * 0.075;
      for (var b = 0; b < 2; b++) { c.beginPath(); c.arc(augen[b][0], augen[b][1], r * 0.27, 0, Math.PI * 2); c.stroke(); }
      c.beginPath(); c.moveTo(augen[1][0] + r * 0.27, augen[1][1]); c.lineTo(augen[0][0] - r * 0.27, augen[0][1]); c.stroke();
    }
    if (face === "ko") {
      c.strokeStyle = "#221c18"; c.lineWidth = r * 0.11; c.lineCap = "round";
      for (var k = 0; k < 2; k++) {
        var ax = augen[k][0], ay = augen[k][1], sz = r * 0.17;
        c.beginPath(); c.moveTo(ax - sz, ay - sz); c.lineTo(ax + sz, ay + sz);
        c.moveTo(ax + sz, ay - sz); c.lineTo(ax - sz, ay + sz); c.stroke();
      }
    } else if (face === "cry") {
      c.strokeStyle = "#221c18"; c.lineWidth = r * 0.1; c.lineCap = "round";
      for (var q = 0; q < 2; q++) {
        c.beginPath();
        c.arc(augen[q][0], augen[q][1] + r * 0.04, r * 0.15, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      }
      c.fillStyle = "#8fe8ff";
      for (var tr = 0; tr < 4; tr++) {
        c.beginPath(); c.ellipse(augen[tr % 2][0] + r * 0.1, r * (0.22 + tr * 0.15), r * 0.07, r * 0.14, 0, 0, Math.PI * 2); c.fill();
      }
    } else if (face === "happy") {
      c.strokeStyle = "#221c18"; c.lineWidth = r * 0.11; c.lineCap = "round";
      for (var h = 0; h < 2; h++) {
        c.beginPath(); c.arc(augen[h][0], augen[h][1] + r * 0.06, r * 0.16, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
      }
    } else {
      var zu = face === "hurt" || face === "strike" || opt.blinzeln;
      for (var i = 0; i < 2; i++) {
        var e = augen[i];
        c.fillStyle = "#f9f7ee";
        c.strokeStyle = "rgba(30,20,16,0.5)"; c.lineWidth = r * 0.045;
        c.beginPath(); c.ellipse(e[0], e[1], e[2], zu ? e[3] * 0.72 : e[3], 0, 0, Math.PI * 2); c.fill(); c.stroke();
        if (!zu) {
          c.fillStyle = opt.iris || "#3a5a38";
          kreis(c, e[0] + blick * r * 0.16, e[1] + r * 0.01, e[2] * 0.55); c.fill();
          c.fillStyle = "#15110f";
          kreis(c, e[0] + blick * r * 0.2, e[1] + r * 0.01, e[2] * 0.34); c.fill();
          c.fillStyle = "#ffffff";
          kreis(c, e[0] + blick * r * 0.1, e[1] - r * 0.05, e[2] * 0.17); c.fill();
        } else {
          c.strokeStyle = "#221c18"; c.lineWidth = r * 0.09; c.lineCap = "round";
          c.beginPath(); c.moveTo(e[0] - e[2] * 0.8, e[1]); c.lineTo(e[0] + e[2] * 0.8, e[1]); c.stroke();
        }
      }
    }
    /* Augenbrauen */
    if (!opt.keineBrauen) {
      var braueFarbe = opt.braue || "#2c211b";
      c.strokeStyle = braueFarbe; c.lineWidth = r * (opt.dickeBraue || 0.14); c.lineCap = "round";
      var yy = -r * 0.41;
      if (face === "hurt") {
        c.beginPath(); c.moveTo(augen[1][0] - r * 0.18, yy - r * 0.04); c.lineTo(augen[1][0] + r * 0.18, yy + r * 0.04);
        c.moveTo(augen[0][0] - r * 0.2, yy + r * 0.04); c.lineTo(augen[0][0] + r * 0.22, yy - r * 0.04); c.stroke();
      } else if (face === "cry") {
        c.beginPath(); c.moveTo(augen[1][0] - r * 0.16, yy + r * 0.08); c.lineTo(augen[1][0] + r * 0.18, yy - r * 0.02);
        c.moveTo(augen[0][0] - r * 0.18, yy - r * 0.02); c.lineTo(augen[0][0] + r * 0.16, yy + r * 0.08); c.stroke();
      } else if (boese || face === "strike" || face === "windup") {
        c.beginPath(); c.moveTo(augen[1][0] - r * 0.18, yy - r * 0.09); c.lineTo(augen[1][0] + r * 0.17, yy + r * 0.05);
        c.moveTo(augen[0][0] - r * 0.2, yy + r * 0.01); c.lineTo(augen[0][0] + r * 0.22, yy - r * 0.08); c.stroke();
      } else {
        c.beginPath(); c.moveTo(augen[1][0] - r * 0.16, yy + r * 0.02); c.lineTo(augen[1][0] + r * 0.17, yy - r * 0.02);
        c.moveTo(augen[0][0] - r * 0.18, yy - r * 0.02); c.lineTo(augen[0][0] + r * 0.2, yy + r * 0.01); c.stroke();
      }
    }
    /* Mund */
    var mx = r * 0.56, my = r * 0.48;
    c.strokeStyle = opt.mundFarbe || "#5b2e24"; c.lineWidth = r * 0.09; c.lineCap = "round";
    if (face === "strike" || face === "shout" || (face === "hurt" && !opt.keinMund)) {
      c.fillStyle = "#321617";
      c.beginPath(); c.ellipse(mx + r * 0.05, my, r * 0.26, r * 0.2, -0.15, 0, Math.PI * 2); c.fill();
      c.strokeStyle = STRICH; c.lineWidth = r * 0.07; c.stroke();
      c.fillStyle = "#fff3df";
      c.beginPath(); c.ellipse(mx + r * 0.05, my - r * 0.11, r * 0.18, r * 0.055, -0.15, 0, Math.PI * 2); c.fill();
      if (face === "strike" || face === "shout") {
        c.fillStyle = "#e0605a";
        c.beginPath(); c.ellipse(mx + r * 0.02, my + r * 0.07, r * 0.12, r * 0.06, 0.1, 0, Math.PI * 2); c.fill();
      }
    } else if (face === "windup" && !opt.keinMund) {
      /* zusammengebissene Zähne vor dem Schlag */
      c.fillStyle = "#fff3df";
      c.beginPath(); rr(c, mx - r * 0.16, my - r * 0.07, r * 0.4, r * 0.17, r * 0.05); c.fill();
      c.strokeStyle = "#5b2e24"; c.lineWidth = r * 0.055;
      c.beginPath(); rr(c, mx - r * 0.16, my - r * 0.07, r * 0.4, r * 0.17, r * 0.05); c.stroke();
      c.beginPath(); c.moveTo(mx - r * 0.02, my - r * 0.07); c.lineTo(mx - r * 0.02, my + r * 0.1);
      c.moveTo(mx + r * 0.12, my - r * 0.07); c.lineTo(mx + r * 0.12, my + r * 0.1); c.stroke();
    } else if (face === "cry") {
      c.fillStyle = "#3a1a1c";
      c.beginPath(); c.ellipse(mx, my + r * 0.04, r * 0.2, r * 0.15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    } else if (face === "ko") {
      c.beginPath(); c.moveTo(mx - r * 0.16, my); c.quadraticCurveTo(mx, my - r * 0.12, mx + r * 0.16, my);
      c.quadraticCurveTo(mx, my + r * 0.12, mx - r * 0.16, my); c.stroke();
    } else if (face === "hurt") {
      c.beginPath(); c.moveTo(mx - r * 0.18, my + r * 0.02);
      c.quadraticCurveTo(mx, my - r * 0.12, mx + r * 0.2, my - r * 0.02); c.stroke();
    } else if (opt.laecheln) {
      c.beginPath(); c.moveTo(mx - r * 0.2, my - r * 0.02); c.quadraticCurveTo(mx, my + r * 0.18, mx + r * 0.24, my - r * 0.12); c.stroke();
      c.fillStyle = rgba("#fff3df", 0.8);
      c.beginPath(); c.moveTo(mx - r * 0.05, my + r * 0.04); c.lineTo(mx + r * 0.17, my + r * 0.02); c.lineTo(mx + r * 0.03, my + r * 0.12); c.closePath(); c.fill();
    } else if (boese) {
      c.beginPath(); c.moveTo(mx - r * 0.2, my + r * 0.04); c.quadraticCurveTo(mx, my - r * 0.02, mx + r * 0.22, my + r * 0.05); c.stroke();
      c.beginPath(); c.moveTo(mx - r * 0.05, my + r * 0.01); c.lineTo(mx - r * 0.02, my + r * 0.1); c.lineTo(mx + r * 0.04, my + r * 0.06); c.stroke();
    } else {
      c.beginPath(); c.moveTo(mx - r * 0.18, my); c.quadraticCurveTo(mx, my + r * 0.1, mx + r * 0.2, my - r * 0.02); c.stroke();
    }
    /* Schweißtropfen bei der Anstrengung */
    if (face === "windup") {
      c.fillStyle = "rgba(160,230,255,0.85)"; c.strokeStyle = "rgba(40,90,120,0.7)"; c.lineWidth = r * 0.04;
      c.beginPath(); c.moveTo(-r * 0.46, -r * 0.62); c.quadraticCurveTo(-r * 0.6, -r * 0.34, -r * 0.44, -r * 0.3); c.quadraticCurveTo(-r * 0.3, -r * 0.36, -r * 0.46, -r * 0.62); c.fill(); c.stroke();
    }
  }

  /* --- fig-special.js --- */
  function poseSpezial(nr, q, basis, cfg) {
    var sy = cfg.standY;
    var keys = [0, 0.14, 0.30, 0.36, 0.58, 0.80, 1];
    var B = basis, W, S, F, R1, R2;
    function P(o) { return poseMit(basis, o); }
    if (nr === 1) {
      W = P({ hx: -1.5, hy: sy + 5, lean: -0.10, head: 0.04, handN: [16, sy - 39], handF: [-8, sy - 24], footN: [9, -3.2], footF: [-9, -3.2] });
      S = P({ hx: 2, hy: sy + 3, lean: 0.18, head: -0.05, handN: [39, sy - 31], handF: [29, sy - 8], footN: [9, -3.2], footF: [-9, -3.2] });
      F = P({ hx: 1.5, hy: sy + 2, lean: 0.15, head: 0.02, handN: [30, sy - 9], handF: [39, sy - 31], footN: [9, -3.2], footF: [-9, -3.2] });
      R1 = P({ hy: sy + 1, lean: 0.07, handN: [20, sy - 24], handF: [10, sy - 17] });
      R2 = P({ hy: sy + 0.3, lean: 0.06, handN: [16, sy - 27], handF: [9, sy - 29] });
    } else if (nr === 2) {
      W = P({ hx: -2, hy: sy + 6, lean: -0.14, head: 0.05, handN: [-5, sy - 26], handF: [9, sy - 39], footN: [8, -3.2], footF: [-8, -3.2] });
      S = P({ hx: 2, hy: sy + 2, lean: 0.16, head: -0.04, handN: [36, sy - 38], handF: [33, sy - 10], footN: [4, -3.2], footF: [-8, -14], footFA: -0.25 });
      F = P({ hx: 1.5, hy: sy + 2, lean: 0.04, head: 0.02, handN: [30, sy - 11], handF: [37, sy - 36], footN: [5, -3.2], footF: [-6, -10], footFA: -0.16 });
      R1 = P({ hy: sy + 1, lean: 0.09, handN: [21, sy - 20], handF: [13, sy - 34] });
      R2 = P({ hy: sy + 0.3, lean: 0.06, handN: [16, sy - 27], handF: [9, sy - 30] });
    } else if (nr === 3) {
      W = P({ hx: -3, hy: sy + 7, lean: -0.24, head: -0.12, handN: [9, sy - 23], handF: [4, sy - 27], footN: [9, -3.2], footF: [-9, -3.2] });
      S = P({ hx: 6, hy: sy + 3, lean: 0.50, head: 0.10, handN: [5, sy - 10], handF: [0, sy - 14], footN: [10, -3.2], footF: [-10, -3.2] });
      F = P({ hx: 5.5, hy: sy + 3.5, lean: 0.44, head: 0.08, handN: [8, sy - 14], handF: [3, sy - 17], footN: [10, -3.2], footF: [-10, -3.2] });
      R1 = P({ hx: 2, hy: sy + 3, lean: 0.16, handN: [13, sy - 26], handF: [8, sy - 29] });
      R2 = P({ hx: 0.5, hy: sy + 1, lean: 0.07, handN: [14, sy - 28], handF: [9, sy - 31] });
    } else if (nr === 4) {
      W = P({ hx: -3, hy: sy + 8, lean: -0.12, head: -0.04, handN: [3, sy - 30], handF: [8, sy - 34], footN: [10, -3.2], footF: [-10, -3.2] });
      S = P({ hx: 6, hy: sy + 4, lean: 0.38, head: 0.04, handN: [31, sy - 22], handF: [24, sy - 26], footN: [11, -3.2], footF: [-11, -3.2] });
      F = P({ hx: 5, hy: sy + 5, lean: 0.32, head: 0.02, handN: [27, sy - 20], handF: [20, sy - 24], footN: [11, -3.2], footF: [-11, -3.2] });
      R1 = P({ hx: 2, hy: sy + 5, lean: 0.14, handN: [15, sy - 26], handF: [10, sy - 29] });
      R2 = P({ hx: 0.4, hy: sy + 2, lean: 0.07, handN: [14, sy - 28], handF: [9, sy - 31] });
    } else if (nr === 5) {
      W = P({ hx: -1, hy: sy + 1, lean: -0.08, head: -0.06, handN: [10, sy - 51], handF: [-3, sy - 16], footN: [9, -3.2], footF: [-8, -3.2] });
      S = P({ hx: 2, hy: sy + 2, lean: 0.03, head: 0.03, handN: [36, sy - 37], handF: [30, sy - 10], footN: [4, -3.2], footF: [-10, -15], footFA: -0.3 });
      F = P({ hx: 1.5, hy: sy + 2, lean: -0.02, head: 0.04, handN: [29, sy - 11], handF: [36, sy - 36], footN: [4, -3.2], footF: [-7, -9], footFA: -0.2 });
      R1 = P({ hy: sy + 1, lean: 0.05, handN: [20, sy - 24], handF: [7, sy - 18] });
      R2 = P({ hy: sy + 0.3, lean: 0.06, handN: [16, sy - 27], handF: [9, sy - 30] });
    } else if (nr === 6) {
      W = P({ hx: -2, hy: sy + 14, lean: 0.22, head: 0.06, handN: [8, sy + 4], handF: [8, sy - 4], footN: [9, -3.2], footF: [-9, -3.2] });
      S = P({ hx: 3, hy: sy, lean: -0.18, head: 0.10, handN: [31, sy - 44], handF: [7, sy - 25], footN: [8, -3.2], footF: [-8, -3.2] });
      F = P({ hx: 2.5, hy: sy, lean: -0.11, head: 0.05, handN: [29, sy - 38], handF: [7, sy - 24], footN: [8, -3.2], footF: [-8, -3.2] });
      R1 = P({ hx: 1, hy: sy + 2, lean: 0.02, handN: [16, sy - 24], handF: [8, sy - 20] });
      R2 = P({ hy: sy + 0.3, lean: 0.06, handN: [15, sy - 27], handF: [9, sy - 30] });
    } else if (nr === 7) {
      W = P({ hx: -2, hy: sy + 8, lean: -0.10, head: -0.03, handN: [-4, sy - 23], handF: [15, sy - 28], footN: [10, -3.2], footF: [-11, -3.2] });
      S = P({ hx: 5, hy: sy + 7, lean: 0.24, head: 0.02, handN: [41, sy - 24], handF: [32, sy - 28], handNOffen: 1, handFOffen: 1, footN: [11, -3.2], footF: [-10, -3.2] });
      F = P({ hx: 4.5, hy: sy + 7, lean: 0.20, head: 0.02, handN: [37, sy - 24], handF: [29, sy - 27], handNOffen: 1, handFOffen: 1, footN: [11, -3.2], footF: [-10, -3.2] });
      R1 = P({ hx: 2, hy: sy + 5, lean: 0.08, handN: [21, sy - 25], handF: [14, sy - 26] });
      R2 = P({ hx: 0.4, hy: sy + 2, lean: 0.06, handN: [15, sy - 28], handF: [9, sy - 31] });
    } else if (nr === 8) {
      W = P({ hx: -1, hy: sy + 13, lean: 0.28, head: 0.12, handN: [12, sy + 1], handF: [8, sy - 1], footN: [7, -10], footF: [-4, -9], footNA: 0.45, footFA: 0.4 });
      S = P({ hx: 5, hy: sy + 8, lean: 0.42, head: 0.14, handN: [14, sy - 2], handF: [10, sy - 5], footN: [10, -12], footF: [1, -14], footNA: 0.5, footFA: 0.4 });
      F = P({ hx: 4, hy: sy + 8, lean: 0.36, head: 0.12, handN: [12, sy - 2], handF: [9, sy - 4], footN: [10, -12], footF: [1, -14], footNA: 0.5, footFA: 0.4 });
      R1 = P({ hx: 2, hy: sy + 8, lean: 0.18, handN: [14, sy - 17], handF: [9, sy - 19], footN: [8, -5], footF: [-4, -5], footNA: 0.1, footFA: 0.1 });
      R2 = P({ hx: 0.5, hy: sy + 2, lean: 0.07, handN: [15, sy - 27], handF: [9, sy - 30] });
    } else {
      W = P({ hx: -2.5, hy: sy + 6, lean: -0.24, head: -0.05, handN: [-8, sy - 9], handF: [-3, sy - 33], footN: [11, -3.2], footF: [-11, -3.2] });
      S = P({ hx: 5, hy: sy + 6, lean: 0.34, head: 0.05, handN: [40, sy - 31], handF: [34, sy - 15], footN: [11, -3.2], footF: [-11, -3.2] });
      F = P({ hx: 4, hy: sy + 6, lean: 0.29, head: 0.03, handN: [30, sy - 13], handF: [38, sy - 25], footN: [11, -3.2], footF: [-11, -3.2] });
      R1 = P({ hx: 2, hy: sy + 4, lean: 0.12, handN: [20, sy - 25], handF: [12, sy - 22] });
      R2 = P({ hx: 0.4, hy: sy + 1, lean: 0.06, handN: [15, sy - 28], handF: [9, sy - 31] });
    }
    return poseFolge(keys, [B, W, S, F, R1, R2, B], q);
  }

  function ringBoden(c, R, q, stil, nr) {
    var hitQ = 0.2 / 0.62;
    var vor = q < hitQ;
    var t = vor ? glatt(eins(q / 0.30)) : 1;
    var fade = vor ? 0.26 + 0.55 * t : eins(1 - (q - hitQ) / 0.56);
    if (fade <= 0) return;
    c.save();
    c.translate(0, 0);
    c.scale(1, 0.25);
    c.globalAlpha = fade;
    c.strokeStyle = stil.farbe; c.lineWidth = 2.0;
    c.beginPath(); c.arc(0, 0, R * t, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = stil.farbe2; c.lineWidth = 0.95;
    c.beginPath(); c.arc(0, 0, R * t * 0.68, 0, Math.PI * 2); c.stroke();
    if (!vor) {
      c.globalAlpha = fade * 0.6;
      c.strokeStyle = stil.farbe;
      c.lineWidth = 1.1;
      c.setLineDash([3.2, 2.2]);
      c.beginPath(); c.arc(0, 0, R * (1 + 0.12 * (1 - fade)), 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  function spirale(c, cx, cy, r0, r1, dreh, farbe, alpha, lw, wick) {
    if (alpha <= 0.005) return;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = farbe; c.lineWidth = lw; c.lineCap = "round";
    c.beginPath();
    for (var i = 0; i <= 28; i++) {
      var f = i / 28;
      var a = dreh + f * Math.PI * 2 * wick;
      var rr = lerp(r0, r1, f);
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.72;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  }

  function bogen(c, x, y, r, a0, a1, farbe, lw, alpha) {
    if (alpha <= 0.005) return;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = farbe; c.lineWidth = lw; c.lineCap = "round";
    c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
    c.restore();
  }

  function ellipseLicht(c, x, y, rx, ry, farbe, alpha) {
    if (alpha <= 0.005) return;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = farbe;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneAnker(c, x, y, s, farbe, farbe2, alpha) {
    c.save();
    c.translate(x, y); c.scale(s, s);
    c.globalAlpha = alpha;
    c.strokeStyle = farbe; c.fillStyle = farbe2; c.lineWidth = 2.0; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(0, -11); c.lineTo(0, 12); c.stroke();
    c.beginPath(); c.moveTo(-7, -6); c.lineTo(7, -6); c.stroke();
    c.beginPath(); c.arc(0, 12, 11, 0.1, Math.PI - 0.1); c.stroke();
    c.beginPath(); c.moveTo(-10, 8); c.lineTo(-12, 14); c.moveTo(10, 8); c.lineTo(12, 14); c.stroke();
    c.lineWidth = 1.4;
    c.beginPath(); c.arc(0, -14, 3.5, 0, Math.PI * 2); c.stroke();
    c.fillStyle = farbe;
    c.globalAlpha = alpha * 0.35;
    c.beginPath(); c.arc(0, 2, 9, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneTasche(c, x, y, s, winkel, farbe, farbe2, alpha) {
    if (alpha <= 0.01) return;
    c.save();
    c.translate(x, y); c.rotate(winkel); c.scale(s, s);
    c.globalAlpha = alpha;
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    rr(c, -6, -3, 12, 11, 2.2); c.fill(); c.stroke();
    c.strokeStyle = farbe2; c.lineWidth = 1.3;
    c.beginPath(); c.arc(0, -3, 4.2, Math.PI, Math.PI * 2); c.stroke();
    c.fillStyle = farbe2;
    c.fillRect(-4.5, 0.4, 9, 1.7);
    c.restore();
  }

  function zeichneSpezialEffekt(c, p, q, nr, hinten, rig, cfg, style, t) {
    var stil = SPEZIALE[nr] || SPEZIALE[1];
    var a = p.angriff || {};
    var scale = cfg.H / 100;
    var R = (a.radius || 110) / scale;
    var hitQ = 0.2 / 0.62;
    var vor = q < hitQ;
    var nach = q >= hitQ;
    var fade = nach ? eins(1 - (q - hitQ) / 0.55) : eins(q / 0.26);
    var sprung = nach ? glatt(eins((q - hitQ) / 0.10)) : 0;
    if (hinten) {
      ringBoden(c, R, q, stil, nr);
      if (nr === 1) {
        var wachstum = vor ? lerp(0.38, 0.70, eins(q / hitQ)) : lerp(0.70, 1.0, eins((q - hitQ) / 0.24));
        for (var s1 = 0; s1 < 3; s1++) {
          spirale(c, (s1 - 1) * 9, -47 + (s1 - 1) * 5, 8, R * 0.46 * wachstum,
            q * 10 + s1 * 2.1 + t * 2.5, s1 % 2 ? stil.farbe2 : stil.farbe, fade * (0.55 - s1 * 0.1), 2.0 - s1 * 0.35, 2.1);
        }
        bogen(c, 0, -48, R * 0.52 * wachstum, -0.4 + q * 8, 0.9 + q * 8, stil.farbe2, 1.4, fade * 0.55);
        bogen(c, 0, -48, R * 0.40 * wachstum, 2.4 + q * 8, 3.7 + q * 8, stil.farbe, 1.2, fade * 0.5);
      } else if (nr === 2) {
        var rad2 = vor ? lerp(24, 39, eins(q / hitQ)) : lerp(39, R * 0.58, sprung);
        var dreh2 = q * 18 + t * 2.2;
        for (var b2 = 0; b2 < 3; b2++) {
          var w2 = dreh2 + b2 * 2.094;
          var bx = Math.cos(w2) * rad2 * 0.88;
          var by = -44 + Math.sin(w2) * 18;
          zeichneTasche(c, bx, by, lerp(0.8, 1.35, vor ? eins(q / hitQ) : sprung), w2 + Math.PI * 0.5, b2 % 2 ? stil.farbe2 : stil.farbe, b2 % 2 ? stil.farbe : "#fff2b0", fade * (0.45 + (b2 % 2) * 0.2));
        }
        for (var a2 = 0; a2 < 3; a2++) {
          var yy2 = -26 - a2 * 15;
          bogen(c, 0, yy2, R * 0.42 + a2 * 5, dreh2 * 0.8 + a2, dreh2 * 0.8 + a2 + 2.2, a2 % 2 ? stil.farbe2 : stil.farbe, 1.5, fade * 0.38);
        }
      } else if (nr === 3) {
        c.save();
        c.globalAlpha = fade * 0.5;
        c.strokeStyle = stil.farbe; c.lineWidth = 1.3; c.lineCap = "round";
        for (var l3 = 0; l3 < 7; l3++) {
          var yy3 = -70 + l3 * 7;
          var len3 = lerp(8, R * 0.75, eins((q - 0.05) / 0.30)) * (1 - l3 * 0.05);
          c.beginPath(); c.moveTo(-18 - len3 * 0.5, yy3); c.lineTo(-10, yy3); c.stroke();
        }
        for (var l32 = 0; l32 < 5; l32++) {
          var aa32 = -0.75 + l32 * 0.37;
          var rr3 = lerp(20, R * 0.72, eins((q - 0.12) / 0.30));
          c.beginPath();
          c.moveTo(Math.cos(aa32) * rr3 * 0.78, -76 + Math.sin(aa32) * rr3 * 0.5);
          c.lineTo(Math.cos(aa32) * rr3, -76 + Math.sin(aa32) * rr3 * 0.5);
          c.stroke();
        }
        c.restore();
        ellipseLicht(c, rig.kopf.x + 10, rig.kopf.y + 4, R * 0.34 * fade, 12, stil.farbe, fade * 0.18);
      } else if (nr === 4) {
        zeichneAnker(c, lerp(-12, 14, vor ? eins(q / hitQ) : 1), lerp(-82, -58, vor ? eins(q / hitQ) : 1),
          lerp(0.85, 1.45, vor ? eins(q / hitQ) : sprung), stil.farbe, stil.farbe2, fade * 0.82);
        if (nach) {
          c.save();
          c.globalAlpha = fade * 0.65;
          c.strokeStyle = stil.farbe2; c.lineWidth = 1.25; c.lineCap = "round";
          for (var c4 = 0; c4 < 5; c4++) {
            var xx4 = -R * 0.55 + c4 * R * 0.27;
            c.beginPath(); c.moveTo(xx4, 0); c.lineTo(xx4 - 5, -8 - (c4 % 2) * 5); c.lineTo(xx4 + 2, -14 - (c4 % 2) * 4); c.stroke();
          }
          c.restore();
          for (var w4 = 0; w4 < 2; w4++) {
            var rw4 = R * (0.42 + w4 * 0.28) * (0.55 + 0.45 * sprung);
            bogen(c, 0, -42, rw4, -2.8, -0.4, w4 ? stil.farbe2 : stil.farbe, 1.6, fade * (0.36 - w4 * 0.1));
          }
        }
      } else if (nr === 5) {
        var phase5 = vor ? eins(q / hitQ) : 1;
        c.save();
        c.globalAlpha = fade * 0.18;
        var farben5 = [stil.farbe, stil.farbe2, "#fff2b0", "#b08cff"];
        for (var b5 = 0; b5 < 4; b5++) {
          var ang5 = t * 0.8 + b5 * 1.57;
          var breite5 = (0.12 + 0.14 * phase5) * (1 - b5 * 0.1);
          c.fillStyle = farben5[b5];
          c.beginPath();
          c.moveTo(0, -101);
          c.lineTo(Math.cos(ang5 - breite5) * R * 0.9, Math.sin(ang5 - breite5) * R * 0.24);
          c.lineTo(Math.cos(ang5 + breite5) * R * 0.9, Math.sin(ang5 + breite5) * R * 0.24);
          c.closePath(); c.fill();
        }
        c.restore();
      } else if (nr === 6) {
        c.save();
        c.globalAlpha = fade * 0.4;
        c.strokeStyle = stil.farbe2; c.lineWidth = 1.2; c.lineCap = "round";
        for (var st6 = 0; st6 < 7; st6++) {
          var xx6 = -R * 0.55 + st6 * R * 0.18;
          var h6 = (30 + (st6 % 3) * 18) * fade;
          c.beginPath(); c.moveTo(xx6, 0); c.lineTo(xx6 + 4, -h6); c.stroke();
        }
        c.restore();
        ellipseLicht(c, 0, -4, R * 0.52, 7, stil.farbe, fade * 0.22);
      } else if (nr === 7) {
        c.save();
        c.globalAlpha = fade * 0.32;
        var fl7 = c.createRadialGradient(0, -42, 4, 0, -42, R * 0.55);
        fl7.addColorStop(0, stil.farbe2); fl7.addColorStop(0.5, stil.farbe); fl7.addColorStop(1, rgba(stil.farbe, 0));
        c.fillStyle = fl7;
        c.beginPath(); c.ellipse(0, -42, R * 0.46, 30, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      } else if (nr === 8) {
        var rad8 = vor ? lerp(22, 31, eins(q / hitQ)) : 32;
        var dreh8 = q * 22 + t * 3;
        c.save();
        c.translate(9, -43); c.rotate(dreh8);
        c.globalAlpha = fade * 0.88;
        c.strokeStyle = "#1b1e22"; c.lineWidth = 12;
        c.beginPath(); c.arc(0, 0, rad8, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = "#30343a"; c.lineWidth = 9;
        c.beginPath(); c.arc(0, 0, rad8, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = "#111317"; c.lineWidth = 1.8;
        for (var tr8 = 0; tr8 < 12; tr8++) {
          var ta8 = tr8 * Math.PI / 6;
          c.beginPath();
          c.moveTo(Math.cos(ta8) * (rad8 - 5), Math.sin(ta8) * (rad8 - 5));
          c.lineTo(Math.cos(ta8 + 0.18) * (rad8 + 4.6), Math.sin(ta8 + 0.18) * (rad8 + 4.6));
          c.stroke();
        }
        c.strokeStyle = "#c9d0d5"; c.lineWidth = 1.8;
        c.beginPath(); c.arc(0, 0, rad8 * 0.55, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = "#7f8b92"; c.lineWidth = 1.3;
        for (var sp8 = 0; sp8 < 6; sp8++) {
          var sa8 = sp8 * Math.PI / 3;
          c.beginPath(); c.moveTo(Math.cos(sa8) * 3, Math.sin(sa8) * 3); c.lineTo(Math.cos(sa8) * rad8 * 0.53, Math.sin(sa8) * rad8 * 0.53); c.stroke();
        }
        c.fillStyle = stil.farbe; c.strokeStyle = STRICH; c.lineWidth = 1.2;
        c.beginPath(); c.arc(0, 0, 4.3, 0, Math.PI * 2); c.fill(); c.stroke();
        c.restore();
        if (nach) {
          c.save();
          c.globalAlpha = fade * 0.45;
          c.strokeStyle = stil.farbe2; c.lineWidth = 1.4; c.lineCap = "round";
          for (var sk8 = 0; sk8 < 3; sk8++) {
            var lx8 = -R * 0.35 - sk8 * 12;
            c.beginPath(); c.moveTo(lx8, -50); c.lineTo(lx8 - 22, -50); c.stroke();
            c.beginPath(); c.moveTo(lx8 + 4, -34); c.lineTo(lx8 - 14, -34); c.stroke();
          }
          c.restore();
        }
      } else {
        var phase9 = vor ? eins(q / hitQ) : glatt(eins((q - hitQ) / 0.16));
        var farben9 = [stil.farbe, stil.farbe2, "#ff7aa8", "#ffffff"];
        for (var w9 = 0; w9 < 3; w9++) {
          var rw9 = vor ? lerp(18, R * 0.45, phase9) : lerp(R * 0.62, R * (0.9 - w9 * 0.1), phase9);
          var al9 = fade * (0.6 - w9 * 0.14);
          bogen(c, 0, -48, rw9, -1.65, 1.65, farben9[w9], 3.4 - w9 * 0.7, al9);
          bogen(c, 0, -48, rw9 * 0.82, 2.1, 4.4, farben9[w9 + 1], 1.8, al9 * 0.6);
        }
        if (nach) {
          c.save();
          c.globalAlpha = fade * 0.22;
          c.fillStyle = stil.farbe2;
          c.beginPath();
          c.ellipse(R * 0.55, -48, R * 0.32, 24, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }
    } else {
      if (nr === 1) {
        bogen(c, -4, -55, R * 0.38, 2.6 + q * 11, 4.0 + q * 11, stil.farbe2, 1.5, fade * 0.55);
        bogen(c, 4, -40, R * 0.28, 0.2 + q * 11, 1.6 + q * 11, stil.farbe, 1.3, fade * 0.5);
      } else if (nr === 2) {
        for (var f2 = 0; f2 < 2; f2++) {
          var rf2 = R * (0.34 + f2 * 0.18) * (0.6 + 0.4 * (vor ? eins(q / hitQ) : 1));
          bogen(c, 0, -46, rf2, q * 14 + f2 * 2.2, q * 14 + f2 * 2.2 + 1.9, f2 ? stil.farbe2 : "#fff2b0", 1.5, fade * 0.45);
        }
      } else if (nr === 3) {
        for (var w3 = 0; w3 < 3; w3++) {
          var rw3 = R * (0.35 + w3 * 0.24) * (0.55 + 0.45 * eins((q - 0.08) / 0.32));
          bogen(c, 0, -44, rw3, -0.75, 0.75, w3 ? stil.farbe2 : "#ffffff", 1.6, fade * (0.44 - w3 * 0.1));
        }
      } else if (nr === 4) {
        for (var s4 = 0; s4 < 2; s4++) {
          var rw4f = R * (0.46 + s4 * 0.28) * (0.55 + 0.45 * sprung);
          bogen(c, 0, -42, rw4f, -0.7, 0.7, s4 ? stil.farbe : stil.farbe2, 1.8, fade * (0.5 - s4 * 0.16));
        }
      } else if (nr === 5) {
        c.save();
        c.translate(0, -102 + Math.sin(t * 3) * 2);
        c.globalAlpha = fade * 0.95;
        c.fillStyle = "#d8e4ea"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
        kreis(c, 0, 0, 11.5); c.fill(); c.stroke();
        c.strokeStyle = rgba("#ffffff", 0.8); c.lineWidth = 0.75;
        for (var mb = -2; mb <= 2; mb++) {
          c.beginPath(); c.moveTo(-10, mb * 3.5); c.lineTo(10, mb * 3.5); c.stroke();
          c.beginPath(); c.ellipse(0, 0, Math.abs(mb) * 4.5 + 1.5, 11, 0, 0, Math.PI * 2); c.stroke();
        }
        c.fillStyle = stil.farbe; c.globalAlpha = fade * 0.5;
        kreis(c, -3, -4, 4); c.fill();
        c.restore();
        for (var sp5 = 0; sp5 < 6; sp5++) {
          var sa5 = t * 1.5 + sp5 * 1.047;
          var sx5 = Math.cos(sa5) * (18 + sp5 % 2 * 9), sy5 = -48 + Math.sin(sa5 * 1.7) * 26;
          var al5 = fade * (0.45 + 0.45 * Math.abs(Math.sin(t * 5 + sp5)));
          c.save(); c.globalAlpha = al5; c.fillStyle = sp5 % 2 ? stil.farbe2 : "#fff2b0";
          c.translate(sx5, sy5); c.rotate(sa5);
          c.beginPath();
          for (var z5 = 0; z5 < 4; z5++) {
            var r15 = 3.4, r25 = 1.2, a15 = z5 * Math.PI / 2, a25 = a15 + Math.PI / 4;
            c.lineTo(Math.cos(a15) * r15, Math.sin(a15) * r15);
            c.lineTo(Math.cos(a25) * r25, Math.sin(a25) * r25);
          }
          c.closePath(); c.fill(); c.restore();
        }
      } else if (nr === 6) {
        for (var w6 = 0; w6 < 3; w6++) {
          var rw6 = R * (0.30 + w6 * 0.22) * (0.5 + 0.5 * eins((q - 0.10) / 0.32));
          bogen(c, 4, -50, rw6, -1.25, 0.3, w6 ? stil.farbe2 : stil.farbe, 2.2 - w6 * 0.5, fade * (0.5 - w6 * 0.12));
        }
        c.save();
        c.globalAlpha = fade * 0.7;
        c.fillStyle = stil.farbe2;
        for (var fu6 = 0; fu6 < 3; fu6++) {
          var fx6 = 20 + fu6 * 4, fy6 = -82 - fu6 * 10;
          c.beginPath(); c.moveTo(fx6, fy6 + 10); c.quadraticCurveTo(fx6 + 8, fy6, fx6, fy6 - 8);
          c.quadraticCurveTo(fx6 - 4, fy6 + 1, fx6, fy6 + 10); c.fill();
        }
        c.restore();
      } else if (nr === 7) {
        var laenge7 = vor ? lerp(12, 34, eins(q / hitQ)) : lerp(34, R * 0.88, eins((q - hitQ) / 0.15));
        zeichneDrache(c, laenge7, q, stil, fade * 0.92);
        for (var fl7b = 0; fl7b < 5; fl7b++) {
          var af7 = q * 12 + fl7b * 1.25;
          var xf7 = rig.armN.end.x + Math.cos(af7) * 10, yf7 = rig.armN.end.y + Math.sin(af7) * 7;
          c.save(); c.globalAlpha = fade * 0.55; c.fillStyle = fl7b % 2 ? stil.farbe2 : stil.farbe;
          c.beginPath(); c.ellipse(xf7, yf7, 2.8, 1.5, af7, 0, Math.PI * 2); c.fill(); c.restore();
        }
      } else if (nr === 8) {
        bogen(c, 9, -43, 34, q * 21 + t * 2, q * 21 + t * 2 + 1.15, stil.farbe2, 2.0, fade * 0.55);
        bogen(c, 9, -43, 29, q * 21 + t * 2 + 2.1, q * 21 + t * 2 + 3.0, stil.farbe, 1.6, fade * 0.5);
        for (var sp8f = 0; sp8f < 5; sp8f++) {
          var sa8f = q * 18 + sp8f * 1.25;
          var sx8 = 9 + Math.cos(sa8f) * 35, sy8 = -8 + Math.abs(Math.sin(sa8f)) * 8;
          c.save(); c.globalAlpha = fade * 0.7; c.strokeStyle = sp8f % 2 ? stil.farbe : "#ffe28a"; c.lineWidth = 1.1;
          c.beginPath(); c.moveTo(sx8, sy8); c.lineTo(sx8 + 7, sy8 - 4); c.stroke(); c.restore();
        }
      } else {
        var phase9f = vor ? eins(q / hitQ) : glatt(eins((q - hitQ) / 0.15));
        for (var f9 = 0; f9 < 4; f9++) {
          var rf9 = vor ? lerp(20, R * 0.48, phase9f) : lerp(R * 0.66, R * (0.98 - f9 * 0.08), phase9f);
          var baseR = rf9;
          bogen(c, 0, -48, baseR, -1.45, 1.45, f9 === 0 ? "#ffffff" : f9 === 1 ? stil.farbe : f9 === 2 ? stil.farbe2 : "#ff7aa8",
            4.2 - f9 * 0.8, fade * (0.55 - f9 * 0.11));
        }
        c.save();
        c.globalAlpha = fade * 0.5;
        c.strokeStyle = stil.farbe2; c.lineWidth = 1.7; c.lineCap = "round";
        for (var st9 = 0; st9 < 6; st9++) {
          var an9 = -1.1 + st9 * 0.44;
          var rr9 = lerp(R * 0.6, R * 1.02, phase9f);
          c.beginPath();
          c.moveTo(Math.cos(an9) * rr9 * 0.8, -48 + Math.sin(an9) * rr9 * 0.8);
          c.lineTo(Math.cos(an9) * rr9 * 1.03, -48 + Math.sin(an9) * rr9 * 1.03);
          c.stroke();
        }
        c.restore();
      }
    }
  }

  function zeichneDrache(c, laenge, q, stil, alpha) {
    if (alpha <= 0.01 || laenge < 4) return;
    c.save();
    c.globalAlpha = alpha;
    c.lineCap = "round"; c.lineJoin = "round";
    var kopfX = -12 + laenge;
    var kopfY = -50 - Math.sin(q * 12) * 4;
    var pts = [];
    for (var i = 0; i <= 10; i++) {
      var f = i / 10;
      var x = -14 + (kopfX + 14) * f;
      var y = -48 + Math.sin(f * Math.PI * 3 + q * 14) * (2 + f * 6) - f * 4;
      pts.push({ x: x, y: y });
      if (i === 0) continue;
    }
    c.strokeStyle = STRICH; c.lineWidth = 9.5;
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (var j = 1; j < pts.length; j++) c.lineTo(pts[j].x, pts[j].y);
    c.stroke();
    c.strokeStyle = stil.farbe; c.lineWidth = 7.2;
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (var j2 = 1; j2 < pts.length; j2++) c.lineTo(pts[j2].x, pts[j2].y);
    c.stroke();
    c.strokeStyle = stil.farbe2; c.lineWidth = 2.0;
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (var j3 = 1; j3 < pts.length; j3++) c.lineTo(pts[j3].x, pts[j3].y);
    c.stroke();
    /* Rückenstacheln */
    c.fillStyle = stil.farbe2;
    for (var d = 1; d < pts.length - 1; d += 2) {
      var p = pts[d];
      c.beginPath(); c.moveTo(p.x - 3, p.y - 2); c.lineTo(p.x, p.y - 8); c.lineTo(p.x + 3, p.y - 2); c.closePath(); c.fill();
    }
    /* Kopf */
    c.save();
    c.translate(kopfX, kopfY);
    c.fillStyle = stil.farbe; c.strokeStyle = STRICH; c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-8, -7); c.lineTo(3, -10); c.lineTo(11, -5); c.lineTo(9, 0);
    c.lineTo(13, 4); c.lineTo(6, 9); c.lineTo(-2, 8); c.lineTo(-9, 4); c.closePath();
    c.fill(); c.stroke();
    /* Hörner */
    c.fillStyle = stil.farbe2;
    c.beginPath(); c.moveTo(-2, -8); c.lineTo(-10, -17); c.lineTo(1, -9); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(2, -9); c.lineTo(0, -18); c.lineTo(6, -8); c.closePath(); c.fill();
    /* Auge, Zähne, Barthaare */
    c.fillStyle = "#fff6b0"; c.beginPath(); c.ellipse(4, -3, 2.4, 1.7, 0.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#2a0d08"; c.beginPath(); c.ellipse(4.8, -3, 1.0, 1.4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff6df"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(4, 3); c.lineTo(7, 6.5); c.lineTo(9, 2); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = stil.farbe2; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(8, 0); c.quadraticCurveTo(17, -6, 22, -2); c.stroke();
    c.beginPath(); c.moveTo(7, 3); c.quadraticCurveTo(15, 8, 20, 5); c.stroke();
    c.restore();
    c.restore();
  }

  /* SPEZIAL_FORTSETZUNG */

  /* --- fig-hero.js --- */
  function basisSpieler(t, cfg) {
    var sy = cfg.standY;
    var atem = Math.sin(t * 2.4);
    var b = basisPose(STILE.spieler, t);
    b.hy = sy + atem * 0.22;
    b.lean = 0.055;
    b.head = -0.015;
    b.handN = [13.5, sy - 29.5 + atem * 0.35];
    b.handF = [9.5, sy - 32.5 - atem * 0.3];
    b.footN = [7.5, -3.2];
    b.footF = [-7.5, -3.2];
    return b;
  }

  function poseSpielerAngriff(p, t, cfg, basis) {
    var a = p.angriff;
    var q = eins((a.t || 0) / (a.dauer || 1));
    var sy = cfg.standY;
    if (a.art === "spezial") return poseSpezial(p.levelNr || 1, q, basis, cfg);
    if (a.art === "schlag") {
      var rechts = (a.variante || 0) === 1;
      if (rechts) {
        /* Rechter Geradschlag: tiefer, mehr Gewicht auf dem Standbein, längerer Ausfallschritt */
        var wind = poseMit(basis, { hx: -1.6, hy: sy + 0.2, lean: -0.07, head: 0.02, handN: [-2, sy - 27], handF: [14, sy - 32.5], footN: [8.5, -3.2], footF: [-8.5, -3.2] });
        var strike = poseMit(basis, { hx: 3.0, hy: sy + 1.8, lean: 0.30, head: 0.025, handN: [42, sy - 22], handF: [9, sy - 34], footN: [11, -3.2], footF: [-8.5, -3.2] });
        var follow = poseMit(basis, { hx: 2.2, hy: sy + 1.2, lean: 0.19, head: 0.015, handN: [33, sy - 21], handF: [9, sy - 33], footN: [11, -3.2], footF: [-8.5, -3.2] });
        var rec = poseMit(basis, { hx: 0.5, lean: 0.085, handN: [21, sy - 26], handF: [10, sy - 32] });
      } else {
        /* Linker Geradschlag: schnell, höher, mehr Schulterdrehung nach vorn */
        var wind = poseMit(basis, { hx: -1.5, hy: sy + 0.2, lean: -0.05, head: 0.02, handF: [-3, sy - 31], handN: [15, sy - 30], footN: [8.5, -3.2], footF: [-8.5, -3.2] });
        var strike = poseMit(basis, { hx: 1.2, hy: sy + 0.4, lean: 0.16, head: 0.025, handF: [43, sy - 34], handN: [13, sy - 32], footN: [8.5, -3.2], footF: [-8.8, -3.2] });
        var follow = poseMit(basis, { hx: 0.8, hy: sy + 0.3, lean: 0.10, head: 0.015, handF: [34, sy - 33], handN: [13, sy - 32], footN: [8.5, -3.2], footF: [-8.8, -3.2] });
        var rec = poseMit(basis, { hx: 0.4, lean: 0.08, handF: [21, sy - 30], handN: [13, sy - 32] });
      }
      return poseFolge([0, 0.14, 0.29, 0.43, 0.70, 1], [basis, wind, strike, follow, rec, basis], q);
    }
    if (a.art === "tritt") {
      var hoch = (a.variante || 0) === 0;
      if (!hoch) {
        var wind = poseMit(basis, { hx: -1, hy: sy - 0.4, lean: 0.04, handN: [12, sy - 31], handF: [8, sy - 30], footN: [12, -27], footNA: 0.55, footF: [-7, -3.2] });
        var strike = poseMit(basis, { hx: 5, hy: sy + 0.8, lean: -0.16, head: 0.08, handN: [10, sy - 33], handF: [2, sy - 28], footN: [47, -41], footNA: 0.02, footF: [-7, -3.2] });
        var follow = poseMit(basis, { hx: 4.2, hy: sy + 0.5, lean: -0.11, head: 0.06, handN: [10, sy - 32], handF: [3, sy - 28], footN: [40, -47], footNA: 0.10, footF: [-7, -3.2] });
        var ret1 = poseMit(basis, { hx: 2, hy: sy + 0.4, lean: -0.04, handN: [12, sy - 30], handF: [7, sy - 30], footN: [24, -34], footNA: 0.35, footF: [-7, -3.2] });
        var ret2 = poseMit(basis, { hx: 0.5, hy: sy + 0.2, lean: 0.04, footN: [9, -12], footNA: 0.10, footF: [-7.5, -3.2] });
        return poseFolge([0, 0.16, 0.39, 0.48, 0.70, 0.88, 1], [basis, wind, strike, follow, ret1, ret2, basis], q);
      }
      var windH = poseMit(basis, { hx: -1.5, hy: sy + 0.5, lean: -0.10, handN: [13, sy - 32], handF: [6, sy - 29], footN: [4, -3.2], footF: [-2, -28], footFA: 0.55 });
      var strikeH = poseMit(basis, { hx: 4.5, hy: sy + 0.5, lean: -0.30, head: 0.10, handN: [9, sy - 34], handF: [1, sy - 26], footN: [2, -3.2], footF: [46, -66], footFA: -0.10 });
      var followH = poseMit(basis, { hx: 3.5, hy: sy + 0.5, lean: -0.22, head: 0.08, handN: [10, sy - 33], handF: [2, sy - 27], footN: [2, -3.2], footF: [38, -58], footFA: -0.20 });
      var retH1 = poseMit(basis, { hx: 1.5, hy: sy + 0.5, lean: -0.06, handN: [12, sy - 31], handF: [6, sy - 29], footN: [5, -3.2], footF: [18, -42], footFA: 0.20 });
      var retH2 = poseMit(basis, { hx: 0.4, hy: sy + 0.2, lean: 0.04, footN: [7, -3.2], footF: [-2, -14], footFA: 0.20 });
      return poseFolge([0, 0.16, 0.39, 0.48, 0.70, 0.88, 1], [basis, windH, strikeH, followH, retH1, retH2, basis], q);
    }
    return basis;
  }

  function hockePose(basis, sy) {
    return poseMit(basis, {
      hx: 0, hy: sy + 15, lean: 0.30, head: 0.09,
      handN: [16.5, sy - 5.5], handF: [25.5, sy - 13.5],
      footN: [9, -3.2], footF: [-9, -3.2], footNA: 0, footFA: 0
    });
  }

  /* Eigene Angriffsanimationen aus der Duckhaltung: tiefe Haken und ein
     flacher Tritt. Die Pose bleibt am Anfang und Ende in der Hocke, damit
     zwischen zwei Angriffen kein Aufrichten sichtbar wird. */
  function poseSpielerGeducktAngriff(p, t, cfg, basis) {
    var a = p.angriff;
    var q = eins((a.t || 0) / (a.dauer || 1));
    var sy = cfg.standY;
    var duckBasis = hockePose(basis, sy);
    if (a.art === "schlag") {
      var rechts = (a.variante || 0) === 1;
      if (rechts) {
        var windR = poseMit(duckBasis, { hx: -2, hy: sy + 16.5, lean: 0.18, head: 0.08, handN: [12, sy - 1], handF: [24.5, sy - 14], footN: [9, -3.2], footF: [-9, -3.2] });
        var strikeR = poseMit(duckBasis, { hx: 4, hy: sy + 13, lean: 0.42, head: 0.045, handN: [43, sy - 2], handF: [25.5, sy - 10.5], footN: [10, -3.2], footF: [-10, -3.2] });
        var followR = poseMit(duckBasis, { hx: 3, hy: sy + 13.5, lean: 0.34, head: 0.06, handN: [34, sy - 4], handF: [26.5, sy - 14], footN: [10, -3.2], footF: [-10, -3.2] });
        var recR = poseMit(duckBasis, { hx: 1, hy: sy + 14.5, lean: 0.31, head: 0.08, handN: [16.5, sy - 4], handF: [26.5, sy - 14] });
        return poseFolge([0, 0.14, 0.29, 0.43, 0.70, 1], [duckBasis, windR, strikeR, followR, recR, duckBasis], q);
      }
      var windL = poseMit(duckBasis, { hx: -2, hy: sy + 16.5, lean: 0.20, head: 0.08, handF: [24.5, sy - 14], handN: [15, sy - 6], footN: [9, -3.2], footF: [-9, -3.2] });
      var strikeL = poseMit(duckBasis, { hx: 3.5, hy: sy + 13, lean: 0.39, head: 0.05, handF: [42, sy - 4], handN: [19, sy - 5], footN: [10, -3.2], footF: [-10, -3.2] });
      var followL = poseMit(duckBasis, { hx: 2.6, hy: sy + 13.5, lean: 0.32, head: 0.06, handF: [33, sy - 6], handN: [16, sy - 5], footN: [10, -3.2], footF: [-10, -3.2] });
      var recL = poseMit(duckBasis, { hx: 0.8, hy: sy + 14.5, lean: 0.30, head: 0.08, handF: [25.5, sy - 10], handN: [15.5, sy - 5] });
      return poseFolge([0, 0.14, 0.29, 0.43, 0.70, 1], [duckBasis, windL, strikeL, followL, recL, duckBasis], q);
    }
    if (a.art === "tritt") {
      var windT = poseMit(duckBasis, { hx: -1.5, hy: sy + 16.5, lean: 0.18, head: 0.07, footN: [13, -9], footNA: 0.3, footF: [-8, -3.2] });
      var strikeT = poseMit(duckBasis, { hx: 4.5, hy: sy + 13.5, lean: 0.12, head: 0.06, footN: [44, -16], footNA: 0.05, footF: [-8, -3.2], footFA: 0 });
      var followT = poseMit(duckBasis, { hx: 3.5, hy: sy + 14, lean: 0.17, head: 0.07, footN: [36, -22], footNA: 0.12, footF: [-8, -3.2], footFA: 0 });
      var retT = poseMit(duckBasis, { hx: 1.5, hy: sy + 15, lean: 0.26, head: 0.08, footN: [22, -13], footNA: 0.25, footF: [-8.5, -3.2] });
      var recT = poseMit(duckBasis, { hx: 0.4, hy: sy + 15, lean: 0.29, head: 0.09, footN: [11, -5], footNA: 0.1, footF: [-9, -3.2] });
      return poseFolge([0, 0.16, 0.39, 0.48, 0.70, 0.88, 1], [duckBasis, windT, strikeT, followT, retT, recT, duckBasis], q);
    }
    return duckBasis;
  }

  function backlogPose(basis, sy, hx, lean, handN, handF, head) {
    return poseMit(basis, { hx: hx, hy: sy + 0.2, lean: lean, head: head, handN: handN, handF: handF, footN: [8.5, -3.2], footF: [-8.5, -3.2] });
  }

  function poseSpieler(p, t, cfg) {
    var basis = basisSpieler(t, cfg);
    var sy = cfg.standY;
    var zust = p.zustand || "idle";
    var pose = basis;
    if (p.angriff) {
      pose = p.angriff.geduckt ? poseSpielerGeducktAngriff(p, t, cfg, basis) : poseSpielerAngriff(p, t, cfg, basis);
    } else if (zust === "gehen" && !p.ducken) {
      var phase = (p.lauf || 0) * 9;
      var stride = Math.sin(phase);
      var cosp = Math.cos(phase);
      pose = poseMit(basis, {
        hy: sy + Math.abs(stride) * 1.1,
        lean: 0.075,
        handN: [13.5 + stride * 1.6, sy - 29.5 + Math.abs(stride) * 0.6],
        handF: [9.5 - stride * 1.6, sy - 32.5 + Math.abs(stride) * 0.5],
        footN: [7.5 + stride * 10.5, -3.2 - Math.max(0, cosp) * 5.2],
        footF: [-7.5 - stride * 10.5, -3.2 - Math.max(0, -cosp) * 5.2],
        footNA: 0.12 * Math.max(0, cosp),
        footFA: 0.12 * Math.max(0, -cosp)
      });
    }
    if (!p.angriff && p.y < 0) {
      var luft = glatt(eins(-(p.y || 0) / 55));
      var jp = poseMit(pose, {
        hx: 0, hy: sy - 1 + 2 * luft, lean: 0.09, head: -0.01,
        handN: [11, sy - 32], handF: [8, sy - 36],
        footN: [8, -3.2 - 23 * luft], footF: [-5, -3.2 - 16 * luft],
        footNA: -0.35 * luft, footFA: -0.45 * luft
      });
      pose = poseMisch(pose, jp, luft);
    }
    var duckW = p.duckW != null ? eins(p.duckW) : (p.ducken ? 1 : 0);
    if (!p.angriff && duckW > 0.001) {
      var dp = hockePose(basis, sy);
      pose = poseMisch(pose, dp, glatt(duckW));
    }
    if (p.trefferT > 0) {
      var fr = eins(p.trefferT / 0.34);
      var hp = poseMit(pose, {
        shift: -7 * fr, lean: pose.lean - 0.42 * fr, head: -0.26 * fr,
        handN: [18, sy - 21], handF: [2, sy - 24]
      });
      pose = poseMisch(pose, hp, glatt(fr));
    }
    return pose;
  }

  function zeichneHeroShorts(c, rig, cfg, style) {
    c.save();
    c.translate(rig.hip.x, rig.hip.y);
    c.rotate(rig.lean);
    c.fillStyle = style.pants;
    c.strokeStyle = STRICH; c.lineWidth = 1.35;
    rr(c, -cfg.hipW * 0.62, -4.5, cfg.hipW * 1.24, 15.5, 4.5); c.fill(); c.stroke();
    c.fillStyle = style.waist;
    rr(c, -cfg.hipW * 0.63, -5.6, cfg.hipW * 1.26, 4.1, 1.5); c.fill();
    c.fillStyle = style.pants2;
    c.beginPath(); c.ellipse(0, 6.5, cfg.hipW * 0.4, 2.2, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    for (var s = 0; s < 2; s++) {
      var leg = s === 0 ? rig.legF : rig.legN;
      var end = loesePunkt(leg.start, leg.joint, 0.62);
      var col = s === 0 ? farbton(style.pants, 0.84) : style.pants;
      glied(c, [leg.start, end], cfg.legOberBreit + 4.0, col);
      var quer = { x: -(leg.joint.y - leg.start.y), y: leg.joint.x - leg.start.x };
      var ql = Math.sqrt(quer.x * quer.x + quer.y * quer.y) || 1;
      quer.x /= ql; quer.y /= ql;
      var w = (cfg.legOberBreit + 4.5) * 0.5;
      c.strokeStyle = style.waist; c.lineWidth = 1.35; c.lineCap = "round";
      c.beginPath();
      c.moveTo(end.x - quer.x * w, end.y - quer.y * w);
      c.lineTo(end.x + quer.x * w, end.y + quer.y * w);
      c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.22); c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(leg.start.x, leg.start.y); c.lineTo(end.x, end.y); c.stroke();
    }
  }

  function zeichneHeroRumpf(c, rig, cfg, style) {
    rumpfPfad(c, rig, cfg);
    c.fillStyle = style.skin;
    c.fill();
    c.strokeStyle = STRICH; c.lineWidth = 1.4; c.stroke();
    /* Bauch- und Brustplatten */
    var hip = rig.hip, sh = rig.sh;
    var dx = sh.x - hip.x, dy = sh.y - hip.y;
    var fx = Math.cos(rig.lean), fy = Math.sin(rig.lean);
    var mx = hip.x + dx * 0.55 + fx * 1.8, my = hip.y + dy * 0.55 + fy * 1.8;
    c.save();
    c.translate(mx, my);
    c.rotate(rig.lean);
    var gr = c.createLinearGradient(-cfg.chestW * 0.3, -12, cfg.chestW * 0.35, 10);
    gr.addColorStop(0, style.skinLight);
    gr.addColorStop(0.55, style.skin);
    gr.addColorStop(1, style.skinDark);
    c.fillStyle = gr;
    c.beginPath(); c.ellipse(0, -3.5, cfg.chestW * 0.37, 11.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba("#e8f6c8", 0.36);
    c.beginPath(); c.ellipse(1.5, -5, cfg.chestW * 0.23, 8, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = rgba(style.skinDark, 0.65); c.lineWidth = 0.9; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -7); c.quadraticCurveTo(0, -11.5, cfg.chestW * 0.3, -6.5); c.stroke();
    c.beginPath(); c.moveTo(0, -8); c.lineTo(0, 7.5); c.stroke();
    for (var a = 0; a < 3; a++) {
      c.beginPath(); c.moveTo(-cfg.chestW * 0.18, -1.5 + a * 3.8); c.lineTo(cfg.chestW * 0.18, -1.2 + a * 3.8); c.stroke();
    }
    c.restore();
    /* Rückenschatten */
    c.save();
    c.globalAlpha = 0.16;
    rumpfPfad(c, rig, cfg); c.fillStyle = "#000000"; c.fill();
    c.restore();
    /* Schulterkappen */
    c.fillStyle = style.skinDark;
    c.beginPath(); c.arc(rig.shN.x, rig.shN.y + 1, cfg.armOberBreit * 0.62, 0, Math.PI * 2); c.fill();
  }

  function zeichneHeroKopf(c, rig, cfg, style, p, t) {
    var r = cfg.headR;
    var zust = p.zustand || "idle";
    var a = p.angriff;
    var face = "guard";
    if (a) face = a.art === "spezial" ? "strike" : (a.t / a.dauer > 0.22 && a.t / a.dauer < 0.68 ? "strike" : "windup");
    if (p.trefferT > 0) face = "hurt";
    if (p.ducken && !a) face = "guard";
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y);
    c.rotate(rig.kopfWinkel);
    /* Kamm hinter dem Kopf */
    c.fillStyle = stilFarbe("kamm", "#2e6b3e"); c.strokeStyle = STRICH; c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-r * 0.55, -r * 0.82);
    c.lineTo(-r * 0.28, -r * 1.24);
    c.lineTo(-r * 0.15, -r * 0.92);
    c.lineTo(r * 0.12, -r * 1.16);
    c.lineTo(r * 0.2, -r * 0.86);
    c.lineTo(r * 0.42, -r * 0.72);
    c.quadraticCurveTo(-r * 0.1, -r * 0.95, -r * 0.55, -r * 0.82);
    c.fill(); c.stroke();
    /* Stirnband-Schweif */
    var w1 = Math.sin(t * 6.5) * r * 0.15;
    var w2 = Math.cos(t * 5.3) * r * 0.18;
    c.fillStyle = stilFarbe("band", "#c9303c"); c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath();
    c.moveTo(-r * 0.72, -r * 0.45);
    c.quadraticCurveTo(-r * 1.35, -r * 0.55 + w1, -r * 1.85, -r * 0.25 + w2);
    c.lineTo(-r * 1.5, -r * 0.06 + w2);
    c.quadraticCurveTo(-r * 1.1, -r * 0.28 + w1, -r * 0.74, -r * 0.18);
    c.closePath(); c.fill(); c.stroke();
    c.beginPath();
    c.moveTo(-r * 0.74, -r * 0.3);
    c.quadraticCurveTo(-r * 1.25, -r * 0.08 + w2, -r * 1.65, r * 0.12 + w1);
    c.lineTo(-r * 1.28, r * 0.3 + w1);
    c.quadraticCurveTo(-r * 1.0, r * 0.04 + w2, -r * 0.7, -r * 0.05);
    c.closePath(); c.fill(); c.stroke();
    kopfForm(c, "gecko", r, style.skin, style.skinDark, style.skinLight);
    kopfGesicht(c, r, style.skin, style.skinDark, {
      face: face, boese: true, iris: "#e8b43a", laecheln: face === "guard", braue: "#2c5935", dickeBraue: 0.16
    });
    /* Schuppenpunkte auf der Wange */
    c.fillStyle = rgba(style.skinDark, 0.5);
    for (var s = 0; s < 3; s++) {
      kreis(c, -r * (0.28 - s * 0.12), r * (0.2 + s * 0.12), r * 0.055); c.fill();
    }
    /* Stirnband vorn */
    c.fillStyle = stilFarbe("band", "#c9303c");
    c.beginPath();
    c.moveTo(-r * 0.82, -r * 0.62);
    c.quadraticCurveTo(0, -r * 0.94, r * 0.78, -r * 0.56);
    c.lineTo(r * 0.72, -r * 0.36);
    c.quadraticCurveTo(0, -r * 0.73, -r * 0.8, -r * 0.42);
    c.closePath(); c.fill();
    c.strokeStyle = "#f0e6d0"; c.lineWidth = 0.75;
    c.beginPath(); c.moveTo(-r * 0.74, -r * 0.5); c.quadraticCurveTo(0, -r * 0.82, r * 0.7, -r * 0.45); c.stroke();
    c.fillStyle = stilFarbe("band2", "#8f1f29"); c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.arc(-r * 0.78, -r * 0.52, r * 0.16, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
  }

  function zeichneSpielerSpur(c, p, q, rig, cfg, style) {
    var a = p.angriff;
    if (!a || a.art === "spezial") return;
    var sy = cfg.standY;
    if (a.art === "schlag") {
      var fa = Math.sin(zig((q - 0.13) / 0.36, 0, 1) * Math.PI);
      if (fa <= 0.01) return;
      var arm = (a.variante || 0) === 1 ? rig.armN : rig.armF;
      var von = a.geduckt ? [2, sy - 8] : [-4, sy - 25];
      var bis = [arm.end.x, arm.end.y];
      c.save();
      for (var i = 1; i <= 3; i++) {
        var f = i / 4;
        var gx = lerp(von[0], bis[0], f), gy = lerp(von[1], bis[1], f);
        c.globalAlpha = fa * 0.22 * f;
        c.fillStyle = style.glove;
        kreis(c, gx - 1.5, gy, 3.6 + f * 0.8); c.fill();
      }
      c.globalAlpha = fa * 0.6;
      c.strokeStyle = "#ffe28a"; c.lineWidth = 1.5; c.lineCap = "round";
      var sh = (a.variante || 0) === 1 ? rig.shN : rig.shF;
      var rad = cfg.armO + cfg.armU * 0.9;
      var aa = arm.angle || 0;
      c.lineCap = "round";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(sh.x, sh.y, rad, aa - 0.62, aa + 0.06);
      c.stroke();
      c.globalAlpha = fa * 0.28; c.lineWidth = 0.9;
      c.beginPath();
      c.arc(sh.x, sh.y, rad * 0.82, aa - 0.42, aa + 0.02);
      c.stroke();
      c.restore();
    } else if (a.art === "tritt") {
      var ft = Math.sin(zig((q - 0.14) / 0.42, 0, 1) * Math.PI);
      if (ft <= 0.01) return;
      var hoch = (a.variante || 0) === 0 && !a.geduckt;
      var leg = a.geduckt ? rig.legN : (hoch ? rig.legF : rig.legN);
      var start = a.geduckt ? [10, -28] : (hoch ? [-2, -28] : [12, -27]);
      c.save();
      for (var j = 1; j <= 4; j++) {
        var fj = j / 5;
        var fx = lerp(start[0], leg.end.x, fj), fy = lerp(start[1], leg.end.y, fj);
        c.globalAlpha = ft * 0.24 * fj;
        c.fillStyle = style.shoe;
        c.beginPath(); c.ellipse(fx + 3, fy + 1, 6.5, 3.4, 0.1, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = ft * 0.5;
      c.strokeStyle = "#ffe28a"; c.lineWidth = 1.5; c.lineCap = "round";
      c.beginPath(); c.moveTo(start[0] + 4, start[1]); c.quadraticCurveTo(lerp(start[0], leg.end.x, 0.6), lerp(start[1], leg.end.y, 0.5) - 8, leg.end.x + 4, leg.end.y); c.stroke();
      c.restore();
    }
  }

  G.zeichneSpieler = function (c, p, x, t, sichtbar, levelNr) {
    if (sichtbar === false) return;
    var style = STILE.spieler, cfg = style.cfg;
    var sy = cfg.standY;
    var y = p.y || 0;
    schatten(c, x, 35, y);
    var pose = poseSpieler(p, t, cfg);
    var rig = rigBerechnen(pose, cfg);
    var scale = cfg.H / 100;
    var a = p.angriff;
    var q = a ? eins((a.t || 0) / (a.dauer || 1)) : 0;
    var nr = levelNr || p.levelNr || 1;
    var stil = SPEZIALE[nr] || SPEZIALE[1];
    c.save();
    c.translate(x, BODEN + y);
    c.scale((p.facing || 1) * scale, scale);
    c.translate(pose.shift || 0, 0);
    if (a && a.art === "spezial") zeichneSpezialEffekt(c, p, q, nr, true, rig, cfg, style, t);
    if (p.spezialGlut > 0) {
      c.save();
      c.globalAlpha = Math.min(0.42, p.spezialGlut * 0.75);
      var rg = c.createRadialGradient(0, -46, 6, 0, -46, 48);
      rg.addColorStop(0, rgba(stil.farbe, 0.8));
      rg.addColorStop(1, rgba(stil.farbe, 0));
      c.fillStyle = rg;
      c.fillRect(-52, -100, 104, 110);
      c.restore();
    }
    c.save();
    if (a && a.art === "spezial" && nr === 8) {
      var roll = glatt(zig((q - 0.10) / 0.48, 0, 1)) * Math.PI * 2;
      c.translate(0, -44); c.rotate(roll); c.translate(0, 44);
    }
    zeichneHeroFigur(c, rig, cfg, style, p, t, nr, q, a);
    c.restore();
    zeichneSpielerSpur(c, p, q, rig, cfg, style);
    if (a && a.art === "spezial") zeichneSpezialEffekt(c, p, q, nr, false, rig, cfg, style, t);
    c.restore();
  };

  function zeichneHeroFigur(c, rig, cfg, style, p, t, nr, q, a) {
    var farVorn = rig.armF.end.x > 17;
    var handTyp = "box";
    var handFarben = { haupt: style.glove, schatten: style.glove2, detail: "#f6edda" };
    var handFarbe = { haupt: farbton(style.glove, 0.82), schatten: farbton(style.glove2, 0.85), detail: "#e6dcc4" };
    var offenN = !!rig.armN.offen, offenF = !!rig.armF.offen;
    var nearHandTyp = offenN ? "bare" : handTyp;
    var farHandTyp = offenF ? "bare" : handTyp;
    var nearHandFarb = offenN ? { haupt: style.skin, schatten: style.skinDark } : handFarben;
    var farHandFarb = offenF ? { haupt: style.skin, schatten: style.skinDark } : handFarbe;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, style.skinDark, style.skinDark, farHandTyp, farHandFarb, 0.96, true);
    zeichneBein(c, rig, "F", cfg, style, farbton(style.skin, 0.82), farbton(style.skin, 0.78), "shoe");
    zeichneBein(c, rig, "N", cfg, style, style.skin, style.skin, "shoe");
    zeichneHeroShorts(c, rig, cfg, style);
    zeichneHeroRumpf(c, rig, cfg, style);
    if (farVorn) zeichneArm(c, rig, "F", cfg, style.skinDark, style.skinDark, farHandTyp, farHandFarb, 0.96, true);
    /* Hals */
    glied(c, [{ x: rig.sh.x + rig.up.x * 1.2, y: rig.sh.y + rig.up.y * 1.2 }, { x: rig.kopf.x, y: rig.kopf.y }], 5.2, style.skin);
    zeichneHeroKopf(c, rig, cfg, style, p, t);
    zeichneArm(c, rig, "N", cfg, style.skin, style.skin, nearHandTyp, nearHandFarb, 1.0, false);
  }

  /* --- fig-enemy-core.js --- */
  function basisGegner(e, typ, style, t) {
    var cfg = style.cfg, sy = cfg.standY;
    var lean0 = 0.04, footN = [4, -3.2], footF = [-4, -3.2];
    var handN = [7, sy - 18], handF = [3, sy - 17];
    var sf = 0.82;
    if (typ === "schlaeger") {
      lean0 = 0.05; handN = [9, sy - 24]; handF = [6, sy - 15]; footN = [5, -3.2]; footF = [-6, -3.2];
    } else if (typ === "basketballer") {
      lean0 = 0.08; handN = [12, sy - 12]; handF = [10, sy - 11]; footN = [5, -3.2]; footF = [-6, -3.2]; sf = 0.9;
    } else if (typ === "bauch") {
      lean0 = 0.03; handN = [14, sy - 17]; handF = [2, sy - 15]; footN = [5, -3.2]; footF = [-6, -3.2]; sf = 0.72;
    } else if (typ === "karate" || typ === "meister") {
      lean0 = 0.05; handN = [14, sy - 28]; handF = [10, sy - 22]; footN = [8, -3.2]; footF = [-8, -3.2]; sf = 0.9;
    } else if (typ === "oma") {
      lean0 = 0.12; handN = [12, sy - 13]; handF = [5, sy - 15]; footN = [3, -3.2]; footF = [-4, -3.2]; sf = 0.62;
    } else if (typ === "zwerg") {
      lean0 = 0.06; handN = [11, sy - 18]; handF = [4, sy - 17]; footN = [5, -3.2]; footF = [-5, -3.2]; sf = 0.72;
    } else if (typ === "maedchen") {
      lean0 = 0.03; handN = [10, sy - 20]; handF = [5, sy - 17]; footN = [3, -3.2]; footF = [-3, -3.2]; sf = 0.68;
    } else if (typ === "riese") {
      lean0 = 0.05; handN = [13, sy - 15]; handF = [0, sy - 15]; footN = [8, -3.2]; footF = [-8, -3.2]; sf = 0.76;
    } else if (typ === "koenig") {
      lean0 = 0.04; handN = [13, sy - 20]; handF = [4, sy - 18]; footN = [8, -3.2]; footF = [-8, -3.2]; sf = 0.8;
    } else if (typ === "gorilla") {
      lean0 = 0.24; handN = [19, -5.5]; handF = [13, -5]; footN = [8, -3.2]; footF = [-7, -3.2]; sf = 0.6;
    }
    var geht = gehtWert(e);
    var phase = (e.lauf || 0) * 8;
    var stride = geht ? Math.sin(phase) : 0, cosp = geht ? Math.cos(phase) : 0;
    var atem = Math.sin(t * 2.4 + (e.x || 0) * 0.013), wip = Math.sin(t * 5.4 + (e.x || 0) * 0.021);
    var dHx = 0, dHy = 0, dHead = 0, dHnX = 0, dHnY = 0, dHfX = 0, dHfY = 0;
    if (!geht && !e.tot && e.hurtT <= 0) {
      dHy = atem * 0.35;
      if (typ === "schlaeger") { dHnX = wip * 0.9; dHnY = wip * 1.2; dHead = Math.sin(t * 1.7) * 0.03; }
      else if (typ === "basketballer") { var bb = Math.sin(t * 4.2); dHy = Math.abs(bb) * 1.5; dHnX = bb * 1.8; dHfX = -bb * 1.5; dHead = bb * 0.025; }
      else if (typ === "bauch") { dHnY = atem * 1.4; dHfY = -atem * 0.9; dHx = atem * 0.25; }
      else if (typ === "karate" || typ === "meister") { dHy = Math.abs(wip) * 0.9; dHnY = wip * 1.3; dHfY = -wip * 1.1; dHead = Math.sin(t * 2.2) * 0.035; }
      else if (typ === "oma") { dHnX = wip * 1.6; dHnY = Math.abs(wip) * 1.0; dHead = Math.sin(t * 1.9) * 0.04; }
      else if (typ === "zwerg") { dHnY = wip * 1.8; dHnX = Math.sin(t * 3.4) * 1.0; dHead = Math.sin(t * 2.6) * 0.035; }
      else if (typ === "riese") { dHy = atem * 0.85; dHnY = atem * 1.5; dHfY = atem * 1.2; dHead = atem * 0.02; }
      else if (typ === "koenig") { dHx = wip * 0.8; dHead = Math.sin(t * 2.8) * 0.04; dHnY = atem * 0.8; }
      else if (typ === "gorilla") { dHnY = wip * 2.6; dHfY = -wip * 2.6; dHy = Math.abs(wip) * 1.1; dHead = wip * 0.035; }
      else if (typ === "biker") { dHx = wip * 0.9; dHy = Math.abs(atem) * 0.9; dHead = wip * 0.03; dHnX = -wip * 1.1; dHfX = -wip * 1.1; }
      else if (typ === "maedchen") { dHx = wip * 1.2; dHead = Math.sin(t * 3.0 + (e.x || 0) * 0.01) * 0.05; dHnY = Math.abs(wip) * 1.6; dHfY = -wip * 1.2; }
    }
    var base = poseMit(basisPose(style, t), {
      hx: dHx,
      hy: sy + Math.abs(stride) * (typ === "bauch" ? 1.4 : 1.0) - (typ === "gorilla" ? 7.5 : 0) + dHy,
      lean: lean0, head: dHead,
      handN: [handN[0] + stride * 1.5 + dHnX, handN[1] + Math.abs(stride) * 0.5 + dHnY],
      handF: [handF[0] - stride * 1.5 + dHfX, handF[1] + Math.abs(stride) * 0.5 + dHfY],
      footN: [footN[0] + stride * 10 * sf, -3.2 - Math.max(0, cosp) * 4.8 * sf],
      footF: [footF[0] - stride * 10 * sf, -3.2 - Math.max(0, -cosp) * 4.8 * sf],
      footNA: 0.1 * Math.max(0, cosp) * sf,
      footFA: 0.1 * Math.max(0, -cosp) * sf
    });
    return base;
  }

  function gegnerAngriff(typ, cfg, basis) {
    var sy = cfg.standY;
    function P(o) { return poseMit(basis, o); }
    if (typ === "schlaeger") {
      return {
        windup: P({ hx: -2, hy: sy + 0.5, lean: -0.13, head: -0.02, handN: [-2, sy - 39], handF: [12, sy - 29], footN: [5, -3.2], footF: [-6, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: 0.25, head: 0.03, handN: [36, sy - 21], handF: [8, sy - 27], footN: [8, -3.2], footF: [-8, -3.2] }),
        follow: P({ hx: 2, hy: sy + 1.5, lean: 0.31, head: 0.04, handN: [30, sy - 12], handF: [5, sy - 23], footN: [8, -3.2], footF: [-8, -3.2] })
      };
    }
    if (typ === "basketballer") {
      return {
        windup: P({ hx: -1, hy: sy + 0.5, lean: -0.18, head: -0.05, handN: [8, sy - 35], handF: [4, sy - 34], footN: [5, -3.2], footF: [-6, -3.2], bendNear: -1, bendFar: -1 }),
        strike: P({ hx: 4, hy: sy + 2, lean: 0.32, head: 0.06, handN: [37, sy - 13], handF: [29, sy - 14], footN: [10, -3.2], footF: [-8, -3.2] }),
        follow: P({ hx: 3.5, hy: sy + 4, lean: 0.26, head: 0.04, handN: [33, sy - 4], handF: [26, sy - 5], footN: [10, -3.2], footF: [-8, -3.2] })
      };
    }
    if (typ === "bauch") {
      return {
        windup: P({ hx: -2, hy: sy + 0.5, lean: -0.10, head: -0.02, handN: [10, sy - 36], handF: [13, sy - 21], footN: [5, -3.2], footF: [-6, -3.2] }),
        strike: P({ hx: 4, hy: sy + 1, lean: 0.25, head: 0.03, handN: [36, sy - 18], handF: [10, sy - 29], footN: [8, -3.2], footF: [-8, -3.2] }),
        follow: P({ hx: 3, hy: sy + 1.5, lean: 0.30, head: 0.02, handN: [29, sy - 10], handF: [8, sy - 25], footN: [8, -3.2], footF: [-8, -3.2] })
      };
    }
    if (typ === "karate") {
      return {
        windup: P({ hx: -1, hy: sy + 1, lean: -0.04, head: -0.02, handN: [-2, sy - 22], handF: [15, sy - 27], footN: [8, -3.2], footF: [-8, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: 0.18, head: 0.02, handN: [38, sy - 27], handF: [4, sy - 25], footN: [9, -3.2], footF: [-8, -3.2] }),
        follow: P({ hx: 2.5, hy: sy + 1, lean: 0.14, head: 0.01, handN: [33, sy - 26], handF: [4, sy - 25], footN: [9, -3.2], footF: [-8, -3.2] })
      };
    }
    if (typ === "meister") {
      return {
        windup: P({ hx: -2, hy: sy + 3, lean: -0.12, head: -0.04, handN: [-3, sy - 22], handF: [10, sy - 26], handNOffen: 1, handFOffen: 1, footN: [8, -3.2], footF: [-8, -3.2] }),
        strike: P({ hx: 5, hy: sy + 2, lean: 0.23, head: 0.03, handN: [40, sy - 24], handF: [33, sy - 28], handNOffen: 1, handFOffen: 1, footN: [10, -3.2], footF: [-9, -3.2] }),
        follow: P({ hx: 4.5, hy: sy + 2.5, lean: 0.19, head: 0.02, handN: [34, sy - 20], handF: [28, sy - 24], handNOffen: 1, handFOffen: 1, footN: [10, -3.2], footF: [-9, -3.2] })
      };
    }
    if (typ === "oma") {
      return {
        windup: P({ hx: -1, hy: sy + 1, lean: -0.09, head: -0.03, handN: [5, sy - 38], handF: [14, sy - 26], footN: [3, -3.2], footF: [-4, -3.2] }),
        strike: P({ hx: 1.5, hy: sy + 1, lean: 0.16, head: 0.02, handN: [34, sy - 27], handF: [4, sy - 16], footN: [4, -3.2], footF: [-5, -3.2] }),
        follow: P({ hx: 1, hy: sy + 1.5, lean: 0.10, head: 0.01, handN: [27, sy - 20], handF: [5, sy - 16], footN: [4, -3.2], footF: [-5, -3.2] })
      };
    }
    if (typ === "zwerg") {
      return {
        windup: P({ hx: -1, hy: sy + 1, lean: -0.11, head: -0.03, handN: [5, sy - 35], handF: [14, sy - 24], footN: [5, -3.2], footF: [-5, -3.2] }),
        strike: P({ hx: 2, hy: sy + 1, lean: 0.20, head: 0.02, handN: [35, sy - 30], handF: [4, sy - 16], footN: [6, -3.2], footF: [-6, -3.2] }),
        follow: P({ hx: 1.5, hy: sy + 1.5, lean: 0.14, head: 0.01, handN: [28, sy - 22], handF: [5, sy - 16], footN: [6, -3.2], footF: [-6, -3.2] })
      };
    }
    if (typ === "gorilla") {
      return {
        windup: P({ hx: -1, hy: sy + 2, lean: -0.16, head: -0.06, handN: [10, -86], handF: [3, -83], footN: [8, -3.2], footF: [-7, -3.2], bendNear: -1, bendFar: -1 }),
        strike: P({ hx: 5, hy: sy + 12, lean: 0.55, head: 0.10, handN: [34, -4], handF: [27, -3], footN: [10, -3.2], footF: [-9, -3.2] }),
        follow: P({ hx: 4, hy: sy + 13, lean: 0.46, head: 0.05, handN: [30, -7], handF: [23, -6], footN: [10, -3.2], footF: [-9, -3.2] })
      };
    }
    if (typ === "riese") {
      return {
        windup: P({ hx: -2, hy: sy + 2, lean: -0.18, head: -0.04, handN: [8, sy - 50], handF: [-2, sy - 47], footN: [8, -3.2], footF: [-8, -3.2] }),
        strike: P({ hx: 5, hy: sy + 6, lean: 0.34, head: 0.04, handN: [38, sy + 2], handF: [28, sy + 0], footN: [10, -3.2], footF: [-10, -3.2] }),
        follow: P({ hx: 4, hy: sy + 7, lean: 0.28, head: 0.03, handN: [34, sy + 6], handF: [24, sy + 4], footN: [10, -3.2], footF: [-10, -3.2] })
      };
    }
    if (typ === "koenig") {
      return {
        windup: P({ hx: -2, hy: sy + 2, lean: -0.20, head: -0.04, handN: [-4, sy - 35], handF: [16, sy - 27], footN: [8, -3.2], footF: [-8, -3.2] }),
        strike: P({ hx: 6, hy: sy + 2, lean: 0.28, head: 0.03, handN: [39, sy - 27], handF: [5, sy - 33], footN: [10, -3.2], footF: [-10, -3.2] }),
        follow: P({ hx: 5, hy: sy + 3, lean: 0.33, head: 0.02, handN: [34, sy - 17], handF: [4, sy - 30], footN: [10, -3.2], footF: [-10, -3.2] })
      };
    }
    return null;
  }

  function poseGegner(e, typ, t) {
    if (e._spezPose) return e._spezPose;
    if (NEUE_TYPEN && NEUE_TYPEN[typ]) return poseNeuerGegner(e, typ, t);
    var style = STILE[typ], cfg = style.cfg;
    var base = basisGegner(e, typ, style, t);
    if (e.zustand === "ausweichen") {
      var aw = eins((e.zustandT || 0) / 0.32);
      var hop = Math.sin(aw * Math.PI);
      return poseMit(base, {
        shift: -9 * hop, hy: base.hy - 12 * hop, lean: base.lean - 0.26 * hop, head: -0.07 * hop,
        handN: [lerp(base.handN[0], 8, hop), lerp(base.handN[1], cfg.standY - 30, hop)],
        handF: [lerp(base.handF[0], 1, hop), lerp(base.handF[1], cfg.standY - 27, hop)],
        footN: [base.footN[0], -3.2 - 5 * hop], footF: [base.footF[0], -3.2 - 4 * hop]
      });
    }
    if (typ === "biker") return poseBiker(e, cfg, base);
    var ang = gegnerAngriff(typ, cfg, base);
    var pose = base;
    if (ang && e.zustand === "ausholen") {
      var w = eins(e.zustandT / (e.ausholen || 0.5));
      if (w < 0.78) pose = poseMisch(base, ang.windup, glatt(w / 0.78));
      else pose = poseMisch(ang.windup, ang.strike, temp((w - 0.78) / 0.22));
    } else if (ang && e.zustand === "erholen") {
      var r = eins(e.zustandT / (e.erholen || 0.7));
      if (r < 0.16) pose = poseMisch(ang.strike, ang.follow, glatt(r / 0.16));
      else pose = poseMisch(ang.follow, base, glatt((r - 0.16) / 0.84));
    }
    if (e.tot) {
      pose = poseMisch(pose, poseMit(base, { lean: 0.12, head: 0.18, handN: [11, cfg.standY - 26], handF: [0, cfg.standY - 22] }), 0.8);
    } else if (e.hurtT > 0) {
      var fr = eins(e.hurtT / 0.24);
      var hp = poseMit(base, {
        hy: cfg.standY + 1.5 * fr, lean: base.lean - 0.32 * fr, head: -0.18 * fr,
        handN: [lerp(base.handN[0], 15, fr), lerp(base.handN[1], cfg.standY - 27, fr)],
        handF: [lerp(base.handF[0], 4, fr), lerp(base.handF[1], cfg.standY - 23, fr)],
        footN: [base.footN[0] + 2 * fr, -3.2], footF: [base.footF[0] - 3 * fr, -3.2]
      });
      pose = poseMisch(base, hp, glatt(fr));
    }
    if (e.zustand === "hurt" && e.hurtT <= 0) pose = base;
    if (typ === "maedchen" && e.weint) {
      var ph = (e.lauf || 0) * 15, st = Math.sin(ph), cp = Math.cos(ph), sf = 0.62;
      pose = poseMit(base, {
        hx: 1.5, hy: cfg.standY + Math.abs(st) * 1.5, lean: 0.14, head: 0.05,
        handN: [8, cfg.standY - 41.5 + st * 0.5], handF: [3, cfg.standY - 41 - st * 0.5],
        footN: [st * 9 * sf, -3.2 - Math.max(0, cp) * 4.6 * sf],
        footF: [-st * 9 * sf, -3.2 - Math.max(0, -cp) * 4.6 * sf],
        footNA: 0.14 * Math.max(0, cp), footFA: 0.14 * Math.max(0, -cp)
      });
    }
    return pose;
  }

  function gehtWert(e) {
    return (e.zustand === "gehen" || e.zustand === "rasen" || e.zustand === "ausweichen") && Math.abs(e.vx || 0) > 24;
  }

  function beginneFigur(c, e, typ, t) {
    var style = STILE[typ], cfg = style.cfg;
    var pose = poseGegner(e, typ, t);
    var rig = rigBerechnen(pose, cfg);
    c.save();
    c.scale(cfg.H / 100, cfg.H / 100);
    c.translate(pose.shift || 0, 0);
    return { style: style, cfg: cfg, pose: pose, rig: rig };
  }

  function zeichneSchattenRahmen(c, cfg, style) {
    /* dezenter Bodenkontakt unter dem Standbein */
    c.save();
    c.globalAlpha = 0.16;
    c.fillStyle = "#000000";
    c.beginPath(); c.ellipse(0, -2, cfg.hipW * 0.7, 3.2, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneKnueppel(c, hand, winkel, laenge, farbe) {
    c.save();
    c.translate(hand.x, hand.y);
    c.rotate(winkel);
    c.strokeStyle = STRICH; c.fillStyle = farbe || "#8a5a32"; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-3.2, -1.2);
    c.lineTo(laenge * 0.62, -2.4);
    c.quadraticCurveTo(laenge * 0.86, -3.3, laenge, -1.8);
    c.lineTo(laenge, 1.8);
    c.quadraticCurveTo(laenge * 0.86, 3.3, laenge * 0.62, 2.4);
    c.lineTo(-3.2, 1.2);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#4a2e19";
    c.fillRect(-3.2, -1.3, 3.2, 2.6);
    c.strokeStyle = "#d9c7a8"; c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(-2.2, -1.4); c.lineTo(-2.2, 1.4);
    c.moveTo(-0.9, -1.4); c.lineTo(-0.9, 1.4);
    c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.25); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(laenge * 0.56, -2.3); c.lineTo(laenge * 0.82, -2.5); c.stroke();
    c.restore();
  }

  function zeichneBall(c, x, y, r, rot) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0);
    c.fillStyle = "#d27430"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    kreis(c, 0, 0, r); c.fill(); c.stroke();
    c.strokeStyle = "#5e2f14"; c.lineWidth = 0.9;
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
    c.moveTo(-r, 0); c.lineTo(r, 0);
    c.moveTo(0, -r); c.lineTo(0, r);
    c.moveTo(-r * 0.72, -r * 0.72); c.quadraticCurveTo(0, -r * 0.15, r * 0.72, -r * 0.72);
    c.moveTo(-r * 0.72, r * 0.72); c.quadraticCurveTo(0, r * 0.15, r * 0.72, r * 0.72);
    c.stroke();
    c.fillStyle = rgba("#ffffff", 0.2);
    c.beginPath(); c.ellipse(-r * 0.35, -r * 0.42, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneFlasche(c, hand, winkel, farbe, glas, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.fillStyle = farbe || "#3f8f5f"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    c.beginPath();
    c.moveTo(-2.2, -2.8); c.lineTo(2.2, -2.8);
    c.lineTo(2.6, 2.0); c.quadraticCurveTo(2.7, 4.6, 0, 4.6);
    c.quadraticCurveTo(-2.7, 4.6, -2.6, 2.0);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = glas || "#2b6b45";
    c.fillRect(-1.2, -9.4, 2.4, 6.8);
    c.strokeRect(-1.2, -9.4, 2.4, 6.8);
    c.fillStyle = "#e8d6a0";
    c.fillRect(-2.0, -2.2, 4.0, 4.4);
    c.fillStyle = rgba("#ffffff", 0.32);
    c.fillRect(-1.8, 0.2, 1.0, 4.4);
    c.restore();
  }

  function zeichneHandtascheProp(c, hand, winkel, s, farbe) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.fillStyle = farbe || "#6b3a2c"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    rr(c, -6, 1, 12, 11, 3); c.fill(); c.stroke();
    c.strokeStyle = farbe || "#6b3a2c"; c.lineWidth = 1.7;
    c.beginPath(); c.arc(0, 1, 4.3, Math.PI, Math.PI * 2); c.stroke();
    c.fillStyle = "#e8c24a";
    c.fillRect(-1.3, 4.4, 2.6, 2.2);
    c.strokeStyle = rgba("#ffffff", 0.18); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-4.3, 3.2); c.lineTo(4.3, 3.2); c.stroke();
    c.restore();
  }

  function zeichneLutscher(c, hand, winkel) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0);
    c.strokeStyle = "#f6edda"; c.lineWidth = 1.6; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -12); c.stroke();
    c.fillStyle = "#ff5f9e"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    kreis(c, 0, -15, 5.0); c.fill(); c.stroke();
    c.strokeStyle = "#ffd0e2"; c.lineWidth = 0.9;
    c.beginPath(); c.arc(0, -15, 2.7, 0.4, 4.2); c.stroke();
    c.restore();
  }

  /* --- fig-enemy-a.js --- */
  function zeichneBeineLang(c, rig, cfg, style, thigh, shin, fussArt) {
    zeichneBein(c, rig, "F", cfg, style, farbton(thigh, 0.82), farbton(shin, 0.82), fussArt || "shoe");
    zeichneBein(c, rig, "N", cfg, style, thigh, shin, fussArt || "shoe");
  }

  function zeichneRumpfFarbe(c, rig, cfg, farbe, schattenFarbe) {
    rumpfPfad(c, rig, cfg);
    c.fillStyle = farbe; c.fill();
    c.strokeStyle = STRICH; c.lineWidth = 1.35; c.stroke();
    c.save();
    c.globalAlpha = 0.12;
    c.translate(-cfg.chestW * 0.16, 0);
    rumpfPfad(c, rig, cfg);
    c.fillStyle = schattenFarbe || "#000000"; c.fill();
    c.restore();
  }

  function zeichneHals(c, rig, cfg, farbe) {
    glied(c, [
      { x: rig.sh.x + rig.up.x * 1.2, y: rig.sh.y + rig.up.y * 1.2 },
      { x: rig.kopf.x, y: rig.kopf.y }
    ], 5.0, farbe);
  }

  function zeichneShortsUeber(c, rig, cfg, farbe, randfarbe, schattenfarbe) {
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    rr(c, -cfg.hipW * 0.6, -4, cfg.hipW * 1.2, 14.5, 4.2); c.fill(); c.stroke();
    c.fillStyle = randfarbe || farbe;
    rr(c, -cfg.hipW * 0.61, -5.2, cfg.hipW * 1.22, 3.6, 1.4); c.fill();
    c.restore();
    for (var s = 0; s < 2; s++) {
      var leg = s === 0 ? rig.legF : rig.legN;
      var end = loesePunkt(leg.start, leg.joint, 0.62);
      var col = s === 0 ? farbton(farbe, 0.84) : farbe;
      glied(c, [leg.start, end], cfg.legOberBreit + 3.6, col);
      var qx = -(leg.joint.y - leg.start.y), qy = leg.joint.x - leg.start.x;
      var ql = Math.sqrt(qx * qx + qy * qy) || 1;
      qx /= ql; qy /= ql;
      var w = (cfg.legOberBreit + 3.8) * 0.5;
      c.strokeStyle = randfarbe || farbe; c.lineWidth = 1.25; c.lineCap = "round";
      c.beginPath(); c.moveTo(end.x - qx * w, end.y - qy * w); c.lineTo(end.x + qx * w, end.y + qy * w); c.stroke();
    }
  }

  function gegnerGesicht(e, typ) {
    if (e.hurtT > 0) return "hurt";
    if (e.tot) return "ko";
    if (e.zustand === "taumel" || e.zustand === "flug") return "hurt";
    if (e.phase === 2 && e.zustand !== "ausholen" && e.zustand !== "erholen" && e.zustand !== "ausweichen") return "strike";
    if (e.zustand === "ausholen") {
      return e.zustandT / (e.ausholen || 0.5) > 0.68 ? "strike" : "windup";
    }
    if (e.zustand === "erholen") {
      return e.zustandT / (e.erholen || 0.7) < 0.32 ? "strike" : "guard";
    }
    if (e.zustand === "spezialVor") return (e.spezQ || 0) > 0.68 ? "strike" : "windup";
    if (e.zustand === "spezial") return "strike";
    if (e.zustand === "spezialNach") return (e.spezQ || 0) < 0.45 ? "strike" : "guard";
    return "guard";
  }

  G.zeichneSchlaeger = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "schlaeger", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e8b98d", farbe = e.farbe || "#7c4bd0";
    var shirt = farbe, shirt2 = farbton(farbe, 0.68);
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 17;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, shirt2, farbton(haut, 0.84), "bare", farHand, 0.9, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.82), "shoe");
    /* Hoodie-Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, shirt, shirt2);
    /* Kapuze hinter dem Hals */
    c.fillStyle = shirt2; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(rig.sh.x - 3, rig.sh.y + 2.5, cfg.shoulderW * 0.48, 7.2, rig.lean - 0.1, 0, Math.PI * 2);
    c.fill(); c.stroke();
    /* Kängurutasche */
    c.save();
    c.translate(rig.hip.x + rig.up.x * cfg.torsoLen * 0.3 + rig.fwd.x * 5, rig.hip.y + rig.up.y * cfg.torsoLen * 0.3 + rig.fwd.y * 5);
    c.rotate(rig.lean);
    c.fillStyle = shirt2; c.strokeStyle = rgba("#000000", 0.28); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-8, -3); c.lineTo(9, -3); c.lineTo(6, 7); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.1)";
    c.fillRect(-7, -2, 15, 1.2);
    c.restore();
    /* Kordeln */
    c.strokeStyle = "#f0e6d0"; c.lineWidth = 0.95; c.lineCap = "round";
    for (var k = 0; k < 2; k++) {
      var n0 = { x: rig.sh.x + rig.fwd.x * (3 + k * 3) + rig.up.x * -1.5, y: rig.sh.y + rig.fwd.y * (3 + k * 3) + rig.up.y * -1.5 };
      c.beginPath(); c.moveTo(n0.x, n0.y);
      c.quadraticCurveTo(n0.x + 1 + k, n0.y + 8, n0.x - 0.5 + k * 2 + Math.sin(t * 4 + k) * 0.8, n0.y + 14);
      c.stroke();
    }
    if (farVorn) zeichneArm(c, rig, "F", cfg, shirt2, farbton(haut, 0.84), "bare", farHand, 0.9, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* kurze Haare hinten */
    c.fillStyle = style.hair || "#3a2a20"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.18, -r * 0.2, r * 0.88, Math.PI * 0.9, Math.PI * 1.75); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.8), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.8), {
      face: gegnerGesicht(e, "schlaeger"), boese: true, iris: "#4b3a2c", braue: "#2a1c15", dickeBraue: 0.16, blick: 0.35
    });
    /* Dreitagebart */
    c.fillStyle = rgba("#2c201a", 0.22);
    c.beginPath(); c.ellipse(r * 0.32, r * 0.72, r * 0.48, r * 0.28, 0.08, 0, Math.PI); c.fill();
    /* Kappe */
    c.fillStyle = "#24262c"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath();
    c.arc(0, -r * 0.36, r * 0.94, Math.PI * 1.02, Math.PI * 2.02);
    c.quadraticCurveTo(r * 0.45, -r * 0.75, -r * 0.9, -r * 0.22);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#181a1f";
    c.beginPath();
    c.moveTo(r * 0.55, -r * 0.58);
    c.quadraticCurveTo(r * 1.65, -r * 0.52, r * 1.78, -r * 0.34);
    c.quadraticCurveTo(r * 1.3, -r * 0.28, r * 0.52, -r * 0.38);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#3a3d45";
    kreis(c, 0, -r * 1.29, r * 0.12); c.fill();
    c.strokeStyle = rgba("#ffffff", 0.12); c.lineWidth = 0.8;
    c.beginPath(); c.arc(0, -r * 0.36, r * 0.74, Math.PI * 1.15, Math.PI * 1.55); c.stroke();
    /* Ohrring */
    c.strokeStyle = "#d9dfe2"; c.lineWidth = 0.8;
    c.beginPath(); c.arc(-r * 0.6, r * 0.42, r * 0.12, 0, Math.PI * 2); c.stroke();
    c.restore();
    /* Schlagstock */
    var batW = -0.45;
    if (e.zustand === "ausholen") {
      var wBat = eins(e.zustandT / (e.ausholen || 0.42));
      batW = wBat < 0.78 ? lerp(-0.45, -2.1, glatt(wBat / 0.78)) : lerp(-2.1, 0.15, temp((wBat - 0.78) / 0.22));
    } else if (e.zustand === "erholen") {
      var rr2 = eins(e.zustandT / (e.erholen || 0.7));
      batW = rr2 < 0.45 ? lerp(0.15, 0.45, glatt(rr2 / 0.45)) : lerp(0.45, -0.45, glatt((rr2 - 0.45) / 0.55));
    }
    if (e.zustand === "erholen" && e.zustandT < 0.14) {
      c.save(); c.globalAlpha = 0.32; c.strokeStyle = "#ffe28a"; c.lineWidth = 2.0; c.lineCap = "round";
      c.beginPath(); c.arc(rig.shN.x, rig.shN.y, cfg.armO + cfg.armU + 20, -1.6, 0.45); c.stroke();
      c.restore();
    }
    zeichneArm(c, rig, "N", cfg, shirt, haut, "bare", nearHand, 0.95, false);
    if (!e.tot && !e._propWeg) zeichneKnueppel(c, rig.armN.end, e._propW != null ? e._propW : batW, 31, "#a36a38");
    c.restore();
  };

  G.zeichneBasketballer = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "basketballer", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#c98b52", farbe = e.farbe || "#e0762e";
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 17;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, haut, farbton(haut, 0.85), "bare", farHand, 0.92, true);
    /* schlanke Beine + Trikotschorts */
    zeichneBein(c, rig, "F", cfg, style, farbton(haut, 0.82), farbton(haut, 0.78), "shoe");
    zeichneBein(c, rig, "N", cfg, style, haut, haut, "shoe");
    zeichneShortsUeber(c, rig, cfg, farbe, "#f6edda", style.shorts2);
    zeichneRumpfFarbe(c, rig, cfg, farbe, "#a9521d");
    /* Trikotdetails */
    c.save();
    c.translate(rig.hip.x + rig.fwd.x * 0.8, rig.hip.y + rig.up.y * cfg.torsoLen * 0.28);
    c.rotate(rig.lean);
    c.strokeStyle = "#f6edda"; c.lineWidth = 1.1; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.shoulderW * 0.42, 3); c.lineTo(0, 9); c.lineTo(cfg.shoulderW * 0.42, 3); c.stroke();
    c.fillStyle = "#a9521d";
    c.beginPath(); c.moveTo(cfg.chestW * 0.45, -22); c.quadraticCurveTo(cfg.chestW * 0.3, -8, cfg.chestW * 0.46, 6); c.lineTo(cfg.chestW * 0.36, 6); c.quadraticCurveTo(cfg.chestW * 0.2, -8, cfg.chestW * 0.35, -22); c.closePath(); c.fill();
    c.fillStyle = "#f6edda"; c.font = '900 12px "Arial Black", Impact, sans-serif';
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("23", 0, -7);
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, haut, farbton(haut, 0.85), "bare", farHand, 0.92, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = "#231a16"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    for (var cu = 0; cu < 9; cu++) {
      var ca = Math.PI * 1.02 + cu * 0.23;
      var cx = Math.cos(ca) * r * 0.72, cy = -r * 0.38 + Math.sin(ca) * r * 0.62;
      c.beginPath(); c.arc(cx, cy, r * 0.26, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.16));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "basketballer"), boese: true, iris: "#3b2a1e", braue: "#1c1512", dickeBraue: 0.15, blick: 0.35
    });
    /* Stirnband */
    c.fillStyle = "#f6edda";
    c.beginPath(); c.moveTo(-r * 0.87, -r * 0.6); c.quadraticCurveTo(0, -r * 0.78, r * 0.82, -r * 0.52);
    c.lineTo(r * 0.78, -r * 0.34); c.quadraticCurveTo(0, -r * 0.58, -r * 0.84, -r * 0.4); c.closePath(); c.fill();
    c.fillStyle = "#e0762e"; c.fillRect(-r * 0.78, -r * 0.56, r * 0.2, r * 0.16);
    c.restore();
    /* Ballposition aus den Händen */
    var bx = (rig.armN.end.x + rig.armF.end.x) / 2 + 2.2;
    var by = (rig.armN.end.y + rig.armF.end.y) / 2;
    if (e.zustand === "ausholen" || e.zustand === "erholen") {
      bx = rig.armN.end.x + Math.cos(rig.armN.angle) * 3.2;
      by = rig.armN.end.y + Math.sin(rig.armN.angle) * 3.2;
    }
    if (e.tot) { bx = rig.armN.end.x + 2; by = rig.armN.end.y - 1; }
    if (e.zustand === "erholen" && e.zustandT < 0.16) {
      c.save(); c.globalAlpha = 0.26;
      zeichneBall(c, bx - 13, by - 18, 6.7, e.lauf);
      zeichneBall(c, bx - 7, by - 9, 6.7, e.lauf);
      c.restore();
      c.save(); c.globalAlpha = 0.35; c.strokeStyle = "#ffe28a"; c.lineWidth = 2; c.lineCap = "round";
      c.beginPath(); c.arc(rig.shN.x, rig.shN.y, cfg.armO + cfg.armU, -1.5, 0.2); c.stroke(); c.restore();
    }
    if (!e._propWeg) zeichneBall(c, bx, by, 6.7, e.lauf * 0.8 + (e.zustand === "ausholen" ? e.zustandT * 4 : 0));
    zeichneArm(c, rig, "N", cfg, haut, haut, "bare", nearHand, 0.95, false);
    /* Handgelenkband */
    c.strokeStyle = "#f6edda"; c.lineWidth = 1.6;
    var wb = loesePunkt(rig.armN.joint, rig.armN.end, 0.86);
    c.beginPath(); c.moveTo(wb.x - 2.2, wb.y + 1.4); c.lineTo(wb.x + 2.2, wb.y - 1.4); c.stroke();
    c.restore();
  };

  G.zeichneBauch = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "bauch", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e0b38a", farbe = e.farbe || "#4d7f8f";
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 17;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, haut, farbton(haut, 0.84), "bare", farHand, 0.98, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.82), "shoe");
    /* Tanktop-Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, "#355c68");
    /* großer Bauch */
    var bx = rig.hip.x + rig.up.x * cfg.torsoLen * 0.30 + rig.fwd.x * 5.0;
    var by = rig.hip.y + rig.up.y * cfg.torsoLen * 0.30 + rig.fwd.y * 5.0;
    c.save();
    c.translate(bx, by); c.rotate(rig.lean);
    var bg = c.createRadialGradient(-4, -5, 3, 0, 0, 18);
    bg.addColorStop(0, farbton(farbe, 1.22));
    bg.addColorStop(0.72, farbe);
    bg.addColorStop(1, farbton(farbe, 0.64));
    c.fillStyle = bg; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(0, 0, 13.8, 14.2, 0.06, 0, Math.PI * 2); c.fill(); c.stroke();
    /* Tanktop-Ausschnitt und Bauchnabel */
    c.fillStyle = rgba("#ffffff", 0.15);
    c.beginPath(); c.ellipse(-3.8, -4.5, 6.5, 6.5, -0.3, 0, Math.PI * 2); c.fill();
    c.strokeStyle = farbton(farbe, 0.55); c.lineWidth = 1.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(3, 0); c.quadraticCurveTo(5.2, 1.4, 3.4, 3.2); c.stroke();
    c.beginPath(); c.moveTo(-10, 6.4); c.quadraticCurveTo(0, 9.6, 10.5, 5.8); c.stroke();
    c.restore();
    /* Ausschnitt mit Haut */
    c.save();
    c.translate(rig.sh.x + rig.up.x * -2.4 + rig.fwd.x * 4.2, rig.sh.y + rig.up.y * -2.4 + rig.fwd.y * 4.2);
    c.rotate(rig.lean);
    c.fillStyle = haut; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-5.4, -3.2); c.quadraticCurveTo(0, 3.8, 5.4, -3.2); c.quadraticCurveTo(0, -0.8, -5.4, -3.2); c.fill(); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, haut, farbton(haut, 0.84), "bare", farHand, 0.98, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* Haarkranz */ 
    c.fillStyle = "#5a4030"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.25, -r * 0.05, r * 0.88, Math.PI * 0.72, Math.PI * 1.62); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "bauch"), boese: true, iris: "#3a2a1e", braue: "#4a3223", dickeBraue: 0.17, blick: 0.3
    });
    /* Schnurrbart */
    c.fillStyle = "#4a3223"; c.strokeStyle = "#2e1d13"; c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(r * 0.34, r * 0.42);
    c.quadraticCurveTo(r * 0.65, r * 0.28, r * 0.96, r * 0.42);
    c.quadraticCurveTo(r * 0.72, r * 0.6, r * 0.4, r * 0.56);
    c.quadraticCurveTo(r * 0.12, r * 0.6, -r * 0.06, r * 0.44);
    c.quadraticCurveTo(r * 0.14, r * 0.36, r * 0.34, r * 0.42);
    c.closePath(); c.fill(); c.stroke();
    /* Stopper in den Ohren */
    c.fillStyle = "#d9c7a8"; kreis(c, -r * 0.58, r * 0.08, r * 0.13); c.fill();
    c.restore();
    /* Flasche */
    var flW = 1.28;
    if (e._propW != null) flW = e._propW;
    else if (e.zustand === "ausholen") flW = lerp(1.28, -1.0, glatt(eins(e.zustandT / (e.ausholen || 0.55))));
    else if (e.zustand === "erholen") {
      var rB = eins(e.zustandT / (e.erholen || 0.85));
      flW = rB < 0.35 ? lerp(0.08, 0.5, glatt(rB / 0.35)) : lerp(0.5, 1.28, glatt((rB - 0.35) / 0.65));
    }
    zeichneArm(c, rig, "N", cfg, haut, haut, "bare", nearHand, 1.0, false);
    if (!e.tot && !e._propWeg) zeichneFlasche(c, rig.armN.end, flW, "#5a3a1e", "#3a2410");
    c.restore();
  };

  /* --- fig-enemy-b.js --- */
  function zeichneKarateTyp(c, e, t, typ) {
    var f = beginneFigur(c, e, typ, t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var istMeister = typ === "meister";
    var gi = e.farbe || (istMeister ? "#3b3550" : "#ece8dc");
    var giDunkel = farbton(gi, istMeister ? 0.72 : 0.84);
    var gurt = e.gurt || (istMeister ? "#b23a2a" : "#22242a");
    var haut = e.haut || "#d9a273";
    style.skin = haut;
    var haare = istMeister ? "#c9c9d2" : "#211b17";
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, giDunkel, farbton(haut, 0.84), "bare", farHand, 0.98, true);
    zeichneBeineLang(c, rig, cfg, style, gi, giDunkel, "bare");
    zeichneRumpfFarbe(c, rig, cfg, gi, istMeister ? "#221d34" : "#c9c4b4");
    /* Gi-Kragen und Falten */
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    c.strokeStyle = giDunkel; c.lineWidth = 3.0; c.lineJoin = "round"; c.lineCap = "butt";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.32, -tl * 0.94); c.lineTo(cfg.chestW * 0.26, -tl * 0.34); c.lineTo(2, 2); c.stroke();
    c.strokeStyle = rgba("#ffffff", istMeister ? 0.14 : 0.5); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.32 + 1.6, -tl * 0.94); c.lineTo(cfg.chestW * 0.26 + 1.5, -tl * 0.34); c.lineTo(3.5, 2); c.stroke();
    c.strokeStyle = rgba("#000000", 0.16); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.hipW * 0.3, -tl * 0.6); c.quadraticCurveTo(-cfg.hipW * 0.05, -tl * 0.5, cfg.hipW * 0.2, -tl * 0.6);
    c.moveTo(-cfg.hipW * 0.18, -tl * 0.18); c.quadraticCurveTo(cfg.hipW * 0.1, -tl * 0.1, cfg.hipW * 0.34, -tl * 0.2); c.stroke();
    c.restore();
    /* Gürtel mit Knoten */
    c.save();
    c.translate(rig.hip.x + rig.up.x * tl * 0.26 + rig.fwd.x * 0.6, rig.hip.y + rig.up.y * tl * 0.26 + rig.fwd.y * 0.6);
    c.rotate(rig.lean);
    c.fillStyle = gurt; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    rr(c, -cfg.waistW * 0.57, -2.8, cfg.waistW * 1.14, 5.6, 1.6); c.fill(); c.stroke();
    c.fillStyle = farbton(gurt, 1.22);
    c.fillRect(-cfg.waistW * 0.57, -2.8, cfg.waistW * 1.14, 1.3);
    c.fillStyle = gurt;
    rr(c, cfg.waistW * 0.2, -3.4, 6.4, 6.8, 1.8); c.fill(); c.stroke();
    var wv = Math.sin((e.lauf || 0) * 3 + t * 2.4) * 2.0;
    c.lineWidth = 3.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(cfg.waistW * 0.28, 2.6); c.quadraticCurveTo(cfg.waistW * 0.36 + wv * 0.4, 9, cfg.waistW * 0.3 + wv, 15.5); c.stroke();
    c.strokeStyle = STRICH; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(cfg.waistW * 0.28 + 1.6, 3); c.quadraticCurveTo(cfg.waistW * 0.34 + 1.5 + wv * 0.4, 9, cfg.waistW * 0.3 + 1.6 + wv, 15); c.stroke();
    c.strokeStyle = gurt; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(cfg.waistW * 0.24, 2.6); c.quadraticCurveTo(cfg.waistW * 0.1, 8, cfg.waistW * 0.12 - wv * 0.7, 13.5); c.stroke();
    c.restore();
    /* Ärmelbündchen */
    c.strokeStyle = giDunkel; c.lineWidth = 1.6; c.lineCap = "round";
    c.beginPath();
    c.moveTo(rig.armN.joint.x - 2.2, rig.armN.joint.y - 2.2); c.lineTo(rig.armN.joint.x + 2.2, rig.armN.joint.y + 2.2);
    if (!farVorn) { c.moveTo(rig.armF.joint.x - 2.2, rig.armF.joint.y - 2.2); c.lineTo(rig.armF.joint.x + 2.2, rig.armF.joint.y + 2.2); }
    c.stroke();
    if (farVorn) zeichneArm(c, rig, "F", cfg, giDunkel, farbton(haut, 0.84), "bare", farHand, 0.98, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = haare; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    if (istMeister) {
      c.beginPath(); c.ellipse(-r * 0.42, -r * 1.02, r * 0.36, r * 0.32, -0.3, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(-r * 0.12, -r * 0.2, r * 0.9, Math.PI * 0.82, Math.PI * 1.72); c.fill(); c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.35); c.lineWidth = 0.8;
      c.beginPath(); c.arc(-r * 0.42, -r * 1.02, r * 0.2, 0.4, 3.4); c.stroke();
    } else {
      c.beginPath(); c.arc(-r * 0.14, -r * 0.2, r * 0.9, Math.PI * 0.84, Math.PI * 1.8); c.fill(); c.stroke();
    }
    if (!istMeister) {
      var wv2 = Math.sin((e.lauf || 0) * 5 + t * 4) * 2.2;
      c.fillStyle = "#c23a36"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      c.beginPath(); c.moveTo(-r * 0.72, -r * 0.38); c.quadraticCurveTo(-r * 1.5, -r * 0.5 + wv2, -r * 2.1, -r * 0.15 + wv2); c.lineTo(-r * 1.85, r * 0.1 + wv2); c.quadraticCurveTo(-r * 1.3, -r * 0.12 + wv2, -r * 0.66, -r * 0.12); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-r * 0.7, -r * 0.38); c.quadraticCurveTo(-r * 1.35, -r * 0.15 - wv2, -r * 1.75, r * 0.32 - wv2); c.lineTo(-r * 1.45, r * 0.44 - wv2); c.quadraticCurveTo(-r * 1.15, r * 0.08 - wv2, -r * 0.62, -r * 0.14); c.closePath(); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, typ), boese: true, iris: istMeister ? "#6a5a4a" : "#3a2a1e",
      braue: haare, dickeBraue: istMeister ? 0.2 : 0.15, blick: 0.35, keinMund: istMeister
    });
    if (!istMeister) {
      c.fillStyle = "#c23a36";
      c.beginPath(); c.moveTo(-r * 0.86, -r * 0.52); c.quadraticCurveTo(0, -r * 0.7, r * 0.82, -r * 0.44);
      c.lineTo(r * 0.78, -r * 0.26); c.quadraticCurveTo(0, -r * 0.5, -r * 0.84, -r * 0.32); c.closePath(); c.fill();
      c.strokeStyle = STRICH; c.lineWidth = 0.9;
      c.beginPath(); c.arc(r * 0.68, -r * 0.42, r * 0.2, 0.2, 1.6); c.stroke();
      c.fillStyle = "#f2e6d0";
      c.beginPath(); c.arc(r * 0.34, -r * 0.42, r * 0.12, 0, Math.PI * 2); c.fill(); c.stroke();
      /* Schweißband an der Stirn */
      c.strokeStyle = rgba("#ffffff", 0.4); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(-r * 0.6, -r * 0.44); c.quadraticCurveTo(0, -r * 0.58, r * 0.66, -r * 0.4); c.stroke();
    } else {
      /* Meister: Schnurrbart, Ziegenbart, Falten */
      c.strokeStyle = rgba("#3a2a22", 0.38); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(r * 0.16, -r * 0.52); c.quadraticCurveTo(r * 0.46, -r * 0.58, r * 0.76, -r * 0.48);
      c.moveTo(r * 0.2, -r * 0.68); c.quadraticCurveTo(r * 0.46, -r * 0.72, r * 0.72, -r * 0.64); c.stroke();
      c.strokeStyle = "#3a1f1d"; c.lineWidth = r * 0.085; c.lineCap = "round";
      var to = gegnerGesicht(e, typ) === "strike" || gegnerGesicht(e, typ) === "hurt";
      if (to) {
        c.fillStyle = "#321617"; c.beginPath(); c.ellipse(r * 0.58, r * 0.46, r * 0.24, r * 0.16, -0.1, 0, Math.PI * 2); c.fill();
      } else {
        c.beginPath(); c.moveTo(r * 0.28, r * 0.46); c.quadraticCurveTo(r * 0.56, r * 0.36, r * 0.86, r * 0.44); c.stroke();
      }
      c.fillStyle = haare; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      c.beginPath();
      c.moveTo(r * 0.86, r * 0.38);
      c.quadraticCurveTo(r * 1.02, r * 0.46, r * 0.92, r * 0.6);
      c.quadraticCurveTo(r * 0.5, r * 0.66, r * 0.18, r * 0.52);
      c.quadraticCurveTo(r * 0.4, r * 0.44, r * 0.86, r * 0.38);
      c.closePath(); c.fill(); c.stroke();
      c.beginPath();
      c.moveTo(r * 0.18, r * 0.86); c.quadraticCurveTo(r * 0.44, r * 1.0, r * 0.66, r * 0.98);
      c.quadraticCurveTo(r * 0.84, r * 1.3, r * 0.52, r * 1.56);
      c.quadraticCurveTo(r * 0.22, r * 1.56, r * 0.06, r * 1.12); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.25); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(r * 0.36, r * 1.0); c.quadraticCurveTo(r * 0.56, r * 1.24, r * 0.44, r * 1.44); c.stroke();
    }
    c.restore();
    /* Meister-Aura beim Angriff */
    if (istMeister) {
      var aktiv = (e.zustand === "ausholen" && e.zustandT / (e.ausholen || 0.6) > 0.62) || (e.zustand === "erholen" && e.zustandT < 0.2);
      if (aktiv) {
        c.save();
        c.globalAlpha = 0.42; c.strokeStyle = "#ffb347"; c.lineWidth = 2.4; c.lineCap = "round";
        c.beginPath(); c.arc(rig.armN.end.x, rig.armN.end.y, 10 + Math.sin(t * 18) * 1.5, -1.2, 1.4); c.stroke();
        c.globalAlpha = 0.22; c.lineWidth = 5.0;
        c.beginPath(); c.arc(rig.armN.end.x, rig.armN.end.y, 13, -1.0, 1.1); c.stroke();
        c.restore();
      }
    }
    zeichneArm(c, rig, "N", cfg, gi, haut, "bare", nearHand, 1.0, false);
    /* Handgelenkwickel */
    c.strokeStyle = giDunkel; c.lineWidth = 1.4; c.lineCap = "round";
    var hw = loesePunkt(rig.armN.joint, rig.armN.end, 0.84);
    c.beginPath(); c.moveTo(hw.x - 2.0, hw.y + 1.2); c.lineTo(hw.x + 2.0, hw.y - 1.2); c.stroke();
    c.restore();
  }

  G.zeichneKarate = function (c, e, t, walk, zust) { zeichneKarateTyp(c, e, t, "karate"); };
  G.zeichneMeister = function (c, e, t, walk, zust) { zeichneKarateTyp(c, e, t, "meister"); };

  G.zeichneOma = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "oma", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#efc6a4", farbe = e.farbe || "#8c5a78";
    var farbe2 = farbton(farbe, 0.8);
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    style.skin = haut;
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(farbe2, 0.86), "bare", farHand, 0.9, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Rock */
    c.save();
    c.translate(rig.hip.x, rig.hip.y + 0.5); c.rotate(rig.lean * 0.45);
    var hw = cfg.hipW * 0.5;
    var sw = Math.sin((e.lauf || 0) * 4 + t * 2) * 1.3;
    var un = { x: Math.sin(rig.lean) * 5, y: 4 };
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.3; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-hw * 0.98, -4);
    c.lineTo(hw * 1.02, -4);
    c.quadraticCurveTo(hw * 1.5 + un.x, 10, hw * 1.6 + un.x + sw, 21);
    c.quadraticCurveTo(0, 25 + sw, -hw * 1.56 + un.x - sw, 21);
    c.quadraticCurveTo(-hw * 1.45 + un.x, 10, -hw * 0.98, -4);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = farbton(farbe, 0.62); c.globalAlpha = 0.35;
    c.beginPath(); c.moveTo(-hw * 1.04, 0); c.quadraticCurveTo(-hw * 1.32 + un.x, 11, -hw * 1.38 + un.x, 20); c.lineTo(-hw * 0.72 + un.x, 21); c.quadraticCurveTo(-hw * 0.7, 10, -hw * 0.52, 0); c.closePath(); c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = farbton(farbe, 1.22); c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-hw * 1.5 + un.x - sw, 20.2); c.quadraticCurveTo(0, 24.2 + sw, hw * 1.54 + un.x + sw, 20.2); c.stroke();
    c.strokeStyle = rgba("#000000", 0.22); c.lineWidth = 0.85;
    for (var pl = -1; pl <= 1; pl++) {
      c.beginPath(); c.moveTo(pl * hw * 0.55, 0); c.quadraticCurveTo(pl * hw * 0.7 + un.x, 11, pl * hw * 0.85 + un.x, 20); c.stroke();
    }
    /* Blümchenmuster */
    c.fillStyle = "#f2c7d6";
    for (var bl = 0; bl < 4; bl++) {
      var bx = [-hw * 0.85, hw * 0.55, -hw * 0.15, hw * 0.95][bl] + un.x;
      var by = [7, 12, 16, 8][bl];
      kreis(c, bx, by, 1.15); c.fill();
      c.fillStyle = "#fff3c4"; kreis(c, bx, by, 0.45); c.fill(); c.fillStyle = "#f2c7d6";
    }
    c.restore();
    /* Cardigan-Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Bluse im Ausschnitt */
    c.fillStyle = "#f4ead8"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.26, -tl * 0.96); c.lineTo(cfg.chestW * 0.26, -tl * 0.96); c.lineTo(cfg.chestW * 0.03, -tl * 0.52); c.closePath(); c.fill(); c.stroke();
    /* Knopfleiste */
    c.strokeStyle = farbton(farbe, 0.6); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(cfg.chestW * 0.06, -tl * 0.5); c.lineTo(0, 0); c.stroke();
    for (var bt = 0; bt < 3; bt++) {
      c.fillStyle = "#f2e2b8"; c.strokeStyle = "#7a6540"; c.lineWidth = 0.6;
      kreis(c, cfg.chestW * 0.05 - bt * 0.4, -tl * (0.36 - bt * 0.14), 1.25); c.fill(); c.stroke();
    }
    /* Perlenkette */
    for (var pk = 0; pk < 7; pk++) {
      var pa = -0.55 + pk * 0.19;
      var px = cfg.chestW * 0.02 + Math.cos(pa) * cfg.chestW * 0.32;
      var py = -tl * 0.84 + Math.sin(pa) * 5.2 + 2.6;
      c.fillStyle = "#fff8ec"; c.strokeStyle = "#b6a58a"; c.lineWidth = 0.55;
      kreis(c, px, py, 1.15); c.fill(); c.stroke();
    }
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(farbe2, 0.86), "bare", farHand, 0.9, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* Dutt */
    c.fillStyle = "#c9c9d0"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    c.beginPath(); c.arc(-r * 0.58, -r * 0.98, r * 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = rgba("#6d6d78", 0.6); c.lineWidth = 0.85;
    c.beginPath(); c.arc(-r * 0.58, -r * 0.98, r * 0.28, 0.4, 4.6); c.stroke();
    /* Haarkappe */
    c.fillStyle = "#c9c9d0";
    c.beginPath(); c.arc(-r * 0.1, -r * 0.22, r * 0.9, Math.PI * 0.84, Math.PI * 1.78); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.5); c.lineWidth = 0.8;
    c.beginPath(); c.arc(-r * 0.1, -r * 0.24, r * 0.68, Math.PI * 1.05, Math.PI * 1.42); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.8), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.8), {
      face: gegnerGesicht(e, "oma"), boese: false, iris: "#5a6f8a", braue: "#b9b9c2", dickeBraue: 0.11, blick: 0.3,
      brille: true, laecheln: e.zustand !== "ausholen" && e.zustand !== "erholen" && !e.tot && e.hurtT <= 0
    });
    /* Lachfalten und Röte */
    c.strokeStyle = rgba("#9a6a5a", 0.5); c.lineWidth = 0.75; c.lineCap = "round";
    c.beginPath();
    c.moveTo(r * 0.76, r * 0.24); c.lineTo(r * 0.86, r * 0.18);
    c.moveTo(r * 0.78, r * 0.34); c.lineTo(r * 0.9, r * 0.36);
    c.moveTo(r * 0.2, -r * 0.52); c.quadraticCurveTo(r * 0.46, -r * 0.58, r * 0.7, -r * 0.5);
    c.stroke();
    c.fillStyle = rgba("#e08a8a", 0.28);
    c.beginPath(); c.ellipse(r * 0.62, r * 0.32, r * 0.2, r * 0.12, 0, 0, Math.PI * 2); c.fill();
    /* Perlenohrring */
    c.fillStyle = "#fff8ec"; c.strokeStyle = "#b6a58a"; c.lineWidth = 0.55;
    kreis(c, -r * 0.64, r * 0.5, r * 0.12); c.fill(); c.stroke();
    c.restore();
    /* Handtasche */
    var bagW = 1.12;
    if (e._propW != null) bagW = e._propW;
    else if (e.zustand === "ausholen") bagW = lerp(1.12, -1.25, glatt(eins(e.zustandT / (e.ausholen || 0.62))));
    else if (e.zustand === "erholen") {
      var rO = eins(e.zustandT / (e.erholen || 0.85));
      bagW = rO < 0.3 ? lerp(1.5, 1.12, rO / 0.3) : 1.12;
    }
    var bagDa = !e.tot && !e._propWeg && !(e.zustand === "erholen" && e.zustandT < (e.erholen || 0.85) * 0.45);
    zeichneArm(c, rig, "N", cfg, farbe, farbton(farbe, 0.85), "bare", nearHand, 0.9, false);
    if (bagDa) zeichneHandtascheProp(c, rig.armN.end, bagW, 0.92, "#7a4433");
    c.restore();
  };

  G.zeichneZwerg = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "zwerg", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e2b288", farbe = e.farbe || "#3f7a4f";
    var farbe2 = farbton(farbe, 0.74);
    var haare = style.hair || "#8a8074";
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(farbe2, 0.86), "bare", farHand, 1.0, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.84), "shoe");
    /* Mantelschöße */
    c.save();
    c.translate(rig.hip.x, rig.hip.y + 0.5); c.rotate(rig.lean * 0.45);
    var hw = cfg.hipW * 0.5;
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.3; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-hw * 1.02, -4); c.lineTo(hw * 1.04, -4);
    c.quadraticCurveTo(hw * 1.36, 7, hw * 1.3, 16.5);
    c.quadraticCurveTo(hw * 0.5, 18, 0.6, 13.5);
    c.lineTo(0, 17.5); c.lineTo(-1.2, 13.5);
    c.quadraticCurveTo(-hw * 0.9, 18.4, -hw * 1.34, 16.5);
    c.quadraticCurveTo(-hw * 1.38, 7, -hw * 1.02, -4);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#000000", 0.22); c.lineWidth = 0.85;
    c.beginPath(); c.moveTo(0.4, 3); c.lineTo(0.6, 13.5); c.moveTo(-hw * 0.62, 4); c.lineTo(-hw * 0.8, 15.5); c.moveTo(hw * 0.64, 4); c.lineTo(hw * 0.8, 15.5); c.stroke();
    c.fillStyle = "#e8c24a";
    for (var kn = -1; kn <= 1; kn++) { kreis(c, kn * hw * 0.6, 11.5, 1.05); c.fill(); }
    c.restore();
    /* Mantel-Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Schal */
    c.strokeStyle = "#c9473f"; c.lineWidth = 3.4; c.lineJoin = "round"; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.36, -tl * 0.88); c.quadraticCurveTo(0, -tl * 0.94, cfg.chestW * 0.38, -tl * 0.84); c.stroke();
    c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(cfg.chestW * 0.2, -tl * 0.86); c.quadraticCurveTo(cfg.chestW * 0.3, -tl * 0.66, cfg.chestW * 0.22, -tl * 0.5); c.stroke();
    /* Revers */
    c.fillStyle = farbton(farbe, 1.18); c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.9); c.lineTo(0, -tl * 0.68); c.lineTo(cfg.chestW * 0.3, -tl * 0.9);
    c.lineTo(cfg.chestW * 0.18, -tl * 0.42); c.lineTo(0, -tl * 0.5); c.lineTo(-cfg.chestW * 0.18, -tl * 0.42); c.closePath(); c.fill(); c.stroke();
    /* Knöpfe */
    for (var bz = 0; bz < 3; bz++) {
      c.fillStyle = "#e8c24a"; c.strokeStyle = "#6b4b18"; c.lineWidth = 0.6;
      kreis(c, 0, -tl * (0.34 - bz * 0.14), 1.35); c.fill(); c.stroke();
    }
    c.restore();
    /* Gürtel */
    c.save();
    c.translate(rig.hip.x + rig.fwd.x * 0.5, rig.hip.y + rig.up.y * cfg.torsoLen * 0.08);
    c.rotate(rig.lean);
    c.fillStyle = style.gurt || "#4a2e1c"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    rr(c, -cfg.waistW * 0.56, -2.5, cfg.waistW * 1.12, 5.0, 1.4); c.fill(); c.stroke();
    c.fillStyle = "#e8c24a"; c.strokeStyle = "#6b4b18"; c.lineWidth = 0.8;
    rr(c, cfg.waistW * 0.16, -3.0, 5.2, 6.0, 1.2); c.fill(); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(farbe2, 0.86), "bare", farHand, 1.0, false);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = haare; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.2, -r * 0.12, r * 0.92, Math.PI * 0.78, Math.PI * 1.72); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.15));
    /* große rote Nase */
    c.fillStyle = farbton(haut, 0.94); c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.ellipse(r * 0.94, r * 0.3, r * 0.27, r * 0.23, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#e08a8a", 0.25); kreis(c, r * 0.9, r * 0.26, r * 0.11); c.fill();
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "zwerg"), boese: true, iris: "#4a3a2a", braue: haare, dickeBraue: 0.2, blick: 0.3, keinMund: true
    });
    /* Vollbart */
    c.fillStyle = haare; c.strokeStyle = STRICH; c.lineWidth = 1.1; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 0.62, r * 0.16);
    c.quadraticCurveTo(-r * 0.52, r * 0.92, r * 0.06, r * 1.12);
    c.quadraticCurveTo(r * 0.18, r * 1.48, r * 0.42, r * 1.2);
    c.quadraticCurveTo(r * 0.62, r * 1.36, r * 0.72, r * 1.08);
    c.quadraticCurveTo(r * 1.02, r * 0.98, r * 1.04, r * 0.62);
    c.quadraticCurveTo(r * 0.72, r * 0.7, r * 0.62, r * 0.5);
    c.quadraticCurveTo(r * 0.3, r * 0.7, -r * 0.1, r * 0.52);
    c.quadraticCurveTo(-r * 0.42, r * 0.6, -r * 0.62, r * 0.16);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#4a4038", 0.5); c.lineWidth = 0.75;
    c.beginPath();
    c.moveTo(-r * 0.2, r * 0.58); c.quadraticCurveTo(-r * 0.1, r * 0.95, r * 0.05, r * 1.05);
    c.moveTo(r * 0.3, r * 0.68); c.quadraticCurveTo(r * 0.36, r * 1.0, r * 0.42, r * 1.18);
    c.moveTo(r * 0.62, r * 0.62); c.quadraticCurveTo(r * 0.68, r * 0.92, r * 0.7, r * 1.05);
    c.stroke();
    /* Schnurrbart */
    c.fillStyle = farbton(haare, 0.86); c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(r * 0.22, r * 0.52); c.quadraticCurveTo(r * 0.62, r * 0.36, r * 0.98, r * 0.54);
    c.quadraticCurveTo(r * 0.7, r * 0.72, r * 0.4, r * 0.64);
    c.quadraticCurveTo(r * 0.08, r * 0.74, -r * 0.2, r * 0.56);
    c.quadraticCurveTo(r * 0.04, r * 0.48, r * 0.22, r * 0.52);
    c.closePath(); c.fill(); c.stroke();
    /* Zipfelmütze */
    c.fillStyle = "#2f5a3d"; c.strokeStyle = STRICH; c.lineWidth = 1.2; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 1.02, -r * 0.42);
    c.quadraticCurveTo(-r * 0.96, -r * 1.16, -r * 0.18, -r * 1.34);
    c.quadraticCurveTo(r * 0.44, -r * 1.52, r * 0.96, -r * 0.72);
    c.quadraticCurveTo(r * 0.46, -r * 0.82, -r * 0.1, -r * 0.64);
    c.quadraticCurveTo(-r * 0.5, -r * 0.56, -r * 1.02, -r * 0.42);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#3c6e4c";
    c.beginPath(); c.moveTo(-r * 1.06, -r * 0.44); c.quadraticCurveTo(0, -r * 0.86, r * 1.02, -r * 0.58);
    c.lineTo(r * 0.98, -r * 0.38); c.quadraticCurveTo(0, -r * 0.64, -r * 1.04, -r * 0.24); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8c24a"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    kreis(c, r * 0.96, -r * 0.68, r * 0.18); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.18); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-r * 0.56, -r * 0.94); c.quadraticCurveTo(-r * 0.1, -r * 1.12, r * 0.3, -r * 1.04); c.stroke();
    c.restore();
    /* Flasche */
    var flW = 1.25;
    if (e._propW != null) flW = e._propW;
    else if (e.zustand === "ausholen") flW = lerp(1.25, -1.05, glatt(eins(e.zustandT / (e.ausholen || 0.64))));
    else if (e.zustand === "erholen") {
      var rZ = eins(e.zustandT / (e.erholen || 0.86));
      flW = rZ < 0.36 ? lerp(0.08, 0.45, glatt(rZ / 0.36)) : lerp(0.45, 1.25, glatt((rZ - 0.36) / 0.64));
    }
    var flDa = !e.tot && !e._propWeg && !(e.zustand === "erholen" && e.zustandT < (e.erholen || 0.86) * 0.42);
    zeichneArm(c, rig, "N", cfg, farbe, farbton(farbe, 0.85), "bare", nearHand, 1.0, false);
    if (flDa) zeichneFlasche(c, rig.armN.end, flW, "#63b47e", "#3f8a5c", 1.15);
    c.restore();
  };

  /* --- fig-enemy-c.js --- */
  G.zeichneRiese = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "riese", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#c99a72", farbe = e.farbe || "#46515c";
    var farbe2 = farbton(farbe, 0.7);
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68), detail: "#e2d2b4" };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.74), detail: "#e8d8ba" };
    style.skin = haut;
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.82), farbton(haut, 0.78), "tape", farHand, 1.18, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.82), "shoe");
    /* Fellmantel über den Schultern, hinter dem Rumpf */
    var furCol = "#564334";
    c.save();
    c.translate(rig.sh.x, rig.sh.y + 2.5); c.rotate(rig.lean);
    c.fillStyle = furCol; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    for (var fi = 0; fi < 7; fi++) {
      var fx = (fi - 3) * cfg.shoulderW * 0.17;
      var fy = -Math.abs(fi - 3) * 1.9 + 2.5;
      c.beginPath(); c.ellipse(fx, fy, cfg.shoulderW * 0.18, 6.4, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
    /* Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Fellkragen vorn über Schultern */
    c.fillStyle = furCol;
    for (var fj = 0; fj < 6; fj++) {
      var fxx = -cfg.shoulderW * 0.42 + fj * cfg.shoulderW * 0.17;
      c.beginPath(); c.ellipse(fxx, -tl * 0.96 + Math.abs(fj - 2.5) * 1.0, cfg.shoulderW * 0.115, 4.6, 0, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = rgba("#000000", 0.2); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-cfg.shoulderW * 0.44, -tl * 0.93); c.quadraticCurveTo(0, -tl * 1.03, cfg.shoulderW * 0.44, -tl * 0.93); c.stroke();
    /* Lederriemen quer über die Brust */
    c.strokeStyle = "#4a3524"; c.lineWidth = 3.4; c.lineCap = "butt";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.4, -tl * 0.86); c.lineTo(cfg.chestW * 0.38, -tl * 0.3); c.stroke();
    c.strokeStyle = "#8a6c4c"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.38, -tl * 0.846); c.lineTo(cfg.chestW * 0.36, -tl * 0.32); c.stroke();
    /* Metallring am Riemen */
    c.strokeStyle = "#c9cbd0"; c.lineWidth = 1.5;
    c.beginPath(); c.arc(cfg.chestW * 0.02, -tl * 0.6, 2.7, 0, Math.PI * 2); c.stroke();
    /* Falten und Flicken */
    c.strokeStyle = rgba("#000000", 0.2); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.hipW * 0.28, -tl * 0.26); c.quadraticCurveTo(0, -tl * 0.2, cfg.hipW * 0.3, -tl * 0.28);
    c.moveTo(cfg.chestW * 0.2, -tl * 0.52); c.lineTo(cfg.chestW * 0.34, -tl * 0.46); c.stroke();
    c.fillStyle = farbton(farbe, 1.18);
    rr(c, -cfg.chestW * 0.3, -tl * 0.46, 5.4, 5.0, 1.0); c.fill();
    c.strokeStyle = "#c9b48a"; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3 + 0.6, -tl * 0.46 + 1); c.lineTo(-cfg.chestW * 0.3 + 4.8, -tl * 0.46 + 1);
    c.moveTo(-cfg.chestW * 0.3 + 0.6, -tl * 0.46 + 4); c.lineTo(-cfg.chestW * 0.3 + 4.8, -tl * 0.46 + 4); c.stroke();
    c.restore();
    /* Gürtel */
    c.save();
    c.translate(rig.hip.x + rig.up.x * cfg.torsoLen * 0.2, rig.hip.y + rig.up.y * cfg.torsoLen * 0.2);
    c.rotate(rig.lean);
    c.fillStyle = "#3a2a1c"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    rr(c, -cfg.waistW * 0.58, -3.4, cfg.waistW * 1.16, 6.8, 1.5); c.fill(); c.stroke();
    c.fillStyle = "#9aa1a8"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    rr(c, -4.4, -4.4, 8.8, 8.8, 1.6); c.fill(); c.stroke();
    c.fillStyle = "#6f757c"; c.fillRect(-2.2, -2.4, 4.4, 4.8);
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.82), farbton(haut, 0.78), "tape", farHand, 1.18, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR * 1.08;
    c.fillStyle = style.hair || "#2a2220"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    /* Irokesen-Kamm */
    c.beginPath();
    c.moveTo(-r * 0.5, -r * 0.72); c.quadraticCurveTo(-r * 0.25, -r * 1.42, r * 0.1, -r * 1.3);
    c.quadraticCurveTo(r * 0.3, -r * 1.2, r * 0.42, -r * 0.8);
    c.quadraticCurveTo(0, -r * 1.0, -r * 0.5, -r * 0.72); c.closePath(); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.76), farbton(haut, 1.15));
    /* Schwerer Kiefer */
    c.fillStyle = rgba(farbton(haut, 0.86), 0.55);
    c.beginPath(); c.ellipse(r * 0.36, r * 0.74, r * 0.6, r * 0.3, 0.05, 0, Math.PI * 2); c.fill();
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "riese"), boese: true, iris: "#5a4632", braue: style.hair, dickeBraue: 0.26, blick: 0.32, keinMund: true
    });
    /* Mund mit Unterbiss und Hauerzähnen */
    var rs = gegnerGesicht(e, "riese");
    if (rs === "strike" || rs === "hurt" || rs === "ko") {
      c.fillStyle = "#3a1718"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      c.beginPath(); c.ellipse(r * 0.6, r * 0.6, r * 0.3, r * 0.19, -0.08, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#fff2d6"; c.strokeStyle = STRICH; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(r * 0.34, r * 0.48); c.lineTo(r * 0.42, r * 0.32); c.lineTo(r * 0.5, r * 0.48); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(r * 0.72, r * 0.48); c.lineTo(r * 0.8, r * 0.32); c.lineTo(r * 0.88, r * 0.48); c.closePath(); c.fill(); c.stroke();
    } else {
      c.strokeStyle = "#4a2a22"; c.lineWidth = r * 0.1; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.32, r * 0.62); c.quadraticCurveTo(r * 0.58, r * 0.5, r * 0.86, r * 0.6); c.stroke();
      c.fillStyle = "#fff2d6"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
      c.beginPath(); c.moveTo(r * 0.66, r * 0.56); c.lineTo(r * 0.72, r * 0.38); c.lineTo(r * 0.78, r * 0.54); c.closePath(); c.fill(); c.stroke();
    }
    /* Narbe über dem Auge */
    c.strokeStyle = "#8a4a42"; c.lineWidth = 1.15; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.1, -r * 0.58); c.lineTo(r * 0.34, r * 0.06); c.stroke();
    c.strokeStyle = rgba("#e8b0a0", 0.55); c.lineWidth = 0.55;
    c.beginPath(); c.moveTo(r * 0.13, -r * 0.56); c.lineTo(r * 0.35, r * 0.02); c.stroke();
    /* großer Ring im Ohr */
    c.strokeStyle = "#d9c06a"; c.lineWidth = 1.2;
    c.beginPath(); c.arc(-r * 0.65, r * 0.44, r * 0.16, 0, Math.PI * 2); c.stroke();
    c.restore();
    /* Armbänder */
    c.strokeStyle = "#4a3524"; c.lineWidth = 2.4; c.lineCap = "butt";
    for (var seite = 0; seite < 2; seite++) {
      var armS = seite === 0 ? rig.armN : rig.armF;
      if (seite === 1 && !farVorn) continue;
      var ab = loesePunkt(armS.joint, armS.end, 0.55);
      var dwx = armS.end.x - armS.joint.x, dwy = armS.end.y - armS.joint.y;
      var dl = Math.sqrt(dwx * dwx + dwy * dwy) || 1;
      var nx = -dwy / dl, ny = dwx / dl;
      c.beginPath(); c.moveTo(ab.x - nx * 3.4, ab.y - ny * 3.4); c.lineTo(ab.x + nx * 3.4, ab.y + ny * 3.4); c.stroke();
    }
    /* Staubring beim Aufprall */
    if (e.zustand === "erholen" && e.zustandT < 0.22) {
      c.save(); c.globalAlpha = 0.45 * (1 - e.zustandT / 0.22);
      c.strokeStyle = "#e8d8b8"; c.lineWidth = 2.0; c.lineCap = "round";
      var hpx = rig.armN.end.x + 3, hpy = -5;
      for (var d = 0; d < 2; d++) {
        c.beginPath(); c.ellipse(hpx, hpy, 10 + d * 9, 2.2 + d * 1.2, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      }
      c.restore();
    }
    zeichneArm(c, rig, "N", cfg, haut, haut, "tape", nearHand, 1.22, false);
    /* Armband nah */
    var abN = loesePunkt(rig.armN.joint, rig.armN.end, 0.55);
    c.strokeStyle = "#4a3524"; c.lineWidth = 2.6; c.lineCap = "butt";
    c.beginPath(); c.moveTo(abN.x - 3.4, abN.y + 1.5); c.lineTo(abN.x + 3.4, abN.y - 1.5); c.stroke();
    c.restore();
  };

  G.zeichneKoenig = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "koenig", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#c98e64", farbe = e.farbe || "#7b2d3a";
    var farbe2 = farbton(farbe, 0.66);
    var farHand = { haupt: farbton("#b23a4a", 0.86), schatten: "#6e1c2a", detail: "#f2c94c" };
    var nearHand = { haupt: "#f2c94c", schatten: "#b58a2a", detail: "#8e2f3a" };
    var farVorn = rig.armF.end.x > 15;
    /* Königsmantel hinter dem Körper */
    var sw = Math.sin((e.lauf || 0) * 3 + t * 2.2) * 2.2;
    c.save();
    c.translate(rig.sh.x, rig.sh.y + 2.5); c.rotate(rig.lean * 0.42);
    var shoulderW = cfg.shoulderW;
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.35; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-shoulderW * 0.5, -2.0);
    c.lineTo(shoulderW * 0.34, -1.0);
    c.quadraticCurveTo(shoulderW * 0.22, 20, 3.5, 54);
    c.quadraticCurveTo(-4 + sw * 0.5, 63, -11 + sw, 56);
    c.quadraticCurveTo(-15 + sw * 0.6, 34, -shoulderW * 0.58, 4);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#000000", 0.24); c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(-shoulderW * 0.32, 2); c.quadraticCurveTo(-8, 24, -4 + sw * 0.5, 54);
    c.moveTo(-shoulderW * 0.12, 2); c.quadraticCurveTo(0, 24, 1 + sw * 0.3, 50); c.stroke();
    /* Hermelinsaum */
    c.strokeStyle = "#f4eedf"; c.lineWidth = 3.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(3.2, 53.5); c.quadraticCurveTo(-4 + sw * 0.5, 61.5, -10.6 + sw, 55); c.stroke();
    c.fillStyle = "#2b2b30";
    for (var sp = 0; sp < 5; sp++) {
      var sq = sp / 4;
      var sx = lerp(3.2, -10.6 + sw, sq);
      var sy2 = 59.5 - Math.sin(sq * Math.PI) * 5.0;
      c.beginPath(); c.ellipse(sx, sy2, 0.7, 1.3, 0.2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.84), "box", farHand, 1.06, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.82), "shoe");
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Hermelinkragen */
    c.fillStyle = "#f4eedf"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(-cfg.shoulderW * 0.46, -tl * 0.9);
    c.quadraticCurveTo(-cfg.chestW * 0.24, -tl * 1.06, -cfg.chestW * 0.06, -tl * 0.72);
    c.lineTo(cfg.chestW * 0.08, -tl * 0.96);
    c.quadraticCurveTo(cfg.chestW * 0.34, -tl * 1.06, cfg.shoulderW * 0.46, -tl * 0.9);
    c.quadraticCurveTo(cfg.chestW * 0.22, -tl * 0.66, cfg.chestW * 0.02, -tl * 0.42);
    c.quadraticCurveTo(-cfg.chestW * 0.2, -tl * 0.68, -cfg.shoulderW * 0.46, -tl * 0.9);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#2b2b30";
    for (var hk = 0; hk < 7; hk++) {
      var hkx = -cfg.chestW * 0.3 + hk * cfg.chestW * 0.1;
      var hky = -tl * (0.94 - Math.abs(hk - 3) * 0.035);
      c.beginPath(); c.ellipse(hkx, hky, 0.75, 1.25, 0.25, 0, Math.PI * 2); c.fill();
    }
    /* Schärpe */
    c.strokeStyle = "#f2c94c"; c.lineWidth = 4.0; c.lineCap = "butt";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.34, -tl * 0.82); c.lineTo(cfg.hipW * 0.62, -2); c.stroke();
    c.strokeStyle = "#c79a2e"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.82); c.lineTo(cfg.hipW * 0.64, -2); c.stroke();
    /* Orden */
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 0.85;
    for (var md = 0; md < 2; md++) {
      var mx2 = cfg.chestW * 0.16 + md * 5.2, my2 = -tl * (0.62 - md * 0.16);
      c.beginPath();
      for (var zk = 0; zk < 10; zk++) {
        var wa = -Math.PI / 2 + zk * Math.PI / 5;
        var wr = zk % 2 === 0 ? 3.0 : 1.4;
        if (zk === 0) c.moveTo(mx2 + Math.cos(wa) * wr, my2 + Math.sin(wa) * wr);
        else c.lineTo(mx2 + Math.cos(wa) * wr, my2 + Math.sin(wa) * wr);
      }
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#c23a36"; kreis(c, mx2, my2, 1.1); c.fill();
      c.fillStyle = "#f2c94c";
    }
    /* Knopfleiste */
    c.strokeStyle = "#f2c94c"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(cfg.chestW * 0.04, -tl * 0.42); c.lineTo(0, -6); c.stroke();
    c.restore();
    /* Goldener Meistergürtel */
    c.save();
    c.translate(rig.hip.x + rig.up.x * cfg.torsoLen * 0.17, rig.hip.y + rig.up.y * cfg.torsoLen * 0.17);
    c.rotate(rig.lean);
    c.fillStyle = "#3a1f12"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    rr(c, -cfg.waistW * 0.6, -4.4, cfg.waistW * 1.2, 8.8, 1.8); c.fill(); c.stroke();
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    rr(c, -cfg.waistW * 0.56, -3.4, cfg.waistW * 1.12, 6.8, 1.4); c.fill(); c.stroke();
    c.fillStyle = "#f7da74";
    rr(c, -cfg.waistW * 0.56, -3.4, cfg.waistW * 1.12, 2.0, 0.8); c.fill();
    c.fillStyle = "#8e2f3a"; c.strokeStyle = "#f2c94c"; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(0, 0, 6.6, 5.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#f2c94c"; c.strokeStyle = "#b58a2a"; c.lineWidth = 0.7;
    c.beginPath();
    for (var st = 0; st < 10; st++) {
      var sa = -Math.PI / 2 + st * Math.PI / 5;
      var sr = st % 2 === 0 ? 3.0 : 1.35;
      if (st === 0) c.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      else c.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    c.closePath(); c.fill(); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.84), "box", farHand, 1.06, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* Locken hinten */
    c.fillStyle = "#3a2a20"; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    for (var cu = 0; cu < 5; cu++) {
      var ca = Math.PI * 0.86 + cu * 0.24;
      c.beginPath(); c.arc(Math.cos(ca) * r * 0.78, -r * 0.06 + Math.sin(ca) * r * 0.74, r * 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "koenig"), boese: true, iris: "#4a3a2a", braue: "#3a2a20", dickeBraue: 0.17, blick: 0.32
    });
    /* Schnurrbart */
    c.strokeStyle = "#3a2a20"; c.lineWidth = r * 0.16; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.28, r * 0.42); c.quadraticCurveTo(r * 0.56, r * 0.3, r * 0.82, r * 0.42); c.quadraticCurveTo(r * 1.0, r * 0.46, r * 1.02, r * 0.24); c.stroke();
    c.beginPath(); c.moveTo(r * 0.28, r * 0.42); c.quadraticCurveTo(r * 0.14, r * 0.46, r * 0.06, r * 0.3); c.stroke();
    /* Ziegenbart */
    c.fillStyle = "#3a2a20";
    c.beginPath(); c.moveTo(r * 0.5, r * 0.86); c.quadraticCurveTo(r * 0.72, r * 0.96, r * 0.92, r * 0.82);
    c.quadraticCurveTo(r * 0.84, r * 1.3, r * 0.62, r * 1.36); c.quadraticCurveTo(r * 0.44, r * 1.2, r * 0.5, r * 0.86); c.closePath(); c.fill();
    /* Krone */
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 1.2; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 0.98, -r * 0.62);
    c.lineTo(-r * 1.06, -r * 1.42);
    c.lineTo(-r * 0.56, -r * 1.02);
    c.lineTo(-r * 0.24, -r * 1.58);
    c.lineTo(r * 0.12, -r * 1.04);
    c.lineTo(r * 0.46, -r * 1.56);
    c.lineTo(r * 0.74, -r * 1.0);
    c.lineTo(r * 1.08, -r * 1.36);
    c.lineTo(r * 0.98, -r * 0.62);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#c79a2e"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    rr(c, -r * 0.99, -r * 0.74, r * 1.98, r * 0.24, r * 0.08); c.fill(); c.stroke();
    c.strokeStyle = rgba("#fff3c0", 0.7); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-r * 0.86, -r * 1.18); c.lineTo(-r * 0.92, -r * 0.84);
    c.moveTo(r * 0.32, -r * 1.28); c.lineTo(r * 0.42, -r * 0.82); c.stroke();
    var edel = ["#e04a4a", "#4aa3e0", "#4ac27a"];
    var ex = [-r * 0.66, 0, r * 0.66];
    for (var ej = 0; ej < 3; ej++) {
      c.fillStyle = edel[ej]; c.strokeStyle = STRICH; c.lineWidth = 0.7;
      c.beginPath(); c.ellipse(ex[ej], -r * 0.62, r * 0.12, r * 0.15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,255,255,0.55)";
      kreis(c, ex[ej] - r * 0.03, -r * 0.66, r * 0.035); c.fill();
    }
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    kreis(c, -r * 1.05, -r * 1.46, r * 0.12); c.fill(); c.stroke();
    kreis(c, -r * 0.24, -r * 1.62, r * 0.12); c.fill(); c.stroke();
    kreis(c, r * 0.46, -r * 1.6, r * 0.12); c.fill(); c.stroke();
    kreis(c, r * 1.08, -r * 1.4, r * 0.12); c.fill(); c.stroke();
    c.restore();
    /* Goldene Boxhandschuhe */
    if (e.zustand === "erholen" && e.zustandT < 0.15) {
      c.save(); c.globalAlpha = 0.32; c.strokeStyle = "#ffe28a"; c.lineWidth = 2.2; c.lineCap = "round";
      c.beginPath(); c.arc(rig.shN.x + 3, rig.shN.y - 2, cfg.armO + cfg.armU + 12, -1.1, 0.5); c.stroke();
      c.restore();
    }
    zeichneArm(c, rig, "N", cfg, farbe, haut, "box", nearHand, 1.1, false);
    c.restore();
  };

  G.zeichneGorilla = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "gorilla", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var fur = "#4e5966", fur2 = "#39434f", furHell = "#73808e";
    var haut = e.haut || style.skin || "#6d7480";
    var farHand = { haupt: farbton(haut, 0.82), schatten: style.skinDark || "#4c535e" };
    var nearHand = { haupt: haut, schatten: style.skinDark || "#4c535e" };
    style.skin = haut;
    var farVorn = rig.armF.end.x > 14;
    var ras = e.zustand === "erholen" ? eins(e.zustandT / (e.erholen || 0.72)) : 1;
    var br = e.zustand === "ausholen" ? eins(e.zustandT / (e.ausholen || 0.5)) : 0;
    /* weit nach vorn gestützter Arm zuerst */
    function armFell(seite, dunkel, handFarben) {
      zeichneArm(c, rig, seite, cfg, seite === "F" ? fur2 : fur, seite === "F" ? fur2 : farbton(fur, 0.9), "bare", handFarben, 1.3, dunkel);
      var arm = seite === "N" ? rig.armN : rig.armF;
      /* Fellzotteln an Schulter und Ellbogen */
      c.fillStyle = seite === "F" ? fur2 : fur; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      for (var i = 0; i < 2; i++) {
        var p = loesePunkt(arm.start, arm.joint, 0.18 + i * 0.5);
        c.beginPath(); c.moveTo(p.x - 3.2, p.y - 1.8); c.lineTo(p.x - 5.2, p.y + 1.4); c.lineTo(p.x - 1.2, p.y + 2.4); c.closePath(); c.fill();
      }
    }
    if (!farVorn) armFell("F", true, farHand);
    /* Beine */
    zeichneBein(c, rig, "F", cfg, style, fur2, fur2, "bare");
    zeichneBein(c, rig, "N", cfg, style, fur, farbton(fur, 0.86), "bare");
    /* Rücken- und Nackenfell */
    c.fillStyle = fur2; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(rig.sh.x - 10, rig.sh.y + 2);
    c.quadraticCurveTo(rig.sh.x - 17, rig.sh.y + 10, rig.hip.x - 10, rig.hip.y - 4);
    c.lineTo(rig.hip.x - 2, rig.hip.y + 2);
    c.quadraticCurveTo(rig.hip.x - 6, rig.sh.y + 8, rig.sh.x + 2, rig.sh.y + 4);
    c.closePath(); c.fill(); c.stroke();
    /* massiger Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, fur, fur2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* heller Brust- und Bauchbereich */
    c.fillStyle = furHell; c.strokeStyle = rgba("#000000", 0.22); c.lineWidth = 1.0;
    c.beginPath();
    c.ellipse(cfg.chestW * 0.1, -tl * 0.55, cfg.chestW * 0.27, tl * 0.34, 0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath();
    c.ellipse(cfg.hipW * 0.06, -tl * 0.16, cfg.hipW * 0.25, tl * 0.17, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = rgba("#000000", 0.2); c.lineWidth = 0.9;
    c.beginPath();
    for (var ri = 0; ri < 3; ri++) {
      var ry = -tl * (0.66 - ri * 0.1);
      c.moveTo(cfg.chestW * 0.02, ry); c.quadraticCurveTo(cfg.chestW * 0.12, ry + 1.8, cfg.chestW * 0.22, ry - 0.4);
    }
    c.stroke();
    c.restore();
    if (farVorn) armFell("F", true, farHand);
    /* Schulterfell-Kranz */
    c.fillStyle = fur2; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    for (var sf = 0; sf < 5; sf++) {
      var sfx = (sf - 2) * cfg.shoulderW * 0.21;
      c.beginPath(); c.ellipse(rig.sh.x + sfx, rig.sh.y - 3.2 + Math.abs(sf - 2) * 1.4, 5.6, 5.0, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR * 1.08;
    /* Nackenkamm */
    c.fillStyle = fur2; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.ellipse(-r * 0.34, -r * 0.8, r * 0.6, r * 0.3, 0.15, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfForm(c, "ape", r, haut, style.skinDark || "#4c535e", "#a4adb8");
    /* Schnauze */
    c.fillStyle = farbton(haut, 1.08); c.strokeStyle = rgba("#000000", 0.3); c.lineWidth = 0.95;
    c.beginPath(); c.ellipse(r * 0.78, r * 0.4, r * 0.42, r * 0.34, -0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#2a2523";
    c.beginPath(); c.ellipse(r * 0.9, r * 0.26, r * 0.09, r * 0.065, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(r * 0.62, r * 0.26, r * 0.08, r * 0.06, 0, 0, Math.PI * 2); c.fill();
    var gz = gegnerGesicht(e, "gorilla");
    /* massige Brauenwülste */
    c.strokeStyle = "#1f1b1a"; c.lineWidth = r * 0.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.04, -r * 0.3); c.quadraticCurveTo(r * 0.3, -r * 0.42, r * 0.6, -r * 0.26); c.stroke();
    c.beginPath(); c.moveTo(-r * 0.18, -r * 0.32); c.lineTo(r * 0.0, -r * 0.24); c.stroke();
    /* Augen */
    if (gz === "hurt" || gz === "ko") {
      c.strokeStyle = "#151210"; c.lineWidth = r * 0.1;
      c.beginPath(); c.moveTo(r * 0.36, -r * 0.16); c.lineTo(r * 0.56, -r * 0.04);
      c.moveTo(r * 0.02, -r * 0.14); c.lineTo(r * 0.2, -r * 0.04); c.stroke();
    } else {
      c.fillStyle = "#2a211c"; c.strokeStyle = STRICH; c.lineWidth = 0.7;
      c.beginPath(); c.ellipse(r * 0.46, -r * 0.12, r * 0.11, r * 0.12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(r * 0.12, -r * 0.11, r * 0.095, r * 0.105, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#c9a25a";
      kreis(c, r * 0.49, -r * 0.13, r * 0.045); c.fill();
      kreis(c, r * 0.15, -r * 0.12, r * 0.04); c.fill();
    }
    /* Mund / Gebrüll */
    if (gz === "strike" || gz === "windup" || gz === "hurt" || gz === "ko" || e.tot) {
      c.fillStyle = "#3a1516"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
      c.beginPath(); c.ellipse(r * 0.72, r * 0.56, r * 0.34, r * 0.22, -0.06, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#fff2d6"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
      for (var zz = 0; zz < 4; zz++) {
        var zx = r * (0.46 + zz * 0.15), zy = r * 0.4;
        c.beginPath(); c.moveTo(zx - r * 0.06, zy); c.lineTo(zx, zy + r * 0.15); c.lineTo(zx + r * 0.06, zy); c.closePath(); c.fill(); c.stroke();
      }
      c.beginPath(); c.moveTo(r * 0.54, r * 0.72); c.lineTo(r * 0.58, r * 0.56); c.lineTo(r * 0.64, r * 0.72); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(r * 0.84, r * 0.7); c.lineTo(r * 0.88, r * 0.54); c.lineTo(r * 0.94, r * 0.68); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#c4565a";
      c.beginPath(); c.ellipse(r * 0.74, r * 0.68, r * 0.16, r * 0.07, 0, 0, Math.PI * 2); c.fill();
    } else {
      c.strokeStyle = "#2b1e1a"; c.lineWidth = r * 0.11; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.46, r * 0.56); c.quadraticCurveTo(r * 0.72, r * 0.64, r * 0.98, r * 0.52); c.stroke();
    }
    /* kleiner Ohrring */
    c.strokeStyle = "#d9c06a"; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.72, r * 0.36, r * 0.13, 0, Math.PI * 2); c.stroke();
    c.restore();
    /* Ärger-Zeichen beim Ausholen */
    if (e.zustand === "ausholen" && br > 0.35) {
      c.save(); c.globalAlpha = 0.75;
      c.strokeStyle = "#ffd76a"; c.lineWidth = 1.8; c.lineCap = "round";
      var ax = rig.kopf.x + cfg.headR + 6, ay = rig.kopf.y - 4;
      c.beginPath(); c.moveTo(ax - 3, ay - 3); c.lineTo(ax + 3, ay + 3); c.moveTo(ax + 3, ay - 3); c.lineTo(ax - 3, ay + 3); c.stroke();
      c.restore();
    }
    /* Schlag-Arme */
    armFell("N", false, nearHand);
    /* Aufprall-Staub */
    if (e.zustand === "erholen" && e.zustandT < 0.24) {
      c.save(); c.globalAlpha = 0.46 * (1 - e.zustandT / 0.24);
      c.fillStyle = "#cdbfa8"; c.strokeStyle = rgba("#000000", 0.2); c.lineWidth = 0.8;
      var hx = rig.armN.end.x, hy = -3.5;
      for (var d = 0; d < 5; d++) {
        var dx = hx + [6, 12, 17, -7, 22][d], dy = hy - [2, 7, 3, 5, 9][d], dr = [4.6, 3.6, 4.8, 3.4, 3.0][d];
        c.beginPath(); c.arc(dx, dy, dr, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      c.strokeStyle = "#fff2c8"; c.lineWidth = 1.8; c.lineCap = "round";
      c.beginPath(); c.arc(hx, hy, 14, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.beginPath(); c.arc(hx, hy, 22, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.restore();
    }
    if (e.tot) {
      c.restore();
      return;
    }
    /* Wut-Dampf beim Warten */
    if (e.zustand === "gehen" && Math.sin((e.lauf || 0) * 2 + t * 6) > 0.75) {
      c.save(); c.globalAlpha = 0.35; c.strokeStyle = "#e8eef2"; c.lineWidth = 1.6; c.lineCap = "round";
      var px2 = rig.kopf.x - cfg.headR - 5, py2 = rig.kopf.y - 6;
      c.beginPath(); c.moveTo(px2, py2); c.quadraticCurveTo(px2 - 3, py2 - 4, px2 - 1, py2 - 7);
      c.moveTo(px2 + 3, py2 + 1); c.quadraticCurveTo(px2 + 1, py2 - 3, px2 + 3, py2 - 6); c.stroke();
      c.restore();
    }
    c.restore();
  };

  /* --- fig-enemy-d1.js --- */
  function poseBiker(e, cfg, basis) {
    var z = e.zustand, zt = e.zustandT || 0;
    var p = {
      hx: -3, hy: -31, lean: 0.36, head: 0.02, shift: 0,
      handN: [27, -46], handF: [25, -46], footN: [12, -15], footF: [2, -17],
      footNA: 0, footFA: 0, bendNear: 1, bendFar: 1, handNOffen: 0, handFOffen: 0
    };
    if (z === "gehen") {
      var dr = gehtWert(e);
      var ib = Math.sin((e.lauf || 0) * 5.6 + (e.x || 0) * 0.02);
      p.hy = -31 + (dr ? Math.abs(Math.sin((e.lauf || 0) * 8)) * 0.7 : Math.abs(ib) * 0.9);
      p.lean = 0.36 + (dr ? Math.sin((e.lauf || 0) * 8) * 0.015 : ib * 0.02);
      if (!dr && e.hurtT <= 0) { p.hx = -3 + ib * 0.6; p.handN = [27 + ib * 0.8, -46 + ib * 0.9]; p.handF = [25 - ib * 0.6, -46 + ib * 0.7]; p.head = ib * 0.03; }
    } else if (z === "ansatz") {
      var w = glatt(eins(zt / (e.ausholen || 0.7)));
      p.hx = -5 - w; p.lean = lerp(0.36, -0.02, w); p.head = -0.07 * w;
      p.handN = [26, -46]; p.handF = [24, -46];
      p.footN = [13, -14]; p.footF = [3, -16];
    } else if (z === "rasen") {
      var rt = eins(zt / 0.9);
      p.hx = -1; p.hy = -30.5; p.lean = 0.46; p.head = 0.07;
      p.handN = [28, -45]; p.handF = [26, -45];
      p.footN = [13, -15]; p.footF = [3, -17];
      if (rt < 0.1) { p.lean = 0.5; p.hy = -29.8; }
    } else if (z === "erholen") {
      var r = eins(zt / (e.erholen || 1.1));
      p.lean = r < 0.22 ? lerp(0.46, 0.26, glatt(r / 0.22)) : lerp(0.26, 0.36, glatt((r - 0.22) / 0.78));
      p.hx = -3; p.head = 0.05 * (1 - r);
      p.handN = [27, -46]; p.handF = [25, -46];
    }
    if (e.tot) {
      p.lean = -0.12; p.hx = -4; p.hy = -30;
      p.handN = [21, -57]; p.handF = [7, -53];
      p.footN = [9, -22]; p.footF = [-2, -24];
      p.head = 0.12;
      return p;
    }
    if (e.hurtT > 0) {
      var fr = eins(e.hurtT / 0.24);
      p.shift = -3 * fr;
      p.lean = p.lean - 0.26 * fr;
      p.head = p.head - 0.16 * fr;
      p.handN = [lerp(p.handN[0], 18, fr), lerp(p.handN[1], -55, fr)];
      p.handF = [lerp(p.handF[0], 10, fr), lerp(p.handF[1], -52, fr)];
    }
    return p;
  }

  function zeichneRad(c, x, y, r, rot) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0);
    c.fillStyle = "#17191d"; c.strokeStyle = STRICH; c.lineWidth = 1.4;
    kreis(c, 0, 0, r); c.fill(); c.stroke();
    c.fillStyle = "#24272e";
    kreis(c, 0, 0, r * 0.82); c.fill();
    c.strokeStyle = "#0e1013"; c.lineWidth = 1.0;
    for (var tr = 0; tr < 10; tr++) {
      var ta = tr * Math.PI / 5;
      c.beginPath(); c.moveTo(Math.cos(ta) * r * 0.82, Math.sin(ta) * r * 0.82); c.lineTo(Math.cos(ta) * r * 0.98, Math.sin(ta) * r * 0.98); c.stroke();
    }
    c.strokeStyle = "#aeb8c2"; c.lineWidth = 1.3;
    for (var sp = 0; sp < 5; sp++) {
      var sa = sp * Math.PI / 2.5;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(sa) * r * 0.74, Math.sin(sa) * r * 0.74); c.stroke();
    }
    c.fillStyle = "#d9dfe2"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    kreis(c, 0, 0, r * 0.3); c.fill(); c.stroke();
    c.fillStyle = "#6f7882"; kreis(c, 0, 0, r * 0.12); c.fill();
    c.strokeStyle = rgba("#ffffff", 0.25); c.lineWidth = 1.0;
    c.beginPath(); c.arc(0, 0, r * 0.9, Math.PI * 1.05, Math.PI * 1.55); c.stroke();
    c.restore();
  }

  G.zeichneBiker = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "biker", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#d9a273", farbe = e.farbe || "#33323c";
    var farbe2 = farbton(farbe, 0.62);
    var bikeDark = "#23262c", bikeRot = "#a83232", chrome = "#c3cad0";
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7), detail: "#d9dfe2" };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75), detail: "#d9dfe2" };
    var ras = e.zustand === "rasen", ans = e.zustand === "ansatz";
    var rad = 0;
    if (ans) rad = 0.34 * glatt(eins(e.zustandT / (e.ausholen || 0.7)));
    else if (ras) rad = lerp(0.27, 0.015, glatt(eins(e.zustandT / 0.24)));
    else if (e.zustand === "erholen" && e.zustandT < 0.22) rad = lerp(0.1, 0.0, glatt(e.zustandT / 0.22));
    if (e._radOff != null) rad = e._radOff;
    /* Geschwindigkeits- und Abgasfahnen (nicht mit dem Motorrad gedreht) */
    if (ras || ans) {
      c.save();
      var rt = ras ? eins(e.zustandT / 0.9) : eins(e.zustandT / (e.ausholen || 0.7));
      c.lineCap = "round";
      for (var sl = 0; sl < 5; sl++) {
        c.globalAlpha = (ras ? 0.5 : 0.28) * (0.45 + rt * 0.55);
        c.strokeStyle = sl % 2 ? "#fff3d0" : "#ffb45e";
        c.lineWidth = 1.6 + sl * 0.3;
        var ly = [-18, -28, -40, -52, -64][sl];
        var lx = -34 - (sl % 3) * 7 - ((e.lauf * 260 + sl * 37) % 26);
        var ll = 14 + (sl % 2) * 9 + rt * 8;
        c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - ll, ly); c.stroke();
      }
      /* Abgaswolken */
      for (var sm = 0; sm < 4; sm++) {
        var ph = (e.lauf * 2.2 + sm * 0.31) % 1;
        c.globalAlpha = (ras ? 0.4 : 0.5) * (1 - ph);
        c.fillStyle = ras ? "#ff9a4a" : "#d9d5cc";
        var sx = -32 - ph * (ras ? 30 : 16), sy = -17 - ph * (ras ? 14 : 10);
        c.beginPath(); c.arc(sx, sy, 3.2 + ph * (ras ? 7 : 4.5), 0, Math.PI * 2); c.fill();
      }
      if (ras) {
        c.globalAlpha = 0.85 * (1 - rt * 0.35);
        c.fillStyle = "#ffd24a";
        var flick = Math.sin(t * 40) * 2.2;
        c.beginPath();
        c.moveTo(-33, -19); c.lineTo(-46 - flick, -17); c.lineTo(-39, -14); c.lineTo(-50 + flick, -11); c.lineTo(-33, -12); c.closePath(); c.fill();
        c.fillStyle = "#ff7a2e";
        c.beginPath(); c.moveTo(-33, -17); c.lineTo(-41 + flick * 0.5, -15); c.lineTo(-33, -13); c.closePath(); c.fill();
      }
      c.restore();
    }
    c.save();
    /* Wheelie um den Hinterreifen-Aufstandspunkt */
    c.translate(-18, 0); c.rotate(-rad); c.translate(18, 0);
    /* Motorrad */
    var spin = (e.lauf || 0) * (ras ? 34 : ans ? 22 : 16);
    zeichneRad(c, -18, -12, 11.5, spin);
    zeichneRad(c, 24, -12, 11.5, spin * 0.9);
    /* Schwinge, Rahmen, Auspuff */
    c.strokeStyle = STRICH; c.lineCap = "round"; c.lineJoin = "round";
    glied(c, [{ x: -18, y: -12 }, { x: -2, y: -17 }], 3.6, bikeDark);
    glied(c, [{ x: -2, y: -17 }, { x: 10, y: -26 }], 3.2, bikeDark);
    glied(c, [{ x: 10, y: -26 }, { x: 22, y: -28 }], 2.8, chrome);
    /* Auspuff mit Endtopf */
    c.strokeStyle = STRICH; c.lineWidth = 3.6; c.lineCap = "round";
    c.beginPath(); c.moveTo(3, -15); c.quadraticCurveTo(-10, -9, -23, -15); c.lineTo(-32, -16); c.stroke();
    c.strokeStyle = chrome; c.lineWidth = 2.3;
    c.beginPath(); c.moveTo(3, -15); c.quadraticCurveTo(-10, -9, -23, -15); c.lineTo(-32, -16); c.stroke();
    c.strokeStyle = "#6f7882"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-25, -14.6); c.lineTo(-31, -15.4); c.stroke();
    /* Motorblock mit Kühlrippen */
    c.fillStyle = "#3a3f48"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    rr(c, -5, -24, 16, 12, 3); c.fill(); c.stroke();
    c.strokeStyle = "#7a838e"; c.lineWidth = 0.9;
    for (var kf = 0; kf < 4; kf++) {
      c.beginPath(); c.moveTo(-3.2, -22 + kf * 2.5); c.lineTo(9, -22 + kf * 2.5); c.stroke();
    }
    c.fillStyle = "#252830"; kreis(c, 3.5, -17, 2.6); c.fill();
    c.fillStyle = chrome; kreis(c, 3.5, -17, 1.0); c.fill();
    /* Heckfender + Rücklicht */
    c.strokeStyle = STRICH; c.lineWidth = 4.4; c.lineCap = "round";
    c.beginPath(); c.arc(-18, -12, 14.2, Math.PI * 1.12, Math.PI * 1.72); c.stroke();
    c.strokeStyle = farbe; c.lineWidth = 2.2;
    c.beginPath(); c.arc(-18, -12, 14.2, Math.PI * 1.12, Math.PI * 1.72); c.stroke();
    c.fillStyle = "#ff5a4a"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    rr(c, -33, -27, 3.4, 4, 1.2); c.fill(); c.stroke();
    /* Sitzbank */
    c.fillStyle = "#1c1b20"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-26, -30); c.quadraticCurveTo(-15, -35, -2, -32); c.lineTo(1, -29); c.quadraticCurveTo(-12, -27, -24, -26); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.14); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-22, -30.6); c.quadraticCurveTo(-13, -33.4, -3, -31.4); c.stroke();
    /* Tank */
    c.fillStyle = bikeRot; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-3, -33); c.quadraticCurveTo(3, -40, 12, -36); c.quadraticCurveTo(19, -33, 15, -27);
    c.quadraticCurveTo(6, -24, -2, -28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.25);
    c.beginPath(); c.ellipse(6, -35, 5.2, 1.6, -0.08, 0, Math.PI * 2); c.fill();
    /* Flammendekor auf dem Tank */
    c.fillStyle = "#ffd24a";
    c.beginPath(); c.moveTo(1, -30); c.quadraticCurveTo(5, -33, 9, -30); c.quadraticCurveTo(6.5, -31, 5, -28.6); c.quadraticCurveTo(3.4, -30.2, 1, -30); c.closePath(); c.fill();
    c.fillStyle = "#ff9c3a";
    c.beginPath(); c.moveTo(4, -30); c.quadraticCurveTo(7, -32, 11, -30.2); c.quadraticCurveTo(8, -30.6, 6.4, -29.2); c.closePath(); c.fill();
    /* Gabel + Schutzblech vorn */
    c.strokeStyle = STRICH; c.lineWidth = 3.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(24, -12); c.lineTo(19.5, -38); c.stroke();
    c.strokeStyle = chrome; c.lineWidth = 2.0;
    c.beginPath(); c.moveTo(24, -12); c.lineTo(19.5, -38); c.stroke();
    c.strokeStyle = STRICH; c.lineWidth = 4.2;
    c.beginPath(); c.arc(24, -12, 14.0, Math.PI * 1.25, Math.PI * 1.78); c.stroke();
    c.strokeStyle = bikeRot; c.lineWidth = 2.0;
    c.beginPath(); c.arc(24, -12, 14.0, Math.PI * 1.25, Math.PI * 1.78); c.stroke();
    /* Lenker */
    c.strokeStyle = STRICH; c.lineWidth = 3.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(19.5, -38); c.lineTo(23, -43); c.lineTo(27.5, -45.5); c.stroke();
    c.strokeStyle = chrome; c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(19.5, -38); c.lineTo(23, -43); c.lineTo(27.5, -45.5); c.stroke();
    /* Scheinwerfer */
    c.fillStyle = "#fff2a8"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath(); c.ellipse(22.5, -35.2, 3.4, 4.2, 0.18, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.7); kreis(c, 23.2, -36.2, 1.2); c.fill();
    /* Fahrer */
    var farVorn = false;
    zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.84), "glove", farHand, 0.96, true);
    /* Beine auf den Fußrasten */
    zeichneBein(c, rig, "F", cfg, style, farbton(style.pants, 0.82), farbton(style.pants, 0.86), "shoe");
    zeichneBein(c, rig, "N", cfg, style, style.pants, style.pants, "shoe");
    /* Lederjacke */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Reißverschluss und Nähte */
    c.strokeStyle = "#9aa1a8"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(cfg.chestW * 0.34, -tl * 0.9); c.quadraticCurveTo(cfg.chestW * 0.36, -tl * 0.5, cfg.hipW * 0.3, -2); c.stroke();
    c.strokeStyle = rgba("#000000", 0.28); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-cfg.hipW * 0.36, -tl * 0.12); c.lineTo(cfg.hipW * 0.32, -tl * 0.12);
    c.moveTo(-cfg.chestW * 0.2, -tl * 0.72); c.lineTo(cfg.chestW * 0.24, -tl * 0.66); c.stroke();
    /* Club-Aufnäher: Adlerflügel */
    c.fillStyle = "#f2e6d0"; c.strokeStyle = STRICH; c.lineWidth = 0.85;
    var px = -cfg.chestW * 0.08, py = -tl * 0.62;
    c.beginPath();
    c.moveTo(px - 6, py); c.quadraticCurveTo(px - 2, py - 4.2, px + 3.5, py - 1.6);
    c.quadraticCurveTo(px + 1, py + 0.4, px + 5.2, py + 2.4); c.quadraticCurveTo(px, py + 1.8, px - 3.4, py + 3.6);
    c.quadraticCurveTo(px - 2.4, py + 1.4, px - 6, py); c.closePath(); c.fill(); c.stroke();
    /* Nieten an der Schulter */
    c.fillStyle = "#d9dfe2";
    for (var ni = 0; ni < 3; ni++) { kreis(c, cfg.shoulderW * 0.2 - ni * 2.6, -tl * 0.9 + ni * 1.4, 0.75); c.fill(); }
    c.restore();
    /* Kette an der Hüfte */
    c.strokeStyle = "#c3cad0"; c.lineWidth = 1.2; c.lineCap = "round";
    c.beginPath(); c.arc(rig.hip.x - 2, rig.hip.y - 2, 5.6, 0.2, 1.9); c.stroke();
    zeichneHals(c, rig, cfg, haut);
    /* Kopf mit Helm */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = "#2a211c"; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.ellipse(-r * 0.08, r * 0.56, r * 0.66, r * 0.42, 0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.15));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "biker"), boese: true, iris: "#4a6a8a", braue: "#2a211c", dickeBraue: 0.16, blick: 0.34
    });
    /* Backenbart */
    c.fillStyle = "#2a211c"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(-r * 0.72, -r * 0.02); c.quadraticCurveTo(-r * 0.86, r * 0.7, -r * 0.5, r * 0.9);
    c.lineTo(-r * 0.3, r * 0.42); c.quadraticCurveTo(-r * 0.52, r * 0.3, -r * 0.52, -r * 0.02); c.closePath(); c.fill(); c.stroke();
    /* offener Helm */
    c.fillStyle = "#1e2026"; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-r * 1.02, -r * 0.06);
    c.bezierCurveTo(-r * 1.1, -r * 1.05, -r * 0.2, -r * 1.36, r * 0.48, -r * 1.08);
    c.bezierCurveTo(r * 0.96, -r * 0.92, r * 1.04, -r * 0.58, r * 0.98, -r * 0.32);
    c.quadraticCurveTo(r * 0.42, -r * 0.56, -r * 0.16, -r * 0.46);
    c.quadraticCurveTo(-r * 0.68, -r * 0.4, -r * 0.8, r * 0.1);
    c.closePath(); c.fill(); c.stroke();
    /* roter Mittelstreifen */
    c.fillStyle = bikeRot;
    c.beginPath();
    c.moveTo(-r * 0.74, -r * 0.66); c.quadraticCurveTo(-r * 0.2, -r * 1.22, r * 0.42, -r * 1.02);
    c.quadraticCurveTo(r * 0.7, -r * 0.92, r * 0.86, -r * 0.68);
    c.quadraticCurveTo(r * 0.2, -r * 0.96, -r * 0.74, -r * 0.66); c.closePath(); c.fill();
    c.strokeStyle = rgba("#ffffff", 0.3); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-r * 0.6, -r * 0.74); c.quadraticCurveTo(-r * 0.14, -r * 1.12, r * 0.34, -r * 0.98); c.stroke();
    /* Schirmkante */
    c.strokeStyle = "#3a3d45"; c.lineWidth = 1.7; c.lineCap = "round";
    c.beginPath(); c.moveTo(-r * 0.18, -r * 0.47); c.quadraticCurveTo(r * 0.44, -r * 0.58, r * 1.0, -r * 0.34); c.stroke();
    /* Nieten */
    c.fillStyle = "#d9dfe2";
    for (var rv = 0; rv < 3; rv++) { kreis(c, -r * 0.5 + rv * r * 0.34, -r * 0.44 - rv * 0.5, 0.75); c.fill(); }
    c.restore();
    /* Rückenaufnäher am Ärmel */
    /* Hinterrad-Spritzefunken beim Rasen */
    if (ras) {
      c.save(); c.globalAlpha = 0.55 * (1 - eins(e.zustandT / 0.9) * 0.4);
      c.fillStyle = "#ffe0a0";
      for (var sp2 = 0; sp2 < 4; sp2++) {
        var phs = (e.lauf * 6 + sp2 * 0.27) % 1;
        c.beginPath(); c.arc(-24 - phs * 14, -3 - phs * 10, 1.6 + phs * 2.2, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    /* Vorderrad-Aufprallstaub */
    if (ras && e.zustandT > 0.18 && e.zustandT < 0.34) {
      c.save(); c.globalAlpha = 0.4 * (1 - Math.abs(e.zustandT - 0.26) / 0.08);
      c.fillStyle = "#d9cfc0";
      c.beginPath(); c.ellipse(26, -3, 9, 3.2, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(16, -4, 6, 2.6, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    /* Naharm zuletzt über dem Tank */
    zeichneArm(c, rig, "N", cfg, farbe, haut, "glove", nearHand, 1.0, false);
    c.restore();
    c.restore();
  };

  G.zeichneMaedchen = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "maedchen", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#f0c9a8", farbe = e.farbe || "#ff9ec4";
    var farbe2 = farbton(farbe, 0.8);
    var haare = "#7a4632", haare2 = "#5c3324";
    var farHand = { haupt: farbton(haut, 0.88), schatten: farbton(haut, 0.74) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.78) };
    var weint = !!e.weint;
    var bounce = Math.sin((e.lauf || 0) * 12) * 2.4;
    if (!weint) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.88), "bare", farHand, 0.88, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Kleidchen */
    c.save();
    c.translate(rig.hip.x, rig.hip.y + 0.5); c.rotate(rig.lean * 0.4);
    var hw = cfg.hipW * 0.5;
    var sw = Math.sin((e.lauf || 0) * 10) * 1.6;
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.25; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-hw * 0.98, -4); c.lineTo(hw * 1.0, -4);
    c.quadraticCurveTo(hw * 1.5, 5, hw * 1.62 + sw, 12.5);
    c.quadraticCurveTo(hw * 0.8, 15.2 + sw * 0.5, 0, 13.6);
    c.quadraticCurveTo(-hw * 0.8, 15.2 - sw * 0.5, -hw * 1.62 - sw, 12.5);
    c.quadraticCurveTo(-hw * 1.5, 5, -hw * 0.98, -4);
    c.closePath(); c.fill(); c.stroke();
    /* gepunktetes Muster */
    c.fillStyle = "rgba(255,255,255,0.75)";
    var punkte = [[-hw * 0.9, 3], [-hw * 0.36, 8], [hw * 0.2, 4], [hw * 0.72, 9], [hw * 1.14, 4], [-hw * 1.18, 9], [0, 10.4]];
    for (var pk = 0; pk < punkte.length; pk++) { kreis(c, punkte[pk][0], punkte[pk][1], 1.1); c.fill(); }
    /* weiße Spitzenborte */
    c.strokeStyle = "#fff6ee"; c.lineWidth = 1.9; c.lineCap = "round";
    c.beginPath(); c.moveTo(-hw * 1.58 - sw, 11.8); c.quadraticCurveTo(0, 15.2 + sw * 0.35, hw * 1.58 + sw, 11.8); c.stroke();
    c.fillStyle = "#fff6ee";
    for (var ru = 0; ru < 5; ru++) {
      var rx = lerp(-hw * 1.4, hw * 1.4, ru / 4) + sw * (0.5 - Math.abs(ru - 2) * 0.3);
      kreis(c, rx, 13.5 + Math.sin((ru / 4) * Math.PI) * 0.9, 1.5); c.fill();
    }
    c.restore();
    /* Oberteil */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Schleife in der Taille */
    c.fillStyle = "#fff6ee"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(0, -2.5); c.quadraticCurveTo(5, -5.5, 5.4, -1.8); c.quadraticCurveTo(3.2, 0.4, 0, -0.8);
    c.quadraticCurveTo(-3.2, 0.4, -5.4, -1.8); c.quadraticCurveTo(-5, -5.5, 0, -2.5); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = farbe2; kreis(c, 0, -1.6, 1.35); c.fill(); c.stroke();
    /* Petersilienkragen */
    c.fillStyle = "#fff6ee"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.34, -tl * 0.93); c.quadraticCurveTo(-cfg.chestW * 0.2, -tl * 0.7, 0, -tl * 0.82);
    c.quadraticCurveTo(-cfg.chestW * 0.1, -tl * 1.02, -cfg.chestW * 0.34, -tl * 0.93); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cfg.chestW * 0.34, -tl * 0.93); c.quadraticCurveTo(cfg.chestW * 0.2, -tl * 0.7, 0, -tl * 0.82);
    c.quadraticCurveTo(cfg.chestW * 0.1, -tl * 1.02, cfg.chestW * 0.34, -tl * 0.93); c.closePath(); c.fill(); c.stroke();
    c.restore();
    if (weint) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.88), "bare", farHand, 0.88, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* Haare hinten */
    c.fillStyle = haare2; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    c.beginPath(); c.ellipse(-r * 0.16, r * 0.1, r * 1.02, r * 1.02, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    /* zwei Zöpfe mit Schleifen */
    var zoepfe = [
      { x0: -r * 0.66, y0: -r * 0.28, cx: -r * 1.5, cy: r * 0.2 + bounce * 0.6, x1: -r * 1.42, y1: r * 1.2 + bounce, w: 0.34 },
      { x0: -r * 0.1, y0: -r * 0.86, cx: r * 0.8, cy: -r * 1.42 + bounce * 0.5, x1: r * 1.32, y1: -r * 0.72 + bounce, w: 0.32 }
    ];
    for (var zp = 0; zp < 2; zp++) {
      var zo = zoepfe[zp];
      c.strokeStyle = STRICH; c.lineWidth = r * zo.w + 2.4; c.lineCap = "round";
      c.beginPath(); c.moveTo(zo.x0, zo.y0); c.quadraticCurveTo(zo.cx, zo.cy, zo.x1, zo.y1); c.stroke();
      c.strokeStyle = zp === 0 ? haare2 : haare; c.lineWidth = r * zo.w;
      c.beginPath(); c.moveTo(zo.x0, zo.y0); c.quadraticCurveTo(zo.cx, zo.cy, zo.x1, zo.y1); c.stroke();
      /* Schleife am Zopfansatz */
      var bx = lerp(zo.x0, zo.cx, 0.46), by = lerp(zo.y0, zo.cy, 0.46);
      c.fillStyle = "#ffe066"; c.strokeStyle = STRICH; c.lineWidth = 0.85;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - r * 0.26, by - r * 0.22); c.lineTo(bx - r * 0.26, by + r * 0.2); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + r * 0.16, by - r * 0.3); c.lineTo(bx + r * 0.28, by + r * 0.1); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ff9ec4"; kreis(c, bx, by, r * 0.09); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, haut, farbton(haut, 0.82), farbton(haut, 1.15));
    /* Pony-Fransen */
    c.fillStyle = haare; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath();
    c.moveTo(-r * 0.94, -r * 0.16);
    c.quadraticCurveTo(-r * 0.92, -r * 1.02, -r * 0.05, -r * 1.08);
    c.quadraticCurveTo(r * 0.84, -r * 1.06, r * 0.96, -r * 0.38);
    c.quadraticCurveTo(r * 0.66, -r * 0.62, r * 0.46, -r * 0.36);
    c.quadraticCurveTo(r * 0.22, -r * 0.62, -r * 0.1, -r * 0.4);
    c.quadraticCurveTo(-r * 0.42, -r * 0.62, -r * 0.94, -r * 0.16);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.2); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-r * 0.62, -r * 0.74); c.quadraticCurveTo(-r * 0.1, -r * 0.98, r * 0.46, -r * 0.86); c.stroke();
    var gs = weint ? "cry" : (e.hurtT > 0 ? "hurt" : "guard");
    kopfGesicht(c, r, haut, farbton(haut, 0.82), {
      face: gs, boese: false, iris: "#4a7fc0", braue: "#5c3324", dickeBraue: 0.085, blick: 0.3,
      laecheln: !weint && e.hurtT <= 0 && e.zustand !== "ausholen" && e.zustand !== "erholen",
      mundFarbe: "#8a3a3a"
    });
    /* Sommersprossen und Röte */
    c.fillStyle = rgba("#c96a4a", 0.55);
    var spp = [[r * 0.5, r * 0.24], [r * 0.62, r * 0.2], [r * 0.76, r * 0.26], [r * 0.24, r * 0.24]];
    for (var fs = 0; fs < spp.length; fs++) { kreis(c, spp[fs][0], spp[fs][1], 0.55); c.fill(); }
    c.fillStyle = rgba("#f08a8a", 0.3);
    c.beginPath(); c.ellipse(r * 0.52, r * 0.34, r * 0.22, r * 0.12, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    /* Tränen und Fluchtspuren */
    if (weint) {
      c.save();
      c.fillStyle = "#9fe8ff"; c.strokeStyle = rgba("#3c9ac0", 0.6); c.lineWidth = 0.7;
      for (var tr = 0; tr < 4; tr++) {
        var ph = ((e.lauf || 0) * 5 + tr * 0.27) % 1;
        var tx = rig.kopf.x - 6 - ph * 14 - tr * 2.2;
        var ty = rig.kopf.y + 1 + Math.sin(ph * 5 + tr) * 2.6 + ph * 6;
        c.globalAlpha = 1 - ph * 0.75;
        c.beginPath(); c.ellipse(tx, ty, 1.5, 2.6, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
      }
      c.globalAlpha = 0.5; c.strokeStyle = "#ffffff"; c.lineWidth = 1.4; c.lineCap = "round";
      for (var fl = 0; fl < 3; fl++) {
        c.beginPath();
        c.moveTo(-16 - fl * 4, -18 - fl * 7); c.lineTo(-26 - fl * 5, -18 - fl * 7);
        c.moveTo(-14 - fl * 4, -45 - fl * 3); c.lineTo(-22 - fl * 4, -45 - fl * 3);
        c.stroke();
      }
      c.restore();
    }
    /* Arme & Lutscher */
    if (!weint) {
      if (e.zustand !== "ausholen") zeichneLutscher(c, rig.armN.end, 0.18 + Math.sin((e.lauf || 0) * 6) * 0.08);
      zeichneArm(c, rig, "N", cfg, farbe, haut, "bare", nearHand, 0.92, false);
    } else {
      zeichneArm(c, rig, "N", cfg, farbe, haut, "bare", nearHand, 0.92, false);
    }
    c.restore();
  };

  /* --- fig-enemy-d2.js --- */
  function hundBein(c, ax, ay, fx, fy, col, vorder, pfote) {
    var kx = lerp(ax, fx, 0.5) + (vorder ? 3.8 : -4.2);
    var ky = lerp(ay, fy, 0.5) - 1.6;
    glied(c, [{ x: ax, y: ay }, { x: kx, y: ky }, { x: fx, y: fy }], vorder ? 6.6 : 7.8, col);
    c.fillStyle = pfote; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    c.beginPath(); c.ellipse(fx + 2.6, fy - 1.8, 5.0, 2.9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = rgba("#000000", 0.28); c.lineWidth = 0.75;
    c.beginPath();
    c.moveTo(fx + 3.6, fy - 3.2); c.lineTo(fx + 4.2, fy - 0.8);
    c.moveTo(fx + 5.4, fy - 3.0); c.lineTo(fx + 5.9, fy - 0.9); c.stroke();
  }

  G.zeichneHund = function (c, e, t, walk) {
    var z = e.zustand || "gehen", zt = e.zustandT || 0;
    var w = z === "ausholen" ? eins(zt / (e.ausholen || 0.3)) : 0;
    var r = z === "erholen" ? eins(zt / (e.erholen || 0.55)) : 1;
    var hurt = e.hurtT > 0 ? eins(e.hurtT / 0.24) : 0;
    var ko = !!e.tot;
    var crouch = 0, spring = 0, lb = 0, pant = 0;
    if (z === "ausholen") {
      crouch = glatt(eins(w / 0.68));
      spring = temp(eins((w - 0.68) / 0.32));
    } else if (z === "erholen") {
      lb = 1 - glatt(eins(r / 0.3));
      if (r > 0.3) pant = glatt(eins((r - 0.3) / 0.35));
    }
    var shiftX = spring * 10 + lb * 10 - 3 * crouch - 7 * hurt;
    var bodyY = crouch * 4.2 - spring * 1.0 - lb * 1.4;
    var tilt = crouch * 0.07 - spring * 0.04 - lb * 0.04 - hurt * 0.16;
    var headX = -4 * crouch + 7 * spring + 8 * lb - 4 * hurt;
    var headY = 3 * crouch - 2 * spring - 2 * lb - 2 * hurt;
    var mouth = Math.max(crouch * 0.45 + spring * 0.9, lb * 0.95, hurt * 0.55, pant > 0 && Math.sin(t * 11) > 0.1 ? 0.32 : 0, ko ? 0.55 : 0);
    var earBack = Math.max(crouch * 0.8 + spring, lb, hurt * 0.7);
    var fur = e.farbe || "#a9703c", furD = farbton(fur, 0.72), hell = e.haut || "#c98b52";
    var farbeHell = farbton(hell, 1.16);
    var ph = (e.lauf || 0) * 11;
    var amp = z === "ausholen" ? (1 - w) * 0.4 : z === "erholen" ? (1 - Math.min(1, r * 2)) * 0.2 : 1;
    if (ko) amp = 0;
    var stride = Math.sin(ph) * amp, cosp = Math.cos(ph) * amp;
    var fl = Math.max(0, cosp) * 5.2 * amp, ff = Math.max(0, -cosp) * 5.2 * amp;
    var bl = Math.max(0, -cosp) * 4.6 * amp, bf = Math.max(0, cosp) * 4.6 * amp;
    var fN = [13 + stride * 9 + lb * 4 + spring * 3, -1.5 - fl - lb * 2];
    var fF = [15 - stride * 9 + lb * 3 + spring * 2, -1.5 - ff - lb * 2];
    var bN = [-15 - stride * 8 - lb * 2, -1.5 - bl - lb * 3];
    var bF = [-17 + stride * 8 - lb * 3, -1.5 - bf - lb * 3];
    if (hurt > 0) { fN[1] -= 2 * hurt; fF[1] -= 3 * hurt; bN[1] -= 2 * hurt; bF[1] -= 2 * hurt; }

    c.save();
    c.translate(shiftX, 0);
    /* Geschwindigkeitsstreifen beim Sprung nach vorn */
    if (spring > 0.3 || lb > 0.35) {
      c.save(); c.globalAlpha = 0.4 * Math.max(spring, lb);
      c.strokeStyle = "#fff3d6"; c.lineWidth = 1.8; c.lineCap = "round";
      for (var sl = 0; sl < 3; sl++) {
        var ly = [-18, -30, -42][sl];
        c.beginPath(); c.moveTo(-26 - sl * 3, ly); c.lineTo(-42 - sl * 5, ly); c.stroke();
      }
      c.restore();
    }
    c.translate(0, bodyY);
    c.translate(0, -27); c.rotate(tilt); c.translate(0, 27);
    /* Hinterbeine (fern) */
    hundBein(c, -17, -30, bF[0], bF[1], furD, false, farbton(fur, 1.05));
    /* Vorderbein (fern) */
    hundBein(c, 13, -32, fF[0], fF[1], furD, true, farbton(fur, 1.05));
    /* Rute */
    var wag = z === "gehen" || pant > 0 ? Math.sin(t * 14 + (e.lauf || 0) * 4) * 5 : 0;
    var tailSwing = hurt > 0 ? -8 * hurt : (crouch + spring + lb) * 3;
    c.strokeStyle = STRICH; c.lineWidth = 8.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-25, -33); c.quadraticCurveTo(-37, -36 + tailSwing + wag * 0.3, -39, -48 + tailSwing + wag); c.stroke();
    c.strokeStyle = fur; c.lineWidth = 5.6;
    c.beginPath(); c.moveTo(-25, -33); c.quadraticCurveTo(-37, -36 + tailSwing + wag * 0.3, -39, -48 + tailSwing + wag); c.stroke();
    c.strokeStyle = farbton(fur, 1.28); c.lineWidth = 3.0;
    c.beginPath(); c.moveTo(-36.4, -43 + tailSwing + wag * 0.8); c.lineTo(-39, -48 + tailSwing + wag); c.stroke();
    /* Rumpf */
    c.fillStyle = fur; c.strokeStyle = STRICH; c.lineWidth = 1.5; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-29, -34);
    c.bezierCurveTo(-24, -43, -2, -44, 14, -39);
    c.bezierCurveTo(24, -36, 28, -31, 25, -24);
    c.bezierCurveTo(20, -18, 2, -17, -14, -19);
    c.bezierCurveTo(-25, -21, -32, -27, -29, -34);
    c.closePath(); c.fill(); c.stroke();
    /* heller Bauch und Brust */
    c.fillStyle = hell;
    c.beginPath(); c.ellipse(-1, -21.5, 18, 5.4, -0.04, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(19, -27, 6.4, 7.6, 0.15, 0, Math.PI * 2); c.fill();
    /* dunkler Rückenstreifen */
    c.fillStyle = rgba(furD, 0.45);
    c.beginPath(); c.ellipse(-8, -38, 14, 4.2, -0.05, 0, Math.PI * 2); c.fill();
    /* Fellstruktur */
    c.strokeStyle = rgba(furD, 0.55); c.lineWidth = 0.85; c.lineCap = "round";
    c.beginPath();
    c.moveTo(-16, -33); c.lineTo(-12, -31); c.moveTo(-4, -36); c.lineTo(0, -34);
    c.moveTo(8, -34); c.lineTo(11, -32); c.moveTo(-20, -26); c.lineTo(-17, -24); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.22); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-22, -37.4); c.quadraticCurveTo(-8, -41.4, 8, -38.4); c.stroke();
    /* Stachelhalsband */
    c.strokeStyle = STRICH; c.lineWidth = 5.4; c.lineCap = "butt";
    c.beginPath(); c.moveTo(15, -39); c.quadraticCurveTo(21, -34, 21, -25); c.stroke();
    c.strokeStyle = "#b23a36"; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(15, -39); c.quadraticCurveTo(21, -34, 21, -25); c.stroke();
    c.fillStyle = "#d9dfe2"; c.strokeStyle = "#6f7882"; c.lineWidth = 0.5;
    for (var hs = 0; hs < 4; hs++) {
      var hx = 16.4 + hs * 1.5, hy = -37 + hs * 3.3;
      c.beginPath();
      c.moveTo(hx - 1.4, hy - 0.6); c.lineTo(hx + 1.6, hy - 0.9); c.lineTo(hx + 0.1, hy + 0.8); c.closePath(); c.fill(); c.stroke();
    }
    /* Glöckchen */
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    kreis(c, 21.5, -22.2, 2.1); c.fill(); c.stroke();
    /* Nahbeine */
    hundBein(c, -15, -28, bN[0], bN[1], fur, false, farbton(fur, 1.32));
    hundBein(c, 15, -30, fN[0], fN[1], fur, true, farbton(fur, 1.32));
    /* Kopf */
    c.save();
    c.translate(22 + headX, -37 + headY);
    c.rotate(-tilt * 0.5 + crouch * 0.14 - spring * 0.06 - hurt * 0.2);
    /* Ohren (hinter dem Kopf) */
    var eo = earBack;
    c.fillStyle = furD; c.strokeStyle = STRICH; c.lineWidth = 1.25; c.lineJoin = "round";
    c.save(); c.translate(0, -9); c.rotate(0.22 + eo * 0.95);
    c.beginPath(); c.moveTo(-2, 3); c.quadraticCurveTo(-5.5, -8, 1.5, -6.5); c.quadraticCurveTo(4.5, -1, 5, 3); c.closePath(); c.fill(); c.stroke();
    c.restore();
    c.save(); c.translate(8, -9); c.rotate(0.34 + eo * 0.9);
    c.beginPath(); c.moveTo(-1, 3); c.quadraticCurveTo(-3.5, -7.5, 3, -6); c.quadraticCurveTo(5, -1, 5, 3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8a0a0"; c.beginPath(); c.ellipse(2.4, -1.2, 1.5, 3.0, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    /* Schädel */
    c.fillStyle = fur; c.strokeStyle = STRICH; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(2, 0, 13.2, 12.2, 0.06, 0, Math.PI * 2); c.fill(); c.stroke();
    /* dunkler Fleck über dem Auge */
    c.fillStyle = rgba(furD, 0.6);
    c.beginPath(); c.ellipse(7, -1, 6.2, 6.8, 0.2, 0, Math.PI * 2); c.fill();
    /* Schnauze */
    c.fillStyle = farbeHell; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(7, 2.4); c.quadraticCurveTo(15, -2.6, 23, 0.2);
    c.quadraticCurveTo(27.6, 1.6, 25.8, 5.2);
    c.quadraticCurveTo(19, 8.2, 9, 7.6); c.closePath(); c.fill(); c.stroke();
    /* Unterkiefer */
    c.save();
    c.translate(10, 5.2); c.rotate(mouth * 0.62);
    if (mouth > 0.15) {
      c.fillStyle = "#4a1a1e"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(0, -0.6); c.quadraticCurveTo(10, 1.6, 16, 0.2);
      c.quadraticCurveTo(14, 6.6, 6, 6.4); c.quadraticCurveTo(1, 5.6, 0, -0.6); c.closePath(); c.fill(); c.stroke();
      /* Zunge */
      c.fillStyle = "#ff7f93"; c.strokeStyle = "rgba(90,20,30,0.6)"; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(6, 3.2); c.quadraticCurveTo(14, 3.6, 17, 6.8 + mouth * 2.4);
      c.quadraticCurveTo(11, 9.6, 5.4, 5.4); c.closePath(); c.fill(); c.stroke();
      /* Unterkiefer-Zähne */
      c.fillStyle = "#fff8e8"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
      c.beginPath(); c.moveTo(9, 0.6); c.lineTo(10.2, -2.2 - mouth * 1.2); c.lineTo(11.6, 0.8); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(13, 1.0); c.lineTo(14, -1.2); c.lineTo(15.2, 0.8); c.closePath(); c.fill(); c.stroke();
    } else {
      c.strokeStyle = "#2b1c18"; c.lineWidth = 1.25; c.lineCap = "round";
      c.beginPath(); c.moveTo(1, 1.0); c.quadraticCurveTo(9, 3.6, 15, 1.2); c.stroke();
    }
    c.restore();
    /* obere Zähne / Lefze */
    if (mouth > 0.15) {
      c.fillStyle = "#fff8e8"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
      c.beginPath(); c.moveTo(16.4, 3.2); c.lineTo(17.4, 6.2 + mouth * 1.2); c.lineTo(18.8, 3.4); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(20.2, 3.2); c.lineTo(21.0, 5.6); c.lineTo(22.2, 3.2); c.closePath(); c.fill(); c.stroke();
      /* Lefzenzähne */
      c.strokeStyle = "#2b1c18"; c.lineWidth = 1.3; c.lineCap = "round";
      c.beginPath(); c.moveTo(9, 2.6); c.quadraticCurveTo(16, 4.0, 22, 2.4); c.stroke();
    }
    /* Nase */
    c.fillStyle = "#1c1b1e"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.ellipse(24.4, 0.4, 3.3, 2.7, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.45);
    c.beginPath(); c.ellipse(24.0, -0.5, 1.1, 0.6, -0.3, 0, Math.PI * 2); c.fill();
    /* Auge und Braue */
    if (ko || hurt > 0.4) {
      c.strokeStyle = "#1c1714"; c.lineWidth = 1.7; c.lineCap = "round";
      c.beginPath();
      c.moveTo(5.2, -5.8); c.lineTo(10.6, -1.6); c.moveTo(10.6, -5.8); c.lineTo(5.2, -1.6); c.stroke();
    } else {
      c.fillStyle = "#fff8ec"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      c.beginPath(); c.ellipse(8.4, -3.2, 3.3, 3.5, 0.08, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#6b4a1e"; kreis(c, 9.6, -3.0, 1.95); c.fill();
      c.fillStyle = "#161310"; kreis(c, 10.0, -3.0, 1.05); c.fill();
      c.fillStyle = "#ffffff"; kreis(c, 9.2, -3.8, 0.62); c.fill();
      /* angriffslustige Braue */
      c.strokeStyle = "#2b1c18"; c.lineWidth = 1.9; c.lineCap = "round";
      c.beginPath(); c.moveTo(4.6, -8.0 + (crouch + spring + lb) * 1.0); c.lineTo(12.0, -6.2 - (crouch + spring + lb) * 0.6); c.stroke();
    }
    c.restore();
    /* Wuff-Bögen vor dem Maul */
    if (spring > 0.25 || lb > 0.45 || (crouch > 0.7 && e.zustand === "ausholen")) {
      var st = Math.max(spring, lb, crouch > 0.7 ? 0.8 : 0);
      c.save();
      c.globalAlpha = 0.7 * st;
      c.strokeStyle = "#ffe28a"; c.lineWidth = 2.0; c.lineCap = "round";
      for (var bk = 0; bk < 3; bk++) {
        c.beginPath(); c.arc(50 + bk * 4, -36 + headY, 5 + bk * 4, -0.7, 0.7); c.stroke();
      }
      c.restore();
    }
    c.restore();
  };

  function helferPose(h) {
    var cfg = STILE.helfer.cfg, sy = cfg.standY;
    var stride = Math.sin((h.lauf || 0) * 8), cosp = Math.cos((h.lauf || 0) * 8);
    var p = basisPose(STILE.helfer, 0);
    p.hy = sy + Math.abs(stride) * 1.0;
    p.footN = [3 + stride * 9, -3.2 - Math.max(0, cosp) * 4.6];
    p.footF = [-3 - stride * 9, -3.2 - Math.max(0, -cosp) * 4.6];
    p.footNA = 0.1 * Math.max(0, cosp); p.footFA = 0.1 * Math.max(0, -cosp);
    p.handN = [11 + stride * 1.4, sy - 20]; p.handF = [2 - stride * 1.4, sy - 18];
    if (h.phase === "werfen") {
      var q = eins(h.wurf || 0);
      p.footN = [4, -3.2]; p.footF = [-4, -3.2]; p.footNA = 0; p.footFA = 0;
      if (q < 0.5) {
        var a = glatt(q / 0.5);
        p.lean = lerp(0.04, -0.10, a); p.hy = sy + 0.5;
        p.handN = [lerp(11, 9, a), lerp(sy - 20, sy - 36, a)];
        p.handF = [lerp(2, 6, a), lerp(sy - 18, sy - 24, a)];
        p.head = -0.03 * a;
      } else {
        var bt = eins((q - 0.5) / 0.5);
        var b = 1 - Math.pow(1 - bt, 3);
        p.lean = lerp(-0.10, 0.17, b); p.hy = sy + 1.0;
        p.handN = [lerp(9, 28, b), lerp(sy - 36, sy - 25, b)];
        p.handF = [lerp(6, 2, b), lerp(sy - 24, sy - 19, b)];
        p.head = 0.02 * b;
      }
    } else if (h.phase === "gehen") {
      p.handN = [10 + stride * 1.4, sy - 18]; p.handF = [2 - stride * 1.4, sy - 17];
    }
    return p;
  }

  function zeichneGeschenkProp(c, hand, winkel) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0);
    c.fillStyle = "#f4ead2"; c.strokeStyle = STRICH; c.lineWidth = 1.2; c.lineJoin = "round";
    rr(c, -4.2, -8.5, 8.4, 8.8, 1.4); c.fill(); c.stroke();
    c.fillStyle = "#c9473f";
    c.fillRect(-1.1, -8.5, 2.2, 8.8);
    c.fillRect(-4.2, -4.8, 8.4, 2.0);
    c.fillStyle = "#e0665e"; c.strokeStyle = STRICH; c.lineWidth = 0.75;
    c.beginPath(); c.moveTo(-1.1, -8.5); c.quadraticCurveTo(-5.4, -12.4, -3.2, -8.9); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(1.1, -8.5); c.quadraticCurveTo(5.4, -12.4, 3.2, -8.9); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#ffe28a"; c.strokeStyle = STRICH; c.lineWidth = 0.5;
    kreis(c, 0, -8.6, 1.2); c.fill(); c.stroke();
    c.fillStyle = "#d94a54";
    c.beginPath(); c.arc(2.2, -2.6, 1.15, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  G.zeichneHelfer = function (c, h, x, t) {
    schatten(c, x, 22, 0);
    var style = STILE.helfer, cfg = style.cfg;
    var pose = helferPose(h);
    var rig = rigBerechnen(pose, cfg);
    var haut = "#e8bd98", coat = style.coat, coat2 = style.coat2;
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    c.save();
    c.translate(x, BODEN);
    c.scale(h.facing || -1, 1);
    c.save();
    c.scale(cfg.H / 100, cfg.H / 100);
    c.translate(pose.shift || 0, 0);
    style.skin = haut;
    zeichneArm(c, rig, "F", cfg, coat2, farbton(coat2, 0.86), "bare", farHand, 0.95, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, farbton(style.pants, 0.84), "shoe");
    /* Blauer Mantel mit Schößen */
    c.save();
    c.translate(rig.hip.x, rig.hip.y + 0.5); c.rotate(rig.lean * 0.4);
    var hw = cfg.hipW * 0.5;
    c.fillStyle = coat; c.strokeStyle = STRICH; c.lineWidth = 1.3; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-hw * 1.04, -5); c.lineTo(hw * 1.04, -5);
    c.quadraticCurveTo(hw * 1.38, 8, hw * 1.34, 19);
    c.quadraticCurveTo(hw * 0.5, 21, 1.2, 16.5); c.lineTo(0.2, 20.5); c.lineTo(-1.2, 16.5);
    c.quadraticCurveTo(-hw * 0.9, 21, -hw * 1.36, 19);
    c.quadraticCurveTo(-hw * 1.4, 8, -hw * 1.04, -5);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#000000", 0.26); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(0.4, 2); c.lineTo(0.5, 16.5); c.moveTo(-hw * 0.64, 2); c.lineTo(-hw * 0.82, 18); c.moveTo(hw * 0.66, 2); c.lineTo(hw * 0.84, 18); c.stroke();
    c.restore();
    /* Mantel-Oberteil */
    zeichneRumpfFarbe(c, rig, cfg, coat, coat2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Weste/Hemd im V */
    c.fillStyle = "#e9dcc0"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.24, -tl * 0.94); c.lineTo(cfg.chestW * 0.26, -tl * 0.94);
    c.lineTo(cfg.chestW * 0.14, -tl * 0.42); c.lineTo(0.4, -tl * 0.14); c.lineTo(-cfg.chestW * 0.1, -tl * 0.44); c.closePath(); c.fill(); c.stroke();
    /* Schal */
    c.strokeStyle = "#d9893a"; c.lineWidth = 3.5; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.36, -tl * 0.9); c.quadraticCurveTo(0, -tl * 0.97, cfg.chestW * 0.36, -tl * 0.88); c.stroke();
    c.strokeStyle = "#f2b25a"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.92); c.quadraticCurveTo(0, -tl * 0.98, cfg.chestW * 0.3, -tl * 0.9); c.stroke();
    c.strokeStyle = "#d9893a"; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(cfg.chestW * 0.2, -tl * 0.88); c.quadraticCurveTo(cfg.chestW * 0.3, -tl * 0.64, cfg.chestW * 0.24, -tl * 0.44); c.stroke();
    /* Knöpfe */
    for (var bz = 0; bz < 3; bz++) {
      c.fillStyle = "#d9b45a"; c.strokeStyle = "#6b4b18"; c.lineWidth = 0.6;
      kreis(c, -cfg.chestW * 0.14 + bz * 0.5, -tl * (0.34 - bz * 0.14), 1.35); c.fill(); c.stroke();
    }
    /* Umhängetasche mit Herz */
    c.strokeStyle = "#5a3b28"; c.lineWidth = 2.6; c.lineCap = "butt";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.36, -tl * 0.86); c.lineTo(cfg.hipW * 0.42, -tl * 0.06); c.stroke();
    c.fillStyle = "#7a5136"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    rr(c, cfg.hipW * 0.1, -tl * 0.12, 9.6, 8.4, 2.0); c.fill(); c.stroke();
    c.fillStyle = "#f2c94c"; rr(c, cfg.hipW * 0.1 + 3.2, -tl * 0.12 + 3.0, 3.2, 2.4, 0.8); c.fill();
    c.fillStyle = "#d94a54";
    c.beginPath(); c.arc(cfg.hipW * 0.1 + 4.0, -tl * 0.12 + 3.4, 0.75, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(cfg.hipW * 0.1 + 5.6, -tl * 0.12 + 3.4, 0.75, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(cfg.hipW * 0.1 + 3.4, -tl * 0.12 + 3.2); c.lineTo(cfg.hipW * 0.1 + 4.8, -tl * 0.12 + 5.6); c.lineTo(cfg.hipW * 0.1 + 6.2, -tl * 0.12 + 3.2); c.closePath(); c.fill();
    c.restore();
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = "#b9b2a6"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.16, -r * 0.12, r * 0.9, Math.PI * 0.82, Math.PI * 1.74); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.8), farbton(haut, 1.15));
    /* runde Brille */
    c.strokeStyle = "#c9a24a"; c.lineWidth = 1.3;
    c.beginPath(); c.arc(r * 0.5, -r * 0.15, r * 0.27, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(r * 0.06, -r * 0.18, r * 0.23, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(r * 0.23, -r * 0.17); c.lineTo(r * 0.29, -r * 0.16); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.35); kreis(c, r * 0.42, -r * 0.22, r * 0.09); c.fill();
    kopfGesicht(c, r, haut, farbton(haut, 0.8), {
      face: h.phase === "werfen" ? "shout" : "guard", boese: false, iris: "#4a7fc0", braue: "#b0a89c", dickeBraue: 0.1,
      blick: 0.3, laecheln: h.phase !== "werfen", keineBrauen: false, keinMund: true
    });
    /* Schnurrbart */
    c.fillStyle = "#c4bcb0"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(r * 0.24, r * 0.42); c.quadraticCurveTo(r * 0.56, r * 0.3, r * 0.9, r * 0.44);
    c.quadraticCurveTo(r * 0.62, r * 0.62, r * 0.34, r * 0.56);
    c.quadraticCurveTo(r * 0.08, r * 0.62, -r * 0.12, r * 0.46);
    c.quadraticCurveTo(r * 0.08, r * 0.38, r * 0.24, r * 0.42); c.closePath(); c.fill(); c.stroke();
    /* Mund */
    if (h.phase === "werfen" && eins(h.wurf || 0) > 0.5) {
      c.fillStyle = "#3a1a1a"; c.beginPath(); c.ellipse(r * 0.56, r * 0.62, r * 0.2, r * 0.13, 0, 0, Math.PI * 2); c.fill();
    } else {
      c.strokeStyle = "#6b3a2c"; c.lineWidth = 1.2; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.34, r * 0.62); c.quadraticCurveTo(r * 0.54, r * 0.72, r * 0.74, r * 0.58); c.stroke();
    }
    /* Kinnbart */
    c.fillStyle = "#c4bcb0";
    c.beginPath(); c.moveTo(r * 0.2, r * 0.86); c.quadraticCurveTo(r * 0.5, r * 1.1, r * 0.82, r * 0.8);
    c.quadraticCurveTo(r * 0.66, r * 1.34, r * 0.4, r * 1.3); c.quadraticCurveTo(r * 0.16, r * 1.12, r * 0.2, r * 0.86); c.closePath(); c.fill(); c.stroke();
    /* breite Schirmmütze */
    c.fillStyle = "#2b4f55"; c.strokeStyle = STRICH; c.lineWidth = 1.2; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 1.0, -r * 0.56); c.quadraticCurveTo(-r * 0.98, -r * 1.26, -r * 0.1, -r * 1.3);
    c.quadraticCurveTo(r * 0.7, -r * 1.28, r * 0.9, -r * 0.72);
    c.lineTo(-r * 0.98, -r * 0.64); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#1d373c";
    c.beginPath(); c.moveTo(r * 0.4, -r * 0.72); c.quadraticCurveTo(r * 1.42, -r * 0.7, r * 1.74, -r * 0.46);
    c.quadraticCurveTo(r * 1.2, -r * 0.42, r * 0.44, -r * 0.52); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#d9b45a";
    rr(c, -r * 0.95, -r * 0.82, r * 1.82, r * 0.16, r * 0.05); c.fill(); c.stroke();
    c.fillStyle = "#e8c24a"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    kreis(c, r * 0.02, -r * 0.74, r * 0.13); c.fill(); c.stroke();
    c.fillStyle = "#5fb8b0";
    c.beginPath(); c.moveTo(-r * 0.2, -r * 1.24); c.quadraticCurveTo(r * 0.2, -r * 1.66, r * 0.5, -r * 1.42);
    c.quadraticCurveTo(r * 0.2, -r * 1.38, -r * 0.1, -r * 1.2); c.closePath(); c.fill(); c.stroke();
    c.restore();
    /* Geschenk und Naharm */
    var qh = h.phase === "werfen" ? eins(h.wurf || 0) : 0;
    var hWinkel = h.phase === "werfen" ? (qh < 0.5 ? lerp(-0.12, 0.35, qh / 0.5) : lerp(0.35, -0.08, temp((qh - 0.5) / 0.5))) : -0.12;
    if (h.phase !== "gehen" && !(h.phase === "werfen" && qh > 0.93)) zeichneGeschenkProp(c, rig.armN.end, hWinkel);
    zeichneArm(c, rig, "N", cfg, coat, haut, "bare", nearHand, 1.0, false);
    c.restore();
    c.restore();
  };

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

  function zeichneGegnerFigur(c, e, t, walk, zust) {
    if (e.typ === "dog") G.zeichneHund(c, e, t, walk);
    else if (e.typ === "gorilla") G.zeichneGorilla(c, e, t, walk, zust);
    else if (e.typ === "riese") G.zeichneRiese(c, e, t, walk, zust);
    else if (e.typ === "basketballer") G.zeichneBasketballer(c, e, t, walk, zust);
    else if (e.typ === "biker") G.zeichneBiker(c, e, t, walk, zust);
    else if (e.typ === "oma") G.zeichneOma(c, e, t, walk, zust);
    else if (e.typ === "maedchen") G.zeichneMaedchen(c, e, t, walk, zust);
    else if (e.typ === "zwerg") G.zeichneZwerg(c, e, t, walk, zust);
    else if (e.typ === "bauch") G.zeichneBauch(c, e, t, walk, zust);
    else if (e.typ === "koenig") G.zeichneKoenig(c, e, t, walk, zust);
    else if (e.typ === "karate") G.zeichneKarate(c, e, t, walk, zust);
    else if (e.typ === "meister") G.zeichneMeister(c, e, t, walk, zust);
    else if (e.typ === "opa") G.zeichneOpa(c, e, t, walk, zust);
    else if (e.typ === "boxer") G.zeichneBoxer(c, e, t, walk, zust);
    else if (e.typ === "bodybuilder") G.zeichneBodybuilder(c, e, t, walk, zust);
    else if (e.typ === "punk") G.zeichnePunk(c, e, t, walk, zust);
    else if (e.typ === "koch") G.zeichneKoch(c, e, t, walk, zust);
    else if (e.typ === "ninja") G.zeichneNinja(c, e, t, walk, zust);
    else if (e.typ === "anzug") G.zeichneAnzug(c, e, t, walk, zust);
    else if (e.typ === "tuersteher") G.zeichneTuersteher(c, e, t, walk, zust);
    else if (e.typ === "rollschuhe") G.zeichneRollschuhe(c, e, t, walk, zust);
    else if (e.typ === "zauberer") G.zeichneZauberer(c, e, t, walk, zust);
    else if (e.typ === "kellner") G.zeichneKellner(c, e, t, walk, zust);
    else G.zeichneSchlaeger(c, e, t, walk, zust);
  }

  function bossAura(c, e, x, t) {
    if (e.phase !== 2 || e.tot) return;
    c.save();
    var ar = 0.5 + 0.5 * Math.sin(t * 8);
    var ag = c.createRadialGradient(x, BODEN - e.hoehe * 0.5, 8, x, BODEN - e.hoehe * 0.5, e.hoehe * 0.85);
    ag.addColorStop(0, "rgba(255,92,60," + (0.26 + ar * 0.14).toFixed(3) + ")");
    ag.addColorStop(1, "rgba(255,92,60,0)");
    c.fillStyle = ag;
    c.fillRect(x - e.hoehe, BODEN - e.hoehe * 1.4, e.hoehe * 2, e.hoehe * 1.6);
    c.strokeStyle = "rgba(255,186,96," + (0.42 + ar * 0.3).toFixed(3) + ")";
    c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(x, BODEN - 2, e.breite * (0.72 + ar * 0.08), 8, 0, 0, Math.PI * 2); c.stroke();
    for (var s2 = 0; s2 < 4; s2++) {
      var ph2 = (t * 0.9 + s2 * 0.25) % 1;
      c.fillStyle = "rgba(255,200,110," + (0.7 * (1 - ph2)).toFixed(3) + ")";
      c.beginPath(); c.arc(x + Math.sin(s2 * 2.3 + t * 2) * e.breite * 0.5, BODEN - ph2 * e.hoehe * 1.05, 2.2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  G.zeichneGegner = function (c, e, x, t) {
    if (e.entfernt) return;
    var flugY = e.zustand === "flug" ? (e.flugY || 0) : 0;
    var schattenSk = Math.max(0.42, 1 - Math.abs(flugY) / 260);
    schatten(c, x, e.breite * 0.72 * schattenSk, 0);
    var zust = e.zustand;
    if (e.spezAktiv && (zust === "spezialVor" || zust === "spezial" || zust === "spezialNach")) {
      G.zeichneGegnerSpezial(c, e, x, t);
      return;
    }
    bossAura(c, e, x, t);
    c.save();
    c.translate(x, BODEN + flugY);
    c.scale(e.facing || 1, 1);
    if (e.tot) {
      c.globalAlpha = Math.max(0, 1 - e.totT / 0.72);
      c.rotate(-1.35);
      c.translate(-e.hoehe * 0.3, -e.hoehe * 0.12);
    } else if (zust === "flug") {
      var ft = Math.min(1, (e.flugT || 0) / 0.5);
      c.translate(0, -e.hoehe * 0.35);
      c.rotate(-(0.25 + ft * 1.15));
      c.translate(0, e.hoehe * 0.35);
    } else if (zust === "taumel") {
      c.translate(0, -e.hoehe * 0.2);
      c.rotate(Math.sin((e.zustandT || 0) * 15 + (e.x || 0) * 0.05) * 0.11);
      c.translate(0, e.hoehe * 0.2);
    } else if (e.hurtT > 0) {
      c.translate(0, -e.hoehe * 0.22);
      c.rotate(-0.11 * Math.min(1, e.hurtT / 0.24));
      c.translate(0, e.hoehe * 0.22);
    }
    var walk = gehtWert(e) ? Math.sin((e.lauf || 0) * 8) : 0;
    zeichneGegnerFigur(c, e, t, walk, zust);
    if (e.hurtT > 0) {
      c.save();
      c.globalAlpha = Math.min(0.5, e.hurtT * 1.8);
      c.strokeStyle = "#fff3d0"; c.lineWidth = 2.2; c.lineCap = "round";
      var hr = e.breite * 0.42;
      for (var hs = 0; hs < 5; hs++) {
        var ha = -2.2 + hs * 0.7;
        c.beginPath();
        c.moveTo(Math.cos(ha) * hr, -e.hoehe * 0.55 + Math.sin(ha) * hr);
        c.lineTo(Math.cos(ha) * (hr + 7), -e.hoehe * 0.55 + Math.sin(ha) * (hr + 7));
        c.stroke();
      }
      c.restore();
    }
    if (e.blockT > 0 && !e.tot) {
      c.save();
      var ba = Math.min(1, e.blockT / 0.28);
      c.globalAlpha = 0.58 * ba;
      c.strokeStyle = "#bfe9ff"; c.lineWidth = 3.4; c.lineCap = "round";
      c.beginPath(); c.arc(12, -e.hoehe * 0.52, e.breite * 0.52, -1.05, 1.05); c.stroke();
      c.globalAlpha = 0.28 * ba; c.lineWidth = 8;
      c.beginPath(); c.arc(12, -e.hoehe * 0.52, e.breite * 0.52, -0.9, 0.9); c.stroke();
      c.restore();
    }
    c.restore();
    if (zust === "taumel" && !e.tot) {
      c.save();
      var ty = BODEN - e.hoehe - 16 + flugY;
      for (var sti = 0; sti < 3; sti++) {
        var wa = t * 7 + sti * 2.094;
        var sx = x + Math.cos(wa) * 20, sy2 = ty + Math.sin(wa) * 5;
        c.globalAlpha = 0.75 + 0.25 * Math.sin(wa * 2);
        c.fillStyle = "#ffe14a"; c.strokeStyle = "rgba(10,12,16,0.6)"; c.lineWidth = 1;
        c.beginPath();
        for (var pz = 0; pz < 8; pz++) {
          var pa = wa + pz * Math.PI / 4, pr = pz % 2 ? 2.4 : 5.2;
          if (pz === 0) c.moveTo(sx + Math.cos(pa) * pr, sy2 + Math.sin(pa) * pr); else c.lineTo(sx + Math.cos(pa) * pr, sy2 + Math.sin(pa) * pr);
        }
        c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }
    hpBalken(c, e, x, BODEN - e.hoehe - 18 + flugY);
    if (zust === "ausholen" && !e.tot) {
      c.fillStyle = "#ffd34a";
      c.font = '900 22px "Arial Black", Impact, sans-serif';
      c.textAlign = "center";
      c.fillText("!", x, BODEN - e.hoehe - 28);
      c.textAlign = "left";
    }
  };

  /* --- fig-neu.js --- */
  /* Neue Gegnertypen: eigene Stile, Posen und Requisiten. */
  STILE.opa = {
    H: 100, bulk: 1.02, torsoLen: 27, headR: 8.7, legO: 21, legU: 20, neckLen: 3.6,
    hair: "#e6e4dc", pants: "#6b5f4e", pants2: "#4d4438", shirt: "#a58a68", shirt2: "#7c664c",
    shoe: "#6b4a36", shoe2: "#3d2a1e", shoeDetail: "#c9b696", stiefel: false, skin: "#e8c3a0"
  };
  STILE.boxer = {
    H: 114, bulk: 1.08, torsoLen: 28, headR: 8.3, legO: 22.5, legU: 21.5, armLen: 1.04,
    hair: "#2c211b", pants: "#f1ece0", pants2: "#cfc7b6", shirt: "#f1ece0",
    shoe: "#f1ece0", shoe2: "#c93030", shoeDetail: "#ffffff", stiefel: true, skin: "#b97a52"
  };
  STILE.bodybuilder = {
    H: 124, bulk: 1.5, torsoLen: 30, headR: 8.2, armLen: 1.05, neckLen: 5.2, legO: 22, legU: 21,
    hair: "#c79a4a", pants: "#2a3344", pants2: "#1a2230", shirt: "#e08a2e",
    shoe: "#2a2420", shoe2: "#15120f", shoeDetail: "#c9b696", stiefel: true, skin: "#d39a63"
  };
  STILE.punk = {
    H: 110, bulk: 0.92, torsoLen: 28, headR: 8.2, legO: 22.5, legU: 21.5,
    hair: "#3ad17a", pants: "#3d2b52", pants2: "#281c37", shirt: "#22242b",
    shoe: "#1b1a1f", shoe2: "#0d0c10", shoeDetail: "#f3eadf", stiefel: true, skin: "#d6b18c"
  };
  STILE.koch = {
    H: 116, bulk: 1.18, torsoLen: 28, headR: 8.6, legO: 21.5, legU: 20.5,
    hair: "#2c211b", pants: "#3a4048", pants2: "#252a30", shirt: "#f2efe6",
    shoe: "#1f1d1c", shoe2: "#111010", shoeDetail: "#f3eadf", stiefel: false, skin: "#e0b083"
  };
  STILE.ninja = {
    H: 112, bulk: 0.86, torsoLen: 28, headR: 8.2, legO: 22.5, legU: 21.5,
    hair: "#15162a", pants: "#2b2d52", pants2: "#1b1d38", shirt: "#2b2d52",
    shoe: "#1c1d30", shoe2: "#101120", shoeDetail: "#7f86b8", stiefel: true, skin: "#d6a273"
  };
  STILE.anzug = {
    H: 118, bulk: 1.0, torsoLen: 29, headR: 8.4, legO: 22.5, legU: 21.5,
    hair: "#2a2420", pants: "#2e4a6b", pants2: "#1e334c", shirt: "#f6f2e8",
    shoe: "#1c1a18", shoe2: "#0d0c0b", shoeDetail: "#8a7a66", stiefel: false, skin: "#e5bb96"
  };
  STILE.tuersteher = {
    H: 146, bulk: 1.55, torsoLen: 31, headR: 8.8, armLen: 1.06, legO: 23, legU: 22, neckLen: 5.4,
    hair: "#2a2420", pants: "#1f232b", pants2: "#12151b", shirt: "#1f232b",
    shoe: "#151518", shoe2: "#0b0b0d", shoeDetail: "#9aa1a8", stiefel: false, skin: "#c98b5e"
  };
  STILE.rollschuhe = {
    H: 108, bulk: 0.94, torsoLen: 27, headR: 8.4, legO: 21.5, legU: 20.5,
    hair: "#a05a2c", pants: "#f2c94c", pants2: "#d9a72e", shirt: "#20b8b0",
    shoe: "#f4f1e8", shoe2: "#20b8b0", shoeDetail: "#ffe066", stiefel: true, skin: "#e6bd9a"
  };
  STILE.zauberer = {
    H: 118, bulk: 0.98, torsoLen: 29, headR: 8.5, legO: 22, legU: 21,
    hair: "#d9d9e0", pants: "#2f2a4d", pants2: "#1e1a36", shirt: "#5a3d8f",
    shoe: "#1b1a24", shoe2: "#0d0c14", shoeDetail: "#e8c24a", stiefel: false, skin: "#e3b894",
    coat: "#5a3d8f", coat2: "#3f2a6b"
  };
  STILE.kellner = {
    H: 114, bulk: 0.96, torsoLen: 28, headR: 8.3, legO: 22.5, legU: 21.5,
    hair: "#2a1f1a", pants: "#22242b", pants2: "#14161b", shirt: "#f6f2e8",
    shoe: "#151518", shoe2: "#0b0b0d", shoeDetail: "#8a8a8a", stiefel: false, skin: "#e0b083"
  };
  var NEUE_TYPEN = {
    opa: 1, boxer: 1, bodybuilder: 1, punk: 1, koch: 1, ninja: 1,
    anzug: 1, tuersteher: 1, rollschuhe: 1, zauberer: 1, kellner: 1
  };
  for (var neuStilNr = 0; neuStilNr < 11; neuStilNr++) {
    var neuStilName = ["opa", "boxer", "bodybuilder", "punk", "koch", "ninja", "anzug", "tuersteher", "rollschuhe", "zauberer", "kellner"][neuStilNr];
    STILE[neuStilName].cfg = macheCfg(STILE[neuStilName]);
  }

  /* Requisiten der neuen Gegner */
  function zeichneGehstock(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = STRICH; c.lineWidth = 4.0;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(44, 0); c.stroke();
    c.beginPath(); c.moveTo(0, -0.6); c.quadraticCurveTo(-1.6, -5.6, -5.2, -5.0); c.quadraticCurveTo(-7.2, -4.4, -6.4, -2.4); c.stroke();
    c.strokeStyle = "#8a5a32"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(44, 0); c.stroke();
    c.beginPath(); c.moveTo(0, -0.6); c.quadraticCurveTo(-1.6, -5.6, -5.2, -5.0); c.quadraticCurveTo(-7.2, -4.4, -6.4, -2.4); c.stroke();
    c.strokeStyle = "rgba(255,235,200,0.35)"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(2, -0.9); c.lineTo(42, -0.9); c.stroke();
    c.strokeStyle = "#e8c24a"; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(8, -1.8); c.lineTo(8, 1.8); c.stroke();
    c.fillStyle = "#3a2a1e"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    rr(c, 43, -2.1, 4.6, 4.2, 1.8); c.fill(); c.stroke();
    c.restore();
  }

  function zeichneHantel(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.lineCap = "round";
    c.strokeStyle = STRICH; c.lineWidth = 4.4;
    c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke();
    c.strokeStyle = "#aeb8c2"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke();
    for (var seite = -1; seite <= 1; seite += 2) {
      var px = seite * 10.5;
      c.fillStyle = "#3a3f48"; c.strokeStyle = STRICH; c.lineWidth = 1.35;
      c.beginPath(); c.arc(px, 0, 6.4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#59616d";
      c.beginPath(); c.arc(px, 0, 4.7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1.0;
      c.beginPath(); c.arc(px, 0, 5.5, Math.PI * 1.05, Math.PI * 1.55); c.stroke();
      c.fillStyle = "#c8d0d8";
      c.beginPath(); c.arc(px, 0, 1.9, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  function zeichnePfanne(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.lineCap = "round";
    c.strokeStyle = STRICH; c.lineWidth = 4.6;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); c.stroke();
    c.strokeStyle = "#2a2c32"; c.lineWidth = 2.7;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); c.stroke();
    c.fillStyle = "#25282e"; c.strokeStyle = STRICH; c.lineWidth = 1.35;
    c.beginPath(); c.ellipse(21.5, -0.6, 10.8, 7.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#454b55";
    c.beginPath(); c.ellipse(21.5, -1.2, 8.7, 5.8, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1.0;
    c.beginPath(); c.ellipse(21.5, -1.7, 6.3, 3.8, 0, Math.PI * 1.05, Math.PI * 1.72); c.stroke();
    c.fillStyle = "#3a3f47";
    c.beginPath(); c.ellipse(12, -1.2, 2.1, 4.0, 0.2, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneKoffer(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.strokeStyle = STRICH; c.lineWidth = 2.8; c.lineCap = "round";
    c.beginPath(); c.arc(0, 0.6, 3.6, Math.PI, Math.PI * 2); c.stroke();
    c.strokeStyle = "#3a2a1b"; c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, 0.6, 3.6, Math.PI, Math.PI * 2); c.stroke();
    c.fillStyle = "#7a4a28"; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    rr(c, -9.4, 1.6, 18.8, 12.6, 2.6); c.fill(); c.stroke();
    c.fillStyle = "#5e371c";
    c.fillRect(-9.2, 5.4, 18.4, 1.5);
    c.fillStyle = "rgba(255,235,200,0.2)";
    c.fillRect(-7.8, 2.6, 15.6, 1.2);
    c.fillStyle = "#e8c24a"; c.strokeStyle = "#6b4b18"; c.lineWidth = 0.7;
    rr(c, -2.3, 4.0, 4.6, 3.4, 0.8); c.fill(); c.stroke();
    c.fillStyle = "#c9a04a";
    rr(c, -8.8, 2.2, 2.0, 2.0, 0.5); c.fill();
    rr(c, 6.8, 2.2, 2.0, 2.0, 0.5); c.fill();
    c.restore();
  }

  function zeichneZauberstab(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.lineCap = "round";
    c.strokeStyle = STRICH; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(21, 0); c.stroke();
    c.strokeStyle = "#25222e"; c.lineWidth = 2.0;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(21, 0); c.stroke();
    c.strokeStyle = "#e8c24a"; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(3.4, 0); c.stroke();
    c.beginPath(); c.arc(8, 0, 2.3, 0.3, 4.8); c.stroke();
    c.fillStyle = "#fff6d8"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.arc(23.4, 0, 3.2, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath(); c.arc(23.8, -0.4, 1.3, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function zeichneTablettProp(c, hand, winkel, s) {
    c.save();
    c.translate(hand.x, hand.y); c.rotate(winkel || 0); c.scale(s || 1, s || 1);
    c.fillStyle = "#aeb8c2"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath(); c.ellipse(5, -0.8, 16.0, 4.4, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#e2e8ec";
    c.beginPath(); c.ellipse(5, -1.4, 14.2, 3.6, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.6)"; c.lineWidth = 0.9;
    c.beginPath(); c.ellipse(5, -1.5, 11.5, 2.6, 0, Math.PI * 1.05, Math.PI * 1.75); c.stroke();
    c.save();
    c.translate(5, -2.0);
    c.fillStyle = "#cfd6dc"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
    c.beginPath(); c.arc(0, -1.6, 8.2, Math.PI, Math.PI * 2); c.lineTo(8.2, -0.8); c.lineTo(-8.2, -0.8); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.5)";
    c.beginPath(); c.ellipse(-2.8, -6.0, 2.2, 1.3, -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#e8c24a"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    c.beginPath(); c.arc(0, -10.2, 1.8, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
    c.restore();
  }

  function neuPropW(e, ruhe, vor, haupt, nach) {
    if (e._propW != null) return e._propW;
    var z = e.zustand || "gehen";
    if (z === "ausholen") {
      var w = eins((e.zustandT || 0) / (e.ausholen || 0.4));
      return w < 0.78 ? lerp(ruhe, vor, glatt(w / 0.78)) : lerp(vor, haupt, temp((w - 0.78) / 0.22));
    }
    if (z === "erholen") {
      var r = eins((e.zustandT || 0) / (e.erholen || 0.7));
      return r < 0.22 ? lerp(haupt, nach, glatt(r / 0.22)) : lerp(nach, ruhe, glatt((r - 0.22) / 0.78));
    }
    return ruhe;
  }

  function neueBasis(e, typ, style, t) {
    var cfg = style.cfg, sy = cfg.standY;
    var b = basisPose(style, t);
    var geht = gehtWert(e);
    var ph = (e.lauf || 0) * 8, st = geht ? Math.sin(ph) : 0, cp = geht ? Math.cos(ph) : 0;
    var o, sf = 0.82, lift = 4.4, hy0 = sy, lean = 0.05;
    var handN = [7, sy - 18], handF = [3, sy - 17], footN = [5, -3.2], footF = [-5, -3.2];
    if (typ === "opa") {
      sf = 0.55; lift = 2.4; hy0 = sy + 2.2; lean = 0.16;
      handN = [16, sy - 9]; handF = [3, sy - 16]; footN = [3, -3.2]; footF = [-4, -3.2];
    } else if (typ === "boxer") {
      sf = 0.78; lift = 3.0; hy0 = sy - 0.6; lean = 0.05;
      handN = [16, sy - 31]; handF = [12, sy - 28]; footN = [7, -3.2]; footF = [-7, -3.2];
    } else if (typ === "bodybuilder") {
      sf = 0.6; lift = 2.8; hy0 = sy + 1.2; lean = 0.10;
      handN = [18, sy - 15]; handF = [15, sy - 17]; footN = [9, -3.2]; footF = [-9, -3.2];
    } else if (typ === "punk") {
      sf = 1.0; lift = 4.4; hy0 = sy + 0.4; lean = 0.07;
      handN = [12, sy - 26]; handF = [1, sy - 17]; footN = [5, -3.2]; footF = [-6, -3.2];
    } else if (typ === "koch") {
      sf = 0.8; lift = 3.2; hy0 = sy + 1.0; lean = 0.08;
      handN = [14, sy - 20]; handF = [9, sy - 24]; footN = [5, -3.2]; footF = [-6, -3.2];
    } else if (typ === "ninja") {
      sf = 0.95; lift = 3.0; hy0 = sy + 1.2; lean = 0.14;
      handN = [12, sy - 25]; handF = [4, sy - 22]; footN = [7, -3.2]; footF = [-7, -3.2];
    } else if (typ === "anzug") {
      sf = 0.78; lift = 3.0; hy0 = sy + 0.4; lean = e.wut ? 0.10 : 0.03;
      handN = [14, sy - 18]; handF = e.wut ? [11, sy - 28] : [4, sy - 20]; footN = [4, -3.2]; footF = [-5, -3.2];
    } else if (typ === "tuersteher") {
      sf = 0.58; lift = 2.6; hy0 = sy + 1.2; lean = 0.05;
      handN = [17, sy - 15]; handF = [12, sy - 18]; footN = [11, -3.2]; footF = [-11, -3.2];
    } else if (typ === "rollschuhe") {
      sf = 0.82; lift = 1.6; hy0 = sy + 2.4; lean = 0.12;
      handN = [17, sy - 23]; handF = [2, sy - 21]; footN = [6, -3.2]; footF = [-7, -3.2];
    } else if (typ === "zauberer") {
      sf = 0.8; lift = 3.0; hy0 = sy + 0.4; lean = 0.03;
      handN = [15, sy - 23]; handF = [8, sy - 27]; footN = [4, -3.2]; footF = [-5, -3.2];
    } else if (typ === "kellner") {
      sf = 0.88; lift = 3.0; hy0 = sy + 0.4; lean = 0.03;
      handN = [16, sy - 22]; handF = [1, sy - 18]; footN = [4, -3.2]; footF = [-4, -3.2];
    }
    var atem = Math.sin(t * 2.5 + (e.x || 0) * 0.013), wip = Math.sin(t * 5.6 + (e.x || 0) * 0.019);
    var dHx = 0, dHy = 0, dHead = 0, dHnX = 0, dHnY = 0, dHfX = 0, dHfY = 0;
    if (!geht && !e.tot && e.hurtT <= 0) {
      dHy = atem * 0.35;
      if (typ === "opa") { dHnY = wip * 1.1; dHead = Math.sin(t * 2.0) * 0.04; dHx = Math.sin(t * 1.3) * 0.5; }
      else if (typ === "boxer") { var bo = Math.sin(t * 6.4); dHy = Math.abs(bo) * 1.7; dHnY = -Math.max(0, bo) * 2.6; dHfY = -Math.max(0, -bo) * 2.4; dHead = -Math.abs(bo) * 0.03; }
      else if (typ === "bodybuilder") { var fl = 0.5 + 0.5 * Math.sin(t * 2.6); dHnY = -fl * 10; dHfY = -(1 - fl) * 9; dHnX = fl * 1.8; dHfX = (1 - fl) * 1.8; dHy = atem * 0.5; dHead = (fl - 0.5) * -0.04; }
      else if (typ === "punk") { dHead = Math.sin(t * 6.2) * 0.07; dHnY = wip * 1.5; dHy = Math.abs(wip) * 0.9; }
      else if (typ === "koch") { dHnY = -Math.abs(Math.sin(t * 4.4)) * 3.0; dHnX = Math.sin(t * 4.4) * 1.6; dHy = -Math.abs(Math.sin(t * 2.2)) * 0.8 + 0.4; dHead = Math.sin(t * 1.8) * 0.035; }
      else if (typ === "ninja") { dHx = Math.sin(t * 1.9) * 1.6; dHnY = Math.sin(t * 3.1) * 1.4; dHfY = Math.sin(t * 3.3 + 1) * 1.6; dHead = Math.sin(t * 2.2) * 0.045; }
      else if (typ === "anzug") { if (!e.wut) { dHfX = 2 + Math.sin(t * 2.8) * 1.7; dHfY = 2 - Math.abs(Math.sin(t * 2.8)) * 2.2; dHead = Math.sin(t * 1.4) * 0.03; } else { dHnY = wip * 1.4; dHx = wip * 0.8; } }
      else if (typ === "tuersteher") { dHy = atem * 0.5; dHx = Math.sin(t * 1.5) * 0.8; dHnX = -atem * 1.6; dHfX = atem * 1.4; dHnY = atem * 0.9; dHead = Math.sin(t * 1.2) * 0.035; }
      else if (typ === "rollschuhe") { var rl = Math.sin(t * 2.6); dHx = rl * 2.4; dHy = Math.abs(rl) * 1.3 - 0.4; dHnY = rl * 1.8; dHfY = -rl * 1.4; dHead = rl * 0.03; }
      else if (typ === "zauberer") { dHfX = Math.cos(t * 3.8) * 2.6; dHfY = Math.sin(t * 3.8) * 2.2; dHnY = Math.sin(t * 3.1 + 1) * 1.3; dHead = Math.sin(t * 2.0) * 0.035; }
      else if (typ === "kellner") { dHx = Math.sin(t * 2.3) * 0.8; dHnY = Math.sin(t * 4.6) * 1.0; dHnX = Math.sin(t * 2.3) * 1.2; dHfY = Math.sin(t * 2.3 + 0.8) * 1.0; dHead = Math.sin(t * 1.6) * 0.03; }
    }
    o = {
      hx: dHx, hy: hy0 + Math.abs(st) * (typ === "boxer" ? 1.3 : 0.9) + dHy, lean: lean, head: dHead, shift: 0,
      handN: [handN[0] + st * 1.2 + dHnX, handN[1] + Math.abs(st) * 0.4 + dHnY],
      handF: [handF[0] - st * 1.2 + dHfX, handF[1] + Math.abs(st) * 0.4 + dHfY],
      footN: [footN[0] + st * 9 * sf, -3.2 - Math.max(0, cp) * lift * sf],
      footF: [footF[0] - st * 9 * sf, -3.2 - Math.max(0, -cp) * lift * sf],
      footNA: 0.1 * Math.max(0, cp) * sf, footFA: 0.1 * Math.max(0, -cp) * sf,
      bendNear: 1, bendFar: 1, handNOffen: 0, handFOffen: 0
    };
    if (typ === "zauberer") o.handFOffen = 1;
    if (typ === "bodybuilder") o.bendFar = -1;
    if (typ === "koch" || typ === "tuersteher") o.hy = hy0 + Math.abs(st) * 1.3 - 0.4;
    return poseMit(b, o);
  }

  function neuAngriff(typ, cfg, base, ci, e) {
    var sy = cfg.standY;
    function P(o) { return poseMit(base, o); }
    if (typ === "opa") {
      return {
        windup: P({ hx: -1, hy: sy + 1.5, lean: -0.12, head: -0.03, handN: [-1, sy - 35], handF: [12, sy - 25], footN: [3, -3.2], footF: [-4, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: 0.27, head: 0.03, handN: [36, sy - 21], handF: [5, sy - 22], footN: [8, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 2.4, hy: sy + 2, lean: 0.33, head: 0.02, handN: [30, sy - 8], handF: [4, sy - 19], footN: [8, -3.2], footF: [-7, -3.2] })
      };
    }
    if (typ === "boxer") {
      if (ci === 1) {
        return {
          windup: P({ hx: -1.5, hy: sy + 1.2, lean: -0.12, head: -0.03, handF: [-1, sy - 29], handN: [16, sy - 30], footN: [7, -3.2], footF: [-7, -3.2] }),
          strike: P({ hx: 3.2, hy: sy + 0.6, lean: 0.28, head: 0.04, handF: [38, sy - 28], handN: [8, sy - 28], footN: [10, -3.2], footF: [-7, -3.2] }),
          follow: P({ hx: 2.6, hy: sy + 1.2, lean: 0.20, head: 0.02, handF: [30, sy - 14], handN: [10, sy - 27], footN: [10, -3.2], footF: [-7, -3.2] })
        };
      }
      if (ci === 2) {
        return {
          windup: P({ hx: -1, hy: sy + 4.5, lean: -0.14, head: -0.04, handN: [8, sy - 14], handF: [14, sy - 27], footN: [6, -3.2], footF: [-7, -3.2] }),
          strike: P({ hx: 2.5, hy: sy - 1.5, lean: 0.18, head: 0.05, handN: [35, sy - 38], handF: [10, sy - 29], footN: [9, -3.2], footF: [-7, -3.2] }),
          follow: P({ hx: 2, hy: sy, lean: 0.10, handN: [30, sy - 31], handF: [11, sy - 28], footN: [9, -3.2], footF: [-7, -3.2] })
        };
      }
      return {
        windup: P({ hx: -0.5, hy: sy + 1.2, lean: 0.02, handN: [12, sy - 30], handF: [13, sy - 28], footN: [7, -3.2], footF: [-7, -3.2] }),
        strike: P({ hx: 2.4, hy: sy + 0.6, lean: 0.16, head: 0.02, handN: [40, sy - 28], handF: [12, sy - 29], footN: [9, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 1.6, hy: sy + 1, lean: 0.10, handN: [33, sy - 28], handF: [12, sy - 29], footN: [9, -3.2], footF: [-7, -3.2] })
      };
    }
    if (typ === "bodybuilder") {
      return {
        windup: P({ hx: -1.5, hy: sy + 1, lean: -0.16, head: -0.04, handN: [-1, sy - 48], handF: [-2, sy - 34], footN: [9, -3.2], footF: [-9, -3.2], bendNear: -1, bendFar: -1 }),
        strike: P({ hx: 3.5, hy: sy + 3, lean: 0.34, head: 0.05, handN: [39, sy - 21], handF: [30, sy - 20], footN: [11, -3.2], footF: [-10, -3.2] }),
        follow: P({ hx: 3, hy: sy + 6, lean: 0.42, head: 0.04, handN: [33, sy - 2], handF: [25, sy - 3], footN: [11, -3.2], footF: [-10, -3.2] })
      };
    }
    if (typ === "punk") {
      if (ci === 1) {
        return {
          windup: P({ hx: -1, hy: sy + 2, lean: 0.08, handN: [14, sy - 26], handF: [6, sy - 20], footN: [5, -3.2], footF: [-4, -6] }),
          strike: P({ hx: 3, hy: sy + 1, lean: -0.06, head: 0.02, handN: [16, sy - 22], handF: [-4, sy - 24], footN: [7, -3.2], footF: [44, sy - 34] }),
          follow: P({ hx: 2, hy: sy + 1.5, lean: 0.04, handN: [12, sy - 22], handF: [0, sy - 19], footN: [7, -3.2], footF: [35, sy - 18] })
        };
      }
      if (ci === 2) {
        return {
          windup: P({ hx: -1.5, hy: sy + 2, lean: -0.12, handF: [-2, sy - 27], handN: [13, sy - 27], footN: [5, -3.2], footF: [-5, -3.2] }),
          strike: P({ hx: 3.5, hy: sy + 1.5, lean: 0.30, head: 0.05, handF: [40, sy - 25], handN: [8, sy - 22], footN: [10, -3.2], footF: [-8, -3.2] }),
          follow: P({ hx: 2.8, hy: sy + 2, lean: 0.24, handF: [32, sy - 15], handN: [8, sy - 22], footN: [10, -3.2], footF: [-8, -3.2] })
        };
      }
      return {
        windup: P({ hx: -1, hy: sy + 2, lean: -0.08, handN: [12, sy - 28], handF: [2, sy - 18], footN: [4, -7], footF: [-5, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: 0.12, head: 0.03, handN: [8, sy - 20], handF: [-6, sy - 12], footN: [44, sy - 30], footF: [-7, -3.2] }),
        follow: P({ hx: 2, hy: sy + 1.5, lean: 0.05, handN: [11, sy - 23], handF: [-2, sy - 14], footN: [35, sy - 16], footF: [-7, -3.2] })
      };
    }
    if (typ === "koch") {
      return {
        windup: P({ hx: -1.5, hy: sy + 1.5, lean: -0.13, head: -0.03, handN: [-2, sy - 39], handF: [11, sy - 26], footN: [5, -3.2], footF: [-6, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: 0.27, head: 0.04, handN: [38, sy - 24], handF: [8, sy - 28], footN: [9, -3.2], footF: [-8, -3.2] }),
        follow: P({ hx: 2.5, hy: sy + 2, lean: 0.33, head: 0.02, handN: [31, sy - 9], handF: [5, sy - 22], footN: [9, -3.2], footF: [-8, -3.2] })
      };
    }
    if (typ === "ninja") {
      if (ci === 1) {
        return {
          windup: P({ hx: -1, hy: sy + 2, lean: 0.06, handN: [12, sy - 24], handF: [4, sy - 22], footF: [-4, -6], footN: [5, -3.2] }),
          strike: P({ hx: 2.5, hy: sy + 1, lean: 0.10, head: 0.03, handN: [9, sy - 22], handF: [2, sy - 18], footF: [44, sy - 34], footN: [7, -3.2] }),
          follow: P({ hx: 2, hy: sy + 1.5, lean: 0.06, handN: [10, sy - 22], handF: [3, sy - 19], footF: [35, sy - 18], footN: [7, -3.2] })
        };
      }
      if (ci === 2) {
        return {
          windup: P({ hx: -1, hy: sy + 1.5, lean: 0.08, handN: [-1, sy - 24], handF: [-3, sy - 26], handNOffen: 1, handFOffen: 1, footN: [6, -3.2], footF: [-6, -3.2] }),
          strike: P({ hx: 3.2, hy: sy + 0.8, lean: 0.23, head: 0.03, handN: [30, sy - 29], handF: [38, sy - 24], handNOffen: 1, handFOffen: 1, footN: [9, -3.2], footF: [-8, -3.2] }),
          follow: P({ hx: 2.4, hy: sy + 1.2, lean: 0.16, handN: [25, sy - 26], handF: [32, sy - 22], handNOffen: 1, handFOffen: 1, footN: [9, -3.2], footF: [-8, -3.2] })
        };
      }
      return {
        windup: P({ hx: -0.5, hy: sy + 1.2, lean: 0.10, handN: [-1, sy - 25], handF: [9, sy - 24], handNOffen: 1, footN: [5, -3.2], footF: [-5, -3.2] }),
        strike: P({ hx: 3, hy: sy + 0.5, lean: 0.24, head: 0.03, handN: [39, sy - 27], handF: [5, sy - 23], handNOffen: 1, footN: [8, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 2.4, hy: sy + 1, lean: 0.17, handN: [33, sy - 26], handF: [5, sy - 23], handNOffen: 1, footN: [8, -3.2], footF: [-7, -3.2] })
      };
    }
    if (typ === "anzug") {
      var wl = e && e.wut ? 0.30 : 0.21;
      return {
        windup: P({ hx: -1.5, hy: sy + 1, lean: e && e.wut ? -0.16 : -0.10, head: -0.03, handN: [-3, sy - 34], handF: [12, sy - 23], footN: [4, -3.2], footF: [-5, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: wl, head: 0.03, handN: [36, sy - 23], handF: [7, sy - 24], footN: [8, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 2.3, hy: sy + 1.5, lean: wl + 0.05, head: 0.02, handN: [31, sy - 10], handF: [5, sy - 21], footN: [8, -3.2], footF: [-7, -3.2] })
      };
    }
    if (typ === "tuersteher") {
      return {
        windup: P({ hx: -2, hy: sy + 2, lean: -0.16, head: -0.04, handN: [-2, sy - 40], handF: [12, sy - 24], footN: [10, -3.2], footF: [-10, -3.2] }),
        strike: P({ hx: 4, hy: sy + 3, lean: 0.30, head: 0.04, handN: [41, sy - 22], handF: [7, sy - 24], footN: [12, -3.2], footF: [-11, -3.2] }),
        follow: P({ hx: 3.4, hy: sy + 4, lean: 0.37, handN: [33, sy - 7], handF: [5, sy - 20], footN: [12, -3.2], footF: [-11, -3.2] })
      };
    }
    if (typ === "rollschuhe") {
      if (ci === 1) {
        return {
          windup: P({ hx: -1, hy: sy + 2, lean: 0.06, handN: [10, sy - 26], handF: [12, sy - 28], footF: [-4, -6], footN: [5, -3.2] }),
          strike: P({ hx: 3, hy: sy + 1, lean: 0.14, head: 0.03, handN: [8, sy - 24], handF: [20, sy - 30], footF: [43, sy - 34], footN: [7, -3.2] }),
          follow: P({ hx: 2, hy: sy + 1.5, lean: 0.08, handN: [9, sy - 23], handF: [13, sy - 26], footF: [34, sy - 19], footN: [7, -3.2] })
        };
      }
      return {
        windup: P({ hx: -1, hy: sy + 2, lean: -0.10, handN: [16, sy - 27], handF: [2, sy - 22], footN: [4, -6.5], footF: [-6, -3.2] }),
        strike: P({ hx: 3, hy: sy + 1, lean: -0.06, head: 0.03, handN: [20, sy - 29], handF: [-6, sy - 18], footN: [43, sy - 29], footF: [-7, -3.2] }),
        follow: P({ hx: 2, hy: sy + 1.5, lean: 0.02, handN: [14, sy - 25], handF: [-2, sy - 19], footN: [34, sy - 16], footF: [-7, -3.2] })
      };
    }
    if (typ === "zauberer") {
      return {
        windup: P({ hx: -1, hy: sy + 1, lean: -0.10, head: -0.03, handN: [0, sy - 40], handF: [12, sy - 29], footN: [5, -3.2], footF: [-5, -3.2] }),
        strike: P({ hx: 2.5, hy: sy + 1, lean: 0.20, head: 0.03, handN: [39, sy - 26], handF: [8, sy - 29], footN: [8, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 2, hy: sy + 1.5, lean: 0.15, head: 0.02, handN: [33, sy - 19], handF: [7, sy - 26], footN: [8, -3.2], footF: [-7, -3.2] })
      };
    }
    if (typ === "kellner") {
      if (ci === 1) {
        return {
          windup: P({ hx: -1, hy: sy + 1, lean: 0.02, handF: [-1, sy - 28], handN: [16, sy - 25], footN: [4, -3.2], footF: [-5, -3.2] }),
          strike: P({ hx: 2.6, hy: sy + 0.8, lean: 0.18, head: 0.03, handF: [39, sy - 27], handN: [10, sy - 24], footN: [8, -3.2], footF: [-7, -3.2] }),
          follow: P({ hx: 2, hy: sy + 1.2, lean: 0.11, handF: [33, sy - 25], handN: [9, sy - 23], footN: [8, -3.2], footF: [-7, -3.2] })
        };
      }
      return {
        windup: P({ hx: -1, hy: sy + 1, lean: -0.09, head: -0.03, handN: [-2, sy - 36], handF: [8, sy - 22], footN: [4, -3.2], footF: [-5, -3.2] }),
        strike: P({ hx: 2.8, hy: sy + 1, lean: 0.22, head: 0.03, handN: [37, sy - 24], handF: [6, sy - 22], footN: [8, -3.2], footF: [-7, -3.2] }),
        follow: P({ hx: 2.2, hy: sy + 1.5, lean: 0.27, handN: [31, sy - 11], handF: [5, sy - 20], footN: [8, -3.2], footF: [-7, -3.2] })
      };
    }
    return null;
  }

  var NEU_AUSHOLEN = {
    opa: 0.48, boxer: 0.24, bodybuilder: 0.58, punk: 0.24, koch: 0.38, ninja: 0.22,
    anzug: 0.34, tuersteher: 0.56, rollschuhe: 0.22, zauberer: 0.38, kellner: 0.3
  };

  function poseNeuerGegner(e, typ, t) {
    var style = STILE[typ], cfg = style.cfg, sy = cfg.standY;
    var base = neueBasis(e, typ, style, t);
    var z = e.zustand || "gehen";
    var pose = base;
    if (z === "ausholen") {
      var ang = neuAngriff(typ, cfg, base, e.comboIdx || 0, e);
      var w = eins((e.zustandT || 0) / (e.ausholen || NEU_AUSHOLEN[typ] || 0.4));
      if (ang) {
        if (w < 0.78) pose = poseMisch(base, ang.windup, glatt(w / 0.78));
        else pose = poseMisch(ang.windup, ang.strike, temp((w - 0.78) / 0.22));
      }
    } else if (z === "erholen") {
      var ang2 = neuAngriff(typ, cfg, base, e.comboIdx || 0, e);
      var r = eins((e.zustandT || 0) / (e.erholen || 0.7));
      if (ang2) {
        if (r < 0.16) pose = poseMisch(ang2.strike, ang2.follow, glatt(r / 0.16));
        else pose = poseMisch(ang2.follow, base, glatt((r - 0.16) / 0.84));
      }
    } else if (z === "ausweichen") {
      var aw = eins((e.zustandT || 0) / 0.32), hop = Math.sin(aw * Math.PI);
      pose = poseMit(base, {
        shift: -8 * hop, hy: base.hy - 13 * hop, lean: base.lean - 0.26 * hop, head: -0.08 * hop,
        handN: [lerp(base.handN[0], 8, hop), lerp(base.handN[1], sy - 30, hop)],
        handF: [lerp(base.handF[0], 1, hop), lerp(base.handF[1], sy - 27, hop)],
        footN: [lerp(base.footN[0], 8, hop), lerp(base.footN[1], -9, hop)],
        footF: [lerp(base.footF[0], -8, hop), lerp(base.footF[1], -8, hop)]
      });
    }
    if (e.tot) {
      pose = poseMisch(pose, poseMit(base, {
        lean: 0.12, head: 0.18, handN: [11, sy - 26], handF: [0, sy - 22],
        footN: [base.footN[0] + 2, -3.2], footF: [base.footF[0] - 2, -3.2]
      }), 0.8);
    } else if (e.hurtT > 0) {
      var fr = eins(e.hurtT / 0.24);
      var hp = poseMit(base, {
        hy: sy + 1.5 * fr, lean: base.lean - 0.32 * fr, head: -0.18 * fr,
        handN: [lerp(base.handN[0], 15, fr), lerp(base.handN[1], sy - 27, fr)],
        handF: [lerp(base.handF[0], 4, fr), lerp(base.handF[1], sy - 23, fr)],
        footN: [base.footN[0] + 2 * fr, -3.2], footF: [base.footF[0] - 3 * fr, -3.2]
      });
      pose = poseMisch(base, hp, glatt(fr));
    }
    if (!e.tot && e.hurtT <= 0 && z !== "ausholen" && z !== "erholen" && z !== "ausweichen") pose = base;
    return pose;
  }

  function neuKaromuster(c, rig, farbe) {
    c.save(); c.strokeStyle = farbe; c.lineWidth = 0.85; c.globalAlpha = 0.4; c.lineCap = "round";
    for (var s = 0; s < 2; s++) {
      var leg = s === 0 ? rig.legF : rig.legN;
      var teile = [[leg.start, leg.joint], [leg.joint, leg.end]];
      for (var g = 0; g < 2; g++) {
        var a = teile[g][0], b = teile[g][1];
        var dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / l, ny = dx / l;
        for (var q = 0.28; q < 0.92; q += 0.28) {
          var mx = lerp(a.x, b.x, q), my = lerp(a.y, b.y, q), hw = 4.6;
          c.beginPath(); c.moveTo(mx - nx * hw, my - ny * hw); c.lineTo(mx + nx * hw, my + ny * hw); c.stroke();
          c.beginPath(); c.moveTo(mx - dx / l * 2.4, my - dy / l * 2.4); c.lineTo(mx + dx / l * 2.4, my + dy / l * 2.4); c.stroke();
        }
      }
    }
    c.restore();
  }

  G.zeichneOpa = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "opa", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e8c3a0", farbe = e.farbe || "#a58a68";
    style.skin = haut;
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    var farVorn = rig.armF.end.x > 14;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbton(farbe, 0.82), farbton(haut, 0.84), "bare", farHand, 0.9, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    neuKaromuster(c, rig, "#d9c7a8");
    /* Cardigan-Rumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbton(farbe, 0.72));
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* Hemdkragen */
    c.fillStyle = "#f1eadc"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -tl * 0.96); c.lineTo(0, -tl * 0.62); c.lineTo(cfg.chestW * 0.26, -tl * 0.96); c.lineTo(cfg.chestW * 0.14, -tl * 0.84); c.lineTo(0, -tl * 0.74); c.lineTo(-cfg.chestW * 0.16, -tl * 0.84); c.closePath(); c.fill(); c.stroke();
    /* Strickjacke: Kante, Knöpfe, Taschen, Rippenbündchen */
    c.strokeStyle = farbton(farbe, 0.58); c.lineWidth = 1.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, -tl * 0.66); c.lineTo(0.8, 0); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.18); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.34, -tl * 0.62); c.quadraticCurveTo(-cfg.hipW * 0.4, -tl * 0.3, -cfg.hipW * 0.32, -tl * 0.08);
    c.moveTo(cfg.chestW * 0.34, -tl * 0.62); c.quadraticCurveTo(cfg.hipW * 0.4, -tl * 0.3, cfg.hipW * 0.32, -tl * 0.08); c.stroke();
    for (var kn = 0; kn < 3; kn++) {
      c.fillStyle = "#5a3f2b"; c.strokeStyle = STRICH; c.lineWidth = 0.6;
      kreis(c, 1.6, -tl * (0.48 - kn * 0.16), 1.35); c.fill(); c.stroke();
    }
    c.strokeStyle = rgba("#000000", 0.26); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.hipW * 0.42, -tl * 0.18); c.lineTo(-cfg.hipW * 0.08, -tl * 0.18);
    c.moveTo(cfg.hipW * 0.08, -tl * 0.18); c.lineTo(cfg.hipW * 0.42, -tl * 0.18); c.stroke();
    c.strokeStyle = farbton(farbe, 0.62); c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-cfg.hipW * 0.58, -1.5); c.quadraticCurveTo(0, 0.8, cfg.hipW * 0.58, -1.5); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbton(farbe, 0.82), farbton(haut, 0.84), "bare", farHand, 0.9, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf: weißes Haar, Brille, Schnurrbart, Schirmmütze */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = "#e9e7e0"; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.3, -r * 0.05, r * 0.86, Math.PI * 0.72, Math.PI * 1.66); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-r * 0.86, r * 0.18, r * 0.2, r * 0.34, 0.15, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.76), farbton(haut, 1.14));
    /* große Nase */
    c.fillStyle = farbton(haut, 0.93); c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.ellipse(r * 0.96, r * 0.26, r * 0.28, r * 0.24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "opa"), boese: true, iris: "#5a6a7a", braue: "#efede6", dickeBraue: 0.2, blick: 0.3, keinMund: true, brille: true
    });
    /* buschiger Schnurrbart */
    c.fillStyle = "#efede6"; c.strokeStyle = STRICH; c.lineWidth = 0.95; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(r * 0.2, r * 0.48); c.quadraticCurveTo(r * 0.55, r * 0.34, r * 0.92, r * 0.48);
    c.quadraticCurveTo(r * 0.76, r * 0.72, r * 0.42, r * 0.64);
    c.quadraticCurveTo(r * 0.12, r * 0.82, -r * 0.14, r * 0.56);
    c.quadraticCurveTo(r * 0.06, r * 0.52, r * 0.2, r * 0.48); c.closePath(); c.fill(); c.stroke();
    if (gegnerGesicht(e, "opa") === "strike" || gegnerGesicht(e, "opa") === "hurt") {
      c.fillStyle = "#3a1a18"; c.beginPath(); c.ellipse(r * 0.58, r * 0.72, r * 0.18, r * 0.13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    /* Falten */
    c.strokeStyle = rgba("#8a5a42", 0.42); c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(r * 0.12, -r * 0.5); c.quadraticCurveTo(r * 0.45, -r * 0.58, r * 0.78, -r * 0.46);
    c.moveTo(r * 0.24, r * 0.16); c.lineTo(r * 0.42, r * 0.22); c.stroke();
    /* Schirmmütze */
    c.fillStyle = "#6b5a42"; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath();
    c.moveTo(-r * 0.98, -r * 0.46); c.quadraticCurveTo(-r * 0.9, -r * 1.36, r * 0.05, -r * 1.32);
    c.quadraticCurveTo(r * 0.75, -r * 1.24, r * 0.9, -r * 0.56);
    c.quadraticCurveTo(r * 0.2, -r * 0.82, -r * 0.98, -r * 0.46); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#55462f";
    c.beginPath(); c.moveTo(-r * 0.96, -r * 0.48); c.quadraticCurveTo(0, -r * 0.84, r * 0.92, -r * 0.54);
    c.lineTo(r * 0.86, -r * 0.36); c.quadraticCurveTo(0, -r * 0.64, -r * 0.94, -r * 0.3); c.closePath(); c.fill();
    c.fillStyle = "#4b3d29"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(r * 0.5, -r * 0.62); c.quadraticCurveTo(r * 1.55, -r * 0.6, r * 1.9, -r * 0.36);
    c.quadraticCurveTo(r * 1.3, -r * 0.38, r * 0.52, -r * 0.42); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#8a7454"; kreis(c, 0, -r * 1.27, r * 0.11); c.fill();
    c.restore();
    /* Arm mit Gehstock */
    zeichneArm(c, rig, "N", cfg, farbe, farbton(haut, 0.86), "bare", nearHand, 0.92, false);
    if (!e._propWeg) zeichneGehstock(c, rig.armN.end, neuPropW(e, 1.32, -0.95, 0.55, 0.98), 1.0);
    c.restore();
  };

  G.zeichneBoxer = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "boxer", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#b97a52", farbe = e.farbe || "#d43b3b";
    style.skin = haut;
    var farHand = { haupt: farbton(farbe, 0.8), schatten: "#7e1a22", detail: "#f6edda" };
    var nearHand = { haupt: farbe, schatten: "#8f1f28", detail: "#f6edda" };
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, haut, haut, "box", farHand, 1.06, true);
    zeichneBein(c, rig, "F", cfg, style, farbton(haut, 0.82), farbton(haut, 0.78), "shoe");
    zeichneBein(c, rig, "N", cfg, style, haut, haut, "shoe");
    /* weiße Boxhose mit rotem Bund */
    zeichneShortsUeber(c, rig, cfg, style.pants, "#c93030", style.pants2);
    /* nackter Oberkörper */
    zeichneRumpfFarbe(c, rig, cfg, haut, farbton(haut, 0.8));
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    c.strokeStyle = rgba(farbton(haut, 0.62), 0.75); c.lineWidth = 1.1; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.34, -tl * 0.62); c.quadraticCurveTo(-cfg.chestW * 0.15, -tl * 0.5, -1, -tl * 0.62);
    c.quadraticCurveTo(cfg.chestW * 0.18, -tl * 0.5, cfg.chestW * 0.35, -tl * 0.62); c.stroke();
    c.beginPath(); c.moveTo(0, -tl * 0.5); c.lineTo(0, -tl * 0.24); c.stroke();
    c.beginPath(); c.moveTo(-cfg.waistW * 0.28, -tl * 0.24); c.quadraticCurveTo(0, -tl * 0.18, cfg.waistW * 0.28, -tl * 0.24);
    c.moveTo(-cfg.waistW * 0.24, -tl * 0.1); c.quadraticCurveTo(0, -tl * 0.05, cfg.waistW * 0.24, -tl * 0.1); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.14);
    c.beginPath(); c.ellipse(-cfg.chestW * 0.22, -tl * 0.7, cfg.chestW * 0.18, tl * 0.12, -0.2, 0, Math.PI * 2); c.fill();
    c.restore();
    /* Bauchtattoo? kleines Pflaster auf der Schulter */
    if (farVorn) zeichneArm(c, rig, "F", cfg, haut, haut, "box", farHand, 1.06, true);
    zeichneHals(c, rig, cfg, haut);
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.16, -r * 0.18, r * 0.9, Math.PI * 0.84, Math.PI * 1.78); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-r * 0.74, -r * 0.46); c.quadraticCurveTo(-r * 0.1, -r * 1.1, r * 0.66, -r * 0.66);
    c.quadraticCurveTo(r * 0.2, -r * 0.86, -r * 0.74, -r * 0.46); c.closePath(); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.74), farbton(haut, 1.12));
    /* Plattgedrückte Boxernase */
    c.fillStyle = farbton(haut, 0.9); c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.ellipse(r * 0.94, r * 0.24, r * 0.24, r * 0.2, 0.1, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfGesicht(c, r, haut, farbton(haut, 0.74), {
      face: gegnerGesicht(e, "boxer"), boese: true, iris: "#3a2a1e", braue: style.hair, dickeBraue: 0.18, blick: 0.34, keinMund: true
    });
    var bs = gegnerGesicht(e, "boxer");
    if (bs === "strike" || bs === "hurt" || bs === "windup") {
      c.fillStyle = "#3a1718"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
      c.beginPath(); c.ellipse(r * 0.58, r * 0.5, r * 0.26, r * 0.17, -0.05, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#f1ece0";
      rr(c, r * 0.34, r * 0.4, r * 0.5, r * 0.15, r * 0.06); c.fill();
    } else {
      c.strokeStyle = "#4a2620"; c.lineWidth = r * 0.095; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.34, r * 0.5); c.quadraticCurveTo(r * 0.55, r * 0.42, r * 0.78, r * 0.5); c.stroke();
    }
    /* Pflaster über der Braue */
    c.save(); c.translate(r * 0.32, -r * 0.72); c.rotate(-0.3);
    c.fillStyle = "#f1dcc0"; c.strokeStyle = STRICH; c.lineWidth = 0.65;
    rr(c, -r * 0.28, -r * 0.1, r * 0.56, r * 0.2, r * 0.06); c.fill(); c.stroke();
    c.fillStyle = "#d9b48a"; c.fillRect(-r * 0.09, -r * 0.08, r * 0.18, r * 0.16);
    c.restore();
    c.restore();
    zeichneArm(c, rig, "N", cfg, haut, haut, "box", nearHand, 1.08, false);
    c.restore();
  };

  function neuBizeps(c, arm, cfg, haut, dunkel) {
    if (!arm || !arm.joint) return;
    var mx = lerp(arm.start.x, arm.joint.x, 0.46), my = lerp(arm.start.y, arm.joint.y, 0.46);
    c.fillStyle = dunkel ? farbton(haut, 0.8) : haut;
    c.strokeStyle = STRICH; c.lineWidth = 1.15;
    var rr0 = Math.max(cfg.armOberBreit * 0.6, 4.6);
    c.beginPath(); c.ellipse(mx - 0.8, my - 1.0, rr0 * 1.06, rr0 * 0.78, -0.35, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", dunkel ? 0.08 : 0.2); c.lineWidth = 1.05;
    c.beginPath(); c.ellipse(mx - 1.6, my - 2.0, rr0 * 0.66, rr0 * 0.38, -0.4, Math.PI * 1.05, Math.PI * 1.7); c.stroke();
  }

  G.zeichneBodybuilder = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "bodybuilder", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#d39a63", farbe = e.farbe || "#e08a2e";
    style.skin = haut;
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.72) };
    var farVorn = rig.armF.end.x > 17;
    if (!farVorn) {
      zeichneArm(c, rig, "F", cfg, farbton(haut, 0.82), farbton(haut, 0.8), "bare", farHand, 1.02, true);
      neuBizeps(c, rig.armF, cfg, haut, true);
    }
    zeichneBein(c, rig, "F", cfg, style, farbton(haut, 0.82), farbton(haut, 0.78), "shoe");
    zeichneBein(c, rig, "N", cfg, style, haut, haut, "shoe");
    /* kurze Sporthose */
    zeichneShortsUeber(c, rig, cfg, "#2a3344", "#f2c94c", "#1a2230");
    /* Tanktop */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbton(farbe, 0.72));
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* freie Schultern und Brustausschnitt */
    c.fillStyle = haut; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-cfg.shoulderW * 0.5, -tl * 1.0); c.lineTo(-cfg.shoulderW * 0.3, -tl * 0.94); c.lineTo(-cfg.chestW * 0.26, -tl * 0.66); c.lineTo(-cfg.shoulderW * 0.46, -tl * 0.78); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cfg.shoulderW * 0.5, -tl * 1.0); c.lineTo(cfg.shoulderW * 0.3, -tl * 0.94); c.lineTo(cfg.chestW * 0.26, -tl * 0.66); c.lineTo(cfg.shoulderW * 0.46, -tl * 0.78); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-cfg.chestW * 0.2, -tl * 0.96); c.quadraticCurveTo(0, -tl * 0.66, cfg.chestW * 0.2, -tl * 0.96); c.lineTo(cfg.chestW * 0.12, -tl * 0.98); c.quadraticCurveTo(0, -tl * 0.78, -cfg.chestW * 0.12, -tl * 0.98); c.closePath(); c.fillStyle = haut; c.fill(); c.stroke();
    /* Brustmuskel-Schatten unter dem Stoff */
    c.strokeStyle = rgba(farbton(farbe, 0.5), 0.55); c.lineWidth = 1.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.36, -tl * 0.58); c.quadraticCurveTo(-cfg.chestW * 0.15, -tl * 0.44, -1, -tl * 0.58);
    c.quadraticCurveTo(cfg.chestW * 0.16, -tl * 0.44, cfg.chestW * 0.36, -tl * 0.58); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.16); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.72); c.quadraticCurveTo(-cfg.chestW * 0.12, -tl * 0.62, 0, -tl * 0.7);
    c.moveTo(cfg.chestW * 0.3, -tl * 0.72); c.quadraticCurveTo(cfg.chestW * 0.12, -tl * 0.62, 0, -tl * 0.7); c.stroke();
    /* Kraftheber-Gürtel */
    c.fillStyle = "#f1ece0"; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    rr(c, -cfg.waistW * 0.62, -tl * 0.2, cfg.waistW * 1.24, 7.4, 1.8); c.fill(); c.stroke();
    c.fillStyle = "#aeb8c2"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    rr(c, -5.2, -tl * 0.2 - 1.2, 10.4, 9.8, 1.6); c.fill(); c.stroke();
    c.fillStyle = "#5c646e"; c.fillRect(-2.2, -tl * 0.2 + 1.2, 4.4, 5.0);
    c.fillStyle = "#3a3f48";
    for (var gf = 0; gf < 3; gf++) { kreis(c, -cfg.waistW * 0.44 + gf * 3.2, -tl * 0.2 + 3.6, 0.8); c.fill(); kreis(c, cfg.waistW * 0.3 + gf * 3.2, -tl * 0.2 + 3.6, 0.8); c.fill(); }
    c.restore();
    if (farVorn) {
      zeichneArm(c, rig, "F", cfg, farbton(haut, 0.82), farbton(haut, 0.8), "bare", farHand, 1.02, true);
      neuBizeps(c, rig.armF, cfg, haut, true);
    }
    /* Trapezmuskeln */
    c.fillStyle = haut; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(rig.sh.x - cfg.shoulderW * 0.34, rig.sh.y + 1.5); c.quadraticCurveTo(rig.sh.x - 4, rig.sh.y - 10, rig.sh.x, rig.sh.y - 6);
    c.quadraticCurveTo(rig.sh.x + 4, rig.sh.y - 10, rig.sh.x + cfg.shoulderW * 0.34, rig.sh.y + 1.5);
    c.quadraticCurveTo(rig.sh.x, rig.sh.y + 5, rig.sh.x - cfg.shoulderW * 0.34, rig.sh.y + 1.5); c.closePath(); c.fill(); c.stroke();
    zeichneHals(c, rig, cfg, haut);
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* Bürstenschnitt */
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-r * 0.88, -r * 0.4); c.lineTo(-r * 0.7, -r * 1.3); c.lineTo(r * 0.1, -r * 1.44); c.lineTo(r * 0.72, -r * 1.18); c.lineTo(r * 0.86, -r * 0.56);
    c.quadraticCurveTo(0, -r * 0.92, -r * 0.88, -r * 0.4); c.closePath(); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.74), farbton(haut, 1.12));
    kopfGesicht(c, r, haut, farbton(haut, 0.74), {
      face: gegnerGesicht(e, "bodybuilder"), boese: true, iris: "#3a5a7a", braue: style.hair, dickeBraue: 0.22, blick: 0.3
    });
    /* Kraftkinn */
    c.fillStyle = rgba(farbton(haut, 0.84), 0.5);
    c.beginPath(); c.ellipse(r * 0.34, r * 0.72, r * 0.46, r * 0.22, 0.04, 0, Math.PI * 2); c.fill();
    c.restore();
    /* dicker Bizeps + Hantel */
    zeichneArm(c, rig, "N", cfg, haut, haut, "bare", nearHand, 1.05, false);
    neuBizeps(c, rig.armN, cfg, haut, false);
    if (!e._propWeg) zeichneHantel(c, rig.armN.end, neuPropW(e, 1.25, -1.25, 0.25, 0.85), 1.0);
    c.restore();
  };

  G.zeichnePunk = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "punk", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#d6b18c", farbe = e.farbe || "#d43b8f";
    style.skin = haut;
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.75) };
    var farVorn = rig.armF.end.x > 15;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.84), farbton(haut, 0.84), "bare", farHand, 0.88, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    neuKaromuster(c, rig, farbe);
    /* zerrissenes Band-Shirt */
    zeichneRumpfFarbe(c, rig, cfg, "#24262e", "#15161b");
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* ausgefranster Saum */
    c.fillStyle = "#24262e"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.hipW * 0.5, -4); c.lineTo(-cfg.hipW * 0.38, 5); c.lineTo(-cfg.hipW * 0.22, 1); c.lineTo(-cfg.hipW * 0.08, 6.5); c.lineTo(cfg.hipW * 0.1, 1); c.lineTo(cfg.hipW * 0.28, 5.5); c.lineTo(cfg.hipW * 0.44, 0); c.lineTo(cfg.hipW * 0.5, -4); c.closePath(); c.fill(); c.stroke();
    /* pinkes Stern-Emblem */
    c.save(); c.translate(-cfg.chestW * 0.04, -tl * 0.56);
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath();
    for (var sp = 0; sp < 10; sp++) {
      var sa = -Math.PI / 2 + sp * Math.PI / 5, sr = sp % 2 === 0 ? 6.4 : 2.8;
      if (sp === 0) c.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr); else c.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#24262e"; kreis(c, 0, 0, 1.5); c.fill();
    c.restore();
    /* Risse im Shirt */
    c.strokeStyle = rgba("#0a0b0e", 0.75); c.lineWidth = 1.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(cfg.chestW * 0.26, -tl * 0.74); c.lineTo(cfg.chestW * 0.16, -tl * 0.52); c.lineTo(cfg.chestW * 0.24, -tl * 0.36);
    c.moveTo(-cfg.chestW * 0.3, -tl * 0.3); c.lineTo(-cfg.chestW * 0.2, -tl * 0.16); c.stroke();
    c.restore();
    /* Nietenhalsband */
    c.strokeStyle = "#181a20"; c.lineWidth = 3.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(rig.sh.x - 5.5, rig.sh.y + 2.2); c.quadraticCurveTo(rig.sh.x + 0.5, rig.sh.y + 5.2, rig.sh.x + 6.2, rig.sh.y + 1.6); c.stroke();
    c.fillStyle = "#d9dfe2";
    for (var nd = 0; nd < 4; nd++) {
      var nx = rig.sh.x - 4.2 + nd * 2.9, ny = rig.sh.y + 4.2 - Math.abs(nd - 1.5) * 0.6;
      c.beginPath(); c.moveTo(nx - 1.2, ny); c.lineTo(nx, ny + 2.4); c.lineTo(nx + 1.2, ny); c.closePath(); c.fill();
    }
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.84), farbton(haut, 0.84), "bare", farHand, 0.88, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf mit Irokesen */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    /* rassierter Seitenstreifen */
    c.fillStyle = rgba("#4a3a30", 0.35);
    c.beginPath(); c.ellipse(-r * 0.5, -r * 0.1, r * 0.38, r * 0.62, -0.1, 0, Math.PI * 2); c.fill();
    kopfForm(c, "human", r, haut, farbton(haut, 0.76), farbton(haut, 1.14));
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "punk"), boese: true, iris: "#3a7a4a", braue: "#1d2a20", dickeBraue: 0.15, blick: 0.34
    });
    /* Kriegsbemalung */
    c.strokeStyle = farbe; c.lineWidth = 1.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.3, r * 0.18); c.lineTo(r * 0.62, r * 0.3); c.stroke();
    /* Irokesenkamm */
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.15; c.lineJoin = "round";
    var kamm = [[-r * 0.92, -r * 0.55, -r * 1.35, -r * 1.15], [-r * 0.55, -r * 0.95, -r * 0.6, -r * 1.95], [-r * 0.05, -r * 1.06, 0, -r * 2.1], [r * 0.46, -r * 0.98, r * 0.55, -r * 1.95], [r * 0.9, -r * 0.56, r * 1.22, -r * 1.3]];
    c.beginPath(); c.moveTo(-r * 0.94, -r * 0.42);
    for (var ki2 = 0; ki2 < kamm.length; ki2++) {
      var kk = kamm[ki2];
      c.lineTo(kk[2], kk[3]); c.lineTo(kk[0] + r * 0.14, kk[1]);
    }
    c.lineTo(r * 0.92, -r * 0.42); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = farbe; c.lineWidth = 1.3; c.lineCap = "round";
    for (var kt = 1; kt < kamm.length - 1; kt++) { c.beginPath(); c.moveTo(kamm[kt][0], kamm[kt][1] * 0.9); c.lineTo(lerp(kamm[kt][0], kamm[kt][2], 0.55), lerp(kamm[kt][1], kamm[kt][3], 0.55)); c.stroke(); }
    /* Ohrringe und Piercing */
    c.strokeStyle = "#d9dfe2"; c.lineWidth = 1.1;
    for (var pg = 0; pg < 2; pg++) { c.beginPath(); c.arc(-r * 0.68, r * 0.36 + pg * r * 0.2, r * 0.12, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = "#d9dfe2"; kreis(c, r * 0.72, -r * 0.48, r * 0.07); c.fill();
    c.restore();
    /* Arm mit Sicherheitsnadel und Nietband */
    zeichneArm(c, rig, "N", cfg, "#24262e", farbton(haut, 0.86), "bare", nearHand, 0.9, false);
    var nb = loesePunkt(rig.armN.joint, rig.armN.end, 0.78);
    c.strokeStyle = STRICH; c.lineWidth = 4.2; c.lineCap = "butt";
    c.beginPath(); c.moveTo(rig.armN.joint.x + (nb.x - rig.armN.joint.x) * 0.7, rig.armN.joint.y + (nb.y - rig.armN.joint.y) * 0.7);
    c.lineTo(rig.armN.joint.x + (nb.x - rig.armN.joint.x) * 0.86, rig.armN.joint.y + (nb.y - rig.armN.joint.y) * 0.86); c.stroke();
    c.strokeStyle = farbe; c.lineWidth = 2.8; c.beginPath();
    c.moveTo(rig.armN.joint.x + (nb.x - rig.armN.joint.x) * 0.7, rig.armN.joint.y + (nb.y - rig.armN.joint.y) * 0.7);
    c.lineTo(rig.armN.joint.x + (nb.x - rig.armN.joint.x) * 0.86, rig.armN.joint.y + (nb.y - rig.armN.joint.y) * 0.86); c.stroke();
    /* Gürtelkette */
    c.strokeStyle = "#b9c2ca"; c.lineWidth = 1.3; c.lineCap = "round";
    c.beginPath(); c.moveTo(rig.hip.x - 9, rig.hip.y - 1); c.quadraticCurveTo(rig.hip.x - 4, rig.hip.y + 8, rig.hip.x + 5, rig.hip.y + 1); c.stroke();
    c.restore();
  };

  G.zeichneKoch = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "koch", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e0b083", farbe = e.farbe || "#f2efe6";
    style.skin = haut;
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    var farbe2 = farbton(farbe, 0.82);
    var farVorn = rig.armF.end.x > 15;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.85), "bare", farHand, 0.95, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    neuKaromuster(c, rig, "#b9c2ca");
    /* Kochjacke */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y + 0.5); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* runder Bauch */
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(4, -tl * 0.28, cfg.waistW * 0.64, 11.2, 0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.35);
    c.beginPath(); c.ellipse(1.0, -tl * 0.34, 4.4, 4.0, -0.3, 0, Math.PI * 2); c.fill();
    /* doppelreihige Knöpfe */
    c.fillStyle = "#3a3f48";
    for (var kb = 0; kb < 3; kb++) {
      kreis(c, -3.4, -tl * (0.55 - kb * 0.14), 1.35); c.fill();
      kreis(c, 4.2, -tl * (0.55 - kb * 0.14), 1.35); c.fill();
    }
    /* Schürze */
    c.fillStyle = "#f8f2e4"; c.strokeStyle = STRICH; c.lineWidth = 1.05; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.waistW * 0.4, -tl * 0.12); c.lineTo(cfg.waistW * 0.4, -tl * 0.12);
    c.quadraticCurveTo(cfg.waistW * 0.48, 8, cfg.waistW * 0.3, 13); c.lineTo(-cfg.waistW * 0.32, 13); c.quadraticCurveTo(-cfg.waistW * 0.48, 7, -cfg.waistW * 0.4, -tl * 0.12); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#c9c2b4"; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.waistW * 0.24, -tl * 0.12); c.quadraticCurveTo(-cfg.waistW * 0.16, 4, -cfg.waistW * 0.2, 11); c.stroke();
    /* Bindeband */
    c.strokeStyle = farbe; c.lineWidth = 2.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.waistW * 0.46, -tl * 0.13); c.quadraticCurveTo(0, -tl * 0.17, cfg.waistW * 0.46, -tl * 0.13); c.stroke();
    /* rotes Halstuch */
    c.fillStyle = "#c93030"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -tl * 0.92); c.lineTo(0, -tl * 0.66); c.lineTo(cfg.chestW * 0.28, -tl * 0.92);
    c.lineTo(cfg.chestW * 0.14, -tl * 0.98); c.lineTo(0, -tl * 0.82); c.lineTo(-cfg.chestW * 0.14, -tl * 0.98); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e04a44"; kreis(c, 0, -tl * 0.76, 2.1); c.fill(); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbton(haut, 0.85), "bare", farHand, 0.95, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf mit Küchenmütze */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.3, -r * 0.05, r * 0.8, Math.PI * 0.78, Math.PI * 1.58); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.76), farbton(haut, 1.14));
    /* rote Wangen */
    c.fillStyle = rgba("#e08a7a", 0.35);
    c.beginPath(); c.ellipse(r * 0.5, r * 0.32, r * 0.26, r * 0.16, 0, 0, Math.PI * 2); c.fill();
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "koch"), boese: true, iris: "#3a5a3a", braue: style.hair, dickeBraue: 0.18, blick: 0.34, keinMund: true
    });
    /* Schnurrbart */
    c.fillStyle = "#3a2a20"; c.strokeStyle = STRICH; c.lineWidth = 0.95; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(r * 0.2, r * 0.44); c.quadraticCurveTo(r * 0.56, r * 0.3, r * 0.94, r * 0.42);
    c.quadraticCurveTo(r * 1.2, r * 0.36, r * 1.3, r * 0.56);
    c.quadraticCurveTo(r * 0.9, r * 0.56, r * 0.56, r * 0.6);
    c.quadraticCurveTo(r * 0.14, r * 0.68, -r * 0.08, r * 0.48); c.closePath(); c.fill(); c.stroke();
    var ks = gegnerGesicht(e, "koch");
    if (ks === "strike" || ks === "hurt" || ks === "shout") {
      c.fillStyle = "#3a1718"; c.beginPath(); c.ellipse(r * 0.56, r * 0.72, r * 0.22, r * 0.16, -0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    /* hohe weiße Kochmütze */
    c.fillStyle = "#fbf8f0"; c.strokeStyle = STRICH; c.lineWidth = 1.25; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-r * 0.94, -r * 0.72); c.lineTo(-r * 1.04, -r * 1.2);
    c.quadraticCurveTo(-r * 1.6, -r * 1.42, -r * 1.44, -r * 1.94);
    c.quadraticCurveTo(-r * 1.3, -r * 2.38, -r * 0.6, -r * 2.28);
    c.quadraticCurveTo(-r * 0.2, -r * 2.58, r * 0.28, -r * 2.36);
    c.quadraticCurveTo(r * 0.9, -r * 2.52, r * 1.4, -r * 2.14);
    c.quadraticCurveTo(r * 1.82, -r * 1.78, r * 1.48, -r * 1.4);
    c.quadraticCurveTo(r * 1.32, -r * 1.14, r * 0.96, -r * 1.14); c.lineTo(r * 0.94, -r * 0.72);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#c9c2b4"; c.lineWidth = 1.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(-r * 0.6, -r * 1.24); c.quadraticCurveTo(-r * 0.66, -r * 1.72, -r * 0.56, -r * 2.02);
    c.moveTo(0, -r * 1.2); c.quadraticCurveTo(-r * 0.06, -r * 1.8, 0.06 * r, -r * 2.16);
    c.moveTo(r * 0.56, -r * 1.22); c.quadraticCurveTo(r * 0.7, -r * 1.72, r * 0.66, -r * 2.02);
    c.moveTo(-r * 0.84, -r * 0.86); c.quadraticCurveTo(0, -r * 0.72, r * 0.82, -r * 0.9); c.stroke();
    c.restore();
    /* Pfanne */
    zeichneArm(c, rig, "N", cfg, farbe, farbton(farbe, 0.84), "bare", nearHand, 1.0, false);
    if (!e._propWeg) zeichnePfanne(c, rig.armN.end, neuPropW(e, 0.3, -1.1, 0.15, 0.7), 1.0);
    c.restore();
  };

  G.zeichneNinja = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "ninja", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#d6a273", farbe = e.farbe || "#2b2d52";
    style.skin = haut;
    var farbe2 = farbton(farbe, 0.72), wrap = "#474c86";
    var farHand = { haupt: farbe2, schatten: farbton(farbe, 0.55) };
    var nearHand = { haupt: farbe, schatten: farbe2 };
    var farVorn = rig.armF.end.x > 16;
    /* Katana auf dem Rücken (hinter allem) */
    c.save();
    c.translate(rig.sh.x, rig.sh.y - 2);
    c.rotate(-0.5);
    c.strokeStyle = STRICH; c.lineWidth = 4.6; c.lineCap = "round";
    c.beginPath(); c.moveTo(-15, 0); c.lineTo(27, 0); c.stroke();
    c.strokeStyle = "#1b1d38"; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(-15, 0); c.lineTo(27, 0); c.stroke();
    c.strokeStyle = "#c9304a"; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(-8, 0); c.lineTo(-4, 0); c.moveTo(14, 0); c.lineTo(18, 0); c.stroke();
    c.strokeStyle = "#101120"; c.lineWidth = 5.4;
    c.beginPath(); c.moveTo(-23, 0); c.lineTo(-15, 0); c.stroke();
    c.strokeStyle = "#d9dfe2"; c.lineWidth = 1.1;
    for (var kw = -21; kw < -15; kw += 2.4) { c.beginPath(); c.moveTo(kw, -2.2); c.lineTo(kw + 1.6, 2.2); c.stroke(); }
    c.strokeStyle = "#c9a04a"; c.lineWidth = 2.0;
    c.beginPath(); c.moveTo(-15.6, -3.6); c.lineTo(-15.6, 3.6); c.stroke();
    c.restore();
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, wrap, "bare", farHand, 0.92, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Beinwickel */
    c.save(); c.strokeStyle = wrap; c.lineWidth = 1.4; c.globalAlpha = 0.75; c.lineCap = "round";
    for (var bs = 0; bs < 2; bs++) {
      var leg = bs === 0 ? rig.legF : rig.legN;
      for (var bq = 0.25; bq < 0.85; bq += 0.2) {
        var p1 = loesePunkt(leg.joint, leg.end, bq), p2 = loesePunkt(leg.joint, leg.end, bq + 0.08);
        c.beginPath(); c.moveTo(p1.x - 3.2, p1.y + 1.2); c.lineTo(p2.x + 3.2, p2.y - 1.2); c.stroke();
      }
    }
    c.restore();
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* überkreuzte Jacke */
    c.strokeStyle = farbton(farbe, 0.55); c.lineWidth = 2.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.32, -tl * 0.92); c.lineTo(cfg.waistW * 0.3, -tl * 0.22);
    c.moveTo(cfg.chestW * 0.3, -tl * 0.9); c.lineTo(-cfg.waistW * 0.22, -tl * 0.36); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.14); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -tl * 0.88); c.lineTo(cfg.waistW * 0.26, -tl * 0.26); c.stroke();
    /* rote Schärpe */
    c.fillStyle = "#c9304a"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    rr(c, -cfg.waistW * 0.58, -tl * 0.3, cfg.waistW * 1.16, 6.2, 1.8); c.fill(); c.stroke();
    c.fillStyle = "#e04a62"; c.fillRect(-cfg.waistW * 0.58, -tl * 0.3, cfg.waistW * 1.16, 1.4);
    var sw = Math.sin(t * 5 + (e.lauf || 0) * 4) * 2.2;
    c.strokeStyle = STRICH; c.lineWidth = 5.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.waistW * 0.3, -tl * 0.24); c.quadraticCurveTo(-cfg.waistW * 0.55 + sw * 0.4, -tl * 0.08, -cfg.waistW * 0.6 + sw, -tl * 0.02 + 6); c.stroke();
    c.strokeStyle = "#c9304a"; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(-cfg.waistW * 0.3, -tl * 0.24); c.quadraticCurveTo(-cfg.waistW * 0.55 + sw * 0.4, -tl * 0.08, -cfg.waistW * 0.6 + sw, -tl * 0.02 + 6); c.stroke();
    /* Wurfstern-Tasche */
    c.fillStyle = "#3a2f2a"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    rr(c, cfg.waistW * 0.24, -tl * 0.26, 6.4, 7.4, 1.6); c.fill(); c.stroke();
    c.fillStyle = "#c9d0d8"; c.save(); c.translate(cfg.waistW * 0.24 + 3.2, -tl * 0.26 + 3.6); c.rotate(0.3);
    c.beginPath(); for (var ws = 0; ws < 8; ws++) { var wa2 = ws * Math.PI / 4, wr = ws % 2 === 0 ? 3.4 : 1.3; if (ws === 0) c.moveTo(Math.cos(wa2) * wr, Math.sin(wa2) * wr); else c.lineTo(Math.cos(wa2) * wr, Math.sin(wa2) * wr); } c.closePath(); c.fill(); c.restore();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, wrap, "bare", farHand, 0.92, true);
    /* Armschienen */
    zeichneHals(c, rig, cfg, farbe2);
    /* roter Schal mit wehenden Enden */
    var wv = Math.sin(t * 6 + (e.lauf || 0) * 5) * 2.4, wv2 = Math.cos(t * 5.2 + (e.lauf || 0) * 4) * 3.0;
    c.save();
    c.strokeStyle = STRICH; c.lineWidth = 6.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(rig.sh.x - 3, rig.sh.y + 1); c.quadraticCurveTo(rig.sh.x - 13, rig.sh.y - 4 + wv * 0.4, rig.sh.x - 24, rig.sh.y - 2 + wv); c.stroke();
    c.beginPath(); c.moveTo(rig.sh.x - 3, rig.sh.y + 3); c.quadraticCurveTo(rig.sh.x - 11, rig.sh.y + 8 + wv2 * 0.4, rig.sh.x - 21, rig.sh.y + 10 + wv2); c.stroke();
    c.strokeStyle = "#c9304a"; c.lineWidth = 4.0;
    c.beginPath(); c.moveTo(rig.sh.x - 3, rig.sh.y + 1); c.quadraticCurveTo(rig.sh.x - 13, rig.sh.y - 4 + wv * 0.4, rig.sh.x - 24, rig.sh.y - 2 + wv); c.stroke();
    c.beginPath(); c.moveTo(rig.sh.x - 3, rig.sh.y + 3); c.quadraticCurveTo(rig.sh.x - 11, rig.sh.y + 8 + wv2 * 0.4, rig.sh.x - 21, rig.sh.y + 10 + wv2); c.stroke();
    c.strokeStyle = "#c9304a"; c.lineWidth = 5.0; c.lineCap = "butt";
    c.beginPath(); c.moveTo(rig.sh.x - 5, rig.sh.y + 2.2); c.quadraticCurveTo(rig.sh.x + 0.5, rig.sh.y + 5.4, rig.sh.x + 6.5, rig.sh.y + 1.8); c.stroke();
    c.restore();
    /* vermummter Kopf mit Augenschlitz */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.25;
    c.beginPath(); c.ellipse(-r * 0.08, -r * 0.06, r * 1.04, r * 1.08, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfForm(c, "human", r, farbe2, farbton(farbe, 0.55), farbton(farbe, 1.2));
    /* Hautschlitz um die Augen */
    c.save();
    c.beginPath(); c.ellipse(r * 0.2, -r * 0.16, r * 0.76, r * 0.3, -0.06, 0, Math.PI * 2);
    c.fillStyle = haut; c.fill(); c.clip();
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "ninja"), boese: true, iris: "#6a4a2a", braue: "#15162a", dickeBraue: 0.15, blick: 0.38, keinMund: true
    });
    c.restore();
    /* Mundschutz und Stirnband */
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.1; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-r * 0.86, r * 0.14); c.quadraticCurveTo(0, r * 0.02, r * 0.96, r * 0.12);
    c.lineTo(r * 0.86, r * 1.02); c.quadraticCurveTo(0, r * 1.12, -r * 0.8, r * 0.94); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.14); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-r * 0.5, r * 0.42); c.lineTo(r * 0.64, r * 0.4); c.moveTo(-r * 0.44, r * 0.68); c.lineTo(r * 0.58, r * 0.66); c.stroke();
    /* Stirnschutzplatte */
    c.fillStyle = "#c3cad0"; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.moveTo(-r * 0.7, -r * 0.46); c.lineTo(r * 0.82, -r * 0.44); c.lineTo(r * 0.74, -r * 0.78); c.lineTo(-r * 0.62, -r * 0.8); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,0.5)"; c.fillRect(-r * 0.52, -r * 0.74, r * 0.86, r * 0.07);
    c.strokeStyle = "#4a5560"; c.lineWidth = 0.9;
    c.beginPath(); c.arc(0.1 * r, -r * 0.62, r * 0.13, 0.2, Math.PI * 1.7); c.stroke();
    c.fillStyle = "#c9304a";
    c.fillRect(-r * 0.74, -r * 0.68, r * 0.14, r * 0.2); c.fillRect(r * 0.66, -r * 0.65, r * 0.14, r * 0.2);
    c.restore();
    zeichneArm(c, rig, "N", cfg, farbe, wrap, "bare", nearHand, 0.95, false);
    /* Handrücken-Wickel */
    c.strokeStyle = wrap; c.lineWidth = 1.2; c.globalAlpha = 0.8;
    var nw = loesePunkt(rig.armN.joint, rig.armN.end, 0.78);
    c.beginPath(); c.moveTo(nw.x - 2.6, nw.y - 1.2); c.lineTo(nw.x + 2.4, nw.y + 1.8); c.stroke();
    c.restore();
  };

  G.zeichneAnzug = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "anzug", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e5bb96", farbe = e.farbe || "#2e4a6b", wut = !!e.wut;
    style.skin = haut;
    var farbe2 = farbton(farbe, 0.68);
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    var farVorn = rig.armF.end.x > 15;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "bare", farHand, 0.92, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Bügelfalten */
    c.save(); c.strokeStyle = rgba("#ffffff", 0.16); c.lineWidth = 0.9; c.lineCap = "round";
    for (var bf = 0; bf < 2; bf++) {
      var leg = bf === 0 ? rig.legF : rig.legN;
      var a1 = loesePunkt(leg.start, leg.joint, 0.15), a2 = loesePunkt(leg.joint, leg.end, 0.55);
      c.beginPath(); c.moveTo(a1.x + 1.5, a1.y); c.lineTo(leg.joint.x + 1.5, leg.joint.y); c.lineTo(a2.x + 1.5, a2.y); c.stroke();
    }
    c.restore();
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* weißes Hemd */
    c.fillStyle = "#f6f2e8"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -tl * 0.98); c.lineTo(cfg.chestW * 0.26, -tl * 0.98);
    c.lineTo(cfg.waistW * 0.12, wut ? -tl * 0.34 : -tl * 0.5); c.lineTo(-cfg.waistW * 0.04, wut ? -tl * 0.3 : -tl * 0.48); c.closePath(); c.fill(); c.stroke();
    /* Krawatte (bei Wut schief und wehend) */
    c.save();
    c.translate(0, -tl * 0.92);
    c.rotate(wut ? -0.5 : 0.02);
    c.fillStyle = "#b8303b"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(-3.2, 0); c.lineTo(3.2, 0); c.lineTo(2.2, 4.6); c.lineTo(-2.2, 4.6); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-2.2, 4.6); c.lineTo(2.2, 4.6); c.lineTo(4.2, tl * 0.5); c.lineTo(0, tl * 0.62); c.lineTo(-4.2, tl * 0.5); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.25); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(0.8, 6); c.lineTo(1.6, tl * 0.5); c.stroke();
    c.restore();
    /* Revers */
    c.strokeStyle = farbton(farbe, 0.5); c.lineWidth = 1.8; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.44, -tl * 0.94); c.lineTo(-cfg.waistW * 0.2, wut ? -tl * 0.24 : -tl * 0.48);
    c.moveTo(cfg.chestW * 0.44, -tl * 0.94); c.lineTo(cfg.waistW * 0.24, wut ? -tl * 0.22 : -tl * 0.48); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.16); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.4, -tl * 0.9); c.lineTo(-cfg.waistW * 0.18, -tl * 0.5);
    c.moveTo(cfg.chestW * 0.4, -tl * 0.9); c.lineTo(cfg.waistW * 0.22, -tl * 0.5); c.stroke();
    /* Einstecktuch */
    c.fillStyle = "#f6f2e8"; c.strokeStyle = STRICH; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(cfg.chestW * 0.12, -tl * 0.66); c.lineTo(cfg.chestW * 0.3, -tl * 0.68); c.lineTo(cfg.chestW * 0.22, -tl * 0.56); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#b8303b";
    c.beginPath(); c.moveTo(cfg.chestW * 0.16, -tl * 0.64); c.lineTo(cfg.chestW * 0.27, -tl * 0.65); c.lineTo(cfg.chestW * 0.22, -tl * 0.59); c.closePath(); c.fill();
    /* Jackenknöpfe */
    c.fillStyle = wut ? "#e8c24a" : "#1b2a3f";
    kreis(c, 0.5, -tl * 0.36, 1.35); c.fill(); kreis(c, 0.8, -tl * 0.22, 1.35); c.fill();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "bare", farHand, 0.92, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel + (wut ? -0.07 : 0));
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.arc(-r * 0.2, -r * 0.18, r * 0.9, Math.PI * 0.82, Math.PI * 1.82); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-r * 0.76, -r * 0.4); c.quadraticCurveTo(-r * 0.3, -r * 1.18, r * 0.44, -r * 0.92);
    c.quadraticCurveTo(r * 0.16, -r * 0.98, -r * 0.76, -r * 0.4); c.closePath(); c.fill(); c.stroke();
    if (wut) {
      c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 0.95;
      c.beginPath(); c.moveTo(-r * 0.5, -r * 0.75); c.lineTo(-r * 0.96, -r * 1.44); c.lineTo(-r * 0.2, -r * 0.96); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(r * 0.1, -r * 0.9); c.lineTo(r * 0.3, -r * 1.56); c.lineTo(r * 0.52, -r * 0.9); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(r * 0.5, -r * 0.74); c.lineTo(r * 1.02, -r * 1.24); c.lineTo(r * 0.74, -r * 0.6); c.closePath(); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, wut ? farbMisch(haut, "#d45a4a", 0.35) : haut, farbton(haut, 0.76), farbton(haut, 1.12));
    var gesicht = wut && (gegnerGesicht(e, "anzug") === "guard") ? "strike" : gegnerGesicht(e, "anzug");
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gesicht, boese: true, iris: "#3a5a7a", braue: style.hair, dickeBraue: wut ? 0.22 : 0.15, blick: 0.34,
      brille: true, keinMund: true, laecheln: !wut && gesicht === "guard"
    });
    /* gepflegter Schnurrbart */
    c.strokeStyle = style.hair; c.lineWidth = r * 0.09; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.38, r * 0.44); c.quadraticCurveTo(r * 0.62, r * 0.34, r * 0.9, r * 0.42); c.stroke();
    if (wut) {
      c.fillStyle = rgba("#e06a5a", 0.4);
      c.beginPath(); c.ellipse(r * 0.52, r * 0.3, r * 0.24, r * 0.15, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#9fe8ff"; c.strokeStyle = rgba("#3c9ac0", 0.6); c.lineWidth = 0.6;
      c.beginPath(); c.ellipse(-r * 1.02, -r * 0.5, r * 0.12, r * 0.22, 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
      /* Sprung in der Brille */
      c.strokeStyle = "#ffffff"; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(r * 0.5, -r * 0.3); c.lineTo(r * 0.38, -r * 0.16); c.lineTo(r * 0.56, -r * 0.1); c.stroke();
      /* Dampfwölkchen */
      c.fillStyle = rgba("#ff9a8a", 0.45);
      for (var dp = 0; dp < 2; dp++) {
        var phz = ((t * 1.6 + dp * 0.5) % 1);
        c.globalAlpha = 0.55 * (1 - phz);
        c.beginPath(); c.arc(-r * 1.4 - dp * 2.5 - phz * 6, -r * 1.2 - phz * 9, r * (0.22 + phz * 0.22), 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
    c.restore();
    /* Aktenkoffer */
    zeichneArm(c, rig, "N", cfg, farbe, farbe2, "bare", nearHand, 0.94, false);
    /* weißer Hemdsärmel */
    c.strokeStyle = "#f6f2e8"; c.lineWidth = 1.8; c.lineCap = "round";
    var cw = loesePunkt(rig.armN.joint, rig.armN.end, 0.88);
    c.beginPath(); c.moveTo(cw.x - 2.5, cw.y + 1.6); c.lineTo(cw.x + 2.5, cw.y - 1.6); c.stroke();
    if (!e._propWeg) zeichneKoffer(c, rig.armN.end, neuPropW(e, 0.12, -0.9, 0.15, 0.7), 1.0);
    c.restore();
  };

  G.zeichneTuersteher = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "tuersteher", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#c98b5e", farbe = e.farbe || "#1f232b";
    style.skin = haut;
    var farbe2 = farbton(farbe, 0.66);
    var farHand = { haupt: farbton(haut, 0.84), schatten: farbton(haut, 0.68) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.74) };
    var farVorn = rig.armF.end.x > 20;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "bare", farHand, 1.16, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Anzughose mit Falten */
    c.save(); c.strokeStyle = rgba("#ffffff", 0.12); c.lineWidth = 1.0; c.lineCap = "round";
    for (var bf = 0; bf < 2; bf++) {
      var leg = bf === 0 ? rig.legF : rig.legN;
      var a1 = loesePunkt(leg.start, leg.joint, 0.2), a2 = loesePunkt(leg.joint, leg.end, 0.55);
      c.beginPath(); c.moveTo(a1.x + 2, a1.y); c.lineTo(leg.joint.x + 2, leg.joint.y); c.lineTo(a2.x + 2, a2.y); c.stroke();
    }
    c.restore();
    /* massiger Anzugrumpf */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* gewaltiger Bauch unter dem Sakko */
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.35;
    c.beginPath(); c.ellipse(5.0, -tl * 0.26, cfg.waistW * 0.74, 13.4, 0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.08);
    c.beginPath(); c.ellipse(1.4, -tl * 0.32, 6.4, 5.2, -0.35, 0, Math.PI * 2); c.fill();
    /* weißes Hemd + Fliege */
    c.fillStyle = "#f1ede2"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.26, -tl * 0.98); c.lineTo(cfg.chestW * 0.22, -tl * 0.98); c.lineTo(0.6, -tl * 0.52); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#b8303b"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(0, -tl * 0.84); c.lineTo(-8.2, -tl * 0.92); c.lineTo(-8.2, -tl * 0.74); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -tl * 0.84); c.lineTo(8.2, -tl * 0.92); c.lineTo(8.2, -tl * 0.74); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#d43b4a"; kreis(c, 0, -tl * 0.84, 2.3); c.fill(); c.stroke();
    /* Revers */
    c.strokeStyle = farbton(farbe, 0.48); c.lineWidth = 2.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.44, -tl * 0.94); c.lineTo(-cfg.waistW * 0.24, -tl * 0.5);
    c.moveTo(cfg.chestW * 0.44, -tl * 0.94); c.lineTo(cfg.waistW * 0.24, -tl * 0.5); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.12); c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.4, -tl * 0.9); c.lineTo(-cfg.waistW * 0.22, -tl * 0.52); c.stroke();
    /* goldene Uhrkette */
    c.strokeStyle = "#e8c24a"; c.lineWidth = 1.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.waistW * 0.44, -tl * 0.48); c.quadraticCurveTo(-cfg.waistW * 0.02, -tl * 0.3, cfg.waistW * 0.1, -tl * 0.14); c.stroke();
    c.fillStyle = "#ffe28a"; kreis(c, cfg.waistW * 0.1, -tl * 0.14, 1.8); c.fill();
    /* Sakkoknöpfe */
    c.fillStyle = "#3a3f48";
    for (var kn = 0; kn < 2; kn++) { kreis(c, -1.8, -tl * (0.4 - kn * 0.16), 1.6); c.fill(); }
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "bare", farHand, 1.16, true);
    /* breiter Nacken */
    c.fillStyle = haut; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(rig.sh.x - cfg.shoulderW * 0.3, rig.sh.y + 2); c.quadraticCurveTo(rig.sh.x - 5, rig.sh.y - 12, rig.sh.x, rig.sh.y - 7);
    c.quadraticCurveTo(rig.sh.x + 5, rig.sh.y - 12, rig.sh.x + cfg.shoulderW * 0.3, rig.sh.y + 2);
    c.quadraticCurveTo(rig.sh.x, rig.sh.y + 6, rig.sh.x - cfg.shoulderW * 0.3, rig.sh.y + 2); c.closePath(); c.fill(); c.stroke();
    zeichneHals(c, rig, cfg, haut);
    /* Kopf: Glatze, Sonnenbrille, Ohrstöpsel */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.42, r * 0.1, r * 0.74, Math.PI * 0.6, Math.PI * 1.34); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.74), farbton(haut, 1.16));
    /* Glanz auf der Glatze */
    c.fillStyle = rgba("#ffffff", 0.28);
    c.beginPath(); c.ellipse(-r * 0.16, -r * 0.72, r * 0.36, r * 0.15, -0.25, 0, Math.PI * 2); c.fill();
    kopfGesicht(c, r, haut, farbton(haut, 0.74), {
      face: gegnerGesicht(e, "tuersteher"), boese: true, iris: "#3a2a1e", braue: style.hair, dickeBraue: 0.2, blick: 0.34, keinMund: true, blinzeln: true
    });
    /* Mund */
    var ts = gegnerGesicht(e, "tuersteher");
    if (ts === "strike" || ts === "hurt" || ts === "shout") {
      c.fillStyle = "#321617"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
      c.beginPath(); c.ellipse(r * 0.56, r * 0.58, r * 0.28, r * 0.17, -0.05, 0, Math.PI * 2); c.fill(); c.stroke();
    } else {
      c.strokeStyle = "#3a231c"; c.lineWidth = r * 0.11; c.lineCap = "round";
      c.beginPath(); c.moveTo(r * 0.3, r * 0.58); c.quadraticCurveTo(r * 0.54, r * 0.5, r * 0.82, r * 0.56); c.stroke();
    }
    /* Sonnenbrille */
    c.fillStyle = "#121318"; c.strokeStyle = "#3a3f48"; c.lineWidth = 1.0;
    rr(c, -r * 0.18, -r * 0.44, r * 0.62, r * 0.46, r * 0.14); c.fill(); c.stroke();
    rr(c, r * 0.52, -r * 0.44, r * 0.56, r * 0.46, r * 0.14); c.fill(); c.stroke();
    c.fillRect(r * 0.4, -r * 0.3, r * 0.16, r * 0.1);
    c.fillRect(-r * 0.88, -r * 0.32, r * 0.7, r * 0.1);
    c.strokeStyle = rgba("#ffffff", 0.35); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-r * 0.04, -r * 0.36); c.lineTo(r * 0.24, -r * 0.14);
    c.moveTo(r * 0.62, -r * 0.36); c.lineTo(r * 0.9, -r * 0.14); c.stroke();
    /* Knopf im Ohr mit Kabel */
    c.fillStyle = "#1b1d22"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    c.beginPath(); c.arc(-r * 0.68, r * 0.06, r * 0.16, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = "#23252b"; c.lineWidth = 0.9; c.lineCap = "round";
    c.beginPath(); c.moveTo(-r * 0.7, r * 0.24); c.quadraticCurveTo(-r * 0.95, r * 0.9, -r * 0.4, r * 1.32); c.stroke();
    /* bulliger Kiefer */
    c.fillStyle = rgba(farbton(haut, 0.84), 0.5);
    c.beginPath(); c.ellipse(r * 0.34, r * 0.82, r * 0.52, r * 0.24, 0.04, 0, Math.PI * 2); c.fill();
    c.restore();
    zeichneArm(c, rig, "N", cfg, farbe, farbe2, "bare", nearHand, 1.18, false);
    /* Manschettenknopf */
    c.strokeStyle = "#f1ede2"; c.lineWidth = 1.8; c.lineCap = "round";
    var cw = loesePunkt(rig.armN.joint, rig.armN.end, 0.88);
    c.beginPath(); c.moveTo(cw.x - 3.0, cw.y + 2.0); c.lineTo(cw.x + 3.0, cw.y - 2.0); c.stroke();
    c.restore();
  };

  G.zeichneRollschuhe = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "rollschuhe", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e6bd9a", farbe = e.farbe || "#20b8b0";
    style.skin = haut;
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    var farVorn = rig.armF.end.x > 16;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.84), farbton(haut, 0.82), "bare", farHand, 0.9, true);
    zeichneBein(c, rig, "F", cfg, style, farbton(haut, 0.84), farbton(haut, 0.8), "shoe");
    zeichneBein(c, rig, "N", cfg, style, haut, haut, "shoe");
    /* Socken, Schoner, Rollschuhe */
    for (var s = 0; s < 2; s++) {
      var leg = s === 0 ? rig.legF : rig.legN;
      var dunkel = s === 0;
      /* hohe Socke */
      c.save(); c.lineCap = "butt";
      c.strokeStyle = STRICH; c.lineWidth = cfg.legUnterBreit + 2.2;
      c.beginPath(); c.moveTo(lerp(leg.joint.x, leg.end.x, 0.32), lerp(leg.joint.y, leg.end.y, 0.32)); c.lineTo(lerp(leg.joint.x, leg.end.x, 0.72), lerp(leg.joint.y, leg.end.y, 0.72)); c.stroke();
      c.strokeStyle = dunkel ? "#e6dfd2" : "#f8f3e8"; c.lineWidth = cfg.legUnterBreit - 0.2;
      c.beginPath(); c.moveTo(lerp(leg.joint.x, leg.end.x, 0.32), lerp(leg.joint.y, leg.end.y, 0.32)); c.lineTo(lerp(leg.joint.x, leg.end.x, 0.72), lerp(leg.joint.y, leg.end.y, 0.72)); c.stroke();
      c.strokeStyle = "#e8588a"; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(lerp(leg.joint.x, leg.end.x, 0.42), lerp(leg.joint.y, leg.end.y, 0.42)); c.lineTo(lerp(leg.joint.x, leg.end.x, 0.5), lerp(leg.joint.y, leg.end.y, 0.5)); c.stroke();
      c.restore();
      /* Knieschoner */
      c.save(); c.translate(leg.joint.x, leg.joint.y); c.rotate(rig.lean + (dunkel ? -0.1 : 0.1));
      c.fillStyle = dunkel ? "#2a4b55" : "#35606c"; c.strokeStyle = STRICH; c.lineWidth = 1.15;
      rr(c, -4.4, -4.6, 8.8, 9.2, 3.0); c.fill(); c.stroke();
      c.fillStyle = "#ffe066"; rr(c, -1.0, -3.8, 2.0, 7.6, 0.9); c.fill();
      c.restore();
      /* Rollschuhrollen: vier je Fuß */
      var fa = s === 0 ? rig.footFA : rig.footNA;
      c.save(); c.translate(leg.end.x, leg.end.y); c.rotate(fa || 0);
      for (var wl = 0; wl < 4; wl++) {
        var wx = -2.8 + wl * 3.8;
        c.fillStyle = "#1b1d22"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
        c.beginPath(); c.arc(wx, 3.6, 2.15, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = wl % 2 === 0 ? "#ffe066" : "#20b8b0";
        c.beginPath(); c.arc(wx, 3.6, 0.95, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = "#e8588a"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
      rr(c, 10.0, -1.6, 2.4, 3.4, 1.2); c.fill(); c.stroke();
      c.restore();
    }
    /* kurze Retro-Sporthose */
    zeichneShortsUeber(c, rig, cfg, "#f2c94c", "#e8588a", "#d9a72e");
    /* Ringelshirt */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbton(farbe, 0.72));
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    c.fillStyle = "#ffe066"; c.fillRect(-cfg.chestW * 0.48, -tl * 0.7, cfg.chestW * 0.96, 3.4);
    c.fillStyle = "#f8f3e8"; c.fillRect(-cfg.chestW * 0.48, -tl * 0.6, cfg.chestW * 0.96, 2.2);
    c.fillStyle = "#e8588a"; c.fillRect(-cfg.chestW * 0.48, -tl * 0.52, cfg.chestW * 0.96, 2.2);
    /* weißer Kragen */
    c.fillStyle = "#f8f3e8"; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.96); c.lineTo(0, -tl * 0.74); c.lineTo(cfg.chestW * 0.3, -tl * 0.96);
    c.lineTo(cfg.chestW * 0.16, -tl * 1.0); c.lineTo(0, -tl * 0.86); c.lineTo(-cfg.chestW * 0.16, -tl * 1.0); c.closePath(); c.fill(); c.stroke();
    /* Rücken-Nummer */
    c.fillStyle = "#f8f3e8"; c.font = '900 11px "Arial Black", Impact, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("8", -cfg.chestW * 0.2, -tl * 0.36);
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbton(haut, 0.84), farbton(haut, 0.82), "bare", farHand, 0.9, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf: wuscheliges Haar, Stirnband */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.15;
    var locken = [[-0.78, -0.62, 0.46], [-0.34, -1.02, 0.5], [0.2, -1.06, 0.5], [0.68, -0.78, 0.46], [-0.94, -0.1, 0.4], [-0.8, 0.38, 0.36], [-0.1, -0.5, 0.66]];
    for (var lk = 0; lk < locken.length; lk++) {
      c.beginPath(); c.arc(r * locken[lk][0], r * locken[lk][1], r * locken[lk][2], 0, Math.PI * 2); c.fill(); c.stroke();
    }
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.14));
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: gegnerGesicht(e, "rollschuhe"), boese: true, iris: "#3a7a8a", braue: "#5c3320", dickeBraue: 0.13, blick: 0.34,
      laecheln: gegnerGesicht(e, "rollschuhe") === "guard", mundFarbe: "#8a3a3a"
    });
    /* neon-gelbes Stirnband */
    c.fillStyle = "#ffe066"; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.moveTo(-r * 0.9, -r * 0.56); c.quadraticCurveTo(0, -r * 0.86, r * 0.86, -r * 0.5);
    c.lineTo(r * 0.8, -r * 0.3); c.quadraticCurveTo(0, -r * 0.64, -r * 0.86, -r * 0.36); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8588a"; c.fillRect(r * 0.26, -r * 0.62, r * 0.24, r * 0.18);
    var sw = Math.sin(t * 6 + (e.lauf || 0) * 4) * 2.2;
    c.fillStyle = "#ffe066"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(-r * 0.86, -r * 0.44); c.quadraticCurveTo(-r * 1.6, -r * 0.36 + sw * 0.4, -r * 2.1, -r * 0.1 + sw); c.lineTo(-r * 1.9, r * 0.12 + sw); c.quadraticCurveTo(-r * 1.4, -r * 0.12 + sw * 0.5, -r * 0.78, -r * 0.24); c.closePath(); c.fill(); c.stroke();
    c.restore();
    /* Armpolster, Schweißband, Ellenbogenschoner */
    zeichneArm(c, rig, "N", cfg, farbe, haut, "bare", nearHand, 0.92, false);
    var na = rig.armN;
    c.save(); c.strokeStyle = "#ffe066"; c.lineWidth = 3.0; c.lineCap = "butt";
    var wb = loesePunkt(na.joint, na.end, 0.8); c.beginPath();
    c.moveTo(na.joint.x + (wb.x - na.joint.x) * 0.82, na.joint.y + (wb.y - na.joint.y) * 0.82);
    c.lineTo(na.joint.x + (wb.x - na.joint.x) * 0.96, na.joint.y + (wb.y - na.joint.y) * 0.96); c.stroke(); c.restore();
    c.save(); c.translate(na.joint.x, na.joint.y);
    c.fillStyle = "#35606c"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath(); c.ellipse(0, 0, 3.8, 4.6, 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#ffe066"; c.beginPath(); c.arc(0, 0, 1.3, 0, Math.PI * 2); c.fill();
    c.restore();
    /* Kopfhörer um den Hals */
    c.strokeStyle = "#1f232b"; c.lineWidth = 3.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(rig.sh.x - 7, rig.sh.y - 5); c.quadraticCurveTo(rig.sh.x, rig.sh.y + 5, rig.sh.x + 8, rig.sh.y - 2.5); c.stroke();
    c.fillStyle = "#e8588a"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.ellipse(rig.sh.x - 7.6, rig.sh.y - 3.6, 3.4, 4.1, -0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(rig.sh.x + 8.4, rig.sh.y - 1.6, 3.4, 4.1, 0.25, 0, Math.PI * 2); c.fill(); c.stroke();
    c.restore();
  };

  G.zeichneZauberer = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "zauberer", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e3b894", farbe = e.farbe || "#5a3d8f";
    style.skin = haut;
    var farbe2 = farbton(farbe, 0.66), futter = "#b8303b";
    var farHand = { haupt: "#dedbd2", schatten: "#e8c24a", detail: "#b8b2a4" };
    var nearHand = { haupt: "#f6f2e8", schatten: "#e8c24a", detail: "#d9d4c8" };
    var farVorn = rig.armF.end.x > 15;
    /* Umhang und Frackschöße hinter der Figur */
    c.save();
    c.translate(rig.sh.x, rig.sh.y + 1); c.rotate(rig.lean * 0.5);
    var wv = Math.sin(t * 4.2 + (e.lauf || 0) * 3) * 3.2, wv2 = Math.cos(t * 3.6 + (e.lauf || 0) * 2) * 2.4;
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.35; c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-cfg.shoulderW * 0.36, -2);
    c.quadraticCurveTo(-cfg.shoulderW * 0.6, 12, -cfg.shoulderW * 0.56 - 6 + wv * 0.5, 30);
    c.quadraticCurveTo(-cfg.shoulderW * 0.54 - 12 + wv, 46, -cfg.shoulderW * 0.3 - 16 + wv, 61 + wv2);
    c.quadraticCurveTo(-cfg.shoulderW * 0.1 - 8 + wv2, 52, cfg.hipW * 0.24, 30);
    c.lineTo(cfg.shoulderW * 0.3, 4); c.closePath(); c.fill(); c.stroke();
    /* rotes Futter am Saum */
    c.strokeStyle = futter; c.lineWidth = 2.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.shoulderW * 0.5 - 8 + wv, 55 + wv2); c.quadraticCurveTo(-cfg.shoulderW * 0.28 - 22 + wv, 42, -cfg.shoulderW * 0.46 - 3 + wv * 0.6, 22); c.stroke();
    c.strokeStyle = rgba("#ffffff", 0.14); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-cfg.shoulderW * 0.3, 2); c.quadraticCurveTo(-cfg.shoulderW * 0.44, 22, -cfg.shoulderW * 0.34 - 10 + wv * 0.6, 46); c.stroke();
    c.restore();
    if (!farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "glove", farHand, 0.95, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Zierstreifen an der Hose */
    c.save(); c.strokeStyle = farbton(farbe, 1.25); c.lineWidth = 1.1; c.globalAlpha = 0.6; c.lineCap = "round";
    for (var st = 0; st < 2; st++) {
      var leg = st === 0 ? rig.legF : rig.legN;
      var a1 = loesePunkt(leg.start, leg.joint, 0.15), a2 = loesePunkt(leg.joint, leg.end, 0.85);
      c.beginPath(); c.moveTo(a1.x + 1.6, a1.y); c.lineTo(leg.joint.x + 1.6, leg.joint.y); c.lineTo(a2.x + 1.2, a2.y); c.stroke();
    }
    c.restore();
    /* Frackschöße hinter der Hüfte */
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    var tailW = Math.sin(t * 4 + (e.lauf || 0) * 3) * 2.0;
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.2; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.hipW * 0.46, -2); c.quadraticCurveTo(-cfg.hipW * 0.7 + tailW * 0.4, 10, -cfg.hipW * 0.62 + tailW, 23); c.lineTo(-cfg.hipW * 0.26 + tailW * 0.6, 18); c.lineTo(-cfg.hipW * 0.16, 1); c.closePath(); c.fill(); c.stroke();
    c.restore();
    /* Frack mit Weste */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    c.fillStyle = "#e9d9b4"; c.strokeStyle = STRICH; c.lineWidth = 1.05; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.24, -tl * 0.9); c.lineTo(cfg.chestW * 0.22, -tl * 0.9); c.lineTo(cfg.waistW * 0.26, -tl * 0.16); c.lineTo(0, -tl * 0.05); c.lineTo(-cfg.waistW * 0.26, -tl * 0.16); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8c24a";
    for (var vb = 0; vb < 3; vb++) { kreis(c, 1.0, -tl * (0.66 - vb * 0.17), 1.5); c.fill(); }
    /* Revers mit Goldkante */
    c.strokeStyle = "#e8c24a"; c.lineWidth = 1.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.38, -tl * 0.94); c.lineTo(-cfg.waistW * 0.2, -tl * 0.42);
    c.moveTo(cfg.chestW * 0.38, -tl * 0.94); c.lineTo(cfg.waistW * 0.2, -tl * 0.42); c.stroke();
    c.strokeStyle = farbton(farbe, 0.5); c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.42, -tl * 0.94); c.lineTo(-cfg.waistW * 0.24, -tl * 0.42);
    c.moveTo(cfg.chestW * 0.42, -tl * 0.94); c.lineTo(cfg.waistW * 0.24, -tl * 0.42); c.stroke();
    /* weiße Halsbinde + rote Fliege */
    c.fillStyle = "#f6f2e8"; c.strokeStyle = STRICH; c.lineWidth = 0.95;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.3, -tl * 0.98); c.lineTo(0, -tl * 0.8); c.lineTo(cfg.chestW * 0.3, -tl * 0.98); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = futter; c.strokeStyle = STRICH; c.lineWidth = 0.85;
    c.beginPath(); c.moveTo(0, -tl * 0.88); c.lineTo(-6.4, -tl * 0.95); c.lineTo(-6.4, -tl * 0.79); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -tl * 0.88); c.lineTo(6.4, -tl * 0.95); c.lineTo(6.4, -tl * 0.79); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e04a62"; kreis(c, 0, -tl * 0.88, 1.9); c.fill(); c.stroke();
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, farbe2, farbe2, "glove", farHand, 0.95, true);
    zeichneHals(c, rig, cfg, haut);
    /* Kopf mit Zylinder */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.42, -r * 0.04, r * 0.56, Math.PI * 0.6, Math.PI * 1.62); c.fill(); c.stroke();
    c.beginPath(); c.arc(-r * 0.86, r * 0.24, r * 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.76), farbton(haut, 1.14));
    kopfGesicht(c, r, haut, farbton(haut, 0.76), {
      face: gegnerGesicht(e, "zauberer"), boese: true, iris: "#6a5a8a", braue: style.hair, dickeBraue: 0.2, blick: 0.34, keinMund: true
    });
    /* Schnurrbart und Spitzbart */
    c.fillStyle = "#c9c9d2"; c.strokeStyle = STRICH; c.lineWidth = 0.95; c.lineJoin = "round";
    c.beginPath(); c.moveTo(r * 0.22, r * 0.44); c.quadraticCurveTo(r * 0.6, r * 0.3, r * 0.98, r * 0.42);
    c.quadraticCurveTo(r * 1.28, r * 0.36, r * 1.42, r * 0.56); c.quadraticCurveTo(r * 0.96, r * 0.58, r * 0.6, r * 0.6);
    c.quadraticCurveTo(r * 0.16, r * 0.68, -r * 0.1, r * 0.48); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(r * 0.32, r * 0.86); c.quadraticCurveTo(r * 0.6, r * 1.08, r * 0.46, r * 1.42); c.quadraticCurveTo(r * 0.3, r * 1.1, r * 0.14, r * 0.94); c.closePath(); c.fill(); c.stroke();
    var zs = gegnerGesicht(e, "zauberer");
    if (zs === "strike" || zs === "hurt" || zs === "shout") {
      c.fillStyle = "#3a1a22"; c.beginPath(); c.ellipse(r * 0.58, r * 0.72, r * 0.2, r * 0.14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    /* hoher Zylinder */
    c.save(); c.rotate(-0.07);
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.3; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-r * 0.86, -r * 0.6); c.lineTo(-r * 0.94, -r * 2.36);
    c.quadraticCurveTo(0, -r * 2.56, r * 0.94, -r * 2.36); c.lineTo(r * 0.86, -r * 0.6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#4a2f7a";
    c.beginPath(); c.ellipse(0, -r * 2.36, r * 0.94, r * 0.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#e8c24a";
    c.beginPath(); c.moveTo(-r * 0.85, -r * 1.0); c.lineTo(r * 0.85, -r * 1.0); c.lineTo(r * 0.83, -r * 1.36); c.lineTo(-r * 0.83, -r * 1.36); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff2b0"; c.save(); c.translate(0, -r * 1.18);
    c.beginPath(); for (var ms = 0; ms < 8; ms++) { var ma = ms * Math.PI / 4, mr = ms % 2 === 0 ? 4.4 : 1.8; if (ms === 0) c.moveTo(Math.cos(ma) * mr, Math.sin(ma) * mr); else c.lineTo(Math.cos(ma) * mr, Math.sin(ma) * mr); } c.closePath(); c.fill(); c.restore();
    c.strokeStyle = rgba("#ffffff", 0.2); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-r * 0.5, -r * 1.5); c.lineTo(-r * 0.56, -r * 2.24); c.stroke();
    /* Krempe */
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath(); c.ellipse(0, -r * 0.62, r * 1.36, r * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#4a2f7a";
    c.beginPath(); c.ellipse(0, -r * 0.62, r * 0.86, r * 0.16, 0, 0, Math.PI * 2); c.fill();
    c.restore();
    c.restore();
    /* Zauberstab */
    zeichneArm(c, rig, "N", cfg, farbe, farbe2, "glove", nearHand, 0.95, false);
    if (!e._propWeg) zeichneZauberstab(c, rig.armN.end, neuPropW(e, -0.8, -1.55, 0.05, 0.5), 1.0);
    c.restore();
  };

  G.zeichneKellner = function (c, e, t, walk, zust) {
    var f = beginneFigur(c, e, "kellner", t);
    var cfg = f.cfg, style = f.style, rig = f.rig, pose = f.pose;
    var haut = e.haut || "#e0b083", farbe = e.farbe || "#2f7d74";
    style.skin = haut;
    var farbe2 = farbton(farbe, 0.68), hemd = "#f6f2e8";
    var farHand = { haupt: farbton(haut, 0.86), schatten: farbton(haut, 0.7) };
    var nearHand = { haupt: haut, schatten: farbton(haut, 0.76) };
    var farVorn = rig.armF.end.x > 15;
    if (!farVorn) zeichneArm(c, rig, "F", cfg, hemd, farbton(hemd, 0.86), "bare", farHand, 0.9, true);
    zeichneBeineLang(c, rig, cfg, style, style.pants, style.pants, "shoe");
    /* Bügelfalten */
    c.save(); c.strokeStyle = rgba("#ffffff", 0.14); c.lineWidth = 0.9; c.lineCap = "round";
    for (var bf = 0; bf < 2; bf++) {
      var leg = bf === 0 ? rig.legF : rig.legN;
      var a1 = loesePunkt(leg.start, leg.joint, 0.15), a2 = loesePunkt(leg.joint, leg.end, 0.6);
      c.beginPath(); c.moveTo(a1.x + 1.5, a1.y); c.lineTo(leg.joint.x + 1.5, leg.joint.y); c.lineTo(a2.x + 1.5, a2.y); c.stroke();
    }
    c.restore();
    /* Weste über weißem Hemd */
    zeichneRumpfFarbe(c, rig, cfg, farbe, farbe2);
    c.save();
    c.translate(rig.hip.x, rig.hip.y); c.rotate(rig.lean);
    var tl = cfg.torsoLen;
    /* weißer Hemdkragen */
    c.fillStyle = hemd; c.strokeStyle = STRICH; c.lineWidth = 1.0; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-cfg.chestW * 0.28, -tl * 0.98); c.lineTo(0, -tl * 0.72); c.lineTo(cfg.chestW * 0.28, -tl * 0.98);
    c.lineTo(cfg.chestW * 0.15, -tl * 1.0); c.lineTo(0, -tl * 0.86); c.lineTo(-cfg.chestW * 0.15, -tl * 1.0); c.closePath(); c.fill(); c.stroke();
    /* V-Ausschnitt der Weste */
    c.fillStyle = hemd;
    c.beginPath(); c.moveTo(-cfg.chestW * 0.22, -tl * 0.96); c.lineTo(cfg.chestW * 0.22, -tl * 0.96); c.lineTo(0.6, -tl * 0.44); c.closePath(); c.fill(); c.stroke();
    /* kleine schwarze Fliege */
    c.fillStyle = "#1f232b"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(0, -tl * 0.82); c.lineTo(-5.2, -tl * 0.88); c.lineTo(-5.2, -tl * 0.74); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(0, -tl * 0.82); c.lineTo(5.2, -tl * 0.88); c.lineTo(5.2, -tl * 0.74); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#3a3f48"; kreis(c, 0, -tl * 0.82, 1.4); c.fill();
    /* Westenknöpfe und Spitze */
    c.fillStyle = "#e8c24a";
    for (var vb = 0; vb < 3; vb++) { kreis(c, 0.8, -tl * (0.55 - vb * 0.16), 1.35); c.fill(); }
    c.fillStyle = farbe2; c.strokeStyle = STRICH; c.lineWidth = 1.0;
    c.beginPath(); c.moveTo(-cfg.waistW * 0.42, -tl * 0.14); c.lineTo(-cfg.waistW * 0.1, -tl * 0.14); c.lineTo(-cfg.waistW * 0.18, 2.4); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cfg.waistW * 0.42, -tl * 0.14); c.lineTo(cfg.waistW * 0.1, -tl * 0.14); c.lineTo(cfg.waistW * 0.18, 2.4); c.closePath(); c.fill(); c.stroke();
    /* Namensschild */
    c.fillStyle = "#ffe28a"; c.strokeStyle = STRICH; c.lineWidth = 0.7;
    rr(c, -cfg.chestW * 0.34, -tl * 0.6, 6.2, 3.2, 0.8); c.fill(); c.stroke();
    /* weißes Handtuch über dem Unterarm */
    c.restore();
    if (farVorn) zeichneArm(c, rig, "F", cfg, hemd, farbton(hemd, 0.86), "bare", farHand, 0.9, true);
    {
      var armT = rig.armF;
      var tw = loesePunkt(armT.joint, armT.end, 0.58);
      c.save(); c.translate(tw.x, tw.y); c.rotate(0.5);
      c.fillStyle = hemd; c.strokeStyle = STRICH; c.lineWidth = 1.1; c.lineJoin = "round";
      c.beginPath(); c.moveTo(-3.2, -2.4); c.lineTo(3.2, -2.4); c.lineTo(4.0, 9.0); c.lineTo(0.6, 7.4); c.lineTo(-2.4, 10.2); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = rgba("#000000", 0.12); c.lineWidth = 0.8; c.beginPath(); c.moveTo(-0.6, -1.6); c.lineTo(-0.2, 6.6); c.stroke();
      c.restore();
    }
    zeichneHals(c, rig, cfg, haut);
    /* Kopf mit gescheitelter Frisur und Schnurrbart */
    c.save();
    c.translate(rig.kopf.x, rig.kopf.y); c.rotate(rig.kopfWinkel);
    var r = cfg.headR;
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 1.05;
    c.beginPath(); c.arc(-r * 0.2, -r * 0.16, r * 0.9, Math.PI * 0.8, Math.PI * 1.84); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-r * 0.84, -r * 0.4); c.quadraticCurveTo(-r * 0.4, -r * 1.26, r * 0.46, -r * 0.96); c.quadraticCurveTo(r * 0.5, -r * 0.8, r * 0.2, -r * 0.8); c.quadraticCurveTo(-r * 0.3, -r * 0.94, -r * 0.84, -r * 0.4); c.closePath(); c.fill(); c.stroke();
    kopfForm(c, "human", r, haut, farbton(haut, 0.78), farbton(haut, 1.14));
    var ks2 = gegnerGesicht(e, "kellner");
    kopfGesicht(c, r, haut, farbton(haut, 0.78), {
      face: ks2, boese: true, iris: "#4a3a2a", braue: style.hair, dickeBraue: 0.13, blick: 0.32,
      laecheln: ks2 === "guard" || ks2 === "windup", mundFarbe: "#7a3a34"
    });
    /* gezwirbelter Schnurrbart */
    c.fillStyle = style.hair; c.strokeStyle = STRICH; c.lineWidth = 0.9; c.lineJoin = "round";
    c.beginPath(); c.moveTo(r * 0.26, r * 0.44); c.quadraticCurveTo(r * 0.58, r * 0.3, r * 0.94, r * 0.42);
    c.quadraticCurveTo(r * 1.18, r * 0.38, r * 1.26, r * 0.6); c.quadraticCurveTo(r * 0.94, r * 0.56, r * 0.6, r * 0.58); c.quadraticCurveTo(r * 0.2, r * 0.68, -r * 0.06, r * 0.46); c.closePath(); c.fill(); c.stroke();
    c.restore();
    zeichneArm(c, rig, "N", cfg, hemd, farbton(hemd, 0.86), "bare", nearHand, 0.94, false);
    /* Manschette */
    c.strokeStyle = farbe; c.lineWidth = 1.8; c.lineCap = "round";
    var mk = loesePunkt(rig.armN.joint, rig.armN.end, 0.9);
    c.beginPath(); c.moveTo(mk.x - 2.6, mk.y + 2.0); c.lineTo(mk.x + 2.6, mk.y - 2.0); c.stroke();
    if (!e._propWeg) zeichneTablettProp(c, rig.armN.end, neuPropW(e, 0, -0.55, 0.25, 0.5), 1.0);
    c.restore();
  };

  /* --- fig-spez-core.js --- */
  /* ------------------------------------------------- Gegner-Spezialangriffe
     Gemeinsamer Rahmen für alle Gegner-Spezialmoves. Die Teile A/B/C
     registrieren je Typ Pose, Hintergrund- und Vordergrundeffekte.
     Posen und Effekte laufen in lokalen Figureneinheiten (Ursprung = Fußpunkt
     am Boden, x nach vorn, y negativ nach oben). */
  var GEGNER_SPEZ_POSEN = {};
  var GEGNER_SPEZ_HINTER = {};
  var GEGNER_SPEZ_VORN = {};
  var GEGNER_SPEZ_FIGUR = {};
  var FX_BLICK = 1;

  function fxRing(c, x, y, r, farbe, alpha, lw) {
    if (!(r > 0) || !(alpha > 0)) return;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.strokeStyle = farbe || "#ffd34a";
    c.lineWidth = lw || 1.6;
    c.beginPath();
    c.ellipse(x || 0, y || 0, r, r * 0.32, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  function fxBogen(c, cx, cy, r, a0, a1, farbe, alpha, lw) {
    if (!(r > 0) || !(alpha > 0)) return;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.strokeStyle = farbe || "#ffd34a";
    c.lineWidth = lw || 2;
    c.lineCap = "round";
    c.beginPath();
    c.arc(cx || 0, cy || 0, r, a0, a1);
    c.stroke();
    c.restore();
  }

  function fxStern(c, x, y, r, farbe, alpha, punkte, dreh) {
    if (!(r > 0) || !(alpha > 0)) return;
    var n = Math.max(3, punkte || 4);
    var d = dreh || 0;
    c.save();
    c.translate(x || 0, y || 0);
    c.rotate(d);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.fillStyle = farbe || "#ffe28a";
    c.strokeStyle = farbe || "#ffe28a";
    c.lineWidth = 0.9;
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var rr2 = i % 2 === 0 ? r : r * 0.42;
      var a = (i * Math.PI) / n;
      if (i === 0) c.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      else c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function fxStrich(c, x1, y1, x2, y2, farbe, alpha, lw) {
    if (!(alpha > 0)) return;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.strokeStyle = farbe || "#fff3c0";
    c.lineWidth = lw || 1.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  }

  function fxWolke(c, x, y, r, farbe, alpha, anzahl) {
    if (!(r > 0) || !(alpha > 0)) return;
    var n = Math.max(1, anzahl || 4);
    c.save();
    c.fillStyle = farbe || "#e8e0d0";
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + 0.4;
      var d = r * (0.42 + (i % 2) * 0.3);
      c.globalAlpha = Math.max(0, Math.min(1, alpha * (0.7 + (i % 3) * 0.12)));
      c.beginPath();
      c.arc((x || 0) + Math.cos(a) * d, (y || 0) + Math.sin(a) * d * 0.62, r * (0.55 + (i % 2) * 0.25), 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function fxFunke(c, x, y, farbe, alpha) {
    if (!(alpha > 0)) return;
    c.save();
    c.translate(x || 0, y || 0);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.strokeStyle = farbe || "#fff3c0";
    c.lineWidth = 1.5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-5, 0); c.lineTo(5, 0);
    c.moveTo(0, -5); c.lineTo(0, 5);
    c.moveTo(-2.6, -2.6); c.lineTo(2.6, 2.6);
    c.moveTo(2.6, -2.6); c.lineTo(-2.6, 2.6);
    c.stroke();
    c.restore();
  }

  function fxZacken(c, x, y, r, farbe, alpha, n) {
    if (!(r > 0) || !(alpha > 0)) return;
    var anzahl = Math.max(3, n || 5);
    c.save();
    c.translate(x || 0, y || 0);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.strokeStyle = farbe || "#fff3c0";
    c.lineWidth = 1.6;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.beginPath();
    for (var i = 0; i < anzahl; i++) {
      var a = (i / anzahl) * Math.PI * 2;
      var rr2 = r * (i % 2 === 0 ? 1 : 0.52);
      var px = Math.cos(a) * rr2, py = Math.sin(a) * rr2;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.stroke();
    c.restore();
  }

  function fxText(c, text, x, y, farbe, groesse, alpha, dreh) {
    if (!(alpha > 0)) return;
    c.save();
    c.translate(x || 0, y || 0);
    c.rotate(dreh || 0);
    c.scale(FX_BLICK || 1, 1);
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.font = '900 ' + (groesse || 14) + 'px "Arial Black", Impact, sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.strokeStyle = "rgba(12,10,14,0.8)";
    c.lineWidth = (groesse || 14) * 0.22;
    c.strokeText(text, 0, 0);
    c.fillStyle = farbe || "#ffe28a";
    c.fillText(text, 0, 0);
    c.restore();
  }

  G.zeichneGegnerSpezial = function (c, e, x, t) {
    bossAura(c, e, x, t);
    var typ = e.typ, style = STILE[typ] || STILE.schlaeger, cfg = style.cfg;
    var phase = e.spezPhase || "haupt";
    var q = eins(e.spezQ != null ? e.spezQ : 0);
    var walk = Math.sin((e.lauf || 0) * 8);
    var info = {
      pose: null, dy: 0, dx: 0, rot: 0, pivot: cfg.standY * 0.8,
      propW: null, propWeg: false, rad: null, hy: cfg.standY,
      phase: phase, q: q
    };
    var pf = GEGNER_SPEZ_POSEN[typ];
    if (pf) {
      var r = pf(cfg, style, phase, q, e, t);
      if (r) info = r;
    }
    info.phase = phase;
    info.q = q;
    if (!info.pose) info.pose = basisPose(style, t);
    if (info.pivot == null) info.pivot = cfg.standY * 0.8;
    FX_BLICK = e.facing || 1;

    c.save();
    c.translate(x, BODEN);
    c.scale(e.facing || 1, 1);
    var hf = GEGNER_SPEZ_HINTER[typ];
    if (hf) hf(c, e, phase, q, t, cfg, info.dy || 0);

    c.save();
    c.translate(info.dx || 0, info.dy || 0);
    if (info.rot) {
      c.translate(0, info.pivot);
      c.rotate(info.rot);
      c.translate(0, -info.pivot);
    }
    var altPose = e._spezPose, altW = e._propW, altWeg = e._propWeg, altRad = e._radOff;
    e._spezPose = info.pose;
    if (info.propW != null) e._propW = info.propW; else delete e._propW;
    if (info.propWeg) e._propWeg = true; else delete e._propWeg;
    if (info.rad != null) e._radOff = info.rad; else delete e._radOff;

    var ff = GEGNER_SPEZ_FIGUR[typ];
    if (ff) ff(c, e, t, info);
    else zeichneGegnerFigur(c, e, t, walk, e.zustand);

    e._spezPose = altPose;
    if (altW != null) e._propW = altW; else delete e._propW;
    if (altWeg) e._propWeg = altWeg; else delete e._propWeg;
    if (altRad != null) e._radOff = altRad; else delete e._radOff;
    c.restore();

    var vf = GEGNER_SPEZ_VORN[typ];
    if (vf) vf(c, e, phase, q, t, cfg, info.dy || 0);
    c.restore();
    FX_BLICK = 1;

    /* Bei Sprung-Spezials (z. B. König) wandert die Leiste mit nach oben. */
    var dyB = Math.min(0, info.dy || 0);
    hpBalken(c, e, x, BODEN - e.hoehe - 18 + dyB);
    if (!e.tot && phase === "vor") {
      var farbe = e.spezFarbe || "#ffd34a";
      var name = e.spezName || (LEVEL_TYP_NAME(typ));
      if (name) {
        var puls = 0.72 + 0.28 * Math.sin(t * 18);
        c.save();
        c.font = '900 12px "Arial Black", Impact, sans-serif';
        c.textAlign = "center";
        c.textBaseline = "middle";
        var tw = c.measureText(name).width + 18;
        var bx = x - tw / 2, by = BODEN - e.hoehe - 44 + dyB;
        c.globalAlpha = 0.92;
        c.fillStyle = "rgba(10,12,16,0.82)";
        rr(c, bx, by - 10, tw, 20, 7); c.fill();
        c.strokeStyle = farbe; c.lineWidth = 1.6; c.stroke();
        c.globalAlpha = puls;
        c.fillStyle = farbe;
        c.fillText(name, x, by + 0.5);
        c.restore();
      }
    }
  };

  function LEVEL_TYP_NAME(typ) {
    try {
      var t = window.BopLevel && window.BopLevel.TYPEN && window.BopLevel.TYPEN[typ];
      return t && t.spezial ? t.spezial : "";
    } catch (err) { return ""; }
  }

  /* Neue Spezialprojektile. Der Aufrufer hat bereits an (x, BODEN+y) übersetzt
     und um q.dreh gedreht. Rückgabe true = gezeichnet. */
  G.zeichneSpezialProjektil = function (c, q) {
    var art = q && q.art;
    if (art !== "drache" && art !== "riss" && art !== "essen" && art !== "papier" && art !== "tablett" && art !== "krone" && art !== "faust" && art !== "welle") return false;
    var R = q.r || 15;
    var qq = Math.max(0, Math.min(1, q.alter || 0));
    c.save();
    c.translate(0, art === "riss" ? 0 : -9);
    if (art === "drache") {
      var fl = 10 + Math.sin(qq * 22) * 6;
      /* Feuerschweif */
      c.fillStyle = "rgba(255,140,40,0.85)";
      c.beginPath();
      c.moveTo(-R * 0.5, -R * 0.25);
      c.quadraticCurveTo(-R * 1.4 - fl, -R * 0.7, -R * 1.9 - fl, 0);
      c.quadraticCurveTo(-R * 1.3, R * 0.7, -R * 0.5, R * 0.35);
      c.closePath(); c.fill();
      c.fillStyle = "rgba(255,225,90,0.9)";
      c.beginPath();
      c.moveTo(-R * 0.5, -R * 0.1);
      c.quadraticCurveTo(-R * 1.1, -R * 0.3, -R * 1.35 - fl * 0.5, 0);
      c.quadraticCurveTo(-R, R * 0.35, -R * 0.5, R * 0.2);
      c.closePath(); c.fill();
      /* Kopf */
      c.fillStyle = "#e2472c"; c.strokeStyle = "#7a1d12"; c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-R * 0.55, -R * 0.62);
      c.quadraticCurveTo(R * 0.25, -R * 0.85, R * 0.98, -R * 0.3);
      c.lineTo(R * 0.72, -R * 0.05);
      c.lineTo(R * 0.95, R * 0.18);
      c.lineTo(R * 0.45, R * 0.52);
      c.quadraticCurveTo(-R * 0.2, R * 0.72, -R * 0.6, R * 0.35);
      c.closePath(); c.fill(); c.stroke();
      /* Hörner */
      c.fillStyle = "#ffd77a";
      c.beginPath(); c.moveTo(-R * 0.18, -R * 0.68); c.lineTo(-R * 0.5, -R * 1.22); c.lineTo(R * 0.08, -R * 0.74); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-R * 0.5, -R * 0.5); c.lineTo(-R * 0.92, -R * 0.95); c.lineTo(-R * 0.56, -R * 0.26); c.closePath(); c.fill();
      /* Auge und Zahn */
      c.fillStyle = "#fff6c8";
      c.beginPath(); c.ellipse(R * 0.3, -R * 0.34, R * 0.17, R * 0.12, -0.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#20140f";
      c.beginPath(); c.arc(R * 0.35, -R * 0.34, R * 0.065, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff6c8";
      c.beginPath(); c.moveTo(R * 0.5, R * 0.16); c.lineTo(R * 0.62, R * 0.34); c.lineTo(R * 0.42, R * 0.3); c.closePath(); c.fill();
    } else if (art === "riss") {
      /* Aufreißender Bodenriss mit glühender Kante */
      var w = R * 0.95, h = R * 0.52;
      c.fillStyle = "rgba(10,7,5,0.5)";
      c.beginPath(); c.ellipse(0, 4, w * 1.15, R * 0.24, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#1b120c"; c.strokeStyle = "#ff9a3c"; c.lineWidth = 2.4; c.lineJoin = "round";
      c.beginPath();
      c.moveTo(-w, 3);
      c.lineTo(-w * 0.62, -h * 0.72);
      c.lineTo(-w * 0.28, -h * 0.28);
      c.lineTo(0, -h);
      c.lineTo(w * 0.3, -h * 0.42);
      c.lineTo(w * 0.68, -h * 0.78);
      c.lineTo(w, 3);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ffe08a";
      c.beginPath(); c.moveTo(-w * 0.36, 1); c.lineTo(-w * 0.08, -h * 0.62); c.lineTo(w * 0.1, -h * 0.2); c.lineTo(w * 0.36, 1); c.closePath(); c.fill();
    } else if (art === "essen") {
      /* Fliegende Frikadelle mit Dampf */
      c.fillStyle = "#8a4a24"; c.strokeStyle = "#4a2410"; c.lineWidth = 1.3;
      c.beginPath(); c.ellipse(-2, 0, R * 0.88, R * 0.72, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#b06432";
      c.beginPath(); c.ellipse(-3, -3, R * 0.72, R * 0.54, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(255,220,150,0.55)";
      c.beginPath(); c.ellipse(-R * 0.32, -R * 0.28, R * 0.24, R * 0.14, -0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#4f9a3a";
      for (var es = 0; es < 3; es++) {
        c.beginPath(); c.arc(-R * 0.34 + es * R * 0.32, R * 0.05 + (es % 2) * R * 0.22 - 4, R * 0.1, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 1.4; c.lineCap = "round";
      c.beginPath(); c.moveTo(-R * 0.3, -R * 0.95); c.quadraticCurveTo(-R * 0.55, -R * 1.25, -R * 0.3, -R * 1.5); c.stroke();
      c.beginPath(); c.moveTo(R * 0.2, -R * 0.9); c.quadraticCurveTo(-R * 0.05, -R * 1.2, R * 0.2, -R * 1.45); c.stroke();
    } else if (art === "papier") {
      /* Flatterndes Dokument */
      c.rotate(Math.sin(qq * 16) * 0.22);
      c.fillStyle = "#fff6dc"; c.strokeStyle = "#8a7a58"; c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(-R * 0.82, -R * 0.95);
      c.lineTo(R * 0.82, -R * 0.8);
      c.lineTo(R * 0.7, R * 0.95);
      c.lineTo(-R * 0.76, R * 0.8);
      c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "rgba(70,60,45,0.55)"; c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-R * 0.52, -R * 0.5); c.lineTo(R * 0.5, -R * 0.38);
      c.moveTo(-R * 0.52, -R * 0.14); c.lineTo(R * 0.42, -R * 0.04);
      c.moveTo(-R * 0.52, R * 0.22); c.lineTo(R * 0.52, R * 0.3);
      c.moveTo(-R * 0.52, R * 0.55); c.lineTo(R * 0.18, R * 0.6);
      c.stroke();
      c.fillStyle = "#d83a3a";
      c.beginPath(); c.arc(R * 0.46, R * 0.62, R * 0.13, 0, Math.PI * 2); c.fill();
    } else if (art === "tablett") {
      /* Silbernes Tablett mit Glocke */
      c.rotate(Math.sin(qq * 12) * 0.16);
      c.fillStyle = "#c9d2dc"; c.strokeStyle = "#5a636e"; c.lineWidth = 1.2;
      c.beginPath(); c.ellipse(0, R * 0.62, R * 1.1, R * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#e6edf4";
      c.beginPath(); c.arc(0, R * 0.56, R * 0.7, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ffd34a";
      c.beginPath(); c.arc(0, R * 0.56 - R * 0.7, R * 0.16, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 1.4;
      c.beginPath(); c.arc(-R * 0.2, R * 0.36, R * 0.42, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
    } else if (art === "welle") {
      /* Bier-/Schaumwelle am Boden */
      c.fillStyle = "#e8a52e"; c.strokeStyle = "#8a5a12"; c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-R * 0.95, R * 0.18);
      c.quadraticCurveTo(-R * 0.5, -R * 0.72 - Math.sin(qq * 14) * 3, R * 0.1, -R * 0.5);
      c.quadraticCurveTo(R * 0.55, -R * 0.92, R * 0.98, -R * 0.2);
      c.quadraticCurveTo(R * 0.7, R * 0.2, R * 0.95, R * 0.42);
      c.quadraticCurveTo(0, R * 0.62, -R * 0.95, R * 0.18);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#fff3c8";
      for (var wb = 0; wb < 4; wb++) {
        c.beginPath(); c.arc(-R * 0.62 + wb * R * 0.42, -R * (0.25 + (wb % 2) * 0.18), R * 0.19, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = "rgba(255,246,220,0.85)";
      c.beginPath(); c.ellipse(-R * 0.2, -R * 0.3, R * 0.34, R * 0.12, -0.2, 0, Math.PI * 2); c.fill();
    } else if (art === "faust") {
      /* Riesen-Boxhandschuh aus dem Zauberhut */
      c.rotate(Math.sin(qq * 10) * 0.16);
      c.fillStyle = "rgba(255,225,120,0.4)";
      c.beginPath(); c.arc(-R * 0.2, R * 0.05, R * 1.25, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ff4fa8"; c.strokeStyle = "#6e1748"; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(R * 0.12, 0, R * 0.82, R * 0.68, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(R * 0.5, -R * 0.34, R * 0.38, R * 0.34, 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#fff3dc"; c.strokeStyle = "#8a7a64"; c.lineWidth = 1.2;
      rr(c, -R * 0.98, -R * 0.52, R * 0.5, R * 1.04, 5); c.fill(); c.stroke();
      c.strokeStyle = "rgba(110,23,72,0.45)"; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(R * 0.08, -R * 0.58); c.quadraticCurveTo(R * 0.32, 0, R * 0.08, R * 0.58); c.stroke();
      c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 2;
      c.beginPath(); c.arc(R * 0.02, -R * 0.1, R * 0.44, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
      c.fillStyle = "#ffe14a";
      c.beginPath(); c.moveTo(R * 0.86, -R * 0.92); c.lineTo(R * 0.6, -R * 1.25); c.lineTo(R * 0.98, -R * 1.18); c.lineTo(R * 1.16, -R * 1.48); c.lineTo(R * 1.18, -R * 0.98); c.closePath(); c.fill();
    } else if (art === "krone") {
      c.fillStyle = "#ffd34a"; c.strokeStyle = "#8a6210"; c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-R, R * 0.55); c.lineTo(-R * 1.05, -R * 0.55); c.lineTo(-R * 0.45, 0);
      c.lineTo(0, -R * 0.9); c.lineTo(R * 0.45, 0); c.lineTo(R * 1.05, -R * 0.55);
      c.lineTo(R, R * 0.55); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#e5484a";
      c.beginPath(); c.arc(0, R * 0.12, R * 0.17, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#4aa8e8";
      c.beginPath(); c.arc(-R * 0.5, R * 0.22, R * 0.11, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(R * 0.5, R * 0.22, R * 0.11, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    return true;
  };

  /* --- fig-spez-teil-a.js --- */
  /* Spezialangriffe Teil A: Schläger, Hund, Gorilla, Zwerg, Basketballer, Bierbauch, Karate, Biker */

  function sA_pose(style, over) { return poseMit(basisPose(style, 0), over); }
  function sA_mix(a, b, w) { return poseMisch(a, b, glatt(eins(w))); }
  function sA_tremble(t, amp, q) { return Math.sin(t * 42) * amp * eins(q); }

  /* ------------------------------------------------------------- Schläger */
  GEGNER_SPEZ_POSEN.schlaeger = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, 0);
    var wind = sA_pose(style, {
      hx: -3, hy: sy + 2.5 + sA_tremble(t, 0.5, q), lean: -0.20, head: -0.04,
      handN: [-7, sy - 34], handF: [12, sy - 24], footN: [7, -3.2], footF: [-8, -3.2]
    });
    var spin = sA_pose(style, {
      hx: 0, hy: sy + 1.0, lean: 0.05, head: 0.02,
      handN: [32, sy - 22], handF: [22, sy - 24], footN: [8, -3.2], footF: [-8, -3.2]
    });
    var follow = sA_pose(style, {
      hx: 1, hy: sy + 2.0, lean: 0.24, head: 0.05,
      handN: [26, sy - 8], handF: [10, sy - 20], footN: [9, -3.2], footF: [-9, -3.2]
    });
    var pose = base, dy = 0, dx = 0, rot = 0, pivot = -46, propW = -0.45, propWeg = false;
    if (phase === "vor") {
      if (q < 0.8) pose = sA_mix(base, wind, q / 0.8);
      else pose = sA_mix(wind, spin, (q - 0.8) / 0.2);
      propW = q < 0.75 ? lerp(-0.45, -2.1, glatt(q / 0.75)) : lerp(-2.1, -1.2, (q - 0.75) / 0.25);
    } else if (phase === "haupt") {
      pose = sA_mix(wind, spin, Math.min(1, q / 0.12));
      rot = q * Math.PI * 4;
      dy = -Math.sin(q * Math.PI) * 3.2;
      propW = 0.25 + Math.sin(q * Math.PI * 2) * 0.12;
    } else {
      if (q < 0.34) pose = sA_mix(spin, follow, q / 0.34);
      else pose = sA_mix(follow, base, (q - 0.34) / 0.66);
      propW = lerp(0.3, -0.45, glatt(q));
    }
    return { pose: pose, dy: dy, dx: dx, rot: rot, pivot: pivot, propW: propW, propWeg: propWeg };
  };
  GEGNER_SPEZ_HINTER.schlaeger = function (c, e, phase, q, t, cfg, dy) {
    var rot = 0, alpha = 0;
    if (phase === "vor") {
      fxRing(c, 0, 0, 38 + 30 * glatt(q), "#ffb84a", 0.3 + 0.15 * q, 1.6);
      for (var k = 0; k < 6; k++) {
        var ka = k * 1.047 + t * 1.5;
        fxStrich(c, Math.cos(ka) * 46, Math.sin(ka) * 9 - 2, Math.cos(ka) * 54, Math.sin(ka) * 10 - 2, "#ffd34a", 0.32 * q, 1.4);
      }
    } else if (phase === "haupt") {
      rot = q * Math.PI * 4; alpha = 0.62;
      fxRing(c, 0, 0, 62 + 8 * Math.sin(q * Math.PI), "#ffb84a", 0.28, 2.0);
      fxBogen(c, 0, -46, 68, rot - 1.5, rot + 0.25, "#ffd34a", alpha, 4.2);
      fxBogen(c, 0, -46, 58, rot + 1.2, rot + 2.4, "#ff8f5e", alpha * 0.8, 2.8);
      fxBogen(c, 0, -46, 46, rot - 0.4, rot + 1.0, "#fff3c0", alpha * 0.45, 1.6);
    } else {
      alpha = 0.54 * (1 - q);
      fxRing(c, 0, 0, 72 - 14 * q, "#ffb84a", 0.25 * (1 - q), 1.8);
      fxBogen(c, 0, -46, 66, -1.9, -0.4, "#ffd34a", alpha, 3.0);
      fxBogen(c, 0, -46, 54, 0.4, 1.7, "#ff8f5e", alpha * 0.8, 2.2);
    }
  };
  GEGNER_SPEZ_VORN.schlaeger = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxFunke(c, -10, cfg.standY - 36 + Math.sin(t * 18) * 1.5, "#ffe28a", 0.55 + 0.3 * q);
      if (q > 0.55) fxStern(c, -8, cfg.standY - 38, 4.5 + Math.sin(t * 24), "#fff3c0", 0.65, 4, t * 3);
    } else if (phase === "haupt") {
      var rot = q * Math.PI * 4;
      for (var s = 0; s < 6; s++) {
        var sa = rot + s * 1.047;
        fxStern(c, Math.cos(sa) * 64, -46 + Math.sin(sa) * 32, 4.2 + (s % 2) * 2.2, s % 2 ? "#ffe28a" : "#ff9a4a", 0.8, 4, sa * 2 + t * 6);
      }
      fxFunke(c, 30, cfg.standY - 20, "#fff3c0", 0.75);
      fxFunke(c, -26, cfg.standY - 24, "#ffd34a", 0.6);
    } else {
      fxFunke(c, 24, cfg.standY - 20, "#ffe28a", 0.5 * (1 - q));
      if (q < 0.5) fxStern(c, 30, cfg.standY - 26, 4, "#ffd34a", 0.5 * (1 - q * 2), 4, q * 3);
    }
  };

  /* ----------------------------------------------------------------- Hund */
  function sA_dogBasis() {
    return { hx: 22, hy: -37, by: -31, rx: 22, ry: 11.5, tilt: 0, fN: [13, -2], fF: [15, -2], bN: [-15, -2], bF: [-18, -2], tail: [-39, -48], ear: 0.3, mouth: 0.25 };
  }
  function sA_dogMix(a, b, w) {
    w = eins(w);
    function L(x, y) { return lerp(x, y, w); }
    function A(x, y, i) { return [lerp(x[i], y[i], w), lerp(x[i + 1], y[i + 1], w)]; }
    return {
      hx: L(a.hx, b.hx), hy: L(a.hy, b.hy), by: L(a.by, b.by), rx: L(a.rx, b.rx), ry: L(a.ry, b.ry),
      tilt: L(a.tilt, b.tilt), fN: A(a.fN, b.fN, 0), fF: A(a.fF, b.fF, 0), bN: A(a.bN, b.bN, 0), bF: A(a.bF, b.bF, 0),
      tail: A(a.tail, b.tail, 0), ear: L(a.ear, b.ear), mouth: L(a.mouth, b.mouth)
    };
  }
  GEGNER_SPEZ_POSEN.dog = function (cfg, style, phase, q, e, t) {
    var sy = -32;
    return {
      pose: poseMit(basisPose(style || STILE.schlaeger, 0), { hy: sy, lean: 0.1, handN: [7, sy - 18], handF: [3, sy - 17] }),
      dy: 0, dx: 0, rot: 0, pivot: sy, propW: null, propWeg: true
    };
  };
  GEGNER_SPEZ_FIGUR.dog = function (c, e, t, info) {
    var phase = info.phase, q = eins(info.q || 0);
    var stand = sA_dogBasis();
    var crouch = { hx: 15, hy: -22, by: -24.5, rx: 23, ry: 10.5, tilt: 0.16, fN: [12, -2], fF: [18, -4], bN: [-15, -2], bF: [-20, -2], tail: [-36, -50], ear: 0.15, mouth: 0.6 };
    var leap = { hx: 32, hy: -31, by: -30, rx: 26, ry: 9.2, tilt: -0.03, fN: [31, -21], fF: [27, -16], bN: [-29, -24], bF: [-33, -20], tail: [-55, -33], ear: 1.0, mouth: 1 };
    var land = { hx: 21, hy: -24, by: -23, rx: 22.5, ry: 10.5, tilt: 0.1, fN: [20, -2], fF: [25, -5], bN: [-16, -3], bF: [-21, -2], tail: [-37, -44], ear: 0.5, mouth: 0.45 };
    var g;
    if (phase === "vor") g = sA_dogMix(stand, crouch, glatt(q));
    else if (phase === "haupt") g = sA_dogMix(crouch, leap, glatt(Math.min(1, q / 0.14)));
    else g = q < 0.35 ? sA_dogMix(leap, land, glatt(q / 0.35)) : sA_dogMix(land, stand, glatt((q - 0.35) / 0.65));
    var fur = e.farbe || "#a9703c", furD = farbton(fur, 0.72), hell = e.haut || "#c98b52", hellH = farbton(hell, 1.16);
    var dy = phase === "haupt" ? -4 - Math.sin(Math.min(1, q / 0.3) * Math.PI) * 6 : 0;
    var wag = (phase === "vor" || phase === "nach") ? Math.sin(t * 15) * 3.5 * (1 - Math.abs(q - 0.5)) : 0;
    function bein(ax, ay, p, col, pfoteCol, vorn) {
      var kx = lerp(ax, p[0], 0.5) + (vorn ? 3.4 : -4.0);
      var ky = lerp(ay, p[1], 0.5) - 1.6;
      glied(c, [{ x: ax, y: ay }, { x: kx, y: ky }, { x: p[0], y: p[1] }], vorn ? 6.4 : 7.6, col);
      c.fillStyle = pfoteCol; c.strokeStyle = STRICH; c.lineWidth = 1.15;
      c.beginPath(); c.ellipse(p[0] + 2.8, p[1] - 1.5, 4.8, 2.7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.save();
    c.translate(0, dy);
    /* Rute */
    c.strokeStyle = STRICH; c.lineWidth = 8.0; c.lineCap = "round";
    c.beginPath(); c.moveTo(-g.rx + 3, g.by - 3); c.quadraticCurveTo(lerp(-g.rx, g.tail[0], 0.55) - 4, lerp(g.by, g.tail[1], 0.4) + wag * 0.3, g.tail[0], g.tail[1] + wag); c.stroke();
    c.strokeStyle = fur; c.lineWidth = 5.4;
    c.beginPath(); c.moveTo(-g.rx + 3, g.by - 3); c.quadraticCurveTo(lerp(-g.rx, g.tail[0], 0.55) - 4, lerp(g.by, g.tail[1], 0.4) + wag * 0.3, g.tail[0], g.tail[1] + wag); c.stroke();
    c.strokeStyle = farbton(fur, 1.28); c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(lerp(-g.rx, g.tail[0], 0.75), lerp(g.by, g.tail[1], 0.75) + wag * 0.7); c.lineTo(g.tail[0], g.tail[1] + wag); c.stroke();
    /* Ferne Beine */
    bein(-16, g.by + 1, g.bF, furD, farbton(fur, 1.03), false);
    bein(12, g.by - 1, g.fF, furD, farbton(fur, 1.03), true);
    /* Rumpf */
    c.save();
    c.translate(0, g.by); c.rotate(g.tilt);
    c.fillStyle = fur; c.strokeStyle = STRICH; c.lineWidth = 1.5; c.lineJoin = "round";
    c.beginPath(); c.ellipse(0, 0, g.rx, g.ry, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = hell;
    c.beginPath(); c.ellipse(1, g.ry * 0.55, g.rx * 0.78, 4.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgba(furD, 0.45);
    c.beginPath(); c.ellipse(-4, -g.ry * 0.55, g.rx * 0.62, 3.8, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = rgba("#ffffff", 0.24); c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-g.rx * 0.7, -g.ry * 0.76); c.quadraticCurveTo(-4, -g.ry * 1.12, g.rx * 0.52, -g.ry * 0.74); c.stroke();
    c.restore();
    /* Nahbeine */
    bein(-14, g.by + 3, g.bN, fur, farbton(fur, 1.32), false);
    bein(14, g.by + 1, g.fN, fur, farbton(fur, 1.32), true);
    /* Halsband mit Stacheln und Glöckchen */
    c.strokeStyle = STRICH; c.lineWidth = 5.2; c.lineCap = "butt";
    c.beginPath(); c.moveTo(g.hx - 8, g.hy + 2); c.quadraticCurveTo(g.hx - 3, g.hy + 8, g.hx - 3, g.hy + 15); c.stroke();
    c.strokeStyle = "#b23a36"; c.lineWidth = 3.0;
    c.beginPath(); c.moveTo(g.hx - 8, g.hy + 2); c.quadraticCurveTo(g.hx - 3, g.hy + 8, g.hx - 3, g.hy + 15); c.stroke();
    c.fillStyle = "#f2c94c"; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    kreis(c, g.hx - 2.5, g.hy + 17, 2.2); c.fill(); c.stroke();
    /* Kopf */
    c.save();
    c.translate(g.hx, g.hy);
    c.rotate(g.tilt * 0.4 + (phase === "haupt" ? 0.12 : -0.06 * q));
    /* Ohren nach hinten geklappt */
    c.fillStyle = furD; c.strokeStyle = STRICH; c.lineWidth = 1.25; c.lineJoin = "round";
    for (var o = 0; o < 2; o++) {
      c.save();
      c.translate(o === 0 ? -4 : 3, -9);
      c.rotate(0.3 + g.ear * 1.45 + o * 0.14);
      c.beginPath(); c.moveTo(-2, 3); c.quadraticCurveTo(-5, -8, 2, -6); c.quadraticCurveTo(4.6, -1, 4.6, 3); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    /* Schädel */
    c.fillStyle = fur; c.strokeStyle = STRICH; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(0, 0, 13.2, 12.0, 0.06, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba(furD, 0.6);
    c.beginPath(); c.ellipse(5, -1, 6.0, 6.6, 0.2, 0, Math.PI * 2); c.fill();
    /* Schnauze */
    c.fillStyle = hellH; c.strokeStyle = STRICH; c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(5, 2.4); c.quadraticCurveTo(13, -3.0, 22, -0.4);
    c.quadraticCurveTo(27, 1.2, 25, 5.0);
    c.quadraticCurveTo(18, 8.2, 7, 7.6); c.closePath(); c.fill(); c.stroke();
    /* Unterkiefer */
    c.save();
    c.translate(8, 5.2); c.rotate(g.mouth * 0.72);
    c.fillStyle = "#4a1a1e"; c.strokeStyle = STRICH; c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(0, -0.6); c.quadraticCurveTo(10, 1.8, 17, 0.2);
    c.quadraticCurveTo(15, 7.0, 6, 6.6); c.quadraticCurveTo(1, 5.6, 0, -0.6);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#ff7f93"; c.strokeStyle = "rgba(90,20,30,0.6)"; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(5, 3.2); c.quadraticCurveTo(13, 3.8, 17, 7.0 + g.mouth * 1.8);
    c.quadraticCurveTo(10, 9.8, 4.6, 5.4); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff8e8"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
    c.beginPath(); c.moveTo(9, 0.6); c.lineTo(10.2, -2.2); c.lineTo(11.6, 0.8); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(13.2, 1.0); c.lineTo(14.3, -1.0); c.lineTo(15.5, 0.8); c.closePath(); c.fill(); c.stroke();
    c.restore();
    /* Obere Zähne */
    c.fillStyle = "#fff8e8"; c.strokeStyle = STRICH; c.lineWidth = 0.55;
    c.beginPath(); c.moveTo(15.6, 2.6); c.lineTo(16.4, 6.4); c.lineTo(18.2, 3.0); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(20.0, 2.8); c.lineTo(20.8, 5.6); c.lineTo(22.2, 2.8); c.closePath(); c.fill(); c.stroke();
    /* Nase */
    c.fillStyle = "#1c1b1e"; c.strokeStyle = STRICH; c.lineWidth = 0.9;
    c.beginPath(); c.ellipse(23.2, 0.2, 3.2, 2.6, -0.15, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = rgba("#ffffff", 0.45);
    c.beginPath(); c.ellipse(22.8, -0.7, 1.1, 0.6, -0.3, 0, Math.PI * 2); c.fill();
    /* Auge */
    if (phase === "haupt" || phase === "vor") {
      c.fillStyle = "#fff8ec"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
      c.beginPath(); c.ellipse(5.6, -3.2, 3.2, 3.4, 0.08, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = "#6b4a1e"; kreis(c, 6.8, -3.0, 1.9); c.fill();
      c.fillStyle = "#161310"; kreis(c, 7.2, -3.0, 1.0); c.fill();
      c.fillStyle = "#ffffff"; kreis(c, 6.4, -3.8, 0.6); c.fill();
      c.strokeStyle = "#2b1c18"; c.lineWidth = 1.9; c.lineCap = "round";
      c.beginPath(); c.moveTo(1.6, -8.2); c.lineTo(9.2, -6.2); c.stroke();
    } else {
      c.strokeStyle = "#1c1714"; c.lineWidth = 1.7; c.lineCap = "round";
      c.beginPath(); c.moveTo(3.2, -4.8); c.lineTo(8.6, -3.4); c.moveTo(3.4, -1.8); c.lineTo(8.6, -3.2); c.stroke();
    }
    c.restore();
    /* Wuff-Bögen im Hechtsprung */
    if (phase === "haupt") {
      c.strokeStyle = "#ffe28a"; c.lineWidth = 2.0; c.lineCap = "round";
      c.globalAlpha = 0.75;
      for (var w = 0; w < 3; w++) {
        c.beginPath(); c.arc(50 + w * 4, g.hy + 2, 5 + w * 4, -0.7, 0.7); c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.restore();
  };
  GEGNER_SPEZ_HINTER.dog = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 18 + 12 * q, "#ffe28a", 0.3, 1.5);
      fxWolke(c, -18, -4, 5 + 3 * q, "#d9c9a8", 0.32 * q, 3);
    } else if (phase === "haupt") {
      for (var s = 0; s < 5; s++) {
        var sy = -11 - s * 7;
        fxStrich(c, -28 - s * 4, sy, -62 - s * 8, sy, "#fff3d6", 0.45, 1.9);
      }
      fxWolke(c, -26, -4, 8, "#d9c9a8", 0.4 * (1 - q * 0.5), 4);
    } else {
      fxWolke(c, -8, -3, 8, "#d9c9a8", 0.38 * (1 - q), 4);
      fxRing(c, 2, 0, 24 + 10 * q, "#d9c9a8", 0.22 * (1 - q), 1.4);
    }
  };
  GEGNER_SPEZ_VORN.dog = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      fxFunke(c, 42, -34, "#fff3c0", 0.8);
      fxFunke(c, 30, -42, "#ffe28a", 0.65);
      fxStern(c, 20, -30, 3.5 + Math.sin(q * Math.PI), "#fff6dc", 0.55, 4, q * 4);
      for (var k = 0; k < 3; k++) {
        fxStrich(c, -42 - k * 4, -24 - k * 6, -58 - k * 5, -24 - k * 6, "#ffd34a", 0.45, 1.5);
      }
    } else if (phase === "nach") {
      fxStern(c, 30, -26, 3.5, "#ffe28a", 0.5 * (1 - q), 4, q * 4);
    }
  };

  /* --------------------------------------------------------------- Gorilla */
  GEGNER_SPEZ_POSEN.gorilla = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY;
    var base = sA_pose(style, { hy: sy - 7.5, lean: 0.24, handN: [19, -5.5], handF: [13, -5], footN: [8, -3.2], footF: [-7, -3.2] });
    var up = sA_pose(style, {
      hx: -1, hy: sy + 1 + sA_tremble(t, 0.6, q), lean: -0.10, head: -0.04,
      handN: [9, -88], handF: [2, -85], footN: [9, -3.2], footF: [-9, -3.2], bendNear: -1, bendFar: -1
    });
    var slam = sA_pose(style, {
      hx: 5, hy: sy + 12, lean: 0.55, head: 0.10,
      handN: [34, -4], handF: [27, -3], footN: [10, -3.2], footF: [-9, -3.2], bendNear: -1, bendFar: -1
    });
    var follow = sA_pose(style, {
      hx: 4.5, hy: sy + 13, lean: 0.46, head: 0.06,
      handN: [31, -6], handF: [24, -5], footN: [10, -3.2], footF: [-9, -3.2], bendNear: -1, bendFar: -1
    });
    var pose = base, dy = 0;
    if (phase === "vor") {
      if (q < 0.78) pose = sA_mix(base, up, q / 0.78);
      else pose = sA_mix(up, poseMit(up, { hy: sy + 5 }), (q - 0.78) / 0.22);
    } else if (phase === "haupt") {
      if (q < 0.5) {
        var jq = sA_clamp01(q / 0.5);
        dy = -Math.sin(jq * Math.PI) * 34;
        pose = sA_mix(up, poseMit(up, { hy: sy + 5, handN: [11, -84], handF: [4, -82] }), jq * 0.6);
      } else if (q < 0.63) {
        pose = sA_mix(up, slam, (q - 0.5) / 0.13);
      } else if (q < 0.8) {
        pose = sA_mix(slam, follow, (q - 0.63) / 0.17);
      } else {
        pose = follow;
      }
    } else {
      pose = q < 0.3 ? poseMit(slam, { hy: sy + 12 + sA_tremble(t, 0.3, 1 - q), lean: 0.55 }) : sA_mix(follow, base, (q - 0.3) / 0.7);
    }
    return { pose: pose, dy: dy, dx: 0, rot: 0, pivot: sy, propW: null, propWeg: true };
  };
  function sA_clamp01(v) { return Math.max(0, Math.min(1, v)); }
  GEGNER_SPEZ_HINTER.gorilla = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 44 + 24 * glatt(q), "#c98b52", 0.32, 2.0);
      if (q > 0.72) {
        var sh = 0.4 + 0.3 * Math.sin(t * 34);
        for (var k = 0; k < 7; k++) {
          var a = -Math.PI + k * (Math.PI / 6);
          fxStrich(c, Math.cos(a) * 42, Math.sin(a) * 12, Math.cos(a) * (52 + sh * 10), Math.sin(a) * (14 + sh * 3), "#e8c086", 0.42, 1.7);
        }
      }
    } else if (phase === "haupt" && q >= 0.48) {
      var w = sA_clamp01((q - 0.48) / 0.22);
      fxRing(c, 0, 0, 58 + 34 * glatt(w), "#e8c086", 0.5 * (1 - w * 0.5), 3.4);
      fxRing(c, 0, 0, 38 + 22 * glatt(w), "#b98a5c", 0.42 * (1 - w * 0.4), 2.0);
      fxWolke(c, -30, -8, 12 + 6 * w, "#d9c7a8", 0.42 * (1 - w * 0.5), 4);
      fxWolke(c, 34, -8, 13 + 7 * w, "#d9c7a8", 0.42 * (1 - w * 0.5), 4);
    } else if (phase === "nach") {
      fxRing(c, 0, 0, 78 + 16 * q, "#e8c086", 0.3 * (1 - q), 2.6);
      fxWolke(c, -28, -6, 10, "#d9c7a8", 0.28 * (1 - q), 3);
      fxWolke(c, 32, -6, 11, "#d9c7a8", 0.28 * (1 - q), 3);
    }
  };
  GEGNER_SPEZ_VORN.gorilla = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      if (q > 0.7) fxFunke(c, 6 + Math.sin(t * 30) * 4, -92, "#ffe28a", 0.65);
    } else if (phase === "haupt" && q >= 0.48) {
      var w = sA_clamp01((q - 0.48) / 0.2);
      for (var s = 0; s < 7; s++) {
        var a = -2.7 + s * 0.42;
        var r = 26 + 30 * w + (s % 3) * 7;
        fxStern(c, Math.cos(a) * r + 12, -8 + Math.sin(a) * r * 0.45 - 10, 4 + (s % 2) * 2, s % 2 ? "#ffe28a" : "#e0b074", 0.85 * (1 - w * 0.5), 5, a * 2 + w * 3);
      }
      fxFunke(c, 34, -14, "#fff3c0", 0.8 * (1 - w * 0.4));
    } else if (phase === "nach" && q < 0.5) {
      fxStern(c, 28, -10, 4, "#ffe28a", 0.5 * (1 - q * 2), 4, q * 3);
    }
  };

  /* ---------------------------------------------------------------- Zwerg */
  GEGNER_SPEZ_POSEN.zwerg = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, 0);
    var wind = sA_pose(style, {
      hx: -2, hy: sy + 1 + sA_tremble(t, 0.4, q), lean: -0.14, head: -0.03,
      handN: [-2, sy - 38], handF: [13, sy - 25], footN: [5, -3.2], footF: [-5, -3.2]
    });
    var strike = sA_pose(style, {
      hx: 3, hy: sy + 1, lean: 0.24, head: 0.04,
      handN: [33, sy - 30], handF: [6, sy - 18], footN: [7, -3.2], footF: [-7, -3.2]
    });
    var follow = sA_pose(style, {
      hx: 2.5, hy: sy + 1.5, lean: 0.18, head: 0.02,
      handN: [27, sy - 22], handF: [5, sy - 17], footN: [7, -3.2], footF: [-7, -3.2]
    });
    var pose = base, propW = 1.15, propWeg = false;
    if (phase === "vor") {
      pose = q < 0.82 ? sA_mix(base, wind, q / 0.82) : sA_mix(wind, strike, temp((q - 0.82) / 0.18) * 0.35);
      propW = lerp(1.15, -1.15, glatt(q / 0.85));
    } else if (phase === "haupt") {
      if (q < 0.3) pose = sA_mix(wind, strike, temp(q / 0.3));
      else if (q < 0.55) pose = sA_mix(strike, follow, (q - 0.3) / 0.25);
      else pose = follow;
      propW = 0.15; propWeg = q > 0.27;
    } else {
      pose = sA_mix(follow, base, glatt(q));
      propW = lerp(0.35, 1.15, glatt(q));
      propWeg = q < 0.55;
    }
    return { pose: pose, dy: 0, dx: 0, rot: 0, pivot: sy, propW: propW, propWeg: propWeg };
  };
  GEGNER_SPEZ_HINTER.zwerg = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 30 + 22 * glatt(q), "#8fd0a8", 0.3, 1.6);
      if (q > 0.5) fxStern(c, -6, cfg.standY - 42, 5 + Math.sin(t * 20) * 1.2, "#ffe28a", 0.55, 4, t * 2);
    } else if (phase === "haupt" && q > 0.24) {
      var pw = sA_clamp01((q - 0.24) / 0.6);
      for (var i = 0; i < 5; i++) {
        var ang = -0.72 + i * 0.36;
        var dist = 14 + pw * (58 + (i % 2) * 9);
        var bx = 12 + Math.cos(ang) * dist;
        var by = -34 + Math.sin(ang) * dist - pw * 6;
        fxStrich(c, bx - Math.cos(ang) * 8, by - Math.sin(ang) * 8, bx, by, "#7fd6a0", 0.7 * (1 - pw * 0.35), 3.0);
        fxFunke(c, bx, by - 1, "#ffe28a", 0.7);
        if (pw > 0.3) fxWolke(c, bx - 6, by - 4, 4 + pw * 2, "#fff3dc", 0.3, 2);
      }
      fxRing(c, 0, 0, 26 + 20 * pw, "#8fd0a8", 0.25 * (1 - pw * 0.4), 1.6);
    } else if (phase === "nach" && q < 0.5) {
      fxWolke(c, 18, -30, 7, "#d9e8d0", 0.28 * (1 - q * 2), 3);
    }
  };
  GEGNER_SPEZ_VORN.zwerg = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxFunke(c, -5, cfg.standY - 36, "#ffe28a", 0.6 + 0.25 * q);
    } else if (phase === "haupt" && q > 0.24) {
      var pw = sA_clamp01((q - 0.24) / 0.6);
      for (var s = 0; s < 5; s++) {
        var a = -0.8 + s * 0.4;
        var r = 34 + pw * 50;
        fxStern(c, 16 + Math.cos(a) * r, -34 + Math.sin(a) * r * 0.7 - pw * 6, 3.6, s % 2 ? "#fff3dc" : "#8fd0a8", 0.6 * (1 - pw * 0.4), 4, a + pw * 4);
      }
    } else if (phase === "nach" && q < 0.5) {
      fxFunke(c, 26, cfg.standY - 20, "#ffe28a", 0.45 * (1 - q * 2));
    }
  };

  /* ---------------------------------------------------------- Basketballer */
  GEGNER_SPEZ_POSEN.basketballer = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY;
    var base = sA_pose(style, { hy: sy, lean: 0.08, handN: [12, sy - 12], handF: [10, sy - 11], footN: [5, -3.2], footF: [-6, -3.2] });
    var wind = sA_pose(style, {
      hx: -2, hy: sy + 3 + sA_tremble(t, 0.4, q), lean: -0.16, head: -0.05,
      handN: [5, sy - 48], handF: [-1, sy - 46], footN: [6, -3.2], footF: [-7, -3.2], bendNear: -1, bendFar: -1
    });
    var strike = sA_pose(style, {
      hx: 4, hy: sy + 2, lean: 0.32, head: 0.06,
      handN: [37, sy - 14], handF: [29, sy - 15], footN: [10, -3.2], footF: [-8, -3.2]
    });
    var follow = sA_pose(style, {
      hx: 3.5, hy: sy + 4, lean: 0.28, head: 0.04,
      handN: [33, sy - 3], handF: [26, sy - 4], footN: [10, -3.2], footF: [-8, -3.2]
    });
    var pose = base, dy = 0, propWeg = false;
    if (phase === "vor") {
      pose = q < 0.78 ? sA_mix(base, wind, q / 0.78) : sA_mix(wind, poseMit(wind, { hy: sy + 5 }), (q - 0.78) / 0.22);
    } else if (phase === "haupt") {
      if (q < 0.12) {
        pose = sA_mix(wind, poseMit(wind, { hy: sy + 5 }), q / 0.12);
      } else {
        var jq = sA_clamp01((q - 0.12) / 0.46);
        dy = -Math.sin(jq * Math.PI) * 38;
        if (q < 0.46) pose = sA_mix(poseMit(wind, { hy: sy + 5 }), wind, jq * 0.4);
        else if (q < 0.62) pose = sA_mix(wind, follow, (q - 0.46) / 0.16);
        else if (q < 0.84) pose = sA_mix(follow, poseMit(follow, { hy: sy + 6 }), (q - 0.62) / 0.22);
        else pose = sA_mix(poseMit(follow, { hy: sy + 6 }), base, (q - 0.84) / 0.16);
      }
      propWeg = q > 0.55;
    } else {
      pose = q < 0.3 ? poseMit(follow, { hy: sy + 5, lean: 0.24 }) : sA_mix(poseMit(follow, { hy: sy + 5, lean: 0.24 }), base, (q - 0.3) / 0.7);
      propWeg = q < 0.42;
    }
    return { pose: pose, dy: dy, dx: 0, rot: 0, pivot: sy, propW: null, propWeg: propWeg };
  };
  GEGNER_SPEZ_HINTER.basketballer = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 34 + 26 * glatt(q), "#ff9a4a", 0.32, 1.8);
      fxBogen(c, 6, -74, 34, Math.PI * 1.1, Math.PI * 1.9, "#ffd34a", 0.35 + 0.2 * q, 1.8);
    } else if (phase === "haupt") {
      if (q >= 0.14 && q < 0.62) {
        var jq = sA_clamp01((q - 0.14) / 0.48);
        fxBogen(c, 16, -54 - dy * 0.6, 42, Math.PI * 0.9, Math.PI * 1.5, "#ff9a4a", 0.45, 2.6);
        fxBogen(c, 22, -48 - dy * 0.5, 46, Math.PI * 0.0, Math.PI * 0.35, "#ffd34a", 0.4, 2.0);
        for (var i = 0; i < 4; i++) fxStrich(c, -12 - i * 8, -12 - i * 5, -34 - i * 10, -12 - i * 5, "#ffd9a0", 0.35, 1.6);
      }
      if (q >= 0.56) {
        var w = sA_clamp01((q - 0.56) / 0.3);
        fxRing(c, 18, 0, 40 + 30 * glatt(w), "#ff9a4a", 0.48 * (1 - w * 0.5), 2.8);
        fxWolke(c, -14, -7, 10 + 4 * w, "#d9c7a8", 0.35 * (1 - w * 0.5), 3);
        fxWolke(c, 44, -7, 11 + 5 * w, "#d9c7a8", 0.35 * (1 - w * 0.5), 3);
      }
    } else {
      fxRing(c, 18, 0, 68 + 12 * q, "#ff9a4a", 0.25 * (1 - q), 2.0);
      fxWolke(c, 40, -5, 8, "#d9c7a8", 0.25 * (1 - q), 3);
    }
  };
  GEGNER_SPEZ_VORN.basketballer = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxFunke(c, 5, cfg.standY - 52, "#ffe28a", 0.6 + 0.25 * q);
      if (q > 0.55) fxStern(c, 4, cfg.standY - 54, 4.5, "#fff3c0", 0.55, 4, t * 3);
    } else if (phase === "haupt") {
      if (q >= 0.45 && q < 0.7) {
        var w = sA_clamp01((q - 0.45) / 0.25);
        for (var k = 0; k < 5; k++) {
          var a = -0.9 + k * 0.45;
          fxStrich(c, 26 + Math.cos(a) * 14, -18 + Math.sin(a) * 10, 26 + Math.cos(a) * (26 + w * 12), -18 + Math.sin(a) * (18 + w * 8), k % 2 ? "#ffd34a" : "#ff9a4a", 0.6 * (1 - w * 0.4), 2.0);
        }
        fxStern(c, 30, -12, 7 + w * 5, "#fff3c0", 0.85 * (1 - w * 0.5), 6, w * 3);
        fxStern(c, 18, -26, 4.5, "#ffd34a", 0.7, 4, -w * 4);
      }
      if (q >= 0.58) {
        var bw = sA_clamp01((q - 0.58) / 0.35);
        fxStern(c, 44, -26 - Math.abs(Math.sin(bw * Math.PI * 2)) * 26, 5.5, "#e0762e", 0.55 * (1 - bw * 0.6), 5, bw * 6);
      }
    } else {
      fxFunke(c, 28, cfg.standY - 18, "#ff9a4a", 0.45 * (1 - q));
    }
  };

  /* ------------------------------------------------------------- Bierbauch */
  GEGNER_SPEZ_POSEN.bauch = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY;
    var base = sA_pose(style, { hy: sy, lean: 0.03, handN: [14, sy - 17], handF: [2, sy - 15], footN: [5, -3.2], footF: [-6, -3.2] });
    var wind = sA_pose(style, {
      hx: -4, hy: sy + 2 + sA_tremble(t, 0.45, q), lean: -0.26, head: -0.06,
      handN: [2, sy - 32], handF: [10, sy - 24], footN: [6, -3.2], footF: [-7, -3.2]
    });
    var strike = sA_pose(style, {
      hx: 6, hy: sy + 1.5, lean: 0.40, head: 0.06,
      handN: [31, sy - 22], handF: [10, sy - 17], footN: [10, -3.2], footF: [-9, -3.2]
    });
    var follow = sA_pose(style, {
      hx: 4.5, hy: sy + 2, lean: 0.26, head: 0.03,
      handN: [26, sy - 15], handF: [7, sy - 15], footN: [10, -3.2], footF: [-9, -3.2]
    });
    var pose = base, propW = 1.28, dy = 0;
    if (phase === "vor") {
      pose = q < 0.8 ? sA_mix(base, wind, q / 0.8) : sA_mix(wind, poseMit(wind, { lean: -0.32, hx: -5 }), (q - 0.8) / 0.2);
      propW = lerp(1.28, -0.8, glatt(q));
    } else if (phase === "haupt") {
      if (q < 0.26) pose = sA_mix(wind, strike, temp(q / 0.26));
      else if (q < 0.62) pose = sA_mix(strike, follow, (q - 0.26) / 0.36);
      else pose = poseMit(follow, { lean: 0.26 + Math.sin(t * 28) * 0.025 * (1 - (q - 0.62) / 0.38) });
      propW = 0.55 + Math.sin(t * 20) * 0.1;
      dy = -Math.abs(Math.sin(q * Math.PI * 2)) * 1.8;
    } else {
      pose = sA_mix(follow, base, glatt(q));
      if (q > 0.3) pose = poseMit(pose, { lean: pose.lean + Math.sin(t * 16) * 0.04 * (1 - q) });
      propW = lerp(0.7, 1.28, glatt(q));
    }
    return { pose: pose, dy: dy, dx: 0, rot: 0, pivot: sy, propW: propW, propWeg: false };
  };
  GEGNER_SPEZ_HINTER.bauch = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 32 + 24 * glatt(q), "#ffd36e", 0.32, 1.8);
      fxWolke(c, 14, cfg.standY - 26, 6 + 4 * q, "#ffe9b0", 0.25 * q, 3);
    } else if (phase === "haupt") {
      var w = sA_clamp01(q / 0.6);
      for (var i = 0; i < 3; i++) {
        var r = 26 + i * 16 + w * 30;
        fxBogen(c, 8 + w * 8, -26, r, -0.65, 0.55, i === 1 ? "#ffe28a" : "#ffd36e", 0.55 * (1 - Math.abs(w - 0.55) * 0.6), 3.0 - i * 0.5);
      }
      fxRing(c, 8, 0, 40 + 30 * w, "#ffd36e", 0.35, 2.2);
      fxWolke(c, 46 + w * 14, -20, 9 + 3 * Math.sin(t * 22), "#fff3dc", 0.35 * (1 - w * 0.4), 4);
    } else {
      fxRing(c, 8, 0, 68 + 10 * q, "#ffd36e", 0.24 * (1 - q), 1.8);
      fxWolke(c, 30, -18, 9, "#fff3dc", 0.28 * (1 - q), 4);
    }
  };
  GEGNER_SPEZ_VORN.bauch = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxFunke(c, 6, cfg.standY - 28, "#ffe28a", 0.5 + 0.25 * q);
    } else if (phase === "haupt") {
      var w = sA_clamp01(q / 0.65);
      for (var k = 0; k < 7; k++) {
        var a = -0.55 + k * 0.2;
        var r = 24 + w * 46 + (k % 2) * 8;
        fxWolke(c, 20 + Math.cos(a) * r, -22 + Math.sin(a) * r * 0.7, 3.5 + (k % 3) * 1.5, "#fff3dc", 0.55 * (1 - w * 0.45), 1);
      }
      for (var s = 0; s < 4; s++) {
        fxFunke(c, 26 + s * 12, -36 - (s % 2) * 12 - w * 6, s % 2 ? "#ffe28a" : "#fff3c0", 0.65 * (1 - w * 0.4));
      }
      fxStern(c, 34, -26, 5.5, "#ffd36e", 0.7 * (1 - w * 0.5), 5, w * 4);
    } else if (phase === "nach" && q < 0.5) {
      fxFunke(c, 24, cfg.standY - 24, "#ffe28a", 0.45 * (1 - q * 2));
    }
  };

  /* ---------------------------------------------------------------- Karate */
  GEGNER_SPEZ_POSEN.karate = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY;
    var base = sA_pose(style, { hy: sy, lean: 0.05, handN: [14, sy - 28], handF: [10, sy - 22], footN: [8, -3.2], footF: [-8, -3.2] });
    var wind = sA_pose(style, {
      hx: -2, hy: sy + 4, lean: -0.06, head: -0.03,
      handN: [-3, sy - 22], handF: [16, sy - 28], footN: [8, -3.2], footF: [-8, -3.2]
    });
    var kickN = sA_pose(style, {
      hx: 2, hy: sy - 2, lean: 0.12, head: 0.03,
      handN: [15, sy - 28], handF: [4, sy - 22], footN: [36, sy - 38], footF: [-5, -3.2]
    });
    var kickF = sA_pose(style, {
      hx: 2, hy: sy - 1, lean: 0.10, head: 0.02,
      handN: [14, sy - 26], handF: [6, sy - 24], footF: [34, sy - 34], footN: [3, -3.2]
    });
    var follow = sA_pose(style, {
      hx: 2, hy: sy + 1, lean: 0.12, head: 0.01,
      handN: [16, sy - 26], handF: [8, sy - 24], footN: [10, -3.2], footF: [-7, -3.2]
    });
    var pose = base, rot = 0, dy = 0, pivot = -50;
    if (phase === "vor") {
      if (q < 0.8) pose = sA_mix(base, wind, q / 0.8);
      else pose = sA_mix(wind, kickF, ((q - 0.8) / 0.2) * 0.35);
    } else if (phase === "haupt") {
      rot = q * Math.PI * 6;
      dy = -Math.abs(Math.sin(q * Math.PI * 3)) * 2.4;
      if (q < 0.1) pose = sA_mix(wind, kickN, q / 0.1);
      else if (q > 0.88) pose = sA_mix(kickF, follow, (q - 0.88) / 0.12);
      else {
        var seg = Math.floor((q - 0.1) / 0.26);
        pose = seg % 2 === 0 ? kickN : kickF;
      }
    } else {
      pose = q < 0.3 ? poseMit(follow, { hy: sy + 3, lean: 0.16 }) : sA_mix(poseMit(follow, { hy: sy + 3, lean: 0.16 }), base, (q - 0.3) / 0.7);
    }
    return { pose: pose, dy: dy, dx: 0, rot: rot, pivot: pivot, propW: null, propWeg: true };
  };
  GEGNER_SPEZ_HINTER.karate = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 28 + 22 * glatt(q), "#f2efe6", 0.34, 1.8);
      var f0 = Math.sin(t * 10) * 0.3;
      fxStrich(c, -14, cfg.standY - 30, -30, cfg.standY - 24 + f0, "#ffe28a", 0.45, 1.8);
      fxStrich(c, -12, cfg.standY - 22, -26, cfg.standY - 14 + f0, "#ff8a7a", 0.42, 1.6);
    } else if (phase === "haupt") {
      var rot = q * Math.PI * 6;
      for (var i = 0; i < 3; i++) {
        fxBogen(c, 0, -48, 52 - i * 7, rot - 1.5 + i * 2.1, rot + 0.2 + i * 2.1, i === 1 ? "#ff8a7a" : "#fff3e0", 0.62, 3.4 - i * 0.6);
      }
      fxRing(c, 0, 0, 40 + 12 * Math.sin(q * Math.PI * 3), "#e7e3d6", 0.32, 2.0);
    } else {
      fxRing(c, 0, 0, 46 - 10 * q, "#e7e3d6", 0.28 * (1 - q), 1.8);
      fxBogen(c, 0, -46, 46, -1.6, -0.4, "#fff3e0", 0.4 * (1 - q), 2.4);
    }
  };
  GEGNER_SPEZ_VORN.karate = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      if (q > 0.5) fxFunke(c, 14, cfg.standY - 30, "#ffe28a", 0.45 + 0.3 * q);
    } else if (phase === "haupt") {
      var rot = q * Math.PI * 6;
      for (var s = 0; s < 3; s++) {
        var seg = Math.floor(q * 3);
        var sa = rot + s * 2.094;
        fxStern(c, 12 + Math.cos(sa) * 46, -52 + Math.sin(sa) * 24, 4.6 + (s % 2) * 1.8, s === 1 ? "#ff8a7a" : "#fff3e0", 0.7, 4, sa * 2);
      }
      if (seg < 3) {
        for (var l = 0; l < 3; l++) fxStrich(c, -22 - l * 6, -24 - l * 9, -42 - l * 8, -24 - l * 9, "#fff3e0", 0.4, 1.6);
      }
      fxFunke(c, 30, -54, "#ffd0c0", 0.7);
    } else {
      fxFunke(c, 24, cfg.standY - 24, "#fff3e0", 0.45 * (1 - q));
    }
  };

  /* ---------------------------------------------------------------- Biker */
  GEGNER_SPEZ_POSEN.biker = function (cfg, style, phase, q, e, t) {
    var ride = sA_pose(style, {
      hx: -3, hy: -31, lean: 0.36, head: 0.02,
      handN: [27, -46], handF: [25, -46], footN: [12, -15], footF: [2, -17]
    });
    var rev = sA_pose(style, {
      hx: -5, hy: -31.5, lean: 0.16, head: -0.02,
      handN: [26, -46], handF: [24, -46], footN: [13, -14], footF: [3, -16]
    });
    var wheelie = sA_pose(style, {
      hx: -4, hy: -30.5, lean: 0.22, head: 0.04,
      handN: [27, -47], handF: [25, -47], footN: [13, -15], footF: [3, -17]
    });
    var stopp = sA_pose(style, {
      hx: -2, hy: -31, lean: 0.40, head: 0.05,
      handN: [27, -46], handF: [25, -46], footN: [13, -15], footF: [3, -17]
    });
    var pose = ride, rad = 0, dy = 0;
    if (phase === "vor") {
      pose = q < 0.82 ? sA_mix(ride, rev, q / 0.82) : sA_mix(rev, wheelie, (q - 0.82) / 0.18);
      rad = lerp(0, 0.34, glatt(q / 0.88));
      dy = sA_tremble(t, 0.6, q);
    } else if (phase === "haupt") {
      pose = sA_mix(rev, wheelie, Math.min(1, q / 0.22));
      rad = 0.32 + Math.sin(t * 36) * 0.016 - q * 0.045;
      dy = -Math.sin(q * Math.PI) * 1.6;
    } else {
      pose = sA_mix(wheelie, q < 0.4 ? stopp : ride, q < 0.4 ? q / 0.4 : (q - 0.4) / 0.6);
      rad = lerp(0.28, 0, glatt(q)) + Math.sin(q * Math.PI * 2) * 0.035 * (1 - q);
      dy = Math.sin(q * Math.PI * 3) * 0.8 * (1 - q);
    }
    return { pose: pose, dy: dy, dx: 0, rot: 0, pivot: -40, propW: null, propWeg: false, rad: rad };
  };
  function sA_flamme(c, x0, y0, len, w, farbe, farbe2, alpha, t, seed) {
    var fl = Math.sin(t * 38 + seed * 2.3) * 4;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = farbe;
    c.beginPath();
    c.moveTo(x0, y0 - w);
    c.quadraticCurveTo(x0 - len * 0.35, y0 - w * 1.25, x0 - len, y0 - w * 0.2 + fl * 0.4);
    c.quadraticCurveTo(x0 - len * 0.55, y0 + fl, x0 - len * 0.9, y0 + w * 0.9 + fl * 0.6);
    c.quadraticCurveTo(x0 - len * 0.32, y0 + w * 0.7, x0, y0 + w);
    c.closePath(); c.fill();
    c.fillStyle = farbe2;
    c.beginPath();
    c.moveTo(x0, y0 - w * 0.55);
    c.quadraticCurveTo(x0 - len * 0.3, y0 - w * 0.4, x0 - len * 0.62, y0 + fl * 0.3);
    c.quadraticCurveTo(x0 - len * 0.3, y0 + w * 0.2, x0, y0 + w * 0.55);
    c.closePath(); c.fill();
    c.restore();
  }
  GEGNER_SPEZ_HINTER.biker = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, -6, 0, 44 + 26 * glatt(q), "#ff9a4a", 0.3, 2.0);
      fxWolke(c, -34, -16, 7 + 5 * q, "#d9d5cc", 0.4 + 0.2 * q, 3);
      if (q > 0.45) sA_flamme(c, -28, -16, 18 + 22 * q, 5, "#ff8a2e", "#ffe066", 0.5 + 0.35 * q, t, 1);
      for (var i = 0; i < 4; i++) fxStrich(c, -40 - i * 8, -12 - i * 8, -54 - i * 11, -12 - i * 8, "#ffd9a0", 0.35 * q, 1.6);
    } else if (phase === "haupt") {
      fxRing(c, -8, 0, 54, "#ff9a4a", 0.35, 2.0);
      sA_flamme(c, -28, -16, 46 + Math.sin(t * 30) * 7, 9, "#ff7a2e", "#ffe066", 0.82, t, 1);
      sA_flamme(c, -25, -18, 30 + Math.sin(t * 36 + 1.2) * 5, 6, "#ffd24a", "#fff6c8", 0.75, t, 2);
      fxWolke(c, -48, -22, 10, "#8a8f94", 0.42, 4);
      fxWolke(c, -58, -30, 8, "#b9bec2", 0.32, 3);
      for (var s = 0; s < 5; s++) {
        var sy = -8 - s * 9;
        fxStrich(c, -26 - s * 5, sy, -64 - s * 10, sy, s % 2 ? "#ffd9a0" : "#fff3dc", 0.4, 1.8);
      }
      fxRing(c, 20, 0, 20 + 6 * Math.sin(t * 30), "#ffe066", 0.35, 1.6);
    } else {
      var w = 1 - q;
      sA_flamme(c, -28, -16, 20 + 18 * w, 6 * w + 2, "#ff8a2e", "#ffe066", 0.55 * w, t, 1);
      fxWolke(c, -38, -18, 10, "#b9bec2", 0.35 * w, 4);
      fxRing(c, -6, 0, 48 + 14 * q, "#ff9a4a", 0.25 * w, 1.8);
    }
  };
  GEGNER_SPEZ_VORN.biker = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      for (var i = 0; i < 3; i++) fxFunke(c, -26 - i * 7, -18 - i * 6, i % 2 ? "#ffd24a" : "#ff8a2e", 0.55 + 0.3 * q);
      fxFunke(c, 20, -44, "#fff3c0", 0.5 * q);
    } else if (phase === "haupt") {
      for (var s = 0; s < 8; s++) {
        var ph = (s * 0.37 + t * 1.6) % 1;
        fxFunke(c, 10 + Math.cos(s * 1.7 + t * 2) * (26 + ph * 18), -14 - ph * 44, s % 2 ? "#ffe066" : "#ff9a4a", 0.75 * (1 - ph * 0.6));
      }
      fxBogen(c, 18, -38, 24, -1.1, 0.3, "#ffd24a", 0.65, 2.6);
      fxStern(c, 32, -26, 5 + Math.sin(t * 28) * 1.2, "#fff3c0", 0.6, 4, t * 5);
    } else {
      fxFunke(c, 14, -30, "#ffd24a", 0.5 * (1 - q));
      fxWolke(c, 20, -8, 6, "#b9bec2", 0.25 * (1 - q), 2);
    }
  };

  /* --- fig-spez-teil-b.js --- */
  /* --- Spezialangriffe Teil B: oma, maedchen, meister, riese, koenig, opa, boxer, bodybuilder --- */
  (function () {
    "use strict";

    function mische(a, b, w) { return poseMisch(a, b, glatt(eins(w))); }
    function basis(style, t, over) { return poseMit(basisPose(style, t), over || {}); }
    function kopfY(style, cfg) { return cfg.standY - ((style.torsoLen || 29) + (style.neckLen || 4) + (style.headR || 8.5) * 1.08); }

    /* ================================================================ OMA */
    GEGNER_SPEZ_POSEN.oma = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var a = basis(style, t, { hx: -3, hy: sy + 1, lean: -0.18, head: -0.06, handN: [2, sy - 37], handF: [14, sy - 22], footN: [5, -3.2], footF: [-6, -3.2] });
      var s = basis(style, t, { hx: 2, hy: sy + 1.5, lean: 0.14, head: 0.03, handN: [31, sy - 27], handF: [15, sy - 22], footN: [7, -3.2], footF: [-8, -3.2] });
      var spin = basis(style, t, { hx: 0, hy: sy + 0.5, lean: 0.10, head: 0.03, handN: [40, sy - 24], handF: [-18, sy - 26], footN: [9, -3.2], footF: [-9, -3.2] });
      var nachA = basis(style, t, { hx: 1, hy: sy + 1, lean: 0.06, head: 0.05, handN: [24, sy - 22], handF: [8, sy - 18], footN: [6, -3.2], footF: [-7, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.75, propW: 0 };
      if (phase === "vor") {
        if (q < 0.72) info.pose = mische(b, a, q / 0.72);
        else info.pose = mische(a, s, (q - 0.72) / 0.28);
        info.propW = lerp(0.25, -2.25, glatt(q / 0.72));
        info.rot = lerp(0, -0.2, glatt(q / 0.72));
        if (q > 0.8) info.propW = lerp(-2.25, -1.25, (q - 0.8) / 0.2);
      } else if (phase === "haupt") {
        info.pose = spin;
        info.hy = sy + 0.5;
        info.pose = poseMit(spin, { hy: sy + 0.5 - Math.abs(Math.sin(q * Math.PI * 4)) * 2.0 });
        info.rot = q * Math.PI * 4;
        info.dy = -Math.abs(Math.sin(q * Math.PI * 4)) * 1.6;
        info.propW = -0.35 + Math.sin(q * Math.PI * 8) * 0.55;
      } else {
        if (q < 0.35) info.pose = mische(spin, nachA, q / 0.35);
        else info.pose = mische(nachA, b, (q - 0.35) / 0.65);
        info.pose = poseMit(info.pose, { lean: info.pose.lean + Math.sin(q * Math.PI * 4) * 0.08 * (1 - q), head: Math.sin(q * Math.PI * 3) * 0.1 * (1 - q) });
        info.rot = Math.sin(q * Math.PI * 3) * 0.18 * (1 - q);
        info.propW = lerp(-0.8, 0.25, glatt(q));
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.oma = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var cy = cfg.standY * 0.78, pink = "#ff78b4", hell = "#ffd0e6";
      if (phase === "vor") {
        fxRing(c, 0, 0, 22 + q * 26, pink, 0.25 + q * 0.35, 1.6);
        fxBogen(c, 0, cy, 34 + q * 8, q * 7, q * 7 + 2.4, pink, 0.38, 2.4);
        fxBogen(c, 0, cy, 26, q * 7 + 3.1, q * 7 + 5.0, hell, 0.26, 1.5);
      } else if (phase === "haupt") {
        var al = (1 - q * 0.45);
        fxRing(c, 0, 0, 44 + q * 12, pink, 0.5 * al, 2.2);
        fxRing(c, 0, 0, 30 + q * 14, hell, 0.28 * al, 1.2);
        for (var i = 0; i < 4; i++) {
          var rr = 24 + i * 8;
          var a0 = q * Math.PI * 8 + i * 1.3;
          fxBogen(c, 0, cy, rr, a0, a0 + 1.7 + i * 0.12, i % 2 ? pink : hell, (0.46 - i * 0.07) * al, i % 2 ? 2.6 : 1.5);
        }
        for (var k = 0; k < 5; k++) {
          var ang = q * Math.PI * 8 + k * 1.26;
          var sx = Math.cos(ang) * 44, sy2 = cy + Math.sin(ang) * 30;
          fxStern(c, sx, sy2, 3.6, k % 2 ? "#fff3c4" : pink, 0.75 * al, 4, ang);
        }
      } else {
        var fa = (1 - q) * 0.34;
        fxRing(c, 0, 0, 26 + q * 10, pink, fa, 1.4);
        fxBogen(c, 0, cy, 30, q * 3, q * 3 + 1.8, pink, fa * 0.9, 1.8);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.oma = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, cy = sy * 0.78;
      if (phase === "haupt") {
        var al = 1 - q * 0.35;
        var ang = q * Math.PI * 4;
        /* Handtaschen-Schatten am ausgestreckten Arm (Arm liegt in Figurkoordinaten bei [40, sy-24]) */
        var hx0 = 40, hy0 = sy - 24 - cy;
        var wx = Math.cos(ang) * hx0 - Math.sin(ang) * hy0;
        var wy = cy + Math.sin(ang) * hx0 + Math.cos(ang) * hy0;
        for (var i = 3; i >= 1; i--) {
          var aa = ang - i * 0.28;
          var gx = Math.cos(aa) * hx0 - Math.sin(aa) * hy0;
          var gy = cy + Math.sin(aa) * hx0 + Math.cos(aa) * hy0;
          c.globalAlpha = (0.22 - i * 0.05) * al;
          c.fillStyle = "#7a4433";
          rr(c, gx - 6, gy - 1, 12, 11, 3); c.fill();
        }
        c.globalAlpha = 0.85 * al;
        c.save();
        c.translate(wx, wy); c.rotate(ang + 0.35);
        c.fillStyle = "#7a4433"; c.strokeStyle = "rgba(7,10,14,0.6)"; c.lineWidth = 1.4;
        rr(c, -6, 1, 12, 11, 3); c.fill(); c.stroke();
        c.strokeStyle = "#7a4433"; c.lineWidth = 1.9;
        c.beginPath(); c.arc(0, 1, 4.3, Math.PI, Math.PI * 2); c.stroke();
        c.fillStyle = "#e8c24a"; c.fillRect(-1.4, 4.2, 2.8, 2.4);
        c.restore();
        fxBogen(c, 0, cy, 44, ang - 1.1, ang + 0.15, "#ffd0e6", 0.55 * al, 2.4);
        fxBogen(c, 0, cy, 35, ang - 0.8, ang + 0.1, "#ff78b4", 0.32 * al, 1.4);
        fxStern(c, wx + Math.cos(ang) * 8, wy + Math.sin(ang) * 8, 4.2, "#fff3c4", 0.8 * al, 4, ang);
      } else if (phase === "vor") {
        fxFunke(c, 2, sy - 39, "#fff3c4", 0.45 + q * 0.45);
        fxStrich(c, -16, sy - 30, -24, sy - 34, "#ffd0e6", 0.35 + q * 0.3, 1.4);
      } else {
        var fa = (1 - q) * 0.8;
        var kopfMitte = sy - 32;
        for (var s = 0; s < 3; s++) {
          var a2 = q * Math.PI * 4 + s * 2.09;
          fxStern(c, Math.cos(a2) * 10, kopfMitte + Math.sin(a2) * 3.4, 2.8, s % 2 ? "#fff3c4" : "#ff9ec4", fa, 4, a2);
        }
      }
      c.restore();
    };

    /* ============================================================ MAEDCHEN */
    GEGNER_SPEZ_POSEN.maedchen = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var wr = basis(style, t, { hx: 1, hy: sy + 1.2, lean: -0.12, head: -0.18, handN: [10, sy - 40], handF: [5, sy - 39], footN: [6, -3.2], footF: [-6, -3.2] });
      var so = basis(style, t, { hx: 1.5, hy: sy + 2.2, lean: -0.18, head: -0.22, handN: [11, sy - 41], handF: [6, sy - 40], footN: [7, -3.2], footF: [-7, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.72 };
      if (phase === "vor") {
        info.pose = mische(b, wr, q);
        info.lean = 0;
      } else if (phase === "haupt") {
        var sob = Math.abs(Math.sin(q * Math.PI * 4));
        info.pose = poseMit(so, {
          hy: sy + 1.2 + sob * 1.6,
          hx: 1.2 + Math.sin(q * Math.PI * 8) * 0.5,
          handN: [11 + Math.sin(q * Math.PI * 8) * 0.8, sy - 41 + Math.sin(q * Math.PI * 6) * 0.9],
          handF: [6 - Math.sin(q * Math.PI * 8) * 0.8, sy - 40 - Math.sin(q * Math.PI * 6) * 0.9],
          footN: [6.5, -3.2 - Math.max(0, Math.sin(q * Math.PI * 4)) * 3.6],
          footF: [-6.5, -3.2 - Math.max(0, -Math.sin(q * Math.PI * 4)) * 3.6]
        });
        info.rot = Math.sin(q * Math.PI * 4) * 0.055;
        info.dy = -sob * 1.2;
      } else {
        info.pose = mische(so, b, glatt(q));
        info.rot = Math.sin(q * Math.PI * 2) * 0.03 * (1 - q);
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.maedchen = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, kx = 0, ky = sy - 37, blau = "#8fe8ff", hell = "#d8f6ff";
      if (phase === "vor") {
        fxRing(c, 0, 0, 14 + q * 8, blau, 0.3, 1.2);
      } else if (phase === "haupt") {
        var al = 1 - q * 0.2;
        for (var i = 0; i < 4; i++) {
          var ph = (q * 2 + i * 0.25) % 1;
          var r = 16 + ph * 34;
          var a = (1 - ph) * 0.52 * al;
          fxBogen(c, kx, ky, r, 0.55, 1.75, blau, a, 2.0);
          fxBogen(c, kx, ky, r, -0.75, 0.45, hell, a * 0.8, 1.6);
          fxBogen(c, kx, ky, r * 0.78, 2.0, 2.9, blau, a * 0.55, 1.3);
        }
        fxRing(c, 0, 0, 18 + q * 10, blau, 0.3 * al, 1.3);
        /* Tränenpfütze */
        fxStrich(c, -14, -0.8, 12, -0.8, "#6fd0ee", 0.32 * al, 2.2);
      } else {
        fxRing(c, 0, 0, 20, blau, (1 - q) * 0.22, 1.2);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.maedchen = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, kx = 1, ky = sy - 36;
      if (phase === "haupt") {
        var al = 1 - q * 0.25;
        /* Tränenfontänen aus beiden Augen */
        for (var s = 0; s < 8; s++) {
          var ph = (q * 2.2 + s / 8) % 1;
          var seite = s % 2 ? 1 : -1;
          var tx = kx + seite * (4 + ph * 24) + Math.sin(ph * 6 + s) * 2;
          var ty = ky + 3 - Math.sin(ph * Math.PI) * (12 + (s % 3) * 3) + ph * 26;
          c.globalAlpha = (1 - ph * 0.8) * al;
          c.fillStyle = "#8fe8ff"; c.strokeStyle = "#3c9ac0"; c.lineWidth = 0.7;
          c.beginPath(); c.ellipse(tx, ty, 1.7, 3.0, seite * (0.6 - ph * 0.9), 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,255,255,0.75)";
          c.beginPath(); c.ellipse(tx - 0.4, ty - 0.9, 0.55, 1.0, 0, 0, Math.PI * 2); c.fill();
        }
        /* dicke Kullertränen direkt an den Augen */
        for (var a = 0; a < 2; a++) {
          var ax = kx + (a ? 4.5 : -3.2);
          var ay = ky + 2.5 + Math.sin(q * Math.PI * 8 + a) * 1.2;
          c.globalAlpha = al;
          c.fillStyle = "#b7f2ff"; c.strokeStyle = "#3c9ac0"; c.lineWidth = 0.8;
          c.beginPath(); c.ellipse(ax, ay, 2.4, 3.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        }
        c.globalAlpha = 1;
        for (var k = 0; k < 4; k++) {
          var ang = q * Math.PI * 4 + k * 1.57;
          fxFunke(c, kx + Math.cos(ang) * (24 + k * 2), ky - 6 + Math.sin(ang) * 12, k % 2 ? "#d8f6ff" : "#ffd0e6", 0.55 * al);
        }
        c.globalAlpha = al * 0.9;
        fxText(c, "WÄÄÄH!", kx - 2, ky - 26, "#d8f6ff", 13, al, -0.12);
      } else if (phase === "vor") {
        fxFunke(c, kx + 4, ky + 2, "#b7f2ff", 0.5 + q * 0.4);
      } else {
        fxFunke(c, kx - 6, ky - 4 + (1 - q) * 8, "#8fe8ff", (1 - q) * 0.6);
      }
      c.restore();
    };

    /* ============================================================== MEISTER */
    GEGNER_SPEZ_POSEN.meister = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var sammeln = basis(style, t, { hx: -2, hy: sy + 4, lean: -0.18, head: -0.05, handN: [-4, sy - 21], handF: [10, sy - 18], handNOffen: 1, handFOffen: 1, footN: [10, -3.2], footF: [-10, -3.2] });
      var sammeln2 = basis(style, t, { hx: -3, hy: sy + 6, lean: -0.24, head: -0.03, handN: [-9, sy - 23], handF: [3, sy - 19], handNOffen: 1, handFOffen: 1, footN: [11, -3.2], footF: [-11, -3.2] });
      var stoss = basis(style, t, { hx: 5, hy: sy + 2, lean: 0.27, head: 0.05, handN: [41, sy - 26], handF: [35, sy - 24], handNOffen: 1, handFOffen: 1, bendNear: -1, bendFar: -1, footN: [12, -3.2], footF: [-11, -3.2] });
      var folge = basis(style, t, { hx: 4.5, hy: sy + 3, lean: 0.32, head: 0.04, handN: [37, sy - 22], handF: [31, sy - 20], handNOffen: 1, handFOffen: 1, bendNear: -1, bendFar: -1, footN: [12, -3.2], footF: [-11, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.75 };
      if (phase === "vor") {
        sammeln.hy += Math.sin(t * 20) * 0.35;
        if (q < 0.55) info.pose = mische(b, sammeln, q / 0.55);
        else if (q < 0.86) info.pose = mische(sammeln, sammeln2, (q - 0.55) / 0.31);
        else info.pose = mische(sammeln2, stoss, temp((q - 0.86) / 0.14));
        info.dx = -Math.sin(q * Math.PI) * 3;
      } else if (phase === "haupt") {
        if (q < 0.24) info.pose = mische(sammeln2, stoss, temp(q / 0.24));
        else if (q < 0.72) info.pose = mische(stoss, folge, glatt((q - 0.24) / 0.48));
        else info.pose = mische(folge, stoss, 0.25 * Math.sin((q - 0.72) / 0.28 * Math.PI));
        info.dx = Math.sin(Math.min(1, q / 0.3) * Math.PI * 0.5) * 5;
        info.dy = -Math.abs(Math.sin(q * Math.PI * 2)) * 1.2;
      } else {
        if (q < 0.35) info.pose = mische(folge, sammeln, q / 0.35);
        else info.pose = mische(sammeln, b, glatt((q - 0.35) / 0.65));
        info.pose = poseMit(info.pose, { handNOffen: q < 0.6 ? 1 : 0, handFOffen: q < 0.6 ? 1 : 0 });
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.meister = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, rot = "#ff7a3a", gold = "#ffd34a", tief = "#c93a22";
      if (phase === "vor") {
        var al = 0.25 + q * 0.55;
        fxRing(c, 0, 0, 24 + q * 22, rot, 0.3 + q * 0.25, 1.8);
        fxBogen(c, 0, 0, 30 + q * 12, q * 5, q * 5 + 1.2, gold, al * 0.6, 2.0);
        for (var i = 0; i < 4; i++) {
          var a0 = q * 9 + i * 1.57;
          var px = 4 + Math.cos(a0) * (20 - i * 2.5), py = sy - 21 + Math.sin(a0) * (14 - i * 1.5);
          fxFunke(c, px, py, i % 2 ? gold : rot, al * (0.6 + 0.3 * Math.sin(q * 12 + i)));
        }
        for (var j = 0; j < 5; j++) {
          var aj = q * 4 + j * 1.26;
          fxStrich(c, 4 + Math.cos(aj) * 26, sy - 20 + Math.sin(aj) * 18, 4 + Math.cos(aj) * (32 + q * 6), sy - 20 + Math.sin(aj) * (23 + q * 4), gold, 0.25 + q * 0.25, 1.2);
        }
      } else if (phase === "haupt") {
        var a = 1 - q * 0.55;
        /* Drachen-Aura hinter dem Meister */
        c.globalAlpha = 0.55 * a;
        c.strokeStyle = rot; c.lineWidth = 6.5; c.lineCap = "round"; c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-34, sy + 12);
        c.bezierCurveTo(-46, sy - 18, -20, sy - 48, 6, sy - 40);
        c.bezierCurveTo(26, sy - 34, 30, sy - 16, 46, sy - 24);
        c.stroke();
        c.strokeStyle = gold; c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(-32, sy + 10);
        c.bezierCurveTo(-43, sy - 17, -19, sy - 45, 5, sy - 38);
        c.bezierCurveTo(24, sy - 32, 29, sy - 15, 44, sy - 22);
        c.stroke();
        for (var k = 0; k < 3; k++) {
          var rr = 26 + k * 13 + q * 18;
          fxBogen(c, 36, sy - 24, rr, -0.62 + k * 0.15, 0.22 + k * 0.1, k % 2 ? gold : rot, (0.42 - k * 0.1) * a, 2.2 - k * 0.4);
        }
        fxRing(c, 8, 0, 34 + q * 46, rot, 0.42 * a, 2.2);
        for (var m = 0; m < 6; m++) {
          var am = q * Math.PI * 3 + m * 1.05;
          fxFunke(c, 38 + Math.cos(am) * (16 + m * 2), sy - 24 + Math.sin(am) * 11, m % 2 ? gold : "#fff3c4", 0.7 * a);
        }
      } else {
        var f = (1 - q) * 0.55;
        fxWolke(c, 30, sy - 26 - q * 14, 7 + q * 7, "#e8d8c8", f * 0.5, 4);
        fxWolke(c, 14, sy - 36 - q * 20, 6 + q * 5, "#ffb46a", f * 0.3, 3);
        fxRing(c, 4, 0, 30 + q * 16, rot, f * 0.3, 1.4);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.meister = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, hx = 37, hy = sy - 25, rot = "#ff7a3a", gold = "#ffd34a";
      if (phase === "haupt") {
        var a = 1 - q * 0.45;
        /* Flammen zwischen den Handflächen */
        if (q < 0.5) {
          var r = 8 + q * 22;
          for (var i = 0; i < 5; i++) {
            var ang = -1.9 + i * 0.62 + Math.sin(t * 18 + i) * 0.12;
            fxStrich(c, hx - 4 + Math.cos(ang) * r * 0.3, hy + Math.sin(ang) * r * 0.3, hx - 4 + Math.cos(ang) * r * 1.5, hy + Math.sin(ang) * r * 1.5, i % 2 ? gold : rot, 0.68 * a, 2.6);
          }
        }
        /* Drachenkopf aus Flammen vor den Händen */
        var dx0 = hx + 8 + q * 16;
        c.globalAlpha = 0.85 * a;
        c.fillStyle = rot; c.strokeStyle = "#7a1f12"; c.lineWidth = 1.3; c.lineJoin = "round";
        c.beginPath();
        c.moveTo(dx0 - 8, hy + 2);
        c.quadraticCurveTo(dx0 + 4, hy - 12, dx0 + 21, hy - 7);
        c.lineTo(dx0 + 29, hy - 2);
        c.lineTo(dx0 + 20, hy + 5);
        c.quadraticCurveTo(dx0 + 8, hy + 9, dx0 - 8, hy + 2);
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = gold;
        c.beginPath();
        c.moveTo(dx0 + 8, hy - 5); c.lineTo(dx0 + 20, hy - 7); c.lineTo(dx0 + 13, hy - 1);
        c.closePath(); c.fill();
        c.fillStyle = "#fff3c4";
        c.beginPath(); c.moveTo(dx0 + 4, hy - 12); c.lineTo(dx0 + 8, hy - 19); c.lineTo(dx0 + 11, hy - 11); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(dx0 - 1, hy - 10); c.lineTo(dx0, hy - 17); c.lineTo(dx0 + 5, hy - 12); c.closePath(); c.fill();
        c.fillStyle = "#7a1f12";
        c.beginPath(); c.ellipse(dx0 + 16, hy - 2, 2.0, 1.3, 0.2, 0, Math.PI * 2); c.fill();
        for (var k = 0; k < 6; k++) {
          var ph = (q * 2.5 + k / 6) % 1;
          fxFunke(c, dx0 + 26 + ph * 26, hy + 2 + Math.sin(k * 5) * 10 - ph * 8, k % 2 ? gold : "#fff3c4", (1 - ph) * 0.8 * a);
        }
      } else if (phase === "vor") {
        var f = q;
        var rr = 6 + f * 14;
        fxBogen(c, 3, sy - 21, rr, -1.2 + q * 3, -1.2 + q * 3 + 1.6, gold, 0.2 + f * 0.5, 1.6);
        fxBogen(c, 3, sy - 21, rr * 0.72, 1.8 + q * 3, 1.8 + q * 3 + 1.4, "#ff7a3a", 0.2 + f * 0.45, 1.3);
        fxFunke(c, 4, sy - 21, "#fff3c4", f * 0.85);
      } else {
        fxWolke(c, 40, sy - 28 - q * 10, 6 + q * 6, "#ffb46a", (1 - q) * 0.35, 3);
      }
      c.restore();
    };

    /* ================================================================ RIESE */
    GEGNER_SPEZ_POSEN.riese = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var hoch = basis(style, t, { hx: -1, hy: sy + 2, lean: -0.16, head: -0.07, handN: [11, sy - 52], handF: [7, sy - 50], bendNear: -1, bendFar: -1, footN: [10, -3.2], footF: [-10, -3.2] });
      var hoch2 = basis(style, t, { hx: -2, hy: sy + 4, lean: -0.22, head: -0.05, handN: [13, sy - 57], handF: [9, sy - 55], bendNear: -1, bendFar: -1, footN: [11, -3.2], footF: [-11, -3.2] });
      var schlag = basis(style, t, { hx: 5, hy: sy + 10, lean: 0.55, head: 0.08, handN: [36, -5], handF: [30, -4], bendNear: -1, bendFar: -1, footN: [13, -3.2], footF: [-12, -3.2] });
      var folge = basis(style, t, { hx: 4.5, hy: sy + 8, lean: 0.48, head: 0.05, handN: [35, -7], handF: [29, -6], bendNear: -1, bendFar: -1, footN: [13, -3.2], footF: [-12, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.7 };
      if (phase === "vor") {
        var trem = Math.sin(t * 26) * 0.5 * q;
        if (q < 0.74) info.pose = mische(b, hoch, q / 0.74);
        else info.pose = mische(hoch, hoch2, glatt((q - 0.74) / 0.26));
        info.pose = poseMit(info.pose, { handN: [info.pose.handN[0] + trem, info.pose.handN[1]], handF: [info.pose.handF[0] - trem, info.pose.handF[1]] });
        info.dy = -q * 2.5;
      } else if (phase === "haupt") {
        if (q < 0.3) {
          info.pose = mische(hoch2, schlag, temp(q / 0.3));
          info.dy = -9 * Math.sin((q / 0.3) * Math.PI);
        } else if (q < 0.72) {
          info.pose = mische(schlag, folge, glatt((q - 0.3) / 0.42));
        } else {
          info.pose = mische(folge, hoch, glatt((q - 0.72) / 0.28));
          info.dy = 0;
        }
      } else {
        if (q < 0.3) info.pose = mische(folge, schlag, 0.35 * Math.sin((q / 0.3) * Math.PI));
        else info.pose = mische(schlag, b, glatt((q - 0.3) / 0.7));
        info.dx = -Math.sin(q * Math.PI) * 1.5;
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.riese = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var dunkel = "#3a2c22", hell = "#e8d8b8", grau = "#8a8278";
      if (phase === "vor") {
        var fl = 0.3 + 0.3 * Math.abs(Math.sin(t * 16));
        fxRing(c, 0, 0, 28 + q * 22, hell, 0.2 + fl * 0.4, 1.8);
        for (var i = 0; i < 6; i++) {
          var a = i * 1.05 + 0.3;
          var r0 = 26 + q * 14, r1 = 32 + q * 20 + (i % 2) * 5;
          fxStrich(c, Math.cos(a) * r0, Math.sin(a) * r0 * 0.28, Math.cos(a) * r1, Math.sin(a) * r1 * 0.28, i % 2 ? hell : "#b9a58a", 0.35 + q * 0.3, 1.6);
        }
        fxWolke(c, -12, -4, 4 + q * 5, "#b9a58a", 0.18 + q * 0.16, 3);
        fxWolke(c, 12, -4, 4 + q * 5, "#b9a58a", 0.18 + q * 0.16, 3);
      } else if (phase === "haupt") {
        var a2 = 1 - q * 0.5;
        if (q > 0.28) {
          var imp = Math.min(1, (q - 0.28) / 0.2);
          /* Risse im Boden */
          for (var k = 0; k < 6; k++) {
            var ang = -2.6 + k * 0.55;
            var rA = 10 + imp * 18, rB = 20 + imp * (42 + (k % 2) * 14);
            fxStrich(c, 32 + Math.cos(ang) * rA, Math.sin(ang) * rA * 0.22, 32 + Math.cos(ang) * rB, Math.sin(ang) * rB * 0.22, dunkel, 0.75 * a2, 2.4);
            fxStrich(c, 30 + Math.cos(ang) * rA, -0.6 + Math.sin(ang) * rA * 0.22, 30 + Math.cos(ang) * (rB * 0.8), -0.6 + Math.sin(ang) * (rB * 0.8) * 0.22, hell, 0.35 * a2, 1.0);
          }
          fxRing(c, 30, 0, 26 + imp * 76, hell, 0.55 * a2, 2.4);
          fxRing(c, 30, 0, 16 + imp * 48, "#d9c7a8", 0.32 * a2, 1.6);
          fxWolke(c, 26, -7, 8 + imp * 8, "#d9c7a8", 0.4 * a2, 5);
          fxWolke(c, 44, -5, 6 + imp * 6, "#b9a58a", 0.34 * a2, 4);
        }
        fxWolke(c, -10, -4, 6 + q * 5, "#b9a58a", 0.24 * a2, 3);
      } else {
        var f = (1 - q) * 0.45;
        fxRing(c, 30, 0, 66 + q * 24, hell, f * 0.5, 1.8);
        fxRing(c, 30, 0, 40 + q * 16, "#d9c7a8", f * 0.35, 1.3);
        fxWolke(c, 22, -8 - q * 5, 10 + q * 7, "#c9b89c", f * 0.55, 4);
        fxWolke(c, 42, -6 - q * 4, 8 + q * 5, "#b9a58a", f * 0.45, 3);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.riese = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, hell = "#f2e2c2", braun = "#8a6a4a";
      if (phase === "vor") {
        var al = 0.3 + q * 0.45;
        fxFunke(c, 10, sy - 52 - q * 4 + Math.sin(t * 18) * 1.2, hell, al);
        fxFunke(c, 6, sy - 50 - q * 4 - Math.sin(t * 17) * 1.2, "#ffd34a", al * 0.8);
        fxStern(c, 8, sy - 54 - q * 4, 4 + q * 3, hell, al * 0.6, 4, q * 2);
      } else if (phase === "haupt") {
        var imp = Math.max(0, (q - 0.28) / 0.72);
        if (imp > 0) {
          var al2 = 1 - q * 0.55;
          var mx = 32;
          /* Bodenriss vor der Figur: eine Zackenlinie, dunkler Spalt mit glühendem Kern */
          var rw = 24 + Math.min(1, imp * 1.55) * 110;
          var ra = Math.max(0, 0.95 - Math.max(0, q - 0.6) * 1.6);
          c.save();
          c.globalAlpha = ra; c.lineCap = "round"; c.lineJoin = "round";
          c.beginPath();
          c.moveTo(mx - rw, 1);
          c.lineTo(mx - rw * 0.62, -6);
          c.lineTo(mx - rw * 0.34, 3);
          c.lineTo(mx - rw * 0.1, -8);
          c.lineTo(mx + rw * 0.16, 2);
          c.lineTo(mx + rw * 0.44, -7);
          c.lineTo(mx + rw * 0.72, 3);
          c.lineTo(mx + rw, -3);
          c.strokeStyle = "#140e0a"; c.lineWidth = 5.6; c.stroke();
          c.strokeStyle = "#ffb347"; c.lineWidth = 2.2; c.stroke();
          c.restore();
          /* Steinsplitter fliegen nach oben */
          var ph = Math.min(1, imp * 1.25);
          for (var i = 0; i < 11; i++) {
            var vx = (i - 5) * 19 + Math.sin(i * 4 + q * 6) * 8;
            var h = 34 + (i % 4) * 17;
            var x = mx + vx * ph, y = -4 - Math.sin(ph * Math.PI) * h;
            var gr = 6 + (i % 4) * 2.2;
            c.save();
            c.translate(x, y); c.rotate(i * 0.8 + ph * 4.5);
            c.globalAlpha = Math.max(0, al2 * 0.98);
            c.fillStyle = i % 3 === 0 ? "#8a7a68" : i % 3 === 1 ? "#b9a58a" : "#6f6252";
            c.strokeStyle = "rgba(7,10,14,0.6)"; c.lineWidth = 1.1;
            c.beginPath();
            c.moveTo(-gr, -gr * 0.55); c.lineTo(gr * 0.55, -gr * 0.85); c.lineTo(gr, gr * 0.25); c.lineTo(gr * 0.3, gr * 0.8); c.lineTo(-gr * 0.8, gr * 0.5);
            c.closePath(); c.fill(); c.stroke();
            c.restore();
          }
          fxStern(c, 32, -8, 20 + (1 - Math.min(1, imp * 2)) * 10, "#ffe28a", 0.85 * al2, 7, q * 2.4);
          fxFunke(c, 32, -8, hell, 0.9 * al2);
        } else {
          fxFunke(c, 32, sy - 44 - q * 20, "#ffe28a", 0.5);
        }
      } else {
        var fa = (1 - q) * 0.4;
        for (var k = 0; k < 4; k++) {
          var ph2 = (q + k * 0.25) % 1;
          fxFunke(c, 24 + k * 5, -4 - Math.sin(ph2 * Math.PI) * 12, "#d9c7a8", fa * (1 - ph2 * 0.5));
        }
        fxWolke(c, 34, -6, 7 + q * 6, "#c9b89c", fa * 0.6, 3);
      }
      c.restore();
    };

    /* ================================================================ KOENIG */
    GEGNER_SPEZ_POSEN.koenig = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var tief = basis(style, t, { hx: -2, hy: sy + 8, lean: 0.14, head: 0.02, handN: [-3, sy - 18], handF: [11, sy - 16], footN: [9, -3.2], footF: [-9, -3.2] });
      var sprung = basis(style, t, { hx: 0, hy: sy + 5, lean: -0.08, head: -0.05, handN: [7, sy - 38], handF: [12, sy - 34], bendNear: -1, bendFar: -1, footN: [8, -3.2], footF: [-8, -3.2] });
      var luft = basis(style, t, { hx: 1, hy: sy + 3, lean: 0.18, head: 0.05, handN: [9, sy - 52], handF: [4, sy - 49], bendNear: -1, bendFar: -1, footN: [12, -15], footF: [-7, -17] });
      var landung = basis(style, t, { hx: 4, hy: sy + 10, lean: 0.46, head: 0.08, handN: [35, -5], handF: [28, -4], bendNear: -1, bendFar: -1, footN: [12, -3.2], footF: [-11, -3.2] });
      var folge = basis(style, t, { hx: 3, hy: sy + 7, lean: 0.3, head: 0.04, handN: [31, -10], handF: [24, -9], footN: [11, -3.2], footF: [-10, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.72 };
      if (phase === "vor") {
        if (q < 0.62) info.pose = mische(b, tief, q / 0.62);
        else if (q < 0.84) info.pose = mische(tief, sprung, glatt((q - 0.62) / 0.22));
        else info.pose = mische(sprung, luft, temp((q - 0.84) / 0.16));
        info.dy = Math.sin(Math.max(0, q - 0.84) / 0.16 * Math.PI * 0.5) * -4;
        info.rot = -0.08 * Math.sin(q * Math.PI * 2) * q;
      } else if (phase === "haupt") {
        if (q < 0.62) {
          var t2 = q / 0.62;
          info.pose = poseMit(luft, { lean: 0.18 - t2 * 0.1, head: 0.05 + t2 * 0.03, hy: sy + 3 + t2 * 2 });
          info.dy = -78 * Math.sin(t2 * Math.PI);
          info.rot = Math.sin(t2 * Math.PI * 2) * 0.16;
        } else if (q < 0.78) {
          info.pose = mische(luft, landung, temp((q - 0.62) / 0.16));
          info.dy = 0;
        } else {
          info.pose = mische(landung, folge, glatt((q - 0.78) / 0.22));
        }
      } else {
        if (q < 0.3) info.pose = mische(folge, landung, 0.45 * Math.sin((q / 0.3) * Math.PI));
        else if (q < 0.8) info.pose = mische(q < 0.6 ? landung : folge, b, glatt((q - 0.3) / 0.5));
        else info.pose = b;
        info.rot = Math.sin(q * Math.PI * 2) * 0.04 * (1 - q);
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.koenig = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, gold = "#ffd34a", purpur = "#a83b5e", weiss = "#fff3c4";
      if (phase === "vor") {
        var al = 0.25 + q * 0.5;
        fxRing(c, 0, 0, 24 + q * 26, gold, 0.3 + q * 0.3, 2.0);
        fxBogen(c, 0, 0, 34 + q * 12, q * 4, q * 4 + 0.9, purpur, al * 0.55, 2.4);
        fxBogen(c, 0, 0, 34 + q * 12, q * 4 + Math.PI, q * 4 + Math.PI + 0.9, gold, al * 0.45, 1.8);
        for (var i = 0; i < 5; i++) {
          var ang = -2.7 + i * 0.68;
          fxStrich(c, Math.cos(ang) * 24, sy - 34 + Math.sin(ang) * 22, Math.cos(ang) * (30 + q * 8), sy - 34 + Math.sin(ang) * (28 + q * 6), i % 2 ? gold : weiss, (0.25 + q * 0.3), 1.4);
        }
        fxFunke(c, 0, sy - 52, gold, al);
      } else if (phase === "haupt") {
        var luft = q < 0.62;
        var al2 = 1 - q * 0.4;
        if (luft) {
          /* goldene Aufstiegs-Schleppe */
          for (var s = 0; s < 6; s++) {
            var yy = -4 - s * 14 + (q * 40) % 14;
            fxStrich(c, -12 - s * 2, yy, -20 - s * 3, yy, s % 2 ? gold : purpur, 0.44 * al2, 1.8);
            fxStrich(c, 12 + s * 2, yy, 20 + s * 3, yy, s % 2 ? weiss : gold, 0.32 * al2, 1.3);
          }
          fxRing(c, 0, 0, 18 + q * 26, gold, 0.35 * al2, 2.0);
        } else {
          var imp = (q - 0.62) / 0.38;
          var ai = 1 - imp * 0.4;
          fxRing(c, 0, 0, 30 + imp * 96, gold, 0.62 * ai, 3.0);
          fxRing(c, 0, 0, 20 + imp * 60, purpur, 0.5 * ai, 2.2);
          fxRing(c, 0, 0, 12 + imp * 34, weiss, 0.35 * ai, 1.4);
          fxWolke(c, -22, -6, 8 + imp * 8, "#d9c7b0", 0.36 * ai, 4);
          fxWolke(c, 24, -6, 8 + imp * 8, "#d9c7b0", 0.36 * ai, 4);
          for (var k = 0; k < 6; k++) {
            var ak = -2.8 + k * 0.55;
            var r0 = 24 + imp * 30, r1 = 36 + imp * 56 + (k % 2) * 8;
            fxStrich(c, Math.cos(ak) * r0, Math.sin(ak) * r0 * 0.25, Math.cos(ak) * r1, Math.sin(ak) * r1 * 0.25, k % 2 ? gold : weiss, 0.5 * ai, 2.0);
          }
        }
      } else {
        var f = (1 - q) * 0.5;
        fxRing(c, 0, 0, 70 + q * 28, gold, f * 0.55, 2.0);
        fxRing(c, 0, 0, 40 + q * 20, purpur, f * 0.35, 1.4);
        fxWolke(c, -14 - q * 10, -6, 8 + q * 6, "#d9c7b0", f * 0.45, 3);
        for (var j = 0; j < 4; j++) {
          var a2 = j * 1.57 + q * 2;
          fxFunke(c, Math.cos(a2) * 32, -12 - q * 14 + Math.sin(a2) * 10, gold, f * 0.8);
        }
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.koenig = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, gold = "#ffd34a", weiss = "#fff6d2", purpur = "#a83b5e";
      if (phase === "vor") {
        var al = 0.35 + q * 0.5;
        /* kleinesgoldenes Krönchen über dem Kopf */
        var cx = 0, cy = sy - 46 - q * 3;
        c.globalAlpha = al;
        c.fillStyle = gold; c.strokeStyle = "rgba(7,10,14,0.55)"; c.lineWidth = 1.1; c.lineJoin = "round";
        c.beginPath();
        c.moveTo(cx - 8, cy + 4); c.lineTo(cx - 9, cy - 4); c.lineTo(cx - 4, cy - 1);
        c.lineTo(cx, cy - 7); c.lineTo(cx + 4, cy - 1); c.lineTo(cx + 9, cy - 4); c.lineTo(cx + 8, cy + 4);
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#e0445a"; kreis(c, cx, cy + 1, 1.4); c.fill();
        c.fillStyle = weiss; kreis(c, cx - 5, cy + 1.6, 0.9); c.fill(); kreis(c, cx + 5, cy + 1.6, 0.9); c.fill();
        c.globalAlpha = 1;
        fxStern(c, cx - 12, cy - 4, 3.2 + Math.sin(t * 16) * 1.2, weiss, al, 4, q * 3);
        fxFunke(c, cx + 11, cy - 3, gold, al);
      } else if (phase === "haupt") {
        var al2 = 1 - q * 0.45;
        if (q < 0.62) {
          /* Krone wirbelt mit dem König durch die Luft */
          var jy = dy || 0;
          c.globalAlpha = 0.9 * al2;
          c.save();
          c.translate(1 + (q % 0.2) * 4, sy - 50 + jy);
          c.rotate(q * Math.PI * 4);
          c.fillStyle = gold; c.strokeStyle = "#7a4f12"; c.lineWidth = 1.0; c.lineJoin = "round";
          c.beginPath();
          c.moveTo(-7, 4); c.lineTo(-8, -4); c.lineTo(-3.5, -0.5); c.lineTo(0, -7); c.lineTo(3.5, -0.5); c.lineTo(8, -4); c.lineTo(7, 4);
          c.closePath(); c.fill(); c.stroke();
          c.restore();
          c.globalAlpha = 1;
          for (var i = 0; i < 4; i++) {
            var ph = (q * 2.4 + i * 0.25) % 1;
            fxFunke(c, -14 - i * 5 - ph * 8, sy - 34 - ph * 12 + (i % 2) * 6 + jy, i % 2 ? gold : weiss, (1 - ph) * 0.8 * al2);
          }
        } else {
          var imp = (q - 0.62) / 0.38;
          var ai = 1 - imp * 0.35;
          fxStern(c, 4, -10, 15 + (1 - Math.min(1, imp * 2)) * 8, gold, 0.85 * ai, 8, q * 2.2);
          fxFunke(c, 4, -10, weiss, 0.85 * ai);
          for (var k = 0; k < 5; k++) {
            var ak = -2.6 + k * 0.65;
            fxStrich(c, Math.cos(ak) * 18, -8 + Math.sin(ak) * 10, Math.cos(ak) * (32 + imp * 26), -8 + Math.sin(ak) * (18 + imp * 14), k % 2 ? gold : purpur, 0.55 * ai, 2.0);
          }
          for (var m = 0; m < 4; m++) {
            var ph2 = Math.min(1, imp * 1.4 + m * 0.12);
            fxFunke(c, -26 + m * 18, -10 - Math.sin(ph2 * Math.PI) * 22, m % 2 ? gold : weiss, ai * (1 - ph2 * 0.5));
          }
        }
      } else {
        var f = (1 - q) * 0.7;
        for (var s = 0; s < 3; s++) {
          var a2 = q * Math.PI * 3 + s * 2.09;
          fxStern(c, Math.cos(a2) * 12, sy - 44 + Math.sin(a2) * 4, 3.0, s % 2 ? gold : weiss, f, 4, a2);
        }
        fxFunke(c, 20, -8, gold, f * 0.7);
      }
      c.restore();
    };

    /* ================================================================== OPA */
    GEGNER_SPEZ_POSEN.opa = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var zuck = Math.sin(t * 34) * 0.5;
      var back = basis(style, t, { hx: -2 + zuck * 0.4, hy: sy + 2, lean: -0.16, head: -0.22, handN: [-3, sy - 30], handF: [13, sy - 24], footN: [6, -3.2], footF: [-7, -3.2] });
      var peak = basis(style, t, { hx: -4, hy: sy + 4, lean: -0.24, head: -0.32, handN: [-8, sy - 34], handF: [14, sy - 22], footN: [7, -3.2], footF: [-8, -3.2] });
      var stoss = basis(style, t, { hx: 6, hy: sy + 2, lean: 0.38, head: 0.34, handN: [-11, sy - 25], handF: [3, sy - 34], footN: [12, -3.2], footF: [-13, -3.2] });
      var folge = basis(style, t, { hx: 5, hy: sy + 2.5, lean: 0.3, head: 0.2, handN: [-7, sy - 23], handF: [5, sy - 32], footN: [11, -3.2], footF: [-12, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.75, propW: 1.35 };
      if (phase === "vor") {
        if (q < 0.66) info.pose = mische(b, back, glatt(q / 0.66));
        else info.pose = mische(back, peak, glatt((q - 0.66) / 0.34));
        info.pose = poseMit(info.pose, {
          handN: [info.pose.handN[0] + zuck * q, info.pose.handN[1]],
          head: info.pose.head - Math.abs(zuck) * 0.02 * q
        });
        info.propW = lerp(1.35, -1.15, glatt(q / 0.8));
        info.rot = -0.05 * q + Math.sin(t * 30) * 0.012 * q;
        info.dx = -Math.sin(q * Math.PI) * 4;
      } else if (phase === "haupt") {
        if (q < 0.2) info.pose = mische(peak, stoss, temp(q / 0.2));
        else if (q < 0.62) info.pose = mische(stoss, folge, glatt((q - 0.2) / 0.42) * 0.55);
        else info.pose = mische(folge, peak, 0.2 * Math.sin((q - 0.62) / 0.38 * Math.PI));
        info.dx = Math.sin(Math.min(1, q / 0.25) * Math.PI * 0.5) * 8;
        info.dy = -Math.abs(Math.sin(q * Math.PI * 2)) * 1.2;
        info.propW = lerp(-1.15, -2.45, glatt(Math.min(1, q / 0.25)));
      } else {
        if (q < 0.25) info.pose = mische(folge, peak, 0.4 * Math.sin((q / 0.25) * Math.PI));
        else info.pose = mische(q < 0.5 ? peak : back, b, glatt((q - 0.25) / 0.75));
        info.pose = poseMit(info.pose, { lean: info.pose.lean + Math.sin(q * Math.PI * 5) * 0.05 * (1 - q) });
        info.propW = lerp(-2.2, 1.35, glatt((q - 0.25) / 0.75));
        info.rot = Math.sin(q * Math.PI * 4) * 0.07 * (1 - q);
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.opa = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, gold = "#ffd34a", weiss = "#fff3c4", gr = "#b9a58a";
      if (phase === "vor") {
        var al = 0.22 + q * 0.42;
        fxRing(c, 0, 0, 18 + q * 16, gr, 0.22 + q * 0.24, 1.4);
        for (var i = 0; i < 3; i++) {
          var wob = Math.sin(t * 30 + i * 2) * 2.2;
          fxBogen(c, -4 + wob, sy - 28, 22 + i * 5 + q * 4, 2.2 + i * 0.2, 3.6 + i * 0.2, i % 2 ? "#d9c7a8" : gr, al * 0.55, 1.4);
        }
        /* Zitter-Funken an Stock und Kopf */
        for (var k = 0; k < 3; k++) {
          fxStrich(c, -10 - k * 3 - Math.sin(t * 28 + k) * 2, sy - 30 - k * 5, -15 - k * 3, sy - 33 - k * 5, gold, al * 0.6, 1.2);
        }
      } else if (phase === "haupt") {
        var a = 1 - q * 0.45;
        for (var s = 0; s < 6; s++) {
          var yy = sy - 16 - s * 5;
          var len = 14 + (s % 3) * 7;
          fxStrich(c, -16 - (s % 2) * 4 - q * 10, yy, -16 - len - (s % 2) * 4 - q * 10, yy, s % 2 ? weiss : gold, 0.55 * a, s % 2 ? 1.6 : 1.1);
        }
        fxRing(c, 8, 0, 24 + q * 24, gold, 0.28 * a, 1.5);
        fxStrich(c, 12, sy - 30, 34, sy - 31, weiss, 0.5 * a, 1.8);
        fxStrich(c, 12, sy - 34, 30, sy - 36, gold, 0.4 * a, 1.4);
      } else {
        var f = (1 - q) * 0.45;
        fxRing(c, 0, 0, 20 + q * 8, gr, f * 0.5, 1.2);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.opa = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, gold = "#ffd34a", weiss = "#fff3c4", gr = "#b9a58a";
      if (phase === "vor") {
        var al = 0.35 + q * 0.45;
        /* Brillenglanz */
        fxFunke(c, 4, sy - 38, weiss, al);
        fxFunke(c, 1, sy - 37, gold, al * 0.8);
        fxStrich(c, 10 + q * 4, sy - 40, 15 + q * 5, sy - 42, gr, al * 0.7, 1.2);
      } else if (phase === "haupt") {
        var a = 1 - q * 0.4;
        /* Aufprall-Kopfnuss am Vorderkopf */
        var ix = 54, iy = sy - 30;
        fxStern(c, ix, iy, 12 + (1 - Math.min(1, q * 2.2)) * 9, gold, 0.85 * a, 7, q * 2.6);
        fxFunke(c, ix, iy, weiss, 0.9 * a);
        /* herausfliegendes Gebiss */
        if (q > 0.16) {
          var ph = Math.min(1, (q - 0.16) / 0.74);
          var gx = 42 + ph * 34, gy = sy - 27 - Math.sin(ph * Math.PI) * 15 + ph * 6;
          c.globalAlpha = a;
          c.save();
          c.translate(gx, gy); c.rotate(ph * 1.8);
          c.fillStyle = weiss; c.strokeStyle = "rgba(7,10,14,0.6)"; c.lineWidth = 0.9;
          rr(c, -7, -2.5, 14, 5, 2); c.fill(); c.stroke();
          c.strokeStyle = "rgba(7,10,14,0.45)"; c.lineWidth = 0.6;
          for (var z = -4; z <= 4; z += 2.2) {
            c.beginPath(); c.moveTo(z, -2.5); c.lineTo(z, 2.5); c.stroke();
          }
          c.restore();
        }
        for (var k = 0; k < 4; k++) {
          var a2 = -1.2 + k * 0.8;
          fxStern(c, ix + Math.cos(a2) * (14 + q * 12), iy + Math.sin(a2) * (12 + q * 10), 3.2, k % 2 ? weiss : "#ffb86a", 0.65 * a, 4, q * 3 + k);
        }
      } else {
        var f = (1 - q) * 0.85;
        for (var s = 0; s < 3; s++) {
          var a3 = q * Math.PI * 5 + s * 2.09;
          fxStern(c, Math.cos(a3) * 9, sy - 44 + Math.sin(a3) * 3.4, 2.8, s % 2 ? gold : weiss, f, 4, a3);
        }
        fxFunke(c, 2, sy - 40, weiss, f * 0.5);
      }
      c.restore();
    };

    /* ================================================================= BOXER */
    GEGNER_SPEZ_POSEN.boxer = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var tief = basis(style, t, { hx: -1, hy: sy + 9 + Math.sin(t * 22) * 0.3, lean: 0.22, head: 0.02, handN: [13, sy - 10], handF: [8, sy - 12], footN: [8, -3.2], footF: [-8, -3.2] });
      var tief2 = basis(style, t, { hx: -2, hy: sy + 12, lean: 0.12, head: 0.0, handN: [3, sy - 5], handF: [11, sy - 15], footN: [9, -3.2], footF: [-9, -3.2] });
      var haken = basis(style, t, { hx: 4, hy: sy + 2, lean: 0.18, head: 0.02, handN: [39, sy - 9], handF: [12, sy - 30], footN: [10, -3.2], footF: [-9, -3.2] });
      var upper = basis(style, t, { hx: 3, hy: sy - 1, lean: -0.14, head: -0.06, handN: [31, sy - 32], handF: [13, sy - 31], footN: [9, -2.0], footF: [-9, -3.2] });
      var stolz = basis(style, t, { hx: 1, hy: sy, lean: -0.04, head: -0.03, handN: [24, sy - 34], handF: [6, sy - 26], footN: [7, -3.2], footF: [-8, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.78 };
      if (phase === "vor") {
        if (q < 0.7) info.pose = mische(b, tief, glatt(q / 0.7));
        else info.pose = mische(tief, tief2, glatt((q - 0.7) / 0.3));
        info.dy = Math.sin(q * Math.PI) * 1.5;
      } else if (phase === "haupt") {
        if (q < 0.24) info.pose = mische(tief2, haken, temp(q / 0.24));
        else if (q < 0.52) info.pose = mische(haken, upper, glatt((q - 0.24) / 0.28));
        else if (q < 0.76) info.pose = upper;
        else info.pose = mische(upper, stolz, glatt((q - 0.76) / 0.24));
        info.dy = -Math.pow(Math.min(1, q / 0.5), 2) * 4.5 + (q > 0.75 ? (q - 0.75) * 10 : 0);
        info.rot = -0.05 * Math.sin(Math.min(1, q / 0.55) * Math.PI);
      } else {
        if (q < 0.35) info.pose = mische(stolz, upper, 0.25 * Math.sin((q / 0.35) * Math.PI));
        else info.pose = mische(stolz, b, glatt((q - 0.35) / 0.65));
        info.pose = poseMit(info.pose, { handN: [info.pose.handN[0] + Math.sin(q * Math.PI * 4) * 0.8 * (1 - q), info.pose.handN[1]] });
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.boxer = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, rot = "#ff5f5f", gold = "#ffe28a", weiss = "#fff6e8";
      if (phase === "vor") {
        var al = 0.24 + q * 0.4;
        fxRing(c, 0, 0, 20 + q * 18, rot, 0.26 + q * 0.25, 1.6);
        for (var i = 0; i < 3; i++) {
          var wob = Math.sin(t * 18 + i * 1.7) * 2;
          fxBogen(c, 0, sy - 18 + wob, 22 + i * 4, 0.4, 1.6, i % 2 ? gold : rot, al * 0.5, 1.4);
        }
        /* Druckfeder-Anlauf: kleine Wirbel am Boden */
        for (var k = 0; k < 3; k++) {
          fxBogen(c, 2 - k * 3, -3, 14 - k * 3, 0.1 + q * 3, 2.4 + q * 3, rot, 0.25 + q * 0.25, 1.3);
        }
      } else if (phase === "haupt") {
        var a = 1 - q * 0.45;
        var al2 = 1 - q * 0.3;
        /* BOING-Feder vom Boden zum Handschuh */
        var progress = Math.min(1, q / 0.42);
        var fx0 = 12, fy0 = -3, fx1 = 30 + progress * 8, fy1 = sy - 9 - progress * 20;
        var n = 5;
        c.save();
        c.globalAlpha = 0.7 * al2;
        c.strokeStyle = gold; c.lineWidth = 2.2; c.lineJoin = "round"; c.lineCap = "round";
        c.beginPath();
        c.moveTo(fx0, fy0);
        for (var s = 1; s <= n; s++) {
          var tt = s / (n + 1);
          var px = lerp(fx0, fx1, tt) + (s % 2 ? 7 : -7);
          var py = lerp(fy0, fy1, tt);
          c.lineTo(px, py);
        }
        c.lineTo(fx1, fy1);
        c.stroke();
        c.restore();
        /* Slapstick-Ringwellen */
        for (var r = 0; r < 3; r++) {
          var rr = 16 + r * 10 + q * 30;
          fxRing(c, fx1, 0, rr, r % 2 ? rot : gold, (0.36 - r * 0.09) * a, 1.8 - r * 0.3);
        }
        fxFunke(c, fx1, fy1, weiss, 0.7 * a);
        fxStern(c, fx1, fy1, 6 + progress * 7, gold, 0.6 * a, 6, q * 2.4);
      } else {
        var f = (1 - q) * 0.5;
        fxRing(c, fxDummy(), 0, 26 + q * 12, rot, f * 0.4, 1.4);
        fxWolke(c, 4, -5, 5 + q * 5, "#e8d8c0", f * 0.4, 3);
      }
      c.restore();
    };
    function fxDummy() { return 4; }
    GEGNER_SPEZ_VORN.boxer = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, red = "#ff5f5f", gold = "#ffe28a", weiss = "#fff6e8";
      if (phase === "vor") {
        var al = 0.3 + q * 0.5;
        fxBogen(c, 8, sy - 10, 12 + q * 4, -0.6 + q * 2, 0.6 + q * 2, red, al * 0.55, 1.6);
        fxFunke(c, 12, sy - 13, gold, al * 0.8);
      } else if (phase === "haupt") {
        var al2 = 1 - q * 0.35;
        var gx = 24 + Math.pow(Math.min(1, q / 0.45), 2) * 12;
        var gy = sy - 10 - Math.pow(Math.min(1, q / 0.55), 2) * 18;
        /* großer BOING-Schriftzug */
        fxText(c, "BOING!", gx + 2, sy - 46 - q * 5, gold, 14, Math.min(1, q * 4) * (1 - Math.max(0, q - 0.7) / 0.3), -0.16);
        /* Sternchen und Schnörkel um den Handschuh */
        var ph = Math.min(1, q / 0.5);
        fxStern(c, gx, gy, 11 + (1 - ph) * 8, gold, 0.8 * al2, 7, q * 2.8);
        fxFunke(c, gx, gy, weiss, 0.85 * al2);
        for (var i = 0; i < 5; i++) {
          var a = -2.5 + i * 0.72 + q * 0.5;
          fxStern(c, gx + Math.cos(a) * (16 + q * 12), gy + Math.sin(a) * (13 + q * 9), 3.0, i % 2 ? weiss : red, 0.62 * al2, 4, a + q * 3);
        }
        /* Gummifeder-Spirale vorn */
        fxBogen(c, gx - 8, gy + 12, 10, -0.4 + q * 4, 0.9 + q * 4, gold, 0.45 * al2, 1.6);
        fxBogen(c, gx - 4, gy + 18, 13, -0.1 + q * 4, 1.2 + q * 4, weiss, 0.32 * al2, 1.2);
      } else {
        var f = (1 - q) * 0.6;
        fxText(c, "BOING!", 26, sy - 48 - q * 6, gold, 12, f * 0.55, 0.1);
        fxFunke(c, 28, sy - 30 - q * 6, weiss, f * 0.5);
      }
      c.restore();
    };

    /* ============================================================ BODYBUILDER */
    GEGNER_SPEZ_POSEN.bodybuilder = function (cfg, style, phase, q, e, t) {
      var sy = cfg.standY, b = basisPose(style, t);
      var prahl = basis(style, t, { hx: 0, hy: sy + 1, lean: -0.06, head: -0.03, handN: [18, sy - 30], handF: [15, sy - 28], footN: [11, -3.2], footF: [-11, -3.2] });
      var hoch = basis(style, t, { hx: -1, hy: sy + 1, lean: -0.14, head: -0.05, handN: [9, sy - 48], handF: [6, sy - 46], bendNear: -1, bendFar: -1, footN: [11, -3.2], footF: [-11, -3.2] });
      var greifen = basis(style, t, { hx: 3, hy: sy + 5, lean: 0.28, head: 0.04, handN: [30, sy - 22], handF: [26, sy - 20], footN: [12, -3.2], footF: [-11, -3.2] });
      var stemmen = basis(style, t, { hx: 0, hy: sy - 1, lean: -0.14, head: -0.05, handN: [10, sy - 53], handF: [7, sy - 51], bendNear: -1, bendFar: -1, footN: [10, -3.2], footF: [-12, -3.2] });
      var werfen = basis(style, t, { hx: 5, hy: sy + 3, lean: 0.42, head: 0.06, handN: [39, sy - 24], handF: [34, sy - 22], bendNear: -1, bendFar: -1, footN: [13, -3.2], footF: [-12, -3.2] });
      var folge = basis(style, t, { hx: 4.5, hy: sy + 4, lean: 0.34, head: 0.04, handN: [35, sy - 17], handF: [30, sy - 15], bendNear: -1, bendFar: -1, footN: [13, -3.2], footF: [-12, -3.2] });
      var stolz = basis(style, t, { hx: 1, hy: sy, lean: -0.02, head: -0.02, handN: [14, sy - 28], handF: [9, sy - 24], footN: [10, -3.2], footF: [-10, -3.2] });
      var info = { pose: b, dy: 0, dx: 0, rot: 0, pivot: sy * 0.72, propW: 0.55, propWeg: false };
      if (phase === "vor") {
        if (q < 0.45) info.pose = mische(b, prahl, glatt(q / 0.45));
        else info.pose = mische(prahl, hoch, glatt((q - 0.45) / 0.55));
        var flex = 0.35 * Math.sin(q * Math.PI) + Math.sin(t * 22) * 0.25 * q;
        info.pose = poseMit(info.pose, {
          handN: [info.pose.handN[0] + flex, info.pose.handN[1]],
          handF: [info.pose.handF[0] - flex * 0.6, info.pose.handF[1]],
          hy: info.pose.hy + Math.sin(t * 20) * 0.3
        });
        info.propW = lerp(0.55, -1.4, glatt(q));
        if (q > 0.8) info.propW = lerp(-1.4, -0.7, (q - 0.8) / 0.2);
        info.dx = -Math.sin(q * Math.PI) * 3;
      } else if (phase === "haupt") {
        info.propWeg = true;
        if (q < 0.24) info.pose = mische(b, greifen, temp(q / 0.24));
        else if (q < 0.54) info.pose = mische(greifen, stemmen, glatt((q - 0.24) / 0.30));
        else if (q < 0.68) info.pose = mische(stemmen, werfen, temp((q - 0.54) / 0.14));
        else info.pose = mische(werfen, folge, glatt((q - 0.68) / 0.32));
        if (q >= 0.28 && q < 0.54) {
          var shake = Math.sin(t * 36) * 0.55;
          info.pose = poseMit(info.pose, {
            handN: [info.pose.handN[0] + shake, info.pose.handN[1]],
            handF: [info.pose.handF[0] - shake, info.pose.handF[1]]
          });
          info.dy = -3 * Math.sin((q - 0.28) / 0.26 * Math.PI);
        } else if (q >= 0.54) {
          info.dx = Math.sin(Math.min(1, (q - 0.54) / 0.2) * Math.PI * 0.5) * 6;
        }
      } else {
        info.propWeg = false;
        if (q < 0.3) info.pose = mische(folge, stolz, glatt(q / 0.3));
        else info.pose = mische(stolz, b, glatt((q - 0.3) / 0.7));
        info.pose = poseMit(info.pose, {
          handN: [info.pose.handN[0] + Math.sin(t * 16) * 0.4 * (1 - q), info.pose.handN[1]],
          handF: [info.pose.handF[0], info.pose.handF[1] + Math.cos(q * Math.PI * 3) * 1.2 * (1 - q)]
        });
        info.propW = lerp(0.1, 0.55, glatt(q));
        info.rot = Math.sin(q * Math.PI * 2) * 0.035 * (1 - q);
      }
      return info;
    };
    GEGNER_SPEZ_HINTER.bodybuilder = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, orange = "#ffb347", weiss = "#fff3d6", rot = "#e0603a";
      if (phase === "vor") {
        var al = 0.25 + q * 0.5;
        fxRing(c, 0, 0, 24 + q * 22, orange, 0.28 + q * 0.3, 1.8);
        /* Kraftstrahlen hinter den Schultern */
        for (var i = 0; i < 7; i++) {
          var a = -2.9 + i * 0.45;
          var r0 = 26 + q * 6 + (i % 2) * 4, r1 = r0 + 13 + q * 9;
          fxStrich(c, Math.cos(a) * r0, sy - 24 + Math.sin(a) * r0 * 0.9, Math.cos(a) * r1, sy - 24 + Math.sin(a) * r1 * 0.9, i % 2 ? weiss : orange, al * 0.55, 1.8);
        }
        fxBogen(c, 0, sy - 24, 32 + q * 8, Math.PI * 0.15, Math.PI * 0.85, orange, al * 0.45, 2.0);
        fxBogen(c, 0, sy - 24, 38 + q * 8, Math.PI * 1.15, Math.PI * 1.85, weiss, al * 0.35, 1.5);
      } else if (phase === "haupt") {
        var a2 = 1 - q * 0.45;
        if (q < 0.54) {
          /* Stemm-Aura */
          var au = Math.min(1, q / 0.24) * (1 - Math.max(0, q - 0.46) / 0.08 * 0.4);
          fxBogen(c, 0, sy - 30, 34 + Math.sin(t * 22) * 1.5, 0.3, 2.84, orange, 0.35 * au, 2.4);
          fxBogen(c, 0, sy - 30, 41, 0.65, 2.5, weiss, 0.28 * au, 1.6);
          fxRing(c, 0, 0, 30 + q * 14, orange, 0.3 * au, 1.8);
          fxWolke(c, -16, -5, 5 + q * 5, "#d9c7b0", 0.28 * au, 3);
          fxWolke(c, 16, -5, 5 + q * 5, "#d9c7b0", 0.28 * au, 3);
        } else {
          /* Wurf-Schwung */
          var tw = (q - 0.54) / 0.46;
          fxRing(c, 6, 0, 30 + tw * 42, orange, 0.42 * a2, 2.2);
          fxRing(c, 6, 0, 18 + tw * 28, weiss, 0.3 * a2, 1.5);
          for (var k = 0; k < 5; k++) {
            var yy = sy - 14 - k * 8;
            fxStrich(c, 30 + k * 2, yy, 48 + k * 3 + tw * 10, yy - 2, k % 2 ? weiss : orange, 0.48 * a2, 1.7);
          }
          fxWolke(c, 10, -6, 7 + tw * 6, "#d9c7b0", 0.3 * a2, 4);
        }
      } else {
        var f = (1 - q) * 0.45;
        fxRing(c, 0, 0, 34 + q * 16, orange, f * 0.45, 1.5);
        for (var s = 0; s < 3; s++) {
          var a3 = q * Math.PI * 2 + s * 2.09;
          fxFunke(c, Math.cos(a3) * 22, -10 - q * 8 + Math.sin(a3) * 8, weiss, f * 0.7);
        }
        fxWolke(c, 20, -5, 6 + q * 5, "#d9c7b0", f * 0.35, 3);
      }
      c.restore();
    };
    GEGNER_SPEZ_VORN.bodybuilder = function (c, e, phase, q, t, cfg, dy) {
      c.save();
      var sy = cfg.standY, orange = "#ffb347", weiss = "#fff3d6", gruen = "#66b45f", gruenD = "#3b7a48";
      if (phase === "vor") {
        var al = 0.35 + q * 0.5;
        var hx0 = 14, hy0 = sy - 38 - q * 12;
        fxStern(c, hx0, hy0, 4 + q * 3, weiss, al * 0.8, 4, q * 2);
        fxFunke(c, hx0 + 1, hy0, orange, al);
        /* Schweißtropfen */
        for (var i = 0; i < 3; i++) {
          var ph = (q * 2 + i * 0.3) % 1;
          c.globalAlpha = (1 - ph) * al;
          c.fillStyle = "#bfe8ff";
          c.beginPath(); c.ellipse(-14 - ph * 9, sy - 24 + ph * 11, 1.2, 2.1, 0.4, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      } else if (phase === "haupt") {
        var a = 1 - q * 0.25;
        if (q >= 0.24 && q < 0.68) {
          /* hochgehobener Gecko */
          var lift = Math.min(1, (q - 0.24) / 0.3);
          var wob = Math.sin(t * 24) * 0.08;
          var gx = 9 + Math.sin(q * Math.PI * 3) * 1.5;
          var gy = lerp(sy - 24, sy - 58, glatt(lift));
          c.save();
          c.translate(gx, gy); c.rotate(wob + Math.sin(t * 16) * 0.06);
          c.globalAlpha = a;
          /* Schwanz */
          c.strokeStyle = gruenD; c.lineWidth = 4.2; c.lineCap = "round";
          c.beginPath(); c.moveTo(-7, 8); c.quadraticCurveTo(-15, 12, -13, 2); c.stroke();
          /* Körper */
          c.fillStyle = gruen; c.strokeStyle = "rgba(7,10,14,0.6)"; c.lineWidth = 1.2;
          c.beginPath(); c.ellipse(0, 4, 7.2, 10.5, 0.06, 0, Math.PI * 2); c.fill(); c.stroke();
          /* schlackernde Beine */
          c.strokeStyle = gruen; c.lineWidth = 3.4; c.lineCap = "round";
          c.beginPath(); c.moveTo(-3, 12); c.lineTo(-6 + Math.sin(t * 18) * 2, 20);
          c.moveTo(3, 12); c.lineTo(6 + Math.sin(t * 18 + 1) * 2, 19); c.stroke();
          /* Kopf */
          c.fillStyle = gruen; c.strokeStyle = "rgba(7,10,14,0.6)"; c.lineWidth = 1.2;
          c.beginPath(); c.ellipse(1, -8, 7.2, 6.2, -0.08, 0, Math.PI * 2); c.fill(); c.stroke();
          c.fillStyle = "#c9303c"; c.fillRect(-5.6, -12.6, 11.2, 2.2);
          c.fillStyle = "#f7f4e0"; c.beginPath(); c.ellipse(4.2, -9, 2.0, 2.4, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#1c1a16"; c.beginPath(); c.ellipse(4.8, -8.8, 1.1, 1.5, 0, 0, Math.PI * 2); c.fill();
          c.restore();
          /* Halte-Glitzer an den Händen */
          fxFunke(c, 8, gy - 4, weiss, a * 0.8);
          fxFunke(c, 11, gy + 6, orange, a * 0.7);
          fxStrich(c, -6, gy - 14, 22, gy - 14, weiss, 0.35 * a, 1.6);
        }
        if (q >= 0.54) {
          var ph = Math.min(1, (q - 0.54) / 0.46);
          /* weggeworfener Gecko fliegt vorn hinaus */
          var gx2 = 16 + ph * 46;
          var gy2 = sy - 55 - Math.sin(ph * Math.PI) * 9 + ph * 42;
          if (ph < 1) {
            c.save();
            c.translate(gx2, gy2); c.rotate(ph * 7.5 + 0.4);
            c.globalAlpha = 1 - ph * 0.45;
            c.fillStyle = gruen; c.strokeStyle = gruenD; c.lineWidth = 1.2;
            c.beginPath(); c.ellipse(0, 0, 6.2, 9.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
            c.beginPath(); c.ellipse(1, -10, 6.2, 5.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
            c.strokeStyle = gruen; c.lineWidth = 3.1; c.lineCap = "round";
            c.beginPath(); c.moveTo(-3, 8); c.lineTo(-8, 15); c.moveTo(3, 8); c.lineTo(8, 14);
            c.moveTo(-4, -2); c.lineTo(-12, -5); c.moveTo(4, -2); c.lineTo(11, 1); c.stroke();
            c.fillStyle = "#c9303c"; c.fillRect(-5.4, -14.4, 10.8, 2.1);
            c.restore();
            fxStrich(c, gx2 - 20, gy2 + 2, gx2 - 6, gy2 + 1, weiss, (1 - ph) * 0.6, 1.7);
            fxStrich(c, gx2 - 18, gy2 + 9, gx2 - 5, gy2 + 6, orange, (1 - ph) * 0.5, 1.4);
          }
          if (ph > 0.72) {
            var im = (ph - 0.72) / 0.28;
            fxStern(c, 62, -8, 10 + (1 - im) * 6, orange, 0.7 * (1 - im * 0.4), 6, ph * 3);
            fxWolke(c, 58, -5, 6 + im * 5, "#d9c7b0", 0.42 * (1 - im * 0.4), 4);
            fxFunke(c, 62, -8, weiss, 0.75 * (1 - im * 0.4));
            fxText(c, "WUMMS!", 50, -28 - im * 4, weiss, 13, Math.min(1, im * 3), -0.1);
          }
        } else if (q < 0.24) {
          fxStern(c, 28, sy - 22, 5 + q * 12, orange, 0.55 * (1 - q * 2), 6, q * 3);
        }
      } else {
        var f = (1 - q) * 0.6;
        fxStern(c, 12, sy - 34 + q * 6, 3.2, weiss, f, 4, q * 2);
        fxFunke(c, 14, sy - 32, orange, f * 0.8);
        fxText(c, "WUMMS!", 48, -30 - q * 5, weiss, 12, f * 0.4, 0.08);
      }
      c.restore();
    };
  })();

  /* --- fig-spez-teil-c.js --- */
  /* Spezialangriffe Teil C: punk, koch, ninja, anzug, tuersteher, rollschuhe, zauberer, kellner */

  function spcPose(style, t, over) {
    return poseMit(basisPose(style, t), over || {});
  }

  /* ------------------------------------------------------------- PUNK */
  GEGNER_SPEZ_POSEN.punk = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45 };
    if (phase === "vor") {
      var b1 = Math.abs(Math.sin(q * Math.PI * 3));
      var hu = glatt(eins(q / 0.8));
      info.pose = poseMit(base, {
        hy: sy - b1 * 5 * hu, hx: -2 * hu, lean: -0.12 * hu, head: -0.06 * hu,
        handN: [lerp(8, -8, hu), sy - lerp(18, 46, hu) + b1 * 4],
        handF: [lerp(4, 16, hu), sy - lerp(17, 40, hu) - b1 * 4],
        footN: [4 + b1 * 3, -3.2 - b1 * 3 * hu], footF: [-5 - b1 * 2, -3.2 - (1 - b1) * 3 * hu],
        bendNear: -1 * hu, bendFar: -1 * hu
      });
      info.dy = -b1 * 3 * hu;
    } else if (phase === "haupt") {
      var s = Math.sin(Math.min(1, q) * Math.PI);
      var flug = Math.sin(eins(q / 0.82) * Math.PI);
      info.pose = poseMit(base, {
        hx: lerp(-3, 5, eins(q / 0.35)), hy: sy - 5 * s, lean: 0.12 + 0.52 * s, head: 0.06 * s,
        handN: [lerp(-2, -18, s), sy - 34 - 8 * s],
        handF: [lerp(6, -8, s), sy - 30 - 4 * s],
        footN: [lerp(8, 47, temp(eins(q / 0.32))), -3.2 - 33 * s],
        footF: [lerp(-5, -17, s), -3.2 - 8 * s * flug],
        footNA: 0.36 * s, footFA: -0.2 * s
      });
      info.dy = -flug * 23;
      info.rot = s * 0.42;
      info.pivot = -45;
    } else {
      var r = glatt(q);
      var land = Math.sin(Math.min(1, q * 2.4) * Math.PI * 0.5) * (1 - r);
      info.pose = poseMit(base, {
        hx: lerp(2, 0, r), hy: sy + 9 * (1 - r) * (1 - r), lean: lerp(0.34, 0.08, r), head: lerp(0.12, 0.02, r),
        handN: [lerp(17, 8, r), sy - lerp(22, 19, r)],
        handF: [lerp(3, 4, r), sy - lerp(23, 17, r)],
        footN: [lerp(19, 4, glatt(r)), -3.2 - 2 * land],
        footF: [lerp(-14, -5, glatt(r)), -3.2 - 2 * land]
      });
      info.rot = lerp(0.34, 0, glatt(eins(q * 1.5)));
    }
    return info;
  };
  GEGNER_SPEZ_HINTER.punk = function (c, e, phase, q, t, cfg, dy) {
    var a = phase === "haupt" ? Math.sin(q * Math.PI) : phase === "vor" ? 0.4 + 0.3 * q : 1 - q;
    if (phase === "vor") {
      fxRing(c, 0, 0, 24 + q * 18, "#ff4fa8", 0.35 * a, 2.2);
      fxZacken(c, -8, -42, 18, "#b8ff3a", 0.45 * a, 5);
    } else if (phase === "haupt") {
      for (var i = 0; i < 5; i++) {
        var ly = -18 - i * 10;
        fxStrich(c, -20 - i * 3 - q * 16, ly, -50 - i * 4 - q * 24, ly + 4, i % 2 ? "#ff4fa8" : "#b8ff3a", 0.5 * a, 2.0 - i * 0.15);
      }
      fxZacken(c, -26 - q * 30, -42 + Math.sin(t * 20) * 3, 17, "#b8ff3a", 0.65 * a, 6);
      fxZacken(c, -12 - q * 20, -24, 14, "#ff4fa8", 0.6 * a, 5);
      fxWolke(c, -22 - q * 28, -6, 8, "#d9c9b0", 0.3 * a, 3);
    } else {
      fxWolke(c, 18, -4, 12 * a + 4, "#d9c9b0", 0.3 * a, 4);
      fxPunkKreuz(c, 26, -30, 12 * a + 3, "#ff4fa8", 0.4 * a);
    }
  };
  function fxPunkKreuz(c, x, y, r, farbe, alpha) {
    c.save(); c.globalAlpha = alpha; c.strokeStyle = farbe; c.lineWidth = 2.2; c.lineCap = "round";
    for (var k = 0; k < 4; k++) {
      var a = k * Math.PI / 2 + 0.4;
      c.beginPath(); c.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke();
    }
    c.restore();
  }
  GEGNER_SPEZ_VORN.punk = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var s = Math.sin(q * Math.PI);
      var bx = 44, by = -34;
      fxBogen(c, bx - 12, by - 2, 22, -1.5, 0.3, "#ff4fa8", 0.65 * s, 3.0);
      fxBogen(c, bx - 10, by - 2, 15, -1.2, 0.25, "#ffe14a", 0.55 * s, 2.0);
      fxFunke(c, 48 + q * 10, by, "#b8ff3a", 0.85 * s);
      fxFunke(c, 38 + q * 8, by - 12, "#ffe14a", 0.7 * s);
      fxStern(c, 50, -8, 9 * s + 3, "#b8ff3a", 0.6 * s, 5, q * 4);
    } else if (phase === "vor") {
      fxFunke(c, 16, -52 - Math.abs(Math.sin(q * Math.PI * 3)) * 6, "#ffe14a", 0.5 + 0.3 * Math.sin(t * 18));
    } else {
      var a = 1 - q;
      fxStern(c, 32, -6, 8 + q * 8, "#ff4fa8", 0.45 * a, 4, q * 3);
    }
  };

  /* ------------------------------------------------------------- KOCH */
  GEGNER_SPEZ_POSEN.koch = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45, propW: 0.35 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.82));
      info.pose = poseMit(base, {
        hx: -2 * w, hy: sy + 1.5 * w, lean: -0.16 * w, head: -0.05 * w,
        handN: [lerp(8, -5, w), sy - lerp(20, 44, w)],
        handF: [lerp(4, 16, w), sy - lerp(17, 31, w)],
        footN: [5, -3.2], footF: [-7, -3.2]
      });
      info.propW = lerp(0.35, -1.85, w);
      info.dy = -Math.sin(q * Math.PI) * 2.5;
    } else if (phase === "haupt") {
      var sw = temp(eins(q / 0.52));
      var follow = glatt(eins((q - 0.52) / 0.48));
      info.pose = poseMit(base, {
        hx: lerp(-2, 5, sw) - follow * 1.2,
        hy: sy + lerp(0.8, 2.6, sw) - follow * 0.6,
        lean: q < 0.52 ? lerp(-0.14, 0.34, sw) : lerp(0.34, 0.2, follow),
        head: q < 0.52 ? lerp(-0.04, 0.06, sw) : lerp(0.06, 0.02, follow),
        handN: q < 0.52 ? [lerp(-4, 38, sw), sy - lerp(44, 23, sw)] : [lerp(38, 30, follow), sy - lerp(23, 17, follow)],
        handF: q < 0.52 ? [lerp(16, 6, sw), sy - lerp(31, 25, sw)] : [lerp(6, 5, follow), sy - lerp(25, 20, follow)],
        footN: [lerp(5, 10, sw), -3.2], footF: [-7, -3.2]
      });
      info.propW = q < 0.52 ? lerp(-1.85, 0.65, sw) : lerp(0.65, 0.95, follow);
      info.dy = -Math.sin(q * Math.PI) * 3;
      info.rot = q < 0.52 ? lerp(-0.12, 0.2, sw) : lerp(0.2, 0.05, follow);
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(3.5, 0, r), hy: sy + lerp(1.8, 0, r),
        lean: lerp(0.2, 0.05, r), head: lerp(0.02, 0, r),
        handN: [lerp(30, 8, r), sy - lerp(18, 20, r)],
        handF: [lerp(5, 4, r), sy - lerp(20, 17, r)],
        footN: [lerp(9, 5, r), -3.2], footF: [lerp(-7, -6, r), -3.2]
      });
      info.propW = lerp(0.95, 0.35, r);
    }
    return info;
  };
  function spcDampf(c, x, y, r, alpha, t) {
    fxWolke(c, x, y, r, "#f2efe6", alpha * 0.75, 4);
    fxWolke(c, x + 8 + Math.sin(t * 3) * 3, y - r * 0.5, r * 0.8, "#d9f2ea", alpha * 0.5, 3);
  }
  GEGNER_SPEZ_HINTER.koch = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      spcDampf(c, -14, -36, 9 + q * 5, 0.3 + q * 0.35, t);
      fxBogen(c, -18, -40, 24 + q * 8, -2.7, -0.5, "#ffb24a", 0.45, 2.2);
      fxStern(c, -22, -54, 7, "#ffe28a", 0.6, 4, q * 3);
    } else if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      for (var i = 0; i < 4; i++) {
        fxBogen(c, 8, -40, 26 + i * 9, -1.9 + i * 0.12, 0.7, i % 2 ? "#ffb24a" : "#fff2d0", 0.4 * a, 2.4 - i * 0.3);
      }
      spcDampf(c, 34, -44, 11, 0.55 * a, t);
      fxStern(c, 46, -36, 9 * a + 2, "#ffe28a", 0.75 * a, 5, q * 5);
    } else {
      spcDampf(c, 20, -30, 9, 0.3 * (1 - q), t);
    }
  };
  GEGNER_SPEZ_VORN.koch = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var sw = eins(q / 0.52), a = Math.sin(q * Math.PI);
      /* fliegende Brösel und Sternchen aus der Pfanne */
      for (var k = 0; k < 5; k++) {
        var ph = (q * 1.4 + k * 0.19) % 1;
        var bx = 28 + sw * 34 + ph * (30 + k * 6);
        var by = -44 - Math.sin(ph * Math.PI) * (16 + k * 3) + k * 4;
        fxFunke(c, bx, by, k % 2 ? "#ffe28a" : "#ffb24a", (1 - ph) * 0.85 * a);
      }
      fxStern(c, 54 + sw * 12, -40, 10 * a + 2, "#ffe28a", 0.7 * a, 5, q * 4);
      fxBogen(c, 10, -40, 30, -1.6, 0.65, "#fff2d0", 0.45 * a, 2.6);
    } else if (phase === "nach") {
      fxFunke(c, 28 + q * 14, -34 - q * 12, "#ffe28a", 0.6 * (1 - q));
    }
  };

  /* ------------------------------------------------------------- NINJA */
  GEGNER_SPEZ_POSEN.ninja = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.85));
      var zuck = q > 0.72 ? Math.sin((q - 0.72) * 34) * 2.2 : 0;
      info.pose = poseMit(base, {
        hx: -1.5 * w + zuck * 0.4, hy: sy + 5 * w, lean: 0.06 + 0.16 * w, head: 0.04 * w,
        handN: [lerp(8, 17, w), sy - lerp(20, 26, w)],
        handF: [lerp(4, 15, w), sy - lerp(17, 24, w)],
        footN: [lerp(4, 9, w), -3.2], footF: [lerp(-5, -10, w), -3.2]
      });
      info.dy = 5 * w + zuck;
    } else if (phase === "haupt") {
      if (q < 0.24) {
        var d = glatt(q / 0.24);
        info.pose = poseMit(base, {
          hx: -2, hy: sy + 12 * d, lean: 0.3 * d, head: 0.12 * d,
          handN: [12 + d * 6, sy - 12 - 10 * d], handF: [6 + d * 8, sy - 12 - 8 * d],
          footN: [8, -3.2], footF: [-9, -3.2]
        });
        info.dy = 10 * d;
      } else if (q < 0.44) {
        var d2 = eins((q - 0.24) / 0.2);
        info.pose = poseMit(base, {
          hx: -4, hy: sy + 15, lean: 0.48, head: 0.2,
          handN: [10, sy - 8], handF: [4, sy - 8],
          footN: [12, -3.2], footF: [-10, -3.2],
          bendNear: -1, bendFar: -1
        });
        info.dy = 15 * (1 - d2 * 0.5);
        info.dx = 4;
      } else {
        var k = Math.sin(eins((q - 0.44) / 0.56) * Math.PI);
        var spin = Math.max(0, (q - 0.44) / 0.56);
        info.pose = poseMit(base, {
          hx: 2, hy: sy - 3 * k, lean: 0.1 + 0.1 * k, head: 0.03,
          handN: [20 * k + 6, sy - 30 - 4 * k], handF: [-12 * k + 4, sy - 30],
          footN: [lerp(10, 44, temp(eins(spin / 0.22))) * (1 - Math.max(0, spin - 0.72) / 0.28), -3.2 - 33 * k],
          footF: [-8, -3.2 - 6 * k],
          footNA: 0.32 * k
        });
        info.dy = -Math.sin(spin * Math.PI) * 7;
        info.rot = spin * Math.PI * 2;
        info.pivot = -42;
      }
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(1, 0, r), hy: sy + 7 * (1 - r), lean: lerp(0.24, 0.06, r), head: lerp(0.1, 0.02, r),
        handN: [lerp(16, 8, r), sy - lerp(20, 19, r)],
        handF: [lerp(4, 4, r), sy - lerp(22, 17, r)],
        footN: [lerp(12, 4, r), -3.2], footF: [lerp(-10, -5, r), -3.2]
      });
    }
    return info;
  };
  GEGNER_SPEZ_HINTER.ninja = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxWolke(c, 2, -8, 9 + q * 8, "#4a3a5c", 0.35 + q * 0.25, 4);
      fxBogen(c, 0, -40, 26 + q * 8, 2.6, 3.8, "#c86bff", 0.5, 2.0);
    } else if (phase === "haupt") {
      if (q < 0.42) {
        var a = 1 - q / 0.42 * 0.4;
        fxWolke(c, -4, -14, 16, "#3a3048", 0.55 * a, 6);
        fxWolke(c, 10, -42, 13, "#5a4a6c", 0.45 * a, 4);
        /* Wurfstern im Rauch */
        fxStern(c, -22 + q * 30, -46, 9, "#d9dfe2", 0.75 * (1 - q), 4, q * 12);
        fxStrich(c, -34, -52, -18, -48, "#c86bff", 0.5, 2);
      } else {
        var k = Math.sin(eins((q - 0.44) / 0.56) * Math.PI);
        fxBogen(c, -4, -40, 34, -2.8, -0.7, "#c86bff", 0.55 * k, 3.0);
        fxBogen(c, -2, -40, 44, -2.5, -0.9, "#ff5f7e", 0.4 * k, 2.0);
        for (var i = 0; i < 3; i++) {
          fxStrich(c, -26 - i * 7, -24 - i * 9, -46 - i * 8, -24 - i * 9, "#d9c7ff", 0.45 * k, 1.7);
        }
      }
    } else {
      fxWolke(c, 6, -8, 10 * (1 - q * 0.5), "#3a3048", 0.3 * (1 - q), 4);
    }
  };
  GEGNER_SPEZ_VORN.ninja = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt" && q > 0.44) {
      var k = Math.sin(eins((q - 0.44) / 0.56) * Math.PI);
      fxBogen(c, 16, -38, 30, -1.35, 0.35, "#ff5f7e", 0.7 * k, 3.2);
      fxBogen(c, 16, -38, 22, -1.0, 0.25, "#ffffff", 0.55 * k, 1.8);
      fxFunke(c, 46, -36, "#d9c7ff", 0.85 * k);
      fxFunke(c, 38, -50, "#c86bff", 0.7 * k);
    } else if (phase === "vor" && q > 0.62) {
      fxFunke(c, 16, -50, "#c86bff", 0.5 + 0.3 * Math.sin(t * 22));
      fxStern(c, 14, -40, 6, "#d9dfe2", 0.6, 4, q * 8);
    }
  };

  /* ------------------------------------------------------------- ANZUG */
  GEGNER_SPEZ_POSEN.anzug = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var wut = !!e.wut;
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45, propW: 0.4 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.8));
      var zitter = q > 0.6 ? Math.sin(t * 34) * 0.7 : 0;
      if (!wut) {
        info.pose = poseMit(base, {
          hx: -1.5 * w + zitter * 0.4, hy: sy + 2 * w, lean: 0.1 + 0.3 * w, head: 0.06 + 0.2 * w,
          handN: [lerp(8, -6, w), sy - lerp(20, 16, w)],
          handF: [lerp(4, 14, w), sy - lerp(17, 22, w)],
          footN: [5, -3.2], footF: [-6 - 2 * w, -3.2]
        });
        info.propW = lerp(0.4, -2.25, w);
        info.dx = -zitter * 0.4;
      } else {
        info.pose = poseMit(base, {
          hx: -2 * w, hy: sy + 1.5 * w, lean: -0.12 * w, head: -0.06 * w,
          handN: [lerp(8, -4, w), sy - lerp(20, 42, w)],
          handF: [lerp(4, 16, w), sy - lerp(17, 30, w)],
          footN: [5, -3.2], footF: [-7 - 2 * w, -3.2]
        });
        info.propW = lerp(0.4, -1.9, w);
        info.dx = zitter;
      }
    } else if (phase === "haupt") {
      var sw = temp(eins(q / 0.46));
      var fol = glatt(eins((q - 0.46) / 0.54));
      info.pose = poseMit(base, {
        hx: lerp(-2, 5.5, sw) - fol * 1.5,
        hy: sy + lerp(0.8, 2.6, sw),
        lean: q < 0.46 ? lerp(wut ? -0.12 : 0.28, 0.4, sw) : lerp(0.4, 0.2, fol),
        head: q < 0.46 ? lerp(wut ? -0.06 : 0.16, 0.06, sw) : lerp(0.06, 0.02, fol),
        handN: q < 0.46 ? [lerp(-4, 40, sw), sy - lerp(wut ? 42 : 20, 25, sw)] : [lerp(40, 31, fol), sy - lerp(25, 18, fol)],
        handF: q < 0.46 ? [lerp(16, 5, sw), sy - lerp(28, 24, sw)] : [lerp(5, 4, fol), sy - lerp(24, 19, fol)],
        footN: [lerp(5, 10, sw), -3.2], footF: [lerp(-7, -9, sw), -3.2]
      });
      info.propW = q < 0.46 ? lerp(wut ? -1.9 : -2.25, 0.4, sw) : lerp(0.4, 0.75, fol);
      info.dy = -Math.sin(q * Math.PI) * 2.5;
      info.rot = q < 0.46 ? lerp(wut ? -0.14 : 0.16, wut ? 0.28 : 0.22, sw) : lerp(wut ? 0.28 : 0.22, 0.06, fol);
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(3, 0, r), hy: sy + lerp(1.8, 0, r),
        lean: lerp(0.22, 0.09, r), head: lerp(0.03, 0.02, r),
        handN: [lerp(30, 8, r), sy - lerp(19, 20, r)],
        handF: [lerp(4, 4, r), sy - lerp(20, 17, r)],
        footN: [lerp(9, 5, r), -3.2], footF: [lerp(-8, -6, r), -3.2]
      });
      info.propW = lerp(0.75, 0.4, r);
    }
    return info;
  };
  function spcPapier(c, x, y, w, h, rot, farbe, alpha) {
    c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = alpha;
    c.fillStyle = farbe; c.strokeStyle = STRICH; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = rgba("#6a7a99", 0.7); c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(-w * 0.3, -h * 0.16); c.lineTo(w * 0.32, -h * 0.16);
    c.moveTo(-w * 0.3, 0.4); c.lineTo(w * 0.24, 0.4); c.moveTo(-w * 0.3, h * 0.22); c.lineTo(w * 0.12, h * 0.22); c.stroke();
    c.restore();
  }
  GEGNER_SPEZ_HINTER.anzug = function (c, e, phase, q, t, cfg, dy) {
    var farbe = e.wut ? "#ff5f5f" : "#7fa8e0";
    if (phase === "vor") {
      fxRing(c, 0, 0, 22 + q * 12, farbe, 0.35, 2.0);
      fxBogen(c, -8, -42, 28, -2.4, -0.8, "#e8d6b0", 0.4 * q, 1.8);
    } else if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      fxBogen(c, 6, -40, 34 + q * 14, -1.7, 0.65, farbe, 0.5 * a, 2.6);
      fxBogen(c, 6, -40, 46 + q * 14, -1.4, 0.4, "#e8d6b0", 0.35 * a, 2.0);
      for (var i = 0; i < 5; i++) {
        var ph = (q * 1.5 + i * 0.17) % 1;
        spcPapier(c, 26 + i * 9 + ph * (26 + i * 4), -48 - Math.sin(ph * Math.PI) * (16 + i * 3) + i * 3, 9, 11, ph * 3 + i, i % 2 ? "#f6f0e2" : "#e6dcc4", 0.8 * (1 - ph * 0.7) * a);
      }
      fxFunke(c, 42 + q * 12, -46, "#ffd36e", 0.75 * a);
    } else {
      fxStrich(c, 6, -56 - q * 10, 26, -48 - q * 10, e.wut ? "#ff5f5f" : "#7fa8e0", 0.45 * (1 - q), 2.2);
      spcPapier(c, 22 + q * 16, -26 - q * 24, 8, 10, q * 4, "#f6f0e2", 0.55 * (1 - q));
    }
  };
  GEGNER_SPEZ_VORN.anzug = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var a = Math.sin(q * Math.PI), sw = temp(eins(q / 0.46));
      fxBogen(c, 22, -38, 26, -1.5, 0.5, "#fff2d0", 0.55 * a, 2.6);
      fxStern(c, 50 + sw * 12, -40, 9 * a + 2, e.wut ? "#ff6a6a" : "#ffe28a", 0.7 * a, 4, q * 4);
      fxFunke(c, 44 + sw * 10, -26, "#ffd36e", 0.75 * a);
      spcPapier(c, 58 + sw * 18, -50 - Math.sin(q * Math.PI) * 6, 10, 12, q * 5, "#fbf6ea", 0.85 * a);
    } else if (phase === "nach" && q > 0.3) {
      var r = (q - 0.3) / 0.7;
      spcPapier(c, 28 + r * 20, -40 + r * 26, 8, 10, r * 5, "#f6f0e2", 0.5 * (1 - r));
    }
  };

  /* ------------------------------------------------------------- TUERSTEHER */
  GEGNER_SPEZ_POSEN.tuersteher = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45, propW: 0 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.85));
      info.pose = poseMit(base, {
        hx: -3 * w, hy: sy + 11 * w, lean: lerp(0.05, 0.34, w), head: lerp(0, -0.1, w),
        handN: [lerp(10, 18, w), sy - lerp(20, 26, w)],
        handF: [lerp(4, 13, w), sy - lerp(18, 25, w)],
        footN: [lerp(6, 12, w), -3.2], footF: [lerp(-7, -12, w), -3.2],
        bendNear: -1, bendFar: -1
      });
      info.dy = Math.sin(q * Math.PI) * 1.2;
    } else if (phase === "haupt") {
      var an = temp(eins(q / 0.14));
      var skid = glatt(eins((q - 0.78) / 0.22));
      info.pose = poseMit(base, {
        hx: -3 + an * 6 - skid * 2, hy: sy + lerp(11, 3, an) + skid * 4,
        lean: lerp(0.34, 0.58, an) - skid * 0.22, head: lerp(-0.1, 0.1, an) - skid * 0.06,
        handN: [lerp(18, 11, an), sy - lerp(26, 20, an)],
        handF: [lerp(13, 7, an), sy - lerp(25, 19, an)],
        footN: [lerp(12, 4 + Math.sin(q * 22) * 9, an), -3.2 - Math.max(0, Math.sin(q * 22)) * 4 * (1 - skid)],
        footF: [lerp(-12, -3 - Math.sin(q * 22) * 9, an), -3.2 - Math.max(0, -Math.sin(q * 22)) * 4 * (1 - skid)],
        bendNear: -1, bendFar: -1
      });
      info.dy = -Math.abs(Math.sin(q * Math.PI * 2)) * 2.2 * (1 - skid);
      info.rot = 0.05 * an - skid * 0.03;
      info.dx = an * 2;
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(2, 0, r), hy: sy + 15 * (1 - r),
        lean: lerp(0.36, 0.05, r), head: lerp(0.04, 0, r),
        handN: [lerp(12, 10, r), sy - lerp(20, 20, r)],
        handF: [lerp(7, 4, r), sy - lerp(19, 18, r)],
        footN: [lerp(10, 6, r), -3.2], footF: [lerp(-11, -7, r), -3.2]
      });
    }
    return info;
  };
  GEGNER_SPEZ_HINTER.tuersteher = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxWolke(c, -16, -6, 10 + q * 8, "#7a6a5a", 0.35 + q * 0.2, 4);
      fxBogen(c, -4, -44, 32 + q * 8, Math.PI * 0.55, Math.PI * 1.25, "#c9302c", 0.45, 2.4);
      fxStern(c, -20, -58, 7, "#ffe28a", 0.5 + 0.2 * Math.sin(t * 12), 4, q * 2);
    } else if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      for (var i = 0; i < 4; i++) {
        fxStrich(c, -28 - i * 6, -22 - i * 11, -62 - i * 8 - q * 14, -22 - i * 11, i % 2 ? "#f6edda" : "#e8b45a", 0.4 * a, 2.4 - i * 0.3);
      }
      fxWolke(c, -26 - q * 26, -8, 11 * a + 4, "#b8a890", 0.4 * a, 4);
      fxWolke(c, -8 - q * 22, -3, 7 * a + 3, "#c9b9a0", 0.3 * a, 3);
      /* Absperrseil-Bogen */
      fxBogen(c, -6, -40, 38, -0.9, 0.5, "#c9302c", 0.55 * a, 3.2);
      fxBogen(c, -6, -40, 38, -0.9, 0.5, "#f6edda", 0.3 * a, 1.2);
    } else {
      var r = glatt(q);
      fxWolke(c, 14 + r * 8, -5, 8 * (1 - r) + 3, "#b8a890", 0.35 * (1 - r), 3);
      fxRing(c, 0, 0, 30 + r * 22, "#c9302c", 0.35 * (1 - r), 2.0);
    }
  };
  GEGNER_SPEZ_VORN.tuersteher = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      fxStern(c, 46 + Math.sin(q * Math.PI) * 8, -34, 12 * a + 3, "#ffe28a", 0.65 * a, 6, q * 5);
      fxBogen(c, 28, -36, 24, -1.35, 0.35, "#fff2d0", 0.6 * a, 3.2);
      fxFunke(c, 52, -48, "#ffb24a", 0.8 * a);
      fxFunke(c, 40, -20, "#f6edda", 0.7 * a);
      fxStern(c, 56, -10, 8 * a + 2, "#c9302c", 0.5 * a, 4, -q * 4);
    } else if (phase === "nach") {
      var r = glatt(q);
      fxRing(c, 22, 0, 16 + r * 20, "#e8c28a", 0.35 * (1 - r), 2.0);
      fxWolke(c, 22, -4, 8 * (1 - r * 0.5), "#c9b9a0", 0.3 * (1 - r), 3);
    }
  };

  /* ------------------------------------------------------------- ROLLSCHUHE */
  GEGNER_SPEZ_POSEN.rollschuhe = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.85));
      info.pose = poseMit(base, {
        hx: -3 * w, hy: sy + 4 * w, lean: lerp(0.05, 0.24, w), head: lerp(0, -0.06, w),
        handN: [lerp(8, 20, w), sy - lerp(20, 30, w)],
        handF: [lerp(4, -10, w), sy - lerp(17, 26, w)],
        footN: [lerp(4, 14, w), -3.2 - 9 * w],
        footF: [lerp(-5, -8, w), -3.2],
        footNA: 0.12 * w
      });
      info.dy = -Math.sin(q * Math.PI) * 2;
      info.rot = -0.08 * w;
    } else if (phase === "haupt") {
      var s = Math.sin(q * Math.PI);
      var kurve = Math.sin(q * Math.PI * 2);
      var kickV = q < 0.5 ? glatt(eins(q / 0.18)) * (1 - glatt(eins((q - 0.32) / 0.16))) : 0;
      var kickH = q >= 0.5 ? glatt(eins((q - 0.5) / 0.16)) * (1 - glatt(eins((q - 0.68) / 0.16))) : 0;
      info.pose = poseMit(base, {
        hx: kurve * 2.2, hy: sy - 5 * s + 3 * Math.abs(kurve),
        lean: 0.25 + 0.1 * s + kurve * 0.12, head: -0.04 + 0.05 * s,
        handN: [lerp(8, 26, s) * (kickV > 0 ? -1 : 1) + 8, sy - 28 - 6 * s],
        handF: [lerp(4, 22, s) * (kickV > 0 ? -1 : 1) + 2, sy - 25 - 4 * s],
        footN: kickV > 0 ? [lerp(10, 45, kickV), -3.2 - 30 * kickV] : [8 + kurve * 6, -3.2 - 2 * s],
        footF: kickH > 0 ? [lerp(-7, 44, kickH), -3.2 - 28 * kickH] : [-4 + kurve * 6, -3.2 - 2 * s],
        footNA: 0.3 * Math.max(kickV, kickH), footFA: 0.12 * Math.max(kickV, kickH)
      });
      info.dy = -Math.sin(q * Math.PI) * 6;
      info.dx = kurve * 9;
      info.rot = 0.14 + kurve * 0.2 + kickV * 0.12 + kickH * 0.12;
      info.pivot = -45;
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(2, 0, r), hy: sy + 6 * (1 - r), lean: lerp(0.3, 0.05, r), head: lerp(0.04, 0, r),
        handN: [lerp(18, 8, r), sy - lerp(26, 20, r)],
        handF: [lerp(-4, 4, r), sy - lerp(23, 17, r)],
        footN: [lerp(12, 4, r), -3.2], footF: [lerp(-8, -5, r), -3.2]
      });
      info.rot = lerp(0.18, 0.02, r);
    }
    return info;
  };
  GEGNER_SPEZ_HINTER.rollschuhe = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxStrich(c, -6, -4, -28 - q * 14, -4, "#38e0d0", 0.45, 3.4);
      fxStrich(c, -6, -8, -24 - q * 12, -8, "#ffe14a", 0.35, 2.2);
      fxRing(c, 0, 0, 24 + q * 10, "#38e0d0", 0.3, 2.0);
    } else if (phase === "haupt") {
      var s = Math.sin(q * Math.PI);
      /* leuchtende S-Kurven-Spuren */
      for (var i = 0; i < 3; i++) {
        var yy = -8 - i * 8;
        fxBogen(c, -8 - q * 12, yy, 28 + i * 9, -0.8 + q * 2.2, 0.5 + q * 2.2, "#38e0d0", 0.45 * s, 2.6 - i * 0.5);
        fxBogen(c, -4 - q * 10, yy - 3, 22 + i * 8, -0.4 + q * 2.2, 0.8 + q * 2.2, "#ffe14a", 0.35 * s, 1.8);
      }
      fxWolke(c, -22 - q * 20, -4, 7, "#cfe8e4", 0.3 * s, 3);
      fxFunke(c, -16 - q * 24, -12, "#ffe14a", 0.7 * s);
    } else {
      var r = glatt(q);
      fxStrich(c, 16, -4, 16 + r * 20, -4, "#38e0d0", 0.4 * (1 - r), 3.0);
      fxStrich(c, 10, -8, 10 + r * 18, -8, "#ffe14a", 0.3 * (1 - r), 2.0);
    }
  };
  GEGNER_SPEZ_VORN.rollschuhe = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      var k1 = q < 0.5 ? Math.sin(eins(q / 0.5) * Math.PI) : 0;
      var k2 = q >= 0.5 ? Math.sin(eins((q - 0.5) / 0.5) * Math.PI) : 0;
      if (k1 > 0.05) {
        fxBogen(c, 28, -34, 26, -1.5, 0.35, "#ffe14a", 0.68 * k1, 3.0);
        fxBogen(c, 28, -34, 18, -1.2, 0.3, "#ffffff", 0.5 * k1, 1.8);
      }
      if (k2 > 0.05) {
        fxBogen(c, 26, -40, 25, -1.35, 0.3, "#38e0d0", 0.68 * k2, 3.0);
        fxBogen(c, 26, -40, 17, -1.0, 0.25, "#ffffff", 0.45 * k2, 1.7);
      }
      fxStern(c, 48 + q * 8, -28, 8 * a + 2, "#ffe14a", 0.6 * a, 5, q * 5);
      fxFunke(c, 42, -46, "#38e0d0", 0.75 * a);
      /* tanzende Noten */
      fxText(c, "♪", 36 + q * 22, -58 - Math.sin(q * Math.PI) * 10, "#ffe14a", 16, 0.8 * a, -0.2);
      fxText(c, "♫", 16 + q * 16, -68 - Math.sin(q * Math.PI) * 8, "#38e0d0", 14, 0.65 * a, 0.2);
    } else if (phase === "vor") {
      fxText(c, "♪", -8, -56 - q * 10, "#ffe14a", 14, 0.5 + 0.3 * Math.sin(t * 10), -0.15);
      fxFunke(c, 10, -48, "#38e0d0", 0.5 + 0.25 * Math.sin(t * 14));
    } else {
      var r = glatt(q);
      fxFunke(c, 24 + r * 10, -34 - r * 8, "#ffe14a", 0.6 * (1 - r));
    }
  };

  /* ------------------------------------------------------------- ZAUBERER */
  GEGNER_SPEZ_POSEN.zauberer = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45, propW: -0.45 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.85));
      var kreis = q * Math.PI * 2;
      info.pose = poseMit(base, {
        hx: -1.5 * w, hy: sy + 2 * w, lean: -0.08 * w, head: -0.05 * w,
        handN: [lerp(8, 24 + Math.cos(kreis) * 7, w), sy - lerp(20, 44 + Math.sin(kreis) * 5, w)],
        handF: [lerp(4, 14 - Math.cos(kreis) * 4, w), sy - lerp(17, 33, w)],
        handNOffen: w > 0.5 ? 1 : 0, handFOffen: 1,
        footN: [lerp(4, 7, w), -3.2], footF: [lerp(-5, -8, w), -3.2]
      });
      info.propW = -0.6 + Math.sin(kreis) * 0.45;
      info.dy = -Math.sin(q * Math.PI) * 2.5;
    } else if (phase === "haupt") {
      var popp = glatt(eins(q / 0.22));
      var zu = glatt(eins((q - 0.72) / 0.28));
      var a = popp * (1 - zu * 0.35);
      info.pose = poseMit(base, {
        hx: lerp(-1.5, 3, a), hy: sy + lerp(2, 0.5, a),
        lean: lerp(-0.08, 0.2, a) - zu * 0.06, head: lerp(-0.05, 0.04, a),
        handN: [lerp(8, 34, a), sy - lerp(20, 30, a)],
        handF: [lerp(4, -6, a), sy - lerp(20, 36, a)],
        handNOffen: 1, handFOffen: 1,
        footN: [lerp(7, 10, a), -3.2], footF: [-8, -3.2]
      });
      info.propW = lerp(0.3, -0.9, a);
      info.dy = -Math.sin(q * Math.PI) * 4;
      info.rot = lerp(-0.06, 0.12, a);
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(2, 0, r), hy: sy + 2 * (1 - r),
        lean: lerp(0.16, 0.05, r), head: lerp(0.03, 0, r),
        handN: [lerp(28, 8, r), sy - lerp(30, 20, r)],
        handF: [lerp(-2, 4, r), sy - lerp(33, 17, r)],
        handNOffen: 1, handFOffen: 1,
        footN: [lerp(9, 4, r), -3.2], footF: [lerp(-8, -5, r), -3.2]
      });
      info.propW = lerp(-0.8, -0.45, r);
    }
    return info;
  };
  function spcMagiekreis(c, x, y, r, farbe, alpha, t) {
    c.save(); c.globalAlpha = alpha; c.strokeStyle = farbe; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.0;
    c.beginPath(); c.ellipse(x, y, r * 0.72, r * 0.26, 0, 0, Math.PI * 2); c.stroke();
    for (var k = 0; k < 6; k++) {
      var a = k * Math.PI / 3 + t * 1.4;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.11);
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.36);
      c.stroke();
    }
    c.restore();
  }
  GEGNER_SPEZ_HINTER.zauberer = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      spcMagiekreis(c, 2, 0, 34 + q * 14, "#b07aff", 0.5 + 0.2 * Math.sin(t * 12), t);
      spcMagiekreis(c, 2, -2, 22 + q * 8, "#ffd76a", 0.4, t + 0.5);
      fxWolke(c, 18, -66, 7 + q * 4, "#e6d6ff", 0.35, 3);
      for (var i = 0; i < 3; i++) fxFunke(c, -18 + i * 16, -30 - ((q * 40 + i * 13) % 34), "#ffd76a", 0.75);
    } else if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      spcMagiekreis(c, 26, 0, 32 + q * 18, "#ffd76a", 0.5 * a, t);
      spcMagiekreis(c, 26, 0, 48 + q * 12, "#b07aff", 0.35 * a, -t);
      fxBogen(c, 8, -38, 32 + q * 10, -1.8, 0.4, "#ffe6a0", 0.5 * a, 2.4);
      for (var k = 0; k < 5; k++) {
        var ph = (q * 2 + k * 0.21) % 1;
        fxFunke(c, 22 + k * 9 + ph * 22, -50 - Math.sin(ph * Math.PI) * 22 + k * 4, k % 2 ? "#ffd76a" : "#c89eff", 0.85 * (1 - ph * 0.6) * a);
      }
    } else {
      var r = glatt(q);
      spcMagiekreis(c, 16, 0, 44 - r * 10, "#b07aff", 0.35 * (1 - r), t);
      for (var j = 0; j < 3; j++) fxFunke(c, 24 + j * 10, -52 - r * 26 - j * 7, "#ffd76a", 0.6 * (1 - r));
    }
  };
  GEGNER_SPEZ_VORN.zauberer = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var pop = glatt(eins(q / 0.26));
      var ein = glatt(eins((q - 0.7) / 0.3));
      if (pop > 0.02) {
        /* riesiger Boxhandschuh auf einer Sprungfeder aus dem Zylinder */
        var reach = pop * (1 - ein * 0.72);
        var gx = 26 + reach * 58, gy = -56 - Math.sin(q * Math.PI) * 8 + reach * 6;
        c.save();
        c.globalAlpha = 0.9 * pop;
        /* Feder */
        c.strokeStyle = "#cfd6de"; c.lineWidth = 1.8; c.lineJoin = "round";
        var x0 = 20, y0 = -54, x1 = gx - 8, y1 = gy + 2;
        var seg = 5;
        c.beginPath(); c.moveTo(x0, y0);
        for (var s = 1; s <= seg; s++) {
          var f = s / seg;
          c.lineTo(lerp(x0, x1, f), lerp(y0, y1, f) + (s % 2 ? -4.5 : 4.5) * (1 - pop * 0.25));
        }
        c.stroke();
        /* Handschuh */
        c.translate(gx, gy); c.rotate(-0.22 + (1 - pop) * 0.2);
        c.fillStyle = "#e83e4e"; c.strokeStyle = STRICH; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(5, 0, 11, 8.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(-3, 7, 4.6, 4.1, 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = "#ffd76a"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
        rr(c, -9, -4.4, 5.2, 8.8, 1.8); c.fill(); c.stroke();
        c.strokeStyle = rgba("#ffffff", 0.5); c.lineWidth = 1.2;
        c.beginPath(); c.arc(5, -1, 6.4, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
        c.restore();
      }
      fxStern(c, 84, -52, 12 * Math.sin(q * Math.PI) + 2, "#ffd76a", 0.75 * Math.sin(q * Math.PI), 6, q * 4);
      fxFunke(c, 92, -38, "#c89eff", 0.7 * Math.sin(q * Math.PI));
      fxBogen(c, 58, -50, 26, -0.9, 0.75, "#ffe6a0", 0.55 * Math.sin(q * Math.PI), 2.6);
    } else if (phase === "vor") {
      fxFunke(c, 30, -62, "#ffd76a", 0.5 + 0.3 * Math.sin(t * 18));
      fxFunke(c, 14, -52, "#c89eff", 0.45 + 0.3 * Math.cos(t * 16));
    } else {
      var r = glatt(q);
      fxFunke(c, 40 + r * 16, -44 - r * 12, "#ffd76a", 0.65 * (1 - r));
      fxStern(c, 44, -36, 7 * (1 - r) + 2, "#c89eff", 0.5 * (1 - r), 4, r * 5);
    }
  };

  /* ------------------------------------------------------------- KELLNER */
  GEGNER_SPEZ_POSEN.kellner = function (cfg, style, phase, q, e, t) {
    var sy = cfg.standY, base = basisPose(style, t);
    var info = { pose: base, dy: 0, dx: 0, rot: 0, pivot: -45, propW: 0 };
    if (phase === "vor") {
      var w = glatt(eins(q / 0.85));
      info.pose = poseMit(base, {
        hx: -1.5 * w, hy: sy + 2 * w, lean: 0.06 + 0.12 * w, head: 0.04 * w,
        handN: [lerp(8, 22, w), sy - lerp(20, 38, w)],
        handF: [lerp(4, 18, w), sy - lerp(17, 30, w)],
        footN: [lerp(4, 8, w), -3.2], footF: [lerp(-5, -8, w), -3.2]
      });
      info.propW = 0;
      info.dy = -Math.abs(Math.sin(q * Math.PI * 2)) * 1.6;
      info.rot = -0.05 * w;
    } else if (phase === "haupt") {
      var spin = glatt(eins(q / 0.78));
      var aus = glatt(eins((q - 0.62) / 0.38));
      info.pose = poseMit(base, {
        hx: 0, hy: sy + 1.5 * Math.sin(q * Math.PI), lean: 0.06 + 0.1 * Math.sin(q * Math.PI),
        head: 0.02,
        handN: [lerp(22, 37, Math.sin(q * Math.PI)) - aus * 4, sy - 28 - 3 * Math.sin(q * Math.PI)],
        handF: [lerp(18, 30, Math.sin(q * Math.PI)) - aus * 6, sy - 30 - 2 * Math.sin(q * Math.PI)],
        footN: [8 + Math.sin(q * Math.PI * 2) * 4, -3.2 - Math.max(0, Math.sin(q * Math.PI * 2)) * 3],
        footF: [-8 - Math.sin(q * Math.PI * 2) * 4, -3.2 - Math.max(0, -Math.sin(q * Math.PI * 2)) * 3]
      });
      info.rot = spin * Math.PI * 2;
      info.pivot = -45;
      info.dy = -Math.sin(q * Math.PI) * 4;
      info.propW = lerp(0, 0.35, aus);
    } else {
      var r = glatt(q);
      info.pose = poseMit(base, {
        hx: lerp(1, 0, r), hy: sy + 6 * (1 - r) * (1 - r),
        lean: lerp(0.2, 0.06, r), head: lerp(0.05, 0.02, r),
        handN: [lerp(26, 8, r), sy - lerp(28, 20, r)],
        handF: [lerp(8, 4, r), sy - lerp(24, 17, r)],
        footN: [lerp(9, 4, r), -3.2], footF: [lerp(-9, -5, r), -3.2]
      });
      info.rot = lerp(0.16, 0, glatt(eins(q * 1.6)));
      info.propW = 0;
    }
    return info;
  };
  GEGNER_SPEZ_HINTER.kellner = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "vor") {
      fxRing(c, 0, 0, 22 + q * 12, "#6fe0d4", 0.35, 2.0);
      fxStern(c, 24, -60, 7, "#ffe6a0", 0.5 + 0.25 * Math.sin(t * 12), 4, q * 3);
      fxFunke(c, 32, -52, "#d9f6f2", 0.6);
    } else if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      /* silberner Wirbel um die Figur */
      for (var i = 0; i < 3; i++) {
        var rr0 = 26 + i * 9;
        fxBogen(c, 0, -40, rr0, -1.2 + q * 3.2, 0.7 + q * 3.2, i % 2 ? "#d9f6f2" : "#6fe0d4", 0.5 * a, 2.6 - i * 0.5);
        fxBogen(c, 0, -38, rr0 - 5, 0.6 + q * 3.2, 2.1 + q * 3.2, i % 2 ? "#ffe6a0" : "#f6f0e2", 0.35 * a, 1.8);
      }
      fxWolke(c, -10, -6, 8, "#cfe8e4", 0.3 * a, 3);
      /* Gläser- und Konfetti-Punkte */
      for (var k = 0; k < 5; k++) {
        var ph = (q * 1.6 + k * 0.18) % 1;
        var fx0 = -26 + k * 13 + Math.sin(ph * 6.28 + k) * 7;
        var fy0 = -18 - ph * 40;
        fxFunke(c, fx0, fy0, k % 2 ? "#ffe6a0" : "#6fe0d4", (1 - ph) * 0.8 * a);
      }
    } else {
      var r = glatt(q);
      fxRing(c, 8, 0, 24 + r * 20, "#d9f6f2", 0.35 * (1 - r), 2.0);
      fxStrich(c, 14, -8, 14 + r * 22, -8, "#6fe0d4", 0.35 * (1 - r), 2.4);
    }
  };
  GEGNER_SPEZ_VORN.kellner = function (c, e, phase, q, t, cfg, dy) {
    if (phase === "haupt") {
      var a = Math.sin(q * Math.PI);
      /* fliegendes Tablett nach dem Wurf */
      if (q > 0.56) {
        var fl = glatt(eins((q - 0.56) / 0.44));
        var tx = 34 + fl * 66, ty = -46 - Math.sin(fl * Math.PI) * 12;
        c.save(); c.translate(tx, ty); c.rotate(fl * 7);
        c.globalAlpha = 0.95;
        c.fillStyle = "#c9d2da"; c.strokeStyle = STRICH; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(0, 0, 19, 4.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = "#eef3f6"; c.beginPath(); c.ellipse(0, -1.2, 15, 3.2, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#f6f0e2"; c.strokeStyle = STRICH; c.lineWidth = 1.0;
        c.beginPath(); c.arc(0, -2.4, 8.2, Math.PI, Math.PI * 2); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#e8c24a"; kreis(c, 0, -10.6, 1.8); c.fill(); c.stroke();
        c.restore();
        fxBogen(c, tx - 10, ty, 22, -1.4, 0.5, "#ffffff", 0.6 * (1 - fl * 0.6), 2.6);
        fxStrich(c, tx - 30, ty + 2, tx - 12, ty + 2, "#6fe0d4", 0.5 * (1 - fl * 0.5), 2.0);
        fxFunke(c, tx + 18, ty - 8, "#ffe6a0", 0.8 * (1 - fl * 0.4));
      }
      fxBogen(c, 16, -38, 30 + q * 10, -1.65, 0.55, "#d9f6f2", 0.55 * a, 2.8);
      fxStern(c, 46, -44, 9 * a + 2, "#ffe6a0", 0.65 * a, 5, q * 4);
      fxFunke(c, 40, -30, "#6fe0d4", 0.7 * a);
    } else if (phase === "vor") {
      fxFunke(c, 24, -64, "#ffe6a0", 0.55 + 0.25 * Math.sin(t * 12));
    } else {
      var r = glatt(q);
      fxStern(c, 36 + r * 16, -44, 8 * (1 - r) + 2, "#d9f6f2", 0.55 * (1 - r), 4, r * 5);
      fxFunke(c, 46 + r * 12, -30, "#6fe0d4", 0.6 * (1 - r));
    }
  };

  /* ------------------------------------------------------------ Gegenstände */

  G.zeichneProjektil = function (c, q) {
    c.save();
    c.translate(q.x, BODEN + q.y);
    c.rotate(q.dreh || 0);
    if (G.zeichneSpezialProjektil && G.zeichneSpezialProjektil(c, q)) { c.restore(); return; }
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
    var a = Math.max(0, Math.min(1, p.leben / p.max));
    var q = 1 - a;
    var col = p.farbe || "#ffffff";
    c.save();
    c.globalAlpha = a;
    if (p.leuchten) c.globalCompositeOperation = "lighter";
    if (p.art === "ring") {
      var rad = p.radius || (p.groesse * 4);
      var rr0 = rad * (0.2 + q * 0.95);
      c.strokeStyle = col;
      c.globalAlpha = a * 0.9;
      c.lineWidth = 5.5 * (0.35 + a * 0.8);
      kreis(c, p.x, p.y, rr0); c.stroke();
      c.globalAlpha = a * 0.35;
      c.lineWidth = 2.0;
      kreis(c, p.x, p.y, rr0 * 0.82); c.stroke();
      c.globalAlpha = a * 0.5;
      c.lineWidth = 1.6;
      kreis(c, p.x, p.y, rr0 * 0.55); c.stroke();
    } else if (p.art === "stern") {
      c.translate(p.x, p.y);
      c.rotate(p.dreh || 0);
      var sr = p.groesse * (0.6 + a * 0.55);
      c.fillStyle = col;
      c.beginPath();
      for (var i = 0; i < 5; i++) {
        var r1 = sr;
        var r2 = sr * 0.42;
        var w1 = (i / 5) * Math.PI * 2 - Math.PI / 2;
        var w2 = w1 + Math.PI / 5;
        c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1);
        c.lineTo(Math.cos(w2) * r2, Math.sin(w2) * r2);
      }
      c.closePath();
      c.fill();
      if (p.leuchten) {
        c.globalAlpha = a * 0.35;
        c.beginPath(); c.arc(0, 0, sr * 0.75, 0, Math.PI * 2); c.fill();
      }
    } else if (p.art === "wirbel") {
      c.translate(p.x, p.y);
      c.rotate((p.dreh || 0) * 1.7);
      var wr = p.groesse * (1.4 + q * 1.6);
      c.strokeStyle = col; c.lineWidth = 2.0; c.lineCap = "round";
      c.beginPath();
      for (var wi = 0; wi <= 16; wi++) {
        var wa = wi * 0.36;
        var wrad = wr * (0.25 + wi / 22);
        var wx = Math.cos(wa) * wrad, wy = Math.sin(wa) * wrad;
        if (wi === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy);
      }
      c.stroke();
      c.globalAlpha = a * 0.6; c.lineWidth = 1.0;
      c.beginPath(); c.arc(0, 0, wr * 0.9, 0, Math.PI * 2); c.stroke();
    } else if (p.art === "tuete") {
      c.translate(p.x, p.y);
      c.rotate(p.dreh || 0);
      var ts = p.groesse * 1.15;
      c.fillStyle = col; c.strokeStyle = "rgba(60,25,45,0.55)"; c.lineWidth = 1.0;
      rr(c, -ts * 0.9, -ts * 1.1, ts * 1.8, ts * 2.2, 1.4); c.fill(); c.stroke();
      c.strokeStyle = rgba("#ffffff", 0.5); c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-ts * 0.6, -ts * 0.7); c.lineTo(ts * 0.4, -ts * 0.2);
      c.moveTo(ts * 0.5, -ts * 0.8); c.lineTo(-ts * 0.4, ts * 0.25);
      c.moveTo(-ts * 0.5, ts * 0.2); c.lineTo(ts * 0.45, ts * 0.72); c.stroke();
    } else if (p.art === "streifen") {
      var sl = (p.laenge || 12) * (0.45 + a * 0.65);
      c.strokeStyle = col; c.lineWidth = 2.0 + p.groesse * 0.2; c.lineCap = "round";
      c.beginPath();
      c.moveTo(p.x - Math.cos(p.dreh || 0) * sl * 0.4, p.y - Math.sin(p.dreh || 0) * sl * 0.4);
      c.lineTo(p.x + Math.cos(p.dreh || 0) * sl * 0.6, p.y + Math.sin(p.dreh || 0) * sl * 0.6);
      c.stroke();
      if (p.leuchten) {
        c.globalAlpha = a * 0.35; c.lineWidth += 2.4; c.stroke();
      }
    } else if (p.art === "splitter") {
      c.translate(p.x, p.y);
      c.rotate(p.dreh || 0);
      var ss = p.groesse * (0.8 + a * 0.4);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-ss, -ss * 0.35); c.lineTo(ss * 0.85, -ss * 0.2); c.lineTo(ss * 0.55, ss * 0.75); c.lineTo(-ss * 0.6, ss * 0.45);
      c.closePath(); c.fill();
      c.fillStyle = rgba("#ffffff", 0.35);
      c.beginPath(); c.moveTo(-ss * 0.7, -ss * 0.25); c.lineTo(ss * 0.5, -ss * 0.12); c.lineTo(-ss * 0.4, 0); c.closePath(); c.fill();
    } else if (p.art === "rauch") {
      var rs = p.groesse * (0.8 + q * 1.5);
      c.globalAlpha = a * 0.42;
      c.fillStyle = col;
      c.beginPath(); c.arc(p.x, p.y, rs, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(p.x + rs * 0.7, p.y - rs * 0.25, rs * 0.72, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(p.x - rs * 0.65, p.y - rs * 0.15, rs * 0.62, 0, Math.PI * 2); c.fill();
    } else if (p.art === "note") {
      c.translate(p.x, p.y);
      c.rotate((p.dreh || 0) * 0.4);
      var ns = p.groesse * 1.05;
      c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 1.8; c.lineCap = "round";
      c.beginPath(); c.ellipse(-ns * 0.35, ns * 0.55, ns * 0.62, ns * 0.44, -0.35, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(ns * 0.2, ns * 0.45); c.lineTo(ns * 0.2, -ns * 1.15);
      c.quadraticCurveTo(ns * 0.9, -ns * 0.95, ns * 0.85, -ns * 0.3); c.stroke();
    } else if (p.art === "flamme") {
      c.translate(p.x, p.y);
      c.rotate((p.dreh || 0) * 0.5 + Math.PI / 2);
      var fs = p.groesse * (0.9 + a * 0.55);
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, -fs * 1.7);
      c.quadraticCurveTo(fs * 1.1, -fs * 0.25, fs * 0.65, fs * 0.75);
      c.quadraticCurveTo(0, fs * 1.35, -fs * 0.65, fs * 0.75);
      c.quadraticCurveTo(-fs * 1.05, -fs * 0.2, 0, -fs * 1.7);
      c.closePath(); c.fill();
      c.fillStyle = rgba("#fff3b0", 0.75 * a);
      c.beginPath();
      c.moveTo(0, -fs * 0.85);
      c.quadraticCurveTo(fs * 0.5, -fs * 0.05, fs * 0.3, fs * 0.55);
      c.quadraticCurveTo(0, fs * 0.9, -fs * 0.3, fs * 0.55);
      c.quadraticCurveTo(-fs * 0.5, -fs * 0.05, 0, -fs * 0.85);
      c.closePath(); c.fill();
    } else if (p.art === "welle") {
      var wu = p.groesse * (1.4 + q * 2.8);
      c.strokeStyle = col;
      c.lineWidth = 2.6 * (0.4 + a * 0.9);
      c.globalAlpha = a * 0.85;
      c.beginPath(); c.arc(p.x, p.y, wu, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 1.4;
      c.globalAlpha = a * 0.55;
      c.beginPath(); c.arc(p.x, p.y, wu * 0.72, 0.6, 2.4); c.stroke();
      c.beginPath(); c.arc(p.x, p.y, wu * 0.72, 3.7, 5.5); c.stroke();
    } else if (p.art === "blitz") {
      c.strokeStyle = col; c.lineJoin = "miter"; c.lineCap = "round";
      c.lineWidth = 2.4 * (0.45 + a * 0.7);
      c.globalAlpha = a;
      var bo = p.groesse * 1.5;
      c.beginPath();
      var bx0 = p.x, by0 = p.y;
      c.moveTo(bx0, by0 - bo);
      c.lineTo(bx0 + bo * 0.42, by0 - bo * 0.25);
      c.lineTo(bx0 - bo * 0.22, by0);
      c.lineTo(bx0 + bo * 0.3, by0 + bo * 0.45);
      c.lineTo(bx0 - bo * 0.12, by0 + bo);
      c.stroke();
      if (p.leuchten) { c.globalAlpha = a * 0.3; c.lineWidth += 2.6; c.stroke(); }
    } else if (p.art === "papier") {
      c.translate(p.x, p.y); c.rotate((p.dreh || 0) + Math.sin(q * 6) * 0.3);
      var ps = p.groesse * 1.0;
      c.fillStyle = col; c.strokeStyle = "rgba(70,60,45,0.5)"; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(-ps, -ps * 0.72); c.lineTo(ps * 0.8, -ps * 0.86); c.lineTo(ps, ps * 0.7); c.lineTo(-ps * 0.82, ps * 0.86); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = rgba("#5a5040", 0.45); c.lineWidth = 0.55;
      c.beginPath(); c.moveTo(-ps * 0.55, -ps * 0.34); c.lineTo(ps * 0.48, -ps * 0.42);
      c.moveTo(-ps * 0.55, 0); c.lineTo(ps * 0.52, -ps * 0.06);
      c.moveTo(-ps * 0.55, ps * 0.34); c.lineTo(ps * 0.3, ps * 0.3); c.stroke();
    } else if (p.art === "muenze") {
      c.translate(p.x, p.y); c.rotate(p.dreh || 0);
      var ms = p.groesse * 0.95;
      c.fillStyle = col; c.strokeStyle = "#6b4b18"; c.lineWidth = 0.9;
      kreis(c, 0, 0, ms); c.fill(); c.stroke();
      c.strokeStyle = rgba("#fff6c8", 0.75); c.lineWidth = 0.8;
      kreis(c, 0, 0, ms * 0.66); c.stroke();
      c.fillStyle = rgba("#fff6c8", 0.8);
      kreis(c, -ms * 0.3, -ms * 0.34, ms * 0.18); c.fill();
    } else if (p.art === "schaum") {
      var bs = p.groesse * (0.8 + a * 0.8);
      c.strokeStyle = col; c.lineWidth = 1.2;
      c.globalAlpha = a * 0.75;
      kreis(c, p.x, p.y, bs); c.stroke();
      c.fillStyle = rgba("#ffffff", 0.22 * a);
      kreis(c, p.x - bs * 0.25, p.y - bs * 0.25, bs * 0.28); c.fill();
      kreis(c, p.x + bs * 0.55, p.y + bs * 0.35, bs * 0.38); c.stroke();
    } else {
      c.fillStyle = col;
      c.globalAlpha = p.art === "rauch" ? a * 0.5 : a;
      var pr = p.groesse * (0.4 + a * 0.65);
      kreis(c, p.x, p.y, pr);
      c.fill();
      if (p.leuchten) {
        c.globalAlpha = a * 0.3;
        kreis(c, p.x, p.y, pr * 1.9); c.fill();
      }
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
    var p = stilStartBild();
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, p.oben);
    g.addColorStop(1, p.unten);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    /* Sterne */
    for (var i = 0; i < 40; i++) {
      c.fillStyle = rgba(p.stern, 0.15 + zufall(i) * 0.5);
      c.fillRect(zufall(i + 5) * w, zufall(i + 9) * h * 0.6, 2, 2);
    }
    /* Skyline */
    for (i = 0; i < 14; i++) {
      var bw = 28 + zufall(i) * 38;
      var bh = 40 + zufall(i + 3) * 90;
      var bx = i * (w / 14) - 8;
      c.fillStyle = i % 2 ? p.stadtA : p.stadtB;
      c.fillRect(bx, h - 56 - bh, bw, bh + 56);
      for (var wy = h - 48 - bh; wy < h - 20; wy += 14) {
        if (zufall(i * 13 + wy) > 0.55) {
          c.fillStyle = rgba(p.fenster, p.fensterA);
          c.fillRect(bx + 6, wy, 5, 6);
          c.fillRect(bx + 17, wy, 5, 6);
        }
      }
    }
    /* Boden */
    c.fillStyle = p.boden;
    c.fillRect(0, h - 34, w, 34);
    c.fillStyle = p.kante;
    c.fillRect(0, h - 34, w, 4);
    /* Scheinwerfer */
    var gl = c.createRadialGradient(w * 0.5, h - 40, 10, w * 0.5, h - 40, w * 0.7);
    gl.addColorStop(0, rgba(p.schein, p.scheinA));
    gl.addColorStop(1, rgba(p.schein, 0));
    c.fillStyle = gl;
    c.fillRect(0, 0, w, h);
    /* Held: steht auf dem Bodenstreifen bei h - 34. */
    c.save();
    c.translate(0, (h - 34) - BODEN);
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
    c.fillStyle = p.knall;
    c.beginPath();
    for (i = 0; i < 10; i++) {
      var r1 = i % 2 ? 18 : 44;
      var w1 = (i / 10) * Math.PI * 2;
      c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1);
    }
    c.closePath();
    c.fill();
    c.fillStyle = p.knallText;
    c.font = '900 22px "Arial Black", Impact, sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("BOP!", 0, 0);
    c.restore();
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
  };

  /* ------------------------------------------------------------- Grafikstile
     Klassisch bleibt die Originalpalette. „maedchen“ und „buben“ sind reine
     Farbvarianten derselben Zeichnungen: Die Bühnenkulisse bekommt eine eigene
     Palette, Kleidung und Akzente der Figuren werden umgefärbt, die Figuren
     selbst bleiben unverändert. Keine neuen Bilder, keine Fremdgrafiken. */
  var STIL_GUELTIG = ["klassisch", "maedchen", "buben"];
  var aktuellerStil = "klassisch";
  var STIL_BASIS = null;

  function hexAus(r, g, b) {
    var n = (1 << 24) + (zig(Math.round(r), 0, 255) << 16) + (zig(Math.round(g), 0, 255) << 8) + zig(Math.round(b), 0, 255);
    return "#" + n.toString(16).slice(1);
  }

  function mischeHex(a, b, t) {
    var ta = hexTeile(a), tb = hexTeile(b);
    return hexAus(lerp(ta[0], tb[0], t), lerp(ta[1], tb[1], t), lerp(ta[2], tb[2], t));
  }

  function rgbZuHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2, d = max - min;
    if (d > 0.0001) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h * 360, s, l];
  }

  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = zig(s, 0, 1); l = zig(l, 0.03, 0.96);
    function ton(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s <= 0) return hexAus(l * 255, l * 255, l * 255);
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return hexAus(ton(p, q, h + 1 / 3) * 255, ton(p, q, h) * 255, ton(p, q, h - 1 / 3) * 255);
  }

  /* Farbton in Richtung der Stilfarbe drehen, Sättigung und Helligkeit
     begrenzen. Der Rückgabewert ist immer #rrggbb, weil die Zeichenfunktionen
     die Stilfarben an rgba() und farbton() weitergeben. */
  function dreheHex(hex, ziel, anteil, sMin, sMax, lFaktor, lPlus) {
    var t = hexTeile(hex);
    var hsl = rgbZuHsl(t[0], t[1], t[2]);
    var d = ((ziel - hsl[0] + 540) % 360) - 180;
    var h = hsl[0] + d * anteil;
    var s = hsl[1] < 0.12 ? sMin : Math.max(sMin, Math.min(sMax, hsl[1]));
    var l = hsl[2] * lFaktor + lPlus;
    return hslHex(h, s, l);
  }

  function stilFarbe(rolle, hex) {
    if (aktuellerStil === "klassisch" || !hex || String(hex).charAt(0) !== "#") return hex;
    if (aktuellerStil === "maedchen") {
      if (rolle === "kleidung") return dreheHex(hex, 330, 0.74, 0.42, 0.82, 1, 0.09);
      if (rolle === "haar") return dreheHex(hex, 338, 0.5, 0.18, 0.6, 0.92, 0.08);
      if (rolle === "akzent") return dreheHex(hex, 335, 0.7, 0.55, 0.92, 0.95, 0.06);
      if (rolle === "band") return "#e0559a";
      if (rolle === "band2") return "#8f2450";
      if (rolle === "kamm") return "#3f8a6a";
      return hex;
    }
    if (rolle === "kleidung") return dreheHex(hex, 212, 0.8, 0.26, 0.62, 0.66, 0);
    if (rolle === "haar") return dreheHex(hex, 210, 0.35, 0.12, 0.5, 0.8, 0);
    if (rolle === "akzent") return dreheHex(hex, 74, 0.86, 0.82, 1, 0.95, 0.02);
    if (rolle === "band") return "#4de0ff";
    if (rolle === "band2") return "#12607e";
    if (rolle === "kamm") return "#1f8f6a";
    return hex;
  }

  function stilRolle(schluessel) {
    if (schluessel === "hair" || schluessel === "fur" || schluessel === "fur2") return "haar";
    if (schluessel === "shoeDetail" || schluessel === "glove" || schluessel === "glove2" || schluessel === "waist") return "akzent";
    return "kleidung";
  }

  function stilSicherBasis() {
    if (STIL_BASIS) return;
    STIL_BASIS = {};
    for (var name in STILE) {
      var eintrag = STILE[name], kopie = {};
      for (var feld in eintrag) {
        if (typeof eintrag[feld] === "string" && eintrag[feld].charAt(0) === "#") kopie[feld] = eintrag[feld];
      }
      STIL_BASIS[name] = kopie;
    }
  }

  function stilFigurenSetzen() {
    stilSicherBasis();
    for (var name in STIL_BASIS) {
      var eintrag = STILE[name], basis = STIL_BASIS[name];
      for (var feld in basis) {
        /* Haut- und Schuppentöne des Geckos bleiben in jedem Stil gleich. */
        if (feld === "skin" || feld === "skinDark" || feld === "skinLight") continue;
        eintrag[feld] = stilFarbe(stilRolle(feld), basis[feld]);
      }
    }
  }

  function stilStufe(st) {
    if (aktuellerStil === "klassisch" || !st) return st;
    var m = aktuellerStil === "maedchen";
    var s = {};
    for (var k in st) s[k] = st[k];
    var h = st.himmel || ["#0a1b22", "#173b36", "#2a4750"];
    s.himmel = [
      mischeHex(h[0], m ? "#3d1238" : "#02060c", m ? 0.62 : 0.70),
      mischeHex(h[1], m ? "#b04a7c" : "#0c2238", m ? 0.62 : 0.66),
      mischeHex(h[2], m ? "#ffc4dc" : "#1d4a6e", m ? 0.74 : 0.60)
    ];
    s.mond = mischeHex(st.mond || "#ffe7ae", m ? "#fff0f7" : "#c8f1ff", 0.6);
    s.stadt = mischeHex(st.stadt || "#0c1c25", m ? "#4d1b40" : "#050b13", m ? 0.62 : 0.72);
    s.stadt2 = mischeHex(st.stadt2 || "#132a34", m ? "#7a2e5c" : "#0f2233", m ? 0.60 : 0.66);
    s.fenster = mischeHex(st.fenster || "#ffcb72", m ? "#ffe0ef" : "#c8ff3d", m ? 0.55 : 0.60);
    s.boden = mischeHex(st.boden || "#1b2c2e", m ? "#6b2a4f" : "#16212c", m ? 0.60 : 0.68);
    s.strasse = mischeHex(st.strasse || "#141b20", m ? "#34132b" : "#05090e", m ? 0.62 : 0.72);
    s.kante = mischeHex(st.kante || "#38565a", m ? "#f0a6c8" : "#9fb2c4", m ? 0.55 : 0.60);
    s.akzent = mischeHex(st.akzent || "#f0a35e", m ? "#ff8fc0" : "#c8ff3d", m ? 0.65 : 0.75);
    return s;
  }

  function stilStartBild() {
    if (aktuellerStil === "maedchen") {
      return {
        oben: "#3d1238", unten: "#c2548c", stern: "#fff3f8",
        stadtA: "#5a2148", stadtB: "#7a2e5c", fenster: "#ffe0ef", fensterA: 0.55,
        boden: "#6b2a4f", kante: "#f0a6c8", schein: "#ffd0e4", scheinA: 0.4,
        knall: "#ffd0e4", knallText: "#8f2450"
      };
    }
    if (aktuellerStil === "buben") {
      return {
        oben: "#04070b", unten: "#12304a", stern: "#bfefff",
        stadtA: "#0a1622", stadtB: "#12283a", fenster: "#c8ff3d", fensterA: 0.45,
        boden: "#16212c", kante: "#9fb2c4", schein: "#4de0ff", scheinA: 0.3,
        knall: "#c8ff3d", knallText: "#0a0d10"
      };
    }
    return {
      oben: "#0a1b22", unten: "#173b36", stern: "#ffe7ae",
      stadtA: "#0c2029", stadtB: "#102832", fenster: "#ffcb72", fensterA: 0.4,
      boden: "#1b2c2e", kante: "#38565a", schein: "#f0a35e", scheinA: 0.22,
      knall: "#e8c24a", knallText: "#7b2d3a"
    };
  }

  G.stilSetzen = function (name) {
    if (name === "normal") name = "klassisch";
    if (STIL_GUELTIG.indexOf(name) < 0) return null;
    aktuellerStil = name;
    stilFigurenSetzen();
    return aktuellerStil;
  };
  G.stilAktuell = function () { return aktuellerStil; };

  window.BopGrafik = G;
})();
