/* BOP 'N RUMBLE – Bühnen und Gegner
   Eigenständige Werte für den TrashyGecko-Nachbau. Die Bühnen folgen der
   belegten Originalstruktur (9 wählbare Straßen, je ein eigener Spezialmove,
   Herzen/Bomben vom Mantelzwerg), die Figuren und Kulissen sind eigene Ideen.
   Jeder Gegnertyp hat eigene Werte, ein eigenes KI-Profil (ki) und einen
   eigenen Spezialmove (Name in spezial, Ablauf in spiel.js). */
(function () {
  "use strict";

  var STUFEN = [
    {
      nr: 1, name: "Hinterhof", ort: "Melbourne · 3:12 Uhr", zeit: 100, laenge: 2280,
      haerte: 0.92, tempo: 0.94, deko: "hof",
      himmel: ["#08141d", "#17313c", "#2a4750"], mond: "#ffe7ae",
      stadt: "#0c1c25", stadt2: "#132a34", fenster: "#ffcb72",
      boden: "#1b2c2e", strasse: "#141b20", kante: "#38565a", akzent: "#f0a35e",
      text: "Zwischen Mülltonnen und Wäscheleinen wartet die erste Abreibung – samt Opa mit Gehstock.",
      spezial: { name: "Der Ohrwutzler", spruch: "Einmal kräftig durchwringen.", radius: 108, schaden: 27 },
      wellen: [
        { bei: 210, typen: ["schlaeger", "opa"] },
        { bei: 680, typen: ["dog", "boxer"] },
        { bei: 1210, typen: ["rollschuhe", "koch", "maedchen"] },
        { bei: 1760, typen: ["gorilla", "punk"] }
      ]
    },
    {
      nr: 2, name: "Nachtmarkt", ort: "Melbourne · 3:29 Uhr", zeit: 100, laenge: 2320,
      haerte: 0.98, tempo: 0.97, deko: "markt",
      himmel: ["#170f16", "#3d222a", "#674034"], mond: "#ffd9a0",
      stadt: "#241419", stadt2: "#3a2225", fenster: "#ffb45e",
      boden: "#322a26", strasse: "#1d191a", kante: "#664c3e", akzent: "#e8cd8e",
      text: "Markisen, Kisten und eine Oma, die ihre Handtasche als Waffe sieht – der Anzugträger daneben findet das unhöflich.",
      spezial: { name: "Die Tütenwirbel", spruch: "Zwei Einkäufe, ein Wirbel.", radius: 116, schaden: 28 },
      wellen: [
        { bei: 220, typen: ["anzug", "oma"] },
        { bei: 720, typen: ["kellner", "schlaeger", "tuersteher"] },
        { bei: 1260, typen: ["basketballer", "punk"] },
        { bei: 1810, typen: ["karate", "zauberer", "zwerg"] }
      ]
    },
    {
      nr: 3, name: "Stadtpark", ort: "Melbourne · 3:47 Uhr", zeit: 105, laenge: 2360,
      haerte: 1.04, tempo: 1, deko: "park",
      himmel: ["#0b1b1c", "#22403a", "#3f5c49"], mond: "#f7f0c6",
      stadt: "#12241f", stadt2: "#1d352c", fenster: "#ffd984",
      boden: "#24382c", strasse: "#18251f", kante: "#41624a", akzent: "#8fd0a8",
      text: "Im Park ist es ruhig. Bis auf die Hunde, den Ninja und einen Gorilla beim Liegestütz.",
      spezial: { name: "Der Kopfstoß", spruch: "Kopf runter, Gecko rein.", radius: 100, schaden: 29 },
      wellen: [
        { bei: 230, typen: ["dog", "punk"] },
        { bei: 740, typen: ["karate", "ninja"] },
        { bei: 1290, typen: ["bauch", "koch"] },
        { bei: 1850, typen: ["gorilla", "zwerg", "rollschuhe"] }
      ]
    },
    {
      nr: 4, name: "Hafenkai", ort: "Melbourne · 4:05 Uhr", zeit: 105, laenge: 2440,
      haerte: 1.1, tempo: 1.02, deko: "hafen",
      himmel: ["#071624", "#123149", "#24506a"], mond: "#e8f4ff",
      stadt: "#0b1d2b", stadt2: "#122c40", fenster: "#ffc46a",
      boden: "#1d3038", strasse: "#121e24", kante: "#3b5c67", akzent: "#7fb7e8",
      text: "Container, Kräne und Rowdys mit zu viel Anlauf – am Ende wartet ein Bodybuilder am Kran.",
      spezial: { name: "Die Ankerramme", spruch: "Tief durchatmen, Boden küssen.", radius: 122, schaden: 30 },
      wellen: [
        { bei: 230, typen: ["schlaeger", "zwerg", "kellner"] },
        { bei: 760, typen: ["biker", "tuersteher"] },
        { bei: 1330, typen: ["basketballer", "oma", "bodybuilder"] },
        { bei: 1900, typen: ["gorilla", "karate", "boxer"] }
      ]
    },
    {
      nr: 5, name: "Disco Komet", ort: "Melbourne · 4:22 Uhr", zeit: 110, laenge: 2400,
      haerte: 1.16, tempo: 1.05, deko: "disco",
      himmel: ["#130d24", "#2c1847", "#5a2b62"], mond: "#ff9ec4",
      stadt: "#1b1230", stadt2: "#2b1b45", fenster: "#6dffd8",
      boden: "#2a1c36", strasse: "#171020", kante: "#6b4a7a", akzent: "#ef9e9e",
      text: "Der Komet hat heute geschlossen – draußen wird trotzdem getanzt, gerollt und gezaubert.",
      spezial: { name: "Der Discowirbel", spruch: "Einmal um die eigene Achse, bitte.", radius: 132, schaden: 31 },
      wellen: [
        { bei: 240, typen: ["karate", "rollschuhe"] },
        { bei: 760, typen: ["biker", "oma", "punk"] },
        { bei: 1340, typen: ["bauch", "zwerg", "zauberer"] },
        { bei: 1910, typen: ["basketballer", "schlaeger", "ninja"] }
      ]
    },
    {
      nr: 6, name: "Stadion", ort: "Melbourne · 4:40 Uhr", zeit: 110, laenge: 2480,
      haerte: 1.22, tempo: 1.07, deko: "stadion",
      himmel: ["#07131e", "#0f2836", "#1f4b4f"], mond: "#f4ffe8",
      stadt: "#0b1e26", stadt2: "#12313a", fenster: "#ffe28a",
      boden: "#1f3d2e", strasse: "#13251d", kante: "#3d6a4d", akzent: "#8fd0a8",
      text: "Flutlicht auf Basketballer, Bodybuilder und einen sehr zähen Türsteher.",
      spezial: { name: "Der Schlagschatten", spruch: "Von unten kommt der Gruß.", radius: 112, schaden: 33 },
      wellen: [
        { bei: 240, typen: ["basketballer", "bodybuilder"] },
        { bei: 790, typen: ["biker", "punk"] },
        { bei: 1370, typen: ["gorilla", "zwerg", "tuersteher"] },
        { bei: 1950, typen: ["karate", "bauch", "koch", "schlaeger"] }
      ]
    },
    {
      nr: 7, name: "Dojo", ort: "Melbourne · 5:01 Uhr", zeit: 115, laenge: 2380,
      haerte: 1.28, tempo: 1.09, deko: "dojo",
      himmel: ["#170d10", "#351a1c", "#5a2d25"], mond: "#ffd0a0",
      stadt: "#211216", stadt2: "#341c1e", fenster: "#ffbd72",
      boden: "#3a271f", strasse: "#211713", kante: "#6a4a35", akzent: "#f0a35e",
      text: "Papierwände, rote Laternen und ein Meister, der nicht gern wartet.",
      spezial: { name: "Der Drachenstoß", spruch: "Handfläche, Haltung, Hasta.", radius: 118, schaden: 34 },
      wellen: [
        { bei: 230, typen: ["karate", "ninja"] },
        { bei: 780, typen: ["gorilla", "boxer"] },
        { bei: 1360, typen: ["zwerg", "oma", "koch", "schlaeger"] },
        { bei: 1920, typen: ["meister"], boss: true }
      ]
    },
    {
      nr: 8, name: "Autobahn", ort: "Melbourne · 5:18 Uhr", zeit: 115, laenge: 2540,
      haerte: 1.34, tempo: 1.12, deko: "autobahn",
      himmel: ["#050b14", "#0b1c2b", "#143544"], mond: "#bfe9ff",
      stadt: "#08141d", stadt2: "#0d202b", fenster: "#ffd36e",
      boden: "#182228", strasse: "#0d1216", kante: "#304850", akzent: "#38d7ff",
      text: "Leitplanken, Tunnelblicke, Rollschuhe und Motorräder ohne Rücksicht.",
      spezial: { name: "Der Reifenroller", spruch: "Einmal quer über die Fahrbahn.", radius: 138, schaden: 35 },
      wellen: [
        { bei: 250, typen: ["biker", "rollschuhe"] },
        { bei: 800, typen: ["zwerg", "kellner", "zwerg"] },
        { bei: 1400, typen: ["basketballer", "karate", "tuersteher"] },
        { bei: 2000, typen: ["riese"], boss: true }
      ]
    },
    {
      nr: 9, name: "Innenstadt", ort: "Melbourne · 5:41 Uhr", zeit: 120, laenge: 2600,
      haerte: 1.42, tempo: 1.15, deko: "stadt",
      himmel: ["#0b1116", "#1d2626", "#3b432f"], mond: "#ffe6a3",
      stadt: "#101b1f", stadt2: "#1a2c30", fenster: "#ffd36e",
      boden: "#26302c", strasse: "#161c1d", kante: "#4b5d52", akzent: "#e8cd8e",
      text: "Die letzte Straße nach Hause. Der Bop-König wartet schon.",
      spezial: { name: "Die große Bop-Welle", spruch: "Alle einmal bitte zur Seite.", radius: 168, schaden: 38 },
      wellen: [
        { bei: 260, typen: ["boxer", "dog", "karate"] },
        { bei: 820, typen: ["biker", "oma", "zwerg", "punk"] },
        { bei: 1430, typen: ["bauch", "basketballer", "gorilla", "zauberer"] },
        { bei: 2050, typen: ["koenig"], boss: true }
      ]
    }
  ];

  /* Grundwerte der Gegner. Die Bühnenhärte skaliert Leben, Tempo und Schaden.
     ki: takt (Abklingfaktor für normale Angriffe, klein = schneller),
     combo (Schläge hintereinander), dodge (Ausweichchance 0..1),
     block (Blockchance 0..1), konter (sofortiger Gegenschlag nach Block),
     kreisen (läuft auf die andere Seite), lauerer (wartet auf eine Lücke),
     flink (Tempofaktor beim Herangehen), wutSchwelle (nur Anzugträger),
     unruhig (Punk: zappelt und wechselt die Richtung). */
  var TYPEN = {
    schlaeger: {
      name: "Schläger", leben: 34, tempo: 54, reichweite: 58, schaden: 9,
      ausholen: 0.42, erholen: 0.72, punkte: 100, breite: 42, hoehe: 112,
      farbe: "#7c4bd0", haut: "#e8b98d", waffe: "knueppel",
      spezial: "Knüppel-Karussell",
      ki: { takt: 0.95, combo: 2, dodge: 0, block: 0.08, konter: false }
    },
    dog: {
      name: "Straßenhund", leben: 26, tempo: 92, reichweite: 50, schaden: 7,
      ausholen: 0.3, erholen: 0.55, punkte: 120, breite: 64, hoehe: 54,
      farbe: "#a9703c", haut: "#c98b52", tief: true, waffe: "",
      spezial: "Zeckenblitz",
      ki: { takt: 0.72, combo: 1, flink: 1.12, kreisen: false }
    },
    gorilla: {
      name: "Gorilla", leben: 96, tempo: 36, reichweite: 66, schaden: 15,
      ausholen: 0.62, erholen: 0.95, punkte: 350, breite: 64, hoehe: 132,
      farbe: "#3c4550", haut: "#6d7480",
      spezial: "Affenwalze",
      ki: { takt: 1.25, combo: 1, block: 0.18, lauerer: true }
    },
    zwerg: {
      name: "Flaschenzwerg", leben: 30, tempo: 44, reichweite: 0, schaden: 10,
      ausholen: 0.46, erholen: 1.5, punkte: 200, breite: 34, hoehe: 84,
      farbe: "#3f6b4f", haut: "#e0b38a", werfer: true, waffe: "flasche",
      spezial: "Fünfflaschen-Salve",
      ki: { takt: 1.05, combo: 1, dodge: 0.18 }
    },
    basketballer: {
      name: "Basketballer", leben: 62, tempo: 48, reichweite: 96, schaden: 13,
      ausholen: 0.5, erholen: 0.9, punkte: 250, breite: 44, hoehe: 164,
      farbe: "#e0762e", haut: "#c98b52", lang: true,
      spezial: "Slam-Dunk",
      ki: { takt: 1.05, combo: 1, block: 0.15 }
    },
    bauch: {
      name: "Bierbauch", leben: 72, tempo: 38, reichweite: 56, schaden: 12,
      ausholen: 0.55, erholen: 0.85, punkte: 220, breite: 58, hoehe: 112,
      farbe: "#4d7f8f", haut: "#e0b38a", bauch: true,
      spezial: "Bierlawine",
      ki: { takt: 1.15, combo: 1, block: 0.12 }
    },
    karate: {
      name: "Karatekämpfer", leben: 46, tempo: 68, reichweite: 68, schaden: 11,
      ausholen: 0.3, erholen: 0.55, punkte: 180, breite: 40, hoehe: 116,
      farbe: "#e7e3d6", haut: "#d9a273", gurt: "#1b1b1b",
      spezial: "Drachen-Wirbeltritt",
      ki: { takt: 0.72, combo: 2, dodge: 0.28 }
    },
    biker: {
      name: "Motorradrowdy", leben: 58, tempo: 58, reichweite: 60, schaden: 16,
      ausholen: 0.7, erholen: 1.1, punkte: 300, breite: 58, hoehe: 118,
      farbe: "#33323c", haut: "#d9a273", rasen: true,
      spezial: "Feuer-Wheelie",
      ki: { takt: 1.0, combo: 1 }
    },
    oma: {
      name: "Oma mit Tasche", leben: 34, tempo: 40, reichweite: 0, schaden: 11,
      ausholen: 0.5, erholen: 1.7, punkte: 150, breite: 38, hoehe: 96,
      farbe: "#b06b8f", haut: "#e6bd9a", werfer: true, waffe: "handtasche",
      spezial: "Handtaschen-Hurrikan",
      ki: { takt: 1.15, combo: 1, dodge: 0.15 }
    },
    maedchen: {
      name: "Kleines Mädchen", leben: 1, tempo: 48, reichweite: 0, schaden: 0,
      ausholen: 0, erholen: 0, punkte: 0, breite: 30, hoehe: 76,
      farbe: "#ff9ec4", haut: "#f0c9a8", harmlos: true,
      spezial: "Heul-Konzert",
      ki: {}
    },
    meister: {
      name: "Dojo-Meister", leben: 230, tempo: 62, reichweite: 84, schaden: 17,
      ausholen: 0.42, erholen: 0.7, punkte: 1200, breite: 46, hoehe: 124,
      farbe: "#2e2e38", haut: "#d9a273", gurt: "#d43b3b", boss: true,
      spezial: "Drachenodem",
      ki: { takt: 0.8, combo: 3, dodge: 0.35, block: 0.38, konter: true, lauerer: true }
    },
    riese: {
      name: "Der Riese", leben: 280, tempo: 40, reichweite: 84, schaden: 19,
      ausholen: 0.7, erholen: 0.9, punkte: 1400, breite: 78, hoehe: 156,
      farbe: "#46515c", haut: "#7d8490", boss: true,
      spezial: "Erdriss",
      ki: { takt: 1.2, combo: 1, block: 0.28 }
    },
    koenig: {
      name: "Der Bop-König", leben: 360, tempo: 52, reichweite: 78, schaden: 20,
      ausholen: 0.52, erholen: 0.75, punkte: 2000, breite: 70, hoehe: 142,
      farbe: "#7b2d3a", haut: "#e0b38a", bauch: true, boss: true,
      spezial: "Thronsturz",
      ki: { takt: 0.88, combo: 2, block: 0.28, konter: true }
    },
    opa: {
      name: "Opa mit Stock", leben: 40, tempo: 32, reichweite: 64, schaden: 11,
      ausholen: 0.48, erholen: 0.95, punkte: 180, breite: 40, hoehe: 102,
      farbe: "#a58a68", haut: "#e8c3a0", waffe: "gehstock",
      spezial: "Rentner-Kopfnuss",
      ki: { takt: 1.2, combo: 1, dodge: 0.15, block: 0.15, lauerer: true }
    },
    boxer: {
      name: "Boxer", leben: 52, tempo: 74, reichweite: 56, schaden: 10,
      ausholen: 0.24, erholen: 0.5, punkte: 240, breite: 40, hoehe: 114,
      farbe: "#d43b3b", haut: "#b97a52",
      spezial: "Der Tiefschlag",
      ki: { takt: 0.65, combo: 3, dodge: 0.35, block: 0.35, konter: true, flink: 1.08, kreisen: true }
    },
    bodybuilder: {
      name: "Bodybuilder", leben: 110, tempo: 40, reichweite: 64, schaden: 16,
      ausholen: 0.58, erholen: 0.95, punkte: 380, breite: 60, hoehe: 126,
      farbe: "#e08a2e", haut: "#d39a63",
      spezial: "Atlas-Wurf",
      ki: { takt: 1.15, combo: 1, block: 0.25 }
    },
    punk: {
      name: "Punk", leben: 42, tempo: 80, reichweite: 64, schaden: 9,
      ausholen: 0.24, erholen: 0.45, punkte: 210, breite: 38, hoehe: 110,
      farbe: "#3ad17a", haut: "#d6b18c",
      spezial: "Pogo-Sturzflug",
      ki: { takt: 0.6, combo: 2, dodge: 0.25, flink: 1.18, kreisen: true, unruhig: true }
    },
    koch: {
      name: "Koch", leben: 58, tempo: 52, reichweite: 68, schaden: 12,
      ausholen: 0.38, erholen: 0.7, punkte: 260, breite: 46, hoehe: 116,
      farbe: "#f2efe6", haut: "#e0b083",
      spezial: "Pfannen-Flip",
      ki: { takt: 0.9, combo: 2, block: 0.3, konter: true }
    },
    ninja: {
      name: "Ninja", leben: 46, tempo: 84, reichweite: 60, schaden: 12,
      ausholen: 0.22, erholen: 0.42, punkte: 280, breite: 36, hoehe: 112,
      farbe: "#2b2d52", haut: "#d6a273",
      spezial: "Schattensturm",
      ki: { takt: 0.65, combo: 2, dodge: 0.55, flink: 1.15, kreisen: true }
    },
    anzug: {
      name: "Anzugträger", leben: 66, tempo: 58, reichweite: 58, schaden: 12,
      ausholen: 0.34, erholen: 0.65, punkte: 300, breite: 40, hoehe: 118,
      farbe: "#2e4a6b", haut: "#e5bb96",
      spezial: "Aktenkoffer-Slam",
      ki: { takt: 1.0, combo: 2, dodge: 0.25, block: 0.35, konter: true, lauerer: true, wutSchwelle: 0.55 }
    },
    tuersteher: {
      name: "Türsteher", leben: 120, tempo: 34, reichweite: 70, schaden: 17,
      ausholen: 0.56, erholen: 1.0, punkte: 420, breite: 68, hoehe: 146,
      farbe: "#1f232b", haut: "#c98b5e", bauch: true,
      spezial: "Rammbock",
      ki: { takt: 1.3, combo: 1, block: 0.45, konter: false }
    },
    rollschuhe: {
      name: "Rollschuhfahrer", leben: 44, tempo: 94, reichweite: 60, schaden: 10,
      ausholen: 0.22, erholen: 0.5, punkte: 230, breite: 38, hoehe: 108,
      farbe: "#20b8b0", haut: "#e6bd9a",
      spezial: "Kufen-Salve",
      ki: { takt: 0.6, combo: 2, dodge: 0.35, flink: 1.25, kreisen: true }
    },
    zauberer: {
      name: "Zauberer", leben: 50, tempo: 48, reichweite: 58, schaden: 11,
      ausholen: 0.38, erholen: 0.7, punkte: 270, breite: 40, hoehe: 118,
      farbe: "#5a3d8f", haut: "#e3b894",
      spezial: "Zylinder-Zauber",
      ki: { takt: 1.0, combo: 1, dodge: 0.4, block: 0 }
    },
    kellner: {
      name: "Kellner", leben: 50, tempo: 64, reichweite: 62, schaden: 11,
      ausholen: 0.3, erholen: 0.55, punkte: 240, breite: 38, hoehe: 114,
      farbe: "#2f7d74", haut: "#e0b083",
      spezial: "Tablett-Tornado",
      ki: { takt: 0.82, combo: 2, dodge: 0.25, block: 0.2, konter: true, flink: 1.05 }
    }
  };

  function stufe(nr) {
    nr = Math.max(1, Math.min(9, parseInt(nr, 10) || 1));
    return STUFEN[nr - 1];
  }

  window.BopLevel = { STUFEN: STUFEN, TYPEN: TYPEN, stufe: stufe };
})();
