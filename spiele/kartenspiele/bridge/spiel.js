/* Bridge – Bedienung und Oberfläche.
   Regeln liegen vollständig in regeln.js, Bots in bot.js. Hier nur Anzeige,
   Eingabe, Bot-Takt und Dialoge. Die Gestaltung kommt aus bridge.css und folgt
   html[data-stil] (TGStil aus ../../stil.js); eine eigene Stilwahl gibt es nicht. */
(() => {
  "use strict";
  const R = window.BridgeRegeln;
  const B = window.BridgeBot;
  const $ = (id) => document.getElementById(id);
  const STUFEN_TEXT = {
    leicht: "Leicht: öffnet erst ab 13 Punkten ohne Verteilungspunkte, überbietet nicht und spielt die niedrigste erlaubte Karte.",
    mittel: "Mittel: natürliches Reizen mit Verteilungspunkten, Überruf und Antworten; zweite Hand niedrig, dritte Hand hoch, billig stechen.",
    schwer: "Schwer: öffnet auch mit 11 Punkten und Verteilung, nutzt Meisterkarten und zeichnet Trumpf; doublet seltene gegnerische Kontrakte."
  };
  const STUFEN_NAME = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const ROLLEN_NAME = { declarer: "Alleinspieler", dummy: "Dummy", verteidiger: "Verteidiger" };
  const el = {
    app: $("app"), start: $("start"), spiel: $("spiel"),
    kopfInfo: $("kopfInfo"), btnRegeln: $("btnRegeln"), btnStart: $("btnStart"),
    vorschau: $("vorschau"), stufeText: $("stufeText"), rubberText: $("rubberText"),
    wahlStufe: $("wahlStufe"), wahlRubber: $("wahlRubber"),
    onlineBereich: $("onlineBereich"), onlineText: $("onlineText"), onlineKnoepfe: $("onlineKnoepfe"),
    startKnopf: $("startKnopf"), startRegeln: $("startRegeln"), fussnote: $("fussnote"),
    rubberLeiste: $("rubberLeiste"), kontraktLeiste: $("kontraktLeiste"),
    tischBereich: $("tischBereich"), gegnerReihe: $("gegnerReihe"), tischMitte: $("tischMitte"),
    stichBereich: $("stichBereich"),
    dummyBereich: $("dummyBereich"), dummyName: $("dummyName"), dummyInfo: $("dummyInfo"), dummyReihe: $("dummyReihe"),
    reizBereich: $("reizBereich"), reizLog: $("reizLog"), reizWahl: $("reizWahl"),
    handName: $("handName"), handInfo: $("handInfo"), handReihe: $("handReihe"),
    aktionsKnoepfe: $("aktionsKnoepfe"), hinweis: $("hinweis"),
    regelnDialog: $("regelnDialog"), regelnZu: $("regelnZu"),
    dialog: $("dialog"), dialogBlatt: $("dialogBlatt")
  };

  let state = null;
  let konfig = { stufe: "mittel", rubber: 2 };
  let fehlerText = "";
  let botNotiz = "";
  let timer = 0;
  let ergebnisGezeigt = "";
  let ansicht = "start";
  let reizLevel = 1;
  let reizStrain = "kreuz";
  let online = null;       // { id, name }
  let onlineStand = null;  // Sicht vom Server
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
  function onlineSenden(aktion, daten) {
    const detail = Object.assign({ aktion: String(aktion) }, daten || {});
    try { window.dispatchEvent(new CustomEvent("bridge:aktion", { detail })); }
    catch (e) { return { ok: false, fehler: "Aktion konnte nicht gesendet werden." }; }
    return { ok: true, gesendet: true };
  }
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
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "BRIDGE";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "BRIDGE";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "B";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "pik", wert: 14 },
      { id: "v2", farbe: "herz", wert: 13 },
      { id: "v3", farbe: "kreuz", wert: 7 }
    ];
    for (const k of karten) el.vorschau.appendChild(karteEl(k));
  }
  function aktualisiereKonfigUI() {
    document.querySelectorAll("#wahlStufe .wahl").forEach((b) => {
      const an = b.dataset.stufe === konfig.stufe;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    document.querySelectorAll("#wahlRubber .wahl").forEach((b) => {
      const an = Number(b.dataset.rubber) === konfig.rubber;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    if (el.stufeText) el.stufeText.textContent = STUFEN_TEXT[konfig.stufe] || "";
    if (el.rubberText) {
      el.rubberText.textContent = konfig.rubber === 1
        ? "Einzelspiel: Das erste gewonnene Spiel beendet die Partie (Rubber-Bonus 500)."
        : "Rubber: Bis ein Team zwei Spiele gewonnen hat (Rubber-Bonus 500, bei 2:1 700).";
    }
  }

  /* ------------------------------------------------------ Spiel starten */
  function uebernehmeKonfig(opts) {
    if (!opts) return;
    if (["leicht", "mittel", "schwer"].includes(opts.stufe)) konfig.stufe = opts.stufe;
    const r = Number(opts.rubber);
    if (R.RUBBER_ZIELE.includes(r)) konfig.rubber = r;
  }

  function start(opts) {
    opts = opts || {};
    if (online) return false;
    if (timer) { clearTimeout(timer); timer = 0; }
    uebernehmeKonfig(opts);
    const spielOpts = { stufe: konfig.stufe, rubber: konfig.rubber };
    if (opts.seed !== undefined) spielOpts.seed = opts.seed;
    if (opts.geber !== undefined) spielOpts.geber = opts.geber;
    state = R.neuesSpiel(spielOpts);
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
    reizLevel = 1; reizStrain = "kreuz";
    ansicht = "spiel";
    el.dialog.hidden = true;
    el.regelnDialog.hidden = true;
    el.spiel.hidden = false;
    el.btnStart.hidden = false;
    el.app.classList.remove("zeigt-start");
    el.app.classList.add("spielt");
    aktualisiereKonfigUI();
    zeichne();
    planen();
    return true;
  }

  function zurStart() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (el.onlineBereich) el.onlineBereich.hidden = true;
    document.querySelectorAll(".lokalKasten").forEach((k) => { k.hidden = false; });
    state = null;
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
    ansicht = "start";
    el.dialog.hidden = true;
    el.spiel.hidden = true;
    el.btnStart.hidden = true;
    el.startKnopf.disabled = false;
    el.startKnopf.textContent = "SPIEL STARTEN";
    el.app.classList.add("zeigt-start");
    el.app.classList.remove("spielt");
    el.kopfInfo.textContent = "Partnerspiel mit 52 Karten";
    if (el.fussnote) el.fussnote.textContent = "Lokal am Gerät · Team Nord-Süd: du und Nord · Team Ost-West: West und Ost · Regeln jederzeit über „? Regeln“";
    aktualisiereKonfigUI();
  }

  function weiter() {
    if (online) {
      const s = onlineStand;
      if (!s || s.phase !== "runde") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
      if (s.hostId && online && s.hostId !== online.id) {
        fehlerText = "Der Gastgeber beginnt die nächste Runde.";
        zeichne();
        return { ok: false, fehler: fehlerText };
      }
      fehlerText = "";
      return onlineSenden("naechsteRunde", {});
    }
    if (!state || state.phase !== "runde") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    if (timer) { clearTimeout(timer); timer = 0; }
    const r = R.naechsteRunde(state);
    if (!r.ok) return r;
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
    reizLevel = 1; reizStrain = "kreuz";
    el.dialog.hidden = true;
    zeichne();
    planen();
    return r;
  }

  function onlineseitzTag(p, g) {
    const teile = [];
    if (online && p.id && p.id === online.id) teile.push("Du");
    if (g && g.hostId && p.id === g.hostId) teile.push("Gastgeber");
    return teile.join(" · ");
  }

  function lobbyKnopf(text, fn, haupt) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (haupt ? " haupt" : "");
    b.textContent = text;
    b.addEventListener("click", fn);
    return b;
  }

  function zeichneOnlineBereich(g) {
    if (!el.onlineBereich) return;
    if (!online) { el.onlineBereich.hidden = true; return; }
    el.onlineBereich.hidden = false;
    document.querySelectorAll(".lokalKasten").forEach((k) => { k.hidden = true; });
    el.onlineText.innerHTML = "";
    el.onlineKnoepfe.innerHTML = "";
    const sitze = g && Array.isArray(g.seats) ? g.seats : [];
    const hostId = (g && (g.hostId || (g.host && g.host.id))) || "";
    const ichHost = !!hostId && hostId === online.id;
    if (!g || g.status !== "invited") {
      const p = document.createElement("p");
      p.style.margin = "0";
      p.textContent = sitze.length
        ? "Online-Tisch · " + sitze.length + " von 4 Plätzen belegt"
        : "Im Connector einen Bridge-Tisch eröffnen oder beitreten. Sobald vier Plätze belegt sind, startet der Gastgeber das Rubber.";
      el.onlineText.appendChild(p);
      if (sitze.length) el.onlineKnoepfe.appendChild(lobbyKnopf("Zum Spiel", () => { if (g) oeffneOnlineSpiel(); }));
      return;
    }
    const kopf = document.createElement("div");
    kopf.textContent = "Online-Tisch · " + sitze.length + " von 4 Plätzen belegt";
    el.onlineText.appendChild(kopf);
    const liste = document.createElement("div");
    liste.className = "sitzListe";
    for (let i = 0; i < 4; i++) {
      const p = sitze[i];
      const zeile = document.createElement("div");
      zeile.className = "sitz" + (p && online && p.id === online.id ? " ich" : "");
      const nr = document.createElement("span");
      nr.className = "sitzNr";
      nr.textContent = String(i + 1) + ".";
      zeile.appendChild(nr);
      if (p) {
        const name = document.createElement("span");
        name.className = "sitzName";
        name.textContent = p.name || "Spieler";
        const tag = document.createElement("span");
        tag.className = "sitzTag";
        tag.textContent = onlineseitzTag(p, { hostId });
        zeile.append(name, tag);
      } else {
        const leer = document.createElement("span");
        leer.className = "sitzName sitzLeer";
        leer.textContent = "Frei";
        zeile.appendChild(leer);
      }
      liste.appendChild(zeile);
    }
    el.onlineText.appendChild(liste);
    const info = document.createElement("p");
    info.className = "klein";
    info.style.margin = "2px 0 0";
    el.onlineText.appendChild(info);
    if (ichHost) {
      if (sitze.length === 4) {
        el.onlineKnoepfe.appendChild(lobbyKnopf("Runde starten", () => { onlineSenden("start", {}); }, true));
        info.textContent = "Alle vier Plätze sind besetzt. Du kannst hier oder über „Los“ im Connector starten.";
      } else {
        info.textContent = "Warte auf Mitspieler. Du kannst auch im Connector starten.";
      }
    } else {
      info.textContent = sitze.length === 4
        ? "Warte auf den Gastgeber – er startet die Runde."
        : "Warte auf weitere Spieler und den Gastgeber.";
    }
  }

  function zeigeOnlineWarten(g) {
    if (timer) { clearTimeout(timer); timer = 0; }
    state = null;
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
    ansicht = "start";
    el.dialog.hidden = true;
    el.spiel.hidden = true;
    el.btnStart.hidden = true;
    el.app.classList.add("zeigt-start");
    el.app.classList.remove("spielt");
    el.startKnopf.disabled = true;
    el.startKnopf.textContent = "WARTE AUF START …";
    if (el.fussnote) el.fussnote.textContent = "Online im Connector · genau 4 Spieler · Regeln wie lokal";
    aktualisiereKonfigUI();
    if (g && g.status === "invited") {
      const sitze = Array.isArray(g.seats) ? g.seats : [];
      const namen = sitze.map((p) => p.name).filter(Boolean).join(", ");
      el.kopfInfo.textContent = "Online · " + sitze.length + " von 4 Plätzen" + (namen ? " · " + namen : "");
      if (el.stufeText) el.stufeText.textContent = "Im Connector startet der Gastgeber das Rubber.";
    } else {
      el.kopfInfo.textContent = "Online · warte auf den Tisch …";
      if (el.stufeText) el.stufeText.textContent = "Im Connector einen Tisch eröffnen oder beitreten.";
    }
    zeichneOnlineBereich(g);
  }

  function oeffneOnlineSpiel() {
    ansicht = "spiel";
    el.dialog.hidden = true;
    el.regelnDialog.hidden = true;
    el.spiel.hidden = false;
    el.btnStart.hidden = true;
    el.app.classList.remove("zeigt-start");
    el.app.classList.add("spielt");
  }

  function onlineStandUebernehmen(game) {
    if (!online) return { ok: false, fehler: "online-nicht-aktiv" };
    if (!game || typeof game !== "object") {
      onlineStand = null;
      zeigeOnlineWarten(null);
      return { ok: true };
    }
    onlineStand = game;
    if (game.status === "invited") {
      zeigeOnlineWarten(game);
      return { ok: true };
    }
    zeichneOnlineBereich(game);
    if (ansicht !== "spiel") oeffneOnlineSpiel();
    fehlerText = "";
    zeichne();
    return { ok: true };
  }

  function onlineTischVerlassen() {
    if (!online) return { ok: false, fehler: "nicht-online" };
    const r = onlineSenden("leave", {});
    if (r.ok) {
      onlineStand = null;
      zeigeOnlineWarten(null);
    }
    return r;
  }

  /* ------------------------------------------------------------ Zeichnen */
  function zeichne() {
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    let info = "Runde " + s.runde + " · " + R.TEAM_NAME[0] + " " + s.rubber.spiele[0] + " : " + s.rubber.spiele[1] + " " + R.TEAM_NAME[1] + " · Rubber bis " + s.rubberZiel;
    if (s.phase === "ende") info += " · Partie beendet";
    else if (s.phase === "runde") info += " · Runde beendet";
    else if (s.phase === "bieten") info += s.zug === ich ? " · Du reizt" : " · " + s.spieler[s.zug].name + " reizt";
    else if (s.zug === ich) info += " · Du bist am Zug";
    else info += " · " + (s.spieler[s.zug] ? s.spieler[s.zug].name : "Jemand") + " ist am Zug";
    el.kopfInfo.textContent = info;
    zeichneRubber(s, ich);
    zeichneKontrakt(s, ich);
    zeichneGegner(s, ich);
    zeichneStich(s, ich);
    zeichneDummy(s, ich);
    zeichneHand(s, ich);
    zeichneReizung(s, ich);
    zeichneAktionen(s, ich);
    if ((s.phase === "runde" || s.phase === "ende") && s.ergebnis) {
      const key = String(s.runde) + ":" + (s.ergebnis.eingepasst ? "pass" : "spiel") + ":" + (s.ergebnis.rubberBeendet ? "ende" : "runde");
      if (ergebnisGezeigt !== key) { ergebnisGezeigt = key; zeigeErgebnis(s, s.ergebnis); }
    } else {
      ergebnisGezeigt = "";
      if (!el.dialog.hidden) el.dialog.hidden = true;
    }
    if (window.Kartensound) Kartensound.zug(zugSchluessel(s));
  }

  // Klang-Schlüssel: ändert sich nur mit einem echten Zug, nicht mit Auswahl oder Anzeige.
  function zugSchluessel(s) {
    if (!s || s.status === "invited") return "";
    const spieler = Array.isArray(s.spieler) ? s.spieler : [];
    const stich = Array.isArray(s.stich) ? s.stich : [];
    const auktion = s.auktion
      ? [s.auktion.zug, s.auktion.index, s.auktion.passe,
          (s.auktion.gebote || []).length, (s.auktion.log || []).length].join("/")
      : "-";
    return [s.phase || "", s.runde || 0, s.zug, s.spielSitz, s.geber,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      stich.map(function (x) { return x.sitz + ":" + (x.karte && x.karte.id || ""); }).join(","),
      s.stichNr || 0, (s.gespielt || []).length,
      s.kontraktKurz || "", s.declarer === undefined ? "-" : s.declarer,
      s.dummy === undefined ? "-" : s.dummy, s.dummyOffen ? 1 : 0, auktion,
      s.rubber && Array.isArray(s.rubber.spiele) ? s.rubber.spiele.join(",") : ""].join("|");
  }

  function zeichneRubber(s, ich) {
    el.rubberLeiste.innerHTML = "";
    for (let t = 0; t < 2; t++) {
      const box = document.createElement("div");
      box.className = "rubTeam" + (s.team === t ? " ich" : "");
      const kopf = document.createElement("div");
      kopf.className = "rubKopf";
      const name = document.createElement("b");
      name.textContent = R.TEAM_NAME[t];
      const mit = document.createElement("span");
      mit.className = "rubMit";
      mit.textContent = teamMitglieder(s, t);
      const spiele = document.createElement("span");
      spiele.className = "rubSpiele";
      const gewonnen = s.rubber.spiele[t] || 0;
      let dots = "";
      for (let i = 0; i < s.rubberZiel; i++) dots += i < gewonnen ? "●" : "○";
      spiele.textContent = dots;
      spiele.setAttribute("aria-label", gewonnen + " von " + s.rubberZiel + " Spielen");
      kopf.append(name, mit, spiele);
      if (gewonnen === 1 && s.rubberZiel > 1) {
        const g = document.createElement("span");
        g.className = "rubGefahr";
        g.textContent = "Gefahr";
        kopf.appendChild(g);
      }
      box.appendChild(kopf);
      const zeile = document.createElement("div");
      zeile.className = "rubZeile";
      const posten = [
        ["unter", s.rubber.unter[t]],
        ["über", s.rubber.ueber[t]],
        ["gesamt", s.rubber.gesamt[t]]
      ];
      for (const [label, wert] of posten) {
        const sp = document.createElement("span");
        if (label === "gesamt") sp.className = "rubGesamt";
        sp.append(document.createTextNode(label + " "));
        const b = document.createElement("b");
        b.textContent = String(wert);
        sp.appendChild(b);
        zeile.appendChild(sp);
      }
      box.appendChild(zeile);
      el.rubberLeiste.appendChild(box);
    }
  }

  function zeichneKontrakt(s, ich) {
    let text = "";
    if (s.phase === "bieten") {
      const letztes = s.auktion && s.auktion.letztes;
      const geber = s.spieler[s.geber] ? s.spieler[s.geber].name : "";
      text = "Reizung · Geber " + geber + " · ";
      if (letztes) {
        const wer = s.spieler[letztes.sitz] ? s.spieler[letztes.sitz].name : "";
        text += "höchstes Gebot " + letztes.level + " " + R.STRAIN_KURZ[letztes.strain] +
          (letztes.nochmal ? " Rekontra" : letztes.verdoppelt ? " Kontra" : "") + " von " + wer;
      } else {
        text += "noch kein Gebot";
      }
    } else if (s.kontrakt) {
      const td = R.teamVon(s.kontrakt.sitz);
      const tricks = s.sticheTeam[td] || 0;
      const noch = s.kontrakt.zielStiche - tricks;
      const decl = s.spieler[s.declarer] ? s.spieler[s.declarer].name : "";
      const dummy = s.spieler[s.dummy] ? s.spieler[s.dummy].name : "";
      text = "Kontrakt " + R.kontraktKurz(s.kontrakt) + " von " + decl + " (" + R.TEAM_NAME[td] + ") · Dummy " + dummy +
        " · Ziel " + s.kontrakt.zielStiche + " Stiche, " + tricks + " gewonnen" +
        (s.phase === "spiel" ? (noch > 0 ? " · noch " + noch : " · erfüllt") : "") +
        " · Stiche " + R.TEAM_KURZ[0] + " " + s.sticheTeam[0] + " : " + s.sticheTeam[1] + " " + R.TEAM_KURZ[1];
    } else if (s.phase === "ende" || s.phase === "runde") {
      text = "Runde beendet";
    }
    el.kontraktLeiste.textContent = text;
  }

  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    for (const p of s.spieler) {
      if (p.sitz === ich) continue;
      const box = document.createElement("div");
      const aktiv = s.zug === p.sitz && (s.phase === "bieten" || s.phase === "spiel");
      box.className = "gegner" + (aktiv ? " aktiv" : "");
      const ruecken = document.createElement("span");
      ruecken.className = "miniRuecken";
      const anzahl = p.handAnzahl || 0;
      for (let i = 0; i < Math.min(3, Math.max(anzahl > 0 ? 1 : 0, 0)); i++) ruecken.appendChild(document.createElement("i"));
      const text = document.createElement("div");
      const name = document.createElement("div");
      name.className = "gName";
      name.textContent = p.name;
      const inf = document.createElement("div");
      inf.className = "gInfo";
      inf.textContent = anzahl + " Karten" + (p.bot && p.stufe ? " · " + (STUFEN_NAME[p.stufe] || p.stufe) : "");
      text.append(name, inf);
      box.append(ruecken, text);
      const partner = p.sitz === s.partner;
      const tb = document.createElement("span");
      tb.className = "gBadge";
      tb.textContent = partner ? "Partner" : "Gegner";
      box.appendChild(tb);
      if (p.istDeclarer) {
        const b = document.createElement("span");
        b.className = "gBadge";
        b.textContent = "Alleinspieler";
        box.appendChild(b);
      }
      if (p.istDummy) {
        const b = document.createElement("span");
        b.className = "gBadge";
        b.textContent = s.dummyOffen ? "Dummy offen" : "Dummy";
        box.appendChild(b);
      }
      if (s.phase === "spiel" && s.spielSitz === p.sitz) {
        const b = document.createElement("span");
        b.className = "gBadge";
        b.textContent = "spielt";
        box.appendChild(b);
      }
      if (aktiv) {
        const ab = document.createElement("span");
        ab.className = "gBadge";
        ab.textContent = "am Zug";
        box.appendChild(ab);
      }
      el.gegnerReihe.appendChild(box);
    }
  }

  function zeichneStich(s, ich) {
    el.stichBereich.hidden = s.phase !== "spiel";
    if (s.phase !== "spiel") return;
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
        zelle.textContent = s.spieler[sitz] ? s.spieler[sitz].name : R.SITZ_NAME[sitz];
      }
      el.stichBereich.appendChild(zelle);
    }
    const mitte = document.createElement("div");
    mitte.className = "stichMitte";
    const nr = document.createElement("b");
    nr.textContent = "Stich " + Math.min(s.stichNr, R.STICHE) + " von " + R.STICHE;
    mitte.appendChild(nr);
    if (s.kontrakt) {
      const chip = document.createElement("span");
      chip.className = "stichTrumpf";
      chip.textContent = R.kontraktKurz(s.kontrakt);
      mitte.appendChild(chip);
    }
    el.stichBereich.appendChild(mitte);
  }

  function zeichneDummy(s, ich) {
    const zeige = !!(s.dummyOffen && s.dummy !== null && s.dummy !== ich);
    el.dummyBereich.hidden = !zeige;
    if (!zeige) return;
    const dummy = s.spieler[s.dummy] || { name: "Dummy" };
    const eigeneDummyZug = s.phase === "spiel" && s.zug === ich && s.spielSitz === s.dummy;
    el.dummyBereich.classList.toggle("aktiv", eigeneDummyZug);
    el.dummyName.textContent = "Dummy: " + dummy.name;
    const karten = s.dummyHand || [];
    el.dummyInfo.textContent = karten.length + " Karten · " + R.TEAM_NAME[R.teamVon(s.dummy)] +
      (s.phase === "spiel" && s.spielSitz === s.dummy ? " · " + (eigeneDummyZug ? "am Zug – du spielst seine Karte" : "am Zug") : "");
    el.dummyReihe.innerHTML = "";
    const erlaubt = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    for (const k of karten) {
      const b = karteEl(k, { tag: "button" });
      const drf = eigeneDummyZug && erlaubt.includes(k.id);
      b.classList.add(drf ? "waehlbar" : "nichtwaehlbar");
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.dummyReihe.appendChild(b);
    }
  }

  function zeichneHand(s, ich) {
    const eigen = s.spieler[ich] || { name: "Du" };
    const rolle = s.eigeneRolle ? (ROLLEN_NAME[s.eigeneRolle] || "") : "";
    el.handName.textContent = eigen.name + " · " + R.TEAM_NAME[s.team] + (rolle ? " · " + rolle : "");
    el.handInfo.textContent = s.runde + ". Runde · " + s.hand.length + " Karten · Team " + R.TEAM_NAME[s.team] +
      " " + s.rubber.gesamt[s.team] + " P.";
    el.handReihe.innerHTML = "";
    const darfEigene = s.phase === "spiel" && s.zug === ich && s.spielSitz === ich;
    const erlaubt = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    const karten = s.hand || [];
    if (karten.length === 0) {
      const leer = document.createElement("span");
      leer.className = "leerTisch";
      leer.style.border = "0";
      leer.textContent = s.phase === "spiel" || s.phase === "runde" || s.phase === "ende" ? "Keine Karten auf der Hand." : "Karten werden gegeben …";
      el.handReihe.appendChild(leer);
      return;
    }
    for (const k of karten) {
      const b = karteEl(k, { tag: "button" });
      if (darfEigene && erlaubt.includes(k.id)) { b.classList.add("waehlbar", "erlaubt"); }
      else b.classList.add("nichtwaehlbar");
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.handReihe.appendChild(b);
    }
  }

  function waehleReizAus(s, ich) {
    const gf = s.geboteFuer;
    if (!gf || !gf.bieten || !gf.bieten.length) return;
    const valid = (l, st) => gf.bieten.some((b) => b.level === l && b.strain === st);
    if (valid(reizLevel, reizStrain)) return;
    let pick = gf.bieten.find((b) => b.level === reizLevel);
    if (!pick) {
      /* nächste gültige Stufe ab der bisherigen suchen */
      const sortiert = gf.bieten.slice().sort((a, b) => (a.level - b.level) || (R.STRAIN_INDEX[a.strain] - R.STRAIN_INDEX[b.strain]));
      pick = sortiert.find((b) => b.level >= reizLevel) || sortiert[sortiert.length - 1];
    }
    if (pick) { reizLevel = pick.level; reizStrain = pick.strain; }
  }

  function zeichneReizung(s, ich) {
    if (s.phase !== "bieten") {
      el.reizBereich.hidden = true;
      el.reizWahl.innerHTML = "";
      el.reizLog.innerHTML = "";
      return;
    }
    el.reizBereich.hidden = false;
    el.reizLog.innerHTML = "";
    const log = (s.auktion && s.auktion.log) || [];
    for (const zeile of log.slice(-8)) {
      const div = document.createElement("div");
      div.textContent = zeile;
      el.reizLog.appendChild(div);
    }
    el.reizWahl.innerHTML = "";
    if (s.zug !== ich) {
      const w = document.createElement("div");
      w.className = "reizWarten";
      const wer = s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler";
      w.textContent = wer + " ist am Zug …" + (!online && botNotiz ? " " + botNotiz : "");
      el.reizWahl.appendChild(w);
      return;
    }
    const gf = s.geboteFuer;
    if (!gf || !gf.pass) {
      const w = document.createElement("div");
      w.className = "reizWarten";
      w.textContent = "Du bist gerade nicht am Zug.";
      el.reizWahl.appendChild(w);
      return;
    }
    waehleReizAus(s, ich);
    const valid = (l, st) => gf.bieten.some((b) => b.level === l && b.strain === st);
    const levelHat = (l) => gf.bieten.some((b) => b.level === l);

    const reiheStufen = document.createElement("div");
    reiheStufen.className = "reizReihe";
    reiheStufen.setAttribute("aria-label", "Stufe");
    for (let l = 1; l <= 7; l++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "reizBtn reizStufe" + (l === reizLevel ? " aktiv" : "");
      b.dataset.level = String(l);
      b.textContent = String(l);
      b.disabled = !levelHat(l);
      b.setAttribute("aria-pressed", l === reizLevel ? "true" : "false");
      b.addEventListener("click", () => {
        reizLevel = l;
        waehleReizAus(aktuelleSicht() || s, ich);
        zeichne();
      });
      reiheStufen.appendChild(b);
    }
    el.reizWahl.appendChild(reiheStufen);

    const reiheFarben = document.createElement("div");
    reiheFarben.className = "reizReihe";
    reiheFarben.setAttribute("aria-label", "Farbe");
    for (const st of R.STRAINS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "reizBtn reizFarbe" + (st === reizStrain ? " aktiv" : "");
      b.dataset.strain = st;
      b.textContent = R.STRAIN_KURZ[st];
      b.title = R.STRAIN_TEXT[st];
      b.disabled = !valid(reizLevel, st);
      b.setAttribute("aria-pressed", st === reizStrain ? "true" : "false");
      b.addEventListener("click", () => {
        reizStrain = st;
        waehleReizAus(aktuelleSicht() || s, ich);
        zeichne();
      });
      reiheFarben.appendChild(b);
    }
    el.reizWahl.appendChild(reiheFarben);

    const aktionen = document.createElement("div");
    aktionen.className = "reizAktionen";
    const reizen = document.createElement("button");
    reizen.type = "button";
    reizen.id = "btnReizen";
    reizen.className = "knopf haupt";
    reizen.textContent = "Reizen: " + reizLevel + " " + R.STRAIN_KURZ[reizStrain];
    reizen.disabled = !valid(reizLevel, reizStrain);
    reizen.addEventListener("click", () => handleAktion("bieten", reizLevel, reizStrain));
    aktionen.appendChild(reizen);
    const pass = document.createElement("button");
    pass.type = "button";
    pass.id = "btnPass";
    pass.className = "knopf";
    pass.textContent = "Pass";
    pass.addEventListener("click", () => handleAktion("passen"));
    aktionen.appendChild(pass);
    if (gf.kontra) {
      const k = document.createElement("button");
      k.type = "button";
      k.id = "btnKontra";
      k.className = "knopf";
      k.textContent = "Kontra";
      k.addEventListener("click", () => handleAktion("kontra"));
      aktionen.appendChild(k);
    }
    if (gf.rekontra) {
      const k = document.createElement("button");
      k.type = "button";
      k.id = "btnRekontra";
      k.className = "knopf";
      k.textContent = "Rekontra";
      k.addEventListener("click", () => handleAktion("rekontra"));
      aktionen.appendChild(k);
    }
    el.reizWahl.appendChild(aktionen);
  }

  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    el.hinweis.className = "";
    let text = "";
    if (s.phase === "runde" || s.phase === "ende") {
      text = "Runde beendet – die Abrechnung ist geöffnet.";
    } else if (s.phase === "bieten") {
      if (s.zug === ich) {
        const gf = s.geboteFuer || {};
        text = "Du bist dran: Wähle Stufe und Farbe und drücke „Reizen“" +
          (gf.kontra ? ", oder sage Kontra" : "") + (gf.rekontra ? " oder Rekontra" : "") + " – oder sage Pass.";
      } else {
        text = (s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler") + " reizt …" + (!online && botNotiz ? " " + botNotiz : "");
      }
    } else if (s.phase === "spiel") {
      if (s.eigeneRolle === "dummy") {
        text = "Du bist Dummy – " + (s.spieler[s.declarer] ? s.spieler[s.declarer].name : "dein Partner") + " spielt deine Karten.";
      } else if (s.zug === ich) {
        text = s.spielSitz === s.dummy
          ? "Dummy am Zug – klicke eine erlaubte Karte des Dummy an."
          : "Du bist am Zug: Klicke eine erlaubte Karte an.";
      } else {
        text = (s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler") + " ist am Zug …" + (!online && botNotiz ? " " + botNotiz : "");
      }
    }
    if (fehlerText) { text = fehlerText; el.hinweis.className = "fehler"; }
    el.hinweis.textContent = text;
  }

  /* ------------------------------------------------------------- Eingabe */
  function karteGeklickt(id) {
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    fehlerText = "";
    if (s.phase !== "spiel") { zeichne(); return; }
    if (s.zug !== ich) { fehlerText = "Du bist nicht am Zug."; zeichne(); return; }
    const istDummyZug = s.spielSitz === s.dummy;
    const allowed = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    const inEigener = (s.hand || []).some((k) => k.id === id);
    const inDummy = (s.dummyHand || []).some((k) => k.id === id);
    if (istDummyZug && inDummy) {
      if (!allowed.includes(id)) {
        fehlerText = "Bedienpflicht: Diese Karte des Dummy darfst du nicht spielen. Spiele eine Karte der angespielten Farbe.";
        zeichne();
        return;
      }
      handleAktion("karte", id);
      return;
    }
    if (!istDummyZug && inEigener) {
      if (!allowed.includes(id)) {
        fehlerText = "Bedienpflicht: Diese Karte darfst du nicht spielen. Spiele eine Karte der angespielten Farbe.";
        zeichne();
        return;
      }
      handleAktion("karte", id);
      return;
    }
    fehlerText = istDummyZug ? "Jetzt spielst du die Hand des Dummy." : "Der Dummy ist jetzt nicht am Zug.";
    zeichne();
  }

  function onlineAktion(art, ...args) {
    const s = onlineStand;
    if (!s) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "leave") return onlineTischVerlassen();
    if (art === "neuePartie" || art === "reset") {
      if (s.phase !== "ende" && s.status !== "finished") return { ok: false, fehler: "Eine neue Partie gibt es erst nach Spielende." };
      if (s.hostId && online && s.hostId !== online.id) {
        fehlerText = "Nur der Gastgeber kann eine neue Partie eröffnen.";
        zeichne();
        return { ok: false, fehler: fehlerText };
      }
      fehlerText = "";
      return onlineSenden("reset", {});
    }
    if (art === "naechsteRunde") return weiter();
    if (s.zug !== s.sitz) {
      fehlerText = "Du bist gerade nicht am Zug.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    let r;
    if (art === "passen") r = onlineSenden("passen", {});
    else if (art === "bieten") r = onlineSenden("bieten", { level: Number(args[0]), strain: String(args[1] || "") });
    else if (art === "kontra") r = onlineSenden("kontra", {});
    else if (art === "rekontra") r = onlineSenden("rekontra", {});
    else if (art === "karte") r = onlineSenden("karte", { karte: String(args[0] || "") });
    else r = { ok: false, fehler: "Unbekannte Aktion." };
    if (r.ok) { fehlerText = ""; botNotiz = ""; }
    zeichne();
    return r;
  }

  function handleAktion(art, ...args) {
    if (online) return onlineAktion(art, ...args);
    if (!state) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "naechsteRunde") return weiter();
    if (art === "neuePartie") { start({}); return { ok: true }; }
    let r;
    if (art === "passen") {
      if (!(state.phase === "bieten" && state.zug === 0)) { fehlerText = "Du bist gerade nicht am Zug."; zeichne(); return { ok: false, fehler: fehlerText }; }
      r = R.passen(state, 0);
    } else if (art === "bieten") {
      if (!(state.phase === "bieten" && state.zug === 0)) { fehlerText = "Du bist gerade nicht am Zug."; zeichne(); return { ok: false, fehler: fehlerText }; }
      r = R.bieten(state, 0, args[0], args[1]);
    } else if (art === "kontra") {
      if (!(state.phase === "bieten" && state.zug === 0)) { fehlerText = "Du bist gerade nicht am Zug."; zeichne(); return { ok: false, fehler: fehlerText }; }
      r = R.kontra(state, 0);
    } else if (art === "rekontra") {
      if (!(state.phase === "bieten" && state.zug === 0)) { fehlerText = "Du bist gerade nicht am Zug."; zeichne(); return { ok: false, fehler: fehlerText }; }
      r = R.rekontra(state, 0);
    } else if (art === "karte") {
      if (!(state.phase === "spiel" && R.entscheider(state) === 0)) { fehlerText = "Du bist gerade nicht am Zug."; zeichne(); return { ok: false, fehler: fehlerText }; }
      r = R.karteSpielen(state, 0, args[0]);
    } else {
      r = { ok: false, fehler: "Unbekannte Aktion." };
    }
    if (r && r.ok) {
      fehlerText = "";
      botNotiz = "";
    } else {
      fehlerText = (r && r.fehler) || "Das ist gerade nicht möglich.";
    }
    if (state && state.phase === "bieten") waehleReizAus(R.sicht(state, 0), 0);
    zeichne();
    planen();
    return r;
  }

  /* --------------------------------------------------------------- Bots */
  function aktiverSitz() {
    if (!state) return -1;
    if (state.phase === "bieten") return state.zug;
    if (state.phase === "spiel") return R.entscheider(state);
    return -1;
  }

  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) return;
    if (!state || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    if (!(state.phase === "bieten" || state.phase === "spiel")) return;
    const sitz = aktiverSitz();
    if (sitz < 0 || !state.spieler[sitz] || !state.spieler[sitz].bot) return;
    timer = setTimeout(botZug, 560);
  }

  function botZug() {
    timer = 0;
    if (online) return;
    if (!state || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    const teile = [];
    let schutz = 0;
    while (schutz++ < 300 && state) {
      if (!(state.phase === "bieten" || state.phase === "spiel")) break;
      const sitz = aktiverSitz();
      if (sitz < 0 || !state.spieler[sitz] || !state.spieler[sitz].bot) break;
      const sicht = R.sicht(state, sitz);
      const a = B.aktion(sicht);
      if (!a) break;
      let r;
      let text = "";
      const name = sicht.spieler[sitz] ? sicht.spieler[sitz].name : "Computer";
      if (a.art === "pass") { r = R.passen(state, sitz); text = name + " passt"; }
      else if (a.art === "reizen") { r = R.bieten(state, sitz, a.level, a.strain); text = name + " reizt " + a.level + " " + R.STRAIN_KURZ[a.strain]; }
      else if (a.art === "kontra") { r = R.kontra(state, sitz); text = name + " sagt Kontra"; }
      else if (a.art === "rekontra") { r = R.rekontra(state, sitz); text = name + " sagt Rekontra"; }
      else if (a.art === "karte") { r = R.karteSpielen(state, sitz, a.karte); }
      if (!r || !r.ok) {
        console.warn("Bridge-Bot: ungültige Aktion", a, r);
        /* Notfall: Pass oder erste erlaubte Karte, damit keine Partie hängt. */
        if (state.phase === "bieten" && state.zug === sitz) r = R.passen(state, sitz);
        else if (state.phase === "spiel" && R.entscheider(state) === sitz) {
          const erl = R.erlaubteKarten(state, sitz);
          if (erl.length) r = R.karteSpielen(state, sitz, erl[0]);
        }
        if (!r || !r.ok) break;
      }
      if (text) teile.push(text);
      if (r.gewinner !== undefined && state.phase === "spiel" && state.spieler[r.gewinner]) {
        teile.push("Stich an " + state.spieler[r.gewinner].name);
      }
      if (r.rundeBeendet) break;
    }
    botNotiz = teile.length ? teile.slice(-2).join(" · ") : "";
    fehlerText = "";
    if (state && state.phase === "bieten") waehleReizAus(R.sicht(state, 0), 0);
    zeichne();
    planen();
  }

  /* ------------------------------------------------------------ Dialoge */
  function regelnOeffnen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    el.regelnDialog.hidden = false;
  }
  function regelnSchliessen() {
    el.regelnDialog.hidden = true;
    planen();
  }

  function postenBlock(team, titel, posten, summe, klasse) {
    const block = document.createElement("div");
    block.className = "teamWertung" + (klasse ? " " + klasse : "");
    const kopf = document.createElement("div");
    kopf.className = "twKopf";
    const b = document.createElement("b");
    b.textContent = titel;
    const g = document.createElement("span");
    g.className = "twGesamt";
    g.textContent = "Runde " + (summe > 0 ? "+" : "") + summe + " P.";
    kopf.append(b, g);
    block.appendChild(kopf);
    const liste = document.createElement("div");
    liste.className = "postenListe";
    if (!posten.length) {
      const leer = document.createElement("div");
      leer.className = "leerHinweis";
      leer.textContent = "Keine Punkte in dieser Runde.";
      liste.appendChild(leer);
    } else {
      for (const p of posten) {
        const zeile = document.createElement("div");
        zeile.className = "postenZeile";
        const t = document.createElement("span");
        t.textContent = p.text;
        const w = document.createElement("b");
        w.textContent = "+" + p.punkte;
        zeile.append(t, w);
        liste.appendChild(zeile);
      }
    }
    block.appendChild(liste);
    return block;
  }

  function zeigeErgebnis(s, e) {
    if (!e) return;
    if (timer) { clearTimeout(timer); timer = 0; }
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    el.dialogBlatt.innerHTML = "";
    const h2 = document.createElement("h2");
    if (e.eingepasst) h2.textContent = "Runde " + e.runde + " – eingepasst";
    else if (e.rubberBeendet) h2.textContent = "Rubber beendet – Partie vorbei";
    else h2.textContent = "Runde " + e.runde + " beendet";
    el.dialogBlatt.appendChild(h2);

    if (e.eingepasst) {
      const p = document.createElement("p");
      p.className = "fallErgebnis";
      p.textContent = "Alle vier haben gepasst. Es wurde nicht gespielt; es gibt keine Punkte. Der Geber wechselt, es wird neu gegeben.";
      el.dialogBlatt.appendChild(p);
    } else {
      const k = e.kontrakt || {};
      const decl = s.spieler[e.declarer] ? s.spieler[e.declarer].name : "Spieler";
      const dum = s.spieler[e.dummy] ? s.spieler[e.dummy].name : "Dummy";
      const partei = R.TEAM_NAME[e.partei];
      const p = document.createElement("p");
      p.className = "fallErgebnis";
      p.innerHTML = "";
      const stark = document.createElement("b");
      stark.textContent = R.kontraktText(k);
      p.append("Kontrakt: ", stark, " von " + decl + " (" + partei + "), Dummy " + dum + ". ");
      if (e.gemacht) {
        p.append("Erfüllt: " + e.tricksDeclarer + " von " + e.zielStiche + " Stichen" +
          (e.differenz > 0 ? " (" + e.differenz + " Überstich" + (e.differenz === 1 ? "" : "e") + ")" : "") +
          ". Stiche gesamt: " + R.TEAM_KURZ[0] + " " + e.sticheTeam[0] + " : " + e.sticheTeam[1] + " " + R.TEAM_KURZ[1] + ".");
      } else {
        p.append("Gefallen: " + e.tricksDeclarer + " von " + e.zielStiche + " nötigen Stichen, " + (-e.differenz) + " Faller. Stiche gesamt: " +
          R.TEAM_KURZ[0] + " " + e.sticheTeam[0] + " : " + e.sticheTeam[1] + " " + R.TEAM_KURZ[1] + ".");
      }
      el.dialogBlatt.appendChild(p);

      for (let t = 0; t < 2; t++) {
        const posten = (e.posten || []).filter((p2) => p2.team === t);
        const summe = posten.reduce((a, p2) => a + p2.punkte, 0);
        const siegerTeam = e.rubberBeendet && !e.teilen && e.siegerTeam === t;
        const klasse = (t === s.team ? "ich" : "") + (siegerTeam ? " sieger" : "");
        el.dialogBlatt.appendChild(postenBlock(t, teamBeschriftung(s, t), posten, summe, klasse));
      }
    }

    const rn = e.rubberNachher || s.rubber;
    const rubTitel = document.createElement("p");
    rubTitel.className = "ergebnisText";
    rubTitel.style.marginTop = "10px";
    rubTitel.textContent = "Rubber-Stand nach Runde " + e.runde + ":";
    el.dialogBlatt.appendChild(rubTitel);
    for (let t = 0; t < 2; t++) {
      const siegerTeam = e.rubberBeendet && !e.teilen && e.siegerTeam === t;
      const block = document.createElement("div");
      block.className = "teamWertung" + (t === s.team ? " ich" : "") + (siegerTeam ? " sieger" : "");
      const kopf = document.createElement("div");
      kopf.className = "twKopf";
      const b = document.createElement("b");
      b.textContent = teamBeschriftung(s, t);
      const g = document.createElement("span");
      g.className = "twGesamt";
      g.textContent = "Gesamt " + rn.gesamt[t] + " P.";
      kopf.append(b, g);
      block.appendChild(kopf);
      const zeilen = document.createElement("div");
      zeilen.className = "twZeilen";
      const posten = [
        ["Spiele", String(rn.spiele[t]) + " / " + s.rubberZiel],
        ["Gefahr", rn.spiele[t] === 1 ? "ja" : "nein"],
        ["unter Linie", String(rn.unter[t])],
        ["über Linie", String(rn.ueber[t])],
        ["gesichert", String(rn.gesichert[t])],
        ["Gesamt", String(rn.gesamt[t])]
      ];
      for (const [label, wert] of posten) {
        const sp = document.createElement("span");
        if (label === "Gesamt") sp.className = "twSumme";
        const i = document.createElement("i");
        i.textContent = label;
        const w = document.createElement("b");
        w.textContent = wert;
        sp.append(i, w);
        zeilen.appendChild(sp);
      }
      block.appendChild(zeilen);
      el.dialogBlatt.appendChild(block);
    }

    if (e.rubberBeendet) {
      const sieg = document.createElement("p");
      sieg.className = "siegZeile";
      if (e.teilen) {
        sieg.textContent = "Das Rubber ist punktgleich – beide Teams teilen sich den Sieg bei " + rn.gesamt[0] + " : " + rn.gesamt[1] + " Punkten.";
      } else {
        const t = e.siegerTeam;
        sieg.textContent = "Rubber gewonnen: " + teamBeschriftung(s, t) + " mit " + rn.gesamt[t] + " : " + rn.gesamt[1 - t] + " Punkten.";
      }
      el.dialogBlatt.appendChild(sieg);
    }

    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const darf = !online || !!(s.hostId && online && s.hostId === online.id);
    if (darf) {
      const haupt = document.createElement("button");
      haupt.type = "button";
      haupt.className = "hauptKnopf";
      if (e.rubberBeendet) {
        haupt.textContent = "Neue Partie";
        haupt.addEventListener("click", () => { if (online) handleAktion("neuePartie"); else start({}); });
      } else {
        haupt.textContent = "Nächste Runde";
        haupt.addEventListener("click", () => weiter());
      }
      knoepfe.appendChild(haupt);
    } else {
      const hinweis = document.createElement("span");
      hinweis.className = "hinweis";
      hinweis.textContent = e.rubberBeendet ? "Der Gastgeber startet eine neue Partie." : "Der Gastgeber beginnt die nächste Runde.";
      knoepfe.appendChild(hinweis);
    }
    const zweit = document.createElement("button");
    zweit.type = "button";
    zweit.className = "zweitKnopf";
    zweit.textContent = online ? "Tisch verlassen" : "Zum Start";
    zweit.addEventListener("click", () => {
      el.dialog.hidden = true;
      if (online) handleAktion("leave"); else zurStart();
    });
    knoepfe.appendChild(zweit);
    el.dialogBlatt.appendChild(knoepfe);
    el.dialog.hidden = false;
  }

  /* --------------------------------------------------------- Initialisierung */
  function init() {
    bauVorschau();
    aktualisiereKonfigUI();
    setzeTheme();
    el.wahlStufe.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-stufe]");
      if (!b) return;
      konfig.stufe = b.dataset.stufe;
      aktualisiereKonfigUI();
    });
    el.wahlRubber.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-rubber]");
      if (!b) return;
      konfig.rubber = Number(b.dataset.rubber) === 1 ? 1 : 2;
      aktualisiereKonfigUI();
    });
    el.startKnopf.addEventListener("click", () => { if (!online) start({}); });
    el.startRegeln.addEventListener("click", regelnOeffnen);
    el.btnRegeln.addEventListener("click", regelnOeffnen);
    el.btnStart.addEventListener("click", () => { if (!online) zurStart(); });
    el.regelnZu.addEventListener("click", regelnSchliessen);
    el.regelnDialog.addEventListener("click", (e) => { if (e.target === el.regelnDialog) regelnSchliessen(); });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!el.regelnDialog.hidden) { e.preventDefault(); regelnSchliessen(); }
    });
    if (window.TGStil && typeof window.TGStil.beiWechsel === "function") {
      window.TGStil.beiWechsel(() => {
        setzeTheme();
        if (aktuelleSicht() && ansicht === "spiel") zeichne();
      });
    }
  }

  /* ------------------------------------------------------------- API 2.0 */
  const VERSION = "2.0.0";
  function apiFehler(code, feld) { const a = { ok: false, fehler: code }; if (feld) a.feld = feld; return a; }
  function startApi(config) {
    if (!apiBereit) return apiFehler("spiel-nicht-bereit");
    if (config === undefined) config = {};
    if (config === null || typeof config !== "object" || Array.isArray(config)) return apiFehler("konfig-muss-objekt-sein");
    const erlaubt = ["stil", "modus", "online", "stufe", "rubber", "seed", "geber"];
    for (const k of Object.keys(config)) if (!erlaubt.includes(k)) return apiFehler("unbekanntes-feld", k);
    if (config.stil !== undefined && typeof config.stil !== "string") return apiFehler("stil-muss-text-sein", "stil");
    if (Object.prototype.hasOwnProperty.call(config, "online")) {
      const o = config.online;
      if (!o || typeof o !== "object" || Array.isArray(o)) return apiFehler("online-muss-objekt-sein", "online");
      for (const k of Object.keys(o)) if (k !== "id" && k !== "name" && k !== "marke") return apiFehler("unbekanntes-feld", "online." + k);
      if (typeof o.id !== "string" || !o.id) return apiFehler("online-id-fehlt", "online.id");
      if (o.name !== undefined && typeof o.name !== "string") return apiFehler("name-muss-text-sein", "online.name");
      const neu = !online || online.id !== o.id;
      if (neu) {
        online = { id: o.id, name: o.name || "Spieler" };
        onlineStand = null;
        fehlerText = ""; botNotiz = "";
        if (timer) { clearTimeout(timer); timer = 0; }
        zeigeOnlineWarten(null);
      }
      return { ok: true, gestartet: false, modus: "online", stil: config.stil };
    }
    if (config.modus !== undefined && typeof config.modus !== "string") return apiFehler("modus-muss-text-sein", "modus");
    if (config.modus && ["bot", "lokal", "online"].indexOf(config.modus) < 0) return apiFehler("unbekannter-modus", "modus");
    if (online) {
      return { ok: true, gestartet: false, modus: "online", stil: config.stil };
    }
    const lokal = ["stufe", "rubber", "seed", "geber"].some((k) => Object.prototype.hasOwnProperty.call(config, k));
    if (lokal || config.modus === "bot" || config.modus === "lokal") {
      start(config);
      return { ok: true, gestartet: true, modus: "bot", stil: config.stil };
    }
    return { ok: true, gestartet: false, modus: "bot", stil: config.stil };
  }
  function einstellungenApi() {
    const stil = window.TGStil && typeof window.TGStil.hole === "function" ? window.TGStil.hole() : "klassisch";
    return {
      stile: ["klassisch", "maedchen", "buben"], stil: stil,
      modi: ["bot", "online"], modus: online ? "online" : "bot",
      spielerAnzahl: R.SPIELER, stufen: ["leicht", "mittel", "schwer"], stufe: konfig.stufe,
      rubberZiele: R.RUBBER_ZIELE.slice(), rubber: konfig.rubber, online: !!online
    };
  }
  function zustandApi() {
    const s = aktuelleSicht();
    const spieler = s ? (Array.isArray(s.spieler) && s.spieler.length ? s.spieler : (Array.isArray(s.seats) ? s.seats : [])) : [];
    return {
      laeuft: !!s && s.status === "active" && (s.phase === "bieten" || s.phase === "spiel"),
      startbildschirm: !s || s.status === "invited",
      pausiert: false, phase: s ? s.phase : "start", modus: online ? "online" : "bot",
      runde: s ? s.runde : 0, rubberZiel: s ? s.rubberZiel : konfig.rubber, spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      spielSitz: s && typeof s.spielSitz === "number" ? s.spielSitz : -1,
      team: s ? s.team : 0, dummy: s ? s.dummy : null, dummyOffen: !!(s && s.dummyOffen),
      declarer: s ? s.declarer : null, kontrakt: s && s.kontrakt ? s.kontrakt : null,
      hand: s && Array.isArray(s.hand) ? s.hand : [],
      dummyHand: s && Array.isArray(s.dummyHand) ? s.dummyHand : [],
      erlaubt: s && Array.isArray(s.erlaubt) ? s.erlaubt : [],
      stich: s && Array.isArray(s.stich) ? s.stich : [],
      sticheTeam: s ? s.sticheTeam : [0, 0],
      rubber: s ? s.rubber : null, ergebnis: s ? s.ergebnis : null,
      online: online ? { aktiv: true, id: online.id, name: online.name } : { aktiv: false },
      onlineStatus: onlineStand ? onlineStand.status : "",
      host: !!(online && s && s.hostId === online.id), stil: einstellungenApi().stil
    };
  }
  function stopApi() {
    if (online) {
      onlineSenden("leave", {});
      online = null;
      onlineStand = null;
    }
    zurStart();
    return { ok: true };
  }
  function aktionApi(name, daten) {
    if (!apiBereit) return apiFehler("spiel-nicht-bereit");
    if (name === "stand") {
      const g = daten && typeof daten === "object" ?
        (typeof daten.spiel === "object" && daten.spiel ? daten.spiel : (typeof daten.status === "string" ? daten : null)) : null;
      return onlineStandUebernehmen(g);
    }
    if (daten === null) return apiFehler("daten-muessen-objekt-sein");
    if (daten === undefined) daten = {};
    if (typeof daten !== "object" || Array.isArray(daten)) return apiFehler("daten-muessen-objekt-sein");
    if (name === "start") return startApi(daten);
    if (name === "regeln") { regelnOeffnen(); return { ok: true }; }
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
    if (name === "neu") { if (online) return onlineAktion("neuePartie"); start({}); return { ok: true }; }
    if (name === "passen") return handleAktion("passen");
    if (name === "bieten") return handleAktion("bieten", Number(daten.level) || 0, String(daten.strain || ""));
    if (name === "kontra") return handleAktion("kontra");
    if (name === "rekontra") return handleAktion("rekontra");
    if (name === "karte") return handleAktion("karte", String(daten.karte || ""));
    return apiFehler("unbekannte-aktion");
  }
  const api = Object.freeze({
    version: VERSION,
    get bereit() { return apiBereit; },
    whenReady() { return Promise.resolve({ ok: true, version: VERSION }); },
    start: startApi,
    einstellungen: einstellungenApi,
    zustand: zustandApi,
    startbildschirm: stopApi,
    stop: stopApi,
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
  window.Bridge = api;
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("bridge:bereit", { detail: { version: VERSION } })); } catch (e) {}
})();
