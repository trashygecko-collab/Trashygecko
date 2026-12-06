# Super Mario Land 2 – 6 Golden Coins (Nachbau)

Einzelspieler-Nachbau mit 32 Leveln und sieben geheimen Ausgängen, gebaut nach der
ROM-Rekonstruktion (Phasen 7–11). Läuft komplett lokal, ohne Server, ohne Netz.

Stand: **Version 1.9.0** (Phase 33, Items, Feuerball und echte Weltkarte).

## Dateien

| Datei | Inhalt |
| --- | --- |
| `mario-land-2.html` | Seite im Trashy-Gecko-Layout (Kopf, HUD, Spielfläche, Touch-Pad, Trainer, Levelauswahl) |
| `spiel.js` | Schnittstelle 2.0, Spielfeld, Weltkarte, Trainer, Levelauswahl, Touch- und Tastatureingabe |
| `kern.js` | Spielkern (Physik, Blöcke, Gegner, Gegenstände, Kamera) |
| `karte.js` | Weltkarten-Daten aus `phase3/weltkarte.json`: 130 Knoten, 32 Level, Übergänge, Ausgangsverschiebungen |
| `daten.js` | eingebettete Leveldaten (`window.ML2Daten`): 32 Level, 7 Geheimausgänge, Physik, Tile-Mapping |
| `tiles/` | Kachelblätter je Level (`bg`, `o0`, `o1`) und `tiles/karte/` (Zonenkarten + `hub.png`, die 512×512-Oberweltkarte aus vier ROM-Bildschirmen) |
| `mario.png` | vier VRAM-Posen (stehen, laufen A/B, selten) als 16×24-Frames |

`daten.js` liegt bewusst als Skript und nicht als JSON vor: so funktioniert das Spiel
auch per `file://` und im App-Paket ohne `fetch`.

## Schnittstelle 2.0

`window.MarioLand2` mit den Pflichtteilen der Spiele-Schnittstelle:

- `start(daten)`, `stop()`, `pause()`, `resume()`
- `aktion(name, daten)`: `level`, `springen`, `links`, `rechts`, `runter`, `richtung`, `rennen`, `tick`
  (rechnet Bilder nach – für Prüfskripte, wenn der Tab im Hintergrund keine Bilder liefert)
- `zustand()`: `level`, `x`, `y`, `leben`, `muenzen`, `zeit`, `punkte`, `tick`, `pausiert`, `beendet`, `sieg`, `geheim`, `trainer`
  (`aktiv`, `alleLevel`, `unendlichLeben`, `unverwundbar`, `unendlichZeit`, `ausgaenge`)
- `einstellungen()`: Level 1–32, geheime Ausgänge, Trainerstand
- Events auf `document`: `marioland2:start`, `:level`, `:sieg`, `:tot`, `:pause`, `:weiter`, `:ende`, `:trainer`
- Fehlercodes als `{ok:false, fehler:'…'}` (`level-muss-1-bis-32-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`, `unbekannte-aktion`, …)

Parameter aus dem Connector (`?room=&name=&id=&v=`) werden ignoriert – das Spiel ist
Einzelspieler und braucht weder Raum noch Anmeldung.

## Trainer (nur lokal, Phase 15)

Sechs Schalter, alle einzeln, gespeichert unter `mario-land-2-trainer`:

| Schalter | Wirkung |
| --- | --- |
| **Trainer an** | Hauptschalter. Aus = alles aus, Kern mit Originalwerten. |
| **Alle Level freischalten** | Raster mit Level 1–32, jeder Knopf startet das Level sofort – auch ohne Fortschritt. |
| **Unendlich Leben** | `setOptionen({unendlichLeben})`: `stirb()` zieht kein Leben ab. Mario stirbt und startet neu, die Zahl bleibt. |
| **Unverwundbarkeit** | `setOptionen({unverwundbar})`: Gegner- und Stachelkontakt schadet nicht; **Gruben bleiben tödlich** (sonst fiele Mario endlos). |
| **Unendlich Zeit** | `setOptionen({unendlichZeit})`: der Zeitnehmer bleibt stehen. |
| **Geheime Ausgänge** | die sieben `$4B`-Ausgänge (Level 3, 8, 9, 16, 18, 19, 21) als eigene Knopfreihe `★03 … ★21`. |

- **Levelraster:** 32 Knöpfe `L01 … L32` mit Zone im `title`/`aria-label`,
  aktuelles Level hervorgehoben, geschaffte Level mit Innenring. Es steht im
  Trainerbereich über den Schaltern; am PC (1280 px) 12 Spalten, am Handy
  (390 px) 7 Spalten mit 45 × 42 px je Knopf. Klick startet sofort, auch
  mitten im Spiel.
- **Trennung:** Die Levelauswahl hängt an „Alle Level freischalten“, nicht am
  Hauptschalter. So lässt sich der Trainer nur für Leben oder Unverwundbarkeit
  einschalten, ohne die Weltkarte zu ersetzen. Alter Stand ohne Feld `level`
  wird als „an“ gelesen (Phase-14-Verhalten).
- **Fortschritt:** Das Raster **liest** nur `mario-land-2-fortschritt` und den
  Levelindex; es schreibt keinen Fortschritt, keine Leveldaten und keine
  Geometrie. Geschaffte Level werden wie bisher nur nach einem Sieg markiert.
- **Schnittstelle:** `aktion('trainer', {aktiv, alleLevel, unverwundbar,
  unendlichZeit, ausgaenge, unendlichLeben})`, Rückgabe und `zustand().trainer`
  liefern den vollständigen Stand als `trainerStand()`.

Ohne Trainer läuft der Kern mit unveränderten Werten. Der Trainer wirkt ausschließlich
im eigenen Browser (localStorage) und berührt keinen anderen Spieler.

Weitere Speicherstände: `mario-land-2-level` (zuletzt gewähltes Level),
`mario-land-2-bestwert` (Bestwert), `mario-land-2-ansicht` (Vollbild).

## Trainer-Prüfung (Phase 15)

Gemessen im echten Browser (Chromium 1255, `temp/mario15/pruefe.js`, Server 8095):

- **32 von 32 Level** direkt gestartet, jedes mit Originalstart, Originalzahl
  an Objekten, 3 Leben und der Zeit aus `daten.js` (Level 25: x 2345, y 724,
  48 Objekte, 900 Zeit).
- **Levelwechsel im Spiel:** 1 → 12 (x 56, `tick` 0) und 12 → 32, jeweils
  frisch geladen; Rasterknopf `L17` und am Handy `L22` starten das richtige Level.
