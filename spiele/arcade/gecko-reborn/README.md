# Gecko Reborn

Ein Durchlauf führt vom Flüsterwald bis zu den Sturmklippen. Jeder neue Lauf beginnt im Flüsterwald mit vollständigen Lebenspunkten und der erreichten Ausrüstung; Gold, Ausrüstung, Talente, Schmiedekünste, Begleiter und Freischaltungen bleiben dauerhaft erhalten – auch über Tod und Wiedergeburten hinweg.

- Einzelspieler läuft vollständig offline, ohne Connector und ohne CDN.
- Online-Koop für genau zwei Geräte über den Connector (Schnittstelle 2.0).
- Drei Stile: `normal`, `maedchen`, `buben` – gleiche Mechanik, andere Grafik.
- Schwierigkeiten: `gemuetlich`, `normal`, `herausfordernd`.

## Starten

`gecko-reborn.html` direkt im Browser öffnen (Einzelspieler) oder über die
Spielhalle `spiele/spiele.html` bzw. den Connector starten.

Steuerung:

| Eingabe | Wirkung |
| --- | --- |
| WASD / Pfeiltasten | Bewegen |
| Mausklick oder Leertaste | Angriff in Blickrichtung |
| Q | Spezialfähigkeit (Flächenstoß) |
| E | Ausweichen |
| Escape | Pause / weiter |
| Touch | **Spielfeld** (Standard): tippen/ziehen zum Laufen, Gegner antippen, Schock und Ausweichen unten rechts. Alternativ **Tasten**: Steuerkreuz unten links. Die Wahl steht auf dem Startbildschirm und im Lager unter Einstellungen und gilt für **beide** Spieler im Online-Koop. |

## Fortschritt

Das Spiel speichert dauerhaft unter `localStorage["gecko-reborn-spielstand"]` (Fassung 4, `v: 4`). Der Speicher wird beim Öffnen geladen und nie gelöscht. Ältere Stände werden vollständig übernommen: Fassung 1 (`glut`) setzt `erfahrung = glut`, Fassung 2 (`erfahrung`) bleibt erhalten; fehlende neue Felder starten mit der Grundausstattung (Holzschwert, Blattweste, kein Gegenstand, keine Begleiterstufe). Ungültige Zahlen werden begrenzt, unbekannte Werte ignoriert. Gespeichert wird nach Gold, Glut, Erfahrung, Ausrüstung, Talenten, Schmiedekünsten, Begleiterwahl und -verbesserung, Stil/Stufe, beim Tod und beim Verlassen der Seite.

Dauerhaft gehalten werden: Gold, Glut, Erfahrung, Gecko-Stufe, Talente, Schmiedekünste, Ausrüstung samt Besitz und Verbesserungsstufen, freigeschaltete Begleiter, Begleiterwahl und Begleiterstufen, Siege, Läufe, beste Kills, bestes Gebiet und Geheimnisse.

### Tod und Wiedergeburt

- Im Solospiel führt der Tod direkt zur Wiedergeburt im Flüsterwald-Lager: vollständige Lebenspunkte, Position (475, 900), neuer Lauf im Flüsterwald, `laeufe` steigt um 1. Ein Ergebnisblatt gibt es solo nicht mehr; es erscheint nur noch online oder nach einem Sieg über alle sechs Gebiete.
- Der Spielkreislauf bleibt so erhalten: kämpfen, Gold und Glut sammeln, sterben, im Lager verbessern und stärker erneut starten.
- Im Online-Koop bleibt das bisherige Verhalten: Am Boden liegende Spieler werden vom Mitspieler wiederbelebt; sind beide unten, endet die Runde. Eine automatische Solo-Wiedergeburt findet online nicht statt.

### Interaktives Lager

Im Flüsterwald-Lager stehen das grüne Zelt (Zelt, links), der Magier (rechts vom Zelt) und der Schmied (unter dem Zelt) mit den vorhandenen Figuren und Grafiken. Alle drei sind anklickbar bzw. antippbar:

- **Zelt** öffnet das Talentemenü. Es zeigt die aktuellen Charakterwerte (Leben, Schaden, Abwehr, Tempo, Beute, Heilung, Krit) sowie je Talent „Jetzt: …“, „Danach: …“, Stufe und Kosten.
- **Magier** öffnet das Begleitermenü mit Freischaltung, Auswahl, Rang, Fähigkeiten, aktueller Stärke und nächster Stufe.
- **Schmied** öffnet das Ausrüstungsmenü mit Waffen, Rüstungen, Gegenständen und Schmiedekünsten.

Ein Klick/tap in der Nähe öffnet das Menü sofort. Aus der Ferne läuft die Spielfigur automatisch dorthin und öffnet es bei Ankunft. Nur in der Nähe (bis 158 px um den Eingang) oder beim anvisierten Gebäude erscheinen eine dezente pulsierende Ellipse und ein kleines Namensschild; dauerhafte Erklärungstexte gibt es nicht. Der Knopf „Lager“ oben, der Pausenbildschirm („Ins Lager“) und der Ergebnisbildschirm führen jederzeit in dasselbe Lager; alle Verbesserungsfunktionen sind dort verfügbar. „Weiterkämpfen“ bzw. Schließen im laufenden Level lässt Welt, Gegner, Position und Fortschritt unverändert und setzt den Kampf fort. Im Online-Koop sind die Gebäudeklicks gesperrt.

