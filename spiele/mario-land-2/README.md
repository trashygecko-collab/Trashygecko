# Super Mario Land 2 – 6 Golden Coins (Nachbau)

Einzelspieler-Nachbau mit 32 Leveln und sieben geheimen Ausgängen, gebaut nach der
ROM-Rekonstruktion (Phasen 7–11). Läuft komplett lokal, ohne Server, ohne Netz.

Stand: **Version 1.24.1** (Phase 58, Bosslevel ohne belegten Abschluss; Phase 62: Doku-Nachtrag, keine Codeaenderung).

## Steuerungs- und Spezialbewegungs-Audit (Phase 43, 1.19.9)

Grundlage: ROM Rev-B, Disassembly `home.asm`/`main.asm`/`ram.asm` und
PyBoy-Messungen (L01, L19, L20). Der Stand vor den Änderungen liegt in
`C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\mario-land-2-2026-12-06-vor-steuerungs-audit\`.

| Mechanik | Im ROM gefunden | Im Nachbau eingebaut | Korrekt getestet | Status |
| --- | --- | --- | --- | --- |
| Steuerkreuz links/rechts | Ja: `$181F`, `$1A02`, `$A200`, `$FF97` | Ja: `kern.js` `hIdx`/`tempoTabelle` | Ja: `regress.js`, `spur.js` | Vollständig |
| Steuerkreuz unten: Ducken | Ja: OAM y 114/122 → 122/130, Kacheln 65/64/81/80 → 47/46/63/62; x 42/50 bleibt | Ja: `mario.duck`, eigener 16×16-Frame 4, 8 px tiefer, Laufen gesperrt | Ja: Node L01 x 34 bleibt, `duck=true`; Bildvergleich 0 px | Vollständig (Duckframe aus den ROM-Kacheln) |
| Steuerkreuz unten: Röhren betreten | Ja: `$10EF`, `$1114`, `$1139`, `$1163`, `$A221` | Ja: `a221`/`rohrScroll` | Ja: Phase 8/10/11, Regression | Vollständig |
| A: Sprung mit variabler Höhe | Ja: `$A201`, Tabelle `$18B2`, `$160A` | Ja: `vIdx`, `sprungLos` | Ja: Phase 35, `regress.js` | Vollständig |
| B: Sprinten | Ja: `$A200`, Renn-Grenze `$EF/$0C`, 1,5 px/Bild | Ja: `tasten.run`, `hIdx` | Ja: Phase 33b/33c, `spur.js` | Vollständig |
| B: Aufnehmen/Tragen/Werfen | Ja: Verhalten in PyBoy belegt; Bank 2/22 enthält die Objekt-Engine (`$AD08`, `$5B697`/`$5B6A9`), keine isolierte Trage-Routine | Ja: `zuPanzer`, `mario.traegt`, `panzer`/`getragen`/`fliegt` | Ja: Emulator L01 (Stampfen, B, Loslassen), Node-Nachbau | Vollständig (Verhalten belegt, Routine nicht isoliert) |
| Start: Pause | Ja: Start-Taste (`hKeysPressed` Bit 3), Pause-Routine nicht isoliert | Ja: `Enter`/`P` pausiert und setzt fort | Nein: Tastaturweg nicht im Browser geprüft | Teilweise |
| Select: Easy-Modus/Level verlassen | Ja: `sEasyMode=$A2E4`; `$3037D` schaltet mit `hKeysPressed` Bit 2 (Select) um | Nein | Nein | Nur entdeckt |
| Feuerblume | Ja: `$A216=3`, B, höchstens 2 Bälle, 4 px/Bild, 1 px Fall | Ja: `feuer`-Objekte | Ja: Phase 33/36 (Anzahl, Flug, HUD) | Teilweise (Wand-/Gegnerreaktion nicht gemessen) |
| Möhre/Hasi-Mario | Ja: `$A216=2`, `$A470=6`, `$A471=6`, 12-Bilder-Takt | Ja: `flatter`, `vIdx`, Selbst-Absprung | Ja: Phase 35/40, Bildvergleich 0 px | Vollständig |
| Unterwasser | Ja: `sMoonPhysics=8` (L19/L29), `$0FF2/$1029`, `$A2B2=50`, `$A201` +2 bis `$4A` | Ja: `imWasser`, `stroke`, `vWater` | Ja: L19 452 → 392 → 452; A hält 1 px/Bild | Teilweise (A-Aufstieg exakt; Horizontalbewegung nicht separat gemessen) |
| Space Zone | Ja: `LevelPropertiesSpace` L20 = 1, `$0FF2/$106F`, `$A201` +4 bis `$48`, `MarioSpeedTableVWater` | Ja: `space`, A hält +4, `vTab=vWater` | Ja: A tippen y 211/210/209/209/209; A halten y 201 nach 10, 151 nach 60 | Teilweise (A-Aufstieg exakt; Horizontalbewegung nicht separat gemessen) |
| Großer Mario: Bohrersprung | Ja: `$126F` Down in der Luft (Super/Feuer, nicht Mond/Wasser), `$1327`, `$1993`, `$A268`, V 48/75 | Ja: `mario.spin`, Drehzeichnung, `bohrerStoss` mit Tabelle 0x00→0x60, 0x01/0x02→0x07, 0x03→0x7F | Ja: L01, alle vier IDs plus Kontrolle 0x04 | Vollständig |

**Nicht umgesetzt, weil kein ROM-Beleg:** nur noch der Easy-Modus. Für ihn
ist nur der Schalter belegt (`$3037D`), nicht die vollständige Wirkung auf
Level und Tore. B-Aufnehmen/Tragen/Werfen ist seit Phase 49 eingebaut (siehe
unten).

**Messwerte Phase 43:** Space L20 (`$A287=1`) A tippen: y 211, 210, 209, 209,
209; A halten: y 201 nach 10, 151 nach 60 Bildern, `$A201` 71. Wasser L19
(`$A287=8`) A halten: 1 px/Bild, `$A201` steigt bis 73, Regression 452 → 392 →
452. Ducken L01: y bleibt 468, x bleibt 34, OAM y 114 → 122 (x 42/50 bleibt). Down-Spin
L01: `$A268` wird 255, sobald Down in der Luft liegt; mit A bleibt V 75.

## Phase 47: Bohrersprung-Blocktabelle (1.22.3)

**ROM-Befund (Rev-B, `$1327`/`$1993`, Details in
`arbeit/temp/phase47/BERICHT.md`):** `$1993` liest die Kachel über dem Kopf
und kehrt ab `0x04` zurück, bevor `$A220` gesetzt wird. Nur diese vier IDs
reagieren auf den Spin:

| ID | Spin-Ziel | Reaktion |
| --- | --- | --- |
| `0x00` | `0x60` | Block verschwindet, kein Item |
| `0x01` | `0x07` | Block verbraucht, Münze +1 |
| `0x02` | `0x07` | Block verbraucht, kein Item |
| `0x03` | `0x7F` | Block geöffnet/verbraucht, kein Item |
| `0x04`–`0x7D`, `0x7F` | beim Spin unverändert | kein Durchbruch |
| `0x7E` | nur als Kopfkachel `0x07` | unter den Füßen unverändert |

`0x7E` gehört **nicht** zur Vierer-Bohrertabelle. Es reagiert als Kopfkachel,
normal **und** mit Spin, jeweils `7E→07`; als Kachel unter den Füßen bleibt es
in beiden Fällen `7E`. Nach einem Treffer der Vierer-Tabelle setzt `$1327`
`sMarioInAir=0xFF`, `sVVelocityIndex=48` und mit gehaltenem A `75`.

**Getrennte 0x7E-Messung (PyBoy, L01, Rev-B):**

| Lage | Modus | Kachel | y-Bereich | `$A220` |
| --- | --- | --- | --- | --- |
| Kopf | ruhe | `7E→07` | 415…420 | `FF` |
| Kopf | spin | `7E→07` | 414…468 | `FF` |
| Fuß | ruhe | `7E→7E` | 345…373 | `--` |
| Fuß | spin | `7E→7E` | 345…373 | `FF` |

**Einbau in `kern.js`:** Der Spin zweigt vor dem normalen Kopfstoß in
`bohrerStoss` ab. Die vier Zielkacheln werden **sofort** gesetzt (kein
`0x18`-Bild), `0x00`/`0x03` erzeugen kein Item, `0x01` gibt eine Münze.
`0x7E` wird vorher abgefangen und läuft über `kopfStoss` (`0x07`); unter den
Füßen bleibt es unverändert. Der Kopfzweig gilt beim Spin nur im Aufwärtsflug
(`mario.vy < 0`), damit eine tiefer liegende Kachel nicht als Kopfkachel
zählt. `kopfStoss` bleibt für den normalen Sprung unverändert; alle übrigen
IDs bekommen keinen Treffer und stoppen nur die Aufwärtsbewegung.

**Nachbau-Messung L01 (Node, Zelle 83/30, Start y 532, A+Unten):**
`00→60` y 414…529, `01→07` Münze +1, `02→07`, `03→7F` y 414…529,
`04→04` unverändert; Treffer jeweils Bild 22 mit **V 75**. Ohne A zum
Trefferzeitpunkt setzt derselbe Stoß **V 48** (eigene Probe mit 0x00,
Treffer Bild 12).
Normaler Kopfstoß weiter: `00→60` und `03→7F` mit Item, `7E→07`.
0x7E im Nachbau: Kopf normal und Spin `7E→07`; Fuß normal und Spin
`7E→7E` (jeweils 80 Bilder Fall, y 598).

**Prüfung Phase 47:** `node --check kern.js` 0; `regress.js` unverändert
(`Level 1-32: ok`, L1 x196/y468, Hase minY 399, L19 452→392→452, L5
bildY 81, Art17 x665/y448). `spur.js` 3952 Bilder, md5
`a807b294a7a16f04e6c98f88d3fc9995`; diff gegen den alten Stand nur
`05 Fall`.

## Phase 49: B-Aufnehmen, Tragen und Werfen (1.21.0)

**ROM-Befund:** In Bank 2 und Bank 22 steckt die Objekt-Engine (Slots ab
`$AD08`, Spawn/Kollision `$5B697`/`$5B6A9`), aber keine separat benannte
Aufnahme- oder Wurf-Routine. Die Tastenabfrage läuft über `hKeysCurrent`
(Bit 0 = B); ein eigener Trage-Zweig ließ sich im Disassembly nicht isolieren.
Die Lücke ist damit nur im Verhalten geschlossen, nicht auf Routineebene.

**Emulatorbeleg (PyBoy, L01, Rev-B):** Koopa stampfen erzeugt einen ruhenden
Panzer; **B halten und den Panzer berühren** legt ihn auf Marios Kopf;
**B loslassen** wirft ihn nach vorn, im kleinen Bogen, nach rund 20 Bildern
landet er wieder. Bilder in `temp/phase43/`: `leftjump50_x3.png` (Panzer am
Boden), `pick60_x3.png` (Panzer auf dem Kopf), `throw00_x3.png`,
`throw05_x3.png`, `throw10_x3.png`, `throw20_x3.png` (Wurf und Landung).
L01-Ausgang: Mario x 34/y 468, Kamera 80/448; Panzer am zweiten Koopa bei
x 584.

**Einbau in `kern.js`:**

- Art 1 wird beim Stampfen zu Art 2 mit `panzer=true` (`zuPanzer`); der
  Anker bleibt auf dem Koopa-y, die Zeichnung liegt wegen der Kacheln bei
  -16 statt -23 nur 8 px tiefer (Phase 51). Der bisherige Seitenkontakt-
  Panzer (`verwandle(o,2)`, `besiegt=true`) bleibt unverändert und ist
  **nicht** tragebar.
- Nur gehaltenes B (`tasten.run`) und Kollision nehmen auf; der Panzer folgt
  auf `mario.x+7`/`mario.y-1`, also 7 px über Marios Oberkante und horizontal
  zentriert (Phase 51).
- B loslassen setzt `fliegt`, `vx=±2`, `vy=-2`; Schwerkraft 0,2, Stopp an
  Wand und Boden, ruhender Panzer fällt 2 px/Bild bis zum Grund.
- Solange Mario trägt, ist der Feuerball gesperrt; `neustart`/`setze` lösen
den Tragezustand. `K.state()` liefert `traegt` und die Objektflags.

**Nachbau-Messung (Node, L01, nach Phase 51):** Stampfen bei x 570 → Panzer
x 580,75/y 448, `panzer=true`; B + Kollision → `traegt=true`, Panzer
x 606,75/y 467 bei Mario x 591/y 468; Loslassen → 74 px in 37 Bildern
(rund 2 px/Bild), Landung bei y 480. Kein Fehler, kein Hängenbleiben.

**Prüfung Phase 49:** `node --check kern.js` 0; `regress.js` unverändert
(`Level 1-32: ok`, L1 x 196/y 468, Hase minY 399, L19 452 → 392 → 452,
L5 bildY 81, Art17 x 665/y 448); `spur.js` 3952 Bilder md5
`9d09ec9187ed53bb07a7f568384e8418` – unverändert, weil der Prüflauf keinen
Panzer aufnimmt. `spiel.js` zeichnet Art 2 bereits; geändert ist nur die
Versionsnummer 1.21.0. Cache-Buster `kern.js?v=72`, `spiel.js?v=89`.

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

  **Korrigiert (7.12.2026, Messung):** Der Weg „Bildschirmwechsel →
  Zellskript `$A900` → Tabelle `$411E`" ist **nicht** der beobachtete Auslöser.
  Die fünf Aufrufstellen der Zellroutine `$0F0E` feuerten in 64 Läufen
  **0×**, und `$A20E`/`$A28E` blieben in 25.200 Bildern über 31 Zustände
  (auch auf `L25_gate`) auf 00. Der echte
  Arealwechsel ist dagegen gemessen (L26, Bilder 680/980/1280): Er liest den
  neuen Index als Byte +2 aus den **Leveldaten in Bank 24** (Zeiger
  `$A692/$A693`, B15 `$4820`/`$4823`) nach `$A840`. Die L25-Zellskripte
  (IDs 3, 4, 8, 9, 19, 27) bleiben gelesene Bytes, ihr Auslösen ist **nicht**
  belegt – Skript 19 (`66 20 30 C0 C8 40 06 FF`, Tileset 6, Position X-High 6)
  ist damit kein gemessener Bossraum-Einstieg. Der Bossauslöser für L06/L25
  bleibt offen. (Alt: „Der Auslöser Bildschirmwechsel → Zellskript ist jetzt
  dekodiert" – eine Byte-Lesung ohne Messung.)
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

## Phase 41b: Trefferbox exakt aus dem ROM (1.19.5)

Die Trefferbox stand bisher als Sprite-Ausdehnung im Nachbau. Im Original
steht sie je Animationsframe in `$4737` (Level < 10; `$4935` ab Level 10),
Index `$FFDB` × 2, danach 4 Byte nach `$FFE3…$FFE6` = Slot+19…+22 (`$81CF`,
gelesen von `home $3007`). Live im Original (L01) gelesen, je Bild:

| Art | Slot +19…+22 | Box |
|---|---|---|
| 9 | `F3 FD FA 06` | X −13…−3, Y −6…+6 (10 × 12 px) |
| 1 | `F3 FD FA 06` | gleich (Frames `$FFDB` 4/5/6) |

`kern.js` setzt diese Werte als `ROM_BOX` für Art 1 und 9 (y + 16, weil der
Nachbau 16 px tiefer zeichnet); alle anderen Arten behalten die Sprite-Box.

**Proben im ROM (Bank 2, gelesen):** `$3B40` → `$4358` (Boden: Punkt = Objekt-X/Y,
fest wenn Block < `$48`, nur bei `Y & $0C = 0` – Y 448 erfüllt das). Kantenprobe
links `$3C1C` → `$44EA`: Punkte **(X−7, Y−11)** und **(X−7, Y−5)**, fest wenn
Block < `$38`; schlägt einer fehl, löscht `res 1,[$AF2F]` das Bit und der
Handler setzt Phase 2 (rechts). Art 1 hat **keine** Wandprobe, nur diese
Kantenprobe. (Die frühere Angabe (X−11, Y−7)/(X−5, Y−7) war vertauscht:
`$4583` subtrahiert von `$FFD3/$FFD4` = Y, `$459D` von `$FFD0/$FFD1` = X.)

**Geklärt in Phase 41c:** Der Wendepunkt kommt von der Bodenprobe, nicht von
der Buschreihe; siehe unten.

## Phase 41c: Wendepunkt von Art 1 aus der Original-Kachel (1.19.6)

**Blockebene.** `$1F32` rechnet `$B000 + (Y>>4)*$100 + (X>>4)`; die Helfer
`$4583` (Y−B) und `$459D` (X−B) übergeben Level-Pixel. Eine Kopie von
`$B000…$DFFF` (48 × 256 = 12.288 Byte) aus L01 ist **byte-identisch** mit dem
Nachbau-Raster in `daten.js` (12288/12288 gleich) – es ist dieselbe Karte.

**Proben an Art 1 (Original, Hook am `RET` von `$1F32`):**

| Routine | Punkt | Block | Ergebnis |
|---|---|---|---|
| Boden `$4358` | (576, 448) | `$CC24` = `$00` | fest (< `$48`) |
| Boden `$4358` | (575, 448) | `$CC23` = `$60` | Luft → Umkehr |
| Kante links `$44EA` | (569, 437) und (569, 443) | `$CB23` = `$60` | nicht fest (< `$38`) |

Die Bodenprobe läuft bei `Y & $0C = 0` (Y 448 erfüllt das); die Kantenprobe
liest in der Buschreihe `$60` und löst hier nichts aus. Die Drehung kommt
also von der fehlenden Bodenkachel bei X 575.

**Ursache im Nachbau.** `blockId` rechnet `(X−8)>>4` und `(Y−16)>>4` (Marios
Zeichenanker). Für die ROM-Objektkoordinaten ist das ein Versatz von 8 px in
X: der Nachbau sah `$60` erst ab X 584 statt 576 und drehte deshalb bei
564/604. Neu: `blockIdRom(X,Y) = raster[(Y>>4)*256 + (X>>4)]` und
`objektBodenRom(o)` prüft `floor(o.x), floor(o.y)` gegen `fest` (< `$48`).
Art 1 benutzt nur diese Bodenprobe; die Nachbau-Wandprobe entfällt, weil das
Original für Art 1 keine Wandprobe aufruft und sie im Bodenraster `$00` traf
(vorzeitiger Dreh bei 586).

**Ergebnis (`ver4.js`, 1600 Bilder):** SPAWN f414 x 584; **DREH f463 bei Slot
575** (x 575,75); danach rechts bis Slot 597, WEG f588. Regression Phase 36
unverändert (`Level 1-32: ok`, L1 x 196/y 468, Hase minY 399, L19
452→392→452, L5 bildY 81, Art 17 x 665/y 448). Bildspur Phase 32: 3952
Bilder, Marios Spalten 1–8 unverändert; nur die Art-1-Zeilen unterscheiden
sich (vorher lief er bei 575 nach links weiter, jetzt dreht er dort).

## Phase 42: Gegnerverwandlungen und Blickrichtung (1.19.7)

**Messgrundlage:** PyBoy L01, `temp/phase41/messen42.py` → `messen42.txt`
(196 Zeilen, Slots `$AD00`, 60 Leerbilder, dann rechts, Sprung alle 26
Bilder). Die Zustandsbytes und Bildfolgen sind bildgenau protokolliert.

**Art 9 → 10 (Stampfer).** Original f394: Slot+5 `09 → 0A`, +11 `00 → 03`,
+12…+15 und +16…+23 werden genullt, +19…+22 = `00 00 00 00`; ab f395
+14 = `10`, +15 = `01`, +16 = `20`. X/Y bleiben **450/496**, keine Bewegung.
+16 zählt alle zwei Bilder herunter (`20,20,1F,1F,…,01`); f459 ist der Slot
inaktiv. Das sind 65 sichtbare Bilder (f394–f458). Sprite 3 ist die flache
2-Teil-Metasprit `B6/B6` (ROM `$C0B1`-Eintrag 3 → `$C224`, Teile y −8).

**Art 1 → 2 (Seitenkontakt).** Original f550: Art 1 x600/y448, Mario
594/454 (vIdx `2B`); f551: Art 2, Mario 595/454, kein Schaden. +5 = 2,
+11 = 7, +15 = 2; +19…+22 bleiben `F3 FD FA 06`. Der Bogen läuft 88 Bilder
(f551–f638): X −0,5 px/Bild (600 → 557), Y 448 → 424 (Hochpunkt f579–f587)
→ 485. Danach ist der Slot weg. Sprite 7 ist die 4-Teil-Metasprit
`C0/C0/C1/C1` (Eintrag 7 → `$426C`).

**Blickrichtung Art 9.** Die Bewegungsphasen stehen in Bank 22:
`$4101` Phase 0 (Spawn, nicht gezeichnet), `$411A` Phase 1 und `$4158`
Phase 4 laufen links (`$3D32`), `$4142`/`$4185` Phase 3/5 rechts (`$3D22`).
Beim Richtungswechsel wird `$FFDD` Bit 5 gespiegelt (`XOR $20` am Ende von
Phase 3). Die ROM-Teile selbst zeigen ungespiegelt nach links; der Nachbau
spiegelt in `zeichneObjekt` bereits bei `richtung > 0`. Keine Änderung nötig.
Phase 0 ist nur die unsichtbare Spawn-Phase und kein sichtbares „Ansehen“.

**Einbau in `kern.js`:** `verwandle(o, art)` setzt Art/Sprite/Box und den
Zustand; Art 10 läuft 65 Bilder ohne Proben, Art 2 folgt den gemessenen
Relativtabellen `ART2_X`/`ART2_Y` (88 Werte). `ROM_BOX` ergänzt Art 2
(gleiche Box wie Art 1) und Art 10 (Box 0). Der Stampfer prüft jetzt – wie
`$2DC9-$2E71` – zusätzlich die Nähe über der Boxoberkante (bis 12 px),
sonst lief Mario in L01 neben Art 9 vorbei. `anim.js` ergänzt für Level 1
Art 2 (Frame 7) und Art 10 (Frame 3) samt Teilen aus `$C0B1`.

**Prüfung:** `node --check` grün; `regress.js` unverändert (`Level 1-32: ok`,
L1 x196/y468, Hase minY 399, L19 452→392→452, L5 bildY 81, Art17 x665/y448);
`ver4.js` dreht Art 1 weiterhin bei **Slot 575** (x 575,75); `spur.js`
3952 Bilder md5 `35126015929b0795bbf1c0339a7917f6` – identisch mit 1.19.6,
Marios Spalten unverändert. `pruefe42c.js`: Art 10 f412–f476 (65 sichtbare
Bilder, x 446,5/y 496), Art 2 f552–f639 (88 sichtbare Bilder, y 424→485,
weg ab f640). Die Kontaktframes
liegen wegen der anderen Startphase einige Bilder früher als im Original
(Art 9 f411 statt f394, Art 1 f547 statt f551); die relativen Zustands- und
Bogenfolgen stimmen.

## Phase 48: Duckpose aus den ROM-Kacheln (1.20.2)

**ROM-Befund (PyBoy, L01, Super-Mario):** Im Stand liegen sechs 8x8-Sprites
auf x 42/50 und y 114/122/130, Kacheln 65/64/81/80/97/96. Beim Ducken bleiben
x 42/50 und die Spielfigur stehen; es bleiben vier Sprites auf y 122/130 mit
den Kacheln **47/46/63/62**. Das ist eine eigene 16x16-Figur, keine gekürzte
Standpose. Der Frame wurde aus den vier VRAM-Kacheln mit derselben
Palette/Kachelspiegelung wie `mario.png` gebaut und gegen das Emulatorbild
geprüft: 140 undurchsichtige Pixel, **0 Abweichungen**.

**Einbau:** `mario.png` ist jetzt 80x24 (fünf Frames); Frame 4 enthält den
Duckframe. `marioPose()` liefert beim Ducken 4, `zeichneMario()` zeichnet ihn
16 px hoch und 8 px tiefer. Die Füße bleiben damit auf dem Boden.

**Prüfung Phase 48:** `node --check spiel.js`/`kern.js` 0; `regress.js`
unverändert; `spur.js` unverändert, weil nur die Darstellung betroffen ist.

## Phase 50: L05 ist Kontakttod, keine Rankenfahrt (1.22.1)

**ROM-Befund (Rev-B, `home.asm`, korrigiert Phase 46):** Die y-Folge
740 → 704 → 740 ist **keine Plattformfahrt**, sondern die Kontakt-
Todesanimation. Auslöser ist **Objekt 0x5D** (Status `+18=0x4D`, Bit 6 =
Kontaktschaden): Sein Treffer setzt `$A2A9=0x4D`, die Routine `$2E8E`
daraus `$A224=0x0F`. Steht Mario dabei unten im Bild
(`sMarioScreenY >= 0x80`), setzt `$1C6D` `$A224=0x80`, `$319F` daraus
`0xFF` und `$A201=0x5F`. `$315C` liest dann `MarioSpeedTableDead`
(`$31EF`): 24 Bilder Stillstand, 36 px hoch, 36 px zurück. Das ist exakt
die gemessene Folge f164–f260.

**Kein pauschaler Träger:** `$1EFA` prüft nur `cp $48`; die 239 Kacheln
0x61/0x62 in L05 sind Deko. Kachelproben 0x18/0x58–0x66 ändern die Folge
nicht. Der Sprung auf y 514 ist ein Versatz um 253 px nach dem Tod, kein
Aufsetzen auf eine Plattform. Nur die gemessene Landestelle trägt: bei
x 233/y 532 prüft `bodenTest` x+12=245 (Spalte 14) und x+20=253 (Spalte 15)
in Zeile 35; dort steht genau **eine 0x62 auf (15,35)**. Die übrigen 238
Wolkenzellen bleiben begehbar.

**Einbau in `kern.js`:** `fest` bleibt `id < 0x48`. `festAt` lässt für L05
zusätzlich nur die Zelle **(15,35)** als Boden zu; alle anderen 0x61/0x62
nicht. Die Zustände `l05Fahrt`/`l05T`/`l05Fertig`, der Trigger x 229–260/
y ≥ 735 und die hartkodierte y-Folge sind entfernt. **Phase 52 ersetzt den
früheren Grubentod:** Der aktive 0x5D-Effekt löst bei x 233/y 740 den
Kontakt-Tod aus; `stirb()` bei y > 780 greift dort nicht mehr. Keine
anderen Level sind betroffen.

**Prüfung Phase 50:** `node --check kern.js` 0; `regress.js` unverändert
(`Level 1-32: ok`, L1 x196/y468, Hase minY 399, L19 452→392→452, L5
bildY 81, Art17 x665/y448). `spur.js` 3952 Bilder, md5
`a807b294a7a16f04e6c98f88d3fc9995`; diff gegen den alten Stand: nur
`05 Fall` geändert, alle übrigen Szenarien bildgleich. L05 mit Rechts
(**vor Phase 52**): Mario lief bis x 253, fiel auf y 781 und verlor ein
Leben; seit Phase 52 löst 0x5D den Kontakt-Tod bei x 233/y 740 aus.
Landestelle: `K.setze(233,520)` → y 532, `boden true`.
Zellprobe über alle 239 Wolkenzellen (Mario mit beiden Fußproben genau
auf der Zelle, ein Bild): **nur (15,35)=0x62 trägt**, die übrigen 238 nicht.
Beispiele: (17,30)=0x62 → y 452, `boden false`; (45,30)=0x61 → y 452,
`boden false`; (15,35)=0x62 → y 532, `boden true`.

## Phase 51: Panzerlage und Trageversatz aus OAM (1.22.4)

**ROM-Messung (PyBoy, L01, Rev-B):** Koopa (Art 1) und der gestampfte Panzer
(Art 2) belegen denselben Slot: **x 580/y 448**. Die OAM-Oberkante liegt beim
Koopa bei **y 92**, beim Panzer bei **y 100** – der Panzer wird also 8 px
tiefer gezeichnet, weil seine Kacheln bei dy -16 statt -23 beginnen. Der
bisherige `o.y -= 16` in `zuPanzer` war damit falsch (Panzer 9 px zu hoch).

**Getragen (OAM, stabile Bilder):** Der Panzer verschwindet aus `$AD00` und
hängt an Mario: Panzer-OAM **y 95/x 131/139**, Mario-OAM **y 102/x 132/140**
(Mario y 428). Die Panzeroberkante liegt **7 px über** Marios Oberkante, die
linke Kante **1 px links** von Mario. Im Klon zeichnet der Panzer seine
Oberkante auf `p.y`, Mario auf `mario.y+6`; daraus folgen `p.y = mario.y-1`
und mit Kachel-dx -8 `p.x = mario.x+7`.

**Einbau in `kern.js`:** `zuPanzer` setzt kein y mehr; `panzerBoden` prüft
wie `objektBodenRom` den Anker `o.y` (L01-Plattform y 448). Tragen nutzt
`mario.x+7`/`mario.y-1` an allen drei Stellen (Aufnehmen, Folgen, Tragen).
`ROM_BOX` Art 2 bleibt unverändert.

**Browserprüfung (Playwright, headless):** L01 gestartet, Koopa gestampft,
Panzer ruht bei **x 580,75/y 448**; B gehalten → `getragen=true`, Panzer
**x 577,75/y 467** bei Mario **x 570,75/y 468**. Screenshots:
`temp/phase49/browser_boden_frei.png` (Panzer auf der Plattform) und
`temp/phase49/browser_kopf.png` (Panzer zentriert auf Marios Kopf).

**Prüfung Phase 51:** `node --check kern.js` 0; `regress.js` unverändert;
`spur.js` 3952 Bilder, md5 `a807b294a7a16f04e6c98f88d3fc9995`, Diff nur
`05 Fall`. Version 1.22.4, Cache `kern.js?v=77`, `spiel.js?v=94`.

## Phase 52: L05-Kontakt-Tod über 0x5D (1.22.6)

**ROM-Messung (PyBoy, L05, Rev-B, nur rechts):** Der aktive Effekt 0x5D
liegt als Slot **93@233/688** (Statusbyte +18 = **0x4D**, Bit 6). Bei
Mario **x 233/y 740** setzt der Kontakt **`$A2A9=0x4D`, `$A224=0xFF`,
`$A201=0x5F`**; `$FFDB=87` liefert die Box `[243,253,250,6]`. Die y-Folge
ist **740 → 704 → 740** (24 Bilder stehen, 36 hoch, 36 zurück); im ROM
fällt Mario danach weiter (767) und die Todesfolge startet. Der Nachbau
setzt nach den 96 Kontaktbildern die 40 normalen Todesbilder an.

**Einbau in `kern.js`:** `kontaktTod(o)` startet für L05-0x5D den
96-Bilder-Zustand aus `KONTAKT_V` mit `mario.kontakt=96`, `vIdx=95` und
`tot=136` (96 Kontaktbilder + 40 Todesbilder). Der Trigger liegt an der
gemessenen linken Objektkante `o.x-23` und ab y 740; er setzt Mario auf
den Kontaktpunkt **x 233/y 740**. Der bisherige Grubentod bei x 253/y 781
greift dort nicht mehr. Die beiden 0x5D-Dekos in L05 (`224/400`,
`928/240`, Status 0x00) sind seit Phase 53 nicht mehr kollidierbar;
andere Level bleiben unberührt (`daten.level === 5`).

**Neustart (Phase 52):** Beim Tod stand der Effekt aktiv bei x 256; nach
dem Kamera-Reset auf den Levelanfang meldete ihn die Entfernungsprobe als
„verbraucht“ ab, deshalb fehlte er im zweiten Lauf. Phase 53 setzt beim
Neustart alle Levelobjekte auf `x0/y0`, `aktiv=false`, `verbraucht=false`
und `jemals=false` zurück; dynamische Feuerbälle/Items verschwinden.

**Prüfung Phase 52 (Node, L05):** Mit rechts, ohne Sprung zwei Läufe
hintereinander: erster Tod **f173 x 233/y 740** (Leben 3 → 2), nach dem
Neustart zweiter Tod **f481 x 233/y 740** (Leben 2 → 1), dritter
**f789 x 233/y 740**. Dazwischen ohne Tastendruck y **740 → 731 → 722 →
715 → 710 → 707 → 705 → 704 → … → 740**. Kein Abfall bei x 253.
`node --check kern.js` 0; `regress.js` unverändert
(`Level 1-32: ok`, L5 x118/y676); `spur.js` 3952 Bilder, md5
`717abc33b3298d889d2044e66b5075d1`, Diff nur `05 Fall`.

## Phase 53: Deko-0x5D und vollständiger Neustart (1.22.7)

**Deko-0x5D:** Nur die beiden L05-Effekte mit Status 0x00 (`224/400`
und `928/240`) tragen im Klon `deko=true` (`daten.level === 5`,
`kind 93`, `y < 600`). Der Objektlauf überspringt für sie die
Kollisionsprobe; sie bleiben sichtbar, töten aber nicht mehr.
`setze(224,400)` und `setze(928,240)` ergeben ohne Tastendruck `tot=0`,
Leben 3. Der aktive Effekt `256/688` bleibt beim Kontakt `x 233/y 740`
tödlich (`tot=136`, Leben 3 → 2). Die L22-Effekte sind **nicht** Deko
(Phase 54).

**Neustart:** `neustart()` ruft für jedes Levelobjekt `objektZurueck()`
auf. Das stellt `kind0`, `box0`, `x0/y0`, `vx0`, `besiegt`, `verwandelt`,
Panzer-/Tragen-/Fliegen-Zustand, Kontakt- und Anheber-Sperren sowie
Animations-/Bewegungszähler zurück. Dynamische Feuerbälle und aus Blöcken
gelöste Items haben keinen `kind0` und werden beim Neustart entfernt.

**Prüfung Phase 53:** L05 mit rechts, zwei Läufe: Tod **f173 x 233/y 740**
(Leben 3 → 2), nach Neustart **f481 x 233/y 740** (Leben 2 → 1). L01 mit
rechts je 250 Bilder: vor und nach einem Sturz-Neustart dieselben
Objektzustände, Mario jeweils **y 468** (x 305 bzw. 306 durch den
Testeinsprung). Ein Feuerball aus L01 ist nach dem Neustart entfernt, kein
Objekt mit `kind=undefined`. `node --check kern.js`/`spiel.js` 0;
`regress.js` unverändert; `spur.js` 3952 Bilder, md5
`0bb914371df4577d9f2eb9f21087b95f`, Diff nur im L05-Abschnitt `05 Fall`.

## Phase 54: L22-0x5D sind aktiv (1.22.8)

**PyBoy-Messung L22 (Rev-B):** Alle sieben 0x5D-Slots werden im Lauf
aktiv und tragen `+18 = 0x4D` (Dezimal 77):

| L22-Slot | erster 0x4D-Frame | Zustand |
| --- | ---: | ---: |
| 336/496 | 58 | 2 |
| 680/496 | 61 | 2 |
| 808/496 | 58 | 2 |
| 1088/464 | 58 | 2 |
| 1664/656 | 65 | 2 |
| 2568/656 | 57 | 2 |
| 2840/640 | 85 | 2 |

Damit ist die frühere Regel `kind 93 && y < 600 = Deko` für L22 falsch:
Sie hätte die vier aktiven Effekte bei y 464/496 abgeschaltet. `deko` gilt
jetzt nur noch für L05. Im Nachbau berühren `setze(336,496)` und
`setze(680,496)` die L22-Effekte wieder (`tot=31`, Leben 3 → 2); die
L05-Dekos bleiben mit `tot=0` wirkungslos, der aktive L05-Kontakt bleibt
bei `tot=136`.

**Prüfung Phase 54:** `node --check kern.js` 0; `regress.js` unverändert
(`Level 1-32: ok`); `spur.js` 3952 Bilder, md5
`0bb914371df4577d9f2eb9f21087b95f`, unverändert gegenüber Phase 53.

## Phase 55: L22-0x5D-Kontakt-Tod (1.22.9)

**PyBoy-Messung L22:** Bei den sieben aktiven 0x5D-Effekten setzt der
Kontakt jeweils `$A201=0x5F` und `$A224=0xFF`; der Treffer liegt am
Kollisionspunkt der Box:

| L22-Slot | Kontakt Mario | `$A201` | `$A224` |
| --- | --- | ---: | ---: |
| 336/496 | 318/468 | 0x5F | 0xFF |
| 680/496 | 663/468 | 0x5F | 0xFF |
| 808/496 | 790/468 | 0x5F | 0xFF |
| 1088/464 | 1070/436 | 0x5F | 0xFF |
| 1664/656 | 1647/623 | 0x5F | 0xFF |
| 2568/656 | 2550/623 | 0x5F | 0xFF |
| 2840/640 | 2823/610 | 0x5F | 0xFF |

Die y-Folge ist dieselbe wie in L05: **468 → 432 → 468** (24 Bilder
stehen, 36 hoch, 36 zurück), danach der normale Fall. Der Nachbau löst den
Kontakt für L22 über die echte `kollision(o)` aus und startet die Folge an
der aktuellen Mario-Position; L05 behält den festen Kontaktpunkt
233/740. Beide benutzen `kontaktTod()` mit 96 Kontaktbildern und 40
Todesbildern (`tot=136`).

**Prüfung Phase 55:** L22 `setze(318,468)` und fünf weitere aktive
Kontaktpunkte ergeben `tot=136`, Leben 3 → 2; die y-Folge im Nachbau ist
**468 → 468 → 452 → 437 → 432 → … → 468**. L05 bleibt bei zwei Läufen
**f173/f481, x233/y740**. `node --check kern.js` 0; `regress.js`
unverändert; `spur.js` 3952 Bilder, md5
`0bb914371df4577d9f2eb9f21087b95f`, unverändert.

## Phase 56: Herz-Items stehen still (1.23.0)

**Originalmessung (PyBoy, Rev-B):**

| Level | Slot | Art | Level-X/Y | Beobachtung |
| --- | ---: | ---: | --- | --- |
| L18 | 0 | 21 | 248/408 | 160 Bilder x und y unverändert |
| L18 | 1 | 21 | 264/408 | 160 Bilder x und y unverändert |
| L02 | 2 | 15 | 664/240 | 160 Bilder x und y unverändert |

Die Slots wurden nach dem Erscheinen im Bild angehalten und 160 Bilder lang
beobachtet; `+8` blieb 1, `+23` blieb 0. Das Original bewegt beide Herz-Arten
also nicht.

**Fehler im Nachbau:** Die Item-Schleife ließ jedes Item außer Art 20 mit
`sin(...) * 2` wippen. Für Art 15/21 war das eine Erfindung ohne ROM-Beleg und
verschob die Trefferposition um bis zu 2 px.

**Korrektur:** Art 15 und 21 bleiben wie Art 20 auf `y0`.

**Prüfung Phase 56:** Vor der Korrektur schwankte L18 Art 21 zwischen
406,00 und 410,00; danach steht der Slot über 320 Bilder exakt auf 408. L02
Art 15 steht über 36 aktive Bilder exakt auf 240. `node --check kern.js` und
`spiel.js` 0; `regress.js` `Level 1-32: ok`, L1 x196/y468, Hase minY 399,
L19 452→392→452, L5 bildY 81, Art17 x665/y448; `spur.js` 3952 Bilder md5
`0bb914371df4577d9f2eb9f21087b95f` unverändert (die Spur enthält keine
Herz-Szenen). Version 1.23.0, `kern.js?v=83`, `spiel.js?v=100`.

**Version 1.23.1:** Nur der veraltete Kommentar vor der Phase-56-Regel wurde
entfernt; Spielverhalten und Messwerte bleiben unverändert. `kern.js?v=84`,
`spiel.js?v=101`.

## Phase 45: Kontakt mit Art 9/34/77 hebt nur an (1.20.0)

**ROM-Beleg (Rev-B, `home.asm`):** Die Objektschleife `$2D7D` liest über
`$2EDD` das Kunstbyte `+18`. Art 9/34/77 tragen dort `0x4E`/`0x4D`; Bit 6
ist gesetzt. `$2DC6` setzt bei Kontakt Bit 4 in Slot `+23` und springt für
diese Bytes nach `$2E6F` (nicht in den Schadenszweig). `$2E8E` setzt
`$A224=15`/`$A460=20`; ohne Powerup folgt `$319F` → `$31D1` mit
`$A224=255`, `$A222=0` und **`$A201=95`**. Die Bewegung übernimmt
`$315C` mit `MarioSpeedTableDead` (`$31EF`, 96 Werte): 95…72 = 0
(24 Bilder Stillstand), 71…48 = aufwärts, 47…0 = abwärts. Die Summe ist
**36 px hoch und 36 px zurück**; es wird kein Leben abgezogen.

**Originalmessung (PyBoy, rechts+rennen, Bild für Bild):**

| Level | Art | Kontakt | Mario y | Leben |
| --- | --- | --- | --- | --- |
| L01 | 9 | f281, x 442 | 468 → 432 → 468 | 5 → 5 |
| L12 | 77 | f164, x 288 | 452 → 416 → 452 | 5 → 5 |
| L21 | 34 | f136, x 225 | 148 → 112 → 148 | 5 → 5 |

**Einbau in `kern.js`:** Für `kind === 9 || 34 || 77` gibt es eine eigene
Näheprobe (die ROM-Box beginnt 8…12 px unter Marios Füßen) und statt
`schaden()` den Kontaktzweig: `vIdx=95`, `kontakt=96`, waagerecht stehen,
`KONTAKT_V` = `MarioSpeedTableDead`, danach normaler Fall. Das Objekt wird
pro Slot gesperrt (ROM `+23` Bit 4), damit der Kontakt nicht erneut zündet.
Art 9→10 beim Stampfen und Art 1→2 bleiben unberührt.

**Prüfung Phase 45:** `regress.js` unverändert (`Level 1-32: ok`, L1 x196/y468,
Hase minY 399, L19 452→392→452, L5 bildY 81, Art17 x665/y448); `ver4.js`
weiter **Slot 575** (x 575,75); `pruefe42c.js` Art 10 65 und Art 2 88 sichtbare
Bilder; `spur.js` 3952 Bilder, nur die vier Kontaktszenarien geändert
(L01 zweimal): L01 x438/y432, L12 x271/y416, L21 x220/y112, jeweils
**Leben 3** statt 2.

## Phase 44: Levelrunde und Abschluss (1.19.9)

**Neu gefunden und behoben (Phase 42 nachgezogen):** Art 10 und Art 2 wurden
je ein Bild zu früh aus dem Slot genommen. Das Original zeigt Art 10 von
f394–f458 = **65** Bilder und Art 2 von f551–f638 = **88** Bilder. In
`kern.js` wird Art 10 jetzt erst bei `verwandelT >= 65` entfernt, Art 2 erst
bei `verwandelT >= ART2_Y.length` (88); der letzte Tabellenwert bleibt ein
sichtbares Bild. `pruefe42c.js`: Art 10 f412–f476 sichtbar, ab f477 weg;
Art 2 f552–f639 sichtbar, weg f640.

**Levelrunde:** alle **32 Level** in Node geladen, 40 Bilder einschwingen,
dann 1800 Bilder mit echtem Rechtslauf, Rennen und Sprungtakt (keine
Teleports, keine künstlichen Gegnerpositionen). Ergebnis: alle Level
initialisieren, keine Ausnahme, keine NaN-Koordinate, kein aktives Objekt
außerhalb `x −40…Levelbreite+40`/`y −80…900`; Tod, Neustart und Leben greifen
in allen Leveln, Level 28 erreicht das Ziel bei Bild 952. Beobachtete Arten
und Sonderfälle: Art 9→10 und Art 1→2 in L01, Art 17/58/86/12/79, Ketten und
vertikale Gegner in L07/L08/L12/L21, Items in L01/L11/L16/L19/L23/L26.

**Bewusst offen (nicht geraten):**
- Kamera-Nachziehen am Levelstart 1–2 Bilder zu früh (2 px, kosmetisch).
- Lufttempo im normalen Sprung, Auto-Neusprung bei gehaltener A und die
  übrigen ungemessenen Arten bleiben unverändert.

**Prüfläufe Phase 44:** `node --check kern.js`/`spiel.js` 0; `regress.js`
unverändert; `ver4.js` Dreh bei **Slot 575** (x 575,75); `spur.js` 3952
Bilder md5 `47154ff8fb20f55cb39d239ed0db3829` (unverändert gegenüber 1.19.8);
`pruefe42c.js` 65/88 Bilder; Levelrunde 32/32 ohne Ausnahme.

## Phase 41: Gegner-Spawn und -Entfernung nach Originalmessung (1.19.4)

Gemessen am Original (L01, Slots `$AD00`, Objektliste `$AB06`, PyBoy, Mario
laeuft rechts mit Sprungtakt).

**Spawn:** ein Objekt kommt genau dann in den Speicher, wenn seine Level-X
**Kamera + 112** erreicht – Art 9 bei Mario 327 (Kamera 360, x 472), Art 1 bei
Mario 439 (Kamera 472, x 584). Der Nachbau erzeugte bisher bei
`x0 <= Kamera + 112` und ohne Untergrenze; dadurch kehrte jedes Objekt hinter
der Kamera sofort wieder und flackerte am linken Rand.

**Entfernen:** verlaesst ein Objekt das Bild (Kamera +/- 160), setzt das
Original Byte +2 des Listeneintrags auf 2 – es ist **verbraucht** und kommt
auch beim Zuruecklaufen nicht wieder (gemessen: Art 9 `01 D8 02 01 F0 09`,
Art 1 `02 48 02 …`; beide kehrten nicht zurueck). Nur Objekte, die sich selbst
entfernen (Art 17 setzt seinen Eintrag auf 0 zurueck), duerfen erneut
erscheinen – dann erst, wenn das Fenster von vorn wieder erreicht wird
(gemessen: Art 17 kam erst beim Zuruecklaufen wieder).

**Umsetzung:** `verbraucht`/`jemals` je Objekt, Fenster Kamera+88…+112,
`abmelden(o, weg)` setzt `verbraucht` nur beim Bildverlassen. Damit erscheint
Art 17 (x 680/y 440) einmal an seiner Levelposition und laeuft nach dem
Absinken nach rechts (Nachbau: y 440 → 448, x 680 → 719), statt ueber Mario
zu flackern.

**Anker +16 (Hauptursache der schwebenden Gegner):** die Teile der
ROM-Mapping-Tabellen haengen 16 px ueber ihrem Grund (OAM zeichnet 16 px
tiefer). Art 1 (Level-Y 448) hat Teile von y−23 bis y+1, liegt mit Anker also
auf y 441…465 – die Fuesse auf Kachelreihe 28 (y 464…479). Im Nachbau wurde
der Anker nicht addiert: alle Gegner standen 16 px zu hoch („ueber Marios
Kopf"), und Boden-/Wandproben lagen eine Kachel zu hoch, weshalb Art 1 keine
Kante fand und nach links aus dem Bild lief. Jetzt gilt der Anker in
`boxAusTeile` und in `zeichneObjekt` (spiel.js) gleich.

**Art 1 (Schildkroete, x 584):** laeuft im Original 0,25 px/Bild nach links,
dreht bei **x 575** (Bodenreihe 28: Block `$00` bis x 580, ab x 576 `$60` =
Luft; Buschreihe 26 mit `$69`) und laeuft nach rechts zurueck; ueber der Grube
ab x 584 faellt sie und wird entfernt. Im Nachbau dreht sie jetzt an der Kante
und patrouilliert (Messung: x 584 → 604 → zurueck), statt aus dem Bild zu
fliegen. **Restabweichung:** Startrichtung rechts statt links und Wendepunkt
604 statt 575, weil der Nachbau die Trefferbox aus der Sprite-Ausdehnung
ableitet (x −11…+8) statt aus einer festen ROM-Box je Art – offen.

**Pruefungen:** `node --check` gruen; Regression Phase 36 unveraendert (L1 x
196, L1 Hase minY 399, L19 Wasser 452→392→452, L5 bildY 81, Art17 x 696);
Bildspur 3952 Bilder: Marios Bahn identisch, nur ein Objekt (L5 Art 41)
erscheint nicht mehr – md5 `a59f7e3b32e8b05ce2fd4df8f79c83a2`.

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
Leser mehr im laufenden Code (nur alte Stände in `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\`), die Werte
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
Wippen im Nachbau war erfunden und ist für Art 20 entfernt (`kern.js`). Art
15/21 sind in Phase 56 ebenfalls gemessen und stehen im Original still; das
Wippen ist dort seit 1.23.0 entfernt. Art 1 in L01 bleibt ungeprüft (Fenster erst ab
Kamera 472, Mario bleibt bei 442 stehen).

**In Phase 45 erledigt:** Der Kontakt mit Art 9/34/77 wurde nach der ROM-Messung
umgesetzt: Mario wird gestoppt und 36 px angehoben (L01 442, L12 288, L21 225),
ohne Lebensverlust. L05: das Original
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

- Tastatur: ←/→ laufen, ↑/Leertaste springen, ↓ ducken, Enter/P Pause, Esc zurück
- Touch: Pad links (Richtungen), A/B rechts
- Kopfzeile: Trainer, Pause, Vollbild; „Zurück zur Spieleübersicht“ über `zurueck.js`

## Katalog

Eintrag in `spiele/spieldaten.js` (`Super Mario Land 2`, Kategorie `arcade`, Merkmale
`solo highscore`) – Connector und Spielhalle lesen daraus. `spiele/pruefe-spieldaten.py`
prüft die Konsistenz.

## Phase 43 – Steuerung und Spezialbewegungen (6.12.2026)

**Sicherung vor den Änderungen:**
`C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\mario-land-2-2026-12-06-vor-steuerungs-audit\`
(`kern.js`, `spiel.js`, `anim.js`, `daten.js`, `karte.js`, `mario-land-2.html`, `README.md`).

**ROM-Belege (Rev-B, `temp/marioland2-disasm/`):**

- `$1F91` `LevelPropertiesSpace`: L19/L29 = `$08` (Wasser), L20 = `$01`
  (Space). `modus & 1` ist also nicht allgemein Space.
- `$0FF2`: Modus 1 springt nach `$106F` (Space), Modus 8 nach `$1029`
  (Wasser). `$106F`: A hält, `$A201 += 4` bis `$48`; ohne A normaler Fall.
  `$1029`: am Boden `$A2B2 = 50`, A hält `$A201 += 2` bis `$4A`.
- `$14D5`/`$156B`: jedes gesetzte `sMoonPhysics` benutzt
  `MarioSpeedTableVWater` – deshalb fällt der Nachbau in Wasser, Space und
  Mond mit `vWater`, nicht mit der normalen Sprungtabelle.
- `$126F`: Down in der Luft setzt `sSpinJump` (`$A268`) nur bei
  `sCurPowerup` Bit 0 (Super/Feuer), nicht bei Power 2 (Möhre) und nicht bei
  `sMoonPhysics != 0`.
- `$1327`: bei `sSpinJump` ruft der Blockstoß `$1993`; `$A220 != 0` ergibt
  V = 48, mit A V = 75.
- `$3037D`: Select (`hKeysPressed` Bit 2) toggelt `sEasyMode` (`$A2E4`).
  Die vollständige Levelwirkung ist nicht belegt und bleibt deshalb aus.

**Änderungen am Nachbau:**

- `kern.js`: neuer Zustand `duck`/`spin`; Ducken blockiert die
  Horizontalbewegung vollständig (ROM: x bleibt stehen); Space-Zweig mit
  `$A201 += 4` bis `$48`; Wasser-Zweig mit `stroke = 50`, `$A201 += 2` bis
  `$4A` und `vWater`; Down-Spin mit V 48/75 in `kopfStoss`; der alte
  Ersatz `if (modus & 1) vy = -1` ist entfernt.
- `spiel.js`: Duckpose (obere 16 px der Standpose, 8 px tiefer; in
  Phase 48 durch den echten ROM-Frame ersetzt),
  Drehzeichnung bei `spin`,
  `Enter`/`NumpadEnter` pausiert und setzt fort, Version 1.19.9.
- `mario-land-2.html`: Cache-Buster `kern.js?v=69`, `spiel.js?v=85`
  (`anim.js` bleibt 1.9.1).

**Prüfungen (Node, ohne Browser):**

- `node --check kern.js` und `node --check spiel.js`: 0.
- `node temp/phase36/regress.js`: `Level 1-32: ok`; L1 x 196/y 468; Hase
  minY 399; L19 452 → 392 → 452; L5 bildY 81; Art17 x 665/y 448.
- Space L20 (nach 20 Bildern einschwingen): A tippen y 211, 210, 209, 209,
  209; A halten y 201 nach 10 und 151 nach 60 Bildern, `vIdx` 71.
- Wasser L19: A halten 1 px/Bild, `vIdx` 73; ohne A zurück auf 452.
- Ducken L01: Down+Rechts 20 Bilder → x 34, y 468, `duck=true`; Super
  Down+A → `spin=true`, Start V 47. Der Blockstoß setzt V 48 bzw. mit A 75
  (Code `kopfStoss`); ein Treffer an einer bestimmten Blockzelle wurde in
  diesem Lauf nicht nachgewiesen.
- `spur.js`: 3952 Bilder, md5 `47154ff8fb20f55cb39d239ed0db3829` (vorher
  `35126015929b0795bbf1c0339a7917f6`). Der Unterschied beginnt im Abschnitt
  „19 Wasser schwimmen“: der alte Nachbau hielt `$A201` auf 47 und stieg nur
  60 px; der neue steigt nach ROM bis `$4A` und sinkt danach wieder. Alle
  übrigen Abschnitte sind unverändert.

**Grenzen:** Keine Browser-Tests (Vorgabe). Die Duckpose nutzt seit
Phase 48 die ROM-Kacheln 47/46/63/62. B-Aufnehmen/Tragen/Werfen ist in
Phase 49 nachgezogen; der Easy-Modus bleibt ungebaut, weil dafür kein
belastbarer ROM-Pfad vorliegt. Der Bohrersprung ist im Auslöser und Flug
eingebaut; seit Phase 47 ist auch die Blocktabelle belegt (0x00→0x60,
0x01/0x02→0x07, 0x03→0x7F, alle anderen unverändert).


## Phase 57 – Kartentore und L29-Rueckweg (6.12.2026, 1.24.0)

**Grundlage:** `0x6591` (Datei, Bank 15) ist die Richtungsvorgabe je
Knotenstatus, gelesen ueber `0x650E`/`0x4364`; die Bits sind
`0x10` rechts, `0x20` links, `0x40` oben, `0x80` unten. Die Vorgabe gilt nur,
solange der Levelknoten nicht geschafft ist (`$A848 + Index`, Bit 7). Die
Knotenwerte stehen bereits in `karte.js` (`dir`), wurden aber nur fuer Knoten
40 ausgewertet. Jetzt gilt die Maske fuer **alle** Levelknoten; Knoten ohne
Level oder mit `dir = 0` bleiben frei, Bossknoten (`L06`, `L10`, `L14`, `L17`,
`L20`, `L24`, `L25`) haben `dir = 0` und bleiben damit erreichbar.

**Beispiele aus den Daten:** Knoten 35 (`L02`) `0x10` = rechts gesperrt;
Knoten 33 (`L04`) `0x40` = oben gesperrt; Knoten 41 (`L08`) `0x20` = links
gesperrt; Knoten 70 (`L15`) `0x80` = unten gesperrt; Knoten 68 (`L29`) `0x44`
= oben gesperrt (Bit 0x04 ist keine Richtung). Alle anderen Richtungen bleiben
frei; nach einem geschafften Level faellt auch die eine Sperre weg. Das ist
genau die Routine `$61D7`: `Maske & gedrueckte Richtung == 0 -> frei`.

**L29:** Der gemessene natuerliche Abschluss laeuft `68 -> 69 -> 60`
(Status 41, `$A871 = 80`), ohne den ueberlaufenden `$A942`-Pfad zu lesen. Der
Nachbau setzt nach dem Ziel jetzt direkt Knoten 60 (`karte.js`,
`rueckkehr: {"68": 60}`), statt Mario auf dem sonst sackgassenartigen Knoten
68 stehen zu lassen.

**Geaendert:** `spiel.js` (Maske, Rueckweg, Version), `karte.js`
(`rueckkehr`), `mario-land-2.html` (`karte.js?v=59`, `spiel.js?v=102`).

**Geprueft:** `node --check spiel.js`, `node --check karte.js`; statische
Maskenprobe fuer die fuenf Beispiele oben; L29-Zieltabelle gelesen
(`ziele: [[4,28,...]]` in `daten.js`). **Nicht** im Browser durchgespielt:
Kartenlauf ueber alle Tore und L29-Rueckweg; die Bosse selbst bleiben offen
(siehe Phase 18: fuer L06/L10/L14/L17/L20/L24/L25 ist kein `$4A/$4B`-Ziel und
kein belastbarer Bossausloeser belegt).
## Phase 58 – Bosslevel ohne belegten Abschluss (7.12.2026, 1.24.1)

**Befund:** Die sieben Level L06, L10, L14, L17, L20, L24 und L25 haben in
`daten.js` `ziele: []`. Die Zielpruefung `$1CBD` kennt nur die Bloecke `$4A`
(normal) und `$4B` (geheim); ein Ersatzziel waere erfunden.

**Was die ROM belegt:**
- `$5E12`: Bei `$A2DC == 3` uebernimmt das Spiel die Steuerung (Rechts+B),
  springt ab X >= `$A0`, und ab Y >= `$E0` wird Zustand 35 = Level geschafft
  gesetzt. Das ist der allgemeine Abschlussablauf, nicht der Ausloeser.
- `$A2DC` wird nur an fuenf Stellen geschrieben: 0 bei den Initialisierungen
  (`$68000` Bank 1A, `$3127` Todesroutine) und 1, 2, 3 in drei
  Cutscene-Routinen (Bank 2, um `$AB33`/`$AC04`/`$AEBF`). Diese Routinen
  warten auf Bildschirm-/Eingabewerte (`$FF00+$DA >= $C0`). Ein Boss-Tod
  schreibt `$A2DC` nirgends.
- Auto-Scroll (`$1F71`, nur L20/L26/L31) beendet kein Level: `$1464` toetet
  Mario am linken Rand; ein Scrollende setzt keinen Abschluss.
- Die Screen-Tabelle ist **kein** Levelende-Trigger – die frühere Begründung
  dafür war aber falsch. Richtig (Phase 62, `temp/phase62/PHASE62-PRUEFUNG.md`):
  Die Tabelle liegt bei **`$411E` in Bank 5** (nicht `$4125`/Bank 1) und
  enthält **32 Zeiger** (wenig-endian) auf Skripte; der Opcode ist das
  High-Nibble des ersten Skriptbytes. Die Skripte setzen Position/Kamera
  (`$30`, `$40`), Paletten (`$50`, `$A0`), Grafik (`$60`, `$66`),
  Bank/Parameter (`$B0`, `$00`) oder `$A2E0 = $F0 | (byte & $0F)` (`$80`).
  **Kein** Handler schreibt `$A2DC` und keiner setzt den Levelabschluss –
  deshalb bleibt die Folgerung unten gültig.

**Ergebnis:** Der Ausloeser fuer diese sieben Level (Boss-Tod, Auto-Scroll-
Ende, Timer, Event-Bytecode) ist nicht belegt. Deshalb wurde **keine**
Bossroutine und **kein** Platzhalterziel eingebaut. Stattdessen sind die Level
sichtbar gekennzeichnet: Levelauswahl und Trainer-Raster tragen
`· Abschluss nicht belegt`, das HUD zeigt in diesen Leveln
`Abschluss nicht belegt`. Zeitablauf toetet wie im Original (`$A224 = 128`).

**Geaendert:** `spiel.js` (Kennzeichnung, Version), `mario-land-2.html`
(`spiel.js?v=103`).

## Phase 62 – Screen-Skripte korrigiert, Nachbau nachgemessen (7.12.2026)

**Anlass:** Die Zeiger-Tabelle hinter `$A28E` war falsch abgelesen (Basis
`$4125` statt `$411E`, Bank 1 statt Bank 5, „256 Einträge"). Prüfbericht:
`temp/phase62/PHASE62-PRUEFUNG.md`; Belege: `skriptmap.py`, `hooktest.py`.

**Was jetzt belegt ist:**
- Tabelle **`$411E`, Bank 5, 32 Zeiger (ID 0–31)**, wenig-endian. Der Dispatcher
  schaltet Bank 5 selbst ein (`$20C0: 3E 05 / EA 00 21`) und läuft **jeden
  Frame** (Einstieg `$20A7`, gemessen 400 von 400 Bildern).
- Opcode = **High-Nibble des ersten Skriptbytes**, Low-Nibble = Parameter:
  `$20` Kamera parken/Raumwechsel, `$30` Kamera-/Mario-Y, `$40` Y-High und
  X-High für Kamera und Mario, `$50` Paletten, `$60`/`$66` Grafik und Tileset,
  `$80` `$A2E0 = $F0 | (byte & $0F)`, `$A0` Palettenzeiger, `$B0`/`$00`
  Bank/Parameter, `$FF` Ende (nullt `$A28E`/`$A28F`).
- Die Zelle wird **nur beim Bildschirmwechsel** berechnet (Routine `$0F0E`,
  vier Aufrufstellen, die vorher `$A20E` setzen). Im normalen Laufen: 0 von 400
  Bildern. **ABGELEITET, nie beobachtet** – die fünf Aufrufstellen feuerten in
  64 Läufen 0× (siehe Abschnitt „Arealindex `$A840`“ unten).
- `$A20D` ist die **rohe Kachel-ID** (einzige Schreibstelle `$1F2E`) – keine
  Eigenschaft; die Kollision vergleicht numerisch (`cp $38`/`cp $48`).
- `$A2E0` ist ein Zwei-Nibble-Feld; `or $F0` erzwingt nur das High-Nibble.

**Nachbau geprüft** (Node, dieselbe `kern.js`/`daten.js`, `probe_nachbau.js`):
- Sprung ohne Rennen **49 px** in L25 und L01, mit Rennen 69 px – der
  ROM-Messwert 49 px wird getroffen.
- L25-Start **2345/724**, Landung 724; Kachel am Probenpunkt (y+32) `$5D`,
  unter den Füßen (y+44) `$20/$21` – deckt sich mit `$A20D = $5C/$5D` im ROM.
- Kartenindex `($B0 + row)·256 + col`; `blockId()` rechnet `(px−8)>>4`,
  `(py−16)>>4` – dieselbe Adresse.
- `fest = id < 0x48` entspricht `cp $48`, `wand = id < 0x38` entspricht
  `cp $38`.

**Bewusst nicht eingebaut:** der Screen-Skript-Interpreter. Er ist als
Tabelle belegt, aber (a) gibt es weiter keinen belegten Bossabschluss, (b) ist
sein Auslösen nicht gemessen (die Zellroutine `$0F0E` feuerte 0×), und (c) hat
der Nachbau **kein Arealmodell**: die Kamera folgt stufenlos, während das
Original Areale lädt (siehe „Arealindex `$A840`" unten). Die Bosslevel bleiben
`· Abschluss nicht belegt`.

**Geändert:** nur dieses README. Keine Codeänderung, kein neuer Cache-Buster.

## Was `$A840` ist (korrigiert 7.12.2026; ohne Codeaenderung)

**BELEGT (Messung):** `$A840` ist der Index des **Weltkarten-Bildschirms
(Knotens)**, nicht eines Level-Areals. In **25 von 26** Levelzustaenden ist der
Wert genau die Knotennummer des Levels in `karte.js` (L02 35, L03 34, L04 33,
L05 36, L07 40, L11 80, L18 5, L27 102, L28 120, L32 122 ...); einzige
Ausnahme L06 (0 statt 32, direkt geladen). Der Acht-Byte-Satz
`B24:$5EE6 + 8·[$A840]` ist der **Kamerastand dieses Kartenknotens** (cx/cy)
plus Anker 75/76 - dieselbe Tabelle, aus der `karte.js` seine `cx/cy/ax/ay`
gebaut hat (`meta_rom 0x61EE6`). Ein Level-Eintrittspunkt ist das nicht.

**Belege:** L26 ist der Hub-Kartenlevel; die Wechsel 4->3->4 bei 65/186 und
93/186 (Bilder 680/980/1280) sind genau die Knoten 3 und 4 (`karte.js`
65/186 bzw. 93/186). In normalen Leveln bleibt der Wert stehen, weil die
Karte verlassen wurde; die Kamera hat dort nichts mit dem Satz zu tun
(29 von 31 Zustaenden weichen ab - L18: Knoten 5 = 21/50, Kamera 0/106).

**UEBERHOLT:** die Lesart „Areal-/Bildschirmindex eines Levels mit
Eintrittspunkt" aus der Notiz vom selben Tag.

**Folge fuer den Schlossweg:** Fuer L25 gibt es keine `$A840`-Arealfolge. Das
Schloss ist ein einziges grosses Level; der Nachbau laeuft es ohne
Raum-/Roehrenzielmodell. Die 48 Objekte (Arten 96-111) sind Gegner und
Geschosse, keine Tueren.

## Phase 59: Feuerballhöhe aus der Original-OAM (1.24.5)

Die Slot-Tabelle allein war nicht lesbar (Objektslots im Original haben ein
anderes Layout als Marios `$AF30`/`$AF32`), deshalb die Messung über die
Sprites: PyBoy, `L01.state`, `$A216 = 3`, Taste B, OAM `$FE00-$FE9F`.

```
vorher  #0 Y106 X47 tile1E | #1 Y106 X43 tile01 | ... (8 Mario-Sprites, Y 106..130)
nachher #0 Y122 X58 tile70 fl00 | #1 Y130 X58 tile71 fl00   <- zwei neue Sprites
```

Der Feuerball besteht also aus **zwei 8x8-Kacheln (0x70/0x71)**, seine
Oberkante liegt bei Y 122, Marios Sprite beginnt bei Y 106: **16 px unter
Marios Sprite-Oberkante**, 8x16 px hoch.

Nachbau: Spawn `y = mario.y + 16` (vorher `+12`, ohne Beleg), Box `8x16`
(vorher `8x8`), Trefferprüfung nutzt jetzt `o.box.w/h` statt fester 8.

Gemessen (`temp/mario16/feuer4.js`): Mario (1030,452), Art 9 bei (1075,464),
Schuss -> Meldungen `['feuer','gegner']`, Gegner 16 -> 15, Mario `power` 3.

### Kontaktwege nach der Box-Korrektur (Y-6..+6)

```
Anheber, klein (power 0): 'anstoss', y 452 -> 416 (36 px), kein Schaden
Anheber, mit Powerup:     'treffer', power 1 -> 0 (Original $319F: nur Zustand runter)
Stampfer:                 Panzer in Bild 1, Meldung 'gegner'
Seitenkontakt Art 1:      'gegner', danach Art 2 (kein Panzer)
Panzer aufheben/Wurf:     getragen true, Wurf fliegt true
```

### Punkt 3, erste Messungen

```
Ausgang 0x4A (L01): 4 Kacheln, x 4072/4080, y 496/504
  Mario dort -> sieg 'normal', HUD 'Ziel erreicht ($4A)',
  localStorage mario-land-2-fortschritt = {"1":true}
