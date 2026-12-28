/* ===========================================================================
   GECKO VOLLEY – Mechanik, Grafik, Bot, Touch und Schnittstelle 2.0
   ---------------------------------------------------------------------------
   Eigenständige Umsetzung. Keine fremden Grafiken, Sounds oder Dateien.
   Das Spiel kennt keinen Raum und ruft kein /api/ auf. Online kommt der
   Serverstand über aktion("stand"); Absichten gehen als geckovolley:*
   Ereignisse an den Connector.

   Aktionen:
     richtung {spieler?, x:-1|0|1}   Laufen (ein gehaltener Zustand)
     sprung   {spieler?}             Sprungflanke; löst den eigenen Aufschlag
     aufschlag                        Aufschlag vorzeitig lösen (lokal)
     stand    {spiel, hinweis}       Online-Serverstand übernehmen
     pause / weiter / neu / start
   ========================================================================= */
(function () {
  "use strict";

  const API_VERSION = "2.0.0";
  const W = 1000, H = 600, FLOOR = 540, NET_X = 500, NET_TOP = 330;
  const WALL_L = 20, WALL_R = 980, CEIL = 20;
  const PRX = 44, PRY = 54, BALL_R = 19, PLAYER_Y = FLOOR - PRY;
  // Runde Trefferfläche der Blobs: Kreis um den sichtbaren Körper.
  const BLOB_R = 46, BLOB_CY = -2;
  const SPEED = 360, JUMP = -760, GRAV = 1900;
  const ACCEL = 4200, DECEL = 5600, JUMP_BUFFER = 0.12, COYOTE = 0.09;
  const BALL_G = 1050, BALL_MAX = 1500, SERVE_TIME = 1.0, HIT_COOLDOWN = 0.18;
  /* Trefferimpulse: moderat angehobener Vorwärts- und Aufwärtsanteil,
     etwas mehr Sprungschwung und ein Energieboden gegen wiederholte Treffer. */
  const HIT_VOR = 400, HIT_VOR_LAUF = 0.21;
  const HIT_AUF = 265, HIT_AUF_HOEHE = 138;
  const HIT_SPRUNG_AUF = 64, HIT_SPRUNG_VOR = 10;
  const MODI = ["computer", "lokal", "online"];
  const STUFEN = ["leicht", "normal", "schwer"];
  const ZIELE = [10, 15, 21];
  const STEUERUNGEN = ["links-wasd", "links-pfeile"];
  const STILE = ["normal", "maedchen", "buben"];
  const SPEICHER = "gecko-volley-einstellungen";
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
  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName("") : "";
  let botName = botNamenZiehen(1, [MENSCH_NAME || "Du"])[0] || "Gegner";

  const $ = (id) => document.getElementById(id);
  const feld = $("feld");
  const ctx = feld ? feld.getContext("2d") : null;
  const buehne = $("buehne");
  const vorschau = $("vorschau");
  const vctx = vorschau ? vorschau.getContext("2d") : null;
  const startBildschirm = $("startBildschirm");
  const onlineLobby = $("onlineLobby");
  const blatt = $("blatt");

  let stil = "normal";
  let stilVorgabe = false;
  let modus = "computer";
  let stufe = "normal";
  let ziel = 15;
  let steuerung = "links-wasd";
  let tonAn = true;
  let startbildschirm = true;
  let G = null;
  let onlineView = null;
  let onlineDu = -1;
  let onlineSeen = 0;
  let onlineRender = null;
  let onlineEndGemeldet = false;
  let onlineSignatur = "";
  let letzteZeit = 0;
  let accumulator = 0;
  let raf = 0;
  let audio = null;
  let eigeneRichtung = 0;
  let touchDir = [0, 0];
  let blinkUhr = 0;
  let hudSignatur = "";
  let hudPunkte = [0, 0];

  const STILBILDER = {
    normal: {
      sky1: "#2f8065", sky2: "#0b3227", sky3: "#071b15",
      wall: "#16513f", wall2: "#0a2a20", sand1: "#e2b76a", sand2: "#a67137",
      sand3: "#744721", line: "#f7e8bd", line2: "#d8b86e",
      net: "#f4dfaa", net2: "#b98d45", post: "#d8b36c",
      ball1: "#fff8e1", ball2: "#e2b35d", ball3: "#8c5d2d",
      left: { body: "#84d17a", body2: "#4e9f57", belly: "#e1f5ac", crest: "#f1d47c", eye: "#0b241d", cheek: "#e58a72", foot: "#c99d5b" },
      right: { body: "#e6ba5d", body2: "#b47c2e", belly: "#fff1bc", crest: "#f4e2a0", eye: "#24180b", cheek: "#dc7c63", foot: "#c18a45" },
      particle: "#f8e7a4", shadow: "#07130f", accent: "#e8cd8e",
      crowd: ["#37745e", "#1e5747", "#8b623a", "#c39a58", "#4e8d70"]
    },
    maedchen: {
      sky1: "#ffd6e9", sky2: "#efa9d0", sky3: "#b65b94",
      wall: "#f4b6d5", wall2: "#df8dbb", sand1: "#ffe7d2", sand2: "#f3bd9b",
      sand3: "#d58e7c", line: "#ffffff", line2: "#e276a8",
      net: "#fff2fa", net2: "#d75892", post: "#c95a92",
      ball1: "#fff7fb", ball2: "#ef8dba", ball3: "#a54679",
      left: { body: "#ff9ec7", body2: "#d95792", belly: "#ffe6f2", crest: "#b875ff", eye: "#52122f", cheek: "#ff6e9e", foot: "#c46a9a" },
      right: { body: "#bc91ef", body2: "#8755bd", belly: "#f1dfff", crest: "#ff8fbd", eye: "#35124f", cheek: "#ef78a8", foot: "#9d68c9" },
      particle: "#fff0f7", shadow: "#6b1e4a", accent: "#d94b8b",
      crowd: ["#fff0f7", "#f7b6d4", "#d36b9e", "#b78be0", "#ffd3e5"]
    },
    buben: {
      sky1: "#2a0b10", sky2: "#0b1015", sky3: "#030508",
      wall: "#141b22", wall2: "#070b0f", sand1: "#3a3f45", sand2: "#20252b",
      sand3: "#10151a", line: "#c9d2da", line2: "#8a1720",
      net: "#d8e0e6", net2: "#8d1720", post: "#828c95",
      ball1: "#f3f0e8", ball2: "#c7ced5", ball3: "#8d1720",
      left: { body: "#cdd5db", body2: "#727f89", belly: "#f1f4f5", crest: "#d7ff4a", eye: "#080c0f", cheek: "#c95a58", foot: "#8a949c" },
      right: { body: "#d9323d", body2: "#7e1017", belly: "#ffd0c3", crest: "#c7ced5", eye: "#080608", cheek: "#ff6a5e", foot: "#7d161c" },
      particle: "#d7ff4a", shadow: "#000000", accent: "#e13a43",
      crowd: ["#30363d", "#191f25", "#7d1017", "#8e979f", "#272e35"]
    }
  };

  /* ---------------------------------------------------------------- Helfer */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }
  function roundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }
  function emit(was, detail) {
    try { window.dispatchEvent(new CustomEvent("geckovolley:" + was, { detail: detail || {} })); } catch (e) {}
  }
  function fehler(code, extra) {
    return Object.assign({ ok: false, fehler: code }, extra || {});
  }
  function istObjekt(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function stilAusTG() {
    try {
      if (window.TGStil && typeof TGStil.lokal === "function") {
        const s = TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
        if (STILE.indexOf(s) >= 0) return s;
      }
      if (window.TGStil && typeof TGStil.hole === "function") {
        const s = TGStil.hole();
        if (s === "klassisch") return "normal";
        if (STILE.indexOf(s) >= 0) return s;
      }
    } catch (e) {}
    try {
      const s = localStorage.getItem("tg-stil");
      if (s === "klassisch") return "normal";
      if (STILE.indexOf(s) >= 0) return s;
    } catch (e) {}
    return "normal";
  }
  function stilSetzen(s, extern) {
    s = s === "klassisch" ? "normal" : s;
    if (STILE.indexOf(s) < 0) return false;
    stil = s;
    document.documentElement.dataset.stil = s;
    document.body.dataset.stil = s;
    if (extern) stilVorgabe = true;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", s === "maedchen" ? "#fff1f8" : s === "buben" ? "#1c0b10" : "#0b241d");
    return true;
  }

  function einstellungenLaden() {
    try {
      const d = JSON.parse(localStorage.getItem(SPEICHER) || "{}");
      if (MODI.indexOf(d.modus) >= 0) modus = d.modus;
      if (STUFEN.indexOf(d.stufe) >= 0) stufe = d.stufe;
      if (ZIELE.indexOf(Number(d.ziel)) >= 0) ziel = Number(d.ziel);
      if (STEUERUNGEN.indexOf(d.steuerung) >= 0) steuerung = d.steuerung;
      if (typeof d.ton === "boolean") tonAn = d.ton;
    } catch (e) {}
    if (modus === "online") modus = "computer";
  }
  function einstellungenSpeichern() {
    try {
      localStorage.setItem(SPEICHER, JSON.stringify({ modus, stufe, ziel, steuerung, ton: tonAn }));
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- Anfang */
  einstellungenLaden();
  stilSetzen(stilAusTG(), false);

  // Bildpunkte je Spielfeld-Pixel. Wird in passeFeld aus Anzeigebreite und
  // Gerätedichte gesetzt; der Startwert gilt nur bis zum ersten Anpassen.
  let feldSkal = 1;
  // Der statische Hintergrund (Himmel, Wand, Zuschauer, Sand, Netz, Banner)
  // ändert sich nicht. Er wird einmal gezeichnet und dann nur noch kopiert.
  let arenaBild = null;
  let arenaSchluessel = "";
  if (feld) {
    feld.width = W;
    feld.height = H;
  }
  if (vorschau) {
    vorschau.width = W;
    vorschau.height = H;
    if (vctx) vctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function passeFeld() {
    if (!feld || !buehne) return;
    if (window.TGSpiel && typeof TGSpiel.feldPassen === "function") {
      TGSpiel.feldPassen(feld, buehne, { verhaeltnis: W / H, rand: 4 });
    } else {
      const r = buehne.getBoundingClientRect();
      const b = Math.min(r.width - 4, (r.height - 4) * W / H);
      feld.style.width = Math.max(120, Math.round(b)) + "px";
      feld.style.height = Math.max(72, Math.round(b * H / W)) + "px";
    }
    // So viele Bildpunkte, wie das Gerät wirklich braucht: Anzeigebreite ×
    // Gerätedichte. Vorher stand hier fest 1000 × 600 × dpr. Auf einem
    // 390-px-Handy waren das 2000 × 1200 Punkte für rund 374 Anzeigepixel –
    // gut fünffach überabgetastet. Das Füllen kostete dort die meiste Zeit.
    const dichte = Math.min(3, window.devicePixelRatio || 1);
    const cssBreite = feld.clientWidth || W;
    const skal = Math.max(0.4, Math.min(2.5, (cssBreite * dichte) / W));
    const bw = Math.round(W * skal), bh = Math.round(H * skal);
    if (feld.width !== bw || feld.height !== bh) {
      feld.width = bw; feld.height = bh;
      arenaBild = null;
    }
    feldSkal = bw / W;
    if (ctx) ctx.setTransform(feldSkal, 0, 0, feldSkal, 0, 0);
  }

  /* ---------------------------------------------------------------- Start */
  function wahlAktualisieren() {
    const setze = (id, wert, attribut) => {
      const box = $(id);
      if (!box) return;
      box.querySelectorAll("button[data-" + attribut + "]").forEach((b) => {
        const aktiv = String(b.dataset[attribut]) === String(wert);
        b.setAttribute("aria-pressed", aktiv ? "true" : "false");
      });
    };
    setze("modusWahl", modus, "modus");
    setze("stufeWahl", stufe, "stufe");
    setze("zielWahl", ziel, "ziel");
    setze("steuerungWahl", steuerung, "steuerung");
    const kurz = { computer: "Computer", lokal: "Zwei Spieler", online: "Online" };
    $("modusKurz").textContent = kurz[modus] || "Computer";
    const stufeKurz = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };
    $("stufeKurz").textContent = stufeKurz[stufe] || "Normal";
    $("zielKurz").textContent = ziel + " Punkte";
    $("steuerungKurz").textContent = steuerung === "links-pfeile" ? "Pfeile links" : "WASD links";
    $("stufeBlock").hidden = modus !== "computer";
    const knopf = $("btnStarten");
    const hinweis = $("startHinweis");
    if (modus === "online") {
      knopf.textContent = "Zum Connector";
      hinweis.textContent = "Online spielst du über den TrashyGecko-Connector – Raum, Einladung und Wiederverbindung übernimmt er, das gewählte Spielziel geht mit.";
    } else if (modus === "lokal") {
      knopf.textContent = "Zu zweit starten";
      hinweis.textContent = "Beide Geckos an einem Gerät – links WASD oder Pfeile, rechts die andere Tastaturhälfte.";
    } else {
      knopf.textContent = "Gegen Computer starten";
      hinweis.textContent = "Der Computer liest den Ball und springt – Leicht, Normal oder Schwer.";
    }
    document.body.classList.toggle("ein-spieler", modus === "computer");
    document.body.classList.remove("online", "du-links", "du-rechts");
    passeFeld();
  }

  function zeigeStart() {
    tastenLoslassen(false);
    startbildschirm = true;
    G = null;
    onlineView = null;
    onlineDu = -1;
    onlineRender = null;
    onlineEndGemeldet = false;
    onlineSignatur = "";
    if (blatt) blatt.hidden = true;
    if (onlineLobby) onlineLobby.hidden = true;
    if (startBildschirm) startBildschirm.hidden = false;
    document.body.classList.add("zeigt-start");
    document.body.classList.remove("online", "du-links", "du-rechts", "ein-spieler");
    if (modus === "computer") document.body.classList.add("ein-spieler");
    wahlAktualisieren();
    eigeneRichtung = 0;
    touchDir = [0, 0];
    passeFeld();
  }

  function neuerSpieler(seite, name) {
    return {
      seite, name, x: seite === 0 ? 260 : 740, y: PLAYER_Y,
      vx: 0, vy: 0, dir: 0, onGround: true, jumpQueued: false,
      jumpBuffer: 0, coyote: COYOTE, runPhase: Math.random() * 6.28,
      squash: 1, stretch: 1, hitT: 0, face: "idle", blink: Math.random() * 2.4,
      speed: SPEED, aiZiel: seite === 0 ? 260 : 740, aiTimer: 0,
      aiFehler: 0, aiSprung: 0, aiBereit: false
    };
  }

  function aufStartplatz(p, seite) {
    p.x = seite === 0 ? 260 : 740;
    p.y = PLAYER_Y;
    p.vx = 0; p.vy = 0; p.dir = 0;
    p.onGround = true; p.jumpQueued = false; p.jumpBuffer = 0; p.coyote = COYOTE;
    p.aiBereit = false;
    p.squash = 1; p.stretch = 1; p.face = "idle"; p.hitT = 0;
  }

  function neuesSpiel(m, s, z) {
    const g = {
      modus: m, stufe: s, ziel: z, steuerung,
      laeuft: false, paused: false, status: "start", startbildschirm: false,
      online: false, onlineId: "", onlineDu: -1,
      players: [neuerSpieler(0, MENSCH_NAME || "Du"), neuerSpieler(1, m === "lokal" ? "Spieler 2" : botName)],
      ball: { x: 260, y: 414, vx: 0, vy: 0, rotation: 0, trail: [] },
      punkte: [0, 0], aufschlag: 0, aufschlagWartet: false, beruehrungen: [0, 0], rallye: 0, runde: 1,
      tick: 0, aufschlaege: 0, serveTimer: SERVE_TIME, pointTimer: 0, punktWer: 0, punktGrund: "",
      message: "", winner: -1, endeGemeldet: false, lastHit: -1,
      effects: [], shake: 0, flash: 0, aiSeed: Math.random() * 10,
      seitAufschlag: 0, ballHit: 0, netzT: 0, statusVorPause: "play"
    };
    return g;
  }

  function starteLokal(m, s, z) {
    tastenLoslassen(false);
    startbildschirm = false;
    if (startBildschirm) startBildschirm.hidden = true;
    if (blatt) blatt.hidden = true;
    if (onlineLobby) onlineLobby.hidden = true;
    G = neuesSpiel(m, s, z);
    G.laeuft = true;
    G.status = "serve";
    G.serveTimer = SERVE_TIME;
    // Der Mensch schlägt erst auf, wenn er springt (siehe lokalSchritt).
    G.aufschlagWartet = aufschlagVonMensch(0);
    G.startbildschirm = false;
    G.endeGemeldet = false;
    if (m === "computer") botName = botNamenZiehen(1, [MENSCH_NAME || "Du"])[0] || "Gegner";
    G.players[0].name = m === "lokal" ? (MENSCH_NAME || "Spieler 1") : (MENSCH_NAME || "Du");
    G.players[1].name = m === "lokal" ? "Spieler 2" : botName;
    dokumentFokusLoesen();
    hudSignatur = ""; hudPunkte = [0, 0];
    document.body.classList.remove("zeigt-start", "online", "du-links", "du-rechts");
    document.body.classList.toggle("ein-spieler", m === "computer");
    eigeneRichtung = 0;
    touchDir = [0, 0];
    accumulator = 0;
    letzteZeit = 0;
    passeFeld();
    aktualisiereHud();
    emit("start", { modus: m, stufe: s, ziel: z });
  }

  function starteOnline() {
    tastenLoslassen(false);
    startbildschirm = false;
    if (startBildschirm) startBildschirm.hidden = true;
    if (blatt) blatt.hidden = true;
    G = neuesSpiel("online", stufe, ziel);
    G.online = true;
    G.laeuft = false;
    G.status = "online";
    G.startbildschirm = false;
    G.players[0].name = MENSCH_NAME || "Du";
    G.players[1].name = "Gegner";
    onlineView = null;
    onlineDu = -1;
    onlineRender = null;
    onlineEndGemeldet = false;
    onlineSignatur = "";
    dokumentFokusLoesen();
    hudSignatur = ""; hudPunkte = [0, 0];
    document.body.classList.remove("zeigt-start", "ein-spieler", "du-links", "du-rechts");
    document.body.classList.add("online");
    eigeneRichtung = 0;
    touchDir = [0, 0];
    zeigeOnlineLobby(null, "");
    aktualisiereHud();
    passeFeld();
    emit("start", { modus: "online" });
  }

  /* ---------------------------------------------------------------- Score */
  function dokumentFokusLoesen() {
    try {
      const a = document.activeElement;
      if (a && a !== document.body && typeof a.blur === "function") a.blur();
    } catch (e) {}
  }
  function punkteBump(el) {
    if (!el) return;
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
    setTimeout(() => el.classList.remove("bump"), 420);
  }
  function aktualisiereHud() {
    if (!G) return;
    let links = "Du", rechts = botName;
    let punkte = [0, 0];
    let auf = 0;
    let aufschlag = false;
    if (G.online && onlineView) {
      const sp = Array.isArray(onlineView.spieler) ? onlineView.spieler : [];
      links = sp[0] ? sp[0].name : "Spieler 1";
      rechts = sp[1] ? sp[1].name : "Spieler 2";
      punkte = Array.isArray(onlineView.punkte) ? onlineView.punkte : [0, 0];
      auf = Number(onlineView.aufschlag) || 0;
      aufschlag = onlineView.status === "spiel" && Number(onlineView.pause) > 0;
    } else {
      links = G.players[0].name;
      rechts = G.players[1].name;
      punkte = G.punkte;
      auf = G.aufschlag;
      aufschlag = G.status === "serve";
    }
    const sign = [links, rechts, punkte[0], punkte[1], auf, aufschlag, G.status, G.rallye, G.paused, G.online, onlineDu, G.ziel, G.laeuft].join("|");
    if (sign === hudSignatur) return;
    hudSignatur = sign;
    const pl = $("punkteLinks"), pr = $("punkteRechts");
    if (pl) pl.textContent = String(punkte[0] || 0);
    if (pr) pr.textContent = String(punkte[1] || 0);
    if (punkte[0] !== hudPunkte[0]) punkteBump(pl);
    if (punkte[1] !== hudPunkte[1]) punkteBump(pr);
    hudPunkte = [punkte[0] || 0, punkte[1] || 0];
    if ($("nameLinks")) $("nameLinks").textContent = links;
    if ($("nameRechts")) $("nameRechts").textContent = rechts;
    if ($("rolleLinks")) $("rolleLinks").textContent = (G.online && onlineDu === 0) ? "DU" : "links";
    if ($("rolleRechts")) $("rolleRechts").textContent = (G.online && onlineDu === 1) ? "DU" : "rechts";
    if ($("standText")) $("standText").textContent = (punkte[0] || 0) + " : " + (punkte[1] || 0);
    if ($("zielText")) $("zielText").textContent = "Ziel " + (G.ziel || ziel) + " · 2 Vorsprung";
    const at = $("aufschlagText");
    if (at) {
      at.classList.toggle("links", auf === 0);
      at.classList.toggle("rechts", auf === 1);
      $("aufschlagWort").textContent = aufschlag ? "Aufschlag " + (auf === 0 ? "links" : "rechts") : "Rallye " + (G.rallye || 0);
    }
    const p = $("btnPause");
    if (p) {
      p.hidden = G.online;
      p.disabled = G.online || !G.laeuft || G.paused;
      const sym = p.querySelector(".symbol");
      if (sym) sym.textContent = G.paused ? "▶" : "Ⅱ";
      const txt = p.querySelector(".txt");
      if (txt) txt.textContent = G.paused ? "Weiter" : "Pause";
    }
  }

  /* ---------------------------------------------------------------- Blatt */
  function blattZeigen(titel, text, werte, knoepfe) {
    if (!blatt) return;
    blatt.hidden = false;
    $("blattTitel").textContent = titel;
    $("blattText").textContent = text || "";
    const w = $("blattWerte");
    w.textContent = "";
    (werte || []).forEach((e) => {
      const li = document.createElement("li");
      const a = document.createElement("span"); a.className = "was"; a.textContent = e.was || "";
      const b = document.createElement("span"); b.className = "wert"; b.textContent = e.wert == null ? "" : String(e.wert);
      li.append(a, b); w.appendChild(li);
    });
    const box = $("blattKnoepfe");
    box.textContent = "";
    (knoepfe || []).forEach((k) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "blatt-knopf" + (k.haupt ? " haupt" : ""); b.textContent = k.text;
      b.addEventListener("click", k.aktion);
      box.appendChild(b);
    });
  }
  function blattZu() { if (blatt) blatt.hidden = true; }

  function pauseSpiel() {
    if (G && G.online) return fehler("aktion-nicht-erlaubt");
    if (!G || G.startbildschirm || !G.laeuft || G.status === "end") return fehler("spiel-laeuft-nicht");
    if (G.paused) return { ok: true, pausiert: true };
    G.paused = true;
    G.statusVorPause = G.status;
    tastenLoslassen();
    emit("pausiert", { tick: G.tick });
    blattZeigen("Pause", "Der Ball steht. Dein Gecko wartet.", [
      { was: "Stand", wert: G.punkte[0] + " : " + G.punkte[1] },
      { was: "Rallye", wert: G.rallye }
    ], [
      { text: "Weiter", haupt: true, aktion: () => weiterSpiel() },
      { text: "Neustart", aktion: () => starteLokal(G.modus, G.stufe, G.ziel) },
      { text: "Startseite", aktion: () => zeigeStart() }
    ]);
    aktualisiereHud();
    return { ok: true, pausiert: true };
  }
  function weiterSpiel() {
    if (G && G.online) return fehler("aktion-nicht-erlaubt");
    if (!G || G.startbildschirm || G.status === "end") return fehler("spiel-laeuft-nicht");
    if (!G.paused) return { ok: true, pausiert: false };
    G.paused = false;
    tastenLoslassen();
    blattZu();
    emit("weiter", { tick: G.tick });
    aktualisiereHud();
    return { ok: true, pausiert: false };
  }

  /* ---------------------------------------------------------------- Punkt */
  function endStandText(wer) {
    return (wer === 0 ? G.players[0].name : G.players[1].name) + " gewinnt " +
      G.punkte[0] + " : " + G.punkte[1] + ".";
  }
  function siegPruefen(wer) {
    return G.punkte[wer] >= G.ziel && G.punkte[wer] - G.punkte[1 - wer] >= 2;
  }
  function endeLokal(wer, grund) {
    if (!G) return;
    tastenLoslassen();
    G.status = "end";
    G.laeuft = false;
    G.paused = false;
    G.winner = wer;
    G.serveTimer = 0;
    G.message = endStandText(wer);
    if (G.online) return;
    if (!G.endeGemeldet) {
      G.endeGemeldet = true;
      let g = "gewonnen";
      if (G.modus === "computer" && wer === 1) g = "verloren";
      emit("ende", {
        grund: g, punkte: G.punkte[wer], punkteLinks: G.punkte[0], punkteRechts: G.punkte[1],
        sieger: G.players[wer].name, level: 1, levelAnzahl: 1, tick: G.tick, modus: G.modus
      });
    }
    const titel = G.modus === "computer" ? (wer === 0 ? "Gewonnen!" : "Verloren") : "Partie beendet";
    blattZeigen(titel, endStandText(wer), [
      { was: "Punkte", wert: G.punkte[0] + " : " + G.punkte[1] },
      { was: "Aufschläge", wert: G.aufschlaege },
      { was: "Ziel", wert: G.ziel },
      { was: "Rallyen", wert: G.rallye }
    ], [
      { text: "Nochmal", haupt: true, aktion: () => starteLokal(G.modus, G.stufe, G.ziel) },
      { text: "Startseite", aktion: () => zeigeStart() }
    ]);
    aktualisiereHud();
  }
  function punkt(wer, grund) {
    if (!G || G.status === "end") return;
    G.punkte[wer]++;
    G.tick++;
    G.punktWer = wer;
    G.punktGrund = grund || "";
    G.message = (wer === 0 ? "Punkt links" : "Punkt rechts");
    G.effects.push({ type: "flash", x: NET_X, y: 410, t: 0, d: 0.5, color: STILBILDER[stil].particle });
    if (G.ball) G.effects.push({ type: "burst", x: G.ball.x, y: G.ball.y, t: 0, d: 0.62, color: STILBILDER[stil].particle });
    G.shake = Math.max(G.shake, 5);
    ton("point");
    if (siegPruefen(wer)) {
      endeLokal(wer, grund);
      return;
    }
    G.status = "point";
    G.pointTimer = 1.05;
    G.serveTimer = 0;
    G.beruehrungen = [0, 0];
    G.rallye = 0;
    G.seitAufschlag = 0;
    G.lastHit = -1;
    if (G.ball) { G.ball.vx = 0; G.ball.vy = 0; G.ball.trail = []; }
  }
  // Nur der Bot schlägt von selbst auf. Im Modus "lokal" sind beide Seiten
  // Menschen, also warten beide auf die Sprungtaste.
  function aufschlagVonMensch(wer) {
    return !(G && G.modus === "computer" && wer === 1);
  }
  function serveStellen(wer) {
    if (!G) return;
    G.status = "serve";
    G.aufschlag = wer;
    G.serveTimer = SERVE_TIME;
    G.punktTimer = 0;
    G.beruehrungen = [0, 0];
    G.rallye = 0;
    G.seitAufschlag = 0;
    G.lastHit = -1;
    G.winner = -1;
    G.message = "";
    aufStartplatz(G.players[0], 0);
    aufStartplatz(G.players[1], 1);
    const p = G.players[wer];
    G.ball.x = p.x + (wer === 0 ? 45 : -45);
    G.ball.y = p.y - PRY - 18;
    G.ball.vx = 0; G.ball.vy = 0; G.ball.rotation = 0; G.ball.trail = [];
    G.netzT = 0;
    G.aufschlagWartet = aufschlagVonMensch(wer);
  }
  function aufschlagLoesen() {
    if (!G || G.status !== "serve") return false;
    const seite = G.aufschlag;
    G.ball.vx = seite === 0 ? 560 : -560;
    G.ball.vy = -520;
    G.status = "play";
    G.serveTimer = 0;
    G.aufschlagWartet = false;
    G.tick++;
    G.aufschlaege++;
    ton("serve");
    return true;
  }

  /* ---------------------------------------------------------------- Lokal */
  function seitlicheGrenzen(seite) {
    return seite === 0 ? [WALL_L + PRX, NET_X - PRX - 6] : [NET_X + PRX + 6, WALL_R - PRX];
  }
  function spielerSchritt(p, dt) {
    const [min, max] = seitlicheGrenzen(p.seite);
    const zielVX = (p.dir || 0) * (p.speed || SPEED);
    const rate = p.dir ? ACCEL : DECEL;
    p.vx += clamp(zielVX - p.vx, -rate * dt, rate * dt);
    if (!p.dir && Math.abs(p.vx) < 5) p.vx = 0;
    p.x = clamp(p.x + p.vx * dt, min, max);
    if ((p.x <= min && p.vx < 0) || (p.x >= max && p.vx > 0)) p.vx = 0;

    p.vy += GRAV * dt;
    p.y += p.vy * dt;
    if (p.y >= PLAYER_Y) {
      if (!p.onGround && p.vy > 200) {
        p.squash = 0.76;
        G.effects.push({ type: "dust", x: p.x - 12, y: PLAYER_Y + 2, t: 0, d: 0.34, color: STILBILDER[stil].line });
        G.effects.push({ type: "dust", x: p.x + 12, y: PLAYER_Y + 2, t: 0, d: 0.4, color: STILBILDER[stil].line });
      }
      p.y = PLAYER_Y; p.vy = 0; p.onGround = true;
    } else p.onGround = false;
    if (p.y < CEIL + PRY) { p.y = CEIL + PRY; if (p.vy < 0) p.vy = 0; }

    if (p.onGround) p.coyote = COYOTE;
    else p.coyote = Math.max(0, p.coyote - dt);
    if (p.jumpQueued) { p.jumpBuffer = JUMP_BUFFER; p.jumpQueued = false; }
    else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
    if (p.jumpBuffer > 0 && (p.onGround || p.coyote > 0)) {
      p.vy = JUMP;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.stretch = 1.08;
      p.squash = 1;
      ton("jump");
    }
    p.squash = lerp(p.squash, 1, dt * 10);
    p.stretch = lerp(p.stretch, p.onGround ? 1 : (p.vy < 0 ? 1.06 : 1.025), dt * 8);
    p.runPhase += Math.abs(p.vx) * dt * 0.065;
    p.hitT = Math.max(0, p.hitT - dt);
    if (p.hitT === 0 && p.face === "hit") p.face = "idle";
    p.blink -= dt;
    if (p.blink < -0.12) p.blink = 1.8 + Math.random() * 2.7;
  }
  function ballSpielerTreffer(p) {
    if (!G.ball || G.status !== "play") return false;
    if (p.seite === 0 && G.ball.x > NET_X) return false;
    if (p.seite === 1 && G.ball.x < NET_X) return false;
    if (G.ballHit > 0) return false;
    // Runder Körper: Kreis um den sichtbaren Blob-Mittelpunkt.
    const cx = p.x, cy = p.y + BLOB_CY;
    const kx = G.ball.x, ky = G.ball.y;
    let dx = kx - cx, dy = ky - cy;
    let d = Math.hypot(dx, dy);
    const grenze = BLOB_R + BALL_R;
    if (d > grenze) return false;
    if (G.beruehrungen[p.seite] >= 3) {
      punkt(1 - p.seite, "vierte Berührung");
      return true;
    }
    const richtung = p.seite === 0 ? 1 : -1;
    if (d < 0.001) { dx = richtung; dy = -1; d = Math.hypot(dx, dy); }
    const nx = dx / d, ny = dy / d;
    // Ball am Kontaktpunkt aus der Form setzen, nicht in sie hinein.
    G.ball.x = cx + nx * (grenze + 1);
    G.ball.y = cy + ny * (grenze + 1);
    if (p.seite === 0 && G.ball.x > NET_X - BALL_R - 2) G.ball.x = NET_X - BALL_R - 2;
    if (p.seite === 1 && G.ball.x < NET_X + BALL_R + 2) G.ball.x = NET_X + BALL_R + 2;
    G.ball.x = clamp(G.ball.x, WALL_L + BALL_R, WALL_R - BALL_R);
    G.ball.y = clamp(G.ball.y, CEIL + BALL_R, FLOOR - BALL_R);
    // Reflexion am Kreis: Einfallswinkel gleich Ausfallswinkel.
    const tempoVor = Math.hypot(G.ball.vx, G.ball.vy);
    const vn = G.ball.vx * nx + G.ball.vy * ny;
    let rvx = G.ball.vx - 2 * vn * nx;
    let rvy = G.ball.vy - 2 * vn * ny;
    // Vorwärtsanteil sichern, sonst fällt der Ball nach einem Kopftreffer
    // wieder auf die eigene Seite.
    const vor = rvx * richtung;
    const mindest = HIT_VOR + Math.abs(p.vx) * HIT_VOR_LAUF;
    if (vor < mindest) rvx += richtung * (mindest - vor);
    // Oben getroffen steigt der Ball steiler als seitlich getroffen.
    const hoehe = clamp((cy - ky) / grenze, 0, 1);
    rvy = Math.min(rvy, -HIT_AUF - HIT_AUF_HOEHE * hoehe);
    if (p.vy < 0) { rvy -= HIT_SPRUNG_AUF; rvx += richtung * HIT_SPRUNG_VOR; }
    // Wiederholte Treffer dürfen den Ball nicht abbremsen: Das Ausgangstempo
    // bleibt mindestens so hoch wie das Eintrefftempo. Die Richtung kommt
    // weiterhin aus Kontaktpunkt und Spielerbewegung.
    let tempo = Math.hypot(rvx, rvy);
    if (tempo > 0.001 && tempo < tempoVor) {
      const f = tempoVor / tempo;
      rvx *= f; rvy *= f;
      tempo = tempoVor;
    }
    if (tempo > BALL_MAX) { const f = BALL_MAX / tempo; rvx *= f; rvy *= f; }
    G.ball.vx = rvx; G.ball.vy = rvy;
    G.beruehrungen[p.seite]++;
    G.rallye++;
    G.tick++;
    G.lastHit = p.seite;
    G.seitAufschlag = 0;
    G.ballHit = HIT_COOLDOWN;
    p.hitT = 0.34;
    p.squash = 0.72;
    p.face = "hit";
    G.shake = Math.max(G.shake, 3.5);
    G.effects.push({ type: "ring", x: G.ball.x, y: G.ball.y, t: 0, d: 0.28, color: STILBILDER[stil].particle });
    G.effects.push({ type: "burst", x: G.ball.x, y: G.ball.y, t: 0, d: 0.3, color: STILBILDER[stil].line });
    ton("hit");
    return true;
  }
  function netzKollision() {
    if (!G.ball) return false;
    const links = NET_X - 6, rechts = NET_X + 6, r = BALL_R;
    const b = G.ball;
    if (b.x + r <= links || b.x - r >= rechts || b.y + r <= NET_TOP || b.y - r >= FLOOR) return false;
    // Kreis gegen das Netzrechteck: nur echte Berührung zählt, nicht die
    // breite Bounding-Box an den oberen Ecken.
    const cx = clamp(b.x, links, rechts), cy = clamp(b.y, NET_TOP, FLOOR);
    const dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy > r * r) return false;
    if (b.y < NET_TOP) {
      if (b.vy > 0) {
        b.y = NET_TOP - r;
        b.vy = -Math.abs(b.vy) * 0.72;
        netzEffekt(b.x);
      }
      return true;
    }
    if (b.x < NET_X) {
      b.x = links - r;
      if (b.vx > 0) { b.vx = -Math.abs(b.vx) * 0.72; netzEffekt(NET_X - 18); }
    } else {
      b.x = rechts + r;
      if (b.vx < 0) { b.vx = Math.abs(b.vx) * 0.72; netzEffekt(NET_X + 18); }
    }
    return true;
  }
  function netzEffekt(x) {
    if (!G || G.netzT > 0.12) return;
    G.netzT = 0.18;
    G.shake = Math.max(G.shake, 1.4);
    G.effects.push({ type: "ring", x: x, y: NET_TOP + 38, t: 0, d: 0.26, color: STILBILDER[stil].accent });
  }
  function ballSchritt(dt) {
    const b = G.ball;
    const altX = b.x;
    b.trail.push({ x: b.x, y: b.y, t: 0 });
    if (b.trail.length > 11) b.trail.shift();
    b.vx *= 0.9995;
    b.vy = b.vy * 0.9995 + BALL_G * dt;
    b.rotation = (b.rotation || 0) + (b.vx / BALL_R) * dt * 0.8;
    const tempo = Math.hypot(b.vx, b.vy);
    if (tempo > BALL_MAX) { b.vx *= BALL_MAX / tempo; b.vy *= BALL_MAX / tempo; }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x - BALL_R < WALL_L) { b.x = WALL_L + BALL_R; b.vx = Math.abs(b.vx) * 0.72; }
    if (b.x + BALL_R > WALL_R) { b.x = WALL_R - BALL_R; b.vx = -Math.abs(b.vx) * 0.72; }
    if (b.y - BALL_R < CEIL) { b.y = CEIL + BALL_R; b.vy = Math.abs(b.vy) * 0.72; }
    const netz = netzKollision();
    if (!netz && ((altX < NET_X && b.x >= NET_X) || (altX > NET_X && b.x <= NET_X))) {
      G.beruehrungen = [0, 0];
    }
    for (const p of G.players) if (ballSpielerTreffer(p)) return;
    if (G.status !== "play") return;
    if (b.y + BALL_R >= FLOOR) {
      b.y = FLOOR - BALL_R;
      punkt(b.x < NET_X ? 1 : 0, "Ball auf dem Boden");
      return;
    }
    G.seitAufschlag += dt;
    if (G.seitAufschlag > 12) {
      const wer = G.lastHit >= 0 ? 1 - G.lastHit : 1 - G.aufschlag;
      punkt(wer, "Ball zu lange in der Luft");
    }
  }

  const BOTEN = {
    leicht: { reaktion: 0.42, tempo: 0.68, fehler: 78, sprung: 0.45, sprungLead: 0.16, reichweite: 420, vorhersage: 0.55, pause: 0.30 },
    normal: { reaktion: 0.22, tempo: 0.86, fehler: 34, sprung: 0.78, sprungLead: 0.30, reichweite: 540, vorhersage: 0.82, pause: 0.12 },
    schwer: { reaktion: 0.10, tempo: 1.00, fehler: 12, sprung: 0.98, sprungLead: 0.46, reichweite: 650, vorhersage: 1.00, pause: 0.00 }
  };
  function botConfig() { return BOTEN[stufe] || BOTEN.normal; }
  function botZiel(p) {
    const cfg = botConfig();
    const b = G.ball;
    let x = 740;
    if (b) {
      const t = Math.max(0, (-b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * BALL_G * Math.max(0, FLOOR - b.y)))) / BALL_G);
      let landung = b.x + b.vx * t;
      if (landung < WALL_L + BALL_R) landung = 2 * (WALL_L + BALL_R) - landung;
      if (landung > WALL_R - BALL_R) landung = 2 * (WALL_R - BALL_R) - landung;
      if (b.x > NET_X - 70 && b.vx > -40) x = lerp(b.x, landung, cfg.vorhersage);
      else if (b.x > NET_X) x = b.x;
      x += p.aiFehler;
      x = clamp(x, NET_X + PRX + 12, WALL_R - PRX - 12);
      if (Math.abs(b.x - x) > cfg.reichweite) x = 740;
    }
    return x;
  }
  function botSteuern(dt) {
    if (!G || G.modus !== "computer") return;
    const p = G.players[1];
    const cfg = botConfig();
    p.speed = SPEED * cfg.tempo;
    if (G.paused || G.status !== "play") {
      p.dir = 0;
      p.jumpQueued = false;
      p.aiSprung = Math.max(0, p.aiSprung - dt);
      return;
    }
    p.aiTimer -= dt;
    p.aiSprung = Math.max(0, p.aiSprung - dt);
    // Ein kurzer Bereitschaftssprung, sobald der Aufschlag des Gegners läuft.
    // Er sieht lebendig aus und kostet keine Reaktionszeit, weil der Ball noch
    // auf der anderen Seite ist.
    if (G.status === "play" && G.rallye === 0 && !p.aiBereit && p.onGround && G.ball.x < NET_X - 60) {
      p.jumpQueued = true;
      p.aiSprung = 0.75;
      p.aiBereit = true;
    }
    if (p.aiTimer <= 0) {
      p.aiZiel = botZiel(p);
      p.aiTimer = cfg.reaktion * (0.82 + Math.random() * 0.36) + cfg.pause;
      const streuung = cfg.fehler * (Math.random() * 2 - 1);
      p.aiFehler = stufe === "leicht" && Math.random() < 0.16 ? streuung * 1.8 : streuung;
    }
    const dx = p.aiZiel - p.x;
    p.dir = Math.abs(dx) > 14 ? Math.sign(dx) : 0;
    const b = G.ball;
    if (!b || b.x < NET_X - 60) return;
    // Nur hohe Bälle springen. Ein Sprung unter einen flachen Ball lässt ihn
    // unter dem angehobenen Körper durchfallen – der häufigste Bot-Fehler.
    if (p.onGround && p.aiSprung <= 0 && Math.abs(b.x - p.x) < 165 && b.vy > 0) {
      // Nicht der aktuelle, sondern der Ball beim Ankommen zählt. Sonst springt
      // der Bot unter einen hohen Ball, der längst flach herunterkommt.
      const ankunft = Math.abs(b.x - p.x) / Math.max(Math.abs(b.vx), 120);
      const yAnkunft = b.y + b.vy * ankunft + 0.5 * BALL_G * ankunft * ankunft;
      const nah = 1 - clamp(Math.abs(b.x - p.x) / 165, 0, 1);
      if (ankunft < cfg.sprungLead && yAnkunft > p.y - 330 && yAnkunft < p.y - PRY - 8 &&
          Math.random() < cfg.sprung * (0.72 + 0.28 * nah)) {
        p.jumpQueued = true;
        p.aiSprung = 0.55;
      }
    }
  }

  function lokalSchritt(dt) {
    if (!G || G.paused) return;
    if (G.status === "end") return;
    G.ballHit = Math.max(0, G.ballHit - dt);
    G.netzT = Math.max(0, G.netzT - dt);
    if (G.modus === "computer") botSteuern(dt);
    for (const p of G.players) {
      if (G.modus === "computer" && p.seite === 1) continue;
      spielerSchritt(p, dt);
    }
    if (G.modus === "computer") spielerSchritt(G.players[1], dt);
    if (G.status === "serve") {
      const p = G.players[G.aufschlag];
      G.ball.x = p.x + (G.aufschlag === 0 ? 45 : -45);
      G.ball.y = p.y - PRY - 18;
      // Eigener Aufschlag: Der Ball bleibt an der Aufschlagposition, bis der
      // Mensch springt. Nur der Bot löst nach der Uhr aus.
      if (G.aufschlagWartet) { G.serveTimer = SERVE_TIME; return; }
      G.serveTimer -= dt;
      if (G.serveTimer <= 0) aufschlagLoesen();
      return;
    }
    if (G.status === "point") {
      G.pointTimer -= dt;
      if (G.pointTimer <= 0) serveStellen(G.punktWer);
      return;
    }
    if (G.status === "play") ballSchritt(dt);
  }

  /* ---------------------------------------------------------------- Online */
  function zeigeOnlineLobby(view, hinweis) {
    if (!onlineLobby || !G || !G.online) return;
    if (!view) {
      onlineLobby.hidden = false;
      $("lobbyText").textContent = hinweis || "Tisch wird verbunden …";
      $("lobbyListe").textContent = "";
      const box = $("lobbyKnoepfe"); box.textContent = "";
      const b = document.createElement("button");
      b.type = "button"; b.className = "lobby-knopf haupt"; b.textContent = "Tisch eröffnen";
      b.addEventListener("click", () => emit("create", { ziel: ziel }));
      box.appendChild(b);
      return;
    }
    if (view.status === "spiel" || view.status === "ende") { onlineLobby.hidden = true; return; }
    onlineLobby.hidden = false;
    const sp = Array.isArray(view.spieler) ? view.spieler : [];
    const du = Number.isInteger(view.du) ? view.du : -1;
    const zielHinweis = Number(view.ziel) ? " Ziel: " + Number(view.ziel) + " Punkte." : "";
    $("lobbyText").textContent = (du < 0
      ? "Ein Platz ist noch frei. Tritt bei, sobald der Tisch offen ist."
      : sp.length < 2
        ? "Warte auf den zweiten Spieler. Der Tisch ist offen."
        : "Der Gastgeber startet.") + zielHinweis;
    const liste = $("lobbyListe"); liste.textContent = "";
    sp.forEach((p, i) => {
      const li = document.createElement("li");
      li.className = i === du ? "ich" : "";
      const pu = document.createElement("span"); pu.className = "punkt";
      const na = document.createElement("span"); na.textContent = p.name + (p.id === view.hostId ? " · Gastgeber" : "");
      li.append(pu, na); liste.appendChild(li);
    });
    const box = $("lobbyKnoepfe"); box.textContent = "";
    if (du < 0) {
      if (sp.length < 2) {
        const b = document.createElement("button"); b.type = "button"; b.className = "lobby-knopf haupt"; b.textContent = "Mitspielen";
        b.addEventListener("click", () => emit("beitreten", {})); box.appendChild(b);
      }
    } else if (du === 0 && sp.length >= 2) {
      const s = document.createElement("button"); s.type = "button"; s.className = "lobby-knopf haupt"; s.textContent = "Partie starten";
      s.addEventListener("click", () => emit("start", {})); box.appendChild(s);
    }
  }

  function onlineAnnehmen(view, hinweis) {
    if (!G || !G.online) return;
    if (!view) {
      onlineView = null; onlineDu = -1; onlineRender = null;
      zeigeOnlineLobby(null, hinweis || "");
      aktualisiereHud();
      return;
    }
    const altId = onlineView && onlineView.id;
    const altStatus = G.status;
    const neuesSpiel = !onlineView || altId !== view.id;
    onlineView = view;
    onlineDu = Number.isInteger(view.du) ? view.du : -1;
    onlineSeen = performance.now();
    if (neuesSpiel) {
      onlineEndGemeldet = false;
      if (blatt) blatt.hidden = true;
    }
    // Beim Ende und beim Zurückwechseln in die Lobby darf keine gehaltene
    // Richtung in die nächste Partie hineinlaufen.
    if ((view.status === "ende" && altStatus !== "end") ||
        (view.status !== "spiel" && view.status !== "ende" && altStatus !== "online")) {
      tastenLoslassen(false);
    }
    G.ziel = Number(view.ziel) || G.ziel;
    const punkteAlt = G.punkte.slice();
    G.punkte = Array.isArray(view.punkte) ? view.punkte.slice(0, 2) : [0, 0];
    const punkteGeaendert = G.punkte[0] !== punkteAlt[0] || G.punkte[1] !== punkteAlt[1];
    // Nach einem Punkt setzt der Server beide Geckos zurück. Ohne diesen
    // Neuanfang würde eine gehaltene Richtung den lokalen Gecko an der alten
    // Stelle weiterlaufen lassen, während der Server schon neu aufschlägt.
    if (punkteGeaendert) onlineRender = null;
    if (view.status === "spiel" && punkteGeaendert) {
      const b = view.ball || {};
      if (Number.isFinite(b.x) && Number.isFinite(b.y)) {
        G.effects.push({ type: "burst", x: b.x, y: b.y, t: 0, d: 0.34, color: STILBILDER[stil].line });
        G.shake = Math.max(G.shake || 0, 3);
      }
    }
    G.rallye = Number(view.rallye) || 0;
    G.tick = Number(view.tick) || G.tick;
    G.aufschlag = Number(view.aufschlag) || 0;
    G.beruehrungen = Array.isArray(view.beruehrungen) ? view.beruehrungen.slice(0, 2) : [0, 0];
    G.players = (Array.isArray(view.spieler) ? view.spieler : []).map((p, i) => ({
      ...neuerSpieler(i, p.name), x: Number(p.x) || (i === 0 ? 260 : 740), y: Number(p.y) || PLAYER_Y,
      vx: Number(p.vx) || 0, vy: Number(p.vy) || 0, onGround: p.amBoden !== false,
      name: String(p.name || (i === 0 ? "Spieler 1" : "Spieler 2"))
    }));
    if (!onlineRender || altId !== view.id || onlineRender.players.length !== G.players.length) {
      onlineRender = {
        players: G.players.map((p) => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround, seite: p.seite, name: p.name })),
        ball: { x: Number(view.ball?.x) || 500, y: Number(view.ball?.y) || 300, vx: Number(view.ball?.vx) || 0, vy: Number(view.ball?.vy) || 0, trail: [] }
      };
    }
    document.body.classList.toggle("online", true);
    document.body.classList.toggle("du-links", onlineDu === 0);
    document.body.classList.toggle("du-rechts", onlineDu === 1);
    document.body.classList.remove("ein-spieler");
    if (view.status === "spiel") {
      onlineEndGemeldet = false;
      G.status = Number(view.pause) > 0 ? "serve" : "play";
      G.laeuft = true; G.paused = false; G.startbildschirm = false;
      if (onlineLobby) onlineLobby.hidden = true;
      if (blatt) blatt.hidden = true;
    } else if (view.status === "ende") {
      G.status = "end"; G.laeuft = false; G.paused = false; G.winner = -1;
      G.message = view.meldung || "Partie beendet.";
      if (onlineLobby) onlineLobby.hidden = true;
      onlineEnde(view);
    } else {
      G.status = "online"; G.laeuft = false;
      G.startbildschirm = false;
      onlineEndGemeldet = false;
      if (blatt) blatt.hidden = true;
      zeigeOnlineLobby(view, hinweis || "");
    }
    aktualisiereHud();
  }

  function onlineEnde(view) {
    if (!G || onlineEndGemeldet) return;
    onlineEndGemeldet = true;
    const sp = Array.isArray(view.spieler) ? view.spieler : [];
    const eigen = onlineDu >= 0 && sp[onlineDu] ? sp[onlineDu] : null;
    const gegner = onlineDu >= 0 && sp[1 - onlineDu] ? sp[1 - onlineDu] : null;
    const eigenPunkte = eigen ? (Number(eigen.punkte) || 0) : 0;
    const gegnerPunkte = gegner ? (Number(gegner.punkte) || 0) : 0;
    const gewonnen = eigen && (Number.isInteger(view.siegerSitz) ? view.siegerSitz === onlineDu : view.sieger === eigen.name);
    emit("ende", {
      grund: gewonnen ? "gewonnen" : "verloren",
      punkte: eigenPunkte, punkteLinks: sp[0] ? sp[0].punkte : 0, punkteRechts: sp[1] ? sp[1].punkte : 0,
      sieger: view.sieger || "", level: 1, levelAnzahl: 1, tick: G.tick, modus: "online"
    });
    blattZeigen(gewonnen ? "Gewonnen!" : (view.sieger ? "Verloren" : "Partie beendet"), view.meldung || (view.sieger ? view.sieger + " gewinnt." : "Die Partie ist zu Ende."), [
      { was: "Du", wert: eigenPunkte },
      { was: "Gegner", wert: gegnerPunkte },
      { was: "Ziel", wert: view.ziel || G.ziel },
      { was: "Rallyen", wert: view.rallye || 0 }
    ], [
      { text: "Neue Partie", haupt: true, aktion: () => emit("neu", {}) },
      { text: "Startseite", aktion: () => zeigeStart() }
    ]);
  }

  function onlineRenderUpdate(dt) {
    if (!G || !G.online || !onlineView || !onlineRender) return;
    const view = onlineView;
    const sp = Array.isArray(view.spieler) ? view.spieler : [];
    for (let i = 0; i < onlineRender.players.length; i++) {
      const p = onlineRender.players[i], z = sp[i];
      if (!z) continue;
      let tx = Number(z.x) || p.x, ty = Number(z.y) || p.y;
      p.vx = Number(z.vx) || 0; p.vy = Number(z.vy) || 0;
      p.onGround = z.amBoden !== false;
      if (i === onlineDu && view.status === "spiel") {
        const dir = eigeneRichtung;
        const zielVX = dir * SPEED;
        const rate = dir ? ACCEL : DECEL;
        p.vx += clamp(zielVX - p.vx, -rate * dt, rate * dt);
        if (dir) {
          const [min, max] = seitlicheGrenzen(i);
          p.x = clamp(p.x + p.vx * dt, min, max);
          tx = p.x;
        } else if (Math.abs(tx - p.x) > 135) tx = p.x;
      } else {
        const e2 = clamp((performance.now() - onlineSeen) / 1000, 0, 0.12);
        tx += (Number(z.vx) || 0) * e2;
      }
      const folgen = i === onlineDu ? (eigeneRichtung ? 0 : 7) : 20;
      p.x = lerp(p.x, tx, clamp(dt * folgen, 0, 1));
      p.y = lerp(p.y, ty, clamp(dt * 20, 0, 1));
      p.runPhase = (p.runPhase || 0) + Math.abs(p.vx) * dt * 0.065;
    }
    const b = onlineRender.ball;
    const vb = view.ball || { x: 500, y: 300, vx: 0, vy: 0 };
    const e = clamp((performance.now() - onlineSeen) / 1000, 0, 0.10);
    let tx = Number(vb.x) || 500;
    let ty = Number(vb.y) || 300;
    if (view.status === "spiel") {
      tx += (Number(vb.vx) || 0) * e;
      ty += (Number(vb.vy) || 0) * e + 0.5 * BALL_G * e * e;
    }
    const dist = Math.hypot(tx - b.x, ty - b.y);
    if (dist > 220) { b.x = tx; b.y = ty; }
    else { b.x = lerp(b.x, tx, clamp(dt * 24, 0, 1)); b.y = lerp(b.y, ty, clamp(dt * 24, 0, 1)); }
    b.vx = Number(vb.vx) || 0; b.vy = Number(vb.vy) || 0;
    b.trail.push({ x: b.x, y: b.y, t: 0 });
    if (b.trail.length > 11) b.trail.shift();
    if (blinkUhr > 0) blinkUhr -= dt;
  }

  /* ---------------------------------------------------------------- Eingabe */
  function bedienfeldAktiv() {
    const a = document.activeElement;
    if (!a) return false;
    const tag = (a.tagName || "").toLowerCase();
    // Buttons dürfen P, A/D und W nicht blockieren: Nach dem Startknopf bleibt
    // sonst der Fokus auf einem versteckten Knopf, und Pause reagiert nicht.
    return tag === "select" || tag === "input" || tag === "textarea" || a.isContentEditable;
  }
  function seiteFuerTaste(code) {
    const w = steuerung === "links-wasd";
    const links = w ? { links: ["KeyA"], rechts: ["KeyD"], sprung: ["KeyW"] } : { links: ["ArrowLeft"], rechts: ["ArrowRight"], sprung: ["ArrowUp"] };
    const rechts = w ? { links: ["ArrowLeft"], rechts: ["ArrowRight"], sprung: ["ArrowUp"] } : { links: ["KeyA"], rechts: ["KeyD"], sprung: ["KeyW"] };
    if (links.links.includes(code) || links.rechts.includes(code) || links.sprung.includes(code)) return { seite: 0, art: links.links.includes(code) ? -1 : links.rechts.includes(code) ? 1 : "sprung" };
    if (rechts.links.includes(code) || rechts.rechts.includes(code) || rechts.sprung.includes(code)) return { seite: 1, art: rechts.links.includes(code) ? -1 : rechts.rechts.includes(code) ? 1 : "sprung" };
    return null;
  }
  function setDir(seite, x, quelle) {
    if (quelle !== "stand" && (!G || G.paused)) return false;
    if (!G) return false;
    if (G.online) {
      if (seite !== onlineDu || onlineDu < 0) return false;
      eigeneRichtung = x;
      emit("eingabe", { x, sprung: false });
      return true;
    }
    if (seite < 0 || seite >= G.players.length) return false;
    if (G.modus === "computer" && seite === 1) return false;
    G.players[seite].dir = x;
    if (seite === 0) eigeneRichtung = x;
    return true;
  }
  function sprung(seite) {
    if (!G || G.paused) return false;
    if (G.online) {
      if (seite !== onlineDu || onlineDu < 0) return false;
      emit("eingabe", { x: eigeneRichtung, sprung: true });
      return true;
    }
    if (seite < 0 || seite >= G.players.length) return false;
    if (G.modus === "computer" && seite === 1) return false;
    G.players[seite].jumpQueued = true;
    // Der eigene Aufschlag geht mit dem Sprung los – nicht vorher.
    if (G.status === "serve" && G.aufschlagWartet && seite === G.aufschlag) aufschlagLoesen();
    return true;
  }
  const tastaturGehalten = [new Set(), new Set()];
  function tastaturRichtung(seite) {
    const s = tastaturGehalten[seite] || new Set();
    return (s.has(-1) ? -1 : 0) + (s.has(1) ? 1 : 0);
  }
  function tasteMerken(seite, art, gedrueckt) {
    if (seite !== 0 && seite !== 1) return;
    const s = tastaturGehalten[seite];
    if (gedrueckt) s.add(art); else s.delete(art);
  }
  function tastenLoslassen(melden = true) {
    for (const s of tastaturGehalten) s.clear();
    for (const p of G ? G.players : []) {
      p.dir = 0;
      p.vx = 0;
      p.jumpQueued = false;
      p.jumpBuffer = 0;
    }
    eigeneRichtung = 0;
    if (melden && G && G.online && onlineDu >= 0) emit("eingabe", { x: 0, sprung: false });
  }

  window.addEventListener("keydown", (e) => {
    if (startbildschirm || !G) return;
    if (e.key === "p" || e.key === "P") {
      if (!e.repeat && !bedienfeldAktiv()) { e.preventDefault(); if (G.paused) weiterSpiel(); else pauseSpiel(); }
      return;
    }
    if (e.key === "Escape" && !G.online) {
      if (!e.repeat) { e.preventDefault(); if (G.paused) weiterSpiel(); else pauseSpiel(); }
      return;
    }
    if (bedienfeldAktiv()) return;
    const t = seiteFuerTaste(e.code);
    if (!t) return;
    e.preventDefault();
    if (t.art === "sprung") { if (!e.repeat) sprung(t.seite); }
    else if (!e.repeat) {
      tasteMerken(t.seite, t.art, true);
      setDir(t.seite, tastaturRichtung(t.seite), "tastatur");
    }
  });
  window.addEventListener("keyup", (e) => {
    if (startbildschirm || !G) return;
    const t = seiteFuerTaste(e.code);
    if (!t) return;
    e.preventDefault();
    if (t.art !== "sprung") {
      tasteMerken(t.seite, t.art, false);
      setDir(t.seite, tastaturRichtung(t.seite), "tastatur");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) tastenLoslassen();
  });
  window.addEventListener("blur", tastenLoslassen);

  function touchSeite(el) {
    const pad = el.closest(".pad");
    return pad ? Number(pad.dataset.seite) : 0;
  }
  document.querySelectorAll(".taste").forEach((b) => {
    const dir = b.hasAttribute("data-dir") ? Number(b.dataset.dir) : null;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.classList.add("aktiv");
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      if (dir !== null) setDir(touchSeite(b), dir, "touch");
      else sprung(touchSeite(b));
    });
    const los = (e) => {
      b.classList.remove("aktiv");
      if (dir !== null) setDir(touchSeite(b), 0, "touch");
    };
    b.addEventListener("pointerup", los);
    b.addEventListener("pointercancel", los);
    b.addEventListener("lostpointercapture", los);
  });

  /* ---------------------------------------------------------------- Audio */
  function ton(art) {
    if (!tonAn) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      const t = audio.currentTime;
      const freq = art === "hit" ? 280 : art === "jump" ? 190 : art === "point" ? 120 : 230;
      o.type = art === "point" ? "triangle" : "sine";
      o.frequency.setValueAtTime(freq, t);
      if (art === "hit") o.frequency.exponentialRampToValueAtTime(520, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(art === "point" ? 0.10 : 0.055, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (art === "point" ? 0.25 : 0.13));
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 0.3);
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- Zeichnen */
  function palette() { return STILBILDER[stil] || STILBILDER.normal; }

  function arenaStatisch(c) {
    const p = palette();
    const sky = c.createLinearGradient(0, 0, 0, FLOOR);
    sky.addColorStop(0, p.sky1); sky.addColorStop(0.6, p.sky2); sky.addColorStop(1, p.sky3);
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // Sonne bzw. Scheinwerfer
    if (stil === "maedchen") {
      c.save(); c.globalAlpha = 0.55; c.fillStyle = "#fff7d2";
      c.beginPath(); c.arc(840, 92, 53, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.18; c.beginPath(); c.arc(840, 92, 82, 0, Math.PI * 2); c.fill();
      c.restore();
    } else if (stil === "buben") {
      const gl = c.createLinearGradient(0, 0, 0, 380);
      gl.addColorStop(0, "#ff3b3314"); gl.addColorStop(1, "transparent");
      c.fillStyle = gl; c.fillRect(0, 0, W, 380);
      c.save(); c.globalAlpha = 0.22; c.fillStyle = "#e13a43";
      c.beginPath(); c.moveTo(100, 0); c.lineTo(280, 390); c.lineTo(30, 390); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(900, 0); c.lineTo(760, 390); c.lineTo(970, 390); c.closePath(); c.fill();
      c.restore();
    } else {
      c.save(); c.globalAlpha = 0.45; c.fillStyle = "#ffe7a0";
      c.beginPath(); c.arc(840, 80, 42, 0, Math.PI * 2); c.fill(); c.restore();
    }

    // Zuschauer / Wand
    c.save();
    c.fillStyle = p.wall; c.fillRect(0, 95, W, 230);
    c.fillStyle = p.wall2; c.fillRect(0, 286, W, 94);
    for (let i = 0; i < 44; i++) {
      const x = 20 + (i * 137) % 960, y = 145 + (i * 53) % 80;
      c.fillStyle = p.crowd[i % p.crowd.length];
      c.globalAlpha = 0.75;
      c.beginPath(); c.arc(x, y, 8 + (i % 3) * 2, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    c.restore();

    // Bänder / Lichter
    c.save();
    if (stil === "maedchen") {
      c.strokeStyle = "#ffffff99"; c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const x = 50 + i * 112, y = 125 + (i % 3) * 15;
        c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.stroke();
        c.fillStyle = "#ffffff77"; c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.fill();
      }
    } else if (stil === "buben") {
      c.strokeStyle = "#d7ff4a44"; c.lineWidth = 1;
      for (let x = 0; x < W; x += 45) { c.beginPath(); c.moveTo(x, 95); c.lineTo(x, 380); c.stroke(); }
      for (let y = 120; y < 380; y += 38) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.strokeStyle = "#e13a4355"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 300); c.lineTo(W, 300); c.stroke();
    } else {
      c.strokeStyle = "#f0d68a44"; c.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const x = 10 + i * 82; c.beginPath(); c.moveTo(x, 120); c.quadraticCurveTo(x + 30, 135, x + 58, 122); c.stroke();
      }
    }
    c.restore();

    // Bühnenboden / Sand
    const sand = c.createLinearGradient(0, 330, 0, FLOOR);
    sand.addColorStop(0, p.sand1); sand.addColorStop(1, p.sand2);
    c.fillStyle = p.sand3; c.fillRect(0, FLOOR, W, H - FLOOR);
    c.fillStyle = sand;
    c.beginPath(); c.moveTo(0, 330); c.lineTo(W, 330); c.lineTo(W, FLOOR); c.lineTo(0, FLOOR); c.closePath(); c.fill();
    c.strokeStyle = p.line; c.globalAlpha = 0.14; c.lineWidth = 1;
    for (let y = 355; y < FLOOR; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 18; i++) {
      const x = (i * 73 + 31) % W;
      c.beginPath(); c.moveTo(x, 340); c.lineTo(NET_X + (x - NET_X) * 1.9, FLOOR); c.stroke();
    }
    c.globalAlpha = 1;
    // Bodenlinie
    c.strokeStyle = p.line; c.lineWidth = 3; c.globalAlpha = 0.65;
    c.beginPath(); c.moveTo(0, FLOOR - 1); c.lineTo(W, FLOOR - 1); c.stroke(); c.globalAlpha = 1;
    // Mittelkreis
    c.save(); c.globalAlpha = 0.22; c.strokeStyle = p.line; c.lineWidth = 2;
    c.beginPath(); c.ellipse(NET_X, 430, 165, 24, 0, 0, Math.PI * 2); c.stroke(); c.restore();

    drawNet(c, p);

    // Werbebanner
    c.save();
    c.translate(W / 2, 348);
    c.fillStyle = "#00000038"; roundRect(c, -125, -18, 250, 38, 5); c.fill();
    c.strokeStyle = p.line2; c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1;
    c.fillStyle = p.line; c.font = "700 13px 'Atkinson Hyperlegible',sans-serif"; c.textAlign = "center";
    c.fillText("GECKO VOLLEY", 0, 5);
    c.restore();
  }

  // Einmalbild des Hintergrunds in Gerätepixeln. Schlüssel: Stil und Größe.
  function arenaBauen() {
    const skal = feldSkal || 1;
    const bild = document.createElement("canvas");
    bild.width = Math.max(1, Math.round(W * skal));
    bild.height = Math.max(1, Math.round(H * skal));
    const bc = bild.getContext("2d");
    bc.setTransform(skal, 0, 0, skal, 0, 0);
    arenaStatisch(bc);
    arenaBild = bild;
    arenaSchluessel = arenaSchluesselFuer(bild);
    return bild;
  }
  function arenaSchluesselFuer(bild) {
    return stil + "|" + (bild ? bild.width + "x" + bild.height : "0");
  }

  function drawArena(c, t, snap, preview) {
    const p = palette();
    if (!arenaBild || arenaSchluessel !== arenaSchluesselFuer(arenaBild)) arenaBauen();
    c.drawImage(arenaBild, 0, 0, W, H);

    if (!preview) {
      drawServing(c, t, snap, p);
    }
    // Spieler-Schatten
    for (const pl of snap.players || []) {
      c.save(); c.globalAlpha = 0.24; c.fillStyle = p.shadow;
      c.beginPath(); c.ellipse(pl.x, FLOOR + 3, PRX * 1.2, 9, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    // Ball-Schatten
    if (snap.ball) {
      const bh = clamp((FLOOR - snap.ball.y) / 400, 0, 1);
      c.save(); c.globalAlpha = 0.18 - bh * 0.1; c.fillStyle = p.shadow;
      c.beginPath(); c.ellipse(snap.ball.x, FLOOR + 2, BALL_R * (1.15 - bh * 0.35), 5, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    for (const pl of snap.players || []) drawGecko(c, pl, p, t, pl.seite, snap.ball);
    if (snap.ball) drawBall(c, snap.ball, p, t);
    drawEffects(c, snap.effects || [], p);
    if (!preview) drawStatusText(c, snap, p);
  }

  function drawNet(c, p) {
    c.save();
    c.strokeStyle = p.net2; c.lineWidth = 7; c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(NET_X - 7, NET_TOP); c.lineTo(NET_X - 7, FLOOR); c.stroke();
    c.strokeStyle = p.post; c.lineWidth = 10; c.globalAlpha = 1;
    c.beginPath(); c.moveTo(NET_X - 10, NET_TOP); c.lineTo(NET_X - 10, FLOOR); c.stroke();
    c.beginPath(); c.moveTo(NET_X + 10, NET_TOP); c.lineTo(NET_X + 10, FLOOR); c.stroke();
    c.strokeStyle = p.net; c.lineWidth = 2; c.globalAlpha = 0.7;
    for (let y = NET_TOP + 8; y < FLOOR; y += 17) {
      c.beginPath(); c.moveTo(NET_X - 12, y); c.lineTo(NET_X + 12, y); c.stroke();
    }
    for (let x = -12; x <= 12; x += 8) {
      c.beginPath(); c.moveTo(NET_X + x, NET_TOP); c.lineTo(NET_X + x, FLOOR); c.stroke();
    }
    c.globalAlpha = 1; c.fillStyle = p.net;
    roundRect(c, NET_X - 14, NET_TOP - 7, 28, 9, 4); c.fill();
    c.fillStyle = p.line2; c.globalAlpha = 0.6; c.fillRect(NET_X - 12, NET_TOP + 2, 24, 3); c.globalAlpha = 1;
    c.restore();
  }

  /* Die Figuren sind kleine, dicke Schleimwesen: ein großer runder Körper,
     der auf dem Sand sitzt. Die Kollision ist ein Kreis um denselben
     Mittelpunkt (BLOB_R), damit Treffer zur sichtbaren Form passen. */
  function blobPfad(c, r) {
    c.beginPath();
    c.moveTo(-r, 0);
    c.bezierCurveTo(-r * 1.02, -r * 0.96, -r * 0.58, -r * 1.12, 0, -r * 1.12);
    c.bezierCurveTo(r * 0.58, -r * 1.12, r * 1.02, -r * 0.96, r, 0);
    c.bezierCurveTo(r * 1.05, r * 0.56, r * 0.66, r * 0.9, 0, r * 0.9);
    c.bezierCurveTo(-r * 0.66, r * 0.9, -r * 1.05, r * 0.56, -r, 0);
    c.closePath();
  }

  function drawGecko(c, pl, p, t, seite, ball) {
    const pal = seite === 0 ? p.left : p.right;
    const sq = clamp(pl.squash || 1, 0.65, 1.18);
    const st = clamp(pl.stretch || 1, 0.86, 1.12);
    const dir = seite === 0 ? 1 : -1;
    const lauf = clamp(Math.abs(pl.vx || 0) / SPEED, 0, 1);
    const phase = pl.runPhase || 0;
    // Ruheatmung und Wackeln: klein, aber sichtbar.
    const atem = Math.sin(t * 0.0021 + seite * 1.7);
    const bob = atem * (1.5 + lauf * 1.1);
    const wob = Math.sin(t * 0.0033 + phase * 0.6 + seite * 2) * (0.012 + lauf * 0.02);
    // Squash macht breiter und flacher, Stretch schmaler und höher.
    const squashX = (1 + (1 - sq) * 0.6) * (1 + wob);
    const squashY = (1 - (1 - sq) * 0.5) * (1 - wob * 0.9);
    const R = 48;
    c.save();
    c.translate(pl.x, pl.y + bob);
    c.scale(squashX / st, squashY * st);

    // Kamm bzw. Schleimzopf: bleibt hinter dem Körper und schaut oben heraus.
    c.fillStyle = pal.crest;
    if (stil === "maedchen") {
      c.beginPath(); c.arc(-dir * 9, -52, 9, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(dir * 9, -52, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff0f7"; c.beginPath(); c.arc(0, -52, 4.5, 0, Math.PI * 2); c.fill();
    } else if (stil === "buben") {
      for (let i = 0; i < 3; i++) {
        const x = -dir * (14 - i * 14);
        c.beginPath(); c.moveTo(x - 8, -46); c.lineTo(x, -64 - (i % 2) * 6); c.lineTo(x + 8, -46); c.closePath(); c.fill();
      }
    } else {
      for (let i = 0; i < 3; i++) {
        c.beginPath(); c.ellipse(-dir * (13 - i * 13), -50 - (i % 2) * 3, 7, 11, -dir * 0.3, 0, Math.PI * 2); c.fill();
      }
    }

    // Schleimsaum: flacher Fuß, der den Körper mit dem Sand verbindet.
    const fuss = c.createLinearGradient(0, 26, 0, 56);
    fuss.addColorStop(0, pal.body); fuss.addColorStop(1, pal.body2);
    c.fillStyle = fuss;
    c.beginPath(); c.ellipse(0, 40, 43, 15, 0, 0, Math.PI * 2); c.fill();

    // Körper: große runde Blobform, Licht von links oben.
    const body = c.createRadialGradient(-16, -22, 4, 0, 0, 66);
    body.addColorStop(0, pal.body);
    body.addColorStop(0.55, pal.body);
    body.addColorStop(1, pal.body2);
    c.fillStyle = body;
    blobPfad(c, R); c.fill();
    c.strokeStyle = "rgba(0,0,0,0.16)"; c.lineWidth = 2.5; c.stroke();

    // Ärmchen: kleine Stummel, die seitlich aus dem Körper schauen.
    const armSchwung = Math.sin(phase) * 0.3 * lauf + (pl.onGround === false ? -0.4 : 0);
    for (const seiteArm of [-1, 1]) {
      c.save();
      c.translate(seiteArm * 43, 10);
      c.rotate(seiteArm * (0.35 + armSchwung * 0.5));
      c.fillStyle = pal.body2;
      c.beginPath(); c.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "rgba(255,255,255,0.22)";
      c.beginPath(); c.ellipse(-1.5, -2, 5, 3, -0.3, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    // Bauch, unterer Schatten und Glanz, alles im Körper eingeschlossen.
    c.save();
    blobPfad(c, R); c.clip();
    const bauch = c.createRadialGradient(dir * 4, 10, 4, dir * 4, 14, 40);
    bauch.addColorStop(0, pal.belly); bauch.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = bauch;
    c.beginPath(); c.ellipse(dir * 4, 16, 30, 32, 0, 0, Math.PI * 2); c.fill();
    const unten = c.createLinearGradient(0, 6, 0, 50);
    unten.addColorStop(0, "rgba(0,0,0,0)"); unten.addColorStop(1, "rgba(0,0,0,0.22)");
    c.fillStyle = unten; c.fillRect(-R, 6, R * 2, 48);
    const glanz = c.createRadialGradient(-18, -26, 1, -18, -26, 22);
    glanz.addColorStop(0, "rgba(255,255,255,0.7)"); glanz.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = glanz;
    c.beginPath(); c.ellipse(-18, -26, 20, 15, -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath(); c.ellipse(-25, -32, 4.5, 3, -0.5, 0, Math.PI * 2); c.fill();
    c.restore();

    // Augen schauen zum Ball, solange er in der Nähe ist.
    const augenY = -14;
    const blickX = ball ? clamp((ball.x - pl.x) / 200, -1, 1) * 2 : 0;
    const blickY = ball ? clamp((ball.y - pl.y) / 240, -1, 1) * 1.4 : 0;
    const blinzeln = (pl.blink || 0) < 0;
    for (const s of [-1, 1]) {
      c.fillStyle = "#fffdf4";
      c.beginPath(); c.ellipse(s * 14, augenY, 10.5, blinzeln ? 1.8 : 12, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(0,0,0,0.10)"; c.lineWidth = 1.2; c.stroke();
    }
    if (!blinzeln) {
      for (const s of [-1, 1]) {
        const px = s * 14 + dir * 1.6 + blickX, py = augenY + 1.5 + blickY;
        c.fillStyle = pal.eye;
        c.beginPath(); c.arc(px, py, 5.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#ffffff";
        c.beginPath(); c.arc(px - 1.6, py - 2.1, 1.8, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(px + 1.9, py + 1.9, 0.9, 0, Math.PI * 2); c.fill();
      }
    }
    // Wangen
    for (const s of [-1, 1]) {
      const wange = c.createRadialGradient(s * 30, 4, 1, s * 30, 4, 10);
      wange.addColorStop(0, pal.cheek); wange.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = wange; c.globalAlpha = 0.75;
      c.beginPath(); c.ellipse(s * 30, 4, 10, 7, 0, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // Mund
    c.strokeStyle = pal.eye; c.lineWidth = 2.4; c.lineCap = "round";
    if (pl.face === "hit") {
      c.fillStyle = pal.eye; c.beginPath(); c.ellipse(0, 14, 7, 8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#ff8d9a"; c.beginPath(); c.ellipse(0, 18, 4.5, 2.6, 0, 0, Math.PI * 2); c.fill();
    } else if (pl.face === "happy") {
      c.beginPath(); c.arc(0, 8, 10, 0.15, Math.PI - 0.15); c.stroke();
    } else if (pl.face === "sad") {
      c.beginPath(); c.arc(0, 22, 9, Math.PI + 0.25, -0.25); c.stroke();
    } else {
      c.beginPath(); c.arc(0, 10, 6.5, 0.25, Math.PI - 0.25); c.stroke();
    }
    c.restore();
  }

  function drawBall(c, b, p, t) {
    c.save();
    // Trail
    if (b.trail && b.trail.length) {
      for (let i = 0; i < b.trail.length; i++) {
        const q = b.trail[i], a = (i / b.trail.length) * 0.16;
        c.globalAlpha = a; c.fillStyle = p.ball2;
        c.beginPath(); c.arc(q.x, q.y, BALL_R * (0.45 + i / b.trail.length * 0.4), 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
    c.translate(b.x, b.y);
    c.rotate((b.rotation || 0) + t * 0.0007);
    c.fillStyle = p.ball1;
    c.beginPath(); c.arc(0, 0, BALL_R, 0, Math.PI * 2); c.fill();
    c.strokeStyle = p.ball3; c.lineWidth = 2.6; c.stroke();
    c.save(); c.beginPath(); c.arc(0, 0, BALL_R - 1, 0, Math.PI * 2); c.clip();
    c.strokeStyle = p.ball2; c.lineWidth = 3;
    c.beginPath(); c.arc(-BALL_R * 0.85, 0, BALL_R * 1.05, -1.1, 1.1); c.stroke();
    c.beginPath(); c.arc(BALL_R * 0.85, 0, BALL_R * 1.05, Math.PI - 1.1, Math.PI + 1.1); c.stroke();
    c.beginPath(); c.moveTo(-BALL_R, -BALL_R * 0.4); c.quadraticCurveTo(0, 0, BALL_R, BALL_R * 0.4); c.stroke();
    c.restore();
    c.fillStyle = "#ffffff"; c.globalAlpha = 0.65;
    c.beginPath(); c.ellipse(-6, -7, 5, 4, -0.5, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function drawEffects(c, effects, p) {
    for (const e of effects) {
      const a = clamp(1 - (e.t || 0) / (e.d || 0.3), 0, 1);
      if (a <= 0) continue;
      c.save(); c.globalAlpha = a;
      if (e.type === "ring") {
        c.strokeStyle = e.color || p.particle; c.lineWidth = 3;
        c.beginPath(); c.arc(e.x, e.y, 12 + (1 - a) * 42, 0, Math.PI * 2); c.stroke();
      } else if (e.type === "flash") {
        const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, 130);
        g.addColorStop(0, (e.color || p.particle) + "66"); g.addColorStop(1, "transparent");
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      } else if (e.type === "dust") {
        c.fillStyle = e.color || p.line; c.beginPath(); c.arc(e.x, e.y, 5 * a, 0, Math.PI * 2); c.fill();
      } else if (e.type === "burst") {
        const radius = 10 + (1 - a) * 40;
        c.strokeStyle = e.color || p.particle; c.lineWidth = 2 + a * 2;
        for (let i = 0; i < 10; i++) {
          const w = i / 10 * Math.PI * 2;
          c.beginPath();
          c.moveTo(e.x + Math.cos(w) * radius * 0.45, e.y + Math.sin(w) * radius * 0.45);
          c.lineTo(e.x + Math.cos(w) * radius, e.y + Math.sin(w) * radius);
          c.stroke();
        }
      }
      c.restore();
    }
  }

  function drawServing(c, t, snap, p) {
    if (!snap || snap.status !== "serve") return;
    const a = 0.55 + Math.sin(t * 0.006) * 0.15;
    c.save(); c.globalAlpha = a;
    c.strokeStyle = p.accent; c.lineWidth = 2;
    c.setLineDash([8, 9]);
    const bx = snap.ball ? snap.ball.x : (snap.aufschlag === 0 ? 300 : 700);
    c.beginPath(); c.arc(bx, 400, 95, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.fillStyle = p.line; c.font = "700 13px 'Atkinson Hyperlegible',sans-serif"; c.textAlign = "center";
    c.fillText("AUFSCHLAG", bx, 296);
    c.restore();
  }

  function drawStatusText(c, snap, p) {
    if (snap.status === "point" || snap.status === "serve") {
      if (!snap.message) return;
      c.save(); c.globalAlpha = 0.95; c.textAlign = "center";
      c.fillStyle = "#00000066"; roundRect(c, W / 2 - 190, 168, 380, 55, 12); c.fill();
      c.fillStyle = p.line; c.font = "700 23px 'Atkinson Hyperlegible',sans-serif";
      c.fillText(snap.message, W / 2, 203);
      c.restore();
    }
  }

  // Ein wiederverwendeter Schnappschuss: kein neues Objekt und keine Kopien
  // je Bild. Die Zeichenfunktionen lesen nur, deshalb dürfen sie direkt auf
  // Spielstand und Online-Darstellung schauen.
  const lokalSnap = { players: null, ball: null, punkte: null, aufschlag: 0, beruehrungen: null, status: "", message: "", effects: [], ziel: 0 };
  let onlineSnap = null;
  let onlineSnapQuelle = null;
  function buildSnapshot(now) {
    if (G && G.online && onlineView && onlineRender) {
      if (onlineSnapQuelle !== onlineRender || !onlineSnap) {
        onlineSnap = { players: [], ball: onlineRender.ball, punkte: G.punkte, aufschlag: G.aufschlag, beruehrungen: G.beruehrungen, status: "", message: "", effects: G.effects || [], ziel: G.ziel };
        onlineSnapQuelle = onlineRender;
      }
      const z = onlineSnap;
      const src = onlineRender.players;
      for (let i = 0; i < src.length; i++) {
        const p = src[i];
        const d = z.players[i] || (z.players[i] = {});
        d.x = p.x; d.y = p.y; d.seite = i; d.vx = p.vx; d.vy = p.vy;
        d.onGround = p.onGround; d.runPhase = p.runPhase || 0;
        d.squash = 1; d.stretch = p.onGround === false ? 1.06 : 1; d.blink = 1;
        d.face = onlineView.status === "ende"
          ? ((Number(onlineView.siegerSitz) === -1 || Number(onlineView.siegerSitz) === i) ? "happy" : "sad")
          : "focus";
        d.hitT = 0;
      }
      z.players.length = src.length;
      onlineRender.ball.rotation = now * 0.004;
      z.punkte = G.punkte; z.aufschlag = G.aufschlag; z.beruehrungen = G.beruehrungen;
      z.status = onlineView.status === "spiel" ? (Number(onlineView.pause) > 0 ? "serve" : "play") : onlineView.status === "ende" ? "end" : "online";
      z.message = onlineView.note || ""; z.effects = G.effects || []; z.ziel = G.ziel;
      return z;
    }
    if (G) {
      lokalSnap.players = G.players;
      lokalSnap.ball = G.ball;
      lokalSnap.punkte = G.punkte;
      lokalSnap.aufschlag = G.aufschlag;
      lokalSnap.beruehrungen = G.beruehrungen;
      lokalSnap.status = G.status;
      lokalSnap.message = G.message;
      lokalSnap.effects = G.effects;
      lokalSnap.ziel = G.ziel;
      return lokalSnap;
    }
    return null;
  }

  function zeichne(now) {
    if (!ctx) return;
    ctx.setTransform(feldSkal, 0, 0, feldSkal, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const snap = buildSnapshot(now);
    if (snap) {
      const sx = G && G.shake ? (Math.random() - 0.5) * G.shake : 0;
      const sy = G && G.shake ? (Math.random() - 0.5) * G.shake : 0;
      ctx.save(); ctx.translate(sx, sy);
      drawArena(ctx, now, snap, false);
      ctx.restore();
      if (G && G.shake) G.shake = Math.max(0, G.shake - 0.35);
    }
    if (startbildschirm) zeichneVorschau(now);
  }

  function zeichneVorschau(now) {
    if (!vctx) return;
    const t = now * 0.001;
    const snap = {
      players: [
        { x: 300, y: PLAYER_Y + Math.sin(t * 1.4) * 3, seite: 0, squash: 1, stretch: 1, blink: 1, face: "happy" },
        { x: 700, y: PLAYER_Y + Math.cos(t * 1.2) * 3, seite: 1, squash: 1, stretch: 1, blink: 1, face: "focus" }
      ],
      ball: { x: 500 + Math.sin(t * 0.9) * 95, y: 250 + Math.cos(t * 1.3) * 70, rotation: t * 0.7, trail: [] },
      punkte: [0, 0], aufschlag: 0, beruehrungen: [0, 0], status: "serve", message: "", effects: []
    };
    vctx.setTransform(1, 0, 0, 1, 0, 0);
    vctx.clearRect(0, 0, W, H);
    drawArena(vctx, now, snap, true);
  }

  /* ---------------------------------------------------------------- Schleife */
  function schleife(ts) {
    raf = requestAnimationFrame(schleife);
    if (!letzteZeit) letzteZeit = ts;
    let dt = (ts - letzteZeit) / 1000;
    letzteZeit = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.06);
    if (!startbildschirm && G && !G.paused) {
      if (G.online) {
        onlineRenderUpdate(dt);
      } else if (G.laeuft) {
        accumulator += dt;
        let schritte = 0;
        while (accumulator >= 1 / 120 && schritte < 12) {
          lokalSchritt(1 / 120);
          accumulator -= 1 / 120;
          schritte++;
        }
      }
      if (G) {
        for (const p of G.players) p.blink -= dt;
        for (let i = G.effects.length - 1; i >= 0; i--) {
          const e = G.effects[i];
          e.t += dt;
          if (e.t >= e.d) G.effects.splice(i, 1);
        }
        if (G.status === "end") {
          for (const p of G.players) if (!p.online) p.face = p.seite === G.winner ? "happy" : "sad";
        }
      }
    }
    if (!G && !startbildschirm) zeigeStart();
    zeichne(ts);
    if (!G || startbildschirm) return;
    aktualisiereHud();
  }

  /* ---------------------------------------------------------------- API */
  function konfigurationPruefen(k) {
    if (!k || typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "ziel", "steuerung", "stil", "online", "level"];
    for (const key of Object.keys(k)) if (erlaubt.indexOf(key) < 0) return fehler("unbekanntes-feld", { feld: key });
    if (hat(k, "modus") && MODI.indexOf(k.modus) < 0) return fehler("unbekannter-modus");
    if (hat(k, "stufe") && typeof k.stufe !== "string") return fehler("stufe-muss-text-sein");
    if (hat(k, "stufe") && STUFEN.indexOf(k.stufe) < 0) return fehler("unbekannte-stufe");
    if (hat(k, "ziel") && (!Number.isInteger(k.ziel) || ZIELE.indexOf(k.ziel) < 0)) return fehler("ziel-muss-10-15-oder-21-sein");
    if (hat(k, "steuerung") && STEUERUNGEN.indexOf(k.steuerung) < 0) return fehler("unbekannte-steuerung");
    if (hat(k, "level") && k.level !== 1 && k.level !== "1") return fehler("level-muss-1-bis-1-sein");
    if (hat(k, "level") && k.level === "1") return fehler("level-muss-1-bis-1-sein");
    if (hat(k, "stil") && k.stil !== "klassisch" && STILE.indexOf(k.stil) < 0) return fehler("unbekannter-stil");
    if (hat(k, "online") && !istObjekt(k.online)) return fehler("online-muss-objekt-sein");
    return null;
  }

  function apiStart(konfiguration) {
    if (!feld) return fehler("spiel-nicht-bereit");
    if (konfiguration == null) konfiguration = {};
    if (!istObjekt(konfiguration)) return fehler("konfiguration-muss-objekt-sein");
    const pruef = konfigurationPruefen(konfiguration);
    if (pruef) return pruef;
    const k = konfiguration;
    const neuerStil = hat(k, "stil") ? (k.stil === "klassisch" ? "normal" : k.stil) : null;
    const nurStil = Object.keys(k).length > 0 && Object.keys(k).every((x) => x === "stil");
    if (nurStil) {
      if (neuerStil) stilSetzen(neuerStil, true);
      return { ok: true, stil: stil, nurAnsicht: true, modus, stufe, ziel };
    }
    const neuerModus = hat(k, "modus") ? k.modus : (hat(k, "online") ? "online" : modus);
    const neueStufe = hat(k, "stufe") ? k.stufe : stufe;
    const neuesZiel = hat(k, "ziel") ? k.ziel : ziel;
    const neueSteuerung = hat(k, "steuerung") ? k.steuerung : steuerung;
    if (G && G.online && (G.laeuft || G.status === "online")) {
      if (hat(k, "online")) {
        if (neuerStil) stilSetzen(neuerStil, true);
        return { ok: true, modus: "online", stil, online: true, gestartet: false };
      }
    }
    if (G && !G.online && G.laeuft && G.status !== "end") return fehler("spiel-laeuft");
    modus = neuerModus; stufe = neueStufe; ziel = neuesZiel; steuerung = neueSteuerung;
    if (neuerStil) stilSetzen(neuerStil, true);
    einstellungenSpeichern();
    if (modus === "online") {
      starteOnline();
      return { ok: true, modus, stufe, ziel, steuerung, stil, level: 1, levelAnzahl: 1, online: true };
    }
    starteLokal(modus, stufe, ziel);
    return { ok: true, modus, stufe, ziel, steuerung, stil, level: 1, levelAnzahl: 1, online: false };
  }

  function apiEinstellungen() {
    return {
      modi: MODI.slice(), modus, stufen: STUFEN.slice(), stufe, ziele: ZIELE.slice(), ziel,
      steuerungen: STEUERUNGEN.slice(), steuerung, level: 1, levelAnzahl: 1,
      stil, stile: STILE.slice(), online: !!(G && G.online), stilWahl: !stilVorgabe
    };
  }

  function apiZustand() {
    const online = !!(G && G.online);
    const view = online ? onlineView : null;
    let punkte = [0, 0];
    let spieler = [];
    let ball = { x: 500, y: 300, vx: 0, vy: 0, r: BALL_R };
    let auf = 0, ber = [0, 0], rallye = 0, runde = 1, tick = 0, sieger = "";
    if (view) {
      punkte = Array.isArray(view.punkte) ? view.punkte.slice(0, 2) : [0, 0];
      spieler = (Array.isArray(view.spieler) ? view.spieler : []).map((p, i) => ({ id: p.id, name: p.name, punkte: Number(p.punkte) || 0, x: Number(p.x) || 0, y: Number(p.y) || 0, vx: Number(p.vx) || 0, vy: Number(p.vy) || 0, amBoden: p.amBoden !== false, seite: i }));
      ball = { x: Number(view.ball?.x) || 0, y: Number(view.ball?.y) || 0, vx: Number(view.ball?.vx) || 0, vy: Number(view.ball?.vy) || 0, r: BALL_R };
      auf = Number(view.aufschlag) || 0; ber = Array.isArray(view.beruehrungen) ? view.beruehrungen.slice(0, 2) : [0, 0];
      rallye = Number(view.rallye) || 0; runde = Number(view.runde) || 1; tick = Number(view.tick) || 0; sieger = view.sieger || "";
    } else if (G) {
      punkte = G.punkte.slice();
      spieler = G.players.map((p) => ({ name: p.name, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, punkte: G.punkte[p.seite] || 0, seite: p.seite }));
      ball = { x: Math.round(G.ball.x * 10) / 10, y: Math.round(G.ball.y * 10) / 10, vx: Math.round(G.ball.vx), vy: Math.round(G.ball.vy), r: BALL_R };
      auf = G.aufschlag; ber = G.beruehrungen.slice(); rallye = G.rallye; runde = G.runde; tick = G.tick;
      sieger = G.winner >= 0 && G.players[G.winner] ? G.players[G.winner].name : "";
    }
    const aktiv = !!(G && (G.laeuft || (G.online && view && view.status === "spiel")));
    return {
      laeuft: aktiv, pausiert: !!(G && G.paused), tick, richtung: { x: eigeneRichtung, y: 0 },
      level: 1, levelAnzahl: 1, punkte: punkte[0] || 0, punkteLinks: punkte[0] || 0, punkteRechts: punkte[1] || 0,
      extras: G ? G.effects.map((e) => ({ x: Math.round(e.x), y: Math.round(e.y), type: e.type })) : [],
      startbildschirm, modus, stufe, ziel, steuerung, stil, online,
      spieler, ball, punkteStand: punkte.slice(), aufschlag: auf, beruehrungen: ber.slice(),
      rallye, runde, sieger, zielAnzahl: 3, status: G ? G.status : "start", du: onlineDu,
      pause: view ? Number(view.pause) || 0 : 0, serverStatus: view ? view.status : ""
    };
  }

  function apiStop() {
    if (G && G.online) return { ok: true, ignoriert: true };
    zeigeStart();
    return { ok: true };
  }

  function apiAktion(name, daten) {
    if (daten == null) daten = {};
    if (!istObjekt(daten)) return fehler("daten-muessen-objekt-sein");
    if (name === "stand") {
      if (!G || !G.online) return fehler("aktion-nicht-erlaubt");
      onlineAnnehmen(daten.spiel || daten, typeof daten.hinweis === "string" ? daten.hinweis : "");
      return { ok: true, online: true };
    }
    if (name === "richtung") {
      if (!G || G.paused || G.status !== "play" && G.status !== "serve") return fehler("spiel-laeuft-nicht");
      const seite = hat(daten, "spieler") ? Number(daten.spieler) : (G.online ? onlineDu : 0);
      const x = Number(daten.x);
      if (!Number.isInteger(seite) || seite < 0 || seite > 1) return fehler("aktion-nicht-erlaubt");
      if (!Number.isInteger(x) || x < -1 || x > 1) return fehler("aktion-nicht-erlaubt");
      if (G.online && seite !== onlineDu) return fehler("aktion-nicht-erlaubt");
      if (!setDir(seite, x, "api")) return fehler("aktion-nicht-erlaubt");
      return { ok: true, spieler: seite, x };
    }
    if (name === "sprung") {
      if (!G || G.paused || (G.status !== "play" && G.status !== "serve")) return fehler("spiel-laeuft-nicht");
      const seite = hat(daten, "spieler") ? Number(daten.spieler) : (G.online ? onlineDu : 0);
      if (!Number.isInteger(seite) || seite < 0 || seite > 1) return fehler("aktion-nicht-erlaubt");
      if (G.online && seite !== onlineDu) return fehler("aktion-nicht-erlaubt");
      if (!sprung(seite)) return fehler("aktion-nicht-erlaubt");
      return { ok: true, spieler: seite };
    }
    if (name === "aufschlag") {
      if (!G || G.online || G.status !== "serve") return fehler("aktion-nicht-erlaubt");
      aufschlagLoesen();
      return { ok: true };
    }
    if (name === "pause") return pauseSpiel();
    if (name === "weiter") return weiterSpiel();
    if (name === "neu") {
      if (G && G.online) { emit("neu", {}); return { ok: true, online: true }; }
      if (G) starteLokal(G.modus, G.stufe, G.ziel);
      else starteLokal(modus, stufe, ziel);
      return { ok: true };
    }
    if (name === "start") return apiStart({});
    return fehler("unbekannte-aktion");
  }

  const schnittstelle = Object.freeze({
    version: API_VERSION,
    bereit: true,
    whenReady: () => Promise.resolve({ ok: true, version: API_VERSION }),
    start: apiStart,
    einstellungen: apiEinstellungen,
    zustand: apiZustand,
    startbildschirm: apiStop,
    stop: apiStop,
    pause: pauseSpiel,
    resume: weiterSpiel,
    aktion: apiAktion
  });
  window.GeckoVolley = schnittstelle;

  /* ---------------------------------------------------------------- Klicks */
  $("modusWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-modus]"); if (!b) return;
    modus = b.dataset.modus; einstellungenSpeichern(); wahlAktualisieren();
  });
  $("stufeWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-stufe]"); if (!b) return;
    stufe = b.dataset.stufe; einstellungenSpeichern(); wahlAktualisieren();
  });
  $("zielWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ziel]"); if (!b) return;
    ziel = Number(b.dataset.ziel); einstellungenSpeichern(); wahlAktualisieren();
  });
  $("steuerungWahl").addEventListener("click", (e) => {
    const b = e.target.closest("[data-steuerung]"); if (!b) return;
    steuerung = b.dataset.steuerung; einstellungenSpeichern(); wahlAktualisieren();
  });
  $("btnStarten").addEventListener("click", () => {
    dokumentFokusLoesen();
    if (modus === "online") {
      const adresse = (window.TGNAV && typeof TGNAV.connectorZiel === "function")
        ? TGNAV.connectorZiel()
        : new URL("../../connector/connector.html", location.href).href;
      location.href = adresse;
      return;
    }
    apiStart({});
  });
  $("btnPause").addEventListener("click", () => {
    if (G && G.paused) weiterSpiel(); else pauseSpiel();
    setTimeout(() => dokumentFokusLoesen(), 0);
  });
  $("btnTon").addEventListener("click", () => {
    tonAn = !tonAn;
    $("btnTon").setAttribute("aria-pressed", tonAn ? "true" : "false");
    $("tonSymbol").textContent = tonAn ? "♪" : "×";
    einstellungenSpeichern();
    if (tonAn) ton("jump");
  });
  $("btnVollbild").addEventListener("click", () => {
    if (window.TGSpiel && TGSpiel.vollbild) TGSpiel.vollbild.um();
  });
  if (window.TGSpiel && TGSpiel.vollbild) {
    TGSpiel.vollbild.knopf($("btnVollbild"), { textAn: "Vollbild aus", textAus: "Vollbild" });
    TGSpiel.vollbild.beiWechsel(() => requestAnimationFrame(passeFeld));
  }
  window.addEventListener("resize", () => requestAnimationFrame(passeFeld));
  window.addEventListener("orientationchange", () => setTimeout(passeFeld, 100));
  if (window.ResizeObserver && buehne) new ResizeObserver(() => requestAnimationFrame(passeFeld)).observe(buehne);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => requestAnimationFrame(passeFeld));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && G && !G.online && G.laeuft && !G.paused) pauseSpiel();
  });
  if (window.TGStil && typeof TGStil.beiWechsel === "function") {
    TGStil.beiWechsel(() => {
      if (stilVorgabe || (G && G.online)) return;
      stilSetzen(stilAusTG(), false);
    });
  }

  /* ---------------------------------------------------------------- Anlauf */
  $("btnTon").setAttribute("aria-pressed", tonAn ? "true" : "false");
  $("tonSymbol").textContent = tonAn ? "♪" : "×";
  zeigeStart();
  passeFeld();
  raf = requestAnimationFrame(schleife);
  setTimeout(() => emit("bereit", { version: API_VERSION }), 0);

})();
