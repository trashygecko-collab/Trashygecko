/* TGWuerfel3D – räumliche Würfel für Brett- und Rollenspiele.
 *
 * Teil der gemeinsamen Würfelbibliothek (spiele/wuerfel/). W6-Flächen und
 * Farbwahl kommen weiter aus wuerfel.js (TGWuerfel); hier entstehen die
 * Körper: W4, W6, W8, W10, W12, W20, W100 (zwei W10), Fate (W6 mit + − leer).
 * Keine Spielregeln, keine Online-Verbindung. Alles läuft lokal im Browser.
 *
 *   TGWuerfel3D.typen                    Liste der Würfelarten
 *   TGWuerfel3D.wuerfeln(typ, {vorteil}) Ergebnis {wert, anzeige, ...}
 *   TGWuerfel3D.gesamt(liste, mod)       Summe aller Würfel + Modifikator
 *   TGWuerfel3D.notation(liste, mod, v)  kurzer Text wie "2W6 + 1W20 − 2"
 *   new TGWuerfel3D.Becher(canvas, {stil, klang})   zeigt und wirft die Würfel
 *     becher.zeigen(liste, {neu:true})   Würfel ruhig hinlegen
 *     becher.wirf(liste, {nur, kurz})    Promise; wirft alle freien (oder nur[i])
 *     becher.setzeStil(stil)             Klassisch / Mädchen / Buben
 *     becher.treffer(x, y)               Index des angetippten Würfels oder -1
 */
