> **Cabo (10.12.2026):** Die alte Online-Fassung und ihre Go-Regeln wurden entfernt. Die lokale Fassung liegt unter `/spiele/kartenspiele/cabo/cabo.html`; der Connector bietet Cabo nicht mehr an.

# Connector 2.0

Ein System für Raum, Identität, Einladung, Spielstart und Übertragung. Die drei
Entwicklungen davor – generische Spielbrücke (`TGBruecke`), Echtzeitkanal und
automatischer Einladungs-/Startablauf – sind keine drei Baustellen mehr, sondern
Schichten desselben Systems.

## 1. Schichten

```
Spieleseite (HTML/JS)            Spiel-API (Go, /api/<spiel>)
        |   Fensterschnittstelle          |
        |   (window.<Name>: start,         |  create/join/ready/start
        |    bereit, zustand, aktion)      |  + Spielaktionen
        v                                  v
TGBruecke (connector.html)  <——  Spielvertrag (/api/vertrag)
        |                          aus spiele/multiplayer-register.js
        v
Connector-Raum (server.go): Identität, Raum, Chat, Anwesenheit, Token
        |
        +—— Einladung + automatischer Eintritt + Start (einladung.go, auto_partie.go)
        |
        +—— Übertragung: Profil „runde“ = HTTP, Profil „echtzeit“ = /api/echtzeit
```

- **Eine Quelle für Spieldaten:** `spiele/multiplayer-register.js` (63 Spiele).
  Kennung, Name, Seite, API, `min`, `max`, `profil`, `eintritt`, `art`, optional
  `fensterApi` und `einstellungen`. Der Go-Teil liest sie über
  `spielvertrag.go`; die Seite liest sie über `/api/vertrag`. Kein Teil des
  Connectors führt eine eigene Spieleliste.
- **Eine Identität, ein Raum:** Kennung, Token, Gerät, Chat, Anwesenheit gelten
  für alle Spiele und beide Profile. Der private Raum einer Einladung ist ein
  normaler Raum; das Token wandert beim Wechsel mit (`tokenUmziehen`).
- **Ein Eintritt:** Einladung → Annahme → beide im selben Raum → beide Seiten
  laden → Startsignal. Gesteuert vom Server (`auto_partie.go`), nicht von den
  Spielen.
- **Zwei Profile, ein Unterschied:** nur die Übertragung des Spielzustands.

## 2. Der Spielvertrag (verbindliche Schnittstelle)

`GET /api/vertrag` → alle Verträge, `GET /api/vertrag?spiel=<id>` → einer:

```json
{
  "id": "cabo", "name": "Cabo", "pfad": "/spiele/…/cabo.html", "api": "cabo",
  "art": "tisch", "profil": "runde", "eintritt": "standard",
  "min": 2, "max": 4, "einstellungen": {"…": "…"},
  "aktionen": ["create", "join", "ready", "start"]
}
```

| Feld | Bedeutung |
| --- | --- |
| `id`, `name`, `pfad` | Kennung in der Adresse, Anzeigename, Spielseite |
| `api` | Endpunkt ohne `/api/`; der Connector hängt ihn davor |
| `profil` | `runde` (HTTP) oder `echtzeit` (Kanal) |
| `eintritt` | `standard` (create/join/ready/start), `einladung` (invite/accept im Spiel), `gemeinsam` (nur beitreten) |
| `min`, `max` | erforderliche und höchste Spielerzahl – zentrale Quelle für Einladung und Start |
| `einstellungen` | vom Spiel hinterlegte Startwerte (z. B. Rundenzahl, Variante); der Connector erfindet keine |
| `fensterApi` | Name der Fensterschnittstelle (`window.GeckoVolley`); ersetzt den Eintrag in der alten Namensliste |
| `aktionen` | was der Connector selbst aufruft – abgeleitet aus `eintritt` |

Die **Fensterschnittstelle** eines Spiels bleibt wie in Schnittstelle 2.0:
`start({stil, online:{id, name, marke}})`, `bereit`, optional `zustand`,
`einstellungen`, `aktion(name, daten)`, `stop`. Neu ist nur, dass der Connector
den Namen aus dem Vertrag liest und das Spiel damit ohne Änderung an der
Connector-Seite angeschlossen werden kann.

