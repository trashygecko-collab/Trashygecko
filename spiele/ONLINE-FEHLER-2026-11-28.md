# Online-Fehlerprüfung Risiko, UNO, Skyjo (28.11.2026)

> **Hinweis (13.12.2026):** Die Stellen in diesem Dokument zur Lobby-Bereitschaft
> („Bereit“-Knopf, `/api/bereit`, `bereit.go`) sind überholt. Seit dem 13.12.2026
> sind alle anwesenden Spieler automatisch bereit; der Gastgeber startet direkt.
> Der Text bleibt als historische Aufzeichnung unverändert.

Geprüft mit echtem Connector auf `127.0.0.1`, zwei getrennten Chromium-Kontexten
und gemeinsamem Raum. Kein Testfall wurde nur über einen einzelnen API-Aufruf
als „bestanden“ gewertet; die entscheidenden Aktionen liefen über die
Spieloberfläche im Connector-Rahmen.

## Ergebnis vorab

Es gibt **keinen gemeinsamen Fehler**, der alle drei Spiele gleichermaßen
blockiert. Die drei Spiele haben unterschiedliche Ursachen:

| Spiel | Nachgewiesene Ursache | Reparatur |
|---|---|---|
| Risiko | Ein verspäteter GET-Abgleich konnte einen bereits bestätigten Zug wieder auf den alten Stand zurücksetzen; außerdem blieb bei einem abgelehnten Sammelzug der already geänderte Teilstand ungespeichert. | Stand-Version im Client, 8-s-Abbruch für hängende Rufe, Speichern auch beim Fehler. |
| UNO | Der gemeldete Block nach dem Ziehen war lokal **nicht reproduzierbar**. 14 Züge mit echtem Ziehen, Legen und Passen liefen durch. | Keine Änderung an der UNO-Zuglogik; bestehender Fix `bcfbc56` bestätigt. |
| Skyjo | Der Gastgeber konnte starten, bevor der Gast am Tisch saß. Der Start füllte den Platz mit einem Bot; der Gast bekam danach keine Karten. | Start nur noch mit mindestens zwei Tischplätzen; klare Meldung statt stiller Bot-Start; „nicht am Tisch“ wird im Spiel eindeutig angezeigt. |

## Risiko

### Ursache

1. `risiko-fern.js` hatte für Abrufe nur die Sperre `abrufLaeuft`, aber keine
   Standsnummer. Ein Abruf, der vor einer Aktion begann und danach zurückkam,
   konnte den neueren Zug überschreiben. Besonders nach der letzten Startarmee
   (Wechsel des `amZug`) war das ein echter Rückschritt.
2. `risiko_raum.go` speicherte bei einem Fehler nach `setzen` nicht. Der Handler
   konnte einen Sammelzug teilweise ausführen und dann mit 409 abbrechen.

### Änderungen

- `spiele/brettspiele/risiko/risiko-fern.js`
  - `standId`/`standVersion`: ältere Serverstände werden verworfen.
  - `AbortController` mit 8 s Frist; die Aktionswarteschlange bleibt nicht hängen.
- `spiele/connector/risiko_raum.go` und `connector-online/risiko_raum.go`
  - `risikoSpeichern(room)` auch im Fehlerzweig.
- `connector.html` (beide Kopien): keine inhaltliche Regeländerung.

### Geprüft

- 2 Browser, Host + Gast, Weltkarte.
- Host: 3 Armeen einzeln, danach „Rest hierher“ → **43 Armeen** auf einem Gebiet;
  Server: `startPool` 40 → 0, Übergabe an den Gast.
- Gast: 1 Armee + „Rest hierher“ → **40 Armeen**, Phase `aufstellen` → `verstaerken`,
  Vorrat 8.
- Aufgeben: erster Klick „Wirklich aufgeben?“, zweiter Klick beendet;
  Server `status: finished`, `siegGrund: „… gibt auf.“`. Es gibt **keinen
  Ja/Nein-Dialog** im aktuellen Code; die Bestätigung ist der zweite Klick.
- Gast kann erwartungsgemäß erst setzen, wenn der Host seine 40 Armeen beendet
  hat. Das ist die bestehende Regel „Menschen setzen nacheinander“, kein
  verlorener Klick.

**Nicht geprüft:** eine komplette Partie bis zur Weltherrschaft.

## UNO

### Ursache

Kein reproduzierbarer Fehler in der aktuellen Fassung. Die Serverlogik trennt
`draw` und `pass` korrekt; nach dem Ziehen ist nur die gezogene Karte erlaubt,
„Passen“ bleibt sichtbar. Die Oberfläche aktualisiert den Gast über den
1,2-s-Takt.

### Geprüft

- 2 Browser, Host + Gast, echter Tisch.
- 14 Züge: Host zieht, passt; Gast zieht, passt; später zieht der Host eine
  passende Karte und legt sie über die Handkarte. Danach wechselt `current`.
- Nach dem Ziehen: `#passKnopf` sichtbar, `#ziehKnopf` verborgen; nach dem Pass
  wechselt der Zug.
- Keine ausgelöste Sperre, keine Konsolen-Ausnahme.

**Offen:** eine komplette Partie bis 500 Punkte wurde nicht durchgespielt.
Wenn der Fehler beim Nutzer bleibt, ist ein Browser-Cache/alter Connector-Stand
zu prüfen; die Live-Dateien werden nach diesem Commit erneut verglichen.

