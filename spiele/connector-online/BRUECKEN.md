> Connector 2.0: Architektur, Spielvertrag, aktueller Registerstand und Migrationsstand stehen in `CONNECTOR2.md` (Abschnitt 11: Etappe 3, Stand 23.12.2026).

# Generische Online-Brücke 2.0

Stand: 23. Dezember 2026. Das Register enthält **84** Spiele in 4 Kategorien
(73 rundenbasiert, 11 Echtzeit; 67 Standard, 16 Einladung, 1 gemeinsam).
**49** Spiele melden sich über `TGBruecke.anmelden` an, **4** hängen an ihren
alten Einzelbrücken (`labBrueckeAn`, `malBrueckeAn`, `quizshowBrueckeAn`,
`schachBrueckeAn`), **31** haben keine Brückenanmeldung. Die Zwei-Client-Zählung
dieses Dokuments (39 Nachweise, 24 offen) ist die historische Aufnahme vom
8. Dezember 2026 (damals 63 Register-Spiele); die aktuelle Prüfübersicht steht
in `PRUEFUEBERSICHT.md`.

## Ziel

Ein Spiel meldet seine Online-Anbindung mit **einer Konfiguration** an. Die
fünf bisherigen Einzelfunktionen (Spiel im Rahmen finden, Stand schieben,
Ereignisse zuhören, Aktion senden, Takt) macht die Brücke. Die Spielregeln
bleiben vollständig draußen: Was ein Stand ist und was eine Aktion bewirkt,
entscheidet das Spiel bzw. `/api/<spiel>`.

## Konfiguration

```js
const BRUECKE = TGBruecke.anmelden({
  id: "pig",              // Spielkennung (Register, /api/<id>, framePartie)
  api: "/api/pig",        // API-Pfad
  spielName: "Pick",      // Name des Seitenobjekts (window.Pick)
  praefix: "pig",         // Ereignisnamen: pig:wurf, pig:sichern, …
  statusId: "pig",        // Kennung für die Statuszeile
  takt: { spiel: 1000, lobby: 1500 },   // Synchronisierungsintervall in ms

  // unterstützte Aktionen: Ereignis → API-Aktion (optional mit Datenauswahl)
  aktionen: {
    wurf: "wuerfeln",
    sichern: "sichern",
    neu: "naechste",
    create: "create", beitreten: "join", bereit: "ready", start: "start"
  },
  // Spielstandempfang: was die Seite als aktion("stand", …) bekommt
  stand: game => ({ spiel: game, ich: { id: sessionID } }),
  // Start: Online-Modus anmelden
  start: api => api.start({ online: { id: sessionID, name: aktuellerName() }, stil: stilFuerSpiel() }),
  // Ohne Partie im Raum: Text und Knopf der Statuszeile
  ohneStand: () => ({
    text: "Pig: noch keine Runde im Raum.",
    knoepfe: [{ text: "Partie eröffnen", ausfuehren: () => BRUECKE.senden("create", {}) }]
  }),
  // Statusdarstellung
  status: (game, ich, liste) => "Pig läuft – … Am Zug: " + liste[game.zug].name + ".",
  knoepfe: (game, ich) => ich ? [{ text: "Zum Spiel", ausfuehren: () => openGame(gamePath("pig"), null, "online") }] : [],
  lobbyStatus: (game, ich, liste) => "Pig: " + liste.length + " am Tisch – der Gastgeber startet.",
  lobbyKnoepfe: (game, ich) => lobbyKnoepfe("pig", ich)   // Mitspielen/Start
});
```

Die Brücke ist danach über `BRUECKE.an()`, `BRUECKE.refresh()`,
`BRUECKE.taktStoppen()` erreichbar. `aktivierte Spiele` stehen in
`TGBruecke.spiele[id]`.

Spiele, die ihre Partie im Rahmen selbst führen (Halma, Domino,
Gänsespiel, Kniffel, Ship Captain Crew), liefern aus `stand` `null`: Die
Brücke schiebt dann keinen Stand, sondern hält nur Statuszeile, Lobby und
Knöpfe. Schiffe versenken und Chicago bekommen den Stand über
`aktion("stand")` und melden Schuss, Flotte, Würfe und Neustart als
Ereignisse.

## Was die Brücke macht

1. **Spiel finden:** `apiImRahmen()` und Namensvergleich (`spielName`).
2. **Stand holen:** `GET <api>?room=…&id=…` im Takt (`takt.spiel`, nur wenn
   die Partie im Rahmen offen und der Tab sichtbar ist).
3. **Stand hineinschieben:** `aktion("stand", konfig.stand(game, spiel))`;
   liefert `stand` `null`, bleibt die Anzeige des Spiels unberührt.
