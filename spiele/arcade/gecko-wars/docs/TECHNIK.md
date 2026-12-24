# GECKO WARS – Technische Dokumentation

## Überblick

GECKO WARS ist eine statische Browser-Anwendung aus HTML, CSS und klassischen JavaScript-Dateien. Es gibt keine Build-Pipeline, keine ES-Module, keinen Bundler und keine externen Laufzeitabhängigkeiten.

- Weltkoordinaten: **1280 × 720**
- Darstellung: Canvas 2D mit CSS-Skalierung
- Spiellogik: `js/game.js`
- öffentliche Schnittstelle: `js/api.js`
- DOM/Oberfläche: `js/ui.js`
- Bootstrap: `js/main.js`

Die Trennung ist bewusst pragmatisch:

- `game.js` verändert den Spielzustand und kennt kein DOM.
- `terrain.js` erzeugt und verändert die Pixelmaske; für das Neuzeichnen wird ein Offscreen-Canvas benutzt.
- `styles.js` und `renderer.js` lesen den Zustand nur zur Darstellung.
- `ui.js` liest und schreibt über öffentliche Game-Methoden.
- `api.js` ist eine dünne, dokumentierte Fassade für externe Steuerung.

## Dateien

| Datei | Verantwortung |
| --- | --- |
| `index.html` | Startbildschirm, HUD, Dialoge, Script-Reihenfolge |
| `css/style.css` | Drei CSS-Welten, Grundlayout, responsive Regeln |
| `css/graphics.css` | Grafik-HUD, Porträts, Waffenicons, Steuerdock und Touch-Größen |
| `js/config.js` | Version, Welt, Stile, Waffen, Arsenale, Karten, Schwierigkeiten, Normalisierung |
| `js/terrain.js` | vier Kartenformen, Höhlen, Plattformen, Pixelmaske, `carve()`, Serialisierung |
| `js/entities.js` | `Fighter`, `Projectile`, `Mine`, `Hazard`, `Particle`, `Explosion` |
| `js/art.js` | zentrale Grafikschicht: lokale Hintergründe, Figuren, Waffen, Effekte, Caches |
| `js/styles.js` | Stilfassaden und Vorschauen auf Basis von `GW.Art` |
| `assets/backgrounds/*.webp` | drei lokale Landschaftsbilder, 1280×720 (40–116 kB) |
| `js/renderer.js` | Kamera-Shake, Zielvorschau, Bewegung, HUD, Explosionen |
| `js/bot.js` | Kandidatensuche und ballistische Simulation für Bots |
| `js/game.js` | Runden, Spieler, Bewegung, Waffen, Schaden, Minen, Sieg, Snapshot |
| `js/ui.js` | Startfelder, HUD-Sync, Slider, Tastatur, Canvas-Pointer, Dialoge |
| `js/api.js` | `whenReady`, `start`, `einstellungen`, `zustand`, `aktion`, `pause`, `resume`, `stop` |
| `js/main.js` | wartet auf DOM, initialisiert die UI, markiert die API als bereit |

## Gelände als Pixelmaske

`Terrain` hält eine `Uint8Array` mit `width * height` Einträgen. Ein Eintrag ist `1`, wenn an dieser Weltkoordinate Fels liegt, sonst `0`.

- Oberfläche: `top[x]` wird aus der Maske neu berechnet.
- Kollision: `terrain.solid(x, y)` liest die Maske.
- Figuren stehen auf `terrain.surfaceY(x)`.
- Explosionen rufen `terrain.carve(cx, cy, radius, style)` auf.
- `carveRaw()` entfernt alle soliden Pixel innerhalb einer leicht unregelmäßigen Kreisform.
- Danach werden `top[]` und das Offscreen-Canvas neu aufgebaut.
- Die unteren sechs Pixel bleiben immer solide, damit Projektile nicht ohne Krater aus dem Bild fallen.

Die Maske wird als Base64 im Snapshot serialisiert. Sie ist damit grundsätzlich übertragbar, aber groß (1280 × 720 Byte = 921.600 Byte vor Base64).

