# Architektur-Audit der Go-Spielimplementierungen

> **Hinweis (13.12.2026):** Die Stellen in diesem Dokument zur Lobby-Bereitschaft
> („Bereit“-Knopf, `/api/bereit`, `bereit.go`) sind überholt. Seit dem 13.12.2026
> sind alle anwesenden Spieler automatisch bereit; der Gastgeber startet direkt.
> Der Text bleibt als historische Aufzeichnung unverändert.

**Stand:** 28.11.2026 · **Bezug:** SPIELE-SCHNITTSTELLE 2.0 · **Fassungen:** `Homepage` und `GitHub/Homepage`

## 1. Messbasis

- **235 Go-Dateien** je Fassung: **128 Produktionsdateien**, **107 lokale Testdateien**. Testdateien sind nicht Teil des Deployments.
- **70 API-Routen** in `server.go` (inkl. gemeinsamer Raum-, Sitzungs- und Chat-Routen).
- Beide Fassungen waren vor dem Umbau byte-gleich; alle Änderungen werden in beiden Ablagen gepflegt.
- Backup vor jeder Änderung: `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\2026-11-28-architektur\`.

## 2. Ist-Architektur

Gemeinsame Schicht (für alle Spiele):

| Aufgabe | Go-Datei / Route |
|---|---|
| Prozess, statische Dateien, Spielseiten | `main.go`, `server.go` |
| Identität, Token, Raum im Kontext | `withIdentity` in `server.go`, `sitzung.go`, `/api/sitzung`, `/api/presence` |
| Räume, Spieler, Lebenszeichen | `types.go`, `lobby.go`, `/api/players`, `/api/rooms`, `/api/status` |
| Beitritt, Verlassen, Wiederverbindung | `/api/presence`, `/api/leave`, `/api/imspiel`, `leave.go`, `wiederaufnahme`/`wiederverbinden`-Tests |
| Einladungen und offene Tische | `einladung.go`, `angebot.go`, `/api/einladung`, `/api/angebot` |
| zentrale Bereitschaft | `bereit.go`, `/api/bereit` |
| gebündelter Zustand | `zustand.go`, `/api/zustand` |
| Idempotenz, Chat, Moderation | `idempotenz.go`, `chat.go`, `moderation.go` |
| Spielverzeichnis | `spielregister.go`, `multiplayer-register.js` |
| Bot-Grundlagen (Namen, Stufen, Zufall) | `bot.go` |

Damit sind **Räume, Identitäten, Einladungen, Bereitschaft, Wiederverbindung und Fehlertexte** bereits eine gemeinsame Grundlage. Die Spiel-Endpunkte unterscheiden sich weiterhin in ihren Aktionsnamen und Nutzlasten; das ist bewusst spielspezifisch und wird nicht durch einen generischen „ein Zustand für alles“-Endpunkt ersetzt.

## 3. Vollständige Go-Inventur (Produktionsdateien)

### 3.1 Zentral und ohne Spielmechanik

`main.go`, `server.go`, `types.go`, `sitzung.go`, `lobby.go`, `leave.go`, `angebot.go`, `einladung.go`, `bereit.go`, `zustand.go`, `status.go`, `idempotenz.go`, `chat.go`, `moderation.go`, `spielregister.go`, `bot.go`, `kindness.go`, `qr.go`, `smilies.go`, `umbenennen.go`, `zeit.go`

### 3.2 Die vier untersuchten Spiele

| Spiel | Go-Dateien | API | Client |
|---|---|---|---|
| Skyjo | `skyjo.go`, `bot_skyjo.go` | `/api/skyjo` | `kartenspiele/skyjo/skyjo.html`, Brücke in `connector.html` |
| UNO | `uno.go`, `uno_lifecycle.go`, `bot_uno.go` | `/api/uno` | `kartenspiele/uno/uno.html`, Brücke in `connector.html` |
| Risiko | `risiko.go`, `risiko_raum.go`, `risiko_gebiete.go`, `bot_risiko.go` | `/api/risiko` | `brettspiele/risiko/risiko.html`, `risiko-fern.js` |
| Mensch ärgere dich nicht | **`maen.go` (neu)**, `brettsync.go` (nur noch Lobby/Sitze) | `/api/maensync` | `brettspiele/menschaerger/menschaerger.html`, **`menschaerger-fern.js` (neu)** |
| Das verrückte Labyrinth | `brettsync.go`, `bot_labyrinth.go` | `/api/labyrinth` | `brettspiele/online-sync.js` (jetzt nur noch Labyrinth) |

### 3.3 Weitere Spiele (Dateien mit eigener Mechanik und zugehörigem Bot)

- **TicTacToe:** `tictactoe.go`, `bot_tictactoe.go`
- **Vier gewinnt:** `viergewinnt.go`, `bot_viergewinnt.go`
- **Dame:** `dame.go`, `bot_dame.go`
- **Paare:** `paare.go`, `bot_paare.go`
- **Käsekästchen:** `kaesekaestche.go`, `bot_kaese.go`
- **Kalaha:** `kalaha.go`, `bot_kalaha.go`
- **Mühle:** `muehle.go`, `bot_muehle.go`
- **Reversi:** `reversi.go`, `bot_reversi.go`
- **Schach:** `schach.go`, `bot_schach.go`
- **Go:** `goboard.go`, `bot_go.go`
- **Backgammon:** `backgammon.go`, `bot_backgammon.go`
- **Halma:** `halma.go`, `bot_halma.go`
- **Hold:** `hold.go`, `bot_hold.go`
- **Sim:** `sim.go`, `bot_sim.go`
- **Streichholz:** `streichholz.go`, `bot_streichholz.go`
- **Mau-Mau:** `maumau.go`, `bot_maumau.go`
- **Schwimmen:** `schwimmen.go`, `bot_schwimmen.go`
- **Arschloch:** `arschloch.go`, `bot_arschloch.go`
- **Kniffel:** `kniffel.go` (der Server-Bot `bot_kniffel.go` ist am 09.12.2026 entfernt)
- **10.000:** `zehntausend.go`, `bot_zehntausend.go`
- **Lügen Mäxchen:** `maexchen.go`, `bot_maexchen.go`
- **Chicago:** `chicago.go`, `bot_chicago.go`
- **Ship Captain Crew:** `shipcrew.go`, `bot_shipcrew.go`
- **Baccara:** `baccara.go`, `bot_baccara.go`
- **Cabo:** kein Go-Anteil im Connector (die Go-Fassung ist am 10.12.2026 entfernt); lokale Fassung unter `spiele/kartenspiele/cabo/`
- **Poker:** `poker.go`, `bot_poker.go`
- **Bingo:** `bingo.go`
- **Galgenmännchen:** `galgen.go`, `bot_galgen.go`
- **Scherzshow:** `quiz.go`, `quizfragen.go`, `quizmaster.go`, `quizmaster_texte.go`
- **Wortsuche:** `wortsuche.go`, `bot_wortsuche.go`
- **Domino:** `domino.go`, `bot_domino.go`
- **Schlangen und Leitern:** `schlangen.go`, `bot_schlangen.go`
- **Pig:** `pig.go`, `bot_pig.go`
- **Gänsespiel:** `gaensespiel.go`, `bot_gaense.go`
- **1x1:** `einsxeins.go`, `bot_einsxeins.go`
- **Doodle Jump:** `doodle.go`
- **Malen:** `malen.go`
- **Tetris:** `tetris.go`, `bot_tetris.go`
- **Tron:** `tron.go`, `bot_tron.go`
- **Snake:** `snake.go`, `bot_snake.go`
- **Pong:** `pong.go`, `bot_pong.go`
- **Bomberman:** `bomberman.go`, `bot_bomberman.go`
- **Bubble Shooter:** `bubble.go`, `bot_bubble.go`
- **Schiffe versenken:** `schiffe.go`, `bot_schiffe.go`
- **Sechsundsechzig:** `sechsundsechzig.go`, `bot_sechsundsechzig.go`
- **Siebzehn:** `siebzehn.go`, `bot_siebzehn.go`
- **Würfelspiele:** `wuerfel.go`, `bot_wuerfel.go`
- **Memory:** `memory.go`, `bot_memory.go`
- **Mastermind:** `mastermind.go`, `bot_mastermind.go`

Die Aufteilung „ein Spielmodul + ein optionales Bot-Modul“ ist konsistent. Die 107 `_test.go`-Dateien prüfen Regeln, Räume und API-Wege und bleiben lokal.

## 4. Alte oder doppelte Mechanik

### 4.1 Entfernt: Mensch-ärgere-dich-nicht als ungeprüfter Vollstand-Relay

Vor dem Umbau nahm `/api/maensync` über `brettsync.go` einen **vollständigen Spielstand aus dem Browser** an. Geprüft wurden nur Sitz, Zugrecht und Version; Figuren, Würfel, Schlagen und Sieg kamen ungeprüft vom Client. Online-Bots waren gesperrt („setzt der Server keine Computer ein“). Das widersprach Abschnitt 3 der Schnittstelle.

**Neu:** `maen.go` führt Würfel, Figuren, Zugregeln, Schlagen, Zielfelder, Sieg, drei Fehlversuche und Bots. `/api/maensync` nimmt für eine laufende Partie nur noch `wurf` und `figur` an; `zug`/`stand` werden mit HTTP 400 abgewiesen. Der Browser schickt keine Spielstände mehr.

### 4.2 Bereinigt: `online-sync.js`

Die Datei enthielt noch Zweige für Risiko und Mensch, obwohl Risiko seit dem 22.11. `risiko-fern.js` nutzt und Mensch seit dem 28.11. `menschaerger-fern.js`. Sie ist jetzt ausdrücklich **nur noch die Labyrinth-Brücke**; die toten Risiko-/Mensch-Zweige und die zugehörigen Sonderfälle sind entfernt. Das Labyrinth-Verhalten (Client-Regeln, Server hält Sitze/Stand/Version) bleibt unverändert.

### 4.3 Bewusst nicht gelöscht

- **Labyrinth-Relay:** Der Server prüft dort weiterhin keine Kachelregeln, sondern nur Zugrecht und Version. Ein Ersatz durch eine vollständige Servermechanik wäre ein eigener Umbau; das Spiel ist nicht Teil der vier gemeldeten Problemspiele.
- **Historische Servermechaniken** (TicTacToe, Dame, Schach usw.) bleiben, weil ihre Endpunkte und alten Clients noch existieren. Sie wurden nicht mit neuen Sonderwegen erweitert.
- **Client- und Serverregeln parallel** bei Skyjo, UNO und Risiko sind bei serverautoritativem Onlinebetrieb unvermeidbar: Der Client braucht Regeln für die Offline-Partie, der Server für die geprüfte Online-Partie. Die entscheidende Trennung ist, dass online **nur der Server** den Stand schreibt.

## 5. Befunde der vier Spiele

### Skyjo

- Serverstand nach `create/join/start`: 2 Spieler, je **12 Karten**, `deckCount` 125.
- Zwei getrennte Browser-Kontexte: beide zeigten **12 Karten** in `#hand`, danach zwei Karten aufgedeckt, Wechsel in `play`, Aktionen „Vom Stapel ziehen“ / „Ablage nehmen“.
- Der gemeldete Zustand „Spieler erkannt, keine Karten“ **konnte lokal nicht reproduziert werden**. Die Anzeige war in beiden Kontexten vollständig; ein veralteter Client-/Cache-Stand bleibt als Ursache außerhalb des Repos möglich.
- Keine Skyjo-Go-Datei geändert.