4. **Absichten annehmen:** je Ereignis `praefix:<name>` →
   `POST <api>?action=<aktion>` mit `{id, …daten}`; eine Aktion zur Zeit
   (`sendet`-Sperre), danach sofort ein frischer Stand. Schickt ein Spiel
   alle Absichten unter einem Ereignis (`uno:aktion`), bestimmt
   `dynamisch: d => …` den Aktionsnamen; leer heißt: nichts senden.
5. **Status und Knöpfe:** `status`/`knoepfe` in der Partie,
   `lobbyStatus`/`lobbyKnoepfe` in der Lobby (Mitspielen, Bereit, Los).
6. **Wiederbeitritt:** Die Brücke merkt den letzten Stand und schiebt ihn beim
   erneuten Öffnen des Rahmens hinein – ohne Zutun des Spiels.
7. **Ohne Partie:** `ohneStand()` setzt Text und Knopf („Partie eröffnen“),
   solange im Raum keine Partie des Spiels liegt.

## Regeln, die bleiben

- Kein Regelcode, keine Punkte, keine Zuglogik im Connector.
- Eine Aktion wird nie doppelt gesendet (`sendet`-Sperre gegen Doppelklick).
- Fehlgeschlagene Aktionen melden sich, ändern aber keinen Stand.

## Umstellung und Stand

Die Tabelle und die Zählungen 31/4/28 in diesem Abschnitt sind der historische
Stand vom 8. Dezember 2026 (63 Register-Spiele). Am 23.12.2026 stehen 84
Spiele im Register: 49 über `TGBruecke.anmelden`, 4 alte Einzelbrücken, 31 ohne
Brückenanmeldung.

| Spiel | Adapter | Brücke | Zwei Clients |
|---|---|---|---|
| Pig | `window.Pick` | `BRUECKE_PIG` | **ja** (8.12.2026) |
| 10.000 | `window.Zehntausend` | `BRUECKE_ZEHNTAUSEND` | **ja** (8.12.2026) |
| Tic Tac Toe | `window.TicTacToe` | `BRUECKE_TICTACTOE` | **ja** (8.12.2026) |
| Vier gewinnt | `window.VierGewinnt` | `BRUECKE_VIERGEWINNT` | **ja** (8.12.2026) |
| Memory | `window.Memory` | `BRUECKE_MEMORY` | **ja** (8.12.2026) |
| Mühle | `window.Muehle` | `BRUECKE_MUEHLE` | **ja** (8.12.2026) |
| Dame | `window.Dame` | `BRUECKE_DAME` | **ja** (8.12.2026) |
| Halma | `window.Halma` | `BRUECKE_HALMA` | **ja** (8.12.2026) |
| Domino | `window.Domino` | `BRUECKE_DOMINO` | **ja** (8.12.2026) |
| Gänsespiel | `window.Gaensespiel` | `BRUECKE_GAENSE` | **ja** (8.12.2026) |
| Schiffe versenken | `window.SchiffeVersenken` | `BRUECKE_SCHIFFE` | **ja** (8.12.2026) |
| Chicago | `window.Chicago` | `BRUECKE_CHICAGO` | **ja** (8.12.2026) |
| Kniffel | `window.Kniffel` | `BRUECKE_KNIFFEL` | **ja** (8.12.2026) |
| Ship Captain Crew | `window.ShipCaptainCrew` | `BRUECKE_SHIPCREW` | **ja** (8.12.2026) |
| Cabo | `window.Cabo` | `BRUECKE_CABO` | **ja** (8.12.2026) |
| 17 und 4 | `window.Siebzehn` | `BRUECKE_SIEBZEHN` | **ja** (8.12.2026) |
| Sechsundsechzig | `window.Sechsundsechzig` | `BRUECKE_SECHSUNDSECHZIG` | **ja** (8.12.2026) |
| Uno | `window.Uno` | `BRUECKE_UNO` | **ja** (8.12.2026) |
| Poker | `window.Poker` | `BRUECKE_POKER` | **ja** (8.12.2026) |
| Schwimmen | `window.Schwimmen` | `BRUECKE_SCHWIMMEN` | **ja** (8.12.2026) |
| Skyjo | `window.Skyjo` | `BRUECKE_SKYJO` | **ja** (8.12.2026) |
| Lügen Mäxchen | `window.Maexchen` | `BRUECKE_MAEXCHEN` | **ja** (8.12.2026) |
| Arschloch | `window.Arschloch` | `BRUECKE_ARSCHLOCH` | **ja** (8.12.2026) |
| Doodle Jump | `window.DoodleJump` | `BRUECKE_DOODLE` | **ja** (8.12.2026) |
| Backgammon | `window.Backgammon` | `BRUECKE_BACKGAMMON` | **ja** (8.12.2026) |
| Go | `window.Go` | `BRUECKE_GO` | **ja** (8.12.2026) |
| Bingo | `window.Bingo` | `BRUECKE_BINGO` | **ja** (8.12.2026) |
| Mau Mau | `window.MauMau` | `BRUECKE_MAUMAU` | **ja** (8.12.2026) |
| Mastermind | `window.Mastermind` | `BRUECKE_MASTERMIND` | **ja** (8.12.2026) |
| Reversi | `window.Reversi` | `BRUECKE_REVERSI` | **ja** (8.12.2026) |

