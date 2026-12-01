# GECKO WARS

**GECKO WARS** ist ein eigenständiges, rundenbasiertes 2D-Artillerie-Spiel für den Browser. Es ist an das Spielprinzip von Worms angelehnt, verwendet aber eigene Figuren, Waffen, Karten und drei vollständig unterschiedliche visuelle Welten.

Das Spiel läuft vollständig lokal. Es benötigt keinen Server, keinen Login, keine externen CDNs und keine kostenpflichtigen Bibliotheken. Drei vorgerenderte Landschaftsbilder (1280×720, zusammen rund 270 kB) liegen als lokale WebP-Dateien unter `assets/backgrounds`; Figuren, Waffen, Effekte und das HUD werden mit Canvas und CSS gezeichnet. Fehlt ein Bild, zeichnet das Spiel eine Canvas-Ersatzlandschaft.

## Schnellstart

### Variante 1: Datei direkt öffnen

`index.html` im Browser öffnen. Die Skripte sind klassische `defer`-Skripte und keine ES-Module, damit das Spiel auch über `file://` startet.

### Variante 2: lokaler Static-Server

```bash
cd gecko-wars
python -m http.server 8765 --bind 127.0.0.1
```

Danach `http://127.0.0.1:8765/` öffnen. Ein Server ist nur zum Testen bzw. für eine spätere Einbettung nötig; das Spiel selbst braucht keinen Backend-Dienst.

## Spielen

### Ablauf

1. Spielerzahl, Modus, Gefechtsart, Kämpferzahl, Schwierigkeit, Karte, Arsenal und Designstil wählen.
2. **SPIEL STARTEN** drücken.
3. Eine eigene Figur auswählen.
4. Figur innerhalb der Bewegungsreichweite bewegen.
5. Waffe wählen, Winkel und Kraft einstellen.
6. Feuern. Das Geschoss fliegt mit Schwerkraft und Wind.
7. Explosionen verändern die Pixelmaske des Geländes; Figuren können fallen oder weggeschleudert werden.
8. Der nächste lebende Spieler ist an der Reihe.

### Modi

- **Lokaler Mehrspieler:** 2 bis 4 Spieler an einem Gerät.
- **Einzelspieler gegen Bots:** Spieler 1 ist menschlich, alle anderen sind Bots.
- **Freies Gefecht:** Jeder Spieler ist gegen jeden.
- **Teamkampf:** Die Spieler werden abwechselnd den Allianzen 0 und 1 zugeordnet. Es wechseln sich die Allianzen ab.

### Designstile

Die drei Stil-IDs sind verbindlich und exakt:

| ID | Anzeige | Welt |
| --- | --- | --- |
| `normal` | NORMAL | Gecko Warfare: Cartoon-Militär, grüne Hügel, blaue Skyline |
| `maedchen` | MÄDCHEN | Sugar Chaos: Pastell, Regenbogen, Herzen, große Augen |
| `buben` | BUBEN | Bloody Warfare: Schwarz, Stahl, Dunkelrot, Asche und Blutspuren |

Die Stile ändern ausschließlich Darstellung und Waffennamen. Schaden, Radius, Munition, Flugverhalten und Trefferlogik sind in allen drei Stilen identisch.

### Grafiksystem