## 3. Automatischer Eintritt und Start

1. Gastgeber öffnet ein Spiel online und lädt ein: `POST /api/einladung`
   `action=senden` mit `spiel`. Der Server legt den privaten Raum an, setzt den
   Gastgeberplatz hinein und **reserviert** den Gastplatz.
2. Weitere Einladungen desselben Gastgebers zum selben Spiel landen im selben
   Raum; über `max` hinaus antwortet der Server mit 409 „Der Tisch ist voll.“
3. `annehmen` setzt den Gast mit Kennung, Name und Gerät aus dem gemeinsamen
   Raum in den privaten Raum; beide Clients wechseln selbst dorthin und öffnen
   die Spielseite.
4. Sobald **alle reservierten Plätze** ihre Seite gemeldet haben
   (`POST /api/partie … action=seite`) und `min` erreicht ist, ruft der Server
   die Spiel-API auf: `create` (Host), dann `join` für **alle** (wiederholbar,
   falls die Seite den Tisch schon selbst eröffnet hat), dann `ready` für alle,
   dann `start` – von jedem Platz aus, bis das Spiel einen annimmt (bei
   Echtzeitspielen eröffnet die Seite den Tisch, ihr Host ist der richtige).
5. „Läuft“ gilt erst, wenn das Spiel den Start annimmt. Sonst bleibt der Plan
   offen und `fehler` nennt den Grund des Spiels („zu wenige Spieler“ …).

Ablehnung, Fristablauf (2 min), ausdrückliches Verlassen und Verbindungsabbruch
sind geregelt: Platz freigeben, Raum nur schließen, wenn niemand mehr erwartet
wird, Annahme nachholen, `autoWiederAufnehmen` führt nach einem Neuladen zurück
in die laufende Partie (`GET /api/partie` ohne Raum).

## 4. Übertragungsprofile

| | `runde` | `echtzeit` |
| --- | --- | --- |
| Zustand | `GET /api/<spiel>` (Poll 1 s, Seite entscheidet) | `/api/echtzeit` (WebSocket, 60 Hz Simulation, 30 Hz Schnappschüsse, Sequenzen, acks) |
| Aktionen | `POST /api/<spiel>?action=…` | Eingaben über den Kanal (`{t:"i",s,x,j}`), Bestätigung je Sequenz |
| Wiederverbindung | Neuladen, `autoWiederAufnehmen` | Kanal neu verbinden, erster Schnappschuss sofort |
| Wer rechnet | das Spiel (Server) | Simulation im Spiel, Kanal transportiert nur |
| Spiele heute | 54 | 9 (pong, geckovolley, geckoreborn, tron, bomberman, bubble, snake, schlangen, doodlejump) |

Beide Profile benutzen dieselbe Anmeldung, Identität, Raumverwaltung, Einladung
und Wiederaufnahme. Der Unterschied liegt ausschließlich in der Übertragung.

## 5. Spielbrücke (Client)

`TGBruecke.anmelden({id, …})` holt den Vertrag (`TGBruecke.vertrag(id)`), merkt
sich Profil, Eintritt und Spielerzahlen und stellt bereit:

- `an()` – Brücke für die geöffnete Partie anschalten (Zuhörer, Takt, Stand)
- `vorStand(api, game)` – vor jedem Stand die Rolle setzen (Marke, Gegner),
  reine Anzeige; der Standhaken darf mit `null` ablehnen (Zuschauer)
- `meldungen` – Ereignisse, die nur die Statuszeile betreffen (Sieg, Remis),
  ohne Netzwerkaufruf
- `dynamisch(d)` – je Ereignis den API-Aktionsnamen aus `detail` bestimmen
  (UNO schickt alle Absichten als `uno:aktion` mit `detail.aktion`); leer
  heißt: nichts senden
