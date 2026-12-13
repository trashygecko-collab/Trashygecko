# Connector-Go-Gesamtaudit – 1. Dezember 2026

> **Hinweis (13.12.2026):** Die Stellen in diesem Dokument zur Lobby-Bereitschaft
> („Bereit“-Knopf, `/api/bereit`, `bereit.go`) sind überholt. Seit dem 13.12.2026
> sind alle anwesenden Spieler automatisch bereit; der Gastgeber startet direkt.
> Der Text bleibt als historische Aufzeichnung unverändert.

**Gegenstand:** Go-Connector (`spiele/connector` und `spiele/connector-online`)
**Entwicklungsquelle (D):** `C:\Users\DarkP\Documents\Homepage`
**Git-/Veröffentlichungskopie (G):** `C:\Users\DarkP\Documents\GitHub\Homepage`
**Separate Kopie (P):** `C:\Users\DarkP\Documents\piloarbeit` – enthält keinen Connector, unverändert.
**Stand:** Branch `main`, letzter gemeinsamer Commit `d52c6aa`; der Arbeitsbaum enthält zahlreiche fremde, nicht zu diesem Audit gehörende Änderungen. Sie wurden weder verworfen noch mitcommittet.

**Nachtrag 10.12.2026 (Cabo):** Die Go-Fassung von Cabo ist aus beiden Connectoren entfernt – `cabo.go`, `cabo_test.go` und `bot_cabo_test.go` gibt es nicht mehr (`find spiele -iname "*cabo*.go"` = **0** Treffer), `/api/cabo` wird nicht mehr bedient (Treffer nur noch in alten EXE-Builds). Cabo ist ein reines lokales Spiel unter `/spiele/kartenspiele/cabo/cabo.html` mit 2 bis 4 Spielern und 10 Strafpunkten bei verfehltem Cabo; Regelquelle ist `spiele/kartenspiele/cabo/regeln.js`. Die unten genannten Datei- und Zeilenzahlen bleiben der Messstand vom 01.12.2026; nach dem Ausbau hat `spiele/connector` **276** `.go`-Dateien (132 Produktion, 144 Tests) und **54.581** Produktionszeilen (gemessen 10.12.2026).

## 1. Ergebnis in einem Satz

Der Connector ist für die geprüften Wege **funktionsfähig und überwiegend stabil**, aber **kein sauberer Interface-2.0-Connector**: Er enthält weiterhin große Teile der Spielmechanik und Botlogik, 29 nachweislich ungenutzte Funktionen und 63 Befunde im vollständigen Lint-Lauf. Sieben konkrete Fehler wurden behoben; die wichtigsten offenen Risiken sind fehlende HTTP-Server-Timeouts, ein zu kurzer privater Raumcode und die fehlende Trennung von Spielregeln und Transport.

## 2. Umfang und Stand

| Größe | Wert |
|---|---:|
| Go-Dateien insgesamt | **240** |
| Produktionsdateien | **128** |
| Testdateien | **112** |
| Produktionszeilen | **54.599** |
| Testzeilen | **25.844** |
| Testfunktionen | **454** |
| HTTP-Endpunkte unter `/api/` | **70** (siehe `server.go`) |
| WebSocket-Endpunkte | **0** |
| Gemeinsame D/G-Dateien | **240**, per `sync.py --pruefen` byte-gleich |
| Online-eigene Dateien | **4** (`main.go`, `netz.go`, `status.go`, `qr.go`) |

Vor dem Audit waren die Go-Bäume von D und G inhaltlich gleich (0 Unterschiede). Die geprüften Änderungen wurden in beide Ablagen übernommen; die SHA-256-Werte der betroffenen Dateien stimmen überein. P enthält weder `spiele/connector` noch `spiele/connector-online`.

Die veröffentlichte Render-Fassung ist **nicht** automatisch identisch mit dem Arbeitsbaum: Render baut aus dem Dockerfile im Repo. Nach dem Push (`620ba1d`) wurde sie geprüft; Einzelheiten in Abschnitt 10.

## 3. Architektur – tatsächlicher Ablauf

### 3.1 Schichten

```
Browser (connector.html, token.js, Spielseiten)
   │  HTTP-Polling, kein WebSocket
   ▼
withIdentity  ── Token/Sitzung, setzt Kennung und Raum in den Context
   ▼
mitIdempotenz ── X-Aktion: gleiche POST-Antwort, In-Flight-Warteschlange
   ▼
ServeMux /api/...  ── 70 Handler
   ├─ Raum/Lobby: lobby.go, sitzung.go, leave.go, einladung.go, angebot.go
   ├─ Zustand:    zustand.go, bereit.go, chat.go, moderation.go
   ├─ Spiele:     je eine Datei pro Spiel (Serverregeln oder nur Stand)
   └─ Bots:       bot_*.go, asynchron mit Frist und Generationsprüfung
   ▼
globaler Mutex `mu` + Karten `rooms`, `sitzungen`, `spielerprofile`
```

**Es gibt keine WebSocket-Verbindung.** Der Connector arbeitet ausschließlich mit HTTP: kurze Poll-Rufe auf `/api/zustand`, `/api/imspiel` und die Spiel-APIs. Die Spielseiten halten ihre Verbindung über Lebenszeichen und Versionsnummern, nicht über einen Socket. Die frühere Formulierung „WebSocket/Rejoin“ ist damit für den Go-Teil gegenstandslos; Rejoin und Presence laufen über HTTP.

### 3.2 Identität und Berechtigung

- `withIdentity` (`server.go`) prüft bei jedem API-Ruf mit `room` und `id` das Token des Platzes bzw. eine gültige Sitzung. Danach kommen Kennung und Raum ausschließlich aus dem Context (`kennung(r)`, `raumAusKontext(r)`).
- Ein unbekannter Platz entsteht nur mit `neu:true` bei `/api/presence`; eine geratene Kennung legt keinen Spieler an.
- Ein verlorenes Token kann innerhalb von 10 Minuten über die Gerätekennung zurückgeholt werden; Sitzungen gelten 24 Stunden.
- Der Raum-Besitzer wird lokal über die Server-Adresse, online über den ersten Beitritt bestimmt. `/admin` kann den Besitz mit `TG_ADMIN_PASSWORT` übernehmen; ohne Variable wird ein Zufallswert je Start protokolliert.

### 3.3 Doppelte und verspätete Aktionen

`idempotenz.go` speichert erfolgreiche Antworten mit `X-Aktion` 90 Sekunden lang (maximal 400 Einträge, 128 KiB je Antwort). Gleichzeitige gleiche Rufe warten auf den ersten und erhalten danach dieselbe Antwort mit `X-Aktion-Wiederholt: 1`. Fehlgeschlagene Rufe werden nicht gespeichert. Das ist ein wirksamer Schutz gegen doppelte Züge; er wurde im Laufzeittest mit zwei parallelen gleichen Zügen bestätigt (nur ein `X` auf dem Brett, zweite Antwort als Wiederholung).

