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
(`vIdx = 0x30` beim Mond-Absprung, `0x2F` mit A, `0x20` nach dem Loslassen) und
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
| 2 | Hasenohren: Sprung bis Index 74 (69 px), Schweben mit A im Fall im 12-Bilder-Takt (0,16 px/Bild) – Kapitel „Karotten-Power“ | rosa Palette + Hasenohren |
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

## Kettenkugel und vertikale Gegner (Dezember 2026, ROM Rev-B)

Alle Werte im Emulator (PyBoy) an den Levelzuständen aus Phase 4 gemessen;
RAM-Slots `$AD00+32k` (+0/+1 X, +3/+4 Y, +5 Art, +8 Zustand, +15 Phase).

- **Kettenkugel = Art 79** (nicht 19/22/23/85/86; kommt nur in L07 und L10
  vor, Sprite 38 = 16×16-Kugel). ROM `$55FE`: beim Aktivieren rückt X einmal
  um 4 px nach links (`$3D22`), dann fährt sie am festen X auf und ab.
  Messung L07 (328/368, 1400 Bilder): x 324, y **368…432** (64 px),
  1 px/Bild, **64 Bilder Stillstand** oben und unten, Periode **252–256**.
  Nachbau in `kern.js` (`o.kind === 79`), Hindernis ohne Stomp.
- **Art 12** (Pflanze, ROM `$44E0`): feste X-Position, senkrechter Zyklus.
  Messung L22 (x 480, 1500 Bilder): x bleibt 480, y pendelt zwischen
  **496 und 464** (32 px) mit **0,5 px/Bild**; oben keine Pause, unten
  **48 Bilder** Stillstand, **Periode 176** (Umkehrpunkte oben bei Bild
  63/239/415/591). ROM: `$E8 = $20` Zähler, Schritt 1 px je Objektbild,
  `$EC = $18` Pause. Vorher lief hier eine erfundene Sinusbewegung.
- **Art 18** teilt die ROM-Routine mit Art 19 (`$4758`) und **steht still**:
  Messung L32 (x 200/y 88) über 300 Bilder ohne Regung. Sinus dort entfernt.
- **Art 19/22/23:** 19 unbewegt (L07 x 1160/y 424, 700 Bilder), 22 unbewegt
  (L07 x 2984/y 280, 1400 Bilder), 23 ist ein Effekt (`$47D7`: nur
  X-Abstand und Entfernen über `$72D7`) – keine Kettengegner.
- **Art 85** ist `Stationär/animiert` (Sprites 147/42), **Art 86** ein
  patrouillierender Hüpfer (`$59A6`: seitlich 3 px je 2 Bilder, Hüpfer 64 px
  hoch mit 1 px/Bild, 9 px in 6 Bildern zurück, 8 px Nachfedern; Messung L08:
  x 285…333, y 432…477). Der Nachbau dieser Phasenkette steht noch aus;
  bis dahin behält Art 86 die alte Schwebebewegung.

Nicht messbar ohne Weiteres: Art 12 in L10 (kein Levelzustand vorhanden),
Art 85 in L16 (Objekt aktiviert dort nicht).

## Blickrichtung und Gegnerkollision (Dezember 2026, ROM Rev-B)

Gemessen im Emulator (PyBoy) und im ROM-Code; Grundlage ist der veröffentlichte
Stand 1.9.3 (Richtungsdarstellung war dort durchgehend seitenverkehrt).

- **Mario:** Die vier Posen in `mario.png` zeigen **nach rechts**. Deckung mit
dem Originalbild in L02 (Pixelvergleich, 16×24): nach rechts **0,84**,
gespiegelt 0,72; nach links umgekehrt (0,84 gespiegelt). Gezeichnet wird
deshalb ungespiegelt nach rechts und gespiegelt nach links (`z.blick < 0`).
Die Todespose lag im Blatt gespiegelt vor und ist in `mario.png` mitgedreht.
Die Weltkarte dreht Mario ebenfalls nicht mehr.
- **Gegner:** Die Teile aus den ROM-Mapping-Tabellen (`$C0B1`/`$CF11`, in
`anim.js`) zeigen ungespiegelt **nach links** – Messung L01, Art 1 (Ameise):
Kopf und Fühler links, Deckung 0,84 mit dem Original nach links. Das Original
dreht das ganze Sprite über **ein** Bit, `$FFDD` Bit 5 (`$73C6`); es gibt also
genau eine Grundausrichtung. In `kern.js` ist `richtung: -1` die
Grundausrichtung, `+1` die gespiegelte; `spiel.js` spiegelt nur bei `+1`.
Vorher spiegelte der Nachbau genau verkehrt (links = gespiegelt), deshalb liefen
Ameise und alle Läufer rückwärts. Unbewegte Objekte (Items, Pflanzen,
Stachelblock, Kettenkugel) bleiben unverändert ungespiegelt.
- **Marios Trefferbox:** 16×24 wie das Sprite, gezeichnet ab `y+6`, linke Kante
auf `mario.x` (OAM-Messung L02). Vorher `x+4…x+20`, `y+4…y+26` – 4 px zu weit
rechts und 4 px über den Füßen. Die Gegnerbox ist der Kachelblock der
Animationsframes (`boxAusTeile`) ohne Zuschnitt; vorher war sie um 2 px je
Seite verkleinert.
- **Stampfer:** ROM `$2DC9`–`$2E71`. Bedingungen: Mario fällt (`$A201 < $18`)
und seine Füße liegen höchstens **8 px** unter der Oberkante der Trefferbox
(`$A244 = FußY − BoxOberkante`; die Schwelle `$0C` gilt nach dem −20-Versatz
aus `$2F21`). Dann setzt das Original Mario auf die Oberkante (`$2E3F`:
`Y −= $A244`) und stößt ihn ab; jede andere Berührung – auch seitlich im Fall –
schadet. Vorher galt ein 8-px-Fenster **über** der alten, zu kurzen Box, das bei
3 px/Bild Fall nur in einem Bild traf; deshalb starb Mario beim Sprung auf die
Ameise.

**Nachweis (Node, L01, Art-1-Gegner bei x 584, Fall aus 70 px):**
vorher `SCHADEN` (Leben 2), jetzt `STAMPFER` in Bild 18, Gegner weg, Leben 3.
Trefferbereich von oben (dx relativ zum Gegner, Box 19 px breit):
−14…0 Stampfer, +2 Schaden (Randberührung), +6… kein Kontakt.

## Weltkartenbewegung aus der ROM-Pfadtabelle (Phase 24, Version 1.10.0)

Die Bewegung läuft jetzt über die **echten Wege des Originals** – kein
Nachbar-Fallback, keine geschätzten Wegstücke mehr.

- **Tabelle:** Bank 24, `$563A` (Datei `0x6163A`), 8 Byte je Knoten = vier
  2-Byte-Zeiger (0 = rechts, 1 = links, 2 = oben, 3 = unten), `$FFFF` = kein
  Weg. In `karte.js` als `wege` (je Knoten vier Slots mit `k` = Kette und
  `z` = Zielknoten). 75 der 128 Knoten haben Wege, zusammen 116 Ketten.