Für diese einunddreißig Spiele sind die alten Funktionen (`pigBrueckeAn`,
`refreshPig`, `pigTaktStarten`, `muehleBrueckeAn`, `refreshDomino`,
`caboBrueckeAn`, `caboTaktStoppen`, `pokerBrueckeAn`, `refreshSkyjo`, …) aus
`connector.html` **entfernt**. Bei 26 von ihnen ist die Brücke die einzige
Online-Anbindung; die fünf Hybride führen ihre Partie zusätzlich über die
eigene Seiten-API und liefern aus `stand` `null`. Daneben hängen **4** Spiele
an ihren alten Brücken und **28** haben keine Brückenanmeldung (siehe unten).

## Die übrigen 4 alten Brücken

In `connector.html` stehen noch 4 spielspezifische Brücken (am 8.12.2026
gezählt: `function …BrueckeAn(`):

labyrinth (`lab`), malen (`mal`), quizshow, schach.

Für diese gilt: Sie bleiben auf ihren eigenen Brücken (`…BrueckeAn`,
`refresh…`, eigener Takt). Eine Umstellung auf `TGBruecke` erfolgt erst nach
einem Zwei-Client-Nachweis je Spiel – dieselbe Regel, mit der die
einunddreißig umgestellten Spiele geprüft wurden. Spiele mit eigenem
Brücken-Skript (`pong-bruecke.js`, `gecko-volley-bruecke.js`,
`gecko-reborn-bruecke.js`) zählen nicht zu diesen 4.

## Die 28 Sonderwege (Stand 08.12.2026)

Diese Spiele haben keine `TGBruecke`-Anmeldung. Sie übertragen ihren Stand
über eine eigene Seiten-API oder ein eigenes Brücken-Skript. Am 8.12.2026 aus
dem Register gezählt (63 − 31 − 4):

- **acht Würfelspiele:** der-turm, eins-bis-sechzehn, fenster, rentmeister,
  streichhoelzer, teure-sieben, unter-oder-ueber, wuerfelpoker – ihnen fehlt
  der Statusabruf in `SPIEL_ABFRAGEN`.
- **sieben Einladungsspiele:** paare, kaesekaestche, sim, kalaha,
  streichholzspiel, hold, tetris – `invite/accept` statt
  `create/join/ready/start`.
- **dreizehn weitere:** menschaerger, risiko, schlangen, pong, geckovolley,
  geckoreborn, tron, bomberman, bubble, snake, einsxeins, galgen, wortsuche –
  eigene Seiten-API bzw. eigenes Brücken-Skript (`pong-bruecke.js`,
  `gecko-volley-bruecke.js`, `gecko-reborn-bruecke.js`); auch `risiko` hat
  keinen Statusabruf in `SPIEL_ABFRAGEN`.

### Statuszeile der Sonderwege (8.12.2026)

Die acht Würfelspiele, Doodle Jump und Risiko haben jetzt eine Statuszeile im
Connector. Er fragt dafür dieselbe API ab, die auch die Seite liest
(`/api/wuerfel?…&action=stand`, `/api/doodlejump`, `/api/risiko`) und zeigt
Titel, Am-Zug bzw. Phase und Ergebnis. Im leeren Raum bietet er „Runde
eröffnen“ (Würfel), „Rennen eröffnen“ (Doodle Jump) bzw. „Partie eröffnen“
(Risiko) an, danach „Mitspielen“, „Bereit“ und „Los“. Dafür gehört die im
Rahmen offene Partie immer zum Abfragekreis (`framePartie.gameId`), nicht nur
eine laufende Einladung.

