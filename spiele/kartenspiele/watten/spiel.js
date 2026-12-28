/* Watten – Bedienung und Oberfläche.
   Regeln liegen vollständig in regeln.js, Bots in bot.js. Hier nur Anzeige,
   Eingabe, Bot-Takt und Dialoge. Die Gestaltung kommt aus watten.css und folgt
   html[data-stil] (TGStil aus ../../stil.js); eine eigene Stilwahl gibt es nicht. */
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
  const R = window.WattenRegeln;
  const B = window.WattenBot;
  const $ = (id) => document.getElementById(id);
  const STUFEN_TEXT = {
    leicht: "Leicht: wählt den häufigsten Rang als Schlag und die häufigste Farbe als Trumpf, schafft nie aus und spielt die niedrigste Karte.",
    mittel: "Mittel: bewertet Schlag und Trumpf über die Handstärke, schafft bei starker Hand aus, sticht so billig wie möglich und wirft ab, wenn der Stich verloren ist.",
    schwer: "Schwer: wie Mittel, zusätzlich Kartenzählung – führt hohe Karten und Trümpfe gezielt aus, schont Asse beim Abwerfen und nimmt Wetten vorsichtiger an."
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
  let konfig = { stufe: "mittel", ziel: 11 };
  let fehlerText = "";
  let botNotiz = "";
  let timer = 0;
  let ergebnisGezeigt = "";
  let ansicht = "start";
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
    try { window.dispatchEvent(new CustomEvent("watten:aktion", { detail })); }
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
    const kr = R.kritischName(k);
    box.setAttribute("aria-label", R.kartenName(k) + (kr ? " (" + kr + ")" : "") + (opts.label ? ", " + opts.label : ""));
    if (kr) box.classList.add("kritisch");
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
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "WATTEN";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "WATTEN";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "W";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "herz", wert: 13 },
      { id: "v2", farbe: "schellen", wert: 7 },
      { id: "v3", farbe: "eichel", wert: 7 }
    ];
    for (const k of karten) el.vorschau.appendChild(karteEl(k));
  }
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
    if (el.stufeText) el.stufeText.textContent = STUFEN_TEXT[konfig.stufe] || "";
    if (el.zielText) {
      el.zielText.textContent = konfig.ziel === 15
        ? "Partie bis 15 Punkte: Gespannt ist ein Team ab 13 Punkten und darf nicht mehr ausschaffen."
        : "Partie bis 11 Punkte: Gespannt ist ein Team ab 9 Punkten und darf nicht mehr ausschaffen.";
    }
  }

  /* ------------------------------------------------------ Spiel starten */
  function uebernehmeKonfig(opts) {
    if (!opts) return;
    if (["leicht", "mittel", "schwer"].includes(opts.stufe)) konfig.stufe = opts.stufe;
    const z = Number(opts.ziel);
    if (R.ZIELE.includes(z)) konfig.ziel = z;
  }

  function start(opts) {
    opts = opts || {};
    if (online) return false;
    if (timer) { clearTimeout(timer); timer = 0; }
    uebernehmeKonfig(opts);
    const spielOpts = { stufe: konfig.stufe, ziel: konfig.ziel,
      namen: [MENSCH_NAME].concat(botNamenZiehen(3, [MENSCH_NAME])) };
    if (opts.seed !== undefined) spielOpts.seed = opts.seed;
    if (opts.geber !== undefined) spielOpts.geber = opts.geber;
    state = R.neuesSpiel(spielOpts);
    if (window.Kartensound) Kartensound.mischen();
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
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
    el.kopfInfo.textContent = "Bayerisches Partnerspiel mit 32 Karten";
    if (el.fussnote) el.fussnote.textContent = "Lokal am Gerät · Team Nord-Süd: du und Nord · Team Ost-West: West und Ost · Regeln jederzeit über „? Regeln“";
    aktualisiereKonfigUI();
  }

  function weiter() {
    if (online) {
      const s = onlineStand;
      if (!s || s.phase !== "hand") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
      if (s.hostId && online && s.hostId !== online.id) {
        fehlerText = "Der Gastgeber beginnt die nächste Runde.";
        zeichne();
        return { ok: false, fehler: fehlerText };
      }
      fehlerText = "";
      return onlineSenden("naechsteRunde", {});
    }
    if (!state || state.phase !== "hand") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    if (timer) { clearTimeout(timer); timer = 0; }
    const r = R.naechsteRunde(state);
    if (!r.ok) return r;
    fehlerText = "";
    botNotiz = "";
    ergebnisGezeigt = "";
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
        : "Im Connector einen Watten-Tisch eröffnen oder beitreten. Sobald vier Plätze belegt sind, startet der Gastgeber die Partie.";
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
        ? "Warte auf den Gastgeber – er startet die Partie."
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
      if (el.stufeText) el.stufeText.textContent = "Im Connector startet der Gastgeber die Partie.";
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
    let info = "Runde " + s.runde + " · " + R.TEAM_NAME[0] + " " + s.stand[0] + " : " + s.stand[1] + " " + R.TEAM_NAME[1] + " · Ziel " + s.ziel;
    if (s.phase === "ende") info += " · Partie beendet";
    else if (s.phase === "hand") info += " · Runde beendet";
    else if (s.phase === "ansage") {
      const wer = s.spieler[s.zug] ? s.spieler[s.zug].name : "Jemand";
      info += s.ansageSchritt === "schlag" ? " · " + (s.zug === ich ? "Du sagst den Schlag an" : wer + " sagt den Schlag an") : " · " + (s.zug === ich ? "Du wählst den Trumpf" : wer + " wählt den Trumpf");
    } else if (s.phase === "wette") {
      info += " · Ausschaffen: " + ((s.wette && s.spieler[s.wette.vonSitz]) ? s.spieler[s.wette.vonSitz].name : "Jemand") + " fragt " + (s.wette ? s.wette.neu : "?") + " Punkte";
    } else if (s.zug === ich) info += " · Du bist am Zug";
    else info += " · " + (s.spieler[s.zug] ? s.spieler[s.zug].name : "Jemand") + " ist am Zug";
    el.kopfInfo.textContent = info;
    zeichneStand(s, ich);
    zeichneInfo(s, ich);
    zeichneGegner(s, ich);
    zeichneStich(s, ich);
    zeichneAnsage(s, ich);
    zeichneHand(s, ich);
    zeichneAktionen(s, ich);
    if ((s.phase === "hand" || s.phase === "ende") && s.ergebnis) {
      const key = String(s.runde) + ":" + (s.ergebnis.beendet ? "ende" : "hand") + ":" + s.ergebnis.punkte;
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
    const wette = s.wette ? [s.wette.vonSitz, s.wette.alt, s.wette.neu].join("/") : "-";
    return [s.phase || "", s.runde || 0, s.zug, s.geber, s.vorhand,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      stich.map(function (x) { return x.sitz + ":" + (x.karte && x.karte.id || ""); }).join(","),
      s.stichNr || 0, (s.gespielt || []).length, s.ansageSchritt || "",
      s.schlag || "", s.trumpf || "", s.einsatz || 0, wette,
      (s.stand || []).join(","),
      s.ergebnis ? (s.ergebnis.beendet ? "ende" : "hand") : "-"].join("|");
  }

  function zeichneStand(s, ich) {
    el.standLeiste.innerHTML = "";
    for (let t = 0; t < 2; t++) {
      const box = document.createElement("div");
      box.className = "rubTeam standTeam" + (s.team === t ? " ich" : "") + (s.gespannt && s.gespannt[t] ? " gespannt" : "");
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
      if (s.gespannt && s.gespannt[t]) {
        const g = document.createElement("span");
        g.className = "rubGefahr";
        g.textContent = "gespannt";
        kopf.appendChild(g);
      }
      box.appendChild(kopf);
      const zeile = document.createElement("div");
      zeile.className = "rubZeile";
      const stiche = document.createElement("span");
      stiche.append(document.createTextNode("Stiche "));
      const sb = document.createElement("b");
      sb.textContent = String((s.sticheTeam && s.sticheTeam[t]) || 0);
      stiche.appendChild(sb);
      const fehlt = document.createElement("span");
      fehlt.append(document.createTextNode("bis " + R.SIEG_STICHE));
      zeile.append(stiche, fehlt);
      box.appendChild(zeile);
      el.standLeiste.appendChild(box);
    }
  }

  function zeichneInfo(s, ich) {
    let text = "";
    if (s.phase === "ansage") {
      const geber = s.spieler[s.geber] ? s.spieler[s.geber].name : "";
      const vor = s.spieler[s.vorhand] ? s.spieler[s.vorhand].name : "";
      text = "Ansage · Vorhand " + vor + " (Schlag), Geber " + geber + " (Trumpf) · ";
      if (s.schlag) text += "Schlag " + R.schlagName(s.schlag) + (s.trumpf ? ", Trumpf " + R.trumpfName(s.trumpf) : " – Trumpf folgt");
      else text += "noch kein Schlag";
    } else if (s.schlag) {
      const tricks = s.sticheTeam || [0, 0];
      const hs = R.hatHauptschlag(s.schlag, s.trumpf) ? " · Hauptschlag " + R.kartenName({ farbe: s.trumpf, wert: s.schlag }) : " · kein Hauptschlag";
      text = s.schlagText + " · Einsatz " + s.einsatz + " Punkte" + hs +
        " · Stich " + Math.min(s.stichNr, R.STICHE) + " von " + R.STICHE +
        " · Stiche " + R.TEAM_KURZ[0] + " " + tricks[0] + " : " + tricks[1] + " " + R.TEAM_KURZ[1];
    } else if (s.phase === "hand" || s.phase === "ende") {
      text = s.phase === "ende" ? "Partie beendet" : "Runde beendet";
    }
    el.infoLeiste.innerHTML = "";
    el.infoLeiste.textContent = text;
    if (s.hauptschlagLaeuft && s.phase === "spiel") {
      const w = document.createElement("div");
      w.className = "wetteHinweis";
      w.textContent = "Trumpf oder Kritisch! Wer Trumpf oder eine Kritische hat, muss sie jetzt spielen.";
      el.infoLeiste.appendChild(w);
    }
  }

  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    for (const p of s.spieler) {
      if (p.sitz === ich) continue;
      const box = document.createElement("div");
      const aktiv = s.phase !== "hand" && s.phase !== "ende" && s.zug === p.sitz && (s.phase !== "wette" || !s.wette || (p.team !== s.wette.vonTeam));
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
      const tb = document.createElement("span");
      tb.className = "gBadge";
      tb.textContent = p.sitz === s.partner ? "Partner" : "Gegner";
      box.appendChild(tb);
      if (p.istGeber) {
        const b = document.createElement("span");
        b.className = "gBadge";
        b.textContent = "Geber";
        box.appendChild(b);
      }
      if (p.istVorhand) {
        const b = document.createElement("span");
        b.className = "gBadge";
        b.textContent = "Vorhand";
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
    const zeige = s.phase === "spiel" || s.phase === "wette";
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
        zelle.textContent = s.spieler[sitz] ? s.spieler[sitz].name : R.SITZ_NAME[sitz];
      }
      el.stichBereich.appendChild(zelle);
    }
    const mitte = document.createElement("div");
    mitte.className = "stichMitte";
    const nr = document.createElement("b");
    nr.textContent = "Stich " + Math.min(s.stichNr, R.STICHE) + " von " + R.STICHE;
    mitte.appendChild(nr);
    if (s.schlag) {
      const chip = document.createElement("span");
      chip.className = "stichTrumpf";
      chip.textContent = "Schlag " + (s.schlagName || R.schlagName(s.schlag)) + " · Trumpf " + (s.trumpfName || R.trumpfName(s.trumpf));
      mitte.appendChild(chip);
    }
    el.stichBereich.appendChild(mitte);
  }

  function zeichneAnsage(s, ich) {
    if (s.phase !== "ansage") {
      el.ansageBereich.hidden = true;
      el.ansageWahl.innerHTML = "";
      el.ansageLog.innerHTML = "";
      return;
    }
    el.ansageBereich.hidden = false;
    el.ansageLog.innerHTML = "";
    const log = s.log || [];
    for (const zeile of log.slice(-8)) {
      const div = document.createElement("div");
      div.textContent = zeile;
      el.ansageLog.appendChild(div);
    }
    el.ansageWahl.innerHTML = "";
    if (s.darfSchlag) {
      const h = document.createElement("div");
      h.className = "ansageHinweis";
      h.textContent = "Du bist Vorhand – sage den Schlag an:";
      el.ansageWahl.appendChild(h);
      const reihe = document.createElement("div");
      reihe.className = "reizReihe";
      reihe.setAttribute("aria-label", "Schlag");
      for (const wert of R.SCHLAEGE) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "reizBtn reizSchlag";
        b.dataset.wert = String(wert);
        b.textContent = R.WERT_TEXT[wert];
        b.title = "Schlag " + R.SCHLAEGE_TEXT[wert];
        b.setAttribute("aria-label", "Schlag " + R.SCHLAEGE_TEXT[wert]);
        b.addEventListener("click", () => handleAktion("schlag", wert));
        reihe.appendChild(b);
      }
      el.ansageWahl.appendChild(reihe);
      return;
    }
    if (s.darfTrumpf) {
      const h = document.createElement("div");
      h.className = "ansageHinweis";
      h.textContent = "Du bist Geber – wähle die Trumpffarbe (Schlag " + R.schlagName(s.schlag) + "):";
      el.ansageWahl.appendChild(h);
      const reihe = document.createElement("div");
      reihe.className = "reizReihe";
      reihe.setAttribute("aria-label", "Trumpf");
      for (const farbe of R.FARBEN) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "reizBtn reizTrumpf";
        b.dataset.farbe = farbe;
        b.textContent = R.FARBE_KURZ[farbe] + " " + R.FARBE_TEXT[farbe];
        b.title = "Trumpf " + R.FARBE_TEXT[farbe];
        b.setAttribute("aria-label", "Trumpf " + R.FARBE_TEXT[farbe]);
        b.addEventListener("click", () => handleAktion("trumpf", farbe));
        reihe.appendChild(b);
      }
      el.ansageWahl.appendChild(reihe);
      return;
    }
    const w = document.createElement("div");
    w.className = "reizWarten";
    const wer = s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler";
    if (s.ansageSchritt === "schlag") w.textContent = wer + " (Vorhand) sagt den Schlag an …" + (!online && botNotiz ? " " + botNotiz : "");
    else w.textContent = wer + " (Geber) wählt den Trumpf …" + (!online && botNotiz ? " " + botNotiz : "");
    el.ansageWahl.appendChild(w);
  }

  function zeichneHand(s, ich) {
    const eigen = s.spieler[ich] || { name: "Du" };
    let rolle = "";
    if (eigen.istGeber) rolle = " · Geber";
    else if (eigen.istVorhand) rolle = " · Vorhand";
    el.handName.textContent = eigen.name + " · " + R.TEAM_NAME[s.team] + rolle;
    el.handInfo.textContent = "Runde " + s.runde + " · " + s.hand.length + " Karten · Team " + R.TEAM_NAME[s.team] +
      " " + s.stand[s.team] + " P.";
    el.handReihe.innerHTML = "";
    const darf = s.phase === "spiel" && s.zug === ich;
    const erlaubt = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    const karten = s.hand || [];
    if (karten.length === 0) {
      const leer = document.createElement("span");
      leer.className = "leerTisch";
      leer.style.border = "0";
      leer.textContent = "Keine Karten auf der Hand.";
      el.handReihe.appendChild(leer);
      return;
    }
    for (const k of karten) {
      const b = karteEl(k, { tag: "button" });
      if (darf && erlaubt.includes(k.id)) b.classList.add("waehlbar", "erlaubt");
      else b.classList.add("nichtwaehlbar");
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.handReihe.appendChild(b);
    }
  }

  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    el.hinweis.className = "";
    let text = "";
    const k = (t, fn, klasse, id) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "knopf" + (klasse ? " " + klasse : "");
      if (id) b.id = id;
      b.textContent = t;
      b.addEventListener("click", fn);
      el.aktionsKnoepfe.appendChild(b);
      return b;
    };
    if (s.phase === "ansage") {
      if (s.darfSchlag) text = "Du bist Vorhand: Wähle oben den Schlag (7 bis Ass).";
      else if (s.darfTrumpf) text = "Du bist Geber: Wähle oben die Trumpffarbe.";
      else {
        const wer = s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler";
        text = s.ansageSchritt === "schlag"
          ? wer + " sagt den Schlag an …" + (!online && botNotiz ? " " + botNotiz : "")
          : wer + " wählt den Trumpf …" + (!online && botNotiz ? " " + botNotiz : "");
      }
    } else if (s.phase === "wette") {
      const w = s.wette || {};
      const wer = s.spieler[w.vonSitz] ? s.spieler[w.vonSitz].name : "Jemand";
      if (s.wetteAntwort) {
        k("Annehmen (" + w.neu + " Punkte)", () => handleAktion("annehmen"), "haupt", "btnAnnehmen");
        k("Aufgeben (Gegner bekommt " + w.alt + ")", () => handleAktion("aufgeben"), "leise", "btnAufgeben");
        text = wer + " schafft aus: Das Spiel gilt jetzt " + w.neu + " Punkte? (bisher " + w.alt + ") – nimm an oder gib auf.";
      } else {
        text = "Warte auf Antwort von " + R.TEAM_NAME[1 - w.vonTeam] + " …";
      }
    } else if (s.phase === "spiel") {
      if (s.wetteMoeglich) {
        k("Ausschaffen (" + (s.einsatz + 1) + " Punkte)", () => handleAktion("ausschaffen"), "", "btnAusschaffen");
      }
      if (s.zug === ich) {
        const pflicht = s.hauptschlagLaeuft && Array.isArray(s.erlaubt) && s.erlaubt.length < (s.hand || []).length;
        text = "Du bist am Zug: Klicke eine erlaubte Karte an." + (pflicht ? " Trumpf oder Kritisch – spiele eine Kritische oder Trumpfkarte." : "");
      } else {
        text = (s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler") + " ist am Zug …" + (!online && botNotiz ? " " + botNotiz : "");
      }
    } else if (s.phase === "hand") {
      text = "Runde beendet – die Abrechnung ist geöffnet.";
    } else if (s.phase === "ende") {
      text = "Partie beendet – die Abrechnung ist geöffnet.";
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
    if (s.phase === "wette") { fehlerText = "Erst die Frage zum Ausschaffen beantworten: annehmen oder aufgeben."; zeichne(); return; }
    if (s.phase !== "spiel") { zeichne(); return; }
    if (s.zug !== ich) { fehlerText = "Du bist nicht am Zug."; zeichne(); return; }
    const allowed = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    const inHand = (s.hand || []).some((k) => k.id === id);
    if (!inHand) { zeichne(); return; }
    if (!allowed.includes(id)) {
      const pflicht = s.hauptschlagLaeuft && allowed.length < (s.hand || []).length;
      fehlerText = pflicht
        ? "Trumpf oder Kritisch: Du musst eine Kritische oder eine Trumpfkarte spielen, wenn du eine hast."
        : "Diese Karte darfst du gerade nicht spielen.";
      zeichne();
      return;
    }
    handleAktion("karte", id);
  }

  function onlineAktion(art, ...args) {
    const s = onlineStand;
    if (!s) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "leave") return onlineTischVerlassen();
    if (art === "neuePartie" || art === "reset") {
      if (s.phase !== "ende" && s.status !== "finished") return { ok: false, fehler: "Eine neue Partie gibt es erst nach Partieende." };
      if (s.hostId && online && s.hostId !== online.id) {
        fehlerText = "Nur der Gastgeber kann eine neue Partie eröffnen.";
        zeichne();
        return { ok: false, fehler: fehlerText };
      }
      fehlerText = "";
      return onlineSenden("reset", {});
    }
    if (art === "naechsteRunde") return weiter();
    let r;
    if (art === "schlag") r = onlineSenden("schlag", { wert: Number(args[0]) });
    else if (art === "trumpf") r = onlineSenden("trumpf", { farbe: String(args[0] || "") });
    else if (art === "karte") r = onlineSenden("karte", { karte: String(args[0] || "") });
    else if (art === "ausschaffen") r = onlineSenden("ausschaffen", {});
    else if (art === "annehmen") r = onlineSenden("annehmen", {});
    else if (art === "aufgeben") r = onlineSenden("aufgeben", {});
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
    if (art === "schlag") r = R.schlagSagen(state, 0, args[0]);
    else if (art === "trumpf") r = R.trumpfSagen(state, 0, args[0]);
    else if (art === "karte") r = R.karteSpielen(state, 0, args[0]);
    else if (art === "ausschaffen") r = R.ausschaffen(state, 0);
    else if (art === "annehmen") r = R.wetteAnnehmen(state, 0);
    else if (art === "aufgeben") r = R.wetteAufgeben(state, 0);
    else r = { ok: false, fehler: "Unbekannte Aktion." };
    if (r && r.ok) {
      fehlerText = "";
      botNotiz = "";
    } else {
      fehlerText = (r && r.fehler) || "Das ist gerade nicht möglich.";
    }
    zeichne();
    planen();
    return r;
  }

  /* --------------------------------------------------------------- Bots */
  function aktiverSitz() {
    if (!state) return -1;
    if (state.phase === "ansage" || state.phase === "spiel") return state.zug;
    if (state.phase === "wette" && state.wette) {
      const antwortTeam = 1 - state.wette.vonTeam;
      const mitglieder = [antwortTeam, antwortTeam + 2];
      for (const m of mitglieder) {
        if (!state.spieler[m] || !state.spieler[m].bot) return -1;
      }
      return mitglieder[0];
    }
    return -1;
  }

  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) return;
    if (!state || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    if (!(state.phase === "ansage" || state.phase === "spiel" || state.phase === "wette")) return;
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
    while (schutz++ < 400 && state) {
      if (!(state.phase === "ansage" || state.phase === "spiel" || state.phase === "wette")) break;
      const sitz = aktiverSitz();
      if (sitz < 0 || !state.spieler[sitz] || !state.spieler[sitz].bot) break;
      const sicht = R.sicht(state, sitz);
      const a = B.aktion(sicht);
      if (!a) break;
      let r = null;
      let text = "";
      const name = sicht.spieler[sitz] ? sicht.spieler[sitz].name : "Computer";
      if (a.art === "schlag") { r = R.schlagSagen(state, sitz, a.wert); text = name + " sagt Schlag " + R.schlagName(a.wert); }
      else if (a.art === "trumpf") { r = R.trumpfSagen(state, sitz, a.farbe); text = name + " sagt Trumpf " + R.trumpfName(a.farbe); }
      else if (a.art === "karte") { r = R.karteSpielen(state, sitz, a.karte); }
      else if (a.art === "ausschaffen") { r = R.ausschaffen(state, sitz); text = name + " schafft aus: „" + (r && r.wette ? r.wette.neu : "?") + " Punkte?“"; }
      else if (a.art === "annehmen") { r = R.wetteAnnehmen(state, sitz); text = name + " nimmt an – " + state.einsatz + " Punkte"; }
      else if (a.art === "aufgeben") { r = R.wetteAufgeben(state, sitz); text = name + " gibt auf"; }
      if (!r || !r.ok) {
        console.warn("Watten-Bot: ungültige Aktion", a, r);
        /* Notfall: gültige Ersatzaktion, damit keine Partie hängt. */
        if (state.phase === "ansage") {
          const s2 = R.sicht(state, sitz);
          if (s2.darfSchlag) r = R.schlagSagen(state, sitz, R.SCHLAEGE[0]);
          else if (s2.darfTrumpf) r = R.trumpfSagen(state, sitz, R.FARBEN[0]);
        } else if (state.phase === "spiel" && state.zug === sitz) {
          const erl = R.erlaubteKarten(state, sitz);
          if (erl.length) r = R.karteSpielen(state, sitz, erl[0]);
        } else if (state.phase === "wette") {
          const erlaubtTeam = state.wette ? state.wette.vonTeam !== R.teamVon(sitz) : false;
          if (erlaubtTeam) r = R.wetteAnnehmen(state, sitz);
        }
        if (!r || !r.ok) break;
      }
      if (text) teile.push(text);
      if (r.gewinner !== undefined && state.spieler[r.gewinner]) {
        teile.push("Stich an " + state.spieler[r.gewinner].name);
      }
      if (state.phase === "hand" || state.phase === "ende") break;
    }
    botNotiz = teile.length ? teile.slice(-2).join(" · ") : "";
    fehlerText = "";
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

  function teamBlock(team, titel, e, s, klasse) {
    const block = document.createElement("div");
    block.className = "teamWertung" + (klasse ? " " + klasse : "");
    const kopf = document.createElement("div");
    kopf.className = "twKopf";
    const b = document.createElement("b");
    b.textContent = titel;
    const g = document.createElement("span");
    g.className = "twGesamt";
    const stand = e.standNachher ? e.standNachher[team] : s.stand[team];
    const plus = e.partie === team ? e.punkte : 0;
    g.textContent = "Stand " + stand + " P." + (plus ? " (+" + plus + ")" : "");
    kopf.append(b, g);
    block.appendChild(kopf);
    const posten = (e.posten || []).filter((p) => p.team === team);
    if (posten.length) {
      const liste = document.createElement("div");
      liste.className = "postenListe";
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
      block.appendChild(liste);
    } else {
      const leer = document.createElement("div");
      leer.className = "leerHinweis";
      leer.textContent = "Keine Punkte in dieser Runde.";
      block.appendChild(leer);
    }
    const zeilen = document.createElement("div");
    zeilen.className = "twZeilen";
    const rein = [
      ["Ziel", String(e.ziel)],
      ["Stiche", String((e.sticheTeam && e.sticheTeam[team]) || 0)],
      ["Gespannt", e.gespannt && e.gespannt[team] ? "ja" : "nein"]
    ];
    for (const [label, wert] of rein) {
      const sp = document.createElement("span");
      const i = document.createElement("i");
      i.textContent = label;
      const v = document.createElement("b");
      v.textContent = wert;
      sp.append(i, v);
      zeilen.appendChild(sp);
    }
    block.appendChild(zeilen);
    return block;
  }

  function zeigeErgebnis(s, e) {
    if (!e) return;
    if (timer) { clearTimeout(timer); timer = 0; }
    el.dialogBlatt.innerHTML = "";
    const h2 = document.createElement("h2");
    if (e.beendet) h2.textContent = "Partie beendet – " + R.TEAM_NAME[e.partie] + " gewinnt";
    else h2.textContent = "Runde " + e.runde + " beendet";
    el.dialogBlatt.appendChild(h2);

    const p = document.createElement("p");
    p.className = "fallErgebnis";
    p.innerHTML = "";
    if (e.maschine) {
      const stark = document.createElement("b");
      stark.textContent = "Maschine";
      p.append(stark, " bei " + e.maschine.name + " (Max, Welle und Spitz in einer Hand): " +
        R.TEAM_NAME[e.partie] + " gewinnt die Runde ohne Spiel mit " + e.punkte + " Punkten. Stand " +
        e.standNachher[0] + " : " + e.standNachher[1] + ".");
    } else {
      const stark = document.createElement("b");
      stark.textContent = e.schlagName ? "Schlag " + e.schlagName + ", Trumpf " + e.trumpfName : "";
      p.append(stark);
      const tricks = e.sticheTeam || [0, 0];
      p.append(" · Stiche " + R.TEAM_KURZ[0] + " " + tricks[0] + " : " + tricks[1] + " " + R.TEAM_KURZ[1] +
        " · Einsatz " + e.punkte + " Punkte" + (e.aufgegeben ? " (Gegner hat aufgegeben)" : "") + ". " +
        R.TEAM_NAME[e.partie] + " bekommt +" + e.punkte + " Punkte, Stand " +
        e.standNachher[0] + " : " + e.standNachher[1] + ".");
    }
    el.dialogBlatt.appendChild(p);

    for (let t = 0; t < 2; t++) {
      const klasse = (t === s.team ? "ich" : "") + (e.beendet && e.partie === t ? " sieger" : "");
      el.dialogBlatt.appendChild(teamBlock(t, teamBeschriftung(s, t), e, s, klasse));
    }

    if (e.beendet) {
      const sieg = document.createElement("p");
      sieg.className = "siegZeile";
      sieg.textContent = "Partie gewonnen: " + teamBeschriftung(s, e.partie) + " mit " +
        e.standNachher[e.partie] + " : " + e.standNachher[1 - e.partie] + " Punkten (Ziel " + e.ziel + ").";
      el.dialogBlatt.appendChild(sieg);
    }

    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const darf = !online || !!(s.hostId && online && s.hostId === online.id);
    if (darf) {
      const haupt = document.createElement("button");
      haupt.type = "button";
      haupt.className = "hauptKnopf";
      if (e.beendet) {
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
      hinweis.textContent = e.beendet ? "Der Gastgeber startet eine neue Partie." : "Der Gastgeber beginnt die nächste Runde.";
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
    el.wahlZiel.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-ziel]");
      if (!b) return;
      konfig.ziel = Number(b.dataset.ziel) === 15 ? 15 : 11;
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
    const erlaubt = ["stil", "modus", "online", "stufe", "ziel", "seed", "geber"];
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
    const lokal = ["stufe", "ziel", "seed", "geber"].some((k) => Object.prototype.hasOwnProperty.call(config, k));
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
      ziele: R.ZIELE.slice(), ziel: konfig.ziel, online: !!online
    };
  }
  function zustandApi() {
    const s = aktuelleSicht();
    const spieler = s ? (Array.isArray(s.spieler) && s.spieler.length ? s.spieler : (Array.isArray(s.seats) ? s.seats : [])) : [];
    return {
      laeuft: !!s && s.status === "active" && (s.phase === "ansage" || s.phase === "spiel" || s.phase === "wette"),
      startbildschirm: !s || s.status === "invited",
      pausiert: false, phase: s ? s.phase : "start", modus: online ? "online" : "bot",
      runde: s ? s.runde : 0, ziel: s ? s.ziel : konfig.ziel, spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      team: s ? s.team : 0, partner: s ? s.partner : 2,
      geber: s ? s.geber : -1, vorhand: s ? s.vorhand : -1,
      ansageSchritt: s ? s.ansageSchritt : null, darfSchlag: !!(s && s.darfSchlag), darfTrumpf: !!(s && s.darfTrumpf),
      schlag: s ? s.schlag : null, trumpf: s ? s.trumpf : null,
      schlagName: s ? s.schlagName : "", trumpfName: s ? s.trumpfName : "", schlagText: s ? s.schlagText : "",
      einsatz: s ? s.einsatz : R.START_EINSATZ,
      wette: s && s.wette ? s.wette : null, wetteMoeglich: !!(s && s.wetteMoeglich), wetteAntwort: !!(s && s.wetteAntwort),
      gespannt: s ? s.gespannt : [false, false], hauptschlagLaeuft: !!(s && s.hauptschlagLaeuft),
      hand: s && Array.isArray(s.hand) ? s.hand : [],
      erlaubt: s && Array.isArray(s.erlaubt) ? s.erlaubt : [],
      stich: s && Array.isArray(s.stich) ? s.stich : [],
      sticheTeam: s ? s.sticheTeam : [0, 0], sticheSitze: s ? s.sticheSitze : [0, 0, 0, 0],
      stand: s ? s.stand : [0, 0], ergebnis: s ? s.ergebnis : null,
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
    if (name === "schlag") return handleAktion("schlag", Number(daten.wert) || 0);
    if (name === "trumpf") return handleAktion("trumpf", String(daten.farbe || ""));
    if (name === "karte") return handleAktion("karte", String(daten.karte || ""));
    if (name === "ausschaffen") return handleAktion("ausschaffen");
    if (name === "annehmen") return handleAktion("annehmen");
    if (name === "aufgeben") return handleAktion("aufgeben");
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
  window.Watten = api;
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("watten:bereit", { detail: { version: VERSION } })); } catch (e) {}
})();
