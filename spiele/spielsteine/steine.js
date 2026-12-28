/* Gemeinsame Spielstein-Bibliothek der Brettspiele.
   Alle Spiele laden ihre Steine aus diesem Ordner:
     TGSteine.bild("herz-rot")  ->  .../spielsteine/herz-rot.webp
     TGSteine.css("herz-rot")   ->  url(".../spielsteine/herz-rot.webp")
   Die 16 Grundsteine: glatt, ringe, herz, teddy, schmetterling,
   totenkopf, pentagramm, drache – je in hell und dunkel.
   Zusaetzliche Spielerfarben (nur Grundmaterial umgefaerbt): rot, blau, gelb. */
(function () {
  "use strict";
  var basis = new URL(".", document.currentScript.src);
  var motive = ["glatt", "ringe", "herz", "teddy", "schmetterling", "totenkopf", "pentagramm", "drache"];
  var varianten = ["hell", "dunkel", "rot", "blau", "gelb"];
  var muster = new RegExp("^(" + motive.join("|") + ")-(" + varianten.join("|") + ")$");
  function bild(name) {
    if (!muster.test(String(name))) throw new RangeError("Unbekannter Spielstein: " + name);
    return new URL(name + ".webp", basis).href;
  }
  function css(name) {
    return 'url("' + bild(name) + '")';
  }
  window.TGSteine = Object.freeze({
    basis: basis.href,
    motive: motive.slice(),
    varianten: varianten.slice(),
    bild: bild,
    css: css
  });
})();