- **Kette:** Folge von Schrittbytes, endet mit `00`; **das Byte danach ist der
  Zielknoten**. Beispiel Knoten 28 links: `02 02 02 02 02 12 00 08` → 8.
- **Schrittbyte:** `(Zusatz << 4) | Richtung`, Richtung ist eine Bitmaske
  (1 = rechts, 2 = links, 4 = oben, 8 = unten; `05`, `0A`, `06` laufen
  diagonal). Dauer **8 Bilder**, mit Bit 4 nur **4 Bilder**, 1 Pixel je Bild.
  `0xA0` (Richtung 0) ist ein Pausenbyte ohne Bewegung. Der Zusatz steuert nur
  die Darstellung, nicht die Strecke.
- **Kamera/Anker:** während des Marsches bleibt der Anker stehen und die
  Kamera läuft 1 px je Bild (im Original gemessen); in den 160×144-Zonen ist
  die Kamera geklemmt, dort wandert der Anker. Am Kettenende wird der Record
  des Zielknotens geladen (`$6EA4`).
- **Gemessen (Original, Bild für Bild):** 19 → rechts → 22 (40 Bilder),
  19 → links → 1 (88), 28 → links → 8 (44), 8 → links → 7 (84),
  71 → rechts → 74 (72). Im Nachbau stimmen Ziel, Bildzahl und Kamerastand.
- **Richtungssperre:** nur der gemessene Fall bleibt – Knoten 40 lässt nur
  „unten“ zu (Kartenwechsel zu 28, 40 Bilder). Andere `$6591`-Werte sind
  weiterhin offen und werden nicht als Regel behandelt.
- **Noch offen:** Kartenwechsel-Regel über `$563A` hinaus (Knoten 40 „unten“
  ist als gemessener Übergang gesondert hinterlegt), `$A224/$A2A0/$A24F` und
  die reguläre Levelrückkehr.

## Karotten-Power und Hasenohren (Phase 40, Version 1.16.0)

Gemessen im Original (PyBoy, ROM Rev-B, Zustand L01; RAM wie die
Aufnahme-Routine gesetzt: `$A216=2`, `$A470=$14`, `$A217=$40`, `$A26C=0`).
`$A216=2` allein stürzt nach rund 11 Bildern ab, weil die Routine `$3537`
dazugehört. Protokoll: `temp/karotten-power/rom_0…6.csv`, Skript `rom_hase.py`.

**ROM-Belege (Bank 0):** `$3455` liest den Item-Typ; Typ 3 → `$347F: LD A,2 /
LD ($A216),A`, danach `LD A,$14` nach `$A470`, dann `JP $3537` (`$A217=$40`,
`$A26C=0`). Sprung, Schweben und Fall laufen über den Senkrechtindex `$A201` und
dessen Wertetabelle (im Nachbau `physik.v`); die Tabelle selbst wurde nicht
adressgenau zugeordnet.

**Gemessene Kurve (A gehalten, Start y 468):**

- Absprung bei Index 74 (`v[74] = −3`), 3 px/Bild bis y 411, dann −2/−1 px:
  Gipfel y 399 nach 25 Bildern = **69 px** – genau der Renn-Sprung aus
  Phase 32 (der Nachbau hatte dort vorher 46 px).
- Ab dem Gipfel Index 24, dann 23…0, danach Index 0 mit `v[0] = 3`; der
  Abstieg bleibt bei 3 px/Bild bis zur Landung – **kein** neuer Fallanlauf.
- **A loslassen im Aufstieg kappt den Index auf 32** (`v[32] = −2`): der
  Kurzhüpfer erreicht nur 17 px. Das gilt im Original für **alle** Formen
  (ohne Karotte gemessen: 17 px statt 46) – jetzt allgemein umgesetzt.
- **A in der Luft erneut drücken ist kein zweiter Absprung, sondern Schweben:**
  der Index springt auf 24 (`$A470 = 6`, `$A471 = 6`) und bleibt **8 Bilder**
  stehen, danach zählt er 23, 22, 21, 20. Bleibt A gedrückt, wiederholt sich
  der **Takt alle 12 Bilder**; ohne Taste läuft die normale Kette weiter.
  Jeder neue Druck setzt ihn auf Anfang. Phase 35 hat den Takt Bild für Bild
  bestätigt (y 408 → 422 in 90 Bildern) und ergänzt: der Takt startet **nur**
  mit einem Druck in der Luft, nicht durch Halten nach dem Bodensprung.
- Erneut drücken im Aufstieg (Bild 12) oder im Sinken (Bild 50) verhält sich
  gleich. Waagerecht läuft Mario beim Schweben weiter; das Original ist in der
  Luft 1,0 px/Bild schnell (am Boden 1,125).
- Landung bei Index 0 ohne Nachwirkung, ein neuer A-Druck springt sofort.

**Bildvergleich Nachbau gegen Original** (`temp/karotten-power/nach_hase.js`):

| Szene | Bilder | Abweichung y |
| --- | --- | --- |
| A halten (Hase) | 0–62 | 0 px |
| A nach 3 Bildern los | 143 | ±1 px |
| A los, dann erneut A | 160 | 0 px |
| Landen und neuer Sprung | 180 | 0 px |
| ohne Karotte, A 3 Bilder | 143 | ±1 px (vorher 29 px zu hoch) |

Ab Bild 63 weicht „A halten“ ab, weil das Original bei gehaltener Taste von
selbst neu abspringt (siehe Offen).

**Umsetzung in `kern.js`:** `mario.flatter` ist der 8-Bilder-Zähler des
Schwebens (Phase 35), kein Takt bei gehaltener Taste; `vy` kommt aus
`vTab[vIdx]`. Der Absprung setzt Index 75, damit die Zählkette im
Absprungbild bei 74 landet; `fallAktiv = true` beim Absprung, damit Index 0
nach einem Sprung keinen neuen Fall beginnt; beim Landen wird `flatter`
zurückgesetzt. Fällt Mario über eine Kante, beginnt der Fall wie bisher bei 24.

**Darstellung:** die Ohren (`zeichneOhren` in `spiel.js`) liegen über dem
normalen Bild und werden bei `power === 2` in jeder Haltung gezeichnet;
Haltung und Spiegelung hängen an `boden`/`lauf`/`blick` (`marioReihen`), eine rückwärts
laufende oder fehlende Animation gibt es nicht. Eigene ROM-Grafik für die
Hasenform ist weiterhin nicht zugeordnet (Palette plus Ohren).

**Selbst-Absprung (Phase 35b, umgesetzt):** hält man A über die Landung hinaus,
springt das Original im nächsten Bild von selbst wieder ab (Landung Bild 62,
Absprung 63, Index 74; danach im selben Takt 125/126). Das gilt **nur mit
Karotte** – ohne Karotte bleibt A nach der Landung wirkungslos (bis Bild 140
gemessen). Der Nachbau springt dafür auch ohne neue Flanke ab, solange A
gehalten wird.

**Offen (gemessen, nicht umgesetzt):** Mario läuft im Original in der Luft
1,0 px/Bild statt 1,125 (alle Formen, Phase 33c).

## Phase 35: senkrechte Bewegung aus dem Original (Version 1.19.3)

