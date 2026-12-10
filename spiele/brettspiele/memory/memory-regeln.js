/* ===========================================================================
   MEMORY – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Ein Brett aus Paaren: je zwei Karten tragen denselben Wert (0 … paare−1).
   Wer zwei gleiche Karten aufdeckt, behält das Paar und ist noch einmal dran;
   sonst wechselt der Zug. Am Ende gewinnt, wer mehr Paare hat.

   Der Server (memory.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, lokale Partie und Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  function andere(farbe) { return farbe === "red" ? "blue" : "red"; }

  /* Kartenwerte für ein Brett: jedes Paar kommt zweimal vor. */
  function karten(paare) {
    var liste = [];
    for (var i = 0; i < paare; i++) { liste.push(i); liste.push(i); }
    return liste;
  }

  /* Mischen nach Fisher-Yates. Die Zufallsquelle lässt sich austauschen,
     damit der Testvektor feste Werte bekommt. */
  function mischen(liste, zufall) {
    var rnd = zufall || Math.random;
    var a = liste.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Nach zwei Karten: gleicher Wert ist ein Paar, und der Platz gehört
     dem Spieler (0 = rot, 1 = blau). */
  function auswerten(wertA, wertB, farbe) {
    return { treffer: wertA === wertB, sitz: farbe === "red" ? 0 : 1 };
  }

  /* Alle Paare gefunden? Die Punkte beider Seiten zählen zusammen. */
  function alleGefunden(punkte, paare) {
    return punkte.red + punkte.blue >= paare;
  }

  /* Wer mehr Paare hat, gewinnt; bei Gleichstand unentschieden. */
  function sieger(punkte) {
    if (punkte.red > punkte.blue) return "red";
    if (punkte.blue > punkte.red) return "blue";
    return "draw";
  }

  var A = {
    andere: andere,
    karten: karten,
    mischen: mischen,
    auswerten: auswerten,
    alleGefunden: alleGefunden,
    sieger: sieger
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.MemoryRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