0x4B in L01: keine Kachel
Roehrenmuendung (a221=1): (1136,420) (1144,420) (1152,420) (1160,420) (1456,436) (1464,436)
Einstieg nur bei x&15 = 5..11: x1136 (Nibble 0) nichts, x1144 (Nibble 8) Fahrt
Fahrt: a221 1->16, y 420->500 (2 px/Bild), Rollphase y 519->588, cam 448->584,
       Ausfahrt a221=0 bei y 588, Landung y 612
```

### Geheimausgang 0x4B (gemessen L03)

`ML2Daten.geheim` listet sieben Level (3, 8, 9, 16, 18, 19, 21), jeweils mit
Spalte/Zeile und zwei Zielen. In L01-L10 hat nur 3/8/9 eine 0x4B-Kachel
(L01/L02/L04-L07/L10: keine).

```
L03: 0x4A 4 Kacheln, 0x4B 4 Kacheln bei (3816,176) (3816,184) (3824,176) (3824,184)
     Mario auf (3816,176) -> sieg 'geheim'
L08, L09: gleiches Bild (je 4 + 4 Kacheln)
```

## Phase 60: Marios Sprite-Anker, Ballhöhe, Gegnerbox am Körper (1.24.6)

**Marios Sprite beginnt NICHT bei `mario.y`.** `spiel.js`, `zeichneMario`:
`dy = Math.round(z.y - oy) + 6` (Phase 36: „Mario sitzt im Original 6 px tiefer
als Objekte gleicher Welt-Y"). Der Feuerball wird dagegen bei `o.y` gemalt
(`zeichneFeuer`). Der OAM-Wert „Ball 16 px unter Marios Sprite-Oberkante"
heißt im Nachbau also `mario.y + 6 + 16 = mario.y + 22` (vorher +16).

**Gegnerbox:** Art 1 bei `o.y = 448` wird bei 441…465 gezeichnet (Anker +16,
Teile −23…+1, `boxAusTeile`). Die Box `−6…+6` um den Slot-Y
(`$4737` = `F3 FD FA 06`) lag damit **8 px über dem Körper**; der Ball flog
darunter durch. Jetzt `y = +2`, Höhe 12 und Breite 10 unverändert – die Box
sitzt am gezeichneten Körper (`zuPanzer` genauso).

**Fallkurve:** der Ball fiel beschleunigt (1,2,3,4 … px/Bild) statt
gleichmäßig 1 px/Bild (Phase-31-Messung). Jetzt `o.vy = o.vy || 1`.

Gemessen (`temp/mario16/treffer_hoehen7.js`, `treffer_hoehen9.js`):

```
Mario (1030,452), Gegner Art 9 (1080,464):
  Ball-Spawn (1054,475), Ballbox 469..481, Gegnerbox 466..478
  -> Meldungen ['feuer','gegner'], Gegner weg, Mario power 3