### Talente (Zelt, Gold)

Skilltree (jeweils vier Stufen, Kosten steigen je Stufe; Anzeige mit aktuellem Wert, nächstem Wert und Kosten):

- ❤️ Leben: +18 max. Leben pro Stufe
- ⚔️ Angriff: +12 % Schaden pro Stufe
- 🛡️ Verteidigung: −7 % erlittener Schaden pro Stufe
- 👟 Bewegung: +7 % Tempo pro Stufe
- 🍀 Beute: +12 % Beuteglück pro Stufe

### Ausrüstung (Schmied, Gold und Glut)

| Art | Gegenstand | Kauf | Wirkung | Verbesserung |
| --- | --- | --- | --- | --- |
| Waffe | Holzschwert | Stufe 1–3 | ×1,00 bis ×1,45 | Gold und Glut |
| Waffe | Dornenklinge | Stufe 4–6 | ×1,55 bis ×2,2475 | Gold und Glut |
| Waffe | Kristallaxt | Stufe 7–9 | ×2,38 bis ×3,451 | Gold und Glut |
| Rüstung | Blattweste | Stufe 1–3 | 0 bis 10,5 % | Gold und Glut |
| Rüstung | Moosmantel | Stufe 4–6 | 12 bis 22,5 % | Gold und Glut |
| Rüstung | Drachenschuppe | Stufe 7–9 | 23 bis 33,5 % | Gold und Glut |
| Gegenstand | Glücksring | 70 Gold | +6 % Gold je Stufe | +6 % je Stufe (Glut 40/85/150) |
| Gegenstand | Lebenselixier | 100 Gold | +12 % Heilung je Stufe | +12 % je Stufe (Glut 40/85/150) |
| Gegenstand | Runenschriftrolle | 140 Gold | −8 % Abklingzeit Schock/Ausweichen je Stufe | −8 % je Stufe (Glut 40/85/150) |

- Pro Reihe ist nur der nächste Rang erreichbar. Erweiterung über die Formliste und drei weitere Kostenpaare [Gold, Glut] in pfade. Das Kampfsystem verwendet weiter Formindex und lokale Stufe.
- Bei alten Spielständen zählt die höchste freigeschaltete Form. Die alte dritte Verbesserung steckt in der neuen zweiten. Die dafür gezahlte Glut und alle früheren Verbesserungen niedrigerer Formen werden einmalig erstattet. Die Erfahrung ändert sich dadurch nicht.
- Höherwertige Funde bringen einen Rang bis zum Anfang der gefundenen Form. Bereits erreichte Funde bringen Gold. Nur die eigene Host- oder Solofigur ändert die dauerhafte Ausrüstung. Gegenstände bleiben einzeln wechselbar.
- Die zehn Schmiedekünste (Klinge, Wucht, Tempo, Herz, Haut, Krit, Raub, Aufladung, Schock, Wind) bleiben dauerhaft mit Glut verbesserbar und zeigen „Jetzt: …“, „Danach: …“ und Kosten.

### Begleiter (Magier, Glut)

Begleiter werden über die Gecko-Stufe freigeschaltet: Buffer ab Stufe 3, Heiler ab Stufe 4, Beschützer ab Stufe 5. Freischaltungen bleiben dauerhaft erhalten. Im Magier-Menü lassen sich Begleiter auswählen und mit Glut verbessern (Kosten 50/110/200 Glut, Höchststufe 3):

- **Buffer:** stärkt kurze Zeit (Takt 9 − 0,5·Rang s, Dauer 8 + 0,5·Rang s) um +24 % Schaden + 5 % je Rang und −14 % erlittenen Schaden − 3 % je Rang.
- **Heiler:** heilt automatisch 13 % + 2,5 % je Rang der maximalen Lebenspunkte (Takt 7 − 0,4·Rang s).
- **Beschützer:** lenkt Gegner in einem Umkreis von 330 + 20·Rang px für 3,6 + 0,5·Rang s ab (Takt 8 − 0,5·Rang s).

Die Karten zeigen Zustand (ausgewählt, unterwegs, freigeschaltet, gesperrt), Rang, Fähigkeit, aktuellen Wert und nächsten Wert. Begleiter helfen automatisch und haben keine eigene Steuerung.

Im Online-Koop bringt jeder Spieler seine eigenen Talente und seinen eigenen freigeschalteten Begleiter mit; der Host simuliert den Gast mit dessen Talenten und Begleiter auf Rang 0. Ausrüstung und Begleiter-Verbesserungen werden nicht übertragen und wirken nur an der eigenen Host-Figur; der lokale Spielstand des Gastes bleibt unverändert.

## Grafik austauschen

Die Darstellung verwendet WebP-Grafiken. Der Magier steht in allen sechs Lagern als Lagerwart neben dem Zelt. Die Schmiedeecke im Flüsterwald hat einen eigenen Schmied.
- `hintergrundLeeren()` verwirft die gecachten Hintergründe nach einem Austausch.

Figuren, Gegner, Hintergründe, Gegenstände, Waffen und Effekte sind getrennt
benannt und können einzeln ersetzt werden.

