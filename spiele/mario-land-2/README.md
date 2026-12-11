# Super Mario Land 2 – 6 Golden Coins (Nachbau)


Einzelspieler-Nachbau mit 32 Leveln und sieben geheimen Ausgängen, gebaut nach der
ROM-Rekonstruktion (Phasen 7–11). Läuft komplett lokal, ohne Server, ohne Netz.

Stand: **Version 1.25.63** (Phase 163: Musik und Effekte getrennt wie im Original,
Stern ist ein Musikzustand; Phase 162: Objekte verschwinden nicht mehr, wenn sie
aus dem Bild laufen; Phase 161: Level 1 spielbar gemacht - Rueckwurf beim Linkslauf,
Stampfsprung, Glocke, verschwindende Items, Koopa-Seitenkontakt; Phase 160: Sound-Zuordnung nach den ROM-Wuenschen korrigiert;
Phase 158: Rauschkanal aus NR42/NR43;
Phase 157: Kamera im Browser gemessen, Panzer-
Ablauf geprüft, Hitboxen abgesichert, Testfehler behoben; Phase 156: drei Spielfehler behoben – Panzer als Item,
Hitbox von Art 9, Kamera beim Rueckwaertslaufen; Phase 127: echter großer Mario, Art-21-Herz aufnehmbar;
Phase 128: ganzzahliger Bildmaßstab gegen das Zittern beim Scrollen;
Phase 129: Maßstab zählt Gerätepixel, auch bei Windows-Skalierung 125/150 %;
Phase 130: Zeitablauf tötet; Phase 131: alle Ausgänge geprüft; Phase 132: Bosse in den sieben Bossleveln;
Phase 133: Piranha- und Kanonen-Geschosse; Phase 134: ROM-Ton 17 beim Schuss;
Phase 135: Schwebeobjekte gemessen; Phase 136: Ton 17 aus der ROM).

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

## Phase 163: Musik und Effekte getrennt (1.25.63)

Sicherung vorher: `arbeit/temp/phase163/sicherung/`. Grundlage ist das
Disassembly (`temp/marioland2-disasm/main.asm`) und der ROM selbst, nicht der
Klangvergleich.

**Was das Original macht (gelesen, nicht gehoert):**

* Zwei getrennte Wunschbytes: **`$A468` = Musik** (0…$2A, `$FF` = Stille) und
  **`$A460` = Effekt** (einmalig). `_UpdateSound` ($10030, Bank 4) verzweigt
  getrennt: `$10044` liest `$A468`, `$100DE` den Effekt. Ein Effekt kann die
  Musik also nicht starten, wechseln oder loeschen.
* `StartMusic` ($1145A) entscheidet ueber das Tempo: Wuensche 2, 3, $0C, $0F,
  $18 laufen normal, Wunsch $09 schnell (`sFastMusic` = $A50D). Das ist die
  Musik bei knapper Zeit (Timer < $11 s, `$5DB4`).
* **Der Stern ist Musik.** Bank 0 `$3488`, Item-Typ 4: `$A271/$A272 = $0440`
  (1088 Bilder = 18,1 s) und Musikwunsch 4. Kein Effekt.
* **Rueckweg von selbst:** `$5D25` prueft den Zaehler `$A271/$A272` in jedem
  Bild; ist er 0 und laeuft nicht gerade die Schnellmusik, wird die
  Gebietsmusik `$A292` erneut angefordert.
* Levelende und Boss sind ebenfalls Musikwuensche (12, 24, 26, 30 …), kein
  Effekt; der Tod schreibt gar kein `$A460`.

**Der Fehler im Nachbau:** `KLANG.stern` spielte die 44 Aufrufe lange
Arpeggio-Spur als normalen Effekt, waehrend die Hintergrundmusik weiterlief -
genau das gemeldete „besonderer Sound als Spieleffekt“.

**Umsetzung in `spiel.js`:**

* `musikSetzen(song, bilder)` ersetzt den laufenden Musikzustand (stoppt die
  alte Spur, startet die neue), `musikBasisSetzen()` merkt sich die
  Gebietsmusik, `musikBild()` zaehlt das Zeitlimit herunter und holt danach die
  Gebietsmusik zurueck - der Weg von `$5D25`.
* `MUSIK_ZEIT = { stern: { song: 4, bilder: 1088 } }`; `musikEreignis()` laeuft
  im Bild **vor** der Effekttabelle, ein Musikereignis spielt keinen Effekt.
* `KLANG.stern` ist entfernt. Effekte (`klang`, `tonRom`, `tonSpur`) enthalten
  keinen Musikaufruf mehr.
* Levelstart setzt die Basis, das Ziel stoppt die Musik (Jingle statt
  Dauerbeschallung), der Tod haelt sie an und der Neustart setzt sie fort.
* Pruefspuren fuer Tests: `__ml2MusikZustand()`, `__ml2TonLog`,
  `__ml2MusikLog`.

**Browser (Chromium, echte Tasten, je Fall frische Seite):**

| Fall | erwartet (ROM) | gemessen |
|---|---|---|
| Start | Gebietsmusik laeuft | `basis 2, aktiv 2, laeuft true` |
| Stern | Musik wechselt auf Wunsch 4, 1088 Bilder | `aktiv 4, rest 1013`, kein Effekt `stern` |
| waehrend Stern | Effekte daneben, Musik bleibt | `sprung, stomp, sprung`, `aktiv 4, rest 900` |
| Sternende | Gebietsmusik zurueck | nach 18 s `aktiv 2, rest 0`, Wechsel 2→4→2 |
| Sprung/Muenze/Gegner/Panzer | nur Effekte | `muenze, stomp, treffer, panzer`, Musik 2 durchgehend |
| Levelabschluss | Musik aus, Jingle | `sieg normal`, `laeuft false`, Ton `ziel` |

3 von 3 Faellen ok, keine Seitenfehler. Phase 160 (14/14), 161 (8/8) und 162
(4/4) bleiben gruen; in Phase 160 ist `stern` jetzt ohne Effekt.

**Tests:** neu `pruefung163.js` 16 (Stern ist Musik, 1088 = `STERN_DAUER`,
Effekte ohne Musikaufruf, Reihenfolge im Bild, Daten vorhanden);
`pruefung160.js` 40. Cache-Stempel `spiel.js?v=176`.

**Offen:** Die Notendaten des Sterns sind nicht aus dem ROM geholt - der
Nachbau spielt fuer Wunsch 4 die gemessene Song-4-Spur. Zeit und Verhalten
(Wechsel, Rueckkehr, kein Effekt) stimmen mit dem ROM ueberein; ob die Melodie
dieselbe ist, ist nicht belegt. Die Descriptor-Tabelle `$5244` (Wunsch →
Spurdaten, z. B. Wunsch 4 → `$779B`) ist noch nicht dekodiert.

## Phase 162: Nichts verschwindet beim Verlassen des Bildes (1.25.62)

Sicherung vorher: `arbeit/temp/phase162/sicherung/` (kern, spiel, html, README,
pruefung161). Phase 161 hatte nur die Items umgestellt und dabei den Kern des
Problems stehen lassen. Der Spieler hat zwei Fehler erneut gesehen: ein Panzer,
der nach dem Stampfer nach unten faellt, und eine ganze Schildkroete, die aus
dem Bild laeuft.

**Ursachen - es waren drei unabhaengige Stellen:**

1. **Die 160-px-Raeumung** ($42D5) in der Objektschleife (`kern.js`, Ende des
   Durchlaufs) rief fuer alles ausser Items `abmelden(o, true)`. Das setzt
   Byte +2 auf „verbraucht“ (2) **und** die Position auf die Leveldaten
   zurueck. Ein Koopa, der aus dem Bild lief, sprang damit auf `x0`, war
   inaktiv und wurde wegen `verbraucht` nie wieder geweckt - fuer den Spieler
   weg.
2. **Der Panzer-Zweig** loeschte mit `o.y > 800 → o.tot = true` (drei Stellen:
   Flug, Rollen, Ruhen). Ein Panzer, der in eine Luecke faellt, war damit
   geloescht, sobald er unter dem Level ankam.
3. **Die Gegnerpruefung** bei `o.y > 800` rief `abmelden(o, false)`: kein
   Verbrauch, aber Positionsreset mitten im Fall (Teleport zurueck zum
   Startpunkt, unsichtbar).

**Regel jetzt:** `einfrieren(o)` setzt nur `fern = true` und `aktiv = false` -
Position, Art, Richtung, Panzer-/Rollzustand, Animationszaehler bleiben
unveraendert. Geweckt wird am Anfang des naechsten Durchlaufs, sobald die
Kamera wieder hoechstens `FERN_WECK` (144 px) entfernt ist; dann laeuft das
Objekt genau dort weiter. Weg ist nur noch, was ein echtes Spielereignis
erledigt hat: `besiegt` (Gegner tot, Panzer umgefahren), eingesammelt
(`tot`), Geschoss-Zeit abgelaufen. `verbraucht` setzt niemand mehr.

**Gemessen (Node, `pruefung162.js`, 27 Pruefungen):**
Panzer nach dem Stampfer ueber einer Luecke faellt 354 px und liegt danach
`tot: false, fern: true, verbraucht: false`, x unveraendert auf 2911.
Rollender Panzer toetet den Koopa (der bleibt `tot`), existiert mit der Kamera
auf 2400 weiter. Koopa, dessen Kamera auf 2500 springt, steht bei x 2948
`fern`, ohne Verbrauch, `|x - x0| = 28`; bei Rueckkehr `aktiv`, x 2948 ± 4,
gleiche Richtung. Feuerblume: draussen `fern`, zurueck an derselben
Weltposition (Δ < 1 px). Aufgesammelte Blume bleibt `tot`. Nach `neu()`
schläft kein Objekt mehr, alle stehen auf `x0/y0`.

**Browser (Chromium, echte Tasten, je Fall frische Seite):**
`panzer_fall` Panzer faellt von y 448 auf 802, `tot: false, fern: true`,
x 2911 gehalten, Art 2; `koopa_laeuft` Koopa bei Bild-X 274 (Kamera 2753)
`fern` ohne Verbrauch, nach Rueckkehr `aktiv`; `panzer_rollen` Panzer rollt
2992 → 3042 → 3080 weiter, waehrend die Kamera auf 2400 steht, danach Art 2 und
3 Leben; `blume_weg` Blume aufgenommen (`power` 0 → 3, `tot: true`) und nach
Kamera vor/zurueck nicht wieder da. 4 von 4 Faellen ok, keine Seitenfehler.
Phase 161 bleibt gruen (8 von 8 Faellen).

**Nicht geloescht, aber nicht mehr erreichbar:** ein Panzer, der unter das
Level faellt (y > 800), schlaeft bei y 802 und kann nie geweckt werden - das
ist die Levelgrenze, keine Bildgrenze. Geschosse behalten ihre Lebenszeit
(`SCHUSS_LEBEN`); sie sind keine Objekte, die wieder ins Bild laufen.

**Tests:** `pruefung.js` 558, `integration.js` 18, `pruefung156.js` 18,
`pruefung157.js` 14, `pruefung159.js` 18, `pruefung160.js` 39,
`pruefung161.js` 17, neu `pruefung162.js` 27. Cache-Stempel
`kern.js?v=148`, `spiel.js?v=175`.

## Phase 161: Level 1 spielbar (1.25.61)

Sicherung vorher: `arbeit/temp/phase161/sicherung/` (kern, spiel, html, README,
pruefung160). Grundlage sind nur der aktuelle Code und Messungen am laufenden
Spiel; Phase 156-160 bleiben erhalten.

**1. Rueckwurf beim Linkslauf (Ursache gefunden).** Der „Freistoss“ `$1413`
(`mario.x += 1`) prueft die linke Kante an y+20/32/40 und schob Mario Bild fuer
Bild 1 px nach rechts, sobald seine *Brust* eine Ziegelreihe ueber ihm
beruehrte. Beim Rueckwaertslaufen unter einem Block sah das aus wie ein
Abprallen; zusaetzlich riss die Kamera-Grenze `cam.x >= x-16` das Bild um bis
zu 17 px mit. Jetzt gilt der Stoss nur am Boden und nur fuer die Beine
(y+32/y+40) - dieselbe Probe, die auch die Seitenroehre ($18A6) liest.
Gemessen (Node, 1400 Bilder rechts, 1600 links mit Spruengen): **0 Bilder mit
Rueckwaerts-Schritt** (vorher 553), Bildversatz hoechstens 2 px.
Browser (echte Tasten, 260 Bilder): groesster Bildschritt 1 px, groesster
Kamerasprung 2 px.

**2. Stampfsprung.** Er verlangte `power > 0`, kleiner Mario konnte also gar
nicht stampfen. Jetzt jede Form ausser der Karotte (Power 2, $126F). Die
Kopfprobe laeuft beim Stampfen in jedem Bild, nicht nur beim Steigen
(`mario.spin || mario.vIdx > 24`). Animation: statt Vierteldrehung um 90 Grad
klappt die Figur alle 2 Bilder um und kippt ±0,26 rad - eine schnelle Drehung
um die Hochachse. Browser: 23 Bilder `spin`, genau 1 Ziegel zerstoert
(5 -> 4 in der Reihe ueber Mario).

**3. Glocke.** Sie verschwand im Kontaktbild (`o.tot = true`) und sah damit wie
ein zerbrechender Block aus. Jetzt bleibt sie stehen, laeutet einmal
($A460=12), setzt den Wiedereinstieg und schwingt 96 Bilder aus (±3 px,
`Math.sin(schwing/7)`); nach einem Tod steht sie weiter da. Browser:
Meldung `glocke` 1x, `schwing` 50 -> 7, Wiedereinstieg gesetzt, Glocke nie weg.

**4. Items verschwanden.** Die Regel „160 px neben der Kamera = Listeneintrag
verbraucht“ (Byte +2 = 2) gilt im Original fuer Gegner (gemessen Art 1/9).
Items und Panzer wurden damit aber fuer immer geloescht - die Feuerblume war
weg, sobald sie aus dem Bild lief. Jetzt werden `klasse item/pose` und Panzer
nur abgemeldet und kommen an ihrer Levelposition wieder. Browser: Blume
`aktiv false` ausserhalb, `aktiv true` bei Rueckkehr, Position 3016 unveraendert.

**5. Koopa seitlich.** Der Seitenkontakt machte den Koopa zum Panzer und Mario
blieb unverletzt - die Schildkroete „starb“ beim Anlaufen. Jetzt kostet der
Seitenkontakt den Zustand (bzw. das Leben), der Koopa bleibt Art 1; nur der
Stampfer von oben erzeugt den Panzer. Zusatz: der Trainer (`unverwundbar`)
schaltet nur den Schaden ab, nicht den Stampfer.

**6. Zufaellige Darstellung.** Ursache war dieselbe Verbrauchsregel: ein
abgemeldetes Item war dauerhaft weg und tauchte nie wieder auf, ein Panzer
verschwand im Fall. Beides folgt jetzt demselben Weg (abmelden statt
verbrauchen). Zusaetzlich bleibt die Kamera ruhig, weil der `$1413`-Stoss im
Sprung nicht mehr laeuft.

**Browserpruefung (Chromium, echte Tasten, Level 1, je Fall frische Seite):**
Linkslauf mit Sprung 260 Bilder ohne Rueckwurf; Stampfsprung 23 Spin-Bilder und
1 Ziegel; Glocke laeutet/schwingt/bleibt; Feuerblume kommt zurueck; Koopa
seitlich: Leben 3 -> 2, Koopa bleibt Art 1; Koopa von oben: Art 2 mit
`panzer`; Panzer aufnehmen/Tragen/Werfen/Landen+Rotieren; Kamera 12 s nach
rechts und 13 s zurueck - 23 Objekte vorher und nachher an denselben
Levelpositionen. Offen: den *rollenden* Panzer im Browser ein zweites Mal
aufnehmen (Zeitfenster zu knapp; `pruefung156.js` deckt es ab).

**Tests:** `pruefung.js` 558, `integration.js` 18, `pruefung156.js` 18,
`pruefung157.js` 14, `pruefung159.js` 18, `pruefung160.js` 33, neu
`pruefung161.js` 17. Cache-Stempel `kern.js?v=147`, `spiel.js?v=173`.

## Phase 160: Sound-Zuordnung (1.25.60)

Die Effektnummern im Nachbau waren gegen das Originale vertauscht: `spiel.js`
nannte den Sprungton (ROM `$A460=1`, `$47D1`) `block` und den Blocktreffer
(`$A460=2`, `$4866`) `bump`. Damit spielte Mario beim Absprung den Blocksound,
und für das Springen gab es gar kein eigenes Ereignis.

Gemessen am laufenden Original (PyBoy, `arbeit/temp/phase160/`):

| Ereignis | `$A460` | Startadresse | Aufrufe | Tonhoehen |
|---|---|---|---|---|
| Springen | 1 | `$47D1` | 79 | 341 / 409 / 455 Hz in neuen Stufen |
| Block von unten | 2 | `$4866` | 56 | 1111, 683, 630 Hz |
| Gegner von oben | 3 | `$48E2` | 32 | 3972 Hz |
| Roehre, Tuer | 5 | `$4988` | 68 | 410 Hz |
| Schaden | 6 | `$49ED` | 9 | 1365 / 1490 Hz |
| Muenze | 7 | `$4A28` | – | – |
| Ziel erreicht | 8 | `$4AA3` | 60 | 780 -> 1260 Hz |
| Extraleben | 9 | `$4ADE` | 20 | 256 -> 189 Hz |
| Feuer | 10 | `$4B14` | – | – |
| Glocke | 12 | – | – | – |
| Stern | 13 | `$4C13` | 44 | 102 -> 4096 Hz |
| Schuss | 17 | `$4C89` | – | – |
| Panzer aufnehmen | 20 | `$4D32` | 65 | 356 -> 1214 Hz |

Der Sprung schreibt im Original `$A460=1`, der Blocktreffer `=2`, der Stomp
`=3` – geprüft im laufenden Spiel, nicht nur aus der Treibertabelle gelesen.
Den Todeseffekt gibt es im Original nicht (beim Tod schreibt das Spiel
`$A460` nicht; der Tod laeuft ueber die Musik). Fuer den Nachbau bleibt ein
kurzer fallender Dreiklang als Ersatz.

Umsetzung:

* `kern.js` meldet an den Absprungstellen `sprung` (Boden, Wasserzug).
  Der Sprungblock meldet weiter nur `block`, weil `$19F6` wie der
  Blocktreffer `$A460=2` schreibt.
* `spiel.js` hat eine zentrale Tabelle `KLANG` (Meldung -> Klang), die
  gemessenen Stufenfolgen (`STUFEN`) und Frequenzspuren (`SPUR`), und eine
  einzige Abspielstelle `klang()`. `schritt()` spielt je Bild jedes Ereignis
  genau einmal: Mehrfachmeldungen werden entdoppelt, `super` faellt weg
  (das Aufnehmen meldet schon `power`). Gleichzeitige Ereignisse blockieren
  sich nicht, weil jeder Klang eine eigene Stimme bekommt.
* Die Tonhoehen sind die im Original gelesenen Werte (ein Schritt je Bild),
  nicht neu erfunden. Die fuenf Frequenzspuren (`pilz`, `ziel`, `leben`,
  `stern`, `panzer`) stehen seit Phase 161c **zeichengenau** so in `spiel.js`,
  wie sie in `temp/phase160/hz.json` stehen (eine Frequenz je Treiberaufruf,
  36/60/20/44/65 Werte). Vorher waren sie auf ganze Hz gerundet - der
  Unterschied war hoechstens 0,5 Hz, die Werte selbst waren aber gemessen und
  nicht nachgebaut. Jede Spur in `hz.json` ist vorhanden; es fehlt keine.

Geprüft: `pruefung160.js` (seit Phase 161c 39 Pruefungen, Meldungen und Daten), danach im
echten Browser mit echten Tasten je Aktion (Sprung, Block, Muenze, Gegner von
oben, Gegner seitlich, Schaden, Pilz, Stern, Extraleben, Panzer aufnehmen und
werfen, Ziel, Kette) – 13 Faelle ohne Seitenfehler. Cache-Stempel
`kern.js?v=146`, `spiel.js?v=172`.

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

**Ersatz statt Rekonstruktion:** die Bosse in Level 6, 10, 14, 17, 20, 24,
25 (diese Level haben keinen `$4A/$4B`-Zielblock). Der Bossraum und sein
Auslöser sind im ROM nicht belegt (Phase 18); Phase 132 baut deshalb je Level
einen Boss aus der größten vorhandenen Gegnerfigur an das Levelende. Die 79
„Effekt, verschwindet“- und 7
„Reset/Metamorphose“-Objekte, 23 Objekte ohne Grafik (Arten 53, 62, 63, 81,
98, 99 – ihre Sprite-Indizes zeigen in `$C0B1/$CF11` auf ungültige Einträge;
für die geprüften Indizes 191 und 222 zeichnet das Original **nichts**,
Phase 89), die genaue Bewegung der
319 „Vertikal/Schweben“-Objekte (seit Phase 135 gemessen, siehe unten; offen
bleibt Art 63, die Absenkplattform ohne Zeichenteile) sowie Musik und
Soundeffekte.

## Schwebobjekte und Bossversuche (Phase 17)

Gemessen im Original (PyBoy, ROM Rev-B, Levelzustände aus Phase 4):

- **Art 17 und 19 stehen völlig still** – x- und y-Spanne 0 über 257 Bilder
  (Art 17 in Level 1) bzw. 355 Bilder (Art 19 in Level 12). Die bisherige
  Sinusbewegung ist dort entfernt; beide Arten bleiben auf ihrer Levelhöhe.
  *Einschränkung (Phase 99):* Das gilt nur, solange Mario weit weg ist. Läuft
  Mario vorbei, driftet der Art-17-Slot später nach rechts/unten (siehe
  Phase 99).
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
Die Bewegung der QA-Items (`K.gibItem`: 1 px/Bild fallen, dann 0,5 px/Bild
laufen) ist weiterhin ein Prüfhaken, keine Levelmechanik; die platzierten
Stern-/Herz-/Mondobjekte bleiben stehen.

### Blocksystem: $00/$01/$02/$03/$7E (Phase 90, ROM-belegt)

Quelle ist die Disassembly der Blockroutinen **$1993** (Klassifikation),
**$5960** (Slot anlegen) und **$5997** (Bildtakt) sowie die Gegenprobe in
sml2-rs (`block_bonk`, `block_update`). Diese Fassung ersetzt die
Nachbau-Zuordnungen aus Phase 33–38.

| Kachel | Zustand 0 (klein) | Zustand ≥ 1 (groß) | Kachel danach |
| --- | --- | --- | --- |
| `0x00` | Typ 2: Bild 2 `0x18`, Bild 8 zurück `0x00` | Typ 1: Bild 2 `0x60`, Slot endet Bild 40 | Ziegel bleibt bzw. zerbricht |
| `0x03` | Typ 6: Bild 2 `0x18`, Bild 8 zurück `0x03` | Typ 5: Bild 2 `0x7F`, Slot endet Bild 40 | Fragezeichenblock bleibt bzw. verbraucht |
| `0x01` | Typ 3 + Typ 4, **eine Münze**, Bild 8 `0x07` | dito | Münze |
| `0x02` | Typ 3, Bild 8 `0x07` | dito | zerbrochen |
| `0x7E` | Typ 3, Bild 8 `0x07` | dito | versteckter Block aufgedeckt |

**Wichtig:** Die Sprites **101/102** aus `$5A07` sind das **Münzenpaar**,
kein Power-up. Typ 1/5 zeichnen es für die Dauer des Slots; Typ 2/3/6 zeichnen
den hüpfenden Block (Sprite 66). **Kein Block erzeugt ein Item.** Ein
Blocktreffer läuft über den `$2F72`-Tail und aktiviert nur ein bereits im
Slot liegendes Typ-`$80`-Objekt. Diese Objekte sind **doch** in den 949
Levelobjekten enthalten: als Item-Posen der Arten 18/19/20/25 (70 Stück).
Die frühere Aussage „nicht enthalten“ war falsch; Phase 91 belegt die Kette.
Im Nachbau gibt es weiterhin **keinen Pilz, keine Blume und keine Karotte
aus Blöcken**, weil die Zuordnung Objekt → versteckender Block offen ist.

Die Aufnahme `$3451` bleibt unverändert: Art 1 = Pilz, 2 = Blume,
3 = Karotte, 4 = Stern, 5 = Extraleben. Sie gilt für platzierte Item-Objekte
und für den QS-Haken `K.gibItem`, nicht für Blocktreffer.

### Platzierte Item-Kunstbytes als echte Items (Phase 37)

Die beiden gemessenen Kunstbyte-Objekte stehen weiterhin als Items in
`daten.js`: L02 Typ `0x14` mit `0x84` (Stern), L18 Typ `0x18` mit `0x88`
(Mondphysik). Beleg: L02 nimmt mit `$A2A9=84` / `$A26C=04` auf, L18 mit
`$A2A9=88` / `$A26C=08`; `$34D9` setzt für Art 8 Bit 2 von
`sMoonPhysics` (Wert 4). Die übrigen Item-Arten 15/20/21 (`ITEM_ART`)
bleiben platzierte Herz- und Sternobjekte.

### Umsetzung und Prüfung (Phase 90)

`kern.js` hat die alten Sofort-Kacheln und die vier erfundenen
Block-Items entfernt:

- `blockTreffer(c,r,id)` bildet `$1993` ab: `0x00` → Typ 2/1,
  `0x03` → Typ 6/5, `0x01` → Typ 3 + Münze, `0x02`/`0x7E` → Typ 3.
- `blockStoss(c,r,typ)` legt nur den Slot an; `blockAnims` schreibt die
  Kachel erst bei Bild 2 und räumt bei Bild 8 (Typ 2/3/6) bzw. Bild 40
  (Typ 1/5) auf.
- `bohrerStoss` ruft dieselbe Klassifikation auf, statt vier Kacheln fest
  zu setzen.
- Die Münze aus `0x01` nutzt die 25 Höhenwerte aus `$5AE0` über 50 Bilder.
- Der Stern setzt nach `$3489` die 16-Bit-Zeit **4·256+64 = 1088 Bilder**;
  die früheren 300 waren ein Nachbau. Ein Extraleben wird bei 99 gekappt
  (`$34AF`, BCD-Inkrement).

`pruefung.js` prüft für alle 19 `0x00`- und die erreichbare `0x03`-Zelle
in Level 1 beide Zustände, die Kacheln bei Bild 2 und Bild 8/40, sowie
`0x01`, `0x7E` und die Sternzeit. Ergebnis: **263/263**. Regression Level 1–32
und der Spurtest laufen unverändert.

### Versteckte Typ-$80-Items: die vollständige Kette (Phase 91, ROM-belegt)

**1. Wo und wie werden sie angelegt?** Die Leveldaten bestehen aus 3-Byte-
Records (X, Y, Art). Die Art-ID ist zugleich der Animationsindex. Die
Item-Posen sind die Arten **18, 19, 20 und 25**; sie kommen in den 949
Objekten **70-mal** vor (18: 15, 19: 23, 20: 15, 25: 17). ROM-Handler:
18/19/25 → `$4758`, 20 → `$4755` (T1 und T2 gleich).

**2. Wie werden sie einem Block zugeordnet?** Nicht durch ein Byte, sondern
nur über die Position. Der Blockstoß legt in `$5960` einen Stoß-Slot an und
ruft am Ende **`$2F72`**. Diese Routine prüft jedes Objekt im Slot ohne
Statusflag (`+23 = 0`) gegen den Stoßpunkt:
`|dy| < $10` (16 px) und `|dx| < $14` (20 px). Bei Treffer setzt sie
`+23` Bit 5 und – nur bei Art `$80` – `$A256 = $FF`.

**3. Unter welchen Bedingungen werden sie aktiv?** `$1993` liest nach dem
Stoß `$A256`. Ist es gesetzt, gibt ein `$01`-Block **keine** Münze; das
Pose-Objekt steigt stattdessen auf: Zustand 1, alle 2 Bilder `y − 1`,
**8 px**, dann Zustand 2 (Ruhe). Die Kontaktklasse ist `Art + $70`.

**4. Welche Rolle spielen Objektlisten und Spawnroutinen?** Der Level-Record
wird erst beim Spawn in einen von 16 Slots à 32 Byte ab `$AD00` kopiert
(Aktivfenster Kamera ±`$60`, Scan ±`$70`, Lebensfenster ±`$A0`). Die Pose
wartet dort unsichtbar mit `defeat_mode = $80` und Kontakt `$80`; erst der
Stoß macht sie greifbar. Kein Spawn erzeugt das Item neu – es liegt schon
in der Liste.

**5. Wie entstehen Pilz, Blume und andere Power-ups?** Beim Einsammeln
setzt `$2DC6` aus der Kontaktklasse `$A26C = (Art + $70) & $7F = Art − 16`.
`$3451` deutet das:

| Art | `$A26C` | Wirkung |
| --- | --- | --- |
| 18 | 2 | Zustand 3 = Feuerblume |
| 19 | 3 | Zustand 2 = Karotte |
| 20 | 4 | Stern (`$A271`/`$A272`) |
| 25 | 9 | 80 Münzen (`$34F4`, BCD, Deckel 999) |

**Der versteckende Block ist eine Kachel der Karte, kein Objekt
(10.12.2026 nachgemessen).** Für alle 70 Posen steht die Blockkachel in der
Zelle **eine Reihe unter der Pose** (gleiche Spalte, `(x>>4, (y>>4)+1)`):
44-mal `$01`, 21-mal `$7E` (versteckter Block), 5-mal `$00`; zwei Reihen
tiefer steht keine (0 von 70). Die frühere Angabe „keine Blockkachel im
32-px-Umfeld“ war falsch, sie prüfte die falsche Reihe. Messung:
`arbeit/temp/pose_umfeld.js` über alle 949 Objekte aus `daten.js` und die
Rasterbytes.

