/* Kartensound – gemeinsame Kartenklänge für alle Kartenspiele.
 *
 * Aufruf: Kartensound.zug(schluessel, art). Der Schlüssel beschreibt den Stand
 * nach dem Zug (Runde, Karten auf Ablage/Tisch, Handgröße, wer dran ist …). Ein
 * neuer Zug ergibt einen neuen Schlüssel und klingt genau einmal; derselbe
 * Schlüssel bleibt still. Statusabfragen und wiederholte Renderdurchläufe
 * lösen deshalb keinen Ton aus. Der erste Aufruf nach dem Laden merkt sich nur
 * den Stand (kein Ton für das Austeilen); Kartensound.merken(schluessel) setzt
 * diese Grundlinie ohne Ton neu (nach Rückgängig oder Neustart).
 *
 * art wählt das Geräusch:
 *   "ziehen"    – Karte ziehen: kurzes Papierrascheln (sounds/karte-ziehen.wav)
 *   "ablegen"   – Karte ablegen: weiches, trockenes Aufsetzen (sounds/karte.wav)
 *   "umdrehen"  – Karte umdrehen: weiches Kartenrascheln mit kurzem Gleiten
 *                 (sounds/karte-umdrehen.wav)
 *   "mischen"   – Karten mischen: natürliches Kartenrascheln (sounds/karte-mischen.wav)
 *   "abraeumen" – Kartenstapel abräumen: dezentes, zusammenhängendes Kartengeräusch
 *                 (sounds/karte-abraeumen.wav)
 * Ohne art gilt "ablegen". Dieselben Klänge gibt es direkt:
 * Kartensound.ziehen(), .ablegen(), .umdrehen(), .mischen(), .abraeumen().
 * Kartensound.schieben() bleibt als früherer Name für "ziehen" erhalten.
 *
 * Alle Klänge liegen einmal zentral in sounds/ und werden über TGSound
 * (sound.js) mit derselben Lautstärke gespielt. Ein kleiner Mindestabstand je
 * Klang verhindert, dass viele schnelle Bewegungen zu einem Dauerton werden.
 * Stumm und Lautstärke kommen aus TGSound; fehlt die Bibliothek, spielt das
 * Spiel unverändert weiter.
 */
(function (global) {
  "use strict";
  var letzter = null;
  var letzterKlang = {};
  var KLAENGE = {
    ziehen: "karte-ziehen",
    ablegen: "karte",
    umdrehen: "karte-umdrehen",
    mischen: "karte-mischen",
    abraeumen: "karte-abraeumen"
  };
  /* Mindestabstand in ms zwischen zwei gleichen Klängen. */
  var ABSTAND = {
    ziehen: 60,
    ablegen: 45,
    umdrehen: 80,
    mischen: 700,
    abraeumen: 350
  };

  function spiele(art) {
    var a = KLAENGE[art] ? art : "ablegen";
    if (typeof global.TGSound === "undefined") return false;
    var jetzt = Date.now();
    if (letzterKlang[a] && jetzt - letzterKlang[a] < (ABSTAND[a] || 50)) return false;
    var ok = false;
    try { ok = global.TGSound.spielen(KLAENGE[a]); } catch (e) { return false; }
    if (ok) letzterKlang[a] = jetzt;
    return ok;
  }

  function zug(schluessel, art) {
    var s = schluessel == null ? "" : String(schluessel);
    if (!s || s === letzter) return false;
    var erster = letzter === null;
    letzter = s;
    if (erster) return false;
    return spiele(art);
  }

  /* Grundlinie ohne Ton setzen: nach dem Austeilen, nach Rückgängig oder nach
     einem Neustart, damit der nächste echte Zug wieder klingt. */
  function merken(schluessel) {
    letzter = schluessel == null ? "" : String(schluessel);
  }

  global.Kartensound = Object.freeze({
    zug: zug,
    merken: merken,
    ziehen: function () { return spiele("ziehen"); },
    ablegen: function () { return spiele("ablegen"); },
    umdrehen: function () { return spiele("umdrehen"); },
    mischen: function () { return spiele("mischen"); },
    abraeumen: function () { return spiele("abraeumen"); },
    schieben: function () { return spiele("ziehen"); }
  });
})(typeof window !== "undefined" ? window : globalThis);
