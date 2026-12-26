/* GECKO SHOOTER – Waffen. Die Pistole ist die zuverlässige Hauptwaffe.
   Die drei weiteren Plätze sind alberne Gag-Waffen: unbegrenzt, ohne
   Nachladen, ohne echten Schaden. Sie machen Radau, Drehwurm und Sahne –
   aber die Jagd gewinnt man mit der Pistole. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.waffen = {
    pistole: {
      id: "pistole", name: "Pistole", kurz: "Hauptwaffe · präzise",
      bild: "assets/waffen/pistole.svg",
      sound: "pistole", modus: "praezision",
      schaden: 1, feuerrate: 260, magazin: 12, nachladezeit: 0.95,
      streuung: 0, schuesse: 1, automatisch: false, reserveFaktor: 3,
      farbe: "#f0c96b", gag: false, unendlich: false,
      beschreibung: "Ein Klick, ein präziser Schuss mitten ins Fadenkreuz. Schnell nachgeladen, das Herzstück jeder Jagd."
    },
    schrot: {
      id: "schrot", name: "Quietschente", kurz: "Wurfente · Spaß",
      bild: "assets/waffen/quietschente.svg",
      sound: "quietsche", modus: "gag",
      schaden: 0, feuerrate: 430, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserveFaktor: 0,
      farbe: "#ffd84a", gag: true, unendlich: true, gagArt: "ente",
      beschreibung: "Eine gelbe Quietschente segelt in hohem Bogen durchs Bild. Quiekt beim Treffer, ärgert jedes Ziel – und richtet sonst nichts aus."
    },
    schnell: {
      id: "schnell", name: "Konfettikanone", kurz: "Konfetti · Spaß",
      bild: "assets/waffen/konfettikanone.svg",
      sound: "konfetti", modus: "gag",
      schaden: 0, feuerrate: 620, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserveFaktor: 0,
      farbe: "#ff8fb8", gag: true, unendlich: true, gagArt: "konfetti",
      beschreibung: "Plopp – und der ganze Bildschirm feiert. Eine Wolke Konfetti wirbelt um das Ziel, ohne ihm ein Federchen zu krümmen."
    },
    bonus: {
      id: "bonus", name: "Sahnetorte", kurz: "Tortenwurf · Spaß",
      bild: "assets/waffen/sahnetorte.svg",
      sound: "torte", modus: "gag",
      schaden: 0, feuerrate: 760, magazin: 1, nachladezeit: 0.2,
      streuung: 0, schuesse: 1, automatisch: false, reserveFaktor: 0,
      farbe: "#ffd7e8", gag: true, unendlich: true, gagArt: "torte",
      beschreibung: "Eine Torte mit extra viel Sahne fliegt im Bogen ins Ziel. Spielt keine Rolle, wer sie abbekommt – es klebt, es tropft, es ist herrlich albern."
    }
  };
})();