**Die ROM-Kette für genau diese Kacheln:** `$1999` liest die gestoßene
Kachel aus `$A20D` und teilt sie zu – `$7E` → Typ 3 ohne Münze (`$19AE`),
`$00` → Typ 2 (`$19B2`), `$01` → Münze + Typ 3 (`$19D4`), `$03` → Typ 6/5
(`$19C3`). Im `$01`-Zweig setzt `$19D4` `$A220 = $FF`, ruft `$2C6F`
(Blockhub Typ 3) und liest `$A256`; ist es gesetzt, kehrt `$19E5` **vor** dem
Münzruf `$2C7A` zurück (`$19E4`: `fa 56 a2` – `a7` – `c0`). `$A256` setzt
allein `$2F72`/`$2FB1` (`$2FEA`: `cp $80`) für ein Objekt im Stoßfenster.
Damit ist belegt: Pose über einem `$01`-Block → keine Münze, die Pose steigt
auf.

**Prüfung:** `pruefung.js` prüft die Kachelreihe unter jeder Pose („Pose hat
Blockkachel eine Reihe tiefer“, 70/70) und setzt im Posen-Test den Block
jetzt in diese Reihe statt auf den Posenplatz. Ergebnis **467/467**.

**Geklärt im Emulator (10.12.2026): `+$12` ist bei der Pose `$80`.** In L28
(Pose Art 19 bei 232/232) liest der Slot `+$12 = $80` und `+$17 = $00` über
alle geprüften Bilder; gewöhnliche Objekte derselben und anderer Level (Art
17, 21, 24, 87, 91 in L18) haben dort `$00`. `$2FB1` überspringt Objekte mit
`+$12 = 0` und setzt `$A256` nur bei `$80`. Sto\u00df am `$01`-Block unter der
Pose (Mario x 239): `$A220 = $FF` (M\u00fcnze angefordert), `$A256 = $FF` \u2013
`$19E5` kehrt damit vor dem M\u00fcnzruf `$2C7A` zur\u00fcck. Die M\u00fcnze entf\u00e4llt
wirklich. Der Nachbau macht es jetzt genauso: `kern.js` `blockTreffer`
(0x01) l\u00e4sst die M\u00fcnze aus, wenn eine versteckte Pose im Sto\u00dfffenster
liegt (|dy| < 16, |dx| < 20). Pr\u00fcfungen: \u201e0x01 unter Pose gibt keine
Muenze\u201c und die Gegenprobe \u201e0x01 ohne Pose gibt eine Muenze\u201c (gleiche
Stelle, Pose vorher aus der Liste genommen).

### Gegnerbewegungen aus Bank 22 (Phase 2, Beginn)

Die Art-Tabelle ist aus der ROM gelesen: **`$58040` (96 Wörter)** für Level
1–10, **`$59C07` (112 Wörter)** für Level 11–32 (`$AF06`). Jede Art springt
über `rst $28` in ihre Routine. In `kern.js` ersetzt sind:

| Art | Handler | Regel (ROM) | Im Nachbau gemessen |
| --- | --- | --- | --- |
| 13 | `$58541` | Piranha: 32 px hoch (1 px/Bild), 48 Bilder offen, 32 zurück, 32 Ruhe (4 Takte je 8 Bilder); wartet, solange Mario < 24 px nah steht | 160 → 128 in 32 Bildern, 48 halten, 32 zurück, 32 Ruhe |
| 7 (L11+) | `$59E06` | Vertikalschweber: 48 px, 1 px je 2 Bilder, 16 Takte Pause, zurück | 736 → 688 in 96 Bildern, 32 halten |
| 95 (L1–10) | `$59E06` | dito | 752 → 704 in 96 Bildern |
| 25 | `$4758` | Item-Pose, steht still | y über 60 Bilder unverändert |
| 77 (L1–10) | `$59545` | Boo: steht bei Blickkontakt, verfolgt sonst mit 1 px X je 4 Bilder; Y über die 17 Werte `$59125` | Blickkontakt: x 16 Bilder konstant; weggeschaut: x wandert zum Spieler |
| 7 (L1–10) | `$584CB` | Rohr-Piranha unten: 32 Schritte `y+1`, 32 zurück, 24 Ruhe; Auslöser Abstand ≥ 24 px | 5 px in 10 Bildern (0,5 px/Bild) |
| 66 (L11+) | `$584CB` | dito; das Original hat **keinen** Levelzweig – L23/L24 laufen über denselben Handler wie L11 | L23 geprüft: 32 px ab (1 px je 2 Bilder), 32 px auf, 24 Bilder Ruhe, x fest |
| 80 (L11) | `$5A992` | 64 Schritte abwärts, 64 aufwärts, je 1 px auf geraden Bildern | umgesetzt, im Test nicht aktiv erreichbar |
| 64 (L1–10) | `$593DA` | Deckenfaller: wartet auf 48 px Nähe, fällt mit `$5B451`+1, steigt 1 px/Bild bis zur 18-px-Deckenprobe | umgesetzt, im Test nicht aktiv erreichbar |
| 67 (L1–10) | `$59487` | Ruhe 128, 15 Schritte aufwärts (`$5B4A4`), 48 Ruhe, 1 px je 2 Bilder abwärts, 64 Ruhe | umgesetzt, im Test nicht aktiv erreichbar |
| 87 (L1–10) | `$59AAD` | Blink-Drifter: 1 px X je 2 Bilder (Start links), 32-px-Bogen aus vier Legs (`$7488`/`$74A7`) | x −15 px in 30 Bildern, y +23 px |
| 95 (L11+) | `$5B28C` | Floater waagerecht: 18 Schritte à `$74A1` = 32 px, dann Fallkurve zurück, Umkehr nach jedem Leg | 32 px links in 18 Bildern, Höhe konstant |
| 40 (L5) | `$58BCB` | Vertikalplattform: 20 Bilder hoch, 20 zurück, dann 40 hoch, 40 zurück (`state ^= 7`), je 1 px/Bild; Kontakt $20 | trägt Mario in 40 Bildern 20 hoch und 20 zurück, max. 1 px Abweichung, kein Schaden |
| 41 (L5) | `$58BBA` | dito mit 44 px halber Spanne | trägt 30 px in 30 Bildern (mit QS-Kamera) |
| 47 (L16), 97 (L25) | `$58E12` | steigende Plattform: wartet, steigt auf Mario 64 px, nach dem Absteigen 16 Bilder Verzögerung, dann 1 px/Bild zurück | 47 trägt 38 px in 40 Bildern (2 Bilder Anlauf), 97 30 px (QS). Absteigen von 47: 16 Bilder still, dann 1 px/Bild 19 px zurück auf die Starthöhe, dort fest |
| 65 (L4) | `$59431` | **bleibt bei der Originalmessung aus Phase 80**: 18 Bilder still, dann 1 px je 4 Bilder, y fest, Pendeln ±25 um x0 | unverändert, Phase-80-Messung gilt |
| 66 (L4) | `$5945A` | fällt mit `$5B451` bis zum Grund, läuft dann im Körper `$582FB`/`$5831A` 1 px je 2 Bilder, dreht an Wand und Kante; Kontakt 72 | y 224 → 240, danach x 2088 → 2077 ohne Rücksprung |
| 62 (L1–10) | `$5934A` → `$5902D` | Auftauchen: Zustand 0 setzt Kontakt 0 und wählt nach `rDIV & 7` einen von acht Offsets (`$59082`/`$5908A`), dann 48 Slotbilder Zustand 3 (Sprite `$70`) und 48 Slotbilder Zustand 4 (Kontakt `$52`); danach Verfolgung: alle 4 Slotbilder Stufe ±1 in `$59125` (0…16), y um dy, x um `3−|dy|`, Blick zu Mario (`$5B3C6`) | Zustand 3 und 4 je 96 Bilder (Spielbilder), in dieser Zeit keine Bewegung; Stufe 8 → 16 in 64 Bildern, danach y +3 je 4 Bilder und x steht; alle acht Offsets einzeln geprüft. Grafik seit Phase 95 aus `$C0B1`: Zustand 3 wechselt 108/109 (8 Bilder), Zustand 4 wechselt 112/113 (4 Bilder), Box 16 × 24 |
| 65 (L11+) | `$630E` → `$5A30E` | Waagerechtläufer: Zustand 0 setzt Kontakt `$48`, blickt zu Mario, Spanne 56 und Nachladen 112; Zustand 1/2: 1 px je Slotbild, bei Spanne 0 wird 112 nachgeladen, `state ^= 3`, Flip dreht | 56 px links in 112 Bildern (0,5 px/Bild), dann 112 px zurück in 224 Bildern, dann wieder; y fest |
| 77 (L11+) | `$6773` → `$5A773` | Kanonen-Ameise: Kontakt `$4D`, Budget 24 (dann 48), 1 px je Slotbild; bei Budget 0 Zielen (Sprite `$94`, wenn Mario über der Figur, sonst `$93`) 16 Bilder, dann Schuss (Anim 78, Sprite `$91`, SFX 17), Erholung 32, danach `state ^= 3` | 24 px in 48 Bildern, Zielen 32 Bilder, Erholung 64 Bilder, dann Drehung mit Budget 48. Geschoss seit Phase 133: Sprite `$91` (6 Teile, 16 × 24), 2 px/Bild, 240 Bilder |
| 87 (L11+) | `$6A71` → `$5AA71` | Wartender Schwimmer: Kontakt `$48`, Zustand 3 mit Stufe 8, wartet auf Mario unter 32 px (nur x), dann 8 px auf und ab, 1 px je Slotbild | bei Mario 80 px weg: 40 Bilder still; bei 20 px: 8 px auf, 8 px ab, 0,5 px/Bild, endlos |
| 102 (L25) | `$6C3C` → `$5AC3C` | Fallklotz: Zustand 0 setzt Blink 16, Kontakt `$48`, Zustand 3; 3 wartet auf Mario unter 48 px; 1 fällt mit `$7488` + 1 px je Slotbild bis zur eigenen Bodenprobe (dann Zustand 2, Ton 10); 2 steigt 1 px je Slotbild bis 32 px über dem Anker eine Kachel < `$38` steht, dann zurück in 3 | wartet 40 Bilder still, fällt 81 px, steigt wieder, stoppt an der Decke und geht in Zustand 3 zurück |
| 63 (L11) | `$6258` → `$5A258` (nur Mode B); in Mode A `$59376` | **untersucht, nicht umgesetzt.** T2 ist eine Absenkplattform: Kontakt `$20`, aufgesetzt 24 px nach unten (1 px je 2 Bilder), beim Verlassen 16 Bilder Pause, dann 1 px/Bild zurück; Zustand 3 lädt den Spawn-Record neu. Das T1-Programm `$59376` ist dagegen eine Blink-Zündschnur, die nach 128 + 64 Bildern als Art 62 wiederkehrt (Kontakt `$52`, Sprite `$70`, Zähler 48); sie kommt in den Leveldaten nicht vor (Art 63 steht nur in L11) | nicht umgesetzt: Sprite 191 hat in der extrahierten Mode-B-Tabelle **keine Teile**, damit sind Trefferbox und Sichtbarkeit ohne erfundene Werte nicht belegbar. Nachtrag Phase 95: 191 ist neben 222 der **einzige** Sprite-Wert im ganzen Spiel ohne Teile; 222 gehört in L25 zu Art 98/99. **ROM-Beleg:** In der Mode-B-Tabelle `$CF11` zeigen die Einträge 191, 222 und 223 alle auf `$4201`, und dort steht als erstes Byte `$80` – die Teileliste ist also **absichtlich leer** (0 Teile). Das ist keine Lücke der Extraktion. Der Sprite hat damit im Original keinen Zeichenweg über die Teile-Tabelle; die sichtbare Plattform kommt aus Kacheln oder einer eigenen Zeichenroutine. Im Umfeld von x 776/y 656 stehen die Kacheln `$65/$66/$74`, keine davon ist in `kern.js` eine Wand. Die Plattform ist also entweder mit anderen Kacheln gezeichnet oder über einen zweiten Darstellungsweg; beides ist ohne Emulatorbild nicht belegt. Die belegte Absenkbewegung bleibt als Beschreibung stehen |

**Art 62 und der Zufall (`rDIV`).** Die Startrichtung ist das nächste freie Bit
der Slot-Maske `+31`, gesucht ab `rDIV & 7` (`$59136`). `rDIV` ist die
Hardware-Uhr; im Nachbau gibt es sie nicht. Ersatz ist `frame & 7`. An
Bildgrenzen zählt `rDIV` je Bild um 274 Schritte, also um 2 in den unteren drei
Bits – dort sind nur die geraden Richtungen 0/2/4/6 erreichbar. Der QS-Haken
`K.p62RichtungQS(n)` erzwingt für die Prüfung jede der acht Richtungen. Folge
der Unsicherheit: die Figur kann gegenüber dem Original um bis zu 44 px
versetzt auftauchen. Das bleibt offen; es betrifft nur die Lage, nicht die
Zustände.

**Phase 95: Art 102 im Rohcode.** `$6C3C` (Bank 22) trägt seine Zustandsliste
im Code: `f0 df ef 47 6c 5f 6c 65 6c 54 6c` ist `rst $28` mit `$6C47` (Zustand
0), `$6C5F` (1), `$6C65` (2) und `$6C54` (3). Zustand 0: `3e 10 e0 de` (Blink
16), `3e 48 e0 e2` (Kontakt `$48`), `3e 03 e0 df` (Zustand 3). Zustand 3:
`cd b4 74` (Abstand), `fe 30` (48), `d0` (zurück, wenn weiter weg), `3e 01 e0
df`. Zustand 1: `cd b6 75` (Sprite-Takt) und `c3 fb 53` (Sprung in den Fall
`$53FB`). Zustand 2: `cd b6 75`, `cd 90 3b` (Deckenprobe), `fa 2f af` +
`cb 57` Bit 2, dann `06 01` + `cd 2d 3d` (1 px hoch) oder `3e 03 e0 df`
(zurück in Zustand 3).   Der Nachbau in `kern.js` folgt dieser Kette 1:1,
inklusive Ton 10 beim Aufsetzen. Das Geschoss von Art 77: siehe Phase 133.

**Nachtrag zu Art 62 in Level 11+.** Die Phase-94-Annahme „dort Ruhelage“
stützt sich nur auf `OBJEKT_FEST`. Der Port von `$5A236` beschreibt den
Handler aber als **Förderband** (Kontakt `$20`, trägt einen stehenden Fahrgast
1 px je 2 Bilder nach rechts). Die Leveldaten passen dazu (Sprite 153, fünf
Teile, flache Lage). Nicht geändert, weil das Tragen waagerecht in `kern.js`
fehlt und der Sprite-Takt `$75D3` (−2/+1/+1) auf 151/152 führt – 151 hat in
der Teiletabelle keinen Eintrag. Bleibt offen.

**Grafikfehler L04 (Phase 95, Art 53/62).** Gemeldet war ein Gegner in L4, der
wie eine falsch zusammengesetzte Schnecke aussah. Ursache, in zwei Schritten
belegt:

1. **Falsche Tabelle in den Daten.** Die beiden Objekte Art 53 (x 3088) und
   Art 62 (x 3296) tragen in `daten.js` die 8-teilige Liste von Eintrag 108
   aus `$CF11` (Tabelle für Level 11–32). In Level 1–10 gilt `$C0B1`, und
   dort ist Eintrag 108 **leer** (`$4201`, erstes Byte `$80`). Alle anderen
   Objekte in L4 stimmen mit `$C0B1` überein (Art 65/116 = Kacheln 203–207,
   Art 66/118 = 208–212, Art 64/114 = 195–200) – nur diese zwei Einträge
   nicht. Die Schnecke war also das Bild aus der falschen Spielhälfte.
2. **Sprite-Wechsel fehlte.** `$5902D` (Art 53) und `$5934A` (Art 62)
   springen in denselben Körper. Zustand 3 lässt das Bild alle 8 Bilder
   zwischen 108 und 109 wechseln (108 ist leer, 109 zwei Kacheln 227), also
   blinkt die Figur beim Auftauchen. Am Ende von Zustand 3 setzt der Handler
   `$FFDB = $70` (112) bei Art 62 bzw. `$6E` (110) bei Art 53; Zustand 4
   wechselt dann alle 4 Bilder zwischen 112/113 bzw. 110/111.

**Korrektur.** `p62Koerper`/`p62Grafik` in `kern.js` setzen Sprite, Teile und
Box jetzt aus `$C0B1` (Werte wie gelesen). Der Zweig gilt für Art 53 **und**
62, steht vor dem Läufer-Zweig (Art 53 trägt in L4 das Muster „Läufer“ und
lief vorher als gewöhnlicher Läufer) und nutzt die Zeiten 48 (Art 62) bzw. 24
(Art 53) Bilder je Zustand. Die Box folgt den Teilen: Zustand 4 = 16 × 24
px, x −8, y −24.

**Sprite-Geometrie am ROM geprüft (Nachtrag).** Die Zeichenroutine liegt bei
CPU `$4000` (ROM-Datei `0xC000`) und ist der Beweis für Reihenfolge und
Bezugspunkt:

```
f0 d8 fe 02 c0   ldh a,[$FFD8]; cp 2; ret nz
cd 90 40         call $4090
21 11 4f         ld hl,$4F11        ; Mode B
fa 06 af a7 20 03  ld a,[$AF06]; and a; jr nz
21 b1 40         ld hl,$40B1        ; Mode A (Datei $C0B1)
fa 3e af a7 c0   ld a,[$AF3E]; and a; ret nz
f0 e2 fe 80 c8   ldh a,[$FFE2]; cp $80; ret z
f0 db 16 00 5f cb 23 cb 12 19  ; Sprite aus $FFDB, Zeiger = Tabelle + 2*Sprite
...  1a fe 80 c8   Teilbyte 0; $80 = Ende
     80 fe a0 30  y = $FFD9 + Byte0, verwerfen ab $A0
     1a 81 fe a8 30  x = $FFDA + Byte1, verwerfen ab $A8
     1a 22        Kachel
     1a ae 22     Attribut xor $AF2B (Flipbits des Objekts)
     2f d6 07     gespiegelt: x = 248 - Byte1
```

Damit gilt: erster Wert = **Y**, zweiter = **X**, beide relativ zur
Objektposition auf dem Bildschirm; Kachel danach, Attribut zuletzt; Ende `$80`;
Reihenfolge wie in der Liste (überlappende Teile überdecken die früheren);
Spiegelung `248 − dx` (bei diesen Sprites gleich `xmin + xmax − 8 − dx` im
Renderer). `P62_TEILE` stimmt für die Sprite 109, 110, 111, 112 und 113
Element für Element mit `$C0B1` überein (`vergleich.js`: „Alle sechs Sprites
stimmen mit der ROM überein“). Die Tabelle ist außerdem an ihrer Wirkung
geprüft: mit `$C0B1` ergeben 114 (Gesicht), 116 und 118 geschlossene Figuren,
mit `$CF11` und der L04-Kachelbank nur Bruchstücke.

**Datenursache behoben.** Die zwei falschen Liste standen in `daten.js` (L4 Art
53 x 3088 und Art 62 x 3296). Dort steht jetzt `"teile":[]` – genau das, was
`$C0B1[108]` sagt. 949 Objekte unverändert, nur die zwei Listen entfernt
(705 958 → 705 726 Byte). Der Kernel setzt die Bilder weiter zur Laufzeit, weil
Sprite 109/112 erst der Handler wählt.

**Aussehen der Figur.** Sie ist original so: In Zustand 3 zeigt 109 nur die
zwei Augenkacheln (227, eine gespiegelt), mit `$C0B1[108] = leer` dazwischen
also ein Blinken. In Zustand 4 kommen die fünf Teile 176, 185, 186, 187, 188;
das obere Teil (176) sitzt laut Tabelle bei **dx −5**, also absichtlich 3 px
neben dem 8-px-Raster (Flügel). Kein Teil wurde verschoben.

**Prüfung.** 11 neue Prüfungen: Zustand 3 zeigt nur 108/109 (leer bzw. zwei
Kacheln 227), Zustand 4 zeigt 112/113 bzw. 110/111 mit genau den fünf Teilen
aus `$C0B1`, Box 16 × 24, Art 53 steht in Zustand 3 still. Stand: **383/383**.
Sichtprüfung in L4 (Browser, Objekt bei x 3280/y 404): Zustand 3 zeigt die
kleine Zwei-Kachel-Figur, Zustand 4 die 16 × 24 hohe Figur; die Schnecke ist
weg. Bilder: `arbeit/temp/phase95/art62-l4-z3-109.png`,
`…/art62-l4-z4-112.png`, alt: `…/p95-art62-mit.png`.

**Plattformen tragen Mario (Phase 93).** `kern.js` führt 40/41/47/97 als
Klasse `plattform`: Sie schaden nicht, Mario landet auf der Oberkante der
Trefferbox, wird je Bild um dasselbe dy verschoben und behält `boden=true`.
Der Traeger wird vor der Objektschleife bestimmt (Toleranz 6 px, X-Überlappung
6…26 px). Beim Aufsetzen zählt zuerst die Plattform, dann die Kachelprobe.
Getestet sind Aufstieg, Richtungswechsel (Art 40: 20 hoch, 20 zurück),
fehlender Schaden und das Absteigen von 47 nach dem Verlassen (16 Bilder
Verzögerung, dann 1 px/Bild zurück auf die Starthöhe, dort fest). Der
Abstiegstest hält das Objekt mit `K.aktiviereQS` im Speicher, weil `$42D5`
es beim Wegsetzen sonst abräumt und auf der Levelposition neu startet.
Dasselbe gilt jetzt auch für 97 (L25, mit QS-Kamera): 16 Bilder still, dann
1 px/Bild zurück, dort fest, und ein neuer Fahrgast startet den Aufstieg
wieder. **Nicht getestet:** Herunterdrücken bei Abwärtsfahrt.

**Art 66 Start- und Folgezustand (ROM-belegt):** Der Spawn `$8CA8` legt den
Slot neu an und löscht `+9..+31`; das Zustandsbyte `+15` steht damit auf 0,
und der Handler fällt im Körper `$5B451`. Beim Aufsetzen ruft der Fallkörper
(`$5943E` für 65, `$59467` für 66) die Routine `$5B3C6` auf: Mario-X größer als Objekt-X setzt `+15 = 2`, kleiner
oder gleich setzt `+15 = 1` (dazu Sprite-Flip 0 bzw. `$20`). `kern.js` setzt
denselben Wert (`mario.x > o.x ? 2 : 1`); die frühere Annahme ist damit
belegt. Geprüft in `pruefung.js`: Zustand 1 bei Mario links (Lauf nach links)
und Zustand 2 bei Mario rechts (Lauf nach rechts).

**Prüfhaken für Prüfungen:** `K.kameraQS(x,y)` setzt die Kamera,
`K.aktiviereQS(art,nr)` holt ein Objekt in den Speicher und schützt es vor der
160-px-Räumung `$42D5`. Beide sind nur für QS; im Spiel ungenutzt. Art 41 und
97 brauchen sie, weil die Kamera-Y des Nachbaus an ihrer Levelstelle nicht
zur ROM-Lage passt (Art 41 liegt 168 px über der Kamera, Art 97 wird beim
ersten Bild mit der Startkamera abgeräumt).

**Piranha-Geschoss (Anim 14):** seit Phase 133 umgesetzt.
**Neu umgesetzt:** 62 für Level 1–10 (`$5934A`, siehe Tabelle). Für Level 11+
gelten dort andere Programme (`$5A236` für 62, `$5A258` für 63); Art 62 bleibt
dort bei der gemessenen Ruhelage (`$3E` in `OBJEKT_FEST`), Art 63 ist
untersucht, aber ohne belegbare Trefferbox nicht umgesetzt. Ebenfalls offen:
102 (`$6C3C`, Handler nicht entschlüsselt),
65 in Level 11 (`$630E`), 66 in L23/24 (`$44CB`) sowie 77 (`$6773`) und
87 (`$6A71`) in Level 11+. 64 und 67 sind umgesetzt, aber in der Prüfung
nicht aktiv erreichbar (Kamera-Y des Levels liegt über 160 px unter ihnen);
sie gelten deshalb als **nicht getestet**.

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

## Phase 45: Kontakt mit Art 9/34/77 löst die Todesfolge aus (1.20.0, berichtigt in 1.25.29)

**ROM-Beleg (Rev-B, `home.asm`):** Die Objektschleife `$2D7D` liest über
`$2EDD` das Kunstbyte `+18`. Art 9/34/77 tragen dort `0x4E`/`0x4D`; Bit 6
ist gesetzt. `$2DC6` setzt bei Kontakt Bit 4 in Slot `+23` und springt für
diese Bytes nach `$2E6F` (nicht in den Schadenszweig). `$2E8E` setzt
`$A224=15`/`$A460=20`; ohne Powerup folgt `$319F` → `$31D1` mit
`$A224=255`, `$A222=0` und **`$A201=95`**. Die Bewegung übernimmt
`$315C` mit `MarioSpeedTableDead` (`$31EF`, 96 Werte): 95…72 = 0
(24 Bilder Stillstand), 71…48 = aufwärts, 47…0 = abwärts. Die Summe ist
**36 px hoch und 36 px zurück**; das ist die Todesfolge: Art 9/34/77 kosten
ein Leben, danach beginnt das Level neu (Phase 126).

**Originalmessung (PyBoy, rechts+rennen, Bild für Bild):**

| Level | Art | Kontakt | Mario y | Todesfolge |
| --- | --- | --- | --- | --- |
| L01 | 9 | f281, x 442 | 468 → 432 → 468 | ein Leben weg |
| L12 | 77 | f164, x 288 | 452 → 416 → 452 | ein Leben weg |
| L21 | 34 | f136, x 225 | 148 → 112 → 148 | ein Leben weg |

Die frühere Spalte „Leben“ stand hier mit „5 → 5“. Der dafür gelesene Wert
(`$A2CD`) ist nicht der Lebezähler – er schwankt 0…3 und hat keinen Bezug zu
den Leben. Darum steht jetzt nur die Folge in der Tabelle.

**Einbau in `kern.js`:** Für `kind === 9 || 34 || 77` gibt es eine eigene
Näheprobe (die ROM-Box beginnt 8…12 px unter Marios Füßen) und statt
`schaden()` den Kontaktzweig (seit Phase 126 über `kontaktTod()` mit
`leben--`): `vIdx=95`, `kontakt=96`, waagerecht stehen,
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
Anheber, klein (power 0): 'tot', y 452 -> 416 (36 px), Todesfolge, ein Leben weg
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
Seitenkontakt Art 9: 'tot' (Todesfolge, ein Leben weg)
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

## Phase 83: Fehlende Gegnerbilder aus der zweiten Mapping-Tabelle (1.25.19)

**Spielermeldung:** „Gegner bewegen sich falsch oder fehlen.“ Der Verdacht ließ
sich an den Leveldaten belegen: **24 Objekte in 32 Leveln hatten `"teile":[]`**,
also gar kein Bild. Sie liefen unsichtbar mit, waren unsichtbar tödlich und
ohne Trefferbox sinnlos.

**Ursache:** Es gibt zwei Mapping-Tabellen (`$C0B1` für Level 1–10, `$CF11` für
11–32, gewählt über `$AF06`). Der Bau hat jedes Objekt nur in seiner eigenen
Tabelle aufgelöst. Ein Index darf dort aber planmäßig auf `$80` (leer) zeigen –
dann liefert die **andere** Tabelle die Teile:

| Level | Art | Index | eigene Tabelle | andere Tabelle |
| --- | --- | --- | --- | --- |
| L04 | `$35` Läufer | 108 | `$C0B1` → `$4201` = `$80` (leer) | `$CF11` → 8 Teile |
| L24 | `$35` Läufer | 49 | `$CF11` → `$4201` = `$80` (leer) | `$C0B1` → 8 Teile |

**Beleg aus dem Original (PyBoy, L04.state):** Art `$35` steht bei x 416/y 192
mit Slot+11 = 108, im Bild sichtbar als Schnecke (`orig_L04.png`). Dieselbe
Stelle im Nachbau war leer.

**Änderung (`daten.js`, Werkzeug `arbeit/temp/mario16/fuelle_gegnerbilder.py`):**
Fehlt die eigene Tabelle, wird die andere genommen. **10 Objekte** haben jetzt
ein Bild: L04 acht (`$35` fünf, `$3E` drei), L24 zwei (`$35`). **Nachtrag (Phase 89):** Von diesen 10 Bildern sind sechs
wieder entfernt – die L04-Objekte bei y 192.
Sonst keine
Änderung an Regeln, Tempo oder Kollision.

**Geprüft (Browser, 900×760):** L04 Art `$35` wird bei x 412/y 192 gezeichnet
(Schnecke, Bild `gegner4_L4_gross.png`), läuft 24,5 px in 200 Bildern; L24 Art
`$35` läuft 100 px in 200 Bildern; L04 Art `$3E` pendelt 38 px in der Höhe.
Alle 32 Level starten weiter, 30 ohne Konsolenfehler (die zwei Meldungen in L1/L2
sind ein 404 der Prüfseite `?sweep=1`, kein Spielfehler).

**Weiter offen:** 14 Objekte mit Sprite 191 (L11 acht, L13 drei) und 222 (L25
drei). Index 191 und 222 zeigen in `$CF11` beide auf `$4201` (Leer-Marke), in
`$C0B1` auf `$BB00` bzw. `$0840` (kein Zeiger). Nach Phase 89 zeichnet das
Original dafür **null** Kacheln; **Vermutung, nicht gemessen:** die „großen
runden Figuren am Himmel“ in `orig_L13.png` sind Art `$48` (Indizes 180–182).
Eine dritte Bilderquelle ist nach Zeiger und Code nicht belegt. Ihre Sprites
bleiben deshalb leer.

## Phase 84: Trefferbox der Gegner wieder auf dem Körper (1.25.20)

**Fehler:** Mario lief durch Gegner hindurch. Seit Phase 82 die Leveldaten mit
Versatz 0 gezeichnet werden (Sprite von `o.y−16` bis `o.y`), stand die
Trefferbox der Arten 1, 2 und 9 noch auf dem alten Wert `y −22…−10`. Sie lag
damit 16 px über dem Körper – in der Luft über dem Gegnerkopf.

