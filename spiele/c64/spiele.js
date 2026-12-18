/* C64-Auswahl: Spieleliste und System-ROMs. Keine ROM-Daten in dieser Datei.
   Spiele werden nur dann als „getestet“ geführt, wenn sie wirklich geprüft
   wurden. Bubble Bobble ist urheberrechtlich geschützt und nicht enthalten.
   steuerung: Standardbelegung des virtuellen Gameboy-Controllers pro Spiel;
   die Einstellungen lassen sich im Spiel über „Steuerung“ pro Spiel ändern. */
window.TGC64 = (function () {
  "use strict";
  return {
    openRoms: "roms/open-roms/",
    systemRoms: {
      basic:   { datei: "basic.bin",   groesse: 8192, name: "BASIC" },
      kernal:  { datei: "kernal.bin",  groesse: 8192, name: "KERNAL" },
      chargen: { datei: "chargen.bin", groesse: 4096, name: "Zeichensatz" }
    },
    spiele: [
      {
        id: "bubble-bobble",
        name: "Bubble Bobble",
        spieler: 2,
        beschreibung: "Zwei Drachen gleichzeitig durch die Level bringen – ein Spieler an Joystick-Port 1, einer an Port 2.",
        datei: "roms/bubble-bobble.d64",
        formate: ".d64, .prg, .t64",
        getestet: false,
        steuerung: {
          port: 1,
          a: "feuer",
          b: " ",
          modus: "gameboy",
          dauerfeuer: false
        },
        hinweis: "Das Bubble-Bobble-Abbild ist nicht enthalten und wurde daher nicht getestet. Eine eigene, rechtmäßig erworbene Datei kann gewählt werden."
      },
      {
        id: "mehrspieler-test",
        name: "Mehrspieler-Test (frei)",
        spieler: 2,
        beschreibung: "Freies Testprogramm für zwei Joystick-Ports: zeigt auf dem Bildschirm, welche Richtungen und Feuerknöpfe an Port 1 und Port 2 anliegen.",
        datei: "frei/mehrspieler-test.prg",
        formate: ".prg",
        getestet: true,
        steuerung: {
          port: 1,
          a: "feuer",
          b: "feuer",
          modus: "zwei",
          dauerfeuer: false
        },
        hinweis: "Eigenes, frei nutzbares 6502-Testprogramm (kein geschütztes Spielabbild)."
      }
    ]
  };
})();