## Schnittstelle 2.0

Das Spiel stellt ausschließlich `window.GeckoReborn` bereit (eingefroren):

```js
GeckoReborn.whenReady()        // Promise<{ok, version}>
GeckoReborn.start({ stufe, stil, begleiter, online? })
GeckoReborn.einstellungen()    // Stufen, Stile, Begleiter, Level, Modus
GeckoReborn.zustand()          // laeuft, phase, spieler, partner, meta, online, ... (Host zusätzlich stand)
GeckoReborn.startbildschirm()
GeckoReborn.stop()
GeckoReborn.pause()
GeckoReborn.resume()
GeckoReborn.aktion(name, daten)
```

Erlaubte Aktionen: `angriff`, `spezial`, `ausweichen`, `richtung`, `pause`,
`weiter`, `lager`, `begleiter`, `onlineEingabe`, `onlineStand`,
`onlinePartnerWeg`, `tick` und `umgebung`. Die letzten beiden sind für
Prüfskripte: `tick({sekunden})` rechnet Bilder nach, ohne auf
`requestAnimationFrame` zu warten, `umgebung({radius})` gibt die festen
Objekte und Gegner in der Nähe zurück (nur lesend). Ereignisse: `geckoreborn:bereit`, `geckoreborn:ende`,
`geckoreborn:onlineStarten`, `geckoreborn:onlineEingabe`,
`geckoreborn:pausiert`, `geckoreborn:weiter`.

Abwärtskompatible Erweiterungen: `zustand().meta` enthält `ausruestung`, `begleiterFrei`, `begleiterStufe`, `laeufe` und `wiedergeburt`; `zustand().spieler` nennt Ausrüstung und Begleiter; `zustand().partner` nennt Begleiter, Waffe und Rüstung; `umgebung()` liefert unter `gebaeude` die drei Lagergebäude samt Nähe; `einstellungen()` liefert `ausruestung`, `begleiterStufe`, `begleiterFrei` und `begleiterListe`. Die Speicherfassung ist `v: 4`.

Die Mechanik liegt vollständig im Spiel. Der Connector liefert nur Raum,
Identität und Transport.

## Bäume, Kollisionen und Wegfindung

- **Nur der Stamm ist fest.** Die Kollisionsfläche eines Baumes ist ein Kreis
  mit dem halben Stammdurchmesser (`0,24 · r`, mindestens 7 px). Der Stamm wird
  mit `0,48 · r` Breite gezeichnet, sichtbarer Stamm und Hindernis decken sich
  also. Die Krone ragt darüber und ist bewusst kein Hindernis; Steine haben
  `0,55 · r`.
- **Kein Hängenbleiben an Kanten.** `bewegeKoerper()` schiebt die Figur nach
  der Bewegung weich aus jedem überlappenden Stamm (bis zu drei Runden). Bei
  genau frontaler Richtung dreht der Stoß um 0,55 rad zur Seite, damit die
  Figur am Stamm entlanggleitet statt davor stehen zu bleiben. Die Figur kann
  Stämme weiterhin nicht durchqueren – der Stamm bleibt ein echtes Hindernis.
- **Durchgänge bleiben offen.** Beim Weltbau prüft `baumPasst()`, dass zwischen
  zwei Stämmen mindestens 62 px Luft liegen (Figur r = 15). Kronen dürfen sich
  überlappen, Stämme nicht zu Trauben zusammenrücken.
- **Tippsteuerung.** `setzeWeg()` legt das Ziel aus einem Stamm heraus nach
  vorn; `wegRichtung()` dreht die Laufrichtung um 0,85 rad um den nächsten
  Stamm im Weg (Seite wird gemerkt, damit nichts pendelt). Klemmt die Figur
  trotzdem, gibt sie das Ziel nach 1,1 s auf.

## Drei überarbeitete Gebiete (2.4.0)

Flüsterwald, Glutschlucht und Wurzelthron wurden neu aufgebaut. Die drei
späteren Gebiete (Kristallhöhlen, Ruinen, Sturmklippen) bleiben inhaltlich
unverändert.

| Gebiet | Fläche | Weg neu | Weg alt | Faktor | Abschnitte |
| --- | --- | --- | --- | --- | --- |
| Flüsterwald | 3450 × 1950 | 9173 px | 4151 px | 2,21× | 6 |
| Glutschlucht | 3500 × 1950 | 10381 px | 5132 px | 2,02× | 6 |
| Wurzelthron | 3450 × 1950 | 9490 px | 2763 px | 3,43× | 6 |

- **Abwechslungsreiche Wege:** Jedes Gebiet hat sechs benannte Abschnitte
  (Flüsterwald: Waldsaum, Blütenlichtung, Dornensteig, Moormarsch, uralter Hain,
  Wurzelkammer; Glutschlucht: Ascherand, Glutkehle, Obsidianstufen, Felsennadel,
  Lavafurt, Feuerschlund; Wurzelthron: Dunkelwurzel, Flechtwerk, Pilzgrund,
  Dornengang, uralter Hof, Thronvorplatz). Die Wege pendeln zwischen Engstellen
  und offenen Kampfbereichen; Laternenpfosten, Feuerschalen und Wurzelpforten
  markieren die Übergänge. Der Abschnittsname steht im HUD, ein Hinweis
  erscheint beim Wechsel.