**Messung (Browser, L01):** Art 9 steht bei x 472/y 496, sein Sprite reicht von
480 bis 496. Mit der alten Box (474…486, also oberhalb des Sprites) lief Mario
von x 412 bis 446 **durch** den Gegner, ohne Kontakt (`kontakt` blieb 0).
Mit der Box `y −6…+6` stoppt er bei **x 438–442** und bekommt die Todesfolge
(`kontakt` 96 Bilder, ein Leben weg – Art 9 kostet seit Phase 126 ein Leben).
Das ist der im Original gemessene Kontaktpunkt (L01, Art 9, **x 442**, y 468).

**Änderung in `kern.js`:** `ROM_BOX[1|2|9]` von `y:-22` auf **`y:-6`**
(ROM-Wert aus `$81CF`: X −13…−3, Y −6…+6) und dieselbe Box in `verwandle()`.
Damit liegen auch die Wandproben (`objektProbenY`) wieder im Körper statt
darüber.

**Geprüft:** Kontakt von der Seite bei x 438–442 (vorher 0), Todesfolge 96 Bilder,
ein Leben weg; alle 32 Level starten ohne Konsolenfehler. **Nicht geprüft:**
Stampfer auf Art 1/2/9 im Originalvergleich (Art 9 löst laut ROM die Todesfolge aus,
keinen Stomp) und ein Durchlauf bis zum Levelziel.

## Phase 85: Weltkarte wieder begehbar (1.25.21)

**Fehler:** Von der Weltkarte kam man nicht vom Startknoten weg. Ursache:
Knoten 0 (Hub, Level 1) hat in der ROM-Tabelle `$563A` vier leere Zeiger
(`$FFFF`), deshalb stand in `karte.js` für ihn **kein** Wegeintrag. Der
Spieler stand fest; erreichbar war nur dieser eine Knoten.

**Nachgerechnet (Knotennetz in `karte.js`):**
- vorher ab Knoten 0 erreichbar: **1 Knoten** (nur der Start).
- Ursache 2: 55 Knoten hatten gar keinen Wegeintrag, obwohl die ROM-Tabelle
  Zeiger hat.
- nachher: Wege für **alle Knoten aus der ROM-Tabelle `$563A`** neu gelesen
  (Zeiger → Bank 24, Kette bis `00`, danach Zielknoten); Knoten 0 bekommt die
  Wege von Knoten 20 (gleiche Stelle 129/322, Weg nach oben → 19).

**Geprüft (Browser, echter Tastaturweg, `karteStand`):** Start 0 → oben → 19 →
links → 1 → oben → 3 → rechts → 4 (Level 26), dann A: Level startet, Zeit
läuft (398). Vorher blieb der Knoten bei jedem Tastendruck stehen.

**Weiter offen:** Über die Karte erreichbar sind **3 von 32 Leveln** (1, 18,
26). Die anderen liegen auf acht weiteren Karten, die nur über Türen erreichbar
sind; in den Daten stehen dafür nur **vier** Türen (20→64, 53→54, 50→57,
106→108) und ein gemessener Kartenwechsel (40→28). Für alle 32 Level fehlt die
Türliste der ROM. Bis dahin führt die Levelauswahl in der Leiste unter dem Bild
in jedes Level.

## Phase 86: Tempo der ungemessenen Arten (1.25.22)

**Gemessen im Original** (PyBoy, Rev-B, Savestates L04/L11/L13, je 4000 Bilder,
Mario läuft rechts mit Sprungtakt; Slot-X = `(Byte+0 << 8) | Byte+1`, Slot-Y =
`(Byte+3 << 8) | Byte+4`, Art = Byte+5):

```
$35 (53) L04  Slot 1 x 416 / y 192   über 3768 Bilder unverändert
$3E (62) L11  Slot 1 x 312 / y 584   über 3888 Bilder unverändert
              Slot 2 x 360 / y 360   ebenso
              Slot 5 x 408 / y 376   ebenso
$50 (80) L11  Slot 4 x 408 / y 176   über 3794 Bilder unverändert
$51 (81) L13  0 von 693 Bildern bewegt
$53 (83) L07/L13  1 px in 13 % der Bilder = 0,25 px/Bild (war schon so)
$3F (63) L11  in 4000 Bildern nie im Slot (y 656 liegt unter dem Kameraband)
```

**Nachbau vorher:** `$35` und `$51` standen schon still. `$3E` und `$50` fielen
in den Zweig „Vertikal/Schweben“ ohne eigene Messung und zogen mit
`o.y += ±0,4` **kumulativ** nach oben: gemessen L11 x 312/y 584 von Bild 110 bis
184 um **31 px** (584 → 552,8), im Original bleibt y exakt 584.

**Geändert:** eigener Zweig in `kern.js` für `$3E` und `$50` → `o.y = o.y0`.
Die übrigen ungemessenen Arten behalten die alte Bewegung.

**Nicht geändert:** `$35` (`Läufer`, 0,5 px/Bild im Nachbau) und `$3F`
(keine Messung, weil die Objekte nie im sichtbaren Band standen). Für beide
fehlt weiter eine Messung im Original.

**Geprüft:** `node --check` grün; L11 400 Bilder: y-Spanne `$3E` bei x 312
vorher 37,6 → nachher 0, y-Spanne `$50` 0,4 → 0; alle 32 Level starten ohne
Konsolenfehler.
## Phase 87 (1.25.23) – Türen der Weltkarte aus der ROM

**Befund:** Die Türliste der ROM fehlte; die Karte hatte nur die vier
geratenen Türen (20→64, 53→54, 50→57, 106→108). Damit waren 3 von 32 Leveln
erreichbar (1, 18, 26).

**Gelesen (ROM Rev-B, Bank 15):**
- Leveltabelle Datei `0x3C218` (CPU `$4218`), 130 Byte, Wert + 1 = Level,
  `$FE`/`$FF` = kein Level. Stimmt **ohne Abweichung** mit `karte.js` überein.
- Verteiler 1 Datei `0x3C60B` (CPU `$460B`), 16 Knoten:
  `2/25→35`, `9/28→40`, `6/27→50`, `18→60`, `13→70`, `11/29→80`, `21→114`,
  `103→75`, `110…113`→ eigene Bildschirme 9…12.
- Verteiler 2 Datei `0x3C673` (CPU `$4673`), 11 Knoten (Rückwege):
  `35→25`, `40→28`, `45→121`, `48→122`, `64→26`, `70→30`, `74→101`,
  `80→29`, `92→100`, `116→23`.
- Jede Routine setzt Knoten `$A840` (`$47CA`) und Bildschirm `$A786`
  (`$62F7`), also Quelle, Ziel und Karte.

**Geändert (`karte.js`):** 19 neue Kanten aus diesen 22 Türen (drei Paare
waren schon vorhanden), neues Feld `tueren` mit Quelle je Tür und
`tueren_quelle`. Kanten jetzt 128. `spiel.js` blieb unverändert: `wkTore`
leitet die Türen aus den kartenübergreifenden Kanten ab, je Zielkarte eine.

**Nachweis am Knotennetz (Simulation der Spielregeln: Wege + Türen + Escape):**
- vorher: 3 von 32 Leveln (1, 18, 26), 11 Knoten
- nachher: **26 von 32 Leveln**, 79 von 130 Knoten
  (1–24, 26, 31; fehlt 25, 27, 28, 29, 30, 32)
- Beispielwege: L7 = `0|up→19|right→22|down→15|up→10|up→8|right→9|TOR→40`,
  L21 = `0|up→19|left→1|up→3|up→24|up→6|TOR→50`,
  L11 = `0|up→19|right→22|down→15|up→10|right→11|TOR→80`

**Im Browser geprüft** (Playwright, Tasten + `karteStand`), je Level mit
Neuladen: Tür 9 → Karte 1 Knoten 40 → **L7 startet**, Tür 6 → Karte 3
Knoten 50 → **L21 startet**, Tür 11 → Karte 6 Knoten 80 → **L11 startet**,
Tür 22 → Karte 2 Knoten 30 (Zone ohne Levelknoten). 0 Konsolenfehler.

**Weiter offen:** L27 (`102`), L28 (`120`), L29 (`68`), L30 (`38`),
L32 (`122`) und L25 (hat keinen Knoten). Ursache: ihre Zubringer haben in
`$563A` keine Kette (`$FFFF`), im Original läuft Mario dort frei. Im Nachbau
fehlt dafür das freie Laufen auf der Karte. Ein Versuch mit „nächster Knoten
in Druckrichtung, bis 112 px" erreichte 30 von 32, braucht aber erfundene
Wege (120 Kanten) – deshalb nicht eingebaut.
## Phase 88 (1.25.24) – „Vertikal/Schweben“-Arten im Original nachgemessen

**Auftrag:** Der kumulative Drift `o.y += ±0,4` lief noch für alle ungemessenen
Arten dieses Zweigs. Ein paar davon im Original messen und nur die belegten
Fälle eintragen.

**Umfang des Zweigs (aus `daten.js`):** 319 Objekte in 24 Arten – `$07`, `$0C`,
`$0D`, `$11`, `$12`, `$13`, `$14`, `$15`, `$19`, `$28`, `$29`, `$2F`, `$3A`,
`$3E`, `$3F`, `$40`, `$41`, `$42`, `$43`, `$50`, `$56`, `$5F`, `$61`, `$66`.
`$5E` gehört **nicht** dazu (Muster „Läufer + Verfolger“).

**Messverfahren:** PyBoy, ROM Rev-B, Savestates `Lnn.state` der 32 Level
(`pyboy`-Skript `art_spur.py` in `arbeit/temp/mario16`), rechts + Sprung alle
24 Bilder, Slot-Tabelle `$AD00 + Slot·$20` je Bild gelesen: x = +0/+1,
y = +3/+4, Art = +5. Gesucht wurden die Arten `$07 $0C $11 $12 $13 $15 $56 $61`
in den Leveln L4, L5, L6, L7, L8, L11, L16, L18, L22, L23, L25, L27, L28, L32.

**Ergebnis – steht still (x- und y-Spanne 0):**

| Art | Level (Bilder je Slot) | Probe |
|-----|------------------------|-------|
| `$11` | L11 2404, L7 1026, L8 693, L25 271 + 139, L22 152, L6 133 | x und y exakt fest |
| `$13` | L5 1155 (x 200/y 200), L23 298, L28 256 | x und y exakt fest |

Beide Arten sind im Nachbau schon ausgenommen (`o.kind !== 17/18/19/22`), der
Drift lief dort also nie. Kein Code nötig, nur der Kommentar nennt jetzt die
Messung.

**Ergebnis – `$0C` schwingt (eingetragen):** drei Stellen gemessen (L8 x 672,
y0 496; L22 x 480, y0 496; L23 x 992, y0 528). Takt: **50 Bilder Ruhe** auf
y0, dann **32 px aufwärts mit 1 px je 2 Bilder** (64 Bilder), 2 Bilder oben,
**32 px abwärts** (62 Bilder) → **Periode 176 Bilder**. Vorher lief die grobe
Sinusform (±0,4 px/Bild, Amplitude ≈ 37 px).

**Geändert (`kern.js`):** eigener Zweig für `$0C` mit diesem Takt. Der Zähler
ist ein eigenes Feld `o.f0c` (`% 176`), weil `o.animT` bei diesen Objekten bei
50 stehen bleibt. Sonst nichts.

**Gemessen, aber bewusst NICHT eingetragen (widersprüchlich):**

| Art | still | bewegt |
|-----|-------|--------|
| `$12` | L32 677 B (x 200/y 88) | L4 928 B: y 424…439, Sprung +15, dann −1 je 4 Bilder |
| `$15` | L27 906, L32 580, L18 261 + 267 (y 408) | L18 Slot 4: x 904→946, y 200→287 |
| `$56` | L16 889 (x 480/y 728) | L8 3 Slots: x 288→336, y 432→496 (2 px je 2 Bilder) |
| `$07` | — | L8 307 B: y 440…472, +1 je 2 Bilder (nur eine Stelle) |

Für diese vier fehlt eine zweite, eindeutige Stelle; sie behalten die alte
Bewegung.

**Nicht messbar:** `$3F` liegt nur in L11 ab x 776, `$5F` nur in L8 ab x 1704.
Der Messlauf (rechts + Sprung) kommt in L11 bis x 483 und in L8 bis x 499 –
beide Objekte kamen nie in den Speicher (`$4C31` erzeugt erst bei Kamera+112).

**Nicht angefasst, obwohl gemessen:** `$5E` stand in L8 (x 872, 304 Bilder)
exakt still – die Art hat aber das Muster „Läufer + Verfolger“ und läuft im
Nachbau über den Läufer-Zweig. Eine Änderung dort wäre eine eigene Messreihe.

**Geprüft:** `node --check` grün; Sweep im Browser (Playwright, `MarioLand2.
start({level})` je Level mit Neustart): **32 von 32 Leveln gestartet**, je
Objekte vorhanden, 0 Seitenfehler. Die volle Schwingung von `$0C` ist im
Nachbau **nicht** nachgestellt: das Objekt wird in L5 (x 544) nach 153 Bildern
inaktiv, solange Mario stillsteht – gemessen ist dort nur der Anstieg
704 → 679,5 mit −0,5 px/Bild (Amplitude 24,5 px im sichtbaren Fenster). Der
Takt selbst ist im Original belegt (drei Stellen), im Browser aber nicht
durchgehend beobachtet.

### Phase 88b: `$3E`/`$50` sauber ausgedrückt (1.25.24, kein Verhalten)

**Frage:** Ist der eigene Zweig für `$3E`/`$50` aus Phase 86 die einfachste
Lösung?

**Befund:** Der Zweig ist inhaltlich richtig, aber die Begründung stand mitten
im Code und die zwei Arten waren als `o.kind === 0x3E || o.kind === 0x50`
ausgeschrieben. Jetzt steht eine Tabelle `OBJEKT_FEST` neben `OBJEKT_TEMPO`
(mit den Phase-86-Zahlen), der Zweig lautet nur noch
`else if (OBJEKT_FEST[o.kind]) o.y = o.y0;`. Eine neu gemessene Art ist damit
ein Schlüssel, keine neue Bedingung.

**Warum weiter `o.y = o.y0` und nicht einfach „Drift weglassen“:** Das bloße
Auslassen (wie bei `$11`, `$12`, `$13`, `$16`) lässt y stehen, wo es gerade
ist – ein anderer Schreibzugriff im Bild verschiebt das Objekt dann dauerhaft.
Für `$3E`/`$50` ist „y ist jeden Bild wieder auf der Levelhöhe“ die Aussage der
Messung, deshalb bleibt das Setzen.

**Nicht geändert:** die Ausnahmeliste `17/18/19/22` (Arten, die schon vorher
stillstanden) und der Drift `±0,4` für alle übrigen Arten.

**Geprüft:** `node --check` grün; L11 im Browser 900 Bilder (800 davon
rechts+rennen): `$3E` bei x 312 y 584 über **182** Bilder, bei x 616 y 728 über
**612** Bilder, y-Spanne **0**; `$50` bei x 408 y 176, Spanne **0** – genau wie
in Phase 86 gemessen. 32 Start-Aufrufe ohne Fehler, 0 Seitenfehler.
Cache-Stempel `kern.js?v=116`.

## Phase 89: Sprite 191/222 zeichnen nichts (kein Verhalten)

**Frage:** Woher nehmen die 14 Objekte mit Sprite 191 (L11 acht, L13 drei) und
222 (L25 drei) ihr Bild?

**Methode:** `$FFDB` je Objekt in der Zeichenschleife abgreifen statt aus dem
Level zu lesen. L13, 900 Bilder, je Bild Slot-Tabelle `$AD00` und `$FFDB`: Der
Slot mit Art `$51` und Index 191 schreibt `$FFDB` = **191** (75 Bilder lang),
die anderen Objekte 180/181/182. Der Wert in der Schleife ist also gleich dem
Level-Wert; einen anderen Index gibt es nicht.

**Beide Indizes sind Leer-Zeiger:**

| Tabelle | Index 191 | Index 222 |
| --- | --- | --- |
| `$CF11` (Level 11–32) | `$4201` (Leer-Marke) | `$4201` |
| `$C0B1` (Level 1–10) | `$BB00` (kein Zeiger) | `$0840` (kein Zeiger) |

**Was der Zeichner malt** (OAM-Schatten `$A100`, L13, SCX 59): Bild-x des
Objekts = 376 − (59 + 256) = **61**. Im Schatten stehen genau **6**
Objekt-Sprites mit den Kacheln `B0 B1 B2 B3 B4 B7` bei x 64/72 und
y 112/120/128 – das ist die Definition von Index **182** (`$5ACC`, 6 Teile).
Mit Index **191** kommen **0** Kacheln dazu.

**Folge:** Nach Zeiger und Code gibt es keine dritte Bilderquelle. Index 191
und 222 zeigen auf dieselbe Leer-Marke, und der Zeichner schreibt dafür kein
Sprite. Die Aussage „sie werden also von eigener Codestelle gezeichnet“
(Phase 17) war falsch.

**Vermutung, nicht gemessen:** Die großen runden Figuren in `orig_L13.png`
sind Art `$48` (Indizes 180–182), nicht Art `$51`. Belegt ist nur, dass die
gezeichneten Kacheln an der Art-`$48`-Stelle liegen (siehe Nachtrag) – dass
sie die Figuren im alten Bild sind, ist daraus geschlossen, nicht abgelesen.

**Nachtrag L13 (gemessen, Bild 331, SCX 5, SCY 120):** Art `$51` steht bei
x 376 / y 440 mit Index 191, also Bild-x 115, aber Bild-y **320** – das
144-px-Fenster ist bei 144 zu Ende, das Objekt liegt darunter. Im
OAM-Schatten `$A100` steht dort **kein** Sprite. Die einzigen Objekt-Sprites
(6, Kacheln `B0 B1 B2 B3 B4 B7`) stehen bei Bild-x 151/159 und Bild-y
112–128; das ist die Stelle von Art `$48` (x 412 / y 496 → Bild-x 151,
Bild-y 120), und die Kacheln sind genau `$CF11[182]` (`$5ACC`). Die Karte
`$9800` zeigt an der Art-`$51`-Stelle nur Boden (`35 36 37` und `30 31 32`,
darüber `FF`), also auch keine Hintergrundfigur.

**Grenze der Messung:** Über 700 Bilder (mit und ohne Sprünge) kam der
Art-`$51`-Slot nie in das sichtbare Fenster – sein y bleibt bei 440. „Zeichnet
nichts“ ist damit am Code und am Index belegt, nicht an einem sichtbaren
Art-`$51`-Objekt.

**Weitere Messung (L25, Index-Tausch an einem sichtbaren Objekt):** Slot mit
Art `$6E` / Index 215 (16 Sprites) → Index **222**: OAM fällt von 22 auf
**6** (nur Mario); Index 180: 12 (6 eigene); zurück auf 215: 22. Der Zeichner
folgt also dem Index, und `$4201` liefert null Sprites.

**Nebenbei gemessen:** Der OAM-Schatten liegt bei **`$A100`** (nicht `$C000`);
in L13 rechnet der Zeichner **Bild-x = Objekt-x − (SCX + 256)**.

**Nachgezogen (`daten.js`, beide Ablagen):** Die sechs L04-Objekte bei y 192
(Art `$35` x 416/1632/2016/2160, Art `$3E` x 640/1808) trugen 8 Teile aus
`$CF11[108]` – die Tabelle der Level 11–32, die ihre Stelle nicht deckt. Die
Teile sind entfernt (`"teile":[]`), solange keine Messung sie belegt; damit
sind sie unsichtbar wie im Original. In L04 fehlt jetzt 6 von 36 Objekten das
Bild; die zwei bei y 448 (x 3088/3296) bleiben unverändert. Gesamtzahl ohne
Teile: **20** (vorher 14). Cache-Stempel `daten.js?v=56`.
**Geprüft:** JSON liest sauber, `node --check` grün, beide Ablagen md5-gleich
(`1a09c89f…`).

**Offen:** L25 (Sprite 222, x 1200/1328/1456) nicht gemessen, die Kamera kam
dort nicht hin.

**Nachtrag Phase 89: L25, Sprite 222 (gemessen 10.12.2026)**

**Frage:** Kommen die drei Objekte mit Sprite 222 in L25 (Art `$63` x 1200,
Art `$62` x 1328 und 1456) ins Bild, und wie viele Kacheln schreibt der
Zeichner dafür?

**Antwort: sie kamen nicht ins Bild, und der Zeichner schreibt 0 Kacheln.**
Vier Läufe aus `L25.state`, je Bild Slot-Tabelle `$AD00` gelesen:

| Lauf | SCX-Verlauf | Slots mit Art `$62`/`$63` |
| --- | --- | --- |
| 1600 Bilder rechts+rennen, Sprung alle 10 | `0 16 147 147 38 96`, Ende 96 | **0** |
| 3000 Bilder rechts, Sprung alle 16 | Ende 127 | **0** |
| 700 Bilder links | SCX 0, keine Slots | **0** |
| 800 Bilder rechts+hoch | `0 99 211 68 180 4 4 4` | **0** |
| 800 Bilder rechts, Hüpfen alle 12 | `0 90 190 34 133 137 137` | **0** |

Mario stirbt in L25 bei SCX ≈ 200 und beginnt neu; x 1200 ist so nicht
erreichbar. Die geladenen Slots liegen bei x 2568/2592/2680 (Arten `$11`,
`$6E`), das ist eine andere Stelle des Levels.

**Kacheln für Index 222: 0.** Zwei Belege:
1. Code (Bank 3): `$4044 ld a,[de]`, `cp $80`, `$4047 ret z`. `$CF11[222]` =
   `$4201`, erstes Byte `$80` – die Schleife kehrt zurück, ohne ein Sprite zu
   schreiben.
2. Messung an einem sichtbaren L25-Objekt: Slot Art `$6E`, Index 215 →
   **22** Sprites im Schatten `$A100`; Index **222** → **6** (nur Mario);
   Index 180 → 12; zurück auf 215 → 22.

**Grenze der Messung:** Ein von Hand in `$AD00` geschriebener Slot wird nicht
gezeichnet. Getestet mit Art `$62` und `$63` bei Bild-x 100: mit Index 222
**und** mit Index 180 bleiben nur Marios 6 Sprites. Die Zeichenschleife
braucht also mehr als Art, x, y und Index – das Objekt ließ sich nicht
künstlich ins Bild holen. Die Aussage „0 Kacheln“ stützt sich damit auf den
Code und auf den Index-Tausch an einem echten Objekt, nicht auf ein
sichtbares L25-Objekt.

## Phase 90 (1.25.25) – Startwege und Trainer repariert

**Fehler:** Die Direktauswahl im Startbildschirm lud kein Level. Der
`change`-Handler von `#start-level` merkte sich nur die Nummer (`gespeichertesLevel`,
localStorage); gestartet hat erst der Knopf, und der rief ohne Trainer-Option
„Alle Level freischalten“ immer `wkStart()` auf – also die Weltkarte. Dazu
versteckte `trainerAnwenden()` das Auswahlfeld, solange die Trainer-Option aus
war (`.feld{display:flex}` überschreibt `hidden`, deshalb blieb es sichtbar,
aber ungenutzt).

**Zweiter Fehler:** Die Weltkarte hatte nur Tastatur und Steuerkreuz. Ein Klick
oder Tipp auf `#screen` tat nichts; sichtbar wurde nur das größere Canvas
(`passeFeld`), das Level startete nie. Am Handy war damit kein Level erreichbar.

**Dritter Fehler:** Der Trainer stand im normalen Fluss unter dem Spielfeld
(`flex:none`, `max-height:62vh`). Auf kleinen Displays schob er die Bühne
zusammen, lief bei `body{overflow:hidden}` aus dem Bild und hatte keinen
eigenen Schließen-Knopf.

**Änderungen (`spiel.js` 1.25.25):**
- `#start-level`-`change` ruft jetzt `starten(nr, geheim)` – Auswahl startet sofort.
- Neuer Knopf `#start-level-knopf` („Level starten“) startet die Auswahl;
  `#start-knopf` ist nur noch die Weltkarte.
- `trainerAnwenden()` versteckt die Auswahl nicht mehr und schreibt den
  Knopftext nicht mehr um; das Levelraster hängt weiter an „Alle Level frei“.
- `starten()` fängt Ladefehler: zurück zum Startbildschirm mit Meldung statt
  stillem Abbruch; beim Start wird ein offenes Trainerblatt eingeklappt.
- Weltkarte: `pointerdown` auf `#screen` betritt den Knoten (`wkBetreten`),
  Hinweiszeile erklärt Richtungen, A und Tippen.
- `trainerZeigen()` / `trainerMin()`: Öffnen, Schließen (`#tr-schliessen`),
  Minimieren (`#tr-mini`); `aria-expanded`/`aria-pressed` werden gesetzt.

**Änderungen (`mario-land-2.html`):** Trainer ist ein schwebendes Blatt
(`position:fixed`, `z-index:45`) mit 44-px-Knöpfen; am Handy oben (Startknöpfe
bleiben frei), minimiert unten. Startbild auf ≤520 px ausgeblendet, damit
„Level starten“ ohne Scrollen sichtbar ist.

**Geprüft (headless Chromium, ohne Fenster):** Direktauswahl 5 → Level 5 läuft;
Knopf mit 12 → Level 12; Raster L7 → Level 7; Weltkarte + Tipp → Karte zu,
Level 1 läuft; Trainer öffnen/minimieren/schließen auf 1024×760 und 375×667,
Schließen-Knopf 44×44 im Bild; 0 Seitenfehler.

## Phase 91 (1.25.26) – Levelstart: Auswahl, Startknopf, Frist

**Fehlerbild (Nutzer):** Weltkarte A führt zurück zum Startbildschirm; die
Direktauswahl startet nichts; im Trainer lassen sich Level anklicken, aber
nichts beginnt.

**Befund:** Im Arbeitsstand starten alle Wege; das Fehlerbild entsteht, wenn
der Browser ein **altes `spiel.js` unter demselben Stempel** behält. Die
Stempel standen bei `spiel.js?v=137` und `daten.js?v=56`, während `spiel.js`
mehrfach ohne neuen Stempel geändert wurde. Neu: `spiel.js?v=139`.

**Gemessen (headless Chromium/Firefox, lokaler Server):**
- Startauswahl 5 → Bildschirm bleibt, Info „Level 05 gewählt“; „LEVEL STARTEN“
  → Level 5 (Tree), HUD „Tree“.
- Weltkarte → A (Leertaste) → Level 1; am Handy der A-Knopf → Level 1.
- Trainer: L12 antippen → „gewählt: L12 · Mario“, Knopf „Level 12 starten“ →
  Level 12; geheimer Ausgang ★09 → Knopf „Level 09 · geheimer Ausgang starten“
  → Level 9 (Pumpkin).
- API `MarioLand2.start({level:n})`: 32 von 32 Leveln starten, 0 Seitenfehler.
- Firefox: Auswahl 13 bleibt stehen, Start → Level 13.

**Änderungen (`spiel.js` 1.25.26):**
- `#start-level`-`change` wählt nur noch; starten tut `#start-level-knopf`.
  Vorher startete die Auswahl sofort – dann sah der Startknopf „kaputt“ aus.
- Trainer-Raster: Klick **wählt** (`trainerWahl`) und markiert; neuer Knopf
  `#tr-start` startet die Wahl, auch geheime Ausgänge.
- `starten()` sperrt Doppelstarts und gibt nach **8 s** auf („Zeitüberschreitung
  beim Laden“), statt still zu warten.
- Levelmarken: Knoten 5 und 26 liegen auf derselben Stelle (Level 18); die
  Marke wird nur einmal gezeichnet.

**Grafik Weltkarte:** Das Kartenbild (`tiles/karte/hub.png`) ist die
ROM-Oberwelt aus Phase 33; Büsche, Bäume und Häuser sind Bildpixel, kein Code
zeichnet sie. Neu gezeichnet wird nur die Levelmarke (einmal je Stelle).
Nicht geändert: das Kartenbild selbst – ohne Emulator-Vergleich ließe sich
eine falsche Zuordnung nicht belegen, und ein Neubau würde geprüfte Pixel
überschreiben.

**Offen:** Vergleich der Kartenkacheln mit dem Emulator an den vier
Levelhäusern (nur ein Stichpunkt aus Phase 33 ist belegt).

**Nachtrag (1.25.27, `spiel.js?v=139`) – nach der Gegenprüfung:**
- **Eine Wahl für alle Anzeigen.** Der Trainer-Klick schreibt die Nummer in
  `gespeichertesLevel`, `geheimStart` und die Startauswahl; die Startauswahl
  setzt `trainerWahl` zurück. Gemessen: Trainer L15 → Auswahl zeigt 15,
  Startauswahl 21 → Trainer „gewählt: L21 · Level 21 starten“, Trainer L4 →
  Auswahl 4, Info „Level 04 gewählt“.
- **Startknöpfe gesperrt, solange geladen wird:** „LEVEL STARTEN“ zeigt
  „LÄDT …“, der Trainer-Knopf ist aus. Gemessen mit absichtlich hängendem
  `lv22_bg.png`: nach 0,4 s „LÄDT …|gesperrt“, nach 8,3 s „Level 22 nicht
  gestartet: Zeitüberschreitung beim Laden“, beide Knöpfe wieder frei.
- **Abbruch zählt:** `ansichtStart()` erhöht `startZaehler`; eine alte Antwort
  schaltet nichts mehr um und meldet nichts nach (gemessen: nach dem Abbruch
  bleibt „Level 22 gewählt“, auch nach 8 s).
- Tote Zeile in `baueLevelRaster` entfernt, Kommentar berichtigt.

### Phase 92 – Start über `file://` repariert (10.12.2026)