PyBoy, ROM Rev-B, Zustand L01, y aus `$FFC0`, Index `$A201`, Höhe ab Standbild
y 468. Skripte `temp/phase35/vert2.py` … `vert7.py`, Nachbauvergleich
`temp/phase35/vergleich.js`, ROM-Tabelle `$18B2` = `physik.v`.

**Messwerte (Bild für Bild):**

- **Absprung:** Index 48 wird gesetzt, im Absprungbild steht schon 47 →
  `v[47] = −3` px. Aufstieg 47…24 aus der ROM-Tabelle, **Gipfel nach 23
  Bildern** bei y 419 = **49 px**; Abstieg 23…0, dann `v[0] = 3` px/Bild bis zur
  Landung, **55 Bilder** Luft.
- **Rennsprung und Karottensprung:** Index 75 → 74, Tabelle 74…49, dann direkt
  24; **Gipfel nach 25 Bildern, 69 px**.
- **A loslassen im Aufstieg:** Index auf 32 gekappt (`v[32] = −2`) – 17 px nach
  3 Bildern, 11 px nach 1 Bild.
- **A in der Luft erneut drücken (ohne Karotte):** kein Effekt, die Kurve ist
  Bild für Bild identisch mit dem Einzelsprung.
- **Fall über eine Kante:** Index beginnt bei 24 (`v = 0`, dann 1 px), steigt
  auf 3 px/Bild und bleibt dort – **Deckel `v[0] = 3`**, keine weitere
  Beschleunigung. Am Boden steht `$A201` = 24.
- **Gegnerkontakt:** unverändert nach Phase 40 (`$2DC9`: Stampfer nur beim
  Fallen mit Füßen ≤ 8 px unter der Oberkante, danach `vIdx = 33`, `vy = −2`).

**Karotte:** Sprung 69 px. **Schweben beginnt mit einem A-Druck in der Luft:**
der Druck setzt `$A201 = 24` (dazu `$A470 = 6`, `$A471 = 6`) und hält ihn
**8 Bilder** – y steht still –, auch wenn die Taste vorher losgelassen wird
(Druck bei 30, los bei 34: Halt bis 37). Danach zählt der Index 23, 22, 21, 20
(1, 0, 0, 1 px). **Bleibt A gedrückt, wiederholt sich der Takt alle 12 Bilder**
(8× 24 + 23…20): gemessen y 408 → 422 in 90 Bildern = 14 px (0,16 px/Bild);
ohne Taste läuft die normale Kette ab 19 weiter. Jeder neue Druck setzt den
Takt auf Anfang (Drucke 40/44/48 halten bis 55, ab 56 Index 23). Ein Druck im
Aufstieg bricht den Sprung sofort ab (y bleibt stehen). **A ab dem Bodensprung
gehalten schwebt nicht** (f26 … f62 normaler Fall) – ohne Luft-Druck startet
kein Takt.

**Selbst-Absprung (Karotte):** bleibt A über die Landung hinaus gedrückt,
springt Mario im **nächsten Bild von selbst** wieder ab – Landung f62,
Absprung f63 mit Index 74, im selben Takt weiter f125/f126. Ohne Karotte
passiert das nicht (Landung f55, A danach bis f140 ohne Wirkung).

**Nachbau gegen Original** (gleiche Tastenfolgen): normaler Sprung, A nach 3
und nach 1 Bild los, erneuter Druck bei 12, Karottensprung mit und ohne
Halten, Schwebe-Kette 40/44/48, Druck im Aufstieg bei 8, Rennsprung, Karotte
mit gehaltenem A über die Landung (f62/f63, f125/f126) und der 12-Bilder-Takt
bei gehaltenem A – Höhen und Indizes **Bild für Bild gleich** (49 px / 69 px,
Gipfel bei Bild 23 / 25; Takt: 8× 24, dann 23…20, y 408 → 422 in 90 Bildern).

**Nicht modelliert (gemessen):** Das Original läuft beim Aufsetzen 2 px unter
den Boden (468 → 470 → 469 → 468) und steht dadurch 2–3 Bilder später; der
Nachbau setzt sofort auf die Bodenreihe. Am Boden führt das Original `$A201`
= 24 statt 0 – gleiche Wirkung (`v[24] = 0`).

**Umsetzung:** `mario.flatter` ist der 12-Phasen-Takt des Schwebens
(0…7 = Index 24, 8…11 = 23…20, 12 = aus); der Sprung gilt für die Karotte auch
bei gehaltener Taste (`sprungWille`), alles andere bleibt wie vorher.

## Phase 34: Dither-Phase und Renn-Anlauf geklärt (Version 1.19.1)

**Der „rDIV" ist keiner.** `$FF97` ist kein Hardware-Register: der echte DIV
(`$FF04`) läuft gemessen 247 → 9 → 27 → 46 … (rund 18 je Bild), `$FF97`
dagegen +1 je Bild und bei 255 auf 0 über. Im ROM:

- Erhöhung `F0 97 3C E0 97` (`ldh a,[$FF97]; inc a; ldh [$FF97],a`) an
  `$0305` und `$2731` – einmal je Hauptzyklus, **vor** der Spiellogik.
- Rücksetzung `AF EA CF A2 EA 97 FF` (`xor a; ld [$A2CF],a; ld [$FF97],a`)
  an `$140B4` und `$140E8`, in der Level-/Raum-Initialisierung.
- 21 Lesestellen (`F0 97`, Masken `E6 03`, `CB 47`, `E6 01`); die Bewegung
  liest `$A200 + ($FF97 & 7)`.

**Phase:** +1 je Bild, also alle acht Lagen in acht Bildern; sie hängt nur
am Bildzähler und bleibt über Boden/Luft und Richtungswechsel gleich.
Geprüft an Gehen, Rennen, Ausrollen, Sprung und Karotte: dx =
`Tabelle[$A200 + (Phase & 7)]` in jedem Bild (`div1.py`, `luft9.py`,
`hase_phase.py`).

**Levelstart (gemessen, nicht nur vermutet):** Der Zähler wird beim
Levelwechsel **nicht** zurückgesetzt – der Reset-Code bei `$140B4/$140E8`
läuft dort nicht. Overworld → Level mit Start (`hook5.py`): `$FF97` steht
während des ganzen Ladevorgangs still (21 Bilder) und läuft danach weiter
(… 40, 40, …, 41, 42, …). Fünf Läufe mit unterschiedlichem Vorspiel
(`hook6.py`) starten das Level mit 40, 47, 80, 170, 84, also den Phasen
2, 1, 2, 4, 6 – die Phase ist **geerbt**, nicht fest. Ein Ausführungs-Hook
auf die Reset-Stellen `$40B8`/`$40EE` (Bank 5) feuerte in keinem Szenario:
1500 Bilder ab Kaltstart, L01-Spiel, Tod/Respawn (x springt auf 34, Zähler
90 → 91), Overworld→Level (5×), Tür-/Röhrenversuche.

**Folge:** Es gibt keinen meßbaren Offset zwischen Reset und erstem
spielbaren Bild, weil der Reset im Spiel nicht stattfindet. Der Nachbau
setzt `frame` im Levelstart auf 0 (erstes Bild Phase 1) – das ist eine
bewusste, reproduzierbare Vereinfachung, keine Nachbildung des Originals;
die absolute Phase ist dort vom Vorspiel abhängig und damit ohnehin nicht
reproduzierbar.

