/* Super Mario Land 2 – Spiellogik ohne DOM.
   Grundlage: Phase-7-Engine (unveränderte Physik) + belegte Kollisionen aus
   Phase 8 ($1E3E-Gatter, Röhrenfahrt $10EF) und Phase 9 ($1E7F/$1E90,
   Freistoß $144E, $A218).
   Wird im Browser von spiel.js und in Node von pruefung.js benutzt. */
(function (root) {
  'use strict';

  const W = 256, H = 48;          // Level: 256x48 Blöcke à 16 px

  /* Art-Zuordnung aus Phase 6 (bilder/arten/levelNN.png + PHASE6.md §4):
     15 und 21 zeigen dasselbe Herz (Sprite $1D) = Extraleben, 20 ist der Stern
     (Sprite $1C). Alles andere läuft, schwebt oder fällt und schadet Mario. */
  const ITEM_ART = { 15: 'herz', 21: 'herz' };
  /* Phase 97, ROM-belegt (README, Phase 91): Die Item-Posen sind die Arten
     18, 19, 20 und 25. Sie liegen schon in der Objektliste, warten aber
     unsichtbar (defeat_mode $80, Kontakt $80). Erst der Blockstoss $2F72
     (|dy| < $10, |dx| < $14) gibt sie frei; dann steigen sie 8 px auf und
     stehen still. Beim Aufnehmen setzt $2DC6 $A26C = Art − 16, $3451 deutet
     es: 18 -> 2 (Zustand 3, Feuerblume), 19 -> 3 (Zustand 2, Karotte),
     20 -> 4 (Stern), 25 -> 9 (80 Münzen). Pilz gibt es in dieser Kette
     nicht - die fruehere Pilz-Zuordnung war Nachbau. */
  const POSE_ART = {
    /* Phase 100: Art 17 ist der Pilz. Im Original steht er mit +$12 = $80
       unsichtbar im Fragezeichenblock (Emulator L01: x 680/y 440, +$12 = 80).
       Der Blockstoss setzt +$12 = $81, der Pilz steckt dann 16 px tiefer im
       Block (y 456), waechst in 15 Bildern auf y 448 heraus, laeuft 0,5 px
       je Bild nach rechts, faellt am Blockrand (y 449 -> 480) und macht beim
       Aufnehmen Mario gross (+$A26C = 1, +$A216 = 1). */
    17: { art: 'pilz', pilz: true },
    18: { art: 'blume', wirkung: 3 },
    19: { art: 'karotte', wirkung: 2 },
    20: { art: 'stern', stern: true },
    25: { art: 'muenzen', muenzen: 80 },
  };
  /* Kunstbyte platzierter Item-Objekte ($A2A9, Phase 35/37 gemessen):
     0x84 -> Art 4 (Stern), 0x88 -> Art 8 (Mondphysik, setzt im ROM Bit 2 von
     sMoonPhysics). Das Byte steht je Objekt in den Leveldaten (`art`). */
  const KUNST_ART = { 4: 'stern', 8: 'mond' };
  /* 79 = Kettenkugel (Pumpkin L07/L10, ROM $55FE): reines Hindernis, nicht
     stampfbar, haengt an fester X-Position und faehrt auf und ab. */
  const HINDERNIS_ART = { 12: 1, 23: 1, 79: 1 };   // Pflanze (stationär), Stachelblock, Kettenkugel
  /* Phase 93: belegte Plattformarten. Kontakt $20/$24 = tragen, kein Schaden.
     40/41 $58BCB/$58BBA (L5), 47/97 $58E12 (L16/L25). 102 ($6C3C) ist noch
     nicht entschluesselt und bleibt deshalb aussen vor. */
  const PLATTFORM_ART = { 40: 1, 41: 1, 47: 1, 97: 1 };
  /* Phase 133: Geschosse aus der ROM. Piranha-Feuer ist Anim 14 (Frames 22/23,
     Kacheln 205/206, 8x8); die Kanonen-Ameise schiesst Sprite $91 aus $CF11
     (sechs Teile, 16x24). Beide Werte sind aus der ROM gelesen; Tempo und
     Lebensdauer sind nicht gemessen und im Nachbau gesetzt (siehe README). */
  const SCHUSS_PIRANHA = [
    [[-8, -4, 205, 0]], [[-8, -4, 206, 0]],
  ];
  const SCHUSS_KANONE = [[
    [-24, -8, 216, 0], [-24, 0, 217, 0], [-16, -8, 218, 0],
    [-16, 0, 221, 0], [-8, -8, 220, 0], [-8, 0, 225, 32],
  ]];
  const SCHUSS_TEMPO = { piranha: 1, kanone: 2 };
  const SCHUSS_LEBEN = 240;
  let schussNr = 0;
  /* Phase 132: Die Level 6, 10, 14, 17, 20, 24 und 25 haben in den ROM-Daten
     keinen Zielblock ($4A/$4B); im Original enden sie nach dem Boss. Der
     Bossraum selbst liegt nicht in den Leveldaten (Phase 17/18: kein
     Ausloeser im ROM belegt). Der Nachbau setzt deshalb je Level einen Boss
     aus der groessten vorhandenen Gegnerfigur an das Levelende; nach drei
     Treffern endet der Abschnitt mit sieg = 'boss'. Das ist Ersatz, die
     uebrigen Level bleiben unveraendert. */
  const BOSS_LEVEL = { 6: 1, 10: 1, 14: 1, 17: 1, 20: 1, 24: 1, 25: 1 };
  const BOSS_HP = 3, BOSS_TREFFER = 40, BOSS_TOD = 70;
  /* Arten ohne gueltige Grafik (README, Phase 89/95): als Boss unbrauchbar. */
  const BOSS_OHNE_GRAFIK = { 53: 1, 62: 1, 63: 1, 81: 1, 98: 1, 99: 1 };

  const K = {};
  let daten = null, raster = null, physik = null, modus = 0;
  let mario = null, objekte = [], cam = { x: 80, y: 448 };
  /* Phase 132: eigener Boss-Slot ausserhalb der Levelobjektliste. */
  let boss = null;
  let muenzen = 0, leben = 3, zeit = 400, zeitZaehler = 0, sieg = null;
  /* Aufsteigende Muenze aus einem Block (Nachbau, 22 Bilder). */
  const muenzEffekte = [];
  let frame = 0, sprungGedrueckt = false, feuerGedrueckt = false;
  /* Phase 93: die Plattform, auf der Mario in diesem Bild steht (null = keine). */
  let marioPlattform = null;
  /* Phase 94: nur fuer QS - erzwungene Startrichtung von Art 62 (-1 = aus). */
  let p62Zwang = -1;
  let a218 = 0;                   // $A218: gegen Wand gedrückt
  let a221 = 0;                   // $A221: 0 keine, 1 Mündung abwärts, 2 Mündung aufwärts, 16/32 Fahrt
  let rohrAusRaum = false;        // Phase 108: Aufwärtsfahrt startete aus dem Geheimraum
  /* Phase 97: Wiedereinstieg nach der Glocke (Art 23). Der ROM-Handler der
     Art $17 (Tabelle $4040 in Bank 22, Eintrag $17 = $47D7) meldet beim
     Kontakt $AF26 = 2 und gibt den Slot über $72D7 frei; die Glocke ist damit
     weg. Position und Höhe halten wir hier fest - sie gilt bis zum Neuladen
     des Levels, nicht bis zum nächsten Leben. */
  let checkpoint = null;
  /* Phase 97: Stoßpunkte des laufenden Bildes ($2F72 prueft jedes Posenobjekt
     gegen den Stoßpunkt). */
  let stossPunkte = [];
  let a28a = 0;                   // $A28A: Steigungsrichtung (-1/0/+1)
  let kamZug = 0;                 // Phase 29: Kamera zieht nach (1 rechts, -1 links)
  let camY0 = 448;                // Kamera-Y aus dem Levelheader (Ruhehöhe)
  let rohrScroll = 0;             // Restbilder der Bildschirm-Rollphase
  let rohrScrollI = 0;
  let rohrGescrollt = false;
  let seiteWarte = 0;
  let fallAktiv = false;
  /* Powerup-Zustand (Phase 29): im Original $A216, bleibt erhalten.
     0 = klein, 1 = Super (Pilz), 2 = Hase/Karotte (Schweben gemessen),
     3 = weiterer Zustand (Phase 29: Blockinhalt ja, Schweben nein). */
  const POWER_MAX = 3;
  let rohrAusfahrt = false;      // Ausfahrt aus der Röhre (eigener Abstieg)         // laufender Fall (Index 24 -> 0)
  /* Phase 67: Tür/Röhre nach ROM $1C4E (Tür $50/$51) und $1C82 (Röhre
     $4C..$4F). Haelt die ROM-Werte $A460 (Animationsbild) und $A224
     (Zielwert 15/128) fest, damit sie im Zustand messbar sind. */
  let uebergang = null;
  /* Phase 68: $A26D-Marke ("in einer Roehrenkachel"), gilt nur fuer das
     laufende Bild - $1BFF loescht sie zu Beginn jeder Blockpruefung. */
  let rohrMarke = 0, rohrMarkeVor = 0;
  /* Phase 69: kurze Sperre nach einem Türwechsel (Original $A271/$A217
     verhindert den zweiten Auslöser im selben Übergang). */
  let tuerSperre = 0;
  /* Phase 75: $A217 - Sperre nach einem Türkontakt mit Powerup (Original
     setzt dort 128, $1C4E prueft $A217|$A271 vor jedem neuen Ausloeser). */
  let a217 = 0;
  /* Phase 70: Kachelspalte, an der eine Tuer kein Sprungziel gefunden hat. */
  let tuerTot = -1;
  /* Phase 70: bereits benutzte Tuerziele (Kachelspalte|Zielzeile), damit eine
     Tuer nicht immer wieder dieselbe Stelle anspringt (L32-Schleife). */
  const tuerBenutzt = new Set();
  /* Phase 70: Landekontrolle nach einem Tuersprung. Kommt Mario nicht binnen
     90 Bildern auf den Boden, wird der Sprung zurueckgenommen und die Stelle
     gesperrt (L32: Ziel y 214 ueber y 214 ohne Grund, Mario faellt aus dem
     Level und laeuft dieselbe Tuer erneut an). */
  let tuerWache = null, tuerTotX = 0;
  /* Phase 70: Tuerstellen, nach denen Mario gestorben ist, bleiben fuer den
     Rest des Levels gesperrt (L32: Tuer fuehrt ins Nichts, ohne Sperre laeuft
     er im Kreis aus Tuer, Absturz und Neustart). */
  const tuerGesperrt = new Set();
  let letzteTuer = null;
  /* Trainer-Optionen, standardmaessig aus. unendlichLeben: kein Leben abziehen,
     unverwundbar: Gegnerkontakt schadet nicht (Gruben weiterhin toedlich),
     unendlichZeit: der Zeitzaehler bleibt stehen. */
  let optionen = { unendlichLeben: false, unverwundbar: false, unendlichZeit: false };
  let letzteMeldung = [];
  let unverwundbar = 0;           // Stern: Bilder, in denen Gegner nicht schaden
  /* Phase 90: Blockstoesse aus der Disassembly ($1993/$5960/$5997).
     Typ 1/5 zerstoeren den Block (Ziel $60/$7F ab Bild 2, Ende Bild 40),
     Typ 2/3/6 huepfen (Zelle $18 ab Bild 2, Ende Bild 8) und stellen dann
     $00/$07/$03 wieder her. Liste: {c, r, typ, t}. */
  let blockAnims = [];
  /* $5AE0: Hoehe der Muenze aus einem $01-Block, 25 Werte ab Bild 1. */
  const COIN_OFFSETS_5AE0 = [-12, -16, -20, -24, -27, -30, -33, -35, -36,
    -38, -40, -41, -41, -41, -40, -38, -37, -35, -33, -30, -27, -24, -20,
    -16, -12];
  let schutz = 0;                 // Trefferbilder nach Zustandsverlust (nicht Stern)

  /* Item-Arten aus der Aufnahme-Routine $3455 (Phase 32, Bank 0):
     $A26C = Art, 1 -> $A216=1, 2 -> $A216=3, 3 -> $A216=2,
     4 -> Stern ($A271/$A272), 5 -> Extraleben ($A460=9, $A2C+1). */
  const FUND_ART = {
    1: { art: 'pilz', wirkung: 1 },
    2: { art: 'blume', wirkung: 3 },
    3: { art: 'karotte', wirkung: 2 },
    4: { art: 'stern', stern: true },
    5: { art: 'einsup', leben: true },
  };
  /* $3489: Stern setzt $A271=4 und $A272=64; $5D39 zaehlt beide als
     16-Bit-Wert jeden Bild herunter. 4*256+64 = 1088 Bilder, nicht 300. */
  const STERN_DAUER = 4 * 256 + 64;
  /* $59125: 17 Tempo-Bytes fuer die Y-Verfolgung (Boo, Art 77). Index 8 =
     neutral, 0..7 aufwaerts, 9..16 abwaerts. */
  const BOO_Y = [-3, -2, -2, -1, -2, -1, -1, 0, 0, 0, 1, 1, 2, 1, 2, 2, 3];
  /* Phase 94: Startoffsets fuer das achtfache Auftauchen, ROM $59082 (Y) und
     $5908A (X), Art 62 (Handler $5934A) und 53 ($5902D). Die Richtung ist das
     naechste freie Bit der Slot-Maske +31, gesucht ab rDIV & 7 ($59136). */
  const P62_Y = [4, -20, -32, 40, 28, 16, -44, -8];
  const P62_X = [0, -16, 24, -24, 32, -40, -16, 40];
  /* Phase 95: Grafik von Art 53/62 in Level 1-10 aus der Modus-A-Tabelle
     $C0B1 (Zeiger je Sprite, Listen mit $80 abgeschlossen). Eintrag 108 ist
     dort **leer** - der Sprite-Wert im Leveldatensatz wird also nur als
     Platzhalter gefuehrt und bei $5935F durch $70 (112) ersetzt. Werte wie
     gelesen, Vorzeichen ergaenzt; Kachel, Attribut wie in daten.js. */
  const P62_TEILE = {
    109: [[-8, -8, 227, 0], [-8, 0, 227, 32]],
    110: [[-24, -5, 176, 0], [-16, -8, 177, 0], [-16, 0, 178, 0], [-8, -8, 179, 0], [-8, 0, 180, 0]],
    111: [[-24, -5, 176, 0], [-16, -8, 181, 0], [-16, 0, 182, 0], [-8, -8, 183, 0], [-8, 0, 184, 0]],
    112: [[-24, -5, 176, 0], [-16, -8, 185, 0], [-16, 0, 186, 0], [-8, -8, 187, 0], [-8, 0, 188, 0]],
    113: [[-24, -5, 176, 0], [-16, -8, 189, 0], [-16, 0, 190, 0], [-8, -8, 191, 0], [-8, 0, 192, 0]],
  };
  /* $5B488: 22 Fallschritte (Deckenfaller, Art 64). */
  const FALL_SPEED = [0, 0, 1, 1, 1, 2, 1, 2, 2, 1, 2, 3, 2, 3, 3, 3, 2, 3, 3, 2, 3, 3];
  /* $5B4A4: 16 Aufstiegsschritte (Ruhe-Schweber, Art 67). */
  const BOUNCE_SPEED = [3, 3, 2, 3, 2, 1, 2, 2, 1, 2, 1, 1, 1, 0, 0, 0];
  /* $7488 / $74A7: zwei 13er-Kurven fuer den 32-px-Bogen von Art 87. */
  const SPEED_UP_7488 = [0, 0, 1, 1, 1, 2, 1, 2, 2, 1, 2, 3, 2];
  const SLOW_DOWN_74A7 = [3, 2, 1, 2, 2, 1, 2, 1, 1, 1, 0, 0, 0];
  /* $74A1: 19er-Kurve (18 Schritte, Summe 32 px) fuer den Floater Art 95. */
  const STEP_74A1 = [3, 2, 3, 3, 3, 2, 3, 2, 1, 2, 2, 1, 2, 1, 1, 1, 0, 0, 0];

  /* Gemessene Laufgeschwindigkeit je Art (Phase 16, PyBoy L01/L11/L15/L12/L25):
     Art 1 und 9 legen 1 px je 4 Bilder zurueck (0,25), Art 78 und 105 1 px je
     Bild (1,0); die uebrigen Laeufer 0,5 px je Bild. Alle gemessenen Laeufer
     starten nach links (Art 1, 5, 6, 9, 31, 61, 78 - Richtung je Bild geprueft). */
  /* Phase 31: Art 34 nachgemessen (L21: x 264 → 245 in 95 Bildern = 0,25
     px/Bild; zweite Messung Phase 30: 264 → 245 in 76 Bildern). */
  /* Phase 80: Hoehenkurve von Art $1F ab dem Erscheinen (Bilder 0..60,
     0 = Levelhoehe, negativ = nach oben). Gemessen an zwei L02-Instanzen
     (x 776/y 496 und x 928/y 448), Werte stimmen bis auf 1 Bild Phase. */
  const F1_DIP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    -3, -3, -5, -5, -6, -6, -8, -8, -10, -10, -11, -11, -13, -13, -14, -14,
    -15, -15, -16, -16, -16, -16, -16, -16, -16, -16, -16, -16,
    -15, -15, -14, -14, -13, -13, -11, -11, -10, -10, -8, -8, -6, -6, -5, -5,
    -3, -3, 0, 0];
  /* Phase 80: Anlauf und Fahrstrecke stehen nicht als Zahl im Zweig, sondern
     folgen aus der Messung: der Anlauf ist der erste Bildwert der Kurve
     ungleich 0 (hier Bild 13), die Fahrt ist die gemessene Strecke 776 -> 751
     (25 px) bei 1 px je zweitem Bild. */
  const F1_ANLAUF = F1_DIP.findIndex(v => v !== 0);
  const F1_STRECKE = 25;
  /* Phase 80d: Angriffsbogen, gemessen an der ersten L02-Instanz (x 776/y 496),
     sobald Mario unter dem Flieger steht: 36 px aufsteigen, zurueck, dann
     28 px unter die Levelhoehe stuerzen, danach ist der Slot leer.
     (temp/mario16/folge_2_1F200.json, Bilder 68…122, 55 Werte) */
  const F1_ANGRIFF = [0, -20, -20, -24, -24, -26, -26, -30, -30, -32, -32,
    -34, -34, -36, -36, -36, -36, -36, -36, -36, -36, -36, -36, -34, -34,
    -32, -32, -30, -30, -26, -26, -24, -24, -20, -20, -16, -16, -14, -14,
    -10, -10, -4, -4, 0, 0, 6, 6, 12, 12, 18, 18, 22, 22, 28, 28];

  /* Phase 80e: Ausloeser des Sturzflugs, in Level-X gemessen (PyBoy L02,
     temp/mario16/stop_*.json, jump_*.json, ylog.py, statelog.py). Die
     frueheren 32 px waren die Kistenbreite, nicht die Schwelle.
     Messreihen (Marios Level-X = $A227/$A228, Objekt-X = $AD00/$AD01):
     - Mario laeuft durch: Angriff bei 19 px Abstand (Bild 484, Mario-Y 463).
     - B-Taste spaet geloest (K=10): Angriff bei 23 px (Bild 507, Y 463).
     - Mario bleibt stehen und springt am Fleck: Angriff bei 6, 0 und -9 px.
     - Mario bleibt auf dem Boden stehen (dx 6/9/14/19): nie ein Angriff.
     - Mario springt auf der hoeheren Kante (Y 420…423, dy 73…85): nie,
       obwohl dx 12…23 - die Hoehe entscheidet, nicht der Abstand.
     Die $1F-Kiste ist y 0…16 (16x16, daten.js); Marios Fuesse liegen bei
     mario.y+30 (Sprite 16x24 ab y+6). Getroffen wird also nur, wenn die
     Fuesse im 8-px-Band direkt ueber der Kistenoberkante stehen
     (Angriff: Fuesse 493 bei Objekt-Y 496; Stand: 498; hohe Kante: 450). */
  const F1_TRIGGER_DX = 24;      // |Objekt-X - Mario-X| in Level-Pixeln
  const F1_TRIGGER_BAND = 8;     // Fuesse bis 8 px ueber der Oberkante

  /* Phase 80f: Ruhephase und weitere Tauchfluege, in L02 gemessen
     (temp/mario16/seg.py, lang3.py, spaet3.py; zwei Laeufe mit Mario weit
     weg und nah liefern dieselben Grenzen - Mario bestimmt die Ruhe nicht).
     Kette ab dem Ende des ersten Tauchflugs:
       Ruhe 70 Bilder (ph3)  -> nur hier ist der Angriff ausloesbar
       Tauchflug 64 Bilder, x -24 (ph1, b547..610)
       Ruhe 72 Bilder (ph4, b611..682)
       Tauchflug 64 Bilder, x +24 (ph2, b683..746)
       danach Ruhe ohne Ende (ph4, b747..2599 unveraendert).
     In der zweiten und dritten Ruhe springt Mario bei dx -20 bzw. 13 und
     Fuessen 492/495 ohne jede Wirkung: Art bleibt $1F. Der zweite und
     dritte Tauchflug haben 17 Bilder Vorlauf, dann dieselbe Kurve wie
     F1_DIP ab dem Anlauf (47 Werte). */
  const F1_RUHE1 = 70;
  const F1_RUHE2 = 72;
  const F1_DIP2 = new Array(17).fill(0).concat(F1_DIP.slice(F1_ANLAUF));

  /* Phase 79: Tempo je Art in allen Leveln am Original gemessen
     (temp/mario16/tempo_art.py, Slots $AD00, 1400 Bilder je Level,
     Schrittweiten gezaehlt). Die frueheren Werte 0,5 als Standard waren
     fuer mehrere Arten doppelt zu schnell:
       0x1F  1 px in 27 % der Bilder  = 0,25  (L02)
       0x39  1 px in 27 %             = 0,25  (L18)
       0x41  1 px in 25 %             = 0,25  (L04)
       0x53  1 px in 23 %             = 0,25  (L07, L13; 85 px in 354 B)
       0x03  3 px in 49 %             = 1,5   (L11, L16)
       0x0E  2 px in 49 %             = 1,0   (L22) */
  const OBJEKT_TEMPO = {
    1: 0.25, 3: 1.5, 5: 0.4, 9: 0.25, 14: 1.0, 34: 0.25,
    57: 0.25, 65: 0.25, 78: 1, 83: 0.25, 105: 1,
  };
  /* Schluessel oben sind DEZIMAL (Art-Byte): 3 = $03, 14 = $0E, 31 = $1F,
     57 = $39, 65 = $41, 83 = $53. */
  const OBJEKT_TEMPO_STD = 0.5;
  /* Arten, deren Hoehe im Original exakt feststeht: y bleibt auf der
     Levelhoehe, das Objekt wird jeden Bild wieder dorthin gesetzt. Phase 86,
     Originalmessung L11 (PyBoy, 4000 Bilder): $3E haelt x und y ueber je
     3888 Bilder (Slot 1 x 312/y 584, Slot 2 360/360, Slot 5 408/376), $50
     ebenso (408/176). Der Nachbau zog vorher mit der Schwebebewegung
     +-0,4 px/Bild davon (31 px in 100 Bildern). Neue gemessene Arten kommen
     hier mit einem Schluessel dazu. */
  const OBJEKT_FEST = { 0x3E: 1, 0x50: 1 };
  /* Phase 31, Original Bank 2 $4C31 (Erzeugen) und $42D5 (Entfernen):
     Ein Objekt kommt in den Speicher, sobald seine Level-X die Kamera + 112 px
     erreicht – das ist Bild-X 192, also 32 px rechts der Bildkante. Gemessen
     mit der Objekttabelle $AD00: L01 Art 9 bei 145 px vor Mario, L02 Art 20
     144, L12 Art 77 145, L21 Art 34 145 (jeweils obj − cam = 111…112).
     Entfernt wird bei Kamera ± 160 px ($42D5) und Kamera-Y ± 160 px; beim
     Wiederkommen setzt $4CE9 den Listeneintrag zurück, das Objekt startet
     wieder auf seiner Levelposition (L12 Art 77: weg bei 304, wieder bei 328). */
  const OBJEKT_SPAWN_VOR = 112;   // Kamera + 112 = Bild-X 192
  const OBJEKT_ENTFERN = 160;     // Kamera ± 160 = Bild-X 240 bzw. −80

  /* ---------- Karte ---------- */
  function blockId(px, py) {
    const col = (px - 8) >> 4, row = (py - 16) >> 4;
    if (col < 0 || col >= W || row < 0 || row >= H) return 0x60;
    return raster[row * W + col];
  }
  /* Phase 41c: Objektkoordinaten der ROM (Slot-X/Y) sind Level-Pixel, und
     die Blockebene liegt 1:1 als 48 Reihen x 256 Spalten im Raster (L01
     byteweise gegen die Originalkopie $B000…$DFFF geprueft: 12288/12288
     gleich). Die Objektproben lesen deshalb ohne den -8/-16-Versatz von
     blockId, der zu Marios Zeichenanker gehoert. */
  function blockIdRom(px, py) {
    const col = px >> 4, row = py >> 4;
    if (col < 0 || col >= W || row < 0 || row >= H) return 0x60;
    return raster[row * W + col];
  }
  function setBlock(col, row, id) {
    if (col >= 0 && col < W && row >= 0 && row < H) raster[row * W + col] = id;
  }
  /* Phase 73: $50/$51 ($1EFA: cp $48, aber bitweise $FE) sind der Boden von
     L32 - im Original steht Mario dort ueber 100 Bilder (y 239…273, PyBoy),
     im Nachbau fiel er durch die Reihe bis y 762. Sie zaehlen daher als
     fester Grund (Bodenprobe, Landeziel, Sprungziel), bleiben aber Tuere. */
  const fest = id => id < 0x48 || id === 0x50 || id === 0x51;
  /* Phase 74: Tuertakt, bildgenau in L31 und L32 gemessen (PyBoy,
     temp/phase59/tuer_takt.py). Ab $A224 = FF vergehen 24 Bilder ohne
     Bewegung, dann steigt Mario 24 Bilder (36 px, Schritt 3 -> 1 px),
     24 Bilder still, dann faellt er 31 Bilder (57 px, 1 -> 3 px); bei Bild
     104 springt das Bild um 253 px nach oben. Unter dem Strich 232 px
     (L31 520 -> 288, L32 264 -> 32). Werte sind y-Aenderungen je Bild. */
  const TUER_TAKT = [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    -3, -3, -3, -2, -2, -3, -2, -2, -2, -2, -1, -2, -1, -1, -1, -1, -1, -1, 0, -1, 0, -1, 0, -1,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 2, 1, 2, 2, 2, 2, 3, 2, 2, 3, 3, 3,
    3, 3, 3, 3, 3, 3, 3];
  /* Phase 50: Nur die gemessene Landestelle traegt. Bei x 233/y 532
     prueft bodenTest x+12=245 (Spalte 14) und x+20=253 (Spalte 15) in
     Zeile 35; dort steht in L05 genau eine 0x62 auf (15,35). Alle anderen
     238 Wolkenzellen 0x61/0x62 bleiben Deko und damit begehbar. */
  const L05_LANDUNG = new Set(['15,35']);
  function festAt(id, px, py) {
    if (id < 0x48) return true;
    if (!daten || daten.level !== 5 || (id !== 0x61 && id !== 0x62)) return false;
    return L05_LANDUNG.has(((px - 8) >> 4) + ',' + ((py - 16) >> 4));
  }
  // Wand/Decke; Steigungen ($04/$05) sind begehbar (Phase 8: Mario laeuft
  // ueber den Streifen, dx +0,5 px/Bild, kein Blockieren)
  const wand = id => id < 0x38 && id !== 0x04 && id !== 0x05;
  const einweg = id => id >= 0x38 && id <= 0x46;

  /* ---------- Kollision nach Phase 8/9 ---------- */

  // $1E3E: Bodentest nur, wenn ((y-4) & $0F) < 5 (Phase 8, gemessen)
  function bodenTest(x, y) {
    if (((y - 4) & 0x0F) >= 5) return false;
    return festAt(blockId(x + 12, y + 44), x + 12, y + 44) ||
           festAt(blockId(x + 20, y + 44), x + 20, y + 44);
  }

  // $1E7F (kante=0, x+11) / $1E90 (kante=1, x+20), je y+20/32/40
  function wandProbe(x, y, kante) {
    const px = kante ? x + 20 : x + 11;
    for (const yy of [y + 20, y + 32, y + 40]) {
      if (wand(blockId(px, yy))) return blockId(px, yy);
    }
    return 0;
  }

  // $1E01: Kopf/Decke
  function deckenTest(x, y) {
    const i = blockId(x + 16, y + 28);
    return i === 0x7E || wand(i);
  }

  /* ---------- Laden ---------- */
  K.init = function (levelDaten, physikDaten, rasterBytes) {
    /* Phase 70: Tür-Gedächtnis gehört zum Level, nicht zum Leben - erst hier
       zurücksetzen (in neustart() würde es bei jedem Tod geleert und die
       L32-Sperre liefe ins Leere). */
    tuerGesperrt.clear(); tuerBenutzt.clear(); letzteTuer = null;
    checkpoint = null;              // Phase 97: Glocke gilt je Level
    daten = levelDaten;
    physik = physikDaten;
    raster = new Uint8Array(rasterBytes);
    K._rasterStart = new Uint8Array(rasterBytes);
    modus = daten.modus | 0;
    objekte = daten.objekte.map(o => {
      const kunst = (o.art | 0) >= 0x80 ? (o.art & 0x7F) : 0;
      const kunstArt = KUNST_ART[kunst] || null;
      const pose = POSE_ART[o.kind] || null;
      const artName = pose ? pose.art : (kunstArt || ITEM_ART[o.kind] || null);
      const klasse = pose ? 'pose' : (artName ? 'item' : (PLATTFORM_ART[o.kind] ? 'plattform'
        : (HINDERNIS_ART[o.kind] ? 'hindernis' : 'gegner')));
      const laeuft = klasse === 'gegner' && String(o.muster || '').indexOf('Läufer') >= 0;
      const box0 = boxFuer(o);
      return {
        ...o, kind0: o.kind, box0, yVersatz: yVersatz(o.kind), artName,
        /* Posen warten unsichtbar, bis ein Blockstoss sie freigibt. */
        pose: !!pose, versteckt: !!pose, poseZustand: 0, poseT: 0,
        /* Deko ist nur der L05-0x5D-Effekt ohne Status $4D; L22 hat bei
           y 464…656 durchgehend aktive 0x5D-Effekte. Art 17 (Pilz-Pose) und
           Art 21 (zweites Herz) sind Items – als Deko waren sie unaufnehmbar. */
        deko: daten.level === 5 && o.kind === 93 && o.y < 600,
        x0: o.x, y0: o.y,
        vx: laeuft ? -(OBJEKT_TEMPO[o.kind] || OBJEKT_TEMPO_STD) : 0,
        vx0: laeuft ? -(OBJEKT_TEMPO[o.kind] || OBJEKT_TEMPO_STD) : 0,
        besiegt: false,
        verwandelt: 0, verwandelT: 0, wx0: 0, wy0: 0,
        /* Phase 49: Panzer (Art 2 nach dem Stampfer). Nur diese Objekte
           lassen sich mit B aufnehmen und tragen; der Art-2-Bogen nach dem
           Seitenkontakt (verwandelt) bleibt davon getrennt. */
        panzer: false, getragen: false, fliegt: false, kontaktTod: false,
        kante: 0,                       // Sperre nach einer Kantenumkehr (Bilder)
        /* Im Original sind nur Objekte im Speicher, die der Bildschirm
           erreicht: Spawn bei Kamera+112 (Phase 41 gemessen), Entfernen bei
           Kamera +/- 160 ($42D5). */
        aktiv: false, verbraucht: false, jemals: false,
        /* Läufer stehen nach dem Erscheinen noch still und laufen erst am
           Bildrand los (Messung L1: 20-30 Bilder Verzögerung bei ~1,1 px/Bild
           Kameratempo = rund 24 px vor Kamera+224). */
        weckt: false,
        tot: false, box: { ...box0 }, klasse,
        /* Phase 40: -1 = Grundausrichtung der ROM-Kacheln (nach links),
           +1 = gespiegelt (nach rechts). Messung L01 Art 1: die Teile aus
           $C0B1 zeigen ungespiegelt nach links; die ROM dreht das ganze
           Sprite ueber $FFDD Bit 5 ($73C6). */
        art: artName, richtung: -1,
      };
    });
    /* Phase 100: Ein Levelstart beginnt klein (Original $A216 = 0). Der
       Zustand aus einem früheren Lauf darf nicht mitkommen - sonst startet
       der Nachbau groß, ohne dass ein Pilz aufgenommen wurde. */
    /* Phase 132: Bosslevel bekommen ihren Boss ans Levelende. */
    boss = BOSS_LEVEL[daten.level] ? bossBauen() : null;
    if (mario) mario.power = 0;
    neustart(true);
    return K.state();
  };

  /* Phase 41b, ROM: die Trefferbox steht je Animationsframe in $4737
     (Level < 10; $4935 ab Level 10), Index = $FFDB (Mapping) mal 2, danach
     4 Byte nach $FFE3…$FFE6 = Slot+19…+22 ($81CF, gelesen in home $3007).
     Im Original gemessen (L01) an Art 9 und Art 1, je Bild:
     +19…+22 = F3 FD FA 06 = X −13…−3, Y −6…+6 (10 × 12 px).
     o.y ist im Nachbau dieselbe Slot-Y wie im Original (die Zeichnung setzt
     erst beim Malen +16 dazu), die Box gehoert deshalb unveraendert auf
     y −6 … +6. Der fruehere Wert y + 10 stammte aus einem doppelt gezaehlten
     Anker und lag 16 px zu tief: Mario lief durch Gegner, der Feuerball
     flog unter ihnen durch (Phase 58). */
  const ROM_BOX = {
    /* Phase 61: zurueck auf den ROM-Wert -6..+6. Art 1 wird bei o.y 448
       von 441 bis 465 gemalt, die Box 442..454 sitzt also auf dem oberen
       Koerper und deckt sich mit der Sprite-Oberkante - genau das braucht
       der Stampfer. Die Verschiebung auf +2 (Phase 60) machte den
       Feuerballtreffer moeglich, verschob aber den Stampfer um 8 px nach
       unten; der Ball trifft mit -6 auf kurze Distanz (siehe README). */
    /* Phase 84: Nach Phase 82 wird das Sprite ohne den frueheren +16-Anker
       gemalt (o.y−16 … o.y). Die Box war beim Umstellen mitgewandert (-22)
       und sass damit 16 px ueber dem Koerper: Mario lief durch Gegner
       hindurch, nur ein Treffer 16 px ueber dem Kopf wurde gezaehlt.
       Zurueck auf den gemessenen ROM-Wert −6 … +6 (L01, $81CF). */
    1: { x: -13, y: -6, w: 10, h: 12 },
    2: { x: -13, y: -6, w: 10, h: 12 },
    9: { x: -13, y: -6, w: 10, h: 12 },
    10: { x: 0, y: 0, w: 0, h: 0 },
  };
  /* Phase 82: Nachmessung ueber alle 32 Level (rom_offset_alle.py, 17 Arten,
     u. a. $01, $08, $09, $0C, $11, $20, $4D, $55, $56, $57) ergab fuer jede
     Art Versatz 0: Die Sprite-Oberkante liegt exakt auf Slot-Y + Teile-dy.
     Das frueher pauschale +16 stammte aus Phase 41, wo bei Art 1 die dritte
     Kachelzeile (441) als Oberkante gelesen wurde; die Oberkante liegt aber
     bei 425 (Bild im Original geprueft: Gegner steht auf den Bloecken, Ober-
     kante der Bloecke = 448 = Slot-Y). Mit +16 sanken alle Gegner 16 px in
     den Boden und ihre Proben lagen unter der Erdzeile. Die Tabelle bleibt
     fuer belegte Ausnahmen; ohne Eintrag gilt 0. */
  /* Phase 89: Die Zeichnung setzt die Teile mit Slot-Y + dy. Ueber alle Level
     gemessen (Levelraster in ROM-Adressierung, Slot-Y und Unterkante der
     Teile) liegt der Fuß bei den normalen Läufern bereits auf dem Grund:
     Art 1 71/71 mit -1 px, Art 9 54/55 mit 0 px, Art 8 13/19 mit 0 px,
     Art 32 12/12 und Art 84 8/8 mit 0 px. Nur die folgenden Arten brauchen
     einen eigenen, aus ihren Levelpositionen gemessenen Versatz; Flieger
     (0x1F), Schweber und Sonderzweige bleiben unveraendert. */
  const Y_VERSATZ = {
    /* Nur Art 91 ("Verfolger/Läufer", L18 x 600…2712, y 320) hat in allen
       zehn Vorkommen denselben, aus Raster und Teile-Unterkante gemessenen
       Versatz von 80 px. Ohne ihn stand die Figur 80 px über dem Grund. */
    91: 80,
  };
  function yVersatz(kind) {
    return Y_VERSATZ[kind] !== undefined ? Y_VERSATZ[kind] : 0;
  }
  /* Probenhoehen in der Wandprobe: wie seit Phase 41 (Box+12/Box+20/Boxende-4),
     aber auf den Koerper begrenzt. Kleine Arten (8–16 px hoch) hatten mit den
     alten Hoehen ihre Proben unter dem Boden und sahen keine Wand. */
  function objektProbenY(o) {
    const b = o.box;
    const unten = b.y + b.h - 2;
    return [Math.min(b.y + 12, unten), Math.min(b.y + 20, unten),
      Math.min(b.y + b.h - 4, unten)];
  }
  /* Phase 42, Original L01 (messen42.py): der Art-2-Bogen nach dem
     Seitenkontakt, Bild fuer Bild aus dem Slot gelesen. Start bei
     (600,448); X -0,5 px/Bild, Y +0/-3/-6/... bis 424, dann zurueck bis
     485. Die Werte sind Relativoffsets zum Trefferpunkt. */
  const ART2_X = [0,0,0,-1,-1,-2,-2,-3,-3,-4,-4,-5,-5,-6,-6,-7,-7,-8,-8,-9,-9,-10,-10,-11,-11,-12,-12,-13,-13,-14,-14,-15,-15,-16,-16,-17,-17,-18,-18,-19,-19,-20,-20,-21,-21,-22,-22,-23,-23,-24,-24,-25,-25,-26,-26,-27,-27,-28,-28,-29,-29,-30,-30,-31,-31,-32,-32,-33,-33,-34,-34,-35,-35,-36,-36,-37,-37,-38,-38,-39,-39,-40,-40,-41,-41,-42,-42,-43];
  const ART2_Y = [0,0,0,-3,-3,-6,-6,-8,-8,-11,-11,-13,-13,-14,-14,-16,-16,-18,-18,-19,-19,-21,-21,-22,-22,-23,-23,-24,-24,-24,-24,-24,-24,-24,-24,-24,-24,-23,-23,-22,-22,-21,-21,-19,-19,-18,-18,-16,-16,-14,-14,-13,-13,-11,-11,-8,-8,-6,-6,-3,-3,0,0,3,3,5,5,8,8,11,11,13,13,16,16,19,19,22,22,25,25,28,28,31,31,34,34,37];
  /* Phase 45, ROM $31D1/$315C: Kontakt mit Art 9/34/77 setzt $A224=255
     und $A201=95. Die Bewegung kommt aus MarioSpeedTableDead ($31EF),
     96 Werte; 95..72 = 0 (24 Bilder Stillstand), 71..48 = aufwaerts
     (Summe 36 px), 47..0 = rueckwaerts (Summe 36 px). Gemessen L01
     468->432->468, L12 452->416->452, L21 148->112->148. */
  const KONTAKT_V = [
    3,3,3,2,2,3,2,2,2,2,1,2,1,1,1,1,
    1,1,0,1,0,1,0,1,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
    -1,0,-1,0,-1,0,-1,-1,-1,-1,-1,-1,-2,-1,-2,-2,
    -2,-2,-3,-2,-2,-3,-3,-3,0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
  ];
  /* Phase 95: Koerper $5902D fuer Art 53 ($5902D) und Art 62 ($5934A) in
     Level 1-10. Beide Eintraege springen in denselben Zustandsbaum; nur das
     Zustand-3-Ende unterscheidet sich (Sprite $70/112 bei Art 62 mit 48
     Bildern, $6E/110 bei Art 53 mit 24). Der Slot laeuft in jedem zweiten
     Bild. Die Grafik kommt aus $C0B1: Zustand 3 wechselt 108/109 (108 ist
     leer), Zustand 4 wechselt 112/113 bzw. 110/111. */
  function p62Grafik(o) {
    const z = o.p62Zustand | 0;
    let spr;
    if (z === 3) spr = 108 ^ ((frame >> 3) & 1);
    else if (z === 4) spr = (o.p62Sprung | 0) ^ ((frame >> 2) & 1);
    else return;
    o.sprite = spr;
    o.teile = P62_TEILE[spr] || [];
    if (z === 4 && o.teile.length) {
      const b = boxAusTeile(o.teile, yVersatz(o.kind));
      o.box = { ...b };
    }
  }
  function p62Koerper(o) {
    if ((frame & 1) !== 0) return;
    if (o.p62Zustand === undefined) {
      /* Der QS-Zwang gilt nur fuer Art 62; Art 53 verbraucht ihn nicht. */
      const d = (o.kind === 62 && p62Zwang >= 0) ? (p62Zwang & 7) : (frame & 7);
      if (o.kind === 62) p62Zwang = -1;
      o.p62Richtung = d;
      o.p62Maske = 1 << d;
      o.x += P62_X[d];
      o.y += P62_Y[d];
      o.p62Zustand = 3;
      o.p62Timer = o.kind === 62 ? 48 : 24;
      o.p62Leg = 8;
      o.p62Sprung = o.kind === 62 ? 112 : 110;
      o.richtung = -1;
    } else if (o.p62Zustand === 3) {
      o.p62Timer--;
      if (o.p62Timer <= 0) { o.p62Zustand = 4; o.p62Timer = o.kind === 62 ? 48 : 24; }
    } else if (o.p62Zustand === 4) {
      o.p62Timer--;
      if (o.p62Timer <= 0) {
        o.p62Zustand = mario.x > o.x ? 2 : 1;
        o.p62Leg = 8;
        o.richtung = o.p62Zustand === 2 ? 1 : -1;
      }
    } else if ((frame & 3) === 0) {
      if (mario.y < o.y) { if (o.p62Leg !== 0) o.p62Leg--; }
      else if (o.p62Leg !== 16) o.p62Leg++;
      const dy = BOO_Y[o.p62Leg];
      o.y += dy;
      o.x += (o.p62Zustand === 1 ? -1 : 1) * (3 - Math.abs(dy));
      o.p62Zustand = mario.x > o.x ? 2 : 1;
      o.richtung = o.p62Zustand === 2 ? 1 : -1;
    }
    p62Grafik(o);
  }
  function boxFuer(o) {
    const b = ROM_BOX[o.kind];
    const v = yVersatz(o.kind);
    if (!b || o.kind === 2 || o.kind === 9) return boxAusTeile(o.teile, v);
    /* Phase 156: Die gemessenen ROM-Masse (−13/−6, 10 × 12) stammen aus der
       Slot-Y der Originalmessung, in der die Figur 16 px tiefer gezeichnet
       wurde. Die Zeichnung setzt seit Phase 82 nur Slot-Y + Teile-dy; die
       Box −6…+6 lag dadurch 16 px (Art 1) bzw. 10 px (Art 9/2, 16 px hoch)
       unter dem Koerper und ragte unter den Fuessen in den Boden (Art 9:
       Figur 480…496, Box 490…502). Mario musste erst 10 px in die Figur
       hineinlaufen, der Stampfer traf nur den unteren Rand. Art 9 und der
       Panzer (Art 2) nehmen darum wie alle anderen Arten die Ausdehnung
       ihrer gemalten        Kacheln; Art 1 behaelt den gemessenen ROM-Wert (die
       Seitenkontakt-Folge in L01 haengt daran), Art 10 die Nullbox. */
    return { x: b.x, y: b.y + v, w: b.w, h: b.h };
  }

  /* Phase 156: Panzer-Nahprobe und Aufnehmen an einer Stelle, damit der
     ruhende und der rollende Panzer gleich reagieren. */
  function panzerNah(o) {
    const nahDx = Math.abs((mario.x + 8) - (o.x + 2));
    const nahDy = Math.abs((mario.y + 30) - (o.y + 10));
    return kollision(o) || (nahDx < 20 && nahDy < 22);
  }
  function panzerAufnehmen(o) {
    mario.traegt = o;
    o.getragen = true;
    o.fliegt = false; o.rollt = false;
    o.vx = 0; o.vy = 0;
    /* Phase 156: Ein Panzer, den die Objektverwaltung schon abgemeldet
       hatte, wurde beim Aufnehmen sofort wieder fallen gelassen
       (`!o.aktiv` in der Tragepruefung). Er ist sichtbar in der Hand und
       bleibt darum aktiv. */
    o.aktiv = true;
    o.x = mario.x + 7;
    o.y = mario.y - 1;
    letzteMeldung.push('panzer');
  }
  function panzerGegner(o) {
    for (const g of objekte) {
      if (g === o || g.tot || g.panzer || g.klasse !== 'gegner') continue;
      const ax = o.x + o.box.x, ay = o.y + o.box.y;
      const gx = g.x + g.box.x, gy = g.y + g.box.y;
      if (ax < gx + g.box.w && ax + o.box.w > gx && ay < gy + g.box.h && ay + o.box.h > gy) {
        toete(g); letzteMeldung.push('gegner');
      }
    }
  }

  function boxAusTeile(teile, versatz) {
    let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
    for (const [dy, dx] of teile) {
      const sy = dy > 127 ? dy - 256 : dy, sx = dx > 127 ? dx - 256 : dx;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx + 8); y1 = Math.max(y1, sy + 8);
    }
    if (x1 < 0) return { x: 0, y: 0, w: 16, h: 16 };
    /* Phase 41: die Teile der ROM-Mapping-Tabellen haengen am Anker +16 (OAM
       zeichnet 16 px tiefer). Art 1 (y 448): Teile y -23…+1, mit Anker also
       441…465 – die Fuesse liegen auf der Kachelreihe 28 (y 464…479), auf der
       im Original ab x 576 der Boden fehlt (Block $60 statt $00) und die
       Figur deshalb bei x 575 dreht. Ohne den Anker lagen alle Proben eine
       Kachel zu hoch, Gegner standen sichtbar ueber ihrem Grund. */
    return { x: x0, y: y0 + (versatz === undefined ? 16 : versatz), w: x1 - x0, h: y1 - y0 };
  }

  /* Phase 41, Originalmessung L01 (Slots $AD00, Liste $AB06): der Spawn
     greift genau bei Level-X = Kamera + 112 (Art 9 f287: Mario 327, Kamera
     360, x 472; Art 1 f396: Mario 439, Kamera 472, x 584). Nach dem
     Verlassen des Bildes setzt das Original Byte +2 des Listeneintrags auf
     2 – das Objekt ist verbraucht und kommt auch beim Zuruecklaufen nicht
     wieder (gemessen: Art 9 und Art 1 kehrten nicht zurueck). Objekte, die
     sich selbst entfernen (Art 17 setzt seinen Eintrag auf 0 zurueck),
     duerfen erneut erscheinen, aber nur wenn das Fenster von vorn wieder
     erreicht wird (gemessen: Art 17 kam erst beim Zuruecklaufen wieder). */
  function abmelden(o, weg) {
    if (weg) o.verbraucht = true;
    if (o.getragen && mario && mario.traegt === o) mario.traegt = null;
    o.panzer = false; o.getragen = false; o.fliegt = false; o.rollt = false; o.schutzT = 0;
    o.tot = false; o.aktiv = false; o.weckt = false; o.fern = false;
    o.wach = false; o.phase = 0; o.phaseT = 0;
    o.lauf = 0; o.animT = 0; o.richtung = -1; o.stroke = 0;
    o.ketteT = 0; o.verschoben = false;
    o.fallT = 0;                       // Phase 104: Fallzaehler Art 9
    o.verwandelt = 0; o.verwandelT = 0;
    o.x = o.x0; o.y = o.y0; o.vx = o.vx0 || 0; o.vy = 0;
    o.f1T = 0; o.f1T0 = null;          // Flieger $1F beginnt neu bei Bild 0
    o.f41T = 0; o.f41R = 0;            // $41/$53 ebenfalls
    /* Phase 94: Art 62 beginnt beim Wiedereintritt wieder in Zustand 0
       ($4CE9 setzt den Slot auf die Leveldaten zurueck). */
    o.p62Zustand = undefined; o.p62Timer = 0; o.p62Leg = 0;
    o.p62Richtung = 0; o.p62Maske = 0;
    o.hpZustand = undefined; o.hpSpanne = 0; o.hpLeg = 0;
    o.caZustand = undefined; o.caBudget = 0; o.caTimer = 0; o.caPhase = 0; o.caMerker = 0;
    o.wbZustand = undefined; o.wbLeg = 0; o.wbSpanne = 0;
    o.pdZustand = undefined; o.pdPhase = 0;
  }
  /* Phase 162: "Nicht sichtbar" ist kein "geloescht". Ein Objekt, das den
     sichtbaren Bereich verlaesst, schlaeft an seiner Weltposition weiter
     (fern) - ohne Positionsreset und ohne das Byte +2 zu verbrauchen. Es wird
     geweckt, sobald die Kamera wieder in seine Naehe kommt. Vorher setzte
     abmelden() es auf die Levelposition zurueck (Panzer im Fall: Teleport) oder
     verbrauchte es ganz (Koopa lief aus dem Bild und war fuer immer weg). */
  const FERN_WECK = OBJEKT_ENTFERN - 16;
  function einfrieren(o) {
    if (o.getragen && mario && mario.traegt === o) mario.traegt = null;
    o.getragen = false;
    o.fern = true; o.aktiv = false;
  }
  function toete(o) { o.besiegt = true; o.tot = true; }

  /* Phase 133: Geschoss anlegen. Hoechstens sechs gleichzeitig, damit die
     Objektliste nicht volllaeuft. */
  function schuss(art, x, y, vx, vy) {
    const anzahl = objekte.filter(o => o.klasse === 'geschoss' && !o.tot).length;
    if (anzahl >= 6) return null;
    const teile = art === 'kanone' ? SCHUSS_KANONE[0] : SCHUSS_PIRANHA[0];
    const box = boxAusTeile(teile, 0);
    const g = {
      x, y, x0: x, y0: y, vx, vy: vy || 0, teile, box, box0: { ...box },
      klasse: 'geschoss', art: 'schuss', schussArt: art, kind: -2, gid: ++schussNr,
      richtung: vx < 0 ? -1 : 1, animT: 0, leben: SCHUSS_LEBEN,
      tot: false, aktiv: true, verbraucht: false, jemals: true,
      besiegt: false, yVersatz: 0, pose: false, versteckt: false, deko: false,
      panzer: false, getragen: false, fliegt: false, rollt: false,
      verwandelt: 0, verwandeltT: 0,
    };
    objekte.push(g);
    return g;
  }

  /* Phase 132: Platz fuer den Boss am Levelende - die rechte Stelle mit
     tragendem Grund und 48 px Luft darueber. Ohne Fund (z. B. Mondlevel)
     schwebt er am rechten Rand auf y 200. */
  function bossPlatz() {
    /* 160 px Luft ueber dem Grund: der Boss steht doppelt so gross da und
       Mario muss von oben auf ihn fallen koennen (keine Decke darueber). */
    for (let x = 3936; x >= 128; x -= 8) {
      for (let y = 704; y >= 128; y -= 8) {
        if (!fest(blockId(x, y + 8))) continue;
        let frei = true;
        for (let d = 8; d <= 160; d += 8) {
          if (fest(blockId(x, y - d))) { frei = false; break; }
        }
        if (frei) return { x, y };
      }
    }
    return { x: 3808, y: 200 };
  }

  /* Phase 132: Boss aus der groessten Gegnerfigur des Levels bauen (doppelte
     Groesse, drei Treffer). */
  function bossBauen() {
    let best = null, flaeche = 0;
    for (const o of objekte) {
      if (o.klasse !== 'gegner' || !o.teile || !o.teile.length) continue;
      if (BOSS_OHNE_GRAFIK[o.kind]) continue;
      const f = o.box0.w * o.box0.h;
      if (f > flaeche) { best = o; flaeche = f; }
    }
    if (!best) return null;
    const platz = bossPlatz();
    const box = { x: best.box0.x * 2, y: best.box0.y * 2, w: best.box0.w * 2, h: best.box0.h * 2 };
    return {
      kind: 0xFF, kind0: 0xFF, sprite: best.sprite, teile: best.teile,
      x: platz.x, y: platz.y, x0: platz.x, y0: platz.y,
      box0: { ...box }, box: { ...box }, yVersatz: 0,
      art: null, artName: null, richtung: -1, klasse: 'boss',
      boss: true, hp: BOSS_HP, hpMax: BOSS_HP, trefferT: 0, bossTot: 0, bossT: 0,
      aktiv: false, verbraucht: false, jemals: false, qsFest: false,
      tot: false, besiegt: false, deko: false, pose: false, versteckt: false,
      panzer: false, getragen: false, fliegt: false, rollt: false,
      verwandelt: 0, verwandelT: 0, vx: 0, vy: 0, animT: 0,
    };
  }

  /* Phase 132: Bosslauf. Er folgt Mario langsam, huepft und nimmt drei
     Treffer. Stampfen oder Stern zaehlen, Seitenkontakt schadet Mario. */
  function bossSchritt(o) {
    o.animT = (o.animT | 0) + 1;
    if (o.bossTot > 0) {
      o.bossTot--;
      o.y = o.y0 + (BOSS_TOD - o.bossTot) * 0.5;
      if (o.bossTot === 0) { o.tot = true; sieg = 'boss'; letzteMeldung.push('ziel'); }
      return;
    }
    if (o.trefferT > 0) o.trefferT--;
    if (mario.tot !== 0 || sieg) return;
    const mitte = o.x + o.box.x + o.box.w / 2;
    const dx = (mario.x + 8) - mitte;
    if (Math.abs(dx) > 8) o.richtung = dx > 0 ? 1 : -1;
    if ((frame & 1) === 0 && Math.abs(dx) > 8) {
      o.x += dx > 0 ? 0.5 : -0.5;
      o.x = Math.max(o.x0 - 96, Math.min(o.x0 + 96, o.x));
    }
    o.y = o.y0;
    const nah = kollision(o) || stampfer(o);
    if (!nah) return;
    /* Im Mondlevel (modus 1) schwebt Mario aufwaerts; ein Stampfer mit
       vy > 0 ist dort nicht moeglich. Ein Kontakt aus der oberen Haelfte
       zaehlt deshalb ebenfalls als Treffer. */
    const oben = o.y + o.box.y;
    const vonOben = mario.y + 28 <= oben + o.box.h / 2;
    /* Im Mondlevel kann Mario nicht fallen. Ein Kontakt mit A (Sprungtaste)
       oder aus der oberen Haelfte zaehlt deshalb als Treffer. */
    const schlag = stampfer(o) ||
      ((modus & 1) !== 0 && kollision(o) && (vonOben || tasten.jump));
    if (schlag && o.trefferT === 0) {
      mario.y = oben - 30;
      o.hp--; o.trefferT = BOSS_TREFFER;
      letzteMeldung.push('gegner');
      mario.vIdx = 33; mario.vy = -2;
      if (o.hp <= 0) { o.besiegt = true; o.bossTot = BOSS_TOD; }
    } else if (unverwundbar > 0 && o.trefferT === 0) {
      o.hp--; o.trefferT = BOSS_TREFFER;
      letzteMeldung.push('gegner');
      if (o.hp <= 0) { o.besiegt = true; o.bossTot = BOSS_TOD; }
    } else if (o.trefferT === 0 && schutz === 0 && unverwundbar === 0 &&
               !optionen.unverwundbar) {
      schaden();
    }
  }
  /* Phase 42: Zustandswechsel nach dem Treffer. Art 9 -> 10 (flach, Sprite
     3, Box 0, 64 Bilder still) und Art 1 -> 2 (Sprite 7, X/Y laufen aus
     dem Trefferpunkt weiter, Bogen siehe ART2_X/ART2_Y). Beide Endzustaende
     verbrauchen den Listeneintrag, darum besiegt = true. */
  /* Phase 49, Original L01 (PyBoy): Koopa (Art 1) gestampft -> Panzer
     (Art 2), der ruhig auf dem Boden liegt. Der Panzer bleibt aktiv und
     laesst sich mit B aufnehmen; der alte Seitenkontakt-Bogen bleibt die
     getrennte Phase-42-Verwandlung. */
  function zuPanzer(o) {
    o.kind = 2;
    /* Phase 49/47: Der ROM-Slot bleibt beim Stampfen auf demselben y wie der
       Koopa (L01: Koopa und Panzer je y 448). Der Panzer wird nur 8 px
       tiefer gezeichnet, weil seine Kacheln bei -16 statt -23 beginnen. */
    o.panzer = true; o.getragen = false; o.fliegt = false;
    o.besiegt = false; o.tot = false;
    o.verwandelt = 0; o.verwandelT = 0;
    o.vx = 0; o.vy = 0; o.animT = 0; o.lauf = 0; o.kante = 0;
    o.phase = 0; o.phaseT = 0;
    o.richtung = -1;
    /* Phase 81/156: Der Panzer ist 16 x 16 px gross und wird mit seinen
       Kacheln auf y−16…y gemalt. Seine Box ist deshalb der Koerper, nicht
       das 10 x 12-Fenster des Koopas (das lag 6 px unter den Fuessen). */
    const v = yVersatz(o.kind0);
    o.box = { x: -8, y: -16 + v, w: 16, h: 16 };
  }

  function verwandle(o, art) {
    o.kind = art;
    o.verwandelt = art;
    o.verwandelT = 0;
    o.wx0 = o.x; o.wy0 = o.y;
    o.vx = 0; o.vy = 0;
    o.animT = 0; o.lauf = 0; o.kante = 0;
    o.phase = 0; o.phaseT = 0;
    o.besiegt = true;
    o.richtung = -1;
    /* Phase 156: Art 2 war hier auf y+10 gesetzt (ROM-Anker +16), lag also
       16 px unter dem gemalten Panzerkoerper. Jetzt der Koerper selbst. */
    o.box = art === 10 ? { x: 0, y: 0, w: 0, h: 0 }
      : { x: -8, y: -16 + yVersatz(o.kind0), w: 16, h: 16 };
  }

  /* Phase 53: Ein normaler Tod startet das Level neu. Dabei muessen alle
     Objekte wieder ihren Leveldaten-Zustand bekommen, nicht nur die 0x5D-
     Effekte: sonst bleiben z. B. ein verwandelter Panzer, ein verbrauchter
     Gegner oder ein aufgenommener Gegenstand aus dem alten Lauf stehen. */
  function objektZurueck(o) {
    if (o.kind0 === undefined) return;  // dynamische Feuerbaelle/Items
    o.kind = o.kind0;
    o.yVersatz = yVersatz(o.kind0);
    o.x = o.x0; o.y = o.y0;
    o.vx = o.vx0 || 0; o.vy = 0;
    o.aktiv = false; o.verbraucht = false; o.jemals = false; o.fern = false;
    o.tot = false; o.besiegt = false;
    /* Phase 97: Eine geläutete Glocke bleibt weg (Wiedereinstieg liegt dort). */
    /* Phase 161: die gelaeutete Glocke bleibt stehen (kein zweites Laeuten),
       statt beim Neustart zu verschwinden. */
    if (o.kind0 === 23 && o.gelaeutet) { o.schwing = 0; o.tot = false; o.aktiv = true; }
    o.verwandelt = 0; o.verwandelT = 0; o.wx0 = 0; o.wy0 = 0;
    o.panzer = false; o.getragen = false; o.fliegt = false;
    o.kontaktTod = false; o.anheberGesperrt = false;
    o.weckt = false; o.wach = false; o.phase = 0; o.phaseT = 0;
    o.lauf = 0; o.animT = 0; o.richtung = -1; o.stroke = 0;
    o.ketteT = 0; o.verschoben = false; o.kante = 0;
    o.auftauch = 0; o.gelandet = false;
    o.fallT = 0;                       // Phase 104: Fallzaehler Art 9
    o.p62Zustand = undefined; o.p62Timer = 0; o.p62Leg = 0;
    o.p62Richtung = 0; o.p62Maske = 0;
    o.hpZustand = undefined; o.hpSpanne = 0; o.hpLeg = 0;
    o.caZustand = undefined; o.caBudget = 0; o.caTimer = 0; o.caPhase = 0; o.caMerker = 0;
    o.wbZustand = undefined; o.wbLeg = 0; o.wbSpanne = 0;
    o.pdZustand = undefined; o.pdPhase = 0;
    if (o.boss) { o.hp = BOSS_HP; o.trefferT = 0; o.bossTot = 0; o.bossT = 0; o.besiegt = false; }
    o.box = o.box0 ? { ...o.box0 } : boxFuer(o);
  }

  function neustart(alles) {
    /* Phase 70: Ist Mario kurz nach einem Tuersprung gestorben, taugt diese
       Tuer nicht - Stelle fuer den Level sperren. */
    if (letzteTuer && frame - letzteTuer.bild < 400) tuerGesperrt.add(letzteTuer.col);
    if (mario && mario.traegt) {
      mario.traegt.getragen = false;
      mario.traegt.fliegt = false;
      mario.traegt = null;
    }
    /* Phase 97: Nach einem Tod beginnt Mario an der Glocke, nicht am
       Levelanfang. Nur ein voller Neustart (alle Leben weg) setzt zurück. */
    const start = (!alles && checkpoint) ? checkpoint : { x: daten.start[0], y: daten.start[1] };
    mario = {
      x: start.x, y: start.y,
      vx: 0, vy: 0, sub: 0, hIdx: 0x80, airModus: 0, vIdx: 0,
      boden: false, blick: 1, lauf: 0, tot: 0, flatter: 12, kontakt: 0,
      duck: false, spin: false,
      power: mario ? (mario.power | 0) : 0,
      reihen: [0x40, 0x50, 0x60],
      traegt: null,
    };
    cam.x = Math.max(80, Math.min(start.x, 4096 - 80));
    kamZug = 0;              // Phase 29: Kamera wieder gesperrt
    /* Phase 36: Original startet mit der Kamera-Y aus dem Levelheader
       (L01 448, L05 673, messbar in $FFC8). */
    const kamY = (!alles && checkpoint && checkpoint.camY !== undefined)
      ? checkpoint.camY : (daten.kamera ? daten.kamera[1] : start.y - 3);
    cam.y = Math.max(72, Math.min(kamY, 704));
    camY0 = cam.y;           // Ruhehöhe für die senkrechte Kamera (Phase 32)
    sieg = null; a221 = 0; a218 = 0; unverwundbar = 0; blockAnims = []; schutz = 0; rohrAusRaum = false;
    uebergang = null; tuerSperre = 0; a217 = 0; rohrMarke = 0; rohrMarkeVor = 0; tuerTot = -1;
    tuerWache = null; tuerTotX = 0;
    fallAktiv = false;        // Phase 33: Luftzustand darf nicht in den neuen Level lecken
    /* Dynamische Feuerbaelle und aus Bloecken geloeste Items gehoeren nicht
       zu den Leveldaten und verschwinden beim Neustart. */
    objekte = objekte.filter(o => o.kind0 !== undefined);
    for (const o of objekte) objektZurueck(o);  // Phase 53: alle Levelobjekte zurueck
    if (boss) objektZurueck(boss);
    if (alles) {
      muenzen = 0; leben = 3; frame = 0;
      muenzEffekte.length = 0;
      raster = new Uint8Array(K._rasterStart || raster);
    } else {
      raster = new Uint8Array(K._rasterStart || raster);
    }
    /* Phase 130: Nach jedem Neustart laeuft die Levelzeit wieder von vorn
       (vorher blieb sie nach einem Zeitablauf auf 0 stehen). */
    zeit = daten.zeit;
    zeitZaehler = 0;
  }

  /* ---------- Objektproben (Phase 16) ---------- */
  const festOderEinweg = id => fest(id) || einweg(id);
  function objektFussY(o) { return o.y + o.box.y + o.box.h; }
  /* Steht das Objekt auf festem Grund? Zwei Punkte an den Fußecken. */
  function objektBoden(o) {
    const fy = objektFussY(o) + 2;
    const x0 = o.x + o.box.x + 3, x1 = o.x + o.box.x + o.box.w - 3;
    return festOderEinweg(blockId(x0, fy)) || festOderEinweg(blockId(x1, fy));
  }
  /* Phase 41c, ROM $4378 (Art 1 ruft die Bodenprobe jedes Bild auf):
     geprueft wird die Kachel am Objektanker (X,Y), fest = Block < $48.
     Gemessen L01 an Art 1: (575,448) = $60 (Luft), (576,448) = $00 (fest)
     – dort dreht die Figur bei X 575. */
  function objektBodenRom(o) {
    /* Die ROM fuehrt die Objekt-X als ganze rechte Kante; der Nachbau
       rechnet mit Unterpixeln, darum ganzzahlig abtrennen. */
    return fest(blockIdRom(Math.floor(o.x), Math.floor(o.y)));
  }
  /* Phase 49: der Panzeranker liegt wie beim Koopa auf der Standflaeche
     (ROM L01: beide Slots y 448). */
  function panzerBoden(o) {
    return fest(blockIdRom(Math.floor(o.x), Math.floor(o.y)));
  }
  /* Wandprobe fuer Art 1: nur innerhalb des Rasters pruefen. Ausserhalb
     liefert die Karte $00, das ist hier als Wand gelesen worden (Phase 41c). */
  function objektWandDrin(o, vx) {
    const px = vx > 0 ? o.x + o.box.x + o.box.w + 1 : o.x + o.box.x - 1;
    const py = o.y + o.box.y + 12;
    if (px < 0 || px >= W * 16 || py < 0 || py >= H * 16) return false;
    return objektWand(o, vx);
  }
  /* Phase 97: Standhöhe unter einer Stelle suchen (für den Glocken-Checkpoint).
     y ist der Slot-Anker; zurück kommt der Mario-y, bei dem er auf dem Grund
     steht (Fuß y+44). */
  function grundUnter(x, y) {
    for (let yy = y + 16; yy < H * 16 - 8; yy += 4) {
      if (fest(blockIdRom(x + 12, yy + 44)) || fest(blockIdRom(x + 20, yy + 44))) return yy;
    }
    return y;
  }

  /* Ist vor dem Objekt eine Wand? Zwei Punkte in halber Hoehe. */
  function objektWand(o, vx) {
    /* Phase 41: die Proben des Originals liegen im Koerper der Figur, nicht am
       oberen Rand. Art 1 laeuft L01 ab x 584 nach links und dreht bei x 575
       (Buschreihe y 432…447) – mit der alten Probe y+4 (Zeile 25) wurde der
       Busch nicht gesehen, die Figur lief weiter nach links aus dem Bild. */
    const px = vx > 0 ? o.x + o.box.x + o.box.w + 1 : o.x + o.box.x - 1;
    /* Phase 81: Probenhoehen kommen aus objektProbenY, damit Arten ohne
       +16-Anker im eigenen Koerper pruefen statt unter dem Boden. */
    for (const py of objektProbenY(o)) {
      if (wand(blockId(px, o.y + py))) return true;
    }
    return false;
  }
  /* Bodenprobe: liegt 6 px vor dem Objekt noch Grund? */
  function objektBodenVorn(o) {
    /* direkt vor dem vorderen Fuß: flippt einmal an der Kante, danach steht
       der Fuß wieder auf Grund (kein Dauerpendeln) */
    const fy = objektFussY(o) + 2;
    const px = o.vx > 0 ? o.x + o.box.x + o.box.w + 1 : o.x + o.box.x - 1;
    return festOderEinweg(blockId(px, fy));
  }

  /* ---------- Plattformen (Phase 93, ROM $58BBA/$58BCB/$58E12) ---------- */
  /* Die Standflaeche ist die Oberkante der Trefferbox. Objekt-Y ist der
     Slot-Anker, die Teile haengen mit dy daran (boxAusTeile). */
  function plattformOben(o) { return o.y + o.box.y; }
  /* Steht Mario auf dieser Plattform? Fuss = y + 44 (Bodenprobe $188B).
     Toleranz 6 px nach oben und unten, damit der Traeger nicht abspringt. */
  function stehtAuf(o) {
    if (!o.aktiv || o.tot) return false;
    const oben = plattformOben(o), fuss = mario.y + 44;
    if (fuss < oben - 6 || fuss > oben + 6) return false;
    return mario.x + 26 > o.x + o.box.x + 2 &&
      mario.x + 6 < o.x + o.box.x + o.box.w - 2;
  }
  /* Landung im Fall: Fuss kreuzt die Oberkante zwischen altY und neuem Y. */
  function plattformLandung(altY) {
    if (!mario || mario.vy < 0) return null;
    const altFuss = altY + 44, neuFuss = mario.y + 44;
    for (const o of objekte) {
      if (!o.aktiv || o.tot || o.klasse !== 'plattform') continue;
      const oben = plattformOben(o);
      if (altFuss > oben + 1 || neuFuss < oben) continue;
      if (mario.x + 26 <= o.x + o.box.x + 2 ||
          mario.x + 6 >= o.x + o.box.x + o.box.w - 2) continue;
      return { o, oben };
    }
    return null;
  }

  /* ---------- Physik ---------- */
  function marioReihen() {
    const laufframes = [[0x40, 0x54, 0x64], [0x40, 0x56, 0x66]];
    if (!mario.boden) return [0x40, 0x54, 0x64];
    if (Math.abs(mario.vx) < 0.05) return [0x40, 0x50, 0x60];
    return laufframes[Math.floor(mario.lauf / 8) % 2];
  }

  K.schritt = function (tasten) {
    tasten = tasten || {};
    frame++;
    letzteMeldung = [];
    /* Phase 107: x am Bildanfang, VOR der Wandkorrektur ($1413). Die Kamera
       folgt nur dem echten Schritt dieses Bildes. */
    const xBildStart = mario ? mario.x : 0;
    stossPunkte.length = 0;
    /* Phase 43: Levelmodus aus $A287 (LevelPropertiesSpace $1F91).
       1 = Space (L20), 8 = Wasser (L19/L29), 4 = Mond-Item (L18). */
    const imWasser = (modus & 8) !== 0;
    const space = (modus & 1) !== 0;
    const mond = (modus & 4) !== 0;
    for (let i = blockAnims.length - 1; i >= 0; i--) {
      const a = blockAnims[i];
      a.t++;
      if (a.typ === 1 || a.typ === 5) {
        /* $5A72/$5A7A: ab Bild 2 die verbrauchte Kachel, Ende bei $28. */
        if (a.t === 2) setBlock(a.c, a.r, a.typ === 1 ? 0x60 : 0x7F);
        if (a.t >= 40) blockAnims.splice(i, 1);
      } else if (a.typ === 2 || a.typ === 3 || a.typ === 6) {
        /* $5BFC: Bild 2 $18; $5BBC/$5B3C/$5BC8: Bild 8 Zielkachel. */
        if (a.t === 2) setBlock(a.c, a.r, 0x18);
        else if (a.t >= 8) {
          setBlock(a.c, a.r, a.typ === 3 ? 0x07 : a.typ === 6 ? 0x03 : 0x00);
          blockAnims.splice(i, 1);
        }
      } else {
        blockAnims.splice(i, 1);
      }
    }
    for (let i = muenzEffekte.length - 1; i >= 0; i--) {
      const e = muenzEffekte[i];
      e.t++;
      if (e.lang) {
        /* $5A9E: 50 Bilder, Hoehe aus $5AE0 (Index timer>>1). */
        e.y = e.y0 + COIN_OFFSETS_5AE0[Math.min(24, e.t >> 1)];
        if (e.t >= 50) muenzEffekte.splice(i, 1);
      } else {
        e.y -= e.t < 10 ? 1.6 : 1;
        if (e.t >= 22) muenzEffekte.splice(i, 1);
      }
    }
    if (mario.tot > 0) {
      /* Phase 52: Der Kontakt mit 0x5D startet $A224=0xFF und $A201=0x5F.
         Die 96 Bilder aus MarioSpeedTableDead laufen zuerst (24 stehen,
         36 hoch, 36 zurueck), danach die normalen 40 Todesbilder. */
      if (mario.kontakt > 0) {
        mario.vy = KONTAKT_V[mario.vIdx] || 0;
        mario.y += mario.vy;
        mario.vIdx = mario.vIdx > 0 ? mario.vIdx - 1 : 0;
        mario.kontakt--;
        mario.tot--;
        mario.boden = false;
        fallAktiv = true;
        if (mario.kontakt === 0) { mario.vIdx = 0; mario.vy = 0; }
        return K.state();
      }
      mario.tot--;
      if (mario.tot === 0) {
        /* Phase 100: Nach einem Tod beginnt Mario wieder klein (der Pilz ist
           weg, ROM $A216 = 0). Zwischen Leveln bleibt der Zustand erhalten,
           deshalb steht das hier und nicht in neustart(). */
        mario.power = 0;
        if (leben <= 0) { leben = 3; neustart(true); } else neustart(false);
      }
      return K.state();
    }
    if (sieg) return K.state();

    /* Phase 132: Boss ausserhalb der Levelobjektliste. Er erscheint wie ein
       Objekt bei Kamera + 88…112 und laeuft dann in bossSchritt. */
    if (boss) {
      if (!boss.aktiv && !boss.tot) {
        const vor = boss.x0 - cam.x;
        if ((vor > 88 && vor <= OBJEKT_SPAWN_VOR) || (!boss.jemals && vor <= OBJEKT_SPAWN_VOR)) {
          boss.aktiv = true; boss.jemals = true;
        }
      }
      if (boss.aktiv && !boss.tot) bossSchritt(boss);
    }

    /* Phase 67: Tür bzw. Röhre laeuft, Mario wird nicht mehr gesteuert.
       Tür: $319F macht aus $A224 = 15 den Wert $FF und setzt
       sVVelocityIndex = 95 -> Mario steigt (Original L31: y 519 -> 483).
       Röhre: $1C82 setzt sVVelocityIndex = 24 -> Mario sinkt. */
    if (uebergang) {
      uebergang.t++;
      /* Phase 74: Bewegung kommt aus dem gemessenen Takt, nicht aus vy. */
      if (uebergang.t <= 103) mario.y += TUER_TAKT[uebergang.t - 1];
      mario.reihen = marioReihen();
      /* Phase 69: Tür = Bildwechsel innerhalb des Levels, kein Abschnittsende.
         Original L31: Mario steigt 12 Bilder (y 519 -> 447 ≈ 72 px), dann
         springt das Bild 144 px nach oben (519 -> 302 = 217 px). Der Nachbau
         setzt dieselben 144 px um; reicht der Platz oben nicht, endet der
         Abschnitt wie bisher. */
      if (uebergang.t >= 104) {
        /* Phase 70: Sprungziel pruefen statt blind 144 px nach oben.
           Gemessen (Phase 69) landete Mario in L06 auf $36 und in L32 auf
           $39 - beides feste Kacheln, also in der Wand - und L32 beendete
           den Abschnitt, weil ueber der Tuer kein Platz mehr war. */
        const ziel = tuerZiel(mario.x, mario.y - 253, uebergang.startY);
        if (ziel !== null) {
          mario.y = ziel;
          /* vIdx 24 ist der Schwebe-Index (Karotte) - damit haengt Mario in
             der Luft (L32: y 214, nie Boden). Normaler Fall ab Index 0. */
          mario.vIdx = 0; mario.vy = 3; fallAktiv = true;
          /* Kamera mitnehmen, sonst steht Mario nach dem Sprung ueber dem
             Bild: Bildhoehe (mario.y - cam.y) bleibt wie beim Betreten. */
          cam.y = Math.max(0, Math.min(mario.y - (uebergang.rel | 0), 704));
          camY0 = cam.y;
          tuerSperre = 30;
          tuerWache = { col: Math.floor(mario.x / 16), startY: uebergang.startY, t: 0 };
          letzteTuer = { col: Math.floor(mario.x / 16), bild: frame };
        } else {
          /* Kein freier Platz gefunden: Mario bleibt stehen, die Stelle wird
             fuer diese Kachelspalte gesperrt (kein Dauerloop an einer Tuer). */
          mario.y = uebergang.startY;   // Steigbewegung zuruecknehmen
          mario.vIdx = 0; mario.vy = 3; fallAktiv = true; tuerSperre = 120;
          tuerTot = Math.floor(mario.x / 16); tuerTotX = mario.x;
          /* Phase 70: Diese Tuer hat kein Landeziel - sie bleibt fuer den
             Level gesperrt, sonst folgt Absturz, Neustart, dieselbe Tuer. */
          tuerGesperrt.add(Math.floor(mario.x / 16));
        }
        uebergang = null;
      }
      return K.state();
    }

    /* Röhrenfahrt $10EF: 2 px/Bild, Ende wenn Kopf frei UND Boden frei */
    /* Rollphase der Röhre (Phase 11 §2): 34 Bilder, y +2/+1 im Wechsel,
       Kamera +4, keine Proben – gemessen L01 (71,28) y 514 -> 565, cam 448 -> 584 */
    if (rohrScroll > 0) {
      mario.y += (rohrScrollI % 2 === 0) ? 2 : 1;
      rohrScrollI++;
      rohrScroll--;
      cam.y += 4;
      mario.reihen = marioReihen();
      return K.state();
    }

    /* Phase 97, ROM $1600/$11C0/$1114: Steht Mario auf dem unteren Ende einer
       Röhre (Kachel $0A/$0B) und drückt Oben, fährt er 2 px je Bild nach
       oben (y -= 2) bis Kopf und Boden frei sind. Das ist der Rückweg aus
       dem Geheimraum; vorher gab es nur die Fahrt nach unten. */
    if (tasten.up && a221 === 0 && (mario.x & 0x0F) >= 5 && (mario.x & 0x0F) <= 11) {
      const bUp = blockId(mario.x + 12, mario.y + 44);
      /* Phase 107: Ausgang des Geheimraums. Im Original liegt der Raum in
         einer eigenen Karte, der Nachbau hat ein Bild je Level - darum haengt
         die Ausgangsroehre (x 1456..1487, Rand $0A/$0B bei y 592) von der
         Decke und Mario erreicht ihren Rand nur im Sprung. Das Original
         prueft die Roehre mit der Probe Y+20 ($1E9C); im Raum trifft diese
         Probe beim Sprung den Rand, am Boden nicht. Nur unterhalb der
         Ruhehoehe der Kamera (im Geheimraum) gilt die Kopfprobe, damit keine
         neue Faehigkeit in den normalen Leveln entsteht. */
      const bKopf = blockId(mario.x + 12, mario.y + 20);
      const imRaum = mario.y > camY0 + 96;
      if ((bUp & 0xFE) === 0x0A) { a221 = 0x20; return K.state(); }
      if (imRaum && (bKopf & 0xFE) === 0x0A) {
        /* Der Sprung trifft den Rand von unten. Damit die Fahrt nicht sofort
           endet (Endeprobe $1E36 sieht Fuesse und Kopf frei), setzt der
           Nachbau Mario in das Roehrenstueck: die Fussprobe Y+44 liegt dann
           im Rand, die Kopfprobe Y+28 im Schacht ($19/$1A) - wie im Original,
           das ihn beim Verlassen der Roehre dort stehen hat. */
        const reihe = (mario.y + 4) >> 4;         // Rasterzeile des Randes
        mario.y = reihe * 16 - 24;
        mario.vy = 0; mario.vIdx = 0; mario.boden = false;
        a221 = 0x20;
        rohrAusRaum = true;
        return K.state();
      }
    }
    if (a221 === 0x20) {
      mario.y -= 2;
      cam.y = Math.max(72, cam.y - 2);     // Bild folgt der Ausfahrt nach oben
      const kopfU = blockId(mario.x + 16, mario.y + 28);
      const bUa = blockId(mario.x + 12, mario.y + 44);
      const bUb = blockId(mario.x + 20, mario.y + 44);
      const kopfFestU = kopfU === 0x7E || kopfU < 0x38;
      const bodenFestU = fest(bUa) || fest(bUb);
      if (!kopfFestU && !bodenFestU) {
        a221 = 0; rohrAusfahrt = true;
        if (rohrAusRaum) {
          /* Phase 108, ROM-Messung L01 (3x): nach der Ausfahrt steht Mario auf
             der Muendung (y 436), das Bild steht bei camY 442 - ROM-Mario bei
             Bild-Y 72 (y - cam + 78). Im Raum folgt die Kamera nur 2 px je
             Bild mit; ohne diesen Satz bliebe das Bild 24 px zu tief. */
          cam.y = Math.max(72, Math.min(704, mario.y + 6));
          rohrAusRaum = false;
        } else {
          camY0 = Math.min(camY0, cam.y);
        }
      }
      mario.reihen = marioReihen();
      return K.state();
    }

    if (a221 === 16) {
      mario.y += 2;
      const kopf = blockId(mario.x + 16, mario.y + 28);
      const bodenA = blockId(mario.x + 12, mario.y + 44);
      const bodenB = blockId(mario.x + 20, mario.y + 44);
      const kopfFest = kopf === 0x7E || kopf < 0x38;
      const bodenFest = fest(bodenA) || fest(bodenB);   // $1E39: x+12, dann x+20
      if (!kopfFest && !bodenFest) { a221 = 0; rohrGescrollt = false; rohrAusfahrt = true; }
      else if (!rohrGescrollt && mario.y >= 514) {
        // Das Original rollt das Bild weiter, statt zu prüfen (Bildschirmgrenze).
        // Kommt die Fahrt beim nächsten Schritt ohnehin frei, wird nicht gerollt.
        const y2 = mario.y + 2;
        const k2 = blockId(mario.x + 16, y2 + 28);
        const b2a = blockId(mario.x + 12, y2 + 44), b2b = blockId(mario.x + 20, y2 + 44);
        const frei2 = !(k2 === 0x7E || k2 < 0x38) && !(fest(b2a) || fest(b2b));
        if (!frei2) { rohrScroll = 34; rohrScrollI = 0; rohrGescrollt = true; }
      }
      mario.reihen = marioReihen();
      return K.state();
    }

    /* $1139/$1163: Seitenfahrt x +/- 2, Ende wenn beide Wandproben frei */
    if (a221 === 0x30 || a221 === 0x40) {
      mario.x += a221 === 0x30 ? 2 : -2;
      // Hypothese (Phase 11 §4): bei der Seitenfahrt ist $A291 != 0, damit
      // entfaellt die obere Probe (y+20); geprueft werden y+32 und y+40.
      const wandSeite = kante => [mario.y + 32, mario.y + 40]
        .some(yy => wand(blockId(mario.x + (kante ? 20 : 11), yy)));
      if (wandSeite(1) || wandSeite(0)) {
        mario.reihen = marioReihen();
        return K.state();
      }
      a221 = 0;
      seiteWarte = 0;
      mario.reihen = marioReihen();
      return K.state();
    }

    /* $118C: Seitenrohr erkannt und Richtung gedrueckt -> Zustand $30/$40 */
    // Seitenrohr: Ausrichtung über y (8-Bit: (y & $0F) - 5 < 7 -> 5..11),
    // gemessen L08: Zustand 3 ab y=257, Fahrt erst bei y=261 (4 Bilder später)
    if ((a221 === 3 || a221 === 4) && seiteWarte > 0) {
      seiteWarte--;
      return K.state();
    }
    if (a221 === 3 && tasten.right) { a221 = 0x30; return K.state(); }
    if (a221 === 4 && tasten.left) { a221 = 0x40; return K.state(); }

    /* $1189: auf der Mündung ($A221 == 1) und Unten -> Fahrt */
    if (a221 === 1 && tasten.down && (mario.x & 0x0F) >= 5 && (mario.x & 0x0F) <= 11) {
      const b = blockId(mario.x + 12, mario.y + 44);
      if ((b & 0xFE) === 0x08) { a221 = 16; rohrScroll = 0; rohrScrollI = 0; rohrGescrollt = false; return K.state(); }
    }

    /* $1413/$144E: Freistoß – linke Kante in einer Wand -> x += 1.
       Phase 161: Der Stoss gilt nur am Boden und nur fuer die Beine
       (y+32/y+40). Vorher pruefte er auch y+20 (Brust) und lief im Sprung:
       beruehrte Marios Brust eine Ziegelreihe ueber ihm, schob ihn der Stoss
       Bild fuer Bild 1 px nach rechts - beim Rueckwaertslaufen sah das aus
       wie ein Abprallen nach rechts. Die Seitenprobe am Rohr ($18A6) liest
       ebenfalls nur y+32/y+40. */
    const linksWand = mario.boden
      ? ([mario.y + 32, mario.y + 40].map(yy => wand(blockId(mario.x + 11, yy))).find(Boolean) || 0)
      : 0;
    if (linksWand) {
      if ((linksWand & 0xFC) === 0x0C) a221 = 3;    // Seitenröhre (Phase 8)
      mario.x += 1;
      a218 = 255;
    } else {
      a218 = 0;
    }

    /* Index vor der Bodenrampe, gilt fuer den Absprung (Phase 33c) */
    const hVor = mario.hIdx;

    /* Phase 33c (L01, Bild fuer Bild): ein Bild des Luft-Index. In der Luft
       haengt der Deckel am beim Absprung festgelegten Modus, B aendert
       nichts. Rechts laeuft der Index in 8er-Schritten bis zum Deckel und
       wird erst darueber gekappt (Gehen 184: 180 -> 188 -> 184, 187 -> 184;
       Rennen 243: 232 -> 240 -> 243). Links geht es 8 je Bild nach unten,
       aus dem Nahbereich aber sofort auf den Deckel (Gehen: 87, 83, 79 ->
       72; Rennen: 23 -> 15, 15, 12 -> 8). */
    const luftIndex = richtung => {
      const h = mario.hIdx;
      if (mario.airModus === 2) {
        mario.hIdx = richtung > 0 ? Math.min(h + 8, 0xF3)
          : Math.max(h - 8, 0x08);
      } else if (richtung > 0) {
        mario.hIdx = h >= 0xB8 ? 0xB8 : h + 8;
      } else {
        mario.hIdx = h - 0x48 < 16 ? 0x48 : h - 8;
      }
    };

    // waagerecht (Phase 7/33b); im Wasser halbe Fahrt,
    // mit Schwimmzug (A) 1 px/Bild (Phase 36 gemessen L19)
    let dxX = 0;
    const richtung = tasten.right ? 1 : tasten.left ? -1 : 0;
    if (richtung !== 0) { mario.blick = richtung; mario.lauf++; }
    else mario.lauf = 0;
    const luft = !mario.boden && fallAktiv;
    /* Phase 43 (ROM $126F, L01 gemessen): Ducken blockiert das Laufen
       vollstaendig (x bleibt stehen, $A200 = 0x80). */
    mario.duck = !!(mario.boden && tasten.down && !imWasser && a221 === 0 && !sieg);
    /* Phase 43 (ROM $126F/$1327): Down in der Luft startet bei Super/Feuer
       den Spin; nicht bei Karotte (Power 2) und nicht in Mond/Wasser/Space. */
    /* Phase 161: Den Stampfsprung (Down in der Luft) kann jede Form ausser
       der Karotte (Power 2, $126F: sie kann nicht ducken und nicht stampfen).
       Vorher verlangte die Bedingung power > 0, kleiner Mario konnte also
       gar nicht stampfen - der Stampfsprung fehlte damit im ganzen Level 1. */
    mario.spin = !!(mario.power !== 2 && !mario.boden &&
      tasten.down && !imWasser && !space && !mond && mario.tot === 0);
    if (mario.kontakt > 0) {
      /* Phase 45, ROM $2E6F/$2E8E: nach dem Kontakt mit Art 9/34/77 steht
         $A201 = 0x5F. Solange der Treffer-Timer laeuft, bleibt Mario
         waagerecht stehen (Messung L01/L12/L21: x 442/288/230 unveraendert,
         obwohl rechts+rennen gehalten wird). */
      mario.vx = 0; mario.hIdx = 0x80; mario.sub = 0; mario.airModus = 0;
    } else if (mario.duck) {
      mario.vx = 0; mario.hIdx = 0x80; mario.airModus = 0;
    } else if (imWasser) {
      const ziel = richtung * (tasten.jump ? 1.0 : 0.5);
      mario.vx = mario.vx * 0.6 + ziel * 0.4;
      if (Math.abs(mario.vx) < 0.05) mario.vx = 0;
      mario.hIdx = 0x80; mario.airModus = 0;   // Index gilt nur an Land
    } else {
      /* Phase 33b, Originalmessung L01 ($FFC2/3 je Bild, Routine $181F):
         $A200 ist der Geschwindigkeitsindex (0x80 = Stillstand), der Schritt
         ist tempoTabelle[$A200 + ($FF97 & 7)] – daher der Dither 1,1,1,2.
         $FF97 ist ein Spiel-Bildzaehler (Phase 34: +1 je Hauptzyklus, bei
         255 auf 0 ueber), nicht der Hardware-DIV $FF04 (~18 je Bild). Im
         Original laeuft er ueber den Levelwechsel weiter – der Reset-Code
         bei $140B4/$140E8 wird dort nicht ausgefuehrt (gemessen), die Phase
         am Levelanfang ist also geerbt. Der Nachbau setzt sie im Levelstart
         bewusst auf 0 (reproduzierbar, siehe README Phase 34).
         Boden: 4 je Bild auf die Grenze zu, gegen die Fahrt 12, ohne
         Eingabe zurueck auf 0x80; Grenzen 0xBB/0x4C (Gehen), 0xEF/0x0C
         (Rennen). Luft: 8, ohne Eingabe unveraendert; Grenzen 0xB8/0x48,
         ein Renn-Schwung bleibt stehen (gemessen 239 -> 243 im Sprung). */
      const h = mario.hIdx;
      if (!luft) mario.airModus = 0;
      else if (!mario.airModus) {      // Kante: Modus beim Fallen aus dem Index
        mario.airModus = Math.abs(h - 0x80) >= 0x48 ? 2 : 1;
      }
      if (richtung === 0) {
        if (!luft) mario.hIdx = h > 0x80 ? Math.max(0x80, h - 4)
          : Math.min(0x80, h + 4);
      } else if (luft) {
        luftIndex(richtung);
      } else {
        /* Boden (Phase 33b): 4 je Bild auf die Grenze zu, gegen die Fahrt
           12, nach dem Loslassen -4 bis 0x80; Grenzen 0xBB/0x4C (Gehen),
           0xEF/0x0C (Rennen). */
        const zielH = richtung > 0 ? (tasten.run ? 0xEF : 0xBB)
          : (tasten.run ? 0x0C : 0x4C);
        const gegen = (h - 0x80) * richtung < 0;
        const schritt = gegen ? 12 : 4;
        const abstand = Math.abs(zielH - h);
        let neu = h + Math.sign(zielH - h) * Math.min(schritt, abstand);
        /* Gegensteuern haelt erst auf 0x80 (gemessen 139 -> 128 -> 124) */
        if (gegen) neu = h > 0x80 ? Math.max(0x80, neu) : Math.min(0x80, neu);
        mario.hIdx = neu;
      }
      mario.vx = physik.tempoTabelle[mario.hIdx + (frame & 7)];
      mario.sub = 0;
    }

    // Sprung (Mond: Absprung beginnt bei Index $30, gemessen y 467/466/...)
    // Hase (Phase 36 gemessen L01): Absprung bei Index 74 = 3 px/Bild,
    // normal 47. Im Wasser beginnt A einen Schwimmzug ($A2B2 = 50 Bilder).
    const sprungDruck = tasten.jump && !sprungGedrueckt;
    const sprungLos = !tasten.jump && sprungGedrueckt;
    /* Phase 35b (Original L01): Mit Karotte springt Mario von selbst wieder
       ab, wenn A ueber die Landung hinaus gehalten wird – Landung f62,
       Absprung f63 mit Index 74, danach im selben Takt f125/f126. Ohne
       Karotte passiert das NICHT (Landung f55, A danach ohne Wirkung bis
       f140 gemessen). Fuer die Karotte gilt gehaltene Taste also wie ein
       Druck; der Absprung selbst bleibt derselbe (Index 75 -> 74). */
    const sprungWille = sprungDruck
      || (!imWasser && mario.power === 2 && mario.boden && tasten.jump);
    let bodenAbsprung = false;      // A hat in diesem Bild vom Boden abgesprungen
    if (imWasser) {
      if (sprungDruck) { mario.stroke = 50; mario.vIdx = 47; mario.boden = false; fallAktiv = true; letzteMeldung.push('sprung'); }
      else if (sprungLos) { mario.stroke = 0; mario.vIdx = 32; }
    } else if (sprungWille && mario.boden) {
      /* Hase: 75, weil die Zaehlkette unten in diesem Bild noch einmal
         herunterzaehlt – das Original setzt im Absprungbild schon v[74]
         an (gemessen: f0 y 465 mit Index 74, v[74] = -3). */
      /* Phase 30 (Original L01, Bild für Bild): Renn-Sprung 69 px in 62
         Bildern (Index 74), Geh-Sprung 49 px in 53 Bildern (Index 48 – die
         Zählkette ergibt aus 48 genau 49 px). Der alte Wert 0x2F = 47 gab
         46 px und kommt im Original nicht vor. Mit Karotte ist der Sprung
         immer der hohe (gemessen $A216=2 ohne Rennen: 69 px). */
      mario.vIdx = mond ? 0x30 : (mario.power === 2 || tasten.run ? 75 : 48);
      mario.boden = false;
      /* Phase 33c (L01): der Absprung entscheidet den Luftmodus nach dem
         Index VOR der Bodenrampe - ab |Index - 0x80| = 72 gilt Rennen
         (196 -> 184 im Gehen, 200 -> 243 im Rennen), B ist dabei egal.
         Die Rampe des Absprungbildes faellt weg, damit das erste Luftbild
         vom Absprung-Index rechnet wie im Original. */
      mario.airModus = Math.abs(hVor - 0x80) >= 0x48 ? 2 : 1;
      mario.hIdx = hVor;
      /* das Original rechnet das Absprungbild schon mit dem Luft-Index */
      if (richtung !== 0) {
        luftIndex(richtung);
        mario.vx = physik.tempoTabelle[mario.hIdx + (frame & 7)];
      }
      /* fallAktiv bleibt an: nach einem Sprung darf der Index 0 NICHT wieder
         auf 24 gesetzt werden (Original faellt dann mit v[0] = 3 px/Bild,
         gemessen Hasensprung f50-f62). Nur beim Absturz ueber eine Kante
         beginnt der Fall bei 24. */
      fallAktiv = true;
      bodenAbsprung = true;
      letzteMeldung.push('sprung');     // Phase 160: $A460=1
    }
    sprungGedrueckt = tasten.jump;

    /* Feuerball: Zustand 3 (Phase 31: $A216=3, Taste B = hier run).
       Flanke, hoechstens zwei gleichzeitig (Messung: zwei B-Drücke,
       zwei Baelle im Bild). */
    if (mario.power === 3 && tasten.run && !feuerGedrueckt && mario.tot === 0 && !mario.traegt) {
      const anzahl = objekte.filter(o => o.klasse === 'feuer' && !o.tot).length;
      if (anzahl < 2) {
        objekte.push({
          /* Phase 62, Original-Slot $A880 (L01, PyBoy): der Ball fliegt
             16 px UEBER Marios Anker-Y, nicht darunter. Gemessen nach dem
             Schuss: Ball Y 484 bei Mario Y 500; ein Gegner auf demselben
             Boden hat Slot-Y 514, seine Box 508..520 - der Ball (Box
             478..490) fliegt ihm ueber den Kopf und trifft ihn auf 40-50 px
             Entfernung NICHT (Original: Gegner nach 50 Bildern noch da).
             Erst durch den Fall von 1 px/Bild kommt er auf Gegnerhoehe.
             Die frueheren +16/+22 kamen aus einer falschen OAM-Deutung
             (Ball 16 px unter Marios Sprite-Oberkante). */
          /* X aus derselben OAM-Messung: Ball-X 58 bei Marios Sprite-X 43
             (+15). Links wird um die 8-px-Ballbreite gespiegelt: x-7. */
          x: mario.x + (mario.blick > 0 ? 15 : -7), y: mario.y - 16,
          x0: mario.x, y0: mario.y, vx: 4 * (mario.blick > 0 ? 1 : -1), vy: 0,
          kante: 0, aktiv: true, weckt: true, tot: false,
          /* Trefferbox wie die der Gegner aus $4737 (Y -6..+6 um den Slot-Y),
             nicht am gezeichneten Sprite ausgerichtet. */
          box: { x: 0, y: -6, w: 8, h: 12 }, klasse: 'feuer', art: 'feuer',
          richtung: mario.blick, animT: 0, kind: -1,
        });
        letzteMeldung.push('feuer');
      }
    }
    feuerGedrueckt = tasten.run;

    /* Phase 49, Original L01 (PyBoy): Panzer auf dem Kopf. Solange B
       gehalten wird, folgt der Panzer Mario; beim Loslassen fliegt er in
       Blickrichtung (gemessen: rund 2 px/Bild waagerecht, kleiner Bogen,
       nach etwa 20 Bildern wieder auf dem Boden). */
    if (mario.traegt) {
      const p = mario.traegt;
      if (p.tot || !p.aktiv) {
        mario.traegt = null;
      } else if (!tasten.run) {
        p.getragen = false;
        p.rollt = false;
        p.schutzT = 12;
        p.fliegt = true;
        p.richtung = mario.blick;
        p.vx = 2 * (mario.blick > 0 ? 1 : -1);
        p.vy = -2;
        p.animT = 0;
        mario.traegt = null;
        letzteMeldung.push('wurf');
      } else {
        p.getragen = true;
        p.x = mario.x + 7;
        p.y = mario.y - 1;
        p.vx = 0; p.vy = 0;
      }
    }

    /* senkrecht: V-Index-System $18B2.
       Phase 11 gemessen: im Fall zaehlt $A201 von 24 auf 0 herunter, und
       dy = v[$A201] (0,0,1,0,0,1,2,2,2,3,2,2,3,3 ... dann 3). Vorher stand hier
       konstant v[0] = 3, deshalb fiel der Nachbau zu schnell.
       Mond (Phase 39, $A287 Bit 2 = Wert 4): $14D5/$156B nehmen bei jedem
       Mondbit MarioSpeedTableVWater statt MarioSpeedTableV; der $30->$18-
       Ruecksprung ($154E) entfaellt. Gemessen: Absprung bei Index $30,
       gehaltenes A haelt ihn auf $2F (1 px/Bild, 120 Bilder = 122 px),
       Loslassen setzt ihn auf $20 und zaehlt herunter; Fall 1 px/Bild.
       Bei 1 Bild A: y 467/466/466/465 = 3 px, 17 Bilder Luft. */
    /* Phase 43 (ROM $0FF2/$106F): Space (Modus 1) haelt A in der Luft und
       erhoeht $A201 um 4 bis $48; der Abtrieb kommt aus vWater. Ohne A
       zaehlt der Index normal herunter (kein Dauerschub). */
    if (space && !mario.boden && tasten.jump && mario.vIdx < 0x48) {
      mario.vIdx = Math.min(0x48, mario.vIdx + 4);
    }
    const vTab = (mond || space || imWasser) ? physik.vWater : physik.v;
    if (mario.kontakt > 0) {
      /* Phase 45, ROM $315C: solange $A224 gesetzt ist, laeuft nicht die
         normale V-Tabelle, sondern MarioSpeedTableDead mit $A201. Das sind
         96 Bilder: 24 stehen, 36 px hoch, 36 px zurueck. Mario bleibt dabei
         waagerecht stehen; Leben werden nicht abgezogen. */
      mario.vy = KONTAKT_V[mario.vIdx] || 0;
      mario.vIdx = mario.vIdx > 0 ? mario.vIdx - 1 : 0;
      mario.kontakt--;
      mario.boden = false; fallAktiv = true;
      if (mario.kontakt === 0 || mario.vIdx === 0) {
        mario.vIdx = 0; mario.kontakt = 0;   // v[0] = 3 wirkt noch in diesem Bild
      }
    } else if (imWasser) {
      /* Phase 43 (ROM $0FF2/$1029): am Boden $A2B2 = 50; im Wasser haelt A
         den Zug und erhoeht $A201 um 2 bis $4A. Loslassen setzt $A2B2 = 0,
         danach zaehlt der Index herunter. */
      if (mario.boden) {
        mario.stroke = 50; mario.vIdx = 0; mario.vy = 0;
      } else {
        if (mario.stroke > 0) {
          if (tasten.jump) {
            mario.stroke--;
            if (mario.vIdx < 0x4A) mario.vIdx = Math.min(0x4A, mario.vIdx + 2);
          } else {
            mario.stroke = 0;
            mario.vIdx = 32;
          }
        }
        if (mario.vIdx > 0) mario.vIdx--;
        mario.vy = physik.vWater[mario.vIdx] || 0;
      }
      fallAktiv = true;
    } else if (rohrAusfahrt && !mario.boden) {
      /* Ausfahrt aus der Roehre: im Original ein eigener, langsamer Abstieg
         (gemessen L08: ~1,5 px/Bild, dann ausklingend; 203 Bilder bis y=724).
         Hier weiter 3 px/Bild wie in Phase 10, damit die gemessenen Endpunkte
         (724 / 612) erhalten bleiben - siehe PHASE11.md, offener Punkt O6. */
      mario.vy = physik.v[0];
    } else if (mario.boden && mario.vIdx === 0) {
      mario.vy = 0;
      fallAktiv = false;
    } else if (!mario.boden && !fallAktiv && mario.vIdx === 0) {
      fallAktiv = true;                   // Fallbeginn: $A201 = 24
      mario.vIdx = 24;
      mario.vy = vTab[24] || 0;
    } else if (mond) {
      /* Mond in der Luft ($1987, Phase 39 gemessen): A haelt den Index auf
         $2F (vWater[$2F] = -1, y 467/466/465 ...), Loslassen setzt ihn auf
         $20 und zaehlt herunter (32/30 = -1, 31/29..24 = 0, danach 1 px/Bild).
         Index 0 beginnt keinen neuen Fall, sonst haengen 6 Bilder Stillstand. */
      if (tasten.jump) mario.vIdx = 0x2F;
      else if (mario.vIdx === 0x2F) mario.vIdx = 0x20;
      else if (mario.vIdx > 0) mario.vIdx--;
      fallAktiv = true;
      mario.vy = vTab[mario.vIdx] || 0;
    } else if (mario.vIdx > 0) {
      mario.vIdx--;
      /* Der $30->$18-Ruecksprung ($154E) gilt nur fuer den eigenen Absprung.
         Beim Kontakt mit Art 9/34/77 laeuft $A201 im Original 0x5F -> 0x30
         und dann 0x30 -> 0x2F weiter (L01 f304/f305). */
      if (mario.vIdx === 48 && mario.kontakt <= 0) mario.vIdx = 24;
      mario.vy = vTab[mario.vIdx] || 0;
    } else {
      mario.vy = vTab[0];                 // Fallende: v[0] = 3 px/Bild
    }

    /* Karotte ($A216 = 2): Schweben beginnt mit einem A-Druck IN DER LUFT.
       Phase 35/35b (Original L01, Bild fuer Bild): der Druck setzt Index 24
       ($A470 = 6, $A471 = 6) und haelt ihn 8 Bilder – auch wenn die Taste
       vorher losgelassen wird (Druck bei 30, los bei 34: Halt bis 37). Danach
       zaehlt der Index 23, 22, 21, 20 (1, 0, 0, 1 px). Bleibt A gedrueckt,
       beginnt der Takt von vorn: 12 Bilder, 8x 24 + 23…20, gemessen y 408 →
       422 in 90 Bildern = 14 px (0,16 px/Bild); ohne Taste laeuft die
       normale Zaehlkette ab 19 weiter. Jeder neue Druck setzt den Takt auf
       Anfang (Drucke 40/44/48 halten bis 55, ab 56 Index 23). Ein Druck im
       Aufstieg bricht den Sprung sofort ab (Index 24, y bleibt stehen).
       A ab dem Bodensprung gehalten schwebt NICHT (f26…f62 normaler Fall) –
       ohne Luft-Druck gibt es keinen Takt. Loslassen im Aufstieg kappt den
       Index wie ohne Karotte auf 32. */
    if (!imWasser && mario.power === 2 && !mario.boden) {
      if (sprungDruck && !bodenAbsprung) {
        mario.vIdx = 24; mario.flatter = 0; fallAktiv = true;   // Phase 0..7 = Halt
        mario.vy = vTab[24] || 0;
      } else if (mario.flatter < 12) {          // 12 = Takt aus
        mario.flatter++;
        if (mario.flatter >= 12) {
          if (tasten.jump) { mario.flatter = 0; mario.vIdx = 24; mario.vy = 0; }
          else { mario.flatter = 12; }          // Takt aus, Index laeuft normal
        } else if (mario.flatter <= 7) {
          mario.vIdx = 24; mario.vy = vTab[24] || 0;
        } else {
          mario.vIdx = 31 - mario.flatter;      // 8..11 -> 23, 22, 21, 20
          mario.vy = vTab[mario.vIdx] || 0;
        }
      }
    } else {
      mario.flatter = 12;
    }
    /* Kurzhuepfer (Original, alle Formen – gemessen ohne Karotte L01:
       A nach 3 Bildern losgelassen -> Index 32, Sprunghoehe 17 px statt 46).
       Im Wasser und im Mond regeln das schon die eigenen Zweige. */
    if (!imWasser && sprungLos && mario.vIdx > 32) {
      mario.vIdx = 32;
      mario.vy = vTab[32] || 0;
    }

    // Bewegung + rechte Kante ($188B: x zurücksetzen)
    const altY = mario.y, altX = mario.x;
    /* Phase 29: das Original speichert x als ganze Zahl und schiebt den Rest
       als Unterpixel nach. Gemessen L01/L02/L12: Gehen 1,1,1,2 px je Bild
       (9 px in 8 Bildern = 1,125), Rennen 1,2 (3 px in 2 Bildern = 1,5). */
    mario.sub += mario.vx;
    dxX = Math.trunc(mario.sub);
    mario.sub -= dxX;
    mario.x += dxX;
    if (wandProbe(mario.x, mario.y, 1)) {
      mario.x = altX; mario.vx = 0; mario.sub = 0; mario.hIdx = 0x80;   // $189E
      mario.airModus = 0;
    }
    /* Phase 29 §5.5: links steht im Original bei x 0 eine Wand – der Nachbau
       lief bis x −117 über den Levelrand und starb. */
    if (mario.x < 0) { mario.x = 0; mario.vx = 0; mario.sub = 0; mario.hIdx = 0x80; }
    dxX = mario.x - altX;   // tatsaechlicher Schritt (Wand, Steigung, Stoss)
    mario.y += mario.vy;

    const unten = bodenTest(mario.x, mario.y);
    const einwegTreffer = (() => {
      if (mario.vy <= 0) return false;
      const row = Math.floor((mario.y + 44 - 16) / 16);
      const a = blockId(mario.x + 12, mario.y + 44);
      const b = blockId(mario.x + 20, mario.y + 44);
      const drueber = Math.floor((altY + 44 - 16) / 16) < row;
      return drueber && (einweg(a) || einweg(b));
    })();

    /* Phase 93: zuerst die Plattform pruefen - sie liegt oft ueber dem Grund,
       und die Kachelprobe wuerde Mario sonst auf den Boden darunter setzen. */
    const plattformTreffer = mario.kontakt <= 0 ? plattformLandung(altY) : null;
    if (plattformTreffer) {
      mario.y = plattformTreffer.oben - 44;
      mario.vIdx = 0; mario.vy = 0; mario.boden = true; fallAktiv = false; rohrAusfahrt = false;
      mario.flatter = 12;
      marioPlattform = plattformTreffer.o;
    } else if (mario.kontakt <= 0 && mario.vy >= 0 && (unten || einwegTreffer)) {
      const row = Math.floor((mario.y + 44 - 16) / 16);
      mario.y = row * 16 - 28;
      mario.vIdx = 0; mario.vy = 0; mario.boden = true; fallAktiv = false; rohrAusfahrt = false;
      mario.flatter = 12;
      marioPlattform = null;
    } else {
      mario.boden = false;
      marioPlattform = null;
    }
    /* Kopfstoss (Phase 27/28): blockiert wird nur, was belegt ist -
       feste Landschaft/Wand (wand()), $7E (Decke) und $4A-$51
       (gemessen 20/28/56 px Stopp). $60, $38-$46 (Einweg), $48/$49
       (Muenze) sowie Deko $58-$5F, $61-$7D und $7F (Phase 28: 49 px,
       also freier Sprung) lassen den Kopf durch. */
    /* Der Bohrer liest wie $1993 nur die Kopfkachel ($A20D). Beim Fallen
       darf eine Kachel, die unter Mario liegt, nicht als Kopfkachel zaehlen;
       darum gilt der Spin-Zweig nur beim Aufwaertsflug. */
    /* Phase 161: beim Stampfen laeuft die Probe immer, nicht nur beim
       Steigen - sonst zerbrachen die Bloecke nur in den ersten Bildern. */
    if (mario.spin || mario.vIdx > 24) {
      const kc = Math.floor((mario.x + 16 - 8) / 16);
      const kr = Math.floor((mario.y + 28 - 16) / 16);
      const kid = (kc >= 0 && kc < W && kr >= 0 && kr < H) ? raster[kr * W + kc] : 0x60;
      const blockiert = wand(kid) || kid === 0x7E || (kid >= 0x4A && kid <= 0x51);
      if (blockiert) {
        /* Phase 47: 0x7E ist keine Bohrerkachel. Es reagiert nur als
           Kopfkachel (auch mit Spin) und wird dort zu 0x07; unter den
           Fuessen bleibt es unveraendert. */
        const neu = mario.spin && kid !== 0x7E
          ? bohrerStoss(kc, kr, kid, tasten)
          : kopfStoss(kc, kr, kid, tasten);
        /* Der Sprungblock ($19F6) schreibt wie der Blocktreffer $A460=2;
           deshalb meldet er nur 'block' (im kopfStoss-Zweig), kein Sprung. */
        if (!neu) { mario.vIdx = 24; mario.vy = 0; }
      }
    }

    /* $1352 / $18A6 / $1258: Mündung oder Seitenrohr erkennen */
    const unterFuss = blockId(mario.x + 12, mario.y + 44);
    // $18A6/$1258: Seitenrohr an der mittleren Probe (y+32) erkennen
    const rechtsId = blockId(mario.x + 20, mario.y + 32);
    const linksId = blockId(mario.x + 11, mario.y + 32);
    const mitteId = blockId(mario.x + 12, mario.y + 32);
    const warSeite = a221 === 3 || a221 === 4;
    if (mario.boden && (unterFuss & 0xFE) === 0x08) a221 = 1;
    else if ((rechtsId & 0xFC) === 0x0C || ((mitteId & 0xFC) === 0x0C && mario.blick > 0)) a221 = 3;
    else if ((linksId & 0xFC) === 0x0C && (mitteId & 0xFC) !== 0x0C) a221 = 4;
    else a221 = 0;
    if (!warSeite && (a221 === 3 || a221 === 4)) seiteWarte = 4;   // gemessen L08

    /* $12D1: Steigungsdrift, 1 px an ungeraden Bildern, kein Y-Code */
    a28a = 0;
    if (mario.boden && (frame & 1)) {
      const fussA = blockId(mario.x + 12, mario.y + 44);
      const fussB = blockId(mario.x + 20, mario.y + 44);
      const steig = [fussA, fussB].find(i => (i & 0xFE) === 0x04);
      if (steig === 0x05) { mario.x -= 1; a28a = 255; }
      else if (steig === 0x04) { mario.x += 1; a28a = 1; }
    }

    pruefeBloecke();
    /* Phase 93: Traeger je Bild neu bestimmen (Stehen, Aufspringen, Abgehen).
       Die Objektschleife verschiebt Mario danach um das dy der Plattform. */
    if (!marioPlattform) {
      for (const o of objekte) {
        if (o.klasse === 'plattform' && stehtAuf(o)) { marioPlattform = o; break; }
      }
    }
    if (marioPlattform) {
      mario.boden = true; fallAktiv = false; mario.vIdx = 0; mario.vy = 0;
    }
    if (unverwundbar > 0) unverwundbar--;
    if (schutz > 0) schutz--;
    for (const o of objekte) {
      if (o.tot) continue;
      /* Phase 162: Ein schlafendes Objekt (fern) wird nicht bewegt, nur
         geweckt, sobald die Kamera wieder in seine Naehe kommt. */
      if (o.fern) {
        if (!o.aktiv && Math.abs(o.x - cam.x) <= FERN_WECK &&
            Math.abs(o.y - cam.y) <= FERN_WECK) {
          o.fern = false; o.aktiv = true;
        } else if (!o.aktiv) continue;
      }
      /* Phase 133: Piranha-Feuer und Kanonen-Geschoss. Geradeaus, Wand oder
         Zeit beendet den Flug, Kontakt schadet Mario. */
      if (o.klasse === 'geschoss') {
        o.animT = (o.animT | 0) + 1;
        o.leben--;
        o.x += o.vx;
        o.y += o.vy;
        if (o.schussArt === 'piranha') o.teile = SCHUSS_PIRANHA[(o.animT >> 2) & 1];
        if (o.leben <= 0 || o.x < 0 || o.x > 4096 || o.y > 800) { o.tot = true; continue; }
        if (wand(blockId(o.x + (o.vx > 0 ? 6 : -6), o.y + o.box.y + 2))) { o.tot = true; continue; }
        if (mario.tot === 0 && kollision(o) && schutz === 0 && unverwundbar === 0 &&
            !optionen.unverwundbar) {
          o.tot = true;
          schaden();
        }
        continue;
      }
      /* Phase 49: getragener Panzer haengt am Kopf und wird nicht bewegt. */
      if (o.getragen) {
        if (mario.traegt === o) {
          o.x = mario.x + 7;
          o.y = mario.y - 1;
          o.vx = 0; o.vy = 0;
          o.animT = (o.animT | 0) + 1;
          continue;
        }
        o.getragen = false;
      }
      if (o.panzer) {
        o.animT = (o.animT | 0) + 1;
        if (o.fliegt) {
          o.x += o.vx;
          o.vy += 0.2;
          o.y += o.vy;
          /* Wand: der geworfene Panzer prallt zurueck statt liegen zu bleiben. */
          if (objektWand(o, o.vx)) { o.vx = -o.vx; o.vy = 0; }
          if (o.vy >= 0 && panzerBoden(o)) {
            o.y = Math.floor((o.y + 16) / 16) * 16 - 16;
            o.vy = 0; o.fliegt = false;
            /* Geworfener Panzer rollt weiter (2 px/Bild) und dreht an Waenden;
               im Original bleibt er nicht sofort liegen. */
            if (o.vx !== 0) { o.rollt = true; o.vx = 2 * Math.sign(o.vx); o.schutzT = 12; }
            else o.vx = 0;
          }
          if (o.y > 800) { einfrieren(o); continue; }
          /* Phase 156: Der geworfene Panzer raeumt Gegner schon im Flug ab,
             nicht erst nach dem Aufsetzen (Original: Kontakt zaehlt). */
          panzerGegner(o);
          continue;
        }
        if (o.rollt) {
          /* Rollender Panzer: trifft Gegner, dreht an Waenden und Kanten um,
             verletzt Mario seitlich (nach einer kurzen Schonzeit beim Wurf). */
          o.animT = (o.animT | 0) + 1;
          if (o.schutzT > 0) o.schutzT--;
          o.x += o.vx;
          if (objektWand(o, o.vx)) { o.x -= o.vx; o.vx = -o.vx; }
          /* Eine Kante beendet das Rollen nicht: der Panzer faellt weiter
             und rollt unten weiter. */
          if (!panzerBoden(o)) {
            o.y += 2;
            if (panzerBoden(o)) o.y = Math.floor((o.y + 16) / 16) * 16 - 16;
            if (o.y > 800) { einfrieren(o); continue; }
          }
          panzerGegner(o);
          /* Phase 156: B nimmt den rollenden Panzer wieder auf. Sonst rollte
             er endlos weiter, verliess das Bild und war als verbrauchter
             Listeneintrag fuer immer weg. Nach dem Wurf schuetzt schutzT
             vor dem sofortigen Wiederfangen. */
          if (mario.tot === 0 && o.schutzT === 0 && !mario.traegt && tasten.run && panzerNah(o)) {
            panzerAufnehmen(o);
            continue;
          }
          if (mario.tot === 0 && o.schutzT === 0 && !mario.traegt && kollision(o)) schaden();
          if (o.y > 800) { einfrieren(o); continue; }
          continue;
        }
        /* Ruhiger Panzer: faellt bis zum Boden und bleibt dort liegen. */
        if (!panzerBoden(o)) {
          o.y += 2;
          if (panzerBoden(o)) o.y = Math.floor((o.y + 16) / 16) * 16 - 16;
          if (o.y > 800) { einfrieren(o); continue; }
          continue;
        }
        /* Aufnehmen: B halten und seitlich am Panzer stehen. Die schmale
           Mario-Box (y+6..y+30) beruehrt die Panzerbox im Stand nur um 2 px,
           deshalb zusaetzlich eine Nahprobe auf Augenhoehe. */
        if (mario.tot === 0 && tasten.run && panzerNah(o)) panzerAufnehmen(o);
        continue;
      }
      /* Phase 31, Original $42D5: Objekte verlassen den Speicher, sobald sie
         mehr als 160 px neben der Kamera stehen (Bild-X 240 bzw. −80) oder
         senkrecht mehr als 160 px von ihr entfernt sind. Phase 162: Das ist
         nur noch ein Ruhezustand - Position und Zustand bleiben, geweckt wird
         bei FERN_WECK. Weg ist nur, was besiegt ist oder eingesammelt wurde. */
      if (o.boss) o.g = 'C';
      if (!o.boss && o.aktiv && !o.qsFest && !o.verwandelt && (o.x > cam.x + OBJEKT_ENTFERN || o.x < cam.x - OBJEKT_ENTFERN ||
                      o.y > cam.y + OBJEKT_ENTFERN || o.y < cam.y - OBJEKT_ENTFERN)) {
        /* Phase 162: Nur ein endgueltig besiebtes Objekt ist weg. Alles
           andere - Gegner, Items, Posen, Panzer - schlaeft an seiner
           Weltposition und kommt beim Zurueckkommen genau so wieder. */
        if (o.besiegt) o.tot = true;
        else einfrieren(o);
        continue;
      }
      /* Phase 31, Original $4C31: Erzeugen, sobald die Level-X das Fenster
         Kamera+112 erreicht; dabei wird der Zustand aus den Leveldaten neu
         gesetzt ($4CE9), die Laufposition bleibt also nicht erhalten. */
      if (o.boss) o.g = 'D';
      if (!o.aktiv) {
        const vor = o.x0 - cam.x;
        /* Fenster Kamera+88…+112: von vorn erreicht. Objekte, die noch nie
           im Speicher waren, erscheinen auch weiter links (Levelanfang). */
        const fenster = vor > 88 && vor <= OBJEKT_SPAWN_VOR;
        if (!o.verbraucht && (fenster || (!o.jemals && vor <= OBJEKT_SPAWN_VOR))) {
          abmelden(o, false); o.aktiv = true; o.jemals = true;
        } else continue;
      }
      /* Phase 97: Item-Pose (Arten 18/19/20/25). Vor dem Stoss unsichtbar und
         ohne Kontakt, nach dem Stoss 8 px aufwaerts (alle 2 Bilder 1 px) und
         dann still und aufnehmbar. Kein Gegnerpfad: die Pose kann Mario
         nicht treffen und nicht von ihm gestampft werden. */
      if (o.klasse === 'pose') {
        const pilz = o.kind === 17;
        if (o.versteckt) {
          const stoss = stossPunkte.find(p => Math.abs(o.y0 - p.y) < 16 && Math.abs(o.x0 - p.x) < 20);
          if (!stoss) continue;
          o.versteckt = false;
          o.poseZustand = 1;
          o.poseT = 0;
          o.animT = 0;
          /* Phase 100: der Pilz erscheint 16 px tiefer im Block und laeuft
             nach rechts (ROM: x 680 -> 707 in 54 Bildern). */
          if (pilz) { o.y = o.y0 + 16; o.richtung = 1; }
        }
        o.animT = (o.animT | 0) + 1;
        if (o.poseZustand === 1) {
          o.poseT++;
          if (o.poseT % 2 === 0) o.y -= 1;
          const ziel = pilz ? o.y0 + 8 : o.y0 - 8;
          if (o.y <= ziel) { o.y = ziel; o.poseZustand = 2; }
          continue;
        }
        if (pilz) {
          /* Phase 100: Pilz laeuft 0,5 px je Bild nach rechts und faellt am
             Blockrand auf den Boden (ROM-L01: y 448 -> 480). Bodenprobe am
             unteren Rand; eine Wand haelt ihn auf, statt ihn zu durchqueren. */
          if (!wand(blockIdRom(o.x + (o.richtung > 0 ? 15 : 1), o.y - 6))) {
            o.x += 0.5;
          }
          if (!fest(blockIdRom(o.x + 8, o.y))) o.y += 1;
          if (mario.tot === 0 && kollision(o)) {
            o.tot = true;
            setPower(1);
            letzteMeldung.push('power');
          }
          continue;
        }
        if (mario.tot === 0 && kollision(o)) {
          o.tot = true;
          const def = POSE_ART[o.kind];
          if (def.stern) { unverwundbar = STERN_DAUER; letzteMeldung.push('stern'); }
          else if (def.muenzen) {
            muenzen = Math.min(999, muenzen + def.muenzen);
            letzteMeldung.push('muenze');
          } else { setPower(def.wirkung); letzteMeldung.push('power'); }
        }
        continue;
      }
      /* Phase 42: Verwandlung laeuft ohne Boden-, Wand- oder Kollisionsprobe.
         Art 10 steht 64 Bilder still (Original f394-f458), Art 2 folgt dem
         gemessenen Bogen (88 Bilder) und verschwindet dann. */
      if (o.verwandelt) {
        o.animT = (o.animT | 0) + 1;
        const wt = o.verwandelT++;
        if (o.verwandelt === 10) {
          /* Original f394–f458 = 65 sichtbare Bilder; der Slot ist erst ab
             f459 inaktiv. wt 0 ist das erste Bild, also erst bei wt 65 weg. */
          if (wt >= 65) { o.besiegt = true; o.tot = true; }
        } else {
          const i = Math.min(wt, ART2_Y.length - 1);
          o.x = o.wx0 + ART2_X[i];
          o.y = o.wy0 + ART2_Y[i];
          /* Original f551–f638 = 88 sichtbare Bilder; der letzte Tabellenwert
             (Index 87) gehört noch zu f638, erst wt 88 entfernt den Slot. */
          if (wt >= ART2_Y.length) { o.besiegt = true; o.tot = true; }
        }
        continue;
      }
      /* Phase 97: Die Glocke in der Levelmitte (Art 23, ROM-Art $17) ist der
         Wiedereinstiegspunkt. Berührt Mario sie, ist sie weg (ROM $47D7 setzt
         $AF26 = 2 und gibt den Slot über $72D7 frei) und der nächste Start
         nach einem Tod liegt an ihrer Stelle. Keine andere Wirkung. */
      if (o.kind === 23) {
        /* Phase 161: Die Glocke bleibt stehen. Sie laeutet beim ersten
           Kontakt ($A460 = 12), wird zum Wiedereinstieg und schwingt danach
           aus. Vorher verschwand sie im Kontaktbild - im Bild sah das aus
           wie ein zerbrechender Block. */
        if (!o.gelaeutet && mario.tot === 0 && kollision(o)) {
          o.gelaeutet = true;
          o.schwing = 96;
          const boden = grundUnter(o.x0 + 4, o.y0);
          checkpoint = { x: o.x0 + 4, y: boden, camY: Math.max(72, Math.min(boden - 20, 704)) };
          letzteMeldung.push('glocke');
        }
        if (o.schwing > 0) o.schwing--;
        o.y = o.y0;
        continue;
      }
      /* Animationszeit in Bildern: die Framesaetze aus anim.js rechnen damit
         (Originalaufnahme: Slot+11 = $FFDB je Bild). */
      o.animT = (o.animT | 0) + 1;
      if (o.klasse === 'plattform') {
        /* Phase 93. Art 40/41: ROM $58BBA/$58BCB. Zustand 0 richtet die
           Blickrichtung nach Mario (+$5B407) und setzt die halbe Spanne
           ($14 = 20 bei Art 40, $2C = 44 bei Art 41). Danach 1 px je Bild:
           Zustand 1 hoch (Spanne), 2 runter (Spanne), dann 3/4 je 2*Spanne,
           Umschalten ueber `state ^= 7`. Das dy geht an den Traeger.
           Art 47/97: ROM $58E12. Wartet ($24), steigt auf Mario 64 px
           ($40), faellt nach dem Absteigen mit 16 Bildern Verzoegerung
           zurueck und bleibt unten stehen. Trainer-Dy = 1 px je Bild. */
        let dy = 0;
        if (o.kind === 40 || o.kind === 41) {
          const spanne = o.kind === 40 ? 20 : 44;
          if (o.plZustand === undefined) {
            o.plZustand = mario.y > o.y ? 2 : 1;
            o.plPhase = 0;
          }
          const z = o.plZustand;
          dy = (z === 1 || z === 3) ? -1 : 1;
          o.plPhase++;
          if (z === 1 || z === 2) {
            if (o.plPhase >= spanne) {
              o.plPhase = 0;
              o.plZustand = z === 1 ? 4 : 3;
            }
          } else if (o.plPhase >= spanne * 2) {
            o.plPhase = 0;
            o.plZustand = z ^ 7;
          }
          o.y += dy;
        } else if (o.kind === 47 || o.kind === 97) {
          if (o.rsZustand === undefined) { o.rsZustand = 3; o.rsLeg = 0; o.rsTimer = 0; }
          const reitet = marioPlattform === o;
          if (o.rsZustand === 3) {
            if (reitet) { o.rsZustand = 1; o.rsLeg = 64; }
          } else if (o.rsZustand === 1) {
            if (!reitet) { o.rsZustand = 2; o.rsTimer = 16; }
            else if (o.rsLeg > 0) { o.y -= 1; o.rsLeg--; dy = -1; }
          } else {
            if (reitet) { o.rsZustand = 1; o.rsTimer = 0; }
            else {
              let bewegen = true;
              if (o.rsTimer !== 0) {
                o.rsTimer--;
                if (o.rsTimer !== 0) bewegen = false;
              }
              if (bewegen && o.rsLeg < 64) { o.y += 1; o.rsLeg++; dy = 1; }
            }
          }
        }
        if (dy !== 0 && marioPlattform === o) {
          mario.y += dy;
          mario.boden = true; fallAktiv = false; mario.vIdx = 0; mario.vy = 0;
        }
        continue;
      }
      if (o.klasse === 'feuer') {
        /* Feuerball (Phase 31, Original L01 $A216=3): B (hier run) loest
           ihn aus, er fliegt 4 px/Bild in Blickrichtung, faellt 1 px/Bild
           und huepft am Boden (Screenshot t=30). Zwei gleichzeitig
           gemessen (zwei B-Drücke, zwei Baelle im Bild). Wand und Gegner
           sind nicht einzeln gemessen - hier: Wand loescht ihn, Gegner
           werden getroffen und verschwinden. */
        o.x += o.vx;
        /* Phase 63, Originalmessung (OAM Kachel 0x70, L01): der Ball springt
           am Boden 25 px hoch (Bild-Y 125 -> 100) und braucht dafuer 12
           Bilder, abwaerts wieder 12 - ein symmetrischer Bogen von ~24
           Bildern. Flug ohne Boden: 1 px/Bild Fall (Phase 31).
           Daraus: Sprungstart vy -4,0, Schwerkraft 0,35 px/Bild^2.
           Mit -4,2 waren es im Nachbau 27 px (der Bodenauslöser sitzt 1-2 px
           tiefer als der Aufsetzpunkt); mit -4,0 gemessen 25 px.
           Vorher sprang er mit vy -3 und Schwerkraft 1 nur 6 px hoch. */
        if (o.sprung) {
          o.y += o.vy;
          o.vy += 0.35;
        } else {
          o.vy = 1;
          o.y += o.vy;
        }
        if ((o.sprung ? o.vy > 0 : true) &&
            (fest(blockId(o.x + 2, o.y + 8)) || fest(blockId(o.x + 6, o.y + 8)))) {
          o.sprung = true;
          o.vy = -4.0;
        }
        if (wand(blockId(o.x + (o.vx > 0 ? 10 : -2), o.y + 4))) o.tot = true;
        for (const g of objekte) {
          if (g.tot || g === o || g.klasse === 'feuer' || g.klasse === 'power' || g.klasse === 'item') continue;
          const gx = g.x + g.box.x, gy = g.y + g.box.y;
          if (o.x < gx + g.box.w && o.x + o.box.w > gx && o.y < gy + g.box.h && o.y + o.box.h > gy) {
            toete(g); o.tot = true;
            letzteMeldung.push('gegner');
            break;
          }
        }
        if (o.y > 800 || o.x < cam.x - 32 || o.x > cam.x + 320 || o.animT > 220) o.tot = true;
        continue;
      }
      if (o.klasse === 'power') {
        /* Item (Phase 33). Belegt ist die Aufnahme ueber $A26C/$3455 und die
           Art-Tabelle; Bewegung und Einsammelradius sind im Original NICHT
           vermessen. Nachbau: faellt 1 px/Bild bis zum Boden, laeuft dann
           0,5 px/Bild, dreht an Waenden um. */
        /* Phase 36: sichtbare Freigabe. Waehrend der Aufstiegsphase ist das
           Item nicht aufnehmbar; erst danach gelten Fall und Kollision. */
        if (o.auftauch > 0) {
          o.y -= 1;
          o.auftauch--;
          if (o.auftauch === 0) { o.y = o.y0; o.gelandet = false; }
          continue;
        }
        if (!o.gelandet) {
          o.y += 1;
          if (fest(blockId(o.x + 4, o.y + 15)) || fest(blockId(o.x + 10, o.y + 15))) {
            const r = Math.floor((o.y + 15 - 16) / 16);
            o.y = r * 16 + 1; o.gelandet = true;
          }
          if (o.y > 780) o.tot = true;
        } else {
          o.x += o.vx;
          if (wand(blockId(o.x + (o.vx > 0 ? 15 : 1), o.y + 8))) o.vx = -o.vx;
        }
        if (o.x < cam.x - 48 || o.y > 800) o.tot = true;
        if (mario.tot === 0 && !o.tot && kollision(o)) {
          o.tot = true;
          if (o.art === 'stern') { unverwundbar = STERN_DAUER; letzteMeldung.push('stern'); }
          else if (o.art === 'einsup') { leben = Math.min(99, leben + 1); letzteMeldung.push('herz'); }
          else { setPower(o.wirkung | 0); letzteMeldung.push('power'); }
        }
        continue;
      }
      if (o.klasse === 'item') {
        /* Items bleiben an ihrem Platz (kein Lauffenster, keine Bodenprobe).
           Phase 31, ROM: $4C31 kopiert die 6 Rekordbytes unveraendert in den
           Slot, kein Schreibzugriff auf +3/+4 – der Stern haelt seine
           Level-Y. Gemessen L02 Art 20: Slot-Y exakt 424,0 ueber 103 Bilder,
           im Nachbau wippte er 424,8…426,0 (Erfindung aus Phase 6). */
        /* Phase 56: Auch Art 15 und 21 stehen still. Originalmessung L18
           (zwei Herzen, x 248/264, y 408) und L02 (Art 15, x 664, y 240):
           Slot-Y ueber 160 Bilder unveraendert. */
        if (o.kind !== 20 && o.kind !== 15 && o.kind !== 21) o.y = o.y0 + Math.sin((frame + o.kind * 7) / 26) * 2;
      } else if (o.kind === 79) {
        /* Phase 38, ROM $55FE + Originalmessung L07 (Levelsatz x 328/y 368):
           Kettenkugel. Beim Aktivieren rueckt das X einmal um 4 px nach links
           ($3D22 mit b=4, gemessen 328 -> 324). Danach laeuft der Zyklus
           $EC = $20 (32 Objektbilder = 64 Bilder Stillstand), $E8 = $40
           (32 Objektbilder je 2 px = 64 px in 64 Bildern), gespiegelt zurueck.
           Gemessen: y 368..432, x konstant 324, Stillstand 64 Bilder oben
           (Bild 247..310) und unten (121..184), Umkehr dort, Periode 252-256.
           Der Zyklus startet erst, wenn die Kugel im Bild ist (im Original
           wartet der Slot vorher in Zustand 1 und bewegt sich nicht). */
        if (!o.verschoben) { o.x = o.x0 - 4; o.verschoben = true; o.ketteT = 0; }
        if (!o.wach && o.y > cam.y - 24 && o.y < cam.y + 168) o.wach = true;
        if (o.wach) {
          const t = (o.ketteT | 0) % 256;
          o.ketteT = (o.ketteT | 0) + 1;
          if (t < 64) o.y = o.y0;
          else if (t < 128) o.y = o.y0 + (t - 64);
          else if (t < 192) o.y = o.y0 + 64;
          else o.y = o.y0 + 64 - (t - 192);
        }
      } else if (o.kind === 0x1F) {
        /* Phase 80: Art $1F (L02) ist ein FLIEGER, kein Laeufer. Original
           (temp/mario16/folge_rom.py, zwei Instanzen x 776/y 496 und
           x 928/y 448, gleiche Kurve bis auf 1 Bild Phase):
           13-14 Bilder Stillstand, dann -1 px je 2 Bilder = 0,5 px/Bild
           nach links; dabei taucht das Sprite in einer festen Kurve 16 px
           ab (Schritte -3,-2,-1,-2,-2,-1,-2,-1,-1 …) und kommt in
           derselben Kurve zurueck. Danach bleibt es auf Levelhoehe. */
        /* Bezug ist das Bild des Erscheinens im Spiel-Frame, kein eigener
           Zaehler: ein mitgezaehlter Zaehler laeuft nur, solange das Objekt
           aktiv ist. Messung: nach 130 Bildern Flug f1T 130, dann Kamera weg
           -> Objekt verlaesst den Speicher, f1T bleibt 130 stehen; beim
           naechsten Erscheinen zaehlte er weiter, waehrend die Kurve im
           Original wieder bei Bild 0 beginnt (das Sprite erschiene mitten im
           Sturzflug). Mit f1T0 = frame im Erscheinungsbild ist t1 immer die
           Zahl der Bilder seit dem Erscheinen. */
        if (o.f1T0 == null) o.f1T0 = frame;
        const t1 = frame - o.f1T0;
        o.f1T = t1;                    // nur fuer die Anzeige in K.state()
        /* Phase 80d: Steht Mario unter dem Flieger, wenn der normale Zyklus
           durch ist, beginnt der Angriffsbogen. Messung L02 (Slot 3, x 776):
           - Mario 112 px davor angehalten: 484 Bilder, y bleibt 480…496,
             Art bleibt $1F, kein Sturz (Slot wird nie frei).
           - Mario laeuft durch: y 496 -> 460 (36 px hoch, 10 Bilder halten)
             -> zurueck -> 502…524, dann Art 0 und Slot leer (55 Bilder).
           Die zweite Instanz (x 928/y 448) macht das nie, weil Mario sie
           nicht erreicht - der Ausloeser ist der Kontakt, nicht die Art. */
        if (o.f1A != null) {
          o.f1A++;
          if (o.f1A >= F1_ANGRIFF.length) { o.tot = true; o.f1A = 0; }
          else o.y = o.y0 + F1_ANGRIFF[o.f1A];
          continue;                 // Rest des Rumpfes gilt nur im Normalzyklus
        }
        /* Fahrt: ab dem Anlauf genau 1 px in jedem zweiten Bild, insgesamt
           F1_STRECKE px, dann bleibt er stehen und pendelt nur noch in der
           Hoehe. x laeuft ganzzahlig (776,775,775,774,774 …). Keine
           Wandprobe - die Kiste des Nachbaus traf die Deckenkachel $1E und
           stoppte ihn vier Bilder zu frueh; das Original laeuft unter der
           Decke durch. */
        /* Phase 80f: gemessene Kette (siehe Konstanten oben). f1Dip ist
           der Index im laufenden Tauchflug, -1 heisst Ruhe. */
        const F1_E1 = F1_ANLAUF + 2 * F1_STRECKE;       // 63: Ende Tauchflug 1
        const F1_T2 = F1_E1 + F1_RUHE1;                 // Beginn Tauchflug 2
        const F1_T3 = F1_T2 + F1_DIP2.length + F1_RUHE2; // Beginn Tauchflug 3
        let f1Dip = -1, f1Dir = -1;
        if (t1 < F1_E1) {
          o.y = o.y0 + (t1 >= 0 && t1 < F1_DIP.length ? F1_DIP[t1] : 0);
          f1Dip = t1;
        } else if (t1 < F1_T2) {
          o.y = o.y0;                                  // erste Ruhe (Angriff)
        } else if (t1 < F1_T2 + F1_DIP2.length) {
          f1Dip = t1 - F1_T2;                          // zweiter Tauchflug
          o.y = o.y0 + F1_DIP2[f1Dip];
        } else if (t1 < F1_T3) {
          o.y = o.y0;                                  // zweite Ruhe
        } else if (t1 < F1_T3 + F1_DIP2.length) {
          f1Dip = t1 - F1_T3; f1Dir = 1;               // dritter, nach rechts
          o.y = o.y0 + F1_DIP2[f1Dip];
        } else {
          o.y = o.y0;                                  // bleibt auf Levelhoehe
        }
        if (f1Dip >= F1_ANLAUF && f1Dip < F1_ANLAUF + 2 * F1_STRECKE && (f1Dip & 1)) {
          o.richtung = f1Dir;
          o.x += f1Dir;
        }
        /* Phase 80e/80f: Ausloeser = Marios Fuesse im 8-px-Band ueber der
           Objektkante und |dx| <= 24 (Level-X, aktuelle Objekt-X). Nur in
           der ersten Ruhe: in den spaeteren bleibt es auch beim Sprung
           bei $1F. Mario muss in der Luft sein (Stand: Fuesse 498). */
        const f1dx = o.x - mario.x;
        const f1Fuesse = mario.y + 30;
        if (t1 >= F1_E1 && t1 < F1_T2 && mario.tot === 0 && !mario.boden &&
            f1dx >= -F1_TRIGGER_DX && f1dx <= F1_TRIGGER_DX &&
            f1Fuesse < o.y && f1Fuesse >= o.y - F1_TRIGGER_BAND) o.f1A = 0;
      } else if (o.kind === 65 && daten.level >= 11) {
        /* Phase 95, ROM $630E -> $5A30E (`horizontal_pacer`, Mode B Art 65).
           Zustand 0 ($5A316): Kontakt $48, Blick zu Mario, Spanne 56 und
           Nachladen 112. Zustand 1/2: je Slotbild 1 px waagerecht, Spanne--;
           bei 0 wird 112 nachgeladen, Zustand ^= 3 und der Flip gedreht.
           Also 56 px hin, 112 px zurueck, dann 112 hin und zurueck.
           Der Slot laeuft in jedem zweiten Bild -> 0,5 px/Bild. */
        if ((frame & 1) === 0) {
          if (o.hpZustand === undefined) {
            o.hpZustand = mario.x > o.x ? 2 : 1;
            o.hpSpanne = 56;
            o.hpLeg = 112;
            o.richtung = o.hpZustand === 2 ? 1 : -1;
          } else {
            o.x += o.hpZustand === 1 ? -1 : 1;
            o.richtung = o.hpZustand === 1 ? -1 : 1;
            o.hpSpanne--;
            if (o.hpSpanne === 0) { o.hpSpanne = o.hpLeg; o.hpZustand ^= 3; }
          }
        }
      } else if (o.kind === 0x41 || o.kind === 0x53) {
        /* Phase 80, Originalmessung mit normalem Anlauf:
           L04 x 344/y 464 ($41) und L07 x 408/y 240 ($53): 18 Bilder nach
           dem Erscheinen still, danach x -1 px alle 4 Bilder (0,25 px/Bild),
           y dabei unveraendert (464 bzw. 240 ueber alle 300 Bilder).
           $41 pendelt zwischen x0-25 und x0+25: Start 344, Umkehr bei 319
           (Bild 118), danach zurueck und ueber 344 hinaus bis 365 (Bild 298).
           $53 zieht gerade durch (408 -> 337 in 300 Bildern, keine Umkehr).
           Die fruehere Einstufung als Vertikal-Schweber war falsch: der
           Nachbau hob $41 mit 0,4 px/Bild an und liess x stehen. */
        o.f41T = (o.f41T | 0) + 1;
        const t4 = o.f41T - 1;
        if (t4 >= 18 && ((t4 - 18) & 3) === 0) {
          if (o.kind === 0x41) {
            if (o.f41R !== 1 && o.f41R !== -1) o.f41R = -1;
            if (o.f41R < 0 && o.x <= o.x0 - 25) o.f41R = 1;
            else if (o.f41R > 0 && o.x >= o.x0 + 25) o.f41R = -1;
            o.x += o.f41R;
            o.richtung = o.f41R < 0 ? -1 : 1;
          } else {
            o.x -= 1;
            o.richtung = -1;
          }
        }
        o.y = o.y0;
      } else if (o.kind === 87 && daten.level <= 10) {
        /* Phase 92, ROM $59AAD (`blinking_drifter`, T1 Art 87): Zustand 0
           richtet nur Blickrichtung und Kontakt $48 ein; die Bewegung
           startet im Spawnzustand 1 (links). Alle 2 Bilder 1 px X, dazu
           ein 32-px-Bogen aus vier Legs zu 16 px: erst mit $7488 nach
           unten, dann $74A7 nach unten, $7488 nach oben, $74A7 nach oben.
           Der Index +16 laeuft bis 12, dann naechster Leg. */
        if (o.bdState === undefined) { o.bdState = 1; o.bdLeg = 1; o.bdPhase = 0; o.bdT = 0; }
        o.bdT++;
        if ((o.bdT & 1) === 0) {
          o.x += o.bdState === 1 ? -1 : 1;
          o.richtung = o.bdState === 1 ? -1 : 1;
          const auf = o.bdLeg >= 3;
          const tab = (o.bdLeg === 1 || o.bdLeg === 3) ? SPEED_UP_7488 : SLOW_DOWN_74A7;
          const s = tab[Math.min(o.bdPhase, 12)];
          o.y += auf ? -s : s;
          o.bdPhase++;
          if (o.bdPhase > 12) { o.bdPhase = 0; o.bdLeg = (o.bdLeg + 1) & 3; }
        }
      } else if (o.kind === 77 && daten.level <= 10) {
        /* Phase 92, ROM $59545 (`boo`, T1 $5545 / T2 $6773): Buu Huu.
           Nur jedes 4. Bild. Sieht Mario zu ihm hin (Blickrichtung und
           Objektseite gleich), bleibt es stehen (Zustand 0). Sieht Mario
           weg, verfolgt es ihn: 1 px X je 4 Bilder, Y ueber die 17
           Tempowerte $59125 (Index +24, 8 = neutral; kleiner 8 = aufwaerts).
           Kontaktklasse $48. */
        if ((frame & 3) === 0) {
          const seite = mario.x > o.x ? 1 : mario.x < o.x ? -1 : 0;
          const blick = mario.blick > 0 ? 1 : -1;
          if (blick !== seite) {
            o.booState = 0;
          } else {
            if (o.booState !== 1 && o.booState !== 2) {
              o.booState = seite > 0 ? 1 : 2;
              o.booLeg = 8;
            }
            if (o.booLeg === undefined) o.booLeg = 8;
            if (mario.y < o.y) { if (o.booLeg !== 0) o.booLeg--; }
            else if (o.booLeg !== 16) o.booLeg++;
            o.y += BOO_Y[o.booLeg];
            o.x += o.booState === 1 ? 1 : -1;
            o.richtung = o.booState === 1 ? 1 : -1;
          }
        }
      } else if (o.kind === 77 && daten.level >= 11) {
        /* Phase 95, ROM $6773 -> $5A773 (`cannon_ant`, Mode B Art 77).
           Zustand 0 ($5A778): Kontakt $4D, Blick zu Mario, Laufbudget 24 und
           Nachladen 48. Zustand 1/2: 1 px waagerecht je Slotbild, Budget--;
           bei 0 Zielphase: Sprite $94 (Mario ueber der Figur) bzw. $93,
           Zaehler 16. Danach feuert sie (Anim 78, Sprite $91, SFX 17),
           Zustand 4 mit 32 Bildern, dann Sprite $92, Richtung ^= 3 und
           Budget 48. Geschoss seit Phase 133: Sprite $91 aus $CF11, geradeaus.
           Das Muster ist in L12/L19 "Verfolger/Laeufer"; der Laeufer-Zweig
           darf diese Art in Level 11+ nicht mehr uebernehmen. */
        if ((frame & 1) === 0) {
          if (o.caZustand === undefined) {
            o.caZustand = mario.x > o.x ? 2 : 1;
            o.caBudget = 24;
            o.caLeg = 48;
            o.caPhase = 0;
            o.caMerker = o.caZustand;
            o.richtung = o.caZustand === 2 ? 1 : -1;
          } else if (o.caZustand === 1 || o.caZustand === 2) {
            o.x += o.caZustand === 1 ? -1 : 1;
            o.richtung = o.caZustand === 1 ? -1 : 1;
            o.caBudget--;
            if (o.caBudget === 0) {
              o.caMerker = o.caZustand;
              o.caZustand = 3;
              o.caTimer = 16;
              o.caZiel = mario.y < o.y ? 'oben' : 'waagerecht';
            }
          } else if (o.caZustand === 3) {
            if (o.caTimer !== 0) o.caTimer--;
            else {
              /* Phase 133, ROM $5A773: Schuss mit Sprite $91 (SFX 17). Ziel
                 waagerecht bzw. leicht nach oben, wenn Mario darueber steht. */
              const dir = mario.x < o.x ? -1 : 1;
              const hoch = mario.y < o.y - 16 ? -0.75 : 0;
              schuss('kanone', o.x + dir * 10, o.y - 8, dir * SCHUSS_TEMPO.kanone, hoch);
              letzteMeldung.push('schuss');     // Phase 134: ROM-Ton 17
              o.caZustand = 4; o.caTimer = 32; o.caPhase = 1;
            }
          } else {
            o.caTimer--;
            if (o.caTimer === 0) {
              o.caZustand = o.caMerker ^ 3;
              o.caBudget = o.caLeg;
              o.richtung = o.caZustand === 1 ? -1 : 1;
            }
          }
        }
      } else if (o.kind === 87 && daten.level >= 11) {
        /* Phase 95, ROM $6A71 -> $5AA71 (`waiting_bobber`, Mode B Art 87).
           Zustand 0 ($5AA7B): Kontakt $48, Zustand 3, Stufe 8 und Spanne 8.
           Zustand 3 wartet, bis Mario waagerecht weniger als 32 px entfernt
           steht ($5AA8E, nur x), dann Zustand 1. Zustand 1/2: 1 px nach oben
           bzw. unten je Slotbild, Stufe--; bei 0 Stufe = Spanne, Zustand ^= 3.
           Der Slot laeuft in jedem zweiten Bild -> 0,5 px/Bild, Hub 8 px.
           Muster in L18 "Verfolger/Laeufer", daher vor dem Laeufer-Zweig. */
        if ((frame & 1) === 0) {
          if (o.wbZustand === undefined) { o.wbZustand = 3; o.wbLeg = 8; o.wbSpanne = 8; }
          else if (o.wbZustand === 3) {
            if (Math.abs(mario.x - o.x) < 32) o.wbZustand = 1;
          } else {
            o.y += o.wbZustand === 1 ? -1 : 1;
            o.wbLeg--;
            if (o.wbLeg === 0) { o.wbLeg = o.wbSpanne; o.wbZustand ^= 3; }
          }
        }
      } else if ((o.kind === 62 || o.kind === 53) && daten.level <= 10) {
        /* Phase 95: Art 53 und 62 teilen den Koerper $5902D. Art 53 traegt in
           L4 das Muster "Laeufer"; der Zweig muss deshalb VOR dem Laeufer-Zweig
           stehen, sonst laeuft die Figur als gewoehnlicher Laeufer. Grafik und
           Zeiten siehe p62Koerper/p62Grafik. */
        p62Koerper(o);
      } else if (String(o.muster || '').indexOf('Läufer') >= 0) {
        /* Phase 31: Der Läufer steht nach dem Erzeugen noch still und läuft
           erst los, wenn sein Sprite im Bild ist – gemessen L12 Art 77:
           Spawn f120 (Bild-X 192, x 328), erste Bewegung f138 (Bild-X 172);
           L21 Art 34: f77 → f101 (Bild-X 170); L01 Art 9: f501 → f525.
           Das Sprite reicht von o.x−16 bis o.x, steht also im Bild, sobald
           o.x − 16 unter Kamera+80 liegt. */
        o.weckt = true;
        if (o.weckt && o.x - 16 < cam.x + 80) {
        o.x += o.vx;
        o.richtung = o.vx < 0 ? -1 : 1;
        if (o.kind === 1) {
          /* Phase 41c, Originalmessung L01: Art 1 ruft keine Wandprobe auf
             (nur $4378, $44EA/$4462 fuer die Kanten). Die Nachbau-Wandprobe
             traf im Bodenraster die Kachel $00 und drehte die Figur bei 586
             vorzeitig. */
          if (o.kante > 0) o.kante--;
          else if (objektWandDrin(o, o.vx)) {
            /* Stein/Block vor der Figur: umdrehen statt hineinlaufen. */
            if (!objektWandDrin(o, -o.vx)) {
              o.vx = -o.vx;
              o.richtung = o.vx < 0 ? -1 : 1;
            }
            o.kante = 8;
          }
          else if (!objektBodenRom(o)) {
            o.vx = -o.vx;
            o.richtung = o.vx < 0 ? -1 : 1;
            o.kante = 8;
          }
        } else if (objektWand(o, o.vx)) {
          /* aus der Wand schieben und umdrehen (ROM $3B04-Proben); sitzt das
             Objekt in einer engen Nische, bleibt es stehen statt zu pendeln */
          if (!objektWand(o, -o.vx)) {
            o.vx = -o.vx;
            o.x += o.vx;
          }
        } else if (objektBoden(o)) {
          /* Läufer mit Bodenprobe kehren an der Kante um ($3B40). Die Sperre
             verhindert das Pendeln direkt an der Kante. */
          if (o.kante > 0) o.kante--;
          else if (String(o.muster || '').indexOf('Bodenprobe') >= 0 &&
                   !objektBodenVorn(o)) {
            o.vx = -o.vx;
            o.kante = 8;
          }
        }
        }
        /* Phase 104: Nur Art 9 faellt, wo kein Grund unter dem Anker liegt.
           ROM-Messung L01, Slot x 1080/y 464 (Bild 903…1109): der Anker
           liegt auf der Oberkante der Standkachel; 34 Bilder nach dem
           Erscheinen beginnt der Fall, y 464 -> 480 in 10 Slotbildern mit
           der Kurve $5B451 (1,1,1,2,1,2,2,1,2,3), dann 116 Bilder auf 480,
           danach 480 -> 496 (2,3,3,3,2,3 = Index 12…17 derselben Kurve, der
           Zaehler laeuft also weiter) und weiter nach links auf 496. Der
           Slot rechnet nur jedes 4. Bild. Die Standkacheln: x 1080 Reihe 30
           `$27` (fest), ab x 1040 Reihe 30 `$7a` (Luft), darunter Reihe 31.
           Art 1 dreht dagegen an der Kante um (Phase 41c), Art 53/5/61
           schweben (Phase 103) – keine pauschale Schwerkraft. */
        if (o.kind === 9 && (frame & 3) === 0) {
          if (!objektBodenRom(o)) {
            o.y += FALL_SPEED[Math.min(o.fallT | 0, FALL_SPEED.length - 1)];
            o.fallT = (o.fallT | 0) + 1;
            /* Schritte bis 3 px: nie in die Kachel sinken. */
            while (o.y > 1 && fest(blockIdRom(Math.floor(o.x), Math.floor(o.y) - 1))) o.y--;
          }
        }
      } else if (String(o.muster || '').indexOf('Vertikal') >= 0) {
        /* Phase 17, Messung im Original:
           Art 17 und 19 stehen voellig still (x- und y-Spanne 0 ueber 257 bzw.
           355 Bilder), Art 58 senkt sich in 8-Bild-Schritten um 2 px bis
           24 px unter den Startpunkt und bleibt dann stehen (L12: y 400 -> 424
           in 96 Bildern, danach Ruhe). Die frueher pauschale Sinusbewegung
           bleibt nur fuer die nicht gemessenen Arten. */
        if (o.kind === 17) {
          /* Phase 36, ROM $4712 + Originalmessung L01 x 680:
             Phase 0 = Ruhe (200 Bilder still). Kommt Mario nahe, Phase 1:
             8 Bilder lang Y += 1 (8 px absinken), dann Phase 3: X += 0,5
             px/Bild nach rechts; an einer Wand dreht es (Phase 2 = links).
             Ohne Boden vor dem Fuss faellt es (Phase 5) und verschwindet. */
          if (!o.wach) {
            if (Math.abs(mario.x - o.x) < 24 && Math.abs(mario.y - o.y) < 48) {
              o.wach = true; o.phase = 1; o.phaseT = 8; o.vy = 0;
            }
          }
          if (o.wach) {
            if (o.phase === 1) {
              o.y += 1; o.phaseT--;
              if (o.phaseT <= 0) { o.phase = 3; o.vx = 0.5; }
            } else if (o.phase === 2 || o.phase === 3) {
              const dir = o.phase === 3 ? 1 : -1;
              o.x += 0.5 * dir;
              o.richtung = dir;      // Blickrichtung folgt der Laufrichtung
              o.lauf = (o.lauf || 0) + 0.5;
              if (objektWand(o, dir)) {
                o.phase = o.phase === 3 ? 2 : 3;
                o.x += o.phase === 3 ? 0.5 : -0.5;
              } else if (o.lauf >= 40) {
                /* Messung: nach 40 px Weg (x 680 -> 720) beginnt der Fall. */
                o.phase = 5; o.vy = 0;
              }
            } else if (o.phase === 5) {
              o.vy += 0.5; o.y += o.vy;
              if (o.y > 780 || o.x < cam.x - 96) o.tot = true;
            }
          }
        } else if (o.kind === 58) {
          /* Messung L6 (x = 2944): y pendelt zwischen 698 und 736, also
             +-19 px um die Levelhoehe, eine Richtung in 180 Bildern
             (0,21 px/Bild), in 2-px-Schritten. */
          const t = (o.animT | 0) % 360;
          const roh = 19 * Math.sin(2 * Math.PI * t / 360);
          o.y = o.y0 + Math.round(roh / 2) * 2;
        } else if (o.kind === 12) {
          /* Phase 15, ROM $44E0 + Messung L22 (x 480, 1500 Bilder): x steht
             fest 480. Ein Zyklus dauert 176 Bilder: 64 Bilder aufwaerts mit
             0,5 px/Bild (32 px, 496 -> 464), sofort 64 Bilder abwaerts, dann
             48 Bilder Pause unten. ROM: $E8 = $20 Zaehler, Schritt 1 px je
             Objektbild, $EC = $18 Pause; Umkehrpunkte y 496/464, Perioden
             exakt 176. */
          const t = (o.animT | 0) % 176;
          const hoch = t < 64 ? t * 0.5 : (t < 128 ? (128 - t) * 0.5 : 0);
          o.y = o.y0 - hoch;
        } else if (o.kind === 86) {
          /* Phase 32, ROM $59A6 + eigene Messung L08 (Slot 0, 900 Bilder,
             Phasenbyte +15 je Bild): patrouillierender Huepfer.
             Phase 5: 64 Bilder y −1 (496 -> 432); 6: 6 Bilder y +1,5
             (432 -> 441); 7: 16 Bilder y +0,5 (441 -> 449); dann seitlich je
             32 Bilder 24 px (0,75/Bild) und 0,25 px/Bild absinken: 1 links,
             3 rechts, 2 rechts, 4 links (gemessen f151/f183/f215/f247:
             x 309->285->309->333->309, y 449->457->465->473->481). Ist der
             Ausgangsboden y0 wieder erreicht, beginnt Phase 5 neu – gemessen
             x 285…333, Zyklus 276 Bilder, Drift 3 px je Zyklus. */
          if (!o.phase) { o.phase = 5; o.phaseT = 64; }
          if (o.phase === 5) {
            o.y -= 1; o.phaseT--;
            if (o.phaseT <= 0) { o.phase = 6; o.phaseT = 6; }
          } else if (o.phase === 6) {
            o.y += 1.5; o.phaseT--;
            if (o.phaseT <= 0) { o.phase = 7; o.phaseT = 16; }
          } else if (o.phase === 7) {
            o.y += 0.5; o.phaseT--;
            if (o.phaseT <= 0) { o.phase = 1; o.phaseT = 32; }
          } else {
            const dir = (o.phase === 1 || o.phase === 4) ? -1 : 1;
            o.x += 0.75 * dir; o.y += 0.25; o.phaseT--;
            o.richtung = dir;
            if (o.y >= o.y0) { o.y = o.y0; o.phase = 5; o.phaseT = 64; }
            else if (o.phaseT <= 0) {
              o.phase = o.phase === 1 ? 3 : o.phase === 3 ? 2 : o.phase === 2 ? 4 : 1;
              o.phaseT = 32;
            }
          }
        } else if (OBJEKT_FEST[o.kind]) {
          /* Phase 86: gemessenes Stillstehen (Zahlen an OBJEKT_FEST). Gesetzt
             wird y jeden Bild neu – nicht nur "Drift weglassen" –, damit auch
             ein anderer Schreibzugriff das Objekt nicht verschiebt. */
          o.y = o.y0;
        } else if (o.kind === 0x0C) {
          /* Phase 88, Originalmessung $0C an drei Stellen: L8 x 672
             (y0 496, 301 B), L22 x 480 (y0 496) und L23 x 992 (y0 528).
             Takt: 50 Bilder Ruhe auf y0, dann 32 px aufwaerts mit 1 px je
             2 Bilder (64 B), 2 Bilder oben, 32 px abwaerts (62 B),
             Periode 176 Bilder. Vorher lief die grobe Sinusform (+-0,4).
             Eigener Zaehler: o.animT bleibt bei diesen Objekten bei 50 stehen. */
          o.f0c = ((o.f0c | 0) + 1) % 176;
          const t0c = o.f0c;
          o.y = o.y0 - (t0c < 50 ? 0 : t0c < 114 ? (t0c - 50) * 0.5 : 32 - (t0c - 114) * 0.5);
        } else if ((o.kind === 7 && daten.level <= 10) ||
                   (o.kind === 66 && daten.level >= 11)) {
          /* Phase 92, ROM $584CB (`pipe_bobber` Richtung unten, T1 Art 7 und
             T2 Art 66): Piranha kommt aus einem Rohr in der Decke. Zustand 0
             wartet, solange Mario naeher als 24 px steht; dann 32 Schritte
             y += 1 (im Original 1 px je Aufruf, der Slot laeuft nur jedes
             zweite Bild -> 0,5 px/Bild wie bei Art 12 gemessen), 32 zurueck,
             danach 24 Schritte Ruhe. */
          if (o.pbState === undefined) {
            o.pbState = 0; o.pbT = 0; o.pbY = o.y0; o.pbLeg = 0;
          }
          if (o.pbState === 0) {
            o.y = o.pbY;
            if (Math.abs(mario.x - o.x) >= 24) { o.pbState = 1; o.pbLeg = 32; o.pbT = 0; }
          } else {
            o.pbT++;
            if ((o.pbT & 1) === 0) {
              if (o.pbState === 1) {
                o.y += 1; o.pbLeg--;
                if (o.pbLeg === 0) { o.pbState = 2; o.pbLeg = 32; }
              } else if (o.pbState === 2) {
                o.y -= 1; o.pbLeg--;
                if (o.pbLeg === 0) { o.pbState = 3; o.pbLeg = 24; }
              } else {
                o.pbLeg--;
                if (o.pbLeg === 0) { o.pbState = 0; o.y = o.pbY; }
              }
            }
          }
        } else if (o.kind === 95 && daten.level >= 11) {
          /* Phase 92, ROM $5B28C (`floater95`, T2 Art 95): schwebt
             waagerecht. Leg 0 nutzt die 19er-Kurve $74A1 (18 Schritte,
             32 px), danach die Fallkurve $5B488; am Ende eines Legs wird
             die Kurve gewechselt, nach der $74A1-Kurve dreht es um. */
          if (o.flState === undefined) { o.flState = 1; o.flLeg = 0; o.flPhase = 0; }
          const tab = o.flLeg === 0 ? STEP_74A1 : FALL_SPEED;
          const s = tab[Math.min(o.flPhase, tab.length - 1)];
          o.x += (o.flState === 1 ? -1 : 1) * s;
          o.richtung = o.flState === 1 ? -1 : 1;
          if (o.flPhase !== 18) o.flPhase++;
          if (o.flPhase === 18) {
            o.flPhase = 0; o.flLeg ^= 1;
            if (o.flLeg !== 0) o.flState = o.flState === 1 ? 2 : 1;
          }
        } else if (o.kind === 66 && daten.level === 4) {
          /* Phase 93, ROM $5945A (`landing_walker`, L4). Art 65 bleibt bei
             der Originalmessung aus Phase 80 ($41 in L04: 18 Bilder still,
             dann 1 px je 4 Bilder, y fest, Pendeln ±25) – die gemessene
             Bewegung ist maßgeblich, auch wenn $59431 denselben Koerper
             aufruft. Fuer Art 66 fehlt eine solche Messung; hier gilt der
             ROM-Koerper: 
             Zustand 1/2 laeuft im geteilten Koerper $582FB/$5831A – an
             geraden Bildern 1 px und Wandprobe, an ungeraden die Bodenprobe
             ($3B40) und an der Kante Richtungswechsel. Alle anderen
             Zustaende fallen mit der Kurve $5B451 (21 Stufen); beim
             Aufsetzen wird die Richtung nach Mario gesetzt, Kontakt 77
             (Art 65) bzw. 72 (Art 66). Start- und Folgezustand sind belegt:
             $8CA8 legt den Slot neu an und loescht +9..+31, also steht das
             Zustandsbyte +15 auf 0 (Fallkoerper). Beim Aufsetzen setzt
             $5B3C6 es auf 2 (Mario-X groesser) bzw. 1 (kleiner oder gleich)
             – dieselbe Regel wie im Nachbau. */
          if (o.lwZustand === undefined) { o.lwZustand = 0; o.lwFall = 0; }
          if (o.lwZustand !== 1 && o.lwZustand !== 2) {
            if (objektBoden(o)) {
              o.lwFall = 0;
              o.lwZustand = mario.x > o.x ? 2 : 1;
              o.richtung = o.lwZustand === 2 ? 1 : -1;
            } else {
              o.y += FALL_SPEED[Math.min(o.lwFall, 21)];
              if (o.lwFall < 21) o.lwFall++;
            }
          } else {
            const dir = o.lwZustand === 2 ? 1 : -1;
            if ((frame & 1) === 0) {
              o.x += dir;
              if (objektWand(o, dir)) {
                o.x -= dir;
                o.lwZustand = o.lwZustand === 2 ? 1 : 2;
                o.richtung = -o.richtung;
              }
            } else if (!objektBoden(o)) {
              o.lwZustand = o.lwZustand === 2 ? 1 : 2;
              o.richtung = -o.richtung;
            }
          }
        } else if (o.kind === 64 && daten.level <= 10) {
          /* Phase 92, ROM $593DA (`ceiling_dropper`, T1 Art 64): haengt an
             der Decke. Zustand 0 wartet, bis Mario naeher als 48 px ist;
             dann faellt es mit der Kurve $5B451 (+1 px) und landet; danach
             steigt es 1 px/Bild, bis die Deckenprobe (18 px) stoppt. */
          if (o.cdState === undefined) { o.cdState = 0; o.cdPhase = 0; o.cdT = 0; }
          if (o.cdState === 0) {
            if (Math.abs(mario.x - o.x) < 48) o.cdState = 1;
          } else if (o.cdState === 1) {
            if (objektBoden(o)) { o.cdPhase = 0; o.cdState = 2; }
            else {
              o.y += FALL_SPEED[Math.min(o.cdPhase, FALL_SPEED.length - 1)] + 1;
              o.cdPhase++;
            }
          } else {
            o.cdT++;
            if (fest(blockIdRom(Math.floor(o.x), Math.floor(o.y) - 18))) {
              o.cdState = 0;
            } else {
              o.y -= 1;
            }
          }
        } else if (o.kind === 67 && daten.level <= 10) {
          /* Phase 92, ROM $59487 (`resting_bobber`, T1 Art 67): 128 Bilder
             Ruhe, dann 15 Schritte aufwaerts mit der Kurve $5B481, 48
             Bilder Ruhe, dann 1 px je 2 Bilder abwaerts bis zum Startpunkt,
             64 Bilder Ruhe, wieder aufwaerts. */
          if (o.rbState === undefined) {
            o.rbState = 0; o.rbTimer = 0; o.rbPhase = 0; o.rbLeg = 0; o.rbY = o.y0;
          }
          if (o.rbState === 0) {
            o.rbState = 1; o.rbTimer = 128; o.rbLeg = 0; o.rbPhase = 0;
          } else if (o.rbState === 1) {
            if (o.rbTimer > 0) o.rbTimer--;
            else {
              const s = BOUNCE_SPEED[Math.min(o.rbPhase, 14)];
              o.y -= s; o.rbLeg += s; o.rbPhase++;
              if (o.rbPhase >= 15) { o.rbPhase = 0; o.rbTimer = 48; o.rbState = 2; }
            }
          } else {
            if (o.rbTimer > 0) o.rbTimer--;
            else if ((frame & 1) === 0) {
              o.y += 1; o.rbLeg--;
              if (o.rbLeg <= 0) { o.rbTimer = 64; o.rbState = 1; o.rbLeg = 0; o.rbPhase = 0; }
            }
          }
        } else if (o.kind === 80 && daten.level >= 11) {
          /* Phase 92, ROM $5A992 (`vertical_patroller`, T2 Art 80):
             64 Schritte abwaerts, dann 64 aufwaerts, je 1 px auf geraden
             Bildern; Kontaktklasse $48. Bildtakt: alle 2 Bilder. */
          if (o.vqState === undefined) { o.vqState = 1; o.vqLeg = 64; o.vqT = 0; }
          o.vqT++;
          if ((o.vqT & 1) === 0) {
            o.y += o.vqState === 1 ? 1 : -1;
            o.vqLeg--;
            if (o.vqLeg === 0) { o.vqLeg = 64; o.vqState = o.vqState === 1 ? 2 : 1; }
          }
        } else if (o.kind === 13) {
          /* Phase 91, ROM $58541 (T1/T2 $4541, sml2-rs `fire_piranha`):
             Feuer-Piranha im Rohr. Zustand 0 wartet, solange Mario naeher
             als 24 px steht ($5B4B4, Schwelle $18); dann 32 Bilder y -= 1,
             48 Bilder Maul offen, 32 Bilder y += 1, danach Ruhe: 4 Takte,
             jeder nur alle 8 Bilder ($585CB), also 32 Bilder. Am Ende der
             Maulphase feuert sie (Phase 133, Anim 14: Kacheln 205/206). */
          if (o.p13 === undefined) { o.p13 = 0; o.p13t = 0; o.p13y = o.y0; }
          if (o.p13 === 0) {
            o.y = o.p13y;
            if (Math.abs(mario.x - o.x) >= 24) { o.p13 = 1; o.p13t = 32; }
          } else if (o.p13 === 1) {
            o.y -= 1; o.p13t--;
            if (o.p13t <= 0) { o.p13 = 2; o.p13t = 48; }
          } else if (o.p13 === 2) {
            o.p13t--;
            if (o.p13t <= 0) {
              /* Phase 133, ROM $58541: jetzt feuert die Pflanze (Anim 14). */
              schuss('piranha', o.x, o.y - 8, mario.x < o.x ? -SCHUSS_TEMPO.piranha : SCHUSS_TEMPO.piranha, 0);
              o.p13 = 3; o.p13t = 32;
            }
          } else if (o.p13 === 3) {
            o.y += 1; o.p13t--;
            if (o.p13t <= 0) { o.p13 = 4; o.p13t = 4; }
          } else if ((frame & 7) === 0) {
            o.p13t--;
            if (o.p13t <= 0) { o.p13 = 0; o.y = o.p13y; }
          }
        } else if (o.kind === 102) {
          /* Phase 95, ROM $6C3C -> $5AC3C (`proximity_dropper`, Mode B
             Art 102, nur L25). Zustand 0 ($5AC44): Blink 16, Kontakt $48,
             Zustand 3. Zustand 3 wartet, bis Mario weniger als 48 px
             entfernt steht ($5AC64). Zustand 1: faellt mit $7488 + 1 px je
             Slotbild (Index 0..21), bis die eigene Bodenprobe greift; dann
             Zustand 2 und Ton 10. Zustand 2: steigt 1 px je Slotbild, bis
             32 px ueber dem Anker eine Wand/Decke (Kachel < $38) steht,
             dann zurueck in Zustand 3. Der Sprite-Zyklus alle 2 Bilder
             ($5AC75, Deltas -2/+1/+1) bleibt ungemalt. */
          if ((frame & 1) === 0) {
            if (o.pdZustand === undefined) { o.pdZustand = 3; o.pdPhase = 0; }
            else if (o.pdZustand === 3) {
              if (Math.abs(mario.x - o.x) < 48) o.pdZustand = 1;
            } else if (o.pdZustand === 1) {
              if (objektBodenRom(o)) { o.pdPhase = 0; o.pdZustand = 2; }
              else {
                const s = FALL_SPEED[Math.min(o.pdPhase, 21)];
                if (o.pdPhase !== 21) o.pdPhase++;
                o.y += s + 1;
              }
            } else if (o.pdZustand === 2) {
              if (wand(blockIdRom(o.x, o.y - 32))) o.pdZustand = 3;
              else o.y -= 1;
            }
          }
        } else if ((o.kind === 7 && daten.level >= 11) ||
                   (o.kind === 95 && daten.level <= 10)) {
          /* Phase 91, ROM $59E06 (`vertical_pacer`, T2[7] und T1[95]):
             48 px aufwaerts, 1 px je zwei Bilder, dann 16 Takte Pause,
             danach 48 px abwaerts und wieder 16 Takte Pause. Der Takt
             laeuft auf geraden Bildern (der Slot wird nur jedes zweite
             Bild aufgerufen). Ein Zyklus dauert 96+32+96+32 = 256 Bilder. */
          if (o.vpLeg === undefined) { o.vpLeg = 48; o.vpDir = -1; o.vpPause = 0; o.vpT = 0; }
          o.vpT++;
          if ((o.vpT & 1) === 0) {
            if (o.vpPause > 0) o.vpPause--;
            else {
              o.y += o.vpDir;
              o.vpLeg--;
              if (o.vpLeg === 0) { o.vpLeg = 48; o.vpPause = 16; o.vpDir = -o.vpDir; }
            }
          }
          o.richtung = -1;
        } else if (o.kind === 18 || o.kind === 19 || o.kind === 20 ||
                   o.kind === 21 || o.kind === 22 || o.kind === 25) {
          /* Stillstehende Arten. Art 18 teilt sich die ROM-Routine mit Art 19
             ($4758), Messung L32 (x 200/y 88) ueber 300 Bilder ohne Regung.
             Art 22 ebenfalls unbewegt (Phase 15, L07 x 2984/y 280, 1400
             Bilder). Phase 88 hat die Sperre fuer $11 und $13 bestaetigt:
             $11 steht in L25/L22/L6/L7/L8/L11 (139 bis 2404 Bilder je Slot),
             $13 in L5/L28/L23 (298 bis 1155) mit x und y exakt still.
             Phase 135 (Originalmessung, PyBoy): auch $14 (Art 20) und $15
             (Art 21) stehen still – $14 in L01 (2440/440, 182 B), L02
             (392/424, 182 B) und L26 (920/440, 3575 B), $15 in L01
             (2424/440, 182 B), L03 (984/136, 213 B) und L18 (248/408,
             264/408, 904/200, je 179–183 B), x- und y-Spanne ueberall 0.
             Vorher lief fuer beide die alte Sinusbewegung. */
          o.y = o.y0;
        } else if (o.kind !== 17) {
          o.y += (Math.sin(frame / 30 + o.kind) > 0 ? 0.4 : -0.4);
        }
      } else if (String(o.muster || '').indexOf('Fällt') >= 0) {
        o.y += 1;
      }
      /* Aus dem Level gefallen oder links heraus: Objekt entfernen (ROM $72D7).
         Maß ist die Levelgrenze, nicht die Kamera – sonst verschwinden Gegner,
         die nur unterhalb des sichtbaren Ausschnitts stehen. */
      if (o.y > 800) {
        if (o.besiegt) o.tot = true;
        else einfrieren(o);           // Phase 162: schlaeft statt zu verschwinden
      }
      /* Phase 42, ROM $2DC9-$2E71: der Stampfer greift auch dann, wenn die
         Boxen noch nicht ueberlappen – Mario darf bis 8 px (mit dem
         $2F21-Versatz bis 12 px) ueber der Boxoberkante stehen. Ohne diese
         Probe lief Mario in L01 neben Art 9 vorbei, statt ihn zu stampfen. */
      /* Phase 52: 0x5D ist der Kontakt-Tod in L05. Der aktive Effekt
         (Status 0x4D, L05-Slots y 688/672) loest erst am gemessenen
         Kontaktpunkt x 233/y 740 aus, nicht schon beim Vorbeifall. */
      const l05Kontakt = daten.level === 5 && o.kind === 93 && o.y0 >= 600 &&
        mario.y >= 740 && mario.x >= o.x - 23 && mario.x <= o.x + 8;
      /* Phase 55: Auch die aktiven L22-0x5D-Effekte setzen im Original
         $A201=0x5F und $A224=0xFF; der Kontakt beginnt an der Box. */
      const l22Kontakt = daten.level === 22 && o.kind === 93 &&
        !o.deko && kollision(o);
      if ((l05Kontakt || l22Kontakt) &&
          !o.kontaktTod && mario.tot === 0) {
        o.kontaktTod = true;
        kontaktTod(o, l05Kontakt);
        continue;
      }
      if (o.deko) continue;  // Phase 53: 0x5D ohne Status 0x4D ist nur Deko
      const marioUntenKol = mario.y + 30;
      const obenKol = o.y + o.box.y;
      const stompNah = o.klasse === 'gegner' && stampfer(o);
      /* Phase 45: die ROM-Box von Art 9/34/77 liegt 8…12 px unter Marios
         Fuessen (Art 9: +19..22 = F3 FD FA 06). Fuer den seitlichen
         Kontakt genuegt deshalb dieselbe Naeherung wie beim Stampfer,
         aber ohne die Bedingung "Mario faellt". */
      /* Phase 159: ueber der Box gilt dasselbe Fenster wie beim Stampfer,
         unterhalb bleiben 12 px. Vorher war es starr ±12: bei kleinem Fallweg
         (vy 2 -> Stampffenster ±6) lag die Fusslinie 10 px ueber der Box,
         der Stampfer schlug nicht an, die Naeherung meldete Seitenkontakt und
         Mario starb ueber dem Gegner. */
      const fussAbstand = mario.y + 28 - obenKol;
      const anheberNah = !o.anheberGesperrt &&
        (o.kind === 9 || o.kind === 34 || o.kind === 77) &&
        mario.x + 14 >= o.x + o.box.x + 8 &&
        mario.x + 2 < o.x + o.box.x + o.box.w &&
        fussAbstand < 12 && fussAbstand > -boxFenster();
      /* Phase 80f: Art $1F ist harmlos. Original L02: Mario steht bei dx 5
         (x 746, Objekt 751) 900 Bilder und bei dx -20 in der zweiten Ruhe -
         kein Treffer, kein Lebensverlust; im Nachbau nahm die Box ihm beim
         zweiten Tauchflug ein Leben. */
      /* Phase 94: Art 62 ist in Zustand 0/3/4 harmlos (Kontakt 0); erst der
         Verfolgungszustand 1/2 setzt Kontakt $52 ($59032/$594B). */
      const f1Harmlos = o.kind === 0x1F || o.klasse === 'plattform' || o.klasse === 'pose' ||
        (o.kind === 62 && o.p62Zustand !== 1 && o.p62Zustand !== 2);
      if (!f1Harmlos && mario.tot === 0 && (kollision(o) || stompNah || anheberNah)) {
        if (o.klasse === 'item') {
          o.tot = true;
          if (o.art === 'herz') { leben = Math.min(99, leben + 1); letzteMeldung.push('herz'); }
          /* Art 8 (Kunstbyte 0x88): $34D9 setzt Bit 2 von sMoonPhysics;
             Bitnummer 2 = Wert 4 (Phase 39: Wasser-Tabelle + Schweben). */
          else if (o.art === 'mond') { modus |= 4; letzteMeldung.push('mond'); }
          else { unverwundbar = STERN_DAUER; letzteMeldung.push('stern'); }
          continue;
        }
        /* Phase 161: Der Trainer schaltet nur den Schaden ab, nicht den
           Stampfer. Vorher stand die Zeile vor der Stampferprobe, im
           Trainer-Modus liess sich also kein Gegner besiegen. */
        const stampfJetzt = o.klasse !== 'hindernis' && stampfer(o);
        if (!stampfJetzt && optionen.unverwundbar) continue;
        if (!stampfJetzt && schutz > 0) continue;   // Trefferbilder nach Zustandsverlust
        if (unverwundbar > 0) {
          if (o.klasse !== 'hindernis') { toete(o); letzteMeldung.push('gegner'); }
          continue;
        }
        /* Phase 40, ROM $2DC9-$2E71: Stampfer nur, wenn Mario faellt
           ($A201 < $18) und seine Fuesse hoechstens 8 px unter der Oberkante
           der Trefferbox liegen ($A244 = FussY - BoxOberkante; die Schwelle
           $0C gilt nach dem -20-Versatz aus $2F21, also 8 px ab Oberkante).
           Das Original setzt Mario dabei auf die Oberkante ($2E3F: Y -= $A244)
           und stossen ihn ab. Alles andere schadet - auch eine seitliche
           Beruehrung waehrend des Falls. */
        const marioUnten = mario.y + 30;
        const oben = o.y + o.box.y;
        if (stampfJetzt) {
          /* Phase 42: Art 9 wird gestampft und wird zum flachen Art 10; alle
             anderen Gegner verschwinden wie bisher. */
          if (o.kind === 9) verwandle(o, 10);
          else if (o.kind === 1) zuPanzer(o);
          else toete(o);
          letzteMeldung.push('gegner');
          mario.y = oben - 30;
          mario.vIdx = 33; mario.vy = -2;
        } else if (o.kind === 1) {
          /* Phase 161: Art 1 (Koopa) seitlich beruehrt kostet Mario den
             Zustand, der Koopa bleibt stehen. Vorher wurde er bei jedem
             Seitenkontakt zum Panzer und Mario blieb unverletzt - die
             Schildkroete "starb" also beim Anlaufen. Nur der Stampfer von
             oben (oben) macht aus ihr den Panzer. */
          schaden();
        } else if (o.kind === 9 || o.kind === 34 || o.kind === 77) {
          /* Phase 45/126, ROM $2DC6/$2E6F/$319F/$315C + Messung L01:
             Diese drei Arten tragen im Kunstbyte +18 Bit 6 (0x4E/0x4D). Der
             Kontakt setzt $A224=0xFF und $A201=0x5F. $315C bewegt Mario mit
             MarioSpeedTableDead: 24 Bilder Stillstand, 36 px hoch, 36 px
             zurueck (L01 500->464), danach faellt er durch den Boden und das
             Level beginnt neu. Phase 126 im Original nachgemessen (L01,
             PyBoy): $A2CD faellt 3 -> 2, $A298 3 -> 0, y 500 -> 464 -> 530 ->
             304. Der Stoss ist also die Todesfolge, kein harmloser Anheber;
             die fruehere Annahme "zieht kein Leben ab" war falsch. Mit
             Powerup senkt $319F/$31C2 nur den Zustand (kein Anheben). */
          o.anheberGesperrt = true;     // Slot +23 Bit 4: kein zweiter Kontakt
          if (mario.power > 0) {
            schaden();
          } else {
            kontaktTod(o, false);       // 96 Kontaktbilder + 40 Todesbilder
          }
        } else {
          schaden();
        }
      }
    }

    /* Phase 29, Originalmessung L01: die Kamera zentriert Mario nicht, sie
       haelt ihn in einem richtungsabhaengigen Band (Bild-X = x - (cam-80)):
       Rechtslauf 47, Linkslauf 96. Solange sie gesperrt ist, ruht sie; erst
       wenn Mario aus dem 33 px breiten Toten Bereich laeuft (rechts ab
       Bild-X 80, links ab 63), laeuft sie mit und zieht je Bewegungsbild
       1 px zusaetzlich nach, bis Mario wieder im Band steht. Gemessen:
       rechts 34 -> 80 ruhig, dann 80 -> 47 in 34 Bildern (dc = dx+1);
       Umstieg rechts->links 47 -> 96 in 49 Bewegungsbildern. */
    /* Phase 107: Die Kamera folgt dem TATSÄCHLICHEN Schritt. dxX entsteht vor
       der Wandkorrektur ($1413: x += 1 an der linken Wand); drückte Mario in
       eine Wand, wanderte die Kamera dadurch Bild für Bild 1 px nach links,
       obwohl Mario stand - er lief aus dem Bild. Gemessen L01 (x 1260, Wand):
       camX 1243 -> 1225 bei stillstehendem x, Bild-X 96 -> 115. Netto-Schritt
       seit dem Bildanfang ist mario.x - altX. */
    let dxNet = mario.x - xBildStart;
    /* Wandkorrekturen ($1413) laufen gegen die Laufrichtung und sind kein
       Schritt; sie duerfen die Kamera nicht verschieben. */
    if (dxNet !== 0 && Math.sign(dxNet) !== Math.sign(mario.vx)) dxNet = 0;
    const richtungX = Math.sign(dxNet);
    if (richtungX !== 0 && kamZug !== richtungX) kamZug = 0;   // Richtungswechsel hebt den Zug auf
    const band = mario.vx > 0 ? 47 : mario.vx < 0 ? 96 : 0;   // 0 = Mario steht
    if (band === 0) {
      cam.x += dxNet;
    } else {
      const b0 = mario.x - (cam.x - 80);
      const vorBand = band === 47 ? b0 - 47 : 96 - b0;         // wie weit Mario vor dem Band steht
      /* Phase 156: Hat Mario das Band erreicht, hoert das Nachziehen auf.
         Vorher lief kamZug weiter, die Kamera setzte je Bild dx+1 um und die
         Grenze x−16 (links) bzw. x+33 (rechts) nahm den Schritt im naechsten
         Bild wieder zurueck: das Bild wanderte 2,2,2,0,2,2,2,0 statt
         gleichmaessig 1 px. Genau das war beim Rueckwaertslaufen zu sehen. */
      if (vorBand <= 0 && kamZug !== 0) kamZug = 0;
      /* Phase 156: Die Kamera folgt sofort, sobald Mario sein Band verlaesst.
         Vorher begann sie erst 33 px danach zu ziehen: beim Wechsel von
         rechts nach links lief Mario unbewegt im Bild von 80 auf 63 und
         wurde dann 32 px zurueckgeschoben - das war das Ruckeln beim
         Rueckwaertslaufen. Das Nachziehen bleibt dx+1, also hoechstens
         Faktor 3 (Phase 128). */
      if (vorBand > 0) kamZug = band === 47 ? 1 : -1;
      if (kamZug !== 0) {
        cam.x += dxNet;
        const b = mario.x - (cam.x - 80);
        if (richtungX === kamZug) {
          if (kamZug > 0 && b > 47) cam.x += Math.min(1, b - 47);
          else if (kamZug < 0 && b < 96) cam.x -= Math.min(1, 96 - b);
        }
      }
    }
    /* Phase 107: Bild-X bleibt im Band (links 96, rechts 47). Steht Mario an
       einer Wand, schiebt ihn $1413 Bild fuer Bild 1 px zurueck und wieder
       1 px hinein - die Kamera folgte diesen Korrekturen und lief davon
       (gemessen L01: camX 1253 -> 1239 bei x 1260, Bild-X 90 -> 101). Die
       Grenze haelt ihn im Bild. */
    if (mario.vx < 0) cam.x = Math.max(cam.x, mario.x - 16);
    else if (mario.vx > 0) cam.x = Math.min(cam.x, mario.x + 33);
    cam.x = Math.max(80, Math.min(cam.x, 4096 - 80));
    /* Phase 36, Originalmessung L05/L01: Mario steht im Bild bei
       y - cam + 78 (L01 98, L05 81). Die Kamera folgt nur, wenn er den
       Toten Bereich 40..112 verlaesst; Maximalwert 704 wie im Original. */
    const bildY = mario.y - cam.y + 78;
    if (bildY > 112) cam.y = Math.min(704, cam.y + (bildY - 112));
    /* Phase 30 (Original L01, Bild für Bild): im Sprung hebt die Kamera
       Mario bis Bild-Y 38 an – camY 448 -> 439, höchstens 3 px je Bild
       (Nachbau vorher: camY blieb 448, Bild-Y nur bis 46). Beim Sinken kehrt
       sie mit 3 px/Bild auf die Header-Höhe zurück (gemessen 442, 445, 448). */
    else if (!imWasser && !mario.boden) {
      if (bildY < 38) cam.y = Math.max(72, cam.y - Math.min(3, 38 - bildY));
    } else if (bildY < 40) cam.y = Math.max(72, cam.y - (40 - bildY));
    if (!imWasser && cam.y < camY0 && (mario.boden || mario.y - cam.y + 78 > 68)) cam.y = Math.min(camY0, cam.y + 3);

    zeitZaehler++;
    /* Phase 130: Bei Zeit 0 stirbt Mario wie im Original ($A224 = 128).
       Vorher blieb die Anzeige auf 0 stehen, das Level lief weiter. */
    if (zeitZaehler >= 40) {
      zeitZaehler = 0;
      if (!optionen.unendlichZeit && zeit > 0) {
        zeit--;
        if (zeit === 0) stirb();
      }
    }
    if (mario.y > 780) stirb();
    mario.reihen = marioReihen();
    return K.state();
  };

  /* Phase 40: Marios Trefferbox ist die sichtbare Figur. Das Sprite ist 16x24
     und wird ab y+6 gezeichnet; seine linke Kante liegt auf mario.x (Messung
     L02: OAM-Oberkante = mario.x, Oberkante = mario.y+6). Die frueheren Werte
     (x+4..x+20, y+4..y+26) lagen 4 px zu weit rechts und endeten 4 px ueber den
     Fuessen - dadurch begann die Ueberlappung erst, wenn Mario schon in der
     Gegnerfigur stand. Die Gegnerbox ist der Kachelblock der Animationsframes
     (boxAusTeile) ohne Zuschnitt. */
  function kollision(o) {
    const ax0 = mario.x + 2, ax1 = mario.x + 14;
    const ay0 = mario.y + 6, ay1 = mario.y + 30;
    const bx0 = o.x + o.box.x, bx1 = o.x + o.box.x + o.box.w;
    const by0 = o.y + o.box.y, by1 = o.y + o.box.y + o.box.h;
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
  }

  /* Phase 57/159: Fenster um die Oberkante einer Trefferbox, gemessen von der
     Fusslinie (y+28, wie beim Landen: mario.y = row*16-28). Es waechst mit dem
     Fallweg: bei 4-6 px je Bild wuerde ein festes 8-px-Fenster uebersprungen.
     Stampfer und Seitennaeherung benutzen dasselbe Fenster - so kann es
     zwischen "kein Stampfer" und "Kontakt" keine Luecke geben. */
  function boxFenster() {
    return Math.min(12, Math.max(0, Math.round(mario.vy))) + 4;
  }
  /* Ist der Kontakt ein Stampfer? Mario muss fallen und mit seiner Fusslinie
     die Oberkante der Trefferbox treffen. Eine Funktion fuer beide
     Aufrufstellen. */
  function stampfer(o) {
    if (!(mario.vy > 0)) return false;
    const d = mario.y + 28 - (o.y + o.box.y);
    if (d > boxFenster() || d < -boxFenster()) return false;
    return mario.x + 14 > o.x + o.box.x &&
      mario.x + 2 < o.x + o.box.x + o.box.w;
  }

  function stirb() {
    if (mario.tot > 0) return;
    if (!optionen.unendlichLeben) leben--;      // Trainer: Leben bleibt
    mario.tot = 40;
    letzteMeldung.push('tot');
  }

  /* Phase 52, ROM L05: Objekt 0x5D (Slot 93@233/688, Status +18=0x4D)
     setzt beim Kontakt $A2A9=0x4D, $A224=0xFF und $A201=0x5F. Mario steht
     dann auf x 233/y 740; MarioSpeedTableDead ($31EF) hebt ihn 36 px auf
     y 704 und senkt ihn wieder auf 740. Erst danach faellt er weiter. */
  function kontaktTod(o, l05) {
    if (mario.tot > 0) return;
    if (!optionen.unendlichLeben) leben--;
    /* L05 hat den festen Kontaktpunkt x 233/y 740; L22 startet die Folge
       an der gemessenen Kollisionsstelle (z. B. 318/468). */
    if (l05) {
      mario.x = Math.round(o.x - 23);   // gemessener Kontaktpunkt x 233
      mario.y = 740;
    }
    mario.vx = 0; mario.vy = 0;
    mario.vIdx = 95;                  // $A201 = 0x5F
    mario.kontakt = 96;               // $A224 = 0xFF, 96 Bilder
    mario.boden = false; fallAktiv = true;
    mario.tot = 136;                  // 96 Kontaktbilder + 40 Todesbilder
    schutz = Math.max(schutz, 96);
    letzteMeldung.push('tot');
  }

  /* Phase 27, Original (Bank 0): $1996 Stoss von unten, $1C85 Sonderblock,
     $1C02 Abprall, $1D78 Muenze, $1348 Spin-Sprung.
     $1996:  af ea 20 a2  xor a / ld [$A220],a
             fa 0d a2     ld a,[$A20D]        ; Kachel ueber dem Kopf
             fe 7e 28 0e  cp $7E -> b=3
             fe 04 d0..   cp $04 ; ret nc     ; ab $04 keine Reaktion
             a7 28 0c     and a -> b=2 ($A478=1: b=1)
             fe 01 28 2a  cp $01 -> Muenze (Sound, $A460=7)
             fe 03 28 15  cp $03 -> b=6 ($A478=1: b=5)
     $1C85:  and $FC / cp $4C  -> $4C-$4F: V=24, Mondbit loeschen
     $1C02:  and $FE / cp $50  -> $50/$51: Abprall, mit A $1348 (V=75)
     Messung (L01, Block bei Zelle 83): 0x00 bleibt (14 px), 0x01 -> 0x07
     + Muenze (14 px), 0x02 -> 0x07 ohne Muenze, 0x03 bleibt, 0x07 bleibt,
     0x7E -> 0x07, 0x4C-0x4F 28 px, 0x50/0x51 56 px, 0x48/0x49 durch.
     Kein Objekt-Slot, $A478 bleibt 0 (Phase 25). */
  function muenzAuf(c, r) {
    if (muenzEffekte.length > 24) muenzEffekte.shift();
    muenzEffekte.push({ x: c * 16 + 8, y: r * 16 - 4, y0: r * 16 - 4, t: 0 });
  }

  /* $19D2: Muenze aus dem $01-Block. Der Typ-4-Slot zeichnet 50 Bilder
     lang ($5A9E), die Hoehe kommt aus $5AE0. */
  function blockMuenzeAuf(c, r) {
    if (muenzEffekte.length > 24) muenzEffekte.shift();
    muenzEffekte.push({
      x: c * 16 + 8, y: r * 16 - 4, y0: r * 16 - 4, t: 0, lang: true,
    });
  }

  /* $5960: nur den Slot anlegen. Die Kachelaenderung macht der Bildtakt
     ($5997) - nicht mehr sofort beim Stoss. */
  function blockStoss(c, r, typ) {
    blockAnims = blockAnims.filter(a => a.c !== c || a.r !== r);
    blockAnims.push({ c, r, typ, t: 0 });
  }

  /* $1993: Kachel + Zustand $A216 waehlen den Typ. Kein Block erzeugt ein
     Item; die frueheren Pilz/Blume/Karotte-Zuordnungen waren Nachbau. */
  /* Phase 100, ROM $2F72 (Datei $02F72): Der Blockstoss setzt bei jedem
     Objekt im Stossfenster Bit 5 von +$17 (dort `set 5, a` nach der Probe
     "+$09 - Stosspunkt < $10" und "+$0A - Stosspunkt < $14"). Gemessen in
     L01 am Ziegel x 576..608: der Koopa (Art 1, y 448) wird beim Sprung von
     unten zu Art 2, +$12 faellt auf $00, er steigt von y 448 auf 424 und
     faellt weg (Bild 5 nach dem Stoss). Fenster wie im ROM: 16 px
     senkrecht, 20 px waagerecht um die getroffene Zelle. */
  function stossGegner(c, r) {
    for (const o of objekte) {
      if (!o.aktiv || o.tot || o.besiegt || o.verwandelt) continue;
      if (o.deko || o.klasse !== 'gegner') continue;
      if (Math.abs(o.x + 8 - (c * 16 + 8)) >= 20) continue;
      if (Math.abs(o.y - r * 16) >= 16) continue;
      if (o.kind === 1) verwandle(o, 2);        // Koopa -> Panzer (gemessen)
      else if (o.kind === 9) verwandle(o, 10);  // flache Form wie beim Stampfer
      else toete(o);
      letzteMeldung.push('gegner');
    }
  }

  function blockTreffer(c, r, id) {
    /* Phase 97, ROM $2F72: der Stosspunkt des Bildes (Levelpixel). */
    stossPunkte.push({ x: c * 16, y: r * 16 });
    stossGegner(c, r);
    if (id === 0x01) {
      /* $19D4: Typ 3 + Muenze. Danach liest $19E4 $A256; ist es gesetzt,
         kehrt die Routine vor dem Muenzruf $2C7A zurueck. $A256 setzt
         $2F72 nur fuer ein Objekt mit +$12 = $80 im Stossfenster. Im
         Emulator gemessen (L28, Pose Art 19): +$12 = $80, $A256 = $FF,
         $A220 = $FF (Muenze angefordert) — die Pose steht dort im Fenster. */
      blockStoss(c, r, 3);
      const poseNah = objekte.some(o => o.klasse === 'pose' && o.versteckt &&
        Math.abs(o.y0 - r * 16) < 16 && Math.abs(o.x0 - c * 16) < 20);
      if (poseNah) { letzteMeldung.push('block'); return; }
      muenzen++;
      blockMuenzeAuf(c, r);
      letzteMeldung.push('muenze');
      return;
    }
    if (id === 0x02 || id === 0x7E) {
      /* $19AC: Typ 3, Zielkachel $07. 0x7E ist der versteckte Block. */
      blockStoss(c, r, 3);
      letzteMeldung.push('block');
      return;
    }
    if (id === 0x00) {
      /* $19B0: klein Typ 2 (Ziegel huepft, bleibt $00), gross Typ 1
         (Ziegel zerbricht, $60). */
      blockStoss(c, r, mario.power > 0 ? 1 : 2);
      letzteMeldung.push('block');
      return;
    }
    if (id === 0x03) {
      /* $19C1: klein Typ 6 (bleibt $03), gross Typ 5 ($7F verbraucht). */
      blockStoss(c, r, mario.power > 0 ? 5 : 6);
      letzteMeldung.push('block');
    }
  }

  /* Rueckgabe true nur, wenn der Sprung neu gesetzt wurde ($50/$51 mit A). */
  function kopfStoss(c, r, id, tasten) {
    if (id === 0x00 || id === 0x01 || id === 0x02 || id === 0x03 || id === 0x7E) {
      blockTreffer(c, r, id);
    }
    else if (id >= 0x4C && id <= 0x4F) { modus &= ~2; letzteMeldung.push('block'); }
    else if (id === 0x50 || id === 0x51) {
      letzteMeldung.push('block');
      if (tasten && tasten.jump) { mario.vIdx = physik.springen; return true; }
      mario.vIdx = 24; mario.vy = 0;
    } else if (wand(id) || id === 0x4A || id === 0x4B) {
      letzteMeldung.push('bump');      // blockiert, keine Aenderung (ROM-Ton 2)
    }
    return false;
  }

  /* $1327: Der Bohrersprung ruft dieselbe $1993-Klassifikation wie der
     Kopfstoss auf (nicht vier feste Kacheln). Nur die Sprungstaerke ist
     besonders: $A220=0xFF setzt V=48, mit gehaltenem A V=75. */
  function bohrerStoss(c, r, id, tasten) {
    if (id !== 0x00 && id !== 0x01 && id !== 0x02 && id !== 0x03 && id !== 0x7E) return false;
    blockTreffer(c, r, id);
    mario.vIdx = tasten && tasten.jump ? 75 : 48;
    return true;
  }

  /* Phase 33: Item aus einem Block. Art nach der ROM-Tabelle $3455
     (FUND_ART oben); Position/Bewegung sind Nachbau, weil das Original das
     Item nur als Kachelgrafik zeigt. */
  function spawnItem(c, r, artNr) {
    const def = FUND_ART[artNr] || FUND_ART[1];
    objekte.push({
      /* Phase 36: Das Item steckt zunaechst im Block und steigt sichtbar
         1 px/Bild heraus. Gemessen im Original (L01, Block x 570, Zustand 1):
         $A478/$A479 ab Bild 2, Freigabe endet Bild 18 = 16 Bilder. */
      x: c * 16 + 4, y: r * 16, x0: c * 16 + 4, y0: r * 16 - 16,
      vx: 0.5, vy: 0, gelandet: false, kante: 0, aktiv: true, weckt: true, tot: false,
      auftauch: 16,
      box: { x: 0, y: 0, w: 14, h: 14 }, klasse: 'power', art: def.art,
      wirkung: def.wirkung || 0, richtung: 1, animT: 0, kind: -1,
    });
  }

  /* Aufnahme $3455: der Zustand wird GESETZT (nicht max), Art 1 -> 1,
     2 -> 3, 3 -> 2. */
  function setPower(n) {
    mario.power = Math.max(0, Math.min(POWER_MAX, n | 0));
    if (mario.power === 1) letzteMeldung.push('super');
  }

  /* Treffer: $31BC/$31CB senken den Zustand (Codebeleg Phase 32, im Original
     nicht einzeln gemessen). Zustand 2/3 -> 1, Zustand 1 -> 0, dann kurze
     Trefferbilder; ohne Zustand stirbt Mario wie bisher. */
  function schaden() {
    if (mario.tot > 0) return;
    if (mario.power > 0) {
      mario.power = mario.power >= 2 ? 1 : 0;
      schutz = 60;
      letzteMeldung.push('treffer');
      return;
    }
    stirb();
  }

  /* Phase 70: Zielpunkt des Türsprungs. Primary 144 px nach oben, sonst
     144 px nach unten (Original $1C4E setzt $A224 = 15 bzw. 128, je nach
     sMarioScreenY >= $80), jeweils auf eine Kachelgrenze gesetzt und um bis
     zu 64 px verschoben, bis der Körper frei und der Boden tragend ist.
     Geprüft mit denselben Proben wie die Bewegung ($1E36/$1E39: x+14/x+22,
     Fuß y+44). Gemessen nötig: L06 landete auf $36, L32 auf $39 (fest). */
  function tuerZiel(x, basis, startY) {
    /* Phase 74: Der Bildwechsel selbst sind 253 px (gemessen). Gesucht wird
       nur in der Naehe dieses Punktes, damit Kachelkanten und Waende nicht
       getroffen werden. */
    const kandidaten = [];
    for (const o of [0, -16, 16, -32, 32, -48, 48, -64, 64, -80, 80]) kandidaten.push(basis + o);
    for (const roh of kandidaten) {
      const y = Math.floor(roh / 16) * 16 + 13;
      /* Phase 72: bis zur Rasteroberkante (y 0) zulassen - das Original setzt
         Mario in L32 auf y 32, ohne Ruecksicht auf die Kamera. */
      if (y < 0 || y > 690) continue;
      /* Mindestabstand, sonst loest dieselbe Tuer sofort wieder aus. */
      if (Math.abs(y - startY) < 64) continue;
      const ids = [blockId(x + 14, y + 18), blockId(x + 22, y + 18),
        blockId(x + 14, y + 30), blockId(x + 22, y + 30)];
      if (ids.some(fest)) continue;
      /* Nur Stellen, unter denen ueberhaupt Grund liegt - sonst schwebt
         Mario (L32: y 285, nie Boden) und faellt zurueck in dieselbe Tuer. */
      if (!hatBoden(x, y)) continue;
      const schluessel = Math.floor(x / 16) + '|' + y;
      if (tuerBenutzt.has(schluessel)) continue;
      tuerBenutzt.add(schluessel);
      return y;
    }
    return null;
  }

  /* Traegt der Boden an dieser Stelle (sofort oder bis 5 Kacheln tiefer)? */
  function hatBoden(x, y) {
    if (bodenTest(x, y)) return true;
    for (let k = 1; k <= 20; k++) {
      const yy = y + 16 * k + 44;
      if (fest(blockId(x + 14, yy)) || fest(blockId(x + 20, yy))) return true;
    }
    return false;
  }

  function pruefeBloecke() {
    const x0 = Math.floor((mario.x + 8 - 8) / 16), x1 = Math.floor((mario.x + 20 - 8) / 16);
    /* bis zu den Füßen prüfen (y+44, wie bodenTest) – sonst wird der Zielblock
       $4A/$4B am Boden nie berührt und ein Level ist nicht abschließbar. */
    const y0 = Math.floor((mario.y + 4 - 16) / 16), y1 = Math.floor((mario.y + 44 - 16) / 16);
    for (let r = Math.max(0, y0); r <= Math.min(H - 1, y1); r++) {
      for (let c = Math.max(0, x0); c <= Math.min(W - 1, x1); c++) {
        const id = raster[r * W + c];
        if (id === 0x48 || id === 0x49) {
          /* Phase 26 (Original L01): Muenzkacheln verschwinden schon beim
             Beruehren (Bild 0) und ebenso beim Kopfstoss (Bild 7); 0x48 wird
             0x60, 0x49 wird 0x7F, Muenze +1, $A460=0x07. */
          setBlock(c, r, id === 0x49 ? 0x7F : 0x60);
          muenzen++; muenzAuf(c, r); letzteMeldung.push('muenze');
        }
      }
    }
    /* Phase 76: Zielkacheln $4A/$4B prueft das Original an genau denselben
       zwei Punkten wie Tuer und Rohr ($1EFA, x+16 mit y+22 bzw. y+28),
       nicht in einem Kasten ueber den ganzen Koerper. L28: die $4A liegt in
       Reihe y 480, Mario steht mit dem Koerper y 490 auf ihr - im Original
       (Mario y 497, Probe 519) wird sie nicht beruehrt, dort endet der
       Abschnitt erst beim Verlassen des Bildes. */
    const ziel22 = blockId(mario.x + 16, mario.y + 22);
    const ziel28 = blockId(mario.x + 16, mario.y + 28);
    if (!sieg && (ziel22 === 0x4A || ziel28 === 0x4A)) {
      sieg = 'normal'; letzteMeldung.push('ziel');
    } else if (!sieg && (ziel22 === 0x4B || ziel28 === 0x4B)) {
      sieg = 'geheim'; letzteMeldung.push('ziel');
    }
    /* Phase 67, ROM $1BFF/$1C4E/$1C82: Tür und Röhre hängen NICHT am
       Zielzweig, sondern an einer eigenen Kette davor:
         Probe Mario Y+16 (Füße), X+22 (nur mit Powerup) und X+28.
         $50/$51 (and $FE) -> $1C4E: $A460 = 20 (mit Powerup) bzw. 15,
           $A224 = 15, bei sMarioScreenY >= $80 -> $A224 = 128.
         $4C..$4F (and $FC) -> $1C82: sVVelocityIndex = 24 (Mario sinkt),
           $A460 = 15, $A224 = 15 bzw. 128.
       Gemessen im Original (L31, echter Ablauf, kein Teleport): Mario
       (173,504) liest $A20D = $51, im nächsten Schritt $A224 = $FF,
       sVVelocityIndex = 95, Mario steigt y 519 -> 483.
       Der Nachbau hat ein Bild je Level; der Übergang beendet deshalb den
       Abschnitt (sieg = 'tuer' / 'rohr'), statt auf ein zweites Bild zu
       scrollen - das ist Ersatz, die Zustandswerte sind ROM-Werte. */
    rohrMarkeVor = rohrMarke;
    rohrMarke = 0;
    if (tuerSperre > 0) tuerSperre--;
    if (a217 > 0) a217--;
    if (tuerWache) {
      tuerWache.t++;
      if (mario.boden) tuerWache = null;
      /* Phase 74: 240 statt 90 Bilder - nach dem Bildwechsel faellt Mario
         aus bis zu 20 Kacheln Hoehe (bis 320 px) und braucht dafuer ueber
         100 Bilder. */
      else if (tuerWache.t > 240) {
        mario.y = tuerWache.startY; mario.vIdx = 0; mario.vy = 3; fallAktiv = true;
        tuerTot = tuerWache.col; tuerTotX = mario.x;
        tuerGesperrt.add(tuerWache.col);   // Tuer liefert kein Landeziell
        tuerSperre = 120; tuerWache = null;
      }
    }
    if (tuerTot !== -1 && Math.abs(mario.x - tuerTotX) > 32) tuerTot = -1;
    if (!uebergang && !sieg && !a221 && mario.tot === 0 && tuerSperre === 0 &&
        a217 === 0 && tuerTot === -1 &&
        !tuerGesperrt.has(Math.floor(mario.x / 16))) {
      const fusse = mario.y + 44;
      const k22 = blockId(mario.x + 14, fusse);
      const k28 = blockId(mario.x + 20, fusse);
      const bildY = mario.y - cam.y;
      if ((k22 & 0xFE) === 0x50 || (k28 & 0xFE) === 0x50) {
        /* Phase 75: $319F - MIT Powerup verbraucht die Tuer eine Stufe statt
           zu heben. Original L05 (PyBoy): A224 0F -> 00, A216 3 -> 1,
           $A217 = 128, Mario laeuft weiter (x 229 -> 391); mit erzwungener
           Power 0 hebt dieselbe Tuer dagegen (A224 FF, y 693 -> 657).
           L31/L32 heben, weil dort A460 = 15 gilt, also Power 0. */
        if (mario.power > 0) {
          mario.power = mario.power >= 2 ? 1 : 0;
          schutz = 128; a217 = 128; tuerSperre = 30;
          letzteMeldung.push('tuer');
        } else {
          uebergang = {
            art: 'tuer', kachel: (k22 & 0xFE) === 0x50 ? k22 : k28,
            a460: 15,
            a224: bildY >= 128 ? 128 : 15, t: 0, grund: fusse,
            rel: mario.y - cam.y, startY: mario.y,
          };
          /* Phase 74: keine Anfangsgeschwindigkeit mehr - der Takt oben
             erzeugt die Steigbewegung (24 Bilder still, dann 36 px). */
          mario.vx = 0; mario.vy = 0; mario.vIdx = 24;
          letzteMeldung.push('tuer');
        }
      } else if ((k28 & 0xFC) === 0x4C || (k22 & 0xFC) === 0x4C) {
        /* Phase 68: $4C..$4F sind Roehrenstuecke und loesen KEINEN Uebergang
           aus. Original $1C82 setzt nur sVVelocityIndex = 24 (wenn $A27B = 0
           und vIdx < $18) und die Marke $A26D = 255; $A224 und $A460 bleiben
           unberuehrt. Gemessen L03 (rechts gehalten): ab Bild 141 steht
           Mario auf $4E/$4D, $A26D = FF, aber $A224 = 00 und $A460 = 00 bis
           Bild 400 - kein Uebergang, kein Levelende. */
        if (rohrMarkeVor === 0 && mario.vIdx < 0x18) { mario.vIdx = 24; mario.vy = 0; }
        rohrMarke = 0xFF;
      }
    }
  }

  /* ---------- Zustand für Anzeige und Prüfung ---------- */
  K.state = function () {
    return {
      frame,       x: mario.x, y: mario.y, vx: mario.vx, vy: mario.vy,
      traegt: !!mario.traegt,
      plattform: marioPlattform ? marioPlattform.kind : null,
      hIdx: mario.hIdx, airModus: mario.airModus,
      vIdx: mario.vIdx, boden: mario.boden, blick: mario.blick, power: mario.power, kontakt: mario.kontakt,
      duck: mario.duck, spin: mario.spin,
      reihen: mario.reihen.slice(), tot: mario.tot, sieg,
      a26d: rohrMarke,
      tuer: { tot: tuerTot, sperre: tuerSperre, a217, wache: tuerWache ? tuerWache.t : null,
        gesperrt: [...tuerGesperrt], benutzt: tuerBenutzt.size },
      uebergang: uebergang ? { art: uebergang.art, kachel: uebergang.kachel,
        a460: uebergang.a460, a224: uebergang.a224, t: uebergang.t } : null,
      effekte: muenzEffekte.map(e => ({ x: e.x, y: e.y, t: e.t })),
      modus, a218, a221, a28a, muenzen, leben, zeit, optionen: { ...optionen },
      checkpoint: checkpoint ? { x: checkpoint.x, y: checkpoint.y, camY: checkpoint.camY } : null,
      unverwundbar, schutz,
      cam: { x: cam.x, y: cam.y }, level: daten ? daten.level : 0,
      objekte: (boss ? objekte.concat([boss]) : objekte).map(o => ({
        x: o.x, y: o.y, y0: o.y0, x0: o.x0, tot: o.tot, aktiv: o.aktiv, teile: o.teile, kind: o.kind,
        fern: !!o.fern, verbraucht: !!o.verbraucht,
        klasse: o.klasse, art: o.art, richtung: o.richtung, box: { ...o.box },
        versteckt: !!o.versteckt, deko: !!o.deko, poseZustand: o.poseZustand | 0,
        plZustand: o.plZustand | 0, plPhase: o.plPhase | 0,
        rsZustand: o.rsZustand | 0, rsLeg: o.rsLeg | 0, rsTimer: o.rsTimer | 0,
        lwZustand: o.lwZustand | 0, lwFall: o.lwFall | 0,
        sprite: o.sprite | 0, p62Sprung: o.p62Sprung | 0,
        p62Zustand: o.p62Zustand | 0, p62Leg: o.p62Leg | 0, p62Timer: o.p62Timer | 0,
        p62Richtung: o.p62Richtung | 0,
        hpZustand: o.hpZustand | 0, hpSpanne: o.hpSpanne | 0, hpLeg: o.hpLeg | 0,
        caZustand: o.caZustand | 0, caBudget: o.caBudget | 0, caTimer: o.caTimer | 0,
        wbZustand: o.wbZustand | 0, wbLeg: o.wbLeg | 0, wbSpanne: o.wbSpanne | 0,
        pdZustand: o.pdZustand | 0, pdPhase: o.pdPhase | 0,
        panzer: !!o.panzer, getragen: !!o.getragen, fliegt: !!o.fliegt, rollt: !!o.rollt,
        animT: o.animT | 0, auftauch: o.auftauch | 0, yVersatz: o.yVersatz | 0,
        boss: !!o.boss, hp: o.hp | 0, hpMax: o.hpMax | 0, bossTot: o.bossTot | 0,
        f1T: o.f1T | 0, f41T: o.f41T | 0, f41R: o.f41R | 0, weckt: !!o.weckt, wach: !!o.wach,
        schwing: o.schwing | 0, gelaeutet: !!o.gelaeutet,
      })),
      meldungen: letzteMeldung.slice(),
      ziel: daten ? daten.ziele : [],
    };
  };

  /* Phase 29: Powerup-Zustand setzen (0..3); im Spiel kommt er aus Items,
     die Item-Freigabe der Bloecke ist noch nicht belegt (siehe Doku). */
  K.setPower = function (n) {
    mario.power = Math.max(0, Math.min(POWER_MAX, n | 0));
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Objekt direkt in den Speicher holen und gegen
     die 160-px-Raeumung $42D5 schuetzen. Nur fuer Arten, deren Kamera-Y im
     Nachbau nicht zur Levelstelle passt (41, 97); im Spiel ungenutzt. */
  K.aktiviereQS = function (kind, nr) {
    const o = objekte.filter(x => x.kind === kind)[nr | 0];
    if (!o) return null;
    abmelden(o, false);
    o.aktiv = true; o.jemals = true; o.verbraucht = false; o.qsFest = true;
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Startrichtung von Art 62 erzwingen. Im Original
     kommt sie aus rDIV & 7; an Bildgrenzen ist rDIV dort immer gerade, darum
     sind ohne Haken nur 0/2/4/6 erreichbar. -1 schaltet den Zwang ab. */
  K.p62RichtungQS = function (n) { p62Zwang = n | 0; return K.state(); };

  /* Pruefhaken (nur fuer QS): Kamera setzen, damit weit entfernte Objekte im
     160-px-Fenster bleiben (sonst raeumt $42D5 sie im ersten Bild ab). */
  K.kameraQS = function (x, y) {
    cam.x = x; cam.y = y;
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Objekt i in einen ruhenden Panzer verwandeln. */
  K.zuPanzerQS = function (i) {
    const o = objekte[i];
    if (o && !o.tot) zuPanzer(o);
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Panzer i in Richtung dir rollen lassen. */
  K.rollQS = function (i, dir) {
    const o = objekte[i];
    if (!o || o.tot) return null;
    if (!o.panzer) zuPanzer(o);
    o.getragen = false; o.fliegt = false; o.rollt = true; o.schutzT = 0;
    o.vx = 2 * (dir < 0 ? -1 : 1);
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Levelzeit setzen. */
  K.setZeit = function (n) { zeit = Math.max(0, n | 0); return K.state(); };

  /* Pruefhaken (nur fuer QS): Item der Art 1..5 ueber Mario erzeugen. */
  K.gibItem = function (artNr) {
    spawnItem(Math.floor((mario.x + 8) / 16), Math.floor((mario.y + 16) / 16), artNr);
    return K.state();
  };

  K.setze = function (x, y) {
    if (mario.traegt) {
      mario.traegt.getragen = false;
      mario.traegt.fliegt = false;
      mario.traegt = null;
    }
    mario.x = x; mario.y = y; mario.vx = 0; mario.vy = 0; mario.vIdx = 0;
    mario.hIdx = 0x80; mario.airModus = 0; mario.duck = false; mario.spin = false;
    mario.boden = false; a221 = 0; a218 = 0; a28a = 0; fallAktiv = false; rohrAusfahrt = false;
    rohrScroll = 0; rohrScrollI = 0; rohrGescrollt = false; seiteWarte = 0;
    cam.x = Math.max(80, Math.min(x, 4096 - 80));
    const kamY0 = daten && daten.kamera ? daten.kamera[1] : y - 3;
    cam.y = Math.max(72, Math.min(kamY0, 704));
    return K.state();
  };

  /* Pruefhaken (nur fuer QS): Boss des Levels lesen. */
  K.bossInfo = function () {
    const b = boss;
    return b ? { x: b.x, y: b.y, x0: b.x0, y0: b.y0, hp: b.hp, hpMax: b.hpMax,
      aktiv: b.aktiv, tot: b.tot, trefferT: b.trefferT, bossTot: b.bossTot,
      box: { ...b.box } } : null;
  };
  /* Pruefhaken (nur fuer QS): fliegende Geschosse lesen. */
  K.geschosse = function () {
    return objekte.filter(o => o.klasse === 'geschoss' && !o.tot)
      .map(o => ({ gid: o.gid, art: o.schussArt, x: o.x, y: o.y, vx: o.vx, vy: o.vy, leben: o.leben }));
  };
  K.ohneObjekte = function () { objekte = []; };   // nur fuer Pruefungen
  /* Nur fuer Pruefungen: Gegner entfernen, Plattformen und Items bleiben. */
  K.ohneGegner = function () { objekte = objekte.filter(o => o.klasse !== 'gegner'); };
  K.setOptionen = function (o) { optionen = Object.assign({}, optionen, o || {}); };
  K.optionen = function () { return { ...optionen }; };
  K.blockId = (x, y) => blockId(x, y);
  /* QS: Rasterzelle lesen/setzen (Zellkoordinaten, nicht Pixelanker). */
  K.zelle = (c, r) => (c >= 0 && c < W && r >= 0 && r < H ? raster[r * W + c] : -1);
  K.setzeZelle = (c, r, id) => { setBlock(c, r, id); return K.zelle(c, r); };
  K.wandProbe = (x, y, kante) => wandProbe(x, y, kante);
  K.bodenTest = (x, y) => bodenTest(x, y);
  K.setStartRaster = bytes => { K._rasterStart = new Uint8Array(bytes); };

  root.TGKern = K;
})(typeof globalThis !== 'undefined' ? globalThis : this);