- **Unendlich Leben:** Gegnerkontakt in Level 1 kostet ohne Trainer ein Leben
  (3 → 2); mit Option bleibt es bei 3, der Tod läuft weiter (`tot` 38).
- **Unverwundbarkeit:** derselbe Kontakt ergibt `tot` 0, Leben 3.
- **Unendlich Zeit:** 400 Bilder ohne Option 400 → 390; mit Option 400 → 400.
- **Geheime Ausgänge:** sieben Knöpfe `★03 ★08 ★09 ★16 ★18 ★19 ★21`, Start
  landet in Level 3 mit `geheim: true`.
- **Trainer aus:** alle Optionen aus (`TGKern.optionen()` false), Raster und
  Level-Leiste verborgen, Startknopf „Weltkarte“; die Karte öffnet sich, Laufen
  (x 34 → 60) und Springen (y 468 → 426 → 448) laufen normal.
- **Handy 390 × 844:** kein Querscrollen (`scrollWidth` 390), Raster 7 Spalten,
  Knöpfe 45 × 42 px.
- **Fehler:** keine JavaScript-Fehler und keine fehlenden Spieldateien; die
  einzige Meldung im Protokoll ist der 404 auf `/favicon.ico` (die Seite hat
  kein Icon, Altbestand).

Einschränkung: Die Prüfung startet Level und schaltet Optionen über die
Schnittstelle und die echten Knöpfe, spielt aber nicht alle 32 Level bis zum
Ziel durch. Das Verhalten von Röhren, Aufzügen und Bossen ist unverändert
(kein Eingriff in `kern.js` außer den drei Optionsabfragen).

## Weltkarte (Phase 12)

Ohne Trainer beginnt jedes Spiel auf der Weltkarte, nicht in einer Level-Liste.

- **Zonenkarten** (`tiles/karte/*.png`) sind die Originalkarten aus `phase4/bilder`
  (Knotenpositionen aus den Knotenrekorden geprüft: die Levelmarken liegen auf den
  Level-Eingängen der Karte).
- **Marios Welt** (Hub) hat in der ROM kein zusammenhängendes Kartenbild – dort wird
  das Knotennetz mit den belegten Übergängen gezeichnet.
- Pfeiltasten laufen zwischen den Knotenpunkten, **A/Leertaste** betritt ein Level oder
  geht durch ein Tor in die nächste Zone, **Esc** führt zurück (Zone → Hub → Start).
- Geschaffte Level werden unter `mario-land-2-fortschritt` gespeichert und auf der Karte
  markiert. Ein geheimer Ausgang verschiebt den Knoten nach `exitRelocations`
  (Level 26, 5, 18 → Knoten 105 usw.).
- Mit Trainer („Alle Level freischalten“) bleibt die freie Levelauswahl zusätzlich
  erhalten (Raster `L01–L32` und `#start-level`); die Karte ist dann über den
  Knopf „Weltkarte“ erreichbar.

## Gegneranimationen (Phase 13/14)

`anim.js` enthält für jede Gegnerart den Abspielsatz. Grundlage ist keine
Ähnlichkeit, sondern die Originalaufnahme: im Emulator wurde je Bild der
Objekt-Slot gelesen (`+5` Art-ID, `+11` = `$FFDB` animierter Mapping-Index,
`+23` Status) und daraus Framesatz, Reihenfolge und Takt bestimmt. Die Bilder
kommen aus den ROM-Mapping-Tabellen `$C0B1` (Level 1–10, dort ist `$AF06 = 0`)
und `$CF11` (Level 11–32, `$AF06 = 1`). Der Zeichner wählt die Tabelle selbst
(`$C000`: `ld hl,$4F11` / `ld hl,$40B1`, abhängig von `$AF06`). Der Startindex
je Art steht in `$8B61` (Level 1–10) bzw. `$8BC1` (Level 11–32).

- **41 von 90 Arten** haben einen Satz – 18 in der ersten Spielhälfte, 36 in
  der zweiten, also 54 Sätze mit 144 Frames, weil 13 Arten in beiden Hälften
  eigene Bilder haben. Bei 40 Arten wechseln die Kacheln sichtbar; Art 65 spielt
  zwei Mapping-Nummern mit gleichem Bild ab. Takt 4, 8 oder 16 Bilder;
  Ping-Pong-Sätze wie `[4,5,4,6]` werden eins zu eins abgespielt.
- Jede Art hat ihren eigenen Satz – ein Frame kann keinen anderen Gegner
  überschreiben, weil die Kacheln aus dem Level-Kachelblatt kommen und nur der
  Frame-Index getauscht wird. Die Bewegungslogik aus Phase 11/12 ist unberührt.
- **Art 17 (Pilz) ist im Original statisch**: die Aufnahme zeigt 331 Bilder
  lang denselben Frame. Ebenso bleiben Arten mit nur einem Bild (z. B. 39, 71,
  78, 83, 86, 94) ohne Animation – das ist Datenlage, nicht ein Fehler.
- Für die Level 6, 10, 14, 17, 20 und 24 gibt es keinen Emulatorstand aus
  Phase 4; dort aufgetretene Arten haben deshalb keinen Satz und bleiben
  statisch. Ausschließlich in diesen Leveln kommen die Arten 48, 55, 56 (Level 6),
  74, 76 (Level 14) und 92 (Level 10/20) vor – nur für sie fehlt die Aufnahme,
  alle anderen Arten dieser Level sind anderswo belegt.

## Animationsabdeckung und sichtbare Prüfung (Phase 14)

Die beiden Mapping-Tabellen waren in Phase 3/4 **vertauscht** zugeordnet: alle
Level bekamen `$C0B1`, das aber nur 168 Einträge hat. Für die zweite Spielhälfte
(Startindizes bis 219) lieferte es dadurch Zeiger außerhalb des Kartenbereichs;
`daten.js` enthielt für 39 Arten „Teile“ aus Fremdbytes (z. B. Art 68 in Level 12
mit 390 Teilen, Art 96/102/110 mit 49–295 Teilen) – im Spiel als verstreute
Kacheln sichtbar. Die richtige Zuordnung steuert `$AF06` im Original selbst:
Level 1–10 → `$C0B1`, Level 11–32 → `$CF11` (`$CF11` hat 228 gültige Zeiger).

- `daten.js` wurde mit dieser Regel neu erzeugt (nur das Feld `teile` geändert:
  465 von 949 Objekten, Levelgeometrie, Raster, Start, Ziele und `sprite`
  bleiben unverändert). Aus 5008 Teilen in Level 25 wurden 297, aus 1293 in
  Level 12 wurden 174.