### UNO

- Die bereits veröffentlichte Korrektur (`bcfbc56`) bleibt Grundlage.
- Heute erneut: Tisch mit 2 Menschen angelegt, Gast bereit, Start erfolgreich, beide Hände **7 Karten**, Phase `spielen`, Client meldet „Namenloser 2 beginnt“.
- Keine neue UNO-Mechanik eingebaut.

### Risiko

- Server ist autoritativ: `create/join/ready/start/setzen` geprüft, `startPool` je Spieler 40, `setzen` erhöht das Gebiet von 3 auf 4 Armeen und senkt den Vorrat.
- Zwei Browser-Kontexte: beide im Fernmodus, `amZug` und 47 Gebiete identisch; `Risiko.aktion("setzen", {gebiet:"amazonien"})` lief über die Brücke und wurde vom Server bestätigt.
- Die öffentliche `stand()`-Kurzansicht enthält absichtlich keinen `startPool`; die Aufstellungslogik nutzt den internen Spielerwert. Kein Umbau nötig.

### Mensch ärgere dich nicht

- Zwei echte Browser (Chromium und Firefox), 3 Sitze (2 Menschen + 1 Server-Bot), gleicher Stand in beiden Fenstern; nach Reload blieben Sitzzahl 3 und `amZug` erhalten.
- Bot-Partie: 76 Züge, 25 Figurenzüge, 9 Fehlwürfe, Bot gewinnt mit vier Figuren im Ziel.
- Beliebiges `stand`-Feld wird mit **400** abgewiesen; ein fremder Spieler erhält beim Würfeln **409**; nur der Gastgeber startet.

