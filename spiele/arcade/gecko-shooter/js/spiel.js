/* ============================================================================
   GECKO SHOOTER – Spiel, Darstellung und Schnittstelle 2.0
   Eigenständig: kein /api/, kein Connector, kein Internet.
   Grafiken, Waffen und Welten kommen ausschließlich aus den Konfigurationen
   in js/welten/*.js, js/waffen.js und den Asset-Ordnern.
   ========================================================================== */
(function () {
  "use strict";

  var I = window.GeckoShooter.__intern;
  var API = window.GeckoShooter;
  var WELTEN = ["normal", "buben", "maedchen"];
  var STIL_ZU_WELT = { klassisch: "normal", normal: "normal", maedchen: "maedchen", buben: "buben" };
  var MAX_LEVEL = 20;
  var SPEICHER = {
    einstellungen: "gecko-shooter-einstellungen",
    rekorde: "gecko-shooter-highscores",
    letzte: "gecko-shooter-letzte"
  };

  var STUFEN = {
    leicht: { name: "Leicht", tempo: 0.8, spawn: 1.28, max: 5, leben: 5, punkte: 0.8 },
    normal: { name: "Normal", tempo: 1, spawn: 1, max: 7, leben: 4, punkte: 1 },
    schwer: { name: "Schwer", tempo: 1.22, spawn: 0.8, max: 9, leben: 3, punkte: 1.25 },
    extrem: { name: "Extrem", tempo: 1.46, spawn: 0.64, max: 12, leben: 2, punkte: 1.5 }
  };

  var MODI = {
    zeit60: {
      name: "60 Sekunden", kurz: "60", einheit: "SEK", zeit: 60,
      text: "Eine Minute. Jeder Treffer zählt, jede Sekunde zählt."
    },
    zeit90: {
      name: "90 Sekunden", kurz: "90", einheit: "SEK", zeit: 90,
      text: "Anderthalb Minuten für die große Jagd."
    },
    endlos: {
      name: "Endlos", kurz: "∞", einheit: "OFFEN", zeit: null,
      text: "Deine Leben, immer schnellere Ziele. Wie weit kommst du?"
    },
    level: {
      name: "Level", kurz: "LV", einheit: "WELLE", zeit: 47,
      text: "Zwanzig Level mit steigender Quote und engerer Zeit."
    },
    praezision: {
      name: "Präzision", kurz: "1:1", einheit: "MUN", zeit: 60,
      text: "Wenig Munition, hohe Quote. Jeder Schuss muss sitzen."
    }
  };

  var el = {};
  var F = { breite: 1000, hoehe: 600, dpr: 1, skala: 1, deckungY: 460 };
  var ctx = null;
  var auswahl = null;
  var externWelt = false;
  var spiel = null;
  var laeuft = false;
  var pausiert = false;
  var beendet = false;
  var startbildschirm = true;
  var tick = 0;
  var letzterFrame = 0;
  var animation = null;
  var zeiger = { x: 500, y: 300, unten: false, imFeld: false, id: null };
  var sprachTimer = 0;
  var zuletztHud = -1;
  var geladen = false;

  /* --------------------------------------------------------------- Speicher */
  function kopie(wert) {
    try { return JSON.parse(JSON.stringify(wert)); } catch (e) { return wert; }
  }

  function hat(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function leseJson(key) {
    try {
      var roh = localStorage.getItem(key);
      return roh ? JSON.parse(roh) : null;
    } catch (e) { return null; }
  }

  function schreibeJson(key, wert) {
    try { localStorage.setItem(key, JSON.stringify(wert)); } catch (e) { /* ohne Speicher weiter */ }
  }

  function weltAusStil(stil) {
    return STIL_ZU_WELT[stil] || null;
  }

  function stilAusWelt(id) {
    if (id === "normal") return "klassisch";
    if (id === "buben") return "buben";
    if (id === "maedchen") return "maedchen";
    return null;
  }

  function startWelt() {
    try {
      if (window.TGStil) {
        var id = weltAusStil(window.TGStil.hole());
        if (id) return id;
      }
    } catch (e) {}
    return "normal";
  }

  function ladeAuswahl() {
    var standard = {
      welt: startWelt(),
      modus: "zeit60",
      stufe: "normal",
      level: 1,
      waffe: "pistole",
      sound: true
    };
    var roh = leseJson(SPEICHER.einstellungen);
    if (roh && typeof roh === "object" && !Array.isArray(roh)) {
      if (WELTEN.indexOf(roh.welt) >= 0) standard.welt = roh.welt;
      if (hat(MODI, roh.modus)) standard.modus = roh.modus;
      if (hat(STUFEN, roh.stufe)) standard.stufe = roh.stufe;
      if (Number.isInteger(roh.level) && roh.level >= 1 && roh.level <= MAX_LEVEL) standard.level = roh.level;
      if (hat(I.waffen, roh.waffe)) standard.waffe = roh.waffe;
      if (typeof roh.sound === "boolean") standard.sound = roh.sound;
    }
    return standard;
  }

  function speichereAuswahl() {
    if (!auswahl) return;
    schreibeJson(SPEICHER.einstellungen, {
      welt: auswahl.welt,
      modus: auswahl.modus,
      stufe: auswahl.stufe,
      level: auswahl.level,
      waffe: auswahl.waffe,
      sound: auswahl.sound
    });
  }

  function ladeRekorde() {
    var roh = leseJson(SPEICHER.rekorde);
    if (roh && Array.isArray(roh.liste)) {
      return roh.liste.filter(function (r) {
        return r && typeof r.punkte === "number" && isFinite(r.punkte);
      }).slice(0, 20);
    }
    return [];
  }

  function speichereRekord() {
    if (!spiel) return;
    var liste = ladeRekorde();
    liste.push({
      punkte: Math.max(0, Math.round(spiel.punkte)),
      welt: spiel.weltId,
      modus: spiel.modusId,
      stufe: spiel.stufeId,
      waffe: spiel.waffeId,
      treffer: spiel.treffer,
      schuesse: spiel.schuesse,
      datum: new Date().toISOString()
    });
    liste.sort(function (a, b) { return b.punkte - a.punkte; });
    schreibeJson(SPEICHER.rekorde, { version: 1, liste: liste.slice(0, 10) });
    schreibeJson(SPEICHER.letzte, {
      punkte: spiel.punkte, modus: spiel.modusId, welt: spiel.weltId,
      datum: new Date().toISOString()
    });
  }

  function besterWert(modusId) {
    var beste = 0;
    ladeRekorde().forEach(function (r) {
      if (r.modus === modusId && r.punkte > beste) beste = r.punkte;
    });
    return beste;
  }

  /* ------------------------------------------------------------------- DOM */
  function $(sel) { return document.querySelector(sel); }
  function holeDom() {
    el.start = $("#startBildschirm");
    el.spiel = $("#spielBereich");
    el.feld = $("#feld");
    el.buehne = $("#buehne");
    el.overlay = $("#overlay");
    el.blatt = $("#overlayBlatt");
    el.weltWahl = $("#weltWahl");
    el.weltFest = $("#weltFest");
    el.modusWahl = $("#modusWahl");
    el.stufenWahl = $("#stufenWahl");
    el.waffenWahl = $("#waffenWahl");
    el.rekordListe = $("#rekordListe");
    el.startStatus = $("#startStatus");
    el.startRekord = $("#startRekord");
    el.startSzene = $("#startSzene");
    el.startHeld = $("#startHeld");
    el.soundKnopf = $("#soundKnopf");
    el.vollbildKnopf = $("#vollbildKnopf");
    el.hudZeit = $("#hudZeit");
    el.hudPunkte = $("#hudPunkte");
    el.hudCombo = $("#hudCombo");
    el.hudLeben = $("#hudLeben");
    el.hudMunition = $("#hudMunition");
    el.hudWaffe = $("#hudWaffe");
    el.hudMulti = $("#hudMulti");
    el.hudZiel = $("#hudZiel");
    el.steuerungWaffen = $("#steuerungWaffen");
    el.nachladenKnopf = $("#nachladenKnopf");
    el.pauseKnopf = $("#pauseKnopf");
    el.stopKnopf = $("#stopKnopf");
  }

  function text(eltern, tag, klassen, inhalt) {
    var n = document.createElement(tag);
    if (klassen) n.className = klassen;
    if (inhalt !== undefined) n.textContent = inhalt;
    if (eltern) eltern.appendChild(n);
    return n;
  }

  function setzeBild(img, src) {
    if (!img) return;
    img.onerror = function () {
      img.style.visibility = "hidden";
      img.alt = "";
    };
    img.src = I.lader && I.lader.pfad ? I.lader.pfad(src) : src;
  }

  /* ------------------------------------------------------------ Startseite */
  function baueWeltKarten() {
    if (!el.weltWahl) return;
    el.weltWahl.innerHTML = "";
    WELTEN.forEach(function (id) {
      var w = I.welten[id];
      if (!w) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "welt-karte";
      b.dataset.welt = id;
      b.setAttribute("aria-pressed", "false");

      var bild = document.createElement("img");
      bild.className = "welt-karte__bild";
      bild.alt = "";
      setzeBild(bild, w.karte);
      b.appendChild(bild);

      var held = document.createElement("img");
      held.className = "welt-karte__held";
      held.alt = "";
      setzeBild(held, w.held);
      b.appendChild(held);

      var inhalt = text(b, "span", "welt-karte__inhalt", "");
      text(inhalt, "span", "welt-karte__marke", w.marke);
      text(inhalt, "strong", "welt-karte__name", w.name);
      text(inhalt, "span", "welt-karte__text", w.beschreibung);

      b.addEventListener("click", function () {
        if (externWelt) return;
        waehleWelt(id, false);
      });
      el.weltWahl.appendChild(b);
    });
  }

  function baueModusKarten() {
    if (!el.modusWahl) return;
    el.modusWahl.innerHTML = "";
    Object.keys(MODI).forEach(function (id) {
      var m = MODI[id];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "modus-karte";
      b.dataset.modus = id;
      b.setAttribute("aria-pressed", "false");
      var kopf = text(b, "span", "modus-karte__kopf", "");
      text(kopf, "span", "modus-karte__kurz", m.kurz);
      text(kopf, "span", "modus-karte__einheit", m.einheit);
      text(b, "strong", "modus-karte__name", m.name);
      text(b, "span", "modus-karte__text", m.text);
      b.addEventListener("click", function () {
        if (laeuft) return;
        auswahl.modus = id;
        speichereAuswahl();
        aktualisiereStart();
      });
      el.modusWahl.appendChild(b);
    });
  }

  function baueStufenKarten() {
    if (!el.stufenWahl) return;
    el.stufenWahl.innerHTML = "";
    Object.keys(STUFEN).forEach(function (id) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "stufe-knopf";
      b.dataset.stufe = id;
      b.textContent = STUFEN[id].name;
      b.addEventListener("click", function () {
        if (laeuft) return;
        auswahl.stufe = id;
        speichereAuswahl();
        aktualisiereStart();
      });
      el.stufenWahl.appendChild(b);
    });
  }

  function baueWaffenKarten() {
    if (!el.waffenWahl) return;
    el.waffenWahl.innerHTML = "";
    Object.keys(I.waffen).forEach(function (id, index) {
      var w = I.waffen[id];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "waffe-karte";
      b.dataset.waffe = id;
      b.setAttribute("aria-pressed", "false");
      var bild = document.createElement("img");
      bild.className = "waffe-karte__bild";
      bild.alt = "";
      setzeBild(bild, w.bild);
      b.appendChild(bild);
      text(b, "strong", "waffe-karte__name", w.name);
      text(b, "span", "waffe-karte__text", w.kurz + " · " + w.magazin + " Schuss");
      var taste = text(b, "span", "waffe-karte__taste", String(index + 1));
      taste.setAttribute("aria-hidden", "true");
      b.addEventListener("click", function () {
        if (laeuft) return;
        auswahl.waffe = id;
        speichereAuswahl();
        aktualisiereStart();
      });
      el.waffenWahl.appendChild(b);
    });
  }

  function baueSteuerung() {
    if (!el.steuerungWaffen) return;
    el.steuerungWaffen.innerHTML = "";
    Object.keys(I.waffen).forEach(function (id, index) {
      var w = I.waffen[id];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "waffe-knopf";
      b.dataset.waffe = id;
      b.setAttribute("aria-label", "Waffe " + (index + 1) + ": " + w.name);
      b.title = w.name;
      var bild = document.createElement("img");
      bild.alt = "";
      setzeBild(bild, w.bild);
      b.appendChild(bild);
      text(b, "span", "waffe-knopf__nr", String(index + 1));
      b.addEventListener("click", function () { waehleWaffe(id, false); });
      el.steuerungWaffen.appendChild(b);
    });
  }

  function aktualisiereStart() {
    if (!auswahl) return;
    document.body.dataset.welt = auswahl.welt;
    var w = I.welten[auswahl.welt] || I.welten.normal;
    var farben = w.farben;
    Object.keys(farben).forEach(function (k) {
      document.documentElement.style.setProperty("--" + k, farben[k]);
    });

    Array.prototype.forEach.call(document.querySelectorAll(".welt-karte"), function (b) {
      var aktiv = b.dataset.welt === auswahl.welt;
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".modus-karte"), function (b) {
      var aktiv = b.dataset.modus === auswahl.modus;
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".stufe-knopf"), function (b) {
      var aktiv = b.dataset.stufe === auswahl.stufe;
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".waffe-karte"), function (b) {
      var aktiv = b.dataset.waffe === auswahl.waffe;
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
    });

    if (el.startSzene) setzeBild(el.startSzene, w.karte);
    if (el.startHeld) setzeBild(el.startHeld, w.held);
    if (el.startStatus) {
      el.startStatus.textContent = w.name + " · " + MODI[auswahl.modus].name + " · " + I.waffen[auswahl.waffe].name;
    }
    if (el.startRekord) {
      var best = besterWert(auswahl.modus);
      el.startRekord.textContent = best > 0 ? best.toLocaleString("de-DE") + " Punkte" : "Noch kein Rekord";
    }
    if (el.rekordListe) {
      var liste = ladeRekorde().filter(function (r) { return r.modus === auswahl.modus; }).slice(0, 3);
      el.rekordListe.innerHTML = "";
      if (!liste.length) {
        text(el.rekordListe, "li", "rekord-leer", "Dein erster Lauf wartet auf dich.");
      } else {
        liste.forEach(function (r, i) {
          var li = text(el.rekordListe, "li", "rekord-zeile", "");
          text(li, "span", "rekord-rang", "#" + (i + 1));
          text(li, "strong", "rekord-punkte", Math.round(r.punkte).toLocaleString("de-DE"));
          var wName = I.welten[r.welt] ? I.welten[r.welt].name : "";
          text(li, "span", "rekord-meta", wName + " · " + (MODI[r.modus] ? MODI[r.modus].name : r.modus));
        });
      }
    }
    if (el.weltWahl) el.weltWahl.hidden = externWelt;
    if (el.weltFest) {
      el.weltFest.hidden = !externWelt;
      el.weltFest.textContent = "Welt vom Connector: " + w.name;
    }
    if (el.soundKnopf) {
      el.soundKnopf.setAttribute("aria-pressed", auswahl.sound ? "true" : "false");
      el.soundKnopf.textContent = auswahl.sound ? "Ton an" : "Ton aus";
      el.soundKnopf.title = auswahl.sound ? "Ton und Musik ausschalten" : "Ton und Musik einschalten";
    }
    aktualisiereHud();
  }

  function waehleWelt(id, extern) {
    if (!I.welten[id]) return false;
    if (extern) externWelt = true;
    auswahl.welt = id;
    document.body.dataset.welt = id;
    if (!extern && window.TGStil) {
      try { window.TGStil.setze(stilAusWelt(id)); } catch (e) {}
    }
    speichereAuswahl();
    I.lader.ladeWelt(I.welten[id]);
    aktualisiereStart();
    return true;
  }

  /* --------------------------------------------------------------- Blätter */
  function zeigeStartbildschirm() {
    if (I.ton) I.ton.stoppeMusik();
    spiel = null;
    laeuft = false;
    pausiert = false;
    beendet = false;
    startbildschirm = true;
    tick = 0;
    zeiger.unten = false;
    if (el.overlay) el.overlay.hidden = true;
    if (el.spiel) el.spiel.hidden = true;
    if (el.start) el.start.hidden = false;
    document.body.classList.add("zeigt-start");
    document.body.classList.remove("spiel-aktiv");
    if (el.pauseKnopf) el.pauseKnopf.hidden = true;
    aktualisiereStart();
  }

  function blattInhalt(art) {
    if (!spiel || !el.blatt) return;
    var w = I.welten[spiel.weltId];
    var titel = art === "pause" ? "Pause" : (spiel.sieg ? "Geschafft" : "Runde beendet");
    var unter = art === "pause"
      ? "Der Moorwind wartet. Deine Zeit steht."
      : (spiel.sieg ? "Die Jagd ist vorbei – stark gespielt." : spiel.endeText || "Diesmal hat es nicht gereicht.");
    var werte = [
      ["Punkte", Math.round(spiel.punkte).toLocaleString("de-DE")],
      ["Treffer", spiel.treffer + " / " + spiel.schuesse],
      ["Beste Serie", "x" + Math.max(1, spiel.besteCombo)],
      ["Welt", w.name]
    ];
    if (art === "pause") {
      el.blatt.innerHTML =
        '<p class="blatt-marke">' + w.marke + '</p>' +
        '<h2 class="blatt-titel">' + titel + '</h2>' +
        '<p class="blatt-text">' + unter + '</p>' +
        '<ul class="blatt-werte">' + werte.map(function (p) {
          return '<li><span class="blatt-wert">' + p[0] + '</span><strong>' + p[1] + '</strong></li>';
        }).join("") + '</ul>' +
        '<div class="blatt-knoepfe">' +
        '<button class="knopf knopf--haupt" data-tun="weiter">Weiter</button>' +
        '<button class="knopf" data-tun="neu">Neustart</button>' +
        '<button class="knopf knopf--zweit" data-tun="start">Zum Start</button>' +
        '</div>';
    } else {
      el.blatt.innerHTML =
        '<p class="blatt-marke">' + w.marke + ' · ' + MODI[spiel.modusId].name + '</p>' +
        '<h2 class="blatt-titel">' + titel + '</h2>' +
        '<p class="blatt-text">' + unter + '</p>' +
        '<ul class="blatt-werte">' + werte.map(function (p) {
          return '<li><span class="blatt-wert">' + p[0] + '</span><strong>' + p[1] + '</strong></li>';
        }).join("") + '</ul>' +
        '<div class="blatt-knoepfe">' +
        '<button class="knopf knopf--haupt" data-tun="neu">Nochmal</button>' +
        '<button class="knopf knopf--zweit" data-tun="start">Zum Start</button>' +
        '</div>';
    }
    var knoepfe = el.blatt.querySelectorAll("[data-tun]");
    Array.prototype.forEach.call(knoepfe, function (b) {
      b.addEventListener("click", function () {
        var tun = b.dataset.tun;
        if (tun === "weiter") API.resume();
        else if (tun === "neu") neuStarten();
        else API.startbildschirm();
      });
    });
  }

  function neuStarten() {
    if (!spiel) return { ok: false, fehler: "spiel-laeuft-nicht" };
    laeuft = false;
    pausiert = false;
    beendet = false;
    zeiger.unten = false;
    if (el.overlay) el.overlay.hidden = true;
    var r = starteSpiel();
    return r.ok ? { ok: true } : r;
  }

  function zeigePause() {
    if (!el.overlay) return;
    blattInhalt("pause");
    el.overlay.hidden = false;
    var b = el.blatt.querySelector('[data-tun="weiter"]');
    if (b) b.focus();
  }

  function zeigeErgebnis() {
    if (!el.overlay) return;
    blattInhalt("ende");
    el.overlay.hidden = false;
    var b = el.blatt.querySelector('[data-tun="neu"]');
    if (b) b.focus();
  }

  /* -------------------------------------------------------------- Spielstart */
  function neueWaffen() {
    var katalog = {};
    Object.keys(I.waffen).forEach(function (id) {
      var w = I.waffen[id];
      var reserve = w.magazin * w.reserveFaktor;
      if (auswahl.modus === "praezision") reserve = 0;
      katalog[id] = { magazin: w.magazin, reserve: reserve };
    });
    return katalog;
  }

  function moderateZeit(level) {
    var m = MODI[auswahl.modus];
    if (auswahl.modus === "level") return 42 + (level || auswahl.level) * 3;
    if (auswahl.modus === "endlos") return null;
    return m.zeit;
  }

  function quotaFuerLevel(level) {
    return 7 + level * 2;
  }

  function starteSpiel() {
    if (laeuft) return { ok: false, fehler: "spiel-laeuft" };
    var welt = I.welten[auswahl.welt];
    var waffe = I.waffen[auswahl.waffe];
    if (!welt || !waffe) return { ok: false, fehler: "unbekannte-welt" };
    I.lader.ladeWelt(welt);
    F.skala = Math.max(0.62, Math.min(1.28, (el.buehne ? el.buehne.clientWidth : 1000) / 1000));
    F.deckungY = (el.buehne ? el.buehne.clientHeight : 600) * welt.deckung;
    spiel = {
      weltId: auswahl.welt,
      welt: welt,
      modusId: auswahl.modus,
      modus: MODI[auswahl.modus],
      stufeId: auswahl.stufe,
      stufe: STUFEN[auswahl.stufe],
      waffeId: auswahl.waffe,
      waffe: waffe,
      punkte: 0,
      level: auswahl.modus === "level" ? auswahl.level : 1,
      quota: auswahl.modus === "level" ? quotaFuerLevel(auswahl.level) : 0,
      quotaZiel: auswahl.modus === "praezision" ? 16 : 0,
      fortschritt: 0,
      ziele: [],
      partikel: [],
      texte: [],
      spuren: [],
      ambiente: [],
      waffen: neueWaffen(),
      magazin: 0,
      reserve: 0,
      nachladen: false,
      nachladeTimer: 0,
      schussCooldown: 0,
      recoil: 0,
      combo: 0,
      comboTimer: 0,
      besteCombo: 0,
      multi: 1,
      multiTimer: 0,
      schuesse: 0,
      treffer: 0,
      fehlschuesse: 0,
      leben: auswahl.modus === "endlos" ? STUFEN[auswahl.stufe].leben : (auswahl.modus === "praezision" ? 1 : STUFEN[auswahl.stufe].leben),
      restzeit: moderateZeit(auswahl.level),
      levelWechsel: 0,
      levelSieg: false,
      bossAktiv: false,
      letzterBoss: 0,
      bossWarnung: 0,
      naechsterSpawn: 0.6,
      zeit: 0,
      sieg: false,
      endeGrund: "",
      endeText: "",
      stimmung: 0,
      zufall: Math.random() * 100000,
      gestartet: Date.now()
    };
    var startW = spiel.waffen[spiel.waffeId];
    spiel.magazin = startW.magazin;
    spiel.reserve = startW.reserve;
    laeuft = true;
    pausiert = false;
    beendet = false;
    startbildschirm = false;
    tick = 0;
    zuletztHud = -1;
    if (el.start) el.start.hidden = true;
    if (el.spiel) el.spiel.hidden = false;
    if (el.overlay) el.overlay.hidden = true;
    document.body.classList.remove("zeigt-start");
    document.body.classList.add("spiel-aktiv");
    if (el.pauseKnopf) el.pauseKnopf.hidden = false;
    passeFeld();
    baueAmbiente();
    aktualisiereSteuerung();
    aktualisiereHud();
    if (I.ton) {
      I.ton.setzeSound(auswahl.sound);
      I.ton.starteMusik(spiel.weltId);
    }
    return { ok: true };
  }

  /* ---------------------------------------------------------------- Felder */
  function passeFeld() {
    if (!el.feld || !el.buehne) return;
    var box = el.buehne.getBoundingClientRect();
    var breite = Math.max(280, box.width);
    var hoehe = Math.max(220, box.height);
    var dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    F.breite = breite;
    F.hoehe = hoehe;
    F.dpr = dpr;
    if (el.feld.width !== Math.round(breite * dpr) || el.feld.height !== Math.round(hoehe * dpr)) {
      el.feld.width = Math.round(breite * dpr);
      el.feld.height = Math.round(hoehe * dpr);
    }
    ctx = el.feld.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    F.skala = Math.max(0.62, Math.min(1.28, breite / 1000));
    if (spiel) F.deckungY = hoehe * spiel.welt.deckung;
    if (spiel && spiel.ziele) {
      spiel.ziele.forEach(function (z) {
        z.x = Math.max(-z.breite, Math.min(breite + z.breite, z.x));
        z.y = Math.max(z.hoehe / 2 + 8, Math.min(hoehe - 4, z.y));
        z.grundY = Math.max(z.hoehe / 2 + 8, Math.min(hoehe - 4, z.grundY));
      });
    }
  }

  function baueAmbiente() {
    if (!spiel) return;
    var u = spiel.welt.umgebung;
    spiel.ambiente = [];
    if (!u) return;
    for (var n = 0; n < u.anzahl; n++) {
      spiel.ambiente.push({
        x: Math.random() * F.breite,
        y: Math.random() * F.hoehe,
        groesse: u.groesse[0] + Math.random() * (u.groesse[1] - u.groesse[0]),
        tempo: u.tempo[0] + Math.random() * (u.tempo[1] - u.tempo[0]),
        phase: Math.random() * Math.PI * 2,
        dreh: Math.random() * Math.PI * 2,
        seite: Math.random() < 0.5 ? -1 : 1
      });
    }
  }

  /* ------------------------------------------------------------- Waffenlogik */
  function aktuelleWaffe() {
    return I.waffen[spiel.waffeId];
  }

  function gesamtMunition() {
    if (!spiel) return 0;
    var summe = spiel.magazin + spiel.reserve;
    Object.keys(spiel.waffen).forEach(function (id) {
      if (id !== spiel.waffeId) summe += spiel.waffen[id].magazin + spiel.waffen[id].reserve;
    });
    return summe;
  }

  function syncMunition() {
    if (!spiel || !spiel.waffen[spiel.waffeId]) return;
    spiel.waffen[spiel.waffeId].magazin = spiel.magazin;
    spiel.waffen[spiel.waffeId].reserve = spiel.reserve;
  }

  function waehleWaffe(id, automatisch) {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!I.waffen[id]) return { ok: false, fehler: "unbekannte-waffe" };
    syncMunition();
    if (spiel.nachladen) {
      spiel.nachladen = false;
      spiel.nachladeTimer = 0;
    }
    spiel.waffeId = id;
    spiel.waffe = I.waffen[id];
    spiel.waffeId = id;
    spiel.magazin = spiel.waffen[id].magazin;
    spiel.reserve = spiel.waffen[id].reserve;
    spiel.schussCooldown = Math.max(spiel.schussCooldown, 0.08);
    auswahl.waffe = id;
    speichereAuswahl();
    aktualisiereSteuerung();
    aktualisiereHud();
    if (I.ton) I.ton.spiele("leer", 0.24);
    return { ok: true, waffe: id };
  }

  function starteNachladen() {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    var w = aktuelleWaffe();
    if (spiel.nachladen) return { ok: true, nachgeladen: false, grund: "laeuft" };
    if (spiel.magazin >= w.magazin) return { ok: true, nachgeladen: false, grund: "voll" };
    if (spiel.reserve <= 0) {
      if (I.ton) I.ton.spiele("leer", 0.4);
      return { ok: true, nachgeladen: false, grund: "leer" };
    }
    spiel.nachladen = true;
    spiel.nachladeTimer = w.nachladezeit;
    if (I.ton) I.ton.spiele("nachladen", 0.5);
    aktualisiereHud();
    return { ok: true, nachgeladen: true };
  }

  function schliesseNachladenAb() {
    var w = aktuelleWaffe();
    var platz = w.magazin - spiel.magazin;
    var nehmen = Math.min(platz, spiel.reserve);
    spiel.magazin += nehmen;
    spiel.reserve -= nehmen;
    syncMunition();
    spiel.nachladen = false;
    spiel.nachladeTimer = 0;
    aktualisiereHud();
  }

  function kugelPunkt(x, y, streuung) {
    if (!streuung) return { x: x, y: y };
    var a = Math.random() * Math.PI * 2;
    var r = Math.sqrt(Math.random()) * streuung;
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
  }

  function zielBox(z) {
    var t = (z.typ.treffer || { x: 0.12, y: 0.12, w: 0.76, h: 0.76 });
    return {
      x: z.x - z.breite / 2 + z.breite * t.x,
      y: z.y - z.hoehe / 2 + z.hoehe * t.y,
      w: z.breite * t.w,
      h: z.hoehe * t.h
    };
  }

  function zielGetroffen(x, y) {
    if (!spiel) return null;
    for (var n = spiel.ziele.length - 1; n >= 0; n--) {
      var z = spiel.ziele[n];
      if (z.entfernt) continue;
      var b = zielBox(z);
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        /* Ein Ziel, das hinter dem Vordergrund liegt, ist nur oberhalb der
           Deckungskante sichtbar und darf auch nur dort getroffen werden. */
        var vorne = I.lader.bild(spiel.welt.vordergrund);
        if (vorne && vorne.naturalWidth && z.grundY + z.hoehe * 0.2 > F.deckungY && y > F.deckungY - 3) continue;
        return z;
      }
    }
    return null;
  }

  function comboFaktor() {
    return 1 + Math.min(2, Math.floor(spiel.combo / 4) * 0.25);
  }

  function punkteFuer(z) {
    return Math.max(5, Math.round(z.punkte * comboFaktor() * spiel.multi * spiel.stufe.punkte));
  }

  function schiessen(x, y, quelle) {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!isFinite(x) || !isFinite(y)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (x < 0 || y < 0 || x > F.breite || y > F.hoehe) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (spiel.nachladen) return { ok: true, geschossen: false, grund: "nachladen" };
    if (spiel.schussCooldown > 0) return { ok: true, geschossen: false, grund: "feuerrate" };
    var w = aktuelleWaffe();
    if (spiel.magazin <= 0) {
      if (I.ton) I.ton.spiele("leer", 0.4);
      starteNachladen();
      return { ok: true, geschossen: false, grund: "leer" };
    }
    spiel.magazin--;
    syncMunition();
    spiel.schussCooldown = w.feuerrate / 1000;
    spiel.recoil = 1;
    spiel.schuesse++;
    zeiger.x = x;
    zeiger.y = y;
    if (I.ton) I.ton.spiele(w.sound, 0.52);
    var treffer = {};
    var haupt = zielGetroffen(x, y);
    var trefferAnzahl = 0;
    var nP = Math.max(1, w.schuesse || 1);
    for (var n = 0; n < nP; n++) {
      var p = n === 0 && nP === 1 ? { x: x, y: y } : kugelPunkt(x, y, w.streuung);
      var z = zielGetroffen(p.x, p.y);
      if (z && !treffer[z.id]) {
        treffer[z.id] = true;
        trefferAnzahl++;
        trefferZiel(z, w.schaden, p.x, p.y, false);
      }
    }
    if (w.kette && haupt) {
      spiel.ziele.forEach(function (z) {
        if (z === haupt || z.entfernt || treffer[z.id]) return;
        var dx = z.x - haupt.x, dy = z.y - haupt.y;
        if (dx * dx + dy * dy <= w.kette * w.kette) {
          treffer[z.id] = true;
          trefferAnzahl++;
          trefferZiel(z, Math.max(1, w.schaden * 0.6), z.x, z.y, true);
        }
      });
    }
    spiel.spuren.push({
      x1: x, y1: y, x2: x, y2: y, leben: 0.12, max: 0.12, farbe: w.farbe
    });
    if (!trefferAnzahl) {
      spiel.combo = 0;
      spiel.comboTimer = 0;
      spiel.fehlschuesse++;
      partikelStoss(x, y, "rauch", 3, 0.3, 0.55);
    } else {
      spiel.combo += 1;
      spiel.comboTimer = 4.2;
      spiel.besteCombo = Math.max(spiel.besteCombo, spiel.combo);
      if (I.ton) I.ton.spiele("treffer", 0.35);
      if (spiel.combo > 0 && spiel.combo % 5 === 0) I.ton.spiele("combo", 0.48);
    }
    aktualisiereHud();
    return { ok: true, geschossen: true, treffer: trefferAnzahl, munition: spiel.magazin };
  }

  function trefferZiel(z, schaden, x, y, kette) {
    if (!spiel || z.entfernt) return;
    z.hp -= schaden;
    z.blinken = 0.16;
    spiel.treffer++;
    spiel.texte.push({
      x: x, y: y - 8, text: "+" + punkteFuer(z), leben: 0.9, max: 0.9, farbe: spiel.welt.farben.akzent, groesse: 15
    });
    var eigenerTreffer = !z.bonus && spiel.welt.effektTreffer ? spiel.welt.effektTreffer : null;
    partikelStoss(x, y, z.bonus === "gold" ? "konfetti" : "sparkle", z.bonus === "gold" ? 10 : 4, 1, 0.9, eigenerTreffer);
    if (z.bonus === "munition") {
      z.entfernt = true;
      var w = aktuelleWaffe();
      spiel.reserve += Math.max(4, w.magazin * 2);
      syncMunition();
      spiel.punkte += punkteFuer(z);
      if (I.ton) I.ton.spiele("kiste", 0.5);
      spiel.texte.push({ x: z.x, y: z.y - 24, text: "MUNITION +" + Math.max(4, w.magazin * 2), leben: 1.15, max: 1.15, farbe: "#ffe8a0", groesse: 17 });
      partikelStoss(z.x, z.y, "konfetti", 8, 1, 1);
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      return;
    }
    if (z.bonus === "multiplikator") {
      z.entfernt = true;
      spiel.multi = Math.min(5, spiel.multi + 1);
      spiel.multiTimer = 9;
      spiel.punkte += punkteFuer(z);
      if (I.ton) I.ton.spiele("bonusTreffer", 0.55);
      spiel.texte.push({ x: z.x, y: z.y - 24, text: "×" + spiel.multi + " MULTIPLIKATOR", leben: 1.2, max: 1.2, farbe: "#ffd66e", groesse: 18 });
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      return;
    }
    if (z.hp <= 0) {
      z.entfernt = true;
      spiel.punkte += punkteFuer(z);
      if (z.boss) {
        spiel.bossAktiv = false;
        spiel.letzterBoss = spiel.zeit;
        spiel.punkte += Math.round(100 * spiel.multi);
        if (I.ton) I.ton.spiele("bonusTreffer", 0.75);
        spiel.texte.push({ x: z.x, y: z.y - 30, text: "BOSS BESIEGT!", leben: 1.8, max: 1.8, farbe: "#ffe8a0", groesse: 23 });
        partikelStoss(z.x, z.y, "konfetti", 24, 1, 1.4);
        if (z.typ && z.typ.bonusText) { /* optional */ }
      } else if (z.gold) {
        spiel.punkte += 75;
        if (I.ton) I.ton.spiele("bonusTreffer", 0.6);
        spiel.texte.push({ x: z.x, y: z.y - 24, text: spiel.welt.bonusText, leben: 1.5, max: 1.5, farbe: "#ffe8a0", groesse: 20 });
        partikelStoss(z.x, z.y, "konfetti", 16, 1, 1.2);
      } else {
        partikelStoss(z.x, z.y, z.typ.bewegung === "laufen" ? "rauch" : "feder", 7, 1, 0.85);
      }
      if (z.bonus !== "gold" && (!z.typ || !z.typ.bonus)) {
        spiel.fortschritt += 1;
      }
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      pruefeModus();
    } else {
      spiel.punkte += Math.max(2, Math.round(punkteFuer(z) * 0.18));
      if (z.boss) {
        spiel.texte.push({ x: z.x, y: z.y - 30, text: "TREFFER", leben: 0.55, max: 0.55, farbe: "#fff0b8", groesse: 14 });
      }
    }
    aktualisiereHud();
  }

  function pruefeModus() {
    if (!spiel || beendet) return;
    if (spiel.modusId === "level") {
      if (spiel.fortschritt >= spiel.quota) {
        if (spiel.level >= MAX_LEVEL) {
          spiel.levelSieg = true;
          spiel.levelWechsel = 2.2;
        } else {
          spiel.levelWechsel = 2.2;
        }
      }
    } else if (spiel.modusId === "praezision") {
      if (spiel.fortschritt >= (spiel.quotaZiel || 16)) {
        beendeSpiel(true, "Alle Ziele mit knapper Munition getroffen.");
      }
    }
  }

  function beendeSpiel(sieg, text) {
    if (!spiel || beendet || !laeuft) return;
    laeuft = false;
    pausiert = false;
    beendet = true;
    startbildschirm = false;
    spiel.sieg = Boolean(sieg);
    spiel.endeText = text || (sieg ? "Runde abgeschlossen." : "Die Ziele waren diesmal schneller.");
    zeiger.unten = false;
    if (I.ton) {
      I.ton.stoppeMusik();
      I.ton.spiele("ende", 0.55);
    }
    speichereRekord();
    var detail = {
      grund: sieg ? "gewonnen" : "verloren",
      punkte: Math.round(spiel.punkte),
      level: spiel.level,
      levelAnzahl: MAX_LEVEL,
      tick: tick,
      welt: spiel.weltId,
      modus: spiel.modusId,
      stufe: spiel.stufeId,
      waffe: spiel.waffeId,
      treffer: spiel.treffer,
      schuesse: spiel.schuesse,
      besteCombo: spiel.besteCombo
    };
    I.event("ende", detail);
    aktualisiereHud();
    zeigeErgebnis();
  }

  /* ---------------------------------------------------------------- Ziele */
  function waehleTyp() {
    var namen = Object.keys(spiel.welt.figuren).filter(function (n) {
      return !(spiel.modusId === "praezision" && spiel.welt.figuren[n].bonus === "munition");
    });
    var summe = 0;
    namen.forEach(function (n) { summe += Math.max(0, spiel.welt.figuren[n].gewicht || 0); });
    var r = Math.random() * summe;
    for (var i = 0; i < namen.length; i++) {
      r -= Math.max(0, spiel.welt.figuren[namen[i]].gewicht || 0);
      if (r <= 0) return namen[i];
    }
    return namen[0];
  }

  function spawnZiel(typName) {
    if (!spiel) return;
    var typ = spiel.welt.figuren[typName || waehleTyp()];
    if (!typ) return;
    var stufe = spiel.stufe;
    var tempoFaktor = stufe.tempo * (1 + (spiel.level - 1) * 0.055);
    if (spiel.modusId === "endlos") tempoFaktor *= 1 + Math.min(0.75, spiel.zeit / 90);
    if (spiel.modusId === "praezision") tempoFaktor *= 0.94;
    var tiefe = 0.74 + Math.random() * 0.5;
    var breite = typ.breite * F.skala * tiefe;
    var hoehe = typ.hoehe * F.skala * tiefe;
    var vonLinks = Math.random() < 0.5;
    var yMin = Math.max(70, hoehe / 2 + 12);
    var yMax = Math.min(F.hoehe * 0.58, F.deckungY - hoehe * 0.3);
    if (yMax < yMin + 40) yMax = yMin + 40;
    var laufend = typ.bewegung === "laufen" || typ.bewegung === "huepfen";
    var grundY = laufend ? Math.max(yMin, F.deckungY - hoehe * 0.28) : (yMin + Math.random() * (yMax - yMin));
    var z = {
      id: "z" + (++tick) + "_" + Math.round(Math.random() * 99999),
      typName: typName || null,
      typ: typ,
      x: vonLinks ? -breite / 2 : F.breite + breite / 2,
      grundY: grundY,
      y: grundY,
      breite: breite,
      hoehe: hoehe,
      vx: (vonLinks ? 1 : -1) * typ.tempo * F.skala * tempoFaktor,
      t: 0,
      phase: Math.random() * Math.PI * 2,
      seed: Math.random() * 1000,
      richtung: vonLinks ? 1 : -1,
      hp: typ.hp || 1,
      maxHp: typ.hp || 1,
      blinken: 0,
      entfernt: false,
      gold: Boolean(typ.gold),
      bonus: typ.bonus || null,
      boss: Boolean(typ.boss),
      punkte: typ.punkte || 10,
      wellen: Boolean(typ.wellen),
      bewegung: typ.bewegung || "fliegen",
      tiefe: tiefe,
      zaehlt: !typ.bonus || typ.bonus === "gold"
    };
    z.typName = typName || null;
    spiel.ziele.push(z);
    return z;
  }

  function spawnBoss() {
    if (!spiel || spiel.bossAktiv) return;
    var boss = spiel.welt.figuren.boss;
    if (!boss) return;
    spiel.bossAktiv = true;
    spiel.bossWarnung = 2.2;
    spawnZiel("boss");
    if (I.ton) I.ton.spiele("boss", 0.55);
  }

  function zielIntervall() {
    var s = spiel.stufe.spawn;
    var m = spiel.modusId;
    var f = 1;
    if (m === "zeit60") f = 1;
    else if (m === "zeit90") f = 0.96;
    else if (m === "endlos") f = Math.max(0.48, 0.95 - spiel.zeit / 150);
    else if (m === "level") f = Math.max(0.54, 0.92 - spiel.level * 0.018);
    else if (m === "praezision") f = 1.35;
    return Math.max(0.33, 1.26 * s * f);
  }

  function maxZiele() {
    var max = spiel.stufe.max;
    if (spiel.modusId === "endlos") max += Math.min(4, Math.floor(spiel.zeit / 30));
    if (spiel.modusId === "level") max += Math.min(3, Math.floor(spiel.level / 4));
    if (spiel.modusId === "praezision") max = 4;
    return Math.max(3, Math.min(14, max));
  }

  /* -------------------------------------------------------------- Aktualisieren */
  function aktualisiere(dt) {
    if (!spiel || !laeuft || pausiert || beendet) return;
    spiel.zeit += dt;
    spiel.recoil = Math.max(0, spiel.recoil - dt * 7);
    if (spiel.bossWarnung > 0) spiel.bossWarnung -= dt;
    if (spiel.schussCooldown > 0) spiel.schussCooldown = Math.max(0, spiel.schussCooldown - dt);
    if (spiel.comboTimer > 0) {
      spiel.comboTimer -= dt;
      if (spiel.comboTimer <= 0) { spiel.combo = 0; spiel.comboTimer = 0; }
    }
    if (spiel.multiTimer > 0) {
      spiel.multiTimer -= dt;
      if (spiel.multiTimer <= 0) { spiel.multi = 1; spiel.multiTimer = 0; }
    }
    if (spiel.nachladen) {
      spiel.nachladeTimer -= dt;
      if (spiel.nachladeTimer <= 0) schliesseNachladenAb();
    }
    if (zeiger.unten && spiel.waffe.automatisch && spiel.schussCooldown <= 0 && !spiel.nachladen) {
      schiessen(zeiger.x, zeiger.y, "zeiger");
    }
    if (spiel.levelWechsel > 0) {
      spiel.levelWechsel -= dt;
      aktualisierePartikel(dt);
      if (spiel.levelWechsel <= 0) {
        if (spiel.levelSieg) {
          beendeSpiel(true, "Alle 20 Level gemeistert.");
        } else {
          spiel.level += 1;
          spiel.fortschritt = 0;
          spiel.quota = quotaFuerLevel(spiel.level);
          spiel.restzeit = moderateZeit(spiel.level);
          spiel.ziele = [];
          spiel.naechsterSpawn = 0.5;
          if (I.ton) I.ton.spiele("level", 0.5);
        }
      }
      aktualisiereHud();
      return;
    }
    if (spiel.restzeit !== null) {
      spiel.restzeit -= dt;
      if (spiel.restzeit <= 0) {
        spiel.restzeit = 0;
        if (spiel.modusId === "level") {
          beendeSpiel(false, "Die Zeit für dieses Level ist abgelaufen.");
        } else if (spiel.modusId === "praezision") {
          beendeSpiel(false, "Die Munition und die Zeit sind aufgebraucht.");
        } else {
          beendeSpiel(spiel.punkte > 0, spiel.punkte > 0 ? "Die Zeit ist um – die Jagd ist beendet." : "Keine Treffer in dieser Runde.");
        }
        return;
      }
    }
    if (spiel.modusId === "endlos" && spiel.leben <= 0) {
      beendeSpiel(false, "Keine Leben mehr – kein Entkommen.");
      return;
    }
    if (spiel.modusId === "praezision" && gesamtMunition() <= 0 && !spiel.nachladen) {
      beendeSpiel(false, "Keine Munition mehr – Präzision verlangt Voraussicht.");
      return;
    }
    spiel.naechsterSpawn -= dt;
    if (spiel.naechsterSpawn <= 0) {
      spiel.naechsterSpawn = zielIntervall() * (0.78 + Math.random() * 0.44);
      if (spiel.ziele.length < maxZiele()) {
        if (!spiel.bossAktiv && spiel.zeit - spiel.letzterBoss > 24 && spiel.zeit > 10 && spiel.modusId !== "praezision" && Math.random() < 0.7) {
          spawnBoss();
        } else {
          spawnZiel();
        }
      }
    }
    for (var n = spiel.ziele.length - 1; n >= 0; n--) {
      var z = spiel.ziele[n];
      z.t += dt;
      z.x += z.vx * dt;
      if (z.blinken > 0) z.blinken -= dt;
      if (z.bewegung === "fliegen") {
        z.y = z.grundY + (z.wellen ? Math.sin(z.t * 1.7 + z.phase) * Math.min(58, F.hoehe * 0.09) : Math.sin(z.t * 1.1 + z.phase) * 8);
      } else if (z.bewegung === "huepfen") {
        var h = Math.abs(Math.sin(z.t * 2.1 + z.phase));
        z.y = z.grundY - h * Math.min(110, F.hoehe * 0.18);
      } else if (z.bewegung === "schweben") {
        z.y = z.grundY + Math.sin(z.t * 1.25 + z.phase) * 20;
      } else if (z.bewegung === "laufen") {
        z.y = z.grundY + Math.sin(z.t * 7 + z.phase) * 2;
      }
      if (z.x < -z.breite * 1.5 || z.x > F.breite + z.breite * 1.5) {
        if (z.boss) spiel.bossAktiv = false;
        if (z.boss || z.bonus === "munition" || z.bonus === "multiplikator") {
          if (z.boss) spiel.letzterBoss = spiel.zeit;
        } else {
          spiel.combo = 0;
          spiel.comboTimer = 0;
          if (spiel.modusId === "endlos") {
            spiel.leben--;
            partikelStoss(z.x, z.y, "rauch", 4, 0.5, 0.8);
          }
        }
        spiel.ziele.splice(n, 1);
      }
    }
    aktualisierePartikel(dt);
    aktualisiereAmbiente(dt);
    aktualisiereHud();
  }

  function aktualisierePartikel(dt) {
    for (var n = spiel.partikel.length - 1; n >= 0; n--) {
      var p = spiel.partikel[n];
      p.leben -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.schwerkraft * dt;
      p.dreh += p.drehGeschw * dt;
      if (p.leben <= 0) spiel.partikel.splice(n, 1);
    }
    for (var t = spiel.texte.length - 1; t >= 0; t--) {
      var x = spiel.texte[t];
      x.leben -= dt;
      x.y -= 30 * dt;
      if (x.leben <= 0) spiel.texte.splice(t, 1);
    }
    for (var s = spiel.spuren.length - 1; s >= 0; s--) {
      spiel.spuren[s].leben -= dt;
      if (spiel.spuren[s].leben <= 0) spiel.spuren.splice(s, 1);
    }
  }

  function aktualisiereAmbiente(dt) {
    if (!spiel) return;
    var u = spiel.welt.umgebung;
    if (!u) return;
    spiel.ambiente.forEach(function (a) {
      a.x += a.seite * a.tempo * dt;
      a.y += Math.sin(spiel.zeit * 0.7 + a.phase) * 5 * dt;
      a.dreh += dt * 0.3;
      if (a.seite > 0 && a.x > F.breite + 30) { a.x = -30; a.y = Math.random() * F.hoehe; }
      if (a.seite < 0 && a.x < -30) { a.x = F.breite + 30; a.y = Math.random() * F.hoehe; }
    });
  }

  function partikelStoss(x, y, art, anzahl, kraft, groesse, quelle) {
    if (!spiel) return;
    var src = quelle || I.effekte[art] || I.effekte.sparkle;
    for (var n = 0; n < anzahl; n++) {
      var a = Math.random() * Math.PI * 2;
      var v = (35 + Math.random() * 150) * (kraft || 1);
      spiel.partikel.push({
        src: src,
        x: x, y: y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 30,
        schwerkraft: art === "rauch" ? -25 : 190,
        leben: 0.45 + Math.random() * 0.65,
        max: 1.1,
        groesse: (10 + Math.random() * 22) * (groesse || 1),
        dreh: Math.random() * Math.PI * 2,
        drehGeschw: (Math.random() - 0.5) * 8
      });
    }
  }

  /* --------------------------------------------------------------- Zeichnen */
  function zeichnePlatzhalter(x, y, w, h, farbe) {
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = "rgba(10,20,16,.7)";
    ctx.strokeStyle = farbe || "#f0c96b";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    var r = Math.min(12, w * 0.18);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = farbe || "#f0c96b";
    ctx.font = "700 " + Math.max(12, Math.min(22, w * 0.3)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", x + w / 2, y + h / 2);
    ctx.restore();
  }

  function zeichneCover(img, drift) {
    if (!img || !img.naturalWidth) return false;
    var skala = Math.max(F.breite / img.naturalWidth, F.hoehe / img.naturalHeight) * 1.03;
    var bw = img.naturalWidth * skala;
    var bh = img.naturalHeight * skala;
    var x = (F.breite - bw) / 2 + Math.sin(drift || 0) * 7;
    var y = (F.hoehe - bh) / 2 - 4;
    ctx.drawImage(img, x, y, bw, bh);
    return true;
  }

  function zeichneSzene(now) {
    if (!ctx || !spiel) return;
    var w = spiel.welt;
    ctx.clearRect(0, 0, F.breite, F.hoehe);
    var bg = I.lader.bild(w.hintergrund);
    if (!zeichneCover(bg, spiel.zeit * 0.12)) {
      var g = ctx.createLinearGradient(0, 0, 0, F.hoehe);
      g.addColorStop(0, w.farben.dunkel);
      g.addColorStop(1, w.farben.panel);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, F.breite, F.hoehe);
    }

    /* Umlaufende Atmosphäre hinter den Zielen */
    zeichneAmbiente();

    /* Ziele */
    var ziele = spiel.ziele.slice().sort(function (a, b) { return a.grundY - b.grundY; });
    ziele.forEach(function (z) { zeichneZiel(z, now); });

    /* Vordergrund (Deckung) */
    var fg = I.lader.bild(w.vordergrund);
    if (fg && fg.naturalWidth) {
      /* Die Deckung hat eine feste, konfigurierte Kante. So stimmen Bild und
         Trefferprüfung überein: unterhalb der Kante ist das Ziel verdeckt. */
      var fh = Math.max(64, F.hoehe - F.deckungY + 6);
      ctx.drawImage(fg, -F.breite * 0.02, F.deckungY - 2, F.breite * 1.04, fh);
    }

    zeichneSpuren();
    zeichnePartikel();
    zeichneTexte();
    if (laeuft && !pausiert && !beendet) zeichneWaffe(now);
    if (zeiger.imFeld && laeuft && !pausiert && !beendet) zeichneFadenkreuz(zeiger.x, zeiger.y);
    if (spiel.bossWarnung > 0) zeichneBossWarnung();
    if (spiel.levelWechsel > 0) zeichneLevelWechsel();
    if (spiel.modusId === "endlos" && spiel.leben <= 0 && !beendet) zeichneEndeHinweis();
  }

  function zeichneZiel(z, now) {
    var frames = z.typ.dateien || [];
    var bild = frames.length ? I.lader.bild(frames[Math.floor(now / 135 + z.seed) % frames.length]) : null;
    var w = z.breite;
    var h = z.hoehe;
    var x = z.x;
    var y = z.y;
    if (z.grundY + h * 0.2 > F.deckungY) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,.16)";
      ctx.beginPath();
      ctx.ellipse(x, z.grundY + h * 0.32, w * 0.36, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    if (z.vx < 0) ctx.scale(-1, 1);
    var neigung = z.bewegung === "fliegen" ? Math.sin(z.t * 2.2 + z.phase) * 0.08 : Math.sin(z.t * 5 + z.phase) * 0.03;
    ctx.rotate(neigung);
    if (z.blinken > 0) ctx.globalAlpha = 0.55 + Math.sin(z.blinken * 80) * 0.25;
    if (z.gold || z.bonus === "multiplikator" || z.boss) {
      ctx.shadowColor = z.gold ? "#ffe58a" : (z.boss ? "#ff8a6a" : spiel.welt.farben.akzent);
      ctx.shadowBlur = z.gold ? 24 : 14;
    }
    if (bild && bild.naturalWidth) {
      ctx.drawImage(bild, -w / 2, -h / 2, w, h);
    } else {
      zeichnePlatzhalter(-w / 2, -h / 2, w, h, spiel.welt.farben.akzent);
    }
    ctx.restore();
    if (z.boss) {
      var b = zielBox(z);
      var p = Math.max(0, z.hp / z.maxHp);
      ctx.save();
      ctx.fillStyle = "rgba(8,12,10,.72)";
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(b.x, b.y - 14, b.w, 7, 4) : ctx.rect(b.x, b.y - 14, b.w, 7);
      ctx.fill();
      ctx.fillStyle = p > 0.35 ? "#8ee36f" : "#ff8a6a";
      ctx.fillRect(b.x + 1, b.y - 13, Math.max(0, (b.w - 2) * p), 5);
      ctx.restore();
    }
  }

  function zeichneAmbiente() {
    var u = spiel.welt.umgebung;
    if (!u) return;
    var img = I.lader.bild(u.bild);
    spiel.ambiente.forEach(function (a) {
      ctx.save();
      ctx.globalAlpha = u.deckkraft;
      ctx.translate(a.x, a.y);
      ctx.rotate(a.dreh);
      if (img && img.naturalWidth) ctx.drawImage(img, -a.groesse / 2, -a.groesse / 2, a.groesse, a.groesse);
      ctx.restore();
    });
  }

  function zeichneSpuren() {
    spiel.spuren.forEach(function (s) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.leben / s.max) * 0.75;
      ctx.strokeStyle = s.farbe || "#ffe8a0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function zeichnePartikel() {
    spiel.partikel.forEach(function (p) {
      var img = I.lader.bild(p.src);
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.leben / p.max);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.dreh);
      if (img && img.naturalWidth) ctx.drawImage(img, -p.groesse / 2, -p.groesse / 2, p.groesse, p.groesse);
      else {
        ctx.fillStyle = "#ffe8a0";
        ctx.beginPath();
        ctx.arc(0, 0, p.groesse * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function zeichneTexte() {
    spiel.texte.forEach(function (t) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.leben / 0.35));
      ctx.fillStyle = t.farbe || "#ffe8a0";
      ctx.font = "700 " + (t.groesse || 15) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,.45)";
      ctx.shadowBlur = 5;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    });
  }

  function zeichneWaffe(now) {
    var w = aktuelleWaffe();
    var img = I.lader.bild(w.bild);
    var breite = Math.min(300, Math.max(150, F.breite * 0.27));
    var hoehe = breite * 0.5;
    var zielX = Math.max(0, Math.min(F.breite, zeiger.x));
    var zielY = Math.max(0, Math.min(F.hoehe, zeiger.y));
    var gunX = F.breite * 0.5;
    var gunY = F.hoehe - 4;
    var winkel = Math.atan2(zielY - gunY, zielX - gunX);
    if (winkel > Math.PI / 2) winkel = Math.PI / 2;
    if (winkel < -Math.PI / 2) winkel = -Math.PI / 2;
    ctx.save();
    ctx.translate(gunX - Math.cos(winkel) * spiel.recoil * 20, gunY - Math.sin(winkel) * spiel.recoil * 20);
    ctx.rotate(winkel);
    if (img && img.naturalWidth) ctx.drawImage(img, -breite * 0.22, -hoehe / 2, breite, hoehe);
    ctx.restore();
    if (spiel.recoil > 0.25) {
      var mx = gunX + Math.cos(winkel) * breite * 0.55;
      var my = gunY + Math.sin(winkel) * breite * 0.55;
      ctx.save();
      ctx.globalAlpha = spiel.recoil * 0.8;
      ctx.fillStyle = "#fff2b0";
      ctx.beginPath();
      ctx.arc(mx, my, 5 + spiel.recoil * 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function zeichneFadenkreuz(x, y) {
    var w = aktuelleWaffe();
    var r = 13 + (spiel.nachladen ? Math.sin(performance.now() / 90) * 3 : 0);
    ctx.save();
    ctx.strokeStyle = "rgba(255,248,215,.9)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 7, y); ctx.lineTo(x - r + 3, y);
    ctx.moveTo(x + r - 3, y); ctx.lineTo(x + r + 7, y);
    ctx.moveTo(x, y - r - 7); ctx.lineTo(x, y - r + 3);
    ctx.moveTo(x, y + r - 3); ctx.lineTo(x, y + r + 7);
    ctx.stroke();
    ctx.fillStyle = w.farbe;
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (spiel.nachladen) {
      var p = 1 - Math.max(0, spiel.nachladeTimer) / Math.max(0.01, aktuelleWaffe().nachladezeit);
      ctx.strokeStyle = w.farbe;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      ctx.stroke();
    }
    ctx.restore();
  }

  function zeichneBossWarnung() {
    ctx.save();
    ctx.fillStyle = "rgba(8,10,8,.66)";
    ctx.fillRect(0, F.hoehe * 0.16, F.breite, 54);
    ctx.fillStyle = "#ffcf6e";
    ctx.font = "700 " + Math.max(20, Math.min(32, F.breite * 0.032)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BOSS AM HORIZONT", F.breite / 2, F.hoehe * 0.16 + 36);
    ctx.restore();
  }

  function zeichneLevelWechsel() {
    ctx.save();
    ctx.fillStyle = "rgba(5,10,8,.62)";
    ctx.fillRect(0, 0, F.breite, F.hoehe);
    ctx.fillStyle = spiel.welt.farben.akzent;
    ctx.font = "700 " + Math.max(30, Math.min(62, F.breite * 0.065)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(spiel.levelSieg ? "ALLES GESCHAFFT" : "LEVEL " + (spiel.level + 1), F.breite / 2, F.hoehe * 0.45);
    ctx.fillStyle = "#fff5dc";
    ctx.font = "600 " + Math.max(13, Math.min(19, F.breite * 0.022)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.fillText(spiel.levelSieg ? "Zeit für den Endstand" : "Neue Quote, neue Chance", F.breite / 2, F.hoehe * 0.45 + 32);
    ctx.restore();
  }

  function zeichneEndeHinweis() {
    ctx.save();
    ctx.fillStyle = "rgba(5,10,8,.6)";
    ctx.fillRect(0, F.hoehe * 0.38, F.breite, 80);
    ctx.fillStyle = "#ffd9a0";
    ctx.font = "700 24px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KEINE LEBEN MEHR", F.breite / 2, F.hoehe * 0.38 + 48);
    ctx.restore();
  }

  /* ------------------------------------------------------------------- HUD */
  function formatZeit(sekunden) {
    if (sekunden === null) return "∞";
    var s = Math.max(0, Math.ceil(sekunden));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function aktualisiereHud() {
    if (!el.hudPunkte) return;
    if (!spiel) {
      el.hudPunkte.textContent = "0";
      el.hudZeit.textContent = "–";
      el.hudCombo.textContent = "x1";
      el.hudLeben.textContent = "–";
      el.hudMunition.textContent = "–";
      el.hudWaffe.textContent = "–";
      el.hudMulti.textContent = "×1";
      el.hudZiel.textContent = "Bereit";
      return;
    }
    el.hudPunkte.textContent = Math.round(spiel.punkte).toLocaleString("de-DE");
    el.hudZeit.textContent = formatZeit(spiel.restzeit);
    var comb = Math.max(1, spiel.combo);
    el.hudCombo.textContent = "x" + comb + (spiel.comboTimer > 0 ? " · " + spiel.comboTimer.toFixed(1) : "");
    if (spiel.modusId === "endlos") el.hudLeben.textContent = "♥".repeat(Math.max(0, spiel.leben));
    else if (spiel.modusId === "level") el.hudLeben.textContent = "LV " + spiel.level;
    else el.hudLeben.textContent = "–";
    if (spiel.nachladen) el.hudMunition.textContent = "NACHLADEN " + Math.max(0, spiel.nachladeTimer).toFixed(1);
    else el.hudMunition.textContent = spiel.magazin + " / " + spiel.reserve;
    el.hudWaffe.textContent = spiel.waffe.name;
    el.hudMulti.textContent = "×" + spiel.multi;
    if (spiel.modusId === "level") el.hudZiel.textContent = "Level " + spiel.level + " · " + spiel.fortschritt + "/" + spiel.quota;
    else if (spiel.modusId === "praezision") el.hudZiel.textContent = "Quote " + spiel.fortschritt + "/" + (spiel.quotaZiel || 16);
    else if (spiel.modusId === "endlos") el.hudZiel.textContent = "Überleben";
    else el.hudZiel.textContent = "Jagd";
    aktualisiereSteuerung();
  }

  function aktualisiereSteuerung() {
    if (!el.steuerungWaffen || !spiel) return;
    Array.prototype.forEach.call(el.steuerungWaffen.querySelectorAll(".waffe-knopf"), function (b) {
      var aktiv = b.dataset.waffe === spiel.waffeId;
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
      var mun = spiel.waffen[b.dataset.waffe];
      b.classList.toggle("leer", !mun || (mun.magazin + mun.reserve) <= 0);
    });
    if (el.nachladenKnopf) {
      el.nachladenKnopf.classList.toggle("aktiv", spiel.nachladen);
      el.nachladenKnopf.textContent = spiel.nachladen ? "Lädt…" : "Nachladen";
    }
  }

  /* --------------------------------------------------------------- Ereignisse */
  function pointerPosition(ev) {
    var r = el.feld.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(F.breite, (ev.clientX - r.left) / Math.max(1, r.width) * F.breite)),
      y: Math.max(0, Math.min(F.hoehe, (ev.clientY - r.top) / Math.max(1, r.height) * F.hoehe))
    };
  }

  function zeigerAktualisieren(ev) {
    var p = pointerPosition(ev);
    zeiger.x = p.x;
    zeiger.y = p.y;
    zeiger.imFeld = true;
  }

  function bindeEingaben() {
    if (!el.feld) return;
    el.feld.addEventListener("pointerdown", function (ev) {
      if (!laeuft || pausiert || beendet) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      ev.preventDefault();
      zeigerAktualisieren(ev);
      zeiger.unten = true;
      zeiger.id = ev.pointerId;
      try { el.feld.setPointerCapture(ev.pointerId); } catch (e) {}
      schiessen(zeiger.x, zeiger.y, "zeiger");
    });
    el.feld.addEventListener("pointermove", function (ev) {
      if (!laeuft || pausiert || beendet) return;
      zeigerAktualisieren(ev);
    });
    function los(ev) {
      if (ev && zeiger.id !== null && ev.pointerId !== undefined && ev.pointerId !== zeiger.id) return;
      zeiger.unten = false;
      zeiger.id = null;
    }
    el.feld.addEventListener("pointerup", los);
    el.feld.addEventListener("pointercancel", los);
    el.feld.addEventListener("pointerleave", function () { zeiger.imFeld = false; zeiger.unten = false; zeiger.id = null; });
    el.feld.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    el.feld.addEventListener("pointerenter", function () { zeiger.imFeld = true; });

    window.addEventListener("keydown", function (ev) {
      var ziel = ev.target;
      var bedien = ziel && (ziel.matches && ziel.matches("button,input,select,textarea,a[href],[contenteditable='true']"));
      if ((ev.key === " " || ev.key === "Enter") && bedien) return;
      if (ev.key === "Escape") {
        if (window.TGSpiel && window.TGSpiel.vollbild.ist()) return;
        if (!el.overlay.hidden && spiel) {
          if (pausiert) API.resume();
          else if (startbildschirm) { /* nichts */ }
          else API.startbildschirm();
          ev.preventDefault();
          return;
        }
        if (laeuft && !beendet) { API.pause(); ev.preventDefault(); }
        return;
      }
      if (!laeuft || pausiert || beendet) {
        if ((ev.key === " " || ev.key === "Enter") && startbildschirm && !bedien) {
          ev.preventDefault();
          API.start();
        }
        return;
      }
      if (ev.key === "r" || ev.key === "R") { ev.preventDefault(); API.aktion("nachladen"); }
      else if (ev.key >= "1" && ev.key <= "4") {
        var ids = Object.keys(I.waffen);
        var id = ids[Number(ev.key) - 1];
        if (id) { ev.preventDefault(); waehleWaffe(id, true); }
      } else if (ev.key === "p" || ev.key === "P") { ev.preventDefault(); API.pause(); }
      else if (ev.key === "m" || ev.key === "M") { ev.preventDefault(); soundUmschalten(); }
    });

    window.addEventListener("resize", function () { if (!startbildschirm) passeFeld(); });
    window.addEventListener("orientationchange", function () { if (!startbildschirm) setTimeout(passeFeld, 80); });
    document.addEventListener("visibilitychange", function () {
      if (!I.ton) return;
      if (document.hidden) I.ton.stoppeMusik();
      else if (laeuft && !pausiert && !beendet && auswahl.sound) I.ton.starteMusik(spiel.weltId);
    });
  }

  function soundUmschalten() {
    auswahl.sound = !auswahl.sound;
    speichereAuswahl();
    if (I.ton) {
      I.ton.setzeSound(auswahl.sound);
      if (auswahl.sound && laeuft && !pausiert && !beendet && spiel) I.ton.starteMusik(spiel.weltId);
    }
    aktualisiereStart();
  }

  /* ------------------------------------------------------------ Schnittstelle */
  function apiEinstellungen() {
    return {
      version: I.version,
      stufe: auswahl.stufe,
      stufen: Object.keys(STUFEN),
      level: auswahl.level,
      levelAnzahl: MAX_LEVEL,
      modus: auswahl.modus,
      modi: Object.keys(MODI),
      waffe: auswahl.waffe,
      waffen: Object.keys(I.waffen),
      welt: auswahl.welt,
      welten: WELTEN.slice(),
      stil: auswahl.welt,
      stile: WELTEN.slice(),
      sound: auswahl.sound,
      stilWahl: !externWelt
    };
  }

  function apiZustand() {
    var s = spiel;
    var extras = [];
    if (s) {
      extras = s.ziele.map(function (z) {
        return {
          x: z.x, y: z.y, type: z.typName || z.typ.name,
          name: z.typ.name, breite: z.breite, hoehe: z.hoehe,
          hp: z.hp, maxHp: z.maxHp, boss: z.boss, bonus: z.bonus,
          gold: z.gold, punkte: z.punkte
        };
      });
    }
    return {
      laeuft: laeuft,
      pausiert: pausiert,
      tick: tick,
      richtung: { x: 0, y: 0 },
      level: s ? s.level : auswahl.level,
      punkte: s ? Math.round(s.punkte) : 0,
      extras: extras,
      startbildschirm: startbildschirm,
      beendet: beendet,
      welt: auswahl.welt,
      stil: auswahl.welt,
      modus: s ? s.modusId : auswahl.modus,
      stufe: s ? s.stufeId : auswahl.stufe,
      waffe: s ? s.waffeId : auswahl.waffe,
      munition: s ? { magazin: s.magazin, reserve: s.reserve } : { magazin: 0, reserve: 0 },
      nachladen: s ? s.nachladen : false,
      combo: s ? s.combo : 0,
      besteCombo: s ? s.besteCombo : 0,
      leben: s ? s.leben : 0,
      restzeit: s ? s.restzeit : null,
      quota: s ? s.quota : 0,
      fortschritt: s ? s.fortschritt : 0,
      levelAnzahl: MAX_LEVEL,
      treffer: s ? s.treffer : 0,
      schuesse: s ? s.schuesse : 0,
      fehlschuesse: s ? s.fehlschuesse : 0,
      praezision: s && s.schuesse ? s.treffer / s.schuesse : 0,
      multi: s ? s.multi : 1,
      sound: auswahl.sound,
      feld: { breite: F.breite, hoehe: F.hoehe }
    };
  }

  function apiStart(config) {
    if (!I.istBereit()) return { ok: false, fehler: "spiel-nicht-bereit" };
    if (laeuft) return { ok: false, fehler: "spiel-laeuft" };
    if (config === undefined || config === null) config = {};
    if (typeof config !== "object" || Array.isArray(config)) {
      return { ok: false, fehler: "konfiguration-muss-objekt-sein" };
    }
    var erlaubt = ["stufe", "level", "modus", "waffe", "welt", "stil", "sound"];
    for (var key in config) {
      if (!hat(config, key)) continue;
      if (erlaubt.indexOf(key) < 0) return { ok: false, fehler: "unbekanntes-feld", feld: key };
    }
    var neu = {
      welt: auswahl.welt,
      modus: auswahl.modus,
      stufe: auswahl.stufe,
      level: auswahl.level,
      waffe: auswahl.waffe,
      sound: auswahl.sound
    };
    if (hat(config, "stufe") && config.stufe !== undefined && config.stufe !== null) {
      if (typeof config.stufe !== "string") return { ok: false, fehler: "stufe-muss-text-sein" };
      if (!hat(STUFEN, config.stufe)) return { ok: false, fehler: "unbekannte-stufe" };
      neu.stufe = config.stufe;
    }
    if (hat(config, "level") && config.level !== undefined && config.level !== null) {
      if (typeof config.level !== "number" || !Number.isInteger(config.level) || config.level < 1 || config.level > MAX_LEVEL) {
        return { ok: false, fehler: "level-muss-1-bis-" + MAX_LEVEL + "-sein" };
      }
      neu.level = config.level;
    }
    if (hat(config, "modus") && config.modus !== undefined && config.modus !== null) {
      if (typeof config.modus !== "string" || !hat(MODI, config.modus)) {
        return { ok: false, fehler: "unbekannter-modus" };
      }
      neu.modus = config.modus;
    }
    if (hat(config, "waffe") && config.waffe !== undefined && config.waffe !== null) {
      if (typeof config.waffe !== "string" || !hat(I.waffen, config.waffe)) {
        return { ok: false, fehler: "unbekannte-waffe" };
      }
      neu.waffe = config.waffe;
    }
    var stilWert = null;
    if (hat(config, "welt") && config.welt !== undefined && config.welt !== null) {
      if (typeof config.welt !== "string" || WELTEN.indexOf(config.welt) < 0) {
        return { ok: false, fehler: "unbekannte-welt" };
      }
      stilWert = config.welt;
    }
    if (hat(config, "stil") && config.stil !== undefined && config.stil !== null) {
      if (typeof config.stil !== "string" || WELTEN.indexOf(config.stil) < 0) {
        return { ok: false, fehler: "unbekannte-welt" };
      }
      stilWert = config.stil;
    }
    if (hat(config, "sound") && config.sound !== undefined && config.sound !== null) {
      if (typeof config.sound !== "boolean") return { ok: false, fehler: "sound-muss-boolean-sein" };
      neu.sound = config.sound;
    }
    var nurWelt = (hat(config, "welt") || hat(config, "stil")) && Object.keys(config).every(function (k) { return k === "welt" || k === "stil"; });
    if (stilWert) {
      neu.welt = stilWert;
      externWelt = true;
    }
    auswahl = neu;
    speichereAuswahl();
    if (I.ton) I.ton.setzeSound(auswahl.sound);
    waehleWelt(neu.welt, Boolean(stilWert) || externWelt);
    if (nurWelt) {
      return {
        ok: true, stufe: auswahl.stufe, level: auswahl.level, levelAnzahl: MAX_LEVEL,
        welt: auswahl.welt, stil: auswahl.welt, modus: auswahl.modus,
        waffe: auswahl.waffe, sound: auswahl.sound
      };
    }
    var r = starteSpiel();
    if (!r.ok) return r;
    return {
      ok: true,
      stufe: auswahl.stufe,
      level: auswahl.level,
      levelAnzahl: MAX_LEVEL,
      welt: auswahl.welt,
      stil: auswahl.welt,
      modus: auswahl.modus,
      waffe: auswahl.waffe,
      sound: auswahl.sound
    };
  }

  function apiStartbildschirm() {
    zeigeStartbildschirm();
    return { ok: true };
  }

  function apiStop() {
    zeigeStartbildschirm();
    return { ok: true };
  }

  function apiPause() {
    if (!spiel || !laeuft) return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (pausiert) return { ok: true, pausiert: true };
    pausiert = true;
    zeiger.unten = false;
    if (I.ton) I.ton.stoppeMusik();
    I.event("pausiert", { tick: tick });
    zeigePause();
    return { ok: true, pausiert: true };
  }

  function apiResume() {
    if (!spiel || !laeuft) return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (!pausiert) return { ok: true, pausiert: false };
    pausiert = false;
    if (el.overlay) el.overlay.hidden = true;
    if (I.ton && auswahl.sound) I.ton.starteMusik(spiel.weltId);
    I.event("weiter", { tick: tick });
    return { ok: true, pausiert: false };
  }

  function apiAktion(name, daten) {
    if (typeof name !== "string") return { ok: false, fehler: "unbekannte-aktion" };
    var erlaubte = ["schiessen", "feuer", "nachladen", "waffe", "pause", "weiter", "neu", "start", "welt", "stil"];
    if (erlaubte.indexOf(name) < 0) return { ok: false, fehler: "unbekannte-aktion" };
    if (daten !== undefined && daten !== null && (typeof daten !== "object" || Array.isArray(daten))) {
      return { ok: false, fehler: "daten-muessen-objekt-sein" };
    }
    daten = daten || {};
    if (name === "pause") return apiPause();
    if (name === "weiter") return apiResume();
    if (name === "start") return apiStart();
    if (name === "neu") {
      if (!spiel) return { ok: false, fehler: "spiel-laeuft-nicht" };
      return neuStarten();
    }
    if (name === "welt" || name === "stil") {
      if (laeuft || !startbildschirm) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (externWelt) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      var w = daten.welt || daten.stil;
      if (typeof w !== "string" || WELTEN.indexOf(w) < 0) return { ok: false, fehler: "unbekannte-welt" };
      waehleWelt(w, false);
      return { ok: true, welt: w };
    }
    if (!spiel || !laeuft || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (name === "schiessen" || name === "feuer") {
      if (pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (typeof daten.x !== "number" || typeof daten.y !== "number" || !isFinite(daten.x) || !isFinite(daten.y)) {
        return { ok: false, fehler: "aktion-nicht-erlaubt" };
      }
      return schiessen(daten.x, daten.y, "api");
    }
    if (name === "nachladen") {
      if (pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      return starteNachladen();
    }
    if (name === "waffe") {
      if (pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      var id = daten.waffe;
      if (id === undefined && typeof daten.index === "number") {
        var ids = Object.keys(I.waffen);
        id = ids[daten.index - 1];
      }
      if (typeof id !== "string" || !I.waffen[id]) return { ok: false, fehler: "unbekannte-waffe" };
      return waehleWaffe(id, true);
    }
    return { ok: false, fehler: "unbekannte-aktion" };
  }

  /* ---------------------------------------------------------------- Start */
  function initialisiere() {
    holeDom();
    if (!el.feld) return;
    auswahl = ladeAuswahl();
    var params = new URLSearchParams(location.search);
    var urlStil = params.get("stil") || params.get("welt");
    if (urlStil && WELTEN.indexOf(urlStil) >= 0) {
      auswahl.welt = urlStil;
      externWelt = true;
    }
    if (window.TGStil) {
      try {
        if (!externWelt) {
          var id = weltAusStil(window.TGStil.hole());
          if (id) auswahl.welt = id;
        }
        window.TGStil.beiWechsel(function (stil) {
          if (externWelt) return;
          var neu = weltAusStil(stil);
          if (!neu || neu === auswahl.welt) return;
          auswahl.welt = neu;
          speichereAuswahl();
          I.lader.ladeWelt(I.welten[neu]);
          if (startbildschirm) aktualisiereStart();
          else if (spiel) {
            /* Während einer Partie bleibt die laufende Welt stehen; die
               nächste Partie übernimmt die neue Wahl. */
          }
        });
      } catch (e) {}
    }
    baueWeltKarten();
    baueModusKarten();
    baueStufenKarten();
    baueWaffenKarten();
    baueSteuerung();
    bindeEingaben();

    if (el.soundKnopf) el.soundKnopf.addEventListener("click", soundUmschalten);
    if (el.vollbildKnopf && window.TGSpiel) {
      window.TGSpiel.vollbild.knopf(el.vollbildKnopf, { textAn: "Vollbild aus", textAus: "Vollbild" });
      window.TGSpiel.vollbild.beiWechsel(function () { if (!startbildschirm) setTimeout(passeFeld, 60); });
    }
    if (el.pauseKnopf) el.pauseKnopf.addEventListener("click", function () { apiPause(); });
    if (el.stopKnopf) el.stopKnopf.addEventListener("click", function () { apiStop(); });
    if (el.nachladenKnopf) el.nachladenKnopf.addEventListener("click", function () { apiAktion("nachladen"); });
    var startKnopf = $("#startKnopf");
    if (startKnopf) startKnopf.addEventListener("click", function () { apiStart(); });

    zeigeStartbildschirm();
    aktualisiereStart();
    I.lader.ladeAlle();
    if (I.ton) { I.ton.setzeSound(auswahl.sound); I.ton.vorladen(); }
    passeFeld();
    geladen = true;

    Object.assign(API, {
      start: apiStart,
      einstellungen: apiEinstellungen,
      zustand: apiZustand,
      startbildschirm: apiStartbildschirm,
      stop: apiStop,
      pause: apiPause,
      resume: apiResume,
      aktion: apiAktion
    });
    API.bereit = true;
    try { delete API.__intern; } catch (e) {}
    try { Object.freeze(API); } catch (e) {}
    I.bereitMachen();
    I.event("bereit", { version: I.version });

    if (!animation) {
      letzterFrame = performance.now();
      animation = requestAnimationFrame(rahmen);
    }
  }

  function rahmen(now) {
    animation = requestAnimationFrame(rahmen);
    var dt = Math.min(0.05, Math.max(0, (now - letzterFrame) / 1000));
    letzterFrame = now;
    if (laeuft && !pausiert && !beendet) {
      tick++;
      aktualisiere(dt);
    }
    if (!startbildschirm && spiel) zeichneSzene(now);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(initialisiere, 0); });
  } else {
    setTimeout(initialisiere, 0);
  }
})();