- `ohneStand()` – was die Statuszeile zeigt, solange im Raum keine Partie des
  Spiels liegt; liefert `{text, knoepfe}` (Halma, Domino, Gänsespiel,
  Schiffe, Chicago, Kniffel und Ship Captain Crew bieten dort „Partie
  eröffnen“ an, Cabo, Baccara, 17 und 4, Sechsundsechzig, Uno, Poker,
  Schwimmen, Skyjo und Mau Mau „Tisch eröffnen“) und ersetzt die frühere
  Sonderzeile je Spiel. Antwortet die Abfrage mit 404, gilt das als „keine
  Partie im Raum“ – der Leerzustand erscheint statt eines Platzhalters.
- Die Zuhörer hängen am Dokument des Rahmens, nicht am Fenster: Ein Neuladen
  des Rahmens behält das Fenster, bekommt aber ein neues Dokument, und die
  Brücke meldet sich dort neu an.
- `refresh()` – Zustand holen, Statuszeile und Knöpfe setzen
- `senden(aktion, daten)` – Aktion mit Sperre gegen Doppelsenden
- `standSchieben(game)` – Zustand in die Seite geben
- `taktStarten()` / `taktStoppen()`

Die Ereignisse der Seite kommen als `praefix:name` und werden über die
Aktionsliste des Vertrags auf Spielaktionen abgebildet. Damit braucht ein neues
Spiel nur seine Seite, seine API und einen Registereintrag; es baut weder Raum
noch Einladung noch Übertragung selbst.

## 6. Neues Spiel anschließen (Checkliste)

1. Seite bauen, die lokal allein läuft (Offline bleibt Pflicht) und im Fenster
   `window.<Name>` mit `start`, `bereit`, `zustand`, `aktion` anbietet.
2. Spiel-API mit `create`, `join`, `ready`, `start` und den eigenen Aktionen
   (Go: `spielApi`-Eintrag).
3. Registereintrag in `spiele/multiplayer-register.js`: `id`, `name`, `kat`,
   `pfad`, `api`, `min`, `max`, `profil`, `eintritt`, `art`, `text`, bei Bedarf
   `fensterApi` und `einstellungen`.
4. `go test ./...` – `spielvertrag_test.go` prüft Vollständigkeit, Profil,
   Eintritt und die Übereinstimmung mit `spielApi`.
5. Zwei Clients: Einladung → Annahme → Auto-Start → Aktion → Zustand →
   Neuladen (Wiederaufnahme).

## 7. Migrationsstand aller 63 Spiele

Gemessen am 08.12.2026 gegen einen laufenden Connector: je Spiel ein eigener
privater Raum, zwei Spieler, dann `create`/`join`/`ready`/`start` und
Zustandsabruf. „trägt“ heißt: der einheitliche Eintritt funktioniert mit der
echten Spiel-API. Die Spalte „create/join/start“ nennt die Statuscodes des
Eintrittslaufs; ein `400` heißt, dass die Spiel-API diese Aktion nicht kennt
(eigene Einladung `invite/accept`), nicht dass der Eintritt trägt. Nach dem
Register stehen 45 Spiele auf `standard`, 17 auf `einladung`, 1 auf
`gemeinsam` (malen).

Nachtrag 8.12.2026: Die acht Würfelspiele, Doodle Jump und Risiko haben eine
Statuszeile im Connector (Titel, Am-Zug/Phase, Ergebnis; im leeren Raum
„Runde/Rennen/Partie eröffnen“). Seit demselben Tag melden die acht
Würfelspiele ihre geladene Seite über `WuerfelOnline`
(`spiele/wuerfelspiele/online.js`), Risiko über `window.Risiko`; beide stehen
als `fensterApi` im Register. Der automatische Eintritt legt die Partie damit
selbst an (Zwei-Client-Läufe, siehe Abschnitt 10).