**Renn-Anlauf:** Index Bild für Bild gleich (128 +4 → 239 in 28 Bildern,
ROM `div1.py` B: 132, 136, …), danach 1,5. Die 3 px sind die Phase des
Testlaufs: erstes Rennbild Phase 0 → **165 px** (wie das Original), Phase 7
→ **162 px**; `run_phase.js`: Settle 7/15/23/31/39 → je 165, Settle 30 →
162. Über alle acht Startphasen streut der 120-Bilder-Weg 162…165 px
(`phase_sim.js`). Keine Anlaufkorrektur nötig.

**Karotte:** `$A216 = 2` (plus `$A470/$A217/$A26C` wie Phase 36) lässt
Tabelle und Phase unverändert: `$A287` bleibt 0, `$A214` 255 (kein `$1B02`),
`$A200` rampt 128 → 184 wie ohne Karotte, dx = Tabelle[Index+Phase] in jedem
Bild, A halten/loslassen ändert nur den senkrechten Ablauf. Nachbau mit
passender Phase: 1,0,0,0,1,1,1,1 (gleich dem ROM), mit und ohne Karotte
gleich.

**Nicht modelliert:** Der Hauptzyklus läuft in einzelnen Bildern zweimal
(L05 f164: +2; Levelende: +2/0 im Wechsel), die Phase kann also um 1
verrutschen; der Nachbau zählt streng +1. Ob ein Raumwechsel innerhalb
eines Levels zurücksetzt, ist offen (zwei Reset-Stellen im ROM, im Test kein
Raumwechsel erreichbar).

**Änderung:** nur Doku – die `rDIV`-Bezeichnung war falsch. Code, Version
und Cache-Buster unverändert; Regression Phase 36 und die 3952-Bilder-Spur
bleiben gleich.

## Phase 33c: Renn-Sprung aus kurzem Anlauf (Version 1.19.1)

Frage: Was macht `$A200`, wenn beim Renn-Sprung noch unter 239 steht – bleibt
der Wert stehen, oder wird er anders gekappt? Gemessen mit PyBoy (ROM Rev-B,
L01), Anlauf rechts+B, dann A; Index und `$FFC2/3` je Bild.

**Der Absprung-Index entscheidet den Modus**, nicht B. Ab |Index − 0x80| = 72
(also ab 200 rechts, ab 56 links) gilt der Renn-Deckel, darunter der
Geh-Deckel der Luft:

| Index beim Absprung | rechts | links |
| --- | --- | --- |
| 144, 160, 176 | +8 bis 184, dann stehen | −8 bis 72 |
| 188 | **184** (sofort) | – |
| 192 | **184** (sofort) | – |
| 196 | **184** (sofort) | – |
| 200 | 208, 216, 224, 232, 240, **243** | – |
| 208 … 236 | +8 bis 240, dann **243**, bleibt | – |
| 239 (voller Anlauf) | **243** und bleibt | 76 → 72 |
| 55, 47, 39, 31, 23, 15 | – | 47, 39, 31, 23, 15, **8** |

Also weder „Wert behalten" noch „auf 239 kappen": unter 200 fällt der Index
auf den Geh-Deckel der Luft (184, links 72), ab 200 läuft er mit +8 auf den
Renn-Deckel 243 (links 8) und bleibt dort. B im Sprung loslassen ändert
nichts (200 → trotzdem 243, 192 → trotzdem 184).

**Feinheiten, Bild für Bild:** rechts läuft der Index in 8er-Schritten und
wird erst *über* dem Deckel gekappt (180 → 188 → 184, 187 → 184); links
springt er aus dem Nahbereich sofort auf den Deckel (87, 83, 79 → 72),
sonst −8 (95 → 87, 91 → 83). Der Renn-Deckel rechts wird exakt erreicht
(232 → 240 → 243). Das **Absprungbild rechnet schon mit dem Luft-Index**
(200 → 208 im ersten Bild), die Bodenrampe dieses Bildes fällt weg. Eine
Richtungsumkehr in der Luft läuft mit −8 weiter und hält nicht am Geh-Deckel
(aus 243 → 235, 227 … 96 nach 20 Bildern), der Modus gilt für den ganzen
Sprung.

**Nachbau vorher:** oberhalb 184 fror der Index ein (192 blieb 192, 208 blieb
208), ein kurzer Renn-Sprung lief damit mit rund 1,2–1,33 px/Bild statt
1,0 bzw. 1,5; 188–196 fielen nie auf 184 zurück.

**Umsetzung:** `mario.airModus` (1 Gehen, 2 Rennen) wird im Absprung aus
`mario.hVor` gesetzt (Index **vor** der Bodenrampe, damit 196 nicht durch
die +4 zu 200 wird), die Rampe des Absprungbildes wird verworfen; danach
ein Bild `luftIndex()` (rechts `min(h+8, 0xF3)` im Rennen, `h >= 0xB8 ? 0xB8
: h+8` im Gehen; links `max(h−8, 0x08)` bzw. `h − 0x48 < 16 ? 0x48 : h−8`).
Am Boden, an der Wand, im Wasser und in `K.setze` wird `airModus` gelöscht;
die Bodenrampen aus 33b sind unverändert.

**Geprüft:** `nach_luft11.js` trifft alle Übergänge der Tabellen oben
Bild für Bild (rechts 168/172/176/180/184/187, 188/192/196, 200/208/236/239,
links 96/92/88/84/80/76 und 56/24/12; Abweichung nur ±1 im Absprung-Index,
weil der Nachbau beim Umdrehen ein Bild anders startet). Regression Phase 36
unverändert (L1 x 196, Hase minY 399, L19 Wasser 452→392→452, L5 Bild-Y 81),
Laufweite unverändert (Gehen +126, Rennen +162 px in 120 Bildern), Spur der
Phase 32 neu (`nachher7.txt`, md5 `c6488216…`): nur das Sprung-Szenario
„05 Fall" verschiebt sich (259 → 253), alles andere gleich.

**Offen:** Die Links-Regel im Nahbereich (sofort auf 72) ist gemessen, aber
nicht aus dem Code erklärt; für Werte zwischen 16 und 23 links im Rennen
fehlt eine Messung.

**Aufgeräumt (Durchsicht der neuen Index-Logik):** Die vier toten Tempofelder
`physik.gehen/gehenLinks/gehenLuft/rennen` sind aus `daten.js` entfernt – kein
Leser mehr im laufenden Code (nur alte Stände in `sicherung/`), die Werte
stehen in Tabelle und README. Ebenso ist `mario.hVor` weg: der Absprung-Index
ist eine lokale Größe (`hVor`, vor der Bodenrampe gelesen), der tote
`hVor === undefined`-Zweig entfällt. **`mario.sub` bleibt** – der
Wasser-Zweig rechnet mit 0,6/0,4 und damit gebrochen, dort wird der
Unterpixel-Rest gebraucht; an Land ist `vx` ganzzahlig und `sub` nach jedem
Bild wieder 0, der Reset beim Verlassen des Wassers verhindert den einen
Versatz von 1 px. Weitere Sonderfälle waren nicht überflüssig: die
`gegen`-Klammer am Boden (139 → 128 → 124), der Richtungs-Guard im Absprung
und der Modus-Reset an Wand/Levelrand bilden gemessene Fälle ab. Nachweis:
die 3952-Bilder-Spur der Phase 32 ist nach dem Aufräumen byte-gleich
(md5 `c6488216…`), Regression Phase 36 und Laufweite unverändert.