### Karten

- `huegel`: sanfte Sinuswellen.
- `canyon`: hohe Ränder, tiefe Mitte.
- `inseln`: wellige Oberfläche mit mehreren Höhlen.
- `festung`: Plateaus, Wälle und zusätzliche Plattformen.
- `zufall`: wählt beim Erzeugen eine der vier Formen anhand des Seeds.

Figuren werden auf der aktuellen Oberfläche platziert. Fällt das Gelände unter ihnen weg, geht die Figur in den Fallzustand über; beim Landen kann sie Fallschaden nehmen.

## Ballistik

Ein Schuss wird aus Position, Winkel und Kraft berechnet. Die Darstellung und die Simulation benutzen dieselben Formeln.

```text
rad    = angle * PI / 180
speed  = weapon.speed * (0.25 + 0.75 * power / 100)
vx     = cos(rad) * speed
vy     = -sin(rad) * speed

pro Frame:
  vy += weapon.gravity * dt
  vx += wind * 0.9 * weapon.windFactor * dt
  x  += vx * dt
  y  += vy * dt
```

- Winkel: `0°` zeigt nach rechts, `90°` nach oben, `180°` nach links.
- Kraft: 10 bis 100 Prozent.
- Wind: `-90` bis `90` interne Einheiten, Anzeige `/10`.
- Die Vorschau (`simulateShot`) läuft mit bis zu 3,4 Sekunden und zeichnet die echte Bahn.
- Treffer werden zuerst gegen Gelände, dann gegen Figuren geprüft.
- Der Werfer ist in den ersten 0,25 Sekunden ausgenommen; der Bumerang kann den Werfer grundsätzlich nicht treffen.
- Granaten prallen bis zu dreimal ab; die Zündzeit läuft weiter. Sie ist im Spiel auf 1,4, 2,7 oder 4,0 Sekunden einstellbar (API: `grenadeFuse`, 0,8–5,0 s).
- Die Streubombe zerlegt sich nach 1,05 Sekunden in fünf Sprengsätze.
- Projektile werden nach spätestens neun Sekunden entfernt.

## Runden und Züge

1. `beginTurn()` wählt den nächsten lebenden Spieler.
2. Im Teamkampf wechselt `nextTurnIndex()` zwischen den Allianzen; im freien Gefecht wird jeder Spieler der Reihe nach gewählt.
3. Der aktive Spieler erhält 120 Bewegungspixel.
4. Eine Bewegung sperrt die Figurenauswahl für den restlichen Zug.
5. Waffenwahl setzt Winkel und Kraft auf die Standardwerte der Waffe.
6. `fire()` dekrementiert Munition, erzeugt Projektil/Hazard und setzt `state = 'resolving'`.
7. Nach Ablauf von Projektilen, Hazards und `resolveTimer` folgt `finishTurn()`.
8. `checkVictory()` beendet das Spiel, wenn nur noch eine Allianz bzw. ein Spieler lebt.

Im Teamkampf gewinnt die Allianz, von der noch mindestens ein Kämpfer lebt. Im freien Gefecht gewinnt der letzte lebende Spieler.

## Waffenwerte

| ID | Schaden | Radius | Speed | Gravity | Wind | Munition Standard | Besonderheit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `bazooka` | 34 | 58 | 760 | 420 | 1,00 | ∞ | Projektil |
| `grenade` | 30 | 64 | 610 | 520 | 1,25 | 3 | wählbare Zündzeit (Standard 2,7 s), 3 Abpraller |
| `cluster` | 18 | 44 | 690 | 460 | 1,15 | 2 | teilt sich nach 1,05 s in 5 Sprengsätze |
| `rocket` | 52 | 82 | 950 | 300 | 0,35 | 2 | schnell und windstabil |
| `dynamite` | 62 | 96 | – | – | – | 2 | wird geworfen, 2,2 s Lunte |
| `airstrike` | 26 | 52 | – | 300 | 0,15 | 1 | 5 Bomben, Ziel über Winkel/Kraft |
| `mine` | 44 | 70 | 450 | 520 | 0,80 | 2 | scharf nach 0,8 s, Auslöseradius 34 |
| `boomerang` | 24 | 42 | 700 | 260 | 1,40 | 1 | Rückkehr nach 1,5 s, bis zu 2 Treffer |