- **Art 68 (Level 12) ist geklärt**: Startindex 171, `$CF11[171]` ergibt 9 Teile
  (3×3 mit Spiegel-Attributen 0/32/64/96) und zwei Frames (171/172, Takt 16).
  Vorher war die Art unsichtbar bzw. mit Müllteilen belegt.
- **Level 25 (Warios Schloss)**: die Objekte der Arten 96–111 haben jetzt echte
  Grafik (4, 9, 12 oder 16 Teile) und spielen ihre Sätze ab; die Aufnahme der
  Frames stammt aus Phase 13, im Emulator selbst lässt sich Level 25 nicht
  durchlaufen (kein Boden am Start, Mario stirbt sofort – die Objektverarbeitung
  setzt dort aus).
- **Sichtbare Prüfung** im normalen Spielbetrieb (Chromium, echtes `requestAnimationFrame`,
  Tastatur): zehn Level (1, 2, 4, 7, 12, 15, 19, 21, 25, 26), 60 fps, 35 animierte
  Arten beobachtet, darunter 13 mit mehreren gleichzeitig sichtbaren Gegnern;
  Richtungsspiegelung greift (z. B. Art 9, 83, 100, 110, 111), keine JS- oder
  Ladefehler. Screenshots und Messwerte liegen in `temp/mario14/`.
- Gesamtspiel geprüft: Startbildschirm/Weltkarte, Trainer (unendlich Leben,
  Ausgänge), Laufen (x 34 → 109), Springen (y 468 → 403), geheimer Start
  (`level 3, geheim`), Gegneranimation ohne Einfluss auf Kollision oder Bewegung.

## Objektbewegung und Nachladen (Phase 16)

Grundlage sind Messungen im Original (PyBoy 2.9.0, ROM Rev-B), keine Schätzung:
Objekt-Slots `$AD00`, 16 × `$20` Byte (X/Y big-endian in `+0/+1` und `+3/+4`,
Art `+5`, Zustand `+8`, Status `+23`), Mario-X/Y little-endian in `$AF30/31`
und `$AF32/33`. Verglichen wurde Level 1 Bild für Bild über 900 Bilder bei
gleicher Tasteneingabe.

- **Tempo** (px/Bild, aus je 120 Bildern): Art 1 und 9 = 0,25; Art 5 = 0,4;
  Art 78 und 105 = 1,0; Art 6, 31, 32, 61 = 0,5 (Standard). Vorher liefen alle
  Läufer mit 0,5 – Art 1/9 waren doppelt so schnell wie im Original.
- **Richtung**: Läufer starten immer nach links; die Laufrichtung hängt nicht
  davon ab, wo Mario steht (die Bezeichnung „Verfolger“ aus Phase 3 war falsch).
- **Höhe**: Läufer behalten ihre Höhe aus den Leveldaten (Art 9 bleibt auf
  y = 496, Art 1 auf 448, Art 17 auf 440) – im Original fällt kein laufender
  Gegner nach unten. Die frühere Schwerkraft für alle Objekte ist entfernt;
  nur „Fällt und verschwindet“ sinkt weiter.
- **Erscheinen**: Objekte werden erst aktiv, wenn die Kamera sie erreicht
  (Messung: Einsprung bei Kamera + 248), laufen aber erst kurz danach los
  (20–30 Bilder Verzögerung, entspricht rund Kamera + 224). Links der Kamera
  (−16 px) bzw. unter y = 800 werden sie entfernt. Vorher waren alle 949
  Objekte von Bild 1 an unterwegs und liefen dadurch viel zu früh los.
- **Wände und Kanten**: Läufer drehen an festen Blöcken um (`$3B04`-Proben);
  sitzen sie in einer engen Nische, bleiben sie stehen statt zu pendeln.
  „Läufer mit Bodenprobe“ drehen an der Kante um (`$3B40`), mit 8 Bildern
  Sperre gegen das Dauerpendeln direkt auf der Kante.
- **Ergebnis der QS**: über 46 Vergleichsbilder Ø 2,0 px Abweichung in X und
  2,2 px in Y (vorher Ø 96 px); Art 9 läuft exakt 0,250 px/Bild. Im Browser
  (Chromium) bewegen sich die Gegner sichtbar, kein Zittern, Stampfen tötet,
  Seitenkontakt kostet ein Leben; Trainer-Prüfung 34/34.

**Noch nicht rekonstruiert** (bewusst ohne Vermutung): die Bosse in Level 6,
10, 14, 17, 20, 24, 25 (diese Level haben keinen `$4A/$4B`-Zielblock, sind im
Original nur nach Bossbesiegung abschließbar; ein Durchspielversuch in Level 6
endete vor dem Boss), die 79 „Effekt, verschwindet“- und 7
„Reset/Metamorphose“-Objekte, 23 Objekte ohne Grafik (Arten 53, 62, 63, 81,
98, 99 – ihre Sprite-Indizes zeigen in `$C0B1/$CF11` auf ungültige Einträge,
sie werden also von eigener Codestelle gezeichnet), die genaue Bewegung der
319 „Vertikal/Schweben“-Objekte sowie Musik und Soundeffekte.

## Schwebobjekte und Bossversuche (Phase 17)

Gemessen im Original (PyBoy, ROM Rev-B, Levelzustände aus Phase 4):

- **Art 17 und 19 stehen völlig still** – x- und y-Spanne 0 über 257 Bilder
  (Art 17 in Level 1) bzw. 355 Bilder (Art 19 in Level 12). Die bisherige
  Sinusbewegung ist dort entfernt; beide Arten bleiben auf ihrer Levelhöhe.
- **Art 58 senkt sich treppenweise**: in Level 12 von y = 400 auf 424, alle
  8 Bilder 2 px (0,25 px/Bild), danach Ruhe. Im Nachbau fährt sie jetzt
  dieselben 24 px in 2-px-Schritten und bleibt dann stehen (vorher: endlose
  Sinusbewegung). Für die übrigen „Vertikal/Schweben“-Arten fehlt noch die
  Messung; sie behalten vorerst die alte Bewegung.
- **Effektobjekte (Arten 22, 23, 68, 88, 93, 103)** traten beim Durchlauf von
  Level 1 nicht in Erscheinung – sie werden also ausgelöst, nicht dauerhaft
  gespawnt. Auslöser und Lebensdauer sind noch nicht gemessen.