Gegner (3672,432), Mario (3627,436):
  Ballbox 453..465, Gegnerbox 434..446 -> kein Treffer (Ball 7 px zu tief)
Gegner auf 32 px höherer Kante (1368,400): kein Treffer, Schuss fliegt waagerecht
Standplätze bei den Gegnern auf 448/496 (584, 472, 2600, 2696, 2920, 2976):
  kein Boden 25–65 px davor (jeweils y = Gegner-y + 1, boden false) – dort
  ließ sich kein gleicher Standplatz bauen
```

**Kontaktwege nach der Boxverschiebung erneut gemessen:**
`Anheber klein (power 0)` → `anstoss`, y 452 → 416; `Anheber mit Powerup`
→ `treffer`, power 1 → 0; `Stampfer` → Panzer (jetzt Bild 12 statt Bild 1,
Box 8 px tiefer); `Panzer aufheben/Wurf` → getragen true, Wurf fliegt.

**Türen (Punkt 3):** in `kern.js`/`spiel.js` kommt `tuer`/`Tür` **0 mal** vor,
ein Türmodell gibt es nicht. Der erste Raster-Scan über 12 Level war
unbrauchbar (alle Level lieferten dieselben Zählungen, gescannt bis px 8192
über die Levelbreite hinaus) – muss mit der Levelbreite je Level neu laufen.

## Phase 61: Box zurück auf ROM-Wert, Treffer belegt, Türscan (1.24.7)

**Die Verschiebung der Gegnerbox auf `+2` (Phase 60) war ein Fehler.** Mit ihr
erschien der Panzer beim Stampfen erst in Bild 12, mit dem ROM-Wert `−6`
wieder in **Bild 1** – der Testaufbau (Mario 360 → Gegner 400, ~1 px/Bild)
zeigt, dass die 8 px Verschiebung genau die 8 Bilder ausmachten, die Mario
länger in den Gegner fiel. `ROM_BOX` und `zuPanzer` stehen deshalb wieder auf
`y = −6`, `h = 12` (`$4737` = `F3 FD FA 06`).

Der Feuerball behält `mario.y + 22` (OAM) und fällt 1 px/Bild (Original).

### Feuerballtreffer, belegt

`temp/mario16/finale2.js`, L01, Art 1 bei (3744,432), Mario (3720,420),
Schuss auf 24 px:

```
Ball y+22, Ballbox (y−6..y+6), Gegnerbox 426..438
-> Meldung 'gegner', Mario power 3, Gegner besiegt
```

**Grenze (aus den Zahlen, nicht getestet):** bei ±6 um den Slot kann ein
stehender Schuss nur Gegner treffen, die mindestens 10 px **tiefer** stehen
als Mario (Ball bei y+16…y+28). Auf 45 px Entfernung ist der Ball schon
4–6 px gefallen und fliegt unter der Box durch (Ballbox am Aufschlag
472..484 gegen 458..470). Auf 20–30 px wird Mario vor dem Schuss berührt
(power 3 → 1, kein Ball). Höher stehende Gegner sind mit einem waagerechten
Schuss nicht erreichbar; das wäre nur im Sprung möglich.

### Kontaktwege erneut (mit `−6`)

```
Stampfer:            Panzer in Bild 1, Meldung 'gegner'
Anheber klein:       'anstoss', y 452 -> 416 (36 px)
Anheber mit Powerup: 'treffer', power 1 -> 0
Panzer aufheben:     getragen true, Wurf fliegt true
Panzer rollt:        Panzer (2920,448) -> (3040,450), Gegner 16 -> 14,
                     Meldung 'gegner', Mario power 0, Leben 3
