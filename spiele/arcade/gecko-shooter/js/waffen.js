/* GECKO SHOOTER – Waffen.
   Die Pistole ist die zuverlässige Standardwaffe mit unbegrenzter Reserve.
   Die drei Spezialwaffen sind stärker, haben aber begrenzte Munition, die im
   Spiel durch Munitionskisten, Zwischenbosse, Endgegner und Levelabschlüsse
   wieder aufgefüllt wird. Jede Waffe hat eine eigene Wirkung, Animation und
   eigenen Klang:
     - Quietschente: sichtbarer Wasserstrahl, drückt zurück, trift mehrfach.
     - Konfettikanone: Schrotfächer aus sieben Konfetti-Geschossen.
     - Tortenwerfer: Sahnetorte mit Flächenschaden. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.waffen = {
    pistole: {
      id: "pistole", name: "Pistole", kurz: "Standard · präzise · ∞",
      bild: "assets/waffen/pistole.svg",
      sound: "pistole", modus: "praezision",
      schaden: 1, feuerrate: 260, magazin: 12, nachladezeit: 0.95,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 0,
      farbe: "#f0c96b", gag: false, spezial: false, unendlich: false, reserveUnendlich: true,
      beschreibung: "Ein Klick, ein präziser Schuss mitten ins Fadenkreuz. Unbegrenzte Reserve, das Magazin wird zuverlässig nachgeladen."
    },
    schrot: {
      id: "schrot", name: "Quietschente", kurz: "Wasserstrahl · drückt",
      bild: "assets/waffen/quietschente.svg",
      sound: "quietsche", modus: "wasser",
      schaden: 1, feuerrate: 680, magazin: 1, nachladezeit: 0.35,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 9,
      farbe: "#63d8ff", gag: false, spezial: true, unendlich: false, reserveUnendlich: false,
      strahlDauer: 0.62, strahlTakt: 0.14, strahlLaenge: 560, rueckstoss: 520, wasserTicks: 4,
      wirkung: "wasser", flaeche: 24,
      beschreibung: "Ein quietschiger Wasserstrahl mit Spritzern. Er trifft Gegner mehrfach, drückt sie zurück und erwischt ganze Reihen. 10 Ladungen."
    },
    schnell: {
      id: "schnell", name: "Konfettikanone", kurz: "Schrot · Fächer",
      bild: "assets/waffen/konfettikanone.svg",
      sound: "konfetti", modus: "garbe",
      schaden: 1, feuerrate: 640, magazin: 2, nachladezeit: 0.7,
      streuung: 150, schuesse: 7, automatisch: false, reserve: 10,
      farbe: "#ff8fb8", gag: false, spezial: true, unendlich: false, reserveUnendlich: false,
      wirkung: "garbe", flaeche: 90,
      beschreibung: "Ein kurzer, kräftiger Konfettiknall wirft sieben bunte Geschosse im breiten Fächer. Trifft mehrere Gegner gleichzeitig – stark gegen Gruppen. 12 Schüsse."
    },
    bonus: {
      id: "bonus", name: "Tortenwerfer", kurz: "Torte · Fläche",
      bild: "assets/waffen/sahnetorte.svg",
      sound: "torte", modus: "torte",
      schaden: 4, feuerrate: 820, magazin: 1, nachladezeit: 0.85,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 6,
      farbe: "#ffd7e8", gag: false, spezial: true, unendlich: false, reserveUnendlich: false,
      flaeche: 155, rueckstoss: 300, wirkung: "flaeche",
      beschreibung: "Eine Sahnetorte fliegt im Bogen und zerplatzt beim Aufprall in Sahne, Krümel und Tortenstücke. Flächenschaden gegen alles in der Nähe – viermal stärker als ein Pistolenschuss. 7 Torten."
    }
  };
})();
