# GECKO WARS – Funktionen und offene Punkte

Stand: eigenständiges Browser-Spiel, Schnittstelle 2.0.0.

## Umgesetzt

### Spiel und Runden

- [x] Rundenbasiertes Artillerie-Spiel
- [x] 2 bis 4 Spieler/Squads
- [x] 1 bis 4 Kämpfer pro Spieler
- [x] Lokaler Mehrspieler an einem Gerät
- [x] Einzelspieler gegen Bots
- [x] Freies Gefecht
- [x] Teamkampf mit wechselnden Allianzen
- [x] Rundenwechsel und Überspringen ausgeschiedener Spieler
- [x] Sieg- und Unentschieden-Logik
- [x] Gameover-Bericht mit Runden, Schüssen, Schaden und Abschüssen
- [x] Neustart mit neuer Karte
- [x] Rückkehr zum Startbildschirm

### Gelände

- [x] Echte Pixelmaske (`Uint8Array`, 1280 × 720)
- [x] Explosionen entfernen Pixel
- [x] Krater bleiben dauerhaft
- [x] Figuren fallen in Krater und passen sich der Oberfläche an
- [x] Rückstoß durch Explosionen
- [x] Fallschaden
- [x] Vier Kartenformen plus Zufallskarte
- [x] Höhlen und Plattformen
- [x] Serialisierung der Maske als Base64

### Ballistik und Steuerung

- [x] Winkel 0–180 Grad
- [x] Kraft 10–100 Prozent
- [x] Sichtbare Winkel- und Kraftanzeige
- [x] Echte Flugbahnvorschau
- [x] Windrichtung und Windstärke
- [x] Wind beeinflusst Flugbahn
- [x] Treffererkennung gegen Gelände und Figuren
- [x] Maussteuerung
- [x] Touchsteuerung
- [x] Tastatursteuerung
- [x] Bewegungsreichweite pro Zug
- [x] Klickbewegung und Tippbewegung
- [x] Große Touch-Schaltflächen
- [x] Hoch- und Querformat
- [x] Kein horizontales Scrollen im geprüften Layout
- [x] Zoom-Gesten über Viewport-Metadaten unterbunden

### Waffen

- [x] Bazooka
- [x] Granate mit einstellbarer Zündzeit und Abprallern
- [x] Streubombe mit fünf Sprengsätzen
- [x] Rakete mit größerem Krater
- [x] Dynamit mit Wurfweite und Zündzeit
- [x] Luftangriff mit fünf Bomben und Zielmarkierung
- [x] Mine mit Annäherungsauslöser
- [x] Bumerang mit Rückflug und bis zu zwei Treffern
- [x] Unterschiedliche Munition pro Waffe und Arsenal
- [x] Munitionsanzeige
- [x] Keine Waffe ist nur ein anderer Skin: Werte und Verhalten unterscheiden sich

### Drei Stile

- [x] Exakte IDs `normal`, `maedchen`, `buben`
- [x] Kein vierter Stil
- [x] Drei lokale WebP-Landschaften, keine CDN-Abhängigkeit
- [x] Unterschiedliche Hintergründe, Figuren, Projektile, Minen, Explosionen und Partikel
- [x] Eigenständige HUD-Farben und Materialien je Stil
- [x] Stilwahl im Startbildschirm
- [x] Stil extern über die API überschreibbar
- [x] Stil nur Darstellung; Mechanik und Schaden identisch

### Grafik

- [x] Zentrale Grafikschicht `js/art.js` mit Caches für Körper, Porträts, Waffen, Feuerbälle und Rauch
- [x] Vier Rollen mit eigener Silhouette und Ausrüstung: SPÄHER, SCHWER, PIONIER, SCHÜTZE
- [x] Sichtbare Teamfarben an Halstuch, Helmband und Armband
- [x] Detaillierte Figuren mit Augen, Schwänzen, Helmen, Rüstungen und Rucksäcken
- [x] Acht gezeichnete Waffen samt Icon in der Waffenleiste
- [x] Explosionen mit Kern, Druckwelle, Rauch, Funken und Trümmern
- [x] Trefferringe und aufsteigende Schadenszahlen
- [x] Drei eigenständige Oberflächen mit Gras/Blüten, Steinen und Stahlresten
- [x] Lokale Bildressourcen mit Canvas-Ersatz, falls ein Bild fehlt
- [x] Keine zusätzliche Render-Schleife und keine Per-Frame-Neuberechnung der Figurenkörper