**Fehler:** Beim lokalen Start von Level 01 meldete der Browser
„Level 01 nicht gestartet: The operation is insecure.“ (Firefox-Wortlaut).
Der Startpfad las Bildpixel: `farbListe` und `faerbeMario` riefen
`getImageData` auf einem Canvas mit per `file://` geladenen Bildern auf
(alt `spiel.js` Zeilen 133, 153, 661). Chromium reproduzierte das über
`file://` mit „The canvas has been tainted by cross-origin data.“; Firefox
sperrt in manchen Profilen (Fingerschutz/Streng-Modus) Canvas-Lesen mit
genau „The operation is insecure.“. Der Fehler brach den Levelstart ab.
Der System-Firefox 162 mit frischem Profil (`privacy.file_unique_origin`
true, resistFingerprinting, Streng-Modus) startete den alten Stand zwar,
der genaue profilabhängige Auslöser ließ sich dort also nicht nachstellen;
alle drei Pixel-Lese-Stellen sind aber die einzigen Codezeilen im Startpfad,
die einen `SecurityError` auslösen können.

**Änderung:** Die drei Mario-Formen liegen jetzt fertig umgefärbt als
`tiles/mario_f1.png`, `_f2.png`, `_f3.png`; `levelLaden` lädt sie mit.
Phase 127 hat sie durch die ROM-Blätter ersetzt und das alte Bauskript
entfernt.
`getImageData`, `farbListe` und `faerbeMario` sind entfernt. Es wird kein
Bildpixel mehr gelesen, die Farben sind unverändert (power 0 = `mario.png`,
1–3 = Formen). Schlägt der Start trotzdem an einer Sicherheitssperre fehl,
zeigt `#start-info` jetzt eine deutsche Meldung mit der konkreten Lösung
(lokaler Server: `python -m http.server 8000`); `console.error` schreibt den
Stacktrace.

**Geprüft (echter Dateipfad `file://`, 10.12.2026):** Chromium und Firefox
starten Level 01 (HUD „Hub (Level 1)“), Mario läuft (28,6 % bzw. 21,9 %
geänderte Canvas-Pixel nach 0,8 s Pfeil rechts; ohne Eingabe 0 %); Weltkarte
+ Enter → Level 1, Direktauswahl L5 → „Tree“, Trainer L12 → „Mario“; Handy
390×844 startet ohne Querscrollen (28,1 %). Über `http://127.0.0.1:8097`
unverändert. Firefox 162 zusätzlich mit dem installierten Browser (Marionette,
frisches Profil) geprüft. `spiel.js` 1.25.28, Stempel `spiel.js?v=140`.

### Phase 97: Röhrenrückweg, Glocke, Tod und Item-Posen

**1. Rückweg durch die Röhre (Level 1, Geheimraum).**
*ROM-Beleg:* `$1600` setzt bei der Kachel `$0A/$0B` unter Mario `$A221 = 2`
(Mündung nach oben), `$11C0` startet bei Oben und `(x & $0F)` 5…11 die Fahrt
`$A221 = $20`; `$1114` fährt `y − 2` je Bild und endet, wenn Kopf (`$1E01`)
und Boden (`$1E39`) frei sind. Das Gegenstück `$1351`/`$1189`/`$10EF`
(abwärts) war schon umgesetzt.
*Ursache:* In `kern.js` fehlten Mündung `2` und Fahrt `$20` vollständig; die
Node-Probe (`temp/phase97/probe.js`) zeigte Mario nach dem Betreten des
Geheimraums dauerhaft bei y 612 ohne Aufstieg.
*Korrektur:* Oben-Prüfung auf `$0A/$0B`, Fahrt `y − 2` mit derselben
Kopf-/Bodenprobe wie abwärts, Bild folgt mit `cam.y − 2`.
*Test:* `pruefung.js` „Aufwärtsfahrt startet/endet“, „Mario verlässt den
Geheimraum“, „Abwärtsfahrt startet an `$08/$09`“, „Mario landet im
Geheimraum“. Browser: `temp/phase97/p97-1-roehre-hoch.png` (Mario steht auf
dem Rohr an der Oberfläche, `a221 32 → 0`, y 550 → 434, camY 584 → 470).

**2. Glocke in der Levelmitte.**
*ROM-Beleg:* Objektart `$17` (23) hat den Handler `$47D7` (Tabelle `$4040`,
Bank 22). Berührt Mario sie, setzt der Handler `$AF26 = 2` und ruft `$72D7`
(Datei `0x5B2D7`): Slot freigeben, Sprite `$00`. Eine andere Wirkung steht
nicht im Code — die Glocke ist der Wiedereinstiegspunkt, kein Power-up.
*Ursache:* Art 23 stand in `HINDERNIS_ART` und nahm Mario deshalb ein Leben
ab; es gab keinen Wiedereinstiegspunkt.
*Korrektur:* Eigener Glockenpfad vor der Gegnerlogik: Kontakt setzt
`checkpoint = { x, y, camY }` (Standhöhe über `grundUnter`), Glocke
verschwindet, kein Schaden. Kein Checkpoint am Levelanfang, keiner nach dem
Sieg — nur an der Glocke.
*Test:* `pruefung.js` „Glocke setzt Wiedereinstieg“, „Glocke verschwindet
nach dem Kontakt“, „Glocke zieht kein Leben ab“. Browser:
`p97-2-glocke.png` (`checkpoint {x 2796, y 452}`, Glocke weg, Leben 3).

**3. Tod und Neustart.**
*Ursache:* `neustart()` setzte Mario immer auf `daten.start`.
*Korrektur:* Nach einem Tod Start an `checkpoint` (x, y und Kamera-Y), ohne
Checkpoint am Levelanfang; ein voller Neustart (alle Leben weg) setzt zurück;
`K.init` löscht den Checkpoint je Level, die geläutete Glocke bleibt auch
nach dem Tod weg.
*Test:* `pruefung.js` „Neustart an der Glocke“, „Glocke bleibt nach dem Tod
weg“, „Neustart am Levelanfang“ (ohne Glocke). Browser:
`p97-3-neustart.png` (nach Sturz x 2796/y 452, Leben 2).

**4. Pilz/Feuerblume: Item-Posen statt Gegner.**
*ROM-Beleg (Phase 91, hier angewendet):* Die Item-Posen sind die
Objektarten **18, 19, 20 und 25**. Sie liegen mit `defeat_mode = $80` und
Kontakt `$80` unsichtbar in der Objektliste; `$2F72` gibt sie frei, wenn ein
Blockstoß höchstens 16 px senkrecht und 20 px waagerecht entfernt liegt.
Danach steigen sie 8 px auf (1 px je 2 Bilder) und stehen still. Beim
Aufnehmen setzt `$2DC6` `$A26C = Art − 16` und `$3451` deutet es: 18 → 2
(Zustand 3, Feuerblume), 19 → 3 (Zustand 2, Karotte), 20 → 4 (Stern),
25 → 9 (80 Münzen, Deckel 999). **Ein Pilz kommt in dieser Kette nicht vor**;
die frühere Pilz-Zuordnung war Nachbau und bleibt entfernt.
*Ursache:* 18/19/25 liefen als `gegner`, wurden also gezeichnet und nahmen
Mario ein Leben ab; 20 war ein frei stehendes Item. Die Posenmechanik
(`$2F72`, Aufstieg, `$A26C`) fehlte.
*Korrektur:* Neue Klasse `pose`: bis zum Blockstoß unsichtbar und ohne
Kontakt, danach 8 px Aufstieg, dann still und aufnehmbar; Wirkung nach
`$A26C` (Blume Zustand 3, Karotte 2, Stern, 80 Münzen). `spiel.js` zeichnet
versteckte Posen nicht.
*Test:* `pruefung.js` „Art 18/19/20/25 ist Pose“, „wartet unsichtbar“, „wird
freigegeben“, „steigt 8 px auf“, „gibt Zustand 3 / Sternzeit / 80 Münzen“.
Browser: `p97-4a-pose-versteckt.png`, `p97-4b-pose-frei.png`,
`p97-4c-blume-aufgenommen.png` (versteckt → Zustand 2, dy −8 → Power 3).

**Prüfungen:** `pruefung.js` 465/465 (exit 0), `regress.js` 32 Level exit 0,
`spur.js` md5 `5310de13833aaa78dd72a8bd2e1d9167` (unverändert). Keine
Änderung an Bienen-Grafik (Art 53/62), Gegner-, Plattform- oder
Blockmechanik außerhalb dieser vier Punkte.

## Phase 98: Röhren in allen Leveln geprüft (10.12.2026)

**Was geprüft wurde:** jede Röhrenmündung in allen 32 Leveln. Die Mündungen
stehen als Kachelpaar in der Karte: `$08/$09` = Einfahrt von oben,
`$0A/$0B` = Ausfahrt nach oben. Messung `arbeit/temp/rohre_probe.js`:

| | Anzahl |
| --- | --- |
| Level mit Röhrenmündungen | 15 (1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 16, 21, 22, 23) |
| Mündungspaare | 85 (41 Einfahrten, 44 Ausfahrten) |
| Fahrten mit Fehler | 0 |

Jede Fahrt startet mit Zustand `16` (abwärts) bzw. `$20` (aufwärts), endet
mit `a221 = 0` und bewegt den Spieler mindestens 16 px. Beispiele: L1 abwärts
81–89 Bilder (145–161 px), L9 ab 141,28 → 289 px in 153 Bildern, L9 auf
141,44 → 258 px in 129 Bildern. Kürzeste Ausfahrt: L8 (113,20) mit 18 px in
9 Bildern — das Rohr ist dort eine Kachel hoch, die Fahrt endet also sofort,
wenn Kopf und Boden frei sind.

**Seitenröhren:** 108 Zellen `$0C–$0F` bilden linke Kanten in Wänden (L16 22,
L25 26). Mündungserkennung `a221 = 3` und Seitenfahrt `$30` laufen: L8
(Spalte 126, y 256) setzt Zustand 3 nach einem Bild, fährt 38 Bilder und
72 px nach rechts, dann Ende mit 0.

**Neue Prüfungen (`pruefung.js`, 467 → 487):** je Level mit Röhren eine
Sammelprüfung „Röhrenfahrten L*“ über alle Mündungen des Levels, dazu
„Röhren in 15 Leveln“, „85 Mündungspaare“ und drei Prüfungen zum Seitenrohr
(Erkennung, Ende, Richtung).

**Nicht geprüft:** die Fahrten im Browser (nur Kopflauf) und Seitenröhren in
den übrigen Leveln; aus den Rasterdaten ist nicht erkennbar, welche Wand
einen Eingang bildet.

## Phase 99: Der „Pilz“ (Art 17) ist harmlos (10.12.2026)

> **Korrigiert in Phase 101.** Art 17 ist kein Deko-Objekt, sondern der
> Pilz im Fragezeichenblock. Die Klasse `deko` aus dieser Phase ist
> wieder entfernt; richtig ist eine Item-Pose (siehe Phase 101).

**Objekt:** drittes Objekt in Level 1 nach x: `kind 17`, `x 680`, `y 440`,
Leveldatensatz-Sprite 25. Handler `$4712` (Datei `$58712`, Bank 22) — derselbe
wie für Art 21.

**ROM:** Zustand 0 setzt Sprite `$86` (= 134). In der Sprite-Tabelle `$CF11`
(Level 1–10) ist Eintrag #134 eine einzige 8×8-Kachel `(-8,-8,194,0)`. Zustand 1
(bei `$FFE7` Bit 4) setzt Sprite 0 und ruft `$7545` (`$5B545`), das `$FFDB`
animiert und `$FFDD` Bit 5 toggelt.

**Emulator Level 1 (PyBoy, `L01.state`):** der Slot erscheint, sobald die Kamera
den Bereich erreicht (`02 a8 00 01 b8 11 ab 14 01 00 00 19 …` → x 680, y 440,
`+$12 = $00`, `+$17 = $00`). Mario läuft bis x 640 und springt nach (676, 420);
die Boxen überlappen, trotzdem: `power 0` bleibt, `tot 0`, Leben 3, Slot
unverändert. Später driftet der Slot nach rechts/unten (x ≈ 825, y ≈ 497) und
verschwindet bei Bild 946. **Art 17 schadet im Original nicht.**

**Ursache im Nachbau:** `kern.js` leitete die Klasse aus `HINDERNIS_ART` ab. Art 17
und Art 21 standen in keiner Liste und fielen auf `klasse: 'gegner'` – jeder
Kontakt nahm damit ein Leben. Die Grafik war nicht die Ursache: der Sichttest im
Browser zeigt dieselbe Figur wie das Originalbild (auf dem Blockpaar).

**Korrektur:** `deko` gilt zusätzlich für Art 17 und 21, also in allen Leveln –
keine Sonderregel für Level 1. Deko-Objekte bleiben sichtbar und werden
gezeichnet; der Kontaktzweig überspringt sie (`if (o.deko) continue`). Bewegung
und Grafik bleiben unverändert.

**Prüfungen:** `pruefung.js` 491 → 496: „Art 17 L1 ist Deko“, „nimmt kein
Leben“, „macht keinen Schaden“, „bleibt sichtbar“; Gegenprobe „Art 9 zieht
weiterhin einen Zustand ab“. Gegenprobe mit dem alten `kern.js` (Kopie in
`arbeit/temp/kern_vor99.js`): dieselben Prüfungen melden `Leben [3,2]` und
`tot 21` – der Fehler ist damit reproduziert.

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest Phase 32 über 3952
Bilder md5 `5310de13833aaa78dd72a8bd2e1d9167` vor und nach der Änderung gleich;
Browser (127.0.0.1:8097, L01): Mario steht bei (672, 420) im Objekt – Leben 3,
`tot 0`; nach dem Weiterlaufen auf x 760 steht das Objekt unverändert.

**Offen:** Art 21 ist nicht separat gemessen, sondern über den gemeinsamen
Handler `$4712` gleich behandelt. Die Bewegung von Art 17 im Original (Ruhe bei
Annäherung, späteres Abdriften) ist nur grob erfasst; die Nachbau-Routine aus
Phase 36 wurde nicht geändert.

## Phase 100: Blockstoß besiegt die Schildkröte (10.12.2026)

**Getrennt von Phase 99.** Die beiden Fehler haben keine gemeinsame Ursache:
Phase 99 war eine falsche Klasse (Kontakt), hier fehlt eine ganze Routine
(Blockstoß). Der ROM-Code zeigt zwei verschiedene Wege.

**Objekt:** zweites Objekt in Level 1 nach x: `kind 1`, `x 584`, `y 448`,
Sprite 4, auf dem Ziegelpaar x 576…608 (Zellen 36/37, Zeile 28).

**ROM:**
- Handler-Tabelle `$4040` (Bank 22, Datei `$58040`): Art 1 → `$42D1`,
  Art 2 → `$434F`, Art 9 → `$4201`, Art 10 → `$42A9`, Art 12 → `$44E0`,
  Art 17/21 → `$4712`, Art 23 → `$47D7`.
- Blockstoß `$2F72` (Datei `$02F72`, fester Bereich): setzt `$A256 = 0`,
  rechnet den Stoßpunkt auf das 16er-Raster um (`$B7`/`$B9`), läuft dann über
  alle 16 Slots `$AD00…$AEFF` und ruft `$2FAE`. Dieses prüft `+$12 ≠ 0`,
  `+$09 − Stoßpunkt(Y) < $10` (16 px) und `+$0A − Stoßpunkt(X) < $14`
  (20 px) und setzt im Fenster **Bit 5 von `+$17`** (`set 5, a`). Nur wenn
  `+$12 = $80` ist, kommt zusätzlich `$A256 = $FF` (das ist der Posenteil aus
  Phase 97).
- Slots mit `+$17 ≠ 0` werden im Stoßlauf übersprungen; der Objektlauf
  `$2D7D` überspringt alles außer Bit 3 (`and $F7`).

**Emulator Level 1 (PyBoy, `L01.state`, Bild 502 ff.):** Mario läuft bis
x 580, springt am Ziegel hoch. Slot 1 vorher:
`art 1, x 596, y 448, +$12 = $56, +$17 = $00`. Im Bild, in dem Marios Kopf
den Ziegel berührt (y 454): **`art 2`, `+$12 = $00`**, danach steigt der Slot
`y 448 → 445 → 442 → 440 → 437 → 432 → 429 → 425 → 424` und driftet
`x 597 → 614`; er verschwindet nach dem Bogen. Mario bleibt bei `power 0`,
`tot 0`, Leben 3.

**Ursache im Nachbau:** `blockTreffer()` kannte nur Blockreaktionen (Münze,
Ziegel hüpft/bricht). Kein Objekt über dem Block wurde geprüft.

**Korrektur:** neue Funktion `stossGegner(c, r)` in `kern.js`, aufgerufen am
Anfang von `blockTreffer()` (gilt damit für Kopfstoß und Bohrersprung):
- Fenster wie im ROM: `|ObjX+8 − Zellmitte| < 20`, `|ObjY − Ziegeloberkante| < 16`.
- nur `klasse === 'gegner'` und nicht `deko`, `tot`, `besiegt`, `verwandelt`;
- Art 1 → `verwandle(o, 2)` (gemessen), Art 9 → `verwandle(o, 10)`, alle
  anderen Gegner `toete(o)`.

**Prüfungen (`pruefung.js`, 496 → 505):** „Koopa steht unter dem Ziegel“,
„macht aus Art 1 die Panzerform Art 2“, „lässt den Panzer aufsteigen“,
„verletzt Mario nicht“, „Panzer verschwindet nach dem Bogen“, „Blockstoß
erreicht den Pilz nicht“ (Art 17 bleibt Art 17, keine künstliche Reichweite),
„Block ohne Gegner darüber gibt weiter eine Münze“, „Seitenkontakt macht aus Art 1 weiter Art 2“ und „Seitenkontakt verletzt Mario nicht“. Gegenprobe mit
`kern_vor100.js` (ohne `stossGegner`): die zwei Koopa-Prüfungen melden
`kind 1` und `y 448` — der Fehler ist reproduziert.

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest 3952 Bilder md5
`5310de13…` unverändert; Browser L01: nach dem Sprung unter den Ziegel steht
die Schildkröte kopfüber über den Blöcken (Bild
`arbeit/temp/browser-schildkroete.png`).

**Offen:** Nur Art 1 ist am Blockstoß gemessen. Für Art 9 und die übrigen
Gegner ist die Reaktion aus dem Nachbau übernommen (gleiche Endform wie beim
Stampfer); Hindernisse, Plattformen, Items und Posen reagieren bewusst nicht.
Der Panzer driftet im Nachbau nach links, im Original nach rechts (die
ART2-Tabelle stammt aus einer Seitenkontakt-Messung). Art 2 als aufhebbarer
Panzer bleibt unverändert.

## Phase 101: Der Pilz (Art 17) ist das Power-up aus dem Fragezeichenblock (10.12.2026)

**Ersetzt die Phase-99-Deutung.** Art 17 ist kein Deko-Objekt und kein Gegner,
sondern der Pilz, der im Fragezeichenblock wartet.

**ROM-Ablauf (Handler `$4712`, Bank 22; Emulator `L01.state`):**
1. Der Slot steht ab Levelbeginn in der Objektliste: `art 17, x 680, y 440,
   +$12 = $80`, Sprite 0 – unsichtbar und ohne Kontakt ($2EDD: Bit 7 in `+$12`
   setzt die Wirkung auf `and $7F = 0`, dann `ret`).
2. Mario stößt von unten gegen den Fragezeichenblock (Zellen 42/28, x 672…688).
   Der Block setzt `$A220 = $FF` und `$A256 = $FF` (deshalb **keine Münze**),
   der Slot bekommt `+$12 = $81`.
3. Der Pilz steckt danach 16 px tiefer im Block: `y 440 -> 456`. Er wächst in
   15 Bildern wieder auf `y 448` (456, 455, 454 … 448).
4. Dann läuft er 0,5 px je Bild nach rechts: x 681, 684, 687, 690, 693, 696,
   699, 702, 705, 707.
5. Am Blockrand fällt er: y 449 -> 456 -> 466 -> **480** (Boden).
6. Aufnahme: Slot weg, `$A26C = $01`, **`$A216 = $01`** – Mario ist groß.

**Ursache im Nachbau:** Art 17 fiel auf die Standardklasse `gegner` (Phase 99
machte daraus `deko`). Beides ist falsch: es fehlte die Item-Pose mit
Freigabe, Bewegung und Aufnahme.

**Korrektur in `kern.js`:**
- `POSE_ART[17] = { art: 'pilz', pilz: true }` – damit ist Art 17 eine
  Item-Pose: bis zum Blockstoß unsichtbar, ohne Kontakt, nicht stampfbar.
- Freigabe wie bei den übrigen Posen über `stossPunkte`; das ist derselbe
  Stoß, der im ROM `$A256` setzt (der Münzblock schweigt dadurch).
- Der Pilz erscheint bei `y0 + 16`, wächst alle 2 Bilder 1 px bis `y0 + 8`
  und läuft dann 0,5 px je Bild nach rechts.
- Bodenprobe am unteren Rand (`fest` auf der Kachel unter dem Pilz): er fällt
  1 px je Bild und bleibt stehen, statt durchzufallen. Eine Wand hält ihn auf.
- Aufnahme: `setPower(1)` (Mario groß), Objekt verschwindet.
- `deko` gilt nicht mehr für Art 17 (nur noch Art 21).
- **Startgröße:** `K.init` setzt `mario.power = 0`, und nach einem Tod wird
  `mario.power = 0` gesetzt. Vorher trug `neustart()` den Zustand mit, deshalb
  startete der Nachbau nach einer Aufnahme groß. Zwischen Leveln bleibt der
  Zustand erhalten.

**Prüfungen (`pruefung.js`, 505 → 516):** Art 17 ist Pilz-Pose, unsichtbar vor
dem Stoß, bleibt an der Blockposition, macht keinen Schaden; der Stoß gibt ihn
frei, er steht danach auf dem Block, der Block gibt **keine** Münze, der Pilz
läuft nach rechts, fällt auf den Boden, bleibt dort liegen, macht Mario groß
und ist danach weg; nach einem Tod ist Mario wieder klein. Gegenprobe mit
`kern_vor100.js`: alle Pilz-Prüfungen rot (versteckt `false`, Münze 1,
`power 0`).

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest 3952 Bilder md5
`5310de13…` unverändert; Browser L01: Blockstoß, Pilz wächst aus dem Block,
läuft, fällt, Mario wird „Super“ (Bilder `arbeit/temp/pilz-waechst.png`,
`arbeit/temp/pilz-gross.png`).

**Offen:** Der Pilz landet im Nachbau bei y 496 statt 480 – die Objekt-Bodenprobe
des Nachbaus (`fest` auf der Kachelreihe) liegt eine Kachel tiefer als die des
Originals; dieselbe Reihe nutzt Art 9 im Leveldatensatz. Die Laufgeschwindigkeit
hängt am Bildtakt des Browsers, nicht an 60 Hz. Art 21 bleibt unverändert
(37 Objekte in Blöcken, 10 nicht – eigene Untersuchung nötig).

## Phase 102: Landeposition und Bildtakt geprüft (10.12.2026)

**Kein 16-px-Fehler.** Die Phase-101-Zahl 480 war ein Bild mitten im Fall.

**Original (PyBoy, L01, Fallkurve Bild für Bild):** der Pilz fällt von y 449
bis **y 497** und bleibt dort: 449, 450, 451, 453, 454, 456, 458, 459, 461,
464, 466, 469, 472, 475, 477, 480, 483, 485, 488, 491, 494, **497**. Das sind
48 px in 42 Bildern, die Schrittweite wächst von 1 auf 3 px. Der Wert 480
steht bei Bild 30 dieser Folge. Der Pilz bleibt danach auf 497, bis Mario ihn
aufnimmt.

**Nachbau:** fällt 1 px je Bild und bleibt auf **y 496** – der Oberkante der
festen Kachelreihe (Reihe 31, Kachel `$27`). Abweichung zum Original: **1 px**.
Ursache: der Nachbau tritt in 1-px-Schritten auf die Kachelkante, das Original
macht am Ende 3-px-Schritte und bleibt dadurch 1 px tiefer stehen. Ein
16-px-Unterschied besteht nicht, deshalb ist hier **nichts geändert** – die
Bodenprobe (`fest` auf der Kachel unter dem Pilz) ist die des Nachbaus und
liegt genau auf der Kachelkante.

**Art 9 und andere Objekte:** nicht angefasst. Art 9 steht im Leveldatensatz
auf y 496, also auf derselben Kante, und wird weiterhin erkannt (Prüfung „Art 9
zieht weiterhin einen Zustand ab“ bleibt grün).

**Bildtakt:** `spiel.js` rechnet schon fest in 60-Hz-Schritten
(`schrittMs = 1000/60`, `while (acc >= schrittMs) schritt()`); das Zeichnen
hängt nur daran und bestimmt die Spielzeit nicht. Gemessen im Nachbau: 100
Schritte = 50 px, also **0,5 px je Bild** (Original 681 → 707 in 54 Bildern =
0,48 px je Bild). Aufholen ist auf 120 ms je Anzeige-Bild begrenzt; unter etwa
8 Bildern/s würde die Simulation langsamer, darüber bleibt sie bei 60 Hz.
Keine zusätzlichen Netzwerk- oder Zeichenschritte eingebaut.

**Prüfungen (`pruefung.js`, 516 → 517):** neu „Pilz läuft 0,5 px je Bild“
(±1 px über 140 Schritte). Alle bisherigen Pilz-Prüfungen bleiben grün.

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest 3952 Bilder md5
`5310de13…` unverändert.

**Offen:** 1 px Landehöhe (496 statt 497) durch die unterschiedliche
Schrittweite beim Fall. Ein echter Browser-Takt-Test war nicht möglich, weil
der Vorschau-Tab im Hintergrund keine Bilder rechnet; die Aussage stützt sich
auf den Code und den 60-Hz-Kopflauf.

## Phase 103: Gegner-Schwerkraft – keine gemeinsame Routine (10.12.2026)

**Ergebnis:** Im Original gibt es keine allgemeine Gegner-Schwerkraft. Die
Objekte erscheinen dort, wo der Leveldatensatz sie hinstellt, und behalten ihre
Höhe. Das einzige Objekt in Level 1, das in der Luft erscheint und fällt, ist
der **Pilz (Art 17)** – ein Item, seit Phase 101/102 richtig. An der Spiellogik
wurde deshalb **nichts geändert**.

**Handler-Tabelle `$4040` (Bank 22, Datei `$58040`):**

| Art | Handler | Datei | Art | Handler | Datei |
| --- | --- | --- | --- | --- | --- |
| 1 | `$42D1` | `$582D1` | 12 | `$44E0` | `$584E0` |
| 2 | `$434F` | `$5834F` | 17/21 | `$4712` | `$58712` |
| 5 | `$4100` | `$58100` | 23 | `$47D7` | `$587D7` |
| 8 | `$462E` | `$5862E` | 53 | `$502D` | `$5902D` |
| 9 | `$4201` | `$58201` | 61 | `$5270` | `$59270` |
| 10 | `$42A9` | `$582A9` | 62 | `$534A` | `$5934A` |
| | | | 65 | `$5431` | `$59431` |

**Messungen (PyBoy, Slot-Rohdaten Bild für Bild):**
- **L01, Art 9 @472/496:** erscheint auf dem Boden, **y bleibt 496**, läuft
  472 → 450 in 104 Bildern (0,21 px/Bild), dann Kontakt mit Mario.
- **L01, Art 1 @584/448:** erscheint auf dem Ziegel, **y bleibt 448**, läuft
  598 → 575, dreht, läuft zurück.
- **L01, Art 1 @1368/400:** erscheint in der Luft (auf einer Stufe), **y bleibt
  400**, läuft links.
- **L01, Art 12 @2096/496 und @2224/496:** Pflanze, y 471…496 im Zyklus
  (1 px/Bild abwärts, 50 Bilder Pause, 1 px/Bild aufwärts).
- **L01, Art 8 @1688/432:** Mond-Item, keine Y-Änderung.
- **L01, Art 17 @680/440 (Pilz):** nach dem Blockstoß y 440 → 456 → 448, läuft
  bis x 707, fällt 449 → 497 (Bild 743), läuft auf dem Boden weiter.
- **L01, Art 2 @598:** nach dem Blockstoß y 448 → 424 (Bogen), dann 424 → 497,
  verschwindet.
- **L04:** Art 65 @344/464 (Boden), **Art 53 @416/192 schwebt** (y 192 über
  2400 Bilder unverändert), Art 18 @456/424.
- **L15:** **Art 61 @272/640** und **Art 5 @352/680** behalten y über 2400
  Bilder (kein Fallen), Art 17 @360/536.

**ROM-Routinen:** Die feste Bank enthält vier Slot-Schleifen – `$2D7D`
(Objektlauf + Kontakt), `$2EDD` (Trefferbox), `$2F72` (Blockstoß),
`$2FED`/`$3007` (Objekte blockieren Mario). **Keine davon schreibt `+$03`/
`+$04`** (die Y-Felder eines Slots). Die Bewegung steckt in den Arts-Handlern
der Bank 22; eine gemeinsame Schwerkraft ist im Code nicht belegt. Die
gemessenen Bahnen sind artspezifisch: Art 2 Bogen, Art 12 Hub, Art 17 Fall mit
wachsender Schrittweite (1 → 3 px).

**Prüfungen (`pruefung.js`, 517 → 519):** neu „Art 9 hält seine Höhe (y 496)“
und „Art 9 läuft dabei nach links“. Pilz- und Panzer-Prüfungen unverändert.

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest 3952 Bilder md5
`5310de13…` unverändert.

**Offen:** Nicht einzeln gemessen wurden die übrigen Kandidaten mit Höhe über
Grund (Art 4, 6, 33, 34, 45, 46, 47, 58, 64, 77, 80, 86, 87, 91, 94). In keinem
der geprüften Level fiel ein Gegner aus der Luft; alle behielten ihre
Levelhöhe. Eine Schwerkraft für Gegner wäre damit eine Erfindung.

## Phase 104: Art 9 nach dem Pilz fällt in Level 1 (10.12.2026)

**Das vierte Objekt in L01 (nach X) ist Art 9 bei x 1080/y 464** – kein Pilz,
sondern der zweite Lauf-Gegner. Im Original erscheint er **in der Luft** und
fällt auf den Boden; im Nachbau blieb er auf 464 stehen. Das war der Fehler.

**Objektliste L01 (23 Objekte, nach X):**

