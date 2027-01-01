/* ===========================================================================
   GECKO REBORN – Mechanik und Schnittstelle 2.0
   ---------------------------------------------------------------------------
   Ein Durchlauf führt vom Flüsterwald bis zu den Sturmklippen.

   Öffentlich ist ausschließlich window.GeckoReborn (eingefroren).
   Aktionen: angriff, spezial, ausweichen, richtung, pause, weiter,
             onlineEingabe, onlineStand, onlinePartnerWeg, lager, begleiter,
             tick, umgebung (die letzten beiden nur für Prüfungen).
   Gold, Ausrüstung, Talente, Schmiedekünste, Begleiter und Freischaltungen
   werden dauerhaft im Speicherstand gehalten. Im Lager gilt: kämpfen,
   sammeln, sterben, verbessern und stärker erneut starten.
   ========================================================================= */
(function () {
  "use strict";

  if (window.GeckoReborn) return;

  var GRAFIK = window.TGGeckoRebornGrafik;
  try { delete window.TGGeckoRebornGrafik; } catch (e) { /* nur aufräumen */ }

  var VERSION = "2.5.0";
  var BAU = 2;
  var SPEICHER = "gecko-reborn-spielstand";
  var META_VERSION = 4;
  var metaSchmutzig = false;

  var STUFEN_XP = [0, 40, 110, 220, 380, 600, 900, 1300, 1800, 2400, 3100, 3900, 4800];
  var STUFEN = {
    gemuetlich: { name: "Gemütlich", kurz: "Wenig Gegner · sanfte Treffer", hp: 0.82, dmg: 0.62, anzahl: 12, heilung: 1.35, glut: 0.9, gold: 0.9 },
    normal: { name: "Normal", kurz: "Ausgewogen · gutes Tempo", hp: 1, dmg: 1, anzahl: 15, heilung: 1, glut: 1, gold: 1 },
    herausfordernd: { name: "Herausfordernd", kurz: "Stärkere Gegner · mehr Lohn", hp: 1.32, dmg: 1.32, anzahl: 19, heilung: 0.9, glut: 1.3, gold: 1.3 }
  };
  var STIL_NAMEN = { normal: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
  var STIL_SHARED = { normal: "klassisch", maedchen: "maedchen", buben: "buben" };
  var SHARED_STIL = { klassisch: "normal", maedchen: "maedchen", buben: "buben" };

  var SKILLS = [
    { id: "leben", symbol: "❤️", name: "Leben", farbe: "#d76a72",
      text: "Mehr Lebenspunkte. Jede Stufe gibt 18 max. Leben – mehr Luft für Fehler.",
      kosten: [25, 60, 110, 180], wert: function (n) { return "+" + (n * 18) + " max. Leben"; } },
    { id: "angriff", symbol: "⚔️", name: "Angriff", farbe: "#dfa65c",
      text: "Mehr Schaden mit jeder Waffe. Jede Stufe erhöht deinen Angriff um 12 %.",
      kosten: [25, 60, 110, 180], wert: function (n) { return "+" + (n * 12) + " % Schaden"; } },
    { id: "verteidigung", symbol: "🛡️", name: "Verteidigung", farbe: "#7fa9cf",
      text: "Weniger erlittener Schaden. Jede Stufe nimmt dir 7 % der Treffer ab.",
      kosten: [25, 60, 110, 180], wert: function (n) { return "−" + (n * 7) + " % Schaden"; } },
    { id: "bewegung", symbol: "👟", name: "Bewegung", farbe: "#8fc9a0",
      text: "Schneller laufen, schneller ausweichen. Jede Stufe gibt 7 % Tempo.",
      kosten: [25, 60, 110, 180], wert: function (n) { return "+" + (n * 7) + " % Tempo"; } },
    { id: "beute", symbol: "🍀", name: "Beute", farbe: "#b9a0e8",
      text: "Bessere Chancen auf Herzen, Waffen und Gold. Jede Stufe erhöht die Beute um 12 %.",
      kosten: [25, 60, 110, 180], wert: function (n) { return "+" + (n * 12) + " % Beuteglück"; } }
  ];

  var GEFAHRTEN = [
    { id: "buffer", name: "Buffer", symbol: "✦", stufe: 3, sprite: "buffer",
      kosten: [50, 110, 200], max: 3,
      text: "Stärkt dich kurz: mehr Schaden, weniger erlittener Schaden." },
    { id: "heiler", name: "Heiler", symbol: "♥", stufe: 4, sprite: "heiler",
      kosten: [50, 110, 200], max: 3,
      text: "Heilt dich regelmäßig – auch mitten im Getümmel." },
    { id: "schuetzer", name: "Beschützer", symbol: "⬡", stufe: 5, sprite: "schuetzer",
      kosten: [50, 110, 200], max: 3,
      text: "Lenkt Gegner in deiner Nähe von dir ab." }
  ];

  var WAFFEN = [
    { id: "holzschwert", name: "Holzschwert", art: "holzschwert", schaden: 1, takt: 0.38, reichweite: 74, beschreibung: "Solide und schnell.",
      bild: "holzschwert.webp", preis: 0, kosten: [35, 70, 130], max: 3, verbesserung: 0.225 },
    { id: "dornenklinge", name: "Dornenklinge", art: "dornenklinge", schaden: 1.55, takt: 0.40, reichweite: 82, beschreibung: "Mehr Schaden, etwas langsamer.",
      bild: "dornenklinge.webp", preis: 90, kosten: [35, 70, 130], max: 3, verbesserung: 0.225 },
    { id: "kristallaxt", name: "Kristallaxt", art: "kristallaxt", schaden: 2.38, takt: 0.42, reichweite: 92, beschreibung: "Schwer, weit und wuchtig.",
      bild: "kristallaxt.webp", preis: 220, kosten: [35, 70, 130], max: 3, verbesserung: 0.225 }
  ];
  var RUESTUNG = [
    { id: "blattweste", name: "Blattweste", schutz: 0, bild: "blattweste.webp", preis: 0, kosten: [30, 65, 120], max: 3, verbesserung: 0.0525 },
    { id: "moosmantel", name: "Moosmantel", schutz: 0.12, bild: "moosmantel.webp", preis: 80, kosten: [30, 65, 120], max: 3, verbesserung: 0.0525 },
    { id: "drachenschuppe", name: "Drachenschuppe", schutz: 0.23, bild: "drachenschuppe.webp", preis: 200, kosten: [30, 65, 120], max: 3, verbesserung: 0.0525 }
  ];
  // Pro Form drei Ränge. Die lokalen Stufen 0..2 bleiben für die Kampfwerte erhalten.
  const pfade = {
    waffe: {formen:WAFFEN, kosten:[[0,0],[12,12],[20,20],[38,28],[45,38],[55,52],[70,65],[85,85],[105,110]]},
    ruestung: {formen:RUESTUNG, kosten:[[0,0],[10,10],[18,18],[32,25],[40,34],[50,44],[60,58],[75,75],[95,100]]}
  };
  function rangVon(a,typ) { return a[typ]*3 + a.stufe[typ][a[typ]] + 1; }
  function setzeRang(a,typ,rang) {
    const index=Math.floor((rang-1)/3);
    a[typ]=index;
    for(let i=0;i<=index;i++) {
      a.besitz[typ][i]=true;
      a.stufe[typ][i]=i===index?(rang-1)%3:2;
    }
  }
  function naechsterRang(a,typ) {
    const rang=rangVon(a,typ), pfad=pfade[typ];
    if(rang>=pfad.formen.length*3) return null;
    const [gold,glut]=pfad.kosten[rang];
    return {rang:rang+1,index:Math.floor(rang/3),stufe:rang%3,gold,glut};
  }
  var GEGENSTAENDE = [
    { id: "gluecksring", name: "Glücksring", bild: "ring.webp", preis: 70, kosten: [40, 85, 150], max: 3,
      text: "Mehr Gold aus jeder Beute.",
      wert: function (n) { return "+" + (n * 6) + " % Gold"; } },
    { id: "lebenselixier", name: "Lebenselixier", bild: "elixier.webp", preis: 100, kosten: [40, 85, 150], max: 3,
      text: "Stärkere Heilung durch Tränke, Begleiter und Lagerfeuer.",
      wert: function (n) { return "+" + (n * 12) + " % Heilung"; } },
    { id: "runenschriftrolle", name: "Runenschriftrolle", bild: "schriftrolle.webp", preis: 140, kosten: [40, 85, 150], max: 3,
      text: "Schockwelle und Ausweichen sind schneller wieder bereit.",
      wert: function (n) { return "−" + (n * 8) + " % Abklingzeit"; } }
  ];

  /* Glut ist die zweite Währung: Schmiedearbeit statt Talenten.
     Jede Stufe wirkt sofort und bleibt über alle Läufe erhalten. */
  var SCHMIEDE = [
    { id: "klinge", symbol: "⚔", name: "Klinge", max: 5, kosten: [35, 75, 130, 200, 290],
      text: "Jede Stufe schärft das Schwert um 10 % Schaden.",
      wert: function (n) { return "+" + (n * 10) + " % Schwertschaden"; } },
    { id: "wucht", symbol: "◎", name: "Wucht", max: 3, kosten: [55, 115, 190],
      text: "Weiterer Rundumschlag: Der Kreis wird größer und trifft früher.",
      wert: function (n) { return "+" + (n * 12) + " % Schlagradius"; } },
    { id: "tempo", symbol: "⚡", name: "Tempo", max: 3, kosten: [60, 125, 205],
      text: "Schnellere Schläge. Zwischen zwei Hieben bleibt weniger Pause.",
      wert: function (n) { return "−" + (n * 7) + " % Abklingzeit"; } },
    { id: "herz", symbol: "❤", name: "Herzkern", max: 4, kosten: [45, 95, 160, 245],
      text: "Mehr Lebensenergie für lange Kämpfe.",
      wert: function (n) { return "+" + (n * 16) + " max. Leben"; } },
    { id: "haut", symbol: "🛡", name: "Schuppenhaut", max: 3, kosten: [50, 110, 185],
      text: "Härtet die Haut gegen jeden Treffer.",
      wert: function (n) { return "−" + (n * 5) + " % erlittener Schaden"; } },
    { id: "krit", symbol: "✦", name: "Glutblick", max: 3, kosten: [70, 145, 230],
      text: "Findet die Lücke: höhere Chance auf kritische Treffer.",
      wert: function (n) { return (8 + n * 5) + " % kritische Chance"; } },
    { id: "raub", symbol: "🩸", name: "Lebensraub", max: 2, kosten: [140, 260],
      text: "Jeder Treffer gibt ein wenig Leben zurück.",
      wert: function (n) { return "Heilung von " + (n * 3.5) + " % des Schadens"; } },
    { id: "aufladung", symbol: "☄", name: "Aufladung", max: 1, kosten: [170],
      text: "Halte den Angriff: Das Schwert lädt sich auf und entfesselt einen Donnerhieb.",
      wert: function () { return "Donnerhieb freigeschaltet"; } },
    { id: "schock", symbol: "◉", name: "Schockwelle", max: 3, kosten: [110, 210, 330],
      text: "Die Spezialfähigkeit wird größer und härter.",
      wert: function (n) { return "+" + (n * 14) + " % Radius · +" + (n * 22) + " % Schaden"; } },
    { id: "wind", symbol: "➤", name: "Windschritt", max: 2, kosten: [90, 180],
      text: "Der Ausweichschritt ist schneller wieder bereit.",
      wert: function (n) { return "−" + (n * 0.24).toFixed(2).replace(".", ",") + " s Abklingzeit"; } }
  ];

  /* Drei Gebiete, die in einem Lauf nacheinander erobert werden. Jedes hat
     eigene Gegner, einen Wächter und ein Tor zum nächsten Abschnitt. */
  var GEBIETE = [
    {
      id: "fluesterwald", name: "Flüsterwald", breite: 3450, hoehe: 1950,
      lager: { x: 300, y: 900 }, arena: { x: 3160, y: 860 }, start: { x: 475, y: 900 },
      tor: { x: 3360, y: 860 }, schwelle: 16, anzahl: 48, sperreX: 2900,
      gegner: ["schleim", "flatter", "pilz", "wolf", "geist"],
      abschnitte: [
        { name: "Waldrand", t: 0.00, art: "lichtung" },
        { name: "Dornensteig", t: 0.15, art: "eng" },
        { name: "Pilzlichtung", t: 0.30, art: "lichtung" },
        { name: "Wolfsrevier", t: 0.46, art: "wald" },
        { name: "Nebelmoor", t: 0.62, art: "moor" },
        { name: "Wächterhain", t: 0.79, art: "hain" }
      ],
      hindernisse: [
        { t: 0.105, art: "eng" }, { t: 0.21, art: "hain" }, { t: 0.355, art: "platz" },
        { t: 0.50, art: "hain" }, { t: 0.575, art: "eng" }, { t: 0.69, art: "platz" },
        { t: 0.755, art: "ruine" }, { t: 0.865, art: "tor" }
      ],
      boss: { art: "hueter", name: "Wurzelwächter", hp: 250, tempo: 34, schaden: 13, r: 44, groesse: 116 },
      torText: "Das Tor zur Glutschlucht ist offen.",
      ziel: "Besiege den Wurzelwächter im Osten"
    },
    {
      id: "glutschlucht", name: "Glutschlucht", breite: 3500, hoehe: 1950,
      lager: { x: 250, y: 980 }, arena: { x: 3240, y: 860 }, start: { x: 320, y: 1090 },
      tor: { x: 3420, y: 860 }, schwelle: 17, anzahl: 52, sperreX: 2960,
      gegner: ["glutling", "aschefliege", "golem", "schleim", "wolf"],
      abschnitte: [
        { name: "Glutrand", t: 0.00, art: "rand" },
        { name: "Basaltstufen", t: 0.15, art: "stufen" },
        { name: "Lavafurten", t: 0.31, art: "furten" },
        { name: "Aschenkehle", t: 0.47, art: "kehle" },
        { name: "Schmiedeschlund", t: 0.63, art: "schlund" },
        { name: "Glutpass", t: 0.80, art: "pass" }
      ],
      hindernisse: [
        { t: 0.105, art: "eng", form: "saeule" }, { t: 0.215, art: "pfeiler", form: "saeule" },
        { t: 0.355, art: "platz", form: "saeule" }, { t: 0.50, art: "eng", form: "stein" },
        { t: 0.565, art: "ruine", form: "saeule" }, { t: 0.69, art: "platz", form: "stein" },
        { t: 0.755, art: "pfeiler", form: "saeule" }, { t: 0.865, art: "tor", form: "saeule" }
      ],
      boss: { art: "koloss", name: "Glutkoloss", hp: 430, tempo: 26, schaden: 17, r: 52, groesse: 138 },
      torText: "Der Weg zum Wurzelthron ist frei.",
      ziel: "Zerschlage den Glutkoloss in der Schlucht"
    },
    {
      id: "wurzelthron", name: "Wurzelthron", breite: 3450, hoehe: 1950,
      lager: { x: 260, y: 930 }, arena: { x: 3160, y: 840 }, start: { x: 330, y: 1040 },
      tor: { x: 3340, y: 840 }, schwelle: 0, anzahl: 48, sperreX: 0,
      gegner: ["geist", "flatter", "wolf", "golem"],
      abschnitte: [
        { name: "Wurzelpforte", t: 0.00, art: "pforte" },
        { name: "Flechtwerk", t: 0.15, art: "flechtwerk" },
        { name: "Leuchtpilzgrund", t: 0.31, art: "pilzgrund" },
        { name: "Dornenhof", t: 0.47, art: "hof" },
        { name: "Steinwurzelgang", t: 0.64, art: "gang" },
        { name: "Thronvorplatz", t: 0.81, art: "vorplatz" }
      ],
      hindernisse: [
        { t: 0.10, art: "eng", form: "baum" }, { t: 0.22, art: "hain" },
        { t: 0.35, art: "platz" }, { t: 0.50, art: "ruine", form: "baum" },
        { t: 0.57, art: "hain" }, { t: 0.70, art: "eng", form: "baum" },
        { t: 0.77, art: "platz" }, { t: 0.87, art: "tor", form: "baum" }
      ],
      boss: { art: "koenig", name: "Wurzelkönig", hp: 760, tempo: 30, schaden: 18, r: 54, groesse: 158 },
      torText: "Der Weg in die Kristallhöhlen ist frei.",
      ziel: "Stürze den Wurzelkönig"
    },
    {
      id: "kristallhoehlen", name: "Kristallhöhlen", breite: 2800, hoehe: 1700,
      lager: { x: 240, y: 860 }, arena: { x: 2440, y: 820 }, start: { x: 330, y: 930 },
      tor: { x: 2640, y: 820 }, schwelle: 12, anzahl: 30,
      gegner: ["kristallkriecher", "hoehenflatterer", "kristallgeist", "sporenwaechter", "golem"],
      boss: { art: "kristallhueter", name: "Kristallwächter", hp: 620, tempo: 30, schaden: 18, r: 50, groesse: 148 },
      torText: "Der Abstieg in die versunkenen Ruinen ist offen.",
      ziel: "Zerschlage den Kristallwächter in der großen Halle"
    },
    {
      id: "ruinen", name: "Versunkene Ruinen", breite: 3000, hoehe: 1800,
      lager: { x: 240, y: 900 }, arena: { x: 2660, y: 860 }, start: { x: 340, y: 980 },
      tor: { x: 2860, y: 860 }, schwelle: 13, anzahl: 32,
      gegner: ["sumpfschleim", "wassergeist", "mooswolf", "golem", "kristallgeist"],
      boss: { art: "tempelwaechter", name: "Tempelwächter", hp: 700, tempo: 28, schaden: 19, r: 52, groesse: 152 },
      torText: "Der Aufstieg zu den Sturmklippen ist frei.",
      ziel: "Erwecke den Tempelwächter nicht umsonst"
    },
    {
      id: "sturmklippen", name: "Sturmklippen", breite: 3200, hoehe: 1600,
      lager: { x: 260, y: 820 }, arena: { x: 2880, y: 800 }, start: { x: 360, y: 900 },
      tor: { x: 3060, y: 800 }, schwelle: 14, anzahl: 33,
      gegner: ["klippenkrabbe", "sturmflatter", "windgeist", "golem", "mooswolf"],
      boss: { art: "sturmriese", name: "Sturmriese", hp: 780, tempo: 32, schaden: 21, r: 56, groesse: 164 },
      torText: "",
      ziel: "Bezwinge den Sturmriesen auf der letzten Klippe"
    }
  ];

  /* Schwierigkeitskurve über die drei Gebiete. Die Werte multiplizieren die
     Grundwerte der Gegnertypen; Takt und Aggressivität wachsen mit, damit sich
     die Gebiete nicht nur in den Lebenspunkten unterscheiden.
       hp/dmg      Lebenspunkte und Schaden
       tempo       Lauftempo
       takt        Pause zwischen zwei Kontakttreffern (kleiner = häufiger)
       aggression  Sichtweite und Angriffsauslöser
       elite       Anteil besonders zäher Gegner
       fern        Pause zwischen Fernangriffen (kleiner = häufiger)
       bossDmg/bossTakt  dasselbe für die Wächter */
  var GEBIET_STAERKE = [
    { hp: 1.00, dmg: 1.00, tempo: 1.00, takt: 1.10, aggression: 0.92, elite: 0.00, fern: 1.00, bossDmg: 1.00, bossTakt: 1.05 },
    { hp: 1.45, dmg: 1.30, tempo: 1.10, takt: 0.84, aggression: 1.12, elite: 0.12, fern: 0.85, bossDmg: 1.15, bossTakt: 0.92 },
    { hp: 2.10, dmg: 1.62, tempo: 1.18, takt: 0.66, aggression: 1.30, elite: 0.34, fern: 0.72, bossDmg: 1.35, bossTakt: 0.80 },
    { hp: 2.55, dmg: 1.72, tempo: 1.22, takt: 0.62, aggression: 1.36, elite: 0.36, fern: 0.68, bossDmg: 1.34, bossTakt: 0.77 },
    { hp: 2.95, dmg: 1.82, tempo: 1.26, takt: 0.58, aggression: 1.42, elite: 0.38, fern: 0.64, bossDmg: 1.42, bossTakt: 0.74 },
    { hp: 3.40, dmg: 1.92, tempo: 1.30, takt: 0.54, aggression: 1.50, elite: 0.40, fern: 0.60, bossDmg: 1.50, bossTakt: 0.71 }
  ];
  function staerkeWerte(gebiet) {
    return GEBIET_STAERKE[clamp(gebiet == null ? (S.gebiet || 0) : gebiet, 0, GEBIET_STAERKE.length - 1)];
  }

  var TYPEN = {
    schleim: { name: "Moos-Schleim", sprite: "schleim", hp: 30, tempo: 42, r: 17, groesse: 36, schaden: 8, glut: 5, gold: [2, 4], sicht: 225 },
    flatter: { name: "Flaumflatterer", sprite: "flatter", hp: 23, tempo: 78, r: 14, groesse: 32, schaden: 6, glut: 5, gold: [2, 4], sicht: 295 },
    pilz: { name: "Sporenpilz", sprite: "pilz", hp: 38, tempo: 28, r: 17, groesse: 40, schaden: 7, glut: 6, gold: [3, 5], sicht: 300, schussWeite: 245, schussMin: 95 },
    wolf: { name: "Waldwölfchen", sprite: "wolf", hp: 52, tempo: 54, r: 20, groesse: 48, schaden: 11, glut: 8, gold: [3, 6], sicht: 330 },
    geist: { name: "Nebelgeist", sprite: "geist", hp: 34, tempo: 42, r: 16, groesse: 42, schaden: 9, glut: 7, gold: [3, 5], sicht: 300, schussWeite: 225, schussMin: 80 },
    glutling: { name: "Glutling", sprite: "glutling", hp: 34, tempo: 96, r: 15, groesse: 34, schaden: 9, glut: 7, gold: [3, 6], sicht: 270, feuer: true },
    aschefliege: { name: "Aschefliege", sprite: "aschefliege", hp: 28, tempo: 86, r: 14, groesse: 32, schaden: 7, glut: 6, gold: [2, 5], sicht: 300, feuer: true },
    golem: { name: "Steinwächter", sprite: "golem", hp: 92, tempo: 26, r: 21, groesse: 52, schaden: 14, glut: 12, gold: [5, 9], sicht: 245, haerte: 0.82 },
    hueter: { name: "Wurzelwächter", sprite: "hueter", hp: 250, tempo: 34, r: 44, groesse: 116, schaden: 13, glut: 30, gold: [14, 22] },
    koloss: { name: "Glutkoloss", sprite: "koloss", hp: 430, tempo: 26, r: 52, groesse: 138, schaden: 17, glut: 45, gold: [22, 34] },
    koenig: { name: "Wurzelkönig", sprite: "boss", hp: 760, tempo: 30, r: 54, groesse: 158, schaden: 18, glut: 70, gold: [30, 45] },
    kristallkriecher: { name: "Kristallkriecher", sprite: "kristallkriecher", hp: 46, tempo: 74, r: 17, groesse: 38, schaden: 10, glut: 8, gold: [4, 7], sicht: 255, haerte: 0.92 },
    hoehenflatterer: { name: "Höhlenflatterer", sprite: "flatter", hp: 30, tempo: 94, r: 14, groesse: 32, schaden: 8, glut: 7, gold: [3, 5], sicht: 310 },
    kristallgeist: { name: "Kristallgeist", sprite: "geist", hp: 44, tempo: 48, r: 16, groesse: 42, schaden: 10, glut: 8, gold: [4, 6], sicht: 315 },
    sporenwaechter: { name: "Sporenwächter", sprite: "pilz", hp: 56, tempo: 30, r: 18, groesse: 42, schaden: 10, glut: 9, gold: [4, 6], sicht: 315, schussWeite: 250, schussMin: 95 },
    sumpfschleim: { name: "Sumpfschleim", sprite: "schleim", hp: 64, tempo: 44, r: 19, groesse: 40, schaden: 11, glut: 9, gold: [4, 7], sicht: 230 },
    wassergeist: { name: "Wassergeist", sprite: "wassergeist", hp: 58, tempo: 50, r: 17, groesse: 44, schaden: 12, glut: 10, gold: [4, 8], sicht: 330 },
    mooswolf: { name: "Mooswolf", sprite: "wolf", hp: 84, tempo: 62, r: 20, groesse: 48, schaden: 14, glut: 11, gold: [5, 8], sicht: 345 },
    klippenkrabbe: { name: "Klippenkrabbe", sprite: "krabbe", hp: 70, tempo: 58, r: 19, groesse: 40, schaden: 13, glut: 10, gold: [5, 8], sicht: 260, haerte: 0.9 },
    sturmflatter: { name: "Sturmflatterer", sprite: "sturmflatter", hp: 48, tempo: 104, r: 15, groesse: 34, schaden: 10, glut: 9, gold: [4, 6], sicht: 335 },
    windgeist: { name: "Windgeist", sprite: "geist", hp: 62, tempo: 54, r: 17, groesse: 44, schaden: 12, glut: 10, gold: [5, 7], sicht: 340 },
    kristallhueter: { name: "Kristallwächter", sprite: "kristallhueter", hp: 620, tempo: 30, r: 50, groesse: 148, schaden: 18, glut: 55, gold: [26, 40] },
    tempelwaechter: { name: "Tempelwächter", sprite: "tempelwaechter", hp: 700, tempo: 28, r: 52, groesse: 152, schaden: 19, glut: 65, gold: [30, 44] },
    sturmriese: { name: "Sturmriese", sprite: "sturmriese", hp: 780, tempo: 32, r: 56, groesse: 164, schaden: 21, glut: 80, gold: [34, 48] }
  };

  var dom = {};
  var canvas, ctx, startVorschau;
  // Interne Bühnenauflösung: breit 960×540, im Hochformat entsprechend höher.
  var sicht = { b: 960, h: 540 };
  var bereit = false;
  var loeseBereit;
  var bereitVersprechen = new Promise(function (auf) { loeseBereit = auf; });
  var timer = new Set();
  var letzteZeit = 0;
  var letzterSchleifenfehler = "";
  var letzteHudZeit = 0;
  var meta = standardMeta();
  var AUSWAHL = { modus: "solo", stufe: "normal", stil: "normal", begleiter: "" };
  var lagerKontext = "start";
  var campTab = "talente";
  var lagerTitelOverride = "";
  var TOUCH_MODUS = "direkt";
  var touchHinweisTimer = 0;
  try { if (localStorage.getItem("gecko-reborn-touch") === "tasten") TOUCH_MODUS = "tasten"; } catch (e) { /* optional */ }
  // Bildqualität: 2 = voll, 1 = ohne Ambienteschleier, 0 = zusätzlich weniger
  // Partikel und kleinere Innenauflösung. Wird aus der Bildzeit nachgeregelt.
  var QUALITAET_MAX = 2;
  var qualitaet = 2;
  try {
    var qGespeichert = parseInt(localStorage.getItem("gecko-reborn-qualitaet"), 10);
    if (qGespeichert >= 0 && qGespeichert <= QUALITAET_MAX) qualitaet = qGespeichert;
  } catch (e) { /* optional */ }
  var bildFenster = { n: 0, summe: 0, langsam: 0, schnell: 0 };
  var feldRect = null, stickRect = null, stickLetzt = "";
  var sharedStilAktiv = false;

  function leererZustand() {
    return {
      phase: "start",
      laeuft: false,
      pausiert: false,
      tick: 0,
      zeit: 0,
      welt: null,
      spieler: null,
      partner: null,
      gegner: [],
      gefaehrten: [],
      loot: [],
      projektile: [],
      partikel: [],
      effekte: [],
      texte: [],
      flaechen: [],
      gebiet: 0,
      schwelle: 8,
      hitstop: 0,
      lade: 0,
      ladeAktiv: false,
      geheim: 0,
      torUebergang: 0,
      abschnittIdx: -1,
      boss: null,
      bossAktiv: false,
      kills: 0,
      siegTimer: 0,
      belohnung: { glut: 0, gold: 0 },
      ergebnis: null,
      endeGesendet: false,
      kamera: { x: 0, y: 0 },
      shake: 0,
      rot: 0,
      mausWelt: { x: 0, y: 0 },
      mausAktiv: false,
      tasten: {},
      stick: { aktiv: false, x: 0, y: 0, id: null },
      lokalRichtung: { x: 0, y: 0 },
      weg: null,
      wegSeite: 0,
      wegStill: 0,
      autoZiel: null,
      autoHalten: false,
      autoHaltenZeit: 0,
      wegZeiger: null,
      gebaeudeZiel: null,
      online: {
        aktiv: false, rolle: "", partnerName: "", partnerBegleiter: "",
        seed: 0, remote: { x: 0, y: 0 }, ausgang: { angriff: false, spezial: false, ausweichen: false },
        ergebnisAngewendet: false, empfang: 0
      }
    };
  }
  var S = leererZustand();

  function zuruecksetzen() {
    timerLeeren();
    // Der dauerhafte Fortschritt bleibt erhalten. Zurückgesetzt wird nur der
    // laufende Durchlauf (Welt, Gegner, Position, Effekte).
    S = leererZustand();
    S.stil = AUSWAHL.stil;
    S.stufe = AUSWAHL.stufe;
    lagerKontext = "start";
    campTab = "talente";
    lagerTitelOverride = "";
  }

  /* ------------------------------------------------------------- Kleinkram */
  /* Klänge über die gemeinsame Soundsteuerung (sound.js). Ohne TGSound,
     bei Stummschaltung oder vor der ersten Bedienung bleibt das Spiel still. */
  var Klang = (function () {
    var letzte = {};
    var geste = false;
    try {
      ["pointerdown", "keydown", "touchstart"].forEach(function (t) {
        window.addEventListener(t, function () { geste = true; }, { once: true, capture: true, passive: true });
      });
    } catch (e) {}
    function bereit() {
      try {
        return geste && typeof TGSound !== "undefined" && TGSound &&
          typeof TGSound.spielen === "function" &&
          (typeof TGSound.an !== "function" || TGSound.an());
      } catch (e) { return false; }
    }
    function spiele(name, abstand, lautstaerke) {
      if (!bereit()) return false;
      var jetzt = performance.now(), m = abstand == null ? 55 : abstand;
      if (letzte[name] != null && jetzt - letzte[name] < m) return false;
      letzte[name] = jetzt;
      try { return TGSound.spielen("arcade-" + name, lautstaerke) !== false; } catch (e) { return false; }
    }
    return { spiele: spiele };
  })();

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function winkelDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function kopie(wert) { return JSON.parse(JSON.stringify(wert)); }
  function zufall(a, b) { return a + Math.random() * (b - a); }
  function ganz(a, b) { return Math.floor(zufall(a, b + 1)); }
  function rng(seed) {
    var s = (seed || 1) >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  function neueId() {
    return "g" + (++S.tick) + "-" + Math.floor(Math.random() * 999999).toString(36);
  }
  function spaeter(fn, ms) {
    var id = setTimeout(function () { timer.delete(id); fn(); }, ms);
    timer.add(id);
    return id;
  }
  function timerLeeren() {
    timer.forEach(function (id) { clearTimeout(id); });
    timer.clear();
  }
  function hatFokus() {
    var a = document.activeElement;
    if (!a) return false;
    var tag = (a.tagName || "").toLowerCase();
    return tag === "button" || tag === "select" || tag === "input" || tag === "textarea" ||
      tag === "a" || a.isContentEditable;
  }

  /* ---------------------------------------------------------- Fortschritt */
  function standardAusruestung() {
    var g = {};
    GEGENSTAENDE.forEach(function (s) { g[s.id] = false; });
    var gs = {};
    GEGENSTAENDE.forEach(function (s) { gs[s.id] = 0; });
    return {
      waffe: 0, ruestung: 0, gegenstand: "",
      besitz: {
        waffe: WAFFEN.map((_,i)=>!i),
        ruestung: RUESTUNG.map((_,i)=>!i),
        gegenstand: g
      },
      stufe: {
        waffe: WAFFEN.map(()=>0),
        ruestung: RUESTUNG.map(()=>0),
        gegenstand: gs
      }
    };
  }

  function standardMeta() {
    var schmiede = {};
    SCHMIEDE.forEach(function (s) { schmiede[s.id] = 0; });
    var bFrei = {};
    var bStufe = {};
    GEFAHRTEN.forEach(function (g) { bFrei[g.id] = false; bStufe[g.id] = 0; });
    return {
      v: META_VERSION,
      glut: 0,
      erfahrung: 0,
      gold: 0,
      siege: 0,
      laeufe: 0,
      besteKills: 0,
      bestesGebiet: 0,
      geheimnisse: 0,
      skills: { leben: 0, angriff: 0, verteidigung: 0, bewegung: 0, beute: 0 },
      schmiede: schmiede,
      ausruestung: standardAusruestung(),
      begleiter: "",
      begleiterFrei: bFrei,
      begleiterStufe: bStufe,
      stufe: "normal",
      stil: "normal"
    };
  }

  /* Lädt Spielstände der Fassungen 1 bis 4. Fehlende Felder werden nur
     ergänzt; Vorhandenes wird nie verworfen oder zurückgesetzt. */
  function metaLaden() {
    var m = standardMeta();
    try {
      var roh = localStorage.getItem(SPEICHER);
      if (!roh) return m;
      var d = JSON.parse(roh);
      if (!d || typeof d !== "object" || Array.isArray(d)) return m;
      m.glut = Math.max(0, Math.floor(Number(d.glut) || 0));
      m.gold = Math.max(0, Math.floor(Number(d.gold) || 0));
      m.siege = Math.max(0, Math.floor(Number(d.siege) || 0));
      m.laeufe = Math.max(0, Math.floor(Number(d.laeufe) || 0));
      m.besteKills = Math.max(0, Math.floor(Number(d.besteKills) || 0));
      m.bestesGebiet = Math.max(0, Math.floor(Number(d.bestesGebiet) || 0));
      m.geheimnisse = Math.max(0, Math.floor(Number(d.geheimnisse) || 0));
      // Fassung 1 hatte Glut nur als Erfahrung. Sie bleibt als Erfahrung
      // erhalten und wird zusätzlich als Startguthaben ausgegeben, damit
      // alte Spielstände weder Stufen noch gesammelte Glut verlieren.
      m.erfahrung = (d.v >= 2 || typeof d.erfahrung === "number")
        ? Math.max(0, Math.floor(Number(d.erfahrung) || 0))
        : m.glut;
      if (d.skills && typeof d.skills === "object") {
        SKILLS.forEach(function (s) {
          m.skills[s.id] = clamp(Math.floor(Number(d.skills[s.id]) || 0), 0, 4);
        });
      }
      if (d.schmiede && typeof d.schmiede === "object") {
        SCHMIEDE.forEach(function (s) {
          m.schmiede[s.id] = clamp(Math.floor(Number(d.schmiede[s.id]) || 0), 0, s.max);
        });
      }
      if (STUFEN[d.stufe]) m.stufe = d.stufe;
      if (STIL_NAMEN[d.stil]) m.stil = d.stil;
      if (typeof d.begleiter === "string") m.begleiter = d.begleiter;
      if (d.begleiterFrei && typeof d.begleiterFrei === "object") {
        GEFAHRTEN.forEach(function (g) { if (d.begleiterFrei[g.id]) m.begleiterFrei[g.id] = true; });
      }
      if (d.begleiterStufe && typeof d.begleiterStufe === "object") {
        GEFAHRTEN.forEach(function (g) {
          m.begleiterStufe[g.id] = clamp(Math.floor(Number(d.begleiterStufe[g.id]) || 0), 0, g.max);
        });
      }
      // Ausrüstung (ab Fassung 3). Alte Stände starten mit Holzschwert und
      // Blattweste; alle übrigen Werte bleiben unverändert erhalten.
      var a = d.ausruestung && typeof d.ausruestung === "object" ? d.ausruestung : null;
      var eigene = standardAusruestung();
      if (a) {
        var b = a.besitz && typeof a.besitz === "object" ? a.besitz : {};
        var st = a.stufe && typeof a.stufe === "object" ? a.stufe : {};
        ["waffe", "ruestung"].forEach(function (art) {
          var arten = art === "waffe" ? WAFFEN : RUESTUNG;
          if (Array.isArray(b[art])) {
            for (var i = 0; i < arten.length; i++) if (b[art][i]) eigene.besitz[art][i] = true;
          }
          if (Array.isArray(st[art])) {
            for (var j = 0; j < arten.length; j++) {
              eigene.stufe[art][j] = clamp(Math.floor(Number(st[art][j]) || 0), 0, arten[j].max);
            }
          }
        });
        GEGENSTAENDE.forEach(function (s) {
          if (b.gegenstand && typeof b.gegenstand === "object" && b.gegenstand[s.id]) eigene.besitz.gegenstand[s.id] = true;
          if (st.gegenstand && typeof st.gegenstand === "object") {
            eigene.stufe.gegenstand[s.id] = clamp(Math.floor(Number(st.gegenstand[s.id]) || 0), 0, s.max);
          }
        });
        for(const typ of Object.keys(pfade)) {
          const index=eigene.besitz[typ].lastIndexOf(true);
          const stufen=eigene.stufe[typ];
          // Alte Investitionen unterhalb der stärksten Form und die dritte
          // lokale Verbesserung einmalig zum damaligen Glutpreis erstatten.
          if(!(d.v>=4)) stufen.forEach((zahl,i)=>{
            m.glut+=pfade[typ].formen[i].kosten.slice(i===index?2:0,zahl).reduce((a,b)=>a+b,0);
          });
          setzeRang(eigene,typ,1+index*3+Math.min(2,stufen[index]));
        }
        var gi = typeof a.gegenstand === "string" ? a.gegenstand : "";
        eigene.gegenstand = (gi && eigene.besitz.gegenstand[gi]) ? gi : "";
      }
      // Ein alt gespeicherter oder ausgewählter Begleiter gilt als freigeschaltet.
      var level = stufeVonGlut(m.erfahrung);
      GEFAHRTEN.forEach(function (g) { if (level >= g.stufe) m.begleiterFrei[g.id] = true; });
      if (m.begleiter && !GEFAHRTEN.some(function (g) { return g.id === m.begleiter; })) m.begleiter = "";
      if (m.begleiter) m.begleiterFrei[m.begleiter] = true;
      m.ausruestung = eigene;
    } catch (e) { /* beschädigter Speicher: im Speicher unverändert lassen */ }
    return m;
  }

  function metaSpeichern() {
    try {
      meta.v = META_VERSION;
      meta.stufe = AUSWAHL.stufe;
      meta.stil = AUSWAHL.stil;
      localStorage.setItem(SPEICHER, JSON.stringify(meta));
      metaSchmutzig = false;
    } catch (e) { /* ohne Speicher bleibt der Lauf spielbar */ }
  }

  function sichern() {
    metaSchmutzig = true;
    metaSpeichern();
  }

  function stufeVonGlut(glut) {
    var n = 1;
    for (var i = 1; i < STUFEN_XP.length; i++) {
      if ((glut || 0) >= STUFEN_XP[i]) n = i + 1;
      else break;
    }
    if (glut >= STUFEN_XP[STUFEN_XP.length - 1]) {
      n = STUFEN_XP.length + Math.floor((glut - STUFEN_XP[STUFEN_XP.length - 1]) / 1000);
    }
    return n;
  }

  function naechsteGlut(glut) {
    var n = stufeVonGlut(glut);
    if (n < STUFEN_XP.length) return STUFEN_XP[n];
    return STUFEN_XP[STUFEN_XP.length - 1] + (n - STUFEN_XP.length + 1) * 1000;
  }

  function stufenStart(n) {
    if (n <= STUFEN_XP.length) return STUFEN_XP[n - 1];
    return STUFEN_XP[STUFEN_XP.length - 1] + (n - STUFEN_XP.length) * 1000;
  }

  function fortschrittProzent() {
    var jetzt = stufeVonGlut(meta.erfahrung);
    var a = stufenStart(jetzt), b = naechsteGlut(meta.erfahrung);
    return Math.max(3, Math.min(100, Math.round((meta.erfahrung - a) / Math.max(1, b - a) * 100)));
  }

  function gefaehrteFrei(id) {
    var g = GEFAHRTEN.find(function (x) { return x.id === id; });
    return Boolean(g && (meta.begleiterFrei[id] || stufeVonGlut(meta.erfahrung) >= g.stufe));
  }

  function zahlText(v, stellen) {
    return Number(v).toFixed(stellen == null ? 2 : stellen).replace(".", ",");
  }

  // Talente, Schmiedekünste und Ausrüstung wirken dauerhaft über alle Läufe.
  function spielerSkills(p) {
    return p && p.skills ? p.skills : meta.skills;
  }
  function schmiedeWert(id) { return meta.schmiede[id] || 0; }
  function maxLebenMit(skills) {
    return 80 + ((skills && skills.leben) || 0) * 18 + schmiedeWert("herz") * 16;
  }
  function maxLeben() { return maxLebenMit(meta.skills); }
  function schadensFaktor(p) { return 1 + (spielerSkills(p).angriff || 0) * 0.12 + schmiedeWert("klinge") * 0.10; }
  function abwehrFaktor(p) { return (1 - (spielerSkills(p).verteidigung || 0) * 0.07) * (1 - schmiedeWert("haut") * 0.05); }
  function tempoFaktor(p) { return 1 + (spielerSkills(p).bewegung || 0) * 0.07; }
  function beuteFaktor() { return 1 + (meta.skills.beute || 0) * 0.12; }
  function ausweichZeit(p) {
    return Math.max(0.9, (2.2 - (spielerSkills(p).bewegung || 0) * 0.14 - schmiedeWert("wind") * 0.24) * abklingFaktor(p));
  }
  function kritChance() { return 0.08 + schmiedeWert("krit") * 0.05; }

  function gegenstandRang(p, id) {
    if (!p || p.gegenstand !== id) return 0;
    return clamp(Math.floor(Number(p.gegenstandStufe) || 0), 0, 3);
  }
  function heilungsFaktor(p) { return 1 + gegenstandRang(p, "lebenselixier") * 0.12; }
  function abklingFaktor(p) { return Math.max(0.5, 1 - gegenstandRang(p, "runenschriftrolle") * 0.08); }

  function eigeneAusrueestung() {
    var a = meta.ausruestung;
    return {
      waffe: a.waffe, ruestung: a.ruestung, gegenstand: a.gegenstand || "",
      waffenStufe: a.stufe.waffe[a.waffe] || 0,
      ruestungStufe: a.stufe.ruestung[a.ruestung] || 0,
      gegenstandStufe: a.gegenstand ? (a.stufe.gegenstand[a.gegenstand] || 0) : 0
    };
  }

  function begleiterRang(p, id) {
    return p === S.spieler ? clamp(Math.floor(Number(meta.begleiterStufe[id]) || 0), 0, 3) : 0;
  }
  function gefaehrtenWert(g, n) {
    n = clamp(Math.floor(Number(n) || 0), 0, 3);
    if (g.id === "buffer") {
      var schaden = 24 + n * 5, schutz = 14 + n * 3;
      var takt = 9 - n * 0.5, dauer = 8 + n * 0.5;
      return {
        kurz: "+" + schaden + " % Schaden · −" + schutz + " % erlitten · " + zahlText(takt, 1) + " s Takt · " + zahlText(dauer, 1) + " s",
        jetzt: "Stärkung: +" + schaden + " % Schaden, −" + schutz + " % erlitten, " + zahlText(dauer, 1) + " s alle " + zahlText(takt, 1) + " s"
      };
    }
    if (g.id === "heiler") {
      var heil = 13 + n * 2.5, htakt = 7 - n * 0.4;
      return {
        kurz: "Heilt " + zahlText(heil, 0) + " % max. Leben alle " + zahlText(htakt, 1) + " s",
        jetzt: "Heilung: " + zahlText(heil, 0) + " % max. Leben alle " + zahlText(htakt, 1) + " s"
      };
    }
    var radius = 330 + n * 20, taunt = 3.6 + n * 0.5, stakt = 8 - n * 0.5;
    return {
      kurz: "Lenkt Gegner (" + zahlText(taunt, 1) + " s) im Umkreis von " + radius + " alle " + zahlText(stakt, 1) + " s ab",
      jetzt: "Ablenkung: " + zahlText(taunt, 1) + " s, Umkreis " + radius + " alle " + zahlText(stakt, 1) + " s"
    };
  }

  function ausruestungWertText(art, index, stufe) {
    if (art === "waffe") {
      var w = WAFFEN[index];
      var wert = w.schaden * (1 + w.verbesserung * stufe);
      return "Schaden ×" + zahlText(wert);
    }
    var r = RUESTUNG[index];
    var schutz = r.schutz + r.verbesserung * stufe;
    return schutz > 0 ? "Schutz " + Math.round(schutz * 100) + " %" : "Schutz 0 %";
  }
  function lebensraub(p, schaden) {
    var anteil = schmiedeWert("raub") * 0.035;
    if (anteil <= 0 || !p || p.down || p.hp >= p.maxHp) return;
    p.hp = Math.min(p.maxHp, p.hp + schaden * anteil);
  }

  function stufeWerte() { return STUFEN[AUSWAHL.stufe] || STUFEN.normal; }

  function stilUebernehmen(wert) {
    if (!STIL_NAMEN[wert]) return;
    AUSWAHL.stil = wert;
    S.stil = wert;
    GRAFIK.bereiteGegner(wert).then(()=>{
      if(startVorschau && S.stil===wert) GRAFIK.zeichneVorschau(startVorschau,wert);
    }).catch(err=>console.warn("Gegnerbilder konnten nicht vollständig geladen werden",err));
    if(S.spieler && !S.online.aktiv) S.spieler.begleiterStil=wert;
    document.documentElement.dataset.rebornStil = wert;
    document.body.dataset.rebornStil = wert;
    if (startVorschau && GRAFIK) GRAFIK.zeichneVorschau(startVorschau, wert);
  }

  function stilSetzen(wert, vonAussen) {
    if (!STIL_NAMEN[wert]) return;
    stilUebernehmen(wert);
    sichern();
    sharedStilAktiv = Boolean(vonAussen);
    if (!vonAussen && window.TGStil) {
      try { TGStil.setze(STIL_SHARED[wert]); } catch (e) { /* optional */ }
    }
    alleWahlenBauen();
  }

  /* -------------------------------------------------------------- Weltbau */
  // Dieselben Stützpunkte wie der gezeichnete Weg in js/grafik.js. So bleiben
  // Bäume und Steine wirklich neben dem begehbaren Pfad und blockieren ihn nicht.
  /* Die drei großen Wege bleiben in x aufsteigend, damit Tor, Sperre und
     Wegweiser zuverlässig tragen. Jeder Weg pendelt in mehreren Bögen fast
     über die ganze Höhe; die Strecken sind gegenüber 2.3.0 mehr als doppelt
     so lang und die Bögen bilden offene Lichtungen für Kämpfe und Beute. */
  var WALD_WEG = [[300,900],[480,895],[567,793],[644,568],[707,342],[760,240],[838,462],[926,950],[1028,1438],[1140,1660],[1257,1437],[1364,945],[1457,453],[1540,230],[1628,452],[1726,940],[1838,1428],[1960,1650],[2077,1431],[2184,950],[2277,469],[2360,250],[2438,467],[2526,945],[2628,1423],[2740,1640],[2864,1438],[3004,1062],[3160,860]];
  var SCHLUCHT_WEG = [[250,980],[320,1090],[418,949],[506,638],[578,326],[640,185],[729,433],[829,978],[944,1522],[1070,1770],[1196,1522],[1311,978],[1411,433],[1500,185],[1589,433],[1689,978],[1804,1522],[1930,1770],[2056,1522],[2171,978],[2271,433],[2360,185],[2449,433],[2549,978],[2664,1522],[2790,1770],[2924,1534],[3074,1096],[3240,860]];
  var THRON_WEG = [[260,930],[340,1040],[452,914],[554,638],[642,361],[720,235],[801,461],[891,958],[996,1454],[1110,1680],[1224,1453],[1329,955],[1419,457],[1500,230],[1581,455],[1671,950],[1776,1445],[1890,1670],[2004,1447],[2109,955],[2199,463],[2280,240],[2361,462],[2451,950],[2556,1438],[2670,1660],[2818,1447],[2981,1053],[3160,840]];
  var WEG_PUNKTE = WALD_WEG;

  function wegMitte(x) {
    if (x <= WEG_PUNKTE[0][0]) return WEG_PUNKTE[0][1];
    for (var i = 1; i < WEG_PUNKTE.length; i++) {
      if (x <= WEG_PUNKTE[i][0]) {
        var a = WEG_PUNKTE[i - 1], b = WEG_PUNKTE[i];
        return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]));
      }
    }
    return WEG_PUNKTE[WEG_PUNKTE.length - 1][1];
  }

  // Nur der Stamm trägt eine feste Kollision. Er wird 0,48 * r breit
  // gezeichnet, der Kollisionskreis deckt also genau den sichtbaren Stamm ab.
  // Die Krone ragt darüber hinaus und ist bewusst kein Hindernis.
  function festesObjekt(x, y, r) {
    return { art: "baum", x: x, y: y, r: r, kollision: Math.max(7, r * 0.24), fest: true };
  }

  /* Zwischen zwei Stämmen muss die Figur (r = 15) bequem durchlaufen können.
     62 px Luft zwischen den Kollisionsrändern reichen dafür; Kronen dürfen
     sich weiterhin überlappen. */
  function baumPasst(w, x, y, r) {
    for (var i = 0; i < w.objekte.length; i++) {
      var o = w.objekte[i];
      if (!o.fest) continue;
      var koll = o.art === "baum" && o.kollision > r * 0.3 ? o.kollision : Math.max(o.kollision, 0);
      var min = r * 0.24 + koll + 62;
      if (Math.hypot(x - o.x, y - o.y) < min) return false;
    }
    return true;
  }

  function wegMitteVon(punkte, x) {
    if (!punkte || !punkte.length) return 700;
    if (x <= punkte[0][0]) return punkte[0][1];
    for (var i = 1; i < punkte.length; i++) {
      if (x <= punkte[i][0]) {
        var a = punkte[i - 1], b = punkte[i];
        return a[1] + (b[1] - a[1]) * ((x - a[0]) / Math.max(1, b[0] - a[0]));
      }
    }
    return punkte[punkte.length - 1][1];
  }

  /* Echter Abstand zur ganzen Weglinie. wegMitteVon(x) reicht nicht, sobald
     der Weg zurückschwingt: dann liegt ein Punkt neben dem einen Abschnitt,
     aber mitten auf einem anderen. */
  function abstandZumWeg(w, x, y) {
    var punkte = w && w.wegPunkte;
    if (!punkte || punkte.length < 2) return 9999;
    var best = 9999;
    for (var i = 1; i < punkte.length; i++) {
      var a = punkte[i - 1], b = punkte[i];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var l2 = dx * dx + dy * dy || 1;
      var t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1);
      var d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (d < best) best = d;
    }
    return best;
  }

  function wegLaenge(punkte) {
    var summe = 0;
    for (var i = 1; i < punkte.length; i++) summe += Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]);
    return summe;
  }

  /* Punkt in s Pixeln Entfernung vom Start samt Normale und Tangente. */
  function wegPunkt(punkte, s) {
    var rest = Math.max(0, s);
    for (var i = 1; i < punkte.length; i++) {
      var a = punkte[i - 1], b = punkte[i];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var l = Math.hypot(dx, dy) || 1;
      if (rest <= l) {
        var t = rest / l;
        return { x: a[0] + dx * t, y: a[1] + dy * t, nx: -dy / l, ny: dx / l, i: i };
      }
      rest -= l;
    }
    var e = punkte[punkte.length - 1];
    return { x: e[0], y: e[1], nx: 0, ny: 1, i: punkte.length - 1 };
  }

  /* Anteil der Strecke, der einem Punkt am nächsten liegt (0 bis 1). */
  function wegFortschritt(punkte, x, y) {
    if (!punkte || punkte.length < 2) return 0;
    var best = 1e9, bestS = 0, acc = 0, gesamt = 0;
    for (var i = 1; i < punkte.length; i++) {
      var a = punkte[i - 1], b = punkte[i];
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      gesamt += l;
      var t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (l * l), 0, 1);
      var d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (d < best) { best = d; bestS = acc + l * t; }
      acc += l;
    }
    return gesamt > 0 ? clamp(bestS / gesamt, 0, 1) : 0;
  }

  /* Wie weit der Weg bei Sperre x schon zurückgelegt ist (x läuft aufsteigend). */
  function wegStelleX(w, x) {
    var punkte = w.wegPunkte;
    var gesamt = wegLaenge(punkte);
    for (var i = 1; i < punkte.length; i++) {
      if (punkte[i - 1][0] <= x && x <= punkte[i][0]) {
        var t = (x - punkte[i - 1][0]) / Math.max(1, punkte[i][0] - punkte[i - 1][0]);
        var bis = 0;
        for (var k = 1; k < i; k++) bis += Math.hypot(punkte[k][0] - punkte[k - 1][0], punkte[k][1] - punkte[k - 1][1]);
        bis += Math.hypot((punkte[i][0] - punkte[i - 1][0]) * t, (punkte[i][1] - punkte[i - 1][1]) * t);
        return clamp(bis / gesamt, 0, 1);
      }
    }
    return x < punkte[0][0] ? 0 : 1;
  }

  function nebenWegPunkt(w, t, seite, abstand) {
    var q = wegPunkt(w.wegPunkte, clamp(t, 0, 1) * wegLaenge(w.wegPunkte));
    return {
      x: q.x + q.nx * abstand * (seite || 1),
      y: q.y + q.ny * abstand * (seite || 1),
      q: q
    };
  }

  /* Freien Platz für Truhen und Nebenwege suchen. */
  function sucheFreiesPlatzerl(w, x, y, radius, opt) {
    var o = opt || {};
    for (var v = 0; v < 70; v++) {
      var a = v * 2.39996323;
      var d = v === 0 ? 0 : Math.min(o.max || 180, 16 + v * 6);
      var nx = clamp(x + Math.cos(a) * d, 48, w.breite - 48);
      var ny = clamp(y + Math.sin(a) * d, 48, w.hoehe - 48);
      if (Math.hypot(nx - w.lager.x, ny - w.lager.y) < (o.lager == null ? 330 : o.lager)) continue;
      if (Math.hypot(nx - w.arena.x, ny - w.arena.y) < (o.arena == null ? 250 : o.arena)) continue;
      if (abstandZumWeg(w, nx, ny) < (o.wegMin == null ? 86 : o.wegMin)) continue;
      if (inLava(w, nx, ny, radius + 18)) continue;
      if (o.ort && (w.chests.some(c=>Math.hypot(nx-c.x,ny-c.y)<100) || imWasser(w,nx,ny) || imWind(w,nx,ny))) continue;
      if (!positionFreiIn(w, nx, ny, radius)) continue;
      return { x: nx, y: ny };
    }
    return null;
  }

  function truhenLegen(w, specs) {
    w.chests = [];
    specs.forEach(function (c, i) {
      var q = nebenWegPunkt(w, c.t, c.seite || (i % 2 ? 1 : -1), c.abstand || 150);
      var platz = sucheFreiesPlatzerl(w, q.x, q.y, 28, { max: c.geheim ? 170 : 150, lager: 330, arena: 240 });
      if (!platz) platz = sucheFreiesPlatzerl(w, q.x, q.y, 28, { max: 260, lager: 300, arena: 200, wegMin: 70 });
      if (platz) w.chests.push({ x: Math.round(platz.x), y: Math.round(platz.y), offen: false, geheim: Boolean(c.geheim) });
    });
  }

  /* Steine als Linie. Sie werden nur gesetzt, wenn sie frei stehen und nicht
     in der Lava liegen; die Route selbst bleibt frei. */
  function steinLinie(w, x1, y1, x2, y2, anzahl, r0, art) {
    var form = art || w.hindernisArt || "stein";
    for (var i = 0; i < anzahl; i++) {
      var t = anzahl === 1 ? 0.5 : i / (anzahl - 1);
      var x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      var rr = r0 * (0.85 + 0.3 * ((i * 7) % 5) / 4);
      if (x - rr < 30 || y - rr < 30 || x + rr > w.breite - 30 || y + rr > w.hoehe - 30) continue;
      if (inLava(w, x, y, rr + 12)) continue;
      if (Math.hypot(x - w.lager.x, y - w.lager.y) < 300) continue;
      if (Math.hypot(x - w.arena.x, y - w.arena.y) < 260) continue;
      if (abstandZumWeg(w, x, y) < 76 + rr * 0.5) continue;
      if ((w.chests || []).some(function (c) { return Math.hypot(x - c.x, y - c.y) < rr + 34; })) continue;
      if (!positionFreiIn(w, x, y, rr)) continue;
      var koll = form === "stein" ? rr * 0.55 : form === "saeule" ? rr * 0.38 : rr * 0.44;
      w.objekte.push({ art: form, x: x, y: y, r: rr, kollision: koll, fest: true });
    }
  }

  /* Hindernisse geben dem Weg einen Rhythmus: Engstelle, Hain, Kampfplatz mit
     Randsteinen, Ruine, Pfeiler und ein Tor aus zwei großen Steinen. Alle
     liegen seitlich, damit die Route begehbar bleibt. */
  function baueHindernisse(w, eigeneStellen) {
    var punkte = w.wegPunkte;
    if (!punkte || punkte.length < 2) return;
    var gesamt = wegLaenge(punkte);
    var stellen = eigeneStellen || [
      { t: 0.15, art: "eng" }, { t: 0.33, art: "platz" }, { t: 0.52, art: "ruine" },
      { t: 0.70, art: "eng" }, { t: 0.86, art: "tor" }
    ];
    stellen.forEach(function (st) {
      var q = wegPunkt(punkte, clamp(st.t, 0, 0.99) * gesamt);
      var tx = q.ny, ty = -q.nx;
      var form = st.form || w.hindernisArt || "stein";
      if (st.art === "hain") {
        [-1, 1].forEach(function (s) {
          for (var k = -1; k <= 1; k++) {
            var rr = 28 + ((k + 1) % 2) * 7 + (s > 0 ? 3 : 0);
            var off = 146 + ((k + 1) % 2) * 22;
            var x = q.x + q.nx * off * s + tx * k * 124;
            var y = q.y + q.ny * off * s + ty * k * 124;
            if (x - rr < 40 || y - rr < 40 || x + rr > w.breite - 40 || y + rr > w.hoehe - 40) continue;
            if (abstandZumWeg(w, x, y) < 128) continue;
            if (inLava(w, x, y, rr + 16)) continue;
            if (Math.hypot(x - w.lager.x, y - w.lager.y) < 300) continue;
            if (Math.hypot(x - w.arena.x, y - w.arena.y) < 270) continue;
            if ((w.chests || []).some(function (c) { return Math.hypot(x - c.x, y - c.y) < rr + 42; })) continue;
            if (!baumPasst(w, x, y, rr)) continue;
            var koll = w.gebiet === 0 ? rr * 0.24 : rr * 0.36;
            if (!positionFreiIn(w, x, y, koll + 6)) continue;
            w.objekte.push({ art: form === "saeule" ? "saeule" : "baum", x: x, y: y, r: rr, kollision: koll, fest: true });
          }
        });
      } else if (st.art === "eng") {
        [-1, 1].forEach(function (s) {
          var ox = q.nx * 102 * s, oy = q.ny * 102 * s;
          steinLinie(w, q.x + ox - tx * 118, q.y + oy - ty * 118, q.x + ox + tx * 118, q.y + oy + ty * 118, 3, 18, form);
        });
      } else if (st.art === "pfeiler") {
        [-1, 1].forEach(function (s) {
          var x = q.x + q.nx * 108 * s, y = q.y + q.ny * 108 * s;
          steinLinie(w, x, y, x, y, 1, 30, form);
        });
        [-1, 1].forEach(function (s) {
          var xa = q.x + q.nx * 128 * s - tx * 104, ya = q.y + q.ny * 128 * s - ty * 104;
          steinLinie(w, xa, ya, xa, ya, 1, 18, form);
          var xb = q.x + q.nx * 128 * s + tx * 104, yb = q.y + q.ny * 128 * s + ty * 104;
          steinLinie(w, xb, yb, xb, yb, 1, 18, form);
        });
      } else if (st.art === "platz") {
        [-1, 1].forEach(function (s) {
          var bx = q.nx * 190 * s, by = q.ny * 190 * s;
          steinLinie(w, q.x + bx - tx * 190, q.y + by - ty * 190, q.x + bx + tx * 190, q.y + by + ty * 190, 5, 17, form);
        });
      } else if (st.art === "ruine") {
        steinLinie(w, q.x + q.nx * 128 - tx * 150, q.y + q.ny * 128 - ty * 150, q.x + q.nx * 150 + tx * 60, q.y + q.ny * 150 + ty * 60, 3, 26, form);
        steinLinie(w, q.x - q.nx * 132 + tx * 40, q.y - q.ny * 132 + ty * 40, q.x - q.nx * 150 + tx * 180, q.y - q.ny * 150 + ty * 180, 3, 26, form);
      } else {
        [-1, 1].forEach(function (s) {
          steinLinie(w, q.x + q.nx * 112 * s - tx * 18, q.y + q.ny * 112 * s - ty * 18,
            q.x + q.nx * 112 * s + tx * 18, q.y + q.ny * 112 * s + ty * 18, 1, 36, form);
        });
      }
    });
  }

  function inLava(w, x, y, pad) {
    return (w.lava || []).some(function (l) {
      return Math.hypot(x - l.x, y - l.y) < Math.max(l.rx, l.ry) + (pad || 0);
    });
  }

  function setzeAbschnitte(w, geb) {
    if (!geb || !geb.abschnitte || !geb.abschnitte.length) { w.abschnitte = []; return; }
    var punkte = w.wegPunkte;
    var len = wegLaenge(punkte);
    w.abschnitte = geb.abschnitte.map(function (a, i, arr) {
      var t = clamp(a.t, 0, 1);
      var q = wegPunkt(punkte, t * len);
      return {
        name: a.name, art: a.art || "", t0: t,
        t1: arr[i + 1] ? clamp(arr[i + 1].t, 0, 1) : 1,
        x: q.x, y: q.y
      };
    });
  }

  /* Bäume, Säulen und Wurzeln mit gleichmäßigem Abstand setzen. */
  function streueMitBaumRegel(w, r, versuche, art, minR, maxR, wegLuft, lagerLuft, arenaLuft, kolliFaktor) {
    for (var i = 0; i < versuche; i++) {
      var x = 70 + r() * (w.breite - 140);
      var y = 90 + r() * (w.hoehe - 180);
      if (abstandZumWeg(w, x, y) < wegLuft) continue;
      if (Math.hypot(x - w.lager.x, y - w.lager.y) < lagerLuft) continue;
      if (Math.hypot(x - w.arena.x, y - w.arena.y) < arenaLuft) continue;
      if (inLava(w, x, y, 46)) continue;
      var rr = minR + r() * (maxR - minR);
      var koll = Math.max(7, rr * (kolliFaktor == null ? 0.24 : kolliFaktor));
      if (art === "baum" && !baumPasst(w, x, y, rr)) continue;
      if ((w.chests || []).some(function (c) { return Math.hypot(x - c.x, y - c.y) < rr + 46; })) continue;
      if (!positionFreiIn(w, x, y, Math.max(rr + 2, koll + 16))) continue;
      w.objekte.push({ art: art, x: x, y: y, r: rr, kollision: koll, fest: true });
    }
  }

  function baueWaldWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed);
    var geb = GEBIETE[0];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 0, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: geb.sperreX,
      wegPunkte: WALD_WEG, objekte: [], chests: [], lava: [],
      teiche: [
        { x: 2350, y: 1835, rx: 150, ry: 64, rot: -0.08 },
        { x: 500, y: 1300, rx: 126, ry: 78, rot: 0.2 }
      ],
      chestsOffen: 0, torOffen: false
    };
    baueHindernisse(w, geb.hindernisse);
    truhenLegen(w, [
      { t: 0.11, seite: -1, abstand: 150 }, { t: 0.35, seite: 1, abstand: 155 },
      { t: 0.56, seite: -1, abstand: 150 }, { t: 0.83, seite: 1, abstand: 150 },
      { t: 0.25, seite: 1, abstand: 245, geheim: true }, { t: 0.51, seite: -1, abstand: 245, geheim: true },
      { t: 0.90, seite: -1, abstand: 240, geheim: true }
    ]);
    streueMitBaumRegel(w, r, 430, "baum", 28, 48, 138, 345, 420, 0.24);
    streueMitBaumRegel(w, r, 60, "baum", 22, 34, 128, 345, 420, 0.24);
    streueMitBaumRegel(w, r, 46, "stein", 20, 38, 136, 330, 400, 0.55);
    return w;
  }

  function baueSchluchtWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed ^ 0x5c41);
    var geb = GEBIETE[1];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 1, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: geb.sperreX,
      wegPunkte: SCHLUCHT_WEG, hindernisArt: "stein",
      objekte: [], chests: [], lava: [], geheim: [],
      chestsOffen: 0, torOffen: false
    };
    w.lava = [
      { x: 1050, y: 800, rx: 88, ry: 54 },
      { x: 1950, y: 800, rx: 96, ry: 58 },
      { x: 2750, y: 700, rx: 82, ry: 50 },
      { x: 700, y: 1550, rx: 86, ry: 52 },
      { x: 2500, y: 1750, rx: 92, ry: 54 },
      { x: 3250, y: 1350, rx: 84, ry: 52 },
      { x: 1550, y: 1500, rx: 74, ry: 46 },
      { x: 2350, y: 1300, rx: 76, ry: 46 }
    ];
    baueHindernisse(w, geb.hindernisse);
    truhenLegen(w, [
      { t: 0.11, seite: -1, abstand: 150 }, { t: 0.34, seite: 1, abstand: 150 },
      { t: 0.55, seite: -1, abstand: 150 }, { t: 0.83, seite: 1, abstand: 150 },
      { t: 0.24, seite: 1, abstand: 245, geheim: true }, { t: 0.48, seite: -1, abstand: 245, geheim: true },
      { t: 0.72, seite: 1, abstand: 245, geheim: true }, { t: 0.92, seite: -1, abstand: 240, geheim: true }
    ]);
    streueMitBaumRegel(w, r, 300, "baum", 26, 44, 148, 345, 420, 0.40);
    streueMitBaumRegel(w, r, 70, "saeule", 16, 24, 132, 330, 400, 0.38);
    streueMitBaumRegel(w, r, 55, "stein", 22, 40, 136, 330, 400, 0.55);
    return w;
  }

  function baueThronWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed ^ 0x7a11);
    var geb = GEBIETE[2];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 2, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: 0,
      wegPunkte: THRON_WEG,
      objekte: [], chests: [], lava: [], geheim: [],
      chestsOffen: 0, torOffen: false
    };
    baueHindernisse(w, geb.hindernisse);
    truhenLegen(w, [
      { t: 0.11, seite: -1, abstand: 150 }, { t: 0.35, seite: 1, abstand: 150 },
      { t: 0.57, seite: -1, abstand: 150 }, { t: 0.84, seite: 1, abstand: 150 },
      { t: 0.24, seite: 1, abstand: 245, geheim: true }, { t: 0.52, seite: -1, abstand: 245, geheim: true },
      { t: 0.74, seite: 1, abstand: 245, geheim: true }, { t: 0.92, seite: -1, abstand: 240, geheim: true }
    ]);
    streueMitBaumRegel(w, r, 320, "baum", 26, 44, 138, 345, 420, 0.40);
    streueMitBaumRegel(w, r, 50, "saeule", 16, 24, 132, 330, 400, 0.38);
    streueMitBaumRegel(w, r, 46, "stein", 22, 38, 136, 330, 400, 0.55);
    return w;
  }

  // Lokale Offsets sind für beide Koop-Rollen identisch. Nur die kompakte
  // Standfläche blockiert, damit Laufwege und Zelteingänge frei bleiben.
  const lagerPlan=[
    ["zelt-blau",-148,-75,118,39],["zelt-rot",-5,-112,115,38],
    ["zelt-gruen",136,-72,132,39],["schlafdecken",-101,-24,39,0],
    ["vorraete",-190,25,58,18],["bank-fass",-104,132,64,22],
    ["kochkessel",-95,56,75,15],["lagerfeuer",0,36,77,0]
  ];
  function richteLagerEin(w) {
    // Jedes Gebiet hat ein vollständiges Lager mit Zelt, Schmied und Magier.
    // So sind alle Verbesserungen auch nach einer freiwilligen Rückkehr nutzbar.
    w.schmiede={x:w.lager.x+59,y:w.lager.y+153,blick:"rechts",
      phase:1,naechster:3,besuch:0,anzahl:0};
    const plan=lagerPlan.concat([
      ["schmied-unten",59,153,56,0],["amboss",82,165,39,13],
      ["schmiedeofen",-4,164,76,26],["werkbank",155,182,55,22],
      ["waffenstaender",218,133,61,19]
    ]);
    w.lagerDeko=plan.map(([name,dx,dy,h,r])=>{
      const x=w.lager.x+dx,y=w.lager.y+dy;
      if(r) w.objekte.push({art:"lager",x,y:y-h*.14,r,kollision:r,fest:true});
      return {name,dx,dy,x,y,h};
    });
  }


  function schmiedeAtmosphaere(dt) {
    const a=S.welt?.schmiede;
    if(!a || !S.spieler) return;
    const dx=S.spieler.x-a.x,dy=S.spieler.y-a.y,d=Math.hypot(dx,dy);
    if(d>230) {a.anzahl=0;a.besuch=0;}
    if(d<112) a.besuch+=dt;
    const vorher=a.phase;
    a.phase=S.zeit-a.naechster;
    if(a.phase>.55) {
      a.naechster=S.zeit+6.5+2*Math.sin(S.zeit*.9);
      a.phase=S.zeit-a.naechster;
    }
    a.blick="rechts";
    if(d<105 && a.phase<-.65) a.blick=Math.abs(dx)>Math.abs(dy)
      ? (dx<0?"links":"rechts") : (dy<0?"oben":"unten");
    if(vorher<0 && a.phase>=0 && d<112 && a.besuch>.35 && a.anzahl<2 &&
       !document.hidden && Klang.spiele("reborn-amboss",12500,.18*(1-d/125))) a.anzahl++;
  }

  function baueWelt(seed, gebiet) {
    var g = clamp(gebiet || 0, 0, GEBIETE.length - 1);
    var w;
    if (g === 0) w = baueWaldWelt(seed);
    else if (g === 1) w = baueSchluchtWelt(seed);
    else if (g === 2) w = baueThronWelt(seed);
    else if (g === 3) w = baueHoehlenWelt(seed);
    else if (g === 4) w = baueRuinenWelt(seed);
    else w = baueKlippenWelt(seed);
    w.gebiet = g;
    w.name = GEBIETE[g].name;
    if (!w.tor) w.tor = { x: GEBIETE[g].tor.x, y: GEBIETE[g].tor.y, offen: false };
    if (GEBIETE[g].abschnitte) setzeAbschnitte(w, GEBIETE[g]);
    richteLagerEin(w);
    // Ein benannter Ort je Gebiet. Die Position wird einmal im Weltmodell
    // bestimmt und für Grafik, Zielpunkt, Nähe und Bedienung geteilt.
    const [id,titel,tab,t,h]=[
      ["waldaltar","Waldaltar · Talente","talente",.79,70],
      ["lavaaltar","Schmiedeschlund · Schmiede","schmiede",.63,74],
      ["runenkreis","Dornenhof · Begleiter","begleiter",.47,90],
      ["kristallschrein","Kristallschrein · Begleiter","begleiter",.52,98],
      ["brunnen","Tempelbrunnen · Talente","talente",.58,86],
      ["kuestenmonument","Küstenmonument · Talente","talente",.72,110]
    ][g];
    const q=nebenWegPunkt(w,t,-1,88);
    const ort=sucheFreiesPlatzerl(w,q.x,q.y,44,{max:160,wegMin:54,arena:320,ort:true})||q.q;
    const x=ort.x,y=ort.y;
    w.orte=[{id,titel,tab,h,x,y,b:Math.min(64,h*.65),inter:{x,y},ziel:{x,y}}];
    // Sichtblocker einmal vorberechnen: nur feste Objekte, mit ihrem
    // wirksamen Blockierradius. Danach ändert sich die Objektliste nicht mehr.
    w.sichtBlocker = [];
    for (var bi = 0; bi < w.objekte.length; bi++) {
      var o = w.objekte[bi];
      if (!o.fest) continue;
      w.sichtBlocker.push({
        x: o.x, y: o.y,
        r: o.art === "baum" ? Math.max(15, o.r * 0.52) : Math.max(14, o.r * 0.65)
      });
    }
    return w;
  }

  /* ------------------------------------------------- Gebiete 4 bis 6 (Welt) */
  var HOEHLEN_WEG = [[240, 860], [420, 780], [560, 520], [760, 300], [980, 420], [1080, 820], [1110, 1220], [1180, 1480], [1400, 1380], [1520, 1000], [1680, 620], [1860, 380], [2060, 560], [2200, 980], [2340, 1320], [2440, 820]];
  var RUINEN_WEG = [[240, 900], [420, 820], [600, 500], [820, 320], [1040, 520], [1140, 960], [1180, 1340], [1200, 1560], [1420, 1420], [1560, 1040], [1700, 700], [1900, 460], [2120, 640], [2260, 1080], [2400, 1460], [2560, 1180], [2660, 860]];
  var KLIPPEN_WEG = [[260, 820], [480, 760], [680, 460], [900, 300], [1120, 520], [1220, 900], [1280, 1240], [1340, 1420], [1580, 1300], [1720, 980], [1860, 640], [2080, 420], [2300, 560], [2440, 980], [2600, 1320], [2760, 1180], [2880, 800]];

  function streueObjekte(w, r, anzahl, art, minAbstand, maxAbstand, wegLuft, lagerLuft, arenaLuft, kollisionFaktor) {
    for (var i = 0; i < anzahl; i++) {
      var x = 110 + r() * (w.breite - 220);
      var y = 140 + r() * (w.hoehe - 280);
      if (abstandZumWeg(w, x, y) < wegLuft) continue;
      if (Math.hypot(x - w.lager.x, y - w.lager.y) < lagerLuft) continue;
      if (Math.hypot(x - w.arena.x, y - w.arena.y) < arenaLuft) continue;
      if (inLava(w, x, y, 40)) continue;
      var rr = minAbstand + r() * (maxAbstand - minAbstand);
      if ((w.chests || []).some(function (c) { return Math.hypot(x - c.x, y - c.y) < rr + 42; })) continue;
      if (!positionFreiIn(w, x, y, rr + 4)) continue;
      w.objekte.push({ art: art, x: x, y: y, r: rr, kollision: rr * (kollisionFaktor || 0.24), fest: true });
    }
  }

  /* Höhle 4: enge Gänge, Felsnadeln und leuchtende Kristallgruppen. */
  function baueHoehlenWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed ^ 0x2b7e);
    var geb = GEBIETE[3];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 3, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: 2080,
      wegPunkte: HOEHLEN_WEG,
      hindernisArt: "kristall",
      objekte: [], chests: [], lava: [], water: [], wind: [], geheim: [],
      chestsOffen: 0, torOffen: false
    };
    baueHindernisse(w);
    streueObjekte(w, r, 84, "baum", 30, 52, 150, 340, 360, 0.24);
    streueObjekte(w, r, 34, "kristall", 20, 40, 132, 320, 330, 0.30);
    streueObjekte(w, r, 22, "stein", 20, 34, 132, 320, 330, 0.35);
    w.chests = [
      { x: 720, y: 620, offen: false },
      { x: 1040, y: 1000, offen: false },
      { x: 1300, y: 1500, offen: false },
      { x: 1720, y: 760, offen: false },
      { x: 1960, y: 1080, offen: false, geheim: true },
      { x: 900, y: 260, offen: false, geheim: true }
    ];
    w.chests.forEach(function (c) {
      for (var k = 0; k < 24; k++) {
        if (positionFreiIn(w, c.x, c.y, 28)) break;
        c.x += 26; c.y += 22;
      }
    });
    return w;
  }

  /* Ruinen 5: Wasserbecken auf dem Weg bremsen, Säulen und Mauern engen ihn ein. */
  function baueRuinenWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed ^ 0x3d91);
    var geb = GEBIETE[4];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 4, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: 2320,
      wegPunkte: RUINEN_WEG,
      hindernisArt: "saeule",
      objekte: [], chests: [], lava: [], geheim: [],
      water: [
        { x: 1140, y: 980, rx: 150, ry: 96 },
        { x: 1200, y: 1300, rx: 128, ry: 86 },
        { x: 1430, y: 1430, rx: 132, ry: 88 },
        { x: 1700, y: 720, rx: 140, ry: 94 },
        { x: 2310, y: 1150, rx: 124, ry: 84 }
      ],
      wind: [],
      chestsOffen: 0, torOffen: false
    };
    baueHindernisse(w);
    streueObjekte(w, r, 70, "baum", 30, 50, 152, 340, 360, 0.24);
    streueObjekte(w, r, 40, "saeule", 18, 24, 132, 320, 330, 0.34);
    streueObjekte(w, r, 26, "stein", 20, 38, 132, 320, 330, 0.35);
    w.chests = [
      { x: 660, y: 620, offen: false },
      { x: 1120, y: 700, offen: false },
      { x: 1280, y: 1520, offen: false },
      { x: 1820, y: 560, offen: false },
      { x: 2240, y: 920, offen: false, geheim: true },
      { x: 2460, y: 1400, offen: false, geheim: true }
    ];
    w.chests.forEach(function (c) {
      for (var k = 0; k < 24; k++) {
        if (positionFreiIn(w, c.x, c.y, 28)) break;
        c.x += 26; c.y += 20;
      }
    });
    return w;
  }

  /* Klippen 6: schmale Grate, Windfelder schieben die Figur zur Seite. */
  function baueKlippenWelt(seed) {
    seed = (seed >>> 0) || 1;
    var r = rng(seed ^ 0x6c2f);
    var geb = GEBIETE[5];
    var w = {
      breite: geb.breite, hoehe: geb.hoehe, seed: seed, gebiet: 5, name: geb.name,
      lager: { x: geb.lager.x, y: geb.lager.y },
      arena: { x: geb.arena.x, y: geb.arena.y },
      tor: { x: geb.tor.x, y: geb.tor.y, offen: false },
      sperreX: 2540,
      wegPunkte: KLIPPEN_WEG,
      hindernisArt: "stein",
      objekte: [], chests: [], lava: [], water: [], geheim: [],
      wind: [
        { x: 1000, y: 360, rx: 210, ry: 150, dx: 0, dy: 58 },
        { x: 1600, y: 1120, rx: 220, ry: 150, dx: 0, dy: -54 },
        { x: 2200, y: 700, rx: 200, ry: 160, dx: 0, dy: 62 },
        { x: 2650, y: 1240, rx: 200, ry: 140, dx: 0, dy: -58 }
      ],
      chestsOffen: 0, torOffen: false
    };
    baueHindernisse(w);
    streueObjekte(w, r, 52, "baum", 28, 46, 158, 340, 360, 0.24);
    streueObjekte(w, r, 34, "stein", 22, 40, 132, 320, 330, 0.35);
    streueObjekte(w, r, 20, "kristall", 20, 30, 132, 320, 330, 0.30);
    w.chests = [
      { x: 700, y: 660, offen: false },
      { x: 1160, y: 900, offen: false },
      { x: 1460, y: 1400, offen: false },
      { x: 2080, y: 820, offen: false },
      { x: 2500, y: 1240, offen: false, geheim: true },
      { x: 980, y: 180, offen: false, geheim: true }
    ];
    w.chests.forEach(function (c) {
      for (var k = 0; k < 24; k++) {
        if (positionFreiIn(w, c.x, c.y, 28)) break;
        c.x += 26; c.y += 20;
      }
    });
    return w;
  }

  /* Wasser und Wind wirken auf den Spieler, nicht auf die Karte. */
  function imWasser(w, x, y) {
    return (w.water || []).some(function (l) {
      var dx = (x - l.x) / l.rx, dy = (y - l.y) / l.ry;
      return dx * dx + dy * dy <= 1;
    });
  }
  function imWind(w, x, y) {
    var liste = (w.wind || []).filter(function (l) {
      var dx = (x - l.x) / l.rx, dy = (y - l.y) / l.ry;
      return dx * dx + dy * dy <= 1;
    });
    return liste[0] || null;
  }

  function positionFreiIn(w, x, y, radius, ignoriert) {
    if (!w) return false;
    if (x - radius < 24 || y - radius < 24 || x + radius > w.breite - 24 || y + radius > w.hoehe - 24) return false;
    for (var i = 0; i < w.objekte.length; i++) {
      var o = w.objekte[i];
      if (!o.fest || (ignoriert && ignoriert.indexOf(o) >= 0)) continue;
      if (Math.hypot(x - o.x, y - o.y) < radius + o.kollision) return false;
    }
    return true;
  }

  function freierPunkt(w, x, y, radius) {
    for (var i = 0; i < 30; i++) {
      var nx = clamp(x + (i === 0 ? 0 : zufall(-70, 70)), 50, w.breite - 50);
      var ny = clamp(y + (i === 0 ? 0 : zufall(-70, 70)), 50, w.hoehe - 50);
      if (positionFreiIn(w, nx, ny, radius)) return { x: nx, y: ny };
    }
    return { x: clamp(x, 60, w.breite - 60), y: clamp(y, 60, w.hoehe - 60) };
  }

  /* Weiches Ausweichen: Die Figur läuft ihre Strecke und wird aus Stämmen und
     Steinen nach außen geschoben, statt an deren Kante hängen zu bleiben.
     Läuft sie genau frontal dagegen, dreht der Stoß ein Stück zur Seite –
     so gleitet sie am Stamm vorbei, statt davor stehen zu bleiben. */
  function schiebeAusObjekten(o, dx, dy) {
    var w = S.welt;
    if (!w) return;
    var ml = Math.hypot(dx, dy) || 1;
    var mdx = dx / ml, mdy = dy / ml;
    for (var runde = 0; runde < 5; runde++) {
      var konflikt = false;
      for (var i = 0; i < w.objekte.length; i++) {
        var ob = w.objekte[i];
        if (!ob.fest) continue;
        var nx = o.x - ob.x, ny = o.y - ob.y;
        var d = Math.hypot(nx, ny);
        var min = o.r + ob.kollision;
        if (d >= min) continue;
        if (d < 0.01) { nx = 1; ny = 0; d = 1; }
        nx /= d; ny /= d;
        var dot = nx * mdx + ny * mdy;
        var schieb = min - d;
        o.x += nx * schieb;
        o.y += ny * schieb;
        konflikt = true;
        /* Läuft die Bewegung in den Stamm, bekommt die Figur zusätzlich einen
           seitlichen Schritt entlang der Stammwand. Frontal (dot nahe -1) wird
           die Seite je Körper gemerkt, sonst folgt sie der Laufrichtung. Ein
           gedrehter Stoß reicht nicht: durch die Kreisgeometrie verliert er
           fast den ganzen Seitenweg, und die Figur bleibt mittig kleben. */
        if (dot < -0.25 && runde === 0) {
          var quer = mdx * ny - mdy * nx;
          var seite;
          if (Math.abs(quer) > 0.02) seite = quer > 0 ? -1 : 1;
          else seite = ob.seiteQuer || (ob.seiteQuer = 1);
          ob.seiteQuer = seite;
          var gleit = ml * (dot < -0.8 ? 0.72 : 0.5);
          o.x += -ny * seite * gleit;
          o.y += nx * seite * gleit;
        }
      }
      if (!konflikt) break;
    }
  }

  function bewegeKoerper(o, dx, dy, istSpieler) {
    var w = S.welt;
    if (!w) return;
    var nx = clamp(o.x + dx, o.r + 20, w.breite - o.r - 20);
    var ny = clamp(o.y + dy, o.r + 20, w.hoehe - o.r - 20);
    var sperre = w.sperreX || 0;
    if (istSpieler && sperre && S.kills < S.schwelle && o.x <= sperre && nx > sperre) nx = sperre;
    o.x = nx; o.y = ny;
    schiebeAusObjekten(o, dx, dy);
    o.x = clamp(o.x, o.r + 20, w.breite - o.r - 20);
    o.y = clamp(o.y, o.r + 20, w.hoehe - o.r - 20);
    if (istSpieler && sperre && S.kills < S.schwelle && o.x > sperre) o.x = sperre;
  }

  function passeCanvasAn() {
    if (!canvas) return;
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var b = Math.round(540 * (r.width / r.height));
    var h = 540;
    if (b < 540) { b = 540; h = Math.round(540 * (r.height / r.width)); }
    b = clamp(b, 480, 1280);
    h = clamp(h, 360, 1150);
    // Pixelbudget je Qualitätsstufe. Die Verkleinerung ist gleichmäßig, damit
    // das Seitenverhältnis erhalten bleibt (sonst wird das Bild gestaucht).
    var budget = qualitaet >= 2 ? 1000000 : qualitaet === 1 ? 700000 : 460000;
    if (b * h > budget) {
      var k = Math.sqrt(budget / (b * h));
      b = Math.round(b * k);
      h = Math.round(h * k);
    }
    if (b !== sicht.b || h !== sicht.h || canvas.width !== b || canvas.height !== h) {
      sicht.b = b; sicht.h = h;
      canvas.width = b; canvas.height = h;
      feldRect = null;
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
  }

  function neueKameraZiel(p) {
    var w = S.welt;
    // Beim Verlassen des Lagers weich zur normalen Verfolgung übergehen.
    const dx=p.x-w.lager.x,dy=p.y-w.lager.y;
    const t=clamp((490-Math.hypot(dx,dy))/295,0,1);
    const nah=t*t*(3-2*t);
    const versatzX=clamp(dx-18,-sicht.b*.29,sicht.b*.29)*nah;
    // Über dem Gegner Platz für die Bossleiste lassen, ohne dem Spieler
    // im Nahkampf die Sicht auf den Boden vor den Füßen zu nehmen.
    const boss=S.boss;
    const luft=boss && !boss.tot ? clamp((420-Math.hypot(p.x-boss.x,p.y-boss.y))/230,0,1)
      *clamp(p.y-boss.y+boss.groesse+96-sicht.h/2,0,sicht.h*.16) : 0;
    const versatzY=clamp(dy+43,-sicht.h*.26,sicht.h*.26)*nah+luft;
    function achse(pos,partner,versatz,breite,grenze) {
      let mitte=pos-versatz;
      if(S.online.aktiv && S.partner) {
        const d=partner-pos;
        const rand=Math.min(118,breite*.21);
        const sichtbar=clamp((breite-rand-Math.abs(d))/rand,0,1);
        const ziel=clamp(mitte,partner-breite/2+rand,partner+breite/2-rand);
        mitte=lerp(mitte,ziel,sichtbar);
      }
      return clamp(mitte-breite/2,0,Math.max(0,grenze-breite));
    }
    return {
      x:achse(p.x,S.partner?.x,versatzX,sicht.b,w.breite),
      y:achse(p.y,S.partner?.y,versatzY,sicht.h,w.hoehe)
    };
  }

  /* --------------------------------------------------------------- Spieler */
  function neuerSpieler(x, y, name, begleiter, skills, ausr) {
    var sk = skills && typeof skills === "object" ? skills : meta.skills;
    var hp = maxLebenMit(sk);
    var a = ausr && typeof ausr === "object" ? ausr : null;
    return {
      x: x, y: y, r: 15, name: name || "Gecko",
      hp: hp, maxHp: hp, skills: { leben: sk.leben || 0, angriff: sk.angriff || 0, verteidigung: sk.verteidigung || 0, bewegung: sk.bewegung || 0, beute: sk.beute || 0 },
      richtung: 1, schauWinkel: 0, bewegung: 0, laufFrame: 0, laufBlend: 0,
      trefferT: 0, trefferWinkel: 0,
      waffe: a ? a.waffe : 0, ruestung: a ? a.ruestung : 0,
      waffenStufe: a ? a.waffenStufe || 0 : 0, ruestungStufe: a ? a.ruestungStufe || 0 : 0,
      gegenstand: a ? a.gegenstand || "" : "", gegenstandStufe: a ? a.gegenstandStufe || 0 : 0,
      begleiter: begleiter || "",
      angriffCd: 0, angriffAnim: 0, angriffWinkel: 0,
      ausweichCd: 0, ausweichZeit: 0,
      spezialCd: 0, spezialAnim: 0,
      invuln: 0, flash: 0, buff: 0, down: false, revive: 0,
      schritt: 0, schadenGesamt: 0
    };
  }

  function spielerWerte(p) {
    var waffe = WAFFEN[p.waffe] || WAFFEN[0];
    var waffenStufe = clamp(Math.floor(Number(p.waffenStufe) || 0), 0, waffe.max || 3);
    return {
      schaden: 11 * schadensFaktor(p) * waffe.schaden * (1 + waffe.verbesserung * waffenStufe) * (p.buff > 0 ? (p.buffStark || 1.24) : 1),
      reichweite: waffe.reichweite * (1 + schmiedeWert("wucht") * 0.12),
      takt: waffe.takt * (1 - schmiedeWert("tempo") * 0.07)
    };
  }

  function richtungLokal() {
    var x = 0, y = 0;
    if (S.tasten.w || S.tasten.arrowup) y -= 1;
    if (S.tasten.s || S.tasten.arrowdown) y += 1;
    if (S.tasten.a || S.tasten.arrowleft) x -= 1;
    if (S.tasten.d || S.tasten.arrowright) x += 1;
    if (S.stick.aktiv && (Math.abs(S.stick.x) > 0.08 || Math.abs(S.stick.y) > 0.08)) {
      x = S.stick.x; y = S.stick.y;
    }
    var l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x: x, y: y, laenge: Math.min(1, l) };
  }

  function blickWinkel(p) {
    if (p === S.spieler && S.mausAktiv) {
      return Math.atan2(S.mausWelt.y - (p.y - 24), S.mausWelt.x - p.x);
    }
    return p.schauWinkel;
  }

  /* ------------------------------------------------ Direkte Touchsteuerung */
  function effektiverTouchModus() {
    // Beide Geräte nutzen dieselbe gewählte Steuerung – auch der Gast. Die
    // frühere Zwangsumschaltung auf das Steuerkreuz war der Grund, warum zwei
    // Spieler im selben Koop unterschiedliche Bedienungen hatten.
    return TOUCH_MODUS === "tasten" ? "tasten" : "direkt";
  }
  function direkteSteuerungAktiv() {
    return effektiverTouchModus() === "direkt" && S.phase === "spiel" && S.laeuft && !S.pausiert;
  }
  function stoppeDirekt() {
    S.weg = null;
    S.wegSeite = 0;
    S.wegStill = 0;
    S.autoZiel = null;
    S.autoHalten = false;
    S.autoHaltenZeit = 0;
    S.wegZeiger = null;
    S.gebaeudeZiel = null;
  }
  function gegnerAmPunkt(z) {
    if (!S.welt) return null;
    var best = null, bd = Infinity;
    var liste = S.gegner.slice();
    if (S.boss && !S.boss.tot) liste.push(S.boss);
    liste.forEach(function (g) {
      if (!g || g.tot) return;
      // Großzügiger Griff: der Finger trifft selten die Mitte des Sprites.
      var d = Math.hypot(z.x - g.x, z.y - (g.y - 12));
      var griff = Math.max(28, (g.r || 18) + 20);
      if (d <= griff && d < bd) { bd = d; best = g; }
    });
    return best;
  }
  function setzeWeg(ziel) {
    if (!S.welt) return;
    S.gebaeudeZiel = null;
    S.weg = {
      x: clamp(ziel.x, 26, S.welt.breite - 26),
      y: clamp(ziel.y, 26, S.welt.hoehe - 26)
    };
    // Wer auf einen Stamm tippt, läuft bis davor – das Ziel wandert aus dem
    // Hindernis heraus, sonst drückt die Figur dagegen.
    var luft = 15 + 8;
    for (var i = 0; i < S.welt.objekte.length; i++) {
      var o = S.welt.objekte[i];
      if (!o.fest) continue;
      var d = Math.hypot(S.weg.x - o.x, S.weg.y - o.y);
      var min = o.kollision + luft;
      if (d < min) {
        var a = d > 0.01 ? Math.atan2(S.weg.y - o.y, S.weg.x - o.x) : 0;
        S.weg.x = o.x + Math.cos(a) * min;
        S.weg.y = o.y + Math.sin(a) * min;
      }
    }
    S.autoZiel = null;
    S.autoHalten = false;
    S.autoHaltenZeit = 0;
    S.wegSeite = 0;
    S.wegStill = 0;
  }

  /* Läuft geradeaus zum getippten Punkt – außer ein Stamm steht im Weg: dann
     wird die Richtung um ihn herum gedreht. Die Seite bleibt gemerkt, damit
     die Figur nicht vor dem Hindernis hin und her pendelt. */
  function wegRichtung(p) {
    if (!S.weg) return null;
    var wx = S.weg.x - p.x, wy = S.weg.y - p.y;
    var wd = Math.hypot(wx, wy);
    if (wd <= 7) { S.weg = null; S.wegSeite = 0; return null; }
    var dx = wx / wd, dy = wy / wd;
    var w = S.welt;
    var nae = null, naeT = Infinity, naeQuer = 0;
    if (w) {
      for (var i = 0; i < w.objekte.length; i++) {
        var o = w.objekte[i];
        if (!o.fest) continue;
        var ox = o.x - p.x, oy = o.y - p.y;
        var t = ox * dx + oy * dy;
        if (t <= 0 || t > Math.min(wd, 170)) continue;
        var qx = ox - dx * t, qy = oy - dy * t;
        var radius = o.kollision + p.r + 6;
        if (Math.hypot(qx, qy) >= radius) continue;
        if (t < naeT) { naeT = t; nae = o; naeQuer = dx * oy - dy * ox; }
      }
    }
    if (!nae) { S.wegSeite = 0; return { x: dx, y: dy }; }
    if (!S.wegSeite) S.wegSeite = naeQuer > 0 ? -1 : 1;
    var abw = 0.85 * S.wegSeite;
    var c = Math.cos(abw), sn = Math.sin(abw);
    return { x: dx * c - dy * sn, y: dx * sn + dy * c };
  }
  function beruehreFeld(clientX, clientY, pointerId) {
    if (!direkteSteuerungAktiv()) return;
    S.mausAktiv = false;
    S.wegZeiger = pointerId;
    var z = zielImBild(clientX, clientY, feldRect);
    var g = gegnerAmPunkt(z);
    if (g) {
      // Ein Gegner ist ein Angriffsziel, kein Bewegungspunkt.
      S.autoZiel = g;
      S.weg = null;
      S.autoHalten = true;
      S.autoHaltenZeit = 0;
    } else {
      setzeWeg(z);
    }
    if (dom.touchHinweis) dom.touchHinweis.hidden = true;
  }
  function direkteRichtung(p, dt) {
    if (S.autoZiel) {
      var g = S.autoZiel;
      var nochDa = g && !g.tot && g.hp > 0 && (g === S.boss || S.gegner.indexOf(g) >= 0);
      if (!nochDa) { S.autoZiel = null; S.autoHalten = false; return null; }
      var dx = g.x - p.x, dy = g.y - p.y;
      var d = Math.hypot(dx, dy);
      var w = spielerWerte(p);
      var stopp = w.reichweite * 0.82 + (g.r || 18) * 0.5;
      if (d > stopp) {
        if (d < 1) return null;
        return { x: dx / d, y: dy / d };
      }
      var wa = Math.atan2(g.y - 6 - p.y, g.x - p.x);
      p.schauWinkel = wa;
      if (S.online.aktiv && S.online.rolle === "guest" && p === S.spieler) {
        // Der Gast meldet den Schlag nur; Schaden und Treffer rechnet der Host.
        if (p.angriffCd <= 0) {
          S.online.ausgang.angriff = true;
          p.angriffAnim = 0.18;
          p.angriffWinkel = wa;
          p.angriffCd = 0.32;
          gastEingabeSenden(true);
        }
        return { x: 0, y: 0 };
      }
      if (p.angriffCd <= 0) {
        if (S.autoHalten && schmiedeWert("aufladung") > 0) {
          // Halten lädt auf; kurzes Tippen schlägt sofort zu.
          S.autoHaltenZeit += dt;
          if (S.autoHaltenZeit >= 0.5) {
            spielerAngriff(p, wa, true);
            S.autoHalten = false;
            S.autoHaltenZeit = 0;
          }
        } else {
          spielerAngriff(p, wa, false);
        }
      }
      return { x: 0, y: 0 };
    }
    return wegRichtung(p);
  }
  function zeichneDirektZiele(zeit) {
    if (!direkteSteuerungAktiv()) return;
    if (S.weg) {
      var puls = 7 + Math.sin(zeit * 6) * 2.5;
      ctx.save();
      ctx.strokeStyle = "rgba(255,226,154,.9)";
      ctx.fillStyle = "rgba(255,226,154,.16)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(S.weg.x, S.weg.y, puls, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (S.autoZiel && !S.autoZiel.tot) {
      var g = S.autoZiel;
      var gr = (g.r || 20) + 10 + Math.sin(zeit * 8) * 2;
      ctx.save();
      ctx.strokeStyle = "rgba(255,110,90,.95)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(g.x, g.y, gr, gr * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function spielerAktualisieren(p, dt, netz) {
    if (!p || p.down) return;
    p.angriffCd = Math.max(0, p.angriffCd - dt);
    p.ausweichCd = Math.max(0, p.ausweichCd - dt);
    p.ausweichZeit = Math.max(0, p.ausweichZeit - dt);
    p.spezialCd = Math.max(0, p.spezialCd - dt);
    p.spezialAnim = Math.max(0, p.spezialAnim - dt);
    p.angriffAnim = Math.max(0, p.angriffAnim - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.trefferT = Math.max(0, (p.trefferT || 0) - dt);
    p.buff = Math.max(0, p.buff - dt);
    // Aufladen: Halten lädt den Donnerhieb auf, sobald er freigeschaltet ist.
    if (p === S.spieler && !(S.online.aktiv && S.online.rolle === "guest")) {
      if (S.ladeAktiv) {
        S.lade = Math.min(1, S.lade + dt / 0.55);
        if (S.lade >= 1 && schmiedeWert("aufladung") > 0 && p.angriffCd <= 0) {
          spielerAngriff(p, blickWinkel(p), true);
          S.lade = 0;
          S.ladeAktiv = false;
        }
      } else if (S.lade > 0) {
        S.lade = Math.max(0, S.lade - dt * 4);
      }
    }

    var r = netz ? (S.online.remote || { x: 0, y: 0 }) : richtungLokal();
    if (!netz && p === S.spieler && Math.abs(r.x) + Math.abs(r.y) <= 0.04) {
      var direkt = direkteRichtung(p, dt);
      if (direkt) r = direkt;
    }
    var x = Number(r.x), y = Number(r.y);
    if (!isFinite(x)) x = 0; if (!isFinite(y)) y = 0;
    var l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    // Merken, wohin die eigene Figur wirklich läuft (Tasten, Steuerkreuz oder
    // getipptes Ziel). Der Gast schickt genau diesen Wert an den Host.
    if (!netz && p === S.spieler) { S.lokalRichtung.x = x; S.lokalRichtung.y = y; }
    if (p.ausweichZeit > 0) {
      var wd = p.ausweichWinkel == null ? p.schauWinkel : p.ausweichWinkel;
      bewegeKoerper(p, Math.cos(wd) * 540 * dt, Math.sin(wd) * 540 * dt, true);
      p.bewegung = 2;
      p.laufFrame += dt * 16;
    } else {
      var tempo = 154 * tempoFaktor(p) * (p.angriffAnim > 0 ? 0.84 : 1) *
        (S.welt && imWasser(S.welt, p.x, p.y) ? 0.58 : 1);
      if (Math.abs(x) + Math.abs(y) > 0.04) {
        bewegeKoerper(p, x * tempo * dt, y * tempo * dt, true);
        p.schauWinkel = Math.atan2(y, x);
        p.richtung = x < -0.05 ? -1 : x > 0.05 ? 1 : p.richtung;
        p.bewegung = 1;
        p.laufFrame += dt * (8 + tempo / 36);
      } else {
        p.bewegung = 0;
      }
    }
    // Lauf-Übergang: Anlaufen und Stoppen blenden weich zwischen Stand und
    // Laufzyklus, damit die Beine nicht schlagartig springen.
    var laufZiel = p.bewegung ? 1 : 0;
    var laufBlend = p.laufBlend == null ? laufZiel : p.laufBlend;
    p.laufBlend = clamp(laufBlend + (laufZiel - laufBlend) * Math.min(1, dt * (laufZiel ? 15 : 10)), 0, 1);
    if (!p.bewegung && p.laufBlend < 0.01) p.laufBlend = 0;
    if (p.bewegung && p.laufBlend > 0.99) p.laufBlend = 1;
    // Windfelder schieben die Figur zur Seite. Das rechnet jedes Gerät aus
    // derselben Welt, damit Host und Gast denselben Wind spüren.
    var windFeld = S.welt ? imWind(S.welt, p.x, p.y) : null;
    if (windFeld && !p.down) bewegeKoerper(p, windFeld.dx * dt, windFeld.dy * dt, true);
    // Ziel hinter einem Stamm: kurz um ihn herumlaufen; klemmt die Figur
    // trotzdem fest, gibt sie das Ziel nach gut einer Sekunde auf.
    if (p === S.spieler && S.weg) {
      var fort = Math.hypot(p.x - (p.vorX == null ? p.x : p.vorX), p.y - (p.vorY == null ? p.y : p.vorY));
      if (fort < 0.35) S.wegStill = (S.wegStill || 0) + dt; else S.wegStill = 0;
      if (S.wegStill > 1.1) { S.weg = null; S.wegSeite = 0; S.wegStill = 0; }
    }
    p.vorX = p.x; p.vorY = p.y;
    // Im Lager heilt das Feuer.
    if (p.x < 565) {
      p.hp = Math.min(p.maxHp, p.hp + dt * 11 * stufeWerte().heilung * heilungsFaktor(p));
    }
    // Wer ein Lagergebäude angetippt hat, läuft hin und es öffnet sich dort.
    if (p === S.spieler && S.gebaeudeZiel && S.phase === "spiel") {
      var zielGeb = null;
      var gebListe = lagerGebaeude();
      for (var gi = 0; gi < gebListe.length; gi++) if (gebListe[gi].id === S.gebaeudeZiel) zielGeb = gebListe[gi];
      if (!zielGeb) S.gebaeudeZiel = null;
      else if (Math.hypot(p.x - zielGeb.inter.x, p.y - zielGeb.inter.y) <= 158) {
        S.gebaeudeZiel = null;
        stoppeDirekt();
        oeffneLager("camp", zielGeb.tab, zielGeb.titel);
        return;
      }
    }
  }

  function spielerAngriff(p, winkel, aufgeladen) {
    if (!p || p.down || p.angriffCd > 0) return false;
    var werte = spielerWerte(p);
    var w = winkel == null ? blickWinkel(p) : winkel;
    var ladung = Boolean(aufgeladen);
    p.angriffCd = werte.takt * (ladung ? 1.4 : 1);
    p.angriffAnim = ladung ? 0.36 : 0.24;
    Klang.spiele(ladung ? "reborn-magie" : "reborn-klinge", 55);
    p.angriffWinkel = w;
    p.schauWinkel = w;
    p.richtung = Math.cos(w) < -0.05 ? -1 : 1;
    var radius = werte.reichweite * (ladung ? 1.5 : 1.18);
    var farbe = S.stil === "buben" ? "#ff5560" : S.stil === "maedchen" ? "#ffc6dc" : "#ffe4a3";
    S.effekte.push({
      art: "wirbel", x: p.x, y: p.y - 14, radius: radius * 0.5, zielRadius: radius + 18,
      winkel: w, leben: ladung ? 0.34 : 0.24, max: ladung ? 0.34 : 0.24,
      farbe: farbe, ladung: ladung
    });
    // Gerichteter Schwungbogen markiert den Trefferzeitpunkt vor der Figur.
    S.effekte.push({
      art: "hieb", x: p.x, y: p.y - 20, winkel: w,
      leben: ladung ? 0.24 : 0.16, max: ladung ? 0.24 : 0.16, farbe: farbe
    });
    // Der Rundumschlag trifft in alle Richtungen. Die Blickrichtung bestimmt
    // nur, wie das Schwert geführt wird, nie die Trefferfläche.
    var gegner = S.gegner.slice();
    if (S.boss && S.boss.aktiv && !S.boss.tot) gegner.push(S.boss);
    var getroffen = 0, summe = 0;
    gegner.forEach(function (g) {
      if (!g || g.tot) return;
      var d = Math.hypot(g.x - p.x, g.y - (p.y - 10));
      if (d > radius + (g.r || 18)) return;
      var krit = Math.random() < kritChance();
      var schaden = werte.schaden * zufall(0.92, 1.08) * (krit ? 1.75 : 1) * (ladung ? 2.3 : 1);
      schadenGegner(g, schaden, krit, { x: p.x, y: p.y, kraft: ladung ? 340 : 165 });
      getroffen++;
      summe += schaden;
    });
    if (getroffen) {
      S.hitstop = Math.max(S.hitstop, ladung ? 0.09 : 0.045);
      S.shake = Math.max(S.shake, ladung ? 7.5 : 3.5);
      funken(p.x + Math.cos(w) * 34, p.y - 24 + Math.sin(w) * 26, GRAFIK.partikelfarbe(S.stil, "schaden"), ladung ? 14 : 6, "span");
      lebensraub(p, summe);
    }
    if (ladung) {
      S.effekte.push({ art: "ring", x: p.x, y: p.y - 18, radius: radius * 0.6, zielRadius: radius * 1.55, leben: 0.5, max: 0.5, farbe: farbe });
      var stossRadius = radius * 1.5;
      gegner.forEach(function (g) {
        if (!g || g.tot) return;
        if (Math.hypot(g.x - p.x, g.y - (p.y - 10)) > stossRadius + (g.r || 18)) return;
        schadenGegner(g, werte.schaden * 0.7, false, { x: p.x, y: p.y, kraft: 240 });
      });
      S.shake = Math.max(S.shake, 9);
      funken(p.x, p.y - 18, farbe, 22, "puff");
    }
    return true;
  }

  function spielerSpezial(p) {
    if (!p || p.down || p.spezialCd > 0) return false;
    p.spezialCd = Math.max(4.5, (9 - schmiedeWert("schock") * 0.7) * abklingFaktor(p));
    p.spezialAnim = 0.45;
    p.invuln = Math.max(p.invuln, 0.3);
    Klang.spiele("reborn-magie", 180);
    var radius = 158 * (1 + schmiedeWert("schock") * 0.14);
    S.effekte.push({ art: "ring", x: p.x, y: p.y - 22, radius: 20, zielRadius: radius, leben: 0.45, max: 0.45, farbe: S.stil === "buben" ? "#ff3946" : S.stil === "maedchen" ? "#ffadd0" : "#a7e8c8" });
    var schaden = spielerWerte(p).schaden * (1.75 + schmiedeWert("schock") * 0.35);
    var liste = S.gegner.slice();
    if (S.boss && S.boss.aktiv && !S.boss.tot) liste.push(S.boss);
    liste.forEach(function (g) {
      if (!g || g.tot) return;
      var d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d > radius + (g.r || 18)) return;
      schadenGegner(g, schaden, false);
      var a = Math.atan2(g.y - p.y, g.x - p.x);
      var stoss = g === S.boss ? 20 : 72;
      g.x += Math.cos(a) * stoss; g.y += Math.sin(a) * stoss;
    });
    funken(p.x, p.y - 20, S.stil === "maedchen" ? "#ffd1e3" : S.stil === "buben" ? "#ff5560" : "#bdf2d4", 20, "feder");
    S.shake = Math.max(S.shake, 6);
    return true;
  }

  function spielerAusweichen(p) {
    if (!p || p.down || p.ausweichCd > 0) return false;
    var r = p === S.spieler ? richtungLokal() : S.online.remote;
    var w = (Math.abs(r.x) + Math.abs(r.y) > 0.1) ? Math.atan2(r.y, r.x) : blickWinkel(p);
    p.ausweichCd = ausweichZeit(p);
    p.ausweichZeit = 0.2;
    p.ausweichWinkel = w;
    p.invuln = Math.max(p.invuln, 0.34);
    funken(p.x, p.y - 14, S.stil === "buben" ? "#aab2bd" : "#e8f5ec", 8, "staub");
    return true;
  }

  /* --------------------------------------------------------------- Gegner */
  function neuerGegner(typ, x, y, extra) {
    var t = TYPEN[typ] || TYPEN.schleim;
    var wert = stufeWerte();
    var st = staerkeWerte(S.gebiet);
    var elite = extra && extra.elite != null ? Boolean(extra.elite) : Math.random() < st.elite;
    var hp = t.hp * wert.hp * st.hp * (elite ? 1.3 : 1);
    // Eigener Wahrnehmungsradius je Art. Spätere Gebiete weiten ihn nur
    // leicht, Elitegegner etwas mehr; niemand sieht über die ganze Karte.
    var wahrnehmung = Math.round((t.sicht || 280) * (1 + (S.gebiet || 0) * 0.015) * (elite ? 1.08 : 1));
    return Object.assign({
      id: neueId(), typ: typ, sprite: t.sprite, name: elite ? "Elite-" + t.name : t.name,
      x: x, y: y, heimX: x, heimY: y,
      r: t.r + (elite ? 2 : 0), groesse: t.groesse + (elite ? 6 : 0),
      hp: hp, maxHp: hp,
      tempo: t.tempo * st.tempo * (elite ? 1.06 : 1),
      schaden: t.schaden * st.dmg * (elite ? 1.12 : 1),
      takt: 1.05 * st.takt * (elite ? 0.9 : 1),
      aggression: st.aggression * (elite ? 1.08 : 1),
      wahrnehmung: wahrnehmung, leinenLaenge: Math.round(wahrnehmung * 1.5), klasse: gegnerKlasse(typ),
      jagt: false, ohneSicht: 0, heimKehrt: false, abschnitt: "",
      fernTakt: st.fern, stufeGebiet: S.gebiet || 0, elite: elite,
      schussWeite: t.schussWeite || 0, schussMin: t.schussMin || 70,
      glut: Math.max(2, Math.round(t.glut * (0.7 + st.hp * 0.45) * (elite ? 1.4 : 1))),
      gold: t.gold,
      richtung: 1, laufFrame: 0, flash: 0, hitCd: 0, schussCd: zufall(1.2, 2.2),
      spannen: 0, zustand: "wandern", zustandZeit: 0, zielWinkel: 0, taunt: 0,
      tot: false, alpha: 1, teleportCd: zufall(2, 5), seil: 0,
      kbx: 0, kby: 0, haerte: t.haerte || 0, feuer: Boolean(t.feuer)
    }, extra || {});
  }

  /* Gegneraufbau je Gebiet. Jeder Eintrag ist ein Abschnitt mit einem
     erkennbaren Artenschwerpunkt; die Gruppen liegen als kleine Trupps an
     Wegpunkten oder in Nebenbereichen abseits des Hauptwegs. Die Gruppen
     sind so gesetzt, dass die ganze Weltfläche abgedeckt ist, ohne dass sich
     alle Arten am Start mischen. */
  function gegnerGruppeWeg(typ, anzahl, t, seite, abstand, elite) {
    return { typ: typ, anzahl: anzahl, t: t, seite: seite, abstand: abstand, elite: Boolean(elite) };
  }
  function gegnerGruppeOrt(typ, anzahl, x, y, elite) {
    return { typ: typ, anzahl: anzahl, x: x, y: y, elite: Boolean(elite) };
  }

  var GEGNER_AUFBAU = [
    [
      { name: "Waldrand", gruppen: [gegnerGruppeWeg("schleim", 2, 0.07, -1, 125), gegnerGruppeWeg("schleim", 2, 0.115, 1, 130), gegnerGruppeWeg("flatter", 2, 0.145, -1, 130)] },
      { name: "Dornensteig", gruppen: [gegnerGruppeWeg("schleim", 2, 0.185, 1, 130), gegnerGruppeWeg("pilz", 2, 0.235, -1, 140), gegnerGruppeWeg("flatter", 1, 0.275, 1, 135)] },
      { name: "Pilzlichtung", gruppen: [gegnerGruppeWeg("pilz", 2, 0.32, -1, 150), gegnerGruppeWeg("pilz", 2, 0.375, 1, 145), gegnerGruppeWeg("flatter", 2, 0.42, -1, 140), gegnerGruppeWeg("schleim", 2, 0.445, 1, 135)] },
      { name: "Wolfsrevier", gruppen: [gegnerGruppeWeg("wolf", 2, 0.49, -1, 140), gegnerGruppeWeg("schleim", 2, 0.525, 1, 135), gegnerGruppeWeg("wolf", 1, 0.56, -1, 140), gegnerGruppeWeg("pilz", 1, 0.595, 1, 145)] },
      { name: "Nebelmoor", gruppen: [gegnerGruppeWeg("geist", 2, 0.64, -1, 145), gegnerGruppeWeg("geist", 1, 0.685, 1, 140), gegnerGruppeWeg("wolf", 2, 0.72, -1, 135), gegnerGruppeWeg("schleim", 1, 0.76, 1, 140)] },
      { name: "Wächterhain", final: true, gruppen: [gegnerGruppeWeg("wolf", 2, 0.82, -1, 135, true), gegnerGruppeWeg("pilz", 2, 0.865, 1, 140), gegnerGruppeWeg("geist", 2, 0.905, -1, 140), gegnerGruppeWeg("pilz", 1, 0.945, 1, 135)] },
      { name: "Westlichtung", gruppen: [gegnerGruppeOrt("wolf", 2, 500, 1300), gegnerGruppeOrt("pilz", 2, 750, 300)] },
      { name: "Südhain", gruppen: [gegnerGruppeOrt("geist", 2, 2350, 1850)] },
      { name: "Nordhang", gruppen: [gegnerGruppeOrt("schleim", 2, 2900, 500)] }
    ],
    [
      { name: "Glutrand", gruppen: [gegnerGruppeWeg("glutling", 2, 0.07, -1, 130), gegnerGruppeWeg("glutling", 1, 0.115, 1, 135), gegnerGruppeWeg("aschefliege", 2, 0.15, -1, 130)] },
      { name: "Basaltstufen", gruppen: [gegnerGruppeWeg("aschefliege", 2, 0.185, 1, 130), gegnerGruppeWeg("schleim", 2, 0.235, -1, 140), gegnerGruppeWeg("glutling", 2, 0.275, 1, 135)] },
      { name: "Lavafurten", gruppen: [gegnerGruppeWeg("glutling", 2, 0.32, -1, 145), gegnerGruppeWeg("wolf", 2, 0.375, 1, 140), gegnerGruppeWeg("golem", 1, 0.42, -1, 140), gegnerGruppeWeg("aschefliege", 2, 0.45, 1, 140)] },
      { name: "Aschenkehle", gruppen: [gegnerGruppeWeg("aschefliege", 2, 0.49, -1, 140), gegnerGruppeWeg("wolf", 2, 0.53, 1, 140), gegnerGruppeWeg("aschefliege", 1, 0.565, -1, 135), gegnerGruppeWeg("glutling", 2, 0.60, 1, 135)] },
      { name: "Schmiedeschlund", gruppen: [gegnerGruppeWeg("golem", 1, 0.64, -1, 140), gegnerGruppeWeg("schleim", 2, 0.68, 1, 140), gegnerGruppeWeg("golem", 1, 0.72, -1, 140), gegnerGruppeWeg("glutling", 2, 0.76, 1, 140)] },
      { name: "Glutpass", final: true, gruppen: [gegnerGruppeWeg("aschefliege", 2, 0.79, -1, 140), gegnerGruppeWeg("golem", 1, 0.82, -1, 140, true), gegnerGruppeWeg("glutling", 2, 0.865, 1, 135), gegnerGruppeWeg("aschefliege", 2, 0.905, -1, 140), gegnerGruppeWeg("golem", 1, 0.945, 1, 135)] },
      { name: "Westkessel", gruppen: [gegnerGruppeOrt("glutling", 2, 350, 1600), gegnerGruppeOrt("wolf", 2, 300, 450)] },
      { name: "Nordwand", gruppen: [gegnerGruppeOrt("aschefliege", 2, 1100, 160)] },
      { name: "Südgrat", gruppen: [gegnerGruppeOrt("schleim", 2, 1850, 1850)] },
      { name: "Ostkessel", gruppen: [gegnerGruppeOrt("glutling", 2, 3350, 1750)] }
    ],
    [
      { name: "Wurzelpforte", gruppen: [gegnerGruppeWeg("flatter", 2, 0.07, -1, 125), gegnerGruppeWeg("flatter", 1, 0.115, 1, 130), gegnerGruppeWeg("geist", 2, 0.15, -1, 135)] },
      { name: "Flechtwerk", gruppen: [gegnerGruppeWeg("geist", 2, 0.19, 1, 135), gegnerGruppeWeg("flatter", 2, 0.235, -1, 135), gegnerGruppeWeg("wolf", 2, 0.275, 1, 135)] },
      { name: "Leuchtpilzgrund", gruppen: [gegnerGruppeWeg("wolf", 2, 0.32, -1, 140), gegnerGruppeWeg("geist", 1, 0.365, 1, 140), gegnerGruppeWeg("flatter", 2, 0.405, -1, 135), gegnerGruppeWeg("wolf", 1, 0.445, 1, 135), gegnerGruppeOrt("flatter", 2, 1730, 600)] },
      { name: "Dornenhof", gruppen: [gegnerGruppeWeg("wolf", 2, 0.49, -1, 140), gegnerGruppeWeg("golem", 1, 0.53, 1, 140), gegnerGruppeWeg("wolf", 2, 0.57, -1, 140), gegnerGruppeWeg("geist", 2, 0.60, 1, 140)] },
      { name: "Steinwurzelgang", gruppen: [gegnerGruppeWeg("golem", 1, 0.64, -1, 140), gegnerGruppeWeg("geist", 2, 0.68, 1, 140), gegnerGruppeWeg("wolf", 2, 0.72, -1, 135), gegnerGruppeWeg("golem", 1, 0.76, 1, 135)] },
      { name: "Thronvorplatz", final: true, gruppen: [gegnerGruppeWeg("wolf", 2, 0.82, -1, 135, true), gegnerGruppeWeg("geist", 2, 0.865, 1, 140), gegnerGruppeWeg("golem", 1, 0.905, -1, 140), gegnerGruppeWeg("geist", 2, 0.945, 1, 135)] },
      { name: "Westhain", gruppen: [gegnerGruppeOrt("wolf", 2, 400, 300), gegnerGruppeOrt("geist", 2, 700, 1250)] },
      { name: "Nordwipfel", gruppen: [gegnerGruppeOrt("flatter", 2, 2050, 150)] },
      { name: "Südhof", gruppen: [gegnerGruppeOrt("geist", 2, 2100, 1800)] },
      { name: "Osthang", gruppen: [gegnerGruppeOrt("golem", 1, 2950, 200)] }
    ],
    [
      { name: "Kristallgang", gruppen: [gegnerGruppeWeg("kristallkriecher", 2, 0.15, -1, 130), gegnerGruppeWeg("kristallkriecher", 2, 0.21, 1, 135)] },
      { name: "Flatterdom", gruppen: [gegnerGruppeWeg("hoehenflatterer", 2, 0.28, -1, 130), gegnerGruppeWeg("hoehenflatterer", 2, 0.34, 1, 140)] },
      { name: "Sporenkammer", gruppen: [gegnerGruppeWeg("sporenwaechter", 2, 0.42, -1, 135), gegnerGruppeWeg("sporenwaechter", 2, 0.48, 1, 140)] },
      { name: "Geisterkluft", gruppen: [gegnerGruppeWeg("kristallgeist", 2, 0.56, -1, 140), gegnerGruppeWeg("kristallgeist", 1, 0.62, 1, 135)] },
      { name: "Steinwächterhalle", gruppen: [gegnerGruppeWeg("golem", 1, 0.66, -1, 140), gegnerGruppeWeg("golem", 1, 0.715, 1, 135)] },
      { name: "Kristallpass", gruppen: [gegnerGruppeWeg("kristallkriecher", 2, 0.80, -1, 135), gegnerGruppeWeg("kristallgeist", 2, 0.86, 1, 140)] },
      { name: "Wächtertor", final: true, gruppen: [gegnerGruppeWeg("golem", 1, 0.91, -1, 135, true), gegnerGruppeWeg("hoehenflatterer", 2, 0.95, 1, 125)] },
      { name: "Kristallgarten", gruppen: [gegnerGruppeOrt("kristallkriecher", 2, 650, 1370)] },
      { name: "Südschacht", gruppen: [gegnerGruppeOrt("kristallgeist", 2, 1780, 1570)] },
      { name: "Nordnische", gruppen: [gegnerGruppeOrt("hoehenflatterer", 2, 1450, 180)] }
    ],
    [
      { name: "Sumpfsaum", gruppen: [gegnerGruppeWeg("sumpfschleim", 2, 0.15, -1, 135), gegnerGruppeWeg("sumpfschleim", 2, 0.21, 1, 140)] },
      { name: "Wasserpfad", gruppen: [gegnerGruppeWeg("wassergeist", 2, 0.28, -1, 135), gegnerGruppeWeg("wassergeist", 2, 0.34, 1, 140)] },
      { name: "Mooswald", gruppen: [gegnerGruppeWeg("mooswolf", 2, 0.43, -1, 140), gegnerGruppeWeg("mooswolf", 2, 0.49, 1, 140)] },
      { name: "Kristallhof", gruppen: [gegnerGruppeWeg("kristallgeist", 2, 0.60, -1, 145), gegnerGruppeWeg("kristallgeist", 1, 0.66, 1, 135)] },
      { name: "Säulenwacht", gruppen: [gegnerGruppeWeg("golem", 1, 0.71, -1, 140), gegnerGruppeWeg("golem", 1, 0.77, 1, 130)] },
      { name: "Ruinenpass", gruppen: [gegnerGruppeWeg("sumpfschleim", 2, 0.86, -1, 140), gegnerGruppeWeg("mooswolf", 2, 0.895, 1, 135)] },
      { name: "Tempeltor", final: true, gruppen: [gegnerGruppeWeg("golem", 1, 0.915, -1, 135, true), gegnerGruppeWeg("wassergeist", 2, 0.945, 1, 125)] },
      { name: "Westbecken", gruppen: [gegnerGruppeOrt("wassergeist", 2, 650, 1450)] },
      { name: "Südgalerie", gruppen: [gegnerGruppeOrt("mooswolf", 2, 1900, 1580)] },
      { name: "Nordtrümmer", gruppen: [gegnerGruppeOrt("sumpfschleim", 2, 1440, 180)] },
      { name: "Ostbecken", gruppen: [gegnerGruppeOrt("kristallgeist", 2, 2790, 1540)] }
    ],
    [
      { name: "Klippenrand", gruppen: [gegnerGruppeWeg("klippenkrabbe", 2, 0.15, -1, 135), gegnerGruppeWeg("klippenkrabbe", 2, 0.21, 1, 140)] },
      { name: "Sturmflug", gruppen: [gegnerGruppeWeg("sturmflatter", 2, 0.28, -1, 135), gegnerGruppeWeg("sturmflatter", 2, 0.34, 1, 140)] },
      { name: "Windgrat", gruppen: [gegnerGruppeWeg("windgeist", 2, 0.42, -1, 140), gegnerGruppeWeg("windgeist", 2, 0.48, 1, 140)] },
      { name: "Moossteig", gruppen: [gegnerGruppeWeg("mooswolf", 2, 0.56, -1, 140), gegnerGruppeWeg("mooswolf", 2, 0.62, 1, 135)] },
      { name: "Steingrat", gruppen: [gegnerGruppeWeg("golem", 1, 0.70, -1, 140), gegnerGruppeWeg("golem", 1, 0.76, 1, 135)] },
      { name: "Sturmpass", gruppen: [gegnerGruppeWeg("klippenkrabbe", 2, 0.80, -1, 135), gegnerGruppeWeg("sturmflatter", 2, 0.835, 1, 140)] },
      { name: "Riesenklippe", final: true, gruppen: [gegnerGruppeWeg("golem", 1, 0.90, -1, 135, true), gegnerGruppeWeg("windgeist", 2, 0.93, 1, 130)] },
      { name: "Westgrat", gruppen: [gegnerGruppeOrt("klippenkrabbe", 2, 864, 997)] },
      { name: "Südkante", gruppen: [gegnerGruppeOrt("sturmflatter", 2, 2050, 1480)] },
      { name: "Nordkamm", gruppen: [gegnerGruppeOrt("windgeist", 2, 1534, 180)] },
      { name: "Ostkamm", gruppen: [gegnerGruppeOrt("sturmflatter", 2, 3000, 320)] }
    ]
  ];

  function gegnerPunktBlockiert(w, x, y, radius, liste, start, minAbstand) {
    if (x - radius - 14 < 28 || y - radius - 14 < 28 || x + radius + 14 > w.breite - 28 || y + radius + 14 > w.hoehe - 28) return true;
    if (!positionFreiIn(w, x, y, radius + 8)) return true;
    if (inLava(w, x, y, radius + 22)) return true;
    if (Math.hypot(x - w.lager.x, y - w.lager.y) < 345) return true;
    if (start && Math.hypot(x - start.x, y - start.y) < 490) return true;
    if (Math.hypot(x - w.arena.x, y - w.arena.y) < 235) return true;
    for (var i = 0; i < liste.length; i++) {
      var g = liste[i];
      if (Math.hypot(x - g.x, y - g.y) < minAbstand + radius * 0.35) return true;
    }
    return false;
  }

  function sucheFreienGegnerplatz(w, zx, zy, radius, liste, start, minAbstand, maxRadius) {
    for (var i = 0; i < 150; i++) {
      var d = i === 0 ? 0 : (maxRadius || 280) * Math.sqrt(i / 149);
      var a = i * 2.39996323;
      var x = zx + Math.cos(a) * d;
      var y = zy + Math.sin(a) * d;
      if (!gegnerPunktBlockiert(w, x, y, radius, liste, start, minAbstand)) return { x: x, y: y };
    }
    return null;
  }

  function platziereGegnerGruppe(w, zx, zy, radius, anzahl, liste, start, r) {
    var platz = sucheFreienGegnerplatz(w, zx, zy, radius, liste, start, 205, 300) ||
      sucheFreienGegnerplatz(w, zx, zy, radius, liste, start, 155, 320) ||
      sucheFreienGegnerplatz(w, zx, zy, radius, liste, start, 105, 340);
    if (!platz) return [];
    var punkte = [platz];
    var belegt = liste.concat([{ x: platz.x, y: platz.y, r: radius }]);
    for (var i = 1; i < anzahl; i++) {
      var gesetzt = null;
      for (var v = 0; v < 32 && !gesetzt; v++) {
        var a = i * 2.15 + v * 1.31 + r() * 0.8;
        var rad = 38 + (v % 4) * 8 + (anzahl > 3 ? 6 : 0);
        var x = platz.x + Math.cos(a) * rad;
        var y = platz.y + Math.sin(a) * rad;
        if (Math.hypot(x - platz.x, y - platz.y) > 98) continue;
        if (gegnerPunktBlockiert(w, x, y, radius, belegt, start, 26)) continue;
        gesetzt = { x: x, y: y, r: radius };
      }
      if (!gesetzt) {
        // Notfall: dicht neben dem Trupp, aber innerhalb der Weltgrenzen.
        var na = i * 2.15 + 0.5;
        gesetzt = {
          x: clamp(platz.x + Math.cos(na) * 28, 42, w.breite - 42),
          y: clamp(platz.y + Math.sin(na) * 28, 42, w.hoehe - 42),
          r: radius
        };
      }
      belegt.push(gesetzt);
      punkte.push(gesetzt);
    }
    return punkte;
  }

  /* Vor dem Tor müssen genug Gegner liegen, sonst bleibt es zu lange zu.
     Der letzte Abschnitt bleibt dabei unangetastet. */
  function versetzeVorTor(w, liste, r, aufbau) {
    var sperre = w.sperreX || 0;
    if (!sperre || S.schwelle <= 0) return;
    var vor = 0, i;
    for (i = 0; i < liste.length; i++) if (liste[i].x < sperre) vor++;
    if (vor >= S.schwelle) return;
    var finalName = "";
    (aufbau || []).forEach(function (s) { if (s.final) finalName = s.name; });
    var len = wegLaenge(w.wegPunkte);
    var tVor = clamp(wegStelleX(w, sperre - 40) - 0.06, 0.25, 0.86);
    for (i = liste.length - 1; i >= 0 && vor < S.schwelle; i--) {
      var g = liste[i];
      if (g.x < sperre) continue;
      if (finalName && g.abschnitt === finalName) continue;
      var platz = null;
      for (var v = 0; v < 16 && !platz; v++) {
        var q = wegPunkt(w.wegPunkte, (0.10 + Math.max(0.1, tVor - 0.10) * ((i * 0.13 + v * 0.19) % 1)) * len);
        var seite = v % 2 ? 1 : -1;
        var x = q.x + q.nx * (95 + (v % 3) * 40) * seite;
        var y = q.y + q.ny * (95 + (v % 3) * 40) * seite;
        if (x >= sperre - 24) continue;
        if (gegnerPunktBlockiert(w, x, y, g.r || 17, liste.filter(function (o) { return o !== g; }), null, 60)) continue;
        platz = { x: x, y: y };
      }
      if (platz) {
        g.x = platz.x; g.y = platz.y; g.heimX = platz.x; g.heimY = platz.y;
        vor++;
      }
    }
  }

  function spawneGegner() {
    var wert = stufeWerte();
    var w = S.welt;
    var gebiet = clamp(S.gebiet || 0, 0, GEGNER_AUFBAU.length - 1);
    var aufbau = GEGNER_AUFBAU[gebiet] || [];
    // Gemütlich dünnt kleine Trupps aus, Herausfordernd verstärkt sie.
    var faktor = (wert.anzahl || 15) / 15;
    var r = rng(w.seed ^ 0x9e3779b9);
    var start = S.spieler ? { x: S.spieler.x, y: S.spieler.y } : { x: w.lager.x, y: w.lager.y };
    var liste = [];
    var wegLen = wegLaenge(w.wegPunkte);
    aufbau.forEach(function (sektion) {
      sektion.gruppen.forEach(function (gr) {
        var typ = TYPEN[gr.typ] ? gr.typ : "schleim";
        var basis = TYPEN[typ];
        var anzahl = faktor >= 1 ? Math.round(gr.anzahl * faktor) : Math.max(1, Math.floor(gr.anzahl * faktor));
        anzahl = clamp(anzahl, 1, 5);
        var zx, zy;
        if (gr.x != null && gr.y != null) {
          zx = gr.x; zy = gr.y;
        } else {
          var q = wegPunkt(w.wegPunkte, clamp(gr.t, 0.03, 0.97) * wegLen);
          var seite = gr.seite || 1;
          var ab = gr.abstand == null ? 130 : gr.abstand;
          zx = q.x + q.nx * ab * seite;
          zy = q.y + q.ny * ab * seite;
        }
        var punkte = platziereGegnerGruppe(w, zx, zy, basis.r, anzahl, liste, start, r);
        if (!punkte.length) return;
        var tWert = gr.t != null ? gr.t : 0.55;
        var chance = 0;
        if (gr.t != null) {
          if (tWert >= 0.5) chance = Math.min(0.30, (gebiet === 0 ? 0.12 : 0.08 + gebiet * 0.03) + (tWert - 0.5) * 0.25);
        } else if (gebiet >= 2) {
          chance = Math.min(0.22, 0.06 + gebiet * 0.03);
        }
        punkte.forEach(function (pt, pi) {
          var elite = pi === 0 && (Boolean(gr.elite) || r() < chance);
          liste.push(neuerGegner(typ, pt.x, pt.y, { elite: elite, abschnitt: sektion.name }));
        });
      });
    });
    S.gegner = liste;
    versetzeVorTor(w, liste, r, aufbau);
  }

  function zielFuerGegner(g) {
    if (g.taunt > 0) {
      var z = S.gefaehrten.find(function (x) { return x.id === "schuetzer" && x.besitzer; });
      if (z) return { x: z.x, y: z.y, geist: true };
    }
    var kandidaten = [S.spieler, S.partner].filter(function (p) { return p && !p.down; });
    if (!kandidaten.length) return null;
    var best = null, bd = Infinity;
    kandidaten.forEach(function (p) {
      var d = Math.hypot(p.x - g.x, p.y - g.y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  /* Sichtlinie: Hindernisse zwischen Gegner und Ziel begrenzen die
     Wahrnehmung. Bäume zählen mit ihrem Stamm-/Kronenbereich, Steine und
     Säulen mit ihrem Umriss. */
  function sichtFrei(w, ax, ay, bx, by) {
    if (!w) return true;
    var dx = bx - ax, dy = by - ay;
    var l2 = dx * dx + dy * dy;
    if (l2 < 1) return true;
    var blocker = w.sichtBlocker || [];
    for (var i = 0; i < blocker.length; i++) {
      var o = blocker[i];
      var t = ((o.x - ax) * dx + (o.y - ay) * dy) / l2;
      if (t <= 0 || t >= 1) continue;
      var px = ax + dx * t, py = ay + dy * t;
      if (Math.hypot(o.x - px, o.y - py) < o.r) return false;
    }
    return true;
  }

  /* Bewegungsfamilie je Gegnerart. Damit verhalten sich auch die neueren
     Arten aus Höhlen, Ruinen und Klippen richtig. */
  function gegnerKlasse(typ) {
    if (typ === "schleim" || typ === "sumpfschleim") return "hopfer";
    if (typ === "flatter" || typ === "hoehenflatterer" || typ === "sturmflatter") return "flieger";
    if (typ === "pilz" || typ === "sporenwaechter") return "sporen";
    if (typ === "wolf" || typ === "mooswolf") return "wolf";
    if (typ === "geist") return "geist";
    if (typ === "kristallgeist" || typ === "wassergeist" || typ === "windgeist") return "schweber";
    if (typ === "glutling") return "glutling";
    if (typ === "aschefliege") return "aschefliege";
    if (typ === "golem") return "golem";
    if (typ === "klippenkrabbe") return "krabbe";
    if (typ === "kristallkriecher") return "kriecher";
    return "laeufer";
  }

  /* Nur Angriffe, die auf dem Bildschirm des Spielers ankommen. */
  function imBildschirm(x, y, rand) {
    if (!S.kamera) return true;
    var m = rand || 0;
    return x >= S.kamera.x - m && x <= S.kamera.x + sicht.b + m &&
      y >= S.kamera.y - m && y <= S.kamera.y + sicht.h + m;
  }

  /* Ein Fernangriff ist nur frei, wenn Ziel und Schütze zu sehen sind, die
     Entfernung in der neuen kurzen Reichweite liegt und keine Sichtblockade
     dazwischensteht. */
  function schussFrei(g, ziel, d) {
    if (!g || !ziel || !S.welt || !g.jagt) return false;
    var weite = g.schussWeite || 0;
    if (!weite || d > weite) return false;
    if (d < (g.schussMin || 70)) return false;
    if (!imBildschirm(g.x, g.y, 12)) return false;
    if (!imBildschirm(ziel.x, ziel.y - 20, 10)) return false;
    return sichtFrei(S.welt, g.x, g.y, ziel.x, ziel.y);
  }

  function gegnerAktualisieren(g, dt) {
    if (!g || g.tot) return;
    g.flash = Math.max(0, g.flash - dt);
    g.trefferT = Math.max(0, (g.trefferT || 0) - dt);
    g.hitCd = Math.max(0, g.hitCd - dt);
    g.taunt = Math.max(0, g.taunt - dt);
    g.schussCd = Math.max(0, g.schussCd - dt);
    g.teleportCd = Math.max(0, g.teleportCd - dt);
    if (g.zustandZeit > 0) g.zustandZeit = Math.max(0, g.zustandZeit - dt);
    if (g.laufFrame != null) g.laufFrame += dt * 6;
    // Rückstoß aus dem Treffer: kurzer, schnell abklingender Schub.
    if (g.kbx || g.kby) {
      var kb = Math.hypot(g.kbx, g.kby);
      if (kb > 8) bewegeKoerper(g, g.kbx * dt, g.kby * dt);
      var daempfer = Math.exp(-8.5 * dt);
      g.kbx *= daempfer; g.kby *= daempfer;
      if (Math.abs(g.kbx) < 7) g.kbx = 0;
      if (Math.abs(g.kby) < 7) g.kby = 0;
    }

    var w = S.welt;
    if (!w) return;
    var klasse = g.klasse;
    var geisterhaft = klasse === "geist" || klasse === "schweber";
    if (geisterhaft) g.alpha = 0.62 + Math.sin(g.laufFrame * 1.5) * 0.2;

    var ziel = zielFuerGegner(g);
    var dx = 0, dy = 0, d = 1;
    var imLager = false, sieht = false, tauntZiel = false;
    var radius = g.wahrnehmung || 280;
    if (ziel) {
      dx = ziel.x - g.x; dy = ziel.y - g.y;
      d = Math.hypot(dx, dy) || 1;
      imLager = Math.hypot(ziel.x - w.lager.x, ziel.y - w.lager.y) < 310;
      tauntZiel = Boolean(g.taunt > 0 && ziel.geist);
      // Sichtlinie nur prüfen, wenn die Entfernung überhaupt in Reichweite ist.
      if (!imLager && (g.jagt ? d <= radius * 1.36 : d <= radius)) {
        sieht = sichtFrei(w, g.x, g.y, ziel.x, ziel.y);
      }
    }
    // Annäherung: jeder Gegner entscheidet für sich. Verfolgt wird nur, was
    // in Sichtweite ist; zu weit weg oder im Lager verliert er die Spur.
    if (g.jagt) {
      var heimWeg = Math.hypot(g.x - g.heimX, g.y - g.heimY);
      var leine = g.leinenLaenge || Math.round(radius * 1.5);
      if (!ziel || imLager || d > radius * 1.38 || heimWeg > leine) {
        g.jagt = false; g.ohneSicht = 0; g.heimKehrt = true;
      } else if (!sieht && !tauntZiel) {
        g.ohneSicht = (g.ohneSicht || 0) + dt;
        if (g.ohneSicht > 0.85) { g.jagt = false; g.ohneSicht = 0; g.heimKehrt = true; }
      } else {
        g.ohneSicht = 0;
      }
    } else if (ziel && !imLager && !g.heimKehrt) {
      var lockt = tauntZiel && d <= radius * 1.25;
      if ((d <= radius && sieht) || lockt) {
        g.jagt = true; g.ohneSicht = 0;
      }
    }
    if (!g.jagt) {
      // Nicht alarmiert: zurück an den eigenen Platz, kein Angriff, kein Kontakt.
      g.zustand = "wandern"; g.zustandZeit = 0; g.spannen = 0;
      var hx = g.heimX - g.x, hy = g.heimY - g.y;
      var hd = Math.hypot(hx, hy);
      if (hd <= 6) g.heimKehrt = false;
      if (hd > 6) {
        var hTempo = Math.min(hd / Math.max(dt, 0.001), g.tempo * 0.72);
        if (klasse === "flieger" || geisterhaft || klasse === "aschefliege") {
          g.x = clamp(g.x + hx / hd * hTempo * dt, 30, w.breite - 30);
          g.y = clamp(g.y + hy / hd * hTempo * dt, 30, w.hoehe - 30);
        } else {
          bewegeKoerper(g, hx / hd * hTempo * dt, hy / hd * hTempo * dt);
        }
      }
      return;
    }
    if (!ziel) return;
    dx = ziel.x - g.x; dy = ziel.y - g.y;
    d = Math.hypot(dx, dy) || 1;
    g.richtung = dx < -4 ? -1 : dx > 4 ? 1 : g.richtung;
    var ux = dx / d, uy = dy / d;

    if (klasse === "hopfer") {
      var huepf = 0.55 + Math.abs(Math.sin(g.laufFrame * 0.8));
      bewegeKoerper(g, ux * g.tempo * huepf * dt, uy * g.tempo * huepf * dt);
    } else if (klasse === "flieger" || klasse === "aschefliege") {
      var asche = klasse === "aschefliege";
      var wob = Math.sin(g.laufFrame * (asche ? 2.4 : 1.6)) * (asche ? 34 : 42);
      g.x = clamp(g.x + (ux * g.tempo + -uy * wob) * dt, 30, w.breite - 30);
      g.y = clamp(g.y + (uy * g.tempo + ux * wob) * dt, 30, w.hoehe - 30);
    } else if (klasse === "sporen") {
      // Erst nahe heran, dann sichtbar aufladen und feuern. Während des
      // Aufladens steht der Pilz still; so bleibt Zeit zum Ausweichen.
      if (g.spannen > 0) {
        g.spannen = Math.max(0, g.spannen - dt);
        g.zielWinkel = Math.atan2(dy, dx);
        if (g.spannen <= 0) {
          if (schussFrei(g, ziel, d)) {
            angriffsBild(g);
            // Später fliegen Fächer aus zwei bzw. drei Sporen statt einzelner.
            var spAnzahl = (g.stufeGebiet || 0) >= 2 ? 3 : (g.stufeGebiet || 0) >= 1 ? 2 : 1;
            g.schussCd = zufall(2.2, 3.0) / Math.max(0.8, stufeWerte().dmg) * (g.fernTakt || 1);
            var wa = Math.atan2(dy, dx);
            for (var sp2 = 0; sp2 < spAnzahl; sp2++) {
              var waSp = wa + (sp2 - (spAnzahl - 1) / 2) * 0.2;
              S.projektile.push({
                x: g.x, y: g.y - 12, vx: Math.cos(waSp) * 150, vy: Math.sin(waSp) * 150,
                r: 7, schaden: g.schaden * 0.8, leben: 1.85, art: "spore",
                farbe: S.stil === "buben" ? "#c95a50" : S.stil === "maedchen" ? "#ffd0e4" : "#e8bd72",
                startX: g.x, startY: g.y, quelle: g.id
              });
            }
            effekt(g.x, g.y - 8, "puff", 1);
          } else {
            g.schussCd = 0.45;
          }
        }
      } else {
        if (d > 190) {
          bewegeKoerper(g, ux * g.tempo * dt, uy * g.tempo * dt);
        } else if (d < 120) {
          bewegeKoerper(g, -ux * g.tempo * 0.7 * dt, -uy * g.tempo * 0.7 * dt);
        }
        if (g.schussCd <= 0 && schussFrei(g, ziel, d)) {
          g.spannen = 0.46;
          g.zielWinkel = Math.atan2(dy, dx);
          effekt(g.x, g.y - 18, "ring", 1, { farbe: S.stil === "buben" ? "#ff8a92" : "#ffe0a6", radius: 8, ziel: 34 });
        }
      }
    } else if (klasse === "wolf") {
      if (g.zustand === "ansatz") {
        if (g.zustandZeit <= 0) {
          g.zustand = "sturm"; g.zustandZeit = 0.62; g.zielWinkel = Math.atan2(dy, dx);
        }
      } else if (g.zustand === "sturm") {
        var sturmTempo = 300 * (1 + 0.12 * (g.stufeGebiet || 0));
        bewegeKoerper(g, Math.cos(g.zielWinkel) * sturmTempo * dt, Math.sin(g.zielWinkel) * sturmTempo * dt);
        if (g.zustandZeit <= 0) {
          // Ab der Schlucht setzen Wölfe oft ein zweites Mal nach.
          if ((g.stufeGebiet || 0) >= 1 && Math.random() < 0.35 + 0.2 * (g.stufeGebiet || 0)) {
            g.zustand = "ansatz"; g.zustandZeit = 0.2;
          } else { g.zustand = "wandern"; g.zustandZeit = 0; }
        }
      } else {
        if (d < 340 * (g.aggression || 1) && g.zustandZeit <= 0) {
          g.zustand = "ansatz"; g.zustandZeit = 0.55;
        } else {
          bewegeKoerper(g, ux * g.tempo * dt, uy * g.tempo * dt);
        }
        if (g.zustandZeit > 0) return;
      }
    } else if (klasse === "geist") {
      if (g.spannen > 0) {
        g.spannen = Math.max(0, g.spannen - dt);
        g.zielWinkel = Math.atan2(dy, dx);
        if (g.spannen <= 0) {
          if (schussFrei(g, ziel, d)) {
            angriffsBild(g);
            g.schussCd = zufall(2.2, 3.0) * (g.fernTakt || 1);
            S.projektile.push({
              x: g.x, y: g.y - 14, vx: dx / d * 175, vy: dy / d * 175,
              r: 8, schaden: g.schaden * 0.75, leben: 1.55, art: "schatten",
              farbe: S.stil === "buben" ? "#c18ae8" : S.stil === "maedchen" ? "#e6c2ff" : "#b294e0",
              startX: g.x, startY: g.y, quelle: g.id
            });
            effekt(g.x, g.y - 12, "puff", 1);
          } else {
            g.schussCd = 0.5;
          }
        }
      } else {
        // Im Wurzelthron zielen Nebelgeister aus der Nähe mit Schattenblitzen.
        if ((g.stufeGebiet || 0) >= 2 && g.schussCd <= 0 && schussFrei(g, ziel, d)) {
          g.spannen = 0.44;
          g.zielWinkel = Math.atan2(dy, dx);
          effekt(g.x, g.y - 20, "ring", 1, { farbe: "#c7a6ff", radius: 8, ziel: 32 });
        } else if (g.teleportCd <= 0 && d > 260 - 55 * (g.stufeGebiet || 0)) {
          var p2 = freierPunkt(w, ziel.x + zufall(-90, 90), ziel.y + zufall(-90, 90), 22);
          g.x = p2.x; g.y = p2.y; g.teleportCd = zufall(4.5, 7.5) * (1 - 0.12 * (g.stufeGebiet || 0));
          effekt(g.x, g.y, "puff", 1);
        } else {
          g.x = clamp(g.x + ux * g.tempo * dt, 30, w.breite - 30);
          g.y = clamp(g.y + uy * g.tempo * dt, 30, w.hoehe - 30);
        }
      }
    } else if (klasse === "schweber") {
      var wobS = Math.sin(g.laufFrame * 1.3) * 16;
      g.x = clamp(g.x + (ux * g.tempo + -uy * wobS) * dt, 30, w.breite - 30);
      g.y = clamp(g.y + (uy * g.tempo + ux * wobS) * dt, 30, w.hoehe - 30);
    } else if (klasse === "glutling") {
      if (g.zustand === "sprung") {
        bewegeKoerper(g, Math.cos(g.zielWinkel) * 300 * dt, Math.sin(g.zielWinkel) * 300 * dt);
        if (g.zustandZeit <= 0) { g.zustand = "wandern"; g.zustandZeit = 0; }
      } else if (d < 300 * (g.aggression || 1) && g.zustandZeit <= 0) {
        g.zustand = "sprung"; g.zustandZeit = 0.32; g.zielWinkel = Math.atan2(dy, dx);
        effekt(g.x, g.y - 10, "puff", 1, { farbe: "#ffb347" });
      } else {
        bewegeKoerper(g, ux * g.tempo * dt, uy * g.tempo * dt);
      }
      if (Math.random() < dt * 7) {
        S.partikel.push({ x: g.x + zufall(-8, 8), y: g.y - 16, vx: zufall(-8, 8), vy: -26, leben: 0.5, max: 0.5, farbe: "#ffb347", groesse: 2, art: "feder" });
      }
    } else if (klasse === "golem") {
      if (g.zustand === "schlag") {
        if (g.zustandZeit <= 0) {
          var gr = 96 + 26 * (g.stufeGebiet || 0);
          [S.spieler, S.partner].forEach(function (p) {
            if (p && !p.down && Math.hypot(p.x - g.x, p.y - g.y) < gr + p.r) schadeSpieler(p, g.schaden * (1.6 + 0.15 * (g.stufeGebiet || 0)), g);
          });
          S.effekte.push({ art: "ring", x: g.x, y: g.y, radius: 20, zielRadius: gr, leben: 0.45, max: 0.45, farbe: "#d0b48a" });

          S.shake = Math.max(S.shake, 6);
          angriffsBild(g);
          // Ab der Schlucht spritzen beim Aufschlag Felsbrocken heraus.
          if ((g.stufeGebiet || 0) >= 1) {
            var brocken = 4 + (g.stufeGebiet || 0) * 2;
            for (var b2 = 0; b2 < brocken; b2++) {
              var ab2 = b2 / brocken * Math.PI * 2 + Math.random() * 0.4;
              S.projektile.push({
                x: g.x, y: g.y - 12, vx: Math.cos(ab2) * 135, vy: Math.sin(ab2) * 135,
                r: 8, schaden: g.schaden * 0.55, leben: 2.2, art: "stein",
                farbe: "#b7a58a", startX: g.x, startY: g.y, quelle: g.id
              });
            }
          }
          g.zustand = "wandern";
          g.zustandZeit = 1.15 * (1 - 0.12 * (g.stufeGebiet || 0));
        }
      } else if (d < 120 && g.zustandZeit <= 0) {
        g.zustand = "schlag"; g.zustandZeit = 0.7;
        effekt(g.x, g.y - 26, "ring", 1, { farbe: "#e0c48a", radius: 12, ziel: 52 });
      } else {
        bewegeKoerper(g, ux * g.tempo * dt, uy * g.tempo * dt);
      }
    } else {
      // Klippenkrabben und Kristallkriecher laufen seitwärts versetzt,
      // generische Läufer geradeaus.
      var seite = klasse === "krabbe" ? 26 : klasse === "kriecher" ? 18 : 0;
      var wobL = seite ? Math.sin(g.laufFrame * (klasse === "krabbe" ? 2.2 : 1.9)) * seite : 0;
      bewegeKoerper(g, (ux * g.tempo + -uy * wobL) * dt, (uy * g.tempo + ux * wobL) * dt);
    }

    // Körperkontakt: Schaden und echter Abstand, damit Gegner nicht einfach
    // durch die Figur hindurchlaufen.
    var kontakt = g.r + (ziel.r || 15);
    if (d < kontakt) {
      // Bei exakt gleicher Position gibt es keine Richtung: dann wird die
      // Figur zur Seite geschoben statt den Gegner in ihr stehen zu lassen.
      var roh = Math.hypot(g.x - ziel.x, g.y - ziel.y);
      var nx3 = roh > 0.01 ? (g.x - ziel.x) / roh : 1;
      var ny3 = roh > 0.01 ? (g.y - ziel.y) / roh : 0;
      var schieb = Math.min(16, (kontakt - roh) * 0.62);
      g.x = clamp(g.x + nx3 * schieb, g.r + 20, w.breite - g.r - 20);
      g.y = clamp(g.y + ny3 * schieb, g.r + 20, w.hoehe - g.r - 20);
      if (g.hitCd <= 0 && ziel.hp != null && !ziel.invuln) {
        angriffsBild(g);
        g.hitCd = g.takt || 1.05;
        schadeSpieler(ziel, g.schaden, g);
      }
    }
    // Wer gerade zielt, bleibt stehen; Gedränge, Stoß oder Kontakt dürfen die
    // Vorwarnung nicht verschieben.
    if (g.spannen > 0) return;
    // leichte Trennung von anderen Gegnern
    for (var i = 0; i < S.gegner.length; i++) {
      var a = S.gegner[i];
      if (a === g || a.tot) continue;
      var ax = g.x - a.x, ay = g.y - a.y, ad = Math.hypot(ax, ay);
      var min = g.r + a.r;
      if (ad > 0.1 && ad < min) {
        g.x += ax / ad * (min - ad) * 0.12;
        g.y += ay / ad * (min - ad) * 0.12;
      }
    }
  }

  function schadenGegner(g, menge, kritisch, stoss) {
    if (!g || g.tot) return;
    if (g.haerte) menge *= g.haerte;
    g.hp -= menge;
    g.flash = 0.14;
    g.trefferT = g.boss ? 0.3 : 0.24;
    if (stoss) {
      var sa = Math.atan2(g.y - stoss.y, g.x - stoss.x);
      var kraft = Math.min(360, Number(stoss.kraft) || 160) * (g.boss ? 0.22 : 1);
      g.kbx = (g.kbx || 0) + Math.cos(sa) * kraft;
      g.kby = (g.kby || 0) + Math.sin(sa) * kraft;
      g.trefferWinkel = sa;
    } else {
      g.trefferWinkel = (g.richtung || 1) > 0 ? Math.PI : 0;
    }
    S.shake = Math.max(S.shake, g === S.boss ? 5 : 2.5);
    texte(g.x, g.y - (g.groesse || 34) - 10, Math.round(menge) + (kritisch ? "!" : ""), kritisch ? "#ffe29a" : "#fff2d8");
    funken(g.x, g.y - 14, g === S.boss ? GRAFIK.partikelfarbe(S.stil, "magie") : GRAFIK.partikelfarbe(S.stil, "schaden"), kritisch ? 9 : 5, "span");
    if (g === S.boss) {
      if (g.hp <= 0) {
        Klang.spiele("explosion", 90);
        bossBesiegt();
      } else {
        Klang.spiele("reborn-ruestung", 90);
      }
      return;
    }
    if (g.hp <= 0) {
      g.tot = true;
      aufloesen(g);
      g.hp = 0;
      Klang.spiele("treffer", 105);
      S.kills++;
      S.belohnung.kills = S.kills;
      meta.besteKills = Math.max(meta.besteKills, S.kills);
      gegnerBeute(g);
      funken(g.x, g.y - 16, GRAFIK.partikelfarbe(S.stil, "magie"), 12, "puff");
      S.shake = Math.max(S.shake, 4);
      if (S.schwelle > 0 && S.kills === S.schwelle && S.welt.tor) {
        toast(S.gebiet === 0 ? "Das Waldtor ist offen. Der Wächter wartet." : "Das Tor ist entriegelt. Der Wächter wartet.");
        S.effekte.push({ art: "ring", x: S.welt.tor.x, y: S.welt.tor.y, radius: 20, zielRadius: 180, leben: 0.8, max: 0.8, farbe: S.stil === "buben" ? "#ff3946" : "#ffe29a" });
        funken(S.welt.tor.x, S.welt.tor.y, "#ffe29a", 20, "feder");
      }
    } else {
      Klang.spiele(g.sprite === "golem" || g.sprite === "kristallkriecher" ? "reborn-ruestung" : "treffer", 85);
    }
  }

  function gegnerBeute(g) {
    var wert = stufeWerte();
    var glut = Math.max(3, Math.round(g.glut * wert.glut * zufall(0.85, 1.2)));
    var orbs = 2 + (Math.random() < 0.35 ? 1 : 0);
    for (var i = 0; i < orbs; i++) {
      werfeBeute(g.x + zufall(-12, 12), g.y + zufall(-8, 8), "glut", Math.max(1, Math.round(glut / orbs)), null, zufall(-80, 80), zufall(-80, 80));
    }
    var gold = Math.round(ganz(g.gold[0], g.gold[1]) * wert.gold * beuteFaktor());
    werfeBeute(g.x, g.y, "gold", Math.max(1, gold), null, zufall(-50, 50), zufall(-50, 50));
    if (Math.random() < 0.115 * beuteFaktor() * stufeWerte().heilung) {
      werfeBeute(g.x + zufall(-8, 8), g.y + zufall(-8, 8), "heilung", 0.3, null, zufall(-30, 30), zufall(-30, 30));
    }
    if (Math.random() < 0.045 * beuteFaktor()) {
      werfeBeute(g.x + zufall(-8, 8), g.y, "waffe", 0, Math.min(2, Math.max(1, Math.ceil(Math.random() * 2))), zufall(-20, 20), zufall(-20, 20));
    } else if (Math.random() < 0.05 * beuteFaktor()) {
      werfeBeute(g.x + zufall(-8, 8), g.y, "ruestung", 0, Math.min(2, Math.max(1, Math.ceil(Math.random() * 2))), zufall(-20, 20), zufall(-20, 20));
    }
  }

  /* ------------------------------------------------------------------ Boss */
  function neuerBoss(gebiet) {
    var geb = GEBIETE[gebiet == null ? (S.gebiet || 0) : gebiet] || GEBIETE[0];
    var art = geb.boss;
    var st = staerkeWerte(gebiet == null ? (S.gebiet || 0) : gebiet);
    var hp = art.hp * stufeWerte().hp * (1 + (st.hp - 1) * 0.6);
    return {
      id: "boss-" + art.art, boss: true, art: art.art, name: art.name, typ: "boss", sprite: (TYPEN[art.art] && TYPEN[art.art].sprite) || art.art,
      x: geb.arena.x, y: geb.arena.y - 34, r: art.r, groesse: art.groesse,
      hp: hp, maxHp: hp, tempo: art.tempo,
      schaden: art.schaden * st.bossDmg, bossTakt: st.bossTakt,
      aktiv: false, tot: false, flash: 0, laufFrame: 0, attackCd: 2.4,
      zustand: "schlaf", zustandZeit: 0, richtung: -1, anger: 0,
      flaeche: null, summonCd: 9, phase2: false
    };
  }

  /* Form und Reichweite je Wächter. Die alten drei behalten ihre Werte. */
  function bossForm(art) {
    if (art === "sturmriese") return { radius: 188, naehe: 350, ring: 12, windup: 1.0 };
    if (art === "tempelwaechter") return { radius: 168, naehe: 320, ring: 9, windup: 0.9 };
    if (art === "kristallhueter") return { radius: 158, naehe: 305, ring: 9, windup: 0.88 };
    if (art === "koloss") return { radius: 176, naehe: 330, ring: 10, windup: 0.96 };
    if (art === "koenig") return { radius: 152, naehe: 285, ring: 8, windup: 0.82 };
    return { radius: 132, naehe: 285, ring: 8, windup: 0.96 };
  }

  function bossAktualisieren(dt) {
    var b = S.boss;
    if (!b || b.tot) return;
    b.flash = Math.max(0, b.flash - dt);
    b.trefferT = Math.max(0, (b.trefferT || 0) - dt);
    b.laufFrame += dt * 3;
    if (!b.aktiv) {
      if (S.spieler && S.spieler.x > b.x - 250 && S.kills >= S.schwelle) {
        b.aktiv = true;
        b.zustand = "ruhig";
        toast((b.name || "Der Wächter") + " erwacht!");
        S.shake = 10;
        funken(b.x, b.y - 60, S.stil === "buben" ? "#ff3946" : "#ffe29a", 28, "puff");
      }
      return;
    }
    var ziele = [S.spieler, S.partner].filter(function (p) { return p && !p.down; });
    if (!ziele.length) return;
    var ziel = ziele.reduce(function (a, p) {
      return Math.hypot(p.x - b.x, p.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? p : a;
    });
    var dx = ziel.x - b.x, dy = ziel.y - b.y;
    var d = Math.hypot(dx, dy) || 1;
    b.richtung = dx < 0 ? -1 : 1;
    b.attackCd = Math.max(0, b.attackCd - dt);
    b.summonCd = Math.max(0, b.summonCd - dt);
    if (b.zustand === "windup") {
      b.zustandZeit -= dt;

      if (b.zustandZeit <= 0) {
        angriffsBild(b);
        var fx = b.flaeche ? b.flaeche.x : b.x;
        var fy = b.flaeche ? b.flaeche.y : b.y;
        var radius = bossForm(b.art).radius;
        [S.spieler, S.partner].forEach(function (p) {
          if (p && !p.down && Math.hypot(p.x - fx, p.y - fy) < radius + p.r) schadeSpieler(p, b.schaden * 1.7, b);
        });
        S.effekte.push({ art: "ring", x: fx, y: fy, radius: 20, zielRadius: radius, leben: 0.5, max: 0.5, farbe: S.stil === "buben" ? "#ff3946" : "#d6a25e" });
        if (b.art === "kristallhueter") {
          // Der Wächter zerspringt in Splitter und schleudert sie nach außen.
          for (var sp = 0; sp < 8; sp++) {
            var spa = sp / 8 * Math.PI * 2 + b.laufFrame * 0.2;
            S.projektile.push({
              x: fx, y: fy - 20, vx: Math.cos(spa) * 148, vy: Math.sin(spa) * 148,
              r: 8, schaden: b.schaden * 0.5, leben: 2.6, art: "splitter",
              farbe: S.stil === "buben" ? "#8cd8ff" : S.stil === "maedchen" ? "#e5b8ff" : "#a8e0ff",
              startX: fx, startY: fy, quelle: b.id
            });
          }
        }
        funken(fx, fy - 10, S.stil === "buben" ? "#ff3946" : "#d6a25e", 24, "puff");
        S.shake = 12;
        S.flaechen = [];
        b.flaeche = null;
        b.zustand = "ruhig";
        b.attackCd = 2.3;
      }
      return;
    }
    // Bewegung
    if (d > 150) {
      var tempo = b.tempo * (b.hp < b.maxHp * 0.5 ? 1.35 : 1);
      b.x += dx / d * tempo * dt;
      b.y += dy / d * tempo * dt;
    }
    if (b.attackCd <= 0) {
      var bossSichtbar = imBildschirm(b.x, b.y, 40) && imBildschirm(ziel.x, ziel.y - 20, 10) &&
        sichtFrei(S.welt, b.x, b.y, ziel.x, ziel.y);
      if (!bossSichtbar) {
        b.attackCd = 0.25;
      } else {
        b.attackCd = zufall(2.2, 3.2) * (b.bossTakt || 1);
        if (d < bossForm(b.art).naehe) {
          b.zustand = "windup";
          b.zustandZeit = bossForm(b.art).windup;
          var fRadius = bossForm(b.art).radius;
          var f = { x: ziel.x, y: ziel.y, radius: fRadius, leben: b.zustandZeit };
          b.flaeche = f;
          S.flaechen.push(f);
          S.shake = 4;
        } else {
          angriffsBild(b);
          // Wurzelring: nur in der Nähe und auf dem Bildschirm.
          var anzahl = bossForm(b.art).ring + (b.hp < b.maxHp * 0.55 ? 4 : 0);
          for (var i = 0; i < anzahl; i++) {
            var a = i / anzahl * Math.PI * 2 + b.laufFrame * 0.1;
            S.projektile.push({
              x: b.x, y: b.y - 20, vx: Math.cos(a) * 118, vy: Math.sin(a) * 118,
              r: 10, schaden: b.schaden * 0.62, leben: 4, art: "wurzel",
              farbe: S.stil === "buben" ? "#e0242f" : S.stil === "maedchen" ? "#d3699b" : "#c48b52",
              startX: b.x, startY: b.y, quelle: b.id
            });
          }
          S.shake = 5;
        }
      }
    }
    if ((b.art === "koenig" || b.art === "tempelwaechter" || b.art === "sturmriese") && b.summonCd <= 0 &&
      b.hp < b.maxHp * 0.72 && S.gegner.filter(function (g) { return !g.tot; }).length < 9) {
      b.summonCd = 12;
      var ruf = b.art === "tempelwaechter" ? "wassergeist" : b.art === "sturmriese" ? "sturmflatter" : "flatter";
      for (var k = 0; k < 2; k++) {
        var p = freierPunkt(S.welt, b.x + zufall(-140, 140), b.y + zufall(-90, 90), 22);
        var ng = neuerGegner(k || b.art === "tempelwaechter" ? ruf : "geist", p.x, p.y, { heimX: p.x, heimY: p.y });
        S.gegner.push(ng);
        funken(p.x, p.y - 20, "#b678c8", 8, "puff");
      }
      toast(b.name + " ruft Verstärkung.");
    }
    // Kontakt
    [S.spieler, S.partner].forEach(function (p) {
      if (p && !p.down && Math.hypot(p.x - b.x, p.y - b.y) < b.r + p.r) {
        schadeSpieler(p, b.schaden, b);
      }
    });
  }

  function bossBesiegt() {
    var b = S.boss;
    if (!b || b.tot) return;
    b.tot = true;
    S.flaechen = [];
    b.flaeche = null;
    aufloesen(b);
    b.hp = 0;
    Klang.spiele("level", 150);
    var letzter = S.gebiet >= GEBIETE.length - 1;
    S.shake = 18;
    funken(b.x, b.y - 70, "#ffe29a", 46, "puff");
    funken(b.x, b.y - 40, S.stil === "buben" ? "#ff3946" : "#ffb4cf", 30, "feder");
    for (var i = 0; i < 10; i++) {
      werfeBeute(b.x + zufall(-70, 70), b.y + zufall(-50, 50), "gold", ganz(3, 8), null, zufall(-150, 150), zufall(-150, 150));
    }
    var bonusGold = Math.round((48 + S.gebiet * 24) * stufeWerte().gold);
    var bonusGlut = Math.round((60 + S.gebiet * 40) * stufeWerte().glut);
    meta.gold += bonusGold;
    meta.glut += bonusGlut;
    meta.erfahrung += bonusGlut;
    S.belohnung.gold += bonusGold;
    S.belohnung.glut += bonusGlut;
    texte(b.x, b.y - 140, "+" + bonusGlut + " Glut", "#ffe29a");
    meta.bestesGebiet = Math.max(meta.bestesGebiet, S.gebiet);
    pruefeStufe(null);
    sichern();
    if (letzter) {
      S.siegTimer = 1.9;
      toast((b.name || "Der Wächter") + " ist gefallen!");
    } else {
      S.welt.torOffen = true;
      if (S.welt.tor) S.welt.tor.offen = true;
      toast(GEBIETE[S.gebiet].torText);
      var t = S.welt.tor;
      S.effekte.push({ art: "ring", x: t.x, y: t.y, radius: 24, zielRadius: 220, leben: 1.1, max: 1.1, farbe: "#ffe29a" });
      funken(t.x, t.y - 40, "#ffe29a", 26, "feder");
    }
    pruefeStufe(null);
  }

  /* Das Tor führt in das nächste Gebiet: neue Welt, neue Gegner, ein neuer
     Wächter. Leben wird teilweise aufgefüllt, der Fortschritt bleibt. */
  function naechstesGebiet() {
    if (!S.laeuft || !S.welt || !S.welt.torOffen) return false;
    if (S.gebiet >= GEBIETE.length - 1) return false;
    var p = S.spieler;
    if (!p || Math.hypot(p.x - S.welt.tor.x, p.y - S.welt.tor.y) > 68) return false;
    S.gebiet++;
    Klang.spiele("tor", 150);
    S.schwelle = GEBIETE[S.gebiet].schwelle;
    var seed = (S.welt.seed ^ (0x51ed * (S.gebiet + 1))) >>> 0;
    S.welt = baueWelt(seed, S.gebiet);
    S.boss = neuerBoss(S.gebiet);
    S.gegner = [];
    S.loot = [];
    S.projektile = [];
    S.effekte = [];
    S.flaechen = [];
    S.partikel = [];
    S.texte = [];
    S.kills = 0;
    S.geheim = 0;
    stoppeDirekt();
    p.x = S.welt.lager.x + 70;
    p.y = S.welt.lager.y + 110;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35);
    p.invuln = Math.max(p.invuln, 1.4);
    if (S.partner) {
      S.partner.x = p.x + 64;
      S.partner.y = p.y;
      S.partner.hp = Math.min(S.partner.maxHp, S.partner.hp + S.partner.maxHp * 0.3);
      S.partner.invuln = Math.max(S.partner.invuln, 1.4);
    }
    spawneGegner();
    baueGefaehrten();
    S.kamera = neueKameraZiel(p);
    S.abschnittIdx = -1;
    S.torUebergang = 1.6;
    meta.bestesGebiet = Math.max(meta.bestesGebiet, S.gebiet);
    pruefeStufe(null);
    sichern();
    toast("Neues Gebiet: " + S.welt.name + ". " + GEBIETE[S.gebiet].ziel + ".", 3600);
    return true;
  }

  /* ------------------------------------------------------------ Schaden/Tod */
  function schadeSpieler(p, menge, quelle) {
    if (!p || p.down || p.invuln > 0) return;
    var ruestung = RUESTUNG[p.ruestung] || RUESTUNG[0];
    var schutz = clamp(ruestung.schutz + clamp(Math.floor(Number(p.ruestungStufe) || 0), 0, ruestung.max || 3) * ruestung.verbesserung, 0, 0.75);
    var wert = Math.max(1, menge * stufeWerte().dmg * abwehrFaktor(p) * (1 - schutz) * (p.buff > 0 ? (p.buffSchutz == null ? 0.86 : p.buffSchutz) : 1));
    p.hp -= wert;
    p.invuln = 0.62;
    p.flash = 0.2;
    p.trefferT = 0.24;
    p.trefferWinkel = quelle && isFinite(quelle.x) && isFinite(quelle.y)
      ? Math.atan2(p.y - quelle.y, p.x - quelle.x)
      : p.schauWinkel + Math.PI;
    S.rot = 1;
    S.shake = Math.max(S.shake, 5);
    texte(p.x, p.y - 62, "−" + Math.ceil(wert), "#ffb0a6");
    funken(p.x, p.y - 24, S.stil === "buben" ? "#ff3946" : "#ffb2a3", 7, "span");
    if (p.hp > 0) Klang.spiele("schaden", 70);
    if (p.hp <= 0) {
      p.hp = 0;
      // Im Solo-Spiel führt der Tod direkt zur Wiedergeburt im Lager. Gold,
      // Ausrüstung, Talente, Schmiedekünste und Begleiter bleiben vollständig.
      if (!S.online.aktiv) {
        wiedergeburtImLager();
        return;
      }
      var hatPartner = S.online.aktiv && S.partner && !S.partner.down;
      if (hatPartner) {
        p.down = true;
        p.revive = 0;
        toast(p === S.spieler ? "Du bist am Boden – dein Mitspieler kann dich wiederbeleben." : p.name + " ist am Boden.");
      } else {
        beenden("verloren");
      }
    }
  }

  function wiederbelebenPruefen(dt) {
    if (!S.online.aktiv || !S.partner || !S.spieler) return;
    var a = S.spieler, b = S.partner;
    if (a.down && !b.down) {
      a.revive = Math.hypot(a.x - b.x, a.y - b.y) < 74 ? a.revive + dt : Math.max(0, a.revive - dt * 0.6);
      if (a.revive >= 1.7) {
        a.down = false; a.hp = a.maxHp * 0.58; a.revive = 0; a.invuln = 2;
        funken(a.x, a.y - 20, "#ffe29a", 20, "feder");
        toast("Wiederbelebt! Weiter geht es.");
      }
    }
    if (b.down && !a.down) {
      b.revive = Math.hypot(a.x - b.x, a.y - b.y) < 74 ? b.revive + dt : Math.max(0, b.revive - dt * 0.6);
      if (b.revive >= 1.7) {
        b.down = false; b.hp = b.maxHp * 0.58; b.revive = 0; b.invuln = 2;
        funken(b.x, b.y - 20, "#ffe29a", 20, "feder");
        toast(b.name + " ist wieder da!");
      }
    }
    if (a.down && b.down) beenden("verloren");
  }

  /* --------------------------------------------------------------- Beute */
  function werfeBeute(x, y, art, wert, stufe, vx, vy) {
    S.loot.push({
      id: neueId(), x: x, y: y, vx: vx == null ? zufall(-60, 60) : vx,
      vy: vy == null ? zufall(-60, 60) : vy, art: art, wert: wert || 0,
      stufe: stufe || 0, leben: art === "glut" ? 26 : 34, max: 34,
      bob: Math.random() * Math.PI * 2, angezogen: false
    });
  }

  function beuteAktualisieren(dt) {
    var spieler = [S.spieler, S.partner].filter(function (p) { return p && !p.down; });
    for (var i = S.loot.length - 1; i >= 0; i--) {
      var l = S.loot[i];
      l.leben -= dt;
      l.bob += dt * 3;
      if (l.leben <= 0) { S.loot.splice(i, 1); continue; }
      var ziel = null, zd = Infinity;
      spieler.forEach(function (p) {
        var d = Math.hypot(p.x - l.x, p.y - l.y);
        if (d < zd) { zd = d; ziel = p; }
      });
      l.vx *= 0.92; l.vy *= 0.92;
      if (ziel) {
        if (zd < 165 && l.leben > 0.3) l.angezogen = true;
        if (l.angezogen) {
          var a = Math.atan2(ziel.y - l.y, ziel.x - l.x);
          var tempo = l.art === "glut" || l.art === "gold" ? 450 : 290;
          l.x += Math.cos(a) * tempo * dt;
          l.y += Math.sin(a) * tempo * dt;
        } else {
          l.x += l.vx * dt; l.y += l.vy * dt;
        }
        if (zd < 25 + ziel.r) {
          if (l.art === "glut" || l.art === "gold" || l.art === "heilung" || l.art === "waffe" || l.art === "ruestung") {
            beuteNehmen(l, ziel);
            S.loot.splice(i, 1);
            continue;
          }
        }
      } else {
        l.x += l.vx * dt; l.y += l.vy * dt;
      }
      l.x = clamp(l.x, 30, S.welt.breite - 30);
      l.y = clamp(l.y, 30, S.welt.hoehe - 30);
    }
  }

  function beuteNehmen(l, p) {
    if (l.art === "glut") {
      Klang.spiele("sammeln", 70);
      var alt = stufeVonGlut(meta.erfahrung);
      var menge = Math.max(1, Math.round(l.wert));
      meta.glut += menge;
      meta.erfahrung += menge;
      S.belohnung.glut += menge;
      texte(p.x, p.y - 66, "+" + menge + " Glut", "#ffe29a");
      funken(p.x, p.y - 24, "#ffe29a", 4, "feder");
      pruefeStufe(alt);
      sichern();
    } else if (l.art === "gold") {
      Klang.spiele("muenze", 90);
      var betrag = Math.max(1, Math.round(l.wert * (1 + gegenstandRang(p, "gluecksring") * 0.06)));
      meta.gold += betrag;
      S.belohnung.gold += betrag;
      texte(p.x, p.y - 58, "+" + betrag + " Gold", "#f4d478");
      funken(p.x, p.y - 22, "#f4d478", 4, "span");
      sichern();
    } else if (l.art === "heilung") {
      Klang.spiele("power", 120);
      var heil = Math.round(p.maxHp * 0.3 * stufeWerte().heilung * heilungsFaktor(p));
      p.hp = Math.min(p.maxHp, p.hp + heil);
      texte(p.x, p.y - 60, "+" + heil + " Leben", "#a9e59b");
      funken(p.x, p.y - 22, "#a9e59b", 10, "feder");
    } else if (l.art === "waffe" || l.art === "ruestung") {
      beuteAusr(l, p);
    }
  }

  // Funde können die nächste Form freischalten, aber keine Stufe überspringen.
  function beuteAusr(l, p) {
    var art = l.art;
    const st=art==="waffe"?"waffenStufe":"ruestungStufe";
    const rang=p[art]*3+(p[st]||0)+1;
    const ziel=1+3*clamp(Math.floor(Number(l.stufe)||0),0,pfade[art].formen.length-1);
    if(rang>=ziel) {
      if(p===S.spieler && (!S.online.aktiv || S.online.rolle==="host")) {
        const gold=3+2*(l.stufe||0);
        meta.gold+=gold; S.belohnung.gold+=gold;
        texte(p.x,p.y-40,"+"+gold+" Gold","#ffe29a");
        sichern();
      }
      return;
    }
    if(p===S.spieler && (!S.online.aktiv || S.online.rolle==="host")) {
      setzeRang(meta.ausruestung,art,rang+1);
      sichern();
    }
    p[art]=Math.floor(rang/3);
    p[st]=rang%3;
    Klang.spiele("power",120);
    toast(pfade[art].formen[p[art]].name+" · Stufe "+(rang+1));
    funken(p.x,p.y-26,"#bce7ff",12,"feder");
  }

  function truhenAktualisieren() {
    if (!S.welt || !S.spieler) return;
    var spieler = [S.spieler, S.partner].filter(function (p) { return p && !p.down; });
    S.welt.chests.forEach(function (c) {
      if (c.offen) return;
      for (var i = 0; i < spieler.length; i++) {
        if (Math.hypot(spieler[i].x - c.x, spieler[i].y - c.y) < 47) {
          c.offen = true;
          Klang.spiele("ereignis", 120);
          if (c.geheim) {
            S.geheim++;
            meta.geheimnisse++;
            meta.glut += 25;
            meta.erfahrung += 25;
            S.belohnung.glut += 25;
            sichern();
            toast("Geheimnis gefunden: +25 Glut und seltene Beute.");
            werfeBeute(c.x, c.y, "waffe", 0, 2, 0, -110);
            werfeBeute(c.x, c.y, "ruestung", 0, 2, 24, -100);
          } else {
            toast("Truhe geöffnet – Beute für den Aufstieg.");
          }
          var stuecke = c.geheim ? 8 : 4;
          for (var k = 0; k < stuecke; k++) {
            werfeBeute(c.x + zufall(-18, 18), c.y - 4, "gold", Math.max(1, Math.round(ganz(3, 7) * beuteFaktor())), null, zufall(-120, 120), zufall(-120, -30));
          }
          if (c.geheim || Math.random() < 0.75) werfeBeute(c.x, c.y, "heilung", 0.3, null, 0, -80);
          if (Math.random() < (c.geheim ? 0.9 : 0.55)) {
            var art = Math.random() < 0.5 ? "waffe" : "ruestung";
            werfeBeute(c.x, c.y, art, 0, Math.random() < 0.5 ? 1 : 2, 0, -100);
          }
          funken(c.x, c.y - 14, "#ffe29a", 16, "puff");
          break;
        }
      }
    });
  }

  /* ------------------------------------------------------------ Begleiter */
  function baueGefaehrten(behalten) {
    const bisher=behalten ? S.gefaehrten : [];
    S.gefaehrten = [];
    [S.spieler, S.partner].forEach(function (p) {
      if (!p || !p.begleiter) return;
      var art = GEFAHRTEN.find(function (g) { return g.id === p.begleiter; });
      if (!art) return;
      const alt=bisher.find(g=>g.id===art.id && g.gast===istGastfigur(p));
      GRAFIK.ladeBegleiter(p.begleiterStil||S.stil);
      if(alt) {
        alt.besitzer=p;
        if(p.begleiterPose) alt.zauber=p.begleiterPose[3]/100;
        S.gefaehrten.push(alt);
        return;
      }
      S.gefaehrten.push({
        gast:istGastfigur(p),lauf:0,blick:Math.PI/2,zauber:0,
        id: art.id, sprite: art.sprite, besitzer: p, name: art.name,
        x: p.x - 32, y: p.y - 42, cd: art.id === "buffer" ? 9 : art.id === "heiler" ? 7 : 8,
        bob: Math.random() * 6, taunt: 0
      });
    });
  }

  function gefaehrtenAktualisieren(dt) {
    S.gefaehrten.forEach(function (g) {
      var p = g.besitzer;
      if (!p) return;
      g.bob += dt * 3;
      var zx = p.x - p.richtung * 37 + Math.sin(g.bob) * 5;
      var zy = p.y - 48 + Math.sin(g.bob * 0.8) * 3;
      const vorherX=g.x,vorherY=g.y;
      g.x = lerp(g.x, zx, Math.min(1, dt * 7));
      g.y = lerp(g.y, zy, Math.min(1, dt * 7));
      folgeAnimation(g,g.x-vorherX,g.y-vorherY,dt);
      if (p.down) return;
      g.cd -= dt;
      if (g.cd > 0) return;
      if (g.id === "buffer") {
        var bRang = begleiterRang(p, "buffer");
        g.cd = 9 - bRang * 0.5;
        g.zauber=.55;
        p.buff = 8 + bRang * 0.5;
        p.buffStark = 1.24 + bRang * 0.05;
        p.buffSchutz = 0.86 - bRang * 0.03;
        effekt(p.x, p.y - 18, "ring", 1, { farbe: "#ffe29a", radius: 18, ziel: 74 });
        texte(p.x, p.y - 70, "Buffer stärkt!", "#ffe29a");
      } else if (g.id === "heiler") {
        if (p.hp < p.maxHp * 0.94) {
          var hRang = begleiterRang(p, "heiler");
          g.zauber=.55;
          g.cd = 7 - hRang * 0.4;
          var heil = Math.round(p.maxHp * (0.13 + hRang * 0.025) * heilungsFaktor(p));
          p.hp = Math.min(p.maxHp, p.hp + heil);
          texte(p.x, p.y - 64, "+" + heil, "#a9e59b");
          funken(p.x, p.y - 24, "#a9e59b", 10, "feder");
        } else {
          g.cd = 3;
        }
      } else if (g.id === "schuetzer") {
        var sRang = begleiterRang(p, "schuetzer");
        g.cd = 8 - sRang * 0.5;
        var sRadius = 330 + sRang * 20;
        var sTaunt = 3.6 + sRang * 0.5;
        var betroffen = 0;
        S.gegner.forEach(function (e) {
          if (!e.tot && Math.hypot(e.x - p.x, e.y - p.y) < sRadius) {
            e.taunt = sTaunt;
            betroffen++;
          }
        });
        if (betroffen) {
          g.zauber=.55;
          effekt(g.x, g.y - 10, "ring", 1, { farbe: "#b9dcff", radius: 10, ziel: 180 });
          texte(p.x, p.y - 66, "Beschützer zieht sie an", "#b9dcff");
        }
      }
    });
  }

  /* ----------------------------------------------------------- Projektile */
  function projektileAktualisieren(dt) {
    for (var i = S.projektile.length - 1; i >= 0; i--) {
      var p = S.projektile[i];
      p.leben -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.leben <= 0) { S.projektile.splice(i, 1); continue; }
      var ziele = [S.spieler, S.partner].filter(function (x) { return x && !x.down; });
      for (var k = 0; k < ziele.length; k++) {
        if (Math.hypot(ziele[k].x - p.x, ziele[k].y - 24 - p.y) < p.r + ziele[k].r) {
          schadeSpieler(ziele[k], p.schaden, p);
          funken(p.x, p.y, p.farbe || "#ffe29a", 6, "span");
          S.projektile.splice(i, 1);
          break;
        }
      }
      if (p.y < 20 || p.y > S.welt.hoehe - 20) { S.projektile.splice(i, 1); continue; }
      if (!positionFreiIn(S.welt, p.x, p.y, 2)) {
        funken(p.x, p.y, p.farbe || "#ffe29a", 4, "puff");
        S.projektile.splice(i, 1);
      }
    }
  }

  /* --------------------------------------------------------------- Effekte */
  function funken(x, y, farbe, anzahl, art) {
    for (var i = 0; i < anzahl; i++) {
      var a = Math.random() * Math.PI * 2;
      var v = zufall(24, art === "puff" ? 100 : 170);
      S.partikel.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (art === "puff" ? 40 : 15),
        leben: zufall(0.35, 0.8), max: 0.8, farbe: farbe, groesse: zufall(2, 5), art: art || "span"
      });
    }
    var maxPartikel = qualitaet >= 2 ? 460 : qualitaet === 1 ? 240 : 120;
    if (S.partikel.length > maxPartikel) S.partikel.splice(0, S.partikel.length - maxPartikel);
  }

  function effekt(x, y, art, n, opt) {
    var o = opt || {};
    if (art === "ring") {
      S.effekte.push({
        art: "ring", x: x, y: y, radius: o.radius || 10, zielRadius: o.ziel || 80,
        leben: 0.5, max: 0.5, farbe: o.farbe || "#ffe29a"
      });
      return;
    }
    for (var i = 0; i < (n || 1); i++) funken(x, y, o.farbe || "#ffe29a", 5, "puff");
  }

  function texte(x, y, text, farbe) {
    S.texte.push({ x: x, y: y, text: text, farbe: farbe || "#fff3d6", leben: 0.8, max: 0.8 });
    if (S.texte.length > 40) S.texte.shift();
  }

  function effekteAktualisieren(dt) {
    for (var i = S.partikel.length - 1; i >= 0; i--) {
      var p = S.partikel[i];
      p.leben -= dt;
      if (p.leben <= 0) { S.partikel.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.art === "feder" ? -12 : 190) * dt;
      p.vx *= 0.98;
    }
    for (var k = S.effekte.length - 1; k >= 0; k--) {
      var e = S.effekte[k];
      e.leben -= dt;
      if (e.leben <= 0) S.effekte.splice(k, 1);
    }
    for (var t = S.texte.length - 1; t >= 0; t--) {
      var x = S.texte[t];
      x.leben -= dt;
      x.y -= 24 * dt;
      if (x.leben <= 0) S.texte.splice(t, 1);
    }
    for (var f = S.flaechen.length - 1; f >= 0; f--) {
      if(S.boss && S.boss.flaeche===S.flaechen[f] && !S.boss.tot) {
        S.flaechen[f].leben=S.boss.zustandZeit;
        continue;
      }
      S.flaechen[f].leben -= dt;
      if (S.flaechen[f].leben <= 0) S.flaechen.splice(f, 1);
    }
    S.shake = Math.max(0, S.shake - dt * 26);
    S.rot = Math.max(0, S.rot - dt * 2.4);
  }

  /* --------------------------------------------------------------- Mission */
  function abschnittIndex(w, x, y) {
    if (!w || !w.abschnitte || !w.abschnitte.length) return -1;
    if (Math.hypot(x - w.lager.x, y - w.lager.y) < 330) return -1;
    var t = wegFortschritt(w.wegPunkte, x, y);
    var idx = 0;
    for (var i = 0; i < w.abschnitte.length; i++) if (t >= w.abschnitte[i].t0 - 0.0001) idx = i;
    return idx;
  }

  function zoneVon(x, y) {
    if (!S.welt) return "Lager";
    var p = S.spieler;
    var px = x == null ? (p ? p.x : 0) : x;
    var py = y == null ? (p ? p.y : 0) : y;
    if (Math.hypot(px - S.welt.lager.x, py - S.welt.lager.y) < 330) return "Lager · " + S.welt.name;
    if (S.welt.abschnitte && S.welt.abschnitte.length) {
      var idx = abschnittIndex(S.welt, px, py);
      if (idx >= 0) return S.welt.name + " · " + S.welt.abschnitte[idx].name;
    }
    return S.welt.name;
  }

  function pruefeAbschnitt() {
    if (!S.welt || !S.welt.abschnitte || !S.welt.abschnitte.length || !S.spieler) return;
    var idx = abschnittIndex(S.welt, S.spieler.x, S.spieler.y);
    if (idx !== S.abschnittIdx) {
      var alt = S.abschnittIdx;
      S.abschnittIdx = idx;
      if (alt >= 0 && idx >= 0 && idx !== alt) toast(S.welt.abschnitte[idx].name);
    }
  }

  function zielText() {
    if (!S.welt) return "";
    var geb = GEBIETE[S.gebiet] || GEBIETE[0];
    if (S.boss && S.boss.tot) {
      return S.gebiet >= GEBIETE.length - 1 ? "Alle Gebiete sind bezwungen" : "Das Tor ist offen – nach Osten";
    }
    if (S.boss && S.boss.aktiv) return "Besiege " + S.boss.name;
    if (S.schwelle > 0 && S.kills < S.schwelle) {
      return "Noch " + (S.schwelle - S.kills) + " Gegner bis zum " + (S.gebiet === 0 ? "Waldtor" : "Tor");
    }
    return geb.ziel;
  }

  function pruefeStufe(alt) {
    var neu = stufeVonGlut(meta.erfahrung);
    // Erreichte Freischaltungen werden dauerhaft vermerkt und bleiben auch
    // dann erhalten, wenn sich die Anzeige oder ein alter Stand ändert.
    GEFAHRTEN.forEach(function (x) {
      if (neu >= x.stufe) meta.begleiterFrei[x.id] = true;
    });
    if (alt != null && neu > alt) {
      Klang.spiele("level", 180);
      toast("Gecko-Stufe " + neu + " erreicht!");
      var g = GEFAHRTEN.find(function (x) { return x.stufe === neu; });
      if (g) {
        meta.begleiterFrei[g.id] = true;
        toast("Begleiter freigeschaltet: " + g.name + " – im Lager auswählen.");
        funken(S.spieler.x, S.spieler.y - 30, "#ffe29a", 24, "feder");
      }
    }
    return neu;
  }

  function beginneLauf(online, optionen) {
    zuruecksetzen();
    var onlineDaten = online && typeof online === "object" ? online : null;
    S.online = {
      aktiv: Boolean(onlineDaten && (onlineDaten.rolle === "host" || onlineDaten.rolle === "guest")),
      rolle: onlineDaten ? String(onlineDaten.rolle || "") : "",
      partnerName: onlineDaten ? String(onlineDaten.partnerName || "") : "",
      partnerBegleiter: onlineDaten ? String(onlineDaten.partnerBegleiter || "") : "",
      partnerSkills: onlineDaten && onlineDaten.partnerSkills && typeof onlineDaten.partnerSkills === "object" ? onlineDaten.partnerSkills : null,
      seed: onlineDaten && Number(onlineDaten.seed) ? Number(onlineDaten.seed) >>> 0 : (Date.now() >>> 0),
      remote: { x: 0, y: 0 },
      ausgang: { angriff: false, spezial: false, ausweichen: false },
      ergebnisAngewendet: false,
      empfang: 0
    };
    if (S.online.aktiv && !S.online.partnerName) S.online.partnerName = "Mitspieler";
    const gebietStart = 0;
    S.gebiet = gebietStart;
    S.schwelle = GEBIETE[gebietStart].schwelle;
    var seed = S.online.seed || (Date.now() >>> 0);
    // Jeder Lauf hat eine neue Welt; das alte, weltgroße Hintergrundbild würde
    // sonst im Cache bleiben (mehrere Megabyte je Lauf).
    if (GRAFIK.hintergrundLeeren) GRAFIK.hintergrundLeeren();
    S.welt = baueWelt(seed, gebietStart);
    // Im Koop muss die eigene Figur dort stehen, wo der Host die Gastfigur
    // sieht (600). Startete der Gast bei 475, lagen beide Stände von Anfang
    // an 125 px auseinander und liefen nie sauber zusammen.
    var startX = (S.online.aktiv && S.online.rolle === "guest") ? 600 : 475;
    var startY = 900;
    var startBegleiter = meta.begleiter && gefaehrteFrei(meta.begleiter) ? meta.begleiter : "";
    // Der Host und das Solospiel nutzen die eigene dauerhafte Ausrüstung.
    // Der Gast bekommt seine Werte vom Host; lokal bleibt er bei der Basis.
    var eigeneAusr = (!S.online.aktiv || S.online.rolle === "host") ? eigeneAusrueestung() : null;
    S.spieler = neuerSpieler(startX, startY, "Gecko", startBegleiter, meta.skills, eigeneAusr);
    S.spieler.begleiterStil=S.online.aktiv?begleiterStil():S.stil;
    S.spieler.schauWinkel = 0;
    S.partner = null;
    if (S.online.aktiv) {
      // Jeder bringt seine Werte und seinen Begleiter mit; der Gast bekommt
      // die Werte des Hosts für die Anzeige, sobald der erste Stand ankommt.
      var partnerSkills = S.online.partnerSkills || standardMeta().skills;
      var partnerBegleiter = S.online.partnerBegleiter;
      if (!GEFAHRTEN.some(function (g) { return g.id === partnerBegleiter; })) partnerBegleiter = "";
      var partnerX = startX === 600 ? 475 : 600;
      var partnerY = 900;
      S.partner = neuerSpieler(partnerX, partnerY, S.online.partnerName, partnerBegleiter, partnerSkills);
    }
    S.boss = neuerBoss(gebietStart);
    S.bossAktiv = false;
    S.kills = 0;
    S.hitstop = 0;
    S.lade = 0;
    S.ladeAktiv = false;
    S.geheim = 0;
    S.torUebergang = 0;
    S.siegTimer = 0;
    S.belohnung = { glut: 0, gold: 0, kills: 0 };
    S.ergebnis = null;
    S.endeGesendet = false;
    S.tick = 0;
    S.zeit = 0;
    S.laeuft = true;
    S.pausiert = false;
    S.phase = "spiel";
    setzeEinstellungenOffen(false);
    S.mausAktiv = false;
    S.shake = 0;
    S.rot = 0;
    S.tasten = {};
    S.stick = { aktiv: false, x: 0, y: 0, id: null };
    S.lokalRichtung = { x: 0, y: 0 };
    stoppeDirekt();
    if (!S.online.aktiv || S.online.rolle === "host") spawneGegner();
    baueGefaehrten();
    S.abschnittIdx = abschnittIndex(S.welt, S.spieler.x, S.spieler.y);
    S.kamera = neueKameraZiel(S.spieler);
    dom.start.hidden = true;
    dom.hud.hidden = false;
    dom.pauseBlatt.hidden = true;
    dom.lagerBlatt.hidden = true;
    dom.ergebnisBlatt.hidden = true;
    dom.wartenBlatt.hidden = !(S.online.aktiv && S.online.rolle === "guest");
    dom.lagerKnopfOben.hidden = true;
    dom.pauseKnopf.hidden = false;
    dom.touch.hidden = !("ontouchstart" in window || navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches);
    aktualisiereTouchDarstellung();
    if (dom.touchHinweis) {
      dom.touchHinweis.hidden = effektiverTouchModus() !== "direkt";
      clearTimeout(touchHinweisTimer);
      touchHinweisTimer = setTimeout(function () { if (dom.touchHinweis) dom.touchHinweis.hidden = true; }, 9000);
    }
    if (canvas && canvas.focus) {
      try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
    }
    aktualisiereHud(true);
    if (S.online.aktiv && S.online.rolle === "guest") {
      dom.wartenText.textContent = "Verbinde mit " + S.online.partnerName + " …";
    }
    if (optionen && optionen.wiedergeburt) {
      S.wiedergeburt = true;
      S.effekte.push({ art: "ring", x: S.spieler.x, y: S.spieler.y - 18, radius: 12, zielRadius: 120, leben: 0.9, max: 0.9, farbe: S.stil === "buben" ? "#ff5560" : S.stil === "maedchen" ? "#ffc6dc" : "#ffe29a" });
      funken(S.spieler.x, S.spieler.y - 24, S.stil === "buben" ? "#ff5560" : "#ffe29a", 22, "feder");
    }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    return true;
  }

  /* Solo-Tod: Der Spieler erwacht automatisch im Flüsterwald-Lager, mit vollen
     Lebenspunkten und unverändertem dauerhaftem Fortschritt. */
  function wiedergeburtImLager() {
    if (S.online.aktiv) return false;
    if (S.spieler) meta.besteKills = Math.max(meta.besteKills, S.kills);
    meta.laeufe++;
    sichern();
    beginneLauf(null, { wiedergeburt: true });
    toast("Im Lager wiedergeboren – vollständig geheilt. Dein Fortschritt bleibt.", 3600);
    return true;
  }

  function beenden(grund) {
    if (!S.laeuft || S.phase !== "spiel") return false;
    S.phase = "ergebnis";
    S.laeuft = false;
    S.pausiert = false;
    stoppeDirekt();
    S.endeGesendet = true;
    meta.laeufe++;
    meta.besteKills = Math.max(meta.besteKills, S.kills);
    if (grund === "gewonnen") meta.siege++;
    sichern();
    S.ergebnis = {
      grund: grund,
      punkte: meta.glut + meta.gold,
      glut: S.belohnung.glut,
      gold: S.belohnung.gold,
      kills: S.kills,
      siege: meta.siege,
      stufe: AUSWAHL.stufe,
      stil: AUSWAHL.stil,
      gebiet: S.gebiet,
      geheim: S.geheim,
      online: S.online.aktiv
    };
    zeigeErgebnis(S.ergebnis);
    dispatch("geckoreborn:ende", kopie(S.ergebnis));
    return true;
  }

  function onlineBeenden(d) {
    if (S.online.rolle !== "guest" || S.online.ergebnisAngewendet) return;
    S.online.ergebnisAngewendet = true;
    S.laeuft = false;
    S.pausiert = false;
    S.phase = "ergebnis";
    var alt = stufeVonGlut(meta.erfahrung);
    var b = d.belohnung && typeof d.belohnung === "object" ? d.belohnung : { glut: 0, gold: 0 };
    meta.glut += Math.max(0, Math.floor(Number(b.glut) || 0));
    meta.erfahrung += Math.max(0, Math.floor(Number(b.glut) || 0));
    meta.gold += Math.max(0, Math.floor(Number(b.gold) || 0));
    meta.laeufe++;
    meta.besteKills = Math.max(meta.besteKills, S.kills);
    if (d.grund === "gewonnen") meta.siege++;
    var ergebnis = {
      grund: d.grund === "gewonnen" ? "gewonnen" : "verloren",
      punkte: meta.glut + meta.gold,
      glut: Math.max(0, Math.floor(Number(b.glut) || 0)),
      gold: Math.max(0, Math.floor(Number(b.gold) || 0)),
      kills: Number(d.kills) || 0,
      siege: meta.siege,
      stufe: AUSWAHL.stufe,
      stil: AUSWAHL.stil,
      gebiet: S.gebiet,
      geheim: S.geheim,
      online: true
    };
    S.ergebnis = ergebnis;
    pruefeStufe(alt);
    sichern();
    zeigeErgebnis(ergebnis);
    if (!S.endeGesendet) {
      S.endeGesendet = true;
      dispatch("geckoreborn:ende", kopie(ergebnis));
    }
    dom.wartenBlatt.hidden = true;
  }

  /* ------------------------------------------------------------ Online-Daten */
  function spielerStand(p) {
    const g=S.gefaehrten.find(a=>a.besitzer===p);
    return {
      x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
      hp: Math.round(p.hp * 10) / 10, maxHp: p.maxHp,
      down: p.down, revive: Math.round(p.revive * 100) / 100,
      buff: Math.round(p.buff * 10) / 10, richtung: p.richtung,
      schauWinkel: Math.round(p.schauWinkel * 100) / 100,
      waffe: p.waffe, ruestung: p.ruestung, begleiter: p.begleiter,
      begleiterStil:p.begleiterStil,
      begleiterPose:g?[Math.round(g.x-p.x),Math.round(g.y-p.y),Math.round(g.blick*100),Math.round(g.zauber*100)]:undefined,
      angriffAnim: Math.round(p.angriffAnim * 100) / 100,
      angriffWinkel: Math.round(p.angriffWinkel * 100) / 100,
      ausweichCd: Math.round(p.ausweichCd * 100) / 100,
      spezialCd: Math.round(p.spezialCd * 100) / 100,
      invuln: Math.round(p.invuln * 100) / 100,
      skills: p.skills || meta.skills,
      name: p.name
    };
  }

  function baueStand() {
    if (!S.welt) return null;
    return {
      // Der Connector prüft die Runde. Die Karte hat pro Gebiet einen eigenen Seed.
      seed: S.online.seed || S.welt.seed,
      weltSeed: S.welt.seed,
      gebiet: S.gebiet,
      tick: S.tick,
      phase: S.phase,
      grund: S.ergebnis ? S.ergebnis.grund : "",
      stufe: S.stufe || AUSWAHL.stufe,
      kills: S.kills,
      schwelle: S.schwelle,
      torOffen: Boolean(S.welt.torOffen),
      geheim: S.geheim,
      siegTimer: S.siegTimer,
      spieler: [S.spieler ? spielerStand(S.spieler) : null, S.partner ? spielerStand(S.partner) : null],
      gegner: S.gegner.filter(function (g) { return !g.tot; }).map(function (g) {
        return {
          id: g.id, typ: g.typ, sprite: g.sprite, x: Math.round(g.x * 10) / 10, y: Math.round(g.y * 10) / 10,
          hp: Math.round(g.hp * 10) / 10, maxHp: g.maxHp, r: g.r, groesse: g.groesse,
          flash: Math.round(g.flash * 100) / 100, richtung: g.richtung,
          laufFrame: Math.round(g.laufFrame * 10) / 10, alpha: g.alpha == null ? 1 : g.alpha,
          elite:g.elite||undefined, schlag:schlagPhase(g),
          zustand: g.zustand, name: g.name, abschnitt: g.abschnitt || "",
          spannen: Math.round((g.spannen || 0) * 100) / 100,
          zielWinkel: Math.round((g.zielWinkel || 0) * 100) / 100,
          schussWeite: g.schussWeite || 0
        };
      }),
      boss: S.boss ? {
        art: S.boss.art, name: S.boss.name,
        x: Math.round(S.boss.x * 10) / 10, y: Math.round(S.boss.y * 10) / 10,
        hp: Math.round(S.boss.hp * 10) / 10, maxHp: S.boss.maxHp,
        aktiv: S.boss.aktiv, tot: S.boss.tot, flash: Math.round(S.boss.flash * 100) / 100,
        schlag:schlagPhase(S.boss),
        zustand: S.boss.zustand, richtung: S.boss.richtung, laufFrame: Math.round(S.boss.laufFrame * 10) / 10
      } : null,
      loot: S.loot.map(function (l) {
        return { id: l.id, x: Math.round(l.x), y: Math.round(l.y), art: l.art, wert: l.wert, stufe: l.stufe, leben: Math.round(l.leben * 10) / 10 };
      }),
      projektile: S.projektile.map(function (p) {
        return { x: Math.round(p.x), y: Math.round(p.y), r: p.r, art: p.art, farbe: p.farbe,
          leben: Math.round(p.leben * 10) / 10, vx: Math.round(p.vx || 0), vy: Math.round(p.vy || 0) };
      }),
      chests: S.welt.chests.map(function (c) { return { x: c.x, y: c.y, offen: c.offen }; }),
      flaechen: S.flaechen.map(function (f) { return { x: f.x, y: f.y, radius: f.radius, leben: f.leben }; }),
      belohnung: { glut: S.belohnung.glut, gold: S.belohnung.gold },
      ergebnis: S.ergebnis ? kopie(S.ergebnis) : null,
      zone: zoneVon(S.spieler.x, S.spieler.y)
    };
  }

  function hostEingabe(d) {
    if (!S.online.aktiv || S.online.rolle !== "host" || !S.partner) return false;
    var x = Number(d.x), y = Number(d.y);
    if (!isFinite(x)) x = 0;
    if (!isFinite(y)) y = 0;
    var l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    if(!S.online.gastProfil && Object.prototype.hasOwnProperty.call(STIL_NAMEN,d.stil)) {
      S.online.gastProfil=true;
      S.partner.begleiterStil=d.stil;
      baueGefaehrten(true);
    }
    S.online.remote = { x: x, y: y };
    S.online.empfang = performance.now();
    S.partner.schauWinkel = Number(d.winkel);
    if (!isFinite(S.partner.schauWinkel)) S.partner.schauWinkel = Math.atan2(y, x) || 0;
    if (d.angriff) spielerAngriff(S.partner, Number(d.winkel) || S.partner.schauWinkel);
    if (d.spezial) spielerSpezial(S.partner);
    if (d.ausweichen) spielerAusweichen(S.partner);
    return true;
  }

  function standAnwenden(d) {
    if (S.online.rolle !== "guest" || !d || typeof d !== "object") return false;
    var neuerSeed = Number(d.seed) >>> 0;
    if (S.online.seed !== neuerSeed) {
      // Der Host hat eine neue Runde begonnen. Beim Gast kann der alte
      // Ergebnisbildschirm noch offen sein; ohne diese Zeilen bliebe er dort
      // stehen, obwohl die neue Welt schon läuft.
      S.online.seed = neuerSeed;
      S.online.ergebnisAngewendet = false;
      S.ergebnis = null;
      S.endeGesendet = false;
      S.phase = "spiel";
      S.laeuft = true;
      S.pausiert = false;
      dom.ergebnisBlatt.hidden = true;
      dom.start.hidden = true;
      dom.lagerBlatt.hidden = true;
      dom.wartenBlatt.hidden = true;
    }
    var neuesGebiet = clamp(Number(d.gebiet) || 0, 0, GEBIETE.length - 1);
    const weltSeed=(Number(d.weltSeed)>>>0)||neuerSeed||1;
    const wechsel=!S.welt || S.welt.seed!==weltSeed || S.gebiet!==neuesGebiet;
    if (wechsel) {
      S.gebiet = neuesGebiet;
      S.schwelle = clamp(Number(d.schwelle) || GEBIETE[neuesGebiet].schwelle, 0, 999);
      if (GRAFIK.hintergrundLeeren) GRAFIK.hintergrundLeeren();
      S.welt = baueWelt(weltSeed, neuesGebiet);
      S.boss = neuerBoss(neuesGebiet);
      S.abschnittIdx = -1;
    }
    S.welt.torOffen = Boolean(d.torOffen);
    if (S.welt.tor) S.welt.tor.offen = Boolean(d.torOffen);
    S.geheim = Math.max(0, Number(d.geheim) || 0);
    S.online.empfang = performance.now();
    S.stufe = STUFEN[d.stufe] ? d.stufe : AUSWAHL.stufe;
    S.kills = Math.max(0, Number(d.kills) || 0);
    S.siegTimer = Math.max(0, Number(d.siegTimer) || 0);
    var alt = wechsel ? null : S.spieler;
    if (d.spieler && d.spieler[1]) {
      var neuerStand = Object.assign({}, alt || neuerSpieler(475, 900, "Gecko", ""), d.spieler[1]);
      if (alt && !alt.down && !neuerStand.down) {
        // Gast hört nur die bestätigte Aktion. Identische Folgestände
        // und die lokale Bewegungsvorhersage lösen keinen zweiten Ton aus.
        if (neuerStand.spezialCd > (alt.spezialCd || 0) + .4) Klang.spiele("reborn-magie", 400);
        if (neuerStand.hp < alt.hp) Klang.spiele("schaden", 100);
        var zx = Number(d.spieler[1].x), zy = Number(d.spieler[1].y);
        if (isFinite(zx) && isFinite(zy)) {
          var sdx = zx - alt.x, sdy = zy - alt.y;
          // Kleine Abweichung ist nur Netzverzug und wird sanft nachgezogen.
          // Große Sprünge (Röhre, Treffer, Wiederbelebung) werden übernommen.
          var abw = Math.hypot(sdx, sdy);
          // Der Host-Stand ist rund 90 ms alt und hinkt der lokalen Vorhersage
          // hinterher. Bisher wurde die Gastfigur bei jeder kleinen Abweichung
          // auf den Host-Stand gezogen; das bremste sie um rund 40 % und
          // nagelte sie ganz fest, wenn ihre Eingabe den Host nicht erreichte.
          // Die eigene Figur behält deshalb ihre lokal berechnete Position;
          // nur echte Sprünge (Gebietswechsel, Treffer, Wiederbelebung) werden
          // übernommen. Kollisionen rechnet sie selbst. 120 px sind deutlich
          // mehr als der normale Netzverzug (unter 20 px) und dennoch unter
          // einer Sekunde Laufweg.
          if (abw > 120) { neuerStand.x = zx; neuerStand.y = zy; }
          else { neuerStand.x = alt.x; neuerStand.y = alt.y; }
        }
      }
      if (alt) {
        // Blick und Schwung führt das eigene Gerät, sonst zappelt die Figur.
        neuerStand.schauWinkel = alt.schauWinkel;
        neuerStand.angriffAnim = Math.max(alt.angriffAnim || 0, neuerStand.angriffAnim || 0);
      }
      S.spieler = neuerStand;
      S.spieler.r = 15;
      S.spieler.ausweichZeit = S.spieler.ausweichZeit || 0;
      S.spieler.revive = S.spieler.revive || 0;
      S.spieler.angriffWinkel = S.spieler.angriffWinkel || 0;
      S.spieler.schauWinkel = S.spieler.schauWinkel || 0;
    }
    if (d.spieler && d.spieler[0]) {
      var pp = wechsel ? null : S.partner;
      var neuerPartner = Object.assign({}, pp || neuerSpieler(600, 900, "Mitspieler", ""), d.spieler[0]);
      if (pp) {
        var px = Number(d.spieler[0].x), py = Number(d.spieler[0].y);
        // Auch der Mitspieler wird zwischen zwei Ständen nachgezogen, damit
        // er nicht im 10-Hz-Takt springt.
        if (isFinite(px) && isFinite(py) && Math.hypot(px - pp.x, py - pp.y) < 110) {
          neuerPartner.x = pp.x + (px - pp.x) * 0.55;
          neuerPartner.y = pp.y + (py - pp.y) * 0.55;
        }
      }
      S.partner = neuerPartner;
      S.partner.r = 15;
      S.partner.angriffWinkel = S.partner.angriffWinkel || 0;
      S.partner.schauWinkel = S.partner.schauWinkel || 0;
    } else if (d.spieler && !d.spieler[0]) {
      S.partner = null;
    }
    var alteGegner = {};
    S.gegner.forEach(function (g) { if (g && g.id) alteGegner[g.id] = g; });
    S.gegner = (d.gegner || []).map(function (g) {
      var t = TYPEN[g.typ] || TYPEN.schleim;
      var neu = Object.assign({}, g, {
        r: t.r, groesse: t.groesse+(g.elite?6:0), sprite: t.sprite, speed: 0,
        heimX: g.x, heimY: g.y
      });
      var altG = wechsel ? null : alteGegner[g.id];
      delete alteGegner[g.id];
      if (altG && Math.hypot(neu.x - altG.x, neu.y - altG.y) < 140) {
        neu.x = altG.x + (neu.x - altG.x) * 0.6;
        neu.y = altG.y + (neu.y - altG.y) * 0.6;
      }
      return neu;
    });
    if(!wechsel) {
      for(const alt of Object.values(alteGegner)) aufloesen(alt);
      if(d.boss?.tot && S.boss && !S.boss.tot) aufloesen(S.boss);
    }
    if (d.boss) {
      S.boss = Object.assign(neuerBoss(S.gebiet), d.boss, {
        groesse: d.boss.groesse || 150, r: d.boss.r || 54, art: d.boss.art || neuerBoss(S.gebiet).art
      });
    } else {
      S.boss = null;
    }
    S.loot = (d.loot || []).map(function (l) {
      return Object.assign({}, l, { bob: Math.random() * 6, angezogen: false });
    });
    S.projektile = d.projektile || [];
    S.flaechen = d.flaechen || [];
    if (S.welt && d.chests) {
      d.chests.forEach(function (c, i) {
        if (S.welt.chests[i]) { S.welt.chests[i].x = c.x; S.welt.chests[i].y = c.y; S.welt.chests[i].offen = c.offen; }
      });
    }
    S.belohnung = d.belohnung && typeof d.belohnung === "object" ? d.belohnung : S.belohnung;
    baueGefaehrten(!wechsel);
    if(wechsel) S.kamera=neueKameraZiel(S.spieler);
    dom.hud.hidden = false;
    dom.start.hidden = true;
    dom.wartenBlatt.hidden = true;
    dom.lagerKnopfOben.hidden = true;
    dom.pauseKnopf.hidden = false;
    if (S.phase !== "ergebnis") {
      S.phase = "spiel";
      S.laeuft = true;
    }
    if (d.phase === "ergebnis" && d.ergebnis) {
      S.kills = Number(d.ergebnis.kills) || S.kills;
      onlineBeenden({
        grund: d.ergebnis.grund,
        belohnung: d.belohnung,
        kills: d.ergebnis.kills
      });
    }
    if (S.spieler) {
      var ziel = neueKameraZiel(S.spieler);
      S.kamera.x = lerp(S.kamera.x, ziel.x, 0.25);
      S.kamera.y = lerp(S.kamera.y, ziel.y, 0.25);
    }
    return true;
  }

  /* --------------------------------------------------------------- Update */
  function aktualisieren(dt) {
    if (S.phase !== "spiel" || S.pausiert) return;
    S.tick++;
    S.zeit += dt;
    schmiedeAtmosphaere(dt);
    if (S.spieler && S.welt && S.zeit > (S.feuerAb || 2) && !document.hidden) {
      const abstand = Math.hypot(S.spieler.x-S.welt.lager.x,S.spieler.y-S.welt.lager.y-36);
      S.feuerAb = S.zeit + (abstand < 175 ? 9 + 2*Math.sin(S.zeit) : .6);
      if (abstand < 175) Klang.spiele("reborn-feuer", 7000, .54*(1-abstand/175));
    }
    if (S.online.aktiv && S.online.rolle === "guest") {
      // Lokale Vorhersage: Die eigene Figur bewegt sich sofort mit der Eingabe.
      // Der Host bleibt Herr über Gegner und Treffer; sein Stand gleicht nur ab.
      gastEingabeSenden(false);
      spielerAktualisieren(S.spieler, dt, false);
      gastGefaehrten(dt);
      pruefeAbschnitt();
      effekteAktualisieren(dt);
      if (S.spieler) {
        var zielG = neueKameraZiel(S.spieler);
        S.kamera.x = lerp(S.kamera.x, zielG.x, Math.min(1, dt * 9));
        S.kamera.y = lerp(S.kamera.y, zielG.y, Math.min(1, dt * 9));
      }
      return;
    }
    // Trefferstopp: ein Hauch Stillstand macht den Schlag spürbar.
    if (S.hitstop > 0) {
      S.hitstop = Math.max(0, S.hitstop - dt);
      effekteAktualisieren(dt * 0.3);
      return;
    }
    if (S.siegTimer > 0) {
      S.siegTimer -= dt;
      if (S.siegTimer <= 0) beenden("gewonnen");
    }
    spielerAktualisieren(S.spieler, dt, false);
    pruefeAbschnitt();
    if (S.partner) {
      if (S.online.aktiv) {
        // Bleibt die Gasteingabe aus (Funkloch, App im Hintergrund), läuft die
        // Gastfigur nicht mit der zuletzt gemeldeten Richtung weiter.
        if (performance.now() - (S.online.empfang || 0) > 600) S.online.remote = { x: 0, y: 0 };
        spielerAktualisieren(S.partner, dt, true);
      } else spielerAktualisieren(S.partner, dt, false);
    }
    wiederbelebenPruefen(dt);
    S.gegner.forEach(function (g) {
      var sx = g.x, sy = g.y, warAmSpannen = g.spannen > 0;
      gegnerAktualisieren(g, dt);
      // Der Schütze bleibt während der gesamten Vorwarnung auf seinem Platz.
      if (warAmSpannen && g.spannen > 0) { g.x = sx; g.y = sy; }
    });
    bossAktualisieren(dt);
    gefaehrtenAktualisieren(dt);
    projektileAktualisieren(dt);
    beuteAktualisieren(dt);
    truhenAktualisieren();
    if (S.welt.lava && S.welt.lava.length) {
      [S.spieler, S.partner].forEach(function (p) {
        if (p && !p.down && inLava(S.welt, p.x, p.y, -6)) schadeSpieler(p, 9, null);
      });
    }
    effekteAktualisieren(dt);
    if (S.spieler) {
      var ziel = neueKameraZiel(S.spieler);
      S.kamera.x = lerp(S.kamera.x, ziel.x, Math.min(1, dt * 5));
      S.kamera.y = lerp(S.kamera.y, ziel.y, Math.min(1, dt * 5));
    }
    if (S.spieler && S.boss && !S.boss.aktiv && !S.boss.tot && S.spieler.x > S.boss.x - 260 && S.kills >= S.schwelle) {
      // bossAktualisieren übernimmt das Erwachen
    }
    naechstesGebiet();
    if (S.torUebergang > 0) S.torUebergang = Math.max(0, S.torUebergang - dt);
  }

  /* ------------------------------------------------------- Online-Eingabe */
  function gastEingabeSenden(sofort) {
    if (!S.online.aktiv || S.online.rolle !== "guest") return;
    if (!sofort && S.tick % 6 !== 0) return;
    // Die Spielfeld-Steuerung (tippen/ziehen) steckt nicht in richtungLokal().
    // Ohne die zuletzt tatsächlich gelaufene Richtung stand die Gastfigur auf
    // dem Host still, während sie lokal vorlief – und wurde von jedem
    // Snapshot wieder zurückgezogen.
    var r = richtungLokal();
    if (Math.abs(r.x) + Math.abs(r.y) <= 0.04) {
      var lokal = S.lokalRichtung || { x: 0, y: 0 };
      if (Math.abs(lokal.x) + Math.abs(lokal.y) > 0.04) r = lokal;
    }
    // Ein kompletter Schwung kann zwischen zwei Host-Nachrichten liegen.
    // Pro lokal gesendetem Schlag nur eine Rückmeldung, auch beim Autokampf.
    if (S.online.ausgang.angriff && !S.spieler.down) Klang.spiele("reborn-klinge", 260);
    var d = {
      x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100,
      winkel: Math.round(blickWinkel(S.spieler) * 100) / 100,
      angriff: Boolean(S.online.ausgang.angriff),
      spezial: Boolean(S.online.ausgang.spezial),
      ausweichen: Boolean(S.online.ausgang.ausweichen)
    };
    S.online.ausgang.angriff = false;
    S.online.ausgang.spezial = false;
    S.online.ausgang.ausweichen = false;
    dispatch("geckoreborn:onlineEingabe", d);
  }

  function aktionLokal(name) {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return false;
    if (S.online.aktiv && S.online.rolle === "guest") {
      if (name === "angriff") S.online.ausgang.angriff = true;
      else if (name === "spezial") S.online.ausgang.spezial = true;
      else if (name === "ausweichen") S.online.ausgang.ausweichen = true;
      else return false;
      gastEingabeSenden(true);
      return true;
    }
    if (name === "angriff") return spielerAngriff(S.spieler, blickWinkel(S.spieler));
    if (name === "spezial") return spielerSpezial(S.spieler);
    if (name === "ausweichen") return spielerAusweichen(S.spieler);
    return false;
  }

  /* ------------------------------------------------------------ Ereignisse */
  function dispatch(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (e) { /* Events dürfen das Spiel nie stoppen */ }
  }

  var toastTimer = 0;
  function toast(text, ms) {
    if (!dom.hinweis) return;
    dom.hinweis.textContent = text;
    dom.hinweis.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { dom.hinweis.hidden = true; }, ms || 2600);
  }

  /* -------------------------------------------------------------- Zeichnen */
  function zeichne(zeit) {
    if (!ctx) return;
    var sx = 0, sy = 0;
    if (S.shake > 0.1 && S.phase === "spiel") {
      sx = zufall(-S.shake, S.shake);
      sy = zufall(-S.shake, S.shake);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, sicht.b, sicht.h);
    if (!S.welt) {
      ctx.fillStyle = S.stil === "maedchen" ? "#f7dce8" : S.stil === "buben" ? "#0b0d10" : "#0a2119";
      ctx.fillRect(0, 0, sicht.b, sicht.h);
      return;
    }
    ctx.fillStyle = S.stil === "maedchen" ? "#7fbd8a" : S.stil === "buben" ? "#20251f" : "#2e5b3d";
    ctx.fillRect(0, 0, sicht.b, sicht.h);
    ctx.save();
    var kamX = Math.round(S.kamera.x), kamY = Math.round(S.kamera.y);
    ctx.translate(-kamX + sx, -kamY + sy);
    GRAFIK.zeichneHintergrund(ctx, S.welt, S.stil, { x: kamX, y: kamY, b: sicht.b, h: sicht.h });
    zeichneLava(zeit);
    zeichneFlaechen(zeit);

    zeichneTor();
    zeichneTruhen(zeit);


    var zeichenListe = [];
    const lagerwart={x:S.welt.lager.x+105,y:S.welt.lager.y-15};
    zeichenListe.push({art:"lagerwart",y:lagerwart.y,e:lagerwart});
    S.gegner.forEach(function (g) { if (!g.tot) zeichenListe.push({ y: g.y, art: "gegner", e: g }); });
    if (S.boss && !S.boss.tot) zeichenListe.push({ y: S.boss.y + 8, art: "boss", e: S.boss });
    if (S.partner) zeichenListe.push({ y: S.partner.y, art: "spieler", e: S.partner });
    if (S.spieler) zeichenListe.push({ y: S.spieler.y, art: "spieler", e: S.spieler });
    for(const g of S.gefaehrten) zeichenListe.push({art:"gefaehrte",y:g.y,e:g});
    const ziele = zeichenListe.map(d=>d.e).concat(S.welt.chests||[],S.welt.tor);
    GRAFIK.vegetation(S.welt,zeichenListe,kamX,kamY,sicht.b,sicht.h);
    zeichenListe.sort(function (a, b) { return a.y - b.y; });
    zeichenListe.forEach(function (d) {
      var e = d.e;
      if (d.art !== "spieler" && (e.x < kamX - 190 || e.x > kamX + sicht.b + 190 ||
        e.y < kamY - 180 || e.y > kamY + sicht.h + 240)) return;
      if (d.art === "gefaehrte") zeichneBegleitfigur(e,zeit);
      else if (d.art === "lagerwart") zeichneLagerfigur(e);
      else if (d.art === "pflanze") GRAFIK.zeichnePflanze(ctx,e,ziele,zeit);
      else if (d.art === "gegner") zeichneGegner(e, zeit);
      else if (d.art === "boss") zeichneBoss(e, zeit);
      else zeichneSpieler(e, zeit);
    });
    zeichneAufloesung(zeit);
    zeichneLoot(zeit);
    zeichneProjektile(zeit);

    zeichneEffekte();
    zeichnePartikel();
    zeichneTexte();
    zeichneLagerHinweise(zeit);
    zeichneDirektZiele(zeit);
    ctx.restore();

    if (qualitaet >= 1) zeichneAmbiente(zeit);
    if (qualitaet >= 2) zeichneVignette();
    if (S.rot > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, S.rot * 0.36);
      var rr = ctx.createRadialGradient(sicht.b / 2, sicht.h / 2, 180, sicht.b / 2, sicht.h / 2, 620);
      rr.addColorStop(0, "rgba(0,0,0,0)");
      rr.addColorStop(1, S.stil === "buben" ? "#9b0d16" : "#a3252b");
      ctx.fillStyle = rr; ctx.fillRect(0, 0, sicht.b, sicht.h);
      ctx.restore();
    }
    if (S.phase === "ergebnis" && S.ergebnis && S.ergebnis.grund === "gewonnen") {
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = "#ffe29a";
      ctx.fillRect(0, 0, sicht.b, sicht.h);
      ctx.restore();
    }
  }

  function zeichneLava(zeit) {
    for(const l of S.welt.lava||[]){
      const r=Math.max(l.rx,l.ry)-6;
      if(l.x+r<S.kamera.x||l.x-r>S.kamera.x+sicht.b||l.y+r<S.kamera.y||l.y-r>S.kamera.y+sicht.h) continue;
      GRAFIK.gefahr(ctx,1,l.x,l.y,r,.94+.06*Math.sin(zeit*3+l.x));
    }
  }

  function zeichneLagerfigur(p) {
    const bild = S.spieler.x < p.x - 45 ? "magier-links" :
      S.spieler.x > p.x + 45 ? "magier-rechts" : "magier-unten";
    GRAFIK.zeichneSchatten(ctx,p.x,p.y+1,17,4,{alpha:.25});
    GRAFIK.gegenstand(ctx,bild,p.x,p.y,51);
  }

  /* Die drei interaktiven Lagerorte. Die Trefferflächen liegen über den
     vorhandenen Grafiken: grünes Zelt, Schmied und Magier. */
  function lagerGebaeude() {
    if (!S.welt || !S.welt.lager) return [];
    var l = S.welt.lager;
    return [
      { id: "zelt", tab: "talente", titel: "Zelt",
        x: l.x + 136, y: l.y - 72, b: 96, h: 132,
        inter: { x: l.x + 136, y: l.y - 36 }, ziel: { x: l.x + 136, y: l.y + 2 } },
      { id: "magier", tab: "begleiter", titel: "Magier",
        x: l.x + 105, y: l.y - 15, b: 38, h: 62,
        inter: { x: l.x + 105, y: l.y - 15 }, ziel: { x: l.x + 184, y: l.y + 2 } },
      { id: "schmied", tab: "schmiede", titel: "Schmied",
        x: l.x + 59, y: l.y + 153, b: 44, h: 64,
        inter: { x: l.x + 59, y: l.y + 153 }, ziel: { x: l.x + 59, y: l.y + 198 } }
    ].concat(S.welt.orte);
  }

  function naeheGebaeude(g) {
    return Boolean(S.spieler && g && Math.hypot(S.spieler.x - g.inter.x, S.spieler.y - g.inter.y) <= 158);
  }

  function gebaeudeImBild(clientX, clientY) {
    if (!S.welt || !S.welt.lager || !S.spieler) return null;
    var z = zielImBild(clientX, clientY);
    var liste = lagerGebaeude(), best = null, bd = Infinity;
    for (var i = 0; i < liste.length; i++) {
      var g = liste[i];
      if (z.x < g.x - g.b - 6 || z.x > g.x + g.b + 6) continue;
      if (z.y < g.y - g.h - 8 || z.y > g.y + 8) continue;
      var dx = (z.x - g.x) / g.b;
      var dy = z.y < g.y - g.h ? (g.y - g.h - z.y) / g.h : z.y > g.y ? (z.y - g.y) / g.h : 0;
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = g; }
    }
    return best;
  }

  // Klick/Tipp auf ein Lagergebäude: in der Nähe öffnet es sich sofort,
  // aus der Ferne läuft die Figur erst hin und öffnet es dann automatisch.
  function versucheGebaeude(clientX, clientY) {
    if (S.online.aktiv || S.phase !== "spiel" || !S.laeuft || S.pausiert) return false;
    var g = gebaeudeImBild(clientX, clientY);
    if (!g) return false;
    if (naeheGebaeude(g)) {
      stoppeDirekt();
      oeffneLager("camp", g.tab, g.titel);
    } else {
      stoppeDirekt();
      setzeWeg(g.ziel);
      S.gebaeudeZiel = g.id;
    }
    return true;
  }

  function rundeFlaeche(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Dezente Hervorhebung nur bei Annäherung (und für ein anvisiertes Ziel).
  function zeichneLagerHinweise(zeit) {
    if (S.phase !== "spiel" || !S.spieler || !S.welt) return;
    var normal = S.stil === "buben" ? "#ff7a82" : S.stil === "maedchen" ? "#d76994" : "#ffe29a";
    var textFarbe = S.stil === "maedchen" ? "#9f3a61" : normal;
    var dunkel = S.stil === "maedchen" ? "#fff8fb" : S.stil === "buben" ? "#14171c" : "#0c1f18";
    lagerGebaeude().forEach(function (g) {
      var nah = naeheGebaeude(g);
      var ziel = S.gebaeudeZiel === g.id;
      if (!nah && !ziel) return;
      ctx.save();
      var puls = 0.5 + 0.18 * Math.sin(zeit * 3.2 + g.x * 0.011);
      ctx.globalAlpha = nah ? puls : 0.32;
      ctx.strokeStyle = normal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 2, g.b > 60 ? 58 : 30, g.b > 60 ? 15 : 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      var w = ctx.measureText(g.titel).width;
      ctx.font = "bold 12px Atkinson Hyperlegible, sans-serif";
      w = ctx.measureText(g.titel).width + 16;
      var lx = g.x, ly = g.y - g.h - 12;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = dunkel;
      rundeFlaeche(lx - w / 2, ly - 11, w, 22, 11);
      ctx.fill();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = normal;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = textFarbe;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(g.titel, lx, ly + 0.5);
      ctx.restore();
    });
  }

  function zeichneTor() {
    const t=S.welt.tor;
    if (!t || S.gebiet===GEBIETE.length-1) return;
    const offen=S.welt.torOffen;
    ctx.save();
    ctx.translate(t.x,t.y);
    if (offen && S.welt.gebiet!==0 && S.welt.gebiet!==5) {
      const licht=ctx.createRadialGradient(0,-50,0,0,-50,85);
      licht.addColorStop(0,"#69faff66");
      licht.addColorStop(1,"#69faff00");
      ctx.fillStyle=licht;
      ctx.fillRect(-85,-135,170,170);
    }
    if (!offen) {
      const feld=ctx.createLinearGradient(0,-88,0,6);
      feld.addColorStop(0,"#32184100");
      feld.addColorStop(1,"#401a49dd");
      ctx.fillStyle=feld;
      ctx.beginPath();
      ctx.moveTo(-35,8);ctx.lineTo(-35,-51);
      ctx.arc(0,-51,35,Math.PI,2*Math.PI);ctx.lineTo(35,8);ctx.closePath();
      ctx.fill();
    }
    ctx.font="bold 14px Atkinson Hyperlegible, sans-serif";
    ctx.textAlign="center";
    ctx.lineWidth=4;
    ctx.strokeStyle="#201525";
    ctx.fillStyle=offen?"#d1ffb0":"#ffe29a";
    const text=offen?"NACH OSTEN":S.schwelle>0?S.kills+" / "+S.schwelle:"WÄCHTER";
    ctx.strokeText(text,0,-128);
    ctx.fillText(text,0,-128);
    ctx.restore();
  }

  function zeichneTruhen(zeit) {
    S.welt.chests.forEach(function (c) {
      if (c.geheim && !c.offen) {
        var pp = S.spieler;
        if (!pp || Math.hypot(pp.x - c.x, pp.y - c.y) > 250) return;
      }
      GRAFIK.zeichneSchatten(ctx,c.x,c.y+2,24,6,{alpha:.28});
      GRAFIK.gegenstand(ctx,c.offen?"truhe-offen":"truhe-zu",c.x,c.y+4,c.offen?55:46);
      if(!c.offen) {
        ctx.save();
        ctx.globalAlpha=.5+.3*Math.sin(zeit*3+c.x);
        ctx.fillStyle="#fff6bb";
        ctx.fillRect(c.x+12,c.y-37,3,3);
        ctx.restore();
      }
    });
  }

  function zeichneSpieler(p, zeit) {
    if (!p) return;
    // Die lokale Figur steht auf beiden Clients in S.spieler.
    const gast = S.online.aktiv && S.online.rolle === "guest";
    const ritterin = istGastfigur(p);
    ctx.save();
    ctx.translate(p.x,p.y+1);
    ctx.scale(19,5);
    const schatten = ctx.createRadialGradient(0,0,0,0,0,1);
    schatten.addColorStop(0,"#160d08a8");
    schatten.addColorStop(.52,"#24180772");
    schatten.addColorStop(1,"#29190000");
    ctx.fillStyle=schatten;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
    if (p.buff > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(zeit * 4) * 0.12;
      ctx.strokeStyle = "#ffe29a";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, 26, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffe29a";
      for (var b = 0; b < 4; b++) {
        var ba = zeit * 1.4 + b * Math.PI / 2;
        ctx.fillRect(p.x + Math.cos(ba) * 27 - 2, p.y - 10 + Math.sin(ba) * 10, 3, 3);
      }
      ctx.restore();
    }
    if (p.down) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.translate(p.x, p.y - 5);
      ctx.rotate(-Math.PI / 2);
      GRAFIK.zeichneHeld(ctx, S.stil, 0, 0, 48, { ritterin, winkel:p.schauWinkel, laufFrame: 0, zeit: zeit, bewegung: false, richtung: -1, waffe: "holzschwert" });
      ctx.restore();
      ctx.fillStyle = S.stil === "buben" ? "#ff5560" : "#ffe29a";
      ctx.font = "bold 12px Atkinson Hyperlegible, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p === S.spieler ? "Hilfe!" : p.name, p.x, p.y - 65);
      if (p.revive > 0) {
        ctx.fillStyle = "#00000088"; ctx.fillRect(p.x - 28, p.y - 57, 56, 6);
        ctx.fillStyle = "#8fe1a6"; ctx.fillRect(p.x - 28, p.y - 57, 56 * clamp(p.revive / 1.7, 0, 1), 6);
      }
      return;
    }
    if (p.invuln > 0 && Math.floor(zeit * 22) % 2 === 0) ctx.globalAlpha = 0.52;
    var y = p.y;
    if (p.ruestung > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = p.ruestung === 2 ? (S.stil === "buben" ? "#b7c5d3" : "#b6efff") : (S.stil === "maedchen" ? "#f6bdd3" : "#9dcb85");
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y - 2, 22, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.restore();
    }
    var dauer = p.angriffAnim > 0.3 ? 0.36 : 0.24;
    var angriffPhase = p.angriffAnim > 0 ? clamp(1 - p.angriffAnim / dauer, 0, 1) : 0;
    var klingenIndex = p.waffe;
    // Blickrichtung der Figur: beim Schlag die Schlagrichtung, sonst die
    // tatsächliche Laufrichtung (Fallback, solange noch kein Winkel gesetzt ist).
    var blick = p.angriffAnim > 0 ? (p.angriffWinkel || 0) : (p.schauWinkel == null ? 0 : p.schauWinkel);
    var treffer = p.trefferT > 0 ? Math.min(1, p.trefferT / 0.24) : 0;
    var rueckW = p.trefferWinkel == null ? 0 : p.trefferWinkel;
    var rx = p.x + (treffer ? Math.cos(rueckW) * 5 * treffer : 0);
    var ry = y + (treffer ? Math.sin(rueckW) * 4 * treffer : 0) - (treffer ? Math.sin(treffer * Math.PI) * 2 : 0);
    GRAFIK.zeichneHeld(ctx, S.stil, rx, ry, 54, {
      ritterin, fern: gast && p === S.partner,
      laufFrame: p.laufFrame,
      bewegung: p.bewegung,
      laufBlend: p.laufBlend,
      winkel: blick,
      richtung: p.richtung,
      angriff: angriffPhase,
      aufladen: p === S.spieler ? S.lade : 0,
      waffe: (WAFFEN[klingenIndex] || WAFFEN[0]).art,
      zeit: zeit,
      flash: p.flash > 0
    });
    ctx.globalAlpha = 1;
    if (p.spezialAnim > 0) {
      ctx.save();
      ctx.globalAlpha = p.spezialAnim;
      ctx.strokeStyle = S.stil === "buben" ? "#ff5560" : S.stil === "maedchen" ? "#ffc0d8" : "#b9f2d0";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y - 22, 30 + (0.45 - p.spezialAnim) * 180, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (p.hp < p.maxHp || p === S.partner) {
      // Der zweite Begleiter kann bei eng nebeneinander stehenden
      // Figuren direkt hinter der Schulter des Mitspielers stehen.
      let leiste=p.y-65;
      for(const g of S.gefaehrten) {
        if(Math.abs(g.x-p.x)<64 && g.y>p.y-84 && g.y<p.y-20)
          leiste=Math.min(leiste,g.y-40);
      }
      if(p===S.partner) {
        ctx.save();
        ctx.fillStyle="#dfeaf0";
        ctx.strokeStyle="#172226";
        ctx.lineWidth=2;
        ctx.font="bold 10px Atkinson Hyperlegible, sans-serif";
        ctx.textAlign="center";
        const name=S.online.partnerName||p.name;
        ctx.strokeText(name,p.x,leiste-4,106);
        ctx.fillText(name,p.x,leiste-4,106);
        ctx.restore();
      }
      var bw = 42;
      ctx.fillStyle = "#00000088"; ctx.fillRect(p.x - bw / 2, leiste, bw, 4);
      ctx.fillStyle = p === S.partner ? "#8fd0a8" : S.stil === "maedchen" ? "#ff9dc3" : "#a9df8d";
      ctx.fillRect(p.x - bw / 2, leiste, bw * clamp(p.hp / p.maxHp, 0, 1), 4);
    }
  }

  // Ausschließlich visuelle Daten. Die Kampfobjekte werden nicht verlängert
  // oder für den Effekt erneut in die Liste der lebenden Gegner eingetragen.
  const schlagEnde=new WeakMap();
  const besiegt=new WeakMap();
  function angriffsBild(e) { schlagEnde.set(e,S.zeit+.29); }
  function schlagPhase(e) {
    const rest=(schlagEnde.get(e)||0)-S.zeit;
    return rest>0 ? Math.round(rest/.29*100)/100 : undefined;
  }
  function aufloesen(e) {
    if(!S.welt) return;
    if(!besiegt.has(S.welt)) besiegt.set(S.welt,[]);
    besiegt.get(S.welt).push({x:e.x,y:e.y,sprite:e.sprite,groesse:e.groesse,
      richtung:e.richtung,beginn:S.zeit,dauer:e.boss ? .58 : .34});
  }
  function zeichneAufloesung(zeit) {
    const liste=besiegt.get(S.welt);
    if(!liste) return;
    for(let i=liste.length-1;i>=0;i--){
      const e=liste[i],ende=(S.zeit-e.beginn)/e.dauer;
      if(ende>=1) {liste.splice(i,1);continue;}
      GRAFIK.monster(ctx,e.sprite,S.stil,e.x,e.y,e.groesse,{zeit,richtung:e.richtung,ende});
    }
  }

  function zeichneGegner(g, zeit) {
    const h=g.groesse||34, name=g.sprite||TYPEN[g.typ]?.sprite||"schleim";
    GRAFIK.zeichneSchatten(ctx,g.x,g.y+1,g.r*1.1,5,{alpha:name==="geist" ? .14 : .26});
    ctx.save();
    if(g.alpha!=null) ctx.globalAlpha*=g.alpha;
    GRAFIK.monster(ctx,name,S.stil,g.x,g.y,h,{
      zeit,richtung:g.richtung,laufFrame:g.laufFrame,
      phase:(g.heimX||0)*.023,treffer:Math.max((g.flash||0)/.14,(g.trefferT||0)/.24),
      schlag:g.schlag||schlagPhase(g)
    });
    ctx.restore();

    if (g.elite) {
      // Elite-Gegner tragen einen goldenen Ring am Boden.
      ctx.save();
      ctx.strokeStyle = "rgba(255,208,120,.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y + 2, g.r * 1.35, g.r * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (g.spannen > 0) {
      // Sichtbare Vorwarnung: Der Schütze steht still, ein Ring zieht sich
      // zusammen und eine gestrichelte Linie zeigt die Zielrichtung.
      var ladung = clamp(1 - g.spannen / 0.46, 0, 1);
      var wa = g.zielWinkel || 0;
      var weite = Math.min(170, (g.schussWeite || 220) * 0.68);
      var tf = g.typ === "geist"
        ? (S.stil === "buben" ? "#d98bff" : S.stil === "maedchen" ? "#e8c8ff" : "#b99cf0")
        : (S.stil === "buben" ? "#ff8b8b" : S.stil === "maedchen" ? "#ffc8de" : "#ffd27d");
      ctx.save();
      ctx.strokeStyle = tf;
      ctx.globalAlpha = 0.35 + ladung * 0.4;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 18);
      ctx.lineTo(g.x + Math.cos(wa) * weite, g.y - 18 + Math.sin(wa) * weite);
      warnKontur();
      ctx.setLineDash([]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(g.x, g.y - (g.groesse || 34) * 0.58, 18 - ladung * 7, 0, Math.PI * 2);
      warnKontur();
      ctx.restore();
    }
    if (g.zustand === "ansatz") {
      ctx.fillStyle = "#ffe29a";
      ctx.font = "bold 16px Atkinson Hyperlegible, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", g.x, g.y - h - 15);
    }
    if (g.hp < g.maxHp) {
      var bw = Math.max(24, g.r * 2.1);
      ctx.fillStyle = "#00000088"; ctx.fillRect(g.x - bw / 2, g.y - (g.groesse || 34) - 8, bw, 4);
      ctx.fillStyle = S.stil === "buben" ? "#e0242f" : S.stil === "maedchen" ? "#d86b9a" : "#d87962";
      ctx.fillRect(g.x - bw / 2, g.y - (g.groesse || 34) - 8, bw * clamp(g.hp / g.maxHp, 0, 1), 4);
    }
  }

  function zeichneBoss(b, zeit) {
    GRAFIK.zeichneSchatten(ctx, b.x, b.y + 2, 62, 12, { alpha: 0.38 });
    if (!b.aktiv) {
      ctx.save(); ctx.globalAlpha = 0.7;
      GRAFIK.zeichneFigur(ctx, b.sprite || "boss", S.stil, b.x, b.y, b.groesse || 142, { frame: 0, zeit: zeit, richtung: b.richtung, kontur: true });
      ctx.restore();
      return;
    }
    var wut = b.hp < b.maxHp * 0.5;
    if (wut) {
      ctx.save();
      ctx.globalAlpha = 0.18 + Math.sin(zeit * 3) * 0.06;
      ctx.fillStyle = S.stil === "buben" ? "#ff3946" : "#e0b44d";
      ctx.beginPath(); ctx.ellipse(b.x, b.y - 65, 80, 100, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    GRAFIK.monster(ctx,b.sprite||"boss",S.stil,b.x,b.y,b.groesse||158,{
      zeit,richtung:b.richtung,laufFrame:b.laufFrame,warnung:b.zustand==="windup",
      treffer:Math.max((b.flash||0)/.14,(b.trefferT||0)/.3),
      schlag:b.schlag||schlagPhase(b)
    });
  }

  function begleiterStil() {
    return window.TGStil ? TGStil.lokal(SHARED_STIL) : AUSWAHL.stil;
  }
  function istGastfigur(p) {
    return S.online.aktiv && (S.online.rolle==="guest" ? p===S.spieler : p===S.partner);
  }
  function folgeAnimation(g,dx,dy,dt) {
    g.zauber=Math.max(0,g.zauber-dt);
    g.lauf=Math.max(0,g.lauf-dt);
    if(Math.hypot(dx,dy)>dt*25) {
      g.blick=Math.atan2(dy,dx);
      g.lauf=.14;
    }
  }

  // Auf dem Gast laufen nur die Darstellung und das Nachführen. Der Host
  // entscheidet über Abklingzeiten und Wirkung der Fähigkeiten.
  function gastGefaehrten(dt) {
    for(const g of S.gefaehrten) {
      const p=g.besitzer, pose=p.begleiterPose;
      const x=p.x+(pose?pose[0]:-32),y=p.y+(pose?pose[1]:-42);
      const k=Math.hypot(x-g.x,y-g.y)>145?1:Math.min(1,dt*16);
      const dx=(x-g.x)*k,dy=(y-g.y)*k;
      g.x+=dx;g.y+=dy;
      folgeAnimation(g,dx,dy,dt);
      if(pose) g.blick=pose[2]/100;
    }
  }

  function zeichneBegleitfigur(g,zeit) {
    const p=g.besitzer;
    const stil=p.begleiterStil||S.stil;
    const gleich=istGastfigur(p) && S.gefaehrten.some(a=>a!==g && (a.besitzer.begleiterStil||S.stil)===stil);
    GRAFIK.zeichneBegleiter(ctx,g,stil,zeit,gleich);
    if(g.id==="schuetzer") {
      ctx.save();
      ctx.globalAlpha=.32;
      ctx.strokeStyle="#b9dcff";
      ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(p.x,p.y-20,34,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
  }


  function zeichneLoot(zeit) {
    S.loot.forEach(function (l) {
      var y = l.y - 10 - Math.sin(l.bob) * 3;
      const h=l.art==="gold"?23:l.art==="waffe"?35:29;
      GRAFIK.zeichneSchatten(ctx,l.x,l.y+4,13,4,{alpha:.26});
      const form=pfade[l.art]?.formen[l.stufe||0];
      GRAFIK.gegenstand(ctx,form?form.id:l.art,l.x,y+h/2,h);
    });
  }

  function mitAlpha(farbe, alpha) {
    if (typeof farbe === "string" && /^#[0-9a-fA-F]{6}$/.test(farbe)) {
      var n = parseInt(farbe.slice(1), 16);
      return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + alpha + ")";
    }
    return farbe || "rgba(255,226,154,1)";
  }

  /* Projektile mit Schweif, Leuchthof und eigener Form je Art. Sie bleiben
     auch auf dunklen Hintergründen deutlich lesbar. */
  function zeichneProjektile(zeit) {
    S.projektile.forEach(function (p) {
      var farbe = p.farbe || "#e0b86c";
      var vx = p.vx || 0, vy = p.vy || 0;
      var sp = Math.hypot(vx, vy);
      var wa = sp > 1 ? Math.atan2(vy, vx) : 0;
      var puls = 0.9 + Math.sin((zeit || 0) * 12 + p.x * 0.05) * 0.1;
      var rad = (p.r || 8) * puls;
      ctx.save();
      // Schweif entgegen der Flugrichtung
      if (sp > 1) {
        var tx = p.x - vx / sp * (rad * 4.2), ty = p.y - vy / sp * (rad * 4.2);
        var tr = ctx.createLinearGradient(p.x, p.y, tx, ty);
        tr.addColorStop(0, mitAlpha(farbe, 0.75));
        tr.addColorStop(1, mitAlpha(farbe, 0));
        ctx.strokeStyle = tr;
        ctx.lineWidth = Math.max(3, rad * 0.95);
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tx, ty); ctx.stroke();
      }
      // Leuchthof
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var gl = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad * 2.8);
      gl.addColorStop(0, mitAlpha(farbe, 0.55));
      gl.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(p.x - rad * 3, p.y - rad * 3, rad * 6, rad * 6);
      ctx.restore();
      // Form mit dunkler Kontur und hellem Kern
      ctx.translate(p.x, p.y);
      ctx.rotate(wa);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(20,16,12,.72)";
      if (p.art === "spore") {
        ctx.fillStyle = farbe;
        ctx.beginPath(); ctx.ellipse(0, 0, rad * 1.25, rad * 0.85, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff3c9";
        ctx.beginPath(); ctx.arc(rad * 0.25, 0, rad * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = mitAlpha("#ffe9a8", 0.8);
        for (var spk = -1; spk <= 1; spk += 2) {
          ctx.beginPath(); ctx.arc(-rad * 0.6, spk * rad * 0.85, rad * 0.24, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.art === "schatten") {
        ctx.fillStyle = farbe;
        ctx.beginPath();
        ctx.moveTo(rad * 1.5, 0);
        ctx.quadraticCurveTo(0, -rad * 1.15, -rad * 1.5, -rad * 0.45);
        ctx.quadraticCurveTo(-rad * 0.5, 0, -rad * 1.5, rad * 0.45);
        ctx.quadraticCurveTo(0, rad * 1.15, rad * 1.5, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f2e3ff";
        ctx.beginPath(); ctx.arc(rad * 0.3, 0, rad * 0.42, 0, Math.PI * 2); ctx.fill();
      } else if (p.art === "stein") {
        ctx.fillStyle = farbe;
        ctx.beginPath();
        ctx.moveTo(rad * 1.25, 0); ctx.lineTo(rad * 0.25, -rad);
        ctx.lineTo(-rad * 1.05, -rad * 0.45); ctx.lineTo(-rad * 0.9, rad * 0.65);
        ctx.lineTo(rad * 0.4, rad * 0.95); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e6d8bd";
        ctx.fillRect(-rad * 0.35, -rad * 0.3, rad * 0.6, rad * 0.45);
      } else if (p.art === "wurzel") {
        ctx.fillStyle = farbe;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        for (var d = 0; d < 4; d++) {
          var da = d * Math.PI / 2 + 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(da) * rad * 0.7, Math.sin(da) * rad * 0.7);
          ctx.lineTo(Math.cos(da + 0.4) * rad * 1.6, Math.sin(da + 0.4) * rad * 1.6);
          ctx.lineTo(Math.cos(da + 0.8) * rad * 0.7, Math.sin(da + 0.8) * rad * 0.7);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = "#ffe9b8";
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.35, 0, Math.PI * 2); ctx.fill();
      } else if (p.art === "splitter") {
        ctx.fillStyle = farbe;
        ctx.beginPath();
        ctx.moveTo(rad * 1.6, 0); ctx.lineTo(0, -rad * 0.65);
        ctx.lineTo(-rad * 1.2, 0); ctx.lineTo(0, rad * 0.65); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(rad * 0.9, 0); ctx.lineTo(0, -rad * 0.22); ctx.lineTo(0, rad * 0.22); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = farbe;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff2c8"; ctx.fillRect(-2, -2, 4, 4);
      }
      ctx.restore();
    });
  }

  function warnKontur() {
    ctx.save();
    ctx.strokeStyle="#251420";
    ctx.lineWidth+=2.5;
    ctx.globalAlpha=.72;
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha=Math.max(.85,ctx.globalAlpha);
    ctx.stroke();
  }

  function zeichneFlaechen(zeit) {
    function warnung(x,y,radius) {
      // Die Simulation trifft bei Berührung des Figurenradius mit dem Kreis.
      ctx.save();
      GRAFIK.gefahr(ctx,S.gebiet,x,y,radius,.68+.13*Math.sin(zeit*12));
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
      ctx.strokeStyle="#fff6bd";ctx.lineWidth=2;warnKontur();
      ctx.restore();
    }
    for(const f of S.flaechen) warnung(f.x,f.y,f.radius);
    for(const g of S.gegner) if(!g.tot && g.zustand==="schlag") warnung(g.x,g.y,96+26*S.gebiet);
  }

  function zeichneEffekte() {
    S.effekte.forEach(function (e) {
      var t = 1 - e.leben / e.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (e.art === "wirbel") {
        var r0 = lerp(e.radius, e.zielRadius, t);
        var dreh = (e.winkel || 0) + t * Math.PI * 1.8;
        var bogen = Math.PI * 0.62;
        ctx.globalAlpha = Math.max(0, 1 - t) * 0.9;
        ctx.strokeStyle = e.farbe;
        ctx.lineWidth = (e.ladung ? 10 : 6) * (1 - t * 0.45);
        ctx.beginPath();
        ctx.arc(e.x, e.y, r0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, 1 - t) * 0.9;
        ctx.lineWidth = e.ladung ? 13 : 9;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r0 * 0.88, dreh - bogen, dreh + bogen);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha *= 0.5;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r0 * 0.8, dreh - bogen * 0.7, dreh + bogen * 0.7);
        ctx.stroke();
      } else if (e.art === "hieb") {
        ctx.strokeStyle = e.farbe;
        ctx.lineWidth = 5 - t * 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 58 + t * 14, e.winkel - 1.1, e.winkel + 1.1);
        ctx.stroke();
        ctx.globalAlpha *= 0.35;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 49 + t * 10, e.winkel - 0.9, e.winkel + 0.9);
        ctx.stroke();
      } else if (e.art === "ring") {
        var r = lerp(e.radius, e.zielRadius, t);
        ctx.strokeStyle = e.farbe;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, r, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });
  }

  function zeichnePartikel() {
    S.partikel.forEach(function (p) {
      ctx.save();
      ctx.globalAlpha = clamp(p.leben / p.max, 0, 1);
      ctx.fillStyle = p.farbe;
      if (p.art === "feder") {
        ctx.fillRect(p.x - p.groesse, p.y - 1, p.groesse * 2, 2);
        ctx.fillRect(p.x - 1, p.y - p.groesse, 2, p.groesse * 2);
      } else {
        ctx.fillRect(p.x, p.y, p.groesse, p.groesse);
      }
      ctx.restore();
    });
  }

  function zeichneTexte() {
    S.texte.forEach(function (t) {
      ctx.save();
      ctx.globalAlpha = clamp(t.leben / t.max, 0, 1);
      ctx.font = "bold 13px Atkinson Hyperlegible, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#00000099";
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.farbe;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    });
  }

  function zeichneAmbiente(zeit) {
    ctx.save();
    var geb = S.gebiet || 0;
    var maedchen = S.stil === "maedchen", buben = S.stil === "buben";
    if (geb === 0) {
      // Glühwürmchen im Flüsterwald: langsam treibende Lichtpunkte.
      var fw = maedchen ? ["#ffe3ef", "#fff3c4"] : buben ? ["#ff7a7a", "#ffd0a0"] : ["#e8f5a8", "#ffe8a0"];
      for (var i = 0; i < 26; i++) {
        var x = ((i * 173 + zeit * (14 + (i % 4) * 6)) % (sicht.b + 100)) - 50;
        var y = 50 + (i * 97 % Math.max(200, sicht.h - 120)) + Math.sin(zeit * (0.45 + (i % 5) * 0.12) + i * 1.7) * 26;
        var a = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(zeit * 2.2 + i));
        ctx.globalAlpha = a;
        ctx.fillStyle = fw[i % 2];
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a * 0.28;
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      }
    } else if (geb === 1) {
      // Glutfunken steigen in der Schlucht auf.
      var ef = maedchen ? ["#ffcfe4", "#ffe6b0"] : buben ? ["#ff5560", "#ffb066"] : ["#ffb066", "#ffe0a0"];
      for (var j = 0; j < 28; j++) {
        var t = (zeit * (0.16 + (j % 5) * 0.035) + j * 0.37) % 1;
        var ex = ((j * 211 + Math.sin(zeit * 0.9 + j) * 34 + t * 46) % (sicht.b + 80)) - 40;
        var ey = sicht.h + 20 - t * (sicht.h + 60);
        var ea = (1 - t) * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(zeit * 7 + j * 2.1)));
        ctx.globalAlpha = ea;
        ctx.fillStyle = ef[j % 2];
        ctx.fillRect(ex, ey, 2 + (j % 3), 2 + (j % 2));
      }
    } else if (geb === 2) {
      // Goldene und blasse Sporen schweben im Wurzelthron.
      var sf = maedchen ? ["#ffd6ec", "#e3c8ff"] : buben ? ["#ff9a7a", "#9fd8ff"] : ["#ffd27a", "#a8ebe0"];
      for (var k = 0; k < 24; k++) {
        var tt = (zeit * (0.07 + (k % 4) * 0.02) + k * 0.29) % 1;
        var sx = ((k * 191 + Math.sin(zeit * 0.6 + k * 1.3) * 40) % (sicht.b + 80)) - 40;
        var sy = sicht.h + 16 - tt * (sicht.h + 50);
        var sa = Math.sin(tt * Math.PI) * (0.3 + 0.45 * (0.5 + 0.5 * Math.sin(zeit * 2 + k)));
        ctx.globalAlpha = sa;
        ctx.fillStyle = sf[k % 2];
        ctx.beginPath(); ctx.arc(sx + Math.sin(zeit + k) * 10, sy, 2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      var farbe = buben ? "#d34a51" : maedchen ? "#ffc9df" : "#d8ec9b";
      ctx.fillStyle = farbe;
      for (var m = 0; m < 20; m++) {
        var mx = ((m * 197 + zeit * (8 + (m % 3) * 4)) % (sicht.b + 120)) - 60;
        var my = 70 + (m * 83 % Math.max(200, sicht.h - 160)) + Math.sin(zeit * 0.8 + m) * 12;
        ctx.globalAlpha = 0.12 + 0.14 * (0.5 + Math.sin(zeit * 2 + m) * 0.5);
        ctx.fillRect(mx, my, 3, 3);
      }
    }
    ctx.restore();
  }

  function zeichneVignette() {
    ctx.save();
    var vg = ctx.createRadialGradient(sicht.b / 2, sicht.h / 2, Math.min(sicht.b, sicht.h) * 0.32, sicht.b / 2, sicht.h / 2, Math.max(sicht.b, sicht.h) * 0.78);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, S.stil === "maedchen" ? "rgba(63,17,44,.16)" : "rgba(0,0,0,.35)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, sicht.b, sicht.h);
    ctx.restore();
  }

  /* ---------------------------------------------------------------- HUD */
  function anzeigeGlut() {
    return meta.glut + (S.online.rolle === "guest" && S.phase === "spiel" ? S.belohnung.glut : 0);
  }
  function anzeigeErfahrung() {
    return meta.erfahrung + (S.online.rolle === "guest" && S.phase === "spiel" ? S.belohnung.glut : 0);
  }
  function anzeigeGold() {
    return meta.gold + (S.online.rolle === "guest" && S.phase === "spiel" ? S.belohnung.gold : 0);
  }

  function setzeText(el, wert) {
    if (!el) return;
    var t = String(wert);
    if (el.__gt !== t) { el.__gt = t; el.textContent = t; }
  }
  function setzeBreite(el, prozent) {
    if (!el) return;
    var w = (Math.round(prozent * 10) / 10) + "%";
    if (el.__gw !== w) { el.__gw = w; el.style.width = w; }
  }

  function aktualisiereHud(force) {
    if (!dom.hud || dom.hud.hidden) return;
    if (effektiverTouchModus() !== document.body.dataset.touch) aktualisiereTouchDarstellung();
    var jetzt = performance.now();
    if (!force && jetzt - letzteHudZeit < 90) return;
    letzteHudZeit = jetzt;
    var p = S.spieler;
    if (!p) return;
    var level = stufeVonGlut(anzeigeErfahrung());
    setzeText(dom.hudName, p.name || "Gecko");
    setzeText(dom.hudStufe, "Stufe " + level);
    setzeBreite(dom.hudLebenBalken, clamp(p.hp / Math.max(1, p.maxHp) * 100, 0, 100));
    setzeText(dom.hudLeben, Math.ceil(p.hp) + " / " + Math.ceil(p.maxHp));
    setzeText(dom.hudGold, String(anzeigeGold()));
    setzeText(dom.hudGlut, String(anzeigeGlut()));
    setzeText(dom.hudZone, S.welt ? zoneVon(p.x, p.y) : "Lager");
    if (dom.bossName && S.boss) setzeText(dom.bossName, S.boss.name);
    setzeText(dom.hudKills, S.kills + " besiegt");
    setzeText(dom.hudGefaehrten, S.online.aktiv ? (S.online.rolle === "host" ? "mit " + (S.online.partnerName || "Mitspieler") : "Koop") : (p.begleiter ? GEFAHRTEN.find(function (g) { return g.id === p.begleiter; }).name : "Solo"));
    setzeText(dom.zielText, zielText());
    if (dom.hudQ.classList.contains("bereit") !== (p.spezialCd <= 0)) dom.hudQ.classList.toggle("bereit", p.spezialCd <= 0);
    if (dom.hudE.classList.contains("bereit") !== (p.ausweichCd <= 0)) dom.hudE.classList.toggle("bereit", p.ausweichCd <= 0);
    dom.bossLeiste.hidden = !(S.boss && S.boss.aktiv && !S.boss.tot);
    dom.zielText.hidden=!dom.bossLeiste.hidden && !(S.partner && S.partner.down);
    if (S.boss && S.boss.aktiv) {
      setzeBreite(dom.bossBalken, clamp(S.boss.hp / S.boss.maxHp * 100, 0, 100));
    }
    if (S.online.aktiv) {
      dom.onlineHinweis.hidden = false;
      dom.onlineHinweis.textContent = "Online-Koop · " + (S.online.partnerName || "Mitspieler") + (S.online.rolle === "guest" ? " ist der Host" : " ist dabei");
    } else {
      dom.onlineHinweis.hidden = true;
    }
    if (S.partner && S.partner.down && !p.down) {
      dom.zielText.textContent = "Bleib bei " + S.partner.name + " – Wiederbeleben!";
    }
  }

  /* --------------------------------------------------------------- Start */
  function wahlGruppe(ziel, eintraege, aktiv, klick) {
    if (!ziel) return;
    ziel.innerHTML = "";
    eintraege.forEach(function (e) {
      var b = document.createElement("button");
      b.type = "button";
      b.dataset.wert = e.wert;
      b.setAttribute("aria-pressed", e.wert === aktiv ? "true" : "false");
      if (e.wert === aktiv) b.classList.add("aktiv");
      if (e.disabled) b.disabled = true;
      if (e.titel) b.title = e.titel;
      if (e.symbol) {
        var sp = document.createElement("span");
        sp.className = "bg-symbol";
        sp.textContent = e.symbol;
        b.appendChild(sp);
      }
      var lab = document.createElement("span");
      lab.textContent = e.label;
      b.appendChild(lab);
      if (e.klein) {
        var kl = document.createElement("small");
        kl.textContent = e.klein;
        b.appendChild(kl);
      }
      b.addEventListener("click", function () { klick(e.wert); });
      ziel.appendChild(b);
    });
  }

  function stufenEintraege() {
    return Object.keys(STUFEN).map(function (id) {
      return { wert: id, label: STUFEN[id].name, klein: id === "gemuetlich" ? "sanft" : id === "normal" ? "ausgewogen" : "stark" };
    });
  }
  function stilEintraege() {
    return ["normal", "maedchen", "buben"].map(function (id) {
      return { wert: id, label: STIL_NAMEN[id] };
    });
  }

  function begleiterEintraege() {
    var liste = [{ wert: "", label: "Ohne", symbol: "○", klein: "allein" }];
    GEFAHRTEN.forEach(function (g) {
      var frei = gefaehrteFrei(g.id);
      liste.push({
        wert: g.id, label: g.name, symbol: g.symbol,
        klein: frei ? "bereit" : "Stufe " + g.stufe,
        disabled: !frei,
        titel: frei ? g.text : "Erreicht Gecko-Stufe " + g.stufe + "."
      });
    });
    return liste;
  }

  function waehleBegleiter(id) {
    if (id && !gefaehrteFrei(id)) {
      var g = GEFAHRTEN.find(function (x) { return x.id === id; });
      toast((g ? g.name : "Begleiter") + " wird ab Gecko-Stufe " + (g ? g.stufe : "?") + " freigeschaltet.");
      return;
    }
    meta.begleiter = id || "";
    if (meta.begleiter) meta.begleiterFrei[meta.begleiter] = true;
    AUSWAHL.begleiter = meta.begleiter;
    sichern();
    alleWahlenBauen();
    toast(id ? GEFAHRTEN.find(function (g) { return g.id === id; }).name + " begleitet dich." : "Du gehst allein.");
  }

  function begleiterVerbessern(id) {
    var g = GEFAHRTEN.find(function (x) { return x.id === id; });
    if (!g || !gefaehrteFrei(id)) return;
    meta.begleiterFrei[id] = true;
    var n = clamp(Math.floor(Number(meta.begleiterStufe[id]) || 0), 0, g.max);
    if (n >= g.max) return;
    var kosten = g.kosten[n];
    if (meta.glut < kosten) { toast("Dafür fehlt Glut. Kämpfe dich weiter durch die Gebiete."); return; }
    meta.glut -= kosten;
    meta.begleiterStufe[id] = n + 1;
    sichern();
    alleWahlenBauen();
    toast(g.name + " verbessert: " + gefaehrtenWert(g, n + 1).kurz);
  }

  function ausruestungAnwenden() {
    var p = S.spieler;
    if (!p || !meta.ausruestung) return;
    var e = eigeneAusrueestung();
    p.waffe = e.waffe; p.waffenStufe = e.waffenStufe;
    p.ruestung = e.ruestung; p.ruestungStufe = e.ruestungStufe;
    p.gegenstand = e.gegenstand; p.gegenstandStufe = e.gegenstandStufe;
  }

  function ausruestungAktion(typ, aktion, wert) {
    var a = meta.ausruestung;
    if (!a) return;
    var neu = "";
    if (typ === "waffe" || typ === "ruestung") {
      const n=naechsterRang(a,typ);
      if(!n || aktion!=="verbessern" || Number(wert)!==n.rang) return;
      if(meta.gold<n.gold || meta.glut<n.glut) return;
      meta.gold-=n.gold;
      meta.glut-=n.glut;
      setzeRang(a,typ,n.rang);
      neu=pfade[typ].formen[n.index].name+" · Stufe "+n.rang;
    } else if (typ === "gegenstand") {
      var id = String(wert || "");
      var g = GEGENSTAENDE.find(function (x) { return x.id === id; });
      if (!g) return;
      if (aktion === "kaufen") {
        if (a.besitz.gegenstand[id]) return;
        if (meta.gold < g.preis) { toast("Dafür fehlt Gold. Sammle mehr im Gebiet."); return; }
        meta.gold -= g.preis;
        a.besitz.gegenstand[id] = true;
        a.gegenstand = id;
        neu = g.name + " gekauft und ausgerüstet.";
      } else if (aktion === "ausruesten") {
        if (!a.besitz.gegenstand[id] || a.gegenstand === id) return;
        a.gegenstand = id;
        neu = g.name + " ausgerüstet.";
      } else if (aktion === "ablegen") {
        if (a.gegenstand !== id) return;
        a.gegenstand = "";
        neu = g.name + " abgelegt.";
      } else if (aktion === "verbessern") {
        if (!a.besitz.gegenstand[id]) return;
        var gs = clamp(Math.floor(Number(a.stufe.gegenstand[id]) || 0), 0, g.max);
        if (gs >= g.max) return;
        var gk = g.kosten[gs];
        if (meta.glut < gk) { toast("Dafür fehlt Glut. Kämpfe dich weiter durch die Gebiete."); return; }
        meta.glut -= gk;
        a.stufe.gegenstand[id] = gs + 1;
        neu = g.name + " verbessert: Stufe " + (gs + 1) + ".";
      } else return;
    } else return;
    ausruestungAnwenden();
    sichern();
    renderLager();
    renderStartWerte();
    if (neu) toast(neu);
  }

  function setzeTouchModus(wert) {
    TOUCH_MODUS = wert === "tasten" ? "tasten" : "direkt";
    try { localStorage.setItem("gecko-reborn-touch", TOUCH_MODUS); } catch (e) { /* optional */ }
    stoppeDirekt();
    aktualisiereTouchDarstellung();
    alleWahlenBauen();
    toast(TOUCH_MODUS === "direkt" ? "Spielfeld-Steuerung: tippen und wischen." : "Tasten-Steuerung: Steuerkreuz und Schaltflächen.");
  }
  function aktualisiereTouchDarstellung() {
    var m = effektiverTouchModus();
    if (document.body) document.body.dataset.touch = m;
    if (m !== "direkt" && dom.touchHinweis) dom.touchHinweis.hidden = true;
  }

  function alleWahlenBauen() {
    if (!dom.start) return;
    wahlGruppe(dom.modusWahl, [
      { wert: "solo", label: "Solo", symbol: "◉", klein: "offline" },
      { wert: "online", label: "Online", symbol: "⇄", klein: "Connector" }
    ], AUSWAHL.modus, function (w) {
      AUSWAHL.modus = w;
      alleWahlenBauen();
      renderStartWerte();
    });
    wahlGruppe(dom.stufenWahl, stufenEintraege(), AUSWAHL.stufe, function (w) { stufeSetzen(w); });
    wahlGruppe(dom.pauseStufen, stufenEintraege(), AUSWAHL.stufe, function (w) { stufeSetzen(w, true); });
    wahlGruppe(dom.lagerStufen, stufenEintraege(), AUSWAHL.stufe, function (w) { stufeSetzen(w); });
    wahlGruppe(dom.stilWahl, stilEintraege(), AUSWAHL.stil, function (w) { stilSetzen(w, false); });
    wahlGruppe(dom.lagerStile, stilEintraege(), AUSWAHL.stil, function (w) { stilSetzen(w, false); });
    wahlGruppe(dom.begleiterWahl, begleiterEintraege(), meta.begleiter, function (w) { waehleBegleiter(w); });
    var touchEintraege = [
      { wert: "direkt", label: "Spielfeld", symbol: "◎", klein: "tippen" },
      { wert: "tasten", label: "Tasten", symbol: "✚", klein: "Steuerkreuz" }
    ];
    wahlGruppe(dom.lagerTouch, touchEintraege, TOUCH_MODUS, function (w) { setzeTouchModus(w); });
    wahlGruppe(dom.startTouch, touchEintraege, TOUCH_MODUS, function (w) { setzeTouchModus(w); });
    if (dom.startTouchHinweis) {
      dom.startTouchHinweis.textContent = TOUCH_MODUS === "direkt"
        ? "Tippen und wischen im Feld – im Online-Koop auf beiden Geräten gleich."
        : "Steuerkreuz unten links, Schock und Ausweichen unten rechts.";
    }
    renderStartWerte();
    renderLager();
  }

  function stufeSetzen(wert, imLauf) {
    if (!STUFEN[wert]) return;
    AUSWAHL.stufe = wert;
    S.stufe = wert;
    sichern();
    alleWahlenBauen();
    if (dom.lagerStufenHinweis) dom.lagerStufenHinweis.textContent = STUFEN[wert].name + ": " + STUFEN[wert].kurz + ". Gilt ab dem nächsten Gegnerkontakt.";
    if (imLauf) toast("Schwierigkeit: " + STUFEN[wert].name + ". Neue Treffer richten sich danach.");
  }

  function renderStartWerte() {
    if (dom.startWerte) {
      var level = stufeVonGlut(meta.erfahrung);
      var naechste = naechsteGlut(meta.erfahrung);
      var fehlt = Math.max(0, naechste - meta.erfahrung);
      dom.startWerte.innerHTML =
        '<div class="wert"><b>Stufe ' + level + '</b><span>Gecko</span></div>' +
        '<div class="wert"><b>' + meta.glut + '</b><span>Glut</span></div>' +
        '<div class="wert"><b>' + meta.gold + '</b><span>Gold</span></div>' +
        '<div class="wert"><b>' + meta.siege + '</b><span>Siege</span></div>' +
        '<div class="fortschritt" title="Noch ' + fehlt + ' Glut bis Stufe ' + (level + 1) + '"><i style="width:' + fortschrittProzent() + '%"></i></div>';
    }
    if (dom.startStatus) {
      var b = meta.begleiter && GEFAHRTEN.find(function (g) { return g.id === meta.begleiter; });
      dom.startStatus.textContent = STUFEN[AUSWAHL.stufe].name + " · " + (b ? b.name : "ohne Begleiter") + " · " + (TOUCH_MODUS === "tasten" ? "Tastensteuerung" : "Spielfeld-Steuerung");
    }
    if (dom.startKnopf) dom.startKnopf.innerHTML = "SPIELEN";
    if (dom.modusHinweis) {
      dom.modusHinweis.textContent = AUSWAHL.modus === "online"
        ? "Online spielst du über den Connector: Raum öffnen, zweiten Gecko einladen, Spiel starten."
        : "Einzelspieler – läuft vollständig offline.";
    }
    if (dom.stufenHinweis) {
      dom.stufenHinweis.textContent = STUFEN[AUSWAHL.stufe].name + ": " + STUFEN[AUSWAHL.stufe].kurz + ". Jederzeit im Lager änderbar.";
    }
  }

  function renderLager() {
    if (!dom.lagerBlatt || dom.lagerBlatt.hidden) return;
    var level = stufeVonGlut(meta.erfahrung);
    if (dom.lagerStufe) dom.lagerStufe.textContent = "Stufe " + level;
    if (dom.lagerGlut) dom.lagerGlut.textContent = String(meta.glut);
    if (dom.lagerGold) dom.lagerGold.textContent = String(meta.gold);
    if (dom.lagerTitel) dom.lagerTitel.textContent = lagerTitelOverride || ({
      talente: "Zelt", schmiede: "Schmiede", begleiter: "Magier", einstellungen: "Einstellungen"
    }[campTab] || "Lager");
    renderCharWerte();
    renderSkillBaum();
    renderAusruestung();
    renderSchmiede();
    renderLagerGefaehrten();
    if (dom.lagerStufenHinweis) dom.lagerStufenHinweis.textContent = STUFEN[AUSWAHL.stufe].name + ": " + STUFEN[AUSWAHL.stufe].kurz + ".";
    dom.lagerTalente.hidden = campTab !== "talente";
    dom.lagerSchmiede.hidden = campTab !== "schmiede";
    dom.lagerBegleiter.hidden = campTab !== "begleiter";
    dom.lagerEinstellungen.hidden = campTab !== "einstellungen";
    [].forEach.call(dom.lagerBlatt.querySelectorAll("[data-lager-tab]"), function (b) {
      var an = b.dataset.lagerTab === campTab;
      b.classList.toggle("aktiv", an);
      b.setAttribute("aria-selected", an ? "true" : "false");
    });
  }

  function renderCharWerte() {
    if (!dom.charWerte) return;
    var a = meta.ausruestung;
    var w = WAFFEN[a.waffe] || WAFFEN[0];
    var wSt = a.stufe.waffe[a.waffe] || 0;
    var r = RUESTUNG[a.ruestung] || RUESTUNG[0];
    var rSt = a.stufe.ruestung[a.ruestung] || 0;
    var gId = a.gegenstand || "";
    var gSt = gId ? (a.stufe.gegenstand[gId] || 0) : 0;
    var gDef = GEGENSTAENDE.find(function (x) { return x.id === gId; });
    var schaden = 11 * (1 + meta.skills.angriff * 0.12 + schmiedeWert("klinge") * 0.10) * w.schaden * (1 + w.verbesserung * wSt);
    var abwehr = Math.round((1 - (1 - meta.skills.verteidigung * 0.07) * (1 - schmiedeWert("haut") * 0.05) * (1 - (r.schutz + r.verbesserung * rSt))) * 100);
    var tempo = Math.round((1 + meta.skills.bewegung * 0.07) * 100);
    var beute = Math.round((1 + meta.skills.beute * 0.12 + (gId === "gluecksring" ? gSt * 0.06 : 0)) * 100);
    var heil = Math.round((1 + (gId === "lebenselixier" ? gSt * 0.12 : 0)) * 100);
    var krit = Math.round((0.08 + schmiedeWert("krit") * 0.05) * 100);
    dom.charWerte.innerHTML =
      '<span data-wert="leben"><b>' + Math.round(maxLeben()) + '</b> Leben</span>' +
      '<span data-wert="schaden"><b>' + zahlText(schaden, 1) + '</b> Schaden</span>' +
      '<span data-wert="abwehr"><b>' + abwehr + ' %</b> Abwehr</span>' +
      '<span data-wert="tempo"><b>' + tempo + ' %</b> Tempo</span>' +
      '<span data-wert="beute"><b>' + beute + ' %</b> Beute</span>' +
      '<span data-wert="heilung"><b>' + heil + ' %</b> Heilung</span>' +
      '<span data-wert="krit"><b>' + krit + ' %</b> Krit</span>' +
      '<span class="char-werte__aus">' + w.name + ' · ' + r.name + ' · ' + (gDef ? gDef.name : "kein Gegenstand") + '</span>';
  }

  const lagerSymbole={
    leben:"heiltrank",angriff:"schwert",verteidigung:"schild",bewegung:"stiefel",beute:"gold",
    klinge:"schwert",haut:"ruestung",wind:"stiefel",herz:"heiltrank",krit:"ring",
    aufladung:"runenstein",schock:"zauberbuch",raub:"elixier"
  };
  function lagerSymbol(s) {
    const bild=lagerSymbole[s.id];
    return bild ? '<img src="'+bild+'.webp" width="30" height="30" style="object-fit:contain" alt="">' : s.symbol;
  }

  function renderSkillBaum() {
    if (!dom.skillBaum) return;
    dom.skillBaum.innerHTML = "";
    SKILLS.forEach(function (s) {
      var n = meta.skills[s.id] || 0;
      var max = n >= 4;
      var kosten = max ? 0 : s.kosten[n];
      var karte = document.createElement("div");
      karte.className = "skill-zweig";
      karte.style.borderColor = s.farbe + "55";
      var punkte = "";
      for (var i = 0; i < 4; i++) punkte += '<i class="' + (i < n ? "an" : "") + '"></i>';
      karte.innerHTML =
        '<div class="skill-kopf"><span class="symbol">' + lagerSymbol(s) + '</span><div><strong>' + s.name + '</strong><span>' + n + ' / 4</span></div></div>' +
        '<p class="skill-text"><span>Jetzt: <b>' + s.wert(n) + '</b></span>' +
        (max ? '<span>Maximal erreicht</span>' : '<span>Danach: <b>' + s.wert(n + 1) + '</b></span>') + '</p>' +
        '<div class="skill-punkte">' + punkte + '</div>' +
        '<button type="button" class="skill-kauf' + (max ? " max" : "") + '" data-skill="' + s.id + '"' + (max || meta.gold < kosten ? " disabled" : "") + '>' +
        (max ? "Maximal" : 'Verbessern<b>' + kosten + ' Gold</b>') + '</button>';
      dom.skillBaum.appendChild(karte);
    });
  }

  function renderSchmiede() {
    if (!dom.schmiedeListe) return;
    dom.schmiedeListe.innerHTML = "";
    SCHMIEDE.forEach(function (s) {
      var n = schmiedeWert(s.id);
      var max = n >= s.max;
      var kosten = max ? 0 : s.kosten[n];
      var karte = document.createElement("div");
      karte.className = "skill-zweig";
      var punkte = "";
      for (var i = 0; i < s.max; i++) punkte += '<i class="' + (i < n ? "an" : "") + '"></i>';
      var jetzt = n ? s.wert(n) : (s.id === "aufladung" ? "Noch nicht freigeschaltet" : s.wert(0));
      karte.innerHTML =
        '<div class="skill-kopf"><span class="symbol">' + lagerSymbol(s) + '</span><div><strong>' + s.name + '</strong><span>' + n + " / " + s.max + '</span></div></div>' +
        '<p class="skill-text"><span>Jetzt: <b>' + jetzt + '</b></span>' +
        (max ? '<span>Maximal erreicht</span>' : '<span>Danach: <b>' + s.wert(n + 1) + '</b></span>') + '</p>' +
        '<div class="skill-punkte">' + punkte + '</div>' +
        '<button type="button" class="skill-kauf' + (max ? " max" : "") + '" data-schmiede="' + s.id + '"' + (max || meta.glut < kosten ? " disabled" : "") + '>' +
        (max ? "Maximal" : 'Verbessern<b>' + kosten + ' Glut</b>') + '</button>';
      dom.schmiedeListe.appendChild(karte);
    });
  }

  function renderAusruestung() {
    if (!dom.ausruestungListe) return;
    var a = meta.ausruestung;
    dom.ausruestungListe.innerHTML='<div class="pfade"></div>';
    for(const typ of Object.keys(pfade)) {
      const index=a[typ], formen=pfade[typ].formen, def=formen[index];
      const rang=rangVon(a,typ), n=naechsterRang(a,typ);
      const karte=document.createElement("section");
      karte.className="aus-karte ausgeruestet";
      karte.innerHTML='<div class="aus-kopf"><img src="'+def.bild+'" alt=""><div><strong>'+def.name+'</strong>'+
        '<small>Stufe '+rang+' / '+formen.length*3+'</small></div></div>'+
        '<p class="aus-text"><b>'+ausruestungWertText(typ,index,a.stufe[typ][index])+'</b>'+
        (n?'<span>→ '+(index!==n.index?formen[n.index].name+' · ':'')+ausruestungWertText(typ,n.index,n.stufe)+'</span>':'Höchste Stufe')+'</p>'+
        (n?'<button class="skill-kauf" type="button" data-ausruestung="'+typ+'" data-aktion="verbessern" data-wert="'+n.rang+'"'+
        (meta.gold<n.gold||meta.glut<n.glut?' disabled':'')+'>Stufe '+n.rang+'<b>'+n.gold+' Gold · '+n.glut+' Glut</b></button>':'');
      dom.ausruestungListe.firstChild.appendChild(karte);
    }
    [
      { titel: "Gegenstände", art: "gegenstand", liste: GEGENSTAENDE }
    ].forEach(function (gruppe) {
      var box = document.createElement("details");
      box.open=!!dom.ausruestungListe.geoeffnet;
      box.ontoggle=()=>{if(box.isConnected) dom.ausruestungListe.geoeffnet=box.open;};
      box.className = "aus-gruppe";
      box.innerHTML = '<summary>' + gruppe.titel + '</summary><div class="ausruestung-grid"></div>';
      var grid = box.querySelector(".ausruestung-grid");
      gruppe.liste.forEach(function (def, idx) {
        var karte = document.createElement("div");
        var wert = String(idx);
        var besitz, ausgeruestet, st, max, kostenUp, jetztText, danachText, bild;
        if (gruppe.art === "gegenstand") {
          wert = def.id;
          besitz = Boolean(a.besitz.gegenstand[def.id]);
          ausgeruestet = a.gegenstand === def.id;
          st = clamp(Math.floor(Number(a.stufe.gegenstand[def.id]) || 0), 0, def.max);
          max = st >= def.max;
          kostenUp = max ? 0 : def.kosten[st];
          jetztText = def.wert(st);
          danachText = max ? "" : def.wert(st + 1);
          bild = def.bild;
        }
        karte.className = "aus-karte" + (ausgeruestet ? " ausgeruestet" : "");
        karte.dataset.ausArt = gruppe.art;
        karte.dataset.ausWert = wert;
        var knopf = "";
        if (!besitz) {
          knopf += '<button type="button" class="skill-kauf" data-ausruestung="' + gruppe.art + '" data-aktion="kaufen" data-wert="' + wert + '"' +
            (meta.gold < def.preis ? " disabled" : "") + '>Kaufen<b>' + def.preis + ' Gold</b></button>';
        } else {
          if (ausgeruestet) knopf += '<span class="aus-marke">Ausgerüstet</span>';
          else knopf += '<button type="button" class="skill-kauf" data-ausruestung="' + gruppe.art + '" data-aktion="ausruesten" data-wert="' + wert + '">Ausrüsten</button>';
          if (gruppe.art === "gegenstand" && ausgeruestet) knopf += '<button type="button" class="skill-kauf" data-ausruestung="gegenstand" data-aktion="ablegen" data-wert="' + wert + '">Ablegen</button>';
          knopf += '<button type="button" class="skill-kauf' + (max ? " max" : "") + '" data-ausruestung="' + gruppe.art + '" data-aktion="verbessern" data-wert="' + wert + '"' +
            (max || meta.glut < kostenUp ? " disabled" : "") + '>' + (max ? "Maximal" : 'Verbessern<b>' + kostenUp + ' Glut</b>') + '</button>';
        }
        karte.innerHTML =
          '<div class="aus-kopf"><img src="' + bild + '" width="34" height="34" alt=""><div><strong>' + def.name + '</strong>' +
          '<small>Stufe ' + st + ' / ' + def.max + (ausgeruestet ? " · ausgerüstet" : besitz ? " · im Besitz" : " · " + def.preis + ' Gold') + '</small></div></div>' +
          '<p class="aus-text"><span>Jetzt: <b>' + jetztText + '</b></span>' +
          (danachText ? '<span>Danach: <b>' + danachText + '</b></span>' : '') + '</p>' +
          '<div class="aus-knoepfe">' + knopf + '</div>';
        grid.appendChild(karte);
      });
      dom.ausruestungListe.appendChild(box);
    });
  }

  function kaufeSchmiede(id) {
    var s = SCHMIEDE.find(function (x) { return x.id === id; });
    if (!s) return;
    var n = schmiedeWert(id);
    if (n >= s.max) return;
    var kosten = s.kosten[n];
    if (meta.glut < kosten) { toast("Dafür fehlt Glut. Kämpfe dich weiter durch die Gebiete."); return; }
    meta.glut -= kosten;
    meta.schmiede[id] = n + 1;
    sichern();
    renderLager();
    alleWahlenBauen();
    toast(s.name + " verbessert: " + s.wert(n + 1) + ".");
    if (id === "aufladung") toast("Halte jetzt den Angriff gedrückt, um den Donnerhieb aufzuladen.", 4200);
  }

  function renderLagerGefaehrten() {
    if (!dom.lagerGefaehrten) return;
    dom.lagerGefaehrten.innerHTML = "";
    GEFAHRTEN.forEach(function (g) {
      var frei = gefaehrteFrei(g.id);
      var gewaehlt = meta.begleiter === g.id;
      var n = clamp(Math.floor(Number(meta.begleiterStufe[g.id]) || 0), 0, g.max);
      var max = n >= g.max;
      var kosten = max ? 0 : g.kosten[n];
      var jetzt = gefaehrtenWert(g, n).jetzt;
      var danach = max ? "" : gefaehrtenWert(g, n + 1).jetzt;
      var karte = document.createElement("div");
      karte.className = "gefaehrte" + (frei ? "" : " gesperrt") + (gewaehlt ? " gewaehlt" : "");
      karte.innerHTML =
        '<div class="gefaehrte__kopf"><span class="gefaehrte__symbol">' + g.symbol + '</span><div><strong>' + g.name + '</strong><small>' +
        (frei ? (gewaehlt ? "unterwegs" : "freigeschaltet") : "ab Stufe " + g.stufe) + ' · Stufe ' + n + ' / ' + g.max + '</small></div></div>' +
        '<p>' + g.text + '</p>' +
        '<p class="gefaehrte__wert"><span>Jetzt: <b>' + jetzt + '</b></span>' +
        (max ? '<span>Maximal erreicht</span>' : '<span>Danach: <b>' + danach + '</b></span>') + '</p>' +
        '<div class="gefaehrte__knoepfe">' +
        '<button type="button" class="skill-kauf" data-gefaehrte="' + g.id + '"' + (!frei ? " disabled" : "") + '>' +
        (frei ? (gewaehlt ? "Ausgewählt" : "Mitnehmen") : "Ab Stufe " + g.stufe) + '</button>' +
        '<button type="button" class="skill-kauf' + (max ? " max" : "") + '" data-gefaehrte-verbessern="' + g.id + '"' +
        ((!frei || max || meta.glut < kosten) ? " disabled" : "") + '>' +
        (max ? "Maximal" : 'Verbessern<b>' + (frei ? kosten + ' Glut' : 'ab Stufe ' + g.stufe) + '</b>') + '</button></div>';
      dom.lagerGefaehrten.appendChild(karte);
    });
    var ohne = document.createElement("div");
    ohne.className = "gefaehrte" + (meta.begleiter ? "" : " gewaehlt");
    ohne.innerHTML = '<div class="gefaehrte__kopf"><span class="gefaehrte__symbol">○</span><div><strong>Allein</strong><small>ohne Begleiter</small></div></div><p>Kein kleiner Helfer, dafür weniger Gewimmel. Jederzeit wechselbar.</p><button type="button" class="skill-kauf" data-gefaehrte="">Allein gehen</button>';
    dom.lagerGefaehrten.appendChild(ohne);
  }

  function oeffneLager(kontext, tab, titel) {
    if (S.phase === "lager") return;
    lagerKontext = kontext || "start";
    campTab = (tab && ["talente", "schmiede", "begleiter", "einstellungen"].indexOf(tab) >= 0) ? tab : "talente";
    lagerTitelOverride = titel || "";
    dom.lagerStartKnopf.hidden = lagerKontext === "pause" || lagerKontext === "camp";
    dom.lagerStartKnopf.textContent = "Neuer Versuch";
    dom.lagerSchliessen.textContent = lagerKontext === "pause" ? "Lager schließen" :
      lagerKontext === "camp" ? "Weiterkämpfen" :
      lagerKontext === "ergebnis" ? "Zum Ergebnis" : "Zum Startbildschirm";
    stoppeDirekt();
    if (S.laeuft || S.pausiert) {
      S.laeuft = false;
      S.phase = "lager";
      S.pausiert = false;
    } else if (S.phase !== "ergebnis") {
      S.phase = "lager";
    }
    // Beim Öffnen aus der Startansicht bleibt die gestaltete Startseite als
    // ruhiger Hintergrund stehen. Aus Spiel/Pause/Ergebnis sieht man die Welt.
    dom.start.hidden = lagerKontext !== "start";
    dom.pauseBlatt.hidden = true;
    dom.ergebnisBlatt.hidden = true;
    dom.lagerBlatt.hidden = false;
    dom.wartenBlatt.hidden = true;
    dom.hud.hidden = true;
    dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true;
    dom.lagerKnopfOben.hidden = false;
    alleWahlenBauen();
    renderLager();
  }

  function lagerSchliessen() {
    dom.lagerBlatt.hidden = true;
    if ((lagerKontext === "camp" || lagerKontext === "pause") && S.spieler) {
      // Rückkehr in dasselbe laufende Level: Welt, Gegner, Position und
      // Fortschritt werden nicht zurückgesetzt. Nur die Verbesserungen wirken.
      var p = S.spieler;
      p.skills = { ...meta.skills };
      var maximum = maxLeben();
      p.hp = Math.min(maximum, p.hp + Math.max(0, maximum - p.maxHp));
      p.maxHp = maximum;
      p.begleiter = (meta.begleiter && gefaehrteFrei(meta.begleiter)) ? meta.begleiter : "";
      ausruestungAnwenden();
      baueGefaehrten(true);
      S.phase = "spiel";
      S.laeuft = true;
      S.pausiert = true;
      dom.hud.hidden = false;
      dom.lagerKnopfOben.hidden = true;
      dom.pauseKnopf.hidden = false;
      dom.pauseBlatt.hidden = true;
      // pauseBeenden räumt den Pausenzustand auf und zeigt die Steuerung.
      pauseBeenden();
      S.pausiert = false;
      aktualisiereHud(true);
      if (canvas && canvas.focus) {
        try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
      }
    } else if (lagerKontext === "ergebnis") {
      dom.ergebnisBlatt.hidden = false;
      S.phase = "ergebnis";
      dom.lagerKnopfOben.hidden = false;
    } else {
      zeigeStart();
    }
  }

  function setzeEinstellungenOffen(offen) {
    if (!dom || !dom.startEinstellungen) return;
    dom.startEinstellungen.hidden = !offen;
    if (dom.einstellungenKnopf) dom.einstellungenKnopf.setAttribute("aria-expanded", offen ? "true" : "false");
    if (offen) {
      var ziel = dom.startEinstellungen.querySelector(".reborn-wahl button.aktiv") || dom.einstellungenSchliessen;
      if (ziel) { try { ziel.focus({ preventScroll: true }); } catch (err) { /* optional */ } }
    } else if (dom.einstellungenKnopf && dom.start && !dom.start.hidden) {
      try { dom.einstellungenKnopf.focus({ preventScroll: true }); } catch (err2) { /* optional */ }
    }
  }

  function zeigeStart() {
    zuruecksetzen();
    S.phase = "start";
    S.laeuft = false;
    S.pausiert = false;
    S.online.aktiv = false;
    S.tasten = {};
    S.stick = { aktiv: false, x: 0, y: 0, id: null };
    stoppeDirekt();
    dom.start.hidden = false;
    dom.hud.hidden = true;
    dom.pauseBlatt.hidden = true;
    dom.lagerBlatt.hidden = true;
    dom.ergebnisBlatt.hidden = true;
    dom.wartenBlatt.hidden = true;
    dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true;
    dom.lagerKnopfOben.hidden = false;
    setzeEinstellungenOffen(false);
    AUSWAHL.modus = "solo";
    stilUebernehmen(AUSWAHL.stil);
    alleWahlenBauen();
    if (GRAFIK) GRAFIK.zeichneVorschau(startVorschau, AUSWAHL.stil);
  }

  function zeigeErgebnis(e) {
    Klang.spiele(e && e.grund === "gewonnen" ? "sieg" : "niederlage", 250);
    dom.pauseBlatt.hidden = true;
    dom.lagerBlatt.hidden = true;
    dom.wartenBlatt.hidden = true;
    dom.hud.hidden = false;
    dom.ergebnisBlatt.hidden = false;
    dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true;
    dom.lagerKnopfOben.hidden = false;
    var gewonnen = e.grund === "gewonnen";
    dom.ergebnisMarke.textContent = gewonnen ? "SECHS GEBIETE FREI" : "DER LAUF IST VORBEI";
    dom.ergebnisTitel.textContent = gewonnen ? "Der letzte Wächter fällt" : "Zurück ins Lager";
    dom.ergebnisText.textContent = gewonnen
      ? "Alle sechs Gebiete sind befreit. Dein Fortschritt bleibt erhalten."
      : "Dein Fortschritt bleibt erhalten. Im Lager kannst du dich verstärken.";
    dom.ergebnisWerte.innerHTML =
      '<div><b>' + e.kills + '</b><span>Gegner</span></div>' +
      '<div><b>' + e.glut + '</b><span>Glut</span></div>' +
      '<div><b>' + e.gold + '</b><span>Gold</span></div>';
    var level = stufeVonGlut(meta.erfahrung);
    dom.ergebnisLevel.textContent = "Gecko-Stufe " + level + " · " + ((e.gebiet || 0) + 1) + " / " + GEBIETE.length + " Gebiete · " + (e.geheim || 0) + " Geheimnisse";
  }

  /* --------------------------------------------------------------- Pause */
  function pausieren() {
    if (S.phase !== "spiel" || !S.laeuft) return false;
    if (S.pausiert) return true;
    S.pausiert = true;
    stoppeDirekt();
    dom.pauseLagerKnopf.hidden = S.online.aktiv;
    dom.pauseBlatt.hidden = false;
    dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true;
    wahlGruppe(dom.pauseStufen, stufenEintraege(), AUSWAHL.stufe, function (w) { stufeSetzen(w, true); });
    dispatch("geckoreborn:pausiert", { tick: S.tick });
    return true;
  }

  function pauseBeenden() {
    if (S.phase !== "spiel" || !S.laeuft) return false;
    if (!S.pausiert) return true;
    S.pausiert = false;
    dom.pauseBlatt.hidden = true;
    dom.pauseKnopf.hidden = false;
    if ("ontouchstart" in window || navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches) dom.touch.hidden = false;
    aktualisiereTouchDarstellung();
    dispatch("geckoreborn:weiter", { tick: S.tick });
    return true;
  }

  /* ------------------------------------------------------------- Eingaben */
  function zielImBild(clientX, clientY, gemessen) {
    var rect = gemessen || canvas.getBoundingClientRect();
    var skala = Math.max(rect.width / sicht.b, rect.height / sicht.h);
    var ox = (rect.width - sicht.b * skala) / 2;
    var oy = (rect.height - sicht.h * skala) / 2;
    var cx = (clientX - rect.left - ox) / skala;
    var cy = (clientY - rect.top - oy) / skala;
    return {
      x: S.kamera.x + cx,
      y: S.kamera.y + cy
    };
  }

  function starteVomLager() {
    if (AUSWAHL.modus === "online") {
      if (S.online.aktiv && S.online.rolle === "guest") {
        toast("Der Host startet die nächste Runde.");
        return;
      }
      if (window.parent !== window) {
        dispatch("geckoreborn:onlineStarten", einstellungenFuerBruecke());
        return;
      }
      var ziel = window.TGNAV && TGNAV.connectorZiel ? TGNAV.connectorZiel() : new URL("../../connector/connector.html", location.href).href;
      location.href = ziel;
      return;
    }
    beginneLauf(null);
  }

  function bindeEingaben() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (dom.startEinstellungen && !dom.startEinstellungen.hidden) {
          e.preventDefault();
          setzeEinstellungenOffen(false);
          return;
        }
        if (S.phase === "spiel" && S.laeuft) {
          e.preventDefault();
          if (S.pausiert) pauseBeenden(); else pausieren();
        }
        return;
      }
      if (hatFokus()) return;
      if (!S.laeuft || S.phase !== "spiel" || S.pausiert) return;
      var k = e.key.toLowerCase();
      if (k === "w" || k === "a" || k === "s" || k === "d" || k.startsWith("arrow")) {
        S.tasten[k] = true;
        S.mausAktiv = false;
        stoppeDirekt();
        e.preventDefault();
      } else if (e.code === "Space") {
        if (!e.repeat) {
          var gestartet = aktionLokal("angriff");
          if (gestartet && schmiedeWert("aufladung") > 0) { S.ladeAktiv = true; S.lade = 0; }
        }
        e.preventDefault();
      } else if (k === "q") {
        if (!e.repeat) aktionLokal("spezial");
        e.preventDefault();
      } else if (k === "e") {
        if (!e.repeat) aktionLokal("ausweichen");
        e.preventDefault();
      }
    });
    document.addEventListener("keyup", function (e) {
      S.tasten[e.key.toLowerCase()] = false;
      if (e.code === "Space") { S.ladeAktiv = false; S.lade = 0; }
    });
    window.addEventListener("blur", function () {
      S.tasten = {};
      stoppeStick();
      stoppeDirekt();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      S.mausWelt = zielImBild(e.clientX, e.clientY);
      S.mausAktiv = true;
    });
    canvas.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") return;
      if (e.button !== 0) return;
      S.mausWelt = zielImBild(e.clientX, e.clientY);
      S.mausAktiv = true;
      if (versucheGebaeude(e.clientX, e.clientY)) { e.preventDefault(); return; }
      var gestartet = aktionLokal("angriff");
      if (gestartet && schmiedeWert("aufladung") > 0) { S.ladeAktiv = true; S.lade = 0; }
      e.preventDefault();
    });
    window.addEventListener("pointerup", function () {
      S.ladeAktiv = false;
      S.lade = 0;
    });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    if (dom.startKnopf) dom.startKnopf.addEventListener("click", function () {
      if (AUSWAHL.modus === "online") {
        if (window.parent !== window) {
          // Im Connector-Rahmen gehört der Start der Brücke: Sie kennt Raum,
          // Mitspieler und die Wahl des anderen Geräts.
          dispatch("geckoreborn:onlineStarten", einstellungenFuerBruecke());
          return;
        }
        var ziel = window.TGNAV && TGNAV.connectorZiel ? TGNAV.connectorZiel() : new URL("../../connector/connector.html", location.href).href;
        location.href = ziel;
        return;
      }
      beginneLauf(null);
    });
    if (dom.einstellungenKnopf) dom.einstellungenKnopf.addEventListener("click", function () { setzeEinstellungenOffen(true); });
    if (dom.einstellungenSchliessen) dom.einstellungenSchliessen.addEventListener("click", function () { setzeEinstellungenOffen(false); });
    if (dom.startEinstellungen) dom.startEinstellungen.addEventListener("click", function (e) {
      if (e.target === dom.startEinstellungen) setzeEinstellungenOffen(false);
    });
    if (dom.lagerKnopfStart) dom.lagerKnopfStart.addEventListener("click", function () { oeffneLager("start"); });
    if (dom.lagerKnopfOben) dom.lagerKnopfOben.addEventListener("click", function () {
      if (S.phase === "start" || S.phase === "ergebnis" || S.phase === "lager") oeffneLager(S.phase === "ergebnis" ? "ergebnis" : "start");
    });
    if (dom.vollbild) TGSpiel.vollbild.knopf(dom.vollbild, { textAn: "Vollbild beenden", textAus: "Vollbild" });

    dom.pauseKnopf.addEventListener("click", function () {
      if (S.pausiert) pauseBeenden(); else pausieren();
    });
    dom.pauseSchliessen.addEventListener("click", pauseBeenden);
    dom.pauseLagerKnopf.addEventListener("click", function () { oeffneLager("pause"); });
    dom.pauseStopKnopf.addEventListener("click", zeigeStart);

    dom.lagerStartKnopf.addEventListener("click", starteVomLager);
    dom.lagerSchliessen.addEventListener("click", lagerSchliessen);
    dom.ergebnisLagerKnopf.addEventListener("click", function () { oeffneLager("ergebnis"); });
    dom.ergebnisNochmalKnopf.addEventListener("click", starteVomLager);
    dom.ergebnisStartKnopf.addEventListener("click", zeigeStart);

    [].forEach.call(dom.lagerBlatt.querySelectorAll("[data-lager-tab]"), function (b) {
      b.addEventListener("click", function () {
        campTab = b.dataset.lagerTab;
        lagerTitelOverride = "";
        renderLager();
      });
    });
    dom.skillBaum.addEventListener("click", function (e) {
      var b = e.target.closest("[data-skill]");
      if (!b || b.disabled) return;
      kaufeSkill(b.dataset.skill);
    });
    if (dom.schmiedeListe) dom.schmiedeListe.addEventListener("click", function (e) {
      var b = e.target.closest("[data-schmiede]");
      if (!b || b.disabled) return;
      kaufeSchmiede(b.dataset.schmiede);
    });
    dom.lagerGefaehrten.addEventListener("click", function (e) {
      var v = e.target.closest("[data-gefaehrte-verbessern]");
      if (v) {
        if (v.disabled) return;
        begleiterVerbessern(v.dataset.gefaehrteVerbessern);
        return;
      }
      var b = e.target.closest("[data-gefaehrte]");
      if (!b || b.disabled) return;
      waehleBegleiter(b.dataset.gefaehrte);
    });
    if (dom.ausruestungListe) dom.ausruestungListe.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ausruestung]");
      if (!b || b.disabled) return;
      ausruestungAktion(b.dataset.ausruestung, b.dataset.aktion, b.dataset.wert);
    });

    bindeTouch();
    window.addEventListener("pageshow", function (event) {
      if (event.persisted) zeigeStart();
    });
    window.addEventListener("pagehide", function () { if (metaSchmutzig) metaSpeichern(); });
    window.addEventListener("beforeunload", function () { if (metaSchmutzig) metaSpeichern(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden && metaSchmutzig) metaSpeichern(); });
    if (window.TGStil && TGStil.beiWechsel) {
      TGStil.beiWechsel(function (wert) {
        var lokal = SHARED_STIL[wert] || "normal";
        if (lokal === AUSWAHL.stil) return;
        stilUebernehmen(lokal);
        if (startVorschau) GRAFIK.zeichneVorschau(startVorschau, lokal);
        alleWahlenBauen();
      });
    }
  }

  function kaufeSkill(id) {
    var s = SKILLS.find(function (x) { return x.id === id; });
    if (!s) return;
    var n = meta.skills[id] || 0;
    if (n >= 4) return;
    var kosten = s.kosten[n];
    if (meta.gold < kosten) { toast("Dafür fehlt Gold. Sammle mehr im Gebiet."); return; }
    meta.gold -= kosten;
    meta.skills[id] = n + 1;
    sichern();
    renderLager();
    alleWahlenBauen();
    toast(s.name + " verbessert: " + s.wert(n + 1) + ".");
  }

  /* --------------------------------------------------------------- Touch */
  function bindeTouch() {
    var feld = dom.stickFeld, nabe = dom.stickNabe;
    // Das Spielfeld ist der Standard auf dem Handy: tippen, wischen, Gegner
    // antippen. Mehrere Finger dürfen gleichzeitig bedienen.
    // Der nach einem Fingertipp synthetisierte Klick darf nicht auf den
    // gerade unter dem Finger eingeblendeten Lager-Reiter durchfallen.
    canvas.addEventListener("touchend",function(e){
      if(S.phase==="lager") e.preventDefault();
    },{passive:false});
    canvas.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      if (versucheGebaeude(e.clientX,e.clientY)) { e.preventDefault(); return; }
      if (!direkteSteuerungAktiv()) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
      feldRect = canvas.getBoundingClientRect();
      beruehreFeld(e.clientX, e.clientY, e.pointerId);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "touch" || e.pointerId !== S.wegZeiger || !direkteSteuerungAktiv()) return;
      if (S.autoZiel) return;
      e.preventDefault();
      setzeWeg(zielImBild(e.clientX, e.clientY, feldRect));
    });
    // Kein pointerleave: Mit Pointer-Capture darf der Finger über den Rand
    // gleiten, ohne dass der Gecko stehen bleibt.
    ["pointerup", "pointercancel"].forEach(function (art) {
      canvas.addEventListener(art, function (e) {
        if (e.pointerId !== S.wegZeiger) return;
        S.wegZeiger = null;
        S.autoHalten = false;
        S.autoHaltenZeit = 0;
      });
    });
    function setzeStick(clientX, clientY) {
      var r = stickRect || feld.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = (clientX - cx) / (r.width * 0.42);
      var dy = (clientY - cy) / (r.height * 0.42);
      var l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      S.stick.aktiv = true;
      S.stick.x = dx; S.stick.y = dy;
      // Nur schreiben, wenn sich sichtbar etwas ändert: Ein transform je
      // pointermove (bis 120/s) kostet auf schwachen Geräten spürbar.
      var tx = Math.round(dx * r.width * 0.28 / 2) * 2;
      var ty = Math.round(dy * r.height * 0.28 / 2) * 2;
      var tf = "translate(calc(-50% + " + tx + "px), calc(-50% + " + ty + "px))";
      if (tf !== stickLetzt) { stickLetzt = tf; nabe.style.transform = tf; }
    }
    feld.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      stoppeDirekt();
      S.stick.id = e.pointerId;
      try { feld.setPointerCapture(e.pointerId); } catch (err) {}
      stickRect = feld.getBoundingClientRect();
      setzeStick(e.clientX, e.clientY);
    });
    feld.addEventListener("pointermove", function (e) {
      if (e.pointerId !== S.stick.id || !S.stick.aktiv) return;
      e.preventDefault();
      setzeStick(e.clientX, e.clientY);
    });
    function ende(e) {
      if (S.stick.id !== e.pointerId) return;
      stoppeStick();
    }
    feld.addEventListener("pointerup", ende);
    feld.addEventListener("pointercancel", ende);
    function stoppeStick() {
      S.stick = { aktiv: false, x: 0, y: 0, id: null };
      stickRect = null;
      if (nabe && stickLetzt !== "") { stickLetzt = ""; nabe.style.transform = "translate(-50%,-50%)"; }
    }
    window.stoppeStickIntern = stoppeStick;
    dom.touchAngriff.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      var gestartet = aktionLokal("angriff");
      if (gestartet && schmiedeWert("aufladung") > 0) { S.ladeAktiv = true; S.lade = 0; }
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (art) {
      dom.touchAngriff.addEventListener(art, function () { S.ladeAktiv = false; S.lade = 0; });
    });
    dom.touchSpezial.addEventListener("pointerdown", function (e) { e.preventDefault(); aktionLokal("spezial"); });
    dom.touchAusweichen.addEventListener("pointerdown", function (e) { e.preventDefault(); aktionLokal("ausweichen"); });
    [dom.touchAngriff, dom.touchSpezial, dom.touchAusweichen].forEach(function (b) {
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });
  }
  function stoppeStick() {
    if (window.stoppeStickIntern) window.stoppeStickIntern();
    else S.stick = { aktiv: false, x: 0, y: 0, id: null };
  }

  /* --------------------------------------------------------------- API */
  function fehler(code, extra) {
    var a = { ok: false, fehler: code };
    if (extra) Object.keys(extra).forEach(function (k) { a[k] = extra[k]; });
    return a;
  }

  function pruefeDaten(daten) {
    if (daten === undefined) return {};
    if (!daten || typeof daten !== "object" || Array.isArray(daten)) return null;
    return daten;
  }

  function apiStart(konfiguration) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (S.laeuft && S.phase === "spiel") return fehler("spiel-laeuft");
    var k = konfiguration;
    if (k === undefined || k === null) k = {};
    if (!k || typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");
    var erlaubt = ["stufe", "stil", "begleiter", "online", "gebiet"];
    for (var key in k) {
      if (Object.prototype.hasOwnProperty.call(k, key) && erlaubt.indexOf(key) < 0) return fehler("unbekanntes-feld", { feld: key });
    }
    var neueStufe = AUSWAHL.stufe;
    var neuerStil = AUSWAHL.stil;
    var online = null;
    // Nur eine Stilvorgabe ist Ansicht, kein Start. Der Connector ruft
    // start({stil}) bei jeder Zustandsaktualisierung auf; ohne diese Sperre
    // begann dort ein Solo-Lauf, und der Online-Start fand ein laufendes Spiel
    // vor. Gleiche Regel wie in den übrigen 2.0-Spielen.
    var nurStil = Object.prototype.hasOwnProperty.call(k, "stil") &&
      !Object.prototype.hasOwnProperty.call(k, "stufe") &&
      !Object.prototype.hasOwnProperty.call(k, "begleiter") &&
      !Object.prototype.hasOwnProperty.call(k, "online") &&
      !Object.prototype.hasOwnProperty.call(k, "gebiet");
    if (Object.prototype.hasOwnProperty.call(k, "stufe")) {
      if (typeof k.stufe !== "string") return fehler("stufe-muss-text-sein");
      if (!STUFEN[k.stufe]) return fehler("unbekannte-stufe");
      neueStufe = k.stufe;
    }
    if (Object.prototype.hasOwnProperty.call(k, "stil")) {
      if (typeof k.stil !== "string") return fehler("stil-muss-text-sein");
      if (!STIL_NAMEN[k.stil]) return fehler("unbekannter-stil");
      neuerStil = k.stil;
    }
    var begleiterGesetzt = false;
    if (Object.prototype.hasOwnProperty.call(k, "begleiter")) {
      if (typeof k.begleiter !== "string") return fehler("begleiter-muss-text-sein");
      if (k.begleiter && !GEFAHRTEN.some(function (g) { return g.id === k.begleiter; })) return fehler("unbekannter-begleiter");
      if (k.begleiter && !gefaehrteFrei(k.begleiter)) return fehler("begleiter-nicht-freigeschaltet");
      meta.begleiter = k.begleiter;
      if (k.begleiter) meta.begleiterFrei[k.begleiter] = true;
      AUSWAHL.begleiter = meta.begleiter;
      begleiterGesetzt = true;
    }
    if (Object.prototype.hasOwnProperty.call(k, "gebiet")) {
      if (k.gebiet !== 0) return fehler("unbekanntes-gebiet");
    }
    if (Object.prototype.hasOwnProperty.call(k, "online")) {
      if (!k.online || typeof k.online !== "object" || Array.isArray(k.online)) return fehler("online-konfiguration-ungueltig");
      if (k.online.rolle !== "host" && k.online.rolle !== "guest") return fehler("online-konfiguration-ungueltig");
      var partnerSkills = null;
      if (k.online.partnerSkills && typeof k.online.partnerSkills === "object") {
        partnerSkills = {};
        ["leben", "angriff", "verteidigung", "bewegung", "beute"].forEach(function (id) {
          partnerSkills[id] = clamp(Math.floor(Number(k.online.partnerSkills[id]) || 0), 0, 4);
        });
      }
      online = {
        rolle: k.online.rolle,
        partnerName: typeof k.online.partnerName === "string" ? k.online.partnerName.slice(0, 40) : "",
        partnerBegleiter: typeof k.online.partnerBegleiter === "string" ? k.online.partnerBegleiter.slice(0, 40) : "",
        partnerSkills: partnerSkills,
        seed: Number(k.online.seed) ? Number(k.online.seed) >>> 0 : 0
      };
    }
    AUSWAHL.stufe = neueStufe;
    AUSWAHL.stil = neuerStil;
    if (online) AUSWAHL.modus = "online";
    if (begleiterGesetzt) sichern();
    stilUebernehmen(AUSWAHL.stil);
    if (nurStil) {
      return { ok: true, gestartet: false, stufe: AUSWAHL.stufe, stil: AUSWAHL.stil, begleiter: AUSWAHL.begleiter };
    }
    beginneLauf(online);
    return {
      ok: true, stufe: AUSWAHL.stufe, stil: AUSWAHL.stil, begleiter: AUSWAHL.begleiter,
      online: Boolean(online), rolle: online ? online.rolle : ""
    };
  }

  function einstellungenFuerBruecke() {
    return {
      stufe: AUSWAHL.stufe, stil: AUSWAHL.stil,
      begleiter: meta.begleiter || "",
      skills: { leben: meta.skills.leben || 0, angriff: meta.skills.angriff || 0, verteidigung: meta.skills.verteidigung || 0, bewegung: meta.skills.bewegung || 0, beute: meta.skills.beute || 0 }
    };
  }

  function apiEinstellungen() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    return kopie({
      stufen: Object.keys(STUFEN),
      stufe: AUSWAHL.stufe,
      stile: ["normal", "maedchen", "buben"],
      stil: AUSWAHL.stil,
      begleiter: meta.begleiter || "",
      begleiterStil: begleiterStil(),
      begleiterListe: GEFAHRTEN.map(function (g) {
        return { id: g.id, name: g.name, freigeschaltet: gefaehrteFrei(g.id), abStufe: g.stufe };
      }),
      modi: ["solo", "online"],
      onlineMoeglich: true,
      level: stufeVonGlut(meta.erfahrung),
      erfahrung: meta.erfahrung,
      glut: meta.glut,
      schmiede: kopie(meta.schmiede),
      ausruestung: kopie(meta.ausruestung),
      begleiterStufe: kopie(meta.begleiterStufe),
      begleiterFrei: kopie(meta.begleiterFrei),
      gebiete: GEBIETE.map(function (g) { return g.name; }),
      stufeMax: 20,
      version: VERSION
    });
  }

  function apiZustand() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    var p = S.spieler;
    var r = richtungLokal();
    if (dom.touchAngriff) dom.touchAngriff.style.setProperty("--lade", Math.round(S.lade * 100));
    var extras = S.loot.slice(0, 60).map(function (l) {
      return { x: Math.round(l.x), y: Math.round(l.y), type: l.art };
    });
    var z = {
      laeuft: Boolean(S.laeuft && S.phase === "spiel"),
      pausiert: Boolean(S.pausiert),
      tick: S.tick,
      richtung: { x: r.x, y: r.y },
      level: stufeVonGlut(meta.erfahrung),
      gebiet: S.gebiet,
      gebietName: S.welt ? S.welt.name : "Lager",
      geheim: S.geheim,
      schmiede: kopie(meta.schmiede),
      punkte: meta.glut + meta.gold,
      extras: extras,
      startbildschirm: S.phase === "start",
      phase: S.phase,
      stufe: AUSWAHL.stufe,
      stil: AUSWAHL.stil,
      zone: S.welt && p ? zoneVon(p.x, p.y) : "Lager",
      spieler: p ? { x: Math.round(p.x), y: Math.round(p.y), hp: Math.ceil(p.hp), maxHp: Math.ceil(p.maxHp), down: p.down,
        waffe: p.waffe, ruestung: p.ruestung, waffenStufe: p.waffenStufe || 0, ruestungStufe: p.ruestungStufe || 0,
        gegenstand: p.gegenstand || "", gegenstandStufe: p.gegenstandStufe || 0, begleiter: p.begleiter || "" } : null,
      partner: S.partner ? { x: Math.round(S.partner.x), y: Math.round(S.partner.y), hp: Math.ceil(S.partner.hp), down: S.partner.down, name: S.partner.name, begleiter: S.partner.begleiter || "", waffe: S.partner.waffe, ruestung: S.partner.ruestung } : null,
      meta: { glut: meta.glut, erfahrung: meta.erfahrung, gold: meta.gold, stufe: stufeVonGlut(meta.erfahrung), siege: meta.siege, laeufe: meta.laeufe, begleiter: meta.begleiter || "", skills: einstellungenFuerBruecke().skills, schmiede: kopie(meta.schmiede), ausruestung: kopie(meta.ausruestung), begleiterStufe: kopie(meta.begleiterStufe), begleiterFrei: kopie(meta.begleiterFrei), wiedergeburt: Boolean(S.wiedergeburt) },
      kills: S.kills,
      bossAktiv: Boolean(S.boss && S.boss.aktiv && !S.boss.tot),
      boss: S.boss && S.boss.aktiv && !S.boss.tot ? {
        x: Math.round(S.boss.x), y: Math.round(S.boss.y),
        hp: Math.round(S.boss.hp), maxHp: Math.round(S.boss.maxHp)
      } : null,
      sieg: Boolean(S.ergebnis && S.ergebnis.grund === "gewonnen"),
      online: { aktiv: S.online.aktiv, rolle: S.online.rolle, partner: S.online.partnerName, seed: S.online.seed }
    };
    if (S.online.aktiv && S.online.rolle === "host" && S.welt) z.stand = baueStand();
    return kopie(z);
  }

  function apiAktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string") return fehler("unbekannte-aktion");
    var d = pruefeDaten(daten);
    if (d === null) return fehler("daten-muessen-objekt-sein");
    var bekannt = ["angriff", "spezial", "ausweichen", "richtung", "pause", "weiter", "lager", "begleiter", "onlineEingabe", "onlineStand", "onlinePartnerWeg", "tick", "umgebung"];
    if (bekannt.indexOf(name) < 0) return fehler("unbekannte-aktion");
    if (name === "pause") {
      if (!S.laeuft) return fehler("spiel-laeuft-nicht");
      pausieren();
      return { ok: true, pausiert: true };
    }
    if (name === "weiter") {
      if (!S.laeuft) return fehler("spiel-laeuft-nicht");
      pauseBeenden();
      return { ok: true, pausiert: false };
    }
    if (name === "lager") {
      if (S.phase === "spiel" && S.laeuft) return fehler("aktion-nicht-erlaubt");
      oeffneLager(S.phase === "ergebnis" ? "ergebnis" : "start");
      return { ok: true };
    }
    if (name === "begleiter") {
      if (S.phase === "spiel" && S.laeuft) return fehler("aktion-nicht-erlaubt");
      var id = typeof d.id === "string" ? d.id : "";
      if (id && !GEFAHRTEN.some(function (g) { return g.id === id; })) return fehler("unbekannter-begleiter");
      if (id && !gefaehrteFrei(id)) return fehler("begleiter-nicht-freigeschaltet");
      waehleBegleiter(id);
      return { ok: true, begleiter: meta.begleiter || "" };
    }
    if (name === "richtung") {
      if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("aktion-nicht-erlaubt");
      var x = Number(d.x), y = Number(d.y);
      if (!isFinite(x) || !isFinite(y)) return fehler("aktion-nicht-erlaubt");
      S.stick = { aktiv: true, x: clamp(x, -1, 1), y: clamp(y, -1, 1), id: null };
      return { ok: true };
    }
    if (name === "onlineEingabe") {
      if (!hostEingabe(d)) return fehler("aktion-nicht-erlaubt");
      return { ok: true };
    }
    if (name === "onlineStand") {
      if (S.online.rolle !== "guest" || !standAnwenden(d.stand || d)) return fehler("aktion-nicht-erlaubt");
      return { ok: true };
    }
    if (name === "onlinePartnerWeg") {
      if (S.online.rolle !== "host") return fehler("aktion-nicht-erlaubt");
      S.partner = null;
      S.online.aktiv = false;
      S.online.partnerName = "";
      S.gefaehrten = S.gefaehrten.filter(function (g) { return g.besitzer !== null; });
      baueGefaehrten();
      dom.onlineHinweis.hidden = true;
      toast("Dein Mitspieler ist gegangen. Du kämpfst allein weiter.");
      return { ok: true };
    }
    if (name === "angriff" || name === "spezial" || name === "ausweichen") {
      if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("aktion-nicht-erlaubt");
      aktionLokal(name);
      return { ok: true };
    }
    // Nur für Prüfskripte und Bots: Bilder nachrechnen, ohne auf
    // requestAnimationFrame zu warten (im Hintergrund-Tab pausiert der Browser).
    if (name === "tick") {
      if (S.phase !== "spiel" || !S.laeuft || S.pausiert) return fehler("spiel-laeuft-nicht");
      var sekunden = Number(d.sekunden);
      if (!isFinite(sekunden) || sekunden <= 0) return fehler("sekunden-ungueltig");
      var bilder = Math.min(1200, Math.max(1, Math.round(sekunden * 60)));
      for (var bi = 0; bi < bilder; bi++) aktualisieren(1 / 60);
      return {
        ok: true, tick: S.tick,
        spieler: S.spieler ? { x: Math.round(S.spieler.x), y: Math.round(S.spieler.y), hp: Math.ceil(S.spieler.hp) } : null
      };
    }
    // Nur lesend: feste Objekte, Gegner, Welt- und Abschnittsdaten (für Prüfungen).
    if (name === "umgebung") {
      if (!S.welt || !S.spieler) return fehler("spiel-laeuft-nicht");
      var radius = clamp(Number(d.radius) || 400, 60, 1600);
      var alle = Boolean(d.alle);
      var pp = S.spieler;
      var objekte = [], nah = [];
      S.welt.objekte.forEach(function (o) {
        if (!alle && Math.hypot(o.x - pp.x, o.y - pp.y) > radius) return;
        objekte.push({
          art: o.art, x: Math.round(o.x), y: Math.round(o.y), r: Math.round(o.r),
          kollision: Math.round(o.kollision * 10) / 10, fest: Boolean(o.fest)
        });
      });
      S.gegner.forEach(function (g) {
        if (g.tot) return;
        if (!alle && Math.hypot(g.x - pp.x, g.y - pp.y) > radius) return;
        nah.push({
          id: g.id, typ: g.typ, name: g.name, x: Math.round(g.x), y: Math.round(g.y),
          hp: Math.round(g.hp), maxHp: Math.round(g.maxHp),
          schaden: Math.round(g.schaden * 10) / 10, takt: Math.round((g.takt || 1.05) * 100) / 100,
          elite: Boolean(g.elite),
          abschnitt: g.abschnitt || "",
          wahrnehmung: Math.round(g.wahrnehmung || 0),
          leinenLaenge: Math.round(g.leinenLaenge || 0),
          jagt: Boolean(g.jagt), heimKehrt: Boolean(g.heimKehrt),
          heimX: Math.round(g.heimX), heimY: Math.round(g.heimY),
          klasse: g.klasse || "", schussWeite: g.schussWeite || 0,
          schussMin: g.schussMin || 70, schussCd: Math.round((g.schussCd || 0) * 100) / 100,
          spannen: Math.round((g.spannen || 0) * 100) / 100,
          zielWinkel: Math.round((g.zielWinkel || 0) * 100) / 100
        });
      });
      var antwort = {
        ok: true,
        spieler: { x: Math.round(pp.x), y: Math.round(pp.y), r: pp.r },
        objekte: objekte, gegner: nah,
        projektile: S.projektile.map(function (p) {
          return {
            x: Math.round(p.x), y: Math.round(p.y), r: p.r, art: p.art, farbe: p.farbe || "",
            vx: Math.round(p.vx || 0), vy: Math.round(p.vy || 0),
            startX: p.startX == null ? null : Math.round(p.startX),
            startY: p.startY == null ? null : Math.round(p.startY),
            quelle: p.quelle || "", leben: Math.round((p.leben || 0) * 100) / 100
          };
        }),
        welt: {
          name: S.welt.name, breite: S.welt.breite, hoehe: S.welt.hoehe, lager: S.welt.lager,
          arena: S.welt.arena, tor: S.welt.tor, sperreX: S.welt.sperreX || 0,
          gebiet: S.gebiet, kills: S.kills, schwelle: S.schwelle,
          wegLaenge: Math.round(wegLaenge(S.welt.wegPunkte)),
          start: { x: Math.round(S.spieler.x), y: Math.round(S.spieler.y) }
        },
        sicht: { b: sicht.b, h: sicht.h },
        kamera: S.kamera ? { x: Math.round(S.kamera.x), y: Math.round(S.kamera.y) } : null,
        gebaeude: lagerGebaeude().map(function (g) {
          return { id: g.id, tab: g.tab, titel: g.titel, x: g.x, y: g.y, b: g.b, h: g.h,
            inter: g.inter, naehe: naeheGebaeude(g) };
        }),
        abschnitte: (S.welt.abschnitte || []).map(function (a) {
          return { name: a.name, t0: a.t0, t1: a.t1, x: Math.round(a.x), y: Math.round(a.y) };
        }),
        teiche: S.welt.teiche || [], lava: S.welt.lava || []
      };
      if (alle) antwort.bahn = S.welt.wegPunkte;
      return antwort;
    }
    return fehler("unbekannte-aktion");
  }

  function apiStartbildschirm() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    zeigeStart();
    return { ok: true };
  }

  function apiStop() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    zeigeStart();
    return { ok: true };
  }

  function apiPause() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!S.laeuft || S.phase !== "spiel") return fehler("spiel-laeuft-nicht");
    pausieren();
    return { ok: true, pausiert: true };
  }

  function apiResume() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!S.laeuft || S.phase !== "spiel") return fehler("spiel-laeuft-nicht");
    pauseBeenden();
    return { ok: true, pausiert: false };
  }

  function apiWhenReady() {
    if (bereit) return Promise.resolve({ ok: true, version: VERSION });
    return bereitVersprechen;
  }

  function apiBauen() {
    var api = {};
    Object.defineProperty(api, "version", { value: VERSION, enumerable: true });
    Object.defineProperty(api, "bereit", { get: function () { return bereit; }, enumerable: true });
    api.whenReady = function () { return apiWhenReady(); };
    api.start = function (k) { try { return apiStart(k); } catch (e) { return fehler("interner-fehler"); } };
    api.einstellungen = function () { try { return apiEinstellungen(); } catch (e) { return fehler("interner-fehler"); } };
    api.zustand = function () { try { return apiZustand(); } catch (e) { return fehler("interner-fehler"); } };
    api.startbildschirm = function () { try { return apiStartbildschirm(); } catch (e) { return fehler("interner-fehler"); } };
    api.stop = function () { try { return apiStop(); } catch (e) { return fehler("interner-fehler"); } };
    api.pause = function () { try { return apiPause(); } catch (e) { return fehler("interner-fehler"); } };
    api.resume = function () { try { return apiResume(); } catch (e) { return fehler("interner-fehler"); } };
    api.aktion = function (name, daten) { try { return apiAktion(name, daten); } catch (e) { return fehler("interner-fehler"); } };
    // Nur für die Brücke: der reine Stand ohne JSON-Kopie. Halbiert die Arbeit
    // pro Netzwerktakt auf dem Host.
    api.stand = function () {
      try { return (S.online.aktiv && S.online.rolle === "host" && S.welt) ? baueStand() : null; }
      catch (e) { return null; }
    };
    return Object.freeze(api);
  }

  /* --------------------------------------------------------------- Schleife */
  function setzeQualitaet(q) {
    var neu = clamp(q, 0, QUALITAET_MAX);
    if (neu === qualitaet) return;
    qualitaet = neu;
    try { localStorage.setItem("gecko-reborn-qualitaet", String(qualitaet)); } catch (e) { /* optional */ }
    passeCanvasAn();
    if (document.body) document.body.dataset.qualitaet = String(qualitaet);
  }
  // Rollendes Fenster statt aufeinanderfolgender Bilder: Auf schwachen Geräten
  // wechseln sich 16- und 33-ms-Bilder ab; „45 langsame Bilder in Folge“ wurde
  // dabei nie erreicht und die Grafik blieb auf der höchsten Stufe hängen.
  function messeBildzeit(dt) {
    if (S.phase !== "spiel" || !S.laeuft || S.pausiert) { bildFenster.n = 0; return; }
    var f = bildFenster;
    f.n++; f.summe += dt;
    if (dt > 0.024) f.langsam++;
    if (dt < 0.0185) f.schnell++;
    if (f.n < 90) return;
    var schnitt = f.summe / f.n;
    if (schnitt > 0.021 && f.langsam > f.n * 0.25 && qualitaet > 0) setzeQualitaet(qualitaet - 1);
    else if (f.n >= 180 && schnitt < 0.0178 && f.schnell > f.n * 0.92 && qualitaet < QUALITAET_MAX) setzeQualitaet(qualitaet + 1);
    f.n = 0; f.summe = 0; f.langsam = 0; f.schnell = 0;
  }

  function schleife(jetzt) {
    var dt = letzteZeit ? Math.min(0.033, (jetzt - letzteZeit) / 1000) : 0.016;
    letzteZeit = jetzt;
    try {
      if (S.phase === "spiel" && S.laeuft && !S.pausiert) {
        aktualisieren(dt);
        messeBildzeit(dt);
        zeichne(jetzt / 1000);
        aktualisiereHud(false);
      } else if (S.phase !== "spiel") {
        zeichne(jetzt / 1000);
      }
    } catch (fehler) {
      // Ein einzelner Zeichenfehler darf die Schleife nicht beenden; sonst
      // bleibt die Spielfläche dauerhaft auf der zuletzt gefüllten Farbe stehen.
      var meldung = String(fehler && fehler.message || fehler);
      if (meldung !== letzterSchleifenfehler) {
        letzterSchleifenfehler = meldung;
        console.error("Gecko Reborn: Bildschleife:", fehler);
      }
    }
    // Pausiert bleibt das letzte Bild stehen; das DOM-Blatt liegt darüber.
    window.requestAnimationFrame(schleife);
  }

  /* ---------------------------------------------------------------- Start */
  function initialisieren() {
    dom = {
      start: $("startBildschirm"), hud: $("hud"), touch: $("touchSteuerung"),
      startWerte: $("startWerte"), startStatus: $("startStatus"), startKnopf: $("startKnopf"),
      einstellungenKnopf: $("einstellungenKnopf"), startEinstellungen: $("startEinstellungen"),
      einstellungenSchliessen: $("einstellungenSchliessen"),
      modusWahl: $("modusWahl"), modusHinweis: $("modusHinweis"),
      stufenWahl: $("stufenWahl"), stufenHinweis: $("stufenHinweis"),
      stilWahl: $("stilWahl"), begleiterWahl: $("begleiterWahl"),
      pauseStufen: $("pauseStufen"), lagerStufen: $("lagerStufen"), lagerStile: $("lagerStile"),
      hudName: $("hudName"), hudStufe: $("hudStufe"), hudLebenBalken: $("hudLebenBalken"),
      hudLeben: $("hudLeben"), hudGold: $("hudGold"), hudGlut: $("hudGlut"),
      hudZone: $("hudZone"), hudGefaehrten: $("hudGefaehrten"), hudKills: $("hudKills"),
      hudQ: $("hudQ"), hudE: $("hudE"), zielText: $("zielText"),
      bossLeiste: $("bossLeiste"), bossBalken: $("bossBalken"), bossName: $("bossName"),
      onlineHinweis: $("onlineHinweis"), hinweis: $("hinweis"),
      pauseBlatt: $("pauseBlatt"), pauseSchliessen: $("pauseSchliessen"),
      pauseLagerKnopf: $("pauseLagerKnopf"), pauseStopKnopf: $("pauseStopKnopf"),
      lagerBlatt: $("lagerBlatt"), lagerText: $("lagerText"), lagerTitel: $("lagerTitel"),
      lagerStufe: $("lagerStufe"),
      lagerGlut: $("lagerGlut"), lagerGold: $("lagerGold"),
      lagerTalente: $("lagerTalente"), lagerSchmiede: $("lagerSchmiede"),
      lagerBegleiter: $("lagerBegleiter"),
      lagerEinstellungen: $("lagerEinstellungen"), skillBaum: $("skillBaum"),
      charWerte: $("charWerte"), ausruestungListe: $("ausruestungListe"),
      schmiedeListe: $("schmiedeListe"),
      lagerGefaehrten: $("lagerGefaehrten"), lagerStufenHinweis: $("lagerStufenHinweis"),
      lagerStartKnopf: $("lagerStartKnopf"), lagerSchliessen: $("lagerSchliessen"),
      lagerKnopfStart: $("lagerKnopfStart"), lagerKnopfOben: $("lagerKnopfOben"),
      ergebnisBlatt: $("ergebnisBlatt"), ergebnisMarke: $("ergebnisMarke"),
      ergebnisTitel: $("ergebnisTitel"), ergebnisText: $("ergebnisText"),
      ergebnisWerte: $("ergebnisWerte"), ergebnisLevel: $("ergebnisLevel"),
      ergebnisLagerKnopf: $("ergebnisLagerKnopf"), ergebnisNochmalKnopf: $("ergebnisNochmalKnopf"),
      ergebnisStartKnopf: $("ergebnisStartKnopf"),
      wartenBlatt: $("wartenBlatt"), wartenText: $("wartenText"),
      pauseKnopf: $("pauseKnopf"), vollbild: $("vollbildKnopf"),
      stickFeld: $("stickFeld"), stickNabe: $("stickNabe"),
      touchAngriff: $("touchAngriff"), touchSpezial: $("touchSpezial"), touchAusweichen: $("touchAusweichen"),
      touchHinweis: $("touchHinweis"), lagerTouch: $("lagerTouch"),
      startTouch: $("startTouch"), startTouchHinweis: $("startTouchHinweis")
    };
    canvas = $("feld");
    ctx = canvas.getContext("2d");
    passeCanvasAn();
    startVorschau = $("startVorschau");
    // Bestehende Spielstände (Fassung 1, 2 oder 3) werden geladen und nie
    // gelöscht. Nur der laufende Durchlauf beginnt bei jedem Start neu.
    meta = metaLaden();
    if (STUFEN[meta.stufe]) AUSWAHL.stufe = meta.stufe;
    if (STIL_NAMEN[meta.stil]) AUSWAHL.stil = meta.stil;
    AUSWAHL.begleiter = (meta.begleiter && gefaehrteFrei(meta.begleiter)) ? meta.begleiter : "";
    if (!AUSWAHL.begleiter) meta.begleiter = "";
    GRAFIK.ladeBegleiter("normal");
    try {
      if ((new URLSearchParams(location.search).get("modus") || "").toLowerCase() === "online") AUSWAHL.modus = "online";
    } catch (e) { /* Adresszeile ist optional */ }
    if (window.TGStil) {
      try {
        var lokal = TGStil.lokal(SHARED_STIL);
        if (STIL_NAMEN[lokal]) AUSWAHL.stil = lokal;
      } catch (e) { /* shared ist optional */ }
    }
    stilUebernehmen(AUSWAHL.stil);
    if (GRAFIK) GRAFIK.zeichneVorschau(startVorschau, AUSWAHL.stil);
    alleWahlenBauen();
    bindeEingaben();
    window.addEventListener("resize", function () {
      passeCanvasAn();
      if (S.phase === "spiel" && S.spieler) S.kamera = neueKameraZiel(S.spieler);
    });
    dom.hud.hidden = true;
    dom.touch.hidden = true;
    dom.pauseKnopf.hidden = true;
    dom.start.hidden = false;
    aktualisiereTouchDarstellung();
    if (S.phase === "start") {
      // Startansicht ist bereits sichtbar.
    }
    window.GeckoReborn = apiBauen();
    bereit = true;
    loeseBereit({ ok: true, version: VERSION });
    window.requestAnimationFrame(schleife);
    setTimeout(function () { dispatch("geckoreborn:bereit", { version: VERSION }); }, 0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialisieren, { once: true });
  else initialisieren();
})();