- **Gegner:** 48 / 52 / 48 Gegner in Gruppen von 1–2 Tieren, dazu 3–4
  Seitentrupps abseits des Weges und ein Elite-Trupp vor dem Tor. Jeder Gegner
  gehört zu einem Abschnitt und wird an einem freien Platz mit Abstand zum Weg
  gesetzt (Host und Gast berechnen dieselbe Welt aus dem Seed).
- **Schießmops (Sporenwächter, Sporenpilz, Nebelgeist):** Sichtweite 300–315 px,
  tatsächliche Schussweite 245–250 px (Geist 225 px), Mindestabstand 80–95 px.
  Vor jedem Schuss stehen sie 0,44–0,46 s still und zeigen einen Zielring mit
  gestrichelter Ziellinie. Geschossen wird nur bei freier Sicht (Gelände, Bäume,
  Fels), in Reichweite und wenn Schütze **und** Ziel im sichtbaren Bild sind.
  Projektile leben 1,55–1,85 s (rund 270–280 px). Golem-Brocken und Boss-Angriffe
  prüfen Bildschirmsichtbarkeit und Sichtlinie ebenfalls.
- **Grafik:** Neue, aus der Weltbeschreibung erzeugte Hintergründe für die drei
  Gebiete: Flüsterwald mit Mooslichtungen, zwei Teichen, Blumen, Farnen, Pilzen,
  Wurzelarena und Lager; Glutschlucht mit Basaltstufen, acht Glutlachen,
  Obsidiansäulen, Feuerschalen und Arenen-Plattform; Wurzelthron mit
  Wurzeladern, Leuchtpilzen, Steinsäulen, Wurzelthron und Pilzlaternen. Figuren
  und Bosse erhalten eine dunkle Kontur mit hellem Lichtsaum. Projektile haben
  Schweif, Leuchthof und eigene Formen je Art; dazu kommen Ambiente je Gebiet
  (Glühwürmchen, Glutfunken, Sporen), Vorwarnungen und Bildschirm-Culling.

## Sechs Gebiete (2.3.0)

Die drei alten Gebiete sind unverändert. Dahinter liegen drei neue, jedes mit
eigenem Weg, eigenen Hindernissen, Gegnern und Wächter:

| Gebiet | Fläche | Weg | Besonderheit | Wächter |
| --- | --- | --- | --- | --- |
| 4 Kristallhöhlen | 2800 × 1700 | 5065 px | Kristallgruppen als Hindernis und Leuchtpunkte, enge Felsnadeln | Kristallwächter |
| 5 Versunkene Ruinen | 3000 × 1800 | 5354 px | Wasserbecken auf dem Weg bremsen auf 58 %, Säulen und Mauerreste | Tempelwächter |
| 6 Sturmklippen | 3200 × 1600 | 5086 px | Windfelder schieben mit 54 px/s zur Seite, schmale Grate | Sturmriese |

- Jeder Weg hat 16–17 Stützpunkte und acht Gegnerabschnitte; die Zahl steigt
  nach hinten, Elite-Gegner gibt es erst ab der zweiten Hälfte.
- Neue Gegnertypen: Kristallkriecher, Höhlenflatterer, Kristallgeist,
  Sporenwächter, Sumpfschleim, Wassergeist, Mooswolf, Klippenkrabbe,
  Sturmflatterer, Windgeist. Sie nutzen die vorhandenen Verhaltensweisen
  (Wolf, Golem, Geist) mit eigenen Werten und Bildern.
- Wasser und Wind rechnet jedes Gerät aus derselben Welt; sie stehen im
  Seed-Aufbau und brauchen keine Netzwerkdaten.
- Nach dem sechsten Wächter endet der Lauf mit dem Siegbildschirm
  („Sechs Gebiete frei“).

## Schwierigkeitskurve der sechs Gebiete

`GEBIET_STAERKE` in `js/spiel.js` multipliziert die Grundwerte der Gegnertypen:

| Gebiet | hp | Schaden | Tempo | Kontakttakt | Aggression | Elite | Wächter |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Flüsterwald (1) | 1,00 | 1,00 | 1,00 | 1,16 s | 0,92 | – | 1,00 / 1,05 s |
| Glutschlucht (2) | 1,45 | 1,30 | 1,10 | 0,88 s | 1,12 | 12 % | 1,15 / 0,92 s |
| Wurzelthron (3) | 2,10 | 1,62 | 1,18 | 0,69 s | 1,30 | 34 % | 1,35 / 0,80 s |
| Kristallhöhlen (4) | 2,55 | 1,72 | 1,22 | 0,65 s | 1,36 | 36 % | 1,34 / 0,77 s |
| Versunkene Ruinen (5) | 2,95 | 1,82 | 1,26 | 0,61 s | 1,42 | 38 % | 1,42 / 0,74 s |
| Sturmklippen (6) | 3,40 | 1,92 | 1,30 | 0,57 s | 1,50 | 40 % | 1,50 / 0,71 s |

