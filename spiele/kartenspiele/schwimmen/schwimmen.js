/* 31 Schwimmen – Schnittstelle 2.0
   Regeln, Startbildschirm, Bots, Hotseat und Anzeige liegen im Spiel.
   Der Connector hält nur Raum, Kennung, Lobby und den Serverstand. */
(function () {
  "use strict";

  const VERSION = "2.0.0";
  const MAX_SPIELER = 9;
  const LEBEN = 3;
  const SUITS = ["♥", "♦", "♠", "♣"];
  const VALUES = ["7", "8", "9", "10", "B", "D", "K", "A"];
  const STILE = ["normal", "maedchen", "buben"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const PLAYER_COLORS = [
    "#e8cd8e", "#a9c3b6", "#b9e3c6", "#d9bc7c", "#cfdcc9",
    "#6f8f80", "#f1dca8", "#b6cbbd", "#e8b3a6"
  ];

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

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((aufloesen) => { bereitLoeser = aufloesen; });

  let spiel = null;
  let online = false;
  let onlineInfo = null;
  let onlineGame = null;
  let onlineHinweis = "";
  let onlineEndeId = "";
  let pausiert = false;
  let tick = 0;
  let endGemeldet = false;
  let botTimer = 0;
  let stil = "normal";
  let stilExtern = false;
  let wahl = { modus: "bot", stufe: "mittel", spielerzahl: 3 };
  let auswahl = { hand: -1, tisch: -1 };

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }
  function kopie(wert) { return JSON.parse(JSON.stringify(wert)); }

  function fehlerText(r) {
    if (!r) return "Unbekannter Fehler.";
    if (r.text) return r.text;
    const texte = {
      "spiel-nicht-bereit": "Das Spiel ist noch nicht bereit.",
      "spiel-laeuft": "Es läuft schon eine Partie. Beende sie zuerst.",
      "spiel-laeuft-nicht": "Es läuft gerade keine Partie.",
      "unbekanntes-feld": "Unbekannte Einstellung.",
      "konfiguration-muss-objekt-sein": "Die Konfiguration muss ein Objekt sein.",
      "daten-muessen-objekt-bein": "Die Daten müssen ein Objekt sein.",
      "daten-muessen-objekt-sein": "Die Daten müssen ein Objekt sein.",
      "stil-muss-text-sein": "Die Ansicht muss Text sein.",
      "unbekannter-modus": "Diesen Spielmodus gibt es nicht.",
      "stufe-muss-text-sein": "Die Schwierigkeit muss Text sein.",
      "unbekannte-stufe": "Diese Schwierigkeit gibt es nicht.",
      "spielerzahl-muss-2-bis-9-sein": "Es spielen 2 bis 9 Menschen mit.",
      "namen-muessen-liste-sein": "Die Namen müssen eine Liste sein.",
      "namen-muessen-text-sein": "Jeder Name muss Text sein.",
      "nicht-am-zug": "Du bist gerade nicht am Zug.",
      "ungueltige-karte": "Wähle eine Handkarte und eine Tischkarte.",
      "klopfrunde-laeuft": "Es wird schon geklopft.",
      "aktion-nicht-erlaubt": "Diese Aktion ist hier nicht erlaubt.",
      "unbekannte-aktion": "Diese Aktion gibt es nicht.",
      "pause-nur-lokal": "Pause gibt es nur am Gerät und gegen den Computer.",
      "online-nicht-verfuegbar": "Der Online-Stand ist noch nicht da."
    };
    return texte[r.fehler] || "Die Aktion ist fehlgeschlagen.";
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("schwimmen:" + name, { detail: detail || {} }));
    } catch (e) { /* Ein älterer Browser ohne CustomEvent darf das Spiel nicht stoppen. */ }
  }

  function stilAusZentral(wert) {
    if (wert === "maedchen" || wert === "buben") return wert;
    return "normal";
  }

  function setzeStil(wert, extern) {
    const neu = stilAusZentral(wert);
    stil = neu;
    if (neu === "normal") document.documentElement.removeAttribute("data-stil");
    else document.documentElement.setAttribute("data-stil", neu);
    if (extern) stilExtern = true;
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
  }

  function farbe(i) { return PLAYER_COLORS[i % PLAYER_COLORS.length]; }

  function mischen(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function neuesDeck() {
    const karten = [];
    for (const suit of SUITS) {
      for (const value of VALUES) karten.push({ suit: suit, value: value });
    }
    return mischen(karten);
  }

  function kartenPunkte(karte) {
    if (!karte) return 0;
    if (karte.value === "A") return 11;
    if (karte.value === "K" || karte.value === "D" || karte.value === "B") return 10;
    return Number(karte.value) || 0;
  }

  function handPunkte(hand) {
    if (!Array.isArray(hand) || !hand.length) return 0;
    if (hand.length === 3 && hand.every((c) => c.value === hand[0].value)) return 30.5;
    let best = 0;
    for (const suit of SUITS) {
      const summe = hand.filter((c) => c.suit === suit)
        .reduce((sum, c) => sum + kartenPunkte(c), 0);
      if (summe > best) best = summe;
    }
    return best;
  }

  function punkteText(punkte) {
    return punkte === 30.5 ? "30½" : String(punkte);
  }

  function kartenKopie(karten) {
    return Array.isArray(karten) ? karten.map((c) => ({ suit: c.suit, value: c.value })) : [];
  }

  function istFeuer(hand) {
    return Array.isArray(hand) && hand.length === 3 && hand.every((c) => c.value === "A");
  }

  function leseNamen(namen, anzahl, modus) {
    const liste = Array.isArray(namen) ? namen : [];
    const ergebnis = [];
    for (let i = 0; i < anzahl; i++) {
      let name = typeof liste[i] === "string" ? liste[i].trim() : "";
      if (!name) name = modus === "bot" && i === 0 ? "Du" : "Spieler " + (i + 1);
      ergebnis.push(name.slice(0, 18));
    }
    return ergebnis;
  }

  function neueSpieler(modus, anzahl, namen) {
    const liste = [];
    if (modus === "bot") {
      const namenBot = leseNamen(namen, 1, "bot");
      const botName = botNamenZiehen(1, namenBot)[0] || "Klappstuhl";
      liste.push({ id: "mensch", name: namenBot[0], lives: LEBEN, hand: [], out: false, bot: false, ready: false });
      liste.push({ id: "computer-1", name: botName, lives: LEBEN, hand: [], out: false, bot: true, ready: false });
      return liste;
    }
    const namenLokal = leseNamen(namen, anzahl, "lokal");
    for (let i = 0; i < anzahl; i++) {
      liste.push({ id: "mensch-" + (i + 1), name: namenLokal[i], lives: LEBEN, hand: [], out: false, bot: false, ready: false });
    }
    return liste;
  }

  function naechsterAktiver(von) {
    if (!spiel || !spiel.spieler.length) return von;
    let index = von;
    for (let i = 0; i < spiel.spieler.length; i++) {
      index = (index + spiel.direction + spiel.spieler.length) % spiel.spieler.length;
      if (!spiel.spieler[index].out) return index;
    }
    return von;
  }

  function aktive() {
    return spiel ? spiel.spieler.filter((p) => !p.out).length : 0;
  }

  function botGrenze(stufe) {
    if (stufe === "leicht") return 21;
    if (stufe === "schwer") return 26;
    return 24;
  }

  function starteLokal(modus, stufe, anzahl, namen) {
    clearTimeout(botTimer);
    botTimer = 0;
    online = false;
    onlineInfo = null;
    onlineGame = null;
    onlineHinweis = "";
    onlineEndeId = "";
    pausiert = false;
    endGemeldet = false;
    stilExtern = false;
    tick = 0;
    auswahl = { hand: -1, tisch: -1 };
    spiel = {
      modus: modus,
      stufe: stufe,
      spieler: neueSpieler(modus, anzahl, namen),
      deck: [],
      table: [],
      current: 0,
      direction: 1,
      passes: 0,
      finalTurns: -1,
      round: 0,
      status: "playing",
      note: "",
      result: [],
      log: [],
      winner: ""
    };
    bereiteRunde(true);
  }

  function bereiteRunde(erste) {
    if (!spiel) return;
    spiel.deck = neuesDeck();
    spiel.table = [];
    spiel.passes = 0;
    spiel.finalTurns = -1;
    spiel.result = [];
    spiel.log = [];
    spiel.winner = "";
    spiel.status = "playing";
    if (erste) spiel.round = 1;
    else spiel.round += 1;
    spiel.spieler.forEach((p) => { p.hand = []; });
    for (let n = 0; n < 3; n++) {
      for (const p of spiel.spieler) {
        if (!p.out) p.hand.push(spiel.deck.pop());
      }
    }
    for (let n = 0; n < 3; n++) {
      if (spiel.deck.length) spiel.table.push(spiel.deck.pop());
    }
    if (!spiel.spieler[spiel.current] || spiel.spieler[spiel.current].out) {
      spiel.current = naechsterAktiver(spiel.current);
    }
    const dran = spiel.spieler[spiel.current];
    spiel.note = dran.name + " beginnt.";
    spiel.log.push("Runde " + spiel.round + " – " + spiel.note);
    auswahl = { hand: -1, tisch: -1 };
    render();
    if (spiel.modus === "lokal") zeigeUebergabe();
    planeBot();
  }

  function zeigeUebergabe() {
    if (!spiel || online || spiel.modus !== "lokal" || spiel.status !== "playing" || pausiert) return;
    const p = spiel.spieler[spiel.current];
    if (!p) return;
    const letzte = spiel.log.slice(-2).reverse();
    $("turnTitle").textContent = spiel.finalTurns >= 0 ? "Letzter Durchgang" : "Spielerwechsel";
    $("turnText").textContent = "Bitte gib das Gerät an " + p.name +
      " weiter. Erst dann die Karten ansehen." +
      (letzte.length ? "\n\nZuletzt: " + letzte.join(" · ") : "");
    $("turnScreen").hidden = false;
  }

  function darfHandeln() {
    if (!spiel || spiel.status !== "playing" || pausiert) return false;
    if (spiel.modus === "bot") return spiel.current === 0;
    return true;
  }

  function pruefeZug(alsBot) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "playing") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt", { text: "Die Partie ist pausiert." });
    const p = spiel.spieler[spiel.current];
    if (!p) return fehler("spiel-laeuft-nicht");
    if (alsBot && !p.bot) return fehler("nicht-am-zug");
    if (!alsBot && spiel.modus === "bot" && spiel.current !== 0) return fehler("nicht-am-zug");
    return ok();
  }

  function tauscheEine(handIndex, tischIndex, alsBot) {
    const pruefung = pruefeZug(alsBot);
    if (!pruefung.ok) return pruefung;
    if (!Number.isInteger(handIndex) || !Number.isInteger(tischIndex)) {
      return fehler("ungueltige-karte");
    }
    const p = spiel.spieler[spiel.current];
    if (handIndex < 0 || handIndex >= p.hand.length ||
        tischIndex < 0 || tischIndex >= spiel.table.length) {
      return fehler("ungueltige-karte");
    }
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    const alteHand = p.hand[handIndex];
    p.hand[handIndex] = spiel.table[tischIndex];
    spiel.table[tischIndex] = alteHand;
    spiel.passes = 0;
    auswahl = { hand: -1, tisch: -1 };
    spiel.note = p.name + " tauscht eine Karte.";
    spiel.log.push(spiel.note);
    tick++;
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    if (handPunkte(p.hand) === 31) {
      beendeRunde(p.name + " hat 31 Punkte erreicht!");
      return ok({ punkte: 31 });
    }
    zugWeiter();
    return ok({ punkte: handPunkte(p.hand) });
  }

  function tauscheAlle(alsBot) {
    const pruefung = pruefeZug(alsBot);
    if (!pruefung.ok) return pruefung;
    const p = spiel.spieler[spiel.current];
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    const alteHand = p.hand;
    p.hand = spiel.table;
    spiel.table = alteHand;
    spiel.passes = 0;
    auswahl = { hand: -1, tisch: -1 };
    spiel.note = p.name + " tauscht alle drei Karten.";
    spiel.log.push(spiel.note);
    tick++;
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    if (handPunkte(p.hand) === 31) {
      beendeRunde(p.name + " hat 31 Punkte erreicht!");
      return ok({ punkte: 31 });
    }
    zugWeiter();
    return ok({ punkte: handPunkte(p.hand) });
  }

  function schiebe(alsBot) {
    const pruefung = pruefeZug(alsBot);
    if (!pruefung.ok) return pruefung;
    const p = spiel.spieler[spiel.current];
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    spiel.passes++;
    auswahl = { hand: -1, tisch: -1 };
    spiel.note = p.name + " schiebt.";
    spiel.log.push(spiel.note);
    if (spiel.passes >= aktive()) {
      if (spiel.deck.length < 3) {
        spiel.deck = mischen([...spiel.deck, ...spiel.table]);
        spiel.table = [];
      }
      if (spiel.deck.length >= 3) {
        spiel.table = [];
        for (let i = 0; i < 3; i++) spiel.table.push(spiel.deck.pop());
        spiel.note = "Alle schieben – neue Tischkarten.";
      } else {
        spiel.table = [];
        spiel.note = "Alle schieben – der Stapel ist leer.";
      }
      spiel.log.push(spiel.note);
      spiel.passes = 0;
    }
    tick++;
    zugWeiter();
    return ok();
  }

  function klopfe(alsBot) {
    const pruefung = pruefeZug(alsBot);
    if (!pruefung.ok) return pruefung;
    if (spiel.finalTurns !== -1) return fehler("klopfrunde-laeuft");
    const p = spiel.spieler[spiel.current];
    if (istFeuer(p.hand)) {
      feuerRunde(spiel.current);
      return ok({ feuer: true });
    }
    spiel.finalTurns = aktive() - 1;
    spiel.note = p.name + " klopft – letzter Durchgang!";
    spiel.log.push(spiel.note);
    auswahl = { hand: -1, tisch: -1 };
    tick++;
    if (spiel.finalTurns === 0) {
      beendeRunde("Die Klopfrunde ist beendet.");
      return ok();
    }
    spiel.current = naechsterAktiver(spiel.current);
    render();
    if (spiel.modus === "lokal") zeigeUebergabe();
    planeBot();
    return ok();
  }

  function zugWeiter() {
    if (!spiel || spiel.status !== "playing") return;
    if (spiel.finalTurns > 0) {
      spiel.finalTurns--;
      if (spiel.finalTurns === 0) {
        beendeRunde("Die Klopfrunde ist beendet.");
        return;
      }
    }
    spiel.current = naechsterAktiver(spiel.current);
    auswahl = { hand: -1, tisch: -1 };
    render();
    if (spiel.modus === "lokal") zeigeUebergabe();
    planeBot();
  }

  function feuerRunde(sitz) {
    if (!spiel || !spiel.spieler[sitz]) return;
    const name = spiel.spieler[sitz].name;
    spiel.finalTurns = -1;
    spiel.passes = 0;
    spiel.result = [];
    auswahl = { hand: -1, tisch: -1 };
    const verloren = [];
    spiel.spieler.forEach((p, i) => {
      if (i === sitz || p.out) return;
      p.lives--;
      if (p.lives <= 0) {
        p.lives = 0;
        p.out = true;
      }
      verloren.push(p.name);
    });
    spiel.result = [
      name + " hat Feuer – drei Asse!",
      "Alle anderen verlieren ein Leben.",
      "Verloren: " + verloren.join(", ")
    ];
    spiel.log.push(name + " hat Feuer – alle anderen verlieren ein Leben.");
    if (aktive() <= 1) {
      spiel.status = "finished";
      spiel.winner = spiel.spieler.filter((p) => !p.out).map((p) => p.name)[0] || "";
      if (spiel.winner) {
        spiel.note = spiel.winner + " gewinnt das Spiel!";
        spiel.result.push("🏆 " + spiel.winner + " gewinnt das Spiel!");
      } else {
        spiel.note = "Kein Spieler ist mehr im Spiel.";
        spiel.result.push("Kein Spieler ist mehr im Spiel.");
      }
      meldeLokalesEnde();
    } else {
      spiel.status = "between";
      spiel.note = name + " hat Feuer – alle anderen verlieren ein Leben.";
    }
    render();
  }

  function beendeRunde(grund) {
    if (!spiel || spiel.status !== "playing") return;
    auswahl = { hand: -1, tisch: -1 };
    spiel.finalTurns = -1;
    spiel.passes = 0;
    let niedrigste = Infinity;
    spiel.spieler.forEach((p) => {
      if (!p.out) niedrigste = Math.min(niedrigste, handPunkte(p.hand));
    });
    const verlierer = spiel.spieler.filter((p) => !p.out && handPunkte(p.hand) === niedrigste);
    verlierer.forEach((p) => {
      p.lives--;
      if (p.lives <= 0) {
        p.lives = 0;
        p.out = true;
      }
    });
    spiel.result = [
      grund,
      "Niedrigste Punktzahl: " + punkteText(niedrigste),
      "Verloren: " + verlierer.map((p) => p.name).join(", ")
    ];
    spiel.log.push(grund + " Verloren: " + verlierer.map((p) => p.name).join(", ") +
      " (niedrigste Punktzahl " + punkteText(niedrigste) + ").");
    spiel.spieler.forEach((p) => {
      spiel.result.push(p.name + ": " + (p.out ? "ausgeschieden" : p.lives + " Leben übrig") +
        " – " + punkteText(handPunkte(p.hand)) + " Punkte");
    });
    if (aktive() <= 1) {
      spiel.status = "finished";
      spiel.winner = spiel.spieler.filter((p) => !p.out).map((p) => p.name)[0] || "";
      if (spiel.winner) {
        spiel.note = spiel.winner + " gewinnt das Spiel!";
        spiel.result.push("🏆 " + spiel.winner + " gewinnt das Spiel!");
      } else {
        spiel.note = "Kein Spieler ist mehr im Spiel.";
        spiel.result.push("Kein Spieler ist mehr im Spiel.");
      }
      meldeLokalesEnde();
    } else {
      spiel.status = "between";
      const verb = verlierer.length > 1 ? "verlieren" : "verliert";
      spiel.note = "Runde beendet – " + verlierer.map((p) => p.name).join(", ") + " " + verb + " ein Leben.";
    }
    render();
  }

  function meldeLokalesEnde() {
    if (!spiel || spiel.status !== "finished" || endGemeldet) return;
    endGemeldet = true;
    let grund = "unentschieden";
    if (spiel.winner) {
      if (spiel.modus === "bot") grund = spiel.winner === spiel.spieler[0].name ? "gewonnen" : "verloren";
      else grund = "gewonnen";
    }
    emit("ende", {
      grund: grund,
      punkte: spiel.modus === "bot" ? spiel.spieler[0].lives : (spiel.spieler.filter((p) => !p.out)[0] || {}).lives || 0,
      level: 1,
      levelAnzahl: 1,
      tick: tick,
      sieger: spiel.winner
    });
  }

  function naechsteRunde() {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "between") return fehler("aktion-nicht-erlaubt");
    spiel.current = naechsterAktiver(spiel.current);
    bereiteRunde(false);
    return ok({ runde: spiel.round });
  }

  function resetSpiel() {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (spiel.status !== "finished") return fehler("aktion-nicht-erlaubt");
    const modus = spiel.modus;
    const stufe = spiel.stufe;
    const anzahl = spiel.spieler.length;
    const namen = spiel.spieler.map((p) => p.name);
    starteLokal(modus, stufe, anzahl, namen);
    return ok({ modus: modus, stufe: stufe, spielerzahl: anzahl });
  }

  // ------------------------------------------------------------- Bot
  function botAuftrag() {
    if (!spiel || online || pausiert || spiel.status !== "playing") return null;
    const p = spiel.spieler[spiel.current];
    return p && p.bot ? spiel.current : null;
  }

  function planeBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    const sitz = botAuftrag();
    if (sitz === null) return;
    botTimer = setTimeout(() => {
      botTimer = 0;
      const auftrag = botAuftrag();
      if (auftrag === null) return;
      botSchritt(auftrag);
    }, 620);
  }

  function botSchritt(sitz) {
    if (!spiel || spiel.current !== sitz || spiel.status !== "playing" || pausiert) return;
    const p = spiel.spieler[sitz];
    if (!p || !p.bot) return;
    if (istFeuer(p.hand)) {
      feuerRunde(sitz);
      return;
    }
    const basis = handPunkte(p.hand);
    const schwelle = botGrenze(spiel.stufe);
    if (spiel.finalTurns === -1 && basis >= schwelle &&
        (spiel.stufe !== "leicht" || Math.random() < 0.6)) {
      klopfe(true);
      return;
    }
    let bestH = -1, bestT = -1, bestP = basis;
    for (let h = 0; h < p.hand.length; h++) {
      for (let t = 0; t < spiel.table.length; t++) {
        const probe = p.hand.slice();
        probe[h] = spiel.table[t];
        const punkte = handPunkte(probe);
        if (punkte > bestP) {
          bestH = h;
          bestT = t;
          bestP = punkte;
        }
      }
    }
    if (spiel.table.length === 3) {
      const alle = handPunkte(spiel.table);
      if (alle > bestP) {
        bestH = -1;
        bestT = -1;
        bestP = alle;
      }
    }
    if (bestP > basis) {
      if (bestH < 0) tauscheAlle(true);
      else tauscheEine(bestH, bestT, true);
    } else {
      schiebe(true);
    }
  }

  // ------------------------------------------------------------- Stand
  function stand() {
    if (online) {
      if (!onlineGame) return null;
      const g = onlineGame;
      return {
        seats: (Array.isArray(g.seats) ? g.seats : []).map((s) => ({
          id: s.id, name: s.name || "Spieler", count: s.count || 0,
          lives: typeof s.lives === "number" ? s.lives : 0, out: !!s.out,
          ready: !!s.ready, score: typeof s.score === "number" ? s.score : 0,
          shown: !!s.shown, cards: kartenKopie(s.cards)
        })),
        hand: kartenKopie(g.hand),
        table: kartenKopie(g.table),
        current: typeof g.current === "number" ? g.current : -1,
        mySeat: typeof g.you === "number" ? g.you : -1,
        myTurn: !!g.myTurn,
        phase: g.phase || "lobby",
        status: g.status || "invited",
        note: onlineHinweis || g.note || "",
        result: Array.isArray(g.result) ? g.result.slice() : [],
        winner: g.winner || "",
        score: typeof g.score === "number" ? g.score : 0,
        finalTurns: typeof g.finalTurns === "number" ? g.finalTurns : -1,
        deckCount: typeof g.deckCount === "number" ? g.deckCount : 0,
        log: Array.isArray(g.log) ? g.log.slice() : [],
        round: typeof g.round === "number" ? g.round : 0,
        direction: 1,
        modus: "online"
      };
    }
    if (!spiel) return null;
    const mine = spiel.spieler[spiel.current];
    const aufgedeckt = spiel.status === "between" || spiel.status === "finished";
    return {
      seats: spiel.spieler.map((p) => ({
        id: p.id, name: p.name, count: p.hand.length, lives: p.lives,
        out: p.out, ready: false, score: handPunkte(p.hand),
        shown: aufgedeckt || p.out, cards: aufgedeckt || p.out ? kartenKopie(p.hand) : []
      })),
      hand: mine ? kartenKopie(mine.hand) : [],
      table: kartenKopie(spiel.table),
      current: spiel.current,
      mySeat: spiel.modus === "bot" ? 0 : spiel.current,
      myTurn: spiel.status === "playing" && !pausiert &&
        (spiel.modus === "lokal" || spiel.current === 0),
      phase: spiel.status === "finished" ? "finished" : (spiel.status === "between" ? "between" : "playing"),
      status: spiel.status === "finished" ? "finished" : "active",
      note: spiel.note || "",
      result: spiel.result.slice(),
      winner: spiel.winner || "",
      score: mine ? handPunkte(mine.hand) : 0,
      finalTurns: spiel.finalTurns,
      deckCount: spiel.deck.length,
      log: spiel.log.slice(),
      round: spiel.round,
      direction: spiel.direction,
      modus: spiel.modus
    };
  }

  function zustand() {
    const s = stand();
    const basis = {
      laeuft: !!(spiel || onlineGame),
      pausiert: pausiert,
      tick: tick,
      level: 1,
      levelAnzahl: 1,
      punkte: s ? s.score : 0,
      extras: [],
      startbildschirm: !spiel && !online,
      spielerzahl: s ? s.seats.length : wahl.spielerzahl,
      modus: online ? "online" : (spiel ? spiel.modus : wahl.modus),
      stufe: spiel ? spiel.stufe : wahl.stufe,
      stil: stil,
      online: online,
      status: s ? s.status : (online ? "lobby" : "start"),
      you: s ? s.mySeat : -1
    };
    if (!s) return basis;
    return Object.assign(basis, s);
  }

  function einstellungen() {
    return {
      version: VERSION,
      modi: ["bot", "lokal"],
      modus: online ? "online" : wahl.modus,
      stufe: spiel ? spiel.stufe : wahl.stufe,
      stufen: STUFEN.slice(),
      spielerzahl: spiel ? spiel.spieler.length :
        (online && onlineGame && Array.isArray(onlineGame.seats) ? onlineGame.seats.length : wahl.spielerzahl),
      spielerzahlen: [2, 3, 4, 5, 6, 7, 8, 9],
      stil: stil,
      stile: STILE.slice(),
      stilWahl: !stilExtern && !online
    };
  }

  // ------------------------------------------------------------- Start
  function start(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    let konfig = konfiguration;
    if (konfig === undefined || konfig === null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) {
      return fehler("konfiguration-muss-objekt-sein");
    }
    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online", "namen"];
    for (const feld in konfig) {
      if (!hat(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined && typeof konfig.stil !== "string") return fehler("stil-muss-text-sein");
    if (konfig.namen !== undefined && !Array.isArray(konfig.namen)) return fehler("namen-muessen-liste-sein");
    if (Array.isArray(konfig.namen)) {
      for (const name of konfig.namen) {
        if (typeof name !== "string") return fehler("namen-muessen-text-sein");
      }
    }

    const nurStil = konfig.stil !== undefined && Object.keys(konfig).length === 1;
    if (nurStil) {
      setzeStil(konfig.stil, online);
      if (!spiel && !online) renderStart();
      else render();
      return ok({ stil: stil });
    }

    if (spiel && spiel.status === "playing") return fehler("spiel-laeuft");

    if (konfig.online !== undefined) {
      if (!konfig.online || typeof konfig.online !== "object" || Array.isArray(konfig.online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
      online = true;
      stilExtern = true;
      onlineInfo = kopie(konfig.online);
      onlineGame = null;
      onlineHinweis = "";
      onlineEndeId = "";
      spiel = null;
      pausiert = false;
      endGemeldet = false;
      tick = 0;
      auswahl = { hand: -1, tisch: -1 };
      render();
      return ok({ modus: "online", stil: stil });
    }

    let modus = konfig.modus !== undefined ? konfig.modus : wahl.modus;
    if (modus === "online") return fehler("unbekannter-modus");
    if (modus !== "bot" && modus !== "lokal") return fehler("unbekannter-modus");
    const stufe = konfig.stufe !== undefined ? konfig.stufe : wahl.stufe;
    if (typeof stufe !== "string") return fehler("stufe-muss-text-sein");
    if (STUFEN.indexOf(stufe) < 0) return fehler("unbekannte-stufe");
    let anzahl = konfig.spielerzahl !== undefined ? konfig.spielerzahl : wahl.spielerzahl;
    if (!Number.isInteger(anzahl) || anzahl < 2 || anzahl > MAX_SPIELER) {
      return fehler("spielerzahl-muss-2-bis-9-sein");
    }
    if (modus === "bot") anzahl = 2;
    let namen;
    if (Array.isArray(konfig.namen)) {
      namen = konfig.namen.map((n) => n.trim().slice(0, 18));
      if (modus === "lokal" && namen.length < anzahl) {
        for (let i = namen.length; i < anzahl; i++) namen.push("Spieler " + (i + 1));
      }
      if (modus === "bot" && !namen.length) namen = ["Du"];
    }
    if (konfig.stil !== undefined) setzeStil(konfig.stil, false);
    wahl.modus = modus;
    wahl.stufe = stufe;
    wahl.spielerzahl = modus === "bot" ? 3 : anzahl;
    starteLokal(modus, stufe, anzahl, namen);
    return ok({ modus: modus, stufe: stufe, spielerzahl: spiel.spieler.length, stil: stil });
  }

  function startbildschirm() {
    clearTimeout(botTimer);
    botTimer = 0;
    spiel = null;
    online = false;
    onlineInfo = null;
    onlineGame = null;
    onlineHinweis = "";
    onlineEndeId = "";
    pausiert = false;
    endGemeldet = false;
    stilExtern = false;
    tick = 0;
    auswahl = { hand: -1, tisch: -1 };
    renderStart();
    return ok();
  }

  function stop() { return startbildschirm(); }

  function pause() {
    if (online) return fehler("pause-nur-lokal");
    if (!spiel || spiel.status !== "playing") return fehler("spiel-laeuft-nicht");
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
    if (!spiel || spiel.status !== "playing") return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    emit("weiter", { tick: tick });
    render();
    if (spiel.modus === "lokal") zeigeUebergabe();
    planeBot();
    return ok({ pausiert: false });
  }

  // ------------------------------------------------------------- Online
  function standUebernehmen(daten, hinweis) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    const d = daten || {};
    onlineHinweis = typeof hinweis === "string" ? hinweis : (d.hinweis || "");
    const g = hat(d, "spiel") ? d.spiel : (hat(d, "game") ? d.game : null);
    onlineGame = g || null;
    if (g && g.status === "finished") meldeOnlineEnde(g);
    else if (!g || g.status !== "finished") onlineEndeId = "";
    render();
    return ok();
  }

  function meldeOnlineEnde(g) {
    if (!g || g.status !== "finished" || onlineEndeId === g.id) return;
    onlineEndeId = g.id;
    const seat = Array.isArray(g.seats) && typeof g.you === "number" ? g.seats[g.you] : null;
    let grund = "unentschieden";
    if (g.winner && seat) grund = g.winner === seat.name ? "gewonnen" : "verloren";
    emit("ende", {
      grund: grund,
      punkte: seat ? seat.lives : 0,
      level: 1,
      levelAnzahl: 1,
      tick: tick,
      sieger: g.winner || ""
    });
  }

  function onlineAktion(name, daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    tick++;
    emit(name, daten || {});
    return ok({ aktion: name });
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    let d = daten;
    if (d === undefined) d = {};
    if (d === null || typeof d !== "object" || Array.isArray(d)) {
      return fehler("daten-muessen-objekt-sein");
    }
    const erlaubt = ["swap", "swapall", "pass", "knock", "next", "reset", "stand",
      "create", "beitreten", "bereit", "start"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "stand") {
      if (!online) return fehler("aktion-nicht-erlaubt");
      return standUebernehmen(d, d.hinweis);
    }
    if (online) {
      if (["swap", "swapall", "pass", "knock", "next", "reset", "create", "beitreten", "bereit", "start"].indexOf(name) < 0) {
        return fehler("unbekannte-aktion");
      }
      return onlineAktion(name, d);
    }
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (name === "reset") return resetSpiel();
    if (name === "next") return naechsteRunde();
    if (name !== "swap" && name !== "swapall" && name !== "pass" && name !== "knock") {
      return fehler("unbekannte-aktion");
    }
    if (name === "swap") return tauscheEine(Number(d.handIndex), Number(d.tableIndex), false);
    if (name === "swapall") return tauscheAlle(false);
    if (name === "pass") return schiebe(false);
    return klopfe(false);
  }

  // ------------------------------------------------------------- Anzeige
  function cardElement(card) {
    const el = document.createElement("div");
    el.className = "card " + (card.suit === "♥" || card.suit === "♦" ? "red" : "black");
    const corner = document.createElement("span");
    corner.className = "corner";
    corner.textContent = card.value + card.suit;
    const rank = document.createElement("span");
    rank.className = "rank";
    rank.textContent = card.value;
    const suit = document.createElement("span");
    suit.className = "suit";
    suit.textContent = card.suit;
    el.append(corner, rank, suit);
    return el;
  }

  function escapeHTML(wert) {
    return String(wert).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function zeigeStartWahl() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.modus === wahl.modus ? "true" : "false");
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stufe === wahl.stufe ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
  }

  function renderStart() {
    $("start").hidden = false;
    $("lobby").hidden = true;
    $("spiel").hidden = true;
    $("turnScreen").hidden = true;
    $("pauseBlatt").hidden = true;
    $("stufeFeld").hidden = wahl.modus !== "bot";
    $("spielerFeld").hidden = wahl.modus !== "lokal";
    $("botNameFeld").hidden = wahl.modus !== "bot";
    $("stilFeld").hidden = stilExtern || online;
    $("btnStart").textContent = wahl.modus === "bot"
      ? "Gegen Computer starten" : "Am Gerät starten";
    $("modusHinweis").textContent = wahl.modus === "bot"
      ? "Du gegen einen Computer. Drei Schwierigkeitsstufen."
      : wahl.spielerzahl + " Menschen am selben Gerät. Das Gerät wandert nach jedem Zug weiter.";
    zeigeStartWahl();
  }

  function baueNamensfelder() {
    const box = $("namenFelder");
    if (!box) return;
    const alt = {};
    box.querySelectorAll("input").forEach((el) => { alt[el.dataset.nr] = el.value; });
    box.textContent = "";
    for (let i = 0; i < wahl.spielerzahl; i++) {
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 18;
      input.dataset.nr = String(i);
      input.value = alt[String(i)] || "Spieler " + (i + 1);
      input.setAttribute("aria-label", "Name von Spieler " + (i + 1));
      box.appendChild(input);
    }
  }

  function renderLobby() {
    $("start").hidden = true;
    $("spiel").hidden = true;
    $("lobby").hidden = false;
    $("turnScreen").hidden = true;
    $("pauseBlatt").hidden = true;

    const g = onlineGame;
    const list = $("lobbyList");
    list.textContent = "";
    if (g && Array.isArray(g.seats)) {
      g.seats.forEach((s) => {
        const row = document.createElement("div");
        row.className = "lobbyRow";
        const wer = document.createElement("div");
        wer.className = "wer";
        const name = document.createElement("span");
        name.textContent = s.name || "Spieler";
        wer.appendChild(name);
        const zusatz = document.createElement("small");
        const teile = [];
        if (s.id === (onlineInfo && onlineInfo.id)) teile.push("du");
        if (g.hostId && s.id === g.hostId) teile.push("Gastgeber");
        if (typeof s.lives === "number" && s.lives !== LEBEN) teile.push(s.lives + " Leben");
        zusatz.textContent = teile.join(" · ");
        if (zusatz.textContent) wer.appendChild(zusatz);
        row.appendChild(wer);
        const status = document.createElement("span");
        if (s.ready) {
          status.className = "ok";
          status.textContent = "BEREIT";
        } else {
          status.className = "wait";
          status.textContent = "wartet";
        }
        row.appendChild(status);
        list.appendChild(row);
      });
    }

    const me = g && Array.isArray(g.seats)
      ? g.seats.find((s) => s.id === (onlineInfo && onlineInfo.id)) : null;
    const host = !!(g && me && g.hostId === me.id);
    const alleBereit = !!(g && Array.isArray(g.seats) && g.seats.length >= 2 && g.seats.every((s) => s.ready));

    $("createButton").hidden = !!g;
    $("joinButton").hidden = !(g && g.status === "invited" && !me);
    $("readyButton").hidden = !(g && g.status === "invited" && me);
    $("readyButton").textContent = me && me.ready ? "Doch nicht bereit" : "Bereit";
    $("startButton").hidden = !(g && g.status === "invited" && host);
    $("startButton").disabled = !alleBereit;
    $("resetButton").hidden = !(g && g.status === "finished" && me);

    let text = "";
    if (!g) text = "Noch kein Tisch im Raum. Eröffne eine Runde oder tritt über die Spielkarte bei.";
    else if (g.status === "invited") {
      const bereit = g.seats.filter((s) => s.ready).length;
      text = (g.note || "") + (g.note ? " · " : "") + g.seats.length + " von 9 Plätzen belegt, " + bereit + " bereit.";
      if (host && !alleBereit) text += " Erst wenn alle bereit sind, kannst du starten.";
    } else if (g.status === "finished") text = g.note || "Die Partie ist beendet.";
    else text = g.note || "Die Partie läuft.";
    if (onlineHinweis) text = onlineHinweis + (text ? " · " + text : "");
    $("lobbyHinweis").textContent = text;
  }

  function render() {
    if (online && (!onlineGame || onlineGame.status === "invited")) {
      renderLobby();
      return;
    }
    if (!online && !spiel) {
      renderStart();
      return;
    }
    const s = stand();
    if (!s) {
      if (online) renderLobby();
      else renderStart();
      return;
    }

    $("start").hidden = true;
    $("lobby").hidden = true;
    $("spiel").hidden = false;
    $("turnScreen").hidden = online || !spiel || spiel.modus !== "lokal" || spiel.status !== "playing" ? true : $("turnScreen").hidden;
    $("pauseBlatt").hidden = !pausiert || online;
    $("btnPause").hidden = online;
    $("btnStop").hidden = online;
    $("btnPause").disabled = s.phase !== "playing" || pausiert;
    $("fehlerSpiel").textContent = "";

    if (auswahl.hand >= s.hand.length) auswahl.hand = -1;
    if (auswahl.tisch >= s.table.length) auswahl.tisch = -1;

    const players = $("players");
    players.textContent = "";
    s.seats.forEach((p, i) => {
      const div = document.createElement("div");
      div.className = "player" + (i === s.current && !p.out && s.status === "active" ? " active" : "");
      div.style.setProperty("--player-color", farbe(i));
      const strong = document.createElement("strong");
      strong.textContent = p.name;
      strong.title = p.name;
      const small = document.createElement("small");
      small.textContent = p.out ? "Ausgeschieden" : p.count + " Karten" +
        (p.shown && !p.out ? " · " + punkteText(p.score) : "");
      const lives = document.createElement("div");
      lives.className = "lives";
      lives.textContent = p.out ? "✕" : "♥" + p.lives;
      lives.title = p.out ? "ausgeschieden" : p.lives + " Leben";
      div.append(strong, small, lives);
      if (p.ready && s.status === "invited") {
        const tag = document.createElement("div");
        tag.className = "ready-tag";
        tag.textContent = "BEREIT";
        div.appendChild(tag);
      }
      players.appendChild(div);
    });

    const dran = s.seats[s.current] ? s.seats[s.current].name : "jemand";
    const ichDran = !!(s.myTurn && s.mySeat === s.current);
    const klopfrunde = s.finalTurns >= 0;
    const wertung = s.phase === "between";
    const hotseat = !online && spiel && spiel.modus === "lokal";

    let banner;
    if (s.status === "finished") banner = "SPIEL BEENDET";
    else if (wertung) banner = "RUNDE BEENDET – WERTUNG";
    else if (pausiert) banner = "PAUSE";
    else if (hotseat) banner = dran.toUpperCase() + " IST DRAN";
    else if (klopfrunde) banner = ichDran ? "LETZTER DURCHGANG – DU BIST DRAN" : "LETZTER DURCHGANG – " + dran.toUpperCase() + " IST DRAN";
    else banner = ichDran ? "DU BIST DRAN" : dran.toUpperCase() + " IST DRAN";
    $("turnBanner").textContent = banner;
    $("turnBanner").classList.toggle("you", ichDran && !wertung && s.status === "active");
    $("turnBanner").classList.toggle("knock", klopfrunde && s.status === "active" && !wertung);

    let statusText = s.note || "";
    if (pausiert) statusText = "Pause – die Partie steht.";
    else if (s.phase === "playing" && auswahl.hand >= 0 && auswahl.tisch < 0) {
      statusText = "Wähle noch eine Tischkarte zum Tauschen.";
    } else if (s.phase === "playing" && auswahl.tisch >= 0 && auswahl.hand < 0) {
      statusText = "Wähle noch eine Handkarte zum Tauschen.";
    } else if (!statusText && s.phase === "playing") {
      statusText = ichDran ? "Du bist am Zug." : dran + " ist am Zug.";
    }
    $("status").textContent = statusText;

    const log = $("log");
    log.textContent = "";
    s.log.slice(-4).reverse().forEach((zeile) => {
      const div = document.createElement("div");
      div.textContent = zeile;
      log.appendChild(div);
    });

    const center = $("centerCards");
    center.textContent = "";
    s.table.forEach((card, i) => {
      const el = cardElement(card);
      if (ichDran && s.phase === "playing" && !pausiert) {
        el.classList.add("selectable");
        if (auswahl.tisch === i) el.classList.add("selected");
        el.addEventListener("click", () => {
          auswahl.tisch = auswahl.tisch === i ? -1 : i;
          render();
        });
      }
      center.appendChild(el);
    });

    const hand = $("hand");
    hand.textContent = "";
    s.hand.forEach((card, i) => {
      const el = cardElement(card);
      if (ichDran && s.phase === "playing" && !pausiert) {
        el.classList.add("selectable");
        if (auswahl.hand === i) el.classList.add("selected");
        el.addEventListener("click", () => {
          auswahl.hand = auswahl.hand === i ? -1 : i;
          render();
        });
      }
      hand.appendChild(el);
    });

    $("deckInfo").textContent = s.deckCount ? "Noch " + s.deckCount + " Karten" : "";
    $("score").textContent = s.status === "finished"
      ? "Deine Punkte: " + punkteText(s.score) + " / 31"
      : "Deine Punkte: " + punkteText(s.score) + " / 31";

    const bedienbar = ichDran && s.phase === "playing" && !pausiert;
    $("swapOne").disabled = !(bedienbar && auswahl.hand >= 0 && auswahl.tisch >= 0);
    $("swapAll").disabled = !bedienbar;
    $("pass").disabled = !bedienbar;
    $("knock").disabled = !(bedienbar && s.finalTurns < 0);

    const aufdecken = s.phase === "between" || s.status === "finished";
    const reveal = $("reveal");
    reveal.textContent = "";
    reveal.hidden = !aufdecken || !s.seats.length;
    if (aufdecken && s.seats.length) {
      const head = document.createElement("div");
      head.className = "revealHead";
      head.textContent = s.status === "finished" ? "AUFGEDECKT – ENDSTAND" : "AUFGEDECKT – WERTUNG DER RUNDE";
      reveal.appendChild(head);
      let niedrigste = Infinity;
      s.seats.forEach((p) => { if (!p.out) niedrigste = Math.min(niedrigste, p.score); });
      s.seats.forEach((p) => {
        const verliert = !p.out && p.score === niedrigste;
        const row = document.createElement("div");
        row.className = "revealRow" + (verliert ? " loser" : "");
        const name = document.createElement("div");
        name.className = "revealName";
        name.textContent = p.name;
        const sub = document.createElement("small");
        sub.textContent = p.out ? "ausgeschieden" : p.lives + " Leben";
        name.appendChild(sub);
        const cards = document.createElement("div");
        cards.className = "revealCards";
        (p.cards || []).forEach((card) => {
          const el = cardElement(card);
          el.classList.add("mini");
          cards.appendChild(el);
        });
        if (!(p.cards || []).length) {
          const none = document.createElement("small");
          none.textContent = "keine Karten";
          cards.appendChild(none);
        }
        const score = document.createElement("div");
        score.className = "revealScore";
        score.textContent = punkteText(p.score);
        row.append(name, cards, score);
        if (verliert) {
          const tag = document.createElement("div");
          tag.className = "revealTag";
          tag.textContent = "−1 ♥";
          row.appendChild(tag);
        }
        if (istFeuer(p.cards || [])) {
          const feuer = document.createElement("div");
          feuer.className = "feuerTag";
          feuer.textContent = "🔥 FEUER";
          row.appendChild(feuer);
        }
        reveal.appendChild(row);
      });
    }

    const result = $("result");
    result.textContent = "";
    (s.result || []).forEach((zeile) => {
      const div = document.createElement("div");
      div.textContent = zeile;
      result.appendChild(div);
    });

    $("nextRound").hidden = !(s.phase === "between" && s.status === "active");
    $("newGameButton").hidden = s.status !== "finished";
    $("newGameButton").textContent = online ? "Neue Partie" : "Zum Start";
  }

  function zeigeFehler(r) {
    $("fehlerSpiel").textContent = fehlerText(r);
  }

  // ------------------------------------------------------------- Bedienung
  function bindeBedienung() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.modus = b.dataset.modus;
        if (wahl.modus === "lokal") baueNamensfelder();
        $("fehlerStart").textContent = "";
        renderStart();
      });
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.stufe = b.dataset.stufe;
        renderStart();
      });
    });
    document.querySelectorAll("#spielerWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.spielerzahl = Number(b.dataset.zahl);
        baueNamensfelder();
        renderStart();
      });
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        if (stilExtern) return;
        if (window.TGStil && TGStil.setze) {
          TGStil.setze(b.dataset.stil === "normal" ? "klassisch" : b.dataset.stil);
        }
        setzeStil(b.dataset.stil, false);
        renderStart();
      });
    });

    $("btnStart").addEventListener("click", () => {
      $("fehlerStart").textContent = "";
      const konfig = {
        modus: wahl.modus,
        stufe: wahl.stufe,
        spielerzahl: wahl.spielerzahl,
        stil: stil
      };
      if (wahl.modus === "bot") {
        konfig.namen = [$("nameMensch").value.trim() || "Du"];
      } else {
        konfig.namen = Array.from($("namenFelder").querySelectorAll("input"))
          .map((el) => el.value.trim() || "Spieler");
      }
      const r = start(konfig);
      if (!r.ok) $("fehlerStart").textContent = fehlerText(r);
    });

    $("btnPause").addEventListener("click", () => {
      const r = pause();
      if (!r.ok) zeigeFehler(r);
    });
    $("btnStop").addEventListener("click", () => stop());
    $("btnWeiterSpielen").addEventListener("click", () => {
      const r = resume();
      if (!r.ok) zeigeFehler(r);
    });
    $("btnPauseStop").addEventListener("click", () => stop());
    $("btnTurn").addEventListener("click", () => {
      $("turnScreen").hidden = true;
      render();
    });

    $("swapOne").addEventListener("click", () => {
      $("fehlerSpiel").textContent = "";
      if (online) {
        if (auswahl.hand < 0 || auswahl.tisch < 0) return;
        const handIndex = auswahl.hand, tableIndex = auswahl.tisch;
        auswahl = { hand: -1, tisch: -1 };
        onlineAktion("swap", { handIndex: handIndex, tableIndex: tableIndex });
        render();
        return;
      }
      const r = tauscheEine(auswahl.hand, auswahl.tisch, false);
      if (!r.ok) zeigeFehler(r);
    });
    $("swapAll").addEventListener("click", () => {
      $("fehlerSpiel").textContent = "";
      const r = online ? onlineAktion("swapall", {}) : tauscheAlle(false);
      if (!r.ok) zeigeFehler(r);
    });
    $("pass").addEventListener("click", () => {
      $("fehlerSpiel").textContent = "";
      const r = online ? onlineAktion("pass", {}) : schiebe(false);
      if (!r.ok) zeigeFehler(r);
    });
    $("knock").addEventListener("click", () => {
      $("fehlerSpiel").textContent = "";
      const r = online ? onlineAktion("knock", {}) : klopfe(false);
      if (!r.ok) zeigeFehler(r);
    });
    $("nextRound").addEventListener("click", () => {
      $("fehlerSpiel").textContent = "";
      const r = online ? onlineAktion("next", {}) : naechsteRunde();
      if (!r.ok) zeigeFehler(r);
    });
    $("newGameButton").addEventListener("click", () => {
      if (online) {
        $("fehlerSpiel").textContent = "";
        onlineAktion("reset", {});
        return;
      }
      stop();
    });

    $("createButton").addEventListener("click", () => onlineAktion("create", {}));
    $("joinButton").addEventListener("click", () => onlineAktion("beitreten", {}));
    $("readyButton").addEventListener("click", () => onlineAktion("bereit", {}));
    $("startButton").addEventListener("click", () => onlineAktion("start", {}));
    $("resetButton").addEventListener("click", () => onlineAktion("reset", {}));

    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!$("pauseBlatt").hidden) resume();
    });
  }

  function initialisiere() {
    const zentral = window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch";
    setzeStil(stilAusZentral(zentral), false);
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel((wert) => {
        if (!stilExtern) {
          setzeStil(stilAusZentral(wert), false);
          if ($("start").hidden === false) renderStart();
        }
      });
    }
    baueNamensfelder();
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
  window.Schwimmen = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