### 3.4 Räume, Spiele und Zustände

- `Room` (`types.go`) enthält **alle** Spielstände als eigene Zeiger: über 50 Spiele, dazu Angebote, Mutes, Nachrichten und Zeiten. Der Janitor räumt leere Räume nach zwei Minuten, die Halle bleibt bestehen.
- Für viele Spiele liegen die **Regeln im Connector** (z. B. `risiko.go`, `schach.go`, `uno.go`, `halma.go`, `maen.go`). Cabo stand am 01.12.2026 ebenfalls dort; die Go-Fassung ist am 10.12.2026 entfallen. Das widerspricht der verbindlichen Interface-2.0-Zuständigkeit: Danach gehören Mechanik, Regeln und Bots ins Spiel, der Connector nur zu Raum, Identität, Transport, Wiederverbindung und Stil.
- Ausnahmen mit Browser-Regeln sind u. a. Labyrinth (`brettsync.go`) und Doodle Jump; Mensch ärgere dich nicht wurde bewusst auf Serverregeln umgestellt.
- Es gibt **keine doppelte Zustandsquelle im selben Betriebsmodus** für die geprüften Spiele: Entweder führt der Server die Regeln (Tischspiele) oder der Browser und der Server speichert nur den gemeldeten Stand (Labyrinth, Doodle). Die Übergänge sind in den Kommentaren der Dateien dokumentiert.

### 3.5 Wartung der zwei Fassungen

`connector-online/sync.py` kopiert 240 gemeinsame Dateien aus `../connector`; `main.go`, `netz.go`, `status.go` und `qr.go` bleiben online-eigen. Das ist bewusst und funktioniert (`--pruefen` grün), erzeugt aber eine dauerhafte Doppelpflege: Jede gemeinsame Änderung muss über `sync.py` kopiert werden, sonst laufen lokale und Online-Fassung auseinander.

## 4. Vollständiges Inventar der Produktionsdateien

Legende: **Zeilen** = aktuelle Zeilenzahl; **Verwendung** = tatsächlicher Aufrufweg. Alle Dateien sind Teil des Pakets `main` und werden mit `go build ./...` gebaut. „Keine akute Auffälligkeit“ heißt nicht „fehlerfrei“, sondern „im vollständigen Lint keine Meldung“.

