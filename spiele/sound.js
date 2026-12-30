/* TGSound – optionale gemeinsame Klänge für TrashyGecko-Spiele.
 *
 * Diese Datei ist eine reine Zutat: Sie kennt keine Regeln, keinen Spielstand,
 * keinen Server und keine Verbindung. Ein Spiel ruft sie nur auf, wenn es
 * gerade etwas zu hören geben soll. Fehlt die Datei oder ist der Ton gesperrt,
 * spielt das Spiel unverändert weiter.
 *
 *   TGSound.wuerfel(anzahl)   Klang für einen Wurf mit 1 bis 6 Würfeln
 *   TGSound.spielen(name)     Klang aus sounds/<name>.wav (später: Steine,
 *                             Karten, Chips)
 *   TGSound.lautstaerke(0..1) Lautstärke setzen und merken
 *   TGSound.stumm(true|false) Ton ganz aus/an, wird gemerkt
 *   TGSound.an()              ist Ton möglich (dann true)
 *
 * Die Dateien liegen neben dieser Datei in sounds/. Der Pfad kommt aus dem
 * eigenen Skript-Pfad, deshalb funktioniert die Bibliothek in jedem Unterordner
 * und ohne Internet.
 *
 * Klänge werden erst beim ersten Bedarf geladen und dann wiederverwendet. Die
 * Wiedergabe läuft über kurze Abspielplätze je Datei; ein abgelehnter Aufruf
 * (Browser ohne erlaubte Benutzeraktion) wird still übergangen. Doppelte Rufe
 * derselben Anzahl innerhalb von 90 ms gelten als ein Wurf – so löst eine
 * Online-Synchronisierung kein zweites Geräusch aus.
 */
