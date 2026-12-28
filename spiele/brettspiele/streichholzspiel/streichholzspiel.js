/* 21 Streichhölzer – Schnittstelle 2.0
   Lokal: zwei Spieler am selben Gerät. Online: Der Connector hält den
   Serverstand und schiebt ihn über aktion("stand") herein; dieses Spiel
   kennt weder Raum noch Kennung und ruft selbst kein /api/ auf. */
(function () {
  "use strict";

  const VERSION = "2.0.0";
  const TOTAL = StreichholzRegeln.TOTAL;
  const STILE = ["normal", "maedchen", "buben"];
  let total = TOTAL;
  let maxNehmen = 3;
  let letzter = "verliert";

  const FEHLER = {
    "spiel-nicht-bereit": "Das Spiel ist noch nicht bereit.",
    "konfiguration-muss-objekt-sein": "Die Einstellungen müssen ein Objekt sein.",
    "unbekanntes-feld": "Diese Einstellung kennt das Spiel nicht.",
    "stil-muss-text-sein": "Die Ansicht muss als Text angegeben werden.",
    "spiel-laeuft": "Es läuft bereits eine Partie.",
    "spiel-laeuft-nicht": "Es läuft gerade keine Partie.",
    "daten-muessen-objekt-sein": "Die Aktionsdaten müssen ein Objekt sein.",
    "unbekannte-aktion": "Diese Aktion kennt das Spiel nicht.",
    "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht erlaubt.",
    "anzahl-muss-ganzzahl-sein": "Die Anzahl muss eine ganze Zahl sein.",
    "anzahl-nicht-erlaubt": "Es können nur 1, 2 oder 3 Hölzer genommen werden."
  };

  let bereit = false;
  let startLoeser = null;
  const startVersprechen = new Promise((loeser) => { startLoeser = loeser; });

  let stil = "normal";
  let stilExtern = false;
  let modus = "lokal";
  let onlineModus = false;
  let onlineInfo = null;
  let onlineWarten = false;
  let onlineHinweis = "";
  let laeuft = false;
  let pausiert = false;
  let startbildschirm = true;
  let beendet = false;
  let remaining = TOTAL;
  let current = "red";
  let takenBy = Array(TOTAL).fill(null);
  let tick = 0;
  let winner = "";
  let loser = "";
  function lokaleNamen() {
    var n = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("Spieler 1") : "Spieler 1";
    return { red: n || "Spieler 1", blue: "Spieler 2" };
  }
  let namen = lokaleNamen();
  let endGemeldet = false;
  let letzteSpielId = "";

  /* Klänge über die gemeinsame Soundsteuerung (sound.js). Ohne TGSound,
     Stummschaltung oder erste Bedienung bleibt das Spiel still. */
  var Klang = (function () {
    var geste = false, letzte = {};
    try {
      ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
        window.addEventListener(ev, function () { geste = true; }, { capture: true, once: true, passive: true });
      });
    } catch (e) {}
    function spiele(name, abstand) {
      try {
        if (!geste || typeof TGSound === "undefined" || !TGSound || typeof TGSound.spielen !== "function") return false;
        if (typeof TGSound.an === "function" && !TGSound.an()) return false;
        var jetzt = Date.now();
        if (letzte[name] && jetzt - letzte[name] < (abstand || 60)) return false;
        letzte[name] = jetzt;
        return TGSound.spielen(name) !== false;
      } catch (e) { return false; }
    }
    return { spiele: spiele };
  })();

  const $ = (id) => document.getElementById(id);
  let matches, remainingDisplay, statusDisplay, questionDisplay;
  let redPlayer, bluePlayer, legendRed, legendBlue, takeButtons;
  let startBild, startFehler, pauseKarte, endeKarte, endeText, btnPause;

  function hat(obj, feld) {
    return Object.prototype.hasOwnProperty.call(obj, feld);
  }

  function kopie(wert) {
    return JSON.parse(JSON.stringify(wert));
  }

  function fehler(code, zusatz) {
    const ausgabe = { ok: false, fehler: code, grund: FEHLER[code] || code };
    if (zusatz && typeof zusatz === "object") Object.assign(ausgabe, zusatz);
    return ausgabe;
  }

  function ok(zusatz) {
    return Object.assign({ ok: true }, zusatz || {});
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("streichholz:" + name, { detail: detail || {} }));
    } catch (e) {}
  }

  function stilAusZentral(wert) {
    if (wert === "maedchen" || wert === "buben") return wert;
    return "normal";
  }

  function setzeStil(wert, extern) {
    stil = stilAusZentral(wert);
    if (extern) stilExtern = true;
    document.documentElement.dataset.stil = stil;
    if (document.body) document.body.dataset.stil = stil;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.content = { normal: "#0a211b", maedchen: "#eb7bc0", buben: "#04070b" }[stil] || "#0a211b";
    }
  }

  function nameOf(farbe) {
    return farbe === "red" ? (namen.red || "Spieler 1") : farbe === "blue" ? (namen.blue || "Spieler 2") : "";
  }

  function aktionName(farbe) {
    return nameOf(farbe) || (farbe === "red" ? "Spieler 1" : "Spieler 2");
  }

  function resetZustand() {
    total = TOTAL;
    maxNehmen = 3;
    letzter = "verliert";
    remaining = total;
    current = "red";
    takenBy = Array(total).fill(null);
    tick = 0;
    winner = "";
    loser = "";
    beendet = false;
    laeuft = false;
    pausiert = false;
    endGemeldet = false;
    onlineWarten = false;
    onlineHinweis = "";
  }

  function zustand() {
    const status = startbildschirm ? "start" : beendet ? "beendet" :
      onlineWarten ? "wartet" : laeuft ? "laeuft" : "bereit";
    return {
      version: VERSION,
      laeuft: laeuft,
      beendet: beendet,
      pausiert: pausiert,
      tick: tick,
      level: 1,
      levelAnzahl: 1,
      punkte: beendet ? 1 : 0,
      extras: takenBy.map((farbe, index) => farbe ? { feld: index, farbe: farbe } : null).filter(Boolean),
      richtung: { x: 0, y: 0 },
      startbildschirm: startbildschirm,
      spielerzahl: 2,
      modus: onlineModus ? "online" : "lokal",
      stil: stil,
      online: onlineModus,
      status: status,
      total: total,
      maxnehmen: maxNehmen,
      letzter: letzter,
      remaining: remaining,
      genommen: total - remaining,
      taken: takenBy.slice(),
      current: current,
      namen: { red: namen.red, blue: namen.blue },
      gewinner: winner,
      verlierer: loser,
      hinweis: onlineHinweis,
      spieler: [
        { id: "red", name: namen.red, farbe: "red", aktiv: current === "red" && laeuft && !beendet, bot: false },
        { id: "blue", name: namen.blue, farbe: "blue", aktiv: current === "blue" && laeuft && !beendet, bot: false }
      ]
    };
  }

  function einstellungen() {
    return {
      version: VERSION,
      betrieb: onlineModus ? "online" : "lokal",
      spielerzahl: 2,
      spielerzahlen: [2],
      stil: stil,
      stile: STILE.slice(),
      modi: ["lokal"],
      steuerung: ["zeiger", "tastatur"]
    };
  }

  function drawMatches() {
    if (!matches) return;
    matches.textContent = "";
    for (let i = 0; i < total; i++) {
      const match = document.createElement("div");
      match.className = "match";
      if (takenBy[i]) match.classList.add("taken", takenBy[i]);
      match.innerHTML = '<div class="head"></div><div class="stick"></div>' +
        '<div class="cross"></div><div class="match-number">' + (i + 1) + "</div>";
      matches.appendChild(match);
    }
    remainingDisplay.textContent = String(remaining);
  }

  function render() {
    if (!matches) return;
    if (startbildschirm) {
      $("startbildschirm").hidden = false;
      $("spielFeld").hidden = true;
      pauseKarte.hidden = true;
      endeKarte.hidden = true;
      return;
    }
    $("startbildschirm").hidden = true;
    $("spielFeld").hidden = false;
    pauseKarte.hidden = !pausiert;
    endeKarte.hidden = !beendet;

    redPlayer.classList.toggle("active", current === "red" && laeuft && !beendet);
    bluePlayer.classList.toggle("active", current === "blue" && laeuft && !beendet);
    document.querySelector("#redPlayer strong").textContent = nameOf("red");
    document.querySelector("#bluePlayer strong").textContent = nameOf("blue");
    legendRed.textContent = "Von " + aktionName("red") + " genommen";
    legendBlue.textContent = "Von " + aktionName("blue") + " genommen";

    statusDisplay.className = "status " + (beendet ? "win" : current);
    if (pausiert) {
      statusDisplay.textContent = "PAUSE";
    } else if (beendet) {
      statusDisplay.textContent = aktionName(winner) + " GEWINNT! 🎉";
    } else if (onlineWarten) {
      statusDisplay.textContent = "WARTE AUF DEN ANDEREN SPIELER";
    } else {
      statusDisplay.textContent = aktionName(current) + " IST AM ZUG";
    }

    if (pausiert) {
      questionDisplay.textContent = "Das Spiel ist angehalten.";
    } else if (beendet) {
      const taker = letzter === "gewinnt" ? winner : loser;
      questionDisplay.textContent = onlineHinweis ||
        (aktionName(taker) + " hat das letzte Streichholz genommen.");
    } else if (onlineWarten) {
      questionDisplay.textContent = onlineHinweis || "Warte auf den Spielstand …";
    } else {
      questionDisplay.textContent = onlineHinweis || "Wie viele möchtest du nehmen?";
    }
    if (beendet) {
      const taker = letzter === "gewinnt" ? winner : loser;
      endeText.textContent = aktionName(winner) + " gewinnt. " + aktionName(taker) +
        " hat das letzte Streichholz genommen.";
    }

    takeButtons.forEach((button) => {
      const amount = Number(button.dataset.take);
      button.hidden = amount > maxNehmen;
      button.disabled = beendet || pausiert || !laeuft || onlineWarten || amount > remaining;
    });
    btnPause.textContent = pausiert ? "Weiter" : "Pause";
    btnPause.disabled = startbildschirm || beendet || !laeuft;
  }

  function starteLokal() {
    resetZustand();
    modus = "lokal";
    onlineModus = false;
    onlineInfo = null;
    namen = lokaleNamen();
    startbildschirm = false;
    laeuft = true;
    beendet = false;
    Klang.spiele("minensuche-neustart", 180);
    setzeStil(stil, false);
    render();
  }

  function start(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    let konfig = konfiguration;
    if (konfig === undefined || konfig === null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) {
      return fehler("konfiguration-muss-objekt-sein");
    }
    const erlaubt = ["stil", "online"];
    for (const feld in konfig) {
      if (!hat(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined && typeof konfig.stil !== "string") {
      return fehler("stil-muss-text-sein");
    }
    const nurStil = konfig.stil !== undefined && Object.keys(konfig).length === 1;

    if (konfig.online !== undefined) {
      const online = konfig.online;
      if (!online || typeof online !== "object" || Array.isArray(online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      if (laeuft) return fehler("spiel-laeuft");
      if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
      resetZustand();
      onlineModus = true;
      onlineInfo = kopie(online);
      modus = "online";
      if (onlineInfo.name) namen.red = String(onlineInfo.name);
      startbildschirm = false;
      onlineWarten = true;
      render();
      return ok({ modus: "online", stil: stil });
    }

    if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
    if (nurStil) return ok({ stil: stil });
    if (laeuft || (!startbildschirm && onlineModus)) return fehler("spiel-laeuft");
    starteLokal();
    return ok({ modus: "lokal", spielerzahl: 2, stil: stil });
  }

  function startbildschirmZeigen() {
    resetZustand();
    onlineModus = false;
    onlineInfo = null;
    modus = "lokal";
    startbildschirm = true;
    namen = lokaleNamen();
    render();
    return ok();
  }

  function stop() {
    return startbildschirmZeigen();
  }

  function pause() {
    if (!laeuft || beendet || startbildschirm) return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!laeuft || beendet || startbildschirm) return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    emit("weiter", { tick: tick });
    render();
    return ok({ pausiert: false });
  }

  function endStand() {
    const ergebnis = {
      grund: "gewonnen",
      punkte: 1,
      level: 1,
      levelAnzahl: 1,
      tick: tick,
      zuege: tick,
      gewinner: winner,
      verlierer: loser
    };
    emit("ende", ergebnis);
  }

  function nehmen(anzahl) {
    const n = Number(anzahl);
    if (!Number.isInteger(n)) return fehler("anzahl-muss-ganzzahl-sein");
    if (!StreichholzRegeln.erlaubt(n, remaining, maxNehmen)) {
      Klang.spiele("denk-falsch", 150);
      const f = fehler("anzahl-nicht-erlaubt");
      f.grund = "Es können nur 1 bis " + maxNehmen + " Hölzer genommen werden.";
      return f;
    }
    if (startbildschirm) return fehler("spiel-laeuft-nicht");
    if (!laeuft || beendet) return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");

    if (onlineModus) {
      tick += 1;
      emit("nehmen", { anzahl: n });
      return ok({ aktion: "nehmen", anzahl: n });
    }

    const zug = StreichholzRegeln.nehmen(remaining, n, current, letzter, maxNehmen);
    for (let i = remaining - n; i < remaining; i++) takenBy[i] = current;
    remaining = zug.rest;
    tick += 1;

    if (zug.beendet) {
      Klang.spiele("arcade-sieg", 200);
      winner = zug.sieger;
      loser = zug.verlierer;
      beendet = true;
      laeuft = false;
      drawMatches();
      render();
      endStand();
      return ok({ aktion: "nehmen", anzahl: n, beendet: true });
    }
    Klang.spiele("arcade-sammeln", 90);
    current = zug.naechste;
    drawMatches();
    render();
    return ok({ aktion: "nehmen", anzahl: n });
  }

  function neu() {
    if (onlineModus) {
      emit("neu", {});
      return ok({ aktion: "neu" });
    }
    if (startbildschirm) return fehler("spiel-laeuft-nicht");
    resetZustand();
    startbildschirm = false;
    laeuft = true;
    beendet = false;
    namen = lokaleNamen();
    Klang.spiele("minensuche-neustart", 180);
    drawMatches();
    render();
    return ok({ aktion: "neu" });
  }

  function standUebernehmen(daten) {
    if (!onlineModus) return fehler("aktion-nicht-erlaubt");
    const d = daten || {};
    const vorherTick = tick, vorherBeendet = beendet, vorherRemaining = remaining, vorherSpielId = letzteSpielId;
    onlineHinweis = typeof d.hinweis === "string" ? d.hinweis : "";
    const g = d.spiel || null;
    if (!g) {
      onlineWarten = true;
      laeuft = false;
      beendet = false;
      drawMatches();
      render();
      return ok();
    }

    const spielId = String(g.id || "");
    if (spielId && spielId !== letzteSpielId) {
      letzteSpielId = spielId;
      endGemeldet = false;
    }
    var ersatz = lokaleNamen();
    namen.red = String(g.redName || ersatz.red);
    namen.blue = String(g.blueName || ersatz.blue);
    total = Number(g.total) > 0 ? Number(g.total) : TOTAL;
    maxNehmen = Number(g.maxnehmen) > 0 ? Number(g.maxnehmen) : 3;
    letzter = g.letzter === "gewinnt" ? "gewinnt" : "verliert";
    current = g.current === "blue" ? "blue" : "red";
    remaining = Math.max(0, Math.min(total, Number.isFinite(Number(g.remaining)) ? Number(g.remaining) : total));
    const liste = Array.isArray(g.taken) ? g.taken : [];
    takenBy = Array.from({ length: total }, (_, i) => {
      const farbe = liste[i];
      return farbe === "red" || farbe === "blue" ? farbe : null;
    });
    tick = Number.isFinite(Number(g.zuege)) ? Math.max(0, Number(g.zuege)) : total - remaining;
    beendet = g.status === "finished";
    laeuft = g.status === "active";
    onlineWarten = g.status === "invited";
    winner = g.winner === "red" || g.winner === "blue" ? g.winner :
      beendet ? (current === "red" ? "blue" : "red") : "";
    loser = g.loser === "red" || g.loser === "blue" ? g.loser :
      beendet ? current : "";
    if (!onlineHinweis && (beendet || onlineWarten) && g.note && typeof g.note === "string") {
      onlineHinweis = g.note;
    }
    if (beendet) pausiert = false;
    drawMatches();
    render();
    if (beendet && !vorherBeendet) {
      Klang.spiele("arcade-sieg", 200);
    } else if (!beendet && tick > vorherTick && remaining < vorherRemaining) {
      Klang.spiele("arcade-sammeln", 90);
    } else if (!beendet && ((spielId && spielId !== vorherSpielId) || (vorherTick > 0 && tick === 0))) {
      Klang.spiele("minensuche-neustart", 180);
    }
    if (beendet && !endGemeldet) {
      endGemeldet = true;
      endStand();
    }
    return ok();
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) {
      return fehler("daten-muessen-objekt-sein");
    }
    const erlaubt = ["nehmen", "neu", "stand"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "stand") return standUebernehmen(daten);
    if (name === "nehmen") return nehmen(daten.anzahl);
    if (name === "neu") return neu();
    return fehler("aktion-nicht-erlaubt");
  }

  function bindeBedienung() {
    $("btnStart").addEventListener("click", () => {
      startFehler.textContent = "";
      const ergebnis = start();
      if (!ergebnis.ok) startFehler.textContent = ergebnis.grund || "Das Spiel konnte nicht gestartet werden.";
    });
    takeButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const ergebnis = nehmen(Number(button.dataset.take));
        if (!ergebnis.ok) questionDisplay.textContent = ergebnis.grund || "Dieser Zug ist nicht möglich.";
      });
    });
    $("restart").addEventListener("click", () => {
      const ergebnis = neu();
      if (!ergebnis.ok) questionDisplay.textContent = ergebnis.grund || "Neustart nicht möglich.";
    });
    $("btnMenue").addEventListener("click", () => startbildschirmZeigen());
    $("btnPause").addEventListener("click", () => {
      const ergebnis = pausiert ? resume() : pause();
      if (!ergebnis.ok) questionDisplay.textContent = ergebnis.grund || "Pause nicht möglich.";
    });
    $("btnWeiter").addEventListener("click", () => resume());
    $("btnPauseMenue").addEventListener("click", () => startbildschirmZeigen());
    $("btnNochmal").addEventListener("click", () => {
      const ergebnis = neu();
      if (!ergebnis.ok) questionDisplay.textContent = ergebnis.grund || "Neustart nicht möglich.";
    });
    $("btnEndeMenue").addEventListener("click", () => startbildschirmZeigen());
    document.addEventListener("keydown", (ereignis) => {
      if (startbildschirm || ereignis.repeat) return;
      if (ereignis.key === "Escape") {
        pause();
        return;
      }
      if (pausiert) return;
      if (/^[1-9]$/.test(ereignis.key)) {
        const zahl = Number(ereignis.key);
        if (zahl < 1 || zahl > maxNehmen) return;
        const ziel = document.activeElement;
        if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "TEXTAREA" || ziel.tagName === "SELECT")) return;
        nehmen(zahl);
      }
    });
  }

  function baueStartbild() {
    if (!startBild) return;
    startBild.textContent = "";
    for (let i = 0; i < TOTAL; i++) {
      const holz = document.createElement("span");
      holz.className = "start-holz";
      startBild.appendChild(holz);
    }
  }

  function initialisiere() {
    matches = $("matches");
    remainingDisplay = $("remaining");
    statusDisplay = $("status");
    questionDisplay = $("question");
    redPlayer = $("redPlayer");
    bluePlayer = $("bluePlayer");
    legendRed = $("legendRed");
    legendBlue = $("legendBlue");
    takeButtons = document.querySelectorAll(".take");
    startBild = $("startBild");
    startFehler = $("startFehler");
    pauseKarte = $("pauseKarte");
    endeKarte = $("endeKarte");
    endeText = $("endeText");
    btnPause = $("btnPause");

    const zentral = document.documentElement.dataset.stil;
    setzeStil(zentral === "maedchen" || zentral === "buben" ? zentral : "normal", false);
    baueStartbild();
    bindeBedienung();
    drawMatches();
    render();

    bereit = true;
    emit("bereit", { version: VERSION });
    if (startLoeser) {
      startLoeser({ ok: true, version: VERSION });
      startLoeser = null;
    }
  }

  const api = {
    name: "21 Streichhölzer",
    version: VERSION,
    get bereit() { return bereit; },
    whenReady: function () {
      return bereit ? Promise.resolve({ ok: true, version: VERSION }) : startVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirmZeigen,
    stop: stop,
    pause: pause,
    resume: resume,
    aktion: aktion
  };
  Object.freeze(api);
  window.Streichholz = api;

  function los() {
    initialisiere();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", los, { once: true });
  } else {
    los();
  }
})();
