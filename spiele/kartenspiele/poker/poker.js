/* ===========================================================================
   POKER (TEXAS HOLD'EM) – Schnittstelle 2.0
   Lokale Regeln, Startbildschirm, Bots und Hotseat liegen hier. Online führt
   der Go-Server den Stand; der Connector schiebt ihn über aktion("stand")
   herein. Das Spiel ruft selbst kein /api/ auf und liest keinen Raum aus der
   Adresse.

   Aktionen: fold, check, call, raise {betrag}, allin, naechste, reset.
   Online zusätzlich: create, beitreten, start, stand.
   =========================================================================== */
(function () {
  "use strict";

  // Eigene Bot-Namen dieses Spiels (keine gemeinsame Datei, kein Connector).
  const BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Busenwunder|Kurvenwunder|Schürzenjäger|Lustmolch|Fummel-Vroni|Nippel-Norbert|Betthupferl|Pralle-Resi|Sitzpinkler|Pantoffelheld|Schmuddelkind|Lustknabe".split("|");
  function botNamenZiehen(anzahl, belegt) {
    const besetzt = new Set((belegt || []).map(n => String(n || "").trim()).filter(Boolean));
    const frei = BOT_NAMEN.filter(n => !besetzt.has(n));
    for (let i = frei.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  const VERSION = "2.0.0";
  const STILE = ["normal", "maedchen", "buben"];
  const START_CHIPS = 1000;
  const KLEINER_BLIND = 10;
  const GROSSER_BLIND = 20;
  const SCHRITT = 10;
  const MAX_SPIELER = 6;

  const $ = (id) => document.getElementById(id);
  const hat = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const kopie = (wert) => JSON.parse(JSON.stringify(wert));
  const fehler = (code, extra) => Object.assign({ ok: false, fehler: code }, extra || {});
  const ok = (extra) => Object.assign({ ok: true }, extra || {});

  let bereit = false;
  let bereitLoeser = null;
  const bereitVersprechen = new Promise((resolve) => { bereitLoeser = resolve; });
  let spiel = null;
  let online = false;
  let onlineInfo = null;
  let pausiert = false;
  let tick = 0;
  let passOffen = false;
  let ziel = 0;
  let botTimer = 0;
  let autoTimer = 0;
  let endGemeldet = false;
  let onlineHinweis = "";
  let onlineHinweisZeit = 0;
  let stil = "normal";
  let stilExtern = false;
  let wahl = { modus: "bot", stufe: "mittel", spielerzahl: 3, stil: "normal" };

  // ------------------------------------------------------------- Grundwerte
  function euro(cent) {
    if (cent == null) return "—";
    const v = Math.max(0, Math.round(Number(cent) || 0));
    return (v / 100).toFixed(2).replace(".", ",") + " €";
  }

  function schrittFuer(g) {
    const s = g && Number.isFinite(Number(g.schritt)) ? Number(g.schritt) : 0;
    return s > 0 ? s : SCHRITT;
  }

  function blindsFuer(g) {
    const b = g && Array.isArray(g.blinds) && g.blinds.length >= 2 ? g.blinds : null;
    let klein = b ? Number(b[0]) : KLEINER_BLIND;
    let gross = b ? Number(b[1]) : GROSSER_BLIND;
    if (!Number.isFinite(klein) || klein <= 0) klein = KLEINER_BLIND;
    if (!Number.isFinite(gross) || gross < klein) gross = Math.max(klein, GROSSER_BLIND);
    return [klein, gross];
  }

  function startChipsFuer(g) {
    const n = g && Number.isFinite(Number(g.startChips)) ? Number(g.startChips) : 0;
    return n > 0 ? n : START_CHIPS;
  }

  function chipKurz(c) {
    const n = Math.max(0, Math.round(Number(c) || 0));
    return n < 100 ? n + " ct" : euro(n);
  }

  function konfigHinweis(g) {
    const blinds = blindsFuer(g);
    return "Jeder beginnt mit " + euro(startChipsFuer(g)) + ". Kleiner Blind " + chipKurz(blinds[0]) +
      ", großer Blind " + chipKurz(blinds[1]) + " · Schritt " + chipKurz(schrittFuer(g)) + ".";
  }

  function regelnAktualisieren(g) {
    const chips = startChipsFuer(g);
    const blinds = blindsFuer(g);
    const schritt = schrittFuer(g);
    const start = document.getElementById("regelStart");
    if (start) start.innerHTML = "<b>Startgeld:</b> Jeder bekommt " + euro(chips) + " (" + chips +
      " Chips). Gesetzt wird in Schritten von " + chipKurz(schritt) + ", kleiner Blind " + chipKurz(blinds[0]) +
      ", großer Blind " + chipKurz(blinds[1]) + ".";
    const setzen = document.getElementById("regelSetzen");
    if (setzen) setzen.innerHTML = "<b>Setzen:</b> Reihum kannst du <b>passen</b>, <b>schieben</b> (ohne Einsatz, wenn niemand vor dir gesetzt hat), " +
      "<b>mitgehen</b> oder <b>erhöhen</b>. Wer erhöht, setzt mindestens " + chipKurz(schritt) + " mehr als der höchste Einsatz.";
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text).replace(/[&<>"]/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
    }[c]));
  }

  function emit(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent("poker:" + name, { detail: detail || {} }));
    } catch (e) { /* alte Browser ohne CustomEvent-Konstruktor */ }
  }

  function satz(name, du, er) {
    return name === "Du" ? du : name + " " + er;
  }

  function stilAusZentral(wert) {
    return wert === "maedchen" || wert === "buben" ? wert : "normal";
  }

  function setzeStil(wert, extern) {
    stil = stilAusZentral(wert);
    if (extern) stilExtern = true;
    document.documentElement.dataset.stil = stil;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = { normal: "#0b241d", maedchen: "#eb7bc0", buben: "#04070b" }[stil] || "#0b241d";
    document.querySelectorAll("#stilWahl button[data-stil]").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern || online;
    wahl.stil = stil;
    render();
  }

  // ------------------------------------------------------------- Karten
  function pokerDeck() {
    const raenge = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
    const deck = [];
    ["s", "h", "d", "c"].forEach((farbe) => raenge.forEach((rang) => deck.push(rang + farbe)));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  const pokerRang = (karte) => PokerRegeln.rang(karte);
  const pokerWert5 = (karten) => PokerRegeln.wert5(karten);
  const pokerBest = (karten) => PokerRegeln.best(karten);

  function neuerSpieler(id, name, istBot, chips) {
    const start = Number.isFinite(Number(chips)) && Number(chips) > 0 ? Number(chips) : START_CHIPS;
    return {
      id: id, name: name, chips: start, einsatz: 0, gesetzt: 0,
      hand: [], raus: false, allIn: false,
      gezeigt: false, gehandelt: false, bot: !!istBot
    };
  }

  function pokerSitz(g, id) {
    return g.spieler.findIndex((p) => p.id === id);
  }

  function pokerAktiv(g) {
    return g.spieler.filter((p) => !p.raus).length;
  }

  function pokerMitChips(g) {
    return g.spieler.filter((p) => p.chips > 0).length;
  }

  function pokerNaechster(g, von) {
    const n = g.spieler.length;
    for (let i = 1; i <= n; i++) {
      const k = (von + i) % n;
      const p = g.spieler[k];
      if (p.chips > 0 || !p.raus) return k;
    }
    return von;
  }

  function pokerNaechsterZumSetzen(g, von) {
    const n = g.spieler.length;
    for (let i = 1; i <= n; i++) {
      const k = (von + i) % n;
      const p = g.spieler[k];
      if (p.raus || p.allIn || p.chips <= 0) continue;
      if (p.einsatz < g.hoechster || !p.gehandelt) return k;
    }
    return -1;
  }

  function pokerLege(g, sitz, betrag) {
    if (betrag <= 0) return 0;
    const p = g.spieler[sitz];
    betrag = Math.min(betrag, p.chips);
    p.chips -= betrag;
    p.einsatz += betrag;
    p.gesetzt += betrag;
    if (p.chips === 0) p.allIn = true;
    if (p.einsatz > g.hoechster) g.hoechster = p.einsatz;
    return betrag;
  }

  function pokerNeueHand(g) {
    g.deck = pokerDeck();
    g.tisch = [];
    g.pot = 0;
    g.hoechster = 0;
    g.hand++;
    g.runde = "preflop";
    g.gewinner = "";
    g.spieler.forEach((p) => {
      p.hand = [];
      p.einsatz = 0;
      p.gesetzt = 0;
      p.raus = p.chips <= 0;
      p.allIn = false;
      p.gezeigt = false;
      p.gehandelt = false;
    });

    for (let runde = 0; runde < 2; runde++) {
      for (let sitz = 0; sitz < g.spieler.length; sitz++) {
        const k = (g.dealer + 1 + sitz) % g.spieler.length;
        if (g.spieler[k].raus) continue;
        g.spieler[k].hand.push(g.deck.shift());
      }
    }

    const klein = pokerNaechster(g, g.dealer);
    const gross = pokerNaechster(g, klein);
    const blinds = blindsFuer(g);
    pokerLege(g, klein, blinds[0]);
    pokerLege(g, gross, blinds[1]);
    g.amZug = pokerNaechster(g, gross);
    const p = g.spieler[g.amZug];
    if (!p || p.raus || p.allIn) {
      const naechster = pokerNaechsterZumSetzen(g, gross);
      if (naechster < 0) {
        pokerWeiter(g);
        return;
      }
      g.amZug = naechster;
    }
    g.note = "Neue Hand – " + g.spieler[klein].name + " setzt " + chipKurz(blinds[0]) + ", " +
      g.spieler[gross].name + " " + chipKurz(blinds[1]) + ". " + g.spieler[g.amZug].name + " ist dran.";
  }

  function pokerWeiter(g) {
    g.spieler.forEach((p) => {
      g.pot += p.einsatz;
      p.einsatz = 0;
      p.gehandelt = false;
    });
    g.hoechster = 0;
    if (pokerAktiv(g) <= 1) {
      pokerShowdown(g);
      return;
    }
    if (g.runde === "preflop") {
      g.runde = "flop"; pokerGebeTisch(g, 3);
    } else if (g.runde === "flop") {
      g.runde = "turn"; pokerGebeTisch(g, 1);
    } else if (g.runde === "turn") {
      g.runde = "river"; pokerGebeTisch(g, 1);
    } else {
      pokerShowdown(g);
      return;
    }
    g.amZug = pokerNaechster(g, g.dealer);
    const p = g.spieler[g.amZug];
    if (!p || p.raus || p.allIn) {
      pokerWeiter(g);
      return;
    }
    g.note = "Nächste Straße: " + pokerStrassenName(g.runde) + " – " + g.spieler[g.amZug].name + " beginnt.";
  }

  function pokerGebeTisch(g, anzahl) {
    for (let i = 0; i < anzahl && g.deck.length > 0; i++) g.tisch.push(g.deck.shift());
  }

  function pokerStrassenName(runde) {
    return { preflop: "die ersten zwei Karten", flop: "der Flop", turn: "der Turn", river: "der River" }[runde] || runde;
  }

  function pokerShowdown(g) {
    g.spieler.forEach((p) => { g.pot += p.einsatz; p.einsatz = 0; });
    g.runde = "showdown";
    const werte = g.spieler.map(() => 0);
    g.spieler.forEach((p, i) => {
      if (p.raus) return;
      p.gezeigt = true;
      werte[i] = pokerBest(p.hand.concat(g.tisch));
    });

    const stufen = [];
    g.spieler.forEach((p) => { if (p.gesetzt > 0) stufen.push(p.gesetzt); });
    stufen.sort((a, b) => a - b);
    const gewinne = {};
    let vorher = 0;
    stufen.forEach((stufe) => {
      if (stufe <= vorher) return;
      let summe = 0;
      const teilnehmer = [];
      g.spieler.forEach((p, i) => {
        if (p.gesetzt < stufe) return;
        summe += stufe - vorher;
        if (!p.raus) teilnehmer.push(i);
      });
      vorher = stufe;
      if (summe === 0 || teilnehmer.length === 0) return;
      let best = -1;
      let sieger = [];
      teilnehmer.forEach((i) => {
        if (werte[i] > best) {
          best = werte[i]; sieger = [i];
        } else if (werte[i] === best) sieger.push(i);
      });
      const anteil = Math.floor(summe / sieger.length);
      let rest = summe - anteil * sieger.length;
      sieger.forEach((i, k) => {
        g.spieler[i].chips += anteil + (k === 0 ? rest : 0);
        gewinne[i] = (gewinne[i] || 0) + anteil + (k === 0 ? rest : 0);
      });
    });

    g.pot = 0;
    const beschreibung = Object.keys(gewinne).map(Number)
      .sort((a, b) => gewinne[b] - gewinne[a])
      .map((i) => satz(g.spieler[i].name, "Du gewinnst ", "gewinnt ") + euro(gewinne[i]));
    g.note = beschreibung.length ? "Showdown – " + beschreibung.join(", ") + "." : "Showdown.";

    g.spieler.forEach((p) => { if (!p.raus) p.gezeigt = true; });
    if (pokerMitChips(g) <= 1) {
      g.status = "ende";
      const sieger = g.spieler.find((p) => p.chips > 0);
      g.gewinner = sieger ? sieger.name : "";
      if (g.gewinner) g.note += g.gewinner === "Du"
        ? " Du hast den Tisch abgeräumt."
        : " " + g.gewinner + " hat den Tisch abgeräumt.";
    }
  }

  // ------------------------------------------------------------- Bots
  function botStaerke(hand, tisch) {
    if (!Array.isArray(hand) || hand.length < 2) return 0;
    if (tisch.length < 3) {
      const r1 = pokerRang(hand[0]);
      const r2 = pokerRang(hand[1]);
      const hoch = Math.max(r1, r2);
      const tief = Math.min(r1, r2);
      if (r1 === r2) return 0.45 + hoch / 14 * 0.5;
      let staerke = 0.12 + (hoch + tief) / 28 * 0.36;
      if (hand[0][1] === hand[1][1]) staerke += 0.05;
      if (hoch - tief <= 2) staerke += 0.04;
      return staerke;
    }
    const best = pokerBest(hand.concat(tisch));
    if (best <= 0) return 0.2;
    const kategorie = Math.floor(best / 1048576);
    const kicker = (best % 1048576) / 1048576;
    if (kategorie === 0) return 0.18 + 0.12 * kicker;
    if (kategorie === 1) return 0.45 + 0.05 * kicker;
    if (kategorie === 2) return 0.6 + 0.05 * kicker;
    if (kategorie === 3) return 0.72 + 0.04 * kicker;
    if (kategorie === 4) return 0.78 + 0.04 * kicker;
    if (kategorie === 5) return 0.82 + 0.04 * kicker;
    if (kategorie === 6) return 0.88 + 0.03 * kicker;
    if (kategorie === 7) return 0.94 + 0.03 * kicker;
    return 1;
  }

  function botZiel(g, sitz, zuschlag) {
    const p = g.spieler[sitz];
    const schritt = schrittFuer(g);
    let z = g.hoechster + zuschlag;
    if (z < g.hoechster + schritt) z = g.hoechster + schritt;
    z = Math.floor(z / schritt) * schritt;
    if (z > p.einsatz + p.chips) z = p.einsatz + p.chips;
    return z;
  }

  function botErhoehe(g, sitz, zuschlag) {
    const p = g.spieler[sitz];
    const z = botZiel(g, sitz, zuschlag);
    if (z <= p.einsatz || z - p.einsatz < schrittFuer(g)) {
      return g.hoechster > p.einsatz ? ["call", 0] : ["check", 0];
    }
    if (z === p.einsatz + p.chips) return ["allin", 0];
    return ["raise", z];
  }

  function botEntscheidung(g, sitz) {
    const p = g.spieler[sitz];
    const stufe = g.stufe || "mittel";
    const staerke = botStaerke(p.hand, g.tisch);
    let zu = g.hoechster - p.einsatz;
    if (zu < 0) zu = 0;
    let pot = g.pot;
    g.spieler.forEach((x) => { pot += x.einsatz; });
    const wurf = Math.random();
    const allIn = zu >= p.chips;

    if (stufe === "leicht") {
      if (zu === 0) {
        if (staerke > 0.8 && wurf < 0.5) return botErhoehe(g, sitz, Math.floor(pot / 4));
        return ["check", 0];
      }
      if (allIn) return staerke > 0.75 ? ["call", 0] : ["fold", 0];
      if (zu <= 40 || staerke > 0.7 || wurf < 0.15) return ["call", 0];
      return ["fold", 0];
    }

    if (stufe === "mittel") {
      if (zu === 0) {
        if (staerke > 0.62 && wurf < 0.7) return botErhoehe(g, sitz, Math.floor(pot / 2));
        return ["check", 0];
      }
      const quote = zu / (pot + zu);
      if (staerke >= 0.85 && wurf < 0.8 && !allIn) return botErhoehe(g, sitz, Math.floor(pot * 3 / 4));
      if (staerke >= quote + 0.18) return ["call", 0];
      return ["fold", 0];
    }

    if (zu === 0) {
      if (staerke > 0.66) return botErhoehe(g, sitz, pot);
      return ["check", 0];
    }
    const quote = zu / (pot + zu);
    if (allIn) return staerke > 0.78 ? ["call", 0] : ["fold", 0];
    if (staerke >= 0.8) return botErhoehe(g, sitz, pot);
    if (staerke >= quote + 0.2) return ["call", 0];
    if (zu <= 20 && staerke > 0.35) return ["call", 0];
    return ["fold", 0];
  }

  function planenBot() {
    clearTimeout(botTimer);
    botTimer = 0;
    if (online || !spiel || spiel.status !== "active" || pausiert) return;
    if (spiel.runde === "showdown") {
      const menschImSpiel = spiel.spieler.some((p) => p.id === "du" && !p.raus);
      if (!menschImSpiel) {
        autoTimer = setTimeout(() => {
          if (!pausiert && spiel && spiel.status === "active" && spiel.runde === "showdown") {
            spieleAktion("naechste", {}, true);
          }
        }, 1800);
      }
      return;
    }
    const p = spiel.spieler[spiel.amZug];
    if (!p || !p.bot) return;
    botTimer = setTimeout(() => {
      botTimer = 0;
      if (pausiert || !spiel || spiel.status !== "active" || spiel.runde === "showdown") return;
      const aktuell = spiel.spieler[spiel.amZug];
      if (!aktuell || !aktuell.bot) return;
      const entscheidung = botEntscheidung(spiel, spiel.amZug);
      spieleAktion(entscheidung[0], { betrag: entscheidung[1] }, true);
    }, 650);
  }

  // ------------------------------------------------------------- Lokales Spiel
  function ichIndex() {
    if (!spiel) return -1;
    if (online) return onlineInfo ? spiel.spieler.findIndex((p) => p.id === onlineInfo.id) : -1;
    if (spiel.modus === "lokal") return spiel.amZug >= 0 ? spiel.amZug : 0;
    return spiel.spieler.findIndex((p) => p.id === "du");
  }

  function starteLokal(modus, stufe, anzahl) {
    const spieler = [];
    if (modus === "bot") {
      spieler.push(neuerSpieler("du", "Du", false));
      const botNamen = botNamenZiehen(anzahl - 1, ["Du"]);
      for (let i = 1; i < anzahl; i++) spieler.push(neuerSpieler("bot-" + i, botNamen[i - 1], true));
    } else {
      for (let i = 0; i < anzahl; i++) spieler.push(neuerSpieler("spieler-" + (i + 1), "Spieler " + (i + 1), false));
    }
    spiel = {
      id: "lokal", hostId: spieler[0].id, status: "active", spieler: spieler,
      tisch: [], pot: 0, hoechster: 0, amZug: 0, runde: "preflop", hand: 0,
      dealer: spieler.length - 1, note: "", gewinner: "", blinds: [KLEINER_BLIND, GROSSER_BLIND],
      startChips: START_CHIPS, schritt: SCHRITT,
      deck: [], modus: modus, stufe: stufe, spielerzahl: anzahl
    };
    tick = 0;
    pausiert = false;
    passOffen = modus === "lokal";
    endGemeldet = false;
    ziel = 0;
    pokerNeueHand(spiel);
    render();
    planenBot();
  }

  function spieleAktion(name, daten, vonBot) {
    if (!spiel) return fehler("spiel-laeuft-nicht");
    if (pausiert) return fehler("aktion-nicht-erlaubt");

    if (name === "naechste") {
      if (spiel.status !== "active" || spiel.runde !== "showdown") return fehler("aktion-nicht-erlaubt");
      if (pokerMitChips(spiel) < 2) {
        spiel.status = "ende";
        spiel.note = "Nur noch ein Spieler hat Chips – die Partie ist vorbei.";
        render();
        return ok({ status: "ende" });
      }
      spiel.dealer = pokerNaechster(spiel, spiel.dealer);
      tick++;
      pokerNeueHand(spiel);
      passOffen = spiel.modus === "lokal";
      render();
      planenBot();
      return ok();
    }

    if (name === "reset") {
      if (spiel.status !== "ende") return fehler("aktion-nicht-erlaubt");
      spiel.spieler.forEach((p) => {
        p.chips = startChipsFuer(spiel); p.hand = []; p.einsatz = 0; p.gesetzt = 0;
        p.raus = false; p.allIn = false; p.gezeigt = false; p.gehandelt = false;
      });
      spiel.status = "active";
      spiel.dealer = spiel.spieler.length - 1;
      spiel.hand = 0;
      spiel.gewinner = "";
      tick++;
      endGemeldet = false;
      passOffen = spiel.modus === "lokal";
      pokerNeueHand(spiel);
      render();
      planenBot();
      return ok();
    }

    if (["fold", "check", "call", "raise", "allin"].indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (spiel.status !== "active" || spiel.runde === "showdown") return fehler("aktion-nicht-erlaubt");
    const sitz = spiel.amZug;
    const p = spiel.spieler[sitz];
    if (!p) return fehler("aktion-nicht-erlaubt");
    if (!vonBot && p.bot) return fehler("aktion-nicht-erlaubt");

    if (name === "fold") {
      p.raus = true;
      p.gehandelt = true;
      spiel.note = satz(p.name, "Du passt.", "passt.");
    } else if (name === "check") {
      if (p.einsatz < spiel.hoechster) return fehler("aktion-nicht-erlaubt", { grund: "mitgehen-noetig" });
      p.gehandelt = true;
      spiel.note = satz(p.name, "Du schiebst.", "schiebt.");
    } else if (name === "call") {
      const fehlt = spiel.hoechster - p.einsatz;
      if (fehlt <= 0) {
        p.gehandelt = true;
        spiel.note = satz(p.name, "Du schiebst.", "schiebt.");
      } else {
        const gezahlt = pokerLege(spiel, sitz, fehlt);
        p.gehandelt = true;
        spiel.note = p.allIn
          ? satz(p.name, "Du gehst mit " + euro(gezahlt) + " all-in.", "geht mit " + euro(gezahlt) + " all-in.")
          : satz(p.name, "Du gehst mit (" + euro(gezahlt) + ").", "geht mit (" + euro(gezahlt) + ").");
      }
    } else {
      let z = name === "allin" ? p.einsatz + p.chips : Number(daten && daten.betrag);
      if (!Number.isFinite(z) || z <= p.einsatz) return fehler("betrag-ungueltig");
      const schritt = schrittFuer(spiel);
      if (name !== "allin") {
        z = Math.floor(z / schritt) * schritt;
        if (z > p.einsatz + p.chips) z = p.einsatz + p.chips;
      }
      const minimum = spiel.hoechster + schritt;
      if (z < minimum && z < p.einsatz + p.chips) return fehler("betrag-zu-klein", { minimum: minimum });
      const gezahlt = pokerLege(spiel, sitz, z - p.einsatz);
      p.gehandelt = true;
      spiel.spieler.forEach((x, i) => { if (i !== sitz) x.gehandelt = false; });
      spiel.note = p.allIn
        ? satz(p.name, "Du gehst all-in (" + euro(p.einsatz) + ").", "geht all-in (" + euro(p.einsatz) + ").")
        : satz(p.name, "Du erhöhst auf " + euro(p.einsatz) + " (+" + euro(gezahlt) + ").",
          "erhöht auf " + euro(p.einsatz) + " (+" + euro(gezahlt) + ").");
    }

    const naechster = pokerNaechsterZumSetzen(spiel, sitz);
    if (pokerAktiv(spiel) <= 1 || naechster < 0) {
      pokerWeiter(spiel);
    } else {
      spiel.amZug = naechster;
    }
    tick++;
    if (spiel.modus === "lokal" && spiel.status === "active" && spiel.runde !== "showdown") passOffen = true;
    render();
    planenBot();
    return ok();
  }

  // ------------------------------------------------------------- Start / API
  function start(konfig) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (konfig == null) konfig = {};
    if (typeof konfig !== "object" || Array.isArray(konfig)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online"];
    for (const feld in konfig) {
      if (!hat(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined && typeof konfig.stil !== "string") return fehler("stil-muss-text-sein");
    const nurStil = konfig.stil !== undefined && Object.keys(konfig).length === 1;
    const laeuft = spiel && spiel.status === "active";
    if (laeuft && !nurStil) return fehler("spiel-laeuft");

    let modus = konfig.modus !== undefined ? konfig.modus : wahl.modus;
    if (modus !== "bot" && modus !== "lokal" && modus !== "online") return fehler("unbekannter-modus");
    if (modus === "online" && konfig.online === undefined) return fehler("unbekannter-modus");
    if (konfig.online !== undefined) {
      if (!konfig.online || typeof konfig.online !== "object" || Array.isArray(konfig.online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
      online = true;
      onlineInfo = kopie(konfig.online);
      wahl.modus = "bot";
      spiel = null;
      pausiert = false;
      passOffen = false;
      endGemeldet = false;
      onlineHinweis = "";
      onlineHinweisZeit = 0;
      $("pauseBlatt").hidden = true;
      tick = 0;
      render();
      return ok({ modus: "online", stil: stil });
    }

    const stufe = konfig.stufe !== undefined ? konfig.stufe : wahl.stufe;
    if (typeof stufe !== "string") return fehler("stufe-muss-text-sein");
    if (["leicht", "mittel", "schwer"].indexOf(stufe) < 0) return fehler("unbekannte-stufe");
    const anzahl = konfig.spielerzahl !== undefined ? konfig.spielerzahl : wahl.spielerzahl;
    if (!Number.isInteger(anzahl) || anzahl < 2 || anzahl > MAX_SPIELER) {
      return fehler("spielerzahl-muss-2-bis-6-sein");
    }
    if (konfig.stil !== undefined) setzeStil(konfig.stil, true);
    if (nurStil) return ok({ stil: stil });
    online = false;
    onlineInfo = null;
    wahl.modus = modus;
    wahl.stufe = stufe;
    wahl.spielerzahl = anzahl;
    starteLokal(modus, stufe, anzahl);
    return ok({ modus: modus, stufe: stufe, spielerzahl: anzahl, stil: stil });
  }

  function zustand() {
    const meine = ichIndex();
    const basis = {
      laeuft: !!(spiel && spiel.status === "active"),
      pausiert: pausiert,
      tick: tick,
      level: 1,
      punkte: 0,
      extras: [],
      startbildschirm: !spiel && !online,
      spielerzahl: spiel ? spiel.spieler.length : wahl.spielerzahl,
      modus: online ? "online" : (spiel ? spiel.modus : wahl.modus),
      stufe: spiel ? spiel.stufe : wahl.stufe,
      stil: stil,
      online: online,
      status: spiel ? spiel.status : "start",
      you: meine
    };
    if (!spiel) return basis;
    return Object.assign(basis, {
      runde: spiel.runde,
      hand: spiel.hand,
      pot: spiel.pot,
      hoechster: spiel.hoechster,
      startChips: startChipsFuer(spiel), blinds: blindsFuer(spiel), schritt: schrittFuer(spiel),
      amZug: spiel.amZug,
      dealer: spiel.dealer,
      gewinner: spiel.gewinner,
      note: spiel.note,
      spieler: spiel.spieler.map((p) => ({
        id: p.id, name: p.name, chips: p.chips, einsatz: p.einsatz,
        gesetzt: p.gesetzt, hand: p.hand.slice(), raus: p.raus,
        allIn: p.allIn, gezeigt: p.gezeigt,
        gehandelt: p.gehandelt, bot: !!p.bot
      })),
      tisch: spiel.tisch.slice()
    });
  }

  function einstellungen() {
    return {
      version: VERSION,
      modi: ["bot", "lokal"],
      modus: wahl.modus,
      stufe: wahl.stufe,
      stufen: ["leicht", "mittel", "schwer"],
      spielerzahl: wahl.spielerzahl,
      spielerzahlen: [2, 3, 4, 5, 6],
      stil: stil,
      stile: STILE.slice(),
      stilWahl: !stilExtern && !online
    };
  }

  function startbildschirm() {
    clearTimeout(botTimer);
    clearTimeout(autoTimer);
    botTimer = 0;
    autoTimer = 0;
    spiel = null;
    online = false;
    onlineInfo = null;
    pausiert = false;
    passOffen = false;
    endGemeldet = false;
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick = 0;
    $("pauseBlatt").hidden = true;
    render();
    return ok();
  }

  function stop() {
    return startbildschirm();
  }

  function pause() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (pausiert) return ok({ pausiert: true });
    pausiert = true;
    clearTimeout(botTimer);
    clearTimeout(autoTimer);
    $("pauseBlatt").hidden = false;
    $("pauseNote").textContent = online ? "Der Tisch wartet auf dich." : "Der Tisch wartet.";
    emit("pausiert", { tick: tick });
    render();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!spiel || spiel.status !== "active") return fehler("spiel-laeuft-nicht");
    if (!pausiert) return ok({ pausiert: false });
    pausiert = false;
    $("pauseBlatt").hidden = true;
    emit("weiter", { tick: tick });
    render();
    planenBot();
    return ok({ pausiert: false });
  }

  // ------------------------------------------------------------- Online
  function standUebernehmen(daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    const neu = daten && daten.spiel ? kopie(daten.spiel) : null;
    spiel = neu;
    passOffen = false;
    if (daten && typeof daten.hinweis === "string" && daten.hinweis) {
      onlineHinweis = daten.hinweis;
      onlineHinweisZeit = Date.now();
    }
    if (spiel) {
      spiel.modus = "online";
      spiel.stufe = spiel.stufe || "mittel";
      if (!Number.isFinite(Number(spiel.startChips)) || Number(spiel.startChips) <= 0) spiel.startChips = START_CHIPS;
      if (!Array.isArray(spiel.blinds) || spiel.blinds.length < 2) spiel.blinds = [KLEINER_BLIND, GROSSER_BLIND];
      if (!Number.isFinite(Number(spiel.schritt)) || Number(spiel.schritt) <= 0) spiel.schritt = schrittFuer(spiel);
      if (!Array.isArray(spiel.spieler)) spiel.spieler = [];
      spiel.spieler.forEach((p) => { if (typeof p.bot !== "boolean") p.bot = false; });
      if (onlineHinweis && Date.now() - onlineHinweisZeit < 10000) spiel.hinweis = onlineHinweis;
      if (spiel.status === "ende") {
        pausiert = false;
        $("pauseBlatt").hidden = true;
      }
    }
    render();
    return ok();
  }

  function onlineAktion(name, daten) {
    if (name === "stand") return standUebernehmen(daten);
    if (pausiert) return fehler("aktion-nicht-erlaubt");
    const erlaubt = ["create", "beitreten", "start", "fold", "check", "call", "raise", "allin", "naechste", "reset"];
    if (erlaubt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if ((name === "raise" || name === "allin") && name === "raise") {
      if (!daten || !Number.isFinite(Number(daten.betrag))) return fehler("betrag-ungueltig");
    }
    const detail = name === "raise" ? { betrag: Number(daten.betrag) } : {};
    onlineHinweis = "";
    onlineHinweisZeit = 0;
    tick++;
    emit(name, detail);
    return ok({ gesendet: true });
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) return fehler("daten-muessen-objekt-sein");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    if (online) return onlineAktion(name, daten);
    if (["fold", "check", "call", "raise", "allin", "naechste", "reset"].indexOf(name) < 0) {
      return fehler("unbekannte-aktion");
    }
    return spieleAktion(name, daten, false);
  }

  // ------------------------------------------------------------- Oberfläche
  function karteHtml(code) {
    const namen = { s: "♠", h: "♥", d: "♦", c: "♣" };
    if (!code) return '<div class="karte leer"></div>';
    const rang = code[0] === "T" ? "10" : code[0];
    const farbe = namen[code[1]] || "?";
    const rot = code[1] === "h" || code[1] === "d";
    return '<div class="karte' + (rot ? " rot" : "") + '"><span class="oben">' + rang +
      '</span><span class="mitte">' + farbe + '</span><span class="unten">' + rang + "</span></div>";
  }

  function zeige(id, an) {
    const el = $(id);
    if (el) el.hidden = !an;
  }

  function fehlerWo(text) {
    const box = $("fehlerTisch") && !$("fehlerTisch").offsetParent ? ($("fehlerLobby") || $("fehlerTisch")) : $("fehlerTisch");
    if (!box) return;
    box.textContent = text;
    clearTimeout(box._zeit);
    box._zeit = setTimeout(() => { box.textContent = ""; }, 6000);
  }

  function ich() {
    if (!spiel) return null;
    const i = ichIndex();
    return i >= 0 ? spiel.spieler[i] : null;
  }

  function zeichneStart() {
    zeige("start", true);
    zeige("spiel", false);
    zeige("pauseBlatt", false);
    zeige("passBlatt", false);
    const feld = $("stilFeld");
    if (feld) feld.hidden = stilExtern;
    const stufeFeld = $("stufeFeld");
    if (stufeFeld) stufeFeld.hidden = wahl.modus !== "bot";
    const knopf = $("btnSolo");
    if (knopf) knopf.textContent = wahl.modus === "bot" ? "Gegen Computer starten" : "Am Gerät starten";
    const hinweis = $("anzahlHinweis");
    if (hinweis) {
      hinweis.textContent = wahl.modus === "bot"
        ? "Du und " + (wahl.spielerzahl - 1) + " Computer."
        : wahl.spielerzahl + " Menschen am Gerät.";
    }
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.modus === wahl.modus ? "true" : "false");
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stufe === wahl.stufe ? "true" : "false");
    });
    document.querySelectorAll("#anzahlWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", Number(b.dataset.anzahl) === wahl.spielerzahl ? "true" : "false");
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.stil === stil ? "true" : "false");
    });
  }

  function zeichneLobby() {
    zeige("lobby", true);
    zeige("spieltisch", false);
    zeige("ende", false);
    const hilfe = $("lobbyHilfe");
    if (hilfe) hilfe.textContent = konfigHinweis(spiel);
    regelnAktualisieren(spiel);
    const liste = $("lobbyListe");
    const meine = ich();
    const spieler = spiel ? spiel.spieler : [];
    liste.innerHTML = spieler.length ? spieler.map((p) =>
      "<div><span>" + escapeHtml(p.name) + (spiel.hostId === p.id ? " <small>· Geber</small>" : "") +
      '</span><span class="bereit">' + euro(p.chips) + "</span></div>"
    ).join("") : '<p class="klein">Noch kein Tisch in diesem Raum.</p>';

    const lobbyAktion = $("btnLobbyAktion");
    const start = $("btnLobbyStart");
    if (!spiel) {
      lobbyAktion.hidden = false;
      lobbyAktion.textContent = "Tisch eröffnen";
      lobbyAktion.onclick = () => onlineAktion("create", {});
      start.hidden = true;
    } else if (!meine) {
      lobbyAktion.hidden = false;
      lobbyAktion.textContent = "Mitspielen";
      lobbyAktion.onclick = () => onlineAktion("beitreten", {});
      start.hidden = true;
    } else {
      lobbyAktion.hidden = true;
      start.hidden = !(meine.id === spiel.hostId);
      start.disabled = spiel.spieler.length < 2;
      start.onclick = () => onlineAktion("start", {});
    }
    const frischerHinweis = onlineHinweis && Date.now() - onlineHinweisZeit < 10000 ? onlineHinweis : "";
    $("lobbyNote").textContent = spiel
      ? [spiel.note, spiel.hinweis || frischerHinweis].filter(Boolean).join(" ")
      : (frischerHinweis || "Noch kein Tisch – eröffne einen.");
    $("fehlerLobby").textContent = "";
  }

  function strassenText(g) {
    if (g.runde === "showdown") return "Showdown";
    const namen = { preflop: "Vor dem Flop", flop: "Flop", turn: "Turn", river: "River" };
    return (namen[g.runde] || g.runde) + " · Hand " + (g.hand || 1);
  }

  function zeichneTisch() {
    zeige("lobby", false);
    zeige("spieltisch", true);
    const meine = ich();
    const zeigeHand = !passOffen;
    const schritt = schrittFuer(spiel);
    const hilfe = $("lobbyHilfe");
    if (hilfe) hilfe.textContent = konfigHinweis(spiel);
    regelnAktualisieren(spiel);
    $("btnWeniger").textContent = "− " + chipKurz(schritt);
    $("btnMehr").textContent = "+ " + chipKurz(schritt);
    $("strasse").textContent = strassenText(spiel);
    const potAnzeige = spiel.spieler.reduce((summe, p) => summe + (p.einsatz || 0), spiel.pot);
    $("pot").textContent = euro(potAnzeige);
    $("tischkarten").innerHTML = [0, 1, 2, 3, 4].map((i) => spiel.tisch[i] ? karteHtml(spiel.tisch[i]) : '<div class="karte leer"></div>').join("");

    $("gegner").innerHTML = spiel.spieler.filter((p) => !meine || p.id !== meine.id).map((p) => {
      const hand = p.gezeigt || (spiel.modus === "lokal" && spiel.runde === "showdown")
        ? p.hand.map(karteHtml).join("")
        : (p.raus ? "" : '<div class="karte leer"></div><div class="karte leer"></div>');
      const marken = [];
      if (p.raus) marken.push("gepasst");
      else if (p.allIn) marken.push("all-in");
      if (spiel.status === "active" && spiel.amZug === spiel.spieler.indexOf(p) && spiel.runde !== "showdown") marken.push("dran");
      return '<div class="sitz' + (marken.indexOf("dran") >= 0 ? " dran" : "") + (p.raus ? " raus" : "") + '">' +
        '<div class="name">' + escapeHtml(p.name) + "</div>" +
        '<div class="chips">' + euro(p.chips) + "</div>" +
        (p.einsatz > 0 ? '<div class="einsatz">im Einsatz: ' + euro(p.einsatz) + "</div>" : "") +
        '<div class="hand">' + hand + "</div>" +
        (marken.length ? '<div class="einsatz">' + marken.join(" · ") + "</div>" : "") + "</div>";
    }).join("");

    $("meinName").textContent = meine ? meine.name + " · " + euro(meine.chips) : "";
    $("meine").innerHTML = meine && zeigeHand && meine.hand.length
      ? meine.hand.map(karteHtml).join("")
      : '<div class="karte leer"></div><div class="karte leer"></div>';
    $("meineInfo").textContent = meine && zeigeHand && meine.einsatz > 0 ? "im Einsatz: " + euro(meine.einsatz) : "";
    $("note").textContent = [spiel.note, spiel.hinweis].filter(Boolean).join(" ");

    const zug = $("zug");
    zug.innerHTML = "";
    $("erhoehen").hidden = true;
    const showdown = spiel.runde === "showdown";
    const dran = spiel.status === "active" && !showdown && !pausiert && !passOffen && meine &&
      spiel.amZug === spiel.spieler.indexOf(meine) && !meine.raus && !meine.allIn;

    if (showdown && spiel.status === "active") {
      const naechste = document.createElement("button");
      naechste.textContent = "Nächste Hand";
      naechste.onclick = () => online ? onlineAktion("naechste", {}) : spieleAktion("naechste", {}, false);
      zug.appendChild(naechste);
    }
    if (dran) {
      const passen = document.createElement("button");
      passen.className = "still";
      passen.textContent = "Passen";
      passen.onclick = () => führeAktion("fold");
      zug.appendChild(passen);
      const fehlt = spiel.hoechster - meine.einsatz;
      if (fehlt <= 0) {
        const schieben = document.createElement("button");
        schieben.textContent = "Schieben";
        schieben.onclick = () => führeAktion("check");
        zug.appendChild(schieben);
      } else {
        const mit = document.createElement("button");
        mit.textContent = "Mitgehen " + euro(Math.min(fehlt, meine.chips));
        mit.onclick = () => führeAktion("call");
        zug.appendChild(mit);
      }
      const allin = document.createElement("button");
      allin.className = "still";
      allin.textContent = "All-In " + euro(meine.chips);
      allin.disabled = meine.chips <= 0;
      allin.onclick = () => führeAktion("allin");
      zug.appendChild(allin);

      const minimum = spiel.hoechster + schritt;
      const maximum = meine.einsatz + meine.chips;
      if (maximum >= minimum) {
        $("erhoehen").hidden = false;
        if (ziel < minimum || ziel > maximum) ziel = Math.min(maximum, minimum + schritt);
        ziel = Math.max(minimum, Math.min(maximum, Math.floor(ziel / schritt) * schritt));
        $("zielBetrag").textContent = euro(ziel);
        $("btnWeniger").disabled = ziel <= minimum;
        $("btnMehr").disabled = ziel >= maximum;
        $("btnErhoehen").textContent = "Erhöhen auf " + euro(ziel);
        $("btnErhoehen").onclick = () => führeAktion("raise", { betrag: ziel });
      }
    }

    if (spiel.status === "ende") {
      zeige("ende", true);
      $("endeTitel").textContent = "Partie beendet";
      $("endeNote").textContent = spiel.note || "";
    } else {
      zeige("ende", false);
    }
    if (passOffen) {
      $("passName").textContent = meine ? "Gib das Gerät an " + meine.name + " weiter." : "Gib das Gerät weiter.";
      zeige("passBlatt", true);
    } else {
      zeige("passBlatt", false);
    }
    $("btnEndeStart").hidden = online;
  }

  function führeAktion(name, daten) {
    const r = online ? onlineAktion(name, daten || {}) : spieleAktion(name, daten || {}, false);
    if (!r.ok) {
      const texte = {
        "betrag-ungueltig": "Der Einsatz muss eine Zahl in Cent sein.",
        "betrag-zu-klein": "Der Einsatz ist zu klein.",
        "aktion-nicht-erlaubt": "Diese Aktion ist gerade nicht möglich.",
        "spiel-laeuft-nicht": "Es läuft gerade keine Partie."
      };
      fehlerWo(texte[r.fehler] || r.fehler);
    }
    return r;
  }

  /* Kartenklang: ein Schlüssel je echtem Zug. Gleicher Stand → still, damit
     Statusabfragen und wiederholte Renderdurchläufe keinen Ton auslösen. */
  function zugSchluessel() {
    if (!spiel) return "";
    const leute = spiel.spieler.map((p) => [
      p.chips || 0, p.einsatz || 0, p.gesetzt || 0, p.raus ? 1 : 0,
      p.allIn ? 1 : 0, (p.hand || []).length, p.gehandelt ? 1 : 0
    ].join("/")).join("|");
    return [spiel.runde, spiel.hand, spiel.status, spiel.amZug, spiel.dealer,
      spiel.pot, spiel.hoechster, (spiel.tisch || []).join(","), leute].join(":");
  }

  function render() {
    $("btnStart").hidden = online;
    $("btnPauseStop").hidden = online;
    if (!spiel && !online) {
      zeichneStart();
      return;
    }
    zeige("start", false);
    zeige("spiel", true);
    if (!spiel || spiel.status === "invited") {
      zeichneLobby();
    } else {
      zeichneTisch();
    }
    if (spiel && window.Kartensound) Kartensound.zug(zugSchluessel());
    if (spiel && spiel.status === "ende" && !endGemeldet) {
      endGemeldet = true;
      const meine = ich();
      const gewonnen = !!(meine && spiel.gewinner && meine.name === spiel.gewinner);
      emit("ende", {
        grund: gewonnen ? "gewonnen" : "verloren",
        punkte: meine ? meine.chips : 0,
        level: 1, levelAnzahl: 1, tick: tick,
        gewinner: spiel.gewinner
      });
    }
    if (!spiel) $("pauseBlatt").hidden = true;
  }

  // ------------------------------------------------------------- Bedienung
  function starteAuswahl() {
    const r = führeAktion("start");
    if (!r.ok && r.fehler) fehlerWo(r.fehler);
  }

  function bindeBedienung() {
    document.querySelectorAll("#modusWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.modus = b.dataset.modus;
        render();
      });
    });
    document.querySelectorAll("#stufeWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.stufe = b.dataset.stufe;
        render();
      });
    });
    document.querySelectorAll("#anzahlWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        wahl.spielerzahl = Number(b.dataset.anzahl);
        render();
      });
    });
    document.querySelectorAll("#stilWahl button").forEach((b) => {
      b.addEventListener("click", () => {
        if (stilExtern) return;
        if (window.TGStil && TGStil.setze) TGStil.setze(b.dataset.stil === "normal" ? "klassisch" : b.dataset.stil);
        else setzeStil(b.dataset.stil, false);
      });
    });
    $("btnSolo").addEventListener("click", () => {
      const r = start({ modus: wahl.modus, stufe: wahl.stufe, spielerzahl: wahl.spielerzahl });
      if (!r.ok) fehlerWo(r.fehler);
    });
    $("btnPause").addEventListener("click", () => {
      const r = pause();
      if (!r.ok) fehlerWo(r.fehler);
    });
    $("btnStart").addEventListener("click", () => stop());
    $("btnWeiter").addEventListener("click", () => resume());
    $("btnPauseStop").addEventListener("click", () => {
      $("pauseBlatt").hidden = true;
      stop();
    });
    $("btnPassWeiter").addEventListener("click", () => {
      passOffen = false;
      render();
    });
    $("btnEndeStart").addEventListener("click", () => stop());
    $("btnNeu").addEventListener("click", () => führeAktion("reset"));
    $("btnWeniger").addEventListener("click", () => {
      const schritt = schrittFuer(spiel);
      ziel = Math.max((spiel ? spiel.hoechster : 0) + schritt, ziel - schritt);
      render();
    });
    $("btnMehr").addEventListener("click", () => {
      const meine = ich();
      if (!meine) return;
      const schritt = schrittFuer(spiel);
      ziel = Math.min(meine.einsatz + meine.chips, ziel + schritt);
      render();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (!$("pauseBlatt").hidden) { $("pauseBlatt").hidden = true; resume(); }
        else if (!$("passBlatt").hidden) { $("passBlatt").hidden = true; passOffen = false; render(); }
      }
    });
  }

  // ------------------------------------------------------------- Start
  function initialisiere() {
    wahl.stil = stilAusZentral(window.TGStil && TGStil.hole ? TGStil.hole() : "klassisch");
    setzeStil(wahl.stil, false);
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel((wert) => { if (!stilExtern) setzeStil(wert, false); });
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
  window.Poker = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisiere);
  } else {
    initialisiere();
  }
})();
