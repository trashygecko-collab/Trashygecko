# Lebenszeichen im Connector

Stand: 13. Dezember 2026. Gilt für alle Connector-Spiele, nicht nur für UNO
und Skyjo.

## Ausgangslage

63 Spiele sind im Connector registriert. Nach ihrem Lebenszeichen zerfallen sie
in drei Gruppen:

| Gruppe | Lebenszeichen | Seiten |
| --- | --- | --- |
| Eigene Spielseite mit `netz.js` | `/api/imspiel` alle 2,5 s, Wächter beim Verlassen | 11 |
| Eigene Spielseite mit `WG.leben` (wuerfel-common.js) | `/api/imspiel` alle 2,5 s, Anwesenheit alle 30 s | 11 (zwei Seiten nutzen beides) |
| Nur im Connector-Rahmen | `/api/zustand` der Connector-Seite | Rest, darunter UNO, Skyjo, Kniffel, Zehntausend, Gecko Volley |

Vorher endete eine laufende Partie nach `gameTimeout` (150 s) und der Platz
nach `presenceTimeout` (180 s). Ein eingefrorener Tab oder ein Funkloch beendete
damit die Partie, obwohl der Spieler nur kurz weg war.

## Eine Regel für jede laufende Partie

`wiederverbindungFrist` (10 Minuten, `types.go`) gilt jetzt für **jedes** Spiel,
sobald `aktivesSpiel(id)` eine laufende Partie meldet – unabhängig davon, ob
die Seite einen eigenen Takt hat.

- `cleanPlayers` lässt Platz und Partie bis zum Ende der Frist stehen.
- Nach 150 s Stille erhalten die Mitspieler **einmal** die Meldung
  „… ist nicht erreichbar – die Partie bleibt stehen, bis … zurück ist.“
- Danach gelten die alten Fristen: Platz weg, Partie aufgelöst, Meldung im Chat.
- Ohne laufende Partie bleibt es bei `presenceTimeout` (180 s).

Die Frist ist keine Verlängerung der übrigen Zeitlimits. Sie hält nur den Platz
und die Partie, solange der Spieler zurückkommen kann.

## Eine Wiederherstellung

Fehlt der Spielerplatz, die Sitzung ist aber gültig und der Spieler sitzt in
einer laufenden Partie, stellt `withIdentity` (`server.go`) den Platz über
`platzZurueck` vor dem Handler wieder her. Das gilt für jede Spiel-API.

Damit entfallen die beiden Restore-Blöcke in `uno.go` und `skyjo.go` sowie die
Helfer `unoSitzName` und `skyjoSitzName`. `brueckenTischFuer` ist entfernt.

## Ein Client-Takt

Der Statusruf `/api/zustand` ist das gemeinsame Lebenszeichen für alle Spiele im
Connector-Rahmen:

- 5 s im Normalbetrieb,
- 1,5 s bei offenem Spiel,
- 25 s bei `document.hidden` (Tab im Hintergrund).

Eigene Takte bleiben unverändert und werden nicht doppelt ausgeführt: `netz.js`
und `WG.leben` senden nur in ihren eigenen Seiten. Die Brücke sendet keinen
eigenen Herzschlag.

Verlassen beendet das Lebenszeichen:

- `netz.js` stoppt den Wächter in `weg()` (`clearInterval(takt)`).
- `/api/leave` beendet die Partie sofort, der Spieler bleibt im Raum.

Es werden keine Lebenszeichen für Spieler erzeugt, die nicht teilnehmen. Der
Server hält nur den Platz; `Last` erneuert ausschließlich ein echter Client-Ruf.

## Serverneustart

Unverändert: Der Statusruf erkennt den Neustart an der Startkennung, die
Connector-Seite meldet ihn und das Brett bleibt offen.

## Prüfungen

Go (`spiele/connector`):

- `gofmt`: die vier geänderten Dateien melden nur die vorhandenen
  Zeilenenden (CRLF), keine neuen Formatfehler.
- `go vet ./...`: 0 Meldungen.
- `go build`: erfolgreich.
- Volle Testsuite: `ok trashygecko-connector 60,756s`.

Angepasste und neue Tests:

- `TestKurzerAussetzerBeendetPartieNicht`: Partie und Platz bleiben nach 160 s
  stehen; erst nach `wiederverbindungFrist` endet beides.
- `TestTimeoutGehtDenGleichenWeg`: Timeout greift nach der Wiederverbindungsfrist.
- `TestJedeLaufendePartieUeberlebtStille` (neu): TicTacToe und Bomberman
  überstehen 5 Minuten Stille; `withIdentity` stellt den Platz ohne Sitzung
  nicht her; `/api/leave` beendet sofort und lässt den Spieler im Raum.

Live (Port 8766, zwei Browser, echte Partien, Serverstand geprüft):

| Spiel | `/api/zustand` in 6 s | eigenes Lebenszeichen | Brett nach 4 s Dauer-403 | gleiche Partie danach |
| --- | --- | --- | --- | --- |
| UNO | 4 | – (Rahmen) | offen | ja |
| Skyjo | 3 | – (Rahmen) | offen | ja |
| Kniffel | 4 | – (Rahmen) | offen | ja |
| Zehntausend | 3 | – (Rahmen) | offen | ja |
| Bomberman | 3 | 3 × `/api/imspiel` | – (kein Brückenweg) | ja |
| Gecko Volley | 3 | – (Rahmen) | – (kein Brückenweg) | ja |

Weitere Messungen:

- Hintergrund 35 s (Tab A versteckt): A bleibt `anwesend: true`, UNO-Partie steht.
- Neuladen von Tab A: dieselbe UNO-Partie (`TG-0C63B2…`).
- „Spiel verlassen“ (UNO, Bomberman): Partie sofort beendet, Spieler bleibt im
  Raum (Status 200).
- Der Störungshinweis „Verbindung unterbrochen …“ erschien bei UNO und Kniffel;
  bei Skyjo und Zehntausend überschreibt der Spieltakt die Statuszeile. Das ist
  reine Anzeige; Brett und Partie blieben in allen vier Fällen stehen.

## Geändert

- `spiele/connector/types.go`: `wiederverbindungFrist` für jede laufende Partie.
- `spiele/connector/server.go`: zentrale Wiederherstellung in `withIdentity`.
- `spiele/connector/uno.go`, `skyjo.go`: eigene Restore-Blöcke entfernt.
- `spiele/connector/connector.html`: keine Doppel-Lebenszeichen der Brücke.
- `spiele/netz.js`: Wächter endet beim Verlassen.
- `spiele/connector/*_test.go`: Tests an die neue Regel angepasst.

Sicherung vor den Änderungen: `Documents/arbeit/.sicherung-alle-lebenszeichen`.
Homepage und GitHub-Kopie sind bytegleich. Nichts committet oder gepusht.
