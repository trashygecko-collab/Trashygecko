/* C64-Auswahl: Spieleliste und System-ROMs. Keine ROM-Daten in dieser Datei.
   Die Spiele stehen alphabetisch nach ihrem Namen sortiert und werden
   fortlaufend nummeriert (nummer 1, 2, 3 …); die Nummer zeigt die Auswahl
   vor dem Namen. Die Abbilder liegen unter roms/ und behalten ihre
   ursprünglichen Dateinamen.
   start: optionaler BASIC-Befehl zum Starten (sonst erkennt der Emulator RUN oder SYS).
   steuerung: Standardbelegung des virtuellen Gameboy-Controllers pro Spiel;
   die Einstellungen lassen sich im Spiel über „Steuerung“ pro Spiel ändern. */
window.TGC64 = (function () {
  "use strict";
  var spiele = [
    {
      id: "acia",
      name: "Acia",
      spieler: 1,
      beschreibung: "Arcade-Spiel von 1990 (CP Verlag).",
      datei: "roms/Acia (1990)(CP Verlag)[cr ATG].d64",
      formate: ".d64, .prg, .t64",
      getestet: false,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; der Start endet im Emulator mit BRK (keine 1541-Emulation).",
    },
    {
      id: "anarchy",
      name: "Anarchy",
      spieler: 1,
      beschreibung: "Action-Spiel – Abbild ANARCHY+.",
      start: "RUN",
      datei: "roms/ANARCHY.D64",
      formate: ".d64, .prg, .t64",
      getestet: true,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; Start im Emulator getestet.",
    },
    {
      id: "archon-2-adept",
      name: "Archon II – Adept",
      spieler: 2,
      beschreibung: "Fantasy-Strategiespiel, zweiter Teil der Archon-Reihe.",
      start: "RUN",
      datei: "roms/Archon_II_-_Adept_(REM).d64",
      formate: ".d64, .prg, .t64",
      getestet: true,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; Start im Emulator getestet.",
    },
    {
      id: "archon-3-exciter",
      name: "Archon III – Exciter",
      spieler: 2,
      beschreibung: "Fantasy-Strategiespiel, dritter Teil der Archon-Reihe.",
      datei: "roms/Archon_III_-_Exciter_(DEC).d64",
      formate: ".d64, .prg, .t64",
      getestet: false,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; der Start endet im Emulator mit BRK (keine 1541-Emulation).",
    },
    {
      id: "bop-n-rumble",
      name: "Bop 'n Rumble",
      spieler: 2,
      beschreibung: "Prügelspiel (Bop'n Rumble).",
      start: "SYS 2064",
      datei: "roms/Bop 'n Rumble.d64",
      formate: ".d64, .prg, .t64",
      getestet: true,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; Start im Emulator getestet.",
    },
    {
      id: "bubble-bobble",
      name: "Bubble Bobble",
      spieler: 2,
      beschreibung: "Zwei Drachen gleichzeitig durch die Level bringen – ein Spieler an Joystick-Port 1, einer an Port 2.",
      datei: "roms/Bubble_Bobble_(HTL).d64",
      formate: ".d64, .prg, .t64",
      getestet: false,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; der Start endet im Emulator mit BRK (keine 1541-Emulation).",
    },
    {
      id: "giana-sisters-2",
      name: "Giana Sisters 2",
      spieler: 1,
      beschreibung: "Jump-'n'-Run mit den Giana Sisters (Abbild GIANA SISTERS 2).",
      start: "SYS 2064",
      datei: "roms/GIANASI2.D64",
      formate: ".d64, .prg, .t64",
      getestet: true,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; Start im Emulator getestet.",
    },
    {
      id: "kaiser",
      name: "Kaiser",
      spieler: 1,
      beschreibung: "Historisches Strategiespiel um Macht und Handelsstädte.",
      datei: "roms/kaiser.d64",
      formate: ".d64, .prg, .t64",
      getestet: true,
      steuerung: {
        port: 1,
        a: "feuer",
        b: " ",
        modus: "gameboy",
        dauerfeuer: false
      },
      hinweis: "Abbild liegt im Projekt (roms/), Dateiname unverändert; Start im Emulator getestet.",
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
  ];
  spiele.sort(function (a, b) {
    return a.name.localeCompare(b.name, "de", { sensitivity: "base", numeric: true });
  });
  spiele.forEach(function (s, i) { s.nummer = i + 1; });
  return {
    openRoms: "roms/open-roms/",
    systemRoms: {
      basic:   { datei: "basic.bin",   groesse: 8192, name: "BASIC" },
      kernal:  { datei: "kernal.bin",  groesse: 8192, name: "KERNAL" },
      chargen: { datei: "chargen.bin", groesse: 4096, name: "Zeichensatz" }
    },
    spiele: spiele
  };
})();
