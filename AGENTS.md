# AGENTS.md – TrashyGecko Homepage & Android

**Lies diese Datei vor der ersten Änderung. Sie gilt für das ganze Projekt.**
Für den Android-Teil sind zusätzlich Pflicht:
[`ANDROID-ARCHITEKTUR.md`](ANDROID-ARCHITEKTUR.md) · [`ENTSCHEIDUNGEN.md`](ENTSCHEIDUNGEN.md) ·
[`ENTWICKLUNGSSTAND.md`](ENTWICKLUNGSSTAND.md) · [`PRUEFBERICHT-ANDROID.md`](PRUEFBERICHT-ANDROID.md)

---

## 1. Projekt auf einen Blick

| Pfad | Inhalt |
|---|---|
| `spiele/` | alle Spiele (HTML/JS/Canvas), `spiele/spiele.html` = Katalog (einzige Quelle der Spieleliste) |
| `spiele/connector/` | Go-Connector für Windows (Chat, Räume, Spiel-APIs), liefert die Homepage lokal aus |
| `spiele/connector-online/` | Go-Connector für den Render-Dienst, per `sync.py` mit `connector/` synchron |
| `spiele/halle.css`, `spiele/halle-online.js` | Optik und Online-Schicht der Spielhalle (D-27); Räume/Chat über den Connector, keine zweite Identität |
| `spiele/android/` | nur noch `tspiele.apk` (Verteil-APK); der frühere Gradle-Quellordner ist gelöscht |
| `apps/t-spiele/` | Altlast: Zwei-Knopf-App in den Browser (kein Gradle, wird nicht weiterentwickelt) |
| `WLAN-Fernbedienung/` | Web-Modul der Fernbedienung (in der App nur unter Extras) |
| `spiele/quizshow/` | Scherzshow (Fragen, Moderatorleiste) |
| `index.html`, `main.css` | Startseite und gemeinsames Stylesheet der Website |

## 2. Zwei Ablagen, byte-gleich halten

Es gibt `Documents\Homepage\…` und `Documents\GitHub\Homepage\…`. **Jede** Änderung an
Seiten wird in beiden nachgezogen; danach Hashes vergleichen (`sha256sum`).
Der Go-Code hat eine Quelle (`spiele/connector`), `spiele/connector-online` bekommt die
Kopien über `python sync.py --nur-kopieren`; nie umgekehrt von Hand kopieren.
**Nichts committen und nichts veröffentlichen**, solange es nicht ausdrücklich verlangt ist.

### Veröffentlichen nur mit Sperre

Der zentrale Befehl ist `python werkzeuge/veroeffentlichen.py` (liegt in
`Documents\arbeit`, nicht im Repo).

- Ohne Argument prüft er nur: `sync.py --pruefen` in beiden Ablagen, `go vet`,
  drei Builds (Windows, Windows, Linux/amd64) und `go test ./...` in beiden
  Fassungen beider Ablagen. Schon eine Abweichung bricht ab, bevor etwas
  committet wird.
- `--veroeffentlichen` spiegelt danach Homepage → GitHub, committet, pusht auf
  `main` und prüft Pages und Render an den ausgelieferten Bytes.
- `--synchronisieren` zeigt zuerst den Befund (Zeitstempel und letzter Commit je
  abweichender Datei) und kopiert erst dann über `sync.py --nur-kopieren`.
- GitHub Actions (`.github/workflows/connector-sync.yml`) prüft dieselbe
  Synchronisation und den Bau bei jedem Push auf `main`.

## 3. Bauen

### Android (Quellordner gelöscht)
Der frühere Gradle-Quellordner `spiele/android/` ist gelöscht; dort liegt nur noch
`spiele/android/tspiele.apk` (Verteil-APK). Die TrashyGecko-App lässt sich aus diesem
Baum nicht mehr bauen. Die frühere Bauanleitung und Architektur stehen historisch in
[`ANDROID-ARCHITEKTUR.md`](ANDROID-ARCHITEKTUR.md).

### Connector
```bash
cd spiele/connector && go vet ./... && go test -run Quiz ./... && go build -o trashygecko-connector.exe .
```
Der Connector liest `connector.html` **einmal beim Start** → nach Seitenänderungen neu
starten. Er sucht sich den ersten freien Port ab 8765; soll er auf einem bestimmten
Port laufen, muss der darunter belegt sein.

### Seiten
Kein Build. Syntax prüfen: Skript aus der HTML in eine `.js` extrahieren und
`node --check` laufen lassen.

## 4. Regeln für Änderungen

- **Bestandsaufnahme vor dem Umbau.** Vor jeder Architekturänderung prüfen, was schon da
  ist (die App enthält mehr, als die Dateiliste vermuten lässt).
