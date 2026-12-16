# Gecko Runner

Endless-Runner für die TrashyGecko-Spielhalle: Ein eigener Gecko läuft
automatisch nach rechts, die Welt scrollt vorbei. Springen, rutschen und
Münzen sammeln – im Einzelspieler gegen den eigenen Rekord, im Online-Rennen
gegen einen Freund auf derselben Strecke.

- Einzelspieler läuft vollständig offline (`file://` und Spielhalle, ohne
  Connector, ohne CDN).
- Online-Rennen für genau zwei Geräte über den Connector (Schnittstelle 2.0).
- Drei Stile über `TGStil`/`stil`: `normal`, `maedchen`, `buben` – gleiche
  Mechanik, eigenes Aussehen. Kein eigener Stil-Schalter im Spiel.
- Canvas 2D ohne Framework; Grafik und Ton sind selbst gezeichnet bzw.
  synthetisiert (WebAudio), keine fremden Assets.

## Starten

`gecko-runner.html` direkt im Browser öffnen (Einzelspieler) oder über die
Spielhalle `spiele/spiele.html` bzw. den Connector starten.

| Eingabe | Wirkung |
| --- | --- |
| Leertaste / Pfeil hoch / W | Springen |
| Pfeil runter / S | Ducken / Rutschen (halten) |
| P / Escape | Pause / weiter (nur Einzelspieler) |
| Touch | Große Tasten **SPRUNG** (links) und **RUTSCHEN** (rechts); Springen und Ducken blockieren sich nicht |
| Kopfzeile | Vollbild, Pause, Aufgeben (nur Online) |

Springen geht auch, während Ducken/Rutschen gehalten wird. Tastatur und Touch
sind getrennt erfasst, damit beide gleichzeitig funktionieren.

## Mechanik und Strecke

- Tempo: `330 + min(470, 0,34 · Meter)` px/s (Start 330, Höchstwert 800).
- Sprung: Startgeschwindigkeit 830 px/s, Schwerkraft 2300 px/s², Sprunghöhe
  etwa 150 px. Stehen: 90 px, Rutschen: 44 px; Duckdurchgänge sind 50 px hoch.
- Hindernisse: `stein`, `stamm`, `niedrig` (Bodenhindernisse zum Springen),
  `grube` (Abgrund, nur springend überqueren), `duck` (Überhänger, rutschen),
  `walze` (rollt mit ±26 px seitlich, springen) und `pendel` (schwingt mit
  ±44 px seitlich, rutschen). Ab 150 m langsam Kombinationen aus zwei bzw.
  drei Hindernissen; die ersten fünf Muster sind fest `stein`, `stamm`,
  `niedrig`, `grube`, `duck`, damit der Einstieg fair ist.
- Münzen: Reihen und Sprungbögen in verschiedenen Höhen (22–128 px),
  Sprungserien und tiefe Münzreihen unter Duckhindernissen.
- Besondere Sammelobjekte: `goldgecko` (+5 Münzen), `schild` (fängt den
  nächsten Treffer ab, zerstört das Hindernis, 1 s unverwundbar) und `magnet`
  (zieht 8 s lang Münzen und Goldgeckos an). Power-ups erscheinen ab dem
  8. Muster im Wechsel Schild/Magnet, Goldgeckos ab dem 4. Muster.
- Vier Gebiete: Wald (0–280 m), Wüste (280–620 m), Dschungel (620–980 m),
  Eis (ab 980 m, danach alle 380 m wiederholend), jeweils mit eigenem
  Parallax-Hintergrund und Boden.
- Figur: Lauf-, Sprung-, Rutsch-, Treffer- und Sturz-/Spielende-Animation,
  Schildkugel, Magnetspuren, Partikel (Staub, Münzfunken, Treffer, Konfetti).
- Ton: synthetische Musik und Effekte für Sprung, Landung, Rutschen, Münzen,
  Goldgecko, Schild, Magnet, Treffer, Spielende und Sieg; Ton und Musik sind
  getrennt abschaltbar.

## Rekord und Einstellungen

Gespeichert wird unter `localStorage`:

- `gecko-runner-rekord-v1`: `{ distanz, muenzen, punkte, trace }` – der Trace
  ist die Aufzeichnung des besten Laufs (Zeit, Distanz, Höhe, Ducken) für den
  Rekord-Geist.
- `gecko-runner-optionen-v1`: `{ rekordGeist, ton, musik }`.

Der Rekord-Geist läuft als halbtransparente Figur entlang des gespeicherten
Rekords und lässt sich auf dem Startbildschirm ein-/ausschalten.

## Schnittstelle 2.0

Das Spiel stellt ausschließlich `window.GeckoRunner` bereit (eingefroren):

```js
GeckoRunner.whenReady()        // Promise<{ok, version}>
GeckoRunner.start({ stil?, online? })
GeckoRunner.einstellungen()    // Stile, aktueller Stil, Optionen, Rekord
GeckoRunner.zustand()          // phase, distanz, muenzen, hindernisse, online, ...
GeckoRunner.startbildschirm()
GeckoRunner.stop()
GeckoRunner.pause()
GeckoRunner.resume()
GeckoRunner.aktion(name, daten)
```

`start({ stil })` allein setzt nur das Aussehen (`gestartet: false`).
`start({})` startet einen Einzelspieler-Lauf. `start({ online: {...} })` wird
von der Connector-Brücke mit `status: "invited" | "spiel" | "ergebnis"`,
`rolle: "host" | "guest"`, `seed`, `startAt`, `eigeneId`, `eigeneName`,
`partnerId`, `partnerName`, `jetzt` und optional
`resume: { distanz, muenzen, lebt, fertig, zeit }` aufgerufen. `zustand()`
enthält kein `stil`-Feld (Spec 3.4).

