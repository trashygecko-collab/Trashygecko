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
  var PLATZ_JE_DATEI = 3;
  /* Neue Fassung einer Datei: erzwingt frisches Laden trotz altem Browser-Cache. */
  var DATEI_FASSUNG = { "karte-umdrehen.wav": "20261228" };

  var basis = "";
  try {
    var eigenes = document.currentScript && document.currentScript.src;
    if (eigenes) basis = eigenes.replace(/sound\.js(\?[^#]*)?(#.*)?$/, "");
  } catch (e) { basis = ""; }
  if (!basis) basis = "spiele/";

  var plätze = {};        // Datei -> { elemente: [Audio], naechster: 0, bereit: bool }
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

  /* Ein Abspielplatz je Datei: mehrere Würfe kurz hintereinander starten nicht
     denselben Klang von vorn, sondern greifen den nächsten Platz. */
  function plaetzeFuer(datei) {
    if (plätze[datei]) return plätze[datei];
    var eintrag = { elemente: [], naechster: 0, bereit: false };
    plätze[datei] = eintrag;
    try {
      if (typeof global.Audio !== "function") return eintrag;
      for (var i = 0; i < PLATZ_JE_DATEI; i++) {
        var a = new global.Audio();
        a.preload = "auto";
        var fassung = DATEI_FASSUNG[datei];
        a.src = basis + "sounds/" + datei + (fassung ? "?v=" + fassung : "");
        a.volume = laut;
        eintrag.elemente.push(a);
      }
      eintrag.bereit = eintrag.elemente.length > 0;
    } catch (e) {
      eintrag.bereit = false;
    }
    return eintrag;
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
    if (stumm) return false;
    try {
      var eintrag = plaetzeFuer(datei);
      if (!eintrag.bereit) return false;
      var a = eintrag.elemente[eintrag.naechster % eintrag.elemente.length];
      eintrag.naechster++;
      if (!a) return false;
      a.volume = Math.max(0, Math.min(1, laut * (staerke == null ? 1 : staerke)));
      try { a.currentTime = 0; } catch (e) { /* noch nicht geladen: egal */ }
      var ergebnis = a.play();
      if (ergebnis && typeof ergebnis.catch === "function") {
        /* Ohne erlaubte Benutzeraktion lehnt der Browser ab – das ist kein
           Fehler des Spiels; der nächste Tipp holt den Klang nach. */
        ergebnis.catch(function (fehler) {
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

  if (!imRahmen()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", schalterBauen, { once: true });
    } else {
      schalterBauen();
    }
  }

  /* Ändert der Connector den Ton in seiner Leiste, kommt das hier an. */
  try {
    global.addEventListener("storage", function (e) {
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