Seitenkontakt Art 9: 'anstoss' (Anheber, kein Schaden)
Seitenkontakt Art 1: nicht neu gemessen – bei (2860,436) kein Standplatz
                     (Mario landet nicht, boden false)
```

### Punkt 3, Türen: Rasterscan jetzt gültig

Der frühere Scan war wertlos, weil `MarioLand2.start({level})` in einer
laufenden Sitzung das Level **nicht** wechselt (acht Level, identische
Zählungen). Mit `stop()` + `start()` wechselt es: `state().level` stimmt,
Prüfsummen unterscheiden sich (L01 26855, L03 22742, L08 1098, L12 45894).

Kachelzählung im Raster 256 × 48 (px 0…4095, py 0…255 → blockId):

```
L01: 0x48 7, 0x49 64, 0x4A 1, 0x51 2, 0x58-0x5F je 1..5, 0x60 7336
L03: 0x48 93, 0x4A 1, 0x4B 1, 0x4C 466, 0x4D 72, 0x4E 116, 0x4F 170, 0x50 107, 0x51 6
L08: 0x48 34, 0x4A 1, 0x51 24, 0x52 221, 0x53 80, 0x58 83, 0x5A/0x5B je 24
L12: 0x48 40, 0x50 22, 0x51 22, 0x4A 1
```

0x4C–0x53 treten in Hunderten auf – das ist Massendekoration (Schloss-/Hinter-
grundkacheln), keine Tür. Ein Türmodell gibt es im Nachbau nicht (`tuer`/`Tür`
0 Treffer in `kern.js`/`spiel.js`).

## Phase 62: Ballhöhe korrigiert – der Ball fliegt ÜBER Marios Anker (1.24.8)

**Messung im Original (PyBoy, L01, `schuss_distanz.py`, `schuss_bild.py`):**
Mario läuft auf einen Gegner zu und schießt, sobald er 40–50 px entfernt ist
(Mario-OAM X 55…64, Gegner-OAM (Y 120, X 114), `$A216=3`). Ergebnis: der
Gegner steht 50 Bilder nach dem Schuss noch an derselben Stelle (4 Sprites,
gleiche Ecken) – **kein Treffer**.

**Warum:** der Ball-Slot `$A880` liefert nach dem Schuss **Y 484 bei Mario
Y 500** (X 494). Der Ball fliegt also **16 px über Marios Anker-Y**. Ein Gegner
auf demselben Boden hat Slot-Y 514, seine Box (508…520) liegt 30 px unter dem
Ball (Box 478…490). Der Ball geht ihm über den Kopf und kommt erst durch den
Fall von 1 px/Bild auf Gegnerhöhe.

**Damit war die OAM-Deutung aus Phase 59/60 falsch:** „Ball 16 px unter Marios
Sprite-Oberkante“ ergab `mario.y+16/+22` – das setzt den Ball *unter* Mario und
ließ ihn auf kurze Distanz treffen, genau umgekehrt zum Original. Richtig ist
**`y = mario.y − 16`** (Slot: 484 = 500 − 16). Der Ball behält Box `−6…+6`
und den Fall von 1 px/Bild.

**Nachbau danach (`bogen.js`, Level 1, Art 9 bei 1080/464):**

```
45 px: Ball (1059,437) → Spur 438,441,444,447,450,453,456 – kein Treffer,
       Gegner lebt, Mario power 3            (wie im Original)
90 px: Ball (1014,453) → 454,457,460,463 – Meldung 'gegner', Gegner weg
110 px: Ball bis (1134,488), kein Treffer (Gegner war schon weitergezogen)
130 px: kein Standplatz (Mario landet nicht)
```

Der Treffer kommt also erst, wenn der Ball auf Gegnerhöhe gefallen ist – die
kurze Trefferdistanz ist **nicht** Originalverhalten, sondern war der Fehler.
Offen: die Sprunghöhe am Boden (`o.vy = -3`) ist weiter ungemessen und wirkt
zu hoch (Spur steigt 9 px je 3 Bilder).

## Phase 63: Sprunghöhe des Balls gemessen, $4A/$4B in der ROM (1.24.9)

**Originalmessung (PyBoy, L01, `sprung2.py`):** Ball über die OAM-Kachel 0x70
verfolgt, Bild-Y bei stehender Kamera (camY 430/431):

```
Bild  2: 125   Bild 14/15: 100 (Hochpunkt)   Bild 26/27: 125 (Boden)
Bild 38/39: 100 (wieder Hochpunkt)
```

Der Ball springt also **25 px hoch** und braucht dafür **12 Bilder** auf und
12 ab (Periode ~24). Bisher sprang er mit `vy = -3` und Schwerkraft 1 nur
6 px. Neu: `o.sprung`, `vy = -4.2`, Schwerkraft **0.35 px/Bild²**
(4,2²/(2·0,35) = 25,2 px, 12 Bilder auf/ab). Flug ohne Bodenkontakt bleibt
1 px/Bild Fall.

**Im Nachbau gemessen** (`sprung_nach.js`, Level 1): Sprung bei x 1143,
y 457 → 453,449,445,442,440,437,435,433,432,431,430,430 — **27 px** in
12 Bildern (Original 25; der Auslöser sitzt 1–2 px tiefer, deshalb 2 px mehr).

**Treffer auf mittlerer Distanz, gemessen:** Mario (990,468), Gegner Art 9
bei (1080,464), 90 px Abstand:

```
Ball Spawn (1014,453) → 454,455,456,457,458,459,460,461,462,463
Meldung 'gegner', Gegner weg (gegnerNach 0), Mario power 3
```
Bei 45 px fliegt der Ball (Spur 438…457) weiter über den Gegner – wie im
Original.

### $4A/$4B in der ROM: kein Türzweig

`temp/marioland2-disasm/main.asm` enthält genau sieben `cp $4A`/`cp $4B`
(Zeilen 9754, 12582, 12588, 12915, 13473, 13501, 15805). Alle geprüft:

```
9754  cp $4B  – Zähler/Pointer e in einer Kopierschleife
12582/12588  cp $4B/$4A  – Sprungtabelle auf [$A840] (Akteur-/Animations-
        zustand), Handler UnknownCall_0x3C2A0/2A6/2AC schreiben nur $FF81
12915  cp $4A  – dieselbe Tabelle, Zweig setzt Animationsbild
13473  cp $4A  – [$A842], ein Bildschirm-Zähler
13501  cp $4B  – [$A843], derselbe Zähler für die andere Richtung
15805  cp $4A  – [$A6C4], ein Zähler
```

**Es gibt dort keinen Tür- und keinen Zielkachel-Zweig:** nirgends wird die
Kachel unter Mario mit $4A/$4B verglichen. Das Zielkachel-Modell des
Nachbaus (`sieg` bei Block $4A/$4B) ist eine Konstruktion, keine
ROM-Routine. Einschränkung: die Disassembly ist überwiegend unbeschriftet
(`UnknownCall_…`), ein tabellengesteuerter Block-Handler (Bereich `$1EFA`,
`cp $48`) ist damit nicht ausgeschlossen – als Nächstes dort die
Aktionstabelle lesen.

## Phase 64: Sprung exakt 25 px, Block-Handler $1EFA gelesen (1.24.10)

**Sprung nachgezogen:** mit `vy = -4,2` waren es 27 px (der Bodenauslöser sitzt
1–2 px tiefer als der Aufsetzpunkt), mit **`vy = -4,0`** und Schwerkraft 0,35
misst der Nachbau (`sprung_nach.js`, Level 1, Start (1059,437)):

```
Y-Spur: 438 439 440 ... 457 (Boden, 19 Bilder) dann 453 449 446 443 441 438
        436 435 434 433 432 432 432 433
Höhe: 457 -> 432 = 25 px, 12 Bilder auf  (Original: 25 px, 12 Bilder)
```

Treffer mittlere Distanz bleibt belegt: 90 px, Ball (1014,453) → 454…463,
Meldung `gegner`, Gegner weg, Mario power 3.

### $1EFA ist die Kachel-Leseroutine, der Handler sitzt bei $1CBA

`home.asm` 3714–3736: `UnknownCall_0x1EFA` rechnet aus `$FFB7/B8` (X) und
`$FFB9/BA` (Y) den Rasterindex, liest die Kachel und legt sie in **`$A20D`**
ab. Aufrufer vergleichen mit `$7E`/`$38`/`$48` – das sind die Decken-, Wand-
und Bodenproben (`$1E36`, `$1E3B`, `$1E7C`, `$1E8D`).

Der **Zielzweig hängt an `$1CBA`** und war mit `cp $4A` nicht zu finden, weil
er die Kachel erst maskiert:

```
UnknownRJump_0x1CBA:
  ld a, [$A20D]      ; Kachel unter Mario
  and $FE            ; $4A und $4B werden beide zu $4A
  cp $4A
  jr nz, $1CFB       ; kein Ziel -> Mond-/Wasserzweig ($52..$58)
  ...  $A53F = 0, $A2B4 = 0
  cp $4A             ; genau $4A?
  jr z,  $1CD7
  ld a, 255
  ld [$A2B4], a      ; $4B: Geheimflag = 255
$1CD7:
  $A468 = 3, $A460/70/78 = 0, $FF9B = 24, $A266 = 192, ...
```

Damit ist belegt: **$4A = normales Ziel, $4B = Geheimziel** (eigenes Flag
`$A2B4`), genau wie der Nachbau es macht. Der Zweig setzt einen
Bildschirmwechsel auf, keine Tür.

**Türen gibt es im Block-Handler nicht:** der Dispatcher behandelt nur
`$4A/$4B` (Ziel), `$52..$58` (Mondphysik) und sonst nichts; `$4C–$51` kommen
nirgends vor. Türen müssen also Objekte sein – als Nächstes den Objekt-Handler
(`$3C38C`-Familie, `$A840`) daraufhin prüfen.

## Phase 65: Tür ($50/$51) und Röhre ($4C–$4F) gefunden (Berichtigung zu Phase 64)

**Phase 64 war falsch:** „Türen gibt es im Block-Handler nicht" stimmt nicht. Der
Zielzweig `$1CBA` ist nur der *letzte* Fall einer Kette. Die Kette beginnt
weiter oben bei `UnknownCall_0x1BFF` (home.asm 3268), und dort hängen zwei
Zweige, die NICHT über `cp $4A/$4B` laufen:

```
$1BFF:  $A27B = $A26D ; $A26D = 0        ; "war ich schon drin?"
        Kachel bei Mario Y+16, X+22 (mit Powerup) bzw. X+28 probieren ($1EFA)
        and $FE ; cp $50  -> jr z, $1C4E          ; Tuer $50/$51
$1C82:  ld a,[$A20D] ; and $FC ; cp $4C -> $1CBA  ; Roehre $4C..$4F
        sonst weiter zu $1CBA (Ziel $4A/$4B), $1CFB ($52..$58 Mondphysik)