Dazu kommen Verhalten: Wölfe setzen ab Gebiet 2 ein zweites Mal nach,
Sporenpilze schießen Fächer aus zwei bzw. drei Sporen, Steinwächter schlagen
mit größerem Radius zu und schleudern ab Gebiet 2 Felsbrocken, Nebelgeister
teleportieren früher und schießen im Wurzelthron Schattenblitze. Elite-Gegner
(ab Gebiet 2) haben 30 % mehr Leben, 12 % mehr Schaden, kürzeren Takt und
einen goldenen Ring am Boden. Die Wächter selbst skalieren mit
`bossDmg`/`bossTakt`.

## Steuerung und Bildqualität (2.2.0)

- Die Steuerung wird auf dem **Startbildschirm** (Block „Handy-Steuerung“) und im
  **Lager → Einstellungen** gewählt. Gespeichert wird sie in
  `localStorage["gecko-reborn-touch"]` (`direkt` oder `tasten`).
- Im Online-Koop gilt die Wahl **auf beiden Geräten gleich**. Der Gast wird nicht
  mehr zwangsweise auf das Steuerkreuz geschaltet; er rechnet seine eigene Figur
  lokal mit (Vorhersage) und gleicht nur gegen den Host-Stand ab.
- Die Bildqualität regelt sich selbst über die gemessene Bildzeit
  (`localStorage["gecko-reborn-qualitaet"]`, 2 = voll, 1 = ohne Ambiente,
  0 = zusätzlich weniger Partikel und kleinere Innenauflösung). Auf schwachen
  Geräten sinkt sie nach etwa einer Sekunde Dauerlast, auf schnellen steigt sie
  wieder. Ein einzelner Ausreißer schaltet nichts herunter.
- Beide Spieler laden dieselbe Skriptfassung; die Seite setzt Fassungsmarken
  (`js/spiel.js?v=spielprinzip1`, `gecko-reborn.css?v=spielprinzip1`), damit eine
  im Browser zwischengespeicherte alte Fassung nicht mehr verwendet wird.

## Messungen 4. Dezember 2026 (2.2.0)

Gemessen mit Chromium (headless), 390 × 844, 2× Pixeldichte, teils mit
8-facher CPU-Drosselung; Koop über eine nachgebildete Connector-API mit
denselben Feldern wie `geckoreborn.go` (zwei Tabs, Host und Gast).

**Gefundene Ursachen**

- Der Gast wurde in `effektiverTouchModus()` **hart auf die Tastensteuerung**
  geschaltet – daher spielten zwei Geräte im selben Koop unterschiedlich.
- Der Gast rechnete lokal **nichts**: `aktualisieren()` kehrte nach dem Senden
  zurück, die Figur sprang nur im 10-Hz-Takt des Hosts.
- Die alte Tastensteuerung las bei **jedem** `pointermove` das Canvas-Rechteck
  und schrieb `style.transform` – Layout und Stiländerung bis 120-mal je Sekunde.
- Drei HTTP-Ströme liefen parallel (GET 14/s, Eingabe-POST, Snapshot-POST).
  Eingaben warteten auf die Antwort und hatten keine Frist; ein hängender
  Abruf blockierte den Takt.
- Der Host lud in **jeder** Antwort seinen eigenen Snapshot erneut (doppelt).
- Das HUD schrieb alle 90 ms elf DOM-Knoten, auch wenn sich nichts änderte.
- Das weltgroße Hintergrundbild jedes Laufs blieb im Cache (mehrere MB je Lauf).

**Ergebnisse**

| Messung | vorher | jetzt |
|---|---|---|
| Gast-Steuerung im Koop | zwangsweise Tasten | dieselbe Wahl wie der Host (Standard Spielfeld) |
| Gast bei blockiertem Netz | stand | **249 px in 1,6 s** lokal gelaufen |
| Abweichung Gast/Host | – | deckungsgleich nach 1,2 s Lauf (782 zu 782 px) |
| Anfragen Host je 1,9 s | 40 (20 GET + 20 POST) | **24** (4 GET + 20 POST) |
| Anfragen Gast je 1,9 s | 22 (2 GET + 20 POST) | **11** (3 GET + 8 POST) |
| Daten Host je 1,9 s | 246 KB | **181 KB** |
| Daten Gast je 1,9 s | 96 KB | **48 KB** |
| Snapshot | 3.878 B | 3.878 B (unverändert, ohne Kopie erzeugt) |
| Bildrate, 8× gedrosselt | 48 fps, Qualität blieb 2 | **55–60 fps**, Qualität 1 automatisch |
| Innenauflösung Qualität 0 | – | 466 × 988 (Seitenverhältnis erhalten) |
| Hängender Snapshot-POST (1,5 s) | Takt stand | Gast über GET weiterbewegt, **+159 px**; danach 7 Snapshots in 1,6 s |

**Noch offen**

- Der Server schickt den Snapshot in **jeder** GET- und POST-Antwort mit, auch
  an den Host. Eine schlanke Antwort (`?leicht=1`) würde die Hostlast weiter
  senken, verlangt aber eine Änderung an `geckoreborn.go` samt Neubau der
  Connector-Programme. Das wurde hier bewusst nicht angefasst.
- Ein echter Test mit zwei Android-Handys im selben WLAN war auf diesem
  Rechner nicht möglich; gemessen wurde mit zwei Browser-Tabs und
  nachgebildeter API.