| Datei | Zeilen | Aufgabe | Tatsächliche Verwendung | Auffälligkeiten | Empfehlung |
|---|---:|---|---|---|---|
| `angebot.go` | 959 | Spieltische, spielApi/spielAnzeige/tischspiel/gemeinsam, /api/angebot | Vermittlung zwischen Lobby und Spiel-APIs | Zentrale, aber große Zuordnungstabelle; neue Spiele müssen an mehreren Stellen eingetragen werden. | behalten; Registrierung langfristig vereinfachen |
| `arschloch.go` | 825 | Server-Engine und HTTP-Handler für Arschloch | über /api/arschloch; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: (*ArschlochGame).allGone | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `baccara.go` | 826 | Server-Engine und HTTP-Handler für Baccara | über /api/baccara; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: baccaraName | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `backgammon.go` | 534 | Server-Engine und HTTP-Handler für Backgammon | über /api/backgammon; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `bereit.go` | 244 | Bereitschaft und Start über die Spiel-API | /api/bereit; Tisch-/Lobbyfluss | Cache pro Raum; nach Änderungen prüfen. | behalten |
| `bingo.go` | 539 | Server-Engine und HTTP-Handler für Bingo | über /api/bingo; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `bomberman.go` | 878 | Server-Engine und HTTP-Handler für Bomberman | über /api/bomberman; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `bot.go` | 243 | Bot-Stufen, Fristen, Namen, Zufall und Rechen-Wächter | von allen bot_*.go und den Spielhandlern genutzt | Keine akute Auffälligkeit; asynchrone Bot-Goroutinen haben eine Frist, aber keine Abbruchmöglichkeit. | behalten |
| `bot_arschloch.go` | 177 | Server-Bot für Arschloch | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_baccara.go` | 193 | Server-Bot für Baccara | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | unused: baccaraBotIstBot | behalten |
| `bot_backgammon.go` | 236 | Server-Bot für Backgammon | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_bomberman.go` | 570 | Server-Bot für Bomberman | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_bubble.go` | 176 | Server-Bot für Bubble Shooter | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_chicago.go` | 133 | Server-Bot für Chicago | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_dame.go` | 312 | Server-Bot für Dame | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_domino.go` | 135 | Server-Bot für Domino | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_einsxeins.go` | 130 | Server-Bot für 1×1-Rennen | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_gaense.go` | 34 | Server-Bot für Gänsespiel | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_galgen.go` | 172 | Server-Bot für Galgenmännchen | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | staticcheck: SA6003: should range over string, not []rune(string); staticcheck: SA6003: should range over string, not []rune(string) | behalten |
| `bot_go.go` | 392 | Server-Bot für Go | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | ineffassign: best | behalten |
| `bot_halma.go` | 197 | Server-Bot für Halma | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_hold.go` | 237 | Server-Bot für Hold the Line | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_kaese.go` | 305 | Server-Bot für Käsekästchen | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | staticcheck: SA4008: variable in loop condition never changes; staticcheck: SA4004: the surrounding loop is unconditionally terminated | behalten |
| `bot_kalaha.go` | 173 | Server-Bot für Kalaha | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_kniffel.go` | 197 | Server-Bot für Kniffel | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | am 09.12.2026 entfernt – keine Route legt einen Computersitz an |
| `bot_labyrinth.go` | 598 | Server-Bot für Labyrinth | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | unused: labZielFeld | behalten |
| `bot_maexchen.go` | 220 | Server-Bot für Lügen Mäxchen | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_mastermind.go` | 225 | Server-Bot für Mastermind | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_maumau.go` | 231 | Server-Bot für Mau Mau | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_memory.go` | 205 | Server-Bot für Memory | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_muehle.go` | 369 | Server-Bot für Mühle | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_paare.go` | 203 | Server-Bot für Paare finden | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_pig.go` | 66 | Server-Bot für Pig | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_poker.go` | 255 | Server-Bot für Poker | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_pong.go` | 126 | Server-Bot für Pong | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_reversi.go` | 213 | Server-Bot für Reversi | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_risiko.go` | 504 | Server-Bot für Risiko | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | unused: risikoBotWesenText | behalten |
| `bot_schach.go` | 389 | Server-Bot für Schach | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_schiffe.go` | 191 | Server-Bot für Schiffe versenken | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_schlangen.go` | 35 | Server-Bot für Schlangen und Leitern | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_schwimmen.go` | 128 | Server-Bot für 31 Schwimmen | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_sechsundsechzig.go` | 329 | Server-Bot für Sechsundsechzig | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | unused: sechsundsechzigBotIstBot | behalten |
| `bot_shipcrew.go` | 136 | Server-Bot für Ship Captain Crew | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_siebzehn.go` | 229 | Server-Bot für 17 und 4 | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | ineffassign: betrag; ineffassign: betrag | behalten |
| `bot_sim.go` | 148 | Server-Bot für Sim | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_skyjo.go` | 281 | Server-Bot für SKYJO | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_snake.go` | 194 | Server-Bot für Snake | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_streichholz.go` | 80 | Server-Bot für 21 Streichhölzer | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_tetris.go` | 431 | Server-Bot für Tetris | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_tictactoe.go` | 170 | Server-Bot für Tic Tac Toe | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_tron.go` | 157 | Server-Bot für Tron | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_uno.go` | 194 | Server-Bot für UNO | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_viergewinnt.go` | 219 | Server-Bot für Vier gewinnt | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_wortsuche.go` | 143 | Server-Bot für Wortsuche | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_wuerfel.go` | 129 | Server-Bot für Würfelspiele | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `bot_zehntausend.go` | 132 | Server-Bot für 10.000 | indirekt über bot.go/botTreiben; kein eigener HTTP-Pfad | keine akute Auffälligkeit | behalten |
| `brettsync.go` | 772 | Generische Lobby-/Sitz-/Versionshülle für Labyrinth und Mensch | /api/labyrinth und /api/maensync; Regeln im Browser bzw. in maen.go | unused: syncName; unused: syncFehlerText | behalten; nicht löschen |
| `bubble.go` | 883 | Server-Engine und HTTP-Handler für Bubble Shooter | über /api/bubble; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `chat.go` | 234 | Chat, Flüstern, Spamgrenze, /admin, Nachrichten-IDs | /api/messages; Adminpasswort aus TG_ADMIN_PASSWORT oder Zufall je Start | Adminpasswort wird beim Start protokolliert, wenn keine Variable gesetzt ist (Betreiberhinweis). | behalten; Betriebsdoku beachten |
| `chicago.go` | 895 | Server-Engine und HTTP-Handler für Chicago | über /api/chicago; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: chAktiv; unused: chSortiert | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `dame.go` | 592 | Server-Engine und HTTP-Handler für Dame | über /api/dame; Tisch-/Lobbyfluss in angebot.go, leave.go | staticcheck: SA4008: variable in loop condition never changes | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `domino.go` | 602 | Server-Engine und HTTP-Handler für Domino | über /api/domino; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `doodle.go` | 345 | Server-Engine und HTTP-Handler für Doodle Jump | über /api/doodlejump; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `einladung.go` | 242 | Private Einladungen und private Räume | /api/einladung; Codes nur an Beteiligte | Private Räume werden nach 2 min bzw. leerem Raum entfernt; Code nur 2 Zufallsbytes. | behalten; Code für privat verlängern |
| `einsxeins.go` | 1060 | 1×1-Rennen, /api/einsxeins | Tischspiel | unused: (*RechenGame).allGone | behalten |
| `gaensespiel.go` | 459 | Server-Engine und HTTP-Handler für Gänsespiel | über /api/gaensespiel; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `galgen.go` | 495 | Server-Engine und HTTP-Handler für Galgenmännchen | über /api/galgen; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `goboard.go` | 544 | Go-Engine und /api/go | Tischspiel Go | Serverregeln im Connector (Interface-2.0-Abweichung). | behalten; Regelhoheit langfristig prüfen |
| `halma.go` | 887 | Server-Engine und HTTP-Handler für Halma | über /api/halma; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `hold.go` | 366 | Server-Engine und HTTP-Handler für Hold the Line | über /api/hold; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `idempotenz.go` | 215 | X-Aktion-Schutz, In-Flight-Warteschlange, Antwortkopie | mitIdempotenz um alle POSTs mit X-Aktion | errcheck: w.Write; unused: aktionHolen; unused: aktionMerken | behalten; tote Helfer entfernen, Write prüfen |
| `kaesekaestche.go` | 385 | Server-Engine und HTTP-Handler für Käsekästchen | über /api/kaesekaestche; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `kalaha.go` | 384 | Server-Engine und HTTP-Handler für Kalaha | über /api/kalaha; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `kindness.go` | 415 | Freundliche Sprüche beim Namensklick | /api/tone, Chat | Reine Textlogik, keine Spielregeln. | behalten |
| `kniffel.go` | 651 | Server-Engine und HTTP-Handler für Kniffel | über /api/kniffel; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `leave.go` | 1540 | Spiel verlassen, alle Partien eines Raums beenden, /api/leave | Abgang und Aufräumen | Große zentrale Partienliste; jede Partie muss dort eingetragen sein. | behalten |
| `lobby.go` | 512 | Räume, /api/rooms, /api/presence, /api/players, Geräteprüfung | Beitritt, Lebenszeichen, Raumliste | Privater-Raum-Leck in /api/rooms behoben (Zeile 117 ff.). | behalten; Regressionstest vorhanden |
| `maen.go` | 421 | Mensch-ärgere-dich-nicht-Regeln und /api/maensync | Tischspiel | ineffassign: oi | behalten; Regelhoheit prüfen |
| `maexchen.go` | 622 | Server-Engine und HTTP-Handler für Lügen Mäxchen | über /api/maexchen; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `main.go` | 200 | Start, Homepage-Suche, Portwahl, lokaler Browserstart | nur lokale Fassung; online ersetzt durch eigenen Start | Arbeitsbaum enthält fremde Port-/FreePort-Änderung; nicht Teil des Audit-Commits. Kein HTTP-Timeout. | behalten; Timeout und fremde Änderung getrennt behandeln |
| `malen.go` | 264 | Gemeinsame Zeichenfläche pro Raum | /api/malen; Striche/Leeren | MaxBytesReader 1 MiB; Admin darf leeren. | behalten |
| `mastermind.go` | 432 | Server-Engine und HTTP-Handler für Mastermind | über /api/mastermind; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `maumau.go` | 740 | Server-Engine und HTTP-Handler für Mau Mau | über /api/maumau; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: (*MauMauGame).allGone | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `memory.go` | 427 | Server-Engine und HTTP-Handler für Memory | über /api/memory; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: cloneMemory | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `moderation.go` | 103 | Stummschalten (POST) und Liste (GET) | /api/moderation; nur Raum-Besitzer | GET-Leck behoben; POST nutzt kennung(r); Ziel-ID wird nicht auf Existenz geprüft. | behalten; Ziel validieren |
| `muehle.go` | 541 | Server-Engine und HTTP-Handler für Mühle | über /api/muehle; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `paare.go` | 334 | Server-Engine und HTTP-Handler für Paare finden | über /api/paare; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `pig.go` | 380 | Server-Engine und HTTP-Handler für Pig | über /api/pig; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `poker.go` | 869 | Server-Engine und HTTP-Handler für Poker | über /api/poker; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: pokerName | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `pong.go` | 580 | Server-Engine und HTTP-Handler für Pong | über /api/pong; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `qr.go` | 96 | QR-Code für die Connector-Adresse | /api/qr | Online publicURL; keine Geheimnisse. | behalten |
| `quiz.go` | 748 | Server-Engine und HTTP-Handler für Scherzshow | über /api/quiz; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `quizfragen.go` | 742 | Fragenbank lesen/schreiben, /api/quizfragen | Quiz-Editor und Quiz | errcheck: tmp.Close; errcheck: os.Remove; errcheck: os.Remove; unused: quizAntworten | behalten; Fehler prüfen |
| `quizmaster.go` | 367 | Auswahl der Moderator-Sprüche | quiz.go | Reine Textauswahl, kein HTTP. | behalten |
| `quizmaster_texte.go` | 313 | Textsammlung der Scherzshow | quizmaster.go | Reine Daten, kein Code. | behalten |
| `reversi.go` | 403 | Server-Engine und HTTP-Handler für Reversi | über /api/reversi; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `risiko.go` | 1191 | Server-Engine und HTTP-Handler für Risiko | über /api/risiko; Tisch-/Lobbyfluss in angebot.go, leave.go | ineffassign: pool; unused: risikoArmeenGesamt; unused: risikoPhaseText; unused: risikoSpielerIndex | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `risiko_gebiete.go` | 86 | Gebietsdaten und Nachbarschaften für Risiko | von risiko.go/risiko_raum.go gelesen; kein eigener HTTP-Pfad | Reine Daten, keine Auffälligkeit. | behalten |
| `risiko_raum.go` | 711 | Risiko-Lobby, Spielstand, Persistenz und /api/risiko | Risiko-Handler; schreibt risiko-*.json atomar | unused: risikoSitzUmbenennen | behalten |
| `schach.go` | 847 | Server-Engine und HTTP-Handler für Schach | über /api/schach; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `schiffe.go` | 627 | Server-Engine und HTTP-Handler für Schiffe versenken | über /api/schiffe; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `schlangen.go` | 413 | Server-Engine und HTTP-Handler für Schlangen und Leitern | über /api/schlangen; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `schwimmen.go` | 825 | Server-Engine und HTTP-Handler für 31 Schwimmen | über /api/schwimmen; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: (*SchwimmenGame).allGone | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `sechsundsechzig.go` | 846 | Server-Engine und HTTP-Handler für Sechsundsechzig | über /api/sechsundsechzig; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `server.go` | 316 | Routen, withIdentity, Zufallscodes, Token, statische Auslieferung | zentral von main.go gerufen; jede API läuft durch die Hülle | Ein globaler Mutex; Body-Probe bis 1 MiB; keine HTTP-Server-Timeouts. | behalten; Timeouts im Server ergänzen |
| `shipcrew.go` | 730 | Server-Engine und HTTP-Handler für Ship Captain Crew | über /api/shipcrew; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: scSortiert | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `siebzehn.go` | 900 | Server-Engine und HTTP-Handler für 17 und 4 | über /api/siebzehn; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `sim.go` | 323 | Server-Engine und HTTP-Handler für Sim | über /api/sim; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `sitzung.go` | 471 | Profile, Sitzungen, Geräte, /api/ich, /api/sitzung | Identität und Wiederverbindung | Sitzungs-/Profilfrist 24 h; keine Persistenz (Neustart löscht). | behalten |
| `skyjo.go` | 939 | Server-Engine und HTTP-Handler für SKYJO | über /api/skyjo; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `smilies.go` | 148 | Smiley-Bestand lesen, Pfadprüfung, /api/smilies | Chat und Smiley-Raster | errcheck: (*encoding/json.Encoder).Encode | behalten; Encode-Fehler behandeln |
| `snake.go` | 697 | Server-Engine und HTTP-Handler für Snake | über /api/snake; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: snaName | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `spielregister.go` | 74 | Liest multiplayer-register.js für /api/spiele | Fallback der Spielauswahl | errcheck: io.WriteString | behalten |
| `status.go` | 76 | Status/Port/IP/Homepage | /api/status | Gibt homepage (internen Pfad) öffentlich aus. | behalten; Pfad im Onlinebetrieb ausblenden |
| `streichholz.go` | 293 | Server-Engine und HTTP-Handler für 21 Streichhölzer | über /api/streichholz; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: streichholzName | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `tetris.go` | 306 | Server-Engine und HTTP-Handler für Tetris | über /api/tetris; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `tictactoe.go` | 221 | Server-Engine und HTTP-Handler für Tic Tac Toe | über /api/tictactoe; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `tron.go` | 656 | Server-Engine und HTTP-Handler für Tron | über /api/tron; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `types.go` | 863 | Datenmodelle Room/Player, Fristen, cleanPlayers, Janitor, JSON-Antwort | von fast allen Handlern genutzt; Janitor läuft ab Start | unused: (*Room).freierName | behalten; Map-Grenzen prüfen |
| `umbenennen.go` | 354 | Namensänderung mit Token/Identität | /api/umbenennen | Namenslänge begrenzt; keine Historie. | behalten |
| `uno.go` | 973 | Server-Engine und HTTP-Handler für UNO | über /api/uno; Tisch-/Lobbyfluss in angebot.go, leave.go | staticcheck: SA4006: this value of game is never used; unused: unoIDs; unused: (*UnoGame).allGone | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `viergewinnt.go` | 299 | Server-Engine und HTTP-Handler für Vier gewinnt | über /api/viergewinnt; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `wortsuche.go` | 521 | Server-Engine und HTTP-Handler für Wortsuche | über /api/wortsuche; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `wuerfel.go` | 900 | Server-Engine und HTTP-Handler für Würfelspiele | über /api/wuerfel; Tisch-/Lobbyfluss in angebot.go, leave.go | keine akute Auffälligkeit | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `zehntausend.go` | 699 | Server-Engine und HTTP-Handler für 10.000 | über /api/zehntausend; Tisch-/Lobbyfluss in angebot.go, leave.go | unused: ztIDs | behalten; Regelhoheit nach Interface 2.0 prüfen |
| `zeit.go` | 48 | Zeitzone, Uhrzeit, Datum | Chat und Raumliste | Keine Auffälligkeit. | behalten |
| `zustand.go` | 155 | Zentraler Poll-Zustand (Chat, Spieler, Angebot, Partie, Mutes) | /api/zustand, von der Connector-Seite im Takt gerufen | Ein Ruf bündelt viele Zustände; keine WebSockets. | behalten |

## 5. Inventar der Testdateien

Alle 112 Testdateien liegen lokal und sind durch die bestehende Ignore-Regel nicht im Repo. Sie prüfen das Paket `main` über `go test ./...`; die Tabelle nennt keine Einzelaussage, weil die Testnamen bereits den Gegenstand tragen.

| Datei | Zeilen | Aufgabe | Tatsächliche Verwendung |
|---|---:|---|---|
| `alle_spiele_test.go` | 240 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `angebot_offen_test.go` | 101 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `angebot_zusatz_test.go` | 81 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `baccara_test.go` | 77 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bedienoberflaeche_test.go` | 98 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bereit_test.go` | 182 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bingo_test.go` | 362 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bomberman_test.go` | 207 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_abrechnung_test.go` | 523 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_arschloch_test.go` | 353 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_baccara_test.go` | 317 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_bomberman_plan_test.go` | 265 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_bomberman_test.go` | 238 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_brett2_test.go` | 98 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_brett3_test.go` | 112 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_brett_test.go` | 145 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_bubble_test.go` | 140 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_chicago_test.go` | 251 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_domino_test.go` | 278 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_einsxeins_test.go` | 250 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_frist_test.go` | 179 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_galgen_test.go` | 185 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_go_test.go` | 277 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_halma_test.go` | 282 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_hold_test.go` | 242 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_kaese_test.go` | 103 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_labyrinth_test.go` | 463 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_maexchen_test.go` | 211 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_mastermind_test.go` | 275 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_maumau_route_test.go` | 121 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_maumau_test.go` | 311 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_memory_test.go` | 334 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_muehle_test.go` | 82 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_namen_test.go` | 304 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_paare_test.go` | 185 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_poker_test.go` | 295 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_pong_test.go` | 142 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_risiko_route_test.go` | 69 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_risiko_test.go` | 149 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_schach_test.go` | 82 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_schwimmen_test.go` | 198 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_sechsundsechzig_test.go` | 266 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_shipcrew_test.go` | 300 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_siebzehn_test.go` | 298 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_sim_test.go` | 148 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_skyjo_test.go` | 375 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_snake_test.go` | 126 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_steuerung_test.go` | 183 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_test.go` | 226 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_tetris_test.go` | 352 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_tron_test.go` | 174 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_uno_test.go` | 289 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_wortsuche_test.go` | 206 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_wuerfel6_test.go` | 185 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bot_wuerfel_test.go` | 156 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `bubble_test.go` | 228 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `chatmsgid_test.go` | 98 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `chicago_test.go` | 576 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `dame_kette_test.go` | 83 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `domino_test.go` | 336 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `doodle_test.go` | 154 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `etappe2_test.go` | 177 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `gaensespiel_test.go` | 316 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `galgen_test.go` | 183 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `geraet_test.go` | 102 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `halma_jsvergleich_test.go` | 325 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `halma_test.go` | 890 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `huelle_test.go` | 20 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `integration_test.go` | 60 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `kniffel_regel_test.go` | 58 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `maen_konfiguration_test.go` | 130 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `maen_regeln_test.go` | 143 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `maen_sync_bot_test.go` | 66 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `maexchen_test.go` | 377 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `main_test.go` | 58 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `moderation_test.go` | 84 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `muehle_erstzug_test.go` | 44 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `namenlos_test.go` | 278 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `pig_test.go` | 182 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `pong_test.go` | 194 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `privatraum_test.go` | 51 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `quiz_test.go` | 766 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `quizmaster_test.go` | 261 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `raum_verlassen_test.go` | 270 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `raumname_test.go` | 83 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `register_test.go` | 176 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `risiko_raum_test.go` | 450 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `risiko_test.go` | 437 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `schlangen_test.go` | 243 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `server_test.go` | 95 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `shipcrew_test.go` | 468 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `siebzehn_test.go` | 77 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `sitzung_test.go` | 227 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `skyjo_route_test.go` | 387 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `snake_test.go` | 189 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `spielzuege_test.go` | 808 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `tabellen_test.go` | 238 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `tische_test.go` | 186 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `tokenrace_test.go` | 107 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `tron_test.go` | 206 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `umbenennen_test.go` | 216 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `uno_lifecycle_test.go` | 279 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `wiederaufnahme_test.go` | 338 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `wiederverbinden_test.go` | 90 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `wortsuche_test.go` | 249 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `wuerfel_test.go` | 192 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `zehntausend_test.go` | 467 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `zeit_chat_test.go` | 112 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `zeit_test.go` | 123 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |
| `zustand_test.go` | 207 | Automatischer Test im Paket main | go test ./...; nicht im Repo (Ignore-Regel) |

