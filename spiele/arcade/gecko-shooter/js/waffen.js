/* GECKO SHOOTER – Waffen. Jede Waffe ist ein eigener Datensatz; die
   Spielmechanik liest ausschließlich diese Werte. Neue Waffen brauchen nur
   einen Eintrag und ein Bild. */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  i.waffen = {
    pistole: {
      id: "pistole", name: "Pistole", kurz: "Allrounder",
      bild: "assets/waffen/pistole.svg",
      sound: "pistole",
      schaden: 1, feuerrate: 250, magazin: 12, nachladezeit: 1.1,
      streuung: 0, schuesse: 1, automatisch: false, reserveFaktor: 4,
      farbe: "#f0c96b",
      beschreibung: "Präzise und immer dabei. Ein Schuss, ein Treffer."
    },
    schrot: {
      id: "schrot", name: "Doppelläufige", kurz: "Flächenwirkung",
      bild: "assets/waffen/schrotflinte.svg",
      sound: "schrot",
      schaden: 2.5, feuerrate: 900, magazin: 2, nachladezeit: 1.9,
      streuung: 82, schuesse: 5, automatisch: false, reserveFaktor: 5,
      farbe: "#e0a15a",
      beschreibung: "Zwei Läufe, fünf Körner. Räumt ganze Gruppen ab."
    },
    schnell: {
      id: "schnell", name: "Schnellfeuer", kurz: "Dauerfeuer",
      bild: "assets/waffen/schnellfeuer.svg",
      sound: "schnell",
      schaden: 1, feuerrate: 95, magazin: 30, nachladezeit: 1.6,
      streuung: 14, schuesse: 1, automatisch: true, reserveFaktor: 3,
      farbe: "#7ed7c8",
      beschreibung: "Solange der Finger hält, fliegt Blei. Magazin im Blick behalten."
    },
    bonus: {
      id: "bonus", name: "Glitzerstrahl", kurz: "Bonuswaffe",
      bild: "assets/waffen/bonuswaffe.svg",
      sound: "bonus",
      schaden: 3, feuerrate: 480, magazin: 6, nachladezeit: 2.2,
      streuung: 22, schuesse: 1, automatisch: false, reserveFaktor: 3,
      kette: 180, farbe: "#d6a6ff",
      beschreibung: "Ein Strahl, der Nachbarn mitnimmt. Selten, aber verheerend."
    }
  };
})();