### Bots

- [x] Leicht, Normal, Schwer
- [x] Kandidatenpositionen innerhalb der Bewegungsreichweite
- [x] Waffenauswahl nach Munition
- [x] Winkel- und Kraftsuche
- [x] Wind, Gelände und Figuren in der Simulation
- [x] Trefferbewertung
- [x] Schwierigkeitsabhängige Streuung
- [x] Luftangriff-Planung
- [x] Bot führt Bewegung und Schuss selbst aus

### Oberfläche und Bedienung

- [x] Startbildschirm mit Titel
- [x] Spielerzahl, Modus, Gefechtsart, Kämpferzahl
- [x] Schwierigkeit
- [x] Kartenwahl und Zufallskarte
- [x] Waffenarsenal
- [x] Drei Stilkarten mit Canvas-Vorschauen
- [x] Startbutton, Hilfe, Pause
- [x] Rundenanzeige, Windanzeige, Stilanzeige
- [x] Kämpferkarten mit Porträt, Rolle und Lebensenergie
- [x] Waffenleiste mit gezeichneten Icons und Munitionsanzeige
- [x] PC-Steuerdock unter dem Spielfeld, ein-/ausklappbar
- [x] Smartphone-Steuerung unter dem sichtbaren Feld, ein-/ausklappbar
- [x] Aktiver Spieler
- [x] Bewegung, Winkel, Kraft, Feuer
- [x] Hilfe-Dialog
- [x] Pause-Dialog
- [x] Gameover-Dialog
- [x] Neustart und Spiel beenden
- [x] Lade-/Fehlerfeedback über Toasts
- [x] Keine toten Buttons im geprüften Spielablauf

### Animationen und Spielgefühl

- [x] Flugbahnlinien
- [x] Partikelspuren
- [x] Explosionen mit mehreren Phasen
- [x] Rauch, Funken, Herzen, Sterne, Blut und Trümmer je nach Stil
- [x] Trefferring und Schadenszahl je Treffer
- [x] Screen-Shake
- [x] Farbblitz bei harten Explosionen
- [x] Zielmarkierungen für Luftangriff und Dynamit
- [x] Trefferzahlen als aufsteigende Texte
- [x] Todespartikel
- [x] Kurze Sieg-/Niederlage-Sprüche
- [x] Rundenwechsel-Toasts

### API und Architektur

- [x] `whenReady()`
- [x] `start(config)`
- [x] `einstellungen()`
- [x] `zustand()`
- [x] `aktion(name, daten)`
- [x] `pause()`
- [x] `resume()`
- [x] `stop()`
- [x] genau ein Namensraum: `window.GeckoWars`
- [x] Externe Spieler-IDs und Namen
- [x] Externe Stilsteuerung
- [x] Serialisierbarer Snapshot
- [x] Aktionen als Name und Datenobjekt
- [x] Revisionszähler
- [x] Ereignisse `geckowars:bereit|ende|pausiert|weiter`
- [x] Keine Connector- oder Serverannahmen
- [x] Klassische Scripts für `file://`

### Dokumentation

- [x] README mit Schnellstart
- [x] Spiel-API
- [x] Technische Dokumentation
- [x] Integrationsanleitung
- [x] Feature- und Open-Functions-Liste

## Geprüft

Die Prüfung erfolgte manuell im lokalen Browser und über direkte Spielzustände. Unter anderem:

