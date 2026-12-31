/* 3D-Würfel-Mahjong – eigenständiges WebGL-Spiel, ohne fremde Bibliotheken.
   Der große Würfel besteht aus seiner äußeren Schale kleiner quadratischer
   Würfelsteine. Jeder Stein trägt auf allen sechs Seiten dasselbe Tiermotiv
   aus der gewählten Bildvorlage. Paare werden nur bei exakt gleichem Motiv
   gebildet. Alle Steine bleiben bis zum Treffer fest im großen Würfel. */
(function () {
  "use strict";

  /* ------------------------------------------------------------ Daten */
  var Level = window.WuerfelMahjongLevels;
  var NIVEAU = Level ? Level.NIVEAU : 0;
  var FORTSCHRITT_KEY = "tg-wuerfel-mahjong-fortschritt";
  var STUFEN = {
    leicht: { n: 3, label: "3×3×3" },
    mittel: { n: 4, label: "4×4×4" },
    schwer: { n: 5, label: "5×5×5" }
  };
  var STILNAMEN = ["klassisch", "maedchen", "buben"];
  var MOTIVORDNER = { klassisch: "normal", maedchen: "maedchen", buben: "buben" };
  var MOTIVE = Level ? Level.MOTIVE : 50;
  var ATLAS = 2048, ZELLE = 256, OFFSET = 0, SPALTEN = 8;
  var KANTE = 0.43;                    // halbe Kantenlänge eines kleinen Würfels
  var FOV = 34 * Math.PI / 180;        // senkrechtes Blickfeld
  var ZOOM_MIN = 0.65, ZOOM_MAX = 1.5;  // Zoomfaktor: 1 = Standardansicht, größer = näher
  var ZOOM_SCHRITT = 1.15;              // Schritt je Knopfdruck
  var THEMEN = {
    klassisch: {
      oben: "#fff8e7", unten: "#e9d6a6", rahmen: "#1b5242", rahmen2: "#11382c",
      innen: "#c7a35a", radius: 28, akzent: [1.0, 0.86, 0.42]
    },
    maedchen: {
      oben: "#fffafd", unten: "#ffd7e8", rahmen: "#f08fbd", rahmen2: "#e46aa3",
      innen: "#ffffff", radius: 42, akzent: [0.88, 0.18, 0.50]
    },
    buben: {
      oben: "#3a434f", unten: "#171c23", rahmen: "#d62431", rahmen2: "#a81721",
      innen: "#8f9cab", radius: 16, akzent: [1.0, 0.24, 0.28]
    }
  };

  /* ------------------------------------------------------------ DOM */
  var canvas, buehne, startEl, gewonnenEl, btnStart, btnNeu, btnWinNeu, btnWinStufe;
  var paareEl, steineEl, stufeChipEl, levelChipEl, anzeigeEl, drehPadEl, zoomPadEl, ladefehlerEl, fehlerBannerEl;
  var gewonnenTextEl, gewonnenLevelEl, stilWahlEl, feedbackEl, bildLadeEl;
  var levelRasterEl, levelStandEl, levelNameEl, levelKnoepfe = [];

  /* ------------------------------------------------------------ Zustand */
  var gl = null, program = null, vbo = null, ibo = null;
  var uProjLoc = null, uRotLoc = null, uDistLoc = null, uAtlasLoc = null, uAkzentLoc = null;
  var projMatrix = new Float32Array(16);
  var aspect = 1, camDist = 16, camDistBasis = 16, zoom = 1, idxCount = 0;
  var rafId = null, letzteZeit = 0;

  var q = [1, 0, 0, 0];                // aktuelle Würfelrotation (w,x,y,z)
  var startQ = [1, 0, 0, 0];           // Ausgangsansicht
  var zielQ = null;                    // Ziel einer Knopfdrehung
  var omegaYaw = 0, omegaPitch = 0;    // Nachlauf nach dem Wischen
  var drag = null, pinch = null, zeiger = {};
  var steine = [], steinById = [], auswahl = [];
  var paareGesamt = 0, paareGefunden = 0, steineGesamt = 0, steineUebrig = 0, nAktuell = 3;
  var entfernen = null, fehlPaar = null, gesperrt = false;
  var phase = "start";
  var stil = "klassisch", geladenerStil = null, stufeKey = "leicht";
  var levelAktuell = 1, fortschritt = null;
  var atlas = null, bilderAktiv = null, ladeAktiv = false, ladeToken = 0;
  var motivCache = {}, motivVersprechen = {};
  var ladeAnzeigeTimer = null, ladeAnzeigeSoll = false;

  /* ------------------------------------------------------------ Klang */
  var Klang = (function () {
    var entsperrt = false;
    var zuletzt = {};
    function entsperren() { entsperrt = true; }
    ["pointerdown", "keydown", "touchstart"].forEach(function (art) {
      window.addEventListener(art, entsperren, { capture: true, once: true, passive: true });
    });
    return {
      spielen: function (name, abstand) {
        if (!entsperrt || !window.TGSound || !window.TGSound.an()) return;
        var jetzt = (window.performance && performance.now) ? performance.now() : Date.now();
        if (jetzt - (zuletzt[name] || -1e9) < (abstand || 60)) return;
        zuletzt[name] = jetzt;
        try { window.TGSound.spielen(name); } catch (e) { /* Ton ist freiwillig */ }
      }
    };
  }());

  /* ------------------------------------------------------------ Textfeedback */
  /* Dieselben Texte und Auswahlfunktionen wie im normalen Mahjong:
     spiele/lob.js, spiele/pech.js, spiele/gewonnen.js. Hier wird nur angezeigt;
     die Mischbeutel und alle Sprüche bleiben in den gemeinsamen Dateien. */
  function lobText(mitSteinen) {
    return typeof lobSpruch === "function" ? lobSpruch(mitSteinen) : "Sehr gut!";
  }
  function pechText() {
    return typeof pechSpruch === "function" ? pechSpruch() : "Nicht schlimm, weiter!";
  }
  function gewonnenSpruchText() {
    return typeof gewonnenSpruch === "function" ? gewonnenSpruch() : "Geschafft!";
  }
  function feedbackPositionieren() {
    if (!feedbackEl || !buehne) return;
    if (feedbackEl.hidden) {
      if (gewonnenEl) gewonnenEl.style.paddingTop = "";
      return;
    }
    if (phase === "gewonnen") {
      /* Über dem Siegfenster, damit der Spruch oben mittig lesbar bleibt. */
      buehne.style.setProperty("--feedback-top", "8px");
      if (gewonnenEl && !gewonnenEl.hidden) {
        var h = feedbackEl.getBoundingClientRect().height;
        gewonnenEl.style.paddingTop = (18 + h) + "px";
      }
      return;
    }
    if (gewonnenEl) gewonnenEl.style.paddingTop = "";
    /* Immer unter den Status-Chips: je nach Breite sind sie ein- oder zweizeilig. */
    var oben = (anzeigeEl && !anzeigeEl.hidden && anzeigeEl.offsetHeight)
      ? anzeigeEl.offsetTop + anzeigeEl.offsetHeight + 8
      : 54;
    buehne.style.setProperty("--feedback-top", Math.round(oben) + "px");
  }
  function zeigeFeedback(text, art) {
    if (!feedbackEl) return;
    feedbackEl.className = "feedback" + (art ? " feedback-" + art : "");
    feedbackEl.textContent = text || "";
    feedbackEl.hidden = !text;
    feedbackPositionieren();
  }
  function versteckeFeedback() {
    if (!feedbackEl) return;
    feedbackEl.textContent = "";
    feedbackEl.className = "feedback";
    feedbackEl.hidden = true;
    if (gewonnenEl) gewonnenEl.style.paddingTop = "";
  }

  /* ------------------------------------------------------------ Quaternionen */
  function qMul(a, b) {
    return [
      a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
    ];
  }
  function qNorm(v) {
    var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2] + v[3] * v[3]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l, v[3] / l];
  }
  function qAchse(ax, ay, az, winkel) {
    var l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
    var h = winkel / 2, s = Math.sin(h);
    return [Math.cos(h), (ax / l) * s, (ay / l) * s, (az / l) * s];
  }
  function qDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; }
  function qWinkel(a, b) {
    var d = Math.abs(qDot(a, b));
    if (d > 1) d = 1;
    return 2 * Math.acos(d);
  }
  function qSlerp(a, b, t) {
    var d = qDot(a, b);
    if (d < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; d = -d; }
    if (d > 0.9995) {
      return qNorm([
        a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t
      ]);
    }
    var th = Math.acos(Math.max(-1, Math.min(1, d)));
    var s = Math.sin(th);
    var wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return qNorm([
      a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb,
      a[2] * wa + b[2] * wb, a[3] * wa + b[3] * wb
    ]);
  }
  function qDrehe(vq, v) {
    var x = vq[1], y = vq[2], z = vq[3], w = vq[0];
    var xx = x * x, yy = y * y, zz = z * z;
    var xy = x * y, xz = x * z, yz = y * z;
    var wx = w * x, wy = w * y, wz = w * z;
    return [
      (1 - 2 * (yy + zz)) * v[0] + 2 * (xy - wz) * v[1] + 2 * (xz + wy) * v[2],
      2 * (xy + wz) * v[0] + (1 - 2 * (xx + zz)) * v[1] + 2 * (yz - wx) * v[2],
      2 * (xz - wy) * v[0] + 2 * (yz + wx) * v[1] + (1 - 2 * (xx + yy)) * v[2]
    ];
  }
  function qDreheInv(vq, v) {
    return qDrehe([vq[0], -vq[1], -vq[2], -vq[3]], v);
  }
  function matrixAusQ(vq) {
    var x = vq[1], y = vq[2], z = vq[3], w = vq[0];
    var xx = x * x, yy = y * y, zz = z * z;
    var xy = x * y, xz = x * z, yz = y * z;
    var wx = w * x, wy = w * y, wz = w * z;
    var m00 = 1 - 2 * (yy + zz), m01 = 2 * (xy - wz), m02 = 2 * (xz + wy);
    var m10 = 2 * (xy + wz), m11 = 1 - 2 * (xx + zz), m12 = 2 * (yz - wx);
    var m20 = 2 * (xz - wy), m21 = 2 * (yz + wx), m22 = 1 - 2 * (xx + yy);
    return new Float32Array([
      m00, m10, m20, 0,
      m01, m11, m21, 0,
      m02, m12, m22, 0,
      0, 0, 0, 1
    ]);
  }
  function startOrientierung() {
    return qNorm(qMul(qAchse(1, 0, 0, 0.48), qAchse(0, 1, 0, -0.62)));
  }
  function perspektive(fovy, asp) {
    var f = 1 / Math.tan(fovy / 2);
    var near = 0.1, far = 120;
    var nf = 1 / (near - far);
    return new Float32Array([
      f / asp, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }
  function mischen(liste) {
    for (var i = liste.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = liste[i]; liste[i] = liste[j]; liste[j] = t;
    }
    return liste;
  }

  /* ------------------------------------------------------------ Geometrie */
  function flaechenBauen() {
    var h = KANTE;
    var roh = [
      { n: [0, 0, 1], p: [[-h, -h, h, 0, 0], [h, -h, h, 1, 0], [h, h, h, 1, 1], [-h, h, h, 0, 1]] },
      { n: [0, 0, -1], p: [[h, -h, -h, 0, 0], [-h, -h, -h, 1, 0], [-h, h, -h, 1, 1], [h, h, -h, 0, 1]] },
      { n: [1, 0, 0], p: [[h, -h, h, 0, 0], [h, -h, -h, 1, 0], [h, h, -h, 1, 1], [h, h, h, 0, 1]] },
      { n: [-1, 0, 0], p: [[-h, -h, -h, 0, 0], [-h, -h, h, 1, 0], [-h, h, h, 1, 1], [-h, h, -h, 0, 1]] },
      { n: [0, 1, 0], p: [[-h, h, h, 0, 0], [h, h, h, 1, 0], [h, h, -h, 1, 1], [-h, h, -h, 0, 1]] },
      { n: [0, -1, 0], p: [[-h, -h, -h, 0, 0], [h, -h, -h, 1, 0], [h, -h, h, 1, 1], [-h, -h, h, 0, 1]] }
    ];
    return roh.map(function (f) {
      return { n: f.n, v: f.p.map(function (v) { return { p: [v[0], v[1], v[2]], uv: [v[3], v[4]] }; }) };
    });
  }
  var FLAECHEN = flaechenBauen();

  /* ------------------------------------------------------------ GLSL */
  var VS_QUELLE = [
    "precision highp float;",
    "attribute vec3 aPos;",
    "attribute vec3 aNormal;",
    "attribute vec2 aUv;",
    "attribute float aCell;",
    "attribute vec3 aCenter;",
    "attribute float aSel;",
    "attribute float aFlash;",
    "attribute float aScale;",
    "attribute float aSpin;",
    "attribute float aRise;",
    "uniform mat4 uProj;",
    "uniform mat4 uRot;",
    "uniform float uDist;",
    "varying vec2 vAtlas;",
    "varying float vSel;",
    "varying float vFlash;",
    "varying float vLicht;",
    "varying vec2 vFace;",
    "void main() {",
    "  vec3 p = aPos * aScale;",
    "  float cy = cos(aSpin), sy = sin(aSpin);",
    "  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);",
    "  vec3 n = vec3(aNormal.x * cy + aNormal.z * sy, aNormal.y, -aNormal.x * sy + aNormal.z * cy);",
    "  p += aCenter + vec3(0.0, aRise, 0.0);",
    "  vec3 w = (uRot * vec4(p, 1.0)).xyz;",
    "  vec3 nw = (uRot * vec4(n, 0.0)).xyz;",
    "  gl_Position = uProj * vec4(w.x, w.y, w.z - uDist, 1.0);",
    "  float col = mod(aCell, " + SPALTEN.toFixed(1) + ");",
    "  float row = floor(aCell / " + SPALTEN.toFixed(1) + ");",
    "  vAtlas = vec2(((col + aUv.x) * " + ZELLE.toFixed(1) + ") / " + ATLAS.toFixed(1) + ",",
    "                ((row + (1.0 - aUv.y)) * " + ZELLE.toFixed(1) + ") / " + ATLAS.toFixed(1) + ");",
    "  vec3 L = normalize(vec3(-0.35, 0.60, 0.72));",
    "  vLicht = 0.66 + 0.34 * max(dot(nw, L), 0.0);",
    "  vSel = aSel;",
    "  vFlash = aFlash;",
    "  vFace = aUv;",
    "}"
  ].join("\n");

  var FS_QUELLE = [
    "precision mediump float;",
    "uniform sampler2D uAtlas;",
    "uniform vec3 uAkzent;",
    "varying vec2 vAtlas;",
    "varying float vSel;",
    "varying float vFlash;",
    "varying float vLicht;",
    "varying vec2 vFace;",
    "void main() {",
    "  vec3 col = texture2D(uAtlas, vAtlas).rgb * vLicht;",
    "  float d = min(min(vFace.x, 1.0 - vFace.x), min(vFace.y, 1.0 - vFace.y));",
    "  float kante = smoothstep(0.16, 0.035, d);",
    "  if (vSel > 0.01) {",
    "    col = mix(col, uAkzent, vSel * (0.16 + 0.52 * kante));",
    "    col += uAkzent * (0.12 * kante);",
    "  }",
    "  if (vFlash > 0.01) {",
    "    vec3 rot = vec3(1.0, 0.22, 0.20);",
    "    col = mix(col, rot, vFlash * (0.28 + 0.55 * kante));",
    "  }",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  function shaderBauen(typ, quelle) {
    var s = gl.createShader(typ);
    gl.shaderSource(s, quelle);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      var meldung = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error("Shader: " + meldung);
    }
    return s;
  }
  function initGL() {
    var opt = { alpha: true, antialias: true, depth: true, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "high-performance" };
    try { gl = canvas.getContext("webgl", opt) || canvas.getContext("experimental-webgl", opt); }
    catch (e) { gl = null; }
    if (!gl) return false;
    try {
      var vs = shaderBauen(gl.VERTEX_SHADER, VS_QUELLE);
      var fs = shaderBauen(gl.FRAGMENT_SHADER, FS_QUELLE);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error("Programm: " + gl.getProgramInfoLog(program));
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.useProgram(program);
      uProjLoc = gl.getUniformLocation(program, "uProj");
      uRotLoc = gl.getUniformLocation(program, "uRot");
      uDistLoc = gl.getUniformLocation(program, "uDist");
      uAtlasLoc = gl.getUniformLocation(program, "uAtlas");
      uAkzentLoc = gl.getUniformLocation(program, "uAkzent");
      vbo = gl.createBuffer();
      ibo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      var attrs = [
        ["aPos", 3, 0], ["aNormal", 3, 3], ["aUv", 2, 6], ["aCell", 1, 8],
        ["aCenter", 3, 9], ["aSel", 1, 12], ["aFlash", 1, 13],
        ["aScale", 1, 14], ["aSpin", 1, 15], ["aRise", 1, 16]
      ];
      var stride = 17 * 4;
      for (var i = 0; i < attrs.length; i++) {
        var loc = gl.getAttribLocation(program, attrs[i][0]);
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, attrs[i][1], gl.FLOAT, false, stride, attrs[i][2] * 4);
        }
      }
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      return true;
    } catch (e) {
      gl = null;
      return false;
    }
  }

  /* ------------------------------------------------------------ Kachelatlas */
  function rundeEcke(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function zeichneKachel(ctx, x, y, s, stilName, bild) {
    var t = THEMEN[stilName];
    var i;
    // Äußerer Rahmen: bleibt bis zum Rand deckend, damit die Würfelfläche
    // keine schwarzen Ecken bekommt.
    var ag = ctx.createLinearGradient(x, y, x, y + s);
    ag.addColorStop(0, t.rahmen);
    ag.addColorStop(1, t.rahmen2);
    ctx.fillStyle = ag;
    ctx.fillRect(x, y, s, s);
    ctx.strokeStyle = "rgba(255,255,255,.12)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);

    var m = 7;
    rundeEcke(ctx, x + m, y + m, s - 2 * m, s - 2 * m, t.radius);
    ctx.save();
    ctx.clip();
    var g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, t.oben);
    g.addColorStop(1, t.unten);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, s, s);

    if (stilName === "klassisch") {
      ctx.strokeStyle = "rgba(176,138,68,.14)";
      ctx.lineWidth = 1.5;
      for (i = -s; i < s * 2; i += 22) {
        ctx.beginPath();
        ctx.moveTo(x + i, y + m);
        ctx.lineTo(x + i + s, y + m + s);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(176,138,68,.28)";
      [[x + 22, y + 22], [x + s - 22, y + 22], [x + 22, y + s - 22], [x + s - 22, y + s - 22]].forEach(function (pt) {
        ctx.beginPath();
        ctx.moveTo(pt[0], pt[1] - 6);
        ctx.lineTo(pt[0] + 6, pt[1]);
        ctx.lineTo(pt[0], pt[1] + 6);
        ctx.lineTo(pt[0] - 6, pt[1]);
        ctx.closePath();
        ctx.fill();
      });
    } else if (stilName === "maedchen") {
      ctx.strokeStyle = "rgba(255,255,255,.42)";
      ctx.lineWidth = 2;
      for (i = -s; i < s * 2; i += 34) {
        ctx.beginPath();
        ctx.moveTo(x + i, y + m);
        ctx.lineTo(x + i + s, y + m + s);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,.55)";
      [[x + 24, y + 26, 4], [x + s - 26, y + 30, 3], [x + 30, y + s - 28, 3], [x + s - 24, y + s - 25, 4]].forEach(function (pt) {
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], pt[2], 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      ctx.strokeStyle = "rgba(255,255,255,.055)";
      ctx.lineWidth = 2;
      for (i = -s; i < s * 2; i += 17) {
        ctx.beginPath();
        ctx.moveTo(x + i, y + m);
        ctx.lineTo(x + i + s, y + m + s);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(227,38,54,.88)";
      ctx.beginPath();
      ctx.moveTo(x + m, y + m);
      ctx.lineTo(x + m + 28, y + m);
      ctx.lineTo(x + m, y + m + 28);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + s - m, y + s - m);
      ctx.lineTo(x + s - m - 28, y + s - m);
      ctx.lineTo(x + s - m, y + s - m - 28);
      ctx.closePath();
      ctx.fill();
    }

    var glanz = ctx.createLinearGradient(x, y, x, y + s * 0.5);
    glanz.addColorStop(0, "rgba(255,255,255,.26)");
    glanz.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glanz;
    ctx.fillRect(x, y, s, s * 0.5);

    var bg = Math.round(s * 0.84);
    ctx.save();
    ctx.shadowColor = stilName === "buben" ? "rgba(0,0,0,.6)" : "rgba(40,24,10,.28)";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.drawImage(bild, x + (s - bg) / 2, y + (s - bg) / 2 + 1, bg, bg);
    ctx.restore();
    ctx.restore();

    rundeEcke(ctx, x + m + 2.5, y + m + 2.5, s - 2 * m - 5, s - 2 * m - 5, Math.max(4, t.radius - 3));
    ctx.lineWidth = 2;
    ctx.strokeStyle = t.innen;
    ctx.stroke();
  }

  function baueAtlas(bilder, stilName) {
    var c = document.createElement("canvas");
    c.width = ATLAS;
    c.height = ATLAS;
    var ctx = c.getContext("2d");
    if (!ctx) throw new Error("2D-Zeichenfläche fehlt");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // Unbenutzte Atlasfelder in Rahmenfarbe füllen, damit Mipmaps nicht ins Leere saumen.
    ctx.fillStyle = THEMEN[stilName].rahmen;
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    for (var i = 0; i < bilder.length && i < SPALTEN * SPALTEN; i++) {
      var col = i % SPALTEN, row = Math.floor(i / SPALTEN);
      zeichneKachel(ctx, OFFSET + col * ZELLE, OFFSET + row * ZELLE, ZELLE, stilName, bilder[i]);
    }
    var tex = gl.createTexture();
    if (!tex) throw new Error("Textur fehlt");
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    c.width = c.height = 0;
    var alt = atlas;
    atlas = { textur: tex, stil: stilName, akzent: THEMEN[stilName].akzent };
    if (alt && alt.textur && alt.textur !== tex) gl.deleteTexture(alt.textur);
  }

  /* ------------------------------------------------------------ Motive laden */
  function ladeAnzeigeAktualisieren() {
    ladeAnzeigeSoll = !!(gl && ladeAktiv);
    if (!bildLadeEl) return;
    if (!ladeAnzeigeSoll) {
      clearTimeout(ladeAnzeigeTimer);
      ladeAnzeigeTimer = null;
      bildLadeEl.hidden = true;
      return;
    }
    // Erst nach kurzer Zeit zeigen: bei warmem Cache blitzt nichts auf.
    if (ladeAnzeigeTimer || !bildLadeEl.hidden) return;
    ladeAnzeigeTimer = setTimeout(function () {
      ladeAnzeigeTimer = null;
      if (ladeAnzeigeSoll && bildLadeEl) bildLadeEl.hidden = false;
    }, 140);
  }
  function setzeStartKnopf() {
    if (!btnStart) return;
    if (!gl) {
      btnStart.disabled = true;
      btnStart.textContent = "3D nicht verfügbar";
      ladeAnzeigeAktualisieren();
      return;
    }
    if (ladeAktiv || !atlas || atlas.stil !== stil) {
      btnStart.disabled = true;
      btnStart.textContent = "Motive werden geladen …";
    } else if (!Level) {
      btnStart.disabled = true;
      btnStart.textContent = "Level fehlen";
    } else {
      btnStart.disabled = false;
      btnStart.textContent = "Level " + levelAktuell + " starten";
    }
    ladeAnzeigeAktualisieren();
  }
  function zeigeFehler(text) {
    if (ladefehlerEl) { ladefehlerEl.textContent = text; ladefehlerEl.hidden = false; }
    if (fehlerBannerEl) { fehlerBannerEl.textContent = text; fehlerBannerEl.hidden = false; }
  }
  function versteckeFehler() {
    if (ladefehlerEl) { ladefehlerEl.hidden = true; ladefehlerEl.textContent = ""; }
    if (fehlerBannerEl) { fehlerBannerEl.hidden = true; fehlerBannerEl.textContent = ""; }
  }
  function ladeEinMotiv(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var gestartet = false, fertig = false;
      function fehlschlag() {
        if (fertig) return;
        fertig = true;
        reject(new Error("Bild nicht geladen: " + url));
      }
      function geladen() {
        if (gestartet) return;
        gestartet = true;
        function abschluss() {
          if (fertig) return;
          if (!img.complete || img.naturalWidth <= 0) { fehlschlag(); return; }
          fertig = true;
          resolve(img);
        }
        // Erst nach vollstaendiger Dekodierung gilt das Bild als bereit.
        if (typeof img.decode === "function") {
          img.decode().then(abschluss, fehlschlag);
        } else {
          abschluss();
        }
      }
      img.decoding = "async";
      img.onload = geladen;
      img.onerror = fehlschlag;
      img.src = url;
      if (img.complete && img.naturalWidth > 0) geladen();
    });
  }
  function holeMotivbilder(name) {
    if (motivCache[name] && motivCache[name].length === MOTIVE) {
      return Promise.resolve(motivCache[name]);
    }
    if (motivVersprechen[name]) return motivVersprechen[name];
    var ordner = MOTIVORDNER[name] || name;
    var bilder = new Array(MOTIVE), folgend = 1;
    async function arbeiter() {
      while (folgend <= MOTIVE) {
        var nr = folgend++;
        var datei = (nr < 10 ? "0" + nr : String(nr)) + ".png";
        bilder[nr - 1] = await ladeEinMotiv("motive/" + encodeURIComponent(ordner) + "/" + datei);
      }
    }
    var versprechen = Promise.all(Array.from({length:6}, arbeiter)).then(function () {
      // Nur der erfolgreich übernommene Stil bleibt im Speicher.
      delete motivVersprechen[name];
      return bilder;
    }, function (fehler) {
      delete motivVersprechen[name];
      throw fehler;
    });
    motivVersprechen[name] = versprechen;
    return versprechen;
  }
  function ladeStil(name) {
    if (!gl) return Promise.resolve(false);
    var token = ++ladeToken;
    ladeAktiv = true;
    versteckeFehler();
    setzeStartKnopf();
    function uebernehmen(bilder) {
      if (token !== ladeToken) return false;
      try {
        baueAtlas(bilder, name);
      } catch (err) {
        ladeAktiv = false;
        zeigeFehler("Die Bildvorlage konnte nicht aufbereitet werden.");
        setzeStartKnopf();
        return false;
      }
      motivCache = {};
      motivCache[name] = bilder;
      bilderAktiv = bilder;
      geladenerStil = name;
      ladeAktiv = false;
      versteckeFehler();
      setzeStartKnopf();
      if (phase === "spielt" || phase === "gewonnen") {
        bauePuffer();
        zeichne();
      }
      return true;
    }
    return holeMotivbilder(name).then(function (bilder) {
      return uebernehmen(bilder);
    }, function () {
      if (token !== ladeToken) return false;
      ladeAktiv = false;
      zeigeFehler("Die Bildvorlage „" + name + "“ konnte nicht geladen werden.");
      setzeStartKnopf();
      return false;
    });
  }

  /* ------------------------------------------------------------ Runde */
  function aktualisiereAnzeige() {
    if (paareEl) paareEl.textContent = paareGefunden + " / " + paareGesamt;
    if (steineEl) steineEl.textContent = String(steineUebrig);
    if (stufeChipEl) stufeChipEl.textContent = STUFEN[stufeKey].label;
    if (levelChipEl) levelChipEl.textContent = levelAktuell + " / " + NIVEAU;
    canvas.setAttribute("aria-label", "Drehbarer 3D-Würfel mit " + steineUebrig + " Tiersteinen");
  }
  function stoppeLauf() {
    if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
    letzteZeit = 0;
  }
  function beginneRunde() {
    if (!gl || !atlas || atlas.stil !== stil || ladeAktiv || !Level) return;
    stoppeLauf();
    var s = STUFEN[stufeKey];
    var f = fortschritt[stufeKey];
    levelAktuell = Math.max(1, Math.min(f.frei, f.aktuell || 1));
    f.aktuell = levelAktuell;
    fortschrittMerken();
    var v = Level.verteilung(stufeKey, levelAktuell);
    if (!v) { zeigeFehler("Das Level konnte nicht erzeugt werden."); return; }
    nAktuell = s.n;
    var mitte = (nAktuell - 1) / 2;
    var roh = [];
    steinById = [];
    for (var qs = 0; qs < v.steine.length; qs++) {
      var vs = v.steine[qs];
      var ns = {
        id: vs.id, ix: vs.ix, iy: vs.iy, iz: vs.iz,
        cx: vs.ix - mitte, cy: vs.iy - mitte, cz: vs.iz - mitte,
        motiv: vs.motiv, entfernt: false, anim: false, flash: 0,
        animScale: 1, animSpin: 0, animRise: 0
      };
      roh.push(ns);
      steinById[ns.id] = ns;
    }
    var paare = roh.length / 2;
    steine = roh;
    steineGesamt = roh.length;
    steineUebrig = roh.length;
    paareGesamt = paare;
    paareGefunden = 0;
    auswahl = [];
    entfernen = null;
    fehlPaar = null;
    gesperrt = false;
    drag = null;
    omegaYaw = 0; omegaPitch = 0;
    zielQ = null;
    q = startQ.slice();
    pinch = null;
    zeiger = {};
    setzeZoom(1);
    phase = "spielt";
    startEl.hidden = true;
    gewonnenEl.hidden = true;
    versteckeFeedback();
    anzeigeEl.hidden = false;
    drehPadEl.hidden = false;
    zoomPadEl.hidden = false;
    btnNeu.hidden = false;
    aktualisiereAnzeige();
    bauePuffer();
    zeichne();
    Klang.spielen("minensuche-neustart", 250);
  }
  function zeigeStart() {
    stoppeLauf();
    phase = "start";
    steine = [];
    steinById = [];
    auswahl = [];
    entfernen = null;
    fehlPaar = null;
    gesperrt = false;
    drag = null;
    zielQ = null;
    omegaYaw = 0; omegaPitch = 0;
    pinch = null;
    zeiger = {};
    setzeZoom(1);
    idxCount = 0;
    if (gl) {
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(0), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(0), gl.DYNAMIC_DRAW);
    }
    zeichne();
    anzeigeEl.hidden = true;
    drehPadEl.hidden = true;
    zoomPadEl.hidden = true;
    btnNeu.hidden = true;
    gewonnenEl.hidden = true;
    versteckeFeedback();
    startEl.hidden = false;
    versteckeFehler();
    levelAusFortschritt();
    levelUiAktualisieren();
    setzeStartKnopf();
  }
  function rundeGewonnen() {
    phase = "gewonnen";
    gesperrt = false;
    auswahl = [];
    var f = fortschritt[stufeKey];
    var naechstes = levelAktuell < NIVEAU ? levelAktuell + 1 : 0;
    if (naechstes) {
      if (naechstes > f.frei) f.frei = Math.min(NIVEAU, naechstes);
      f.aktuell = naechstes;
    } else {
      f.aktuell = levelAktuell;
    }
    fortschrittMerken();
    if (gewonnenTextEl) {
      gewonnenTextEl.textContent = "Alle " + paareGesamt + " Paare gefunden – " + steineGesamt + " Steine entfernt.";
    }
    if (gewonnenLevelEl) {
      gewonnenLevelEl.textContent = "Level " + levelAktuell + " von " + NIVEAU + " geschafft – " +
        (naechstes ? "Level " + naechstes + " ist frei." : "alle Level dieser Stufe geschafft!");
    }
    if (btnWinNeu) btnWinNeu.textContent = naechstes ? "Nächstes Level" : "Zur Levelauswahl";
    anzeigeEl.hidden = true;
    drehPadEl.hidden = true;
    zoomPadEl.hidden = true;
    btnNeu.hidden = true;
    gewonnenEl.hidden = false;
    zeigeFeedback(gewonnenSpruchText(), "sieg");
    Klang.spielen("arcade-sieg", 250);
    try { btnWinNeu.focus({ preventScroll: true }); } catch (e) { /* egal */ }
  }

  /* ------------------------------------------------------------ Puffer */
  function bauePuffer() {
    if (!gl) return;
    var arr = [];
    var idx = [];
    var vi = 0;
    for (var i = 0; i < steine.length; i++) {
      var c = steine[i];
      if (c.entfernt && !c.anim) continue;
      var gewaehlt = !c.anim && auswahl.length === 1 && c.id === auswahl[0];
      var sc = c.anim ? c.animScale : (gewaehlt ? 1.045 : 1.0);
      var sel = gewaehlt ? 1.0 : 0.0;
      var fl = c.anim ? 0.0 : (c.flash || 0);
      var spin = c.anim ? c.animSpin : 0;
      var rise = c.anim ? c.animRise : 0;
      for (var f = 0; f < FLAECHEN.length; f++) {
        var flaeche = FLAECHEN[f];
        for (var v = 0; v < 4; v++) {
          var vv = flaeche.v[v];
          arr.push(
            vv.p[0], vv.p[1], vv.p[2],
            flaeche.n[0], flaeche.n[1], flaeche.n[2],
            vv.uv[0], vv.uv[1],
            c.motiv,
            c.cx, c.cy, c.cz,
            sel, fl, sc, spin, rise
          );
        }
        idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
        vi += 4;
      }
    }
    idxCount = idx.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.DYNAMIC_DRAW);
  }

  function anpassenGroesse() {
    if (!canvas || !buehne) return;
    var rect = buehne.getBoundingClientRect();
    var cw = Math.max(1, Math.round(rect.width));
    var ch = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.max(1, Math.round(cw * dpr));
    var ph = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    aspect = cw / ch;
    projMatrix = perspektive(FOV, aspect);
    var radius = (nAktuell / 2) * Math.sqrt(3) * 1.02;
    var halfY = FOV / 2;
    var halfX = Math.atan(Math.tan(halfY) * aspect);
    var minHalf = Math.min(halfY, halfX);
    camDistBasis = (radius / Math.max(0.08, Math.sin(minHalf))) * 1.06;
    camDist = camDistBasis / zoom;
    zeichne();
    feedbackPositionieren();
  }

  function zeichne() {
    if (!gl) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!atlas || idxCount === 0) return;
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.uniformMatrix4fv(uProjLoc, false, projMatrix);
    gl.uniformMatrix4fv(uRotLoc, false, matrixAusQ(q));
    gl.uniform1f(uDistLoc, camDist);
    gl.uniform3fv(uAkzentLoc, atlas.akzent);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas.textur);
    gl.uniform1i(uAtlasLoc, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
  }

  /* ------------------------------------------------------------ Zoom */
  function zoomBegrenzen(z) {
    z = Number(z);
    if (!isFinite(z)) return zoom;
    return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
  }
  function zoomKnopfStand() {
    if (!zoomPadEl) return;
    var rein = zoomPadEl.querySelector('[data-zoom="rein"]');
    var raus = zoomPadEl.querySelector('[data-zoom="raus"]');
    if (rein) rein.disabled = zoom >= ZOOM_MAX - 0.001;
    if (raus) raus.disabled = zoom <= ZOOM_MIN + 0.001;
  }
  function setzeZoom(z) {
    var neu = zoomBegrenzen(z);
    zoom = neu;
    camDist = camDistBasis / zoom;
    zoomKnopfStand();
    zeichne();
  }
  function zoomUm(faktor) {
    setzeZoom(zoom * faktor);
  }

  /* ------------------------------------------------------------ Animation */
  function anstossen() {
    if (rafId == null) {
      letzteZeit = 0;
      rafId = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    rafId = null;
    var dt = letzteZeit ? Math.min(0.05, Math.max(0.001, (now - letzteZeit) / 1000)) : 0.016;
    letzteZeit = now;
    var anim = false;

    if (zielQ && !drag) {
      if (qWinkel(q, zielQ) < 0.003) {
        q = zielQ.slice();
        zielQ = null;
      } else {
        q = qSlerp(q, zielQ, 1 - Math.exp(-dt * 13));
        anim = true;
      }
    }
    if (!drag && !zielQ && (Math.abs(omegaYaw) > 0.02 || Math.abs(omegaPitch) > 0.02)) {
      var dq = qMul(qAchse(0, 1, 0, omegaYaw * dt), qAchse(1, 0, 0, omegaPitch * dt));
      q = qNorm(qMul(dq, q));
      var dampf = Math.exp(-dt * 5.2);
      omegaYaw *= dampf;
      omegaPitch *= dampf;
      anim = true;
    } else if (!drag && !zielQ) {
      omegaYaw = 0;
      omegaPitch = 0;
    }

    if (fehlPaar) {
      var ft = (now - fehlPaar.start) / fehlPaar.dauer;
      if (ft >= 1) {
        for (var i = 0; i < fehlPaar.ids.length; i++) {
          var fc = steinById[fehlPaar.ids[i]];
          if (fc) fc.flash = 0;
        }
        fehlPaar = null;
        auswahl = [];
        gesperrt = false;
        bauePuffer();
      } else {
        var fwert = Math.sin(Math.PI * Math.max(0, ft)) * 0.95;
        for (var j = 0; j < fehlPaar.ids.length; j++) {
          var fcc = steinById[fehlPaar.ids[j]];
          if (fcc) fcc.flash = fwert;
        }
        bauePuffer();
        anim = true;
      }
    }

    if (entfernen) {
      var et = (now - entfernen.start) / entfernen.dauer;
      if (et >= 1) {
        for (var k = 0; k < entfernen.ids.length; k++) {
          var ec = steinById[entfernen.ids[k]];
          if (ec) { ec.anim = false; ec.animScale = 0; }
        }
        entfernen = null;
        gesperrt = false;
        bauePuffer();
        zeichne();
        if (paareGefunden >= paareGesamt) rundeGewonnen();
      } else {
        var e = Math.max(0, et);
        var skala = Math.max(0.001, (1 + 0.10 * Math.sin(Math.PI * e)) * (1 - e * e));
        for (var m = 0; m < entfernen.ids.length; m++) {
          var mc = steinById[entfernen.ids[m]];
          if (mc) {
            mc.animScale = skala;
            mc.animSpin = e * 2.5;
            mc.animRise = e * e * 0.48;
          }
        }
        bauePuffer();
        anim = true;
      }
    }

    zeichne();
    if (anim) {
      rafId = requestAnimationFrame(tick);
    } else {
      letzteZeit = 0;
    }
  }

  /* ------------------------------------------------------------ Auswahl */
  function waehleStein(c) {
    if (phase !== "spielt" || gesperrt || ladeAktiv || !c || c.entfernt || c.anim) return;
    if (auswahl.length === 0) {
      auswahl = [c.id];
      Klang.spielen("mahjong-tipp", 90);
      bauePuffer();
      zeichne();
      return;
    }
    if (auswahl[0] === c.id) {
      auswahl = [];
      bauePuffer();
      zeichne();
      zeigeFeedback(pechText(), "pech");
      return;
    }
    var a = steinById[auswahl[0]];
    if (!a) { auswahl = []; bauePuffer(); zeichne(); return; }
    if (a.motiv === c.motiv) {
      auswahl = [];
      paareGefunden++;
      steineUebrig -= 2;
      a.entfernt = true; c.entfernt = true;
      a.anim = true; c.anim = true;
      a.flash = 0; c.flash = 0;
      a.animScale = 1; c.animScale = 1;
      a.animSpin = 0; c.animSpin = 0;
      a.animRise = 0; c.animRise = 0;
      entfernen = { ids: [a.id, c.id], start: performance.now(), dauer: 270 };
      gesperrt = true;
      Klang.spielen("bejeweled-match", 70);
      if (paareGefunden < paareGesamt) zeigeFeedback(lobText(true), "lob");
      aktualisiereAnzeige();
      bauePuffer();
      anstossen();
    } else {
      auswahl = [a.id, c.id];
      fehlPaar = { ids: [a.id, c.id], start: performance.now(), dauer: 320 };
      gesperrt = true;
      Klang.spielen("denk-falsch", 120);
      zeigeFeedback(pechText(), "pech");
      bauePuffer();
      anstossen();
    }
  }

  /* ------------------------------------------------------------ Picking */
  function pickeBei(clientX, clientY) {
    if (!gl || phase !== "spielt") return null;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    var tanHalf = Math.tan(FOV / 2);
    var dir = qDreheInv(q, [nx * tanHalf * aspect, ny * tanHalf, -1]);
    var len = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2]) || 1;
    dir = [dir[0] / len, dir[1] / len, dir[2] / len];
    var o = qDreheInv(q, [0, 0, camDist]);
    var h = 0.445;
    var best = null, bestT = Infinity;
    for (var i = 0; i < steine.length; i++) {
      var c = steine[i];
      if (c.entfernt) continue;
      var tmin = -Infinity, tmax = Infinity, ok = true;
      var achsen = [
        [o[0], dir[0], c.cx - h, c.cx + h],
        [o[1], dir[1], c.cy - h, c.cy + h],
        [o[2], dir[2], c.cz - h, c.cz + h]
      ];
      for (var a = 0; a < 3; a++) {
        var oo = achsen[a][0], dd = achsen[a][1], lo = achsen[a][2], hi = achsen[a][3];
        if (Math.abs(dd) < 1e-9) {
          if (oo < lo || oo > hi) { ok = false; break; }
        } else {
          var t1 = (lo - oo) / dd, t2 = (hi - oo) / dd;
          if (t1 > t2) { var tt = t1; t1 = t2; t2 = tt; }
          if (t1 > tmin) tmin = t1;
          if (t2 < tmax) tmax = t2;
          if (tmin > tmax) { ok = false; break; }
        }
      }
      if (ok && tmax > 0.01 && tmin > 0.01 && tmin < bestT) {
        bestT = tmin;
        best = c;
      }
    }
    return best;
  }

  function projiziereLokal(p, rect) {
    var w = qDrehe(q, p);
    var zc = w[2] - camDist;
    if (zc >= -0.01) return null;
    var f = 1 / Math.tan(FOV / 2);
    var ndcx = (w[0] * f / aspect) / (-zc);
    var ndcy = (w[1] * f) / (-zc);
    return {
      x: rect.left + (ndcx * 0.5 + 0.5) * rect.width,
      y: rect.top + (1 - (ndcy * 0.5 + 0.5)) * rect.height
    };
  }
  /* Liefert einen Bildschirmpunkt, an dem dieser Stein wirklich getroffen
     wird – zuerst die Mitte, dann Punkte auf der zum Betrachter zeigenden
     Seite. So findet die Prüfung auch Steine, deren Mitte von einem Nachbarn
     überdeckt ist, die aber an ihrer Kante sichtbar sind. */
  function steinPunkt(id) {
    var c = steinById[id];
    if (!c || c.entfernt || phase !== "spielt") return null;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var o = qDreheInv(q, [0, 0, camDist]);
    var dx = o[0] - c.cx, dy = o[1] - c.cy, dz = o[2] - c.cz;
    var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l; dy /= l; dz /= l;
    var proben = [
      [c.cx, c.cy, c.cz],
      [c.cx + dx * KANTE * 0.92, c.cy + dy * KANTE * 0.92, c.cz + dz * KANTE * 0.92]
    ];
    for (var ix = 0; ix < 2; ix++) {
      for (var iy = 0; iy < 2; iy++) {
        for (var iz = 0; iz < 2; iz++) {
          var sx = ix ? 0.34 : -0.34, sy = iy ? 0.34 : -0.34, sz = iz ? 0.34 : -0.34;
          if (sx * dx + sy * dy + sz * dz > 0.08) proben.push([c.cx + sx, c.cy + sy, c.cz + sz]);
        }
      }
    }
    for (var i = 0; i < proben.length; i++) {
      var p = projiziereLokal(proben[i], rect);
      if (!p) continue;
      var treffer = pickeBei(p.x, p.y);
      if (treffer && treffer.id === c.id) return p;
    }
    return null;
  }
  function steinSichtbar(id) {
    return !!steinPunkt(id);
  }
  function sichtbareSeiten() {
    var normals = [
      ["+X", [1, 0, 0]], ["-X", [-1, 0, 0]],
      ["+Y", [0, 1, 0]], ["-Y", [0, -1, 0]],
      ["+Z", [0, 0, 1]], ["-Z", [0, 0, -1]]
    ];
    var liste = [];
    for (var i = 0; i < normals.length; i++) {
      if (qDrehe(q, normals[i][1])[2] > 0.12) liste.push(normals[i][0]);
    }
    return liste;
  }

  /* ------------------------------------------------------------ Drehung */
  function wuerfelDrehen(dir) {
    if (phase === "start" || phase === "laedt") return;
    if (dir === "reset") {
      omegaYaw = 0; omegaPitch = 0;
      zielQ = startQ.slice();
      setzeZoom(1);
      anstossen();
      return;
    }
    var w = Math.PI / 4;
    var delta = null;
    if (dir === "left") delta = qAchse(0, 1, 0, -w);
    else if (dir === "right") delta = qAchse(0, 1, 0, w);
    else if (dir === "up") delta = qAchse(1, 0, 0, -w);
    else if (dir === "down") delta = qAchse(1, 0, 0, w);
    if (!delta) return;
    omegaYaw = 0; omegaPitch = 0;
    var basis = zielQ || q;
    zielQ = qNorm(qMul(delta, basis));
    anstossen();
  }

  /* ------------------------------------------------------------ Eingabe */
  function zeigerRunter(e) {
    if (phase !== "spielt") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    zeiger[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(zeiger);
    if (!pinch && ids.length === 2) {
      /* Zwei Finger: Pinch-Zoom. Eine laufende Drehung wird pausiert, damit
         das Zoomen die Drehung nicht verstellt. */
      drag = null;
      omegaYaw = 0; omegaPitch = 0;
      var pa = zeiger[ids[0]], pb = zeiger[ids[1]];
      pinch = {
        ids: [Number(ids[0]), Number(ids[1])],
        d0: Math.max(1, Math.hypot(pb.x - pa.x, pb.y - pa.y)),
        zoom0: zoom
      };
      for (var pk = 0; pk < pinch.ids.length; pk++) {
        try { canvas.setPointerCapture(pinch.ids[pk]); } catch (err) { /* egal */ }
      }
      try { canvas.focus({ preventScroll: true }); } catch (err2) { /* egal */ }
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (pinch) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err4) { /* egal */ }
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (drag) return;
    drag = {
      id: e.pointerId, x: e.clientX, y: e.clientY,
      sx: e.clientX, sy: e.clientY,
      moved: false, t: performance.now(), letzteBewegung: 0,
      omegaYaw: 0, omegaPitch: 0
    };
    omegaYaw = 0; omegaPitch = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    try { canvas.focus({ preventScroll: true }); } catch (err2) { /* egal */ }
    if (e.cancelable) e.preventDefault();
  }
  function zeigerBewegt(e) {
    if (zeiger[e.pointerId]) { zeiger[e.pointerId].x = e.clientX; zeiger[e.pointerId].y = e.clientY; }
    if (pinch) {
      if (pinch.ids.indexOf(e.pointerId) >= 0) {
        var qa = zeiger[pinch.ids[0]], qb = zeiger[pinch.ids[1]];
        if (qa && qb) {
          var d = Math.hypot(qb.x - qa.x, qb.y - qa.y);
          setzeZoom(pinch.zoom0 * (d / pinch.d0));
        }
        if (e.cancelable) e.preventDefault();
      }
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    var dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    var ges = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy);
    if (!drag.moved && ges < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      zielQ = null;
    }
    var k = 0.0105;
    var dYaw = dx * k, dPitch = dy * k;
    var jetzt = performance.now();
    var dtm = Math.max(8, jetzt - (drag.letzteBewegung || jetzt - 16)) / 1000;
    drag.omegaYaw = dYaw / dtm;
    drag.omegaPitch = dPitch / dtm;
    drag.letzteBewegung = jetzt;
    var dq = qMul(qAchse(0, 1, 0, dYaw), qAchse(1, 0, 0, dPitch));
    q = qNorm(qMul(dq, q));
    anstossen();
    if (e.cancelable) e.preventDefault();
  }
  function zeigerHoch(e) {
    delete zeiger[e.pointerId];
    if (pinch) {
      if (pinch.ids.indexOf(e.pointerId) >= 0) {
        pinch = null;
        drag = null;
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* egal */ }
        if (e.cancelable) e.preventDefault();
      }
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    var d = drag;
    drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* egal */ }
    if (d.moved) {
      var jetzt = performance.now();
      if (jetzt - d.letzteBewegung < 90) {
        omegaYaw = Math.max(-8, Math.min(8, d.omegaYaw));
        omegaPitch = Math.max(-8, Math.min(8, d.omegaPitch));
        if (Math.abs(omegaYaw) > 0.35 || Math.abs(omegaPitch) > 0.35) anstossen();
      }
      return;
    }
    if (phase === "spielt" && !gesperrt && !ladeAktiv && !entfernen && !fehlPaar) {
      var c = pickeBei(e.clientX, e.clientY);
      if (c) waehleStein(c);
    }
  }
  function zeigerAbbruch(e) {
    delete zeiger[e.pointerId];
    if (pinch && pinch.ids.indexOf(e.pointerId) >= 0) {
      pinch = null;
      drag = null;
    }
    if (drag && drag.id === e.pointerId) drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* egal */ }
  }
  function zeigerRad(e) {
    if (phase !== "spielt") return;
    if (e.cancelable) e.preventDefault();
    var delta = e.deltaY;
    if (e.deltaMode === 1) delta *= 16;
    else if (e.deltaMode === 2) delta *= (canvas.clientHeight || 800);
    delta = Math.max(-600, Math.min(600, delta));
    setzeZoom(zoom * Math.exp(-delta * 0.0015));
  }

  function tastatur(e) {
    if (phase === "start" || phase === "laedt") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var dir = null;
    if (e.key === "ArrowLeft") dir = "left";
    else if (e.key === "ArrowRight") dir = "right";
    else if (e.key === "ArrowUp") dir = "up";
    else if (e.key === "ArrowDown") dir = "down";
    else if (e.key === "r" || e.key === "R") dir = "reset";
    if (!dir) return;
    e.preventDefault();
    wuerfelDrehen(dir);
  }

  /* ------------------------------------------------------------ Stufe / Stil */
  function stufeMerken() {
    try { localStorage.setItem("tg-wuerfel-mahjong-stufe", stufeKey); } catch (e) { /* egal */ }
  }
  function stufeLesen() {
    try {
      var w = localStorage.getItem("tg-wuerfel-mahjong-stufe");
      if (w && STUFEN[w]) stufeKey = w;
    } catch (e) { /* egal */ }
  }
  function stufenAktualisieren() {
    var knoepfe = document.querySelectorAll("#stufen button");
    for (var i = 0; i < knoepfe.length; i++) {
      var an = knoepfe[i].dataset.stufe === stufeKey;
      knoepfe[i].setAttribute("aria-pressed", an ? "true" : "false");
    }
  }

  /* ------------------------------------------------------------ Fortschritt / Level */
  function fortschrittStandard() {
    var o = {};
    for (var k in STUFEN) if (STUFEN.hasOwnProperty(k)) o[k] = { frei: 1, aktuell: 1 };
    return o;
  }
  function fortschrittLaden() {
    fortschritt = fortschrittStandard();
    var roh = null;
    try { roh = JSON.parse(localStorage.getItem(FORTSCHRITT_KEY) || "null"); } catch (e) { roh = null; }
    if (!roh || typeof roh !== "object") return;
    for (var k in fortschritt) {
      if (!fortschritt.hasOwnProperty(k)) continue;
      var d = roh[k];
      if (!d || typeof d !== "object") continue;
      var frei = Math.round(Number(d.frei)), akt = Math.round(Number(d.aktuell));
      if (!isFinite(frei)) frei = 1;
      if (NIVEAU > 0) frei = Math.max(1, Math.min(NIVEAU, frei));
      if (!isFinite(akt)) akt = 1;
      akt = Math.max(1, Math.min(frei, akt));
      fortschritt[k] = { frei: frei, aktuell: akt };
    }
  }
  function fortschrittMerken() {
    try { localStorage.setItem(FORTSCHRITT_KEY, JSON.stringify(fortschritt)); } catch (e) { /* egal */ }
  }
  function levelAusFortschritt() {
    if (!fortschritt) return;
    var f = fortschritt[stufeKey];
    if (!f) return;
    levelAktuell = Math.max(1, Math.min(f.frei, f.aktuell || 1));
    f.aktuell = levelAktuell;
  }
  function stufeWechseln(key) {
    if (!STUFEN[key] || key === stufeKey) return;
    stufeKey = key;
    stufeMerken();
    stufenAktualisieren();
    levelAusFortschritt();
    levelUiAktualisieren();
    setzeStartKnopf();
  }
  function levelWaehlen(nr) {
    if (phase !== "start" || !fortschritt) return false;
    var f = fortschritt[stufeKey];
    nr = Math.round(Number(nr));
    if (!(nr >= 1 && nr <= NIVEAU) || nr > f.frei) return false;
    f.aktuell = nr;
    levelAktuell = nr;
    fortschrittMerken();
    levelUiAktualisieren();
    setzeStartKnopf();
    return true;
  }
  function levelRasterBauen() {
    if (!levelRasterEl) return;
    levelRasterEl.innerHTML = "";
    levelKnoepfe = [];
    if (!Level) return;
    for (var l = 1; l <= NIVEAU; l++) {
      (function (nr) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "level-knopf";
        b.dataset.level = String(nr);
        b.textContent = String(nr);
        b.addEventListener("click", function () {
          if (phase !== "start") return;
          levelWaehlen(nr);
        });
        levelRasterEl.appendChild(b);
        levelKnoepfe.push(b);
      }(l));
    }
  }
  function levelUiAktualisieren() {
    if (!Level || !fortschritt) return;
    var f = fortschritt[stufeKey];
    if (!f) return;
    levelAktuell = Math.max(1, Math.min(f.frei, levelAktuell || 1));
    if (levelStandEl) levelStandEl.textContent = "Level " + levelAktuell + " von " + NIVEAU;
    if (levelNameEl) {
      var z = Level.zellen(stufeKey, levelAktuell);
      levelNameEl.textContent = Level.formName(stufeKey, levelAktuell) + " · " + z.length + " Steine";
    }
    for (var i = 0; i < levelKnoepfe.length; i++) {
      var b = levelKnoepfe[i], nr = Number(b.dataset.level), offen = nr <= f.frei;
      var name = Level.formName(stufeKey, nr);
      b.disabled = !offen;
      b.classList.toggle("gesperrt", !offen);
      b.classList.toggle("erledigt", nr < f.frei);
      b.setAttribute("aria-pressed", nr === levelAktuell ? "true" : "false");
      b.setAttribute("aria-label", "Level " + nr + ": " + name + (offen ? "" : " (gesperrt)"));
      b.title = "Level " + nr + ": " + name + (offen ? "" : " – noch gesperrt");
    }
    if (levelChipEl) levelChipEl.textContent = levelAktuell + " / " + NIVEAU;
  }

  /* ------------------------------------------------------------ API für Prüfungen */
  function zustand() {
    var drehLaeuft = !!zielQ || Math.abs(omegaYaw) > 0.02 || Math.abs(omegaPitch) > 0.02;
    return {
      phase: phase,
      stil: stil,
      geladenerStil: geladenerStil,
      geladen: !!(atlas && atlas.stil === stil && !ladeAktiv),
      laedt: ladeAktiv,
      stufe: stufeKey,
      level: levelAktuell,
      levelMax: NIVEAU,
      levelName: Level ? Level.formName(stufeKey, levelAktuell) : "",
      levelForm: Level ? Level.formArt(stufeKey, levelAktuell) : "",
      fortschritt: fortschritt ? JSON.parse(JSON.stringify(fortschritt)) : {},
      n: nAktuell,
      steineGesamt: steineGesamt,
      steineUebrig: steineUebrig,
      paareGesamt: paareGesamt,
      paareGefunden: paareGefunden,
      auswahl: auswahl.slice(),
      gesperrt: gesperrt,
      drehLaeuft: drehLaeuft,
      zoom: zoom,
      zoomMin: ZOOM_MIN,
      zoomMax: ZOOM_MAX,
      camDist: camDist,
      camDistBasis: camDistBasis,
      pinchAktiv: !!pinch,
      rotation: q.slice(),
      sichtbareSeiten: sichtbareSeiten(),
      bildQuelle: (bilderAktiv && bilderAktiv[0]) ? (bilderAktiv[0].currentSrc || bilderAktiv[0].src) : "",
      bilderGeladen: !!(bilderAktiv && bilderAktiv.length === MOTIVE),
      motiveImCache: Object.keys(motivCache),
      steine: steine.map(function (c) {
        return {
          id: c.id, ix: c.ix, iy: c.iy, iz: c.iz, cx: c.cx, cy: c.cy, cz: c.cz,
          motiv: c.motiv, entfernt: !!c.entfernt, anim: !!c.anim
        };
      })
    };
  }

  /* ------------------------------------------------------------ Initialisierung */
  function entferneRegelknopf() {
    if (!startEl) return;
    var knoepfe = startEl.querySelectorAll(".tg-regelknopf");
    for (var i = 0; i < knoepfe.length; i++) knoepfe[i].remove();
  }

  function init() {
    canvas = document.getElementById("canvas");
    buehne = document.getElementById("buehne");
    startEl = document.getElementById("start");
    gewonnenEl = document.getElementById("gewonnen");
    btnStart = document.getElementById("btnStart");
    btnNeu = document.getElementById("btnNeu");
    btnWinNeu = document.getElementById("btnWinNeu");
    btnWinStufe = document.getElementById("btnWinStufe");
    paareEl = document.getElementById("paare");
    steineEl = document.getElementById("steine");
    stufeChipEl = document.getElementById("stufeChip");
    levelChipEl = document.getElementById("levelChip");
    levelRasterEl = document.getElementById("levelRaster");
    levelStandEl = document.getElementById("levelStand");
    levelNameEl = document.getElementById("levelName");
    anzeigeEl = document.getElementById("anzeige");
    drehPadEl = document.getElementById("drehPad");
    zoomPadEl = document.getElementById("zoomPad");
    ladefehlerEl = document.getElementById("ladefehler");
    fehlerBannerEl = document.getElementById("fehlerBanner");
    feedbackEl = document.getElementById("feedback");
    bildLadeEl = document.getElementById("bildLade");
    gewonnenTextEl = document.getElementById("gewonnenText");
    gewonnenLevelEl = document.getElementById("gewonnenLevel");
    stilWahlEl = document.getElementById("stilWahl");

    fortschrittLaden();
    stufeLesen();
    stufenAktualisieren();
    levelRasterBauen();
    levelAusFortschritt();
    levelUiAktualisieren();
    startQ = startOrientierung();
    q = startQ.slice();

    if (window.TGStil) {
      stil = window.TGStil.hole();
      window.TGStil.startSteuerung(stilWahlEl);
      window.TGStil.beiWechsel(function (neu) {
        if (STILNAMEN.indexOf(neu) < 0 || neu === stil) return;
        stil = neu;
        ladeStil(stil);
      });
    }

    var glBereit = initGL();
    if (!glBereit) {
      zeigeFehler("Dieser Browser unterstützt die 3D-Darstellung (WebGL) nicht.");
      setzeStartKnopf();
    } else {
      anpassenGroesse();
      ladeStil(stil);
    }

    btnStart.addEventListener("click", function () {
      if (phase !== "start" || btnStart.disabled) return;
      beginneRunde();
    });
    btnNeu.addEventListener("click", function () {
      if (phase !== "spielt" || !fortschritt) return;
      fortschritt[stufeKey].aktuell = levelAktuell;
      fortschrittMerken();
      beginneRunde();
    });
    btnWinNeu.addEventListener("click", function () {
      if (phase === "gewonnen") {
        if (levelAktuell < NIVEAU) {
          levelAusFortschritt();
          beginneRunde();
        } else {
          zeigeStart();
        }
      } else {
        beginneRunde();
      }
    });
    btnWinStufe.addEventListener("click", function () { zeigeStart(); });

    var stufenKnoepfe = document.querySelectorAll("#stufen button");
    for (var i = 0; i < stufenKnoepfe.length; i++) {
      stufenKnoepfe[i].addEventListener("click", function (ev) {
        stufeWechseln(ev.currentTarget.dataset.stufe);
      });
    }

    var drehKnoepfe = drehPadEl.querySelectorAll("button[data-dir]");
    function drehKnopfAus(ev) {
      if (phase === "start" || phase === "laedt") return;
      wuerfelDrehen(ev.currentTarget.dataset.dir);
    }
    for (var j = 0; j < drehKnoepfe.length; j++) {
      /* Zeiger und Touch lösen sofort beim Drücken aus – auch dann, wenn ein
         Browser nach einer Wischgeste kein künstliches click mehr liefert. */
      drehKnoepfe[j].addEventListener("pointerdown", function (ev) {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        drehKnopfAus(ev);
      });
      drehKnoepfe[j].addEventListener("click", function (ev) {
        if (ev.detail !== 0) return;
        drehKnopfAus(ev);
      });
    }

    var zoomKnoepfe = zoomPadEl.querySelectorAll("button[data-zoom]");
    for (var zk = 0; zk < zoomKnoepfe.length; zk++) {
      zoomKnoepfe[zk].addEventListener("click", function (ev) {
        if (phase !== "spielt") return;
        zoomUm(ev.currentTarget.dataset.zoom === "rein" ? ZOOM_SCHRITT : 1 / ZOOM_SCHRITT);
      });
    }
    zoomKnopfStand();

    canvas.addEventListener("pointerdown", zeigerRunter);
    canvas.addEventListener("pointermove", zeigerBewegt);
    canvas.addEventListener("pointerup", zeigerHoch);
    canvas.addEventListener("pointercancel", zeigerAbbruch);
    canvas.addEventListener("wheel", zeigerRad, { passive: false });
    window.addEventListener("blur", function () { pinch = null; drag = null; zeiger = {}; });
    window.addEventListener("keydown", tastatur);
    window.addEventListener("resize", anpassenGroesse);
    window.addEventListener("orientationchange", function () { setTimeout(anpassenGroesse, 120); });
    if (window.ResizeObserver) {
      try { new ResizeObserver(anpassenGroesse).observe(buehne); } catch (e) { /* egal */ }
    }

    /* Die gemeinsame Spiel-Oberfläche hängt ihren Regelknopf erst beim
       DOMContentLoaded ein. Der gehört nicht auf diese Startseite. */
    setTimeout(entferneRegelknopf, 0);
    window.addEventListener("load", entferneRegelknopf);

    window.WuerfelMahjong = {
      zustand: zustand,
      neueRunde: function () {
        if (phase === "start") { if (!btnStart.disabled) beginneRunde(); }
        else beginneRunde();
      },
      zeigeStart: zeigeStart,
      wuerfelDrehen: wuerfelDrehen,
      steinPunkt: steinPunkt,
      steinSichtbar: steinSichtbar,
      waehleStein: function (id) {
        if (!steinById[id]) return false;
        waehleStein(steinById[id]);
        return true;
      },
      waehleStil: function (name) {
        if (STILNAMEN.indexOf(name) >= 0 && window.TGStil) window.TGStil.setze(name);
      },
      stufeWaehlen: function (key) {
        stufeWechseln(key);
      },
      levelWaehlen: function (nr) {
        return levelWaehlen(nr);
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
