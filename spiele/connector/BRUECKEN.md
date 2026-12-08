> Connector 2.0: Architektur, Spielvertrag und Migrationsstand stehen in `CONNECTOR2.md`.

# Generische Online-Brücke 2.0

Stand: 8. Dezember 2026. Umgestellt: Pig, 10.000 (mit zwei Clients geprüft).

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
  // Statusdarstellung
  status: (game, ich, liste) => "Pig läuft – … Am Zug: " + liste[game.zug].name + ".",
  knoepfe: (game, ich) => ich ? [{ text: "Zum Spiel", ausfuehren: () => openGame(gamePath("pig"), null, "online") }] : [],
  lobbyStatus: (game, ich, liste) => "Pig: " + liste.length + " am Tisch – warte auf Bereitschaft.",
  lobbyKnoepfe: (game, ich) => lobbyKnoepfe("pig", ich)   // Mitspielen/Bereit/Los
});
```

Die Brücke ist danach über `BRUECKE.an()`, `BRUECKE.refresh()`,
`BRUECKE.taktStoppen()` erreichbar. `aktivierte Spiele` stehen in
`TGBruecke.spiele[id]`.

## Was die Brücke macht

1. **Spiel finden:** `apiImRahmen()` und Namensvergleich (`spielName`).
2. **Stand holen:** `GET <api>?room=…&id=…` im Takt (`takt.spiel`, nur wenn
   die Partie im Rahmen offen und der Tab sichtbar ist).
3. **Stand hineinschieben:** `aktion("stand", konfig.stand(game, spiel))`.
4. **Absichten annehmen:** je Ereignis `praefix:<name>` →
   `POST <api>?action=<aktion>` mit `{id, …daten}`; eine Aktion zur Zeit
   (`sendet`-Sperre), danach sofort ein frischer Stand.
5. **Status und Knöpfe:** `status`/`knoepfe` in der Partie,
   `lobbyStatus`/`lobbyKnoepfe` in der Lobby (Mitspielen, Bereit, Los).
6. **Wiederbeitritt:** Die Brücke merkt den letzten Stand und schiebt ihn beim
   erneuten Öffnen des Rahmens hinein – ohne Zutun des Spiels.

## Regeln, die bleiben

- Kein Regelcode, keine Punkte, keine Zuglogik im Connector.
- Eine Aktion wird nie doppelt gesendet (`sendet`-Sperre gegen Doppelklick).
- Fehlgeschlagene Aktionen melden sich, ändern aber keinen Stand.

## Umstellung und Stand

| Spiel | Adapter | Brücke | Zwei Clients |
|---|---|---|---|
| Pig | `window.Pick` | generisch | **ja** (8.12.2026) |
| 10.000 | `window.Zehntausend` | generisch | **ja** (8.12.2026) |
| Chicago | `window.Chicago` | eigene Funktionen (unverändert) | ja |
| Lügen Mäxchen | `window.Maexchen` | eigene Funktionen (unverändert) | ja |

Die alten Funktionen (`pigBrueckeAn`, `refreshPig`, `pigTaktStarten`,
`zehntausendBrueckeAn`, `refreshZehntausend`, …) bleiben unverändert in
`connector.html`; umgestellt sind nur die Aufrufstellen. Ein Rückbau ist
damit eine Zeile.

## Die übrigen 41 Tischspiele

Statisch geprüft (Adapter im Spiel, Brücke im Connector, Eintrag in
`SPIEL_ABFRAGEN`): **alle** haben beides. Kein Spiel ist ohne Adapter und ohne
eigene API. **Nicht** mit zwei Clients nachgewiesen sind:

kniffel, shipcrew, der-turm, eins-bis-sechzehn, fenster, rentmeister,
streichhoelzer, teure-sieben, unter-oder-ueber, wuerfelpoker, doodlejump,
skyjo, maumau, uno, schwimmen, arschloch, poker, cabo, siebzehn, baccara,
sechsundsechzig, menschaerger, halma, risiko, labyrinth, schiffe, bingo,
domino, schlangen, gaensespiel, pong, geckoreborn, tron, bomberman, bubble,
snake, einsxeins, galgen, quizshow, wortsuche.

Für diese gilt: Sie bleiben auf ihren eigenen Brücken. Eine Umstellung auf
`TGBruecke` erfolgt erst nach einem Zwei-Client-Nachweis je Spiel – dieselbe
Regel, mit der Pig und 10.000 umgestellt wurden.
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
Spiel: Er benutzt nur `spielApi` (Aktionspfad) und – falls vorhanden – `min`
aus der Spieleliste. Ohne `min` gilt 2; strengere Regeln setzt das Spiel selbst
durch (z. B. „braucht mindestens zwei Spieler“), und der Plan bleibt offen.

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
