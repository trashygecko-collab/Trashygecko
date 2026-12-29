/* C64-Auswahl und Spielsteuerung. Der Emulator (emulator/emulator.js) und die
   System-ROMs werden erst in starte() geladen; diese Datei bleibt klein. */
(function () {
  "use strict";

  var D = window.TGC64 || { spiele: [] };
  var $ = function (id) { return document.getElementById(id); };

  var auswahl = $("auswahl");
  var spielseite = $("spielseite");
  var canvas = $("c64-canvas");
  var lade = $("c64Lade");
  var ladeText = $("c64LadeText");
  var ladeZurueck = $("c64LadeZurueck");
  var spielNameEl = $("spielName");
  var statusEl = $("spielStatus");
  var btnZurueck = $("btnZurueck");
  var btnNeustart = $("btnNeustart");
  var btnTon = $("btnTon");
  var btnVollbild = $("btnVollbild");
  var btnSteuerung = $("btnSteuerung");
  var btnTastatur = $("btnTastatur");
  var dateiInput = $("dateiInput");
  var auswahlMeldung = $("auswahlMeldung");
  var einstellungen = $("c64Einstellungen");
  var tastatur = $("c64Tastatur");

  var modul = null;
  var steuerung = null;
  var aktuelles = null;
  var konfig = null;
  var startKennung = 0;
  var dateiZiel = null;
  var auswahlScroll = 0;
  var tonAn = true;
  try { tonAn = localStorage.getItem("tg-c64-ton") !== "0"; } catch (e) {}

  var padBits = { 1: 0, 2: 0 };
  var padQuellen = { 1: new Map(), 2: new Map() };
  var tastenBits = { 1: 0, 2: 0 };
  var tasten = new Map();
  var KEYMAP = {
    KeyW: [1, 1], KeyA: [1, 4], KeyS: [1, 2], KeyD: [1, 8], KeyF: [1, 16],
    ArrowUp: [2, 1], ArrowDown: [2, 2], ArrowLeft: [2, 4], ArrowRight: [2, 8], ShiftRight: [2, 16]
  };
  var DIR_BITS = { up: 1, down: 2, left: 4, right: 8 };
  var padResets = [];
  var halteResets = [];

  /* Online: Der eigene Joystick-Port wird lokal gelesen, der andere Port
     kommt vom Connector. Tastatur ist im Online-Modus aus, damit beide
     Emulatoren nur dieselben Joystick-Eingaben sehen. */
  var onlinePort = 0;
  var onlineFremdBits = 0;
  var onlineMelder = null;
  function onlineKonfig() {
    return { port: onlinePort === 2 ? 2 : 1, a: "feuer", b: "feuer", modus: "gameboy", dauerfeuer: false };
  }

  var STEUERUNG_STANDARD = { port: 1, a: "feuer", b: " ", modus: "gameboy", dauerfeuer: false };
  var BELEGUNGEN = [
    { wert: "feuer", text: "Joystick-Feuer" },
    { wert: " ", text: "Leertaste (C64)" },
    { wert: "Enter", text: "Eingabe / Return (C64)" },
    { wert: "Escape", text: "RUN/STOP (C64)" },
    { wert: "y", text: "Taste Y (C64)" },
    { wert: "n", text: "Taste N (C64)" },
    { wert: "1", text: "Taste 1 (C64)" },
    { wert: "2", text: "Taste 2 (C64)" },
    { wert: "F1", text: "Taste F1 (C64)" },
    { wert: "F3", text: "Taste F3 (C64)" },
    { wert: "F5", text: "Taste F5 (C64)" },
    { wert: "F7", text: "Taste F7 (C64)" },
    { wert: "Home", text: "CLR/HOME (C64)" },
    { wert: "Backspace", text: "INST/DEL (C64)" }
  ];
  var TASTATUR_REIHEN = [
    [["RUN/STOP", "Escape"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"],
     ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["0", "0"], ["-", "-"], ["=", "="], ["RETURN", "Enter"]],
    [["Q", "q"], ["W", "w"], ["E", "e"], ["R", "r"], ["T", "t"], ["Y", "y"], ["U", "u"],
     ["I", "i"], ["O", "o"], ["P", "p"], ["@", "@"], ["*", "*"], ["+", "+"]],
    [["A", "a"], ["S", "s"], ["D", "d"], ["F", "f"], ["G", "g"], ["H", "h"], ["J", "j"],
     ["K", "k"], ["L", "l"], [";", ";"], [":", ":"], [",", ","], ["/", "/"]],
    [["Z", "z"], ["X", "x"], ["C", "c"], ["V", "v"], ["B", "b"], ["N", "n"], ["M", "m"],
     [".", "."], ["SPACE", " "], ["CLR", "Home"], ["DEL", "Backspace"]],
    [["F1", "F1"], ["F3", "F3"], ["F5", "F5"], ["F7", "F7"],
     ["←", "ArrowLeft"], ["↑", "ArrowUp"], ["↓", "ArrowDown"], ["→", "ArrowRight"]]
  ];
  var synthTasten = new Map();   // Token -> natuerlicher Tastenname
  var synthAktiv = new Set();    // aktuell an den Emulator gesendete Tasten

  var ENDUNGEN = [".prg", ".d64", ".t64"];

  function setStatus(text) { statusEl.textContent = text || ""; }
  function setMeldung(text) { auswahlMeldung.textContent = text || ""; auswahlMeldung.classList.remove("fehler"); }
  function setMeldungFehler(text) { auswahlMeldung.textContent = text || ""; auswahlMeldung.classList.add("fehler"); }

  function zeigeLade(text, fehler) {
    lade.hidden = !text;
    if (!text) return;
    lade.classList.toggle("fehler", !!fehler);
    ladeText.textContent = text;
    ladeZurueck.hidden = !fehler;
  }

  function sendePort(port) {
    if (!steuerung) return;
    if (onlinePort) {
      port = Number(port) === 2 ? 2 : 1;
      if (port === onlinePort) {
        var om = (padBits[port] | tastenBits[port]) & 31;
        // Online werden beide Ports gemeinsam am Bildanfang übernommen.
        if (onlineMelder) onlineMelder(om);
      } else {
        return;
      }
      return;
    }
    var maske = (padBits[port] | tastenBits[port]) & 31;
    steuerung.setPort(port, maske);
  }

  function syncTon() {
    btnTon.textContent = tonAn ? "Ton an" : "Ton aus";
    btnTon.setAttribute("aria-pressed", tonAn ? "true" : "false");
  }

  /* ----------------------------------------------- Konfiguration pro Spiel --- */
  function spielKennung(spiel) {
    return spiel && spiel.id ? String(spiel.id) : "frei";
  }

  function gueltigeBelegung(wert) {
    for (var i = 0; i < BELEGUNGEN.length; i++) {
      if (BELEGUNGEN[i].wert === wert) return true;
    }
    return false;
  }

  function normKonfig(roh, basis) {
    var q = roh || {};
    basis = basis || STEUERUNG_STANDARD;
    return {
      port: q.port === 2 ? 2 : (q.port === 1 ? 1 : basis.port),
      a: gueltigeBelegung(q.a) ? q.a : basis.a,
      b: gueltigeBelegung(q.b) ? q.b : basis.b,
      modus: q.modus === "zwei" ? "zwei" : (q.modus === "gameboy" ? "gameboy" : basis.modus),
      dauerfeuer: typeof q.dauerfeuer === "boolean" ? q.dauerfeuer : basis.dauerfeuer
    };
  }

  function standardFuer(spiel) {
    return normKonfig(spiel && spiel.steuerung, STEUERUNG_STANDARD);
  }

  function leseKonfig(spiel) {
    var basis = standardFuer(spiel);
    var roh = null;
    try {
      roh = JSON.parse(localStorage.getItem("tg-c64-steuerung:" + spielKennung(spiel)) || "null");
    } catch (e) { roh = null; }
    return roh && typeof roh === "object" ? normKonfig(roh, basis) : basis;
  }

  function speichereKonfig() {
    if (!konfig) return;
    try {
      localStorage.setItem("tg-c64-steuerung:" + spielKennung(aktuelles && aktuelles.spiel), JSON.stringify(konfig));
    } catch (e) {}
  }

  function kurzBelegung(wert) {
    if (wert === "feuer") return "FEUER";
    if (wert === " ") return "SPACE";
    if (wert === "Enter") return "RETURN";
    if (wert === "Escape") return "RUN/STOP";
    if (wert === "Backspace") return "DEL";
    if (wert === "Home") return "HOME";
    return String(wert).toUpperCase();
  }

  function langBelegung(wert) {
    for (var i = 0; i < BELEGUNGEN.length; i++) {
      if (BELEGUNGEN[i].wert === wert) return BELEGUNGEN[i].text;
    }
    return String(wert);
  }

  /* --------------------------------------------------- Synthetische Tasten --- */
  function synthCode(key) {
    return "VK-" + String(key).replace(/[^A-Za-z0-9]+/g, "_");
  }

  function sendeSynthEvent(key, runter) {
    var ev;
    try {
      ev = new KeyboardEvent(runter ? "keydown" : "keyup", {
        key: key,
        code: synthCode(key),
        bubbles: true,
        cancelable: true
      });
    } catch (err) {
      ev = document.createEvent("Event");
      ev.initEvent(runter ? "keydown" : "keyup", true, true);
      ev.key = key;
      ev.code = synthCode(key);
    }
    window.dispatchEvent(ev);
  }

  function setzeSynthKey(token, key) {
    if (onlinePort) {
      if (onlinePort === 1 && window.TGC64Online) {
        window.TGC64Online.startTaste(key == null ? 0 : startTasten.indexOf(key));
      }
      return;
    }
    if (key === null || key === undefined) synthTasten.delete(token);
    else synthTasten.set(token, key);
    var neu = new Set();
    synthTasten.forEach(function (k) { neu.add(k); });
    synthAktiv.forEach(function (k) {
      if (!neu.has(k)) {
        synthAktiv.delete(k);
        sendeSynthEvent(k, false);
      }
    });
    neu.forEach(function (k) {
      if (!synthAktiv.has(k)) {
        synthAktiv.add(k);
        sendeSynthEvent(k, true);
      }
    });
  }

  function gibSynthFrei() {
    synthAktiv.forEach(function (k) { sendeSynthEvent(k, false); });
    synthAktiv.clear();
  }

  /* ------------------------------------------------------- Touch-Pads --- */
  function setzePadQuelle(port, token, maske) {
    port = Number(port) === 2 ? 2 : 1;
    if (onlinePort) port = onlinePort;
    var m = padQuellen[port];
    if (!maske) m.delete(token);
    else m.set(token, maske & 31);
    var neu = 0;
    m.forEach(function (wert) { neu |= wert; });
    if (padBits[port] === neu) return;
    padBits[port] = neu;
    sendePort(port);
  }

  function bindeDpad(el) {
    var token = "dpad:" + (el.id || "x");
    var zeiger = new Map();

    function richtung(e) {
      var r = el.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return 0;
      var tot = Math.max(8, Math.min(r.width, r.height) * 0.13);
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      var maske = 0;
      if (dx <= -tot) maske |= 4; else if (dx >= tot) maske |= 8;
      if (dy <= -tot) maske |= 1; else if (dy >= tot) maske |= 2;
      return maske;
    }

    function aktualisiere() {
      var maske = 0;
      zeiger.forEach(function (m) { maske |= m; });
      setzePadQuelle(Number(el.dataset.port) || 1, token, maske);
      el.querySelectorAll("[data-dir]").forEach(function (b) {
        b.classList.toggle("gedrueckt", (maske & DIR_BITS[b.dataset.dir]) !== 0);
      });
    }

    el.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      zeiger.set(e.pointerId, richtung(e));
      aktualisiere();
    });
    el.addEventListener("pointermove", function (e) {
      if (!zeiger.has(e.pointerId)) return;
      e.preventDefault();
      zeiger.set(e.pointerId, richtung(e));
      aktualisiere();
    });
    function ende(e) {
      if (zeiger.delete(e.pointerId)) aktualisiere();
    }
    el.addEventListener("pointerup", ende);
    el.addEventListener("pointercancel", ende);
    el.addEventListener("lostpointercapture", ende);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    padResets.push(function () {
      zeiger.clear();
      setzePadQuelle(Number(el.dataset.port) || 1, token, 0);
      el.querySelectorAll(".gedrueckt").forEach(function (b) { b.classList.remove("gedrueckt"); });
    });
  }
  document.querySelectorAll(".gb-dpad").forEach(bindeDpad);

  function bindeFeuer(btn) {
    var port = Number(btn.dataset.feuerPort) || 1;
    var token = "feuer:" + port;
    var zeiger = new Set();

    function runter(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      zeiger.add(e.pointerId);
      setzePadQuelle(port, token, 16);
      btn.classList.add("gedrueckt");
    }
    function hoch(e) {
      if (!zeiger.delete(e.pointerId)) return;
      if (zeiger.size) return;
      setzePadQuelle(port, token, 0);
      btn.classList.remove("gedrueckt");
    }
    btn.addEventListener("pointerdown", runter);
    btn.addEventListener("pointerup", hoch);
    btn.addEventListener("pointercancel", hoch);
    btn.addEventListener("lostpointercapture", hoch);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    padResets.push(function () {
      zeiger.clear();
      setzePadQuelle(port, token, 0);
      btn.classList.remove("gedrueckt");
    });
  }
  document.querySelectorAll(".gb-feuer").forEach(bindeFeuer);

  function bindeSynthTaste(btn, keyFn, prefix) {
    var zeiger = new Map();

    function runter(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      if (zeiger.has(e.pointerId)) return;
      var token = prefix + ":" + e.pointerId;
      zeiger.set(e.pointerId, token);
      setzeSynthKey(token, keyFn());
      btn.classList.add("gedrueckt");
    }
    function hoch(e) {
      var token = zeiger.get(e.pointerId);
      if (!token) return;
      zeiger.delete(e.pointerId);
      setzeSynthKey(token, null);
      if (!zeiger.size) btn.classList.remove("gedrueckt");
    }
    btn.addEventListener("pointerdown", runter);
    btn.addEventListener("pointerup", hoch);
    btn.addEventListener("pointercancel", hoch);
    btn.addEventListener("lostpointercapture", hoch);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    halteResets.push(function () {
      zeiger.forEach(function (token) { setzeSynthKey(token, null); });
      zeiger.clear();
      btn.classList.remove("gedrueckt");
    });
  }

  var startTasten = ["", "Enter", " ", "1", "2"];
  bindeSynthTaste($("gbZwei"), function () { return "2"; }, "sonder-zwei");
  bindeSynthTaste($("gbEnter"), function () { return "Enter"; }, "sonder-enter");
  bindeSynthTaste($("gbSpace"), function () { return " "; }, "sonder-space");

  var aktionZeiger = new Map();

  function aktionSetze(rec, an) {
    rec.an = !!an;
    if (onlinePort) {
      setzePadQuelle(onlinePort, rec.token, an ? 16 : 0);
      return;
    }
    if (rec.belegung === "feuer") {
      var port = konfig && konfig.modus === "zwei"
        ? (rec.aktion === "A" ? 1 : 2)
        : ((konfig && konfig.port === 2) ? 2 : 1);
      setzePadQuelle(port, rec.token, an ? 16 : 0);
    } else {
      setzeSynthKey(rec.token, an ? rec.belegung : null);
    }
  }

  function bindeAktion(btn, aktion) {
    var zeiger = new Map();

    function runter(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      if (zeiger.has(e.pointerId) || !konfig) return;
      var rec = {
        aktion: aktion,
        token: "aktion:" + aktion + ":" + e.pointerId,
        belegung: konfig[aktion.toLowerCase()],
        an: false,
        timer: null
      };
      zeiger.set(e.pointerId, rec);
      aktionZeiger.set(rec.token, rec);
      aktionSetze(rec, true);
      if (konfig.dauerfeuer) {
        rec.timer = setInterval(function () {
          if (!zeiger.has(e.pointerId)) return;
          aktionSetze(rec, !rec.an);
        }, 100);
      }
      btn.classList.add("gedrueckt");
    }
    function hoch(e) {
      var rec = zeiger.get(e.pointerId);
      if (!rec) return;
      zeiger.delete(e.pointerId);
      aktionZeiger.delete(rec.token);
      if (rec.timer) clearInterval(rec.timer);
      aktionSetze(rec, false);
      if (!zeiger.size) btn.classList.remove("gedrueckt");
    }
    btn.addEventListener("pointerdown", runter);
    btn.addEventListener("pointerup", hoch);
    btn.addEventListener("pointercancel", hoch);
    btn.addEventListener("lostpointercapture", hoch);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    halteResets.push(function () {
      zeiger.forEach(function (rec) {
        aktionZeiger.delete(rec.token);
        if (rec.timer) clearInterval(rec.timer);
        aktionSetze(rec, false);
      });
      zeiger.clear();
      btn.classList.remove("gedrueckt");
    });
  }

  bindeAktion($("gbA"), "A");
  bindeAktion($("gbB"), "B");

  function alleLos() {
    halteResets.forEach(function (fn) { fn(); });
    padResets.forEach(function (fn) { fn(); });
    aktionZeiger.forEach(function (rec) { if (rec.timer) clearInterval(rec.timer); });
    aktionZeiger.clear();
    synthTasten.clear();
    gibSynthFrei();
    document.querySelectorAll(".c64-steuer .gedrueckt, .c64-tastatur .gedrueckt").forEach(function (b) {
      b.classList.remove("gedrueckt");
    });
    tasten.clear();
    tastenBits[1] = 0;
    tastenBits[2] = 0;
    padQuellen[1].clear();
    padQuellen[2].clear();
    padBits[1] = 0;
    padBits[2] = 0;
    sendePort(1);
    sendePort(2);
  }

  function tastenNeu() {
    if (onlinePort) {
      var om = 0;
      tasten.forEach(function (wert) { om |= wert[1]; });
      tastenBits[onlinePort] = om;
      tastenBits[3 - onlinePort] = 0;
      sendePort(onlinePort);
      return;
    }
    tastenBits[1] = 0;
    tastenBits[2] = 0;
    tasten.forEach(function (wert) { tastenBits[wert[0]] |= wert[1]; });
    sendePort(1);
    sendePort(2);
  }

  window.addEventListener("keydown", function (e) {
    if (spielseite.hidden) return;
    var k = KEYMAP[e.code];
    if (!k) return;
    var tag = (e.target && e.target.tagName ? e.target.tagName : "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    e.preventDefault();
    if (e.repeat) return;
    tasten.set(e.code, k);
    tastenNeu();
  }, { passive: false });

  window.addEventListener("keyup", function (e) {
    if (!KEYMAP[e.code]) return;
    if (!spielseite.hidden) e.preventDefault();
    if (tasten.delete(e.code)) tastenNeu();
  });

  window.addEventListener("blur", function () {
    if (!spielseite.hidden) alleLos();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && !spielseite.hidden) alleLos();
  });

  /* -------------------------------------------- Steuerungs-Oberflaeche --- */
  function fuelleBelegungsSelects() {
    ["einstA", "einstB"].forEach(function (id) {
      var sel = $(id);
      if (!sel) return;
      sel.textContent = "";
      BELEGUNGEN.forEach(function (b) {
        var opt = document.createElement("option");
        opt.value = b.wert;
        opt.textContent = b.text;
        sel.appendChild(opt);
      });
    });
  }

  function baueTastatur() {
    var box = $("c64TastaturReihen");
    if (!box) return;
    box.textContent = "";
    TASTATUR_REIHEN.forEach(function (reihe) {
      var row = document.createElement("div");
      row.className = "c64-tastatur-reihe";
      reihe.forEach(function (eintrag) {
        var b = document.createElement("button");
        b.type = "button";
        b.tabIndex = -1;
        b.className = "c64-taste";
        b.textContent = eintrag[0];
        b.dataset.key = eintrag[1];
        b.setAttribute("aria-label", "C64-Taste " + eintrag[0]);
        bindeSynthTaste(b, function () { return eintrag[1]; }, "kb");
        row.appendChild(b);
      });
      box.appendChild(row);
    });
  }

  function wendeKonfigAn() {
    if (!konfig) return;
    var zwei = konfig.modus === "zwei";
    spielseite.classList.toggle("modus-zwei", zwei);
    var dpad1 = $("gbDpad1");
    var port1 = zwei ? 1 : konfig.port;
    dpad1.dataset.port = String(port1);
    dpad1.setAttribute("aria-label", "Steuerkreuz Joystick-Port " + port1);
    $("gbDpad2").dataset.port = "2";

    $("gbABelegung").textContent = kurzBelegung(konfig.a);
    $("gbBBelegung").textContent = kurzBelegung(konfig.b);
    $("gbA").setAttribute("aria-label", "Aktion A: " + langBelegung(konfig.a));
    $("gbB").setAttribute("aria-label", "Aktion B: " + langBelegung(konfig.b));

    $("einstSpiel").textContent = aktuelles && aktuelles.titel ? "– " + aktuelles.titel : "";
    $("einstPort").value = String(konfig.port);
    $("einstPort").disabled = zwei;
    $("einstA").value = konfig.a;
    $("einstB").value = konfig.b;
    $("einstModus").value = konfig.modus;
    $("einstDauerfeuer").checked = !!konfig.dauerfeuer;
  }

  function liesEinstellungen() {
    return {
      port: $("einstPort").value === "2" ? 2 : 1,
      a: $("einstA").value,
      b: $("einstB").value,
      modus: $("einstModus").value === "zwei" ? "zwei" : "gameboy",
      dauerfeuer: $("einstDauerfeuer").checked
    };
  }

  function uebernehmeEinstellungen(neu, speichern) {
    if (!konfig) return;
    alleLos();
    konfig = normKonfig(neu, standardFuer(aktuelles && aktuelles.spiel));
    if (aktuelles) aktuelles.konfig = konfig;
    if (speichern) speichereKonfig();
    wendeKonfigAn();
  }

  function setzePanel(typ) {
    var einstOffen = typ === "einst";
    var tastOffen = typ === "tastatur";
    if (typ !== null) alleLos();
    einstellungen.hidden = !einstOffen;
    tastatur.hidden = !tastOffen;
    spielseite.classList.toggle("tastatur-offen", tastOffen);
    btnSteuerung.setAttribute("aria-pressed", einstOffen ? "true" : "false");
    btnTastatur.setAttribute("aria-pressed", tastOffen ? "true" : "false");
  }

  btnSteuerung.addEventListener("click", function () {
    if (!konfig) return;
    setzePanel(einstellungen.hidden ? "einst" : null);
  });
  btnTastatur.addEventListener("click", function () {
    setzePanel(tastatur.hidden ? "tastatur" : null);
  });
  $("btnTastaturSchliessen").addEventListener("click", function () { setzePanel(null); });
  $("btnEinstSchliessen").addEventListener("click", function () { setzePanel(null); });
  $("btnEinstFertig").addEventListener("click", function () { setzePanel(null); });
  $("btnEinstReset").addEventListener("click", function () {
    if (!konfig) return;
    alleLos();
    try { localStorage.removeItem("tg-c64-steuerung:" + spielKennung(aktuelles && aktuelles.spiel)); } catch (e) {}
    konfig = standardFuer(aktuelles && aktuelles.spiel);
    if (aktuelles) aktuelles.konfig = konfig;
    wendeKonfigAn();
  });
  ["einstPort", "einstA", "einstB", "einstModus", "einstDauerfeuer"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      uebernehmeEinstellungen(liesEinstellungen(), true);
    });
  });

  /* ------------------------------------------------------- Spiel starten --- */
  function ladeRombeschreibung(schluessel) {
    var r = (D.systemRoms || {})[schluessel];
    if (!r) return Promise.reject(new Error("Unbekanntes System-ROM: " + schluessel));
    return fetch((D.openRoms || "roms/open-roms/") + r.datei, { cache: "force-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error(r.name + "-ROM fehlt (" + res.status + ").");
        return res.arrayBuffer().then(function (buf) {
          var bytes = new Uint8Array(buf);
          if (bytes.length !== r.groesse) {
            throw new Error(r.name + "-ROM hat " + bytes.length + " statt " + r.groesse + " Bytes.");
          }
          return bytes;
        });
      })
      .catch(function (err) {
        throw new Error("System-ROM " + r.name + " konnte nicht geladen werden. Die Seite muss über einen Webserver laufen. (" + err.message + ")");
      });
  }

  async function starte(titel, name, bytes, spiel, optionen) {
    beende(false);
    var kennung = ++startKennung;

    aktuelles = { titel: titel, name: name, bytes: bytes, spiel: spiel || null };
    konfig = onlinePort ? onlineKonfig() : leseKonfig(spiel || null);
    aktuelles.konfig = konfig;
    auswahlScroll = window.scrollY || 0;
    spielNameEl.textContent = titel;
    btnNeustart.disabled = true;
    setStatus("Emulator wird geladen …");
    spielseite.hidden = false;
    document.body.classList.add("c64-spielt");
    auswahl.setAttribute("aria-hidden", "true");
    zeigeLade("Emulator und System-ROMs werden geladen …", false);
    setzePanel(null);
    alleLos();
    wendeKonfigAn();

    try {
      var laden = [
        ladeRombeschreibung("basic"),
        ladeRombeschreibung("kernal"),
        ladeRombeschreibung("chargen")
      ];
      if (D.systemRoms && D.systemRoms.drive) laden.push(ladeRombeschreibung("drive"));
      var roms = await Promise.all(laden);
      if (kennung !== startKennung) return false;
      if (!modul) modul = await import("./emulator/emulator.js");
      if (kennung !== startKennung) return false;

      zeigeLade("C64 startet und das Spiel wird geladen …", false);
      var ctl = await modul.starteC64({
        canvas: canvas,
        roms: { basic: roms[0], kernal: roms[1], chargen: roms[2], drive: roms[3] || null },
        spiel: { name: name, bytes: bytes, start: (spiel && spiel.start) || "" },
        ton: tonAn,
        pausiert: !!(optionen && optionen.pausiert),
        onStatus: function (text) { if (kennung === startKennung) setStatus(text || ""); }
      });
      if (kennung !== startKennung) {
        if (modul) modul.beendeC64();
        return false;
      }
      if (!ctl) throw new Error("Der C64-Emulator konnte nicht gestartet werden.");

      steuerung = ctl;
      zeigeLade("", false);
      sendePort(1);
      sendePort(2);
      btnNeustart.disabled = false;
      var info = ctl.info ? ctl.info() : {};
      setStatus(info && info.ready === false ? "C64 läuft (Bootanzeige nicht erkannt)" : "C64 läuft");
      return true;
    } catch (err) {
      if (kennung !== startKennung) return false;
      steuerung = null;
      zeigeLade("Start fehlgeschlagen: " + (err && err.message ? err.message : String(err)), true);
      setStatus("Start fehlgeschlagen");
      return false;
    }
  }

  function beende(zurueck) {
    startKennung++;
    setzePanel(null);
    alleLos();
    if (modul && modul.beendeC64) {
      try { modul.beendeC64(); } catch (err) {}
    }
    steuerung = null;
    konfig = null;
    aktuelles = null;
    if (zurueck) {
      spielseite.hidden = true;
      document.body.classList.remove("c64-spielt");
      auswahl.removeAttribute("aria-hidden");
      btnNeustart.disabled = true;
      zeigeLade("", false);
      setStatus("");
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
      var y = auswahlScroll;
      requestAnimationFrame(function () { window.scrollTo(0, y); });
    }
  }

  function startePfad(titel, pfad, spiel, optionen) {
    setMeldung("Spielabbild wird geladen …");
    return fetch(pfad, { cache: "no-store" })
      .then(function (res) {
        var typ = res.headers.get("content-type") || "";
        if (!res.ok || /text\/html/i.test(typ)) throw new Error("Spielabbild nicht gefunden.");
        return res.arrayBuffer();
      })
      .then(function (buf) {
        setMeldung("");
        return starte(titel, pfad.split("/").pop(), new Uint8Array(buf), spiel, optionen);
      })
      .catch(function (err) {
        setMeldungFehler((err && err.message) || String(err));
        return false;
      });
  }

  function dateiName(name) {
    return String(name || "Spiel").replace(/\.(prg|d64|t64)$/i, "").replace(/[_-]+/g, " ").trim() || "Spiel";
  }

  function dateiPruefen(name) {
    var klein = String(name || "").toLowerCase();
    for (var i = 0; i < ENDUNGEN.length; i++) {
      if (klein.slice(-ENDUNGEN[i].length) === ENDUNGEN[i]) return true;
    }
    return false;
  }

  function waehleDatei(ziel) {
    dateiZiel = ziel || null;
    dateiInput.value = "";
    dateiInput.click();
  }

  dateiInput.addEventListener("change", function () {
    var datei = dateiInput.files && dateiInput.files[0];
    var ziel = dateiZiel;
    dateiZiel = null;
    dateiInput.value = "";
    if (!datei) return;
    if (!dateiPruefen(datei.name)) {
      setMeldungFehler("Nur .prg, .d64 und .t64 werden unterstützt.");
      return;
    }
    setMeldung("Datei wird gelesen …");
    datei.arrayBuffer().then(function (buf) {
      setMeldung("");
      return starte(ziel ? ziel.name : dateiName(datei.name), datei.name, new Uint8Array(buf), ziel || null);
    }).catch(function (err) {
      setMeldungFehler("Datei konnte nicht gelesen werden: " + (err && err.message ? err.message : err));
    });
  });

  /* ---------------------------------------------------------- Auswahl-UI --- */
  function baueAuswahl() {
    var box = $("c64-spiele");
    if (!box) return;
    box.textContent = "";

    var liste = (D.spiele || []).slice().sort(function (a, b) {
      return String(a.name || "").localeCompare(String(b.name || ""), "de", { sensitivity: "base", numeric: true });
    });
    liste.forEach(function (spiel, index) {
      var nummer = Number(spiel.nummer) > 0 ? Number(spiel.nummer) : index + 1;
      var karte = document.createElement("article");
      karte.className = "c64-karte";
      karte.dataset.nummer = String(nummer);
      karte.dataset.spiel = String(spiel.id || "");
      karte.setAttribute("aria-label", "Spiel " + nummer + ": " + spiel.name);

      var kopf = document.createElement("div");
      kopf.className = "c64-karte-kopf";
      var nummerEl = document.createElement("span");
      nummerEl.className = "c64-nummer";
      nummerEl.setAttribute("aria-hidden", "true");
      nummerEl.textContent = String(nummer);
      var symbol = document.createElement("span");
      symbol.className = "c64-symbol";
      symbol.setAttribute("aria-hidden", "true");
      symbol.textContent = "C64";
      var textKopf = document.createElement("div");
      var titel = document.createElement("h3");
      titel.textContent = spiel.name;
      var merkmale = document.createElement("div");
      merkmale.className = "c64-merkmale";

      var chips = [];
      if (spiel.spieler === 2) chips.push(["2 Spieler", ""]);
      chips.push(["Joystick 1 + 2", ""]);
      if (spiel.getestet) chips.push(["getestet", "getestet"]);
      else chips.push(["nicht getestet", "ungtestet"]);
      var vorhandenChip = null;
      chips.forEach(function (c) {
        var chip = document.createElement("span");
        chip.className = "c64-chip" + (c[1] ? " " + c[1] : "");
        chip.textContent = c[0];
        merkmale.appendChild(chip);
        if (c[0] === "nicht getestet") vorhandenChip = chip;
      });

      textKopf.appendChild(titel);
      textKopf.appendChild(merkmale);
      kopf.appendChild(nummerEl);
      kopf.appendChild(symbol);
      kopf.appendChild(textKopf);
      karte.appendChild(kopf);

      var beschreibung = document.createElement("p");
      beschreibung.className = "c64-beschreibung";
      beschreibung.textContent = spiel.beschreibung || "";
      karte.appendChild(beschreibung);

      var hinweis = document.createElement("p");
      hinweis.className = "c64-hinweiszeile";
      hinweis.textContent = spiel.hinweis || "";
      karte.appendChild(hinweis);

      var aktionen = document.createElement("div");
      aktionen.className = "c64-karte-aktionen";
      var startBtn = document.createElement("button");
      startBtn.type = "button";
      startBtn.className = "c64-knopf c64-knopf-haupt";
      startBtn.disabled = true;
      startBtn.textContent = "Prüfe Abbild …";
      startBtn.setAttribute("aria-label", "Spiel " + nummer + " " + spiel.name + " starten");
      var dateiBtn = document.createElement("button");
      dateiBtn.type = "button";
      dateiBtn.className = "c64-knopf";
      dateiBtn.textContent = "Abbild wählen …";
      dateiBtn.title = "Eigene rechtmäßige " + (spiel.formate || ".d64/.prg/.t64") + "-Datei wählen";
      dateiBtn.addEventListener("click", function () { waehleDatei(spiel); });
      aktionen.appendChild(startBtn);
      aktionen.appendChild(dateiBtn);
      karte.appendChild(aktionen);

      if (spiel.datei) {
        startBtn.addEventListener("click", function () {
          startBtn.disabled = true;
          startBtn.textContent = "Startet …";
          startePfad(spiel.name, spiel.datei, spiel).then(function () {
            startBtn.textContent = "Spiel starten";
            headPruefen(spiel, startBtn, vorhandenChip);
          });
        });
        fetch(spiel.datei, { method: "HEAD", cache: "no-store" }).then(function (res) {
          var typ = res.headers.get("content-type") || "";
          if (res.ok && !/text\/html/i.test(typ)) {
            startBtn.disabled = false;
            startBtn.textContent = "Spiel starten";
            if (vorhandenChip) {
              vorhandenChip.classList.remove("ungtestet");
              vorhandenChip.classList.add("getestet");
              vorhandenChip.textContent = "Abbild vorhanden";
            }
            headPruefen(spiel, startBtn, vorhandenChip);
          } else {
            startBtn.disabled = true;
            startBtn.textContent = "Abbild fehlt";
          }
        }).catch(function () {
          startBtn.disabled = true;
          startBtn.textContent = "Abbild fehlt";
        });
      } else {
        startBtn.textContent = "Kein Abbild hinterlegt";
      }
      box.appendChild(karte);
    });
  }

  function headPruefen(spiel, startBtn, chip) {
    if (spiel.getestet) return;
    if (chip) {
      chip.classList.remove("ungtestet");
      chip.classList.remove("ungtestet");
      chip.classList.add("vorhanden");
      chip.textContent = "Abbild lokal gefunden – nicht getestet";
    }
  }

  /* ------------------------------------------------------------ Knöpfe --- */
  var link = $("zurueckLink");
  try {
    var ziel = new URLSearchParams(location.search).get("zurueck");
    if (ziel) {
      var u = new URL(ziel, location.href);
      if (u.origin === location.origin) link.href = u.href;
    }
  } catch (e) {}

  $("eigenesWaehlen").addEventListener("click", function () { waehleDatei(null); });
  function onlineVerlassen() {
    if (window.TGC64Online && typeof window.TGC64Online.verlassen === "function") {
      window.TGC64Online.verlassen();
      return true;
    }
    return false;
  }
  btnZurueck.addEventListener("click", function () { if (!onlineVerlassen()) beende(true); });
  ladeZurueck.addEventListener("click", function () { if (!onlineVerlassen()) beende(true); });

  btnNeustart.addEventListener("click", function () {
    if (onlinePort) return;
    if (!aktuelles || btnNeustart.disabled) return;
    starte(aktuelles.titel, aktuelles.name, aktuelles.bytes, aktuelles.spiel);
  });

  btnTon.addEventListener("click", function () {
    tonAn = !tonAn;
    try { localStorage.setItem("tg-c64-ton", tonAn ? "1" : "0"); } catch (e) {}
    syncTon();
    if (steuerung && steuerung.setTon) steuerung.setTon(tonAn);
  });

  btnVollbild.addEventListener("click", function () {
    if (!document.fullscreenElement) {
      if (spielseite.requestFullscreen) spielseite.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  });
  document.addEventListener("fullscreenchange", function () {
    btnVollbild.textContent = document.fullscreenElement ? "Fenster" : "Vollbild";
  });

  /* ------------------------------------------------------ Online-Bruecke --- */
  function onlineSignatur() {
    if (!steuerung || !canvas) return "";
    var ctx = canvas.getContext("2d");
    if (!ctx) return "";
    var d;
    try { d = ctx.getImageData(41, 41, 320, 200).data; } catch (e) { return ""; }
    var bits = [];
    for (var cy = 0; cy < 8; cy++) {
      for (var cx = 0; cx < 16; cx++) {
        var h = 2166136261;
        var x0 = cx * 20, y0 = cy * 25;
        for (var y = 0; y < 25; y += 2) {
          var row = (y0 + y) * 320 * 4;
          for (var x = 0; x < 20; x += 2) {
            var i = row + (x0 + x) * 4;
            h ^= d[i] + (d[i + 1] << 8) + (d[i + 2] << 16);
            h = Math.imul(h, 16777619);
          }
        }
        bits.push((h >>> 26) & 3);
      }
    }
    var out = "";
    for (var k = 0; k < bits.length; k += 4) {
      var b = ((bits[k] << 6) | (bits[k + 1] << 4) | (bits[k + 2] << 2) | bits[k + 3]) & 255;
      out += (b < 16 ? "0" : "") + b.toString(16);
    }
    return out || "0";
  }

  function setzeOnlineRolle(port) {
    spielseite.classList.toggle("online-host", port === 1);
    onlinePort = (port === 1 || port === 2) ? Number(port) : 0;
    onlineFremdBits = 0;
    try { window.inhibitKeyboard = !!onlinePort; } catch (e) {}
    spielseite.classList.toggle("online-aktiv", !!onlinePort);
    if (onlinePort) {
      setzePanel(null);
      if (konfig) {
        konfig = onlineKonfig();
        if (aktuelles) aktuelles.konfig = konfig;
        wendeKonfigAn();
      }
    }
  }

  var letzteTaste = 0;
  function startKey(e) {
    if (onlinePort !== 1 || !window.TGC64Online || !e.isTrusted) return;
    var wert = startTasten.indexOf(e.key);
    if (wert < 1) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    window.TGC64Online.startTaste(e.type === "keydown" ? wert : 0);
  }
  window.addEventListener("keydown", startKey, true);
  window.addEventListener("keyup", startKey, true);
  window.addEventListener("blur", function () {
    if (window.TGC64Online) window.TGC64Online.startTaste(0);
  });
  window.TGC64Steuerung = {
    bildpaar: function (bits) {
      if (!steuerung) return;
      steuerung.setPort(1, bits & 31);
      steuerung.setPort(2, (bits >> 5) & 31);
      var taste = bits >> 10;
      if (taste !== letzteTaste) {
        steuerung.onlineTaste(startTasten[taste]);
        letzteTaste = taste;
      }
      steuerung.onlineBildpaar();
    },
    setzeOnlineRolle: setzeOnlineRolle,
    setzeGegnerBits: function (bits) {
      onlineFremdBits = Number(bits) & 31;
      if (onlinePort) sendePort(3 - onlinePort);
    },
    setzeEingabeMelder: function (fn) { onlineMelder = typeof fn === "function" ? fn : null; },
    starteOnlineSpiel: function (spielId) {
      var liste = (D.spiele || []);
      var spiel = null;
      for (var i = 0; i < liste.length; i++) {
        if (String(liste[i].id) === String(spielId)) { spiel = liste[i]; break; }
      }
      if (!spiel) return Promise.reject(new Error("Spielabbild nicht in der Auswahl gefunden."));
      if (onlinePort) { konfig = onlineKonfig(); }
      return startePfad(spiel.name, spiel.datei, spiel, { pausiert: true });
    },
    pausiere: function () { if (steuerung && steuerung.pause) { try { steuerung.pause(); } catch (e) {} } },
    fortsetzen: function () { if (steuerung && steuerung.resume) { try { steuerung.resume(); } catch (e) {} } },
    schnappschuss: function () {
      if (!steuerung || !steuerung.serialize) return null;
      try { return steuerung.serialize(); } catch (e) { return null; }
    },
    ladeSchnappschuss: function (text) {
      if (!steuerung || !steuerung.deserialize) return false;
      try { return !!steuerung.deserialize(text); } catch (e) { return false; }
    },
    signatur: onlineSignatur,
    bereit: function () { return !!steuerung && !spielseite.hidden; },
    beendeSpiel: function () { beende(true); }
  };

  fuelleBelegungsSelects();
  baueTastatur();
  syncTon();
  baueAuswahl();
})();