```

**Tür $50/$51 → `$1C4E`:**
```
$A217 | $A271  schon im Übergang? -> nichts
$A224 = 15, $A460 = 20      (mit Powerup)
$A224 = 15, $A460 = 15      (klein)
sMarioScreenY >= $80: $A224 = 128, $A460 = 15
```
Also ein Bildschirmwechsel mit Scrollziel `$A224` (15 oder 128 = obere/untere
Hälfte) und Animationszustand `$A460`.

**Röhre $4C–$4F → `$1C82`:**
```
$A27B != 0 oder sVVelocityIndex >= $18 -> nur $A26D = 255
sonst: sVVelocityIndex = 24 (Mario sinkt), $A224 = 15 bzw. 128
       (sMarioScreenY >= $80), $A460 = 15
```

Damit sind die Kachelmengen aus Phase 62 erklärt: die 466× `$4C` in L03 sind
**Röhrenstücke**, die 107× `$50` und 6× `$51` sind **Türen** – keine
Massendekoration. Der Nachbau kennt beide noch nicht; `pruefeBloecke` prüft nur
`fest()` und `$4A/$4B` (sieg). Nächster Schritt: Tür- und Röhrenzweig im
Nachbau nach diesen Werten ($A460/$A224-Äquivalent) umsetzen.

## Phase 66: Block-Handler vollständig, Ball bei 25 px (1.24.10, nur Doku)

### 1. Ballbewegung — Messung statt Annahme

Original (PyBoy, L01, OAM 0x70, Phase 63): **25 px** hoch, **12 Bilder** auf,
12 ab (Periode 24).

Nachbau, nach der Korrektur auf `vy = -4,0` und Schwerkraft 0,35
(`sprung_nach.js`, Level 1, Mario (1035,468)):

```
Spur Y: 438 439 440 441 442 443 444 445 446 447 448 449 450 451 452 453
        454 455 456 457   <- Boden nach 19 Bildern
        453 449 446 443 441 438 436 435 434 433 432 432 432
Hoehe 457 -> 432 = 25 px, 12 Bilder auf
```

Die 27 px aus Phase 63 kamen von `vy = -4,2`. Mit `-4,0` stimmen Höhe **und**
Bildzahl. Trefferabstände unverändert: 45 px kein Treffer, 90 px `gegner`.

Messgrenze: bei Mario 1080/1120 liegt kein Boden (Ball fällt 438 → 472 und
erstarrt), deshalb die Messung auf dem Abschnitt bei 1035.

### 2. Der Block-Handler: vollständiger Kontrollfluss

Aufruf: `$0F71` (Marios Bild-Update) ruft der Reihe nach `$307D`, `$13FE`,
prüft `sPipeTravelDirection >= $10` (dann `$10EC`, Röhrenfahrt, Rest entfällt),
sonst `$0FF2` (Physik) → **`$1BFF` (Blockprüfung)** → `$129F`, `$1413`, …

`$1EFA` ist **nur der Kachel-Leser**: `col = (x-16)>>4`, `row = (y-8)>>4`,
`HL = $B000 + row*256 + col`, gelesen mit `$FFB7/B8` (X) und `$FFB9/BA` (Y),
Ergebnis in **`$A20D`**. Die Blockmap ist 256 × 48 = 12288 Byte
`$B000–$DFFF` — genau das Raster, das der Nachbau als Levelkarte führt.

Eine Zeiger-Aktionstabelle für Kacheln gibt es **nicht**. `rst $28` ($0028)
springt über eine Zeigertabelle, indexiert mit `A`; benutzt wird sie nur über
`$FF9B` (Spielmodus, Tabelle `$02B0`). Der Zielzweig setzt dort `$FF9B = 24`.

Die Kette in `$1BFF` prüft der Reihe nach (jede Probe mit `$1EFA`):

```
Probe Y+16, X+22 (nur mit Powerup, und nur wenn $A291 = 0)
Probe Y+16, X+28
  and $FE ; cp $50        -> $1C4E   Kacheln $50/$51
  sonst: [$A20D] and $FC ; cp $4C -> $1C82  Kacheln $4C..$4F
  sonst: [$A20D] and $FE ; cp $4A -> $1CBA  Kacheln $4A/$4B (Ziel)
  sonst: [$A20D] cp $52..$58      -> $1CFB  Mondphysik
```

**$50/$51 → `$1C4E` (Übergang, „Tür"):**
```
$A217 | $A271  schon im Übergang -> nichts
$A224 = 15, $A460 = 20        (mit Powerup)
$A224 = 15, $A460 = 15        (klein)
sMarioScreenY >= $80 -> $A224 = 128, $A460 = 15
```
Setzt also eine feste Animation (`$A460`) und einen Zielwert (`$A224`,
15 bzw. 128) und bewegt Mario nicht — ein Übergang, kein Sinken.

**$4C–$4F → `$1C82` (Röhre):**
```
$A27B != 0 oder sVVelocityIndex >= $18 -> nur $A26D = 255
sonst: sVVelocityIndex = 24 (Mario sinkt), $A224 = 15/128, $A460 = 15
```
`$A27B` ist die Kopie von `$A26D` vom Vorframe; `$A26D = 255` ist die Marke
„in der Röhre".

**$4A/$4B → `$1CBA` (Ziel):** `$A53F = 0`, `$A2B4 = 0`; bei genau `$4B`
`$A2B4 = 255` (Geheimziel); dann `$A468 = 3`, `$A460/70/78 = 0`,
`$FF9B = 24`, `$A266 = 192`.

**Andere Kacheln an anderen Stellen** (nicht in dieser Kette):
`$48/$49` Münzblock (`$1D75`: `$A460 = 7`, Münzen++, `$1DA5` schreibt `$7F`
in die Karte), `$08/$0A/$0C` setzen `sPipeTravelDirection` = 1/2/3
(Röhrenrichtung, Zeilen 2468/2784/3122), `$04/$05/$06/$7E` sind
Wasser-/Randproben.

**Antwort auf die Frage:** Ja, es gibt einen Türzweig, und er läuft **nicht**
über `$4A/$4B`: `$50/$51` (masksiert `and $FE`) springt bei `$1C4E` in den
Übergang. `$1EFA` selbst enthält **keine** Mechanik — es liest nur.

### 3. Original gegen Nachbau — dieselbe Situation

| | Original (PyBoy) | Nachbau |
|---|---|---|
| Ball-Spawn | Ball Y = Mario Y − 16 (`$A880`) | `y: mario.y - 16` |
| Sprunghöhe | 25 px, 12 auf / 12 ab | 25 px, 12 auf (Phase 66) |
| Treffer bei 40/50 px | nein (Gegner lebt nach 50 Bildern) | 45 px: nein |
| Treffer mittlere Distanz | ja, erst nach dem Fall | 90 px: `gegner`, Gegner weg |
| Ballbox | −6…+6 | −6…+6 |

Kacheln in den ROM-Blockmaps (gemessen über alle `.state`, Abstand zu Mario):

```
L01  2x $51 @ (3712,472)/(3728,472)          Mario (42,500)
L03  $4D/$4E @ (208,200)/(208,216)           Mario (54,196)
L05  $50-Reihe @ y 760, x 32..96             Mario (69,708)
L06  $50-Reihe @ y 760, x 32..96             Mario (54,740)
L25  $50-Reihe @ y 760, x 2208..2256         Mario (2353,756)
L27  $51 @ (128..240, 488)                   Mario (55,484)
L31  $51 @ (160..208, 504)                   Mario (101,468)
L32  $50/$51 @ (32..64, 248)/(48,248)        Mario (48,180)
```

Der Nachbau führt dieselben Kacheln im Raster: L1 hat `blockId` 0x51 bei
(3712,480) und (3728,480) — **die Kachel ist da, die Aktion fehlt**
(`pruefeBloecke` prüft nur `fest()` und `$4A/$4B`).

**Messgrenze (wichtig):** Den Türzweig konnte ich im Original **nicht im
Spielablauf** auslösen. Teleportieren (Schreiben von `$AF30`/`$FFC0`) bricht
den Zustand: `$A20D` bleibt `$00`, `$A224` springt auf 255, Mario steht fest.
Zu Fuß nach rechts kommt man in L01 nur bis x 827 (Wand, Bild ~800, `$A20D`
dort `$7A` = Boden). Der Türzweig ist damit **aus dem Code** belegt, nicht
durch eine gespielte Szene. Die frühere Behauptung „Türen gibt es nicht" ist
damit widerrufen (Phase 65), die Zählung „466× $4C in L03" aus Phase 62
stammte nicht aus diesem 256×48-Raster und ist zu streichen.

## Phase 67: Türzweig im Original belegt, Tür und Röhre im Nachbau (1.25.0)

### Original: Türzweig im echten Spielablauf (L31, kein Teleport)

L31 geladen, nur „rechts" gehalten, ab Bild 62 jedes Bild protokolliert:

```
Bild 72  Mario 172,501  A20D 60  A460 00  A217 00  A224 00
Bild 73  Mario 173,504  A20D 51  A460 00  A217 00  A224 00   <- Kachel $51
Bild 78  Mario 178,519  A20D 51  A460 00  A217 00  A224 FF
Bild 103 Mario 178,516  ...      A224 FF
Bild 210 Mario 178,302  ...      A224 FF                        (steigt)
```

Mario fällt in die $51-Kachel, ab Bild 78 steht er still (x 178) und steigt
(y 519 → 483 → 302). Gegenprobe: **links** statt rechts gedrückt – derselbe
Übergang (x bleibt 175), also nicht die Bildschirmkante, sondern die Kachel.

Der Weg ist damit vollständig: `$1BFF` liest `$A20D = $51` → `$1C4E` setzt
`$A224 = 15` (und `$A460 = 20/15`) → **`$319F` läuft im selben Frame danach**
(`$0F71`-Kette) und macht aus `$A224 ≠ 0/≠ $80` den Wert `$FF`, dazu
`sVVelocityIndex = 95` → Mario steigt. `$A460 = 0` im Protokoll, weil der
Animationszähler im selben Frame zurückgesetzt wird; `$A217` bleibt 0 (kein
Zielwechsel).

**Fehler in Phase 66 berichtigt:** Der Satz „466× $4C in L03 ist zu streichen"
war falsch. Ursache war mein Prüfskript: `MarioLand2.start({level})` lädt
**asynchron**, ohne Warten kam jedes Mal Level 1. Sauber geladen:

```
L1  $51 2            L3  $4C 466, $4D 72, $4E 116, $4F 170, $50 107, $51 6
L5  $50 78           L6  $50 190          L8  $51 24
L12 $50 22/$51 22    L25 $50 115/$51 33   L27 $51 32
L31 $51 117          L32 $50 330/$51 19
```

Die Phase-62-Zahlen stimmen also, und L31 (117× $51) ist genau das Level, in
dem Mario im Original in die Tür läuft.

### Nachbau: Tür und Röhre nach den ROM-Werten

`kern.js` (Phase 67) prüft in `pruefeBloecke` dieselbe Kette wie `$1BFF`:
Fußprobe bei `mario.x+14` und `+20`, `mario.y+44` (entspricht X+22/X+28,
Y+16 der ROM).

- **$50/$51** → `uebergang = {art:'tuer', a460: 20|15, a224: 15|128}`,
  `vy = −95/16 = −5,9 px/Bild`, Mario steigt, dann `sieg = 'tuer'`.
- **$4C..$4F** → `{art:'rohr', a460: 15, a224: 15|128}`, `vy = 24/16 =
  1,5 px/Bild`, Mario sinkt, dann `sieg = 'rohr'`.
- `a224 = 128`, wenn Mario unterhalb Bild-Y 128 steht (`sMarioScreenY >= $80`).
- Kein zweites Bild je Level im Nachbau: der Übergang beendet den Abschnitt
  (`sieg`), HUD „Tür ($50/$51)" bzw. „Röhre ($4C–$4F)". Das ist Ersatz für den
  Bildschirmwechsel, die Zustandswerte sind ROM-Werte.

**Gemessen im Nachbau** (`tuer_nach2.js`):

```
Tuer  Level 1, Mario (3695,448): uebergang tuer a460 20 a224 15,
      y 448 -> 389 -> 383, Bild 11 sieg 'tuer'
      Kontrolle (1000,448): kein Uebergang, faellt auf 468 und bleibt
Rohre Level 3, Kachel 0x4C (Spalte 170, Reihe 1), Mario (2714,-12):
      uebergang rohr a460 15 a224 15, y -12 -> 6 -> 24 -> 42 -> 60,
      Bild 51 sieg 'rohr'
```

`node --check` beide Dateien 0; Version 1.25.0, `?v=94/113`.

## Phase 68: Röhrenkacheln lösen keinen Übergang aus (1.25.1)

**Fehler aus Phase 67:** Ich hatte `$4C..$4F` wie eine Tür behandelt. In L3
stehen 466 solcher Kacheln, jedes Betreten hätte den Abschnitt beendet.

### Originalmessung (L03, L05, L06 — nur „rechts" gehalten)

```
L03  Bild 141 X 204 Y 200  A20D 4E  A26D 00  A224 00   -> ab Bild 151 A26D FF
     Bild 173 X 219 Y 216  A20D 4D  A26D FF  A224 00  A460 00
     ... bis Bild 400 unverändert: A224 00, A460 00, kein Übergang
L05  Bild 158 X 236 Y 761  A20D 50  A26D 00  A224 00
     Bild 163 X 241 Y 772  A20D 50  A26D 00  A224 FF  <- Tür
L06  Bild 152 X 215 Y 760  A20D 50  A26D 00  A224 00
     Bild 158 X 219 Y 776  A20D 60  A26D 00  A224 FF  <- Tür
```

Damit ist die Röhrenkachel belegt: **nur `$A26D = 255`**, `$A224` und `$A460`
bleiben 0. Das deckt sich mit dem Code (`$1C82` setzt lediglich
`sVVelocityIndex = 24`, wenn `$A27B = 0` und `vIdx < $18`, und dann
`$A26D = 255`). Die Tür `$50/$51` setzt dagegen `$A224` — in L05 und L06
genau wie in L31.

### Nachbau

Der `$4C..$4F`-Zweig in `pruefeBloecke` setzt jetzt nur noch die Marke
(`a26d = $FF`) und beim ersten Betreten `vIdx = 24`/`vy = 0`, wenn die Marke
im Vorframe 0 war und `vIdx < $18` — kein `uebergang`, kein `sieg`.

**Abgespielt im Nachbau** (`rohr3.js`, je 600 Bilder rechts, Level 1/3/5/6):

```
L1  x 585, keine Marke, kein Übergang
L3  x 211, 32 Bilder auf Röhrenkacheln (a26d FF), kein Übergang, kein sieg
L5  Tür bei Bild 166 (x 234, y 724), sieg 'tuer'     (Original: Bild 163)
L6  Tür bei Bild 152 (x 206, y 724), sieg 'tuer'     (Original: Bild 158)
```

L3 läuft also durch, L5/L6 enden an der Türzeile — im Original wechselt dort
der Bildschirm, im Nachbau endet der Abschnitt (Ersatz, siehe Phase 67).

## Phase 69: Tür ist ein Bildwechsel, kein Abschnittsende (1.25.2)

**Umbau in `kern.js`:** Der Türzweig setzt `sieg` nicht mehr. Nach 12 Bildern
Steigen (`vy = −95/16`) springt Mario **144 px nach oben**, die Kamera zieht
mit (Bildhöhe bleibt erhalten), dann läuft der Level weiter. Reicht der Platz
oben nicht (`y − 144 ≤ 8`), endet der Abschnitt wie bisher. Nach jeder Tür gilt
30 Bilder Sperre (Original: `$A271/$A217` verhindert den zweiten Auslöser).

**Messung Original (L31, Phase 67):** Mario steigt y 519 → 447 (72 px in
12 Bildern), das Bild springt dann auf 302 — zusammen 217 px. Der Nachbau setzt
212 px um (72 Steigen + 144 Sprung), Abweichung 5 px.

**Abgespielt im Nachbau** (`tuer_sprung.js`, 2000 Bilder rechts):

```
L5  vorher: 1 Tür (Bild 166), danach Levelende
    jetzt:  7 Türen, maxX 1235, Ende (1235,676), kein sieg
    je Tür: y 721 -> 509, cam 690 -> 472 (Bildhöhe 37 px bleibt)
L6  vorher: 1 Tür (Bild 152), danach Levelende
    jetzt:  15 Türen, maxX 1862, Ende (1862,514), kein sieg
    je Tür: y 722 -> 509, cam ~473
```

Die Türzeile beendet also nichts mehr; Mario läuft weiter und kommt über
mehrere Bildwechsel bis x 1235 (L5) bzw. 1862 (L6). Offen: Türen, die nach
oben aus dem Raster führen, beenden weiterhin den Abschnitt (in L5/L6 nicht
aufgetreten).

## Phase 70: Türsprung prüft Landung und Wand (1.25.3)

**Messung des Zustands nach jedem Sprung** (`tuer_pruef.js`, je 3000 Bilder):

```
vorher  L5: 7 Türen, y 509, Körper $60 (frei)   -> landet y 676/644/564
        L6: 15 Türen, y 493, Körper $36 (FEST)  -> steckt in der Wand
        L32: 1 Tür, y 143, Körper $39 (FEST), danach sofort sieg
```

Drei Ursachen gefunden:

1. **Blind 144 px nach oben** traf in L06 `$36` und in L32 `$39` (beides
   `id < $48` = fest), also mitten in die Wand; in L32 lag das Ziel über dem
   Raster → Abschnittsende.
2. **`vIdx = 24` ist der Schwebe-Index** (Karotten-Takt, 0 px/Bild). Nach dem
   Sprung gesetzt, hing Mario in der Luft: L32 stand bei y 214, `boden` blieb
   false, die Tür unter ihm feuerte alle ~390 Bilder erneut.
3. **Die Sperrliste wurde in `neustart()` geleert.** `K.init` und `neustart`
   benutzen denselben Block; nach jedem Absturz war die Sperre wieder weg.

**Neu in `kern.js`:**

- `tuerZiel(x, y)`: Kandidaten 144 px auf und ab, je ±0/16/32/48/64 px,
  auf Kachelgrenze gesetzt, Mindestabstand 64 px zur Eintrittsstelle,
  Körper frei (`$1E36`-Proben: x+14/x+22, y+18/y+30) und Grund darunter
  (`bodenTest` oder feste Kachel bis 20 Kacheln tiefer). Ziel nie über
  y 96 (Kamera-Minimum 72). Bereits benutzte Ziele werden übersprungen.
- Kein Ziel: Mario bleibt an der Eintrittsstelle (Steigbewegung
  zurückgenommen), die Kachelspalte wird für den Level gesperrt.
- Nach dem Sprung normaler Fall (`vIdx 0`, `vy 3`, `fallAktiv`).
- Landekontrolle: kein Boden binnen 90 Bildern → Sprung zurücknehmen,
  Spalte sperren. Stirbt Mario kurz nach einer Tür, wird die Spalte gesperrt.
- `K.state().tuer` zeigt `tot/sperre/wache/gesperrt/benutzt` für Messungen.

**Nachher gemessen:**

```
L5  2 Türen, 0 Wiederholungen, y 509 Körper $60, landet (532 / 660), maxX 515
L6  1 Tür,   0 Wiederholungen, y 477 Körper $60, landet 484,          maxX 3181
L32 1 Tür,   0 Wiederholungen, kein Boden -> Spalte gesperrt, kein
    Dauerlauf mehr (vorher 8× dieselbe Tür), Ende (381,781)