- **Bosse:** Die Level 6, 10, 14, 17, 20, 24 und 25 haben weiterhin keinen
  `$4A/$4B`-Zielblock. Neu belegt: Die Levelkopf-Daten stehen bei `$560B`
  (20 Byte je Level: y, x, Kamera-y, Kamera-x …), ein Start mitten im Level
  lässt sich also in einer ROM-Kopie erzwingen. In Level 6 getestet (Start bei
  x = 3040 bzw. 3800): Mario erscheint dort, fällt aber sofort aus dem Level
  (y 804 → 1252) bzw. landet nach einem Sprung bei x = 1279/y = 137 – der
  Bossbereich ist ohne echtes Durchspielen nicht stabil erreichbar. Ein
  automatischer Spieler mit Kartenwissen kommt bis x = 372 (vorher 208) und
  stirbt dann an einer 4 Blöcke breiten Grube.

**Geprüft:** Browser 7/7 (Bewegung, Tempo 0,25 px/Bild, Stampfen, Kontakt,
7 Level ohne Ausreißer), Trainer-Prüfung 34/34, `node --check` für
`kern.js`/`spiel.js`.

## Originalphysik und Bosszugang (Phase 18)

Alle Werte im Emulator gemessen (PyBoy, ROM Rev-B, Level 1 und 6, RAM-Adressen
aus `$A200`/`$A201` = Horizontal-/Vertikal-Index):

- **Laufen:** 2 px/Bild bei gehaltenem B; Horizont-Index läuft von 128
  (Stillstand) über 168/239 bis zur Laufgrenze **243**, Gehgrenze 191.
  Beschleunigung 8 Indexpunkte/Bild, Reibung 4 (ROM `$1729`/`$17E8`/`$16CC`).
- **Sprung:** Vertikal-Index startet bei **74/75**, Schwerkraft −1/Bild.
  Gemessen: y 497 → 431 (66 px Höhe), Apex nach ~40 Bildern, Landung nach
  ~100 Bildern, waagerechte Weite **über 200 px** (rund 12 Blöcke) bei
  vollem Lauf. A loslassen klemmt auf 48 (Short Hop, ROM `$1695`).
- **Levelpuffer:** Der WRAM-Bereich `$B000`–`$DFFF` (12.288 Byte) ist
  **byte-gleich** mit dem Raster in `daten.js` (Zeilenabstand 256,
  48 Reihen × 256 Spalten) – damit lässt sich die Karte im laufenden Spiel
  lesen und für Messungen gezielt verändern.
- **Bosszugang Level 6:** Mit im RAM begehbar gemachten Gruben (Messhilfe,
  wie Unverwundbarkeit) läuft Mario von x = 54 bis **x = 3064** durch das
  ganze Level – an allen Objekten vorbei (Arten 55, 56, 58, 61, 21) – und
  stößt dort auf die rechte Levelgrenze (Wand, Spalten 190/191). **Kein Boss,
  kein Levelende:** `$A2B4` (Ziel) und `$A2DC` (Abschlusszustand) bleiben 0.
  Der Boss von Level 6 sitzt also nicht am Ende des Hauptwegs, sondern wird
  über einen eigenen Auslöser (Tür/Ereignis) gestartet – der ist noch zu
  finden.
- **Art 58 korrigiert:** In Level 6 pendelt sie zwischen y = 698 und 736
  (±19 px um die Levelhöhe), eine Richtung in 180 Bildern, in 2-px-Schritten
  (0,21 px/Bild). Vorher war nur der erste Abstieg bekannt.

**Geprüft:** `node --check`, Browser 7/7, Trainer 34/34, Art-58-Spanne im
Nachbau 702–740 bei Startwert 720.

## Sichtprufung gegen das Original (Phase 18)

Nach der Technik wurde der Nachbau Bild fur Bild mit Emulator-Aufnahmen
verglichen (Emulator 160x144, Nachbau 160x144, gleiche Startpunkte):

| Bereich | Ergebnis |
| --- | --- |
| Startbildschirm | eigener Web-Startbildschirm (bewusst, kein GB-Titel), Levelwahl + Trainer sichtbar |
| Weltkarte ("Marios Welt") | **damals falsch eingeschätzt:** die Karte war nur ein Knotennetz auf grünem Grund, kein Originalbild. In Phase 33 durch die echte ROM-Oberwelt ersetzt (siehe unten) |
| Level 1 (Hub) | Baume, Bodenmuster, Mario-Position deckungsgleich mit dem Original |
| Level 2 (Baum) | Baumkrone, Bluten an Stangeln, Boden und Mario deckungsgleich |
| Level 12 (Mario-Zone) | Kugelreihe, Wand links und Bodenkugeln deckungsgleich |
| Level 6 (Baum/Bossweg) | Waldstreifen, Plattformen und Gegner stimmen; Bossraum nicht erreichbar |
| Level 25 (Warios Schloss) | Ziegel und Bodenplatten stimmen, Startpunkt weicht ab (Level ist ohne Boden nicht spielbar) |
| Trainer | Panel offnet, alle funf Schalter sichtbar, Modus "Normalmodus" |
| Handy 390x844 | Startseite, Steuerkreuz und Levelwahl ohne Uberlappung |

Farben: der Nachbau nutzt die klassische DMG-Grunpalette, die
Emulator-Aufnahmen sind graustufig - Formen und Positionen sind deshalb
verglichen worden, nicht die Farbwerte.

**Weiterhin sichtbar / offen:** Bossraume (Level 6, 10, 14, 17, 20, 24, 25)
sind nicht erreichbar, Level 25 hat am Start keinen Boden, die
Effektobjekte 22/23/68/88/93/103 und die Metamorphose 104-106 fehlen, und
fur die Grafikarten 53/62/63/81/98/99 fehlen die Sprite-Eintrage.

## Items, Feuerball und echte Weltkarte (Phase 33)

### Item-System

Grundlage ist die Aufnahme-Routine **`$3455`** (Bank 0, Phase 32): sie liest die
Item-Art aus **`$A26C`** und setzt daraus den Zustand `$A216`:

| Art | Wirkung | Beleg |
| --- | --- | --- |
| 1 | Zustand 1 (Super/Pilz) | `$345E` → `$A216=1` |
| 2 | Zustand 3 (Feuer/Blume) | `$346F` → `$A216=3` |
| 3 | Zustand 2 (Hase/Karotte) | `$3480` → `$A216=2` |
| 4 | Stern (`$A271`/`$A272`) | `$348C` |
| 5 | Extraleben (`$A460=9`) | `$34AC` |

Im Nachbau setzt die Aufnahme den Zustand **direkt** (nicht `max`) – wie `$3455`.
Item-Objekte fallen 1 px/Bild, laufen dann 0,5 px/Bild und drehen an Wänden um;
Berührung sammelt sie ein.