- Polling bleibt Polling. Ein WebSocket-Kanal wäre die saubere Lösung,
  braucht aber Serverarbeit.

## Messungen 14. Dezember 2026 (2.2.1)

Gemessen mit Chromium (headless), echten Touch-Ereignissen über CDP und
320 × 568, 360 × 800, 390 × 844 (DPR 2/3) sowie 1280 × 800; Koop mit zwei Tabs
und Host-Snapshots im 90-ms-Takt.

**Gefundene Ursachen**

- Die Spielfeld-Steuerung setzt nur ein Laufziel (`S.weg`). Der Gast schickte an
den Host aber ausschließlich `richtungLokal()` – also Tasten und Steuerkreuz.
  Im Modus „Spielfeld“ kam dort immer (0, 0) an. Die Gastfigur lief auf dem Host
  nicht, und jeder Snapshot zog die lokal vorausgerechnete Figur auf den alten
  Host-Stand zurück: **10 px in 1,2 s statt 175 px**.
- Das Heranziehen bei jeder Abweichung über 16 px bremste den Gast zusätzlich um
  rund 40 % und nagelte ihn bei verlorenem Eingabekanal fest.
- Jedes Gebiet hielt sein weltgroßes Hintergrundbild (Flüsterwald 2400 × 1500 =
  13,7 MB, Glutschlucht 2800 × 1700 = 18,2 MB, Wurzelthron 1800 × 1400 =
  9,6 MB). Nach drei Gebieten lagen **41,5 MB** gleichzeitig im Cache; geleert
  wurde er nur beim nächsten Lauf.
- Boden, Weg und **Bäume** stecken in diesem einen Bild. Figuren, Boss, Feuer,
  Truhen und Tor werden in jedem Bild direkt auf die Spielfläche gezeichnet.
  Verwirft der Browser die große Fläche (auf schwachen Handys unter
  Speicherdruck), bleibt genau das gemeldete Bild: leeres Feld, aber sichtbarer
  Boss und lauffähige Figur.
- Im Modus **Tasten** reagiert das Spielfeld absichtlich nicht (0 px gemessen);
  dort läuft die Figur über das Steuerkreuz. Die Wahl steht auf dem
  Startbildschirm und im Lager.

**Ergebnisse**

| Messung | vorher | jetzt |
|---|---|---|
| Gast tippt rechts, 1,2 s (Netz normal) | 10 px | **175 px**, Host 10 px dahinter |
| Gast bei verlorener Eingabe | 5–28 px, Ruckeln | läuft lokal, gleicht erst ab 120 px ab |
| Weltbilder im Cache nach drei Gebieten | 3 (41,5 MB) | **1 (max. 18,2 MB)** |
| Geleertes Weltbild | blieb leer | nach ≤ 1 s neu aufgebaut |
| Tippen/Ziehen 320/360/390/Desktop | – | 144–174 px, kein `pointercancel` |
| Gegner antippen | – | läuft hin, besiegt Gegner |
| Schock / Ausweichen (Schaltflächen) | – | Cooldown setzt ein |
| Steuerkreuz 1,5 s gehalten | – | 239 px |

**Noch offen**

- Kein echtes Android-Gerät: Die Touch-Pfade sind mit echten Pointer- und
  Touch-Ereignissen in Chromium gemessen, nicht auf Tanjas Handy.
- Der Auslöser der Bildverwerfung ist browserspezifisch. Das Spiel hält jetzt
  nur ein Gebiet und baut ein leeres Bild selbst wieder auf; die Speichergrenzen
  einzelner Geräte bleiben ungemessen.

## Online-Koop

Die Brücke `spiele/gecko-reborn-bruecke.js` wird im Connector-Rahmen geladen.
Das Spiel erkennt `?modus=online`; der Host startet über den Connector.

- Der Host simuliert die Welt autoritativ und schickt etwa alle 90 ms einen
  Snapshot. Der Gast schickt nur Richtung, Blickwinkel und Aktionen – höchstens
  alle 45 ms, ohne Änderung alle 240 ms ein Lebenszeichen. Eingaben warten nie
  auf eine Antwort; jede Anfrage hat eine Frist von 2,5 s (Snapshots 1,2 s).
  Auf den Snapshot-POST wartet der Host **nicht**: Hängt er, laufen Takt und
  Eingabeabholung weiter, die Eingabe kommt über den GET-Abruf an.
- Jeder bringt eigene Talente und einen eigenen freigeschalteten Begleiter mit;
  der Host simuliert den Gast mit dessen Talenten und Begleiter (Rang 0).
  Ausrüstung und Begleiter-Verbesserungen gelten nur für die eigene Host-Figur.
  Im Online-Koop gibt es keine automatische Solo-Wiedergeburt im Lager.
- Stirbt ein Spieler, bleibt er am Boden und wird vom anderen durch Nähe
  wiederbelebt. Sind beide unten, endet der Lauf für beide.
- „Nochmal“ und der Start im Lager laufen im Online-Modus über die Brücke:
  Der Host setzt den Tisch zurück, beide erhalten einen neuen Seed.
- Verlässt der Gast, kämpft der Host allein weiter; endet der Tisch, wartet der
  Gast nicht auf eine tote Verbindung.

