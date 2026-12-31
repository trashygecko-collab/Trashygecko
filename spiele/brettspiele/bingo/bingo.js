/* Bingo – Schnittstelle 2.0, grundlegend erneuert
   Regeln: 5×5-Karte mit 25 verschiedenen Zahlen aus 1–75, keine Buchstaben,
   keine Freifelder. Alle 7,5 Sekunden zieht die Runde automatisch eine neue Zahl.
   Einzelspieler (Ziele: eine Reihe, zwei Reihen, volle Karte), Zweispieler
   lokal (zwei getrennte Karten auf einem Gerät) und Online über den Connector.

   Aktionen:
     start {modus:"solo"|"zwei", ziel:"eins"|"zwei"|"voll", karten:1|2},
     pause, weiter, markieren {zahl, karte, spieler}, naechste, neu, stand
   Ereignisse der Seite:
     bingo:bereit|ende|pausiert|weiter
   Online-Absichten an die Connector-Brücke:
     bingo:create|beitreten|start|markieren|karten|pause|weiter|naechste|reset
*/
(function () {
  "use strict";

var Klang = (function () {
  var bereit = false, letzte = {};
  function oeffnen() { bereit = true; }
  if (typeof document !== "undefined") {
    ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
      document.addEventListener(ev, oeffnen, { capture: true, once: true, passive: true });
    });
  }
  return {
    spiele: function (name, abstand, laut = 0.45) {
      if (!bereit) return false;
      if (!window.TGSound || typeof TGSound.an !== "function" || !TGSound.an()) return false;
      var jetzt = Date.now(), ms = abstand || 60;
      if (letzte[name] && jetzt - letzte[name] < ms) return false;
      letzte[name] = jetzt;
      try { TGSound.spielen(name, laut); return true; } catch (e) { return false; }
    }
  };
})();

  const VERSION = "2.0.0";
  const R = BingoRegeln;
  const FELDER = R.FELDER, MAXZAHL = R.MAXZAHL, ZIEHEN_MS = R.ZIEHEN_MS;
  const STILE = ["normal", "maedchen", "buben"];
  const $ = (id) => document.getElementById(id);
  const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt, feld);
  const kopie = (wert) => JSON.parse(JSON.stringify(wert));
  const setText = (el, text) => {
    if (!el) return;
    const s = String(text == null ? "" : text);
    if (el.textContent !== s) el.textContent = s;
  };

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((aufloesen) => { bereitLoeser = aufloesen; });

  let stil = "normal", stilExtern = false;
  let startbildschirm = true, modusWunsch = "solo", zielWunsch = "eins";
  let kartenWunsch = 1, kartenSync = "";
  let lokal = null;
  let online = false, onlineInfo = null, onlineGame = null, onlineHinweis = "", beitrittVersucht = false;
  let endGemeldet = "", tick = 0, letzteKugelZahl = 0;
  let zahlenSignatur = null, kartenSignatur = "", kartenDom = [];
  let tickTakt = 0;
  const el = {};

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }
  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("bingo:" + name, { detail: detail || {} }));
    } catch (e) { /* Ein älterer Browser ohne CustomEvent stoppt das Spiel nicht. */ }
  }

  // --------------------------------------------------------------- Stil
  function setzeStil(wert, extern) {
    const neu = wert === "maedchen" || wert === "buben" ? wert : "normal";
    stil = neu;
    document.documentElement.setAttribute("data-stil", neu);
    document.body.setAttribute("data-stil", neu);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", neu === "buben" ? "#04070b" : neu === "maedchen" ? "#eb7bc0" : "#081d18");
    if (extern) stilExtern = true;
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stilwahl === neu ? "true" : "false");
    });
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern;
  }
  function gespeicherterStil() {
    try {
      const wert = localStorage.getItem("bingo-stil");
      if (STILE.indexOf(wert) >= 0) return wert;
    } catch (e) { /* ohne Speicher gilt der Connector-Stil */ }
    return window.TGStil && typeof TGStil.lokal === "function"
      ? ({ klassisch: "normal", maedchen: "maedchen", buben: "buben" }[TGStil.lokal()] || "normal")
      : "normal";
  }

  function gespeicherteKarten() {
    try { return localStorage.getItem("bingo-karten") === "2" ? 2 : 1; } catch (e) { return 1; }
  }
  function kartenWunschSetzen(wert) {
    kartenWunsch = Number(wert) === 2 ? 2 : 1;
    try { localStorage.setItem("bingo-karten", String(kartenWunsch)); } catch (e) { /* ohne Speicher */ }
  }

  // --------------------------------------------------------------- lokal
  function lokaleNamen(modus) {
    var name = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("") : "";
    return modus === "zwei" ? [name || "Spieler 1", "Spieler 2"] : [name || "Du"];
  }
  function lokaleNotiz(modus, kartenAnzahl) {
    if (modus === "zwei") return "Beide Karten sind bereit – die erste Zahl kommt in 7,5 Sekunden.";
    return (kartenAnzahl > 1 ? "Beide Karten sind bereit" : "Die Karte ist bereit") +
      " – die erste Zahl kommt in 7,5 Sekunden.";
  }
  function lokaleSpielerBauen(modus, karten) {
    const m = modus === "zwei" ? "zwei" : "solo";
    const namen = lokaleNamen(m);
    if (m === "zwei") {
      return namen.map((name, i) => ({
        id: "p" + i, name: name,
        karten: [karten[i]], marken: [R.marken()],
        anzahl: [0], linien: [0], gewonnen: false
      }));
    }
    return [{
      id: "p0", name: namen[0],
      karten: karten, marken: karten.map(() => R.marken()),
      anzahl: karten.map(() => 0), linien: karten.map(() => 0), gewonnen: false
    }];
  }
  function starteLokal(modus, ziel) {
    const m = modus === "zwei" ? "zwei" : "solo";
    const zielId = m === "zwei" ? "eins" : (R.ZIELE[ziel] ? ziel : zielWunsch);
    const kartenAnzahl = m === "zwei" ? 1 : kartenWunsch;
    const karten = R.kartenBauen(m === "zwei" ? 2 : kartenAnzahl, Math.random);
    lokal = {
      modus: m, ziel: zielId, runde: 1, kartenAnzahl: kartenAnzahl, gewinnKarte: -1,
      spieler: lokaleSpielerBauen(m, karten),
      gezogen: [], aktuell: 0, status: "spiel",
      pausiert: false, restMs: 0, naechsteZeit: Date.now() + ZIEHEN_MS,
      sieger: "", siegerName: "", note: lokaleNotiz(m, kartenAnzahl)
    };
    online = false; onlineInfo = null; onlineGame = null; onlineHinweis = "";
    beitrittVersucht = false; startbildschirm = false; endGemeldet = "";
    tick = 0; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    modusWunsch = m; zielWunsch = zielId;
    Klang.spiele("minensuche-neustart", 200);
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* egal */ }
    return ok({ modus: m, ziel: zielId, karten: FELDER, kartenAnzahl: kartenAnzahl, zahlen: MAXZAHL, takt: ZIEHEN_MS, stil: stil });
  }
  function lokalNeueRunde() {
    if (!lokal) return false;
    const m = lokal.modus;
    const runde = (lokal.runde || 0) + 1;
    const kartenAnzahl = m === "zwei" ? 1
      : Math.max(1, lokal.spieler[0] && Array.isArray(lokal.spieler[0].karten) ? lokal.spieler[0].karten.length : kartenWunsch);
    const karten = R.kartenBauen(m === "zwei" ? 2 : kartenAnzahl, Math.random);
    lokal.runde = runde;
    lokal.kartenAnzahl = kartenAnzahl;
    lokal.gewinnKarte = -1;
    lokal.ziel = m === "zwei" ? "eins" : lokal.ziel;
    lokal.spieler = lokaleSpielerBauen(m, karten);
    lokal.gezogen = []; lokal.aktuell = 0; lokal.status = "spiel";
    lokal.pausiert = false; lokal.restMs = 0;
    lokal.naechsteZeit = Date.now() + ZIEHEN_MS;
    lokal.sieger = ""; lokal.siegerName = "";
    lokal.note = "Neue Karten – die nächste Zahl kommt in 7,5 Sekunden.";
    endGemeldet = ""; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    Klang.spiele("minensuche-neustart", 200);
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* egal */ }
    return true;
  }
  function meldeEnde(schluessel, grund, punkte, sieger, name) {
    if (endGemeldet === schluessel) return;
    endGemeldet = schluessel;
    if (sieger && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const konfetti = document.createElement("div");
      konfetti.className = "bingoKonfetti";
      konfetti.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 36; i++) {
        const teil = document.createElement("i");
        teil.style.setProperty("--links", Math.random()*100 + "%");
        teil.style.setProperty("--dauer", Math.random()*.55 + "s");
        teil.style.setProperty("--farbe", ["#e8c86b", "#e94d6c", "#59b8ed", "#6cd17b"][i%4]);
        konfetti.appendChild(teil);
      }
      document.body.appendChild(konfetti);
      window.setTimeout(() => konfetti.remove(), 2800);
    }
    if (!sieger) Klang.spiele(lokal && lokal.modus === "solo" && !online ? "arcade-niederlage" : "arcade-ereignis", 250);
    else Klang.spiele("arcade-sieg", 250, 0.42);
    emit("ende", {
      grund: grund, punkte: punkte, level: 1, levelAnzahl: 1, tick: tick,
      sieger: sieger || "", name: name || ""
    });
  }
  function lokalEnde(gewinnerIndex, gewinnKarte, note) {
    if (!lokal) return;
    lokal.status = "ende"; lokal.pausiert = false; lokal.naechsteZeit = 0; lokal.restMs = 0;
    lokal.note = note;
    lokal.gewinnKarte = -1;
    lokal.spieler.forEach((s) => { s.gewonnen = false; });
    if (gewinnerIndex >= 0 && lokal.spieler[gewinnerIndex]) {
      const s = lokal.spieler[gewinnerIndex];
      s.gewonnen = true; lokal.sieger = s.id; lokal.siegerName = s.name;
      if (Number.isInteger(gewinnKarte) && gewinnKarte >= 0) lokal.gewinnKarte = gewinnKarte;
    } else {
      lokal.sieger = ""; lokal.siegerName = "";
    }
    const erster = lokal.spieler[0];
    const punkte = erster && Array.isArray(erster.anzahl) ? (erster.anzahl[0] || 0) : 0;
    meldeEnde("lokal:" + lokal.runde,
      lokal.sieger ? (lokal.modus === "solo" ? "gewonnen" : "sieger") : "verloren",
      punkte, lokal.sieger, lokal.siegerName);
  }
  function lokalZiehen() {
    if (!lokal || lokal.status !== "spiel" || lokal.pausiert) return false;
    const zug = R.ziehen(lokal.gezogen, Math.random);
    if (zug.fehler) {
      lokalEnde(-1, -1, "Alle 75 Zahlen sind gezogen – kein Gewinner.");
      return false;
    }
    const zahl = zug.zahl;
    lokal.gezogen.push(zahl);
    lokal.aktuell = zahl;
    tick++;
    lokal.note = "Zahl " + zahl + " gezogen.";
    if (lokal.gezogen.length >= MAXZAHL) {
      // Letzte Chance: Nach der 75. Zahl bleiben 7,5 Sekunden zum Fertigmarkieren.
      lokal.naechsteZeit = Date.now() + ZIEHEN_MS;
      lokal.note = "Alle 75 Zahlen sind gezogen – letzte Chance zum Markieren.";
    }

    return true;
  }
  function lokalMarkieren(spielerIndex, karteIndex, zahl) {
    if (!lokal || lokal.status !== "spiel") return false;
    const s = lokal.spieler[spielerIndex];
    const k = Number.isInteger(karteIndex) && karteIndex >= 0 ? karteIndex : 0;
    if (!s || !Array.isArray(s.karten) || !s.karten[k] ||
        !Array.isArray(s.marken) || !Array.isArray(s.marken[k])) return false;
    const r = R.markieren(s.karten[k], s.marken[k], zahl, lokal.gezogen);
    if (r.fehler) { Klang.spiele("denk-falsch", 150); return false; }
    s.anzahl[k] = R.anzahl(s.marken[k]);
    s.linien[k] = R.linien(s.marken[k]);
    tick++;
    let beendet = false;
    if (r.marke) {
      const ziel = lokal.modus === "zwei" ? "eins" : lokal.ziel;
      if (R.zielErreicht(s.marken[k], ziel)) {
        beendet = true;
        if (lokal.modus === "zwei") {
          lokalEnde(spielerIndex, 0, s.name + " gewinnt mit einer vollen Reihe!");
        } else {
          const kartenText = s.karten.length > 1 ? " Karte " + (k + 1) + " hat das Ziel erreicht." : "";
          const text = lokal.ziel === "voll" ? "Geschafft! Volle Karte." + kartenText
            : lokal.ziel === "zwei" ? "Geschafft! Zwei Reihen sind voll." + kartenText
            : "Geschafft! Eine Reihe ist voll." + kartenText;
          lokalEnde(spielerIndex, k, text);
        }
      }
    }
    if (!beendet) Klang.spiele(r.marke ? "holz-klick" : "bejeweled-swap", 70);
    render();
    return true;
  }
  function lokalPausieren() {
    if (!lokal || lokal.status !== "spiel") return false;
    if (lokal.pausiert) return true;
    const jetzt = Date.now();
    lokal.restMs = Math.max(0, Math.min(ZIEHEN_MS, (lokal.naechsteZeit || jetzt) - jetzt));
    lokal.naechsteZeit = 0;
    lokal.pausiert = true;
    lokal.note = "Pause – die Ziehung steht.";
    tick++;
    render();
    emit("pausiert", { tick: tick });
    return true;
  }
  function lokalFortsetzen() {
    if (!lokal || lokal.status !== "spiel" || !lokal.pausiert) return false;
    const rest = lokal.restMs > 0 ? lokal.restMs : 50;
    lokal.naechsteZeit = Date.now() + rest;
    lokal.restMs = 0;
    lokal.pausiert = false;
    lokal.note = "Weiter geht's – die nächste Zahl kommt gleich.";
    tick++;
    render();
    emit("weiter", { tick: tick });
    return true;
  }

  // --------------------------------------------------------------- online
  function starteOnline(info) {
    online = true;
    onlineInfo = { id: info.id, name: info.name || "Spieler", marke: info.marke || "" };
    onlineGame = null; onlineHinweis = ""; lokal = null;
    startbildschirm = true; beitrittVersucht = false; endGemeldet = "";
    kartenSync = "";
    tick = 0; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    render();
    return ok({ modus: "online", online: { id: onlineInfo.id, name: onlineInfo.name }, stil: stil,
      kartenAnzahl: kartenWunsch, kartenWunsch: kartenWunsch });
  }
  function uebernehmeStand(game, hinweis) {
    onlineHinweis = typeof hinweis === "string" ? hinweis : "";
    onlineGame = game ? kopie(game) : null;
    if (!onlineGame) {
      startbildschirm = true; kartenSync = "";
      render();
      return ok();
    }
    if (!Array.isArray(onlineGame.gezogen)) onlineGame.gezogen = [];
    if (!Array.isArray(onlineGame.spieler)) onlineGame.spieler = [];
    if (typeof onlineGame.status !== "string") onlineGame.status = "invited";
    const ich = onlineGame.spieler.find((s) => s && s.id === onlineInfo.id);
    if (!ich && onlineGame.status === "invited" && !beitrittVersucht) {
      beitrittVersucht = true;
      emit("beitreten");
    }
    // Vor der Runde (Lobby) zeigt die Seite die Startseite mit der persönlichen
    // Kartenzahl; ab dem Start die Kartenansicht.
    startbildschirm = onlineGame.status === "invited";
    if (!startbildschirm) kartenSync = "";
    if (onlineGame.status === "ende") {
      const sieger = onlineGame.sieger || "";
      const name = onlineGame.siegerName ||
        ((onlineGame.spieler.find((s) => s && s.id === sieger) || {}).name) || "";
      const meine = ich && Array.isArray(ich.anzahl) ? (ich.anzahl[0] || 0) : (ich ? (ich.anzahl || 0) : 0);
      meldeEnde("online:" + (onlineGame.id || "") + ":" + (onlineGame.runde || 0),
        sieger ? (ich && sieger === onlineInfo.id ? "gewonnen" : "verloren") : "verloren",
        meine, sieger, name);
    }
    render();
    return ok();
  }

  // --------------------------------------------------------------- Start/API
  function start(konfiguration) {
    if (konfiguration !== undefined && konfiguration !== null &&
        (typeof konfiguration !== "object" || Array.isArray(konfiguration))) {
      return fehler("konfiguration-muss-objekt-sein");
    }
    const k = konfiguration || {};
    const erlaubt = ["stil", "modus", "online", "ziel", "karten"];
    for (const feld of Object.keys(k)) {
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (hat(k, "stil") && typeof k.stil !== "string") return fehler("stil-muss-text-sein");
    if (hat(k, "modus") && k.modus !== "solo" && k.modus !== "zwei") return fehler("unbekannter-modus");
    if (hat(k, "ziel") && !R.ZIELE[k.ziel]) return fehler("unbekanntes-ziel");
    if (hat(k, "karten") && k.karten !== 1 && k.karten !== 2) return fehler("ungueltige-kartenzahl");
    if (hat(k, "online") && (!k.online || typeof k.online !== "object" || Array.isArray(k.online))) {
      return fehler("online-muss-objekt-sein");
    }
    if (hat(k, "online") && (typeof k.online.id !== "string" || !k.online.id)) {
      return fehler("online-id-fehlt");
    }
    if (hat(k, "karten")) kartenWunschSetzen(k.karten);
    if (hat(k, "stil")) setzeStil(k.stil, true);
    if (hat(k, "online")) return starteOnline(k.online);
    // Nur die Ansicht umstellen: Der Connector übergibt so den Stil, ohne
    // eine Partie zu beginnen.
    if (hat(k, "stil") && !hat(k, "modus") && !hat(k, "ziel") && startbildschirm) {
      render();
      return ok({ stil: stil, stilWahl: !stilExtern });
    }
    if (!startbildschirm && lokal) return fehler("spiel-laeuft");
    return starteLokal(hat(k, "modus") ? k.modus : modusWunsch, hat(k, "ziel") ? k.ziel : zielWunsch);
  }
  function startbildschirmZeigen() {
    lokal = null; online = false; onlineInfo = null; onlineGame = null; onlineHinweis = "";
    beitrittVersucht = false; stilExtern = false; startbildschirm = true; kartenSync = "";
    endGemeldet = ""; tick = 0; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* egal */ }
    return ok();
  }
  function pause() {
    if (startbildschirm) return fehler("spiel-laeuft-nicht");
    if (online) {
      if (!onlineGame || onlineGame.status !== "spiel") return fehler("spiel-laeuft-nicht");
      if (!onlineGame.pausiert) emit("pause");
      return ok({ pausiert: true });
    }
    if (!lokal || lokal.status !== "spiel") return fehler("spiel-laeuft-nicht");
    if (lokal.pausiert) return ok({ pausiert: true });
    lokalPausieren();
    return ok({ pausiert: true });
  }
  function resume() {
    if (startbildschirm) return fehler("spiel-laeuft-nicht");
    if (online) {
      if (!onlineGame || onlineGame.status !== "spiel") return fehler("spiel-laeuft-nicht");
      if (onlineGame.pausiert) emit("weiter");
      return ok({ pausiert: false });
    }
    if (!lokal || lokal.status !== "spiel") return fehler("spiel-laeuft-nicht");
    if (!lokal.pausiert) return ok({ pausiert: false });
    lokalFortsetzen();
    return ok({ pausiert: false });
  }
  function zustand() {
    const g = online ? onlineGame : lokal;
    const ich = online && g ? (g.spieler || []).find((s) => s && s.id === onlineInfo.id) : null;
    const eigeneQuelle = online ? ich : (lokal && lokal.spieler ? lokal.spieler[0] : null);
    const kartenQuelle = eigeneQuelle && Array.isArray(eigeneQuelle.karten) ? eigeneQuelle.karten
      : (eigeneQuelle && Array.isArray(eigeneQuelle.karte) ? [eigeneQuelle.karte] : []);
    const karten = kartenQuelle.map((k) => (Array.isArray(k) ? k.slice() : []));
    const markiertQuelle = online && eigeneQuelle ? eigeneQuelle.markiert : null;
    const markenQuelle = eigeneQuelle && Array.isArray(eigeneQuelle.marken) ? eigeneQuelle.marken : null;
    const markenKarten = karten.map((k, ki) => {
      if (online) {
        let liste = [];
        if (Array.isArray(markiertQuelle)) {
          if (Array.isArray(markiertQuelle[ki])) liste = markiertQuelle[ki];
          else if (ki === 0 && markiertQuelle.length && typeof markiertQuelle[0] === "number") liste = markiertQuelle;
        }
        return k.map((z) => liste.indexOf(z) >= 0);
      }
      const ml = markenQuelle && Array.isArray(markenQuelle[ki]) ? markenQuelle[ki]
        : (markenQuelle && typeof markenQuelle[0] === "boolean" ? markenQuelle : null);
      return ml ? ml.slice() : R.marken();
    });
    const zahlenFuer = (feld, ersatz) => karten.map((_, ki) => {
      if (!eigeneQuelle) return 0;
      const arr = eigeneQuelle[feld];
      if (Array.isArray(arr)) return Number(arr[ki] || 0);
      if (ki === 0 && typeof arr === "number") return arr;
      return ersatz(ki);
    });
    const anzahlKarten = zahlenFuer("anzahl", (ki) => R.anzahl(markenKarten[ki]));
    const linienKarten = zahlenFuer("linien", (ki) => R.linien(markenKarten[ki]));
    const karte = karten[0] || [];
    const marken = markenKarten[0] || [];
    const anzahl = anzahlKarten[0] || 0;
    const linien = linienKarten[0] || 0;
    const status = online ? (g ? g.status : "invited") : (lokal ? lokal.status : "start");
    const pausiert = online ? !!(g && g.pausiert) : !!(lokal && lokal.pausiert);
    const gezogen = g && Array.isArray(g.gezogen) ? g.gezogen.slice() : [];
    const rest = g && typeof g.rest === "number" ? g.rest : MAXZAHL - gezogen.length;
    const liste = g && Array.isArray(g.spieler) ? g.spieler : [];
    return {
      laeuft: !startbildschirm,
      pausiert: pausiert,
      tick: tick,
      richtung: { x: 0, y: 0 },
      level: 1,
      punkte: anzahl,
      extras: [],
      startbildschirm: startbildschirm,
      modus: online ? "online" : (lokal ? lokal.modus : "solo"),
      stil: stil,
      stilWahl: !stilExtern && !online,
      runde: g ? (g.runde || 0) : 0,
      status: status,
      phase: status,
      gezogen: gezogen,
      rest: rest,
      karte: karte,
      marken: marken,
      linien: linien,
      anzahl: anzahl,
      karten: karten,
      markenKarten: markenKarten,
      anzahlKarten: anzahlKarten,
      linienKarten: linienKarten,
      kartenAnzahl: karten.length,
      kartenWunsch: kartenWunsch,
      sieger: g ? (g.sieger || "") : "",
      siegerName: g ? (g.siegerName || "") : "",
      ziel: online ? (g && g.ziel ? g.ziel : "eins") : (lokal ? lokal.ziel : "eins"),
      note: onlineHinweis || (g ? (g.note || "") : ""),
      spieler: liste.map((s) => {
        const a = Array.isArray(s.anzahl) ? s.anzahl.slice() : (typeof s.anzahl === "number" ? [s.anzahl] : [0]);
        const li = Array.isArray(s.linien) ? s.linien.slice() : (typeof s.linien === "number" ? [s.linien] : [0]);
        return {
          id: s.id, name: s.name,
          kartenAnzahl: Array.isArray(s.karten) && s.karten.length ? s.karten.length : (Number(s.kartenAnzahl) || a.length || 1),
          anzahl: a[0] || 0, linien: li[0] || 0,
          anzahlKarten: a, linienKarten: li,
          gewonnen: !!s.gewonnen
        };
      })
    };
  }
  function einstellungen() {
    return {
      modi: ["solo", "zwei"],
      modus: "solo",
      stile: STILE.slice(),
      stil: stil,
      stilWahl: !stilExtern && !online,
      karten: FELDER,
      kartenAnzahl: kartenWunsch,
      kartenOptionen: [1, 2],
      zahlen: MAXZAHL,
      takt: ZIEHEN_MS,
      ziele: R.ZIEL_IDS.map((id) => ({ id: id, titel: R.ZIELE[id].titel }))
    };
  }

  // --------------------------------------------------------------- Zeichnen
  function kartenDaten() {
    if (startbildschirm) return [];
    if (online) {
      if (!onlineGame || onlineGame.status === "invited") return [];
      const ich = (onlineGame.spieler || []).find((s) => s && s.id === onlineInfo.id);
      if (!ich) return [];
      const karten = Array.isArray(ich.karten) ? ich.karten : (Array.isArray(ich.karte) ? [ich.karte] : []);
      const markiert = Array.isArray(ich.markiert) ? ich.markiert : [];
      if (!karten.length || karten.some((k) => !Array.isArray(k) || k.length !== FELDER)) return [];
      const mehr = karten.length > 1;
      return karten.map((karte, ki) => {
        const m = Array.isArray(markiert[ki]) ? markiert[ki] : [];
        return {
          key: "online-" + ich.id + "-" + (onlineGame.runde || 0) + "-" + ki,
          index: 0, karteIndex: ki,
          name: mehr ? "Karte " + (ki + 1) : "",
          unter: "",
          karte: karte,
          marken: karte.map((z) => m.indexOf(z) >= 0),
          eigene: true, farbe: -1, gewonnen: !!ich.gewonnen
        };
      });
    }
    if (!lokal) return [];
    const daten = [];
    lokal.spieler.forEach((s, si) => {
      const karten = Array.isArray(s.karten) ? s.karten : [];
      const marken = Array.isArray(s.marken) ? s.marken : [];
      const zweiSpieler = lokal.modus === "zwei";
      karten.forEach((karte, ki) => {
        const mehr = karten.length > 1;
        daten.push({
          key: "lokal-" + lokal.runde + "-" + si + "-" + ki,
          index: si, karteIndex: ki,
          name: zweiSpieler ? s.name : (mehr ? "Karte " + (ki + 1) : ""),
          unter: zweiSpieler ? "Karte " + (si + 1) : "",
          karte: karte, marken: marken[ki] || [], eigene: true,
          farbe: zweiSpieler ? si : -1,
          gewonnen: !!s.gewonnen && (zweiSpieler || lokal.gewinnKarte === ki)
        });
      });
    });
    return daten;
  }
  function kartenNeuBauen(daten) {
    el.kartenZone.innerHTML = "";
    el.kartenZone.className = "kartenZone " + (daten.length > 1 ? "zwei" : "eins");
    kartenDom = [];
    daten.forEach((c, pos) => {
      const box = document.createElement("article");
      box.className = "karteBox" + (c.eigene ? " eigene" : "") +
        (c.farbe >= 0 ? " farbe-" + c.farbe : "");
      const karteIndex = Number.isInteger(c.karteIndex) ? c.karteIndex : 0;
      // Ohne Beschriftung entsteht kein leerer Kopf und kein Abstand.
      if (c.name || c.unter) {
        const kopf = document.createElement("div");
        kopf.className = "karteKopf";
        if (c.name) {
          const name = document.createElement("span");
          name.className = "karteName";
          name.textContent = c.name;
          kopf.appendChild(name);
        }
        if (c.unter) {
          const u = document.createElement("span");
          u.className = "karteUnter";
          u.textContent = c.unter;
          kopf.appendChild(u);
        }
        box.appendChild(kopf);
      }
      const grid = document.createElement("div");
      grid.className = "karteGrid";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Bingo-Karte " + (c.name || c.unter || String(karteIndex + 1)));
      const buttons = [];
      c.karte.forEach((zahl, feld) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "zelle";
        b.dataset.feld = String(feld);
        b.dataset.zahl = String(zahl);
        b.dataset.index = String(c.index);
        b.dataset.karte = String(karteIndex);
        b.dataset.pos = String(pos);
        b.textContent = String(zahl);
        grid.appendChild(b);
        buttons.push(b);
      });
      box.appendChild(grid);
      el.kartenZone.appendChild(box);
      kartenDom.push({ box: box, buttons: buttons, daten: c });
    });
    kartenSignatur = daten.map((c) => c.key + ":" + c.karte.join(",")).join("|");
  }
  function kartenAktualisieren(status) {
    const daten = kartenDaten();
    document.body.classList.toggle("zweiKarten", daten.length > 1);
    if (!daten.length) {
      if (el.kartenZone.childElementCount) el.kartenZone.innerHTML = "";
      kartenDom = []; kartenSignatur = "";
      return;
    }
    const sig = daten.map((c) => c.key + ":" + c.karte.join(",")).join("|");
    if (sig !== kartenSignatur || kartenDom.length !== daten.length) kartenNeuBauen(daten);
    const spielLaeuft = status === "spiel";
    daten.forEach((c, pos) => {
      const k = kartenDom[pos];
      if (!k) return;
      c.karte.forEach((zahl, feld) => {
        const b = k.buttons[feld];
        if (!b) return;
        const markiert = !!c.marken[feld];
        b.classList.toggle("markiert", markiert);
        b.disabled = !spielLaeuft;
        b.setAttribute("aria-pressed", markiert ? "true" : "false");
        b.setAttribute("aria-label", "Zahl " + zahl + (markiert ? ", markiert" : ""));
      });
      k.box.classList.toggle("gewinner", status === "ende" && !!c.gewonnen);
    });
  }
  function baueZahlenListe(gezogen) {
    const sig = gezogen.join(",");
    if (sig === zahlenSignatur) return;
    zahlenSignatur = sig;
    const letzte = gezogen.slice(-10);
    el.bingoHistorie.replaceChildren(...Array.from({length:10}, (_, i) => {
      const feld = document.createElement("span");
      feld.textContent = letzte[i] === undefined ? "" : String(letzte[i]);
      return feld;
    }));
    el.zahlenListe.innerHTML = "";
    if (!gezogen.length) {
      const s = document.createElement("span");
      s.className = "listenLeer";
      s.textContent = "Noch keine Zahl gezogen.";
      el.zahlenListe.appendChild(s);
      return;
    }
    const neueste = gezogen[gezogen.length - 1];
    gezogen.forEach((zahl) => {
      const c = document.createElement("span");
      c.className = "chip" + (zahl === neueste ? " neu" : "");
      c.textContent = String(zahl);
      el.zahlenListe.appendChild(c);
    });
    el.zahlenListe.scrollTop = el.zahlenListe.scrollHeight;
  }
  function zeichneSpieler(spieler) {
    el.spielerListe.innerHTML = "";
    (spieler || []).forEach((s) => {
      const zeile = document.createElement("div");
      zeile.className = "spielerZeile" + (s.eigenen ? " ich" : "") +
        (s.farbe >= 0 ? " farbe-" + s.farbe : "") + (s.gewonnen ? " sieger" : "");
      const links = document.createElement("span");
      links.className = "spielerName";
      const punkt = document.createElement("span");
      punkt.className = "spielerPunkt";
      links.appendChild(punkt);
      const name = document.createElement("span");
      name.textContent = s.name + (s.eigenen && online ? " (Du)" : "");
      links.appendChild(name);
      const a = Array.isArray(s.anzahl) ? s.anzahl : [Number(s.anzahl) || 0];
      const li = Array.isArray(s.linien) ? s.linien : [Number(s.linien) || 0];
      const wert = document.createElement("span");
      wert.className = "spielerWert";
      if (a.length > 1) {
        wert.classList.add("mehr");
        wert.textContent = (s.gewonnen ? "BINGO! · " : "") + a.map((v, i) =>
          "Karte " + (i + 1) + ": " + v + " Marken, " + (li[i] || 0) +
          ((li[i] || 0) === 1 ? " Reihe" : " Reihen")).join(" · ");
      } else {
        wert.textContent = (s.gewonnen ? "BINGO! · " : "") + (a[0] || 0) + " Marken · " +
          (li[0] || 0) + ((li[0] || 0) === 1 ? " Reihe" : " Reihen");
      }
      zeile.append(links, wert);
      el.spielerListe.appendChild(zeile);
    });
  }
  function zeichneBasis(d) {
    const gezogen = Array.isArray(d.gezogen) ? d.gezogen : [];
    const anzahl = gezogen.length;
    const aktuell = anzahl ? gezogen[anzahl - 1] : 0;
    setText(el.gezogenKurz, anzahl + " / " + MAXZAHL);
    el.kugel.classList.toggle("leer", !aktuell);
    setText(el.kugelZahl, aktuell ? String(aktuell) : "–");
    if (aktuell && aktuell !== letzteKugelZahl) {
      Klang.spiele("holz-klick", 120, 0.36);
      el.bingoZiehBild.classList.remove("wirbelt");
      void el.bingoZiehBild.offsetWidth;
      el.bingoZiehBild.classList.add("wirbelt");
      el.kugel.classList.remove("plopp");
      void el.kugel.offsetWidth;
      el.kugel.classList.add("plopp");
      window.setTimeout(() => { el.kugel.classList.remove("plopp"); }, 480);
      letzteKugelZahl = aktuell;
    } else if (!aktuell) {
      letzteKugelZahl = 0;
    }
    baueZahlenListe(gezogen);
    zeichneSpieler(d.spieler || []);
    kartenAktualisieren(d.status);
    el.pausenBanner.hidden = !d.pausiert;
  }
  function zeigeEnde(kicker, titel, text, zumStart) {
    setText(el.endeKicker, kicker);
    setText(el.endeTitel, titel);
    setText(el.endeText, text);
    setText(el.btnNochmal, "Neue Runde");
    el.btnZumStart.hidden = !zumStart;
    el.ende.hidden = false;
  }
  function zeichneLokal() {
    const l = lokal;
    if (!l) return;
    el.onlineLeer.hidden = true;
    el.onlineWarte.hidden = true;
    el.spielLayout.hidden = false;
    el.btnMenue.hidden = false;
    const laeuft = l.status === "spiel";
    el.btnPause.hidden = !laeuft;
    setText(el.btnPause, l.pausiert ? "Fortsetzen" : "Pause");
    zeichneBasis({
      status: l.status,
      runde: l.runde,
      gezogen: l.gezogen,
      ziel: l.modus === "zwei" ? "eins" : l.ziel,
      pausiert: laeuft && l.pausiert,
      note: l.note,
      spieler: l.spieler.map((s, i) => ({
        name: l.modus === "zwei" ? s.name : (l.spieler[0] && l.spieler[0].name ? l.spieler[0].name : "Du"),
        anzahl: s.anzahl, linien: s.linien, kartenAnzahl: s.karten.length, gewonnen: s.gewonnen,
        eigenen: l.modus !== "zwei", farbe: l.modus === "zwei" ? i : -1
      }))
    });
    if (l.status !== "ende") {
      el.ende.hidden = true;
    } else {
      const gewinner = l.spieler.find((s) => s.id === l.sieger);
      if (gewinner && l.modus === "zwei") {
        zeigeEnde("Bingo!", gewinner.name + " gewinnt!",
          "Volle Reihe nach " + l.gezogen.length + " gezogenen Zahlen.", true);
      } else if (gewinner) {
        const kartenZusatz = l.kartenAnzahl > 1 && l.gewinnKarte >= 0 ? " auf Karte " + (l.gewinnKarte + 1) : "";
        zeigeEnde("Geschafft!", "BINGO!",
          "Ziel erreicht" + kartenZusatz + ": " + R.zielTitel(l.ziel) + " nach " + l.gezogen.length + " gezogenen Zahlen.", true);
      } else {
        zeigeEnde("Runde beendet", "Kein Bingo",
          "Alle 75 Zahlen sind gezogen. Starte direkt eine neue Runde.", true);
      }
    }
  }
  function zeichneOnline() {
    const g = onlineGame;
    if (!g || g.status === "invited") {
      startbildschirm = true;
      render();
      return;
    }
    el.btnMenue.hidden = true;
    el.onlineLeer.hidden = true;
    el.onlineWarte.hidden = true;
    el.spielLayout.hidden = false;
    const liste = Array.isArray(g.spieler) ? g.spieler : [];
    const ich = liste.find((s) => s && s.id === onlineInfo.id);
    el.btnPause.hidden = g.status !== "spiel";
    setText(el.btnPause, g.pausiert ? "Fortsetzen" : "Pause");
    zeichneBasis({
      status: g.status,
      runde: g.runde,
      gezogen: Array.isArray(g.gezogen) ? g.gezogen : [],
      ziel: g.ziel || "eins",
      pausiert: g.status === "spiel" && !!g.pausiert,
      note: onlineHinweis || g.note || "",
      spieler: liste.map((s) => ({
        name: s.name, anzahl: s.anzahl, linien: s.linien,
        kartenAnzahl: s.kartenAnzahl || (Array.isArray(s.karten) ? s.karten.length : 1),
        gewonnen: !!s.gewonnen, eigenen: s.id === onlineInfo.id, farbe: -1
      }))
    });
    if (g.status !== "ende") {
      el.ende.hidden = true;
    } else {
      const sieger = g.sieger || "";
      const siegerName = g.siegerName ||
        ((liste.find((s) => s.id === sieger) || {}).name) || "Niemand";
      const binIch = !!(ich && sieger === onlineInfo.id);
      const zielText = R.zielTitel(g.ziel || "eins");
      if (sieger) {
        if (binIch) {
          zeigeEnde("Geschafft!", "BINGO! " + (siegerName || onlineInfo.name || "Du") + " gewinnt!",
            (siegerName || onlineInfo.name || "Du") + " hat das Ziel erreicht (" + zielText + "). Die Runde ist beendet.", false);
        } else {
          zeigeEnde("Bingo!", siegerName + " gewinnt!",
            siegerName + " hat das Ziel erreicht (" + zielText + "). Die Runde ist beendet.", false);
        }
      } else {
        zeigeEnde("Runde beendet", "Kein Bingo",
          g.note || "Alle 75 Zahlen sind gezogen.", false);
      }
    }
  }
  // Gleicht die persönliche Kartenzahl mit der Lobby ab. Ein einmaliger Merker
  // verhindert eine Schleife, falls der Server den Wert (noch) nicht annimmt.
  function onlineKartenAbgleichen() {
    if (!online || !onlineInfo || !onlineGame || onlineGame.status !== "invited") return;
    const ich = (onlineGame.spieler || []).find((s) => s && s.id === onlineInfo.id);
    if (!ich) return;
    const ist = Number(ich.kartenAnzahl) === 2 ? 2 : 1;
    if (ist === kartenWunsch) { kartenSync = ""; return; }
    const schluessel = (onlineGame.id || "") + ":" + kartenWunsch + ":" + ist;
    if (kartenSync === schluessel) return;
    kartenSync = schluessel;
    emit("karten", { karten: kartenWunsch });
  }
  function startAnzeigeAktualisieren() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.modus === modusWunsch ? "true" : "false");
    });
    document.querySelectorAll("#zielWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.ziel === zielWunsch ? "true" : "false");
    });
    document.querySelectorAll("#kartenWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.karten) === kartenWunsch ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stilwahl === stil ? "true" : "false");
    });
    el.modusFeld.hidden = online;
    el.zielFeld.hidden = online || modusWunsch !== "solo";
    el.kartenFeld.hidden = !online && modusWunsch !== "solo";
    el.stilFeld.hidden = stilExtern;
    el.btnStart.hidden = online;
    el.onlineStartHinweis.hidden = online;
    setText(el.kartenHinweis, online
      ? "Jeder Spieler wählt seine Kartenzahl selbst. Das Ziel gilt für jede Karte einzeln."
      : kartenWunsch === 2
        ? "Zwei verschiedene Karten mit denselben Kugeln. Jede Karte wird einzeln markiert und geprüft."
        : "Eine Karte mit 25 Zahlen. Das Ziel gilt für diese Karte.");
    setText(el.startHinweis, modusWunsch === "zwei"
      ? "Zwei Karten auf einem Gerät: Beide sehen dieselbe Zahl und markieren nur ihre eigene Karte. Wer zuerst eine Reihe hat, gewinnt."
      : kartenWunsch === 2
        ? "Zwei Karten, ein Ziel je Karte: Beide Karten nutzen dieselben gezogenen Zahlen. Sobald eine Karte das Ziel erreicht, ist die Runde gewonnen."
        : "Eine Karte, ein Ziel. Die Ziehung läuft alle 7,5 Sekunden automatisch.");
    setText(el.zielHinweis, zielWunsch === "voll" ? "Markiere alle 25 Zahlen deiner Karte."
      : zielWunsch === "zwei" ? "Zwei volle Reihen – waagerecht, senkrecht oder diagonal."
      : "Waagerecht, senkrecht oder diagonal – eine volle Reihe genügt.");
    if (online) {
      const g = onlineGame;
      const liste = g && Array.isArray(g.spieler) ? g.spieler : [];
      const ich = liste.find((s) => s && s.id === onlineInfo.id);
      el.onlineLeer.hidden = !!g;
      el.onlineWarte.hidden = !g;
      if (g) {
        setText(el.onlineWarteText,
          liste.length + (liste.length === 1 ? " Spieler am Tisch. Mindestens 2 Spieler nötig." : " Spieler am Tisch.") +
          (ich ? "" : " Du trittst gerade bei …"));
        const los = !!(ich && liste.length >= 2);
        el.btnLos.hidden = !los;
        el.btnLos.disabled = !los;
      } else {
        el.btnLos.hidden = true;
        el.btnLos.disabled = true;
      }
      onlineKartenAbgleichen();
    } else {
      el.onlineLeer.hidden = true;
      el.onlineWarte.hidden = true;
    }
  }
  function aktualisiereTakt() {
    let pausiert = false, warte = 0, status = "";
    if (!startbildschirm) {
      if (online) {
        if (onlineGame && onlineGame.status === "spiel") {
          pausiert = !!onlineGame.pausiert;
          warte = onlineGame.naechsteZeit || 0;
          status = "spiel";
        } else if (onlineGame && onlineGame.status === "ende") {
          status = "ende";
        }
      } else if (lokal) {
        pausiert = !!lokal.pausiert;
        warte = lokal.naechsteZeit || 0;
        status = lokal.status;
      }
    }
    el.ziehZeit.style.width = status === "spiel" && !pausiert && warte ? Math.max(0, Math.min(100, (warte - Date.now()) / ZIEHEN_MS * 100)) + "%" : "0%";
    el.kugel.classList.toggle("pausiert", pausiert && status === "spiel");
  }
  function render() {
    document.body.classList.toggle("zeigt-start", startbildschirm);
    if (startbildschirm) document.body.classList.remove("zweiKarten");
    el.start.hidden = !startbildschirm;
    el.spiel.hidden = startbildschirm;
    if (startbildschirm) {
      el.btnMenue.hidden = true;
      el.btnPause.hidden = true;
      el.ende.hidden = true;
      startAnzeigeAktualisieren();
      aktualisiereTakt();
      return;
    }
    if (online) zeichneOnline();
    else if (lokal) zeichneLokal();
    aktualisiereTakt();
  }
  function taktSchritt() {
    if (!startbildschirm && !online && lokal && lokal.status === "spiel" &&
        !lokal.pausiert && lokal.naechsteZeit) {
      const jetzt = Date.now();
      let geaendert = false, schutz = 0;
      if (lokal.gezogen.length >= MAXZAHL) {
        if (jetzt >= lokal.naechsteZeit) {
          lokalEnde(-1, -1, "Alle 75 Zahlen sind gezogen – kein Gewinner.");
          render();
        }
      } else {
        while (lokal && lokal.status === "spiel" && !lokal.pausiert &&
               lokal.naechsteZeit && jetzt >= lokal.naechsteZeit && schutz++ < 100) {
          lokal.naechsteZeit += ZIEHEN_MS;
          lokalZiehen();
          geaendert = true;
          if (!lokal || lokal.status !== "spiel" || lokal.gezogen.length >= MAXZAHL) break;
        }
        if (geaendert) render();
      }
    }
    aktualisiereTakt();
  }

  // --------------------------------------------------------------- Aktionen
  function aktion(name, daten) {
    if (daten !== undefined && (typeof daten !== "object" || daten === null || Array.isArray(daten))) {
      return fehler("daten-muessen-objekt-sein");
    }
    const d = daten || {};
    switch (name) {
      case "start":
        return start(d);
      case "pause":
        return pause();
      case "weiter":
      case "resume":
        return resume();
      case "markieren": {
        const zahl = Number(d.zahl);
        if (!Number.isInteger(zahl) || zahl < 1 || zahl > MAXZAHL) return fehler("zahl-ungueltig");
        const karte = Number.isInteger(d.karte) ? d.karte : 0;
        if (karte < 0 || karte > 1) return fehler("karte-ungueltig");
        if (online) {
          if (startbildschirm || !onlineGame || onlineGame.status !== "spiel") {
            return fehler("aktion-nicht-erlaubt");
          }
          emit("markieren", { zahl: zahl, karte: karte });
          return ok({ zahl: zahl, karte: karte });
        }
        if (startbildschirm || !lokal || lokal.status !== "spiel") {
          return fehler("aktion-nicht-erlaubt");
        }
        const index = Number.isInteger(d.spieler) ? d.spieler : 0;
        if (!lokalMarkieren(index, karte, zahl)) return fehler("markierung-nicht-erlaubt");
        return ok({ zahl: zahl, karte: karte });
      }
      case "naechste":
        if (startbildschirm) return fehler("aktion-nicht-erlaubt");
        if (online) {
          if (!onlineGame || onlineGame.status !== "ende") return fehler("aktion-nicht-erlaubt");
          emit("naechste");
          return ok();
        }
        if (!lokal || lokal.status !== "ende") return fehler("aktion-nicht-erlaubt");
        lokalNeueRunde();
        return ok();
      case "neu":
        if (startbildschirm) return fehler("aktion-nicht-erlaubt");
        if (online) {
          emit("reset");
          return ok();
        }
        if (!lokal) return fehler("aktion-nicht-erlaubt");
        lokalNeueRunde();
        return ok();
      case "stand":
        if (!online || !onlineInfo) return fehler("aktion-nicht-erlaubt");
        return uebernehmeStand(d.spiel, d.hinweis);
      default:
        return fehler("unbekannte-aktion");
    }
  }

  // --------------------------------------------------------------- Bedienung
  function bindeBedienung() {
    el.kartenZone.addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest(".zelle") : null;
      if (!b || b.disabled) return;
      const zahl = Number(b.dataset.zahl);
      if (!Number.isInteger(zahl)) return;
      const karteRoh = Number(b.dataset.karte);
      const karte = Number.isInteger(karteRoh) && karteRoh >= 0 ? karteRoh : 0;
      if (online) {
        const warMarkiert = b.classList.contains("markiert");
        const istGezogen = onlineGame && Array.isArray(onlineGame.gezogen) && onlineGame.gezogen.indexOf(zahl) >= 0;
        aktion("markieren", { zahl: zahl, karte: karte });
        Klang.spiele(!istGezogen ? "denk-falsch" : warMarkiert ? "bejeweled-swap" : "holz-klick", 70);
        return;
      }
      lokalMarkieren(Number(b.dataset.index), karte, zahl);
    });
    el.btnStart.addEventListener("click", () => {
      el.startFehler.textContent = "";
      const r = start({ modus: modusWunsch, ziel: zielWunsch });
      if (!r || !r.ok) el.startFehler.textContent = "Die Runde konnte nicht gestartet werden.";
    });
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        modusWunsch = b.dataset.modus === "zwei" ? "zwei" : "solo";
        startAnzeigeAktualisieren();
      });
    });
    document.querySelectorAll("#zielWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        zielWunsch = R.ZIELE[b.dataset.ziel] ? b.dataset.ziel : "eins";
        startAnzeigeAktualisieren();
      });
    });
    document.querySelectorAll("#kartenWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        kartenWunschSetzen(b.dataset.karten);
        kartenSync = "";
        startAnzeigeAktualisieren();
      });
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        setzeStil(b.dataset.stilwahl, false);
        try { localStorage.setItem("bingo-stil", stil); } catch (e) { /* ohne Speicher */ }
        startAnzeigeAktualisieren();
      });
    });
    el.btnPause.addEventListener("click", () => {
      if (online) {
        if (!onlineGame || onlineGame.status !== "spiel") return;
        aktion(onlineGame.pausiert ? "weiter" : "pause");
      } else if (lokal && lokal.status === "spiel") {
        aktion(lokal.pausiert ? "weiter" : "pause");
      }
    });
    el.btnMenue.addEventListener("click", () => {
      if (!online) startbildschirmZeigen();
    });
    el.btnZumStart.addEventListener("click", () => {
      if (!online) startbildschirmZeigen();
    });
    el.btnNochmal.addEventListener("click", () => {
      if (online) {
        if (onlineGame && onlineGame.status === "ende") { Klang.spiele("minensuche-neustart", 150); aktion("naechste"); }
      } else if (lokal) {
        lokalNeueRunde();
      }
    });
    el.btnErstellen.addEventListener("click", () => { emit("create"); });
    el.btnLos.addEventListener("click", () => { emit("start"); });
    if (window.TGSpiel && TGSpiel.vollbild && el.btnVollbild) {
      TGSpiel.vollbild.knopf(el.btnVollbild, { textAn: "Vollbild", textAus: "Vollbild" });
    }
  }

  // --------------------------------------------------------------- Start up
  function initialisiere() {
    const ids = {
      start: "start", spiel: "spiel", startFehler: "startFehler", startHinweis: "startHinweis",
      modusFeld: "modusFeld", kartenFeld: "kartenFeld", kartenHinweis: "kartenHinweis",
      zielFeld: "zielFeld", zielHinweis: "zielHinweis", stilFeld: "stilFeld",
      onlineStartHinweis: "onlineStartHinweis",
      btnVollbild: "btnVollbild", btnMenue: "btnMenue", btnPause: "btnPause",
      btnStart: "btnStart", btnErstellen: "btnErstellen", btnLos: "btnLos",
      btnNochmal: "btnNochmal", btnZumStart: "btnZumStart",
      onlineLeer: "onlineLeer", onlineWarte: "onlineWarte", onlineWarteText: "onlineWarteText",
      spielLayout: "spielLayout", kartenZone: "kartenZone",
      kugel: "kugel", kugelZahl: "kugelZahl", bingoHistorie: "bingoHistorie", bingoZiehBild: "bingoZiehBild", ziehZeit: "ziehZeit",
      pausenBanner: "pausenBanner", gezogenKurz: "gezogenKurz",
      zahlenListe: "zahlenListe", spielerListe: "spielerListe",
      ende: "ende", endeKicker: "endeKicker", endeTitel: "endeTitel", endeText: "endeText"
    };
    Object.keys(ids).forEach((key) => { el[key] = $(ids[key]); });
    kartenWunsch = gespeicherteKarten();
    setzeStil(gespeicherterStil(), false);
    bindeBedienung();
    tickTakt = window.setInterval(taktSchritt, 100);
    render();
    bereit = true;
    emit("bereit", { version: VERSION });
    if (bereitLoeser) {
      bereitLoeser({ ok: true, version: VERSION });
      bereitLoeser = null;
    }
  }

  const api = {
    name: "Bingo",
    version: VERSION,
    get bereit() { return bereit; },
    whenReady: function () {
      return bereit ? Promise.resolve({ ok: true, version: VERSION }) : bereitVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirmZeigen,
    stop: startbildschirmZeigen,
    pause: pause,
    resume: resume,
    aktion: aktion
  };
  Object.freeze(api);
  window.Bingo = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