(function (global) {
  "use strict";
  var TGW = global.TGWuerfel || null;

  var FARBEN = {
    Elfenbein: ["#f5e8ca", "#231e1a"], Rose: ["#f29ab5", "#48132e"], Graphit: ["#353940", "#fffaf0"],
    Rubin: ["#b21e35", "#fff5dc"], Saphir: ["#22549b", "#fffaf0"], Smaragd: ["#13735c", "#fffae5"], Flieder: ["#bea2ed", "#301748"]
  };
  var STILE = {
    klassisch: { boden0: "#1d4b3e", boden1: "#08201a", rand: "#d9bc7c", akzent: "#e8cd8e", schatten: "#020c09", farbe: "Elfenbein" },
    maedchen: { boden0: "#ffe6f3", boden1: "#f3a9d3", rand: "#f0a9d3", akzent: "#8a4fff", schatten: "#7a1f52", farbe: "Rose" },
    buben: { boden0: "#262b33", boden1: "#0b0e12", rand: "#3a4049", akzent: "#e0242f", schatten: "#000000", farbe: "Graphit" }
  };

  /* ------------------------------------------------------------- Vektoren */
  function v(x, y, z) { return [x, y, z]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function skal(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function punkt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function kreuz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function laenge(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  function einheit(a) { var l = laenge(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

  /* ---------------------------------------------------------- Quaternionen */
  function qmul(a, b) {
    return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
      a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
      a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  }
  function qnorm(q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
  function qAchse(achse, winkel) { var a = einheit(achse), s = Math.sin(winkel / 2); return [Math.cos(winkel / 2), a[0] * s, a[1] * s, a[2] * s]; }
  function qMat(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    var xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
    return [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy),
      2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx),
      2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy)];
  }
  function qDreh(q, p) {
    var m = qMat(q);
    return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
      m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
      m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
  }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], bb = b;
    if (d < 0) { d = -d; bb = [-b[0], -b[1], -b[2], -b[3]]; }
    if (d > 0.9995) return qnorm([a[0] + (bb[0] - a[0]) * t, a[1] + (bb[1] - a[1]) * t, a[2] + (bb[2] - a[2]) * t, a[3] + (bb[3] - a[3]) * t]);
    var th = Math.acos(Math.max(-1, Math.min(1, d))), s = Math.sin(th);
    var wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [a[0] * wa + bb[0] * wb, a[1] * wa + bb[1] * wb, a[2] * wa + bb[2] * wb, a[3] * wa + bb[3] * wb];
  }
  function qVonZwei(a, b) {
    a = einheit(a); b = einheit(b);
    var d = punkt(a, b);
    if (d > 0.99999) return [1, 0, 0, 0];
    if (d < -0.9999) {
      var achse = kreuz(a, [1, 0, 0]);
      if (laenge(achse) < 1e-6) achse = kreuz(a, [0, 1, 0]);
      return qAchse(achse, Math.PI);
    }
    var c = kreuz(a, b);
    return qnorm([1 + d, c[0], c[1], c[2]]);
  }

  /* -------------------------------------------------------------- Formen */
  function normiere(eck) {
    var max = 0, i;
    for (i = 0; i < eck.length; i++) max = Math.max(max, laenge(eck[i]));
    for (i = 0; i < eck.length; i++) eck[i] = skal(eck[i], 1 / max);
    return eck;
  }
  function backeForm(eck, roh) {
    var flaechen = roh.map(function (r) {
      var idx = r.ecken.slice(), i;
      var mitte = [0, 0, 0];
      for (i = 0; i < idx.length; i++) mitte = add(mitte, eck[idx[i]]);
      mitte = skal(mitte, 1 / idx.length);
      var nx = 0, ny = 0, nz = 0;
      for (i = 0; i < idx.length; i++) {
        var a = eck[idx[i]], b = eck[idx[(i + 1) % idx.length]];
        nx += (a[1] - b[1]) * (a[2] + b[2]);
        ny += (a[2] - b[2]) * (a[0] + b[0]);
        nz += (a[0] - b[0]) * (a[1] + b[1]);
      }
      var norm = einheit([nx, ny, nz]);
      if (punkt(norm, mitte) < 0) norm = skal(norm, -1);
      var ref = Math.abs(norm[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
      var vv = einheit(sub(ref, skal(norm, punkt(ref, norm))));
      var uu = einheit(kreuz(vv, norm));
      var rad = 1e9;
      for (i = 0; i < idx.length; i++) {
        var p0 = eck[idx[i]], p1 = eck[idx[(i + 1) % idx.length]];
        var ab = sub(p1, p0), ac = sub(mitte, p0);
        var dd = laenge(kreuz(ab, ac)) / (laenge(ab) || 1);
        if (dd < rad) rad = dd;
      }
      var text = r.text == null ? "" : String(r.text);
      return { idx: idx, text: text, wert: r.wert == null ? 0 : r.wert, pips: r.pips || null,
        mitte: mitte, n: norm, u: uu, v: vv, r: rad, schrift: r.schrift || 1 };
    });
    return { eck: eck, flaechen: flaechen };
  }
  function flaechenAusRichtungen(eck, richtungen) {
    var roh = [];
    for (var d = 0; d < richtungen.length; d++) {
      var n = einheit(richtungen[d]), best = -1e9, i;
      for (i = 0; i < eck.length; i++) best = Math.max(best, punkt(eck[i], n));
      var idx = [];
      for (i = 0; i < eck.length; i++) if (punkt(eck[i], n) > best - 1e-4) idx.push(i);
      var ref = Math.abs(n[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0];
      var vv = einheit(sub(ref, skal(n, punkt(ref, n))));
      var uu = einheit(kreuz(vv, n));
      idx.sort(function (a, b) {
        var pa = eck[a], pb = eck[b];
        return Math.atan2(punkt(pa, vv), punkt(pa, uu)) - Math.atan2(punkt(pb, vv), punkt(pb, uu));
      });
      roh.push({ ecken: idx });
    }
    return roh;
  }
  var PIPS = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]
  };

  function baueW4() {
    var k = 1 / Math.sqrt(3);
    var eck = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(function (p) { return skal(p, k); });
    var roh = [];
    for (var i = 0; i < 4; i++) {
      var f = [];
      for (var j = 0; j < 4; j++) if (j !== i) f.push(j);
      roh.push({ ecken: f, text: String(i + 1), wert: i + 1 });
    }
    return backeForm(eck, roh);
  }
  function baueW6(texte) {
    var k = 1 / Math.sqrt(3);
    var rohEck = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    var eck = rohEck.map(function (p) { return skal(p, k); });
    var seiten = [
      { ecken: [1, 2, 6, 5], text: "1", wert: 1, pips: PIPS[1] },
      { ecken: [0, 4, 7, 3], text: "6", wert: 6, pips: PIPS[6] },
      { ecken: [3, 2, 6, 7], text: "2", wert: 2, pips: PIPS[2] },
      { ecken: [0, 1, 5, 4], text: "5", wert: 5, pips: PIPS[5] },
      { ecken: [4, 5, 6, 7], text: "3", wert: 3, pips: PIPS[3] },
      { ecken: [0, 1, 2, 3], text: "4", wert: 4, pips: PIPS[4] }
    ];
    if (texte) {
      for (var i = 0; i < 6; i++) {
        seiten[i] = { ecken: seiten[i].ecken, text: texte[i][0], wert: texte[i][1], pips: null, schrift: 1.5 };
      }
    }
    return backeForm(eck, seiten);
  }
  function baueW8() {
    var eck = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    var roh = [], nr = 1;
    var sx, sy, sz;
    for (sx = -1; sx <= 1; sx += 2) for (sy = -1; sy <= 1; sy += 2) for (sz = -1; sz <= 1; sz += 2) {
      roh.push({ ecken: [sx > 0 ? 0 : 1, sy > 0 ? 2 : 3, sz > 0 ? 4 : 5], text: String(nr), wert: nr });
      nr++;
    }
    return backeForm(eck, roh);
  }
  function w10Eck() {
    var r = 0.82, h = 0.40, c = 0.98, eck = [], k, w;
    for (k = 0; k < 5; k++) { w = k * 72 * Math.PI / 180; eck.push([r * Math.cos(w), h, r * Math.sin(w)]); }
    for (k = 0; k < 5; k++) { w = (k * 72 + 36) * Math.PI / 180; eck.push([r * Math.cos(w), -h, r * Math.sin(w)]); }
    eck.push([0, c, 0]); eck.push([0, -c, 0]);
    return normiere(eck);
  }
  function baueW10(texte) {
    var eck = w10Eck(), roh = [], k;
    for (k = 0; k < 5; k++) roh.push({ ecken: [10, k, 5 + k, (k + 1) % 5], text: texte[k], wert: k + 1 });
    for (k = 0; k < 5; k++) roh.push({ ecken: [11, 5 + k, (k + 1) % 5, 5 + ((k + 1) % 5)], text: texte[5 + k], wert: 6 + k });
    return backeForm(eck, roh);
  }
  function baueW12() {
    var p = (1 + Math.sqrt(5)) / 2, ip = 1 / p;
    var eck = [];
    var i, j, k;
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) for (k = -1; k <= 1; k += 2) eck.push([i, j, k]);
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
      eck.push([0, i * ip, j * p]); eck.push([i * ip, j * p, 0]); eck.push([i * p, 0, j * ip]);
    }
    normiere(eck);
    var richtungen = [];
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
      richtungen.push([i * p, j, 0]); richtungen.push([0, i * p, j]); richtungen.push([i, 0, j * p]);
    }
    var roh = flaechenAusRichtungen(eck, richtungen);
    roh.forEach(function (f, n) { f.text = String(n + 1); f.wert = n + 1; });
    return backeForm(eck, roh);
  }
  function baueW20() {
    var p = (1 + Math.sqrt(5)) / 2, ip = 1 / p;
    var eck = [];
    var i, j;
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
      eck.push([0, i, j * p]); eck.push([i, j * p, 0]); eck.push([i * p, 0, j]);
    }
    normiere(eck);
    var richtungen = [];
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) for (var k = -1; k <= 1; k += 2) richtungen.push([i, j, k]);
    for (i = -1; i <= 1; i += 2) for (j = -1; j <= 1; j += 2) {
      richtungen.push([i * p, j * ip, 0]); richtungen.push([0, i * p, j * ip]); richtungen.push([i * ip, 0, j * p]);
    }
    var roh = flaechenAusRichtungen(eck, richtungen);
    roh.forEach(function (f, n) { f.text = String(n + 1); f.wert = n + 1; });
    return backeForm(eck, roh);
  }

  var FORMEN = {
    w4: baueW4(),
    w6: baueW6(),
    w8: baueW8(),
    w10: baueW10(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]),
    w10z: baueW10(["00", "10", "20", "30", "40", "50", "60", "70", "80", "90"]),
    w10e: baueW10(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]),
    w12: baueW12(),
    w20: baueW20(),
    fate: baueW6([["+", 1], ["+", 1], ["−", -1], ["−", -1], ["", 0], ["", 0]])
  };
  var TYPEN = [
    { id: "w4", name: "W4", seiten: 4 }, { id: "w6", name: "W6", seiten: 6 }, { id: "w8", name: "W8", seiten: 8 },
    { id: "w10", name: "W10", seiten: 10 }, { id: "w12", name: "W12", seiten: 12 }, { id: "w20", name: "W20", seiten: 20 },
    { id: "w100", name: "W100", seiten: 100 }, { id: "fate", name: "Fate", seiten: 3 }
  ];
  function typDef(id) { for (var i = 0; i < TYPEN.length; i++) if (TYPEN[i].id === id) return TYPEN[i]; return null; }

  /* ------------------------------------------------------------ Ergebnisse */
  function wuerfeln(typId, opt) {
    opt = opt || {};
    var z = opt.zufall || Math.random;
    if (typId === "fate") {
      var f = FORMEN.fate.flaechen[Math.floor(z() * 6) % 6];
      return { typ: "fate", wert: f.wert, anzeige: f.text || "0", flaeche: f.text, gehalten: false };
    }
    if (typId === "w100") {
      var zehner = (Math.floor(z() * 10) % 10) * 10, einer = Math.floor(z() * 10) % 10;
      var w100 = zehner + einer; if (w100 === 0) w100 = 100;
      return { typ: "w100", wert: w100, zehner: zehner, einer: einer, anzeige: String(w100), flaeche: String(w100), gehalten: false };
    }
    var typ = typDef(typId);
    if (!typ) throw new TypeError("Unbekannte Würfelart: " + typId);
    var a = Math.floor(z() * typ.seiten) % typ.seiten + 1;
    if (typId === "w20" && (opt.vorteil === "vorteil" || opt.vorteil === "nachteil")) {
      var b = Math.floor(z() * typ.seiten) % typ.seiten + 1;
      var wert = opt.vorteil === "vorteil" ? Math.max(a, b) : Math.min(a, b);
      return { typ: "w20", wert: wert, werte: [a, b], anders: a === wert ? b : a, vorteil: opt.vorteil,
        anzeige: String(wert), flaeche: String(wert), gehalten: false };
    }
    return { typ: typId, wert: a, anzeige: String(a), flaeche: String(a), gehalten: false };
  }
  function gesamt(liste, mod) {
    var s = 0, i;
    for (i = 0; i < (liste || []).length; i++) s += Number(liste[i].wert) || 0;
    return s + (Number(mod) || 0);
  }
  function notation(liste, mod, vorteil) {
    var zahl = {}, i;
    for (i = 0; i < (liste || []).length; i++) zahl[liste[i].typ] = (zahl[liste[i].typ] || 0) + 1;
    var teile = [];
    for (i = 0; i < TYPEN.length; i++) {
      var id = TYPEN[i].id;
      if (zahl[id]) teile.push(zahl[id] + " " + TYPEN[i].name);
    }
    var text = teile.join(" + ") || "Leer";
    if (mod) text += mod > 0 ? " + " + mod : " − " + Math.abs(mod);
    if (vorteil === "vorteil") text += " (Vorteil)";
    if (vorteil === "nachteil") text += " (Nachteil)";
    return text;
  }
  /* ------------------------------------------------------------ Becher */
  function hexRgb(hex) {
    var s = String(hex || "").replace("#", "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return [parseInt(s.slice(0, 2), 16) || 0, parseInt(s.slice(2, 4), 16) || 0, parseInt(s.slice(4, 6), 16) || 0];
  }
  function farbPaar(name) { if (TGW && TGW.farben && TGW.farben[name]) return TGW.farben[name]; return FARBEN[name] || FARBEN.Elfenbein; }
  function stilFarbeName(stil) {
    if (TGW && typeof TGW.stilFarbe === "function") { try { return TGW.stilFarbe(stil); } catch (e) { /* Standard */ } }
    return (STILE[stil] || STILE.klassisch).farbe;
  }
  function findeFlaeche(formKey, text) {
    var f = FORMEN[formKey]; if (!f) return null;
    for (var i = 0; i < f.flaechen.length; i++) if (f.flaechen[i].text === String(text)) return f.flaechen[i];
    return f.flaechen[0];
  }
  var ZIEL_N = einheit([0, 0.86, 0.5]);
  function zielQ(formKey, text, yaw) {
    var f = findeFlaeche(formKey, text);
    return qmul(qAchse(ZIEL_N, yaw || 0), qVonZwei(f.n, ZIEL_N));
  }
  /* Ergebnisfläche nach vorn oben kippen und so um die Blickachse drehen,
     dass die Zahl aufrecht steht. */
  function zielQAusgerichtet(formKey, text, camU) {
    var f = findeFlaeche(formKey, text);
    var q0 = qVonZwei(f.n, ZIEL_N);
    var up0 = qDreh(q0, f.v);
    var ziel = camU || [0, 1, 0], best = 0, bd = -1e9;
    for (var k = 0; k < 12; k++) {
      var yaw = k * Math.PI / 6;
      var d = punkt(qDreh(qAchse(ZIEL_N, yaw), up0), ziel);
      if (d > bd) { bd = d; best = yaw; }
    }
    return qmul(qAchse(ZIEL_N, best), q0);
  }
  function physFuer(log, i) {
    var out = [];
    if (log.typ === "w100") {
      var zeh = Math.max(0, Math.min(90, parseInt(log.zehner, 10) || 0));
      out.push({ log: i, slot: 0, form: "w10z", text: zeh < 10 ? "0" + zeh : String(zeh), alpha: 1 });
      out.push({ log: i, slot: 1, form: "w10e", text: String(log.einer || 0), alpha: 1 });
    } else if (log.typ === "w20" && log.werte && log.werte.length === 2) {
      out.push({ log: i, slot: 0, form: "w20", text: String(log.wert), alpha: 1 });
      out.push({ log: i, slot: 1, form: "w20", text: String(log.anders == null ? log.wert : log.anders), alpha: 0.5 });
    } else if (log.typ === "fate") {
      out.push({ log: i, slot: 0, form: "fate", text: log.flaeche == null ? (log.anzeige === "0" ? "" : log.anzeige || "") : log.flaeche, alpha: 1 });
    } else {
      out.push({ log: i, slot: 0, form: log.typ, text: String(log.anzeige), alpha: 1 });
    }
    return out;
  }

  function Becher(canvas, opt) {
    opt = opt || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.stil = opt.stil || "klassisch";
    this.klang = typeof opt.klang === "function" ? opt.klang : null;
    this.schnell = !!opt.schnell;
    this.tw = 6.0; this.td = 3.8;
    this.s = 0.46; this.rk = this.s * 0.82;
    this.phys = [];
    canvas.tgBecher = this;
    this.anim = null;
    this.w = 0; this.h = 0;
    this.kamera = { neigung: 0.76, fov: 35 * Math.PI / 180, ziel: [0, 0.15, 0.1] };
    this.cam = null;
    this._treffer = [];
    this._letzterKlang = 0;
    var self = this;
    if (typeof ResizeObserver === "function") {
      try { this._ro = new ResizeObserver(function () { self.passeAn(); }); this._ro.observe(canvas); } catch (e) { /* egal */ }
    }
    this.passeAn();
  }

  Becher.prototype.passeAn = function () {
    var r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    this.w = pw; this.h = ph; this.dpr = dpr;
    this._kameraSetzen();
    this.zeichnen();
  };

  Becher.prototype._kameraSetzen = function () {
    var k = this.kamera, aspect = this.w / this.h, ziel = k.ziel, foc = 1 / Math.tan(k.fov / 2);
    var hw2 = this.tw / 2, hd2 = this.td / 2, hoehe = 0.95, ecken = [], i;
    for (i = 0; i < 8; i++) ecken.push([i & 1 ? hw2 : -hw2, i & 2 ? hoehe : 0, i & 4 ? hd2 : -hd2]);
    for (var versuch = 0; versuch < 100; versuch++) {
      var d = 2.2 + versuch * 0.12;
      var C = [0, ziel[1] + Math.sin(k.neigung) * d, ziel[2] + Math.cos(k.neigung) * d];
      var f = einheit(sub(ziel, C));
      var rr = einheit(kreuz(f, [0, 1, 0]));
      var uu = kreuz(rr, f), ok = true;
      for (i = 0; i < 8; i++) {
        var e = ecken[i], px = e[0] - C[0], py = e[1] - C[1], pz = e[2] - C[2];
        var xc = px * rr[0] + py * rr[1] + pz * rr[2], yc = px * uu[0] + py * uu[1] + pz * uu[2], zc = px * f[0] + py * f[1] + pz * f[2];
        if (zc < 0.2) { ok = false; break; }
        var nx = xc / zc * foc / aspect, ny = yc / zc * foc;
        if (Math.abs(nx) > 0.94 || ny > 0.93 || ny < -0.96) { ok = false; break; }
      }
      if (ok) { this.cam = { C: C, r: rr, u: uu, f: f, aspect: aspect, foc: foc }; break; }
    }
  };

  Becher.prototype._proj = function (p) {
    var c = this.cam;
    if (!c) return { x: 0, y: 0, z: 1 };
    var px = p[0] - c.C[0], py = p[1] - c.C[1], pz = p[2] - c.C[2];
    var xc = px * c.r[0] + py * c.r[1] + pz * c.r[2];
    var yc = px * c.u[0] + py * c.u[1] + pz * c.u[2];
    var zc = px * c.f[0] + py * c.f[1] + pz * c.f[2];
    if (zc < 0.08) zc = 0.08;
    return { x: (xc / zc * c.foc / c.aspect * 0.5 + 0.5) * this.w, y: (0.5 - yc / zc * c.foc * 0.5) * this.h, z: zc };
  };

  Becher.prototype._setzeMass = function (n) {
    var s = n <= 6 ? 0.56 : n <= 10 ? 0.50 : n <= 16 ? 0.44 : n <= 24 ? 0.38 : 0.32;
    this.s = s; this.rk = s * 0.82;
  };

  Becher.prototype._raster = function (n) {
    var r = this.rk, slots = [], i;
    var nutzB = Math.max(0.1, this.tw - 0.5 - 2 * r), nutzT = Math.max(0.1, this.td - 0.5 - 2 * r);
    var cols = Math.max(1, Math.ceil(Math.sqrt(n * (this.tw / this.td))));
    while (cols < n && Math.ceil(n / cols) * 2.02 * r > nutzT + 0.02) cols++;
    var rows = Math.max(1, Math.ceil(n / cols));
    var bw = cols > 1 ? nutzB / (cols - 1) : 0, bd = rows > 1 ? nutzT / (rows - 1) : 0;
    for (i = 0; i < n; i++) {
      var c = i % cols, rw = Math.floor(i / cols);
      var x = cols > 1 ? -nutzB / 2 + c * bw : 0;
      var z = rows > 1 ? -nutzT / 2 + rw * bd : 0;
      if (cols > 1) x += (i % 2 ? 1 : -1) * Math.min(0.06, bw * 0.08);
      if (rows > 1) z += (rw % 2 ? 1 : -1) * Math.min(0.06, bd * 0.08);
      slots.push([x, z]);
    }
    return slots;
  };

  Becher.prototype._ruheLayout = function (phys, nurFehlende) {
    var n = phys.length, i, r = this.rk, slots = this._raster(n);
    for (i = 0; i < n; i++) {
      var p = phys[i];
      if (nurFehlende && p.pos) continue;
      p.pos = [slots[i][0], r, slots[i][1]];
      p.vel = [0, 0, 0]; p.omega = [0, 0, 0]; p.ruhend = true;
      p.q = zielQAusgerichtet(p.form, p.text, this.cam ? this.cam.u : null);
    }
  };

  /* Liest die Würfel am Ende in ein sauberes, lesbares Raster: festgehaltene
     Würfel bleiben stehen, geworfene rücken auf den nächsten freien Platz. */
  Becher.prototype._endLayout = function (phys, werfen) {
    var n = phys.length, i, j, r = this.rk, slots = this._raster(n), frei = [], ziel = [];
    for (i = 0; i < slots.length; i++) frei.push(i);
    for (i = 0; i < n; i++) {
      if (werfen[phys[i].log]) continue;
      var p0 = phys[i].pos || [0, r, 0];
      ziel[i] = [p0[0], r, p0[2]];
      var nb = -1, nd = 1e9;
      for (j = 0; j < frei.length; j++) {
        var s0 = slots[frei[j]], dx0 = s0[0] - p0[0], dz0 = s0[1] - p0[2], d0 = dx0 * dx0 + dz0 * dz0;
        if (d0 < nd) { nd = d0; nb = j; }
      }
      if (nb >= 0) frei.splice(nb, 1);
    }
    for (i = 0; i < n; i++) {
      if (!werfen[phys[i].log]) continue;
      var p = phys[i], pp = p.pos || [0, r, 0], b = -1, bd = 1e9;
      for (j = 0; j < frei.length; j++) {
        var s = slots[frei[j]], dx = s[0] - pp[0], dz = s[1] - pp[2], d = dx * dx + dz * dz;
        if (d < bd) { bd = d; b = j; }
      }
      if (b < 0) { ziel[i] = [pp[0], r, pp[2]]; continue; }
      var sl = slots[frei.splice(b, 1)[0]];
      ziel[i] = [sl[0], r, sl[1]];
    }
    return ziel;
  };

  Becher.prototype._entspannen = function (phys) {
    var r = this.rk, limX = this.tw / 2 - r - 0.03, limZ = this.td / 2 - r - 0.03, i, j, k;
    for (k = 0; k < 50; k++) {
      for (i = 0; i < phys.length; i++) for (j = i + 1; j < phys.length; j++) {
        var a = phys[i], b = phys[j];
        var dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2];
        var d = Math.sqrt(dx * dx + dz * dz), min = 2 * r * 1.04;
        if (d >= min) continue;
        if (d < 1e-4) { dx = (Math.random() - 0.5) * 0.02; dz = (Math.random() - 0.5) * 0.02; d = Math.sqrt(dx * dx + dz * dz) || 0.02; }
        var schub = (min - d) / 2, ux = dx / d, uz = dz / d;
        a.pos[0] -= ux * schub; a.pos[2] -= uz * schub; b.pos[0] += ux * schub; b.pos[2] += uz * schub;
      }
      for (i = 0; i < phys.length; i++) {
        var p = phys[i];
        p.pos[0] = Math.max(-limX, Math.min(limX, p.pos[0]));
        p.pos[2] = Math.max(-limZ, Math.min(limZ, p.pos[2]));
        p.pos[1] = r;
      }
    }
  };

  Becher.prototype._wurfStart = function (p, kurz) {
    var ox = p.pos ? p.pos[0] : 0, oz = p.pos ? p.pos[2] : 0;
    if (kurz) {
      p.pos = [ox + (Math.random() - 0.5) * 0.35, 1.0 + Math.random() * 0.4, oz + (Math.random() - 0.5) * 0.35];
      p.vel = [(Math.random() - 0.5) * 1.4, -0.5 - Math.random() * 0.7, (Math.random() - 0.5) * 1.4];
    } else {
      p.pos = [-this.tw / 2 + 0.55 + Math.random() * 0.9, 1.25 + Math.random() * 0.8, -this.td / 2 + 0.5 + Math.random() * 0.8];
      p.vel = [1.2 + Math.random() * 2.2, -0.3 - Math.random() * 0.7, 0.8 + Math.random() * 1.9];
    }
    p.omega = [(Math.random() - 0.5) * 24, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 24];
    p.q = qnorm(qmul(qAchse([1, 0, 0], Math.random() * 6.28), qmul(qAchse([0, 1, 0], Math.random() * 6.28), qAchse([0, 0, 1], Math.random() * 6.28))));
    p.ruhend = false;
  };

  Becher.prototype._klang = function (staerke) {
    if (!this.klang) return;
    var jetzt = Date.now();
    if (jetzt - this._letzterKlang < 55) return;
    this._letzterKlang = jetzt;
    try { this.klang("klack", staerke); } catch (e) { /* egal */ }
  };

  Becher.prototype._schritt = function (phys, dt, t) {
    var r = this.rk, g = 9.5, hw = this.tw / 2 - r - 0.02, hd = this.td / 2 - r - 0.02, i, j;
    for (i = 0; i < phys.length; i++) {
      var p = phys[i];
      if (p.ruhend || p.gehalten) continue;
      p.vel[1] -= g * dt;
      p.pos[0] += p.vel[0] * dt; p.pos[1] += p.vel[1] * dt; p.pos[2] += p.vel[2] * dt;
      var dq = qmul([0, p.omega[0], p.omega[1], p.omega[2]], p.q);
      p.q = qnorm([p.q[0] + 0.5 * dt * dq[0], p.q[1] + 0.5 * dt * dq[1], p.q[2] + 0.5 * dt * dq[2], p.q[3] + 0.5 * dt * dq[3]]);
      var dl = Math.exp(-0.22 * dt), dw = Math.exp(-0.5 * dt);
      p.vel[0] *= dl; p.vel[2] *= dl; p.omega[0] *= dw; p.omega[1] *= dw; p.omega[2] *= dw;
      if (p.pos[1] <= r) {
        p.pos[1] = r;
        if (p.vel[1] < -0.35) { this._klang(Math.min(1, -p.vel[1] / 4)); p.vel[1] = -p.vel[1] * 0.42; }
        else if (p.vel[1] < 0) p.vel[1] = 0;
        var fl = Math.exp(-1.6 * dt);
        p.vel[0] *= fl; p.vel[2] *= fl;
        p.omega[0] += (p.vel[2] / r * 0.55 - p.omega[0]) * 0.10;
        p.omega[2] += (-p.vel[0] / r * 0.55 - p.omega[2]) * 0.10;
        p.omega[1] *= Math.exp(-1.2 * dt);
        var sp = Math.sqrt(p.vel[0] * p.vel[0] + p.vel[2] * p.vel[2]);
        var om = Math.sqrt(p.omega[0] * p.omega[0] + p.omega[1] * p.omega[1] + p.omega[2] * p.omega[2]);
        if (t > 0.55 && sp < 0.06 && om < 0.8) { p.vel = [0, 0, 0]; p.omega = [0, 0, 0]; p.ruhend = true; continue; }
      }
      if (p.pos[0] < -hw) { p.pos[0] = -hw; if (p.vel[0] < 0) { p.vel[0] = -p.vel[0] * 0.5; p.omega[2] += 1.5; } }
      if (p.pos[0] > hw) { p.pos[0] = hw; if (p.vel[0] > 0) { p.vel[0] = -p.vel[0] * 0.5; p.omega[2] -= 1.5; } }
      if (p.pos[2] < -hd) { p.pos[2] = -hd; if (p.vel[2] < 0) { p.vel[2] = -p.vel[2] * 0.5; p.omega[0] += 1.5; } }
      if (p.pos[2] > hd) { p.pos[2] = hd; if (p.vel[2] > 0) { p.vel[2] = -p.vel[2] * 0.5; p.omega[0] -= 1.5; } }
    }
    for (i = 0; i < phys.length; i++) for (j = i + 1; j < phys.length; j++) {
      var a = phys[i], b = phys[j];
      var dx = b.pos[0] - a.pos[0], dy = b.pos[1] - a.pos[1], dz = b.pos[2] - a.pos[2];
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz), min = 2 * r;
      if (d >= min || d < 1e-6) continue;
      var nx = dx / d, ny = dy / d, nz = dz / d, ov = min - d;
      var aFest = a.ruhend || a.gehalten, bFest = b.ruhend || b.gehalten;
      if (!aFest && !bFest) {
        a.pos[0] -= nx * ov / 2; a.pos[1] -= ny * ov / 2; a.pos[2] -= nz * ov / 2;
        b.pos[0] += nx * ov / 2; b.pos[1] += ny * ov / 2; b.pos[2] += nz * ov / 2;
      } else if (!aFest) { a.pos[0] -= nx * ov; a.pos[1] -= ny * ov; a.pos[2] -= nz * ov; }
      else if (!bFest) { b.pos[0] += nx * ov; b.pos[1] += ny * ov; b.pos[2] += nz * ov; }
      var rvx = b.vel[0] - a.vel[0], rvy = b.vel[1] - a.vel[1], rvz = b.vel[2] - a.vel[2];
      var vn = rvx * nx + rvy * ny + rvz * nz;
      if (vn < 0) {
        var imp = -(1 + 0.55) * vn / 2;
        if (!aFest) {
          a.vel[0] -= nx * imp; a.vel[1] -= ny * imp; a.vel[2] -= nz * imp;
          a.omega[0] += (Math.random() - 0.5) * 6 * Math.abs(vn); a.omega[1] += (Math.random() - 0.5) * 6 * Math.abs(vn); a.omega[2] += (Math.random() - 0.5) * 6 * Math.abs(vn);
        }
        if (!bFest) {
          b.vel[0] += nx * imp; b.vel[1] += ny * imp; b.vel[2] += nz * imp;
          b.omega[0] += (Math.random() - 0.5) * 6 * Math.abs(vn); b.omega[1] += (Math.random() - 0.5) * 6 * Math.abs(vn); b.omega[2] += (Math.random() - 0.5) * 6 * Math.abs(vn);
        }
        this._klang(Math.min(1, Math.abs(vn) / 3));
      }
    }
  };
  function textAuf(hex) {
    var c = hexRgb(hex), l = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    return l > 150 ? "#14201c" : "#ffffff";
  }

  Becher.prototype.zeichnen = function () {
    var ctx = this.ctx, w = this.w, h = this.h;
    if (!ctx || !w || !h) return;
    if (!this.cam) this._kameraSetzen();
    var stil = STILE[this.stil] || STILE.klassisch;
    var farbe = farbPaar(stilFarbeName(this.stil));
    var basis = hexRgb(farbe[0]), tinte = hexRgb(farbe[1]);
    var self = this, cam = this.cam, r = this.rk, i;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    /* Tischfläche */
    var eck = [[-this.tw / 2, 0, -this.td / 2], [this.tw / 2, 0, -this.td / 2], [this.tw / 2, 0, this.td / 2], [-this.tw / 2, 0, this.td / 2]].map(function (p) { return self._proj(p); });
    var minY = Math.min(eck[0].y, eck[1].y), maxY = Math.max(eck[2].y, eck[3].y);
    ctx.beginPath();
    ctx.moveTo(eck[0].x, eck[0].y);
    for (i = 1; i < 4; i++) ctx.lineTo(eck[i].x, eck[i].y);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, minY, 0, maxY);
    g.addColorStop(0, stil.boden0); g.addColorStop(1, stil.boden1);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(2, h * 0.008); ctx.lineJoin = "round"; ctx.strokeStyle = stil.rand; ctx.stroke();
    /* Schatten */
    var schatten = hexRgb(stil.schatten);
    for (i = 0; i < this.phys.length; i++) {
      var p = this.phys[i];
      var c = this._proj([p.pos[0], 0.004, p.pos[2]]);
      var ex = this._proj([p.pos[0] + r * 1.05, 0.004, p.pos[2]]);
      var ez = this._proj([p.pos[0], 0.004, p.pos[2] + r * 1.05]);
      var rx = Math.hypot(ex.x - c.x, ex.y - c.y), ry = Math.hypot(ez.x - c.x, ez.y - c.y);
      if (rx < 1 || ry < 1) continue;
      var hoehe = Math.max(0, p.pos[1] - r);
      ctx.globalAlpha = Math.max(0.07, 0.32 - hoehe * 0.12) * (p.alpha == null ? 1 : p.alpha);
      ctx.fillStyle = "rgb(" + schatten.join(",") + ")";
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* Flächen sammeln und nach Tiefe sortieren */
    var liste = [], L = einheit([-0.38, 0.82, 0.48]);
    for (i = 0; i < this.phys.length; i++) {
      var p2 = this.phys[i], form = FORMEN[p2.form];
      if (!form) continue;
      var M = qMat(p2.q);
      var mitteW = [p2.pos[0], p2.pos[1], p2.pos[2]];
      for (var fi = 0; fi < form.flaechen.length; fi++) {
        var f = form.flaechen[fi];
        var n = [M[0] * f.n[0] + M[1] * f.n[1] + M[2] * f.n[2], M[3] * f.n[0] + M[4] * f.n[1] + M[5] * f.n[2], M[6] * f.n[0] + M[7] * f.n[1] + M[8] * f.n[2]];
        var ms0 = this.s;
        var fc = add(mitteW, [M[0] * f.mitte[0] * ms0 + M[1] * f.mitte[1] * ms0 + M[2] * f.mitte[2] * ms0, M[3] * f.mitte[0] * ms0 + M[4] * f.mitte[1] * ms0 + M[5] * f.mitte[2] * ms0, M[6] * f.mitte[0] * ms0 + M[7] * f.mitte[1] * ms0 + M[8] * f.mitte[2] * ms0]);
        var blick = einheit(sub(cam.C, fc));
        if (punkt(n, blick) <= 0.015) continue;
        var pts = [], tiefe = 0;
        for (var k = 0; k < f.idx.length; k++) {
          var e0 = form.eck[f.idx[k]], sc = this.s;
          var w0 = [p2.pos[0] + (M[0] * e0[0] + M[1] * e0[1] + M[2] * e0[2]) * sc, p2.pos[1] + (M[3] * e0[0] + M[4] * e0[1] + M[5] * e0[2]) * sc, p2.pos[2] + (M[6] * e0[0] + M[7] * e0[1] + M[8] * e0[2]) * sc];
          var sp = this._proj(w0);
          pts.push(sp); tiefe += sp.z;
        }
        liste.push({ p: p2, f: f, M: M, fc: fc, pts: pts, tiefe: tiefe / f.idx.length, n: n });
      }
    }
    liste.sort(function (a, b) { return b.tiefe - a.tiefe; });
    var Hv = einheit([-0.22, 0.9, 0.72]);
    for (var li = 0; li < liste.length; li++) {
      var it = liste[li], p3 = it.p, f3 = it.f, alpha = p3.alpha == null ? 1 : p3.alpha;
      var diff = Math.max(0, punkt(it.n, L));
      var spec = Math.pow(Math.max(0, punkt(it.n, Hv)), 26) * 0.42;
      var hell = 0.40 + 0.66 * diff;
      var cr = Math.min(255, Math.round(basis[0] * hell + 255 * spec)), cg = Math.min(255, Math.round(basis[1] * hell + 255 * spec)), cb = Math.min(255, Math.round(basis[2] * hell + 255 * spec));
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(it.pts[0].x, it.pts[0].y);
      for (var q2 = 1; q2 < it.pts.length; q2++) ctx.lineTo(it.pts[q2].x, it.pts[q2].y);
      ctx.closePath();
      ctx.fillStyle = "rgb(" + cr + "," + cg + "," + cb + ")";
      ctx.fill();
      ctx.lineWidth = Math.max(0.8, w * 0.0011);
      ctx.strokeStyle = "rgba(" + tinte.join(",") + ",0.32)";
      ctx.lineJoin = "round";
      ctx.stroke();
      /* Zeichen in der Fläche */
      var ms = this._proj(it.fc);
      var mu = [it.M[0] * f3.u[0] + it.M[1] * f3.u[1] + it.M[2] * f3.u[2], it.M[3] * f3.u[0] + it.M[4] * f3.u[1] + it.M[5] * f3.u[2], it.M[6] * f3.u[0] + it.M[7] * f3.u[1] + it.M[8] * f3.u[2]];
      var mv = [it.M[0] * f3.v[0] + it.M[1] * f3.v[1] + it.M[2] * f3.v[2], it.M[3] * f3.v[0] + it.M[4] * f3.v[1] + it.M[5] * f3.v[2], it.M[6] * f3.v[0] + it.M[7] * f3.v[1] + it.M[8] * f3.v[2]];
      var cu = this._proj(add(it.fc, skal(mu, f3.r * 0.6 * this.s))), cv = this._proj(add(it.fc, skal(mv, f3.r * 0.6 * this.s)));
      var ax = (cu.x - ms.x) / 0.6, ay = (cu.y - ms.y) / 0.6;
      var bx = -(cv.x - ms.x) / 0.6, by = -(cv.y - ms.y) / 0.6;
      if (Math.abs(ax) + Math.abs(ay) + Math.abs(bx) + Math.abs(by) < 0.05) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; continue; }
      ctx.setTransform(ax, ay, bx, by, ms.x, ms.y);
      ctx.fillStyle = "rgb(" + tinte.join(",") + ")";
      if (f3.pips) {
        for (var pi = 0; pi < f3.pips.length; pi++) {
          var pp = f3.pips[pi];
          ctx.beginPath(); ctx.arc(pp[0] * 0.56, pp[1] * 0.56, 0.19, 0, Math.PI * 2); ctx.fill();
        }
      } else if (f3.text) {
        var schrift = (f3.text.length >= 2 ? 0.80 : 1.20) * f3.schrift;
        ctx.font = "700 " + schrift + "px Georgia, 'Times New Roman', serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(f3.text, 0, 0.02);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    }
    /* HALT-Schilder und Trefferliste */
    var treffer = [], fs = Math.max(9, h * 0.023);
    for (i = 0; i < this.phys.length; i++) {
      var p4 = this.phys[i];
      var mc = this._proj(p4.pos);
      var seite = this._proj([p4.pos[0] + this.s, p4.pos[1], p4.pos[2]]);
      var rad = Math.max(16, Math.hypot(seite.x - mc.x, seite.y - mc.y));
      treffer.push({ log: p4.log, x: mc.x, y: mc.y, r: rad * 1.1 });
      if (p4.gehalten) {
        var oben = this._proj([p4.pos[0], p4.pos[1] + this.s * 1.05, p4.pos[2]]);
        var txt = "HALT";
        ctx.font = "700 " + fs + "px system-ui, 'Segoe UI', sans-serif";
        var tw = ctx.measureText(txt).width + fs * 0.9, th = fs * 1.55;
        var bxp = Math.max(2, Math.min(w - tw - 2, oben.x - tw / 2)), byp = Math.max(2, oben.y - th - 2);
        ctx.fillStyle = stil.akzent;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bxp, byp, tw, th, th / 2); else ctx.rect(bxp, byp, tw, th);
        ctx.fill();
        ctx.fillStyle = textAuf(stil.akzent);
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, bxp + tw / 2, byp + th / 2 + 0.5);
      }
    }
    this._treffer = treffer;
  };
  Becher.prototype.zeigen = function (logisch) {
    var phys = [], i, s;
    for (i = 0; i < (logisch || []).length; i++) {
      var teile = physFuer(logisch[i], i);
      for (s = 0; s < teile.length; s++) { teile[s].gehalten = !!logisch[i].gehalten; phys.push(teile[s]); }
    }
    this._setzeMass(phys.length);
    this._ruheLayout(phys, false);
    this.phys = phys;
    this.zeichnen();
  };

  Becher.prototype.wirf = function (logisch, opt) {
    opt = opt || {};
    var self = this, nur = opt.nur || null, kurz = !!opt.kurz, werfen = {}, i, s;
    for (i = 0; i < logisch.length; i++) {
      if (!logisch[i].gehalten && (!nur || nur.indexOf(i) >= 0)) werfen[i] = true;
    }
    var alt = this.phys || [], phys = [];
    for (i = 0; i < logisch.length; i++) {
      var teile = physFuer(logisch[i], i);
      for (s = 0; s < teile.length; s++) {
        var p = teile[s], vor = null;
        for (var a = 0; a < alt.length; a++) if (alt[a].log === i && alt[a].slot === s) { vor = alt[a]; break; }
        p.gehalten = !!logisch[i].gehalten;
        p.ruhend = true; p.vel = [0, 0, 0]; p.omega = [0, 0, 0];
        if (vor) { p.pos = vor.pos.slice(); p.q = vor.q.slice(); }
        else p.pos = null;
        phys.push(p);
      }
    }
    this._setzeMass(phys.length);
    this.phys = phys;
    this._ruheLayout(phys, true);
    var schnell = this.schnell || opt.schnell || !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (schnell) {
      var zp = this._endLayout(phys, werfen);
      for (i = 0; i < phys.length; i++) {
        phys[i].pos = zp[i];
        phys[i].ruhend = true; phys[i].vel = [0, 0, 0]; phys[i].omega = [0, 0, 0];
        if (werfen[phys[i].log]) phys[i].q = zielQAusgerichtet(phys[i].form, phys[i].text, this.cam ? this.cam.u : null);
      }
      this.zeichnen();
      return Promise.resolve();
    }
    for (i = 0; i < phys.length; i++) if (werfen[phys[i].log]) this._wurfStart(phys[i], kurz);
    var dauer = kurz ? 1350 : 2150, simDauer = kurz ? 1000 : 1700;
    return new Promise(function (fertig) {
      var start = 0, simT = 0, dtFix = 1 / 120, aligniert = false, ziele = [];
      function alignieren() {
        aligniert = true; ziele = [];
        var zp2 = self._endLayout(phys, werfen);
        for (var k = 0; k < phys.length; k++) {
          var p = phys[k];
          p.vel = [0, 0, 0]; p.omega = [0, 0, 0];
          if (!werfen[p.log]) continue;
          var f = findeFlaeche(p.form, p.text), M = qMat(p.q);
          var nW = [M[0] * f.n[0] + M[1] * f.n[1] + M[2] * f.n[2], M[3] * f.n[0] + M[4] * f.n[1] + M[5] * f.n[2], M[6] * f.n[0] + M[7] * f.n[1] + M[8] * f.n[2]];
          ziele.push({ p: p, startQ: p.q.slice(), zielQ: zielQAusgerichtet(p.form, p.text, self.cam ? self.cam.u : null), startP: p.pos.slice(), zielP: zp2[k] });
        }
      }
      if (!global.requestAnimationFrame) {
        alignieren();
        for (var k0 = 0; k0 < ziele.length; k0++) { ziele[k0].p.q = ziele[k0].zielQ.slice(); ziele[k0].p.pos = ziele[k0].zielP.slice(); ziele[k0].p.ruhend = true; }
        self.zeichnen(); fertig(); return;
      }
      function fase(ts) {
        if (!start) start = ts;
        var t = (ts - start) / 1000, simEnde = simDauer / 1000, k;
        if (!aligniert) {
          var ziel = Math.min(simEnde, t);
          while (simT < ziel) { self._schritt(phys, dtFix, simT); simT += dtFix; }
          if (t >= simEnde) alignieren();
        }
        if (aligniert) {
          var aT = Math.max(0, Math.min(1, (t - simEnde) / Math.max(0.1, dauer / 1000 - simEnde)));
          var glatt = 1 - Math.pow(1 - aT, 2.2);
          for (k = 0; k < ziele.length; k++) {
            var z = ziele[k];
            z.p.q = qSlerp(z.startQ, z.zielQ, glatt);
            z.p.pos = [z.startP[0] + (z.zielP[0] - z.startP[0]) * glatt, z.startP[1] + (z.zielP[1] - z.startP[1]) * glatt, z.startP[2] + (z.zielP[2] - z.startP[2]) * glatt];
          }
        }
        self.zeichnen();
        if (t < dauer / 1000) { global.requestAnimationFrame(fase); return; }
        for (k = 0; k < ziele.length; k++) { ziele[k].p.q = ziele[k].zielQ.slice(); ziele[k].p.pos = ziele[k].zielP.slice(); ziele[k].p.ruhend = true; }
        self.zeichnen();
        fertig();
      }
      global.requestAnimationFrame(fase);
    });
  };

  Becher.prototype.setzeStil = function (stil) {
    this.stil = stil || "klassisch";
    this.zeichnen();
  };

  Becher.prototype.treffer = function (x, y) {
    var beste = -1, bd = 1e9, i;
    for (i = 0; i < this._treffer.length; i++) {
      var t = this._treffer[i], d = Math.hypot(t.x - x, t.y - y);
      if (d <= t.r && d < bd) { bd = d; beste = t.log; }
    }
    return beste;
  };
  var API = { typen: TYPEN.map(function (t) { return { id: t.id, name: t.name, seiten: t.seiten }; }),
    formen: FORMEN, stile: STILE, farben: FARBEN, wuerfeln: wuerfeln, gesamt: gesamt, notation: notation, Becher: Becher };
  global.TGWuerfel3D = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
