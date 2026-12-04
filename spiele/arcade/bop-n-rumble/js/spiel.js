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
  var mobilBuehneNr = document.getElementById("mobilBuehneNr");
  var mobilBuehneName = document.getElementById("mobilBuehneName");
  var mobilSpezial = document.getElementById("mobilSpezial");
  var mobilDots = document.getElementById("mobilDots");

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
    ausgangOffen: false,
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
    S.hinweis = 0;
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
      o.type = art || "square";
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

    function effekt(name) {
      if (!an) return;
      sicherStart();
      if (!aktx) return;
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
      unverwundbar: 0, spezialCd: 0, spezialGlut: 0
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

  function starteAngriff(art) {
    if (S.phase !== "spiel" || !S.spieler) return false;
    var p = S.spieler;
    if (p.angriff) return false;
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
    p.angriff = {
      art: art, t: 0, dauer: dauer, schlag: schlag, getroffen: false,
      reichweite: art === "schlag" ? 60 : art === "tritt" ? 84 : 0,
      radius: art === "spezial" ? S.stufe.spezial.radius : 0
    };
    p.zustand = art;
    p.zustandT = 0;
    p.ducken = false;
    p.x += p.facing * (art === "tritt" ? 7 : art === "spezial" ? 4 : 3);
    if (art === "spezial") {
      p.spezialCd = 4;
      p.spezialGlut = 0.55;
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
    var aOben = fuss - (p.ducken ? 62 : 100);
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
      S.blitz = 0.16;
      S.shake = Math.max(S.shake, 15);
      partikel(p.x + p.facing * 30, BODEN - 50, "#ffd34a", 20, "stern", 380);
      partikel(p.x, BODEN - 40, "#f0a35e", 1, "ring", 0);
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
      e.weint = true;
      e.flieht = 1.4;
      S.combo = 0;
      zeigeText("NICHT DIE KLEINE!", e.x, BODEN - 120, "#ff9ec4", 20);
      Ton.effekt("maedchen");
      schadeSpieler(6, "maedchen");
      return;
    }

    var grund = a.art === "schlag" ? 9 : a.art === "tritt" ? 15 : S.stufe.spezial.schaden;
    var mult = serie();
    var schaden = grund * (1 + (mult - 1) * 0.09);
    e.hp -= schaden;
    e.hurtT = 0.24;
    e.zustand = "hurt";
    e.zustandT = 0;
    var stoss = a.art === "spezial" ? 46 : a.art === "tritt" ? 24 : 12;
    e.x = klemme(e.x + p.facing * stoss, 30, S.stufe.laenge - 40);
    S.combo++;
    S.comboTimer = 2.6;
    S.punkte += Math.round(6 * mult);
    S.hitstop = a.art === "spezial" ? 0.1 : 0.045;
    S.shake = Math.max(S.shake, a.art === "spezial" ? 12 : 5);

    var wort = TippWort[Math.floor(Math.random() * TippWort.length)];
    zeigeText(wort, e.x, BODEN - e.hoehe - 26, "#ffe28a", a.art === "spezial" ? 34 : 24);
    partikel(e.x, BODEN - e.hoehe * 0.55, "#ffd34a", 9, "stern", 260);
    partikel(e.x, BODEN - e.hoehe * 0.4, "#ffffff", 5, "punkt", 180);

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

  function schadeSpieler(n, quelle) {
    if (S.phase !== "spiel" || !S.spieler) return;
    var p = S.spieler;
    if (p.unverwundbar > 0) return;
    p.hp -= n;
    p.unverwundbar = 1;
    S.combo = 0;
    S.comboTimer = 0;
    S.shake = Math.max(S.shake, 9);
    Ton.effekt("treffer");
    zeigeText("-" + Math.round(n), p.x, BODEN - 130, "#ff8a8a", 20);
    partikel(p.x, BODEN - 70, "#ff5f6d", 8, "punkt", 220);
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
  function neuerGegner(typ, x) {
    var t = LEVEL.TYPEN[typ];
    var haerte = S.stufe.haerte;
    var leben = t.leben * (t.boss ? 0.75 + haerte * 0.25 : haerte);
    return {
      typ: typ, name: t.name, x: x, hp: leben, maxHp: leben,
      facing: -1, lauf: Math.random() * 6, zustand: "gehen", zustandT: 0,
      hurtT: 0, tot: false, totT: 0, entfernt: false, weint: false, flieht: 0,
      tempo: t.tempo * S.stufe.tempo, reichweite: t.reichweite,
      schaden: t.schaden * haerte, ausholen: t.ausholen, erholen: t.erholen,
      punkte: Math.round(t.punkte * (0.85 + haerte * 0.15)),
      breite: t.breite, hoehe: t.hoehe, farbe: t.farbe, haut: t.haut, gurt: t.gurt,
      werfer: !!t.werfer, rasen: !!t.rasen, tief: !!t.tief, lang: !!t.lang,
      bauch: !!t.bauch, boss: !!t.boss, hatGeworfen: 0,
      cd: 0.35 + Math.random() * 0.55
    };
  }

  function updateWellen() {
    var st = S.stufe;
    while (S.wellenIndex < st.wellen.length && S.spieler.x > st.wellen[S.wellenIndex].bei) {
      var w = st.wellen[S.wellenIndex];
      for (var i = 0; i < w.typen.length; i++) {
        var basis = S.spieler.x + 520 + i * 105;
        var x = Math.min(st.laenge - 50, basis);
        S.gegner.push(neuerGegner(w.typen[i], x));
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
      e.lauf += dt;
      e.zustandT += dt;
      if (e.hurtT > 0) e.hurtT -= dt;

      if (e.tot) {
        e.totT += dt;
        if (e.totT > 0.72) e.entfernt = true;
        continue;
      }

      if (e.typ === "maedchen") {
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

      var dx = p.x - e.x;
      var dist = Math.abs(dx);
      e.facing = dx >= 0 ? 1 : -1;
      e.cd = Math.max(0, e.cd - dt);

      if (e.zustand === "hurt") {
        e.zustand = "gehen";
        e.zustandT = 0;
      }

      if (e.zustand === "ausholen") {
        if (e.zustandT >= e.ausholen) {
          if (e.werfer) {
            werfeGegnerProjektil(e);
          } else {
            gegnerSchlag(e, dist);
          }
          e.zustand = "erholen";
          e.zustandT = 0;
          e.cd = e.erholen;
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
          schadeSpieler(e.schaden, "rowdy");
        }
        if (e.zustandT > 0.9) {
          e.zustand = "erholen";
          e.zustandT = 0;
          e.cd = 1.3;
        }
        continue;
      }

      if (e.zustand === "erholen") {
        if (e.zustandT >= e.erholen) {
          e.zustand = "gehen";
          e.zustandT = 0;
        }
        continue;
      }

      /* gehen: entscheiden und laufen */
      if (e.rasen) {
        if (dist < 470 && dist > 80 && e.cd <= 0) {
          e.zustand = "ansatz";
          e.zustandT = 0;
          continue;
        }
        if (dist > 60) e.x += e.facing * e.tempo * dt;
      } else if (e.werfer) {
        if (dist < 330 && dist > 130) {
          if (e.cd <= 0) {
            e.zustand = "ausholen";
            e.zustandT = 0;
          }
        } else if (dist >= 330) {
          e.x += e.facing * e.tempo * dt;
        } else if (dist <= 110) {
          e.x -= e.facing * e.tempo * 0.55 * dt;
        }
      } else {
        if (dist > e.reichweite * 0.78) {
          e.x += e.facing * e.tempo * dt;
        } else if (e.cd <= 0 && dist < e.reichweite + 16) {
          e.zustand = "ausholen";
          e.zustandT = 0;
        }
      }
      e.x = klemme(e.x, 26, S.stufe.laenge - 30);
    }

    /* leichte Abstoßung, damit Gegner nicht ineinander stehen */
    for (var a = 0; a < S.gegner.length; a++) {
      var ea = S.gegner[a];
      if (ea.entfernt || ea.tot) continue;
      for (var b = a + 1; b < S.gegner.length; b++) {
        var eb = S.gegner[b];
        if (eb.entfernt || eb.tot) continue;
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
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += 900 * dt;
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

      if (!q.freundlich && q.y > -100 && q.y < 8 && Math.abs(q.x - p.x) < 30) {
        schadeSpieler(q.schaden || 10, "wurf");
        q.entfernt = true;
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

  function partikel(x, y, farbe, anzahl, art, streuung) {
    for (var i = 0; i < anzahl; i++) {
      var w = Math.random() * Math.PI * 2;
      var v = 40 + Math.random() * (streuung || 200);
      S.partikel.push({
        x: x, y: y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - 70,
        leben: 0.45 + Math.random() * 0.4, max: 0.85,
        farbe: farbe, art: art || "punkt", groesse: art === "ring" ? 8 : 2 + Math.random() * 4,
        dreh: Math.random() * 6
      });
    }
  }

  function updatePartikel(dt) {
    for (var i = 0; i < S.partikel.length; i++) {
      var p = S.partikel[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      p.vx *= 0.985;
      p.leben -= dt;
    }
    S.partikel = S.partikel.filter(function (p) { return p.leben > 0; });
  }

  function zeigeText(text, x, y, farbe, groesse) {
    S.texte.push({
      text: text, x: x, y: y, farbe: farbe || "#ffffff", groesse: groesse || 26,
      leben: 0.9, max: 0.9, dreh: (Math.random() - 0.5) * 0.16
    });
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
    if (p.unverwundbar > 0) p.unverwundbar -= dt;
    if (p.spezialCd > 0) p.spezialCd = Math.max(0, p.spezialCd - dt);
    if (p.spezialGlut > 0) p.spezialGlut = Math.max(0, p.spezialGlut - dt);

    if (p.angriff) {
      p.angriff.t += dt;
      if (!p.angriff.getroffen && p.angriff.t >= p.angriff.schlag) trefferPruefen();
      if (p.angriff.t >= p.angriff.dauer) {
        p.angriff = null;
        p.zustand = "idle";
        p.zustandT = 0;
      }
    } else {
      var duck = Tasten.ducken && p.y >= 0;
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
    if (mobilBuehneName) {
      mobilBuehneNr.textContent = String(S.levelNr);
      mobilBuehneName.textContent = S.stufe.name;
      mobilSpezial.textContent = S.stufe.spezial.name;
      for (var d = 0; d < mobilDots.children.length; d++) {
        mobilDots.children[d].classList.toggle("an", d === S.levelNr - 1);
      }
    }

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
      GR.zeichneProjektil(ctx, { x: pq.x - S.kamera, y: pq.y, art: pq.art, dreh: pq.dreh });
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
      GR.zeichneSpieler(ctx, p, p.x - S.kamera, S.t, sichtbar);
    }

    for (var pa = 0; pa < S.partikel.length; pa++) {
      var pt = S.partikel[pa];
      GR.zeichnePartikel(ctx, { x: pt.x - S.kamera, y: pt.y, leben: pt.leben, max: pt.max, farbe: pt.farbe, art: pt.art, groesse: pt.groesse, dreh: pt.dreh });
    }
    for (var tx = 0; tx < S.texte.length; tx++) {
      var t = S.texte[tx];
      GR.zeichneText(ctx, { x: t.x - S.kamera, y: t.y, text: t.text, leben: t.leben, farbe: t.farbe, groesse: t.groesse, dreh: t.dreh });
    }
    ctx.restore();

    if (S.blitz > 0) {
      ctx.fillStyle = "rgba(255,246,220," + Math.min(0.5, S.blitz) + ")";
      ctx.fillRect(0, 0, W, H);
    }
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
    var nr = o.level === undefined ? S.auswahl : parseInt(o.level, 10);
    if (!(nr >= 1 && nr <= ANZAHL)) return { ok: false, fehler: "level-muss-1-bis-" + ANZAHL + "-sein" };
    if (o.ton !== undefined) Ton.setzeAn(!!o.ton);
    startePartie(nr);
    return {
      ok: true, version: VERSION, level: S.levelNr,
      name: LEVEL.stufe(S.levelNr).name, spezial: LEVEL.stufe(S.levelNr).spezial.name,
      levelAnzahl: ANZAHL
    };
  }

  function apiZustand() {
    var p = S.spieler;
    var nah = null;
    if (p) {
      var e = naechsterGegner();
      if (e) nah = { typ: e.typ, abstand: Math.round(e.x - p.x), hp: Math.round(e.hp), maxHp: Math.round(e.maxHp) };
    }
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
      spezialBereit: !S.spieler || S.spieler.spezialCd <= 0,
      naechster: nah
    };
  }

  function apiAktion(name, daten) {
    if (typeof name !== "string") return { ok: false, fehler: "unbekannte-aktion" };
    if (daten !== undefined && (daten === null || typeof daten !== "object")) {
      return { ok: false, fehler: "daten-muessen-objekt-sein" };
    }
    daten = daten || {};
    if (name === "start") return apiStart(daten);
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
    requestAnimationFrame(schleife);
    feuere("bopnrumble:bereit", { version: VERSION });
  }

  initialisiere();
})();