L1/L3 unverändert (keine Tür, L3 weiter nur Röhrenmarke)
```

Offen: In L5 fällt Mario nach dem Bildwechsel wieder auf die untere Ebene
zurück (ein Bild je Level); die Tür bringt dort also keinen Höhengewinn.

## Phase 71: L32 länger abgespielt (Messung, 1.25.3 unverändert)

Werkzeug `arbeit/temp/mario16/l32_lauf.js`: Level 32 laden, 12000 Bilder
rechts + rennen, Sprung an Wand oder Lücke (Bodenprobe x+26/x+30, y+52).
Protokoll je Tür: Bild, Eintritt, Ziel, Körperkacheln, Landung, `boden`.

**Ergebnis L32 (Nachbau):**

```
Türen            1        (Bild 222, Eintritt x 308 / y 213)
Körper           $60 $60 $60   frei
Landung          nein     -> Spalte 19 gesperrt, 0 Wiederholungen
Neustarts        26       (Absturz bei x 382…499, y 781)
maxX             499      (Start x 40)
Ende             (299,144), kein sieg
```

Verlauf (Bild, x, y, maxX, boden): 0 → (40,148) · 1000 (144,145) · 2000
(263,79) · 3000 (353,348) · 4000 (447,627) · 5000 (41,148) Neustart ·
9000 (460,672) · 10000 (48,148) · 11000 (178,100). Er läuft also immer
dieselbe Strecke bis unter x 500, fällt dort in die Tiefe und beginnt neu –
**kein Vorwärtskommen**, aber auch **keine Türschleife** mehr (1 Tür, dann
gesperrt).

**Warum die 330 `$50` kein Landeziel hergeben:** sie liegen alle in der
**Bodenreihe y 256** des unteren Abschnitts (Raster 256×48 ausgelesen: 330×
`$50`, 19× `$51`; Zeile y 256 von x 160 bis 272 durchgehend `50 50 50 51 50 …`).
Über der Tür ist damit 216 px lang nichts, worauf Mario stehen könnte.

**Gegenmessung im Original** (`temp/phase59/l32_tuer.py`, L32.state, 2400
Bilder, rechts + B, A im Takt):

```
Bild 241  Mario (322,264)  $A20D 50  $A224 FF  $A460 0F   -> Tür
Bild 345  Mario (322, 32)                            y 264 -> 32 = 232 px
Bild 814  Mario (322, 47)   $A224 00                 (oben angekommen)
Bild 1085 Mario (406,466)   $A224 0F                 (andere Türart)
maxX 410, Ende (337,484)
```

Das Original löst die Tür also auf derselben `$50`-Bodenreihe aus (unser
Zweig ist damit richtig) und **hebt Mario 232 px** – ohne Bodenprüfung; der
Nachbau hebt 216 px (72 + 144) und lehnt Ziele über y 96 ab. Deshalb bleibt
in L32 jede Tür ohne Landung. Offen: Sprunghöhe auf 232 px und die
Kamera-/Zielgrenze (y 96) an das Original anpassen.

## Phase 72: Türsprung 232 px, Ziele bis zur Rasteroberkante (1.25.4)

**Änderung** (Originalmessung Phase 71: L32 y 264 → 32 = 232 px):

- Sprungkandidaten `±160` statt `±144`; mit den 12 Steigbildern (71 px) sind
  das **231 px**.
- Zielgrenze `y >= 96` entfällt: Ziele sind **bis y 0** (Rasteroberkante)
  erlaubt, wie im Original (dort y 32 ohne Bodenprüfung).
- Kamera-Untergrenze von 72 auf **0**, damit das Bild bei hohen Zielen
  mitgeht (Mario stand bei y 29, Kamera 0).

**Gemessen** (`tuer_land.js`, je 3000 Bilder; L32 zusätzlich `l32_lauf.js`,
12000 Bilder mit Sprung-Bot):

```
L5   2 Türen, 0 Wiederholungen, landet y 532 / 660,  maxX  515   (unverändert)
L6   1 Tür,   0 Wiederholungen, landet y 484,         maxX 3181   (unverändert)
L32 12 Türen, 6 Wiederholungen, landet y 132 / 68 / 68 / 68 / 84,
     maxX 1353 (vorher 499), Ende (1273,545)
L32 12000 Bilder: 11 Türen, 4 Wiederholungen, 21 Neustarts, maxX 1643
     (vorher 499), Ende (435,597), Verlauf 1000 → x 1002, 3000 → maxX 1643
```

Die L32-Türen setzen Mario jetzt auf **y 29** (BildY 29, Körper `$72 $72 $72`
= frei) und er landet 20–25 Bilder später auf y 68 bzw. 132 – genau das
Verhalten des Originals (hoch, dann fallen). Die Wiederholungen entstehen
erst nach einem Neustart (derselbe Abschnitt, nächstes freies Ziel).

**Weiter offen:** zwei Türstellen ohne Ziel (x 1221 und 1313; Körperprobe
`$6e/$60`, danach gesperrt), und die 4 Wiederholungen im 12000-Bilder-Lauf
liegen sämtlich nach Neustarts.

## Phase 73: `$50`/`$51` sind fester Boden (1.25.5)

**Beleg aus dem Original** (PyBoy L32.state): Mario steht auf der `$50`-Reihe
(Bild 241–340: y 264 → 239 → 273, über 100 Bilder im Band 239…273), während
`$A224 = FF` die Tür auslöst. Eine Reihe, auf der man 100 Bilder steht, ist
Grund. Im Nachbau galt `fest = id < 0x48`, also fiel Mario durch die Reihe bis
y 762 (letzter Bodenkontakt Bild 1076 bei (1118,164)).

**Änderung:** `fest = id < 0x48 || id === 0x50 || id === 0x51` – die Kacheln
zählen für Bodenprobe, Landeziel und Sprungziel als Grund, bleiben aber
weiter Türkacheln (`$1BFF`-Zweig unverändert).

**Messung vorher/nachher** (`tuer_alle.js`, je 3000 Bilder, Bot rechts+rennen,
Sprung an Wand/Lücke; Türen / Wiederholungen / weiteste Stelle):

```
Level   vorher (1.25.4)      nachher (1.25.5)
L1      0 / 0 / 1636         0 / 0 / 1636
L2      0 / 0 / 1225         0 / 0 / 1225
L3      0 / 0 /  676         0 / 0 /  676
L4      0 / 0 /  435         0 / 0 /  435
L5      6 / 3 / 1331         6 / 3 / 1331
L6      0 / 0 /  337         0 / 0 /  337
L32    10 / 3 / 1643        10 / 0 / 2772   + Abschnittsende (sieg, Bild 2769)
```

Landungen L32: vorher `68, 68, 68, –, nein, 68, 68, 68, –, nein`, Ende
(1643,783); nachher `68, 68, 68, –, –, –, –, –, 116, 68`, Ende (2772,132).
Landungen L5: vorher `452, 660, 452, –, 644, 676`, nachher
`–, –, 676, –, 676, 676` (gleiche Türen, gleiche Weite 1331; `–` heißt: die
nächste Tür kam vor der Landung).

L1–L4 und L6 unverändert (keine Tür). L32 läuft damit erstmals bis zum
Abschnittsende durch, ohne eine einzige Türwiederholung.

## Phase 74: Türsprung mit dem gemessenen Takt (1.25.6)

**Originalmessung bildgenau** (`temp/phase59/tuer_takt.py`, L31 und L32,
Abweichungen je Bild identisch):

```
Bild   0   $A224 = FF, 24 Bilder keine Bewegung
Bild +25   Steigen, 24 Bilder: -3-3-3-2-2-3-2-2-2-2-1-2-1-1-1-1-1-1-0-1-0-1-0-1
           = 36 px (L31 520 -> 484, L32 264 -> 228)
Bild +49   wieder 24 Bilder still
Bild +73   Rückfall, 31 Bilder: 1-0-1-0-1-0-1-1-1-1-1-1-2-1-2-2-2-2-3-2-2-3-3-3
           3-3-3-3-3-3-3 = 57 px (L31 484 -> 541, L32 228 -> 285)
Bild +104  Bildwechsel: -253 px (541 -> 288, 285 -> 32)
```

Unter dem Strich 232 px (36 − 57 + 253). Neu in `kern.js`: Tabelle
`TUER_TAKT` (104 y-Schritte), Sprung `tuerZiel(x, y − 253, startY)`,
Landewächter von 90 auf 240 Bilder (der Fall nach dem Bildwechsel dauert
über 100 Bilder).

**Nachbau gegengemessen** (`tuer_takt_nach.js`, L31): die Schrittfolge ist
Bild für Bild identisch (`0×24`, `-3-3-3-2-2-3…`, `0×24`, `1-0-1-0…3`).

**Auswirkung** (`tuer_alle.js`, 3000 Bilder je Level, gleicher Bot):

```
Level  1.25.5 (Türen/Wied/maxX)   1.25.6
L1–L4  0 / 0 / unverändert        0 / 0 / unverändert
L5     6 / 3 / 1331               6 / 3 / 1096
L6     0 / 0 /  337               0 / 0 /  337
L31    3 / 0 / 1027               3 / 0 / 1027 (Landungen 356/420/420 gleich)
L32   10 / 0 / 2772               9 / 0 / 2181
```

Die geringeren Weiten sind kein Fehler: die Tür dauert jetzt 104 statt 12
Bilder, je Tür gehen 92 Bilder (1,5 s) verloren – bei 9–10 Türen sind das
~850 der 3000 Bilder. Die Landungen sind dieselben (L5/L32 zeigen statt
„noch offen" jetzt „nein", weil weniger Türen dazwischenkommen).

**Neue offene Frage:** In L05 löst `$A224 = FF` im Original **keine** Hebung
aus – Mario läuft weiter (Bild 124 x 229 y 693, bei +104 x 367 y 625, y sinkt
nur durch die Steigung). Der L5-Zweig im Nachbau hebt dagegen. Nächster
Schritt: prüfen, welcher Handler in L05 `$A224` setzt.

## Phase 75: Tür mit Powerup verbraucht eine Stufe (1.25.7)

**Originalmessung** (`temp/phase59/tuer_power.py`):

```
L05, Power 3:  Bild 124  A224 0F (nur ein Bild)  A460 20
               danach    A224 00, A216 3 -> 1, A217 = 128 (7F…14)
               x 229 -> 391 (Mario läuft weiter), keine Hebung
L05, Power 0 (jede Frame erzwungen, PyBoy-Einzeiler):
               Bild 124  A224 0F -> +1 FF, x bleibt 231,
               y 693 -> 689 … 657 (dieselbe Steigfolge wie L31/L32)
L31/L32:       A224 FF, A460 = 15 (= Power 0 laut $1C4E) -> Hebung 232 px
```

Der Code dazu ist `$319F`: `$A224 = 15` → ist `sCurPowerup` 0, wird daraus
255 (Hebung); ist es 1, wird daraus 0 (Stufe verbraucht), ist es ≥ 2, wird
daraus 1. In beiden Fällen setzt `$319F` **`$A217 = 128`**, und `$1C4E`
überspringt jede Tür, solange `$A217 | $A271 ≠ 0` (im Original als Zähler
7F → 5C gemessen).

**Neu in `kern.js`:** `a217` (Zähler, wird je Bild gesenkt und beim
Levelstart gelöscht), Prüfung `a217 === 0` vor jedem Türkontakt, und im
Türzweig: `mario.power > 0` → `power = power >= 2 ? 1 : 0`, `schutz = 128`,
`a217 = 128`, keine Hebung. `K.state().tuer.a217` zeigt den Zähler.

**Nachbau geprüft** (`temp/mario16/tuer_power.js`, L05):
```
ohne Powerup:  Tür START y 724 -> beendet y 493 (Hebung), Ende (515,660)
mit Pilz:      a217 128 gesetzt, power 0, keine Hebung; die nächste Tür
               hebt wieder (Mario ist klein), Ende (465,514)
```

**Regression** (`tuer_alle.js` + L31, gleicher Bot, 3000 Bilder): alle Werte
unverändert gegenüber 1.25.6 – L1–L4 0 Türen / 1636·1225·676·435, L5 6/3/1096,
L6 0/0/337, L31 3/0/1027 (Landungen 356/420/420), L32 9/0/2181.

## Phase 76: Zielkachel nur auf Körperhöhe + 32-Level-Übersicht (1.25.8)

**Warum:** `pruefeBloecke` suchte `$4A/$4B` (Ziel/Geheimziel) in einem Kasten
von y+4 bis y+44. Das Original liest die Zielkachel wie Tür und Rohr an genau
zwei Punkten (`$1EFA`, x+16 mit y+22 bzw. y+28). In L28 liegt die `$4A` in
Reihe y 480; im Original steht Mario bei y 497 (Probe 519) und berührt sie
nicht, im Nachbau traf der Kasten sie schon bei y 468.

**Neu:** `$4A/$4B` wird nur noch an den zwei Körperpunkten geprüft; Münzen
(`$48/$49`) bleiben im Kasten (die werden mit dem ganzen Körper berührt).
Gezielter Nachweis (`temp/mario16/ziel_probe.js`, L28, `K.setze`):

```
y 460: y+22/y+28 = 79, y+44 = 4A (Ziel auf Fußhöhe)  -> kein sieg
y 445: y+22 = 07,     y+44 = 79                      -> kein sieg
y 470: y+28 = 4A     (Ziel auf Körperhöhe)           -> sieg 'normal'
```

**32-Level-Übersicht** (`temp/mario16/sweep32.js`, je 2400 Bilder, gleicher
Bot; Start → weiteste Stelle, Türen, Abschnittsende):

```
L1  34/468→1636 0   L2  34/468→1225 0   L3  46/164→676 0   L4  49/468→435 0
L5  61/676→1095 6   L6  46/708→ 337 0   L7  53/212→361 0   L8  47/468→355 0
L9  55/452→ 376 0   L10 40/468→ 361 0   L11 55/724→483 0   L12 56/452→3324 1
L13 47/468→ 377 0   L14 56/468→ 311 0   L15 34/564→552 0   L16 49/468→340 0
L17 36/436→ 217 0   L18 39/180→1299 0   L19 45/442→ 115 0   L20 63/212→1160 0
L21 40/148→ 406 0   L22 41/468→ 311 0   L23 46/468→ 971 0   L24 44/468→510 0
L25 2345/724→2594 0 L26 64/468→ 213 0   L27 47/452→ 309 0   L28 51/260→1240 0 (+sieg)
L29 40/452→ 163 0   L30 54/420→2771 0   L31 34/436→1027 3   L32 40/148→1754 9
```

Abgleich vorher/nachher (Sweep 1.25.7 gegen 1.25.8): nur L20 (1160 → 1161)
und L28 (1236 → 1240) ändern sich, kein Level verliert sein Abschnittsende.
Die kurzen Weiten in L7–L17, L19, L22, L26, L27, L29 sind Bot-Abstürze, keine
gefundenen Regelfehler – dort lohnt als Nächstes eine gezielte Prüfung.

## Phase 77: Wasserphysik gegengeprüft, besserer Mess-Bot (1.25.8, kein Code)

**Neuer Mess-Bot** `temp/mario16/sweep32v2.js`: rechts + rennen, Sprung an
Wand/Lücke, alle 24 Bilder ein Hüpfer (über Gegner), im Wasser Sprung, wenn
Mario sinkt (`vy > 0`), und Stillstandserkennung über 40 Bilder. Damit:

```
Wasserlevel:  L19 115 -> 2308 px, L29 163 -> 2154 px   (vorher: Bot konnte
              nicht schwimmen)
deutlich weiter: L17 217 -> 1979, L18 1299 -> 2243, L20 1161 -> 2002,
              L25 2594 -> 2915, L26 213 -> 736, L12 3324 -> 3468
kürzer (Bot hüpft in Gegner): L1 1636 -> 540, L5 1095 -> 404, L30 2771 -> 147
```

Der Bot ist damit für Wasserlevel brauchbar, für Gegnerlevel schlechter als
der alte – beide Tabellen bleiben im README (Phase 76 = alter Bot).

**Wasserphysik L19/L29, Original gegen Nachbau** (`tuer`-Messskripte +
`temp/mario16/wasser.js`):

```
Ruhe 200 Bilder:   Original y 484,484,484,484,484   (steht still)
                   Nachbau  L19 436->452, dann 452; L29 452 (steht still)
A 40 Bilder:       Original -40 px,  Nachbau -40 px    (1 px/Bild, gleich)
danach los 40:     Original +24 px,  Nachbau +26 px
```

Schwimmzug und Sinkrate stimmen also; der Nachbau ruht nur 32 px höher.

**Ursache des Höhenunterschieds (gemessen, keine Regelabweichung):** das
Raster des Nachbaus liegt eine Reihe tiefer als die ROM-Blockmap –
`$1D` steht im Original in Reihe 30 (y 480), im Nachbau in Reihe 31 (y 496),
`$1E` 31/32, `$70` 26/27/28 gegen 27/28. Dazu kommt Marios Höhe (Nachbau
44 px bis zu den Füßen, Original 32). Zusammen 16 + 12 ≈ 28–32 px, also
genau die gemessene Differenz.

**Nächster Schritt:** L22 und L30 bleiben mit dem neuen Bot schon nach 83
bzw. 147 px stehen (Stillstand ab Bild 45 bzw. 104) – das ist mit dem alten
Bot nicht so (311 / 2771). Vor einem Regelschluss dort erst gezielt
nachmessen, ob Mario an einer Kachel hängt oder der Bot in eine Ecke springt.

## Phase 78: L22/L30-Stillstände aufgelöst (1.25.8, kein Code)

**L22 (Stillstand ab Bild 45 bei x 83):** kein Regelfehler, sondern eine
Decke. Das Raster ist um die Stelle **byte-gleich zur ROM-Blockmap**
(`$B000`, Reihen 25–33, Spalten 0–9, 90 Zellen, `temp/mario16/karte22.js`):

```
Reihe 29: 2D 60 60 60 60 60 21 22 22 22     <- $21/$22 = Decke 16 px ueber dem Boden
Reihe 30: 2C 60 60 60 60 60 60 6B 60 60
Reihe 31: 1D 1D 1D 1D 1D 1D 1D 1D 1D 1D     <- Boden
```

Mario (44 px) passt nicht durch die 16-px-Lücke und muss **oben drüber**.
Mit gleichem Tastentakt (rechts+rennen, A alle 24 Bilder für 14 Bilder,
`temp/mario16/l22_vgl.js`) stehen **beide** dort still, bis der nächste
Sprung kommt:

```
Original:  Bild 50/60/70  x 91,  y 500   -> ab Bild 96 weiter (x 99, 109 …)
Nachbau:   Bild 60/70     x 83,  y 468   -> ab Bild 80 weiter (x 89, 99 …)
```

Der 8-px-Unterschied ist der bekannte Anker-/Höhenversatz (Mario 44 px gegen
32 px), keine Kachelabweichung.

**Der weitere Lauf trennt sich an einem Gegner, nicht an der Geometrie:**
Nachbau stirbt bei Bild 254 in der Luft (x 390, y 424, `tot` 40 → 39 …),
während ein fliegender Gegner bei (408, 416) steht – Mario springt mit dem
Bot-Takt in ihn hinein (`temp/mario16/l22_tod.js`). Das Original läuft mit
demselben Takt 60 px hinterher (Bild 250: x 328 gegen 388) und trifft diesen
Gegner deshalb nicht; am Ende x 695 gegen 388. Die 40 Todesbilder sind der
in Phase 52 gemessene Wert, das Standbild ist also kein neuer Fehler.

**L30 (Stillstand bei x 147):** beim Nachmessen kein Stillstand – der Lauf
geht weiter (Bild 80 x 159, Bild 90 x 174), nur der Sprungtakt des Bots
verschiebt sich gegenüber dem Sweep.

**Ergebnis:** beide Sweep-Auffälligkeiten sind Bot-Takt, nicht Spielregel.
Kein Code geändert, Version bleibt 1.25.8.

**Nächster Schritt:** die verbleibenden kurzen Level (L7–L9, L13–L16, L21,
L24, L27, je 300–550 px, 7–10 Tode beim neuen Bot) sterben alle an Gegnern.
Dort lohnt der Vergleich der Objekttabelle `$AD00` (Art, Start-X, Tempo) je
Level, weil die Kacheln nachweislich stimmen.

## Phase 79: Leveldaten voll geprüft, Objekttempo je Art gemessen (1.25.9)

**Vollprüfung aller Level** (`temp/mario16/vollpruefung.py`): je Level das
Raster (`$B000`, 48 × 256 = 12288 Kacheln) und die Objektliste (`$AB06`,
6-Byte-Einträge: X hi/lo, Status, Y hi/lo, Art) gegen `daten.js`:

```
27 Level geprüft (L10, L14, L17, L20, L24 haben keinen State):
  Kacheln 0 von 12288 anders, Objektlisten Anzahl und Inhalt identisch.
  z. B. L7 35/35, L16 49/49, L25 48/48, L29 6/6, L32 32/32.
```

Damit sind die Leveldaten (Kacheln **und** Gegnerpositionen) für alle
prüfbaren Level byte-gleich zur ROM – die kurzen Bot-Weiten kommen also aus
Regeln/Takt, nicht aus Daten.

**Objekttempo je Art** (`temp/mario16/tempo_art.py`, alle Level, 1400 Bilder,
Slots `$AD00`, Schrittweiten gezählt):

```
Art  bewegte Bilder/Anteil  haeufigster Schritt   Level
01   413 / 0,18            1 px                  1,11,16,23,32
09   929 / 0,19            1 px                  1,12,23,26
03    85 / 0,49            3 px  -> 1,5          11,16
0E    95 / 0,49            2 px  -> 1,0          22
1F   160 / 0,27            1 px  -> 0,25         2
24    82 / 0,50            1 px  -> 0,5          21
39   127 / 0,27            1 px  -> 0,25         18
41   316 / 0,25            1 px  -> 0,25         4
4E    52 / 0,48            1 px  -> 0,5          12
53   130 / 0,23            1 px  -> 0,25         7,13
58   349 / 0,33            1 px                 3
6E/6F 159/82               2 px / 1 px          25
```

**Neu in `OBJEKT_TEMPO`** (vorher Standard 0,5 für alle unbekannten Arten):
0x03 = 1,5 · 0x0E = 1,0 · 0x1F = 0,25 · 0x39 = 0,25 · 0x41 = 0,25 ·
0x53 = 0,25. Dazu bleiben 0x01/0x09/0x22? nein: 0x01/0x09/0x22 sind 0,25
(0x22 = 34 dezimal), 0x4E/0x4D/0x58 = 1,0 (0x58 = 88) bzw. Standard.

**Abgleich (Sweep über 32 Level, gleicher Bot, 1.25.8 → 1.25.9):** nur vier
Level ändern sich, alle ohne Verlust:

```
L2  1225 -> 1236 px     L7  361 -> 372 px
L20 1161 -> 1160 px     L28 1240 -> 1241 px (+ sieg)
Türen unverändert: L5 6/3, L12 1, L31 3, L32 9 (tuer_alle.js)
```

**Grenze der Änderung (gemessen, ehrlich):** die betroffenen Arten stehen im
Bot-Lauf meist außerhalb des Spawn-Fensters (Kamera + 112), darum ist der
Effekt klein. Direkt geprüft mit gesetzter Position (`K.setze(860,468)`):
L2 Art `$1F` wird aktiv und läuft im Nachbau **−0,041 px/Bild**, das Original
`−0,196 … −0,244`. Der Nachbau hat für diese Art also noch ein eigenes
Bewegungsmuster (Anlauf, dann Stillstand) – **nächster Schritt**: Muster von
`$1F` (und `$53`, das mit gesetzter Position gar nicht aktiv wird) bildgenau
am Original aufnehmen.

## Phase 80: Art `$1F` ist ein Flieger (1.25.10)

**Messung am Original** (`temp/mario16/folge_rom.py`, zwei L02-Instanzen
x 776/y 496 und x 928/y 448, Mario laeuft rechts mit Sprungtakt):

```
Bilder 0..12   Stillstand, y = Levelhoehe, x unveraendert
Bild 13        erster Schritt: x -1, y -3   (Status 1 -> 2, Phase 0 -> 1)
Bilder 13..61  x -1 in JEDEM ZWEITEN Bild (=−0,5 px/Bild), insgesamt 25 px
               (776 -> 751), danach steht x still
