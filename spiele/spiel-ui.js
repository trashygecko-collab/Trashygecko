/* Anzeige und Navigation der Spielseiten. Keine Netzwerk- oder Regelaktionen. */
(() => {
  "use strict";
  const name = document.currentScript.dataset.api;
  const api = () => window[name];
  const $ = sel => document.querySelector(sel);
  const alle = sel => Array.from(document.querySelectorAll(sel));
  const sichtbar = el => !!el?.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
  const imRahmen = window.parent !== window && (() => {
    try { return window.frameElement?.id === "spielRahmen"; } catch { return false; }
  })();
  document.documentElement.classList.toggle("tg-im-connector", imRahmen);
  if (imRahmen) {
    const sperre = () => Promise.reject(new DOMException("Vollbild steuert der Connector.", "NotAllowedError"));
    for (const P of [window.Element, window.HTMLElement]) {
      if (!P || !P.prototype) continue;
      for (const n of ["requestFullscreen", "webkitRequestFullscreen", "mozRequestFullScreen", "msRequestFullscreen"]) {
        if (n in P.prototype) { try { Object.defineProperty(P.prototype, n, { value: sperre, configurable: true, writable: true }); } catch (e) {} }
      }
    }
  }
  const start = $("#startbildschirm,#startBildschirm,#start-bildschirm,#startSchleier,#startScreen,#startOverlay,#startbereich,#startBild,#startwahl,#einrichtung,#screenStart,#modusAuswahl,#start,#menue,#setup,#auswahl");
  const ziel = start || $(".einrichten,.startbildschirm,.arcade-start,#controls,.start-panel");
  ziel?.classList.add("tg-einstieg");
  const text = el => (el?.textContent || "").trim().replace(/\s+/g," ");
  const aus = el => el?.setAttribute("data-tg-entfaellt","");
  const vollbildKennung = /vollbild|fullscreen|full-screen|fullBtn/i;
  function istVollbildKnopf(el) {
    if (!el || el.nodeType !== 1) return false;
    const kennung = `${el.id || ""} ${typeof el.className === "string" ? el.className : ""}`;
    if (vollbildKennung.test(kennung) || /(?:^|\s)btnVoll(?:$|\s)/.test(kennung) || /(?:^|\s)vb(?:$|\s)/i.test(kennung)) return true;
    const beschriftung = `${el.getAttribute("aria-label") || ""} ${el.title || ""}`;
    if (vollbildKennung.test(beschriftung)) return true;
    const textInhalt = text(el);
    return /^(?:[⛶⤢⤡]\s*)?(?:vollbild|fullscreen)\b/i.test(textInhalt) || /^[⛶⤢⤡]$/.test(textInhalt);
  }
  function sichtbaresKind(k, tiefe = 0) {
    if (!k || k.nodeType !== 1) return false;
    if (k.hasAttribute("data-tg-entfaellt") || k.hasAttribute("data-tg-vb-aus") || k.hasAttribute("data-tg-huelle") || k.hasAttribute("data-tg-vollbild-aus") || k.hidden) return false;
    const s = getComputedStyle(k);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") return false;
    const r = k.getBoundingClientRect();
    if (r.width > 0.5 && r.height > 0.5) return true;
    if (Array.from(k.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())) return true;
    if (tiefe >= 6) return false;
    return Array.from(k.children).some(c => sichtbaresKind(c, tiefe + 1));
  }
  function huellePruefen(el) {
    let h = el.parentElement, tiefe = 0;
    while (h && h !== document.body && h !== document.documentElement && tiefe < 3 && !h.matches?.("main,#app,.tg-einstieg")) {
      const kinder = Array.from(h.children).filter(sichtbaresKind);
      const eigenerText = Array.from(h.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (kinder.length || eigenerText) break;
      h.setAttribute("data-tg-entfaellt","");
      h.setAttribute("data-tg-vb-aus","1");
      h.setAttribute("data-tg-huelle","1");
      h = h.parentElement;
      tiefe++;
    }
  }
  function huellenAktualisieren() {
    if (!imRahmen) return;
    alle('[data-tg-huelle="1"]').forEach(h => {
      const kinder = Array.from(h.children).filter(sichtbaresKind);
      const eigenerText = Array.from(h.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (kinder.length || eigenerText) {
        h.removeAttribute("data-tg-entfaellt");
        h.removeAttribute("data-tg-vb-aus");
        h.removeAttribute("data-tg-huelle");
      }
    });
    alle('[data-tg-vollbild-aus="1"]').forEach(huellePruefen);
  }
  let huelleGeplant = false;
  function huelleSpater() {
    if (huelleGeplant || !imRahmen) return;
    huelleGeplant = true;
    setTimeout(() => { huelleGeplant = false; huellenAktualisieren(); }, 80);
  }
  const neu = (tag, inhalt) => {
    const el = document.createElement(tag);
    el.textContent = inhalt;
    return el;
  };

  // Nur Navigationsduplikate ausblenden. „Zug zurück“, Neustart und Aufgabe
  // haben eine andere Bedeutung und bleiben bedienbar.
  const navigation = /^(?:zum start(?: zurück)?|zurück zum (?:start|menü|spielmenü|hauptmenü|connector)|startseite|menü|hauptmenü|spielmenü|zur spielauswahl|zurück zur (?:übersicht|spielauswahl|spielhalle)|zur spieleübersicht|online (?:im|über den) connector(?: spielen)?|mitspieler im connector einladen|zurück zum startbildschirm|zurück zur startseite|zum menü|alle spiele|modi)$/i;
  function pruefeKnopf(el) {
    if (imRahmen && istVollbildKnopf(el)) {
      aus(el);
      el.setAttribute("data-tg-vollbild-aus","1");
      huellePruefen(el);
      return;
    }
    const titel = (text(el) || el.getAttribute("aria-label") || el.title || "").replace(/^[←‹◀☰⏸▶\s]+/u,"").trim();
    if (imRahmen && (["btnZurueck","verlassen"].includes(el.id) || navigation.test(titel) || /^(online (im|über den) connector|online gegen mitspieler)/i.test(titel))) aus(el);
    if (/^(pause|pausieren|spiel pausieren)(?:\s*\(p\))?$/i.test(titel)) aus(el);
    if (/^(weiter|fortsetzen|weiterspielen|resume)$/i.test(titel) && /pause/i.test(el.id)) {
      el.removeAttribute("data-tg-entfaellt");
      el.setAttribute("data-tg-weiter","");
    } else if (el.hasAttribute("data-tg-weiter")) el.removeAttribute("data-tg-weiter");
  }
  function knoepfe(root) {
    if (root.matches("button,a,[role=button]")) pruefeKnopf(root);
    root.querySelectorAll("button,a,[role=button]").forEach(pruefeKnopf);
  }
  knoepfe(document.body);
  new MutationObserver(liste => {
    for (const m of liste) {
      if (m.target.matches?.("button,a,[role=button]")) pruefeKnopf(m.target);
      if (m.type === "attributes") { huelleSpater(); continue; }
      for (const el of m.addedNodes) if (el.nodeType === 1 && (el.children.length || el.matches("button,a,[role=button]"))) knoepfe(el);
    }
    huelleSpater();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["aria-label","title","class","id"]});
  if (imRahmen) {
    // Einige Spiele blenden die eigene Stilwahl aus, sobald sie eine
    // Vorgabe des Rahmens erkennen. In der Startansicht bleibt sie verfügbar.
    if (ziel && ["TicTacToe","VierGewinnt","Mastermind","GoldMiner","PacMan"].includes(name)) {
      for (const b of ziel.querySelectorAll("button[data-stil]")) {
        for (let el = b.parentElement; el && el !== ziel; el = el.parentElement) {
          if (el.hidden || el.style.display === "none") el.classList.add("tg-stil-sichtbar");
        }
      }
    }
    const seitenTitel = document.title.toLocaleLowerCase("de");
    for (const h of alle("h1")) {
      const inhalt = text(h).toLocaleLowerCase("de");
      if (inhalt && seitenTitel.includes(inhalt) && !h.closest("dialog")) aus(h);
    }
    for (const el of alle("#modusWahl,.modus-knoepfe")) {
      if (el.querySelector('[data-modus="online"]') && el.querySelectorAll("button:not([data-modus=online])").length === 1) {
        aus(el.closest(".feld") || el);
      }
    }
  }

  const kurz = {
    Solitaer:"Wähle die Variante. Jede Variante hat eigene Ablage- und Zugregeln. Über Regeln im Spiel findest du die passenden Einzelheiten.",
    Kniffel:"Würfle bis zu dreimal und lege passende Würfel zur Seite. Trage am Ende des Zugs ein Ergebnis in ein freies Feld ein. Die höchste Summe gewinnt.",
    TicTacToe:"Setzt abwechselnd ein Zeichen in ein freies Feld. Drei eigene Zeichen in einer Reihe, Spalte oder Diagonale gewinnen.",
    VierGewinnt:"Wählt abwechselnd eine Spalte. Wer vier eigene Steine waagerecht, senkrecht oder diagonal verbindet, gewinnt.",
    Mastermind:"Errate die geheime Farbreihe. Nutze die Hinweise zu richtigen Farben und Positionen für den nächsten Versuch.",
    Memory:"Drehe zwei Karten um. Ein passendes Paar bleibt aufgedeckt. Merke dir die Positionen der übrigen Karten.",
    GoldMiner:"Wirf den schwingenden Haken im richtigen Moment aus und sammle genug Gold, bevor die Zeit abläuft.",
    AirHockey:"Bewege deinen Schläger und schiebe den Puck ins gegnerische Tor. Erreiche das eingestellte Punkteziel.",
    GeckoVolley:"Spiele den Ball über das Netz. Lass ihn nicht auf deiner Seite landen und erreiche zuerst das Punkteziel.",
    GeckoRunner:"Springe über Hindernisse oder rutsche darunter hindurch. Sammle Münzen und laufe möglichst weit.",
    GeckoReborn:"Wähle deine Figur und bewege sie durch die Arena. Weiche Gegnern aus und sammle Verbesserungen.",
    GeckoShooter:"Wähle Welt und Modus. Triff die Ziele und beachte Zeit, Munition und die Vorgaben des gewählten Modus.",
    BopNRumble:"Bewege dich durch die Straßen, weiche Angriffen aus und besiege die Gegner der jeweiligen Bühne.",
    SuperPimmelchen:"Springe über Hindernisse, sammle Extras und erreiche das Ziel des Levels.",
    Durst:"Erreiche das Bier, bevor die Zeit abläuft. Bewege dich mit den Pfeiltasten oder WASD. Steine kannst du seitlich schieben.",
    Rotlicht:"Verwalte Einnahmen und Ausgaben und baue deinen Betrieb aus. Achte beim Tageswechsel auf Kosten und Ereignisse.",
    WuerfelMahjong:"Drehe den Würfel und wähle jeweils zwei freie Steine mit gleichem Motiv aus, bis alle Paare entfernt sind.",
    TGC64Steuerung:"Wähle ein verfügbares Abbild oder öffne eine eigene Datei. Die Steuerung hängt vom geladenen Spiel ab."
  };
  function regeltext() {
    const auszug = sel => [...new Set(alle(sel).filter(el => !el.closest(".tg-spieldialog")).map(text).filter(t => t.length > 12))].join("\n\n");
    return auszug("#rules p,details.regeln p,details.regeln li,.kurzRegeln li,.start-regeln li,.regeln-liste li,#regelnVorlage li,#regelnInhalt p,.start-hilfe li") ||
      kurz[name] || auszug(".tg-einstieg p.start-text,.tg-einstieg p.starttext,.tg-einstieg p.intro,.tg-einstieg p.untertitel,.tg-einstieg p.unter,.tg-einstieg p.start-hinweis,.tg-einstieg .regel-kurz,.tg-einstieg p.startText,.tg-einstieg .starthinweis,.tg-einstieg #startUntertitel,.tg-einstieg #startIntro,.tg-einstieg .arcade-start__text,#help") ||
      auszug("details p,details li,.so-text,.regeln p,.regeln li,.tg-einstieg p:not([role])");
  }
  function dialog(titel) {
    const d = document.createElement("dialog");
    d.className = "tg-spieldialog";
    d.setAttribute("aria-label",titel);
    d.addEventListener("close",()=>d.remove(),{once:true});
    d.addEventListener("keydown",e=>e.stopPropagation());
    document.body.appendChild(d);
    return d;
  }
  function taste(label, fn) {
    const b = neu("button",label);
    b.type = "button";
    b.className = "tg-dialogaktion";
    b.addEventListener("click",fn);
    return b;
  }
  function regeln() {
    const d = dialog("Spielregeln");
    d.append(neu("h2","Spielregeln"),neu("p",regeltext()),taste("Schließen",()=>d.close()));
    d.showModal();
  }
  function startRegeln() {
    if (name === "Mahjong") return;
    const eigene = $("[data-tg-regeln]");
    if (eigene) { eigene.addEventListener("click",regeln); return; }
    const vorhanden = alle("button,summary").filter(el=>sichtbar(el) && !el.closest("[hidden],.hidden") && /^(?:\?\s*)?(?:spiel)?regeln\b|^so wird gespielt|^anleitung/i.test(text(el)));
    if (vorhanden.length && !["Sechsundsechzig","Siebzehn","WuerfelMahjong"].includes(name)) {
      if (vorhanden.length > 1 && $("#startRegeln,#startHilfe,#btnRegelnStart")) aus($("#startRegeln,#startHilfe,#btnRegelnStart"));
      return;
    }
    const ort = alle("#btnSolo,#startKnopf,#btnStart,#startLos,#startBtn,#knopfStarten,#btnStarten,#btnLos,#startButton,#start-game,#btnSpielStarten,#startKnopf1,#btnBotStart,#los").find(sichtbar);
    if (!regeltext()) return;
    const b = taste("Regeln",regeln);
    b.className = "tg-regelknopf";
    if (name === "WuerfelMahjong" && $("#start #btnStart")) $("#start #btnStart").before(b);
    else if (ort) ort.before(b);
    else if (ziel) ziel.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",startRegeln,{once:true});
  else startRegeln();

  // Online bleibt dieselbe Partie im Rahmen. Kein stop(), keine Aktion und
  // keine Verlassen-Meldung an die übrigen Teilnehmer.
  function onlineStart() {
    const d = dialog("Spielstart");
    d.id = "tgOnlineStart";
    if (window.TGStil && $("[data-stil]:not(html):not(body),[data-tg-start-stil],[data-tg-stil]")) {
      const stelle = document.createElement("div");
      d.append(stelle);
      TGStil.startSteuerung(stelle);
    }
    if (regeltext()) d.append(taste("Regeln",regeln));
    d.append(taste("Partie fortsetzen",()=>d.close()));
    d.showModal();
  }
  function amStart() {
    if ($("#tgOnlineStart[open]")) return true;
    if (name === "TGC64Steuerung" || name === "WuerfelMahjong" || name === "BopNRumble") return sichtbar(start);
    const info = api()?.zustand?.();
    if (start && ["SOS","KopfOderZahl","WerIstEs"].includes(name)) return sichtbar(start);
    return info?.startbildschirm === true;
  }
  function zurStartseite(online) {
    if (online) return onlineStart();
    const a = api();
    if (name === "WuerfelMahjong") return a.zeigeStart();
    if (name === "TGC64Steuerung") return $("#btnZurueck")?.click();
    if (name === "Cabo") return a.aktion("startbildschirm",{});
    if (name === "SOS") return $("#btnZumStart")?.click();
    if (a?.startbildschirm) a.startbildschirm();
    if (!amStart() && a?.stop) a.stop();
    if (!amStart()) location.reload();
  }
  window.TGSpielUI = Object.freeze({amStart,zurStartseite,regeltext});
})();