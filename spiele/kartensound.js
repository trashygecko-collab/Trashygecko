/* Kartensound – Kartenklänge für echte Züge.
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
 *   "ziehen"  – kurzes, weiches Papiergeräusch (sounds/karte-ziehen.wav)
 *   "ablegen" – dezentes Aufsetzen auf Filz (sounds/karte.wav)
 *   "schieben" – sanftes Gleiten (sounds/denk-schieben.wav)
 * Ohne art gilt "ablegen": So klingt jede gespielte Karte in den Kartenspielen
 * weich auf dem Tisch. Kartensound.schieben() spielt das Gleiten direkt, etwa
 * beim Ziehen einer Karte mit Maus oder Finger in Solitär.
 *
 * Stumm und Lautstärke kommen aus TGSound (sound.js); fehlt die Bibliothek,
 * spielt das Spiel unverändert weiter.
 */
(function (global) {
  "use strict";
  var letzter = null;
  var KLAENGE = {
    ziehen: "karte-ziehen",
    ablegen: "karte",
    schieben: "denk-schieben"
  };
  function zug(schluessel, art) {
    var s = schluessel == null ? "" : String(schluessel);
    if (!s || s === letzter) return false;
    var erster = letzter === null;
    letzter = s;
    if (erster || typeof global.TGSound === "undefined") return false;
    try { return global.TGSound.spielen(KLAENGE[art] || KLAENGE.ablegen); } catch (e) { return false; }
  }
  function schieben() {
    if (typeof global.TGSound === "undefined") return false;
    try { return global.TGSound.spielen(KLAENGE.schieben); } catch (e) { return false; }
  }
  /* Grundlinie ohne Ton setzen: nach dem Austeilen, nach Rückgängig oder nach
     einem Neustart, damit der nächste echte Zug wieder klingt. */
  function merken(schluessel) {
    letzter = schluessel == null ? "" : String(schluessel);
  }
  global.Kartensound = Object.freeze({ zug: zug, schieben: schieben, merken: merken });
})(typeof window !== "undefined" ? window : globalThis);