## Phase 33b: Index $A200 und Dither $1A02 (Version 1.19.0)

Die offenen Punkte aus Phase 33 sind jetzt gemessen und eingebaut.

**Tabelle `$1A02`:** komplett gedumpt (256 Werte, nur −2, −1, 0, 1, 2).
Fenster um `$A200` = 0x80 (Stillstand): 7×00 + 00; 0xBB (Gehen rechts):
1,1,1,1,1,2,1,1 = 1,125; 0xEF (Rennen): 1,2,1,2 = 1,5; 0x4C (Gehen
links): 7×FF + 00 = −0,875; 0xB8 (Luft rechts): 8×01 = 1,0; 0x48 (Luft
links): 8×FF = −1. Der Schritt ist also `tabelle[$A200 + ($FF97 & 7)]`
(Bildzähler, siehe Phase 34), Genauigkeit 1 px; `$A202`/`$A219` werden nur mitgeschrieben, `$A201` ist
der senkrechte Index.

**Rampen von `$A200`** (L01, `$FFC2/3` je Bild):

| Lage | Original |
| --- | --- |
| Anlauf rechts (Boden) | +4 je Bild bis 187 (0xBB); mit B bis 239 (0xEF) |
| Anlauf links (Boden) | −4 je Bild bis 76 (0x4C); mit B bis 12 (0x0C) |
| Loslassen am Boden | −4 je Bild bis 128 (0x80); Bremsweg 4 px in 14 Bildern |
| Richtungswechsel am Boden | −12 je Bild (175→163→151→139→**128**→124) |
| Richtung in der Luft | +8 je Bild bis 184 (0xB8) bzw. −8 bis 72 (0x48) |
| Richtungswechsel in der Luft | −8 je Bild (176→…→72, hält 72) |
| ohne Eingabe in der Luft | Index bleibt stehen (kein Auslauf) |
| Geh-Sprung | 187 → 184 (auf den Luftdeckel gekappt) |
| Renn-Sprung | 239 → 243, dann konstant (Schwung bleibt) |

**Kante (L05):** im Sturz steht `$A200` = 184, dx +1, `$A201` zählt 24→0 –
dieselbe Routine wie im Sprung, keine Sonderbehandlung.

**Nachbau vorher:** `bremse_nach.js` maß 13 px Bremsweg in 29 Bildern (dx
`2,1,1,0,1,1,1,1,0,1,1,0,1,0,0,1,0,0,0,0,1,0,…`) statt 4 px in 14 Bildern –
Ursache waren die linearen Rampen (0,05 aus dem Gehen) und die
Bremsen-Plateaus.

**Umsetzung:** `daten.js` hat die 256 Werte als `physik.tempoTabelle`
(aus `tabelle_1A02.json`). `kern.js` führt `mario.hIdx` (Start 0x80) statt
der Tempo-Ziele: Richtung gehalten → 4 je Bild auf die Grenze zu (Boden
0xBB/0x4C, Rennen 0xEF/0x0C, Luft 0xB8/0x48), gegen die Fahrt 12 (Boden)
bzw. 8 (Luft), ohne Eingabe am Boden −4 auf 0x80 und in der Luft gar nicht.
Waagerecht gilt dann `vx = tempoTabelle[hIdx + (frame & 7)]`; die
Absprung-Kappung und der Luftdeckel sind in Phase 33c nachgemessen und dort
ersetzt. Wand, Levelrand und `K.setze` setzen den Index
auf 0x80. Der Wasser-Zweig (0,6/0,4) ist unverändert; die alten Ziele
`physik.gehen/gehenLinks/gehenLuft/rennen` und `mario.bremse` nutzt der Code
nicht mehr.

**Geprüft:** Strecke gegen das Original (L01, 45 Leerbilder + 120 Bilder
Eingabe): Gehen rechts +126 px im ROM, +126 px im Nachbau; Rennen +165 px
gegen +162 px (Anlaufphase); links beide bis zum Levelrand. Das
Ausroll-Muster des ROM (1,1,0,1,0,0,0,0,0,0,0,1,0,0,0, 4 px) ist genau
„Phase 2" der Tabelle, das Luftmuster 0,0,1,0,1,1,1 genau „Phase 4"; über
alle acht Phasen liegt der Bremsweg zwischen 4 und 8 px, der Nachbau trifft
8 (Phase 1). Die Phase kommt aus dem Bildzähler `$FF97` (Phase 34), nicht
aus dem Hardware-DIV. Regression Phase 36 unverändert (L1 Hase minY 399, L19 Wasser
452→392→452, L5 Bild-Y 81); 3952-Bilder-Spur der Phase 32 neu aufgenommen
(md5 `aee399dd…`, vorher `bae45f30…`): gleiche Strecken, nur um die
Rampe/Dither verschoben (z. B. „01 walk rechts" 363 → 361, „05 Fall"
253 → 259).

**Offen (in Phase 34 geklärt):** Dither-Phase und Renn-Anlauf – `$FF97` ist
der Bildzähler, der Anlauf stimmt Bild für Bild; die 3 px waren die Phase
des Testlaufs.

## Phase 33: waagerechtes Tempo in der Luft (Version 1.18.0)

Die RAM-Untersuchung der Phase 33 galt der Luftsteuerung – dem offenen Punkt
hinter der Karotten-Power: der Nachbau lief in der Luft mit dem Bodenwert
1,125 px/Bild, das Original mit 1,0. Gemessen mit PyBoy (ROM Rev-B, L01,
Zustand `L01.state`) über `$FFC2/3`, Bild für Bild.

| Lage | Original | Nachbau vorher | jetzt |
| --- | --- | --- | --- |
| Gehen, dann springen (rechts) | 1,1,1,1 … = **1,0 px/Bild** | 1,1,1,2 = 1,125 | **1,0** |
| Renn-Sprung (B + rechts) | 2,1,2,1 = **1,5** | 1,5 | **1,5** |
| Richtung in der Luft loslassen | kein Auslauf, 40 Bilder weiter +1 | rampte mit 0,05 ab | **kein Auslauf** |
| Aus dem Stand in der Luft rechts | 0,0,+1,0,+1,1,1 (rund 4 Bilder bis 1,0) | sofort 1,125 | **0,25 px/Bild² bis 1,0** |
| Karotte (Hase) waagerecht | +1 jedes Bild, auch im Schweben | 1,125 (12 % zu schnell) | **1,0** |

**ROM-Routine:** Bank 0 ab `$181F`. Sie sichert x nach `$A227/$A228`, bildet
den Index aus `$A200` + (`$FF97` & 7, Bildzähler), nimmt den Schritt aus `$A202`
(Unterpixel) und `$A219` und addiert ihn auf x; die Tabelle `$1A02` liefert
dafür 0/1/2 als Dither (Sonderfall `$1B02`, wenn `$A24F`/`$A26D`/`$A287`
Bit 1 gesetzt ist). `$A200` läuft am Boden +4 je Bild bis 187 (0xBB), in der
Luft −1 je Bild und nach dem Loslassen am Boden −4 je Bild – daher die
unterschiedlichen Rampen. Das Original springt schon mit dem Lufttempo ab
(erster Luftschritt +1, nicht 1,125).

