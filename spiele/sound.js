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
        a.src = basis + "sounds/" + datei;
        a.volume = laut;
        eintrag.elemente.push(a);
      }
      eintrag.bereit = eintrag.elemente.length > 0;
    } catch (e) {
      eintrag.bereit = false;
    }
    return eintrag;
  }

  function spielen(datei, staerke) {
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
           Fehler des Spiels, der nächste Wurf klingt dann. */
        ergebnis.catch(function () {});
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

  /* Kleiner Schalter für Spieler: Ton an oder aus, gespeichert. Er steht
     unten rechts, überdeckt keine Spielfläche und braucht kein weiteres
     Skript – wer diese Datei lädt, bekommt ihn. */
  var schalterKnopf = null;

  function beschrifte() {
    if (!schalterKnopf) return;
    schalterKnopf.textContent = stumm ? "Ton aus" : "Ton an";
    schalterKnopf.setAttribute("aria-pressed", stumm ? "true" : "false");
    schalterKnopf.title = stumm ? "Ton einschalten" : "Ton ausschalten";
  }

  function schalterBauen() {
    if (schalterKnopf || !document.body) return schalterKnopf;
    try {
      var stil = document.createElement("style");
      stil.textContent = ".tg-ton-schalter{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));" +
        "z-index:9998;font:600 11px/1 system-ui,sans-serif;letter-spacing:.02em;padding:7px 10px;" +
        "border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(12,20,18,.72);" +
        "color:#f2f7f4;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
        ".tg-ton-schalter[aria-pressed=true]{opacity:.72}" +
        ".tg-ton-schalter:focus-visible{outline:2px solid #7fe0c0;outline-offset:2px}";
      document.head.appendChild(stil);
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tg-ton-schalter";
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", schalterBauen, { once: true });
  } else {
    schalterBauen();
  }

  global.TGSound = {
    wuerfel: wuerfel,
    spielen: function (name) {
      var sauber = String(name || "").replace(/[^a-zA-Z0-9_-]/g, "");
      if (!sauber) return false;
      return spielen(sauber + ".wav");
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
      schreiben(SCHLUESSEL_STUMM, stumm ? "1" : "0");
      beschrifte();
      return stumm;
    },
    an: function () { return !stumm && typeof global.Audio === "function"; }
  };
})(window);