### Welcher Block welches Item auslöst (Phase 34, gemessen)

Belegt ist, dass der Kopfstoß die Kachel über dem Kopf (**`$A20D`**) liest und
nach der Kachel **und** nach Marios Zustand (**`$A216`**) verzweigt. Damit ist
die feste Zuordnung „0x00 = Pilz, 0x03 = Blume“ aus Phase 33 **nicht belegt** –
ob sie inhaltlich falsch ist, sagt die Messung nicht. Routine `$1993` (Kachel
lesen ab `$1996`):

| Kachel | Zustand 0 | Zustand ≥ 1 | Stelle |
| --- | --- | --- | --- |
| `$00` | Zweig **2** | Zweig **1**, `$A478=1` | `and a` → `$19B0` |
| `$03` | Zweig **6** | Zweig **5**, `$A478=1` | `cp $03` → `$19C1` |
| `$01` | Münze (`$A460=7`, `$A26C` bleibt 0) | dito | `cp $01` → `$19D2` |
| `$7E` | Zweig **3** | dito | `cp $7E` → `$19AC` |
| ab `$04` | keine Reaktion (`ret nc`) | | `cp $04` |

Der Zweig geht als Typ in die Objektliste **`$AA80`** (`$5960`). Typ 1 und 5
zeichnen das aufsteigende Item als Spritepaar **101/102** (`$5A07`). Typ 2
schreibt in Bild 2 die Kachel `0x18` (`$5BFC`) und in Bild 8 Kachel 0 (`$5BBC`);
Typ 6 ist **kein** Durchfaller – die Bytes bei `$59DA` sind `cp $06` /
`jp z, $5B7E`, sein Handler schreibt in Bild 8 Kachel 3 (`$5BC8`). Beides ist in Phase 36
gemessen (Abschnitt „Typ 2 und 6“).

**Im Emulator nachgemessen** (PyBoy 2.9.0, ROM Rev-B, Zustände `L32` und `L04`):
Testkachel in genau die Rasterzelle gelegt, die `$1EFA` liest, dann von unten
angesprungen. Die Zelle ist `$B000 + Spalte·256 + Zeile` mit
`Spalte = ((($B7−16)&$F0)>>4) | (($B8&$0F)<<4) + $B0` und
`Zeile = ((($B9−8)&$F0)>>4) | (($BA&$0F)<<4)`; Gegenprobe: der Wert an dieser
Adresse war in jedem Bild gleich `$A20D`.

| Kachel | Zustand | `$A460` | `$A478` | Objekt `$AA80` |
| --- | --- | --- | --- | --- |
| `00` | 0 | `02` | `00` | Typ **02** |
| `00` | 1 | `02` | `01` | Typ **01** |
| `03` | 0 | `02` | `00` | Typ **06** |
| `03` | 1 | `02` | `01` | Typ **05** |

Damit sind die Code-Zweige im laufenden Spiel bestätigt: **0x00 und 0x03 sind
beide Item-Blöcke**, und derselbe Block liefert je nach Zustand einen anderen
Zweig; eine feste Kachel→Item-Tabelle ist damit nicht belegt.

**Welche Item-Art entsteht (zweite Messung):** Nach dem Code kommt die Art
**nicht** aus der Kachel, sondern aus dem Kunstbyte des Item-Objekts. Die
Aufnahme läuft über `$2DC6`:
`ld a,[$A2A9]` / `bit 7,a` / `and $7F` / `ld [$A26C],a` – ist Bit 7 im Kunstbyte
gesetzt, geht die Art direkt nach `$A26C`, sonst greift die normale
Power-up-Logik über `$A244`.

| Level | Kunstbyte `$A2A9` | `$A244` | `$A26C` | `$A216` danach |
| --- | --- | --- | --- | --- |
| L02 | `84` | `1C` | `04` (Stern) | 0 |
| L18 | `88` | `05` | `08` (Mondphysik) | 0 |

Gemessen im Aufnahmebild (PyBoy 2.9.0, Rev-B, Autopilot rechts + Sprung im
26-Bilder-Takt): L02 stößt in Bild 1137 an (`$A460=08`), Bild 1138 wird
aufgenommen; L18 nimmt in Bild 252 auf. `$A216` blieb in beiden Fällen 0 – die
Art ändert den Zustand nicht.

**Warum aus dem Testblock kein Item kam:** Die Sprite-Kacheln **101/102**, die
Typ 1 und 5 zeichnen, sind in den Messleveln mit HUD-Ziffern belegt (Bank
`$8000`, `$8650`/`$8660` = „5“/„6“, Bild `temp/phase34/spr_L32.png`). Die
Item-Grafik wird also levelweise in diese Kacheln geladen; fehlt sie, bleibt
`$A26C` 0, auch wenn der Verzweigungszweig stimmt.

**Echte Blockstöße über alle Zustände** (Autopilot, je 1400 Bilder, `probe14.py`):
L01 `$A460=07`/Material `70`, L06 `07`/`60`, L11 `08`/`60`, L13 `07`/`60` und
`03`/`60`, L16 `07`/`54` und `07`/`55`, L22 `08`/`60`, L25 `08`/`5C`,
L27 `07`/`54` (2×), L32 `08`/`60`. `$A478` blieb überall 0 (Zustand 0),
`$A26C` nur bei den beiden Aufnahmen oben.

**Fazit:** Eine belegte Zuordnung *Kachel + Zustand → Art 1–5* liegt nicht vor;
die Nachbau-Zuordnung aus Phase 33 ist dadurch nicht widerlegt, nur unbelegt.
Belegt sind zwei getrennte Ketten: Kachel + `$A216` → Objekttyp 1/2/5/6
(Tabelle oben) und Kunstbyte des Item-Objekts → Art in `$A26C`. Welche Kunstbytes
die Item-Objekte tragen, ist jetzt gemessen (Phase 35, nächster Abschnitt):
Block-Items tragen **kein** Kunstbyte, levelabhängige Kunstbytes gibt es nur bei
platzierten Item-Objekten. Der Nachbau folgt seit dem
5.12.2026 dieser Verzweigung: `kern.js` liest `mario.power` als `$A216` und
gibt Zustand 0 die schwächere, Zustand ≥ 1 die stärkere Art (0x00 → Art 1
Pilz / Art 2 Blume, 0x03 → Art 2 Blume / Art 3 Karotte). Im Browser geprüft
(Block in der Kopfzelle, Sprung): alle vier Fälle stießen an und warfen
Pilz, Blume, Blume, Karotte aus.