- Syntaxprüfung aller JS-Dateien mit `node --check`
- Startbildschirm und Start über die UI
- alle drei Stile und unterschiedliche Waffennamen
- alle acht Waffen mit Munitionsverbrauch und Explosion
- Bazooka-, Granaten-, Streubomben-, Raketen-, Dynamit-, Luftangriffs-, Minen- und Bumerangwirkung
- Kraterbildung und Figurenfall
- Treffer, HP, Kill-Zähler und Gameover
- Bots auf Leicht/Normal/Schwer
- Bot-Luftangriff
- Teamkampf-Reihenfolge und Team-Sieg
- Pause, Hilfe, Resume, Neustart, Stop
- API-Lebenszyklus, eigene Spieler-IDs, Stilwechsel, Pause/Resume
- Mausbewegung, Tastatur, Pointerbewegung und Pointer-Zielen
- mobile Layouts bei 320×568, 390×844, 844×390, 1280×800 und 1440×900
- kein horizontales Scrollen in den geprüften Layouts
- Startbildschirm, alle drei Welten, Rollenporträts, Waffenicons, Explosionen und Trefferringe
- Ein-/Ausklappen der Steuerung auf PC und Smartphone
- 46–48 px hohe Waffen-, Bewegungs- und Feuertasten am Smartphone
- Canvas-Seitenverhältnis nach einem manuellen `fit()`-Aufruf
- Stabile Canvas-Größe ohne Größensprung bei ruhigem Fenster
- Feld 919×517 bei 1280×800, 352×198 bei 390×844, 489×275 bei 844×390

## Offen / bewusst nicht enthalten

### Online und Plattform

- [ ] Online-Mehrspieler
- [ ] Lobby und Räume
- [ ] Reconnect
- [ ] Serverautorität und serverseitige Zugprüfung
- [ ] Delta-Snapshots
- [ ] Transport über einen echten Connector
- [ ] Zuschauer-/Spectator-Modus
- [ ] Matchmaking
- [ ] Ranglisten und persistentes Profil
- [ ] Accountsystem

### Spielinhalt

- [ ] Weitere Karten über die vier Formen hinaus
- [ ] Weitere Waffen oder Waffenspezialeffekte
- [ ] Fahrzeuge, Fallschirme oder Grabenwerkzeuge
- [ ] Kampagnenmodus
- [ ] Tutorial mit geführtem Ablauf
- [ ] Musik und Soundeffekte
- [ ] Sprachausgabe
- [ ] Lokalisierung über Deutsch hinaus
- [ ] Spielstand-Speicherung

### Qualität und Betrieb

- [ ] Automatisierte Unit-/Integrationstests im Repository
- [ ] Automatisierte Browser-E2E-Tests
- [ ] Screenshot-Regressionstests
- [ ] Kontinuierliche Performance-Messung
- [ ] Deterministische Bot-Fehler (Bots nutzen `Math.random()`)
- [ ] Deterministische Partikel-/Projektil-IDs
- [ ] Netzwerk-Determinismus
- [ ] Accessibility-Audit
- [ ] Offline-PWA
- [ ] Verschiedene Browser offiziell getestet (geprüft wurde die lokale Chromium-Vorschau)

## Bekannte Einschränkungen

- Das Spiel ist lokal und nicht serverautoritativ.
- Bei verstecktem Tab kann der Browser `requestAnimationFrame` drosseln; das Spiel läuft dann erst beim Zurückkehren weiter.
- Der Bumerang kann nach dem ersten Treffer durch Rückstoß/Gelände seinen zweiten Treffer verfehlen. Die Mechanik erlaubt zwei Treffer, garantiert sie aber nicht.
- Das Dynamit wird geworfen, nicht frei fallengelassen; die Wurfweite hängt von der Kraft ab.
- Der Snapshot enthält die vollständige Geländemaske und ist daher groß.
- Die Bot-Streuung nutzt `Math.random()`; vollständige Replay-Determinismus ist damit nicht gegeben.
- Es gibt keine Audioausgabe.
- Es gibt keine automatische Testsuite.

## Homepage-Einbindung (01.12.2026)

- [x] Direkter Einstieg `spiele/gecko-wars/index.html`
- [x] Katalogkarte und Highlight in `spiele/spiele.html`
- [x] Vorschaugrafik in `spiele/bilder/highlights/gecko-wars.jpg`
- [x] Eintrag in `spiele/spieldaten.js` (Arcade, lokal/Bots)
- [x] Gemeinsame Stilwahl über `spiele/stil.js`
- [x] Rückweg über `spiele/zurueck.js`
- [x] Keine Connector-, Raum- oder Serverabhängigkeit
- [x] Feld stabil bei ruhigem Fenster; 16:9 bei Größenänderung
