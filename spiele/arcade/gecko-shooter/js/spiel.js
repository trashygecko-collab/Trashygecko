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
  var WELTEN = ["normal", "maedchen", "buben"];
  var MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("") : "";
  var WELT_STIL_NAMEN = { normal: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
  var STIL_ZU_WELT = { klassisch: "normal", normal: "normal", maedchen: "maedchen", buben: "buben" };
  var LEVEL_LISTE = Array.isArray(I.level) && I.level.length ? I.level : [];
  var MAX_LEVEL = LEVEL_LISTE.length || 18;
  var BOSS_ARTEN = I.bossArten || {};
  var ENDLOS_BOSS_START = 22;
  var ENDLOS_BOSS_ABSTAND = 26;
  var ENDLOS_BOSS_REIHE = ["waechter", "sturm", "regen", "titan"];
  var ONLINE_LADE_MARKE = 4000; // Server-Obergrenze; kennzeichnet im Gast-Sync den Nachlade-Wunsch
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
    level: {
      name: "Level", kurz: "LV", einheit: "18 LEVEL", zeit: 45,
      text: "18 Level mit eigener Quote, Zeit, Gegnern, Zwischenbossen und Endgegnern."
    },
    endlos: {
      name: "Endlos", kurz: "∞", einheit: "OFFEN", zeit: null,
      text: "Immer schnellere Wellen und regelmäßige Bosse. Hol dir den höchsten Punktestand."
    },
    zeit60: {
      name: "60 Sekunden", kurz: "60", einheit: "SEK", zeit: 60,
      text: "Eine Minute. Jeder Treffer zählt, jede Sekunde zählt."
    },
    zeit90: {
      name: "90 Sekunden", kurz: "90", einheit: "SEK", zeit: 90,
      text: "Anderthalb Minuten für die große Jagd."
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
  var atmoGrad = {};
  var zeiger2 = { x: 600, y: 420, unten: false, imFeld: false, id: null };
  var zweiModus = false;
  var p2Tasten = {};
  var p2Feuer = false;
  var coopPointer = {};

  function onlineLeer() {
    return {
      aktiv: false, rolle: "", eigeneId: "", eigeneName: "", partnerId: "", partnerName: "",
      hostName: "", guestName: "", status: "", phase: "", rev: 0, startAt: 0, clockOffset: 0,
      text: "", erfolg: false, punkte: 0, punkteHost: 0, punkteGast: 0, trefferHost: 0, trefferGast: 0,
      partner: null, gastZiel: { x: 0, y: 0, imFeld: false },
      p1Ziel: { x: 500, y: 280, imFeld: false },
      gastSchussSeq: 0, gastWaffeAutomatisch: false, gastLadeWunsch: 0, gastWaffeWunsch: null, seq: 0,
      letzterSync: 0, letzterZielSync: 0, letzterGastSchuss: 0,
      syncSofort: false, endeGesendet: false, revGestartet: 0
    };
  }
  var online = onlineLeer();

  function neuerBossKampf() {
    return {
      aktiv: false, runde: 0, levelNr: 0, id: "", name: "", hp: 0, maxHp: 0,
      art: "", archetyp: "", titel: "", groesse: 1, angriffsZaehler: 0, stirnTimer: 0,
      zwischenboss: false, endboss: false, zwischenLevel: 0, endbossLevel: 0,
      bewegung: 1, tele: 7, teleDauer: 0.8, angriffBasis: 4, eier: [2, 3, 4],
      eierBreite: 1, eierTempo: 1, sturzChance: 0, bonusBasis: 300, punkteBasis: 300,
      phase: 1, maxPhase: 3, zustand: "ruhe", angriff: "", angriffTimer: 0,
      angriffAktiv: 0, angriffDauer: 0, angriffe: 0, teleTimer: 0, teleportAnzahl: 0,
      treffer: 0, gagTreffer: 0, besiegt: false, bonus: 0, warnung: 0, sieger: 0,
      trefferFlash: 0, phaseFlash: 0
    };
  }

  function onlineJetzt() { return Date.now() + (online.clockOffset || 0); }
  function coopAktiv() { return Boolean(spiel && (spiel.zwei || spiel.online)); }
  function spielerZustand(wer) { return (Number(wer) === 1 && spiel && spiel.p2) ? spiel.p2 : spiel; }
  /* Im Online-Spiel ist der Gast Spieler 2; HUD und Nachlade-Knopf zeigen ihm
     seinen eigenen Stand, nicht den des Gastgebers. */
  function eigenerSpieler() {
    return (online.aktiv && online.rolle === "guest" && spiel && spiel.p2) ? spiel.p2 : spiel;
  }
  function runde2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  function sicherText(t) {
    return String(t === undefined || t === null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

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
      modus: "level",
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
    el.soundKnopf = $("#soundKnopf");
    el.vollbildKnopf = $("#vollbildKnopf");
    el.hudZeit = $("#hudZeit");
    el.hudPunkte = $("#hudPunkte");
    el.hudCombo = $("#hudCombo");
    el.hudLeben = $("#hudLeben");
    el.hudMunition = $("#hudMunition");
    el.hudLadebalken = $("#hudLadebalken");
    el.hudLadebalkenFuell = $("#hudLadebalkenFuell");
    el.hudWaffe = $("#hudWaffe");
    el.hudMulti = $("#hudMulti");
    el.hudZiel = $("#hudZiel");
    el.steuerungWaffen = $("#steuerungWaffen");
    el.nachladenKnopf = $("#nachladenKnopf");
    el.pauseKnopf = $("#pauseKnopf");
    el.stopKnopf = $("#stopKnopf");
    el.coopHud = $("#coopHud");
    el.coopName1 = $("#coopName1");
    el.coopPunkte1 = $("#coopPunkte1");
    el.coopTreffer1 = $("#coopTreffer1");
    el.coopMun1 = $("#coopMun1");
    el.coopName2 = $("#coopName2");
    el.coopPunkte2 = $("#coopPunkte2");
    el.coopTreffer2 = $("#coopTreffer2");
    el.coopMun2 = $("#coopMun2");
    el.coopTeam = $("#coopTeam");
    el.bossHud = $("#bossHud");
    el.bossName = $("#bossName");
    el.bossPhase = $("#bossPhase");
    el.bossProzent = $("#bossProzent");
    el.bossBalkenFuell = $("#bossBalkenFuell");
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
      text(inhalt, "span", "welt-karte__marke", w.name);
      text(inhalt, "strong", "welt-karte__name", WELT_STIL_NAMEN[id] || w.name);
      text(inhalt, "span", "welt-karte__text", w.beschreibung);

      b.addEventListener("click", function () {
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
      text(b, "span", "waffe-karte__text", w.kurz);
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

  function waehleWaffePerKnopf(id) {
    if (!spiel || !laeuft || pausiert || beendet) return;
    if (online.aktiv && online.rolle === "guest") {
      onlineGastWaffeWaehlen(id);
      return;
    }
    waehleWaffe(id, false, 0);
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
      b.setAttribute("aria-label", "Waffe " + (index + 1) + ": " + w.name + ", " + w.kurz);
      b.title = w.name + " · " + w.kurz + " – " + w.beschreibung;
      var bild = document.createElement("img");
      bild.alt = "";
      setzeBild(bild, w.bild);
      b.appendChild(bild);
      text(b, "span", "waffe-knopf__nr", String(index + 1));
      text(b, "span", "waffe-knopf__name", w.name);
      var munAnzeige = text(b, "span", "waffe-knopf__mun", "");
      munAnzeige.setAttribute("aria-hidden", "true");
      var waehlZeit = 0;
      b.addEventListener("pointerdown", function (ev) {
        if (ev.button !== undefined && ev.button !== 0) return;
        waehlZeit = Date.now();
        waehleWaffePerKnopf(id);
      });
      b.addEventListener("click", function (ev) {
        if (ev.detail !== 0 && Date.now() - waehlZeit < 800) return;
        waehleWaffePerKnopf(id);
      });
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

    if (el.startStatus) {
      var modusText = MODI[auswahl.modus].name;
      if (auswahl.modus === "level") modusText = "Level " + Math.max(1, Math.min(MAX_LEVEL, Number(auswahl.level) || 1));
      el.startStatus.textContent = w.name + " · " + modusText + " · " + I.waffen[auswahl.waffe].name;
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
    /* Die Stil-/Weltauswahl bleibt auch dann sichtbar und bedienbar, wenn der
       Connector eine Voreinstellung geliefert hat. */
    if (el.weltWahl) el.weltWahl.hidden = false;
    if (el.weltFest) el.weltFest.hidden = true;
    if (el.soundKnopf) {
      el.soundKnopf.setAttribute("aria-pressed", auswahl.sound ? "true" : "false");
      el.soundKnopf.textContent = auswahl.sound ? "Ton an" : "Ton aus";
      el.soundKnopf.title = auswahl.sound ? "Ton und Musik ausschalten" : "Ton und Musik einschalten";
    }
    aktualisiereHud();
  }

  function waehleWelt(id, extern) {
    if (!I.welten[id]) return false;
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
    online = onlineLeer();
    zweiModus = false;
    zeiger2 = { x: 600, y: 420, unten: false, imFeld: false, id: null };
    p2Tasten = {};
    p2Feuer = false;
    coopPointer = {};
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

  function bindeBlattKnoepfe() {
    if (!el.blatt) return;
    var knoepfe = el.blatt.querySelectorAll("[data-tun]");
    Array.prototype.forEach.call(knoepfe, function (b) {
      b.addEventListener("click", function () {
        var tun = b.dataset.tun;
        if (tun === "weiter") API.resume();
        else if (tun === "neu") neuStarten();
        else if (tun === "nochmal") onlineNochmalAnfragen();
        else if (tun === "online-start") onlineStartAnfragen();
        else if (tun === "start") {
          if (online.aktiv) onlineVerlassenAnfragen();
          API.startbildschirm();
        } else API.startbildschirm();
      });
    });
  }

  function onlineWerte() {
    var liste = [];
    var team = spiel ? Math.round(spiel.punkte) : (online.punkte || 0);
    liste.push(["Team", team.toLocaleString("de-DE") + " Punkte"]);
    if (spiel && spiel.p1 && spiel.p2) {
      liste.push([spiel.p1.name || "Spieler 1", Math.round(spiel.p1.punkte).toLocaleString("de-DE") + " P · " + spiel.p1.treffer + " Treffer"]);
      liste.push([spiel.p2.name || "Spieler 2", Math.round(spiel.p2.punkte).toLocaleString("de-DE") + " P · " + spiel.p2.treffer + " Treffer"]);
      liste.push(["Zusammen", spiel.treffer + " / " + spiel.schuesse + " Schüsse"]);
    } else {
      liste.push([online.hostName || "Gastgeber", Math.round(online.punkteHost || 0).toLocaleString("de-DE") + " P · " + (online.trefferHost || 0) + " Treffer"]);
      liste.push([online.guestName || "Gast", Math.round(online.punkteGast || 0).toLocaleString("de-DE") + " P · " + (online.trefferGast || 0) + " Treffer"]);
    }
    var w = spiel && I.welten[spiel.weltId] ? I.welten[spiel.weltId] : null;
    if (w) liste.push(["Welt", w.name]);
    return liste;
  }

  function blattInhaltOnline(art) {
    if (!el.blatt) return;
    var w = spiel && I.welten[spiel.weltId] ? I.welten[spiel.weltId] : null;
    var marke = "ONLINE-KOOP" + (w ? " · " + sicherText(w.marke) : "");
    var html = "";
    if (art === "lobby") {
      var text;
      var knoepfe = "";
      if (online.status === "invited") {
        if (!online.partnerId) text = "Warte auf einen Mitspieler …";
        else if (online.rolle === "host") text = "Beide sind da. Starte die gemeinsame Jagd.";
        else text = "Beide sind da. Der Gastgeber startet die gemeinsame Jagd.";
        if (online.rolle === "host" && online.partnerId) {
          knoepfe += '<button class="knopf knopf--haupt" data-tun="online-start">Spiel starten</button>';
        }
      } else if (online.status === "spiel") {
        text = "Gleich geht es los …";
      } else if (online.status === "ergebnis") {
        text = "Die Runde ist beendet.";
      } else {
        text = "Verbinde mit dem Tisch …";
      }
      knoepfe += '<button class="knopf knopf--zweit" data-tun="start">Verlassen</button>';
      html = '<p class="blatt-marke">' + marke + '</p>' +
        '<h2 class="blatt-titel">Gecko Shooter</h2>' +
        '<p class="blatt-text">' + sicherText(text) + '</p>' +
        '<div class="blatt-knoepfe">' + knoepfe + '</div>';
    } else if (art === "onlineWeg") {
      html = '<p class="blatt-marke">GECKO SHOOTER</p>' +
        '<h2 class="blatt-titel">Verbindung beendet</h2>' +
        '<p class="blatt-text">' + sicherText(online.text || "Die Partie ist im Raum nicht mehr erreichbar.") + '</p>' +
        '<div class="blatt-knoepfe"><button class="knopf knopf--haupt" data-tun="start">Zum Start</button></div>';
    } else {
      var sieg = online.erfolg || Boolean(spiel && spiel.sieg);
      var titel = sieg ? "Geschafft" : "Runde beendet";
      var unter = online.text || (spiel && spiel.endeText) || "Die Runde ist beendet.";
      var werte = onlineWerte();
      var knoepfe2 = "";
      if (online.rolle === "host") {
        knoepfe2 += '<button class="knopf knopf--haupt" data-tun="nochmal">Nochmal</button>';
      }
      knoepfe2 += '<button class="knopf knopf--zweit" data-tun="start">Verlassen</button>';
      html = '<p class="blatt-marke">' + marke + '</p>' +
        '<h2 class="blatt-titel">' + titel + '</h2>' +
        '<p class="blatt-text">' + sicherText(unter) + '</p>' +
        '<ul class="blatt-werte">' + werte.map(function (p) {
          return '<li><span class="blatt-wert">' + sicherText(p[0]) + '</span><strong>' + sicherText(p[1]) + '</strong></li>';
        }).join("") + '</ul>' +
        (online.rolle === "host" ? "" : '<p class="blatt-text">Der Gastgeber kann eine neue Runde starten.</p>') +
        '<div class="blatt-knoepfe">' + knoepfe2 + '</div>';
    }
    el.blatt.innerHTML = html;
    bindeBlattKnoepfe();
  }

  function blattInhalt(art) {
    if (!el.blatt) return;
    if (online.aktiv) { blattInhaltOnline(art); return; }
    if (!spiel) return;
    var w = I.welten[spiel.weltId];
    var titel = art === "pause" ? "Pause" : (spiel.sieg ? "Geschafft" : "Runde beendet");
    var unter = art === "pause"
      ? "Der Moorwind wartet. Deine Zeit steht."
      : (spiel.sieg ? ((spiel.modusId === "level" && spiel.levelSieg && spiel.endeText) ? spiel.endeText : "Die Jagd ist vorbei – stark gespielt.") : spiel.endeText || "Diesmal hat es nicht gereicht.");
    var werte;
    if (spiel.p1 && spiel.p2) {
      werte = [
        ["Team", Math.round(spiel.punkte).toLocaleString("de-DE") + " Punkte"],
        [spiel.p1.name || "Spieler 1", Math.round(spiel.p1.punkte).toLocaleString("de-DE") + " P · " + spiel.p1.treffer + " Treffer"],
        [spiel.p2.name || "Spieler 2", Math.round(spiel.p2.punkte).toLocaleString("de-DE") + " P · " + spiel.p2.treffer + " Treffer"],
        ["Treffer", spiel.treffer + " / " + spiel.schuesse],
        ["Beste Serie", "x" + Math.max(1, Math.max(spiel.besteCombo, spiel.p2.besteCombo || 0))],
        (spiel.modusId === "level" ? ["Level", spiel.level + "/" + MAX_LEVEL + " · " + aktuellesLevel().name] : ["Welt", w.name]),
        ["Welt", w.name]
      ];
    } else {
      werte = [
        ["Punkte", Math.round(spiel.punkte).toLocaleString("de-DE")],
        ["Treffer", spiel.treffer + " / " + spiel.schuesse],
        ["Beste Serie", "x" + Math.max(1, spiel.besteCombo)],
        (spiel.modusId === "level" ? ["Level", spiel.level + "/" + MAX_LEVEL + " · " + aktuellesLevel().name] : ["Welt", w.name]),
        ["Welt", w.name]
      ];
    }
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
    bindeBlattKnoepfe();
  }

  function neuStarten() {
    if (!spiel) return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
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
  function waffenReserve(w) {
    if (!w || w.reserveUnendlich) return 0;
    if (typeof w.reserve === "number") return Math.max(0, w.reserve);
    return Math.max(0, (w.magazin || 0) * (w.reserveFaktor || 0));
  }

  function neueWaffen() {
    var katalog = {};
    Object.keys(I.waffen).forEach(function (id) {
      var w = I.waffen[id];
      var reserve = waffenReserve(w);
      katalog[id] = { magazin: Math.max(1, Number(w.magazin) || 1), reserve: reserve };
    });
    return katalog;
  }

  function levelKonfig(level) {
    var nr = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    if (LEVEL_LISTE[nr - 1]) return LEVEL_LISTE[nr - 1];
    return {
      name: "Level " + nr, bg: 0, quote: 7 + nr * 2, zeit: 42 + nr * 3, tempo: 1,
      arten: ["normal"], formationen: ["reihe", "trupp", "welle"], zwischenboss: null, boss: null
    };
  }

  function aktuellesLevel() {
    return levelKonfig(spiel ? spiel.level : 1);
  }

  function bossArt(arch) {
    return BOSS_ARTEN[arch] || BOSS_ARTEN.waechter || {
      label: "Boss", hp: 12, groesse: 0.8, bewegung: 1, tele: 7, teleDauer: 0.8,
      angriffBasis: 4, eier: [2, 3, 4], eierBreite: 1, eierTempo: 1, sturzChance: 0.2, phasen: 3, punkte: 400, bonus: 300
    };
  }

  function bossName(arch) {
    var w = spiel && spiel.welt;
    if (w && w.bosse && w.bosse[arch]) return w.bosse[arch];
    return bossArt(arch).label || "Boss";
  }

  function backgroundPfad() {
    if (!spiel) return null;
    var w = spiel.welt;
    var liste = (w.hintergruende && w.hintergruende.length) ? w.hintergruende : [w.hintergrund];
    var idx = 0;
    if (spiel.modusId === "level") idx = Math.max(0, Number(aktuellesLevel().bg) || 0);
    else if (spiel.modusId === "endlos") {
      var runde = spiel.bossKampf ? (spiel.bossKampf.runde || 0) : 0;
      idx = runde % liste.length;
    }
    return liste[idx % liste.length] || w.hintergrund;
  }

  function levelBannerZeigen() {
    if (!spiel || spiel.modusId !== "level") return;
    var L = aktuellesLevel();
    spiel.texte.push({
      x: F.breite / 2, y: F.hoehe * 0.3, text: "LEVEL " + spiel.level + " · " + L.name,
      leben: 1.8, max: 1.8, farbe: "#fff0b8", groesse: Math.max(16, Math.min(24, F.breite * 0.028))
    });
  }

  function levelMissionsText() {
    if (!spiel) return "";
    var L = aktuellesLevel();
    var teile = ["Level " + spiel.level + "/" + MAX_LEVEL, spiel.fortschritt + "/" + spiel.quota];
    var kB = spiel.bossKampf;
    if (L.boss) teile.push(kB && kB.aktiv && kB.endboss ? "Endgegner!" : (kB && kB.endboss && kB.besiegt ? "Endgegner besiegt" : "Endgegner"));
    else if (L.zwischenboss && !spiel.zwischenbossErledigt) teile.push(kB && kB.aktiv && kB.zwischenboss ? "Zwischenboss!" : "Zwischenboss");
    return teile.join(" · ");
  }

  function moderateZeit(level) {
    var m = MODI[auswahl.modus];
    if (auswahl.modus === "level") return levelKonfig(level || auswahl.level).zeit;
    if (auswahl.modus === "endlos") return null;
    return m.zeit;
  }

  function quotaFuerLevel(level) {
    return levelKonfig(level).quote;
  }

  function starteSpiel() {
    if (laeuft) return { ok: false, fehler: "spiel-laeuft" };
    var istOnline = online.aktiv;
    var istZwei = !istOnline && (zweiModus || Boolean(spiel && spiel.zwei));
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
      level: auswahl.modus === "level" ? Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(auswahl.level) || 1))) : 1,
      quota: auswahl.modus === "level" ? quotaFuerLevel(auswahl.level) : 0,
      quotaZiel: 0,
      fortSchritt: 0,
      fortschritt: 0,
      zwischenbossErledigt: false,
      endbossErledigt: false,
      zwischenbossAngekuendigt: false,
      spawnAuftraege: [],
      formationsReihe: [],
      formationsIdx: 0,
      wasserStrahlen: [],
      wasserSpritzer: [],
      ziele: [],
      partikel: [],
      texte: [],
      spuren: [],
      ambiente: [],
      abgaenge: [],
      ringe: [],
      marker: [],
      verstecke: [],
      verhaltenReihe: [],
      bahnReihe: [],
      tiefeReihe: [],
      spawnQueue: 0,
      letzterVordergrund: -999,
      letzteUeberraschung: -999,
      letzterSchwarm: -999,
      letzterSchnell: -999,
      letzterNah: -999,
      letzteAttacke: -999,
      intensitaet: 0,
      spielfluss: "anfang",
      levelZeit: 0,
      flugArtReihe: [],
      flugArtSpaetIntro: false,
      bodenReihe: [],
      gagWuerfe: [],
      gagSpritzer: [],
      gagTreffer: 0,
      bossAngriffe: [],
      bossAbgang: null,
      bossKampf: neuerBossKampf(),
      winkel: -Math.PI / 2,
      waffenPosition: { x: 0, y: 0 },
      ladeBlitz: 0,
      waffen: neueWaffen(),
      magazin: 0,
      reserve: 0,
      nachladen: false,
      nachladeTimer: 0,
      nachladeDauer: 0,
      schussCooldown: 0,
      wechselTimer: 0,
      trefferBlitz: 0,
      fehlBlitz: 0,
      recoil: 0,
      combo: 0,
      comboTimer: 0,
      besteCombo: 0,
      multi: 1,
      multiTimer: 0,
      schuesse: 0,
      treffer: 0,
      fehlschuesse: 0,
      leben: STUFEN[auswahl.stufe].leben,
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
      gestartet: Date.now(),
      zwei: istZwei || istOnline,
      online: istOnline,
      onlineGast: istOnline && online.rolle === "guest",
      rev: 0,
      p1: null,
      p2: null
    };
    spiel.waffeId = waffe.id;
    spiel.waffe = waffe;
    var startW = spiel.waffen[spiel.waffeId];
    spiel.magazin = startW.magazin;
    spiel.reserve = startW.reserve;
    if (istZwei || istOnline) {
      var name1 = MENSCH_NAME || "Spieler 1", name2 = "Spieler 2";
      if (istOnline) {
        if (online.rolle === "host") {
          name1 = online.eigeneName || "Spieler 1";
          name2 = online.partnerName || "Spieler 2";
        } else {
          name1 = online.partnerName || "Spieler 1";
          name2 = online.eigeneName || "Spieler 2";
        }
      }
      spiel.p1 = { name: name1, punkte: 0, treffer: 0, schuesse: 0, fehlschuesse: 0 };
      /* Spieler 2 startet immer mit der zuverlässigen Pistole; lokal kann P2
         mit Q/E wechseln, im Online-Koop bleibt die Gastwaffe so nutzbar. */
      var p2w = spiel.p2 ? null : spiel.waffen.pistole;
      spiel.p2 = {
        name: name2, punkte: 0, treffer: 0, schuesse: 0, fehlschuesse: 0,
        waffen: neueWaffen(), waffeId: "pistole", waffe: I.waffen.pistole,
        magazin: p2w.magazin, reserve: p2w.reserve,
        nachladen: false, nachladeTimer: 0, nachladeDauer: 0, schussCooldown: 0, recoil: 0,
        wechselTimer: 0, trefferBlitz: 0, fehlBlitz: 0,
        combo: 0, comboTimer: 0, besteCombo: 0, multi: 1, multiTimer: 0
      };
      if (!istOnline || online.rolle === "host") {
        zeiger.x = F.breite * 0.38; zeiger.y = F.hoehe * 0.42; zeiger.imFeld = false; zeiger.unten = false; zeiger.id = null;
      }
      zeiger2.x = F.breite * 0.62; zeiger2.y = F.hoehe * 0.42; zeiger2.imFeld = false; zeiger2.unten = false; zeiger2.id = null;
    }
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
    levelBannerZeigen();
    if (spiel && (spiel.zwei || spiel.online)) {
      if (!spiel.online || online.rolle === "host") {
        zeiger.x = F.breite * 0.38;
        zeiger.y = F.hoehe * 0.42;
      }
      zeiger2.x = F.breite * 0.62;
      zeiger2.y = F.hoehe * 0.42;
    }
    baueAmbiente();
    baueVerstecke();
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
    var dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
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
    if (spiel) baueVerstecke();
    if (spiel && spiel.ziele) {
      spiel.ziele.forEach(function (z) {
        z.x = Math.max(-z.breite, Math.min(breite + z.breite, z.x));
        z.y = Math.max(z.hoehe / 2 + 8, Math.min(hoehe - 4, z.y));
        z.grundY = Math.max(z.hoehe / 2 + 8, Math.min(hoehe - 4, z.grundY));
        if (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf") {
          var v = versteckFuer(z);
          var kante = v ? v.oben : F.deckungY;
          if (v) {
            z.breite = Math.min(z.breite, v.breite * 0.94);
            z.x = v.x;
          }
          z.deckungOben = kante;
          z.verdecktY = kante + z.hoehe * 0.62;
          var sichtAnteil = z.verhalten === "busch" ? 0.10 : (z.verhalten === "deckung" ? 0.06 : 0.03);
          z.sichtY = kante - z.hoehe * sichtAnteil;
          z.grundY = z.sichtY;
          if (z.t >= z.auf + z.halt) z.y = Math.max(z.sichtY, Math.min(z.verdecktY, z.y));
          else if (z.t >= z.auf) z.y = z.sichtY;
        } else if (z.verhalten === "ueberraschung" || z.verhalten === "vordergrund") {
          z.sichtY = z.y;
          z.verdecktY = z.y;
          z.grundY = z.y;
        }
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

  /* --------------------------------------------------------------- Verstecke */
  function baueVerstecke() {
    if (!spiel) return;
    var cfg = Array.isArray(spiel.welt.verstecke) && spiel.welt.verstecke.length ? spiel.welt.verstecke : [
      { art: "busch", x: 0.12, breite: 1.04 }, { art: "stein", x: 0.31, breite: 0.86 },
      { art: "kiste", x: 0.50, breite: 1.0 }, { art: "stamm", x: 0.70, breite: 1.08 },
      { art: "busch", x: 0.89, breite: 1.0 }
    ];
    var basis = Math.max(96, Math.min(178, F.breite * 0.155)) * Math.max(0.82, Math.min(1.12, F.skala));
    spiel.verstecke = cfg.map(function (c, idx) {
      var art = c.art || "busch";
      var faktor = art === "busch" ? 0.25 : (art === "stein" ? 0.2 : (art === "kiste" ? 0.21 : 0.18));
      var h = F.hoehe * faktor * (c.hoehe || 1);
      var aufschlag = c.aufschlag || 0;
      var oben = F.deckungY - h * (art === "busch" ? 0.12 : (art === "stein" ? 0.08 : (art === "kiste" ? 0.10 : 0.06))) - aufschlag * F.hoehe;
      return {
        idx: idx, art: art, x: c.x * F.breite, breite: basis * (c.breite || 1),
        oben: Math.max(F.hoehe * 0.42, oben), unten: F.hoehe + 10, hoehe: h, name: c.name || ""
      };
    });
    spiel.verstecke.forEach(function (v) { v.hoehe = v.unten - v.oben; });
    spiel.ziele.forEach(function (z) {
      if (typeof z.versteckIdx === "number" && spiel.verstecke[z.versteckIdx]) {
        z.deckungOben = spiel.verstecke[z.versteckIdx].oben;
      }
    });
    if (spiel.ambiente && !spiel.ambiente.length) baueAmbiente();
  }

  function versteckFuer(z) {
    if (!spiel || !spiel.verstecke || typeof z.versteckIdx !== "number") return null;
    return spiel.verstecke[z.versteckIdx] || null;
  }

  function deckungsKante(x) {
    var kante = F.deckungY;
    if (spiel && spiel.verstecke) {
      spiel.verstecke.forEach(function (v) {
        if (x >= v.x - v.breite * 0.5 && x <= v.x + v.breite * 0.5 && v.oben < kante) kante = v.oben;
      });
    }
    return kante;
  }

  function waehleVersteck(verhalten, nurFrei) {
    var liste = (spiel && spiel.verstecke) || [];
    if (!liste.length) return null;
    var arten;
    if (verhalten === "busch") arten = ["busch"];
    else if (verhalten === "deckung") arten = ["stein", "stein", "stamm"];
    else arten = ["kiste", "kiste", "stamm", "busch"];
    var freieAlle = liste.filter(function (v) {
      return !spiel.ziele.some(function (z) { return !z.entfernt && z.versteckIdx === v.idx; });
    });
    if (!freieAlle.length) return null;
    var wunsch = arten[Math.floor(Math.random() * arten.length)];
    var passendFrei = freieAlle.filter(function (v) { return v.art === wunsch; });
    if (passendFrei.length) return passendFrei[Math.floor(Math.random() * passendFrei.length)];
    if (nurFrei) return null;
    return freieAlle[Math.floor(Math.random() * freieAlle.length)];
  }

  /* ------------------------------------------------------------- Waffenlogik */
  function aktuelleWaffe() {
    return I.waffen[spiel.waffeId];
  }

  function gesamtMunition(wer) {
    if (!spiel) return 0;
    var ps = spielerZustand(wer || 0);
    var summe = 0;
    Object.keys(I.waffen).forEach(function (id) {
      var w = I.waffen[id];
      if (w && w.reserveUnendlich) return;
      if (id === ps.waffeId) summe += ps.magazin + ps.reserve;
      else if (ps.waffen[id]) summe += (Number(ps.waffen[id].magazin) || 0) + (Number(ps.waffen[id].reserve) || 0);
    });
    return summe;
  }

  function syncMunitionFuer(ps) {
    if (!spiel || !ps || !ps.waffen[ps.waffeId]) return;
    ps.waffen[ps.waffeId].magazin = ps.magazin;
    ps.waffen[ps.waffeId].reserve = ps.reserve;
  }

  function syncMunition() {
    syncMunitionFuer(spiel);
  }

  function waehleWaffe(id, automatisch, wer) {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!I.waffen[id]) return { ok: false, fehler: "unbekannte-waffe" };
    var idx = Number(wer) === 1 ? 1 : 0;
    var ps = spielerZustand(idx);
    var daten = I.waffen[id];
    if (!ps.waffen[id]) {
      ps.waffen[id] = { magazin: Math.max(1, Number(daten.magazin) || 1), reserve: waffenReserve(daten) };
    }
    if (ps.waffeId === id && !ps.nachladen && !(ps.magazin <= 0 && (daten.reserveUnendlich || ps.reserve > 0))) {
      return { ok: true, waffe: id, unveraendert: true, munition: ps.magazin, nachladen: ps.nachladen };
    }
    syncMunitionFuer(ps);
    if (ps.nachladen) {
      ps.nachladen = false;
      ps.nachladeTimer = 0;
      ps.nachladeDauer = 0;
    }
    ps.waffeId = id;
    ps.waffe = daten;
    ps.magazin = Math.max(0, Number(ps.waffen[id].magazin) || 0);
    ps.reserve = daten.reserveUnendlich ? 0 : Math.max(0, Number(ps.waffen[id].reserve) || 0);
    /* Die Abklingzeit der alten Waffe wird nicht mitgeschleppt. Jede Waffe
       behält aber ihre eigene kurze Sperre: nach dem Wechselmoment ist die
       neue Waffe sofort bereit, ohne dass sich Schüsse über den Wechsel
       hinweg vervielfachen lassen. */
    var seitSchuss = 999;
    if (ps.waffen[id] && ps.waffen[id].letzterSchuss) {
      seitSchuss = (Date.now() - ps.waffen[id].letzterSchuss) / 1000;
    }
    var restCooldown = Math.max(0, (daten.feuerrate || 0) / 1000 - seitSchuss);
    ps.schussCooldown = Math.max(0.12, restCooldown);
    ps.wechselTimer = 0.16;
    ps.ladeBlitz = 0;
    /* Ein leeres Magazin lädt nach dem Wechsel automatisch nach, sofern
       Munition vorhanden ist (Pistole: unbegrenzte Reserve). */
    if (ps.magazin <= 0 && (daten.reserveUnendlich || ps.reserve > 0)) {
      ps.nachladen = true;
      ps.nachladeTimer = daten.nachladezeit;
      ps.nachladeDauer = daten.nachladezeit;
    }
    /* Nach dem Wechsel muss der Abzug neu gedrückt werden – so kann ein
       gehaltener Feuerknopf nicht versehentlich Dauerfeuer auslösen. */
    if (idx === 0) zeiger.unten = false;
    else { zeiger2.unten = false; p2Feuer = false; }
    if (idx === 0) {
      auswahl.waffe = id;
      speichereAuswahl();
    }
    aktualisiereSteuerung();
    aktualisiereHud();
    if (I.ton) I.ton.spiele("leer", 0.24);
    return { ok: true, waffe: id, munition: ps.magazin, nachladen: ps.nachladen };
  }

  function starteNachladen(wer) {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    var ps = spielerZustand(wer || 0);
    var w = I.waffen[ps.waffeId];
    if (ps.nachladen) return { ok: true, nachgeladen: false, grund: "laeuft" };
    if (ps.magazin >= w.magazin) return { ok: true, nachgeladen: false, grund: "voll" };
    if (!w.reserveUnendlich && ps.reserve <= 0) {
      if (I.ton) I.ton.spiele("leer", 0.4);
      return { ok: true, nachgeladen: false, grund: "leer" };
    }
    ps.nachladen = true;
    ps.nachladeTimer = w.nachladezeit;
    ps.nachladeDauer = w.nachladezeit;
    ps.ladeBlitz = 0;
    if (I.ton) I.ton.spiele("nachladen", 0.5);
    aktualisiereHud();
    return { ok: true, nachgeladen: true };
  }

  function schliesseNachladenAb(wer) {
    var ps = spielerZustand(wer || 0);
    var w = I.waffen[ps.waffeId];
    var platz = Math.max(0, w.magazin - ps.magazin);
    var nehmen = w.reserveUnendlich ? platz : Math.min(platz, ps.reserve);
    ps.magazin += nehmen;
    if (!w.reserveUnendlich) ps.reserve -= nehmen;
    if (w.reserveUnendlich) ps.reserve = 0;
    syncMunitionFuer(ps);
    ps.nachladen = false;
    ps.nachladeTimer = 0;
    ps.nachladeDauer = 0;
    ps.schussCooldown = 0;
    ps.ladeBlitz = 0.5;
    if (I.ton) I.ton.spiele("kiste", 0.22);
    aktualisiereHud();
  }

  /* Füllt die Reserven aller begrenzten Waffen auf. Die aktuelle
     Spezialwaffe bekommt einen kleinen Zuschlag. Gibt die gesamt
     hinzugefügte Munition zurück. */
  function munitionAuffuellen(ps, zugabe, bonusAktuell) {
    if (!spiel || !ps) return 0;
    var wAkt = I.waffen[ps.waffeId];
    var gesamt = 0;
    Object.keys(I.waffen).forEach(function (id) {
      var w = I.waffen[id];
      if (!w || w.reserveUnendlich) return;
      if (!ps.waffen[id]) ps.waffen[id] = { magazin: Math.max(1, Number(w.magazin) || 1), reserve: waffenReserve(w) };
      var maxRes = waffenReserve(w) * 2 + 2;
      var plus = zugabe + (bonusAktuell && wAkt && wAkt.id === id ? bonusAktuell : 0);
      var vorher = Math.max(0, Number(ps.waffen[id].reserve) || 0);
      ps.waffen[id].reserve = Math.min(maxRes, vorher + plus);
      gesamt += ps.waffen[id].reserve - vorher;
    });
    syncMunitionFuer(ps);
    if (wAkt && !wAkt.reserveUnendlich && ps.waffen[wAkt.id]) ps.reserve = ps.waffen[wAkt.id].reserve;
    return gesamt;
  }

  function kugelPunkt(x, y, streuung, index, anzahl) {
    if (!streuung) return { x: x, y: y };
    if (anzahl > 1) {
      /* Konfetti-Fächer: das erste Geschoss sitzt genau im Fadenkreuz, die
         übrigen sechs verteilen sich gleichmäßig sternförmig darum. So trifft
         ein Schuss das anvisierte Ziel sicher und erwischt zugleich Nachbarn. */
      if ((index || 0) === 0) return { x: x, y: y };
      var rest = anzahl - 1;
      var nr = (index || 0) - 1;
      var w = nr * (Math.PI * 2 / rest) + 0.45 + (Math.random() - 0.5) * 0.35;
      var anteil = (nr + 0.5) / rest;
      var r2 = streuung * (0.34 + 0.66 * Math.sqrt(anteil)) * (0.86 + Math.random() * 0.18);
      return { x: x + Math.cos(w) * r2, y: y + Math.sin(w) * r2 };
    }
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
    /* Erst alle anderen Ziele prüfen, das große Vordergrundziel zuletzt:
       So verdeckt es keine Treffer auf Flieger oder Versteckziele. */
    for (var pass = 0; pass < 2; pass++) {
      for (var n = spiel.ziele.length - 1; n >= 0; n--) {
        var z = spiel.ziele[n];
        if (!z || z.entfernt || z.versteckt || z.hp <= 0) continue;
        var istVor = z.verhalten === "vordergrund";
        if ((pass === 0) === istVor) continue;
        var istVersteck = z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf";
        if (istVersteck) {
          /* Versteckziele sind nur oberhalb ihrer eigenen Deckung und innerhalb
             des Versteckbereichs sichtbar und treffbar. */
          if (!z.sichtbar) continue;
          var v = versteckFuer(z);
          var kante = v ? v.oben : (z.deckungOben || F.deckungY);
          if (y > kante + 1) continue;
          if (v && (x < v.x - v.breite * 0.54 || x > v.x + v.breite * 0.54)) continue;
        } else {
          /* Ziele hinter der vorderen Ebene (Hecke, Steine, Kisten, Stämme)
             dürfen nur oberhalb der jeweiligen Deckungskante getroffen werden.
             Das große Vordergrundziel schwebt bewusst vor der Deckung. */
          if (!istVor && y > deckungsKante(x) - 3) continue;
          if (istVor && z.t > z.gesamt) continue;
        }
        var b = zielBox(z);
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return z;
      }
    }
    return null;
  }

  function punkteFuer(z, wer) {
    var c = spielerZustand(wer || 0);
    var faktor = 1 + Math.min(2, Math.floor((c.combo || 0) / 4) * 0.25);
    return Math.max(5, Math.round(z.punkte * faktor * (c.multi || 1) * spiel.stufe.punkte));
  }

  function punkteAddieren(wer, betrag) {
    if (!spiel) return;
    if (spiel.p1 && spiel.p2) {
      var p = (Number(wer) === 1) ? spiel.p2 : spiel.p1;
      p.punkte += betrag;
    }
    spiel.punkte += betrag;
  }

  function trefferAddieren(wer) {
    if (!spiel) return;
    if (spiel.p1 && spiel.p2) {
      (Number(wer) === 1 ? spiel.p2 : spiel.p1).treffer += 1;
    }
    spiel.treffer += 1;
  }

  function schussAddieren(wer) {
    if (!spiel) return;
    if (spiel.p1 && spiel.p2) {
      (Number(wer) === 1 ? spiel.p2 : spiel.p1).schuesse += 1;
    }
    spiel.schuesse += 1;
  }

  function fehlschussAddieren(wer) {
    if (!spiel) return;
    if (spiel.p1 && spiel.p2) {
      (Number(wer) === 1 ? spiel.p2 : spiel.p1).fehlschuesse += 1;
    }
    spiel.fehlschuesse += 1;
  }

  function comboQuelle(idx) {
    return (Number(idx) === 1 && spiel && spiel.p2) ? spiel.p2 : spiel;
  }

  function comboErfolg(idx, anzahl) {
    var cq = comboQuelle(idx);
    if (!cq) return;
    cq.combo = (cq.combo || 0) + Math.max(1, anzahl || 1);
    cq.comboTimer = 4.2;
    cq.besteCombo = Math.max(cq.besteCombo || 0, cq.combo);
    cq.trefferBlitz = 0.26;
    if (cq.combo > 0 && cq.combo % 5 === 0 && I.ton) I.ton.spiele("combo", 0.48);
  }

  function comboFehl(idx) {
    var cq = comboQuelle(idx);
    if (!cq) return;
    cq.combo = 0;
    cq.comboTimer = 0;
    cq.fehlBlitz = 0.28;
  }

  /* Trefferprüfung für Flächen- und Strahlwaffen: nur sichtbare Ziele,
     Versteckziele nur oberhalb ihrer Deckungskante. */
  function zielSichtbarFuerFlaeche(z, x, y) {
    if (!z || z.entfernt || z.versteckt || z.hp <= 0 || z.sichtbar === false) return false;
    var istVersteck = z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf";
    if (istVersteck) {
      if (!z.sichtbar) return false;
      var v = versteckFuer(z);
      var kante = v ? v.oben : (z.deckungOben || F.deckungY);
      return y <= kante + 26 * Math.max(0.8, F.skala) && (!v || (x >= v.x - v.breite * 0.62 && x <= v.x + v.breite * 0.62));
    }
    if (z.verhalten === "vordergrund") return z.t <= z.gesamt;
    if (z.verhalten === "ueberraschung") return z.t <= z.gesamt;
    return z.y <= deckungsKante(z.x) + z.hoehe * 0.2 + 8;
  }

  function schiessen(x, y, quelle, wer) {
    if (!spiel || !laeuft || pausiert || beendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!isFinite(x) || !isFinite(y)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (x < 0 || y < 0 || x > F.breite || y > F.hoehe) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    var idx = Number(wer) === 1 ? 1 : 0;
    var ps = spielerZustand(idx);
    if (ps.nachladen) return { ok: true, geschossen: false, grund: "nachladen" };
    if (ps.wechselTimer > 0) return { ok: true, geschossen: false, grund: "wechseln" };
    if (ps.schussCooldown > 0) return { ok: true, geschossen: false, grund: "feuerrate" };
    var w = I.waffen[ps.waffeId];
    if (ps.magazin <= 0) {
      if (I.ton) I.ton.spiele("leer", 0.4);
      starteNachladen(idx);
      return { ok: true, geschossen: false, grund: "leer" };
    }
    ps.magazin--;
    syncMunitionFuer(ps);
    if (ps.waffen[ps.waffeId]) ps.waffen[ps.waffeId].letzterSchuss = Date.now();
    ps.schussCooldown = w.feuerrate / 1000;
    ps.recoil = 1;
    schussAddieren(idx);
    /* Sobald das Magazin leer ist, beginnt das Nachladen sofort – nicht erst
       beim nächsten Abzug. */
    if (ps.magazin <= 0 && (w.reserveUnendlich || ps.reserve > 0)) starteNachladen(idx);
    var ziel = idx === 1 ? zeiger2 : zeiger;
    ziel.x = x;
    ziel.y = y;
    if (!(online.aktiv && online.rolle === "guest")) ziel.imFeld = true;
    if (I.ton && w.sound) I.ton.spiele(w.sound, 0.52);
    var modus = w.modus || "praezision";

    if (modus === "wasser") {
      var wg = spieleWasserstrahl(x, y, w, idx);
      aktualisiereHud();
      return {
        ok: true, geschossen: true, treffer: 0, wasser: true, strahl: true,
        strahlId: wg ? wg.id : "", munition: ps.magazin, reserve: ps.reserve,
        nachladen: ps.nachladen, spieler: idx + 1
      };
    }
    if (modus === "torte") {
      var tg = spieleTorte(x, y, w, idx);
      aktualisiereHud();
      return {
        ok: true, geschossen: true, treffer: 0, torte: true,
        wurfId: tg ? tg.id : "", munition: ps.magazin, reserve: ps.reserve,
        nachladen: ps.nachladen, spieler: idx + 1
      };
    }

    var mund = mundPunkt(x, y);
    var treffer = {};
    var trefferAnzahl = 0;
    var trefferListe = [];

    if (modus === "garbe") {
      /* Konfettikanone: sieben bunte Geschosse im breiten Fächer. Jedes
         Geschoss fliegt vom Waffenmund in seine eigene Richtung; Treffer auf
         dasselbe Ziel werden je Schuss einmal zusammengefasst. */
      var nP = Math.max(1, w.schuesse || 1);
      var streuung = (w.streuung || 0) * Math.max(0.62, F.skala || 1);
      var pelletPunkte = [];
      for (var n = 0; n < nP; n++) {
        var pc = kugelPunkt(x, y, streuung, n, nP);
        pelletPunkte.push(pc);
        var ddx = pc.x - mund.x, ddy = pc.y - mund.y;
        var ddl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        ddx /= ddl; ddy /= ddl;
        for (var cp = 0; cp < 2; cp++) {
          if (spiel.partikel.length >= 220) break;
          var winkel = Math.atan2(ddy, ddx) + (Math.random() - 0.5) * 0.34;
          var tempoC = 330 + Math.random() * 290;
          spiel.partikel.push({
            src: I.effekte.konfetti || I.effekte.sparkle, x: mund.x, y: mund.y,
            vx: Math.cos(winkel) * tempoC, vy: Math.sin(winkel) * tempoC - 24,
            schwerkraft: 280, leben: 0.34 + Math.random() * 0.2, max: 0.54,
            groesse: (8 + Math.random() * 10) * (0.8 + F.skala * 0.3),
            dreh: Math.random() * 6.283, drehGeschw: (Math.random() - 0.5) * 14
          });
        }
        var zk = zielGetroffen(pc.x, pc.y);
        if (zk) {
          if (!treffer[zk.id]) {
            treffer[zk.id] = { z: zk, n: 0, x: pc.x, y: pc.y };
            trefferListe.push(treffer[zk.id]);
            trefferAnzahl++;
          }
          treffer[zk.id].n++;
        }
      }
      pelletPunkte.forEach(function (pk, nr) {
        spiel.spuren.push({
          x1: mund.x, y1: mund.y, x2: pk.x, y2: pk.y,
          leben: 0.1 + (nr / Math.max(1, nP)) * 0.04, max: 0.14,
          farbe: w.farbe || "#ff8fb8", breite: 2
        });
      });
      spiel.ringe.push({ x: mund.x, y: mund.y, t: 0, dauer: 0.22, farbe: w.farbe || "#ff8fb8", groesse: 30 });
      trefferListe.forEach(function (tl) {
        var schaden = w.schaden * tl.n;
        trefferZiel(tl.z, schaden, tl.x, tl.y, trefferAnzahl > 1, idx);
        spiel.gagSpritzer.push({
          art: "konfetti", x: tl.z.x, y: tl.z.y, zielId: tl.z.id, idx: idx, t: 0,
          dauer: 0.72, farbe: w.farbe, phase: Math.random() * 6.28
        });
        if (spiel.gagSpritzer.length > 16) spiel.gagSpritzer.shift();
      });
      if (trefferAnzahl > 0) {
        comboErfolg(idx, trefferAnzahl);
        if (I.ton) I.ton.spiele("konfettiTreffer", 0.34);
      } else {
        comboFehl(idx);
        fehlschussAddieren(idx);
        spiel.marker.push({ x: x, y: y, t: 0, dauer: 0.34, art: "fehl", farbe: "#e6dfcf", spieler: idx, gross: false });
        spiel.ringe.push({ x: x, y: y, t: 0, dauer: 0.24, farbe: "rgba(220,215,200,.6)", groesse: 18 });
        partikelStoss(x, y, "rauch", 3, 0.3, 0.55);
      }
      aktualisiereHud();
      return {
        ok: true, geschossen: true, treffer: trefferAnzahl, konfetti: true,
        munition: ps.magazin, reserve: ps.reserve, nachladen: ps.nachladen, spieler: idx + 1
      };
    }

    /* Pistole: ein präziser Schuss mitten ins Fadenkreuz. */
    var p = kugelPunkt(x, y, 0, 0, 1);
    var zh = zielGetroffen(p.x, p.y);
    if (zh) {
      treffer[zh.id] = true;
      trefferAnzahl = 1;
      trefferZiel(zh, w.schaden, p.x, p.y, false, idx);
    }
    spiel.spuren.push({ x1: mund.x, y1: mund.y, x2: x, y2: y, leben: 0.12, max: 0.12, farbe: w.farbe, breite: 3 });
    if (trefferAnzahl > 0) {
      comboErfolg(idx, 1);
      if (I.ton) I.ton.spiele("treffer", 0.35);
    } else {
      comboFehl(idx);
      fehlschussAddieren(idx);
      spiel.marker.push({ x: x, y: y, t: 0, dauer: 0.34, art: "fehl", farbe: "#e6dfcf", spieler: idx, gross: false });
      spiel.ringe.push({ x: x, y: y, t: 0, dauer: 0.24, farbe: "rgba(220,215,200,.6)", groesse: 18 });
      partikelStoss(x, y, "rauch", 3, 0.3, 0.55);
    }
    aktualisiereHud();
    return { ok: true, geschossen: true, treffer: trefferAnzahl, munition: ps.magazin, nachladen: ps.nachladen, spieler: idx + 1 };
  }

  function starteAbgang(z) {
    if (!spiel || !z) return;
    var frames = z.typ.dateien || [];
    var bild = frames.length ? I.lader.bild(frames[0]) : null;
    spiel.abgaenge.push({
      bild: bild,
      x: z.x,
      y: z.y,
      breite: z.breite,
      hoehe: z.hoehe,
      vx: (z.vx || (Math.random() - 0.5) * 140) * 0.45,
      vy: -70 - Math.random() * 70,
      dreh: 0,
      drehGeschw: (Math.random() - 0.5) * 7,
      t: 0,
      dauer: z.boss ? 0.7 : (z.verhalten === "vordergrund" ? 0.6 : 0.46),
      farbe: spiel.welt.farben.akzent,
      gold: Boolean(z.gold),
      boss: Boolean(z.boss),
      vorne: z.verhalten === "vordergrund"
    });
  }

  function trefferZiel(z, schaden, x, y, kette, wer, extra) {
    if (!spiel || z.entfernt) return;
    var idx = Number(wer) === 1 ? 1 : 0;
    var ps = spielerZustand(idx);
    z.hp -= schaden;
    z.blinken = 0.18;
    z.wackeln = 0.26;
    if (extra && extra.spezial) {
      spiel.gagTreffer = (spiel.gagTreffer || 0) + 1;
      if (z.boss && spiel.bossKampf) spiel.bossKampf.gagTreffer = (spiel.bossKampf.gagTreffer || 0) + 1;
    }
    if (z.boss) {
      /* Der Boss wird nur leicht angeschubst und zeigt jeden Treffer
         sichtbar; je nach Bossart wechselt er nach der Hälfte oder bei
         zwei Dritteln und einem Drittel die Phase. */
      z.kbX = -(z.richtung || 1) * 55 + (extra && extra.kbX ? extra.kbX : 0);
      z.kbY = -22 + (extra && extra.kbY ? extra.kbY : 0);
      var bk = spiel.bossKampf;
      bk.treffer = (bk.treffer || 0) + 1;
      bk.hp = Math.max(0, z.hp);
      bk.trefferFlash = 0.28;
      if (z.hp > 0) {
        var anteilBoss = z.hp / Math.max(1, z.maxHp);
        var maxPh = Math.max(1, Number(bk.maxPhase) || 3);
        var neuePhase = anteilBoss > 0.66 ? 1 : (anteilBoss > 0.33 ? 2 : 3);
        if (maxPh === 1) neuePhase = 1;
        else if (maxPh === 2) neuePhase = anteilBoss > 0.5 ? 1 : 2;
        if (neuePhase > bk.phase) {
          bk.phase = neuePhase;
          bk.phaseFlash = 0.5;
          bk.angriffTimer = Math.min(bk.angriffTimer, 1.1);
          bk.teleTimer = 0.6;
          bk.angriff = "";
          bk.angriffAktiv = 0;
          spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.75, farbe: neuePhase === 2 ? "#ffb347" : "#ff8a9c", groesse: z.breite * 0.82 });
          partikelStoss(z.x, z.y, "konfetti", 16, 1, 1.2);
          spiel.texte.push({ x: z.x, y: Math.max(40, z.y - z.hoehe * 0.56), text: neuePhase === 2 ? "PHASE 2 · WÜTEND!" : "PHASE 3 · FINALE!", leben: 1.3, max: 1.3, farbe: neuePhase === 2 ? "#ffb347" : "#ff8a9c", groesse: 20 });
          if (I.ton) I.ton.spiele("boss", 0.45);
        }
      }
    } else if (z.verhalten === "flug") {
      if (extra && typeof extra.kbX === "number") {
        z.kbX = (z.kbX || 0) + extra.kbX;
        z.kbY = (z.kbY || 0) + (extra.kbY || -18);
      } else {
        z.kbX = (z.vx ? -Math.sign(z.vx) : 0) * 150;
        z.kbY = -55;
      }
    }
    ps.trefferBlitz = 0.26;
    trefferAddieren(idx);
    var istGold = z.bonus === "gold" || z.gold;
    var istBesonders = z.ueberraschung || z.verhalten === "vordergrund";
    var farbe = istGold ? "#ffe58a" : (istBesonders ? "#fff0a8" : spiel.welt.farben.akzent);
    spiel.ringe.push({
      x: x, y: y, t: 0, dauer: z.boss || z.verhalten === "vordergrund" ? 0.4 : 0.34,
      farbe: farbe, groesse: z.boss ? 70 : (z.verhalten === "vordergrund" ? 64 : (kette ? 42 : 34))
    });
    spiel.marker.push({
      x: x, y: y, t: 0, dauer: z.boss || z.verhalten === "vordergrund" ? 0.36 : 0.28,
      art: "treffer", farbe: farbe, spieler: idx, gross: Boolean(z.boss || z.verhalten === "vordergrund")
    });
    var punkteJetzt = punkteFuer(z, idx);
    var eigenerTreffer = !z.bonus && spiel.welt.effektTreffer ? spiel.welt.effektTreffer : null;
    partikelStoss(x, y, istGold ? "konfetti" : "sparkle", istGold ? 10 : 4, 1, 0.9, eigenerTreffer);
    if (z.bonus === "munition") {
      z.entfernt = true;
      /* Munitionskiste: füllt alle Spezialwaffen auf, die aktuelle Waffe
         bekommt einen Extraschub. */
      var zugabe = munitionAuffuellen(ps, 2, 3);
      if (ps.magazin <= 0 && !ps.nachladen && ps.reserve > 0) starteNachladen(idx);
      punkteAddieren(idx, punkteJetzt);
      if (I.ton) I.ton.spiele("kiste", 0.5);
      spiel.texte.push({ x: x, y: y - 10, text: "+" + punkteJetzt, leben: 0.8, max: 0.8, farbe: "#ffe8a0", groesse: 14 });
      spiel.texte.push({ x: z.x, y: Math.max(24, z.y - 34), text: zugabe > 0 ? "MUNITION +" + zugabe : "MUNITION VOLL", leben: 1.15, max: 1.15, farbe: "#ffe8a0", groesse: 17 });
      partikelStoss(z.x, z.y, "konfetti", 8, 1, 1);
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      aktualisiereHud();
      return;
    }
    if (z.bonus === "multiplikator") {
      z.entfernt = true;
      ps.multi = Math.min(5, (ps.multi || 1) + 1);
      ps.multiTimer = 9;
      punkteAddieren(idx, punkteJetzt);
      if (I.ton) I.ton.spiele("bonusTreffer", 0.55);
      spiel.texte.push({ x: x, y: y - 10, text: "+" + punkteJetzt, leben: 0.8, max: 0.8, farbe: "#ffd66e", groesse: 14 });
      spiel.texte.push({ x: z.x, y: Math.max(24, z.y - 34), text: "×" + ps.multi + " MULTIPLIKATOR", leben: 1.2, max: 1.2, farbe: "#ffd66e", groesse: 18 });
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      aktualisiereHud();
      return;
    }
    if (z.hp <= 0) {
      z.entfernt = true;
      if (!z.boss) starteAbgang(z);
      punkteAddieren(idx, punkteJetzt);
      spiel.texte.push({
        x: x, y: Math.max(22, y - 12), text: "+" + punkteJetzt, leben: 0.9, max: 0.9, farbe: farbe,
        groesse: z.verhalten === "vordergrund" ? 20 : (istGold || z.boss ? 17 : 15)
      });
      if (z.ueberraschung) {
        spiel.texte.push({ x: z.x, y: Math.max(24, z.y - 46), text: "ÜBERRASCHUNG!", leben: 1.1, max: 1.1, farbe: "#fff0a8", groesse: 17 });
      }
      if (z.verhalten === "vordergrund") {
        spiel.texte.push({ x: z.x, y: Math.max(24, z.y - 46), text: "VOLLTREFFER!", leben: 1.0, max: 1.0, farbe: "#fff0a8", groesse: 17 });
        partikelStoss(z.x, z.y, "konfetti", 14, 1, 1.15);
      }
      if (z.boss) {
        starteBossAbgang(z, idx);
        var bkBonus = spiel.bossKampf.bonus || 0;
        punkteAddieren(idx, bkBonus);
        if (I.ton) I.ton.spiele("bonusTreffer", 0.8);
        spiel.texte.push({ x: z.x, y: Math.max(56, z.y - z.hoehe * 0.56), text: "BOSS BESIEGT! +" + bkBonus, leben: 2.1, max: 2.1, farbe: "#ffe8a0", groesse: 23 });
        spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.9, farbe: "#ffe8a0", groesse: z.breite * 0.9 });
        partikelStoss(z.x, z.y, "konfetti", 32, 1.2, 1.5);
      } else if (z.gold) {
        punkteAddieren(idx, 75);
        if (I.ton) I.ton.spiele("bonusTreffer", 0.6);
        spiel.texte.push({ x: z.x, y: Math.max(24, z.y - 24), text: spiel.welt.bonusText, leben: 1.5, max: 1.5, farbe: "#ffe8a0", groesse: 20 });
        partikelStoss(z.x, z.y, "konfetti", 16, 1, 1.2);
      } else if (z.verhalten !== "vordergrund") {
        partikelStoss(z.x, z.y, z.bewegung === "laufen" ? "rauch" : "feder", 8, 1, 0.9);
        spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.42, farbe: spiel.welt.farben.akzent, groesse: 48 });
      }
      if (z.bonus !== "gold" && (!z.typ || !z.typ.bonus) && !z.boss) {
        spiel.fortschritt += 1;
      }
      spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
      pruefeModus();
    } else {
      var teil = Math.max(2, Math.round(punkteJetzt * 0.18));
      punkteAddieren(idx, teil);
      spiel.texte.push({ x: x, y: Math.max(20, y - 10), text: "+" + teil, leben: 0.6, max: 0.6, farbe: farbe, groesse: 13 });
      if (z.boss) {
        spiel.texte.push({ x: z.x, y: Math.max(22, z.y - 32), text: "TREFFER", leben: 0.55, max: 0.55, farbe: "#fff0b8", groesse: 14 });
      }
      if (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf") {
        /* Ein Treffer schreckt ein hervorschauendes Ziel auf: es bleibt noch
           kurz sichtbar, bevor es sich wieder duckt. */
        var rest = z.auf + z.halt - z.t;
        if (rest < 0.35) {
          z.halt += 0.35 - rest;
          z.gesamt = z.auf + z.halt + z.ab;
        }
      }
    }
    aktualisiereHud();
  }

  function pruefeModus() {
    if (!spiel || beendet) return;
    if (spiel.modusId !== "level") return;
    if (spiel.levelWechsel > 0) return;
    if (spiel.bossKampf.aktiv) return;
    var L = aktuellesLevel();
    if (spiel.fortschritt < spiel.quota) return;
    /* Mit Endgegner beginnt jetzt erst der Bosskampf; das Level endet erst
       nach seinem Sturz. Ohne Endgegner ist das Level sofort geschafft. */
    if (L.boss) return;
    spiel.levelSieg = spiel.level >= MAX_LEVEL;
    spiel.levelWechsel = 2.2;
    if (I.ton) I.ton.spiele("level", 0.45);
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
    zeiger2.unten = false;
    p2Feuer = false;
    if (I.ton) {
      I.ton.stoppeMusik();
      I.ton.spiele("ende", 0.55);
    }
    if (!online.aktiv) speichereRekord();
    if (!online.aktiv && spiel.modusId === "level" && sieg && spiel.levelSieg) {
      auswahl.level = 1;
      speichereAuswahl();
    }
    var detail = {
      grund: sieg ? "gewonnen" : "verloren",
      punkte: Math.round(spiel.punkte),
      level: spiel.level,
      levelName: aktuellesLevel().name,
      levelAnzahl: MAX_LEVEL,
      tick: tick,
      welt: spiel.weltId,
      modus: spiel.modusId,
      stufe: spiel.stufeId,
      waffe: spiel.waffeId,
      treffer: spiel.treffer,
      schuesse: spiel.schuesse,
      besteCombo: spiel.besteCombo,
      zwei: Boolean(spiel.zwei || spiel.online),
      punkteSpieler1: spiel.p1 ? Math.round(spiel.p1.punkte) : null,
      punkteSpieler2: spiel.p2 ? Math.round(spiel.p2.punkte) : null,
      trefferSpieler1: spiel.p1 ? spiel.p1.treffer : null,
      trefferSpieler2: spiel.p2 ? spiel.p2.treffer : null
    };
    I.event("ende", detail);
    if (online.aktiv && online.rolle === "host" && online.status === "spiel") {
      online.phase = "ergebnis";
      online.endeGesendet = true;
      onlineSyncSenden(true);
    }
    aktualisiereHud();
    zeigeErgebnis();
  }

  /* ---------------------------------------------------------------- Ziele */
  function waehleTyp() {
    var namen = Object.keys(spiel.welt.figuren).filter(function (n) {
      var t = spiel.welt.figuren[n];
      return !t.boss;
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

  function waehleBonusTyp() {
    var namen = Object.keys(spiel.welt.figuren).filter(function (n) {
      var t = spiel.welt.figuren[n];
      if (t.boss || !t.bonus) return false;
      return true;
    });
    if (!namen.length) return waehleTyp();
    var summe = 0;
    namen.forEach(function (n) { summe += Math.max(0, spiel.welt.figuren[n].gewicht || 0); });
    var r = Math.random() * summe;
    for (var i = 0; i < namen.length; i++) {
      r -= Math.max(0, spiel.welt.figuren[namen[i]].gewicht || 0);
      if (r <= 0) return namen[i];
    }
    return namen[0];
  }

  function waehleBodenTyp() {
    var namen = Object.keys(spiel.welt.figuren).filter(function (n) {
      var t = spiel.welt.figuren[n];
      return !t.boss && !t.bonus && !t.gold;
    });
    if (!namen.length) return waehleTyp();
    var summe = 0;
    namen.forEach(function (n) { summe += Math.max(0.5, spiel.welt.figuren[n].gewicht || 1); });
    var r = Math.random() * summe;
    for (var i = 0; i < namen.length; i++) {
      r -= Math.max(0.5, spiel.welt.figuren[namen[i]].gewicht || 1);
      if (r <= 0) return namen[i];
    }
    return namen[0];
  }

  function waehleFlugTyp(flugArt) {
    if (flugArt === "normal") {
      if (Math.random() < 0.13) return waehleBonusTyp();
      var basis = spiel.welt.flugFiguren && spiel.welt.flugFiguren.normal;
      if (basis && basis.length) return basis[Math.floor(Math.random() * basis.length)];
      return waehleTyp();
    }
    var liste = spiel.welt.flugFiguren && spiel.welt.flugFiguren[flugArt];
    if (liste && liste.length) return liste[Math.floor(Math.random() * liste.length)];
    return waehleTyp();
  }

  function gemischt(liste) {
    var a = liste.slice();
    for (var n = a.length - 1; n > 0; n--) {
      var j = Math.floor(Math.random() * (n + 1));
      var h = a[n]; a[n] = a[j]; a[j] = h;
    }
    return a;
  }

  function naechstesBodenVerhalten() {
    if (!spiel.verstecke || !spiel.verstecke.length) return null;
    if (!spiel.bodenReihe || !spiel.bodenReihe.length) {
      spiel.bodenReihe = gemischt(["busch", "busch", "deckung", "deckung", "kopf", "kopf"]);
    }
    var kopie = spiel.bodenReihe.slice();
    while (kopie.length) {
      var v = kopie.shift();
      var test = waehleVersteck(v, true);
      if (test) { spiel.bodenReihe = kopie; return v; }
    }
    return null;
  }

  function waehleVerhalten(typ) {
    if (!typ || typ.boss || typ.bonus) return "flug";
    return naechstesBodenVerhalten() || "flug";
  }

  function maxZiele() {
    var flow = spiel.spielfluss || "anfang";
    var max = spiel.stufe.max;
    if (flow === "anfang") max = Math.min(max, 4);
    if (flow === "mitte") max = Math.min(max + 1, 8);
    if (flow === "spaet" || flow === "nachspiel") max += 1;
    if (spiel.modusId === "endlos") max += Math.min(3, Math.floor(spiel.zeit / 40));
    if (spiel.modusId === "level") max += Math.min(2, Math.floor(spiel.level / 6));
    return Math.max(3, Math.min(14, max));
  }

  function naechsteFlugArt(flow) {
    if (!spiel.flugArtReihe || !spiel.flugArtReihe.length) {
      if (flow === "anfang") spiel.flugArtReihe = ["normal", "normal", "normal", "normal"];
      else if (flow === "mitte") spiel.flugArtReihe = gemischt(["normal", "normal", "sturz", "zickzack", "sturz", "zickzack"]);
      else if (!spiel.flugArtSpaetIntro) {
        /* Erstes Spätfenster: fester Aufbau, damit jede neue Flugart sicher
           vorkommt; danach wird frei gemischt. */
        spiel.flugArtSpaetIntro = true;
        spiel.flugArtReihe = ["normal", "sturz", "zickzack", "schwarm", "schnell", "nah"];
      } else spiel.flugArtReihe = gemischt(["normal", "sturz", "zickzack", "normal", "schnell", "schwarm", "zickzack", "sturz", "schnell", "nah"]);
    }
    var art = spiel.flugArtReihe.shift() || "normal";
    var anzahl = spiel.ziele.filter(function (z) { return !z.entfernt; }).length;
    if (flow === "anfang") return "normal";
    if (flow === "mitte" && (art === "schwarm" || art === "schnell" || art === "nah")) art = Math.random() < 0.5 ? "sturz" : "zickzack";
    if (art === "schwarm" && (spiel.zeit - (spiel.letzterSchwarm || -999) < 8 || maxZiele() - anzahl < 4)) {
      spiel.flugArtReihe.push(art);
      art = "normal";
    }
    if (art === "schnell" && spiel.zeit - (spiel.letzterSchnell || -999) < 4.5) {
      spiel.flugArtReihe.push(art);
      art = "zickzack";
    }
    if (art === "nah" && (spiel.zeit - (spiel.letzterNah || -999) < 8 || spiel.ziele.some(function (z) { return !z.entfernt && z.flugArt === "nah"; }))) {
      spiel.flugArtReihe.push(art);
      art = "normal";
    }
    return art;
  }

  function spawnZiel(typName, verhaltenWahl, flugArtWahl, optionen) {
    if (!spiel) return null;
    var opt = optionen || {};
    var verhalten = verhaltenWahl || "flug";
    var flugArt = flugArtWahl || opt.flugArt || "normal";
    var name = typName || (verhalten === "flug" ? waehleFlugTyp(flugArt) : waehleBodenTyp());
    var typ = spiel.welt.figuren[name];
    if (!typ || typ.boss) return null;
    if (typ.bonus) {
      verhalten = "flug";
      if (flugArt === "schwarm" || flugArt === "schnell" || flugArt === "nah" || flugArt === "sturz" || flugArt === "zickzack") flugArt = "normal";
    }
    if (verhalten !== "flug") flugArt = "";
    var stufe = spiel.stufe;
    var inten = spiel.intensitaet || 0;
    var tempoFaktor = stufe.tempo * (1 + (spiel.level - 1) * 0.05) * (1 + inten * 0.14);
    if (spiel.modusId === "endlos") tempoFaktor *= 1 + Math.min(0.55, spiel.zeit / 130);
    if (spiel.modusId === "level") tempoFaktor = tempoFaktor * 0.96 + (aktuellesLevel().tempo || 1) * 0.04;
    var tiefe;
    var fern = false;
    if (typ.bonus) tiefe = 0.85 + Math.random() * 0.28;
    else if (verhalten === "busch" || verhalten === "deckung" || verhalten === "kopf") tiefe = 0.93 + Math.random() * 0.18;
    else if (verhalten === "vordergrund") tiefe = 1.68 + Math.random() * 0.28;
    else if (verhalten === "ueberraschung") tiefe = 0.88 + Math.random() * 0.3;
    else if (flugArt === "schwarm") tiefe = 0.86 + Math.random() * 0.22;
    else if (flugArt === "schnell") tiefe = 1.02 + Math.random() * 0.16;
    else if (flugArt === "nah") tiefe = 1.34 + Math.random() * 0.12;
    else if (flugArt === "sturz") tiefe = 0.88 + Math.random() * 0.22;
    else if (flugArt === "zickzack") tiefe = 0.84 + Math.random() * 0.26;
    else {
      if (!spiel.tiefeReihe || !spiel.tiefeReihe.length) {
        spiel.tiefeReihe = gemischt([0.48, 0.58, 0.7, 0.88, 1.04, 1.18, 1.3]);
      }
      tiefe = spiel.tiefeReihe.shift() + (Math.random() - 0.5) * 0.05;
      tiefe = Math.max(0.46, Math.min(1.36, tiefe));
    }
    if (typeof opt.tiefe === "number") tiefe = opt.tiefe;
    fern = (tiefe < 0.74) && flugArt !== "nah";
    var artGroesse = flugArt === "schwarm" ? 0.58 : (flugArt === "schnell" ? 0.74 : (flugArt === "nah" ? 1.36 : 1));
    if (typeof opt.groesse === "number") artGroesse *= opt.groesse;
    var breite = typ.breite * F.skala * tiefe * artGroesse;
    var hoehe = typ.hoehe * F.skala * tiefe * artGroesse;
    var vonLinks = Math.random() < 0.5;
    var yMin = Math.max(46, hoehe / 2 + 10);
    var yMax = Math.min(F.hoehe * 0.62, F.deckungY - hoehe * 0.32);
    if (yMax < yMin + 36) yMax = yMin + 36;
    var tiefenAnteil = Math.max(0, Math.min(1, (tiefe - 0.5) / 0.8));
    var tempoVar = 0.78 + Math.random() * 0.58;
    var tiefenTempo = 1.32 - tiefenAnteil * 0.28;
    var artTempo = flugArt === "schnell" ? 2.35 : (flugArt === "nah" ? 0.72 : (flugArt === "sturz" ? 1.04 : (flugArt === "zickzack" ? 1.08 : (flugArt === "schwarm" ? 1.12 : 1))));
    var basisTempo = typ.tempo * F.skala * tempoFaktor * tempoVar * tiefenTempo * artTempo;
    var z = {
      id: "z" + (++tick) + "_" + Math.round(Math.random() * 99999),
      typName: name,
      typ: typ,
      verhalten: verhalten,
      flugArt: flugArt || "boden",
      x: vonLinks ? -breite / 2 : F.breite + breite / 2,
      grundY: 0,
      y: 0,
      breite: breite,
      hoehe: hoehe,
      vx: (vonLinks ? 1 : -1) * basisTempo,
      vy: 0,
      t: 0,
      phase: Math.random() * Math.PI * 2,
      seed: Math.random() * 1000,
      richtung: vonLinks ? 1 : -1,
      hp: typ.hp || 1,
      maxHp: typ.hp || 1,
      blinken: 0,
      wackeln: 0,
      kbX: 0,
      kbY: 0,
      entfernt: false,
      gold: Boolean(typ.gold),
      bonus: typ.bonus || null,
      boss: false,
      punkte: typ.punkte || 10,
      wellen: Boolean(typ.wellen),
      bewegung: typ.bewegung || "fliegen",
      tiefe: tiefe,
      tiefenAnteil: tiefenAnteil,
      fern: fern,
      frameMs: 105 + Math.random() * 70,
      bahn: "gerade",
      ueberraschung: false,
      sichtbar: true,
      versteckt: false,
      yMin: yMin,
      yMax: yMax,
      versteckIdx: -1,
      deckungOben: 0,
      zaehlt: !typ.bonus || typ.bonus === "gold",
      schwarmId: opt.schwarmId || "",
      sturzDauer: 0,
      sturzStartY: 0,
      sturzZielY: 0,
      zickTimer: 0,
      zickVy: 0,
      maxFlugZeit: 0,
      bossPhase: 0,
      panzer: Boolean(opt.panzer)
    };
    if (typeof opt.hp === "number" && opt.hp > 0) { z.hp = opt.hp; z.maxHp = opt.hp; }
    if (typeof opt.punkte === "number") z.punkte = opt.punkte;
    if (z.panzer) {
      z.punkte = Math.round((typ.punkte || 10) * 1.8);
      z.frameMs = 155;
      z.zaehlt = true;
    }

    if (verhalten === "busch" || verhalten === "deckung" || verhalten === "kopf") {
      var v = waehleVersteck(verhalten);
      if (!v) {
        verhalten = "flug";
        flugArt = "normal";
        z.verhalten = "flug";
        z.flugArt = "normal";
      } else {
        var wunschBreite = typ.breite * F.skala * tiefe;
        z.breite = Math.min(wunschBreite, v.breite * 0.94);
        z.hoehe = typ.hoehe * F.skala * tiefe * (z.breite / Math.max(1, wunschBreite));
        z.versteckIdx = v.idx;
        z.deckungOben = v.oben;
        z.x = v.x + (Math.random() - 0.5) * v.breite * 0.12;
        z.verdecktY = v.oben + z.hoehe * 0.62;
        var sichtAnteil = verhalten === "busch" ? 0.1 : (verhalten === "deckung" ? 0.06 : 0.03);
        z.sichtY = v.oben - z.hoehe * sichtAnteil;
        var druck = 1 - inten * 0.24;
        if (verhalten === "busch") {
          z.auf = 0.34; z.halt = (0.95 + Math.random() * 0.55) * druck; z.ab = 0.38;
        } else if (verhalten === "deckung") {
          z.auf = 0.18; z.halt = (0.7 + Math.random() * 0.5) * druck; z.ab = 0.22;
        } else {
          z.auf = 0.13; z.halt = (0.48 + Math.random() * 0.35) * druck; z.ab = 0.16;
        }
        z.grundY = z.sichtY;
        z.y = z.verdecktY;
        z.vx = 0;
        z.richtung = Math.random() < 0.5 ? -1 : 1;
        z.bahn = verhalten === "busch" ? "busch" : (verhalten === "deckung" ? "stein" : "kopf");
        z.gesamt = z.auf + z.halt + z.ab;
        z.sichtbar = false;
        z.zaehlt = true;
        partikelStoss(v.x, v.oben, "feder", 3, 0.42, 0.7);
      }
    }
    if (z.verhalten === "vordergrund") {
      /* Große Nahziele bleiben in den Außenzonen, damit sie nicht dauernd
         die Mitte und andere Ziele überlagern. */
      var seiteVor = Math.random() < 0.5;
      var xAnteil = seiteVor ? (0.14 + Math.random() * 0.16) : (0.70 + Math.random() * 0.16);
      z.x = Math.max(z.breite / 2 + 8, Math.min(F.breite - z.breite / 2 - 8, F.breite * xAnteil));
      z.y = F.hoehe * (0.24 + Math.random() * 0.16);
      z.grundY = z.y;
      z.sichtY = z.y;
      z.verdecktY = z.y;
      z.auf = 0.11; z.halt = 0.72 + Math.random() * 0.32; z.ab = 0.18;
      z.gesamt = z.auf + z.halt + z.ab;
      z.vx = 0;
      z.richtung = Math.random() < 0.5 ? -1 : 1;
      z.bahn = "vordergrund";
      z.bewegung = "schweben";
      z.punkte = Math.round((typ.punkte || 10) * 2.4);
      z.zaehlt = true;
      spiel.letzterVordergrund = spiel.zeit;
      spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.5, farbe: "#fff0a8", groesse: z.breite * 0.62 });
      spiel.texte.push({ x: z.x, y: Math.max(24, z.y - z.hoehe * 0.58), text: "NAHES ZIEL!", leben: 0.85, max: 0.85, farbe: "#fff0a8", groesse: 15 });
      partikelStoss(z.x, z.y, "sparkle", 8, 0.8, 0.9);
    } else if (z.verhalten === "ueberraschung") {
      z.x = z.breite / 2 + 20 + Math.random() * Math.max(20, F.breite - z.breite - 40);
      z.y = yMin + (yMax - yMin) * (0.15 + Math.random() * 0.55);
      z.grundY = z.y;
      z.sichtY = z.y;
      z.verdecktY = z.y;
      z.auf = 0.1; z.halt = 0.8 + Math.random() * 0.35; z.ab = 0.18;
      z.gesamt = z.auf + z.halt + z.ab;
      z.vx = 0;
      z.richtung = Math.random() < 0.5 ? -1 : 1;
      z.bahn = "ueberraschung";
      z.ueberraschung = true;
      z.punkte = Math.round((typ.punkte || 10) * 2.2);
      z.zaehlt = true;
      spiel.letzteUeberraschung = spiel.zeit;
      spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.45, farbe: "#fff0a8", groesse: z.breite * 0.7 });
      partikelStoss(z.x, z.y, "sparkle", 5, 0.7, 0.8);
    } else if (z.verhalten === "flug") {
      var laufend = typ.bewegung === "laufen" || typ.bewegung === "huepfen";
      var yMitte;
      if (flugArt === "schnell") yMitte = yMin + (yMax - yMin) * (0.08 + Math.random() * 0.34);
      else if (flugArt === "nah") yMitte = Math.max(yMin, Math.min(yMax - hoehe * 0.12, F.deckungY - hoehe * 0.52));
      else if (flugArt === "zickzack") yMitte = yMin + (yMax - yMin) * (0.30 + Math.random() * 0.34);
      else if (flugArt === "sturz") yMitte = yMin + (yMax - yMin) * (0.32 + Math.random() * 0.28);
      else if (flugArt === "schwarm") yMitte = yMin + (yMax - yMin) * (0.24 + Math.random() * 0.30);
      else if (fern) yMitte = yMin + (yMax - yMin) * (0.06 + Math.random() * 0.26);
      else yMitte = yMin + (yMax - yMin) * (0.12 + tiefenAnteil * 0.66 + (Math.random() - 0.5) * 0.22);
      var grundY = laufend && flugArt === "normal"
        ? yMin + (yMax - yMin) * (0.35 + tiefenAnteil * 0.55)
        : yMitte;
      grundY = Math.max(yMin, Math.min(yMax, grundY));
      z.grundY = grundY;
      z.y = grundY;
      z.amp = (typ.wellen ? 34 + Math.random() * 34 : 8 + Math.random() * 10) * F.skala * (0.75 + tiefenAnteil * 0.35);
      z.freq = 1.25 + Math.random() * 1.3;
      z.bogenAmp = (30 + Math.random() * 55) * F.skala;
      if (flugArt === "sturz") {
        var vonLinksS = Math.random() < 0.5;
        z.sturzDauer = 0.95 + Math.random() * 0.35;
        z.sturzStartY = -hoehe * 0.55;
        z.sturzZielY = Math.max(yMin + 10, Math.min(F.deckungY - hoehe - 16, F.hoehe * (0.30 + Math.random() * 0.22)));
        if (z.sturzZielY < yMin + 10) z.sturzZielY = yMin + 10;
        z.x = vonLinksS ? F.breite * (0.10 + Math.random() * 0.24) : F.breite * (0.90 - Math.random() * 0.24);
        z.vx = (vonLinksS ? 1 : -1) * Math.abs(z.vx);
        z.grundY = z.sturzZielY;
        z.y = z.sturzStartY;
        z.bahn = "sturzflug";
        z.amp = 10 * F.skala;
      } else if (flugArt === "zickzack") {
        z.bahn = "zickzack";
        z.zickTimer = 0.32 + Math.random() * 0.28;
        z.zickVy = (Math.random() < 0.5 ? -1 : 1) * (100 + Math.random() * 80) * F.skala * tempoFaktor * Math.max(0.65, tiefe);
        z.maxFlugZeit = 9;
        z.amp = 12 * F.skala;
      } else if (flugArt === "schnell") {
        z.bahn = "schnell";
        z.maxFlugZeit = 5;
        z.amp = 7 * F.skala;
      } else if (flugArt === "nah") {
        z.bahn = "nah";
        z.amp = (16 + Math.random() * 16) * F.skala;
        z.maxFlugZeit = 13;
      } else if (flugArt === "schwarm") {
        z.bahn = "schwarm";
        z.amp = (10 + Math.random() * 12) * F.skala;
        z.freq = 1.8 + Math.random() * 1.1;
      } else if (typ.bewegung === "fliegen") {
        if (!spiel.bahnReihe || !spiel.bahnReihe.length) {
          spiel.bahnReihe = gemischt(["welle", "welle", "gerade", "bogen", "diagonal"]);
        }
        z.bahn = spiel.bahnReihe.shift() || "welle";
        if (fern && z.bahn === "welle") z.bahn = Math.random() < 0.5 ? "bogen" : "gerade";
        if (z.bahn === "diagonal") {
          z.steig = (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 52) * F.skala;
          z.grundY = z.steig < 0 ? yMax : yMin;
          z.y = z.grundY;
        }
      }
      if (typeof opt.x === "number") z.x = opt.x;
      if (typeof opt.y === "number") { z.y = opt.y; z.grundY = opt.y; }
      if (typeof opt.vx === "number") z.vx = opt.vx;
      if (fern && !typ.bonus) z.punkte = Math.round((typ.punkte || 10) * 1.3);
    }
    spiel.ziele.push(z);
    return z;
  }

  function spawnFlugStaffel(flow) {
    var art = naechsteFlugArt(flow);
    if (art === "schwarm") {
      if (spawnSchwarm(flow)) { spiel.letzterSchwarm = spiel.zeit; return true; }
      art = "normal";
    }
    if (art === "schnell") spiel.letzterSchnell = spiel.zeit;
    if (art === "nah") spiel.letzterNah = spiel.zeit;
    return Boolean(spawnZiel(null, "flug", art));
  }

  function spawnSchwarm(flow) {
    if (!spiel) return false;
    var platz = maxZiele() - spiel.ziele.length;
    var anzahl = Math.min(platz, 3 + Math.floor(Math.random() * 3));
    if (anzahl < 2) return false;
    var typName = waehleFlugTyp("schwarm");
    var typ = spiel.welt.figuren[typName];
    if (!typ) return false;
    var vonLinks = Math.random() < 0.5;
    var dir = vonLinks ? 1 : -1;
    var schwarmId = "s" + (++tick) + "_" + Math.round(Math.random() * 9999);
    var basisY = F.hoehe * (0.22 + Math.random() * 0.20);
    var basisTempo = typ.tempo * F.skala * spiel.stufe.tempo * (1 + (spiel.level - 1) * 0.05) * (1 + (spiel.intensitaet || 0) * 0.14) * 1.12;
    if (spiel.modusId === "endlos") basisTempo *= 1 + Math.min(0.55, spiel.zeit / 130);
    basisTempo *= 0.86 + Math.random() * 0.18;
    for (var i = 0; i < anzahl; i++) {
      var reihe = Math.ceil(i / 2);
      var seite = i === 0 ? 0 : (i % 2 ? -1 : 1) * reihe;
      var klein = typ.breite * F.skala * 0.58;
      var offset = dir * -i * klein * 0.82;
      var x0 = (vonLinks ? -klein * 0.7 : F.breite + klein * 0.7) + offset;
      var y0 = Math.max(50, Math.min(F.deckungY - typ.hoehe * 0.5, basisY + seite * typ.hoehe * F.skala * 0.42));
      spawnZiel(typName, "flug", "schwarm", {
        x: x0, y: y0, vx: dir * basisTempo * (0.94 + Math.random() * 0.12),
        schwarmId: schwarmId, groesse: 0.96 + Math.random() * 0.1, tiefe: 0.92 + Math.random() * 0.14
      });
    }
    spiel.texte.push({ x: F.breite * 0.5, y: Math.max(60, basisY - 52), text: "SCHWARM!", leben: 0.9, max: 0.9, farbe: "#ffe08a", groesse: 16 });
    return true;
  }

  function spawnBodenZiel(flow) {
    if (!spiel) return false;
    var aktiveBoden = spiel.ziele.filter(function (z) {
      return !z.entfernt && (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf");
    }).length;
    var maxBoden = flow === "anfang" ? 1 : 2;
    if (aktiveBoden >= maxBoden) return false;
    var v = naechstesBodenVerhalten();
    if (!v) return false;
    return Boolean(spawnZiel(null, v));
  }

  function pruefeBossEinmaligkeit() {
    if (!spiel) return 0;
    var bossZiele = spiel.ziele.filter(function (z) { return z && z.boss; });
    if (bossZiele.length <= 1) return bossZiele.length;
    var k = spiel.bossKampf;
    var behalten = null;
    if (k && k.id) behalten = bossZiele.filter(function (z) { return z.id === k.id; })[0] || null;
    if (!behalten) behalten = bossZiele[0];
    spiel.ziele = spiel.ziele.filter(function (z) { return !z.boss || z === behalten; });
    return 1;
  }

  function bossSchwelle() {
    if (spiel.modusId === "zeit60") return 34;
    if (spiel.modusId === "zeit90") return 56;
    if (spiel.modusId === "endlos") return ENDLOS_BOSS_START;
    return Infinity;
  }

  function spielflussBerechnen() {
    var k = spiel.bossKampf;
    if (k.aktiv) return "boss";
    if (spiel.modusId === "level") {
      var L = aktuellesLevel();
      if (k.endbossLevel === spiel.level && k.besiegt) return "nachspiel";
      if (L.boss && spiel.fortschritt >= spiel.quota) return "boss";
      var iL = spiel.intensitaet || 0;
      if (spiel.levelZeit < 6 && iL < 0.22) return "anfang";
      if (spiel.levelZeit >= 16 || spiel.fortschritt >= spiel.quota * 0.62) return "spaet";
      return "mitte";
    }
    if (spiel.modusId === "endlos") {
      if (k.runde > 0 && k.besiegt && spiel.zeit - spiel.letzterBoss < 4.5) return "nachspiel";
      if (spiel.zeit >= bossSchwelle() && (k.runde === 0 || spiel.zeit - spiel.letzterBoss >= ENDLOS_BOSS_ABSTAND)) return "boss";
      var iE = spiel.intensitaet || 0;
      if (spiel.zeit < 8 && iE < 0.22) return "anfang";
      return (iE >= 0.52 || spiel.zeit % 40 >= 24) ? "spaet" : "mitte";
    }
    if (k.runde > 0) return "nachspiel";
    if (spiel.zeit >= bossSchwelle()) return "boss";
    var inten = spiel.intensitaet || 0;
    if (spiel.zeit < 8 && inten < 0.22) return "anfang";
    if (spiel.zeit >= bossSchwelle() * 0.62 || inten >= 0.52) return "spaet";
    return "mitte";
  }

  function pruefeBossStart() {
    if (!spiel || spiel.bossKampf.aktiv || spiel.levelWechsel > 0) return;
    var k = spiel.bossKampf;
    var art = null;
    var opts = null;
    if (spiel.modusId === "level") {
      var L = aktuellesLevel();
      if (spiel.endbossErledigt) return;
      if (spiel.ziele.some(function (z) { return z && z.boss; })) return;
      if (L.boss && k.endbossLevel !== spiel.level && spiel.fortschritt >= spiel.quota) {
        art = L.boss.archetyp;
        opts = { zwischenboss: false, hp: L.boss.hp };
      } else if (L.zwischenboss && !spiel.zwischenbossErledigt && k.zwischenLevel !== spiel.level &&
                 spiel.fortschritt >= Math.max(2, Math.round(spiel.quota * (L.zwischenboss.at || 0.5)))) {
        art = L.zwischenboss.archetyp;
        opts = { zwischenboss: true, hp: L.zwischenboss.hp };
      }
      if (opts && !spiel.zwischenbossAngekuendigt && opts.zwischenboss) {
        spiel.zwischenbossAngekuendigt = true;
        spiel.texte.push({ x: F.breite / 2, y: F.hoehe * 0.24, text: "ZWISCHENBOSS! " + bossName(art).toUpperCase() + " KOMMT!", leben: 1.2, max: 1.2, farbe: "#ffcf6e", groesse: 18 });
      }
    } else if (spiel.modusId === "endlos") {
      if (spiel.zeit >= ENDLOS_BOSS_START && (k.runde === 0 || spiel.zeit - spiel.letzterBoss >= ENDLOS_BOSS_ABSTAND)) {
        art = ENDLOS_BOSS_REIHE[k.runde % ENDLOS_BOSS_REIHE.length];
        opts = {};
      }
    } else {
      if (k.runde === 0 && spiel.zeit >= bossSchwelle()) {
        art = ENDLOS_BOSS_REIHE[0];
        opts = {};
      }
    }
    if (art && opts) starteBossKampf(art, opts);
  }

  function starteBossKampf(art, opts) {
    if (!spiel) return false;
    opts = opts || {};
    var k = spiel.bossKampf;
    var typ = spiel.welt.figuren.boss;
    if (!typ || k.aktiv) return false;
    var archKey = art || ENDLOS_BOSS_REIHE[k.runde % ENDLOS_BOSS_REIHE.length];
    var arch = BOSS_ARTEN[archKey] || bossArt("waechter");
    var zwischen = Boolean(opts.zwischenboss);
    pruefeBossEinmaligkeit();
    if (spiel.ziele.some(function (z) { return z && z.boss; })) return false;
    var rundeNr = k.runde + 1;
    var maxHp;
    if (spiel.modusId === "level") maxHp = Math.max(5, Number(opts.hp) || arch.hp || 12);
    else if (spiel.modusId === "endlos") maxHp = Math.round((arch.hp || 12) * (1 + (rundeNr - 1) * 0.22) * (spiel.stufe.tempo || 1));
    else maxHp = Math.round((arch.hp || 12) * 0.8);
    k.aktiv = true;
    k.runde = rundeNr;
    k.art = archKey;
    k.archetyp = arch;
    k.zwischenboss = zwischen;
    k.endboss = Boolean(spiel.modusId === "level" && !zwischen);
    k.titel = zwischen ? "Zwischenboss" : (k.endboss ? "Endboss" : "Boss");
    k.name = bossName(archKey);
    k.groesse = (arch.groesse || 0.8) * (zwischen ? 0.94 : 1.12);
    k.bewegung = arch.bewegung || 1;
    k.tele = arch.tele || 7;
    k.teleDauer = arch.teleDauer || 0.8;
    k.angriffBasis = arch.angriffBasis || 4;
    k.eier = arch.eier || [2, 3, 4];
    k.eierBreite = arch.eierBreite || 1;
    k.eierTempo = arch.eierTempo || 1;
    k.sturzChance = arch.sturzChance || 0;
    k.maxPhase = zwischen ? 2 : (arch.phasen || 3);
    k.bonusBasis = arch.bonus || 300;
    k.punkteBasis = arch.punkte || 300;
    k.id = "boss_" + rundeNr + "_" + (++tick);
    if (spiel.modusId === "level") {
      if (zwischen) k.zwischenLevel = spiel.level;
      else { k.endbossLevel = spiel.level; k.levelNr = spiel.level; }
    }
    k.maxHp = maxHp;
    k.hp = maxHp;
    k.phase = 1;
    k.zustand = "warnung";
    k.warnung = 2.0;
    k.angriff = "";
    k.angriffTimer = 2.6;
    k.angriffAktiv = 0;
    k.angriffe = 0;
    k.angriffsZaehler = 0;
    k.stirnTimer = 0;
    k.teleTimer = k.tele;
    k.teleportAnzahl = 0;
    k.treffer = 0;
    k.gagTreffer = 0;
    k.besiegt = false;
    k.bonus = 0;
    k.sieger = 0;
    k.trefferFlash = 0;
    k.phaseFlash = 0;
    k.versteckt = false;
    spiel.bossAktiv = true;
    spiel.bossWarnung = k.warnung;
    spiel.spawnQueue = 0;
    spiel.spawnAuftraege = [];
    spiel.bossAngriffe = [];
    spiel.bossAbgang = null;
    if (I.ton) I.ton.spiele("boss", 0.55);
    spiel.texte.push({
      x: F.breite / 2, y: F.hoehe * 0.2,
      text: (zwischen ? "ZWISCHENBOSS " : (k.endboss ? "ENDBOSS " : "BOSS ")) + k.name.toUpperCase() + " NAHT!",
      leben: 1.4, max: 1.4, farbe: zwischen ? "#ffcf6e" : "#ffe08a", groesse: 19
    });
    return true;
  }

  function erzeugeBossZiel() {
    if (!spiel) return null;
    var k = spiel.bossKampf;
    var typ = spiel.welt.figuren.boss;
    if (!typ) return null;
    /* Harte Einzelinstanz: vorhandene Bossziele fliegen raus, bevor genau
       dieses eine Bossziel entsteht. */
    spiel.ziele = spiel.ziele.filter(function (q) { return !q.boss; });
    var faktor = k.groesse || 1.1;
    var breite = typ.breite * F.skala * faktor;
    var hoehe = typ.hoehe * F.skala * faktor;
    var cx = F.breite * 0.5;
    var cy = F.hoehe * 0.28;
    var z = {
      id: k.id || ("boss_" + k.runde + "_" + (++tick)),
      typName: "boss", typ: typ, verhalten: "flug", flugArt: "boss",
      x: cx, y: cy, grundY: cy, sichtY: cy, verdecktY: cy,
      breite: breite, hoehe: hoehe, vx: 0, vy: 0, t: 0, bossT: 0,
      phase: Math.random() * Math.PI * 2, seed: Math.random() * 1000,
      richtung: 1, hp: k.hp, maxHp: k.maxHp, blinken: 0.35, wackeln: 0,
      kbX: 0, kbY: 0, entfernt: false, gold: false, bonus: null, boss: true,
      punkte: k.punkteBasis || typ.punkte || 500, wellen: true, bewegung: "fliegen",
      tiefe: 1.08, tiefenAnteil: 0.95, fern: false, frameMs: 135,
      bahn: "boss", ueberraschung: false, sichtbar: true, versteckt: false,
      yMin: Math.max(60, hoehe / 2 + 30), yMax: Math.min(F.deckungY - hoehe * 0.48, F.hoehe * 0.62),
      versteckIdx: -1, deckungOben: 0, zaehlt: true, bossPhase: 1
    };
    if (z.yMax < z.yMin + 20) z.yMax = z.yMin + 20;
    spiel.ziele.push(z);
    k.id = z.id;
    k.zustand = "kampf";
    k.warnung = 0;
    spiel.bossWarnung = 0;
    spiel.bossAktiv = true;
    pruefeBossEinmaligkeit();
    spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.7, farbe: "#ffe08a", groesse: z.breite * 0.65 });
    spiel.texte.push({ x: z.x, y: Math.max(46, z.y - z.hoehe * 0.55), text: k.name.toUpperCase(), leben: 1.1, max: 1.1, farbe: "#fff0b8", groesse: 18 });
    partikelStoss(z.x, z.y, "konfetti", 14, 1, 1.15);
    return z;
  }

  function starteBossAngriff(z, k) {
    var stil = spiel.weltId;
    var maxPh = Math.max(1, k.maxPhase || 3);
    var phase = Math.max(1, Math.min(maxPh, k.phase || 1));
    k.angriffsZaehler = (k.angriffsZaehler || 0) + 1;
    var tempoF = k.eierTempo || 1;
    var basisTakt = k.angriffBasis || 4;
    if ((k.sturzChance || 0) > 0 && phase >= (maxPh > 2 ? 2 : 1) && Math.random() < (k.sturzChance || 0) * (phase >= maxPh ? 1 : 0.8)) {
      k.angriff = "sturzflug";
      k.angriffDauer = phase >= maxPh ? 0.95 : 1.25;
      k.angriffAktiv = k.angriffDauer;
      k.angriffTimer = basisTakt * (phase >= maxPh ? 0.85 : 1.1);
      k.angriffe += 1;
      spiel.texte.push({ x: z.x, y: Math.max(34, z.y - z.hoehe * 0.48), text: phase >= maxPh ? "STURZFLUG!" : "ACHTUNG, STURZ!", leben: 0.7, max: 0.7, farbe: "#ffcf6e", groesse: 15 });
      if (I.ton) I.ton.spiele("boss", 0.32);
      return;
    }
    var idx = Math.min(2, phase - 1);
    var anzahl = Math.max(2, Number((k.eier && k.eier[idx]) || 3));
    if (k.art === "regen") anzahl += 2;
    var breitF = k.eierBreite || 1;
    var art = stil === "normal" ? "feder" : (stil === "buben" ? "geist" : "stern");
    k.angriff = stil === "normal" ? "eierregen" : (stil === "buben" ? "geisterregen" : "sternenschauer");
    k.angriffDauer = k.art === "regen" ? 0.95 : 0.6;
    k.angriffAktiv = k.angriffDauer;
    k.angriffTimer = basisTakt * (phase === 1 ? 1.15 : (phase >= maxPh ? 0.72 : 0.88));
    k.angriffe += 1;
    var mx = z.x;
    var my = z.y + z.hoehe * 0.25;
    for (var i = 0; i < anzahl; i++) {
      var w = (i - (anzahl - 1) / 2) / Math.max(1, anzahl - 1);
      spiel.bossAngriffe.push({
        art: art, stil: stil, x: mx, y: my, startX: mx, startY: my, t: 0,
        delay: (k.art === "regen" && i % 2 === 1) ? 0.3 : 0,
        leben: 2.1 + Math.random() * 0.3,
        vx: w * (120 + Math.random() * 40) * breitF * tempoF * F.skala,
        vy: (58 + Math.random() * 38) * tempoF,
        schwerkraft: 150 * F.skala,
        dreh: Math.random() * 6,
        drehGeschw: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2),
        groesse: (art === "feder" ? 20 : (art === "geist" ? 22 : 18)) * F.skala,
        farbe: spiel.welt.farben.akzent
      });
    }
    partikelStoss(z.x, z.y + z.hoehe * 0.2, "sparkle", 8, 0.8, 0.9);
    spiel.texte.push({ x: F.breite / 2, y: Math.max(54, F.hoehe * 0.18), text: stil === "normal" ? "EIERREGEN!" : (stil === "buben" ? "GEISTERREGEN!" : "STERNENSCHAUER!"), leben: 0.75, max: 0.75, farbe: "#ffcf6e", groesse: 15 });
    if (I.ton) I.ton.spiele("boss", 0.36);
  }

  function aktualisiereBossKampf(dt) {
    if (!spiel || !spiel.bossKampf) return;
    var k = spiel.bossKampf;
    k.trefferFlash = Math.max(0, k.trefferFlash - dt);
    k.phaseFlash = Math.max(0, k.phaseFlash - dt);
    if (k.aktiv && k.zustand === "warnung") {
      k.warnung = Math.max(0, k.warnung - dt);
      spiel.bossWarnung = k.warnung;
      if (k.warnung <= 0) erzeugeBossZiel();
    }
    if (k.aktiv && k.zustand === "besiegt") {
      k.warnung = 0;
      spiel.bossWarnung = 0;
      if (spiel.bossAbgang && spiel.bossAbgang.aktiv) {
        spiel.bossAbgang.t += dt;
        if (spiel.bossAbgang.t >= spiel.bossAbgang.dauer) {
          spiel.bossAbgang = null;
          k.aktiv = false;
          k.zustand = "fort";
          spiel.bossAktiv = false;
          if (spiel.modusId === "level") {
            if (k.zwischenboss) {
              spiel.naechsterSpawn = Math.max(spiel.naechsterSpawn, 0.75);
              pruefeModus();
            }
          } else {
            spiel.naechsterSpawn = Math.max(spiel.naechsterSpawn, 0.9);
          }
        }
      } else {
        k.aktiv = false;
        k.zustand = "fort";
        spiel.bossAktiv = false;
      }
    }
    for (var a = spiel.bossAngriffe.length - 1; a >= 0; a--) {
      var p = spiel.bossAngriffe[a];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.schwerkraft * dt;
      p.dreh += p.drehGeschw * dt;
      if (p.t >= p.leben || p.y > F.deckungY + 30 || p.x < -40 || p.x > F.breite + 40) {
        if (p.y > F.deckungY - 10) partikelStoss(Math.max(10, Math.min(F.breite - 10, p.x)), Math.min(F.deckungY + 10, p.y), "rauch", 3, 0.4, 0.7);
        spiel.bossAngriffe.splice(a, 1);
      }
    }
  }

  function aktualisiereBossZiel(z, dt) {
    var k = spiel.bossKampf;
    if (!k || !k.aktiv) return true;
    z.t += dt;
    z.bossT = (z.bossT || 0) + dt;
    if (z.blinken > 0) z.blinken -= dt;
    if (z.wackeln > 0) z.wackeln -= dt;
    if (k.angriffAktiv > 0) {
      k.angriffAktiv = Math.max(0, k.angriffAktiv - dt);
      if (k.angriffAktiv <= 0) k.angriff = "";
    }
    if (k.angriffTimer > 0) k.angriffTimer -= dt;
    if (k.versteckt) {
      k.teleTimer -= dt;
      z.sichtbar = false;
      z.versteckt = true;
      z.bossPhase = k.phase;
      if (k.teleTimer <= 0) {
        k.teleportAnzahl += 1;
        var seite = z.x < F.breite / 2 ? 1 : -1;
        var nx = F.breite * (seite > 0 ? (0.60 + Math.random() * 0.18) : (0.22 + Math.random() * 0.18));
        var ny = F.hoehe * (0.20 + Math.random() * 0.20);
        z.x = Math.max(z.breite / 2 + 10, Math.min(F.breite - z.breite / 2 - 10, nx));
        z.y = Math.max(z.hoehe / 2 + 50, Math.min(Math.max(z.hoehe / 2 + 50, F.deckungY - z.hoehe * 0.48), ny));
        z.grundY = z.y; z.sichtY = z.y; z.verdecktY = z.y;
        z.bossT = 0;
        z.blinken = 0.45;
        z.versteckt = false;
        z.sichtbar = true;
        k.versteckt = false;
        var teleBasis = Math.max(1.8, k.tele || 7);
        k.teleTimer = teleBasis * (k.phase >= (k.maxPhase || 3) ? 0.66 : (k.phase === 2 ? 0.84 : 1));
        spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.55, farbe: spiel.welt.farben.akzent, groesse: z.breite * 0.55 });
        partikelStoss(z.x, z.y, "sparkle", 10, 0.9, 1.0);
        spiel.texte.push({ x: z.x, y: Math.max(30, z.y - z.hoehe * 0.55), text: "DA BIN ICH WIEDER!", leben: 0.8, max: 0.8, farbe: "#fff0a8", groesse: 14 });
      }
      return false;
    }
    if (k.teleTimer > 0) k.teleTimer -= dt;
    if (k.teleTimer <= 0 && k.phaseFlash <= 0 && k.angriffAktiv <= 0) {
      k.versteckt = true;
      k.teleTimer = k.teleDauer || 0.8;
      z.versteckt = true;
      z.sichtbar = false;
      spiel.ringe.push({ x: z.x, y: z.y, t: 0, dauer: 0.35, farbe: "#9fd6ff", groesse: z.breite * 0.4 });
      partikelStoss(z.x, z.y, "rauch", 10, 0.8, 1.0);
      return false;
    }
    if (k.angriffTimer <= 0 && k.angriffAktiv <= 0) starteBossAngriff(z, k);
    var cx = F.breite * 0.5;
    var cy = F.hoehe * 0.28;
    var rx = Math.max(80, Math.min(F.breite * 0.32, F.breite / 2 - z.breite / 2 - 12));
    var ry = Math.max(30, Math.min(F.hoehe * 0.12, Math.max(30, F.deckungY - z.hoehe * 0.55 - cy)));
    var mv = Math.max(0.5, k.bewegung || 1);
    var maxPh = Math.max(1, k.maxPhase || 3);
    var letzte = k.phase >= maxPh;
    var mittel = !letzte && k.phase > 1;
    var tt = z.bossT;
    var nx2, ny2;
    if (k.phase <= 1) {
      nx2 = cx + Math.sin(tt * 0.72 * mv) * rx * 0.85;
      ny2 = cy + Math.sin(tt * 1.25 * mv + 0.5) * ry * 0.55;
    } else if (mittel) {
      nx2 = cx + Math.sin(tt * 1.02 * mv + 0.9) * rx * 0.95;
      ny2 = cy + Math.sin(tt * 2.05 * mv) * ry * 0.65;
    } else {
      nx2 = cx + Math.sin(tt * 1.25 * mv) * rx;
      ny2 = cy + Math.sin(tt * 2.4 * mv + 0.4) * ry * 0.72;
    }
    if (k.angriff === "sturzflug") {
      var qd = Math.min(1, 1 - k.angriffAktiv / Math.max(0.01, k.angriffDauer));
      var zielTief = Math.max(ny2, F.deckungY - z.hoehe * 0.5);
      ny2 += Math.sin(qd * Math.PI) * (zielTief - ny2) * 0.72;
    }
    var f = Math.min(1, dt * ((letzte ? 5.2 : 4.2) * (0.72 + mv * 0.3)));
    z.x += (nx2 - z.x) * f;
    z.y += (ny2 - z.y) * f;
    z.x += (z.kbX || 0) * dt * 0.85;
    z.y += (z.kbY || 0) * dt * 0.85;
    z.kbX *= Math.pow(0.1, dt);
    z.kbY *= Math.pow(0.1, dt);
    var minX = z.breite / 2 + 8;
    var maxX = Math.max(minX, F.breite - z.breite / 2 - 8);
    var topY = z.hoehe / 2 + 42;
    var lowY = Math.max(topY, Math.min(F.hoehe - 10, F.deckungY - z.hoehe * 0.48));
    z.x = Math.max(minX, Math.min(maxX, z.x));
    z.y = Math.max(topY, Math.min(lowY, z.y));
    z.grundY = z.y; z.sichtY = z.y; z.verdecktY = z.y;
    z.richtung = nx2 >= z.x ? 1 : -1;
    z.vx = z.richtung * 40 * mv * (letzte ? 1.5 : (mittel ? 1.22 : 1));
    z.sichtbar = true;
    z.versteckt = false;
    z.bossPhase = k.phase;
    return false;
  }

  function starteBossAbgang(z, idx) {
    var k = spiel.bossKampf;
    if (!spiel || !z || !k) return;
    z.entfernt = true;
    k.besiegt = true;
    k.aktiv = true;
    k.zustand = "besiegt";
    k.angriff = "";
    k.angriffAktiv = 0;
    k.versteckt = false;
    k.sieger = idx;
    k.hp = 0;
    k.bonus = Math.round((k.bonusBasis || 300) * spiel.stufe.punkte * (spielerZustand(idx).multi || 1));
    spiel.bossAktiv = false;
    spiel.letzterBoss = spiel.zeit;
    spiel.bossAbgang = {
      aktiv: true, t: 0, dauer: 2.0, x: z.x, y: z.y, breite: z.breite, hoehe: z.hoehe,
      typ: z.typ, idx: idx, richtung: z.richtung || 1, farbe: spiel.welt.farben.akzent,
      weltId: spiel.weltId, phase: k.phase
    };
    spiel.ziele = spiel.ziele.filter(function (q) { return q !== z; });
    /* Munitionsbelohnung: alle Spezialwaffen werden aufgefüllt. */
    munitionAuffuellen(spielerZustand(0), 2, 3);
    if (spiel.p2) munitionAuffuellen(spiel.p2, 2, 3);
    if (spiel.modusId === "level") {
      spiel.spawnAuftraege = [];
      if (k.zwischenboss) {
        spiel.zwischenbossErledigt = true;
        spiel.naechsterSpawn = 0.8;
        spiel.texte.push({ x: F.breite / 2, y: F.hoehe * 0.22, text: "ZWISCHENBOSS BESIEGT!", leben: 1.5, max: 1.5, farbe: "#ffe8a0", groesse: 20 });
      } else {
        spiel.endbossErledigt = true;
        spiel.levelSieg = spiel.level >= MAX_LEVEL;
        spiel.levelWechsel = 2.4;
        spiel.naechsterSpawn = 0.2;
        spiel.texte.push({ x: F.breite / 2, y: F.hoehe * 0.22, text: "ENDGEGNER BESIEGT!", leben: 1.6, max: 1.6, farbe: "#ffe8a0", groesse: 21 });
      }
    }
    if (I.ton) I.ton.spiele("boss", 0.5);
  }

  function zielIntervall() {
    var s = spiel.stufe.spawn;
    var m = spiel.modusId;
    var f = 1;
    if (m === "zeit60") f = 1;
    else if (m === "zeit90") f = 0.96;
    else if (m === "endlos") f = Math.max(0.48, 0.95 - spiel.zeit / 150);
    else if (m === "level") f = Math.max(0.46, 0.92 - spiel.level * 0.022) / (aktuellesLevel().tempo || 1);
    return Math.max(0.33, 1.26 * s * f);
  }

  function intensitaetBerechnen() {
    if (!spiel) return 0;
    var i = 0;
    if (spiel.modusId === "endlos") i = spiel.zeit / 80;
    else if (spiel.modusId === "level") i = (spiel.level - 1) / Math.max(1, MAX_LEVEL - 1);
    else {
      var dauer = spiel.modus && spiel.modus.zeit ? spiel.modus.zeit : 60;
      if (spiel.restzeit === null || spiel.restzeit === undefined) i = spiel.zeit / 80;
      else i = 1 - spiel.restzeit / dauer;
    }
    return Math.max(0, Math.min(1, i));
  }

  function spawnRegeln() {
    if (!spiel) return;
    if (spiel.bossKampf.aktiv || spiel.bossKampf.zustand === "besiegt") {
      spiel.naechsterSpawn = 0.4;
      return;
    }
    if (spiel.modusId === "level") { levelSpawnRegeln(); return; }
    var flow = spiel.spielfluss || "anfang";
    var aktiveVor = spiel.ziele.some(function (z) { return !z.entfernt && z.verhalten === "vordergrund"; });
    var platz = maxZiele() - spiel.ziele.length;
    if (platz <= 0) {
      spiel.naechsterSpawn = 0.2 + Math.random() * 0.25;
      return;
    }
    if (aktiveVor && spiel.ziele.length >= 3) {
      spiel.naechsterSpawn = 0.35 + Math.random() * 0.2;
      return;
    }
    var inten = spiel.intensitaet || 0;
    if (spiel.spawnQueue > 0) {
      if (spiel.spawnQueue % 2 === 0 && spawnBodenZiel(flow)) spiel.spawnQueue -= 1;
      else { spawnFlugStaffel(flow); spiel.spawnQueue -= 1; }
      spiel.naechsterSpawn = 0.15 + Math.random() * 0.16;
      return;
    }
    /* Gelegentliches großes Vordergrundziel, nie während des Bosskampfs,
       nicht direkt nach einem anderen und nicht in der Mitte anderer Ziele. */
    if (flow !== "anfang" && !aktiveVor &&
        spiel.zeit - spiel.letzterVordergrund >= 13 &&
        !spiel.ziele.some(function (z) { return !z.entfernt && (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf" || z.verhalten === "vordergrund"); }) &&
        spiel.ziele.length <= 3 && Math.random() < (flow === "spaet" || flow === "nachspiel" ? 0.22 : 0.12)) {
      if (spawnZiel(null, "vordergrund")) {
        spiel.naechsterSpawn = zielIntervall() * 1.35;
        return;
      }
    }
    /* Seltene Überraschungsziele bleiben erhalten. */
    if (flow !== "anfang" &&
        spiel.zeit - spiel.letzteUeberraschung >= 12 &&
        !spiel.ziele.some(function (z) { return !z.entfernt && z.ueberraschung; }) &&
        Math.random() < 0.12) {
      if (spawnZiel(null, "ueberraschung")) {
        spiel.naechsterSpawn = zielIntervall() * (0.9 + Math.random() * 0.4);
        return;
      }
    }
    /* Kurze Ruhephase, damit die Action nicht unübersichtlich wird. */
    if (flow !== "anfang" && Math.random() < (flow === "spaet" || flow === "nachspiel" ? 0.15 : 0.22)) {
      spiel.naechsterSpawn = (0.8 + Math.random() * 0.6) * (1 - inten * 0.15);
      return;
    }
    /* Flieger und Bodenziele sinnvoll mischen: während oben Flieger ziehen,
       können unten gleichzeitig Ziele aus zwei verschiedenen Verstecken kommen. */
    var combo = (flow === "mitte" || flow === "spaet" || flow === "nachspiel") && platz >= 2 && Math.random() < (flow === "spaet" || flow === "nachspiel" ? 0.34 : 0.22);
    if (combo) {
      spawnFlugStaffel(flow);
      if (platz >= 2) spawnBodenZiel(flow);
      spiel.naechsterSpawn = zielIntervall() * (1.05 + Math.random() * 0.5);
      return;
    }
    var bodenChance = flow === "anfang" ? 0.22 : (flow === "mitte" ? 0.32 : 0.38);
    if (Math.random() < bodenChance) {
      if (spawnBodenZiel(flow)) {
        if (flow !== "anfang" && platz >= 2 && Math.random() < 0.4) spawnFlugStaffel(flow);
        spiel.naechsterSpawn = zielIntervall() * (0.8 + Math.random() * 0.5);
        return;
      }
    }
    spawnFlugStaffel(flow);
    if (flow !== "anfang" && platz >= 2 && Math.random() < (flow === "spaet" || flow === "nachspiel" ? 0.14 : 0.08)) spiel.spawnQueue = 1;
    spiel.naechsterSpawn = zielIntervall() * (0.76 + Math.random() * 0.52);
  }

  /* ------------------------------------------------------------- Gag-Waffen */
  function mundPunkt(x, y) {
    var mundLaenge = Math.min(190, Math.max(120, F.breite * 0.17));
    var winkel = Math.atan2(y - (F.hoehe - 2), x - F.breite * 0.5);
    return { x: F.breite * 0.5 + Math.cos(winkel) * mundLaenge, y: (F.hoehe - 2) + Math.sin(winkel) * mundLaenge };
  }

  /* Level-Formationen: jede Formation ist eine kleine Folge von Spawn-Aufträgen
     mit eigenem Zeitversatz, Flugart und Rolle. */
  function formationAuftraege(form, L) {
    var arten = (L.arten || ["normal"]).slice();
    var flugArten = arten.filter(function (a) { return a !== "normal"; });
    function flugWahl() {
      if (!flugArten.length) return "normal";
      return flugArten[Math.floor(Math.random() * flugArten.length)];
    }
    function hat(a) { return arten.indexOf(a) >= 0; }
    var list = [];
    function add(t, verhalten, flugArt, opt) {
      list.push({ t: t, typ: null, verhalten: verhalten || "flug", flugArt: flugArt || "", opt: opt || null });
    }
    function addBoden(t) {
      list.push({ t: t, typ: null, verhalten: "auto-boden", flugArt: "", opt: null });
    }
    function reiheN(n, abstand, artFn) {
      for (var i = 0; i < n; i++) add(i * abstand, "flug", artFn(i));
    }
    var i;
    switch (form) {
      case "reihe":
        reiheN(4, 0.17, function () { return "normal"; });
        break;
      case "trupp":
        reiheN(3, 0.13, function () {
          return hat("sturz") && Math.random() < 0.4 ? "sturz" : flugWahl();
        });
        break;
      case "v":
        for (i = 0; i < 5; i++) add(Math.abs(i - 2) * 0.16, "flug", hat("sturz") && i % 2 ? "sturz" : "normal");
        break;
      case "welle":
        reiheN(4, 0.14, function (nr) { return nr % 2 && hat("zickzack") ? "zickzack" : flugWahl(); });
        addBoden(0.45);
        break;
      case "staffel":
        reiheN(4, 0.11, function () {
          return hat("schnell") ? "schnell" : (hat("zickzack") ? "zickzack" : "normal");
        });
        break;
      case "kreuz":
        add(0, "flug", hat("zickzack") ? "zickzack" : flugWahl());
        add(0.08, "flug", hat("sturz") ? "sturz" : flugWahl());
        add(0.34, "flug", hat("zickzack") ? "zickzack" : flugWahl());
        add(0.42, "flug", hat("sturz") ? "sturz" : flugWahl());
        break;
      case "schwarm": {
        var nS = Math.min(6, Math.max(4, maxZiele() - 1));
        reiheN(nS, 0.085, function () { return hat("schwarm") ? "schwarm" : flugWahl(); });
        break;
      }
      case "zickzack":
        reiheN(4, 0.15, function () { return hat("zickzack") ? "zickzack" : flugWahl(); });
        break;
      case "sturz":
        reiheN(4, 0.16, function () { return hat("sturz") ? "sturz" : flugWahl(); });
        add(1.1, "flug", flugWahl());
        break;
      case "schnell":
        reiheN(4, 0.1, function () { return hat("schnell") ? "schnell" : "normal"; });
        break;
      case "nah":
        add(0, "flug", hat("nah") ? "nah" : (hat("schnell") ? "schnell" : "normal"));
        add(0.3, "flug", hat("zickzack") ? "zickzack" : flugWahl());
        addBoden(0.55);
        break;
      case "panzer":
        add(0, "flug", "normal", { panzer: true, hp: 2 });
        add(0.24, "flug", "normal", { panzer: true, hp: 2 });
        add(0.6, "flug", flugWahl());
        break;
      case "ueberraschung":
        add(0, "ueberraschung");
        add(0.5, "flug", flugWahl());
        add(0.72, "flug", flugWahl());
        break;
      case "boden":
        addBoden(0);
        addBoden(0.75);
        break;
      default:
        add(0, "flug", flugWahl());
        add(0.25, "flug", flugWahl());
        addBoden(0.55);
        add(1.2, "flug", flugWahl());
        break;
    }
    return list;
  }

  function levelSpawnRegeln() {
    if (!spiel) return;
    var L = aktuellesLevel();
    if (spiel.levelWechsel > 0) { spiel.naechsterSpawn = 0.4; return; }
    if (L.boss && spiel.fortschritt >= spiel.quota) { spiel.naechsterSpawn = 0.6; return; }
    if (L.zwischenboss && !spiel.zwischenbossErledigt &&
        spiel.fortschritt >= Math.max(2, Math.round(spiel.quota * (L.zwischenboss.at || 0.5)))) {
      spiel.naechsterSpawn = 0.5;
      return;
    }
    var platz = maxZiele() - spiel.ziele.length;
    if (platz <= 0) { spiel.naechsterSpawn = 0.22 + Math.random() * 0.2; return; }
    var auftraege = spiel.spawnAuftraege || [];
    var dueIdx = -1;
    for (var i = 0; i < auftraege.length; i++) {
      if ((auftraege[i].t || 0) <= 0) { dueIdx = i; break; }
    }
    if (dueIdx >= 0) {
      var a = auftraege.splice(dueIdx, 1)[0];
      var opt = a.opt ? JSON.parse(JSON.stringify(a.opt)) : {};
      if (a.verhalten === "auto-boden") spawnBodenZiel(spiel.spielfluss || "spaet");
      else spawnZiel(a.typ || null, a.verhalten || "flug", a.flugArt || null, opt);
      spiel.naechsterSpawn = 0.12 + Math.random() * 0.1;
      return;
    }
    if (auftraege.length > 0) { spiel.naechsterSpawn = 0.1; return; }
    if (spiel.levelZeit > 4 && spiel.fortschritt > 1 && Math.random() < 0.12) {
      spiel.naechsterSpawn = Math.max(0.5, 0.95 * (1 - (spiel.intensitaet || 0) * 0.2));
      return;
    }
    if (!spiel.formationsReihe || !spiel.formationsReihe.length) {
      spiel.formationsReihe = gemischt((L.formationen || ["reihe", "trupp"]).slice());
      spiel.formationsIdx = 0;
    }
    var form = spiel.formationsReihe[spiel.formationsIdx % spiel.formationsReihe.length];
    spiel.formationsIdx = (spiel.formationsIdx || 0) + 1;
    spiel.spawnAuftraege = formationAuftraege(form, L);
    spiel.naechsterSpawn = zielIntervall() * (0.92 + Math.random() * 0.36);
  }

  /* ------------------------------------------------------------- Waffenwirkungen */
  function spieleWasserstrahl(x, y, w, idx) {
    if (!spiel) return null;
    var m = mundPunkt(x, y);
    var dx = x - m.x, dy = y - m.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) { dx = 0; dy = -1; dist = 1; }
    dx /= dist; dy /= dist;
    var maxLen = (w.strahlLaenge || 560) * Math.max(0.72, F.skala);
    var laenge = Math.min(maxLen, Math.max(140 * F.skala, dist));
    var st = {
      id: "w" + (++tick), idx: idx, waffeId: "schrot",
      x1: m.x, y1: m.y, x2: m.x + dx * laenge, y2: m.y + dy * laenge,
      dx: dx, dy: dy, laenge: laenge, t: 0, dauer: w.strahlDauer || 0.62,
      takt: w.strahlTakt || 0.14, naechsterTakt: 0.04, ticks: 0, maxTicks: w.wasserTicks || 4,
      schaden: w.schaden || 1, rueckstoss: w.rueckstoss || 520,
      treffer: false, farbe: w.farbe || "#7fe7ff", phase: Math.random() * 6.28
    };
    if (!spiel.wasserStrahlen) spiel.wasserStrahlen = [];
    spiel.wasserStrahlen.push(st);
    if (spiel.wasserStrahlen.length > 6) spiel.wasserStrahlen.shift();
    spiel.ringe.push({ x: m.x, y: m.y, t: 0, dauer: 0.22, farbe: "#9fe8ff", groesse: 30 });
    return st;
  }

  function strahlNaechsterPunkt(z, st) {
    var vx = st.x2 - st.x1, vy = st.y2 - st.y1;
    var len2 = vx * vx + vy * vy || 1;
    var t = ((z.x - st.x1) * vx + (z.y - st.y1) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    var px = st.x1 + vx * t, py = st.y1 + vy * t;
    var rad = Math.max(z.breite, z.hoehe) * (z.boss ? 0.36 : 0.42) + 10 * Math.max(0.8, F.skala);
    var ddx = z.x - px, ddy = z.y - py;
    if (ddx * ddx + ddy * ddy > rad * rad) return null;
    return { x: px, y: py };
  }

  function wasserTick(st) {
    if (!spiel || !st) return 0;
    var ziele = spiel.ziele.slice();
    var treffer = 0;
    for (var i = 0; i < ziele.length; i++) {
      var z = ziele[i];
      if (!zielSichtbarFuerFlaeche(z, z.x, z.y)) continue;
      var info = strahlNaechsterPunkt(z, st);
      if (!info) continue;
      var kbScale = z.boss ? 0.22 : ((z.panzer || z.verhalten === "panzer") ? 0.55 : 1);
      trefferZiel(z, st.schaden, info.x, info.y, treffer > 0, st.idx, {
        spezial: true, kbX: st.dx * st.rueckstoss * 0.45 * kbScale,
        kbY: st.dy * st.rueckstoss * 0.14 * kbScale - 10
      });
      treffer++;
      spiel.gagSpritzer.push({
        art: "wasser", x: info.x, y: info.y, zielId: "", idx: st.idx, t: 0, dauer: 0.44,
        radius: 16 * Math.max(0.8, F.skala), farbe: "#8fdcff", phase: Math.random() * 6.28
      });
      if (spiel.gagSpritzer.length > 28) spiel.gagSpritzer.shift();
    }
    if (treffer > 0) {
      st.treffer = true;
      comboErfolg(st.idx, treffer);
      if (I.ton) I.ton.spiele("wasserSpritzer", 0.3);
    }
    return treffer;
  }

  function spieleTorte(x, y, w, idx) {
    if (!spiel) return null;
    var m = mundPunkt(x, y);
    var g = {
      id: "t" + (++tick), art: "torte", waffeId: "bonus", idx: idx,
      x0: m.x, y0: m.y, zielX: x, zielY: y, x: m.x, y: m.y,
      t: 0, dauer: 0.5, bogen: 130 * Math.max(0.8, F.skala) / Math.max(0.8, F.skala),
      farbe: w.farbe || "#ffd7e8", dreh: Math.random() * 6
    };
    spiel.gagWuerfe.push(g);
    if (spiel.gagWuerfe.length > 12) spiel.gagWuerfe.shift();
    return g;
  }

  function tortenExplosion(g) {
    if (!spiel || !g) return;
    var w = I.waffen[g.waffeId || "bonus"] || I.waffen.bonus;
    var radius = Math.max(70, (w.flaeche || 155) * Math.max(0.72, F.skala));
    var cx = g.zielX, cy = g.zielY;
    var ddx0 = cx - g.x0, ddy0 = cy - g.y0;
    var dl = Math.sqrt(ddx0 * ddx0 + ddy0 * ddy0) || 1;
    var dirx = ddx0 / dl, diry = ddy0 / dl;
    var ziele = spiel.ziele.slice();
    var getroffen = 0;
    for (var i = 0; i < ziele.length; i++) {
      var z = ziele[i];
      if (!zielSichtbarFuerFlaeche(z, cx, cy)) continue;
      var ddx = z.x - cx, ddy = z.y - cy;
      var dist = Math.sqrt(ddx * ddx + ddy * ddy);
      var trefferRadius = radius + Math.min(70, Math.max(z.breite, z.hoehe) * 0.32);
      if (dist > trefferRadius) continue;
      var nx = dist > 1 ? ddx / dist : dirx;
      var ny = dist > 1 ? ddy / dist : Math.min(-0.2, diry);
      var kbScale = z.boss ? 0.28 : ((z.panzer || z.verhalten === "panzer") ? 0.6 : 1);
      trefferZiel(z, w.schaden || 4, z.x - nx * z.breite * 0.1, z.y - ny * z.hoehe * 0.1, getroffen > 0, g.idx, {
        spezial: true, kbX: nx * (w.rueckstoss || 300) * kbScale,
        kbY: ny * (w.rueckstoss || 300) * 0.35 * kbScale - 20
      });
      getroffen++;
    }
    spiel.ringe.push({ x: cx, y: cy, t: 0, dauer: 0.46, farbe: w.farbe || "#ffd7e8", groesse: radius * 0.95 });
    spiel.gagSpritzer.push({
      art: "torte", x: cx, y: cy, zielId: "", idx: g.idx, t: 0, dauer: 1.1,
      radius: radius, farbe: w.farbe, phase: Math.random() * 6.28
    });
    if (spiel.gagSpritzer.length > 28) spiel.gagSpritzer.shift();
    var kraft = Math.min(1.5, 1 + (aktuellesLevel().tempo - 1) * 0.2);
    partikelStoss(cx, cy, "sahne", 12, 1.45 * kraft, 1.15, I.effekte.sahne || I.effekte.konfetti);
    partikelStoss(cx, cy, "kruemel", 8, 1.6 * kraft, 0.75, I.effekte.kruemel || I.effekte.sparkle);
    partikelStoss(cx, cy, "tortenstueck", 6, 1.75 * kraft, 0.95, I.effekte.tortenstueck || I.effekte.konfetti);
    if (I.ton) I.ton.spiele("tortenKlatsch", 0.55);
    if (getroffen > 0) {
      comboErfolg(g.idx, getroffen);
      spiel.texte.push({
        x: cx, y: Math.max(30, cy - 44 * Math.max(0.8, F.skala)),
        text: getroffen > 1 ? "SCHLAGSAHNE! ×" + getroffen : "SCHLAGSAHNE!",
        leben: 0.95, max: 0.95, farbe: w.farbe || "#ffd7e8", groesse: getroffen > 1 ? 20 : 16
      });
      partikelStoss(cx, cy, "konfetti", 6, 1.0, 0.85);
      if (I.ton) I.ton.spiele("treffer", 0.25);
    } else {
      comboFehl(g.idx);
      fehlschussAddieren(g.idx);
    }
    spiel.marker.push({ x: cx, y: cy, t: 0, dauer: 0.4, art: "treffer", farbe: w.farbe || "#ffd7e8", spieler: g.idx, gross: false });
  }

  function aktualisiereGags(dt) {
    if (!spiel) return;
    /* Quietschente: der Strahl lebt kurz und trifft in festen Takten. */
    if (spiel.wasserStrahlen && spiel.wasserStrahlen.length) {
      for (var wi = spiel.wasserStrahlen.length - 1; wi >= 0; wi--) {
        var st = spiel.wasserStrahlen[wi];
        st.t += dt;
        while (st.ticks < st.maxTicks && st.t >= st.naechsterTakt && st.t <= st.dauer + 0.05) {
          st.ticks++;
          st.naechsterTakt += st.takt;
          wasserTick(st);
        }
        if (st.t >= st.dauer) {
          if (!st.treffer) {
            comboFehl(st.idx);
            fehlschussAddieren(st.idx);
            spiel.marker.push({ x: st.x2, y: st.y2, t: 0, dauer: 0.3, art: "fehl", farbe: "#e6dfcf", spieler: st.idx, gross: false });
            partikelStoss(st.x2, st.y2, "wasser", 4, 0.5, 0.6, I.effekte.wasser || I.effekte.sparkle);
          }
          spiel.wasserStrahlen.splice(wi, 1);
        }
      }
    }
    /* Tortenflug */
    for (var i = spiel.gagWuerfe.length - 1; i >= 0; i--) {
      var g = spiel.gagWuerfe[i];
      g.t += dt;
      var p = Math.min(1, g.t / Math.max(0.01, g.dauer));
      g.x = g.x0 + (g.zielX - g.x0) * p;
      g.y = g.y0 + (g.zielY - g.y0) * p - Math.sin(p * Math.PI) * g.bogen;
      g.dreh += dt * 7.5;
      if (p >= 1) {
        spiel.gagWuerfe.splice(i, 1);
        tortenExplosion(g);
      }
    }
    for (var s = spiel.gagSpritzer.length - 1; s >= 0; s--) {
      var q = spiel.gagSpritzer[s];
      q.t += dt;
      if (q.t >= q.dauer) spiel.gagSpritzer.splice(s, 1);
    }
  }

  /* -------------------------------------------------------------- Aktualisieren */
  function aktualisiere(dt) {
    if (!spiel || !laeuft || pausiert || beendet) return;
    spiel.zeit += dt;
    spiel.levelZeit += dt;
    aktualisiereBossKampf(dt);
    spiel.recoil = Math.max(0, spiel.recoil - dt * 7);
    if (spiel.wechselTimer > 0) spiel.wechselTimer = Math.max(0, spiel.wechselTimer - dt);
    if (spiel.trefferBlitz > 0) spiel.trefferBlitz = Math.max(0, spiel.trefferBlitz - dt);
    if (spiel.fehlBlitz > 0) spiel.fehlBlitz = Math.max(0, spiel.fehlBlitz - dt);
    if (spiel.ladeBlitz > 0) spiel.ladeBlitz = Math.max(0, spiel.ladeBlitz - dt);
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
    if (spiel.p2) {
      if (spiel.p2.schussCooldown > 0) spiel.p2.schussCooldown = Math.max(0, spiel.p2.schussCooldown - dt);
      if (spiel.p2.wechselTimer > 0) spiel.p2.wechselTimer = Math.max(0, spiel.p2.wechselTimer - dt);
      if (spiel.p2.trefferBlitz > 0) spiel.p2.trefferBlitz = Math.max(0, spiel.p2.trefferBlitz - dt);
      if (spiel.p2.fehlBlitz > 0) spiel.p2.fehlBlitz = Math.max(0, spiel.p2.fehlBlitz - dt);
      if (spiel.p2.recoil > 0) spiel.p2.recoil = Math.max(0, spiel.p2.recoil - dt * 7);
      if (spiel.p2.comboTimer > 0) {
        spiel.p2.comboTimer -= dt;
        if (spiel.p2.comboTimer <= 0) { spiel.p2.combo = 0; spiel.p2.comboTimer = 0; }
      }
      if (spiel.p2.multiTimer > 0) {
        spiel.p2.multiTimer -= dt;
        if (spiel.p2.multiTimer <= 0) { spiel.p2.multi = 1; spiel.p2.multiTimer = 0; }
      }
      if (spiel.p2.nachladen) {
        spiel.p2.nachladeTimer -= dt;
        if (spiel.p2.nachladeTimer <= 0) schliesseNachladenAb(1);
      }
      if (!spiel.online) bewegeZeiger2(dt);
    }
    if (zeiger.unten && spiel.waffe.automatisch && spiel.wechselTimer <= 0 && spiel.schussCooldown <= 0 && !spiel.nachladen) {
      schiessen(zeiger.x, zeiger.y, "zeiger");
    }
    if (spiel.p2 && !spiel.online && spiel.p2.waffe.automatisch && spiel.p2.wechselTimer <= 0 && spiel.p2.schussCooldown <= 0 && !spiel.p2.nachladen) {
      if (zeiger2.unten || p2Feuer) schiessen(zeiger2.x, zeiger2.y, "taste", 1);
    }
    if (spiel.levelWechsel > 0) {
      spiel.levelWechsel -= dt;
      aktualisierePartikel(dt);
      if (spiel.levelWechsel <= 0) {
        if (spiel.levelSieg) {
          beendeSpiel(true, "Alle " + MAX_LEVEL + " Level gemeistert.");
        } else {
          spiel.level += 1;
          spiel.levelSieg = false;
          spiel.fortschritt = 0;
          spiel.quota = quotaFuerLevel(spiel.level);
          spiel.restzeit = moderateZeit(spiel.level);
          spiel.ziele = [];
          spiel.levelZeit = 0;
          spiel.flugArtReihe = [];
          spiel.flugArtSpaetIntro = false;
          spiel.bossKampf = neuerBossKampf();
          spiel.bossAktiv = false;
          spiel.bossWarnung = 0;
          spiel.bossAbgang = null;
          spiel.bossAngriffe = [];
          spiel.gagWuerfe = [];
          spiel.gagSpritzer = [];
          spiel.wasserStrahlen = [];
          spiel.spawnAuftraege = [];
          spiel.formationsReihe = [];
          spiel.formationsIdx = 0;
          spiel.zwischenbossErledigt = false;
          spiel.endbossErledigt = false;
          spiel.zwischenbossAngekuendigt = false;
          spiel.spawnQueue = 0;
          munitionAuffuellen(spielerZustand(0), 1, 2);
          if (spiel.p2) munitionAuffuellen(spiel.p2, 1, 2);
          spiel.naechsterSpawn = 0.5;
          auswahl.level = spiel.level;
          if (!spiel.online) speichereAuswahl();
          levelBannerZeigen();
          if (I.ton) I.ton.spiele("level", 0.5);
        }
        spiel.levelWechsel = 0;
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
    spiel.intensitaet = intensitaetBerechnen();
    pruefeBossStart();
    spiel.spielfluss = spielflussBerechnen();
    pruefeBossEinmaligkeit();
    if (spiel.spawnAuftraege && spiel.spawnAuftraege.length) {
      for (var sa = spiel.spawnAuftraege.length - 1; sa >= 0; sa--) {
        spiel.spawnAuftraege[sa].t = (spiel.spawnAuftraege[sa].t || 0) - dt;
      }
    }
    spiel.naechsterSpawn -= dt;
    if (spiel.naechsterSpawn <= 0) spawnRegeln();
    for (var n = spiel.ziele.length - 1; n >= 0; n--) {
      var z = spiel.ziele[n];
      if (z.boss) {
        if (aktualisiereBossZiel(z, dt)) {
          if (z.entfernt) spiel.ziele.splice(n, 1);
        }
        continue;
      }
      z.t += dt;
      if (z.blinken > 0) z.blinken -= dt;
      if (z.wackeln > 0) z.wackeln -= dt;
      var weg = false;
      if (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf") {
        var kante = (typeof z.deckungOben === "number" && z.deckungOben > 0) ? z.deckungOben : F.deckungY;
        if (z.t < z.auf) {
          var q = z.t / z.auf;
          q = 1 - Math.pow(1 - q, 3);
          z.y = z.verdecktY + (z.sichtY - z.verdecktY) * q;
        } else if (z.t < z.auf + z.halt) {
          z.y = z.sichtY + Math.sin((z.t - z.auf) * 5 + z.phase) * Math.min(3, z.hoehe * 0.02);
        } else if (z.t < z.gesamt) {
          var q2 = Math.min(1, (z.t - z.auf - z.halt) / z.ab);
          q2 = q2 * q2;
          z.y = z.sichtY + (z.verdecktY - z.sichtY) * q2;
        } else {
          weg = true;
        }
        z.sichtbar = (z.y - z.hoehe * 0.5) < kante - 4;
      } else if (z.verhalten === "ueberraschung" || z.verhalten === "vordergrund") {
        z.sichtbar = z.t < z.gesamt;
        if (z.t >= z.gesamt) weg = true;
      } else {
        z.x += z.vx * dt + z.kbX * dt;
        z.kbX *= Math.pow(0.002, dt);
        if (z.bewegung === "fliegen") {
          if (z.flugArt === "sturz") {
            if (z.t < z.sturzDauer) {
              var qs = Math.max(0, Math.min(1, z.t / Math.max(0.01, z.sturzDauer)));
              var es = 1 - Math.pow(1 - qs, 3);
              z.y = z.sturzStartY + (z.sturzZielY - z.sturzStartY) * es;
            } else {
              z.y = z.sturzZielY + Math.sin((z.t - z.sturzDauer) * 1.7 + z.phase) * 10 * F.skala;
            }
            z.y += z.kbY;
            z.kbY *= Math.pow(0.002, dt);
          } else if (z.flugArt === "zickzack") {
            z.zickTimer -= dt;
            if (z.zickTimer <= 0) {
              z.zickTimer = 0.34 + Math.random() * 0.32;
              z.zickVy = -(z.zickVy || 1) * (0.9 + Math.random() * 0.2);
              if (Math.random() < 0.32) z.vx = -z.vx;
            }
            z.y += (z.zickVy || 0) * dt + z.kbY;
            if (z.y <= z.yMin) { z.y = z.yMin; z.zickVy = Math.abs(z.zickVy || 100) * 0.9; }
            if (z.y >= z.yMax) { z.y = z.yMax; z.zickVy = -Math.abs(z.zickVy || 100) * 0.9; }
            z.kbY *= Math.pow(0.002, dt);
          } else if (z.flugArt === "schnell") {
            z.y = z.grundY + Math.sin(z.t * 2.2 + z.phase) * z.amp;
            z.y += z.kbY;
            z.kbY *= Math.pow(0.002, dt);
          } else if (z.flugArt === "nah") {
            z.y = z.grundY + Math.sin(z.t * 1.15 + z.phase) * z.amp;
            z.y += z.kbY;
            z.kbY *= Math.pow(0.002, dt);
          } else if (z.flugArt === "schwarm") {
            z.y = z.grundY + Math.sin(z.t * z.freq + z.phase) * z.amp;
            z.y += z.kbY;
            z.kbY *= Math.pow(0.002, dt);
          }           else if (z.bahn === "welle") z.y = z.grundY + Math.sin(z.t * z.freq + z.phase) * z.amp;
          else if (z.bahn === "bogen") z.y = z.grundY - Math.sin(Math.min(Math.PI, z.t * 0.85 + z.phase * 0.15)) * z.bogenAmp;
          else if (z.bahn === "diagonal") z.y = Math.max(z.yMin, Math.min(z.yMax, z.grundY + z.steig * z.t));
          else z.y = z.grundY + Math.sin(z.t * 1.1 + z.phase) * 6;
        } else if (z.bewegung === "huepfen") {
          var h = Math.abs(Math.sin(z.t * 2.1 + z.phase));
          z.y = z.grundY - h * Math.min(110, F.hoehe * 0.18) * (0.7 + z.tiefenAnteil * 0.4);
        } else if (z.bewegung === "schweben") {
          z.y = z.grundY + Math.sin(z.t * 1.25 + z.phase) * 20;
        } else if (z.bewegung === "laufen") {
          z.y = z.grundY + Math.sin(z.t * 7 + z.phase) * 2;
        }
        z.y += z.kbY;
        z.kbY *= Math.pow(0.002, dt);
        z.sichtbar = true;
        if (z.maxFlugZeit && z.t > z.maxFlugZeit) weg = true;
        var randBreite = z.flugArt === "schwarm" ? z.breite * 6 : z.breite * 1.5;
        if (z.x < -randBreite || z.x > F.breite + randBreite) weg = true;
      }
      if (weg) {
        if (z.boss) spiel.bossAktiv = false;
        if (z.boss || z.bonus === "munition" || z.bonus === "multiplikator") {
          if (z.boss) spiel.letzterBoss = spiel.zeit;
        } else {
          spiel.combo = 0;
          spiel.comboTimer = 0;
          if (spiel.p2) { spiel.p2.combo = 0; spiel.p2.comboTimer = 0; }
          if (spiel.modusId === "endlos" && z.verhalten !== "vordergrund" && !z.ueberraschung) {
            spiel.leben--;
            partikelStoss(z.x, Math.min(z.y, deckungsKante(z.x)), "rauch", 4, 0.5, 0.8);
          }
        }
        spiel.ziele.splice(n, 1);
      }
    }
    aktualisiereGags(dt);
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
    for (var a = spiel.abgaenge.length - 1; a >= 0; a--) {
      var ab = spiel.abgaenge[a];
      ab.t += dt;
      ab.x += ab.vx * dt;
      ab.y += ab.vy * dt;
      ab.vy += 420 * dt;
      ab.dreh += ab.drehGeschw * dt;
      if (ab.t >= ab.dauer) spiel.abgaenge.splice(a, 1);
    }
    for (var r = spiel.ringe.length - 1; r >= 0; r--) {
      spiel.ringe[r].t += dt;
      if (spiel.ringe[r].t >= spiel.ringe[r].dauer) spiel.ringe.splice(r, 1);
    }
    for (var m = spiel.marker.length - 1; m >= 0; m--) {
      spiel.marker[m].t += dt;
      if (spiel.marker[m].t >= spiel.marker[m].dauer) spiel.marker.splice(m, 1);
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
    var grenze = 240;
    for (var n = 0; n < anzahl; n++) {
      if (spiel.partikel.length >= grenze) break;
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

  function rundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  function zeichneSzene(now) {
    if (!ctx || !spiel) return;
    var w = spiel.welt;
    ctx.clearRect(0, 0, F.breite, F.hoehe);
    var bg = I.lader.bild(backgroundPfad() || w.hintergrund);
    if (!zeichneCover(bg, spiel.zeit * 0.12)) {
      var g = ctx.createLinearGradient(0, 0, 0, F.hoehe);
      g.addColorStop(0, w.farben.dunkel);
      g.addColorStop(1, w.farben.panel);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, F.breite, F.hoehe);
    }

    /* Licht, Dunst und schwebende Partikel für Tiefe und Atmosphäre */
    zeichneAtmosphaere();

    /* Umlaufende Atmosphäre hinter den Zielen */
    zeichneAmbiente();

    /* Ziele: weit entfernte zuerst, nahe Ziele überdecken sie. Die großen
       Vordergrundziele kommen erst nach Deckung und Verstecken. */
    var ziele = spiel.ziele.slice().sort(function (a, b) {
      return (a.tiefe - b.tiefe) || (a.grundY - b.grundY);
    });
    ziele.forEach(function (z) { if (z.verhalten !== "vordergrund") zeichneZiel(z, now); });
    zeichneBossAngriffe();

    /* Abschussreaktionen fallen hinter die Deckung */
    zeichneAbgaenge(false);

    /* Vordergrund (Deckung) */
    var fg = I.lader.bild(w.vordergrund);
    if (fg && fg.naturalWidth) {
      /* Die Deckung hat eine feste, konfigurierte Kante. So stimmen Bild und
         Trefferprüfung überein: unterhalb der Kante ist das Ziel verdeckt. */
      var fh = Math.max(64, F.hoehe - F.deckungY + 6);
      ctx.drawImage(fg, -F.breite * 0.02, F.deckungY - 2, F.breite * 1.04, fh);
    }

    /* Eigene Verstecke (Büsche, Steine, Kisten, Stämme) liegen vor den
       Zielen und verdecken sie sauber an ihrer jeweiligen Oberkante. */
    zeichneVerstecke(now);

    /* Überraschend auftauchende Nahziele liegen ganz vorne. */
    ziele.forEach(function (z) { if (z.verhalten === "vordergrund") zeichneZiel(z, now); });
    zeichneAbgaenge(true);
    zeichneBossAbgang(now);
    zeichneGags();

    zeichneRinge();
    zeichneSpuren();
    zeichnePartikel();
    zeichneMarker();
    zeichneTexte();
    var gastModus = online.aktiv && online.rolle === "guest";
    if (laeuft && !pausiert && !beendet) zeichneWaffe(now, gastModus ? online.p1Ziel : zeiger);
    if (coopAktiv()) {
      if (laeuft && !pausiert && !beendet) {
        var z1 = gastModus ? online.p1Ziel : zeiger;
        if (z1 && z1.imFeld) zeichneFadenkreuz(z1.x, z1.y, 0);
        if (zeiger2 && zeiger2.imFeld) zeichneFadenkreuz(zeiger2.x, zeiger2.y, 1);
      }
    } else if (zeiger.imFeld && laeuft && !pausiert && !beendet) {
      zeichneFadenkreuz(zeiger.x, zeiger.y);
    }
    if (spiel.bossWarnung > 0) zeichneBossWarnung();
    if (spiel.levelWechsel > 0) zeichneLevelWechsel();
    if (spiel.modusId === "endlos" && spiel.leben <= 0 && !beendet) zeichneEndeHinweis();
  }

  function zeichneAtmosphaere() {
    var t = spiel.zeit;
    var id = spiel.weltId;
    ctx.save();
    var gradKey = id + ":" + Math.round(F.breite) + "x" + Math.round(F.hoehe);
    var gradCache = atmoGrad[gradKey];
    if (!gradCache) {
      gradCache = {};
      if (id === "normal") {
        var gsx = F.breite * 0.84, gsy = F.hoehe * 0.12;
        gradCache.grad = ctx.createRadialGradient(gsx, gsy, 0, gsx, gsy, F.breite * 0.75);
        gradCache.grad.addColorStop(0, "rgba(255,244,190,.20)");
        gradCache.grad.addColorStop(0.45, "rgba(255,230,150,.06)");
        gradCache.grad.addColorStop(1, "rgba(255,230,150,0)");
      } else if (id === "buben") {
        var gmx = F.breite * 0.81, gmy = F.hoehe * 0.17;
        gradCache.grad = ctx.createRadialGradient(gmx, gmy, 0, gmx, gmy, F.breite * 0.55);
        gradCache.grad.addColorStop(0, "rgba(220,230,255,.16)");
        gradCache.grad.addColorStop(0.5, "rgba(150,180,220,.05)");
        gradCache.grad.addColorStop(1, "rgba(150,180,220,0)");
      } else {
        gradCache.grad = ctx.createLinearGradient(0, 0, F.breite, F.hoehe);
        gradCache.grad.addColorStop(0, "rgba(255,190,225,.10)");
        gradCache.grad.addColorStop(0.5, "rgba(190,220,255,.05)");
        gradCache.grad.addColorStop(1, "rgba(255,235,170,.10)");
      }
      atmoGrad[gradKey] = gradCache;
    }
    if (id === "normal") {
      var sx = F.breite * 0.84, sy = F.hoehe * 0.12;
      ctx.fillStyle = gradCache.grad;
      ctx.fillRect(0, 0, F.breite, F.hoehe);
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = "#fff3c4";
      for (var i = 0; i < 3; i++) {
        var off = Math.sin(t * 0.18 + i * 1.7) * 18;
        ctx.beginPath();
        ctx.moveTo(sx + off, sy);
        ctx.lineTo(sx - F.breite * 0.55 + off + i * F.breite * 0.18, F.hoehe);
        ctx.lineTo(sx - F.breite * 0.38 + off + i * F.breite * 0.18, F.hoehe);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#fff6c8";
      for (var p = 0; p < 14; p++) {
        var px = ((p * 137.5 + t * (8 + (p % 4) * 3)) % (F.breite + 40)) - 20;
        var py = (p * 83.7 + Math.sin(t * 0.6 + p) * 18) % (F.hoehe * 0.72) + 20;
        ctx.globalAlpha = 0.18 + 0.12 * Math.sin(t * 1.3 + p);
        ctx.beginPath();
        ctx.arc(px, py, 1.4 + (p % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === "buben") {
      ctx.fillStyle = gradCache.grad;
      ctx.fillRect(0, 0, F.breite, F.hoehe);
      ctx.fillStyle = "#9fc3c0";
      for (var f = 0; f < 4; f++) {
        var fx = ((t * (10 + f * 4) + f * F.breite * 0.31) % (F.breite + 300)) - 150;
        ctx.globalAlpha = 0.05 + f * 0.012;
        ctx.beginPath();
        ctx.ellipse(fx, F.deckungY - 40 - f * 28, F.breite * 0.28, 26 + f * 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#d8f08a";
      for (var q = 0; q < 10; q++) {
        var qx = ((q * 191 + Math.sin(t * 0.5 + q) * 30 + t * 6) % (F.breite + 20)) - 10;
        var qy = F.hoehe * 0.35 + ((q * 67) % (F.hoehe * 0.38)) + Math.sin(t * 1.1 + q) * 12;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + q);
        ctx.beginPath();
        ctx.arc(qx, qy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = gradCache.grad;
      ctx.fillRect(0, 0, F.breite, F.hoehe);
      ctx.fillStyle = "#fff6c8";
      for (var s = 0; s < 16; s++) {
        var sx2 = ((s * 149 + t * (7 + (s % 3) * 4)) % (F.breite + 30)) - 15;
        var sy2 = (s * 97 + Math.sin(t * 0.7 + s * 1.3) * 22) % (F.hoehe * 0.75) + 15;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.6 + s);
        ctx.beginPath();
        ctx.arc(sx2, sy2, 1.2 + (s % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function zeichneFlugSpur(z) {
    if (!ctx || !spiel || z.verhalten !== "flug" || z.boss) return;
    var art = z.flugArt;
    if (art !== "schnell" && art !== "sturz" && art !== "zickzack" && art !== "schwarm" && art !== "nah") return;
    var farbe = spiel.welt.farben.akzent || "#f0c96b";
    var dir = (z.vx || z.richtung) >= 0 ? -1 : 1;
    ctx.save();
    ctx.strokeStyle = farbe;
    ctx.lineCap = "round";
    if (art === "schnell") {
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = Math.max(2, 2.4 * F.skala);
      for (var i = 0; i < 3; i++) {
        var laenge = Math.min(120 * F.skala, z.breite * (1.15 + i * 0.22));
        var oy = (i - 1) * z.hoehe * 0.2;
        ctx.beginPath();
        ctx.moveTo(z.x + dir * z.breite * 0.35, z.y + oy);
        ctx.lineTo(z.x + dir * (z.breite * 0.35 + laenge), z.y + oy);
        ctx.stroke();
      }
    } else if (art === "sturz") {
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = Math.max(1.6, 2 * F.skala);
      if (z.t < z.sturzDauer) {
        var dx = z.vx >= 0 ? -1 : 1;
        for (var s = 0; s < 3; s++) {
          ctx.beginPath();
          ctx.moveTo(z.x + dx * z.breite * (0.1 + s * 0.18), z.y - z.hoehe * (0.15 + s * 0.14));
          ctx.lineTo(z.x + dx * z.breite * (0.55 + s * 0.22), z.y - z.hoehe * (0.62 + s * 0.2));
          ctx.stroke();
        }
      } else {
        for (var s2 = 0; s2 < 2; s2++) {
          var ly = (s2 - 0.5) * z.hoehe * 0.22;
          ctx.beginPath();
          ctx.moveTo(z.x + dir * z.breite * 0.32, z.y + ly);
          ctx.lineTo(z.x + dir * z.breite * 0.95, z.y + ly);
          ctx.stroke();
        }
      }
    } else if (art === "zickzack") {
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = Math.max(1.6, 2 * F.skala);
      ctx.beginPath();
      var px = z.x + dir * z.breite * 0.4;
      var py = z.y + Math.sin(z.t * 11 + z.phase) * z.amp * 0.8;
      ctx.moveTo(px, py);
      for (var k = 1; k <= 4; k++) {
        ctx.lineTo(z.x + dir * (z.breite * 0.4 + k * z.breite * 0.38), z.y + Math.sin((z.t - k * 0.07) * 11 + z.phase) * z.amp * 0.9 * (k % 2 ? -1 : 1));
      }
      ctx.stroke();
    } else if (art === "schwarm") {
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = Math.max(1.4, 1.8 * F.skala);
      ctx.beginPath();
      ctx.moveTo(z.x + dir * z.breite * 0.4, z.y);
      ctx.lineTo(z.x + dir * z.breite * 1.15, z.y + Math.sin(z.t * 4 + z.phase) * 6);
      ctx.stroke();
    } else if (art === "nah") {
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = Math.max(2.5, 4 * F.skala);
      for (var n = 0; n < 2; n++) {
        var ny = (n - 0.5) * z.hoehe * 0.3;
        ctx.beginPath();
        ctx.moveTo(z.x + dir * z.breite * 0.42, z.y + ny);
        ctx.lineTo(z.x + dir * z.breite * 0.78, z.y + ny);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function zeichneStern(cx, cy, r, spitzen, innen) {
    ctx.beginPath();
    for (var i = 0; i < spitzen * 2; i++) {
      var rad = i % 2 ? r * (innen || 0.45) : r;
      var a = -Math.PI / 2 + i * Math.PI / spitzen;
      var px = cx + Math.cos(a) * rad;
      var py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function zeichneBossAura(x, y, w, h, z, now) {
    var k = spiel.bossKampf || {};
    var phase = k.phase || 1;
    var farbe = spiel.welt.farben.akzent || "#f0c96b";
    var phaseFarbe = phase >= 3 ? "#ff6a8a" : (phase === 2 ? "#ffb347" : farbe);
    var puls = 0.5 + 0.5 * Math.sin(now / 300);
    ctx.save();
    ctx.translate(x, y);
    var g = ctx.createRadialGradient(0, 0, w * 0.12, 0, 0, w * 0.78);
    g.addColorStop(0, phaseFarbe);
    g.addColorStop(0.45, phaseFarbe + "55");
    g.addColorStop(1, phaseFarbe + "00");
    ctx.globalAlpha = 0.34 + 0.12 * puls;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.78, 0, Math.PI * 2);
    ctx.fill();
    if (phase >= 2) {
      ctx.globalAlpha = 0.26 + 0.12 * puls;
      ctx.strokeStyle = phaseFarbe;
      ctx.lineWidth = Math.max(2, w * 0.014);
      for (var r = 0; r < 2; r++) {
        ctx.beginPath();
        ctx.arc(0, 0, w * (0.46 + r * 0.11) + Math.sin(now / 420 + r) * 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.9;
    if (spiel.weltId === "normal") {
      /* Sonnengelbe Federstrahlen hinter dem Farmhahn */
      for (var i = 0; i < 10; i++) {
        var a = now / 2800 + i * Math.PI / 5;
        var r1 = w * 0.46;
        var r2 = w * (0.58 + 0.05 * Math.sin(now / 260 + i));
        ctx.strokeStyle = phaseFarbe;
        ctx.lineWidth = Math.max(3, w * 0.018);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.78);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2 * 0.78);
        ctx.stroke();
      }
    } else if (spiel.weltId === "buben") {
      /* Gruselige Flammen und kleine Geisteraugen */
      for (var b = 0; b < 7; b++) {
        var ab = now / 1900 + b * Math.PI * 2 / 7;
        var bx = Math.cos(ab) * w * 0.52;
        var by = Math.sin(ab) * h * 0.46;
        var fl = w * (0.035 + 0.014 * Math.sin(now / 170 + b));
        ctx.fillStyle = phase >= 2 ? "#ff8a6a" : "#9dffb0";
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(now / 220 + b);
        ctx.beginPath();
        ctx.moveTo(bx, by - fl * 1.9);
        ctx.quadraticCurveTo(bx + fl, by - fl * 0.4, bx, by + fl);
        ctx.quadraticCurveTo(bx - fl, by - fl * 0.4, bx, by - fl * 1.9);
        ctx.fill();
      }
      ctx.fillStyle = "#f2ffb8";
      for (var e = 0; e < 3; e++) {
        var ea = -now / 2400 + e * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ea) * w * 0.4, Math.sin(ea) * h * 0.35, w * 0.022, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      /* Schwebende Herzen und Sternchen der Traumkönigin */
      for (var s = 0; s < 8; s++) {
        var as = now / 2200 + s * Math.PI / 4;
        var sx = Math.cos(as) * w * 0.5;
        var sy = Math.sin(as) * h * 0.44;
        ctx.globalAlpha = 0.72 + 0.2 * Math.sin(now / 230 + s);
        if (s % 2 === 0) {
          ctx.fillStyle = phase >= 3 ? "#ff8ab5" : "#fff0a8";
          zeichneStern(sx, sy, w * 0.055, 5, 0.45);
          ctx.fill();
        } else {
          ctx.fillStyle = "#ffb4d6";
          ctx.beginPath();
          ctx.arc(sx - w * 0.018, sy, w * 0.024, 0, Math.PI * 2);
          ctx.arc(sx + w * 0.018, sy, w * 0.024, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function zeichneBossKrone(z, now) {
    if (!ctx) return;
    var k = spiel.bossKomp || spiel.bossKampf || {};
    var farbe = spiel.welt.farben.akzent || "#f0c96b";
    var kroneFarbe = spiel.weltId === "buben" ? "#b58cff" : (spiel.weltId === "maedchen" ? "#fff0a8" : "#ffd84a");
    var oben = z.y - z.hoehe * 0.43;
    ctx.save();
    ctx.translate(z.x, oben);
    if (spiel.weltId === "normal") {
      ctx.fillStyle = kroneFarbe;
      ctx.strokeStyle = "#7a4a0c";
      ctx.lineWidth = Math.max(1.5, z.breite * 0.008);
      ctx.beginPath();
      ctx.moveTo(-z.breite * 0.12, 0);
      ctx.lineTo(-z.breite * 0.15, -z.hoehe * 0.1);
      ctx.lineTo(-z.breite * 0.06, -z.hoehe * 0.045);
      ctx.lineTo(0, -z.hoehe * 0.14);
      ctx.lineTo(z.breite * 0.06, -z.hoehe * 0.045);
      ctx.lineTo(z.breite * 0.15, -z.hoehe * 0.1);
      ctx.lineTo(z.breite * 0.12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (spiel.weltId === "buben") {
      ctx.fillStyle = kroneFarbe;
      ctx.globalAlpha = 0.9;
      for (var i = -2; i <= 2; i++) {
        var bx = i * z.breite * 0.055;
        var bh = z.hoehe * (0.055 + (2 - Math.abs(i)) * 0.032);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.quadraticCurveTo(bx + z.breite * 0.035, -bh * 0.7, bx, -bh);
        ctx.quadraticCurveTo(bx - z.breite * 0.035, -bh * 0.7, bx, 0);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = kroneFarbe;
      ctx.strokeStyle = "#b77ab8";
      ctx.lineWidth = Math.max(1.5, z.breite * 0.008);
      zeichneStern(0, -z.hoehe * 0.105, z.hoehe * 0.08, 5, 0.45);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff9ecb";
      [-0.11, 0.11].forEach(function (fx) {
        ctx.beginPath();
        ctx.arc(fx * z.breite, -z.hoehe * 0.03, z.hoehe * 0.035, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  }

  function zeichneBossAngriffe() {
    if (!ctx || !spiel || !spiel.bossAngriffe) return;
    spiel.bossAngriffe.forEach(function (a) {
      var leben = Math.max(0, Math.min(1, 1 - a.t / a.leben));
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.dreh);
      ctx.globalAlpha = Math.max(0.1, leben);
      var f = a.farbe || "#ffd84a";
      if (a.art === "feder") {
        ctx.fillStyle = "#fff2cc";
        ctx.strokeStyle = "#9c6b2f";
        ctx.lineWidth = Math.max(1.4, a.groesse * 0.09);
        ctx.beginPath();
        ctx.ellipse(0, 0, a.groesse * 0.95, a.groesse * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-a.groesse * 0.8, 0);
        ctx.lineTo(a.groesse * 0.85, 0);
        ctx.stroke();
      } else if (a.art === "geist") {
        ctx.fillStyle = spiel.bossKampf && spiel.bossKampf.phase >= 2 ? "#ffb3a0" : "#c8b3ff";
        ctx.strokeStyle = "#3e2a5a";
        ctx.lineWidth = Math.max(1.4, a.groesse * 0.09);
        ctx.beginPath();
        ctx.arc(0, -a.groesse * 0.22, a.groesse * 0.62, Math.PI, 0);
        ctx.lineTo(a.groesse * 0.62, a.groesse * 0.46);
        ctx.lineTo(a.groesse * 0.3, a.groesse * 0.24);
        ctx.lineTo(0, a.groesse * 0.46);
        ctx.lineTo(-a.groesse * 0.3, a.groesse * 0.24);
        ctx.lineTo(-a.groesse * 0.62, a.groesse * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#25212a";
        ctx.beginPath();
        ctx.arc(-a.groesse * 0.22, -a.groesse * 0.2, a.groesse * 0.1, 0, Math.PI * 2);
        ctx.arc(a.groesse * 0.22, -a.groesse * 0.2, a.groesse * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = spiel.bossKampf && spiel.bossKampf.phase >= 2 ? "#ffe47a" : "#fff0a8";
        ctx.strokeStyle = "#b77ab8";
        ctx.lineWidth = Math.max(1.4, a.groesse * 0.08);
        zeichneStern(0, 0, a.groesse * 0.85, 5, 0.45);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffffb0";
        ctx.beginPath();
        ctx.arc(0, 0, a.groesse * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function zeichneBossAbgang(now) {
    var a = spiel && spiel.bossAbgang;
    if (!ctx || !a || !a.aktiv) return;
    var p = Math.max(0, Math.min(1, a.t / a.dauer));
    var frames = (a.typ && a.typ.dateien) || [];
    var bild = frames.length ? I.lader.bild(frames[Math.floor(now / 120) % frames.length]) : null;
    var x = a.x + Math.sin(a.t * 9) * (1 - p) * 34 * F.skala * (a.richtung || 1);
    var y = a.y + p * p * F.hoehe * 0.22 + 30 * p;
    var dreh = a.t * 2.4 * (a.richtung || 1);
    var sk = Math.max(0.25, 1 - p * 0.25 + Math.sin(a.t * 16) * 0.035);
    var farbe = a.farbe || "#ffe08a";
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.max(0.2, 1 - p * 0.72);
    var g = ctx.createRadialGradient(0, 0, 10, 0, 0, a.breite * 0.7);
    g.addColorStop(0, "#fff0b8cc");
    g.addColorStop(0.5, farbe + "66");
    g.addColorStop(1, farbe + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, a.breite * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = farbe;
    ctx.lineWidth = 3;
    for (var r = 0; r < 2; r++) {
      ctx.globalAlpha = Math.max(0, 0.6 - p * 0.5 - r * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, a.breite * (0.22 + p * 0.55 + r * 0.08), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0.2, 1 - p * 0.72);
    ctx.rotate(dreh);
    ctx.scale(sk, sk);
    if (z_bildDa(bild)) ctx.drawImage(bild, -a.breite / 2, -a.hoehe / 2, a.breite, a.hoehe);
    else zeichnePlatzhalter(-a.breite / 2, -a.hoehe / 2, a.breite, a.hoehe, farbe);
    ctx.restore();
    /* Sterne und Konfetti wirbeln um den stürzenden Boss */
    ctx.save();
    ctx.translate(x, y);
    for (var i = 0; i < 10; i++) {
      var w = a.t * (2.1 + (i % 3) * 0.7) + i * 1.7;
      var rad = a.breite * (0.28 + p * 0.42 + (i % 4) * 0.07);
      var sx = Math.cos(w) * rad;
      var sy = Math.sin(w * 1.2) * rad * 0.7 + p * 40;
      ctx.globalAlpha = Math.max(0, 0.9 - p * 0.7);
      ctx.fillStyle = i % 3 === 0 ? "#ff9ecb" : (i % 3 === 1 ? "#ffe47a" : "#8ee7ff");
      zeichneStern(sx, sy, 8 + (i % 3) * 2, i % 2 ? 5 : 4, 0.42);
      ctx.fill();
    }
    ctx.restore();
  }

  function z_bildDa(b) { return Boolean(b && b.naturalWidth); }

  function zeichneGags() {
    if (!ctx || !spiel) return;
    /* Tortenflug: deutlich erkennbare Sahnetorte mit Teller und Kirsche */
    (spiel.gagWuerfe || []).forEach(function (g) {
      var sk = Math.max(0.78, F.skala) * 1.12;
      var tr = 16 * sk;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.dreh);
      ctx.fillStyle = "rgba(0,0,0,.2)";
      ctx.beginPath();
      ctx.ellipse(2 * sk, 5 * sk, tr * 1.35, tr * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      /* Teller */
      ctx.fillStyle = "#f7f2e8";
      ctx.strokeStyle = "#7d6a52";
      ctx.lineWidth = Math.max(1.4, 1.8 * sk);
      ctx.beginPath();
      ctx.ellipse(0, 5 * sk, tr * 1.5, tr * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      /* Biskuitboden */
      ctx.fillStyle = "#e2b36d";
      ctx.strokeStyle = "#7a4a1c";
      ctx.lineWidth = Math.max(1.6, 2.2 * sk);
      ctx.beginPath();
      ctx.ellipse(0, 1 * sk, tr * 1.16, tr * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      /* Sahneschicht */
      ctx.fillStyle = "#fffaf1";
      ctx.beginPath();
      ctx.ellipse(0, -2 * sk, tr * 1.1, tr * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      /* Erdbeerschicht */
      ctx.fillStyle = "#ff8f9f";
      ctx.beginPath();
      ctx.ellipse(0, -5 * sk, tr * 1.0, tr * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      /* Sahnehaufe */
      ctx.fillStyle = "#fffdf7";
      ctx.beginPath();
      ctx.arc(-tr * 0.45, -tr * 0.36, tr * 0.34, 0, Math.PI * 2);
      ctx.arc(0, -tr * 0.52, tr * 0.4, 0, Math.PI * 2);
      ctx.arc(tr * 0.45, -tr * 0.36, tr * 0.34, 0, Math.PI * 2);
      ctx.fill();
      /* Kirsche */
      ctx.fillStyle = "#e8344e";
      ctx.strokeStyle = "#741526";
      ctx.beginPath();
      ctx.arc(0, -tr * 0.98, tr * 0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#3f6b2a";
      ctx.lineWidth = Math.max(1.2, 1.6 * sk);
      ctx.beginPath();
      ctx.moveTo(0, -tr * 1.2);
      ctx.quadraticCurveTo(tr * 0.28, -tr * 1.52, tr * 0.5, -tr * 1.38);
      ctx.stroke();
      /* Streusel */
      ctx.fillStyle = "#ffd23f";
      ctx.fillRect(-tr * 0.62, -tr * 0.3, 3 * sk, 3 * sk);
      ctx.fillStyle = "#7fe7ff";
      ctx.fillRect(tr * 0.3, -tr * 0.54, 3 * sk, 3 * sk);
      ctx.fillStyle = "#b6ff8a";
      ctx.fillRect(-tr * 0.08, -tr * 0.5, 3 * sk, 3 * sk);
      ctx.restore();
    });
    /* Wasserstrahl der Quietschente */
    (spiel.wasserStrahlen || []).forEach(function (st) {
      var p = Math.max(0, Math.min(1, st.t / Math.max(0.01, st.dauer)));
      var wachstum = Math.min(1, st.t / 0.07);
      var alpha = p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 1;
      var sk = Math.max(0.78, F.skala);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      var vx = st.x2 - st.x1, vy = st.y2 - st.y1;
      var len = st.laenge * wachstum;
      var dl = Math.sqrt(vx * vx + vy * vy) || 1;
      var ux = vx / dl, uy = vy / dl;
      var px = -uy, py = ux;
      var ex = st.x1 + ux * len, ey = st.y1 + uy * len;
      function strahlLinie(offset, wellenAmp, wellenFreq, zeit, farbe, breite) {
        ctx.strokeStyle = farbe;
        ctx.lineWidth = breite;
        ctx.beginPath();
        var schritte = 9;
        for (var q = 0; q <= schritte; q++) {
          var f = q / schritte;
          var seit = offset + Math.sin(f * wellenFreq + zeit) * wellenAmp * f;
          var x = st.x1 + ux * len * f + px * seit;
          var y = st.y1 + uy * len * f + py * seit;
          if (q === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      strahlLinie(0, 3 * sk, 15, st.t * 26 + st.phase, "rgba(20,70,110,.35)", 17 * sk);
      strahlLinie(0, 3 * sk, 15, st.t * 26 + st.phase, "#6fd6ff", 11 * sk);
      strahlLinie(-2.4 * sk, 4.5 * sk, 19, st.t * 31 + 1.2, "#c9f3ff", 4.6 * sk);
      strahlLinie(2.6 * sk, 3.2 * sk, 13, st.t * 24 + 2.4, "#ffffffcc", 2.4 * sk);
      /* Tropfen entlang des Strahls */
      ctx.fillStyle = "#b8eeff";
      for (var d = 0; d < 6; d++) {
        var f2 = ((d / 6) + (st.t * 2.2 + st.phase * 0.1)) % 1;
        if (f2 > wachstum) continue;
        var seit2 = Math.sin(f2 * 17 + st.t * 30 + d) * 6 * sk;
        ctx.beginPath();
        ctx.arc(st.x1 + ux * len * f2 + px * seit2, st.y1 + uy * len * f2 + py * seit2, (2.2 + (d % 3)) * sk, 0, Math.PI * 2);
        ctx.fill();
      }
      /* Spritzkranz am Strahlende */
      var spr = (0.7 + 0.5 * Math.sin(st.t * 34 + st.phase)) * 12 * sk;
      ctx.strokeStyle = "rgba(210,245,255,.86)";
      ctx.lineWidth = 2.4 * sk;
      ctx.beginPath();
      ctx.arc(ex, ey, spr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#d8f7ff";
      for (var t2 = 0; t2 < 5; t2++) {
        var wa = st.phase + t2 * 1.256 + st.t * 9;
        ctx.beginPath();
        ctx.arc(ex + Math.cos(wa) * spr * 1.25, ey + Math.sin(wa) * spr * 0.9, 3.2 * sk, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    /* Treffer- und Aufprallspritzer */
    (spiel.gagSpritzer || []).forEach(function (s) {
      var z = null;
      if (s.zielId) {
        for (var i = 0; i < spiel.ziele.length; i++) {
          if (spiel.ziele[i] && spiel.ziele[i].id === s.zielId) { z = spiel.ziele[i]; break; }
        }
      }
      var px = z ? z.x : s.x;
      var py = z ? z.y : s.y;
      var p = Math.max(0, Math.min(1, s.t / Math.max(0.01, s.dauer)));
      var alpha = p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32);
      var breite = z ? z.breite : 80;
      var hoehe = z ? z.hoehe : 70;
      var sk = Math.max(0.78, F.skala);
      ctx.save();
      ctx.translate(px, py);
      ctx.globalAlpha = alpha;
      if (s.art === "torte") {
        /* Sahneklecks mit Tropfen und Tortenstücken */
        var rad = (s.radius || 150 * sk) * (0.35 + 0.65 * Math.min(1, p * 2.8));
        var sahne = spiel.weltId === "buben" ? "#e6ffc4" : (spiel.weltId === "maedchen" ? "#fff0f7" : "#fffaf1");
        ctx.rotate(Math.sin(s.phase) * 0.14);
        ctx.fillStyle = "rgba(0,0,0,.14)";
        ctx.beginPath();
        ctx.ellipse(0, 8 * sk, rad * 0.72, rad * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sahne;
        ctx.strokeStyle = "rgba(70,45,25,.38)";
        ctx.lineWidth = Math.max(1.6, 2.2 * sk);
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * 0.68, rad * 0.33, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (var d = 0; d < 7; d++) {
          var dw = (d / 6 - 0.5) * 2;
          var dx = dw * rad * 0.56;
          var dl = rad * (0.16 + 0.1 * Math.sin(p * 5 + d * 1.7));
          ctx.fillStyle = sahne;
          ctx.beginPath();
          ctx.ellipse(dx, rad * 0.18, Math.max(5, rad * 0.065), dl, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        /* Tortenstücke und Krümel */
        for (var q = 0; q < 9; q++) {
          var wa = s.phase + q * 2.39996;
          var rr = rad * (0.35 + 0.45 * p) * (0.6 + (q % 4) * 0.14);
          var qx = Math.cos(wa) * rr;
          var qy = Math.sin(wa) * rr * 0.58 + p * p * rad * 0.22;
          if (q % 3 === 0) {
            ctx.save();
            ctx.translate(qx, qy);
            ctx.rotate(wa + p * 4);
            ctx.fillStyle = "#e2b36d";
            ctx.strokeStyle = "#7a4a1c";
            ctx.lineWidth = 1.6 * sk;
            ctx.beginPath();
            ctx.moveTo(-8 * sk, 5 * sk);
            ctx.lineTo(8 * sk, 5 * sk);
            ctx.lineTo(0, -7 * sk);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#fffaf1";
            ctx.beginPath();
            ctx.arc(0, -4 * sk, 3.4 * sk, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            ctx.fillStyle = q % 3 === 1 ? "#f0c47b" : "#fff6e6";
            ctx.beginPath();
            ctx.arc(qx, qy, Math.max(2.5, rad * 0.032) * (1 + (q % 3) * 0.24), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = "#e8344e";
        ctx.beginPath();
        ctx.arc(rad * 0.12, -rad * 0.16, Math.max(5, rad * 0.075), 0, Math.PI * 2);
        ctx.fill();
      } else if (s.art === "konfetti") {
        var palette = spiel.weltId === "buben" ? ["#8ee36f", "#b58cff", "#57f0ff", "#ff6a8a", "#ffe47a"] :
          (spiel.weltId === "maedchen" ? ["#ffb4d6", "#b98cf5", "#fff0a8", "#8fd8ff", "#ff8fbd"] :
            ["#ffd23f", "#ff7b5c", "#6fd8e8", "#8fd158", "#ff8fb8"]);
        var basis = Math.min(breite, 180);
        for (var k = 0; k < 18; k++) {
          var a = s.phase + k * 2.39996;
          var rK = (0.2 + 0.6 * p) * basis * (0.65 + (k % 3) * 0.16);
          var cx2 = Math.cos(a) * rK;
          var cy2 = Math.sin(a) * rK * 0.7 + p * p * 45;
          ctx.save();
          ctx.translate(cx2, cy2);
          ctx.rotate(a + p * 7);
          ctx.fillStyle = palette[k % palette.length];
          if (k % 3 === 0) {
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(2.5, basis * 0.018), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-basis * 0.028, -basis * 0.014, basis * 0.056, basis * 0.028);
          }
          ctx.restore();
        }
      } else {
        /* Wasserspritzer */
        var wRad = (s.radius || 16 * sk) * (0.5 + p * 1.15);
        ctx.fillStyle = "rgba(150,225,255,.78)";
        ctx.strokeStyle = "rgba(235,250,255,.9)";
        ctx.lineWidth = Math.max(1.2, 1.8 * sk);
        ctx.beginPath();
        ctx.ellipse(0, 0, wRad, wRad * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (var wq = 0; wq < 6; wq++) {
          var winkel = s.phase + wq * 1.047 + p * 2;
          var wr = wRad * (1.1 + (wq % 3) * 0.22);
          ctx.fillStyle = wq % 2 ? "#dff7ff" : "#8fdcff";
          ctx.beginPath();
          ctx.arc(Math.cos(winkel) * wr, Math.sin(winkel) * wr * 0.72 - p * p * 10, (2.4 + (wq % 3)) * sk, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  function zeichneZiel(z, now) {
    if (z.versteckt) return;
    var frames = z.typ.dateien || [];
    var bild = frames.length ? I.lader.bild(frames[Math.floor(now / (z.frameMs || 135) + z.seed) % frames.length]) : null;
    var w = z.breite;
    var h = z.hoehe;
    var x = z.x;
    var y = z.y;
    var istVersteck = z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf";
    if (z.boss) zeichneBossAura(x, y, w, h, z, now);
    if (!z.boss) zeichneFlugSpur(z);
    if (!istVersteck) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0," + (0.08 + z.tiefenAnteil * 0.1).toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(x, Math.min(F.hoehe - 4, z.grundY + h * 0.36), w * 0.34, h * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (istVersteck) {
      /* Hervorschauende Ziele werden am Rand ihres eigenen Verstecks
         beschnitten – nicht am gesamten Bildschirm. */
      var v = versteckFuer(z);
      if (v) {
        ctx.beginPath();
        ctx.rect(v.x - v.breite * 0.56, 0, v.breite * 1.12, v.oben + 2);
        ctx.clip();
      } else {
        ctx.beginPath();
        ctx.rect(0, 0, F.breite, F.deckungY + 2);
        ctx.clip();
      }
    }
    ctx.translate(x, y);
    var sk = 1;
    var alpha = 0.84 + 0.16 * z.tiefenAnteil;
    if (z.verhalten === "ueberraschung") {
      if (z.t < z.auf) {
        var qa = z.t / z.auf;
        sk = 0.25 + 0.75 * (1 - Math.pow(1 - qa, 3));
      } else if (z.t > z.auf + z.halt) {
        var qb = Math.min(1, (z.t - z.auf - z.halt) / z.ab);
        sk = 1 - 0.72 * qb * qb;
        alpha *= 1 - qb * 0.65;
      }
    } else if (z.verhalten === "vordergrund") {
      if (z.t < z.auf) {
        var qv = Math.max(0, Math.min(1, z.t / z.auf));
        sk = 0.42 + 0.58 * (1 - Math.pow(1 - qv, 3));
        alpha *= 0.35 + 0.65 * qv;
      } else if (z.t > z.auf + z.halt) {
        var qz = Math.min(1, (z.t - z.auf - z.halt) / z.ab);
        sk = 1 - 0.2 * qz;
        alpha *= 1 - qz * 0.82;
      } else {
        sk = 1 + Math.sin((z.t - z.auf) * 9 + z.phase) * 0.022;
      }
    }
    ctx.scale(sk, sk);
    var flip = z.vx < 0 || (z.vx === 0 && z.richtung < 0);
    if (flip) ctx.scale(-1, 1);
    var neigung;
    if (z.boss) {
      neigung = Math.sin(z.t * 1.7 + z.phase) * 0.045 + (z.wackeln > 0 ? Math.sin(z.wackeln * 34) * 0.08 : 0);
    } else if (istVersteck) {
      neigung = Math.sin(z.t * 3 + z.phase) * 0.045 + (z.wackeln > 0 ? Math.sin(z.wackeln * 42) * 0.14 : 0);
    } else if (z.verhalten === "ueberraschung") {
      neigung = Math.sin(z.t * 14 + z.phase) * 0.05;
    } else if (z.verhalten === "vordergrund") {
      neigung = Math.sin(z.t * 6 + z.phase) * 0.045;
    } else if (z.flugArt === "sturz") {
      if (z.t < z.sturzDauer) {
        var qn = Math.min(1, z.t / Math.max(0.01, z.sturzDauer));
        neigung = Math.atan2((z.sturzZielY - z.sturzStartY) / Math.max(0.01, z.sturzDauer), Math.abs(z.vx) || 120) * 0.5 * (1 - qn * 0.25);
      } else {
        neigung = Math.sin(z.t * 1.8 + z.phase) * 0.07;
      }
    } else if (z.flugArt === "zickzack") {
      neigung = Math.atan2(z.zickVy || 0, Math.abs(z.vx) || 100) * 0.32 + Math.sin(z.t * 6 + z.phase) * 0.05;
    } else if (z.flugArt === "schnell") {
      neigung = Math.sin(z.t * 3 + z.phase) * 0.05;
    } else if (z.bewegung === "fliegen") {
      neigung = Math.sin(z.t * 2.2 + z.phase) * 0.08;
      if (z.bahn === "diagonal" && z.steig) neigung += Math.atan2(z.steig, Math.abs(z.vx) || 100) * 0.35;
    } else {
      neigung = Math.sin(z.t * 5 + z.phase) * 0.03;
    }
    ctx.rotate(neigung);
    if (z.bewegung === "huepfen" && !istVersteck) {
      var sq = Math.sin(z.t * 4.2 + z.phase) * 0.035;
      ctx.scale(1 + sq, 1 - sq);
    }
    if (z.blinken > 0) alpha *= 0.55 + Math.sin(z.blinken * 80) * 0.25;
    ctx.globalAlpha = Math.max(0.15, Math.min(1, alpha));
    if (z.gold || z.bonus === "multiplikator" || z.boss || z.ueberraschung || z.verhalten === "vordergrund") {
      ctx.shadowColor = z.gold || z.ueberraschung || z.verhalten === "vordergrund" ? "#ffe58a" : (z.boss ? (spiel.bossKampf.phase >= 3 ? "#ff6a8a" : (spiel.bossKampf.phase === 2 ? "#ffb347" : "#ff8a6a")) : spiel.welt.farben.akzent);
      ctx.shadowBlur = z.boss ? 34 : (z.gold || z.ueberraschung || z.verhalten === "vordergrund" ? 26 : 14);
    }
    if (bild && bild.naturalWidth) {
      ctx.drawImage(bild, -w / 2, -h / 2, w, h);
    } else {
      zeichnePlatzhalter(-w / 2, -h / 2, w, h, spiel.welt.farben.akzent);
    }
    ctx.restore();
    if (z.boss) zeichneBossKrone(z, now);
    if (z.panzer && !z.entfernt) {
      var pips = Math.max(1, Math.round(z.maxHp));
      var wP = Math.max(28, Math.min(70, z.breite * 0.62));
      var xP = z.x - wP / 2;
      var yP = z.y - z.hoehe * 0.58;
      ctx.save();
      ctx.fillStyle = "rgba(8,14,12,.74)";
      rundRect(xP - 5, yP - 4, wP + 10, 13, 6);
      ctx.fill();
      for (var pi = 0; pi < pips; pi++) {
        ctx.fillStyle = pi < Math.ceil(Math.max(0, z.hp)) ? "#ffd66e" : "rgba(255,255,255,.18)";
        ctx.beginPath();
        ctx.arc(xP + (pi + 0.5) * (wP / pips), yP + 2.5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function zeichneAbgaenge(vorne) {
    spiel.abgaenge.forEach(function (ab) {
      if (Boolean(ab.vorne) !== Boolean(vorne)) return;
      var p = Math.min(1, ab.t / ab.dauer);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.translate(ab.x, ab.y);
      ctx.rotate(ab.dreh);
      var sk = 1 - 0.12 * p;
      ctx.scale(sk, sk);
      if (ab.bild && ab.bild.naturalWidth) {
        ctx.drawImage(ab.bild, -ab.breite / 2, -ab.hoehe / 2, ab.breite, ab.hoehe);
      } else {
        ctx.fillStyle = ab.farbe;
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(ab.breite, ab.hoehe) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function zeichneRinge() {
    spiel.ringe.forEach(function (r) {
      var p = Math.min(1, r.t / r.dauer);
      var rad = r.groesse * (0.35 + p * 0.95);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.strokeStyle = r.farbe;
      ctx.lineWidth = Math.max(1.5, 5 * (1 - p));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = (1 - p) * 0.28;
      ctx.fillStyle = r.farbe;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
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
      ctx.globalAlpha = Math.max(0, s.leben / s.max);
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0,0,0,.35)";
      ctx.lineWidth = (s.breite || 3) + 2.5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.strokeStyle = s.farbe || "#ffe8a0";
      ctx.lineWidth = s.breite || 3;
      ctx.shadowColor = s.farbe || "#ffe8a0";
      ctx.shadowBlur = 8;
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

  function zeichneMarker() {
    spiel.marker.forEach(function (m) {
      var p = Math.max(0, Math.min(1, m.t / Math.max(0.01, m.dauer)));
      var a = 1 - p;
      var farbe = m.farbe || (m.art === "treffer" ? "#fff0a8" : "#e6dfcf");
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(m.x, m.y);
      if (m.art === "treffer") {
        var r0 = m.gross ? 11 : 8;
        var r1 = (m.gross ? 30 : 22) * (0.65 + p * 0.6);
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(0,0,0,.55)";
        ctx.lineWidth = 6;
        [-1, 1].forEach(function (sx) {
          [-1, 1].forEach(function (sy) {
            ctx.beginPath(); ctx.moveTo(sx * r0, sy * r0); ctx.lineTo(sx * r1, sy * r1); ctx.stroke();
          });
        });
        ctx.strokeStyle = farbe;
        ctx.lineWidth = 3;
        [-1, 1].forEach(function (sx) {
          [-1, 1].forEach(function (sy) {
            ctx.beginPath(); ctx.moveTo(sx * r0, sy * r0); ctx.lineTo(sx * (r1 - 2), sy * (r1 - 2)); ctx.stroke();
          });
        });
      } else {
        var r = 6 + p * 10;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-r, -r); ctx.lineTo(r, r);
        ctx.moveTo(r, -r); ctx.lineTo(-r, r);
        ctx.stroke();
        ctx.strokeStyle = farbe; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r, -r); ctx.lineTo(r, r);
        ctx.moveTo(r, -r); ctx.lineTo(-r, r);
        ctx.stroke();
        if (p < 0.8) {
          ctx.font = "700 10px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "alphabetic";
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,.55)";
          ctx.strokeText("DANEBEN", 0, -18 - p * 5);
          ctx.fillStyle = farbe;
          ctx.fillText("DANEBEN", 0, -18 - p * 5);
        }
      }
      ctx.restore();
    });
  }

  function zeichneVerstecke(now) {
    if (!spiel || !spiel.verstecke || !spiel.verstecke.length) return;
    var st = spiel.welt.versteckFarben || {};
    var id = spiel.weltId;
    var t = (now || 0) / 1000;
    function f(key, fallback) { return st[key] || fallback; }
    spiel.verstecke.forEach(function (v) {
      var x = v.x, b = v.breite, oben = v.oben, unten = v.unten, h = unten - oben;
      ctx.save();
      /* Weicher Standschatten */
      ctx.fillStyle = "rgba(0,0,0,.22)";
      ctx.beginPath();
      ctx.ellipse(x, unten - 4, b * 0.48, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      if (v.art === "busch") {
        var sway = Math.sin(t * 1.1 + v.idx * 1.7) * 2.5;
        var cD = f("buschDunkel", "#2f6337"), cM = f("buschMid", "#4a8a43"), cH = f("buschHell", "#7fbf62");
        ctx.fillStyle = cD;
        ctx.beginPath();
        ctx.ellipse(x, unten - h * 0.25, b * 0.46, h * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - b * 0.43, unten - h * 0.25, b * 0.86, h * 0.25);
        var blobs = [
          [-0.32, 0.30, 0.24, cD], [-0.12, 0.21, 0.28, cM], [0.11, 0.23, 0.27, cD],
          [0.32, 0.32, 0.23, cM], [-0.24, 0.47, 0.24, cM], [0.02, 0.44, 0.28, cD], [0.25, 0.49, 0.23, cM]
        ];
        blobs.forEach(function (bl, i) {
          ctx.fillStyle = bl[3];
          ctx.beginPath();
          ctx.ellipse(x + bl[0] * b + sway * (0.35 + i * 0.05), oben + bl[1] * h, bl[2] * b, bl[2] * b * 0.86, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = cH;
        ctx.globalAlpha = 0.62;
        [[-0.20, 0.20, 0.16], [0.03, 0.16, 0.17], [0.24, 0.24, 0.14]].forEach(function (hl, i) {
          ctx.beginPath();
          ctx.ellipse(x + hl[0] * b + sway * (0.5 + i * 0.08), oben + hl[1] * h, hl[2] * b, hl[2] * b * 0.55, -0.2, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
        if (id === "buben") {
          ctx.strokeStyle = "rgba(180,150,255,.55)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (var d0 = 0; d0 < 5; d0++) {
            var bx = x + Math.sin(v.idx * 2.1 + d0 * 1.7) * b * 0.36 + sway;
            var by = oben + h * (0.2 + (d0 % 3) * 0.12);
            ctx.moveTo(bx, by); ctx.lineTo(bx + 9, by - 12); ctx.lineTo(bx + 4, by);
          }
          ctx.stroke();
          ctx.fillStyle = "rgba(181,140,255,.85)";
          [[-0.22, 0.34], [0.18, 0.29], [0.02, 0.5], [0.34, 0.42]].forEach(function (pt) {
            ctx.beginPath(); ctx.arc(x + pt[0] * b + sway, oben + pt[1] * h, 3.2, 0, Math.PI * 2); ctx.fill();
          });
        } else if (id === "maedchen") {
          var bluete = f("bluete", "#fff0a8");
          var punkte = [[-0.26, 0.30], [-0.05, 0.22], [0.17, 0.28], [0.33, 0.38], [-0.16, 0.5], [0.08, 0.46], [0.26, 0.55]];
          punkte.forEach(function (pt, i) {
            var fx = x + pt[0] * b + sway * 0.7, fy = oben + pt[1] * h;
            ctx.fillStyle = i % 2 ? "#fff5fb" : bluete;
            ctx.globalAlpha = 0.9;
            for (var k = 0; k < 5; k++) {
              var a = k * Math.PI * 2 / 5 + i;
              ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 4.2, fy + Math.sin(a) * 4.2, 3.1, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = "#ff8fc0";
            ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
          });
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = f("bluete", "#ffe8a0");
          ctx.globalAlpha = 0.85;
          [[-0.28, 0.32], [0.02, 0.26], [0.29, 0.36], [-0.10, 0.52], [0.20, 0.56]].forEach(function (pt) {
            ctx.beginPath(); ctx.arc(x + pt[0] * b + sway * 0.6, oben + pt[1] * h, 3, 0, Math.PI * 2); ctx.fill();
          });
          ctx.globalAlpha = 1;
        }
      } else if (v.art === "stein") {
        var sD = f("steinDunkel", "#4d5a57"), sM = f("steinMid", "#78867d"), sH = f("steinHell", "#bcc5b2");
        if (id === "buben") {
          /* Grabstein */
          var sw = Math.min(b * 0.78, 150), sx = x - sw / 2, sy = oben + 4;
          ctx.fillStyle = sD;
          ctx.beginPath();
          ctx.moveTo(sx, unten); ctx.lineTo(sx, sy + sw * 0.32);
          ctx.quadraticCurveTo(sx, sy, x, sy);
          ctx.quadraticCurveTo(sx + sw, sy, sx + sw, sy + sw * 0.32);
          ctx.lineTo(sx + sw, unten); ctx.closePath(); ctx.fill();
          ctx.fillStyle = sM;
          ctx.beginPath();
          ctx.moveTo(sx + 9, unten); ctx.lineTo(sx + 9, sy + sw * 0.36);
          ctx.quadraticCurveTo(sx + 9, sy + 9, x, sy + 9);
          ctx.quadraticCurveTo(sx + sw - 9, sy + 9, sx + sw - 9, sy + sw * 0.36);
          ctx.lineTo(sx + sw - 9, unten); ctx.closePath(); ctx.fill();
          ctx.fillStyle = sH; ctx.globalAlpha = 0.35;
          ctx.beginPath(); ctx.ellipse(x - sw * 0.18, sy + sw * 0.25, sw * 0.13, sw * 0.34, 0.1, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = f("extra", "#8ee36f"); ctx.globalAlpha = 0.75;
          ctx.fillRect(x - 4, sy + sw * 0.24, 8, sw * 0.4);
          ctx.fillRect(x - sw * 0.16, sy + sw * 0.34, sw * 0.32, 8);
          ctx.globalAlpha = 1;
          ctx.fillStyle = "rgba(108,127,74,.65)";
          ctx.beginPath(); ctx.ellipse(sx + sw * 0.18, sy + sw * 0.14, sw * 0.2, 8, -0.3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(sx + sw * 0.84, unten - 26, sw * 0.14, 14, 0.2, 0, Math.PI * 2); ctx.fill();
        } else if (id === "maedchen") {
          /* Pastellfarbener Zuckerstein / Wolkenfels */
          ctx.fillStyle = sD;
          ctx.beginPath(); ctx.ellipse(x, unten - h * 0.12, b * 0.47, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(x - b * 0.43, unten - h * 0.14, b * 0.86, h * 0.14);
          ctx.fillStyle = sM;
          ctx.beginPath();
          ctx.moveTo(x - b * 0.43, unten - h * 0.1);
          ctx.quadraticCurveTo(x - b * 0.47, oben + h * 0.24, x - b * 0.22, oben + h * 0.12);
          ctx.quadraticCurveTo(x - b * 0.02, oben - 2, x + b * 0.14, oben + h * 0.14);
          ctx.quadraticCurveTo(x + b * 0.42, oben + h * 0.17, x + b * 0.44, unten - h * 0.1);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = sH; ctx.globalAlpha = 0.55;
          ctx.beginPath(); ctx.ellipse(x - b * 0.14, oben + h * 0.24, b * 0.2, h * 0.1, -0.25, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(x + b * 0.2, oben + h * 0.3, b * 0.12, h * 0.07, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#fff8d6";
          [[-0.30, 0.16], [0.06, 0.10], [0.32, 0.22], [-0.12, 0.42], [0.24, 0.48]].forEach(function (pt) {
            var gx = x + pt[0] * b, gy = oben + pt[1] * h;
            ctx.beginPath(); ctx.moveTo(gx, gy - 5); ctx.lineTo(gx + 2, gy); ctx.lineTo(gx, gy + 5); ctx.lineTo(gx - 2, gy); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(gx - 5, gy); ctx.lineTo(gx, gy - 2); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx, gy + 2); ctx.closePath(); ctx.fill();
          });
        } else {
          /* Findling / Feldstein */
          ctx.fillStyle = sD;
          ctx.beginPath();
          ctx.moveTo(x - b * 0.48, unten);
          ctx.quadraticCurveTo(x - b * 0.52, oben + h * 0.22, x - b * 0.28, oben + h * 0.05);
          ctx.quadraticCurveTo(x - b * 0.04, oben - 4, x + b * 0.18, oben + h * 0.04);
          ctx.quadraticCurveTo(x + b * 0.46, oben + h * 0.16, x + b * 0.48, unten);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = sM;
          ctx.beginPath();
          ctx.moveTo(x - b * 0.39, unten);
          ctx.quadraticCurveTo(x - b * 0.4, oben + h * 0.26, x - b * 0.22, oben + h * 0.12);
          ctx.quadraticCurveTo(x - b * 0.02, oben + h * 0.03, x + b * 0.16, oben + h * 0.12);
          ctx.quadraticCurveTo(x + b * 0.35, oben + h * 0.24, x + b * 0.37, unten);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = sH; ctx.globalAlpha = 0.5;
          ctx.beginPath(); ctx.ellipse(x - b * 0.14, oben + h * 0.2, b * 0.18, h * 0.085, -0.3, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "rgba(35,44,40,.5)"; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + b * 0.08, oben + h * 0.2); ctx.lineTo(x + b * 0.02, oben + h * 0.34); ctx.lineTo(x + b * 0.12, oben + h * 0.44);
          ctx.moveTo(x - b * 0.2, oben + h * 0.36); ctx.lineTo(x - b * 0.28, oben + h * 0.48);
          ctx.stroke();
          ctx.fillStyle = f("buschHell", "#78b55c"); ctx.globalAlpha = 0.8;
          [[-0.42, 0.08], [-0.30, 0.10], [0.31, 0.12], [0.43, 0.07]].forEach(function (g) {
            ctx.beginPath(); ctx.ellipse(x + g[0] * b, unten - 36, b * g[1], 14, 0, 0, Math.PI * 2); ctx.fill();
          });
          ctx.globalAlpha = 1;
        }
      } else if (v.art === "kiste") {
        var kD = f("holzDunkel", "#54361e"), kM = f("holzMid", "#86592f"), kH = f("holzHell", "#c08a4d");
        var kw = b * 0.78, kx = x - kw / 2, ky = oben + b * 0.13, kh = unten - ky;
        if (id === "maedchen") {
          /* Geschenkbox */
          ctx.fillStyle = kM; ctx.strokeStyle = kD; ctx.lineWidth = 3;
          rundRect(kx, ky, kw, kh, 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = f("extra", "#ffb4d6");
          ctx.fillRect(x - kw * 0.07, ky, kw * 0.14, kh);
          ctx.fillRect(kx, ky + kh * 0.3, kw, kh * 0.12);
          ctx.fillStyle = kH;
          rundRect(kx - 6, ky - 12, kw + 12, 20, 7); ctx.fill(); ctx.stroke();
          ctx.fillStyle = f("extra", "#ffb4d6"); ctx.strokeStyle = kD; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(x - kw * 0.13, ky - 20, kw * 0.16, kh * 0.06, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x + kw * 0.13, ky - 20, kw * 0.16, kh * 0.06, 0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(x, ky - 18, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (id === "buben") {
          /* Sargkiste */
          ctx.fillStyle = kD; ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 3;
          rundRect(kx, ky + 8, kw, kh, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = kM;
          rundRect(kx + 7, ky + 16, kw - 14, kh, 6); ctx.fill();
          ctx.fillStyle = kH; ctx.globalAlpha = 0.28;
          ctx.fillRect(kx + 12, ky + 20, kw - 24, 4);
          ctx.globalAlpha = 1;
          ctx.fillStyle = kD;
          rundRect(kx - 5, ky - 8, kw + 10, 22, 8); ctx.fill(); ctx.stroke();
          ctx.fillStyle = f("extra", "#8ee36f"); ctx.globalAlpha = 0.8;
          ctx.beginPath(); ctx.arc(x, ky + kh * 0.34, 9, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "rgba(142,227,111,.6)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x - kw * 0.24, ky + kh * 0.55); ctx.lineTo(x + kw * 0.24, ky + kh * 0.55); ctx.stroke();
        } else {
          /* Holzkiste mit Heu */
          ctx.fillStyle = kD; ctx.strokeStyle = "rgba(30,18,8,.65)"; ctx.lineWidth = 3;
          rundRect(kx, ky, kw, kh, 7); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(48,28,12,.55)"; ctx.lineWidth = 2;
          for (var pl = 1; pl < 3; pl++) {
            ctx.beginPath(); ctx.moveTo(kx + 4, ky + kh * pl / 3); ctx.lineTo(kx + kw - 4, ky + kh * pl / 3); ctx.stroke();
          }
          ctx.strokeStyle = kH; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
          ctx.strokeRect(kx + 7, ky + 7, kw - 14, kh - 14);
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#3c3a33";
          ctx.fillRect(kx, ky, 9, 14); ctx.fillRect(kx + kw - 9, ky, 9, 14);
          ctx.fillRect(kx, unten - 22, 9, 22); ctx.fillRect(kx + kw - 9, unten - 22, 9, 22);
          ctx.fillStyle = f("stroh", "#e8c367");
          [[-0.3, 0.0], [-0.12, -0.03], [0.08, 0.0], [0.28, 0.01]].forEach(function (s, i) {
            ctx.beginPath(); ctx.ellipse(x + s[0] * kw, ky + s[1] * kh - 5, kw * 0.12, 10, i % 2 ? 0.3 : -0.3, 0, Math.PI * 2); ctx.fill();
          });
        }
      } else {
        /* Baumstamm */
        var lD = f("holzDunkel", "#54361e"), lM = f("holzMid", "#86592f"), lH = f("holzHell", "#c08a4d");
        var lw = b * 1.04, lx = x - lw / 2, ly = oben + h * 0.1, lh = Math.max(56, h * 0.62);
        var grad = ctx.createLinearGradient(0, ly, 0, ly + lh);
        grad.addColorStop(0, lH); grad.addColorStop(0.45, lM); grad.addColorStop(1, lD);
        ctx.fillStyle = grad; ctx.strokeStyle = "rgba(30,18,8,.55)"; ctx.lineWidth = 3;
        rundRect(lx, ly, lw, lh, Math.min(26, lh * 0.42)); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(40,24,10,.35)"; ctx.lineWidth = 2;
        for (var rb = 0; rb < 5; rb++) {
          var by = ly + lh * (0.22 + rb * 0.14);
          ctx.beginPath(); ctx.moveTo(lx + lw * 0.17, by); ctx.quadraticCurveTo(lx + lw * 0.5, by + 4, lx + lw * 0.8, by); ctx.stroke();
        }
        var ex = lx + lw * 0.84, ey = ly + lh * 0.5, er = lh * 0.36;
        ctx.fillStyle = lH;
        ctx.beginPath(); ctx.ellipse(ex, ey, er * 0.55, er, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(60,35,15,.55)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(ex, ey, er * 0.34, er * 0.64, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(ex, ey, er * 0.14, er * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
        if (id === "maedchen") {
          ["#ff9ecb", "#ffd28a", "#b6e3ff", "#cdb0ff"].forEach(function (col, i) {
            ctx.strokeStyle = col; ctx.globalAlpha = 0.6; ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(lx + lw * (0.18 + i * 0.16), ly + 5);
            ctx.quadraticCurveTo(lx + lw * (0.2 + i * 0.16), ly + lh * 0.5, lx + lw * (0.18 + i * 0.16), ly + lh - 5);
            ctx.stroke();
          });
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#fff5fb";
          ctx.beginPath(); ctx.arc(lx + lw * 0.42, ly - 3, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffd66e";
          ctx.beginPath(); ctx.arc(lx + lw * 0.42, ly - 3, 4, 0, Math.PI * 2); ctx.fill();
        } else if (id === "buben") {
          ctx.fillStyle = "rgba(108,127,74,.8)";
          ctx.beginPath(); ctx.ellipse(lx + lw * 0.35, ly + 3, lw * 0.22, 11, -0.05, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(142,227,111,.45)";
          ctx.beginPath(); ctx.ellipse(lx + lw * 0.2, ly - 3, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#b58cff";
          ctx.beginPath(); ctx.ellipse(lx + lw * 0.2, ly - 4, 14, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillRect(lx + lw * 0.2 - 3, ly - 4, 6, 11);
        } else {
          ctx.fillStyle = "rgba(101,166,74,.85)";
          ctx.beginPath(); ctx.ellipse(lx + lw * 0.37, ly + 4, lw * 0.24, 13, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(lx + lw * 0.64, ly + 7, lw * 0.14, 9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(60,35,15,.6)"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(lx + lw * 0.28, ly + 8); ctx.lineTo(lx + lw * 0.24, ly - 10); ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  function zeichneWaffe(now, zielPunkt) {
    var w = aktuelleWaffe();
    var img = I.lader.bild(w.bild);
    var breite = Math.min(300, Math.max(150, F.breite * 0.27));
    var hoehe = breite * 0.5;
    var zp = zielPunkt || zeiger;
    var zielX = Math.max(0, Math.min(F.breite, zp.x));
    var zielY = Math.max(0, Math.min(F.hoehe, zp.y));
    var gunX = F.breite * 0.5;
    var gunY = F.hoehe - 2;
    /* Der Drehpunkt sitzt am Griff unten in der Mitte. Der Zielpunkt wird
       höchstens auf die Höhe des Drehpunkts begrenzt, damit die Waffe am
       unteren Rand nicht kopfüber kippt. Nach links und rechts dreht sie
       ohne Begrenzung bis an den Bildschirmrand. */
    var dy = Math.min(zielY - gunY, -2);
    var winkel = Math.atan2(dy, zielX - gunX);
    spiel.winkel = winkel;
    spiel.waffenPosition = { x: gunX, y: gunY };
    var ladeP = spiel.nachladen
      ? 1 - Math.max(0, spiel.nachladeTimer) / Math.max(0.01, spiel.nachladeDauer || w.nachladezeit)
      : 0;
    ladeP = Math.max(0, Math.min(1, ladeP));
    var ladeNeigung = spiel.nachladen ? Math.sin(Math.PI * ladeP) * 0.26 : 0;
    var wechselNeigung = spiel.wechselTimer > 0 ? (spiel.wechselTimer / 0.16) * 0.2 : 0;
    var rueck = spiel.recoil * 22;
    var px = gunX - Math.cos(winkel) * rueck;
    var py = gunY - Math.sin(winkel) * rueck;
    var pivotX = breite * 0.36;
    var pivotY = hoehe * 0.59;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(winkel + ladeNeigung + wechselNeigung);
    if (img && img.naturalWidth) {
      ctx.drawImage(img, -pivotX, -pivotY, breite, hoehe);
    } else {
      zeichnePlatzhalter(-pivotX, -pivotY, breite, hoehe, w.farbe);
    }
    if (spiel.nachladen) {
      /* Passende Nachladeanimation: Magazin fährt aus dem Griff und zurück,
         bei der Doppelläufigen wandert eine Patrone ins Patronenlager. */
      var aus = Math.sin(Math.PI * ladeP);
      ctx.save();
      if (w.id === "schrot") {
        ctx.translate(breite * 0.16, -hoehe * 0.02 + aus * hoehe * 0.38);
        ctx.fillStyle = "#d9853f";
        ctx.strokeStyle = "#5a2f16";
        ctx.lineWidth = 2;
        rundRect(-breite * 0.035, -hoehe * 0.09, breite * 0.07, hoehe * 0.18, 4);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.translate(breite * 0.16, -hoehe * 0.02 + aus * hoehe * 0.62);
        ctx.fillStyle = w.id === "bonus" ? "#d6a6ff" : "#3b4650";
        ctx.strokeStyle = "rgba(0,0,0,.45)";
        ctx.lineWidth = 2;
        var mw = breite * 0.075, mh = hoehe * 0.24;
        rundRect(-mw / 2, 0, mw, mh, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.35)";
        ctx.fillRect(-mw / 2 + 2, mh * 0.2, mw - 4, 2);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.24 * Math.sin(ladeP * Math.PI);
      ctx.strokeStyle = w.farbe;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, breite * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (spiel.recoil > 0.25 && !spiel.nachladen) {
      var lx = breite * 0.55, ly = -hoehe * 0.24;
      var mx = px + lx * Math.cos(winkel) - ly * Math.sin(winkel);
      var my = py + lx * Math.sin(winkel) + ly * Math.cos(winkel);
      ctx.save();
      ctx.globalAlpha = spiel.recoil * 0.85;
      ctx.fillStyle = "#fff2b0";
      ctx.beginPath();
      ctx.arc(mx, my, 5 + spiel.recoil * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,180,80,.8)";
      ctx.beginPath();
      ctx.arc(mx, my, 3 + spiel.recoil * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (spiel.nachladen) {
      var bw = Math.min(190, Math.max(120, F.breite * 0.2));
      var bh = 10;
      var bx = gunX - bw / 2;
      var by = F.hoehe - 74;
      ctx.save();
      ctx.fillStyle = "rgba(6,14,11,.78)";
      rundRect(bx - 8, by - 24, bw + 16, bh + 34, 9);
      ctx.fill();
      ctx.fillStyle = "#fff5dc";
      ctx.font = "700 " + Math.max(10, Math.min(14, F.breite * 0.014)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("NACHLADEN " + Math.round(ladeP * 100) + " %", gunX, by - 8);
      ctx.fillStyle = "rgba(255,255,255,.16)";
      rundRect(bx, by, bw, bh, 5);
      ctx.fill();
      ctx.fillStyle = w.farbe;
      rundRect(bx, by, Math.max(4, bw * ladeP), bh, 5);
      ctx.fill();
      ctx.restore();
    } else if (spiel.ladeBlitz > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, spiel.ladeBlitz / 0.25);
      ctx.fillStyle = "#bdf3d0";
      ctx.font = "700 " + Math.max(11, Math.min(15, F.breite * 0.015)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GELADEN", gunX, F.hoehe - 78);
      ctx.restore();
    }
  }

  function zeichneFadenkreuz(x, y, wer) {
    var idx = Number(wer) === 1 && spiel.p2 ? 1 : 0;
    var ps = idx === 1 ? spiel.p2 : spiel;
    var w = I.waffen[ps.waffeId] || aktuelleWaffe();
    var basis = idx === 1 ? ((spiel.welt.farben && spiel.welt.farben.akzent2) || "#7fe7ff") : "#fff8d7";
    var farbe = basis;
    if (ps.trefferBlitz > 0) farbe = "#a8ffb0";
    else if (ps.fehlBlitz > 0) farbe = "#ffb9a4";
    else if (ps.nachladen) farbe = "#ffd66e";
    else if (ps.wechselTimer > 0 || ps.schussCooldown > 0) farbe = idx === 1 ? basis : (w.farbe || basis);
    var r = 14 + ps.recoil * 4 + (ps.fehlBlitz > 0 ? 2 : 0);
    ctx.save();
    ctx.lineCap = "round";
    /* Dunkle Kontur hält das Fadenkreuz auch auf hellen Pastellwelten lesbar. */
    ctx.strokeStyle = "rgba(4,10,8,.72)";
    ctx.lineWidth = idx === 1 ? 4.6 : 4.2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 8, y); ctx.lineTo(x - r + 3, y);
    ctx.moveTo(x + r - 3, y); ctx.lineTo(x + r + 8, y);
    ctx.moveTo(x, y - r - 8); ctx.lineTo(x, y - r + 3);
    ctx.moveTo(x, y + r - 3); ctx.lineTo(x, y + r + 8);
    ctx.stroke();
    ctx.strokeStyle = farbe;
    ctx.lineWidth = idx === 1 ? 2.4 : 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 7, y); ctx.lineTo(x - r + 2, y);
    ctx.moveTo(x + r - 2, y); ctx.lineTo(x + r + 7, y);
    ctx.moveTo(x, y - r - 7); ctx.lineTo(x, y - r + 2);
    ctx.moveTo(x, y + r - 2); ctx.lineTo(x, y + r + 7);
    ctx.stroke();
    ctx.fillStyle = "rgba(4,10,8,.72)";
    ctx.beginPath(); ctx.arc(x, y, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = farbe;
    ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();

    /* Abklingzeit als dünner Bogen: läuft bei Schuss sofort an und zeigt,
       wann die Waffe wieder bereit ist. */
    if (!ps.nachladen && ps.schussCooldown > 0 && !ps.wechselTimer) {
      var gesamt = Math.max(0.05, (w.feuerrate || 250) / 1000);
      var rest = Math.max(0, Math.min(1, ps.schussCooldown / gesamt));
      ctx.strokeStyle = "rgba(255,255,255,.2)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = farbe;
      ctx.beginPath(); ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - rest)); ctx.stroke();
    }
    if (ps.nachladen) {
      var p = 1 - Math.max(0, ps.nachladeTimer) / Math.max(0.01, ps.nachladeDauer || w.nachladezeit);
      p = Math.max(0, Math.min(1, p));
      ctx.strokeStyle = "rgba(255,255,255,.18)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = w.farbe || "#ffd66e";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke();
      ctx.font = "700 10px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(5,10,8,.8)";
      ctx.strokeText("LÄDT " + Math.round(p * 100) + "%", x, y + r + 23);
      ctx.fillStyle = "#ffe6a0";
      ctx.fillText("LÄDT " + Math.round(p * 100) + "%", x, y + r + 23);
    }
    if (ps.trefferBlitz > 0) {
      var a = Math.max(0, Math.min(1, ps.trefferBlitz / 0.26));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = "rgba(6,18,10,.7)";
      ctx.lineWidth = 5;
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sy) {
          ctx.beginPath(); ctx.moveTo(x + sx * 6, y + sy * 6); ctx.lineTo(x + sx * 14, y + sy * 14); ctx.stroke();
        });
      });
      ctx.strokeStyle = "#d8ffd6";
      ctx.lineWidth = 2.5;
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sy) {
          ctx.beginPath(); ctx.moveTo(x + sx * 6, y + sy * 6); ctx.lineTo(x + sx * 13, y + sy * 13); ctx.stroke();
        });
      });
      ctx.restore();
    }
    if (coopAktiv()) {
      var label = idx === 1 ? "P2" : "P1";
      ctx.font = "700 12px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(5,10,8,.85)";
      ctx.strokeText(label, x, y - r - 12);
      ctx.fillStyle = farbe;
      ctx.fillText(label, x, y - r - 12);
    }
    ctx.restore();
  }

  function zeichneBossWarnung() {
    var k = spiel.bossKampf || {};
    ctx.save();
    var puls = 0.75 + 0.25 * Math.sin(spiel.zeit * 11);
    ctx.fillStyle = "rgba(8,10,8,.7)";
    ctx.fillRect(0, F.hoehe * 0.2, F.breite, 66);
    ctx.globalAlpha = puls;
    ctx.fillStyle = "#ffcf6e";
    ctx.font = "700 " + Math.max(20, Math.min(32, F.breite * 0.032)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("ACHTUNG · " + String(k.name || "BOSS").toUpperCase(), F.breite / 2, F.hoehe * 0.2 + 32);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff3d0";
    ctx.font = "600 " + Math.max(12, Math.min(17, F.breite * 0.018)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.fillText("Der Bosskampf beginnt gleich!", F.breite / 2, F.hoehe * 0.2 + 54);
    ctx.restore();
  }

  function zeichneLevelWechsel() {
    ctx.save();
    ctx.fillStyle = "rgba(5,10,8,.62)";
    ctx.fillRect(0, 0, F.breite, F.hoehe);
    ctx.fillStyle = spiel.welt.farben.akzent;
    ctx.font = "700 " + Math.max(24, Math.min(56, F.breite * 0.056)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    ctx.textAlign = "center";
    var L = aktuellesLevel();
    if (spiel.levelSieg) {
      ctx.fillText("ALLES GESCHAFFT", F.breite / 2, F.hoehe * 0.45);
    } else {
      var naechste = levelKonfig(spiel.level + 1);
      var titel = "LEVEL " + (spiel.level + 1) + " · " + naechste.name;
      ctx.fillText(titel, F.breite / 2, F.hoehe * 0.45);
    }
    ctx.fillStyle = "#fff5dc";
    ctx.font = "600 " + Math.max(13, Math.min(19, F.breite * 0.022)) + "px 'Atkinson Hyperlegible',Segoe UI,sans-serif";
    var unter = "Zeit für den Endstand";
    if (!spiel.levelSieg) {
      var nl = levelKonfig(spiel.level + 1);
      var bossText = nl.boss ? "Endgegner " + bossName(nl.boss.archetyp) : (nl.zwischenboss ? "Zwischenboss " + bossName(nl.zwischenboss.archetyp) : "Kein Boss");
      unter = nl.quote + " Treffer · " + bossText;
    }
    ctx.fillText(unter, F.breite / 2, F.hoehe * 0.45 + 34);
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

  function munitionAnzeige(ps) {
    if (!ps) return "–";
    var w = I.waffen[ps.waffeId] || ps.waffe;
    if (!w) return "–";
    return Math.max(0, ps.magazin) + " / " + (w.reserveUnendlich ? "∞" : Math.max(0, ps.reserve));
  }

  function waffeKurzStatus(ps) {
    if (!ps) return "–";
    var w = I.waffen[ps.waffeId] || ps.waffe;
    var name = w ? w.name : "–";
    if (ps.nachladen) {
      var dauer = Math.max(0.01, ps.nachladeDauer || (w ? w.nachladezeit : 1));
      var lp = 1 - Math.max(0, ps.nachladeTimer) / dauer;
      return name + " · lädt " + Math.round(Math.max(0, Math.min(1, lp)) * 100) + " %";
    }
    return name + " · " + munitionAnzeige(ps);
  }

  function aktualisiereHud() {
    if (!el.hudPunkte) return;
    if (!spiel) {
      el.hudPunkte.textContent = "0";
      el.hudZeit.textContent = "–";
      el.hudCombo.textContent = "x1";
      el.hudLeben.textContent = "–";
      el.hudMunition.textContent = "–";
      el.hudMunition.classList.remove("laedt");
      if (el.hudLadebalken) el.hudLadebalken.hidden = true;
      el.hudWaffe.textContent = "–";
      el.hudMulti.textContent = "×1";
      el.hudZiel.textContent = "Bereit";
      if (el.coopHud) el.coopHud.hidden = true;
      if (el.bossHud) el.bossHud.hidden = true;
      return;
    }
    el.hudPunkte.textContent = Math.round(spiel.punkte).toLocaleString("de-DE");
    el.hudZeit.textContent = formatZeit(spiel.restzeit);
    var comb = Math.max(1, spiel.combo);
    el.hudCombo.textContent = "x" + comb + (spiel.comboTimer > 0 ? " · " + spiel.comboTimer.toFixed(1) : "");
    if (spiel.modusId === "endlos") el.hudLeben.textContent = "♥".repeat(Math.max(0, spiel.leben));
    else if (spiel.modusId === "level") el.hudLeben.textContent = "LV " + spiel.level;
    else el.hudLeben.textContent = "–";
    var ansicht = eigenerSpieler() || spiel;
    var wAnsicht = (ansicht && I.waffen[ansicht.waffeId]) || spiel.waffe;
    var ladeP = 0;
    if (ansicht.nachladen) {
      ladeP = 1 - Math.max(0, ansicht.nachladeTimer) / Math.max(0.01, ansicht.nachladeDauer || wAnsicht.nachladezeit);
      ladeP = Math.max(0, Math.min(1, ladeP));
      el.hudMunition.textContent = "NACHLADEN " + Math.round(ladeP * 100) + " %";
      el.hudMunition.classList.add("laedt");
      if (el.hudLadebalken) {
        el.hudLadebalken.hidden = false;
        if (el.hudLadebalkenFuell) el.hudLadebalkenFuell.style.width = Math.round(ladeP * 100) + "%";
      }
    } else {
      el.hudMunition.textContent = munitionAnzeige(ansicht);
      el.hudMunition.classList.remove("laedt");
      if (el.hudLadebalken) el.hudLadebalken.hidden = true;
    }
    el.hudWaffe.textContent = wAnsicht.name;
    el.hudMulti.textContent = "×" + spiel.multi;
    if (spiel.modusId === "level") el.hudZiel.textContent = levelMissionsText();
    else if (spiel.modusId === "endlos") {
      var kE = spiel.bossKampf;
      if (kE.aktiv) el.hudZiel.textContent = "Endlos · Boss " + kE.runde;
      else if (kE.runde === 0) el.hudZiel.textContent = "Endlos · Boss in " + Math.max(0, Math.ceil(ENDLOS_BOSS_START - spiel.zeit)) + " s";
      else el.hudZiel.textContent = "Endlos · " + kE.runde + " Boss" + (kE.runde === 1 ? "" : "e") + " · " + Math.floor(spiel.zeit) + " s";
    }
    else el.hudZiel.textContent = "Jagd";
    if (el.coopHud) {
      var coop = coopAktiv();
      el.coopHud.hidden = !coop;
      if (coop && spiel.p1 && spiel.p2) {
        el.coopName1.textContent = spiel.p1.name || "Spieler 1";
        el.coopPunkte1.textContent = Math.round(spiel.p1.punkte).toLocaleString("de-DE");
        el.coopTreffer1.textContent = String(spiel.p1.treffer);
        el.coopMun1.textContent = waffeKurzStatus(spiel);
        el.coopName2.textContent = spiel.p2.name || "Spieler 2";
        el.coopPunkte2.textContent = Math.round(spiel.p2.punkte).toLocaleString("de-DE");
        el.coopTreffer2.textContent = String(spiel.p2.treffer);
        el.coopMun2.textContent = waffeKurzStatus(spiel.p2);
        el.coopTeam.textContent = Math.round(spiel.punkte).toLocaleString("de-DE");
      }
    }
    aktualisiereBossHud();
    aktualisiereSteuerung();
  }

  function aktualisiereBossHud() {
    if (!el.bossHud) return;
    if (!spiel || !spiel.bossKampf) { el.bossHud.hidden = true; return; }
    var k = spiel.bossKampf;
    var sichtbar = Boolean(k.aktiv || k.zustand === "besiegt");
    if (!sichtbar || !k.maxHp) { el.bossHud.hidden = true; return; }
    el.bossHud.hidden = false;
    var anteil = Math.max(0, Math.min(1, (Number(k.hp) || 0) / Math.max(1, k.maxHp)));
    var prozent = Math.round(anteil * 100);
    el.bossName.textContent = (k.name || "Boss") + (k.titel ? " · " + k.titel : "");
    if (k.zustand === "warnung") el.bossPhase.textContent = "Anflug";
    else if (k.zustand === "besiegt") el.bossPhase.textContent = "Besiegt";
    else {
      var letztePh = (k.maxPhase || 3) <= k.phase;
      var phasenName = k.phase === 1 ? "Wachsam" : (letztePh && (k.maxPhase || 3) > 2 ? "Finale" : "Wütend");
      el.bossPhase.textContent = "Phase " + k.phase + "/" + (k.maxPhase || 3) + " · " + phasenName;
    }
    el.bossProzent.textContent = prozent + " %";
    if (el.bossBalkenFuell) el.bossBalkenFuell.style.width = prozent + "%";
    el.bossHud.setAttribute("aria-valuenow", String(prozent));
    el.bossHud.classList.toggle("boss-hud--warnung", k.zustand === "warnung");
    el.bossHud.classList.toggle("boss-hud--wuetend", k.zustand !== "warnung" && k.zustand !== "besiegt" && k.phase === 2);
    el.bossHud.classList.toggle("boss-hud--finale", k.zustand !== "warnung" && k.zustand !== "besiegt" && k.phase >= 3);
    el.bossHud.classList.toggle("boss-hud--besiegt", k.zustand === "besiegt");
  }

  function aktualisiereSteuerung() {
    if (!el.steuerungWaffen || !spiel) return;
    var ansicht = eigenerSpieler() || spiel;
    Array.prototype.forEach.call(el.steuerungWaffen.querySelectorAll(".waffe-knopf"), function (b) {
      var daten = I.waffen[b.dataset.waffe];
      var aktiv = b.dataset.waffe === ansicht.waffeId;
      var mun = ansicht.waffen[b.dataset.waffe];
      b.classList.toggle("aktiv", aktiv);
      b.setAttribute("aria-pressed", aktiv ? "true" : "false");
      var nameEl = b.querySelector(".waffe-knopf__name");
      if (nameEl && daten) nameEl.textContent = daten.name;
      var leer = !mun || !daten || (!daten.reserveUnendlich && (mun.magazin + mun.reserve) <= 0);
      b.classList.toggle("leer", leer);
      var munText = "–";
      if (mun && daten) {
        munText = Math.max(0, mun.magazin) + "/" + (daten.reserveUnendlich ? "∞" : Math.max(0, mun.reserve));
      }
      var munEl = b.querySelector(".waffe-knopf__mun");
      if (munEl) munEl.textContent = munText;
      if (daten) {
        b.setAttribute("aria-label", daten.name + (aktiv ? " (ausgewählt)" : "") + ", Munition " + munText + (leer ? ", leer" : ""));
      }
    });
    if (el.nachladenKnopf) {
      var wAkt = I.waffen[ansicht.waffeId];
      var leerGesamt = Boolean(wAkt && !wAkt.reserveUnendlich && (ansicht.magazin + ansicht.reserve) <= 0);
      el.nachladenKnopf.disabled = Boolean(leerGesamt && !ansicht.nachladen);
      el.nachladenKnopf.classList.toggle("aktiv", Boolean(ansicht.nachladen));
      if (ansicht.nachladen) {
        var lp = 1 - Math.max(0, ansicht.nachladeTimer) / Math.max(0.01, ansicht.nachladeDauer || (wAkt ? wAkt.nachladezeit : 1));
        el.nachladenKnopf.textContent = "Lädt " + Math.round(Math.max(0, Math.min(1, lp)) * 100) + " %";
      } else if (leerGesamt) {
        el.nachladenKnopf.textContent = "Leer";
      } else {
        el.nachladenKnopf.textContent = "Nachladen";
      }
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

  function zeigerAktualisieren2(ev) {
    var p = pointerPosition(ev);
    zeiger2.x = p.x;
    zeiger2.y = p.y;
    zeiger2.imFeld = true;
  }

  function bewegeZeiger2(dt) {
    if (!coopAktiv() || !spiel) return;
    if (online.aktiv && online.rolle === "host") return;
    var dx = 0, dy = 0;
    if (p2Tasten.ArrowLeft) dx -= 1;
    if (p2Tasten.ArrowRight) dx += 1;
    if (p2Tasten.ArrowUp) dy -= 1;
    if (p2Tasten.ArrowDown) dy += 1;
    if (!dx && !dy) return;
    zeiger2.x = Math.max(0, Math.min(F.breite, zeiger2.x + dx * 560 * dt));
    zeiger2.y = Math.max(0, Math.min(F.hoehe, zeiger2.y + dy * 560 * dt));
    zeiger2.imFeld = true;
  }

  function bindeEingaben() {
    if (!el.feld) return;
    function spielerFuerPointer(ev) {
      if (online.aktiv) return online.rolle === "guest" ? 1 : 0;
      if (!spiel || !spiel.p2) return 0;
      if (ev.pointerId !== undefined && coopPointer[ev.pointerId] !== undefined) return coopPointer[ev.pointerId];
      if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerId !== undefined) {
        var belegt = Object.keys(coopPointer).some(function (k) { return coopPointer[k] === 0; });
        var idx = belegt ? 1 : 0;
        coopPointer[ev.pointerId] = idx;
        return idx;
      }
      return 0;
    }
    el.feld.addEventListener("pointerdown", function (ev) {
      if (!laeuft || pausiert || beendet) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      ev.preventDefault();
      var coop = coopAktiv();
      if (online.aktiv && online.rolle === "guest") {
        zeigerAktualisieren2(ev);
        zeiger2.unten = true;
        zeiger2.id = ev.pointerId;
        try { el.feld.setPointerCapture(ev.pointerId); } catch (e) {}
        onlineGastSchuss(zeiger2.x, zeiger2.y);
        return;
      }
      if (coop) {
        var idx = spielerFuerPointer(ev);
        var zp = pointerPosition(ev);
        var z = idx === 1 ? zeiger2 : zeiger;
        z.x = zp.x; z.y = zp.y; z.imFeld = true;
        z.unten = true; z.id = ev.pointerId;
        if (ev.pointerId !== undefined) coopPointer[ev.pointerId] = idx;
        try { el.feld.setPointerCapture(ev.pointerId); } catch (e) {}
        schiessen(z.x, z.y, "zeiger", idx);
        return;
      }
      zeigerAktualisieren(ev);
      zeiger.unten = true;
      zeiger.id = ev.pointerId;
      try { el.feld.setPointerCapture(ev.pointerId); } catch (e) {}
      schiessen(zeiger.x, zeiger.y, "zeiger");
    });
    el.feld.addEventListener("pointermove", function (ev) {
      if (!laeuft || pausiert || beendet) return;
      if (online.aktiv && online.rolle === "guest") { zeigerAktualisieren2(ev); return; }
      if (coopAktiv()) {
        var idx = 0;
        if (!online.aktiv) {
          if (ev.pointerId !== undefined && coopPointer[ev.pointerId] !== undefined) idx = coopPointer[ev.pointerId];
          else if (ev.pointerType && ev.pointerType !== "mouse") return;
        }
        var zp = pointerPosition(ev);
        var z = idx === 1 ? zeiger2 : zeiger;
        z.x = zp.x; z.y = zp.y; z.imFeld = true;
        return;
      }
      zeigerAktualisieren(ev);
    });
    function los(ev) {
      if (online.aktiv && online.rolle === "guest") {
        if (ev && ev.pointerId !== undefined && zeiger2.id !== null && ev.pointerId !== zeiger2.id) return;
        zeiger2.unten = false;
        zeiger2.id = null;
        return;
      }
      if (coopAktiv()) {
        if (ev && ev.pointerId !== undefined) {
          var idx = coopPointer[ev.pointerId];
          if (idx !== undefined) {
            var z = idx === 1 ? zeiger2 : zeiger;
            z.unten = false; z.id = null;
            delete coopPointer[ev.pointerId];
            return;
          }
        }
        if (online.aktiv && online.rolle === "host") { zeiger.unten = false; zeiger.id = null; }
        return;
      }
      if (ev && zeiger.id !== null && ev.pointerId !== undefined && ev.pointerId !== zeiger.id) return;
      zeiger.unten = false;
      zeiger.id = null;
    }
    el.feld.addEventListener("pointerup", los);
    el.feld.addEventListener("pointercancel", los);
    el.feld.addEventListener("pointerleave", function () {
      if (online.aktiv && online.rolle === "guest") {
        zeiger2.imFeld = false; zeiger2.unten = false; zeiger2.id = null;
        return;
      }
      if (coopAktiv()) {
        if (online.aktiv) {
          zeiger.imFeld = false; zeiger.unten = false; zeiger.id = null;
        } else {
          zeiger.imFeld = false; zeiger.unten = false; zeiger.id = null;
          zeiger2.imFeld = false; zeiger2.unten = false; zeiger2.id = null;
          coopPointer = {};
        }
        return;
      }
      zeiger.imFeld = false; zeiger.unten = false; zeiger.id = null;
    });
    el.feld.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    el.feld.addEventListener("pointerenter", function () {
      if (online.aktiv && online.rolle === "guest") { zeiger2.imFeld = true; return; }
      if (!(coopAktiv() && online.aktiv && online.rolle === "host")) zeiger.imFeld = true;
    });

    window.addEventListener("keydown", function (ev) {
      var ziel = ev.target;
      var bedien = ziel && (ziel.matches && ziel.matches("button,input,select,textarea,a[href],[contenteditable='true']"));
      if ((ev.key === " " || ev.key === "Enter") && bedien) return;
      var coop = coopAktiv();
      if (ev.key === "Escape") {
        if (window.TGSpiel && window.TGSpiel.vollbild.ist()) return;
        if (!el.overlay.hidden && spiel) {
          if (pausiert) API.resume();
          else if (startbildschirm) { /* nichts */ }
          else if (online.aktiv) { /* Lobby/Ergebnis bleibt offen */ }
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
      if (coop && (ev.key === "ArrowUp" || ev.key === "ArrowDown" || ev.key === "ArrowLeft" || ev.key === "ArrowRight")) {
        if (!(online.aktiv && online.rolle === "host")) {
          ev.preventDefault();
          p2Tasten[ev.key] = true;
          zeiger2.imFeld = true;
        }
        return;
      }
      if (coop && (ev.key === " " || ev.key === "Enter")) {
        ev.preventDefault();
        if (ev.repeat) return;
        p2Feuer = true;
        if (online.aktiv && online.rolle === "guest") onlineGastSchuss(zeiger2.x, zeiger2.y);
        else if (!(online.aktiv && online.rolle === "host")) schiessen(zeiger2.x, zeiger2.y, "taste", 1);
        return;
      }
      var guest = online.aktiv && online.rolle === "guest";
      if (ev.key === "r" || ev.key === "R") { ev.preventDefault(); if (!ev.repeat) API.aktion("nachladen"); }
      else if (ev.key >= "1" && ev.key <= "4") {
        if (ev.repeat) return;
        var ids = Object.keys(I.waffen);
        var id = ids[Number(ev.key) - 1];
        if (id) {
          ev.preventDefault();
          if (guest) onlineGastWaffeWaehlen(id);
          else waehleWaffe(id, true, 0);
        }
      } else if (guest && (ev.key === "q" || ev.key === "Q" || ev.key === "e" || ev.key === "E")) {
        if (ev.repeat || !spiel || !spiel.p2) return;
        ev.preventDefault();
        var idsG = Object.keys(I.waffen);
        var curG = idsG.indexOf(spiel.p2.waffeId);
        if (curG < 0) curG = 0;
        var schrittG = (ev.key === "e" || ev.key === "E") ? 1 : -1;
        var naechsteG = idsG[(curG + schrittG + idsG.length) % idsG.length];
        if (naechsteG) onlineGastWaffeWaehlen(naechsteG);
      } else if (coop && (ev.key === "q" || ev.key === "Q" || ev.key === "e" || ev.key === "E")) {
        if (guest || ev.repeat) return;
        var ids2 = Object.keys(I.waffen);
        var cur = ids2.indexOf(spiel.p2.waffeId);
        if (cur < 0) cur = 0;
        var schritt = (ev.key === "e" || ev.key === "E") ? 1 : -1;
        var naechste = ids2[(cur + schritt + ids2.length) % ids2.length];
        if (naechste) { ev.preventDefault(); waehleWaffe(naechste, true, 1); }
      } else if (ev.key === "p" || ev.key === "P") { ev.preventDefault(); API.pause(); }
      else if (ev.key === "m" || ev.key === "M") { ev.preventDefault(); soundUmschalten(); }
    });
    window.addEventListener("keyup", function (ev) {
      if (ev.key && ev.key.indexOf("Arrow") === 0) p2Tasten[ev.key] = false;
      if (ev.key === " " || ev.key === "Enter") p2Feuer = false;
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

  /* -------------------------------------------------------------- Online-Koop */
  function onlineLobbyZeigen() {
    if (el.start) el.start.hidden = true;
    if (el.spiel) el.spiel.hidden = false;
    document.body.classList.remove("zeigt-start");
    document.body.classList.add("spiel-aktiv");
    if (el.pauseKnopf) el.pauseKnopf.hidden = true;
    blattInhaltOnline("lobby");
    if (el.overlay) el.overlay.hidden = false;
  }

  function onlineWegZeigen(text) {
    online.text = String(text || "Die Partie ist im Raum nicht mehr erreichbar.");
    online.phase = "weg";
    laeuft = false;
    pausiert = false;
    beendet = true;
    if (spiel) spiel.endeText = online.text;
    if (el.start) el.start.hidden = true;
    if (el.spiel) el.spiel.hidden = false;
    document.body.classList.remove("zeigt-start");
    document.body.classList.add("spiel-aktiv");
    blattInhaltOnline("onlineWeg");
    if (el.overlay) el.overlay.hidden = false;
  }

  function onlineStartAnfragen() {
    if (!online.aktiv || online.rolle !== "host") return;
    online.lobbyText = "Start wird gesendet …";
    I.event("onlineStarten", {});
  }

  function onlineNochmalAnfragen() {
    if (!online.aktiv || online.rolle !== "host") return;
    I.event("onlineNochmal", {});
  }

  function onlineVerlassenAnfragen() {
    if (!online.aktiv) return;
    I.event("onlineVerlassen", {});
  }

  function onlineGastWaffeWaehlen(id) {
    if (!online.aktiv || online.rolle !== "guest" || online.status !== "spiel" || !laeuft || beendet) {
      return { ok: false, fehler: "aktion-nicht-erlaubt" };
    }
    if (!spiel || !spiel.p2) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (typeof id !== "string" || !I.waffen[id]) return { ok: false, fehler: "unbekannte-waffe" };
    var erg = waehleWaffe(id, true, 1);
    if (!erg.ok) return erg;
    /* Der Gast wechselt sofort sichtbar; der Wunsch geht als Aktionsnachricht
       an den Host, damit dieser Waffe und Munition für Spieler 2 führt. */
    online.gastWaffeWunsch = { id: id, seit: Date.now() };
    online.gastLadeWunsch = 0;
    online.gastSchussSeq = (online.gastSchussSeq || 0) + 1;
    online.seq = (online.seq || 0) + 1;
    I.event("onlineSync", {
      seq: online.seq,
      zielX: Math.round(zeiger2.x), zielY: Math.round(zeiger2.y), imFeld: true,
      schussSeq: online.gastSchussSeq, schussArt: "waffe", schussWaffe: id
    });
    aktualisiereHud();
    return { ok: true, waffe: id, online: true, munition: spiel.p2.magazin, nachladen: spiel.p2.nachladen };
  }

  function onlineGastSchuss(x, y) {
    if (!online.aktiv || online.rolle !== "guest" || online.status !== "spiel" || !laeuft || beendet) return;
    var ps = spiel ? spiel.p2 : null;
    if (ps) {
      if (ps.nachladen) return;
      if (ps.wechselTimer > 0) return;
      if (ps.magazin <= 0) {
        onlineGastNachladen();
        return;
      }
    }
    var jetzt = Date.now();
    if (jetzt - (online.letzterGastSchuss || 0) < 55) return;
    online.letzterGastSchuss = jetzt;
    online.gastSchussSeq = (online.gastSchussSeq || 0) + 1;
    online.seq = (online.seq || 0) + 1;
    zeiger2.x = x;
    zeiger2.y = y;
    zeiger2.imFeld = true;
    I.event("onlineSync", {
      seq: online.seq,
      zielX: Math.round(x), zielY: Math.round(y), imFeld: true,
      schussX: Math.round(x), schussY: Math.round(y), schussSeq: online.gastSchussSeq,
      schussArt: "schuss", schussWaffe: ps && ps.waffeId ? ps.waffeId : "pistole"
    });
  }

  function onlineGastNachladen() {
    if (!online.aktiv || online.rolle !== "guest" || online.status !== "spiel" || !laeuft || beendet) {
      return { ok: false, fehler: "aktion-nicht-erlaubt" };
    }
    if (!spiel || !spiel.p2) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    var ps = spiel.p2;
    var w = I.waffen[ps.waffeId] || ps.waffe;
    if (!w) return { ok: false, fehler: "unbekannte-waffe" };
    if (ps.nachladen) return { ok: true, nachgeladen: false, grund: "laeuft" };
    if (ps.magazin >= w.magazin) return { ok: true, nachgeladen: false, grund: "voll" };
    if (!w.reserveUnendlich && ps.reserve <= 0) {
      if (I.ton) I.ton.spiele("leer", 0.4);
      return { ok: true, nachgeladen: false, grund: "leer" };
    }
    /* Der Gastgeber führt die Munition. Der Nachlade-Wunsch geht als markierter
       Schuss durch denselben Sync-Weg; der Host erkennt die Marke und lädt
       Spieler 2 nach. Die Anzeige zeigt den Vorgang sofort, bis der Host-Stand
       den Fortschritt liefert. */
    online.gastLadeWunsch = Date.now();
    ps.nachladen = true;
    ps.nachladeTimer = w.nachladezeit;
    ps.nachladeDauer = w.nachladezeit;
    online.gastSchussSeq = (online.gastSchussSeq || 0) + 1;
    online.seq = (online.seq || 0) + 1;
    I.event("onlineSync", {
      seq: online.seq,
      zielX: Math.round(zeiger2.x), zielY: Math.round(zeiger2.y), imFeld: true,
      schussX: ONLINE_LADE_MARKE, schussY: ONLINE_LADE_MARKE, schussSeq: online.gastSchussSeq,
      schussArt: "laden"
    });
    aktualisiereHud();
    return { ok: true, nachgeladen: true, angefragt: true };
  }

  function onlineGastAimSenden(sofort) {
    if (!online.aktiv || online.rolle !== "guest" || online.status !== "spiel" || !laeuft || beendet) return;
    var jetzt = Date.now();
    if (!sofort && jetzt - (online.letzterZielSync || 0) < 160) return;
    online.letzterZielSync = jetzt;
    online.seq = (online.seq || 0) + 1;
    I.event("onlineSync", {
      seq: online.seq,
      zielX: Math.round(zeiger2.x), zielY: Math.round(zeiger2.y), imFeld: Boolean(zeiger2.imFeld)
    });
  }

  function onlineSnapshotBauen() {
    if (!spiel) return null;
    var zielListe = spiel.ziele.map(function (z) {
      return {
        id: z.id, typName: z.typName, verhalten: z.verhalten,
        x: runde2(z.x), y: runde2(z.y), grundY: runde2(z.grundY), sichtY: runde2(z.sichtY), verdecktY: runde2(z.verdecktY),
        breite: runde2(z.breite), hoehe: runde2(z.hoehe), t: runde2(z.t), phase: runde2(z.phase), seed: runde2(z.seed),
        vx: runde2(z.vx), kbX: runde2(z.kbX), kbY: runde2(z.kbY), hp: z.hp, maxHp: z.maxHp,
        blinken: runde2(z.blinken), wackeln: runde2(z.wackeln), sichtbar: Boolean(z.sichtbar),
        gold: Boolean(z.gold), bonus: z.bonus || null, boss: Boolean(z.boss), punkte: z.punkte,
        wellen: Boolean(z.wellen), bewegung: z.bewegung || "fliegen", tiefe: runde2(z.tiefe), tiefenAnteil: runde2(z.tiefenAnteil),
        frameMs: runde2(z.frameMs), bahn: z.bahn, ueberraschung: Boolean(z.ueberraschung), richtung: z.richtung,
        yMin: runde2(z.yMin), yMax: runde2(z.yMax), zaehlt: Boolean(z.zaehlt),
        auf: runde2(z.auf), halt: runde2(z.halt), ab: runde2(z.ab), gesamt: runde2(z.gesamt),
        amp: runde2(z.amp), freq: runde2(z.freq), bogenAmp: runde2(z.bogenAmp), steig: runde2(z.steig),
        versteckIdx: typeof z.versteckIdx === "number" ? z.versteckIdx : -1,
        deckungOben: runde2(z.deckungOben || 0), fern: Boolean(z.fern),
        flugArt: z.flugArt || "", versteckt: Boolean(z.versteckt), bossPhase: z.bossPhase || 0,
        schwarmId: z.schwarmId || "", sturzDauer: runde2(z.sturzDauer || 0),
        sturzStartY: runde2(z.sturzStartY || 0), sturzZielY: runde2(z.sturzZielY || 0),
        zickTimer: runde2(z.zickTimer || 0), zickVy: runde2(z.zickVy || 0),
        maxFlugZeit: runde2(z.maxFlugZeit || 0), bossT: runde2(z.bossT || 0),
        panzer: Boolean(z.panzer),
        bossArch: z.boss ? ((spiel.bossKampf && spiel.bossKampf.art) || "") : ""
      };
    });
    var s1 = spiel.p1 || { punkte: spiel.punkte, treffer: spiel.treffer, schuesse: spiel.schuesse, fehlschuesse: spiel.fehlschuesse };
    var kSnap = spiel.bossKampf || neuerBossKampf();
    var bossSnap = {
      aktiv: Boolean(kSnap.aktiv), runde: kSnap.runde || 0, levelNr: kSnap.levelNr || 0,
      id: kSnap.id || "", name: kSnap.name || "", hp: Math.max(0, Number(kSnap.hp) || 0),
      maxHp: Math.max(0, Number(kSnap.maxHp) || 0), phase: kSnap.phase || 1, maxPhase: kSnap.maxPhase || 3,
      zustand: kSnap.zustand || "ruhe", angriff: kSnap.angriff || "", angriffe: kSnap.angriffe || 0,
      teleportAnzahl: kSnap.teleportAnzahl || 0, treffer: kSnap.treffer || 0, gagTreffer: kSnap.gagTreffer || 0,
      besiegt: Boolean(kSnap.besiegt), bonus: kSnap.bonus || 0, warnung: runde2(kSnap.warnung || 0),
      versteckt: Boolean(kSnap.versteckt), sieger: kSnap.sieger || 0, trefferFlash: runde2(kSnap.trefferFlash || 0),
      phaseFlash: runde2(kSnap.phaseFlash || 0), angriffTimer: runde2(kSnap.angriffTimer || 0),
      angriffAktiv: runde2(kSnap.angriffAktiv || 0), angriffDauer: runde2(kSnap.angriffDauer || 0),
      art: kSnap.art || "", titel: kSnap.titel || "", zwischenboss: Boolean(kSnap.zwischenboss),
      endboss: Boolean(kSnap.endboss), groesse: runde2(kSnap.groesse || 1),
      angriffsZaehler: kSnap.angriffsZaehler || 0, stirnTimer: runde2(kSnap.stirnTimer || 0),
      zwischenLevel: kSnap.zwischenLevel || 0, endbossLevel: kSnap.endbossLevel || 0,
      maxPhase: kSnap.maxPhase || 3
    };
    var abSnap = null;
    if (spiel.bossAbgang && spiel.bossAbgang.aktiv) {
      var ab0 = spiel.bossAbgang;
      abSnap = {
        aktiv: true, t: runde2(ab0.t), dauer: ab0.dauer, x: runde2(ab0.x), y: runde2(ab0.y),
        breite: runde2(ab0.breite), hoehe: runde2(ab0.hoehe), idx: ab0.idx || 0,
        richtung: ab0.richtung || 1, farbe: ab0.farbe, weltId: ab0.weltId || spiel.weltId, phase: ab0.phase || 1
      };
    }
    var s1 = spiel.p1 || { punkte: spiel.punkte, treffer: spiel.treffer, schuesse: spiel.schuesse, fehlschuesse: spiel.fehlschuesse };
    var s2 = spiel.p2 || { punkte: 0, treffer: 0, schuesse: 0, fehlschuesse: 0, waffeId: spiel.waffeId, magazin: spiel.magazin, reserve: spiel.reserve, nachladen: false, combo: 0, multi: 1, besteCombo: 0 };
    var aim1 = online.rolle === "guest" ? online.p1Ziel : zeiger;
    var p2Lade = s2.nachladen ? 1 - Math.max(0, s2.nachladeTimer) / Math.max(0.01, s2.nachladeDauer || (I.waffen[s2.waffeId] ? I.waffen[s2.waffeId].nachladezeit : 1)) : 0;
    var p1Lade = spiel.nachladen ? 1 - Math.max(0, spiel.nachladeTimer) / Math.max(0.01, spiel.nachladeDauer || spiel.waffe.nachladezeit) : 0;
    return {
      v: 1, welt: spiel.weltId, modus: spiel.modusId, stufe: spiel.stufeId, level: spiel.level,
      levelName: aktuellesLevel().name,
      zwischenbossErledigt: Boolean(spiel.zwischenbossErledigt),
      endbossErledigt: Boolean(spiel.endbossErledigt),
      restzeit: spiel.restzeit === null ? null : runde2(spiel.restzeit),
      fortschritt: spiel.fortschritt, quota: spiel.quota, ziel: spiel.quotaZiel || 0,
      leben: spiel.leben, zeit: runde2(spiel.zeit), bossWarnung: runde2(spiel.bossWarnung),
      spielfluss: spiel.spielfluss || "anfang", boss: bossSnap, bossAbgang: abSnap,
      levelWechsel: runde2(spiel.levelWechsel), levelSieg: Boolean(spiel.levelSieg),
      punkte: Math.round(spiel.punkte), treffer: spiel.treffer, schuesse: spiel.schuesse,
      erfolg: Boolean(spiel.sieg), text: spiel.endeText || "",
      spieler: [
        {
          x: runde2(aim1.x), y: runde2(aim1.y), imFeld: Boolean(aim1.imFeld),
          name: s1.name || "Spieler 1", punkte: Math.round(s1.punkte), treffer: s1.treffer,
          schuesse: s1.schuesse, fehlschuesse: s1.fehlschuesse || 0,
          combo: spiel.combo, multi: spiel.multi, besteCombo: spiel.besteCombo,
          waffeId: spiel.waffeId, magazin: spiel.magazin, reserve: spiel.reserve,
          nachladen: Boolean(spiel.nachladen), nachladeP: runde2(p1Lade)
        },
        {
          x: runde2(zeiger2.x), y: runde2(zeiger2.y), imFeld: Boolean(zeiger2.imFeld),
          name: s2.name || "Spieler 2", punkte: Math.round(s2.punkte), treffer: s2.treffer,
          schuesse: s2.schuesse, fehlschuesse: s2.fehlschuesse || 0,
          combo: s2.combo || 0, multi: s2.multi || 1, besteCombo: s2.besteCombo || 0,
          waffeId: s2.waffeId, magazin: s2.magazin, reserve: s2.reserve,
          nachladen: Boolean(s2.nachladen), nachladeP: runde2(p2Lade)
        }
      ],
      ziele: zielListe,
      ringe: spiel.ringe.slice(-12).map(function (r) { return { x: runde2(r.x), y: runde2(r.y), t: runde2(r.t), dauer: r.dauer, farbe: r.farbe, groesse: r.groesse }; }),
      marker: spiel.marker.slice(-12).map(function (m) { return { x: runde2(m.x), y: runde2(m.y), t: runde2(m.t), dauer: m.dauer, art: m.art, farbe: m.farbe, spieler: m.spieler, gross: Boolean(m.gross) }; }),
      texte: spiel.texte.slice(-8).map(function (t) { return { x: runde2(t.x), y: runde2(t.y), text: t.text, leben: runde2(t.leben), max: t.max, farbe: t.farbe, groesse: t.groesse }; }),
      spuren: spiel.spuren.slice(-10).map(function (sp) { return { x1: runde2(sp.x1), y1: runde2(sp.y1), x2: runde2(sp.x2), y2: runde2(sp.y2), leben: runde2(sp.leben), max: sp.max, farbe: sp.farbe, breite: sp.breite || 3 }; }),
      bossAngriffe: spiel.bossAngriffe.slice(-16).map(function (a) {
        return { art: a.art, stil: a.stil, x: runde2(a.x), y: runde2(a.y), startX: runde2(a.startX), startY: runde2(a.startY), t: runde2(a.t), leben: a.leben, vx: runde2(a.vx), vy: runde2(a.vy), schwerkraft: runde2(a.schwerkraft), dreh: runde2(a.dreh), drehGeschw: runde2(a.drehGeschw), groesse: runde2(a.groesse), farbe: a.farbe, delay: runde2(a.delay || 0) };
      }),
      wasserStrahlen: (spiel.wasserStrahlen || []).slice(-6).map(function (st) {
        return { id: st.id, idx: st.idx, x1: runde2(st.x1), y1: runde2(st.y1), x2: runde2(st.x2), y2: runde2(st.y2), dx: runde2(st.dx), dy: runde2(st.dy), laenge: runde2(st.laenge), t: runde2(st.t), dauer: st.dauer, farbe: st.farbe, phase: runde2(st.phase || 0) };
      }),
      gagWuerfe: spiel.gagWuerfe.slice(-10).map(function (g) {
        return { id: g.id, art: g.art, waffeId: g.waffeId || "bonus", idx: g.idx, x0: runde2(g.x0), y0: runde2(g.y0), zielX: runde2(g.zielX), zielY: runde2(g.zielY), x: runde2(g.x), y: runde2(g.y), t: runde2(g.t), dauer: g.dauer, bogen: g.bogen, farbe: g.farbe, dreh: runde2(g.dreh) };
      }),
      gagSpritzer: spiel.gagSpritzer.slice(-12).map(function (q) {
        return { art: q.art, x: runde2(q.x), y: runde2(q.y), zielId: q.zielId || "", idx: q.idx, t: runde2(q.t), dauer: q.dauer, farbe: q.farbe, phase: runde2(q.phase || 0), radius: runde2(q.radius || 0) };
      })
    };
  }

  function onlineSyncSenden(sofort) {
    if (!online.aktiv || online.rolle !== "host" || online.status !== "spiel") return;
    if (!spiel || !spiel.online) return;
    var jetzt = Date.now();
    if (!sofort && jetzt - (online.letzterSync || 0) < 90) return;
    online.letzterSync = jetzt;
    online.seq = (online.seq || 0) + 1;
    var s1 = spiel.p1 || { punkte: spiel.punkte, treffer: spiel.treffer, schuesse: spiel.schuesse };
    var s2 = spiel.p2 || { punkte: 0, treffer: 0, schuesse: 0 };
    I.event("onlineSync", {
      seq: online.seq,
      punkte: Math.round(spiel.punkte),
      punkteHost: Math.round(s1.punkte),
      punkteGast: Math.round(s2.punkte),
      trefferHost: s1.treffer,
      trefferGast: s2.treffer,
      stand: onlineSnapshotBauen(),
      ende: Boolean(beendet),
      erfolg: Boolean(spiel.sieg),
      text: spiel.endeText || ""
    });
  }

  function onlineSpielerDaten(p, idx) {
    if (!p || !spiel) return;
    var ps = idx === 1 ? spiel.p2 : spiel;
    if (!ps) return;
    var ziel = idx === 1 ? spiel.p2 : (spiel.p1 || spiel);
    var wunschId = typeof p.waffeId === "string" && I.waffen[p.waffeId] ? p.waffeId : ps.waffeId;
    var lokalerWaffenWunsch = idx === 1 && online.aktiv && online.rolle === "guest" &&
      online.gastWaffeWunsch && online.gastWaffeWunsch.id && (Date.now() - (online.gastWaffeWunsch.seit || 0) < 2500);
    if (lokalerWaffenWunsch && p.waffeId === online.gastWaffeWunsch.id) {
      online.gastWaffeWunsch = null;
      lokalerWaffenWunsch = false;
    }
    if (lokalerWaffenWunsch && I.waffen[online.gastWaffeWunsch.id]) wunschId = online.gastWaffeWunsch.id;
    var w = I.waffen[wunschId] || null;
    if (w) {
      ps.waffeId = wunschId;
      ps.waffe = w;
    }
    var wechselAusstehend = Boolean(lokalerWaffenWunsch && p.waffeId !== wunschId);
    ziel.punkte = Math.max(0, Number(p.punkte) || 0);
    ziel.treffer = Math.max(0, Number(p.treffer) || 0);
    ziel.schuesse = Math.max(0, Number(p.schuesse) || 0);
    ziel.fehlschuesse = Math.max(0, Number(p.fehlschuesse) || 0);
    if (!wechselAusstehend) {
      ps.magazin = Math.max(0, Number(p.magazin) || 0);
      ps.reserve = Math.max(0, Number(p.reserve) || 0);
      var lokalerLadeWunsch = idx === 1 && online.aktiv && online.rolle === "guest" &&
        online.gastLadeWunsch > 0 && (Date.now() - online.gastLadeWunsch < 2000);
      if (lokalerLadeWunsch && (p.nachladen || (w && Number(p.magazin) >= w.magazin))) {
        online.gastLadeWunsch = 0;
        lokalerLadeWunsch = false;
      }
      if (lokalerLadeWunsch) {
        /* Der Host hat den Wunsch noch nicht bestätigt: Munition übernehmen,
           aber den lokalen Nachladezustand nicht zurücksetzen. */
        ps.nachladen = true;
        ps.nachladeDauer = w ? w.nachladezeit : 1;
        ps.nachladeTimer = Math.max(0.05, ps.nachladeTimer || (w ? w.nachladezeit : 1));
      } else {
        ps.nachladen = Boolean(p.nachladen);
        ps.nachladeDauer = w ? w.nachladezeit : 1;
        ps.nachladeTimer = ps.nachladen ? (1 - Math.max(0, Math.min(1, Number(p.nachladeP) || 0))) * ps.nachladeDauer : 0;
      }
      syncMunitionFuer(ps);
    } else {
      /* Der Gast hat bereits lokal gewechselt; der Host führt noch die alte
         Waffe. Deren Munitions- und Nachladezustand nicht übernehmen. */
      syncMunitionFuer(ps);
    }
    if (idx === 0) {
      spiel.combo = Math.max(0, Number(p.combo) || 0);
      spiel.multi = Math.max(1, Number(p.multi) || 1);
      spiel.besteCombo = Math.max(0, Number(p.besteCombo) || 0);
    } else {
      ziel.combo = Math.max(0, Number(p.combo) || 0);
      ziel.multi = Math.max(1, Number(p.multi) || 1);
      ziel.besteCombo = Math.max(0, Number(p.besteCombo) || 0);
    }
  }

  function onlineSnapshotAnwenden(s) {
    if (!s || typeof s !== "object" || !spiel) return;
    if (s.welt && I.welten[s.welt] && s.welt !== spiel.weltId) {
      spiel.weltId = s.welt;
      spiel.welt = I.welten[s.welt];
      auswahl.welt = s.welt;
      document.body.dataset.welt = s.welt;
      var farben = spiel.welt.farben;
      Object.keys(farben).forEach(function (k) { document.documentElement.style.setProperty("--" + k, farben[k]); });
      I.lader.ladeWelt(spiel.welt);
      baueAmbiente();
      baueVerstecke();
    }
    if (s.modus && MODI[s.modus]) { spiel.modusId = s.modus; spiel.modus = MODI[s.modus]; }
    if (s.stufe && STUFEN[s.stufe]) { spiel.stufeId = s.stufe; spiel.stufe = STUFEN[s.stufe]; }
    spiel.level = Math.max(1, Number(s.level) || 1);
    spiel.restzeit = s.restzeit === null || s.restzeit === undefined ? null : Math.max(0, Number(s.restzeit) || 0);
    spiel.fortschritt = Math.max(0, Number(s.fortschritt) || 0);
    spiel.quota = Math.max(0, Number(s.quota) || 0);
    spiel.quotaZiel = Math.max(0, Number(s.ziel) || 0);
    spiel.leben = Math.max(0, Number(s.leben) || 0);
    spiel.zeit = Math.max(0, Number(s.zeit) || 0);
    spiel.bossWarnung = Math.max(0, Number(s.bossWarnung) || 0);
    spiel.levelWechsel = Math.max(0, Number(s.levelWechsel) || 0);
    spiel.levelSieg = Boolean(s.levelSieg);
    spiel.zwischenbossErledigt = Boolean(s.zwischenbossErledigt);
    spiel.endbossErledigt = Boolean(s.endbossErledigt);
    spiel.zwischenbossAngekuendigt = Boolean(s.zwischenbossErledigt) || Boolean(s.endbossErledigt);
    spiel.spawnAuftraege = [];
    spiel.formationsReihe = [];
    spiel.formationsIdx = 0;
    spiel.spawnQueue = 0;
    spiel.punkte = Math.max(0, Number(s.punkte) || 0);
    spiel.treffer = Math.max(0, Number(s.treffer) || 0);
    spiel.schuesse = Math.max(0, Number(s.schuesse) || 0);
    spiel.sieg = Boolean(s.erfolg);
    spiel.spielfluss = s.spielfluss || spiel.spielfluss || "anfang";
    if (s.text) spiel.endeText = String(s.text);
    var psListe = Array.isArray(s.spieler) ? s.spieler : [];
    if (psListe.length >= 2) {
      onlineSpielerDaten(psListe[0], 0);
      onlineSpielerDaten(psListe[1], 1);
      online.p1Ziel = { x: Number(psListe[0].x) || 0, y: Number(psListe[0].y) || 0, imFeld: Boolean(psListe[0].imFeld) };
      var w2 = I.waffen[psListe[1].waffeId];
      online.gastWaffeAutomatisch = Boolean(w2 && w2.automatisch);
    }
    var liste = Array.isArray(s.ziele) ? s.ziele : [];
    spiel.ziele = liste.map(function (roh) {
      var typ = spiel.welt.figuren[roh.typName];
      if (!typ) return null;
      var z = Object.assign({}, roh);
      z.typ = typ;
      z.entfernt = false;
      z.kbX = Number(z.kbX) || 0;
      z.kbY = Number(z.kbY) || 0;
      z.grundY = Number(z.grundY) || Number(z.y) || 0;
      z.sichtY = Number(z.sichtY) || Number(z.y) || 0;
      z.verdecktY = Number(z.verdecktY) || Number(z.y) || 0;
      z.phase = Number(z.phase) || 0;
      z.seed = Number(z.seed) || 0;
      z.frameMs = Number(z.frameMs) || 135;
      z.tiefenAnteil = Number(z.tiefenAnteil) || 0;
      z.auf = Number(z.auf) || 0;
      z.halt = Number(z.halt) || 0;
      z.ab = Number(z.ab) || 0;
      z.gesamt = Number(z.gesamt) || 0;
      z.amp = Number(z.amp) || 0;
      z.freq = Number(z.freq) || 1;
      z.bogenAmp = Number(z.bogenAmp) || 0;
      z.steig = Number(z.steig) || 0;
      z.yMin = Number(z.yMin) || 0;
      z.yMax = Number(z.yMax) || F.hoehe;
      z.hp = Number(z.hp) || 1;
      z.maxHp = Number(z.maxHp) || 1;
      z.punkte = Number(z.punkte) || 10;
      z.breite = Number(z.breite) || 10;
      z.hoehe = Number(z.hoehe) || 10;
      z.blinken = Number(z.blinken) || 0;
      z.wackeln = Number(z.wackeln) || 0;
      z.t = Number(z.t) || 0;
            z.x = Number(z.x) || 0;
      z.y = Number(z.y) || 0;
      z.vx = Number(z.vx) || 0;
      z.versteckIdx = Number.isInteger(Number(z.versteckIdx)) ? Number(z.versteckIdx) : -1;
      if (z.versteckIdx < 0) z.versteckIdx = -1;
      z.deckungOben = Number(z.deckungOben) || 0;
      z.fern = Boolean(z.fern);
      z.flugArt = roh.flugArt || (z.verhalten === "flug" ? "normal" : "");
      z.versteckt = Boolean(roh.versteckt);
      z.bossPhase = Number(roh.bossPhase) || 0;
      z.schwarmId = roh.schwarmId || "";
      z.sturzDauer = Number(roh.sturzDauer) || 0;
      z.sturzStartY = Number(roh.sturzStartY) || 0;
      z.sturzZielY = Number(roh.sturzZielY) || 0;
      z.zickTimer = Number(roh.zickTimer) || 0;
      z.zickVy = Number(roh.zickVy) || 0;
      z.maxFlugZeit = Number(roh.maxFlugZeit) || 0;
      z.bossT = Number(roh.bossT) || 0;
      z.panzer = Boolean(roh.panzer);
      z.bossArch = roh.bossArch || "";
      z.netX = z.x;
      z.netY = z.y;
      return z;
    }).filter(Boolean);
    /* Auch im Online-Snapshot darf höchstens ein Boss im Feld stehen. */
    var bossImFeld = null;
    spiel.ziele = spiel.ziele.filter(function (z) {
      if (!z.boss) return true;
      if (bossImFeld) return false;
      bossImFeld = z;
      return true;
    });
    if (s.boss && typeof s.boss === "object") {
      var sb = s.boss;
      var kb = neuerBossKampf();
      Object.keys(kb).forEach(function (key) { if (hat(sb, key)) kb[key] = sb[key]; });
      kb.aktiv = Boolean(sb.aktiv);
      kb.runde = Math.max(0, Number(sb.runde) || 0);
      kb.levelNr = Math.max(0, Number(sb.levelNr) || 0);
      kb.id = String(sb.id || "");
      kb.name = String(sb.name || "");
      kb.hp = Math.max(0, Number(sb.hp) || 0);
      kb.maxHp = Math.max(0, Number(sb.maxHp) || 0);
      kb.phase = Math.max(1, Math.min(3, Number(sb.phase) || 1));
      kb.zustand = String(sb.zustand || "ruhe");
      kb.angriff = String(sb.angriff || "");
      kb.besiegt = Boolean(sb.besiegt);
      kb.versteckt = Boolean(sb.versteckt);
      kb.warnung = Math.max(0, Number(sb.warnung) || 0);
      kb.trefferFlash = Math.max(0, Number(sb.trefferFlash) || 0);
      kb.phaseFlash = Math.max(0, Number(sb.phaseFlash) || 0);
      kb.art = String(sb.art || "");
      kb.titel = String(sb.titel || "");
      kb.zwischenboss = Boolean(sb.zwischenboss);
      kb.endboss = Boolean(sb.endboss);
      kb.groesse = Math.max(0.4, Number(sb.groesse) || 1);
      kb.angriffsZaehler = Math.max(0, Number(sb.angriffsZaehler) || 0);
      kb.stirnTimer = Math.max(0, Number(sb.stirnTimer) || 0);
      kb.zwischenLevel = Math.max(0, Number(sb.zwischenLevel) || 0);
      kb.endbossLevel = Math.max(0, Number(sb.endbossLevel) || 0);
      kb.maxPhase = Math.max(1, Math.min(3, Number(sb.maxPhase) || 3));
      kb.archetyp = bossArt(kb.art || "waechter");
      if (bossImFeld) {
        if (!kb.art && bossImFeld.bossArch) kb.art = bossImFeld.bossArch;
        kb.archetyp = bossArt(kb.art || "waechter");
        kb.aktiv = true;
        kb.id = bossImFeld.id;
        kb.hp = Math.max(0, bossImFeld.hp);
        kb.maxHp = Math.max(1, bossImFeld.maxHp);
        if (bossImFeld.bossPhase) kb.phase = bossImFeld.bossPhase;
        kb.zustand = "kampf";
        kb.versteckt = Boolean(bossImFeld.versteckt);
      }
      spiel.bossKampf = kb;
    } else if (bossImFeld) {
      var kb2 = neuerBossKampf();
      kb2.aktiv = true;
      kb2.id = bossImFeld.id;
      kb2.art = bossImFeld.bossArch || "waechter";
      kb2.archetyp = bossArt(kb2.art);
      kb2.titel = spiel.modusId === "level" ? "Endboss" : "Boss";
      kb2.endboss = spiel.modusId === "level";
      kb2.name = bossName(kb2.art) || (spiel.welt.figuren.boss && spiel.welt.figuren.boss.name) || "Boss";
      kb2.hp = Math.max(0, bossImFeld.hp);
      kb2.maxHp = Math.max(1, bossImFeld.maxHp);
      kb2.phase = bossImFeld.bossPhase || 1;
      kb2.zustand = bossImFeld.versteckt ? "versteckt" : "kampf";
      spiel.bossKampf = kb2;
    } else {
      spiel.bossKampf = neuerBossKampf();
    }
    spiel.bossAktiv = Boolean(spiel.bossKampf.aktiv);
    spiel.bossWarnung = spiel.bossKampf.warnung;
    spiel.bossAbgang = s.bossAbgang && s.bossAbgang.aktiv ? {
      aktiv: true, t: Number(s.bossAbgang.t) || 0, dauer: Number(s.bossAbgang.dauer) || 2,
      x: Number(s.bossAbgang.x) || 0, y: Number(s.bossAbgang.y) || 0,
      breite: Number(s.bossAbgang.breite) || 100, hoehe: Number(s.bossAbgang.hoehe) || 100,
      typ: spiel.welt.figuren.boss, idx: Number(s.bossAbgang.idx) || 0,
      richtung: Number(s.bossAbgang.richtung) || 1, farbe: s.bossAbgang.farbe || spiel.welt.farben.akzent,
      weltId: s.bossAbgang.weltId || spiel.weltId, phase: Number(s.bossAbgang.phase) || 1
    } : null;
    spiel.bossAngriffe = (Array.isArray(s.bossAngriffe) ? s.bossAngriffe : []).map(function (a) {
      return { art: a.art, stil: a.stil, x: Number(a.x) || 0, y: Number(a.y) || 0, startX: Number(a.startX) || 0, startY: Number(a.startY) || 0, t: Number(a.t) || 0, leben: Number(a.leben) || 2, vx: Number(a.vx) || 0, vy: Number(a.vy) || 0, schwerkraft: Number(a.schwerkraft) || 140, dreh: Number(a.dreh) || 0, drehGeschw: Number(a.drehGeschw) || 2, groesse: Number(a.groesse) || 18, farbe: a.farbe, delay: Number(a.delay) || 0 };
    });
    spiel.wasserStrahlen = (Array.isArray(s.wasserStrahlen) ? s.wasserStrahlen : []).map(function (st) {
      return { id: st.id || "", idx: Number(st.idx) || 0, x1: Number(st.x1) || 0, y1: Number(st.y1) || 0, x2: Number(st.x2) || 0, y2: Number(st.y2) || 0, dx: Number(st.dx) || 0, dy: Number(st.dy) || -1, laenge: Number(st.laenge) || 0, t: Number(st.t) || 0, dauer: Number(st.dauer) || 0.6, farbe: st.farbe, phase: Number(st.phase) || 0 };
    });
    spiel.gagWuerfe = (Array.isArray(s.gagWuerfe) ? s.gagWuerfe : []).map(function (g) {
      return { id: g.id || "", art: g.art, waffeId: g.waffeId || "bonus", idx: Number(g.idx) || 0, x0: Number(g.x0) || 0, y0: Number(g.y0) || 0, zielX: Number(g.zielX) || 0, zielY: Number(g.zielY) || 0, x: Number(g.x) || 0, y: Number(g.y) || 0, t: Number(g.t) || 0, dauer: Number(g.dauer) || 0.4, bogen: Number(g.bogen) || 0, farbe: g.farbe, dreh: Number(g.dreh) || 0 };
    });
    spiel.gagSpritzer = (Array.isArray(s.gagSpritzer) ? s.gagSpritzer : []).map(function (q) {
      return { art: q.art, x: Number(q.x) || 0, y: Number(q.y) || 0, zielId: q.zielId || "", idx: Number(q.idx) || 0, t: Number(q.t) || 0, dauer: Number(q.dauer) || 0.8, farbe: q.farbe, phase: Number(q.phase) || 0, radius: Number(q.radius) || 0 };
    });

    spiel.ringe = (Array.isArray(s.ringe) ? s.ringe : []).map(function (r) {
      return { x: r.x, y: r.y, t: r.t, dauer: r.dauer, farbe: r.farbe, groesse: r.groesse };
    });
    spiel.marker = (Array.isArray(s.marker) ? s.marker : []).map(function (m) {
      return { x: m.x, y: m.y, t: m.t, dauer: m.dauer, art: m.art, farbe: m.farbe, spieler: m.spieler, gross: Boolean(m.gross) };
    });
    spiel.texte = (Array.isArray(s.texte) ? s.texte : []).map(function (t) {
      return { x: t.x, y: t.y, text: t.text, leben: t.leben, max: t.max, farbe: t.farbe, groesse: t.groesse };
    });
    spiel.spuren = (Array.isArray(s.spuren) ? s.spuren : []).map(function (sp) {
      return { x1: sp.x1, y1: sp.y1, x2: sp.x2, y2: sp.y2, leben: sp.leben, max: sp.max, farbe: sp.farbe, breite: sp.breite || 3 };
    });
    aktualisiereHud();
  }

  function onlineAntwortAnwenden(daten) {
    if (!daten || !daten.game) return;
    var g = daten.game;
    if (Number(daten.jetzt) > 0) online.clockOffset = Number(daten.jetzt) - Date.now();
    if (daten.du === "host" || daten.du === "guest") online.rolle = daten.du;
    online.status = String(g.status || online.status);
    online.rev = Number(g.rev) || 0;
    online.startAt = Number(g.startAt) || 0;
    online.text = String(g.text || "");
    online.erfolg = Boolean(g.erfolg);
    online.punkte = Math.max(0, Number(g.punkte) || 0);
    online.punkteHost = Math.max(0, Number(g.punkteHost) || 0);
    online.punkteGast = Math.max(0, Number(g.punkteGast) || 0);
    online.trefferHost = Math.max(0, Number(g.trefferHost) || 0);
    online.trefferGast = Math.max(0, Number(g.trefferGast) || 0);
    online.hostName = String(g.hostName || online.hostName || "");
    online.guestName = String(g.guestName || online.guestName || "");
    var gastSitz = null;
    (Array.isArray(g.spieler) ? g.spieler : []).forEach(function (sitz) {
      if (sitz && sitz.rolle === "guest") gastSitz = sitz;
    });
    if (gastSitz) {
      online.gastZiel = { x: Number(gastSitz.x) || 0, y: Number(gastSitz.y) || 0, imFeld: Boolean(gastSitz.imFeld) };
      if (online.rolle === "host") {
        zeiger2.x = Math.max(0, Math.min(F.breite, online.gastZiel.x));
        zeiger2.y = Math.max(0, Math.min(F.hoehe, online.gastZiel.y));
        zeiger2.imFeld = online.gastZiel.imFeld;
      }
    }
    if (online.rolle === "host" && online.status === "spiel" && spiel && spiel.online && Array.isArray(g.schuesse)) {
      g.schuesse.forEach(function (schuss) {
        if (!schuss) return;
        var sq = Number(schuss.seq) || 0;
        if (sq <= (online.gastSchussSeq || 0)) return;
        online.gastSchussSeq = sq;
        if (!beendet && laeuft && spiel && spiel.p2) {
          var art = String(schuss.art || "").toLowerCase();
          var wunschW = typeof schuss.waffe === "string" && I.waffen[schuss.waffe] ? schuss.waffe : "";
          if (art === "waffe") {
            if (wunschW) {
              waehleWaffe(wunschW, true, 1);
              if (spiel.p2) {
                spiel.p2.wechselTimer = 0;
                spiel.p2.schussCooldown = 0;
              }
              online.syncSofort = true;
            }
          } else if (!online.startAt || onlineJetzt() >= online.startAt) {
            var sx = Number(schuss.x) || 0;
            var sy = Number(schuss.y) || 0;
            if (art === "laden" || (sx >= ONLINE_LADE_MARKE && sy >= ONLINE_LADE_MARKE)) {
              starteNachladen(1);
              online.syncSofort = true;
            } else {
              if (wunschW && spiel.p2.waffeId !== wunschW) {
                waehleWaffe(wunschW, true, 1);
                if (spiel.p2) {
                  spiel.p2.wechselTimer = 0;
                  spiel.p2.schussCooldown = 0;
                }
              }
              schiessen(sx, sy, "online", 1);
              online.syncSofort = true;
            }
          }
        }
      });
    }
    if (online.status === "invited") {
      online.phase = "lobby";
      onlineLobbyZeigen();
      return;
    }
    if (online.status === "spiel") {
      var neu = !spiel || !spiel.online || spiel.rev !== online.rev || startbildschirm || !laeuft;
      online.phase = "spiel";
      if (neu) {
        online.ersterStandGesendet = false;
        online.syncSofort = true;
        starteSpiel();
        spiel.rev = online.rev;
        spiel.online = true;
        spiel.onlineGast = online.rolle === "guest";
        online.endeGesendet = false;
        online.gastWaffeWunsch = null;
        online.gastLadeWunsch = 0;
        if (online.rolle === "guest") online.gastSchussSeq = 0;
      }
      if (el.overlay) el.overlay.hidden = true;
      if (online.rolle === "guest" && g.stand && typeof g.stand === "object") {
        onlineSnapshotAnwenden(g.stand);
      }
      return;
    }
    if (online.status === "ergebnis") {
      online.phase = "ergebnis";
      if (!spiel || !spiel.online) {
        starteSpiel();
        spiel.rev = online.rev;
        spiel.online = true;
        spiel.onlineGast = online.rolle === "guest";
      }
      if (online.rolle === "guest" && g.stand && typeof g.stand === "object") onlineSnapshotAnwenden(g.stand);
      if (!beendet) {
        laeuft = false;
        pausiert = false;
        beendet = true;
        spiel.sieg = online.erfolg;
        spiel.endeText = online.text || "Die Runde ist beendet.";
        if (I.ton) I.ton.stoppeMusik();
      }
      if (el.overlay && el.overlay.hidden) zeigeErgebnis();
    }
  }

  function onlineTakt(dt) {
    if (!online.aktiv || online.status !== "spiel" || !laeuft || beendet) return;
    var jetzt = Date.now();
    if (online.rolle === "host") {
      if (!online.startAt || onlineJetzt() >= online.startAt || online.syncSofort) {
        if (online.syncSofort || !online.ersterStandGesendet || jetzt - (online.letzterSync || 0) >= 90) {
          online.ersterStandGesendet = true;
          onlineSyncSenden(Boolean(online.syncSofort));
          online.syncSofort = false;
        }
      }
    } else if (online.rolle === "guest" && spiel && spiel.onlineGast) {
      if (zeiger2.imFeld && (online.letzterZielSync === 0 || jetzt - online.letzterZielSync >= 160)) onlineGastAimSenden(false);
      if (zeiger2.unten && online.gastWaffeAutomatisch && jetzt - (online.letzterGastSchuss || 0) >= 100) onlineGastSchuss(zeiger2.x, zeiger2.y);
    }
  }

  function onlineGastBewegung(dt) {
    if (!spiel) return;
    if (spiel.p2) {
      if (spiel.p2.wechselTimer > 0) spiel.p2.wechselTimer = Math.max(0, spiel.p2.wechselTimer - dt);
      if (spiel.p2.schussCooldown > 0) spiel.p2.schussCooldown = Math.max(0, spiel.p2.schussCooldown - dt);
      if (spiel.p2.trefferBlitz > 0) spiel.p2.trefferBlitz = Math.max(0, spiel.p2.trefferBlitz - dt);
      if (spiel.p2.fehlBlitz > 0) spiel.p2.fehlBlitz = Math.max(0, spiel.p2.fehlBlitz - dt);
      if (spiel.p2.recoil > 0) spiel.p2.recoil = Math.max(0, spiel.p2.recoil - dt * 7);
      if (spiel.p2.nachladen && spiel.p2.nachladeTimer > 0) spiel.p2.nachladeTimer = Math.max(0, spiel.p2.nachladeTimer - dt);
    }
    spiel.ziele.forEach(function (z) {
      z.t += dt;
      if (z.blinken > 0) z.blinken -= dt;
      if (z.wackeln > 0) z.wackeln -= dt;
      if (z.boss) {
        if (z.versteckt) { z.sichtbar = false; return; }
        z.bossT = (z.bossT || 0) + dt;
        if (typeof z.netX === "number") {
          var fb = Math.min(1, dt * 10);
          z.x += (z.netX - z.x) * fb;
          z.y += (z.netY - z.y) * fb;
        }
        z.grundY = z.y; z.sichtY = z.y; z.verdecktY = z.y;
        if (spiel.bossKampf) {
          z.bossPhase = spiel.bossKampf.phase || 1;
          z.sichtbar = !spiel.bossKampf.versteckt && spiel.bossKampf.zustand === "kampf";
        } else z.sichtbar = true;
        return;
      }
      if (z.versteckt) { z.sichtbar = false; return; }
      if (z.verhalten !== "busch" && z.verhalten !== "deckung" && z.verhalten !== "kopf" && z.verhalten !== "ueberraschung" && z.verhalten !== "vordergrund" && typeof z.netX === "number") {
        var ff = Math.min(1, dt * 12);
        z.x += (z.netX - z.x) * ff;
        z.y += (z.netY - z.y) * ff;
        z.grundY = z.grundY + (z.netY - z.grundY) * ff;
        z.sichtbar = true;
        return;
      }
      if (z.verhalten === "busch" || z.verhalten === "deckung" || z.verhalten === "kopf") {
        var kante = z.deckungOben > 0 ? z.deckungOben : F.deckungY;
        if (z.t < z.auf) {
          var q = z.t / z.auf;
          q = 1 - Math.pow(1 - q, 3);
          z.y = z.verdecktY + (z.sichtY - z.verdecktY) * q;
        } else if (z.t < z.auf + z.halt) {
          z.y = z.sichtY + Math.sin((z.t - z.auf) * 5 + z.phase) * Math.min(3, z.hoehe * 0.02);
        } else if (z.t < z.gesamt) {
          var q2 = Math.min(1, (z.t - z.auf - z.halt) / z.ab);
          q2 = q2 * q2;
          z.y = z.sichtY + (z.verdecktY - z.sichtY) * q2;
        }
        z.sichtbar = (z.y - z.hoehe * 0.5) < kante - 4;
      } else if (z.verhalten === "ueberraschung" || z.verhalten === "vordergrund") {
        z.sichtbar = z.t < z.gesamt;
      } else {
        z.x += z.vx * dt + (z.kbX || 0) * dt;
        if (z.kbX) z.kbX *= Math.pow(0.002, dt);
        if (z.bewegung === "fliegen") {
          if (z.bahn === "welle") z.y = z.grundY + Math.sin(z.t * z.freq + z.phase) * z.amp;
          else if (z.bahn === "bogen") z.y = z.grundY - Math.sin(Math.min(Math.PI, z.t * 0.85 + z.phase * 0.15)) * z.bogenAmp;
          else if (z.bahn === "diagonal") z.y = Math.max(z.yMin, Math.min(z.yMax, z.grundY + z.steig * z.t));
          else if (z.bahn === "zickzack") z.y = Math.max(z.yMin, Math.min(z.yMax, z.grundY + Math.sin(z.t * (2.8 + z.freq * 0.5) + z.phase) * z.amp));
          else if (z.bahn === "sturz") z.y = Math.max(z.yMin, Math.min(z.yMax, z.grundY + Math.sin(z.t * 2.1 + z.phase) * z.bogenAmp * 0.85));
          else z.y = z.grundY + Math.sin(z.t * 1.1 + z.phase) * 6;
        } else if (z.bewegung === "huepfen") {
          var h = Math.abs(Math.sin(z.t * 2.1 + z.phase));
          z.y = z.grundY - h * Math.min(110, F.hoehe * 0.18) * (0.7 + z.tiefenAnteil * 0.4);
        } else if (z.bewegung === "schweben") {
          z.y = z.grundY + Math.sin(z.t * 1.25 + z.phase) * 20;
        } else if (z.bewegung === "laufen") {
          z.y = z.grundY + Math.sin(z.t * 7 + z.phase) * 2;
        }
        z.y += z.kbY || 0;
        if (z.kbY) z.kbY *= Math.pow(0.002, dt);
      }
    });
    if (spiel.wasserStrahlen && spiel.wasserStrahlen.length) {
      for (var ws = spiel.wasserStrahlen.length - 1; ws >= 0; ws--) {
        spiel.wasserStrahlen[ws].t += dt;
        if (spiel.wasserStrahlen[ws].t >= spiel.wasserStrahlen[ws].dauer) spiel.wasserStrahlen.splice(ws, 1);
      }
    }
    for (var gw = spiel.gagWuerfe.length - 1; gw >= 0; gw--) {
      var g = spiel.gagWuerfe[gw];
      g.t += dt;
      var p = Math.min(1, g.t / Math.max(0.01, g.dauer));
      g.x = g.x0 + (g.zielX - g.x0) * p;
      g.y = g.y0 + (g.zielY - g.y0) * p - Math.sin(p * Math.PI) * g.bogen;
      g.dreh += dt * 7.5;
      if (g.t >= g.dauer) spiel.gagWuerfe.splice(gw, 1);
    }
    for (var gs = spiel.gagSpritzer.length - 1; gs >= 0; gs--) {
      spiel.gagSpritzer[gs].t += dt;
      if (spiel.gagSpritzer[gs].t >= spiel.gagSpritzer[gs].dauer) spiel.gagSpritzer.splice(gs, 1);
    }
    spiel.bossAngriffe.forEach(function (a) {
      a.t += dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.vy += (a.schwerkraft || 140) * dt;
      a.dreh += (a.drehGeschw || 2) * dt;
    });
    if (spiel.bossAbgang && spiel.bossAbgang.aktiv) spiel.bossAbgang.t += dt * 0.5;
    aktualisierePartikel(dt);
    aktualisiereAmbiente(dt);
    aktualisiereHud();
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
      stilWahl: true
    };
  }

  function apiZustand() {
    var s = spiel;
    var eigen = s ? ((online.aktiv && online.rolle === "guest" && s.p2) ? s.p2 : s) : null;
    var eigenW = eigen ? (I.waffen[eigen.waffeId] || eigen.waffe) : null;
    var extras = [];
    if (s) {
      extras = s.ziele.map(function (z) {
        return {
          id: z.id, x: z.x, y: z.y, type: z.typName || z.typ.name,
          name: z.typ.name, breite: z.breite, hoehe: z.hoehe,
          hp: z.hp, maxHp: z.maxHp, boss: z.boss, bonus: z.bonus,
          gold: z.gold, punkte: z.punkte, panzer: Boolean(z.panzer),
          verhalten: z.verhalten, tiefe: z.tiefe, sichtbar: z.sichtbar,
          bahn: z.bahn, ueberraschung: z.ueberraschung, richtung: z.richtung,
          versteck: typeof z.versteckIdx === "number" ? z.versteckIdx : -1,
          deckungOben: z.deckungOben || 0, fern: Boolean(z.fern),
          t: z.t, auf: z.auf || 0, halt: z.halt || 0, ab: z.ab || 0, gesamt: z.gesamt || 0,
          flugArt: z.flugArt || "", versteckt: Boolean(z.versteckt),
          vx: z.vx || 0, maxFlugZeit: z.maxFlugZeit || 0,
          bossPhase: z.bossPhase || 0, schwarmId: z.schwarmId || ""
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
      waffe: eigen ? eigen.waffeId : auswahl.waffe,
      waffeName: eigenW ? eigenW.name : "",
      waffenDaten: (function () {
        var katalog = {};
        Object.keys(I.waffen).forEach(function (id) {
          var w = I.waffen[id];
          katalog[id] = {
            name: w.name, modus: w.modus, schaden: w.schaden, feuerrate: w.feuerrate,
            magazin: w.magazin, nachladezeit: w.nachladezeit, streuung: w.streuung,
            schuesse: w.schuesse, automatisch: Boolean(w.automatisch), kette: w.kette || 0,
            gag: Boolean(w.gag), unendlich: Boolean(w.unendlich), gagArt: w.gagArt || "",
            spezial: Boolean(w.spezial), wirkung: w.wirkung || "", flaeche: w.flaeche || 0,
            rueckstoss: w.rueckstoss || 0,
            reserve: w.reserveUnendlich ? 0 : (Number(w.reserve) || 0), reserveUnendlich: Boolean(w.reserveUnendlich)
          };
        });
        return katalog;
      })(),
      munition: eigen ? {
        magazin: Math.max(0, eigen.magazin), reserve: Math.max(0, eigen.reserve),
        unendlichReserve: Boolean(eigenW && eigenW.reserveUnendlich), anzeige: munitionAnzeige(eigen)
      } : { magazin: 0, reserve: 0, unendlichReserve: false, anzeige: "0 / 0" },
      waffenMunition: (function () {
        var quelle = eigen && eigen.waffen ? eigen.waffen : (s && s.waffen ? s.waffen : null);
        var katalog = {};
        Object.keys(I.waffen).forEach(function (id) {
          var w = I.waffen[id];
          var m = quelle ? quelle[id] : null;
          var mag = m ? Math.max(0, m.magazin) : 0;
          var res = w.reserveUnendlich ? 0 : (m ? Math.max(0, m.reserve) : 0);
          katalog[id] = { magazin: mag, reserve: res, unendlichReserve: Boolean(w.reserveUnendlich), anzeige: mag + " / " + (w.reserveUnendlich ? "∞" : res) };
        });
        return katalog;
      })(),
      nachladen: eigen ? Boolean(eigen.nachladen) : false,
      nachladeFortschritt: eigen && eigen.nachladen ? Math.max(0, Math.min(1, 1 - eigen.nachladeTimer / Math.max(0.01, eigen.nachladeDauer || (eigenW ? eigenW.nachladezeit : 1)))) : 0,
      waffenWinkel: s ? s.winkel : -Math.PI / 2,
      waffenPosition: s ? { x: s.waffenPosition.x, y: s.waffenPosition.y } : { x: 0, y: 0 },
      combo: s ? s.combo : 0,
      besteCombo: s ? s.besteCombo : 0,
      leben: s ? s.leben : 0,
      restzeit: s ? s.restzeit : null,
      quota: s ? s.quota : 0,
      fortschritt: s ? s.fortschritt : 0,
      levelName: s ? aktuellesLevel().name : (LEVEL_LISTE[Math.max(0, Math.min(MAX_LEVEL - 1, (auswahl.level || 1) - 1))] || {}).name || "",
      hintergrund: s ? backgroundPfad() : "",
      zwischenbossErledigt: s ? Boolean(s.zwischenbossErledigt) : false,
      endbossErledigt: s ? Boolean(s.endbossErledigt) : false,
      levelWechsel: s ? runde2(s.levelWechsel || 0) : 0,
      levelSieg: s ? Boolean(s.levelSieg) : false,
      levelAnzahl: MAX_LEVEL,
      treffer: s ? s.treffer : 0,
      schuesse: s ? s.schuesse : 0,
      fehlschuesse: s ? s.fehlschuesse : 0,
      trefferquote: s && s.schuesse ? s.treffer / s.schuesse : 0,
      multi: s ? s.multi : 1,
      sound: auswahl.sound,
      zwei: s ? Boolean(s.zwei) : Boolean(zweiModus),
      team: {
        punkte: s ? Math.round(s.punkte) : 0,
        treffer: s ? s.treffer : 0,
        schuesse: s ? s.schuesse : 0
      },
      spieler: s && s.p1 && s.p2 ? [
        {
          name: s.p1.name, punkte: Math.round(s.p1.punkte), treffer: s.p1.treffer, schuesse: s.p1.schuesse,
          fehlschuesse: s.p1.fehlschuesse, x: (online.aktiv && online.rolle === "guest" ? online.p1Ziel.x : zeiger.x),
          y: (online.aktiv && online.rolle === "guest" ? online.p1Ziel.y : zeiger.y),
          imFeld: Boolean(online.aktiv && online.rolle === "guest" ? online.p1Ziel.imFeld : zeiger.imFeld),
          magazin: s.magazin, reserve: s.reserve, waffeId: s.waffeId,
          nachladen: Boolean(s.nachladen), combo: s.combo, multi: s.multi
        },
        {
          name: s.p2.name, punkte: Math.round(s.p2.punkte), treffer: s.p2.treffer, schuesse: s.p2.schuesse,
          fehlschuesse: s.p2.fehlschuesse, x: zeiger2.x, y: zeiger2.y, imFeld: Boolean(zeiger2.imFeld),
          magazin: s.p2.magazin, reserve: s.p2.reserve, waffeId: s.p2.waffeId,
          nachladen: Boolean(s.p2.nachladen), combo: s.p2.combo, multi: s.p2.multi
        }
      ] : [],
      online: {
        aktiv: online.aktiv, rolle: online.rolle, status: online.status, phase: online.phase,
        rev: online.rev, startAt: online.startAt, serverJetzt: onlineJetzt(),
        eigeneName: online.eigeneName, partnerName: online.partnerName,
        hostName: online.hostName, guestName: online.guestName,
        unserStart: Boolean(s && s.online), gastWaffeAutomatisch: Boolean(online.gastWaffeAutomatisch),
        gastZiel: { x: online.gastZiel.x, y: online.gastZiel.y, imFeld: online.gastZiel.imFeld },
        p1Ziel: { x: online.p1Ziel.x, y: online.p1Ziel.y, imFeld: online.p1Ziel.imFeld },
        seq: online.seq, gastSchussSeq: online.gastSchussSeq
      },
      spielfluss: s ? (s.spielfluss || "anfang") : "anfang",
      zeit: s ? s.zeit : 0,
      levelZeit: s ? s.levelZeit : 0,
      gagTreffer: s ? (s.gagTreffer || 0) : 0,
      gagAktiv: s ? { wuerfe: s.gagWuerfe.length, spritzer: s.gagSpritzer.length, wasser: (s.wasserStrahlen || []).length } : { wuerfe: 0, spritzer: 0, wasser: 0 },
      bossAngriffe: s ? s.bossAngriffe.length : 0,
      boss: s && s.bossKampf ? {
        aktiv: Boolean(s.bossKampf.aktiv), name: s.bossKampf.name || "", hp: Math.max(0, Number(s.bossKampf.hp) || 0),
        maxHp: Math.max(1, Number(s.bossKampf.maxHp) || 1), phase: s.bossKampf.phase || 1,
        zustand: s.bossKampf.zustand || "ruhe", angriff: s.bossKampf.angriff || "",
        versteckt: Boolean(s.bossKampf.versteckt), besiegt: Boolean(s.bossKampf.besiegt),
        treffer: s.bossKampf.treffer || 0, gagTreffer: s.bossKampf.gagTreffer || 0,
        bonus: s.bossKampf.bonus || 0, teleportAnzahl: s.bossKampf.teleportAnzahl || 0,
        id: s.bossKampf.id || "", anzahl: s.ziele.filter(function (z) { return z.boss; }).length,
        warnung: s.bossKampf.warnung || 0, runde: s.bossKampf.runde || 0,
        maxPhase: s.bossKampf.maxPhase || 3, siege: s.bossKampf.siege || 0,
        art: s.bossKampf.art || "", titel: s.bossKampf.titel || "",
        zwischenboss: Boolean(s.bossKampf.zwischenboss), endboss: Boolean(s.bossKampf.endboss),
        groesse: s.bossKampf.groesse || 1, angriffsZaehler: s.bossKampf.angriffsZaehler || 0,
        angriffe: s.bossKampf.angriffe || 0
      } : { aktiv: false, name: "", hp: 0, maxHp: 1, phase: 1, zustand: "ruhe", angriff: "", versteckt: false, besiegt: false, treffer: 0, gagTreffer: 0, bonus: 0, teleportAnzahl: 0, id: "", anzahl: 0, warnung: 0, runde: 0, maxPhase: 3, siege: 0, art: "", titel: "", zwischenboss: false, endboss: false, groesse: 1, angriffsZaehler: 0, angriffe: 0 },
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
    var erlaubt = ["stufe", "level", "modus", "waffe", "welt", "stil", "sound", "zwei", "online"];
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
    var zweiWunsch = false;
    if (hat(config, "zwei") && config.zwei !== undefined && config.zwei !== null) {
      if (typeof config.zwei !== "boolean") return { ok: false, fehler: "zwei-muss-boolean-sein" };
      zweiWunsch = config.zwei;
    }
    var onlineCfg = null;
    if (hat(config, "online") && config.online !== undefined && config.online !== null) {
      if (typeof config.online !== "object" || Array.isArray(config.online)) {
        return { ok: false, fehler: "online-muss-objekt-sein" };
      }
      onlineCfg = config.online;
      if (onlineCfg.rolle !== "host" && onlineCfg.rolle !== "guest") {
        return { ok: false, fehler: "online-rolle-fehlt" };
      }
    }
    var nurWelt = (hat(config, "welt") || hat(config, "stil")) && Object.keys(config).every(function (k) { return k === "welt" || k === "stil"; });
    if (stilWert) neu.welt = stilWert;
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
    if (onlineCfg) {
      online = onlineLeer();
      online.aktiv = true;
      online.rolle = onlineCfg.rolle === "guest" ? "guest" : "host";
      online.eigeneId = String(onlineCfg.eigeneId || "");
      online.eigeneName = String(onlineCfg.eigeneName || "");
      online.partnerId = String(onlineCfg.partnerId || "");
      online.partnerName = String(onlineCfg.partnerName || "");
      if (Number(onlineCfg.jetzt) > 0) online.clockOffset = Number(onlineCfg.jetzt) - Date.now();
      online.status = "invited";
      online.phase = "lobby";
      zweiModus = false;
      laeuft = false;
      pausiert = false;
      beendet = false;
      startbildschirm = false;
      spiel = null;
      onlineLobbyZeigen();
      return {
        ok: true, stufe: auswahl.stufe, level: auswahl.level, levelAnzahl: MAX_LEVEL,
        welt: auswahl.welt, stil: auswahl.welt, modus: auswahl.modus,
        waffe: auswahl.waffe, sound: auswahl.sound, online: true, rolle: online.rolle
      };
    }
    zweiModus = zweiWunsch;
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
      sound: auswahl.sound,
      zwei: Boolean(zweiModus)
    };
  }

  function apiStartbildschirm() {
    zeigeStartbildschirm();
    return { ok: true };
  }

  function apiStop() {
    if (online.aktiv) onlineVerlassenAnfragen();
    zeigeStartbildschirm();
    return { ok: true };
  }

  function apiPause() {
    if (online.aktiv) return { ok: false, fehler: "online-keine-pause" };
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
    if (online.aktiv) return { ok: false, fehler: "online-keine-pause" };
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
    var erlaubte = ["schiessen", "feuer", "nachladen", "waffe", "pause", "weiter", "neu", "start", "welt", "stil", "onlineStand", "onlineWeg"];
    if (erlaubte.indexOf(name) < 0) return { ok: false, fehler: "unbekannte-aktion" };
    if (daten !== undefined && daten !== null && (typeof daten !== "object" || Array.isArray(daten))) {
      return { ok: false, fehler: "daten-muessen-objekt-sein" };
    }
    daten = daten || {};
    if (name === "onlineStand") { onlineAntwortAnwenden(daten); return { ok: true }; }
    if (name === "onlineWeg") { onlineWegZeigen(daten.text); return { ok: true }; }
    if (name === "pause") return apiPause();
    if (name === "weiter") return apiResume();
    if (name === "start") return apiStart();
    if (name === "neu") {
      if (!spiel) return { ok: false, fehler: "spiel-laeuft-nicht" };
      if (online.aktiv) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      return neuStarten();
    }
    if (name === "welt" || name === "stil") {
      if (laeuft || !startbildschirm) return { ok: false, fehler: "aktion-nicht-erlaubt" };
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
      if (online.aktiv && online.rolle === "guest") {
        onlineGastSchuss(daten.x, daten.y);
        return { ok: true, geschossen: true, spieler: 2, online: true };
      }
      if (spiel.p2) return schiessen(daten.x, daten.y, "api", daten.spieler === 1 ? 1 : 0);
      return schiessen(daten.x, daten.y, "api");
    }
    if (name === "nachladen") {
      if (pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      if (online.aktiv && online.rolle === "guest") return onlineGastNachladen();
      if (spiel.p2) return starteNachladen(daten.spieler === 1 ? 1 : 0);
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
      if (online.aktiv && online.rolle === "guest") return onlineGastWaffeWaehlen(id);
      if (spiel.p2) return waehleWaffe(id, true, daten.spieler === 1 ? 1 : 0);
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
    if (el.nachladenKnopf) {
      var ladeKnopfZeit = 0;
      var loeseNachladenAus = function (ev) {
        if (ev && ev.type === "pointerdown") {
          if (ev.button !== undefined && ev.button !== 0) return;
          ladeKnopfZeit = Date.now();
        } else if (ev && ev.detail !== 0 && Date.now() - ladeKnopfZeit < 800) return;
        apiAktion("nachladen");
      };
      el.nachladenKnopf.addEventListener("pointerdown", loeseNachladenAus);
      el.nachladenKnopf.addEventListener("click", loeseNachladenAus);
    }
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
      if (online.aktiv && online.rolle === "guest") {
        if (online.status === "spiel" && spiel && spiel.onlineGast) {
          tick++;
          bewegeZeiger2(dt);
          onlineGastBewegung(dt);
        }
      } else if (online.aktiv && online.rolle === "host" && online.status === "spiel" && online.startAt > 0 && onlineJetzt() < online.startAt) {
        /* gemeinsamer Vorlauf: das Feld steht noch still */
      } else {
        tick++;
        aktualisiere(dt);
      }
    }
    if (laeuft && !pausiert && !beendet && online.aktiv && online.status === "spiel") {
      onlineTakt(dt);
    }
    if (!startbildschirm && spiel) zeichneSzene(now);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(initialisiere, 0); });
  } else {
    setTimeout(initialisiere, 0);
  }
})();