## 6. Gefundene und behobene Fehler

| Nr. | Schwere | Ort | Befund | Behebung | Nachweis |
|---|---|---|---|---|---|
| F1 | **HOCH** | `lobby.go:117` (`roomsHandler`) | `GET /api/rooms` listete **alle** Räume samt Code, auch private Einladungsräume. Der Code ist das einzige Geheimnis dieser Räume; damit war die Einladung wertlos. | Private Räume (`room.Privat`) werden übersprungen. | Neuer Test `privatraum_test.go`: privater Code fehlt in der Liste, Hauptraum bleibt sichtbar. |
| F2 | **HOCH** | `moderation.go:78` (`GET /api/moderation`) | Jeder, der den Raumcode kannte, konnte die Stummschaltungsliste abrufen; die Besitzerprüfung fehlte. | Kennung aus `kennung(r)`; nur `room.OwnerID` darf lesen, sonst 403. | Laufzeittest: Besitzer 200, fremder Spieler 403. |
| F3 | **HOCH** | `connector.html:2221` (beide Kopien) | Der Stummschaltungs-POST sendete nur `ownerId`, aber nicht die geprüfte Kennung `id`; `token.js` hängte dadurch kein Token an. Der Server antwortete mit 400 „Parameter fehlen“. | POST sendet `id:sessionID`; GET-Fallback sendet `&id=` mit. | Laufzeittest: Besitzer 204, fremder Nutzer 403; HTML in D/G byte-gleich. |
| F4 | **HOCH** | Online-`main.go` (HEAD) | Die Online-Fassung ignorierte `PORT` und `ADDR`, suchte lokale Ports 8765–8785 und startete unter Windows `rundll32` zum Browseröffnen. Docker/Render setzen einen Hoster-Port; die Live-Statusantwort meldete vor dem Fix `port:"8765"`. | `PORT` (Fallback `TG_CONNECTOR_PORT`), `ADDR` oder `:PORT`, Standard 8080; kein Portsuchen, kein Browserstart. | Online-Build auf 18080: `port:"18080"`, `/connector` 200; live auf Render nach dem Push: `port:"10000"`, 200. |
| F5 | **MITTEL** | `risiko_raum.go:636` | Der Risiko-Spielstand wurde direkt in die Zieldatei geschrieben; ein Abbruch konnte eine halbe JSON-Datei hinterlassen, Schreibfehler wurden verschluckt. | Vollständige `.tmp`-Datei, `Close`, atomisches `Rename`; Fehler werden geloggt. | Fokustests `go test -run Risiko` grün; vollständiger Lauf grün. |
| F6 | **NIEDRIG** | `risiko_raum.go:236` | Leerer `if`-Block ohne Wirkung („Anzahl sitzt in der Lobby“) – toter Code. | Entfernt. | `go vet` und Risiko-Tests grün. |
| F7 | **MITTEL** | `spiele/connector/uno_lifecycle_test.go` und Online-Kopie | Die zwei Testdateien waren in Git eingecheckt, ihr Helfer `mpRuf` liegt aber in der ignorierten `alle_spiele_test.go`. Ein frischer Checkout konnte deshalb `go vet ./...` und `go test ./...` nicht kompilieren. | Per `git rm --cached` aus dem Repo genommen; die Dateien bleiben lokal erhalten (Projektregel: keine Tests im Repo). | Commit-Baum neu gebaut: `go vet` grün, `go test` meldet `[no test files]` mit Exit 0. |