(function (global) {
  "use strict";

  var SCHLUESSEL_STUMM = "tg-ton-aus";
  var SCHLUESSEL_LAUT = "tg-ton-lautstaerke";
  var STANDARD_LAUT = 0.8;
  var DOPPEL_FRIST = 90;
  var varianten = {
  "arcade-ball": 3,
  "arcade-bewegen": 2,
  "arcade-landen": 2,
  "arcade-muenze": 2,
  "arcade-niederlage": 2,
  "arcade-reborn-feuer": 2,
  "arcade-reborn-klinge": 3,
  "arcade-reborn-ruestung": 3,
  "arcade-schaden": 2,
  "arcade-schlaeger": 2,
  "arcade-schuss": 3,
  "arcade-sieg": 2,
  "arcade-sprung": 2,
  "arcade-treffer": 3,
  "arcade-wand": 2,
  "bejeweled-select": 2,
  "denk-einrasten": 2,
  "holz-klick": 3,
  "karte-mischen": 2,
  "karte-umdrehen": 3,
  "karte-ziehen": 3,
  "karte": 3,
  "mahjong-tipp": 3,
  "minensuche-aufdecken": 2,
  "minensuche-zahl": 2,
  "stein": 3,
  "wuerfel-1": 2,
  "wuerfel-2": 2,
  "wuerfel-3": 2,
  "wuerfel-4": 2,
  "wuerfel-5": 2,
  "wuerfel-6": 2
};
  // Maximale lineare Amplitude jeder Datei. Bei simultanen Impulsen
  // wird nur für die tatsächlich belegten Stimmen Platz reserviert.
  var spitzen = {"arcade-bewegen":0.275,"arcade-bombe":0.227,"arcade-ereignis":0.175,"arcade-explosion":0.358,"arcade-feder":0.254,"arcade-fressen":0.161,"arcade-geist":0.179,"arcade-kasse":0.171,"arcade-kauf":0.254,"arcade-kollision":0.302,"arcade-landen":0.282,"arcade-level":0.319,"arcade-muenze":0.163,"arcade-niederlage":0.214,"arcade-power":0.205,"arcade-punkt":0.158,"arcade-reborn-amboss":0.788,"arcade-reihe":0.285,"arcade-sammeln":0.161,"arcade-schaden":0.33,"arcade-schlaeger":0.269,"arcade-schuss":0.302,"arcade-sieg":0.21,"arcade-sprung":0.214,"arcade-tod":0.227,"arcade-tor":0.302,"arcade-treffer":0.346,"arcade-wand":0.308,"arcade-wurf":0.229,"bejeweled-combo-2":0.272,"bejeweled-combo-3":0.278,"bejeweled-combo-4":0.298,"bejeweled-combo-5":0.272,"bejeweled-combo-6":0.257,"bejeweled-fall":0.302,"bejeweled-gameover":0.203,"bejeweled-invalid":0.338,"bejeweled-levelup":0.26,"bejeweled-match":0.235,"bejeweled-select":0.358,"bejeweled-special-combo":0.275,"bejeweled-special-flamme":0.203,"bejeweled-special-hyper":0.246,"bejeweled-special-spawn":0.217,"bejeweled-special-stern":0.257,"bejeweled-swap":0.191,"bejeweled-vanish":0.232,"bejeweled-win":0.229,"denk-aufdecken":0.181,"denk-einrasten":0.288,"denk-falsch":0.158,"denk-kombi":0.16,"denk-richtig":0.146,"denk-schieben":0.171,"holz-klick":0.288,"karte-abraeumen":0.397,"karte-mischen":0.362,"karte-umdrehen":0.392,"karte-ziehen":0.401,"karte":0.278,"mahjong-tipp":0.327,"minensuche-aufdecken":0.263,"minensuche-flagge-entfernen":0.165,"minensuche-flagge-setzen":0.189,"minensuche-leer":0.207,"minensuche-mine":0.2,"minensuche-neustart":0.181,"minensuche-niederlage":0.222,"minensuche-sieg":0.207,"minensuche-zahl":0.342,"stein":0.305,"wuerfel-1":0.401,"wuerfel-2":0.338,"wuerfel-3":0.401,"wuerfel-4":0.401,"wuerfel-5":0.379,"wuerfel-6":0.35,"arcade-ball-v2":0.37,"arcade-ball-v3":0.379,"arcade-ball":0.401,"arcade-bewegen-v2":0.237,"arcade-landen-v2":0.278,"arcade-muenze-v2":0.187,"arcade-niederlage-v2":0.21,"arcade-reborn-feuer-v2":0.278,"arcade-reborn-feuer":0.248,"arcade-reborn-klinge-v2":0.237,"arcade-reborn-klinge-v3":0.298,"arcade-reborn-klinge":0.319,"arcade-reborn-magie":0.282,"arcade-reborn-ruestung-v2":0.362,"arcade-reborn-ruestung-v3":0.334,"arcade-reborn-ruestung":0.397,"arcade-schaden-v2":0.346,"arcade-schlaeger-v2":0.282,"arcade-schuss-v2":0.312,"arcade-schuss-v3":0.278,"arcade-sieg-v2":0.217,"arcade-sprung-v2":0.217,"arcade-treffer-v2":0.291,"arcade-treffer-v3":0.358,"arcade-wand-v2":0.275,"bejeweled-select-v2":0.33,"denk-einrasten-v2":0.302,"holz-klick-v2":0.288,"holz-klick-v3":0.275,"karte-mischen-v2":0.319,"karte-umdrehen-v2":0.323,"karte-umdrehen-v3":0.302,"karte-v2":0.316,"karte-v3":0.285,"karte-ziehen-v2":0.263,"karte-ziehen-v3":0.282,"mahjong-tipp-v2":0.342,"mahjong-tipp-v3":0.35,"minensuche-aufdecken-v2":0.269,"minensuche-zahl-v2":0.323,"stein-v2":0.354,"stein-v3":0.312,"wuerfel-1-v2":0.401,"wuerfel-2-v2":0.401,"wuerfel-3-v2":0.392,"wuerfel-4-v2":0.379,"wuerfel-5-v2":0.401,"wuerfel-6-v2":0.338};
  var zuletzt = Object.create(null), folge = Object.create(null);
  var aktiv = new Set();
  var eigenerSchalter = !(document.currentScript && document.currentScript.hasAttribute("data-ohne-schalter"));

  var basis = "";
  try {
    var eigenes = document.currentScript && document.currentScript.src;
    if (eigenes) basis = eigenes.replace(/sound\.js(\?[^#]*)?(#.*)?$/, "");
  } catch (e) { basis = ""; }
  if (!basis) basis = "spiele/";

  var plätze = Object.create(null);
  var letzterRuf = {};    // Anzahl -> Zeitpunkt des letzten Klangs
  var stumm = lesen(SCHLUESSEL_STUMM) === "1";
  var laut = zahl(lesen(SCHLUESSEL_LAUT), STANDARD_LAUT);

  function lesen(schluessel) {
    try { return global.localStorage ? global.localStorage.getItem(schluessel) : null; }
    catch (e) { return null; }
  }

  function schreiben(schluessel, wert) {
    try { if (global.localStorage) global.localStorage.setItem(schluessel, String(wert)); }
    catch (e) { /* privater Modus: dann gilt nur für diese Seite */ }
  }

  function zahl(wert, ersatz) {
    var n = parseFloat(wert);
    return isFinite(n) && n >= 0 && n <= 1 ? n : ersatz;
  }

  // Erst bei Bedarf laden. Laufende Klänge nie zurückspulen.
  function platz(name) {
    var pool = plätze[name] || (plätze[name] = []);
    var frei = pool.find(function (a) { return !aktiv.has(a); });
    if (frei) return frei;
    if (pool.length >= 3 || typeof global.Audio !== "function") return null;
    var a = new global.Audio();
    a.src = basis + "sounds/" + name + ".wav?v=klang1";
    a.preload = "auto";
    a.addEventListener("ended", function () { aktiv.delete(a); });
    a.addEventListener("error", function () { aktiv.delete(a); });
    pool.push(a);
    return a;
  }

  function mischen() {
    var summe = 0;
    aktiv.forEach(function (a) { summe += a.spitze * a.staerke; });
    var faktor = stumm ? 0 : Math.min(laut, .94 / Math.max(.001, summe));
    aktiv.forEach(function (a) { a.volume = faktor * a.staerke; a.muted = stumm; });
    if (stumm) nachholListe = [];
  }

  var nachholListe = [];
  var nachholBereit = false;

  /* Android-WebView und strenge Browser erlauben Ton nur direkt nach einer
     Berührung. Wird ein Klang abgelehnt (etwa aus einem Zeitgeber oder beim
     Ziehen), wird er beim nächsten Tippen/Tastenanschlag nachgeholt. */
  function nachholen(datei, staerke) {
    if (stumm) return;
    if (nachholListe.length >= 3) nachholListe.shift();
    nachholListe.push({ datei: datei, staerke: staerke, bis: Date.now() + 1500 });
    if (nachholBereit) return;
    nachholBereit = true;
    ["pointerdown", "keydown", "touchstart", "click"].forEach(function (art) {
      try { global.addEventListener(art, nachholenSpielen, { capture: true, passive: true }); } catch (e) {}
    });
  }

  function nachholenSpielen() {
    if (!nachholListe.length) return;
    var jetzt = Date.now();
    var offen = [];
    for (var i = 0; i < nachholListe.length; i++) {
      if (nachholListe[i].bis >= jetzt) offen.push(nachholListe[i]);
    }
    nachholListe = [];
    if (stumm) return;
    for (var j = 0; j < offen.length; j++) spielen(offen[j].datei, offen[j].staerke, true);
  }

  function spielen(datei, staerke, ohneNachholen) {
    if (stumm || !laut) return false;
    try {
      var id = datei.slice(0, -4), jetzt = Date.now();
      if (!ohneNachholen && jetzt - zuletzt[id] < 38) return false;
      if (aktiv.size >= 7) return false;
      var index = folge[id] || 0;
      var name = id + (index ? "-v" + (index + 1) : "");
      var a = platz(name);
      if (!a) return false;
      zuletzt[id] = jetzt;
      folge[id] = (index + 1) % (Number(varianten[id]) || 1);
      a.staerke = Math.max(0, Math.min(1, staerke == null ? 1 : Number(staerke) || 0));
      a.spitze = Number(spitzen[name]) || 1;
      aktiv.add(a);
      mischen();
      try { a.currentTime = 0; } catch (e) {}
      var ergebnis = a.play();
      if (ergebnis && typeof ergebnis.catch === "function") {
        /* Ohne erlaubte Benutzeraktion lehnt der Browser ab – das ist kein
           Fehler des Spiels; der nächste Tipp holt den Klang nach. */
        ergebnis.catch(function (fehler) {
          aktiv.delete(a);
          if (ohneNachholen || stumm) return;
          var name = fehler && fehler.name ? String(fehler.name) : "";
          var text = fehler && fehler.message ? String(fehler.message) : "";
          if (name === "NotAllowedError" || /gesture|allowed|interact|user/i.test(text)) {
            nachholen(datei, staerke);
          }
        });
      }
      return true;
    } catch (e) {
      if (a) aktiv.delete(a);
      return false;
    }
  }

  function wuerfel(anzahl) {
    var n = Math.round(Number(anzahl));
    if (!isFinite(n) || n < 1) return false;
    if (n > 6) n = 6;
    var jetzt = Date.now();
    if (letzterRuf[n] && jetzt - letzterRuf[n] < DOPPEL_FRIST) return false;
    letzterRuf[n] = jetzt;
    return spielen("wuerfel-" + n + ".wav");
  }

  /* Kleiner Lautsprecher-Schalter für Spiele im eigenen Fenster: nur ein
     Symbol, gespeichert unter tg-ton-aus. Im Connector-Rahmen gibt es die
     Steuerleiste oben; dort wird kein eigener Schalter gebaut. */
  var schalterKnopf = null;

  function imRahmen() {
    try { return Boolean(global.parent) && global.parent !== global; }
    catch (e) { return false; }
  }

  var SYMBOL_AN = '<svg class="tg-ton-an" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.8a4.6 4.6 0 0 1 0 6.4M18.2 6.2a8.2 8.2 0 0 1 0 11.6"/></svg>';
  var SYMBOL_AUS = '<svg class="tg-ton-aus" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 4l16 16"/></svg>';

  function beschrifte() {
    mischen();
    if (!schalterKnopf) return;
    var an = !stumm;
    schalterKnopf.setAttribute("aria-pressed", an ? "true" : "false");
    var text = an ? "Ton ausschalten" : "Ton einschalten";
    schalterKnopf.title = text;
    schalterKnopf.setAttribute("aria-label", text);
  }

  function schalterBauen() {
    if (schalterKnopf || !document.body) return schalterKnopf;
    if (imRahmen()) return null;
    try {
      var stil = document.createElement("style");
      stil.textContent = ".tg-ton-schalter{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));" +
        "z-index:9998;display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;" +
        "border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(12,20,18,.72);" +
        "color:#f2f7f4;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
        ".tg-ton-schalter svg{display:block;width:18px;height:18px}" +
        ".tg-ton-schalter .tg-ton-aus{display:none}" +
        ".tg-ton-schalter[aria-pressed=false] .tg-ton-an{display:none}" +
        ".tg-ton-schalter[aria-pressed=false] .tg-ton-aus{display:block}" +
        ".tg-ton-schalter:focus-visible{outline:2px solid #7fe0c0;outline-offset:2px}";
      document.head.appendChild(stil);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tg-ton-schalter";
      b.innerHTML = SYMBOL_AN + SYMBOL_AUS;
      b.addEventListener("click", function () {
        stumm = !stumm;
        schreiben(SCHLUESSEL_STUMM, stumm ? "1" : "0");
        beschrifte();
        if (!stumm) wuerfel(2);   /* kurze Hörprobe beim Einschalten */
      });
      document.body.appendChild(b);
      schalterKnopf = b;
      beschrifte();
    } catch (e) {
      schalterKnopf = null;
    }
    return schalterKnopf;
  }

  if (eigenerSchalter && !imRahmen()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", schalterBauen, { once: true });
    } else {
      schalterBauen();
    }
  }

  /* Ändert der Connector den Ton in seiner Leiste, kommt das hier an. */
  try {
    global.addEventListener("storage", function (e) {
      if (e && e.key === SCHLUESSEL_LAUT) { laut = zahl(e.newValue, STANDARD_LAUT); mischen(); }
      if (e && e.key === SCHLUESSEL_STUMM) {
        stumm = e.newValue === "1";
        beschrifte();
      }
    });
  } catch (e) { /* kein Fensterereignis: dann gilt der Zustand beim Laden */ }

  global.TGSound = {
    wuerfel: wuerfel,
    spielen: function (name, staerke) {
      var sauber = String(name || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (!sauber) return false;
      return spielen(sauber + ".wav", staerke);
    },
    lautstaerke: function (wert) {
      if (wert == null) return laut;
      laut = zahl(wert, laut);
      schreiben(SCHLUESSEL_LAUT, laut);
      mischen();
      return laut;
    },
    stumm: function (an) {
      if (an == null) return stumm;
      stumm = !!an;
      if (stumm) nachholListe = [];
      schreiben(SCHLUESSEL_STUMM, stumm ? "1" : "0");
      beschrifte();
      return stumm;
    },
    an: function () { return !stumm && typeof global.Audio === "function"; }
  };
})(window);