## 6. Gemeinsame Schnittstelle nach dem Umbau

Für alle vier Spiele gilt jetzt derselbe Rahmen:

1. **Identität:** Token aus `withIdentity`; die Kennung wird nie aus dem Rumpf übernommen.
2. **Raum:** `?room=TG-…`, Sitz über `/api/presence`; `rejoin`/`presence` für Wiederverbindung.
3. **Beitritt/Start:** spielspezifische Lobby, aber dieselben Begriffe `create`, `join`, `ready`, `start`.
4. **Konfiguration:** Spielerzahl, Modus und Stil über den Raum; Bots als normale Sitze.
5. **Aktionen:** `action=…` mit kleinem JSON; Spielregeln prüfen den Inhalt.
6. **Bestätigung:** Antwort enthält immer den neuen `game`-Stand; Fehler als HTTP-Status mit deutschem Text.
7. **Zustand/Sync:** Polling des bestätigten Stands; keine Clientstände als Wahrheit.
8. **Spielerwechsel/Fehler:** `current`/`amZug` kommt aus dem Serverstand; abgelehnte Aktionen ändern nichts.

## 7. Prüfungen

- `gofmt` und `go vet ./...`: **0 Befunde**.
- `go test -run Maen ./...`: **bestanden** (Regeln, Schlagen, Sechs, drei Fehlversuche, API-Ablehnung).
- Browser: Skyjo 2 Kontexte, UNO 2 Kontexte, Risiko 2 Kontexte, Mensch Chromium + Firefox, Mensch-Bot 76 Züge.
- **Live nach dem Push:** `menschaerger-fern.js` 3936 B, neue Spielseite 114786 B; Chromium + Firefox eröffneten einen 3er-Tisch, beide sahen denselben Stand; ein freier `stand` wurde live mit 400 abgewiesen.
- Vollständige `go test ./...`-Suite lief nach 295 s noch und wurde abgebrochen; die gezielten Tests und `go vet` sind grün.