Server (identisch in `spiele/connector/` und `spiele/connector-online/`):
`GET /api/geckoreborn?room=…&id=…` liefert den Stand; `POST` mit
`?action=create|join|settings|start|input|snapshot|leave|reset` ändert ihn.
Status: `invited`, `spiel`, `ergebnis`. Der Snapshot ist auf 1 MiB begrenzt.

## Prüfen

```bash
node --check spiele/arcade/gecko-reborn/js/grafik.js
node --check spiele/arcade/gecko-reborn/js/spiel.js
node --check spiele/gecko-reborn-bruecke.js

cd spiele/connector-online && go test ./...
cd spiele/connector && go test ./...

python spiele/pruefe-spieldaten.py
```

Der Einzelspieler-Test läuft ohne Server. Für den Online-Test wird der
Connector lokal gestartet; die Spielseite ruft selbst nie `/api/` auf.

## Gebiete und Bodentexturen

Die Gebietsnummern folgen der Reihenfolge in `js/spiel.js`. Die jeweilige Zeichenroutine in `js/grafik.js` setzt Landschaft, Lager und Arena zusammen.

| Gebiet | Landschaft und vorhandene Elemente | Bodentexturen |
|---|---|---|
| 0 Flüsterwald | Waldlichtungen, Nebelmoor, Gräser, Blumen, Farne, Pilze, Teiche, Schilf, Wurzelkreis | blumenwiese.webp + erdpfad.webp + waldmoos.webp |
| 1 Glutschlucht | Vulkanboden, Asche, Basaltstufen, Glutrisse, Lava, Plattenweg und Obsidianarena | basalt.webp |
| 2 Wurzelthron | Dunkler Waldboden, Moos, Wurzeladern, Flechten, Leuchtpilze, Runenweg | wurzelgrund.webp |
| 3 Kristallhöhlen | Felsgänge, Leuchtadern, Splitter, Geröll, Kristallringe und Stelen | mineralfels.webp |
| 4 Versunkene Ruinen | Tempelplatten, Moos in Fugen, Wasserbecken, Pfützen, Säulenreste und Stufen | tempelplatten.webp |
| 5 Sturmklippen | Felsplateau, Risse, Grasnarben, Gischt, Windfelder, Salzkristalle und Treibholz | kuestenfels.webp |

Die sechs Gebietstexturen messen jeweils 512 × 512 Pixel. `bodenArten` ordnet die Bilder und den Maßstab zu. Der Renderer speichert die statische Bodenfläche des aktuellen Gebiets zwischen. Optional für spätere Detailarbeiten wären Moorboden, Aschepfad, Runenstein, polierter Kristall, nasses Pflaster und Salzkies sinnvoll.

Die acht Figuren haben je 360 × 450 Pixel. Der Bezugspunkt der Sohlen liegt bei (180, 440). Solo und Host verwenden den Ritter, der Gast die Ritterin. Die Darstellung ändert den Kollisionsradius nicht.

## Vegetation

`pflanzenPlan` verwendet pro Welt einen separaten Zufallsgenerator. Der Flüsterwald erhält Eichen, Birken, Tannen und Unterholz. Die Glutschlucht zeigt Brandbäume und trockene Wurzeln, der Wurzelthron magische Bäume, Bögen, Stümpfe, Farne und Leuchtpilze. In den Höhlen stehen vereinzelt Leuchtpilze, in den Ruinen Sträucher, Wurzeln und Kleinpflanzen, an der Küste windgeformte Büsche, Tannen und tote Bäume. `vegetation` übergibt sichtbare Objekte an die gemeinsame Zeichenliste. Die vorhandenen Stammkollisionen bleiben maßgeblich.

## Geländeobjekte

`gelaende` verwendet dieselbe Zeichenliste wie die Pflanzen. Wald, Wurzelthron und Ruinen teilen sich die Moosfelsen. Basaltformationen, Obsidian, Lavasteine, Kristallgruppen, Schiefer und Küstenfelsen besetzen bestehende Hindernisse. Dekoration am Kristallring sowie kleine Steingruppen, Geröll, Muscheln und Treibholz erhalten keine eigenen Kollisionsflächen.

## Bauwerke

`bauwerke` ergänzt den gemeinsamen Zeichenplan. Die Brücken orientieren sich an Segmenten von `wegPunkte`. Die Lauffläche liegt unter der Figur, die Vorderkante wird nach Höhe einsortiert. Steintreppe und Runenkreis liegen auf Bodenhöhe. Mauern und massive Säulen nutzen vorhandene Hindernisse. Der dekorative Säulenring am Arenarand bleibt durchlässig. Die Toranzeige verwendet `torOffen`, die bisherigen Bedingungen für den Wechsel prüft weiterhin `naechstesGebiet`.

## Lager und Beute

`lagerPlan` enthält die relativen Positionen, Höhen und Stellflächen der gemeinsamen Lagerobjekte. Die Zelte, Bank, Vorräte und der Kessel erhalten Kollisionen. Schlafdecken und Feuer bleiben zugänglich. Das grüne Zelt steht beim Lagerhalter. Die erloschene Feuerstelle bleibt als Reserve.