**Nicht behoben, weil es Spielregeln oder Architektur betrifft:** Die folgenden Punkte sind bewusst nur dokumentiert. Eine Änderung ohne Spielentscheidung wäre riskanter als der Befund.

## 7. Offene Befunde und Risiken

### 7.1 Sicherheit und Robustheit

| Nr. | Schwere | Ort | Befund | Risiko | Empfehlung |
|---|---|---|---|---|---|
| O1 | **MITTEL** | `einladung.go:54` (`randomCode`) | Private Raumcodes haben nur **2 Zufallsbytes** (65.536 Möglichkeiten); ein Code ist zudem das einzige Beitrittsgeheimnis. | Bei gezieltem Durchprobieren (keine Ratenbegrenzung) ist ein privater Raum erreichbar. | Für private Räume 4–8 Bytes verwenden; Beitritt an die Einladung binden oder Rate-Limit. |
| O2 | **MITTEL** | `main.go` (lokal) und Online-`main.go` | `http.ListenAndServe` ohne `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`. | Langsame oder hängende Verbindungen können Ressourcen auf dem öffentlichen Render-Dienst binden (Slowloris). | `http.Server` mit Timeouts verwenden; vorher prüfen, ob lange Poll-Rufe betroffen sind (hier eher kurz). |
| O3 | **MITTEL** | `types.go:288` (`Mutes`), `moderation.go` | Der Besitzer kann beliebige `targetId`-Werte stummschalten, auch nicht existierende; die Map wächst bis zum Ablauf, ohne Zielprüfung. | Begrenzter Speicher-/Rechenmissbrauch durch viele POSTs; keine Rechteausweitung. | Ziel muss im Raum sein; abgelaufene Einträge vor dem Einfügen löschen; Obergrenze. |
| O4 | **NIEDRIG** | `status.go:63` | `/api/status` liefert `homepage` (internen Dateipfad) öffentlich. | Offenlegung einer Serverstruktur, keine Geheimnisse. | Im Onlinebetrieb weglassen oder auf `online` beschränken. |
| O5 | **NIEDRIG** | `bot_go.go:298` | `best, br, bc = goBotMitAntwort(...)` wird unmittelbar danach mit `best = rohBest` überschrieben; die Kommentarabsicht „beste Schlag-Antwort abziehen“ wirkt nicht auf den Wert. | Bot „Schwer“ kann anders ziehen als dokumentiert; kein Sicherheitsproblem. | Mit Bot-Tests und einer Spielentscheidung korrigieren, nicht blind. |
| O6 | **NIEDRIG** | `bot_kaese.go:287`, `dame.go:339` | Statische Analyse meldet Schleifen, deren Bedingung sich nicht ändert bzw. die immer abgebrochen werden. | Mögliche unnötige Berechnung; Verhalten nicht als Fehler reproduziert. | Bot-/Dametests erweitern, dann entscheiden. |
| O7 | **NIEDRIG** | mehrere Produktionsdateien | 12 `errcheck`-Befunde; 6 davon in Produktion (`idempotenz.go`, `quizfragen.go` 3×, `smilies.go`, `spielregister.go`). | Schreib-/Schließfehler bleiben unbemerkt. | Fehler prüfen oder bewusst mit `_ =` und Kommentar behandeln. |
| O8 | **NIEDRIG** | mehrere Produktionsdateien | 8 `ineffassign`-Befunde (u. a. `bot_go.go`, `bot_siebzehn.go` 2×, `maen.go`, `risiko.go`); der Befund in `cabo.go` ist mit der Datei am 10.12.2026 entfallen. | Tote Zuweisungen; keine Abstürze nachgewiesen. | Aufräumen, aber Bot-/Spielverhalten vorher testen. |
| O9 | **NIEDRIG** | mehrere Dateien | 29 ungenutzte Funktionen (siehe 7.2). | Toter Code, Verwirrung, Wartungslast. | Einzeln entfernen, jeweils mit vollständigem Testlauf. |