## 8. Offene Punkte

- **Labyrinth** nutzt weiterhin das bewusste Vollstand-Relay. Es ist kein Zielspiel dieses Auftrags, sollte aber bei der nächsten Architekturrunde dieselbe Serverprüfung wie Mensch erhalten.
- **Skyjo:** Der gemeldete Kartenfehler war lokal nicht reproduzierbar. Nach dem Deployment ist ein Test mit geleertem Browser-Cache auf der echten Render-Adresse nötig.
- **UNO:** Die Zwei-Browser-Prüfung heute umfasste Start und Kartenausgabe; die vollständige Zugfolge nach dem Ziehen bleibt durch den früheren 11-Züge-Test abgedeckt.
- **Risiko:** Die Aufstellung wurde über die Brücke und den Server geprüft, nicht durch 40 einzelne Mausklicks auf der Karte.

## 9. Geänderte Dateien

- `spiele/connector/maen.go` (neu)
- `spiele/connector/brettsync.go`
- `spiele/connector/connector.html`
- `spiele/connector/connector-online/connector.html` (Angleichung)
- `spiele/brettspiele/menschaerger/menschaerger.html`
- `spiele/brettspiele/menschaerger/menschaerger-fern.js` (neu)
- `spiele/brettspiele/online-sync.js`
- lokale Tests `maen_regeln_test.go`, `maen_sync_bot_test.go`
- `ENTWICKLUNGSSTAND.md`, dieser Bericht

