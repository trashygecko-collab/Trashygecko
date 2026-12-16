# Gecko Runner

Endless-Runner für die TrashyGecko-Spielhalle: Ein eigener Gecko läuft
automatisch nach rechts, die Welt scrollt vorbei. Springen, rutschen und
Münzen sammeln – im Einzelspieler gegen den eigenen Rekord, im Online-Rennen
gegen einen Freund auf derselben Strecke.

- Einzelspieler läuft vollständig offline (`file://` und Spielhalle, ohne
  Connector, ohne CDN).
- Online-Rennen für genau zwei Geräte über den Connector (Schnittstelle 2.0).
- Drei eigenständige Figuren über `TGStil`/`stil`: `normal` (bisheriger Gecko),
  `maedchen` (niedliche Gecko-Figur mit großen Augen, Schleifchen, Rüschen und
  Herzschwanz) und `buben` (cooler, sportlicher Gecko mit Kappe, Sneakern,
  Zackenkamm und Blitzschwanz). Auswahl mit animierter Vorschau im
  Startbildschirm und in der Online-Lobby; die Wahl wird über `TGStil`
  gespeichert (`tg-stil`).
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
- Vier Gebiete im Wechsel: Wald, Wüste, Dschungel, Eis. Jedes Gebiet bleibt
  1200 m lang, danach folgt ein 240 m langer, fließender Übergang ins nächste
  Gebiet (Wald → Wüste → Dschungel → Eis → Wald …; ein voller Zyklus dauert
  5760 m). Himmel, Sonne, Ferne, Mitte, Nähe, Wetter, Boden und Hindernisse
  blenden über die Laufstrecke weich über; alte Elemente bleiben sichtbar,
  neue kommen hinzu, dazwischen liegen glaubwürdige Zwischenstufen (lichter
  werdender Wald, grünende Wüste, kühler Dschungel mit ersten Schneeflächen,
  tauendes Eis mit Felsen und ersten Bäumen). Die Übergänge hängen nur von der
  Laufstrecke ab und sind in beiden Online-Clients identisch.
- Figuren: drei eigene Charaktere mit unterschiedlichen Gesichtern,
  Silhouetten, Accessoires und Lauf-/Sprung-/Rutsch-/Trefferanimationen;
  `normal` bleibt die bisherige Gecko-Zeichnung. Im Online-Rennen erscheint
  der Gegner weiter als transparenter Geist, aber in seiner gewählten Figur.
  Schildkugel, Magnetspuren und Partikel (Staub, Münzfunken, Treffer, Konfetti)
  bleiben für alle Figuren gleich.
- Ton: synthetische Musik und Effekte für Sprung, Landung, Rutschen, Münzen,
  Goldgecko, Schild, Magnet, Treffer, Spielende und Sieg; Ton und Musik sind
  getrennt abschaltbar.

## Rekord und Einstellungen

Gespeichert wird unter `localStorage`:

- `gecko-runner-rekord-v1`: `{ distanz, muenzen, punkte, trace }` – der Trace
  ist die Aufzeichnung des besten Laufs (Zeit, Distanz, Höhe, Ducken) für den
  Rekord-Geist.
- `gecko-runner-optionen-v1`: `{ rekordGeist, ton, musik }`.
- `tg-stil`: zentrale Stilwahl über `TGStil` (`klassisch` → `normal`,
  `maedchen`, `buben`); die Figurenauswahl im Spiel schreibt dorthin und bleibt
  so auch nach einem Neuladen erhalten.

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
`partnerId`, `partnerName`, `partnerStil`, `jetzt` und optional
`resume: { distanz, muenzen, lebt, fertig, zeit }` aufgerufen. `zustand()`
enthält kein `stil`-Feld (Spec 3.4); die eigene Figur steht in
`einstellungen().stil`, die Figur des Gegners in `zustand().online.partner.stil`.

Aktionen: `start`, `nochmal`, `sprung`, `ducken` (`{ an }`), `pause`,
`weiter`, `onlineStand`, `onlineWeg`, `onlineAufgeben`, `onlineStarten`,
`onlineNochmal`, `onlineVerlassen` sowie für Prüfskripte `vorspulen`
(`{ sekunden }`, höchstens 600 s, rechnet in 1/120-s-Schritten) und `strecke`
(`{ seed, bisMeter }`, liefert die deterministische Planung mit Hindernissen,
Münzen und Extras). Ereignisse: `geckorunner:bereit`, `geckorunner:ende`,
`geckorunner:pausiert`, `geckorunner:weiter`; für die Brücke zusätzlich
`geckorunner:onlineSync`, `onlineTot`, `onlineStil`, `onlineAufgeben`,
`onlineStarten`, `onlineNochmal`, `onlineVerlassen`.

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
in Lobby, nach dem eigenen Tod und im Ergebnis; bei einem 409 auf `sync` holt
die Brücke das Ergebnis sofort per GET, statt bis zum nächsten Takt zu warten.
Die Brücke versucht den Start nicht bei jeder Antwort neu (sonst würde das
Ergebnis zurückgesetzt). Trifft das Ergebnis ein, während der eigene
Todessturz noch läuft, wird es bis zum Ende der 0,95-s-Animation gehalten und
dann angezeigt.