| Spiel | Art | Profil | min–max | create/join/start | Stand |
| --- | --- | --- | --- | --- | --- |
| `kniffel` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `zehntausend` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `maexchen` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `chicago` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `shipcrew` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `pig` | tisch | runde | 2–4 | 200/200/200 | trägt |
| `der-turm` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `eins-bis-sechzehn` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `fenster` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `rentmeister` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `streichhoelzer` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `teure-sieben` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `unter-oder-ueber` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `wuerfelpoker` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `doodlejump` | tisch | echtzeit | 2–6 | 200/200/200 | trägt |
| `skyjo` | tisch | runde | 2–8 | 200/200/200 | trägt |
| `maumau` | tisch | runde | 2–7 | 200/200/200 | trägt |
| `uno` | tisch | runde | 2–4 | 200/200/409 | offen: Erst müssen alle Spieler BEREIT drücken. |
| `schwimmen` | tisch | runde | 2–9 | 200/200/200 | trägt |
| `arschloch` | tisch | runde | 3–9 | 200/200/409 | offen: Arschloch braucht mindestens drei Spieler am Tisch. |
| `poker` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `cabo` | tisch | runde | 2–4 | 200/200/200 | trägt |
| `siebzehn` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `baccara` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `sechsundsechzig` | tisch | runde | 2–2 | 200/200/200 | trägt |
| `tictactoe` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `viergewinnt` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `dame` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `paare` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `menschaerger` | tisch | runde | 2–4 | 200/200/200 | trägt |
| `kaesekaestche` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `sim` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `kalaha` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `streichholzspiel` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `muehle` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `reversi` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `hold` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `mastermind` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `memory` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `halma` | tisch | runde | 2–6 | 400/409/409 | offen: Für Klassisches Halma sind 2, 4 Spieler erlaubt. |
| `risiko` | tisch | runde | 2–6 | 200/200/409 | offen: PA82 ist noch nicht bereit. |
| `labyrinth` | tisch | runde | 2–4 | 200/200/200 | trägt |
| `schach` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `go` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `backgammon` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `schiffe` | tisch | runde | 2–2 | 200/200/200 | trägt |
| `bingo` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `domino` | tisch | runde | 2–2 | 200/200/200 | trägt |
| `schlangen` | tisch | echtzeit | 2–4 | 200/200/200 | trägt |
| `gaensespiel` | tisch | runde | 2–4 | 200/200/200 | trägt |
| `pong` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `geckovolley` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `geckoreborn` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `tron` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `bomberman` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `bubble` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `snake` | tisch | echtzeit | 2–2 | 200/200/200 | trägt |
| `tetris` | einladung | runde | 2–2 | 400/400/400 | eigene Einladung (invite/accept) |
| `einsxeins` | tisch | runde | 2–7 | 200/200/200 | trägt |
| `galgen` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `quizshow` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `wortsuche` | tisch | runde | 2–6 | 200/200/200 | trägt |
| `malen` | gemeinsam | runde | 2–8 | 400/400/400 | kein Start (Malbrett) |

### Was am Eintritt noch fehlt

- **17 Spiele mit eigener Einladung** (`art: einladung`): tictactoe,
  viergewinnt, dame, paare, kaesekaestche, sim, kalaha, streichholzspiel,
  muehle, reversi, hold, mastermind, memory, schach, go, backgammon, tetris.
  Ihre API kennt `invite/accept/decline` statt `create/join/ready/start`; ein
  `create` quittiert sie mit 400. Neun von ihnen (tictactoe, viergewinnt,
  dame, muehle, reversi, mastermind, memory, go, backgammon) laufen trotzdem
  über `TGBruecke` und sind mit zwei Clients geprüft. Die übrigen acht
  (paare, kaesekaestche, sim, kalaha, streichholzspiel, hold, tetris, schach)
  sind Sonderwege bzw. alte Brücke; für einen einheitlichen Eintritt bekommen
  sie einen Adapter (invite → create, accept → join) oder die vier
  Standardaktionen.
- **`halma`**: create verlangt eine Variante/Spielerzahl („Für Klassisches
  Halma sind 2, 4 Spieler erlaubt“). Einstellungen im Register hinterlegen.
- **`shipcrew`**: create verlangt `runden` (1, 3, 5 oder 10).
- **`risiko`**: eigener Raumablauf (`modus`, `pause`), Start erst nach
  Bereitschaft beider – braucht einen Adapter.
- **`uno`**: startet erst, wenn wirklich alle bereit sind; mit zwei Spielern
  meldet die API 409, wenn die Bereitschaft nicht beide erreicht hat.
- **`arschloch`**: min 3 – der Eintritt trägt, sobald drei Spieler eingeladen
  sind (Probe mit zwei Spielern ergibt zu Recht 409).