### 7.2 Nachweislich ungenutzte Funktionen (29)

Der Linter `unused` meldet diese Funktionen im vollständigen Lauf. Sie sind **Kandidaten**, keine automatische Löschliste: Einige `allGone`-Methoden könnten über eine ältere Schnittstelle gemeint sein, werden aber von keiner produktiven oder Teststelle aufgerufen.

`arschloch.go` (`allGone`), `baccara.go` (`baccaraName`), `bot_baccara.go` (`baccaraBotIstBot`), `bot_labyrinth.go` (`labZielFeld`), `bot_risiko.go` (`risikoBotWesenText`), `bot_sechsundsechzig.go` (`sechsundsechzigBotIstBot`), `brettsync.go` (`syncName`, `syncFehlerText`), `chicago.go` (`chAktiv`, `chSortiert`), `einsxeins.go` (`allGone`), `idempotenz.go` (`aktionHolen`, `aktionMerken`), `maumau.go` (`allGone`), `memory.go` (`cloneMemory`), `poker.go` (`pokerName`), `quizfragen.go` (`quizAntworten`), `risiko.go` (`risikoArmeenGesamt`, `risikoPhaseText`, `risikoSpielerIndex`), `risiko_raum.go` (`risikoSitzUmbenennen`), `schwimmen.go` (`allGone`), `shipcrew.go` (`scSortiert`), `snake.go` (`snaName`), `streichholz.go` (`streichholzName`), `types.go` (`Room.freierName`), `uno.go` (`unoIDs`, `allGone`), `zehntausend.go` (`ztIDs`).

**Keine ganze Datei ist nachweislich unbenutzt.** Insbesondere sind `brettsync.go` (Labyrinth/Mensch), `maen.go`, `quizmaster.go`, `quizmaster_texte.go`, alle `bot_*.go` und `types.go` über Handler, Start oder indirekte Aufrufe erreichbar. Die 29 Funktionen sind die einzigen belegten Kandidaten.