**Im echten Level durchgespielt (5.12.2026):** Level 1 über den Spielstart
geladen und mit Tasteneingabe (rechts + Sprung) zu den Blöcken gelaufen;
Trainer nur „unverwundbar“, weil an beiden Blockstellen Gegner stehen.
Die Blöcke liegen in Level 1 in Zeile 28: `0x00` in den Spalten 82–88,
`0x03` in Spalte 240 (daneben 242/Zeile 26 und 244/Zeile 24). Angestoßen,
aufgenommen, Zustand notiert:

| Block | Zustand vorher | Meldungen | Item | Zustand nachher |
| --- | --- | --- | --- | --- |
| `0x00` Spalte 84 | 0 | `block`, `super`, `power` | Pilz | 1 |
| `0x00` Spalte 85 | 1 | `block`, `power` | Blume | 3 |
| `0x03` Spalte 240 | 3 | `block`, `power` | Karotte | 2 |
| `0x03` Spalte 240 (Neustart) | 0 | `block`, `power` | Blume | 3 |

Im letzten Fall zeigt das HUD „Feuer“, und Taste B (X/Shift) erzeugt einen
Feuerball (`feuer`-Meldung, Objekt fliegt 4 px/Bild). Damit sind Power-up
und Feuerball über die Blöcke erreichbar. Beobachtung: Das Item erscheint
in der Kopfzelle des angestoßenen Blocks und wird beim Hochspringen im
selben Bild aufgenommen; ein Herausfallen und Auflaufen trat nicht auf
(Spawnpunkt und Einsammelradius sind Nachbau, nicht gemessen).

**Abweichung zu Phase 29:** dort wechselten 0x00/0x03 nur bei Zustand ≥ 1 die
Kachel. Im Nachbau liefern sie auch bei Zustand 0 ein Item – sonst ist kein
Power-up erreichbar. Bleibt als offener Punkt dokumentiert.

### Welches Kunstbyte tragen die Item-Objekte (Phase 35, gemessen)

Zwei getrennte Wege, beide nachgemessen (PyBoy 2.9.0, Rev-B):

**1. Block-Items tragen kein Kunstbyte.** Der Block-Handler **`$5960`** (Bank 1)
schreibt in den Spawn-Eintrag `$AA80` nur Typ, Frame und Position (`$5968`–`$598F`);
ein Kunstbyte setzt er nicht. Die Typen 1 und 5 zeichnen das aufsteigende Item im
Steigbild als festes Spritepaar **101/102** (`$5A07`), Typ 2 und 6 hüpfen nur den
Block selbst (Sprite-Mapping 66, `$5B8A`) und schreiben die Kachel `0x18`
(`$5BFC`, Phase 36). `$A2A9` wird ausschließlich aus
dem Kunstbyte eines Objekt-Slots gelesen (`$2FED` → `$3007`, `$2D7D` → `$2EDD`,
`$2F72` → `$2FAE`); `$2DC6` macht daraus nur dann eine Art, wenn Bit 7 gesetzt ist,
sonst läuft die normale Power-up-Logik.

Gemessen an echten `0x00`/`0x03`-Blöcken: Mario per Weltkoordinate unter die
Blockzelle gesetzt, gesprungen, `$A20D`/`$A460`/`$A478`/`$A2A9`/`$A26C` und die
Objektliste `$AD00` gelesen (`blockprobe.py`). In **L01 (Spalte 84 und 240), L02
(245), L09 (139) und L22 (213)** stieß der Block in beiden Zuständen an:

| Level/Block | Zustand | `$A460` | `$A478` | `$A2A9` | `$A26C` |
| --- | --- | --- | --- | --- | --- |
| L01 c84 (`0x00`) | 0 / 1 | `02` / `02` | `00` / `01` | `00` / `00` | `00` / `00` |
| L01 c240 (`0x03`) | 0 / 1 | `02` / `02` | `00` / `01` | `00` / `00` | `00` / `00` |
| L02 c245 (`0x00`) | 0 / 1 | `02` / `02` | `00` / `01` | `00` / `00` | `00` / `00` |
| L09 c139 (`0x00`) | 0 / 1 | `02` / `02` | `00` / `01` | `00` / `00` | `00` / `00` |
| L22 c213 (`0x00`) | 0 / 1 | `02` / `02` | `00` / `01` | `00` / `00` | `00` / `00` |

In keinem Fall entstand ein Slot mit Kunstbyte ≥ `80` in `$AD00`; `$A2A9` und
`$A26C` blieben 0. Der Block wählt also den **Typ**, nicht die Art – ein
levelabhängiges Kunstbyte für Block-Items gibt es nicht.

**2. Levelabhängige Kunstbytes gehören zu platzierten Objekten.** Autopilot über
alle 29 Zustände (2000 Bilder, `slot_scan.py`), Kunstbyte des Objekt-Slots (`+18`)
gesammelt. `80` = kein Sonderitem (Art 0), `81` = Art 1 (Pilz), `84` = Art 4
(Stern), `88` = Art 8 (Mondphysik):

| Level | Kunstbytes der Slots |
| --- | --- |
| L11, L22, L25 | `80`, `81` |
| L18 | `80`, `88` |
| L02, L04, L07, L15, L16, L23, L27, L28, L30, L32 | `80` |
| übrige Zustände | kein Slot mit Kunstbyte ≥ `80` gesehen |

Aufgenommen und damit belegt: **L02 `84` → Art 4 (Stern)** (Bild 1137/1138,
`probe15.py`) und **L18 `88` → Art 8** (reproduziert, Bild 248; `$A216` bleibt 0).

**Folge für den Nachbau:** Beide großen Zweige (Typ 1 für `0x00`, Typ 5 für `0x03`)
zeichnen im Steigbild dasselbe Paar 101/102. Die Karotte aus `0x03` bei Zustand ≥ 1
ist damit nicht belegt – sie bleibt eine Nachbau-Entscheidung, ebenso das Item bei
Zustand 0 (Typ 2 und 6 zeichnen keins).

### Platzierte Item-Kunstbytes als echte Items (Phase 37)

Die beiden gemessenen Kunstbyte-Objekte stehen jetzt als Items in `daten.js`
(Feld `art` je Objekt, von `kern.js` wie `$A2A9` gelesen). Der L02-Stern war
schon als Art-20-Item vorhanden und trägt das Byte jetzt ausdrücklich; das
L18-Objekt Typ `0x18` war bisher ein schadender Faller.

