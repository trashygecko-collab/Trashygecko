# Super Mario Land 2 – 6 Golden Coins (Nachbau)

Einzelspieler-Nachbau mit 32 Leveln und sieben geheimen Ausgängen, gebaut nach der
ROM-Rekonstruktion (Phasen 7–11). Läuft komplett lokal, ohne Server, ohne Netz.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `mario-land-2.html` | Seite im Trashy-Gecko-Layout (Kopf, HUD, Spielfläche, Touch-Pad, Trainer, Levelauswahl) |
| `spiel.js` | Schnittstelle 2.0, eigenes Spielfeld-Layout, Trainer, Levelauswahl, Touch- und Tastatureingabe |
| `kern.js` | Spielkern aus Phase 11 (Physik, Blöcke, Gegner, Kamera) – unverändert übernommen |
| `daten.js` | eingebettete Leveldaten (`window.ML2Daten`): 32 Level, 7 Geheimausgänge, Physik, Tile-Mapping |
| `tiles/` | 96 Kacheln (8×8, Game-Boy-Palette) |
| `mario.png` | Spielfigur-Sprites |

`daten.js` liegt bewusst als Skript und nicht als JSON vor: so funktioniert das Spiel
auch per `file://` und im App-Paket ohne `fetch`.

## Schnittstelle 2.0

`window.MarioLand2` mit den Pflichtteilen der Spiele-Schnittstelle:

- `start(daten)`, `stop()`, `pause()`, `resume()`
- `aktion(name, daten)`: `level`, `springen`, `links`, `rechts`, `runter`, `richtung`, `rennen`, `tick`
  (rechnet Bilder nach – für Prüfskripte, wenn der Tab im Hintergrund keine Bilder liefert)
- `zustand()`: `level`, `x`, `y`, `leben`, `muenzen`, `zeit`, `punkte`, `tick`, `pausiert`, `beendet`, `sieg`, `geheim`, `trainer`
- `einstellungen()`: Level 1–32, geheime Ausgänge, Trainerstand
- Events auf `document`: `marioland2:start`, `:level`, `:sieg`, `:tot`, `:pause`, `:weiter`, `:ende`, `:trainer`
- Fehlercodes als `{ok:false, fehler:'…'}` (`level-muss-1-bis-32-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`, `unbekannte-aktion`, …)

Parameter aus dem Connector (`?room=&name=&id=&v=`) werden ignoriert – das Spiel ist
Einzelspieler und braucht weder Raum noch Anmeldung.

## Trainer (nur lokal)

Drei Schalter, gespeichert unter `mario-land-2-trainer`:

- **Trainer an** – Hauptschalter
- **Unendlich Leben** – der Kern zählt keinen Tod ab (`setOptionen({unendlichLeben})`)
- **Geheime Ausgänge** – die sieben geheimen Ausgänge stehen in der Levelauswahl

Ohne Trainer läuft der Kern mit unveränderten Werten. Der Trainer wirkt ausschließlich
im eigenen Browser (localStorage) und berührt keinen anderen Spieler.

Weitere Speicherstände: `mario-land-2-level` (zuletzt gewähltes Level),
`mario-land-2-bestwert` (Bestwert), `mario-land-2-ansicht` (Vollbild).

## Steuerung

- Tastatur: ←/→ laufen, ↑/Leertaste springen, ↓ ducken, P Pause, Esc zurück
- Touch: Pad links (Richtungen), A/B rechts
- Kopfzeile: Trainer, Pause, Vollbild; „Zurück zur Spieleübersicht“ über `zurueck.js`

## Katalog

Eintrag in `spiele/spieldaten.js` (`Super Mario Land 2`, Kategorie `arcade`, Merkmale
`solo highscore`) – Connector und Spielhalle lesen daraus. `spiele/pruefe-spieldaten.py`
prüft die Konsistenz.