## Skyjo

### Ursache

Der Connector zeigte „Start“ auch bei nur einem Tischplatz. `skyjo.go` füllte
den zweiten Platz mit einem Bot. Ein Gast, der danach erst „Mitspielen“ wählte,
war nicht mehr am Tisch, sah aber die Aufforderung zum Aufdecken ohne eigene
Karten. Zusätzlich zeigte `standUebernehmen` bei fehlender Kennung bisher
stillschweigend Platz 0.

### Änderungen

- `connector.html`: „Start“ verlangt mindestens zwei Tischplätze und erklärt
  sonst, dass der Gast zuerst „Mitspielen“ wählen muss; „Start mit Bots“ bleibt
  der ausdrückliche Solo-Weg.
- `skyjo.go`: Auch der Server weist ein Start mit nur einem echten Sitz und
  weniger als vier angeforderten Plätzen mit 409 ab; ein alter Client kann den
  Bot damit nicht mehr unbemerkt einsetzen. Gemessen: allein `409 „Skyjo
  braucht mindestens zwei Spieler am Tisch.“`, nach Beitritt `200`, **2 Sitze
  mit je 12 Karten**.
- `skyjo.html`: Ohne eigenen Platz keine Karten von Platz 0; klare Meldung
  „Du sitzt nicht an diesem Tisch“.
- `connector.html` (Status): aktive Skyjo-Partie ohne eigenen Platz bietet keinen
  irreführenden „Zum Spiel“-Knopf mehr.

### Geprüft

- 2 Browser, Host + Gast; `start` mit zwei Sitzen.
- Beide: **12 Karten**, Phase `setup`, gleicher `zug`.
- Je zwei Karten aufdecken; Phase `play`, Zug 0.
- Host zieht vom Stapel, wirft ab, deckt eine eigene Karte auf; Server:
  `offen [3,2]`, Zug 0 → 1.
- Vollständiges Neuladen beider Browserseiten und erneutes Öffnen über den
  Connector: weiterhin **12 Karten**, gleicher Zug und gleicher Stand.

**Nicht geprüft:** eine komplette Partie bis 100 Punkte.

## Live nach dem Push

Push `912927d..94831f6` auf `main`; Render hatte den neuen Stand nach rund
75 Sekunden. Abruf am 28.11.2026:

| Datei | live | lokal |
|---|---|---|
| `risiko-fern.js` | 18007 B, md5 `a828839b…` | md5 `a828839b…` |
| `skyjo.html` | 80251 B, md5 `8d79bed9…` | md5 `8d79bed9…` |
| `/connector` | 338933 B, enthält den neuen Starttext | Quelle `connector-online/connector.html` |

Zwei echte Browser in einem frischen privaten Live-Raum:

- **Skyjo:** `create/join/start` je 200, beide Seiten **12 Karten**, `setup`,
  gleicher Zug 0.
- **UNO:** `create 200`, `join 200`, Gast `ready 200`, `start 200`, Hand des
  Gastgebers **7 Karten**. Der erste Versuch mit `409 „Erst müssen alle
  Spieler BEREIT drücken“` war korrekt: Der Gastgeber ist beim Anlegen schon
  bereit, ein zusätzliches `ready` hätte ihn wieder abgemeldet.
- **Risiko:** `create 200`, `join 200`, beide `ready 200`, `start 200`,
  Status `active`, Phase `aufstellen`.

Nach dem letzten Push `dabd912` wurde die Server-Sperre live nachgeprüft:
frischer privater Raum, Skyjo `start` mit einem Sitz → **409** „Skyjo braucht
mindestens zwei Spieler am Tisch.“; nach Beitritt `start` → **200**, zwei
Sitze mit je **12 Karten**.

**Nicht live geprüft:** komplette Partien und der Aufgeben-Dialog auf Render;
keine fremden laufenden Partien im Hauptraum verändert.

## Schnittstelle 2.0

Die Prüfung bestätigt die Trennung: Der Connector transportiert Raum, Kennung,
Takt und Stand; die Spiele führen ihre Mechanik. Die drei Spiele benutzen
folgende Wege:

- Risiko: `risiko-fern.js`, Server `/api/risiko`, Aktionen `setzen`, `aufgeben`, …
- Skyjo: `skyjoStandSchieben`/`skyjoAktion`, Server `/api/skyjo`, Aktionen
  `reveal`, `draw`, `discard`, `opencard`, …
- UNO: `unoStandSchieben`/`unoAktion`, Server `/api/uno`, Aktionen `draw`,
  `pass`, `play`, …

Ein gemeinsamer Architekturfehler wurde nicht gefunden. Der einzige
spielübergreifende Risikopunkt war die fehlende Versionsprüfung im
Risiko-Abgleich; UNO und Skyjo haben bereits eigene Abrufnummern.

## Offene Punkte

- Vollständige Risiko- und UNO-Partien bis zum Spielende.
- Skyjo bis 100 Punkte.
- Der UNO-Block ließ sich lokal nicht nachstellen; Live-Dateivergleich und
  Cache-Prüfung stehen nach dem Deploy aus.
- Aufstellung bei Risiko bleibt bewusst nacheinander: Der Gast ist erst nach
  dem Gastgeber am Zug.