**Umsetzung (damals):** `daten.js` hat `physik.gehenLuft = 1.0`; `kern.js`
führt den Luftfall in derselben Waagerecht-Verzweigung wie den Boden (`luft =
!boden && fallAktiv`) und verstellt dort nur zwei Werte: Anlauf 0,25 statt
0,078 px/Bild², und ist `vx` schneller als das Ziel, wird es gekappt statt mit
0,05 abgebaut; ohne Richtung wird nicht gebremst (kein Auslauf), `bremse`
bleibt 0. Der Luftfall greift nur bei `boden == false` **und** `fallAktiv`;
`fallAktiv` wird auch in `neustart()` zurückgesetzt (vorher konnte der
Luftzustand in den nächsten Level lecken). **Diese linearen Rampen sind in
Phase 33b durch Index + Tabelle ersetzt.**

**Geprüft (damals):** dx-Muster der vier Luftfälle und der Karotte gleich den
ROM-Werten; Regressionstest Phase 36 unverändert.

**Offen (in Phase 33b erledigt):** Dither aus `$1A02`, Rampen von `$A200`
(+4/−12/−8) und der Sturz über eine Kante (`L05`: dieselbe Routine).

## Phase 32: Sprung, senkrechte Kamera, Bremsen, Levelrand und Art 86 (Version 1.17.0)

Die Messungen aus Phase 15, 29 und 30 lagen vor, waren aber nicht umgesetzt.
Jetzt sind sie im Spiel; alle Werte sind Bild-für-Bild gegen das Original
(PyBoy, ROM Rev-B, L01/L08) geprüft.

| Punkt | Original | Nachbau vorher | jetzt |
| --- | --- | --- | --- |
| Renn-Sprung (B halten) | 69 px, Landung Bild 182, camY 439 | 46 px | **69 px, f182, camY 439** |
| Geh-Sprung | 49 px, Landung 173 | 46 px | **49 px, f173** |
| Kurzhüpfer (A nach 3 Bildern los) | 20 px, Landung 151 | 20 px | **20 px, f151** |
| Bild-Y im Sprung | 38 (camY 448 → 439) | 46 (camY starr) | **38** |
| Marios Standposition nach dem Anhalten | x 267, cam 300 | 267 / 300 | **268 / 301** |
| Bremsen aus dem Rennen | 10 Bilder 1,5, 8 Bilder 1,0, dann Stillstand | gleichmäßige Rampe 0,05 | **Plateaus 10 / 8** |
| Linker Levelrand | Wand bei x 0 | Mario lief bis −117 und starb | **x 0, kein Tod** |
| Art 86 | patrouillierender Hüpfer | Sinus 0,4 px | **Phasenkette wie Original** |

**Sprung:** Der Absprungindex kommt aus der Messung, nicht aus einer neuen
Formel – Rennen (B) und Hasenform setzen Index 74 (69 px), Gehen Index 48
(49 px, Zählkette ergibt genau 49). Der alte Wert `0x2F` = 47 gab 46 px und
kommt im Original nicht vor.

**Senkrechte Kamera:** Im Sprung hebt die Kamera Mario bis Bild-Y 38 an
(höchstens 3 px je Bild, Header-Höhe −9), beim Sinken kehrt sie mit 3 px/Bild
zur Header-Höhe zurück (gemessen 442, 445, 448). Am Boden und im Wasser bleibt
der alte Nachzug.

**Bremsen:** Aus dem Rennen hält das Original 10 Bilder 1,5, dann 8 Bilder 1,0
und steht (Muster `1,2,1,2,1,2,1,2,1,2,1,1,1,1,1,1,1,1,0`). Aus dem Gehen ist
das nicht gemessen, dort bleibt die lineare 0,05-Rampe.

**Levelrand:** Bei x 0 ist im Original eine Wand (§5.5 der Phase 29); der
Nachbau klemmt jetzt dort, statt über den Rand zu laufen und zu sterben.

**Art 86** (ROM `$59A6`, L08, 900 Bilder gemessen): Phase 5 = 64 Bilder 1 px
aufwärts (496 → 432), 6 = 6 Bilder 1,5 px zurück (→ 441), 7 = 16 Bilder
0,5 px nachfedern (→ 449), dann seitlich je 32 Bilder 24 px (0,75/Bild) und
0,25 px/Bild absinken in der Reihenfolge 1 links, 3 rechts, 2 rechts, 4 links.
Ist der Ausgangsboden wieder erreicht, beginnt Phase 5 neu. Gemessen:
x 285…333, Zyklus 276 Bilder, Drift 3 px je Zyklus – der Nachbau trifft die
Kette Bild für Bild (x 285 → 309 → 333 → 309 → 285 → 306, y 432…496).
Art 22 bleibt zusätzlich stehen (Phase 15: 1400 Bilder ohne Regung).

## Phase 31: Gegneraktivierung und Objektpositionen (Version 1.15.0)

Die Aktivierungsroutine der Objekte steckt in Bank 2: `$4C31` trägt ein Objekt
in die Liste `$AA80` ein, `$42D5` entfernt es, `$4CE9` gibt den Eintrag beim
Linkslauf wieder frei, und `$4025`/`$4049` rechnen die Fenster `ld e,$70` (112)
und `ld e,$A0` (160) auf `$FFCA/CB` (Kamera-X). Am ROM mit der Objekttabelle
`$AD00` nachgemessen (Bild-X = `obj − cam + 80`):

| Level | Art | erstes Bild | obj − Mario | obj − Kamera | Bild-X |
|---|---|---|---|---|---|
| L01 | 9 | f501 | +145 | +112 | 192 |
| L02 | 20 | f197 | +144 | +111 | 191 |
| L04 | 65 | f141 | +144 | +111 | 191 |
| L07 | 17 | f165 | +145 | +112 | 192 |
| L07 | 79 | f123 | +145 | +112 | 192 |
| L07 | 83 | f194 | +145 | +112 | 192 |
| L12 | 77 | f120 | +145 | +112 | 192 |
| L21 | 34 | f77 | +145 | +112 | 192 |

- **Erzeugen** bei `x ≤ cam + 112` (Bild-X 192, 32 px rechts der Bildkante) – für
  alle geprüften Arten gleich, ohne Artenausnahme.
- **Entfernen** bei `|x − cam| > 160` und `|y − camY| > 160` (Bild-X 240 bzw. −80):
  gemessen L02 Art 20 letztes Bild f252 bei Bild-X 242, L12 Art 77 f228 ebenso.
- **Wiederkehr** setzt das Objekt auf seine Levelposition zurück (L12 Art 77:
  weg bei 304, wieder bei 328 = Datenwert, Mario 183) – keine Positionserhaltung.
- **Läufer laufen erst los, wenn ihr Sprite im Bild ist** (L12 f120 → f138,
  L21 f77 → f101, L01 f501 → f525); Art 34 läuft 0,25 px/Bild (L21: 264 → 245
  in 95 Bildern), nicht 0,5.