| X/Y | Art | Klasse | Sprite | X/Y | Art | Klasse | Sprite |
|---|---|---|---|---|---|---|---|
| 472/496 | 9 | gegner | 0 | 2824/496 | 9 | gegner | 0 |
| 584/448 | 1 | gegner | 4 | 2920/448 | 1 | gegner | 4 |
| 680/440 | 17 | pose (Pilz) | 25 | 2976/448 | 1 | gegner | 4 |
| **1080/464** | **9** | **gegner** | **0** | 3016/440 | 18 | pose | 26 |
| 1368/400 | 1 | gegner | 4 | 3192/496 | 15 | item | 29 |
| 1688/432 | 8 | gegner | 16 | 3352/496 | 9 | gegner | 0 |
| 2096/496 | 12 | hindernis | 10 | 3456/496 | 12 | hindernis | 10 |
| 2224/496 | 12 | hindernis | 10 | 3672/432 | 9 | gegner | 0 |
| 2424/440 | 21 | item | 29 | 3744/432 | 1 | gegner | 4 |
| 2440/440 | 20 | pose | 28 | 4008/360 | 22 | gegner | 31 |
| 2600/496 | 9 | gegner | 0 |  |  |  |  |
| 2696/496 | 9 | gegner | 0 |  |  |  |  |
| 2792/416 | 23 | hindernis | 82 |  |  |  |  |

**ROM-Messung (PyBoy, L01, Slot-Rohdaten je Bild):**
- **Bild 903:** Slot 0 erscheint mit `art $09`, `x = 1080`, `y = 464`.
  Kachel unter dem Anker: x 1080 Reihe 29 = `$60` (Luft), Reihe 30 = `$27`
  (fest) – der Anker steht also 16 px über der Standkachel.
- **Bild 925–937:** x läuft 1080 → 1076 (1 px je 4 Bilder), y bleibt 464.
- **Bild 937–973:** Absinken 464 → 480 in 10 Slotbildern, Schritte
  `1,1,1,2,1,2,2,1,2,3` = **Fallkurve `$5B451` ab Index 2**. x läuft weiter.
- **Bild 973–1089:** steht auf 480 und läuft weiter nach links bis x 1038
  (116 Bilder). Ab x 1039 ist Reihe 30 `$7a` (Luft), darunter Reihe 31 `$2b`.
- **Bild 1089–1109:** 480 → 496 in 6 Slotbildern, Schritte `2,3,3,3,2,3` =
  Index 12…17 derselben Kurve – **der Fallzähler wird nicht zurückgesetzt**.
- **ab Bild 1109:** läuft auf 496 weiter nach links (x 1033 → 985 …).

**Handler:** Art 9 → `$4201` (Bank 22, Datei `$58201`, Tabelle `$4040`).
Der Lauf der Figur und die Bodenprobe (`$4358`: Kachel am Anker, fest wenn
Block < `$48`) liegen in diesem Handler; die Fallschritte kommen aus der
gemeinsamen Kurve `$5B451`/`$5B488` (`[0,0,1,1,1,2,1,2,2,1,2,3,2,3,3,3,2,3,3,2,3,3]`),
die auch der Deckenfaller (Art 64) und der Landeläufer (Art 66) benutzen.
**Keine allgemeine Gegner-Schwerkraft:** Art 1 dreht an der Kante um
(`$44EA`/`$4462`, Phase 41c), Art 53/61/5 schweben (Phase 103).

**Nachbau (Änderung):** Im Läufer-Zweig fällt jetzt **nur Art 9**, wenn die
Kachel am Anker nicht fest ist, alle 4 Bilder um `FALL_SPEED[fallT]`; nach dem
Schritt wird die Figur aus der Kachel gehoben, damit die 2–3-px-Schritte nicht
sinken. `fallT` läuft weiter (wie im Original) und wird beim Erscheinen
zurückgesetzt. Nachbau-Messung mit Kamera 985: y 464 → 480 bei Bild 48,
auf 480 bis Bild 160 (x 1040), dann 480 → 496 bis Bild 184, danach 496.
Art 1, der Panzerstoß und der Pilz sind unberührt.

**Prüfungen (`pruefung.js`, 519 → 525):** neu „Art 9 L1 erscheint in der Luft
(y 464)“, „… fällt auf die Kante y 480“, „… fällt weiter auf den Boden y 496“,
„… bleibt nach der Landung auf 496“, „… läuft beim Fallen weiter nach links“
und die Gegenprobe „Art 53 L4 hält seine Höhe (y 192, Flieger)“.

**Regression:** `regress.js` „Level 1-32: ok“; Spurtest 3952 Bilder md5
`5310de13…` unverändert; `mario-land-2.html` lädt `kern.js?v=120`.

**Offen:** Ob andere Lauf-Arten (34, 5, 6, 61, 78, 87, 91 …) an einer Kante
fallen oder umdrehen, ist nicht gemessen – sie bleiben wie bisher.

## Phase 105: Art 9 im Browser geprüft, Takt deckt sich mit dem ROM (10.12.2026)

**Browser-Test (Chromium, `mario-land-2.html`, Level 1, Kamera 1010).** Der
Spielstand wurde über `MarioLand2.aktion('tick',{bilder:n})` schrittweise
weitergerechnet (nicht über die Browser-Bildrate), dann angehalten und
abfotografiert:

| Bild | Art 9 (x/y) | Bild |
|---|---|---|
| 6 | 1079/464 – in der Luft über dem Vorsprung | `temp/l1-art9-464.png` |
| 40 | 1070/475 – fällt | `temp/l1-art9-fall40.png` |
| 100 | 1055/480 – steht auf der Kante, läuft links | `temp/l1-art9-480.png` |
| 220 | 1025/496 – auf dem Boden weiter links | `temp/l1-art9-496.png` |

Die vier Bilder zeigen: erscheint in der Luft, fällt, läuft nach links, fällt
an der Kante weiter, läuft auf dem Boden. Vergrößerte Ausschnitte liegen als
`…-gross.png` daneben.

**Taktvergleich (Original-PyBoy-Bilder gegen Simulationsbilder):**

| Abschnitt | Original | Nachbau |
|---|---|---|
| Fall beginnt bei x 1076 | Bild 937 | Bild 10 (x 1076) |
| y 464 → 480 | 36 Bilder (937…973) | 36 Bilder (10…46) |
| Pause auf 480 bis x 1039 | 116 Bilder (973…1089) | 116 Bilder (46…162) |
| y 480 → 496 | 20 Bilder (1089…1109) | 20 Bilder (162…182) |
| y-Änderungen | je 4 Bilder | je 4 Bilder |

Alle vier Abschnitte stimmen bildgenau; der Slot rechnet in beiden Fällen nur
jedes vierte Bild, und die Schritte sind dieselben (1,1,1,2,1,2,2,1,2,3 und
2,3,3,3,2,3).

**Gegenproben (neu in `pruefung.js`, 525 → 530):**
- „Art 9 L1 aendert y nur im 4-Bild-Takt“ – alle Abstände sind Vielfache von 4.
- „Art 9 L1 braucht 36 Bilder bis y 480“.
- „Art 1 dreht an der Kante (x 576)“ – Original Wendepunkt x 575.
- „Art 1 laeuft nach der Drehung zurueck“ (bis x 608).
- „Art 1 bleibt dabei auf y 448“ – Art 1 fällt nicht.
- Weiter grün: „Art 9 haelt seine Hoehe (y 496)“ (fester Boden, Phase 103),
  „Art 53 L4 haelt seine Hoehe (y 192, Flieger)“ und alle Pilz-Prüfungen
  (Art 17).

**Ergebnis:** `node pruefung.js` 530/530; `regress.js` „Level 1-32: ok“;
Spurtest 3952 Bilder md5 `5310de13…` unverändert. `kern.js` wurde in dieser
Phase nicht geändert.

## Phase 106: Art 9 mit OBP1-Palette, Mario startet klein (10.12.2026)

### 1. Erster Gegner (Art 9, x 472/y 496) – falsche Palette

**Messung (PyBoy, L01, Bild 407, Slot `art 9, x 458, y 496`):** Die OAM-Einträge
des Gegners sind

| Bild-Y | Bild-X | Kachel | Attr |
|---|---|---|---|
| 120 | 98 | 177 | `$10` |
| 120 | 106 | 177 | `$30` |
| 128 | 98 | 178 | `$10` |
| 128 | 105 | 180 | `$30` |

Bit 4 (`$10`) steht damit an **allen vier Teilen**: der Gegner läuft über
**OBP1**. Register gelesen: `$FF48` (OBP0) = `$D0`, `$FF49` (OBP1) = `$38` –
OBP1 macht Farbindex 1 zur Stufe 3 (hell), OBP0 lässt ihn auf Stufe 1 (mittel).

**Zweiter Art-9-Gegner (x 1080):** identische Kacheln und derselbe Wechsel
zwischen den beiden Rahmen – die Zuordnung ist also nicht levelabhängig. Der
Rahmenwechsel läuft im Original alle **8 Bilder**: Kachelsatz `176,176,180,178`
(Bild +3…+9) und `177,177,178,180` (Bild +11…+17). `anim.js` hatte dafür schon
`frames [0,1]` mit `takt [8,8]` – die Kacheln stimmten, nur das Palettenbit
fehlte in den Teilen (die Listen aus `$C0B1` tragen es nicht).

**Ursache:** `spiel.js` wählt die Kachelscheibe über `attr & 0x10`
(`tiles.o0`/`tiles.o1`). In `anim.js` standen nur die Werte 0/32/64/96 – Art 9
wurde deshalb immer aus `o0` (OBP0) gezeichnet, die hellen Augen und Zähne
blieben dunkel.

**Änderung (`anim.js`):** neue Teilestätze `300`/`301` mit Bit `$10`, und
`saetze['1']['9']` / `saetze['2']['9']` zeigen darauf. Art 59 (gleiche Rahmen
in Satz 2) bleibt auf `0/1`, ebenso alle anderen Arten. `anim.js?v=1.9.2`
im HTML, damit der Browser die neue Datei lädt.

Die Sätze entstehen in `baue_anim.py` (`mit_palette`): es kopiert die
gemessenen Frames von Art 9 mit gesetztem Bit nach `300`, `301`, … und setzt
die Frame-Indizes um; der Takt bleibt. Damit ist `anim.js` reine Daten, und
ein Neu-Bauen erzeugt dieselbe Datei. (Zwischenstand war ein angehängter
JS-Block, der die Sätze beim Laden nachtrug.)

**Browser-Beleg:** `temp/l1-art9-palette.png` (Gegner bei x 466 mit hellen
Augen), Ausschnitt `temp/l1-art9-palette-gross.png`.

### 2. Mario startet weiterhin groß – im Arbeitsstand nicht reproduzierbar

Alle vier Wege im Browser (Chromium, `mario-land-2.html`) und im Kern gemessen:

| Weg | `power` | HUD | Bild |
|---|---|---|---|
| Neues Spiel, Level 1 | 0 | Normal | kleiner Mario (kein Weiß) |
| Level 1 direkt geladen (`aktion('level')`) | 0 | Normal | klein |
| Seite neu geladen | 0 | Normal | klein |
| Nach dem Tod (vorher `power 1`) | 0 | Normal | klein, Leben 2, Start 34/468 |
| Pilz aufgenommen | 1 | Super | groß (weiße Handschuhe) |

Der Unterschied zwischen klein und groß ist in den Grafiken genau **29 Pixel**:
`mario.png` hat dort `(155,188,15)`, `tiles/mario_f1.png` `(255,255,255)` – die
weißen Handschuhe und Schuhe. Umriss und Größe sind gleich (16 × 24, wie im
Original: OAM-Zeilen y 114/122/130).

**Gefundene Ursache:** Die Korrektur aus Phase 101 steht nur im Arbeitsordner.
`git show HEAD:spiele/mario-land-2/kern.js` enthält **kein** `mario.power = 0`
– seit dem 19.11.2026 wurde nichts committet. Die veröffentlichte Seite läuft
also noch mit dem alten Kern, in dem der Zustand nach einem Pilz erhalten
bleibt. Das erklärt „Mario startet weiterhin groß“; im Arbeitsstand ist er
klein.

**Neue Prüfungen (`pruefung.js`, 530 → 536):** „Neues Spiel startet klein
(power 0)“, „Super vor dem Levelwechsel“, „Levelwechsel beginnt wieder klein“,
„Art 9 zeichnet mit eigenen OBP1-Teilen (300/301, Bit $10)“, „Art 9-Kacheln
bleiben 176/177/178/180“, „Art 59 behält die alten Teile“. Die ersten zwei
Palettenprûfungen (Satz zeigt auf 300/301 / Teile tragen Bit $10) sind zu
einer geworden: sie sagten dasselbe zweimal, und beide Werte entstehen jetzt
an einer Stelle (`mit_palette`).
Weiter grün: „Pilz macht Mario groß“, „Tod setzt Mario wieder auf klein“,
Art 1 (Dreh an der Kante), Art 17 (Pilz-Pose), Art 9-Fall aus Phase 104/105.

**Ergebnis:** `pruefung.js` 536/536; `regress.js` „Level 1-32: ok“; Spurtest
3952 Bilder md5 `5310de13…` unverändert. `kern.js` in dieser Phase nicht
geändert.

**Nacharbeit (Review, 10.12.2026):** `anim.js` 14906 → **14294 Byte**, md5
`27005158…`. Die Laufzeitdaten sind Zeichen für Zeichen gleich (sortiertes
JSON von `window.ML2Anim` vorher/nachher, 13903 Zeichen), nur der angehängte
IIFE-Block ist weg. `pruefung.js` **557/557** (vorher 558, zwei Prüfungen
zusammengelegt).

## Phase 107: Geheimraum-Ausgang und Kamera beim Laufen nach links (10.12.2026)

### 1. Welche Röhre ist der Ausgang?

Die Blockebene des Nachbaus ist byteweise die ROM-Karte (Phase 41c: 12288/12288
gegen `$B000…$DFFF`), die Lagen sind also belegt:

| Röhre | Spalten | Mündung | Rand `$0A/$0B` | erreichbar? |
|---|---|---|---|---|
| Eingang | 71/72 | Zeile 28 (x 1136..1167, y 448) | Zeile 33 (y 528..543) | nein – liegt **über** der Raumdecke |
| Ausgang | 91/92 | Zeile 29 (x 1456..1487, y 464) | Zeile 36 (y 592..607) | ja – hängt in den Raum |

Der Raum liegt in Zeilen 34..39 (y 544..639), der Boden in Zeile 40. Der Rand
der Eingangsröhre steht in Zeile 33, also in der Hauptebene: Mario kommt im
Raum nicht heran. Nur der Rand der **zweiten** Röhre (x 1456..1487) hängt im
Raum. Der Nachbau nahm bisher jede Kachel `$0A/$0B` unter den Füßen – und die
erste war unerreichbar.

**ROM-Belege (Disassembly `home.asm`, PyBoy L01):**

- `$1189` (hinunter): `hKeysHeld` Bit 7, `$FFC2` Bit 4, `($FFC2 & $0F) - 5 < 7`
  → `$A221 = 16`, `$A460 = 5`.
- `$11C0` (hinauf): `hKeysHeld` Bit 6, dieselbe Ausrichtung → `$A221 = 32`.
- `$134F`: landet Mario auf `$A20D & $FE == $08` (Mündung), wird die Richtung 1
  gesetzt; `$15CF`: steht `$A20D & $FE == $0A` (Röhrenrand), Richtung 2.
- `$10EC`/`$1111`: Fahrt 2 px je Bild; Ende über `$1DFE` und `$1E36`
  (`$FFC0 + 44` an `x+12` und `x+20`, fest = Block < `$48`).
- `$1E7C`/`$1E8D`/`$1E9C`: Proben `$FFC0 + 20/32/40` an `x+11`/`x+20`.
- Ausrichtung gemessen (PyBoy, x-Sweep auf der Mündung): die Abwärtsfahrt startet
  nur bei x 1142, 1144 und 1146 – also `x mod 32` in 22..26, wie der Code
  verlangt (`Bit 4` gesetzt **und** `x & $0F` in 5..11). `$A221 = 1` gilt von
  x 1136 bis 1162.

**Änderung (`kern.js`):** Im Geheimraum (Mario unterhalb der Ruhehöhe der
Kamera + 96) löst auch die ROM-Probe `Y+20` ($1E9C) die Ausfahrt aus. Trifft
der Sprung den Rand von unten, setzt der Nachbau Mario in das Röhrenstück
(Fußprobe `Y+44` im Rand, Kopfprobe `Y+28` im Schacht). Grund: das Original hat
für den Raum eine eigene Karte, der Nachbau nur ein Bild je Level – darum hängt
der Rand hier 48 px über dem Boden und ist nur im Sprung zu treffen. Ohne diese
Regel endete die Fahrt sofort, weil `$1E36` Füße und Kopf frei sieht.

**Zweiter Fehler im Browser:** `mapKey` in `spiel.js` kannte **kein Hoch**
(`ArrowUp`/`KeyW` fehlten; nur die Weltkarte hatte die Richtung). Die
Röhrenausfahrt war mit Tastatur also gar nicht auslösbar. Ergänzt, und der
Hoch-Knopf des Steuerkreuzs wird im Level eingeblendet (`padHochZeigen(true)`).

### 2. Kamera beim Laufen nach links

**Messung (Nachbau, L01, x 1300 → Wand bei 1260):**

| | vorher | nachher |
|---|---|---|
| x | 1260 (steht) | 1260 (steht) |
| camX nach 60 Bildern | 1253 → 1239 | 1256 (ruhig) |
| Bild-X | 96 → 101 | 96 |
| nach 140 Bildern | Bild-X 173, Mario am Rand | Bild-X ≤ 96 |

**Ursache:** Die Kamera rechnete mit `dxX` aus der Bewegungsphase. Die
Wandkorrektur `$1413` (`x += 1` an der linken Wand) läuft aber am Bildanfang
davor: Mario wird 1 px herausgeschoben, läuft 1 px zurück, und die Kamera zählte
beides als Schritt. Sie wanderte dadurch Bild für Bild nach links, obwohl Mario
stand.

**Änderung (`kern.js`):** `dxNet = mario.x - xBildStart` (x am Bildanfang, vor
der Korrektur); Korrekturen gegen die Laufrichtung zählen nicht. Zusätzlich
bleibt Bild-X im Band (links 96 → `cam.x >= mario.x - 16`, rechts 47 →
`cam.x <= mario.x + 33`).

**Spurtest:** 3952 Bilder, md5 `e5c42b09…` (vorher `5310de13…`). Vergleich mit
der alten Kameralogik: **nur Spalte camX** weicht ab, in 106 von 3940 Bildern um
1 px; x, y und vx sind in jedem Bild gleich.

### 3. Geprüft

- `pruefung.js`: 537 → **554** Prüfungen, alle grün. Neu: Eingangsröhre erkannt,
  Abwärtsfahrt, Landung im Raum, Kamera folgt nach unten, Rand der Eingangsröhre
  in Zeile 33, beide Ränder lösen am Boden nicht aus, Ausfahrt startet, Mario
  verlässt den Raum nach oben, Kamera folgt, gleiche Stelle, bleibt sichtbar,
  Band links, kein Weiterlaufen an der Wand.
- `regress.js`: „Level 1-32: ok“.
- Browser (Chromium, echte Tasten): Mündung bei x 1157/y 420 (`a221` 1 nach 17
  Bildern), ↓ → Raum (1157/612, Kamera 1074/584), → bis x 1468, Sprung + ↑ →
  Fahrt ab Bild 18 (y 550 → 478, 2 px/Bild), Ende auf der Hauptebene bei
  x 1477/y 436, Kamera 1502/466. Danach 90 Bilder ← : Bild-X 55 → 96, bleibt 96.

**Offen (in Phase 108 erledigt):** Im ROM war der Raum hier noch nicht betreten
(der Bot kam nicht hinein); die Rückkehrkoordinate der ROM war deshalb nicht
gemessen. Phase 108 holt beides nach: Einstieg über den Abwurf von oben,
Ausfahrt über Sprung + ↑, Rückkehr x 1464/y 436, camY 442.

## Phase 108: Geheimraum-Ausfahrt im Original-ROM gemessen (10.12.2026)

### 1. Einstieg in den Raum (im Emulator gelöst)

Der frühere Fehlschlag ist reproduziert: Laufen und Laufen + Sprung über die
Mündung (Spalten 71/72) hinweg führen daran vorbei – bei x 1151 ist Mario auf
y 417 und `$A221 = 0`. Teleportieren **auf** die Mündung (y 404/436) schiebt ihn
durch die Seitenkollision 16 px nach links. Richtig ist der Abwurf von oben:
Mario bei x 1160/y 370 fallen lassen (x&15 muss 5..11 sein), er landet auf der
Mündung (`$A221 = 1`), dann ↓.

**Messung (PyBoy, L01, wiederholt):** x 1160/y 370 → Fall → `$A221` 1 →
↓: `$A221` 1→16, y 522→612, camY 516→623, Ende **stehend bei x 1144, y 612**,
`$A20D = $97` (Raumboden Zeile 40).

### 2. Ausfahrt über die zweite Röhre (neu, im ROM ausgelöst)

Röhre: Spalten 91/92 (x 1456..1487), **Rand `$0A/$0B` in Zeile 36 = y 576..591**
(Phase 107 nannte y 592..607 – das war Zeile 37), Schacht `$19/$1A` Zeilen 32–35,
Mündung `$08/$09` Zeile 29. Der Rand hängt 49 px über dem Raumboden (y 640).

Ablauf im ROM, mit echten Tasten ausgelöst und **3× reproduziert**:

1. Im Raum unter die Röhre laufen, **springen** und dabei ↑ halten. Der Sprung
   stößt mit dem Kopf gegen den Rand (y 582).
2. Der Kopftreffer läuft in `$15CF`/`$15F4`: steht unter den Füßen `$0A/$0B`,
   wird die Röhrenrichtung **2** gesetzt (ein Bild lang `$A221 = 2`).
3. `$11C0` (↑, `$FFC2` Bit 4, `(x & $0F) - 5 < 7`) startet die Fahrt:
   `$A221 = 32`, y −= 2 im Startbild, danach 2 px je Bild.
   **Ausrichtung gemessen (x-Sweep 1456..1491):** die Fahrt startet nur bei
   Kopftreffer-x **1461..1467** (`x & $0F` in 5..11) – genau die Bedingung des
   Codes. Ohne Ausrichtung bleibt es bei `$A221 = 2` und Mario fällt zurück.

**Messung der Fahrt (3× gleich):**

| Bild | x | y | camX | camY | `$A221` | Block unter den Füßen |
|---|---|---|---|---|---|---|
| Start | 1464 | 580 | 1400 | 620 | 32 | – |
| +20 | 1464 | 538 | 1400 | 584 | 32 | `$1A` |
| +40 | 1464 | 506 | 1400 | 560 | 32 | `$1A` |
| +60 | 1464 | 486 | 1400 | 480 | 32 | `$1A` |
| +80 | 1464 | 456 | 1400 | 440 | 32 | `$09` |
| Ende | 1464 | **436** | 1400 | **442** | **1** | `$60` |

**Rückkehr:** gleiches Level (L01), Mario steht **auf der Mündung** bei
x 1464/y 436 (Füße 464 = Oberkante Zeile 29), `$A221 = 1` ($08/$09 unter den
Füßen), Kamera camX 1400/camY 442 – also **Bild-Y 72** (`y - cam + 78`).
Standbild: `temp/phase108/ankunft_0..2.png`, Fahrt: `fahrt_*.png`.

### 3. Vergleich mit dem Nachbau und Änderung

Der Nachbau traf Level, Endposition (y 436), `$A221 = 1` und die 2 px/Bild
bereits. Abweichung war nur das **Bild**: die Kamera folgte der Ausfahrt mit
genau 2 px/Bild und blieb danach bei camY 466 (Bild-Y 48), das Original steht
bei camY 442 (Bild-Y 72) – 24 px zu tief.

**Änderung (`kern.js`):** Merker `rohrAusRaum`, gesetzt wenn die Aufwärtsfahrt
aus dem Geheimraum startet; am Fahrtende wird die Kamera auf den ROM-Wert
gesetzt (`cam.y = mario.y + 6`, geklemmt 72..704) statt eingefroren. Alle
anderen Röhren (auch die Aufwärtsfahrt aus L25) behalten den bisherigen Weg
über `camY0`.

**Nachbau danach:** Fahrtende cam.y 440, im Ruhezustand 448 (Phase-30-Regel
holt die Kamera 3 px/Bild auf die Kopfhöhe des Levels zurück), Mario y 436,
`$A221 = 1`, Level 1.

### 4. Geprüft

- `pruefung.js`: 554 → **558** Prüfungen, alle grün. Neu: Bild steht nach der
  Ausfahrt auf `y + 6` (ROM-Wert), Rückkehr steht auf der Mündung (y 436,
  `$A221 = 1`), Rückkehr im Hauptlevel, Bild bleibt oben (camY ≤ 448).
- `regress.js`: „Level 1-32: ok“, L1/L5/L19 unverändert.
- Spurtest (`temp/phase32/spur.js`, 3952 Bilder): **byte-gleich** zur Fassung
  ohne die Änderung (md5 `e5c42b09…`), also kein Einfluss auf normales Laufen,
  Springen, Wasser und Gegner.
- Kamera links/rechts: unverändert (Phase-107-Prüfungen grün).
- Browser (Chromium, echte Tasten, L01): Mündung x 1160/y 420 (`a221` 1), ↓ →
  Raum (x 1160/y 612), x 1466, Sprung + ↑ → `a221` 32, y 612 → 436 bei 2 px/Bild,
  camY 578 → 448, Ende stehend auf der Mündung (y 436, `a221` 1, Level 1).
  Standbild: `temp/phase108/browser_ausfahrt.png` – gleiche Ansicht wie die ROM
  (`ankunft_0.png`): Mario auf der Röhre, Fragezeichenblöcke links oben.

**Gemessene Restabweichung (nicht geändert):** die Kamera-**X** steht im ROM
nach der Ausfahrt bei 1400, Mario also bei Bild-X 144 (rechter Bildrand); der
Nachbau zentriert ihn (Bild-X 80, camX 1466). Ursache: im ROM folgt die Kamera
im Geheimraum gar nicht waagerecht, im Nachbau schon (eine Karte je Level);
beim Laufen nach links hält die Phase-107-Wandgrenze
`cam.x >= mario.x - 16` Bild-X sofort auf 96. Ein Satz von camX auf den
ROM-Wert brächte beim ersten Linksschritt einen 48-px-Sprung des Bildes –
deshalb bleibt es beim zentrierten Bild.
## Phase 115: Sprite 191 hat 0 Teile, Art 63 ist eine Plattform (10.12.2026)

**Frage:** Phase 89 ließ offen, woher die Objekte mit Sprite 191 ihr Bild nehmen
(L11 acht, L13 drei). Hier steht die Messung am ROM und am laufenden Spiel.

### 1. Startindex und Teile-Tabelle (ROM, statisch)

| Prüfung | Wert |
| --- | --- |
| `$8BC1[63]` / `$8BC1[81]` | 191 / 191 |
| `$CF11[191]` | `$4201`, erstes Byte `$80` → **0 Teile** |
| `$CF11[222]`, `$CF11[223]` | ebenfalls `$4201` → 0 Teile |

Der Sprite 191 ist damit kein fehlender Extrakt, sondern **absichtlich leer**.

### 2. L13, laufendes Spiel (PyBoy, `L13.state`)

Slot 0, Art 81, x 376 / y 440, 164 Bilder lang `+8 = 2`; `$FFDB` bleibt in
allen Bildern **191** (Paare `$FFDB`/`+F`: (191,1) 164×), OAM-Sprites in der
Nähe des Objekts: **0**. Auch ein von Hand auf Art 81 gestellter Slot mit
Index 191 zeichnet nichts. Art 81 bleibt unsichtbar.
Standbild: `temp/phase115/L13-art81.png`.

### 3. Art 63: Plattform über den Record-Pfad

Beide Handler in Bank 22 schreiben **nie** `$FFDB`:

- **Mode A `$5376`:** Sound 0, `$FFDE = $10`, `$FFDF = 1`, `$A478 = 1`; nach
  128 + 64 Bildern kommt das Objekt als **Art 62** wieder (dessen Handler setzt
  `$FFDB = $70` = 112).
- **Mode B `$6258`** (gilt in L11): Zustände über `$FFEC`/`$FFE8`, gezeichnet
  wird über `$72BF`. Der Code dort ist: `hl` = `[$FFD6]`/`[$FFD7]`, zweimal
  `dec hl`, `de = $FFD0`, `b = 5`, `call $3CAA`, danach `call $3AA0`. Ein
  Sprite-Index kommt nicht vor. **Korrektur Phase 122:** `$3CAA` kopiert
  5 **Byte**, keine 5 Teile (siehe 3a).

Das ist die Absenkplattform aus der Objekttabelle weiter oben. Ihr Bild kommt
also nicht aus `$CF11`.

### 3a. Nachtrag: 5 Byte statt 5 Teile (10.12.2026)

Die Angabe „5 Teile gehen per `call $3CAA` nach `$FFD0`“ ist falsch.

**`$3CAA` (Bank 0):** `2A 12 1C 05 20 FA C9`, also `ld a,[hl+]`, `ld [de],a`,
`inc e`, `dec b`, `jr nz`, `ret`. Es kopiert **B Bytes**, keine Teile.

**`$72BF` (Bank 22):** `ldh a,[$FFD6]`, `ld h,a`, `ldh a,[$FFD7]`, `ld l,a`,
`dec hl`, `dec hl`, `ld de,$FFD0`, `ld b,5`, `call $3CAA`, `call $3AA0`,
`$FFD8 = 1`. Mit `B = 5` landen **5 Byte** ab (`$FFD6` − 2) in
`$FFD0…$FFD4`.

**Wer `$FFD6` füllt:** Bank 2, `$7236`: `DE` = Slot + 6, `ld hl,$FFD6`,
`b = 5`, `call $3CAA` – der Verwalter kopiert 5 Byte **aus dem Slot** nach
`$FFD6…$FFDA`. Im ganzen ROM gibt es kein `ld [$FFD6],a`; `ld hl,$FFD6`
steht nur an zwei Stellen (Bank 2 `$723D`, Bank 22 `$72DD`).

