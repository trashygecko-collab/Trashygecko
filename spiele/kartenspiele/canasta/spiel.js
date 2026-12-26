/* Canasta – Bedienung und Oberfläche.
   Regeln liegen vollständig in regeln.js, Bots in bot.js. Hier nur Anzeige,
   Eingabe, Bot-Takt und Dialoge. Die Gestaltung kommt aus canasta.css und folgt
   html[data-stil] (TGStil aus ../../stil.js); eine eigene Stilwahl gibt es nicht. */
(() => {
  "use strict";
  const R = window.CanastaRegeln;
  const B = window.CanastaBot;
  const $ = (id) => document.getElementById(id);
  const STUFEN_TEXT = {
    leicht: "Leicht: legt nur klare Sätze aus drei natürlichen Karten aus, nimmt die Ablage nicht und wirft hohe, unpassende Karten ab.",
    mittel: "Mittel: plant die Eröffnung, nimmt die Ablage wenn erlaubt und legt passende Karten an.",
    schwer: "Schwer: nutzt Wild für kleine Figuren und lässt Canastas liegen, statt sie mit Wild zu blockieren."
  };
  const STUFEN_NAME = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
  const el = {
    app: $("app"), start: $("start"), spiel: $("spiel"),
    kopfInfo: $("kopfInfo"), btnRegeln: $("btnRegeln"), btnStart: $("btnStart"),
    vorschau: $("vorschau"), stufeText: $("stufeText"),
    wahlStufe: $("wahlStufe"), wahlZiel: $("wahlZiel"),
    onlineBereich: $("onlineBereich"), onlineText: $("onlineText"), onlineKnoepfe: $("onlineKnoepfe"),
    startKnopf: $("startKnopf"), startRegeln: $("startRegeln"),
    gegnerReihe: $("gegnerReihe"), tischBereich: $("tischBereich"), tischMitte: $("tischMitte"),
    ziehStapel: $("ziehStapel"), ablageStapel: $("ablageStapel"),
    stapelZahl: $("stapelZahl"), ablageZahl: $("ablageZahl"),
    tischFiguren: $("tischFiguren"), entwurfBereich: $("entwurfBereich"),
    handName: $("handName"), handInfo: $("handInfo"), handReihe: $("handReihe"),
    aktionsKnoepfe: $("aktionsKnoepfe"), hinweis: $("hinweis"),
    regelnDialog: $("regelnDialog"), regelnZu: $("regelnZu"),
    dialog: $("dialog"), dialogBlatt: $("dialogBlatt"), fussnote: $("fussnote")
  };

  let state = null;
  let konfig = { stufe: "mittel", ziel: 5000 };
  let auswahl = [];
  let fehlerText = "";
  let botNotiz = "";
  let timer = 0;
  let ergebnisGezeigt = "";
  let ansicht = "start";
  let online = null;       // { id, name } im Online-Modus
  let onlineStand = null;  // Sicht vom Server (R.sicht(state, sitz))
  let apiBereit = false;

  /* ---------------------------------------------------------- Hilfen */
  function kartenName(k) {
    if (!k) return "";
    if (R.istJoker(k)) return "Joker";
    return R.WERT_TEXT[k.wert] + " " + R.FARBE_TEXT[k.farbe];
  }
  function kartenKurz(k) {
    if (R.istJoker(k)) return "★";
    return R.WERT_TEXT[k.wert] + R.FARBE_KURZ[k.farbe];
  }
  function punkteText(n) {
    return n > 0 ? "+" + n : String(n);
  }
  function teamName(t) { return t === 0 ? "Team A" : "Team B"; }
  function teamMitglieder(s, t) {
    return (s.spieler || []).filter((p) => p.team === t).map((p) => p.name).join(" & ");
  }
  function teamBeschriftung(s, t) {
    const namen = teamMitglieder(s, t);
    return teamName(t) + (namen ? " (" + namen + ")" : "");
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
    try { window.dispatchEvent(new CustomEvent("canasta:aktion", { detail })); }
    catch (e) { return { ok: false, fehler: "Aktion konnte nicht gesendet werden." }; }
    return { ok: true, gesendet: true };
  }
  function karteEl(k, opts) {
    opts = opts || {};
    const tag = opts.tag || "div";
    const box = document.createElement(tag);
    if (tag === "button") box.type = "button";
    const joker = R.istJoker(k);
    box.className = "karte" + (joker ? " joker" : "") + (opts.extra ? " " + opts.extra : "");
    if (k.id) box.dataset.id = k.id;
    if (!joker) box.dataset.farbe = k.farbe;
    box.dataset.wert = String(k.wert);
    box.setAttribute("aria-label", kartenName(k) + (opts.label ? ", " + opts.label : ""));
    for (const pos of ["oben", "unten"]) {
      const e = document.createElement("span");
      e.className = "k-ecke " + pos;
      const b = document.createElement("b");
      const s = document.createElement("span");
      if (joker) {
        b.textContent = "★";
        s.textContent = "JOKER";
        s.className = "jokerWort";
      } else {
        b.textContent = R.WERT_TEXT[k.wert];
        s.textContent = R.FARBE_KURZ[k.farbe];
      }
      e.append(b, s);
      box.appendChild(e);
    }
    const mitte = document.createElement("span");
    mitte.className = "k-mitte";
    const mb = document.createElement("b");
    const ms = document.createElement("span");
    if (joker) { mb.textContent = "JOKER"; ms.textContent = "★"; }
    else { mb.textContent = R.WERT_TEXT[k.wert]; ms.textContent = R.FARBE_KURZ[k.farbe]; }
    mitte.append(mb, ms);
    box.appendChild(mitte);
    return box;
  }
  function rueckenEl() {
    const box = document.createElement("div");
    box.className = "karte ruecken";
    box.setAttribute("aria-hidden", "true");
    const a = document.createElement("span"); a.className = "r-klein"; a.textContent = "CANASTA";
    const b = document.createElement("span"); b.className = "r-klein unten"; b.textContent = "CANASTA";
    const c = document.createElement("span"); c.className = "r-logo"; c.textContent = "C";
    box.append(a, c, b);
    return box;
  }
  function bauVorschau() {
    el.vorschau.innerHTML = "";
    const karten = [
      { id: "v1", farbe: "herz", wert: 7 },
      { id: "v2", farbe: "joker", wert: 0 },
      { id: "v3", farbe: "herz", wert: 7 }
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
    const spielOpts = { stufe: konfig.stufe, ziel: konfig.ziel };
    if (opts.seed !== undefined) spielOpts.seed = opts.seed;
    if (opts.startspieler !== undefined) spielOpts.startspieler = opts.startspieler;
    state = R.neuesSpiel(spielOpts);
    auswahl = [];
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
    auswahl = [];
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
    el.kopfInfo.textContent = "Partnerspiel mit 108 Karten";
    if (el.fussnote) el.fussnote.textContent = "Lokal am Gerät · Team A: du und Ben · Team B: Mia und Lea · Regeln jederzeit über „? Regeln“";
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
      auswahl = []; fehlerText = "";
      return onlineSenden("naechsteRunde", {});
    }
    if (!state || state.phase !== "runde") return { ok: false, fehler: "Die nächste Runde ist jetzt nicht möglich." };
    if (timer) { clearTimeout(timer); timer = 0; }
    const r = R.naechsteRunde(state);
    if (!r.ok) return r;
    auswahl = [];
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
        : "Im Connector einen Canasta-Tisch eröffnen oder beitreten. Sobald vier Plätze belegt sind, startet der Gastgeber die Runde.";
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

  function lobbyKnopf(text, fn, haupt) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (haupt ? " haupt" : "");
    b.textContent = text;
    b.addEventListener("click", fn);
    return b;
  }

  function zeigeOnlineWarten(g) {
    if (timer) { clearTimeout(timer); timer = 0; }
    state = null;
    auswahl = [];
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
      if (el.stufeText) el.stufeText.textContent = "Im Connector startet der Gastgeber die Runde.";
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
    const hand = Array.isArray(game.hand) ? game.hand : [];
    auswahl = auswahl.filter((id) => hand.some((k) => k.id === id));
    const meinZug = game.zug === game.sitz && (game.phase === "ziehen" || game.phase === "handeln");
    if (!meinZug) auswahl = [];
    fehlerText = "";
    zeichne();
    return { ok: true };
  }

  function onlineTischVerlassen() {
    if (!online) return { ok: false, fehler: "nicht-online" };
    const r = onlineSenden("leave", {});
    if (r.ok) {
      onlineStand = null;
      auswahl = [];
      zeigeOnlineWarten(null);
    }
    return r;
  }

  /* ------------------------------------------------------------ Zeichnen */
  function zeichne() {
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    let info = "Runde " + s.runde + " · Ziel " + s.ziel + " · " + teamName(0) + " " + s.teamPunkte[0] + " : " + s.teamPunkte[1] + " " + teamName(1);
    if (s.phase === "ende") info += " · Partie beendet";
    else if (s.phase === "runde") info += " · Runde beendet";
    else if (s.zug === ich) info += " · Du bist am Zug";
    else info += " · " + (s.spieler[s.zug] ? s.spieler[s.zug].name : "Jemand") + " ist am Zug";
    el.kopfInfo.textContent = info;
    zeichneGegner(s, ich);
    zeichneTisch(s, ich);
    zeichneHand(s, ich);
    zeichneAktionen(s, ich);
    if ((s.phase === "runde" || s.phase === "ende") && s.ergebnis) {
      const key = String(s.runde) + ":" + (s.ergebnis.spielEnde ? "ende" : "runde") + ":" + String(s.spieler.length);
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
    const tisch = Array.isArray(s.tisch) ? s.tisch : [];
    const rot3 = Array.isArray(s.rot3) ? s.rot3 : [];
    return [s.phase || "", s.runde || 0, s.zug, s.startspieler,
      spieler.map(function (p) { return p.handAnzahl; }).join(","),
      s.stockAnzahl || 0, s.ablageAnzahl || 0, s.ablageOben ? s.ablageOben.id : "-",
      tisch.map(function (m) {
        return (m.karten || []).map(function (k) { return k.id || ""; }).join("+");
      }).join(";"),
      (s.offen || []).map(function (x) { return x ? 1 : 0; }).join(""),
      rot3.map(function (a) { return (a || []).map(function (k) { return k.id || ""; }).join("+"); }).join(";"),
      (s.teamPunkte || []).join(","), s.teamOffen ? 1 : 0].join("|");
  }

  function zeichneGegner(s, ich) {
    el.gegnerReihe.innerHTML = "";
    for (const p of s.spieler) {
      if (p.sitz === ich) continue;
      const box = document.createElement("div");
      box.className = "gegner" + (s.zug === p.sitz && (s.phase === "ziehen" || s.phase === "handeln") ? " aktiv" : "");
      const ruecken = document.createElement("span");
      ruecken.className = "miniRuecken";
      for (let i = 0; i < Math.min(3, Math.max(1, p.handAnzahl)); i++) ruecken.appendChild(document.createElement("i"));
      const text = document.createElement("div");
      const name = document.createElement("div");
      name.className = "gName";
      name.textContent = p.name;
      const inf = document.createElement("div");
      inf.className = "gInfo";
      inf.textContent = p.handAnzahl + " Karten" + (p.stufe ? " · " + (STUFEN_NAME[p.stufe] || p.stufe) : "");
      text.append(name, inf);
      box.append(ruecken, text);
      const partner = p.sitz === s.partner;
      const tb = document.createElement("span");
      tb.className = "gBadge";
      tb.textContent = partner ? "Partner" : "Gegner";
      box.appendChild(tb);
      if (s.offen && s.offen[p.team]) {
        const ob = document.createElement("span");
        ob.className = "gBadge";
        ob.textContent = "eröffnet";
        box.appendChild(ob);
      }
      if (s.zug === p.sitz && (s.phase === "ziehen" || s.phase === "handeln")) {
        const ab = document.createElement("span");
        ab.className = "gBadge";
        ab.textContent = "am Zug";
        box.appendChild(ab);
      }
      const pt = document.createElement("span");
      pt.className = "gPunkte";
      pt.textContent = teamName(p.team) + " " + s.teamPunkte[p.team] + " P.";
      box.appendChild(pt);
      el.gegnerReihe.appendChild(box);
    }
  }

  function meldPunkteTeam(s, t) {
    let punkte = 0, nat = 0, gem = 0;
    for (const m of s.tisch || []) {
      if (m.team !== t) continue;
      punkte += m.punkte;
      if (m.canasta === "natuerlich") nat++;
      else if (m.canasta === "gemischt") gem++;
    }
    return { punkte, nat, gem };
  }

  function zeichneTisch(s, ich) {
    const meinZug = s.zug === ich && (s.phase === "ziehen" || s.phase === "handeln");
    const darfZiehen = meinZug && s.phase === "ziehen";
    el.ziehStapel.innerHTML = "";
    const anzahlRuecken = Math.min(3, Math.max(1, s.stockAnzahl));
    for (let i = 0; i < anzahlRuecken; i++) el.ziehStapel.appendChild(rueckenEl());
    el.ziehStapel.disabled = !(darfZiehen && s.stockAnzahl > 0);
    el.ziehStapel.classList.toggle("ziehbar", darfZiehen && s.stockAnzahl > 0);
    el.ziehStapel.setAttribute("aria-label", "Karte vom Nachziehstapel ziehen, " + s.stockAnzahl + " Karten");
    el.stapelZahl.textContent = String(s.stockAnzahl);

    const darfAblage = darfZiehen && !!s.ablageOben && !s.ablageMoeglich;
    el.ablageStapel.innerHTML = "";
    if (s.ablageOben) {
      el.ablageStapel.appendChild(karteEl(s.ablageOben));
      el.ablageStapel.setAttribute("aria-label", "Ablage nehmen: " + s.ablageAnzahl + " Karten, oben " + kartenName(s.ablageOben));
    } else {
      el.ablageStapel.setAttribute("aria-label", "Ablage ist leer");
    }
    el.ablageStapel.disabled = !darfAblage;
    el.ablageStapel.classList.toggle("ziehbar", darfAblage);
    el.ablageZahl.textContent = String(s.ablageAnzahl);

    el.tischFiguren.innerHTML = "";
    const hand = s.hand;
    const gewaehlt = auswahl.length === 1 ? hand.find((k) => k.id === auswahl[0]) : null;
    const darfHandeln = meinZug && s.phase === "handeln";
    const darfAnlegen = !!(darfHandeln && s.teamOffen && gewaehlt && !R.istWild(gewaehlt) &&
      gewaehlt.wert >= 4 && !(s.vomAblagestapel && gewaehlt.id === s.vomAblagestapel));

    for (let t = 0; t < 2; t++) {
      const block = document.createElement("div");
      block.className = "teamBlock" + (t === s.team ? " eigenesTeam" : "");
      const kopf = document.createElement("div");
      kopf.className = "teamKopf";
      const titel = document.createElement("b");
      titel.textContent = teamBeschriftung(s, t);
      const zusatz = document.createElement("span");
      zusatz.className = "teamZusatz";
      zusatz.textContent = s.offen[t] ? "eröffnet" : "noch nicht eröffnet";
      const mp = meldPunkteTeam(s, t);
      const punkte = document.createElement("span");
      punkte.className = "teamPunkte";
      punkte.textContent = "Figuren " + mp.punkte + " P." +
        (mp.nat || mp.gem ? " · Canastas " + mp.nat + " natürlich, " + mp.gem + " gemischt" : "") +
        " · Gesamt " + s.teamPunkte[t] + " P.";
      kopf.append(titel, zusatz, punkte);
      block.appendChild(kopf);

      const rot = document.createElement("div");
      rot.className = "rot3Reihe";
      const rotKarten = (s.rot3 && s.rot3[t]) || [];
      if (rotKarten.length) {
        const lab = document.createElement("span");
        lab.textContent = "Rote Dreien (" + rotKarten.length + "):";
        rot.appendChild(lab);
        for (const k of rotKarten) {
          const chip = document.createElement("span");
          chip.className = "rot3Chip";
          chip.textContent = kartenKurz(k);
          chip.title = kartenName(k) + " – 100 Punkte, alle vier 800";
          rot.appendChild(chip);
        }
      } else {
        const lab = document.createElement("span");
        lab.textContent = "Keine roten Dreien offen.";
        rot.appendChild(lab);
      }
      block.appendChild(rot);

      const melds = (s.tisch || []).filter((m) => m.team === t);
      if (melds.length === 0) {
        const leer = document.createElement("div");
        leer.className = "teamLeer";
        leer.textContent = "Noch keine Figur ausgelegt.";
        block.appendChild(leer);
      }
      for (const m of melds) {
        const box = document.createElement("div");
        box.dataset.meldId = m.id;
        const passend = !!(darfAnlegen && m.wert === gewaehlt.wert && m.karten.length < R.MELD_MAX);
        box.className = "figur" + (m.von === ich ? " eigene" : "") + (passend ? " passt" : "");
        const mkopf = document.createElement("div");
        mkopf.className = "figurKopf";
        const wer = document.createElement("b");
        wer.textContent = m.von === ich ? "Du" : (s.spieler[m.von] ? s.spieler[m.von].name : "Spieler " + (m.von + 1));
        const wert = document.createElement("span");
        wert.className = "fgArt";
        wert.textContent = "Figure " + R.WERT_TEXT[m.wert];
        const anzahl = document.createElement("span");
        anzahl.textContent = m.karten.length + " von 7 Karten";
        const punkte2 = document.createElement("span");
        punkte2.className = "fgPunkte";
        punkte2.textContent = m.punkte + " P.";
        mkopf.append(wer, wert, anzahl, punkte2);
        if (m.canasta) {
          const marke = document.createElement("span");
          marke.className = "fgMarke" + (m.canasta === "gemischt" ? " gemischt" : "");
          marke.textContent = m.canasta === "natuerlich" ? "Canasta natürlich 500" : "Canasta gemischt 300";
          mkopf.appendChild(marke);
        }
        box.appendChild(mkopf);
        const reihe = document.createElement("div");
        reihe.className = "figurKarten";
        for (const k of m.karten) reihe.appendChild(karteEl(k));
        box.appendChild(reihe);
        if (passend) {
          const ak = document.createElement("div");
          ak.className = "figurAktionen";
          const b = document.createElement("button");
          b.type = "button"; b.className = "knopf haupt";
          b.textContent = "Hier anlegen (" + kartenKurz(gewaehlt) + ")";
          b.addEventListener("click", () => handleAktion("anlegen", gewaehlt.id, m.id));
          ak.appendChild(b);
          box.appendChild(ak);
        }
        block.appendChild(box);
      }
      el.tischFiguren.appendChild(block);
    }

    /* Vorgemerkte Eröffnung des Menschen */
    const entwurf = Array.isArray(s.entwurf) ? s.entwurf : [];
    if (entwurf.length > 0 && s.zug === ich && !s.teamOffen) {
      const summe = entwurf.reduce((a, m) => a + m.punkte, 0);
      el.entwurfBereich.hidden = false;
      el.entwurfBereich.innerHTML = "";
      const info = document.createElement("div");
      info.className = "entwurfInfo";
      info.textContent = "Vorgemerkte Eröffnung: " + summe + " von " + s.bedarf + " Punkten" +
        (summe < s.bedarf ? " – noch " + (s.bedarf - summe) + " Punkte." : ".");
      el.entwurfBereich.appendChild(info);
      entwurf.forEach((m, i) => {
        const box = document.createElement("div");
        box.className = "figur entwurfFigur";
        box.dataset.entwurf = String(i);
        const kopf = document.createElement("div");
        kopf.className = "figurKopf";
        const art = document.createElement("b");
        art.textContent = "Vorgemerkt · Figure " + R.WERT_TEXT[m.wert];
        const aug = document.createElement("span");
        aug.className = "fgPunkte";
        aug.textContent = m.punkte + " P.";
        kopf.append(art, aug);
        box.appendChild(kopf);
        const reihe = document.createElement("div");
        reihe.className = "figurKarten";
        for (const k of m.karten) reihe.appendChild(karteEl(k));
        box.appendChild(reihe);
        if (darfHandeln) {
          const ak = document.createElement("div");
          ak.className = "figurAktionen";
          const b = document.createElement("button");
          b.type = "button"; b.className = "knopf"; b.textContent = "Zurücknehmen";
          b.addEventListener("click", () => handleAktion("entwurfZurueck", i));
          ak.appendChild(b);
          box.appendChild(ak);
        }
        el.entwurfBereich.appendChild(box);
      });
    } else {
      el.entwurfBereich.hidden = true;
      el.entwurfBereich.innerHTML = "";
    }
  }

  function sortiereHand(hand) {
    const farbIndex = (k) => R.istWild(k) ? 99 + (R.istJoker(k) ? 1 : 0) : R.FARBEN.indexOf(k.farbe);
    return hand.slice().sort((a, b) => {
      const fa = farbIndex(a), fb = farbIndex(b);
      if (fa !== fb) return fa - fb;
      return (R.istWild(a) ? 0 : a.wert) - (R.istWild(b) ? 0 : b.wert);
    });
  }

  function zeichneHand(s, ich) {
    const eigen = s.spieler[ich] || s.spieler[0] || { name: "Du" };
    el.handName.textContent = eigen.name + " · " + teamName(s.team);
    el.handInfo.textContent = "R" + s.runde + " · Ziel " + s.ziel + " · " + s.hand.length + " Karten · " +
      (s.teamOffen ? "eröffnet" : "Eröffnung braucht " + s.bedarf + " Punkte") +
      " · Team " + teamName(s.team) + ": " + s.teamPunkte[s.team] + " P.";
    const meinZug = s.zug === ich && s.phase === "handeln";
    el.handReihe.innerHTML = "";
    const karten = sortiereHand(s.hand);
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
      const gw = auswahl.includes(k.id);
      if (gw) b.classList.add("gewaehlt");
      if (meinZug) b.classList.add("waehlbar"); else b.classList.add("nichtwaehlbar");
      if (s.gezogen && s.gezogen.karteId === k.id) b.classList.add("neu");
      b.setAttribute("aria-pressed", gw ? "true" : "false");
      b.addEventListener("click", () => karteGeklickt(k.id));
      el.handReihe.appendChild(b);
    }
  }

  function knopf(text, fn, klasse, gesperrt, titel) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    if (gesperrt) b.disabled = true;
    if (titel) b.title = titel;
    if (fn) b.addEventListener("click", fn);
    el.aktionsKnoepfe.appendChild(b);
    return b;
  }

  function zeichneAktionen(s, ich) {
    el.aktionsKnoepfe.innerHTML = "";
    el.hinweis.className = "";
    if (s.phase === "runde" || s.phase === "ende") {
      el.hinweis.textContent = "Runde beendet – die Abrechnung ist geöffnet.";
      return;
    }
    const meinZug = s.zug === ich && (s.phase === "ziehen" || s.phase === "handeln");
    if (!meinZug) {
      const name = s.spieler[s.zug] ? s.spieler[s.zug].name : "Mitspieler";
      el.hinweis.textContent = name + " ist am Zug …" + (!online && botNotiz ? " " + botNotiz : "");
      return;
    }
    if (s.phase === "ziehen") {
      el.hinweis.textContent = "Du bist dran: Ziehe eine Karte vom Nachziehstapel oder nimm die ganze Ablage.";
      knopf("Karte ziehen", () => handleAktion("ziehen", "stapel"), "haupt", s.stockAnzahl === 0);
      if (s.ablageOben) {
        const gesperrt = !!s.ablageMoeglich;
        knopf("Ablage nehmen (" + s.ablageAnzahl + (s.ablageAnzahl === 1 ? " Karte" : " Karten") + ", oben " + kartenKurz(s.ablageOben) + ")",
          () => handleAktion("ziehen", "ablage"), "", gesperrt,
          gesperrt ? s.ablageMoeglich : "Die ganze Ablage nehmen – die obere Karte muss in einer neuen Figur ausgelegt werden.");
        if (gesperrt && !fehlerText) el.hinweis.textContent += " Ablage geht nicht: " + s.ablageMoeglich;
      }
      if (fehlerText) el.hinweis.textContent = fehlerText;
      return;
    }
    /* phase handeln */
    const hand = s.hand || [];
    const sel = auswahl.map((id) => hand.find((k) => k.id === id)).filter(Boolean);
    const entwurfSumme = (s.entwurf || []).reduce((a, m) => a + m.punkte, 0);
    const vorlaeufig = !s.teamOffen && (s.entwurf || []).length > 0;
    const pflichtId = s.vomAblagestapel && hand.some((k) => k.id === s.vomAblagestapel) ? s.vomAblagestapel : null;
    const mussKarte = pflichtId ? hand.find((k) => k.id === pflichtId) : null;
    let hinweis = "";
    if (vorlaeufig) {
      hinweis = "Vorgemerkte Eröffnung: " + entwurfSumme + " von " + s.bedarf +
        " Punkten. Lege eine weitere Figur aus oder nimm den Entwurf zurück.";
    } else if (!s.teamOffen) {
      hinweis = "Noch nicht eröffnet: Lege 3 bis 7 gleiche Zahlenkarten aus. Die Eröffnung braucht zusammen mindestens " +
        s.bedarf + " Punkte.";
    } else {
      hinweis = "Wähle Karten für eine neue Figur, lege eine Karte an eine Figur an oder wirf eine Karte ab.";
    }
    if (mussKarte) hinweis += " Die aufgenommene Karte (" + kartenKurz(mussKarte) + ") muss zuerst in einer neuen Figur ausgelegt werden.";
    if (fehlerText) hinweis = fehlerText;

    if (sel.length >= 3) {
      const analyse = R.analysiereMeld(sel);
      if (analyse) {
        const text = "Figur auslegen (" + R.WERT_TEXT[analyse.wert] + "er, " + sel.length + " Karten, " + analyse.punkte + " P.)";
        knopf(text, () => handleAktion("neu", auswahl.slice()), "haupt");
        if (!fehlerText) {
          const canastaText = analyse.canasta === "natuerlich" ? " Das wird eine natürliche Canasta (500 Punkte)."
            : analyse.canasta === "gemischt" ? " Das wird eine gemischte Canasta (300 Punkte)." : "";
          if (!s.teamOffen) {
            const neu = entwurfSumme + analyse.punkte;
            hinweis = "Gültige Figur mit " + analyse.punkte + " Punkten." + canastaText +
              (neu >= s.bedarf ? " Die Eröffnung ist damit vollständig (" + neu + " von " + s.bedarf + " Punkten)."
                : " Zusammen mit der vorgemerkten Eröffnung: " + neu + " von " + s.bedarf + " Punkten – noch " + (s.bedarf - neu) + ".");
          } else {
            hinweis = "Gültige Figur mit " + analyse.punkte + " Punkten." + canastaText + " Mit „Figur auslegen“ auf den Tisch legen.";
          }
        }
      } else {
        if (!fehlerText) hinweis = "Diese Auswahl ist keine gültige Figur: gleiche Zahlenkarten, 2 bis 3 Wild (2en/Joker), mindestens 2 natürliche Karten, höchstens 7 Karten; Dreien sind nicht meldbar.";
      }
    } else if (sel.length === 2) {
      if (!fehlerText) hinweis = "Zwei Karten ergeben noch keine Figur. Wähle eine dritte Karte oder tippe eine Karte an, um nur eine auszuwählen.";
    } else if (sel.length === 1) {
      const card = sel[0];
      const darfAblegen = !vorlaeufig && !mussKarte;
      knopf("Karte ablegen (" + kartenKurz(card) + ")", () => handleAktion("abwerfen", card.id),
        "haupt", !darfAblegen, !darfAblegen ? hinweis : "Karte auf den Ablagestapel legen");
      if (!fehlerText) {
        hinweis = "Ausgewählt: " + kartenName(card) + ". " +
          (s.teamOffen ? "Passt die Karte an eine Figur, erscheint dort „Hier anlegen“; sonst „Karte ablegen“."
            : "Zum Auslegen wähle mindestens 3 gleiche Zahlenkarten.") +
          (mussKarte ? " Die aufgenommene Karte muss zuerst in einer neuen Figur ausgelegt werden." : "");
      }
    }
    if (sel.length > 0) {
      knopf("Auswahl aufheben", () => { auswahl = []; fehlerText = ""; zeichne(); }, "leise");
    }
    el.hinweis.textContent = hinweis;
    if (fehlerText) el.hinweis.className = "fehler";
  }

  /* ------------------------------------------------------------- Eingabe */
  function karteGeklickt(id) {
    fehlerText = "";
    const s = aktuelleSicht();
    if (!s) return;
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    if (s.zug !== ich || !(s.phase === "handeln" || s.phase === "ziehen")) return;
    if (s.phase === "ziehen") {
      fehlerText = "Ziehe zuerst eine Karte vom Stapel oder nimm die Ablage.";
      zeichne();
      return;
    }
    const i = auswahl.indexOf(id);
    if (i >= 0) auswahl.splice(i, 1);
    else auswahl.push(id);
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
      auswahl = []; fehlerText = "";
      return onlineSenden("reset", {});
    }
    if (art === "naechsteRunde") return weiter();
    if (s.zug !== s.sitz || !(s.phase === "ziehen" || s.phase === "handeln")) {
      fehlerText = "Du bist gerade nicht am Zug.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    let r;
    if (art === "ziehen") r = onlineSenden("ziehen", { quelle: args[0] === "ablage" ? "ablage" : "stapel" });
    else if (art === "neu") r = onlineSenden("neu", { karten: (Array.isArray(args[0]) ? args[0] : []).map(String) });
    else if (art === "entwurfZurueck") r = onlineSenden("entwurfZurueck", { index: Number(args[0]) || 0 });
    else if (art === "anlegen") r = onlineSenden("anlegen", { karte: String(args[0]), meldId: String(args[1]) });
    else if (art === "abwerfen") r = onlineSenden("abwerfen", { karte: String(args[0]) });
    else r = { ok: false, fehler: "Unbekannte Aktion." };
    if (r.ok) { auswahl = []; fehlerText = ""; botNotiz = ""; }
    zeichne();
    return r;
  }

  function handleAktion(art, ...args) {
    if (online) return onlineAktion(art, ...args);
    if (!state) return { ok: false, fehler: "Keine Partie gestartet." };
    if (art === "naechsteRunde") return weiter();
    if (art === "neuePartie") { start({}); return { ok: true }; }
    if (state.zug !== 0 || !(state.phase === "ziehen" || state.phase === "handeln")) {
      fehlerText = "Du bist gerade nicht am Zug.";
      zeichne();
      return { ok: false, fehler: fehlerText };
    }
    let r;
    if (art === "ziehen") r = R.ziehen(state, 0, args[0]);
    else if (art === "neu") r = R.neueFigur(state, 0, args[0]);
    else if (art === "entwurfZurueck") r = R.entwurfZurueck(state, 0, args[0]);
    else if (art === "anlegen") r = R.anlegen(state, 0, args[0], args[1]);
    else if (art === "abwerfen") r = R.abwerfen(state, 0, args[0]);
    else r = { ok: false, fehler: "Unbekannte Aktion." };
    if (r.ok) {
      auswahl = [];
      fehlerText = "";
      botNotiz = "";
    } else {
      fehlerText = r.fehler || "Das ist gerade nicht möglich.";
    }
    zeichne();
    planen();
    return r;
  }

  /* --------------------------------------------------------------- Bots */
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) return;
    if (!state || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    if (!(state.phase === "ziehen" || state.phase === "handeln")) return;
    if (!state.spieler[state.zug] || !state.spieler[state.zug].bot) return;
    timer = setTimeout(botZug, 620);
  }

  function beschreibeBotAktion(a, r, seat) {
    const name = state.spieler[seat] ? state.spieler[seat].name : "Computer";
    if (a.art === "ziehen") return name + (a.quelle === "ablage" ? " nimmt die Ablage" : " zieht vom Stapel");
    if (a.art === "neu") return name + " legt " + a.karten.length + " Karten aus";
    if (a.art === "anlegen") return name + " legt an";
    if (a.art === "entwurfZurueck") return name + " nimmt die Eröffnung zurück";
    if (a.art === "abwerfen") {
      const k = state.ablage[state.ablage.length - 1];
      return name + " wirft " + (k ? kartenKurz(k) : "eine Karte") + " ab";
    }
    return name + " spielt";
  }

  function botAktion(seat, a) {
    if (a.art === "ziehen") return R.ziehen(state, seat, a.quelle);
    if (a.art === "neu") return R.neueFigur(state, seat, a.karten);
    if (a.art === "entwurfZurueck") return R.entwurfZurueck(state, seat, a.index);
    if (a.art === "anlegen") return R.anlegen(state, seat, a.karte, a.meldId);
    if (a.art === "abwerfen") return R.abwerfen(state, seat, a.karte);
    return { ok: false, fehler: "Unbekannte Bot-Aktion." };
  }

  function notfallAktion(seat) {
    if (!state || state.zug !== seat) return { ok: false, fehler: "nicht am Zug" };
    if (state.phase === "ziehen") return R.ziehen(state, seat, "stapel");
    if (state.phase === "handeln") {
      if (!state.offen[R.teamVon(seat)] && state.entwurf.length) return R.entwurfZurueck(state, seat, 0);
      for (const k of state.haende[seat].slice()) {
        const r = R.abwerfen(state, seat, k.id);
        if (r.ok) return r;
      }
    }
    return { ok: false, fehler: "kein Notfallzug möglich" };
  }

  function botZug() {
    timer = 0;
    if (online) return;
    if (!state || ansicht !== "spiel" || el.spiel.hidden) return;
    if (!el.dialog.hidden || !el.regelnDialog.hidden) return;
    if (!(state.phase === "ziehen" || state.phase === "handeln")) return;
    const seat = state.zug;
    if (!state.spieler[seat] || !state.spieler[seat].bot) return;
    const teile = [];
    let sicherung = 0;
    while (sicherung++ < 80 && state && state.zug === seat &&
           (state.phase === "ziehen" || state.phase === "handeln")) {
      const sicht = R.sicht(state, seat);
      const aktionen = B.aktionen(sicht);
      let fortschritt = false;
      if (aktionen && aktionen.length) {
        for (const a of aktionen) {
          if (!state || state.zug !== seat) break;
          if (!(state.phase === "ziehen" || state.phase === "handeln")) break;
          const r = botAktion(seat, a);
          if (r && r.ok) {
            fortschritt = true;
            teile.push(beschreibeBotAktion(a, r, seat));
            if (r.rundeBeendet) break;
          } else {
            console.warn("Canasta-Bot: ungültige Aktion", a, r);
            break;
          }
        }
      }
      if (!fortschritt) {
        const r = notfallAktion(seat);
        if (!r || !r.ok) break;
        teile.push(state.spieler[seat].name + " spielt");
      }
      if (state.zug !== seat) break;
    }
    botNotiz = teile.length ? teile.slice(-3).join(" · ") : "";
    auswahl = [];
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

  function restChips(zeile, karten) {
    if (!karten || karten.length === 0) {
      const leer = document.createElement("span");
      leer.className = "restLeer";
      leer.textContent = "keine";
      zeile.appendChild(leer);
      return;
    }
    for (const k of karten) {
      const chip = document.createElement("span");
      chip.className = "restChip" + (R.istJoker(k) ? " joker" : (k.farbe === "herz" || k.farbe === "karo" ? " rot" : ""));
      chip.textContent = kartenKurz(k);
      chip.title = kartenName(k) + " (" + R.kartenWert(k) + ")";
      zeile.appendChild(chip);
    }
  }

  function zeigeErgebnis(s, e) {
    if (!e) return;
    if (timer) { clearTimeout(timer); timer = 0; }
    const ich = typeof s.sitz === "number" ? s.sitz : 0;
    el.dialogBlatt.innerHTML = "";
    const h2 = document.createElement("h2");
    h2.textContent = e.spielEnde ? "Partie beendet nach Runde " + e.runde : "Runde " + e.runde + " beendet";
    el.dialogBlatt.appendChild(h2);
    const text = document.createElement("p");
    text.className = "ergebnisText";
    if (e.sieger >= 0) {
      const siegerName = s.spieler[e.sieger] ? s.spieler[e.sieger].name : "Spieler " + (e.sieger + 1);
      const t = s.spieler[e.sieger].team;
      text.textContent = siegerName + " (" + teamName(t) + ") geht aus" + (e.verdeckt ? " – verdeckt!" : "") +
        ". " + teamName(t) + " bekommt " + (e.verdeckt ? 200 : 100) + " Punkte fürs Ausgehen.";
    } else {
      text.textContent = "Der Nachziehstapel ist leer – die Runde endet ohne Ausgehen. Alle Hände zählen als Minuspunkte.";
    }
    el.dialogBlatt.appendChild(text);
    const teamSieger = (t) => (e.gesamtsieger || []).some((sitz) => R.teamVon(sitz) === t);
    if (e.spielEnde) {
      const sieg = document.createElement("p");
      sieg.className = "ergebnisText";
      const teams = [0, 1].filter((t) => teamSieger(t));
      if (teams.length > 1) {
        sieg.textContent = "Die Partie endet punktgleich: Team A und Team B teilen sich den Sieg mit " + e.gesamtTeam[0] + " Punkten.";
      } else if (teams.length === 1) {
        const t = teams[0];
        sieg.textContent = "Gesamtsieger: " + teamBeschriftung(s, t) + " mit " + e.gesamtTeam[t] + " Punkten.";
      } else {
        sieg.textContent = "Die Partie ist beendet.";
      }
      el.dialogBlatt.appendChild(sieg);
    }
    for (let t = 0; t < 2; t++) {
      const d = (e.teamDetails && e.teamDetails[t]) || {};
      const block = document.createElement("div");
      block.className = "teamWertung" + (t === s.team ? " ich" : "") +
        (teamSieger(t) || (e.sieger >= 0 && R.teamVon(e.sieger) === t) ? " sieger" : "");
      const wkopf = document.createElement("div");
      wkopf.className = "twKopf";
      const wtitel = document.createElement("b");
      wtitel.textContent = teamBeschriftung(s, t);
      const wgesamt = document.createElement("span");
      wgesamt.className = "twGesamt";
      wgesamt.textContent = "Gesamt " + punkteText(e.gesamtTeam[t]) + " P.";
      wkopf.append(wtitel, wgesamt);
      block.appendChild(wkopf);
      const zeilen = document.createElement("div");
      zeilen.className = "twZeilen";
      const posten = [
        ["Figuren", String(d.meldPunkte || 0)],
        ["Canastas", String(d.canastaBonus || 0) + ((d.canastaNat || d.canastaGem) ? " (" + (d.canastaNat || 0) + " natürlich, " + (d.canastaGem || 0) + " gemischt)" : "")],
        ["Rote Dreien", punkteText(d.rot3Punkte || 0) + (d.rot3Anzahl ? " (" + d.rot3Anzahl + ")" : "")],
        ["Ausgehen", punkteText(d.ausgehen || 0)],
        ["Hände", punkteText(-(d.handPunkte || 0))],
        ["Runde", punkteText(e.rundenTeamPunkte[t])]
      ];
      for (const [label, wert] of posten) {
        const sp = document.createElement("span");
        if (label === "Runde") sp.className = "twSumme";
        const i = document.createElement("i");
        i.textContent = label;
        const b = document.createElement("b");
        b.textContent = wert;
        sp.append(i, b);
        zeilen.appendChild(sp);
      }
      block.appendChild(zeilen);
      el.dialogBlatt.appendChild(block);
    }

    const handsTitel = document.createElement("p");
    handsTitel.className = "ergebnisText";
    handsTitel.textContent = "Handkarten am Rundenende:";
    el.dialogBlatt.appendChild(handsTitel);
    const handListe = document.createElement("div");
    handListe.className = "ergebnisHands";
    for (let i = 0; i < s.spieler.length; i++) {
      const zeile = document.createElement("div");
      zeile.className = "handZeile";
      const name = document.createElement("b");
      name.textContent = s.spieler[i].name;
      const zeile2 = document.createElement("span");
      zeile2.className = "restZeile";
      restChips(zeile2, e.handKarten ? e.handKarten[i] : []);
      zeile.append(name, zeile2);
      handListe.appendChild(zeile);
    }
    el.dialogBlatt.appendChild(handListe);

    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const darf = !online || !!(s.hostId && online && s.hostId === online.id);
    if (darf) {
      const haupt = document.createElement("button");
      haupt.type = "button";
      haupt.className = "hauptKnopf";
      if (e.spielEnde) {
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
      hinweis.textContent = e.spielEnde ? "Der Gastgeber startet eine neue Partie." : "Der Gastgeber startet die nächste Runde.";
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
      konfig.ziel = Number(b.dataset.ziel);
      aktualisiereKonfigUI();
    });
    el.startKnopf.addEventListener("click", () => { if (!online) start({}); });
    el.startRegeln.addEventListener("click", regelnOeffnen);
    el.btnRegeln.addEventListener("click", regelnOeffnen);
    el.btnStart.addEventListener("click", () => { if (!online) zurStart(); });
    el.regelnZu.addEventListener("click", regelnSchliessen);
    el.regelnDialog.addEventListener("click", (e) => { if (e.target === el.regelnDialog) regelnSchliessen(); });
    el.ziehStapel.addEventListener("click", () => {
      const s = aktuelleSicht();
      if (!s) return;
      if (s.zug === s.sitz && s.phase === "ziehen") handleAktion("ziehen", "stapel");
    });
    el.ablageStapel.addEventListener("click", () => {
      const s = aktuelleSicht();
      if (!s) return;
      if (s.zug === s.sitz && s.phase === "ziehen") handleAktion("ziehen", "ablage");
    });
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
    const erlaubt = ["stil", "modus", "online", "stufe", "ziel", "seed", "startspieler"];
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
        auswahl = []; fehlerText = ""; botNotiz = "";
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
    const lokal = ["stufe", "ziel", "seed", "startspieler"].some((k) => Object.prototype.hasOwnProperty.call(config, k));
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
      laeuft: !!s && s.status === "active" && (s.phase === "ziehen" || s.phase === "handeln"),
      startbildschirm: !s || s.status === "invited",
      pausiert: false, phase: s ? s.phase : "start", modus: online ? "online" : "bot",
      runde: s ? s.runde : 0, ziel: s ? s.ziel : konfig.ziel, spieler: spieler,
      zug: s && typeof s.zug === "number" ? s.zug : -1,
      sitz: s && typeof s.sitz === "number" ? s.sitz : 0,
      team: s ? s.team : 0, teamPunkte: s ? s.teamPunkte : [0, 0], offen: s ? s.offen : [false, false],
      hand: s && Array.isArray(s.hand) ? s.hand : [], tisch: s && Array.isArray(s.tisch) ? s.tisch : [],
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
    if (name === "ziehen") return handleAktion("ziehen", daten.quelle === "ablage" ? "ablage" : "stapel");
    if (name === "figur" || name === "neuFigur") return handleAktion("neu", Array.isArray(daten.karten) ? daten.karten.map(String) : []);
    if (name === "entwurfZurueck") return handleAktion("entwurfZurueck", Number(daten.index) || 0);
    if (name === "anlegen") return handleAktion("anlegen", String(daten.karte || ""), String(daten.meldId || ""));
    if (name === "abwerfen") return handleAktion("abwerfen", String(daten.karte || ""));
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
  window.Canasta = api;
  init();
  apiBereit = true;
  try { window.dispatchEvent(new CustomEvent("canasta:bereit", { detail: { version: VERSION } })); } catch (e) {}
})();