- **`malen`**: gemeinsames Brett ohne Start (Profil `runde`, Eintritt
  `gemeinsam`).

## 8. Getestet und nur untersucht

**Mit mehreren Clients durchgespielt (echte Browser, echter Server):**

| Spiel | Profil | Was geprüft wurde |
| --- | --- | --- |
| Pig | runde | Einladung → Auto-Beitritt → Auto-Start, Wurf auf beiden Seiten, späte Annahme, Abbruch, Mobil + PC |
| 10.000 | runde | Einladung mit anderem Gastgeber, drei Spieler in einer Partie |
| Cabo | runde | Karte: Auto-Start, beide im privaten Raum, Startphase „zwei Karten anschauen“ |
| Domino | runde | Brett: Auto-Start, gleicher Stand auf beiden Seiten |
| Gecko Volley | echtzeit | Auto-Start über die Seite, Ball bewegt sich (x 799 → 305), Stand 3:1, Kanal aktiv |
| Tic Tac Toe | runde | Einladung → privater Raum → Auto-Start, Rollen X/O, Zug auf beiden Brettern, Antwort, Partieende, neue Runde über den Spielknopf, Neuladen des einen Clients | 13 Prüfungen grün |
| Vier gewinnt | runde | Einladung → Auto-Start, sieben Spalten, Stein und Antwort auf beiden Brettern gleich, Neuladen | 11 Prüfungen grün |
| Memory | runde | Einladung → Auto-Start, sechzehn Karten, Aufdecken ändert den Serverstand, beide Bretter gleich, Punkte, Neuladen | 13 Prüfungen grün |
| Mühle | runde | Einladung → privater Raum → Auto-Start, Rolle Rot, Setzen und Antwort auf beiden Brettern gleich, Zugwechsel, dritter Zug, Neuladen | 13 Prüfungen grün |
| Dame | runde | Einladung → Auto-Start, Auswahl und Ziel über das Brett, Zug und Antwort auf beiden Brettern gleich, Zugwechsel, Neuladen | 15 Prüfungen grün |
| Halma | runde | Einladung → Auto-Start mit zwei Sitzen, Zug über das Brett, Zugnummer und Belegung in beiden Rahmen gleich, Statuszeile, Neuladen | 13 Prüfungen grün |
| Halma (leerer Raum) | runde | keine Partie: „noch keine Partie im Raum“ + „Partie eröffnen“ → Lobby mit Bereit/Spiel starten/Zum Spiel | 4 Prüfungen grün |
| Domino | runde | Einladung → Auto-Start, sieben Steine je Hand, Stein über die Hand gelegt, Kette auf beiden Brettern gleich, Zugwechsel, Antwort des zweiten Spielers, Neuladen | 16 Prüfungen grün |
| Gänsespiel | runde | Einladung → Auto-Start, zwei Figuren, Wurf über den Knopf, Würfel und Felder in beiden Rahmen gleich, Neuladen | 11 Prüfungen grün |
| Schiffe | runde | Einladung → Auto-Start, beide Flotten gesetzt, Schuss auf dem Server, Treffer in beiden Rahmen gleich, Statuszeile, Neuladen | 13 Prüfungen grün |
| Schiffe (leerer Raum) | runde | keine Partie: „noch keine Partie im Raum“ + „Partie eröffnen“ → Lobby mit 1 von 2 Plätzen und Bereit | 5 Prüfungen grün |
| Chicago | runde | Einladung → Auto-Start, Wurf über den Knopf, gleicher Wurf in beiden Rahmen, Weitergeben wechselt den Spieler, Statuszeile, Neuladen | 12 Prüfungen grün |
| Kniffel | runde | Einladung → Auto-Start, Wurf über den Knopf, gleicher Wurf in beiden Rahmen, Statuszeile, Neuladen | 11 Prüfungen grün |
| Shipcrew | runde | Einladung → Auto-Start, Wurf über den Knopf, gleicher Stand (Zug und Würfe) in beiden Rahmen, Statuszeile, Neuladen | 11 Prüfungen grün |
| Chicago, Kniffel, Shipcrew (leerer Raum) | runde | keine Partie: „noch keine Runde im Raum“ + „Partie eröffnen“ → Lobby mit 1 von 6 Plätzen und Bereit | je 5 Prüfungen grün |
| Cabo | runde | Einladung → Auto-Start, Startphase „zwei Karten anschauen“ über die Brücke, Ziehen und Abwerfen auf dem Server, Zugwechsel, gleiche Hände in beiden Rahmen, Statuszeile, Neuladen | 12 Prüfungen grün |
| Baccara | runde | Einladung → Auto-Start mit Bank, Bank legen und Einsatz über die Brücke, Karten geben, gleicher Stand (Punkte, Runde) in beiden Rahmen, Statuszeile, Neuladen | 12 Prüfungen grün |
| 17 und 4 | runde | Einladung → Auto-Start mit Bank, Bank und Einsatz über die Brücke, Karten geben, Ziehen auf dem Server, gleicher Stand in beiden Rahmen, Statuszeile, Neuladen | 13 Prüfungen grün |
| Sechsundsechzig | runde | Einladung → Auto-Start, Karte über die Brücke gespielt, Tisch in beiden Rahmen gleich, Statuszeile mit Augen, Neuladen | 11 Prüfungen grün |
| Uno | runde | Einladung → Auto-Start, Ziehen über das eine Ereignis `uno:aktion` (dynamische Zuordnung), Handkarten auf dem Server, gleicher Stand in beiden Rahmen, Statuszeile, Neuladen | 8 Prüfungen grün |
| Poker | runde | Einladung → Auto-Start mit Blinds, Fold über die Brücke, Showdown und Notiz auf dem Server, gleicher Tisch in beiden Rahmen, Statuszeile mit Pot, Neuladen | 8 Prüfungen grün |
| Schwimmen | runde | Einladung → Auto-Start, Klopfen über die Brücke, letzter Durchgang und Zugwechsel auf dem Server, gleicher Stand in beiden Rahmen, Statuszeile, Neuladen | 8 Prüfungen grün |
| Skyjo | runde | Einladung → Auto-Start mit zwei verdeckten Karten, Aufdecken im Setup und Ziehen über die Brücke, gleicher Stand in beiden Rahmen, Statuszeile, Neuladen | 9 Prüfungen grün |
| Lügen Mäxchen | runde | Einladung → Auto-Start, Wurf über die Brücke, Ansage 2-1 auf dem Server, Zugwechsel, gleiche Runde in beiden Rahmen, Statuszeile, Neuladen | 9 Prüfungen grün |
| Arschloch | runde | Einladung → Auto-Start mit drei Clients (drei Plätze nötig), Karte über die Brücke gespielt, gleicher Trick in beiden Rahmen, Statuszeile, Neuladen | 8 Prüfungen grün |
| Doodle Jump | echtzeit | Einladung → Auto-Start, gemeldete Höhe auf dem Server, beide Rahmen im Rennen, Statuszeile mit Höhen, Neuladen | 8 Prüfungen grün |
| Backgammon | runde | Einladung über die Spiel-API → Blau nimmt über den Lobby-Knopf an, Wurf über den Knopf, Zug über das Brett, Würfel und Steine in beiden Rahmen gleich | 12 Prüfungen grün |
| Go | runde | Einladung über die Spiel-API → Lobby-Knopf, Zug 4/4 über das Brett, Pass des zweiten Spielers, Stein in beiden Rahmen an derselben Stelle | 10 Prüfungen grün |
| Bingo | runde | „Runde eröffnen“ am leeren Tisch, Beitritt (die Seite tritt im Online-Modus selbst bei), zwei Bereitschaften, Start, Ziehen, Markieren einer gezogenen Zahl, ungültige Marke wird nicht gesendet | 13 Prüfungen grün |
| Mau Mau | runde | „Tisch eröffnen“ am leeren Tisch, Beitritt und zwei Bereitschaften über die Lobby-Knöpfe, Start, 38–85 Kartenzüge (ziehen, legen, behalten, Farbwahl), Zugwechsel, Spielende mit Sieger, neue Runde per `maumau:reset`, Rahmen-Wiedereintritt | 17 Prüfungen grün |
| Mastermind | runde | Einladung über die Spiel-API → „Einladung annehmen“/„Ablehnen“ der Lobby, Rateversuche beider Seiten bis zum Ende (24), gleiche Reihen in beiden Rahmen, Spielende, neue Runde per `mastermind:neu` | 14 Prüfungen grün |
| Reversi | runde | Einladung über die Spiel-API → Lobby-Knopf, vollständige Partie über das Brett (60 Züge) bis zum Ergebnis, gleiches Brett in beiden Rahmen, Spielende, neue Runde per `reversi:neu` | 14 Prüfungen grün |
| Cabo, Baccara, 17 und 4, Sechsundsechzig (leerer Raum) | runde | keine Partie: eigener Hinweis + „Tisch eröffnen“ → Lobby mit einem Platz und Bereit | je 6 Prüfungen grün |
| Uno, Poker, Schwimmen, Skyjo (leerer Raum) | runde | keine Partie: eigener Hinweis + „Tisch eröffnen“ → Lobby mit einem Platz und Lobby-Knopf (Skyjo über 404) | je 6 Prüfungen grün |

