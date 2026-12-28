/* Schafkopf – Oberfläche (lokal gegen drei Bots und online über den Connector).
   Regeln und Bot-Entscheidungen kommen ausschließlich aus regeln.js und bot.js. */
(function () {
  "use strict";

  /* Name des Menschen aus dem Connector, Bot-Namen aus der gemeinsamen
     Namensbibliothek (../../bot-namen.js). */
  var MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName)
    ? (TGBotNamen.connectorName("") || "Du") : "Du";
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt || [MENSCH_NAME]);
    return [];
  }
  if (window.Schafkopf) return;
  const R = window.SchafkopfRegeln;
  const B = window.SchafkopfBot;
  const $ = (id) => document.getElementById(id);

  const STUFEN_TEXT = {
    leicht: "Leicht: schätzt das Blatt vorsichtig, bietet nur klare Spiele und spielt solide Karten.",
    mittel: "Mittel: schätzt das Blatt, wählt eine passende Spielart und spielt Stiche, Trümpfe und Partner sinnvoll aus.",
    schwer: "Schwer: bietet genauer, zieht Trümpfe konsequent und zählt Meisterkarten mit."
  };
  const STUFEN_NAME = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const el = {
    app: $("app"), start: $("start"), spiel: $("spiel"),
    kopfInfo: $("kopfInfo"), btnRegeln: $("btnRegeln"), btnStart: $("btnStart"),
    vorschau: $("vorschau"), stufeText: $("stufeText"),
    wahlStufe: $("wahlStufe"), wahlRunden: $("wahlRunden"),
    onlineBereich: $("onlineBereich"), onlineText: $("onlineText"), onlineKnoepfe: $("onlineKnoepfe"),
    startKnopf: $("startKnopf"), startRegeln: $("startRegeln"), fussnote: $("fussnote"),
    gegnerReihe: $("gegnerReihe"), infoLeiste: $("infoLeiste"),
    stichLabel: $("stichLabel"), stichMitte: $("stichMitte"),
    handName: $("handName"), handInfo: $("handInfo"), handRolle: $("handRolle"), handReihe: $("handReihe"),
    aktionsKnoepfe: $("aktionsKnoepfe"), bietenLog: $("bietenLog"), hinweis: $("hinweis"),
    regelnDialog: $("regelnDialog"), regelnZu: $("regelnZu"),
    dialog: $("dialog"), dialogBlatt: $("dialogBlatt")
  };

  let localState = null;
  let konfig = { stufe: "mittel", runden: 12 };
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
    try { window.dispatchEvent(new CustomEvent("schafkopf:aktion", { detail })); }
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
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "SK";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "SK";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "S";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "eichel", wert: 12 },
      { id: "v2", farbe: "herz", wert: 14 },
      { id: "v3", farbe: "gras", wert: 10 }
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
    if (s.spielart === "wenz") return "nur die 4 Unter";
    if (s.spielart === "rufspiel") return "Ober, Unter, Herz";
    const farbe = s.trumpf || "herz";
    return "Ober, Unter, " + R.FARBE_KURZ[farbe] + " " + R.FARBE_TEXT[farbe];
  }

  /* ------------------------------------------------------ Konfiguration */
  function uebernehmeKonfig(opts) {
    if (!opts) return;
    if (["leicht", "mittel", "schwer"].includes(opts.stufe)) konfig.stufe = opts.stufe;
    const r = Number(opts.runden);
    if (Number.isInteger(r) && r >= 1 && r <= 36) konfig.runden = r;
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
    if (el.stufeText) el.stufeText.textContent = STUFEN_TEXT[konfig.stufe] || "";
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
      p.textContent = "Im Connector einen Schafkopf-Tisch eröffnen oder beitreten. Sobald vier Plätze belegt sind, startet der Gastgeber die Runde.";
      el.onlineText.appendChild(p);
      return;
    }
    const sitze = Array.isArray(g.seats) ? g.seats : [];
    const hostId = g.hostId || (g.host ? g.host.id : "");
    const ichHost = !!hostId && hostId === online.id;
    const kopf = document.createElement("div");
    kopf.textContent = "Online-Tisch · " + sitze.length + " von 4 Plätzen belegt";
    el.onlineText.appendChild(kopf);
    const liste = document.createElement("div");
    liste.className = "sitzListe";
    for (let i = 0; i < 4; i++) {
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
      if (sitze.length === 4) {
        el.onlineKnoepfe.appendChild(knopf("Runde starten", () => {
          onlineSenden("start", {});
        }, "haupt kleinKnopf"));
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

  /* ------------------------------------------------------ Spiel starten */
  function starteLokal(opts) {
    opts = opts || {};
    if (online) return false;
    if (timer) { clearTimeout(timer); timer = 0; }
    uebernehmeKonfig(opts);
    const spielOpts = {
      seed: opts.seed !== undefined ? opts.seed : Math.floor(Math.random() * 2147483647),
      namen: [MENSCH_NAME].concat(botNamenZiehen(3, [MENSCH_NAME])),
      bots: [false, true, true, true],
      stufen: [konfig.stufe, konfig.stufe, konfig.stufe, konfig.stufe],
      runden: konfig.runden
    };
    if (opts.geber !== undefined) spielOpts.geber = Number(opts.geber);
    localState = R.neuesSpiel(spielOpts);
    if (window.Kartensound) Kartensound.mischen();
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
      el.fussnote.textContent = "Online im Connector · 4 Plätze · Regeln wie lokal";
      zeichneOnlineBereich(onlineStand);
    } else {
      el.kopfInfo.textContent = "Vier Spieler · 32 Karten · 120 Augen";
      el.fussnote.textContent = "Lokal am Gerät · du gegen drei Bots · Regeln jederzeit über „? Regeln“";
      zeichneOnlineBereich(null);
    }
  }

  function zeigeOnlineWarten(g) {
    if (timer) { clearTimeout(timer); timer = 0; }
    localState = null;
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
      ? "Online · " + (Array.isArray(g.seats) ? g.seats.length : 0) + " von 4 Plätzen"
      : "Online · warte auf den Tisch …";
    el.fussnote.textContent = "Online im Connector · 4 Plätze · Regeln wie lokal";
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
    if (game.phase !== "runde" && game.phase !== "ende" && !el.dialog.hidden) el.dialog.hidden = true;
    fehlerText = "";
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
      fehlerText = "";
      const r = onlineSenden("naechsterunde", {});
      if (r.ok) el.dialog.hidden = true;
      return r;
    }
    if (!localState || localState.phase !== "runde") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    if (timer) { clearTimeout(timer); timer = 0; }
    const r = R.naechsteRunde(localState);
    if (!r.ok) return r;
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
    const zusatz = s.phase === "ende" ? " · Partie beendet" : (s.phase === "runde" ? " · Runde beendet" : "");
    el.kopfInfo.textContent = (online ? "Online" : "Lokal") + " · Runde " + s.runde + zusatz +
      (s.spielart ? " · " + R.SPIELART_TEXT[s.spielart] : (s.eingepasst ? " · eingepasst" : ""));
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
    const bieten = s.bieten
      ? [s.bieten.zug, s.bieten.index,
          (s.bieten.gebote || []).length, (s.bieten.log || []).length].join("/")
      : "-";
    return [s.phase || "", s.runde || 0, s.zug, s.geber, s.vorhand,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      stich.map(function (x) { return x.sitz + ":" + (x.karte && x.karte.id || ""); }).join(","),
      s.stichNr || 0, (s.gespielt || []).length, s.spielart || "",
      s.declarer === undefined ? "-" : s.declarer, s.rufFarbe || "",
      s.eingepasst ? 1 : 0, bieten].join("|");
  }

  function rollenBadge(s, i, ich) {
    if (s.phase === "bieten" || s.phase === "sauWahl") {
      if (s.phase === "sauWahl" && i === s.declarer) return { text: "Rufer", cls: "rufer" };
      if (i === s.vorhand) return { text: "Vorhand", cls: "" };
      return { text: "Spieler", cls: "gegner" };
    }
    if (s.spielart) {
      if (s.spielart === "rufspiel") {
        if (i === s.declarer) return { text: "Rufer", cls: "rufer" };
        if (i === ich) return s.eigeneRolle === "spieler" ? { text: "Partner", cls: "partner" } : { text: "Gegner", cls: "gegner" };
        if (s.rufPartner === i) return { text: "Partner", cls: "partner" };
        return { text: "Gegner", cls: "gegner" };
      }
      if (i === s.declarer) return { text: s.tout ? "Tout" : "Soloist", cls: "rufer" };
      return { text: "Gegner", cls: "gegner" };
    }
    return { text: "Spieler", cls: "" };
  }

  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    const reihe = [];
    for (let d = 1; d < 4; d++) reihe.push((ich + d) % 4);
    for (const i of reihe) {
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
      const rolle = rollenBadge(s, i, ich);
      const badge = document.createElement("span"); badge.className = "gBadge" + (rolle.cls ? " " + rolle.cls : "");
      badge.textContent = rolle.text;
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
      const anzahl = Math.min(8, p.handAnzahl || 0);
      for (let k = 0; k < anzahl; k++) ruck.appendChild(document.createElement("i"));
      box.append(info, ruck);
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
    let art = "—";
    if (s.spielart) art = s.spielartName || R.spielartName(s.spielart, s.trumpf);
    else if (s.phase === "bieten") art = "wird geboten";
    else if (s.phase === "sauWahl") art = "Rufspiel";
    else if (s.eingepasst) art = "eingepasst";
    el.infoLeiste.appendChild(chip("Spielart", art));
    el.infoLeiste.appendChild(chip("Trumpf", s.spielart ? trumpfKurz(s) : "—", "trumpf"));
    if (s.declarer !== null && s.declarer !== undefined) {
      let rufer = nameVon(s, s.declarer) + (s.declarer === ich ? " (Du)" : "");
      if (s.spielart === "rufspiel" && s.rufPartner !== null && s.rufPartner !== undefined) {
        rufer += " + " + nameVon(s, s.rufPartner) + (s.rufPartner === ich ? " (Du)" : "");
      }
      el.infoLeiste.appendChild(chip("Rufer", rufer));
    }
    if (s.spielart === "rufspiel" && s.rufFarbe) {
      el.infoLeiste.appendChild(chip("Rufsau", R.FARBE_KURZ[s.rufFarbe] + " " + R.FARBE_TEXT[s.rufFarbe] + "-Sau"));
    }
    el.infoLeiste.appendChild(chip("Stich", s.phase === "spiel" ? s.stichNr + " / 8" : "—"));
  }

  function zeichneStich(s, ich) {
    el.stichMitte.innerHTML = "";
    let karten = [];
    let gewinner = -1;
    let labelText = "";
    if (s.stich && s.stich.length) {
      karten = s.stich;
      if (s.spielart) gewinner = R.stichGewinner(s.stich, s.spielart, s.trumpf);
      labelText = "Stich " + s.stichNr + " von 8 – " + nameVon(s, s.stich[0].sitz) + " hat angespielt";
      if (gewinner >= 0) labelText += " · vorn: " + nameVon(s, gewinner);
    } else if (s.letzterStich && (s.phase === "spiel" || s.phase === "runde" || s.phase === "ende")) {
      karten = s.letzterStich.karten;
      gewinner = s.letzterStich.gewinner;
      labelText = "Letzter Stich " + s.letzterStich.nr + ": " + nameVon(s, gewinner) + " gewinnt " +
        s.letzterStich.punkte + " Augen";
    } else if (s.phase === "spiel") {
      labelText = nameVon(s, s.zug) + " spielt aus";
    } else if (s.phase === "bieten") {
      labelText = "Bieten läuft";
    } else if (s.phase === "sauWahl") {
      labelText = nameVon(s, s.declarer) + " ruft eine Sau";
    } else if (s.phase === "runde" || s.phase === "ende") {
      labelText = "Runde beendet";
    }
    el.stichLabel.innerHTML = "";
    const lb = document.createElement("b");
    lb.textContent = labelText;
    el.stichLabel.appendChild(lb);
    if (!karten.length) {
      const leer = document.createElement("div");
      leer.className = "stichLeer";
      leer.textContent = s.phase === "spiel" ? "Noch keine Karte im Stich." :
        s.phase === "bieten" ? "Vorhand beginnt das Bieten." :
        s.phase === "sauWahl" ? "Der Declarer wählt die gerufene Sau." :
        (s.phase === "runde" || s.phase === "ende") ? "Das Ergebnis steht fest." : "";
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

  function rollenText(s, ich) {
    const teile = [];
    const rolle = rollenBadge(s, ich, ich);
    if (rolle.text) teile.push(rolle.text);
    if (s.geber === ich) teile.push("Geber");
    return teile.join(" · ");
  }

  function zeichneHand(s, ich) {
    const p = s.spieler[ich] || { name: "Du", gesamt: 0, punkte: 0, stiche: 0 };
    el.handName.textContent = online ? (online.name || p.name) : p.name;
    el.handInfo.textContent = punkteText(p.gesamt) + " gesamt · " + (s.punkte[ich] || 0) + " Augen · " + (s.stiche[ich] || 0) + " Stiche";
    el.handRolle.textContent = rollenText(s, ich);
    el.handReihe.innerHTML = "";
    const hand = (s.hand || []).slice();
    const sortiert = s.spielart ? R.handSortieren(hand, s.spielart, s.trumpf) : hand.sort(R.kartenSort);
    const meinSpielzug = s.phase === "spiel" && s.zug === ich;
    const erlaubt = Array.isArray(s.erlaubt) ? s.erlaubt : [];
    for (const k of sortiert) {
      const darfSpielen = meinSpielzug && erlaubt.includes(k.id);
      const b = karteEl(k, { tag: "button", label: darfSpielen ? "erlaubt" : (meinSpielzug ? "nicht erlaubt" : "") });
      let klasse = darfSpielen ? " waehlbar" : " nichtwaehlbar";
      if (meinSpielzug && !darfSpielen) klasse += " verboten";
      b.className += klasse;
      b.disabled = !darfSpielen;
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.handReihe.appendChild(b);
    }
  }

  function renderBietenLog(s) {
    if (!s.bieten || (s.phase !== "bieten" && s.phase !== "sauWahl")) {
      el.bietenLog.hidden = true;
      el.bietenLog.innerHTML = "";
      return;
    }
    el.bietenLog.hidden = false;
    el.bietenLog.innerHTML = "";
    const log = Array.isArray(s.bieten.log) ? s.bieten.log : [];
    for (const zeile of log) {
      const d = document.createElement("div");
      d.textContent = zeile;
      el.bietenLog.appendChild(d);
    }
    if (s.phase === "bieten") {
      const d = document.createElement("div");
      d.className = "erg";
      if (s.bieten.bisher) {
        d.textContent = "Höchstes Gebot: " + R.beschreibeGebot(s.bieten.bisher.art, s.bieten.bisher.trumpf) +
          " von " + nameVon(s, s.bieten.bisher.sitz) + ".";
      } else {
        d.textContent = "Noch kein Gebot – Vorhand beginnt.";
      }
      el.bietenLog.appendChild(d);
    }
    el.bietenLog.scrollTop = el.bietenLog.scrollHeight;
  }

  function setzeHinweis(text, fehler) {
    el.hinweis.textContent = text || "";
    el.hinweis.className = fehler ? "fehler" : "";
  }

  function zeichneBieten(s) {
    const hand = s.hand || [];
    const bisher = s.bieten && s.bieten.bisher ? s.bieten.bisher : null;
    const maxRang = bisher ? R.SPIEL_RANG[bisher.art] : 0;
    const opts = R.rufOptionen(hand);
    const canRuf = maxRang < 1 && opts.length > 0;
    const canWenz = maxRang < 2;
    const canSolo = maxRang < 3;
    const canTout = maxRang < 4;
    let text = bisher
      ? "Höchstes Gebot: " + nameVon(s, bisher.sitz) + " – " + R.beschreibeGebot(bisher.art, bisher.trumpf) + ". "
      : "Noch kein Gebot. ";
    text += maxRang >= 4 ? "Ein höheres Spiel gibt es nicht – nur weiter ist möglich." : "Du bist am Bieten: Sag weiter oder nenne ein höheres Spiel.";
    setzeHinweis(text, false);

    const reihe = document.createElement("div");
    reihe.className = "bietReihe";
    reihe.appendChild(knopf("Weiter", () => handleAktion("weiterSagen"), "gefahr", false, "Weiter sagen (nicht bieten)"));
    reihe.appendChild(knopf("Rufspiel", () => handleAktion("bieten", "rufspiel", null), "haupt", !canRuf,
      !canRuf ? (maxRang >= 1 ? "Nur ein höheres Spiel ist möglich." : "Keine rufbare Sau auf der Hand.") : "Rufspiel mit gerufener Sau"));
    reihe.appendChild(knopf("Wenz", () => handleAktion("bieten", "wenz", null), "", !canWenz,
      maxRang >= 2 ? "Nur ein höheres Spiel ist möglich." : "Wenz: nur die vier Unter sind Trumpf"));
    el.aktionsKnoepfe.appendChild(reihe);

    if (canSolo || canTout) {
      const block = document.createElement("div");
      block.className = "bietBlock";
      const titel = document.createElement("div");
      titel.className = "bietTitel";
      titel.textContent = maxRang >= 2
        ? "Höheres Spiel ansagen (Farbsolo oder Tout):"
        : "Farbsolo oder Tout ansagen:";
      block.appendChild(titel);
      for (const variante of [
        { art: "solo", label: "Farbsolo", erlaubt: canSolo, hinweis: "Farbsolo: Ober, Unter und die gewählte Farbe sind Trumpf." },
        { art: "tout", label: "Tout", erlaubt: canTout, hinweis: "Tout: Farbsolo, alle acht Stiche müssen gewonnen werden." }
      ]) {
        const zeile = document.createElement("div");
        zeile.className = "bietReihe";
        const lab = document.createElement("span");
        lab.className = "bietLabel";
        lab.textContent = variante.label;
        zeile.appendChild(lab);
        for (const f of R.FARBEN) {
          const hat = hand.some((k) => k.farbe === f);
          const titelText = !variante.erlaubt ? "Nur ein höheres Spiel ist möglich." :
            (!hat ? "Keine Karte dieser Farbe auf der Hand." : R.SPIELART_TEXT[variante.art] + " " + R.FARBE_TEXT[f] + ": " + variante.hinweis);
          const b = knopf(R.FARBE_KURZ[f] + " " + R.FARBE_TEXT[f], () => handleAktion("bieten", variante.art, f),
            "kleinKnopf farbe", !variante.erlaubt || !hat, titelText);
          zeile.appendChild(b);
        }
        block.appendChild(zeile);
      }
      el.aktionsKnoepfe.appendChild(block);
    }
  }

  function zeichneSauWahl(s) {
    const opt = R.rufOptionen(s.hand || []);
    setzeHinweis("Rufspiel: Wähle die Sau, die dein Partner halten soll.", false);
    if (!opt.length) {
      setzeHinweis("Keine rufbare Sau auf der Hand.", true);
      return;
    }
    const reihe = document.createElement("div");
    reihe.className = "bietReihe";
    for (const f of opt) {
      reihe.appendChild(knopf(R.FARBE_KURZ[f] + " " + R.FARBE_TEXT[f] + "-Sau rufen", () => handleAktion("sauWaehlen", f), "haupt", false,
        "Der Besitzer dieser Sau wird dein Partner."));
    }
    el.aktionsKnoepfe.appendChild(reihe);
  }

  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    renderBietenLog(s);
    const istMeinZug = s.zug === ich;
    if (s.phase === "runde" || s.phase === "ende") {
      setzeHinweis(s.phase === "ende" ? "Die Partie ist beendet – das Ergebnis steht in der Übersicht." : "Die Runde ist beendet – das Ergebnis steht in der Übersicht.", false);
      if (!el.dialog.hidden) return;
      el.aktionsKnoepfe.appendChild(knopf("Ergebnis anzeigen", () => {
        if (s.ergebnis) zeigeErgebnis(s, s.ergebnis);
      }, "kleinKnopf"));
      if (online && s.hostId && online && s.hostId !== online.id) setzeHinweis("Warte auf den Gastgeber.", false);
      return;
    }
    if (s.phase === "bieten") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " ist am Bieten …", false); return; }
      zeichneBieten(s);
      return;
    }
    if (s.phase === "sauWahl") {
      if (!istMeinZug) { setzeHinweis(nameVon(s, s.zug) + " ruft eine Sau …", false); return; }
      zeichneSauWahl(s);
      return;
    }
    if (s.phase === "spiel") {
      if (istMeinZug) {
        let zusatz;
        if (s.eigeneRolle === "spieler") {
          if (s.spielart === "tout") zusatz = "Tout – du musst alle acht Stiche gewinnen.";
          else if (s.spielart === "rufspiel") zusatz = s.declarer === ich ? "Du bist Rufer." : "Du bist Partner des Rufers.";
          else zusatz = "Du spielst " + (s.spielartName || "Farbsolo") + ".";
        } else zusatz = "Spiele eine erlaubte Karte.";
        setzeHinweis("Du bist am Zug. " + zusatz, false);
      } else {
        setzeHinweis(nameVon(s, s.zug) + " ist am Zug …", false);
      }
      return;
    }
    setzeHinweis("", false);
  }

  /* ---------------------------------------------------------- Kartenklick */
  function karteGeklickt(id) {
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    if (s.phase === "spiel" && s.zug === ich) handleAktion("karte", id);
  }

  /* -------------------------------------------------------------- Aktionen */
  function lokalAusfuehren(a, seat) {
    if (!localState) return { ok: false, fehler: "Keine Partie gestartet." };
    if (seat === undefined) seat = localState.zug;
    switch (a.art) {
      case "bieten": return R.bieten(localState, seat, a.spielart, a.trumpf);
      case "weiter": return R.weiter(localState, seat);
      case "sauWaehlen": return R.sauWaehlen(localState, seat, a.farbe);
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
      fehlerText = "";
      return onlineSenden("reset", {});
    }
    if (art === "naechsteRunde" || art === "weiterRunde") return weiter();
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
      daten.spielart = String(args[0] || "").toLowerCase();
      daten.trumpf = args[1] === undefined || args[1] === null ? "" : String(args[1]).toLowerCase();
    } else if (art === "weiterSagen" || art === "weiter" || art === "passen") {
      wire = art === "passen" ? "passen" : "weiter";
    } else if (art === "sauWaehlen" || art === "sauwaehlen" || art === "sau") {
      wire = "sauwaehlen";
      daten.farbe = String(args[0] || "").toLowerCase();
    } else if (art === "karte" || art === "karteSpielen" || art === "spielen") {
      wire = "karte";
      daten.karte = String(args[0] || "");
    } else {
      return { ok: false, fehler: "Unbekannte Aktion." };
    }
    const r = onlineSenden(wire, daten);
    if (r.ok) { fehlerText = ""; zeichne(); }
    return r;
  }

  function handleAktion(art, ...args) {
    if (online) return onlineAktion(art, ...args);
    if (!localState) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "naechsteRunde" || art === "weiterRunde") return weiter();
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
    if (art === "bieten") {
      a = {
        art: "bieten", spielart: String(args[0] || "").toLowerCase(),
        trumpf: args[1] === undefined || args[1] === null ? null : String(args[1]).toLowerCase()
      };
    } else if (art === "weiterSagen" || art === "passen" || art === "weiter") a = { art: "weiter" };
    else if (art === "sauWaehlen" || art === "sauwaehlen" || art === "sau") a = { art: "sauWaehlen", farbe: String(args[0] || "").toLowerCase() };
    else if (art === "karte" || art === "karteSpielen" || art === "spielen") a = { art: "karte", karte: String(args[0] || "") };
    else { fehlerText = "Unbekannte Aktion."; zeichne(); return { ok: false, fehler: fehlerText }; }
    const r = lokalAusfuehren(a, 0);
    if (r.ok) fehlerText = "";
    else fehlerText = r.fehler || "Das ist gerade nicht möglich.";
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
    const phasen = ["bieten", "sauWahl", "spiel"];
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
      console.warn("Schafkopf-Bot: ungültige Aktion", a, r);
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
    const key = String(s.runde) + "|" + s.gespielteRunden + "|" + s.geber + "|" + s.phase + "|" +
      (e.eingepasst ? "ein" : (e.tarif + ":" + (e.text || "")));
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
      const box = document.createElement("div");
      box.className = "ergebnisBox";
      if (e.istRufspiel) {
        box.appendChild(wertBox("Spielart", "Rufspiel mit der " + R.FARBE_TEXT[e.rufFarbe] + "-Sau"));
        box.appendChild(wertBox("Trumpf", e.trumpfAnzeige || "Ober, Unter und Herz"));
        box.appendChild(wertBox("Rufer", nameVon(s, e.declarer) + (e.declarer === ich ? " (Du)" : "")));
        if (e.partner !== null && e.partner !== undefined) {
          box.appendChild(wertBox("Partner", nameVon(s, e.partner) + (e.partner === ich ? " (Du)" : "")));
        }
        box.appendChild(wertBox("Augen Spieler : Gegner", e.spielerPunkte + " : " + e.gegnerPunkte));
      } else {
        box.appendChild(wertBox("Spielart", R.spielartName(e.spielart, e.trumpf)));
        box.appendChild(wertBox("Trumpf", e.trumpfAnzeige || ""));
        box.appendChild(wertBox(e.spielart === "tout" ? "Tout-Spieler" : "Soloist", nameVon(s, e.declarer) + (e.declarer === ich ? " (Du)" : "")));
        if (e.spielart === "tout") box.appendChild(wertBox("Stiche Spieler : Gegner", e.spielerStiche + " : " + e.gegnerStiche));
        else box.appendChild(wertBox("Augen Spieler : Gegner", e.spielerPunkte + " : " + e.gegnerPunkte));
      }
      const meinPlus = Array.isArray(e.abrechnung) && (e.abrechnung[ich] || 0) > 0;
      box.appendChild(wertBox("Ergebnis", e.gewonnen ? "Declarer-Partei gewinnt" : "Gegnerschaft gewinnt", meinPlus ? "gut" : "schlecht"));
      box.appendChild(wertBox("Schneider", e.schneider ? "ja" : "nein"));
      box.appendChild(wertBox("Schwarz", e.schwarz ? "ja" : "nein"));
      box.appendChild(wertBox("Laufende", e.laufende || 0));
      box.appendChild(wertBox("Grundwert", e.grundwert));
      box.appendChild(wertBox("Tarif", e.tarif));
      el.dialogBlatt.appendChild(box);
    }

    if (e.eingepasst) {
      const p = document.createElement("p");
      p.className = "ergebnisText";
      p.textContent = "Es wird neu gegeben. Eingepasste Runden zählen nicht als gewertete Runde.";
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
      if (e.spielEnde && !e.eingepasst && (e.gesamtsieger || []).includes(i)) tr.classList.add("sieger");
      if (!e.eingepasst && e.abrechnung && (e.abrechnung[i] || 0) > 0) tr.classList.add("sieger");
      if (!e.eingepasst && e.abrechnung && (e.abrechnung[i] || 0) < 0) tr.classList.add("verlierer");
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
    const erlaubt = ["stil", "modus", "online", "stufe", "runden", "seed", "geber"];
    for (const key of Object.keys(config)) if (!erlaubt.includes(key)) return apiFehler("unbekanntes-feld", key);
    if (config.stil !== undefined && typeof config.stil !== "string") return apiFehler("stil-muss-text-sein", "stil");
    if (Object.prototype.hasOwnProperty.call(config, "online")) {
      const o = config.online;
      if (!o || typeof o !== "object" || Array.isArray(o)) return apiFehler("online-muss-objekt-sein", "online");
      for (const key of Object.keys(o)) if (key !== "id" && key !== "name" && key !== "marke") return apiFehler("unbekanntes-feld", "online." + key);
      if (typeof o.id !== "string" || !o.id) return apiFehler("online-id-fehlt", "online.id");
      if (o.name !== undefined && typeof o.name !== "string") return apiFehler("name-muss-text-sein", "online.name");
      const neu = !online || online.id !== o.id;
      if (neu) {
        online = { id: o.id, name: o.name || "Spieler" };
        onlineStand = null;
        fehlerText = "";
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
    if (config.seed !== undefined && (typeof config.seed !== "number" || !Number.isFinite(config.seed))) return apiFehler("ungueltiger-seed", "seed");
    if (config.geber !== undefined) {
      const g = Number(config.geber);
      if (!Number.isInteger(g) || g < 0 || g > 3) return apiFehler("ungueltiger-geber", "geber");
    }
    const lokal = ["stufe", "runden", "seed", "geber"].some((key) => Object.prototype.hasOwnProperty.call(config, key));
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
      runden: [6, 12, 24], rundenZiel: konfig.runden,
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
      eingepasst: s ? !!s.eingepasst : false,
      spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      hand: s && Array.isArray(s.hand) ? s.hand : [],
      erlaubt: s && Array.isArray(s.erlaubt) ? s.erlaubt : [],
      bieten: s ? s.bieten : null,
      spielart: s ? s.spielart : null, trumpf: s ? s.trumpf : null,
      spielartName: s ? s.spielartName : "", trumpfAnzeige: s ? s.trumpfAnzeige : "",
      declarer: s ? s.declarer : null,
      rufFarbe: s ? s.rufFarbe : null,
      rufPartner: s ? s.rufPartner : null,
      rufPartnerBekannt: s ? !!s.rufPartnerBekannt : false,
      eigeneRolle: s ? s.eigeneRolle : null,
      teamBekannt: s && Array.isArray(s.teamBekannt) ? s.teamBekannt : [],
      stich: s && Array.isArray(s.stich) ? s.stich : [],
      letzterStich: s ? s.letzterStich : null,
      stichNr: s ? s.stichNr : 0,
      punkte: s && Array.isArray(s.punkte) ? s.punkte : [],
      stiche: s && Array.isArray(s.stiche) ? s.stiche : [],
      ergebnis: s ? s.ergebnis : null,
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
    if (name === "bieten") {
      return handleAktion("bieten",
        daten.spielart !== undefined ? daten.spielart : daten.art,
        daten.trumpf === undefined ? null : daten.trumpf);
    }
    if (name === "weiterSagen" || name === "passen" || name === "sagenWeiter") return handleAktion("weiterSagen");
    if (name === "sauWaehlen" || name === "sauwaehlen" || name === "sau") {
      return handleAktion("sauWaehlen", daten.farbe !== undefined ? daten.farbe : daten.sau);
    }
    if (name === "karte" || name === "spielen" || name === "karteSpielen") {
      return handleAktion("karte", String(daten.karte || daten.id || ""));
    }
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
    neuZeichnen: () => { if (aktuelleSicht()) { fehlerText = ""; zeichne(); planen(); } },
    regelnOeffnen
  });
  window.Schafkopf = api;
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("schafkopf:bereit", { detail: { version: VERSION } })); } catch (e) {}
})();