**Automatischer Eintritt (8.12.2026):** Die acht Würfelspiele melden ihre
geladene Seite über die gemeinsame Fensterschnittstelle `WuerfelOnline`
(`start`, `bereit`, `zustand`, `aktion` in `wuerfelspiele/online.js`), Risiko
über sein vorhandenes `window.Risiko`. Beide stehen jetzt als `fensterApi` im
Register; der Connector meldet die Seite (`action=seite`), der Server legt die
Partie selbst an. Geprüft mit zwei Clients: alle acht Würfelspiele und Risiko
starten nach der Einladung ohne einen einzigen Lobby-Klick.

Dieselbe Schnittstelle bringen die fünf älteren Würfelspiele in
`brettspiele/` mit – `Kniffel`, `Zehntausend`, `Maexchen`, `Chicago` und Pig
unter dem Namen `Pick`. Sie stehen seit dem 8.12.2026 ebenfalls als
`fensterApi` im Register und starten nach einer Einladung ohne Lobby-Klick.

Dasselbe gilt für die neun Kartenspiele in `kartenspiele/` (Skyjo, MauMau,
Uno, Schwimmen, Arschloch, Poker, Cabo, Siebzehn, Sechsundsechzig).
Arschloch verlangt für den Start drei Plätze; seine Seite schaltet sich seit
dem 8.12.2026 auch über `?room=&id=` selbst auf online, ohne Aufruf von außen.

Für sie gilt dieselbe Regel: Umstellung auf `TGBruecke` erst nach einem
Zwei-Client-Nachweis. Nur für einen Teil von ihnen liegt einer vor (u. a.
Tron, Tetris, Bomberman, Pong, Snake, Bubble); insgesamt fehlt ein
ausreichender Zwei-Client-Test für **24 der damals 63** Spiele.

## Automatischer Eintritt und Start nach Einladung

Wer ein Spiel online geöffnet hat, lädt damit ein. Der Eingeladene klickt nur
„Mitspielen“; danach läuft alles ohne weitere Klicks:

1. `privatEinladen` schickt `POST /api/einladung` mit `action=senden`, `zielId`
   und `spiel` (das gerade online geöffnete Spiel).
2. Der Server legt den privaten Raum an, setzt den **Gastgeberplatz** hinein
   und **reserviert den Gastplatz** im Plan (`auto_partie.go`). Weitere
   Einladungen zum selben Spiel desselben Gastgebers landen im **selben Raum** –
   sonst säße jeder Gast in einer eigenen Partie.
3. `annehmen` setzt den Gast mit seinem Platz aus dem gemeinsamen Raum in den
   privaten Raum (gleiche Kennung, gleicher Name, gleiches Gerät). Client und
   Server tragen dabei dasselbe Token unter den neuen Raum um
   (`tokenUmziehen`), damit dieselbe Kennung derselbe Spieler bleibt.
4. Beide Clients wechseln automatisch in den privaten Raum und öffnen die
   Spielseite (`autoSpielOeffnen`). Sobald `apiImRahmen()` im Rahmen da ist,
   meldet die Seite `POST /api/partie?room=…&id=…&token=…` mit `action=seite`.
5. Sind **alle reservierten Plätze** bereit und ist die erforderliche
   Spielerzahl erreicht, ruft der Server die Spiel-API selbst auf: `create`,
   `join`, `ready`, `start` – je Spieler mit dessen Token. Der Start gilt erst
   als erfolgt, wenn das Spiel ihn annimmt; eine Ablehnung steht als `fehler`
   im Plan.

Der Connector kennt dabei **keine Spielregel** und keine Sonderbehandlung je
Spiel: Er benutzt den Vertrag aus dem Register (`vertragFuer`/`apiFuer`) mit
API-Pfad, `min`/`max`, `eintritt` und den Eintrittsschritten. Ohne `min` gilt 2;
strengere Regeln setzt das Spiel selbst durch (z. B. „braucht mindestens zwei
Spieler“), und der Plan bleibt offen.

### Sicherheit und Ausnahmen

| Fall | Verhalten |
| --- | --- |
| Doppelte Annahme | `einladungen[ich]` ist weg, zweite Annahme → 404 |
| Belegter Platz | `autoSpielerHinzu` trägt jede Kennung nur einmal ein |
| Fremde Kennung | `autoSeiteBereit` nimmt nur Plätze aus dem Plan an |
| Gastgeber = Gast | eigene Kennung lässt sich nicht einladen (`ziel == ich`) |
| Ablehnung | eigener Platz wird freigegeben; Raum und Plan verschwinden, sobald kein anderer Gast mehr erwartet wird |
| Keine Antwort (2 min) | `einladungAufraeumen` gibt den reservierten Platz frei |
| Verbindungsabbruch beim Beitritt | `einladungAnnehmen` wiederholt sich alle 1,5 s bis 60 s; eine 4xx-Antwort wird nicht wiederholt |
| Abbruch nach dem Beitritt | `autoWiederAufnehmen` fragt `GET /api/partie` ohne Raum und führt zurück in die laufende Partie |
| Ausdrückliches Verlassen | `action=verlassen` trägt aus dem Plan aus, sonst holte die Wiederaufnahme sofort zurück |
| Start bei zu wenigen Spielern | Plan bleibt `warten`, `fehler` nennt den Grund des Spiels |