**Messung im Emulator (L11, ein Slot von Hand belegt):**

| Slot | `$FFD6/$FFD7` | 5 Byte ab `$FFD0` | OAM-Sprites in der Nähe |
| --- | --- | --- | --- |
| Art 62, Index 153 | `$0000` | `00 67 00 02 D4` | 0 |
| Art 63, Index 191 | `$0000` | `00 67 00 02 D4` | 0 |

Bei Zeiger 0 liest `$72BF` ab `$FFFE`, also HRAM und ROM-Anfang – die fünf
Byte sind ein Füllwert, kein Record. Der Art-63-Zustand bleibt 0.

**Vergleich, echte Teile aus `$CF11`:**

| Index | Teile |
| --- | --- |
| 153 (Art 62) | 5 Teile: `[-8,-20,181,$20] [-8,-12,178,$20] [-8,-4,177,$20] [-8,4,180,$20] [-8,12,179,$20]` |
| 112 (Art 62) | 4 Teile: `[-16,-8,186,0] [-16,0,186,$20] [-8,-8,187,0] [-8,0,187,$20]` |
| 191 (Art 63) | 0 Teile |

**Herkunft der 5 Byte (Phase 123):** Die Liste `$AB06` hat **6 Byte je
Eintrag, Big Endian**: X hi/lo, Status, Y hi/lo, Art. L11 hat 35 Einträge,
davon 8 mit Art 63 und Status 0. Slot +6/+7 ist ein Zeiger (**Big Endian**)
auf Listeneintrag + 2, +8 = `01`, +9/+10 = `00 00`.

Das Art-63-Objekt bei x 776 / y 656 steht in `$AB36` als
`03 08 00 02 90 3F` (x = `$0308` = 776, Status 0, y = `$0290` = 656,
Art `$3F` = 63). Der Zeiger für Slot +6/+7 ist damit `$AB38`.

**Messung mit diesem Zeiger (L11, Slot 0 von Hand belegt):** `$FFD6/7` =
`AB 38` (Adresse `$AB38`), `$FFD0…$FFD4` = `03 08 00 02 90`, `$FFDB` = 191,
**0 OAM-Sprites** in 40 Bildern. `$72BF` liest damit die ersten 5 Byte des
Listeneintrags (X hi, X lo, Status, Y hi, Y lo). Auch mit richtigem Zeiger
zeichnet Art 63 nichts.

**Rücknahme:** Der Satz „das Format der Liste stimmt dort nicht“ war falsch.
Die damals gelesenen Werte (x 63491, y 28674) waren falsch gelesen; das
Format der Liste ist in Ordnung.

**Schreiber des Zeigers (Phase 126, Emulator):** Die Routine `$8C31` in
Bank 2 (CPU `$4C31`) schreibt den Zeiger. Sie schreibt `+6` bei `$8CB1` und
`+7` bei `$8CB7`; der Rückweg liegt bei `$8D62` und `$8D68`. `+6` bekommt das
hohe Byte der Eintragsadresse, `+7` das niedrige Byte + 2.

**Echter Spawn in L11 (Phase 126):** Haken bei `$4CB1` und `$4CB7` zeigten
`HL=AD06 A=AB` und `HL=AD07 A=38`. Danach stand der Slot als
`03 08 00 02 90 3F AB 38 01 00 00` da, und der Listeneintrag `$AB38` hatte
Status 2. In Bild 0/1 war `$FFD6/7` = `AB 38`, `$FFD0…` =
`03 08 00 02 90`, `$FFDB` = 191, und es gab 0 OAM-Sprites. In Bild 2 war der
Slot weg, weil Mario weit weg stand. Ein natürlicher Lauf von Bild 600 bis
1008 brachte keinen Art-63-Slot; für die Messung wurden die Spawngrenze
`$AF00/$AF01` = `$0308` und der Listenzeiger `$AF1E/$AF1F` = `$AB36` gesetzt.

Werkzeuge: `temp/phase122/dump63.py`, `record63c.py`, `suche_d6.py`,
`stellen.py`, `record63f.py`; `temp/phase123/liste_finden.py`, `slots_lesen.py`,
`art63_record.py`.

### 4. Der Gang nach x 776 ist offen, der Aufstieg bei x 480 blockt

- Art-63-Objekte in L11: x 776, 824, 1208, 1256, 1432, 1464, 2536, 2632 –
  alle mit Status 0 in der Objektliste (`$AB06`).
- Der Gang hinter der Mauer ist **offen**: Von x 600 läuft Mario mit Rechts und
  B gehalten bis **x 1008** (Bild 300) und bleibt dort stehen; die Kamera geht
  dabei über drei Schirme (SCX 0 → 91 → 166 → 241 → 60 → 96).
- Der einzige Blocker ist der **Aufstieg bei x 480**. Vom Levelstart
  (x 55, y 724) erreicht Mario in 300 Bildern x 480 und steht ab Bild 350 bei
  **x 483** (SCX 96) – auch mit Sprüngen alle 26 Bilder bis Bild 550.
- Die Kachel bei x 480 ist fest: gesetzte Ziele 400–490 landen wieder bei
  **x 400**, Ziele rechts davon bleiben stehen (520 → 526, 700 → 656,
  760 → 768, 1000 → 912, 1200 → 1168). x 496–528 ist frei, aber nur von
  rechts erreichbar.
- Kein Rohr in L11 (`$4C–$4F`: 0 Treffer). 26 Türkacheln `$50`, die nächsten
  bei x 1600 und x 2700 – beide hinter der Mauer.
- Kameragrenze `[80,704]`, Ziel bei Zelle `[174,46]` = x 2784.

### 4a. Nachtrag: neue Messung (10.12.2026)

Die frühere Aussage „der Weg nach x 776 fehlt“ war falsch. Werkzeuge:
`temp/phase117/probe_l11.py` (Mario setzen, 60 Bilder ohne Kamerasperre) und
`temp/phase117/art63_laufen.py` (Rechts und B gehalten, Sprung alle 26 Bilder,
600 Bilder).

| Lauf | Ergebnis |
| --- | --- |
| Start x 55 → rechts | x 480 bei Bild 300, danach **x 483** (SCX 96) bis Bild 550 |
| Start x 600 → rechts | **x 1008** bei Bild 300, dort bis Bild 600 |

| gesetzt auf | bleibt bei |
| --- | --- |
| 400, 440, 470, 480, 490 | **400** (Mauer) |
| 520 | 526 |
| 560 | 560 |
| 600 | 600 |
| 700 | 656 |
| 760 | 768 |
| 800 | 800 |
| 900 | 900 |
| 1000 | 912 |
| 1100 | 1100 |
| 1200 | 1168 |

**Der Teleport hält:** Mario bleibt nach dem Setzen von `$FFC2/$FFC3` und
`$A227/$A228` an der neuen Stelle; nur vor der Mauer wird er auf x 400
zurückgeschoben. Die frühere Angabe „ein Teleport im Emulator wird vom Spiel
zurückgesetzt“ trifft nicht zu.

**Art 63 erscheint trotzdem nicht.** In allen Läufen bleibt die Slotliste frei
von Art 63 – die Slots 0–5 tragen Art 17, 62, 62, 1, 80, 62 –, auch als Mario
bei Bild 100/150 an x 725/800 vorbeikam. Die acht Einträge behalten Status 0.
Der offene Gang allein bringt das Objekt also nicht in einen Slot.

### 5. Folge

Für Sprite 191 gibt es nichts einzutragen, deshalb bleibt `korrigiere_daten.py`
an dieser Stelle unverändert – erfundene Teile kommen nicht hinein. Damit Art 63
im Nachbau erscheint, braucht es die Plattform als eigenes Zeichenobjekt
(5 Teile aus dem Record). Art 81 bleibt unsichtbar wie im Original.

### 6. Werkzeuge

`temp/phase115/`: `art63_mess.py`, `art63_spawn.py`, `art63_slot.py`,
`art81_mess.py`, `diag.py`, `diag2.py`, `statisch.py`, `handler.py`,
`handler2.py`, `h63.py`, `h63b.py`, `h72.py`, `idx43.py`.

## Phase 127 (1.25.30) – kleiner Start, große Form, Herz, Kamera

Grundlage: PyBoy-Messungen am Original (Rev-B, `L01.state`), Node-Proben und
Chromium mit echten Tasten. Sicherung des Stands vor der Änderung:
`Documents\arbeit\temp\phase127\sicherung\`.

### 1. Mario wird nach dem Pilz weiß

*Ursache (Grafik, nicht Zustand):* Der Zustandswechsel war richtig – `K.init`
setzt `power 0`, der Pilz setzt `power 1` samt Meldung `super`. Falsch war das
Bild: `tiles/mario_f1..f3.png` waren reine Umfärbungen von `mario.png`
(80×24, gleiche Formen; `mario_f1` ersetzte nur `#9bbc0f` durch `#ffffff`,
117 Pixel). Deshalb ein weißer kleiner Mario statt des großen.

*ROM-Beleg (OAM, VRAM):* Kleiner Mario ist 16×24 (drei OAM-Reihen y 98/106/114,
Kacheln 64/65/80/81/96/97), Super/Hase/Feuer sind **16×32** (vier Reihen ab
y 90; die Füße bleiben auf derselben Höhe, der Körper wächst 8 px nach oben).
Hase trägt die Ohren in der obersten Reihe (Kacheln 116/117), Feuer zusätzlich
ein Hutsprite. Die Todespose bleibt in allen Zuständen 24 px hoch.

*Korrektur:* `tiles/mario_f1..f3.png` sind jetzt die aus dem ROM gelesenen
Blätter (80×32, fünf Posen: stehen, laufen 1/2, Tod, ducken). `spiel.js`
zeichnet Formen 32 px hoch ab `dy − 8`, Ducken aus dem unteren 16-px-Streifen;
die gezeichneten Hasenohren entfallen, weil die Ohren im Sprite stecken.
Kontrolle: `mario_0` (klein) ist in der Stehpose pixelgleich mit `mario.png`
(0 abweichende Pixel).

*Test:* `fehler127.js` (Chromium, echte Tasten): Start `power 0`, Pilzblock bei
x 680 gibt den Pilz frei, Aufnahme ergibt `power 1`; das Blatt ist 80×32 und
enthält **0 weiße Pixel**. Bilder: `temp/phase127/browser/1-start-klein.png`,
`1-nach-pilz-gross.png`.

### 2. Kamera beim Zurücklaufen

*Messung statt Vermutung:* Im Original (PyBoy, Bild für Bild) hält die Kamera
Mario rechts auf Bild-X 47, links auf 96. Beim Wechsel rechts → links zieht sie
mit **2 px je Mario-Pixel** nach (camX 211 → 115 bei Mario 259 → 211, also 96 px
Kamera auf 48 px Weg), danach 1:1; Bild-X steht dann still auf 96. Genau diese
Werte liefert der Nachbau (`kamera_rom3.py` gegen `fehler127.js`): 91
Bewegungsbilder, kein Rückwärtsschritt, kein Sprung über 3 px, keine Phase mit
laufendem Mario und stehender Kamera, Band 96 erreicht. Die senkrechte Kamera
ändert sich im Lauf nur 3-mal und ohne Richtungswechsel.

*Ergebnis:* Die Kamerapfade in `kern.js` bleiben unverändert – der sichtbare
Versatz beim Umdrehen ist das Richtungsband des Originals (47 → 96), keine
Fehlfunktion des Nachbaus. Offen bleibt nur eine kleine Abweichung: das
Original beginnt das Nachziehen ~4 Bilder nach dem Tastendruck, der Nachbau
sofort.

### 3. Herz nach dem Stern

*Ursache:* Art 21 ist das zweite Herz (`ITEM_ART` 15/21, Sprite `$1D`,
Extraleben). In `kern.js` stand `o.kind === 21` in der `deko`-Bedingung; die
Zeile `if (o.deko) continue;` übersprang damit **jedes** Art-21-Herz vor der
Kontaktprüfung – unabhängig vom Stern (L01: Herz bei x 2424 blieb mit
`tot:false`, `aktiv:true`, `deko:true` liegen). Nur das Art-15-Herz bei x 3192
war aufnehmbar.

*Korrektur:* Art 21 ist keine Deko mehr; Deko bleibt allein der L05-0x5D-Effekt
ohne Status `$4D`. Der Stern blockiert weiterhin nichts: `unverwundbar` wirkt
nur gegen Gegner, Items laufen im Kontaktzweig davor.

*Test:* `temp/phase127/pruefung_herz.js` – Art-21-Herz ohne Stern +1 Leben,
mit Stern +1 Leben (Stern läuft weiter), Art-15-Herz mit und ohne Stern +1,
Pilz nach Stern `power 0 → 1`. Browser (`fehler127.js`): Herz Art 21 ohne Stern
3 → 4, Stern aktiv, Herz Art 15 mit Stern 4 → 5, Pilz nach Stern `power 1`.

### Werkzeuge und Dateien

`kern.js` (Deko-Bedingung), `spiel.js` (1.25.30, Zeichnung der Formen),
`tiles/mario_f1..f3.png` (neue ROM-Blätter), `mario-land-2.html` (Stempel
`kern.js?v=123`, `spiel.js?v=143`), `fehler127.js` (neu, Browsertest).
Proben: `temp/phase127/mario_rom.py`, `kamera_rom3.py`, `kamera_rennen.js`,
`kamera_y.js`, `pruefung_herz.js`, `mario_jitter.js`, `bgshift.py`.
`pruefung.js` 557/557, `integration.js` 18/18, `regress.js` und `spur.js` ohne
Abweichung.

## Phase 128 (1.25.31) – Bildzittern beim Scrollen behoben

*Ursache:* `passeFeld()` rechnete den Anzeigemaßstab als Bruchzahl
(`min(Breite/160, Höhe/144)`, gemessen **3,35** auf 900 × 800 → Leinwand
536 × 483). Mit `image-rendering:pixelated` bekommt bei einem krummen Maßstab
jede Spielspalte 3 oder 4 Bildschirmspalten. Beim Scrollen wandern diese Kanten
gegeneinander, das Bild zittert – am stärksten, wenn die Kamera schnell läuft,
also beim Zurücklaufen mit doppeltem Schritt.

*Kamera selbst:* unverändert richtig. Sie hält Mario rechts auf Bild-X 47,
links auf 96, und zieht beim Umdrehen mit 2 px je Mario-Pixel nach; das ist im
Original (PyBoy, Bild für Bild) genauso gemessen (camX 211 → 115 bei Mario
259 → 211). Kein Rückwärtsschritt, kein Sprung über 3 px, keine Phase mit
laufendem Mario und stehender Kamera (`fehler127.js`, 91 Bewegungsbilder).

*Korrektur (`spiel.js`):* `passeFeld()` nimmt jetzt den ganzzahligen Maßstab
(`Math.floor`, mindestens 1) und setzt die Leinwand auf `160·s × 144·s`. Der
Faktor steht in `#screen[data-massstab]`.

*Gemessen (Chromium, echte Seite):* 900 × 800 → **3×**, Leinwand 480 × 432;
1280 × 800 → 3×, 480 × 432; 1920 × 1080 → **5×**, 800 × 720; 390 × 844 →
**2×**, 320 × 288; überall `scrollWidth` = Fensterbreite, also kein
Querscrollen.

*Beleg vorher/nachher* (`temp/phase128/kantenmessung.js`, 900 × 800, Kamera mit
`TGKern.kameraQS` auf 1000 … 1021 gesetzt, Mario steht; gemessen wird die
Kante im Screenshot von `#screen`, also im skalierten Bild):

- alter Maßstab 3,35 (536 × 483): die Spaltenbreiten im Screenshot sind 3 oder
  4 px (Messzeile: 3, 4, 7, 10, 13, 17 …). Starke Kanten wandern bei 3
  Kamera-px um 10 px; 2 von 19 Schritten sind 11 px. Im selben Bild (Kamera
  1000 → 1003) geht Kante x 134 um 10 px zurück, Kante x 401 um 11 px – das
  Bild verzerrt sich dabei um 1 px.
- neuer Maßstab 3 (480 × 432): alle Spaltenbreiten sind Vielfache von 3
  (3, 6, 9, 12, 15, 30). Alle 28 gemessenen Kantenschritte sind exakt −9 px;
  linkes, mittleres und rechtes Bilddrittel verschieben sich gleich weit.

*Grenze der Erklärung:* Die Kamera selbst läuft nicht in gleichen Schritten.
Beim echten Zurücklaufen mit Renntaste (`temp/phase128/kamera_schritte.js`):
−2 px in 24 Bildern, −3 px in 10 Bildern (Mario läuft schneller), −1 px in 7
Bildern (Taste los). Bei 3× werden daraus exakt −6/−9/−3 px. Der krumme
Maßstab hat also 1 px Zittern der Kanten hinzugefügt; die 2-/3-px-Schritte der
Kamera sind Spielverhalten und bleiben.
`fehler127.js` 19/19, `pruefung.js` 557/557, `integration.js` 18/18.

## Phase 129 (1.25.32) – Anzeige bei Windows-Skalierung 125/150 %

*Fehler:* `passeFeld()` rechnete den Maßstab in CSS-Pixeln. Bei 125 % und
150 % Geräteskalierung werden daraus krumme Gerätepixel: 3 CSS-Pixel sind
3,75 bzw. 4,5 Gerätepixel. Gemessen (Chromium, 900 × 800, Screenshot von
`#screen`, Spaltenbreiten in Gerätepixeln): bei 125 % sind die Spielspalten
3 oder 4 px breit, bei 150 % 4 oder 5; bei 100 % und 200 % sind sie gleich
breit (3 bzw. 6). Die Kanten zittern also auf genau den Rechnern wieder, auf
denen 125 % oder 150 % eingestellt ist.

*Korrektur (`spiel.js`):* `passeFeld()` wählt den Faktor jetzt in
Gerätepixeln (`window.devicePixelRatio`), ganzzahlig, und teilt die CSS-Größe
durch den Faktor: `k = max(1, floor(min(Breite·dpr/160, Höhe·dpr/144)))`,
Leinwand `160·k/dpr × 144·k/dpr`. Bei 100 % bleibt alles wie vorher.

*Gemessen (Screenshot):* 100 % → 3 Gerätepixel je Spielspalte, Leinwand
480 × 432 CSS; 125 % → 4, 512 × 460,8; 150 % → 5, 533,3 × 480; 200 % → 6,
480 × 432. Überall sind alle Spielspalten gleich breit.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.

## Phase 130 (1.25.33) – Zeitablauf, Start klein, Stern und Herz

**Zeitablauf (neu repariert):** Die Levelzeit sank alle 40 Bilder um 1, bei 0
passierte aber nichts. Das Level lief mit „Zeit 0“ weiter, und nach einem Tod
blieb die Zeit auf 0 stehen. *Korrektur (`kern.js`):* Bei 0 ruft der Kern
`stirb()` auf (Original: `$A224 = 128`, siehe Phase 61), und `neustart()` setzt
die Zeit wieder auf `daten.zeit`.

*Gemessen (Chromium, L01):* Start `zeit 400`, `leben 3`. Mit `TGKern.setZeit(2)`
nach 0,7 s `zeit 0`, `leben 2`, `tot 40`. Nach dem Neustart `zeit 400`,
`leben 2`, `x 34`, keine Seitenfehler. Prüfhaken `TGKern.setZeit(n)` nur für
Tests. `pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.

**Start klein und Pilzverwandlung:** schon in Phase 127 behoben (echte
ROM-Blätter `tiles/mario_f1..f3.png`, 16×32, kein Weiß). Erneut geprüft:
Start `power 0`, Pilzblock x 680 gibt den Pilz frei, Aufnahme `power 1`,
Blatt 80×32 mit 0 weißen Pixeln.

**Stern und anschließende Herzaufnahme:** schon in Phase 127 behoben (Art 21
war fälschlich `deko`). Erneut geprüft (`fehler127.js`): Herz Art 21 ohne Stern
3 → 4, mit Stern 3 → 4 und der Stern läuft weiter, Art 15 mit Stern 4 → 5,
Pilz nach Stern `power 0 → 1`. Zusätzlich 12 weitere Level per Kontakt geprüft
(Phase 129/Herzen), überall +1 Leben ohne Stern.

## Phase 131 (1.25.34) – Erreichbarkeit aller Level und Ausgänge

**Bot mit echter Physik** (`temp/phase131/bot_level.js`): Der Bot nutzt nur die
Tasten (rechts/links, Rennen, Sprung) und den echten Kern (`kern.js`). Gegner
sind über den neuen Prüfhaken `TGKern.ohneGegner()` entfernt, damit nur die
Strecke zählt; Plattformen und Items bleiben. 9000 Bilder je Level.

*Ergebnis:* 5 Level bis zum Ausgang (L02, L26, L28, L31, L32). 5 weitere
erreichen den Ausgang bis auf 21 px (L05, L12, L13, L15, L30). 7 Level haben
keinen Ausgang (L06, L10, L14, L17, L20, L24, L25 – Bosslevel, Phase 17).
Die übrigen stoppen vorher an Stellen, die der Bot nicht meistert; das ist
eine Grenze des Bots, keine Sackgasse: die Kacheldaten sind unverändert aus
der ROM.

**Alle Ausgänge mit der Engine geprüft** (`temp/phase131/ausgaenge.js`):
35 Zielkacheln in 25 Leveln, jede einzeln berührt. 28 normale (4A) und
7 geheime (4B) lösen den richtigen Abschluss aus. L29 liegt unter Wasser; der
Ausgang (4A bei x 1504/y 448) löst aus, sobald Mario auf der richtigen Höhe
ist (gemessen: `setze(1500, 449)` → `sieg normal`).

**Die 7 geheimen Ausgänge im Browser** (`temp/phase131/geheim_browser.js`,
Chromium): L03 3808/160, L08 2528/736, L09 3808/464, L16 3808/720,
L18 3040/240, L19 3040/176, L21 3808/464 – jeder meldet `sieg geheim`, keine
Seitenfehler.

**Sackgassen:** keine gefunden, deshalb keine Änderung an den Leveldaten.
Offen bleiben allein die 7 Bosslevel ohne Ausgang (nächste Aufgabe).

`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.

## Phase 132 (1.25.35) – Bosslevel abschließbar

Die Level 06, 10, 14, 17, 20, 24 und 25 haben keinen Zielblock. Der echte
Bossraum und sein Auslöser sind im ROM nicht belegt (Phase 18: kein Boss am
Levelende, `$A2B4`/`$A2DC` bleiben 0). Deshalb ist der Boss hier **Ersatz**, kein
ROM-Nachbau.

- **Ort:** `bossPlatz()` sucht von rechts die erste Stelle mit tragendem Grund
  und 160 px Luft darüber (Mario muss von oben fallen können).
- **Figur:** `bossBauen()` nimmt die größte Gegnerfigur des Levels; Arten ohne
  Grafik (53, 62, 63, 81, 98, 99) sind ausgeschlossen. Gezeichnet wird sie mit
  doppelter Kachelgröße (`spiel.js`, `kachel(..., groesse)`).
- **Kampf:** Der Boss folgt Mario mit 0,5 px/Bild, höchstens ±96 px um seinen
  Startplatz. Drei Treffer besiegen ihn; Treffer sind Stampfen, im Mondlevel
  (L20, modus 1) auch Kontakt aus der oberen Hälfte oder mit A gehalten.
  Seitenkontakt schadet Mario. Nach 70 Bildern Fall meldet der Boss
  `sieg = 'boss'`.
- **Anzeige:** HUD zeigt `Boss: n/3`, nach dem Sieg `Boss besiegt`; die
  Levelauswahl kennzeichnet die sieben Level mit `· Boss` statt
  `· Abschluss nicht belegt`.
- **Neustart:** Ein Tod setzt Boss-HP und Position über `objektZurueck` zurück.

**Geprüft:** `node --check` für `kern.js`/`spiel.js`; `pruefung.js` 557/557,
`integration.js` 18/18, `fehler127.js` 19/19. Node-Test
`temp/phase132/boss_node.js`: alle 7 Bosse mit 3 Treffern besiegt, kein
Lebensverlust. Browser (Chromium, echte Spielschleife,
`temp/phase132/boss_browser.js`): alle 7 Level enden mit `sieg boss`, HUD
`Boss besiegt`, Leben 3; Screenshots `kampf-L6.png`/`kampf-L25.png` zeigen den
doppelt großen Boss.

## Phase 133 (1.25.36) – Piranha- und Kanonen-Geschosse

Beide Geschosse kommen aus der ROM; nur Tempo und Lebensdauer sind nicht
gemessen und deshalb gesetzt.

- **Feuer-Piranha (Art 13, `$58541`):** Am Ende der offenen Maulphase (Zustand 2)
  feuert sie. Grafik aus Anim 14 (`$CF11`/Aufnahme Phase 13): zwei Frames,
  Kacheln 205/206, je 4 Bilder, Motiv 8 × 8 px, Versatz −8/−4. Flug geradeaus
  auf Mario zu, 1 px/Bild, höchstens 240 Bilder, Wand löscht das Geschoss.
  Mario verliert bei Kontakt einen Zustand bzw. ein Leben.
- **Kanonen-Ameise (Art 77, Level 11+, `$5A773`):** Im Schussbild (Zustand 3,
  Timer 0) entsteht Sprite `$91` aus `$CF11`: sechs Teile, 16 × 24 px
  (Kacheln 216, 217, 218, 221, 220, 225 gespiegelt). Richtung zu Mario,
  2 px/Bild; steht Mario über der Figur, geht der Schuss 0,75 px/Bild nach
  oben. Lebensdauer 240 Bilder, Wand löscht ihn.
- **Grenze:** Höchstens sechs Geschosse gleichzeitig. Beim Neustart nach einem
  Tod verschwinden sie (wie die Feuerbälle, `kind0` fehlt).
- **Anzeige:** keine neue Anzeige; die Objekte laufen als `klasse:'geschoss'`
  durch denselben Zeichner wie die Gegner.

**Geprüft (Node, `temp/phase133/geschosse_node.js`):** L12 Kanone erscheint,
fliegt 16 px in 8 Bildern und endet nach 123 Bildern; L22 Piranha erscheint,
fliegt 8 px in 8 Bildern und endet nach 230 Bildern; Kontakt kostet ein Leben
(`leben 3 → 2`, `tot 136`). Browser (`temp/phase133/geschosse_browser.js`):
L12 Schuss 288/470, 64 px in 0,4 s, danach weg; L22 Schuss 939/488, 32 px in
0,4 s, danach weg, Mario verliert ein Leben; keine Seitenfehler.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.
Screenshots `temp/phase133/kanone-L12.png`, `piranha-L22.png`.

## Phase 134 (1.25.37) – ROM-Ton 17 beim Kanonen-Schuss

Die Kanonen-Ameise (Art 77) löst beim Schuss den ROM-Effekt 17 aus
(`$5A773`, Tonaufruf im Schussbild). `kern.js` meldet den Auslöser jetzt als
`letzteMeldung 'schuss'`, so wie es Feuerball und Panzer schon tun.

- **Klang:** Die Klangdaten von Effekt 17 sind nicht dekodiert. `spiel.js`
  spielt deshalb einen kurzen Ersatzton (784 Hz, dann 988 Hz, 0,05 s Abstand,
  Rechteck, Lautstärke 0,07) — anders als Münze, Gegner, Panzer und Feuer.
- **Einmal je Schuss:** Der Ton hängt am Schussbild, nicht am Geschoss. Er
  kommt also einmal pro Auslösung, nicht pro Flugbild.
- **Prüfhaken:** `window.__ml2Toene` zählt alle kurzen Effekte;
  `window.__ml2Tone` nennt den letzten (`muenze`, `gegner`, `panzer`, `feuer`,
  `schuss`).

**Geprüft im Browser (`temp/phase134/ton_browser.js`, Chromium):** Münze,
Feuerball, Gegner (Sternkontakt), Panzer (Aufnehmen) und ROM-Ton 17 (L12,
Kanonen-Ameise) spielen je genau einmal, Ton 17 bleibt nach 0,35 s aus,
keine Seitenfehler. `pruefung.js` 557/557, `integration.js` 18/18,
`fehler127.js` 19/19. Screenshot `temp/phase134/ton17-L12.png`.

## Phase 135 (1.25.38) – die 319 Schwebeobjekte

Alle 24 Arten der Gruppe „Vertikal/Schweben“ waren schon einzeln behandelt
(Arten 7, 12, 13, 17, 18, 19, 20, 21, 25, 40, 41, 47, 58, 62, 63, 64, 65, 66,
67, 80, 86, 95, 97, 102). Neu gemessen im Original (PyBoy, ROM Rev-B, je
Savestate `L01`–`L26`, Mario läuft nach rechts, Abtastung jedes Bildes über
`$AD00 + Slot*$20`):

| Art | Level | Probe | x-Spanne | y-Spanne |
| --- | --- | --- | --- | --- |
| 20 (`$14`) | L01 | 2440/440, 182 Bilder | 0 | **0** |
| 20 (`$14`) | L02 | 392/424, 182 Bilder | 0 | **0** |
| 20 (`$14`) | L26 | 920/440, **3575 Bilder** | 0 | **0** |
| 21 (`$15`) | L01 | 2424/440, 182 Bilder | 0 | **0** |
| 21 (`$15`) | L03 | 984/136, 213 Bilder | 0 | **0** |
| 21 (`$15`) | L18 | 248/408, 264/408, 904/200, je 179–183 B | 0 | **0** |
| 19 (`$13`) | L03 | 2184/680, 1254 B und 262 B | 0 | **0** |
| 25 (`$19`) | L03/L18 | 1944/408, 2392/40, 599/183 B | 0 | **0** |

Beide bisher offenen Arten **20 und 21 stehen völlig still** – bisher lief für
sie die alte Sinusbewegung (±0,4 px je Bild). `kern.js` setzt die Arten 18,
19, 20, 21, 22 und 25 jetzt jeden Bild auf `y = y0`; die bewegten Arten
bleiben unverändert. **Offen:** Art 63 (Absenkplattform in L11) – ihre
ROM-Bewegung ist beschrieben, aber Sprite 191 hat keine Zeichenteile
(Phase 89/95), deshalb nicht eingebaut.