Server (identisch in `spiele/connector/` und `spiele/connector-online/`, Datei
`geckorunner.go`):

- `GET /api/geckorunner?room=…&id=…` liefert `{ game, du, jetzt }`.
- `POST` mit `?action=create|join|start|sync|stil|aufgeben|reset|leave`.
- Status: `invited` → `spiel` → `ergebnis`. Der Host startet (`start`), der
  Server setzt `startAt = jetzt + 1800 ms` und einen neuen Seed; Revanche aus
  dem Ergebnis setzt beides zurück.
- `sync` nimmt `{ distanz, muenzen, punkte, lebt, zeit, hoehe, ducken, stil }`
  an. Ein Tod (`lebt: false`) wird mit Zeitpunkt festgehalten; späte Pakete
  überschreiben ihn nicht und ein toter Spieler wird nicht wiederbelebt.
- `stil` setzt die Figur eines Spielers (`normal`, `maedchen`, `buben`) schon
  in der Lobby oder während des Rennens; `spieler[].stil` steht in jeder
  Ansicht. `start` und `reset` behalten die gewählten Figuren.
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

- Landschaft (`landschaft-e2e.cjs`): **132 Prüfungen grün**, 0 unerwartete
  Konsolenfehler. Autopilot durch 5850 m: Wald (0–1200 m), Übergang
  Wald→Wüste (1200–1440 m), Wüste (1440–2640 m), Übergang Wüste→Dschungel
  (2640–2880 m), Dschungel (2880–4080 m), Übergang Dschungel→Eis
  (4080–4320 m), Eis (4320–5520 m), Übergang Eis→Wald (5520–5760 m), danach
  wieder Wald. Jedes Gebiet 1200 m lang, jeder Übergang 240 m; Reihenfolge
  Wald → Wüste → Dschungel → Eis → Wald.
- Übergänge gemessen (Mittelwert RGB je Band): Gesamtänderung Himmel 72–256,
  Mitte 112–251, Boden 154–358; maximale Rate 0,47–1,56 RGB/m (Himmel),
  0,98–1,98 (Mitte), 0,87–2,69 (Boden); an den Grenzen 1439→1443 m,
  2879→2883 m, 4319→4323 m, 5759→5763 m jeweils Δ ≤ 3,0 RGB. Keine
  abrupten Farb-, Boden- oder Ebenensprünge.
- Hochformat 390 × 844: alle vier Übergänge und Gebiete erreicht, kein
  Querscrollen (390/390), Canvas 372 × 208 px. Zwei echte Connector-Clients
  im Rennen: gleicher Seed, in Wald→Wüste, Wüste, Wüste→Dschungel und
  Dschungel jeweils Δ Distanz 0,0 m und Δ RGB ≤ 0,17 – beide sehen dieselbe
  Landschaft.
- Einzelspieler/API (`solo-e2e.cjs`): **63 Prüfungen grün** – Start, Pause,
  Tastatur, Touch (390 × 844 und 320 × 568), Sprung trotz gehaltenem Ducken,
  Rekord und Rekord-Geist, Optionen, drei Stile, `strecke` deterministisch,
  alle 7 Hindernistypen, Extras, vier Biome, Tod/Ergebnis, `file://` ohne
  `/api/`-Aufrufe, keine Konsolenfehler. Autopilot bis 1500 m ohne Treffer:
  Wald bis 660 m, Wüste ab 1440 m, 800 px/s, 158 Münzen.
- Kollisionen (`collision-e2e.cjs`): alle 7 Hindernistypen führen bei
  absichtlicher Berührung zum Tod (Stein, Stamm, niedrig, Grube, Duck, Walze,
  Pendel).
- Figuren (`figuren-e2e.cjs`): **46 Prüfungen grün**, 0 unerwartete
  Konsolenfehler; drei Figuren, Vorschauen, Touch, Mobil und Mehrspieler mit
  Gegner-Geist in der Figur des anderen.
- Online (`online-e2e.cjs`, `online-tod-e2e.cjs`): Lobby, Start mit gleichem
  Seed, Sync, Aufgeben, Revanche, Reload/`resume`, `onlineWeg` sowie echte
  Todesfälle mit Distanz-, Münzen-, Gleichstands- und Karenz-Entscheidung
  grün (erwartete 404/409-Meldungen).
- Go-Code in diesem Schritt unverändert; Strecke, Tempo, Kollisionen und
  Server-Synchronisierung wurden nicht angefasst.

Hinweis: Beim ersten Öffnen eines Rahmens ohne Tisch antwortet der Server
erwartungsgemäß mit 404; die Brücke legt den Tisch dann einmal an. Diese
beiden 404-Meldungen im Netzwerkprotokoll der Browserkonsole sind normal.
