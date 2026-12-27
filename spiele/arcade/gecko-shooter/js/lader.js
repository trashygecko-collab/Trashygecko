/* GECKO SHOOTER – Bildlader. Jede Grafik kommt aus einer Konfigurationsdatei;
   fehlt eine Datei, zeichnet das Spiel einen klaren Platzhalter und blockiert
   nicht. Keine Bildpfade sind in der Spiellogik fest verdrahtet. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  var cache = {};
  var versprechen = {};
  var fehlt = [];
  var weltVersprechen = {};
  var VERSION = "3";

  /* Ein Versionsparameter verhindert, dass der Browser eine alte, einmal
     fehlerhafte Datei dauerhaft aus dem Cache behält. Beim Austauschen der
     Grafiken einfach VERSION erhöhen. */
  function pfad(src) {
    if (!src) return src;
    return src + (src.indexOf("?") >= 0 ? "&" : "?") + "v=" + VERSION;
  }

  function lade(src) {
    if (!src) return Promise.resolve(null);
    if (cache[src]) return Promise.resolve(cache[src]);
    if (versprechen[src]) return versprechen[src];
    versprechen[src] = new Promise(function (fertig) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        cache[src] = img;
        fertig(img);
      };
      img.onerror = function () {
        if (fehlt.indexOf(src) < 0) {
          fehlt.push(src);
          try { console.warn("Gecko Shooter: Grafik fehlt, Platzhalter:", src); } catch (e) {}
        }
        cache[src] = null;
        fertig(null);
      };
      img.src = pfad(src);
    });
    return versprechen[src];
  }

  function bild(src) {
    return cache[src] || null;
  }

  function ladeWelt(welt) {
    if (!welt) return Promise.resolve();
    if (weltVersprechen[welt.id]) return weltVersprechen[welt.id];
    var pfade = [welt.hintergrund, welt.vordergrund, welt.held, welt.effektTreffer];
    (welt.hintergruende || []).forEach(function (p) { pfade.push(p); });
    Object.keys(i.effekte || {}).forEach(function (name) { pfade.push(i.effekte[name]); });
    if (welt.umgebung && welt.umgebung.bild) pfade.push(welt.umgebung.bild);
    Object.keys(welt.figuren || {}).forEach(function (name) {
      var f = welt.figuren[name];
      (f.dateien || []).forEach(function (p) { pfade.push(p); });
    });
    pfade = pfade.filter(function (p, n) { return p && pfade.indexOf(p) === n; });
    weltVersprechen[welt.id] = Promise.all(pfade.map(lade));
    return weltVersprechen[welt.id];
  }

  function ladeAlle() {
    var alle = Object.keys(i.effekte || {}).map(function (name) { return lade(i.effekte[name]); });
    Object.keys(i.waffen || {}).forEach(function (id) { alle.push(lade(i.waffen[id].bild)); });
    Object.keys(i.welten).forEach(function (id) { alle.push(ladeWelt(i.welten[id])); });
    return Promise.all(alle);
  }

  i.lader = {
    lade: lade,
    bild: bild,
    pfad: pfad,
    ladeWelt: ladeWelt,
    ladeAlle: ladeAlle,
    fehlt: function () { return fehlt.slice(); }
  };
})();