**Nur gemessen (ein Eintrittslauf je Spiel, keine Partie gespielt):** 24 der
63 Spiele – Statuscodes und Zustand, kein Spielzug. Für diese 24 fehlt ein
ausreichender Zwei-Client-Test; 39 Spiele haben einen, davon 4 bis zum
Spielende. Kein Spiel ist offline.

**Nur statisch geprüft:** die Fensterschnittstellen der Spiele, die noch keine
`TGBruecke`-Anmeldung haben (ihre Seiten und ihre Go-APIs wurden gelesen, nicht
im Browser gespielt).

## 9. Offene Punkte

1. Eintrittsadapter für die 17 Einladungsspiele (invite/accept → standard).
2. `halma`, `shipcrew`, `risiko`, `uno` mit hinterlegten Startwerten bzw.
   Adapter versehen.
3. Die übrigen 4 alten Einzelbrücken in `connector.html` (`labBrueckeAn`,
   `malBrueckeAn`, `quizshowBrueckeAn`, `schachBrueckeAn`) auf
   `TGBruecke.anmelden` umstellen – der Eintritt ist schon vereinheitlicht,
   die Status- und Knopf-Logik noch nicht. Umgestellt sind Pig, 10.000,
   Tic Tac Toe, Vier gewinnt, Memory, Mühle, Dame, Halma, Domino,
   Gänsespiel, Schiffe, Chicago, Kniffel, Ship Captain Crew, Cabo, Baccara,
   17 und 4, Sechsundsechzig, Uno, Poker, Schwimmen, Skyjo, Lügen Mäxchen,
   Arschloch, Doodle Jump, Backgammon, Go, Bingo, Mau Mau, Mastermind und
   Reversi.
