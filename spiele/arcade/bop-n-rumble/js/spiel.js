/* BOP 'N RUMBLE – Spiel
   Eigenständiger Beat'em-up-Nachbau für TrashyGecko. Die Regeln folgen der
   belegten C64-Vorlage: neun wählbare Bühnen, fünf Leben, Energiebalken,
   Herzen und Bomben vom Mantelzwerg, levelabhängiger Spezialmove, Restzeit
   als Punkte. Grafik und Sound sind komplett eigenständig. */
(function () {
  "use strict";

  var LEVEL = window.BopLevel;
  var GR = window.BopGrafik;
  var W = 960, H = 540, BODEN = GR.BODEN;
  var VERSION = "2.0.0";
  var ANZAHL = LEVEL.STUFEN.length;
  var SPEICHER_REKORD = "bopnrumble-rekorde";
  var SPEICHER_TON = "bopnrumble-ton";

  var startBildschirm = document.getElementById("startBildschirm");
  var spielBereich = document.getElementById("spielBereich");
  var buehne = document.getElementById("buehne");
  var startCanvas = document.getElementById("startFigur");
  var startCtx = startCanvas.getContext("2d");
  var canvas = document.getElementById("feld");
  var ctx = canvas.getContext("2d");
  var overlay = document.getElementById("overlay");
  var blatt = document.getElementById("blatt");
  var buehnenWahl = document.getElementById("buehnenWahl");
  var buehnenInfo = document.getElementById("buehnenInfo");
  var startKnopf = document.getElementById("startKnopf");
  var startStatus = document.getElementById("startStatus");
  var rekordListe = document.getElementById("rekordListe");
  var tonKnopf = document.getElementById("tonKnopf");
  var vollbildKnopf = document.getElementById("vollbildKnopf");
  var pauseKnopf = document.getElementById("pauseKnopf");
  var stopKnopf = document.getElementById("stopKnopf");
  var hudLevel = document.getElementById("hudLevel");
  var hudZeit = document.getElementById("hudZeit");
  var hudPunkte = document.getElementById("hudPunkte");
  var hudLeben = document.getElementById("hudLeben");
  var hudEnergie = document.getElementById("hudEnergie");
  var hudGegner = document.getElementById("hudGegner");
  var hudGegnerFuell = document.getElementById("hudGegnerFuell");
  var hudCombo = document.getElementById("hudCombo");
  var hudSpezial = document.getElementById("hudSpezial");
  var hudFortschritt = document.getElementById("hudFortschritt");
  var hudTuer = document.getElementById("hudTuer");

  var Tasten = { links: false, rechts: false, ducken: false, hoch: false };
  var TippWort = ["BOP!", "POW!", "ZONK!", "KLATSCH!", "WUMM!", "BÄMM!"];

  var S = {
    phase: "start",
    levelNr: 1,
    auswahl: 1,
    punkte: 0,
    leben: 5,
    waffen: 0,
    stufe: null,
    spieler: null,
    gegner: [],
    projekte: [],
    bomben: [],
    beute: [],
    partikel: [],
    texte: [],
    helfer: null,
    helferTimer: 12,
    kamera: 0,
    zeit: 100,
    t: 0,
    combo: 0,
    comboTimer: 0,
    hitstop: 0,
    shake: 0,
    blitz: 0,
    blitzFarbe: "#fff6dc",
    spezBanner: null,
    spielerBanner: null,
    bossIntro: null,
    ausgangOffen: false,
    lueckeT: 0,
    wellenIndex: 0,
    rekordGespeichert: false,
    endeGemeldet: false,
    hinweis: 0
  };

  function klemme(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function runde(n, d) { var p = Math.pow(10, d || 0); return Math.round(n * p) / p; }
  function leseTon() {
    try { return localStorage.getItem(SPEICHER_TON) !== "0"; } catch (e) { return true; }
  }

  /* ------------------------------------------------------------ Grafikstil
     Die Wahl trifft der Spieler auf der Startseite über die zentrale
     Auswahl aus ../../stil.js (html[data-stil], localStorage "tg-stil").
     Der Connector kann sie über start({ stil }) vorgeben. */
  var STIL_LISTE = ["klassisch", "maedchen", "buben"];
  var STIL_SEITENFARBE = { klassisch: "#071113", maedchen: "#eb7bc0", buben: "#04070b" };

  function stilAktuell() {
    var s = document.documentElement.dataset.stil;
    return s === "maedchen" || s === "buben" ? s : "klassisch";
  }

  /* Übernimmt den Stil aus html[data-stil] in Zeichnung und Tabfarbe. */
  function stilUebernehmen() {
    var wert = stilAktuell();
    if (GR.stilSetzen) GR.stilSetzen(wert);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", STIL_SEITENFARBE[wert] || STIL_SEITENFARBE.klassisch);
    return wert;
  }

  /* Setzt den Stil direkt, ohne die persönliche Wahl zu speichern. */
  function stilSetzen(wert) {
    if (typeof wert !== "string") return null;
    if (wert === "normal") wert = "klassisch";
    if (STIL_LISTE.indexOf(wert) < 0) return null;
    document.documentElement.dataset.stil = wert;
    document.documentElement.style.colorScheme = wert === "buben" ? "dark" : "light";
    return stilUebernehmen();
  }

  function alleTastenLos() {
    Tasten.links = Tasten.rechts = Tasten.ducken = Tasten.hoch = false;
  }

  /* Setzt alles zurück, was nur zu einer laufenden Bühne gehört. */
  function leereSzene() {
    alleTastenLos();
    S.spieler = null;
    S.gegner = [];
    S.projekte = [];
    S.bomben = [];
    S.beute = [];
    S.partikel = [];
    S.texte = [];
    S.helfer = null;
    S.helferTimer = 0;
    S.kamera = 0;
    S.ausgangOffen = false;
    S.wellenIndex = 0;
    S.combo = 0;
    S.comboTimer = 0;
    S.hitstop = 0;
    S.shake = 0;
    S.blitz = 0;
    S.blitzFarbe = "#fff6dc";
    S.spezBanner = null;
    S.spielerBanner = null;
    S.bossIntro = null;
    S.hinweis = 0;
    S.lueckeT = 0;
  }

  /* ------------------------------------------------------------------ Ton */
  var Ton = (function () {
    var aktx = null, master = null, timer = null, step = 0, nextT = 0, rauschPuffer = null;
    var tempo = 126, schrittDauer = 60 / 126 / 4;
    var an = true;

    function init() {
      if (aktx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        aktx = new AC();
        master = aktx.createGain();
        master.gain.value = an ? 0.22 : 0;
        master.connect(aktx.destination);
      } catch (e) { aktx = null; }
    }

    function sicherStart() {
      init();
      if (aktx && aktx.state === "suspended") {
        try { aktx.resume(); } catch (e) { /* ohne Ton weiter */ }
      }
    }

    function setzeAn(wert) {
      an = !!wert;
      try { localStorage.setItem(SPEICHER_TON, an ? "1" : "0"); } catch (e) { /* egal */ }
      if (master && aktx) {
        try { master.gain.setTargetAtTime(an ? 0.22 : 0, aktx.currentTime, 0.02); } catch (e) { master.gain.value = an ? 0.22 : 0; }
      }
      if (!an) stopMusik();
      else if (S.phase === "spiel" || S.phase === "intro") startMusik();
      aktualisiereTonKnopf();
    }

    function blip(freq, dauer, art, laut, ziel) {
      if (!an || !aktx || !master) return;
      var t = aktx.currentTime;
      var o = aktx.createOscillator();
      var g = aktx.createGain();
      o.type = art === "sine" ? "sine" : "triangle";
      o.frequency.setValueAtTime(freq, t);
      if (ziel) o.frequency.exponentialRampToValueAtTime(Math.max(30, ziel), t + dauer);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, laut || 0.05), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + dauer + 0.03);
    }

    function rausch(dauer, laut, freq) {
      if (!an || !aktx || !master) return;
      if (!rauschPuffer) {
        var len = Math.floor(aktx.sampleRate * 0.6);
        rauschPuffer = aktx.createBuffer(1, len, aktx.sampleRate);
        var daten = rauschPuffer.getChannelData(0);
        for (var i = 0; i < len; i++) daten[i] = Math.random() * 2 - 1;
      }
      var t = aktx.currentTime;
      var q = aktx.createBufferSource();
      q.buffer = rauschPuffer;
      var f = aktx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = freq || 1200;
      var g = aktx.createGain();
      g.gain.setValueAtTime(laut || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      q.connect(f);
      f.connect(g);
      g.connect(master);
      q.start(t);
      q.stop(t + dauer + 0.02);
    }

    function spieleGegnerKlang(typ, phase) {
      var tab = (typeof GEGNER_KLANG !== "undefined" && GEGNER_KLANG) ? GEGNER_KLANG[typ] : null;
      var folge = tab && tab[phase];
      if (!folge) {
        if (phase === "treffer") { blip(200, 0.08, "square", 0.07, 110); rausch(0.05, 0.07, 1500); }
        return;
      }
      for (var i = 0; i < folge.length; i++) {
        (function (st) {
          var verz = Math.round((st[0] || 0) * 1000);
          if (st[1] === "r") setTimeout(function () { rausch(st[2], st[3], st[4]); }, verz);
          else setTimeout(function () { blip(st[1], st[2], st[3], st[4], st[5]); }, verz);
        })(folge[i]);
      }
    }

    function effekt(name, arg) {
      if (!an) return;
      sicherStart();
      if (!aktx) return;
      if (name === "gegnerVor" || name === "gegnerHaupt" || name === "gegnerNach" || name === "gegnerTreffer") {
        spieleGegnerKlang(arg, name === "gegnerVor" ? "vor" : name === "gegnerHaupt" ? "haupt" : name === "gegnerNach" ? "nach" : "treffer");
        return;
      }
      switch (name) {
        case "schlag":
          rausch(0.06, 0.16, 1400); blip(130, 0.08, "sine", 0.12, 70); break;
        case "tritt":
          rausch(0.1, 0.18, 900); blip(90, 0.15, "triangle", 0.16, 48); break;
        case "treffer":
          blip(190, 0.09, "square", 0.1, 90); rausch(0.06, 0.08, 1800); break;
        case "ko":
          blip(240, 0.24, "sawtooth", 0.09, 55); rausch(0.18, 0.12, 700); break;
        case "sprung":
          blip(320, 0.13, "square", 0.045, 680); break;
        case "herz":
          blip(660, 0.09, "triangle", 0.08, 760);
          setTimeout(function () { blip(990, 0.12, "triangle", 0.07, 1120); }, 95); break;
        case "muenze":
          blip(880, 0.06, "square", 0.05); setTimeout(function () { blip(1320, 0.1, "square", 0.05); }, 60); break;
        case "bombe":
          rausch(0.45, 0.3, 420); blip(70, 0.4, "sine", 0.2, 35); break;
        case "zisch":
          rausch(0.22, 0.12, 2600); break;
        case "defuse":
          blip(520, 0.05, "square", 0.06); setTimeout(function () { blip(1240, 0.12, "square", 0.06); }, 70); break;
        case "spezial":
          blip(180, 0.3, "sawtooth", 0.12, 620); rausch(0.24, 0.14, 1200); break;
        case "menu":
          blip(440, 0.05, "square", 0.04, 520); break;
        case "sieg":
          [523, 659, 784, 1047].forEach(function (f, i) {
            setTimeout(function () { blip(f, 0.18, "triangle", 0.07); }, i * 110);
          }); break;
        case "gameover":
          [392, 330, 262, 196].forEach(function (f, i) {
            setTimeout(function () { blip(f, 0.26, "sawtooth", 0.06, f * 0.8); }, i * 170);
          }); break;
        case "maedchen":
          blip(440, 0.14, "triangle", 0.06, 300); break;
        case "zeit":
          blip(880, 0.06, "square", 0.05); break;
        case "block":
          blip(900, 0.08, "triangle", 0.07, 1250); rausch(0.06, 0.07, 2400); break;
        case "konter":
          blip(700, 0.06, "square", 0.07, 1300); setTimeout(function () { blip(300, 0.12, "square", 0.06, 900); }, 55); break;
        case "ausweichen":
          rausch(0.12, 0.06, 3200); break;
        case "wut":
          rausch(0.3, 0.18, 700); blip(140, 0.3, "sawtooth", 0.1, 60); break;
        default: break;
      }
    }

    function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

    var bass = [45, 45, 52, 45, 48, 48, 55, 48, 50, 50, 57, 50, 48, 48, 55, 48];
    var lead = [
      69, null, 72, 76, null, 74, 72, null,
      69, null, 72, 74, 76, null, 74, 72,
      67, null, 71, 74, null, 72, 71, null,
      69, null, 72, 76, 79, null, 76, 74
    ];

    function spieleSchritt(nr, zeit) {
      if (!an || !aktx) return;
      var trans = (S.levelNr - 1) * 2;
      if (nr % 8 === 0) {
        var kick = aktx.createOscillator();
        var kg = aktx.createGain();
        kick.type = "sine";
        kick.frequency.setValueAtTime(105, zeit);
        kick.frequency.exponentialRampToValueAtTime(42, zeit + 0.12);
        kg.gain.setValueAtTime(0.11, zeit);
        kg.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.18);
        kick.connect(kg); kg.connect(master);
        kick.start(zeit); kick.stop(zeit + 0.2);
      }
      if (nr % 4 === 0) {
        var b = bass[(nr / 4) % 16] + trans;
        var bo = aktx.createOscillator();
        var bg = aktx.createGain();
        bo.type = "triangle";
        bo.frequency.setValueAtTime(freq(b), zeit);
        bg.gain.setValueAtTime(0.0001, zeit);
        bg.gain.exponentialRampToValueAtTime(0.055, zeit + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.22);
        bo.connect(bg); bg.connect(master);
        bo.start(zeit); bo.stop(zeit + 0.24);
      }
      var n = lead[nr % 32];
      if (n !== null) {
        var lo = aktx.createOscillator();
        var lg = aktx.createGain();
        lo.type = "square";
        lo.frequency.setValueAtTime(freq(n + trans), zeit);
        lg.gain.setValueAtTime(0.0001, zeit);
        lg.gain.exponentialRampToValueAtTime(0.026, zeit + 0.015);
        lg.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.17);
        lo.connect(lg); lg.connect(master);
        lo.start(zeit); lo.stop(zeit + 0.19);
      }
      if (nr % 2 === 0) {
        var h = aktx.createOscillator();
        var hg = aktx.createGain();
        h.type = "square";
        h.frequency.setValueAtTime(6400, zeit);
        hg.gain.setValueAtTime(0.008, zeit);
        hg.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.035);
        h.connect(hg); hg.connect(master);
        h.start(zeit); h.stop(zeit + 0.04);
      }
    }

    function tick() {
      if (!an || !aktx || !timer) return;
      while (nextT < aktx.currentTime + 0.2) {
        spieleSchritt(step, nextT);
        step = (step + 1) % 32;
        nextT += schrittDauer;
      }
    }

    function startMusik() {
      if (!an) return;
      sicherStart();
      if (!aktx) return;
      stopMusik();
      step = 0;
      nextT = aktx.currentTime + 0.08;
      timer = setInterval(tick, 30);
    }

    function stopMusik() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    return {
      sicherStart: sicherStart,
      setzeAn: setzeAn,
      istAn: function () { return an; },
      effekt: effekt,
      startMusik: startMusik,
      stopMusik: stopMusik
    };
  })();

  function aktualisiereTonKnopf() {
    if (!tonKnopf) return;
    var an = Ton.istAn();
    tonKnopf.textContent = an ? "Ton an" : "Ton aus";
    tonKnopf.setAttribute("aria-pressed", an ? "true" : "false");
  }

  /* ------------------------------------------------------------- Rekorde */
  function leseRekorde() {
    try {
      var r = JSON.parse(localStorage.getItem(SPEICHER_REKORD) || "[]");
      if (!Array.isArray(r)) return [];
      return r.filter(function (e) {
        return e && typeof e.p === "number" && isFinite(e.p) && e.p >= 0 &&
          typeof e.l === "number" && isFinite(e.l) && e.l >= 1 && e.l <= ANZAHL &&
          e.l === Math.floor(e.l);
      }).map(function (e) {
        return { p: Math.round(e.p), l: e.l, d: typeof e.d === "string" ? e.d : "" };
      }).sort(function (a, b) { return b.p - a.p; });
    } catch (e) { return []; }
  }

  function speichereRekord() {
    if (S.rekordGespeichert) return;
    S.rekordGespeichert = true;
    try {
      var liste = leseRekorde();
      liste.push({ p: S.punkte, l: S.levelNr, d: new Date().toISOString().slice(0, 10) });
      liste.sort(function (a, b) { return b.p - a.p; });
      localStorage.setItem(SPEICHER_REKORD, JSON.stringify(liste.slice(0, 8)));
    } catch (e) { /* ohne Speicher bleibt die Anzeige leer */ }
  }

  function zeigeRekorde() {
    if (!rekordListe) return;
    var liste = leseRekorde();
    rekordListe.innerHTML = "";
    if (!liste.length) {
      var leer = document.createElement("li");
      var leerspan = document.createElement("span");
      leer.className = "rekord-leer";
      leerspan.textContent = "Noch kein Eintrag – die Straße wartet.";
      leer.appendChild(leerspan);
      rekordListe.appendChild(leer);
      return;
    }
    var fragment = document.createDocumentFragment();
    liste.slice(0, 5).forEach(function (r, i) {
      var li = document.createElement("li");
      var span = document.createElement("span");
      var punkte = document.createElement("b");
      span.textContent = (i + 1) + ". Bühne " + r.l;
      punkte.textContent = String(r.p);
      li.appendChild(span);
      li.appendChild(punkte);
      fragment.appendChild(li);
    });
    rekordListe.appendChild(fragment);
  }

  /* -------------------------------------------------------------- Auswahl */
  function schwierigkeit(nr) {
    return nr <= 3 ? "leicht" : nr <= 6 ? "mittel" : "hart";
  }

  function waehleBuehne(nr) {
    nr = parseInt(nr, 10) || 1;
    S.auswahl = klemme(nr, 1, ANZAHL);
    var st = LEVEL.stufe(S.auswahl);
    var knoepfe = buehnenWahl.querySelectorAll(".buehne-knopf");
    for (var i = 0; i < knoepfe.length; i++) {
      var an = parseInt(knoepfe[i].dataset.nr, 10) === S.auswahl;
      knoepfe[i].classList.toggle("aktiv", an);
      knoepfe[i].setAttribute("aria-pressed", an ? "true" : "false");
    }
    if (buehnenInfo) {
      buehnenInfo.innerHTML = "<b>" + st.name + "</b> · " + st.ort + "<br>" + st.text +
        '<br><span class="move-name">' + st.spezial.name + "</span> · ↑ + Leertaste · " +
        "<b>" + st.zeit + " s</b>";
    }
    if (startKnopf) startKnopf.innerHTML = "Bühne " + st.nr + " starten <span>5 Leben</span>";
    if (startStatus) startStatus.textContent = st.name + " · " + st.spezial.name;
  }

  function baueBuehnenWahl() {
    buehnenWahl.innerHTML = "";
    LEVEL.STUFEN.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "buehne-knopf";
      b.dataset.nr = st.nr;
      b.innerHTML =
        '<span class="buehne-nr">' + st.nr + "</span>" +
        '<span class="buehne-name">' + st.name + "</span>" +
        '<span class="buehne-move">' + st.spezial.name + "</span>" +
        '<span class="buehne-punkte">' + "●".repeat(Math.min(3, 1 + Math.floor((st.nr - 1) / 3))) + "</span>";
      b.addEventListener("click", function () {
        Ton.sicherStart();
        Ton.effekt("menu");
        waehleBuehne(st.nr);
      });
      buehnenWahl.appendChild(b);
    });
    waehleBuehne(1);
  }

  /* --------------------------------------------------------------- Aufbau */
  function neuerSpieler() {
    return {
      x: 150, y: 0, vy: 0, facing: 1, hp: 100, maxHp: 100, lauf: 0,
      zustand: "idle", zustandT: 0, angriff: null, ducken: false,
      unverwundbar: 0, spezialCd: 0, spezialGlut: 0,
      schlagNr: 0, trittNr: 0, trefferT: 0, trefferArt: "normal", duckW: 0
    };
  }

  function neueBuehne(grund) {
    var st = LEVEL.stufe(S.levelNr);
    S.stufe = st;
    leereSzene();
    S.spieler = neuerSpieler();
    S.helferTimer = 11 + Math.random() * 4;
    S.zeit = st.zeit;
    S.phase = "intro";

    if (grund === "zeit") {
      overlayInhalt(
        '<p class="mini">Zeit um</p><h2>Die Straße war schneller.</h2>' +
        "<p>Noch <b>" + S.leben + "</b> Leben. Die Bühne beginnt von vorn – Punkte und eingesammelte Waffen bleiben.</p>" +
        '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="los">Nochmal</button>' +
        '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
      );
    } else {
      overlayInhalt(
        '<p class="mini">Bühne ' + st.nr + " von " + ANZAHL + "</p>" +
        "<h2>" + st.name + "</h2>" +
        "<p>" + st.text + "</p>" +
        '<div class="zug-tabelle">' +
        '<div class="zug-zeile"><b>Jab</b><span>Leertaste</span><span class="gold">schnell, kurz</span></div>' +
        '<div class="zug-zeile"><b>Tritt</b><span>K</span><span class="gold">weiter, härter</span></div>' +
        '<div class="zug-zeile"><b>' + st.spezial.name + '</b><span>↑ + Leertaste</span><span class="gold">' + st.spezial.name + "</span></div>" +
        "</div>" +
        '<p class="hinweis">Herzen vom Mantelzwerg füllen die Energie. Bomben (ab Bühne 4) mit ↓ + Leertaste entschärfen – nicht anfassen. Am Ende zählt die Restzeit.</p>' +
        '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="los">Los geht\u2019s</button>' +
        '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
      );
    }
    overlay.hidden = false;
    hudAktualisieren();
    Ton.startMusik();
    setTimeout(function () { if (canvas.focus) canvas.focus({ preventScroll: true }); }, 30);
  }

  function startePartie(nr) {
    if (S.phase === "spiel" || S.phase === "intro" || S.phase === "pause") return false;
    nr = parseInt(nr, 10) || 1;
    if (nr < 1 || nr > ANZAHL) return false;
    Ton.sicherStart();
    stilUebernehmen();
    S.levelNr = nr;
    S.auswahl = nr;
    S.punkte = 0;
    S.leben = 5;
    S.waffen = 0;
    S.rekordGespeichert = false;
    S.endeGemeldet = false;
    document.body.classList.add("spielt");
    startBildschirm.hidden = true;
    spielBereich.hidden = false;
    window.scrollTo(0, 0);
    neueBuehne("start");
    return true;
  }

  function los() {
    if (S.phase !== "intro") return;
    S.phase = "spiel";
    overlay.hidden = true;
    S.spieler.unverwundbar = 1;
    alleTastenLos();
    if (canvas.focus) canvas.focus({ preventScroll: true });
  }

  function zurAuswahl() {
    S.phase = "start";
    leereSzene();
    S.stufe = null;
    S.zeit = 0;
    Ton.stopMusik();
    overlay.hidden = true;
    spielBereich.hidden = true;
    startBildschirm.hidden = false;
    document.body.classList.remove("spielt");
    window.scrollTo(0, 0);
    zeigeRekorde();
    waehleBuehne(S.auswahl);
  }

  function pause() {
    if (S.phase !== "spiel") return false;
    S.phase = "pause";
    Ton.stopMusik();
    overlayInhalt(
      '<p class="mini">Pause</p><h2>Durchschnaufen.</h2>' +
      "<p>Die Straße wartet. Energie " + Math.round(S.spieler.hp) + " von 100, noch " + S.leben + " Leben.</p>" +
      '<div class="zug-tabelle">' +
      '<div class="zug-zeile"><b>Laufen</b><span>← → / A D</span></div>' +
      '<div class="zug-zeile"><b>Springen / Ducken</b><span>↑ ↓ / W S</span></div>' +
      '<div class="zug-zeile"><b>Jab / Tritt</b><span>Leertaste / K</span></div>' +
      '<div class="zug-zeile"><b>' + S.stufe.spezial.name + '</b><span>↑ + Leertaste</span></div>' +
      "</div>" +
      '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="weiter">Weiterspielen</button>' +
      '<button type="button" class="knopf knopf--zweit" data-tat="neu">Bühne neu</button>' +
      '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
    );
    overlay.hidden = false;
    feuere("bopnrumble:pausiert", { tick: Math.round(S.t * 60) });
    return true;
  }

  function weiter() {
    if (S.phase !== "pause") return false;
    S.phase = "spiel";
    overlay.hidden = true;
    Ton.startMusik();
    feuere("bopnrumble:weiter", { tick: Math.round(S.t * 60) });
    if (canvas.focus) canvas.focus({ preventScroll: true });
    return true;
  }

  function overlayInhalt(html) {
    blatt.innerHTML = html;
  }

  /* ------------------------------------------------------------- Kämpfen */
  function serie() {
    return Math.min(5, 1 + Math.floor(S.combo / 3));
  }

  /* Eigene Trefferwerte für Angriffe aus der Duckhaltung: etwas kürzere
     Reichweite, flachere Trefferzone. */
  var GEDUCKTE_ANGRIFFE = {
    schlag: { reichweite: 54, hoehe: 62 },
    tritt: { reichweite: 78, hoehe: 62 }
  };

  function starteAngriff(art) {
    if (S.phase !== "spiel" || !S.spieler) return false;
    var p = S.spieler;
    if (p.angriff) return false;
    var geduckt = (art === "schlag" || art === "tritt") && p.y >= 0 && (p.ducken || Tasten.ducken);
    if (art === "spezial") {
      if (p.spezialCd > 0) return false;
      if (p.y < 0) {
        /* ↑ + Leertaste: der Sprung wird zum Spezialmove */
        if (p.zustandT > 0.3 || p.vy > 220) return false;
        p.y = 0;
        p.vy = 0;
      }
    }
    if (art === "schlag" && p.ducken && bombeEntschaerfen()) return true;

    var dauer = art === "schlag" ? 0.24 : art === "tritt" ? 0.4 : 0.62;
    var schlag = art === "schlag" ? 0.07 : art === "tritt" ? 0.16 : 0.2;
    var variante = 0;
    if (art === "schlag") {
      p.schlagNr = (p.schlagNr || 0) + 1;
      variante = p.schlagNr % 2;
    } else if (art === "tritt") {
      p.trittNr = (p.trittNr || 0) + 1;
      variante = p.trittNr % 2;
    }
    var gd = geduckt ? GEDUCKTE_ANGRIFFE[art] : null;
    p.angriff = {
      art: art, t: 0, dauer: dauer, schlag: schlag, getroffen: false,
      geduckt: geduckt,
      reichweite: gd ? gd.reichweite : art === "schlag" ? 60 : art === "tritt" ? 84 : 0,
      hoehe: gd ? gd.hoehe : 100,
      radius: art === "spezial" ? S.stufe.spezial.radius : 0,
      variante: variante
    };
    p.zustand = art;
    p.zustandT = 0;
    p.ducken = geduckt;
    p.x += p.facing * (art === "tritt" ? 7 : art === "spezial" ? 4 : 3);
    if (art === "spezial") {
      p.spezialCd = 4;
      p.spezialGlut = 0.55;
      var stilP = GR.spezialStil ? GR.spezialStil(S.levelNr) : { farbe: "#ffd34a" };
      var fP = stilP.farbe || "#ffd34a";
      S.spielerBanner = { name: S.stufe.spezial.name, farbe: fP, spieler: true, y: H - 38, t: 0, dauer: 0.95 };
      S.blitz = Math.max(S.blitz, 0.09);
      S.blitzFarbe = fP;
      S.hitstop = Math.max(S.hitstop, 0.035);
      S.shake = Math.max(S.shake, 4);
      partikel(p.x, BODEN - 56, fP, 1, "ring", 0, { radius: S.stufe.spezial.radius * 0.7, leben: 0.3, max: 0.3, groesse: 12, leuchten: true });
      partikel(p.x, BODEN - 56, fP, 10, "streifen", 340, { leuchten: true, laenge: 14 });
      Ton.effekt("spezial");
    } else if (art === "tritt") {
      Ton.effekt("tritt");
    } else {
      Ton.effekt("schlag");
    }
    return true;
  }

  function zieleInReichweite(a) {
    var p = S.spieler;
    var fuss = BODEN + p.y;
    var aOben = fuss - (a.hoehe || 100);
    var aUnten = fuss - 6;
    var liste = [];
    for (var i = 0; i < S.gegner.length; i++) {
      var e = S.gegner[i];
      if (e.entfernt || e.tot) continue;
      var dx = e.x - p.x;
      if (a.art === "spezial") {
        if (Math.abs(dx) > a.radius + e.breite * 0.5) continue;
      } else {
        var vorne = p.x + p.facing * 10;
        var hinten = p.x + p.facing * (12 + a.reichweite);
        var minX = Math.min(vorne, hinten) - e.breite * 0.4;
        var maxX = Math.max(vorne, hinten) + e.breite * 0.4;
        if (e.x < minX || e.x > maxX) continue;
      }
      var eOben = BODEN - e.hoehe;
      var eUnten = BODEN;
      if (aUnten < eOben || aOben > eUnten) continue;
      liste.push(e);
    }
    liste.sort(function (a1, b1) { return Math.abs(a1.x - p.x) - Math.abs(b1.x - p.x); });
    return liste;
  }

  function trefferPruefen() {
    var p = S.spieler;
    var a = p.angriff;
    if (!a || a.getroffen) return;
    a.getroffen = true;
    var ziele = zieleInReichweite(a);
    if (a.art === "spezial") {
      var stil = GR.spezialStil ? GR.spezialStil(S.levelNr) : null;
      S.blitz = Math.max(S.blitz, (stil && stil.blitz) || 0.16);
      S.blitzFarbe = (stil && stil.blitzFarbe) || "#fff6dc";
      S.shake = Math.max(S.shake, (stil && stil.shake) || 15);
      spezialFunken(p, ziele, a);
      for (var i = 0; i < ziele.length; i++) treffeGegner(ziele[i], a);
    } else {
      var max = a.art === "tritt" ? 2 : 1;
      for (var j = 0; j < ziele.length && j < max; j++) treffeGegner(ziele[j], a);
    }
  }

  function treffeGegner(e, a) {
    var p = S.spieler;
    if (e.entfernt || e.tot) return;

    if (e.typ === "maedchen") {
      if (e.weint) return;
      starteMaedchenHeul(e);
      return;
    }

    if (e.iFrames > 0 && a.art !== "spezial") {
      zeigeText("AUSGEWICHEN", e.x, BODEN - e.hoehe - 26, "#9fe8ff", 18);
      return;
    }

    var grund = a.art === "schlag" ? 9 : a.art === "tritt" ? 15 : S.stufe.spezial.schaden;
    var mult = serie();
    var schaden = grund * (1 + (mult - 1) * 0.09);

    var ki = e.ki || {};
    var blockChance = e.blockCd > 0 || e.spezAktiv ? 0 : (ki.block || 0);
    if (a.art === "spezial") blockChance *= 0.5;
    if (blockChance > 0 && e.hurtT <= 0 && Math.random() < blockChance) {
      var blockschaden = schaden * (e.wut ? 0.15 : 0.22);
      e.hp -= blockschaden;
      e.blockT = 0.34;
      e.blockCd = 1.1 + Math.random() * 1.0;
      e.hurtT = 0.06;
      zeigeText("BLOCK!", e.x, BODEN - e.hoehe - 26, "#bfe9ff", 22);
      feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "block" });
      partikel(e.x + p.facing * -18, BODEN - e.hoehe * 0.55, "#bfe9ff", 8, "stern", 240, { leuchten: true });
      Ton.effekt("block");
      S.hitstop = Math.max(S.hitstop, 0.03);
      S.shake = Math.max(S.shake, 3);
      if (e.hp <= 0) {
        besiege(e);
      } else if (ki.konter && Math.random() < 0.7) {
        e.zustand = "ausholen";
        e.zustandT = 0;
        e.ausholen = e.ausholenBasis * 0.55;
        e.erholen = e.erholenBasis;
        e.comboLeft = 0;
        e.comboIdx = 0;
        e.konterFlag = true;
        e.cd = 0;
        zeigeText("KONTER!", e.x, BODEN - e.hoehe - 48, "#ffe14a", 20);
        Ton.effekt("konter");
        feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "konter" });
      }
      return;
    }

    var inSpez = e.spezAktiv;
    var comboNeu = S.combo + 1;
    e.hp -= schaden;
    e.hurtArt = a.art;
    if (inSpez && !e.boss) {
      e.spezAktiv = false;
      e.spezPhase = null;
      e.spezQ = 0;
    }
    /* Wucht: Spezial und jeder dritte Serientreffer reißen Gegner vom Boden,
       Tritte und Serientreffer bringen sie ins Taumeln. Bosse bleiben standfest. */
    var fliegt = !e.boss && (a.art === "spezial" || (a.art === "tritt" && comboNeu % 3 === 0));
    var taumelt = !e.boss && !fliegt && (a.art === "tritt" || comboNeu % 4 === 0);
    var hurtDauer = a.art === "spezial" ? 0.4 : a.art === "tritt" ? 0.3 : 0.24;
    e.hurtT = inSpez && e.boss ? 0.12 : hurtDauer;
    e.comboLeft = 0;
    e.comboIdx = 0;
    e.ausholen = e.ausholenBasis || e.ausholen;
    e.erholen = e.erholenBasis || e.erholen;
    var stoss = a.art === "spezial" ? 46 : a.art === "tritt" ? 24 : 12;
    if (inSpez && e.boss) stoss *= 0.4;
    e.x = klemme(e.x + p.facing * stoss, 30, S.stufe.laenge - 40);
    e.kbV = (p.facing || 1) * (inSpez && e.boss ? 60 : a.art === "spezial" ? 300 : a.art === "tritt" ? 190 : 95);
    if (fliegt) {
      e.zustand = "flug";
      e.zustandT = 0;
      e.flugT = 0;
      e.flugY = -1;
      e.flugVy = -300 - Math.random() * 40;
    } else if (taumelt) {
      e.zustand = "taumel";
      e.zustandT = 0;
      e.taumelT = 0.5;
    } else if (!(inSpez && e.boss)) {
      e.zustand = "hurt";
      e.zustandT = 0;
    }

    if (ki.wutSchwelle && !e.wut && e.hp > 0 && e.hp <= e.maxHp * ki.wutSchwelle) {
      e.wut = true;
      zeigeText("ANZUG ZERREISST!", e.x, BODEN - e.hoehe - 54, "#ff9a6a", 24);
      partikel(e.x, BODEN - e.hoehe * 0.5, "#ffb45e", 18, "splitter", 340, { leuchten: true });
      Ton.effekt("wut");
      feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "wut" });
      S.shake = Math.max(S.shake, 8);
    }
    S.combo++;
    S.comboTimer = 2.6;
    S.punkte += Math.round(6 * mult);
    S.hitstop = Math.max(S.hitstop, a.art === "spezial" ? 0.13 : a.art === "tritt" ? 0.075 : 0.05);
    S.shake = Math.max(S.shake, a.art === "spezial" ? 16 : a.art === "tritt" ? 9 : 5);
    partikel(e.x, BODEN - e.hoehe * 0.55, "#fff3c0", 1, "ring", 0, { radius: a.art === "spezial" ? 46 : 26, leben: 0.22, max: 0.22, groesse: 8, leuchten: true });
    partikel(e.x, BODEN - 8, "#c9b89c", a.art === "spezial" ? 8 : 4, "rauch", 150, { groesse: 5, grav: -20 });

    var wort = TippWort[Math.floor(Math.random() * TippWort.length)];
    zeigeText(wort, e.x, BODEN - e.hoehe - 26, "#ffe28a", a.art === "spezial" ? 34 : 24);
    var funkenFarbe = a.art === "spezial" ? (GR.spezialStil ? GR.spezialStil(S.levelNr).farbe : "#ffd34a") : "#ffd34a";
    var funkenFarbe2 = a.art === "spezial" ? (GR.spezialStil ? GR.spezialStil(S.levelNr).farbe2 : "#ffffff") : "#ffffff";
    partikel(e.x, BODEN - e.hoehe * 0.55, funkenFarbe, a.art === "tritt" ? 16 : 10, "stern", 260, { leuchten: true });
    partikel(e.x, BODEN - e.hoehe * 0.4, funkenFarbe2, a.art === "spezial" ? 18 : 7, a.art === "spezial" ? "streifen" : "punkt", 220, { leuchten: true, laenge: 9 + Math.random() * 6 });

    if (e.hp <= 0) {
      besiege(e);
    } else {
      Ton.effekt("treffer");
    }
  }

  function besiege(e) {
    e.hp = 0;
    e.tot = true;
    e.totT = 0;
    e.zustand = "ko";
    var mult = serie();
    var punkte = Math.round(e.punkte * mult);
    S.punkte += punkte;
    zeigeText("+" + punkte, e.x, BODEN - e.hoehe - 42, "#8fd0a8", 20);
    partikel(e.x, BODEN - e.hoehe * 0.5, "#e8cd8e", 14, "stern", 320);
    S.shake = Math.max(S.shake, e.boss ? 20 : 7);
    Ton.effekt("ko");
    if (e.boss) {
      S.blitz = 0.22;
      zeigeText("BOSSIERT!", e.x, BODEN - e.hoehe - 70, "#ffd34a", 40);
    }
    if (!e.boss && Math.random() < 0.34) {
      var art = e.typ === "oma" ? "handtasche" : e.typ === "zwerg" ? "flasche" : "knueppel";
      S.beute.push({ x: e.x, y: -20, vy: -170, art: art, gelandet: false, t: 0 });
    }
  }

  function schadeSpieler(n, quelle, opt) {
    if (S.phase !== "spiel" || !S.spieler) return;
    var p = S.spieler;
    if (p.unverwundbar > 0) return;
    opt = opt || {};
    p.hp -= n;
    p.unverwundbar = opt.iframes != null ? opt.iframes : 1;
    p.trefferT = 0.34;
    p.trefferArt = opt.reaktion || "normal";
    if (opt.stoss) p.x = klemme(p.x + opt.stoss, 42, S.stufe.laenge - 52);
    if (opt.flug) {
      p.angriff = null;
      p.y = -1;
      p.vy = Math.min(-260, opt.flug);
      p.zustand = "springen";
      p.zustandT = 0;
    } else if (Math.abs(opt.stoss || 0) > 170) {
      p.angriff = null;
    }
    S.combo = 0;
    S.comboTimer = 0;
    S.shake = Math.max(S.shake, opt.shake || 9);
    Ton.effekt("treffer");
    zeigeText(opt.text || ("-" + Math.round(n)), p.x, BODEN - 130, opt.farbe || "#ff8a8a", opt.groesse || 20);
    partikel(p.x, BODEN - 70, opt.farbe || "#ff5f6d", 8, "punkt", 220);
    if (p.hp <= 0) {
      p.hp = 0;
      verlierenLeben(quelle);
    }
  }

  function verlierenLeben(grund) {
    if (S.phase !== "spiel") return;
    S.leben--;
    S.blitz = 0.28;
    S.shake = 20;
    Ton.effekt("bombe");
    if (S.leben <= 0) {
      spielVorbei(grund);
      return;
    }
    var p = S.spieler;
    p.hp = 60;
    p.angriff = null;
    p.unverwundbar = 2.2;
    p.zustand = "idle";
    p.ducken = false;
    p.trefferT = 0;
    p.spezialCd = 0;
    zeigeText("NOCH " + S.leben + " LEBEN", p.x, BODEN - 160, "#e8c24a", 24);
    for (var i = 0; i < S.gegner.length; i++) {
      var e = S.gegner[i];
      if (e.entfernt || e.tot || e.typ === "maedchen") continue;
      e.x = klemme(e.x + (e.x > p.x ? 90 : -90), 30, S.stufe.laenge - 40);
      e.zustand = "erholen";
      e.zustandT = 0;
    }
    hudAktualisieren();
  }

  function spielVorbei(grund) {
    if (S.phase === "gameover") return;
    S.phase = "gameover";
    Ton.stopMusik();
    Ton.effekt("gameover");
    speichereRekord();
    overlayInhalt(
      '<p class="mini">Game over</p><h2>Bop – und weg.</h2>' +
      "<p>" + (grund === "zeit" ? "Die Zeit ist abgelaufen." : grund === "bombe" ? "Die Bombe war schneller." : "Die Straße hat diesmal gewonnen.") +
      " Auf Bühne " + S.levelNr + " (" + S.stufe.name + ") war Schluss.</p>" +
      '<div class="bilanz">' +
      "<div><span>Punkte</span><b>" + S.punkte + "</b></div>" +
      "<div><span>Bühne</span><b>" + S.levelNr + " / " + ANZAHL + "</b></div>" +
      "<div><span>Eingesammelte Waffen</span><b>" + S.waffen + "</b></div>" +
      '</div><p class="hinweis">Der Eintrag steht in der Bestenliste – fünf Leben sind schnell weg.</p>' +
      '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="nochmal">Nochmal</button>' +
      '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
    );
    overlay.hidden = false;
    if (!S.endeGemeldet) {
      S.endeGemeldet = true;
      feuere("bopnrumble:ende", {
        grund: "verloren", punkte: S.punkte, level: S.levelNr, levelAnzahl: ANZAHL,
        leben: S.leben, waffen: S.waffen
      });
    }
  }

  function buehneGeschafft() {
    if (S.phase !== "spiel") return;
    S.phase = "buehne";
    var zeitBonus = Math.max(0, Math.ceil(S.zeit)) * 10;
    var waffenBonus = S.waffen * 250;
    S.punkte += zeitBonus + waffenBonus;
    Ton.stopMusik();
    Ton.effekt("sieg");
    S.blitz = 0.16;
    if (S.levelNr >= ANZAHL) {
      S.phase = "sieg";
      speichereRekord();
      overlayInhalt(
        '<p class="mini">9 von 9 Bühnen</p><h2>ZU <em>HAUSE</em>!</h2>' +
        "<p>Der Gecko hat sich durch ganz Melbourne gebopt. Die Haustür ist offen, die Hausschuhe warten.</p>" +
        '<div class="bilanz">' +
        "<div><span>Bühnen</span><b>" + ANZAHL + "</b></div>" +
        "<div><span>Restleben</span><b>" + S.leben + "</b></div>" +
        "<div><span>Eingesammelte Waffen</span><b>" + S.waffen + "</b></div>" +
        '<div class="gross"><span>Gesamtpunkte</span><b>' + S.punkte + "</b></div>" +
        "</div>" +
        '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="sieg-nochmal">Noch eine Runde</button>' +
        '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
      );
      if (!S.endeGemeldet) {
        S.endeGemeldet = true;
        feuere("bopnrumble:ende", {
          grund: "gewonnen", punkte: S.punkte, level: ANZAHL, levelAnzahl: ANZAHL,
          leben: S.leben, waffen: S.waffen
        });
      }
    } else {
      overlayInhalt(
        '<p class="mini">Bühne ' + S.levelNr + " geschafft</p><h2>Straße <em>frei</em>!</h2>" +
        "<p>Weiter geht es nach " + LEVEL.stufe(S.levelNr + 1).name + ". Energie wird aufgefüllt, die Waffen wandern in die Tonne.</p>" +
        '<div class="bilanz">' +
        "<div><span>Restzeit</span><b>" + Math.max(0, Math.ceil(S.zeit)) + " s</b></div>" +
        "<div><span>Zeitbonus</span><b>+" + zeitBonus + "</b></div>" +
        "<div><span>Waffen (" + S.waffen + " × 250)</span><b>+" + waffenBonus + "</b></div>" +
        '<div class="gross"><span>Punkte</span><b>' + S.punkte + "</b></div>" +
        "</div>" +
        '<div class="knoepfe"><button type="button" class="knopf knopf--haupt" data-tat="naechste">Weiter zur nächsten Bühne</button>' +
        '<button type="button" class="knopf knopf--zweit" data-tat="auswahl">Zur Auswahl</button></div>'
      );
    }
    S.waffen = 0;
    overlay.hidden = false;
  }

  function naechsteBuehne() {
    if (S.phase !== "buehne") return;
    S.levelNr++;
    if (S.levelNr > ANZAHL) { zurAuswahl(); return; }
    neueBuehne("weiter");
  }

  function zeitAus() {
    if (S.phase !== "spiel") return;
    S.leben--;
    Ton.effekt("gameover");
    if (S.leben <= 0) {
      S.zeit = 0;
      spielVorbei("zeit");
      return;
    }
    S.zeit = 0;
    neueBuehne("zeit");
    overlay.hidden = false;
  }

  /* ------------------------------------------------------------ Gegner-KI */
  /* Spezialmoves: Ablauf (vor/haupt/nach) je Typ, Trefferreaktion und
     Startverzögerung. Die Grafik liegt in grafik.js (GEGNER_SPEZ_*). */
  var GEGNER_SPEZ = {
    schlaeger:     { vor: 0.44, haupt: 0.66, nach: 0.55, ruf: 190, mult: 1.05, reaktion: "stoss",  stoss: 210, start: 1.3, farbe: "#ffd34a", farbe2: "#ff9a4a" },
    dog:           { vor: 0.28, haupt: 0.42, nach: 0.5,  ruf: 210, mult: 0.85, reaktion: "stoss",  stoss: 150, start: 1.0, farbe: "#fff3c0", farbe2: "#ffd34a" },
    gorilla:       { vor: 0.5,  haupt: 0.65, nach: 0.7,  ruf: 185, mult: 1.2,  reaktion: "wirbel", stoss: 260, start: 1.6, farbe: "#ffb84a", farbe2: "#d9c7a8" },
    zwerg:         { vor: 0.45, haupt: 0.5,  nach: 0.6,  ruf: 420, mult: 0.62, reaktion: "stoss",  stoss: 120, start: 1.4, farbe: "#8fe07a", farbe2: "#fff3c0" },
    basketballer:  { vor: 0.48, haupt: 0.62, nach: 0.7,  ruf: 215, mult: 1.1,  reaktion: "stoss",  stoss: 220, start: 1.3, farbe: "#ff9a3a", farbe2: "#ffd34a" },
    bauch:         { vor: 0.52, haupt: 0.62, nach: 0.75, ruf: 195, mult: 1.05, reaktion: "stoss",  stoss: 280, start: 1.5, farbe: "#ffd76a", farbe2: "#fff3dc" },
    karate:        { vor: 0.36, haupt: 0.62, nach: 0.55, ruf: 205, mult: 0.55, reaktion: "stoss",  stoss: 150, start: 1.1, farbe: "#ff5a4a", farbe2: "#ffffff" },
    biker:         { vor: 0.5,  haupt: 0.6,  nach: 0.65, ruf: 390, mult: 1.15, reaktion: "stoss",  stoss: 270, start: 1.5, farbe: "#ff7a2e", farbe2: "#ffe14a" },
    oma:           { vor: 0.5,  haupt: 0.72, nach: 0.65, ruf: 340, mult: 0.62, reaktion: "stoss",  stoss: 170, start: 1.3, farbe: "#ff78b4", farbe2: "#ffd0e6" },
    maedchen:      { vor: 0.2,  haupt: 0.7,  nach: 0.5,  ruf: 0,   mult: 0,    reaktion: "normal", stoss: 0,   start: 0,   farbe: "#8fe8ff", farbe2: "#d8f6ff", harmlos: true },
    meister:       { vor: 0.6,  haupt: 0.55, nach: 0.8,  ruf: 350, mult: 1.15, reaktion: "wirbel", stoss: 240, start: 1.6, farbe: "#ff5a2e", farbe2: "#ffd34a", boss: true },
    riese:         { vor: 0.62, haupt: 0.7,  nach: 0.85, ruf: 250, mult: 1.3,  reaktion: "flug",   stoss: 300, start: 1.8, farbe: "#e8a85a", farbe2: "#8a939a", boss: true },
    koenig:        { vor: 0.58, haupt: 0.72, nach: 0.8,  ruf: 290, mult: 1.2,  reaktion: "flug",   stoss: 280, start: 1.8, farbe: "#ffd34a", farbe2: "#b06bff", boss: true },
    opa:           { vor: 0.62, haupt: 0.5,  nach: 0.7,  ruf: 155, mult: 1.25, reaktion: "wirbel", stoss: 230, start: 1.4, farbe: "#ffd34a", farbe2: "#fff3c0" },
    boxer:         { vor: 0.42, haupt: 0.5,  nach: 0.7,  ruf: 145, mult: 1.15, reaktion: "flug",   stoss: 150, start: 1.1, farbe: "#ffe14a", farbe2: "#ffffff" },
    bodybuilder:   { vor: 0.6,  haupt: 0.62, nach: 0.85, ruf: 185, mult: 1.35, reaktion: "flug",   stoss: 420, start: 1.6, farbe: "#ff9a3a", farbe2: "#fff3c0" },
    punk:          { vor: 0.38, haupt: 0.55, nach: 0.6,  ruf: 235, mult: 1.05, reaktion: "stoss",  stoss: 230, start: 1.0, farbe: "#ff4fa8", farbe2: "#b8ff3a" },
    koch:          { vor: 0.46, haupt: 0.62, nach: 0.65, ruf: 195, mult: 1.0,  reaktion: "stoss",  stoss: 180, start: 1.3, farbe: "#ffe28a", farbe2: "#fff8ec" },
    ninja:         { vor: 0.4,  haupt: 0.55, nach: 0.6,  ruf: 380, mult: 1.0,  reaktion: "stoss",  stoss: 190, start: 1.0, farbe: "#b06bff", farbe2: "#ff4a6a" },
    anzug:         { vor: 0.5,  haupt: 0.62, nach: 0.75, ruf: 175, mult: 1.05, reaktion: "stoss",  stoss: 200, start: 1.4, farbe: "#8fc8ff", farbe2: "#fff6dc" },
    tuersteher:    { vor: 0.6,  haupt: 0.7,  nach: 0.85, ruf: 305, mult: 1.3,  reaktion: "flug",   stoss: 380, start: 1.7, farbe: "#e8e8ee", farbe2: "#e5484a" },
    rollschuhe:    { vor: 0.4,  haupt: 0.62, nach: 0.6,  ruf: 300, mult: 0.55, reaktion: "stoss",  stoss: 170, start: 1.0, farbe: "#ffe14a", farbe2: "#38e0d0" },
    zauberer:      { vor: 0.55, haupt: 0.6,  nach: 0.7,  ruf: 300, mult: 1.15, reaktion: "stoss",  stoss: 230, start: 1.4, farbe: "#b06bff", farbe2: "#ffe14a" },
    kellner:       { vor: 0.46, haupt: 0.62, nach: 0.65, ruf: 270, mult: 0.95, reaktion: "stoss",  stoss: 190, start: 1.2, farbe: "#9fe8e0", farbe2: "#ffd34a" }
  };
  var GEGNER_SPEZ_FX = {
    schlaeger: "stern", dog: "streifen", gorilla: "rauch", zwerg: "splitter", basketballer: "ring",
    bauch: "schaum", karate: "streifen", biker: "flamme", oma: "stern", maedchen: "note",
    meister: "flamme", riese: "rauch", koenig: "stern", opa: "stern", boxer: "stern",
    bodybuilder: "rauch", punk: "blitz", koch: "stern", ninja: "rauch", anzug: "papier",
    tuersteher: "rauch", rollschuhe: "note", zauberer: "stern", kellner: "muenze"
  };
  /* Klangfolge je Typ und Phase: [Verzögerung, Frequenz, Dauer, Welle, Lautstärke, Zielfrequenz]
     bzw. Rauschschritt [Verzögerung, "r", Dauer, Lautstärke, Grenzfrequenz]. */
  var GEGNER_KLANG = {
    schlaeger: { vor: [[0,240,0.07,"square",0.05,420],[0.09,320,0.07,"square",0.05,520]], haupt: [[0,"r",0.28,0.15,900],[0,170,0.3,"sawtooth",0.09,680]], nach: [[0,260,0.12,"triangle",0.05,140]], treffer: [[0,180,0.1,"square",0.07,90]] },
    dog: { vor: [[0,380,0.06,"triangle",0.06,620],[0.08,460,0.06,"triangle",0.06,760]], haupt: [[0,"r",0.2,0.12,2200],[0,520,0.16,"sawtooth",0.07,220]], nach: [[0,300,0.1,"triangle",0.05,180]], treffer: [[0,420,0.07,"square",0.07,180]] },
    gorilla: { vor: [[0,110,0.22,"sine",0.09,70],[0.2,"r",0.18,0.12,500]], haupt: [[0,"r",0.4,0.24,320],[0,70,0.42,"sine",0.16,35]], nach: [[0,95,0.25,"sine",0.09,60]], treffer: [[0,120,0.14,"square",0.1,60]] },
    zwerg: { vor: [[0,600,0.08,"triangle",0.06,800],[0.1,700,0.08,"triangle",0.06,950]], haupt: [[0,"r",0.06,0.08,3000],[0.08,540,0.07,"square",0.06,760],[0.2,620,0.07,"square",0.06,820],[0.32,700,0.07,"square",0.06,900],[0.44,800,0.08,"square",0.06,1020]], nach: [[0,420,0.12,"triangle",0.05,300]], treffer: [[0,640,0.07,"square",0.07,300]] },
    basketballer: { vor: [[0,280,0.08,"triangle",0.06,460],[0.12,"r",0.05,0.07,1600]], haupt: [[0,150,0.32,"sawtooth",0.09,520],[0,"r",0.26,0.16,1100],[0.3,90,0.2,"sine",0.12,40]], nach: [[0,320,0.14,"triangle",0.05,160]], treffer: [[0,220,0.1,"square",0.08,110]] },
    bauch: { vor: [[0,90,0.24,"sine",0.1,150],[0.24,120,0.2,"sine",0.09,70]], haupt: [[0,"r",0.34,0.2,500],[0,85,0.34,"sawtooth",0.1,45]], nach: [[0,180,0.16,"triangle",0.06,90]], treffer: [[0,100,0.13,"square",0.09,55]] },
    karate: { vor: [[0,520,0.05,"sine",0.06,760]], haupt: [[0,"r",0.07,0.1,2600],[0,360,0.09,"triangle",0.07,760],[0.12,"r",0.07,0.1,2800],[0.12,420,0.09,"triangle",0.07,860],[0.24,"r",0.08,0.11,3000],[0.24,480,0.1,"triangle",0.07,980]], nach: [[0,300,0.12,"triangle",0.05,220]], treffer: [[0,400,0.07,"triangle",0.08,200]] },
    biker: { vor: [[0,"r",0.35,0.13,700],[0,65,0.35,"sawtooth",0.12,110]], haupt: [[0,70,0.5,"sawtooth",0.13,150],[0,"r",0.48,0.18,900]], nach: [[0,140,0.2,"triangle",0.06,70]], treffer: [[0,90,0.14,"square",0.1,60]] },
    oma: { vor: [[0,720,0.07,"triangle",0.06,980],[0.1,640,0.08,"triangle",0.06,860]], haupt: [[0,560,0.18,"sine",0.08,880],[0.14,620,0.18,"sine",0.08,960],[0.28,560,0.18,"sine",0.08,880],[0.42,620,0.18,"sine",0.08,960],[0,"r",0.5,0.09,2400]], nach: [[0,500,0.12,"triangle",0.05,340]], treffer: [[0,660,0.09,"triangle",0.07,380]] },
    maedchen: { vor: [[0,620,0.14,"triangle",0.06,880]], haupt: [[0,780,0.3,"sine",0.1,540],[0.3,820,0.3,"sine",0.1,500]], nach: [[0,520,0.16,"sine",0.05,360]], treffer: [[0,700,0.1,"triangle",0.05,320]] },
    meister: { vor: [[0,160,0.4,"sawtooth",0.1,480],[0.15,"r",0.3,0.12,1400],[0.3,320,0.2,"triangle",0.07,640]], haupt: [[0,"r",0.5,0.24,800],[0,110,0.5,"sawtooth",0.16,280],[0.2,540,0.2,"triangle",0.07,180]], nach: [[0,220,0.22,"triangle",0.06,110]], treffer: [[0,150,0.14,"sawtooth",0.09,80]] },
    riese: { vor: [[0,60,0.35,"sine",0.12,110],[0.35,"r",0.2,0.12,420]], haupt: [[0,"r",0.55,0.28,300],[0,48,0.55,"sine",0.19,28]], nach: [[0,70,0.3,"sine",0.09,45]], treffer: [[0,80,0.16,"sine",0.11,45]] },
    koenig: { vor: [[0,330,0.1,"square",0.06,494],[0.12,440,0.1,"square",0.06,660],[0.24,550,0.14,"triangle",0.07,880]], haupt: [[0,660,0.16,"sawtooth",0.08,240],[0.1,494,0.16,"sawtooth",0.08,180],[0.2,"r",0.34,0.2,650],[0.36,90,0.3,"sine",0.14,40]], nach: [[0,440,0.2,"triangle",0.06,220]], treffer: [[0,180,0.12,"square",0.09,90]] },
    opa: { vor: [[0,300,0.08,"square",0.05,260],[0.14,300,0.08,"square",0.05,260],[0.28,360,0.1,"triangle",0.06,420]], haupt: [[0,"r",0.16,0.12,1500],[0,240,0.2,"triangle",0.08,150],[0,620,0.09,"square",0.07,760]], nach: [[0,200,0.16,"triangle",0.05,120]], treffer: [[0,280,0.1,"square",0.08,140]] },
    boxer: { vor: [[0,260,0.04,"square",0.05,360],[0.07,300,0.04,"square",0.05,420]], haupt: [[0,"r",0.06,0.09,2200],[0,220,0.1,"square",0.08,680],[0.1,700,0.18,"sine",0.09,240],[0.2,"r",0.14,0.1,1800]], nach: [[0,300,0.06,"square",0.05,200],[0.09,240,0.06,"square",0.05,160]], treffer: [[0,260,0.08,"square",0.08,160]] },
    bodybuilder: { vor: [[0,120,0.18,"sawtooth",0.08,180],[0.18,150,0.16,"sawtooth",0.08,120]], haupt: [[0,"r",0.28,0.2,700],[0,100,0.28,"sawtooth",0.12,220],[0.3,70,0.32,"sine",0.15,35]], nach: [[0,150,0.18,"triangle",0.06,90]], treffer: [[0,110,0.12,"sine",0.1,60]] },
    punk: { vor: [[0,360,0.05,"square",0.05,520],[0.07,460,0.05,"square",0.05,620],[0.14,420,0.05,"square",0.05,560],[0.21,520,0.05,"square",0.05,680]], haupt: [[0,"r",0.24,0.16,2400],[0,300,0.22,"sawtooth",0.09,820],[0.12,700,0.14,"square",0.06,260]], nach: [[0,380,0.1,"square",0.05,220]], treffer: [[0,320,0.07,"square",0.08,180]] },
    koch: { vor: [[0,540,0.06,"triangle",0.05,700],[0.1,"r",0.08,0.08,2600],[0.22,620,0.06,"triangle",0.05,820]], haupt: [[0,"r",0.2,0.15,1800],[0,400,0.2,"triangle",0.07,680],[0.16,780,0.1,"square",0.06,1040]], nach: [[0,500,0.12,"triangle",0.05,320]], treffer: [[0,520,0.08,"triangle",0.07,260]] },
    ninja: { vor: [[0,900,0.05,"triangle",0.04,1100],[0.07,"r",0.1,0.06,3600]], haupt: [[0,"r",0.12,0.14,2600],[0,820,0.1,"triangle",0.06,180],[0.16,"r",0.1,0.13,3000],[0.16,920,0.1,"triangle",0.06,200]], nach: [[0,600,0.1,"triangle",0.04,220]], treffer: [[0,760,0.07,"triangle",0.07,200]] },
    anzug: { vor: [[0,330,0.08,"triangle",0.05,392],[0.1,392,0.1,"triangle",0.05,494]], haupt: [[0,"r",0.16,0.14,2000],[0,494,0.14,"square",0.07,330],[0.18,660,0.14,"square",0.07,440],[0.3,392,0.16,"triangle",0.06,260]], nach: [[0,392,0.12,"triangle",0.05,294]], treffer: [[0,410,0.08,"square",0.07,220]] },
    tuersteher: { vor: [[0,70,0.28,"sine",0.1,95],[0.28,105,0.2,"sine",0.08,70]], haupt: [[0,"r",0.38,0.22,520],[0,75,0.38,"sawtooth",0.12,50]], nach: [[0,95,0.2,"triangle",0.05,60]], treffer: [[0,85,0.14,"square",0.1,55]] },
    rollschuhe: { vor: [[0,"r",0.18,0.09,3000],[0,520,0.08,"triangle",0.05,760]], haupt: [[0,"r",0.1,0.11,2600],[0,660,0.1,"triangle",0.06,920],[0.14,760,0.1,"triangle",0.06,1040],[0.28,"r",0.1,0.11,2400]], nach: [[0,480,0.12,"triangle",0.05,300]], treffer: [[0,640,0.08,"triangle",0.07,280]] },
    zauberer: { vor: [[0,440,0.12,"sine",0.06,660],[0.12,660,0.12,"sine",0.06,880],[0.24,880,0.14,"triangle",0.06,1320]], haupt: [[0,1040,0.12,"sine",0.07,420],[0.08,"r",0.18,0.1,3400],[0.08,220,0.14,"square",0.08,880]], nach: [[0,760,0.14,"triangle",0.05,420]], treffer: [[0,520,0.09,"triangle",0.07,320]] },
    kellner: { vor: [[0,880,0.05,"triangle",0.05,1100],[0.08,1040,0.05,"triangle",0.05,1300]], haupt: [[0,980,0.16,"sine",0.07,1240],[0.12,1120,0.16,"sine",0.07,1400],[0,"r",0.3,0.1,3600]], nach: [[0,720,0.1,"triangle",0.05,420]], treffer: [[0,960,0.08,"triangle",0.07,380]] }
  };

  var BOSS_WUT = {
    meister: { text: "MEISTER ENTFESSELT!", farbe: "#ff5a2e" },
    riese: { text: "DER RIESE RAST!", farbe: "#ffb347" },
    koenig: { text: "DER KÖNIG TOBT!", farbe: "#ffd34a" }
  };
  function anzahlAngreifer(e) {
    var n = 0;
    for (var i = 0; i < S.gegner.length; i++) {
      var a = S.gegner[i];
      if (a === e || a.entfernt || a.tot || a.werfer) continue;
      if (a.zustand === "ausholen" || a.zustand === "erholen" || a.zustand === "rasen" || a.zustand === "ansatz") n++;
    }
    return n;
  }
  function gegnerTempo(e) {
    var ki = e.ki || {};
    return e.tempo * (ki.flink || 1) * (e.tempoVar || 1) * (e.wut ? 1.35 : 1) * (e.phase === 2 ? 1.22 : 1);
  }
  function gegnerTakt(e) {
    var ki = e.ki || {};
    return (ki.takt || 1) * (e.wut ? 0.68 : 1) * (e.phase === 2 ? 0.82 : 1);
  }

  function starteNormalenAngriff(e) {
    var ki = e.ki || {};
    if ((e.warteT || 0) > 0) return false;
    if (!e.boss && !e.werfer && anzahlAngreifer(e) >= 2) {
      e.warteT = 0.3 + Math.random() * 0.3;
      return false;
    }
    e.zustand = "ausholen";
    e.zustandT = 0;
    if (e.konterFlag) {
      e.ausholen = e.ausholenBasis * 0.55;
      e.konterFlag = false;
      e.comboIdx = 0;
    } else if (e.comboLeft > 0) {
      e.ausholen = e.ausholenBasis * 0.64;
      e.comboIdx = (e.comboIdx + 1) % 3;
      e.comboLeft--;
      feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "kombo", index: e.comboIdx });
    } else {
      e.ausholen = e.ausholenBasis;
      e.comboIdx = 0;
      var n = (ki.combo || 1) - 1 + (e.wut ? 1 : 0);
      e.comboLeft = n > 0 ? n : 0;
    }
    e.erholen = e.comboLeft > 0 ? e.erholenBasis * 0.36 : e.erholenBasis;
  }

  function starteGegnerSpezial(e) {
    var sp = GEGNER_SPEZ[e.typ], p = S.spieler;
    if (!sp || !p) return;
    e.spezAktiv = true;
    e.spezPhase = "vor";
    e.spezT = 0;
    e.spezQ = 0;
    e.spezM = 0;
    e.spezFxT = 0;
    e.spezZielX = p.x;
    e.spezStartX = e.x;
    e.spezTele = false;
    e.zustand = "spezialVor";
    e.zustandT = 0;
    e.facing = p.x >= e.x ? 1 : -1;
    e.spezCd = 6.2 + Math.random() * 2.4;
    e.hurtT = 0;
    e.blockT = 0;
    e.comboLeft = 0;
    e.comboIdx = 0;
    S.spezBanner = { name: e.spezName || "SPEZIAL", farbe: sp.farbe || "#ffd34a", boss: !!e.boss, t: 0, dauer: e.boss ? 1.25 : 0.8 };
    if (e.boss) {
      S.hitstop = Math.max(S.hitstop, 0.07);
      S.blitz = Math.max(S.blitz, 0.16);
      S.blitzFarbe = sp.farbe || "#ffd76a";
      S.shake = Math.max(S.shake, 10);
      partikel(e.x, BODEN - 12, sp.farbe || "#ffd34a", 1, "ring", 0, { radius: 140, leben: 0.45, max: 0.45, groesse: 16, leuchten: true });
    }
    Ton.effekt("gegnerVor", e.typ);
    feuere("bopnrumble:gegnerspezial", { typ: e.typ, name: e.spezName, phase: "vor", x: Math.round(e.x), boss: !!e.boss });
    partikel(e.x, BODEN - e.hoehe * 0.5, sp.farbe, 6, "stern", 180, { leuchten: true, tempoMax: 160 });
  }

  function starteMaedchenHeul(e) {
    if (!e || e.weint) return;
    e.weint = true;
    e.spezAktiv = true;
    e.spezPhase = "vor";
    e.spezT = 0;
    e.spezQ = 0;
    e.spezM = 0;
    e.spezFxT = 0;
    e.spezCd = 99;
    e.zustand = "spezialVor";
    e.zustandT = 0;
    Ton.effekt("gegnerVor", "maedchen");
    feuere("bopnrumble:gegnerspezial", { typ: e.typ, name: e.spezName || "Heul-Konzert", phase: "vor", x: Math.round(e.x) });
    zeigeText("WÄÄÄH!", e.x, BODEN - e.hoehe - 30, "#8fe8ff", 24);
    partikel(e.x, BODEN - 46, "#8fe8ff", 8, "note", 200, { leuchten: true, grav: -60 });
  }

  function beendeGegnerSpezial(e) {
    e.spezAktiv = false;
    e.spezPhase = null;
    e.spezQ = 0;
    e.zustand = "gehen";
    e.zustandT = 0;
    e.hurtT = 0;
    e.spezCd = 5.4 + Math.random() * 2.8;
    e.cd = e.erholenBasis * gegnerTakt(e) * 0.7;
    e.comboLeft = 0;
    e.comboIdx = 0;
    e.ausholen = e.ausholenBasis || e.ausholen;
    e.erholen = e.erholenBasis || e.erholen;
    e.lauerT = 0;
    if (e.typ === "maedchen") { e.flieht = 1.2; e.zustand = "gehen"; e.zustandT = 0; }
  }

  function bossWut(e) {
    if (!e.boss || e.phase === 2 || e.hp <= 0 || e.tot || e.spezAktiv) return;
    e.phase = 2;
    var b = BOSS_WUT[e.typ] || { text: "BOSS IN WUT!", farbe: "#ff8a5a" };
    e.spezCd = Math.min(e.spezCd, 0.9);
    e.hurtT = 0;
    e.zustand = "gehen";
    e.zustandT = 0;
    e.comboLeft = 0;
    S.hitstop = Math.max(S.hitstop, 0.11);
    S.shake = Math.max(S.shake, 18);
    S.blitz = Math.max(S.blitz, 0.2);
    S.blitzFarbe = b.farbe;
    var tx = klemme(e.x, S.kamera + 200, S.kamera + W - 200);
    zeigeText(b.text, tx, BODEN - e.hoehe - 46, b.farbe, 30);
    zeigeText("PHASE 2", tx, BODEN - e.hoehe - 78, "#fff3c0", 20);
    partikel(e.x, BODEN - e.hoehe * 0.5, b.farbe, 26, "stern", 420, { leuchten: true });
    partikel(e.x, BODEN - 12, "#ffcf8a", 18, "rauch", 260, { groesse: 10, grav: -40 });
    partikel(e.x, BODEN - 8, b.farbe, 1, "ring", 0, { radius: 150, leben: 0.5, max: 0.5, groesse: 18, leuchten: true });
    var p = S.spieler;
    if (p && Math.abs(p.x - e.x) < 170) {
      var d = p.x >= e.x ? 1 : -1;
      schadeSpieler(Math.round(e.schaden * 0.35), e.typ, { reaktion: "stoss", stoss: d * 170, text: "BRÜLL!", farbe: b.farbe, shake: 14, iframes: 1 });
    }
    Ton.effekt("wut");
    feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "bossWut", phase: 2 });
  }

  function spezProjektil(e, art, opt) {
    var o = opt || {};
    var dir = e.facing || 1;
    var sp = GEGNER_SPEZ[e.typ] || {};
    var q2 = {
      art: art,
      x: e.x + dir * (o.dx != null ? o.dx : 24),
      y: o.y != null ? o.y : -58,
      vx: o.vx != null ? o.vx : dir * 300,
      vy: o.vy != null ? o.vy : -120,
      dreh: 0, drehV: o.drehV != null ? o.drehV : dir * 8,
      schaden: o.schaden != null ? o.schaden : e.schaden * 0.6,
      radius: o.radius || 30, r: o.r || o.radius || 30,
      grav: o.grav != null ? o.grav : 900,
      reaktion: o.reaktion || sp.reaktion || "stoss",
      stoss: o.stoss != null ? o.stoss : (sp.stoss || 180),
      flug: o.flug || 0, iframes: o.iframes, text: o.text,
      farbe: o.farbe || sp.farbe || "#ffd34a",
      shake: o.shake, groundOnly: !!o.groundOnly,
      lebenT: o.lebenT, alter: 0, alterDauer: o.alterDauer || o.lebenT || 1.4,
      quelle: e.typ, freundlich: false, entfernt: false, landed: false
    };
    S.projekte.push(q2);
    return q2;
  }

  function spezTreffer(e, opt) {
    var p = S.spieler, sp = GEGNER_SPEZ[e.typ] || {};
    if (!p || S.phase !== "spiel") return false;
    opt = opt || {};
    var dx = p.x - e.x, ad = Math.abs(dx);
    var rad = opt.radius != null ? opt.radius : 70;
    if (ad > rad + 14) return false;
    if (opt.groundedOnly && p.y < -30) return false;
    if (p.y < -115) return false;
    var dir = dx >= 0 ? 1 : -1;
    if (opt.harmlos) {
      if (p.unverwundbar > 0) return false;
      p.unverwundbar = 0.35;
      p.trefferT = 0.3;
      p.trefferArt = "wirbel";
      p.x = klemme(p.x + dir * (opt.stoss || 45), 42, S.stufe.laenge - 52);
      S.shake = Math.max(S.shake, 4);
      partikel(p.x, BODEN - 60, sp.farbe2 || "#d8f6ff", 8, "note", 220, { leuchten: true, grav: -60 });
      return true;
    }
    var schaden = opt.schaden != null ? opt.schaden : e.schaden * (opt.mult != null ? opt.mult : 1);
    schadeSpieler(schaden, e.typ, {
      reaktion: opt.reaktion || sp.reaktion || "stoss",
      stoss: dir * (opt.stoss != null ? opt.stoss : (sp.stoss || 170)),
      flug: opt.flug ? -(opt.flugHoehe || 380) : 0,
      iframes: opt.iframes != null ? opt.iframes : 1,
      text: opt.text,
      farbe: sp.farbe || "#ff8a8a",
      shake: opt.shake || 10
    });
    partikel(p.x, BODEN - 62, sp.farbe2 || "#fff3c0", 9, "stern", 260, { leuchten: true });
    Ton.effekt("gegnerTreffer", e.typ);
    return true;
  }

  function spezHauptStart(e, sp) {
    Ton.effekt("gegnerHaupt", e.typ);
    feuere("bopnrumble:gegnerspezial", { typ: e.typ, name: e.spezName, phase: "haupt", x: Math.round(e.x), boss: !!e.boss });
    var fxArt = GEGNER_SPEZ_FX[e.typ] || "stern";
    partikel(e.x + (e.facing || 1) * 20, BODEN - e.hoehe * 0.55, sp.farbe, 12, fxArt, 280, {
      leuchten: e.typ !== "anzug" && e.typ !== "koch",
      faecher: 2.4, richtung: (e.facing || 1) > 0 ? 0 : Math.PI, groesse: e.typ === "anzug" ? 4 : undefined
    });
    partikel(e.x + (e.facing || 1) * 16, BODEN - e.hoehe * 0.45, sp.farbe2, 8, "streifen", 260, { leuchten: true, laenge: 14 });
    if (e.typ === "zwerg") {
      for (var i = 0; i < 5; i++) {
        var a = -0.42 + i * 0.21;
        spezProjektil(e, "flasche", {
          dx: 16, y: -64, vx: e.facing * Math.cos(a) * 360, vy: -190 + Math.sin(a) * 140,
          radius: 16, r: 12, schaden: e.schaden * 0.62, stoss: 120, iframes: 0.55,
          drehV: e.facing * 11, text: "PLOPP!", shake: 6
        });
      }
    } else if (e.typ === "gorilla") {
      S.shake = Math.max(S.shake, 8);
    }
  }

  function spezHauptUpdate(e, sp, dt) {
    var p = S.spieler, q = e.spezQ, f = e.facing || 1;
    var bit = function (n) { return (e.spezM & n) !== 0; };
    var setz = function (n) { e.spezM |= n; };
    var treff = function (n, opt) {
      if (bit(n)) return false;
      if (q >= (opt.q || 0)) { setz(n); return spezTreffer(e, opt); }
      return false;
    };
    switch (e.typ) {
      case "schlaeger":
        treff(1, { q: 0.28, radius: 92, mult: 0.68, iframes: 0.34, text: "KARUSSELL!", shake: 11 });
        treff(2, { q: 0.68, radius: 92, mult: 0.68, iframes: 0.34, text: "KARUSSELL!", shake: 11 });
        break;
      case "dog":
        if (q <= 0.74) e.x = klemme(e.x + f * 430 * dt, 26, S.stufe.laenge - 30);
        if (q >= 0.12 && q <= 0.72 && !bit(1) && Math.abs(p.x - e.x) < 52 && p.y > -50) {
          setz(1);
          spezTreffer(e, { radius: 54, mult: 0.85, stoss: 150, iframes: 0.6, text: "WUFF!", shake: 7 });
        }
        if (q > 0.9 && !bit(8)) { setz(8); partikel(e.x, BODEN - 6, "#d9c9a8", 6, "rauch", 130, { groesse: 6, grav: -20 }); }
        break;
      case "gorilla":
        if (q < 0.48) e.x = klemme(e.x + f * 250 * dt, 26, S.stufe.laenge - 30);
        if (q >= 0.48 && !bit(4)) {
          setz(4);
          S.shake = Math.max(S.shake, 16);
          partikel(e.x, BODEN - 8, "#d9c7a8", 18, "rauch", 280, { groesse: 10, grav: -20 });
          partikel(e.x, BODEN - 10, sp.farbe, 12, "splitter", 320, {});
        }
        treff(1, { q: 0.48, radius: 105, mult: 1.2, stoss: 260, reaktion: "wirbel", flug: true, flugHoehe: 330, iframes: 1.1, text: "WUMMS!", shake: 16 });
        break;
      case "zwerg":
        break;
      case "basketballer":
        if (q < 0.56) e.x = klemme(e.x + f * 150 * dt, 26, S.stufe.laenge - 30);
        if (q >= 0.56 && !bit(2)) { setz(2); S.shake = Math.max(S.shake, 10); partikel(e.x, BODEN - 10, "#ff9a3a", 14, "stern", 280, { leuchten: true }); }
        treff(1, { q: 0.56, radius: 74, mult: 1.1, stoss: 220, reaktion: "flug", flug: true, flugHoehe: 300, iframes: 1, text: "SLAM!", shake: 12 });
        break;
      case "bauch":
        if (q < 0.46) e.x = klemme(e.x + f * 160 * dt, 26, S.stufe.laenge - 30);
        if (q >= 0.34 && !bit(4)) {
          setz(4);
          spezProjektil(e, "welle", { dx: 34, y: -10, vx: f * 300, vy: 0, grav: 0, radius: 36, r: 34, lebenT: 0.85, alterDauer: 0.85, schaden: e.schaden * 0.7, stoss: 240, text: "SCHWAPP!", farbe: "#ffd76a", iframes: 0.7 });
        }
        treff(1, { q: 0.46, radius: 82, mult: 1.05, stoss: 280, iframes: 1, text: "BÄMM!", shake: 12 });
        break;
      case "karate":
        if (q >= 0.2 && !bit(2)) { setz(2); e.x = klemme(e.x + f * 26, 26, S.stufe.laenge - 30); }
        treff(1, { q: 0.2, radius: 78, mult: 0.55, stoss: 150, iframes: 0.27, text: "HAI!", shake: 8 });
        if (q >= 0.46 && !bit(8)) { setz(8); e.x = klemme(e.x + f * 26, 26, S.stufe.laenge - 30); }
        treff(4, { q: 0.46, radius: 78, mult: 0.55, stoss: 150, iframes: 0.27, text: "HAI!", shake: 8 });
        if (q >= 0.72 && !bit(16)) { setz(16); e.x = klemme(e.x + f * 26, 26, S.stufe.laenge - 30); }
        treff(32, { q: 0.72, radius: 78, mult: 0.55, stoss: 150, iframes: 0.27, text: "HAI!", shake: 8 });
        break;
      case "biker":
        if (q <= 0.8) e.x = klemme(e.x + f * 440 * dt, 26, S.stufe.laenge - 30);
        e.spezFxT += dt;
        if (e.spezFxT > 0.04) {
          e.spezFxT = 0;
          partikel(e.x - f * 20, BODEN - 4, "#596168", 1, "streifen", 80, { richtung: f > 0 ? Math.PI : 0, faecher: 0.5, laenge: 16, leuchten: true, grav: -30, tempoMin: 20, tempoMax: 80 });
          partikel(e.x - f * 14, BODEN - 12, "#ff7a2e", 1, "flamme", 60, { leuchten: true, groesse: 5, grav: -80, richtung: f > 0 ? Math.PI : 0, faecher: 0.6, tempoMin: 40, tempoMax: 130 });
        }
        if (q >= 0.08 && q <= 0.82 && !bit(1) && Math.abs(p.x - e.x) < 58 && p.y > -26) {
          setz(1);
          spezTreffer(e, { radius: 60, mult: 1.15, stoss: 270, iframes: 1, text: "BRUMM!", shake: 12 });
        }
        break;
      case "oma":
        treff(1, { q: 0.25, radius: 82, mult: 0.62, stoss: 170, iframes: 0.36, text: "SCHWING!", shake: 8 });
        treff(4, { q: 0.62, radius: 82, mult: 0.62, stoss: 170, iframes: 0.36, text: "SCHWING!", shake: 8 });
        break;
      case "maedchen":
        treff(1, { q: 0.18, radius: 220, harmlos: true, stoss: 55, text: "WÄÄH!", shake: 4 });
        treff(2, { q: 0.55, radius: 220, harmlos: true, stoss: 55, text: "WÄÄH!", shake: 4 });
        e.spezFxT += dt;
        if (e.spezFxT > 0.12) {
          e.spezFxT = 0;
          partikel(e.x + (Math.random() - 0.5) * 40, BODEN - 40 - Math.random() * 30, "#8fe8ff", 1, "note", 60, { leuchten: true, richtung: (Math.random() < 0.5 ? 0 : Math.PI), faecher: 0.9, tempoMin: 40, tempoMax: 110, grav: -90 });
        }
        break;
      case "meister":
        if (q >= 0.3 && !bit(4)) {
          setz(4);
          spezProjektil(e, "drache", { dx: 34, y: -56, vx: f * 380, vy: -8, grav: -10, radius: 34, r: 34, lebenT: 1.25, alterDauer: 1.25, schaden: e.schaden * 1.15, stoss: 220, iframes: 1, text: "FAUCH!", farbe: "#ff5a2e", shake: 10 });
          partikel(e.x + f * 30, BODEN - 58, "#ffb03a", 14, "flamme", 200, { leuchten: true, richtung: f > 0 ? 0 : Math.PI, faecher: 1.2, groesse: 7, grav: -60 });
        }
        if (e.phase === 2 && q >= 0.62 && !bit(8)) {
          setz(8);
          spezProjektil(e, "drache", { dx: 34, y: -34, vx: f * 340, vy: 22, grav: -6, radius: 28, r: 28, lebenT: 1.15, alterDauer: 1.15, schaden: e.schaden * 0.9, stoss: 200, iframes: 1, text: "FAUCH!", farbe: "#ff8a3a", shake: 8 });
          partikel(e.x + f * 30, BODEN - 36, "#ff8a3a", 10, "flamme", 180, { leuchten: true, richtung: f > 0 ? 0 : Math.PI, faecher: 1.1, groesse: 6, grav: -50 });
        }
        treff(1, { q: 0.26, radius: 62, mult: 0.7, stoss: 200, iframes: 1, text: "HAAH!", shake: 8 });
        break;
      case "riese":
        if (q >= 0.4 && !bit(2)) {
          setz(2);
          S.shake = Math.max(S.shake, 18);
          partikel(e.x, BODEN - 8, "#b9a88a", 20, "rauch", 300, { groesse: 11, grav: -15 });
          partikel(e.x, BODEN - 10, "#8a6a4a", 16, "splitter", 340, {});
        }
        treff(1, { q: 0.4, radius: 126, mult: 1.3, stoss: 300, reaktion: "flug", flug: true, flugHoehe: 420, iframes: 1.2, text: "BRÖSEL!", shake: 18 });
        if (q >= 0.4 && !bit(4)) { setz(4); spezProjektil(e, "riss", { dx: 40, y: -8, vx: f * 300, vy: 0, grav: 0, radius: 32, r: 34, lebenT: 0.9, alterDauer: 0.9, groundOnly: true, schaden: e.schaden * 0.6, stoss: 210, iframes: 0.8, text: "RISS!", farbe: "#ffb347", drehV: 0 }); }
        if (q >= 0.54 && !bit(8)) { setz(8); spezProjektil(e, "riss", { dx: 20, y: -8, vx: f * 300, vy: 0, grav: 0, radius: 32, r: 34, lebenT: 0.9, alterDauer: 0.9, groundOnly: true, schaden: e.schaden * 0.6, stoss: 210, iframes: 0.8, text: "RISS!", farbe: "#ffb347", drehV: 0 }); }
        if (q >= 0.68 && !bit(16)) { setz(16); spezProjektil(e, "riss", { dx: 20, y: -8, vx: f * 300, vy: 0, grav: 0, radius: 32, r: 34, lebenT: 0.9, alterDauer: 0.9, groundOnly: true, schaden: e.schaden * 0.6, stoss: 210, iframes: 0.8, text: "RISS!", farbe: "#ffb347", drehV: 0 }); }
        if (e.phase === 2 && q >= 0.8 && !bit(32)) { setz(32); spezProjektil(e, "riss", { dx: 60, y: -8, vx: f * 330, vy: 0, grav: 0, radius: 32, r: 34, lebenT: 0.9, alterDauer: 0.9, groundOnly: true, schaden: e.schaden * 0.6, stoss: 210, iframes: 0.8, text: "RISS!", farbe: "#ffcf6a", drehV: 0 }); }
        break;
      case "koenig":
        if (q < 0.62) e.x = klemme(e.x + (e.spezZielX - e.x) * Math.min(1, dt * 5), 26, S.stufe.laenge - 30);
        if (q >= 0.62 && !bit(2)) {
          setz(2);
          S.shake = Math.max(S.shake, 18);
          partikel(e.x, BODEN - 10, "#ffd34a", 24, "stern", 360, { leuchten: true });
          partikel(e.x, BODEN - 10, "#b06bff", 16, "welle", 280, { leuchten: true });
        }
        treff(1, { q: 0.62, radius: 116, mult: 1.2, stoss: 280, reaktion: "flug", flug: true, flugHoehe: 400, iframes: 1.1, text: "THRON!", shake: 18 });
        if (e.phase === 2 && q >= 0.74 && !bit(8)) {
          setz(8);
          S.shake = Math.max(S.shake, 14);
          partikel(e.x, BODEN - 10, "#ffd34a", 14, "stern", 300, { leuchten: true });
          spezProjektil(e, "welle", { dx: 24, y: -10, vx: f * 330, vy: 0, grav: 0, radius: 34, r: 34, lebenT: 0.85, alterDauer: 0.85, schaden: e.schaden * 0.7, stoss: 250, iframes: 0.9, text: "BEBEN!", farbe: "#ffd34a" });
        }
        break;
      case "opa":
        if (q < 0.44) e.x = klemme(e.x + f * 110 * dt, 26, S.stufe.laenge - 30);
        treff(1, { q: 0.44, radius: 68, mult: 1.25, stoss: 230, reaktion: "wirbel", flug: true, flugHoehe: 330, iframes: 1, text: "KLONK!", shake: 12 });
        break;
      case "boxer":
        if (q < 0.44) e.x = klemme(e.x + f * 70 * dt, 26, S.stufe.laenge - 30);
        treff(1, { q: 0.44, radius: 64, mult: 1.15, stoss: 150, reaktion: "flug", flug: true, flugHoehe: 330, iframes: 1, text: "BOING!", shake: 12 });
        if (q >= 0.44 && !bit(2)) { setz(2); partikel(p.x, BODEN - 76, "#ffe14a", 12, "stern", 300, { leuchten: true }); }
        break;
      case "bodybuilder":
        if (q < 0.5) e.x = klemme(e.x + f * 66 * dt, 26, S.stufe.laenge - 30);
        treff(1, { q: 0.52, radius: 74, mult: 1.35, stoss: 420, reaktion: "flug", flug: true, flugHoehe: 440, iframes: 1.2, text: "WUMMS!", shake: 16 });
        break;
      case "punk":
        if (q <= 0.82) e.x = klemme(e.x + f * 430 * dt, 26, S.stufe.laenge - 30);
        e.spezFxT += dt;
        if (e.spezFxT > 0.07) { e.spezFxT = 0; partikel(e.x - f * 10, BODEN - 50, Math.random() < 0.5 ? "#ff4fa8" : "#b8ff3a", 2, "blitz", 100, { leuchten: true, groesse: 5, tempoMax: 90 }); }
        if (q >= 0.1 && q <= 0.8 && !bit(1) && Math.abs(p.x - e.x) < 56 && p.y > -90) {
          setz(1);
          spezTreffer(e, { radius: 58, mult: 1.05, stoss: 230, iframes: 0.9, text: "ZACK!", shake: 10 });
        }
        break;
      case "koch":
        treff(1, { q: 0.42, radius: 72, mult: 0.85, stoss: 180, iframes: 0.8, text: "PFANN!", shake: 9 });
        if (q >= 0.42 && !bit(2)) {
          setz(2);
          var kx = e.x + f * 26, kt = 0.82, kg = 900;
          spezProjektil(e, "essen", { dx: 26, y: -64, vx: (p.x - kx) / kt, vy: (64 - 0.5 * kg * kt * kt) / kt, grav: kg, radius: 22, r: 17, schaden: e.schaden * 0.8, stoss: 170, iframes: 0.8, text: "MATSCH!", farbe: "#b06432", drehV: f * 7 });
          partikel(kx, BODEN - 60, "#ffe28a", 10, "stern", 240, { leuchten: true });
        }
        break;
      case "ninja":
        treff(1, { q: 0.32, radius: 80, mult: 0.55, stoss: 170, iframes: 0.28, text: "WUSCH!", shake: 8 });
        treff(2, { q: 0.62, radius: 80, mult: 0.55, stoss: 170, iframes: 0.28, text: "WUSCH!", shake: 8 });
        break;
      case "anzug":
        treff(1, { q: 0.46, radius: 74, mult: 1.05, stoss: 200, iframes: 0.9, text: "KLATSCH!", shake: 10 });
        if (q >= 0.3 && !bit(2)) {
          setz(2);
          var nPaper = e.wut ? 5 : 3;
          for (var ai = 0; ai < nPaper; ai++) {
            var azx = e.x + f * 26, azt = 0.9 + ai * 0.05, ag = 380;
            var zielX = p.x + (ai - (nPaper - 1) / 2) * 26;
            spezProjektil(e, "papier", { dx: 26 + ai * 4, y: -60, vx: (zielX - azx) / azt, vy: (60 - 0.5 * ag * azt * azt) / azt, grav: ag, radius: 18, r: 14, schaden: e.schaden * 0.48, stoss: 120, iframes: 0.45, text: "FLATTER!", farbe: "#fff6dc", reaktion: "normal" });
          }
          partikel(e.x + f * 30, BODEN - 62, "#fff6dc", 10, "papier", 260, { drehV: 6 });
        }
        break;
      case "tuersteher":
        if (q <= 0.82) e.x = klemme(e.x + f * 440 * dt, 26, S.stufe.laenge - 30);
        e.spezFxT += dt;
        if (e.spezFxT > 0.05) { e.spezFxT = 0; partikel(e.x - f * 18, BODEN - 8, "#cfc4b0", 2, "rauch", 100, { groesse: 6, grav: -15, tempoMax: 90 }); }
        if (q >= 0.08 && q <= 0.82 && !bit(1) && Math.abs(p.x - e.x) < 68 && p.y > -40) {
          setz(1);
          spezTreffer(e, { radius: 70, mult: 1.3, stoss: 380, reaktion: "flug", iframes: 1.2, text: "RUMS!", shake: 14 });
        }
        break;
      case "rollschuhe":
        if (q <= 0.9) e.x = klemme(e.x + f * (q < 0.5 ? 410 : 450) * dt, 26, S.stufe.laenge - 30);
        if (q >= 0.14 && q <= 0.44 && !bit(1) && Math.abs(p.x - e.x) < 68) {
          setz(1);
          spezTreffer(e, { radius: 68, mult: 0.55, stoss: 170, iframes: 0.3, text: "ROLL!", shake: 8 });
        }
        if (q >= 0.5 && q <= 0.86 && !bit(2) && Math.abs(p.x - e.x) < 68) {
          setz(2);
          spezTreffer(e, { radius: 68, mult: 0.55, stoss: 170, iframes: 0.3, text: "ROLL!", shake: 8 });
        }
        e.spezFxT += dt;
        if (e.spezFxT > 0.05) { e.spezFxT = 0; partikel(e.x - f * 8, BODEN - 4, "#ffe14a", 1, "streifen", 60, { richtung: f > 0 ? Math.PI : 0, faecher: 0.4, laenge: 12, leuchten: true, grav: 0, tempoMin: 30, tempoMax: 70 }); }
        break;
      case "zauberer":
        treff(1, { q: 0.36, radius: 60, mult: 0.55, stoss: 190, iframes: 0.7, text: "ZWISCH!", shake: 8 });
        if (q >= 0.4 && !bit(2)) {
          setz(2);
          spezProjektil(e, "faust", { dx: 28, y: -62, vx: f * 430, vy: 0, grav: 0, radius: 32, r: 26, lebenT: 0.72, alterDauer: 0.72, schaden: e.schaden * 1.05, stoss: 250, reaktion: "flug", flug: true, flugHoehe: 350, iframes: 1, text: "HOKUS!", farbe: "#ff4fa8", drehV: 0, shake: 10 });
          partikel(e.x + f * 30, BODEN - 66, "#ffe14a", 16, "stern", 300, { leuchten: true });
        }
        break;
      case "kellner":
        treff(1, { q: 0.2, radius: 88, mult: 0.5, stoss: 170, iframes: 0.32, text: "SCHWIRR!", shake: 8 });
        treff(2, { q: 0.54, radius: 88, mult: 0.5, stoss: 170, iframes: 0.32, text: "SCHWIRR!", shake: 8 });
        if (q >= 0.52 && !bit(4)) {
          setz(4);
          var tx = e.x + f * 30, tt = 0.9, tg = 130;
          var tvx = (p.x - tx) / tt;
          if (Math.abs(tvx) < 220) tvx = f * 220;
          spezProjektil(e, "tablett", { dx: 30, y: -56, vx: tvx, vy: (56 - 0.5 * tg * tt * tt) / tt, grav: tg, radius: 26, r: 20, schaden: e.schaden * 0.9, stoss: 190, iframes: 0.8, text: "KLIRR!", farbe: "#c9d2dc", drehV: f * 9 });
          partikel(tx, BODEN - 56, "#9fe8e0", 10, "muenze", 260, { leuchten: true });
        }
        break;
      default: break;
    }
  }

  function updateGegnerSpezial(e, dt) {
    var sp = GEGNER_SPEZ[e.typ] || GEGNER_SPEZ.maedchen, p = S.spieler;
    if (!sp || !p) { beendeGegnerSpezial(e); return; }
    if (e.spezPhase === "vor") {
      e.spezT += dt;
      e.spezQ = klemme(e.spezT / sp.vor, 0, 1);
      if (e.typ === "oma") {
        e.facing = p.x >= e.x ? 1 : -1;
        if (Math.abs(p.x - e.x) > 84) e.x = klemme(e.x + e.facing * 430 * dt, 26, S.stufe.laenge - 30);
      } else if (e.typ === "ninja" && e.spezQ >= 0.5 && !e.spezTele) {
        e.spezTele = true;
        partikel(e.x, BODEN - 40, "#c9b8e8", 14, "rauch", 160, { groesse: 9, grav: -30 });
        e.x = klemme(p.x - p.facing * 74, 30, S.stufe.laenge - 34);
        e.facing = p.x >= e.x ? 1 : -1;
        partikel(e.x, BODEN - 40, "#b06bff", 14, "rauch", 180, { groesse: 10, grav: -30 });
        Ton.effekt("zisch");
      } else if (e.typ === "bodybuilder") {
        e.facing = p.x >= e.x ? 1 : -1;
      }
      if (e.spezT >= sp.vor) {
        e.spezPhase = "haupt";
        e.spezT = 0;
        e.spezQ = 0;
        e.zustand = "spezial";
        e.zustandT = 0;
        e.spezM = 0;
        e.spezFxT = 0;
        if (e.typ !== "ninja") e.facing = p.x >= e.x ? 1 : -1;
        e.spezZielX = p.x;
        spezHauptStart(e, sp);
      }
    } else if (e.spezPhase === "haupt") {
      e.spezT += dt;
      e.spezQ = klemme(e.spezT / sp.haupt, 0, 1);
      spezHauptUpdate(e, sp, dt);
      if (e.spezT >= sp.haupt) {
        e.spezPhase = "nach";
        e.spezT = 0;
        e.spezQ = 0;
        e.zustand = "spezialNach";
        e.zustandT = 0;
        Ton.effekt("gegnerNach", e.typ);
        feuere("bopnrumble:gegnerspezial", { typ: e.typ, name: e.spezName, phase: "nach", x: Math.round(e.x), boss: !!e.boss });
      }
    } else {
      e.spezT += dt;
      e.spezQ = klemme(e.spezT / sp.nach, 0, 1);
      if (e.spezT >= sp.nach) {
        beendeGegnerSpezial(e);
        feuere("bopnrumble:gegnerspezial", { typ: e.typ, name: e.spezName, phase: "ende", x: Math.round(e.x), boss: !!e.boss });
      }
    }
  }

  function neuerGegner(typ, x) {
    var t = LEVEL.TYPEN[typ];
    var haerte = S.stufe.haerte;
    var leben = t.leben * (t.boss ? 0.75 + haerte * 0.25 : haerte);
    var sp = GEGNER_SPEZ[typ] || {};
    var ki = t.ki || {};
    var basisAusholen = t.ausholen, basisErholen = t.erholen;
    return {
      typ: typ, name: t.name, x: x, hp: leben, maxHp: leben,
      facing: -1, lauf: Math.random() * 6, zustand: "gehen", zustandT: 0,
      hurtT: 0, tot: false, totT: 0, entfernt: false, weint: false, flieht: 0,
      tempo: t.tempo * S.stufe.tempo, reichweite: t.reichweite,
      schaden: t.schaden * haerte,
      ausholen: basisAusholen, erholen: basisErholen,
      ausholenBasis: basisAusholen, erholenBasis: basisErholen,
      punkte: Math.round(t.punkte * (0.85 + haerte * 0.15)),
      breite: t.breite, hoehe: t.hoehe, farbe: t.farbe, haut: t.haut, gurt: t.gurt,
      werfer: !!t.werfer, rasen: !!t.rasen, tief: !!t.tief, lang: !!t.lang,
      bauch: !!t.bauch, boss: !!t.boss, hatGeworfen: 0,
      spezName: t.spezial || "", spezFarbe: sp.farbe || "#ffd34a",
      spezAktiv: false, spezPhase: null, spezQ: 0, spezT: 0, spezM: 0, spezFxT: 0,
      spezCd: sp.start != null && typ !== "maedchen" ? sp.start + Math.random() * 0.5 : 99,
      spezZielX: x, spezStartX: x, spezTele: false,
      ki: ki, iFrames: 0, blockCd: 0, blockT: 0, dodgeCd: 0.6 + Math.random() * 0.7,
      comboLeft: 0, comboIdx: 0, konterFlag: false, wut: false,
      seite: Math.random() < 0.5 ? -1 : 1, umrundT: 1.6 + Math.random() * 2.2,
      lueckeT: 0, lauerT: 0, unruheT: 0, unruheDir: 1,
      cd: 0.35 + Math.random() * 0.55,
      vx: 0, letzteX: x, kbV: 0, flugT: 0, flugY: 0, flugVy: 0,
      taumelT: 0, phase: 1, warteT: 0, tempoVar: 0.9 + Math.random() * 0.22
    };
  }

  function updateWellen() {
    var st = S.stufe;
    while (S.wellenIndex < st.wellen.length && S.spieler.x > st.wellen[S.wellenIndex].bei) {
      var w = st.wellen[S.wellenIndex];
      for (var i = 0; i < w.typen.length; i++) {
        var basis = S.spieler.x + 520 + i * 105;
        var x = Math.min(st.laenge - 50, basis);
        var tp = LEVEL.TYPEN[w.typen[i]] || {};
        if (tp.ki && tp.ki.kreisen && S.spieler.x > 620 && Math.random() < 0.38) {
          x = Math.max(46, S.spieler.x - 330 - i * 70);
        } else if (tp.ki && tp.ki.kreisen && S.spieler.x > 980 && Math.random() < 0.22) {
          x = Math.max(46, S.spieler.x - 180);
        }
        S.gegner.push(neuerGegner(w.typen[i], x));
        if (tp.boss) {
          S.bossIntro = { name: tp.name, sub: "BOSS · " + st.name, spez: tp.spezial || "", farbe: tp.farbe || "#ffd34a", t: 0, dauer: 2.4 };
          S.shake = Math.max(S.shake, 12);
          S.blitz = Math.max(S.blitz, 0.14);
          S.blitzFarbe = "#ffd76a";
          Ton.effekt("spezial");
        }
      }
      S.wellenIndex++;
      Ton.effekt("menu");
    }
  }

  function updateGegner(dt) {
    var p = S.spieler;
    for (var i = 0; i < S.gegner.length; i++) {
      var e = S.gegner[i];
      if (e.entfernt) continue;
      e.vx = dt > 0 ? (e.x - (e.letzteX != null ? e.letzteX : e.x)) / dt : 0;
      e.letzteX = e.x;
      e.lauf += dt;
      e.zustandT += dt;
      if (e.warteT > 0) e.warteT -= dt;
      if (e.hurtT > 0) e.hurtT -= dt;
      if (e.iFrames > 0) e.iFrames -= dt;
      if (e.blockT > 0) e.blockT -= dt;
      if (e.blockCd > 0) e.blockCd -= dt;
      if (e.dodgeCd > 0) e.dodgeCd -= dt;
      if (e.spezCd > 0) e.spezCd -= dt;
      if (e.umrundT > 0) e.umrundT -= dt;
      if (e.unruheT > 0) e.unruheT -= dt;

      if (e.tot) {
        e.totT += dt;
        if (e.totT > 0.72) e.entfernt = true;
        continue;
      }

      if (e.boss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) bossWut(e);

      if (e.zustand === "flug") {
        e.flugT = (e.flugT || 0) + dt;
        e.flugY = (e.flugY || 0) + (e.flugVy || 0) * dt;
        e.flugVy = (e.flugVy || 0) + 1250 * dt;
        e.x = klemme(e.x + (e.kbV || 0) * dt, 26, S.stufe.laenge - 30);
        e.kbV = (e.kbV || 0) * Math.pow(0.12, dt);
        if (e.flugY >= 0 && e.flugT > 0.1) {
          e.flugY = 0; e.flugVy = 0; e.flugT = 0;
          e.zustand = "taumel"; e.zustandT = 0; e.taumelT = 0.62;
          e.kbV = (e.kbV || 0) * 0.25;
          S.shake = Math.max(S.shake, 5);
          partikel(e.x, BODEN - 6, "#d9c9a8", 8, "rauch", 140, { groesse: 7, grav: -30 });
          zeigeText("PLATSCH!", e.x, BODEN - e.hoehe - 22, "#ffe28a", 18);
        }
        continue;
      }
      if (e.zustand === "taumel") {
        e.taumelT = Math.max(0, (e.taumelT || 0) - dt);
        e.x = klemme(e.x + (e.kbV || 0) * dt, 26, S.stufe.laenge - 30);
        e.kbV = (e.kbV || 0) * Math.pow(0.02, dt);
        if (e.taumelT <= 0) { e.zustand = "gehen"; e.zustandT = 0; e.cd = Math.max(e.cd, 0.32); }
        continue;
      }
      if (e.kbV) {
        e.x = klemme(e.x + e.kbV * dt, 26, S.stufe.laenge - 30);
        e.kbV *= Math.pow(0.04, dt);
        if (Math.abs(e.kbV) < 8) e.kbV = 0;
      }

      if (e.typ === "maedchen") {
        if (e.spezAktiv) { updateGegnerSpezial(e, dt); continue; }
        if (e.weint) {
          e.flieht -= dt;
          e.x += 210 * dt;
          e.facing = 1;
          if (e.flieht <= 0) e.entfernt = true;
        } else {
          e.x += 42 * dt;
          e.facing = 1;
          if (e.x > S.kamera + W + 80) e.entfernt = true;
        }
        continue;
      }

      if (e.hurtT > 0) continue;

      if (e.spezAktiv) { updateGegnerSpezial(e, dt); continue; }

      var dx = p.x - e.x;
      var dist = Math.abs(dx);
      e.facing = dx >= 0 ? 1 : -1;
      e.cd = Math.max(0, e.cd - dt);
      var ki = e.ki || {};

      if (e.zustand === "hurt") {
        e.zustand = "gehen";
        e.zustandT = 0;
      }

      /* Ausweichen: springt bei beginnendem Spielerangriff zurück */
      if (e.zustand !== "ausweichen" && e.zustand !== "ausholen" && e.zustand !== "erholen" &&
          e.zustand !== "ansatz" && e.zustand !== "rasen") {
        if (p.angriff && p.angriff.t < 0.16 && dist < 135 && e.dodgeCd <= 0 && (ki.dodge || 0) > 0 && Math.random() < ki.dodge * 0.55) {
          e.zustand = "ausweichen";
          e.zustandT = 0;
          e.iFrames = 0.27;
          e.dodgeCd = 1.3 + Math.random() * 1.2;
          e.blockT = 0;
          e.comboLeft = 0;
          e.ausholen = e.ausholenBasis;
          e.erholen = e.erholenBasis;
          Ton.effekt("ausweichen");
          feuere("bopnrumble:gegneraktion", { typ: e.typ, aktion: "ausweichen" });
          partikel(e.x, BODEN - 16, "#cfe8f4", 6, "rauch", 140, { grav: -20, groesse: 5 });
          continue;
        }
      }
      if (e.zustand === "ausweichen") {
        if (e.zustandT < 0.19) e.x = klemme(e.x - e.facing * 190 * dt, 26, S.stufe.laenge - 30);
        if (e.zustandT >= 0.32) { e.zustand = "gehen"; e.zustandT = 0; }
        continue;
      }

      /* Spezialmove starten, sobald Abklingzeit und Reichweite passen */
      var sp = GEGNER_SPEZ[e.typ];
      if (e.zustand === "gehen" && sp && e.spezCd <= 0 && dist <= sp.ruf && !e.weint) {
        starteGegnerSpezial(e);
        continue;
      }

      if (e.zustand === "ausholen") {
        if (e.zustandT >= e.ausholen) {
          if (e.werfer) werfeGegnerProjektil(e);
          else gegnerSchlag(e, dist);
          e.zustand = "erholen";
          e.zustandT = 0;
          e.cd = e.erholen * gegnerTakt(e);
        }
        continue;
      }

      if (e.zustand === "ansatz") {
        if (e.zustandT >= 0.62) {
          e.zustand = "rasen";
          e.zustandT = 0;
          e.hatGeworfen = 0;
          Ton.effekt("zisch");
        }
        continue;
      }

      if (e.zustand === "rasen") {
        e.x += e.facing * 430 * dt;
        e.x = klemme(e.x, 26, S.stufe.laenge - 30);
        if (e.hatGeworfen === 0 && Math.abs(p.x - e.x) < 54 && p.y > -24) {
          e.hatGeworfen = 1;
          schadeSpieler(e.schaden, "rowdy", { reaktion: "stoss", stoss: e.facing * 90 });
        }
        if (e.zustandT > 0.9) {
          e.zustand = "erholen";
          e.zustandT = 0;
          e.erholen = e.erholenBasis;
          e.ausholen = e.ausholenBasis;
          e.cd = e.erholenBasis * gegnerTakt(e) * 1.15;
        }
        continue;
      }

      if (e.zustand === "erholen") {
        if (e.zustandT >= e.erholen) {
          e.zustand = "gehen";
          e.zustandT = 0;
          if (e.comboLeft > 0) {
            e.cd = 0;
          } else {
            e.ausholen = e.ausholenBasis;
            e.erholen = e.erholenBasis;
          }
        }
        continue;
      }

      /* gehen: entscheiden und laufen */
      var temp = gegnerTempo(e);
      if (e.warteT > 0 && !e.werfer && !e.rasen && dist < e.reichweite + 54) e.x -= e.facing * temp * 0.55 * dt;
      if (e.comboLeft > 0) {
        if (dist <= e.reichweite + 38 && !e.werfer && !e.rasen) {
          starteNormalenAngriff(e);
          continue;
        }
        e.comboLeft = 0;
        e.comboIdx = 0;
        e.ausholen = e.ausholenBasis;
        e.erholen = e.erholenBasis;
      }
      if (ki.unruhig && dist > e.reichweite * 0.78) {
        if (e.unruheT <= 0) {
          e.unruheDir = -(e.unruheDir || 1);
          e.unruheT = 0.24 + Math.random() * 0.3;
        }
        e.x += e.unruheDir * temp * 0.55 * dt;
      }

      if (e.rasen) {
        if (dist < 470 && dist > 80 && e.cd <= 0) {
          e.zustand = "ansatz";
          e.zustandT = 0;
          continue;
        }
        if (dist > 60) e.x += e.facing * temp * dt;
      } else if (e.werfer) {
        if (dist < 330 && dist > 130) {
          if (e.cd <= 0) starteNormalenAngriff(e);
        } else if (dist >= 330) {
          e.x += e.facing * temp * dt;
        } else if (dist <= 110) {
          e.x -= e.facing * temp * 0.55 * dt;
        }
      } else if (ki.lauerer) {
        if (S.lueckeT > 0 && dist < 250) e.lauerT = 0.55;
        if (e.lauerT > 0) {
          e.lauerT -= dt;
          if (dist > e.reichweite * 0.72) e.x += e.facing * temp * 1.55 * dt;
          if (dist <= e.reichweite + 18 && e.cd <= 0) starteNormalenAngriff(e);
        } else if (p.angriff) {
          if (dist < 175) e.x -= e.facing * temp * 0.8 * dt;
        } else if (dist < 125 && e.cd > 0.15) {
          e.x -= e.facing * temp * 0.55 * dt;
        } else if (dist > 190) {
          e.x += e.facing * temp * dt;
        } else if (dist <= e.reichweite + 16 && e.cd <= 0) {
          starteNormalenAngriff(e);
        } else if (dist > e.reichweite + 16) {
          e.x += e.facing * temp * 0.4 * dt;
        }
      } else if (ki.kreisen) {
        if (e.umrundT <= 0 && dist < 140 && e.cd > 0.2) {
          e.seite = -e.seite;
          e.umrundT = 2.0 + Math.random() * 2.0;
        }
        if (dist > e.reichweite * 0.78) {
          e.x += e.facing * temp * dt;
          if (dist < 130) {
            var zx = p.x + e.seite * 48;
            e.x += Math.sign(zx - e.x) * temp * 0.45 * dt;
          }
        } else if (e.cd <= 0 && dist < e.reichweite + 16) {
          starteNormalenAngriff(e);
        } else if (e.cd > 0.2) {
          var zx2 = p.x + e.seite * 66;
          if (Math.abs(e.x - zx2) > 7) e.x += Math.sign(zx2 - e.x) * temp * 0.8 * dt;
        }
      } else {
        if (dist > e.reichweite * 0.78) {
          e.x += e.facing * temp * dt;
        } else if (e.cd <= 0 && dist < e.reichweite + 16) {
          starteNormalenAngriff(e);
        }
      }
      e.x = klemme(e.x, 26, S.stufe.laenge - 30);
    }

    /* leichte Abstoßung, damit Gegner nicht ineinander stehen */
    for (var a = 0; a < S.gegner.length; a++) {
      var ea = S.gegner[a];
      if (ea.entfernt || ea.tot || ea.spezAktiv) continue;
      for (var b = a + 1; b < S.gegner.length; b++) {
        var eb = S.gegner[b];
        if (eb.entfernt || eb.tot || eb.spezAktiv) continue;
        var d = eb.x - ea.x;
        if (Math.abs(d) < 34 && Math.abs(d) > 0.01) {
          var schub = (34 - Math.abs(d)) * 0.5 * dt * 60;
          ea.x -= Math.sign(d) * schub;
          eb.x += Math.sign(d) * schub;
          ea.x = klemme(ea.x, 26, S.stufe.laenge - 30);
          eb.x = klemme(eb.x, 26, S.stufe.laenge - 30);
        }
      }
    }
    S.gegner = S.gegner.filter(function (e) { return !e.entfernt; });
  }

  function gegnerSchlag(e, dist) {
    var p = S.spieler;
    if (dist > e.reichweite + 26) return;
    if (e.tief) {
      if (p.y < -26) return;
    } else if (p.ducken && p.y >= 0) {
      return;
    }
    if (p.y < -110) return;
    schadeSpieler(e.schaden, e.typ);
  }

  function werfeGegnerProjektil(e) {
    var art = e.typ === "oma" ? "handtasche" : "flasche";
    S.projekte.push({
      art: art, x: e.x + e.facing * 22, y: -62, vx: e.facing * 260,
      vy: -110, dreh: 0, drehV: e.facing * 9, schaden: e.schaden,
      freundlich: false, entfernt: false, landed: false
    });
    Ton.effekt("zisch");
  }

  /* -------------------------------------------------------- Projektile etc. */
  function updateProjekte(dt) {
    var p = S.spieler;
    for (var i = 0; i < S.projekte.length; i++) {
      var q = S.projekte[i];
      if (q.entfernt) continue;
      if (q.alter != null) q.alter = Math.min(1, q.alter + dt / (q.alterDauer || 1));
      if (q.lebenT != null) {
        q.lebenT -= dt;
        if (q.lebenT <= 0) {
          partikel(q.x, BODEN + Math.min(0, q.y), q.farbe || "#ffd34a", 8, "punkt", 150);
          q.entfernt = true;
          continue;
        }
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += (q.grav != null ? q.grav : 900) * dt;
      q.dreh += (q.drehV || 0) * dt;

      if (q.y >= 0) {
        if (q.freundlich && q.art === "bombe") {
          S.bomben.push({ x: q.x, y: 0, vy: 0, fuse: 3, landed: true, defused: false, entfernt: false, beep: 0 });
          q.entfernt = true;
          Ton.effekt("zisch");
          continue;
        }
        if (q.freundlich) {
          q.y = 0;
          q.vx = 0;
          q.vy = 0;
          q.landed = true;
          q.leben = 12;
        } else {
          q.entfernt = true;
          partikel(q.x, BODEN - 6, "#d9c9a8", 7, "punkt", 170);
          Ton.effekt("zisch");
          continue;
        }
      }

      var qRad = q.radius || 30;
      var qY = q.y > -110 && q.y < 10;
      if (q.groundOnly && p.y < -26) qY = false;
      if (!q.freundlich && qY && Math.abs(q.x - p.x) < qRad) {
        var qdir = q.vx >= 0 ? 1 : -1;
        schadeSpieler(q.schaden || 10, q.quelle || "wurf", {
          reaktion: q.reaktion || "stoss",
          stoss: q.stoss ? qdir * q.stoss : 0,
          flug: q.flug || 0,
          iframes: q.iframes,
          text: q.text,
          farbe: q.farbe,
          shake: q.shake
        });
        q.entfernt = true;
        partikel(q.x, BODEN + Math.min(0, q.y), q.farbe || "#ffd34a", 8, "stern", 220, { leuchten: true });
        continue;
      }

      if (q.freundlich && q.art === "herz" && q.landed) {
        q.leben -= dt;
        if (q.leben <= 0) { q.entfernt = true; continue; }
        if (Math.abs(q.x - p.x) < 38 && p.y > -22) {
          p.hp = Math.min(p.maxHp, p.hp + 35);
          S.punkte += 50;
          zeigeText("+35 ENERGIE", q.x, BODEN - 90, "#8fd0a8", 20);
          partikel(q.x, BODEN - 40, "#ff9ec4", 12, "stern", 220);
          Ton.effekt("herz");
          q.entfernt = true;
        }
      }
    }
    S.projekte = S.projekte.filter(function (q) { return !q.entfernt; });
  }

  function updateBomben(dt) {
    var p = S.spieler;
    for (var i = 0; i < S.bomben.length; i++) {
      var b = S.bomben[i];
      if (b.entfernt) continue;
      if (!b.landed) {
        b.y += b.vy * dt;
        b.vy += 900 * dt;
        if (b.y >= 0) { b.y = 0; b.landed = true; b.fuse = 3; Ton.effekt("zisch"); }
        continue;
      }
      if (b.defused) {
        b.defuseT = (b.defuseT || 0) + dt;
        if (b.defuseT > 0.8) b.entfernt = true;
        continue;
      }
      b.fuse -= dt;
      b.beep = (b.beep || 0) - dt;
      if (b.beep <= 0) {
        b.beep = b.fuse < 1 ? 0.16 : b.fuse < 2 ? 0.38 : 0.7;
        Ton.effekt("zeit");
      }
      if (Math.abs(b.x - p.x) < 28 && p.y > -24) {
        explodiereBombe(b, true);
        continue;
      }
      if (b.fuse <= 0) {
        explodiereBombe(b, false);
      }
    }
    S.bomben = S.bomben.filter(function (b) { return !b.entfernt; });
  }

  function explodiereBombe(b, gefangen) {
    b.entfernt = true;
    S.shake = Math.max(S.shake, 18);
    S.blitz = 0.2;
    Ton.effekt("bombe");
    partikel(b.x, BODEN - 18, "#ff8a3a", 24, "stern", 430);
    partikel(b.x, BODEN - 10, "#3a3a40", 10, "punkt", 260);
    if (gefangen) {
      zeigeText("BOMBE GEFANGEN!", b.x, BODEN - 120, "#ff8a8a", 28);
      S.leben--;
      var p = S.spieler;
      p.hp = Math.max(45, p.hp);
      p.unverwundbar = 2.4;
      p.angriff = null;
      if (S.leben <= 0) { spielVorbei("bombe"); return; }
    } else {
      if (Math.abs(b.x - S.spieler.x) < 86) schadeSpieler(26, "bombe");
    }
  }

  function bombeEntschaerfen() {
    if (S.phase !== "spiel" || !S.spieler) return false;
    var p = S.spieler;
    for (var i = 0; i < S.bomben.length; i++) {
      var b = S.bomben[i];
      if (b.entfernt || b.defused || !b.landed) continue;
      if (Math.abs(b.x - p.x) < 62) {
        b.defused = true;
        b.fuse = 0;
        b.defuseT = 0;
        S.punkte += 300;
        zeigeText("+300 ENTSCHÄRFT", b.x, BODEN - 100, "#8fd0a8", 22);
        partikel(b.x, BODEN - 30, "#8fd0a8", 10, "stern", 180);
        Ton.effekt("defuse");
        return true;
      }
    }
    return false;
  }

  function updateBeute(dt) {
    var p = S.spieler;
    for (var i = 0; i < S.beute.length; i++) {
      var d = S.beute[i];
      d.t += dt;
      if (!d.gelandet) {
        d.y += d.vy * dt;
        d.vy += 700 * dt;
        if (d.y >= 0) { d.y = 0; d.gelandet = true; d.vy = 0; }
        continue;
      }
      if (d.t > 18) { d.entfernt = true; continue; }
      if (Math.abs(d.x - p.x) < 38 && p.y > -24) {
        d.entfernt = true;
        S.waffen++;
        S.punkte += 25;
        zeigeText("WAFFE +1", d.x, BODEN - 80, "#e8c24a", 18);
        Ton.effekt("muenze");
      }
    }
    S.beute = S.beute.filter(function (d) { return !d.entfernt; });
  }

  function updateHelfer(dt) {
    if (S.helfer) {
      var h = S.helfer;
      h.lauf += dt;
      if (h.phase === "kommen") {
        h.facing = -1;
        h.x -= 125 * dt;
        if (h.x <= S.spieler.x + 250) {
          h.phase = "werfen";
          h.timer = 0;
        }
      } else if (h.phase === "werfen") {
        h.timer += dt;
        h.wurf = Math.min(1, h.timer / 0.55);
        if (h.timer >= 0.55) {
          werfeHelferItem(h);
          h.phase = "gehen";
          h.facing = 1;
          h.wurf = 0;
        }
      } else {
        h.facing = 1;
        h.x += 135 * dt;
        if (h.x > S.kamera + W + 90) S.helfer = null;
      }
      return;
    }
    S.helferTimer -= dt;
    if (S.helferTimer <= 0 && S.gegner.length > 0) {
      S.helferTimer = 17 + Math.random() * 6;
      S.helfer = { x: S.kamera + W + 70, facing: -1, lauf: 0, phase: "kommen", timer: 0, wurf: 0 };
    }
  }

  function werfeHelferItem(h) {
    var p = S.spieler;
    var bombe = S.levelNr >= 4 && Math.random() < (p.hp < 45 ? 0.25 : 0.5);
    var ziel = klemme(p.x + (bombe ? 46 : 18), 50, S.stufe.laenge - 60);
    var vx = (ziel - h.x) / 0.8;
    S.projekte.push({
      art: bombe ? "bombe" : "herz", x: h.x, y: -78, vx: vx, vy: -250,
      dreh: 0, drehV: 0, freundlich: true, entfernt: false, landed: false,
      leben: 12
    });
    Ton.effekt(bombe ? "zisch" : "herz");
  }

  function spezialFunken(p, ziele, a) {
    var nr = S.levelNr;
    var stil = GR.spezialStil ? GR.spezialStil(nr) : { farbe: "#ffd34a", farbe2: "#ffffff" };
    var x = p.x + p.facing * 22;
    var y = BODEN - 58;
    partikel(p.x, BODEN - 44, stil.farbe, 1, "ring", 0, {
      radius: a.radius, leben: 0.42, max: 0.42, groesse: 16, leuchten: true
    });
    if (nr === 1) {
      partikel(x, y, stil.farbe, 18, "wirbel", 300, { leuchten: true, tempoMin: 120, tempoMax: 390 });
      partikel(x, y, stil.farbe2, 10, "stern", 220, { leuchten: true });
    } else if (nr === 2) {
      partikel(x, y, stil.farbe, 12, "tuete", 330, { leuchten: false, faecher: 2.4, richtung: p.facing > 0 ? 0 : Math.PI, drehV: 8 });
      partikel(x, y, stil.farbe2, 12, "wirbel", 260, { leuchten: true });
      partikel(x, y, "#ffffff", 8, "punkt", 260, { leuchten: true });
    } else if (nr === 3) {
      partikel(x, y, stil.farbe, 16, "streifen", 420, { richtung: p.facing > 0 ? 0 : Math.PI, faecher: 0.9, laenge: 20, leuchten: true });
      partikel(x + p.facing * 12, y, stil.farbe2, 12, "stern", 240, { leuchten: true });
      partikel(x, y, "#ffffff", 8, "punkt", 340, { leuchten: true });
    } else if (nr === 4) {
      partikel(x, y, stil.farbe, 16, "splitter", 340, { leuchten: true, drehV: 8 });
      partikel(x, BODEN - 12, "#b9c6cc", 10, "rauch", 180, { grav: -20, tempoMax: 160, groesse: 8 });
      partikel(x, y, stil.farbe2, 10, "stern", 280, { leuchten: true });
    } else if (nr === 5) {
      partikel(x, y, stil.farbe, 10, "note", 300, { leuchten: true, tempoMin: 120, tempoMax: 340, drehV: 4 });
      partikel(x, y, stil.farbe2, 10, "note", 300, { leuchten: true, tempoMin: 120, tempoMax: 340, drehV: -4 });
      partikel(x, y, "#fff2b0", 12, "stern", 260, { leuchten: true });
      partikel(x, y, stil.farbe, 12, "splitter", 300, { leuchten: true, faecher: 6.28, drehV: 7 });
    } else if (nr === 6) {
      partikel(x, y, stil.farbe, 18, "streifen", 460, { richtung: -Math.PI / 2, faecher: 0.65, laenge: 22, leuchten: true, grav: 140 });
      partikel(x, y, stil.farbe2, 14, "stern", 280, { leuchten: true });
      partikel(x, y, "#ffffff", 8, "punkt", 300, { leuchten: true });
    } else if (nr === 7) {
      partikel(x, y, stil.farbe, 18, "flamme", 340, { leuchten: true, richtung: p.facing > 0 ? 0 : Math.PI, faecher: 1.5, grav: -90 });
      partikel(x, y, stil.farbe2, 14, "flamme", 260, { leuchten: true, richtung: p.facing > 0 ? 0 : Math.PI, faecher: 1.8, grav: -120 });
      partikel(x + p.facing * 18, y, "#ffd34a", 12, "stern", 280, { leuchten: true });
    } else if (nr === 8) {
      partikel(x, y, stil.farbe, 12, "streifen", 360, { richtung: p.facing > 0 ? 0 : Math.PI, faecher: 0.8, laenge: 18, leuchten: true });
      partikel(x, BODEN - 14, "#8a939a", 12, "rauch", 200, { grav: -30, tempoMax: 170, groesse: 9 });
      partikel(x, y, stil.farbe2, 10, "stern", 300, { leuchten: true });
      partikel(p.x - p.facing * 16, BODEN - 30, "#596168", 8, "splitter", 240, { leuchten: true });
    } else {
      partikel(p.x, y, stil.farbe, 24, "stern", 460, { leuchten: true, tempoMin: 100, tempoMax: 500 });
      partikel(p.x, y, stil.farbe2, 16, "streifen", 520, { leuchten: true, laenge: 18 });
      partikel(p.x, y, "#ffffff", 12, "welle", 320, { leuchten: true });
      partikel(p.x, BODEN - 44, stil.farbe2, 1, "ring", 0, {
        radius: a.radius * 0.72, leben: 0.36, max: 0.36, groesse: 14, leuchten: true
      });
    }
  }

  function partikel(x, y, farbe, anzahl, art, streuung, optionen) {
    var opt = optionen || {};
    for (var i = 0; i < anzahl; i++) {
      var w = opt.richtung != null
        ? opt.richtung + (Math.random() - 0.5) * (opt.faecher || 0.5)
        : Math.random() * Math.PI * 2;
      var vMin = opt.tempoMin != null ? opt.tempoMin : 40;
      var vMax = opt.tempoMax != null ? opt.tempoMax : 40 + (streuung || 200);
      var v = vMin + Math.random() * (vMax - vMin);
      var leben = opt.leben != null ? opt.leben : 0.45 + Math.random() * 0.4;
      var teil = {
        x: x, y: y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 70,
        leben: leben, max: opt.max != null ? opt.max : leben,
        farbe: farbe, art: art || "punkt", groesse: opt.groesse != null ? opt.groesse : art === "ring" ? 8 : 2 + Math.random() * 4,
        dreh: opt.dreh != null ? opt.dreh : Math.random() * 6,
        drehV: opt.drehV != null ? opt.drehV : 0,
        laenge: opt.laenge != null ? opt.laenge : 10,
        radius: opt.radius != null ? opt.radius : 0,
        grav: opt.grav != null ? opt.grav : 520,
        leuchten: !!opt.leuchten
      };
      S.partikel.push(teil);
    }
  }

  function updatePartikel(dt) {
    for (var i = 0; i < S.partikel.length; i++) {
      var p = S.partikel[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.grav != null ? p.grav : 520) * dt;
      p.vx *= 0.985;
      p.dreh += (p.drehV || 0) * dt;
      p.leben -= dt;
    }
    S.partikel = S.partikel.filter(function (p) { return p.leben > 0; });
  }

  function zeigeText(text, x, y, farbe, groesse) {
    /* Neue Meldung nach oben ausweichen lassen, statt alte zu überdecken. */
    var yy = y;
    for (var schritt = 0; schritt < 8; schritt++) {
      var frei = true;
      for (var i = 0; i < S.texte.length; i++) {
        var t = S.texte[i];
        if (Math.abs(t.x - x) < 170 && Math.abs(t.y - yy) < 32) { frei = false; break; }
      }
      if (frei) break;
      yy -= 32;
    }
    S.texte.push({
      text: text, x: x, y: yy, farbe: farbe || "#ffffff", groesse: groesse || 26,
      leben: 0.9, max: 0.9, dreh: (Math.random() - 0.5) * 0.16
    });
    if (S.texte.length > 12) S.texte.splice(0, S.texte.length - 12);
  }

  function updateTexte(dt) {
    for (var i = 0; i < S.texte.length; i++) {
      var t = S.texte[i];
      t.y -= 34 * dt;
      t.leben -= dt;
    }
    S.texte = S.texte.filter(function (t) { return t.leben > 0; });
  }

  function updateKamera(dt) {
    var ziel = klemme(S.spieler.x - 360, 0, S.stufe.laenge - W);
    S.kamera += (ziel - S.kamera) * Math.min(1, dt * 7);
  }

  function updateSpieler(dt) {
    var p = S.spieler;
    p.zustandT += dt;
    p.lauf += dt * (Tasten.links || Tasten.rechts ? 1.25 : 0.5);
    if (p.trefferT > 0) p.trefferT = Math.max(0, p.trefferT - dt);
    if (p.unverwundbar > 0) p.unverwundbar -= dt;
    if (p.spezialCd > 0) p.spezialCd = Math.max(0, p.spezialCd - dt);
    if (p.spezialGlut > 0) p.spezialGlut = Math.max(0, p.spezialGlut - dt);

    var gehalten = Tasten.ducken && p.y >= 0;
    if (p.angriff) {
      // Aus der Duckhaltung bleibt die Haltung gehalten, bis losgelassen wird.
      if (p.angriff.geduckt) p.ducken = gehalten;
      p.angriff.t += dt;
      if (!p.angriff.getroffen && p.angriff.t >= p.angriff.schlag) trefferPruefen();
      if (p.angriff.t >= p.angriff.dauer) {
        p.angriff = null;
        p.zustandT = 0;
        S.lueckeT = 0.55;
        p.ducken = gehalten;
        p.zustand = gehalten ? "ducken" : p.y < 0 ? "springen" : "idle";
      }
    } else {
      var duck = gehalten;
      p.ducken = duck;
      if (!duck) {
        var dir = (Tasten.rechts ? 1 : 0) - (Tasten.links ? 1 : 0);
        if (dir !== 0) {
          p.facing = dir;
          p.x += dir * 248 * dt;
          p.zustand = p.y < 0 ? "springen" : "gehen";
        } else {
          p.zustand = p.y < 0 ? "springen" : "idle";
        }
      } else {
        p.zustand = "ducken";
      }
    }

    p.duckW += (((p.ducken && p.y >= 0) ? 1 : 0) - p.duckW) * Math.min(1, dt * 22);
    p.x = klemme(p.x, 42, S.stufe.laenge - 52);

    if (p.y < 0 || p.vy !== 0) {
      p.y += p.vy * dt;
      p.vy += 1750 * dt;
      if (p.y >= 0) {
        p.y = 0;
        p.vy = 0;
        if (p.zustand === "springen") p.zustand = "idle";
      }
    }
  }

  function springen() {
    var p = S.spieler;
    if (S.phase !== "spiel" || !p || p.angriff || p.y < 0 || p.ducken) return false;
    p.vy = -520;
    p.y = -1;
    p.zustand = "springen";
    p.zustandT = 0;
    Ton.effekt("sprung");
    return true;
  }

  /* -------------------------------------------------------------- Ablauf */
  function aktualisiere(dt) {
    if (S.hitstop > 0) {
      S.hitstop -= dt;
      dt *= 0.14;
    }
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 34);
    if (S.blitz > 0) S.blitz = Math.max(0, S.blitz - dt * 2.2);
    if (S.comboTimer > 0) {
      S.comboTimer -= dt;
      if (S.comboTimer <= 0) S.combo = 0;
    }
    if (S.hinweis > 0) S.hinweis -= dt;
    if (S.lueckeT > 0) S.lueckeT = Math.max(0, S.lueckeT - dt);
    if (S.spezBanner) { S.spezBanner.t += dt; if (S.spezBanner.t >= S.spezBanner.dauer) S.spezBanner = null; }
    if (S.spielerBanner) { S.spielerBanner.t += dt; if (S.spielerBanner.t >= S.spielerBanner.dauer) S.spielerBanner = null; }
    if (S.bossIntro) { S.bossIntro.t += dt; if (S.bossIntro.t >= S.bossIntro.dauer) S.bossIntro = null; }

    S.zeit -= dt;
    if (S.zeit <= 0) {
      zeitAus();
      return;
    }

    updateSpieler(dt);
    updateWellen();
    updateGegner(dt);
    if (S.phase !== "spiel") return;
    updateProjekte(dt);
    if (S.phase !== "spiel") return;
    updateBomben(dt);
    if (S.phase !== "spiel") return;
    updateBeute(dt);
    updateHelfer(dt);
    updatePartikel(dt);
    updateTexte(dt);
    updateKamera(dt);

    var offen = S.wellenIndex >= S.stufe.wellen.length;
    if (offen) {
      for (var i = 0; i < S.gegner.length; i++) {
        var e = S.gegner[i];
        if (!e.entfernt && !e.tot && e.typ !== "maedchen") { offen = false; break; }
      }
    }
    S.ausgangOffen = offen;

    if (offen && S.spieler.x > S.stufe.laenge - 112) {
      buehneGeschafft();
      return;
    }
    if (!offen && S.spieler.x > S.stufe.laenge - 150 && S.hinweis <= 0) {
      S.hinweis = 4;
      zeigeText("ERST DIE STRASSE FREIRÄUMEN!", S.spieler.x, BODEN - 150, "#ffd34a", 20);
    }

    hudAktualisieren();
  }

  function naechsterGegner(maxAbstand) {
    var p = S.spieler;
    if (!p) return null;
    var best = null, bd = maxAbstand == null ? Infinity : maxAbstand;
    for (var i = 0; i < S.gegner.length; i++) {
      var e = S.gegner[i];
      if (e.entfernt || e.tot || e.typ === "maedchen") continue;
      var d = Math.abs(e.x - p.x);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function hudAktualisieren() {
    if (!S.spieler || !S.stufe) return;
    var p = S.spieler;
    if (hudLevel) hudLevel.textContent = S.levelNr + " · " + S.stufe.name;
    if (hudZeit) hudZeit.textContent = zeitText(Math.max(0, S.zeit));
    if (hudPunkte) hudPunkte.textContent = String(S.punkte);
    if (hudLeben) {
      var voll = Math.max(0, Math.min(5, S.leben));
      hudLeben.textContent = "●".repeat(voll) + "○".repeat(5 - voll);
    }
    if (hudEnergie) hudEnergie.style.width = klemme(p.hp, 0, 100) + "%";
    if (hudCombo) hudCombo.textContent = "×" + serie();
    if (hudSpezial) hudSpezial.textContent = p.spezialCd > 0 ? runde(p.spezialCd, 1).toFixed(1).replace(".", ",") + " s" : "bereit";
    if (hudFortschritt) hudFortschritt.style.width = klemme((p.x / (S.stufe.laenge - 90)) * 100, 0, 100) + "%";
    if (hudTuer) hudTuer.classList.toggle("offen", S.ausgangOffen);

    var e = naechsterGegner(250);
    if (hudGegner && hudGegnerFuell) {
      hudGegner.classList.toggle("da", !!e);
      if (e) hudGegnerFuell.style.width = klemme((e.hp / e.maxHp) * 100, 0, 100) + "%";
    }
  }

  function zeitText(sec) {
    sec = Math.max(0, Math.ceil(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  /* -------------------------------------------------------------- Zeichnen */
  function zeichneStart() {
    if (startCtx) GR.zeichneStartfigur(startCtx, startCanvas.width, startCanvas.height, S.t);
  }

  function zeichneAusgang() {
    if (!S.stufe) return;
    var x = S.stufe.laenge - 58 - S.kamera;
    if (x < -110 || x > W + 110) return;
    var offen = S.ausgangOffen;
    var puls = 0.5 + Math.sin(S.t * 3) * 0.5;
    ctx.save();
    if (offen) {
      var gl = ctx.createRadialGradient(x, BODEN - 70, 10, x, BODEN - 70, 110);
      gl.addColorStop(0, "rgba(232,194,74," + (0.2 + puls * 0.15) + ")");
      gl.addColorStop(1, "rgba(232,194,74,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(x - 120, BODEN - 190, 240, 200);
    }
    ctx.fillStyle = offen ? "#2b2a1e" : "#1a1c1f";
    ctx.fillRect(x - 38, BODEN - 118, 76, 118);
    ctx.strokeStyle = offen ? "#e8c24a" : "#4a4e52";
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 38, BODEN - 118, 76, 118);
    ctx.fillStyle = offen ? "rgba(232,194,74,0.28)" : "#0b0d0e";
    ctx.fillRect(x - 30, BODEN - 108, 60, 108);
    ctx.fillStyle = offen ? "#e8c24a" : "#55595d";
    ctx.font = '900 12px "Arial Black", Impact, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("NACH HAUSE", x, BODEN - 130);
    ctx.fillStyle = offen ? "#fff3c0" : "#8a8e92";
    ctx.font = '900 26px "Arial Black", Impact, sans-serif';
    ctx.fillText(offen ? "→" : "×", x, BODEN - 40);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function rrS(c, x, y, w, h, r) {
    if (w < 0) w = 0;
    r = Math.min(r || 0, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }

  /* Auf schmalen Handy-Leinwaenden (390 px) werden die neuen Overlays
     vergroessert, damit Name und Balken lesbar bleiben; am PC Faktor 1. */
  function uiSkala(c) {
    var cw = c && c.canvas ? c.canvas.clientWidth : 0;
    return cw > 0 && cw < 700 ? klemme(640 / cw, 1, 1.4) : 1;
  }

  function zeichneBossLeiste(c, e, t) {
    var w = 400, x0 = (W - w) / 2, y0 = 18, h = 15;
    var pct = klemme(e.hp / e.maxHp, 0, 1);
    var wut = e.phase === 2;
    c.save();
    var sk = uiSkala(c);
    c.translate(W / 2, 0); c.scale(sk, sk); c.translate(-W / 2, 0);
    c.textAlign = "center"; c.textBaseline = "alphabetic";
    c.font = '900 17px "Arial Black", Impact, sans-serif';
    c.lineWidth = 4; c.strokeStyle = "rgba(8,10,14,0.85)";
    var titel = wut ? e.name + " · PHASE 2" : e.name;
    c.strokeText(titel, W / 2, y0 - 3);
    c.fillStyle = wut ? "#ffb347" : "#fff3d0";
    c.fillText(titel, W / 2, y0 - 3);
    c.fillStyle = "rgba(8,10,14,0.8)";
    rrS(c, x0 - 3, y0 + 3, w + 6, h + 6, 6); c.fill();
    c.fillStyle = "rgba(255,255,255,0.08)";
    rrS(c, x0, y0 + 6, w, h, 4); c.fill();
    var farbe = wut ? "#ff5a3a" : (e.typ === "riese" ? "#ffb347" : e.typ === "meister" ? "#ff7a4a" : "#ffd34a");
    c.fillStyle = farbe;
    rrS(c, x0, y0 + 6, Math.max(0, w * pct), h, 4); c.fill();
    c.fillStyle = "rgba(255,255,255,0.28)";
    rrS(c, x0 + 2, y0 + 8, Math.max(0, w * pct - 4), 3, 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x0 + w * 0.5, y0 + 5); c.lineTo(x0 + w * 0.5, y0 + 6 + h + 1); c.stroke();
    c.strokeStyle = "rgba(8,10,14,0.85)"; c.lineWidth = 2;
    rrS(c, x0 - 3, y0 + 3, w + 6, h + 6, 6); c.stroke();
    c.restore();
  }

  function zeichneBanner(c, b) {
    var d = b.dauer || 0.9, tt = b.t || 0;
    if (tt >= d) return;
    var ein = Math.min(1, tt / 0.16), aus = Math.min(1, (d - tt) / 0.22);
    var a = Math.max(0, Math.min(ein, aus));
    var gross = !!b.boss;
    var sk = uiSkala(c);
    var y = b.y != null ? b.y : (gross ? 126 : (sk > 1 ? 104 : 68));
    var h = gross ? 56 : 34;
    var farbe = b.farbe || "#ffd34a";
    c.save();
    c.globalAlpha = a;
    c.font = (gross ? "italic 900 38px " : "italic 900 21px ") + '"Arial Black", Impact, sans-serif';
    c.textAlign = "center"; c.textBaseline = "middle";
    var tw = c.measureText(b.name).width;
    var wBar = Math.min((W - 60) / sk, tw + (gross ? 190 : 90));
    var x0 = (W - wBar) / 2;
    var pop = 1 + (1 - ein) * 0.12;
    c.translate(W / 2, y); c.scale(pop * sk, pop * sk); c.translate(-W / 2, -y);
    c.fillStyle = "rgba(8,10,14,0.86)";
    c.beginPath();
    c.moveTo(x0 + 18, y - h / 2); c.lineTo(x0 + wBar, y - h / 2); c.lineTo(x0 + wBar - 18, y + h / 2); c.lineTo(x0, y + h / 2); c.closePath(); c.fill();
    c.fillStyle = farbe;
    c.beginPath(); c.moveTo(x0 + 18, y - h / 2); c.lineTo(x0 + 30, y - h / 2); c.lineTo(x0 + 12, y + h / 2); c.lineTo(x0, y + h / 2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x0 + wBar - 12, y - h / 2); c.lineTo(x0 + wBar, y - h / 2); c.lineTo(x0 + wBar - 18, y + h / 2); c.lineTo(x0 + wBar - 30, y + h / 2); c.closePath(); c.fill();
    c.lineWidth = 2; c.strokeStyle = farbe;
    c.beginPath();
    c.moveTo(x0 + 18, y - h / 2); c.lineTo(x0 + wBar, y - h / 2); c.lineTo(x0 + wBar - 18, y + h / 2); c.lineTo(x0, y + h / 2); c.closePath(); c.stroke();
    c.lineWidth = 5; c.strokeStyle = "rgba(8,10,14,0.9)";
    c.strokeText(b.name, W / 2, y + (gross ? 2 : 1));
    c.fillStyle = b.spieler ? "#fff6dc" : (gross ? "#fff3d0" : farbe);
    c.fillText(b.name, W / 2, y + (gross ? 2 : 1));
    if (gross) {
      c.font = '900 11px "Arial Black", Impact, sans-serif';
      c.fillStyle = farbe;
      c.fillText("BOSS-SPEZIAL", W / 2, y - h / 2 - 11);
    } else if (b.spieler) {
      c.font = '900 10px "Arial Black", Impact, sans-serif';
      c.fillStyle = farbe;
      c.fillText("SPEZIALMOVE", W / 2, y - h / 2 - 9);
    }
    c.restore();
  }

  function zeichneBossIntro(c, b) {
    var d = b.dauer || 2.4, tt = b.t || 0;
    if (tt >= d) return;
    var ein = Math.min(1, tt / 0.22), aus = Math.min(1, (d - tt) / 0.35);
    var a = Math.max(0, Math.min(ein, aus));
    c.save();
    c.globalAlpha = a * 0.72;
    c.fillStyle = "#05080a";
    c.fillRect(0, 0, W, 44);
    c.fillRect(0, H - 44, W, 44);
    c.globalAlpha = a;
    c.fillStyle = b.farbe || "#ffd34a";
    c.fillRect(0, 44, W, 2);
    c.fillRect(0, H - 46, W, 2);
    var sk = uiSkala(c);
    if (sk !== 1) { c.translate(W / 2, H * 0.5); c.scale(sk, sk); c.translate(-W / 2, -H * 0.5); }
    var off = (1 - ein) * 140 - (1 - aus) * 140;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = '900 16px "Arial Black", Impact, sans-serif';
    c.fillStyle = b.farbe || "#ffd34a";
    c.fillText(b.sub || "BOSS", W / 2, H * 0.5 - 64);
    c.font = 'italic 900 64px "Arial Black", Impact, sans-serif';
    c.lineWidth = 9; c.strokeStyle = "rgba(5,8,10,0.9)";
    c.strokeText(b.name, W / 2 + off, H * 0.5 - 14);
    c.fillStyle = "#fff3d0";
    c.fillText(b.name, W / 2 + off, H * 0.5 - 14);
    c.fillStyle = b.farbe || "#ffd34a";
    c.fillRect(W / 2 - 110 + off * 0.5, H * 0.5 + 30, 220, 3);
    if (b.spez) {
      c.font = 'italic 900 18px "Arial Black", Impact, sans-serif';
      c.fillStyle = "#fff3d0";
      c.fillText("„" + b.spez + "“", W / 2, H * 0.5 + 54);
    }
    c.restore();
  }

  function zeichneCombo(c, n, timer) {
    if (n < 2 || timer <= 0) return;
    var pop = 1 + Math.max(0, Math.min(0.35, (timer - 2.3) * 2));
    var a = Math.min(1, timer / 0.35);
    var sk = uiSkala(c);
    c.save();
    c.globalAlpha = a;
    c.translate(W - 74, 92);
    c.scale(pop * sk, pop * sk);
    c.textAlign = "right"; c.textBaseline = "middle";
    c.font = 'italic 900 38px "Arial Black", Impact, sans-serif';
    c.lineWidth = 7; c.strokeStyle = "rgba(8,10,14,0.88)";
    c.strokeText("×" + n, 0, 0);
    c.fillStyle = n >= 6 ? "#ff8fe0" : n >= 4 ? "#ffd34a" : "#fff3d0";
    c.fillText("×" + n, 0, 0);
    c.font = '900 12px "Arial Black", Impact, sans-serif';
    c.fillStyle = "#ffd34a";
    c.fillText("SERIE!", 0, 25);
    c.restore();
  }

  function zeichneSpiel() {
    if (!S.stufe) {
      ctx.fillStyle = "#050b0c";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.save();
    if (S.shake > 0) {
      ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    }
    GR.zeichneHintergrund(ctx, S.stufe, S.kamera, S.t, W, H);
    zeichneAusgang();

    for (var i = 0; i < S.beute.length; i++) {
      var beute = S.beute[i];
      GR.zeichneBeute(ctx, { x: beute.x - S.kamera, y: beute.y, art: beute.art }, S.t);
    }
    for (var b = 0; b < S.bomben.length; b++) {
      var bombe = S.bomben[b];
      GR.zeichneBombe(ctx, { x: bombe.x - S.kamera, y: bombe.y, fuse: bombe.fuse, defused: bombe.defused }, S.t);
    }
    for (var q = 0; q < S.projekte.length; q++) {
      var pq = S.projekte[q];
      GR.zeichneProjektil(ctx, { x: pq.x - S.kamera, y: pq.y, art: pq.art, dreh: pq.dreh, r: pq.r || pq.radius, alter: pq.alter });
    }
    if (S.helfer) GR.zeichneHelfer(ctx, S.helfer, S.helfer.x - S.kamera, S.t);

    var sortiert = S.gegner.slice().sort(function (a, c) { return a.x - c.x; });
    for (var g = 0; g < sortiert.length; g++) {
      GR.zeichneGegner(ctx, sortiert[g], sortiert[g].x - S.kamera, S.t);
    }

    var p = S.spieler;
    if (p) {
      var sichtbar = true;
      if (p.unverwundbar > 0 && p.unverwundbar < 1.6) {
        sichtbar = Math.floor(S.t * 16) % 2 === 0;
      }
      GR.zeichneSpieler(ctx, p, p.x - S.kamera, S.t, sichtbar, S.levelNr);
    }

    for (var pa = 0; pa < S.partikel.length; pa++) {
      var pt = S.partikel[pa];
      GR.zeichnePartikel(ctx, { x: pt.x - S.kamera, y: pt.y, leben: pt.leben, max: pt.max, farbe: pt.farbe, art: pt.art, groesse: pt.groesse, dreh: pt.dreh, radius: pt.radius, laenge: pt.laenge, leuchten: pt.leuchten, age: pt.max - pt.leben });
    }
    for (var tx = 0; tx < S.texte.length; tx++) {
      var t = S.texte[tx];
      GR.zeichneText(ctx, { x: t.x - S.kamera, y: t.y, text: t.text, leben: t.leben, farbe: t.farbe, groesse: t.groesse, dreh: t.dreh });
    }
    ctx.restore();

    if (S.blitz > 0) {
      var blitzRgb = S.blitzFarbe === "#ffd76a" ? "255,215,106"
        : S.blitzFarbe === "#ff9ec4" ? "255,158,196"
        : S.blitzFarbe === "#8fe8ff" ? "143,232,255"
        : S.blitzFarbe === "#ffb45e" ? "255,180,94"
        : S.blitzFarbe === "#ff7a5c" ? "255,122,92"
        : S.blitzFarbe === "#f4ff9e" ? "244,255,158"
        : S.blitzFarbe === "#ffd0a0" ? "255,208,160"
        : S.blitzFarbe === "#c8ff8a" ? "200,255,138"
        : "255,246,220";
      ctx.fillStyle = "rgba(" + blitzRgb + "," + Math.min(0.5, S.blitz) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    if (S.spezBanner) zeichneBanner(ctx, S.spezBanner);
    if (S.spielerBanner) zeichneBanner(ctx, S.spielerBanner);
    zeichneCombo(ctx, S.combo, S.comboTimer);
    for (var bi = 0; bi < S.gegner.length; bi++) {
      var be = S.gegner[bi];
      if (be.boss && !be.tot && !be.entfernt) { zeichneBossLeiste(ctx, be, S.t); break; }
    }
    if (S.bossIntro) zeichneBossIntro(ctx, S.bossIntro);
  }

  /* ---------------------------------------------------------------- Schleife */
  var letzte = 0;
  function schleife(jetzt) {
    if (!letzte) letzte = jetzt;
    var dt = Math.min(0.05, (jetzt - letzte) / 1000);
    letzte = jetzt;
    S.t += dt;
    if (S.phase === "start") {
      zeichneStart();
    } else {
      if (S.phase === "spiel") aktualisiere(dt);
      else if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 34);
      zeichneSpiel();
      if (S.phase === "intro" || S.phase === "pause" || S.phase === "buehne" || S.phase === "sieg" || S.phase === "gameover") {
        if (S.blitz > 0) S.blitz = Math.max(0, S.blitz - dt * 2.2);
      }
    }
    requestAnimationFrame(schleife);
  }

  /* -------------------------------------------------------------- Eingaben */
  function tasteRunter(ev) {
    var k = ev.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "spacebar"].indexOf(k) >= 0) ev.preventDefault();
    Ton.sicherStart();

    if (S.phase === "start") {
      if (k === "enter") { startePartie(S.auswahl); }
      else if (k === "arrowleft" || k === "a") { waehleBuehne(S.auswahl - 1); Ton.effekt("menu"); }
      else if (k === "arrowright" || k === "d") { waehleBuehne(S.auswahl + 1); Ton.effekt("menu"); }
      return;
    }
    if (S.phase === "intro" && (k === "enter" || k === " ")) { los(); return; }
    if (S.phase === "pause" && (k === "escape" || k === "enter" || k === "p")) { weiter(); return; }
    if (S.phase !== "spiel") return;

    if (k === "arrowleft" || k === "a") Tasten.links = true;
    else if (k === "arrowright" || k === "d") Tasten.rechts = true;
    else if (k === "arrowdown" || k === "s") Tasten.ducken = true;
    else if (k === "arrowup" || k === "w") { Tasten.hoch = true; if (!ev.repeat) springen(); }
    else if (k === " " || k === "j") {
      if (!ev.repeat) {
        if (!Tasten.hoch || !starteAngriff("spezial")) starteAngriff("schlag");
      }
    }
    else if (k === "k") { if (!ev.repeat) starteAngriff("tritt"); }
    else if (k === "l") { if (!ev.repeat) starteAngriff("spezial"); }
    else if (k === "escape" || k === "p") pause();
  }

  function tasteHoch(ev) {
    var k = ev.key.toLowerCase();
    if (k === "arrowleft" || k === "a") Tasten.links = false;
    if (k === "arrowright" || k === "d") Tasten.rechts = false;
    if (k === "arrowdown" || k === "s") Tasten.ducken = false;
    if (k === "arrowup" || k === "w") Tasten.hoch = false;
  }

  function bindeEingaben() {
    document.addEventListener("keydown", tasteRunter);
    document.addEventListener("keyup", tasteHoch);
    window.addEventListener("blur", alleTastenLos);

    document.querySelectorAll("[data-halt]").forEach(function (b) {
      var feld = b.dataset.halt;
      function an(ev) {
        ev.preventDefault();
        Ton.sicherStart();
        Tasten[feld] = true;
        b.classList.add("an");
      }
      function aus() {
        Tasten[feld] = false;
        b.classList.remove("an");
      }
      b.addEventListener("pointerdown", an);
      b.addEventListener("pointerup", aus);
      b.addEventListener("pointercancel", aus);
      b.addEventListener("pointerleave", aus);
      b.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    });

    document.querySelectorAll("[data-tipp]").forEach(function (b) {
      var tat = b.dataset.tipp;
      b.addEventListener("pointerdown", function (ev) {
        ev.preventDefault();
        Ton.sicherStart();
        if (tat === "springen") springen();
        else if (tat === "spezial") starteAngriff("spezial");
        else starteAngriff(tat);
      });
      b.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    });

    if (startKnopf) startKnopf.addEventListener("click", function () {
      Ton.sicherStart();
      startePartie(S.auswahl);
    });

    blatt.addEventListener("click", function (ev) {
      var knopf = ev.target.closest ? ev.target.closest("[data-tat]") : null;
      if (!knopf) return;
      var tat = knopf.dataset.tat;
      if (tat === "los") los();
      else if (tat === "weiter") weiter();
      else if (tat === "neu") neueBuehne("neu");
      else if (tat === "naechste") naechsteBuehne();
      else if (tat === "auswahl") zurAuswahl();
      else if (tat === "nochmal") startePartie(S.levelNr);
      else if (tat === "sieg-nochmal") startePartie(1);
    });

    if (pauseKnopf) pauseKnopf.addEventListener("click", pause);
    if (stopKnopf) stopKnopf.addEventListener("click", zurAuswahl);
    if (tonKnopf) tonKnopf.addEventListener("click", function () {
      Ton.sicherStart();
      Ton.setzeAn(!Ton.istAn());
    });

    if (window.TGSpiel && vollbildKnopf) {
      window.TGSpiel.vollbild.knopf(vollbildKnopf, {
        textAn: "Vollbild aus", textAus: "Vollbild",
        titelAn: "Vollbild beenden (Escape)", titelAus: "Vollbild einschalten"
      });
      window.TGSpiel.feldPassen(canvas, buehne, { verhaeltnis: 16 / 9, rand: 0 });
    }

    document.addEventListener("pointerdown", function () { Ton.sicherStart(); }, { once: true });
  }

  /* ------------------------------------------------------------------- API */
  function feuere(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (e) {
      try {
        var ev = document.createEvent("CustomEvent");
        ev.initCustomEvent(name, false, false, detail);
        window.dispatchEvent(ev);
      } catch (e2) { /* ohne Ereignis weiter */ }
    }
  }

  function apiStart(o) {
    if (S.phase !== "start") return { ok: false, fehler: "spiel-laeuft" };
    if (o !== undefined && (o === null || typeof o !== "object")) return { ok: false, fehler: "konfiguration-muss-objekt-sein" };
    o = o || {};
    if (Object.prototype.hasOwnProperty.call(o, "stil")) {
      var stilWert = stilSetzen(o.stil);
      if (!stilWert) return { ok: false, fehler: "unbekannter-stil", feld: "stil" };
      /* Reine Stilvorgabe (z. B. vom Connector): nur das Aussehen wechseln. */
      if (o.level === undefined && Object.keys(o).every(function (k) { return k === "stil" || k === "online"; })) {
        return { ok: true, version: VERSION, gestartet: false, stil: stilWert, nurAnsicht: true };
      }
    }
    var nr = o.level === undefined ? S.auswahl : parseInt(o.level, 10);
    if (!(nr >= 1 && nr <= ANZAHL)) return { ok: false, fehler: "level-muss-1-bis-" + ANZAHL + "-sein" };
    if (o.ton !== undefined) Ton.setzeAn(!!o.ton);
    startePartie(nr);
    return {
      ok: true, version: VERSION, gestartet: true, level: S.levelNr,
      name: LEVEL.stufe(S.levelNr).name, spezial: LEVEL.stufe(S.levelNr).spezial.name,
      levelAnzahl: ANZAHL, stil: stilAktuell()
    };
  }

  function apiZustand() {
    var p = S.spieler;
    var nah = null;
    if (p) {
      var e = naechsterGegner();
      if (e) nah = {
        typ: e.typ, abstand: Math.round(e.x - p.x), hp: Math.round(e.hp), maxHp: Math.round(e.maxHp),
        zustand: e.zustand, spezAktiv: !!e.spezAktiv, spezPhase: e.spezPhase || null,
        spezQ: runde(e.spezQ || 0, 2), spezName: e.spezName || "", spezCd: runde(Math.max(0, e.spezCd || 0), 1),
        wut: !!e.wut, blockT: runde(e.blockT || 0, 2), bossPhase: e.phase || 1,
        flug: e.zustand === "flug", taumel: e.zustand === "taumel"
      };
    }
    var gegnerListe = S.gegner.filter(function (e) { return !e.entfernt && !e.tot; }).map(function (e) {
      return {
        typ: e.typ, x: Math.round(e.x), hp: Math.round(e.hp), maxHp: Math.round(e.maxHp),
        zustand: e.zustand, spezAktiv: !!e.spezAktiv, spezPhase: e.spezPhase || null,
        spezQ: runde(e.spezQ || 0, 2), spezName: e.spezName || "", spezCd: runde(Math.max(0, e.spezCd || 0), 1),
        wut: !!e.wut, blockT: runde(e.blockT || 0, 2), iFrames: runde(e.iFrames || 0, 2), comboIdx: e.comboIdx || 0,
        bossPhase: e.phase || 1, flug: e.zustand === "flug", taumel: e.zustand === "taumel"
      };
    });
    return {
      phase: S.phase,
      laeuft: S.phase === "spiel",
      pausiert: S.phase === "pause",
      level: S.levelNr,
      levelName: S.stufe ? S.stufe.name : LEVEL.stufe(S.levelNr).name,
      levelAnzahl: ANZAHL,
      punkte: S.punkte,
      x: p ? Math.round(p.x) : 0,
      angriff: p && p.angriff ? p.angriff.art : null,
      leben: S.leben,
      energie: S.spieler ? Math.round(S.spieler.hp) : 0,
      inDerLuft: !!S.spieler && S.spieler.y < 0,
      duckt: !!S.spieler && S.spieler.ducken,
      zeit: S.stufe ? Math.max(0, Math.ceil(S.zeit)) : 0,
      gegner: S.gegner.filter(function (e) { return !e.entfernt && !e.tot && e.typ !== "maedchen"; }).length,
      combo: S.combo,
      waffen: S.waffen,
      helferAktiv: !!S.helfer,
      bomben: S.bomben.length,
      beute: S.beute.length,
      ausgangOffen: S.ausgangOffen,
      bossIntro: S.bossIntro ? S.bossIntro.name : null,
      spezBanner: S.spezBanner ? S.spezBanner.name : null,
      spielerBanner: S.spielerBanner ? S.spielerBanner.name : null,
      spezialBereit: !S.spieler || S.spieler.spezialCd <= 0,
      trefferArt: S.spieler ? S.spieler.trefferArt : "normal",
      stil: stilAktuell(),
      naechster: nah,
      gegnerListe: gegnerListe
    };
  }

  function apiAktion(name, daten) {
    if (typeof name !== "string") return { ok: false, fehler: "unbekannte-aktion" };
    if (daten !== undefined && (daten === null || typeof daten !== "object")) {
      return { ok: false, fehler: "daten-muessen-objekt-sein" };
    }
    daten = daten || {};
    if (name === "start") return apiStart(daten);
    if (name === "stil") {
      var stilWunsch = stilSetzen(daten.stil);
      return stilWunsch ? { ok: true, stil: stilWunsch, nurAnsicht: true } : { ok: false, fehler: "unbekannter-stil", feld: "stil" };
    }
    if (name === "pause") return { ok: pause() };
    if (name === "weiter") return { ok: weiter() };
    if (name === "neu") {
      if (S.phase === "pause" || S.phase === "gameover" || S.phase === "buehne") {
        if (S.phase === "gameover") startePartie(S.levelNr);
        else neueBuehne("neu");
        return { ok: true };
      }
      return { ok: false, fehler: "aktion-nicht-erlaubt" };
    }
    if (name === "level") {
      if (S.phase !== "start") return { ok: false, fehler: "aktion-nicht-erlaubt" };
      var nr = parseInt(daten.level, 10);
      if (!(nr >= 1 && nr <= ANZAHL)) return { ok: false, fehler: "level-muss-1-bis-" + ANZAHL + "-sein" };
      waehleBuehne(nr);
      return { ok: true, level: nr };
    }
    if (S.phase !== "spiel") return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (name === "schlag" || name === "tritt" || name === "spezial") return { ok: starteAngriff(name) };
    if (name === "springen") return { ok: springen() };
    if (name === "ducken") { Tasten.ducken = !!daten.an; return { ok: true, ducken: Tasten.ducken }; }
    if (name === "richtung") {
      var r = daten.richtung;
      if (r === "links") { Tasten.links = true; Tasten.rechts = false; }
      else if (r === "rechts") { Tasten.rechts = true; Tasten.links = false; }
      else { Tasten.links = false; Tasten.rechts = false; }
      return { ok: true, richtung: r || "stop" };
    }
    if (name === "defusen") return { ok: bombeEntschaerfen() };
    if (name === "gegner") {
      var typ = daten.typ;
      if (!typ || !LEVEL.TYPEN[typ]) return { ok: false, fehler: "unbekannter-gegner" };
      var abstand = daten.abstand != null ? daten.abstand : 150;
      var gx = klemme(S.spieler.x + S.spieler.facing * abstand, 40, S.stufe.laenge - 50);
      var ne = neuerGegner(typ, gx);
      ne.facing = S.spieler.x >= ne.x ? 1 : -1;
      if (daten.spezCd != null) ne.spezCd = daten.spezCd;
      S.gegner.push(ne);
      return { ok: true, typ: typ, x: ne.x, spezCd: runde(ne.spezCd, 2), name: ne.spezName };
    }
    if (name === "gegnerSpezial") {
      var ziel = null;
      for (var gi = 0; gi < S.gegner.length; gi++) {
        var ge = S.gegner[gi];
        if (!ge.entfernt && !ge.tot && ge.typ === daten.typ) { ziel = ge; break; }
      }
      if (!ziel) return { ok: false, fehler: "kein-gegner" };
      if (ziel.typ === "maedchen") starteMaedchenHeul(ziel);
      else {
        ziel.zustand = "gehen";
        ziel.zustandT = 0;
        ziel.hurtT = 0;
        ziel.cd = 0;
        starteGegnerSpezial(ziel);
      }
      return { ok: true, typ: ziel.typ, spez: ziel.spezName };
    }
    return { ok: false, fehler: "unbekannte-aktion" };
  }

  var API = {
    version: VERSION,
    bereit: true,
    whenReady: function () { return Promise.resolve({ ok: true, version: VERSION }); },
    start: apiStart,
    einstellungen: function () {
      return {
        version: VERSION,
        stile: STIL_LISTE.slice(),
        stil: stilAktuell(),
        stilWahl: true,
        level: LEVEL.STUFEN.map(function (st) {
          return { nr: st.nr, name: st.name, ort: st.ort, schwierigkeit: schwierigkeit(st.nr), zeit: st.zeit, spezial: st.spezial.name };
        }),
        steuerung: {
          links: "ArrowLeft / A", rechts: "ArrowRight / D", springen: "ArrowUp / W",
          ducken: "ArrowDown / S", schlag: "Space / J", tritt: "K",
          spezial: "ArrowUp + Space / L", pause: "Escape / P"
        }
      };
    },
    zustand: apiZustand,
    startbildschirm: zurAuswahl,
    stop: zurAuswahl,
    pause: pause,
    resume: weiter,
    aktion: apiAktion
  };
  Object.freeze(API);
  window.BopNRumble = API;

  /* ------------------------------------------------------------------ Start */
  function initialisiere() {
    Ton.setzeAn(leseTon());
    baueBuehnenWahl();
    zeigeRekorde();
    bindeEingaben();
    stilUebernehmen();
    if (window.TGStil && TGStil.beiWechsel) TGStil.beiWechsel(function () { stilUebernehmen(); });
    requestAnimationFrame(schleife);
    feuere("bopnrumble:bereit", { version: VERSION });
  }

  initialisiere();
})();