`kern.js`: `OBJEKT_SPAWN_VOR = 112`, `OBJEKT_ENTFERN = 160`; `OBJEKT_WECK` und
`OBJEKT_SPAWN`-Sonderfälle sind entfallen. Gegenprobe mit identischen Eingaben
(8 Level): Erstsichtung jetzt Bild-X 187–191 statt 248, Entfernen Bild-X 242,
Wiederkehr bei Bild-X 191.

**Objektpositionen (Fortsetzung Phase 31):** Die Erzeugungsroutine `$4C31`
kopiert die **6 Byte des Level-Rekords** unverändert in den Slot (`$4CA8`
Schleife): `+0/+1` X, `+2` Flags, `+3/+4` Y, `+5` Art, danach Rekordzeiger und
Zustand 1. Positionen kommen also aus den Leveldaten, nicht aus der Kamera.
L01 Art 9 steht im Original ab f205 (Rennen) auf **472/496** und läuft nach 15
Bildern Stillstand mit 0,25 px/Bild – der Nachbau trifft dieselben Werte, läuft
nur 4 Bilder früher los. L02 Art 20 hält im Original **Y = 424,0** über 103
Bilder und wird als Hintergrundkachel gezeichnet (kein OAM-Sprite); das
Wippen im Nachbau war erfunden und ist für Art 20 entfernt (`kern.js`), Art
15/21 sind noch nicht gemessen. Art 1 in L01 bleibt ungeprüft (Fenster erst ab
Kamera 472, Mario bleibt bei 442 stehen).

**Noch offen (gemessen, nicht korrigiert):** Der Kontakt mit Art 9/34/77 tötet
im Nachbau weiterhin, im Original wird Mario nur gestoppt und angehoben (L01
442/36 px, L12 288/36 px, L21 225/11 px); nach der Aktivierung stirbt er L01 bei
435 (Original 442), L12 bei 271 (288), L21 bei 220 (225). L05: das Original
hält Mario auf den Kacheln `0x65/0x66` bei y 740, hebt ihn 36 px auf 704 und
lässt ihn erst danach fallen; der Nachbau kennt `fest = id < 0x48` und fällt bis
781 durch.

## Phase 29: Lauftempo und waagerechte Kamera (Version 1.13.0)

Am ROM Bild für Bild gemessen (PyBoy, Rev-B; Mario-X `$FFC2/3`, Kamera-X
`$FFCA/CB`, Ist-Bild-X = `x - (cam - 80)`):

- **Gehen rechts 9 px je 8 Bilder** (Muster `1,1,1,1,1,1,1,2` = 1,125 px/Bild),
  **links 7 px je 8 Bilder** (`1,1,1,1,1,1,1,0` = 0,875) – der Linkslauf ist im
  Original langsamer. **Rennen** 3 px je 2 Bilder (`1,2` = 1,5) in beiden
  Richtungen. `daten.js`: `gehen`, `gehenLinks`, `rennen`.
- **Anlauf** 0,078 px/Bild² (Originalmessreihe bis 1 px genau), **Gegensteuern**
  0,16 px/Bild² mit Sprung auf volle Zielgeschwindigkeit (erster Schritt −1 im
  8. Bild), **Loslassen** 0,05 px/Bild².
- Marios `x` bleibt ganzzahlig; der Rest wird als Unterpixel nachgeschoben
  (Feld `sub` in `kern.js`). Wand, Steigung und Stoss setzen ihn zurück, der
  Kameraschritt zählt nur die tatsächliche Verschiebung.
- **Kamera:** kein Zentrieren mehr. Sie hält Mario im Band – Bild-X 47 beim
  Rechtslauf, 96 beim Linkslauf –, ruht, bis er aus dem 33 px breiten Toten
  Bereich läuft (rechts ab Bild-X 80, links ab 63), und zieht dann je
  Bewegungsbild 1 px zusätzlich nach, bis er wieder im Band steht. Steht Mario,
  ruht sie. Hintergrund, Gegner und Levelobjekte rechnen unverändert über
  `cam.x` (BG-Ursprung `camX − 80`), Marios Weltposition bleibt unverändert.

Abgleich mit identischen Eingaben (Original/Nachbau, Stichproben alle
30 Bilder): L01 300 rechts und L02 300 rechts – Mario-X exakt, Kamera höchstens
2 px (nur während des Nachziehens, danach exakt, Bild-X 47); L01 200 rechts +
200 links – höchstens 2 px; L01 rennen 300 – bis Bild 240 exakt.

**Nicht angefasst:** Sprungphysik, senkrechte Kamera, Gegnerkollisionen,
Levelstartdaten, Weltkarte. Offen und nicht durch Phase 29 verursacht: L12/L21
sterben im Nachbau vor dem Ziel (Gegner/Hindernis), das L01-Rennen endet an
einer Wand bei x 417 statt 442, der L01-Linkslauf ab Start läuft über den
Levelrand (Original: Wand bei x 0), dazu das bekannte L05-Plattformproblem.

## Phase 28: Originaltaktung der Kartenfigur (Version 1.12.0)

Am ROM Bild für Bild gemessen (PyBoy, Rev-B, Knoten 19/22):

- **Laufbilder wechseln alle 4 Bilder**, unabhängig von Knoten, Kettenlänge
  und Richtungswechsel. Rechts/links laufen im Kreis `0-1-2`, oben läuft
  `0-1-2-1`, unten `0-1-0-2` (hin und zurück).
- **Im Stand atmet die Figur mit 8 Bildern je Pose** (`0-1-0-2`) und zeigt
  dabei **immer die Vorderseite** – die Blickrichtung wird beim Anhalten
  nicht festgehalten.
- Animiert werden nur die unteren beiden OAM-Einträge; die oberen beiden
  (Kopf) bleiben in allen Posen gleich.
- Die Blickrichtung folgt weiter jedem Kettenbyte, ein Richtungswechsel
  mitten im Marsch greift sofort.

`spiel.js` setzt das in `wkZeichne` um; Bewegung, Kamera, Anker und die
Kettensteuerung sind unverändert.

**Nicht gefunden:** die OAM-Schreibroutine. Ausgeschlossen sind ein
OAM-Schattenpuffer in `$C000–$DFFF`, ein DMA-Stub in `$FF80` und direkte
Adressbefehle auf `$FE00`; die Kacheln stehen auch nicht als Tabelle im ROM.
Der Schreibpfad läuft über einen berechneten Zeiger (nicht belegt).

## Phase 27: die echte Kartenfigur (Version 1.11.0)

Marios Weltkartenfigur kommt aus dem **Original-VRAM**, nicht aus einer
gezeichneten Nachbildung (`tiles/karte/mario-figur.png`, 4 Spalten × 3 Bilder
je 16×16).

- **OAM ist die Figur:** vier Einträge 0–3, je 8×8, zusammen 16×16. Achtung:
  die Felder sind `$FE00` = **y**, `$FE01` = **x**, `$FE02` = **Kachel**,
  `$FE03` = **attr** (in Phase 26 vertauscht gelesen – daher die falsche
  Suche im Hintergrund). Bildschirmposition = Anker − 8/− 16, Kacheln aus
  `$8000`, Index 0 = durchsichtig, OBJ-Palette `OBP0 = $D1`.
