/* 3D-Würfel-Mahjong – zentrale Leveldefinitionen.
   Jede Stufe nutzt ihren Würfelrahmen (3×3×3, 4×4×4, 5×5×5). Die Formen stehen
   als Vorlagen in VORLAGEN; weitere Level ergeben sich durch Anhängen einer
   weiteren Vorlage (gilt für alle Stufen) oder durch einen eigenen Eintrag in
   der Level-Liste einer Stufe. Alle Formen haben eine gerade Steinzahl. */
(function (global) {
  "use strict";

  var NIVEAU = 0, MOTIVE = 50;
  var STUFEN = {
    leicht: { n: 3, label: "3×3×3" },
    mittel: { n: 4, label: "4×4×4" },
    schwer: { n: 5, label: "5×5×5" }
  };

  /* ------------------------------------------------------------ Mengenhelfer */
  function key(x, y, z) { return x + "," + y + "," + z; }
  function neu() { return {}; }
  function setze(m, x, y, z, n) {
    if (x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n) m[key(x, y, z)] = [x, y, z];
    return m;
  }
  function loesche(m, x, y, z) { delete m[key(x, y, z)]; return m; }
  function kopie(m) {
    var o = neu(), ks = Object.keys(m);
    for (var i = 0; i < ks.length; i++) o[ks[i]] = m[ks[i]].slice();
    return o;
  }
  function sortiert(m) {
    var arr = [], ks = Object.keys(m);
    for (var i = 0; i < ks.length; i++) arr.push(m[ks[i]]);
    arr.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; });
    return arr;
  }
  function bereich(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }
  function mitte(n) { return [Math.floor((n - 1) / 2), Math.floor(n / 2)]; }
  function mitteListe(n, extra) {
    var m = mitte(n), e = extra || 0;
    return bereich(Math.max(0, m[0] - e), Math.min(n - 1, m[1] + e));
  }
  function quader(m, n, x0, x1, y0, y1, z0, z1) {
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) setze(m, x, y, z, n);
    return m;
  }
  function alleZellen(n) { return quader(neu(), n, 0, n - 1, 0, n - 1, 0, n - 1); }
  function schale(n) {
    var m = neu();
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z < n; z++) {
      if (x === 0 || y === 0 || z === 0 || x === n - 1 || y === n - 1 || z === n - 1) setze(m, x, y, z, n);
    }
    return m;
  }
  function eckenOben(n) { var m = neu(), a = [0, n - 1]; for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) setze(m, a[i], a[j], n - 1, n); return m; }
  function eckenAlle(n) { var m = neu(), a = [0, n - 1]; for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) setze(m, a[i], a[j], a[k], n); return m; }
  function loescheAlle(ziel, weg) { var ks = Object.keys(weg); for (var i = 0; i < ks.length; i++) { var c = weg[ks[i]]; loesche(ziel, c[0], c[1], c[2]); } return ziel; }

  function verbunden(m, n) {
    var ks = Object.keys(m);
    if (ks.length <= 1) return true;
    var start = ks[0], gesehen = {}, stapel = [start];
    gesehen[start] = true;
    var rich = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    while (stapel.length) {
      var k = stapel.pop(), t = m[k];
      for (var r = 0; r < 6; r++) {
        var nk = key(t[0] + rich[r][0], t[1] + rich[r][1], t[2] + rich[r][2]);
        if (m[nk] && !gesehen[nk]) { gesehen[nk] = true; stapel.push(nk); }
      }
    }
    return Object.keys(gesehen).length === ks.length;
  }

  /* Ungerade Formen verlieren genau einen Randstein (keine Bruchstelle). */
  function begradigen(m, n) {
    var ks = Object.keys(m);
    if (ks.length % 2 === 0) return m;
    var kandidaten = [];
    for (var i = 0; i < ks.length; i++) {
      var c = m[ks[i]], grad = 0;
      var rich = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (var r = 0; r < 6; r++) if (m[key(c[0] + rich[r][0], c[1] + rich[r][1], c[2] + rich[r][2])]) grad++;
      kandidaten.push({ k: ks[i], grad: grad, z: c[2], x: c[0], y: c[1] });
    }
    kandidaten.sort(function (a, b) { return a.grad - b.grad || b.z - a.z || a.x - b.x || a.y - b.y; });
    for (var j = 0; j < kandidaten.length; j++) {
      var probe = kopie(m);
      delete probe[kandidaten[j].k];
      if (verbunden(probe, n)) return probe;
    }
    return m;
  }

  /* ------------------------------------------------------------ Formen */
  function formFenster(n, seiten) {
    var m = schale(n), mitt = mitteListe(n, 0);
    for (var s = 0; s < seiten.length; s++) {
      var a = seiten[s][0], vz = seiten[s][1] === "+";
      for (var i = 0; i < mitt.length; i++) for (var j = 0; j < mitt.length; j++) {
        var u = mitt[i], v = mitt[j], w = vz ? n - 1 : 0;
        if (a === "x") loesche(m, w, u, v);
        else if (a === "y") loesche(m, u, w, v);
        else loesche(m, u, v, w);
      }
    }
    return m;
  }
  function formDurchgang(n, achsen) {
    var m = alleZellen(n), mitt = mitteListe(n, 0), a, i, j, t;
    if (n === 3) {
      /* Im 3×3×3-Würfel liegt jede Mittelachse auf der Schale; damit die
         Durchgänge nicht mit den Hohlwürfel-Fenstern zusammenfallen, laufen
         sie hier als offene Kanäle durch die untere Fläche. */
      for (a = 0; a < achsen.length; a++) {
        if (achsen[a] === "x") { for (t = 0; t < n; t++) loesche(m, t, 1, 0); }
        else if (achsen[a] === "y") { for (t = 0; t < n; t++) loesche(m, 1, t, 0); }
        else { for (t = 0; t < n; t++) loesche(m, 0, 1, t); }
      }
      return m;
    }
    if (n === 4) {
      /* Im 4×4×4-Würfel würde ein 2×2-Mitteltunnel genau die leere Mitte der
         Schale freilegen. Darum laufen hier versetzte 1×1-Gänge durch den
         vollen Würfel; sie kreuzen sich nicht. */
      if (achsen.indexOf("x") >= 0) for (t = 0; t < n; t++) loesche(m, t, 1, 1);
      if (achsen.indexOf("y") >= 0) for (t = 0; t < n; t++) loesche(m, 1, t, 2);
      if (achsen.indexOf("z") >= 0) for (t = 0; t < n; t++) loesche(m, 2, 2, t);
      return m;
    }
    for (a = 0; a < achsen.length; a++) {
      for (i = 0; i < mitt.length; i++) for (j = 0; j < mitt.length; j++) {
        for (t = 0; t < n; t++) {
          if (achsen[a] === "x") loesche(m, t, mitt[i], mitt[j]);
          else if (achsen[a] === "y") loesche(m, mitt[i], t, mitt[j]);
          else loesche(m, mitt[i], mitt[j], t);
        }
      }
    }
    return m;
  }
  function formKreuzRohre(n) { /* drei volle Mittelrohre */ return formDurchgangKomplement(n); }
  function formKreuzEbenen(n) {
    /* Drei volle Mittelebenen: ein breites, kräftiges 3D-Kreuz. */
    var m = neu(), mitt = mitteListe(n, 0), im = {};
    for (var i = 0; i < mitt.length; i++) im[mitt[i]] = true;
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z < n; z++) {
      if (im[x] || im[y] || im[z]) setze(m, x, y, z, n);
    }
    return m;
  }
  function formDurchgangKomplement(n) {
    /* Zellen, in denen mindestens zwei Koordinaten im Mittelbereich liegen. */
    var m = neu(), mitt = mitteListe(n, 0), im = {};
    for (var i = 0; i < mitt.length; i++) im[mitt[i]] = true;
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z < n; z++) {
      var c = (im[x] ? 1 : 0) + (im[y] ? 1 : 0) + (im[z] ? 1 : 0);
      if (c >= 2) setze(m, x, y, z, n);
    }
    return m;
  }
  function formTreppe(n, breit, doppelt) {
    var m = neu();
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z < n; z++) {
      if (!breit && y > n - 2) continue;
      if (doppelt) { if (x + z <= n - 1 || y + z <= n - 1) setze(m, x, y, z, n); }
      else if (x + z <= n - 1) setze(m, x, y, z, n);
    }
    return m;
  }
  function formEckstufen(n) {
    var m = neu();
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z < n; z++) {
      if (x <= n - 1 - z && y <= n - 1 - z) setze(m, x, y, z, n);
    }
    return m;
  }
  function formPyramideMitte(n) {
    var m = neu();
    for (var z = 0; z < n; z++) {
      var a = z, b = n - 1 - z;
      if (a > b) break;
      quader(m, n, a, b, a, b, z, z);
    }
    return m;
  }
  function formPyramideVersetzt(n) {
    var m = neu();
    quader(m, n, 0, n - 1, 0, n - 1, 0, 0);
    quader(m, n, 0, n - 3, 0, n - 3, 1, 1);
    return m;
  }
  function formTurmSockel(n) {
    var m = basisGerade(n);
    quader(m, n, 0, 1, 0, 1, 1, n - 1);
    return m;
  }
  function formKreuzSaeule(n) {
    var m = neu(), mitt = mitteListe(n, 0), im = {};
    for (var i = 0; i < mitt.length; i++) im[mitt[i]] = true;
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) for (var z = 0; z <= n - 2; z++) {
      if (im[x] || im[y]) setze(m, x, y, z, n);
    }
    return m;
  }
  function formKreuzSockel(n) {
    var m = formKreuzRohre(n);
    for (var x = 0; x < n; x++) for (var y = 0; y <= 1; y++) setze(m, x, y, 0, n);
    return m;
  }
  function formVersatz(n, drei) {
    var m = neu();
    quader(m, n, 0, n - 1, 0, n - 2, 0, 0);
    quader(m, n, 0, n - 2, 1, n - 1, 1, 1);
    if (drei) quader(m, n, 1, n - 1, 0, n - 2, 2, 2);
    return m;
  }
  function basisGerade(n) {
    /* Einzelne, gerade große Sockelplatte (z = 0). */
    var m = quader(neu(), n, 0, n - 1, 0, n - 1, 0, 0);
    if (n % 2 === 1) { var mm = mitte(n)[0]; loesche(m, mm, mm, 0); }
    return m;
  }
  function formZwillingsTurm(n) {
    var m = basisGerade(n), tb = n >= 4 ? 2 : 1;
    quader(m, n, 0, tb - 1, 0, tb - 1, 1, n - 1);
    quader(m, n, n - tb, n - 1, n - tb, n - 1, 1, n - 1);
    return m;
  }
  function formVierTurm(n) {
    var m = basisGerade(n), a = [0, n - 1];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) quader(m, n, a[i], a[i], a[j], a[j], 1, n - 1);
    return m;
  }
  function formBrucke(n) {
    var m = basisGerade(n);
    quader(m, n, 0, 0, 0, 0, 1, n - 1);
    quader(m, n, n - 1, n - 1, 0, 0, 1, n - 1);
    quader(m, n, 1, n - 2, 0, 1, n - 1, n - 1);
    return m;
  }
  function formMeister(n) {
    var m = formFenster(n, ["z+", "z-"]);
    return loescheAlle(m, eckenOben(n));
  }
  function formKanten(n) {
    var m = schale(n), mitt = mitteListe(n, 0);
    for (var i = 0; i < mitt.length; i++) {
      loesche(m, mitt[i], 0, 0);
      loesche(m, mitt[i], n - 1, n - 1);
    }
    return m;
  }
  function formEckFlaeche(n) {
    var m = schale(n), a = [0, 1];
    for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) loesche(m, a[i], a[j], 0);
    return m;
  }
  function formTreppeAussparung(n) {
    var m = formTreppe(n, true, true);
    loesche(m, n - 1, 0, 0);
    loesche(m, n - 1, n - 1, 0);
    return m;
  }
  function formFehlendeEcke(n) {
    var m = alleZellen(n), a = [0, n - 1];
    if (n % 2 === 1) loesche(m, 0, 0, n - 1);
    else { loesche(m, 0, 0, 0); loesche(m, n - 1, n - 1, n - 1); }
    return m;
  }
  function formDreiEcken(n) {
    var m = alleZellen(n), a = [0, n - 1];
    loesche(m, 0, 0, n - 1); loesche(m, n - 1, 0, n - 1); loesche(m, 0, n - 1, n - 1);
    if (n % 2 === 0) loesche(m, n - 1, n - 1, n - 1);
    return m;
  }

  /* ------------------------------------------------------------ Vorlagen */
  /* Reihenfolge = allmählich steigender Umfang und zunehmende Formvielfalt. */
  var VORLAGEN = [
    { name: "Vollwürfel", form: "Vollständiger Würfel", bauen: function (n) { return schale(n); } },
    { name: "Fehlende Ecke", form: "Fehlende Ecken", bauen: formFehlendeEcke },
    { name: "Fehlende Ecken oben", form: "Fehlende Ecken", bauen: function (n) { return loescheAlle(schale(n), eckenOben(n)); } },
    { name: "Fehlende Ecken ringsum", form: "Fehlende Ecken", bauen: function (n) { return loescheAlle(schale(n), eckenAlle(n)); } },
    { name: "Mehrere fehlende Ecken", form: "Fehlende Ecken", bauen: formDreiEcken },
    { name: "Hohlwürfel, zwei Fenster", form: "Hohlwürfel", bauen: function (n) { return formFenster(n, ["z+", "z-"]); } },
    { name: "Hohlwürfel, vier Fenster", form: "Hohlwürfel", bauen: function (n) { return formFenster(n, ["x+", "x-", "y+", "y-"]); } },
    { name: "Hohlwürfel, sechs Fenster", form: "Hohlwürfel", bauen: function (n) { return formFenster(n, ["x+", "x-", "y+", "y-", "z+", "z-"]); } },
    { name: "Durchgang", form: "Würfel mit Durchgängen", bauen: function (n) { return formDurchgang(n, ["x"]); } },
    { name: "Zwei Durchgänge", form: "Würfel mit Durchgängen", bauen: function (n) { return formDurchgang(n, ["x", "y"]); } },
    { name: "Drei Durchgänge", form: "Würfel mit Durchgängen", bauen: function (n) { return formDurchgang(n, ["x", "y", "z"]); } },
    { name: "Kanten-Aussparungen", form: "Würfel mit Aussparungen", bauen: formKanten },
    { name: "Eck-Aussparung in der Fläche", form: "Würfel mit Aussparungen", bauen: formEckFlaeche },
    { name: "Treppenwürfel", form: "Treppenwürfel", bauen: function (n) { return formTreppe(n, true, false); } },
    { name: "Schmaler Treppenwürfel", form: "Treppenwürfel", bauen: function (n) { return formTreppe(n, false, false); } },
    { name: "Doppel-Treppenwürfel", form: "Treppenwürfel", bauen: function (n) { return formTreppe(n, true, true); } },
    { name: "Eckstufen", form: "Treppenwürfel", bauen: formEckstufen },
    { name: "Stufenpyramide", form: "Pyramide", bauen: formPyramideMitte },
    { name: "Versetzte Pyramide", form: "Pyramide", bauen: formPyramideVersetzt },
    { name: "Turm auf Sockel", form: "Turmformation", bauen: formTurmSockel },
    { name: "Kreuzsäule", form: "Kreuzform", bauen: formKreuzSaeule },
    { name: "Kreuz mit Sockel", form: "Kreuzform", bauen: formKreuzSockel },
    { name: "Kreuzkern", form: "Kreuzform", bauen: formKreuzEbenen },
    { name: "Versetzte Schichten", form: "Versetzte Schichten", bauen: function (n) { return formVersatz(n, false); } },
    { name: "Drei versetzte Schichten", form: "Versetzte Schichten", bauen: function (n) { return formVersatz(n, true); } },
    { name: "Zwillings-Türme", form: "Turmformation", bauen: formZwillingsTurm },
    { name: "Vier Türme", form: "Turmformation", bauen: formVierTurm },
    { name: "Treppe mit Aussparung", form: "Kombination", bauen: formTreppeAussparung },
    { name: "Türme mit Brücke", form: "Kombination", bauen: formBrucke },
    { name: "Hohlwürfel mit Fenstern und Eckenverlust", form: "Kombination", bauen: formMeister }
  ];

  function baueStufe(n) {
    var liste = [];
    for (var i = 0; i < VORLAGEN.length; i++) {
      var v = VORLAGEN[i];
      liste.push({ nr: i + 1, name: v.name, form: v.form, bauen: v.bauen });
    }
    return liste;
  }
  var LEVEL = { leicht: baueStufe(STUFEN.leicht.n), mittel: baueStufe(STUFEN.mittel.n), schwer: baueStufe(STUFEN.schwer.n) };
  /* Die Anzahl der Level folgt automatisch der Vorlagenliste. */
  NIVEAU = LEVEL.leicht.length;

  /* ------------------------------------------------------------ Prüfung der Formen */
  function zellen(stufe, levelNr) {
    var s = STUFEN[stufe];
    if (!s) return null;
    var def = LEVEL[stufe][levelNr - 1];
    if (!def) return null;
    var roh = def.bauen(s.n);
    if (Object.keys(roh).length % 2 === 1) roh = begradigen(roh, s.n);
    var arr = sortiert(roh);
    return arr;
  }
  function formName(stufe, levelNr) {
    var def = LEVEL[stufe] && LEVEL[stufe][levelNr - 1];
    return def ? def.name : "";
  }
  function formArt(stufe, levelNr) {
    var def = LEVEL[stufe] && LEVEL[stufe][levelNr - 1];
    return def ? def.form : "";
  }

  /* ------------------------------------------------------------ Freilegung & Verteilung */
  /* Ein Stein ist frei, wenn mindestens eine der sechs Achsen bis zum Rand
     vollständig leer ist. Dann ist er durch Drehen sichtbar und anklickbar. */
  function istFrei(rest, x, y, z, n) {
    var i;
    for (i = x + 1; i < n; i++) if (rest[key(i, y, z)]) break;
    if (i === n) return true;
    for (i = x - 1; i >= 0; i--) if (rest[key(i, y, z)]) break;
    if (i < 0) return true;
    for (i = y + 1; i < n; i++) if (rest[key(x, i, z)]) break;
    if (i === n) return true;
    for (i = y - 1; i >= 0; i--) if (rest[key(x, i, z)]) break;
    if (i < 0) return true;
    for (i = z + 1; i < n; i++) if (rest[key(x, y, i)]) break;
    if (i === n) return true;
    for (i = z - 1; i >= 0; i--) if (rest[key(x, y, i)]) break;
    if (i < 0) return true;
    return false;
  }
  function mischen(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1)), t = arr[i];
      arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function motivListe(paare, rng) {
    var basis = [], i;
    for (i = 0; i < MOTIVE; i++) basis.push(i);
    mischen(basis, rng);
    var liste = [];
    if (paare <= MOTIVE) { for (i = 0; i < paare; i++) liste.push(basis[i]); return liste; }
    for (i = 0; i < MOTIVE; i++) liste.push(basis[i]);
    var rest = paare - MOTIVE;
    for (i = 0; i < rest; i++) liste.push(basis[Math.floor(rng() * MOTIVE)]);
    return liste;
  }
  /* Baut die Steine und entfernt Paare rückwärts: Jedes Paar wird nur aus
     Steinen gebildet, die zu diesem Zeitpunkt frei sind. Die Reihenfolge ist
     damit eine garantierte Lösung; die Motive werden paarweise zugeordnet. */
  function verteilung(stufe, levelNr, rng) {
    rng = rng || Math.random;
    var s = STUFEN[stufe], z = zellen(stufe, levelNr);
    if (!s || !z) return null;
    var n = s.n, i;
    var steine = [];
    for (i = 0; i < z.length; i++) steine.push({ id: i, ix: z[i][0], iy: z[i][1], iz: z[i][2] });
    var rest = {};
    for (i = 0; i < steine.length; i++) rest[key(steine[i].ix, steine[i].iy, steine[i].iz)] = i;
    var paare = steine.length / 2;
    var motive = motivListe(paare, rng);
    var loesung = [], idMotiv = [];
    for (var schritt = 0; schritt < paare; schritt++) {
      var frei = [];
      for (var k in rest) if (rest.hasOwnProperty(k)) {
        var c = steine[rest[k]];
        if (istFrei(rest, c.ix, c.iy, c.iz, n)) frei.push(k);
      }
      if (frei.length < 2) return null;
      var i1 = Math.floor(rng() * frei.length);
      var ka = frei.splice(i1, 1)[0];
      var i2 = Math.floor(rng() * frei.length);
      var kb = frei.splice(i2, 1)[0];
      var a = rest[ka], b = rest[kb];
      delete rest[ka]; delete rest[kb];
      idMotiv[a] = motive[schritt]; idMotiv[b] = motive[schritt];
      loesung.push([a, b]);
    }
    for (i = 0; i < steine.length; i++) steine[i].motiv = idMotiv[i];
    return {
      stufe: stufe, level: levelNr, n: n, name: formName(stufe, levelNr), form: formArt(stufe, levelNr),
      steine: steine, loesung: loesung
    };
  }
  function pruefeFrei(rest, id, steine, n) {
    var c = steine[id];
    return istFrei(rest, c.ix, c.iy, c.iz, n);
  }

  var api = {
    NIVEAU: NIVEAU, MOTIVE: MOTIVE, STUFEN: STUFEN, LEVEL: LEVEL,
    zellen: zellen, formName: formName, formArt: formArt,
    verteilung: verteilung, istFrei: istFrei, pruefeFrei: pruefeFrei,
    _intern: { begradigen: begradigen, verbunden: verbunden, sortiert: sortiert, schluessel: key }
  };
  global.WuerfelMahjongLevels = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