| Level | Objekt | Kunstbyte | Art | Wirkung im Nachbau |
| --- | --- | --- | --- | --- |
| L02 | Typ `0x14`, x 392 / y 424 | `84` | 4 Stern | 300 Bilder unverwundbar |
| L18 | Typ `0x18`, x 304 / y 192 | `88` | 8 Mondphysik | setzt Mondbit 2 = Wert 4 (`modus |= 4`), Wirkung Phase 39 |

Beleg: L18 Slot 2 trägt `+18 = 88` und wird in Bild 248 aufgenommen
(`$A26C=08`, `$A216=0`); L02 nimmt in Bild 1138 mit `$A2A9=84` / `$A26C=04`
auf. `$34D9` setzt für Art 8 `set 2,[sMoonPhysics]`, also Bitnummer 2 = Wert 4;
der Nachbau setzt dasselbe Bit. Die Physik von Bit 2 ist seit Phase 39 portiert
(Wasser-Tabelle und Schweben mit gehaltenem A).

Geprüft (Node und Chromium, Server 8765, Level 2 und 18): beide Items sind an
ihrer Stelle sichtbar (Canvas-Pixel), verschwinden beim Kontakt und melden
`stern` bzw. `mond`; L02 setzt `unverwundbar=300`, L18 `modus=4`. Mario wurde
per `TGKern.setze` in Itemnähe gesetzt, nicht hingelaufen. Das zweite
L18-Objekt Typ `0x18` (x 1648) bleibt Gegner – dafür liegt keine
Kunstbyte-Messung vor.

### Typ 2 und 6: was kleiner Mario am Block bekommt (Phase 36, gemessen)

Der offene Punkt aus Phase 35: bei Zustand 0 schickt `$1996` die Kachel `0x00`
in Typ 2 und `0x03` in Typ 6. Beide sind echte Handler: **`$5B70`** (Typ 2) und
**`$5B7E`** (Typ 6). Die fünf Bytes bei `$59DA` sind keine Datentabelle, sondern
`cp $06` / `jp z, $5B7E` – Typ 6 hat also einen eigenen Handler, der sich mit
Typ 2 den Zweig **`$5BFC`** (Bild 2) und die Zeichnung **`$5B8A`** (Sprite-Mapping
66) teilt. In Bild 8 räumt jeder Handler den Eintrag ab und schreibt seine
Kachel: Typ 2 Kachel 0 (`$5BBC`), Typ 6 Kachel 3 (`$5BC8`).

Gemessen (PyBoy 2.9.0, Rev-B, Level 1): Mario per Weltkoordinate unter den
echten Block gesetzt, `$A216` = 0 bzw. 1, gesprungen, je Bild Typ, Frame,
Blockzelle und Schatten-OAM (`$A100`) gelesen. Die Blockzelle stammt aus der
`$1EFA`/`$5CF1`-Formel über `$B7`–`$BA` (`0x00` in Spalte 84 → `$CC54`, `0x03`
in Spalte 240 → `$CCF0`):

| Bild | Zelle bei `0x00` (Typ 2) | Zelle bei `0x03` (Typ 6) | OAM |
| --- | --- | --- | --- |
| vor dem Stoß | `00` | `03` | – |
| 2–7 | `18` | `18` | 4 Sprites `A9`/`AA` an der Blockzelle |
| ab 8 | `00` | `03` | – |

Die Kachel `0x18` schreibt `$5BFC` (`ld a,24`, Bild 2) bei beiden Typen. Die vier
Sprites `A9`/`AA` sind der Block selbst, der 2 px hochhüpft (y 84 → 82 → 86) –
**kein Item**. Zum Vergleich Zustand ≥ 1 (Typ 1/5): dieselbe Zelle steht ab Bild 2
auf `0x60` bzw. `0x7F` und bleibt, und es kommen vier Sprites `9D` dazu, die von
y 68 auf 52 steigen (Bild 3–11). Das ist das aufsteigende Item; bei Zustand 0
fehlen sie, ein Objekt-Slot entsteht nicht (Phase 35), `$A2A9`, `$A26C` und
`$A216` bleiben 0.

Ein zweiter Stoß in derselben Messung läuft genau gleich ab (Typ 2/6, Zelle `18`,
wieder zurück) – der Block bleibt also stehen und lässt sich beliebig oft stoßen.

**Folge:** Im Original wirft ein `0x00`/`0x03`-Block bei Zustand 0 nichts aus. Der
Nachbau gibt dort bewusst ein Item (sonst wäre kein Power-up erreichbar); das ist
die einzige Abweichung an dieser Stelle.

### Blockanimation im Nachbau gegen das Original (Phase 38, gemessen)

Original (PyBoy Rev-B, L01 c84 `0x00` / c240 `0x03`, `typ26e.py`): bei
Zustand 0 steht die Zelle **6 Bilder** auf `0x18` (Bild 5–10) und springt
dann auf `00` bzw. `03` zurück; der Block bleibt stoßbar. Bei Zustand ≥ 1
(Typ 1/5) erscheint **kein** `0x18`: die Zelle steht ab Bild 2 auf `0x60`
bzw. `0x7F` und bleibt. Der Block hüpft dabei 2 px (OAM y 84 → 82 → 86).

Nachbau (`kern.js`, dieselben Blöcke und Zustände, `blockanim.js`; gezählt
ab Sprungbeginn nach 3 Bildern Standzeit):

| Zustand | vor dem Stoß | 6 Bilder | danach |
| --- | --- | --- | --- |
| 0 (`0x00`) | `00` | `18` (Bild 5–10) | `60` |
| 1 (`0x00`) | `00` | `18` (Bild 5–10) | `60` |
| 0 (`0x03`) | `03` | `18` (Bild 5–10) | `7F` |
| 1 (`0x03`) | `03` | `18` (Bild 5–10) | `7F` |

Dauer und Reihenfolge stimmen damit bei Zustand 0. Abweichungen:

| Punkt | Original | Nachbau |
| --- | --- | --- |
| Zustand ≥ 1 | `0x60`/`0x7F` ab Bild 2, kein `0x18` | 6 Bilder `0x18`, Zielkachel erst ab Bild 11 |
| Kachel danach (Zustand 0) | zurück auf `00`/`03`, Block wieder stoßbar | `0x60`/`0x7F`, Block verbraucht |
| Blockbewegung | Block hüpft 2 px (OAM y 84 → 82 → 86) | nur Kachelwechsel, kein Versatz |

Die letzte Zeile ist reine Darstellung. Die zweite hängt an der bewussten
Nachbau-Entscheidung, auch bei Zustand 0 ein Item zu geben (Phase 36):
`blockStoss` setzt `0x18` sofort beim Stoß und stellt nach genau 6 Bildern
die Zielkachel – die 6-Bilder-Dauer ist damit belegt, nicht nur gesetzt.