**Geprüft (Node, `temp/phase135/vertikal_node.js`):** 123 Objekte der
Still-Arten in 30 Leveln, 200 Bilder je Objekt, **0 mit Drift**; Gegenprobe
Art 12 in L22 bewegt sich (224 px Spanne). Browser
(`temp/phase135/vertikal_browser.js`): L1 Art 20/21 auf 2440/440 und
2424/440, nach 1,5 s unverändert, Art 21 auf `y0`; L22 Art 12 schwebt
(481 → 484). Keine Seitenfehler. `pruefung.js` 557/557, `integration.js`
18/18, `fehler127.js` 19/19. Screenshot `temp/phase135/still-L1.png`.

## Phase 136 (1.25.39) – ROM-Ton 17 aus der ROM gelesen

Der Ersatzton aus Phase 134 ist ersetzt. Kette und Bytes (ROM Rev-B, Datei-
Offsets; CPU-Adresse = Bank × $4000 + Offset − $4000):

- **Verteiler:** `$46FA` (Bank 4, Datei `0x106FA`), 16-Bit-Zeiger je Effekt.
  Eintrag 17 liegt bei `$471A` und zeigt auf `$4C72` (Datei `0x10C72`).
- **Handler `$4C72`:** `21 89 4C E5 18 D4` = `ld hl,$4C89; push hl; jr $4C4C`.
  Der gemeinsame Teil setzt `$A52F=8`, ruft `$4E58` und `$111FF` und springt
  nach `$10DF8`; dort wird `$A471` gesetzt und `$111C7` schreibt **5 Bytes
  nach `$FF1A`–`$FF1E` = NR30–NR34**, danach das 6. Byte nach `$A502`.
- **Klangdaten bei `$4C89` (Datei `0x10C89`), 6 Bytes:**

  ```
  80 D8 20 C0 C6 02
  ```

  | Byte | Register | Wert | Bedeutung |
  | --- | --- | --- | --- |
  | 0 | NR30 | `$80` | Wellenkanal an |
  | 1 | NR31 | `$D8` | Länge 256 − 216 = 40 Schritte = 0,15625 s |
  | 2 | NR32 | `$20` | Pegel 25 % |
  | 3 | NR33 | `$C0` | Frequenz nieder |
  | 4 | NR34 | `$C6` | Frequenz hoch 6 + Startbit |
  | 5 | `$A502` | `$02` | Zähler für den Treiber |

- **Frequenz:** 11 Bit = `$6C0` = 1728; 131072 / (2048 − 1728) = **425,56 Hz**.
- **Wellenmuster:** `$4E58` setzt `hl=$5B96`, `$4E43` schaltet den Kanal aus,
  `$52A7` kopiert 16 Bytes nach `$FF30`–`$FF3F`. Bytes bei `$5B96`
  (Datei `0x11B96`): `CC CC CC CC 00 00 00 00 CC CC CC CC 00 00 00 00`
  — vier Schritte hoch, vier tief, also ein Rechteck mit 50 % Tastgrad.

`spiel.js` spielt jetzt 425,56 Hz, 0,15625 s, Pegel 25 % mit einem
Rechteck-Oszillator; das trifft die gelesene Wellenform. Die Werte stehen als
`window.__ml2Ton17` bereit (`bytes`, `wellenBytes`, `freq`, `dauer`, `pegel`).

**Geprüft im Browser (`temp/phase136/ton17_browser.js`, Chromium):** Bytes und
Wellenmuster stimmen, Frequenz 425,56 Hz, Dauer 0,15625 s; L12-Kanone feuert
einmal, der Oszillator startet mit 425,56 Hz (`square`), klingt 0,166 s
(0,156 s Klang + 0,01 s Ausblenden), kein zweiter Ton, keine Seitenfehler.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.
Screenshot `temp/phase136/ton17-L12.png`.

## Phase 137 (1.25.40) – weitere ROM-Effekte (Münze, Feuer, Glocke)

Der Effekt-Verteiler `$46FA` (Bank 4) hat 24 Einträge; jeder Handler lädt
einen 6-Byte-Record (5 Bytes → NR30–NR34, 1 Byte → `$A502`) und ein
16-Byte-Wellenmuster (`$5B86/$5B96/$5BD6/$5BE6`, kopiert von `$52A7` nach
`$FF30`–`$FF3F`). Gelesen:

| Effekt | SFX | Record | Wellenmuster | Frequenz |
| --- | --- | --- | --- | --- |
| Münze | 7 | `$4A28` = `80 00 20 00 82 02`, `$4A26` = `00 10 80 00 20 00`, `$4A2E` = `80 00 40 00 82 02` | A `$5B96` | 85,3 Hz |
| Feuerball | 0x0B | `$4B14` = `80 00 20 00 84 01` | A `$5B96` | 128 Hz |
| Glocke | 0x0C | `$4BBC` = `80 00 40 00 84 01` | A `$5B96` | 128 Hz |
| Block | 1 | `$47D1` = `80 E2 20 80 C6 02` | B `$5BD6` | 340,8 Hz |
| Bump | 2 | `$4866` = `80 DA 20 8A C7 02` | C `$5BE6` | 1114 Hz |
| Rohr | 5 | `$4988` = `80 10 20 C0 86 02` | C `$5BE6` | 425,6 Hz |

Wellen A = `CC CC CC CC 00 00 00 00` (2×, Rechteck), B = ansteigende Rampe
`0F 0F 1F 1F … 70 70`, C = `08 08 00 22 44 88 AA CC 66 00 44 00 00 44 00 00`.

`spiel.js` spielt Münze, Feuerball und Glocke jetzt aus diesen Records. Der
Klang wird als `PeriodicWave` aus den 4-Bit-Werten des Wellenmusters gebaut;
Frequenz = 131072 / (2048 − Frequenzbits), Dauer = (256 − NR31)/256 s
(bei NR31 = 0 ersatzweise 0,22 s). Die Werte stehen als
`window.__ml2RomEffekte`.

**Grenzen:** Nur die erste Note je Effekt klingt. Die Wiederholungen, das
Stoppen und die Tonhöhen-Fahrten macht der Treiber im Bildtakt; dieser Teil
ist nicht nachgebaut. Deshalb klingen Münze, Feuer und Glocke tiefer und
kürzer als im Original (Münze 85 Hz statt der gehörten zwei hohen Töne).
Block, Bump und Rohr sind gelesen, aber noch keinem Spielereignis zugeordnet.
Musik ist weiter offen.

**Geprüft (Chromium, `temp/phase137/rom_browser.js`):** drei Records der
Münze geladen, Münze spielt 2 hörbare Noten mit 85,3 Hz, Feuerball 128 Hz,
Glocke 128 Hz (Glocke über `aktiviereQS(23,0)` und Mario auf y 405 berührt),
keine Seitenfehler. `pruefung.js` 557/557, `integration.js` 18/18,
`fehler127.js` 19/19. Screenshot `temp/phase137/rom-effekte.png`.

## Phase 138 (1.25.41) – Bildtakt der Effekte

Der Ablauf im Treiber ist jetzt gelesen:

- Der Verteiler setzt vor jedem Handler-Aufruf **`de = $A502` (Bildzähler)**
  und **`bc = $A506` (Stufenzähler)** und springt über die Tabelle `$46FA`
  in den Handler.
- **`$51B3`** = `ld a,[de]; dec a; ld [de],a; ret` (Zähler herunter).
  **`$51B7`** = `ld a,[bc]; inc a; ld [bc],a; ret` (Stufe hoch, A = Stufe).
  Jeder Handler beginnt mit `call $51B3; ret nz`: solange `$A502` nicht 0 ist,
  bleibt die Note stehen. Bei 0 wird `$A506` erhöht und die nächste Stufe
  geladen.
- **`$10DF8`** kopiert den Effekt nach `$A471`, löscht `$A502/$A506`, schreibt
  die 5 Bytes nach NR30–NR34 und das **6. Byte des Records nach `$A502`**.
  Damit ist das 6. Byte der Startwert des Bildzählers, also die Dauer der
  Stufe.
- **`$51FF`** liest Record-Byte 3 und das untere Nibble von Byte 4 nach
  `$A533/$A534` (Hüllkurve). **`$521E`** schreibt daraus NR33/NR34 und die
  Tonhöhe; für die Tonhöhen-Fahrt ist dieser Teil noch nicht nachgebaut.
- Die Münze hat drei Stufen: `$4A28` (Ton, Zähler 2), `$4A26` (Kanal aus,
  Zähler 0) und `$4A2E` (Ton, Zähler 2). Der Kanal-aus-Record ist die Pause.
  Feuerball und Glocke haben je eine Stufe mit Zähler 1.

`spiel.js` spielt die Records jetzt als **Folge** mit Pausen und Stopp:
Stufe = 6. Byte × 4 Bilder (bei 60 Hz). **Nicht gemessen:** wie viele Bilder
eine Zähler-Einheit im Original dauert; 4 Bilder ist gesetzt. Die Tonhöhe
bleibt konstant, weil die Hüllkurven-/Fahrten-Logik (`$521E`) fehlt.

**Geprüft (Chromium, `temp/phase138/bildtakt_browser.js`):** Münze = zwei
klingende Noten (85,3 Hz) mit 0,211 s Abstand und je 0,143 s Dauer (die
Mittelpause ist der Kanal-aus-Record), Feuerball = eine Note 128 Hz / 0,077 s,
Glocke = eine Note 128 Hz / 0,077 s, keine Seitenfehler. `pruefung.js`
557/557, `integration.js` 18/18, `fehler127.js` 19/19. Screenshot
`temp/phase138/bildtakt.png`.

## Phase 139 (1.25.42) – Zähler-Einheit gemessen

**Messaufbau** (`temp/phase139/mess2.py`, `mess3.py`): PyBoy mit
`sound_emulated=True`, Savestate `L01`, Hook auf `$4030` (`_UpdateSound`).
Ein Schreiben von `$A470` zwischen zwei Bildern wird von `$10067` sofort
gelöscht; deshalb setzt der Hook `$A470` **im laufenden Bild**. Danach wird
je Bild `$A471`, `$A502`, `$A506`, `$A52F` und NR30–NR34 gelesen.

**Ergebnis (60 Bilder/s):**

| Effekt | Kennung | Dauer | Verlauf |
|---|---|---|---|
| Münze | 7 | **48 Bilder = 0,8 s** | `$A52F` = `$30`, zählt je Bild 1 herunter; bei `$18` (24 Bilder) wechselt der Ton auf `$4A2E` |
| Feuerball | 10 | **11 Bilder = 0,183 s** | `$A506` zählt bis `$0B`, dann Stopp |
| Glocke | 12 | **21 Bilder = 0,35 s** | beginnt wie Feuerball, dann Stopp |

Damit ist die **Einheit 1 Bild**: `$A52F` fällt in 48 Bildern von `$30` auf 0,
und `$A506` steigt in 11 Bildern von 1 auf `$0B`. Das 6. Byte des Records ist
nur der Startwert von `$A502` und bestimmt die Länge nicht.

Wichtig: Die Handler der Tabelle 2 (`$472A`) laufen **jedes Bild**; sie
schreiben `$A502` immer wieder auf 1. Nur `$A52F` (Münze) und `$A506`
(Feuer/Glocke) sind echte Zähler.

**Im Spiel:** `BILDER_JE_EINHEIT = 1`; Münze = 2 × 24 Bilder (zweite Note
leiser, `$4A2E` mit Pegel `$40`), Feuer = 11, Glocke = 21 Bilder.

**Geprüft (Chromium, `temp/phase139/dauer_browser.js`):** Münze 0,4 s bis zur
zweiten Note, beide Noten 0,41 s, gesamt 0,81 s; Feuerball 128 Hz / 0,193 s;
Glocke 128 Hz / 0,36 s; keine Seitenfehler. `pruefung.js` 557/557,
`integration.js` 18/18, `fehler127.js` 19/19.

Die Tests aus Phase 137/138 prüfen jetzt die gemessenen Werte (24/24 Bilder,
0,4 s, 11 Bilder, 21 Bilder) und sind wieder grün.

## Phase 140 (1.25.43) – Tonhöhen-Fahrt aus $521E

**Treiber gelesen** (`main.asm`, Bank 4): `$51FF` legt aus dem Record den
Startwert der Frequenz ab (`Byte 3` = tief, `Byte 4 & $0F` = hoch), für den
Wellenkanal nach `$A533/$A534`. `$521E` nimmt je Bild den Stufenzähler
`$A506`, holt aus der Tabelle (Zeiger in `HL`, Big-Endian, 2 Byte je Eintrag,
z. B. `$4B04`: `FF00` = −256, `00C0` = +192), addiert den Schritt auf den
gespeicherten Wert, schreibt die Summe nach `NR33/NR34` **und zurück in die
RAM** – daraus wird die Fahrt. Die Frequenz ist 11 Bit
(`131072 / (2048 − Wert)`), Überlauf wird abgeschnitten.

**Gemessen** (PyBoy, `sound_emulated=True`, `L01`, `$A470` im laufenden Bild
gesetzt, `$A533/$A534` je Bild gelesen; `temp/phase139/fahrt_json.py`):

| Effekt | Bilder | Registerverlauf | Frequenz |
|---|---|---|---|
| Münze (7) | 48 | `$210` … `$370`, +16 je Bild, Neustart bei Bild 24 | 86,2 → 112,2 Hz, zweite Hälfte halber Pegel (NR32 `$BF` → `$DF`) |
| Feuerball (10) | 10 | `$300 $200 $100 $1C0 $280 $340 $400 … $4C0` | 102,4 → 73,1 → 157,5 Hz |
| Glocke (12) | 21 | Feuerlauf zweimal, Neustart bei Bild 10 | wie Feuerball |

**Im Spiel:** `FAHRT` hält die gemessenen Registerwerte je Bild. Ein
Oszillator mit der ROM-Welle, `frequency.setValueAtTime` einmal je Bild,
Pegel der Münze ab Bild 24 halbiert, Stopp am Ende. Kein fester Ton mehr.

**Geprüft (Chromium, `temp/phase140/fahrt_browser.js`):** Münze 48 Werte
86,2 … 112,2 Hz (0,810 s), Feuerball 10 Werte 102,4 … 157,5 Hz (0,177 s),
Glocke 21 Werte (0,360 s); jeder geplante Wert stimmt mit der
PyBoy-Messung auf 0,1 Hz; keine Seitenfehler. `pruefung.js` 557/557,
`integration.js` 18/18, `fehler127.js` 19/19; die Tests aus Phase 137–139
prüfen jetzt die Fahrt und sind grün.

## Phase 141 (1.25.44) – Treiberlogik statt fester Werte

`FAHRT` enthält keine fertigen Registerwerte mehr, sondern die Treiberlogik
(`fahrtRegs`):

- Startwert aus dem Record: `Byte 3` = tief, `Byte 4 & $0F` = hoch
  (`$51FF`).
- Je Bild einen Schritt aus der Tabelle addieren (`$521E`), 11 Bit behalten
  (`& $7FF`, also Überlauf abschneiden).
- Münze: Tabelle `$4A26` Eintrag 0 = `+16`, 23 Schritte je Hälfte (das letzte
  Bild hält), Neustart bei Bild 24, Pegel dort halbiert.
- Feuer/Glocke: Tabelle `$4B04` = `FF00` (−256) dreimal, `00C0` (+192)
  fünfmal, danach 0; Feuer 10 Bilder, Glocke 21 Bilder mit Neustart bei 10
  (erst der Startwert, dann die Schritte).

**Prüfung Bild für Bild gegen `temp/phase139/gemessen_fahrt.json`**
(`temp/phase141/logik_browser.js`):

| Effekt | Bilder | exakt | ein Schritt daneben | Start/Ende |
|---|---|---|---|---|
| Münze | 48 | 44 | 4 | gleich (0x210 / 0x370) |
| Feuerball | 10 | 9 | 1 | gleich (0x300 / 0x4C0) |
| Glocke | 21 | 19 | 2 | gleich (0x300 / 0x4C0) |

Die 7 abweichenden Bilder liegen alle genau einen Treiberschritt daneben
(Münze 16, Feuer/Glocke 192 Register). Ursache ist PyBoy: `_UpdateSound`
läuft dort je Bild nicht genau einmal (im Messprotokoll sieht man doppelte und
fehlende Stufen, z. B. `$270` zweimal und `$280` übersprungen). Die Logik
selbst, Startwert, Schritt, Neustart und 11-Bit-Grenze stimmen.

