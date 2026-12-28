/* Binokel – Bedienung und Oberfläche.
   Regeln in regeln.js, Bots in bot.js. Hier Anzeige, Eingabe, Bot-Takt und Dialoge.
   Die Gestaltung kommt aus binokel.css und folgt html[data-stil] (TGStil aus ../../stil.js). */
(() => {
  "use strict";

  /* Name des Menschen aus dem Connector, Bot-Namen aus der gemeinsamen
     Namensbibliothek (../../bot-namen.js). */
  var MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName)
    ? (TGBotNamen.connectorName("") || "Du") : "Du";
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt || [MENSCH_NAME]);
    return [];
  }
  const R = window.BinokelRegeln;
  const B = window.BinokelBot;
  const $ = (id) => document.getElementById(id);
  const STUFEN_TEXT = {
    leicht: "Leicht: reizt vorsichtig, wählt den Trumpf nach der häufigsten Farbe und spielt die niedrigste erlaubte Karte.",
    mittel: "Mittel: bewertet Meldungen und Trumpfpotenzial, reizt bis zu einer sinnvollen Grenze, drückt die schwächsten Karten und spielt Stiche sauber.",
    schwer: "Schwer: wie Mittel, zusätzlich genauer beim Reizen und Drücken, schont Trümpfe und Asse beim Abwerfen und übernimmt nur, wenn es nötig ist."
  };
  const STUFEN_NAME = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const el = {
    app: $("app"), start: $("start"), spiel: $("spiel"),
    kopfInfo: $("kopfInfo"), btnRegeln: $("btnRegeln"), btnStart: $("btnStart"),
    vorschau: $("vorschau"), stufeText: $("stufeText"), zielText: $("zielText"),
    wahlStufe: $("wahlStufe"), wahlZiel: $("wahlZiel"),
    onlineBereich: $("onlineBereich"), onlineText: $("onlineText"), onlineKnoepfe: $("onlineKnoepfe"),
    startKnopf: $("startKnopf"), startRegeln: $("startRegeln"), fussnote: $("fussnote"),
    standLeiste: $("standLeiste"), infoLeiste: $("infoLeiste"),
    tischBereich: $("tischBereich"), gegnerReihe: $("gegnerReihe"), tischMitte: $("tischMitte"),
    stichBereich: $("stichBereich"),
    ansageBereich: $("ansageBereich"), ansageLog: $("ansageLog"), ansageWahl: $("ansageWahl"),
    handName: $("handName"), handInfo: $("handInfo"), handReihe: $("handReihe"),
    aktionsKnoepfe: $("aktionsKnoepfe"), hinweis: $("hinweis"),
    regelnDialog: $("regelnDialog"), regelnZu: $("regelnZu"),
    dialog: $("dialog"), dialogBlatt: $("dialogBlatt")
  };

  let state = null;
  let konfig = { stufe: "mittel", ziel: 1000 };
  let fehlerText = "";
  let botNotiz = "";
  let timer = 0;
  let ergebnisGezeigt = "";
  let ansicht = "start";
  let auswahl = [];
  let online = null;
  let onlineStand = null;
  let apiBereit = false;

  /* ---------------------------------------------------------- Hilfen */
  function teamMitglieder(s, t) {
    return (s.spieler || []).filter((p) => p.team === t).map((p) => p.name).join(" & ");
  }
  function teamBeschriftung(s, t) {
    const namen = teamMitglieder(s, t);
    return R.TEAM_NAME[t] + (namen ? " (" + namen + ")" : "");
  }
  function setzeTheme() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const stil = document.documentElement.dataset.stil || "klassisch";
    meta.content = stil === "maedchen" ? "#f7a6d4" : stil === "buben" ? "#06070a" : "#08120f";
  }
  function aktuelleSicht() {
    if (online) return onlineStand;
    return state ? R.sicht(state, 0) : null;
  }
  function apiFehler(code, feld) {
    const o = { ok: false, fehler: code };
    if (feld) o.feld = feld;
    return o;
  }
  function stilName() {
    return window.TGStil && typeof window.TGStil.hole === "function" ? window.TGStil.hole() : "klassisch";
  }
  function onlineSenden(aktion, daten) {
    const detail = Object.assign({ aktion: String(aktion) }, daten || {});
    try { window.dispatchEvent(new CustomEvent("binokel:aktion", { detail })); }
    catch (e) { return { ok: false, fehler: "Aktion konnte nicht gesendet werden." }; }
    return { ok: true, gesendet: true };
  }
  function tue(art, ...args) {
    return online ? onlineAktion(art, ...args) : handleAktion(art, ...args);
  }

  /* ---------------------------------------------------------- Kartenbild */
  function karteEl(k, opts) {
    opts = opts || {};
    const tag = opts.tag || "div";
    const box = document.createElement(tag);
    if (tag === "button") box.type = "button";
    box.className = "karte" + (opts.extra ? " " + opts.extra : "");
    if (k.id) box.dataset.id = k.id;
    box.dataset.farbe = k.farbe;
    box.dataset.wert = String(k.wert);
    box.setAttribute("aria-label", R.kartenName(k) + (opts.label ? ", " + opts.label : ""));
    for (const pos of ["oben", "unten"]) {
      const e = document.createElement("span");
      e.className = "k-ecke " + pos;
      const b = document.createElement("b");
      const s = document.createElement("span");
      b.textContent = R.WERT_TEXT[k.wert];
      s.textContent = R.FARBE_KURZ[k.farbe];
      e.append(b, s);
      box.appendChild(e);
    }
    const mitte = document.createElement("span");
    mitte.className = "k-mitte";
    const mb = document.createElement("b");
    const ms = document.createElement("span");
    mb.textContent = R.WERT_TEXT[k.wert];
    ms.textContent = R.FARBE_KURZ[k.farbe];
    mitte.append(mb, ms);
    box.appendChild(mitte);
    return box;
  }
  function rueckenEl() {
    const box = document.createElement("div");
    box.className = "karte ruecken";
    box.setAttribute("aria-hidden", "true");
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "BINOKEL";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "BINOKEL";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "B";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "herz", wert: 14 },
      { id: "v2", farbe: "gras", wert: 12 },
      { id: "v3", farbe: "schellen", wert: 11 },
      { id: "v4", farbe: "eichel", wert: 10 }
    ];
    for (const k of karten) el.vorschau.appendChild(karteEl(k));
  }

  /* ---------------------------------------------------------- Startseite */
  function aktualisiereKonfigUI() {
    document.querySelectorAll("#wahlStufe .wahl").forEach((b) => {
      const an = b.dataset.stufe === konfig.stufe;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    document.querySelectorAll("#wahlZiel .wahl").forEach((b) => {
      const an = Number(b.dataset.ziel) === konfig.ziel;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    if (el.stufeText) el.stufeText.textContent = STUFEN_TEXT[konfig.stufe] || STUFEN_TEXT.mittel;
    if (el.zielText) el.zielText.textContent = "Partie bis " + konfig.ziel + " Punkte. Bei 500 ist die Partie schneller vorbei; bei 1500 dauert sie länger.";
  }
  function zeigeAnsicht() {
    const start = ansicht === "start";
    el.app.classList.toggle("zeigt-start", start);
    el.app.classList.toggle("spielt", !start);
    el.start.hidden = !start;
    el.spiel.hidden = start;
    el.btnStart.hidden = start;
  }
  function zurStart() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) return { ok: false, fehler: "online-nicht-verfuegbar" };
    state = null; fehlerText = ""; botNotiz = ""; auswahl = []; ergebnisGezeigt = "";
    ansicht = "start"; zeigeAnsicht();
    el.onlineBereich.hidden = true;
    if (!el.dialog.hidden) el.dialog.hidden = true;
    aktualisiereKonfigUI();
    return { ok: true };
  }
  function start(config) {
    config = config || {};
    if (timer) { clearTimeout(timer); timer = 0; }
    if (config.stufe && STUFEN_NAME[config.stufe]) konfig.stufe = config.stufe;
    if (config.ziel && R.ZIELE.indexOf(Number(config.ziel)) >= 0) konfig.ziel = Number(config.ziel);
    fehlerText = ""; botNotiz = ""; auswahl = []; ergebnisGezeigt = "";
    state = R.neuesSpiel({
      bots: [false, true, true, true],
      namen: [MENSCH_NAME].concat(botNamenZiehen(3, [MENSCH_NAME])),
      stufe: konfig.stufe, ziel: Number(config.ziel || konfig.ziel), seed: config.seed
    });
    if (window.Kartensound) Kartensound.mischen();
    online = null; onlineStand = null;
    ansicht = "spiel"; zeigeAnsicht();
    zeichne(); planen();
    return { ok: true };
  }

  /* ---------------------------------------------------------- Online */
  function zeigeOnlineWarten(game) {
    ansicht = "start"; zeigeAnsicht();
    if (el.dialog && !el.dialog.hidden) el.dialog.hidden = true;
    el.onlineBereich.hidden = false;
    el.onlineText.innerHTML = "";
    el.onlineKnoepfe.innerHTML = "";
    const p = document.createElement("p");
    if (!game) {
      p.textContent = "Binokel: noch kein Tisch im Raum – genau 4 Spieler. Eröffne im Connector einen Tisch oder tritt bei.";
      el.onlineText.appendChild(p);
      return;
    }
    const sitze = Array.isArray(game.seats) ? game.seats : [];
    p.textContent = "Online-Tisch · " + sitze.length + " von 4 Plätzen belegt" + (game.ziel ? " · Ziel " + game.ziel : "") + ".";
    el.onlineText.appendChild(p);
    const liste = document.createElement("div");
    liste.className = "onlineSitze";
    sitze.forEach((s, i) => {
      const zeile = document.createElement("div");
      zeile.className = "onlineSitz";
      const teile = [];
      if (online && s.id === online.id) teile.push("Du");
      if (game.hostId && s.id === game.hostId) teile.push("Gastgeber");
      zeile.textContent = (i + 1) + ". " + s.name + (teile.length ? " (" + teile.join(", ") + ")" : "");
      liste.appendChild(zeile);
    });
    el.onlineText.appendChild(liste);
    const ichHost = !!(online && game.hostId === online.id);
    if (ichHost) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "knopf haupt";
      b.textContent = "Runde starten";
      b.disabled = sitze.length !== 4;
      b.addEventListener("click", () => onlineSenden("start", {}));
      el.onlineKnoepfe.appendChild(b);
      const w = document.createElement("p");
      w.className = "klein";
      w.textContent = sitze.length === 4 ? "Alle vier Plätze sind belegt – du kannst starten." : "Warte auf weitere Spieler (" + sitze.length + "/4).";
      el.onlineText.appendChild(w);
    } else {
      const w = document.createElement("p");
      w.className = "klein";
      w.textContent = sitze.length === 4 ? "Warte auf den Gastgeber – er startet die Partie." : "Warte auf weitere Spieler und den Gastgeber.";
      el.onlineText.appendChild(w);
    }
  }
  function onlineStandUebernehmen(game) {
    if (!online) return { ok: false, fehler: "online-nicht-aktiv" };
    if (game && typeof game === "object" && !Array.isArray(game) && Object.prototype.hasOwnProperty.call(game, "game") && game.game !== undefined) game = game.game;
    if (!game || typeof game !== "object" || Array.isArray(game)) {
      onlineStand = null;
      zeigeOnlineWarten(null);
      return { ok: true };
    }
    onlineStand = game;
    if (game.status === "invited") {
      zeigeOnlineWarten(game);
      return { ok: true };
    }
    fehlerText = "";
    if (game.status === "active" || game.status === "finished" || game.phase) {
      ansicht = "spiel"; zeigeAnsicht();
    }
    zeichne();
    return { ok: true };
  }
  function onlineAktion(art, ...args) {
    if (art === "bieten") return onlineSenden("bieten", {});
    if (art === "passen") return onlineSenden("passen", {});
    if (art === "druecken") return onlineSenden("druecken", { karten: (args[0] || []).slice() });
    if (art === "trumpf") return onlineSenden("trumpf", { farbe: String(args[0] || "") });
    if (art === "karte") return onlineSenden("karte", { karte: String(args[0] || "") });
    if (art === "naechsteRunde" || art === "weiter") return onlineSenden("naechsteRunde", {});
    if (art === "neuePartie") return onlineSenden("reset", {});
    if (art === "start") return onlineSenden("start", {});
    if (art === "leave") return onlineSenden("leave", {});
    return apiFehler("unbekannte-aktion");
  }
  function onlineTischVerlassen() {
    const r = onlineSenden("leave", {});
    online = null; onlineStand = null;
    ansicht = "start"; zeigeAnsicht();
    el.onlineBereich.hidden = true;
    return r;
  }

  /* ---------------------------------------------------------- Lokale Aktionen */
  function handleAktion(art, ...args) {
    if (!state) return apiFehler("spiel-nicht-bereit");
    let r;
    if (art === "bieten") r = R.bieten(state, 0);
    else if (art === "passen") r = R.passen(state, 0);
    else if (art === "druecken") { r = R.druecken(state, 0, args[0] || []); if (r.ok) auswahl = []; }
    else if (art === "trumpf") r = R.trumpfSagen(state, 0, String(args[0] || ""));
    else if (art === "karte") r = R.karteSpielen(state, 0, String(args[0] || ""));
    else if (art === "naechsteRunde" || art === "weiter") r = R.naechsteRunde(state);
    else if (art === "neuePartie") { start({ stufe: konfig.stufe, ziel: konfig.ziel }); return { ok: true }; }
    else return apiFehler("unbekannte-aktion");
    if (r && r.ok) fehlerText = "";
    else fehlerText = (r && r.fehler) || "Das ist gerade nicht möglich.";
    zeichne(); planen();
    return r || { ok: false, fehler: fehlerText };
  }
  function weiter() {
    if (online) {
      if (onlineStand && onlineStand.phase === "hand") return onlineSenden("naechsteRunde", {});
      return { ok: true, gesendet: false };
    }
    return handleAktion("naechsteRunde");
  }
  function botZug() {
    if (online || !state) return;
    const s = R.sicht(state, 0);
    if (!s || s.phase === "hand" || s.phase === "ende") return;
    const sitz = s.phase === "reizen" ? state.reiz.amZug : ((s.phase === "druecken" || s.phase === "trumpf") ? state.reizer : state.zug);
    if (sitz < 0 || !state.spieler[sitz] || !state.spieler[sitz].bot) return;
    const bs = R.sicht(state, sitz);
    const a = B.aktion(bs);
    if (!a) return;
    let r;
    if (a.art === "bieten") r = R.bieten(state, sitz);
    else if (a.art === "passen") r = R.passen(state, sitz);
    else if (a.art === "druecken") r = R.druecken(state, sitz, a.karten);
    else if (a.art === "trumpf") r = R.trumpfSagen(state, sitz, a.farbe);
    else if (a.art === "karte") r = R.karteSpielen(state, sitz, a.karte);
    else return;
    if (!r || !r.ok) fehlerText = (r && r.fehler) || "Der Bot konnte nicht spielen.";
    else { fehlerText = ""; if (state.phase !== "druecken") auswahl = []; }
    zeichne(); planen();
  }
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online || !state) return;
    const s = R.sicht(state, 0);
    if (!s || s.phase === "hand" || s.phase === "ende") return;
    const sitz = s.zug;
    if (sitz < 0) return;
    const p = state.spieler[sitz];
    if (!p || !p.bot) return;
    botNotiz = p.name + " denkt …";
    timer = setTimeout(() => { timer = 0; botZug(); }, 480);
  }

  /* ---------------------------------------------------------- Zeichnen */
  function zeichneStand(s) {
    el.standLeiste.innerHTML = "";
    for (let t = 0; t < 2; t++) {
      const box = document.createElement("div");
      box.className = "rubTeam standTeam" + (s.team === t ? " ich" : "");
      const kopf = document.createElement("div");
      kopf.className = "rubKopf";
      const name = document.createElement("b");
      name.textContent = R.TEAM_NAME[t];
      const mit = document.createElement("span");
      mit.className = "rubMit";
      mit.textContent = teamMitglieder(s, t);
      const punkte = document.createElement("span");
      punkte.className = "rubSpiele";
      const zahl = document.createElement("span");
      zahl.className = "standPunkte";
      zahl.textContent = String(s.stand[t] || 0);
      punkte.append(zahl, document.createTextNode(" P."));
      punkte.setAttribute("aria-label", (s.stand[t] || 0) + " Punkte von " + s.ziel);
      kopf.append(name, mit, punkte);
      const ziel = document.createElement("span");
      ziel.className = "rubZiel";
      ziel.textContent = "Ziel " + s.ziel;
      kopf.appendChild(ziel);
      box.appendChild(kopf);
      const zeile = document.createElement("div");
      zeile.className = "rubZeile";
      const stiche = document.createElement("span");
      stiche.append(document.createTextNode("Stiche "));
      const sb = document.createElement("b");
      sb.textContent = String((s.sticheTeam && s.sticheTeam[t]) || 0);
      stiche.appendChild(sb);
      const augen = document.createElement("span");
      augen.append(document.createTextNode("Augen "));
      const ab = document.createElement("b");
      ab.textContent = String((s.augenTeam && s.augenTeam[t]) || 0);
      augen.appendChild(ab);
      zeile.append(stiche, augen);
      box.appendChild(zeile);
      el.standLeiste.appendChild(box);
    }
  }
  function nameVon(s, sitz) {
    return s.spieler && s.spieler[sitz] ? s.spieler[sitz].name : R.SITZ_NAME[sitz] || "?";
  }
  function zeichneInfo(s) {
    let text = "";
    if (s.phase === "reizen") {
      text = "Runde " + s.runde + " · Reizen: ";
      text += s.reiz && s.reiz.bieter !== null ? "Höchstgebot " + s.reiz.hoechstes + " an " + nameVon(s, s.reiz.bieter) : "noch kein Gebot (Mindestgebot 150)";
      text += " · Am Zug: " + nameVon(s, s.reiz ? s.reiz.amZug : s.zug);
    } else if (s.phase === "druecken") {
      text = "Runde " + s.runde + " · " + nameVon(s, s.reizer) + " (Gebot " + s.reiz.hoechstes + ") nimmt den Dabb auf und drückt 4 Karten";
    } else if (s.phase === "trumpf") {
      text = "Runde " + s.runde + " · " + nameVon(s, s.reizer) + " (Gebot " + s.reiz.hoechstes + ") wählt den Trumpf";
    } else if (s.phase === "spiel") {
      text = "Runde " + s.runde + " · Gebot " + s.reiz.hoechstes + " von " + nameVon(s, s.reizer) +
        " · Trumpf " + s.trumpfName + " · Stich " + Math.min(s.stichNr, R.STICHE) + " von " + R.STICHE +
        " · Stiche " + R.TEAM_KURZ[0] + " " + s.sticheTeam[0] + " : " + s.sticheTeam[1] + " " + R.TEAM_KURZ[1];
    } else if (s.phase === "hand" || s.phase === "ende") {
      text = s.phase === "ende" ? "Partie beendet" : "Runde beendet";
    }
    el.infoLeiste.textContent = botNotiz ? text + " · " + botNotiz : text;
  }
  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    for (const p of s.spieler) {
      if (p.sitz === ich) continue;
      const box = document.createElement("div");
      const aktiv = s.phase !== "hand" && s.phase !== "ende" && s.zug === p.sitz;
      box.className = "gegner" + (aktiv ? " aktiv" : "");
      const ruecken = document.createElement("span");
      ruecken.className = "miniRuecken";
      for (let i = 0; i < Math.min(3, p.handAnzahl || 0); i++) ruecken.appendChild(document.createElement("i"));
      const text = document.createElement("div");
      const name = document.createElement("div");
      name.className = "gName";
      name.textContent = p.name;
      const inf = document.createElement("div");
      inf.className = "gInfo";
      inf.textContent = (p.handAnzahl || 0) + " Karten" + (p.bot && p.stufe ? " · " + (STUFEN_NAME[p.stufe] || p.stufe) : "");
      text.append(name, inf);
      box.append(ruecken, text);
      const tb = document.createElement("span");
      tb.className = "gBadge";
      tb.textContent = p.sitz === s.partner ? "Partner" : "Gegner";
      box.appendChild(tb);
      if (p.istGeber) {
        const b = document.createElement("span"); b.className = "gBadge"; b.textContent = "Geber"; box.appendChild(b);
      }
      if (p.istVorhand) {
        const b = document.createElement("span"); b.className = "gBadge"; b.textContent = "Vorhand"; box.appendChild(b);
      }
      if (p.istReizer && s.phase !== "reizen") {
        const b = document.createElement("span"); b.className = "gBadge"; b.textContent = "Spielmacher"; box.appendChild(b);
      }
      if (s.meldungen && s.meldungen.length) {
        const m = s.meldungen.find((x) => x.sitz === p.sitz);
        if (m && m.punkte > 0) {
          const mp = document.createElement("span");
          mp.className = "gPunkte";
          mp.textContent = "Meldung " + m.punkte;
          box.appendChild(mp);
        }
      }
      if (aktiv) {
        const ab = document.createElement("span"); ab.className = "gBadge"; ab.textContent = "am Zug"; box.appendChild(ab);
      }
      el.gegnerReihe.appendChild(box);
    }
  }
  function zeichneStich(s) {
    const zeige = s.phase === "spiel";
    el.stichBereich.hidden = !zeige;
    if (!zeige) return;
    el.stichBereich.innerHTML = "";
    const imStich = {};
    for (const x of s.stich || []) imStich[x.sitz] = x.karte;
    const zellen = [[2, "nord"], [1, "west"], [3, "ost"], [0, "sued"]];
    for (const [sitz, klasse] of zellen) {
      const zelle = document.createElement("div");
      zelle.className = "stichZelle " + klasse;
      if (imStich[sitz]) zelle.appendChild(karteEl(imStich[sitz]));
      else {
        zelle.classList.add("leer");
        zelle.textContent = nameVon(s, sitz);
      }
      el.stichBereich.appendChild(zelle);
    }
    const mitte = document.createElement("div");
    mitte.className = "stichMitte";
    const nr = document.createElement("b");
    nr.textContent = "Stich " + Math.min(s.stichNr, R.STICHE) + " von " + R.STICHE;
    mitte.appendChild(nr);
    if (s.trumpf) {
      const chip = document.createElement("span");
      chip.className = "stichTrumpf";
      chip.textContent = "Trumpf " + s.trumpfName;
      mitte.appendChild(chip);
    }
    el.stichBereich.appendChild(mitte);
  }
  function dabbReihe(s) {
    const box = document.createElement("div");
    box.className = "dabbReihe";
    const label = document.createElement("span");
    label.className = "dabbLabel";
    label.textContent = "Dabb (offen):";
    box.appendChild(label);
    for (const k of s.dabb || []) box.appendChild(karteEl(k));
    return box;
  }
  function zeichneAnsage(s, ich) {
    if (s.phase !== "reizen" && s.phase !== "druecken" && s.phase !== "trumpf") {
      el.ansageBereich.hidden = true;
      el.ansageLog.innerHTML = "";
      el.ansageWahl.innerHTML = "";
      return;
    }
    el.ansageBereich.hidden = false;
    el.ansageLog.innerHTML = "";
    for (const zeile of (s.log || []).slice(-7)) {
      const div = document.createElement("div");
      div.textContent = zeile;
      el.ansageLog.appendChild(div);
    }
    el.ansageWahl.innerHTML = "";
    if (s.phase === "reizen") {
      const info = document.createElement("div");
      info.className = "reizInfo";
      const text = s.reiz && s.reiz.bieter !== null ? ("Höchstgebot: " + s.reiz.hoechstes + " (" + nameVon(s, s.reiz.bieter) + ")") : "Noch kein Gebot – Mindestgebot 150";
      info.textContent = text;
      el.ansageWahl.appendChild(info);
      if (s.zug === ich && s.darfReizen) {
        const h = document.createElement("div");
        h.className = "ansageHinweis";
        h.textContent = "Du bist am Zug:";
        el.ansageWahl.appendChild(h);
        const reihe = document.createElement("div");
        reihe.className = "reizAktionen";
        const knopf = document.createElement("button");
        knopf.type = "button";
        knopf.className = "knopf haupt reizBieten";
        knopf.dataset.wert = String(s.reiz.hoechstes + 10);
        knopf.textContent = "Bieten (+10 → " + (s.reiz.hoechstes + 10) + ")";
        knopf.addEventListener("click", () => tue("bieten"));
        const passen = document.createElement("button");
        passen.type = "button";
        passen.className = "knopf reizPassen";
        passen.textContent = "Passen";
        passen.addEventListener("click", () => tue("passen"));
        reihe.append(knopf, passen);
        el.ansageWahl.appendChild(reihe);
      } else {
        const w = document.createElement("div");
        w.className = "reizWarten";
        w.textContent = (s.reiz ? nameVon(s, s.reiz.amZug) : "Mitspieler") + " überlegt …";
        el.ansageWahl.appendChild(w);
      }
    } else if (s.phase === "druecken") {
      if (s.dabb && s.dabb.length) el.ansageWahl.appendChild(dabbReihe(s));
      const h = document.createElement("div");
      h.className = "ansageHinweis";
      h.textContent = s.darfDruecken ? "Du bist Spielmacher: Wähle unten 4 Karten zum Drücken." : nameVon(s, s.reizer) + " hat den Dabb aufgenommen und drückt 4 Karten.";
      el.ansageWahl.appendChild(h);
    } else if (s.phase === "trumpf") {
      if (s.dabb && s.dabb.length) el.ansageWahl.appendChild(dabbReihe(s));
      if (s.darfTrumpf) {
        const h = document.createElement("div");
        h.className = "ansageHinweis";
        h.textContent = "Wähle die Trumpffarbe:";
        el.ansageWahl.appendChild(h);
        const reihe = document.createElement("div");
        reihe.className = "reizReihe";
        for (const f of R.FARBEN) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "reizBtn reizTrumpf";
          b.dataset.farbe = f;
          b.textContent = R.FARBE_TEXT[f];
          b.addEventListener("click", () => tue("trumpf", f));
          reihe.appendChild(b);
        }
        el.ansageWahl.appendChild(reihe);
      } else {
        const w = document.createElement("div");
        w.className = "reizWarten";
        w.textContent = nameVon(s, s.reizer) + " wählt den Trumpf …";
        el.ansageWahl.appendChild(w);
      }
    }
  }
  function zeichneHand(s, ich) {
    const p = s.spieler[ich];
    el.handName.textContent = R.SITZ_NAME[ich] + " · " + (online && p ? p.name : (p ? p.name : (ich === 0 ? MENSCH_NAME : "")));
    const teile = ["Runde " + s.runde];
    if (ich === s.geber) teile.push("Geber");
    if (ich === s.vorhand) teile.push("Vorhand");
    if (s.reizer === ich && s.phase !== "reizen") teile.push("Spielmacher");
    if (s.phase === "druecken" && s.reizer === ich) teile.push((s.hand || []).length + " Karten – 4 drücken");
    else if (s.trumpf) teile.push("Trumpf " + s.trumpfName);
    if (s.meldungen && s.meldungen.length) {
      const m = s.meldungen.find((x) => x.sitz === ich);
      if (m && m.punkte > 0) teile.push("Meldungen " + m.punkte);
    }
    el.handInfo.textContent = teile.join(" · ");

    el.handReihe.innerHTML = "";
    const hand = R.sortiereHand(s.hand || [], s.trumpf);
    const drueckModus = s.phase === "druecken" && s.darfDruecken;
    const spielModus = s.phase === "spiel" && s.zug === ich;
    const erlaubt = s.erlaubt || [];
    for (const k of hand) {
      let extra = "nichtwaehlbar";
      let label = R.kartenName(k);
      if (drueckModus) {
        extra = "waehlbar" + (auswahl.indexOf(k.id) >= 0 ? " gewaehlt" : "");
        label += auswahl.indexOf(k.id) >= 0 ? ", ausgewählt" : ", zum Drücken anklicken";
      } else if (spielModus) {
        if (erlaubt.indexOf(k.id) >= 0) { extra = "waehlbar erlaubt"; label += ", erlaubt"; }
        else label += ", nicht erlaubt";
      } else if (s.phase === "reizen" || s.phase === "trumpf") {
        extra = "nichtwaehlbar";
      }
      const b = karteEl(k, { tag: "button", extra, label });
      b.setAttribute("aria-pressed", drueckModus && auswahl.indexOf(k.id) >= 0 ? "true" : "false");
      b.addEventListener("click", () => {
        if (drueckModus) {
          const idx = auswahl.indexOf(k.id);
          if (idx >= 0) auswahl.splice(idx, 1);
          else if (auswahl.length < 4) auswahl.push(k.id);
          fehlerText = "";
          zeichne();
        } else if (spielModus) {
          if (erlaubt.indexOf(k.id) < 0) {
            fehlerText = "Du musst bedienen (Farbe, Trumpf oder überbieten).";
            zeichne();
            return;
          }
          tue("karte", k.id);
        }
      });
      el.handReihe.appendChild(b);
    }
  }
  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    if (s.phase === "druecken" && s.darfDruecken) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "btnDruecken";
      b.className = "hauptKnopf";
      b.disabled = auswahl.length !== 4;
      b.textContent = "4 Karten drücken (" + auswahl.length + "/4)";
      b.addEventListener("click", () => {
        if (auswahl.length !== 4) return;
        const ids = auswahl.slice();
        tue("druecken", ids);
      });
      el.aktionsKnoepfe.appendChild(b);
    }
    let hinweis = "";
    if (fehlerText) hinweis = fehlerText;
    else if (s.phase === "reizen") {
      hinweis = s.zug === ich ? "Du bist am Zug – biete +10 oder passe." : nameVon(s, s.reiz ? s.reiz.amZug : s.zug) + " ist am Zug.";
    } else if (s.phase === "druecken") {
      hinweis = s.darfDruecken ? "Wähle vier Karten zum Drücken." : nameVon(s, s.reizer) + " drückt vier Karten.";
    } else if (s.phase === "trumpf") {
      hinweis = s.darfTrumpf ? "Wähle die Trumpffarbe." : nameVon(s, s.reizer) + " wählt den Trumpf.";
    } else if (s.phase === "spiel") {
      if (s.zug === ich) {
        hinweis = erlaubteHinweis(s) || "Du bist am Zug: Klicke eine erlaubte Karte an.";
      } else {
        hinweis = nameVon(s, s.zug) + " ist am Zug.";
      }
    } else if (s.phase === "hand") {
      hinweis = "Runde beendet.";
    } else if (s.phase === "ende") {
      hinweis = "Partie beendet.";
    }
    el.hinweis.textContent = hinweis;
    el.hinweis.className = fehlerText ? "fehler" : "";
  }
  function erlaubteHinweis(s) {
    if (!s.erlaubt || s.erlaubt.length >= (s.hand || []).length) return "";
    return "Bedienpflicht: Es sind nur " + s.erlaubt.length + " Karten erlaubt.";
  }
  function zeichneDialog(s) {
    if (s.phase === "hand" || s.phase === "ende") {
      const key = String(s.runde) + ":" + s.phase + ":" + (s.ergebnis ? JSON.stringify(s.ergebnis.standNachher) : "");
      if (el.dialog.hidden || ergebnisGezeigt !== key) {
        ergebnisGezeigt = key;
        baueErgebnisDialog(s, s.ergebnis || {});
        el.dialog.hidden = false;
      }
    } else {
      ergebnisGezeigt = "";
      if (!el.dialog.hidden) el.dialog.hidden = true;
    }
  }
  function teamBlock(t, s, e) {
    const block = document.createElement("div");
    block.className = "teamWertung" + (t === s.team ? " ich" : "") + (e.beendet && e.siegerTeam === t ? " sieger" : "");
    const kopf = document.createElement("div");
    kopf.className = "twKopf";
    const links = document.createElement("b");
    links.textContent = teamBeschriftung(s, t);
    const rechts = document.createElement("span");
    rechts.className = "twGesamt";
    const diff = (e.standNachher[t] || 0) - (e.standVor[t] || 0);
    rechts.textContent = "Stand " + e.standNachher[t] + " P. (" + (diff >= 0 ? "+" : "") + diff + ")";
    kopf.append(links, rechts);
    block.appendChild(kopf);
    const zeilen = document.createElement("div");
    zeilen.className = "twZeilen";
    const werte = [
      ["Stiche", String((e.sticheTeam && e.sticheTeam[t]) || 0)],
      ["Augen", String((e.augenTeam && e.augenTeam[t]) || 0)],
      ["Meldungen", String((e.meldungenTeam && e.meldungenTeam[t]) || 0)]
    ];
    if (t === e.reizerTeam) werte.push(["Gedrückt", String(e.gedruecktPunkte || 0)]);
    werte.push(["Runde", "+" + e.punkteTeam[t] + " P."]);
    for (const [label, wert] of werte) {
      const sp = document.createElement("span");
      if (label === "Runde") sp.className = "twSumme";
      const i = document.createElement("i"); i.textContent = label;
      const b = document.createElement("b"); b.textContent = wert;
      sp.append(i, b);
      zeilen.appendChild(sp);
    }
    block.appendChild(zeilen);
    const posten = document.createElement("div");
    posten.className = "postenListe";
    for (const sp of e.meldungenSpieler || []) {
      if (sp.sitz % 2 !== t) continue;
      const z = document.createElement("div");
      z.className = "postenZeile";
      const links2 = document.createElement("span");
      links2.textContent = sp.name + ": " + (sp.punkte > 0 ? (sp.teile.length ? sp.teile.join(", ") : sp.punkte + " Meldung") : "keine Meldung") + (!sp.zaehlt && sp.punkte > 0 ? " – zählt nicht (kein Stich)" : "");
      const rechts2 = document.createElement("b");
      rechts2.textContent = "+" + sp.gutschrift;
      z.append(links2, rechts2);
      posten.appendChild(z);
    }
    if (posten.children.length) block.appendChild(posten);
    return block;
  }
  function baueErgebnisDialog(s, e) {
    el.dialogBlatt.innerHTML = "";
    const h2 = document.createElement("h2");
    if (e.beendet && e.siegerTeam !== null && e.siegerTeam !== undefined) h2.textContent = "Partie beendet – " + R.TEAM_NAME[e.siegerTeam] + " gewinnt";
    else h2.textContent = "Runde " + e.runde + " beendet";
    el.dialogBlatt.appendChild(h2);

    const p = document.createElement("p");
    p.className = "fallErgebnis";
    const stark = document.createElement("b");
    stark.textContent = "Spielmacher " + e.reizerName + " (Gebot " + e.gebot + ")";
    p.append(stark);
    const tricks = e.sticheTeam || [0, 0];
    p.append(" · Trumpf " + e.trumpfName + " · Stiche " + R.TEAM_KURZ[0] + " " + tricks[0] + " : " + tricks[1] + " " + R.TEAM_KURZ[1] +
      " · " + R.TEAM_NAME[e.reizerTeam] + (e.gemacht ? " erreicht das Gebot" : " verfehlt das Gebot (" + (e.abzug >= 0 ? "+" : "") + e.abzug + " Punkte)") +
      ". Stand " + e.standNachher[0] + " : " + e.standNachher[1] + ".");
    el.dialogBlatt.appendChild(p);

    if (e.gedrueckt && e.gedrueckt.length) {
      const g = document.createElement("p");
      g.className = "ergebnisText";
      g.textContent = "Gedrückt von " + e.reizerName + ": " + e.gedrueckt.map((k) => R.kartenName(k)).join(", ") + " (" + e.gedruecktPunkte + " Augen).";
      el.dialogBlatt.appendChild(g);
    }
    for (let t = 0; t < 2; t++) el.dialogBlatt.appendChild(teamBlock(t, s, e));
    if (e.beendet && e.siegerTeam !== null && e.siegerTeam !== undefined) {
      const sieg = document.createElement("p");
      sieg.className = "siegZeile";
      sieg.textContent = "Partie gewonnen: " + teamBeschriftung(s, e.siegerTeam) + " mit " +
        e.standNachher[e.siegerTeam] + " : " + e.standNachher[1 - e.siegerTeam] + " Punkten (Ziel " + e.ziel + ").";
      el.dialogBlatt.appendChild(sieg);
    }

    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const ichHost = !online || !!(online && onlineStand && onlineStand.hostId === online.id);
    if (ichHost) {
      const haupt = document.createElement("button");
      haupt.type = "button";
      haupt.className = "hauptKnopf";
      if (e.beendet) {
        haupt.textContent = "Neue Partie";
        haupt.addEventListener("click", () => { if (online) onlineAktion("neuePartie"); else start({ stufe: konfig.stufe, ziel: konfig.ziel }); });
      } else {
        haupt.textContent = "Nächste Runde";
        haupt.addEventListener("click", () => weiter());
      }
      knoepfe.appendChild(haupt);
    } else {
      const hinweis = document.createElement("p");
      hinweis.className = "blattHinweis";
      hinweis.textContent = e.beendet ? "Der Gastgeber startet eine neue Partie." : "Der Gastgeber beginnt die nächste Runde.";
      el.dialogBlatt.appendChild(hinweis);
    }
    const zweit = document.createElement("button");
    zweit.type = "button";
    zweit.className = "zweitKnopf";
    zweit.textContent = online ? "Tisch verlassen" : "Zum Start";
    zweit.addEventListener("click", () => {
      if (online) {
        onlineTischVerlassen();
        el.dialog.hidden = true;
      } else {
        el.dialog.hidden = true;
        zurStart();
      }
    });
    knoepfe.appendChild(zweit);
    el.dialogBlatt.appendChild(knoepfe);
  }
  function zeichne() {
    const s = aktuelleSicht();
    if (!s) {
      ansicht = "start"; zeigeAnsicht();
      if (!el.dialog.hidden) el.dialog.hidden = true;
      return;
    }
    if (online && s.status === "invited") { zeigeOnlineWarten(s); return; }
    if (ansicht !== "spiel") { ansicht = "spiel"; zeigeAnsicht(); }
    if (online && s.status === "invited") return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    zeichneStand(s);
    zeichneInfo(s);
    zeichneGegner(s, ich);
    zeichneStich(s);
    zeichneAnsage(s, ich);
    zeichneHand(s, ich);
    zeichneAktionen(s, ich);
    zeichneDialog(s);
    if (window.Kartensound) Kartensound.zug(zugSchluessel(s));
  }

  // Klang-Schlüssel: ändert sich nur mit einem echten Zug, nicht mit Auswahl oder Anzeige.
  function zugSchluessel(s) {
    if (!s || s.status === "invited") return "";
    const spieler = Array.isArray(s.spieler) ? s.spieler : [];
    const stich = Array.isArray(s.stich) ? s.stich : [];
    const reiz = s.reiz
      ? [s.reiz.hoechstes, s.reiz.bieter, s.reiz.amZug,
          (s.reiz.aktive || []).join("."),
          (s.reiz.gebote || []).map(function (b) { return b.sitz + ":" + b.wert; }).join(".")].join("/")
      : "-";
    return [s.phase || "", s.runde || 0, s.zug, s.geber, s.vorhand,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      stich.map(function (x) { return x.sitz + ":" + (x.karte && x.karte.id || ""); }).join(","),
      s.stichNr || 0, s.reizer === undefined ? "-" : s.reizer, s.trumpf || "",
      s.dabbAnzahl || 0, s.gedruecktAnzahl || 0, reiz,
      (s.meldungen || []).length, (s.stand || []).join(","), (s.verlauf || []).length].join("|");
  }

  /* ---------------------------------------------------------- API */
  function startApi(config) {
    if (config === undefined) config = {};
    if (config === null || typeof config !== "object" || Array.isArray(config)) return apiFehler("konfig-muss-objekt-sein");
    for (const k of Object.keys(config)) {
      if (["online", "stufe", "ziel", "seed", "geber", "modus", "stil", "marke", "spielerAnzahl", "haende", "dabb"].indexOf(k) < 0) return apiFehler("unbekanntes-feld", k);
    }
    if (config.online !== undefined) {
      const o = config.online;
      if (o === null || typeof o !== "object" || Array.isArray(o)) return apiFehler("online-muss-objekt-sein", "online");
      for (const k of Object.keys(o)) if (k !== "id" && k !== "name" && k !== "marke") return apiFehler("unbekanntes-feld", "online." + k);
      if (typeof o.id !== "string" || !o.id) return apiFehler("online-id-fehlt", "online.id");
      if (o.name !== undefined && typeof o.name !== "string") return apiFehler("name-muss-text-sein", "online.name");
      if (timer) { clearTimeout(timer); timer = 0; }
      state = null;
      online = { id: o.id, name: o.name || "Spieler" };
      onlineStand = null;
      auswahl = []; fehlerText = ""; ergebnisGezeigt = "";
      if (!el.dialog.hidden) el.dialog.hidden = true;
      zeigeOnlineWarten(null);
      return { ok: true, gestartet: false, modus: "online", stil: stilName() };
    }
    if (config.modus !== undefined && typeof config.modus !== "string") return apiFehler("modus-muss-text-sein", "modus");
    if (config.modus && ["bot", "lokal", "online"].indexOf(config.modus) < 0) return apiFehler("unbekannter-modus", "modus");
    if (online) return { ok: true, gestartet: false, modus: "online", stil: stilName() };
    const lokal = ["stufe", "ziel", "seed", "geber"].some((k) => Object.prototype.hasOwnProperty.call(config, k));
    if (lokal || config.modus === "bot" || config.modus === "lokal") {
      const r = start(config);
      return Object.assign({ modus: "bot", stil: stilName() }, r, { gestartet: true });
    }
    return { ok: true, gestartet: false, modus: "bot", stil: stilName() };
  }
  function einstellungenApi() {
    return {
      stile: ["klassisch", "maedchen", "buben"], stil: stilName(),
      modi: ["bot", "online"], modus: online ? "online" : "bot",
      spielerAnzahl: R.SPIELER, stufen: ["leicht", "mittel", "schwer"], stufe: konfig.stufe,
      ziele: R.ZIELE.slice(), ziel: konfig.ziel, online: !!online
    };
  }
  function zustandApi() {
    const s = aktuelleSicht();
    const spieler = s ? (Array.isArray(s.spieler) && s.spieler.length ? s.spieler : (Array.isArray(s.seats) ? s.seats : [])) : [];
    return {
      laeuft: !!s && s.status !== "finished" && s.status !== "invited" && ["reizen", "druecken", "trumpf", "spiel"].indexOf(s.phase) >= 0,
      startbildschirm: !s || s.status === "invited", pausiert: false,
      phase: s ? s.phase : "start", modus: online ? "online" : "bot",
      runde: s ? s.runde : 0, ziel: s ? s.ziel : konfig.ziel, spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      team: s ? s.team : 0, partner: s ? s.partner : 2,
      geber: s ? s.geber : -1, vorhand: s ? s.vorhand : -1,
      reizer: s ? s.reizer : null, trumpf: s ? s.trumpf : null,
      stand: s ? s.stand : [0, 0], hostId: online && onlineStand ? onlineStand.hostId || null : null
    };
  }
  function regelnOeffnen() {
    el.regelnDialog.hidden = false;
    const z = el.regelnZu;
    if (z && typeof z.focus === "function") { try { z.focus(); } catch (e) { /* egal */ } }
    return { ok: true };
  }
  function regelnSchliessen() { el.regelnDialog.hidden = true; }
  function aktionApi(name, daten) {
    if (!apiBereit) return apiFehler("spiel-nicht-bereit");
    if (name === "stand") {
      const g = daten && typeof daten === "object" ?
        (typeof daten.spiel === "object" && daten.spiel ? daten.spiel : (typeof daten.status === "string" || typeof daten.phase === "string" ? daten : (daten.game !== undefined ? daten : null))) : null;
      return onlineStandUebernehmen(g);
    }
    if (daten === null) return apiFehler("daten-muessen-objekt-sein");
    if (daten === undefined) daten = {};
    if (typeof daten !== "object" || Array.isArray(daten)) return apiFehler("daten-muessen-objekt-sein");
    if (name === "start") return startApi(daten);
    if (name === "regeln") return regelnOeffnen();
    if (name === "startseite" || name === "verlassen") {
      if (online) return onlineTischVerlassen();
      zurStart();
      return { ok: true };
    }
    if (name === "aufloesen") {
      if (!online) return apiFehler("nicht-online");
      const r = onlineSenden("close", {});
      if (r.ok) { onlineStand = null; zeigeOnlineWarten(null); }
      return r;
    }
    if (name === "pause") return { ok: false, fehler: "pause-nicht-verfuegbar" };
    if (name === "weiter" || name === "naechsteRunde") return weiter();
    if (name === "neu") {
      if (online) return onlineAktion("neuePartie");
      start({ stufe: konfig.stufe, ziel: konfig.ziel });
      return { ok: true };
    }
    if (name === "bieten" || name === "passen") return tue(name);
    if (name === "druecken") return tue("druecken", Array.isArray(daten.karten) ? daten.karten : []);
    if (name === "trumpf") return tue("trumpf", String(daten.farbe || ""));
    if (name === "karte") return tue("karte", String(daten.karte || ""));
    return apiFehler("unbekannte-aktion");
  }
  const api = Object.freeze({
    version: 1,
    get bereit() { return apiBereit; },
    whenReady() { return Promise.resolve({ ok: true, version: 1 }); },
    start: startApi,
    einstellungen: einstellungenApi,
    zustand: zustandApi,
    startbildschirm: () => { if (online) return { ok: false, fehler: "online-nicht-verfuegbar" }; return zurStart(); },
    stop: () => { if (online) return { ok: false, fehler: "online-nicht-verfuegbar" }; return zurStart(); },
    stand: (game) => onlineStandUebernehmen(game),
    aktion: aktionApi,
    zurStart, weiter,
    sicht: () => aktuelleSicht(),
    konfig: () => Object.assign({}, konfig),
    botZug: () => {
      if (online) return;
      if (timer) { clearTimeout(timer); timer = 0; }
      botZug();
    },
    neuZeichnen: () => { if (aktuelleSicht()) { fehlerText = ""; zeichne(); planen(); } },
    regelnOeffnen
  });
  window.Binokel = api;

  /* ---------------------------------------------------------- Start */
  function init() {
    bauVorschau();
    aktualisiereKonfigUI();
    zeigeAnsicht();
    setzeTheme();
    if (window.TGStil && typeof window.TGStil.beiWechsel === "function") {
      window.TGStil.beiWechsel(() => { setzeTheme(); });
    }
    document.querySelectorAll("#wahlStufe .wahl").forEach((b) => {
      b.addEventListener("click", () => { konfig.stufe = b.dataset.stufe; aktualisiereKonfigUI(); });
    });
    document.querySelectorAll("#wahlZiel .wahl").forEach((b) => {
      b.addEventListener("click", () => { konfig.ziel = Number(b.dataset.ziel); aktualisiereKonfigUI(); });
    });
    if (el.startKnopf) el.startKnopf.addEventListener("click", () => { start({ stufe: konfig.stufe, ziel: konfig.ziel }); });
    if (el.btnRegeln) el.btnRegeln.addEventListener("click", regelnOeffnen);
    if (el.startRegeln) el.startRegeln.addEventListener("click", regelnOeffnen);
    if (el.regelnZu) el.regelnZu.addEventListener("click", regelnSchliessen);
    if (el.regelnDialog) el.regelnDialog.addEventListener("click", (e) => { if (e.target === el.regelnDialog) regelnSchliessen(); });
    if (el.btnStart) el.btnStart.addEventListener("click", () => { if (online) onlineTischVerlassen(); else zurStart(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.regelnDialog && !el.regelnDialog.hidden) regelnSchliessen();
    });
  }
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("binokel:bereit", { detail: { version: 1 } })); } catch (e) {}
})();