## 10. Nachtrag 29.11.2026 – echte Zwei-Spieler-Prüfung

### 10.1 UNO

- **Reproduziert:** Ein verspäteter Poll überschrieb im Connector den neueren Spielstand. Der Gast sah danach den Zug des Gastgebers, keine spielbare Karte und konnte nur passen.
- **Korrektur:** `UnoGame`/`UnoView` führen `seq`; jede Spielaktion, jeder Lebenszyklus-POST und abgelaufene UNO-/Challenge-Fristen erhöhen die Revision. `unoNeuerStand()` verwirft im Connector Antworten mit älterer Revision, akzeptiert aber einen Wechsel der Spiel-ID.
- **Browser-Test:** Chromium (Gastgeber) und Firefox (Gast), zwei verschiedene Sitzungskennungen, 13 echte Züge, beide Browser nach Zug 4 neu geladen, Runde vollständig beendet. Alle 18 POST-Antworten waren HTTP 200; keine Divergenz, kein „NO CLICK PATH“, keine Konsolenfehler.
- **Mädchen-Ansicht:** Lokale Partie mit `stil: "maedchen"`; die vier Kartenfarben bleiben Rot `#e01b42`, Blau `#1f63c8`, Grün `#16883f` und Gelb `#ffd22e` (Ablage). Rosa Dekoration liegt außerhalb der Karten und verfälscht keine Farbe.

### 10.2 Skyjo – gefundener Zweitfehler

- **Reproduziert:** Zwei Browser auf demselben Gerät öffneten Skyjo. Der zweite Browser übernahm über die Gerätekennung den Platz des ersten; danach sah jeder Browser eine eigene Partie mit demselben Raumcode, statt gemeinsam am Tisch zu sitzen.
- **Korrektur:** `SkyjoGame.sitzUebernehmen` übernimmt einen Platz nur noch, wenn dessen bisherige Kennung nicht mehr aktiv im Raum ist. Ein aktiver Browser wird nicht verdrängt; nach Ablauf der Anwesenheitsfrist ist die Wiederverbindung weiterhin möglich.
- **Browser-Test:** Chromium und Firefox, getrennte Lobby (`create`/`join`), je **12 Karten**, gleicher `zug`, beide decken zwei Karten per Klick auf. Browser-Cache von A geleert, beide neu geladen, gleiche Kennung und weiterhin 12 Karten. Danach eine vollständige Runde über die echten Serveraktionen beider Browser: 59:67, Runde 1 beendet, beide Ansichten zeigten dieselbe Bilanz.
- **Neuer Regeltest:** `TestSkyjoAktiverSitzWirdNichtVerdraengt`; der bestehende Wiederverbindungstest simuliert jetzt den abgelaufenen alten Platz. `go test -run 'Skyjo|skyjo'` grün.

### 10.3 Risiko

- Serverautoritativ: `setzen`, `aufstellenFertig`, `verstaerkenEnde`, `angriff`, `nachruecken`, `verschieben`, `angriffEnde`, `zugEnde`, `aufgeben`; `risiko-fern.js` hält bereits eine `standVersion` gegen verspätete Antworten.
- `go test -run 'Risiko|risiko'` grün (Aufbau, Verstärkung, Angriff, Nachrücken, Sieg, Bot-Planung).
- **Offen:** Eine vollständige Partie mit zwei Menschen über alle 40 Gebiete, inklusive Aufgabe-Dialog in beiden Zweigen, wurde in diesem Lauf nicht abgeschlossen. Der frühere Test prüfte nur eine Armee auf Gebiet 3→4.

### 10.4 Mensch ärgere dich nicht