- **Kacheln je Richtung** (vier 8×8, Reihenfolge links-oben, rechts-oben,
  links-unten, rechts-unten; `x` = X-Flip):

  | Richtung | Bild 0 | Bild 1 | Bild 2 |
  |---|---|---|---|
  | rechts | 1x 0x 7x 6x | 1x 0x 9x 8x | 1x 0x 5x 4x |
  | links | 0 1 6 7 | 0 1 8 9 | 0 1 4 5 |
  | oben (Rücken) | 13 13x 14 15x | 13 13x 14 14x | 13 13x 15 14x |
  | unten (vorn) | 10 10x 11 11x | 10 10x 11 12x | 10 10x 12 11x |

- **Im Nachbau:** `spiel.js` lädt die Tafel beim Kartenstart (`wkFigur`),
  zeichnet 16×16 an der Ankerposition (ohne Hüpfen), Spalte nach Blickrichtung
  (`rechts/links/oben/unten`), Zeile 0 im Stand, 1/2 beim Laufen. Fehlt die
  Tafel, greift der alte Weg über `mario.png`. Bewegung, Taktung, Kamera und
  Anker sind unverändert.
- **Nicht** verwendet: die BG-Tilemap (dort stehen an Marios Position
  Geländekacheln wie `4A/65/90`) und die Kacheln 76–91 (Gelände).

## Phase 25: Sichtprüfung, Blickrichtung, Kartenwechsel (Version 1.10.1)

- **Mario blickt in die Laufrichtung.** Im ROM zeigt die Kartenpose nach
  rechts, nach links **gespiegelt**, nach oben von hinten und nach unten von
  vorn (OAM und Bildschirmfoto aus dem Original verglichen). Der Nachbau
  spiegelt jetzt beim Linkslaufen (Blick aus der waagerechten Komponente des
  Kettenbytes, bei rein senkrechten Bytes bleibt die letzte Richtung).
  **Noch offen:** Rücken- und Vorderansicht – die Bilddatei des Nachbaus hat
  nur die Seitenpose.
- **Sichtprüfung im Browser (Verschieben je Bild, Canvas 160×144):** 19 → 22
  läuft in 40 Bildern, Kamera 149 → 169, Anker 75/76; 19 → 1 in 88 Bildern;
  28 → 8 in 44; 36 → 32 in 32 Bildern mit Kamera 0/0 und Anker 45/65 → 76/34
  (Zone: Anker wandert); `A0` bei Knoten 8 hält genau 8 Bilder an (x 320 und
  Kamera 245 stehen); am Zielknoten geht es ohne Sprung weiter (letztes
  Marschbild x 243/Kamera 168 → Knoten 22 mit x 244/Kamera 169).
- **Kartenwechsel:** 7 der 116 Ketten enden auf einem Knoten einer anderen
  Karte (30↑15, 55←106, 57↑106, 100→19, 105↓7, 106↓50, 108→53) – sie laufen
  als **normale Kette**, der Record des Zielknotens setzt Karte, Kamera und
  Anker. Im Nachbau geprüft: 30↑→15 (16 Bilder), 105↓→7 (32), 108→→53 (76),
  55←→106 (76), jeweils richtige Karte und Kamera. Der Übergang **40↓→28**
  steht in keiner Kette und bleibt ein eigener, gemessener Sonderfall
  (40 Bilder herauslaufen).

## Weltkarte aus ROM-Daten (Phase 17, Dezember 2026)

Die Weltkarte läuft über die Originaldaten statt über aus dem Kartenbild
abgelesene Punkte: Knoten-Records `$5EE6` (8 Byte × 130), Richtungsmaske
`$6591` (über `$650E`/`$4364`) und Leveltabelle `$4218` (in `karte.js` als
`cx/cy/ax/ay/dir/flag/lvl` je Knoten).

- **Record:** `+0…+3` = **Kamerastand** der Karte (X-high, X-low, Y-high, Y-low),
  `+4/+5` = **Marios Bildanker** (OAM-X/Y). Im Original nachgemessen:
  Knoten 28 → Kamera `$0135/$003A`, das sind `$FFB9/$FFB7 = 53/58`; Knoten 40
  → Anker 83/89 = genau die OAM-Position.
- **Position:** Kartenposition = begrenzter Kamerastand + Anker. Die Kamera
  wird auf die Kartengröße geklemmt: in den 160×144-Zonen steht sie damit
  fest (Knoten 40: Record 309/58 → 0/0), im 512×512-Hub folgt sie dem Knoten.
- **Bewegung:** 1 Pixel je Bild wie im Original (`$A697` zählt den Restweg),
  Kamera folgt dem Anker – kein weiches Nachziehen mehr. Original gemessen:
  Knoten 28 → links → Knoten 8, `SCX` 53 → 9.
- **Richtungen:** Kante aus der ROM-Pfadtabelle (`0x61602`) hat Vorrang. Für
  Knoten ohne Eintrag (Knoten 0 fehlt dort) gilt der nächste Knoten in der
  gedrückten Richtung, höchstens 160 px weit und höchstens 2 px quer.
  `$6591 = $40` sperrt alles außer „unten“ (an Knoten 40 gemessen).
- **Level:** `$4218` deckt sich mit der alten Tabelle (Knoten 40 → L07). Der
  Einstieg in L07 startet bei x 53 / y 212 – derselbe Wert wie im Original.
- **Kartenwechsel (Phase 18):** an Knoten 40 führt „unten“ nach Knoten 28
  (Karte 1 → 0). Im Original zweimal gemessen; im Nachbau als gemessene Daten
  in `karte.js` (`uebergaenge`), Mario läuft dabei 40 px aus der Karte und
  steht danach auf Knoten 28 mit Kamera 309/58.
- **Zonen geprüft (Phase 18):** Stichprobe über alle neun Karten – im Hub
  (512×512) stimmen Kamera und Anker mit den Records überein (Knoten 0:
  129/322 + 75/76; Knoten 8: 265/58 + 75/76), in den Zonen wird die Kamera
  wie im Original auf 0 geklemmt (Records dort 281/314, 137/82 … = Hub-Werte)
  und der Anker stimmt (Knoten 50: 18/118, Knoten 80: 60/112, Knoten 90:
  81/137).
- **Offen:** Bitlage der übrigen `$6591`-Bits, die Freischaltbedingungen der
  Türen (`$A848`-Flags über `$4364`; die Ziele Knoten 54/55/57/108/20 stehen
  fest, der Setzer der Flags nicht) und die Pfadketten hinter `0x61602`
  (Richtungsfolgen 1/2/4/8, Zuordnung zu Knoten unklar).

## Steuerung

- Tastatur: ←/→ laufen, ↑/Leertaste springen, ↓ ducken, P Pause, Esc zurück
- Touch: Pad links (Richtungen), A/B rechts
- Kopfzeile: Trainer, Pause, Vollbild; „Zurück zur Spieleübersicht“ über `zurueck.js`

## Katalog

Eintrag in `spiele/spieldaten.js` (`Super Mario Land 2`, Kategorie `arcade`, Merkmale
`solo highscore`) – Connector und Spielhalle lesen daraus. `spiele/pruefe-spieldaten.py`
prüft die Konsistenz.
