/* ===========================================================================
   PIG – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Wer am Zug ist, würfelt beliebig oft. Jede Zahl von 2 bis 6 zählt zur
   Rundensumme, eine 1 löscht sie und beendet den Zug. Mit „Sichern“ wandert
   die Rundensumme aufs Konto; wer zuerst 100 Punkte auf dem Konto hat,
   gewinnt. Danach ist der Nächste dran.

   Der Server (pig.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, lokale Partie und Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  var ZIEL = 100;

  /* Augenzahl eines Würfels; die Zufallsquelle lässt sich austauschen,
     damit der Testvektor feste Werte bekommt. */
  function augenzahl(zufall) {
    return 1 + Math.floor((zufall || Math.random)() * 6);
  }

  /* Ein Wurf: eine 1 löscht die Rundensumme und beendet den Zug, sonst zählt
     die Augenzahl dazu. */
  function wurf(augen, runde) {
    if (augen === 1) return { runde: 0, verloren: runde, weiter: false };
    return { runde: runde + augen, verloren: 0, weiter: true };
  }

  /* Sichern: die Rundensumme wandert aufs Konto; ab dem Ziel ist gewonnen. */
  function sichern(punkte, runde) {
    var konto = punkte + runde;
    return { punkte: konto, sieg: konto >= ZIEL };
  }

  function naechster(zug, spieler) {
    return (zug + 1) % spieler;
  }

  var A = {
    ZIEL: ZIEL,
    augenzahl: augenzahl,
    wurf: wurf,
    sichern: sichern,
    naechster: naechster
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.PigRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
