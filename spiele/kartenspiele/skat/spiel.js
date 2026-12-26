/* Skat – Oberfläche (lokal gegen zwei Bots und online über den Connector).
   Regeln und Bot-Entscheidungen kommen ausschließlich aus regeln.js und bot.js. */
(function () {
  "use strict";
  if (window.Skat) return;
  const R = window.SkatRegeln;
  const B = window.SkatBot;
  const $ = (id) => document.getElementById(id);

  const STUFEN_TEXT = {
    leicht: "Leicht: schätzt Reizwerte vorsichtig, wählt einfache Spielarten und spielt solide Karten.",
    mittel: "Mittel: schätzt Reizwerte, wählt eine passende Spielart und spielt Mitspieler und Stiche sinnvoll aus.",
    schwer: "Schwer: reizt genauer, plant Spielart und Drückkarten sorgfältiger und zählt Meisterkarten mit."
  };
  const STUFEN_NAME = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const el = {
    app: $("app"), start: $("start"), spiel: $("spiel"),
    kopfInfo: $("kopfInfo"), btnRegeln: $("btnRegeln"), btnStart: $("btnStart"),
    vorschau: $("vorschau"), stufeText: $("stufeText"),
    wahlStufe: $("wahlStufe"), wahlRunden: $("wahlRunden"), wahlRamsch: $("wahlRamsch"),
    ramschText: $("ramschText"), onlineBereich: $("onlineBereich"), onlineText: $("onlineText"),
    onlineKnoepfe: $("onlineKnoepfe"),
    startKnopf: $("startKnopf"), startRegeln: $("startRegeln"), fussnote: $("fussnote"),
    gegnerReihe: $("gegnerReihe"), infoLeiste: $("infoLeiste"),
    stichLabel: $("stichLabel"), stichMitte: $("stichMitte"),
    handName: $("handName"), handInfo: $("handInfo"), handRolle: $("handRolle"), handReihe: $("handReihe"),
    aktionsKnoepfe: $("aktionsKnoepfe"), reizLog: $("reizLog"), hinweis: $("hinweis"),
    regelnDialog: $("regelnDialog"), regelnZu: $("regelnZu"),
    dialog: $("dialog"), dialogBlatt: $("dialogBlatt")
  };

  let localState = null;
  let konfig = { stufe: "mittel", runden: 12, ramsch: false };
  let auswahl = [];
  let ansageWahl = null;
  let fehlerText = "";
  let timer = 0;
  let ergebnisGezeigt = "";
  let ansicht = "start";
  let online = null;       // { id, name } im Online-Modus
  let onlineStand = null;  // Sicht vom Server (R.sicht(state, sitz) + hostId)
  let apiBereit = false;

  /* --------------------------------------------------------------- Hilfen */
  function kartenName(k) { return k ? R.kartenName(k) : ""; }
  function punkteText(n) { return n > 0 ? "+" + n : String(n); }
  function nameVon(s, i) {
    return s && s.spieler && s.spieler[i] ? s.spieler[i].name : "Spieler " + (i + 1);
  }
  function istBot(s, i) { return !!(s && s.spieler && s.spieler[i] && s.spieler[i].bot); }
  function setzeTheme() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const stil = document.documentElement.dataset.stil || "klassisch";
    meta.content = stil === "maedchen" ? "#f7a6d4" : stil === "buben" ? "#06070a" : "#08120f";
  }
  function aktuelleSicht() {
    if (online) return onlineStand;
    return localState ? R.sicht(localState, 0) : null;
  }
  function onlineSenden(aktion, daten) {
    const detail = Object.assign({ aktion: String(aktion) }, daten || {});
    try { window.dispatchEvent(new CustomEvent("skat:aktion", { detail })); }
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
    box.setAttribute("aria-label", kartenName(k) + (opts.label ? ", " + opts.label : ""));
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
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "SKAT";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "SKAT";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "S";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "kreuz", wert: 11 },
      { id: "v2", farbe: "herz", wert: 14 },
      { id: "v3", farbe: "pik", wert: 10 }
    ];
    for (const k of karten) el.vorschau.appendChild(karteEl(k));
  }
  function knopf(text, fn, klasse, gesperrt, titel) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    if (titel) b.title = titel;
    b.disabled = !!gesperrt;
    if (fn) b.addEventListener("click", fn);
    return b;
  }
  function trumpfKurz(s) {
    if (!s || !s.spielart) return "";
    if (s.spielart === "grand") return "Nur die 4 Buben";
    if (s.spielart === "null") return "Kein Trumpf";
    if (s.spielart === "ramsch") return "Nur die 4 Buben";
    const farbe = s.trumpf || s.spielart;
    return R.FARBE_KURZ[farbe] + " " + R.FARBE_TEXT[farbe] + " + 4 Buben";
  }

  /* ------------------------------------------------------ Konfiguration */
  function uebernehmeKonfig(opts) {
    if (!opts) return;
    if (["leicht", "mittel", "schwer"].includes(opts.stufe)) konfig.stufe = opts.stufe;
    const r = Number(opts.runden);
    if (Number.isInteger(r) && r >= 1 && r <= 36) konfig.runden = r;
    if (typeof opts.ramsch === "boolean") konfig.ramsch = opts.ramsch;
    else if (opts.ramsch === 1 || opts.ramsch === "1") konfig.ramsch = true;
    else if (opts.ramsch === 0 || opts.ramsch === "0") konfig.ramsch = false;
  }
  function aktualisiereKonfigUI() {
    document.querySelectorAll("#wahlStufe .wahl").forEach((b) => {
      const an = b.dataset.stufe === konfig.stufe;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    document.querySelectorAll("#wahlRunden .wahl").forEach((b) => {
      const an = Number(b.dataset.runden) === konfig.runden;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    document.querySelectorAll("#wahlRamsch .wahl").forEach((b) => {
      const an = (b.dataset.ramsch === "1") === !!konfig.ramsch;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-pressed", an ? "true" : "false");
    });
    if (el.stufeText) el.stufeText.textContent = STUFEN_TEXT[konfig.stufe] || "";
    if (el.ramschText) {
      el.ramschText.textContent = konfig.ramsch
        ? "Hausregel an: Passen alle drei, wird Ramsch gespielt – nur Buben sind Trumpf, wer die meisten Augen hat, verliert."
        : "Offizielles Skat: Passen alle drei, wird eingepasst und neu gegeben.";
    }
    document.querySelectorAll(".lokalKasten").forEach((k) => { k.hidden = !!online; });
    if (el.onlineBereich) el.onlineBereich.hidden = !online;
    el.startKnopf.hidden = !!online;
    if (!online) el.startKnopf.textContent = "SPIEL STARTEN";
    el.startKnopf.disabled = false;
  }

  /* -------------------------------------------------------- Online-Lobby */
  function sitzTag(p, g) {
    const teile = [];
    if (online && p.id && p.id === online.id) teile.push("Du");
    if (g && g.hostId && p.id === g.hostId) teile.push("Gastgeber");
    if (p.bot) teile.push("Bot · " + (STUFEN_NAME[p.stufe] || "Mittel"));
    return teile.join(" · ");
  }
  function zeichneOnlineBereich(g) {
    if (!online) { el.onlineBereich.hidden = true; return; }
    el.onlineBereich.hidden = false;
    el.onlineText.innerHTML = "";
    el.onlineKnoepfe.innerHTML = "";
    if (!g || g.status !== "invited") {
      const p = document.createElement("p");
      p.style.margin = "0";
      p.textContent = "Im Connector einen Skat-Tisch eröffnen oder beitreten. Sobald drei Plätze belegt sind, startet der Gastgeber die Runde.";
      el.onlineText.appendChild(p);
      return;
    }
    const sitze = Array.isArray(g.seats) ? g.seats : [];
    const hostId = g.hostId || (g.host ? g.host.id : "");
    const ichHost = !!hostId && hostId === online.id;
    const kopf = document.createElement("div");
    kopf.textContent = "Online-Tisch · " + sitze.length + " von 3 Plätzen belegt";
    el.onlineText.appendChild(kopf);
    const liste = document.createElement("div");
    liste.className = "sitzListe";
    for (let i = 0; i < 3; i++) {
      const p = sitze[i];
      const zeile = document.createElement("div");
      zeile.className = "sitz" + (p && p.id === online.id ? " ich" : "");
      const nr = document.createElement("span"); nr.className = "sitzNr"; nr.textContent = String(i + 1) + ".";
      zeile.appendChild(nr);
      if (p) {
        const name = document.createElement("span"); name.className = "sitzName"; name.textContent = p.name || "Spieler";
        const tag = document.createElement("span"); tag.className = "sitzTag"; tag.textContent = sitzTag(p, { hostId });
        zeile.append(name, tag);
      } else {
        const leer = document.createElement("span"); leer.className = "sitzName sitzLeer"; leer.textContent = "Frei";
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
      if (sitze.length === 3) {
        el.onlineKnoepfe.appendChild(knopf("Runde starten", () => {
          onlineSenden("start", {});
        }, "haupt kleinKnopf"));
        info.textContent = "Alle drei Plätze sind besetzt. Du kannst hier oder über „Los“ im Connector starten.";
      } else {
        info.textContent = "Warte auf Mitspieler. Du kannst auch im Connector starten.";
      }
    } else {
      info.textContent = sitze.length === 3
        ? "Warte auf den Gastgeber – er startet die Runde."
        : "Warte auf weitere Spieler und den Gastgeber.";
    }
  }

  /* ------------------------------------------------------ Spiel starten */
  function starteLokal(opts) {
    opts = opts || {};
    if (online) return false;
    if (timer) { clearTimeout(timer); timer = 0; }
    uebernehmeKonfig(opts);
    const spielOpts = {
      seed: opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 2147483647),
      namen: ["Du", R.BOT_NAMEN[0], R.BOT_NAMEN[1]],
      bots: [false, true, true],
      stufen: [konfig.stufe, konfig.stufe, konfig.stufe],
      ramsch: !!konfig.ramsch,
      runden: konfig.runden
    };
    if (opts.geber !== undefined) spielOpts.geber = Number(opts.geber);
    localState = R.neuesSpiel(spielOpts);
    auswahl = [];
    ansageWahl = null;
    fehlerText = "";
    ergebnisGezeigt = "";
    ansicht = "spiel";
    el.dialog.hidden = true;
    el.regelnDialog.hidden = true;
    el.spiel.hidden = false;
    el.start.hidden = true;
    el.btnStart.hidden = false;
    el.app.classList.remove("zeigt-start");
    el.app.classList.add("spielt");
    aktualisiereKonfigUI();
    zeichne();
    planen();
    return true;
  }
  function start(opts) { return starteLokal(opts); }

  function zurStart() {
    if (timer) { clearTimeout(timer); timer = 0; }
    localState = null;
    auswahl = [];
    ansageWahl = null;
    fehlerText = "";
    ergebnisGezeigt = "";
    ansicht = "start";
    el.dialog.hidden = true;
    el.regelnDialog.hidden = true;
    el.spiel.hidden = true;
    el.start.hidden = false;
    el.btnStart.hidden = true;
    el.startRegeln.hidden = false;
    el.app.classList.add("zeigt-start");
    el.app.classList.remove("spielt");
    el.start.scrollTop = 0;
    aktualisiereKonfigUI();
    if (online) {
      el.kopfInfo.textContent = "Online · warte auf den Tisch …";
      el.fussnote.textContent = "Online im Connector · 3 Plätze · Regeln wie lokal";
      zeichneOnlineBereich(onlineStand);
    } else {
      el.kopfInfo.textContent = "Drei Spieler · 32 Karten · 120 Augen";
      el.fussnote.textContent = "Lokal am Gerät · du gegen zwei Bots · Regeln jederzeit über „? Regeln“";
      zeichneOnlineBereich(null);
    }
  }

  function zeigeOnlineWarten(g) {
    if (timer) { clearTimeout(timer); timer = 0; }
    localState = null;
    auswahl = [];
    ansageWahl = null;
    fehlerText = "";
    ergebnisGezeigt = "";
    ansicht = "start";
    el.dialog.hidden = true;
    el.spiel.hidden = true;
    el.start.hidden = false;
    el.btnStart.hidden = true;
    el.startRegeln.hidden = true;
    el.app.classList.add("zeigt-start");
    el.app.classList.remove("spielt");
    el.start.scrollTop = 0;
    el.kopfInfo.textContent = g && g.status === "invited"
      ? "Online · " + (Array.isArray(g.seats) ? g.seats.length : 0) + " von 3 Plätzen"
      : "Online · warte auf den Tisch …";
    el.fussnote.textContent = "Online im Connector · 3 Plätze · Regeln wie lokal";
    aktualisiereKonfigUI();
    zeichneOnlineBereich(g);
  }
  function oeffneOnlineSpiel() {
    ansicht = "spiel";
    el.dialog.hidden = true;
    el.regelnDialog.hidden = true;
    el.start.hidden = true;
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
    if (ansicht !== "spiel") oeffneOnlineSpiel();
    const hand = Array.isArray(game.hand) ? game.hand : [];
    if (game.phase !== "druecken" || game.zug !== game.sitz) auswahl = [];
    else auswahl = auswahl.filter((id) => hand.some((k) => k.id === id));
    if (game.phase !== "ansage") ansageWahl = null;
    fehlerText = "";
    if (game.phase !== "runde" && game.phase !== "ende" && !el.dialog.hidden) el.dialog.hidden = true;
    zeichne();
    return { ok: true };
  }
  function onlineVerlassen() {
    const r = onlineSenden("leave", {});
    online = null;
    onlineStand = null;
    zurStart();
    return r;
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
      auswahl = []; fehlerText = "";
      const r = onlineSenden("naechsteRunde", {});
      if (r.ok) el.dialog.hidden = true;
      return r;
    }
    if (!localState || localState.phase !== "runde") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    if (timer) { clearTimeout(timer); timer = 0; }
    const r = R.naechsteRunde(localState);
    if (!r.ok) return r;
    auswahl = [];
    ansageWahl = null;
    fehlerText = "";
    ergebnisGezeigt = "";
    el.dialog.hidden = true;
    zeichne();
    planen();
    return r;
  }

  /* ----------------------------------------------------------- Zeichnen */
  function zeichne() {
    const s = aktuelleSicht();
    if (!s) return;
    if (s.status === "invited") return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    el.kopfInfo.textContent = (online ? "Online" : "Lokal") + " · Runde " + s.runde +
      (s.spielEnde ? " · Partie beendet" : "") + (s.spielart ? " · " + R.SPIELART_TEXT[s.spielart] : "");
    zeichneGegner(s, ich);
    zeichneInfo(s, ich);
    zeichneStich(s, ich);
    zeichneHand(s, ich);
    zeichneAktionen(s, ich);
    maybeZeigeErgebnis(s);
    if (window.Kartensound) Kartensound.zug(zugSchluessel(s));
  }

  // Klang-Schlüssel: ändert sich nur mit einem echten Zug, nicht mit Auswahl oder Anzeige.
  function zugSchluessel(s) {
    if (!s || s.status === "invited") return "";
    const spieler = Array.isArray(s.spieler) ? s.spieler : [];
    const stich = Array.isArray(s.stich) ? s.stich : [];
    const reiz = s.reiz
      ? [s.reiz.hoechstes, s.reiz.bieter, s.reiz.amZug, s.reiz.zug, s.reiz.naechster,
          (s.reiz.log || []).length].join("/")
      : "-";
    return [s.phase || "", s.runde || 0, s.zug, s.geber,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      stich.map(function (x) { return x.sitz + ":" + (x.karte && x.karte.id || ""); }).join(","),
      s.stichNr || 0, (s.gespielt || []).length, s.spielart || "",
      s.alleinspieler === undefined ? "-" : s.alleinspieler,
      reiz, s.skatAnzahl || 0, s.eingepasst ? 1 : 0].join("|");
  }

  function rollenText(s, i) {
    const teile = [];
    if (s.alleinspieler === i) teile.push("Alleinspieler");
    else if (s.alleinspieler !== null && s.alleinspieler !== undefined) teile.push("Verteidiger");
    if (s.alleinspieler === null || s.alleinspieler === undefined) {
      if (s.vorhand === i) teile.push("Vorhand");
      else if (s.mittelhand === i) teile.push("Mittelhand");
      else if (s.hinterhand === i) teile.push("Hinterhand");
    }
    if (s.geber === i) teile.push("Geber");
    return teile.join(" · ");
  }

  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    for (const i of [(ich + 1) % 3, (ich + 2) % 3]) {
      const p = s.spieler[i];
      if (!p) continue;
      const box = document.createElement("div");
      box.className = "gegner" + (s.zug === i ? " aktiv" : "");
      box.setAttribute("aria-label", p.name + (p.bot ? ", Computer" : ", Mitspieler"));
      const info = document.createElement("div");
      info.style.minWidth = "0";
      const oben = document.createElement("div");
      oben.style.display = "flex";
      oben.style.alignItems = "center";
      oben.style.gap = "5px";
      const name = document.createElement("span"); name.className = "gName"; name.textContent = p.name;
      const badge = document.createElement("span"); badge.className = "gBadge";
      badge.textContent = p.alleinspieler ? "Alleinspieler" : (p.istVorhand ? "Vorhand" : p.istMittelhand ? "Mittelhand" : p.istHinterhand ? "Hinterhand" : "Spieler");
      if (p.bot) badge.title = "Computer · " + (STUFEN_NAME[p.stufe] || "Mittel");
      oben.append(name, badge);
      if (p.bot) {
        const botTag = document.createElement("span"); botTag.className = "gBadge"; botTag.textContent = "Bot " + (STUFEN_NAME[p.stufe] || "Mittel");
        oben.appendChild(botTag);
      }
      const zeile = document.createElement("div");
      zeile.className = "gInfo";
      zeile.textContent = punkteText(p.gesamt) + " gesamt · " + p.punkte + " Augen · " + p.stiche + " Stiche" +
        (p.istGeber ? " · Geber" : "");
      info.append(oben, zeile);
      const ruck = document.createElement("div");
      ruck.className = "miniRuecken";
      ruck.setAttribute("aria-label", p.handAnzahl + " Handkarten");
      const anzahl = Math.min(10, p.handAnzahl || 0);
      for (let k = 0; k < anzahl; k++) ruck.appendChild(document.createElement("i"));
      box.append(info, ruck);
      if (s.offen && s.offeneHand && s.alleinspieler === i) {
        const offen = document.createElement("div");
        offen.className = "offeneKarten";
        for (const k of s.offeneHand) offen.appendChild(karteEl(k, { label: "offen" }));
        box.appendChild(offen);
      }
      el.gegnerReihe.appendChild(box);
    }
  }

  function chip(label, wert, extra) {
    const c = document.createElement("span");
    c.className = "infoChip" + (extra ? " " + extra : "");
    c.appendChild(document.createTextNode(label + " "));
    const b = document.createElement("b");
    b.textContent = wert;
    c.appendChild(b);
    return c;
  }

  function zeichneInfo(s, ich) {
    el.infoLeiste.innerHTML = "";
    el.infoLeiste.appendChild(chip("Runde", s.runde + " · " + s.gespielteRunden + "/" + s.rundenZiel + " gewertet"));
    let reizAnzeige = "—";
    if (s.phase === "reizen" && s.reiz) {
      const rw = s.reiz.wert > 0 ? s.reiz.wert : (s.reiz.hoechstbieter >= 0 ? s.reiz.wert : 0);
      reizAnzeige = rw > 0 ? String(rw) : "—";
    } else if (s.reizwert > 0) reizAnzeige = String(s.reizwert);
    el.infoLeiste.appendChild(chip("Reizwert", reizAnzeige));
    let art = "—";
    if (s.spielart) art = R.SPIELART_TEXT[s.spielart] + (s.spielart === "ramsch" ? " (Hausregel)" : "");
    else if (s.phase === "reizen") art = "wird gereizt";
    el.infoLeiste.appendChild(chip("Spielart", art));
    el.infoLeiste.appendChild(chip("Trumpf", s.spielart ? trumpfKurz(s) : "—", "trumpf"));
    let sw = "—";
    if (s.spielart && s.spielart !== "ramsch" && s.spielwert > 0) sw = String(s.spielwert);
    else if (s.phase === "ansage") sw = "wird angesagt";
    el.infoLeiste.appendChild(chip("Spielwert", sw));
    let skat;
    if (s.skatSichtbar && s.skat && s.skat.length) skat = s.skat.map((k) => R.kartenKurz(k)).join(" ");
    else if (s.phase === "druecken") skat = "aufgenommen";
    else if (s.phase === "spiel" || s.phase === "ansage" || s.phase === "skatWahl" || s.phase === "reizen") skat = "2 verdeckt";
    else skat = "—";
    el.infoLeiste.appendChild(chip("Skat", skat));
    el.infoLeiste.appendChild(chip("Stich", s.phase === "spiel" ? s.stichNr + " / 10" : "—"));
    if (s.spielart && s.spielart !== "ramsch" && s.reizwert > 0 && s.spielwert > 0 && s.spielwert < s.reizwert) {
      el.infoLeiste.appendChild(chip("Überreizt", "Spielwert " + s.spielwert + " < Reiz " + s.reizwert, "warnung"));
    }
    if (s.handSpiel && s.spielart && s.spielart !== "null" && s.spielart !== "ramsch") {
      el.infoLeiste.appendChild(chip("Hand", "Skat bleibt verdeckt"));
    }
    if (s.schneiderAngesagt) el.infoLeiste.appendChild(chip("Angesagt", "Schneider", ""));
    if (s.schwarzAngesagt) el.infoLeiste.appendChild(chip("Angesagt", "Schwarz", ""));
    if (s.ouvert) el.infoLeiste.appendChild(chip("Offen", "Ouvert", ""));
  }

  function zeichneStich(s, ich) {
    el.stichMitte.innerHTML = "";
    let karten = [];
    let gewinner = -1;
    let labelText = "";
    if (s.stich && s.stich.length) {
      karten = s.stich;
      labelText = "Stich " + s.stichNr + " von 10 – " + nameVon(s, s.stich[0].sitz) + " hat angespielt";
    } else if (s.letzterStich) {
      karten = s.letzterStich.karten;
      gewinner = s.letzterStich.gewinner;
      labelText = "Letzter Stich " + s.letzterStich.nr + ": " + nameVon(s, gewinner) + " gewinnt " +
        s.letzterStich.punkte + " Augen";
    } else if (s.phase === "spiel") {
      labelText = nameVon(s, s.zug) + " spielt aus";
    } else if (s.phase === "reizen") {
      labelText = "Reizen läuft";
    } else if (s.phase === "runde" || s.phase === "ende") {
      labelText = "Runde beendet";
    } else if (s.phase === "ansage" || s.phase === "druecken" || s.phase === "skatWahl") {
      labelText = "Skat und Ansage";
    }
    el.stichLabel.innerHTML = "";
    const lb = document.createElement("b");
    lb.textContent = labelText;
    el.stichLabel.appendChild(lb);
    if (!karten.length) {
      const leer = document.createElement("div");
      leer.className = "stichLeer";
      leer.textContent = s.phase === "spiel" ? "Noch keine Karte im Stich." :
        s.phase === "reizen" ? "Der Alleinspieler wird ermittelt." :
        (s.phase === "runde" || s.phase === "ende") ? "Das Ergebnis steht fest." : "Der Alleinspieler nimmt den Skat und sagt an.";
      el.stichMitte.appendChild(leer);
      return;
    }
    for (const e of karten) {
      const platz = document.createElement("div");
      platz.className = "stichPlatz" + (e.sitz === gewinner ? " gewinner" : "");
      const k = karteEl(e.karte, { label: "im Stich" });
      if (e.sitz === gewinner) k.classList.add("gewinner");
      const n = document.createElement("span");
      n.className = "stichName";
      n.textContent = nameVon(s, e.sitz) + (e.sitz === ich ? " (Du)" : "");
      platz.append(k, n);
      el.stichMitte.appendChild(platz);
    }
  }

  function zeichneHand(s, ich) {
    const p = s.spieler[ich] || { name: "Du", gesamt: 0, punkte: 0, stiche: 0 };
    el.handName.textContent = online ? (online.name || p.name) : p.name;
    el.handInfo.textContent = punkteText(p.gesamt) + " gesamt · " + (s.punkte[ich] || 0) + " Augen · " + (s.stiche[ich] || 0) + " Stiche";
    el.handRolle.textContent = rollenText(s, ich);
    el.handReihe.innerHTML = "";
    const hand = (s.hand || []).slice().sort(R.kartenSort);
    const meinSpielzug = s.phase === "spiel" && s.zug === ich;
    const meinDruecken = s.phase === "druecken" && s.zug === ich;
    const erlaubt = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    for (const k of hand) {
      const darfSpielen = meinSpielzug && erlaubt.includes(k.id);
      const darfDruecken = meinDruecken;
      const waehlbar = darfSpielen || darfDruecken;
      const b = karteEl(k, { tag: "button", label: darfSpielen ? "erlaubt" : (meinSpielzug ? "nicht erlaubt" : (darfDruecken ? "zum Drücken" : "")) });
      let klasse = "";
      if (waehlbar) klasse += " waehlbar"; else klasse += " nichtwaehlbar";
      if (meinDruecken) {
        if (auswahl.includes(k.id)) klasse += " gewaehlt";
        else if (auswahl.length >= 2) klasse += " verboten";
      } else if (meinSpielzug && !darfSpielen) {
        klasse += " verboten";
      }
      if (s.phase === "druecken" && s.skatBekannt && s.skatBekannt.some((x) => x.id === k.id)) klasse += " neu";
      if (klasse) b.className += klasse;
      b.disabled = !waehlbar;
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.handReihe.appendChild(b);
    }
  }

  function renderReizLog(s) {
    if (s.phase !== "reizen" && s.phase !== "vorhandWahl" && s.phase !== "skatWahl" && !s.reiz) {
      el.reizLog.hidden = true;
      el.reizLog.innerHTML = "";
      return;
    }
    if (!s.reiz) { el.reizLog.hidden = true; el.reizLog.innerHTML = ""; return; }
    el.reizLog.hidden = false;
    el.reizLog.innerHTML = "";
    const log = Array.isArray(s.reiz.log) ? s.reiz.log : [];
    for (const zeile of log) {
      const d = document.createElement("div");
      d.textContent = zeile;
      el.reizLog.appendChild(d);
    }
    if (s.phase === "reizen" && s.reiz.wert > 0) {
      const d = document.createElement("div");
      d.className = "erg";
      d.textContent = "Aktuelles Gebot: " + s.reiz.wert + " – " +
        (s.reiz.zug === s.reiz.anbieter ? nameVon(s, s.reiz.anbieter) + " muss bieten oder passen." :
          nameVon(s, s.reiz.hoerer) + " muss halten oder passen.");
      el.reizLog.appendChild(d);
    }
    el.reizLog.scrollTop = el.reizLog.scrollHeight;
  }

  function setzeHinweis(text, fehler) {
    el.hinweis.textContent = text || "";
    el.hinweis.className = fehler ? "fehler" : "";
  }

  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    renderReizLog(s);
    const istMeinZug = s.zug === ich;
    if (s.phase === "runde" || s.phase === "ende") {
      setzeHinweis(s.phase === "ende" ? "Die Partie ist beendet – das Ergebnis steht in der Übersicht." : "Die Runde ist beendet – das Ergebnis steht in der Übersicht.", false);
      if (!el.dialog.hidden) return;
      el.aktionsKnoepfe.appendChild(knopf("Ergebnis anzeigen", () => {
        if (s.ergebnis) zeigeErgebnis(s, s.ergebnis);
      }, "kleinKnopf"));
      if (online && s.hostId && online && s.hostId !== online.id) {
        setzeHinweis("Warte auf den Gastgeber.", false);
      }
      return;
    }
    if (s.phase === "reizen") {
      if (!istMeinZug) {
        setzeHinweis(nameVon(s, s.zug) + " ist am Reizen …", false);
        return;
      }
      const rz = s.reiz;
      if (ich === rz.anbieter) {
        const next = rz.naechster;
        setzeHinweis("Du bist am Reizen: " + (next > 0 ? "Biete " + next + " oder passe." : "Passe."), false);
        if (next > 0) {
          el.aktionsKnoepfe.appendChild(knopf("Bieten: " + next, () => handleAktion("bieten", next), "haupt"));
        }
        el.aktionsKnoepfe.appendChild(knopf("Passen", () => handleAktion("passen"), "gefahr"));
      } else {
        const wert = rz.wert;
        setzeHinweis("Du antwortest auf " + wert + ": Halten oder passen.", false);
        el.aktionsKnoepfe.appendChild(knopf("Halten: " + wert, () => handleAktion("halten"), "haupt gut"));
        el.aktionsKnoepfe.appendChild(knopf("Passen", () => handleAktion("passen"), "gefahr"));
      }
      return;
    }
    if (s.phase === "vorhandWahl") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " entscheidet über ein Spiel für 18 …", false); return; }
      setzeHinweis("Mittelhand und Hinterhand haben gepasst. Du kannst für 18 spielen oder passen.", false);
      el.aktionsKnoepfe.appendChild(knopf("Für 18 spielen", () => handleAktion("vorhandSpielen"), "haupt"));
      el.aktionsKnoepfe.appendChild(knopf("Passen (einpassen)", () => handleAktion("passen"), "gefahr"));
      return;
    }
    if (s.phase === "skatWahl") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " entscheidet über den Skat …", false); return; }
      setzeHinweis("Du hast mit " + s.reizwert + " gereizt. Skat aufnehmen oder Hand spielen?", false);
      el.aktionsKnoepfe.appendChild(knopf("Skat aufnehmen", () => handleAktion("skatAufnehmen"), "haupt"));
      el.aktionsKnoepfe.appendChild(knopf("Hand spielen (Skat bleibt liegen)", () => handleAktion("handSpielen")));
      return;
    }
    if (s.phase === "druecken") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " drückt zwei Karten …", false); return; }
      setzeHinweis("Wähle genau zwei Karten zum Drücken (" + auswahl.length + "/2 gewählt). Sie zählen als Skat mit.", false);
      el.aktionsKnoepfe.appendChild(knopf(auswahl.length === 2 ? "Drücken (2 Karten)" : "Drücken (" + auswahl.length + "/2)", () => {
        if (auswahl.length !== 2) { fehlerText = "Bitte genau zwei Karten zum Drücken wählen."; zeichne(); return; }
        handleAktion("druecken", auswahl.slice());
      }, "haupt", auswahl.length !== 2));
      if (auswahl.length) {
        el.aktionsKnoepfe.appendChild(knopf("Auswahl aufheben", () => {
          auswahl = []; zeichne();
        }, "kleinKnopf"));
      }
      return;
    }
    if (s.phase === "ansage") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " sagt ein Spiel an …", false); return; }
      zeichneAnsage(s);
      return;
    }
    if (s.phase === "spiel") {
      if (istMeinZug) {
        const zusatz = s.spielart === "ramsch" ? "Ramsch – nur Buben sind Trumpf." :
          s.spielart === "null" ? "Null – mache keinen Stich." :
          s.alleinspieler === ich ? "Du spielst " + R.SPIELART_TEXT[s.spielart] + "." : "Spiele eine erlaubte Karte.";
        setzeHinweis("Du bist am Zug. " + zusatz, false);
      } else {
        setzeHinweis(nameVon(s, s.zug) + " ist am Zug …", false);
      }
      return;
    }
    setzeHinweis("", false);
  }

  function ansageObjekt(s) {
    if (!ansageWahl) return { spielart: "karo", schneider: false, schwarz: false, ouvert: false };
    const art = ansageWahl.spielart;
    if (art === "null") {
      return { spielart: "null", schneider: false, schwarz: false, ouvert: !!ansageWahl.ouvert };
    }
    const hand = !!s.handSpiel;
    if (!hand) return { spielart: art, schneider: false, schwarz: false, ouvert: false };
    let schneider = !!ansageWahl.schneider;
    let schwarz = !!ansageWahl.schwarz;
    const ouvet = !!ansageWahl.ouvert;
    if (ouvet) { schneider = true; schwarz = true; }
    if (schwarz) schneider = true;
    return { spielart: art, schneider, schwarz, ouvert: ouvet };
  }

  function zeichneAnsage(s) {
    if (!ansageWahl) ansageWahl = { spielart: "karo", schneider: false, schwarz: false, ouvert: false };
    if (!R.SPIELARTEN.includes(ansageWahl.spielart)) ansageWahl.spielart = "karo";
    const block = document.createElement("div");
    block.className = "ansageBlock";
    const titel = document.createElement("div");
    titel.className = "ansageTitel";
    titel.innerHTML = "Spiel ansagen – Reizwert <b>" + s.reizwert + "</b>" +
      (s.handSpiel ? " · <b>Handspiel</b> (Skat bleibt verdeckt)" : "") + ":";
    block.appendChild(titel);

    const reihe = document.createElement("div");
    reihe.className = "ansageReihe";
    const labels = { karo: "Karo ♦", herz: "Herz ♥", pik: "Pik ♠", kreuz: "Kreuz ♣", grand: "Grand", null: "Null" };
    for (const art of R.SPIELARTEN) {
      const b = knopf(labels[art] || R.SPIELART_TEXT[art], () => {
        ansageWahl.spielart = art;
        if (art === "null") { ansageWahl.schneider = false; ansageWahl.schwarz = false; ansageWahl.ouvert = false; }
        else if (!s.handSpiel) { ansageWahl.schneider = false; ansageWahl.schwarz = false; ansageWahl.ouvert = false; }
        zeichne();
      }, "kleinKnopf" + (ansageWahl.spielart === art ? " gewaehlt" : ""));
      b.setAttribute("aria-pressed", ansageWahl.spielart === art ? "true" : "false");
      reihe.appendChild(b);
    }
    block.appendChild(reihe);

    const art = ansageWahl.spielart;
    const angabe = ansageObjekt(s);
    let vor;
    let spitzen = null;
    if (art === "null") {
      vor = R.spielwertAnsage("null", s.handSpiel, angabe, null);
    } else {
      const karten = (s.hand || []).concat(s.handSpiel ? [] : (s.skatBekannt || []));
      spitzen = R.spitzenBerechnen(karten, art);
      vor = R.spielwertAnsage(art, s.handSpiel, angabe, spitzen);
    }
    if (!vor) vor = { spielwert: 0, stufen: 0 };

    if (s.handSpiel) {
      const opt = document.createElement("div");
      opt.className = "ansageOptionen";
      if (art === "null") {
        const lab = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = !!ansageWahl.ouvert;
        cb.addEventListener("change", () => {
          ansageWahl.ouvert = cb.checked;
          zeichne();
        });
        lab.append(cb, document.createTextNode("Null ouvert"));
        opt.appendChild(lab);
      } else {
        const labS = document.createElement("label");
        const cbS = document.createElement("input");
        cbS.type = "checkbox";
        const ouvet = !!ansageWahl.ouvert;
        cbS.checked = !!(ansageWahl.schneider || ansageWahl.schwarz || ouvet);
        cbS.disabled = ouvet;
        cbS.addEventListener("change", () => {
          ansageWahl.schneider = cbS.checked;
          if (!cbS.checked) ansageWahl.schwarz = false;
          zeichne();
        });
        labS.append(cbS, document.createTextNode("Schneider angesagt"));
        const labSchw = document.createElement("label");
        const cbSchw = document.createElement("input");
        cbSchw.type = "checkbox";
        cbSchw.checked = !!(ansageWahl.schwarz || ouvet);
        cbSchw.disabled = ouvet;
        cbSchw.addEventListener("change", () => {
          ansageWahl.schwarz = cbSchw.checked;
          if (cbSchw.checked) ansageWahl.schneider = true;
          zeichne();
        });
        labSchw.append(cbSchw, document.createTextNode("Schwarz angesagt"));
        const labO = document.createElement("label");
        const cbO = document.createElement("input");
        cbO.type = "checkbox";
        cbO.checked = ouvet;
        cbO.addEventListener("change", () => {
          ansageWahl.ouvert = cbO.checked;
          if (cbO.checked) { ansageWahl.schneider = true; ansageWahl.schwarz = true; }
          zeichne();
        });
        labO.append(cbO, document.createTextNode("Ouvert (offene Karten)"));
        opt.append(labS, labSchw, labO);
      }
      block.appendChild(opt);
    }

    const vorschau = document.createElement("div");
    vorschau.className = "ansageVorschau";
    vorschau.innerHTML = "";
    const wertB = document.createElement("b");
    wertB.textContent = String(vor.spielwert);
    if (art === "null") {
      vorschau.append("Spielwert: ", wertB, " (Null" + (angabe.ouvert ? " ouvert" : "") +
        (s.handSpiel ? " Hand" : "") + ")");
    } else {
      vorschau.append(s.handSpiel ? "Spielwert (mind.): " : "Spielwert: ", wertB,
        " · " + spitzen.text + (s.handSpiel ? " aus der Hand" : "") + " · Stufen " + vor.stufen);
    }
    if (angabe.spielart === "null" && vor.spielwert < s.reizwert) {
      vorschau.classList.add("warnung");
      vorschau.append(" – unter dem Reizwert " + s.reizwert + ", nicht ansagbar.");
    } else if (art !== "null" && vor.spielwert < s.reizwert) {
      vorschau.classList.add("warnung");
      vorschau.append(" – unter dem Reizwert " + s.reizwert + " (überreizt, außer Schneider/Schwarz gelingt).");
    } else if (s.reizwert > 0) {
      vorschau.append(" – reicht für Reizwert " + s.reizwert + ".");
    }
    block.appendChild(vorschau);

    const ansagbar = !(art === "null" && vor.spielwert < s.reizwert);
    const aktion = knopf("Spiel ansagen: " + labels[art] + (angabe.ouvert ? (art === "null" ? " ouvert" : " Ouvert") : "") +
      (angabe.schneider ? " · Schneider" : "") + (angabe.schwarz ? " · Schwarz" : ""),
      () => handleAktion("ansagen", angabe), "haupt", !ansagbar);
    block.appendChild(aktion);
    el.aktionsKnoepfe.appendChild(block);
  }

  /* ---------------------------------------------------------- Kartenklick */
  function karteGeklickt(id) {
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    if (s.phase === "druecken" && s.zug === ich) {
      if (auswahl.includes(id)) auswahl = auswahl.filter((x) => x !== id);
      else if (auswahl.length < 2) auswahl.push(id);
      fehlerText = "";
      zeichne();
      return;
    }
    if (s.phase === "spiel" && s.zug === ich) {
      handleAktion("karte", id);
    }
  }

  /* -------------------------------------------------------------- Aktionen */
  function lokalAusfuehren(a, seat) {
    if (!localState) return { ok: false, fehler: "Keine Partie gestartet." };
    if (seat === undefined) seat = localState.zug;
    switch (a.art) {
      case "bieten": return R.bieten(localState, seat, a.wert);
      case "halten": return R.halten(localState, seat);
      case "passen": return R.passen(localState, seat);
      case "vorhandSpielen": return R.vorhandSpielen(localState, seat);
      case "skatAufnehmen": return R.skatAufnehmen(localState, seat);
      case "handSpielen": return R.handSpielen(localState, seat);
      case "druecken": return R.druecken(localState, seat, a.karten);
      case "ansagen": return R.ansagen(localState, seat, a.angabe);
      case "karte": return R.karteSpielen(localState, seat, a.karte);
      default: return { ok: false, fehler: "Unbekannte Aktion." };
    }
  }

  function onlineAktion(art, ...args) {
    if (!online) return { ok: false, fehler: "Keine Online-Partie." };
    const s = onlineStand;
    if (art === "leave") return onlineVerlassen();
    if (art === "close") {
      const r = onlineSenden("close", {});
      if (r.ok) { online = null; onlineStand = null; zurStart(); }
      return r;
    }
    if (art === "start") return onlineSenden("start", {});
    if (art === "neuePartie" || art === "reset" || art === "neu") {
      if (!s) return { ok: false, fehler: "Keine Online-Partie." };
      if (s.phase !== "ende" && s.status !== "finished") return { ok: false, fehler: "Eine neue Partie gibt es erst nach Spielende." };
      if (s.hostId && online && s.hostId !== online.id) {
        fehlerText = "Nur der Gastgeber kann eine neue Partie eröffnen.";
        zeichne();
        return { ok: false, fehler: fehlerText };
      }
      auswahl = []; fehlerText = "";
      return onlineSenden("reset", {});
    }
    if (art === "naechsteRunde" || art === "weiter") return weiter();
    if (!s) return { ok: false, fehler: "Keine Online-Partie." };
    if (s.status === "invited") return { ok: false, fehler: "Die Runde hat noch nicht begonnen." };
    if (s.zug !== s.sitz) {
      fehlerText = "Du bist gerade nicht am Zug.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    let wire = art;
    let daten = {};
    if (art === "bieten") {
      wire = "bieten";
      if (args[0] !== undefined && args[0] !== null && Number.isFinite(Number(args[0]))) daten.wert = Number(args[0]);
    } else if (art === "halten") { wire = "halten"; }
    else if (art === "passen") { wire = "passen"; }
    else if (art === "vorhandSpielen") { wire = "vorhandSpielen"; }
    else if (art === "skatAufnehmen") { wire = "aufnehmen"; }
    else if (art === "handSpielen") { wire = "hand"; }
    else if (art === "druecken") { wire = "druecken"; daten.karten = (Array.isArray(args[0]) ? args[0] : []).map(String); }
    else if (art === "ansagen") {
      wire = "ansagen";
      const a = args[0] || {};
      daten = {
        spielart: String(a.spielart || "").toLowerCase(),
        schneider: !!a.schneider, schwarz: !!a.schwarz, ouvert: !!a.ouvert
      };
    } else if (art === "karte" || art === "karteSpielen" || art === "spielen") {
      wire = "karte"; daten.karte = String(args[0] || "");
    } else {
      return { ok: false, fehler: "Unbekannte Aktion." };
    }
    const r = onlineSenden(wire, daten);
    if (r.ok) { auswahl = []; fehlerText = ""; zeichne(); }
    return r;
  }

  function handleAktion(art, ...args) {
    if (online) return onlineAktion(art, ...args);
    if (!localState) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "naechsteRunde" || art === "weiter") return weiter();
    if (art === "neuePartie" || art === "reset" || art === "neu") { start({}); return { ok: true }; }
    if (art === "leave" || art === "startseite" || art === "verlassen") { zurStart(); return { ok: true }; }
    if (localState.phase === "runde" || localState.phase === "ende") {
      fehlerText = "Die Runde ist beendet.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    if (localState.zug !== 0) {
      fehlerText = "Du bist gerade nicht am Zug.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    let a;
    if (art === "bieten") a = { art: "bieten", wert: args[0] === undefined || args[0] === null ? undefined : Number(args[0]) };
    else if (art === "halten") a = { art: "halten" };
    else if (art === "passen") a = { art: "passen" };
    else if (art === "vorhandSpielen") a = { art: "vorhandSpielen" };
    else if (art === "skatAufnehmen") a = { art: "skatAufnehmen" };
    else if (art === "handSpielen") a = { art: "handSpielen" };
    else if (art === "druecken") a = { art: "druecken", karten: (Array.isArray(args[0]) ? args[0] : []).map(String) };
    else if (art === "ansagen") a = { art: "ansagen", angabe: args[0] || {} };
    else if (art === "karte" || art === "karteSpielen" || art === "spielen") a = { art: "karte", karte: String(args[0] || "") };
    else { fehlerText = "Unbekannte Aktion."; zeichne(); return { ok: false, fehler: fehlerText }; }
    const r = lokalAusfuehren(a, 0);
    if (r.ok) {
      auswahl = [];
      fehlerText = "";
      if (localState.phase !== "ansage") ansageWahl = null;
    } else {
      fehlerText = r.fehler || "Das ist gerade nicht möglich.";
    }
    zeichne();
    planen();
    return r;
  }

  /* ---------------------------------------------------------------- Bots */
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) return;
    if (!localState || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    const phasen = ["reizen", "vorhandWahl", "skatWahl", "druecken", "ansage", "spiel"];
    if (!phasen.includes(localState.phase)) return;
    const seat = localState.zug;
    if (seat === 0 || !localState.spieler[seat] || !localState.spieler[seat].bot) return;
    const stufe = localState.spieler[seat].stufe;
    const delay = stufe === "leicht" ? 430 : stufe === "schwer" ? 300 : 360;
    timer = setTimeout(botZug, delay);
  }

  function botZug() {
    timer = 0;
    if (online) return;
    if (!localState || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    const seat = localState.zug;
    if (seat === 0 || !localState.spieler[seat] || !localState.spieler[seat].bot) return;
    const sicht = R.sicht(localState, seat);
    if (!sicht || sicht.zug !== seat) { planen(); return; }
    const a = B.aktion(sicht);
    if (!a) { fehlerText = "Der Bot konnte in dieser Lage nicht spielen."; zeichne(); return; }
    const r = lokalAusfuehren(a, seat);
    if (!r.ok) {
      console.warn("Skat-Bot: ungültige Aktion", a, r);
      fehlerText = "Der Bot konnte nicht spielen: " + (r.fehler || "unbekannt");
      zeichne();
      return;
    }
    fehlerText = "";
    zeichne();
    planen();
  }

  /* -------------------------------------------------------------- Dialoge */
  function regelnOeffnen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    el.regelnDialog.hidden = false;
  }
  function regelnSchliessen() {
    el.regelnDialog.hidden = true;
    planen();
  }

  function maybeZeigeErgebnis(s) {
    const e = s.ergebnis;
    if (!e) return;
    if (s.phase !== "runde" && s.phase !== "ende") return;
    const key = String(s.runde) + "|" + s.phase + "|" + (e.abgerechnet || e.spielwert || "x");
    if (ergebnisGezeigt === key) return;
    if (!el.dialog.hidden) return;
    ergebnisGezeigt = key;
    zeigeErgebnis(s, e);
  }

  function wertBox(label, wert, klasse) {
    const d = document.createElement("div");
    if (klasse) d.className = klasse;
    const b = document.createElement("b"); b.textContent = String(wert);
    const s = document.createElement("span"); s.textContent = label;
    d.append(b, s);
    return d;
  }

  function zeigeErgebnis(s, e) {
    if (!e) return;
    if (timer) { clearTimeout(timer); timer = 0; }
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    el.dialogBlatt.innerHTML = "";
    const h2 = document.createElement("h2");
    h2.textContent = e.eingepasst ? "Eingepasst" : (e.spielEnde ? "Partie beendet" : "Runde " + e.runde + " beendet");
    el.dialogBlatt.appendChild(h2);

    const text = document.createElement("p");
    text.className = "ergebnisText";
    text.textContent = e.text || "";
    el.dialogBlatt.appendChild(text);

    if (e.spielEnde && !e.eingepasst) {
      const sieg = document.createElement("p");
      sieg.className = "ergebnisText";
      const namen = (e.gesamtsieger || []).map((i) => nameVon(s, i));
      if (namen.length > 1) sieg.textContent = "Die Partie endet punktgleich: " + namen.join(" und ") + " teilen sich den Sieg.";
      else if (namen.length === 1) sieg.textContent = "Gesamtsieger: " + namen[0] + " mit " + punkteText(e.gesamt[e.gesamtsieger[0]]) + " Punkten.";
      else sieg.textContent = "Die Partie ist beendet.";
      el.dialogBlatt.appendChild(sieg);
    }

    if (!e.eingepasst) {
      const skatZeile = document.createElement("div");
      skatZeile.className = "miniKarten";
      const skat = Array.isArray(e.skat) ? e.skat : [];
      for (const k of skat) skatZeile.appendChild(karteEl(k, { label: "Skat" }));
      if (skat.length) {
        const beschriftung = document.createElement("p");
        beschriftung.className = "ergebnisText";
        beschriftung.style.textAlign = "center";
        beschriftung.style.marginBottom = "0";
        beschriftung.textContent = "Skat: " + skat.map((k) => kartenName(k)).join(", ") +
          (e.skatAugen !== undefined ? " (" + e.skatAugen + " Augen)" : "");
        el.dialogBlatt.appendChild(beschriftung);
        el.dialogBlatt.appendChild(skatZeile);
      }

      const box = document.createElement("div");
      box.className = "ergebnisBox";
      if (e.ramsch) {
        const verlierer = (e.ramschVerlierer || []).map((i) => nameVon(s, i));
        box.appendChild(wertBox("Spielart", "Ramsch (Hausregel)"));
        box.appendChild(wertBox("Verlierer", verlierer.length ? verlierer.join(", ") : "—", "schlecht"));
        box.appendChild(wertBox("Augen (mit Skat)", (e.punkte || []).map((p, i) => nameVon(s, i) + ": " + p).join(" · ")));
        box.appendChild(wertBox("Abrechnung", (e.abrechnung || []).map((p, i) => nameVon(s, i) + ": " + punkteText(p)).join(" · ")));
      } else if (e.spielart === "null") {
        box.appendChild(wertBox("Spielart", e.nullArt || "Null"));
        box.appendChild(wertBox("Reizwert", e.reizwert));
        box.appendChild(wertBox("Spielwert", e.abgerechneterWert + (e.ueberreizt ? " (überreizt)" : "")));
        box.appendChild(wertBox("Ergebnis", e.gewonnen ? "Gewonnen" : "Verloren", e.gewonnen ? "gut" : "schlecht"));
        const d = e.alleinspieler;
        box.appendChild(wertBox("Stiche Alleinspieler", d >= 0 ? (e.stiche[d] + " von 10") : "—"));
      } else if (e.spielart) {
        const d = e.alleinspieler;
        const teile = [R.SPIELART_TEXT[e.spielart] || e.spielart];
        if (e.hand) teile.push("Hand");
        if (e.ouvert) teile.push("Ouvert");
        if (e.schneiderAngesagt) teile.push("Schneider angesagt");
        if (e.schwarzAngesagt) teile.push("Schwarz angesagt");
        box.appendChild(wertBox("Spielart", teile.join(" · ") + " · " + (e.trumpf ? R.trumpfName(e.spielart, e.trumpf) : R.trumpfName(e.spielart, null))));
        box.appendChild(wertBox("Reizwert", e.reizwert));
        box.appendChild(wertBox("Spitzen", e.spitzenText));
        box.appendChild(wertBox("Stufen", e.stufen));
        box.appendChild(wertBox("Spielwert", e.spielwert + (e.ueberreizt ? " (überreizt)" : "") + (e.abgerechneterWert !== e.spielwert ? " → abgerechnet " + e.abgerechneterWert : "")));
        box.appendChild(wertBox("Ergebnis", e.gewonnen ? "Gewonnen" : "Verloren", e.gewonnen ? "gut" : "schlecht"));
        box.appendChild(wertBox("Augen Alleinspieler", e.declarerPunkte + (e.skatAugen !== undefined ? " (Skat " + e.skatAugen + ")" : "")));
        box.appendChild(wertBox("Stiche Alleinspieler", d >= 0 ? (e.stiche[d] + " von 10") : "—"));
        if (e.schneiderErreicht !== undefined) box.appendChild(wertBox("Schneider erreicht", e.schneiderErreicht ? "ja" : "nein"));
        if (e.schwarzErreicht !== undefined) box.appendChild(wertBox("Schwarz erreicht", e.schwarzErreicht ? "ja" : "nein"));
      }
      el.dialogBlatt.appendChild(box);
    }

    if (e.eingepasst) {
      const p = document.createElement("p");
      p.className = "ergebnisText";
      p.textContent = "Es wird neu gegeben. Eingepasste Spiele zählen nicht als gewertete Runde.";
      el.dialogBlatt.appendChild(p);
    }

    const tabelle = document.createElement("table");
    tabelle.className = "punkteTabelle";
    const kopf = document.createElement("tr");
    for (const t of ["Spieler", "Augen", "Stiche", "Runde", "Gesamt"]) {
      const th = document.createElement("th");
      th.textContent = t;
      kopf.appendChild(th);
    }
    tabelle.appendChild(kopf);
    for (let i = 0; i < s.spieler.length; i++) {
      const tr = document.createElement("tr");
      if (i === ich) tr.classList.add("ich");
      if (e.spielEnde && (e.gesamtsieger || []).includes(i)) tr.classList.add("sieger");
      else if (e.sieger === i) tr.classList.add("sieger");
      if (e.ramsch && e.ramschVerlierer && e.ramschVerlierer.includes(i)) tr.classList.add("verlierer");
      else if (!e.ramsch && e.alleinspieler >= 0 && e.abrechnung && e.abrechnung[i] < 0) tr.classList.add("verlierer");
      const name = document.createElement("td");
      name.textContent = nameVon(s, i) + (i === ich ? " (Du)" : "") + (istBot(s, i) ? " · Bot" : "");
      tr.appendChild(name);
      for (const wert of [(e.punkte || [])[i] ?? 0, (e.stiche || [])[i] ?? 0, punkteText((e.abrechnung || [])[i] ?? 0), punkteText((e.gesamt || [])[i] ?? 0)]) {
        const td = document.createElement("td");
        td.className = "zahl";
        td.textContent = String(wert);
        tr.appendChild(td);
      }
      tabelle.appendChild(tr);
    }
    el.dialogBlatt.appendChild(tabelle);

    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const hostId = online ? (s.hostId || "") : "";
    const ichHost = !online || (hostId ? hostId === online.id : true);
    const hauptAktion = () => {
      if (e.eingepasst) return weiter();
      if (e.spielEnde) {
        if (online) return onlineAktion("neuePartie");
        start({});
        return { ok: true };
      }
      return weiter();
    };
    if (ichHost) {
      const haupt = document.createElement("button");
      haupt.type = "button";
      haupt.className = "hauptKnopf";
      haupt.textContent = e.eingepasst ? "Neu geben" : (e.spielEnde ? "Neue Partie" : "Nächste Runde");
      haupt.addEventListener("click", () => {
        const r = hauptAktion();
        if (r && r.ok) el.dialog.hidden = true;
      });
      knoepfe.appendChild(haupt);
    } else {
      const hinweis = document.createElement("span");
      hinweis.className = "hinweis";
      hinweis.textContent = e.spielEnde ? "Der Gastgeber startet eine neue Partie." :
        (e.eingepasst ? "Der Gastgeber gibt neu." : "Der Gastgeber beginnt die nächste Runde.");
      knoepfe.appendChild(hinweis);
      const schliessen = document.createElement("button");
      schliessen.type = "button";
      schliessen.className = "zweitKnopf";
      schliessen.textContent = "Schließen";
      schliessen.addEventListener("click", () => { el.dialog.hidden = true; });
      knoepfe.appendChild(schliessen);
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

  /* --------------------------------------------------- Initialisierung */
  function init() {
    bauVorschau();
    aktualisiereKonfigUI();
    setzeTheme();
    el.wahlStufe.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-stufe]");
      if (!b) return;
      konfig.stufe = b.dataset.stufe;
      aktualisiereKonfigUI();
    });
    el.wahlRunden.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-runden]");
      if (!b) return;
      konfig.runden = Number(b.dataset.runden);
      aktualisiereKonfigUI();
    });
    el.wahlRamsch.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-ramsch]");
      if (!b) return;
      konfig.ramsch = b.dataset.ramsch === "1";
      aktualisiereKonfigUI();
    });
    el.startKnopf.addEventListener("click", () => { if (!online) start({}); });
    el.startRegeln.addEventListener("click", regelnOeffnen);
    el.btnRegeln.addEventListener("click", regelnOeffnen);
    el.btnStart.addEventListener("click", () => {
      if (online) { handleAktion("leave"); return; }
      zurStart();
    });
    el.regelnZu.addEventListener("click", regelnSchliessen);
    el.regelnDialog.addEventListener("click", (ev) => { if (ev.target === el.regelnDialog) regelnSchliessen(); });
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (!el.regelnDialog.hidden) { ev.preventDefault(); regelnSchliessen(); }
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
    const erlaubt = ["stil", "modus", "online", "stufe", "runden", "ramsch", "seed", "geber"];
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
        auswahl = []; fehlerText = ""; ansageWahl = null;
        if (timer) { clearTimeout(timer); timer = 0; }
        zeigeOnlineWarten(null);
      }
      return { ok: true, gestartet: false, modus: "online", stil: config.stil };
    }
    if (config.modus !== undefined && typeof config.modus !== "string") return apiFehler("modus-muss-text-sein", "modus");
    if (config.modus && ["bot", "lokal", "online"].indexOf(config.modus) < 0) return apiFehler("unbekannter-modus", "modus");
    if (online) return { ok: true, gestartet: false, modus: "online", stil: config.stil };
    if (config.stufe !== undefined && !["leicht", "mittel", "schwer"].includes(config.stufe)) return apiFehler("unbekannte-stufe", "stufe");
    if (config.runden !== undefined) {
      const r = Number(config.runden);
      if (!Number.isInteger(r) || r < 1 || r > 36) return apiFehler("ungueltige-runden", "runden");
    }
    if (config.ramsch !== undefined && typeof config.ramsch !== "boolean") return apiFehler("ramsch-muss-wahrheitswert-sein", "ramsch");
    if (config.seed !== undefined && (typeof config.seed !== "number" || !Number.isFinite(config.seed))) return apiFehler("ungueltiger-seed", "seed");
    if (config.geber !== undefined) {
      const g = Number(config.geber);
      if (!Number.isInteger(g) || g < 0 || g > 2) return apiFehler("ungueltiger-geber", "geber");
    }
    const lokal = ["stufe", "runden", "ramsch", "seed", "geber"].some((k) => Object.prototype.hasOwnProperty.call(config, k));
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
      stufen: ["leicht", "mittel", "schwer"], stufe: konfig.stufe,
      runden: [6, 12, 24], rundenZiel: konfig.runden, ramsch: !!konfig.ramsch,
      online: !!online
    };
  }
  function zustandApi() {
    const s = aktuelleSicht();
    const spieler = s && Array.isArray(s.spieler) ? s.spieler : [];
    return {
      laeuft: !!s && s.status === "active" && ["runde", "ende"].indexOf(s.phase) < 0,
      startbildschirm: !s || s.status === "invited",
      pausiert: false, phase: s ? s.phase : "start", modus: online ? "online" : "bot",
      runde: s ? s.runde : 0, rundenZiel: s ? s.rundenZiel : konfig.runden,
      gespielteRunden: s ? s.gespielteRunden : 0,
      ramsch: s ? !!s.ramsch : !!konfig.ramsch,
      spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      hand: s && Array.isArray(s.hand) ? s.hand : [],
      reiz: s ? s.reiz : null, reizwert: s ? s.reizwert : 0,
      spielart: s ? s.spielart : null, trumpf: s ? s.trumpf : null,
      spielwert: s ? s.spielwert : 0,
      stich: s && Array.isArray(s.stich) ? s.stich : [],
      punkte: s && Array.isArray(s.punkte) ? s.punkte : [],
      stiche: s && Array.isArray(s.stiche) ? s.stiche : [],
      online: online ? { aktiv: true, id: online.id, name: online.name } : { aktiv: false },
      onlineStatus: onlineStand ? onlineStand.status : "",
      host: !!(online && s && s.hostId === online.id),
      stil: einstellungenApi().stil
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
      if (online) return onlineVerlassen();
      zurStart();
      return { ok: true };
    }
    if (name === "aufloesen") {
      if (!online) return apiFehler("nicht-online");
      const r = onlineSenden("close", {});
      if (r.ok) { online = null; onlineStand = null; zeigeOnlineWarten(null); }
      return r;
    }
    if (name === "pause") return { ok: false, fehler: "pause-nicht-verfuegbar" };
    if (name === "weiter" || name === "naechsteRunde") return weiter();
    if (name === "neu" || name === "neuePartie" || name === "reset") {
      if (online) return onlineAktion("neuePartie");
      start({});
      return { ok: true };
    }
    if (name === "bieten") return handleAktion("bieten", daten.wert === undefined ? undefined : Number(daten.wert));
    if (name === "halten") return handleAktion("halten");
    if (name === "passen") return handleAktion("passen");
    if (name === "vorhandSpielen" || name === "vorhandspielen") return handleAktion("vorhandSpielen");
    if (name === "aufnehmen" || name === "skatAufnehmen" || name === "skataufnehmen" || name === "skatAufnehmen") return handleAktion("skatAufnehmen");
    if (name === "hand" || name === "handSpielen" || name === "handspielen") return handleAktion("handSpielen");
    if (name === "druecken") return handleAktion("druecken", Array.isArray(daten.karten) ? daten.karten.map(String) : []);
    if (name === "ansagen") {
      return handleAktion("ansagen", {
        spielart: String(daten.spielart || "").toLowerCase(),
        schneider: !!daten.schneider, schwarz: !!daten.schwarz, ouvert: !!daten.ouvert
      });
    }
    if (name === "karte" || name === "spielen" || name === "karteSpielen") return handleAktion("karte", String(daten.karte || daten.id || ""));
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
    botZug: () => { if (online) return; if (timer) { clearTimeout(timer); timer = 0; } botZug(); },
    neuZeichnen: () => { if (aktuelleSicht()) { auswahl = []; fehlerText = ""; zeichne(); planen(); } },
    regelnOeffnen
  });
  window.Skat = api;
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("skat:bereit", { detail: { version: VERSION } })); } catch (e) {}
})();