- **Lokale Welten:** `assets/backgrounds/{normal,maedchen,buben}.webp` liefern Berge, Hügel, Wege und Himmel; das Terrain darüber bleibt eine zerstörbare Pixelmaske.
- **Zentrale Zeichenschicht:** `js/art.js` enthält die zwischengespeicherten Figurenkörper, Porträts, Waffen, Projektile, Minen, Explosionen, Rauch und Trefferringe. `js/styles.js` ist nur noch die Stilfassade.
- **Vier Rollen:** SPÄHER, SCHWER, PIONIER und SCHÜTZE unterscheiden sich in Silhouette, Kopfbedeckung, Ausrüstung und Rollenabzeichen. Die Teamfarbe sitzt sichtbar an Halstuch, Helmband und Armband.
- **Effekte:** Explosionen haben einen hellen Kern, Druckwelle, Rauch, Funken und Trümmer; Treffer zeigen zusätzlich einen kurzen Ring und aufsteigende Schadenszahlen. MAEDCHEN nutzt Herzen, Sterne und Glitzer, BUBEN Rauch, Blut und Metall.
- **HUD:** Die Kämpferkarten zeigen gezeichnete Porträts, Rolle und HP; die Waffenleiste zeigt gezeichnete Waffenicons. Auf dem PC liegt die Steuerung als flaches Dock unter dem großen Spielfeld, auf dem Smartphone unter dem sichtbaren Feld.
- **Performance:** Hintergründe werden einmal geladen, Figurenkörper, Porträts, Waffenicons, Feuerbälle und Rauch liegen in Caches. Es gibt keine zusätzliche Render-Schleife.

### Steuerung

**Maus**

- Eigene Figur anklicken: auswählen.
- Von der aktiven Figur wegziehen: Winkel und Kraft setzen.
- Auf den Boden klicken: Bewegungsziel setzen.
- Slider und Tasten im Bedienfeld unter dem Spielfeld: präzise einstellen.

**Tastatur**

- `←` / `→`: Winkel.
- `↑` / `↓`: Kraft (mit `Shift` in 5er-Schritten).
- `A` / `D`: Figur bewegen, solange die Taste gehalten wird.
- `Leertaste` oder `Enter`: feuern.
- `1` bis `8`: Waffe wählen.
- `Esc`: Pause, Hilfe schließen oder pausiertes Spiel fortsetzen.

**Touch**

- Große Feuer-, Bewegungs- und Waffentasten.
- Native Range-Regler für Winkel und Kraft.
- Ziehen von der aktiven Figur setzt die Richtung; Tippen auf den Boden setzt ein Bewegungsziel.
- Das Layout ist für Hoch- und Querformat ausgelegt; horizontales Scrollen wird verhindert.

### Karten

- Grüne Hügel
- Roter Canyon
- Inselbogen
- Alte Festung
- Zufallskarte

Die Karten unterscheiden sich in Oberflächenform, Höhlen, Plattformen und Startpositionen. Explosionen graben dauerhaft Krater in die Pixelmaske.

### Waffen

| Waffe | Besonderheit |
| --- | --- |
| Bazooka | Klassisches Projektil, unbegrenzte Munition |
| Granate | Prallt ab und explodiert nach wählbarer Zündzeit (1,4 / 2,7 / 4,0 s) |
| Streubombe | Zerlegt sich in fünf kleinere Sprengsätze |
| Rakete | Schnell, windstabil, großer Krater |
| Dynamit | Wird in Richtung und Wurfweite platziert, zeitverzögerte Explosion |
| Luftangriff | Fünf Bomben auf ein Ziel; Winkel = Richtung, Kraft = Entfernung |
| Mine | Wird geworfen, schärft sich und reagiert auf feindliche Nähe |
| Bumerang | Kehrt zurück und kann auf dem Weg erneut treffen |

Die vollständigen Werte stehen in `js/config.js` und in `docs/TECHNIK.md`.

### Bots

Bots schießen nicht zufällig. Sie:

- prüfen begehbare Positionen innerhalb der Bewegungsreichweite,
- simulieren Winkel, Kräfte und Waffen mit derselben Ballistik wie die Vorschau,
- berücksichtigen Wind, Gelände, Figurenradius und mögliche Treffer,
- verwenden je nach Schwierigkeit unterschiedlich viele Kandidaten und Streuung.

Schwierigkeiten: **Leicht**, **Normal**, **Schwer**.

## Projektstruktur