### Messungen (Zwei- und Drei-Client-Läufe, Mobil + PC)

- Pig, Thomas → Tanja (Tanja im Handy-Viewport): beide automatisch im privaten
  Raum, `bereit [true,true]`, Runde 1 läuft, gleicher Spielstand, 0 Klicks nach
  „Mitspielen“.
- 10.000, Max → Thomas: automatisch gestartet, `spieler [Max, Thomas]`.
- Zwei Einladungen (Tanja, Max) zum selben Spiel: **ein** Raum, mit einem Gast
  `gestartet=false` (warten auf den zweiten), mit beiden `spieler 3`,
  `status active`.
- Ablehnung: `/api/partie` → `auto:false`, `presence` → 404, Gastgeber bleibt im
  Hauptraum.
- Verspätete Annahme nach 14 s: startet genauso.
- Abbruch beim Beitritt (3 s offline): Annahme wird nachgeholt, Partie startet,
  beide im selben Raum.
- Manueller Ablauf (Spielkarte, Beitreten, Bereit) unverändert: Pig-Runde mit
  zwei Clients, Wurf „+3“ auf beiden Seiten sichtbar.

Die Umstellungen auf `TGBruecke` wurden je Gruppe mit zwei getrennten
Browsern gegen den lokalen Server geprüft (Einladung, privater Raum,
Auto-Start, Zug/Wurf, gleicher Stand in beiden Rahmen, Neuladen):
Tic Tac Toe 13, Vier gewinnt 11, Memory 13, Mühle 13, Dame 15, Halma 13,
Domino 16, Gänsespiel 11, Schiffe 13, Chicago 12, Kniffel 11, Shipcrew 11,
Cabo 12, 17 und 4 13, Sechsundsechzig 11, Uno 8, Poker 8,
Schwimmen 8, Skyjo 9, Lügen Mäxchen 9, Arschloch 8, Doodle Jump 8, Backgammon 12, Go 10, Bingo 13,
Mau Mau 17, Mastermind 14, Reversi 14
Prüfungen grün, dazu die leeren Räume mit „Partie eröffnen“ (Halma 4, Schiffe 5) bzw.
„Tisch eröffnen“ (Cabo, 17 und 4, Sechsundsechzig, Uno, Poker,
Schwimmen, Skyjo, Lügen Mäxchen je 6) sowie „Runde eröffnen“ (Arschloch 6,
Bingo 1) und „Rennen eröffnen“ (Doodle Jump 6). Einzelheiten
in `CONNECTOR2.md`.

Gruppe 5 (Brettspiele im automatischen Eintritt, Register-`fensterApi`):
14 Spiele mit zwei Clients bis zu einer echten Aktion geprüft – Start ohne Klick,
Klick ändert den Serverstand, gleicher gemeinsamer Stand, Statuszeile und Seite
ohne Fehler: Tic Tac Toe, Vier gewinnt, Dame, Reversi, Memory, Bingo, Domino,
Käsekästchen, Schlangen und Leitern, Gänsespiel, Go, Backgammon, Kalaha, Mühle.
Neun Spiele bleiben registriert und sind noch nicht fertig angebunden: Paare
finden (Seite lehnt Online ab), 21 Streichhölzer (Serverpartie startet nicht),
Sim, Hold the Line, Mastermind, Halma, Labyrinth, Schach, Schiffe versenken.
Für alle neun gilt: Fensterschnittstelle vorhanden, aber noch kein Zwei-Client-
Nachweis bis zur echten Aktion.

Behoben am 08.12.2026: Die generische Brücke rief ihren Start-Ruf
(`start({online:…})`) nie auf – er hing an einer Funktion, die niemand
aufrief. Dadurch hielt sich 10.000 für ein lokales Spiel und führte den
Würfelknopf lokal aus, statt `zehntausend:wurf` zu senden. Jetzt ruft die
Brücke beim Anhängen je Dokument einmal `start` und startet ihren eigenen
Takt. Geprüft mit zwei Clients: Würfeln kommt beim Server an, beide Seiten
zeigen denselben Wurf, Zugwechsel und zweiter Wurf laufen (11 Prüfungen),
die 14 Brettspiele bleiben grün.