### Mondbit 2: Sprung und Fall (Phase 39, gemessen)

`set 2,[sMoonPhysics]` meint Bitnummer 2, also **Wert 4**. Der Nachbau setzte
bisher versehentlich Wert 2 (Bit 1, das Kachel-Bit `$52`–`$57`) – das ist
korrigiert. Messung (PyBoy 2.9.0, Rev-B, L01, x 1000 auf flachem Boden y 468,
`$A216=0`, `$A287` nach dem Einschwingen gesetzt, A ab Sprung gehalten):

| A gehalten | Original `$A287=0` | Original `$A287=4` | Nachbau `modus=4` |
| --- | --- | --- | --- |
| 1 Bild | 11 px, 23 Bilder Luft | 3 px, 17 | 3 px, 17 |
| 10 | 37 px, 46 | 12 px, 35 | 12 px, 35 |
| 30 | 49 px, 55 | 32 px, 75 | 32 px, 75 |
| 60 | 49 px, 55 | 62 px, 135 | 62 px, 135 |
| 120 | 49 px, 55 | 122 px, weiter steigend | 122 px, weiter steigend |

Fall aus der Höhe (ohne A): Original ohne Mond 1→4 px/Bild (beschleunigt,
y 354→438 in 36 Bildern), mit Mond exakt **1 px/Bild** (y 354→394 in 40,
y 413 nach 59); Nachbau mit Mond 1,00 px/Bild.

Code: `$14D5`/`$156B` wählen bei **jedem** gesetzten Mondbit
`MarioSpeedTableVWater` statt `MarioSpeedTableV`; der Rücksprung `$30`→`$18`
(`$154E`) entfällt. Der Absprung beginnt bei Index **`$30`**; in der Luft hält
gehaltenes A den Index auf **`$2F`** (`vWater[$2F] = -1`, y je Bild 467, 466,
465 … = 1 px/Bild), daher der beliebig lange Aufstieg. Loslassen setzt den
Index auf **`$20`** und zählt ihn dann herunter (1 px bei `$20`/`$1E`, 0 bei
`$1F`/`$1D`–`$18`, danach 1 px/Bild bis `$00`). Bei nur 1 Bild A ergibt das
y 467, 466, 466, 465 → **3 px** und **17 Bilder** Luft, genau wie im Original;
bei 10 Bildern 12 px / 35 Bilder. `kern.js` bildet diese Indexfolge ab
(`vIdx = 0x30` beim Absprung, `0x2F` mit A, `0x20` nach dem Loslassen) und
startet bei Index 0 keinen neuen Fall. Fall aus der Höhe: 1 px/Bild wie oben.
Bit 8 (Wasserlevel) behält seinen bisherigen Zweig.

### Feuerball

Zustand 3, Taste **B** (im Spiel `X`/Shift), Flanke, höchstens zwei Bälle
(gemessen: zwei B-Drücke, zwei Bälle im Bild). Der Ball fliegt 4 px/Bild,
fällt 1 px/Bild und hüpft am Boden. Wand löscht ihn. Gegnerreaktion und
Wandverhalten des Originalballs sind **nicht gemessen** – im Nachbau löscht der
Ball den Gegner.

### Zustände

| Zustand | Fähigkeit | Optik im Nachbau |
| --- | --- | --- |
| 0 | – | Originalbild |
| 1 | – | hellere Palette |
| 2 | Schweben mit A im Fall (gemessen 15 % Fallgeschwindigkeit) | rosa Palette + Hasenohren |
| 3 | Feuerball mit B | warme Palette |
| Stern | 300 Bilder unverwundbar, Gegner platzen beim Kontakt | Blinken |

Treffer senken den Zustand (3/2 → 1, 1 → 0) mit 60 Trefferbildern;
Codebeleg `$31BC`/`$31CB`, im Original nicht einzeln gemessen. Ohne Zustand
stirbt Mario wie bisher. Die **ROM-Grafik der Formen** (Super/Feuer/Hase) ist
nicht zugeordnet – die Unterscheidung ist Palette plus Hasenohren, die
Fähigkeiten sind echt. Größe und Trefferbox bleiben in allen Zuständen gleich
(im Original nicht vermessen).

### Weltkarte: was falsch war und was jetzt gilt

Die bis 1.8.0 gezeigte „Weltkarte“ war ein **Knotennetz auf einfarbigem Grund** –
es gab kein Kartenbild. Ursache: der Hub (Karte 0) stand in `karte.js` auf
`schema: true`, und die vorhandenen ROM-Bilder waren falsch gerendert.

Jetzt:

- `tiles/karte/hub.png` ist die **echte Oberwelt**, 512×512, aus den vier
  ROM-Bildschirmen `overworld1x1|2x1|1x2|2x2` zusammengesetzt.
- Der Fehler beim Rendern war die Kachelnummerierung: die Karte meint
  BG-Kacheln mit `$8000`-Basis, also Blattindex `256+n` für `n < $80`
  (dieselbe `bgKachel`-Regel wie im Level). Ohne diese Umsetzung entstand ein
  Muster aus falschen Kacheln („Zaunfeld“).
- Angezeigt wird das Originalfenster **160×144**, das Mario weich folgt; die
  512×512-Karte wird nicht mehr in 160×144 gestaucht.
- Knoten, Tore und Levelmarken liegen in Kartenpixeln; die Koordinaten aus
  `karte.js` passen (Knoten 0 = 129/322 = Marios Schloss, im Emulator mit
  `$FF43/$FF42 = 129/66` bestätigt).
- Animation: Mario läuft mit Beinwechsel und Hüpfen, atmet im Stand, die
  Levelmarken pulsieren.

**Geprüft:** Kartenbild pixelgleich mit dem Emulator-Ausschnitt an Knoten 0
(Stichprobe `(20,60)` = Hub `(69,310)`), Laufen von Knoten 0 nach 22 ändert
Knoten und Bild, Levelstart aus der Karte lädt Level 1.

## Steuerung

- Tastatur: ←/→ laufen, ↑/Leertaste springen, ↓ ducken, P Pause, Esc zurück
- Touch: Pad links (Richtungen), A/B rechts
- Kopfzeile: Trainer, Pause, Vollbild; „Zurück zur Spieleübersicht“ über `zurueck.js`

## Katalog

Eintrag in `spiele/spieldaten.js` (`Super Mario Land 2`, Kategorie `arcade`, Merkmale
`solo highscore`) – Connector und Spielhalle lesen daraus. `spiele/pruefe-spieldaten.py`
prüft die Konsistenz.