Die Stil-IDs ändern nur Namen und Darstellung. Die Tabelle ist in allen drei Stilen identisch.

Dynamit wird in Blickrichtung platziert. Die Wurfweite beträgt `70 + power * 1,3` Pixel; Winkel und Kraft sind also auch hier echte Bedienelemente. Der Luftangriff nutzt `80 + power * 5,2` Pixel in Blickrichtung. Minen werden als geworfene Projektile am Gelände abgelegt.

## Schaden und Tod

- Explosionen verwenden einen linearen Falloff innerhalb ihres Radius.
- Jede Figur hat 100 HP und einen Trefferradius von 18 Pixeln.
- Explosionen schleudern Figuren weg (`vx`, `vy`, `grounded = false`).
- Ein Sturz aus großer Höhe kann Fallschaden verursachen.
- `Fighter.applyDamage()` setzt HP auf null und markiert die Figur als nicht mehr lebendig.
- `Game.killFighter()` verarbeitet den Tod genau einmal: Kill-Zähler, Todespartikel, Quip und `kill`-Event.
- Tote Figuren werden nach 0,9 Sekunden aus dem Renderer ausgeblendet.

## Drei Stile

Die IDs sind exakt:

```js
['normal', 'maedchen', 'buben']
```

Die Zeichenarbeit liegt in `js/art.js`; `js/styles.js` ist nur noch die Stilfassade für den Renderer und die Startvorschauen. Jede Welt hat ein eigenes lokales Landschaftsbild als WebP, darüber liegt die zerstörbare Pixelmaske mit eigener Oberflächenkante, Gras/Blüten, Steinen und Stil-Details:

- **normal**: Cartoon-Militär, grüne Hügel, Berge, Wege, gezeichnete Geckos mit Helm, klassische Explosionen.
- **maedchen**: Pastellhimmel, Regenbogen, Herzen, Sterne, glitzernde Partikel, große Augen, süße Waffennamen.
- **buben**: schwarzer/rostroter Himmel, Stahl, Asche, Blutpartikel, harte Explosionen, Trümmer, dunkle Figuren.

Figuren werden nach ihrer Rolle aus der Kämpfer-ID unterschieden (SPÄHER, SCHWER, PIONIER, SCHÜTZE). Körper, Porträt und Waffenicon werden gecacht; die Teamfarbe erscheint an Halstuch, Helmband und Armband. Die Spiellogik importiert keine Stilentscheidung. `Game.setStyle()` setzt nur `style`, `config.stil` und die Geländefarbe neu. Dadurch bleiben Schaden, Munition und Physik in allen Stilen gleich.

## Bots

`js/bot.js` ist zustandslos und benutzt `Game.simulateShot()`:

1. Kandidatenpositionen innerhalb der restlichen Bewegungsreichweite werden geprüft (Oberfläche, grobe Wandprüfung).
2. Verfügbare Waffen werden gefiltert.
3. Für Position, Waffe, Ziel, Winkel und Kraft wird die echte Flugbahn simuliert.
4. Bewertet werden Distanz zum Ziel, Figurentreffer, Radius, Flugzeit und Geländetreffer.
5. Die Schwierigkeit bestimmt Kandidatenzahl und Streuung:
   - `easy`: wenige Positionen, 22°-Winkelschritt, größere Fehler.
   - `normal`: mehr Positionen, 14°-Schritt, mittlere Fehler.
   - `hard`: viele Positionen, 9°-Schritt, kleine Fehler.
6. Der Bot bewegt sich direkt auf die gewählte Kandidatenposition und feuert nach einer kurzen sichtbaren Denkpause.