- **Keine funktionierende Funktion entfernen**, nur weil eine neue Architektur einfacher
  wäre. Was noch nicht funktioniert, wird dokumentiert und gezielt behoben.
- **Keine neuen Bibliotheken** ohne Eintrag in `ENTSCHEIDUNGEN.md`.
- **Online-Funktionen der Spielhalle** laufen über den Connector (D-27). Keine zweite
  Kennung, keinen zweiten Chat und keine Kopie der Spielseiten anlegen.
- **Spiele bleiben Web-Technik.** Native wird die App drumherum (siehe D-02).
- **Application-ID, Signatur und Version nicht zurücksetzen** (D-01, D-07).
- Vor größeren Eingriffen eine Sicherung **außerhalb beider Projektkopien** anlegen:
  `C:\Users\DarkP\Documents\arbeit\temp` (Namensschema `thema-jjjj-mm-tt/`).
  In `Homepage` und `GitHub/Homepage` werden **keine** Sicherungen angelegt;
  vorhandene Sicherungen nie löschen.
- Geheimnisse: `schluessel.jks`, `keystore.properties`, `passwort.txt`, `ANLEITUNG.txt`
  gehören **nicht** ins Repo. **Passwörter nie in den Chat, nie ins Repo, nie in eine
  Ausgabe schreiben.**
- Nach jeder Arbeit: `ENTWICKLUNGSSTAND.md` fortschreiben, Testergebnisse in
  `PRUEFBERICHT-ANDROID.md` – nur wirklich ausgeführte Tests.

### Spielschnittstelle (`SPIELE-SCHNITTSTELLE.md`)

**Vor jeder Arbeit an einem Spiel ist
[`SPIELE-SCHNITTSTELLE.md`](SPIELE-SCHNITTSTELLE.md) zu beachten** (Standard
2.0). Neue Spiele erfüllen den Standard von Anfang an. Bestehende Spiele
werden nur im Rahmen ausdrücklich beauftragter Arbeiten schrittweise
angepasst – nicht pauschal und nicht „nebenbei“.

- **Jedes Spiel** bietet `window.<SpielName>` mit `version`, `bereit`, `start()`,
  `stop()`, `pause()`, `resume()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`.
- **Kein Spiel spricht selbst mit dem Server.** Räume, Namen, Start und Ende
  koordiniert der Konnektor; Spiele kennen keine Räume, keine Spieler-IDs und
  keine `/api/`-Rufe.
- **Nur bekannte Felder, feste Fehlercodes:** falsche Typen und unbekannte
  Felder werden mit `{ok:false, fehler:'…'}` abgelehnt, der Spielzustand bleibt
  dabei unverändert.
- **Ereignisse statt Pollen:** `…:bereit` und `…:ende` (mit Ergebnis) sind
  Pflicht, `zustand()` liefert nur Kopien.
- **Zum Standard 2.0 gehören zusätzlich** `whenReady()` und
  `aktion(name, daten)` sowie die Ereignisse `…:pausiert` und `…:weiter`;
  Pimmel 2.0.0 hat sie (Migrationsstand: Abschnitt 11 der Datei).
- **Leertaste und Enter starten nur ohne fokussiertes Bedienelement**; steht der
  Fokus auf Knopf, Auswahl oder Feld, löst der Browser selbst aus.
- **Goldminer** erfüllt seit 26.11.2026 den Standard 2.0.0
  (`start({stil})` stellt nur die Welt ein, `start()`/`start({level})`
  beginnt, Aktion `werfen`). Die drei Ansichten sind unverändert und stehen
  unter Bestandsschutz.
- **Vorbild:** `spiele/pimmel/spimmel.html` (Schnittstelle 2.0.0). Die
  `Super-Pimmelchen-61-Level-Einzeldatei.html` ist dieselbe Version mit
  eingebetteten Grafiken und Schriften (kein Server, kein CDN); sie wird aus
  `spimmel.html` gebaut und nicht getrennt gepflegt, damit beide gleich bleiben.

## 5. Fallen, die schon zugeschlagen haben

- **Versteckte Tabs/WebView drosseln Timer**; Messungen im Browser-Testfenster sind
  dadurch verfälscht.
- **Emulator braucht Zeit**: `adb wait-for-device`, `getprop sys.boot_completed` prüfen,
  sonst kommen `Can't find service: package`-Fehler.
- **`connector`-Bäume nicht zusammenlegen** (D-04) und **keinen Go-Server ins APK** (D-03).

## 6. Was ein Agent nicht ohne Rückfrage darf

- Spiele nativ nachbauen oder die App auf Kotlin/Compose umstellen.
- Die beiden Go-Connector-Bäume zusammenführen.
- Version, Paket-ID oder Signatur ändern.
- Veröffentlichen, committen, Play Store, Löschen von Sicherungen.
- Tests als bestanden melden, die nicht gelaufen sind („baut“ ≠ „läuft“).
