/* ============================================================================
   GECKO SHOOTER – Kern und einziger globaler Namensraum
   Schnittstelle 2.0.0 nach SPIELE-SCHNITTSTELLE.md.

   Während des Ladens sammeln die Konfigurationsdateien ihre Daten unter
   GeckoShooter.__intern (nicht aufzählbar, nach der Initialisierung entfernt).
   Danach ersetzt js/spiel.js die Platzhalter durch die echte, eingefrorene
   Schnittstelle. Weitere Globals gibt es nicht.
   ========================================================================== */
(function () {
  "use strict";

  if (window.GeckoShooter && window.GeckoShooter.__intern) return;

  var VERSION = "2.0.0";
  var bereit = false;
  var wartende = [];

  function whenReady(cb) {
    var p = new Promise(function (aufloesen) {
      if (bereit) aufloesen({ ok: true, version: VERSION });
      else wartende.push(aufloesen);
    });
    if (typeof cb === "function") {
      p.then(function (d) { try { cb(d); } catch (e) { /* Hörer schützt sich selbst */ } });
    }
    return p;
  }

  var intern = {
    version: VERSION,
    welten: {},
    waffen: {},
    effekte: {
      ring: "assets/effekte/ring.svg",
      stern: "assets/effekte/stern.svg",
      sparkle: "assets/effekte/sparkle.svg",
      feder: "assets/effekte/feder.svg",
      rauch: "assets/effekte/rauch.svg",
      herz: "assets/effekte/herz.svg",
      konfetti: "assets/effekte/konfetti.svg",
      treffer: "assets/effekte/treffer.svg",
      wasser: "assets/effekte/wasser.svg",
      sahne: "assets/effekte/sahne.svg",
      kruemel: "assets/effekte/kruemel.svg",
      tortenstueck: "assets/effekte/tortenstueck.svg"
    },
    sounds: {
      pistole: "assets/sounds/schuss-pistole.wav",
      schrot: "assets/sounds/schuss-schrot.wav",
      schnell: "assets/sounds/schuss-schnell.wav",
      bonus: "assets/sounds/schuss-bonus.wav",
      quietsche: "assets/sounds/gag-quietsche.wav",
      konfetti: "assets/sounds/schuss-konfetti.wav",
      konfettiTreffer: "assets/sounds/gag-konfetti.wav",
      torte: "assets/sounds/gag-torte.wav",
      tortenKlatsch: "assets/sounds/torten-klatsch.wav",
      wasserSpritzer: "assets/sounds/wasser-spritzer.wav",
      wasser: "assets/sounds/gag-quietsche.wav",
      treffer: "assets/sounds/treffer.wav",
      bonusTreffer: "assets/sounds/bonus.wav",
      nachladen: "assets/sounds/nachladen.wav",
      leer: "assets/sounds/leer.wav",
      combo: "assets/sounds/combo.wav",
      level: "assets/sounds/level.wav",
      ende: "assets/sounds/ende.wav",
      boss: "assets/sounds/boss.wav",
      kiste: "assets/sounds/kiste.wav"
    },
    bereitMachen: function () {
      if (bereit) return;
      bereit = true;
      wartende.splice(0).forEach(function (aufloesen) { aufloesen({ ok: true, version: VERSION }); });
    },
    istBereit: function () { return bereit; },
    event: function (name, detail) {
      try {
        window.dispatchEvent(new CustomEvent("geckoshooter:" + name, { detail: detail }));
      } catch (e) { /* Events dürfen das Spiel nie anhalten */ }
    }
  };

  /* Platzhalter, damit die Schnittstelle schon vor dem Laden antwortet und nie
     wirft. spiel.js ersetzt sie vor dem Einfrieren. */
  var api = {
    version: VERSION,
    bereit: false,
    whenReady: whenReady,
    start: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; },
    einstellungen: function () { return {}; },
    zustand: function () { return {}; },
    startbildschirm: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; },
    stop: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; },
    pause: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; },
    resume: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; },
    aktion: function () { return { ok: false, fehler: "spiel-nicht-bereit" }; }
  };

  Object.defineProperty(api, "__intern", {
    value: intern,
    enumerable: false,
    configurable: true,
    writable: false
  });

  window.GeckoShooter = api;
})();
