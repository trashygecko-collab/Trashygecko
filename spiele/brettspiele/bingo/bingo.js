/* Bingo – Schnittstelle 2.0
   Regeln, Startbildschirm, lokale Runde und Anzeige liegen im Spiel.
   Der Connector hält nur Raum, Kennung, Lobby und den Serverstand.

   Aktionen:
     start, pause, weiter, ziehen, markieren {zahl}, bingo, naechste, neu, stand
   Ereignisse:
     bingo:bereit|ende|pausiert|weiter
     online: bingo:create|beitreten|bereit|start|ziehen|markieren|bingo|naechste|reset
*/
(function () {
  "use strict";

  const VERSION = "2.0.0";
  const BUCHSTABEN = ["B", "I", "N", "G", "O"];
  const SPALTEN = 15, FELDER = 25, FREI = 12, MAXZAHL = 75;
  const STILE = ["normal", "maedchen", "buben"];
  const $ = (id) => document.getElementById(id);
  const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt, feld);
  const kopie = (wert) => JSON.parse(JSON.stringify(wert));

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((aufloesen) => { bereitLoeser = aufloesen; });

  let stil = "normal", stilExtern = false, autoMarkieren = false;
  let lokal = null, online = false, onlineInfo = null, onlineGame = null;
  let onlineHinweis = "", beitrittVersucht = false;
  let startbildschirm = true, pausiert = false, tick = 0;
  let endGemeldet = "", frischeZahl = 0, frischeMarke = null;

  const elKarte = $("karte"), elZahlen = $("zahlen"), elSpieler = $("spieler"),
    elLog = $("log"), elNotiz = $("notiz"), elLage = $("lage"), elZug = $("zugText"),
    elRunde = $("rundenTitel"), elEnde = $("ende"), elKugel = $("kugel"),
    elKugelB = $("kugelBuchstabe"), elKugelZahl = $("kugelZahl"),
    elBalken = $("balken"), elBeutel = $("beutel"), elJubel = $("jubel");

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }
  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("bingo:" + name, { detail: detail || {} }));
    } catch (e) { /* Ein älterer Browser ohne CustomEvent stoppt das Spiel nicht. */ }
  }
  function zahlText(zahl) {
    return zahl < 1 || zahl > MAXZAHL ? String(zahl)
      : BUCHSTABEN[Math.floor((zahl - 1) / SPALTEN)] + zahl;
  }
  function zahlBuchstabe(zahl) {
    return zahl < 1 || zahl > MAXZAHL ? "?" : BUCHSTABEN[Math.floor((zahl - 1) / SPALTEN)];
  }
  function linienZaehlen(marken) {
    let linien = 0;
    for (let zeile = 0; zeile < 5; zeile++) {
      let voll = true;
      for (let spalte = 0; spalte < 5; spalte++) if (!marken[zeile * 5 + spalte]) voll = false;
      if (voll) linien++;
    }
    for (let spalte = 0; spalte < 5; spalte++) {
      let voll = true;
      for (let zeile = 0; zeile < 5; zeile++) if (!marken[zeile * 5 + spalte]) voll = false;
      if (voll) linien++;
    }
    let abwaerts = true, aufwaerts = true;
    for (let i = 0; i < 5; i++) {
      if (!marken[i * 5 + i]) abwaerts = false;
      if (!marken[i * 5 + (4 - i)]) aufwaerts = false;
    }
    if (abwaerts) linien++;
    if (aufwaerts) linien++;
    return linien;
  }
  function karteBauen() {
    const karte = new Array(FELDER);
    for (let spalte = 0; spalte < 5; spalte++) {
      const zahlen = [];
      for (let i = 0; i < SPALTEN; i++) zahlen.push(spalte * SPALTEN + i + 1);
      for (let i = zahlen.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [zahlen[i], zahlen[j]] = [zahlen[j], zahlen[i]];
      }
      for (let zeile = 0; zeile < 5; zeile++) karte[zeile * 5 + spalte] = zahlen[zeile];
    }
    karte[FREI] = 0;
    return karte;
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
  function lokalAuffrischen() {
    if (!lokal) return;
    lokal.anzahl = lokal.marken.filter(Boolean).length;
    lokal.linien = linienZaehlen(lokal.marken);
    lokal.rest = MAXZAHL - lokal.gezogen.length;
  }
  function lokalMarkeSetzen(feld) {
    lokal.marken[feld] = true;
    frischeMarke = feld;
  }
  function lokalNeueRunde(weiter) {
    const marken = new Array(FELDER).fill(false);
    marken[FREI] = true;
    lokal = lokal && weiter ? lokal : { id: "p0", name: "Du", runde: 0 };
    lokal.runde = weiter && lokal.runde > 0 ? lokal.runde + 1 : 1;
    lokal.karte = karteBauen();
    lokal.marken = marken;
    lokal.gezogen = [];
    lokal.letzte = [];
    lokal.fehlgriff = 0;
    lokal.verpasst = false;
    lokal.gewonnen = false;
    lokal.status = "spiel";
    lokal.note = "Neue Karte – zieh die erste Zahl.";
    lokal.sieger = "";
    lokalAuffrischen();
    frischeZahl = 0;
    frischeMarke = null;
    endGemeldet = "";
  }
  function meldeLokalEnde() {
    if (endGemeldet === "lokal" || !lokal || lokal.status !== "ende") return;
    endGemeldet = "lokal";
    emit("ende", {
      grund: lokal.gewonnen ? "gewonnen" : "verloren",
      punkte: lokal.anzahl,
      level: 1, levelAnzahl: 1, tick: tick,
      sieger: lokal.sieger || ""
    });
  }
  function lokalZiehen() {
    if (!lokal || lokal.status !== "spiel" || pausiert) return false;
    const offen = [];
    for (let zahl = 1; zahl <= MAXZAHL; zahl++) if (!lokal.gezogen.includes(zahl)) offen.push(zahl);
    if (!offen.length) {
      lokal.status = "ende";
      lokal.note = "Alle 75 Zahlen sind gezogen – kein Bingo.";
      meldeLokalEnde();
      return true;
    }
    const zahl = offen[Math.floor(Math.random() * offen.length)];
    lokal.gezogen.push(zahl);
    frischeZahl = zahl;
    lokal.letzte.push(zahlText(zahl));
    if (lokal.letzte.length > 8) lokal.letzte = lokal.letzte.slice(-8);
    const feld = lokal.karte.indexOf(zahl);
    if (autoMarkieren && feld >= 0 && feld !== FREI && !lokal.marken[feld]) {
      lokalMarkeSetzen(feld);
      lokal.note = zahlText(zahl) + " gezogen und markiert.";
    } else {
      lokal.note = "Gezogen: " + zahlText(zahl) + ".";
    }
    lokalAuffrischen();
    tick++;
    if (lokal.gezogen.length === MAXZAHL) {
      lokal.status = "ende";
      lokal.note = "Alle 75 Zahlen sind gezogen – kein Bingo.";
      meldeLokalEnde();
    }
    return true;
  }
  function lokalMarkieren(zahl) {
    if (!lokal || lokal.status !== "spiel" || lokal.verpasst || pausiert) return false;
    const feld = lokal.karte.indexOf(zahl);
    if (feld < 0 || feld === FREI) return false;
    lokal.marken[feld] = !lokal.marken[feld];
    frischeMarke = null;
    lokalAuffrischen();
    tick++;
    return true;
  }
  function lokalBingo() {
    if (!lokal || lokal.status !== "spiel" || lokal.verpasst || pausiert) return false;
    tick++;
    if (lokal.linien === 0) {
      lokal.verpasst = true;
      lokal.fehlgriff++;
      lokal.note = "Bingo – daneben: noch keine volle Reihe.";
      lokal.status = "ende";
      meldeLokalEnde();
      return true;
    }
    const offen = lokal.karte.find((zahl, feld) => lokal.marken[feld] && feld !== FREI && !lokal.gezogen.includes(zahl));
    if (offen !== undefined) {
      lokal.verpasst = true;
      lokal.fehlgriff++;
      lokal.note = "Bingo – daneben: " + zahlText(offen) + " wurde noch nicht gezogen.";
      lokal.status = "ende";
      meldeLokalEnde();
      return true;
    }
    lokal.status = "ende";
    lokal.gewonnen = true;
    lokal.sieger = lokal.id;
    lokal.note = "Bingo! Alle Marken waren gezogen – gewonnen.";
    meldeLokalEnde();
    return true;
  }

  // --------------------------------------------------------------- online
  function uebernehmeStand(game, hinweis) {
    onlineHinweis = typeof hinweis === "string" ? hinweis : "";
    onlineGame = game ? kopie(game) : null;
    if (!onlineGame) {
      render();
      return ok();
    }
    const ich = (onlineGame.spieler || []).find((s) => s.id === onlineInfo.id);
    if (!ich && onlineGame.status === "invited" && !beitrittVersucht) {
      beitrittVersucht = true;
      emit("beitreten");
    }
    if (onlineGame.status === "ende") {
      const schluessel = onlineGame.id + ":" + onlineGame.runde;
      if (endGemeldet !== schluessel) {
        endGemeldet = schluessel;
        emit("ende", {
          grund: ich && ich.gewonnen ? "gewonnen" : "verloren",
          punkte: ich ? ich.anzahl : 0,
          level: 1, levelAnzahl: 1, tick: tick,
          sieger: onlineGame.sieger || ""
        });
      }
    }
    render();
    return ok();
  }

  // --------------------------------------------------------------- Start
  function starteLokal() {
    online = false;
    onlineInfo = null;
    onlineGame = null;
    pausiert = false;
    startbildschirm = false;
    tick = 0;
    beitrittVersucht = false;
    lokalNeueRunde(false);
    render();
    return ok({ modus: "solo", karten: 25, zahlen: 75, stil: stil });
  }
  function starteOnline(info) {
    online = true;
    onlineInfo = { id: info.id, name: info.name || "Spieler", marke: info.marke || "" };
    onlineGame = null;
    onlineHinweis = "";
    lokal = null;
    pausiert = false;
    startbildschirm = false;
    tick = 0;
    beitrittVersucht = false;
    endGemeldet = "";
    render();
    return ok({ modus: "online", online: { id: onlineInfo.id, name: onlineInfo.name }, stil: stil });
  }
  function start(konfiguration) {
    if (konfiguration !== undefined && konfiguration !== null &&
        (typeof konfiguration !== "object" || Array.isArray(konfiguration))) {
      return fehler("konfiguration-muss-objekt-sein");
    }
    const k = konfiguration || {};
    const erlaubt = ["stil", "modus", "online"];
    for (const feld of Object.keys(k)) {
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (hat(k, "stil") && typeof k.stil !== "string") return fehler("stil-muss-text-sein");
    if (hat(k, "modus") && k.modus !== "solo") return fehler("unbekannter-modus");
    if (hat(k, "online") && (!k.online || typeof k.online !== "object" || Array.isArray(k.online))) {
      return fehler("online-muss-objekt-sein");
    }
    if (hat(k, "online") && (typeof k.online.id !== "string" || !k.online.id)) {
      return fehler("online-id-fehlt");
    }
    // Erst prüfen, dann übernehmen: Ein fehlerhafter Aufruf darf den Stil
    // nicht schon halb umgestellt haben.
    if (hat(k, "stil")) setzeStil(k.stil, true);
    if (hat(k, "online")) return starteOnline(k.online);
    // Nur die Ansicht umstellen: Der Connector übergibt so den Stil, ohne
    // eine Partie zu beginnen.
    if (hat(k, "stil") && !hat(k, "modus")) {
      render();
      return ok({ stil: stil, stilWahl: !stilExtern });
    }
    if (!startbildschirm && lokal) return fehler("spiel-laeuft");
    return starteLokal();
  }
  function startbildschirmZeigen() {
    lokal = null;
    online = false;
    onlineInfo = null;
    onlineGame = null;
    onlineHinweis = "";
    stilExtern = false;
    pausiert = false;
    startbildschirm = true;
    tick = 0;
    beitrittVersucht = false;
    endGemeldet = "";
    frischeZahl = 0;
    frischeMarke = null;
    render();
    return ok();
  }
  function pause() {
    if (startbildschirm || (!lokal && !online)) return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    render();
    emit("pausiert", { tick: tick });
    return ok({ pausiert: true });
  }
  function resume() {
    if (startbildschirm || (!lokal && !online)) return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    render();
    emit("weiter", { tick: tick });
    return ok({ pausiert: false });
  }
  function zustand() {
    const g = online ? onlineGame : lokal;
    const ich = online && g ? (g.spieler || []).find((s) => s.id === onlineInfo.id) : null;
    const karte = online ? (ich && ich.karte ? ich.karte.slice() : [])
      : (lokal ? lokal.karte.slice() : []);
    const marken = online
      ? (ich && ich.markiert ? karte.map((zahl) => ich.markiert.includes(zahl)) : [])
      : (lokal ? lokal.marken.slice() : []);
    const status = online ? (g ? g.status : "invited") : (lokal ? lokal.status : "start");
    return {
      laeuft: !startbildschirm,
      pausiert: pausiert,
      tick: tick,
      richtung: { x: 0, y: 0 },
      level: 1,
      punkte: online ? (ich ? ich.anzahl : 0) : (lokal ? lokal.anzahl : 0),
      extras: [],
      startbildschirm: startbildschirm,
      modus: online ? "online" : "solo",
      stil: stil,
      stilWahl: !stilExtern && !online,
      runde: g ? g.runde : 0,
      status: status,
      phase: status,
      gezogen: g && g.gezogen ? g.gezogen.slice() : [],
      rest: g && typeof g.rest === "number" ? g.rest : MAXZAHL,
      karte: karte,
      marken: marken,
      linien: online ? (ich ? ich.linien : 0) : (lokal ? lokal.linien : 0),
      anzahl: online ? (ich ? ich.anzahl : 0) : (lokal ? lokal.anzahl : 0),
      sieger: g ? (g.sieger || "") : "",
      note: onlineHinweis || (g ? g.note || "" : "")
    };
  }
  function einstellungen() {
    return {
      modi: ["solo"],
      modus: "solo",
      stile: STILE.slice(),
      stil: stil,
      stilWahl: !stilExtern && !online,
      karten: 25,
      zahlen: 75
    };
  }

  // --------------------------------------------------------------- Zeichnen
  function zelleKlickbar() {
    if (online) {
      const g = onlineGame;
      const ich = g && (g.spieler || []).find((s) => s.id === onlineInfo.id);
      return !!(g && g.status === "spiel" && ich && !ich.verpasst && !pausiert);
    }
    return !!(lokal && lokal.status === "spiel" && !lokal.verpasst && !pausiert);
  }
  function zeichneKarte(karte, marken) {
    elKarte.innerHTML = "";
    elKarte.classList.toggle("aus", !zelleKlickbar());
    (karte || []).forEach((zahl, feld) => {
      const z = document.createElement("button");
      z.type = "button";
      z.className = "zelle";
      z.dataset.feld = feld;
      if (feld === FREI || zahl === 0) {
        z.classList.add("frei");
        z.textContent = "FREI";
        z.disabled = true;
        elKarte.appendChild(z);
        return;
      }
      z.dataset.zahl = zahl;
      z.textContent = zahl;
      if (marken && marken[feld]) z.classList.add("markiert");
      if (zahl === frischeZahl) z.classList.add("gerufen");
      if (frischeMarke === feld) z.classList.add("frisch");
      z.disabled = !zelleKlickbar();
      elKarte.appendChild(z);
    });
  }
  function zeigeKugel(gezogen) {
    const zahl = (gezogen || []).slice(-1)[0];
    if (!zahl) {
      elKugel.className = "kugel leer";
      elKugelB.textContent = "?";
      elKugelZahl.textContent = "–";
      return;
    }
    if (elKugelZahl.textContent !== String(zahl)) {
      elKugel.className = "kugel plopp";
      setTimeout(() => { elKugel.className = "kugel"; }, 200);
    }
    elKugelB.textContent = zahlBuchstabe(zahl);
    elKugelZahl.textContent = String(zahl);
  }
  function zeichneAlles(daten) {
    const status = daten.status, spieler = daten.spieler || [];
    elRunde.textContent = daten.runde ? "Runde " + daten.runde : "—";
    elLage.textContent = status === "invited" ? "Warte auf Mitspieler"
      : status === "ende" ? (daten.sieger ? "Gewonnen" : "Runde vorbei") : "Läuft";
    elLage.className = "lage" + (status === "ende" ? " ende" : status === "spiel" ? " lauft" : "");
    elNotiz.textContent = onlineHinweis || daten.note || "";
    zeigeKugel(daten.gezogen);

    const anzahl = (daten.gezogen || []).length;
    elBalken.style.width = Math.round((anzahl / MAXZAHL) * 100) + "%";
    elBeutel.textContent = anzahl + " von " + MAXZAHL + " gezogen" +
      (typeof daten.rest === "number" ? " · " + daten.rest + " im Beutel" : "");

    elZahlen.innerHTML = "";
    const neueste = (daten.gezogen || []).slice(-1)[0];
    (daten.gezogen || []).forEach((zahl) => {
      const c = document.createElement("span");
      c.className = "chip" + (zahl === neueste ? " neu" : "");
      c.textContent = zahlText(zahl);
      elZahlen.appendChild(c);
    });
    if (!anzahl) {
      const c = document.createElement("span");
      c.className = "notiz";
      c.textContent = "Noch keine Zahl gezogen.";
      elZahlen.appendChild(c);
    }

    elSpieler.innerHTML = "";
    spieler.forEach((s, i) => {
      const p = document.createElement("p");
      p.className = "sp" + (status === "spiel" && i === daten.zug ? " dran" : "") +
        (s.verpasst ? " raus" : "");
      const n = document.createElement("span");
      const eigen = online ? (s.id === onlineInfo.id) : true;
      n.textContent = s.name + (eigen ? " (du)" : "") +
        (s.gewonnen ? " · Bingo!" : s.verpasst ? " · daneben" : "");
      const b = document.createElement("b");
      b.textContent = s.anzahl + " Marken · " + s.linien + " Linien";
      p.append(n, b);
      elSpieler.appendChild(p);
    });

    elLog.innerHTML = "";
    (daten.letzte || []).forEach((z) => {
      const d = document.createElement("div");
      d.textContent = z;
      elLog.appendChild(d);
    });

    const ich = online
      ? spieler.find((s) => s.id === onlineInfo.id)
      : spieler[0];
    const dran = status === "spiel" && !pausiert &&
      (online ? spieler[daten.zug] && spieler[daten.zug].id === onlineInfo.id : true);
    $("btnZiehen").disabled = !(status === "spiel" && dran);
    $("btnBingo").disabled = !(status === "spiel" && ich && !ich.verpasst && !pausiert);
    $("btnBingo").classList.toggle("bereit", !!(ich && ich.linien > 0 && status === "spiel"));
    elZug.textContent = status === "spiel"
      ? (online ? (dran ? "Du ziehst als Nächstes" : spieler[daten.zug].name + " zieht als Nächstes")
        : (ich && ich.linien > 0 ? "Reihe voll – Bingo drücken!" : "Du bist dran"))
      : "";
    elEnde.classList.toggle("versteckt", status !== "ende");
    elJubel.hidden = !(ich && ich.gewonnen);
    $("autoFeld").classList.toggle("versteckt", online);
    $("btnPause").disabled = startbildschirm || status !== "spiel" || online;
  }
  function zeichneLokal() {
    const markiert = lokal.karte.map((_, feld) => lokal.marken[feld]);
    zeichneAlles({
      status: lokal.status, runde: lokal.runde, gezogen: lokal.gezogen, rest: lokal.rest,
      spieler: [{
        id: lokal.id, name: lokal.name,
        anzahl: lokal.anzahl, linien: lokal.linien, verpasst: lokal.verpasst,
        gewonnen: lokal.gewonnen, fehlgriff: lokal.fehlgriff
      }],
      note: lokal.note, letzte: lokal.letzte, zug: 0, sieger: lokal.sieger
    });
    zeichneKarte(lokal.karte, markiert);
  }
  function zeichneOnline() {
    $("onlineLeiste").classList.remove("versteckt");
    $("autoFeld").classList.add("versteckt");
    const g = onlineGame;
    if (!g) {
      elLage.textContent = "Keine Runde";
      elRunde.textContent = "—";
      elKarte.innerHTML = "";
      elKarte.classList.add("aus");
      elZahlen.innerHTML = "";
      elSpieler.innerHTML = "";
      elLog.innerHTML = "";
      elNotiz.textContent = "Eröffne eine Runde – Mitspieler treten im Raum bei.";
      elEnde.classList.add("versteckt");
      elJubel.hidden = true;
      $("btnZiehen").disabled = true;
      $("btnBingo").disabled = true;
      $("btnErstellen").classList.remove("versteckt");
      $("btnBereit").classList.add("versteckt");
      $("btnLos").classList.add("versteckt");
      $("btnPause").disabled = true;
      zeigeKugel([]);
      elBalken.style.width = "0";
      elBeutel.textContent = "Beutel voll";
      elZug.textContent = "";
      return;
    }
    const ich = (g.spieler || []).find((s) => s.id === onlineInfo.id);
    const karte = (ich && ich.karte) || [];
    const marken = karte.map((zahl) => ((ich && ich.markiert) || []).includes(zahl));
    zeichneAlles(g);
    zeichneKarte(karte, marken);
    $("btnErstellen").classList.toggle("versteckt", true);
    $("btnBereit").classList.toggle("versteckt", g.status !== "invited" || !ich);
    $("btnLos").classList.toggle("versteckt", g.status !== "invited" || !ich);
    if (g.status === "invited") {
      $("btnBereit").textContent = ich && ich.ready ? "Nicht bereit" : "Bereit";
      $("btnLos").textContent = "Los (" + (g.spieler || []).filter((s) => s.ready).length + "/" + (g.spieler || []).length + " bereit)";
      elKarte.innerHTML = "";
      elKarte.classList.add("aus");
    }
  }
  function render() {
    document.body.classList.toggle("zeigt-start", startbildschirm);
    $("start").hidden = !startbildschirm;
    $("pauseSchleier").hidden = !pausiert;
    $("btnPause").hidden = startbildschirm;
    $("btnPause").textContent = pausiert ? "Fortsetzen" : "Pause";
    if (startbildschirm) {
      $("onlineLeiste").classList.add("versteckt");
      $("stilFeld").hidden = stilExtern || online;
      document.querySelectorAll("#stilWahl button").forEach((b) => {
        b.setAttribute("aria-pressed", b.dataset.stilwahl === stil ? "true" : "false");
      });
      return;
    }
    if (online) zeichneOnline();
    else if (lokal) zeichneLokal();
    else {
      elKarte.innerHTML = "";
      elSpieler.innerHTML = "";
      elZahlen.innerHTML = "";
      elLog.innerHTML = "";
      elEnde.classList.add("versteckt");
    }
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
      case "ziehen":
        if (startbildschirm || pausiert) return fehler("aktion-nicht-erlaubt");
        if (online) {
          if (!onlineGame || onlineGame.status !== "spiel") return fehler("aktion-nicht-erlaubt");
          emit("ziehen");
          return ok();
        }
        if (!lokalZiehen()) return fehler("aktion-nicht-erlaubt");
        render();
        return ok({ gezogen: lokal.gezogen[lokal.gezogen.length - 1] });
      case "markieren": {
        if (startbildschirm || pausiert) return fehler("aktion-nicht-erlaubt");
        const zahl = Number(d.zahl);
        if (!Number.isInteger(zahl) || zahl < 1 || zahl > MAXZAHL) return fehler("zahl-ungueltig");
        if (online) {
          if (!onlineGame || onlineGame.status !== "spiel") return fehler("aktion-nicht-erlaubt");
          emit("markieren", { zahl: zahl });
          return ok({ zahl: zahl });
        }
        if (!lokalMarkieren(zahl)) return fehler("aktion-nicht-erlaubt");
        render();
        return ok({ zahl: zahl });
      }
      case "bingo":
        if (startbildschirm || pausiert) return fehler("aktion-nicht-erlaubt");
        if (online) {
          if (!onlineGame || onlineGame.status !== "spiel") return fehler("aktion-nicht-erlaubt");
          emit("bingo");
          return ok();
        }
        if (!lokalBingo()) return fehler("aktion-nicht-erlaubt");
        render();
        return ok();
      case "naechste":
        if (startbildschirm) return fehler("aktion-nicht-erlaubt");
        if (online) {
          if (!onlineGame || onlineGame.status !== "ende") return fehler("aktion-nicht-erlaubt");
          emit("naechste");
          return ok();
        }
        if (!lokal || lokal.status !== "ende") return fehler("aktion-nicht-erlaubt");
        lokalNeueRunde(true);
        render();
        return ok();
      case "neu":
        if (startbildschirm) return fehler("aktion-nicht-erlaubt");
        if (online) {
          emit("reset");
          return ok();
        }
        lokalNeueRunde(false);
        render();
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
    elKarte.addEventListener("click", (e) => {
      const z = e.target.closest(".zelle");
      if (!z || z.disabled) return;
      const zahl = Number(z.dataset.zahl);
      if (!zahl) return;
      aktion("markieren", { zahl: zahl });
    });
    $("btnZiehen").addEventListener("click", () => aktion("ziehen"));
    $("btnBingo").addEventListener("click", () => aktion("bingo"));
    $("btnStart").addEventListener("click", () => {
      $("startFehler").textContent = "";
      const r = start();
      if (!r.ok) $("startFehler").textContent = "Die Runde konnte nicht gestartet werden.";
    });
    $("btnNochmal").addEventListener("click", () => aktion("naechste"));
    $("btnNeu").addEventListener("click", () => aktion("neu"));
    $("btnErstellen").addEventListener("click", () => { emit("create"); });
    $("btnBereit").addEventListener("click", () => { emit("bereit"); });
    $("btnLos").addEventListener("click", () => { emit("start"); });
    $("btnPause").addEventListener("click", () => {
      if (pausiert) resume(); else pause();
    });
    $("btnWeiter").addEventListener("click", () => resume());
    $("btnPauseStop").addEventListener("click", () => {
      pausiert = false;
      startbildschirmZeigen();
    });
    $("auto").addEventListener("change", (e) => {
      autoMarkieren = e.target.checked;
      if (autoMarkieren && lokal && lokal.status === "spiel") {
        lokal.karte.forEach((zahl, feld) => {
          if (feld !== FREI && zahl && lokal.gezogen.includes(zahl)) lokal.marken[feld] = true;
        });
        frischeMarke = null;
        lokalAuffrischen();
        render();
      }
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        setzeStil(b.dataset.stilwahl, false);
        try { localStorage.setItem("bingo-stil", stil); } catch (e) { /* ohne Speicher */ }
        render();
      });
    });
    if (window.TGSpiel && TGSpiel.vollbild && $("btnVollbild")) {
      TGSpiel.vollbild.knopf($("btnVollbild"), { textAn: "Vollbild", textAus: "Vollbild" });
    }
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && pausiert) {
        resume();
      }
    });
  }

  // --------------------------------------------------------------- Start up
  function initialisiere() {
    setzeStil(gespeicherterStil(), false);
    bindeBedienung();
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
