/* ===========================================================================
   SCHERZSHOW – eigenständige Fassung, Schnittstelle 2.0
   Regeln, Bots, Wertung, Startbildschirm und Grafik liegen im Spiel.
   Der Connector darf nur den Stil und den Serverstand übergeben.
   =========================================================================== */
(function () {
  "use strict";

  var Klang = (function () {
    var bereit = false, letzte = {};
    function oeffnen() { bereit = true; }
    ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
      document.addEventListener(ev, oeffnen, { capture: true, once: true, passive: true });
    });
    return {
      spiele: function (name, abstand) {
        if (!bereit) return false;
        if (!window.TGSound || typeof TGSound.an !== "function" || !TGSound.an()) return false;
        var jetzt = Date.now(), ms = abstand || 60;
        if (letzte[name] && jetzt - letzte[name] < ms) return false;
        letzte[name] = jetzt;
        try { TGSound.spielen(name); return true; } catch (e) { return false; }
      }
    };
  })();

  const KATALOG = window.SCHERZSHOW_FRAGEN || { kategorien: [], fragen: [] };
  const KATS = {};
  KATALOG.kategorien.forEach(k => { KATS[k.id] = k.name; });
  const FRAGEN = Array.isArray(KATALOG.fragen) ? KATALOG.fragen.slice() : [];
  const MAX_RUNDEN = 20;
  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("Du") : "Du";
  const ZEIT_MS = 30000;
  const PAUSE_ZEIT = 2800;
  const TYP_FALLBACK = {
    einzelwort: ["kurzgruppe", "sonstig"],
    kurzgruppe: ["einzelwort", "kurzaussage", "sonstig"],
    kurzaussage: ["satz", "kurzgruppe", "sonstig"],
    satz: ["kurzaussage", "kurzgruppe", "sonstig"],
    sonstig: ["einzelwort", "kurzgruppe"],
    name: [],
    zahl: []
  };
  const STUFEN = ["leicht", "mittel", "schwer"];
  const STUFEN_TEXT = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const MODI = ["tempo", "punkte"];
  const MODUS_TEXT = { tempo: "Geschwindigkeitsquiz", punkte: "Punktequiz" };
  const STILE = ["normal", "maedchen", "buben"];
  const STIL_TEXT = { normal: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
  const BOT_NAMEN = [
    "Klappstuhl", "Denkpause", "Toastbrot", "BinGleichWeg", "WarIchNicht",
    "KeinPlan", "FastWach", "Huch", "Gießkanne", "GuckNurZu",
    "Blumentopf", "BisschenMüde", "Büroklammer", "SendHelp", "Oopsie",
    "Kunibert", "Rüdiger", "Gottfried", "Detlef", "Waltraud",
    "Brunhilde", "Kunigunde", "Gertrud", "Pumpernickel", "Bimmel",
    "Schimmelpfennig", "Krawinkel", "Mumpitz", "Kevin", "Chantal",
    "Jacqueline", "Bärbel", "Horst", "Karlheinz", "Herbert",
    "Dieter", "Willi", "Hannelore", "Anneliese", "Ingeborg",
    "Brigitte", "Hanspeter", "Klausdieter", "Annegret", "Lieselotte",
    "Sepp", "Schorsch", "Vroni", "Resi", "Zensi",
    "Traudl", "Frauke", "Poppo", "Busenwunder", "Kurvenwunder",
    "Schürzenjäger", "Lustmolch", "Fummel-Vroni", "Nippel-Norbert", "Betthupferl",
    "Pralle-Resi", "Sitzpinkler", "Pantoffelheld", "Schmuddelkind", "Lustknabe"
  ];
  function botNamenZiehen(anzahl, belegt) {
    const besetzt = new Set((belegt || []).map(n => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter(n => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const $ = id => document.getElementById(id);
  const elStart = $("startScreen");
  const elSpiel = $("spielScreen");
  const elFrageKarte = $("frageKarte");
  const elFrage = $("frage");
  const elAntworten = $("antworten");
  const elMitte = $("mitte");
  const elSpieler = $("spieler");
  const elNotiz = $("notiz");
  const elKnoepfe = $("knoepfe");
  const elHost = $("host");
  const elHostSatz = $("hostSatz");
  const elHostWer = $("hostWer");
  const elHostGesicht = $("hostGesicht");
  const elZeitBalken = $("zeitBalken");
  const elZeitleiste = $("zeitleiste");
  const elPause = $("pauseSchleier");
  const elRegeln = $("regelnSchleier");
  const elStilBlock = $("stilBlock");
  const elStartHinweis = $("startHinweis");

  let ticker = null;
  let botTimers = [];
  let autoTimer = null;
  let letzterHost = "";
  let endeGemeldet = false;
  let onlineEndeKlang = "";
  let bereit = false;
  let resolveReady;
  const readyPromise = new Promise(r => { resolveReady = r; });

  const Z = {
    laeuft: false, pausiert: false, tick: 0, startbildschirm: true,
    level: 1, punkte: 0, extras: [], richtung: { x: 0, y: 0 },
    modus: "tempo", stufe: "mittel", boten: 1, kategorie: "", runden: 5,
    stil: "normal", stilExtern: false, online: false, onlineGame: null,
    art: "solo", onlineKontext: false, lokalSolo: false,
    onlineIch: "", status: "start", frage: null, loesung: null,
    spieler: [], runde: 0, runden: 5, vorrat: [], frageStart: 0,
    restMs: 0, restBis: 0, pauseRest: 0, antwortGesendet: false,
    botPlan: [], hostSatz: "", moderator: null, sieger: [], beendet: false
  };

  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function kopie(x) { return JSON.parse(JSON.stringify(x)); }
  function mischen(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function stilWert(w) {
    if (w === "klassisch" || w === "normal" || !w) return "normal";
    return w === "maedchen" || w === "buben" ? w : "normal";
  }
  function stilAusTg() {
    try {
      if (window.TGStil && typeof TGStil.hole === "function") {
        const w = TGStil.hole();
        return w === "maedchen" || w === "buben" ? w : "normal";
      }
    } catch (e) {}
    return "normal";
  }
  function gespeicherterStil() {
    try {
      const w = localStorage.getItem("scherzshowStil");
      if (w) return stilWert(w);
    } catch (e) {}
    return stilAusTg();
  }
  function setzeStil(w, merken) {
    Z.stil = stilWert(w);
    document.documentElement.dataset.stil = Z.stil === "normal" ? "klassisch" : Z.stil;
    document.querySelectorAll("[data-stil-wahl]").forEach(b => {
      const an = b.dataset.stilWahl === Z.stil;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    elHostGesicht.textContent = Z.stil === "maedchen" ? "🎀" : Z.stil === "buben" ? "⚡" : "🎤";
    if (merken) {
      try { localStorage.setItem("scherzshowStil", Z.stil); } catch (e) {}
    }
    zeichneKopf();
  }
  function zeigeStartSeite() {
    Z.startbildschirm = true;
    Z.laeuft = false;
    Z.pausiert = false;
    Z.status = "start";
    Z.beendet = false;
    Z.frage = null;
    Z.loesung = null;
    Z.spieler = [];
    Z.sieger = [];
    Z.runde = 0;
    Z.punkte = 0;
    Z.restBis = 0;
    Z.restMs = 0;
    stoppeAlles();
    elStart.hidden = false;
    elSpiel.hidden = true;
    elPause.hidden = true;
    elRegeln.hidden = true;
    $("pauseKnopf").hidden = true;
    zeichneStart();
  }

  function setzeStartWerte() {
    document.querySelectorAll("[data-modus]").forEach(b => {
      const an = b.dataset.modus === Z.modus;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    $("botenWahl").value = String(Z.boten);
    $("stufeWahl").value = Z.stufe;
    $("kategorieWahl").value = Z.kategorie;
    $("rundenWahl").value = String(Z.runden);
    document.querySelectorAll("[data-stil-wahl]").forEach(b => {
      const an = b.dataset.stilWahl === Z.stil;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    const onlineArt = Z.art === "online";
    document.querySelectorAll("[data-art]").forEach(b => {
      const an = b.dataset.art === Z.art;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    const onlineKnopf = document.querySelector('[data-art="online"]');
    const darfOnline = Z.onlineKontext || Z.online;
    onlineKnopf.disabled = !darfOnline;
    onlineKnopf.title = darfOnline ? "" : "Online läuft über den Connector.";
    document.querySelectorAll(".nur-solo").forEach(el => { el.hidden = onlineArt; });
    $("onlinePanel").hidden = !onlineArt;
    $("startKnopf").textContent = onlineArt
      ? (Z.onlineGame ? "Mitspielen" : "Show eröffnen")
      : "Show starten";
    $("artHinweis").textContent = onlineArt
      ? "Raum und Spielstand hält der Connector – hier kommt nur die Bühne an."
      : "Offline spielbar – kein Connector, kein Server.";
    elStilBlock.hidden = onlineArt;
    $("stufeWahl").disabled = !onlineArt && Z.boten === 0;
    if (onlineArt) {
      $("onlineStatus").textContent = Z.onlineGame
        ? "Im Raum läuft eine Show. Beitreten oder im Connector die Show öffnen."
        : "Noch keine Show im Raum. Eröffne sie hier – Mitspieler können danach beitreten.";
      elStartHinweis.textContent = "Online: Raum und Mitspieler verwaltet der Connector.";
    } else {
      elStartHinweis.textContent = Z.boten === 0
        ? "Solo · " + (Z.kategorie ? KATS[Z.kategorie] : "alle Kategorien") + " · " + Z.runden + " Fragen · " + STUFEN_TEXT[Z.stufe] + "."
        : Z.boten + " Computer · " + STUFEN_TEXT[Z.stufe] + " · " + (Z.kategorie ? KATS[Z.kategorie] : "alle Kategorien") + " · " + Z.runden + " Fragen.";
    }
  }

  function zeichneStart() {
    setzeStartWerte();
    $("chipStil").textContent = STIL_TEXT[Z.stil];
  }

  /* ------------------------------------------------------------ Katalog */
  function antwortenFuer(f) {
    // Kuratierte Fragen bringen ihre drei falschen Antworten mit. Nur der
    // Altbestand wird weiter aus dem Antwortpool ergänzt.
    if (Array.isArray(f.falsch) && f.falsch.length >= 3) {
      const fest = [f.antwort].concat(f.falsch.slice(0, 3)).map(a => String(a).trim());
      if (new Set(fest.map(a => a.toLowerCase())).size === 4) return mischen(fest);
    }
    const typ = f.typ || "sonstig";
    const verboten = new Set([String(f.antwort).trim().toLowerCase()]);
    const kandidaten = [];
    function nimm(gruppe) {
      (window.__SCHERZSHOW_POOL && window.__SCHERZSHOW_POOL[gruppe] || []).forEach(a => {
        const k = String(a).trim().toLowerCase();
        if (k && !verboten.has(k) && kandidaten.length < 12) {
          verboten.add(k);
          kandidaten.push(a);
        }
      });
    }
    nimm(typ);
    if (kandidaten.length < 3) {
      (TYP_FALLBACK[typ] || []).forEach(g => { if (kandidaten.length < 3) nimm(g); });
    }
    if (kandidaten.length < 3) {
      FRAGEN.forEach(x => { if (kandidaten.length < 3) nimm(x.typ || "sonstig"); });
    }
    if (kandidaten.length < 3) return null;
    mischen(kandidaten);
    return mischen([f.antwort].concat(kandidaten.slice(0, 3)));
  }
  window.__SCHERZSHOW_POOL = {};
  FRAGEN.forEach(f => {
    const typ = f.typ || "sonstig";
    if (!window.__SCHERZSHOW_POOL[typ]) window.__SCHERZSHOW_POOL[typ] = [];
    const t = String(f.antwort || "").trim().toLowerCase();
    if (t && !window.__SCHERZSHOW_POOL[typ].some(x => String(x).toLowerCase() === t)) {
      window.__SCHERZSHOW_POOL[typ].push(f.antwort);
    }
  });

  function frageAnzeigen(text) {
    return String(text || "").replace(/\{name\}/gi, "______");
  }
  function frageWaehlen() {
    let pool = FRAGEN.filter(f => (!Z.kategorie || f.kat === Z.kategorie) && antwortenFuer(f));
    if (!pool.length) return false;
    pool = mischen(pool);
    // Zwei Fragen derselben Kategorie direkt hintereinander wirken wie eine
    // Doppelfrage. Die Auswahl wechselt deshalb, solange es Alternativen gibt.
    const gewaehlt = [];
    const rest = pool.slice();
    const ziel = Math.min(Z.runden, MAX_RUNDEN);
    while (gewaehlt.length < ziel && rest.length) {
      const vorher = gewaehlt.length ? gewaehlt[gewaehlt.length - 1].kat : "";
      let i = rest.findIndex(f => f.kat !== vorher);
      if (i < 0) i = 0;
      gewaehlt.push(rest.splice(i, 1)[0]);
    }
    Z.vorrat = gewaehlt;
    Z.runden = gewaehlt.length;
    return Z.runden > 0;
  }

  /* --------------------------------------------------------------- Start */
  function neueSpieler() {
    const namen = botNamenZiehen(Z.boten, [MENSCH_NAME]);
    const liste = [{
      id: "du", name: MENSCH_NAME, punkte: 0, antwort: null, antwortZeit: 0,
      punkteRunde: 0, richtig: false, bot: false
    }];
    for (let i = 0; i < Z.boten; i++) {
      liste.push({
        id: "bot-" + (i + 1), name: namen[i] || botNamenZiehen(1, [MENSCH_NAME].concat(namen.slice(0, i)))[0], punkte: 0,
        antwort: null, antwortZeit: 0, punkteRunde: 0, richtig: false,
        bot: true, stufe: Z.stufe
      });
    }
    Z.spieler = liste;
    Z.punkte = 0;
    Z.sieger = [];
    Z.beendet = false;
    endeGemeldet = false;
  }
  function start(konfiguration) {
    const pruefung = pruefeKonfiguration(konfiguration);
    if (!pruefung.ok) return pruefung;
    const k = pruefung.werte;

    // Nur Stil: Der Connector richtet die Welt ein, ohne eine Partie zu starten.
    if (k.nurStil) {
      if (Z.lokalSolo) return { ok: true, ignoriert: true };
      setzeStil(k.stil, false);
      Z.stilExtern = true;
      zeichneStart();
      return { ok: true, stil: Z.stil };
    }

    if (Z.laeuft && !k.online) return { ok: false, fehler: "spiel-laeuft" };

    if (k.online) {
      // Der Connector meldet nur, dass Online möglich ist. Gespielt wird
      // trotzdem zuerst alleine – wer online will, wählt es selbst.
      const neu = !Z.onlineKontext;
      Z.onlineKontext = true;
      Z.onlineIch = String(k.online.ich || k.online.id || "");
      Z.stilExtern = true;
      if (k.stil && k.stil !== Z.stil) setzeStil(k.stil, false);
      // Ein laufendes Solo-Spiel bleibt unberührt; der Connector darf es nicht
      // übernehmen, solange der Spieler nicht selbst auf Online wechselt.
      if (Z.lokalSolo || Z.laeuft) return { ok: true, ignoriert: true };
      if (!Z.online && neu) zeichneStart();
      return { ok: true, onlineKontext: true, stil: Z.stil, art: Z.art };
    }

    if (Z.laeuft) return { ok: false, fehler: "spiel-laeuft" };
    if (k.moder) Z.modus = k.moder;
    if (k.stufe) Z.stufe = k.stufe;
    if (k.boten !== undefined) Z.boten = k.boten;
    if (k.runden !== undefined) Z.runden = k.runden;
    if (k.kategorie !== undefined) Z.kategorie = k.kategorie;
    if (k.stil) { setzeStil(k.stil, false); Z.stilExtern = true; }
    if (!frageWaehlen()) {
      return { ok: false, fehler: "keine-fragen", hinweis: "Für diese Auswahl sind keine spielbaren Fragen vorhanden." };
    }
    // Im Connector gestartetes Solo bleibt lokal: keine Ereignisse an den
    // Server, keine Übernahme durch den eintreffenden Online-Stand.
    Z.lokalSolo = Z.lokalSolo || Z.online;
    Z.online = false;
    Z.onlineGame = null;
    Z.art = "solo";
    Z.startbildschirm = false;
    Z.laeuft = true;
    Z.pausiert = false;
    Z.beendet = false;
    Z.runde = 0;
    Z.tick = 0;
    Z.antwortGesendet = false;
    Z.modus = MODI.indexOf(Z.modus) >= 0 ? Z.modus : "tempo";
    neueSpieler();
    elStart.hidden = true;
    elSpiel.hidden = false;
    $("pauseKnopf").hidden = false;
    elPause.hidden = true;
    elRegeln.hidden = true;
    Klang.spiele("minensuche-neustart", 200);
    startFrage(false);
    return {
      ok: true, modus: Z.modus, stufe: Z.stufe, boten: Z.boten,
      runden: Z.runden, kategorie: Z.kategorie, stil: Z.stil,
      rundenAnzahl: Z.runden
    };
  }

  function pruefeKonfiguration(k) {
    if (k === undefined || k === null) return { ok: true, werte: {} };
    if (typeof k !== "object" || Array.isArray(k)) {
      return { ok: false, fehler: "konfiguration-muss-objekt-sein" };
    }
    const erlaubt = ["stil", "modus", "stufe", "boten", "runden", "kategorie", "online"];
    for (const key of Object.keys(k)) {
      if (erlaubt.indexOf(key) < 0) return { ok: false, fehler: "unbekanntes-feld", feld: key };
    }
    const w = {};
    if (hat(k, "stil")) w.stil = stilWert(k.stil);
    if (hat(k, "modus")) {
      if (typeof k.modus !== "string" || MODI.indexOf(k.modus) < 0) return { ok: false, fehler: "unbekannter-modus" };
      w.moder = k.modus;
    }
    if (hat(k, "stufe")) {
      if (typeof k.stufe !== "string" || STUFEN.indexOf(k.stufe) < 0) return { ok: false, fehler: "unbekannte-stufe" };
      w.stufe = k.stufe;
    }
    if (hat(k, "boten")) {
      if (!Number.isInteger(k.boten) || k.boten < 0 || k.boten > 3) return { ok: false, fehler: "boten-muessen-0-bis-3-sein" };
      w.boten = k.boten;
    }
    if (hat(k, "runden")) {
      if (!Number.isInteger(k.runden) || k.runden < 1 || k.runden > MAX_RUNDEN) return { ok: false, fehler: "runden-muessen-1-bis-20-sein" };
      w.runden = k.runden;
    }
    if (hat(k, "kategorie")) {
      if (typeof k.kategorie !== "string" || (k.kategorie && !KATS[k.kategorie])) return { ok: false, fehler: "unbekannte-kategorie" };
      w.kategorie = k.kategorie;
    }
    if (hat(k, "online")) {
      if (!k.online || typeof k.online !== "object" || Array.isArray(k.online)) return { ok: false, fehler: "online-muss-objekt-sein" };
      w.online = k.online;
    }
    const nurStil = hat(k, "stil") && Object.keys(k).every(key => key === "stil");
    w.nurStil = nurStil;
    if (!nurStil && !hat(k, "stil") && !hat(k, "online")) {
      if (!hat(k, "modus") && !hat(k, "stufe") && !hat(k, "boten") &&
          !hat(k, "runden") && !hat(k, "kategorie")) {
        // start() ohne Angaben übernimmt die sichtbare Auswahl.
      }
    }
    return { ok: true, werte: w };
  }

  /* ------------------------------------------------------------- Ablauf */
  function stoppeAlles() {
    if (ticker) { clearInterval(ticker); ticker = null; }
    botTimers.forEach(t => clearTimeout(t));
    botTimers = [];
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  }
  function tickStarten() {
    if (ticker) return;
    ticker = setInterval(tick, 100);
  }
  function tick() {
    if (!Z.laeuft || Z.pausiert) return;
    if (Z.status !== "spiel" && Z.status !== "aufloesung") return;
    Z.restMs = Math.max(0, Z.restBis - Date.now());
    zeichneZeit();
    if (Z.status === "spiel" && Z.restMs <= 0) auswerten();
  }
  function zeichneZeit() {
    const anteil = Z.restBis > 0 && Z.status !== "warten" && Z.status !== "invited"
      ? Math.min(1, Z.restMs / ZEIT_MS) : 0;
    elZeitBalken.style.width = (anteil * 100).toFixed(1) + "%";
    elZeitleiste.classList.toggle("knapp", anteil > 0 && anteil < .3);
    $("chipZeit").textContent = Z.status === "spiel" || Z.status === "aufloesung"
      ? Math.ceil(Z.restMs / 1000) + " s" : "—";
  }
  function startFrage(mitKlang) {
    const f = Z.vorrat.shift();
    if (!f) { endeSpiel(); return; }
    const optionen = antwortenFuer(f);
    if (!optionen) { startFrage(mitKlang); return; }
    Z.runde++;
    Z.tick++;
    Z.frage = {
      id: f.id, kat: f.kat, katName: KATS[f.kat] || f.kat,
      stufe: f.stufe, frage: frageAnzeigen(f.frage), antworten: optionen,
      richtig: optionen.findIndex(a => a === f.antwort)
    };
    Z.loesung = null;
    Z.status = "spiel";
    Z.pausiert = false;
    Z.antwortGesendet = false;
    Z.frageStart = Date.now();
    Z.restBis = Z.frageStart + ZEIT_MS;
    Z.restMs = ZEIT_MS;
    Z.botPlan = [];
    Z.spieler.forEach(p => {
      p.antwort = null; p.antwortZeit = 0; p.punkteRunde = 0; p.richtig = false;
    });
    stoppeAlles();
    hostSage("Frage " + Z.runde + " von " + Z.runden + " – Bühne frei!");
    planBots();
    tickStarten();
    zeichneSpiel();
    if (mitKlang !== false && !Z.online) Klang.spiele("denk-aufdecken", 100);
  }
  function planBots() {
    Z.botPlan = [];
    Z.spieler.filter(p => p.bot).forEach(p => {
      const st = p.stufe || Z.stufe;
      const spanne = st === "leicht" ? [3800, 8500] : st === "mittel" ? [2200, 6200] : [1100, 3900];
      const delay = spanne[0] + Math.random() * (spanne[1] - spanne[0]);
      const plan = { p, zeit: Date.now() + delay, delay };
      Z.botPlan.push(plan);
      const t = setTimeout(() => botAntwort(plan), delay);
      botTimers.push(t);
    });
  }
  function botTreffer(stufe) {
    return Math.random() < (stufe === "leicht" ? .44 : stufe === "mittel" ? .69 : .88);
  }
  function botAntwort(plan) {
    if (!Z.laeuft || Z.pausiert || Z.status !== "spiel" || !Z.frage) return;
    if (plan.p.antwort !== null && plan.p.antwort !== undefined) return;
    let wahl;
    if (botTreffer(plan.p.stufe || Z.stufe)) wahl = Z.frage.richtig;
    else {
      const falsch = [0, 1, 2, 3].filter(i => i !== Z.frage.richtig);
      wahl = falsch[Math.floor(Math.random() * falsch.length)];
    }
    plan.p.antwort = wahl;
    plan.p.antwortZeit = Math.max(1, Date.now() - Z.frageStart);
    zeichneSpiel();
    if (alleGeantwortet()) auswerten();
  }
  function alleGeantwortet() {
    return Z.spieler.length > 0 && Z.spieler.every(p => p.antwort !== null && p.antwort !== undefined);
  }
  function antwort(wahl) {
    if (Z.status !== "spiel" || Z.pausiert) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!Number.isInteger(wahl) || wahl < 0 || wahl > 3) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (Z.online) {
      if (Z.antwortGesendet) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      Z.antwortGesendet = true;
      Z.restMs = Math.max(0, Z.restBis - Date.now());
      zeichneSpiel();
      Klang.spiele("bejeweled-select", 80);
      sende("antwort", { wahl });
      return { ok: true, wahl, gesendet: true };
    }
    const ich = Z.spieler.find(p => p.id === "du");
    if (!ich || (ich.antwort !== null && ich.antwort !== undefined)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    ich.antwort = wahl;
    ich.antwortZeit = Math.max(1, Date.now() - Z.frageStart);
    Z.tick++;
    zeichneSpiel();
    if (alleGeantwortet()) auswerten();
    else Klang.spiele("bejeweled-select", 80);
    return { ok: true, wahl };
  }
  function auswerten() {
    if (!Z.frage || Z.status !== "spiel") return;
    const richtig = Z.frage.richtig;
    const reihe = Z.spieler
      .filter(p => p.antwort !== null && p.antwort !== undefined && p.antwort === richtig)
      .sort((a, b) => a.antwortZeit - b.antwortZeit);
    Z.spieler.forEach(p => {
      if (p.antwort === null || p.antwort === undefined) { p.punkteRunde = 0; return; }
      if (p.antwort !== richtig) {
        p.punkte -= 25;
        p.punkteRunde = -25;
        p.richtig = false;
        return;
      }
      const platz = reihe.indexOf(p) + 1;
      const plus = Z.modus === "punkte" ? 100 : platz === 1 ? 100 : platz === 2 ? 75 : platz === 3 ? 50 : 25;
      p.punkte += plus;
      p.punkteRunde = plus;
      p.richtig = true;
    });
    Z.loesung = {
      richtig, text: Z.frage.antworten[richtig],
      aufloesung: (FRAGEN.find(f => f.id === Z.frage.id) || {}).aufloesung || ""
    };
    Z.status = "aufloesung";
    Z.restBis = Date.now() + PAUSE_ZEIT;
    Z.restMs = PAUSE_ZEIT;
    const ich = Z.spieler.find(p => p.id === "du");
    if (ich && ich.antwort === richtig) hostSage("Richtig! " + Z.loesung.text + " – " + punkteText());
    else hostSage("Daneben. Richtig wäre: " + Z.loesung.text + ". " + punkteText());
    stoppeAlles();
    tickStarten();
    zeichneSpiel();
    if (!Z.online) {
      const hatAntwort = !!(ich && ich.antwort !== null && ich.antwort !== undefined);
      if (!hatAntwort) Klang.spiele("arcade-ereignis", 200);
      else Klang.spiele(ich.antwort === richtig ? "denk-richtig" : "denk-falsch", 120);
    }
    autoTimer = setTimeout(() => weiter(), PAUSE_ZEIT + 120);
  }
  function punkteText() {
    const teile = Z.spieler.filter(p => p.punkteRunde).map(p => p.name + " " + (p.punkteRunde > 0 ? "+" : "") + p.punkteRunde);
    return teile.length ? teile.join(" · ") : "Diesmal hat niemand gepunktet.";
  }
  function weiter() {
    if (Z.online) {
      if (Z.status !== "aufloesung") return { ok: false, fehler: "aktion-nicht-erlaubt" };
      sende("weiter", {});
      return { ok: true, gesendet: true };
    }
    if (Z.status !== "aufloesung") return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    Z.spieler.forEach(p => { p.punkteRunde = 0; });
    if (!Z.vorrat.length) endeSpiel();
    else startFrage();
    return { ok: true };
  }
  function endeSpiel() {
    stoppeAlles();
    Z.status = "ende";
    Z.laeuft = false;
    Z.beendet = true;
    Z.frage = null;
    Z.loesung = null;
    Z.restBis = 0; Z.restMs = 0;
    const best = Z.spieler.reduce((m, p) => Math.max(m, p.punkte), -Infinity);
    Z.sieger = Z.spieler.filter(p => p.punkte === best).map(p => p.id);
    const ich = Z.spieler.find(p => p.id === "du");
    Z.punkte = ich ? ich.punkte : 0;
    if (!Z.online) {
      const unentschieden = Z.sieger.length !== 1;
      Klang.spiele(unentschieden ? "arcade-ereignis" : Z.sieger[0] === "du" ? "arcade-sieg" : "arcade-niederlage", 200);
    }
    if (!endeGemeldet) {
      endeGemeldet = true;
      const grund = !Z.sieger.length || (Z.sieger.indexOf("du") < 0 && Z.sieger.length > 1)
        ? "unentschieden" : Z.sieger.length === 1 && Z.sieger[0] === "du" ? "gewonnen" : "verloren";
      sende("ende", { grund, punkte: Z.punkte, level: 1, levelAnzahl: 1, tick: Z.tick });
    }
    zeichneSpiel();
  }
  function neuePartie() {
    if (Z.online) { Klang.spiele("minensuche-neustart", 200); sende("neu", {}); return { ok: true, gesendet: true }; }
    Z.laeuft = false;
    return start();
  }

  /* --------------------------------------------------------------- Online */
  function sende(name, detail) {
    if (Z.lokalSolo) return;
    try {
      window.dispatchEvent(new CustomEvent("scherzshow:" + name, { detail: detail || {} }));
    } catch (e) {}
  }
  function uebernimmStand(daten) {
    // Ein lokales Solo-Spiel gehört dem Spieler, nicht dem Raum.
    if (Z.lokalSolo) return;
    const g = daten && (daten.game !== undefined ? daten.game : daten);
    Z.onlineGame = g || null;
    if (!g) {
      // Noch keine Show: Die Solo-Startseite bleibt unangetastet. Nur wer
      // selbst Online gewählt hat, sieht die Schaltfläche zum Eröffnen.
      if (!Z.online) return;
      Z.startbildschirm = true;
      Z.laeuft = false;
      Z.status = "warten";
      Z.spieler = [];
      Z.frage = null;
      Z.loesung = null;
      Z.restMs = 0; Z.restBis = 0;
      onlineEndeKlang = "";
      stoppeAlles();
      elStart.hidden = false;
      elSpiel.hidden = true;
      elPause.hidden = true;
      $("pauseKnopf").hidden = true;
      Z.art = "online";
      zeichneStart();
      return;
    }
    // Eine bereits laufende Online-Show wird beim Wiedereintritt übernommen.
    // Nur ein ausdrücklich gestartetes Solo-Spiel bleibt unberührt.
    if (Z.art === "solo" && Z.lokalSolo) {
      zeichneStart();
      return;
    }
    if (g.status === "invited" || g.status === "warten") {
      Z.online = true;
      Z.art = "online";
      Z.startbildschirm = true;
      Z.laeuft = false;
      Z.status = g.status;
      Z.onlineGame = g;
      onlineEndeKlang = "";
      elStart.hidden = false;
      elSpiel.hidden = true;
      elPause.hidden = true;
      $("pauseKnopf").hidden = true;
      zeichneStart();
      return;
    }
    Z.online = true;
    Z.art = "online";
    Z.startbildschirm = false;
    elStart.hidden = true;
    elSpiel.hidden = false;
    elPause.hidden = true;
    $("pauseKnopf").hidden = true;
    Z.status = g.status || "warten";
    if (Z.status !== "ende") onlineEndeKlang = "";
    Z.laeuft = Z.status !== "warten";
    Z.modus = g.modus || Z.modus;
    Z.runden = Number(g.runden) || 0;
    Z.runde = Number(g.runde) || 0;
    Z.frage = g.frage || null;
    Z.loesung = g.loesung || null;
    Z.moderator = g.moderator || null;
    Z.sieger = Array.isArray(g.sieger) ? g.sieger.slice() : [];
    Z.spieler = Array.isArray(g.spieler) ? g.spieler.map(p => ({
      id: p.id, name: p.name, punkte: Number(p.punkte) || 0,
      antwort: p.antwort === undefined ? null : p.antwort,
      punkteRunde: Number(p.punkteRunde) || 0,
      richtig: !!p.richtig, bot: false
    })) : [];
    Z.runden = Number(g.runden) || 0;
    Z.restMs = Math.max(0, Number(g.restMs) || 0);
    if (Z.status === "spiel" || Z.status === "aufloesung") {
      Z.restBis = Date.now() + Z.restMs;
      tickStarten();
    } else {
      if (ticker) { clearInterval(ticker); ticker = null; }
    }
    const meins = Z.spieler.find(p => p.id === Z.onlineIch);
    Z.punkte = meins ? meins.punkte : 0;
    Z.antwortGesendet = !!(meins && meins.antwort !== null && meins.antwort !== undefined);
    if (Z.status === "spiel") hostSage("Frage " + Z.runde + " von " + Z.runden + ".");
    else if (Z.status === "aufloesung") hostSage("Auflösung: " + (Z.loesung && Z.loesung.text ? Z.loesung.text : ""));
    else if (Z.status === "ende") {
      Z.laeuft = false;
      Z.beendet = true;
      const endeKey = [Z.runde, Z.runden, Z.sieger.slice().sort().join(","), Z.spieler.map(p => p.id + ":" + p.punkte).join(",")].join("|");
      if (endeKey !== onlineEndeKlang) {
        onlineEndeKlang = endeKey;
        const unentschieden = Z.sieger.length !== 1;
        Klang.spiele(unentschieden ? "arcade-ereignis" : Z.sieger[0] === Z.onlineIch ? "arcade-sieg" : "arcade-niederlage", 200);
      }
      if (!endeGemeldet) {
        endeGemeldet = true;
        const ich = Z.spieler.find(p => p.id === Z.onlineIch);
        const grund = ich && Z.sieger.indexOf(ich.id) >= 0 && Z.sieger.length === 1 ? "gewonnen"
          : Z.sieger.length > 1 ? "unentschieden" : "verloren";
        sende("ende", { grund, punkte: ich ? ich.punkte : 0, level: 1, levelAnzahl: 1, tick: Z.tick });
      }
    }
    zeichneSpiel();
  }

  /* ------------------------------------------------------------- Zeichnen */
  function zeichneKopf() {
    $("chipModus").textContent = Z.online && Z.onlineGame && Z.onlineGame.modusName
      ? Z.onlineGame.modusName : MODUS_TEXT[Z.modus] || "Scherzshow";
    $("chipRunde").textContent = Z.runden ? "Frage " + (Z.runde || 0) + " von " + Z.runden : "—";
    $("chipStil").textContent = STIL_TEXT[Z.stil] || "Klassisch";
    $("chipKategorie").textContent = Z.frage && Z.frage.katName ? Z.frage.katName : (Z.kategorie ? KATS[Z.kategorie] : "Alle Kategorien");
    $("chipStufe").textContent = Z.frage && Z.frage.stufe
      ? "Stufe " + Z.frage.stufe : (Z.online ? "Bühne" : "—");
    zeichneZeit();
  }
  function hostSage(text) {
    Z.hostSatz = String(text || "");
    Z.moderator = null;
    zeichneHost();
  }
  function zeichneHost() {
    const m = Z.online ? (Z.onlineGame && Z.onlineGame.moderator) : null;
    const text = m && m.text ? m.text : Z.hostSatz;
    if (!text) { elHost.hidden = true; return; }
    elHost.hidden = false;
    elHostWer.textContent = m && m.name ? m.name : "Die Scherzshow";
    elHostSatz.textContent = text;
    if (text !== letzterHost) {
      letzterHost = text;
      elHost.classList.remove("frisch");
      void elHost.offsetWidth;
      elHost.classList.add("frisch");
    }
  }
  function ichId() { return Z.online ? Z.onlineIch : "du"; }
  function zeichneSpieler() {
    elSpieler.innerHTML = "";
    Z.spieler.forEach(p => {
      const d = document.createElement("div");
      d.className = "sp" + (p.id === ichId() ? " ich" : "") +
        (p.antwort !== null && p.antwort !== undefined ? " gesetzt" : "") +
        (Z.sieger.indexOf(p.id) >= 0 ? " sieger" : "");
      const punkt = document.createElement("span"); punkt.className = "punkt";
      const name = document.createElement("span"); name.textContent = p.name + (p.id === ichId() ? " (du)" : "");
      const b = document.createElement("b");
      b.textContent = Z.status === "invited" ? "am Tisch" : String(p.punkte);
      d.append(punkt, name, b);
      elSpieler.appendChild(d);
    });
  }
  function zeichneAntworten() {
    elAntworten.innerHTML = "";
    if (!Z.frage || !Array.isArray(Z.frage.antworten)) return;
    const meins = Z.spieler.find(p => p.id === ichId());
    Z.frage.antworten.forEach((text, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "antwort";
      b.dataset.wahl = String(i);
      const bu = document.createElement("span"); bu.className = "buchstabe"; bu.textContent = "ABCD"[i] || "?";
      const t = document.createElement("span"); t.className = "text"; t.textContent = text;
      b.append(bu, t);
      if (meins && meins.antwort === i) b.classList.add("meine");
      if (Z.status === "spiel") {
        if (meins && (meins.antwort !== null && meins.antwort !== undefined)) b.disabled = true;
        if (Z.online && Z.antwortGesendet) b.disabled = true;
        if (Z.pausiert) b.disabled = true;
        b.onclick = () => antwort(i);
      } else if (Z.status === "aufloesung" && Z.loesung) {
        b.disabled = true;
        if (i === Z.loesung.richtig) b.classList.add("richtig");
        else if (meins && meins.antwort === i) b.classList.add("falsch");
        if (meins && meins.antwort === i && meins.punkteRunde) {
          const p = document.createElement("span"); p.className = "plus";
          p.textContent = (meins.punkteRunde > 0 ? "+" : "") + meins.punkteRunde;
          b.appendChild(p);
        }
      } else {
        b.disabled = true;
      }
      elAntworten.appendChild(b);
    });
  }
  function panel(klasse) {
    const p = document.createElement("section");
    p.className = "panel " + (klasse || "");
    return p;
  }
  function knopf(text, klasse, fn) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "aktion " + (klasse || "");
    b.textContent = text; b.onclick = fn;
    return b;
  }
  function zeichneLobby() {
    elFrageKarte.hidden = true;
    elAntworten.hidden = true;
    elMitte.innerHTML = "";
    const p = panel();
    const h = document.createElement("h2");
    h.textContent = Z.onlineGame ? "Bühne frei für die Scherzshow" : "Die Bühne wartet";
    p.appendChild(h);
    const txt = document.createElement("p");
    if (!Z.onlineGame) {
      txt.textContent = "Im Connector eine Scherzshow eröffnen – dann erscheint hier die Bühne.";
      p.appendChild(txt);
      elMitte.appendChild(p);
      return;
    }
    txt.textContent = (Z.onlineGame.modusName || "Scherzshow") + " · " + Z.onlineGame.runden + " Fragen" +
      (Z.onlineGame.zeitMs ? " · " + Math.round(Z.onlineGame.zeitMs / 1000) + " s je Frage" : "") +
      " · " + Z.spieler.length + " Spieler.";
    p.appendChild(txt);
    const liste = document.createElement("div"); liste.className = "liste";
    Z.spieler.forEach(x => {
      const d = document.createElement("div"); d.className = "sp" + (x.id === ichId() ? " ich" : "");
      const n = document.createElement("span"); n.textContent = x.name;
      d.append(n); liste.appendChild(d);
    });
    p.appendChild(liste);
    const box = document.createElement("div"); box.className = "knoepfe"; box.style.marginTop = "10px";
    const meins = Z.spieler.find(x => x.id === ichId());
    if (Z.spieler.length < 2) {
      const w = document.createElement("p");
      w.textContent = "Für eine Show braucht es mindestens zwei Spieler – Mitspieler treten im Connector bei.";
      p.appendChild(w);
    }
    if (meins) {
      if (Z.spieler.length >= 2 && Z.onlineGame.hostId === ichId()) {
        box.appendChild(knopf("Show starten", "haupt", () => sende("start", {})));
      }
    } else {
      box.appendChild(knopf("Mitspielen", "haupt", () => sende("beitreten", {})));
    }
    p.appendChild(box);
    elMitte.appendChild(p);
  }
  function zeichneAufloesung() {
    const p = panel("aufloesung");
    const h = document.createElement("h2");
    h.textContent = "Richtig ist " + "ABCD".charAt(Z.loesung ? Z.loesung.richtig : 0) + ": " + (Z.loesung ? Z.loesung.text : "");
    p.appendChild(h);
    if (Z.loesung && Z.loesung.aufloesung) {
      const s = document.createElement("p"); s.className = "spruch"; s.textContent = Z.loesung.aufloesung; p.appendChild(s);
    }
    const n = document.createElement("p");
    n.textContent = Z.runde >= Z.runden ? "Danach kommt die Rangliste." : "Nächste Frage in " + Math.ceil(Math.max(0, Z.restMs) / 1000) + " s.";
    p.appendChild(n);
    elMitte.appendChild(p);
  }
  function zeichneEnde() {
    elFrageKarte.hidden = true;
    elAntworten.hidden = true;
    elMitte.innerHTML = "";
    const p = panel();
    const h = document.createElement("h2"); h.className = "ende-titel";
    const siegerNamen = Z.sieger.map(id => { const s = Z.spieler.find(x => x.id === id); return s ? s.name : id; });
    if (!siegerNamen.length) h.textContent = Z.spieler.length ? "Vorhang – Gleichstand." : "Vorhang – niemand hat gepunktet.";
    else if (Z.sieger.length === 1) h.innerHTML = "Vorhang – <b>" + siegerNamen[0] + "</b> gewinnt!";
    else h.textContent = "Vorhang – " + siegerNamen.join(" und ") + " teilen sich den Sieg.";
    p.appendChild(h);
    const note = document.createElement("p");
    note.textContent = Z.onlineGame && Z.onlineGame.note ? Z.onlineGame.note : "Endstand nach " + Z.runden + " Fragen.";
    p.appendChild(note);
    const liste = document.createElement("ol"); liste.className = "rangliste";
    [...Z.spieler].sort((a, b) => b.punkte - a.punkte).forEach((s, i) => {
      const li = document.createElement("li");
      li.className = "rang" + (Z.sieger.indexOf(s.id) >= 0 ? " erster" : "");
      const platz = document.createElement("span"); platz.className = "platz"; platz.textContent = "#" + (i + 1);
      const name = document.createElement("span"); name.className = "name"; name.textContent = s.name;
      if (s.id === ichId()) { const du = document.createElement("span"); du.className = "du"; du.textContent = "du"; name.appendChild(du); }
      const punkte = document.createElement("span"); punkte.className = "punkte"; punkte.textContent = s.punkte + " Punkte";
      li.append(platz, name, punkte); liste.appendChild(li);
    });
    p.appendChild(liste);
    const box = document.createElement("div"); box.className = "knoepfe"; box.style.marginTop = "12px";
    if (Z.online) {
      if (Z.onlineGame && Z.onlineGame.hostId === ichId()) box.appendChild(knopf("Neue Show", "haupt", () => { Klang.spiele("minensuche-neustart", 200); sende("neu", {}); }));
    } else {
      box.appendChild(knopf("Noch eine Show", "haupt", neuePartie));
      box.appendChild(knopf("Zum Start", "", zeigeStartSeite));
    }
    p.appendChild(box);
    elMitte.appendChild(p);
  }
  function zeichneSpiel() {
    if (Z.startbildschirm) return;
    elStart.hidden = true;
    elSpiel.hidden = false;
    elKnoepfe.innerHTML = "";
    elMitte.innerHTML = "";
    elFrageKarte.hidden = false;
    elAntworten.hidden = false;
    $("pauseKnopf").hidden = Z.online || !Z.laeuft;
    zeichneKopf();
    zeichneHost();
    zeichneSpieler();

    if (Z.status === "warten") {
      elFrageKarte.hidden = true; elAntworten.hidden = true;
      elMitte.innerHTML = "";
      const p = panel();
      const h = document.createElement("h2"); h.textContent = "Die Bühne wartet";
      const t = document.createElement("p"); t.textContent = "Der Connector öffnet gerade die Show. Sobald der Raum bereit ist, erscheint die erste Frage.";
      p.append(h, t); elMitte.appendChild(p);
      elNotiz.textContent = "Verbunden mit dem Spielraum.";
      return;
    }
    if (Z.status === "invited") {
      zeichneLobby();
      elNotiz.textContent = "Der Gastgeber startet die Show.";
      return;
    }
    if (Z.status === "ende") {
      zeichneEnde();
      elNotiz.textContent = Z.onlineGame && Z.onlineGame.note ? Z.onlineGame.note : "";
      return;
    }
    if (!Z.frage) {
      elFrageKarte.hidden = true; elAntworten.hidden = true;
      const p = panel(); p.innerHTML = "<h2>Gleich geht’s los</h2><p>Die nächste Frage wird vorbereitet.</p>";
      elMitte.appendChild(p); return;
    }
    elFrageKarte.hidden = false; elAntworten.hidden = false;
    elFrage.textContent = Z.frage.frage || "";
    zeichneAntworten();
    if (Z.status === "aufloesung") {
      zeichneAufloesung();
      elKnoepfe.appendChild(knopf("Weiter", "haupt", weiter));
      elNotiz.textContent = "Weiter mit Enter oder dem Knopf.";
    } else {
      const meins = Z.spieler.find(p => p.id === ichId());
      const offen = Z.spieler.filter(p => p.antwort === null || p.antwort === undefined).length;
      elNotiz.textContent = meins && meins.antwort !== null && meins.antwort !== undefined
        ? "Deine Antwort steht – " + (offen ? offen + " noch offen." : "alle haben geantwortet.")
        : (Z.modus === "tempo" ? "Schnell sein lohnt: die erste richtige Antwort zählt am meisten." : "Nur richtig oder falsch – Tempo zählt hier nicht.");
    }
    zeichneZeit();
  }

  /* --------------------------------------------------------------- Pause */
  function pause() {
    if (!Z.laeuft) return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (Z.online) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (Z.pausiert) return { ok: true, pausiert: true };
    Z.pausiert = true;
    Z.pauseRest = Math.max(0, Z.restBis - Date.now());
    stoppeAlles();
    $("pauseWerte").innerHTML = "";
    [["Modus", MODUS_TEXT[Z.modus]], ["Frage", (Z.runde || 0) + " / " + Z.runden], ["Deine Punkte", Z.spieler.find(p => p.id === "du") ? Z.spieler.find(p => p.id === "du").punkte : 0], ["Schwierigkeit", STUFEN_TEXT[Z.stufe]]].forEach(([was, wert]) => {
      const li = document.createElement("li"); const b = document.createElement("b"); b.textContent = String(wert); const s = document.createElement("small"); s.textContent = was; li.append(b, s); $("pauseWerte").appendChild(li);
    });
    elPause.hidden = false;
    sende("pausiert", { tick: Z.tick });
    zeichneSpiel();
    return { ok: true, pausiert: true };
  }
  function resume() {
    if (!Z.laeuft) return { ok: false, fehler: "spiel-laeuft-nicht" };
    if (Z.online) return { ok: false, fehler: "aktion-nicht-erlaubt" };
    if (!Z.pausiert) return { ok: true, pausiert: false };
    Z.pausiert = false;
    elPause.hidden = true;
    Z.restBis = Date.now() + Math.max(0, Z.pauseRest);
    Z.restMs = Z.pauseRest;
    if (Z.status === "spiel") {
      planBotsNachPause();
      tickStarten();
    } else if (Z.status === "aufloesung") {
      tickStarten();
      autoTimer = setTimeout(() => weiter(), Math.max(300, Z.pauseRest));
    }
    sende("weiter", { tick: Z.tick });
    zeichneSpiel();
    return { ok: true, pausiert: false };
  }
  function planBotsNachPause() {
    botTimers.forEach(t => clearTimeout(t)); botTimers = [];
    Z.botPlan.forEach(plan => {
      if (plan.p.antwort !== null && plan.p.antwort !== undefined) return;
      const rest = Math.max(250, plan.zeit - Date.now());
      botTimers.push(setTimeout(() => botAntwort(plan), rest));
    });
  }
  function regelnZeigen() { elRegeln.hidden = false; }
  function regelnZu() { elRegeln.hidden = true; }
  function schliesseOberflaechen() {
    if (!elRegeln.hidden) { regelnZu(); return true; }
    if (!elPause.hidden) { resume(); return true; }
    return false;
  }

  /* ---------------------------------------------------------------- Events */
  function startVorbereiten() {
    document.querySelectorAll("[data-modus]").forEach(b => {
      b.addEventListener("click", () => {
        Z.modus = b.dataset.modus; setzeStartWerte();
      });
    });
    document.querySelectorAll("[data-stil-wahl]").forEach(b => {
      b.addEventListener("click", () => {
        if (Z.art === "online") return;
        setzeStil(b.dataset.stilWahl, true);
        zeichneStart();
      });
    });
    document.querySelectorAll("[data-art]").forEach(b => {
      b.addEventListener("click", () => {
        const art = b.dataset.art;
        if (art === "online" && !(Z.onlineKontext || Z.online)) return;
        Z.art = art;
        if (art === "online") {
          Z.lokalSolo = false;
          Z.online = true;
          Z.startbildschirm = true;
          Z.status = "warten";
          elStart.hidden = false;
          elSpiel.hidden = true;
          if (Z.onlineGame) uebernimmStand(Z.onlineGame);
        } else {
          // Im Connector unterdrückt Solo alle Online-Ereignisse, bis der
          // Spieler wieder ausdrücklich Online wählt.
          Z.lokalSolo = Z.onlineKontext || Z.online;
        }
        zeichneStart();
      });
    });
    $("botenWahl").addEventListener("change", () => { Z.boten = Number($("botenWahl").value) || 0; setzeStartWerte(); });
    $("stufeWahl").addEventListener("change", () => { Z.stufe = $("stufeWahl").value; setzeStartWerte(); });
    $("kategorieWahl").addEventListener("change", () => { Z.kategorie = $("kategorieWahl").value; setzeStartWerte(); });
    $("rundenWahl").addEventListener("change", () => { Z.runden = Number($("rundenWahl").value) || 5; setzeStartWerte(); });
    $("startKnopf").addEventListener("click", () => {
      if (Z.art === "online") {
        if (Z.onlineGame) {
          sende("beitreten");
          elStartHinweis.textContent = "Beitritt gesendet – der Gastgeber startet im Connector.";
        } else {
          sende("create", { modus: Z.modus, runden: Z.runden, kat: Z.kategorie });
          elStartHinweis.textContent = "Show wird eröffnet …";
        }
        return;
      }
      const r = start();
      if (!r.ok) elStartHinweis.textContent = r.hinweis || "Die Show konnte nicht starten.";
    });
    $("regelnKnopf").addEventListener("click", regelnZeigen);
    $("regelnZu").addEventListener("click", regelnZu);
    $("pauseKnopf").addEventListener("click", pause);
    $("weiterSpielen").addEventListener("click", resume);
    $("pauseNeu").addEventListener("click", () => { elPause.hidden = true; Z.pausiert = false; neuePartie(); });
    $("pauseStart").addEventListener("click", () => { elPause.hidden = true; Z.pausiert = false; zeigeStartSeite(); });
    if (window.TGSpiel) TGSpiel.vollbild.knopf($("vollbild"), { textAn: "Vollbild beenden", textAus: "Vollbild" });
    document.addEventListener("keydown", ev => {
      if (ev.key === "Escape") {
        if (window.TGSpiel && TGSpiel.vollbild.ist()) return;
        if (schliesseOberflaechen()) { ev.preventDefault(); return; }
      }
      if (elRegeln.hidden === false || elPause.hidden === false) return;
      const ziel = ev.target;
      if (ziel && ziel.closest && ziel.closest("button,select,input,textarea,a[href],[contenteditable]")) return;
      if (ev.key === "p" || ev.key === "P") {
        if (!Z.online && Z.laeuft) { ev.preventDefault(); if (Z.pausiert) resume(); else pause(); }
        return;
      }
      if (Z.status === "spiel") {
        const k = ev.key.toLowerCase();
        const wahl = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 }[k];
        if (wahl !== undefined) { ev.preventDefault(); antwort(wahl); }
      } else if (Z.status === "aufloesung" && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault(); weiter();
      }
    });
    window.addEventListener("tg-stil", ev => {
      if (!Z.stilExtern && Z.startbildschirm) setzeStil(ev.detail, false);
    });
  }

  function katalogInAuswahl() {
    const ziel = $("kategorieWahl");
    KATALOG.kategorien.forEach(k => {
      const o = document.createElement("option"); o.value = k.id; o.textContent = k.name; ziel.appendChild(o);
    });
  }

  /* --------------------------------------------------------------- API */
  function zustandsKopie() {
    return kopie({
      laeuft: Z.laeuft, pausiert: Z.pausiert, tick: Z.tick,
      richtung: Z.richtung, level: 1, punkte: Z.punkte, extras: [],
      startbildschirm: Z.startbildschirm, art: Z.art, lokalSolo: Z.lokalSolo,
      modus: Z.modus, modusName: MODUS_TEXT[Z.modus],
      stufe: Z.stufe, boten: Z.boten, kategorie: Z.kategorie, runden: Z.runden,
      runde: Z.runde, stil: Z.stil, stilWahl: !Z.stilExtern && !Z.online,
      status: Z.status, frage: Z.frage, loesung: Z.loesung, spieler: Z.spieler,
      sieger: Z.sieger, restMs: Z.restMs, online: Z.online,
      beendet: Z.beendet || Z.status === "ende",
      moderator: Z.onlineGame && Z.onlineGame.moderator || null
    });
  }
  function einstellungsKopie() {
    return kopie({
      version: "2.0.0", modi: MODI.slice(), modus: Z.modus, stufen: STUFEN.slice(),
      stufe: Z.stufe, boten: Z.boten, botenWahl: [0, 1, 2, 3],
      runden: Z.runden, rundenWahl: [5, 10, 15], kategorie: Z.kategorie,
      kategorien: KATALOG.kategorien.map(k => ({ id: k.id, name: k.name })),
      stile: STILE.slice(), stil: Z.stil, stilWahl: Z.art !== "online",
      arten: ["solo", "online"], art: Z.art,
      online: Z.online, onlineKontext: Z.onlineKontext
    });
  }
  function wannBereit() { return bereit ? Promise.resolve({ ok: true, version: "2.0.0" }) : readyPromise; }

  function aktion(name, daten) {
    if (daten === undefined || daten === null) daten = {};
    if (typeof daten !== "object" || Array.isArray(daten)) return { ok: false, fehler: "daten-muessen-objekt-sein" };
    const n = String(name || "").toLowerCase();
    if (n === "antwort") return antwort(daten.wahl);
    if (n === "weiter") return weiter();
    if (n === "pause") return pause();
    if (n === "resume" || n === "fortsetzen") return resume();
    if (n === "neu") return neuePartie();
    if (n === "start") {
      if (Z.laeuft) return { ok: false, fehler: "spiel-laeuft" };
      return start(daten);
    }
    if (n === "regeln") { regelnZeigen(); return { ok: true }; }
    if (n === "stand") {
      if (!Z.online && !Z.onlineKontext) return { ok: false, fehler: "aktion-nicht-erlaubt" };
      uebernimmStand(daten);
      return { ok: true };
    }
    return { ok: false, fehler: "unbekannte-aktion" };
  }

  function startbildschirm() {
    if (Z.online) return { ok: true, ignoriert: true };
    zeigeStartSeite();
    return { ok: true };
  }
  function stop() {
    if (Z.online) return { ok: true, ignoriert: true };
    zeigeStartSeite();
    return { ok: true };
  }

  /* ---------------------------------------------------------------- Start */
  katalogInAuswahl();
  Z.stil = gespeicherterStil();
  setzeStil(Z.stil, false);
  startVorbereiten();
  zeichneStart();
  // Alle Fragen werden erst beim Start geprüft; der Katalog bleibt die Quelle.
  bereit = true;
  const api = Object.freeze({
    version: "2.0.0", bereit: true, whenReady: wannBereit,
    start, einstellungen: einstellungsKopie, zustand: zustandsKopie,
    startbildschirm, stop, pause, resume, aktion
  });
  window.Scherzshow = api;
  resolveReady({ ok: true, version: "2.0.0" });
  try { window.dispatchEvent(new CustomEvent("scherzshow:bereit", { detail: { version: "2.0.0" } })); } catch (e) {}
})();
