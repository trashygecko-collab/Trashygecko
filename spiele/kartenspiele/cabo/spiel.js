/* Cabo – Bedienung. Einzelspieler gegen Bots am Gerät oder online mit 2 bis 4
   Menschen über den Connector. Alle Regeln liegen in regeln.js; online wendet
   der Server dieselbe Datei an. Hier nur Anzeige, Eingabe und die
   Schnittstelle 2.0 (window.Cabo). */
(() => {
  "use strict";
  const R = window.CaboRegeln || CaboRegeln, B = window.CaboBot || CaboBot;
  const VERSION = "2.0", BLICK_MS = 2600;
  const MENSCH_NAME = (window.TGBotNamen && TGBotNamen.connectorName)
    ? (TGBotNamen.connectorName("") || "Du") : "Du";
  function botNamenZiehen(anzahl, belegt) {
    if (window.TGBotNamen && TGBotNamen.ziehen) return TGBotNamen.ziehen(anzahl, belegt || [MENSCH_NAME]);
    return [];
  }
  let ICH = 0;
  const $ = (id) => document.getElementById(id);
  const el = {
    kopfName: $("kopfName"), kopfStatus: $("kopfStatus"), runde: $("rundNr"),
    gegner: $("gegner"), stapelZahl: $("stapelZahl"), stapelBild: $("stapelBild"),
    ablageBild: $("ablageBild"), chip: $("gezogenChip"), notiz: $("notiz"),
    meine: $("meine"), ichName: $("ichName"), ichPunkte: $("ichPunkte"),
    hinweis: $("hinweis"), knoepfe: $("knoepfe"), blatt: $("blatt"), blattInhalt: $("blattInhalt"),
    hilfe: $("hilfeBlatt"), start: $("start"), regelnBtn: $("hilfe"),
    wahlModus: $("wahlModus"), soloFeld: $("soloFeld"), onlineFeld: $("onlineFeld"),
    onlineStatus: $("onlineStatus"), onlineKnoepfe: $("onlineKnoepfe"), los: $("los")
  };
  let g = null, timer = 0, modus = null, auswahl = [], swapA = null, swapZ = null;
  let fehlerText = "", ergebnisOffen = false;
  let spielerZahl = 3, stufe = "mittel";
  let online = false, onlineInfo = null, onlineStand = null, onlineSicht = null;
  let startModus = "solo";
  let aufgedeckt = Object.create(null);
  let blickGesehen = new Set(), blickRunde = -1, letztesEreignis = "";
  let bereit = false;
  const MAX_SPIELER = R.MAX_SPIELER || 4;

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const aktionFuer = (w) => (R.aktionFuer ? R.aktionFuer(w) : null);
  const wertKlasse = (w) => w <= 4 ? "wert-niedrig" : w <= 8 ? "wert-mittel" : "wert-hoch";
  const ok = (extra) => Object.assign({ ok: true }, extra || {});
  const fehler = (text, extra) => Object.assign({ ok: false, fehler: text }, extra || {});

  // ------------------------------------------------------------ Grafikstil
  // Die Wahl trifft der Spieler auf dem Startblatt über die zentrale Auswahl
  // aus ../../stil.js (html[data-stil], localStorage "tg-stil"). Die Gestaltung
  // hängt an html[data-stil] (siehe cabo.html); hier werden nur Tabfarbe,
  // Farbmodus und die Schnittstelle 2.0 mitgeführt.
  const STIL_LISTE = ["klassisch", "maedchen", "buben"];
  const STIL_SEITENFARBE = { klassisch: "#0b241d", maedchen: "#eb7bc0", buben: "#04070b" };
  const stilAktuell = () => {
    const wert = document.documentElement.dataset.stil;
    return wert === "maedchen" || wert === "buben" ? wert : "klassisch";
  };
  function stilUebernehmen() {
    const wert = stilAktuell();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", STIL_SEITENFARBE[wert] || STIL_SEITENFARBE.klassisch);
    return wert;
  }
  /* Setzt den Stil direkt (Connector-Vorgabe oder Schnittstelle), ohne die
     persönliche Wahl zu speichern. */
  function stilSetzen(wert) {
    if (typeof wert !== "string") return null;
    if (wert === "normal") wert = "klassisch";
    if (STIL_LISTE.indexOf(wert) < 0) return null;
    document.documentElement.dataset.stil = wert;
    document.documentElement.style.colorScheme = wert === "buben" ? "dark" : "light";
    return stilUebernehmen();
  }

  function sicht() {
    if (online) return onlineSicht;
    return g ? R.sicht(g, ICH) : null;
  }
  function meinSitz() { return online ? (onlineSicht ? onlineSicht.sitz : -1) : ICH; }
  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent("cabo:" + name, { detail: detail || {} })); }
    catch (e) { /* alte Browser ohne CustomEvent-Konstruktor */ }
  }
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

  function aufgedecktLeeren() {
    for (const key of Object.keys(aufgedeckt)) {
      const e = aufgedeckt[key];
      if (e && e.timer) clearTimeout(e.timer);
    }
    aufgedeckt = Object.create(null);
  }

  function onlineBeenden() {
    if (!online) return;
    online = false;
    onlineInfo = null;
    onlineStand = null;
    onlineSicht = null;
    ICH = 0;
    if (g && g.__online) g = null;
    if (startModus === "online") startModus = "solo";
    meldeConnector({ tg: "cabo", art: "lokal" });
  }

  function onlineAktion(name, daten) {
    if (!online) return;
    fehlerText = "";
    modus = null; auswahl = []; swapA = null; swapZ = null;
    emit(name, daten || {});
  }

  // Startkarte an ihrer normalen Position kurz offen zeigen; danach klappt
  // sie ohne Positions- oder Größenwechsel wieder zu.
  function startBlickZeigen(z, sitz, ohneZeichnen) {
    if (!z || typeof z.pos !== "number") return;
    if (z.wert === null || z.wert === undefined) return;
    const key = sitz + ":" + z.pos;
    const alt = aufgedeckt[key];
    if (alt && alt.timer) clearTimeout(alt.timer);
    const eintrag = { wert: Number(z.wert), bis: Date.now() + BLICK_MS, timer: 0 };
    eintrag.timer = setTimeout(() => {
      if (aufgedeckt[key] === eintrag) delete aufgedeckt[key];
      zeichne();
    }, BLICK_MS);
    aufgedeckt[key] = eintrag;
    if (!ohneZeichnen) zeichne();
  }

  function onlineStarten() {
    // Online gibt es keine eigene Tischverwaltung: Der Connector übernimmt
    // Einladung, Raum und Startknopf für den Gastgeber.
    if (online || imConnectorRahmen()) {
      meldeConnector({ tg: "cabo", art: "einladen" });
      return;
    }
    window.location.href = "/connector?spiel=cabo&online=1";
  }

  function startbildschirmAktualisieren(zusatz) {
    const istOnline = startModus === "online";
    if (el.soloFeld) el.soloFeld.hidden = istOnline;
    if (el.onlineFeld) el.onlineFeld.hidden = !istOnline;
    if (el.wahlModus) wahl(el.wahlModus, "m", startModus);
    if (el.los) el.los.textContent = istOnline ? "Online spielen" : "Spiel starten";
    if (!el.onlineStatus || !el.onlineKnoepfe) return;
    el.onlineKnoepfe.innerHTML = "";
    let text = zusatz || "";
    if (!istOnline) { el.onlineStatus.textContent = ""; el.onlineKnoepfe.hidden = true; return; }
    if (!online) {
      text = "Online spielst du mit 2 bis 4 Menschen über den Connector. Der Gastgeber startet, sobald mindestens zwei Spieler am Tisch sind. Bots spielen nicht mit.";
    } else if (!onlineStand) {
      text = "Warte auf den Tisch im Connector …";
    } else if (onlineStand.status === "invited") {
      const liste = Array.isArray(onlineStand.spieler) ? onlineStand.spieler : [];
      const namen = liste.map((p) => p.name || "Spieler").join(", ");
      const meineId = onlineInfo && onlineInfo.id;
      const ich = liste.find((p) => p && p.id === meineId);
      text = "Am Tisch (" + liste.length + "/" + MAX_SPIELER + "): " + (namen || "noch niemand") + ".";
      if (!ich) {
        const b = document.createElement("button");
        b.type = "button"; b.id = "onlineBeitreten"; b.className = "knopf gold"; b.textContent = "Mitspielen";
        b.addEventListener("click", () => { b.disabled = true; emit("beitreten", {}); });
        el.onlineKnoepfe.appendChild(b);
      } else if (onlineStand.hostId === meineId) {
        const b = document.createElement("button");
        b.type = "button"; b.id = "onlineStart"; b.className = "knopf gold"; b.textContent = "Partie starten";
        b.disabled = liste.length < 2;
        b.title = liste.length < 2 ? "Mindestens zwei Spieler nötig." : "Startet die Partie für alle am Tisch.";
        b.addEventListener("click", () => {
          b.disabled = true;
          emit("start", {});
          setTimeout(() => {
            if (!document.body.contains(b)) return;
            const listeJetzt = Array.isArray(onlineStand && onlineStand.spieler) ? onlineStand.spieler : [];
            b.disabled = listeJetzt.length < 2;
          }, 1800);
        });
        el.onlineKnoepfe.appendChild(b);
        if (liste.length < 2) text += " Mindestens zwei Spieler nötig.";
      } else {
        text += " Warte auf den Gastgeber.";
      }
    }
    el.onlineStatus.textContent = text;
    el.onlineKnoepfe.hidden = el.onlineKnoepfe.childElementCount === 0;
  }

  // ------------------------------------------------------------ Karten
  function beschreibeKarte(wer, pos, k, offen, sichtbarWert) {
    let s = wer + ", Platz " + (pos + 1);
    if (k.leer) return s + ", leer";
    if (offen) {
      const a = aktionFuer(sichtbarWert);
      return s + ", offen " + sichtbarWert + (a ? ", " + a.name + " – " + a.text : "");
    }
    return s + ", verdeckt" + (k.wert !== null ? ", gemerkt" : "");
  }

  function baueKarte(o) {
    const k = document.createElement(o.tag === "div" ? "div" : "button");
    if (k.tagName === "BUTTON") k.type = "button";
    const klassen = ["karte"];
    if (o.extra) klassen.push(o.extra);
    const akt = o.offen && o.wert !== null ? aktionFuer(o.wert) : null;
    if (akt) klassen.push("akt-" + akt.art);
    if (o.leer) klassen.push("leer");
    else if (o.offen) klassen.push("offen", wertKlasse(o.wert));
    else {
      klassen.push("verdeckt");
      if (o.bekannt) klassen.push("bekannt");
    }
    if (o.waehlbar) klassen.push("waehlbar");
    if (o.gewaehlt) klassen.push("gewaehlt");
    k.className = klassen.join(" ");
    if (o.pos !== undefined && o.pos !== null) k.dataset.pos = String(o.pos);
    if (o.aria) k.setAttribute("aria-label", o.aria);
    if (o.title) k.title = o.title;
    if (o.pos !== undefined && o.pos !== null) {
      const nr = document.createElement("span");
      nr.className = "karteNr";
      nr.textContent = String(o.pos + 1);
      k.appendChild(nr);
    }
    if (o.leer) {
      const t = document.createElement("span");
      t.className = "karteLeerText";
      t.textContent = "leer";
      k.appendChild(t);
    } else if (!o.offen) {
      const r = document.createElement("span");
      r.className = "karteRueck";
      r.textContent = o.rueckText || "CABO";
      k.appendChild(r);
      if (o.bekannt) {
        const m = document.createElement("span");
        m.className = "karteMarke";
        m.textContent = "gemerkt";
        k.appendChild(m);
      }
    } else {
      const h = document.createElement("div");
      h.className = "karteHaupt";
      const w = document.createElement("span");
      w.className = "karteWert";
      w.textContent = String(o.wert);
      h.appendChild(w);
      if (akt) {
        const a = document.createElement("span");
        a.className = "karteAktion";
        const n = document.createElement("span");
        n.className = "karteAktionName";
        n.textContent = akt.name;
        const t = document.createElement("span");
        t.className = "karteAktionText";
        t.textContent = akt.text;
        a.append(n, t);
        h.appendChild(a);
      }
      k.appendChild(h);
    }
    if (o.onClick) k.addEventListener("click", o.onClick);
    return k;
  }

  function badge(text, klasse) {
    const b = document.createElement("span");
    b.className = "badge" + (klasse ? " " + klasse : "");
    b.textContent = text;
    return b;
  }

  // ------------------------------------------------------------ Zeichnen
  function zeichne() {
    const s = sicht();
    if (!s) return;
    const dran = s.spieler[s.zug];
    const ichS = s.spieler[meinSitz()] || s.spieler[0];
    const ichAnschauen = online ? (Number(ichS.anschauen) || 0) : (g && g.spieler[ICH] ? g.spieler[ICH].anschauen : 0);
    const offen = s.phase === "wertung" || s.phase === "ende";
    el.kopfName.textContent = s.phase === "ende" ? "Partie beendet"
      : s.phase === "wertung" ? "Runde gewertet"
      : s.phase === "anschauen" ? "Karten ansehen"
      : s.zug === ICH ? "Du bist dran" : dran.name + " ist dran";
    el.kopfStatus.textContent = s.phase === "anschauen" ? "Runde " + s.runde + " · zwei Karten ansehen"
      : s.phase === "wertung" ? "Runde " + s.runde + " · gewertet"
      : s.phase === "ende" ? "Endstand"
      : "Runde " + s.runde + " · " + ichS.punkte + " Punkte"
        + (s.caboVon >= 0 ? " · Cabo: noch " + s.rest + (s.rest === 1 ? " Zug" : " Züge") : " · Stapel " + s.stapel);
    el.runde.textContent = String(s.runde || 1);

    // Mitspieler
    el.gegner.innerHTML = "";
    el.gegner.dataset.anzahl = String(Math.max(0, s.spieler.length - 1));
    for (const p of s.spieler) {
      if (p.sitz === ICH) continue;
      const box = document.createElement("div");
      box.className = "gegner" + (p.zug && s.phase === "aktiv" ? " dran" : "") + (s.caboVon === p.sitz ? " cabo" : "");
      const kopf = document.createElement("div");
      kopf.className = "gegnerKopf";
      const nm = document.createElement("span");
      nm.className = "gegnerName";
      nm.textContent = p.name;
      kopf.appendChild(nm);
      if (p.zug && s.phase === "aktiv") kopf.appendChild(badge("am Zug"));
      if (s.caboVon === p.sitz) kopf.appendChild(badge("CABO", "cabo"));
      const pt = document.createElement("span");
      pt.className = "gegnerPunkte";
      pt.textContent = p.punkte + " P";
      kopf.appendChild(pt);
      const re = document.createElement("div");
      re.className = "gegnerKarten";
      for (const k of p.karten) {
        const waehlbar = s.phase === "aktiv" && s.meinZug && !!s.gezogen && (
          (modus === "spy" && !k.leer && !k.offen) ||
          (modus === "swap" && swapA !== null && !k.leer)
        );
        const gewaehlt = !!(swapZ && swapZ.sitz === p.sitz && swapZ.pos === k.pos);
        const aria = k.leer ? "Karte von " + p.name + ", Platz " + (k.pos + 1) + ", leer"
          : beschreibeKarte("Karte von " + p.name, k.pos, k, k.offen, k.offen ? k.wert : null);
        if (k.leer) {
          re.appendChild(baueKarte({ tag: "div", leer: true, pos: k.pos, extra: "mini", aria }));
        } else {
          re.appendChild(baueKarte({
            tag: "button", wert: k.offen ? k.wert : null, offen: k.offen,
            bekannt: !k.offen && k.wert !== null, pos: k.pos, extra: "mini",
            waehlbar, gewaehlt, aria,
            title: k.offen ? null : (k.wert !== null ? "Gemerkte Karte – Wert nur im Kopf" : "Verdeckte Karte"),
            onClick: () => gegnerKlick(p.sitz, k.pos)
          }));
        }
      }
      box.append(kopf, re);
      el.gegner.appendChild(box);
    }

    // Stapel
    el.stapelZahl.textContent = String(s.stapel);
    el.stapelBild.className = "stapelFlaeche" + (s.stapel === 0 ? " leer" : "");
    el.stapelBild.innerHTML = "";
    const st = document.createElement("span");
    st.textContent = s.stapel === 0 ? "Leer" : "CABO";
    el.stapelBild.appendChild(st);
    el.stapelBild.setAttribute("aria-label", s.stapel === 0 ? "Nachziehstapel leer" : "Nachziehstapel, " + s.stapel + " Karten");
    el.ablageBild.innerHTML = "";
    if (s.ablageOben === null) {
      el.ablageBild.appendChild(baueKarte({ tag: "div", leer: true, extra: "stapelLeer", aria: "Ablagestapel leer" }));
    } else {
      const a = aktionFuer(s.ablageOben);
      const card = baueKarte({
        tag: "div", wert: s.ablageOben, offen: true, aria: "Ablage oben: " + s.ablageOben + (a ? ", " + a.name + " – " + a.text : "")
      });
      el.ablageBild.appendChild(card);
    }
    el.chip.innerHTML = "";
    const chipAktiv = !!(s.gezogen && s.gezogen.wert !== undefined && s.meinZug);
    if (chipAktiv) {
      const lab = document.createElement("span");
      lab.className = "gezogenLabel";
      lab.textContent = s.gezogen.quelle === "ablage" ? "Von der Ablage" : "Gezogen";
      const card = baueKarte({ tag: "div", wert: s.gezogen.wert, offen: true, aria: "Gezogene Karte: " + s.gezogen.wert });
      card.draggable = true;
      card.title = "Karte auf eine eigene Karte ziehen oder unten eine Aktion wählen.";
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", "karte");
        e.dataTransfer.effectAllowed = "move";
      });
      el.chip.append(lab, card);
    }
    el.notiz.textContent = fehlerText || s.note || "";

    // Eigene Auslage
    el.ichName.textContent = ichS.name + (s.meinZug && s.phase === "aktiv" ? " · am Zug" : "");
    el.ichPunkte.textContent = ichS.punkte + " Punkte";
    el.meine.innerHTML = "";
    const me = meinSitz();
    for (const h of s.hand) {
      const blickEintrag = aufgedeckt[me + ":" + h.pos];
      const blickAktiv = !!(blickEintrag && blickEintrag.bis > Date.now() && blickEintrag.wert !== null);
      const bekannterWert = (h.wert !== null && h.wert !== undefined) ? h.wert : (blickAktiv ? blickEintrag.wert : null);
      const sichtbar = (((offen || h.offen) && h.wert !== null && h.wert !== undefined) || blickAktiv) && bekannterWert !== null;
      const verdecktBekannt = !h.leer && !sichtbar && bekannterWert !== null;
      let waehlbar = false;
      if (s.phase === "anschauen") waehlbar = !h.leer && (h.wert === null || h.wert === undefined) && ichAnschauen < (R.BLICK || 2);
      else if (s.phase === "aktiv" && s.meinZug) {
        if (modus === "peek") waehlbar = !h.leer && !h.offen;
        else if (modus === "swap" || modus === "satz" || modus === "tauschen") waehlbar = !h.leer;
        else if (!modus && s.mussTauschen) waehlbar = !h.leer;
      }
      const gewaehlt = (modus === "satz" && auswahl.includes(h.pos)) || (modus === "swap" && swapA === h.pos);
      let aria = "Dein Platz " + (h.pos + 1);
      if (h.leer) aria += ", leer";
      else if (sichtbar) {
        const a = aktionFuer(bekannterWert);
        aria += ", offen " + bekannterWert + (a ? ", " + a.name + " – " + a.text : "");
      } else {
        aria += ", verdeckt" + (verdecktBekannt ? ", gemerkt" : "");
        if (s.phase === "anschauen" && (h.wert === null || h.wert === undefined)) aria += " – antippen zum Ansehen";
      }
      let k;
      if (h.leer) {
        k = baueKarte({ tag: "div", leer: true, pos: h.pos, extra: "platz", aria });
      } else {
        k = baueKarte({
          tag: "button", wert: sichtbar ? bekannterWert : null, offen: sichtbar,
          bekannt: verdecktBekannt, pos: h.pos, extra: "platz", waehlbar, gewaehlt, aria,
          title: sichtbar ? null : (verdecktBekannt ? "Gemerkte Karte – Wert nur im Kopf" : "Noch unbekannt"),
          onClick: () => meineKlick(h.pos)
        });
        k.draggable = s.phase === "aktiv" && s.meinZug && modus === "satz";
        k.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", "k" + h.pos);
          e.dataTransfer.effectAllowed = "move";
        });
        k.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        });
        k.addEventListener("drop", (e) => ablegen(e, h.pos));
      }
      el.meine.appendChild(k);
    }
    leiste(s);
    if (window.Kartensound) Kartensound.zug(zugSchluessel(s));
  }

  // Klang-Schlüssel: ändert sich nur mit einem echten Zug, nicht mit Auswahl oder Anzeige.
  // Die Anschau-Phase (Startkarten ansehen) zählt nicht als Zug.
  function zugSchluessel(s) {
    if (!s || s.status === "invited" || s.phase === "anschauen") return "";
    const spieler = Array.isArray(s.spieler) ? s.spieler : [];
    return [s.phase || "", s.runde || 0, s.zug, s.start,
      spieler.map(function (p) { return p.anzahl + "/" + p.caboRufe; }).join(","),
      s.stapel || 0, s.ablageAnzahl || 0,
      s.ablageOben === null || s.ablageOben === undefined ? "-" : s.ablageOben,
      s.caboVon, s.rest || 0, s.gezogen ? (s.gezogen.quelle || "x") : "-",
      s.note || ""].join("|");
  }

  // ------------------------------------------------------------ Leiste
  function knopf(text, fn, klasse, gesperrt, titel) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    if (gesperrt) b.disabled = true;
    if (titel) b.title = titel;
    if (fn) b.addEventListener("click", fn);
    el.knoepfe.appendChild(b);
    return b;
  }

  function zielMoeglich(s, art) {
    if (art === "peek") return s.hand.some(h => !h.leer && !h.offen);
    if (art === "spy") return s.spieler.some(p => p.sitz !== ICH && p.karten.some(k => !k.leer && !k.offen));
    if (art === "swap") return s.hand.some(h => !h.leer) && s.spieler.some(p => p.sitz !== ICH && p.karten.some(k => !k.leer));
    return false;
  }

    function ziehenAktion() {
    if (online) return onlineAktion("ziehen");
    reagiere(R.ziehen(g, ICH));
  }
  function ablageAktion() {
    if (online) return onlineAktion("ablage");
    reagiere(R.vonAblage(g, ICH));
  }
  function caboAktion() {
    if (online) return onlineAktion("cabo");
    reagiere(R.cabo(g, ICH));
  }
  function zurueckAktion() {
    if (online) return onlineAktion("zurueck");
    reagiere(R.zurueck(g, ICH));
  }
  function abwerfenAktion() {
    if (online) return onlineAktion("abwerfen");
    reagiere(R.abwerfen(g, ICH));
  }
  function satzAktion() {
    if (online) return onlineAktion("satz", { plaetze: auswahl.slice() });
    reagiere(R.satz(g, ICH, auswahl.slice()));
  }
  function tauschenAktion(pos) {
    if (online) return onlineAktion("tauschen", { pos: pos });
    reagiere(R.tauschen(g, ICH, pos));
  }
  function swapBestaetigen() {
    if (!swapZ || swapA === null) return;
    if (online) return onlineAktion("aktion", { art: "swap", ziel: swapZ.sitz, pos: swapA, pos2: swapZ.pos });
    reagiere(R.aktion(g, ICH, "swap", swapZ.sitz, swapA, swapZ.pos));
  }

  function leiste(s) {
    el.hinweis.textContent = "";
    el.knoepfe.innerHTML = "";

    if (s.phase === "anschauen") {
      const gesehen = online ? (Number(s.spieler[meinSitz()].anschauen) || 0) : (g && g.spieler[ICH] ? g.spieler[ICH].anschauen : 0);
      el.hinweis.textContent = gesehen >= 2
        ? "Du hast deine zwei Karten gesehen. Warte auf die anderen …"
        : "Schau dir zwei deiner Karten an (" + gesehen + "/2). Tippe eine verdeckte Karte an.";
      return;
    }
    if (s.phase !== "aktiv") {
      el.hinweis.textContent = "Runde beendet.";
      return;
    }
    if (!s.meinZug) {
      el.hinweis.textContent = s.spieler[s.zug].name + " überlegt …";
      knopf("Bitte warten", null, "leise", true);
      return;
    }
    if (!s.gezogen) {
      el.hinweis.textContent = "Du bist dran: Karte ziehen, offene Ablage nehmen oder Cabo ansagen.";
      knopf("Karte ziehen", ziehenAktion, "gold");
      knopf("Ablage nehmen" + (s.ablageOben !== null ? " (" + s.ablageOben + ")" : ""),
        ablageAktion, "", s.ablageOben === null,
        s.ablageOben === null ? "Der Ablagestapel ist leer." : "Oberste Ablagekarte nehmen und gegen eine eigene Karte tauschen.");
      knopf("CABO ansagen", caboAktion, "cabo", !s.darfCabo);
      return;
    }
    const w = s.gezogen.wert;
    const akt = aktionFuer(w);
    if (modus === "satz") {
      el.hinweis.textContent = "Wähle zwei oder mehr eigene Karten mit gleichem Wert. Stimmen sie nicht überein, bleiben sie offen liegen und die gezogene Karte kommt dazu.";
      knopf("Satz tauschen (" + auswahl.length + ")", satzAktion, "gold", auswahl.length < 2);
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (s.gezogen.quelle === "ablage") {
      el.hinweis.textContent = "Wähle eine eigene Karte für die " + w + ". Sie bleibt offen liegen. Oder tausche einen Satz gleicher Karten.";
      knopf("Satz tauschen", () => { modus = "satz"; auswahl = []; swapA = null; swapZ = null; zeichne(); });
      knopf("Zurücklegen", zurueckAktion, "leise");
      return;
    }
    if (modus === "tauschen") {
      el.hinweis.textContent = "Wähle die eigene Karte, die du mit der gezogenen " + w + " ersetzen möchtest.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "peek") {
      el.hinweis.textContent = "PEEK: Wähle eine eigene verdeckte Karte zum Ansehen.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "spy") {
      el.hinweis.textContent = "SPY: Wähle eine verdeckte Karte eines Gegners.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "swap") {
      if (swapZ) {
        el.hinweis.textContent = "Beide Karten sind gewählt. Der Tausch ist blind – keine Karte wird aufgedeckt.";
        knopf("Tauschen", swapBestaetigen, "gold");
      } else if (swapA !== null) {
        el.hinweis.textContent = "Jetzt eine Karte eines Gegners wählen. Getauscht wird blind.";
      } else {
        el.hinweis.textContent = "Wähle zuerst eine eigene Karte, danach eine gegnerische.";
      }
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    el.hinweis.textContent = "Gezogen: " + w + (akt ? " · " + akt.name + ": " + akt.text : "")
      + ". Behalten, Satz nutzen" + (akt ? ", Aktion nutzen" : "") + " oder ablegen?";
    knopf("Karte behalten", () => { modus = "tauschen"; auswahl = []; swapA = null; swapZ = null; zeichne(); }, "gold");
    knopf("Satz", () => { modus = "satz"; auswahl = []; swapA = null; swapZ = null; zeichne(); });
    if (akt) {
      const moeglich = zielMoeglich(s, akt.art);
      const titel = moeglich ? akt.name + ": " + akt.text
        : akt.art === "peek" ? "Keine verdeckte eigene Karte vorhanden."
        : akt.art === "spy" ? "Keine verdeckte gegnerische Karte vorhanden."
        : "Kein gültiges Tauschziel vorhanden.";
      knopf(akt.name + " nutzen", () => {
        if (akt.art === "peek") { modus = "peek"; swapA = null; swapZ = null; }
        else if (akt.art === "spy") { modus = "spy"; swapA = null; swapZ = null; }
        else { modus = "swap"; swapA = null; swapZ = null; }
        zeichne();
      }, "aktion", !moeglich, titel);
      if (!moeglich) el.hinweis.textContent += " (" + akt.name + " nicht möglich: keine verdeckte Zielkarte.)";
    }
    knopf("Abwerfen", abwerfenAktion, "leise");
  }

  function abbrechen() {
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; zeichne();
  }

  // ------------------------------------------------------------ Eingaben
  function ablegen(e, ziel) {
    if (!g) return;
    e.preventDefault();
    const daten = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || "";
    const s = sicht();
    if (!s || s.phase !== "aktiv" || !s.meinZug) return;
    if (modus === "satz") {
      if (daten.charAt(0) !== "k") return;
      const von = Number(daten.slice(1));
      if (!s.hand[von] || s.hand[von].leer) return;
      if (!auswahl.includes(von)) auswahl.push(von);
      if (!auswahl.includes(ziel)) auswahl.push(ziel);
      zeichne();
      return;
    }
    if (daten === "karte" && s.hand[ziel] && !s.hand[ziel].leer) {
      tauschenAktion(ziel);
    }
  }

  function meineKlick(pos) {
    const s = sicht();
    if (!s) return;
    const me = meinSitz();
    const h = s.hand[pos];
    if (!h || h.leer) return;
    const blick = aufgedeckt[me + ":" + pos];
    if (blick && blick.bis > Date.now()) return;
    if (s.phase === "anschauen") {
      if (h.wert !== null && h.wert !== undefined) return; // diese Karte wurde schon angesehen
      if (online) { onlineAktion("anschauen", { pos: pos }); return; }
      reagiere(R.anschauen(g, ICH, pos));
      return;
    }
    if (s.phase !== "aktiv" || !s.meinZug) return;
    if (modus === "satz") {
      const i = auswahl.indexOf(pos);
      if (i >= 0) auswahl.splice(i, 1); else auswahl.push(pos);
      zeichne();
      return;
    }
    if (modus === "peek") {
      if (h.offen) return;
      if (online) { onlineAktion("aktion", { art: "peek", ziel: -1, pos: pos, pos2: -1 }); return; }
      reagiere(R.aktion(g, ICH, "peek", -1, pos, -1));
      return;
    }
    if (modus === "swap") {
      swapA = pos; swapZ = null; zeichne();
      return;
    }
    if (modus === "tauschen" || s.mussTauschen) {
      tauschenAktion(pos);
    }
  }

  function gegnerKlick(sitz, pos) {
    const s = sicht();
    if (!s || s.phase !== "aktiv" || !s.meinZug || !s.gezogen) return;
    const p = s.spieler[sitz];
    if (!p) return;
    const k = p.karten[pos];
    if (!k || k.leer) return;
    if (modus === "spy") {
      if (k.offen) return;
      if (online) { onlineAktion("aktion", { art: "spy", ziel: sitz, pos: pos, pos2: -1 }); return; }
      reagiere(R.aktion(g, ICH, "spy", sitz, pos, -1));
      return;
    }
    if (modus === "swap" && swapA !== null) {
      swapZ = { sitz, pos };
      zeichne();
    }
  }

  // ------------------------------------------------------------ Reaktionen / Blätter
  function reagiere(r) {
    if (!r) return;
    if (!r.ok) { fehlerText = r.fehler; zeichne(); return; }
    fehlerText = "";
    modus = null; auswahl = []; swapA = null; swapZ = null;
    if (r.zeigen && r.zeigen.art === "start") {
      startBlickZeigen(r.zeigen, ICH);
    } else {
      zeichne();
      if (r.zeigen) zeigeKarten(r.zeigen);
    }
    planen();
  }

  function kartenBlattSchliessen() {
    el.blatt.hidden = true;
    zeichne();
    planen();
  }

  function zeigeKarten(z) {
    el.blattInhalt.innerHTML = "";
    if (z.art === "satzFalsch") {
      const h2 = document.createElement("h2");
      h2.textContent = "Kein Satz";
      el.blattInhalt.appendChild(h2);
      const p = document.createElement("p");
      p.textContent = "Die aufgedeckten Karten " + z.karten.map(k => k.wert).join(", ") + " sind nicht gleich. Sie bleiben offen an ihrem Platz.";
      el.blattInhalt.appendChild(p);
      const zeile = document.createElement("div");
      zeile.className = "kartenZeile";
      for (const k of z.karten) {
        const s = document.createElement("span");
        s.className = "kleineKarte " + wertKlasse(k.wert);
        s.textContent = String(k.wert);
        zeile.appendChild(s);
      }
      const plus = document.createElement("span");
      plus.className = "kleineKarte wert-hoch";
      plus.textContent = String(z.neu);
      zeile.appendChild(plus);
      if (z.extra) {
        const verdeckt = document.createElement("span");
        verdeckt.className = "kleineKarte leerKarte";
        verdeckt.textContent = "?";
        zeile.appendChild(verdeckt);
      }
      el.blattInhalt.appendChild(zeile);
      const p2 = document.createElement("p");
      p2.textContent = "Die " + z.neu + " kommt ans Ende deiner Reihe"
        + (z.quelle === "ablage" ? " (offen)" : " (verdeckt)")
        + (z.extra ? ", dazu eine verdeckte Karte vom Stapel." : ".");
      el.blattInhalt.appendChild(p2);
      const p3 = document.createElement("p");
      p3.className = "blattHinweis";
      p3.textContent = "Dein Zug ist vorbei.";
      el.blattInhalt.appendChild(p3);
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const b = document.createElement("button");
      b.type = "button"; b.id = "blattZu"; b.className = "knopf gold"; b.textContent = "Weiter";
      b.addEventListener("click", kartenBlattSchliessen);
      knoepfe.appendChild(b);
      el.blattInhalt.appendChild(knoepfe);
      el.blatt.hidden = false;
      return;
    }
    let kopf = "Deine Karte", text = "Platz " + (z.pos + 1) + " · merken und verdeckt liegen lassen.";
    if (z.art === "peek") {
      kopf = "PEEK";
      text = "Deine Karte auf Platz " + (z.pos + 1) + " · nur du siehst sie.";
    } else if (z.art === "spy") {
      kopf = "SPY";
      const sJetzt = sicht();
      const zielName = sJetzt && sJetzt.spieler[z.ziel] ? sJetzt.spieler[z.ziel].name : "Mitspieler";
      text = "Bei " + zielName + ", Platz " + (z.pos + 1) + " · nur du siehst sie.";
    }
    const h2 = document.createElement("h2");
    h2.textContent = kopf;
    el.blattInhalt.appendChild(h2);
    const rahmen = document.createElement("div");
    rahmen.className = "zeigeRahmen";
    const wrap = document.createElement("div");
    wrap.className = "modalKarte";
    wrap.appendChild(baueKarte({ tag: "div", wert: z.wert, offen: true, aria: "Aufgedeckte Karte: " + z.wert }));
    rahmen.appendChild(wrap);
    el.blattInhalt.appendChild(rahmen);
    const p = document.createElement("p");
    p.className = "zeigeText";
    p.textContent = text;
    el.blattInhalt.appendChild(p);
    const hin = document.createElement("p");
    hin.className = "blattHinweis";
    hin.textContent = "Diese Karte bleibt verdeckt. Nach dem Schließen nur noch als „gemerkt“ markiert.";
    el.blattInhalt.appendChild(hin);
    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const b = document.createElement("button");
    b.type = "button"; b.id = "blattZu"; b.className = "knopf gold"; b.textContent = "Gemerkt";
    b.addEventListener("click", kartenBlattSchliessen);
    knoepfe.appendChild(b);
    el.blattInhalt.appendChild(knoepfe);
    el.blatt.hidden = false;
  }

  // ------------------------------------------------------------ Bots
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (online) {
      const sJetzt = sicht();
      if (sJetzt && (sJetzt.phase === "wertung" || sJetzt.phase === "ende")) zeigeErgebnis();
      return;
    }
    if (!g) return;
    if (!el.blatt.hidden) return;
    if (g.phase === "wertung" || g.phase === "ende") { zeigeErgebnis(); return; }
    if (g.phase === "anschauen") {
      const b = g.spieler.findIndex(p => p.bot && p.anschauen < 2);
      if (b >= 0) timer = setTimeout(() => {
        timer = 0;
        if (!g || g.phase !== "anschauen") return;
        const a = B.entscheide(g, b);
        if (a && a.art === "anschauen") R.anschauen(g, b, a.pos);
        zeichne();
        planen();
      }, 300);
      return;
    }
    if (g.phase === "aktiv" && g.spieler[g.zug].bot) {
      timer = setTimeout(botZug, 620);
    }
  }

  function botZug() {
    timer = 0;
    if (!g || g.phase !== "aktiv" || !g.spieler[g.zug].bot) return;
    const sitz = g.zug;
    const a = B.entscheide(g, sitz);
    let r = B.ausfuehren(g, sitz, a);
    if (!r || !r.ok) {
      // Notfall: eine einfache, immer erlaubte Aktion, damit der Takt nicht stehen bleibt.
      const s = R.sicht(g, sitz);
      if (g.gezogen) {
        if (g.gezogen.quelle === "ablage") {
          const ziel = s.hand.find(h => !h.leer);
          if (ziel) r = R.tauschen(g, sitz, ziel.pos);
        } else {
          r = R.abwerfen(g, sitz);
        }
      } else if (s.darfCabo) {
        r = R.cabo(g, sitz);
      } else if (g.deck.length > 0) {
        r = R.ziehen(g, sitz);
      } else {
        r = R.werten(g, "stapel");
      }
      if (!r || !r.ok) fehlerText = "Der Computer kommt nicht weiter: " + (r && r.fehler ? r.fehler : "unbekannt");
    }
    zeichne();
    planen();
  }

  // ------------------------------------------------------------ Wertung
  function regelnKnopf() {
    const b = document.createElement("button");
    b.type = "button"; b.className = "knopf leise"; b.textContent = "? Regeln";
    b.addEventListener("click", () => { el.hilfe.hidden = false; });
    return b;
  }

  function zeigeErgebnis() {
    if (ergebnisOffen) return;
    const s = sicht();
    if (!s || (s.phase !== "wertung" && s.phase !== "ende")) return;
    ergebnisOffen = true;
    const fertig = s.phase === "ende";
    el.blattInhalt.innerHTML = "";
    const h2 = document.createElement("h2");
    h2.textContent = fertig ? "Partie beendet" : "Runde " + s.runde + " gewertet";
    el.blattInhalt.appendChild(h2);
    const note = document.createElement("p");
    note.textContent = s.note || "";
    el.blattInhalt.appendChild(note);
    const tabelle = document.createElement("table");
    tabelle.id = "ergebnisTabelle";
    const kopf = document.createElement("tr");
    for (const [text, klasse] of [["Spieler", ""], ["Karten", ""], ["Summe", "zahl"], ["Runde", "zahl"], ["Gesamt", "zahl"]]) {
      const th = document.createElement("th");
      th.textContent = text;
      if (klasse) th.className = klasse;
      kopf.appendChild(th);
    }
    tabelle.appendChild(kopf);
    s.spieler.forEach((p, i) => {
      const tr = document.createElement("tr");
      if (i === meinSitz()) tr.className = "ich";
      if (s.rundenSieger.indexOf(i) >= 0) tr.classList.add("sieger");
      const name = document.createElement("td");
      name.textContent = p.name + (s.caboVon === i ? " ★" : "") + (s.rundenSieger.indexOf(i) >= 0 ? " · Runde" : "");
      const karten = document.createElement("td");
      const zeile = document.createElement("span");
      zeile.className = "kartenZeile";
      const werte = (p.karten || []).map((k) => k.leer ? null : (k.wert === undefined ? null : k.wert));
      for (const w of werte) {
        const k = document.createElement("span");
        k.className = "kleineKarte" + (w === null ? " leerKarte" : " " + wertKlasse(w));
        k.textContent = w === null ? "–" : String(w);
        const akt = w === null ? null : aktionFuer(w);
        if (akt) k.title = akt.name + " – " + akt.text;
        zeile.appendChild(k);
      }
      karten.appendChild(zeile);
      const summe = document.createElement("td"); summe.className = "zahl"; summe.textContent = String(R.summe(werte));
      const runde = document.createElement("td"); runde.className = "zahl"; runde.textContent = String(s.rundenPunkte[i] == null ? 0 : s.rundenPunkte[i]);
      const gesamt = document.createElement("td"); gesamt.className = "zahl"; gesamt.textContent = String(p.punkte);
      tr.append(name, karten, summe, runde, gesamt);
      tabelle.appendChild(tr);
    });
    el.blattInhalt.appendChild(tabelle);
    if (fertig) {
      const sieg = document.createElement("p");
      const b = document.createElement("b");
      b.textContent = "Sieger: " + s.sieger + ".";
      sieg.appendChild(b);
      el.blattInhalt.appendChild(sieg);
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const neu = document.createElement("button");
      neu.type = "button"; neu.id = "neuePartie"; neu.className = "knopf gold"; neu.textContent = "Neue Partie starten";
      neu.addEventListener("click", () => {
        if (online) { neu.disabled = true; emit("neu", {}); return; }
        el.blatt.hidden = true; ergebnisOffen = false;
        starte();
      });
      if (online) {
        knoepfe.append(neu, regelnKnopf());
      } else {
        const zuStart = document.createElement("button");
        zuStart.type = "button"; zuStart.id = "zuStart"; zuStart.className = "knopf leise"; zuStart.textContent = "Einstellungen ändern";
        zuStart.addEventListener("click", () => {
          el.blatt.hidden = true; ergebnisOffen = false; g = null; el.start.hidden = false;
          aufgedecktLeeren(); startModus = "solo"; startbildschirmAktualisieren();
        });
        knoepfe.append(neu, regelnKnopf(), zuStart);
      }
      el.blattInhalt.appendChild(knoepfe);
    } else {
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const weiter = document.createElement("button");
      weiter.type = "button"; weiter.id = "naechsteRunde"; weiter.className = "knopf gold"; weiter.textContent = "Nächste Runde";
      weiter.addEventListener("click", () => {
        if (online) { weiter.disabled = true; emit("weiter", {}); return; }
        el.blatt.hidden = true; ergebnisOffen = false;
        aufgedecktLeeren();
        const r = R.weiter(g);
        if (!r.ok) fehlerText = r.fehler;
        zeichne();
        planen();
      });
      knoepfe.append(weiter, regelnKnopf());
      el.blattInhalt.appendChild(knoepfe);
    }
    el.blatt.hidden = false;
  }

  // ------------------------------------------------------------ Start / Einzelspieler
  function starte() {
    if (timer) { clearTimeout(timer); timer = 0; }
    online = false; onlineInfo = null; onlineStand = null; onlineSicht = null; ICH = 0;
    aufgedecktLeeren(); blickGesehen = new Set(); blickRunde = -1; letztesEreignis = "";
    const name = ($("name").value || MENSCH_NAME).trim().slice(0, 14) || MENSCH_NAME;
    const namen = [name];
    const boten = botNamenZiehen(Math.max(0, spielerZahl - 1), [name]);
    for (let i = 0; i < spielerZahl - 1; i++) namen.push(boten[i] || MENSCH_NAME);
    g = R.neuesSpiel({ namen, bots: namen.map((_, i) => i > 0), stufe });
    if (window.Kartensound) Kartensound.mischen();
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; ergebnisOffen = false;
    el.blatt.hidden = true;
    el.start.hidden = true;
    zeichne();
    planen();
  }

  // ------------------------------------------------------------ Online-Sicht
  function baueOnlineSicht(roh, mein) {
    const liste = Array.isArray(roh.spieler) ? roh.spieler : [];
    const s = Object.assign({}, roh);
    s.sitz = mein; s.ich = mein;
    s.meinZug = !!roh.meinZug;
    s.hand = Array.isArray(roh.hand) ? roh.hand.map((k) => Object.assign({}, k)) : [];
    s.spieler = liste.map((p, i) => {
      const kopie = Object.assign({}, p);
      kopie.sitz = Number.isInteger(p.sitz) ? p.sitz : i;
      kopie.bot = false;
      kopie.anschauen = Number(p.anschauen) || 0;
      kopie.karten = Array.isArray(p.karten) ? p.karten.map((k) => Object.assign({}, k)) : [];
      return kopie;
    });
    s.rundenPunkte = Array.isArray(roh.rundenPunkte) ? roh.rundenPunkte.slice() : [];
    s.rundenSieger = Array.isArray(roh.rundenSieger) ? roh.rundenSieger.slice() : [];
    s.gezogen = roh.gezogen ? Object.assign({}, roh.gezogen) : null;
    s.status = roh.status || (roh.phase === "ende" ? "finished" : "active");
    s.note = roh.note || roh.notiz || "";
    return s;
  }

  function standUebernehmen(daten) {
    if (!online) return fehler("aktion-nicht-erlaubt");
    const d = (daten && typeof daten === "object") ? daten : {};
    const roh = d.spiel || null;
    onlineStand = roh;
    if (!roh) {
      onlineSicht = null; g = null; ICH = 0;
      ergebnisOffen = false; el.blatt.hidden = true; el.start.hidden = false;
      aufgedecktLeeren(); blickGesehen = new Set(); blickRunde = -1; letztesEreignis = "";
      if (timer) { clearTimeout(timer); timer = 0; }
      startModus = "online"; wahl(el.wahlModus, "m", "online");
      startbildschirmAktualisieren();
      return ok();
    }
    const meineId = (onlineInfo && onlineInfo.id) || (d.ich && d.ich.id) || "";
    const liste = Array.isArray(roh.spieler) ? roh.spieler : [];
    const mein = liste.findIndex((p) => p && p.id === meineId);
    if (roh.status === "invited") {
      onlineSicht = null; g = null; ICH = 0;
      ergebnisOffen = false; el.blatt.hidden = true; el.start.hidden = false;
      aufgedecktLeeren(); blickGesehen = new Set(); blickRunde = -1; letztesEreignis = "";
      if (timer) { clearTimeout(timer); timer = 0; }
      startModus = "online"; wahl(el.wahlModus, "m", "online");
      startbildschirmAktualisieren();
      return ok();
    }
    if (mein < 0) {
      // Kein Sitzplatz: keine private Sicht, keine fremden Karten.
      onlineSicht = null; g = null; ICH = 0;
      ergebnisOffen = false; el.blatt.hidden = true; el.start.hidden = false;
      startModus = "online"; wahl(el.wahlModus, "m", "online");
      startbildschirmAktualisieren("Du sitzt nicht an diesem Tisch.");
      return ok();
    }
    ICH = mein;
    onlineSicht = baueOnlineSicht(roh, mein);
    const neueRunde = onlineSicht.runde !== blickRunde;
    if (neueRunde) {
      blickRunde = onlineSicht.runde;
      blickGesehen = new Set();
      aufgedecktLeeren();
      ergebnisOffen = false; el.blatt.hidden = true;
    }
    let ereignis = null;
    if (onlineSicht.ereignis) {
      const key = JSON.stringify(onlineSicht.ereignis);
      if (key !== letztesEreignis) { letztesEreignis = key; ereignis = onlineSicht.ereignis; }
    } else {
      letztesEreignis = "";
    }
    if (onlineSicht.blick && onlineSicht.blick.art === "start") {
      const z = onlineSicht.blick;
      const schluessel = onlineSicht.runde + "|" + z.art + "|" + z.pos + "|" + z.wert;
      if (!blickGesehen.has(schluessel)) {
        blickGesehen.add(schluessel);
        startBlickZeigen(z, mein, true);
      }
    }
    el.start.hidden = true;
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = "";
    zeichne();
    if (ereignis) zeigeKarten(ereignis);
    if (onlineSicht.phase === "wertung" || onlineSicht.phase === "ende") zeigeErgebnis();
    return ok();
  }

  // ------------------------------------------------------------ Schnittstelle 2.0
  function einstellungen() {
    return {
      version: VERSION,
      modi: ["solo", "online"], modus: online ? "online" : startModus,
      stufe: stufe, stufen: ["leicht", "mittel", "schwer"],
      spielerzahl: spielerZahl, spielerzahlen: [2, 3, 4],
      stil: stilAktuell(), stile: STIL_LISTE.slice(), stilWahl: true
    };
  }

  function zustand() {
    const s = sicht();
    const basis = {
      version: VERSION, laeuft: !!(s && (s.phase === "aktiv" || s.phase === "anschauen")),
      pausiert: false, startbildschirm: !s, online: !!online,
      modus: online ? "online" : "solo", stufe: stufe,
      spielerzahl: online ? (s ? s.spieler.length : 0) : spielerZahl,
      status: s ? (s.status || (s.phase === "ende" ? "finished" : "active")) : (online ? "invited" : "start"),
      you: online ? (s ? s.sitz : -1) : ICH,
      stil: stilAktuell()
    };
    if (!s) return basis;
    basis.runde = s.runde; basis.zug = s.zug; basis.phase = s.phase; basis.note = s.note || "";
    basis.spieler = s.spieler.map((p, i) => ({
      id: p.id, name: p.name, punkte: p.punkte, anzahl: p.anzahl,
      anschauen: online ? (Number(p.anschauen) || 0) : (g && g.spieler[i] ? g.spieler[i].anschauen : 0),
      caboRufe: p.caboRufe, bot: false
    }));
    return basis;
  }

  function start(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    const konfig = konfiguration === undefined || konfiguration === null ? {} : konfiguration;
    if (typeof konfig !== "object" || Array.isArray(konfig)) return fehler("konfiguration-muss-objekt-sein");
    const erlaubt = ["modus", "stufe", "spielerzahl", "stil", "online", "name"];
    for (const feld in konfig) {
      if (!Object.prototype.hasOwnProperty.call(konfig, feld)) continue;
      if (erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (konfig.stil !== undefined) {
      const stilWert = stilSetzen(konfig.stil);
      if (!stilWert) return fehler("unbekannter-stil", { feld: "stil" });
      /* Reine Stilvorgabe (z. B. vom Connector): nur das Aussehen wechseln. */
      if (Object.keys(konfig).length === 1) return ok({ stil: stilWert, nurAnsicht: true });
    }
    if (konfig.online !== undefined) {
      if (!konfig.online || typeof konfig.online !== "object" || Array.isArray(konfig.online)) {
        return fehler("konfiguration-muss-objekt-sein");
      }
      online = true;
      onlineInfo = Object.assign({}, konfig.online);
      onlineStand = null; onlineSicht = null; g = null; ICH = 0;
      startModus = "online";
      modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; ergebnisOffen = false;
      aufgedecktLeeren(); blickGesehen = new Set(); blickRunde = -1; letztesEreignis = "";
      if (timer) { clearTimeout(timer); timer = 0; }
      el.blatt.hidden = true; el.start.hidden = false;
      startbildschirmAktualisieren();
      return ok({ modus: "online", stil: stilAktuell() });
    }
    if (konfig.modus !== undefined && ["solo", "lokal", "bot"].indexOf(konfig.modus) < 0) {
      return fehler("unbekannter-modus");
    }
    if (konfig.stufe !== undefined && ["leicht", "mittel", "schwer"].indexOf(konfig.stufe) < 0) {
      return fehler("unbekannte-stufe");
    }
    const anzahl = konfig.spielerzahl !== undefined ? Number(konfig.spielerzahl) : spielerZahl;
    if (!Number.isInteger(anzahl) || anzahl < 2 || anzahl > MAX_SPIELER) return fehler("spielerzahl-unzulaessig");
    if (online) { online = false; onlineInfo = null; onlineStand = null; onlineSicht = null; ICH = 0; }
    if (konfig.stufe !== undefined) { stufe = konfig.stufe; wahl($("wahlStufe"), "s", stufe); }
    if (konfig.spielerzahl !== undefined) { spielerZahl = anzahl; wahl($("wahlSpieler"), "n", anzahl); }
    if (konfig.name !== undefined) $("name").value = String(konfig.name).slice(0, 14) || "Du";
    startModus = "solo"; wahl(el.wahlModus, "m", "solo"); startbildschirmAktualisieren();
    starte();
    return ok({ modus: "solo", stufe: stufe, spielerzahl: spielerZahl, stil: stilAktuell() });
  }

  function aktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (daten === undefined) daten = {};
    if (daten === null || typeof daten !== "object" || Array.isArray(daten)) return fehler("daten-muessen-objekt-sein");
    if (name === "stand") return standUebernehmen(daten);
    if (name === "stil") {
      const s = stilSetzen(daten.stil);
      return s ? ok({ stil: s, nurAnsicht: true }) : fehler("unbekannter-stil", { feld: "stil" });
    }
    if (name === "startbildschirm") {
      if (online) onlineBeenden();
      g = null; ergebnisOffen = false; el.blatt.hidden = true; el.start.hidden = false;
      aufgedecktLeeren(); startModus = "solo"; startbildschirmAktualisieren();
      return ok();
    }
    return fehler("unbekannte-aktion");
  }

  window.Cabo = { version: VERSION, bereit: true, start: start, einstellungen: einstellungen, zustand: zustand, aktion: aktion };

  function wahl(box, attr, wert) {
    if (!box) return;
    for (const b of box.querySelectorAll("button")) b.classList.toggle("an", b.dataset[attr] === String(wert));
  }
  $("wahlSpieler").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    spielerZahl = Math.min(MAX_SPIELER, Math.max(2, Number(b.dataset.n) || 3));
    wahl($("wahlSpieler"), "n", spielerZahl);
  });
  $("wahlStufe").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    stufe = b.dataset.s; wahl($("wahlStufe"), "s", stufe);
  });
  if (el.wahlModus) {
    el.wahlModus.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const neu = b.dataset.m === "online" ? "online" : "solo";
      if (neu === "online") {
        if (online) onlineBeenden();
        startModus = "online";
        startbildschirmAktualisieren();
        return;
      }
      if (online) onlineBeenden();
      startModus = "solo";
      startbildschirmAktualisieren();
    });
  }
  $("los").addEventListener("click", () => {
    if (startModus === "online") { onlineStarten(); return; }
    starte();
  });
  $("hilfe").addEventListener("click", () => { el.hilfe.hidden = false; });
  $("startHilfe").addEventListener("click", () => { el.hilfe.hidden = false; });
  $("hilfeZu").addEventListener("click", () => { el.hilfe.hidden = true; });
  el.hilfe.addEventListener("click", (e) => { if (e.target === el.hilfe) el.hilfe.hidden = true; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !el.hilfe.hidden) el.hilfe.hidden = true;
  });

  if ($("name") && window.TGBotNamen && TGBotNamen.connectorName) {
    const cname = TGBotNamen.connectorName("");
    if (cname) $("name").value = cname;
  }
  startbildschirmAktualisieren();
  stilUebernehmen();
  if (window.TGStil && TGStil.beiWechsel) TGStil.beiWechsel(() => stilUebernehmen());
  bereit = true;
  zeichne();
})();