Aktionen: `start`, `nochmal`, `sprung`, `ducken` (`{ an }`), `pause`,
`weiter`, `onlineStand`, `onlineWeg`, `onlineAufgeben`, `onlineStarten`,
`onlineNochmal`, `onlineVerlassen` sowie für Prüfskripte `vorspulen`
(`{ sekunden }`, höchstens 600 s, rechnet in 1/120-s-Schritten) und `strecke`
(`{ seed, bisMeter }`, liefert die deterministische Planung mit Hindernissen,
Münzen und Extras). Ereignisse: `geckorunner:bereit`, `geckorunner:ende`,
`geckorunner:pausiert`, `geckorunner:weiter`; für die Brücke zusätzlich
`geckorunner:onlineSync`, `onlineTot`, `onlineAufgeben`, `onlineStarten`,
`onlineNochmal`, `onlineVerlassen`.

Die Strecke wird rein aus Seed und Musternummer erzeugt (`erzeugeMuster`).
Beide Geräte im Online-Rennen erhalten denselben Seed und rechnen Physik,
Kollisionen, Münzen und Tempo lokal; der Server führt nur Tisch, Startzeit,
Fortschritt und Ergebnis.

## Online-Rennen

Die Brücke `spiele/gecko-runner-bruecke.js` wird im Connector geladen. Sie
erkennt den Rahmen an `/spiele/arcade/gecko-runner/gecko-runner.html` mit
`modus=online`, legt beim ersten Öffnen einen Tisch an (`create`) oder tritt
bei (`join`) und schiebt den Serverstand über `onlineStand` ins Spiel. Der
Fortschritt wird etwa alle 100 ms per `sync` geschickt (nur der neueste Stand,
höchstens eine Anfrage gleichzeitig, Frist 2,5 s). Ein GET-Takt holt den Stand
in Lobby, nach dem eigenen Tod und im Ergebnis; die Brücke versucht den
Start nicht bei jeder Antwort neu (sonst würde das Ergebnis zurückgesetzt).

Server (identisch in `spiele/connector/` und `spiele/connector-online/`, Datei
`geckorunner.go`):

- `GET /api/geckorunner?room=…&id=…` liefert `{ game, du, jetzt }`.
- `POST` mit `?action=create|join|start|sync|aufgeben|reset|leave`.
- Status: `invited` → `spiel` → `ergebnis`. Der Host startet (`start`), der
  Server setzt `startAt = jetzt + 1800 ms` und einen neuen Seed; Revanche aus
  dem Ergebnis setzt beides zurück.
- `sync` nimmt `{ distanz, muenzen, punkte, lebt, zeit, hoehe, ducken }` an.
  Ein Tod (`lebt: false`) wird mit Zeitpunkt festgehalten; späte Pakete
  überschreiben ihn nicht und ein toter Spieler wird nicht wiederbelebt.
- Ergebnis: Scheitern beide innerhalb von 450 ms, entscheidet die Distanz
  (Toleranz 0,049 m), danach die Münzen, sonst Gleichstand. Scheitert nur
  einer, gewinnt der Überlebende nach 850 ms Karenz
  (`grund: "ueberlebt"`). `aufgeben` bringt dem Gegner sofort den Sieg
  (`grund: "aufgabe"`).
- `leave` entfernt den Tisch; die Brücke zeigt dann `onlineWeg` und meldet
  dem Connector `verlassen`. Nach erneutem Laden des Rahmens setzt `resume`
  den Lauf mit Distanz, Münzen und Unverwundbarkeitsschutz fort.

## Prüfen

```bash
node --check spiele/arcade/gecko-runner/js/grafik.js
node --check spiele/arcade/gecko-runner/js/spiel.js
node --check spiele/gecko-runner-bruecke.js

cd spiele/connector && go test ./...
cd spiele/connector-online && go test ./...
```

Am 16.12.2026 geprüft (Chromium headless, lokaler Connector auf 127.0.0.1):

- Einzelspieler/API: 64 Prüfungen grün – Start, Pause, Tastatur, Touch
  (390 × 844 und 320 × 568), Sprung trotz gehaltenem Ducken, Rekord und
  Rekord-Geist, Optionen, drei Stile, `strecke` deterministisch, alle 7
  Hindernistypen, Extras, vier Biome, Tod/Ergebnis, `file://` ohne
  `/api/`-Aufrufe, keine Konsolenfehler.
- Autopilot: 1015 m ohne Treffer durch Wald, Wüste, Dschungel und Eis;
  Tempo 675,1 px/s bei 1015,3 m; 95 Münzen, 1 Goldgecko, 1 Schild.
- Kollisionen: alle 7 Hindernistypen führen bei absichtlicher Berührung zum
  Tod (Stein, Stamm, niedrig, Grube, Duck, Walze, Pendel).
- Online mit zwei echten Connector-Clients: Lobby, Start durch Host mit
  gleichem Seed und identischer `strecke`, Sync in beide Richtungen,
  Aufgeben mit Sieg/Niederlage, Revanche mit neuem Seed, Rahmen-Reload mit
  `resume`, `onlineWeg` nach Verlassen; keine unerwarteten Fehler.
- Go: `go vet ./...` und `go test ./...` in beiden Bäumen grün.

Hinweis: Beim ersten Öffnen eines Rahmens ohne Tisch antwortet der Server
erwartungsgemäß mit 404; die Brücke legt den Tisch dann einmal an. Diese
beiden 404-Meldungen im Netzwerkprotokoll der Browserkonsole sind normal.
