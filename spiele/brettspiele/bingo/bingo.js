/* Bingo – Schnittstelle 2.0, grundlegend erneuert
   Regeln: 5×5-Karte mit 25 verschiedenen Zahlen aus 1–75, keine Buchstaben,
   keine Freifelder. Alle 7,5 Sekunden zieht die Runde automatisch eine neue Zahl.
   Einzelspieler (Ziele: eine Reihe, zwei Reihen, volle Karte), Zweispieler
   lokal (zwei getrennte Karten auf einem Gerät) und Online über den Connector.

   Aktionen:
     start {modus:"solo"|"zwei", ziel:"eins"|"zwei"|"voll"}, pause, weiter,
     markieren {zahl}, naechste, neu, stand
   Ereignisse der Seite:
     bingo:bereit|ende|pausiert|weiter
   Online-Absichten an die Connector-Brücke:
     bingo:create|beitreten|start|markieren|pause|weiter|naechste|reset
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

  // --------------------------------------------------------------- lokal
  function lokaleNamen(modus) {
    var name = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("") : "";
    return modus === "zwei" ? [name || "Spieler 1", "Spieler 2"] : [name || "Du"];
  }
  function lokaleNotiz(modus) {
    return modus === "zwei"
      ? "Beide Karten sind bereit – die erste Zahl kommt in 7,5 Sekunden."
      : "Deine Karte ist bereit – die erste Zahl kommt in 7,5 Sekunden.";
  }
  function lokaleSpielerBauen(modus, karten) {
    return lokaleNamen(modus).map((name, i) => ({
      id: "p" + i, name: name, karte: karten[i], marken: R.marken(),
      anzahl: 0, linien: 0, gewonnen: false
    }));
  }
  function starteLokal(modus, ziel) {
    const m = modus === "zwei" ? "zwei" : "solo";
    const zielId = m === "zwei" ? "eins" : (R.ZIELE[ziel] ? ziel : zielWunsch);
    const anzahl = m === "zwei" ? 2 : 1;
    const karten = R.kartenBauen(anzahl, Math.random);
    lokal = {
      modus: m, ziel: zielId, runde: 1,
      spieler: lokaleSpielerBauen(m, karten),
      gezogen: [], aktuell: 0, status: "spiel",
      pausiert: false, restMs: 0, naechsteZeit: Date.now() + ZIEHEN_MS,
      sieger: "", siegerName: "", note: lokaleNotiz(m)
    };
    online = false; onlineInfo = null; onlineGame = null; onlineHinweis = "";
    beitrittVersucht = false; startbildschirm = false; endGemeldet = "";
    tick = 0; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    modusWunsch = m; zielWunsch = zielId;
    Klang.spiele("minensuche-neustart", 200);
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* egal */ }
    return ok({ modus: m, ziel: zielId, karten: FELDER, zahlen: MAXZAHL, takt: ZIEHEN_MS, stil: stil });
  }
  function lokalNeueRunde() {
    if (!lokal) return false;
    const m = lokal.modus;
    const runde = (lokal.runde || 0) + 1;
    const karten = R.kartenBauen(lokal.spieler.length, Math.random);
    lokal.runde = runde;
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
  function lokalEnde(gewinnerIndex, note) {
    if (!lokal) return;
    lokal.status = "ende"; lokal.pausiert = false; lokal.naechsteZeit = 0; lokal.restMs = 0;
    lokal.note = note;
    lokal.spieler.forEach((s) => { s.gewonnen = false; });
    if (gewinnerIndex >= 0 && lokal.spieler[gewinnerIndex]) {
      const s = lokal.spieler[gewinnerIndex];
      s.gewonnen = true; lokal.sieger = s.id; lokal.siegerName = s.name;
    } else {
      lokal.sieger = ""; lokal.siegerName = "";
    }
    meldeEnde("lokal:" + lokal.runde,
      lokal.sieger ? (lokal.modus === "solo" ? "gewonnen" : "sieger") : "verloren",
      lokal.spieler[0] ? lokal.spieler[0].anzahl : 0, lokal.sieger, lokal.siegerName);
  }
  function lokalZiehen() {
    if (!lokal || lokal.status !== "spiel" || lokal.pausiert) return false;
    const zug = R.ziehen(lokal.gezogen, Math.random);
    if (zug.fehler) {
      lokalEnde(-1, "Alle 75 Zahlen sind gezogen – kein Gewinner.");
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
  function lokalMarkieren(spielerIndex, zahl) {
    if (!lokal || lokal.status !== "spiel") return false;
    const s = lokal.spieler[spielerIndex];
    if (!s) return false;
    const r = R.markieren(s.karte, s.marken, zahl, lokal.gezogen);
    if (r.fehler) { Klang.spiele("denk-falsch", 150); return false; }
    s.anzahl = R.anzahl(s.marken);
    s.linien = R.linien(s.marken);
    tick++;
    let beendet = false;
    if (r.marke) {
      const ziel = lokal.modus === "zwei" ? "eins" : lokal.ziel;
      if (R.zielErreicht(s.marken, ziel)) {
        beendet = true;
        if (lokal.modus === "zwei") {
          lokalEnde(spielerIndex, s.name + " gewinnt mit einer vollen Reihe!");
        } else {
          const text = lokal.ziel === "voll" ? "Geschafft! Deine Karte ist voll."
            : lokal.ziel === "zwei" ? "Geschafft! Zwei Reihen sind voll."
            : "Geschafft! Deine erste Reihe ist voll.";
          lokalEnde(spielerIndex, text);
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
    startbildschirm = false; beitrittVersucht = false; endGemeldet = "";
    tick = 0; letzteKugelZahl = 0; zahlenSignatur = null; kartenSignatur = ""; kartenDom = [];
    render();
    return ok({ modus: "online", online: { id: onlineInfo.id, name: onlineInfo.name }, stil: stil });
  }
  function uebernehmeStand(game, hinweis) {
    onlineHinweis = typeof hinweis === "string" ? hinweis : "";
    onlineGame = game ? kopie(game) : null;
    if (!onlineGame) { render(); return ok(); }
    if (!Array.isArray(onlineGame.gezogen)) onlineGame.gezogen = [];
    if (!Array.isArray(onlineGame.spieler)) onlineGame.spieler = [];
    if (typeof onlineGame.status !== "string") onlineGame.status = "invited";
    const ich = onlineGame.spieler.find((s) => s && s.id === onlineInfo.id);
    if (!ich && onlineGame.status === "invited" && !beitrittVersucht) {
      beitrittVersucht = true;
      emit("beitreten");
    }
    if (onlineGame.status === "ende") {
      const sieger = onlineGame.sieger || "";
      const name = onlineGame.siegerName ||
        ((onlineGame.spieler.find((s) => s && s.id === sieger) || {}).name) || "";
      meldeEnde("online:" + (onlineGame.id || "") + ":" + (onlineGame.runde || 0),
        sieger ? (ich && sieger === onlineInfo.id ? "gewonnen" : "verloren") : "verloren",
        ich ? (ich.anzahl || 0) : 0, sieger, name);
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
    const erlaubt = ["stil", "modus", "online", "ziel"];
    for (const feld of Object.keys(k)) {
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (hat(k, "stil") && typeof k.stil !== "string") return fehler("stil-muss-text-sein");
    if (hat(k, "modus") && k.modus !== "solo" && k.modus !== "zwei") return fehler("unbekannter-modus");
    if (hat(k, "ziel") && !R.ZIELE[k.ziel]) return fehler("unbekanntes-ziel");
    if (hat(k, "online") && (!k.online || typeof k.online !== "object" || Array.isArray(k.online))) {
      return fehler("online-muss-objekt-sein");
    }
    if (hat(k, "online") && (typeof k.online.id !== "string" || !k.online.id)) {
      return fehler("online-id-fehlt");
    }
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
    beitrittVersucht = false; stilExtern = false; startbildschirm = true;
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
    const karte = eigeneQuelle && Array.isArray(eigeneQuelle.karte) ? eigeneQuelle.karte.slice() : [];
    const markiert = online && eigeneQuelle && Array.isArray(eigeneQuelle.markiert) ? eigeneQuelle.markiert : [];
    const marken = online
      ? (eigeneQuelle ? karte.map((z) => markiert.indexOf(z) >= 0) : [])
      : (eigeneQuelle ? eigeneQuelle.marken.slice() : []);
    const status = online ? (g ? g.status : "invited") : (lokal ? lokal.status : "start");
    const pausiert = online ? !!(g && g.pausiert) : !!(lokal && lokal.pausiert);
    const gezogen = g && Array.isArray(g.gezogen) ? g.gezogen.slice() : [];
    const rest = g && typeof g.rest === "number" ? g.rest : MAXZAHL - gezogen.length;
    const anzahl = eigeneQuelle ? (typeof eigeneQuelle.anzahl === "number" ? eigeneQuelle.anzahl : R.anzahl(marken)) : 0;
    const linien = eigeneQuelle ? (typeof eigeneQuelle.linien === "number" ? eigeneQuelle.linien : R.linien(marken)) : 0;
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
      sieger: g ? (g.sieger || "") : "",
      siegerName: g ? (g.siegerName || "") : "",
      ziel: online ? (g && g.ziel ? g.ziel : "eins") : (lokal ? lokal.ziel : "eins"),
      note: onlineHinweis || (g ? (g.note || "") : ""),
      spieler: liste.map((s) => ({
        id: s.id, name: s.name, anzahl: s.anzahl || 0,
        linien: s.linien || 0, gewonnen: !!s.gewonnen
      }))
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
      if (!ich || !Array.isArray(ich.karte) || ich.karte.length !== FELDER) return [];
      const markiert = Array.isArray(ich.markiert) ? ich.markiert : [];
      return [{
        key: "online-" + ich.id + "-" + (onlineGame.runde || 0),
        index: 0, name: "Deine Karte", unter: onlineInfo.name || "",
        karte: ich.karte, marken: ich.karte.map((z) => markiert.indexOf(z) >= 0),
        eigene: true, farbe: -1, gewonnen: !!ich.gewonnen
      }];
    }
    if (!lokal) return [];
    return lokal.spieler.map((s, i) => ({
      key: "lokal-" + lokal.runde + "-" + i,
      index: i,
      name: lokal.modus === "zwei" ? s.name : "Deine Karte",
      unter: lokal.modus === "zwei" ? "Karte " + (i + 1) : "",
      karte: s.karte, marken: s.marken, eigene: true,
      farbe: lokal.modus === "zwei" ? i : -1, gewonnen: !!s.gewonnen
    }));
  }
  function kartenNeuBauen(daten) {
    el.kartenZone.innerHTML = "";
    el.kartenZone.className = "kartenZone " + (daten.length > 1 ? "zwei" : "eins");
    kartenDom = [];
    daten.forEach((c, pos) => {
      const box = document.createElement("article");
      box.className = "karteBox" + (c.eigene ? " eigene" : "") +
        (c.farbe >= 0 ? " farbe-" + c.farbe : "");
      const kopf = document.createElement("div");
      kopf.className = "karteKopf";
      const name = document.createElement("span");
      name.className = "karteName";
      name.textContent = c.name;
      kopf.appendChild(name);
      if (c.unter) {
        const u = document.createElement("span");
        u.className = "karteUnter";
        u.textContent = c.unter;
        kopf.appendChild(u);
      }
      const grid = document.createElement("div");
      grid.className = "karteGrid";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", "Bingo-Karte " + c.name);
      const buttons = [];
      c.karte.forEach((zahl, feld) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "zelle";
        b.dataset.feld = String(feld);
        b.dataset.zahl = String(zahl);
        b.dataset.index = String(c.index);
        b.dataset.pos = String(pos);
        b.textContent = String(zahl);
        grid.appendChild(b);
        buttons.push(b);
      });
      box.append(kopf, grid);
      el.kartenZone.appendChild(box);
      kartenDom.push({ box: box, buttons: buttons, daten: c });
    });
    kartenSignatur = daten.map((c) => c.key + ":" + c.karte.join(",")).join("|");
  }
  function kartenAktualisieren(status) {
    const daten = kartenDaten();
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
      const wert = document.createElement("span");
      wert.className = "spielerWert";
      wert.textContent = (s.gewonnen ? "BINGO! · " : "") + (s.anzahl || 0) + " Marken · " +
        (s.linien || 0) + ((s.linien || 0) === 1 ? " Reihe" : " Reihen");
      zeile.append(links, wert);
      el.spielerListe.appendChild(zeile);
    });
  }
  function zeichneBasis(d) {
    const gezogen = Array.isArray(d.gezogen) ? d.gezogen : [];
    const anzahl = gezogen.length;
    const aktuell = anzahl ? gezogen[anzahl - 1] : 0;
    setText(el.gezogenAnzahl, anzahl);
    setText(el.restAnzahl, MAXZAHL - anzahl);
    el.balken.style.width = Math.round((anzahl / MAXZAHL) * 100) + "%";
    setText(el.gezogenKurz, anzahl + " / " + MAXZAHL);
    setText(el.rundeText, d.runde ? "Runde " + d.runde : "Lobby");
    setText(el.zielBadge, "Ziel: " + R.zielTitel(d.ziel || "eins"));
    setText(el.notiz, d.note || "");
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
    el.btnNeu.hidden = false;
    const laeuft = l.status === "spiel";
    el.btnPause.hidden = !laeuft;
    setText(el.btnPause, l.pausiert ? "Fortsetzen" : "Pause");
    setText(el.lage, l.status === "ende" ? "Runde beendet"
      : l.pausiert ? "Pausiert"
      : l.modus === "zwei" ? "Zweispieler · läuft" : "Einzelspieler · läuft");
    el.lage.className = "lage" + (laeuft && !l.pausiert ? " lauft" : "") + (l.status === "ende" ? " ende" : "");
    zeichneBasis({
      status: l.status,
      runde: l.runde,
      gezogen: l.gezogen,
      ziel: l.modus === "zwei" ? "eins" : l.ziel,
      pausiert: laeuft && l.pausiert,
      note: l.note,
      spieler: l.spieler.map((s, i) => ({
        name: l.modus === "zwei" ? s.name : (l.spieler[0] && l.spieler[0].name ? l.spieler[0].name : "Du"),
        anzahl: s.anzahl, linien: s.linien, gewonnen: s.gewonnen,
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
        zeigeEnde("Geschafft!", "BINGO!",
          "Ziel erreicht: " + R.zielTitel(l.ziel) + " nach " + l.gezogen.length + " gezogenen Zahlen.", true);
      } else {
        zeigeEnde("Runde beendet", "Kein Bingo",
          "Alle 75 Zahlen sind gezogen. Starte direkt eine neue Runde.", true);
      }
    }
  }
  function zeichneOnline() {
    const g = onlineGame;
    el.btnMenue.hidden = true;
    el.btnNeu.hidden = true;
    if (!g) {
      el.onlineLeer.hidden = false;
      el.onlineWarte.hidden = true;
      el.spielLayout.hidden = true;
      el.btnPause.hidden = true;
      el.ende.hidden = true;
      setText(el.lage, "Online · keine Runde");
      el.lage.className = "lage";
      el.kartenZone.innerHTML = ""; kartenDom = []; kartenSignatur = "";
      zahlenSignatur = null;
      el.zahlenListe.innerHTML = ""; el.spielerListe.innerHTML = "";
      setText(el.gezogenAnzahl, 0); setText(el.restAnzahl, MAXZAHL);
      el.balken.style.width = "0%"; setText(el.gezogenKurz, "0 / 75");
      setText(el.rundeText, "Lobby"); setText(el.kugelZahl, "–");
      el.kugel.classList.add("leer"); setText(el.notiz, "");
      el.pausenBanner.hidden = true;
      return;
    }
    if (g.status === "invited") {
      el.onlineLeer.hidden = true;
      el.onlineWarte.hidden = false;
      el.spielLayout.hidden = true;
      el.btnPause.hidden = true;
      el.ende.hidden = true;
      setText(el.lage, "Online · Lobby");
      el.lage.className = "lage";
      const liste = Array.isArray(g.spieler) ? g.spieler : [];
      const ich = liste.find((s) => s && s.id === onlineInfo.id);
      setText(el.onlineWarteText,
        liste.length + (liste.length === 1 ? " Spieler am Tisch. Mindestens 2 Spieler nötig." : " Spieler am Tisch.") +
        (ich ? "" : " Du trittst gerade bei …"));
      const los = !!(ich && liste.length >= 2);
      el.btnLos.hidden = !los;
      el.btnLos.disabled = !los;
      el.kartenZone.innerHTML = ""; kartenDom = []; kartenSignatur = "";
      zahlenSignatur = null;
      el.zahlenListe.innerHTML = ""; el.spielerListe.innerHTML = "";
      setText(el.gezogenAnzahl, 0); setText(el.restAnzahl, MAXZAHL);
      el.balken.style.width = "0%"; setText(el.gezogenKurz, "0 / 75");
      setText(el.rundeText, "Lobby"); setText(el.kugelZahl, "–");
      el.kugel.classList.add("leer"); setText(el.notiz, "");
      el.pausenBanner.hidden = true;
      return;
    }
    el.onlineLeer.hidden = true;
    el.onlineWarte.hidden = true;
    el.spielLayout.hidden = false;
    const liste = Array.isArray(g.spieler) ? g.spieler : [];
    const ich = liste.find((s) => s && s.id === onlineInfo.id);
    el.btnPause.hidden = g.status !== "spiel";
    setText(el.btnPause, g.pausiert ? "Fortsetzen" : "Pause");
    setText(el.lage, g.status === "ende" ? "Runde beendet"
      : g.pausiert ? "Pausiert" : "Online · läuft");
    el.lage.className = "lage" + (g.status === "spiel" && !g.pausiert ? " lauft" : "") +
      (g.status === "ende" ? " ende" : "");
    zeichneBasis({
      status: g.status,
      runde: g.runde,
      gezogen: Array.isArray(g.gezogen) ? g.gezogen : [],
      ziel: g.ziel || "eins",
      pausiert: g.status === "spiel" && !!g.pausiert,
      note: onlineHinweis || g.note || "",
      spieler: liste.map((s) => ({
        name: s.name, anzahl: s.anzahl || 0, linien: s.linien || 0,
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
      if (sieger) {
        if (binIch) {
          zeigeEnde("Geschafft!", "BINGO! " + (siegerName || onlineInfo.name || "Du") + " gewinnt!",
            (siegerName || onlineInfo.name || "Du") + " hat zuerst eine volle Reihe. Die Runde ist beendet.", false);
        } else {
          zeigeEnde("Bingo!", siegerName + " gewinnt!",
            siegerName + " hatte zuerst eine volle Reihe. Die Runde ist beendet.", false);
        }
      } else {
        zeigeEnde("Runde beendet", "Kein Bingo",
          g.note || "Alle 75 Zahlen sind gezogen.", false);
      }
    }
  }
  function startAnzeigeAktualisieren() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.modus === modusWunsch ? "true" : "false");
    });
    document.querySelectorAll("#zielWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.ziel === zielWunsch ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stilwahl === stil ? "true" : "false");
    });
    el.zielFeld.hidden = modusWunsch !== "solo";
    setText(el.startHinweis, modusWunsch === "zwei"
      ? "Zwei Karten auf einem Gerät: Beide sehen dieselbe Zahl und markieren nur ihre eigene Karte. Wer zuerst eine Reihe hat, gewinnt."
      : "Eine Karte, ein Ziel. Die Ziehung läuft alle 7,5 Sekunden automatisch.");
    setText(el.zielHinweis, zielWunsch === "voll" ? "Markiere alle 25 Zahlen deiner Karte."
      : zielWunsch === "zwei" ? "Zwei volle Reihen – waagerecht, senkrecht oder diagonal."
      : "Waagerecht, senkrecht oder diagonal – eine volle Reihe genügt.");
    el.stilFeld.hidden = stilExtern;
  }
  function aktualisiereTakt() {
    let text = "", pausiert = false, warte = 0, status = "", gezogenAnzahl = 0;
    if (!startbildschirm) {
      if (online) {
        if (onlineGame && onlineGame.status === "spiel") {
          pausiert = !!onlineGame.pausiert;
          warte = onlineGame.naechsteZeit || 0;
          status = "spiel";
          gezogenAnzahl = Array.isArray(onlineGame.gezogen) ? onlineGame.gezogen.length : 0;
        } else if (onlineGame && onlineGame.status === "ende") {
          status = "ende";
        }
      } else if (lokal) {
        pausiert = !!lokal.pausiert;
        warte = lokal.naechsteZeit || 0;
        status = lokal.status;
        gezogenAnzahl = lokal.gezogen.length;
      }
    }
    if (status === "spiel") {
      if (pausiert) {
        text = "Pausiert";
      } else if (gezogenAnzahl >= MAXZAHL) {
        const rest = warte ? warte - Date.now() : 0;
        text = rest > 0 ? "Alle 75 Zahlen gezogen – noch " + Math.max(1, Math.ceil(rest / 1000)) + " s"
          : "Alle 75 Zahlen gezogen";
      } else if (warte) {
        const rest = warte - Date.now();
        if (rest <= 0) text = online ? "Nächste Zahl kommt gleich …" : "Nächste Zahl in 1 s";
        else {
          const sek = Math.max(1, Math.ceil(rest / 1000));
          text = online ? "Nächste Zahl in ca. " + sek + " s" : "Nächste Zahl in " + sek + " s";
        }
      }
    } else if (status === "ende") {
      text = "Runde beendet";
    }
    setText(el.taktText, text);
    el.ziehZeit.style.width = status === "spiel" && !pausiert && warte ? Math.max(0, Math.min(100, (warte - Date.now()) / ZIEHEN_MS * 100)) + "%" : "0%";
    el.kugel.classList.toggle("pausiert", pausiert && status === "spiel");
  }
  function render() {
    document.body.classList.toggle("zeigt-start", startbildschirm);
    el.start.hidden = !startbildschirm;
    el.spiel.hidden = startbildschirm;
    if (startbildschirm) {
      el.btnMenue.hidden = true;
      el.btnPause.hidden = true;
      el.btnNeu.hidden = true;
      el.ende.hidden = true;
      el.btnErstellen.hidden = false;
      setText(el.lage, "Bereit");
      el.lage.className = "lage";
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
          lokalEnde(-1, "Alle 75 Zahlen sind gezogen – kein Gewinner.");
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
        if (online) {
          if (startbildschirm || !onlineGame || onlineGame.status !== "spiel") {
            return fehler("aktion-nicht-erlaubt");
          }
          emit("markieren", { zahl: zahl });
          return ok({ zahl: zahl });
        }
        if (startbildschirm || !lokal || lokal.status !== "spiel") {
          return fehler("aktion-nicht-erlaubt");
        }
        const index = Number.isInteger(d.spieler) ? d.spieler : 0;
        if (!lokalMarkieren(index, zahl)) return fehler("markierung-nicht-erlaubt");
        return ok({ zahl: zahl });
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
      if (online) {
        const warMarkiert = b.classList.contains("markiert");
        const istGezogen = onlineGame && Array.isArray(onlineGame.gezogen) && onlineGame.gezogen.indexOf(zahl) >= 0;
        aktion("markieren", { zahl: zahl });
        Klang.spiele(!istGezogen ? "denk-falsch" : warMarkiert ? "bejeweled-swap" : "holz-klick", 70);
        return;
      }
      lokalMarkieren(Number(b.dataset.index), zahl);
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
    el.btnNeu.addEventListener("click", () => {
      if (startbildschirm || online || !lokal) return;
      lokalNeueRunde();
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
      zielFeld: "zielFeld", zielHinweis: "zielHinweis", stilFeld: "stilFeld",
      lage: "lage", btnVollbild: "btnVollbild", btnMenue: "btnMenue", btnPause: "btnPause",
      btnNeu: "btnNeu", btnStart: "btnStart", btnErstellen: "btnErstellen", btnLos: "btnLos",
      btnNochmal: "btnNochmal", btnZumStart: "btnZumStart",
      onlineLeer: "onlineLeer", onlineWarte: "onlineWarte", onlineWarteText: "onlineWarteText",
      spielLayout: "spielLayout", kartenZone: "kartenZone",
      gezogenAnzahl: "gezogenAnzahl", restAnzahl: "restAnzahl", balken: "balken",
      kugel: "kugel", kugelZahl: "kugelZahl", taktText: "taktText", bingoHistorie: "bingoHistorie", bingoZiehBild: "bingoZiehBild", ziehZeit: "ziehZeit",
      zielBadge: "zielBadge", rundeText: "rundeText", notiz: "notiz",
      pausenBanner: "pausenBanner", gezogenKurz: "gezogenKurz",
      zahlenListe: "zahlenListe", spielerListe: "spielerListe",
      ende: "ende", endeKicker: "endeKicker", endeTitel: "endeTitel", endeText: "endeText"
    };
    Object.keys(ids).forEach((key) => { el[key] = $(ids[key]); });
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
