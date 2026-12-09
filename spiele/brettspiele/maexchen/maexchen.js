/* Lügen Mäxchen – Schnittstelle 2.0
   Regeln, Startbildschirm, Bots, Hotseat und Anzeige liegen im Spiel.
   Der Connector hält nur Raum, Kennung, Lobby und den Serverstand.

   Aktionen:
     wurf, ansage {hoch,tief}, aufdecken, uebergabe, pause, fortsetzen, neu
     online zusätzlich: create, beitreten, bereit, start, roll, reset, stand
   Ereignisse:
     maexchen:bereit|ende|pausiert|weiter
     online: maexchen:create|beitreten|bereit|start|roll|ansage|aufdecken|reset
*/
(function () {
  "use strict";

  const VERSION = "2.0.0";
  const MAX_SPIELER = 6;
  const START_EURO = 3;
  const STILE = ["normal", "maedchen", "buben"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const AUGEN = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const FARBEN = ["#e8cd8e", "#7fb98a", "#d98878", "#8aa9d6", "#b18cff", "#ff985e"];
  /* Eigene Bot-Namen dieses Spiels – bewusst hier und nicht im Connector. */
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
    const besetzt = new Set((belegt || []).map((n) => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter((n) => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const $ = (id) => document.getElementById(id);
  const hat = (objekt, feld) => Object.prototype.hasOwnProperty.call(objekt, feld);
  const kopie = (wert) => JSON.parse(JSON.stringify(wert));

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((aufloesen) => { bereitLoeser = aufloesen; });

  let spiel = null;
  let online = false;
  let onlineInfo = null;
  let onlineGame = null;
  let onlineHinweis = "";
  let onlineAusstehend = false;
  let onlineEndeId = "";
  let onlineAusstehendTimer = 0, onlineEndeTimer = 0;
  let pausiert = false;
  let tick = 0;
  let endGemeldet = false;
  let botTimer = 0;
  let aufdeckTimer = 0;
  let revealNr = 0;
  let letzterReveal = 0;
  let letzterWurfSchluessel = "";
  let uebergabeOffen = false;
  let stil = "normal";
  let stilExtern = false;
  let wahl = { modus: "bot", stufe: "mittel", spielerzahl: 3 };
  let namen = ["Du"];

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }

  function fehlerText(r) {
    if (!r) return "Unbekannter Fehler.";
    if (r.text) return r.text;
    const texte = {
      "spiel-nicht-bereit": "Das Spiel ist noch nicht bereit.",
      "spiel-laeuft": "Es läuft schon eine Partie. Beende sie zuerst.",
      "spiel-laeuft-nicht": "Es läuft gerade keine Partie.",
      "konfiguration-muss-objekt-sein": "Die Konfiguration muss ein Objekt sein.",
      "unbekanntes-feld": "Unbekannte Einstellung.",
      "unbekannter-modus": "Diese Spielart gibt es nicht.",
      "stufe-muss-text-sein": "Die Schwierigkeit muss Text sein.",
      "unbekannte-stufe": "Diese Schwierigkeit gibt es nicht.",
      "spielerzahl-muss-2-bis-6-sein": "Es spielen 2 bis 6 Menschen mit.",
      "stil-muss-text-sein": "Die Ansicht muss Text sein.",
      "namen-muessen-liste-sein": "Die Namen müssen eine Liste sein.",
      "namen-muessen-text-sein": "Jeder Name muss Text sein.",
      "daten-muessen-objekt-sein": "Die Daten müssen ein Objekt sein.",
      "unbekannte-aktion": "Diese Aktion gibt es nicht.",
      "aktion-nicht-erlaubt": "Diese Aktion ist hier nicht erlaubt.",
      "nicht-am-zug": "Du bist gerade nicht am Zug.",
      "ansage-zu-niedrig": "Die Ansage muss höher sein.",
      "ansage-ungueltig": "Die Ansage muss aus zwei Augenzahlen von 1 bis 6 bestehen.",
      "keine-ansage": "Es steht keine Ansage zum Aufdecken im Raum.",
      "pause-nur-lokal": "Pause gibt es nur am Gerät und gegen den Computer.",
      "online-nicht-verfuegbar": "Der Online-Stand ist noch nicht da."
    };
    return texte[r.fehler] || "Die Aktion ist fehlgeschlagen.";
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("maexchen:" + name, { detail: detail || {} }));
    } catch (e) { /* Ein älterer Browser ohne CustomEvent stoppt das Spiel nicht. */ }
  }

  function stilAusZentral(wert) {
    return wert === "maedchen" || wert === "buben" ? wert : "normal";
  }

  function setzeStil(wert, extern) {
    const neu = stilAusZentral(wert);
    stil = neu;
    document.documentElement.setAttribute("data-stil", neu);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", neu === "buben" ? "dark" : "light");
    if (extern) stilExtern = true;
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stilwahl === neu ? "true" : "false");
    });
  }

  function gespeicherterStil() {
    try {
      const wert = localStorage.getItem("maexchen-stil");
      if (STILE.indexOf(wert) >= 0) return wert;
    } catch (e) { /* ohne Speicher gilt die zentrale Wahl */ }
    return stilAusZentral(window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch");
  }

  function farbe(i) { return FARBEN[i % FARBEN.length]; }

  function neuerSpieler(id, name, i, bot, stufe) {
    return {
      id: id, name: name, color: farbe(i), euro: START_EURO,
      ready: false, out: false, bot: !!bot, stufe: bot ? stufe : ""
    };
  }

  function neuesSpiel(modus, stufe, anzahl, namensliste) {
    const spieler = [];
    if (modus === "bot") {
      const meinName = (namensliste && namensliste[0]) || "Du";
      const botNamen = botNamenZiehen(2, [meinName]);
      spieler.push(neuerSpieler("p0", meinName, 0, false, ""));
      spieler.push(neuerSpieler("bot-1", botNamen[0] || "Klappstuhl", 1, true, stufe));
      spieler.push(neuerSpieler("bot-2", botNamen[1] || "Denkpause", 2, true, stufe));
    } else {
      for (let i = 0; i < anzahl; i++) {
        const name = (namensliste && namensliste[i]) || (i === 0 ? "Du" : "Spieler " + (i + 1));
        spieler.push(neuerSpieler("p" + i, name, i, false, ""));
      }
    }
    const g = {
      id: "MX-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      hostId: spieler[0].id,
      players: spieler,
      current: 0,
      status: "active",
      phase: "wurf",
      runde: 0,
      ansage: null,
      ansageVon: "",
      ansageVonName: "",
      dice: null,
      diceOwner: "",
      reveal: null,
      lastLiar: "",
      winner: "",
      note: "",
      modus: modus,
      stufe: modus === "bot" ? stufe : "",
      wurf: null,
      revealNr: 0
    };
    mxNeueRunde(g, 0);
    g.note = modus === "bot"
      ? "Du spielst gegen " + spieler[1].name + " und " + spieler[2].name + " (" + stufe + ")."
      : "Alle geben das Gerät weiter und würfeln geheim.";
    return g;
  }

  function mxNeueRunde(g, start) {
    g.runde++;
    g.ansage = null;
    g.ansageVon = "";
    g.ansageVonName = "";
    g.dice = null;
    g.diceOwner = "";
    g.wurf = null;
    g.phase = "wurf";
    g.current = start;
  }

  function finde(g, id) {
    for (let i = 0; i < g.players.length; i++) if (g.players[i].id === id) return i;
    return -1;
  }

  function aktiveSpieler(g) {
    return g.players.filter((p) => !p.out).length;
  }

  function naechsterAktiver(g, ab) {
    for (let i = 1; i <= g.players.length; i++) {
      const k = (ab + i) % g.players.length;
      if (!g.players[k].out) return k;
    }
    return ab;
  }

  function rang(c) {
    if (!c) return -1;
    if (c.hoch === 2 && c.tief === 1) return 1000;
    if (c.hoch === c.tief) return 500 + c.hoch;
    return c.hoch * 10 + c.tief;
  }
  function comboText(c) { return c ? c.hoch + "-" + c.tief : "—"; }
  // Der Standardname „Du“ bekommt die zweite Person; alle anderen Namen die dritte.
  function satzMit(name, duForm, erForm) {
    return name === "Du" ? duForm : (name || "Jemand") + " " + erForm;
  }
  function istMax(c) { return !!c && c.hoch === 2 && c.tief === 1; }
  function gueltig(c) {
    return !!c && Number.isInteger(c.hoch) && Number.isInteger(c.tief) &&
      c.hoch >= 1 && c.hoch <= 6 && c.tief >= 1 && c.tief <= 6 && c.hoch >= c.tief;
  }
  function combo(a, b) { return { hoch: Math.max(a, b), tief: Math.min(a, b) }; }

  function alleCombos() {
    const liste = [];
    for (let h = 1; h <= 6; h++) for (let t = 1; t <= h; t++) liste.push({ hoch: h, tief: t });
    return liste.sort((a, b) => rang(a) - rang(b));
  }
  const COMBOS = alleCombos();
  function naechsteCombo(c) {
    const r = rang(c);
    for (const k of COMBOS) if (rang(k) > r) return k;
    return null;
  }
  function vorschlagFuer(stehend) {
    if (!stehend) return { hoch: 6, tief: 5 };
    return naechsteCombo(stehend);
  }

  function aktivesSpiel() { return online ? onlineGame : spiel; }
  function aktuellerSpieler(g) {
    const s = g || aktivesSpiel();
    if (!s || !Array.isArray(s.players) || !s.players.length) return null;
    return s.players[s.current] || null;
  }
  function binIchDran() {
    const g = aktivesSpiel();
    const p = aktuellerSpieler(g);
    if (!g || !p) return false;
    if (online) return !!onlineInfo && p.id === onlineInfo.id;
    if (spiel && spiel.modus === "lokal") return !uebergabeOffen;
    return spiel && p.id === "p0";
  }
  function darfHandeln() {
    return !pausiert && !onlineAusstehend && !!aktivesSpiel() &&
      aktivesSpiel().status === "active" && binIchDran();
  }

  function sichtbareWuerfel() {
    const g = aktivesSpiel();
    if (!g) return null;
    if (online) {
      if (onlineInfo && g.diceOwner === onlineInfo.id && Array.isArray(g.dice) && g.dice.length === 2) {
        return g.dice.slice(0, 2);
      }
      return null;
    }
    if (!spiel || uebergabeOffen || spiel.phase !== "ansage") return null;
    if (spiel.diceOwner && spiel.dice && spiel.dice.length === 2) return spiel.dice.slice(0, 2);
    return null;
  }

  function setzeVorschlag() {
    const w = sichtbareWuerfel();
    if (!w) return;
    const g = aktivesSpiel();
    if (!g) return;
    const eigen = combo(w[0], w[1]);
    const start = (!g.ansage || rang(eigen) > rang(g.ansage)) ? eigen : vorschlagFuer(g.ansage);
    if (start) {
      $("aHoch").value = String(start.hoch);
      $("aTief").value = String(start.tief);
    }
  }

  function ansageAuswahl() {
    const a = Number($("aHoch").value) || 1;
    const b = Number($("aTief").value) || 1;
    return combo(a, b);
  }

  // --------------------------------------------------------------- lokale Regeln
  function wurfIntern() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (spiel.phase !== "wurf") return fehler("aktion-nicht-erlaubt");
    if (spiel.ansage && istMax(spiel.ansage)) return fehler("aktion-nicht-erlaubt");
    const a = 1 + Math.floor(Math.random() * 6);
    const b = 1 + Math.floor(Math.random() * 6);
    spiel.wurf = [a, b];
    spiel.dice = [a, b];
  if (typeof TGSound !== "undefined") { try { TGSound.wuerfel(2); } catch (e) { /* Ton ist Beiwerk */ } }
    spiel.diceOwner = spiel.players[spiel.current].id;
    spiel.phase = "ansage";
    spiel.note = satzMit(spiel.players[spiel.current].name, "Du hast", "hat") + " gewürfelt und überlegt.";
    tick++;
    setzeVorschlag();
    render();
    const feld = $("wuerfelFeld");
    if (feld && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      feld.classList.add("rollt");
      setTimeout(() => feld.classList.remove("rollt"), 520);
    }
    return ok({ Wurf: comboText(combo(a, b)) });
  }

  function sageIntern(c) {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (spiel.phase !== "ansage" || spiel.diceOwner !== spiel.players[spiel.current].id) {
      return fehler("aktion-nicht-erlaubt");
    }
    if (!gueltig(c)) return fehler("ansage-ungueltig");
    if (spiel.ansage && rang(c) <= rang(spiel.ansage)) return fehler("ansage-zu-niedrig");
    spiel.ansage = { hoch: c.hoch, tief: c.tief };
    spiel.ansageVon = spiel.players[spiel.current].id;
    spiel.ansageVonName = spiel.players[spiel.current].name;
    spiel.dice = null;
    spiel.diceOwner = "";
    spiel.phase = "wurf";
    spiel.current = naechsterAktiver(spiel, spiel.current);
    tick++;
    spiel.note = satzMit(spiel.ansageVonName, "Du sagst", "sagt") + " " + comboText(spiel.ansage) + " an. " +
      satzMit(spiel.players[spiel.current].name, "Du bist", "ist") + " dran.";
    render();
    if (spiel.modus === "lokal") zeigeUebergabe();
    else planeBot();
    return ok({ ansage: { hoch: spiel.ansage.hoch, tief: spiel.ansage.tief } });
  }

  function aufdeckenIntern() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (spiel.phase !== "wurf") return fehler("aktion-nicht-erlaubt");
    if (!spiel.ansage || !spiel.ansageVon) return fehler("keine-ansage");
    if (spiel.ansageVon === spiel.players[spiel.current].id) return fehler("aktion-nicht-erlaubt");
    if (!spiel.wurf || spiel.wurf.length !== 2) return fehler("keine-ansage");

    const echt = combo(spiel.wurf[0], spiel.wurf[1]);
    const angesagt = { hoch: spiel.ansage.hoch, tief: spiel.ansage.tief };
    const gelogen = !(echt.hoch === angesagt.hoch && echt.tief === angesagt.tief);
    let verlierer = gelogen ? spiel.ansageVon : spiel.players[spiel.current].id;
    let vIdx = finde(spiel, verlierer);
    if (vIdx < 0) return fehler("aktion-nicht-erlaubt");

    spiel.players[vIdx].euro--;
    if (spiel.players[vIdx].euro <= 0) {
      spiel.players[vIdx].euro = 0;
      spiel.players[vIdx].out = true;
    }
    spiel.revealNr++;
    spiel.reveal = {
      nr: spiel.revealNr,
      vonId: spiel.ansageVon,
      vonName: spiel.ansageVonName,
      angesagt: angesagt,
      gewuerfelt: echt,
      gelogen: gelogen,
      aufdecker: spiel.players[spiel.current].name,
      aufdeckerId: spiel.players[spiel.current].id,
      verlierer: spiel.players[vIdx].name,
      verliererId: verlierer,
      aus: spiel.players[vIdx].out,
      euro: spiel.players[vIdx].euro
    };
    if (gelogen) spiel.lastLiar = spiel.ansageVonName;
    tick++;

    if (aktiveSpieler(spiel) <= 1) {
      const sieger = spiel.players.find((p) => !p.out);
      spiel.winner = sieger ? sieger.name : "";
      spiel.status = "finished";
      spiel.phase = "ende";
      spiel.dice = null;
      spiel.diceOwner = "";
      spiel.wurf = null;
      spiel.note = satzMit(spiel.winner, "Du gewinnst", "gewinnt") + " die Partie!";
    } else {
      let start = vIdx;
      if (spiel.players[start].out) start = naechsterAktiver(spiel, start);
      mxNeueRunde(spiel, start);
      spiel.reveal.start = spiel.players[spiel.current].name;
      spiel.note = satzMit(spiel.reveal.vonName, "Du hast", "hat") +
        (gelogen ? " gelogen. " : " die Wahrheit angesagt. ") +
        satzMit(spiel.reveal.verlierer, "Du zahlst", "zahlt") + " 1 €. Neue Runde: " +
        satzMit(spiel.reveal.start, "Du würfelst", "würfelt") + ".";
    }
    if (spiel.status === "finished") meldeEndeLokal();
    render();
    zeigeAufdeck(spiel.reveal);
    return ok();
  }

  function neueLokalePartie() {
    if (!spiel) return;
    const modus = spiel.modus;
    const stufe = spiel.stufe || wahl.stufe;
    const liste = spiel.players.map((p) => p.name);
    starteLokal(modus, stufe, spiel.players.length, liste);
  }

  // --------------------------------------------------------------- Bots
  function stufeVon(p) { return (p && p.stufe) || "mittel"; }

  function botDecktAuf(g, seat) {
    if (!g.ansage || !g.ansageVon || g.ansageVon === g.players[seat].id) return false;
    const r = rang(g.ansage);
    if (r >= 1000) return true;
    const stufe = stufeVon(g.players[seat]);
    if (stufe === "leicht") return Math.random() < 0.4;
    if (stufe === "schwer" && r >= rang({ hoch: 6, tief: 5 })) return true;
    return r >= rang({ hoch: 5, tief: 5 });
  }

  function botAnsage(g, seat) {
    if (!g.wurf || g.wurf.length !== 2) return null;
    const eigen = combo(g.wurf[0], g.wurf[1]);
    if (!g.ansage) return eigen;
    const vor = rang(g.ansage);
    if (rang(eigen) > vor) return eigen;
    const naechste = naechsteCombo(g.ansage);
    if (!naechste) return null;
    const stufe = stufeVon(g.players[seat]);
    if (stufe === "schwer") {
      for (const c of COMBOS) {
        if (rang(c) <= vor) continue;
        if (c.hoch === c.tief) continue;
        if (rang(c) - vor <= 12) return c;
        break;
      }
      return naechste;
    }
    if (stufe === "leicht" && Math.random() < 0.7) {
      const hoeher = COMBOS.filter((c) => rang(c) > vor);
      if (hoeher.length) return hoeher[Math.floor(Math.random() * hoeher.length)];
    }
    return naechste;
  }

  function botSchritt() {
    botTimer = 0;
    if (!spiel || spiel.status !== "active" || pausiert || online) return;
    if (!spiel.players[spiel.current] || !spiel.players[spiel.current].bot) return;
    if (!$("aufdeckSchleier").hidden || uebergabeOffen) return;
    const seat = spiel.current;
    if (spiel.phase === "wurf") {
      if (botDecktAuf(spiel, seat)) {
        aufdeckenIntern();
        return;
      }
      const r = wurfIntern();
      if (!r.ok) return;
      botTimer = setTimeout(() => {
        botTimer = 0;
        if (!spiel || paused() || spiel.status !== "active") return;
        const c = botAnsage(spiel, seat);
        if (c) sageIntern(c);
      }, 620);
      return;
    }
    if (spiel.phase === "ansage" && spiel.diceOwner === spiel.players[seat].id) {
      const c = botAnsage(spiel, seat);
      if (c) sageIntern(c);
    }
  }

  function planeBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (!spiel || online || pausiert || spiel.status !== "active") return;
    if (!spiel.players[spiel.current] || !spiel.players[spiel.current].bot) return;
    if (!$("aufdeckSchleier").hidden || uebergabeOffen) return;
    const stufe = stufeVon(spiel.players[spiel.current]);
    const basis = stufe === "leicht" ? 760 : stufe === "schwer" ? 500 : 600;
    botTimer = setTimeout(botSchritt, basis + Math.floor(Math.random() * 220));
  }
  function paused() { return pausiert; }

  // --------------------------------------------------------------- Start
  function starteLokal(modus, stufe, anzahl, namensliste) {
    clearTimeout(botTimer); botTimer = 0;
    clearTimeout(aufdeckTimer); aufdeckTimer = 0;
    online = false;
    onlineGame = null;
    onlineInfo = null;
    pausiert = false;
    endGemeldet = false;
    uebergabeOffen = false;
    letzterWurfSchluessel = "";
    revealNr = 0;
    letzterReveal = 0;
    tick = 0;
    $("aufdeckSchleier").hidden = true;
    $("endeSchleier").hidden = true;
    $("pauseSchleier").hidden = true;
    $("uebergabeSchleier").hidden = true;
    spiel = neuesSpiel(modus, stufe, anzahl, namensliste);
    render();
    if (modus === "lokal") zeigeUebergabe();
    else planeBot();
  }

  function start(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    let k = konfiguration;
    if (k === undefined || k === null) k = {};
    if (typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");

    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online", "namen"];
    for (const feld in k) {
      if (hat(k, feld) && erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (k.stil !== undefined && typeof k.stil !== "string") return fehler("stil-muss-text-sein");
    if (k.online !== undefined && (k.online === null || typeof k.online !== "object" || Array.isArray(k.online))) {
      return fehler("konfiguration-muss-objekt-sein");
    }
    if (k.modus !== undefined) {
      if (typeof k.modus !== "string" || (k.modus !== "bot" && k.modus !== "lokal")) return fehler("unbekannter-modus");
    }
    if (k.stufe !== undefined) {
      if (typeof k.stufe !== "string") return fehler("stufe-muss-text-sein");
      if (STUFEN.indexOf(k.stufe) < 0) return fehler("unbekannte-stufe");
    }
    if (k.spielerzahl !== undefined &&
        (!Number.isInteger(k.spielerzahl) || k.spielerzahl < 2 || k.spielerzahl > MAX_SPIELER)) {
      return fehler("spielerzahl-muss-2-bis-6-sein");
    }
    if (k.namen !== undefined) {
      if (!Array.isArray(k.namen)) return fehler("namen-muessen-liste-sein");
      for (const n of k.namen) if (typeof n !== "string") return fehler("namen-muessen-text-sein");
    }

    const nurStil = Object.keys(k).length === 1 && k.stil !== undefined;
    if (k.stil !== undefined) setzeStil(k.stil, true);
    if (nurStil) {
      render();
      return ok({ stil: stil });
    }

    if (k.online) {
      if (spiel && spiel.status === "active" && !online) return fehler("spiel-laeuft");
      starteOnline(k.online);
      return ok({ modus: "online", stil: stil, spielerzahl: onlineGame && onlineGame.players ? onlineGame.players.length : 0 });
    }

    if (online && onlineGame && onlineGame.status === "active") return fehler("spiel-laeuft");
    if (spiel && spiel.status === "active") return fehler("spiel-laeuft");

    const modus = k.modus || wahl.modus;
    const stufe = k.stufe || wahl.stufe;
    const anzahl = modus === "bot" ? 3 : (k.spielerzahl || wahl.spielerzahl);
    const liste = k.namen ? k.namen.slice() : [];
    if (liste.length === 0) liste.push(($("nameMensch").value || "Du").trim().slice(0, 18) || "Du");
    wahl.modus = modus;
    wahl.stufe = stufe;
    wahl.spielerzahl = modus === "bot" ? 3 : anzahl;
    namen = liste.slice();
    starteLokal(modus, stufe, anzahl, liste);
    return ok({ modus: modus, stufe: modus === "bot" ? stufe : "", spielerzahl: modus === "bot" ? 3 : anzahl, stil: stil });
  }

  function starteOnline(info) {
    clearTimeout(botTimer); botTimer = 0;
    clearTimeout(aufdeckTimer); aufdeckTimer = 0;
    clearTimeout(onlineAusstehendTimer); onlineAusstehendTimer = 0;
    online = true;
    onlineInfo = {
      id: String(info.id || ""),
      name: String(info.name || "Spieler"),
      marke: String(info.marke || "")
    };
    onlineGame = null;
    onlineHinweis = "";
    onlineAusstehend = false;
    onlineEndeId = "";
    spiel = null;
    pausiert = false;
    endGemeldet = false;
    uebergabeOffen = false;
    letzterReveal = 0;
    revealNr = 0;
    tick = 0;
    $("aufdeckSchleier").hidden = true;
    $("endeSchleier").hidden = true;
    $("pauseSchleier").hidden = true;
    $("uebergabeSchleier").hidden = true;
    render();
  }

  function startbildschirm() {
    if (online) return ok({ ignoriert: true });
    clearTimeout(botTimer); botTimer = 0;
    clearTimeout(aufdeckTimer); aufdeckTimer = 0;
    clearTimeout(onlineAusstehendTimer); onlineAusstehendTimer = 0;
    spiel = null;
    pausiert = false;
    endGemeldet = false;
    uebergabeOffen = false;
    revealNr = 0;
    letzterReveal = 0;
    tick = 0;
    stilExtern = false;
    setzeStil(gespeicherterStil(), false);
    $("aufdeckSchleier").hidden = true;
    $("endeSchleier").hidden = true;
    $("pauseSchleier").hidden = true;
    $("uebergabeSchleier").hidden = true;
    render();
    return ok();
  }

  function stop() { return startbildschirm(); }

  function pause() {
    if (online) return fehler("pause-nur-lokal");
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    botTimer = 0;
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (online) return fehler("pause-nur-lokal");
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    emit("weiter", { tick: tick });
    render();
    planeBot();
    return ok({ pausiert: false });
  }

  // --------------------------------------------------------------- Anzeige
  function setzeHinweis(text, art) {
    const h = $("hinweis");
    h.textContent = text || "";
    h.className = "hinweis" + (art ? " " + art : "");
  }

  function wuerfelBild(wert, klasse) {
    const b = document.createElement("div");
    b.className = "w" + (klasse ? " " + klasse : "");
    const augen = document.createElement("span");
    augen.className = "augen";
    const muster = AUGEN[wert] || [];
    for (let k = 0; k < 9; k++) {
      const p = document.createElement("i");
      p.className = muster.indexOf(k) >= 0 ? "auge an" : "auge";
      augen.appendChild(p);
    }
    b.appendChild(augen);
    b.setAttribute("aria-label", "Würfel " + wert);
    return b;
  }

  function zeigeWuerfel() {
    const feld = $("wuerfelFeld");
    feld.innerHTML = "";
    const w = sichtbareWuerfel();
    if (w) {
      feld.appendChild(wuerfelBild(w[0], "mein"));
      feld.appendChild(wuerfelBild(w[1], "mein"));
    } else {
      for (let i = 0; i < 2; i++) {
        const b = document.createElement("div");
        b.className = "w verdeckt";
        b.setAttribute("aria-label", "verdeckter Würfel");
        b.textContent = "?";
        feld.appendChild(b);
      }
    }
  }

  function renderStart() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.modus === wahl.modus ? "true" : "false");
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stufe === wahl.stufe ? "true" : "false");
    });
    document.querySelectorAll("#spielerWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.zahl) === wahl.spielerzahl ? "true" : "false");
    });
    $("stufeFeld").hidden = wahl.modus !== "bot";
    $("spielerFeld").hidden = wahl.modus !== "lokal";
    $("modusHinweis").textContent = wahl.modus === "bot"
      ? "Du gegen zwei Computer. Drei Schwierigkeitsstufen."
      : "2 bis 6 Menschen am selben Gerät. Vor jedem Zug wird übergeben.";
    $("stilFeld").hidden = stilExtern || online;
    $("btnStart").textContent = wahl.modus === "bot" ? "Gegen Computer starten" : "Am Gerät starten";
    $("startFehler").textContent = "";
  }

  function renderLobby() {
    const liste = $("lobbyListe");
    liste.innerHTML = "";
    const g = onlineGame;
    if (!g) {
      $("lobbyText").textContent = "Der Connector hält den Raum. Sobald ein Tisch offen ist, erscheint er hier.";
      $("lobbyHinweis").textContent = onlineHinweis || "Noch kein Tisch im Raum.";
      $("lobbyNeu").hidden = false;
      $("lobbyJoin").hidden = true;
      $("lobbyBereit").hidden = true;
      $("lobbyStart").hidden = true;
      $("lobbyReset").hidden = true;
      return;
    }
    const players = Array.isArray(g.players) ? g.players : [];
    $("lobbyText").textContent = "Im Spielraum – " + players.length + " von " + MAX_SPIELER + " am Tisch.";
    const ich = onlineInfo ? players.find((p) => p.id === onlineInfo.id) : null;
    $("lobbyHinweis").textContent = onlineHinweis || (g.note || "");
    players.forEach((p, i) => {
      const li = document.createElement("li");
      const nr = document.createElement("span");
      nr.className = "nr";
      nr.textContent = p.ready ? "✓" : String(i + 1);
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = p.name + (onlineInfo && p.id === onlineInfo.id ? " (Du)" : "") +
        (p.id === g.hostId ? " · Gastgeber" : "");
      const st = document.createElement("span");
      st.className = "st";
      st.textContent = p.ready ? "BEREIT" : "WARTET";
      li.append(nr, nm, st);
      liste.appendChild(li);
    });
    $("lobbyNeu").hidden = true;
    $("lobbyJoin").hidden = !!ich || players.length >= MAX_SPIELER;
    $("lobbyBereit").hidden = !ich;
    $("lobbyBereit").textContent = ich && ich.ready ? "Doch nicht bereit" : "Bereit";
    const alle = players.length >= 2 && players.every((p) => p.ready);
    $("lobbyStart").hidden = !ich || g.hostId !== onlineInfo.id;
    $("lobbyStart").disabled = !alle;
    $("lobbyStart").textContent = alle ? "Spiel starten" : "Erst alle bereit";
    $("lobbyReset").hidden = true;
  }

  function renderSpiel() {
    const g = aktivesSpiel();
    if (!g) return;
    const p = aktuellerSpieler(g);
    const ichDran = binIchDran() && g.status === "active" && !pausiert;
    $("rundeText").textContent = g.status === "finished" ? "Partie beendet" : "Runde " + g.runde;
    $("dranText").textContent = g.status === "finished" ? "Partie beendet" :
      (p ? (online && p.id === onlineInfo.id ? "Du bist dran" : satzMit(p.name, "Du bist", "ist") + " dran") : "–");
    $("dranText").classList.toggle("ich", !!ichDran);
    $("notizText").textContent = onlineHinweis || g.note || "";

    zeigeWuerfel();
    const w = sichtbareWuerfel();
    if (w) {
      const c = combo(w[0], w[1]);
      $("wurfText").innerHTML = "Dein Wurf: <b>" + comboText(c) + "</b> – das sehen nur du.";
    } else if (g.status === "active" && g.phase === "ansage") {
      $("wurfText").textContent = satzMit(p ? p.name : "Jemand", "Du hast", "hat") + " gewürfelt und überlegt.";
    } else if (g.status === "active") {
      $("wurfText").textContent = "Der Würfelbecher wartet.";
    } else {
      $("wurfText").textContent = "Die Partie ist beendet.";
    }

    const banner = $("ansageBanner");
    if (g.ansage) {
      banner.classList.remove("leer");
      $("ansageWert").textContent = comboText(g.ansage);
      $("ansageVon").textContent = "von " + (g.ansageVonName || "?");
    } else {
      banner.classList.add("leer");
      $("ansageWert").textContent = "noch keine";
      $("ansageVon").textContent = "";
    }

    const darfWurf = g.status === "active" && g.phase === "wurf" && ichDran && !(g.ansage && istMax(g.ansage));
    $("wuerfelnKnopf").disabled = !darfWurf;
    $("wuerfelnKnopf").textContent = g.phase === "ansage" && ichDran ? "Gewürfelt" : "Würfeln";

    const darfAufdecken = g.status === "active" && g.phase === "wurf" && ichDran &&
      g.ansage && g.ansageVon !== (p ? p.id : "");
    $("aufdeckenKnopf").disabled = !darfAufdecken;

    const offen = g.status === "active" && g.phase === "ansage" && ichDran;
    $("ansageWahl").hidden = !offen;
    if (offen) {
      const wahlCombo = ansageAuswahl();
      const passt = !g.ansage || rang(wahlCombo) > rang(g.ansage);
      $("ansageVorschau").textContent = comboText(wahlCombo);
      const h = $("ansageHinweis");
      if (istMax(wahlCombo) && passt) {
        h.textContent = "Mäxchen – das Höchste, was es gibt.";
        h.className = "hinweiszeile";
      } else if (!g.ansage) {
        h.textContent = "Erste Ansage dieser Runde – freie Wahl.";
        h.className = "hinweiszeile";
      } else if (!passt) {
        h.textContent = "Muss höher sein als " + comboText(g.ansage) + ".";
        h.className = "hinweiszeile schlecht";
      } else {
        h.textContent = "Höher als " + comboText(g.ansage) + " – passt.";
        h.className = "hinweiszeile";
      }
      $("weiterKnopf").disabled = !passt;
    } else {
      $("weiterKnopf").disabled = true;
    }

    $("btnPause").hidden = online;
    $("btnStop").hidden = online;
    $("btnPause").textContent = pausiert ? "Fortsetzen" : "Pause";
    $("btnPause").disabled = g.status !== "active";

    renderSpieler(g);
    setzeHinweis(onlineHinweis || "", "");
  }

  function renderSpieler(g) {
    const liste = $("spielerListe");
    liste.innerHTML = "";
    (g.players || []).forEach((p, i) => {
      const li = document.createElement("li");
      if (g.status === "active" && i === g.current) li.className = "aktiv";
      if (p.out) li.classList.add("raus");
      const marke = document.createElement("span");
      marke.className = "marke";
      marke.setAttribute("aria-hidden", "true");
      const who = document.createElement("span");
      who.className = "who";
      who.textContent = p.name;
      li.append(marke, who);
      if ((online && onlineInfo && p.id === onlineInfo.id) || (!online && g.modus === "bot" && p.id === "p0")) {
        const ich = document.createElement("span");
        ich.className = "ich";
        ich.textContent = "du";
        li.appendChild(ich);
      }
      if (p.out) {
        const raus = document.createElement("span");
        raus.className = "ich";
        raus.textContent = "raus";
        li.appendChild(raus);
      }
      const euro = document.createElement("span");
      euro.className = "euro";
      euro.textContent = p.euro + " €";
      li.appendChild(euro);
      liste.appendChild(li);
    });
    const luege = $("letzteLuege");
    if (g.lastLiar) {
      luege.hidden = false;
      luege.innerHTML = "";
      luege.append("Zuletzt gelogen: ");
      const b = document.createElement("b");
      b.textContent = g.lastLiar;
      luege.appendChild(b);
    } else {
      luege.hidden = true;
    }
  }

  function renderEnde() {
    const g = aktivesSpiel();
    if (!g || g.status !== "finished") {
      $("endeSchleier").hidden = true;
      return;
    }
    const rangListe = g.players.slice().sort((a, b) => b.euro - a.euro);
    $("endeTitel").textContent = g.winner ? satzMit(g.winner, "Du gewinnst", "gewinnt") : "Partie beendet";
    $("endeUnter").textContent = g.winner
      ? (rangListe[0] ? rangListe[0].euro + " € übrig – alle anderen sind pleite." : "")
      : "Die Partie ist zu Ende.";
    const liste = $("rangListe");
    liste.innerHTML = "";
    rangListe.forEach((p, platz) => {
      const li = document.createElement("li");
      const a = document.createElement("span");
      a.className = "platz";
      a.textContent = (platz + 1) + ".";
      const b = document.createElement("span");
      b.textContent = p.name;
      const c = document.createElement("span");
      c.className = "punkte";
      c.textContent = p.euro + " €";
      li.append(a, b, c);
      liste.appendChild(li);
    });
    $("endeNochmal").textContent = online ? "Neue Partie" : "Neue Partie";
    $("endeSchleier").hidden = false;
  }

  function render() {
    const g = aktivesSpiel();
    document.body.classList.toggle("online", online);
    $("start").hidden = !!(online || spiel);
    $("lobby").hidden = !online || !!(onlineGame && onlineGame.status !== "invited");
    $("spiel").hidden = online
      ? !(onlineGame && (onlineGame.status === "active" || onlineGame.status === "finished"))
      : !spiel;

    if (!online && !spiel) renderStart();
    if (online && (!onlineGame || onlineGame.status === "invited")) renderLobby();
    if (g && (g.status === "active" || g.status === "finished")) renderSpiel();

    $("pauseSchleier").hidden = !pausiert;
    if (g && g.status === "finished") renderEnde();
    else $("endeSchleier").hidden = true;
  }

  // --------------------------------------------------------------- Aufdecken
  function zeigeAufdeck(r) {
    if (!r) return;
    $("aufdeckSchleier").hidden = false;
    $("aufdeckTitel").textContent = r.gelogen ? "Erwischt!" : "Ehrlich gewesen";
    const feld = $("aufdeckWuerfel");
    feld.innerHTML = "";
    feld.appendChild(wuerfelBild(r.gewuerfelt.hoch));
    feld.appendChild(wuerfelBild(r.gewuerfelt.tief));
    const fazit = $("aufdeckFazit");
    fazit.className = "aufdeckFazit " + (r.gelogen ? "luege" : "ehrlich");
    fazit.textContent = satzMit(r.vonName, "Du hast", "hat") + (r.gelogen ? " gelogen." : " die Wahrheit angesagt.");
    $("aufdeckAngesagt").textContent = comboText(r.angesagt);
    $("aufdeckEcht").textContent = comboText(r.gewuerfelt);
    $("aufdeckZahler").textContent = r.verlierer + " (noch " + r.euro + " €)";
    $("aufdeckHinweis").textContent = r.aus
      ? satzMit(r.verlierer, "Du bist bei 0 € und scheidest aus.", "ist bei 0 € und scheidet aus.") +
        (r.start ? " Neue Runde – " + satzMit(r.start, "Du beginnst", "beginnt") + "." : "")
      : "Neue Runde – " + satzMit(r.start || r.verlierer, "Du beginnst", "beginnt") + ".";
    clearTimeout(aufdeckTimer);
    aufdeckTimer = setTimeout(schliesseAufdeck, 4200);
  }

  function schliesseAufdeck() {
    clearTimeout(aufdeckTimer);
    aufdeckTimer = 0;
    $("aufdeckSchleier").hidden = true;
    if (!online && spiel && spiel.status === "active") {
      if (spiel.modus === "lokal") zeigeUebergabe();
      else planeBot();
    } else if (online) {
      render();
    }
  }

  // --------------------------------------------------------------- Übergabe
  function zeigeUebergabe() {
    if (online || !spiel || spiel.status !== "active" || spiel.modus !== "lokal") return;
    const p = spiel.players[spiel.current];
    if (!p) return;
    uebergabeOffen = true;
    $("uebergabeTitel").textContent = satzMit(p.name, "Du bist", "ist") + " dran";
    const an = p.name === "Du" ? "dich" : p.name;
    const sieht = p.name === "Du" ? "du siehst" : p.name + " sieht";
    $("uebergabeText").textContent = "Gib das Gerät an " + an + ". Die anderen schauen weg – nur " + sieht + " den Wurf.";
    $("uebergabeSchleier").hidden = false;
    render();
  }

  function uebergabeWeiter() {
    if (!uebergabeOffen) return;
    uebergabeOffen = false;
    $("uebergabeSchleier").hidden = true;
    setzeHinweis("", "");
    render();
  }

  // --------------------------------------------------------------- Online
  function meldeEndeLokal() {
    if (endGemeldet || !spiel || spiel.status !== "finished") return;
    endGemeldet = true;
    const sieger = spiel.players.find((p) => p.name === spiel.winner) || null;
    const ich = spiel.players.find((p) => p.id === "p0") || null;
    emit("ende", {
      grund: ich && sieger && ich.id === sieger.id ? "gewonnen" : "verloren",
      punkte: sieger ? sieger.euro : 0,
      level: 1, levelAnzahl: 1, tick: tick,
      sieger: spiel.winner || ""
    });
  }

  function meldeEndeOnline(g) {
    if (!g || g.status !== "finished" || onlineEndeId === g.id) return;
    onlineEndeId = g.id;
    const ich = Array.isArray(g.players) && onlineInfo ? g.players.find((p) => p.id === onlineInfo.id) : null;
    emit("ende", {
      grund: g.winner && ich && g.winner === ich.name ? "gewonnen" : "verloren",
      punkte: ich ? ich.euro : 0,
      level: 1, levelAnzahl: 1, tick: tick,
      sieger: g.winner || ""
    });
  }

  function onlineAktion(name, daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    if (onlineAusstehend) return fehler("aktion-nicht-erlaubt");
    onlineAusstehend = true;
    clearTimeout(onlineAusstehendTimer);
    onlineAusstehendTimer = setTimeout(() => { onlineAusstehend = false; render(); }, 6000);
    tick++;
    emit(name, daten || {});
    render();
    return ok({ aktion: name });
  }

  function standUebernehmen(daten, hinweis) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    clearTimeout(onlineAusstehendTimer);
    onlineAusstehendTimer = 0;
    onlineAusstehend = false;
    const d = daten || {};
    onlineHinweis = typeof hinweis === "string" ? hinweis : (d.hinweis || "");
    const g = hat(d, "spiel") ? d.spiel : (hat(d, "game") ? d.game : null);
    const altId = onlineGame && onlineGame.id;
    onlineGame = g ? kopie(g) : null;
    if (!onlineGame) {
      letzterWurfSchluessel = "";
      render();
      return ok();
    }
    if (onlineGame.id !== altId) {
      letzterReveal = 0;
      revealNr = 0;
      onlineEndeId = "";
    }
    if (onlineGame.status === "finished") meldeEndeOnline(onlineGame);
    if (onlineGame.reveal && onlineGame.reveal.nr !== letzterReveal) {
      letzterReveal = onlineGame.reveal.nr;
      render();
      zeigeAufdeck(onlineGame.reveal);
      return ok();
    }
    if (onlineGame.phase === "ansage" && onlineGame.diceOwner === onlineInfo.id &&
        Array.isArray(onlineGame.dice)) {
      const schluessel = onlineGame.id + ":" + onlineGame.runde + ":" + onlineGame.dice.join(",");
      if (schluessel !== letzterWurfSchluessel) {
        letzterWurfSchluessel = schluessel;
        /* Neuer Wurf vom Server: zwei Würfel, ein Klang. */
        if (typeof TGSound !== "undefined") {
          try { TGSound.wuerfel(2); } catch (e) { /* Ton ist Beiwerk */ }
        }
        setzeVorschlag();
      }
    }
    render();
    return ok();
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    let d = daten;
    if (d === undefined) d = {};
    if (d === null || typeof d !== "object" || Array.isArray(d)) return fehler("daten-muessen-objekt-sein");

    const erlaubt = ["wurf", "roll", "ansage", "aufdecken", "uebergabe", "pause", "fortsetzen",
      "neu", "stand", "create", "beitreten", "join", "bereit", "start", "reset"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");

    if (name === "stand") return standUebernehmen(d, d.hinweis);

    if (online) {
      if (["create", "beitreten", "join", "bereit", "start", "reset"].indexOf(name) >= 0) {
        return onlineAktion(name === "join" ? "beitreten" : name, d);
      }
      if (["roll", "wurf"].indexOf(name) >= 0) return onlineAktion("roll", d);
      if (name === "ansage") {
        const c = d.ansage && typeof d.ansage === "object" ? d.ansage : d;
        if (!gueltig({ hoch: Number(c.hoch), tief: Number(c.tief) })) return fehler("ansage-ungueltig");
        return onlineAktion("ansage", { hoch: Number(c.hoch), tief: Number(c.tief) });
      }
      if (name === "aufdecken") return onlineAktion("aufdecken", d);
      if (name === "pause" || name === "fortsetzen") return fehler("pause-nur-lokal");
      return fehler("aktion-nicht-erlaubt");
    }

    if (name === "pause") return pause();
    if (name === "fortsetzen") return resume();
    if (name === "neu") return resetLokal();
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (name === "uebergabe") {
      if (spiel.modus === "lokal" && uebergabeOffen) { uebergabeWeiter(); return ok(); }
      return fehler("aktion-nicht-erlaubt");
    }
    if (!binIchDran()) return fehler("nicht-am-zug");
    if (name === "wurf" || name === "roll") return wurfIntern();
    if (name === "ansage") {
      const c = d.ansage && typeof d.ansage === "object" ? d.ansage : d;
      return sageIntern({ hoch: Number(c.hoch), tief: Number(c.tief) });
    }
    if (name === "aufdecken") return aufdeckenIntern();
    return fehler("unbekannte-aktion");
  }

  function resetLokal() {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "finished") return fehler("aktion-nicht-erlaubt");
    neueLokalePartie();
    return ok();
  }

  function einstellungen() {
    const g = aktivesSpiel();
    return {
      version: VERSION,
      modi: ["bot", "lokal"],
      modus: online ? "online" : (g && g.modus ? g.modus : wahl.modus),
      stufe: g && g.stufe ? g.stufe : wahl.stufe,
      stufen: STUFEN.slice(),
      spielerzahl: g && Array.isArray(g.players) ? g.players.length : wahl.spielerzahl,
      spielerzahlen: [2, 3, 4, 5, 6],
      stil: stil,
      stile: STILE.slice(),
      stilWahl: !stilExtern && !online
    };
  }

  function zustand() {
    const g = aktivesSpiel();
    const basis = {
      laeuft: !!g && g.status !== "invited",
      pausiert: pausiert,
      tick: tick,
      richtung: { x: 0, y: 0 },
      level: 1,
      levelAnzahl: 1,
      punkte: 0,
      extras: [],
      startbildschirm: !online && !spiel,
      spielerzahl: g && Array.isArray(g.players) ? g.players.length : wahl.spielerzahl,
      modus: online ? "online" : (g && g.modus ? g.modus : wahl.modus),
      stufe: g && g.stufe ? g.stufe : wahl.stufe,
      stil: stil,
      stilWahl: !stilExtern && !online,
      online: online,
      status: g ? g.status : (online ? "lobby" : "start"),
      runde: g ? g.runde : 0,
      phase: g ? g.phase : "",
      current: g ? g.current : -1,
      dran: g && g.players && g.players[g.current] ? g.players[g.current].name : "",
      ansage: g && g.ansage ? { hoch: g.ansage.hoch, tief: g.ansage.tief } : null,
      ansageVon: g ? (g.ansageVon || "") : "",
      ansageVonName: g ? (g.ansageVonName || "") : "",
      diceOwner: g ? (g.diceOwner || "") : "",
      dice: g && Array.isArray(g.dice) ? g.dice.slice(0, 2) : null,
      reveal: g && g.reveal ? kopie(g.reveal) : null,
      lastLiar: g ? (g.lastLiar || "") : "",
      winner: g ? (g.winner || "") : "",
      note: online ? onlineHinweis : (g ? (g.note || "") : ""),
      hostId: g ? (g.hostId || "") : "",
      uebergabe: uebergabeOffen,
      spieler: g && Array.isArray(g.players) ? g.players.map((p) => ({
        id: p.id, name: p.name, euro: p.euro, out: !!p.out, ready: !!p.ready, bot: !!p.bot
      })) : []
    };
    return basis;
  }

  // --------------------------------------------------------------- Bedienung
  function bindeBedienung() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.addEventListener("click", () => { wahl.modus = b.dataset.modus; renderStart(); });
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.addEventListener("click", () => { wahl.stufe = b.dataset.stufe; renderStart(); });
    });
    document.querySelectorAll("#spielerWahl button").forEach((b) => {
      b.addEventListener("click", () => { wahl.spielerzahl = Number(b.dataset.zahl); renderStart(); });
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        if (stilExtern) return;
        setzeStil(b.dataset.stilwahl, false);
        try { localStorage.setItem("maexchen-stil", stil); } catch (e) {}
        renderStart();
      });
    });

    $("nameMensch").addEventListener("input", () => {
      namen[0] = $("nameMensch").value;
    });

    $("btnStart").addEventListener("click", () => {
      $("startFehler").textContent = "";
      const r = start({
        modus: wahl.modus,
        stufe: wahl.stufe,
        spielerzahl: wahl.spielerzahl,
        namen: [$("nameMensch").value || "Du"]
      });
      if (!r.ok) $("startFehler").textContent = fehlerText(r);
    });

    $("btnZurueck").addEventListener("click", () => {
      if (typeof window.tgZurueck === "function") window.tgZurueck();
      else window.location.href = "../../spiele.html";
    });
    if (window.TGSpiel && TGSpiel.vollbild) {
      TGSpiel.vollbild.knopf($("btnVollbild"), { textAn: "Vollbild beenden", textAus: "Vollbild" });
    }

    $("wuerfelnKnopf").addEventListener("click", () => {
      setzeHinweis("", "");
      const r = aktion("wurf");
      if (!r.ok) setzeHinweis(fehlerText(r), "schlecht");
    });
    $("weiterKnopf").addEventListener("click", () => {
      setzeHinweis("", "");
      const r = aktion("ansage", ansageAuswahl());
      if (!r.ok) setzeHinweis(fehlerText(r), "schlecht");
    });
    $("aufdeckenKnopf").addEventListener("click", () => {
      setzeHinweis("", "");
      const r = aktion("aufdecken");
      if (!r.ok) setzeHinweis(fehlerText(r), "schlecht");
    });

    ["aHoch", "aTief"].forEach((id) => {
      const sel = $(id);
      for (let w = 6; w >= 1; w--) {
        const o = document.createElement("option");
        o.value = String(w);
        o.textContent = String(w);
        sel.appendChild(o);
      }
      sel.addEventListener("change", render);
    });
    $("aHoch").value = "6";
    $("aTief").value = "5";

    $("uebergabeWeiter").addEventListener("click", uebergabeWeiter);
    $("aufdeckWeiter").addEventListener("click", schliesseAufdeck);

    $("btnPause").addEventListener("click", () => {
      const r = pausiert ? resume() : pause();
      if (!r.ok) setzeHinweis(fehlerText(r), "schlecht");
    });
    $("btnStop").addEventListener("click", () => stop());
    $("pauseWeiter").addEventListener("click", () => resume());
    $("pauseStop").addEventListener("click", () => { resume(); stop(); });

    $("lobbyNeu").addEventListener("click", () => aktion("create"));
    $("lobbyJoin").addEventListener("click", () => aktion("beitreten"));
    $("lobbyBereit").addEventListener("click", () => aktion("bereit"));
    $("lobbyStart").addEventListener("click", () => aktion("start"));
    $("lobbyReset").addEventListener("click", () => aktion("reset"));
    $("endeNochmal").addEventListener("click", () => {
      if (online) aktion("reset");
      else {
        const r = resetLokal();
        if (!r.ok) setzeHinweis(fehlerText(r), "schlecht");
      }
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !$("pauseSchleier").hidden && !(window.TGSpiel && TGSpiel.vollbild.ist())) {
        resume();
      }
    });
  }

  function initialisiere() {
    setzeStil(gespeicherterStil(), false);
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel((wert) => {
        if (!stilExtern) {
          setzeStil(stilAusZentral(wert), false);
          if (!online && !spiel) renderStart();
        }
      });
    }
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
    version: VERSION,
    get bereit() { return bereit; },
    whenReady: function () {
      return bereit ? Promise.resolve({ ok: true, version: VERSION }) : bereitVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirm,
    stop: stop,
    pause: pause,
    resume: resume,
    aktion: aktion
  };
  Object.freeze(api);
  window.Maexchen = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