4. Die 28 Sonderwege ohne Brückenanmeldung abbauen oder als Ausnahmen
   festschreiben: acht Würfelspiele (der-turm, eins-bis-sechzehn, fenster,
   rentmeister, streichhoelzer, teure-sieben, unter-oder-ueber, wuerfelpoker),
   sieben Einladungsspiele (paare, kaesekaestche, sim, kalaha,
   streichholzspiel, hold, tetris) und dreizehn weitere (menschaerger,
   risiko, schlangen, pong, geckovolley, geckoreborn, tron, bomberman,
   bubble, snake, einsxeins, galgen, wortsuche).
5. Echtzeitprofile außer Gecko Volley an den Kanal anschließen (die Seiten
   bringen eigene WS-Clients mit; sie werden auf `TGBruecke`-Meldungen
   umgestellt, nicht auf neue Eigenbauten).
6. `malen` bleibt bewusst ohne Start.
7. (erledigt 8.12.2026) Die acht Würfelspiele und Risiko melden ihre geladene
   Seite über `WuerfelOnline` bzw. `window.Risiko`; der automatische Eintritt
   startet sie ohne Lobby-Klick. Die Statuszeile bleibt als Rückfall.

## 10. Nachweisbare Größen (08.12.2026)

- 63 Spiele im Vertrag, 63 zentrale Einträge; `go test ./...` grün
  (connector 89,1 s, connector-online 56,7 s).