```text
gecko-wars/
├── index.html              Startbildschirm, HUD, Dialoge, Script-Reihenfolge
├── assets/backgrounds/     Drei lokale WebP-Landschaften
├── css/
│   ├── style.css           Drei CSS-Farbwelten, Grundlayout, Responsive-Regeln
│   └── graphics.css        Grafik-HUD, Porträts, Waffenicons, Steuerdock
├── js/
│   ├── config.js           Stile, Waffen, Karten, Arsenale, Normalisierung
│   ├── terrain.js          Pixelmasken-Gelände, Krater, Karten, Neuzeichnen
│   ├── entities.js         Fighter, Projectile, Mine, Hazard, Particle, Explosion
│   ├── art.js              Zentrales Grafiksystem: Figuren, Waffen, Effekte
│   ├── styles.js           Stilfassaden und Startvorschauen
│   ├── renderer.js         Spielfeld, HUD, Zielvorschau, Shake/Flash
│   ├── bot.js              simulierte Bot-Zielsuche
│   ├── game.js             Spielzustand, Runden, Waffen, Schaden, Sieg
│   ├── ui.js               DOM-Oberfläche und Eingaben
│   ├── api.js              Öffentliche Integrations-API
│   └── main.js             DOM-Bootstrap und Ready-Signal
└── docs/
    ├── API.md              Spiel-API
    ├── TECHNIK.md          Technische Dokumentation
    ├── INTEGRATION.md      Einbindung in die TrashyGecko-Homepage
    └── FEATURES.md         Implementiert / offen
```

## Öffentliche API

Die API liegt ausschließlich unter `window.GeckoWars`:

```js
await GeckoWars.whenReady();
const start = GeckoWars.start({ playerCount: 2, fightersPerPlayer: 2, stil: 'normal' });
const state = GeckoWars.zustand();
GeckoWars.aktion('waffe', { weaponId: 'bazooka' });
GeckoWars.aktion('zielen', { angle: 55, power: 80 });
GeckoWars.aktion('feuer');
GeckoWars.pause();
GeckoWars.resume();
GeckoWars.stop();
```

Ausführliche Beschreibung: [docs/API.md](docs/API.md).

## Dokumentation

- [Spiel-API](docs/API.md)
- [Technische Dokumentation](docs/TECHNIK.md)
- [Einbindung in die TrashyGecko-Homepage](docs/INTEGRATION.md)
- [Implementierte Funktionen und offene Punkte](docs/FEATURES.md)

## Geprüfter Stand

Während der Entwicklung wurden unter anderem folgende Dinge im Browser bzw. mit direktem Spielzustand geprüft:

- Startbildschirm und Spielstart über die UI,
- alle drei Stile inklusive unterschiedlicher Canvas-Welten und Waffennamen,
- alle acht Waffen mit Munitionsverbrauch, Projektilen, Explosionen und Geländeveränderung,
- Treffer, HP-Verlust, Kill-Zählung, Rundenwechsel, Teamwechsel und Siegbedingung,
- Bots in Leicht/Normal/Schwer inklusive Luftangriff,
- Bewegung, Klickbewegung, Stützpunkte und Nachrutschen in Krater,
- Pause, Hilfe, Resume, Neustart und Rückkehr zum Startbildschirm,
- API-Lebenszyklus 2.0, benutzerdefinierte Spieler-IDs, Stilumschaltung, Pause/Resume,
- Ereignisse `geckowars:bereit|ende|pausiert|weiter`; `:ende` genau einmal pro Partie,
- responsive Layouts bei 320×568, 390×844, 844×390, 1280×800 und 1440×900 ohne horizontales Scrollen,
- PC-Spielfeld 919×517 bei 1280×800; Handy 352×198 bei 390×844; Querformat 489×275 bei 844×390,
- Smartphone-Bedienung mit 46–48 px hohen Waffen-, Bewegungs- und Feuertasten,
- Startbildschirm, Handyfeld, alle drei Welten, Rollenporträts, Waffenicons, Explosionen und Trefferringe,
- Syntaxprüfung aller JavaScript-Dateien mit `node --check`.

Es gibt noch **keine** automatisierte Testsuite im Repository und **keinen** Online-Mehrspieler. Die offenen Punkte stehen in [docs/FEATURES.md](docs/FEATURES.md).