y in dieser Zeit: 496, 493, 493, 491, 491, 490, 490, 488, 488, 486, 486,
               485, 485, 483, 483, 482, 482, 481, 481, 480 … 480 (16 px tief,
               10 Bilder halten) … dann dieselbe Treppe zurueck bis 496
```

Beide Instanzen zeigen dieselbe Kurve (bis auf 1 Bild Phase), also ist die
Hoehenkurve eine feste Tabelle ab dem Erscheinen, keine Zufallsbewegung.

**Warum der Nachbau abwich:** Art `$1F` lief als normaler „Laeufer“ mit
`vx` aus der Tempotabelle (0,25 nach Phase 79) und **konstantem y**. Die
gemessene Kurve ist aber 0,5 px/Bild nach 13 Bildern Anlauf, und das Sprite
taucht dabei 16 px ab. Zusaetzlich bremste die allgemeine Wandprobe den
Flieger vier Bilder lang, weil seine Kiste die Deckenkachel `$1E` traf —
das Original laeuft unter der Decke durch (Kacheln bei x 744…784:
y 464/472 = `$1E`, y 480…504 = `$6E`).

**Einbau in `kern.js`:** eigener Zweig vor dem Laeufer-Zweig, Tabelle
`F1_DIP` (61 Werte) aus der Messung, Fahrt `t1 >= 13 && t1 <= 62 && (t1 & 1)`,
keine Wandprobe. `0x1F` ist aus `OBJEKT_TEMPO` entfernt (eigener Zweig).

**Abgleich Bild fuer Bild** (L02, x 776/y 496, `K.setze(860,468)`, 130 Bilder):

```
vorher:  x -0,25 px/Bild ab Bild 0, y konstant     -> 26 px/130 Bilder
jetzt:   x identisch zum Original bis Bild 122 (einzige Abweichung: das
         Original entfernt das Objekt bei Bild 123, x dann 0)
         y identisch bis Bild 68; ab 69 taucht nur Instanz 1 ein zweites Mal
         tiefer ab (bis y 524) und verschwindet - Instanz 2 bleibt auf
         Levelhoehe. Dieses zweite Abtauchen ist noch nicht eingebaut.
```

**Regression:** Sweep 32 Level (1.25.9 → 1.25.10) – nur L2 aendert sich
(1236 → 1251 px), L7/L20/L28 um ±1 px (Bot-Takt), Tueren unveraendert
(L5 6/3, L12 1, L31 3, L32 9). `node --check` gruen.

**`$39`, `$41`, `$53` (gleiche Messung, Original):**

```
$41  L04 x 344/y 464:  18 Bilder still, dann x -1 alle 4 Bilder (0,25 px/Bild)
$53  L07 x 408/y 240:  18 Bilder still, dann x -1 alle 4 Bilder (0,25 px/Bild)
$39  L06:              im Lauf nicht erfasst (Objekt liegt ausserhalb der
                       Bot-Reichweite), steht noch aus
y bleibt bei beiden konstant (kein senkrechtes Muster).
```

Die 0,25 px/Bild stehen bei beiden schon in `OBJEKT_TEMPO`; im Nachbau
fehlt aber der 18-Bilder-Anlauf, und in den Tests mit gesetzter Position
blieben beide **inaktiv** (`$41`: 0 px in 130 Bildern, `$53`: 0,25 px) —
ihr Spawn-Fenster (Kamera+88…+112) wurde durch das Versetzen uebersprungen.
**Naechster Schritt:** Spawn-Fenster und Anlauf von `$41`/`$53` mit
normalem Anlauf (ohne `setze`) bildgenau vergleichen.

### Phase 80b: `$41` und `$53` mit normalem Anlauf (1.25.11)

**Messung am Original** mit normalem Anlauf (`folge_rom2.py`, 300 Bilder,
Objekt ab dem Erscheinen im Slot beobachtet; der Anlauf war bisher nur mit
`K.setze` gemessen worden, dabei blieben beide im Nachbau inaktiv):

```
$41  L04 x 344/y 464   0..17 still (x 344), ab Bild 18 x -1 alle 4 Bilder
                       (0,25 px/Bild) bis 319 (Bild 114..117), dann Umkehr,
                       zurueck ueber 344 hinaus, Bild 298 bei 365
                       y ueber alle 300 Bilder exakt 464
$53  L07 x 408/y 240   identisch: 18 Bilder still, dann -1 alle 4 Bilder,
                       gerade durch bis 337 (Bild ~300), keine Umkehr
                       y ueber alle 300 Bilder exakt 240
```

Damit war die bisherige Einstufung falsch: `$41` stand in der
„Vertikal“-Gruppe und hob im Nachbau mit 0,4 px/Bild nach oben, x blieb
stehen; `$53` wartete auf „Sprite im Bild“ (Kamera+80) statt auf die
gemessenen 18 Bilder.

**Einbau (`kern.js`, Zweig `o.kind === 0x41 || o.kind === 0x53` vor dem
Läufer-Zweig):** Zähler `o.f41T` (Startwert 1 im Erscheinungsbild, `t4 =
f41T − 1` = Bilder seit dem Erscheinen), ab `t4 >= 18` genau ein Schritt
alle 4 Bilder; `$41` mit Richtung `o.f41R` und Umkehr bei `x0 ∓ 25`,
`$53` gerade nach links; `y` bleibt `y0`. Die Wandprobe entfällt (beide
schweben/laufen ohne Bodenprobe, im Original y konstant).

**Abgleich Bild für Bild** (Start jeweils im Erscheinungsbild, y0 fixiert):

```
$53  61 Bilder bis zum Mariotod im Testlauf: 0 Abweichungen (x und y)
     x 408,407×4,406×4 … 397 (Bild 58..61) – wie im Original
$41  118 Bilder: x und y identisch (344 … 319, Umkehr wie im Original)
     danach friert die Objektsimulation ein, weil Mario im Testlauf stirbt
     ($A… tot 34) – das ist die Todesbehandlung des Nachbaus, nicht die
     Objektregel; das Original laesst die Objekte weiterlaufen.
```

**`$1F`, Herkunft des Index:** Der Zweig benutzt `const t1 = o.f1T - 1`.
Das ist **kein** Versatz: `o.f1T` wird vor der Benutzung hochgezählt und
steht deshalb im Erscheinungsbild schon auf 1 (`K.state()` zeigt
Erscheinungsbild 1, nächstes 2, nächstes 3 …). `t1` ist damit exakt die
Zahl der Bilder seit dem Erscheinen; Kurve und Fahrt hängen am selben
Index, deshalb beginnen sie wie im Original im gleichen Bild (13).

**Erneuter `$1F`-Abgleich nach dem Einbau** (130 Bilder, L02 x 776/y 496):
x-Abweichungen nur 123…129 (Original entfernt das Objekt bei Bild 123),
y-Abweichungen ab Bild 69 (zweites, tieferes Abtauchen von Instanz 1) —
unverändert zum Stand 1.25.10.

**Regression 1.25.10 → 1.25.11 (Sweep 32 Level):**

```
L2  1251 -> 1227   $1F/$41 im Level anders unterwegs (Bot-Pfad)
L4   435 ->  305   $41 driftet jetzt und steht Mario im Weg
L7   371 ->  373   Bot-Takt
L17  217 ->  218   Bot-Takt
L20 1161 -> 1160   Bot-Takt
L28 1240 -> 1241   Bot-Takt
Tueren unveraendert (L5 6/3, L12 1, L31 3, L32 9)
node --check kern.js / spiel.js gruen
```

**Offen:** `$39` (Level 6) liegt ausserhalb der Bot-Reichweite und ist
weiterhin nur als Tabellenwert 0,25 belegt, nicht bildgenau gemessen.

### Phase 80c: `$1F`-Phase am Erscheinungsbild, nicht am mitgezählten Zähler (1.25.12)

**Woher der Versatz kam – gemessen** (`temp/mario16/f1_respawn.js`, L02,
x 776/y 496):

```
Bild 0..129 nach dem Erscheinen:  f1T zählt 1, 2, 3 … 130, x 776 -> 751
Kamera weg (setze 1500):          Objekt verlässt den Speicher, f1T bleibt
                                  bei 130 stehen, x springt auf 776 zurück
```

Der alte Zähler lief also nur, **solange das Objekt aktiv ist**. Er ist
„aktive Bilder seit dem Erscheinen“, nicht „Bilder seit dem Erscheinen“;
nach einer Pause im Speicher (Kamera ±160) hätte er beim nächsten Erscheinen
mitten in der Kurve weitergezählt, während das Original wieder bei Bild 0
beginnt. Deshalb standen `t1 >= 13` und `t1 <= 62` als Zahlen im Zweig: sie
glichen den Zählerstand aus, statt die Phase zu benennen.

**Umbau (`kern.js`):**

```js
if (o.f1T0 == null) o.f1T0 = frame;   // Bild des Erscheinens im Spiel-Frame
const t1 = frame - o.f1T0;            // Bilder seit dem Erscheinen
if (t1 >= F1_ANLAUF && t1 < F1_ANLAUF + 2 * F1_STRECKE && (t1 & 1)) { … }

const F1_ANLAUF = F1_DIP.findIndex(v => v !== 0);  // 13, erster Tauchwert
const F1_STRECKE = 25;                             // 776 -> 751 gemessen
```

Anlauf und Fahrlänge sind damit aus der Messung abgeleitet (erster Wert der
Kurve ungleich 0, gemessene Strecke bei 1 px je zweitem Bild), nicht mehr als
13/62 eingetragen. `abmelden()` löscht `f1T0`, `f1T`, `f41T`, `f41R`, damit
jedes Erscheinen bei Bild 0 beginnt.

**Abgleich erneut Bild für Bild (L02, x 776/y 496, 130 Bilder):**

```
x-Abweichungen 7 (Bilder 123…129 – das Original entfernt das Objekt bei 123)
y-Abweichungen 59 (ab Bild 69 – zweites, tieferes Abtauchen nur bei Instanz 1)
x neu: 776×13, 775,775,774,774 … 751 ab Bild 61 – wie im Original
y neu: 496×13, 493,493,491,491,490 … – wie im Original
```

Also unverändert zum Stand 1.25.10/1.25.11, nur die Herleitung ist jetzt
kausal statt fest eingetragen.

**Gegenprobe `$41`/`$53` (der `abmelden`-Reset betrifft sie mit):**

```
$53  L07: 61 Bilder, 0 Abweichungen
$41  L04: 104 Bilder identisch (322 bei Bild 102/103), ab Bild 104 ist
     Mario im Testlauf tot (tot 40) und die Objektsimulation friert ein
```

**Regression 1.25.11 → 1.25.12 (Sweep 32 Level):** kein Level ändert sich
(L2 1227, L4 305 wie vorher); nur Bot-Takt-Rauschen L7 373→374,
L12 3324→3327, L17 218→217, L24 510→511, L28 1241→1240. Türen unverändert.
`node --check` grün.

### Phase 80d: Das zweite, tiefere Abtauchen ist ein Angriff (1.25.13)

**Frage:** Warum taucht die Instanz x 776/y 496 ab Bild 69 bis y 524 ab und
verschwindet, während x 928/y 448 auf Levelhöhe bleibt?

**Messung am Original** (`temp/mario16/f1_slot.py`, L02, Slot 3 = x 776,
unabhängig von der Art mitgeschrieben; Mario-Bild-X aus `$A227`):

```
Mario bleibt davor stehen (b417 angehalten):
   484 Bilder, y nur 480…496, Art bleibt $1F, Slot bleibt belegt – der
   16-px-Zyklus wiederholt sich (bei Index 0, 26, 52 …). Kein Sturz.

Mario läuft durch:
   y 496 -> 472 -> 460 (36 px hoch, 10 Bilder halten) -> zurück
   -> 502, 508, 514, 518, 524, dann Art 0 und Slot leer (55 Bilder ab dem
   Wechsel). Danach steht in Slot 3 ein anderes Objekt (Art $21/$33).
```

Der Auslöser ist also **Mario im Abschnitt**, nicht der Ort, nicht die Zeit
und nicht die Instanz: Instanz 2 (x 928) bleibt nur deshalb auf Levelhöhe,
weil Mario sie nie erreicht (er stirbt bzw. bleibt vorher). Damit ist auch die
Deutung aus Phase 80 korrigiert: der Unterschied lag nicht an der Instanz.

**Einbau (`kern.js`):** Tabelle `F1_ANGRIFF` (55 gemessene Offsets zur
Levelhöhe, −36 … +28), Zweig im `$1F`-Fall:

```js
if (o.f1A != null) { o.f1A++; if (o.f1A >= F1_ANGRIFF.length) { o.tot = true; }
                     else o.y = o.y0 + F1_ANGRIFF[o.f1A]; continue; }
…
if (t1 >= F1_ANLAUF + 2 * F1_STRECKE && mario.tot === 0 &&
    Math.abs(mario.x - o.x0) < 32) o.f1A = 0;
```

**Grenze der Messung:** Der genaue Abstand, ab dem der Angriff beginnt, ist
nicht bestimmt – `$A227` liefert nur Marios Bild-X (0…255 mit Überlauf), und
die Kamera-Adresse ist nicht belegt, also lässt sich daraus kein Level-X
rechnen. Die 32-px-Probe ist die Objektkistenbreite und bildet beide
Messungen ab (Mario 112 px davor: kein Bogen; Mario im Abschnitt: Bogen).
**Nächster Schritt:** Kamera-X im RAM suchen und die Schwelle nachmessen.

**Erledigt in Phase 80e** – die Annahme „`$A227` ist Marios Bild-X“ war falsch; siehe unten.

**Abgleich im Nachbau** (L02, Mario bei 790 gesetzt, Distanz 14 px):

```
B69 470, B70 466 … B76 460 (10 Bilder halten), B86 462 … B106 496,
B108 502 … B114 518, dann 524 und Slot leer
```

Also derselbe Bogen wie in der Tabelle.

**Abgleich Bild für Bild mit Mario weit weg** (`K.setze(860,468)`, Distanz
84 px > 32): unverändert – x-Abweichungen nur 123…129, y ab 69. Die
y-Abweichung ab 69 ist jetzt erklärbar: die ROM-Referenz lief mit Mario im
Abschnitt (Bogen), der Nachbau-Test nicht.

**Regression 1.25.12 → 1.25.13 (Sweep 32 Level):** L12 3327→3324 und
L32 1754→1719 sind Bot-Takt-Rauschen (beide Level haben **keine** `$1F`-
Objekte, geprüft); L2 unverändert 1227. Türen unverändert.
`node --check` grün.


## Phase 80e – `$1F`-Auslöser in Level-X gemessen (1.25.14)

**Korrektur zu 80d.** `$A227` ist nicht Marios Bild-X, sondern das Low-Byte von
Marios 16-Bit-Level-X `$A227/$A228` (little-endian). Das Paar läuft im Lauf von
34 bis 778 und passt zu Kamera + Bild-X; `$A227` allein ist `(Kamera + Bild-X)
mod 256` und springt bei 255 auf 0. Die 227 aus dem Stehen-Lauf und die 164 aus
dem Lauf-Lauf sind deshalb Level-X-Reste bei **verschiedenen Kameraständen** –
keine Bildpositionen und nicht vergleichbar.

**Kamera-X.** Absolute Kamera = Objekt-Level-X − Objekt-Bild-X, verankert über
das 2×2-Objekt-Sprite (`$1F`-Kacheln `$B0..$BD`); Beispiel Bild 450:
765 − 130 = 635 = 2·256 + 123, dazu SCX `$FF43` = 123. SCX zählt 1 px je Bild,
solange vorwärts gescrollt wird; verlässlich sind immer `$A227/$A228` (Mario)
und `$AD00/$AD01` (Objekt).

**Messreihen** (L02, Objekt `$1F` x 776/y 496; Kiste y 0…16 aus `daten.js`,
Marios Füße = `mario.y+30`):

| Lauf | Mario-Y | dx = Obj − Mario | Füße | Angriff |
|---|---|---|---|---|
| Lauf durch, Bild 484 | 463 | 19 | 493 | ja |
| B spät gelöst (K=10), Bild 507 | 463 | 23 | 493 | ja |
| Sprung am Fleck (F=468/472/480) | 463 | 6 / 0 / −9 | 493 | ja |
| Stehen (F=468…480, dx 19/14/9/6) | 468 | 19…6 | 498 | nein |
| Höhere Kante (K=0/20/30) | 420…423 | 12…23 | 450 | nein |
| Nachbau, Stehen bei x 728 | 468 | 23 | 498 | nein |
| Nachbau, Springen bei x 728 | 463 | 23 | 493 | ja |

Damit ist die 32-px-Probe widerlegt: nicht der Abstand allein löst aus, sondern
Mario muss **in der Luft** im schmalen Höhenband über der Kiste stehen. Im
Stand (Füße 498 ≥ Kistenoberkante 496) und auf der höheren Kante (Füße 450)
passiert nichts, auch bei 0…23 px Abstand; springt Mario am Fleck, löst schon
dx 6/0/−9 aus.

**Bedingung im Nachbau** (`kern.js`, Zweig `o.kind === 0x1F`):

```js
const f1dx = o.x - mario.x;              // aktuelle Objekt-X, nicht x0
const f1Fuesse = mario.y + 30;
if (t1 >= F1_ANLAUF + 2 * F1_STRECKE && mario.tot === 0 && !mario.boden &&
    f1dx >= -24 && f1dx <= 24 &&
    f1Fuesse < o.y && f1Fuesse >= o.y - 8) o.f1A = 0;
