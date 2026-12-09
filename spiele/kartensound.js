/* Kartensound – ein Kartenklang je echtem Zug.
 *
 * Aufruf: Kartensound.zug(schluessel). Der Schlüssel beschreibt den Stand nach
 * dem Zug (Runde, Karten auf Ablage/Tisch, Handgröße, wer dran ist …). Ein
 * neuer Zug ergibt einen neuen Schlüssel und klingt genau einmal; derselbe
 * Schlüssel bleibt still. Statusabfragen und wiederholte Renderdurchläufe
 * lösen deshalb keinen Ton aus. Der erste Aufruf nach dem Laden merkt sich nur
 * den Stand (kein Ton für das Austeilen); Kartensound.merken(schluessel) setzt
 * diese Grundlinie ohne Ton neu (nach Rückgängig oder Neustart).
 *
 * Stumm und Lautstärke kommen aus TGSound (sound.js); fehlt die Bibliothek,
 * spielt das Spiel unverändert weiter. Das Geräusch ist sounds/karte.wav.
 */
(function (global) {
  "use strict";
  var letzter = null;
  function zug(schluessel) {
    var s = schluessel == null ? "" : String(schluessel);
    if (!s || s === letzter) return false;
    var erster = letzter === null;
    letzter = s;
    if (erster || typeof global.TGSound === "undefined") return false;
    try { return global.TGSound.spielen("karte"); } catch (e) { return false; }
  }
  /* Grundlinie ohne Ton setzen: nach dem Austeilen, nach Rückgängig oder nach
     einem Neustart, damit der nächste echte Zug wieder klingt. */
  function merken(schluessel) {
    letzter = schluessel == null ? "" : String(schluessel);
  }
  global.Kartensound = Object.freeze({ zug: zug, merken: merken });
})(typeof window !== "undefined" ? window : globalThis);