Der Bot verwendet `Math.random()` für die absichtliche Schwierigkeitsstreuung. Die Geländeerzeugung und die Spielmechanik verwenden einen eigenen seeded RNG.

## Rendering und Bedienung

- `Renderer.fit()` berechnet die CSS-Größe aus dem verfügbaren Canvas-Bereich und erhält das Verhältnis 16:9.
- Auf dem PC liegt das Spielfeld über einem flachen Steuerdock; `STEUERUNG ▲/▼` klappt das Dock ein und vergrößert das Feld (bei 1280×800 von 905×508 auf 1161×652).
- Auf dem Smartphone nutzt das Feld die volle Breite, das Dock steht darunter, und die wichtigsten Touch-Ziele sind 46–48 px hoch. Bei eingeklapptem Dock bleibt nur das Feld stehen.
- Im Querformat liegt das Dock rechts, die Kopfzeile bleibt einzeilig; die Feldhöhe bestimmt die Canvas-Größe.
- Bewegung, Zielvorschau, Minen, Hazards, Airstrike-Ziel, Dynamit-Wurfziel, Figuren-HUD, Partikel und Explosionen werden in Weltkoordinaten gezeichnet.
- Explosionen erzeugen Screen-Shake und bei `buben` einen Farbblitz.
- `ui.js` synchronisiert die DOM-Anzeigen aus dem Game-Snapshot.
- Die UI ist die einzige Stelle, die Startfelder und Dialoge liest.
- `syncUI()` wird nach Zustandsänderungen geplant und beim Spielstart zusätzlich direkt ausgeführt, damit das HUD auch bei einem noch nicht aktiven Animationsframe korrekt ist.
- Canvas-Pointer: eigene Figur auswählen/zielen, Boden anklicken für Bewegung.
- Die Bewegungsbuttons reagieren auf `pointerdown`/`pointerup`; ein kurzer Tipp führt einen kleinen Schritt aus, Halten bewegt kontinuierlich.

## Serialisierung und Integration

`Game.snapshot()` liefert einen vollständigen, JSON-serialisierbaren Zustand. Enthalten sind Konfiguration, Runden, Spieler, Figuren, Munition, Geländemaske, Projektile, Minen und Hazards.

Für eine spätere Online-Synchronisation sind vorgesehen:

- Aktionen als Datenobjekte über `aktion()`,
- Zustand über `zustand()`,
- Revision über `revision`,
- externe Spieleridentitäten über `config.players`,
- Stilsteuerung über `einstellungen({ stil })`.

Noch nicht enthalten sind:

- Lobby, Räume, Reconnect,
- Serverautorität,
- Eingabevalidierung gegen mehrere Clients,
- Delta-Snapshots,
- Event-WebSocket/Transport.

Diese Punkte gehören in die spätere Plattformintegration und nicht in das eigenständige Spiel.

## Bekannte technische Grenzen

- Die Geländemaske ist groß; Snapshot-Übertragung pro Frame ist nicht sinnvoll.
- Bei verstecktem Browser-Tab kann `requestAnimationFrame` gedrosselt werden. Das Spiel pausiert dann faktisch, bis der Tab wieder sichtbar ist.
- Die Hintergrundbilder werden über `Image` geladen; solange ein Bild noch nicht bereit ist, zeichnet `js/art.js` eine Canvas-Ersatzlandschaft.
- `Terrain` erzeugt für das Neuzeichnen ein Offscreen-Canvas; die Maskenlogik selbst ist DOM-frei, die Darstellung nicht.
- Es gibt keine automatisierten Browsertests im Repository.
- Die Bots sind simulationsbasiert, aber nicht perfekt: Die absichtliche Streuung kann auch gute Pläne verschlechtern.
- Der Bumerang kann nach einem Treffer durch Rückstoß und Gelände seinen zweiten Treffer verfehlen; die Mechanik erlaubt bis zu zwei Treffer.
- Die Audioausgabe ist nicht implementiert.