- 45 der 63 stehen im Register auf `standard`, 17 auf `einladung`, 1 auf
  `gemeinsam` (malen). Ein 400 im Eintrittslauf ist kein tragender Eintritt.
- 9 Spiele im Echtzeitprofil, 54 im Rundenprofil.
- Statuszeile: 10 Spiele fragen ihren Stand im Connector ab (acht
  Würfelspiele, Doodle Jump, Risiko); Zwei-Client-Lauf „Der Turm“ 22
  Prüfungen grün, Statuszeilen aller zehn im leeren Raum geprüft.
- Automatischer Eintritt: alle acht Würfelspiele und Risiko mit zwei Clients
  geprüft (Einladung → Start ohne Klick, echte Aktion, gleicher Stand,
  Neuladen); die fünf übrigen Würfelspiele zusätzlich auf Start und
  Statuszeile.
- Automatischer Eintritt, zweite Gruppe: Kniffel, 10.000, Mäxchen, Chicago
  und Pig (Schnittstelle `Pick`) mit zwei Clients geprüft – Start ohne Klick,
  je ein Zug bis zum Wechsel, gleicher Stand, keine Seitenfehler.
- Automatischer Eintritt, dritte Gruppe: die zehn Kartenspiele mit zwei
  Clients, Arschloch mit drei (es verlangt drei Plätze) – Start ohne Klick,
  je eine echte Aktion (Karte, Tausch, Passen, Bank legen), gleicher
  gemeinsamer Stand, keine Seitenfehler.
- Automatischer Eintritt, vierte Gruppe: 14 Brettspiele mit zwei Clients bis
  zur echten Aktion geprüft – Tic Tac Toe, Vier gewinnt, Dame, Reversi, Memory,
  Bingo, Domino, Käsekästchen, Schlangen und Leitern, Gänsespiel, Go, Backgammon,
  Kalaha, Mühle (Start ohne Klick, Klick ändert den Serverstand, gleicher
  gemeinsamer Stand, keine Seitenfehler). Neun weitere bleiben mit ihrer
  `fensterApi` registriert und sind noch nicht fertig angebunden: Paare finden
  (Seite lehnt Online ab), 21 Streichhölzer (Serverpartie startet nicht), Sim,
  Hold the Line, Mastermind, Halma, Labyrinth, Schach, Schiffe versenken.
  Messhinweis: Brettspielseiten reihen einen Klick hinter ihre laufende Abfrage;
  ohne 10 s Wartezeit wird ein Treffer als Fehlschlag gewertet.
- Ein `/api/vertrag`-Ruf liefert alle 63 Verträge (einmal je Seite, ~14 KB).
- 31 Spiele laufen über `TGBruecke` (Pig, 10.000, Tic Tac Toe, Vier gewinnt,
  Memory, Mühle, Dame, Halma, Domino, Gänsespiel, Schiffe, Chicago, Kniffel,
  Ship Captain Crew, Cabo, Baccara, 17 und 4, Sechsundsechzig, Uno, Poker,
  Schwimmen, Skyjo, Lügen Mäxchen, Arschloch, Doodle Jump, Backgammon, Go,
  Bingo, Mau Mau, Mastermind, Reversi), 4 alte Einzelbrücken stehen noch in
  `connector.html` (labyrinth, malen, quizshow, schach), 28 sind Sonderwege
  (Abschnitt 9). 9 Spiele haben keinen ausreichenden Zwei-Client-Test.

Behoben am 08.12.2026: Die generische Brücke rief ihren Start-Ruf
(`start({online:…})`) nie auf – er hing an einer Funktion, die niemand
aufrief. Dadurch hielt sich 10.000 für ein lokales Spiel und führte den
Würfelknopf lokal aus, statt `zehntausend:wurf` zu senden. Jetzt ruft die
Brücke beim Anhängen je Dokument einmal `start` und startet ihren eigenen
Takt. Geprüft mit zwei Clients: Würfeln kommt beim Server an, beide Seiten
zeigen denselben Wurf, Zugwechsel und zweiter Wurf laufen (11 Prüfungen),
die 14 Brettspiele bleiben grün.
