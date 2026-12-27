/* GECKO SHOOTER – Waffen. Die Pistole ist die zuverlässige Hauptwaffe mit
   unbegrenzter Reservemunition; ihr Magazin muss trotzdem nachgeladen werden.
   Die drei weiteren Plätze sind alberne Gag-Waffen mit begrenzter Munition:
   Sie machen Radau, Drehwurm und Sahne – aber die Jagd gewinnt man mit der
   Pistole. Ist die Spezialmunition leer, bleibt die Pistole immer wählbar. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.waffen = {
    pistole: {
      id: "pistole", name: "Pistole", kurz: "Hauptwaffe · präzise",
      bild: "assets/waffen/pistole.svg",
      sound: "pistole", modus: "praezision",
      schaden: 1, feuerrate: 260, magazin: 12, nachladezeit: 0.95,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 0,
      farbe: "#f0c96b", gag: false, unendlich: false, reserveUnendlich: true,
      beschreibung: "Ein Klick, ein präziser Schuss mitten ins Fadenkreuz. Unbegrenzte Reserve, Magazin wird nachgeladen."
    },
    schrot: {
      id: "schrot", name: "Quietschente", kurz: "Wurfente · Spaß",
      bild: "assets/waffen/quietschente.svg",
      sound: "quietsche", modus: "gag",
      schaden: 0, feuerrate: 430, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 7,
      farbe: "#ffd84a", gag: true, unendlich: false, reserveUnendlich: false, gagArt: "ente",
      beschreibung: "Eine gelbe Quietschente segelt in hohem Bogen durchs Bild. Quiekt beim Treffer, ärgert jedes Ziel – und richtet sonst nichts aus. 8 Würfe."
    },
    schnell: {
      id: "schnell", name: "Konfettikanone", kurz: "Konfetti · Spaß",
      bild: "assets/waffen/konfettikanone.svg",
      sound: "konfetti", modus: "gag",
      schaden: 0, feuerrate: 620, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 7,
      farbe: "#ff8fb8", gag: true, unendlich: false, reserveUnendlich: false, gagArt: "konfetti",
      beschreibung: "Plopp – und der ganze Bildschirm feiert. Eine Wolke Konfetti wirbelt um das Ziel, ohne ihm ein Federchen zu krümmen. 8 Würfe."
    },
    bonus: {
      id: "bonus", name: "Sahnetorte", kurz: "Tortenwurf · Spaß",
      bild: "assets/waffen/sahnetorte.svg",
      sound: "torte", modus: "gag",
      schaden: 0, feuerrate: 760, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserve: 7,
      farbe: "#ffd7e8", gag: true, unendlich: false, reserveUnendlich: false, gagArt: "torte",
      beschreibung: "Eine Torte mit extra viel Sahne fliegt im Bogen ins Ziel. Spielt keine Rolle, wer sie abbekommt – es klebt, es tropft, es ist herrlich albern. 8 Würfe."
    }
  };
})();