`gegenstand` zeichnet Truhen und die vorhandenen Beutearten Gold, Glut, Heilung, Waffe und Rüstung. `lagerSymbol` ordnet den Talent- und Schmiedekarten passende Bilder zu. Für Schlüssel, Manatrank und Schriftrolle gibt es derzeit keine eigene Verwendung. Diese Motive werden nicht vorab geladen.

## Begleiter im Koop

Der Host spielt den Ritter, der Gast die Ritterin. `istGastfigur` ordnet die Rollen auf beiden Geräten zu. Der persönliche Stil bestimmt das Begleitermotiv unabhängig von der Fähigkeit. Alle zwölf WebPs messen 384 × 384 Pixel mit Fußpunkt (192, 376). Die Bilder zeigen unten, rechts, oben und links.

Bei Sofortstart sendet die Brücke Stil und Begleiter mit der ersten bestätigten Gasteingabe. Der Connector behält die gültige Auswahl pro Runde. Der Host berechnet Fähigkeiten und liefert Stil und relative Begleiterpose mit dem Spielerstand. `seed` bleibt für die gesamte Runde konstant. `weltSeed` ist die Kennung der Gebietskarte.

## Orte und Grafikbestand ab 31.12.2026

Die Bedienung der sechs Orte folgt im Einzelspiel der vorhandenen Lagerbedienung.
Waldaltar im Wächterhain, Tempelbrunnen und Küstenmonument öffnen Talente.
Der Lavaaltar im Schmiedeschlund öffnet die Schmiede. Der Runenkreis im
Dornenhof und der Kristallschrein öffnen die Begleiter. Brücken, Ruinen und
Treppen bleiben Gelände. Der Wurzelbogen rahmt das Tor am Wurzelthron.
Die letzte Arena beendet den Lauf ohne weiteres Tor.

Der zusätzliche Grafikbedarf ist durch transparente WebP-Dateien gedeckt.

- Je 256 × 256 px für sechs Ausrüstungsformen, Waffen diagonal, Rüstungen frontal.
- gefahr-0 bis -5, je 256 × 256 px in Draufsicht, Dornen und Gift, Lava,
  Wurzeln, Kristallenergie, Tempelblitze, Sturmwirbel.
- arena-0 bis -5, je 512 × 512 px in leicht schräger Draufsicht, Waldruine,
  Basaltfeld, Wurzelthron, Kristallhalle, Tempel, Sturmklippe.
- tempelbecken, 512 × 512 px, Draufsicht mit freigestelltem Steinrand.
Die statischen Motive werden mit vorhandenen Texturen im Gebietscache kombiniert.

## Startfehler und grüne Fläche (1. Januar 2027)

Zwei Fehler im Hintergrundaufbau konnten das Spielfeld dauerhaft grün lassen, obwohl Lager und Bedienung liefen:

- `bereiteBoden` in `js/grafik.js`: Lehnte der Browser `decode()` eines Texturbilds ab (Netzfehler, Speicherdruck), blieb `laden` gesetzt; `b.bereit` wurde nie wahr und das Gebiet zeichnete dauerhaft die grüne Ersatzfläche (`#538338`). Jetzt fordert `ladeBild` fehlgeschlagene Bilder bis zu fünfmal erneut an (`?w=n`), `bereiteBoden` setzt `laden` zurück und versucht es nach 0,8–5 s erneut.
- `baeueHintergrund`: Lieferte `createPattern` null, fehlte `DOMMatrix` oder `CanvasPattern.setTransform`, fehlte der 2D-Kontext des Weltcanvas oder ein Bild, warf die Funktion; die Ausnahme beendete die rAF-Schleife, und das Canvas blieb auf der grünen Grundfüllung (`#2e5b3d` / `#7fbd8a` / `#20251f`) stehen. Jetzt prüft `musterFuer` Bild, Muster und Matrix und gibt notfalls `null` zurück; `landschaft`, `naturPfad` und `lagerBoden` fallen auf Ersatzfarbe bzw. unskaliertes Kacheln zurück. `baeueHintergrund` prüft den Kontext, meldet einen Aufbaufehler einmal und versucht höchstens einmal je Sekunde einen neuen Aufbau. `schleife` in `js/spiel.js` fängt Ausnahmen ab und fordert immer das nächste Bild an.
- `Object.hasOwn` heißt jetzt `Object.prototype.hasOwnProperty.call` (Safari < 15.4, WebView < 93). Keine Änderung an Mechanik, Grafik, Bedienung, Speicherformat oder frischem Lauf.

Nachgestellt und geprüft mit Playwright (1. Januar 2027): Netzabbruch, abgelehntes `decode()`, `createPattern` null, fehlender Kontext und fehlendes `DOMMatrix` heilen innerhalb von 1–8 s auf 7974–8220 Farben; ohne Weltkontext läuft die Schleife mit Figuren auf grüner Fläche weiter (2383 Farben, Tick 124→365, 0 Seitenfehler). Normallauf 8037–8048 Farben; drei Stile × PC/Tablet/Handy in Chromium, Firefox und WebKit 6913–10715 Farben, 0 Fehler; drei Stile × sechs Gebiete × PC/Handy 5307–10767 Farben; Lager mit Käufen, Pause→Lager, Sieg→„Neuer Lauf“ 8199–10328 Farben; alte Spielstände 7779–8282 Farben.