### 7.3 Architektur

| Befund | Bewertung |
|---|---|
| Spielregeln und Bots für über 40 Spiele liegen im Connector (`risiko.go`, `schach.go`, `uno.go`, `halma.go`, `maen.go` …; Cabo ist am 10.12.2026 herausgenommen). | **Widerspruch zu Interface 2.0.** Kein akuter Ausfall, aber die Regelhoheit ist doppelt vorhanden und der Connector ist deutlich größer als seine Transportaufgabe. |
| HTTP-Polling statt WebSocket. | Kein Fehler; bewusste Technik. Für niedrige Latenz und viele Spieler wäre WebSocket besser, aber die vorhandenen Schutzmechanismen (Versionen, Idempotenz, Presence) funktionieren. |
| Ein globaler Mutex für alle Räume und Spiele. | Einfach und race-frei, aber jede teure Bot-Rechnung oder ein langer Handler blockiert alle Räume. Die Bots rechnen deshalb mit Snapshots außerhalb des Locks. |
| 240 gemeinsame Dateien werden per `sync.py` doppelt gepflegt. | Funktioniert, ist aber eine dauerhafte Drift-Quelle. Die Prüfung `--pruefen` muss nach jeder Änderung laufen. |
| Sehr große Dateien (`leave.go` 1.540, `risiko.go` 1.191 Zeilen; `cabo.go` mit 1.284 Zeilen ist am 10.12.2026 entfallen). | Wartbarkeit leidet; keine akute Fehlfunktion. Aufteilen wäre ein eigener, risikoreicher Umbau. |

### 7.4 Testbarkeit

Die 112 Testdateien sind durch die bestehende Projektregel (`*_test.go` in `spiele/.gitignore`) **nicht im Repo**. Sie liegen lokal und laufen dort, aber die veröffentlichte Fassung enthält keine Tests. Das ist eine bewusste Projektentscheidung (GitHub ist das Endprodukt), keine Nachlässigkeit dieses Audits. Wer den Connector aus dem Repo baut, kann die Testabdeckung nicht reproduzieren.

## 8. Prüfungen – tatsächlich ausgeführt

| Prüfung | Ergebnis | Bemerkung |
|---|---|---|
| `gofmt -l` über alle Produktionsdateien | **0 Dateien** | keine Ausgabe, Exit 0 |
| `go vet ./...` (D) | **Exit 0** | nach den Änderungen |
| `go vet ./...` (Online) | **Exit 0** | `sync.py` prüft denselben Baum |
| `go build ./...` (D) | **Exit 0** | alle 128 Produktionsdateien |
| `go build ./...` (Online) | **Exit 0** | inklusive eigener `main.go` |
| Crossbuild Linux/amd64 (`GOOS=linux`, `CGO_ENABLED=0`) | **Exit 0** | lokal und Online; Online-Binary ist statisch gelinkt (ELF x86-64) |
| Crossbuild Windows/amd64 (`CGO_ENABLED=0`) | **Exit 0** | Online-Binary erzeugt |
| `go test ./...` (D) | **ok, 177,800 s, Exit 0** | vollständiger Lauf nach dem Privatfilter; 454 Testfunktionen |
| `go test ./...` (Online) | **ok, 132,357 s, Exit 0** | derselbe gemeinsame Testbaum |
| `go test -run Risiko ./...` (D) | **ok, 3,943 s, Exit 0** | nach der letzten toten Branch-Entfernung |
| `go test -race ./...` | **nicht ausgeführt** | `CGO_ENABLED=1` scheitert an fehlendem `gcc`: `cgo: C compiler "gcc" not found`. Kein bestandener Race-Test. |
| `LINT_BASE= ./lint.sh` (voller Lauf) | **63 Befunde, Exit 1** | 12 errcheck, 1 govet, 8 ineffassign, 13 staticcheck, 29 unused. Der Standardlauf `./lint.sh` meldet nur Änderungen seit HEAD und ist **kein** vollständiger Nachweis. |
| `python sync.py --pruefen` | **synchron (240 gemeinsame, 4 Online-Dateien), Exit 0** | D/G-Inhalte der gemeinsamen Dateien gleich |
| Laufzeittest Online-Build auf 18080 | **bestanden** | `/api/status` 200 mit `port:"18080"`, `/connector` 200 |
| Raum/Spiel-Laufzeit | **bestanden** | Zwei Spieler: presence 200, Zustand 200, TicTacToe invite/accept/move 200, belegtes Feld 400, leave 200, Rejoin 200, unbekannter Raum 404, falsche Methode 405 |
| Idempotenz gleichzeitig | **bestanden** | Zwei parallele gleiche Züge: beide 200, einer mit `X-Aktion-Wiederholt: 1`, nur **ein** `X` auf Feld 4 |
| Moderation (API) | **bestanden** | POST Besitzer 204 / Fremder 403; GET Besitzer 200 / Fremder 403 |
| WebSocket | **keine vorhanden** | `grep` nach `WebSocket`, `ws://`, `Upgrade` in Go/HTML/JS: 0 Treffer |
| Echter Browser-Klickweg der Moderation | **nicht geprüft** | API und HTML-Verdrahtung geprüft, nicht der Klick im Browser |
| Commit-Baum (frischer Checkout) | **bestanden** | `go vet` und `go build` in beiden Ordnern grün; `go test` ohne Testdateien `[no test files]`, Exit 0 |
| Render/Pages nach Commit `620ba1d` | **bestanden** | Render `/api/status` meldet `port:"10000"` (von Render gesetzt), `/connector` 200; GitHub Pages 200; beide Connector-Dateien 459.706 B, SHA-256 `36d5bf34…` wie lokal |

## 9. Was sicher entfernt werden könnte – und was nicht

### Sicher entfernungswürdig (mit Testlauf)

- Die 29 Funktionen aus 7.2, **einzeln** und jeweils mit `go test ./...`; besonders die `allGone`-Methoden und `aktionHolen`/`aktionMerken` sind reine Altlasten.
- Der leere Branch in `risiko_raum.go` wurde bereits entfernt.
- `freePort`/`portFrei`/`freierPort`/`ipv6LokalFrei` in der **Online**-`main.go` werden nach dem Port-Fix produktiv nicht mehr gebraucht, aber noch von den Online-Tests verwendet. Erst mit den Tests entfernen; nicht als toten Code im Produktionsbinary lassen.

### Ausdrücklich **nicht** entfernen