- `maen.go` ist die einzige Online-Regelquelle; `/api/maensync` nimmt für laufende Partien nur `wurf` und `figur` an.
- `go test -run 'Maen|maen'` grün: 2/3/4 Menschen mit passenden Bot-Zahlen, nur Sechs bringt heraus, Schlagen, Sechs behält den Zug, drei Fehlversuche, fremder Wurf 409, ungültige Figur 400/409, freier Clientstand 400.
- **Offen:** Ein vollständiger Browser-Durchlauf mit Sieg und Wiederverbindung für alle drei Menschenzahlen steht noch aus; die Servertests decken Regeln und Ablehnungen ab, nicht die komplette Bedienung.

## 11. Welche Spiele besitzen noch eigene Go-Spielmechaniken?

Alle Spiele aus Abschnitt 3.3 sowie Skyjo, UNO, Risiko und Mensch besitzen eigene Go-Mechaniken. Das verrückte Labyrinth ist die Ausnahme: Der Server hält nur Sitze, Stand und Version; Kachelregeln und Zugprüfung liegen im Browser.

## 12. Welche Spiele verwenden noch vollständige Client-Spielstände?

- **Vollstand-Relay:** Das verrückte Labyrinth (`brettsync.go` + `online-sync.js`).
- **Client führt Regeln, Server nur Lobby/Stand:** ältere Einzelspiele, die noch nicht auf ein `*-fern.js`- oder aktionsbasiertes Modell umgestellt sind.
- **Serverautoritativ:** Skyjo, UNO, Risiko, Mensch, alle Spiele aus Abschnitt 3.3 mit eigenem Go-Modul und die Würfelspiele. Bei ihnen darf der Browser online keinen Stand schreiben.

## 13. Welche Aktionen sind bereits serverseitig geprüft?

Skyjo (`reveal`, `draw`, `swap`, `discard`, `opencard`, `nextround`), UNO (`play`, `draw`, `pass`, `color`, `challenge`, `uno`), Risiko (alle neun Aktionsarten), Mensch (`wurf`, `figur`) und die meisten Brett-/Kartenspiele aus 3.3. Die Prüfung umfasst Sitz, Zugrecht, Phase, Karten-/Figurenbesitz und Regelziel; Fehler kommen als HTTP 4xx mit deutschem Text zurück.

## 14. Vereinheitlichung und Alt-Schnittstellen

Gemeinsam sind bereits: `withIdentity`, Raumcode, `create/join/ready/start`, `action=…`, Antwort `{game: …}`, `Cache-Control: no-store`, `standVersion`/`seq` gegen veraltete Polls. Nächste gemeinsame Bausteine:

1. **Ein Revisionsfeld in jeder Spielsicht** (`seq` wie bei UNO, `version` wie bei Risiko) statt drei verschiedener Namen.
2. **Eine gemeinsame Sitzübernahme** mit Aktivprüfung; die Skyjo-Korrektur ist die Vorlage, damit kein zweiter Browser einen aktiven Platz stiehlt.
3. **Ein gemeinsamer Lobby-/Startablauf** für Spiele mit `create/join/ready/start`; die Handler unterscheiden sich heute nur in Details.
4. **Alt-Schnittstellen:** `brettsync.go` als Labyrinth-Vollstand-Relay, `online-sync.js` und die alten `zug`/`stand`-Zweige können entfallen, sobald Labyrinth servergeprüft ist. Die historischen Sync-Endpunkte anderer Spiele bleiben nur, solange alte Clients sie aufrufen.

## 15. Nächste Kandidaten (priorisiert)

1. **Labyrinth** – einziger verbliebener Vollstand-Relay; gleiche Servermechanik wie Mensch, danach `online-sync.js` entfernen.
2. **Risiko** – Mechanik ist serverautoritativ, aber die vollständige Zwei-Menschen-Bedienung und der Aufgabe-Dialog sind noch nicht durchgängig getestet.
3. **Mensch ärgere dich nicht** – Servertests sind grün; als Nächstes ein echter Browser-Durchlauf mit Sieg, 2/3/4 Menschen und Wiederverbindung.
4. **Skyjo/UNO** – Revision und Sitzübernahme sind korrigiert; als Nächstes gemeinsame Revisionslogik und ein Wiederholungstest mit geleertem Cache auf der Live-Adresse.
