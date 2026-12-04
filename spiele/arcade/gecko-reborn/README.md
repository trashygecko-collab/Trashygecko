# Gecko Reborn

Kleines Pixel-Roguelite für die TrashyGecko-Spielhalle: ein Lauf führt vom Lager
durch den Flüsterwald in die Wurzelarena. Tod und Sieg bringen Glut und Gold;
im Lager verbessert man sich dauerhaft und startet sofort den nächsten Versuch.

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
| Touch | Spielfeld tippen oder ziehen, Gegner antippen, Schock und Ausweichen; umschaltbar auf Tastensteuerung |

## Fortschritt

Gespeichert wird unter `localStorage["gecko-reborn-spielstand"]`:

```json
{
  "v": 1,
  "glut": 0,
  "gold": 0,
  "siege": 0,
  "laeufe": 0,
  "besteKills": 0,
  "skills": { "leben": 0, "angriff": 0, "verteidigung": 0, "bewegung": 0, "beute": 0 },
  "stufe": "normal",
  "stil": "normal",
  "begleiter": ""
}
```

Glut ist die dauerhafte Erfahrung und zugleich die Währung des Skilltrees.
Gold wird im Lauf für Truhen, Heilung und Ausrüstung ausgegeben. Beim Tod
bleiben beide Werte erhalten; der Lauf beginnt im Lager. Der Stil wird zusätzlich
über `tg-stil` mit der Spielhalle geteilt, sofern `TGStil` vorhanden ist.

Skilltree (jeweils vier Stufen):

- ❤️ Leben: +18 max. Leben pro Stufe
- ⚔️ Angriff: +12 % Schaden pro Stufe
- 🛡️ Verteidigung: −7 % erlittener Schaden pro Stufe
- 👟 Bewegung: +7 % Tempo pro Stufe
- 🍀 Beute: +12 % Beuteglück pro Stufe

Begleiter werden über die Gecko-Stufe freigeschaltet: Buffer ab Stufe 3,
Heiler ab Stufe 4, Beschützer ab Stufe 5. Sie helfen automatisch und haben
keine eigene Steuerung.

## Grafik austauschen

Alle Darstellung liegt in `js/grafik.js`; die Mechanik in `js/spiel.js` fragt
nur Namen wie `gecko`, `schleim` oder `baum` ab.

- `PALETTEN[stil]`: Farben je Figur und Welt (drei Stile).
- `FIGUREN`: Zeichenraster, ein Zeichen = ein Pixel.
- `zeichneFigur()`, `zeichneWaffe()`, `zeichneHintergrund()`: Zeichenwege.
  Für echte Bilddateien genügt hier der Wechsel auf `drawImage`; die Aufrufer
  im Spiel bleiben unverändert.
- `platzhalter: true` im Export kennzeichnet den aktuellen Platzhalterstand.
- `hintergrundLeeren()` verwirft die gecachten Hintergründe nach einem Austausch.

Figuren, Gegner, Hintergründe, Gegenstände, Waffen und Effekte sind getrennt
benannt und können einzeln ersetzt werden.

## Schnittstelle 2.0

Das Spiel stellt ausschließlich `window.GeckoReborn` bereit (eingefroren):

```js
GeckoReborn.whenReady()        // Promise<{ok, version}>
GeckoReborn.start({ stufe, stil, begleiter, online? })
GeckoReborn.einstellungen()    // Stufen, Stile, Begleiter, Level, Modus
GeckoReborn.zustand()          // laeuft, phase, hp, partner, kills, boss, ...
GeckoReborn.startbildschirm()
GeckoReborn.stop()
GeckoReborn.pause()
GeckoReborn.resume()
GeckoReborn.aktion(name, daten)
```

Erlaubte Aktionen: `angriff`, `spezial`, `ausweichen`, `richtung`, `pause`,
`weiter`, `lager`, `begleiter`, `onlineEingabe`, `onlineStand`,
`onlinePartnerWeg`. Ereignisse: `geckoreborn:bereit`, `geckoreborn:ende`,
`geckoreborn:onlineStarten`, `geckoreborn:onlineEingabe`,
`geckoreborn:pausiert`, `geckoreborn:weiter`.

Die Mechanik liegt vollständig im Spiel. Der Connector liefert nur Raum,
Identität und Transport.

## Online-Koop

Die Brücke `spiele/gecko-reborn-bruecke.js` wird im Connector-Rahmen geladen.
Das Spiel erkennt `?modus=online`; der Host startet über den Connector.

- Der Host simuliert die Welt autoritativ und schickt etwa alle 70 ms einen
  Snapshot. Der Gast schickt nur Richtung, Blickwinkel und Aktionen.
- Jeder bringt eigene Skills und einen eigenen freigeschalteten Begleiter mit;
  der Host simuliert den Gast mit dessen Werten.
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