`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19; die
Browser-Tests aus Phase 137–140 sind grün (Phase 140 prüft jetzt ≥ 90 %
exakt, weil es die geplanten Frequenzen mit derselben Messung vergleicht).

## Phase 142 (1.25.45) – Doppelte Werte: zwei Aufrufe je Bild

**Ursache gefunden.** `temp/phase141/aufrufe.py` zählt die Aufrufe von
`_UpdateSound` (`$4030`) je PyBoy-Bild: **43 Bilder mit 1 Aufruf, 8 Bilder mit
2 Aufrufen** (Muster: jedes siebte Bild). PyBoy setzt die Bildgrenze nicht
genau auf den VBlank, deshalb läuft der Treiber in manchen Bildern zweimal.
Ein Bildschnappschuss (`gemessen_fahrt.json`, Phase 139) zeigt dann `$270`
doppelt und überspringt `$280` – das sind keine doppelten Schritte, sondern
zwei Schritte in einem Bild.

**Je Aufruf ist die Folge eindeutig** (`temp/phase141/aufrufe_json.py`,
`gemessen_aufrufe.json`): Münze 48 Aufrufe `0x200 0x210 … 0x370`, dann
Neustart bei Aufruf 24 auf `0x200`; Feuer 11 Aufrufe `0x400 0x300 0x200
0x100 0x1C0 0x280 0x340 0x400 0x4C0 0x4C0 0x4C0`; Glocke 22 Aufrufe, der
Feuerlauf zweimal.

**In `spiel.js` geändert:** `fahrtRegs` gibt beim **ersten** Aufruf den
Startwert aus Byte 3/4 aus und addiert erst ab dem zweiten je Aufruf einen
Schritt. Die Halte-Einträge (`0x0000`) und die doppelten Werte sind weg; die
Münzentabelle hat nur noch einen Eintrag `+16`, weil `$A506` dort fest auf 1
steht. Dauern: Münze 48 Aufrufe, Feuer 11, Glocke 22.

**Geprüft** (`temp/phase141/logik_browser.js`, Bild-für-Bild je Aufruf):
Münze 48/48, Feuer 11/11, Glocke 22/22 Werte gleich, keine Abweichung;
Münze je Hälfte 24 verschiedene Werte, alle Register 11 Bit.
`temp/phase140/fahrt_browser.js`: 48/11/22 geplante Frequenzen exakt wie die
Messung, Dauern **0,810 s / 0,193 s / 0,377 s**. `pruefung.js` 557/557,
`integration.js` 18/18, `fehler127.js` 19/19, Phase 137–139 grün.

## Phase 143 (1.25.46) – Lautstärkekurve aus NR32

**Register gelesen und gemessen** (`temp/phase141/huelle.py`,
`huelle_json.py`, `gemessen_huelle.json`, je Treiberaufruf):

- **NR12 bleibt `$61`** bei allen drei Effekten. Das ist der Musikkanal
  (Puls 1), nicht der Effekt.
- **NR22 wechselt `$20`/`$70`** – ebenfalls Musik (Puls 2).
- **NR32 ist die Effekt-Lautstärke**: Münze `$BF` (100 %) für die ersten
  24 Aufrufe, dann `$DF` (50 %); Feuer durchweg `$BF`; Glocke `$BF` bis
  Aufruf 11, dann `$DF`.

**Routine:** `$51C7` schreibt die 5 Record-Bytes nach NR30–NR34. Byte 2 steht
dort an Bit 5–6, also ist der Pegel direkt
`[0, 1, 0.5, 0.25][Byte2 >> 5]` (0 = aus, 1 = 100 %, 2 = 50 %, 3 = 25 %).
Der zweite Record (`$4A2E` für die Münze, `$4BBC` für die Glocke) hat
Byte 2 = `$40` und läuft ab dem Neustart – genau die gemessene Halbierung.

**In `spiel.js`:** `record2` je Effekt, `huelle()` liefert den Pegel je
Aufruf, `tonRom` setzt `gain` einmal je Aufruf auf `0,09 × Pegel` statt der
festen Halbierung; `window.__ml2Huelle` zum Prüfen.

**Geprüft (Chromium, `temp/phase143/huelle_browser.js`):** Modell gegen die
PyBoy-Messung 48/48, 11/11, 22/22 Pegel gleich; die im Browser geplanten
Gain-Werte stimmen mit dem Modell (48/11/22, keine Abweichung); Münze 24
laut + 24 halb, Glocke ab Aufruf 11 halb; keine Seitenfehler.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19,
Phase 137–142 grün.

### Berichtigung zu Phase 143 (Kanäle, 11.12.2026)

Der Kommentar „NR12/NR22 gehören dem Musikkanal“ war zu kurz. Nachgezählt
mit Hooks auf die vier Schreibroutinen je Effektaufruf
(`temp/phase143/kanaele.py`):

| Routine | Ziel | Münze | Feuer | Glocke |
|---|---|---|---|---|
| `$51BB` | NR10–NR14 (Puls 1) | 0 | 0 | 0 |
| `$51C1` | NR21–NR24 (Puls 2) | 0 | 0 | 0 |
| `$51C7` | NR30–NR34 (Welle) | 2 | 2 | 3 |
| `$51CD` | NR41–NR44 (Rauschen) | 0 | 0 | 0 |

Die drei Effekte benutzen also **nur den Wellenkanal** (`$51C7`). `$51C1`
(4 Bytes nach NR21–NR24) gibt es im Treiber, die Handler der Münze, des
Feuerballs und der Glocke rufen es aber nie auf. Die beobachteten Werte
NR12 = `$61` und NR22 = `$20`/`$70` stammen daher nicht von diesen Effekten.

**Hören:** Nicht möglich. PyBoy liefert im Fensterlosen Betrieb zwar
Audio (`p.sound.ndarray`, 803 Werte je Bild bei 48 kHz), aber der Pegel ist
viel zu leise (Spitze **26** von 32767) und das Spektrum wird von einem
59,8-Hz-Brummen (Bildrate) beherrscht; die Effekttöne sind darin nicht
messbar. Die WAV-Dateien liegen zum Anhören in `temp/phase143/`:
`muenze.wav`, `feuer.wav`, `glocke.wav` (Original) und
`*_hoerbar.wav` (auf −1 dB verstärkt, gleiche Wellenform).

## Phase 145 (1.25.47) – Block, Bump, Rohr, Treffer

**Ids und Records** (Starttabelle `$46FA`, Pointer beim Start gehookt;
`temp/phase144/ids.py`, `bytes.py`, `stufen.py` → `gemessen_stufen.json`):

| Effekt | Id | Record | Aufrufe | Frequenzen | Pegel |
|---|---|---|---|---|---|
| Block | 1 | `$47D1` … | 69 | 341,3 → 409,6 Hz, acht Stufen | 1 / 0,5 / 0,25 |
| Bump | 2 | `$4866` … | 56 | 1110,8 / 682,7 / 630,2 Hz | 1 / 0,25 |
| Rohr | 5 | `$4988` … | 68 | 409,6 Hz (34 + 34) | 1 → 0,25 |
| Treffer | 6 | `$49ED` … | 9 | 1365,3 / 1489,5 Hz im Wechsel | 0,5 |

Alle vier schreiben nur über `$51C7` (NR30–NR34). Keine Fahrt: die Frequenz
steht im Record (Byte 3/4), die Lautstärke in Byte 2 wie bei den anderen
Effekten.

**Im Spiel:** `STUFEN` hält die gemessenen Stufen [Record, Aufrufe];
`folge()` liefert für alle sieben Effekte Register und Pegel; `tonRom` spielt
beide Formen gleich. Ausgelöst wird: `block` beim Kopfstoß (`meld` „block“),
`bump` bei fester Decke (neue Meldung „bump“ in `kern.js`, vorher auch
„block“), `treffer` bei Schaden (`meld` „treffer“), `rohr` beim Betreten der
Röhre (`sieg === 'rohr'`).

**Geprüft (Chromium, `temp/phase145/rest_browser.js`):**
Aufrufe 69/56/68/9, Frequenz und Pegel je Aufruf gleich der PyBoy-Messung;
im Browser alle geplanten Frequenzen exakt, Gain je Aufruf wie der
Record-Pegel. Dauern **1,16 s / 0,943 s / 1,143 s / 0,16 s**, Frequenzspannen
341,3–409,6 / 630,2–1110,8 / 409,6 / 1365,3–1489,5 Hz, 2–3 Gain-Stufen.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.

## Phase 146 (1.25.48) – Musik des ersten Levels

**Treiber gelesen** (`$11638`, Bank 4): vier Spuren bei `$A410`, `$A420`,
`$A430`, `$A440`, je 16 Byte. Spurinhalt: Zeiger auf den Notenstrom (+0/+1),
Wartezähler (+2), Instrument (+3), Frequenzbytes (+9/+10). Der Verteiler
`$11649` läuft die Spuren ab, zählt `+2` herunter und liest bei 0 den nächsten
Befehl: `$00` = Ende, `$9B`/`$9C` = Schleife, `$9D` = Satz, `$9E` = Satz
setzen, `$A0`–`$AF` = Note; das untere Nibble wählt die Dauer aus der Tabelle
hinter dem Zeiger `$A401/$A402`, das nächste Byte ist der Notenindex in die
Frequenztabelle `$5AF4`. `sCurSong` (im Level 1 = 2) wählt den Song.

**Mitschnitt statt Nachbau der Notenströme:** Hook auf `$57DE` (erster
Register-Schreibvorgang je Note, vor NRx1) liefert Bild, Kanal, Frequenz und
Hüllkurve. Ergebnis (`temp/phase145/musik3.py`, `musik_spur60.json`):
832 Noten in 1802 Bildern = **30,03 s**, Kanäle NR11 295, NR21 95, NR31 147,
NR41 295 (Rauschen). Frequenzen 73,1–520,1 Hz.

**Im Spiel:** `MUSIK_LEVEL1` hält die ersten 30 s als Bytes
[Bildabstand, Kanal, Frequenz tief/hoch, 0, Hülle] (Base64, 6,6 KB).
`musikEreignisse()` liest sie, `starteMusik()` plant je Note einen Oszillator
(Puls 1/2 als Rechteck, Welle 3 mit dem ROM-Muster) und startet den nächsten
Durchlauf per Timer. Beim Levelstart beginnt die Musik, `musikStopp()` beendet
sie.

**Geprüft (Chromium, `temp/phase146/musik_browser.js`):** Musik läuft nach dem
Levelstart, 832 Ereignisse wie im Mitschnitt, 537 klingende Noten mit **Zeit
und Frequenz exakt** wie die Messung (Abweichung 0, 1 Bild Toleranz),
Spielzeit 29,90 s, Frequenzen 73,1–520,1 Hz, keine Seitenfehler.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19.

**Offen (in Phase 158 erledigt):** Rauschen (NR41, 295 Noten im 30-s-Mitschnitt) war ein
fester 45-ms-Klick; Phase 158 baut Laenge, Huelle und Tonhoehe aus NR42/NR43 nach.
Weiter offen: die Spur-Loop des Songs ist nicht
erkannt (die 30 s werden wiederholt); Lautstärke kommt aus dem Hüllkurven-Nibble
ohne Abklingen; Hüllkurven-Fahrten (`$9D`) sind nicht nachgebaut.

## Phase 147 (1.25.49) – Song aus einer gemessenen Schleife

**Spuren gelesen** (`$A410ff`, je 16 Byte): +0/+1 zeigt auf einen Musterblock
(`$606B`, `$607D`, `$608F`, `$60A1`), der alle 197 Bilder wiederkehrt (+2 ist
der Wartezähler), +3 das Instrument, +4/+5 und +12/+13 sind weitere Zeiger
(`$6179`, `$5FC5`), +9/+10 die Frequenzbytes. Die Notenströme hinter diesen
Zeigern konnte ich noch nicht vollständig entschlüsseln: die Spurzeiger kehren
nicht als Ganzes zurück, und die Frequenzbytes werden je Bild neu geschrieben.

**Schleife gemessen statt geraten:** 9000 Bilder (150 s) mitschreiben
(Hook `$57DE`), dann Bild für Bild den Kanalzustand vergleichen
(`temp/phase146/periode.py`, `spur_lang.json`). Beste Wiederholung:
**3072 Bilder = 51,2 s**, 99,4 % gleicher Zustand (Abstand 3071/3073 nur 93 %).
Das ist die Länge einer Songschleife; 1474 Ereignisse liegen darin.

**Im Spiel:** `MUSIK_LEVEL1` hält genau diese Schleife (Base64, 11,8 KB),
`MUSIK_BILDER = 3072` setzt das Ende. Puls 1/2 als Rechteck, Welle 3 mit dem
ROM-Muster, Rauschen 4 als LFSR-Rauschen (Game-Boy-Rückkopplung) mit Gain aus
dem Hüllkurven-Nibble. Nach 51,2 s beginnt die Schleife ohne Lücke neu.

**Geprüft (Chromium, `temp/phase146/musik2_browser.js`):** 1474 Ereignisse,
972 Tonnoten mit Zeit und Frequenz exakt wie die Messung, 502 Rauschnoten,
letzte Note bei Bild 3061, zweite Runde beginnt **51,200 s** nach der ersten
und ist Note für Note gleich, keine Seitenfehler.

**Offen:** Die Notenströme sind nicht dekodiert, die Daten stammen aus dem
Mitschnitt. Hüllkurven-Fahrten (`$9D`) und Vibrato (`$9C`) sind nicht
nachgebaut; die Rauschfilterung ist fest (Bandpass 4 kHz) statt aus NR43.

## Phase 148 (1.25.50) – Song je Level

**Gemessen:** `sCurSong` (`$A450`) acht Bilder nach dem Laden jedes Levelstands
(`temp/phase148/songs.py`). Die 32 Level benutzen nur **drei Songs**:
**2** in 20 Leveln, **3** in 6 (L02, L05, L06, L11, L12, L19), **4** in 6
(L04, L13, L16, L22, L26, L31). L25_gate, overworld und L06_ende melden
ebenfalls 4. Für L10, L14, L17, L20, L24 gibt es keinen Stand; sie laufen mit
Song 2.

**Schleifenlängen** (Kanalzustand Bild für Bild verglichen,
`temp/phase148/periode.py`): Song 2 **3072 Bilder (51,2 s, 99,4 %)**,
Song 3 **1536 Bilder (25,6 s, 97,9 %; 3072 ebenso, also zwei Durchläufe)**,
Song 4 **3024 Bilder (50,4 s)**. Bei Song 4 hält dieser Vergleich nur 50 % auf
der Melodiespur (die drei anderen Spuren stehen still, 99–100 %); die Länge
ist der beste Kandidat, nicht so sicher wie bei 2 und 3.

**Im Spiel:** `MUSIK[2|3|4]` hält je eine Schleife, `SONG_JE_LEVEL` die
Zuordnung aus der Messung, `songFuerLevel(nr)` liest sie. Beim Levelstart
startet `starteMusik(songFuerLevel(levelNr))`; die Wiedergabe schleift mit der
Länge des jeweiligen Songs.

**Geprüft (Chromium, `temp/phase148/musik_level_browser.js`):** Tabelle
stimmt an allen 27 gemessenen Leveln; Level 1 → Song 2 (51,20 s), Level 2 →
Song 3 (25,60 s, 339 Ereignisse), Level 4 → Song 4 (50,40 s, 672 Ereignisse),
Level 11 → 3, Level 26 → 4, Level 32 → 2; keine Seitenfehler.
`pruefung.js` 557/557, `integration.js` 18/18, `fehler127.js` 19/19 und
`temp/phase146/musik2_browser.js` (Song 2: 51,200 s, zweite Runde gleich).

**Offen:** Song 4 ist nicht sicher geschleift; die Notenströme sind weiter
nicht dekodiert; L10/14/17/20/24 raten Song 2.

## Phase 150 (1.25.51) – Notenströme aus der ROM

**Dekoder (`temp/phase150/pruef_rom.py`):** Der Treiber liest nach `$00`
(Segmentende), `$9B`, `$9C` und `$9D` sofort weiter; nur Noten setzen eine
Wartezeit. Die Schalter `$95`–`$9A` kosten ein Byte und lesen gleich weiter.
Der Schleifenzähler liegt auf Spurbyte `+15` (nicht `+11`). Im Segmentfeld
bedeutet `$FFFF`: das nächste Wort ist der Tabellenanfang, dort beginnt die
Schleife.

**Geprüft gegen den Mitschnitt (`temp/phase150/befehle6_*.json`):** alle
Treiberbefehle gleich – Song 2 **1448/1448**, Song 3 **384/384**, Song 4
**551/551** (Takt, Spur, Zeiger, Befehl). Längen aus der ROM:
Song 2 **3072 Bilder (51,2 s)**, Song 3 **1536 (25,6 s)**, Song 4
**3072 (51,2 s)**; vorher stand für Song 4 fälschlich 3024. Die Noten
wiederholen sich über die ganze Länge (Song 2 1477/1477, Song 3 341/341,
Song 4 Befehlslauf 827/827). Song 4 stammt aus `overworld.state`; in L04 und
L13 steckt auf Spur 1 ein Tonrest (Bytes sehen wie Code aus), die drei
übrigen Spuren sind dort aber dieselben.

**Im Spiel:** `MUSIK[2|3|4]` neu aus dem Dekoder – 1477, 341 und 768 Noten,
je eine Schleife; der Wiedergabeweg ist unverändert.

**Geprüft (Chromium, `temp/phase150/musik_browser.js`):** Längen
3072/1536/3072, letzte Note bei Bild 3072/1536/3072, vier Kanäle je Song,
Neustart nach **51.228 / 25.644 / 51.230 ms** (= Länge + 5 ms Puffer),
keine Seitenfehler.

**Offen:** Vibrato (`$9C`-Fahrten) und Hüllkurven sind weiter nicht
nachgebaut; das Rauschen hat keine Tonhöhe (das Spiel filtert fest).

## Phase 151 (1.25.51) – Befehl $9D

**Befehl:** Opcode `$9D` + 3 Bytes. Handler bei `$5510` (Datei `$11510`),
der Spurzeiger steht dort auf `+4`. Der Handler liest die drei Bytes in E, D
und C und schreibt sie nach **`+6`, `+7`, `+8`**. Ist `$A48D` ungleich 0,
überspringt er das Schreiben (Stummschaltung).

**Wirkung der drei Bytes:**
- `+6` = **NRx2** (Lautstärke/Hüllkurve) für Puls 1 und Puls 2.
- `+8` = **NRx1** (Duty/Länge) für die Pulse; das untere Nibble ist das
  Vibrato-Tempo. Auf Spur 3 (Welle) ist `+8` der **NR32**-Lautstärkecode.
- `+7` wird nur geschrieben. Im ganzen Disassembly gibt es kein `add 7`
  auf den Spurzeiger; die Notenroutine liest `+6` und `+8`.
- Auf **Spur 3** lädt `$9D` zusätzlich 16 Bytes Wellenmuster von der Adresse
  aus Byte 1 und 2 (`$114FE`, nur wenn `$A471 == 0`). Gemessen: Adresse
  `$5BC6` → `86 85 86 85 86 B1 B2 B3 B4 85 86 85 00 00 00 00`.

**Mitschnitt (`temp/phase151/befehl9d.py`):** L01 6× `$9D` – Takt 302
Spur 2 `70 86 41`, Takt 686 Spur 1 `61 00 00` und Spur 2 `70 86 81`,
1070 `70 86 41`, 1430 `60 86 40`, 1814 `80 00 81`. Overworld 6× – Takt 670
und 1438 je Spur 1 `52 00 80`, Spur 2 `62 00 80`, Spur 3 `C6 5B 20`.

**Abgleich mit den gemessenen NRx2-Werten:** L01 Spur 1 **327/329**,
Spur 2 **101/107**, Spur 3 **161/161** (Code); Overworld **94/94**,
**94/94**, **124/124**. Die 8 Fehlstellen sind genau die 8 Schreibvorgänge
mit NRx2 = `$08`: der Code setzt diesen Wert bei `+11 != 0` (Gleitton).
Nach jedem `$9D` gilt das neue `+6` sofort für alle folgenden Noten der Spur
(z. B. Spur 2: `$70` bis Takt 1430, dann `$60`).

**Rauschen (Spur 4):** NRx2 kommt **nicht** aus `+6`, sondern aus dem
5-Byte-Block je Note ab `$5C0C` (gemessen: Block `09 00 38 34 C0` → NRx2
`$09`, NR43 `$34`). 328 Schreibvorgänge in L01, keiner gleich `+6`; die Werte
wechseln `$41`/`$13` (L01) und `$09`/`$19` (Overworld) im Takt der Noten.
Ein `$9D` auf Spur 4 kam in beiden Läufen nicht vor.

**Nebenbefund:** `$A450` ist der **Spurzähler** (läuft im selben Bild über
1–4), nicht der Song. Die Song-Zuordnung aus Phase 148 ist damit nicht
belegt und braucht eine neue Messung über `$A400`.

## Phase 152 (1.25.52) – NRx2-Hüllkurve in der Wiedergabe

**Daten:** Das fünfte Byte je Ereignis trug bisher nur die Lautstärke
(`vol & 0x0F) << 4`). Jetzt steht dort das volle NRx2-Byte aus Spurbyte `+6`
(Welle: `+8`). Neu erzeugt mit `temp/phase152/bauen2.py`; Bild, Spur und
Frequenz sind unverändert, nur das Hüllbyte ist vollständig.

**Wiedergabe (`huelleStufen`):** Startwert = Bit 7–4, Richtung = Bit 3
(1 = lauter), Schrittdauer = Bit 2–0 in 1/64 s (0 = keine Hüllkurve). Jede
Note setzt die Hüllkurve auf den Startwert zurück. Die Welle hat keine
Hüllkurve; ihr Byte ist der Pegelcode aus Bit 6–5 (0 aus, 1 = 100 %, 2 = 50 %,
3 = 25 %). Die Frequenz-Automation je Bild bleibt wie bisher.

**Gemessen im Browser (`temp/phase152/huelle_browser.js`, Song 2, 900 Bilder
ab Bild 8, bester Versatz 1553 Bilder) gegen `temp/phase149/nrx2_huelle.json`:**

| Kanal | Bild genau | ±1 Bild | Notenwert |
|---|---|---|---|
| Puls 1 | 64,0 % | 92,9 % | 148/148 (100 %) |
| Puls 2 | 98,0 % | 98,0 % | 42/43 (97,7 %) |
| Welle | 100,0 % | 100,0 % | 74/74 (100 %) |
| Rauschen | 54,3 % | 82,7 % | 112/149 (75,2 %) |

Der Rest bei Puls 1 und 2 ist Rasterphase: verschiebt man den Bildabgleich um
ein Bild, treffen 93 bzw. 98 %. Die Note selbst (Startwert der Hüllkurve)
stimmt bei Puls 1 und Welle ganz, bei Puls 2 fehlt ein Schreibvorgang
mit NRx2 = `$08` (Gleitton-Übersteuerung, Phase 151). Beim Rauschen kommt NRx2
aus dem Notenblock ab `$5C0C`, nicht aus `+6` (Phase 151), deshalb die
niedrigere Quote; die Wiedergabe nutzt dort weiter das Byte `+6`.

**Geprüft:** Wiedergabe startet, Länge 51,2 s, keine Seitenfehler;
`pruefung.js` 557/557.

## Phase 153 (1.25.53) – Rausch-Hüllkurve aus `$5C06`

**Tabelle:** Bei einer Rausch-Note kopiert der Treiber 5 Bytes ab
`$5C06 + Notenbyte` nach `$A446`. NRx2 ist das **erste** dieser Bytes.
Gemessen im Emulator (Hook an `$5777`, Takt 2): Notenbyte `$1A` → `$5C20` →
Bytes `41 00 20 07 80`, geschrieben wird NRx2 = `$41`; Notenbyte `$15` →
`$5C1B` → `13 00 20 40 80` → NRx2 = `$13`. Die Blöcke liegen also nicht auf
5-Byte-Raster, der Zeiger ist `$5C06 + Note`.

**Daten:** `temp/phase153/bauen3.py` schreibt für Spur 4 das Hüllbyte aus
dieser Tabelle statt aus `+6`. Bild, Spur und Frequenz sind unverändert
(Song 2: 1477 Noten, Song 3: 341, Song 4: 768). Die Hüllbytes sind jetzt
`$13`/`$41` (Song 2), `$09` (Song 3), `$09`/`$19` (Song 4).

**Gemessen im Browser (`temp/phase152/huelle_browser.js`, Song 2, 900 Bilder
ab Bild 8, je Kanal bester Versatz 1379/1522/10/778):**

| Kanal | Bild genau | ±1 Bild | Notenwert |
|---|---|---|---|
| Puls 1 | 64,6 % | 94,8 % | 148/148 (100 %) |
| Puls 2 | 98,0 % | 98,0 % | 42/43 (97,7 %) |
| Welle | 100,0 % | 100,0 % | 74/74 (100 %) |
| Rauschen | **100,0 %** | **100,0 %** | **149/149 (100 %)** |

Rauschen war vorher 54,3 % (112/149 Noten), jetzt 100 %. Offen bleibt die
Tonhöhe des Rauschens: das Spiel filtert fest bei 4 kHz, NR43 aus dem Block
(`$34`/`$33`) wird nicht benutzt.

**Geprüft:** Wiedergabe startet, 51,2 s, keine Seitenfehler; `pruefung.js`
557/557.

## Phase 154 (1.25.54) – Wellenmuster aus `$9D`

**Befehl:** `$9D` auf Spur 3 kopiert 16 Bytes ab der Adresse in Byte 1 und 2
(`$52A7`, Bank 4) nach `$FF30–$FF3F`. Gemessen im Emulator (Overworld,
Takt 670): Adresse `$5BC6` → `02 34 56 77 88 99 AA BB CC 00 22 44 60 02 24 46`;
`$FF30` davor war `02 34 56 77 88 99 AA BB …`, also dasselbe Muster.

**Korrektur zu Phase 151:** Dort standen für `$5BC6` die Bytes
`86 85 86 85 86 B1 …`. Das war Datei `0x15BC6` (Bank 5). Richtig ist Datei
`0x11BC6` (Bank 4), also das Muster oben.

**Daten (`temp/phase153/bauen4.py`, `wellen*.json`):** Song 3 lädt ein Muster
(Bild 1536), Song 4 vier (Bilder 768, 1536, 2304, 3072), alle dasselbe. Song 2
lädt in der Schleife keins; dort gilt dasselbe Muster als Standard (Annahme).

**Wiedergabe:** 16 Bytes = 32 Werte zu 4 Bit, hohes Nibble zuerst. Daraus
baut `wellenform` eine `PeriodicWave` (Fourier-Reihe bis k = 16), einmal je
Muster zwischengespeichert. Jede Welle-Note nimmt das Muster, das bei ihrem
Bild gilt (`wellenHex`). Vorher spielte der Kanal ein Rechteck
(`ROM_WELLE.A`, `CC CC … 00 00`).

**Geprüft (Chromium, `temp/phase154/welle_browser.js`):**
- Musterliste: Song 2 leer, Song 3 ein Eintrag bei 1536, Song 4 vier Einträge;
  `wellenBei` liefert an allen geprüften Bildern das ROM-Muster.
- Gerenderte Welle (OfflineAudioContext, 440 Hz) gegen die Fourier-Reihe der
  Nibbles: **r = 0,986**; gegen die Stufen selbst r = 0,531 (Bandbegrenzung,
  deshalb nur Hinweis); gegen das alte Rechteck **r = −0,003**.
- Wiedergabe startet, 51,2 s, keine Seitenfehler. Hüllkurven-Test aus Phase 152
  läuft weiter (`HUELLE OK`), `pruefung.js` 557/557.

**Offen:** Song 2 lädt in der Schleife kein Muster; welches dort im Spiel
wirklich in `$FF30` steht, war nicht messbar (Register liefert FF, solange der
Kanal aus ist) – als Standard gilt das gemessene Muster.

## Phase 156 (1.25.55) – drei Spielfehler aus dem Spiel behoben

**1. Schildkrötenpanzer als Item (Art 1 → 2).** Der Ablauf war vorhanden, hatte
aber drei Lücken. Gemessen in L01 mit `pruefung156.js`:

- Ein **geworfener** Panzer tötete Gegner erst nach dem Aufsetzen (nur der
  Rollzweig prüfte Kontakt). Jetzt prüft `panzerGegner()` auch im Flug.
- Ein **rollender** Panzer ließ sich nicht wieder aufnehmen; er rollte bis aus
  dem 160-px-Fenster, wurde dort als verbrauchter Listeneintrag abgemeldet und
  war für immer weg. B in Reichweite nimmt ihn jetzt auf (Schonzeit 12 Bilder
  nach dem Wurf, damit er nicht sofort zurückkommt).
- Ein Panzer, den die Objektverwaltung schon abgemeldet hatte, wurde beim
  Aufnehmen im nächsten Bild wieder fallen gelassen (`!o.aktiv` in der
  Trageprüfung). `panzerAufnehmen()` setzt ihn aktiv; getragen wird er bei
  Mario `x+7 / y−1`, geworfen mit `vx = ±2, vy = −2` und nach dem Aufsetzen
  mit 2 px/Bild gerollt.

**2. Gegner 3 (Art 9, L01 x 1080).** Der Gegner fällt sichtbar von y 464 auf
480. Seine Box stand mit `y −6 … +6` (10 × 12) noch auf dem ROM-Anker +16 und
lag damit 10 px zu tief: Figur 464…480, Box 474…486 – 6 px unter den Füßen im
Block, der Kopf 10 px ohne Trefferfläche (Mario musste in die Figur
hineinlaufen, der Stampfer traf nur den unteren Rand). Art 9 und der Panzer
(Art 2) nehmen jetzt wie alle anderen Arten die Ausdehnung ihrer gemalten
Kacheln (Art 9: `y−16 … y`, 16 × 16). Art 1 behält den gemessenen ROM-Wert
`−13/−6, 10 × 12`, weil die L01-Seitenkontaktfolge daran hängt.

**3. Kamera beim Rückwärtslaufen und Springen.** Ursache war nicht der Maßstab
(Faktor 3 aus Phase 128 bleibt, `data-massstab="3"`), sondern die
Nachführlogik: Sie begann erst 33 px nach dem Band zu ziehen. Gemessen in L01,
Bild-X = `x − (cam−80)`: Mario lief beim Wechsel rechts→links von 80 auf 63,
danach schob die Kamera ihn mit 2 px/Bild 32 px zurück auf 96 – das war der
sichtbare Ruckler. Jetzt folgt die Kamera sofort, sobald Mario sein Band
verlässt, und hört auf, sobald er darin steht. Bild-X läuft einmalig und
monoton 80 → 96 (1 px/Schritt), ohne Vor und Zurück; rechts 80 → 47 wie
gemessen. Waagerecht und senkrecht höchstens 3 px je Bild, kein Gegenlauf.

**Geprüft:** `node pruefung156.js` 18/18; `node integration.js` 18/18; im
Browser (Chromium, Level 1): Koopa stampfen → Panzer liegt, B → Panzer über dem
Kopf (x+7, y−1), loslassen → Flug, Landung, Rollen; kein Seitenfehler,
Maßstab 3. `pruefung.js` stand hier bei 556/557 – die Ursache war ein Fehler
dieser Phase (siehe Phase 157), seit Phase 157 sind es 557/557.

## Phase 157 (1.25.56) – Reparaturen abgesichert, Testfehler behoben

**Testfehler 556/557 gefunden und behoben.** Der Fehler „Blockstoss laesst den
Panzer aufsteigen“ kam aus `boxFuer()`: Der Zweig fuer Art 1 gab die
**Kachelbox** zurueck (aus `teile` ermittelt: −11/−23, 19 × 24) statt des
gemessenen ROM-Werts (−13/−6, 10 × 12). Mario beruehrte den Koopa damit 5 px
frueher seitlich, der Koopa wurde schon im Landebild zu Art 2 und der
Blockstoss (Bild 45) traf einen bereits verwandelten Slot – der Panzer stand
bei Bild 69 auf y 456 statt auf dem aufsteigenden Bogen (424). Nachweis: mit
der alten ROM-Zeile 557/557, mit der Kachelzeile 556/557; der Fehler war eine
Nachwirkung von Phase 156, kein Altfehler.

**Kamera im laufenden Browser (Chromium, Level 1, 331 Bilder/5,5 s, Maßstab 3).**
Abtastung je `requestAnimationFrame`, also je angezeigtem Bild; gefahren wurde
rechts, dann links mit zwei Spruengen, dann wieder rechts mit Sprung:
- max. Kameraschritt waagerecht **2 px**, senkrecht **0 px**, Schrittweite nie
  ueber 3 px, kein Gegenlauf (Kamera und Mario nie in verschiedene Richtungen).
- Bild-X beim Rechtslauf 34 → 47 und dann **47 konstant**; beim Umlauf ein
  einmaliger Anstieg 47 → 67 → zurueck (Band), genau **ein** Richtungswechsel.
- Sprung im Stand und im Lauf: Mario y 468 → 419 (49 px), cam.y bleibt 448,
  weil Bild-Y nur bis 49 geht (Totbereich 38…112) – kein senkrechtes Zittern.

**Panzer vollstaendig (pruefung157.js, Level 1).** Stomp an x 2915 → Panzer,
B → tragen (x+7, y−1), Wurf: Treffer im Flug (Meldung bei `fliegt = true`),
Landung, Rollen, **zweites Aufnehmen** des rollenden Panzers (B, Mario im
Rollweg), danach wieder tragbar. Rolltreffer getrennt geprueft: Wurf nach links
auf den Boden-Gegner bei x 2824, Treffer bei `rollt = true`. Kein Panzer
bleibt als „getragen“ ohne Traeger haengen, keiner verlaesst 0…4096, nach dem
Wurf kommt die Meldung „panzer“ nur beim erneuten Aufnehmen.

**Hitboxen abgesichert (alle 32 Level).** Von 27 Arten weichen nur Art 1 und
Art 10 von ihrer Kachelbox ab: Art 1 behaelt den ROM-Wert −13/−6, 10 × 12
(unveraendert, Referenz), Art 10 bleibt die Nullbox. Art 9 traegt −8/−16,
16 × 16, der Panzer (Art 2) jetzt ebenfalls −8/−16, 16 × 16 – vorher stand er
auf y+10 und lag 16 px unter seinem Koerper.

**Geprüft:** `node pruefung.js` **557/557**, `node pruefung156.js` 18/18,
`node pruefung157.js` 12/12, `node integration.js` 18/18; Browser ohne
Seitenfehler. Beide Ablagen bytegleich.

## Phase 158 (1.25.57) – Rauschkanal aus NR42/NR43

**Ausgangslage.** Der Rauschkanal spielte, aber mit festen Werten: 45 ms Klick,
Bandpass fest auf 4 kHz, Lautstaerke aus dem Huellkurven-Nibble, keine
Laengensteuerung. Die Huellkurven-Messung aus Phase 152 galt fuer ihn schon
(`rauschen Notenwert 149/149`, `Bild ±1 892/892`).

**Neu (`spiel.js`, `starteMusik`).** Fuer Kanal 3 gilt jetzt:
- **Laenge** bis zur naechsten Rausch-Note (wie bei den Tonkanaelen), nicht mehr
  45 ms.
- **Huelle** aus NR42 ueber `huelleStufen()`: Anfangslautstaerke 0-15,
  Richtung, Schrittdauer. `$00` im Lautstaerkefeld schaltet den DAC aus, die
  Note bleibt still (vorher ein hoerbarer Klick bei 0,002).
- **Tonhoehe** aus NR43: `524288 / Teiler / 2^(Verschiebung+1)`, Teiler 0 = 0,5
  (Game-Boy-Formel, Funktion `rauschHz()`).
- Rauschquellen werden in `musikRauschQuellen` gesammelt und bei
  `musikStopp()` angehalten (vorher liefen sie bis zu ihrer Stop-Zeit weiter).

**Gemessen (`temp/phase158/rausch_browser.js`, Chromium, wahres Spiel).**
| Song | Rausch-Noten | davon still (NR42 = $00) | Laenge | NR43 |
|---|---|---|---|---|
| 2 (Levelthema) | 503 | 1 | 0,02–0,60 s | $40 = 32768 Hz |
| 3 | 131 | **85** | 0,02–1,60 s | $40 |
| 4 | 288 | **192** | 0,20 s | $40 |

Die 85 bzw. 192 stillen Saetze waren vorher Klicks, jetzt Stille. Huellkurven
im Plan: Song 2 meist 4-3-2-1-0 (abklingend), Song 4 durchgehend 1→13
(anschwellend). Nach dem Levelstart laufen alle 502 hoerbaren Rauschsaetze im
Graph, `__ml2RauschAnzahl` = 502, Musik laeuft, Dauer 51,2 s, keine
Seitenfehler.

**Geprüft:** `pruefung.js` 557/557, `pruefung156.js` 18/18,
`pruefung157.js` 12/12, `integration.js` 18/18, `HUELLE OK`, `WELLE OK`.
**Grenze:** Ich habe den Klang nicht angehoert; geprueft sind Graph, Laengen,
Huellkurven und Kanalzahl. Beide Ablagen bytegleich.

## Phase 159 (1.25.58) – Kollision Mario/Gegner repariert

**Der Fehler.** In Phase 157 standen alle 557 Prüfungen auf grün, im Spiel starb
Mario trotzdem beim Sprung auf den ersten Gegner (Art 9 bei x 472, Boden 496).
Keine Prüfung deckte einen Sturz oder Sprung von oben auf einen Gegner ab.

**Reproduktion (Node, echtes kern.js, Level 1).** Mario ab x 380 nach rechts,
Sprung ab Bild 23 für 15 Bilder:

| Bild | x | y | vy | Füße | Box Art 9 |
|---|---|---|---|---|---|
| 37 | 412 | 445 | -3 | 473 | oben 480 |
| 43 | 418 | 429 | -2 | 457 | oben 480 |
| 14 px über der Box | | | | | Tod |

Vorher starb er bei Füßen 8 px **über** der Boxoberkante. Im Browser mit echten
Tasten: seitlich hineinlaufen kostet ein Leben (richtig), ein Sprung von oben
tötete ihn (falsch).

**Ursache.** Die Bedingung war keine Boxgröße, sondern das Näherungsfenster
`anheberNah` für Art 9/34/77 (Phase 45): starr ±12 px um die Boxoberkante,
gerechnet mit der Fußlinie y+30. `stampfer()` prüft mit y+28 und einem Fenster
von ±(Fallweg+4); bei kleinem Fallweg (vy 2) sind das ±6. Lag die Fußlinie 8–12
px über der Box, traf der Stampfer nicht, die Näherung meldete aber Kontakt –
und Art 9 tötet beim Kontakt. Ergebnis: 332 von 1288 getesteten Sprungzeiten
töteten Mario über dem Kopf.

**Warum die ROM-Box allein nicht reicht.** Das Original prüft zwei Dinge:
Mario fällt ($A201 < $18) **und** die Fußlinie liegt höchstens 8 px unter der
Boxoberkante ($A244 = FußY − BoxOberkante, Schwelle $0C nach dem −20-Versatz aus
$2F21). Die Box allein entscheidet nicht; die Fallrichtung gehört dazu.

**Reparatur (kern.js, eine Stelle).**
- Fußlinie der Näherung ist jetzt dieselbe wie im Stampfer: `mario.y + 28`.
- Die Obergrenze des Fensters ist nicht mehr starr 12, sondern
  `−(Fallweg + 4)` – genau das Stampffenster. Damit gibt es keine Lücke mehr
  zwischen "kein Stampfer" und "Kontakt".
- Unterhalb der Box bleiben 12 px, seitlicher Kontakt am Boden unverändert.
- Keine Box wurde vergrößert oder verkleinert, keine Sonderregel für Art 9.

**Gemessen, 1288 Sprungzeiten ab x 380 (temp/phase159/vergleich.js):**

| | vorher | nachher |
|---|---|---|
| gestampft (Art 10 entsteht) | 234 | **491** |
| vorbei (kein Kontakt) | 164 | 215 |
| gestorben | 890 | 582 |
| davon Füße **über** der Box (Fehlto`tung) | **332** | **24** |

Die 24 Restfälle liegen bei Füßen 1 px über der Box – dort überlappt Marios
Körper die Box bereits um 1 px, das ist echter Kontakt (Kollision, nicht die
Näherung). Von den 308 alten Fehlto`tungen mit Füßen mindestens 5 px über der
Box bleibt **keine** übrig; alle laufen jetzt als Stampfer.

**Vier Spieltests im Browser (echte Tasten, temp/phase159/spieltest.js):**
1. Seitlich an Art 9: Leben 3 → 2, Todesfolge (richtig).
2. Sprung von oben: Art 9 wird Art 10, Leben bleibt 3, kein Tod.
3. Nach dem Drauftreten weiterlaufen: x 579, Leben 3, flache Form verschwindet.
4. Flache Form erneut berühren: Leben 3, kein Schaden.
Zusatz: Koopa (Art 1) seitlich berührt → Art 2 (Panzer), Leben bleibt 3.

**Geprüft:** `pruefung.js` 557/557, `integration.js` 18/18,
`pruefung156.js` 18/18, `pruefung157.js` 12/12, neu `pruefung159.js` 13/13
(seitlich, von oben, hoher Sprung, Fall von oben, Koopa). Sicherung des alten
Stands: `arbeit/temp/phase159/sicherung`.

## Phase 159b (1.25.59) – Fenster vereinfacht, Art 34/77 geprüft

**Vereinfachung.** Das Fenster um die Boxoberkante stand zweimal im Code
(Stampfer und Seitennäherung) und musste von Hand gleich gehalten werden. Jetzt
gibt es eine Funktion:

    function boxFenster() {
      return Math.min(12, Math.max(0, Math.round(mario.vy))) + 4;
    }

`stampfer()` prüft `d > boxFenster() || d < -boxFenster()`, die Näherung
`d < 12 && d > -boxFenster()` (d = Fußlinie y+28 minus Boxoberkante). Die
Lücke, die Phase 159 geschlossen hat, kann damit nicht mehr entstehen.
Verhalten unverändert: die Reihe über 1288 Sprungzeiten ist Datei für Datei
gleich (`cmp` auf `temp/phase159/serie_neu.txt` und `serie_refactor.txt`);
1288 Läufe, 491 besiegt, 582 tot, 24 mit Fußlinie über der Box (alle −1 px,
dort überlappt der Körper die Box schon).

**Art 34 und 77.** Beide teilen die Näherung. Gemessen in derselben Szene wie
Art 9 (Gegner bei x 472, Start x 380, 1288 Sprungzeiten), Art jeweils
umgetauft:

| Art | vorher besiegt / tot / Fuß über Box | nachher |
|---|---|---|
| 9 | 398 / 890 / 332 | 706 / 582 / 24 |
| 34 | 398 / 890 / 332 | 706 / 582 / 24 |
| 77 | 247 / 960 / 402 | 583 / 583 / 25 |

Alle Restfälle liegen bei genau −1 px (Körper 1 px in der Box = echter
Kontakt). Die gemessenen Fehltötungen des alten Stands (Art 34 Bild 23/15,
Art 77 Bild 38/15, Fußlinie je 8 px über der Box) enden jetzt ohne Tod, der
Gegner ist weg.

**Geprüft:** `pruefung.js` 557/557, `integration.js` 18/18,
`pruefung156.js` 18/18, `pruefung157.js` 12/12, `pruefung159.js` **19/19**
(neu: je drei Prüfungen für Art 34 und 77). Vier Spieltests im Browser erneut:
seitlich 3→2 Leben, Sprung von oben Art 10 ohne Tod, danach weiterlaufen,
flache Form berühren ohne Schaden.
