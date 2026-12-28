/* ============================================================================
   MAU MAU – Spiele-Schnittstelle 2.0

   Das Spiel besitzt Regeln, Karten, Startbildschirm, Bots, Pause und
   Darstellung. Einzelspieler gegen Bots läuft vollständig lokal, ohne Tisch,
   Raum oder Netzwerk. Es ruft kein /api/ auf und liest keine Raum- oder
   Spielerkennung aus der Adresse. Online kommt der Stand ausschließlich über
   aktion("stand") herein; Absichten gehen als maumau:* an den Connector, der
   Raum und Einladung verwaltet. Eine eigene Online-Lobby gibt es nicht.

   Lokale Aktionen: ziehen, legen {index}, behalten, farbe {suit}, mau,
   erwischen, neu, regeln. Konfiguration: modus (bot|lokal), stufe, spielerzahl
   (2–4), variante (klassisch|ohne-sonder), stil, namen; online zusätzlich
   online {id,name,marke}.
   ========================================================================== */
(function () {
  "use strict";

  // Eigene Bot-Namen dieses Spiels (keine gemeinsame Datei, kein Connector).
  const BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Busenwunder|Kurvenwunder|Schürzenjäger|Lustmolch|Fummel-Vroni|Nippel-Norbert|Betthupferl|Pralle-Resi|Sitzpinkler|Pantoffelheld|Schmuddelkind|Lustknabe".split("|");
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt);
    const besetzt = new Set((belegt || []).map(n => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter(n => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName
    ? TGBotNamen.connectorName("") : "") || "Du";
  const VERSION = "2.0.0";
  const SUITS = ["♥", "♦", "♠", "♣"];
  const VALUES = ["7", "8", "9", "10", "B", "D", "K", "A"];
  const STUFEN = ["leicht", "mittel", "schwer"];
  const STILE = ["normal", "maedchen", "buben"];
  const MODI = ["bot", "lokal"];
  const VARIANTEN = ["klassisch", "ohne-sonder"];
  const FARBEN = {
    "♥": "HERZ", "♦": "KARO", "♠": "PIK", "♣": "KREUZ"
  };
  const SPIELER_FARBEN = ["#e8cd8e", "#a9c3b6", "#d9a6c7", "#9db8e8"];
  const $ = id => document.getElementById(id);

  let apiBereit = false;
  let stil = "normal";
  let stilExtern = false;
  let modus = "bot";
  let stufe = "mittel";
  let spielerzahl = 2;
  let variante = "klassisch";
  let mauKlickLaeuft = false;

  let spiel = null;
  let pausiert = false;
  let tick = 0;
  let botTimer = 0;
  let botMauVersuche = 0;
  let endeGemeldet = false;

  let onlineModus = false;
  let onlineConfig = null;
  let onlineSpiel = null;
  let onlineHinweis = "";
  let onlineEndeGemeldet = false;

  function imConnectorRahmen() {
    try { return !!(window.parent && window.parent !== window); } catch (e) { return false; }
  }
  function meldeConnector(nachricht) {
    if (!imConnectorRahmen()) return;
    try {
      const ziel = location.origin && location.origin !== "null" ? location.origin : "*";
      window.parent.postMessage(nachricht, ziel);
    } catch (e) { /* ohne Connector bleibt das Spiel lokal */ }
  }
  function onlineBeenden() {
    const warOnline = onlineModus;
    onlineModus = false;
    onlineConfig = null;
    onlineSpiel = null;
    onlineHinweis = "";
    onlineEndeGemeldet = false;
    if (warOnline) meldeConnector({ tg: "maumau", art: "lokal" });
  }

  /* ------------------------------------------------------------------ */
  /* Kleine Helfer                                                       */
  /* ------------------------------------------------------------------ */
  function fehler(code) { return { ok: false, fehler: code }; }
  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function kopie(karte) { return karte ? { suit: karte.suit, value: karte.value } : null; }
  function kopieHand(hand) { return (hand || []).map(kopie); }
  function farbeRot(suit) { return suit === "♥" || suit === "♦"; }
  function varianteNormal(wert) {
    return wert === "ohne-sonder" ? "ohne-sonder" : "klassisch";
  }
  function varianteText(wert) {
    if (varianteNormal(wert) === "ohne-sonder") {
      return "Ohne Sonderaktionen: Die 7 und die 2 sind normale Karten (kein Ziehen, kein Aussetzen). Die 8 setzt weiterhin aus, der Bube wünscht eine Farbe.";
    }
    return "Bisherige Regeln: Die 7 lässt den Nächsten zwei Karten ziehen und aussetzen, die 8 setzt aus, der Bube wünscht eine Farbe.";
  }
  function regelText(wert) {
    if (varianteNormal(wert) === "ohne-sonder") {
      return "Gleiche Farbe oder gleicher Wert ablegen. In dieser Variante sind die 7 und die 2 normale Karten: Eine 7 zieht keine Karten und setzt nicht aus, eine 2 zwingt niemanden zum Kartenziehen. Eine 8 setzt den Nächsten weiterhin aus, ein Bube wünscht eine neue Farbe.";
    }
    return "Gleiche Farbe oder gleicher Wert ablegen. Eine 7 lässt den Nächsten zwei Karten ziehen und aussetzen, eine 8 setzt den Nächsten aus, ein Bube wünscht eine neue Farbe.";
  }
  function aktualisiereRegeln(wert) {
    const p = $("regelGrund");
    if (p) p.textContent = regelText(wert);
  }
  // Zeigt oder verbirgt den MAU-Knopf. Beim Erscheinen holt er sich in den
  // sichtbaren Bereich, damit er auch auf kleinen Bildschirmen erreichbar ist.
  function mauKnopf(zeigen) {
    const b = $("mauButton");
    if (!b) return;
    const warVersteckt = b.classList.contains("hidden");
    b.classList.toggle("hidden", !zeigen);
    if (zeigen && warVersteckt) {
      try { b.scrollIntoView({ block: "nearest" }); } catch (e) { /* ok */ }
    }
  }
  function nameVonSeat(seat) {
    if (onlineSpiel && onlineSpiel.seats && onlineSpiel.seats[seat]) return onlineSpiel.seats[seat].name;
    if (spiel && spiel.players[seat]) return spiel.players[seat].name;
    return "Spieler " + (seat + 1);
  }
  function satz(name, du, er) {
    return name === "Du" ? du : name + " " + er;
  }
  function zugSatz(seat) {
    const n = spiel ? spiel.players[seat].name : nameVonSeat(seat);
    return n === "Du" ? "Du bist am Zug." : n + " ist am Zug.";
  }
  function ereignis(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("maumau:" + name, { detail: detail || {} }));
    } catch (e) { /* ohne Zuhörer läuft das Spiel weiter */ }
  }
  function theme() {
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = { normal: "#0b241d", maedchen: "#eb7bc0", buben: "#04070b" }[stil] || "#0b241d";
  }
  function stilAusZentral(wert) {
    if (wert === "maedchen" || wert === "buben") return wert;
    return "normal";
  }
  function setzeStilWert(wert, extern) {
    const neu = STILE.indexOf(wert) >= 0 ? wert : "normal";
    stil = neu;
    if (extern) stilExtern = !imConnectorRahmen();
    document.documentElement.dataset.stil = neu;
    document.documentElement.style.colorScheme = neu === "buben" ? "dark" : "light";
    document.querySelectorAll("#stilWahl button[data-stil]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.stil === neu ? "true" : "false");
    });
    const feld = $("stilFeld");
    if (feld) feld.style.display = stilExtern ? "none" : "";
    theme();
  }

  /* ------------------------------------------------------------------ */
  /* Startbildschirm                                                     */
  /* ------------------------------------------------------------------ */
  function setzeModus(neu) {
    if (neu === "online") {
      if (onlineModus && onlineSpiel && (onlineSpiel.status === "active" || onlineSpiel.status === "finished")) return;
      modus = "online";
    } else {
      if (onlineModus && onlineSpiel && (onlineSpiel.status === "active" || onlineSpiel.status === "finished")) return;
      onlineBeenden();
      modus = MODI.indexOf(neu) >= 0 ? neu : "bot";
    }
    document.querySelectorAll("#modusWahl button[data-modus]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.modus === modus ? "true" : "false");
    });
    const sf = $("stufeFeld");
    if (sf) sf.classList.toggle("hidden", modus !== "bot");
    const pf = $("spielerFeld");
    if (pf) pf.classList.toggle("hidden", modus === "online");
    const of = $("onlineFeld");
    if (of) of.classList.toggle("hidden", modus !== "online");
    const vf = $("varianteFeld");
    if (vf) vf.classList.toggle("hidden", modus === "online");
    aktualisiereStart();
  }
  function setzeStufe(neu) {
    stufe = STUFEN.indexOf(neu) >= 0 ? neu : "mittel";
    document.querySelectorAll("#stufen button[data-stufe]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.stufe === stufe ? "true" : "false");
    });
    aktualisiereStart();
  }
  function setzeSpielerzahl(neu) {
    spielerzahl = Math.min(4, Math.max(2, parseInt(neu, 10) || 2));
    document.querySelectorAll("#spielerzahl button[data-anzahl]").forEach(b => {
      b.setAttribute("aria-pressed", Number(b.dataset.anzahl) === spielerzahl ? "true" : "false");
    });
    aktualisiereStart();
  }
  function setzeVariante(neu) {
    variante = varianteNormal(neu);
    document.querySelectorAll("#regelWahl button[data-variante]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.variante === variante ? "true" : "false");
    });
    const t = $("varianteText");
    if (t) t.textContent = varianteText(variante);
    aktualisiereRegeln(variante);
  }
  function aktualisiereStart() {
    const t = $("stufeText");
    if (t) {
      t.textContent = {
        leicht: "Spielt einfach, lässt Fehler zu und erwischt ein vergessenes MAU seltener.",
        mittel: "Legt Sonderkarten überlegt, wählt die häufigste Farbe und passt auf das MAU auf.",
        schwer: "Spielt Sonderkarten gezielt gegen knappe Gegner und erwischt fast jedes vergessene MAU."
      }[stufe] || "";
    }
    const sf = $("stufeFeld");
    if (sf) sf.classList.toggle("hidden", modus !== "bot");
    const pf = $("spielerFeld");
    if (pf) pf.classList.toggle("hidden", modus === "online");
    const of = $("onlineFeld");
    if (of) of.classList.toggle("hidden", modus !== "online");
    const vf = $("varianteFeld");
    if (vf) vf.classList.toggle("hidden", modus === "online");
    const n = $("spielerzahlText");
    if (n) n.textContent = modus === "online" ? "" : (modus === "bot"
      ? "Du gegen " + (spielerzahl - 1) + " Computer."
      : spielerzahl + " Menschen am selben Gerät.");
    document.querySelectorAll("#modusWahl button[data-modus]").forEach(b => {
      b.setAttribute("aria-pressed", b.dataset.modus === modus ? "true" : "false");
    });
    const b = $("btnSolo");
    if (b) {
      if (onlineModus) b.textContent = "Mitspieler im Connector einladen";
      else if (modus === "online") b.textContent = imConnectorRahmen() ? "Mitspieler im Connector einladen" : "Online im Connector spielen";
      else b.textContent = modus === "bot" ? "Spiel starten" : "Am Gerät starten";
    }
    const ot = $("onlineText");
    if (ot) {
      if (onlineModus) {
        if (onlineSpiel && onlineSpiel.status === "invited") {
          const namen = (onlineSpiel.seats || []).map(s => s.name).filter(Boolean).join(", ");
          ot.textContent = "Warte auf Mitspieler" + (namen ? " (" + namen + ")" : "") + " …";
        } else if (onlineHinweis) ot.textContent = onlineHinweis;
        else ot.textContent = "Online gegen einen Mitspieler. Die Einladung läuft über den Connector.";
      } else if (imConnectorRahmen()) {
        ot.textContent = "Online gegen einen Mitspieler. Der Connector lädt einen Spieler aus dem Raum ein; das Spiel startet, sobald ihr zu zweit seid.";
      } else {
        ot.textContent = "Online gegen einen Mitspieler. Raum und Einladung verwaltet der Connector; das Spiel startet, sobald ihr zu zweit seid.";
      }
    }
    const sf2 = $("stilFeld");
    if (sf2) sf2.style.display = stilExtern ? "none" : "";
  }

  /* ------------------------------------------------------------------ */
  /* Lokales Spiel                                                       */
  /* ------------------------------------------------------------------ */
  function neuesDeck() {
    const deck = [];
    SUITS.forEach(suit => VALUES.forEach(value => deck.push({ suit, value })));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function karteZiehen() {
    if (!spiel) return null;
    if (!spiel.deck.length) {
      if (spiel.discard.length <= 1) return null;
      const top = spiel.discard.pop();
      spiel.deck = spiel.discard;
      spiel.discard = [top];
      for (let i = spiel.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spiel.deck[i], spiel.deck[j]] = [spiel.deck[j], spiel.deck[i]];
      }
    }
    const k = spiel.deck.pop();
    spiel.top = spiel.discard[spiel.discard.length - 1] || null;
    return k || null;
  }

  function spielbar(karte) {
    if (!spiel) return false;
    return MauMauRegeln.spielbar(karte, spiel.top, spiel.wished);
  }

  function starteLokal(cfg) {
    const neueSpielerzahl = Math.min(4, Math.max(2, cfg.spielerzahl || 2));
    const namen = [];
    if (cfg.modus === "lokal") {
      const gegeben = Array.isArray(cfg.namen) ? cfg.namen : [];
      for (let i = 0; i < neueSpielerzahl; i++) {
        const n = String(gegeben[i] || "").trim();
        namen.push(n || (i === 0 ? MENSCH_NAME : "Spieler " + (i + 1)));
      }
    } else {
      namen.push(MENSCH_NAME);
      namen.push(...botNamenZiehen(neueSpielerzahl - 1, [MENSCH_NAME]));
    }

    spiel = {
      modus: cfg.modus,
      stufe: cfg.stufe,
      variante: varianteNormal(cfg.variante),
      players: namen.map((name, i) => ({
        name: name,
        bot: cfg.modus === "bot" && i > 0,
        hand: []
      })),
      deck: neuesDeck(),
      discard: [],
      top: null,
      current: 0,
      wished: "",
      drawn: null,
      pendingMau: -1,
      pendingKarte: null,
      choosing: false,
      passOffen: cfg.modus === "lokal",
      status: "active",
      winner: "",
      note: "",
      handKarten: 5
    };

    for (const p of spiel.players) {
      for (let i = 0; i < 5; i++) {
        const k = spiel.deck.pop();
        if (k) p.hand.push(k);
      }
    }
    let erste = spiel.deck.pop();
    while (erste && !MauMauRegeln.startkarteErlaubt(erste.value, spiel.variante)) {
      spiel.deck.unshift(erste);
      erste = spiel.deck.pop();
    }
    if (erste) spiel.discard.push(erste);
    spiel.top = spiel.discard[spiel.discard.length - 1] || null;
    spiel.note = spiel.modus === "bot"
      ? spiel.players[0].name + " beginnt. Lege eine passende Karte oder ziehe."
      : spiel.players[0].name + " beginnt. Gerät weitergeben und Karten aufdecken.";

    tick = 0;
    pausiert = false;
    endeGemeldet = false;
    botMauVersuche = 0;
    clearTimeout(botTimer);
    onlineBeenden();

    $("start").classList.add("hidden");
    $("spiel").classList.remove("hidden");
    $("endScreen").classList.add("hidden");
    $("pauseScreen").classList.add("hidden");
    $("passScreen").classList.add("hidden");
    if ($("btnNeu")) $("btnNeu").textContent = "Neue Partie";
    if ($("btnStart")) $("btnStart").classList.remove("hidden");
    if (window.Kartensound) Kartensound.mischen();
    render();
    planenBots();
  }

  function menschSeat() {
    if (!spiel) return -1;
    return spiel.modus === "bot" ? 0 : spiel.current;
  }
  function istMensch(seat) {
    if (!spiel) return false;
    if (spiel.modus === "bot") return seat === 0;
    return seat >= 0 && seat < spiel.players.length;
  }
  function pruefeAmZug(vonBot) {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (spiel.passOffen) return fehler("aktion-nicht-erlaubt");
    if (!vonBot && !istMensch(spiel.current)) return fehler("aktion-nicht-erlaubt");
    return null;
  }

  function weiter(seat, text) {
    if (!spiel) return;
    spiel.current = ((seat % spiel.players.length) + spiel.players.length) % spiel.players.length;
    spiel.drawn = null;
    spiel.choosing = false;
    spiel.pendingMau = -1;
    spiel.pendingKarte = null;
    spiel.note = text || zugSatz(spiel.current);
    if (spiel.modus === "lokal") spiel.passOffen = true;
    botMauVersuche = 0;
    render();
    planenBots();
  }

  function gewonnen() {
    if (!spiel) return;
    spiel.status = "finished";
    spiel.winner = spiel.players[spiel.current].name;
    spiel.note = satz(spiel.winner, "Du legst die letzte Karte und gewinnst!", "legt die letzte Karte und gewinnt!");
    spiel.pendingMau = -1;
    spiel.pendingKarte = null;
    pausiert = false;
    clearTimeout(botTimer);
    render();
    if (!endeGemeldet) {
      endeGemeldet = true;
      const grund = spiel.modus === "bot" && spiel.current !== 0 ? "verloren" : "gewonnen";
      ereignis("ende", {
        grund: grund, punkte: 0, level: 1, levelAnzahl: 1, tick: tick,
        sieger: spiel.winner, gewinner: spiel.winner
      });
    }
  }

  function effekt(karte) {
    if (!spiel || !karte) return;
    spiel.pendingMau = -1;
    spiel.pendingKarte = null;
    if (karte.value !== "B") spiel.wished = "";
    const n = spiel.players.length;

    if (MauMauRegeln.ueberspringt(karte.value, spiel.variante)) {
      const opfer = spiel.players[(spiel.current + 1) % n];
      const zieht = MauMauRegeln.ziehtKarten(karte.value, spiel.variante);
      for (let i = 0; i < zieht; i++) {
        const k = karteZiehen();
        if (k) opfer.hand.push(k);
      }
      spiel.note = zieht
        ? satz(opfer.name, "Du ziehst zwei Karten und setzt aus.", "zieht zwei Karten und setzt aus.")
        : satz(opfer.name, "Du setzt aus.", "setzt aus.");
      weiter((spiel.current + 2) % n, spiel.note);
      return;
    }
    if (karte.value === "B") {
      spiel.choosing = true;
      spiel.wished = "";
      spiel.note = spiel.players[spiel.current].name + " wählt eine Wunschfarbe.";
      render();
      planenBots();
      return;
    }
    weiter((spiel.current + 1) % n, zugSatz((spiel.current + 1) % n));
  }

  function lokalZiehen(vonBot) {
    const p = pruefeAmZug(vonBot);
    if (p) return p;
    if (spiel.drawn) return fehler("aktion-nicht-erlaubt");
    if (spiel.choosing) return fehler("aktion-nicht-erlaubt");
    if (spiel.pendingMau >= 0) return fehler("aktion-nicht-erlaubt");

    const karte = karteZiehen();
    tick++;
    if (!karte) {
      spiel.note = "Keine Karte mehr zum Ziehen – der Zug geht weiter.";
      render();
      weiter((spiel.current + 1) % spiel.players.length, spiel.note);
      return ok();
    }
    spiel.players[spiel.current].hand.push(karte);
    spiel.drawn = karte;
    spiel.note = spielbar(karte)
      ? "Karte gezogen – du kannst sie legen oder behalten."
      : "Karte gezogen – sie passt nicht, also behalten.";
    render();
    planenBots();
    return ok({ karte: kopie(karte) });
  }

  function lokalBehalten(vonBot) {
    const p = pruefeAmZug(vonBot);
    if (p) return p;
    if (!spiel.drawn) return fehler("aktion-nicht-erlaubt");
    tick++;
    const name = spiel.players[spiel.current].name;
    spiel.note = satz(name, "Du behältst die Karte.", "behält die Karte.");
    render();
    weiter((spiel.current + 1) % spiel.players.length, spiel.note);
    return ok();
  }

  function lokalLegen(index, vonBot) {
    const p = pruefeAmZug(vonBot);
    if (p) return p;
    if (spiel.choosing) return fehler("aktion-nicht-erlaubt");
    if (spiel.pendingMau >= 0) return fehler("aktion-nicht-erlaubt");
    const idx = Number(index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= spiel.players[spiel.current].hand.length) {
      return fehler("karte-unbekannt");
    }
    const hand = spiel.players[spiel.current].hand;
    const karte = hand[idx];
    if (spiel.drawn && karte !== spiel.drawn) return fehler("nur-gezogene-karte");
    if (!spielbar(karte)) return fehler("karte-passt-nicht");

    hand.splice(idx, 1);
    spiel.discard.push(karte);
    spiel.top = karte;
    spiel.drawn = null;
    tick++;
    spiel.note = satz(spiel.players[spiel.current].name, "Du legst ", "legt ") + karte.value + karte.suit + ".";

    if (hand.length === 0) {
      gewonnen();
      return ok();
    }
    if (hand.length === 1) {
      spiel.pendingMau = spiel.current;
      spiel.pendingKarte = karte;
      spiel.note = satz(spiel.players[spiel.current].name, "Du hast nur noch eine Karte – MAU sagen!", "hat nur noch eine Karte – MAU sagen!");
      botMauVersuche = 0;
      render();
      planenBots();
      return ok({ mauNoetig: true });
    }
    effekt(karte);
    return ok();
  }

  function lokalFarbe(suit) {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    if (SUITS.indexOf(suit) < 0) return fehler("farbe-unbekannt");
    if (!spiel.choosing) return fehler("aktion-nicht-erlaubt");
    if (!istMensch(spiel.current)) return fehler("aktion-nicht-erlaubt");
    spiel.wished = suit;
    spiel.choosing = false;
    tick++;
    spiel.note = "Wunschfarbe " + suit + " " + FARBEN[suit] + ".";
    render();
    weiter((spiel.current + 1) % spiel.players.length, spiel.note);
    return ok();
  }

  function lokalMau() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (spiel.pendingMau < 0) return fehler("aktion-nicht-erlaubt");
    /* Auch der Bot muss seine eigene MAU-Ansage abschließen dürfen; sonst
       bleibt die Partie mit pendingMau auf seinem Sitz für immer stehen. */
    if (spiel.modus === "bot" && spiel.pendingMau !== 0 && !spiel.players[spiel.pendingMau].bot) {
      return fehler("aktion-nicht-erlaubt");
    }
    const karte = spiel.pendingKarte;
    const name = spiel.players[spiel.pendingMau].name;
    spiel.pendingMau = -1;
    spiel.pendingKarte = null;
    tick++;
    spiel.note = satz(name, "Du rufst MAU!", "ruft MAU!");
    render();
    if (karte) effekt(karte);
    return ok();
  }

  function lokalErwischen(vonBot) {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (spiel.pendingMau < 0) return fehler("aktion-nicht-erlaubt");
    if (!vonBot && spiel.pendingMau === 0 && spiel.modus === "bot") return fehler("aktion-nicht-erlaubt");
    const opfer = spiel.pendingMau;
    const karte = spiel.pendingKarte;
    const name = spiel.players[opfer].name;
    for (let i = 0; i < 2; i++) {
      const k = karteZiehen();
      if (k) spiel.players[opfer].hand.push(k);
    }
    spiel.pendingMau = -1;
    spiel.pendingKarte = null;
    tick++;
    spiel.note = satz(name, "Du wurdest erwischt und bekommst zwei Strafkarten.", "wurde erwischt und bekommt zwei Strafkarten.");
    render();
    if (karte) effekt(karte);
    return ok();
  }

  function lokalNeu() {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    const cfg = {
      modus: spiel.modus,
      stufe: spiel.stufe,
      spielerzahl: spiel.players.length,
      variante: spiel.variante,
      namen: spiel.players.map(p => p.name)
    };
    starteLokal(cfg);
    return ok();
  }

  function neueRundeOnline() {
    if (!onlineModus) return fehler("nur-online");
    sende("reset");
    return ok({ gesendet: true });
  }

  function botFarbe() {
    const z = {};
    for (const k of spiel.players[spiel.current].hand) z[k.suit] = (z[k.suit] || 0) + 1;
    let best = "", n = 0;
    for (const s of SUITS) {
      if ((z[s] || 0) > n) { best = s; n = z[s]; }
    }
    if (!best) best = SUITS[Math.floor(Math.random() * SUITS.length)];
    return best;
  }

  function botKarte() {
    const s = spiel;
    const hand = s.players[s.current].hand;
    const kandidaten = [];
    hand.forEach((k, i) => { if (spielbar(k)) kandidaten.push(i); });
    if (!kandidaten.length) return -1;
    if (s.stufe === "leicht") return kandidaten[Math.floor(Math.random() * kandidaten.length)];

    const anzahl = {};
    for (const k of hand) anzahl[k.suit] = (anzahl[k.suit] || 0) + 1;
    const naechster = s.players[(s.current + 1) % s.players.length];
    const knapp = naechster.hand.length <= 2;
    let best = kandidaten[0], bestWert = -1e9;

    const sonder7 = varianteNormal(s.variante) === "klassisch";
    for (const i of kandidaten) {
      const k = hand[i];
      let wert = 5;
      if (k.value === "7" && sonder7) wert = 10;
      else if (k.value === "8") wert = 8;
      else if (k.value === "B") wert = 7;
      else if (k.value === "A") wert = 6;
      if (knapp) {
        if (k.value === "7" && sonder7) wert += 6;
        if (k.value === "8") wert += 5;
      }
      if ((anzahl[k.suit] || 0) > 1) wert += anzahl[k.suit];
      else wert -= 1;
      if (s.stufe === "schwer" && k.value === "B") {
        let max = 0;
        for (const q of SUITS) max = Math.max(max, anzahl[q] || 0);
        if (max < 3) wert -= 2;
      }
      if (wert > bestWert) { best = i; bestWert = wert; }
    }
    return best;
  }

  function botSchritt() {
    if (!spiel || spiel.status !== "active" || pausiert || !istMensch(0)) return;
    if (spiel.pendingMau >= 0) return;
    if (!spiel.players[spiel.current].bot) return;
    if (spiel.choosing) {
      const farbe = botFarbe();
      spiel.wished = farbe;
      spiel.choosing = false;
      tick++;
      spiel.note = "Wunschfarbe " + farbe + " " + FARBEN[farbe] + ".";
      render();
      weiter((spiel.current + 1) % spiel.players.length, spiel.note);
      return;
    }

    if (spiel.drawn) {
      const hand = spiel.players[spiel.current].hand;
      const idx = hand.length - 1;
      if (idx >= 0 && spielbar(hand[idx])) lokalLegen(idx, true);
      else lokalBehalten(true);
      return;
    }
    const idx = botKarte();
    if (idx >= 0) lokalLegen(idx, true);
    else lokalZiehen(true);
  }

  function planenBots() {
    clearTimeout(botTimer);
    if (!spiel || spiel.status !== "active" || pausiert) return;
    const s = spiel;

    if (s.pendingMau >= 0) {
      const seat = s.pendingMau;
      const p = s.players[seat];
      if (p.bot) {
        const wartezeit = s.stufe === "leicht" ? 1300 : (s.stufe === "mittel" ? 900 : 450);
        botTimer = setTimeout(() => {
          if (spiel === s && spiel.status === "active" && !pausiert && spiel.pendingMau === seat) lokalMau();
        }, wartezeit);
        return;
      }
      const bots = s.players.some(q => q.bot);
      if (!bots) return;
      const chance = s.stufe === "leicht" ? 35 : (s.stufe === "mittel" ? 72 : 100);
      // Dem Spieler bleiben mindestens fünf Sekunden für die MAU-Ansage; erst
      // danach darf ein Bot ihn erwischen. Weitere Versuche kommen im Abstand.
      const wartezeit = botMauVersuche === 0 ? 5500 : 1200;
      botTimer = setTimeout(() => {
        if (spiel !== s || spiel.status !== "active" || pausiert || spiel.pendingMau !== seat) return;
        botMauVersuche++;
        const treffer = Math.random() * 100 < chance || botMauVersuche > 3;
        if (treffer) lokalErwischen(true);
        else planenBots();
      }, wartezeit);
      return;
    }

    if (s.choosing && s.players[s.current].bot) {
      botTimer = setTimeout(() => {
        if (spiel === s && spiel.status === "active" && !pausiert && spiel.choosing && s.players[s.current].bot) {
          const farbe = botFarbe();
          s.wished = farbe;
          s.choosing = false;
          tick++;
          s.note = "Wunschfarbe " + farbe + " " + FARBEN[farbe] + ".";
          render();
          weiter((s.current + 1) % s.players.length, s.note);
        }
      }, s.stufe === "leicht" ? 650 : (s.stufe === "mittel" ? 500 : 360));
      return;
    }

    if (s.players[s.current].bot) {
      const wartezeit = s.stufe === "leicht" ? 850 : (s.stufe === "mittel" ? 600 : 420);
      botTimer = setTimeout(() => {
        if (spiel === s && spiel.status === "active" && !pausiert) botSchritt();
      }, wartezeit);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Darstellung                                                         */
  /* ------------------------------------------------------------------ */
  function kartenElement(karte, handKarte) {
    const el = document.createElement(handKarte ? "button" : "div");
    if (handKarte) el.type = "button";
    el.className = "karte" + (farbeRot(karte.suit) ? " rot" : "") + (handKarte ? " handKarte" : "");
    el.innerHTML = TGKarten.html(karte.value, karte.suit);
    return el;
  }

  function zeichneSpieler(seats, aktiv, farben) {
    const box = $("players");
    if (!box) return;
    box.innerHTML = "";
    seats.forEach((p, i) => {
      const el = document.createElement("div");
      el.className = "player" + (i === aktiv ? " active" : "");
      el.style.setProperty("--spielerFarbe", (farben || SPIELER_FARBEN)[i % SPIELER_FARBEN.length]);
      const name = document.createElement("span");
      name.className = "playerName";
      name.textContent = p.name;
      const zahl = document.createElement("span");
      zahl.className = "playerZahl";
      zahl.textContent = p.count;
      const klein = document.createElement("small");
      klein.textContent = "Karten";
      el.append(name, zahl, klein);
      box.appendChild(el);
    });
  }

  function zeichneAblage(top, aktiv) {
    const ablage = $("discardPile");
    if (!ablage) return;
    ablage.innerHTML = "";
    ablage.classList.toggle("aktiv", !!aktiv);
    if (top) ablage.appendChild(kartenElement(top, false));
  }

  function zeichneBadge(wished, top, choosing) {
    const badge = $("suitBadge");
    if (!badge) return;
    const farbe = choosing ? "" : (wished || (top ? top.suit : ""));
    badge.classList.toggle("hidden", !farbe && !choosing);
    badge.classList.toggle("wunsch", !!wished || !!choosing);
    badge.classList.toggle("rot", farbeRot(farbe));
    if (choosing) badge.textContent = "WUNSCHFARBE WÄHLEN";
    else if (farbe) badge.textContent = (wished ? "WUNSCH " : "FARBE ") + farbe + " " + (FARBEN[farbe] || "");
    else badge.textContent = "";
  }

  function zeigeHand(localView) {
    const hand = $("hand");
    if (!hand) return;
    hand.innerHTML = "";
    if (!localView) return;

    const s = localView;
    const viewer = s.viewer;
    const p = s.spieler[viewer];
    if (!p) return;

    if (s.passOffen) {
      const n = Math.min(5, p.count);
      for (let i = 0; i < n; i++) {
        const el = document.createElement("div");
        el.className = "karte ruecken handKarte";
        el.textContent = "?";
        el.style.cursor = "default";
        el.style.opacity = ".75";
        hand.appendChild(el);
      }
      return;
    }

    p.hand.forEach((karte, i) => {
      const el = kartenElement(karte, true);
      const darf = s.playable[i] && s.aktiv && !pausiert && !s.fremd;
      if (!darf) {
        el.classList.add("aus");
        el.disabled = true;
      } else {
        el.classList.add("spielbar");
        el.addEventListener("click", () => spieleLokal("legen", { index: i }));
      }
      hand.appendChild(el);
    });
  }

  function renderLocal() {
    if (!spiel) return;
    const s = spiel;
    const viewer = s.modus === "lokal" ? s.current : 0;
    const p = s.players[viewer];
    const ichDran = s.status === "active" && s.current === viewer && istMensch(s.current);
    const farben = s.players.map((_, i) => SPIELER_FARBEN[i % SPIELER_FARBEN.length]);

    zeichneSpieler(s.players.map(q => ({ name: q.name, count: q.hand.length, bot: q.bot })), s.current, farben);
    zeichneAblage(s.top, ichDran);

    const banner = $("turnBanner");
    const dran = s.players[s.current] ? s.players[s.current].name : "jemand";
    if (banner) {
      banner.textContent = s.status === "finished"
        ? "SPIEL BEENDET"
        : (pausiert ? "PAUSE"
          : (ichDran ? "DU BIST DRAN" : (s.modus === "bot" ? dran.toUpperCase() + " ÜBERLEGT …" : dran.toUpperCase() + " IST DRAN")));
      banner.classList.toggle("du", ichDran && !pausiert);
    }

    $("drawCount").textContent = s.deck.length + " Karten";
    zeichneBadge(s.wished, s.top, s.choosing);

    const handView = {
      viewer: viewer,
      spieler: s.players.map(q => ({ name: q.name, count: q.hand.length, hand: q === p ? q.hand : [] })),
      playable: s.players[viewer].hand.map(k => spielbar(k) && s.pendingMau < 0 && !s.choosing && (!s.drawn || k === s.drawn)),
      aktiv: s.status === "active" && s.current === viewer,
      fremd: s.status !== "active" || s.current !== viewer || !istMensch(s.current),
      passOffen: s.passOffen
    };
    const titel = $("handTitle");
    if (titel) {
      titel.textContent = s.modus === "lokal"
        ? (s.passOffen ? "KARTEN VERDECKT" : "KARTEN VON " + p.name.toUpperCase())
        : "DEINE KARTEN";
    }
    zeigeHand(handView);

    const note = $("message");
    if (note) {
      note.textContent = s.note || "";
      note.classList.toggle("wichtig", !!s.note);
    }
    $("suitChoice").classList.toggle("hidden", !(s.choosing && s.current === viewer));
    $("drawButton").disabled = !(ichDran && !s.choosing && s.pendingMau < 0 && !s.drawn && !s.passOffen);
    $("keepButton").classList.toggle("hidden", !(ichDran && s.drawn && !s.passOffen));
    $("keepButton").disabled = !ichDran || pausiert;
    mauKnopf(s.pendingMau === viewer && p.hand.length === 1 && !p.bot && !s.passOffen);
    aktualisiereRegeln(s.variante);
    $("catchButton").classList.toggle("hidden", !(s.pendingMau >= 0 && !(s.modus === "bot" && s.pendingMau === 0) && !s.passOffen));
    $("catchButton").disabled = pausiert || s.status !== "active";

    $("pauseScreen").classList.toggle("hidden", !pausiert);
    $("passScreen").classList.toggle("hidden", !s.passOffen);
    if (s.passOffen && $("passTitel")) $("passTitel").textContent = p.name + " ist dran";
    $("btnPause").textContent = pausiert ? "Weiter" : "Pause";
    $("btnPause").setAttribute("aria-pressed", pausiert ? "true" : "false");

    if (s.status === "finished") {
      $("winnerName").textContent = s.winner || "Niemand";
      $("endText").textContent = "Die letzte Karte ist gelegt.";
      $("endScreen").classList.remove("hidden");
    } else {
      $("endScreen").classList.add("hidden");
    }
  }

  function renderOnline() {
    const v = onlineSpiel;
    const spielBox = $("spiel");
    if (!v || v.status === "invited") {
      spielBox.classList.add("hidden");
      $("start").classList.remove("hidden");
      $("pauseScreen").classList.add("hidden");
      $("endScreen").classList.add("hidden");
      $("passScreen").classList.add("hidden");
      modus = "online";
      aktualisiereStart();
      return;
    }

    $("start").classList.add("hidden");
    spielBox.classList.remove("hidden");
    $("passScreen").classList.add("hidden");
    $("pauseScreen").classList.toggle("hidden", !pausiert);

    const viewer = v.you;
    const hand = v.hand || [];
    const seats = (v.seats || []).map(s => ({ name: s.name, count: s.count }));
    zeichneSpieler(seats, v.current, SPIELER_FARBEN);
    zeichneAblage(v.top, v.you === v.current);
    zeichneBadge(v.wished, v.top, !!v.mustChooseSuit);

    const dran = nameVonSeat(v.current);
    const ichDran = v.status === "active" && viewer === v.current;
    const banner = $("turnBanner");
    banner.textContent = v.status === "finished"
      ? "SPIEL BEENDET"
      : (pausiert ? "PAUSE" : (ichDran ? "DU BIST DRAN" : dran.toUpperCase() + " IST DRAN"));
    banner.classList.toggle("du", ichDran && !pausiert);
    $("drawCount").textContent = (v.deckCount || 0) + " Karten";

    const titel = $("handTitle");
    titel.textContent = viewer >= 0 ? "DEINE KARTEN" : "DU SCHAUST ZU";
    const handBox = $("hand");
    handBox.innerHTML = "";
    if (viewer >= 0) {
      hand.forEach((karte, i) => {
        const el = kartenElement(karte, true);
        const darf = !!(v.playable && v.playable[i]) && ichDran && !pausiert && v.status === "active";
        if (!darf) {
          el.classList.add("aus");
          el.disabled = true;
        } else {
          el.classList.add("spielbar");
          el.addEventListener("click", () => onlineAktion("legen", { index: i }));
        }
        handBox.appendChild(el);
      });
    }

    $("suitChoice").classList.toggle("hidden", !(v.mustChooseSuit && viewer === v.current && !pausiert));
    const wartetAufMau = v.pendingMau >= 0 && v.pendingMau !== viewer;
    $("drawButton").disabled = !(ichDran && !v.drawn && !v.mustChooseSuit && !pausiert && !wartetAufMau);
    $("keepButton").classList.toggle("hidden", !(ichDran && v.drawn && !pausiert && !wartetAufMau));
    $("keepButton").disabled = !ichDran || pausiert;
    mauKnopf(v.pendingMau === viewer && viewer >= 0 && !pausiert && v.status === "active");
    $("catchButton").classList.toggle("hidden", !(v.pendingMau >= 0 && v.pendingMau !== viewer && viewer >= 0 && !pausiert));
    $("catchButton").disabled = pausiert || v.status !== "active";

    $("message").textContent = onlineHinweis || v.note || "";
    $("message").classList.toggle("wichtig", !!(onlineHinweis || v.note));
    $("btnPause").textContent = pausiert ? "Weiter" : "Pause";
    $("btnPause").setAttribute("aria-pressed", pausiert ? "true" : "false");
    $("btnStart").classList.add("hidden");

    aktualisiereRegeln(v.variante);
    if (v.status === "finished") {
      $("winnerName").textContent = v.winner || "Niemand";
      $("endText").textContent = "Die letzte Karte ist gelegt.";
      $("endScreen").classList.remove("hidden");
      $("btnNeu").textContent = "Neue Runde";
    } else {
      $("endScreen").classList.add("hidden");
    }
  }

  /* Ein Kartenklang je Zug: Ablage, wer dran ist und die Handgrößen ändern
     sich nur bei einem echten Zug. Statusabfragen liefern denselben Schlüssel. */
  function zugSchluessel() {
    if (onlineModus) {
      const v = onlineSpiel;
      if (!v) return "";
      return ["o", v.status || "", v.current, v.discard ? v.discard.length : 0,
        v.top ? v.top.value + v.top.suit : "-", v.wished || "",
        (v.seats || []).map(s => s.count).join(","), v.pendingMau, v.deckCount].join("|");
    }
    if (!spiel) return "";
    return ["l", spiel.status || "", spiel.current, spiel.discard.length,
      spiel.top ? spiel.top.value + spiel.top.suit : "-", spiel.wished || "",
      spiel.players.map(p => p.hand.length).join(","), spiel.pendingMau, spiel.deck.length].join("|");
  }

  function render() {
    if (onlineModus) renderOnline();
    else renderLocal();
    if (window.Kartensound) Kartensound.zug(zugSchluessel());
  }

  /* ------------------------------------------------------------------ */
  /* Online: Stand annehmen, Absichten senden                            */
  /* ------------------------------------------------------------------ */
  function sende(name, daten) {
    try {
      window.dispatchEvent(new CustomEvent("maumau:" + name, {
        detail: daten && typeof daten === "object" ? daten : {}
      }));
    } catch (e) { /* der Connector ist nicht da; ein lokaler Online-Stand bleibt stehen */ }
  }

  function onlineAktion(name, daten) {
    if (!onlineModus) return fehler("nur-online");
    if (pausiert && name !== "stand") return fehler("aktion-nicht-erlaubt");
    const erlaubt = ["ziehen", "legen", "behalten", "farbe", "mau", "erwischen", "reset"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    sende(name, daten || {});
    return ok({ gesendet: true });
  }

  function uebernehmen(stand) {
    if (stand !== null && stand !== undefined) {
      if (typeof stand !== "object" || Array.isArray(stand)) return fehler("stand-muss-objekt-sein");
    }
    onlineSpiel = stand || null;
    if (!onlineSpiel) onlineHinweis = "";
    if (onlineSpiel && onlineSpiel.status === "finished" && !onlineEndeGemeldet) {
      onlineEndeGemeldet = true;
      const ich = onlineSpiel.seats && onlineSpiel.seats[onlineSpiel.you];
      const sieger = onlineSpiel.winner || "";
      ereignis("ende", {
        grund: ich && ich.name === sieger ? "gewonnen" : "verloren",
        punkte: 0, level: 1, levelAnzahl: 1, tick: 0,
        sieger: sieger, gewinner: sieger
      });
    }
    if (!onlineSpiel || onlineSpiel.status !== "finished") onlineEndeGemeldet = false;
    render();
    return ok();
  }

  /* ------------------------------------------------------------------ */
  /* Schnittstelle                                                       */
  /* ------------------------------------------------------------------ */
  function apiEinstellungen() {
    return {
      version: VERSION,
      modi: ["bot", "online"],
      modus: modus,
      stufen: STUFEN.slice(),
      stufe: stufe,
      spielerzahl: spielerzahl,
      spielerzahlen: [2, 3, 4],
      variante: variante,
      varianten: VARIANTEN.slice(),
      stil: stil,
      stile: STILE.slice(),
      stilWahl: !stilExtern
    };
  }

  function apiZustand() {
    if (onlineModus) {
      const v = onlineSpiel;
      const leer = {
        laeuft: false, pausiert: pausiert, tick: 0, richtung: { x: 0, y: 0 },
        level: 1, punkte: 0, extras: [], startbildschirm: true,
        modus: "online", stufe: stufe, stil: stil, phase: "online-start",
        amZug: -1, spieler: [], hand: [], playable: [], top: null,
        deckCount: 0, wished: "", drawn: null, pendingMau: -1,
        winner: "", status: "invited", note: onlineHinweis, mustChooseSuit: false,
        variante: "klassisch", you: -1, online: true
      };
      if (!v) return Object.assign(leer, { online: true });
      return {
        laeuft: v.status === "active",
        pausiert: pausiert,
        tick: 0,
        richtung: { x: 0, y: 0 },
        level: 1,
        punkte: 0,
        extras: (v.seats || []).map(s => ({ name: s.name, count: s.count })),
        startbildschirm: v.status === "invited",
        modus: "online",
        stufe: stufe,
        stil: stil,
        phase: v.status === "invited" ? "online-start" : (v.phase || "playing"),
        amZug: v.current,
        spieler: (v.seats || []).map(s => ({ id: s.id, name: s.name, count: s.count })),
        hand: kopieHand(v.hand),
        playable: (v.playable || []).slice(),
        top: kopie(v.top),
        deckCount: v.deckCount || 0,
        wished: v.wished || "",
        drawn: kopie(v.drawn),
        pendingMau: v.pendingMau,
        winner: v.winner || "",
        status: v.status,
        note: onlineHinweis || v.note || "",
        mustChooseSuit: !!v.mustChooseSuit,
        variante: varianteNormal(v.variante),
        you: v.you,
        online: true
      };
    }

    if (!spiel) {
      return {
        laeuft: false, pausiert: false, tick: 0, richtung: { x: 0, y: 0 },
        level: 1, punkte: 0, extras: [], startbildschirm: true,
        modus: modus, stufe: stufe, stil: stil, phase: "start",
        amZug: -1, spieler: [], hand: [], playable: [], top: null,
        deckCount: 0, wished: "", drawn: null, pendingMau: -1,
        winner: "", status: "start", note: "", mustChooseSuit: false,
        variante: variante, you: -1, online: false
      };
    }

    const viewer = spiel.modus === "lokal" ? spiel.current : 0;
    const p = spiel.players[viewer];
    const hand = p ? p.hand : [];
    const spielbarFuer = hand.map(k => spielbar(k) && (!spiel.drawn || k === spiel.drawn));
    return {
      laeuft: spiel.status === "active",
      pausiert: pausiert,
      tick: tick,
      richtung: { x: 0, y: 0 },
      level: 1,
      punkte: 0,
      extras: spiel.players.map(q => ({ name: q.name, count: q.hand.length })),
      startbildschirm: false,
      modus: spiel.modus,
      stufe: spiel.stufe,
      stil: stil,
      phase: spiel.status === "finished" ? "finished" : (spiel.choosing ? "chooseSuit" : "playing"),
      amZug: spiel.current,
      spieler: spiel.players.map((q, i) => ({
        name: q.name, count: q.hand.length, bot: q.bot, seat: i
      })),
      hand: kopieHand(hand),
      playable: spielbarFuer,
      top: kopie(spiel.top),
      deckCount: spiel.deck.length,
      wished: spiel.wished || "",
      drawn: kopie(spiel.drawn),
      pendingMau: spiel.pendingMau,
      winner: spiel.winner || "",
      status: spiel.status,
      note: spiel.note || "",
      variante: varianteNormal(spiel.variante),
      mustChooseSuit: !!spiel.choosing && spiel.current === viewer,
      you: viewer,
      online: false,
      passOffen: !!spiel.passOffen
    };
  }

  function apiStart(konfig) {
    if (!apiBereit) return fehler("spiel-nicht-bereit");
    if (konfig === undefined || konfig === null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) return fehler("konfiguration-muss-objekt-sein");

    const erlaubt = ["modus", "stufe", "spielerzahl", "variante", "stil", "online", "namen"];
    for (const key of Object.keys(konfig)) {
      if (erlaubt.indexOf(key) < 0) return { ok: false, fehler: "unbekanntes-feld", feld: key };
    }
    if (konfig.stil !== undefined) {
      if (typeof konfig.stil !== "string") return fehler("stil-muss-text-sein");
      if (STILE.indexOf(konfig.stil) < 0) return fehler("unbekannte-stil");
      setzeStilWert(konfig.stil, true);
    }
    if (konfig.online !== undefined) {
      if (typeof konfig.online !== "object" || konfig.online === null || Array.isArray(konfig.online)) {
        return fehler("online-muss-objekt-sein");
      }
      if (typeof konfig.online.id !== "string" || typeof konfig.online.name !== "string") {
        return fehler("online-muss-id-und-name-haben");
      }
      if (spiel || onlineModus) return fehler("spiel-laeuft");
      onlineModus = true;
      onlineConfig = {
        id: konfig.online.id,
        name: konfig.online.name,
        marke: typeof konfig.online.marke === "string" ? konfig.online.marke : ""
      };
      onlineSpiel = null;
      onlineHinweis = "";
      onlineEndeGemeldet = false;
      pausiert = false;
      modus = "online";
      $("start").classList.remove("hidden");
      $("spiel").classList.add("hidden");
      $("endScreen").classList.add("hidden");
      $("pauseScreen").classList.add("hidden");
      $("passScreen").classList.add("hidden");
      render();
      return ok({ modus: "online", stil: stil });
    }

    if (Object.keys(konfig).length === 1 && konfig.stil !== undefined) {
      return ok({ stil: stil });
    }
    if (spiel) return fehler("spiel-laeuft");
    if (onlineModus && onlineSpiel && onlineSpiel.status === "active") return fehler("spiel-laeuft");

    const neuerModus = konfig.modus === undefined ? (modus === "online" ? "bot" : modus) : konfig.modus;
    if (MODI.indexOf(neuerModus) < 0) return fehler("unbekannter-modus");
    const neueStufe = konfig.stufe === undefined ? stufe : konfig.stufe;
    if (typeof neueStufe !== "string") return fehler("stufe-muss-text-sein");
    if (STUFEN.indexOf(neueStufe) < 0) return fehler("unbekannte-stufe");
    const neueZahl = konfig.spielerzahl === undefined ? spielerzahl : konfig.spielerzahl;
    if (!Number.isInteger(neueZahl) || neueZahl < 2 || neueZahl > 4) {
      return fehler("spielerzahl-muss-2-bis-4-sein");
    }
    const neueVariante = konfig.variante === undefined ? variante : konfig.variante;
    if (typeof neueVariante !== "string" || VARIANTEN.indexOf(neueVariante) < 0) {
      return fehler("unbekannte-variante");
    }
    let namen;
    if (konfig.namen !== undefined) {
      if (!Array.isArray(konfig.namen)) return fehler("namen-muessen-liste-sein");
      namen = konfig.namen.slice(0, 4).map(n => typeof n === "string" ? n : "");
    }
    if (konfig.stil !== undefined) stilExtern = !imConnectorRahmen();
    onlineBeenden();

    modus = neuerModus;
    stufe = neueStufe;
    spielerzahl = neueZahl;
    setzeVariante(neueVariante);
    setzeModus(modus);
    setzeStufe(stufe);
    setzeSpielerzahl(spielerzahl);
    starteLokal({
      modus: modus,
      stufe: stufe,
      spielerzahl: spielerzahl,
      variante: variante,
      namen: namen
    });
    return ok({
      modus: modus,
      stufe: stufe,
      spielerzahl: spielerzahl,
      variante: variante,
      stil: stil,
      spielerAnzahl: spielerzahl
    });
  }

  function apiPause() {
    if (onlineModus) {
      if (!onlineSpiel || onlineSpiel.status !== "active") return fehler("spiel-laeuft-nicht");
      if (pausiert) return ok({ pausiert: true });
      pausiert = true;
      clearTimeout(botTimer);
      render();
      ereignis("pausiert", { tick: 0 });
      return ok({ pausiert: true });
    }
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    render();
    ereignis("pausiert", { tick: tick });
    return ok({ pausiert: true });
  }

  function apiResume() {
    if (onlineModus) {
      if (!onlineSpiel || onlineSpiel.status !== "active") return fehler("spiel-laeuft-nicht");
      if (!pausiert) return ok({ pausiert: false });
      pausiert = false;
      render();
      ereignis("weiter", { tick: 0 });
      return ok({ pausiert: false });
    }
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    render();
    planenBots();
    ereignis("weiter", { tick: tick });
    return ok({ pausiert: false });
  }

  function apiStartbildschirm() {
    if (onlineModus) {
      // Online endet die Partie im Connector-Rahmen: zurück in den Raum.
      if (imConnectorRahmen()) {
        meldeConnector({ tg: "spiel", art: "verlassen", hinweis: "Mau Mau geschlossen." });
        return ok({ verlassen: true });
      }
      onlineBeenden();
      modus = "bot";
    }
    if (spiel && spiel.status !== "finished") {
      // Ein bewusster Abbruch ist kein Ergebnis.
    }
    clearTimeout(botTimer);
    spiel = null;
    pausiert = false;
    tick = 0;
    endeGemeldet = false;
    $("spiel").classList.add("hidden");
    $("pauseScreen").classList.add("hidden");
    $("passScreen").classList.add("hidden");
    $("endScreen").classList.add("hidden");
    $("start").classList.remove("hidden");
    if ($("btnNeu")) $("btnNeu").textContent = "Neue Partie";
    aktualisiereStart();
    render();
    return ok();
  }

  function apiStop() {
    return apiStartbildschirm();
  }

  function apiAktion(name, daten) {
    if (!apiBereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    if (daten === undefined || daten === null) daten = {};
    if (typeof daten !== "object" || Array.isArray(daten)) return fehler("daten-muessen-objekt-sein");

    if (name === "stand") {
      if (!onlineModus) return fehler("nur-online");
      onlineHinweis = typeof daten.hinweis === "string" ? daten.hinweis : "";
      return uebernehmen(daten.spiel == null ? null : daten.spiel);
    }
    if (name === "start") return apiStart(daten);
    if (name === "pause") return apiPause();
    if (name === "weiter" || name === "resume") return apiResume();
    if (name === "startseite" || name === "stop") return apiStop();
    if (name === "regeln") {
      const r = $("rules");
      if (r) r.open = !r.open;
      return ok();
    }
    if (name === "neu") {
      if (onlineModus) return onlineAktion("reset");
      return lokalNeu();
    }

    const lokalErlaubt = ["ziehen", "legen", "behalten", "farbe", "mau", "erwischen"];
    if (lokalErlaubt.indexOf(name) >= 0) {
      if (onlineModus) return onlineAktion(name, daten);
      if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
      if (pausiert) return fehler("aktion-nicht-erlaubt");
      let r;
      if (name === "ziehen") r = lokalZiehen();
      else if (name === "legen") r = lokalLegen(daten.index);
      else if (name === "behalten") r = lokalBehalten();
      else if (name === "farbe") r = lokalFarbe(daten.suit);
      else if (name === "mau") r = lokalMau();
      else r = lokalErwischen();
      if (r && r.ok) { render(); planenBots(); }
      return r || fehler("aktion-nicht-erlaubt");
    }
    if (onlineModus && name === "reset") {
      return onlineAktion(name, daten);
    }
    if (name === "online") return fehler("nur-intern");
    return fehler("unbekannte-aktion");
  }

  /* ------------------------------------------------------------------ */
  /* Oberfläche verdrahten                                               */
  /* ------------------------------------------------------------------ */
  function spieleLokal(name, daten) {
    const r = apiAktion(name, daten || {});
    if (!r.ok) {
      const texte = {
        "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht möglich.",
        "karte-passt-nicht": "Diese Karte passt nicht auf die Ablage.",
        "nur-gezogene-karte": "Nach dem Ziehen kannst du nur die gezogene Karte legen.",
        "karte-unbekannt": "Diese Karte hast du nicht.",
        "farbe-unbekannt": "Diese Farbe gibt es nicht.",
        "spiel-laeuft-nicht": "Es läuft gerade keine Partie."
      };
      if ($("message")) $("message").textContent = texte[r.fehler] || "Das ging gerade nicht.";
    }
  }
  function onlineTu(name, daten) {
    const r = onlineAktion(name, daten || {});
    if (!r.ok && $("message")) $("message").textContent = "Aktion nicht möglich.";
  }
  function onlineStarten() {
    // Online gibt es keine eigene Tischverwaltung: Der Connector öffnet seine
    // vorhandene Einladung für einen Spieler aus dem Raum.
    if (onlineModus || imConnectorRahmen()) {
      meldeConnector({ tg: "maumau", art: "einladen" });
      return;
    }
    window.location.href = "/connector?spiel=maumau&online=1";
  }

  document.querySelectorAll("#modusWahl button[data-modus]").forEach(b => {
    b.addEventListener("click", () => setzeModus(b.dataset.modus));
  });
  document.querySelectorAll("#stufen button[data-stufe]").forEach(b => {
    b.addEventListener("click", () => setzeStufe(b.dataset.stufe));
  });
  document.querySelectorAll("#spielerzahl button[data-anzahl]").forEach(b => {
    b.addEventListener("click", () => setzeSpielerzahl(b.dataset.anzahl));
  });
  document.querySelectorAll("#regelWahl button[data-variante]").forEach(b => {
    b.addEventListener("click", () => setzeVariante(b.dataset.variante));
  });
  document.querySelectorAll("#stilWahl button[data-stil]").forEach(b => {
    b.addEventListener("click", () => {
      const wert = b.dataset.stil;
      if (window.TGStil && TGStil.setze) {
        TGStil.setze(wert === "normal" ? "klassisch" : wert);
      }
      setzeStilWert(wert, false);
    });
  });
  $("btnSolo").addEventListener("click", () => {
    if (modus === "online") { onlineStarten(); return; }
    const r = apiStart({ modus: modus, stufe: stufe, spielerzahl: spielerzahl });
    if (!r.ok && $("message")) $("message").textContent = "Das Spiel konnte nicht gestartet werden.";
  });

  $("drawPile").addEventListener("click", () => onlineModus ? onlineTu("ziehen") : spieleLokal("ziehen"));
  $("drawButton").addEventListener("click", () => onlineModus ? onlineTu("ziehen") : spieleLokal("ziehen"));
  $("keepButton").addEventListener("click", () => onlineModus ? onlineTu("behalten") : spieleLokal("behalten"));
  $("mauButton").addEventListener("click", () => {
    // Eine Ansage gilt genau einmal: Ein zweiter Klick während des Sendens
    // wird nicht weitergereicht (der Server lehnt doppelte Ansagen ohnehin ab).
    if (mauKlickLaeuft) return;
    mauKlickLaeuft = true;
    setTimeout(() => { mauKlickLaeuft = false; }, 1500);
    if (onlineModus) onlineTu("mau"); else spieleLokal("mau");
  });
  $("catchButton").addEventListener("click", () => onlineModus ? onlineTu("erwischen") : spieleLokal("erwischen"));
  $("suitChoice").querySelectorAll("button[data-suit]").forEach(b => {
    b.addEventListener("click", () => onlineModus ? onlineTu("farbe", { suit: b.dataset.suit }) : spieleLokal("farbe", { suit: b.dataset.suit }));
  });
  $("btnPause").addEventListener("click", pauseUmschalten);
  $("btnWeiter").addEventListener("click", () => apiResume());
  $("btnStart").addEventListener("click", () => apiStartbildschirm());
  $("btnPauseStop").addEventListener("click", () => apiStartbildschirm());
  $("btnNeu").addEventListener("click", () => onlineModus ? onlineTu("reset") : lokalNeu());
  $("btnEndStart").addEventListener("click", () => apiStartbildschirm());
  $("btnPassWeiter").addEventListener("click", () => {
    if (!spiel) return;
    spiel.passOffen = false;
    render();
    planenBots();
  });

  function pauseUmschalten() {
    if (pausiert) apiResume(); else apiPause();
  }

  document.addEventListener("keydown", ev => {
    if (ev.key === "p" || ev.key === "P") {
      const tag = (ev.target && ev.target.tagName || "").toLowerCase();
      if (["input", "select", "textarea", "button", "a"].indexOf(tag) >= 0) return;
      if (document.querySelector(".schleier:not(.hidden)")) return;
      pauseUmschalten();
    }
    if (ev.key === "Escape" && $("rules") && $("rules").open) $("rules").open = false;
  });

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */
  stil = stilAusZentral(window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch");
  setzeStilWert(stil, false);
  if (window.TGStil && TGStil.beiWechsel) {
    TGStil.beiWechsel(wert => {
      if (stilExtern) return;
      setzeStilWert(stilAusZentral(wert), false);
    });
  }
  setzeVariante("klassisch");
  setzeModus("bot");
  setzeStufe("mittel");
  setzeSpielerzahl(2);
  aktualisiereStart();
  apiBereit = true;
  ereignis("bereit", { version: VERSION });



  window.MauMau = Object.freeze({
    version: VERSION,
    get bereit() { return apiBereit; },
    whenReady: function () { return Promise.resolve({ ok: true, version: VERSION }); },
    start: apiStart,
    einstellungen: apiEinstellungen,
    zustand: apiZustand,
    startbildschirm: apiStartbildschirm,
    stop: apiStop,
    pause: apiPause,
    resume: apiResume,
    aktion: apiAktion
  });
})();