```

Das 8-px-Band ist die gemessene Trefferlage (Füße 493 bei Kante 496, also
3 px darüber) mit Zugabe für den Sprungschritt von 3 px je Bild, damit das Band
nicht übersprungen wird. Die 24 px sind der größte gemessene Trefferabstand
(23 px), gerundet auf die halbe Kistenbreite plus eine Kachel.

Ruhephase und zweite/ dritte Tauchflug: siehe Phase 80f.

**Regression 1.25.13 → 1.25.14:** Sweep 32 Level alle Werte gleich (L2 1227,
L12 3324, L32 1719); Türen: `tueren`/`wieder`/`landungen` in allen Leveln gleich,
nur die bekannte Bot-Takt-Streuung in `ende`/`tuerx` (±1…2 px, auch zwischen
1.25.11→1.25.12 und 1.25.12→1.25.13). `node --check` grün.

## Phase 80f: Ruhephasen und zweiter Tauchflug (1.25.16)

**Am Original gemessen** (ROM Rev-B, L02, Slot 3 x 776/y 496, PyBoy;
`takt.py`, `seg.py`, `lang3.py`, `spaet3.py`; Zähler `f1T` = b − 428, das Bild,
in dem das Objekt im Spiel-Frame erscheint):

| Phase | b-Bilder | Länge | x |
|---|---|---|---|
| Stillstand | 416–426 | 11 | 776 |
| Tauchflug 1 | 428–476 | 49 | 776 → 752 |
| **Ruhe 1** | 477–546 | **70** | 751 |
| Tauchflug 2 | 547–610 | 64 | 751 → 727 |
| **Ruhe 2** | 611–682 | **72** | 726 |
| Tauchflug 3 | 683–746 | 64 | 726 → 750 |
| Ruhe ohne Ende | 747…2599 | — | 750 |

Die Ruhe ist ein **fester Script-Zähler**, unabhängig von Mario: zwei Läufe mit
Mario nah (Ende 746) und weiter weg (Ende 739) liefern exakt dieselben
Phasengrenzen. Die früher notierten „7, 30, 70 Bilder“ sind keine Ruhelängen:
70 ist die Ruhe, 7 und 30 sind die Bilder, in denen Marios Sprung den Angriff
in dieser Ruhe auslöste.

Der Angriff ist **nur in der ersten Ruhe** auslösbar. In Ruhe 2 springt Mario
bei dx −20 (Füße 492) und in Ruhe 3 bei dx 13 (Füße 495) ohne Wirkung, die Art
bleibt `$1F` (b620, b780). Nach dem dritten Tauchflug bleibt der Flieger
dauerhaft auf Levelhöhe (b747…b2599 unverändert).

Der zweite und dritte Tauchflug haben **17 Bilder Vorlauf**, danach dieselbe
47-Werte-Kurve wie Tauchflug 1 ab `F1_ANLAUF`; dabei wandert x um ∓24 px.

**Code** (`kern.js`, Zweig `o.kind === 0x1F`):

```js
const F1_RUHE1 = 70, F1_RUHE2 = 72;
const F1_DIP2 = new Array(17).fill(0).concat(F1_DIP.slice(F1_ANLAUF)); // 65 Werte
const F1_E1 = F1_ANLAUF + 2 * F1_STRECKE;            // 63: Ende Tauchflug 1
const F1_T2 = F1_E1 + F1_RUHE1;                      // 133: Beginn Tauchflug 2
const F1_T3 = F1_T2 + F1_DIP2.length + F1_RUHE2;     // 270: Beginn Tauchflug 3
```

`f1Dip` ist der Index im laufenden Tauchflug (−1 = Ruhe), `f1Dir` die
Laufrichtung. In `f1Dip` 13…62 wandert x in jedem zweiten Bild um 1 px
(Tauchflug 2 nach links, Tauchflug 3 nach rechts). Der Auslöser gilt nur für
`t1 >= F1_E1 && t1 < F1_T2`.

**Nachbau-Prüfung** (headless, `K.setze(728, 468)`, f1T ab Erscheinen):
Tauchflug 1 bis y 480 (t1 31–40), x 776 → 751; Ruhe bis 132; Tauchflug 2
x 751 → 726, y 480 bei t1 168–177 (133–197); Ruhe bis 269; Tauchflug 3
x 726 → 751, y 480 bei t1 305–314 (270–334); danach y 496. Sprung in Ruhe 1
→ Angriff (f1T 72,
y 460); Sprung in Ruhe 2 (f1T 210) und nach der Kette (f1T 350) → kein Angriff
(min y bleibt 480).

**Fehler beim ersten Einbau:** Die zweite Ruhe lief bis `F1_T3 + F1_DIP2.length`,
der dritte Tauchflug startete dadurch erst bei t1 335 und las die Tabelle ab
Index 65 → `y = NaN`. Jetzt endet die Ruhe bei `t1 < F1_T3`, der dritte
Tauchflug bei `F1_T3 + F1_DIP2.length`.

**Harmlos-Korrektur (`$1F` nimmt kein Leben mehr):** Im Original stand Mario bei
dx 5 (x 746, Objekt 751) 900 Bilder und in der zweiten Ruhe bei dx −20, ohne
Treffer. Im Nachbau tötete die Box ihn beim zweiten Tauchflug (Füße 498,
Boxunterkante 496) und die Kette war im Spiel nicht erlebbar. `$1F` ist deshalb
von der Kontaktregel ausgenommen (`f1Harmlos = o.kind === 0x1F`). A/B gegen
`f1Harmlos = false`: L2 `maxX` 1227 statt 2661, sonst keine Regeländerung.

**Regression 1.25.14 → 1.25.16:** Sweep 32 Level: `maxX` in 31 Leveln gleich
(L12 3324, L32 1754, L1 1636), nur L2 1227 → 2661 (Folge der Harmlos-Korrektur:
der Bot überlebt den Flieger). L20 und L28 schwanken schon zwischen zwei Läufen
desselben Stands um 1 px (1160/1161, 1240/1241); `start`/`ende` streuen um
wenige Pixel (Rahmen-Takt des Prüfstands). Türen (L1–L6, L32): `tueren`,
`wieder`, `landungen` und `tuerx` gleich (L5 6 Türen/3 Wiederholungen,
Türen 579/644/715/579/644/579; L32 9 Türen), `maxX` gleich außer L2, `ende`
streut (L1 268 statt 285). `node --check kern.js` und `spiel.js` grün.

## Phase 81: Gegnerhöhe am Original gemessen – Versatz für `$1F`/`$20` (1.25.17)

**Spielermeldung zu 1.25.16:** „Die Schildkröten laufen immer noch in den Blöcken
rum, manche Monster fliegen über einen drüber.“

**Messung (Original, L02, `rom_yversatz2.py`):** Sprite-Oberkante und Slot-Y
wurden je Art über viele Bilder verglichen (Kamera-Y aus `$FF42`):

| Art | Teile-minDy | Original: Sprite-Top − Slot-Y | alter Versatz | neuer Versatz |
|-----|-------------|-------------------------------|---------------|----------------|
| `$20` Schildkröte | −8 | −8 (86 Bilder, ohne Abweichung) | 16 | 0 |
| `$1F` Flieger | −16 | −16 in Ruhe (111 Bilder, 0/−8 nur bei unterer Kachelzeile) | 16 | 0 |

Der pauschale +16-Anker (Phase 41, an Art 1 gemessen) gilt also nicht für alle
Arten: `$1F` und `$20` hingen damit 16 px zu tief. Folge im Nachbau: die
Schildkröte steckte mit dem Körper in der Bodenzeile, ihre Wandproben lagen
bei `y+20`/`y+28` (unter dem Boden) und die Bodenprobe bei `y+18` (Luft) – sie
sah weder Wand noch Kante und lief quer durch Blöcke und über Abgründe.

**Änderung (`kern.js`/`spiel.js`):** `Y_VERSATZ = { 0x1F: 0, 0x20: 0 }`, sonst
weiter 16. Der Wert steckt in `boxAusTeile` (Trefferbox), in `zeichneObjekt`
(Sprite) und in `K.state` (`yVersatz`). `objektProbenY` prüft bei Arten ohne
Anker im eigenen Körper (`box.y+2`, `box.y+h−2`, `box.y+max(0,h−6)`), die
alten Arten behalten `y+12`/`y+20`/`Box−4`. Ein gestampfter `$20`-Panzer
behält Versatz 0 und bekommt die Panzerbox `{-8,−16,16,16}`, damit er über dem
Boden liegt (Teile −16…0 → 480…496). Rücksetzen stellt `yVersatz(kind0)` wieder
her.

**Prüfung:** `$20` bei x 552: Original-Sprite 488…496, Nachbau jetzt 488…496
(vorher 504…512). Standbild L02: Schildkröte und Panzer stehen auf der
Bodenlinie, `$1F` taucht bei y 480 über Mario statt im Boden. `node --check`
grün.

**Regression 1.25.16 → 1.25.17** (Sweep 32 Level, `sweep32.js`): `tueren` und
`sieg` in allen Leveln gleich. `maxX` gleich außer L2 2661 → 2337 (Turtles
kollidieren jetzt an der richtigen Stelle), L12 3324 → 3327, L17 218 → 233,
L20 1160 → 1161 (schon vorher ±1 zwischen zwei Läufen), L32 1754 → 1719.
Die Level mit `$20` ändern sich dadurch erwartungsgemäß; L14 (`$1F` bei x 3048)
lief im Sweep ohne Änderung der Türzahl.

**Offen:** Für die übrigen Arten (`$21`, `$22`, `$11`, `$17`, `34` …) ist der
Anker nicht einzeln gegen das Original gemessen; sie behalten den +16-Anker.
Ebenso ist der `$1F` weiterhin harmlos (Phase 80f, Originalmessung ohne Treffer).

## Phase 82: Sprite-Anker aller Gegnerarten nachgemessen (1.25.18)

**Auftrag:** Versatz auch für die übrigen Arten (`$21`, `$22`, `$14`, `$17`, 34 …)
am Original messen und überall korrigieren, wo die Figuren zu tief sitzen.

**Messung (`rom_offset_alle.py`, 32 Level-Zustände, 17.651–40.587 Proben je
Art):** Für jede sichtbare Figur wird die OAM-Oberkante gegen Slot-Y und die
Kacheldy aus den ROM-Mapping-Tabellen gerechnet; Kamera aus `$FF42`/`$FF43`
plus 256 (an Mario und der Schildkröte geeicht):

| Art | Muster (Auszug) | Versatz | n |
|-----|------------------|---------|---|
| `$01` | Läufer | 0 | 40.587 |
| `$08` | Läufer | 0 | 2.105 |
| `$09` | Läufer | 0 | 1.256 |
| `$0A` | — | 0 | 52 |
| `$0C` | Vertikal | 0 | 2.416 |
| `$11` | Vertikal/Schweben | 0 | 414 |
| `$20` | Schildkröte | 0 | 201 |
| `$3A`, `$41`, `$47`, `$48`, `$4D`, `$53`, `$55`, `$56`, `$57`, `$5C` | div. | 0 | 7–6.662 |

**Bild-Gegenprobe L01** (`rom_L01_koopa.png`): Der Art-1-Gegner steht im
Original auf zwei Blöcken, Blockoberkante = 448 = Slot-Y, Sprite 425…449.
Die Phase-41-Zahl 441 war die **dritte** Kachelzeile, nicht die Oberkante –
deshalb der falsche +16-Anker. Mit +16 saßen **alle** Arten 16 px im Boden.

**Änderung:** `Y_VERSATZ` ist leer, ohne Eintrag gilt **0** (`yVersatz`).
`ROM_BOX` für `$01`/`$02`/`$09` wandert von `y −6` auf **`y −22`** (die Box
bleibt relativ zum Sprite an derselben Stelle), `zuPanzer` ebenso (Sonderbox
nur noch für `kind0 = $20`). `objektProbenY` behält die Probenhöhen
(Box+12/Box+20/Boxende−4), begrenzt sie aber auf den Körper – kleine Arten
hatten sie sonst unter dem Boden.

**Geprüft:** `node --check` grün; `$20` bei x 552 unverändert 488…496 wie im
Original; Art 1 in L01 Sprite 425…449 (vorher 441…465).

**Regression 1.25.17 → 1.25.18** (Sweep 32 Level): `sieg` überall gleich.
`maxX`/Türen geändert in L1 1636 → 2846, L5 1095 (6 Türen) → 438 (0), L6 337 →
613 (0 → 1 Tür), L12 3327 → 3329, L17 233 → 227, L20 1161 → 1032, L23/L24 ±1,
L27 309 → 320, L32 1719 (9 Türen) → 1347 (7). Die Gegner stehen jetzt auf
ihrer Standlinie und treffen den Prüf-Bot, der vorher durch sie hindurchlief;
L5/L32 verliert der Bot dadurch auf seinem Türweg. Das ist eine Folge der
richtigen Höhe, keine Regeländerung – von Hand zu prüfen.

**Offen:** Für Arten, die in den erreichbaren Levelabschnitten nicht gezeichnet
werden (`$14`, `$15`, `$16`, `$17`, `$21`, `$22`, `$1F`), liefert der Lauf
keine Proben; sie folgen aber derselben Tabelle (Teile-dy ohne Zusatz), und
`$1F`/`$20` waren in Phase 81 bereits mit 0 gemessen.

### Phase 82b: `$21`, `$22`, `$14`, `$15`, `$16` gezielt gemessen (1.25.18, kein Code)

**Messverfahren:** Statt nur mitzulaufen, wird der Slot der Zielart gesucht und
die Sprite-Oberkante an seiner Bildschirm-X gelesen. Die Kamera ist
seitenabhängig: `camX = SCX + 256·round((marioX − SCX)/256)` (in L02 Seite 1,
in L16 Seite 0); mit festem `SCX+256` lieferten L16/L21 keine Treffer. Die
Kacheln allein reichen nicht: `$D6/$D7` gehören auch zu `$55` (in L16 sind das
85er-Sprites, keine `$21`).

**Gemessen (Original, Treffer nur mit passender Kachel und Y-Abstand ≤ 48):**

| Art | Level | Objekt | gezeichnete Bilder | Versatz |
|-----|-------|--------|--------------------|---------|
| `$21` | L02 | x 2711, y 448 | **384** | **0** (Kacheln D6–D9) |
| `$22` | L02 | x 1447, y 435 | **70** | **0** (Kacheln DA–DF) |

Beide Arten sitzen also wie alle anderen auf `Slot-Y + Teile-dy`; keine
Korrektur nötig.

**`$14`, `$15`, `$16` – nicht als Sprite gezeichnet:** In L02, L05, L15, L16,
L18, L21, L26 und L27 wurde an den Slot-Positionen (u. a. `$14` 392/424 sowie
920/440, `$15` 424/568 sowie 472/376, `$16` 1192/136 sowie 2728/584 und
2984/40) über je 2.600 Bilder kein Sprite am Slot gefunden, auch ohne
Kachelfilter nicht. Zusätzlich fand `rom_tilescan.py` (32 Level × 2.000 Bilder,
alle OAM-Einträge) die eigenen Kacheln von `$14` (93/94) und `$15` (A3/A4) in
**keinem** Level; bei `$16` (EC/ED/EF) sind die Treffer in L02/L18 nicht
zuordenbar, weil `$18` dieselben Kacheln nutzt. Diese drei Arten haben damit
in den erreichbaren Abschnitten keinen messbaren Sprite-Anker; sie bleiben bei
0, es wird nichts geändert. Auffällig: der Nachbau zeichnet sie als Sprites –
das ist eine eigene Abweichung, die noch nicht untersucht ist.

**Werkzeuge:** `rom_arten_ziel.py` (erster Anlauf, feste Kamera),
`rom_arten_ziel2.py` (Treffer mit Kachelbezug), `rom_tilescan.py`
(Kachelvorkommen in allen Leveln); die Suche ohne Kachelfilter lief als
Inline-Skript und ist im README-Text beschrieben.

### Phase 82c: Warum der Prüf-Bot L5/L32-Türen verliert (1.25.18, kein Code)

**Frage:** Verliert der Bot die 6 Türen in L5 und 2 von 9 in L32 an einem
korrekt platzierten Gegner oder an einem zu großen Trefferkasten?

**Todesstellen nachgerechnet** (`l5_tod.js`, gleiche Bot-Logik wie `sweep32.js`,
Trefferboxen aus `teile` + `yVersatz`, Marios Kasten `x+2…x+14 / y+6…y+30`):

| Level | Bild | Mario | Gegner | Box | Überlappung |
|-------|------|-------|--------|-----|-------------|
| L5 | 261 | x 437, y 632 (Sprung) | Art `$11` x 432, y 640 | x 424…440, y 624…640 | x 1 px, y 2 px |
| L32 | 1713 | x 1347, y 98 (Sprung) | Art `$11` x 1368, y 122 | x 1360…1376, y 106…122 | x 1 px, y 2 px |

Beide Tode sind Randberührungen im Sprung; `meldungen: ["tot"]`, `modus 0`,
kein Wasser/Lava (`blockId` unter den Füßen $60).

**Box-Gegenprobe im Browser** (`L5_box.png`): Die aus den ROM-Teilen gerechnete
Box (16 × 16) liegt deckungsgleich auf der gezeichneten Figur — Art `$11` hat
keinen Animationssatz, gemalt wird genau dieser Kachelsatz (dy −16/−8, dx −8/0).
Die Box ist also **nicht** zu groß oder zu hoch.

**Ohne Sprung kommt Mario durch:** An derselben Stelle nur `right` gedrückt
(70 Bilder): L5 x 392 → 458, Leben 3 unverändert (Gegner bei 448/640); L32
x 1330 → 1386, Leben 3 unverändert (Gegner bei 1391/128). Die Figuren hängen
hoch genug, dass ein Mensch drunter durchlaufen kann; der Bot springt im festen
Takt (`sweep32.js`: alle 26 Bilder 6 Bilder Sprung) und stößt dabei mit dem
Kopf an die Unterkante.

**Fazit:** Keine Box-Korrektur. Vor Phase 82 lagen dieselben Boxen 16 px tiefer
(mit dem Sprite im Boden), deshalb flog der Bot darüber hinweg — der
Türverlust ist die Folge der richtigen Standlinie, nicht eines falschen Kastens.

### Phase 82d: Marios eigener Kasten im Original geprüft (1.25.18, kein Code)

**Frage:** Ist `x+2…x+14 / y+6…y+30` richtig, oder ist der Kasten zu hoch
angesetzt (Tode in L5/L32 waren 1–2-px-Berührungen am Kopf)?

**Was im ROM belegt ist:**

- **Objektkästen** stehen je Animationsframe in `$4737` (ab Level 10 `$4935`),
  gelesen nach Slot+19…+22. Art 1 und 9: `F3 FD FA 06` = **X −13…−3, Y −6…+6**
  (10 × 12 px) relativ zu den Slotkoordinaten (Phase 41b, erneut geprüft).
- **Marios Vergleichskoordinate** ist `$A23B` (`sMarioScreenY`). Live gemessen
  (L01, Bild 551): Mario Y 454, `SCY` 448 → `$A23B = 104 = Y − SCY + 98`. Die
  Formel ist **linear in Y**; es wird also Marios gespeichertes Y verglichen,
  ohne +6- oder +30-Versatz.
- **Stampferfenster:** `$A244 = sMarioScreenY − Boxoberkante`, Bedingung
  `CP $0C` (Stomp nur bei weniger als 12 px Abstand), Korrektur danach
  `Y −= $A244 + 5`. Die Konstante 5 entspricht dem Sprite-Start bei `y+6`.

**Messung am Kontakt (Original, PyBoy, L01):**

| Bild | Mario | Objekt Art 1 | Ereignis |
|------|-------|--------------|----------|
| 550 | x 592, y 457 | Slot-Y 448 (Kasten 442…454) | kein Kontakt |
| 551 | x 593, y 454 | Kasten 442…454 | **Art 01 → 02**, `$A201` 2B → 18 (Sprung neu) |

Mario löst den Kontakt also schon aus, wenn seine **Oberkante (Y) die Unterkante
des Gegnerkastens berührt** — bei 0–3 px Überlappung am Kopf. Dieselbe
Größenordnung (1–2 px) hat der Nachbau in L5/L32. Die Kopfsberührung ist damit
im Original genauso ein Treffer wie im Nachbau; der Nachbau ist mit `y+6` sogar
**6 px großzügiger** als die ROM-Referenz `Y`.

**Was sich nicht messen ließ:** Die exakten Zahlenwerte von Marios eigenem
Kasten (Breite/Höhe als 4-Byte-Box) stehen nicht in `$4737` — das ist die
Objekt-Tabelle. Die Kollisionsroutine selbst liegt im nicht disassemblierten
Bereich (`main.asm` der öffentlichen Disassembly hat dort `INCBIN`; 583
Blindstellen), und direkte Slot-Schreibversuche im Emulator werden vom
Objekt-Update überschrieben. Deshalb bleibt es bei der Sprite-Ausdehnung.

**Ergebnis:** Keine Änderung. Die 1–2-px-Kopftreffer in L5/L32 sind auch im
Original Treffer; ein kleinerer/ tieferer Kasten wäre keine Angleichung an das
Original, sondern eine Erleichterung.

### Phase 82e: Prüf-Bot meidet schwebende Gegner (Sweep-Werkzeug, 1.25.18)

**Umbau in `temp/mario16/sweep32.js`** (nur Prüf-Werkzeug, kein Spielcode):
Vor jedem Sprung prüft der Bot, ob ein Gegner im Sprungfenster über Mario
hängt — Kasten `bx0` höchstens 34 px voraus (nicht hinter ihm) und Unterkante
höchstens 44 px über Marios Oberkante (`y+6`). Stampfbare/neutrale Arten
(1/2/9/10/34/77) zählen nicht, auf sie springt der Bot absichtlich. Trifft es
zu, hält er den Sprung bis zu **8 Bilder** zurück und läuft drunter durch.

**Warum 8 Bilder:** gemessen an L5/L15/L30/L32 mit 4, 8, 10, 12, 16, 40
Bildern und Vorausschauen 34/44/56/72 px. 40 Bilder holen L5 zwar auf 9 Türen,
reißen aber L30 von 2771 auf 467 px (Sprung an der Klippe verschoben). 8
Bilder ist der einzige Wert, bei dem L5 seine Türen behält und L30/L15
unverändert bleiben.

**Sweep 32 Level × 2400 Bilder (alt = fester Takt, neu = mit Ausweicher):**

| Level | alt Türen/maxX | neu Türen/maxX | Ausweichungen |
|---|---|---|---|
| L5 | 0 / 438 | **6 / 1035** | 21 |
| L12 | 1 / 3327 | 1 / 3324 | 0 |
| L27 | 0 / 320 | 0 / 328 | 70 |
| L32 | 7 / 1348 | 7 / 1347 | 0 |
| alle übrigen | — | **unverändert** (u. a. L1 0/2839, L15 0/552, L30 0/2771) | |

Summe Türen 12 → 18. Die L5-Türen sind damit zurück (vorher alle sechs
verloren), L32 bleibt bei 7.

**L32 weiter offen, Ursache gemessen:** Der Bot stirbt dort nicht im Sprung,
sondern im **Fall**: ab Bild 1743 fällt er 21 Bilder lang von y 29 auf 95 und
treibt dabei von x 1313 auf 1346 in den `$11` bei x 1368 (Kasten 1360…1376,
y 105…121). Eine Sprung-Sperre hilft dagegen nicht; ein zusätzliches Bremsen
im Fall (Rechts loslassen) brachte L32 auf 8 Türen, kostete aber L5 (9 → 4)
und L1 (2839 → 2154) und wurde deshalb nicht eingebaut.