- `brettsync.go`: wird von Labyrinth und Mensch ärgere dich nicht benutzt.
- `maen.go`, `quizmaster.go`, `quizmaster_texte.go`: Handler bzw. Pflichtdaten.
- Die `bot_*.go`: jeder Bot ist über `botTreiben`/`botSchritt` erreichbar; der Linter meldet nur einzelne Hilfsfunktionen, nicht die Dateien.
- `main.go`/`status.go`/`qr.go`/`netz.go` der Online-Fassung: bewusste Plattformunterschiede.
- Smileys, Spielseiten und JSON-Daten: Inhalt, kein Go-Code.

## 10. D, G, P und Veröffentlichung

| Ort | Stand |
|---|---|
| D (`Documents\Homepage`) | maßgebliche Quelle; 128 Produktions- und 112 Testdateien; Änderungen dieses Audits eingespielt |
| G (`Documents\GitHub\Homepage`) | dieselben 240 Go-Dateien; die acht geänderten Dateien sind byte-gleich mit D (SHA-256 geprüft) |
| P (`Documents\piloarbeit`) | kein Connector; unverändert |
| `sync.py --pruefen` | 240 gemeinsame Dateien synchron, 4 Online-Dateien vorhanden |

**Veröffentlichung (geprüft am 01.12.2026):** Commit `620ba1d` ist auf `origin/main` gepusht. Render baute neu und lieferte ab ca. 16:23 den neuen Stand:

- `https://trashygecko.onrender.com/api/status` → `200`, `{"port":"10000","online":true,...}` (Render setzt `PORT=10000`, der Code übernimmt ihn).
- `https://trashygecko.onrender.com/connector` → `200`, **459.706 B**, SHA-256 `36d5bf34…`.
- GitHub Pages `.../spiele/connector/connector.html` → `200`, **459.706 B**, derselbe SHA-256; der Auditbericht ist unter `.../CONNECTOR-GO-GESAMTAUDIT-2026-12-01.md` mit `200` erreichbar.
- **Privatfilter live:** Zwei frische Spieler im Hauptraum, Einladung erzeugte den privaten Raum `TG-864F`; `GET /api/rooms` listete **nur** `TG-HALLE`, nicht den privaten Code. Danach wurden Einladung und beide Plätze aufgeräumt; `/api/players` ist leer.

Damit ist die **Code-Fassung** veröffentlicht. Ein späterer reiner Doku-Commit kann Render erneut bauen lassen, ändert aber den Connector-Code nicht.

## 11. Gesamtbewertung

| Frage | Ehrliche Antwort |
|---|---|
| Sind alle Go-Dateien notwendig? | **Auf Dateiebene ja** – jede Produktionsdatei wird gebaut und ist über Handler, Start, Bot oder indirekte Aufrufe erreichbar. **Auf Funktionsebene nein** – 29 Funktionen sind nachweislich ungenutzt. |
| Welche Dateien enthalten überflüssigen oder doppelten Code? | Keine ganze Datei ist überflüssig. Doppelt ist die lokale/Online-Fassung von 240 Dateien (bewusst, per `sync.py`). Überflüssige Funktionen stehen in 7.2; toter Branch in `risiko_raum.go` wurde entfernt. |
| Gibt es alte oder falsche Implementierungen? | Ja, aber keine, die ersatzlos gelöscht werden darf: Serverregeln für viele Spiele sind eine **alte Architektur** gegenüber Interface 2.0. `brettsync` und `maen` sind dagegen aktive, bewusst getrennte Wege. Die Online-`main.go` war die klar falsche Implementierung (Port/Browser) und ist behoben. |
| Ist die Architektur sauber? | **Nein, nicht im Zielbild.** Sie ist ein funktionierender, zentralisierter Monolith mit globalem Mutex, HTTP-Polling und zu viel Spielmechanik. Die Schutzmechanismen (Identität, Idempotenz, Presence, Versionen) sind dagegen sauber und wirksam. |
| Macht der Connector seine Aufgaben korrekt? | Für die geprüften Wege **überwiegend ja**: Beitritt, Identität, Chat, TicTacToe, Verlassen/Rejoin, Moderation und Idempotenz funktionieren. Die 63 Lint-Befunde und die fehlenden Timeouts sind offene Qualitätsmängel; Race ist nicht geprüft. |
| Welche Fehler wurden behoben? | F1 privater Raum in `/api/rooms`, F2 Moderation-GET-Leck, F3 Moderation-POST ohne `id`, F4 Online-Port/Browserstart, F5 atomarer Risiko-Spielstand, F6 toter Branch, F7 zwei Testdateien aus dem Repo genommen. |
| Welche Risiken bleiben? | Kurzer privater Raumcode, fehlende HTTP-Timeouts, unbegrenzte Mute-Ziele, Bot-/Spielregel-Abweichungen, 63 Lint-Befunde, keine Tests im Repo, kein Race-Nachweis. |
| Wie zuverlässig ist der Connector? | **Gut für den aktuellen Freundes-/Familienbetrieb mit wenigen Räumen**, nicht „audit-sauber“ für einen offenen öffentlichen Dienst. Die größten konkreten Löcher sind geschlossen; die Architektur bleibt wartungsintensiv. |

## 12. Geänderte Dateien dieses Audits

Produktion (jeweils D und G, gemeinsame Kopien byte-gleich):

- `spiele/connector/connector.html`
- `spiele/connector/lobby.go`
- `spiele/connector/moderation.go`
- `spiele/connector/risiko_raum.go`
- `spiele/connector-online/connector.html`
- `spiele/connector-online/lobby.go`
- `spiele/connector-online/moderation.go`
- `spiele/connector-online/risiko_raum.go`
- `spiele/connector-online/main.go` (nur die Audit-Fassung; der fremde Port-Hunk im Arbeitsbaum bleibt uncommittet)
- `privatraum_test.go` (Regressionstest, lokal; durch die Ignore-Regel nicht im Repo)

Aus Git entfernt, lokal erhalten: `spiele/connector/uno_lifecycle_test.go` und `spiele/connector-online/uno_lifecycle_test.go`.

Sicherung: `C:\Users\DarkP\Documents\arbeit\temp\2026-12-01-connector-audit-backup\` mit den Originaldateien und `SHA256SUMS.txt`.

## 13. Nachweise und Grenzen

- **Nicht geprüft:** `go test -race` (fehlendes `gcc`), echter Browser-Klickweg der Moderationsoberfläche, reale Netzwerkabbrüche, Lasttest mit vielen Räumen, Langzeitlauf über Stunden, vollständige Browser-Durchspiel aller 50+ Spiele.
- **Geprüft:** Quelltext aller 128 Produktionsdateien (Inventar), vollständiger Build, vollständige Tests, vollständiger Lint, `sync.py`, Laufzeitendpunkte, zwei parallele gleiche Züge, Moderation API, Privatfilter.
- **Keine erfundenen Ergebnisse:** Wo „bestanden“ steht, liegt ein Exit 0 oder eine konkrete HTTP-Antwort vor. Wo etwas nicht lief, steht der Grund.
