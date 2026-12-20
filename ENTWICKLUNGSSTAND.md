## 20.12.2026 · Stil-Auswahl Klassisch / Mädchen / Buben auf den Spielstartseiten

**Auftrag:** Alle Spiele der Homepage prüfen und die Startbildschirme vereinheitlichen. Jedes Spiel mit vorhandenen Designvarianten zeigt vor Spielbeginn die Pflichtauswahl Klassisch, Mädchen und Buben; die gewählte Variante wird tatsächlich im Spiel übernommen und gilt auch im Online-Spiel für alle Teilnehmer. Vorhandene Auswahlmöglichkeiten nicht doppeln, Spiele ohne Alternativgrafiken nicht künstlich ausstatten. Keine Änderungen an Spielregeln, Layout oder sonstigen Funktionen. Zuerst in `Documents/Homepage`, Sicherung in `Documents/arbeit/temp`, danach bytegenau nach `Documents/GitHub/Homepage`; nichts committen oder pushen.

**Umsetzung:** Nur Startseiten, Stil-Labels und die Stilübergabe betroffener Spiele geändert; 73 Dateien in `spiele/` sowie diese Doku.
- `spiele/stil.js`: zentrale Startseiten-Auswahl `TGStil.startSteuerung` für `<div data-tg-start-stil></div>` (Klassisch / Mädchen / Buben, gemeinsame Klasse `.tg-start-stil`, schmale Variante `[data-tg-start-schmal]`), nutzt dieselbe gespeicherte Wahl `tg-stil` wie der Connector; `anwenden()` hält auch die Startauswahl synchron.
- 26 Startseiten mit fehlender Auswahl ergänzt (29 Platzhalter, davon je zwei für lokale und Online-Ansicht in `ferkelspiel`, `puzzle15`, `minesweeper`): `chicago`, `ferkelspiel`, `kniffel`, `shipcrew`, `romme`, `domino`, `halma`, `holdtheline`, `kalaha`, `kaesekaestche`, `mahjong`, `sim`, `1x1`, `puzzle15`, `streichholzspiel`, `bejeweled`, `galgen`, `lightsout`, `paare`, `solitaer`, `wortsuche`, `minesweeper`, `durst` (schmal), `flipper`, `frogger`, `gecko-volley`.
- `arcade/gecko-reborn`: vorhandenen Block `#stilWahl` aus dem versteckten EINSTELLUNGEN-Dialog in den sichtbaren Startbereich verschoben (`gecko-reborn.html`, `gecko-reborn.css`); keine zweite Auswahl.
- `arcade/gecko-shooter/js/spiel.js`: vorhandene Weltkarten als Klassisch / Mädchen / Buben beschriftet und auf diese Reihenfolge gebracht; `WELT_STIL_NAMEN` ergänzt.
- `gecko-wars`: vorhandene Stil-Karten aus dem eingeklappten „Weitere Einstellungen“-Bereich direkt auf die Startseite verschoben, Labels in `index.html` und `js/config.js` auf Klassisch / Mädchen / Buben vereinheitlicht, Hero- und Statusbeschriftung angepasst.
- 40 weitere Spiele mit bereits vorhandener Auswahl (41 Dateien einschließlich `quizshow.js`): nur sichtbare Stil-Labels von „Normal“ auf „Klassisch“ vereinheitlicht (Mädchen/Buben unverändert), keine zweite Auswahl eingebaut; Schwierigkeitsstufen „Normal“ blieben unangetastet: `arkanoid`, `backgammon`, `bingo`, `dame`, `gaensespiel`, `go`, `labyrinth`, `mastermind`, `menschaerger`, `muehle`, `pig`, `reversi`, `risiko`, `schach`, `schiffe`, `schlangen`, `tictac`, `viergewinnt`, `bubbleshooter`, `doodlejump`, `goldminer`, `invaders`, `maumau`, `poker`, `schwimmen`, `sechsundsechzig`, `siebzehn`, `skyjo`, `uno`, `malen`, `pacman`, `pimmel/spimmel`, `pong`, `quizshow` (HTML und JS), `samegame`, `sokoban`, `sudoku`, `tron`, `zone/voigtzone`, `kartenspiele/solitaer`.
- `holdtheline`, `kalaha`, `kaesekaestche`: API `start({ stil })` mit reiner Stilvorgabe startet die Partie nicht mehr versehentlich, sondern stellt nur die Ansicht um und lässt den Startbildschirm stehen (`gestartet:false`, `nurAnsicht:true`). Die tatsächliche Spielübernahme bleibt unverändert.
- Keine Alternativgrafiken/Designs vorhanden und daher unverändert: `kartenspiele/cabo`, `arcade/bop-n-rumble` sowie reine Werkzeuge (`wuerfel`, `zoll`, `c64`, Leveleditoren).

**Tests (Playwright/Chromium, `temp/start_persist_test.js`, `temp/inventur_start3.js`, `temp/start_persist_test.log`, `temp/inventur_start3.log`):**
- Inventar aller 100 aus `spiele/spiele.html` verlinkten Seiten bei 1280 × 900: alle Spiele mit Designvarianten zeigen sichtbar Klassisch, Mädchen und Buben; keine Seite mit verbliebenem Stil-Label „Normal“; 0 Seiten-/Konsolenfehler.
- 29 geprüfte Startseiten (26 ergänzte plus `gecko-reborn`, `gecko-shooter`, `gecko-wars`): je drei sichtbare Stil-Schaltflächen, gespeicherte Wahl `tg-stil` wird beim Laden übernommen, Klick auf jeden Stil setzt `html`/`body[data-stil]` und ergibt drei deutlich unterschiedliche Startansichten, Startknopf übernimmt die gewählte Variante ins Spiel, 0 JS-Fehler – 29/29 bestanden.
- Mobil 390 × 844: alle 29 Startseiten mit drei sichtbaren Stil-Labels, Schaltflächen vollständig im Bild, kein waagerechter Überlauf – 29/29 bestanden.
- API-Prüfung aller 29 Spiele: `start({ stil })` liefert eine reine Ansichtsumstellung bzw. startet nicht; für `holdtheline`, `kalaha`, `kaesekaestche` nach der Korrektur ausdrücklich geprüft (Startbildschirm bleibt sichtbar, Stil wird gesetzt).
- Online-Weitergabe im Code geprüft: `connector.html` übergibt `stilFuerSpiel()` an die Spiel-APIs und die neuen Brücken; `stil.js` setzt die Wahl aus `localStorage` `tg-stil` beim Laden und über das `storage`-Ereignis in jedem Teilnehmer-Browser. Kein Live-Test gegen einen laufenden Connector; die Übernahme vor Spielstart wurde über gespeicherte Wahl plus Neuladen für alle 29 Spiele simuliert.
- `git diff --check` ohne Meldung; Sicherung vor der Änderung: `temp/start-stil-2026-12-20/backup/` (469 Dateien aus `spiele/` und `ENTWICKLUNGSSTAND.md`).

**Spiegelung:** Alle 73 geänderten Spiele-Dateien und diese Doku bytegleich nach `Documents\GitHub\Homepage` gespiegelt und per SHA-256 geprüft. Nichts committet, gepusht oder veröffentlicht.
## 20.12.2026 · Rotlicht Tycoon: Neue Straßenansicht für das Rotlichtviertel

**Auftrag:** Neue Bilddatei `I:\Downloads\Neon-Nacht im urbanen Shopviertel.png` prüfen und in den Asset-Ordner kopieren; die bisherige Straßenansicht des Rotlichtviertels durch dieses Bild als Hintergrund ersetzen (kein zusätzliches Bild darüber); Gebäude, Hotspots und anklickbare Bereiche auf dem neuen Hintergrund passend positionieren; Funktionen und Verknüpfungen der Geschäfte erhalten; keine anderen Straßen, Gebäude, Figuren oder Spielmechaniken ändern; Desktop und Smartphone prüfen; bytegleich nach `Documents\GitHub\Homepage` spiegeln, nichts committen.

**Bildprüfung und Ablage:** Quelle: PNG, RGB, 1536 × 1024 px, 3.211.774 B, SHA-256 `127fccdb5fc0945309b310f3f17c6168e1a395072907dca0f131aaf57338d9f3`. Das Bild ist ein Komposit: oben die Straßenzeile (y = 0–504, 505 px) mit EURO-SHOP, FOTO-STUDIO, ZU VERKAUFEN, TATTOO Piercing und Haus Nr. 27; darunter drei Detailtafeln (Fassade ZU VERKAUFEN, Ladeninneres, Fotostudio), die nicht zur Straßenansicht gehören. Die Datei wurde unverändert (bytegleich) nach `spiele/rotlicht/bilder/neon-nacht-im-urbanen-shopviertel.png` kopiert (3.211.774 B, gleicher Hash).

**Umsetzung:**
- **`rotlicht-welt.js`:** Szene `rotlichtviertel` nutzt jetzt `bild: "bilder/neon-nacht-im-urbanen-shopviertel.png"`, sichtbaren Ausschnitt `bildBreite: 1536`, `bildHoehe: 505` und `bildAusschnitt: "oben"`. Die Bühne erhält die Klasse `bild-oben`; das Bild liegt als Szenenhintergrund in der bestehenden `.welt-bild`-Ebene unter Hotspots/Figuren (wie im Bahnhofsviertel), nicht als zusätzliches Overlay. Der alte Platzhalter wird nicht mehr gerendert.
- **Hotspots Rotlichtviertel (x, y, w, h in %):** `sexshop` 68,5/18/14/43 auf TATTOO Piercing; `cafe` 30,5/17/17/44 auf FOTO-STUDIO; `hotel` 82,5/14/9,5/47 auf Haus Nr. 27; `unterkunft` 2,5/16/27,5/45 auf EURO-SHOP; `immobilie` 47,5/12/20,5/49 auf ZU VERKAUFEN; `laterne` 86/62/14/26 (Label unten) an der Straßenlaterne rechts; `hauseingang` 44/62/12/26 am Gehweg. Figuren: Roxy 26/43/11,5/48, Gerd 60/43/11,5/48. IDs, Texte, Aktionen und Dialoge sind unverändert.
- **`rotlicht-welt.css`:** Nur für diese Szene: `.welt-buehne.bild-oben .welt-bild{object-position:center top}` schneidet die unteren Detailtafeln ab; mobil `.welt-buehne.mit-bild.bild-oben{height:250px;min-height:250px}`, damit die 120 px hohe Straßenzeile nicht in einer 360-px-Bühne mit großen Leerflächen steht. Andere Szenen, Bilder, Figuren und Mechaniken unverändert; `strasse-bahnhofsviertel.png` bleibt unangetastet.

**Tests (Playwright/Chromium, Desktop 1280 × 950 und Smartphone 390 × 844; Screenshots `temp/rotlicht-neu-2026-12-20/neu2-rotlicht-{desktop,mobil}.png` und `debug-rotlicht-{desktop,mobil}.png` gesichtet):**
- Bild geladen (`naturalWidth/Height` 1536 × 1024), Hintergrundfläche Desktop 970 × 319 px, mobil 366 × 120 px, `object-fit: cover`, `object-position: 50% 0%`; untere Tafeln nicht sichtbar; kein Platzhalter-Tag; 0 horizontales Scrollen (scrollWidth = viewport), 0 Seiten-/Konsolenfehler.
- Alle 7 Hotspots und beide Figuren liegen vollständig innerhalb der Bildfläche, ihre Mittelpunkte treffen sich selbst (keine Überdeckung), sichtbare Labels überlappen nicht. Klick auf jeden Hotspot öffnet das bisherige Aktionsblatt mit allen erwarteten Optionen (Sexshop/Café/Hotel/Unterkunft/Immobilie/Laterne/Hof); Sexshop-, Café- und Hotelbesuch samt Rückweg über den Pfeil funktionieren; Roxy- und Gerd-Dialog öffnen; Ausflug ins Bahnhofsviertel und zurück unverändert (dortiges Bild, `object-position: 50% 50%`, Hotspots und Penny).
- Mobilansicht: Straßenzeile bleibt vollständig lesbar, Labels kurz (Unterkunft, Café, Immobilie, Sexshop, Hotel, Hof, Laterne), Figuren und Hotspots nicht abgeschnitten. Kein physisches Smartphone/anderer Browser getestet (Chromium-Simulation).

**Dateien, Backup und Spiegelung:**
- Vorher-Backup: `temp/rotlicht-neu-2026-12-20/backup/` mit `rotlicht-welt.js` (94.178 B, SHA-256 `5740c063…`), `rotlicht-welt.css` (26.590 B, SHA-256 `62fb98b0…`), `strasse-bahnhofsviertel.png` (3.496.495 B, SHA-256 `5262c1ae…`), `ENTWICKLUNGSSTAND.md` (989.948 B, SHA-256 `898df14c…`) und `SHA256SUMS.txt`.
- Geändert/neu und bytegleich nach `Documents\GitHub\Homepage` gespiegelt: `spiele/rotlicht/rotlicht-welt.js` (94.483 B, SHA-256 `fe07ac9b4273acc835202b07e12e0fda798d50d374e4db9c791d8b2977d92abe`), `spiele/rotlicht/rotlicht-welt.css` (26.717 B, SHA-256 `8d9d3231c18150babd654e528d79971d14d3ab17287450251a680c9c676d14dd`), `spiele/rotlicht/bilder/neon-nacht-im-urbanen-shopviertel.png` (3.211.774 B, SHA-256 `127fccdb5fc0945309b310f3f17c6168e1a395072907dca0f131aaf57338d9f3`). `node --check rotlicht-welt.js` grün; nichts committet, gepusht oder veröffentlicht.

## 20.12.2026 · Galgenmännchen: Umlaute und Feldanzahl korrigiert

**Auftrag:** Ausschließlich den Umlautfehler in Galgenmännchen beheben: Ä, Ö, Ü statt AE, OE, UE speichern und anzeigen; jeder Umlaut ist ein Buchstabe und ein Feld (KÄSE = 4 Felder); Buchstabenauswahl passt zur Schreibweise; Wörterlisten aller Schwierigkeitsstufen prüfen; keine Änderung an Oberfläche oder Spiellogik. Vorher sichern, in `Documents/Homepage` arbeiten, bytegleich nach `Documents/GitHub/Homepage` spiegeln.

**Umsetzung:**
- **`spiele/brettspiele/galgen/galgen.html` (Frontend, 67 Wörter):** `kaese` → `käse` (Stufe 1, 4 Buchstaben), `baecker` → `bäcker` (Stufe 2, 6), `gaertner` → `gärtner` (Stufe 2, 7), `eichhoernchen` → `eichhörnchen` (Stufe 3, 12), `schluessel` → `schlüssel` (Stufe 3, 9); Kategorie `Suess` → `Süß` (4 Einträge). Die vorhandene Buchstabenauswahl `ALPHABET` enthielt `äöüß` bereits; Umlaute sind eigene Tasten und werden als ein Zeichen verglichen und angezeigt. Keine Änderung an HTML-Struktur, CSS, Regeln, Punkten oder Ablauf.
- **Server-Wörterlisten (`spiele/connector/galgen.go`, `spiele/connector-online/galgen.go`, je 99 Wörter):** dieselben 5 Korrekturen plus `floete` → `flöte` (Stufe 2, 5 Buchstaben) und die 6 Kategorien `Süß`; `sofaecke` (Sofa-Ecke, kein Umlaut) bleibt unverändert. Die vorhandene Rune-Zählung (`len([]rune(w.Wort))`, Anzeige je Rune) und die Spiellogik sind unverändert. Beide Go-Dateien bleiben bytegleich; die Go-Binaries wurden nicht neu gebaut (nicht Teil der Änderung).

**Tests (Playwright/Chromium, `temp/galgen-umlaute-2026-12-20/check.js`, `result.json`: 267 Prüfungen, 0 Fehler, 0 Seiten-/Konsolenfehler):**
- **Wörterlisten statisch:** Frontend 67 Einträge, Server je 99 und untereinander gleich; keine ae/oe/ue-Schreibweise mehr in Wörtern oder Kategorien (Server außer `sofaecke`); alle Zeichen aller Frontend-Wörter sind in der 30er-Auswahl (a–z, ä, ö, ü, ß); jede Stufe 1, 2 und 3 hat Umlautwörter: Stufe 1 `KÄSE` (Ä), Stufe 2 `BÄCKER`/`GÄRTNER` (Ä; Server zusätzlich `FLÖTE` mit Ö), Stufe 3 `EICHHÖRNCHEN` (Ö) und `SCHLÜSSEL` (Ü).
- **Praktisch gespielt (Desktop 1000×900):** `KÄSE` 4 Felder, `BÄCKER` 6, `GÄRTNER` 7, `EICHHÖRNCHEN` 12, `SCHLÜSSEL` 9; jeweils Taste mit Ä/Ö/Ü vorhanden und groß geschrieben; Grundbuchstabe A/O/U ist Fehlgriff und öffnet kein Feld; Umlauttaste öffnet genau ein Feld mit Ä/Ö/Ü, gibt 1 Punkt und wird als „✔ Ä – 1 Buchstabe(n)“ protokolliert; Runde komplett gelöst, Anzeige und Auflösungskacheln zeigen das Wort in Großschreibung mit Umlaut (KÄSE, EICHHÖRNCHEN …), 4/6/7/12/9 Punkte, 0 Fehler. `KÄSE` zusätzlich über Variante „Leicht“ (Stufe 1) gespielt; 10 Ziehungen der Variante „Leicht“ ergaben nur Stufe-1-Wörter. Je 30 Tasten, keine ae/oe/ue-Taste.
- **Screenshots gesichtet:** `shot-kaese-umlaut.png` (K – Ä – _ – _, Taste Ä), `shot-kaese-ergebnis.png` (K Ä S E), `shot-eichhoernchen-umlaut.png` (Ö in 12 Feldern), `shot-eichhoernchen-ergebnis.png` (mobile 390×844, 12 Kacheln).
- **Statische Prüfungen:** Inline-Skript der Seite mit `node --check` ok; `gofmt -l` leer; `go test -run "TestGalgenRegeln|TestBotGalgen" ./...` in `spiele/connector` (0,166 s) und `spiele/connector-online` (0,145 s) exit 0; `git diff --check` exit 0. Kein echter Online-Tisch und kein Neu-Build der Go-Binaries getestet.

**Dateien, Backup und Spiegelung:**
- Vorher-Backup: `temp/galgen-umlaute-2026-12-20/backup/` mit `galgen.html` (50.838 B, SHA-256 `122ff150…`), `galgen.go` (14.819 B, SHA-256 `f53290b9…`), `connector-online/galgen.go` (gleich) und `ENTWICKLUNGSSTAND.md`; `backup-info.json` daneben.
- Geändert und bytegenau gespiegelt (`cmp` je 0, `diff -rq` ohne Unterschied): `spiele/brettspiele/galgen/galgen.html` 50.830 B, SHA-256 `ee54359284df342689e2ab4a3b1b7392044249934ed2989aca6b6a46f1807aec` (CRLF erhalten); `spiele/connector/galgen.go` und `spiele/connector-online/galgen.go` je 14.819 B, SHA-256 `f66acd69062836f07ed1b2182da8b6c32a1179d7ccaff815fa1124215e7bf072` (LF erhalten). Nichts committet.

## 20.12.2026 · Würfelspiele: Doppelüberschriften entfernt und Startbildschirme vereinheitlicht

**Auftrag:** Alle betroffenen Würfelspiele überarbeiten: zusätzliche eingebettete Überschrift samt Erklärung entfernen (eigentliche Überschrift bleibt, kein Ersatz, freien Platz nutzen); Startbildschirme mit manueller Namenseingabe auf „Gegen Bots“ und „Am Gerät“ vereinfachen; Namen automatisch aus Connector/Spieleridentität, Bot-Bibliothek bzw. „Spieler 1, 2, …“; Styles Klassisch/Mädchen/Buben, Regeln und Mehrspielerfunktionen erhalten; keine Änderung an Mechanik, Regeln, Punkteberechnung, Spiellogik, Connector oder Identität. Vorher-Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`; Desktop und Smartphone prüfen, nichts committen.

**Bestandsaufnahme:** Kategorie Würfelspiele umfasst 15 Spiele. Manuelle Namenseingabe im Startcode hatten 10 Spiele: die 8 Rahmen-Spiele unter `spiele/wuerfelspiele/` (Streichhölzer auswürfeln, Teure Sieben, Unter oder über sieben, Würfelpoker, Der Turm, Eins bis Sechzehn, Fenster würfeln, Rentmeister) sowie 10.000 und Lügen Mäxchen unter `spiele/brettspiele/`. Ohne manuelle Namenseingabe und deshalb unverändert geprüft: Kniffel, Pig, Ferkelspiel, Chicago, Ship Captain Crew.

**Umsetzung:**
- **Gemeinsamer Rahmen (`rahmen.js`, `stil.css`, 8 HTML-Dateien):** Namensfelder, `namenAusFeld`/`setzeNamen`/`namensZeile` und `tg-wuerfel-namen` entfernt. Start zeigt „Spielart“ mit zwei großen Buttons „Gegen Bots“/„Am Gerät“ (`aria-pressed`, ✓-Markierung), Bot-Stufe nur bei Bedarf, kompakte Spielerzahl (2–6 bzw. spielspezifisch), „Partie starten“, Varianten und Regeln. Gegen Bots: Mensch aus `connectorName()` (URL `name`, `sessionStorage`/`localStorage` `tg-player-name`, sonst „Du“), Bots aus der Bot-Bibliothek des Spiels; Am Gerät: „Spieler 1..n“. Neue API `TGW.schnittstelle.start(namen)` startet direkt; `startbildschirm()`/`neu` über `starteNeuePartie()`.
- **Doppelte Überschrift:** Die 4 noch offenen Spiele Streichhölzer auswürfeln, Teure Sieben, Unter oder über sieben und Würfelpoker erhielten wie die 4 bereits erledigten das Muster `html.tg-eingebettet` + Kopf-Skript + `entferneDoppelteUeberschrift()` in `*-2.0.js`; alle 8 `wuerfelspiele/*.html` auf `?v=2.0.3` gehoben. Eingebettet wird `.kopf` ausgeblendet, `.kopf .rahmen-kopf` entfernt, `.rahmen` beginnt oben bei 8 px; eigenständig bleibt der Kopf.
- **10.000 (`zehntausend.html`):** Modus-Select und Namensliste durch zwei Modus-Buttons ersetzt; `#anzahl` (2–6) bleibt. `spielerAusFormular()` nutzt im Bot-Modus Connector-Name + `tgBotNamenZiehen`, lokal „Spieler 1..n“; Online-/API-Pfad `start({online, spieler, …})` unverändert erhalten.
- **Lügen Mäxchen (`maexchen.html/.js/.css`):** „Dein Name“/`#nameMensch` entfernt; „Gegen Computer“ → „Gegen Bots“, Stil „Normal“ → „Klassisch“. `start()` erzeugt ohne `namen` im Bot-Modus `[connectorName()]`, lokal „Spieler 1..anzahl“; übergebene `namen` und Online-Zweig bleiben. Modus-Buttons auf 46 px Mindesthöhe, Mobilbeschriftung der Stil-Buttons passt einzeilig (Klassisch/Mädchen/Buben).
- **Unverändert:** Würfelmechanik, Regeln, Punkteberechnung, Spiellogik, `online.js`, Connector, zentrale Identität, andere Kategorien. `wuerfelspiele/index.html` nur Hinweistexte („Spielart wählen“, „Neu aufstellen“) angepasst.

**Tests (Playwright/Chromium, `temp/wuerfelspiele-start-2026-12-20/check.js`, `result.json`: 1.778 Prüfungen, 0 Fehler, 0 Seiten-/Konsolenfehler, 108 Screenshots):**
- **Startmatrix:** 10 Spiele × 2 Viewports (Desktop 1000×900, Smartphone 390×844) × 3 Styles (klassisch, maedchen, buben) = 60 Startbildschirme. Je Lauf: 0 Eingabefelder, genau 3 Stil-Buttons Klassisch/Mädchen/Buben, Modus-Buttons „Gegen Bots“/„Am Gerät“ sichtbar, Regeln vorhanden (bei Fenster `#fvBox`/`#fvRegelnKnopf`), „Partie starten“ im Sichtbereich, kein Namensblock. Modus-Buttons: Rahmen min. 166 × 48 px, 10.000 min. 169 × 48 px, Mäxchen min. 149,5 × 46 px. Style bleibt nach Wechsel Am Gerät und zurück identisch (Container-Stil verglichen, `data-stil` gesetzt); alle 3 Styles je Spiel/Viewport sichtbar unterschiedlich. Repräsentative Screenshots aller Styles/Viewports gesichtet (`shots/`).
- **Eingebettet/Doppelüberschrift:** 8 Spiele im Test-Rahmen mit Connector-Titelzeile; `tg-eingebettet`, `.kopf` `display:none` (nicht sichtbar), `.kopf .rahmen-kopf` nicht mehr im DOM, kein „TrashyGecko“/Titel/Unterzeile doppelt, `.rahmen` oben ≤ 12 px; Gegen-Bots-Start mit Connector-Name „Anna“ und Bot-Namen aus der jeweiligen Bibliothek. Screenshot `shot-embed-streichhoelzer.png` gesichtet (keine Doppelüberschrift, Spielkopf weg).
- **Praktisch Desktop + Smartphone:** 8 Rahmen-Spiele je 2 Viewports: Gegen Bots mit 3 Plätzen (Mensch „Anna“, 2 Bots aus Bibliothek, eindeutig, gleiche Namen in Spielerleiste), eine Zug-Aktion ändert `tick`; Am Gerät mit Minimum und 3 Spielern exakt „Spieler 1“–„Spieler 3“, eine Aktion ändert `tick`; Stil bleibt im Spiel. 10.000: Bot mit 3 Spielern (Anna + 2 Bibliotheks-Bots) und lokal 3 Spieler, je Wurf mit Augenzahl > 0, Regeln-Knopf öffnet Regelblatt. Mäxchen: Bot mit 3 (Anna + 2 Bibliotheks-Bots) und lokal 4 Spieler „Spieler 1“–„Spieler 4“, je Wurf ändert Zustand, Regeln-Knopf sichtbar. 0 Fehler in allen 20 Läufen.
- **Identität:** Streichhölzer, 10.000 und Mäxchen: ohne Connector-Name Fallback „Du“; mit `localStorage tg-player-name = Ben` erscheint „Ben“; mit URL `?name=Anna` „Anna“ (Matrix/Praktiktests). Connector-Start im Test-iframe und Bot-Bibliotheken aller 10 Spiele bestätigt. Kein physisches Smartphone/echter Connector getestet (Browser-Simulation).

**Dateien, Backup und Spiegelung:**
- Vorher-Backup: `temp/wuerfelspiele-start-2026-12-20/backup/` mit 19 Spieldateien und `ENTWICKLUNGSSTAND.md` (20 Dateien); vorher bytegleich mit GitHub-Spiegel.
- Geändert und bytegenau nach `Documents/GitHub/Homepage` gespiegelt (`cmp` je 0, `diff -rq` ohne Unterschied): 19 Dateien – 8 `spiele/wuerfelspiele/*.html` (1.357–3.590 B), 4 `*-2.0.js` (6.285–7.725 B), `rahmen.js` (49.151 B), `stil.css` (24.109 B), `index.html` (3.090 B), `zehntausend.html` (118.391 B), `maexchen.html` (9.079 B), `maexchen.js` (48.583 B), `maexchen.css` (25.052 B). SHA-256 aller 19 Dateien in `temp/wuerfelspiele-start-2026-12-20/manifest.txt`; u. a. `rahmen.js` `8274ad08…c57df4`, `stil.css` `2cd7cfd2…dc49bb`, `zehntausend.html` `65743467…2dfea614`, `maexchen.js` `6ed5dfaa…7b225c`.
- `node --check` für `rahmen.js`, 4 `*-2.0.js`, `maexchen.js` und Inline-Skript 10.000 ohne Fehler; `git diff --check` exit 0; Zeilenenden/BOM erwartungsgemäß erhalten (LF-Dateien LF, CRLF-Dateien CRLF); nichts committet.

## 20.12.2026 · Rentmeister: Doppelte Überschrift entfernt

**Auftrag:** Ausschließlich das Würfelspiel „Rentmeister“ bearbeiten. Die zusätzliche Überschrift „TrashyGecko Würfelspiele / Rentmeister / Drei Würfel · sechs Würfe · Zahlen 3 bis 8“ samt Erklärung vollständig entfernen; die eigentliche Spielüberschrift oben bleibt erhalten, keine Ersatzüberschrift, den frei werdenden Platz nutzen. Spielbrett, Würfel, Regeln und Spiellogik unverändert, keine anderen Spiele bearbeitet. Vorher-Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`; Desktop und Smartphone kontrollieren, Änderungen und Testergebnis dokumentieren.

**Umsetzung (nur `spiele/wuerfelspiele/rentmeister.html` und `rentmeister-2.0.js`):**
- **`rentmeister.html`:** Ein kleines Skript im Kopf setzt bei Einbettung (`window.self !== window.top`) `html.tg-eingebettet`. Das nur dort geltende CSS blendet den Kopf des Rahmens (`.kopf`: Marke, `.rahmen-titel` „Rentmeister“, Unterzeile und die im Connector ohnehin ausgeblendete Rückweg-Zeile) aus und setzt `.rahmen` oben auf 8 px. Eigenständig bleibt der Kopf unverändert.
- **`rentmeister-2.0.js`:** `entferneDoppelteUeberschrift()` entfernt eingebettet `.kopf .rahmen-kopf` zusätzlich aus dem DOM, bevor die API „bereit“ meldet. Gemeinsame Dateien (`rahmen.js`, `stil.css`, `spiel-start.css`), das Regelmodul `spiele/rentmeister.js` und andere Spiele sind unverändert.

**Tests (Playwright/Chromium, Skript `temp/rentmeister-aufraeumen-2026-12-20/check.js`, Ergebnis `result.json`):**
- **Eingebettet im Test-Rahmen mit Titelzeile „Rentmeister“** (Desktop 742×800, Smartphone 372×800): 0 Seiten- und Konsolenfehler; `.kopf` nicht sichtbar (0 × 0, `display: none`), `.kopf .rahmen-kopf` im DOM nicht mehr vorhanden, Marke, Titel und Unterzeile weg; sichtbarer Text im iframe ohne „TrashyGecko“, „Drei Würfel · sechs Würfe · Zahlen 3 bis 8“ und ohne eigenes „Rentmeister“; äußerer Titel „Rentmeister“ genau 1× sichtbar. API `Rentmeister.bereit` true, Version `2.0.0`.
- **Platz und laufendes Spiel eingebettet:** `.rahmen` beginnt bei y = 0, `.einrichten` bei y = 8 px (Desktop 714 × 457,5 px, Smartphone 352 × 838,5 px). Desktop-Startseite passt ohne Scrollen in 800 px (scrollHeight = clientHeight = 800). Smartphone-Startseite braucht bei 800 px Höhe 871 px (71 px Scroll; „Partie starten“ sichtbar); ohne den entfernten Kopf lag sie zuvor darüber. Laufendes Spiel („Am Gerät“ → „Partie starten“ → „Würfeln“ → erste Auswahl): Tafel y = 8 px, Desktop 714 × 623,6 px, Smartphone 352 × 601,5 px, scrollHeight = clientHeight = 800; „Neu aufstellen“ sichtbar; `.kopf` bleibt weg; kein Querscrollen (scrollWidth = innerWidth = 742 bzw. 372). Phase nach Wurf `waehlen`, nach Auswahl `wurf`, `tick: 2`, Punkte gleich 3 × gewähltem Würfel (Desktop 15, Smartphone 15).
- **Drei Stile** klassisch, maedchen, buben eingebettet geprüft (je Desktop und Smartphone): Überschrift überall entfernt, 0 Fehler. Screenshots `temp/rentmeister-aufraeumen-2026-12-20/embed-{desktop,mobil}-*.png` gesichtet (Start, laufendes Spiel, Mädchen/Buben).
- **Eigenständig** Desktop 1000×900 und Smartphone 390×844: Kopf sichtbar (Desktop y = 18 px, Höhe 82,7 px; Smartphone y = 14 px, Höhe 108,6 px), Marke „TRASHYGECKO WÜRFELSPIELE“, Titel „Rentmeister“ genau 1×, Unterzeile „Drei Würfel · sechs Würfe · Zahlen 3 bis 8“, „← alle Spiele“; 0 Fehler, kein Querscrollen (scrollWidth = innerWidth = 1000 bzw. 390). Spiel gestartet, ein Wurf und eine Auswahl: Phase `wurf`, `tick: 2`, Punkte 18 (Desktop: 3 × 6) bzw. 12 (Smartphone: 3 × 4); Kopf bleibt eigenständig im laufenden Spiel sichtbar. Screenshots `standalone-desktop-spiel.png`, `standalone-mobil-spiel.png` gesichtet.

**Dateien, Backup und Spiegelung:**
- Vorher-Backup: `temp/rentmeister-aufraeumen-2026-12-20/backup/` mit `rentmeister.html` (915 B, 24 Zeilen, SHA-256 `b57107305e20382bacbc5656d5449b6276abb18626edcd3a2d4c4d66daa24890`), `rentmeister-2.0.js` (6.224 B, 177 Zeilen, SHA-256 `0fb02fe0468c129f3bdeb1034d17e90b63b03b1bdfc2a60c300ed18fd896111f`) und `spiele/rentmeister.js` (5.648 B, 178 Zeilen, SHA-256 `5baf6ad51d014b859c72aed13424cc81db5b5c3e31d46465f3ae679491fc85ee`, unverändert).
- Geändert und bytegenau gespiegelt (`cmp` je 0): `spiele/wuerfelspiele/rentmeister.html` 1.369 B, 31 Zeilen, SHA-256 `52a85f9f71db7627d6d5c5a5b8b76be3955d47f5ba851d7df406c6630f30767e`; `spiele/wuerfelspiele/rentmeister-2.0.js` 6.707 B, 188 Zeilen, SHA-256 `ca846d8fb844360004289531655dbbf7d74d70e4891c35117d7607b5ba107f9b`. `git diff --check` ohne Meldung, keine anderen Spiele geändert, nichts committet.

## 20.12.2026 · Fenster würfeln: Originalregeln und Hausvariante integriert

**Auftrag:** Ausschließlich „Fenster würfeln“ bearbeiten. Beide Varianten auf dem Startbildschirm anbieten, die vorhandene Variante weiterverwenden und die fehlende Hausvariante sauber ergänzen. Regeln der gewählten Variante samt kurzem Beispiel zeigen, besonders deutlich „nur ein Wurf zählt“ bei der Hausvariante; Varianten nicht vermischen. Gewählte Variante bleibt die ganze Partie erhalten; Punktewertung und Spielende für beide getrennt prüfen; Klassisch, Mädchen und Buben berücksichtigen; Desktop und Smartphone kontrollieren. Keine anderen Spiele ändern, Vorher-Backup, bytegenau nach `Documents/GitHub/Homepage` spiegeln, nichts committen.

**Vorhandene Variante:** Die bisherige Spiellogik in `spiele/fenster.js` war bereits die Variante „Originalregeln“: drei Würfel, bis zu drei Würfe je Zug, jeder Wurf zählt sofort (`punkte += Wert`), „Zug beenden“ beendet den Zug früher mit erhaltenen Punkten, nach dem dritten Wurf wechselt der Spieler automatisch. Wertung 1 / 4 / 9 für eine / zwei / drei Zweien, Ziel 30. Diese Zweige blieben unverändert; ergänzt wurde die Hausvariante als getrennte Aktionslogik.

**Umsetzung (nur `spiele/wuerfelspiele/fenster.html`, `fenster-2.0.js`, `spiele/fenster.js`):**
- **Startbildschirm (`fenster.html`, `fenster.js`):** Neue Variantenbox (`#fvBox`) als erstes Kind von `.einrichten` mit zwei Radiokarten: „Originalregeln“ und „Hausvariante – Strategisches Fensterwürfeln“, je Kurzregel und Beispiel. Auswahl vor Spielbeginn; Speicherung in `localStorage` (`fenster-variante`); das alte feste `details.regeln` im Startbildschirm entfernt. Gut sichtbarer Knopf „Regeln anzeigen: Originalregeln“ bzw. „…: Hausvariante“. Der Titel wurde zu `.fv-titel`, und die Radiohöhe wird über `#fvBox` gesetzt, weil die mobilen `!important`-Regeln von `../spiel-start.css` sonst 48 px erzwingen.
- **Regelblatt (`fenster.js`, `fenster.html`):** Das vorhandene Regelblatt `.regeln-blatt .regeln-inhalt` wird variantengerecht neu gefüllt: Banner „Gewählte Variante: …“, Ziel, Zug, Wertung, Beispiel, Gewinnen. Originalregeln zeigen das Sammel-Beispiel „2, 4, 5 → 1 Punkt; danach 2, 2, 5 → 4 Punkte. Zusammen 5 Punkte.“; die Hausvariante hat eine rote Warnbox „Wichtig: Nur ein einziger Wurf zählt. …“ und das Beispiel „Wurf 1: 2, 4, 5 → 1 Punkt. Du würfelst noch einmal; Wurf 1 ist verloren. Wurf 2: 2, 2, 5 → 4 Punkte. Du behältst ihn: Der Zug bringt 4 Punkte – nicht 5.“ Kein Text der jeweils anderen Variante. Tabellentitel und Kurzregel `.so-text` wechseln passend; `.so-mehr` öffnet weiterhin das Regelblatt der aktiven Variante.
- **Hausvariante (getrennte Funktionen `fensterHausWurf`, `fensterHausBehalten`):** 3 Würfel, höchstens 3 Würfe; nach jedem Wurf „Ergebnis behalten“ (primär) oder „Nochmal würfeln“ (sekundär). Nur der behaltene Wurf wird gutgeschrieben; beim Weiterwürfeln wird der vorherige Wurf endgültig verworfen (Verlauf: „… verwirft … – zählt nicht“). Nach dem dritten Wurf wird nur dieser automatisch übernommen, der Zug wechselt; der dritte Wurf bleibt sichtbar, und ein `halten` auf den alten Würfeln ist gesperrt (`p.wuerfe = 0`). Wertung 0 / 1 / 4 / 9, Ziel 30. „Neu aufstellen“, „Neues Spiel“ (`neu`) und Neuladen behalten die gewählte Variante; `z.fensterVariante` wird beim Start fixiert.
- **Bot und Schnittstelle 2.0 (`fenster-2.0.js`):** Bot der Hausvariante behält ab 4 Punkten (zwei Zweien), nach dem zweiten Wurf auch eine einzelne Zwei, sonst wird neu gewürfelt; Original-Bot unverändert. API: `start({ variante: "original" | "haus" })` (sonst `unbekannte-variante`), `zustand().variante`, `aktuelleVariante()`/`varianteSetzen()` am Regelmodul. Gemeinsame Dateien (`rahmen.js`, `stil.css`, `spiel-start.css`) und andere Spiele unverändert.

**Tests (Playwright/Chromium, Skript `temp/fenster-varianten-2026-12-20/check.js`, 0 Seiten- und Konsolenfehler):**
- **Startbildschirm, Regeln, Stile:** 3 Stile (klassisch, maedchen, buben) × Desktop 1000×900 und Smartphone 390×844 = 6 Läufe. Beide Radiokarten (Höhe 18 px) und Beispiele vorhanden, „Regeln anzeigen: …“ sichtbar, kein altes `details.regeln`, kein Querscrollen (scrollWidth = innerWidth = 1000 bzw. 390). Regeln öffnen mit passendem Banner/Beispiel und ohne Texte der anderen Variante; Haus-Regeln mit Warnbox („Wichtig: Nur ein einziger Wurf zählt.“) und Beispiel „nicht 5“; Schließen funktioniert. Auswahl speichert in `localStorage`, Knopftext wechselt. Screenshots gesichtet (`shot-{desktop,mobil}-{klassisch,maedchen,buben}-*-regeln.png`, `shot-*-start-haus.png`).
- **Echte Bedienung Desktop 1000×900 und Smartphone 390×844:** Originalregeln über „Am Gerät“ → „Partie starten“: Tabelle „Originalregeln · Zweierpunkte“, Wurf 1 sofort gutgeschrieben, Hinweis „Wurf 2 von 3 · n Punkte“, Knöpfe „Würfeln“/„Zug beenden“; „Zug beenden“ wechselt Spieler und erhält Punkte. Hausvariante: Tabelle „Hausvariante · Zweierpunkte“, Hinweis „Nur ein Wurf zählt …“, nach Wurf 1 „Ergebnis behalten“/„Nochmal würfeln“ und 0 Punkte, nach „Nochmal würfeln“ weiterhin 0 Punkte und Verlauf „verwirft … zählt nicht“, nach „Ergebnis behalten“ nur der zweite Wurf gutgeschrieben; drei Würfe von Spieler 2: nur der dritte zählt, danach automatisch Spielerwechsel, dritter Wurf bleibt sichtbar, Hinweis „Der dritte Wurf wurde übernommen – es zählt nur dieser eine Wurf.“ Regelblatt im Spiel zeigt die Hausregeln. „Neu aufstellen“ und Neuladen behalten die Auswahl Haus. Screenshots gesichtet (`shot-{desktop,mobil}-{original-nach-wurf,haus-nach-wurf1,haus-nach-behalten,haus-nach-drittem-wurf}.png`).
- **Wertung, Spielende, API (Playwright, `reducedMotion`):** `wert` liefert für keine/eine/zwei/drei Zweien 0/1/4/9. Originalregeln mit 2 Spielern: drei Würfe summieren alle Werte (Summe nach Wurf 3), nach dem dritten Wurf Wechsel; Spieler 2 würfelt und beendet mit „Zug beenden“ (Punkte bleiben). Volle Solo-Partie Originalregeln (je Runde ein Wurf und „Zug beenden“): 40 Würfe, Punktestand nach jedem Wurf exakt gleich der Summe, Spielende bei 30 Punkten, `ende.text` „30 Zweierpunkte erreicht.“, genau ein `fenster:ende`-Ereignis, Aktion danach `spiel-laeuft-nicht`, Variante durchgehend `original`. Hausvariante mit 2 Spielern: Wurf 1 offen (0 Punkte), Wurf 2 verwirft Wurf 1 und bleibt bei 0, „halten“ bucht nur Wurf 2; drei Würfe von Spieler 2 buchen nur den dritten (z. B. [6,4,5]=0, [5,5,3]=0, [2,6,6]=1 → 1 Punkt), danach Wechsel; `halten` ohne eigenen Wurf `aktion-nicht-erlaubt`; Variante durchgehend `haus`. Volle Solo-Partie Hausvariante im Wechsel aller drei Zugarten (nach Wurf 1 behalten, einmal neu, zweimal neu): 39 Runden, 78 Würfe, Punktestand nach jeder Entscheidung gleich der erwarteten Summe nur der behaltenen bzw. dritten Würfe, Spielende bei 31 Punkten, genau ein `fenster:ende`-Ereignis, Aktion danach `spiel-laeuft-nicht`. `start({variante:"quatsch"})` → `unbekannte-variante`; `start({variante:"original"|"haus"})` und `zustand().variante` korrekt; „Neues Spiel“ bzw. `neu` behält die Variante (Haus, 0 Punkte, Tabelle „Hausvariante · Zweierpunkte“). Bot geprüft: Haus behält [2,2,5] und [2,4,5] im zweiten Wurf, würfelt bei [2,4,5] im ersten und [1,3,4] im zweiten weiter; Original würfelt bis 3.
- **Eingebettet** (Test-Rahmen 372×800, Haus-Regeln): `.kopf` weiterhin ausgeblendet, Variantenbox vorhanden, kein Querscrollen (scrollWidth = innerWidth = 372), Regelblatt mit Haus-Warnbox und Beispiel „nicht 5“; Screenshot `shot-embed-mobil-haus-regeln.png` gesichtet. Online-Partie nicht eigens geprüft; ohne `z.fensterVariante` greift wie bisher Originalregeln.

**Dateien, Backup und Spiegelung:**
- Vorher-Backup: `temp/fenster-varianten-2026-12-20/backup/` mit `fenster.html` (1.362 B, SHA-256 `ded78a5d…0e3`), `fenster-2.0.js` (6.615 B, SHA-256 `d7f4dc46…c4957c`) und `spiele/fenster.js` (5.047 B, SHA-256 `d037d750…ceebdd`).
- Geändert und bytegenau nach `Documents/GitHub/Homepage` gespiegelt (`cmp` je 0): `spiele/wuerfelspiele/fenster.html` 3.590 B, 56 Zeilen, SHA-256 `90004783ee6831073b58b104ba29aa88951c6ba711a3e94586dbe868b5674f49`; `spiele/wuerfelspiele/fenster-2.0.js` 7.322 B, 203 Zeilen, SHA-256 `2cc7df6230e288d729ac60ea0311ea78b92b21159d2ce502c5bf32e12064044f`; `spiele/wuerfelspiele/spiele/fenster.js` 18.851 B, 468 Zeilen, SHA-256 `acb6af1442607040cab59c0a4b274281404d77cecd39007d9682a2c7e5f07300`. `git diff --check` ohne Meldung; keine anderen Spiele geändert; nichts committet.

## 20.12.2026 · Fenster würfeln: Doppelte Überschrift entfernt

**Auftrag:** Ausschließlich das Würfelspiel „Fenster würfeln“ (Fensterwürfeln) bearbeiten. Die zusätzliche mehrzeilige Überschrift „TRASHYGECKO WÜRFELSPIELE / Fenster würfeln / Drei Würfel · bis zu drei Würfe · nur Zweien zählen · Ziel 30“ samt Erklärung vollständig entfernen; die eigentliche Spielüberschrift im Connector darüber bleibt erhalten, keine Ersatzüberschrift, frei werdenden Platz nutzen. Spielregeln, Würfelmechanik und Spiellogik unverändert, keine anderen Spiele bearbeitet. Vorher-Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`; Smartphone und Desktop kontrollieren, Änderungen dokumentieren.

**Umsetzung (nur `spiele/wuerfelspiele/fenster.html` und `fenster-2.0.js`):**
- **`fenster.html`:** Ein kleines Skript im Kopf setzt bei Einbettung (`window.self !== window.top`) `html.tg-eingebettet`. Das nur dort geltende CSS blendet den Kopf des Rahmens (`.kopf`: Marke, `.rahmen-titel` „Fenster würfeln“, Unterzeile und die im Connector ohnehin ausgeblendete Rückweg-Zeile) aus und setzt `.rahmen` oben auf 8 px. Eigenständig bleibt der Kopf unverändert.
- **`fenster-2.0.js`:** `entferneDoppelteUeberschrift()` entfernt eingebettet `.kopf .rahmen-kopf` zusätzlich aus dem DOM, bevor die API „bereit“ meldet. Gemeinsame Dateien (`rahmen.js`, `stil.css`), das Regelmodul `spiele/fenster.js` und andere Spiele sind unverändert.

**Tests (Playwright/Chromium, Skript `temp/fenster-aufraeumen-2026-12-20/check.js`, Ergebnis `result.json`):**
- **Eingebettet im Test-Rahmen mit Titelzeile „Fenster würfeln“** (Desktop 742×800, Smartphone 372×800): 0 Seiten- und Konsolenfehler; `.kopf .rahmen-kopf`, Marke, `.rahmen-titel` und Unterzeile im iframe nicht mehr vorhanden; `.kopf` nicht sichtbar (0 × 0), sichtbarer Text oberhalb der Tafel leer; kein „TrashyGecko“, „Drei Würfel“, „bis zu drei Würfe“, „nur Zweien zählen“ oder „Ziel 30“; äußerer Titel „Fenster würfeln“ genau 1× sichtbar.
- **Platz:** Tafel beginnt eingebettet bei y = 8 px (vorher eigenständig y = 112,7 px Desktop bzw. 134,6 px Smartphone). Startseite und laufendes Spiel („Am Gerät“, „Partie starten“, ein Wurf mit drei Würfeln, `tick: 1`) passen ohne Scrollen in den 800-px-Rahmen (scrollHeight = clientHeight = 800, scrollWidth = innerWidth = 742 bzw. 372).
- **Eigenständig** Desktop 1000×900 und Smartphone 390×844: Kopf genau einmal sichtbar (Marke, „Fenster würfeln“, Unterzeile, „← alle Spiele“), 0 Fehler, Tafel y = 112,7 bzw. 134,6 px, kein Überlauf, Spiel startet (ein Wurf: Desktop [2,2,1] = 4 Zweier, Smartphone [2,6,5] = 1 Zweier).
- **Drei Stile** klassisch, maedchen, buben eingebettet geprüft: Überschrift überall entfernt, 0 Fehler. Screenshots `temp/fenster-aufraeumen-2026-12-20/after-*.png` gesichtet.

**Dateien, Backup und Spiegelung:**
- Backup: `temp/fenster-aufraeumen-2026-12-20/backup/fenster.html` (908 B, SHA-256 `cbefd6a7…180dc`) und `backup/fenster-2.0.js` (6.132 B, SHA-256 `b12dcc59…a9ef4`).
- Geändert und bytegenau gespiegelt: `spiele/wuerfelspiele/fenster.html` 1.362 B, 31 Zeilen, SHA-256 `ded78a5d2b1fc5bb8aad6e1fcd7183953f49b320b8ec6713071001b71d4600e3` (+7/−0); `spiele/wuerfelspiele/fenster-2.0.js` 6.615 B, 189 Zeilen, SHA-256 `d7f4dc46f00ab773a942449136d252eb74643a0ad2edb8ec09a0555211c4957c` (+11/−0). `cmp` je 0, `git diff --check` ohne Meldung, nichts committet.

## 20.12.2026 · Eins bis Sechzehn: Doppelte Überschrift entfernt

**Auftrag:** Ausschließlich das Würfelspiel „Eins bis Sechzehn“ bearbeiten. Die zusätzliche mehrzeilige Überschrift „TRASHYGECKO WÜRFELSPIELE / Eins bis Sechzehn / Drei Würfel · Zahlen 1–16 vorwärts und rückwärts“ samt Unterzeile vollständig entfernen; die eigentliche Spielüberschrift im Connector darüber bleibt bestehen, keine Ersatzüberschrift, frei werdenden Platz nutzen. Spielfeld, Würfel, Regeln und Spiellogik unverändert, keine anderen Spiele bearbeitet. Vorher-Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`; Smartphone und Desktop kontrollieren, Änderungen und Testergebnis dokumentieren.

**Umsetzung (nur `spiele/wuerfelspiele/eins-bis-sechzehn.html` und `eins-bis-sechzehn-2.0.js`):**
- **`eins-bis-sechzehn.html`:** Ein kleines Skript im Kopf setzt bei Einbettung (`window.self !== window.top`) `html.tg-eingebettet`. Das nur dort geltende CSS blendet den Kopf des Rahmens (`.kopf`: Marke, `.rahmen-titel` „Eins bis Sechzehn“, Unterzeile und die im Connector ohnehin ausgeblendete Rückweg-Zeile) aus und setzt `.rahmen` oben auf 8 px. Eigenständig bleibt der Kopf unverändert.
- **`eins-bis-sechzehn-2.0.js`:** `entferneDoppelteUeberschrift()` entfernt eingebettet `.kopf .rahmen-kopf` zusätzlich aus dem DOM, bevor die API „bereit“ meldet. Gemeinsame Dateien (`rahmen.js`, `stil.css`), das Regelmodul `spiele/eins-bis-sechzehn.js` und andere Spiele sind unverändert.

**Tests (Playwright/Chromium, Skript `temp/1bis16-aufraeumen-2026-12-20/check.js`, Ergebnis `result.json`):**
- **Eingebettet im Test-Rahmen mit Titelzeile „Eins bis Sechzehn“** (Desktop 742×800, Smartphone 372×800): 0 Seiten- und Konsolenfehler; `.kopf .rahmen-kopf`, Marke, `.rahmen-titel` und Unterzeile im iframe nicht mehr vorhanden; `.kopf` nicht sichtbar (0 × 0), sichtbarer Text oberhalb der Tafel leer; kein „TrashyGecko“, „Drei Würfel“ oder „Zahlen 1–16“; äußerer Titel „Eins bis Sechzehn“ genau 1× sichtbar.
- **Platz:** Tafel beginnt eingebettet bei y = 8 px (vorher eigenständig y = 112,7 px Desktop bzw. 134,6 px Smartphone). Die Startseite passt ohne Scrollen in den 800-px-Rahmen (scrollHeight = clientHeight = 800, scrollWidth = innerWidth = 742 bzw. 372). Das laufende Spiel („Am Gerät“, „Partie starten“, ein Wurf, `phase: waehlen`, `tick: 1`) hat im 800-px-Rahmen 841 px (Desktop) bzw. 965 px (Smartphone) Inhalt und scrollt dort wie bisher; der obere Bereich ist sofort sichtbar.
- **Eigenständig** Desktop 1000×900 und Smartphone 390×844: Kopf genau einmal sichtbar (Marke, „Eins bis Sechzehn“, Unterzeile, „← alle Spiele“), 0 Fehler, Tafel y = 112,7 bzw. 134,6 px, kein Überlauf, Spiel startet (`phase: waehlen`, `tick: 1`).
- **Drei Stile** klassisch, maedchen, buben eingebettet geprüft: Überschrift überall entfernt, 0 Fehler. Screenshots `temp/1bis16-aufraeumen-2026-12-20/after-*.png` gesichtet.

**Dateien, Backup und Spiegelung:**
- Backup: `temp/1bis16-aufraeumen-2026-12-20/backup/eins-bis-sechzehn.html` (939 B, SHA-256 `1ff7ac4f…e6acf0`) und `backup/eins-bis-sechzehn-2.0.js` (6.299 B, SHA-256 `4235f697…af3d5d`).
- Geändert und bytegenau gespiegelt: `spiele/wuerfelspiele/eins-bis-sechzehn.html` 1.393 B, 31 Zeilen, SHA-256 `e9b2a6c3fe06cbeb143f97f375b84f22a1a2ad98a10678f6dd18faf260103e04` (+7/−0); `spiele/wuerfelspiele/eins-bis-sechzehn-2.0.js` 6.782 B, 186 Zeilen, SHA-256 `2861f774aeed0e51df617eabf689021b5e62e5c0a4c3b4a2700c93ba505c6b57` (+11/−0). `cmp` je 0, `git diff --check` ohne Meldung, nichts committet.

## 20.12.2026 · Der Turm: Doppelte Überschrift entfernt

**Auftrag:** Ausschließlich das Würfelspiel „Der Turm“ bearbeiten. Die zusätzliche dreizeilige Überschrift „TrashyGecko Würfelspiele / Der Turm / Drei Würfel · eigene Stichzahl · gemeinsamer Turm“ ersatzlos entfernen; die eigentliche Spielüberschrift im Connector darüber bleibt bestehen, keine Ersatzüberschrift, frei werdenden Platz nutzen. Spielbrett, Würfel, Regeln und Spiellogik unverändert, keine anderen Spiele bearbeitet. Vorher-Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`; Desktop und Smartphone kontrollieren, Änderungen und Testergebnis dokumentieren.

**Umsetzung (nur `spiele/wuerfelspiele/der-turm.html` und `der-turm-2.0.js`):**
- **`der-turm.html`:** Ein kleines Skript im Kopf setzt bei Einbettung (`window.self !== window.top`) `html.tg-eingebettet`. Das nur dort geltende CSS blendet den Kopf des Rahmens (`.kopf`: Marke „TRASHYGECKO WÜRFELSPIELE“, `.rahmen-titel` „Der Turm“, Unterzeile und die im Connector ohnehin ausgeblendete Rückweg-Zeile) aus und setzt `.rahmen` oben auf 8 px. Eigenständig bleibt der Kopf unverändert.
- **`der-turm-2.0.js`:** `entferneDoppelteUeberschrift()` entfernt eingebettet `.kopf .rahmen-kopf` zusätzlich aus dem DOM, bevor die API „bereit“ meldet. Gemeinsame Dateien (`rahmen.js`, `stil.css`), das Regelmodul `spiele/der-turm.js` und andere Spiele sind unverändert.

**Tests (Playwright/Chromium, Skript `temp/turm-aufraeumen-2026-12-20/check.js`, Ergebnis `result.json`):**
- **Eingebettet im Test-Rahmen mit Titelzeile „Der Turm“** (Desktop 742×800, Smartphone 372×800): 0 Seiten- und Konsolenfehler; `.kopf .rahmen-kopf`, Marke, `.rahmen-titel` und Unterzeile im iframe nicht mehr vorhanden; sichtbarer Text oberhalb der Tafel leer; kein „TrashyGecko“, „Drei Würfel“, „eigene Stichzahl“ oder „gemeinsamer Turm“; äußerer Titel „Der Turm“ genau 1× sichtbar.
- **Platz:** Tafel beginnt eingebettet bei y = 8 px (vorher eigenständig y = 112,7 px Desktop bzw. 134,6 px Smartphone). Startseite und laufendes Spiel („Am Gerät“, „Partie starten“, 2 Stichzahl-Würfe, `phase: spiel`, `tick: 2`) passen ohne Scrollen in den 800-px-Rahmen (scrollHeight = clientHeight = 800, scrollWidth = innerWidth = 742 bzw. 372).
- **Eigenständig** Desktop 1000×900 und Smartphone 390×844: Kopf genau einmal sichtbar (Marke, „Der Turm“, Unterzeile, „← alle Spiele“), 0 Fehler, Tafel y = 112,7 bzw. 134,6 px, kein Überlauf, Spiel startet (`phase: spiel`, `tick: 2`).
- **Drei Stile** klassisch, maedchen, buben eingebettet geprüft: Überschrift überall entfernt, 0 Fehler. Screenshots `temp/turm-aufraeumen-2026-12-20/after-*.png` gesichtet.

**Dateien, Backup und Spiegelung:**
- Backup: `temp/turm-aufraeumen-2026-12-20/backup/der-turm.html` (903 B, SHA-256 `47377acd…a5b7a0`) und `backup/der-turm-2.0.js` (5.615 B, SHA-256 `90e1a910…3b3a47`).
- Geändert und bytegenau gespiegelt: `spiele/wuerfelspiele/der-turm.html` 1.357 B, 31 Zeilen, SHA-256 `4e4d07e3bee77e530ed4b39ea62fdd4d02f48b05e2a1b0f08fc0996230b72cef` (+7/−0); `spiele/wuerfelspiele/der-turm-2.0.js` 6.098 B, 177 Zeilen, SHA-256 `54a4d61cb303fe4493e915d37a60e0edf321af7f72e0a697a2cf2c90530f8f13` (+11/−0). `cmp` je 0, `git diff --check` ohne Meldung, nichts committet.

## 20.12.2026 · Pickspiel: Spieloberfläche aufgeräumt und Spieleranzeige nach oben

**Auftrag:** Ausschließlich das Pickspiel bearbeiten. Doppelte Überschrift „Pick“ entfernen, Pause-Knopf und doppelten Vollbild-Knopf entfernen (genau ein Vollbild-Knopf), Spieleranzeige oberhalb des Spielfelds mit deutlich hervorgehobenem aktiven Spieler, Gestaltung und alle drei Styles erhalten, keine Änderungen an Spielregeln, Spiellogik oder anderen Spielen. Vorher Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`.

**Umsetzung (nur `spiele/brettspiele/pig/pig.html`):**
- **Überschrift und Vollbild:** Im Connector kommen Titel und Vollbildknopf bereits aus dem Rahmen (`#rechtsTitel`, `#spielVoll`). Ist das Spiel eingebettet (`window.self !== window.top`), entfernt es beim Start deshalb sein eigenes `.pk-titel`, `#btnVollbild` und das leere `.pk-kopf-rechts`. Eigenständig bleiben genau ein Titel `PICK` und ein Vollbildknopf `#btnVollbild`.
- **Pause entfernt:** `#btnPause`, das Overlay `#pauseBlatt` mit `#btnWeiter`/`#btnAufgeben`, der Zustand `pausiert`, die Funktionen `pausieren()`/`fortsetzen()`, die API `pause`/`resume`, die Aktionen `pause`/`weiter`, die zugehörigen Listener sowie Escape/P-Taste sind entfernt. Leertaste und Enter würfeln weiterhin.
- **Spieleranzeige:** `#spielerListe` ist nicht mehr Teil des rechten Panels, sondern als `.pk-spielerleiste` das erste Kind von `#spielbereich` und damit oberhalb von Spielfeld und Panel. Desktop: eine Zeile über beide Spalten, vier Karten mit je 42,9 px Höhe. Smartphone: 2×2-Raster, Karten mit 26-px-Symbol, vollem Namen und Punktestand. Der aktive Spieler hat `.dran`, ein `<span class="pk-amzug">Am Zug</span>` sowie stärkeren Rand, Hintergrund und Schatten; für Mädchen und Buben sind eigene Farben gesetzt.
- **Maße:** Mobil setzt `.pk-spiel` auf `grid-template-rows: auto minmax(0,1fr) minmax(153px,26vh)`, damit die Leiste kompakt bleibt, das Spielfeld den Hauptteil behält und das Panel mit seinem Protokoll nicht unbegrenzt wächst (`overflow:auto`).

**Tests (Playwright/Chromium, Skript `temp/pickspiel-aufraeumen-2026-12-20/check.js`, Ergebnis `result.json`):**
- **Fehler und Bedienelemente:** 0 Seiten- und Konsolenfehler in allen Läufen; eigenständig je genau 1 sichtbarer Titel `PICK` und 1 Vollbildknopf `#btnVollbild`; `#btnPause`, `#pauseBlatt`, `#btnWeiter`, `#btnAufgeben` nicht vorhanden; `Pick.pause`/`Pick.resume` `undefined`; `Pick.aktion("pause")` und `Pick.aktion("weiter")` liefern `unbekannte-aktion`; Zustand ohne `pausiert`.
- **Eingebettet:** Im Connector-Rahmen mit Dummy-Titel „Pick“ und Dummy-`#spielVoll`: im iframe 0 `.pk-titel`, 0 `#btnVollbild`, 0 Meldungen; im Rahmen 1 Titel „Pick“ und 1 Vollbildknopf; Spiel startet sichtbar.
- **Desktop 1000×900 (normal, maedchen, buben):** Leiste 980 × 56,9 px auf y 49–105,9; darunter Spielfeld 517,8 × 776,1 px und Panel 450,2 × 776,1 px ab y 113,9; 4 Spieler ohne Überlauf, scrollWidth = innerWidth = 1000.
- **Smartphone 390×844 (normal, maedchen, buben):** Leiste 374 × 104,5 px auf y 47–151,5; Spielfeld 374 × 449,1 px auf y 159,5–608,6; Panel 374 × 219,4 px auf y 616,6–836; 4 Spieler (2×2) ohne horizontalen Überlauf, scrollWidth = innerWidth = 390; kein Seiten- oder `.pk-spiel`-Scroll (scrollHeight = clientHeight = 789).
- **Smartphone 360×740 (normal):** Leiste 344 × 104,5 px; Spielfeld 344 × 372,1 px; Panel 344 × 192,4 px; scrollWidth = innerWidth = 360; scrollHeight = clientHeight = 685.
- **Aktiver Spieler:** Start „Du“ `.dran` mit „Am Zug“; nach Würfeln/Sichern wechselt die Hervorhebung zu „Bot 1 · Bot normal“ (alle Läufe, alle Styles). Gemessen: normal Rand `rgb(255,215,122)`, Fläche `rgba(255,215,122,.22)`, doppelter Schatten; maedchen Rand `rgb(232,71,143)`, Fläche `rgba(232,71,143,.16)`; buben Rand `rgb(255,143,122)`, Fläche `rgba(200,52,44,.26)`. Screenshots je Stil und Größe unter `temp/pickspiel-aufraeumen-2026-12-20/after-*.png` gesichtet.

**Dateien und Backup:**
- Vorher-Backup: `temp/pickspiel-aufraeumen-2026-12-20/backup/pig.html` (59.430 B, SHA-256 `f29f3563395df332df330277e2cccadc3840bf5b4088d13618d4bf8eb7d13138`).
- Geändert: `spiele/brettspiele/pig/pig.html` in `Documents/Homepage` und bytegenau gespiegelt nach `Documents/GitHub/Homepage`; `cmp` = 0, beide 60.263 B, 1.233 Zeilen, CRLF, SHA-256 `ec94c3469b261da7b44d5bc861aa87382a2875be9fb729797f76c397daa899a9`; `git diff --numstat` 64/77, `git diff --check` ohne Meldung. `pig-regeln.js`, `pig-vektor.json`, Connector und andere Spiele unverändert. Nichts committet.

## 20.12.2026 · Ferkelspiel: Große Zahlen in den Spiellöchern

**Auftrag:** Ausschließlich das Ferkelspiel bearbeiten. Die kleinen Zahlen neben den Spiellöchern bleiben vollständig erhalten; zusätzlich zeigt jedes Spielloch seine Zahl groß und mittig im Inneren, gut lesbar auf Desktop und Smartphone, ohne über den Lochrand zu ragen. Spielbrettdesign, Regeln und Spiellogik bleiben unverändert. Vorher Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`.

**Umsetzung (nur `spiele/brettspiele/ferkelspiel/ferkelspiel.html` und `ferkelspiel.css`):**
- **Zahlen in den Mulden:** `rendereBrett()` schreibt zusätzlich zu `.fs-muldenzahl` ein `<span class="fs-zahl-inner">` mit derselben Zahl in jede Mulde. Die 15 kleinen Zahlen `.fs-muldenzahl` bleiben unverändert bestehen.
- **Zahl im Mittelloch:** In `#loch` steht zusätzlich zum vorhandenen `.fs-lochzahl` ein `<span class="fs-zahl-inner">6</span>`; die kleine 6 unter dem Loch bleibt unverändert.
- **Darstellung:** `.fs-brett` ist jetzt Größenabfrage (`container-type:inline-size`). `.fs-zahl-inner` liegt mittig (`position:absolute;inset:0;display:grid;place-items:center`), Schriftgröße `6.4cqw` mit Rückfall `clamp(16px,2.2vw,32px)`, Stärke 800, Zeilenhöhe 1. Auf blauen, roten und grünen Mulden helle Schrift mit dunklem Schatten, auf gelben und weißen Mulden dunkle Schrift; im dunklen Mittelloch helle Schrift. Die innere Zahl liegt hinter dem Schweinchen (z-index 1 gegenüber `.fs-mulde-pig` z-index 2); die kleinen Zahlen bleiben sichtbar (Muldenzahl z-index 3).
- Keine Änderung an Regeln, Spiellogik, Schweinchen oder Spielbrettaufbau.

**Sicherung:** `arbeit/temp/ferkelspiel-zahlen-2026-12-20/backup/` mit `ferkelspiel.html` (52.646 B), `ferkelspiel.css` (25.658 B), `ferkel-regeln.js` (14.806 B) und `ferkel-regeln.test.js` (11.368 B).

**Geprüft (20.12.2026, Playwright/Chromium am lokalen Server, 0 Seiten- und Konsolenfehler):**
- **Auflösungen und Stile:** 1000×900 und 390×844 in Klassisch, Mädchen und Buben sowie 360×740 in Klassisch; jeweils Runde gestartet und Brett vermessen.
- **Vorhandene kleine Zahlen:** 15 `.fs-muldenzahl` und 1 `.fs-lochzahl` vorhanden und sichtbar; Schriftgröße unverändert 11,5 px am Desktop bzw. 8 px (Mulden) und 9 px (Loch) bei 390×844; auch in einer belegten Mulde bleibt die kleine Zahl sichtbar.
- **Neue innere Zahlen:** 15 in den Mulden plus 1 im Mittelloch = 16 `.fs-zahl-inner`; jede trägt dieselbe Zahl wie ihre Mulde, das Mittelloch die 6. Schriftgröße 29,74 px bei 1000×900, 21,25 px bei 390×844, 19,33 px bei 360×740 (Stärke 800).
- **Lage:** Alle 16 Zahlen liegen vollständig innerhalb des Lochs und sogar innerhalb des inneren Farbkreises; maximale Abweichung von der Lochmitte 0,38 px (Desktop) bzw. 0,63–0,67 px (Handy). Kein Querscrollen (`scrollWidth` = `innerWidth`: 1000, 390, 360). Screenshots in `arbeit/temp/ferkelspiel-zahlen-2026-12-20/after-*.png` gesichtet.

**Dateien:** `ferkelspiel.html` 1.163 Zeilen, 52.745 B, sha256 `af9e9603…`; `ferkelspiel.css` 421 Zeilen, 26.209 B, sha256 `78d037a6…`; beide Ablagen bytegleich (`cmp` identisch). Lügen Mäxchen und andere Spiele nicht angefasst. Nicht committet.

## 20.12.2026 · Lügen Mäxchen: Pause entfernt, ein Vollbildknopf, Runden- und Ansageanzeige in zwei Reihen

**Auftrag:** Ausschließlich Lügen Mäxchen bearbeiten. Pauseknopf vollständig entfernen, doppelten Vollbildknopf entfernen (nur einer bleibt), Runden- und Ansageanzeige in zwei getrennte Reihen aufteilen und besser lesbar machen; Ansage hervorheben, Abstand und Ausrichtung sauber, schmale Smartphones beachten, keine unnötigen Texte oder Bedienelemente. Keine Änderungen an Regeln, Würfelmechanik oder anderen Spielen. Vorher Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`.

**Umsetzung (nur `spiele/brettspiele/maexchen/`):**
- **Pause vollständig entfernt:** `#btnPause` und der Pausenschleier `#pauseSchleier` mit `#pauseWeiter` sind aus `maexchen.html` entfernt. Zugehörige Logik in `maexchen.js` entfernt: Zustand `pausiert`, `pause()`/`resume()`, API-Einträge, Aktionen `pause`/`fortsetzen`, DOM-Bezüge, Klick- und Escape-Listener sowie Ereignisse `pausiert`/`weiter`. `Maexchen.pause`/`Maexchen.resume` gibt es nicht mehr; `aktion("pause")` und `aktion("fortsetzen")` liefern `unbekannte-aktion`.
- **Vollbild:** Eigener Knopf `#btnVollbild` bleibt nur eigenständig erhalten. Ist das Spiel eingebettet (Connector-Rahmen), wird der eigene Knopf im Spiel entfernt; dort bleibt allein der Vollbildknopf des Connectors. Damit ist überall genau ein Vollbildknopf sichtbar.
- **Anzeige in zwei Reihen:** Neuer Block `.statusBlock` mit zwei `.statusReihe`-Zeilen. Obere Reihe: `Runde n` links und Zuganzeige (`Du bist dran` bzw. `<Name> ist dran`) rechts. Untere Reihe: hervorgehobenes Feld `#ansageBanner` mit `Ansage von <Name>` links und großer Würfelkombination (`6-5`) rechts. Ohne Ansage steht dort gedämpft `Ansage` und `noch keine`. Bei eigenem Namen `Du` steht `Ansage von dir`. Die Kombination ist `clamp(23px,3.2vw,31px)`, Schriftstärke 800, Farbe `--titel`; aktives Feld mit `--ansage-bg`, `--ansage-rand` und 4 px linker Akzentkante `--akzent`. Keine zusätzlichen Texte oder Knöpfe.
- **Abstand und Handy:** 10 px Abstand zwischen den Reihen auf dem Desktop, 8 px auf schmalen Geräten (`max-width:620px`), dort auch etwas engeres Innenpolster. Beide Reihen nutzen dasselbe Raster (links Text, rechts Wert), sodass die rechten Kanten sauber ausgerichtet sind.
- **Stylesheet-Verweis:** in `maexchen.html` von `maexchen.css?v=2.0.3` auf `maexchen.css?v=2.0.4` gehoben.
- `maexchen-regeln.js` unverändert; keine Regel-, Würfel- oder Mechanikänderungen.

**Sicherung:** `arbeit/temp/maexchen-bedienung-2026-12-20/backup/` mit `maexchen.html` (9.565 B), `maexchen.js` (50.163 B), `maexchen.css` (24.763 B) und `maexchen-regeln.js` (1.981 B), Stand vor der Änderung.

**Geprüft (20.12.2026, Playwright/Chromium am lokalen Server, 0 Seiten- und Konsolenfehler in allen Läufen):**
- **Auflösungen und Stile:** 1000×900 und 390×844 in Normal, Mädchen und Buben sowie 360×740 in Normal gestartet, gewürfelt, `6-5` angesagt und den Bot-Zug abgewartet.
- **Pause:** `#btnPause`, `#pauseSchleier`, `#pauseWeiter` nirgends vorhanden (0 Treffer); `Maexchen.pause` und `Maexchen.resume` sind `undefined`; `zustand()` enthält kein `pausiert`; `aktion("pause")` und `aktion("fortsetzen")` → `{"ok":false,"fehler":"unbekannte-aktion"}`.
- **Vollbild:** eigenständig sichtbar genau 1 Knopf (`#btnVollbild`); im Testrahmen mit Connector-Knopf im Rahmen 0 eigene Knöpfe und 1 Knopf im Rahmen, zusammen also 1. Kein doppelter Vollbildknopf.
- **Anzeige:** obere Reihe z. B. `Runde 1` / `Du bist dran` (Klasse `dran ich`), untere Reihe `Ansage von Peter` / `6-5`. Schriftgrößen Desktop: Runde 13 px, Zug 17 px, Ansagezeile 15 px, Kombination 31 px (800); bei 390×844: 12 / 15 / 13 / 23 px (800). Zeilenabstand 10 px (Desktop) bzw. 8 px (Handy). Kein Querscrollen (`scrollWidth` = `innerWidth`: 1000, 390, 360).
- **Leerzustand und eigener Name:** vor der ersten Ansage `Ansage` / `noch keine` gedämpft; mit Namen `Peter` nach eigener Ansage `Ansage von Peter` / `6-5`; mit Standardname `Du` `Ansage von dir` / `6-5`. Nach dem Bot-Zug lief die Partie ohne Fehler weiter.
- **Optik:** Screenshots in `arbeit/temp/maexchen-bedienung-2026-12-20/` (`shot-1000x900-normal.png`, `shot-390x844-normal.png`, `shot-390x844-maedchen.png`, `shot-390x844-buben.png`, `shot-390x844-du-dran.png`) gesichtet; Reihen sauber ausgerichtet, Ansagefeld mit Akzentkante, Kombination sofort lesbar.

**Dateien:** `maexchen.html` 208 Zeilen, 9.341 B, sha256 `729ccf4f…`; `maexchen.js` 1.221 Zeilen, 48.190 B, sha256 `e5dc71b6…`; `maexchen.css` 341 Zeilen, 25.402 B, sha256 `bdde9f41…`. Beide Ablagen (`Documents/Homepage` und `Documents/GitHub/Homepage`) bytegleich (`cmp` identisch). Nicht committet.

## 20.12.2026 · Kniffel: Startseite und Modusauswahl in allen drei Grafikstilen

**Auftrag:** Ausschließlich Kniffel bearbeiten. Die beiden Buttons „Gegen Bots“ und „Am Gerät“ auf dem Startbildschirm sowie alle Folgeansichten in Klassisch, Mädchen und Buben prüfen und korrigieren. Die Ursache des scheinbaren Style-Verlusts finden. Regeln, Würfelmechanik und andere Spiele bleiben unverändert. Vorher Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`.

**Ursachen:**
- `html[data-stil]` ging nicht verloren: `tg-stil` und `data-stil` blieben beim Laden, Klicken, Spielstart, Ergebnis und Neustart erhalten (jeweils gemessen).
- Die Modusbuttons hatten feste Grün-Werte: `.modusWahl button` setzte immer `background:#184536`; der gewählte Button nutzte `color:#184536` und einen festen Cyan-Schein; eigene Regeln für Mädchen und Buben fehlten. Darum blieb der nicht gewählte Button grün.
- Die spätere allgemeine Regel `button:hover:not(:disabled){background:#184536}` (gleiche Spezifität, später im Stylesheet) überschrieb den gewählten Button beim Überfahren mit Grün; Schrift und Fläche wurden dunkelgrün. Das wirkte beim Klick wie ein verschwundener Mädchen-Stil.
- Weitere feste Grün-Werte saßen in Inline-Styles des Skripts: die Spielerfarben `const colors` (Gold/Salbeigrün), die aktive Spielerkarte (`style.borderColor`), `#turnPill`, `#dranName` und die Ergebniszeilen (Trennlinie `#184536`, Text `p.color`).

**Umgesetzt (`spiele/brettspiele/kniffel/kniffel.html`):**
- **Farbvariablen je Stil:** `--linie` und `--spieler-0` bis `--spieler-5` in `:root` (Klassisch unverändert), für Mädchen dunkle Pink- und Roségoldtöne (`#8f2450`, `#7a2fbf`, `#b0286a`, `#7d4232`, `#5b2340`, `#c9317a`), für Buben dunkle Akzente (`#c8ff3d`, `#ff8a90`, `#6dff4a`, `#ffb347`, `#7fd7ff`, `#ff6bd6`).
- **Modusauswahl:** eigene Regeln für Mädchen (nicht gewählt: Fläche `#fff6fa`, Rand `#ef7aa8`, Text `#8f2450`; gewählt: Verlauf `#ff9ec4 → #eb7bc0`, Text `#3a0f24`) und Buben (nicht gewählt: `#16181c`, Rand `#e0242f`, Text `#ff8a90`; gewählt: `#e0242f`, weiße Schrift). Eigene Hover-Regeln für Auswahl und gewählten Button in allen drei Stilen; Klassisch bleibt Grün und Gold.
- **Weitere Buttons:** Hover-Regeln für `.bigbtn`, `.bigbtn.primary`, `.scorebtn` und `.tab` in Mädchen und Buben, damit die allgemeine grüne Hover-Regel sie nicht überschreibt; `.hint` und `.status.meldung` je Stil angepasst.
- **Skript:** Spielerfarben kommen aus `var(--spieler-0..5)`, die Ergebnis-Trennlinie aus `var(--linie)`. Damit folgen aktive Spielerkarte, Zug-Pille, „JETZT DRAN“-Name, Online-Lobby und Ergebniszeilen auch beim Live-Wechsel über `TGStil.setze`, ohne Neustart.

**Sicherung:** `arbeit/temp/kniffel-start-2026-12-20/kniffel.html` und `kniffel-github.html` (je 70.999 B, sha256 `30f3bc59…`, Stand vor der Änderung).

**Geprüft (20.12.2026, Playwright/Chromium am lokalen Server, 0 Seitenfehler in allen Läufen):**
- **Klassisch:** Start: „Gegen Bots“ Gold `rgb(232,205,142)` mit dunkelgrüner Schrift `rgb(24,69,54)`, „Am Gerät“ grün `rgb(24,69,54)` mit Gold `rgb(232,205,142)`; Hover und beide Klicks ändern die Farben nicht, `data-stil="klassisch"` bleibt. Spiel, Würfel, Ergebnis und Neustart bleiben Grün/Gold (aktiver Spieler Goldrand `rgb(232,205,142)`, Trennlinie `rgb(24,69,54)`).
- **Mädchen:** Start: „Am Gerät“ nicht gewählt Fläche `rgb(255,246,250)`, Text `rgb(143,36,80)`, Rand `rgb(239,122,168)`; „Gegen Bots“ gewählt Verlauf `rgb(255,158,196)→rgb(235,123,192)` mit Text `rgb(58,15,36)`. Nach Klick auf „Am Gerät“ wechselt die Auswahl, Hover auf dem gewählten Button bleibt `rgb(58,15,36)` auf dem Verlauf, `data-stil="maedchen"` bleibt. Spiel: aktive Spielerkarte Rand `rgb(143,36,80)`, „JETZT DRAN“-Name `rgb(143,36,80)`, Würfeln rosa Verlauf, gehaltener Würfel Rand `rgb(176,107,255)`, „RUNDE BEENDEN“ im Hover `rgb(255,227,239)` mit Text `rgb(122,47,191)`, offene Punktefelder `rgb(122,47,191)`. Ergebnis: Zeilen `rgb(143,36,80)` und `rgb(122,47,191)`, Trennlinie `rgb(255,208,228)`, „NEUES SPIEL“ rosa Verlauf; nach „NEUES SPIEL“ stehen die Modusbuttons weiter im Mädchen-Stil.
- **Buben:** Start: „Am Gerät“ nicht gewählt `rgb(22,24,28)` mit Text `rgb(255,138,144)` und Rand `rgb(224,36,47)`; „Gegen Bots“ gewählt `rgb(224,36,47)` mit weißer Schrift. Klick und Hover lassen die Auswahl rot mit weißer Schrift, der ungewählte Button bleibt dunkel, `data-stil="buben"` bleibt. Spiel: aktive Spielerkarte Rand `rgb(200,255,61)`, „JETZT DRAN“-Name `rgb(200,255,61)`, Würfeln `rgb(224,36,47)`, gehaltener Würfel Rand `rgb(200,255,61)`, „RUNDE BEENDEN“ im Hover `rgb(37,42,49)` mit weißer Schrift. Ergebnis: Zeilen `rgb(200,255,61)` und `rgb(255,138,144)`, Trennlinie `rgb(35,38,44)`, „NEUES SPIEL“ `rgb(224,36,47)`; nach „NEUES SPIEL“ stehen die Modusbuttons weiter im Buben-Stil.
- **Handy 390×844:** In allen drei Stilen sind beide Buttons korrekt (Mädchen `rgb(255,246,250)`/Verlauf, Buben `rgb(22,24,28)`/`rgb(224,36,47)`), kein Querscrollen (`scrollWidth` 390), die Tabs in Mädchen und Buben passend gefärbt, Punkteansicht ohne Fehler.
- **Live-Wechsel:** `TGStil.setze` während einer laufenden Partie stellt die Farben sofort um (Klassisch → Mädchen: „JETZT DRAN“-Name und Spielerkarte `rgb(143,36,80)`, Spiel bleibt sichtbar); `node --check` für das Inline-Skript grün.

**Datei:** nur `spiele/brettspiele/kniffel/kniffel.html` (43 Einfügungen, 4 Löschungen; 74.772 B, 1.916 Zeilen, vorher 70.999 B, 1.877 Zeilen; sha256 `54ecf671…`); beide Ablagen bytegleich. Nicht committet.

## 20.12.2026 · Chicago: Startseite von allgemeinen Erklärungen befreit

**Auftrag:** Auf dem Startbildschirm von Chicago die allgemeine Erklärung im oberen Bereich und die allgemeine Erklärung ganz unten entfernen. Die Erklärungen und Regelbeschreibungen der Spielmodi bleiben erhalten. Keine Änderung an Regeln, Modi, Einsätzen, Layout oder Spiellogik. Vorher Backup, zuerst in `Documents/Homepage`, danach bytegenau nach `Documents/GitHub/Homepage`.

**Umgesetzt (nur `spiele/brettspiele/chicago/chicago.html`):**
- **Oberer Bereich (`.start-hero`):** Entfernt wurden die beiden Absätze `#startZiel` („Ziel: Wer am Ende noch Bierfilze hat, verliert. …“) und `#startSatz` („3 Würfel, bis zu 3 Würfe: 1 = 100, 6 = 60, … Chic = 300.“). Titel „CHICAGO“ und die drei Würfel bleiben.
- **Ganz unten (`.start-fuss`):** Entfernt wurde der Block `p.so-gehts` mit der Beschriftung „So geht's“, dem Text `#soStartText` („Würfeln, Würfel antippen, …“) und dem Knopf „Spielregeln“. Der Knopf `#btnLos` („SPIELEN“) bleibt.
- **Skript:** In `zeichneStart()` sind die beiden Zeilen entfernt, die `#startZiel` und `#soStartText` füllten. Die Daten `START_ZIEL` und `ART_DATEN` sind unverändert.
- **Erhalten:** Die drei Moduskarten (`Jackpot`, `Kneipenrunde`, `Drei-Deckel-Chicago`) mit Einsatz und Ziel, der Modus-Erklärungstext `#artInfo`, die Regelliste `details.regeln` mit allen drei Modi und den Würfelregeln sowie im laufenden Spiel die Zeile „So geht's“ (`#soSpielText` und Knopf „Spielregeln“). Regeln, Modi, Einsätze und Spiellogik wurden nicht angefasst.

**Geprüft:** Inline-Skript mit `node --check` grün. Im HTML kommen `#startZiel`, `#startSatz` und `#soStartText` nicht mehr vor; die drei Moduskarten, `#artInfo`, `#soSpielText` und `details.regeln` sind vorhanden. Datei 116.359 B, 2.528 Zeilen (vorher 117.142 B, 2.537 Zeilen), sha256 `cab37c7dc4c0…`; beide Ablagen bytegleich. Keine Browser- oder Spielfunktionsprüfung ausgeführt, nichts committet.

**Sicherung:** `arbeit/temp/chicago-startseite-2026-12-20/chicago.html` und `chicago-github.html` (beide 117.142 B, Stand vor der Änderung).

## 19.12.2026 · Chicago: Modustests für den Online-Connector nachreichen

**Auftrag:** Die im lokalen Connector bereits versionierte Testdatei für die Chicago-Modi (Jackpot, Kneipenrunde, Drei-Deckel) auch im Online-Connector versionieren. Spielregeln und Spielcode bleiben unverändert.

**Umgesetzt:**
- **Testdatei (`spiele/connector-online/chicago_modi_test.go`):** Neu versioniert und bytegleich zu `spiele/connector/chicago_modi_test.go`. Sie prüft die Chicago-Arten (Normalisierung, Standard unverändert), die Kneipenrunde (Aufbau und Abgabe, Gleichstand, Ende und Sieger), die Jackpot-Anteile, die HTTP-Artenwahl sowie `TestBotChicagoAlleModi`. Keine Änderung an Regeln oder Spielcode.

**Geänderte Dateien:** neu `spiele/connector-online/chicago_modi_test.go` (436 Zeilen); Doku.

**Geprüft:** Für diesen Commit keine neue Prüfung ausgeführt. Die Datei ist bytegleich zur bereits versionierten Fassung in `spiele/connector/chicago_modi_test.go`. Commit `e67170c`, auf `main` gepusht.

## 19.12.2026 · Memory: Grafikstil mit Bildvorschau und TGStil-Abgleich

**Auftrag:** Die Stilwahl auf der Memory-Startseite mit einer Bildvorschau der vorhandenen Motive versehen und mit der zentralen Stilwahl (`tg-stil`/`TGStil`) abgleichen. Regeln und Spielstand bleiben unverändert.

**Umgesetzt:**
- **Grafikstil-Block (`spiele/brettspiele/memory/memory.html`):** `#stilBlock` heißt jetzt „Grafikstil“ und zeigt drei Knöpfe in einem Raster, je mit Vorschaubild (`.stil-bild`), Name und Hinweis: Klassisch („Symbole & Gold“), Mädchen („Süße Motive“, Vorschau aus `memory-maedchen.png`) und Buben („Monster & Neon“, Vorschau aus `memory-buben.png`). Beide Bilder waren schon vorhanden und versioniert.
- **TGStil-Abgleich:** Neue Abbildungen `stilZentral`/`stilLokal` (`normal ↔ klassisch`). `initStil` übernimmt die zentrale Wahl `tg-stil`, ein Klick auf einen Stilknopf setzt `TGStil.setze`, und `TGStil.beiWechsel` übernimmt Wechsel von außen samt Startbildschirm. `S.stilVorgabe` entfällt; die Stilwahl bleibt sichtbar (`einstellungen().stilWahl` ist `true`), die gewählte Stilart wird lokal gemerkt.
- **Darstellung:** Drei Spalten auf PC und Handy, Vorschau 50 px (mobil 42 px), aktive Knöpfe mit Goldrahmen. Keine Regel-, Karten- oder Bedienänderung sonst.

**Geänderte Dateien:** `spiele/brettspiele/memory/memory.html` (54+/22−); Doku.

**Geprüft:** Für diesen Commit keine neue Prüfung ausgeführt. Commit `85eb28c`, auf `main` gepusht.

## 19.12.2026 · Connector: Ton und Zurück in der Steuerleiste steuern

**Auftrag:** Den Ton und den Rückweg oben in der Steuerleiste des Connectors steuern, lokal und online. Doppelte Schalter im Spielrahmen sollen verschwinden. Bubbleshooter soll Tonwechsel sofort übernehmen.

**Umgesetzt:**
- **Steuerleiste (`spiele/connector/connector.html`, bytegleich in `spiele/connector-online/connector.html`):** Neuer Knopf `#spielTon` mit Lautsprecher-Symbol (Ton an/aus) in der Kopfzeile der Spielspalte bei offener Partie. Der Zustand liegt unter `tg-ton-aus` und gilt für alle Spiele; der Rahmen bekommt ihn sofort mitgeteilt (`TGSound.stumm`, Ereignis `tg-ton`, bekannte Spiel-Tonknöpfe `#btnTon`, `#ton`, `#tonKnopf`, `#soundKnopf`). Der Rückweg heißt überall „Zurück zum Connector“ (`#zurueckUebersicht`, am Handy nur das ‹). `spielRahmenAufraeumen()` blendet doppelte Ton- und Zurück-Schalter im geladenen Spiel aus, auch Links auf `spiele.html`.
- **Ton (`spiele/sound.js`):** Der eigene Schalter erscheint nur außerhalb des Rahmens (`imRahmen()`), als rundes Lautsprecher-Symbol mit `aria-pressed` für Ton an. `storage` meldet Änderungen aus dem Connector weiter.
- **Zurück (`spiele/zurueck.js`):** Im Connector-Rahmen setzt die Datei nur die Klasse `tg-im-rahmen` und blendet eigene Rückweg-Knöpfe aus; `knopfEinsetzen` kehrt im Rahmen zurück.
- **Bubbleshooter (`spiele/bubbleshooter/bubbleshooter.html`):** Übernimmt Tonwechsel aus `tg-ton` und `storage` sofort im laufenden Spiel.

**Geänderte Dateien:** `spiele/connector/connector.html`, `spiele/connector-online/connector.html`, `spiele/sound.js`, `spiele/zurueck.js`, `spiele/bubbleshooter/bubbleshooter.html` (318+/48−); Doku.

**Geprüft:** Für diesen Commit keine neue Prüfung ausgeführt. Commit `9d1de11`, auf `main` gepusht.

## 19.12.2026 · Rotlicht: Spielwelt mit Szenen, Dialogen und Straßenstart

**Auftrag:** Rotlicht um eine begehbare Spielwelt erweitern (Szenen, Hotspots, Figuren, Dialoge, Inventar) und den Start neu setzen: Neue Spielstände beginnen auf der Straße mit 5 €, ohne Gebäude und mit 0 Zimmern. Alte Spielstände sollen erhalten bleiben.

**Umgesetzt:**
- **Kern (`spiele/rotlicht/rotlicht-kern.js`):** `VERSION = 5`. Ein neuer Stand startet mit 5 €, `gebaeude: ""`, `zimmer: 0`, Stufe 1, leerem Lager und leerem Startinventar. Neue Startstufe `STRASSE` („Noch kein eigenes Gebäude“) statt „Kleines Haus“; die erste Unterkunft „Kleine private Unterkunft“ kostet 150 €. Neuer Weltstand `welt` (Szene, besuchte Orte, Inventar, Flags, Vermittlungszeiten) mit `neuerWeltStand()` und `weltStandSauber()`. Migration: Stände ab Version 5 dürfen 0 Zimmer haben, ältere behalten Gebäude und mindestens 2 Zimmer. Kondome bleiben im bisherigen Feld `kondome`.
- **Oberfläche (`spiele/rotlicht/rotlicht.html`, `rotlicht-oberflaeche.js`, neu `rotlicht-welt.css`):** Neuer Reiter `Welt` als erster Reiter und Standardbereich (`#weltBlock`). Der Startbildschirm heißt „Auf die Straße starten“ und zeigt „Straße · kein Gebäude · 0 Zimmer“ sowie 5,00 €; das Logo ist kleiner (19 px). `weltBruecke()` verbindet Welt und Kern (Bezahlen, Einnahmen, Status, Kopf neu zeichnen, Speichern). Der Nachschub für Kondome läuft über die Verkaufstheke im Sexshop der Welt (Viererpack weiterhin 5 €).
- **Spielwelt (`spiele/rotlicht/rotlicht-welt.js`):** Neun Szenen: Rotlichtviertel, Bahnhofsviertel, Sexshop, Café, Hotel, Bahnhof, Bahnhofstoilette, Spielhalle und Lagerhalle. Sieben Szenen nutzen eigene Bilder, die übrigen CSS-Platzhalter. Dazu kommen Hotspots (Türen, Personen, Gegenstände), elf Figuren (Roxy, Gerd, Bernd, Luna, Schmitt, Ruby, Hempel, Petrov, Penny, Manni, Opi) mit Dialogen, ein Inventar (Kondome, Batterien, Taschenlampe, Taschenlampe an, Kaffee to go, Energy-Dose, Glücksmünze, Schlüssel „Zimmer 13“), eine Kombination (Taschenlampe + Batterien → Taschenlampe an), Vermittlungsangebote in drei Gruppen (Models & Begleitung, Geschäftskunden, Private Partys & exklusive Veranstaltungen), Szenenwechsel per Pfeil und Tastatur sowie die Schnittstelle `RLWelt` (`montieren`, `render`, `gehe`, `debugUmschalten`, `szenen`, `figuren`, `gegenstaende`, `vermitteln`, `stand`).
- **Bilder:** Neu unter `spiele/rotlicht/bilder/`: `strasse-bahnhofsviertel.png`, `innen-bahnhof.png`, `innen-cafe.png`, `innen-hotel.png`, `innen-lagerhalle.png`, `innen-sexshop.png`, `innen-spielhalle.png` (zusammen 6.498.850 B).

**Geänderte/neue Dateien:** `spiele/rotlicht/rotlicht.html`, `spiele/rotlicht/rotlicht-kern.js`, `spiele/rotlicht/rotlicht-oberflaeche.js`; neu `spiele/rotlicht/rotlicht-welt.css` (287 Zeilen), `spiele/rotlicht/rotlicht-welt.js` (1.696 Zeilen), sieben PNG-Bilder unter `spiele/rotlicht/bilder/`; Doku.

**Geprüft:** Für diesen Commit keine neue Prüfung ausgeführt (kein Test, kein Build, keine Live-Prüfung). Commit `373ae26`, auf `main` gepusht.

## 19.12.2026 · Galgenmännchen: Auflösung nach der Runde

**Auftrag:** Die Ergebnisanzeige des Galgenmännchens verbessern: verlorene Runde mit „Leider nicht erraten!“ und „Das gesuchte Wort war:“ samt hervorgehobenem Lösungswort, gewonnene Runde mit Gewinnmeldung und hervorgehobenem Wort, jeweils Knopf „Nächste Runde“, sichtbar vor dem Start der nächsten Runde, ohne automatischen Sprung, lokal und mehrspielerisch, am Handy und PC. Mechanik und Wortauswahl bleiben unverändert.

**Umgesetzt:**
- **Auflösungskarte (`spiele/brettspiele/galgen/galgen.html`):** Unter dem Wortfeld erscheint nach Rundenende eine eigene Karte `#aufloesung` mit Überschrift (`Wort erraten!` bzw. `Leider nicht erraten!`), Unterzeile (`Das erratene Wort war:` bzw. `Das gesuchte Wort war:`), dem Lösungswort in großen Buchstabenkacheln (`.aufl-buch`, nacheinander eingeblendet über `auflPop`, bei `prefers-reduced-motion` ohne Animation), optionaler Zusatzzeile und dem Knopf `#btnNochmal` „Nächste Runde“. Die Karte bleibt stehen, bis jemand „Nächste Runde“ drückt; nichts springt automatisch weiter. Im Sieg nennt die Zusatzzeile bei mehreren Spielern den Sieger („… hat das letzte Feld gefüllt und gewinnt.“), lokal die Punktzahl. Der bisherige Knopf im Seitenbereich ist entfallen; `Neue Runde eröffnen` bleibt dort erhalten.
- **Online-Lösung erst nach Rundenende (`spiele/connector/galgen.go`, bytegleich in `spiele/connector-online/galgen.go`):** Neues Feld `Loesung` (`json:"loesung,omitempty"`), das in `galgenWaehlen` geleert und erst in `galgenBeenden` auf das Wort in Großbuchstaben gesetzt wird. Während der Runde bleibt das Wort wie bisher verborgen; die Oberfläche nutzt im lokalen Spiel `lokal.wort`, im Online-/Raumspiel `loesung` (Rückfall bei Sieg: die vollständige Anzeige).
- **Darstellung:** Karte nutzt die Farbvariablen der drei Ansichten (Klassisch, Mädchen, Buben), im Verlust roter Rahmen und rote Überschrift; Mädchen-Knopf mit heller Schrift auf `#6b0d3b`, Buben-Überschrift silbern und Wortkacheln hellrot. Keine Regel-, Wortlisten- oder Bedienänderung sonst.

**Geänderte Dateien:** `spiele/brettspiele/galgen/galgen.html`; `spiele/connector/galgen.go`, `spiele/connector-online/galgen.go`; neu gebaut `spiele/connector/trashygecko-connector.exe`, `spiele/connector-online/trashygecko-connector-online.exe`, `spiele/connector-online/trashygecko-connector.exe`; Doku.

**Geprüft (19.12.2026, Playwright/Chromium, 0 JS-Seitenfehler):**
- **Go:** `gofmt`, `go vet ./...` und `go test -count=1 -run 'TestGalgen|TestBotGalgen|TestAbrechnungGalgen' .` grün in `connector` (0,129 s) und `connector-online` (0,149 s). Inline-Skript der Seite per `new Function` syntaxgeprüft.
- **Lokal Sieg (Desktop 1000×820):** Wort `KAESE` erraten → Karte sichtbar, Überschrift `Wort erraten!`, Unterzeile `Das erratene Wort war:`, Kacheln `KAESE`, Knopf `Nächste Runde`, Animation `auflPop`; nach 2,3 s weiterhin Runde 1 mit sichtbarer Karte (kein Auto-Sprung); Klick auf `Nächste Runde` startet Runde 2 und blendet die Karte aus.
- **Lokal Verlust (Handy 390×844):** Wort `MUSEUM` bei 8 Fehlern verloren → Karte sichtbar, `Leider nicht erraten!`, `Das gesuchte Wort war:`, Kacheln `MUSEUM`, Knopf `Nächste Runde`; kein Querscrollen (`scrollWidth` 390), Karte 348 px breit bei x = 21, Wort unten 528–605 px und Knopf unten 580–657 px (im 844-px-Fenster sichtbar); nach 2,3 s weiterhin Runde 2; Klick startet Runde 3.
- **Online Mehrspieler (zwei Sitzungen Anna/Ben, Raum der lokalen Connector-Fassung auf Port 8794, Ben im Handy-Format 390×844):** `loesung` fehlt im Spielstand während der Runde und nach dem ersten Zug. Verlust (`SPIEGEL`, 8 Fehler über die Oberfläche abwechselnd geklickt): Ende mit `loesung: "SPIEGEL"`, beide Seiten zeigen `Leider nicht erraten!`, `Das gesuchte Wort war:`, Kacheln `SPIEGEL`, `Nächste Runde`; 2,5 s gewartet, weiterhin Runde 1 mit sichtbarer Karte; Anna klickt `Nächste Runde` → Runde 2, Karte bei beiden weg. Sieg (Runde 2, `SONNE`, über die Oberfläche Buchstabe für Buchstabe geraten): beide Seiten zeigen `Wort erraten!`, `Das erratene Wort war:`, Kacheln `SONNE`, Zusatz `Anna hat das letzte Feld gefüllt und gewinnt.`, `Nächste Runde`; nach 2,5 s weiterhin Runde 2; Ben klickt `Nächste Runde` → Runde 3, Karte bei beiden weg.
- **Ansichten (390×844):** Klassisch, Mädchen und Buben geprüft; Karte je 348 × 169 px, kein Querscrollen; Mädchen-Knopf nach Korrektur `#fff6fa` auf `rgb(107,13,59)`. Screenshots gesichtet (lokal Sieg, lokal Verlust mobil, online Sieg, online Verlust, Mädchen/Buben).

**Sicherung:** Die drei geänderten Dateien vorher gesichert unter `arbeit/sicherung/galgen-aufloesung-2026-12-19/` (Homepage und GitHub-Spiegel), danach bytegleich in den GitHub-Spiegel übernommen. Commit `67492a1`, auf `main` gepusht.

## 19.12.2026 · Poker: Klassisches Poker, Strip-Poker, Bots, Ziele und Connector

**Auftrag:** Poker um eine zweite Variante (Strip-Poker) erweitern, beide Varianten mit derselben Poker-Mechanik lokal und über den Connector spielbar machen, intelligente Computergegner mit mindestens drei Stärken und Persönlichkeiten einbauen, die Bot-Auswahl auch im Connector erreichbar halten, Spielziele und virtuelle Garderobe ergänzen und alles auf PC und Handy prüfen. Bestehende Regeln und andere Spiele bleiben unverändert; vorher Sicherung, danach GitHub-Spiegel.

**Umgesetzt:**
- **Zwei Varianten in einer Engine:** `poker.html` bietet auf dem Startbildschirm `Klassisches Poker` und `Strip-Poker` (eigene Karten, getrennte Optionsblöcke, `html[data-variante="strip"]` für das eigene Erscheinungsbild). Die Variante `klassisch|strip` läuft durch dieselbe Hand- und Setzlogik in `poker.js` und im Go-Server; `poker-regeln.js` und `poker-vektor.json` blieben unverändert. Klassisch um Chips, Strip-Poker mit virtueller Garderobe.
- **Singleplayer und Bots:** Modi `Gegen Computer` und `Am Gerät` (Hotseat), 2–6 Spieler, globale Stärke und pro Gegner eigene Stärke (`Anfänger`, `Fortgeschritten`, `Profi`; intern `leicht`, `mittel`, `schwer`) sowie Persönlichkeit (`Taktiker`, `Draufgänger`, `Vorsichtig`, `Bluffer`, `Gemütlich`; intern `taktiker`, `draufgaenger`, `vorsichtig`, `bluffer`, `passiv`). Die Bots bewerten ihre Handstärke und Situation strategisch (Setzen, Halten, Erhöhen, Bluffen, Aussteigen je nach Profil) statt zufällig zu spielen; Gegneranzahl, Stärke und Persönlichkeiten sind auch über `Poker.start({gegner:[...]})` setzbar.
- **Strip-Poker-Regeln:** Standardreihenfolge `Jacke`, `Oberteil`, `Strümpfe`, `Hose/Rock`, `Schuhe`, `Accessoire`; vor Spielbeginn sind Reihenfolge (umsortierbar) und maximale Kleidungsstücke (3–6, Engine 1–6) einstellbar. Jeder startet mit den ersten N Stücken. Bei eindeutigem Rundensieger bekommt nur der Sieger einen Rundenpunkt und behält seine Kleidung; alle anderen aktiven, nicht ausgestiegenen Spieler verlieren das vorderste Stück. Bei Gleichstand legt niemand Kleidung ab und niemand erhält einen Rundenpunkt. `Aussteigen` beendet die Partie jederzeit; verbleibende Spieler werden als Sieger geführt. Alles ist rein virtuell (Symbole, Kleidungsanzeigen, keine Nacktdarstellung).
- **Spielziele:** Klassisch `Chips` (Tisch leerräumen), `Siege` (bis N Rundensiege, 1–20) oder `Runden` (N feste Runden, 1–50); Strip `Kleidung` (bis einem Spieler alle Stücke fehlen; Sieger ist, wer die meisten Stücke behält, danach Chips), `Siege` oder `Runden`. `Neue Partie` setzt Chips, Kleidung, Runden, Siege und Ausstieg zurück; bei Gleichstand an der Spitze nach fester Rundenzahl steht `Gleichstand` als Ergebnis.
- **Gestaltung:** Eigener Strip-Modus mit Garderobenanzeige pro Spieler (an/ab, Icon, Name), Fortschritt in Prozent, kleinen Figuren, Ablege-Animation (`.verlust`), klarer Rundenauswertung (`Rundensieger`, abgelegte Stücke, Rundensiege) und Ergebnisanzeige. Start- und Spielansicht wurden für 390 px Mobilbreite angepasst; Long-Press-/Sound-Overlay und bestehende Bedienung bleiben erhalten.
- **Connector und Online:** `connector.html` ergänzt `aussteigen` in der Poker-Brücke und zeigt im Poker-Kartenknopf lokal `Gegen Bots` (öffnet den Startbildschirm mit Varianten-, Bot- und Strip-Auswahl im Rahmen); `Online spielen` öffnet die vorbereitete Einladung mit den neuen Registernfeldern. `multiplayer-register.js` führt für Poker jetzt `variante` (`klassisch|strip`), `ziel` (`standard|siege|runden`), `zielwert` (1–20, Standard 3), `kleidung` (3–6, Standard 6) und `reihenfolge` (`standard|hausordnung|laessig|umgekehrt`); `spieldaten.js` und `spiele.html` beschreiben beide Varianten, Bots und lokal/online. Der Go-Server (`poker.go`) parst Variante, Ziel, Kleidung und Reihenfolge, führt Strip-Wertung incl. Gleichstand und Aussteigen aus, setzt beim Reset Kleidung/Siege/Zähler zurück und liefert die Garderobe in `pokerAnsicht`. Online-Räume lehnen Bots weiterhin bewusst ab; im Connector erreichbar sind sie über `Gegen Bots`.
- **Dokumentation und Sicherung:** Sicherung vor Beginn unter `arbeit/sicherung/poker-erweiterung-2026-12-19/{Documents,GitHub}/...`; diese Doku in `ENTWICKLUNGSSTAND.md`. Keine anderen Spiele geändert; Commit `c651ca3`, auf `main` gepusht.

**Geänderte/neue Dateien:** `spiele/kartenspiele/poker/poker.html`, `poker.css`, `poker.js`; `spiele/connector/poker.go`, neu `spiele/connector/poker_strip_test.go`, `spiele/connector/connector.html`; `spiele/multiplayer-register.js`, `spiele/spieldaten.js`, `spiele/spiele.html`; über `sync.py --nur-kopieren` nach `spiele/connector-online/` gespiegelt: `connector.html`, `poker.go`, `poker_strip_test.go`, `chicago_modi_test.go`; beide Connector-Programme neu gebaut (`spiele/connector/trashygecko-connector.exe`, `spiele/connector-online/trashygecko-connector-online.exe`).

**Geprüft (19.12.2026):**
- **Syntax, Build, Vertrag:** `node --check` für `poker.js`, `multiplayer-register.js` und `spieldaten.js` grün; `gofmt -l poker.go poker_strip_test.go` ohne Ausgabe; `go build ./...` in beiden Connector-Ordnern grün. Gezielte Go-Tests `go test -count=1 -run 'TestPoker|TestBotPoker|TestRegister|TestVertrag|TestSpielzuege' .`: lokal `ok trashygecko-connector 3.202s`, online `ok trashygecko-connector 0.164s` (die neuen Tests in `poker_strip_test.go` decken Varianten/Presets, Kleidungsfortschritt, Gleichstand, Ziele, Aussteigen sowie HTTP-Anlegen/Beitreten/Starten/Reset ab). `python spiele/connector-online/sync.py --pruefen`: `synchron (307 gemeinsame Dateien, 4 Online-Dateien)`. Eine vollständige Suite `go test ./...` über alle Pakete wurde nicht ausgeführt (nur die gezielten Poker-/Register-/Vertrags-/Spielzugtests).
- **Lokal klassisch gegen Bots (Playwright/Chromium):** Echtzeit-Bot handelt nach kurzer Verzögerung (~650 ms), Status wechselt zu `Du bist dran.`; lokales `Aussteigen` beendet die Partie mit Gewinner und Hinweis in der Ergebnisanzeige. Klassisches Poker mit 3 Gegnern (`leicht/draufgaenger` und `schwer/taktiker`, Ziel `Siege` 2): Partie endet nach 2 Rundensiegen mit `Du gewinnst die Partie mit 2 gewonnenen Runden`, Ergebnis- und Rundensiegeranzeige sichtbar, `Neue Partie` setzt Chips, Runden und Siege zurück; 0 JS-Fehler.
- **Lokal Strip gegen Bots:** 4 Spieler, `kleidung: 3`, eigene Reihenfolge `Jacke → Oberteil → Strümpfe`, Ziel `Kleidung`: Garderobe zeigt `3 / 3 an` mit allen drei Symbolen; nach 3 Runden endet die Partie, als zwei Spieler alle Stücke verloren haben (Sieger mit verbleibender Kleidung). Bei `Du`: `0 / 3 an`, Fortschritt `0%`, alle drei Slots `ab`; Auswertung listet abgelegte Stücke je Spieler; Kleidung, `verloren` und `rundenGewonnen` der Bots liegen im selben Zustandsformat vor wie beim Menschen; 0 JS-Fehler.
- **Lokal Hotseat, Gleichstand, Neustart:** 2 Spieler am Gerät, feste Rundenzahl 2, Übergabehinweise nennen beide Spielernamen, nach 2 Runden Endstand `Gleichstand` mit je einer verlorenen Jacke; `Neue Partie` setzt Garderobe auf 3/3 und Runden auf 0. Zusätzlich ein echter Gleichstand im lokalen Strip-Spiel über deterministisches Mischen (Seed 14): Board `2c 6s Jd Jh Jc`, Hände `9d Qd`/`9s Qc` (beide Full House JJJ Q 9) → `gleichstand: true`, `abgelegt: []`, keine Kleidung verloren, keine Rundensiege, Hinweis `Gleichstand – es wird kein Kleidungsstück abgelegt`, Neustart stellt 3/3 wieder her; 0 JS-Fehler. Injektierte UI-Prüfung: Gleichstandsanzeige `Gleichstand – keine Kleidung abgelegt` ohne Slot-Verlust; eindeutiger Sieg zeigt `.verlust`-Animation am abgelegten Slot und Fortschritt `33%` bei 3 Startstücken.
- **Lokal Mobil (390 px) und Desktop:** Kein horizontales Scrollen (`scrollWidth` 390); Startbreite 362 px, Strip-Reihenfolge 332 px, Startknopf 332 × 48 px; im laufenden Strip-Spiel mit 4 Spielern 3 Gegnersitze, Garderobe 338 px breit, `0 / 3 an` und `0%`. Desktop-Screenshots von Strip-Spiel und Mobilansichten (Start klassisch, Strip-Start, Strip-Spiel) gesichtet; 0 JS-Fehler.
- **Connector lokal (PC, Rahmen 979×899):** Poker-Karte zeigt Beschreibung, Knöpfe `Gegen Bots` und `Online spielen`; `Gegen Bots` öffnet den Poker-Start im Rahmen mit beiden Varianten, zwei Gegnerzeilen (Stufen `Anfänger`, `Fortgeschritten`, `Profi`; Persönlichkeiten `Taktiker`, `Draufgänger`, `Vorsichtig`, `Bluffer`, `Gemütlich`), Strip-Kleidung 3–6 und Reihenfolge. Lokaler Strip-Botstart im Rahmen funktioniert (`stufe: leicht`, `typ: bluffer`, 6 Kleidungsstücke, Spiel sichtbar).
- **Connector Mobil (412×792 Rahmen, Pixel-7-Emulation):** Nach Aufklappen der Kategorie `Kartenspiele` ist die Poker-Karte sichtbar (`Gegen Bots` 161 px breit, `Online spielen` 161 px; Seite `scrollWidth` 412). `Gegen Bots` öffnet den Rahmen 410×792 px (links/rechts 1 px, kein Querscrollen im Rahmen), Startbildschirm sichtbar, beide Variantenkarten 352 px, beide Gegnerzeilen sichtbar; Screenshot gesichtet. Statische Spieleliste `spiele.html` zeigt Poker mit Beschreibung `Texas Hold'em klassisch oder als Strip-Poker – gegen Bots, am Gerät und online.` und Badges `Bots`, `Lokal & Online`, `scrollWidth` 412; 0 JS-Fehler.
- **Connector online klassisch (zwei Browser-Sitzungen Anna/Ben, Raum `TG-HALLE`):** Einladung mit `variante=klassisch`, `ziel=standard`, `zielwert=2` (Zusammenfassung: Klassisches Poker, festgelegte Rundenzahl 2, Startchips 500, Blinds 25/50 ct); Anna sieht ihre Einladung, Ben die Karte mit `Annehmen`/`Ablehnen` und nimmt an. Beide Rahmen öffnen automatisch online mit Variante `klassisch`, Ziel `runden`, Zielwert 2; zwei Runden über die Serveraktionen gespielt, danach `status: ende`, Gewinner `Gleichstand` (je 1 Rundensieg), beide Rahmen zeigen `Partie beendet`, Rundensieger und Ergebnis; 0 JS-Fehler. Hinweis: Bei vorbereiteter Einladung heißt der Annahmeknopf `Annehmen` (nicht `Mitspielen`).
- **Connector online Strip (zwei Browser-Sitzungen Anna/Ben):** Einladung mit `variante=strip`, `ziel=standard` (wird zu `kleidung`), `kleidung=3`, `reihenfolge=hausordnung`; Zusammenfassung `Strip-Poker (virtuelle Garderobe)`, `Standardziel (Chips bzw. Kleidung)`, Hausordnung `Jacke, Schuhe, Strümpfe, Hose, Oberteil, Accessoire`; Start mit 3 Stücken `jacke, schuhe, strümpfe` je Spieler. Partie über 35 Serveraktionen und 4 Runden bis zum Kleidungsziel: Anna verliert alle 3 Stücke (`0 / 3 an`), Ben gewinnt mit 2 Stücken (`2 / 3 an`); beide Rahmen zeigen denselben Endhinweis, Rundenergebnis mit `Anna legt 🧦 Strümpfe ab.` und Rundensiege. `Neue Partie` (`#btnNeu`) setzt online auf `status: invited` mit `rundenGespielt: 0`, 3/3 Kleidung und 500 Chips zurück (Host startet über `#btnLobbyStart` neu → `active`, Hand 1); danach `Aussteigen` von Anna beendet die Partie: `status: ende`, Gewinner `Ben`, Anna `ausgestiegen: true`, Ben `false`, Hinweis `Anna steigt aus. Die Partie ist beendet.`, in beiden Rahmen sichtbar; 0 JS-Fehler.
- **Spiegel:** Alle geänderten und neuen Dateien nach `C:\Users\DarkP\Documents\GitHub\Homepage` kopiert und bytegleich geprüft (siehe unten/`cmp`).

**Grenzen:** Render und GitHub Pages liefern den neuen Stand (live geprüft am 19.12.2026; `poker.html`, `poker.js`, `poker.css`, `spiele.html`, `multiplayer-register.js`, `spieldaten.js` und `connector` bytegleich mit `c651ca3`). Die Connector-Online-Tests liefen gegen den lokalen Connector auf Port 8794 mit zwei Browserkontexten; eine echte getrennte Geräteprüfung und die vollständige Go-Gesamtsuite wurden nicht zusätzlich ausgeführt.

## 18.12.2026 · Sokoban: Stilauswahl auf der Startseite

**Auftrag:** Ausschließlich die Startseite von Sokoban ergänzen: Die drei vorhandenen Stile `normal`, `maedchen`, `buben` sollen vor Spielbeginn wählbar sein, beim Start und bei Neustart/neuem Spiel erhalten bleiben und im lokalen wie im Connector-Betrieb funktionieren. Regeln, Steuerung und Spiellogik bleiben unverändert.

**Umgesetzt:**
- **Startseite:** Neuer Block `#startStilBlock` mit den Knöpfen `Normal`, `Mädchen`, `Buben` (`data-stil="normal|maedchen|buben"`, `aria-pressed`, aktiver Knopf hervorgehoben), direkt über „SPIEL STARTEN“. Die Auswahl ist nur auf der lokalen Startseite sichtbar; in der Online-Lobby führt der Connector die zentrale Stilwahl.
- **Vorhandene Stil-Logik:** Der Klick ruft `TGStil.setze` mit der bestehenden Abbildung `normal → klassisch` auf; `TGStil.beiWechsel`/`stilSetzen` zeichnen Seite, Spielfeld und Figuren über die vorhandenen `STILE`-Funktionen neu. Keine zweite Stil-Logik, kein neuer Speicher (`tg-stil` bleibt die zentrale Wahl).
- **Übernahme:** Auswahl bleibt beim Start, bei „Neues Spiel“, „Level neu“, „Menü“ und erneutem Start sowie nach Neuladen erhalten (`stil` in `zustand()`/`einstellungen()`). `start({stil})` von Connector/API übernimmt den externen Stil und verbirgt die lokale Auswahl wie in Bomberman/Tetris; ein Connector-Wechsel wirkt im Rahmen ohne Neustart. Level, Züge, Schieben, Bestwert, Tastatur/Pad/Wischen und Online-Zweig unverändert. Backup: `arbeit/temp/sokoban-start-2026-12-18/sokoban.html`.

**Geprüft (18.12.2026):**
- **Playwright/Chromium lokal (1280×800, 390×844, `file://`):** Startseite mit drei Knöpfen `Normal`/`Mädchen`/`Buben` (PC 141×40 px, Handy 94×48 px), aktiver Knopf je Stil markiert, `tg-stil` gespeichert (`klassisch`/`maedchen`/`buben`), Seite ohne Querscrollen (mobil `scrollWidth` 390), Startseite PC 569 px / Handy 589 px hoch. Klick wechselt Gestaltung; Start übernimmt den Stil; Feldmittel normal `(30,69,55)`, Mädchen `(248,195,215)`, Buben `(42,40,45)`; Stilwechsel im laufenden Spiel über `TGStil` zeichnet das Feld neu (Züge unverändert). Neuladen, „Neues Spiel“, „Level neu“, „Menü“ und erneuter Start behalten die Wahl; externer API-Stil `start({stil:"normal"})` verbirgt die lokale Auswahl. Kontraste der Stilknöpfe: normal 10,55, Mädchen aktiv 12,03 / inaktiv 11,36, Buben aktiv 4,71 / inaktiv 14,18. 0 JS-Fehler.
- **Connector (echter lokaler Rahmen, 1280×800):** Stil `maedchen` kommt an, lokale Auswahl im Rahmen verborgen, Start im Rahmen; Wechsel auf `buben` wirkt ohne Neustart (Züge unverändert, Feld neu gezeichnet); nach „Menü“ bleibt der Stil und die lokale Auswahl verborgen; direkter Start im selben Browser zeigt die Auswahl mit `Buben` aktiv. Bestehende Tests `sokoban_solo_test.js` (PC Feld 448×384, Handy 357×306, Level 1 gelöst) und `sokoban_online_test.js` (Lobby, Level 1/2/8, Gleichzeitigkeit, Wiederverbindung, 0 JS-Fehler) grün.
- **Spiegel:** `sokoban.html` in `Homepage` und `GitHub/Homepage` bytegleich (`sha256 a1a9973b…`); `stand_pruefen.py` 0 Warnungen. Keine anderen Spiele geändert, nichts committet.

## 18.12.2026 · Minensucher: drei Stile, neue Anordnung und Flaggenknopf

**Auftrag:** Ausschließlich Minensucher überarbeiten: die verbindlichen Stile `normal`, `maedchen`, `buben` ergänzen, die Bedienoberfläche neu anordnen (Bomben links, Smiley mittig, Zeit rechts; Menü/Neues Spiel gut erreichbar; Flaggenknopf mobil rechts unten am Spielfeld) und die Flaggenbedienung auf Touch verbessern. Regeln und Spiellogik bleiben erhalten, keine anderen Spiele geändert.

**Umgesetzt:**
- **Stile:** `normal` (klassisch), `maedchen` und `buben` sind eigenständige, einheitliche Gestaltungen für Spielfeld, Kopfzeile, Anzeigen, Schaltflächen und Symbole. Die Wahl läuft zentral über `TGStil`/Connector (`data-stil`), `Minensucher.einstellungen().stile` liefert `normal,maedchen,buben`; `klassisch` wird abgelehnt. Mine, Flagge, Uhr und Smiley sind stileigene SVG-Symbole; Zahlen, Minen und Kontraste bleiben lesbar.
- **Anordnung:** Kopfzeile mit Titel/Stufe und Menü/Neues Spiel; HUD mit Bombenanzeige links, Smiley in der Mitte und Zeituhr rechts; Flaggenknopf direkt unter dem Spielfeld rechts, Hinweis/Bestzeit darunter. Das Spielfenster bleibt kompakt und zentriert.
- **Flaggenbedienung:** Großer Flaggenknopf (`#btnFlagge`) schaltet mit einem Tipp zwischen Aufdecken und Flaggenmodus um, hebt den aktiven Modus eindeutig hervor und setzt im Flaggenmodus eine Flagge direkt auf die Mine; erneutes Antippen schaltet zurück. Rechtsklick und die bestehende Aufdeck-/Flut-/Weiterschieb-Logik bleiben erhalten.
- **Regeln/Spiellogik:** Erster Klick sicher, Flutöffnung, Zahlen, Flaggenzähler, Bestzeiten, Sieg/Niederlage und Online-Varianten (gemeinsam/gegeneinander) unverändert. Backup vor der Änderung: `arbeit/temp/minesweeper-2026-12-18/minesweeper.html`.

**Geprüft (18.12.2026):**
- **Playwright/Chromium lokal (1280×800 und 390×844, alle drei Stile):** Layout, HUD-Reihenfolge, Flaggenknopf unter dem Spielfeld ohne Überdeckung, Touch-Flaggenmodus (an/aus, Mine direkt flaggen, Zähler 010→009→010), Rechtsklick, Menü/Neues Spiel, Gewinn (alle sicheren Felder, „000“, Uhr steht), Verlust (10 Minen, „Mine getroffen“, Uhr steht), 0 JS-Fehler. Kontraste offener Zahlen gegen Zelle: normal 5,08–12,99; maedchen 4,74–15,96; buben 7,07–17,95; LED/Labels/Titel/Flaggenknopf ≥ 4,5.
- **Messwerte:** PC-Fenster kompakt ca. 440 px (normal), 466 px (maedchen), 456 px (buben), kein Scrollen bei 1280×800. Mobil 390×844: `scrollWidth` 390, `scrollHeight` 844, Zellen 35/32/33 px, Flaggenknopf 283×58 bzw. 292×64 px, Menü/Neu 44 px hoch und einzeilig; Experte (480 Felder) ohne Querscrollen der Seite, Brettrahmen intern scrollbar (`--zelle-max: 24px`). Symbole in allen drei Stilen verschieden; Stilwechsel über API/TGStil persistiert (`normal` → `tg-stil="klassisch"`).
- **Online über Connector (zwei Browser-Clients, Port 8796):** Partie startet mit beiden Spielernamen, Aufdecken und Flagge auf Mine synchron (Zähler 009), Niederlage synchron und neue Runde im Rahmen; Connector-Rahmen mobil 390×844 mit Flaggenknopf 283×58 px ohne Querscrollen.
- **Spiegel:** `minesweeper.html` in `Homepage` und `GitHub/Homepage` bytegleich (`sha256 81895b17…`); `stand_pruefen.py` ohne Fehler und Warnungen (0). Keine anderen Spiele geändert, nichts committet.

## 17.12.2026 · Admin-Befehl im Connector wiederhergestellt

**Auftrag:** Der Chat-Befehl `/admin` mit dem Passwort `admin` muss im Connector dauerhaft funktionieren, sowohl als `/admin admin` als auch als `/Admin admin`.  
**Ursache:** In `spiele/connector/chat.go` (und der Kopie in `connector-online`) war das feste Passwort durch `TG_ADMIN_PASSWORT` bzw. ein Zufallspasswort je Start ersetzt worden. `/admin admin` wurde deshalb mit 403 „Falsches Passwort für /Admin.“ abgewiesen; die Seite zeigte den Befehl als „Nicht gesendet – Admin-Befehl“ statt Admin-Rechte zu geben.

**Umgesetzt:**
- **Fester Befehl:** `adminPasswort` ist wieder die Konstante `admin`. Der Kommentar direkt an `adminPasswort` und an `messages` dokumentiert die endgültige Betreiber-Vorgabe und verbietet das Entfernen oder Ersetzen bei späteren Bereinigungen. Der Server prüft den Befehl exakt als `/admin <Passwort>` (Groß-/Kleinschreibung egal), speichert ihn nicht als Chatzeile und setzt `room.OwnerID` auf den Absender.
- **Gleiche Logik in beiden Fassungen:** `chat.go` per `sync.py --nur-kopieren` nach `connector-online` übernommen; beide Dateien sind bytegleich.
- **Regressionstest:** `admin_befehl_test.go` prüft `/admin admin` und `/Admin admin` (Status 204, Besitzwechsel, keine Chatzeile mit dem Befehl, Admin-Kennung in `/api/players`, Admin-Funktion Umbenennen) sowie falsches Passwort (403, keine Änderung).
- **Programme:** `trashygecko-connector.exe` neu gebaut, in `connector-online` `trashygecko-connector-online.exe` und `trashygecko-connector-online-linux` neu gebaut.

**Geprüft (17.12.2026):**
- **Go:** `go vet ./...` und `go test -run 'Test(Chat|AdminBefehl)' -v ./...` in `connector` und `connector-online` grün (jeweils 4 Tests, Exit 0).
- **Browser (Playwright/Chromium, frischer Testserver Port 18899):** Zwei getrennte Spieler im Chat. `/admin admin` setzt Admin-Rechte für A (Admin-Namensknopf für B sichtbar), `/Admin admin` übernimmt sie für B. Beide Befehle erscheinen nicht im Chatverlauf, `#sendeStatus` bleibt verborgen, keine Meldung „Nicht gesendet“, keine Seitenfehler. B benennt A als Admin über die Oberfläche in „AnnaNeu“ um; `/api/players` bestätigt die Änderung.
- **Spiegel:** Geänderte Dateien in `Homepage` und `GitHub/Homepage` bytegleich (`cmp`): `chat.go`, `admin_befehl_test.go` je beide Fassungen sowie die drei neu gebauten Programme. `sync.py --pruefen`: 291 gemeinsame Dateien synchron. Testserver beendet, Testskripte entfernt, Sicherung unter `arbeit/temp/connector-admin-2026-12-17/`. Nichts committet oder veröffentlicht.

## 17.12.2026 · Bejeweled in der Echtzeitliste und Skyjo-Zuschauer ohne Falschmeldung

**Auftrag:** Den bestehenden Go-Testfehler (`TestEchtzeitProfilBleibtBewusst`) und die stillen 403/404-Abfragen klären; danach Bejeweled in die Echtzeit-Testliste aufnehmen, die falsche Skyjo-Meldung für Zuschauer beheben, die Tests grün laufen lassen und veröffentlichen.

**Untersuchung:**
- **Testfehler:** Der noch nicht committete Bejeweled-Eintrag in `spiele/multiplayer-register.js` trug `"profil": "echtzeit"`; die feste Erwartungsliste in `spielvertrag_test.go` kannte Bejeweled noch nicht. `profil` ist nur Metadatum; den echten Kanal `/api/echtzeit` nutzt weiterhin nur Gecko Volley.
- **403/404:** Alle API-Tests landen im selben Hauptraum `TG-HALLE`; der Connector fragt für alle Raumspiele auch Zuschauer ab. Vor der Korrektur zeigte ein Zuschauer bei laufender Skyjo-Partie nach 5 s „Verbindung unterbrochen – die Partie wird wiederhergestellt.“ und nach 22 s „Skyjo: Die Partie ist nicht mehr erreichbar – bitte Tisch neu eröffnen.“ samt Knopf „Tisch eröffnen“, obwohl die Host-Abfrage weiter 200/`active` mit derselben Partie-ID lieferte (10× 403, 6× `/api/presence`, 10 Konsolenfehler in 22,5 s). Gecko Reborn/Runner verwerfen ihre 403/404 still; dort bleibt es bei Netz- und Konsolenlärm.

**Umgesetzt:**
- **Echtzeit-Testliste:** `bejeweled` in `spielvertrag_test.go` (beide Connector-Fassungen) als bewusstes Echtzeitprofil aufgenommen.
- **Zuschauer-403:** `TGBruecke` liest bei Fehlantworten den Text und erkennt „Du sitzt nicht an diesem Tisch.“ als Zuschauerfall. Wer nicht selbst am Tisch saß und kein Spiel offen hat, löst kein `platzZurueckHolen`, keine Störmeldung und kein `skyjoTischWeg()` aus; der 15-s-Aufräumweg bleibt für echte Platzverluste erhalten.

**Geprüft (17.12.2026):**
- **Go:** `go vet ./...` in `connector` und `connector-online` ohne Meldung; `go test ./...` in `connector` grün (63,973 s), in `connector-online` grün (126,461 s), beide Exit 0.
- **Browser (Playwright/Chromium, frischer Testserver Port 19131):** Leere Seite 4 s: 0 Probeabfragen. Dritter Client als Zuschauer bei laufender Skyjo-Partie, 22,5 s: nur noch 5× GET `/api/skyjo` 403 (1 je 5-s-Takt), 1× POST `/api/presence` (nur Beitritt; vorher 6), `#roomstatus` nach 5 s und 22 s leer und verborgen, keine Knöpfe, Host-GET vorher/nachher 200/`active` mit derselben Partie-ID. Nach Verlassen von Host und Gast einmal 404 „Noch keine Skyjo-Partie am Tisch.“, danach Chat-Status „ProbeH hat das Spiel verlassen – Skyjo beendet.“
- **Spiegel:** `sync.py --pruefen` in Homepage und GitHub-Spiegel synchron (290 gemeinsame Dateien, 4 Online-Dateien); geänderte Dateien bytegleich. Testserver beendet, keine Testdateien im Projekt.

## 17.12.2026 · Sechs weitere Spiele in der gemeinsamen Spielvorbereitung (Poker, UNO, SKYJO, 10.000, Pig, 21 Streichhölzer)

**Auftrag:** Die nächsten sechs Kandidaten aus der Vorschlagsliste an die gemeinsame Spielvorbereitung anbinden, danach die API-Einstellungen und die betroffenen Spielseiten prüfen und Homepage und GitHub-Spiegel bytegleich nachziehen. Nichts committet oder hochgeladen.

**Umgesetzt:**
- **Spieleliste:** `spiele/multiplayer-register.js` um Felder für alle sechs Spiele ergänzt: Poker (`startchips` 500/1000/2000, `blinds` 5/10, 10/20, 25/50), UNO (`ziel` 200/300/500, `handkarten` 5/7), SKYJO (`ziel` 50/100/150), 10.000 (`ziel` 5000/10000/15000, `einstieg` 350/500), Pig (`ziel` 50/100/150), 21 Streichhölzer (`hoelzer` 15/21/31, `maxnehmen` 2/3/4, `letzter` verliert/gewinnt). Damit haben 24 von 68 Spielen eigene Einstellungen; 44 bleiben bei der Spielerzahl.
- **Server und Spiellogik:** `poker.go`/`bot_poker.go` prüfen `startchips`/`blinds`, führen Startchips, Blinds und Schritt in Spiel, Ansicht, Join, Raise/All-in, Notizen und Reset mit; `uno.go` führt `ziel`/`handkarten` in Spiel, Ansicht, Austeilen und Reset mit; `skyjo.go` übernimmt `ziel` in Rundenende, Ansicht, Tisch und Reset; `zehntausend.go` führt `ziel`/`einstieg` in Validierung, Bank, Meldungen und Reset mit; `pig.go`/`bot_pig.go` nutzen das geprüfte `ziel` in Runde, Wurf, Sichern, Notizen und Bot; `streichholz.go`/`bot_streichholz.go` prüfen `hoelzer`/`maxnehmen`/`letzter` bei Einladung, übernehmen sie in Zug, Sieger/Verlierer und Reset und rufen den Bot mit den neuen Werten auf.
- **Seiten:** `poker.js`/`poker.html` zeigen Startchips, Blinds, Schritt, Lobbyhinweis, Raise-Schritt, Regeln und Zustand dynamisch; `uno.html` aktualisiert Ziel/Startkarten in Kopfzeile, Startinfos, Regeln und Schnittstelle; `skyjo.html` nutzt das Serverziel in RundInfo, Endtext, Regeln und Zustand; `zehntausend.html` setzt Ziel/Einstieg in Anzeige, Schwelle, Regeln (auch Vorlage) und Zustand; `pig.html` setzt Ziel in Starttexten, Notiz, Regeln, Ende und Zustand; `streichholzspiel.js`/`streichholzspiel.html`/`streichholz-regeln.js` und `connector.html` steuern Hölzerzahl, erlaubte Zuggröße (inklusive vierter Schaltfläche), letztes Holz und Abschlussstatus dynamisch.
- **Nicht angefasst:** Lokale Optionen (Bot-Stufe, Stil, Ton und weitere lokale Einstellungen) bleiben außerhalb der Online-Vorbereitung; die übrigen 44 Spiele behalten nur die Spielerzahl.
- **Geänderte Dateien:** `spiele/multiplayer-register.js`, `spiele/connector/{poker.go,bot_poker.go,uno.go,skyjo.go,zehntausend.go,pig.go,bot_pig.go,streichholz.go,bot_streichholz.go,connector.html}`, dieselben Dateien in `spiele/connector-online/` per `sync.py --nur-kopieren`, `spiele/kartenspiele/poker/{poker.js,poker.html}`, `spiele/kartenspiele/uno/uno.html`, `spiele/kartenspiele/skyjo/skyjo.html`, `spiele/brettspiele/zehntausend/zehntausend.html`, `spiele/brettspiele/pig/pig.html`, `spiele/brettspiele/streichholzspiel/{streichholzspiel.js,streichholzspiel.html,streichholz-regeln.js}`, `ENTWICKLUNGSSTAND.md`; Homepage und GitHub-Spiegel bytegleich.

**Geprüft (17.12.2026):**
- **API (Connector-Testbuild):** Neue Einstellungen 12/12 grün: gewählte Werte (Poker 500/5-10 mit Summe 1000, UNO 200/5 mit 5 Handkarten je Sitz, SKYJO 150, 10.000 15000/500, Pig 50, Streichholz 15/2/gewinnt) und Defaults (1000/10-20, 500/7, 100, 10000/350, 100, 21/3/verliert). Streichholz: 15 Hölzer mit maximal 2 je Zug und letztem Gewinner gespielt (Gast gewinnt mit letztem Holz), Reset erhält 15/2/gewinnt und 15 verbleibende Hölzer. Bestehende Einstellungsfälle 8/8 grün; alle 68 Spiele 68/68 OK, 0 Fehler.
- **Browser (Playwright/Chromium, 1280×900, je zwei Geräte):** Alle sechs Seiten mit gewählten Werten geprüft: Poker 500/5-10/5 ct (Notiz, Lobbyhinweis, Schritt-Balken, Regeln, 2 Handkarten), UNO 200/5 (Kopfzeile, Startinfos, 5 Karten), SKYJO 150 (RundInfo und Regeln), 10.000 15000/500 (Anzeige, Schwelle, Regeln), Pig 50 (Notiz, Start- und Regeltexte), Streichholz 15/2/gewinnt (15 Hölzer, sichtbare Schaltflächen 1–2, Rest 15). Keine Seitenfehler; die bekannten stillen 403/404-Leerlaufabfragen des Connectors an `/api/skyjo` ohne eigenen Tisch wurden ignoriert.
- **Go/Sync/Spiegel:** `go vet ./...` in `connector` und `connector-online` grün. `go test ./...` in beiden nur mit dem vorbestehenden Fehler `TestEchtzeitProfilBleibtBewusst` (bejeweled); in `connector` schlug `TestBotDominoStufen` einmal zufällig fehl, der isolierte Nachlauf war grün. `sync.py --pruefen`: synchron (290 gemeinsame Dateien, 4 Online-Dateien); alle geänderten Dateien im GitHub-Spiegel bytegleich. Testserver beendet, keine Test- oder Sicherungsdateien im Homepage-Projekt.

## 17.12.2026 · Weitere Spieleinstellungen in der gemeinsamen Spielvorbereitung

**Auftrag:** Die restlichen Mehrspieler-Spiele mit eigenen Einstellungen an die gemeinsame Spielvorbereitung anbinden (Spielerzahl war bereits vorhanden). Danach API-Tests für alle 68 Spiele und der Browser-Test für Paare erneut ausführen und berichten, welche Spiele weiterhin keine Einstellungen anbieten. Nichts committet oder hochgeladen.

**Umgesetzt:**
- **Acht weitere Spiele mit eigenem Feldern in `spiele/multiplayer-register.js`:** Memory (`pairs`: 6/8/10, Standard 8), Mastermind (`farben`: 4/6/7, Standard 6), Quizshow (`modus` tempo/punkte, `kat` 12 Kategorien plus „alle“, `runden` 5/10/15), Wortsuche (`kante` 8/10, `worte` 4–8), Labyrinth (`groesse` 5/7/9, `aufgaben` 3/5/7, `kreuze` bool), Schiffe versenken (`aufstellung` selbst/zufall), Gecko Wars (`fightersPerPlayer` 1–4 Standard 2, `battle` ffa/team, `map` 5 Karten, `arsenal` 3 Arsenale), Gecko Reborn (`stufe` gemütlich/normal/herausfordernd). Damit haben 18 von 68 Spielen eigene Einstellungen in der Vorbereitung; die übrigen 50 bleiben bei der Spielerzahl-Auswahl.
- **Server und Spiellogik:** `wortsuche.go` liest und prüft `kante`/`worte`, speichert `WortAnzahl` und nutzt es in der Runde; `brettsync.go` prüft und übernimmt die Labyrinth-Felder (`Groesse`, `Aufgaben`, `Kreuze`) in Spiel und Sicht; `geckowars.go` übernimmt die geprüften Optionen in `Config`; `schiffe.go` führt `Aufstellung` in Spiel/Sicht/Eingabe und beim Neustart mit. `connector.html` baut das Labyrinth im Online-Betrieb jetzt mit den Serverwerten `game.groesse`, `game.kreuze`, `game.aufgaben` statt fest 7/true/5. `gecko-wars/js/online.js` nutzt Server-Seed und -Konfiguration, überträgt `battle` im Snapshot, startet den Host bei laufender Partie automatisch und setzt beim Gast die Auswahlfelder. `schiffe.html` setzt bei `aufstellung=zufall` die eigene Flotte automatisch.
- **Nicht angefasst:** lokale Optionen (Bots, lokale Spielerzahl, Stil, Ton) bleiben außerhalb der Online-Vorbereitung. Die nicht angebundenen 50 Spiele haben weiterhin nur die gemeinsame Spielerzahl; ihre übrige Spiellogik blieb unverändert.
- **Geänderte Dateien:** `spiele/multiplayer-register.js`, `spiele/connector/{wortsuche.go,brettsync.go,geckowars.go,schiffe.go,connector.html}`, dieselben Dateien in `spiele/connector-online/` per `sync.py --nur-kopieren`, `spiele/gecko-wars/js/online.js`, `spiele/brettspiele/schiffe/schiffe.html`, `ENTWICKLUNGSSTAND.md`; Homepage und GitHub-Spiegel bytegenau angeglichen.

**Geprüft (17.12.2026):**
- **API (Connector-Testbuild):** Neue Einstellungen für alle 8 Spiele 8/8 grün (Memory 10 Paare, Mastermind 7 Farben, Quizshow Punkte/Kategorie/Runden 10, Wortsuche 8/4, Labyrinth 5×5/3 Aufgaben/keine Kreuze, Schiffe Zufall, Gecko Wars 3 Kämpfer/Team/canyon/chaos, Gecko Reborn herausfordernd). Die 12 bestehenden Einstellungsfälle ebenfalls grün. Alle 68 Spiele: 68/68 OK, 0 Fehler.
- **Browser (Playwright/Chromium):** Paare finden auf sauberem Server 7/7 Schritte grün (3 Geräte, dieselbe Partie-ID, 9 Paare, 25 Felder, 0 Konsolenfehler). Fokussierte Prüfung der neuen Seiten: Schiffe versenken mit `aufstellung=zufall` setzt beide Flotten automatisch (5 Schiffe, eigen fertig); Labyrinth mit 5×5, 3 Aufgaben und 2 Figuren im Mehrspielermodus; Gecko Wars startet beim Host automatisch und der Gast übernimmt mit Auswahl 3/team/canyon/chaos und passender Snapshot-Konfiguration; alle drei ohne Konsolenfehler.
- **Go/Sync/Spiegel:** `go vet ./...` in `connector` und `connector-online` grün. `go test ./...` in beiden nur mit dem vorbestehenden Fehler `TestEchtzeitProfilBleibtBewusst` (bejeweled in `multiplayer-register.js` bereits vor dieser Arbeit auf Echtzeit); alle übrigen Tests grün. `sync.py --pruefen`: synchron (290 gemeinsame Dateien, 4 Online-Dateien). Alle geänderten Dateien im GitHub-Spiegel bytegleich.

## 17.12.2026 · Gemeinsame Spielvorbereitung und echter synchroner Online-Start

**Auftrag:** Das bisherige Online-Startsystem aller Mehrspieler-Spiele so umbauen, dass der Spielleiter vor jeder Partie Spielerzahl und alle verfügbaren Spieleinstellungen wählt, die Einladung über den vorhandenen Connector-Chat läuft und die Partie erst nach der letzten Zusage automatisch auf allen Geräten mit identischen Einstellungen startet; Paare finden zuerst vollständig prüfen. Einzelspieler und Spielregeln bleiben unverändert. Vorher Sicherung außerhalb beider Projekte unter `temp/spielstart-2026-12-17/backup/` (`homepage/`, `github/`). Nichts committet oder hochgeladen.

**Umgesetzt:**
- **Gemeinsame Spielvorbereitung:** `spiele/connector/connector.html` zeigt bei jedem „Online spielen“ zuerst ein mobiltaugliches Vorbereitungsfenster mit Spielerzahl (gesamt inkl. Spielleiter), allen Feldern aus `felder` der zentralen Liste `spiele/multiplayer-register.js` und der Auswahl der Mitspieler. Ohne weitere Einstellungen gibt es mindestens die Spielerzahl-Auswahl. „EINLADUNG VERSCHICKEN“ legt ein vorbereitetes Angebot mit `spielerzahl > 0`, normalisierten `einstellungen`, `ziele` und verständlicher `zusammenfassung` an; die vorhandene Chat-Einladung (`GameInvite`) zeigt Spiel, Einladenden, Spielerzahl, Zusammenfassung und Annehmen/Ablehnen. Alte `/api/angebot`-Aufrufe ohne `spielerzahl` bleiben als Sofort-Tisch erhalten.
- **Ablauf:** `angebot.go`/`spielstart.go` (neu) in `connector` und `connector-online`: Beim Bieten startet nichts; nur Eingeladene können annehmen; doppelte Annahme → 409; der Spielleiter sieht „Zugesagt: x / n (Namen)“; Ablehnen löst keinen Start aus; vor der letzten Zusage kann der Spielleiter die Einladung zurückziehen, abbrechen oder Einstellungen/Mitspieler ändern (neue Kennung, Zusagen zurückgesetzt, aktualisierte Einladung im Chat); Verbindungsverlust entfernt die Zusage ohne falschen Start. Bei Erreichen der Spielerzahl startet der Server selbst (`create` → `join` → `start`) und hält die gestartete Einladung 2 min sichtbar; alle Clients öffnen die Spielseite automatisch mit denselben Einstellungen, derselben Partie-ID und Zuordnung. `spielvertrag.go` prüft und normalisiert Felder serverseitig (inkl. Halma-Spielerzahl je Variante: klassisch/sprung 2 oder 4, stern 2, 3, 4, 6); `types.go`, `zustand.go`, `leave.go` bereinigen Teilnehmer und Status.
- **Angebundene Spiele mit Einstellungen:** Paare finden (Spielart Zahlen/Buchstaben/Sonderzeichen, 1–12 Paare; jetzt 2 oder 3 Spieler, `paare.html` auf 3 Spieler und Siegerliste erweitert), Ship Captain Crew (Runden), Halma (Variante, spielerzahlabhängig), Minensucher (Variante, Stufe), SameGame (Größe, Schwierigkeit, Form, Darstellung, Thema), Sudoku (Stufe), Risiko (Modus), Gecko Volley (Ziel), 1×1-Rennen/„1×1-Training“ (Rechenart, Stufe 1–3), Galgenmännchen (Variante).
- **Weitere Spiele:** Alle übrigen Mehrspieler-Spiele erhalten die gemeinsame Spielerzahl-Auswahl und den neuen Einladungs-/Startweg; eigene Spiel-Einstellungen sind dort noch nicht an die Vorbereitung angebunden (bewusst nicht verändert).
- **Geänderte Dateien:** `spiele/multiplayer-register.js`, `spiele/connector/{spielvertrag.go,spielstart.go,angebot.go,types.go,paare.go,zustand.go,leave.go,connector.html}`, `spiele/connector-online/` dieselben per `sync.py --nur-kopieren`, `spiele/brettspiele/paare/paare.html`, `ENTWICKLUNGSSTAND.md`.

**Geprüft (17.12.2026):**
- **API (Connector-Testbuild, Ports 18987–18990):** Paare 3 Spieler/Buchstaben/9 Paare: Einladung, falsche Spielerzahl 400, Fremder 403, 1 Zusage kein Start, Doppelannahme 409, 2. Zusage Auto-Start, alle 3 erhalten `kind=letters`, `pairs=9`, dieselbe Partie-ID. Alle 68 Spiele mit Standard- und Minimal-Spielerzahl: 68/68 automatisch gestartet ohne Startfehler; 3-Spieler-Lauf für alle Spiele mit Maximum ≥ 3 grün; alternative Einstellungen für alle 10 Spiele mit Feldern kommen im Spielstand an (danach 1×1-Moduswerte im Register auf Handler-Werte `arithmetic/equations/memory/sequences` korrigiert, `mode=equations` bestätigt). Ablauf: Ändern setzt Zusagen zurück, Nicht-Eingeladener 403, Ablehnen ohne Start/409 bei erneutem Annehmen, Zurückziehen entfernt Angebot, Verbindungsverlust ohne falschen Start.
- **Browser (Playwright/Chromium, echter Connector):** Paare finden mit Anna als Spielleiterin auf Smartphone 390×844 (Touch) und Ben/Clara am PC 1280×900: Vorbereitungsfenster 366×695 px, Chat-Einladung „3 Spieler insgesamt · Spielart: Buchstaben · Anzahl der Paare: 9“, nach 1 Zusage kein Start und „Zugesagt: 1 / 2 (Ben)“, nach 2. Zusage Auto-Start auf allen 3 Geräten, alle sehen genau 25 Felder mit 9 doppelten Buchstaben, „0 / 9“ und dieselbe Partie-ID, 0 Konsolenfehler. Zweiter Browsertest (Anna/Ben): 1×1-Training zeigt Rechenart und Stufe 1–3, Abbrechen schließt; Ablehnen ohne Start; Einstellungen ändern auf 5 Paare mit neuer Einladung; Zurückziehen entfernt Annehmen-Knopf und meldet „Angebot beendet.“; 0 Konsolenfehler.
- **Go/Sync/Spiegel:** `go vet ./...` in `connector` und `connector-online` grün; `go test ./...` in beiden nur mit dem vorbestehenden Fehler `TestEchtzeitProfilBleibtBewusst` (bejeweled in `multiplayer-register.js` bereits vor dieser Arbeit auf Echtzeit); alle übrigen Tests grün. Im Lauf von `connector-online` schlug zusätzlich der Bot-Test `TestBotHalmaGanzePartie` einmal fehl (900-Zug-Grenze); 15 Wiederholungen waren grün, die Halma-Bot-Logik wurde nicht geändert (schwankender Test). `sync.py --pruefen`: synchron (290 gemeinsame Dateien, 4 Online-Dateien). Alle 18 geänderten Dateien in Homepage und GitHub-Spiegel bytegleich; keine Test- oder Sicherungsdateien im Projekt, Testserver beendet.

**Hinweise:** Browserläufe nutzten Chromium headless mit Touch-Emulation, kein echtes Smartphone. Die übrigen Spiele haben nur die Spielerzahl-Auswahl; ihre eigenen Einstellungen folgen in späterer Arbeit.

## 17.12.2026 · Sudoku: Kooperativer Zweispielermodus online

**Auftrag:** Ausschließlich das bestehende Sudoku um einen vollständigen kooperativen Zweispielermodus über den vorhandenen Connector erweitern; bestehende Regeln, Stufen (leicht 44, mittel 36, schwer 29 Vorgaben) und Funktionen erhalten; nichts committen oder hochladen. Sicherung aller geänderten Dateien unter `temp/sudoku-koop-2026-12-17/` (`homepage/` und `github/`).

**Umgesetzt:**
- **Servermodell:** Neuer Sudoku-Handler `spiele/connector/sudoku.go` in `connector` und `connector-online`, Route `/api/sudoku`; Profil `runde`, Eintritt `standard`, Art `tisch`, 2 Spieler. Server erzeugt Rätsel und Lösung je Stufe (44/36/29 Vorgaben), liefert die Lösung nicht aus und führt Brett, Notizen, Fehlerfelder, Fehlerzähler, Zeit (inkl. 30 s Hinweisstrafe), Züge, letzte Änderung, Revision und Verbundenheit. Aktionen: `create`, `join`, `einstellungen` (nur Gastgeber in der Lobby), `start`, `setzen`, `notiz`, `loeschen`, `hinweis`, `neu`/`reset` (beide Spieler), `leave`. Jede Änderung wird feldbezogen unter Mutex auf den aktuellen Stand angewendet; `rev` steigt monoton, ältere Stände werden im Client verworfen.
- **Kooperation:** Beide Spieler sehen dasselbe Rätsel und dürfen jederzeit jedes freie Feld bearbeiten; Vorgaben bleiben unveränderlich; falsche Zahlen werden auf beiden Geräten rot markiert und gemeinsam korrigiert; gelöst gilt erst bei vollständig korrektem Brett. Eingaben, Notizen und Löschungen werden über den Connector sofort synchronisiert; eine Reihenfolge-Warteschlange in der Seite verhindert verlorene Aktionen bei schnellen oder gleichzeitigen Eingaben. Kurzer Abbruch/Neuladen stellt die Partie mit dem aktuellen Stand wieder her. Nach gemeinsamer Lösung erscheint die Erfolgsmeldung mit beiden Namen; „Neue Runde“ startet für beide ein neues Rätsel (auch der Gast).
- **Oberfläche Sudoku:** `spiele/sudoku/sudoku.html` behält Solo-Startbildschirm, Stufen, Notizen, Hinweis, Pause, Bestzeit und Menü unverändert. Online kommen eine kompakte Kooperationsleiste mit beiden Namen, Verbundenheitspunkt, Rolle und dezenter „Zuletzt“-Anzeige, ein Lobby-Overlay (Start und Stufe nur Gastgeber), eine Erfolgsmeldung mit beiden Namen, „Brett ansehen“ und „Neue Runde“ hinzu; Pause, Menü und Bestzeit sind im Online-Modus ausgeblendet, die Oberfläche passt sich am Smartphone an. Events `sudoku:*` blubbern jetzt bis `window`.
- **Connector-Anbindung:** Nur nötige Sudoku-spezifische Hooks in gemeinsamen Connector-Dateien: `spiele/connector/{server.go,types.go,angebot.go,leave.go,lobby.go,umbenennen.go}` (Route, Feld, Status, Verlassen/Aktives Spiel, Lobbyname, Umbenennen) und `connector.html` (`SPIEL_ABFRAGEN`, `BRUECKE_SUDOKU`); keine Änderungen an anderen Spielen oder an der allgemeinen Connector-Logik. `multiplayer-register.js` um Sudoku ergänzt (68 Spiele), Karte in `spiele/spiele.html` auf Modi/Online umgestellt, Tags und Beschreibung in `spiele/spieldaten.js`; Tests `alle_spiele_test.go` (68), `tabellen_test.go`, `spielzuege_test.go` angepasst. `connector-online` per `sync.py --nur-kopieren` synchronisiert.
- **Dateien geändert:** `spiele/sudoku/sudoku.html`, neu `spiele/connector/sudoku.go` und `spiele/connector-online/sudoku.go`, die oben genannten Connector-Dateien samt `connector.html` und Tests (jeweils in `connector` und `connector-online`), `spiele/multiplayer-register.js`, `spiele/spiele.html`, `spiele/spieldaten.js`, `ENTWICKLUNGSSTAND.md`; Homepage und GitHub-Spiegel bytegenau angeglichen.

**Geprüft (17.12.2026):** Browser-Test mit Chromium (PC 1280×900 und Smartphone 390×844, Touch) über den echten Connector: 35/35 Prüfungen bestanden (Solo: Start, 36 Vorgaben, Notiz, falsche Zahl rot, Korrektur/Löschen, Pause/Weiter/Menü; Online: Beitritt, Lobby, Stufenwechsel durch Gastgeber, Start über Connector-Knopf, gleiches Rätsel, Eingaben beider Geräte, Fehlererkennung und gemeinsame Korrektur, Notizen/Löschen, gleichzeitige Eingaben auf verschiedenen Feldern ohne Verlust, Konflikt auf demselben Feld mit identischem Endstand, Hinweis mit +30 s, Neuladen/Wiederbeitritt mit Änderung währenddessen, gemeinsamer Abschluss mit beiden Namen, „Brett ansehen“, neue Runde durch Gast mit neuem Rätsel für beide; keine Konsolenfehler). Go-Zieltests `TestSpieltabellenVollstaendig`, `TestRegisterDecktAlleSpieleAb`, `TestJedesAngeboteneSpielZuZweit/sudoku` und `go vet ./...` in `connector` und `connector-online` grün, ebenso im GitHub-Spiegel; `sync.py --pruefen` in beiden Ablagen synchron (289 gemeinsame Dateien, 4 Online-Dateien). Bytevergleich aller 27 geänderten Dateien zwischen Homepage und GitHub-Spiegel identisch. Keine Test- oder Sicherungsdateien im Homepage-Projekt; Testserver beendet, nichts committet oder hochgeladen.

# Entwicklungsstand – TrashyGecko Android

> **Hinweis (13.12.2026):** Die Stellen in diesem Dokument zur Lobby-Bereitschaft
> („Bereit“-Knopf, `/api/bereit`, `bereit.go`) sind überholt. Seit dem 13.12.2026
> sind alle anwesenden Spieler automatisch bereit; der Gastgeber startet direkt.
> Der Text bleibt als historische Aufzeichnung unverändert.

> **Sicherungen seit 9.12.2026:** außerhalb beider Projektkopien unter
> `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\`
> (`spiele/sicherung/…` unter `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\spiele\sicherung\`).
> Die kurzen Pfade `sicherung/…` unten sind historisch; „(nicht mehr vorhanden)“ heißt: Ziel fehlt.


Lebendes Dokument. Nach **jeder** abgeschlossenen Arbeit fortschreiben (oben das Neueste).
Was getestet wurde, gehört zusätzlich in [`PRUEFBERICHT-ANDROID.md`](PRUEFBERICHT-ANDROID.md).

## 17.12.2026 · SameGame: Einstellungen, Einzel- und Zweispielmodus

**Auftrag:** SameGame um frei kombinierbare Einstellungen, Bestwert und direkten Neustart sowie einen vollständigen lokalen und Online-Zweispielermodus erweitern; nur SameGame bearbeiten und nichts committen oder hochladen. Vorher Sicherung aller geänderten Dateien unter `temp/samegame-umbau-2026-12-17/` (`Homepage/` und `GitHub/`).

**Umgesetzt:**
- **Einstellungen:** Größen klein 8×8, normal 12×10, groß 16×12, extra 20×15; Schwierigkeit einfach 3, normal 4, anspruchsvoll 5, schwer 6 Farben; Formen Quadrate, runde Steine, Sechsecke, Rauten, Sterne (eigene CSS-Formen, nicht nur Farbe); Darstellung nur Farben, nur Symbole, Farben+Symbole, Muster (Symbole und Muster unterscheidbar); Themen Edelsteine, Neon, Süßigkeiten, Metall. Startbildschirm mit Vorschau und Einstellungsdialog, Kachelgrößen passen sich an, auch 20×15 auf 390 px ohne Querscrollen.
- **Einzelspieler:** Klassische Regeln und Punkteberechnung unverändert (Gruppe ab 2, `(n−2)²`, 1000 Bonus für leeres Brett); Bestwert je Größe/Schwierigkeit unter `samegame-best-v3:<groesse>:<schwierigkeit>`; Rückgängig nur Einzelspieler; Neustart direkt über „Neu“/„Neue Runde“ ohne Startbildschirm.
- **Lokal zu zweit:** Abwechselnde Züge, getrennte Punkte und Zugzahlen, aktive Spielerkarte und Zugzeile hervorgehoben, Wechsel nach jedem Zug, am Ende Sieg für die höhere Punktzahl oder Unentschieden.
- **Online zu zweit über den Connector:** Neuer SameGame-Handler `spiele/connector/samegame.go` (auch in `connector-online`), `/api/samegame` mit Aktionen `create`, `join`, `start`, `zug`, `einstellungen`, `neu`/`reset`, `leave`; Server führt Brett, aktuellen Spieler und getrennte Punkte, validiert Züge und rechnet Nachrutschen/Spaltenrücken/Punkte/Bonus/Sieger. Beide sehen dasselbe Brett und denselben Stand; Reload/Wiederbeitritt stellt die Partie wieder her. Einstellungen im Online-Spiel nur durch den Gastgeber (Dialog, Gast nur lesend): aus der Lobby `samegame:einstellungen`, in laufender/beendeter Partie `samegame:neu` mit neuen Einstellungen als neue Runde für beide. Host startet über Connector-Startknopf oder Lobby-Dialog; „Neue Runde“ nur beim Gastgeber.
- **Connector-Anbindung:** Nur SameGame-spezifische Einträge in gemeinsamen Connector-Dateien: `spiele/connector/{server.go,types.go,angebot.go,leave.go,lobby.go,umbenennen.go}` (Route, Spieltyp, Status, Verlassen, Lobbyname, Umbenennen) und `connector.html` (`SPIEL_ABFRAGEN`, `BRUECKE_SAMEGAME`). Keine Änderungen an anderen Spielen oder an der allgemeinen Connector-Logik. `spiele/multiplayer-register.js` um SameGame ergänzt (67 Spiele), Karte in `spiele/spiele.html` (Online-Hinweis) und Tags/Beschreibung in `spiele/spieldaten.js` aktualisiert. Tests `alle_spiele_test.go` (67), `tabellen_test.go`, `spielzuege_test.go` angepasst.
- **Dateien geändert:** `spiele/samegame/samegame.html`, neu `spiele/connector/samegame.go` und `spiele/connector-online/samegame.go`, die oben genannten Connector-Dateien samt `connector.html` und Tests, `spiele/multiplayer-register.js`, `spiele/spiele.html`, `spiele/spieldaten.js`, `ENTWICKLUNGSSTAND.md`; `connector-online` per `sync.py --nur-kopieren` synchronisiert.

**Geprüft (17.12.2026):** Go-Zieltests `TestSpieltabellenVollstaendig`, `TestRegisterDecktAlleSpieleAb`, `TestJedesAngeboteneSpielZuZweit/samegame` PASS (gesamtes `go test ./...` hat nur den vorbestehenden Bejeweled-Echtzeit-Fehler in `spielvertrag_test.go`); `sync.py --pruefen` synchron (288 gemeinsame Dateien, 4 Online-Dateien). Statischer Playwright-UI-Test (PC 1280×900 und Smartphone 390×844): **60/60** – alle Größen, Schwierigkeiten, Formen, Darstellungen, Themen, Solo inkl. Bestwert/Neustart, lokaler Zweispieler mit Wechsel und getrennten Punkten, keine Konsolenfehler. Online-Browsertest mit zwei echten Clients (Host Anna am PC, Gast Bert am Smartphone, Connector 8796): **45/45** – Angebot/Beitritt/Lobby, Gastgeber-Start, gleiches Startbrett, je ein Zug pro Spieler mit echten Maus-/Touch-Klicks, synchronisiertes Brett/getrennte Punkte/Spielerwechsel, Zug außer der Reihe abgewiesen (409), Reload/Wiederbeitritt mit gleicher Partie, alle 21 Einzel-Einstellungen online nacheinander als neue Runde für beide wirksam, volle 8×8-Partie bis zum Ende (301:1095, „SIEG BERT“ bei beiden, nur Gastgeber hat „Neue Runde“), neue Runde mit Punkten 0, keine Konsolenfehler. Homepage und GitHub-Spiegel bei allen geänderten Dateien bytegleich. Nichts committet oder hochgeladen.

**Hinweise:** Online-Test lief in Chromium headless mit Touch-Emulation, nicht auf einem echten Smartphone. Das vollständige `go test ./...` im Connector bleibt wegen des vorbestehenden Bejeweled-Fehlers rot; SameGame-Tests und Register-/Tabellen-Tests sind grün.

---

## 17.12.2026 · Memory: Neue Kartenmotive für Mädchen und Buben

**Auftrag:** Die 20 vorhandenen Motive aus `I:\Downloads\Memory.png` (links 10 Mädchen-Motive, rechts 10 Buben-Motive) als zwei optimierte PNG-Sprite-Sheets (5 Spalten × 2 Reihen) bereitstellen und in die Mädchen-/Buben-Stile von Memory einbinden. Keine Motive neu erzeugt. Vorher die betroffenen Memory-Dateien außerhalb beider Projekte gesichert unter `temp/memory-motive-2026-12-17/` (`Homepage/` und `GitHub/`).

**Neu/Geändert:**
- **Sprite-Sheets:** `spiele/brettspiele/memory/memory-maedchen.png` (`960×384`, RGBA, `462 326` Bytes) und `memory-buben.png` (`960×384`, RGBA, `482 226` Bytes). Motive anhand des Alpha-Zusammenhangs aus dem `1536×1024`-Quellbild erkannt (20 Motive, je 10 pro Hälfte), weiche Ränder bis 16 px um den Motivkern übernommen, leicht transparente Innenfläche auf volle Deckkraft gezogen, proportional in `192×192`-Feldern zentriert (10 px Rand), keine Überlappungen oder Schnitte.
- **Einbindung:** `memory.html` zeigt bei `data-stil="maedchen"` bzw. `"buben"` das jeweilige Sheet als quadratisches `::before`-Motivfeld (80 % Kartenbreite, `background-size:500% 200%`, Position aus Spalte/Zeile von `k.wert`); der Symboltext wird nur dort ausgeblendet. Normal bleibt unverändert; `memory-regeln.js`, Bot-Logik, Schwierigkeitsgrade und Spielablauf unberührt. Motivnamen für `aria-label` ergänzt.

**Geprüft (17.12.2026, Chromium headless, lokaler Testserver):**
- **Sheets:** je 10 Motive, 5×2-Raster, RGBA mit Alpha 0–255, Maximal-Alpha 255 in jedem Feld, Inhalt in allen 20 Feldern, Motiv-Bounding-Box je Feld innerhalb 10–182 px, Mittelpunkt 95,5–96 px (Zellmitte 96), keine Pixel am Feldrand.
- **Spiel Mädchen/Buben auf 4×5:** PC `1280×800` und Smartphone `390×844` (Touch); jeweils 20 Karten, genau 10 Motive je zweimal, `data-spalte`/`data-zeile` und `background-position` passend (0/25/50/75/100 % × 0/100 %), Motivfeld quadratisch (80 % Kartenbreite), richtiges Sheet geladen (HTTP 200), alle 10 Paare aufgedeckt und als Treffer erkannt (Endstand 10:0, 20 Karten gefunden, „Du gewinnt.“), 0 Konsolen-/Seitenfehler.
- **Bot-Stichprobe:** Bot-Modus 4×3 in Mädchen und Buben gestartet, Fehlpaar aufgedeckt, Bot zog danach mit Motivkarten; 0 Fehler. **Normal-Stil:** Symboltext ohne Sheet, 20 Karten, 0 Fehler.
- **Sichtprüfung:** `shot_maedchen_pc.png`, `shot_buben_pc.png`, `shot_maedchen_handy.png`, `shot_buben_handy.png` unter `temp/memory-motive-2026-12-17/arbeit/` angesehen: Motive vollständig, mittig, unverzerrt. `memory-regeln.js` byte-gleich zur Sicherung; andere Spiele nicht verändert. Homepage- und GitHub-Kopie von `memory.html` sowie beiden PNGs byte-gleich.

**Restfehler/Hinweise:** Keine funktionalen Fehler beobachtet. Tests liefen lokal in Chromium (Desktop- und Touch-Emulation), nicht auf einem echten Smartphone. Die 192-px-Felder sind für Karten bis etwa 80 CSS-px bei DPR 2–3 ausgelegt.

## 17.12.2026 · Memory: Noch eine Runde, drei Bot-Stufen und Mindest-Sichtzeit

**Auftrag:** „Noch eine Runde“ sollte eine echte neue Partie starten (auch online für beide), die Bot-Stufen Leicht/Mittel/Schwer klar unterscheidbar machen und aufgedeckte Bot-Karten mindestens 1 s sichtbar halten, ohne dass Animationen, Netzwerktakte oder der nächste Zug das verkürzen. Vorher Sicherung außerhalb beider Projekte unter `temp/memory-fix-2026-12-17/` (Kopien aus Homepage und GitHub).

**Behoben/Neu:**
- **Noch eine Runde:** Nach Spielende startete lokal ein Klick auf „Noch eine Runde“ zwar eine neue Partie, ließ aber das Ergebnisblatt offen (Probe: `blattHidden:false`). `startePartie()` und der Knopf-Handler schließen jetzt das Blatt; Modus, Stufe und Brett bleiben erhalten, „Zum Start“ bleibt erreichbar. Online schickt der Knopf `memory:neu`; die vorhandene Brücke `BRUECKE_MEMORY` bildet das auf Server `reset` ab. `memoryAktion(reset)` legt nach `finished` für beide dieselbe neue Partie an: neue Kennung, neu gemischt, Punkte/Züge 0, gleiche Sitze/Namen/Brettgröße. Der Server lehnt Reset vor Spielende ab.
- **Bot-Stufen:** Lokaler JS-Bot (`memory.html`) und Server-Bot (`bot_memory.go`) nutzen dieselben Werte: Leicht `{merken:2, partner:25 %, paar:10 %, verw:30 %}`, Mittel `{7, 65 %, 55 %, 10 %}`, Schwer `{16, 97 %, 95 %, 0 %}` (`verw` = Vergessen/Verwechseln gemerkter Karten). Beschriftung „Normal“ heißt jetzt „Mittel“. Gefundene Karten werden aus dem Gedächtnis entfernt. Beide Bots entscheiden nur mit sichtbaren Karten und eigenem Gedächtnis; `memoryBotZufall` hasht keine verdeckten Kartenwerte mehr, und `memorySicht` liefert verdeckte Werte nicht mit.
- **Mindest-Sichtzeit:** `SICHT_MIN = 1450 ms` im lokalen Spiel (Karten-CSS-Flip 0,34 s → Vorderseite danach über 1 s vollständig sichtbar). Der lokale Bot deckt die zweite Karte erst nach Sichtzeit auf, ein Fehlpaar bleibt für beide Karten bis dahin offen; der nächste Zug beginnt erst nach dem Verdecken. Server: `memorySichtFrist = 1450 ms`, `memoryBotPause = 1500 ms`, `SichtBis` sperrt Flips mit 409 „Die Karten sind noch zu sehen.“; `sichtMs` wird mitgeliefert. Die Online-Seite hält die Anzeige lokal mindestens bis zum Ablauf, merkt sich währenddessen eintreffende Stände (`wartenderStand`), zeigt dasselbe Fehlpaar nicht erneut (`zuletztGezeigt`) und baut bei neuer Spielkennung neu auf. Smartphone nutzt dieselben Timer und Eingabepfade (Touch).
- **Tests ergänzt:** `bot_memory_test.go` Fake-Uhr + Tests für Sichtzeit/Sperre, Bot-Sichtzeit, Unabhängigkeit von verdeckten Karten, nur Gesehenes im Gedächtnis, Reset und Stufen; Browser-/Online-Testskripte und Berichte unter `temp/memory-fix-2026-12-17/`.

**Geprüft (17.12.2026):**
- **Go (`spiele/connector` und `spiele/connector-online`):** `gofmt`, `go vet ./...` 0; gezielte Tests `TestBotMemory*`, `TestMemorySichtzeitUndNaechsterZug`, `TestMemoryBotSichtzeit`, `TestMemoryBotKenntKeineVerdecktenKarten`, `TestMemoryBotMerktNurGesehenes`, `TestMemoryResetNeueRunde`, `TestMemoryVektorStimmt`, `TestSpielzuege`, `TestJedesAngeboteneSpielZuZweit` grün. Stufenvergleich (60 Partien je Stufe auf 10 Paaren gegen Gelegenheitsspieler 4 Karten/28 % Fehler): Leicht 0/60 Siege, 124/600 Paare; Mittel 42/60, 398/600; Schwer 58/60, 534/600. Gegen Gedächtnis-Gegner (10 Karten/12 % Fehler, 24 Partien): Leicht 0/24, 15/240 Paare; Mittel 8/24, 115/240; Schwer 21/24, 178/240. Gegen blindes Raten (4 Partien): Leicht 1 Sieg/1 Remis/2 Niederlagen, Mittel 4/4, Schwer 4/4.
- **Lokal (Chromium headless, `memory_local_test.js`, DOM-Klassenmessung 6 ms):** PC 1280×800: kürzeste offene Bot-Karte Leicht 1447,6 ms, Mittel 1448,9 ms, Schwer 1448,8 ms; erste Karte eines Paars 2903,7–2911,6 ms; kleinster Abstand zweier Bot-Aufdeckungen 1451,2 ms. Handy 390×844 Touch (Mittel): 1443,7 ms bzw. 2903,9 ms, Abstand 1451,1 ms; alle Werte > 1000 ms (Timer 1450 ms, Messjitter ±6 ms, CSS-Flip 0,34 s). Kein Querscrollen (`scrollWidth` = 390). „Noch eine Runde“: im Bot-Modus und „Zwei am Gerät“ Blatt zu, neue Partie aktiv, 0:0, 0 Züge, alle Karten zu, Modus/Stufe/Brett sowie Namen erhalten, „Zum Start“ zeigt Startbildschirm, erneutes Starten mit erhaltenen Einstellungen; 0 Fehler.
- **Lokale Stufen (`memory_local_stufen.js`, 6 Partien je Stufe auf 4×5 gegen simulierten Gelegenheitsspieler mit 4 Karten/25 % Fehler, echte Klicks):** Leicht 0/6 Siege, 16/60 Paare (26,7 %); Mittel 2/6, 31/60 (51,7 %); Schwer 6/6, 48/60 (80,0 %); 0 Fehler.
- **Online (Connector `127.0.0.1:8792`, zwei echte Clients: Anna PC/Maus 1280×800, Bert Handy/Touch 390×844, `memory_online_test.js`):** Start 16 Karten, Rollen Rot/Blau, gleiche Spielkennung. Fehlpaar Karten 0/1: Anzeige bei Anna 1679,2 ms / 1560,0 ms, bei Bert je 1565,7 ms; früher direkter Flip von Bert vor Ablauf: 409 „Die Karten sind noch zu sehen.“, dritte Karte blieb zu, Bert blieb gesperrt, beide Karten weiter sichtbar. Partie beendet 1:7 (Blatt bei Anna „Verloren“, bei Bert „Gewonnen“, „Noch eine Runde“/„Zum Start“). Klick auf „Noch eine Runde“ bei Anna: beide erhalten neue Kennung (`TG-F139…` → `TG-532E…`), aktiv, 0:0, 0 Züge, 16 Karten zu, Rollen/Namen gleich, Blätter zu; erste Karte im neuen Spiel bei beiden sichtbar (neuer Wert 1 statt vorher 7 an Feld 0). Bert tippt „Zum Start“: Startbildschirm sichtbar, Anna weiter im Spiel; 0 Seiten-/Konsolenfehler.
- **Mirror/Sync:** `connector-online` mit `sync.py --nur-kopieren` aktualisiert, `sync.py --pruefen` synchron (287 gemeinsame Dateien, 4 Online-Dateien); Homepage und GitHub byte-gleich für `memory.html`, `memory.go`, `bot_memory.go`, `bot_memory_test.go` (Connector und Connector-online) sowie `ENTWICKLUNGSSTAND.md`. Test-EXE gelöscht, Testserver gestoppt. Screenshots angesehen: `shot_handy_mittel.png`, `shot_online_ende_pc.png`, `shot_online_ende_handy.png`.

**Restfehler/Hinweise:** Keine funktionalen Fehler beobachtet. Online-Test lief nur lokal (Chromium, kein echtes WAN, kein echtes Smartphone); der Online-Modus ist für zwei Menschen ausgelegt, Server-Bots werden nur in Go-Tests geprüft, lokale Bot-Sichtzeit im Browser und Server-Sichtzeit mit fester Testuhr. Volle Go-Testsuite nicht ausgeführt (nur gezielte Tests). Die Stufenwerte streuen wegen zufälliger Bretter je Lauf; die dokumentierten Zahlen sind ein Lauf. Keine Commits/Pushes.

---

## 17.12.2026 · Bejeweled: Grafische Komplettaufwertung und Online-Duell

**Auftrag:** Das bisher einfache Bejeweled optisch und spielerisch aufwerten (Edelsteine, Spielfeld, Animationen, Partikel, Spezialsteine, Ketten, Auto-Mischen) und einen Zweispielermodus über den Connector ergänzen: getrennte Felder mit identischem, serverseitig festgelegtem Startbrett, gemeinsame Spielzeit, Live-Punkte, Gewinner/Unentschieden, Wiederverbindung. Vorher Sicherung außerhalb des Projekts unter `temp/bejeweled-online-2026-12-17/` (15 Dateien).

**Neu:**
- `spiele/bejeweled/bejeweled.html` vollständig neu aufgebaut (Canvas 520×520, 8×8, 6 Sorten):
  - **Edelsteine:** sechs eigene Formen (Tropfen, Dreieck, Kreis, Hexagon, Raute, Quadrat) mit eigener Farbe, Schliff, Glanzkanten, Lichtreflexen, Aderung und weichem Schatten; prozedural gezeichnete Sprites mit Lichtquelle oben links, klar unterscheidbar.
  - **Spielfeld:** dunkelgrüner Rahmen mit Goldkante und Eckornamenten, schimmernder Hintergrund, Zellfelder mit Tiefe; Auswahl gold umrandet mit pulsierendem Ring, gültige Tauschziele mit Vorschau; Kopfzeile mit Punkten/Fortschrittsbalken, Zeitbalken, Stufe, Kombo-Einblendung; Startbildschirm mit Edelsteinmotiv, Anleitung und Style-Farben.
  - **Effekte:** Verschiebe- und Rücktausch-Animationen, Zerplatzen mit Splittern, Funken, Lichtblitz und Schockwelle, Nachrutschen mit Fallbeschleunigung, Ketten-Texte („KOMBO ×N“), eigener Screen-Shake; eigene Texte/Effekte für Spezialkombinationen (FEUERSTERN!, SUPERNOVA!, HYPER-BLITZ!, REGENBOGEN-FLAMME!, REGENBOGEN-STERN!, DOPPEL-FLAMME!, KREUZ-STURM!). Zeitbasierte Animationen mit `dt`-Begrenzung (0,12 s).
  - **Mechanik:** 4er = Flammenstein (3×3), T/L = Sternstein (ganze Reihe + Spalte), 5er = Hyperstein (alle Steine der häufigsten Farbe); Spezialtausch löst Kombinationen aus. Punkte: 20 je Stein × Kaskade plus Boni (Flamme +60, Stern +100, Hyper +200); Kaskade ×2, ×3 … erhöht den Faktor. Stufe `1 + floor(punkte/1200)` erhöht im Solo das Tempo (bis 1,45×) und senkt den Zeitbonus je Stein (0,55 s → min. 0,12 s); ohne gültigen Zug mischt das Feld automatisch mit Hinweis.
  - **Bedienung/Stile:** Maus-Ziehen, Klick-Klick, Tipp-Tipp und Wischen; Doppel-Tipp hebt die Auswahl wieder auf; Eingaben während Animation/Pause/Ende gesperrt; Stile `normal`, `maedchen`, `buben` (Farben, Schrift, Hintergrund, Buttons). Seiten-API `window.Bejeweled` 2.1.0 (eingefroren): Aktionen `stand`, `tauschen`, `mischen`, `neu`, `weiter`, `start`; `pause`/`resume` nur Solo; `zustand`, `einstellungen`, `whenReady`, `startbildschirm`, `stop`; Fehlercodes u. a. `spiel-laeuft-nicht`, `aktion-nicht-erlaubt`, `unbekannter-stil`, `online-id-fehlt`.
- **Online-Server:** neu `spiele/connector/bejeweled.go` mit `/api/bejeweled` (Aktionen `create`, `join`, `start`, `sync`, `reset`, `leave`, GET-Stand), Status `invited`/`active`/`finished`. Start nur durch den Gastgeber bei besetztem Gast; `StartAt = jetzt + 1500 ms`, `EndeAt = StartAt + 60000 ms`, Gnade 1500 ms. Startbrett deterministisch aus dem serverseitigen Seed (Mulberry32), beide Spieler erhalten denselben Seed. Punkte kumulativ mit streng aufsteigender `seq`; der Server verwirft `seq <= gespeicherteSeq` (keine Doppelzählung) und begrenzt Zuwächse auf `20000 + 25000/s`. Ergebnis: `%s gewinnt mit X zu Y Punkten.` bzw. `Unentschieden – beide X Punkte.` Eintrag in `types.go`, `server.go`, `angebot.go`, `leave.go`, `umbenennen.go`, `lobby.go`; Tests in `bejeweled_test.go`, Tabellen-/Spielzüge-Tests angepasst.
- **Online-Seite/Brücke:** eigenes Spielfeld je Spieler, gemeinsame Uhr über Serverzeit + Offsets, Countdown 1,5 s vor Start, Gegnerpunkte live in eigener Leiste (eigener Punktestand gold hervorgehoben, Gegner mit Name/Punkten/Kombo/Spezial), Sync-Ereignis `bejeweled:sync` (sofort, Wiederholung 0,35 s, Heartbeat 1,6 s, im Warte-auf-Ergebnis 0,55 s), Plausibilitätsprüfung gegen die Spielzeit, Wiederverbindungs-Snapshot in `localStorage` (`bejeweled-online:<spielId>:<seed>:<startAt>`) für Brett, Spezialsteine, Punkte und Sequenz. Host sieht im Ergebnis „Neue Runde“ (`bejeweled:neu` → Server `reset`), Gast Hinweis „Der Gastgeber kann eine neue Runde starten.“; nach Reset Rückkehr in die Lobby. Connector: `BRUECKE_BEJEWELED` in `connector.html`, Frame-Load-`an()`, Takt-Stopp, `SPIEL_API_NAMEN`, Lobby-Start öffnet die Seite nach erfolgreichem Start; Register-Eintrag in `multiplayer-register.js`, Karte/Merkmal in `spiele.html`/`spieldaten.js`.

**Geprüft (17.12.2026, Chromium headless, lokaler Connector `127.0.0.1:8792`, Raum `TG-HALLE`, zwei echte Clients Anna 1280×800/Maus und Bert 390×844/Touch, `bejeweled_zwei.js`):**
- Lobby: beide Namen sichtbar, Host-Knopf „Spiel starten“ nur bei Anna, Bert ohne Startknopf; Status `invited`; Countdown bei beiden; gleicher Seed 549322571, gleiche `startAt`/`endeAt`, Dauer 60 s. Startbrett identisch, ohne Spezialsteine; Restzeitdifferenz 0,0035 s.
- Bedienung: Maus-Zug (0,1)→(1,1) +180 Punkte; Doppel-Tipp auf (0,0) wählt aus und hebt wieder auf (0 Züge, 0 Punkte); Tipp-Zug (0,1)→(1,1) +180 Punkte.
- Live-Sync: 30/30 Punkteänderungen von Anna kamen bei Bert an; Messung über Zustandsabfrage 1–6 ms (Maximum 6 ms); Berts DOM zeigte am Ende „4 220“ gegen Annas 4220, eigener Stand 180; Zeitdifferenz beider Clients 0,0025 s.
- 30 Züge Anna: 4 220 Punkte, beste Kombo ×3, Flammenstein gesehen; Kombotexte „KOMBO ×2“, „KOMBO ×3“, größter Punktsprung 420.
- Verbindungsabbruch/Wiederbeitritt: Bert-Frame neu geladen (314 ms) → Brett und Spezialsteine identisch, Punkte vorher/nachher 180, Restzeitverlust 0,257 s, Online-Modus wieder `ruhe`; nächster Zug +240 Punkte, bei Anna sichtbar.
- Spezialsteine/Ketten (Testbretter per Snapshot): 5er-Reihe erzeugt Hyperstein bei (1,5) (240 → 540 Punkte); Tausch des Hypersteins +380 Punkte, Hyperstein verschwunden. Flamme + Stern getauscht → „FEUERSTERN!“ und „KOMBO ×2“, +1 220 Punkte (920 → 2 140), bei Anna sichtbar.
- Spielende Runde 1: Anna 4 220 : Bert 2 140 → bei Anna „SIEG!“, bei Bert „NIEDERLAGE“, beide Namen/Punkte, „Anna gewinnt mit 4 220 zu 2 140 Punkten.“, Host-Knopf „Neue Runde“, Gast-Hinweis. Runde 2 über „Neue Runde“: neuer Seed, gleiches Startbrett, 4 identische Züge je Spieler (140/140, 400/400, 460/460, 640/640) → bei beiden „UNENTSCHIEDEN“, „Unentschieden – beide 640 Punkte.“, Host-Knopf, Gast-Hinweis.
- Fehler: 0 Seitenfehler, 0 Konsolenfehler bei beiden Clients. Screenshots angesehen: `shot_online_pc.png`, `shot_online_handy.png`, `shot_online_ende_pc.png`, `shot_online_ende_handy.png`, `shot_online_unentschieden_pc.png`.
- **Solo/Stile/API (`bejeweled_solo_stile.js`):** API 2.1.0, eingefroren, Fehlerfälle liefern die erwarteten Codes; `pause` friert die Zeit ein (59,7 s vor/nach 1,1 s), Aktionen/Pause während Pause abgelehnt, `resume` läuft weiter; `mischen`, `neu` (0 Punkte, 60 s), `weiter` vor Ende abgelehnt, `start` während des Spiels abgelehnt, `stop` zeigt Startbildschirm; `start({stil})` am Start ändert nur die Ansicht. Stile: `normal` dunkelgrün `rgb(15,43,35)`, `maedchen` hellrosa `rgb(255,250,253)`, `buben` dunkel `rgb(16,15,15)`; Starttafel je 374–464 px hoch, Startknopf sichtbar, kein Querscrollen; PC 1280×800 Canvas 520×520, Handy 390×844 Canvas 364×364, klein 320×568 Canvas 294×294; 0 Fehler. Screenshots angesehen: `shot_start_maedchen_pc.png`, `shot_start_buben_pc.png`, `shot_start_normal_handy.png`, `shot_spiel_normal_handy.png`.
- **Go:** in `spiele/connector` und `spiele/connector-online` `go vet ./...` 0; gezielte Tests `TestBejeweledDuellUeberDieRoute`, `TestSpieleverwaltungPasstZuGo`, `TestRegisterDecktAlleSpieleAb`, `TestJedesAngeboteneSpielZuZweit/bejeweled`, `TestSpielzuege`, `TestSpielTabellenVollstaendig` grün; `sync.py --nur-kopieren` und `sync.py --pruefen` (287 gemeinsame Dateien, 4 Online-Dateien) synchron.

**Restfehler/Hinweise:** Keine funktionalen Fehler beobachtet. Der Online-Test lief nur lokal (Chromium, keine echte WAN-Latenz, kein echtes Smartphone); die Startgleichheit ist über `seed`/`startAt`/`endeAt` und das Mulberry32-Verfahren abgesichert, die Fairness bei Verzögerung über gemeinsame Serverzeit, 1,5 s Gnade und `seq`-Prüfung. Nach dem simulierten Frame-Neuladen blieb in der Connector-Seitenleiste die Statuszeile „Verbindung unterbrochen – die Aktion wurde nicht gesendet.“ eines abgebrochenen Sync-POSTs stehen (bestehendes Connector-Verhalten, Spiel und Sync unbeeinflusst). Volle Testsuite `go test ./...` nicht ausgeführt (nur gezielte Tests). Keine Commits/Pushes.

---

---

## 17.12.2026 · Memory online: zwei Karten je Zug, Anzeige vor dem Wechsel

**Fehler:** Im Online-Modus wurde die zweite Karte nicht sichtbar: `memorySicht` (`spiele/connector/memory.go`) lieferte beim Fehlgriff nur die erste offene Karte; nach der zweiten Karte schloss der Server sofort beide, ohne den Wert der zweiten zu senden. Damit sah man nur eine aufgedeckte Karte; die gemeinsame Anzeige beider Karten und der Spielerwechsel danach fehlten.

**Behoben:** `memorySicht` markiert bei einem Fehlgriff beide Karten aus `Letzte` mit `zeige:true` und liefert ihren Wert (nur bei `status=active` und `treffer=false`). `memory.html` zeigt beide Karten 760 ms offen, sperrt währenddessen die Eingabe, schließt danach beide und zeigt dann den Serverhinweis („Kein Paar – X ist dran“). `klick` ignoriert bereits offene und gefundene Karten; ein Wächter (2,5 s) löst `gesendet` nach einer Absage. `zustand()` enthält `gesperrt`. Regeln, Solo-Modus und Bot-Logik sind unverändert.

**Geprüft (17.12.2026, lokaler Connector 8792, zwei echte Browser-Clients Anna/Bert):** 5 Züge auf 4×4 (16 Karten). Fehlgriff Zug 1 (Karten 0/1, Werte 2/1): beide Clients sahen beide Karten offen (`[0,1]`), danach zu, Wechsel zu Blau. Zug 2–4 abwechselnd Blau/Rot, gleiche Sicht. Paar Zug 5 (Karten 2/7, beide Wert 3): beide sahen `[2,7]`, beide als gefunden, Punkt Rot 1, Zug blieb Rot. Doppelklick auf Karte 0: 1 POST, `offen:[0]`, keine Doppelwertung. Zwischen erster und zweiter Karte: Gegneraktion `aktion-nicht-erlaubt`, 0 POSTs, Brett unverändert, Knöpfe gesperrt. Gefundene Karte erneut: `karte-nicht-verfuegbar`, 0 POSTs. Keine Konsolenfehler, keine abgelehnten POSTs. Lokal (Zwei am Gerät): Paar zählt, Doppelklick zählt nicht doppelt, Fehlgriff wechselt nach 760 ms zu Blau. Go-Tests `TestBotMemory*`, `TestMemoryVektor*`, `TestSpielTabellenVollstaendig`, `TestJedesAngeboteneSpielZuZweit/memory` in beiden Bäumen grün; `go vet ./...` 0; `sync.py --pruefen` synchron (285 gemeinsame Dateien). bytegleich in Homepage und GitHub, committet und gepusht.

---

## 17.12.2026 · Minensucher: Online zu zweit (gemeinsam / gegeneinander)

**Neu:** `spiele/connector/minensucher.go` und die Spiel-API `/api/minensucher` (auch in `connector-online`). Das Minenfeld wird genau einmal beim Eröffnen serverseitig erzeugt und an beide Spieler verteilt (9×9, 10 Minen; Stufen optional). Varianten: **Gemeinsam lösen** (ein Feld, ein Fortschritt, gemeinsame Bombe = verloren) und **Gegeneinander** (gleiches Feld, getrennte Kopien/Fortschritte, Gegnerfortschritt sichtbar; wer zuerst eine Mine trifft, verliert; beide innerhalb von 300 ms = unentschieden, `sieger:"draw"`). Aktionen: `create`, `join`, `start`, `variante` (nur vor dem Start, nur Gastgeber), `oeffnen`, `flagge`, `nachbarn`, `reset`; Schutz gegen doppelte Pakete über `X-Aktion`. Wiedereintritt behält Feld und Platz.

**Oberfläche:** `minesweeper.html` hat einen Online-Lobbybereich (beide Namen, Variantenauswahl, Start nur Gastgeber) und eine HUD-Leiste (Modus, beide Spieler mit Fortschritt/Balken, Status, „Neue Runde“); Online-Brett aus `offen`/`flaggen` und `minenFelder`; drei Grafikstile berücksichtigt. `connector.html` bindet Minensucher über `TGBruecke` an (Ereignisse `minensucher:oeffnen|flagge|nachbarn|variante|start|neu`), Register-Eintrag in `multiplayer-register.js`, Karte auf `spiele.html` mit Online-Kennzeichen, Merkmal in `spieldaten.js`. Einzelspieler unverändert.

**Geprüft:** `go vet ./...` 0; gezielte Go-Tests (`TestMinensucher*`, `TestSpieltabellenVollstaendig`, `TestRegisterDecktAlleSpieleAb`, `TestSpieleverwaltungPasstZuGo`, `TestJedesAngeboteneSpielZuZweit/minensucher`) in `connector` und `connector-online` grün; `sync.py --pruefen` synchron. **Zwei echte Browser-Clients (Playwright/Chromium, Port 8792):** Gemeinsam – gleiches Feld, Aufdecken geteilt (Fortschritt 54/54), Flagge geteilt, Mine = „gemeinsam verloren“ bei beiden, „Neue Runde“ mit neuem Feld. Gegeneinander – gleiches Feld, A-Fortschritt für B sichtbar, Felder getrennt (B sieht A-Feld nicht offen), B neu geladen → gleiches Feld und Fortschritt 1, B trifft Mine → „Du hast gewonnen!“ / „Namenloser 3 hat gewonnen.“, gleichzeitiger Minentreffer → „Unentschieden – beide gleichzeitig auf eine Mine getreten.“; 390 px ohne Querscrollen (`scrollWidth` 388). Einzelspieler (390×844): Start, sicheres erstes Feld, 81 Zellen, keine Online-Elemente. Keine Konsolenfehler. Keine Commits.

---

## 16.12.2026 · Gecko Runner: lange Landschaften mit weichen Übergängen

**Auftrag:** Wald, Wüste, Dschungel und Eis sollen deutlich länger bleiben und weich ineinander übergehen: Farben, Parallax-Ebenen, Boden, Vegetation und Hindernisse schrittweise austauschen, alte Elemente sichtbar lassen, neue nach und nach einblenden, glaubwürdige Zwischenstufen zeigen. Steuerung nur über die Laufstrecke; Tempo, Kollisionen, Seed und Online-Synchronisierung dürfen sich nicht ändern; beide Online-Spieler sehen dieselbe Landschaft; Test im Hochformat; bytegleich in Homepage/GitHub ablegen und committen/pushen.

**Neu:**
- `js/grafik.js`: Jedes Gebiet bleibt **1200 m** lang, danach folgt ein **240 m** langer Übergang (`BIOME_STRECKE=1200`, `BIOME_UEBERGANG=240`, `BIOME_BLOCK=1440`); Reihenfolge Wald → Wüste → Dschungel → Eis → Wald, volle Runde 5760 m. `biomeInfo(meter)` berechnet `index`, `next` und `blend` ausschließlich aus der Laufstrecke. Himmel, Sonne und Dunst mischen weich; Ferne, Mitte, Nähe und Wetter blenden die alte Landschaft zuerst aus (bis 72 % des Übergangs) und die neue ab 28 % ein; Bodenfarben und Bodenstrukturen blenden über. Zwischenstufen: lichter werdender Wald mit kahlen Stämmen, trockenen Büschen und sandigen Stellen; grünende Wüste mit jungen Palmen, Farnsprossen und Moosflecken; kühler Dschungel mit kahlen Ästen, Frost und ersten Schneeflächen; tauendes Eis mit kahlen Felsen und ersten Setzlingen. Steine, Stämme, Walzen und Pendel mischen ihre Farben samt Laub/Schnee-Details, niedrige und Duck-Hindernisse kreuzen ihre Formen weich. Münzen bleiben unverändert.
- `js/spiel.js`: `zeichneHindernis` bekommt `biome.next` und `biome.blend` übergeben; Tempo, Kollisionen, Streckenbau, Seed und Online-Sync sind unverändert.
- `README.md`: Gebietsfolge, Längen und Übergänge beschrieben, Messwerte und Prüfungen ergänzt.

**Geprüft (16.12.2026, Chromium headless, lokaler Connector auf 127.0.0.1:8917):**
- `landschaft-e2e.cjs`: **132 Prüfungen grün**, 0 unerwartete Konsolenfehler. Autopilot durch **5850 m** ohne Treffer: alle vier Gebiete (je 1200 m) und alle vier Übergänge (je 240 m) in Reihenfolge Wald → Wüste → Dschungel → Eis → Wald. Farbmessung über die Übergänge: Gesamtänderung Himmel 72–256, Mitte 112–251, Boden 154–358 RGB; maximale Rate 0,47–1,56 RGB/m (Himmel), 0,98–1,98 (Mitte), 0,87–2,69 (Boden); an den Grenzen 1439→1443 m, 2879→2883 m, 4319→4323 m, 5759→5763 m jeweils Δ ≤ 3,0 RGB. Hochformat 390 × 844: alle vier Übergänge und Gebiete erreicht, kein Querscrollen (390/390), Canvas 372 × 208 px. Zwei echte Connector-Clients im Rennen: gleicher Seed, in Wald→Wüste, Wüste, Wüste→Dschungel und Dschungel jeweils Δ Distanz 0,0 m und Δ RGB ≤ 0,17.
- `solo-e2e.cjs`: **63 Prüfungen grün**, 0 Konsolenfehler (Wald bis 660 m, Wüste ab 1440 m, Autopilot 1500 m ohne Treffer, 800 px/s, 390 × 844 und 320 × 568, `file://`).
- `collision-e2e.cjs`: 7/7 Hindernistypen tödlich; `figuren-e2e.cjs`: 46 Prüfungen grün; `online-e2e.cjs` und `online-tod-e2e.cjs` grün (Lobby, Start, Sync, Revanche, Reload/Resume, Distanz/Münzen/Gleichstand/Karenz).
- `node --check` für `js/grafik.js` und `js/spiel.js` grün; Go-Code in diesem Schritt unverändert.
- Angesehen: alle vier reinen Landschaften, Start/Mitte/Ende jedes Übergangs, Hochformat-Screenshots der Übergänge; alte Elemente bleiben sichtbar, neue kommen hinzu, keine abrupten Sprünge.

**Geändert:** `spiele/arcade/gecko-runner/js/grafik.js`, `js/spiel.js`, `README.md`, `ENTWICKLUNGSSTAND.md`, `PRUEFBERICHT-ANDROID.md`; bytegleich in Homepage und GitHub, committet und gepusht.

## 16.12.2026 · Gecko Runner: drei eigenständige Figuren mit Auswahl und Gegner-Geist

**Auftrag:** Gecko Runner um drei klar eigenständige, auswählbare Figuren (`normal`, `maedchen`, `buben`) erweitern: Vorschau vor Spielbeginn, eigene Gesichter/Silhouetten/Accessoires und Lauf-/Sprung-/Rutsch-/Trefferanimationen, Auswahl in Einzel- und Mehrspieler, Gegner-Geist in dessen Figur, Speicherung über `TGStil`, Online-Übertragung der Figuren; danach prüfen, bytegleich in Homepage/GitHub ablegen und committen/pushen.

**Neu:**
- `js/grafik.js`: `normal` bleibt die bisherige Gecko-Zeichnung. `maedchen` ist eine eigene Figur mit großem runden Kopf, großen freundlichen Augen mit Wimpern, rosa Wangen, Schleifchen, Rüschenröckchen und geschwungenem Schwanz mit Herzspitze; `buben` mit Kappe (verkehrt herum), Zackenkamm, markanten Augen, schrägen Brauen, frechem Grinsen, Sneakern, Armbändchen und Blitzschwanz. Eigene Lauf-, Sprung-, Rutsch- und Trefferposen; die Geist-Variante zeichnet Silhouette, Gesicht und Accessoire der gewählten Figur in der bisherigen Geistfarbe. Neue `zeichneVorschau` für kleine animierte Vorschauen (Lauf → Sprung → Rutsch), nur auf Start/Lobby gezeichnet.
- `gecko-runner.html`/`.css`: Figurenauswahl mit drei Vorschau-Karten im Startbildschirm und in der Online-Lobby, aktive Karte hervorgehoben; kompakt auf 390/320 px und im Querformat.
- `js/spiel.js`: Auswahl über `TGStil.setze`/`lokal`/`beiWechsel` (Speicher `tg-stil`), Fallback `localStorage`; `stilUebernehmen` aktualisiert Karten und meldet im Online-Rennen `onlineStil`; `onlineKonfigPruefen`/`onlineDatenAusKonfig`/`onlineStandVerarbeiten` führen `partnerStil` bzw. `partner.stil`; `zeichnePartnerGeist` nutzt die Figur des Gegners; `sendeSync`/`onlineTot` senden `stil`; `zustand().online.partner.stil` neu, `zustand()` weiter ohne `stil`.
- `gecko-runner-bruecke.js`: `partnerStil` an das Spiel, neuer Listener `onlineStil` → POST `stil`.
- `geckorunner.go` (beide Bäume): `stil` je Spieler in Fortschritt/Sitz/Eingabe, Aktion `stil`, `sync` übernimmt gültige Stile, `start`/`reset` behalten die Figuren; neue Go-Testprüfung `TestGeckoRunnerStil`.

**Geprüft (16.12.2026, Chromium headless, lokaler Connector auf 127.0.0.1:8917):**
- `figuren-e2e.cjs`: **46 Prüfungen grün**, 0 unerwartete Konsolenfehler. Je Figur Auswahl/Speicherung, animierte und unterschiedliche Vorschauen, Lauf/Sprung/Rutsch (Screenshots), tödliche Kollision, Einzelspieler-Ergebnis; Mobil 390 × 844 mit Touch-Sprung/-Rutschen; Mehrspieler mit zwei echten Connector-Clients (A Mädchen, B Buben): beide sehen eigene Figur und Gegner-Geist in der Figur des anderen, Lobby zeigt beide; Auswahl bleibt nach Neuladen erhalten.
- `solo-e2e.cjs`: **64 Prüfungen grün**, 0 Konsolenfehler (inkl. 390 × 844 und 320 × 568, `file://`).
- `online-e2e.cjs` und `online-tod-e2e.cjs` grün (Distanz, Münzen, Gleichstand, Karenz, Todesanimation, Revanche, Reload/Resume); `collision-e2e.cjs` 7/7 Hindernistypen tödlich.
- `node --check` für `grafik.js`, `spiel.js`, `gecko-runner-bruecke.js`; `go test -run TestGeckoRunner .` in `connector/` grün; `connector-online/` per `sync.py --nur-kopieren` gespiegelt.
- Angesehen: Startvorschauen aller drei Figuren (Desktop und Mobil), Lauf/Sprung/Rutsch von Mädchen und Buben, Mehrspieler-Screenshots mit beiden Geist-Figuren, normaler Gecko unverändert.

**Geändert:** `spiele/arcade/gecko-runner/gecko-runner.html`, `gecko-runner.css`, `js/grafik.js`, `js/spiel.js`, `README.md`, `spiele/gecko-runner-bruecke.js`, `spiele/connector/geckorunner.go`, `geckorunner_test.go` (gespiegelt nach `connector-online/`), `ENTWICKLUNGSSTAND.md`, `PRUEFBERICHT-ANDROID.md`; bytegleich in Homepage und GitHub, committet und gepusht.

## 16.12.2026 · Gecko Runner: Online-Tod-Test und Korrekturen

**Auftrag:** Online-Rennen mit zwei echten Connector-Clients bis zum echten Tod
beider Spieler testen; Distanz-/Münzen-Entscheidung, Gleichstand und Karenzzeit
prüfen und gefundene Fehler beheben.

**Geprüft:** `online-tod-e2e.cjs` mit zwei echten Connector-Clients (Chromium
headless, lokaler Connector): Distanz (149,1 m gegen 55,9 m, 15 ms Abstand,
`grund: "distanz"`), Münzen (250,5 m gleich, 21 zu 20, `grund: "muenzen"`),
Gleichstand (250,5 m und 21 Münzen, `grund: "gleichstand"`, `siegerId: ""`),
Karenzzeit (A tot bei 55,9 m, B lebt weiter; Ergebnis für B nach 931 ms, für A
nach 1069 ms, `grund: "ueberlebt"`) und beide tot mit 625 ms Abstand
(`grund: "ueberlebt"` für den später Gestorbenen). Alle Prüfungen grün, keine
unerwarteten Konsolenfehler (nur erwartete 404 vor `create` und 409 nach
Rundenende).

**Behoben:**
- `spiel.js`: Ein Online-Ergebnis, das während des eigenen Todessturzes
  eintrifft, wird bis zum Ende der 0,95-s-Animation gehalten und danach
  angezeigt (vorher wurde die Todesanimation abgeschnitten).
- `gecko-runner-bruecke.js`: Bei einem 409 auf `sync` holt die Brücke das
  Ergebnis sofort per GET, statt bis zum nächsten GET-Takt zu warten (das
  Karenz-Ergebnis kam dadurch bis zu ~650 ms später).

**Geändert:** `spiele/arcade/gecko-runner/js/spiel.js`,
`spiele/gecko-runner-bruecke.js`, `spiele/arcade/gecko-runner/README.md`,
`ENTWICKLUNGSSTAND.md`; bytegleich in Homepage und GitHub, nicht committet.

## 16.12.2026 · Gecko Runner: neues Arcade-Spiel mit Online-Rennen

**Auftrag:** Neues Arcade-Spiel **Gecko Runner** für die TrashyGecko-Spielhalle
bauen: 2D-Endless-Runner mit eigenem Gecko, vier Gebieten, Münzen, besonderen
Sammelobjekten, Schild/Magnet, Rekord-Geist, Tap-/Tastatursteuerung und einem
Online-Rennen für zwei Geräte über den Connector (gemeinsamer Seed, lokale
Physik, Server nur für Tisch/Startzeit/Fortschritt/Ergebnis). Dazu Spielhalle,
Multiplayer-Register, Connector, Android-Katalog, Tests und bytegleiche Ablage.

**Sicherung:** `arbeit/temp/gecko-runner-2026-12-16/vorher/` (19 Dateien) sowie
`/tmp/connector_before.html`.

**Neu:**
- `spiele/arcade/gecko-runner/` (`gecko-runner.html`, `gecko-runner.css`,
  `js/grafik.js`, `js/spiel.js`, `README.md`): komplett eigene Canvas-2D-Grafik
  (Gecko mit Lauf-/Sprung-/Rutsch-/Trefferanimation, vier Parallax-Gebiete Wald,
  Wüste, Dschungel, Eis, Münzen, Partikel) und WebAudio-Klänge/Musik. Drei Stile
  ausschließlich über `TGStil`/`start({stil})` (`normal`, `maedchen`, `buben`);
  kein eigener Stil-Schalter.
- Mechanik: automatisches Laufen, Sprung (Leertaste/↑/W), Ducken/Rutschen
  (↓/S, halten), große Touch-Tasten (105 × 105 px bei 390 px Breite); Springen
  funktioniert auch bei gehaltenem Ducken. Tempo `330 + min(470, 0,34·m)` px/s.
  Sieben Hindernistypen (`stein`, `stamm`, `niedrig`, `grube`, `duck`, `walze`,
  `pendel`), Kombinationen ab 150 m, faire erste fünf Muster. Münzen in
  mehreren Höhen, Goldgecko (+5), Schild (fängt einen Treffer ab) und Magnet
  (8 s). Vier Biome: Wald 0–280 m, Wüste 280–620 m, Dschungel 620–980 m, Eis ab
  980 m. Rekord mit Trace und zuschaltbarem transparentem Rekord-Geist,
  `localStorage` `gecko-runner-rekord-v1` und `gecko-runner-optionen-v1`.
- Schnittstelle 2.0: eingefrorenes `window.GeckoRunner` (Version `2.0.0`) mit
  `start`, `einstellungen`, `zustand` (ohne `stil`), `pause`, `resume`, `stop`,
  `aktion` (`sprung`, `ducken`, `pause`, `weiter`, `nochmal`, Online-Aktionen
  sowie Prüfaktionen `vorspulen`/`strecke`); Events `geckorunner:bereit|ende|
  pausiert|weiter` und `geckorunner:onlineSync|onlineTot|onlineAufgeben|
  onlineStarten|onlineNochmal|onlineVerlassen`.
- Online: `spiele/gecko-runner-bruecke.js` (nur bei `modus=online`) und
  `geckorunner.go` in `spiele/connector/` (gespiegelt nach `connector-online/`).
  Aktionen `create/join/start/sync/aufgeben/reset/leave`; `startAt = jetzt +
  1800 ms`; `sync` ~alle 100 ms; Tod wird festgehalten; bei Scheitern innerhalb
  450 ms entscheidet Distanz (Toleranz 0,049 m), dann Münzen, sonst Gleichstand;
  Karenz 850 ms für den Überlebenden; `aufgeben` sofort Sieg für den Gegner;
  `start` aus dem Ergebnis startet eine Revanche mit neuem Seed; Reload setzt
  per `resume` fort; `leave` führt zu `onlineWeg`.
- Einbindung: `spiele/connector/` (`types.go`, `server.go`, `angebot.go`,
  `leave.go`, `umbenennen.go`, `geckorunner.go`, Tests) und
  `spiele/multiplayer-register.js`; `connector.html` um Abfrage, Lobby-Hinweis
  und Skript-Tag ergänzt; `connector-online/` per `python sync.py --nur-kopieren`
  gespiegelt. `spieldaten.js` und `spiele.html` (Arcade-Karte, Zähler 28),
  `android/start/app.html` (94 Spiele / 64 mit mehreren).

**Geprüft (16.12.2026, Chromium headless, lokaler Connector auf 127.0.0.1):**
- Einzelspieler/Mobil/API: `temp/gecko-runner-2026-12-16/solo-e2e.cjs` mit
  **64 Prüfungen grün**, 0 Konsolenfehler: API-Vertrag, Start, Pause/Fortsetzen
  (P, Escape, Knopf, API), Tastatur, Touch bei 390 × 844 und 320 × 568
  (kein Querscrollen, Tasten 104–105 px, Touch-Ducken halten + Sprung), Rekord,
  Rekord-Geist, Optionen, drei Stile, `file://` ohne `/api/`-Aufrufe.
- Autopilot: **1015 m ohne Treffer** durch alle vier Biome; Tempo **675,1 px/s**
  bei 1015,3 m; 95 Münzen, 1 Goldgecko, 1 Schild; Strecke deterministisch, erste
  fünf Muster `stein,stamm,niedrig,grube,duck`, alle 7 Hindernistypen und Extras
  geplant; Hochformat-Overlays (Start/Pause/Lobby/Ergebnis) unter dem Kopf auf
  dem Handy lesbar statt auf 200 px beschnitten.
- Kollisionen: alle 7 Hindernistypen (`stein`, `stamm`, `niedrig`, `grube`,
  `duck`, `walze`, `pendel`) führen bei absichtlicher Berührung zum Tod
  (`collision-e2e.cjs`, 7/7).
- Online mit zwei echten Connector-Clients: Lobby, Start durch Host mit
  identischem Seed und identischer `strecke`, Sync in beide Richtungen,
  Aufgeben mit Sieg/Niederlage, Revanche mit neuem Seed, Rahmen-Reload mitten
  im Lauf mit `resume`, `onlineWeg` nach Verlassen von B. Die zwei erwarteten
  404-Antworten beim ersten GET vor `create` sind normal.
- Go: `go vet ./...` und `go test -count=1 ./...` in `connector/` (**62,5 s**) und
  `connector-online/` (**78,0 s**) grün.
- `python spiele/pruefe-spieldaten.py`: 34 Abweichungen / 6 Hinweise (vorher 35/6;
  eine Abweichung weniger durch die nachgezogene App-Zahl), keine neuen
  Abweichungen zu Gecko Runner; App-Zahlen 94/64 passen.

**Offen:** Ein Test auf einem echten Android-Telefon war auf diesem Rechner
nicht möglich; die Touch-Pfade sind mit echten Touch-/Pointer-Ereignissen in
Chromium geprüft.

## 16.12.2026 · Bop 'n Rumble: 24 Gegnertypen, Spezialmoves und Angriffe aus der Duckhaltung

**Auftrag:** Bop 'n Rumble um eigenständige Gegnertypen mit Spezialmoves und KI-Profilen erweitern sowie Angriffe aus der Duckhaltung ermöglichen, ohne die bestehenden Angriffe, Trefferzonen oder die Touch-Bedienung zu verschlechtern.

**Neu:**
- `js/grafik.js`: 24 Gegnertypen mit eigener Figur, eigenem Spezialmove (Vorbereitung, Hauptanimation, Trefferreaktion) und eigenen Posen für Hocke, geduckten Jab und geduckten Tritt; Arme und Handschuhe bleiben sauber von Kopf und Händen getrennt.
- `js/spiel.js`, `js/level.js`: eigene KI-Profile (Kombo, Ausweichen, Blocken, Kontern, Wut), Spezialmove mit Namensschild und Abklingzeit, Gegnerliste und neue Zustandsfelder; Ducken gedrückt halten und dabei Jab/Tritt auslösen – beide Angriffe bleiben in der Hocke, bis Ducken losgelassen wird, Reichweite je 6 px kürzer und flachere Trefferhöhe. Neue Test-/Demo-Aktionen `gegner` und `gegnerSpezial`, Ereignisse `bopnrumble:gegnerspezial` und `bopnrumble:gegneraktion`.
- `bop-n-rumble.html`/`.css` und `README.md`: Anpassungen an Bedienung, Gegnerbeschreibung und Prüfabschnitt.

**Geprüft (16.12.2026, Chromium headless, 127.0.0.1:8792):**
- `pruefe-tasten.js` (PC 1280 × 900): 67 Bilder, davon 0 ohne Duckhaltung, 28 Jab-, 24 Tritt-Bilder und 15 Pausen mit Duckhaltung; Loslassen richtet auf, normale Angriffe/Sprung danach grün, 0 Konsolenfehler.
- `pruefe-touch.js` (390 × 844, echte CDP-Touch-Events): 54 Bilder (14 Jab, 24 Tritt, 0 ohne Duckhaltung) und 70 Pointer-Bilder (28 Jab, 24 Tritt, 0 ohne Duckhaltung); kein Querscrollen (390/390), Tasten 56/64/56 px, 0 Fehler.
- `pruefe-treffer.js`: größter Trefferabstand stehend/geduckt Jab 104/98 px, Tritt 135/129 px (je 6 px kürzer geduckt); bei 60 px treffen alle vier Varianten; 0 Fehler.
- `pruefe-ablauf.js`: geduckte Angriffe ohne IK-Zielverfehlung, Start und Ende 0 px von der Hocke entfernt; Handschuhe–Kopf mind. 14,88 E, Handschuhe zueinander mind. 10,01 E; 0 Fehler.
- `node --check` für `js/grafik.js`, `js/level.js`, `js/spiel.js` grün.

**Geändert:** `spiele/arcade/bop-n-rumble/README.md`, `bop-n-rumble.css`, `bop-n-rumble.html`, `js/grafik.js`, `js/level.js`, `js/spiel.js`, `ENTWICKLUNGSSTAND.md`, `PRUEFBERICHT-ANDROID.md`; bytegleich in Homepage und GitHub, committet und gepusht.

## 16.12.2026 · Gecko Reborn: aufgeräumter Start, neuer Held, Gegnerverteilung und Aggro

**Auftrag:** Gecko Reborn mit klarem Startbildschirm und ausklappbaren Einstellungen, neuer Heldendarstellung mit acht Laufrichtungen und Trefferreaktion sowie geordneter Gegnerverteilung mit Sichtlinie und Leine versehen; Regeln, Stufen und Online-Schnittstelle bleiben unverändert.

**Neu:**
- `gecko-reborn.html`/`.css`: Startbildschirm zeigt nur `GECKO REBORN`, `SPIELEN` und `EINSTELLUNGEN`; die fünf Einstellungsgruppen (Modus, Stufe, Stil, Begleiter, Handy-Steuerung) liegen im standardmäßig versteckten Panel `#startEinstellungen`, das per Knopf öffnet und per FERTIG, Escape oder Klick auf den Schleier schließt.
- `js/grafik.js`: `zeichneHeld` als prozedurale Pseudo-3D-Figur mit acht Laufrichtungen, Vorder-/Rück-/Seitenansicht, schwingendem Schwanz, Schal, Laufzyklus, Angriffsphasen, Aufladen und Schwungbogen; Gegner mit Treffer-Squash, Rotation und Hop.
- `js/spiel.js`: Panelsteuerung und Treffer-/Laufwinkel; 18 Gegnerarten mit eigener Wahrnehmung (225–365 px), Sichtlinie gegen feste Hindernisse, Leine (1,5 × Radius), Heimkehr nach Verlust; `GEGNER_AUFBAU` mit 8–11 Abschnitten je Gebiet, Gruppen von 1–4 Gegnern, reinen Artabschnitten, gezielten Mischungen und 2–4 Nebenbereichen; Mengenskalierung über die Stufe, Elite im letzten Abschnitt; Testoption `start({gebiet: 0..5})` und erweiterte `umgebung`-Angaben.

**Geprüft (16.12.2026, Chromium headless, 127.0.0.1:8792):**
- `pruefe-umbau.js`: Start auf PC 1280 × 800 und Mobil 390 × 844 mit exakt 34 Zeichen sichtbarem Text, verstecktem Panel, allen fünf Gruppen (2/3/3/4/2 Knöpfe), keinem Querscrollen (1280/1280, 390/390), Panel öffnet und schließt per FERTIG/Escape/Schleier, SPIELEN startet, Touch auf Mobil sichtbar; alle 8 Laufrichtungen passen, Gegner-Treffer bestätigt (`pilz`, getroffen); 0 Konsolen-/Seitenfehler.
- `pruefe-verteilung.js`: 0 Fehler; Gegnerzahlen Normal 23/27/29/30/32/33, Gemütlich 14→18, Herausfordernd 32→48; Startabstand 492–552 px gegen größten Wahrnehmungsradius 360–395 px; 8–11 Abschnitte, höchstens 4 Gegner je Abschnitt, letzter Abschnitt mit Elite.
- `pruefe-aggro.js`: 0 Start-Aggro in allen sechs Gebieten; erster Aggro erst innerhalb des eigenen Radius (209–291 px) und nur im eigenen Abschnitt; Verlieren und Heimkehr in allen sechs Gebieten nachgewiesen, blockierte Sichtlinien belegt; 0 Fehler.
- `pruefe-bot.js` (Gebiete 0–5): alle sechs Gebiete per Bot erreicht, kein Tod; Kills 19/23/24/26/26/27 bei Schwellen 8/10/0/12/13/14; 0 Fehler.
- `node --check` für `js/grafik.js` und `js/spiel.js` grün.

**Geändert:** `spiele/arcade/gecko-reborn/gecko-reborn.css`, `gecko-reborn.html`, `js/grafik.js`, `js/spiel.js`, `ENTWICKLUNGSSTAND.md`, `PRUEFBERICHT-ANDROID.md`; bytegleich in Homepage und GitHub, committet und gepusht.

## 16.12.2026 · Chicago: Regeln und Bedienung für Anfänger überarbeitet

**Auftrag:** Das Würfelspiel Chicago (`spiele/brettspiele/chicago/chicago.html`) so
überarbeiten, dass absolute Anfänger Ziel, Regeln, Punkte und Bedienung ohne
Vorkenntnisse verstehen – am PC und auf dem Smartphone.

**Sicherung:** `arbeit/temp/chicago-ueberarbeitung-2026-12-16/vorher/`
(`chicago.html`, `chicago-regeln.js`, `chicago-vektor.json`, beide `connector.html`,
`chicago.go` und `bot_chicago.go`). Geändert wurde nur `chicago.html`; Regelwerk
(`chicago-regeln.js`), Go-Server, Connector und Schnittstelle 2.0 blieben unverändert.

**Was neu ist:**
- **Regelvariante bleibt:** bayerisches Chicago mit Bierfilzen (3 Würfel, bis 3
  Würfe, 1 = 100, 6 = 60, „Mit ist Shit“, Chic, Sechser drehen, Phase 1/2). Die Texte
  erklären die tatsächlich implementierte Fassung: Gleichstand reicht nicht, der
  frühere Wurf ist besser; tief ist, wer zuletzt den Bestwert nicht überbietet; Chic
  entfernt nur die **eigenen** Bierfilze.
- **Start:** kurzes Ziel und Punkte in einfachen Sätzen, „Gegen Computer“ statt „Bots“,
  eigener Grafikstil-Schalter entfernt (Stil kommt weiterhin über `TGStil` bzw.
  `start({stil})`). Regeln als kurze, einfache Liste.
- **Tisch:** dynamischer Hinweis statt roher Servernotiz. Er nennt nach jedem Wurf die
  Punktrechnung (z. B. `1 + 6 + 4 = 100 + 60 + 4 = 164 Punkte`), ob der Bestwert
  überboten ist, was Gleichstand bedeutet, wie viele Würfe übrig sind, was der
  Vorleger festlegt und was als Nächstes zu tun ist. Die Spielerliste zeigt in der
  Zeile „Vorne“, wer gerade führt.
- **Knöpfe:** „LIEGEN LASSEN“ entfällt. Der Hauptknopf heißt je nach Situation
  „WÜRFELN“, „NOCHMAL WÜRFELN“, „AUSWAHL BEHALTEN (n)“ oder „MIT n WÜRFELN
  WEITERWÜRFELN“ und führt keine Aktion mehr aus, die der Auswahl widerspricht.
  „WEITERGEBEN“ zeigt die Summe, „SECHSEN DREHEN“ beschreibt die Umwandlung. Nach dem
  Drehen sind die Einsen automatisch ausgewählt, damit niemand die umgewandelten
  Würfel versehentlich neu wirft.
- **Ablauf:** lokale Rundenblätter kündigen den Wechsel zu Phase 2 an („Phase 2
  starten“); das endgültige Endblatt erscheint lokal ohne unnötigen Zwischenklick.
  Gewinner grün, Verlierer rot. Die Online-Lobby beschriftet den Gastgeber als
  „Gastgeber“ statt „Gast“.
- **Mobil:** Startknöpfe 48 px, Spielknöpfe 50 px, Rund-/Auswahlknöpfe 48 px,
  Regeln- und Blattknöpfe mindestens 48 px; auf 320 × 568 überdeckt der Ton-Schalter
  den Startknopf nicht mehr.

**Geprüft (Chromium, echter Seitenaufruf über den lokalen HTTP-Server):**
- `arbeit/temp/chicago_gesamt_test.js`: **144 Prüfungen, 0 Fehler**, 0 Seitenfehler in
  allen Durchläufen. Abgedeckt: Start und Einrichtung (2–6 Spieler, Zählergrenzen),
  Regeln-Blatt, Wurf, Auswahl umschalten, Behalten, Weiterwürfeln, Weitergeben,
  Gleichstand, „tief“, Runden- und Spielerwechsel, Phase 1 → 2, 3 Sechser drehen,
  2 Sechser drehen, Chic, automatisches Abgeben, Direkt-Endstand, „Nochmal spielen“,
  Pause/Fortsetzen, ungültige API-Aufrufe, Online-Lobby, Online-Events (`wurf`,
  `halten`, `weitergeben`, `drehen`, `weiter`, `neu`), Wartezustand und Endblatt.
- Eine Bot-Runde mit 2 Computern bis zum Rundenblatt lief ohne Fehler; in der Bot-Zeit
  zeigt der Hinweis „… (Computer) ist dran und würfelt … Bitte warten.“ und sperrt die
  Knöpfe.
- Layout bei 320 × 568, 390 × 844 und 1280 × 800 jeweils ohne Querscrollen; 390 × 844:
  Startseite 844 px hoch, „SPIELEN“ endet bei 580 px; 320 × 568: Startseite 771 px,
  Kernknöpfe im Spiel 50 px; PC: Würfelreihe 390 px breit.
- `node --check` des Inline-Skripts grün; `go test -run Chicago ./...` in
  `spiele/connector` und `spiele/connector-online` grün; `python sync.py --pruefen`
  in beiden Ablagen synchron. Beide `chicago.html` bytegleich: 85.182 B, SHA-256
  `651d9258f37c0663ee5d8acd58832efe59f3ed836c4314af66f842c6a93d0245`.
- Bilder: `arbeit/temp/chicago-test-ende.png`, `chicago-test-phase2.png`,
  `chicago-test-regeln.png`, `chicago-test-layout-320.png`,
  `chicago-test-layout-pc.png`, `chicago-start-320-neu.png`.

**Grenze:** Kein echtes Telefon und kein echter zweiter Online-Server; Online wurde mit
gestubbtem Spielstand und Event-Protokoll geprüft, die Go-Regeltests laufen unverändert.
Commit und Push auf `main` erfolgen über die GitHub-Ablage; die Homepage-Ablage bleibt
mit ihr bytegleich.

---

## 14.12.2026 · Mädchen-Stil im Connector: warmes Rosé statt fast Weiß

**Ursache:** Die hellen Connector-Flächen hingen an zwei Paletten: `--c-*` in
`connector.html` und `--tg-*` in `design.css` (nur `body.connector-seite`).
Beide standen fast auf Weiß (`#fff8fdf5`, `#ffeef7`, `#ffe0ef`). Der Chat lag
auf `#ffeef7` und wirkte neben dem kräftigen Pink wie eine leere weiße Fläche.

**Jetzt (nur Mädchen):** Eine Palette in `connector.html`; die `--tg-*`-Namen
zeigen im Connector per Alias-Block auf die `--c-*`-Werte, damit `design.css`
keine zweite Rosé-Palette braucht. Ränder und Flächen:

| Fläche | vorher | jetzt |
|---|---|---|
| Hauptfläche (`section`, Karten) | `#fff8fdf5` | `#f5e8ef` |
| Chat | `#ffeef7` | `#f0dfe9` |
| Nachricht (neu als Karte) | transparent | `#faeff4` |
| Eingabefelder | `#ffe0ef`/`#ffeef7` | `#f8edf3` |
| Bereichskopf, Dialogflächen | `#ffe0ef` | `#ead4e0` |
| Rahmen | `#e598c2` | `#e5c8d7` |
| leise Schrift | `#8b5f7c` | `#7d4f6d` |
| Akzent | `#a8326e` | `#9e2a65` |
| „Verbunden“-Text | `#35b95f` | `#176a33` |

Das kräftige Rosa bleibt Grundfarbe (Seitenverlauf unverändert) und die
Knöpfe behalten ihren Pinkverlauf. Neue Eingabefarbe `--c-eingabe`; in
`design.css` lesen die drei Eingaberegeln `var(--tg-eingabe, …)`, damit Buben
und die Spieleübersicht unverändert bleiben. Die Nachrichten liegen im Chat
als helle Rosé-Karten, die farbigen Tonstreifen links bleiben.

**Gemessen (Chromium, 1280 × 900 und 390 × 844, lokal Port 8790):**
Chat-Text 12,68 : 1, Zeit 5,12 : 1, Willkommenskarte 6,30 : 1, heller Knopf
5,53 : 1, „Verbunden“ 5,22 : 1. Kein Querscrollen bei 320, 390, 768 und
1024 px (`scrollWidth` = Fensterbreite). Klassisch und Buben liefern weiter
ihre alten Werte (z. B. Chat `#0f3128` bzw. `#0e0f10`, Karte `#0f3128` bzw.
`#0e0f10`). Smiley-Panel und Namens-Dialog geprüft; 0 Seitenfehler.

**Geändert:** `spiele/connector/connector.html` (per `sync.py` auch in
`connector-online`) und `spiele/design.css`, beide Ablagen byte-gleich;
`sync.py --pruefen` in beiden Ablagen synchron (281 Dateien).
**Sicherung:** `arbeit/temp/maedchen-rose-2026-12-14/` (sechs Dateien),
Bilder `maedchen-vorher-*`, `maedchen-final-*`, `maedchen-smiley.png`,
`maedchen-dialog.png`.
**Grenzen:** Nur Chromium mit Handy-Ansicht, kein echtes Telefon; keine lange
Chat-Sitzung, kein Durchspielen. Kein Commit, keine Veröffentlichung.

## 14.12.2026 · Gecko Reborn: drei neue Gebiete, sechs Level (2.3.0)

**Neu:** Nach dem Wurzelthron geht der Lauf weiter – Kristallhöhlen,
Versunkene Ruinen, Sturmklippen. Die alten drei Gebiete und ihre Wächter sind
unverändert (nur der Tor-Text des Wurzelthrons zeigt jetzt nach Osten).

- **Wege:** 5065 / 5354 / 5086 px, je 16–17 Stützpunkte, in x steigend.
  Flächen 2800 × 1700, 3000 × 1800, 3200 × 1600.
- **Hindernisse:** dieselben fünf Gruppen (Engstelle, Kampfplatz, Ruine,
  zweite Engstelle, Tor), aber je Gebiet aus Kristall, Säule oder Fels. Neu ist
  `abstandZumWeg`: Objekte werden gegen die ganze Weglinie geprüft, nicht nur
  gegen `wegMitte(x)` – sonst landeten bei den Kehren Steine mitten auf dem Weg.
- **Gegner:** acht Abschnitte, 14 / 14 / 15 (Gemütlich), 17 / 17 / 18 (Normal),
  21 / 22 / 22 (Herausfordernd). Erster Gegner bei 506 / 535 / 509 px, letzter
  bei 4238 / 4184 / 4303 px. Elite 3 / 3 / 5 (Gemütlich), nur in der zweiten
  Hälfte. Zehn neue Typen mit eigenen Werten und Bildern.
- **Wasser (Ruinen):** fünf Becken auf dem Weg, Tempo 58 % (89 statt 154 px/s).
- **Wind (Klippen):** vier Felder, 54 px/s Schub quer zum Weg.
- **Wächter:** Kristallwächter (981 HP), Tempelwächter (1246), Sturmriese
  (1561, Gemütlich). Eigene Formen (`bossForm`), der Kristallwächter
  schleudert nach dem Schlag acht Splitter, Tempelwächter und Sturmriese rufen
  Verstärkung.
- **Abschluss:** nach dem Sturmriesen „Sechs Gebiete frei“ mit allen sechs
  Namen und „6 / 6 Gebiete“; HUD, Startbildschirm und README nennen sechs
  Gebiete.

**Geprüft (Chromium, 390 × 844, echter Seitenaufruf):**
- Ganzer Lauf der neuen Gebiete: 12 / 13 / 14 Kills, alle drei Wächter besiegt,
  Übergänge 4 → 5 → 6, Endsieg (`Sieg true`, Phase `ergebnis`), keine
  Seitenfehler. Die alten drei Gebiete liefen im selben Test bis zum Übergang
  in die Kristallhöhlen.
- Host/Gast mit gleichem Seed: Gast baut die Welt des Hosts exakt nach –
  14/14 bzw. 15/15 Gegner, 0 abweichende Positionen, 0 fehlende Objekte.
- Kollision: Figur stoppt 23 px vor einem Kristall (r 15 + 8) und gleitet
  seitlich vorbei, kein Hängenbleiben.
- Bildrate mit 22 Gegnern: 60,1 fps, mit 8-facher CPU-Drosselung 36,9 fps,
  kein Querscrollen bei 390 px.
- Objekte näher als 76 px am Weg: 0 in allen drei Gebieten.

**Wächterarenen (nachgezogen):** Die drei Plattformen haben jetzt Gelände –
Kristallhöhlen: Bodenfugen, Risse, Kristallstelen mit Leuchthof, zwei
gebrochene Pfeiler, Geröll und Splitter; Ruinen: zwei Stufen, Plattenfugen,
Moos, umgestürzte Säulentrommeln, Altar mit Ranken, Pfützen und Grasbüschel;
Sturmklippen: Felsrisse, Grasnarben, hohe und geneigte Steine, Findlinge,
Treibholz, Pfützen und Windböen. Nur `js/grafik.js` geändert, Radius, Wege,
Kollisionen und Kämpfe unverändert.
**Alle drei Stile geprüft** (je Gebiet ein Bild bei 390 × 844). Zwei Farben
passten im Buben-Stil nicht und sind jetzt eigene Arenafarben: die Windböen
und der Innenring der Klippen waren rot (`#ff5560`, wirkte wie eine
Gefahrenlinie) und sind kühl (`#9fe8ff`); das Moos der Ruinen war auf der
hellen Platte fast unsichtbar (`#3f6a3a`) und ist dort heller (`#6fae52`).
Mädchen und Klassisch bleiben bei ihren bisherigen Tönen.

**Grenzen:** Kein echtes Android-Gerät. Die Wächterkämpfe liefen mit vollem
Test-Spielstand (Talente und Schmiede max). Kein Commit, keine
Veröffentlichung.

## 14.12.2026 · Gecko Reborn: längere Wege, verteilte Gegner

**Vorher:** Drei Gebiete mit fast geradem Weg (Flüsterwald rund 1.800 px,
Glutschlucht 2.600 px, Wurzelthron 1.600 px). Die Gegner wurden zufällig über
die Fläche verteilt und lagen dadurch teils am Start oder weit ab vom Weg.

**Jetzt:**
- Wege als lange Bögen: Flüsterwald **4.151 px** (2,3×), Glutschlucht
  **5.132 px** (2,0×), Wurzelthron **2.763 px** (1,7×). Flüsterwald zeichnet
  den Weg jetzt aus `welt.wegPunkte` statt aus einer zweiten, festen Liste.
- Fünf Hindernisgruppen je Gebiet (Engstelle, Kampfplatz, Ruine, zweite
  Engstelle, Tor aus zwei Steinen). Sie liegen seitlich des Wegs und werden
  vor den Bäumen gesetzt, damit die Reihen frei bleiben.
- Gegner in acht Wegabschnitten mit fester Verteilung (vorn wenig, hinten
  mehr). Erster Gegner im Flüsterwald bei 412 px, letzter bei 3.736 px (90 %
  des Wegs); je Abschnitt mindestens einer. Elite-Gegner nur im letzten
  Drittel, im letzten Abschnitt fest einer. Mindestabstand 105 px, 300 px
  Abstand zum Start, 220 px zur Arena, keine Lava, keine Bäume.
- Gegnerzahl: 12/13/13 (Gemütlich), 15/17/17 (Normal), 19/21/21
  (Herausfordernd); höchstens 22 gleichzeitig.
- Tor und Wächter unverändert: Sperre bei x = 1.840 bzw. 2.160, Schwelle
  8 bzw. 10 Kills; danach Wächter, Tor, nächstes Gebiet.

**Geprüft (Chromium, 390 × 844 und 800 × 600; Host/Gast mit Seed 4.242):**
- Ganzer Lauf durch alle drei Gebiete mit Kämpfen, beiden Wächtern und beiden
  Übergängen (Flüsterwald → Glutschlucht → Wurzelthron); Endboss aktiv.
- Sperre hält bei x = 1.840 ohne Kills; Stein blockiert (Endabstand 29 px bei
  Kollision 15,9 px, kein Durchdringen).
- Host und Gast: 12 Gegner im Snapshot des Hosts, im Gast exakt dieselben
  Positionen; 90 Objekte im Gast alle beim Host vorhanden.
- Bildrate 60,3 fps; mit 8-facher CPU-Drosselung 33,8 fps, die Qualitätsregel
  greift weiter.
- Keine Seitenfehler.

**Grenzen:** Kein echtes Android-Gerät; die Wächterkämpfe liefen mit vollem
Test-Spielstand (Talente und Schmiede max). Kein Commit, keine
Veröffentlichung.

## 14.12.2026 · Verbindliche Sync-Sperre vor jeder Veröffentlichung

**Neu:** `werkzeuge/veroeffentlichen.py` in `Documents\arbeit` ist der zentrale
Veröffentlichungsbefehl; einen solchen gab es vorher nicht. Er baut nur auf
vorhandenen Teilen auf: `sync.py --pruefen`, `sync.py --nur-kopieren` und den
Vergleichsregeln aus `werkzeuge/stand_pruefen.py`.

**Ablauf der Sperre (immer, in beiden Ablagen):**

1. `python sync.py --pruefen` in `spiele/connector-online` – fehlende und
   abweichende gemeinsame Dateien werden mit Namen gemeldet, dazu Zeitstempel
   und letzter Commit je Datei in `connector` und `connector-online`.
2. `go vet ./...` und drei Builds je Ablage: `connector` (Windows),
   `connector-online` (Windows) und `connector-online` für Linux/amd64 (das
   baut Render im Dockerfile).
3. `go test ./... -count=1` in beiden Fassungen beider Ablagen; der volle
   Ausdruck wird unter `arbeit/temp/veroeffentlichen-tests/` abgelegt.
4. Vergleich Homepage ↔ GitHub (nur Information; gespiegelt wird im
   Veröffentlichungsschritt).

Schon ein Fehler bricht ab, bevor etwas committet oder gepusht wird.

**Modi:** ohne Argument nur die Sperre (`--pruefen`), `--veroeffentlichen`
spiegelt Homepage → GitHub, committet, pusht auf `main` und vergleicht danach
die ausgelieferten Bytes von Pages und Render, `--synchronisieren` zeigt erst
den Befund und kopiert dann über `sync.py --nur-kopieren`. Ist eine
Online-Datei neuer als ihre Quelle, stoppt `--synchronisieren` mit
„KONFLIKT“ und kopiert nichts.

**GitHub Actions:** neu `.github/workflows/connector-sync.yml` (beide Ablagen
byte-gleich). Bei jedem Push auf `main` und jedem Pull Request: dieselbe
`sync.py --pruefen`, `go vet` und die drei Builds. Eine Teststufe gibt es dort
bewusst nicht: die Go-Testdateien liegen per `spiele/.gitignore` nicht im Repo,
ein `go test ./...` meldete nur „no test files“ und täuschte eine Prüfung vor.
Die vollen Tests laufen lokal in der Sperre.

**Tests der Sperre** (alle in `arbeit/temp/veroeffentlichungs-sperre/`):

| Fall | Aufbau | Ergebnis |
|---|---|---|
| Fehlende Datei | `b.go` nur in `connector` | Exit 1, „fehlt in connector-online: b.go“, nichts committet |
| Geänderte Datei | `a.go` ein Byte anders | Exit 1, „weicht ab: a.go“, nichts committet |
| Roter Go-Test | absichtlich fehlschlagender Test in beiden Fassungen | Exit 1, „FAIL … go test … (connector, 1,0 s)“ |
| Konflikt | Online-Datei neuer als Quelle | Exit 1, „KONFLIKT … es wurde nichts kopiert“ |
| Erfolg (echter Stand) | beide Ablagen, nichts geändert | Exit 0; `sync.py`: 281 gemeinsame Dateien synchron; Tests: `connector` 93,7 s, `connector-online` 84,0 s (Homepage), 62,7 s / 72,4 s (GitHub) |
| Erfolg (Probelauf) | kleiner Sandkasten mit lokalem Bare-Repository | Exit 0; gespiegelt, Commit `6dab152`, Push angekommen, Live-Prüfung mit `--ohne-live` übersprungen |

**Erster echter Lauf:** 14:17 Uhr rot in `connector-online` nach 60,5 s (einer
der bekannten Zufallstests). Der Wiederholungslauf derselben Suite allein war
grün (69,9 s), der zweite volle Lauf ebenfalls. Der Befehl bricht bei einem
roten Lauf ab; die Fehlerzeilen stehen jetzt vor den Serverprotokollen.

**Grenzen:** Nichts wurde committet, gepusht oder veröffentlicht; der echte
Push- und Live-Weg (`--veroeffentlichen` ohne `--ohne-live`) ist deshalb nicht
gelaufen. GitHub Actions ist lokal angelegt, aber noch nicht auf GitHub
gelaufen. Der Workflow kann Pages und Render nicht selbst stoppen (beide
bauen aus dem Branch, nicht aus dem Workflow); die Sperre sitzt vor dem Push.
Die Go-Testdateien sind per `spiele/.gitignore` nicht im Repo – in Actions
laufen deshalb nur `go vet`, die Builds und die vorhandenen Tests, die vollen
Tests laufen lokal in der Sperre. Ein voller Lauf dauert rund sechs Minuten.

## 14.12.2026 · Veröffentlichung: zwei Ursachen für die alte Online-Fassung

**Ursache 1 – nicht veröffentlicht:** `main` lag einen Commit vor `origin/main` (`60f1af5`),
und 13 Spieldateien waren nicht committet. Pages und Render bauten deshalb `cf1317d`
vom 14.12. 08:48 UTC.

**Ursache 2 – nicht gespiegelt:** `spiele/connector-online` war seit dem 13.12. nicht mehr
über `sync.py` nachgezogen (`--pruefen`: 2 Dateien fehlten, 9 wichen ab, darunter `sitzung.go`,
`server.go`, `leave.go`, `types.go`, `protokoll.go` und `connector.html`). Render fehlten
damit die Wiederverbindung (`platzZurueck`, Aufruf in `server.go`), der Chat-Zeitpunkt für die
Zehn-Minuten-Regel und die neue Liste „Laufende Partien“.

**Behoben:** `python sync.py --nur-kopieren`, danach `go vet` und `go test ./...` in
`connector-online` grün (64,7 s). Gesichert vorher unter `arbeit/temp/veroeff-pruef/`.
Commit `a8877a3`, Push auf `main`; beide Ablagen stehen auf diesem Commit.

**Geprüft (14.12., nach dem Deploy):** Pages-Build `a8877a3` erfolgreich; Render meldet
`gebaut: 2026-12-14T11:50:29Z`. Ausgeliefert und byte-gleich mit der Arbeitskopie: `rahmen.js`,
`stil.css`, `der-turm.js`, `teure-sieben.js`, `wuerfelpoker.js`, `pig.html`, `shipcrew.html`,
`zehntausend.html` (Pages und Render) sowie `/connector`. Schon vorher live und gleich:
Gecko Reborn, Gecko Volley, Gecko Wars, Dingbat (`app/index.js`).

Live in Chromium (1280 × 900): Bot-Stufen **3** bei `teure-sieben`, `wuerfelpoker`,
`unter-oder-ueber`, **keine** bei `der-turm`; 10.000 mit `#risikoText` und `#sichernKnopf`;
keine Seitenfehler. Live-API: Chatzeile trägt `ts` (Zehn-Minuten-Regel), `/api/zustand`
liefert das Feld `spiele`.

**Grenzen:** Render nur über die öffentliche Adresse geprüft, keine zwei Browser am selben
Tisch, kein echtes Handy. Der Dienst schläft im Free-Plan nach 15 Minuten ohne Anfrage ein.

## 14.12.2026 · Connector: Spielstatus entfernt, „Laufende Partien“ wieder gefüllt

**Was entfernt wurde:** In `spiele/connector-online/connector.html` stand noch der Block
„Spielstatus“ (Überschrift, Kasten `#game-status` samt CSS) mit der Statusmaschine
`statusMerken`, `statusAnzeigen`, `statusAbgelegt`, `statusZuMerken`, `statusEintragSchliessen`
und der Zuschauerzeile `zuschauerStatus` („Anna spielt gerade Kniffel.“). In der Arbeitskopie
`spiele/connector/connector.html` war das schon weg (`tttStatus(){}`, `addStatusButton` nur noch
für Startknöpfe). Jetzt sind beide Fassungen gleich: keine Statuszeile, keine Zuschauerzeile,
kein eigener Kasten; `tttStatus(){}` nimmt die Meldungen der Spiele nur noch entgegen.

**Warum:** Der Kasten zeigte bei Ruhe nur die Überschrift (46 px) über dem Chat, und bei einer
fremden Partie dieselbe Auskunft wie die Liste „Laufende Partien“. Einladungen, Tischkarten,
Chat-Karten und Startknöpfe bleiben unberührt.

**„Laufende Partien“ war leer:** Die Liste las `p.spiel` aus `/api/players` – dieses Feld gibt es
nicht mehr, deshalb stand dort immer „Keine Partie läuft.“ Jetzt kommt sie aus `/api/zustand`
(Feld `spiele`), die Namen weiter aus der Spielerliste, sofern sie eines tragen.

**Gemessen (Chromium, echter Connector Port 8820, Anna am PC 1280 × 900, Bert am Handy 390 × 844):**
kein `#spielstatus` im DOM, keine Überschrift „Spielstatus“; Chat **782 → 827 px** (+45 px, die
Überschrift); Tischkarte „Kniffel · Am Tisch: Anna · Mitspielen“ sichtbar, Beitritt öffnet den
Rahmen (388 px), „Laufende Partien“ zeigt **„Kniffel · Anna, Bert · Fortsetzen“**; keine
Skriptfehler in beiden Fenstern. 11 Inline-Skripte je Fassung mit `node --check` ohne Fehler.

**Wiederverbindung:** `temp/live_reconnect.js` gegen denselben Server **23 von 23 Prüfungen**
bestanden (Funkloch, gleiche Spiel-ID, gleicher Punktestand); `netz.js`, `token.js` und die
Go-Seite sind unverändert.

**Grenzen:** Nur zwei Fenster in Chromium, kein echtes Handy. Keine Partie zu Ende gespielt,
nur Beitritt und Start geprüft. Nichts committet, nichts veröffentlicht.
**Nachtrag: Meldungen wieder sichtbar.** Nach dem Entfernen des Kastens gingen Antworten wie
„Verbindung verloren.“ oder „Die Einladung gilt nicht mehr.“ ins Leere.

- Neu `meldung(text)` schreibt in die vorhandene Zeile `#roomstatus`; 16 Stellen umgestellt:
  Einladung senden, Beitritt („Trete bei …“), Einladung annehmen, privater Raum, Fehler aus
  `gameApiAction` und `angebotAktion`, „Verbindung verloren.“
- `tttStatus()` bleibt still. Die regelmäßigen Spielzeilen („Pong läuft …“, „2 von 2 Plätzen
  belegt“) dürfen die Zeile nicht füllen, sonst überschrieben sie eine Fehlermeldung im
  Sekundentakt.
- Am Handy liegt `#roomstatus` in der linken Spalte über dem Chat, die Spieleliste steht
  daneben: beim Klick war die Zeile bei y = −279 px aus dem Bild. `meldung()` holt sie mit
  `scrollIntoView({block:"nearest"})` herein, wenn sie außerhalb des Bildes liegt – nur dann,
  also kein Springen ohne Meldung.

**Gemessen (Chromium, Port 8822, Anna und Bert am Pong-Tisch, Carla am Handy 390 × 844):**
Carla klickt „Mitspielen“ → `#roomstatus` zeigt **„Pong ist ein Duell – der Tisch ist voll.“**
(sichtbar, 16 px) und steht nach 4 s unverändert. Die Seite holt die Zeile dabei ins Bild
(Oberkante 0 px statt −279 px; Screenshot `arbeit/temp/beitritt-fehler.png`). Eine laufende
Partie hält die Zeile leer (0 px, `hidden`). Keine Skriptfehler. Wiederverbindung **23 von 23**
auf frischem Server (Port 8827), Kastenprüfung **8 von 8** (Port 8826). Ein Lauf auf 8822
scheiterte an einem im selben Speicher liegenden vollen Pong-Tisch aus dem Beitrittstest,
nicht an der Änderung.

**Grenzen:** Nur drei Fenster in Chromium, kein echtes Handy. Keine Partie zu Ende gespielt,
nur Beitritt, Fehlbeitritt und Start geprüft. Im Commit festgehalten; Push und Render-Neubau
stehen noch aus.


## 14.12.2026 · Online-Spiele: überlappende Statusrufe waren die Ursache der Aussetzer

**Gemessen zuerst** (Chromium, echter Connector auf Port 8766, zwei Spieler in `TG-HALLE`, Kniffel über die Spielkarte geöffnet, Spiel im Rahmen, zusätzlich UNO). Zeitachse je `fetch` mit `Date.now()`, Parallelität der offenen Rufe, MutationObserver im Rahmen, Long Tasks, CDP-Profiler; gedrosselt mit `Emulation.setCPUThrottlingRate` und `Network.emulateNetworkConditions`.

| Fall | `/api/kniffel` | gleichzeitig offen | Rahmen im Leerlauf |
|---|---|---|---|
| Ruhe, ohne Drosselung, 12 s | 18 Rufe | – | wenig |
| Ruhe, **1200 ms Latenz**, 14 s | **21 Rufe**, Antwort 1235 ms | **5** | **39 Mutationen / 12 s** |
| nach der Änderung, 1200 ms, 14 s | 9 Rufe, Antwort max 1236 ms | **1** | **0 Mutationen / 8 s** |

**Ursache:** Der Takt der Brücke (`TGBruecke`, `taktStarten`) rief `refresh()` jede Sekunde, ohne zu prüfen, ob der vorige Ruf schon beantwortet war. Auf schwacher Leitung (Handy, 400–1200 ms) liefen bis zu fünf `/api/kniffel`-Rufe gleichzeitig; ihre Antworten kamen in beliebiger Reihenfolge an und jede schob den Stand erneut in den Rahmen. Der Rahmen baut bei **jedem** `stand` die Anzeige vollständig neu auf (`render()` mit `innerHTML=""` für Spieler, Würfel, Punkte) – auch wenn sich nichts geändert hatte. Dazu kostete eine Aktion zwei Wegstrecken: `gameApiAction()` warf den Stand aus der Antwort weg, `senden()` holte ihn mit einem zweiten GET. Auf dem PC ist das Rechnen billig (Profil bei 4× CPU und 400 ms: `renderScore` 10 ms/12 s, keine Long Tasks) – die Aussetzer entstanden durch die Überlappung und die Anzeige, die auf die Reihenfolge der Antworten wartet, nicht durch einen einzelnen langen Task.

**Änderung (`connector.html`, Brücke; beide Kopien):**
1. `refresh()` ist jetzt ein Wächter um `refreshJetzt()`: läuft schon ein Ruf, kommt der laufende Stand zurück, kein zweiter Ruf.
2. `standSchieben()` vergleicht den Stand als JSON und schickt ihn nur bei Änderung; der Schlüssel wird erst nach dem Absenden gesetzt.
3. Der Vergleich steht **vor** `vorStand`, weil Spiele wie UNO dort selbst schieben; nach einem neuen Dokument (`zuhoeren`, `an`) wird einmal neu geschickt.
4. `gameApiAction()` gibt den Stand aus der Antwort zurück, `senden()` zeigt ihn sofort – eine Wegstrecke statt zwei.

**Nachher:** Klick auf „WÜRFELN“ bei 4× CPU und 400 ms Latenz: sichtbare Änderung nach **426 ms** (eine Wegstrecke), 41 Mutationen; im Leerlauf **0 Mutationen/8 s** (vorher 39/12 s). Keine Long Tasks. Seite mitten in der Partie neu geladen: Rahmen kommt zurück, Brett mit beiden Spielern und Runde sichtbar – die Zehn-Minuten-Wiederverbindungsregel (`WIEDERHERSTELLUNG_FRIST`, `netz.js`, `/api/imspiel`) wurde nicht angefasst.

**UNO (Kartenspiel):** zwei Spieler, gleicher Aufbau; `/api/uno` und `/api/zustand` je höchstens 1 gleichzeitig offen, keine Long Tasks. Der Stand wird nur einmal geschickt (im Stand-Vergleich nachgewiesen), die Lobby der Spielseite baut sich im Rahmen trotzdem ~1,5-mal je Sekunde neu auf (15 Aufbauten/10 s); allein geöffnet 0. Das ist ein Rest in der Spielseite, messbar ohne Blockade (keine Long Tasks, Profil ohne Anteil an der Rechenzeit) und nicht der Netzwerkweg – offen notiert.

**Kontrolle:** beide Ablagen byte-gleich (`connector.html` `96a35ef2…`, `connector-online/connector.html` `102900e1…`), Spielregeln, Takte der Spiele und `netz.js` unverändert, nichts committet.

## 14.12.2026 · Retro-Emulator (dingbat): die Bildausgabe war der Engpass, nicht die Emulation

**Gemessen zuerst** (Chromium 159, echter Connector auf Port 8766, Spiele aus der Liste, jede Messung 6 s nach 3 s Warmlauf). Emulationszeit entsteht durch Umwickeln von `Module._loop_tick`, Bildzeit über `requestAnimationFrame`, `WebGL2RenderingContext.texSubImage2D`/`drawArrays` und Long-Task-Beobachtung.

| Fall | FPS | rAF-Abstand | Emulation je Bild | JS je Tick |
|---|---|---|---|---|
| GBA Mario Kart, direkt, mit Grafikkarte | 60,1 | 16,68 ms | 1,97 ms (p95 3,4) | 2,41 ms |
| GBA Bomberman, Connector-Rahmen, mit Grafikkarte | 60,1 | 16,68 ms | 0,58 ms | 0,99 ms |
| GB Mario Land 2, Connector-Rahmen, mit Grafikkarte | 60,1 | 16,68 ms | 1,17 ms | 1,59 ms |
| GBA Mario Kart, **ohne Hardware-Beschleunigung** | **7,5** | 137,6 ms | 1,01 ms | 2,28 ms |

Die Emulation war nie der Engpass: 0,6–2,0 ms je Bild bei 16,7 ms Zeit. Ohne Hardware-Beschleunigung standen je Bild **48 Long Tasks mit 153 ms** an, davon nur 2,3 ms eigenes JS – die Zeit lag im Zusammensetzen der Leinwand. Drei Gegenproben im selben Lauf: Leinwand versteckt **50,0 FPS**, Leinwand auf 240 × 160 gesetzt **60,2 FPS**, mit Grafikkarte bei 1920 × 1080 **60,2 FPS** (Leinwand 1542 × 1028 CSS-Pixel). Damit war klar: die Kosten hängen an der Pixelzahl der Leinwand, nicht am Kern.

**Ursache:** `glScale()` gab immer 4 zurück (GBA-Leinwand 960 × 640, GB 640 × 576), obwohl der Filter „None“ im Fragment-Shader nur den Texel durchreicht (`u_filter == 0`). 16-mal so viele Pixel wurden je Bild hochgeladen, schattiert und zusammengesetzt – für dasselbe Bild. Das erklärt auch die gemeldeten ~28 FPS: auf einem Gerät mit schwacher oder fehlender Grafikkarte ist genau dieser Weg der teuerste.

**Änderung (`app/index.js`, `glScale`):** „None“ zeichnet jetzt in voller Konsolengröße (240 × 160 bzw. 160 × 144); der Browser vergrößert mit `image-rendering: pixelated` (stand schon in `styles.css`), also genauso NEAREST wie der Shader. Die Filter „LCD grid“, „hq4x“ und „xBR“ bleiben bei 4, „RGB“ bei 6, weil sie Ausgabepixel brauchen. Aufnahmen, Screenshots und Miniaturbilder lesen weiter die native Framebuffer-Kopie (`nativeFrameCanvas`), ihre Auflösung ändert sich nicht.

**Nachher gemessen:** ohne Hardware-Beschleunigung 1600 × 900 **57,1 FPS** (rAF 17,6 ms, vorher 7,5), im Connector-Rahmen **60,1 FPS** (vorher dort nicht messbar, dieselbe Ursache), mit Grafikkarte unverändert **60,1 FPS** (Mario Kart 365 Ticks in 6,07 s, Emulation 1,99 ms, JS 2,43 ms), GB im Rahmen **60,1 FPS**. Bild geprüft: Mario Kart und Mario Land 2 im Rahmen scharf und farbrichtig.

**Link-Kabel:** Zwei Browser-Kontexte, beide Bomberman im selben Raum, verbinden sich selbst (Rollback-Modus). Beide Seiten **60,1 FPS**, rAF 16,68 ms, JS 2,3–2,5 ms, „Disconnect Link Cable“ sichtbar – die Optimierung berührt den Netzwerkweg nicht, es wird weiter nur Eingabe getauscht.

**Kontrolle:** `node --check app/index.js` grün; beide Ablagen byte-gleich (`index.js` `21242095…`). WebSocket, Audio und Worker wurden nicht angefasst; geprüft ist, dass sie im Messfenster keine Zeit kosten (Audio und Statusabfragen liegen in den 2,4 ms JS je Tick).

**Grenzen:** Die gemeldeten 28 FPS konnte ich auf diesem PC mit Grafikkarte nicht nachstellen – dort liefen alle drei Spiele schon vor der Änderung mit 60. Gemessen ist der Fall ohne Hardware-Beschleunigung (7,5 → 57/60). Kein echtes Handy, keine vollständige Partie in Mario Kart oder Bomberman (nur Startbildschirm und Link-Verbindung). Mit diesem Stand veröffentlicht (14.12.2026).

---

## 14.12.2026 · Gecko Wars: Online-Partie über den Connector

**Befund:** Gecko Wars hatte keine Online-Anbindung. In `multiplayer-register.js` fehlte der Eintrag, es gab keinen Server-Endpunkt und keine Logik in der Spielseite. Der Connector zeigte nur „Am Gerät spielen“.

**Neu:** Register-Eintrag `geckowars` (Tisch, 2 Spieler, `profil: runde`), Route `/api/geckowars` mit Tischverwaltung (Host schreibt den Stand, Gast schickt Züge, der Server führt nur den Tisch) und `js/online.js` in der Spielseite. Der Host rechnet die Partie; der Gast zeichnet den Stand und schickt Winkel, Kraft, Waffe, Bewegung und „Feuer“. Krater, Geschosse, Treffer und Zugwechsel kommen vom Host.

**Schnittstelle:** GET `?room=…&id=…` liefert `{game, du}`; POST `create`, `join`, `start`, `input`, `snapshot`, `leave`, `reset`. Stand höchstens 1 MiB, Seed-Prüfung gegen alte Stände.

**Tests (Chromium, echter Connector, Port 8766):** Einzelspieler unverändert (2 Spieler, Schuss löst aus, keine Seitenfehler). „Am Gerät spielen“ öffnet ohne Online-Overlay. Online mit zwei Clients (PC-Host, Handy-Gast 390 × 844): Tisch öffnet, Gast tritt bei, Host startet, beide sehen Zug, Wind und HP gleich. Schuss des Hosts: HP 100 → 71 auf beiden Seiten, 1 Krater auf beiden; Gast-Ziel 135°/88 % kommt beim Host an, Geschoss erscheint auf beiden, Zug wechselt hin und zurück. `go vet` und `go test ./...` in `connector` (153,7 s) und `connector-online` (64,5 s) grün; Testtabellen um `geckowars` ergänzt (62 → 63 Spiele).

**Grenzen:** Nur zwei Spieler, ein Kämpfer je Seite (die Online-Runde startet fest mit dieser Auswahl). Kein echtes Android-Gerät, nur Chromium mit Handy-Ansicht. Der Gast zeichnet den Stand im 120-ms-Takt und rechnet Geschosse dazwischen weiter; bei sehr schlechter Verbindung kann das sichtbar nachziehen. Mit diesem Stand veröffentlicht (14.12.2026).

---

## 14.12.2026 · Gecko Volley: Schleimwesen und runde Trefferfläche

**Auftrag:** Die beiden Figuren als kleine, dicke Schleimwesen aufwerten; Ballkontakt am runden Kopf statt an einer Ellipse.

**Grafik:** `drawGecko` neu: runder Blob-Körper (48 px) mit Radialverlauf, Glanzlicht, Bauch, unterem Schatten, Schleimsaum, Ärmchen, Kamm je Stil, großen Augen mit Blick zum Ball, Wangen, Blinzeln. Ruheatmung, Wackeln, Landestauchung (0,76), Sprungstreckung (1,08), Trefferstauchung (0,72). Gesicht nach dem Treffer wieder neutral.

**Treffer:** Kreis um den Körpermittelpunkt (R 46, Ball 19) statt Ellipse 63 × 73. Ball wird am Kontaktpunkt herausgesetzt und am Kreis gespiegelt; Vorwärtsanteil mindestens 380 + 0,2 · Laufgeschwindigkeit, Aufwärtsanteil mindestens 250–380 je Trefferhöhe. Server (`geckovolley.go`) rechnet gleich.

**Tests:** Treffer oben, seitlich, schräg oben, schräg unten, am Rand: alle getroffen, Abstand 66 px, Ball nach außen, vorwärts und aufwärts; 4 px außerhalb kein Treffer; Treffer im Sprung (y 380) erkannt; Landung squash 0,78; Absprung stretch 1,08. 30-s-Partie: 2 : 6, 8 Punktewechsel, keine NaN, keine Seitenfehler. Bildrate 390 × 844 dpr 3, 4× CPU: 57,0 fps (vorher 58,0), 1 Bild > 34 ms; 360 × 800: 58,3 fps; PC 59,9/59,3 fps. `go test ./...` in beiden Connector-Ordnern grün.

**Grenzen:** Nur Chromium mit 4-facher CPU-Drossel, kein echtes Android-Gerät. Online mit zwei Clients geprüft (58,8 fps), aber im Testbrowser ohne WebSocket (HTTP-Weg). Mit diesem Stand veröffentlicht (14.12.2026).

**Sicherung:** `arbeit/temp/ausgelagert-2026-12-09/Homepage/sicherung-aus-arbeitskopie/gecko-volley-2026-12-14-blobs/`.

---

## 10.12.2026 · Mario Land 2: +$12 der Posen ist $80, Münze entfällt

**Frage:** Ist das Byte `+$12` (`$A2A9`) bei den Posenrekorden wirklich `$80`, damit die Münze unter einem `$01`-Block entfällt?

**Beleg aus dem Emulator (PyBoy, Original-RAM):**
- Slot in Level 28 (Pose Art 19 bei x 232, y 232): `+$12 = $80` über alle 20 geprüften Bilder (180–199), `+$17 = $00` (noch gesperrt).
- Gegenprobe: gewöhnliche Objekte (Arten 17, 21, 24, 87, 91 in L18) haben `+$12 = $00`. `$2FB1` überspringt `+$12 = 0` und setzt `$A256` nur bei `$80`.
- Stoß am `$01`-Block unter der Pose (Mario x 239): `$A220 = $FF` (Münze angefordert), `$A256 = $FF`. `$19E4`/`$19E5` kehrt damit vor dem Münzruf `$2C7A` zurück – die Münze entfällt.

**Änderung:** `kern.js` `blockTreffer` (0x01) prüft jetzt wie das Original: liegt eine versteckte Pose im Stoßfenster (|dy| < 16, |dx| < 20), bleibt die Münze aus; der Block hüpft trotzdem und die Pose wird frei. Neue Prüfungen „0x01 unter Pose gibt keine Muenze“ und „0x01 ohne Pose gibt eine Muenze“ (Gegenprobe an derselben Stelle, Pose vorher aus der Liste genommen). `node pruefung.js` **491/491** (vorher 487).

**Nicht geprüft:** die Münzzahl im HUD im Browser; der Beleg ist der Speicherwert `$A256` im Emulator.

## 10.12.2026 · Mario Land 2: alle Röhren geprüft, Prüfungen ergänzt

**Frage:** Funktionieren Ein- und Ausfahrt in allen Leveln mit Röhren?

**Messung** (`arbeit/temp/rohre_probe.js`, alle 32 Level): Röhrenmündungen stehen als Kachelpaar in der Karte – `$08/$09` Einfahrt von oben, `$0A/$0B` Ausfahrt nach oben. In 15 Leveln (1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 16, 21, 22, 23) liegen **85 Mündungspaare** (41 Einfahrten, 44 Ausfahrten). Alle 85 Fahrten starten im richtigen Zustand (`16` bzw. `$20`), enden mit `a221 = 0` und bewegen Mario mindestens 16 px – **0 Fehler**. Längste Fahrt L9 ab 141,28: 289 px in 153 Bildern; kürzeste Ausfahrt L8 (113,20) mit 18 px, weil das Rohr dort nur eine Kachel hoch ist.

**Seitenröhren:** 108 linke Kanten `$0C–$0F` in Wänden; die Erkennung (`a221 = 3`) und die Seitenfahrt (`$30`) laufen – L8 Spalte 126, y 256: Zustand 3 nach einem Bild, 38 Bilder Fahrt, 72 px nach rechts, Ende 0.

**Ergänzt:** `pruefung.js` hat jetzt je Level mit Röhren eine Sammelprüfung über alle seine Mündungen, dazu „Röhren in 15 Leveln“, „85 Mündungspaare“ und drei Prüfungen zum Seitenrohr. Ergebnis **487/487** (vorher 467). `README.md` hat den Abschnitt Phase 98.

**Nicht geprüft:** Fahrten im Browser (nur Kopflauf), Seitenröhren außerhalb von L8.

## 10.12.2026 · Mario Land 2: versteckender Block der Item-Posen belegt

**Frage:** Welches Objekt bildet den Block, der die Item-Posen (Arten 18/19/20/25) versteckt? Die Doku ließ das offen und vermutete ein Objekt.

**Antwort: Es ist kein Objekt, sondern eine Kachel der Levelkarte.** Gemessen an allen 70 Posen in den 32 Leveln (`arbeit/temp/pose_umfeld.js`): die Blockkachel steht in der Zelle eine Reihe unter der Pose (gleiche Spalte) – 44-mal `$01`, 21-mal `$7E` (versteckter Block), 5-mal `$00`; zwei Reihen tiefer 0 von 70. Die frühere Angabe „keine Blockkachel im 32-px-Umfeld“ war falsch.

**ROM-Beleg:** `$1999` liest die gestoßene Kachel aus `$A20D`: `$7E` → Typ 3 ohne Münze, `$00` → Typ 2, `$01` → Münze + Typ 3 (`$19D4`), `$03` → Typ 6/5. Der `$01`-Zweig liest nach dem Blockhub `$A256` und kehrt bei gesetztem Wert vor dem Münzruf `$2C7A` zurück (`$19E4`/`$19E5`); `$A256` setzt nur `$2F72`/`$2FB1` (`$2FEA`: `cp $80`) für ein Objekt im Stoßfenster.

**Änderung:** `pruefung.js` prüft die Kachelreihe unter jeder Pose und setzt im Posen-Test den Block in die gemessene Reihe (vorher stand er auf dem Posenplatz); `README.md` Phase 91 ist berichtigt. `node pruefung.js` **467/467** (vorher 465).

**Nicht geprüft:** ob das Byte `+$12` (`$A2A9`) bei den Posenrekorden `$80` ist; damit ist die Münze bei `$01`-Blöcken unter Posen noch nicht sicher.

## 10.12.2026 · Cabo: Mausziehen landet am Ziel

**Fehler (echter Browser, Mausweg):** Die gezogene Karte ließ sich auf keine eigene Karte ziehen. Ursache: `b.ondragover` rief `preventDefault()` nur im Satzmodus; ohne das nimmt der Browser den Abwurf nicht an, `drop` und damit `ablegen` liefen nie. Gemessen vorher (Chromium 900 × 900, Playwright-Maus): Chip blieb „Gezogen: 2 vom Stapel“, die Notiz blieb „Karte vom Stapel gezogen.“, der Zug lief weiter.

**Änderung in `spiel.js`:** `ondragover` verhindert den Standard jetzt immer und setzt `dropEffect = "move"`; was der Abwurf tun darf, entscheidet weiter `ablegen`. Der Abwurf der gezogenen Karte im Satzmodus ersetzt nichts mehr (vorher hätte er `R.tauschen` ausgelöst und den Satz verlassen), der tote alte Zweig ist entfernt.

**Gemessen nachher:** Chip „Gezogen: 4 vom Stapel“ auf Platz 2 gezogen → Notiz „Die 4 auf Platz 2 gelegt, die 7 kommt auf die Ablage.“, Chip leer, Zug ging an den Bot. Satzmodus: Karte 1 auf Karte 3 gezogen → zwei Karten gewählt, Knopf „Ablegen (2)“ aktiv. Keine Seitenfehler.

**Prüfungen:** `node pruefen.js` 142/142; `BASE=http://127.0.0.1:8123 node ui-pruefen.js` **26/26** (neu: gezogene Karte landet auf eigener Karte, Karte auf Karte im Satzmodus, Maus-Prüfung ohne Seitenfehler); eigener Lauf `arbeit/temp/cabo_maus.js`. **Nicht geprüft:** Ziehen mit dem Finger – die Seite zieht per HTML5-Drag&Drop; dafür bleiben die Antipp-Wege.

**Vereinfacht (gleicher Tag, frischer Blick):** `satz` in `regeln.js` hat jetzt zwei klar getrennte Zweige. Die Plätze werden mit `new Set` entdoppelt und in einem Filter auf gültige Stellen geprüft; im Erfolgsfall kommen die Karten in einer einzigen Schleife auf die Ablage und die Plätze werden dort leer gesetzt. Weg sind `zusatz`, `extraPos` (nur noch `extra` als Wahrheitswert im Rückgabewert) und die doppelte Kopfzeile über der Funktion. Der Zwischenstand ohne `p.hand[x] = null` ließ die getauschten Karten liegen (12 Prüfungen rot); mit dem Leeren ist alles grün. Verhalten unverändert: `pruefen.js` 142/142 mit denselben Bot-Zahlen (315 Schritte, 3392 Runden, 57 Rücksetzer), `ui-pruefen.js` 26/26.

## 10.12.2026 · Cabo: Spielerzahl, Strafpunkte und Connector-Angaben berichtigt

**Warum:** Ältere Einträge (09.12. und 30.11.2026) nennen mehr Plätze als die Regelanlage, einen zu niedrigen Strafwert für ein verfehltes Cabo und eine Go-Fassung `cabo.go` samt `/api/cabo`. Das gilt nicht mehr. Verbindliche Quelle ist `spiele/kartenspiele/cabo/regeln.js`.

**Was jetzt gilt:**
- **2 bis 4 Spieler.** `MAX_SPIELER = 4`; ein fünfter Sitz wird abgewiesen (`pruefen.js`: „1 fünf Spieler werden abgewiesen“). Bots: 1 bis 3.
- **10 Strafpunkte** für ein verfehltes Cabo (`STRAFE = 10`), nicht 5. Die Regelanlage nennt 5 „oder nach Vereinbarung vor dem Spiel auch gerne mehr“; umgesetzt sind 10.
- **Kein `cabo.go` und kein `/api/cabo`.** Die Go-Fassung samt `cabo_test.go` und `bot_cabo_test.go` ist am 10.12.2026 entfallen: `find spiele -iname "*cabo*.go"` findet **0** Dateien, die Treffer auf `/api/cabo` sitzen nur noch in alten EXE-Builds. Cabo läuft ausschließlich lokal unter `/spiele/kartenspiele/cabo/cabo.html`, die Regeln liegen im Browser.
- **Deck:** 52 Karten, Werte 0 und 13 je zweimal, 1–12 je viermal (4 × 12 + 2 + 2 = 52); Beleg im Cabo-README.
- **Prüfstand:** `node pruefen.js` = **142/142 grün**, `ui-pruefen.js` 26 Bedienprüfungen.

**Gemessen (10.12.2026):** `connector` hat 276 `.go`-Dateien (132 Produktion, 144 Tests) und 54.581 Produktionszeilen; `cabo.go` ist nicht dabei. Die Zahlen im Connector-Audit vom 01.12.2026 gelten für jenen Stand.

**Berichtigt in diesem Dokument:** die Einträge „Cabo-Karten …“ (`cabo.go`), „Cabo spielbar …“ (`cabo.go`, alter Strafwert), „Nachtrag Plätze“ (auf 2 bis 4 zurückgenommen) und „Cabo auf Schnittstelle 2.0“ (`/api/cabo`, `cabo.go`).

## 10.12.2026 · Cabo-Karten: Vorder- und Rückseiten in drei Stilen

**Nur Darstellung** (`cabo.css`, `cabo.js` nur die Klasse `mit-fuss`, `cabo.html` Versionsstempel; Regeln, Mechanik, Bots und Wertung unberührt; `cabo.go` und der Connector sind seit 10.12.2026 nicht mehr Teil von Cabo). `cabo.css?v=2.3.0` / `CABO_VERSION` 2.3.0. Die Änderungen der parallelen 2.2.x-Aufräumung (Aktionsnamen, Marken) bleiben erhalten.

**Vorderseiten.** Jede Karte ist jetzt wie ein Blatt aufgebaut: Papierfläche mit feinem Korn und zwei Lichtverläufen, 1-px-Doppellinie innen, Eckindex oben links und gespiegelt unten rechts (Zahl plus kleine Raute), große Zahl (46 % der Kartenbreite) mit zwei flankierenden Rauten; bei den Aktionskarten 7–12 entfällt der untere Eckindex, dafür steht „Peek“, „Spy“ oder „Swap“ unten. Alle Maße folgen der Kartenbreite über Container-Einheiten (`cqw`, Rückfall in px), deshalb sitzen 32-px-Handkarten, 44-px-Wertungskarten, 58-px-Stapel/Ablage und 84-px-Auslage gleich. Die 14 Werte behalten im klassischen Stil ihre Farbtöne (0 Lila … 13 Dunkellila); 4 und 10 wurden für den Kontrast nachgedunkelt. Mädchen bekommt eigene zarte Bonbonflächen mit dunkler Schrift, Buben eigene dunkle Stahlflächen mit heller Schrift – je Wert eine eigene Farbe, keine Einheitsfläche mehr.

**Rückseiten.** Drei eigene Motive statt nur anderer Farben: Klassisch = Goldgitter auf Salongruen mit Oval-Medaillon und Doppellinie; Mädchen = weiße Spitzen-Schuppen auf Rosé mit rundem, gepunktetem Medaillon; Buben = Radarringe und feine Schrägen auf fast Schwarz, rotes Innenband, Ecknieten und Sechseck-Medaillon mit Leuchtrand. Gemerkte Karten zeigen ihre Zahl in einem Medaillon derselben Form; Stapel und Ziehstapel tragen dasselbe Bild. Alles CSS (Verläufe, `repeating-*`, `clip-path`), keine Bilder, keine CDNs; das Muster bleibt bei jeder Größe und Pixeldichte scharf.

**Stilwechsel** läuft über `TGStil.setze` / `tg-stil` und stellt die Karten bei laufender Partie sofort um (gemessen: `data-stil` wechselt, 8 Karten und Spielerstände unverändert).

**Gemessen (Chromium, 10.12.2026):** Kontrast Zahl zu Kartenfläche min. **4,52 : 1** klassisch (Wert 11), **6,77 : 1** Mädchen, **7,56 : 1** Buben. Kein Querscrollen bei 390 × 844 und 360 × 640 in allen drei Stilen (`scrollWidth` = `innerWidth`). 21 Prüfungen grün: Startbildschirm, Start (4 eigene + 4 Gegnerkarten), Pause/Fortsetzen, Stilwechsel mitten in der Partie (3×), Neustart (Runde 1, anschauen), Endbild (3 Zeilen, 12 Karten, „Neue Partie“), Handy-Endbild 390 px in allen Stilen, keine Konsolenfehler, keine fehlgeschlagenen Anfragen. Beide Ablagen byte-gleich (md5 `e813d995…` CSS, `a03e0f1b…` HTML, `f0188262…` JS).

**Angesehen:** Probeblätter aller 14 Werte in 84/58/32 px und der Rückseiten je Stil, Spielbilder 390 px, 360 px und PC, Endbild in allen Stilen (`arbeit/temp/2026-12-10-cabo-karten/`: `blatt-*.jpg`, `vorn-*.jpg`, `rueck-*.jpg`, `spiel-390-*.jpg`, `spiel-360-*.jpg`, `spiel-pc-*.jpg`, `ende-pc-*.jpg`, `ende-390-*.jpg`).

**Bewusst nicht geändert:** Cabo hat kein Französisch-Blatt – die Regeln kennen nur die Werte 0–13 (0 und 13 zweimal, 1–12 je viermal), keine Farben und keine Bilder A/B/D/K. Herz/Karo/Pik/Kreuz oder A/B/D/K wären eine falsche Aussage über das Deck und würden die Mechanik berühren. Rang = Zahl, „Farbe“ = Wertfarbe.

**Nicht geprüft:** eine komplette Partie bis 101 Punkte (das Endbild wurde über den echten `stand`-Weg mit Endstand erzeugt); Druck oder echte Karten; Safari/Firefox (nur Chromium).

## 09.12.2026 · Cabo spielbar: Kartenverlust, Positionen und Bedienung

**Was kaputt war:** Zwei Fehler in der Seite, nicht in den Regeln.
- `lokalAktionRoh` für `legen` hat `lokal.gezogen` nicht geleert. `lokalZugWeiter` legt die Ziehkarte danach noch einmal auf die Ablage: dieselbe Karte lag in der Auslage und oben auf der Ablage. Im Spiel waren dadurch bis zu 53 Karten statt 52 unterwegs; getauschte Karten tauchten doppelt auf, und beim späteren Nehmen oder Weitergeben fehlte eine Karte.
- Bedienung: Einsetzen verlangte zwei Schritte (Karte markieren, „ersetzen“ bestätigen); Ziehen mit Maus oder Finger gab es nicht; die Ablage war als Knopf deaktiviert und damit kein Ablageziel.

**Geändert (nur `cabo.js`, `cabo.css`, `cabo.html`; `cabo-regeln.js`, `cabo-vektor.json` und `cabo.go` blieben unverändert – alle drei sind am 10.12.2026 entfallen):**
- `legen` setzt `lokal.gezogen = null` und `lokal.quelle = ""` vor `lokalZugWeiter()`; damit bleibt der Bestand 52.
- Ziehen mit Pointer Events (Maus und Finger): Ziehkarte auf eine eigene Karte = einsetzen, auf die Ablage = abwerfen, eigene Karte auf eine fremde (bei 11/12) = tauschen. Geist unter dem Zeiger, Ziel mit Goldrahmen, 8 px Schwelle gegen Zufallsziehen.
- Antippen bleibt der zweite Weg und führt direkt aus: eigene Karte antippen = einsetzen (Standard nach dem Ziehen), Modus „Anschauen“ oder „Spähen“ = eine Karte antippen, „Tauschen“ = eigene, dann fremde Karte. Der Satz bleibt bestätigungspflichtig, weil mehrere Karten gewählt werden.
- Aktionsleiste nennt die möglichen Schritte als Knöpfe mit gedrücktem Zustand; die Abbrechen-Kette entfällt. Der Satz zeigt vorher, wie viele Karten danach bleiben; er ist auch nach dem Nehmen von der Ablage wählbar (Duett/Triplett/Quartett laut Regelanlage). Die Schrittanleitung steht nur in der Zeile unter den eigenen Karten, `#auswahl` zeigt nur den Satz.
- Die Ablage ist nicht mehr `disabled`, sondern `aria-disabled`/`gesperrt`, damit sie als Ablageziel erreichbar bleibt; der Klick prüft weiter `darfNehmen`.
- `apiZustand` liefert `ablageAnzahl`; Karten tragen `ziehbar`, `touch-action:none`, keinen markierbaren Text; Gegnerkarten ohne „verdeckt“-Fußzeile, eigene Aktionskarten mit Platz für Aktionsband und Positionszeile.
- Texte in `cabo.html` (Bedienung, Regeln, Startschritte) auf den neuen Ablauf umgestellt.

**Positionen und Gedächtnis:** `legen` und `swap` ändern nur den Wert an einer Stelle; alle anderen Positionen und ihre Merkzettel bleiben. `satz` wirft die gewählten Karten ab und setzt die gezogene Karte an die erste freie Stelle – die Hand wird laut Regel kleiner (4→3 bei zwei Karten), spätere Karten rücken nach; die Anzeige warnt vorher, und die Merkzettel werden auf die verbliebenen Positionen geschrieben.

**Vereinfacht (09.12.2026, frischer Blick):** Die feste Zugleiste am Handy, das Nachscrollen zur Ziehkarte, die doppelten Hinweiszeilen und die zusätzlichen `aria-pressed`-Zustände sind weg, ebenso der leere Kasten `#gezogenAktionen` und die kleineren Ziehkarten-Regeln am Handy. Ersparnis: 22 Zeilen in `cabo.js` (1464 → 1442) und 8 CSS-Regeln. Die Knöpfe liegen wieder im normalen Fluss unter der Ziehkarte; am Handy ist zuerst der goldene Hauptknopf zu sehen, die übrigen stehen direkt darunter. Danach erneut geprüft: 957 Prüfungen grün (Kartenzahl 52 nach jeder Aktion, volle Bot-Partie, Maus-Ziehen, Finger-Ziehen, Antippen), `cabo_satz.js` grün, Bild bei 390 × 844 angesehen.

**Abgleich mit der Regelanlage** (`SMG-Cabo-DE.pdf`, Smiling Monster): Deck 52 Karten, vier Karten je Spieler, zwei Blicke am Anfang, Ablage nehmen, Nachziehstapel mit Aktion, Cabo vor dem Ziehen, alle anderen genau einmal, Gleichstand gewinnt der Cabo-Ansager, Kamikaze 12+12+13+13, genau 100 wird 50, ab über 100 ist Schluss – alles schon so. Zwei Punkte stimmten nicht: Ein Satz ist laut Regelanlage auch mit der obersten **Ablagekarte** erlaubt (der Knopf fehlte dort), und die neue Karte muss **nicht** zum Satz passen – der Hinweis „passt nicht“ war falsch. Beides geändert; der Satz-Hinweis nennt jetzt nur die Folge („danach 3 Karten“). Die abgeworfenen Satzkarten stehen nicht als Block im Bild – nur die Meldung nennt den Zug.

**Nachtrag (09.12.2026): Plätze und Gleichstand nach Cabo-Ansagen — am 10.12.2026 berichtigt.** Damals wurde Cabo über die Regelanlage hinaus auf acht Plätze erweitert (acht Namensfelder, `caboMaxSpieler = 8` in den beiden `connector.html`-Kopien); dieser Stand ist entfallen. Seit dem 10.12.2026 gilt wieder die Regelanlage: **2 bis 4 Spieler** (`MAX_SPIELER = 4`, ein fünfter Sitz wird abgewiesen), Bots 1–3, und Cabo läuft **nur lokal** – `cabo.go`, `/api/cabo` und die beiden Go-Testdateien sind entfernt. Die Gleichstandsregel bleibt im Spiel: `partieSieger(punkte, caboAnsagen)` in `regeln.js`, Zähler `cabo` je Spieler im Spiel, Hinweis „(Gleichstand, öfter Cabo gerufen)“; `pruefen.js` deckt sie ab. Gegenstandslos sind damit die damalige 8-Spieler-Probe `arbeit/temp/cabo_acht.js`, `cabo_regeln_pruefen.js` und die Go-Tests `TestCaboPartieGleichstand`.

**Kartenbilder an das Original angeglichen (09.12.2026, `cabo.css?v=2.0.7`, `CABO_VERSION` 2.0.7).** Nach der Rezension mit Kartenfotos bei spielstil.net: Jede Zahl hat einen eigenen Farbton (0 Lila, 1 Braun, 2 Rosa, 3 Blassgrün, 4 Grün, 5 Hellblau, 6 Nachtblau, 7 Rosé, 8 Creme, 9 Altrosa, 10 Blaugrau, 11 Petrol, 12 Violett, 13 Dunkellila), die Zahl steht klein oben links und gespiegelt unten rechts, und die Aktionskarten tragen „Peek“, „Spy“ oder „Swap“ in Schreibschrift quer über das Bild. Die farbige Namensleiste unten und der Text „Karte 3 · unbekannt“ auf den eigenen Karten sind weg; die Marke „bekannt“ bleibt. Die Stile „Mädchen“ und „Buben“ behalten ihre Kartenfarbe. Angesehen: Probeblatt aller 14 Werte in 84 px und 60 px (`cabo-wertung.png`, `cabo-karten-390.png`), Hand und Seite (`cabo-hand.png`, `cabo-seite-karten.png`), die beiden Stile (`cabo-hand-maedchen.png`, `cabo-hand-buben.png`), Handybild 390 px (`cabo-acht.png`). Geprüft: `cabo_acht.js` 14 Prüfungen, `cabo_probe.js` 618 Prüfungen, `cabo_satz.js` – alle grün, keine Seitenfehler. Nicht geprüft: Druck oder echte Karten; die Grafiken der Vorlage sind nicht kopiert, nur Farben, Ecken und Schrift übernommen.

**Kartenrückseiten (09.12.2026, `cabo.css?v=2.0.8`, `CABO_VERSION` 2.0.8).** Statt der grünen Streifen liegt auf der Rückseite jetzt ein Verlauf mit feinem Rautengitter, einem weichen Glanz oben links, einer hellen Innenkante und einem goldenen Ring um das „?“. Stapel, Ablage und Gegnerkarten ziehen dasselbe Bild (`--ruecken`); die Stile Mädchen (rosa Gitter) und Buben (rot auf fast schwarz) haben eigene Linien- und Randfarben. Angesehen: Rückseiten in 84, 60 und 44 px in allen drei Stilen (`cabo-ruecken-normal/maedchen/buben.png`), Stapel (`cabo-stapel.png`), Gegnerhand (`cabo-gegner-ruecken.png`). Geprüft: `cabo_acht.js` 14 Prüfungen, `cabo_probe.js` 1309 Prüfungen, `cabo_satz.js` – alle grün, keine Seitenfehler.

**Markieren statt Ziel anklicken (09.12.2026, `cabo.css?v=2.1.0`, `CABO_VERSION` 2.1.0).** Auf Zuruf: erst ein bis vier eigene Karten markieren (antippen, nochmals antippen hebt auf), dann den Nachzieh- oder Ablagestapel antippen. Sind die markierten Werte gleich, kommen sie offen auf die Ablage und die neue Karte ersetzt sie an der ersten markierten Stelle; sind sie nicht gleich, kommt die neue Karte zusätzlich ans Ende der Auslage (Hausregel, wie gewünscht). Ohne Marke geht die neue Karte offen auf die Ablage. Zahlkarten ohne Aktion werden sofort verrechnet; bei 7–12 bleiben „Anschauen“, „Spähen“, „Tauschen“ und „Einsetzen“ als Knöpfe. Die Knöpfe „In die Auslage legen“ und „Satz gleicher Karten“ samt Bestätigung sind weg, die Regeltexte in `cabo.html` neu. Server: `legen` nimmt `ziele` (1–4, geprüft, sortiert), `caboSatz` erlaubt ein Ziel, ungleiche Marken legen die Karte dazu (neu `TestCaboLegenMitMarken` in beiden Bäumen); die Connector-Brücke reicht `ziele` weiter. Geprüft in der lokalen Partie: gleiche Marken 4 → 3 Karten, ungleiche 4 → 5, eine Marke 4 → 4, nach jeder Aktion 52 Karten (`cabo_gleich.js` 9, `cabo_marken.js` 8 Prüfungen); `cabo_probe.js` 1007 Prüfungen (Markieren mit Maus und Finger, volle Bot-Partie über 133 Züge); `cabo_acht.js` 12 Prüfungen; Regelvektor „14 Fälle + 5 Konten + 8 Partien“; `go test -run Cabo` grün in `connector` und `connector-online`. **Online geprüft (Connector Port 8766, `arbeit/temp/cabo_online.js`, 17 Prüfungen grün):** zwei echte Clients (Anna, Bert) im Raum `TG-HALLE`, beide Seiten über `/spiele/kartenspiele/cabo/cabo.html` mit `Cabo.start({online})`, die Brücke durch `exposeFunction` ersetzt (Ereignis → `/api/cabo`, Stand zurück über `Cabo.aktion("stand")`). Jeder schaut zwei Karten an. Ungleiche Marken (5 und 12): Hand 4 → 5, Server-Notiz „Anna markiert ungleiche Karten – die 8 kommt dazu“, 52 Karten. Gleiche Marken (8 und 8): Hand 5 → 4, Notiz „Anna wirft 2 gleiche Karten ab und legt 3 hinein“, Ablage 3 → 5, 52 Karten. Danach melden beide Clients denselben Stand (4/4), keine Seitenfehler, 52 Karten. Der Connector braucht beim Start außerhalb des Homepage-Ordners `SITE_DIR` – sonst liefert er die Spielseiten nicht aus (404).

**Tests (Chromium, Port 8123, `arbeit/temp/cabo_probe.js`):** 1343 Prüfungen grün, keine Seitenfehler.
- Nach jeder Aktion: Summe Hände + Ablage + Stapel (+ gehaltene Ziehkarte) = 52; jeder Sitz 1–4 Karten; jeder Merkzettel zeigt auf eine vorhandene Karte. Eine volle Partie gegen den Computer bis „ende“ (180 Züge; 23× einsetzen, 26× tauschen, 3× Satz, 24× anschauen, 29× spähen) blieb lückenlos bei 52 Karten.
- Satz aus zwei gleichen Karten: Hand 4 → 3, Bestand 52.
- Maus: Ziehkarte auf die erste eigene Karte gezogen → Wert an Platz 1, Handgröße unverändert, keine Ziehkarte mehr offen; Ziehkarte auf die Ablage gezogen → liegt oben, Hand unverändert.
- Touch (390 × 844, `hasTouch`): zwei Karten antippen, ziehen, eigene Karte antippen (Wert an der angetippten Stelle), Finger-Zug über `Input.dispatchTouchEvent` → Wert an Platz 2, vier Karten.
- Sonderaktionen über die Knöpfe der Seite: 7/8 anschauen, 9/10 spähen, 11/12 tauschen – alle ausgeführt.
- Screenshots `arbeit/temp/cabo-zug.png`, `cabo-ziehen.png`, `cabo-handy.png`, `cabo-pc.png` angesehen: 390 px ohne Querscrollen, Zugknöpfe und Ziehkarte im Bild, Geist und Ziel sichtbar.
- `node --check cabo.js` grün; `node arbeit/cabo_regeln_pruefen.js` weiter „gleich: 14 Fälle + 5 Konten stimmen“; `cabo.go` blieb damals unverändert (heute entfallen), kein Go-Test nötig.

**Offen:** Kein echtes Android-/iOS-Gerät, nur Touch-Emulation; keine Online-Partie mit zwei Clients (Connector unverändert); der Satz wurde über die Spiel-API ausgelöst, nicht durch Antippen und den Bestätigungsknopf. Kein Commit, kein Push. Sicherung vorher unter `arbeit/temp/sicherung-cabo-2026-12-09`.

## 09.12.2026 · Cabo: Rechenregel in der Seite, Server bleibt Schiedsrichter

**Warum nicht wie Shipcrew:** Cabos Punkte hängen an geheimen Händen. Wer am wenigsten hat, gewinnt – ein Client, der seinen Wert selbst schickt, würde also zu seinen Gunsten lügen. Nach der Vorgabe („geheime Hände: Server bleibt Schiedsrichter“) rechnet der Server die Rundenpunkte weiter selbst (`caboWertung`). Die Seite bekommt ihre Zahlen jetzt aus einer einzigen Regeldatei.

**Geändert:**
- Neu `spiele/kartenspiele/cabo/cabo-regeln.js` (52 Zeilen): `ziel` 101, `caboStrafe` 5 (heute 10 in `regeln.js`), `kamikazePunkte` 50, `summe`, `hat`, `istKamikaze`, `rundenPunkte(haende, caboVon)` → `{punkte, gewinner, kamikaze}`. Die Rundentabelle der Seite ist daraus gebaut (`lokalWertung`, Anzeige der Kartenzahl).
- Die doppelte Rechnung in `cabo.js` (Summen, Kamikaze, Minimum, Gleichstand, Cabo-Strafe) ist ersetzt; `cabo.html` lädt das Modul vor `cabo.js`.
- Neu `cabo-vektor.json` mit 14 Fällen (Kamikaze, Gleichstand, Cabo im Gleichstand, verfehltes Cabo mit 5 extra (heute 10), drei Spieler, vier Karten) und `cabo_vektor_test.go`: der Go-Test prüft `caboWertung` gegen dieselben Zahlen.
- `cabo.go` blieb damals unverändert (Scores, Bots, Aktionen); die Datei ist am 10.12.2026 entfallen.

**Nachsicht (09.12.2026):** Die 100-zu-50-Regel und das Ziel 101 stecken jetzt auch im Modul (`neuePunkte(alt, dazu)` → genau 100 wird 50, `istEnde(punkte)` → ab 101, `ziel` 101). `cabo.js` hat dafür `caboZiel` und die beiden Zeilen `p.punkte += …`/`if (p.punkte === 100)` verloren und ruft nur noch das Modul. Der Vektor hat einen neuen Abschnitt `konten` mit 5 Fällen (93+7=100→50, 94+7=101→Ende, 92+7=99, 93+7 bei 99, Kamikaze 50+50); `cabo_vektor_test.go` prüft dieselben Fälle gegen `caboWertung`, `cabo_regeln_pruefen.js` gegen das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Cabo` grün in allen vier Serverordnern; `node arbeit/cabo_regeln_pruefen.js` meldet in beiden Ablagen `gleich: 14 Fälle + 5 Konten stimmen`; Seite im Browser (Port 8097): Modul geladen, lokale Bot-Partie gestartet, `lokalWertung` liefert Summen [13, 27] → Punkte [0, 27], Sieger 0, 0 Seitenfehler; mit 93 Startpunkten und einer Hand von 7 steht danach 50 (100→50 über die Seite). Achtung: `lokalWertung()` setzt den Stand auf „wertung“, der Aufruf wurde nur zum Prüfen gemacht (Seite danach neu geladen).

**Offen (bewusst):** Die Wertung bleibt in Go, weil die Hände geheim sind. Kein Online-Spiel mit zwei Clients gespielt; der Vektor hält beide Fassungen gleich.

## 09.12.2026 · Shipcrew: Seite rechnet die Ladung

**Warum:** Ship Captain Crew ist das nächste Spiel der Reihe (Gruppe 1). Die Ladung ist eine öffentliche Summe aus zwei Würfeln – genau der Fall, den die Seite rechnen soll.

**Geändert:**
- Neu `spiele/brettspiele/shipcrew/shipcrew-regeln.js` (26 Zeilen): `sonder` [6,5,4], `maxWuerfe` 3, `hoechstwert` 12, `erwartet(halten)`, `ladung(halten, wuerfel)`. Die Seite lädt das Modul vor ihrem Skript; `SONDER`, `erwartet`, `ladungVon` und der lokale Abschluss (`lokalBestaetigen`) rufen es.
- „Ergebnis bestätigen“ schickt online `{wert}` mit (`ladungVon(meinSpieler())`).
- `shipcrew.go`: `scZugBeenden(g, idx, wert)` speichert den Wert der Seite. Neu `scWert` und `scWertungPruefen` (ohne 6/5/4 genau 0, sonst 1 … 12); `shipcrewAktion` nimmt `wert *int`, der Handler verlangt ihn für `bestaetigen` (fehlt er: 400 „Diese Spielseite ist zu alt“).
- `sichern` setzt keinen Wert mehr; die Anzeige kommt von der Seite.
- Eigene Rechnung bleibt nur in `scLadung`: beim dritten Wurf (die Würfel entstehen im Server) und bei einem Bot ohne Wert.
- Prüfvektor `shipcrew-vektor.json` (14 Fälle: halten/wuerfel → wert, erwartet), geprüft von `shipcrew_vektor_test.go` und von `node arbeit/shipcrew_regeln_pruefen.js`.

**Tests:** `go build`, `go vet` 0; `go test -run 'ShipCrew|Shipcrew'` grün in allen vier Serverordnern; neu `TestShipCrewLadungGeprueft` (ohne Wert 400, 13 400, 999 400, 5 → 200 und Wert 5, Ladung ohne Kombination 400) und `TestShipCrewVektorStimmt`. Bot-Tests `TestBotShipcrewRegeln`, `TestBotShipcrewStufenUnterscheidenSich` grün – der Bot bestätigt ohne Wert, der Server rechnet dann selbst.

**Seite live geprüft (Port 8097, Playwright):** Modul geladen (`ladung([6,5,4],[3,2])` = 5), „Gegen Bot“ → „Partie starten“, drei Würfe, ein Bot-Zug, 0 Seitenfehler.

**Online-Partie mit zwei Clients (09.12.2026, echter Connector auf Port 8799, zwei getrennte Browser):** Raum `TG-HALLE`, Spieler `anna828228` und `bert828228`, beide „Bereit“, Start durch Anna, Zug läuft. Anna sichert 6, 5 und 4 in einem Wurf, die zwei übrigen Würfel sind 5 und 3. Der Klick auf „ERGEBNIS BESTÄTIGEN“ schickt `POST /api/shipcrew?room=TG-HALLE&action=bestaetigen` mit Rumpf `{"id":"anna828228","wert":8}` → **200**, im Spielstand steht `wert: 8`; 0 Seitenfehler bei beiden Clients. Damit ist der neue Weg `bestätigen {wert}` belegt, nicht nur der automatische Abschluss nach dem dritten Wurf. Prüfskript: `arbeit/temp/shipcrew_online_pruefen.js`. Der Server dafür lief über eine nur für den Test gesetzte Build-Marke (`zz_livetest_test.go`, danach gelöscht), damit sich kein Browserfenster öffnet.

**Offen:** Die Chat-Brücke im Connector kennt Shipcrew weiter nur als Start (die Seite spricht selbst mit `/api/shipcrew`); der Beitritt zum Tisch lief im Test über `action=join` wie beim Connector-Knopf.

## 09.12.2026 · Chicago: Server rechnet nur die zwei automatischen Abschlüsse selbst

**Warum:** Der Server beendet den Zug in zwei Fällen ohne weitere Anfrage der Seite: nach dem dritten Wurf und bei einem Chic. In beiden Fällen entstehen die Würfel erst im Server, also kann die Seite den Wert nicht mitschicken. Vorher geprüft und gemeldet; danach bewusst die kleine Ausnahme gewählt. Der Würfelwurf bleibt vollständig im Server, es gibt keine zusätzliche Netzwerk-Runde.

**Geändert (`chicago.go`, `bot_chicago.go`, `connector.html`, `chicago.html`):**
- Der Kommentarblock über `chAutoWert` sagt ausdrücklich: keine zweite Regelbasis, nur die zwei Abschlüsse.
- `chAutoWert` (1 = 100, 6 = 60, sonst Augenzahl) und `chAutoEndwert` (liegende Würfel + letzter Wurf, höchstens drei) rechnen nur dort, wo der Server selbst abschließt: beim Chic, nach dem dritten Wurf, und wenn ein interner Aufrufer (Bot) keinen Wert mitgibt (`chWertFuerZug`). `chIstChic` bleibt als Auslöser.
- `chWertText` ist ersetzt durch `chZahlen` – die Notiz zeigt nur noch die Zahlen, keinen Wert. `chEndwert` ist gelöscht; die Seite rechnet den Endwert.
- `chWertungPruefen` prüft nur Grenzen und Zusammenhang: 0 … 100 je zählendem Würfel (`chZaehlende`, höchstens drei) und höchstens 300 (`chHoechstwert`). Keine Nachrechnung mehr.
- `chWeitergeben(g, idx, wert)` speichert den Wert. `chicagoAktion` nimmt `wert *int`;
  `weitergeben` verlangt ihn, `halten` nimmt ihn an (nur bei Bedarf geprüft).
- Seite: neu `wertNachHalten(indizes)` schickt beim Halten `wert` mit (aus `REGELN.wert`); die Brücke reicht ihn über `chicagoWertung` durch.
- Prüfvektor-Test: `chicago_vektor_test.go` schreibt die JSON nicht mehr, sondern prüft `chAutoWert`, `chIstChic` und `chDrehenSechser` gegen die 14 + 7 Fälle.

**Wertungsfälle:** von der Seite (JavaScript, `chicago-regeln.js`): Weitergeben und Halten. In Go nur: Chic (fester Wurf), dritter Wurf, und der Bot-Abschluss ohne mitgegebenen Wert.

**Tests:** `go build`, `go vet` 0; `go test -run Chicago` grün in allen vier Serverordnern; volle Suite im Hauptordner grün (97 s). Bot-Tests unverändert: `TestBotChicagoRegeln`, `TestBotChicagoBehaeltNurWertvolles`, `TestBotChicagoStufenUnterscheidenSich`, `TestAbrechnungChicagoBleibtStehen` grün – der Bot liefert jetzt einen echten Wert statt 0. Neu/angepasst: `TestChicagoWertungGeprueft` (Grenzen: ohne Wert 400, 301 400, −1 400, 220 ok, 220 bei einem Würfel 400, vier Würfel zählen nur zu dritt), `TestChicagoVektorStimmt`.

**Node/Seite:** `gleich: 14 Wurffälle, 7 Dreh-Fälle, alle Werte stimmen` in beiden Ablagen; `BRUECKE OK`; neue Prüfung `arbeit/temp/chicago_halten_pruefen.js` meldet `HALTEN OK` (Wert 160 aus 6 + 1).

**Nachsicht:** `chAutoEndwert` und `chZaehlende` bauen jetzt gemeinsam `chZaehlProbe` (liegende Würfel + letzter Wurf, höchstens drei) – ein Helfer statt zwei. Der Kommentarblock nennt auch den Bot als dritte Stelle. `chWertungPruefen(g, anzahl, wert)` bekommt die Zahl der zählenden Würfel vom Aufrufer: beim Weitergeben `chZaehlende`, beim Halten `chZaehlNachHalten` (liegende + gewählte) – vorher zählten beim Halten auch die offenen Würfel, das hätte ein kleines richtiges Halten abgelehnt. Untergrenze neu: mindestens 1 je zählendem Würfel (vorher war 0 erlaubt). Der Vektor-Hinweis und der Kopf von `chicago-regeln.js` sprechen nicht mehr von „aus chicago.go geschrieben“.

**Offen:** Seite im Browser mit echter Online-Partie nicht erneut durchgeklickt (nur statisch geprüft). Zwei echte Geräte weiterhin offen.

## 09.12.2026 · Chicago: Seite schickt die Wertung, Server prüft sie

**Geändert:** Beim Weitergeben schickt die Seite `wert` mit – die Zahl, die sie in `#wert` zeigt: liegende Würfel und letzter Wurf, höchstens drei (`endwert()`, gerechnet mit `REGELN.wert`). Die Brücke reicht sie als `chicagoWertung` durch. Der Server rechnet den Endwert weiter selbst (`chEndwert`, bis Schritt 4) und lehnt jede Abweichung ab: ohne Wertung 400 „Diese Spielseite ist zu alt – bitte neu laden.“, bei falscher Zahl 400 „Die Wertung passt nicht zum Wurf.“, und der Zug bleibt unverändert. Neue Helfer: `chEndwert`, `chWertungPruefen`.

**Tests:** `chRuf` schickt beim Weitergeben die passende Wertung mit (auf dem Serverstand gerechnet), deshalb bleiben die HTTP-Tests grün. Neu `TestChicagoWertungGeprueft`: Endwert 220 (1 + 6 + 6), ohne Wertung abgelehnt, mit 270 abgelehnt, mit 220 angenommen, vier Würfel zählen nur zu dritt (300); über HTTP ohne Wertung 400, mit 999 400 (Zug bleibt offen), mit 150 200 und Annas Wert steht auf 150.

**Geprüft:** `go vet` 0, `go test -run Chicago` grün in allen vier Serverordnern; Node-Vergleich `gleich: 14 Wurffälle, 7 Dreh-Fälle` in beiden Ablagen; Brückenprüfung `BRUECKE OK` (mit Wertung, ohne, ohne Daten); Seitenprüfung im Browser mit gefüttertem Stand: Anzeige 165, Ereignis `chicago:weitergeben` mit `wert: 165`, keine Seitenfehler.

**Offen:** Zwei echte Online-Clients; Schritt 4 (Go-Wertung entfernen).

## 09.12.2026 · Chicago: Regelmodul auf der Seite, Prüfvektor angelegt

**Warum:** Nach der Reihenfolge im Abschnitt „Verbindlich“ ist Chicago das nächste Spiel. Schritt 1 lagert die Rechenregeln aus der Seite aus, Schritt 2 sichert die Übereinstimmung mit dem Server.

**Geändert (Schritt 1):** `spiele/brettspiele/chicago/chicago-regeln.js` (neu, 44 Zeilen) hält `wert` (1 = 100, 6 = 60, sonst Augenzahl), `istChic` (drei Einser), `maxWuerfe` (0 heißt 3) und `drehen` (zwei Sechser → eine Eins, drei → zwei; die übrige Sechs fällt weg). Die Seite lädt das Modul über `<script src="chicago-regeln.js">` und ruft es in `chWert`, `chIstChic`, `chMaxWuerfe` und `chDrehen`; die vier Rechenwege stehen nur noch im Modul. Alles andere (Runden, Filze, Bots, Oberfläche) ist unverändert.

**Prüfvektor:** `chicago_vektor_test.go` schreibt `chicago-vektor.json` (181 Zeilen) aus den Go-Regeln: 14 Würfe mit Wert und Chic, 7 Dreh-Fälle. `TestChicagoVektorPasst` prüft die Datei gegen `chWert`/`chIstChic`/`chDrehenSechser`. Neu schreiben: `CHICAGO_VEKTOR_SCHREIBEN=1 go test -run TestChicagoVektorSchreiben`.

**Vergleich:** `node arbeit/chicago_regeln_pruefen.js [Wurzel]` meldet `gleich: 14 Wurffälle, 7 Dreh-Fälle, alle Werte stimmen` für beide Ablagen.

**Geprüft:** `go build`/`go vet` 0, `go test -run Chicago` grün im Hauptordner; Seitenprüfung im Browser (Partie gegen Bots, Würfeln, Weitergeben): Modul geladen, Proben 300 / 162 / Chic ja / Drehen `[6,6,2] → [1,2]` / Wurfzahl 3, danach zeigten alle drei Spieler genau den Wert ihrer Würfel (65 = 1+2+2 mit sechs als 60; 8; 220), keine Seitenfehler.

**Offen:** Schritte 3 und 4 wie bei Zehntausend – Seite schickt die Wertung, Server prüft nur Hülle und Zusammenhang, Go-Regeln (`chWert`, `chIstChic`, `chAuswerten`) entfernen. Noch offen ist auch eine echte Online-Partie mit zwei Geräten.

## 09.12.2026 · 10.000: Prüfvektor in Go und Node abgesichert

**Warum:** Nach dem Entfernen der Go-Wertung war `zehntausend_vektor_test.go` gelöscht worden (er rechnete mit `ztPunkte`). Damit prüfte den Vektor nur noch Node. Seitdem hält der Vektor auch die Teile fest, die der Server weiter rechnet, und ein neuer Go-Test liest dieselbe Datei.

**Vektor:** `zehntausend-vektor.json` (1039 Zeilen) enthält jetzt `ziel` (10000), `einstieg` (350), `hoechstwert` (4000 = sechs Einser), die 14 bisherigen Fälle und 5 `abweisungen` (über 4000, nicht durch 50, falscher Unterschied, falsche Zugpunkte, Punkte ohne Würfel). Der Kopf `hinweis` sagte „Aus zehntausend.go geschrieben“ – das stimmt nicht mehr; an seiner Stelle steht ein Beschreibungssatz. Geschrieben wird die Datei mit `node arbeit/temp/zehntausend_vektor_bauen.js`; der Bau verglich alle 14 Fälle mit der alten Datei und fand **0 Abweichungen** (gleiche Regel, neuer Rechenweg).

**Go-Test:** `zehntausend_vektor_test.go` (130 Zeilen, in allen vier Serverordnern) prüft `ztZiel`, `ztEinstieg`, `ztHoechstwert`, je Fall `ztHatPunkte` und `ztSichere` (Rest, `dazu`, `alle`, gesicherte Würfel, Wurf- und Zugpunkte) und dass alle 5 Ablehnungen wirklich abgelehnt werden. Die Wertung selbst prüft er nicht – die rechnet der Server seit dem Umbau nicht mehr.

**Node:** `arbeit/zehntausend_regeln_pruefen.js` (64 → 80 Zeilen) prüft neu `ZIEL`, `EINSTIEG` und den Höchstwert, den es selbst aus allen 46656 Würfen nachrechnet; die 5 Ablehnungen lässt es aus, weil die Seite solche Werte nicht erzeugt.

**Geprüft:** `go build`, `go vet` 0; `TestZehnTausendVektorStimmt` und alle bisherigen ZehnTausend-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 14 Fälle, alle Werte stimmen`; Seite im Browser (Port 8097): Modul mit Ziel 10000, Einstieg 350, drei Einser 1000, vier Zweier 400, kein Punkt 0, freie Würfel 4; Partie gestartet, Wurf 1,5,3,3,1,4, die beiden Einser gewählt und gesichert → Zugpunkte 200, Stand bleibt, 0 Seitenfehler. Seite `23ef06b7…` (unverändert), Vektor `63221d7a…`, Server `69f67c66…` (unverändert), Test `f48059b1…`, Node-Skript `7625d760…` – je Ablage gleich. Sicherung in `arbeit/temp/sicherung-zehntausend`.

**Offen:** Eine Online-Partie mit zwei echten Clients wurde nicht gefahren; die Seite blieb in diesem Schritt unverändert.

## 09.12.2026 · 10.000: Fehlwurf nur noch als Kennzeichen

**Geändert:** `ZTFehlwurf` mit `nr`, `name`, `wuerfel`, `verloren`, `naechster` ist aus `zehntausend.go` gelöscht. `ZehnTausendGame.Fehlwurf` ist jetzt `bool` (JSON `fehlwurf: true`, bei `false` weggelassen). Name, Würfel und Verlust stehen weiter in der Notiz, die die Seite schon anzeigt. Der Zähler `fehlwurfZaehler` ist weg.

**Daten:** Das Feld schrumpft von 92 auf 17 Byte; ein typischer Stand mit Fehlwurf von 583 auf 508 Byte (75 Byte weniger, 13 %). Gespart wird bei jedem Stand, solange das Kennzeichen steht, also bis zur nächsten Aktion – bei 1-s-Abfrage je Gerät.

**Seite:** unverändert; sie liest `g.fehlwurf` schon als Wahrheitswert (`hinweis(g.note, g.fehlwurf ? "schlecht" : "")`).

**Geprüft online (Chromium, Seite über `aktion("stand")` gefüttert wie vom Connector):** Kennzeichen gesetzt und Anna am Zug → Notiz „Anna hat einen Fehlwurf (2 · 3 · 4 · 6 · 3) – 100 Punkte sind weg. Jetzt ist Anna dran.“, Klasse `hinweis schlecht`, Farbe `rgb(232,148,138)`. Kennzeichen gesetzt und Ben am Zug → „Warte auf Ben …“, Klasse `hinweis` ohne Rot (`rgb(200,217,207)`), weil der Wartetext den Vorrang hat. Ohne Kennzeichen und mit ganz fehlendem Feld: normale Meldung, kein Fehler.

**Geprüft:** `go build`/`go vet` 0, `go test -run ZehnTausend` grün in allen vier Ordnern; Test prüft jetzt Kennzeichen und Notiz statt der fünf Felder.

## 09.12.2026 · 10.000: Wächter und Wertungsabfrage zusammengefasst

**Go:** Die vier gleichen Wächter in `roll`, `weiter` und `sichern` stehen jetzt in einer Schließung `amZug(brauchtWurf)` im Handler. Sie prüft laufende Partie, eigenen Sitz, Reihe und – auf Wunsch – „schon gewürfelt“ beziehungsweise „noch nicht gewürfelt“, antwortet selbst (409/403) und gibt Spiel und Sitz zurück. `roll` behält seine Extra-Regel (409 „Du hast schon gewürfelt“), `sichern` braucht den Sitz für `ztBank`.

**Seite:** `wertungJetzt()` ruft `REGELN.buchung` mit den sieben Standwerten und der Auswahl einmal auf; `weiter` und `sichern` benutzen ihn. Die Regel bleibt allein in `zehntausend-regeln.js`.

**Brücke:** `zehntausendWertung(d)` reicht Auswahl, `punkte`, `dazu` und `zugPunkte` durch; `weiter` und `sichern` hängen dieselbe Funktion ein.

**Stand:** `zehntausend.go` 615 → 594 Zeilen, Seite 2803 → 2799, Brücke unverändert in der Länge (doppelte Funktion durch eine ersetzt).

**Geprüft:** `go build`/`go vet` 0, `go test -run ZehnTausend` grün in allen vier Ordnern; Node „gleich: 14 Fälle“ in beiden Ablagen; Brückenprüfung `BRUECKE OK` (voll, ohne Auswahl, ohne Daten); Seitenprüfung im Browser ohne Fehler, Klang `[6]` und `[6,4]`.

## 09.12.2026 · 10.000: Reste entfernt

**Geändert:** Die Aktion `merken` ist aus `zehntausend.go` gelöscht (`case "merken"`, 36 Zeilen). Kein Client rief sie auf: Seite und Brücke senden nur `wurf`, `weiter` und `sichern`. Mit ihr entfallen `TestZehnTausendMerkenHTTP` (69 Zeilen) und der `merken`-Zweig in `ztRuf`. Das Feld `Stufe` in `ztEingabe` ist weg (nichts las es). Der Kopfkommentar sagte „hier zählt der Server“ und nennt jetzt die Regeldatei der Seite.

**Stand:** `zehntausend.go` 615 Zeilen (vorher 654), `zehntausend_test.go` 541 (vorher 610).

**Geprüft:** `go build` und `go vet` 0; `go test -run ZehnTausend` in allen vier Serverordnern grün; Node-Vergleich „gleich: 14 Fälle“ in beiden Ablagen.

## 09.12.2026 · 10.000: Go-Bot entfernt

**Geändert:** `bot_zehntausend.go` ist gelöscht. Damit ist auch die dritte Kopie der Regel weg; sie steht nur noch in `spiele/brettspiele/zehntausend/zehntausend-regeln.js`. Entfernt sind `ztBotZug`, `ztBotAuswahl`, `ztBotGrenze`, `ztBotTreiben`, `ztBotWert`, `ztBotPunkte` und der Bot-Test `bot_wuerfel6_test.go`.

**Server:** `ZehnTausendGame` hat keine Felder `BotID`, `BotStufe`, `BotFrist` mehr. Der Stand-Endpunkt ruft keinen Bot mehr auf. Eine Revanche legt keine Computersitze an. `create` und `join` nehmen nur Menschen an; dort gab es nie einen Bot-Platz.

**Seite:** Der Bot ist der lokale Bot der Seite (`botZug`, `istBot`). Er rechnet mit `REGELN` und spielt offline wie bisher. Die Zeile, die online ein `botId` des Servers las, ist entfernt.

**Geprüft:** `go build`, `go vet` 0, `go test -run ZehnTausend` in allen vier Serverordnern grün. Node-Vergleich „gleich: 14 Fälle“ in beiden Ablagen. Browsertest gegen den Computer: Spiel startet mit „Spieler 10“ und „WilliKI0“, der Mensch würfelt fünfmal, danach würfelt der Bot mit sechs Würfeln, kein Seitenfehler.

**Offen:** Online-Partien haben keinen Computersitz; ein Bot spielt nur lokal auf dem Gerät.

## 09.12.2026 · 10.000: Server rechnet nicht mehr nach

**Geändert:** `ztPunkte` und `ztDreier` sind aus `zehntausend.go` entfernt (72 Zeilen). `ztSichere` übernimmt jetzt die Wertung der Seite und prüft nur noch: Punkte 0…4.000 und durch 50 teilbar (`ztHoechstwert`), `dazu` = `punkte` − alter `wurfPunkte`, `zugPunkte` = alter Stand + `dazu`, und keine Punkte ohne festgelegten Würfel. Die Auswahl wird weiterhin serverseitig geprüft: nur freie Würfel, nur Würfel, die zählen (`ztZaehlt`). Bust bleibt bei `ztHatPunkte`. Neu: `ztEingabe` (Rumpf), `ztSichereMitRumpf` (Wertung fehlt → 400 „Diese Spielseite ist zu alt“). Fehlt die Wertung, wird abgelehnt – `weiter` und `sichern` verlangen sie.

**Seite und Brücke:** Auch „weiter“ schickt jetzt `punkte`, `dazu`, `zugPunkte`; `sichern` tat es schon. Die Brücke reicht beide Wege durch.

**Go-Bot:** Er brauchte seine Wertung weiter; dafür standen `ztBotWert`/`ztBotPunkte` in `bot_zehntausend.go`. Beides ist im nächsten Schritt wieder entfernt worden.

**Tests:** `ztSichere` hat drei Rückgabewerte; die Tests rechnen ihre Wertung mit dem Testdoppel `ztTestPunkte`/`ztTestWerte`/`ztSichernTest`. `TestZehnTausendWertungGeprueft` prüft jetzt vier Ablehnungen: über 4.000, kein Vielfaches von 50, falscher Unterschied, Punkte ohne Würfel – und eine Annahme. `zehntausend_vektor_test.go` ist weg (er rechnete mit `ztPunkte`); der Vektor bleibt als Seitenprüfung.

**Geprüft:** `go build`, `go vet` 0, `go test -run ZehnTausend` fünfmal grün im Hauptordner; Node „gleich: 14 Fälle“; Seitenprüfung im Browser ohne Fehler, Klang `[6]` und `[1]`.

**Offen:** Zwei echte Online-Clients sind nicht gefahren; die vier Serverordner und beide Ablagen sind bytegleich nachgezogen.

## 09.12.2026 · 10.000: Seite schickt die Wertung, Server prüft sie

**Geändert:** Beim Sichern schickt die Seite `auswahl`, `punkte`, `dazu` und `zugPunkte` aus `ZehnTausendRegeln.buchung(...)` mit; die Brücke in `connector.html` reicht die drei Zahlen durch. Der Server rechnet die Wertung auf einer Kopie (`cloneZehnTausend` + `ztSichere`) nach und lehnt jede Abweichung mit 400 „Die Wertung passt nicht zu diesem Wurf.“ ab; ohne Wertung antwortet er mit 400 „Diese Spielseite ist zu alt – bitte neu laden.“ In den Stand kommt nur, was der Server selbst nachgerechnet hat.

**Tests:** Der Helfer `ztRuf` schickt beim Sichern die gleiche Wertung wie die Seite (auf einer Kopie gerechnet), deshalb bleiben `TestZehnTausendHTTP` und `TestZehnTausendMerkenHTTP` grün. Neu ist `TestZehnTausendWertungGeprueft`: ohne Wertung 400, mit erfundenen 1.100 statt 1.000 Punkten 400 und der Stand bleibt bei 0, mit richtigen 1.000 Punkten 200 und Annas Konto bei 1.000. Die drei Tests 20-mal am Stück grün.

**Geprüft:** `go build`, `go vet` 0, `go test -run ZehnTausend` grün in allen vier Serverordnern; Node-Vergleich „gleich: 14 Fälle“ in beiden Ablagen; Brückenprüfung `BRUECKE OK` in beiden Ablagen; Seitenprüfung im Browser (Bot-Partie) ohne Fehler, Klang `[6]` und `[6,5]`.

**Offen:** `ztPunkte`/`ztDreier` stehen noch im Server, weil er sie für die Nachrechnung braucht. Beim Entfernen muss die Kontrolle anders begründet werden (Grenzen und Auswahl statt Nachrechnen). Zwei echte Online-Clients sind nicht gefahren.

**Geändert:** `spiele/connector/zehntausend.go`, `…/zehntausend_test.go`, `…/connector.html` (beide Connector-Bäume), `spiele/brettspiele/zehntausend/zehntausend.html`; beide Ablagen bytegleich. Sicherung: `arbeit/temp/zehntausend-schritt3-2026-12-09/`.

## 09.12.2026 · 10.000: Regelmodul ausgelagert, Prüfvektor angelegt

**Warum:** Zehntausend ist das nächste Spiel, das seine Punkte in der Spielseite rechnen soll. Schritt 1 und 2 sind getan; die Netzwerkumstellung und das Entfernen der Go-Wertung folgen erst nach bestandenem Vergleich.

**Geändert:** `spiele/brettspiele/zehntausend/zehntausend-regeln.js` (neu, 145 Zeilen) hält `ZIEL`, `EINSTIEG`, `dreier`, `zaehlt`, `zaehle`, `punkte`, `hatPunkte`, `buchung` und `freieWuerfel`. Die Seite lädt es im Kopf und schreibt nur noch `const ZIEL = ZehnTausendRegeln.ZIEL`, `const REGELN = ZehnTausendRegeln`; `sichereAuswahl()` ruft `REGELN.buchung(...)`. Die alte Rechenlogik in `zehntausend.html` ist damit weg – ein Rechenweg, nicht zwei. Lokale Partie und Bots laufen unverändert.

**Regelfehler im Go-Server gefunden und behoben:** `ztSichere` zählte nur die neu ausgewählten Würfel. Nach dem Sichern von drei gleichen ließ sich der vierte gleiche deshalb nicht mehr nehmen. Gezählt wird jetzt die ganze Gruppe des Wurfs (neu ausgewählt **und** in diesem Wurf schon gesichert) – wie in der Seite und wie es die Regel „vier 2er = 400“ verlangt.

**Prüfvektor:** `spiele/connector/zehntausend_vektor_test.go` schreibt `spiele/brettspiele/zehntausend/zehntausend-vektor.json` (14 Fälle, 964 Zeilen) und prüft, dass der Vektor zur Go-Wertung passt. Fälle: drei Einser, vier und fünf und sechs Gleiche, eins+fünf, zwei gemischte Paare, kein Punkt, unvollständiger Satz, leere Auswahl, zweiter Schritt mit laufenden Zugpunkten, vierter gleicher nach drei gesicherten (einzeln und mit Einser), alle sechs gesichert, Fünfer nach gesicherten. Neu schreiben: `ZEHNTAUSEND_VEKTOR_SCHREIBEN=1 go test -run TestZehnTausendVektorSchreiben`.

**Vergleich:** `node arbeit/zehntausend_regeln_pruefen.js [Wurzel]` meldet `gleich: 14 Fälle, alle Werte stimmen` für Homepage und GitHub. Bei Abweichung nennt es Fall und beide Werte.

**Würfelklang:** Die Seite spielt `TGSound.wuerfel(n)` je Wurf genau einmal – offline und beim Bot mit der Zahl der freien Würfel (`ziele.length`), online mit der Zahl der freien Würfel aus dem Serverstand (`REGELN.freieWuerfel(S.gesichert)`), erkannt am gestiegenen `wuerfe`-Zähler. Vorher zählte der Online-Weg nur geänderte Augenzahlen und spielte bei gleichen Zahlen zu wenige Würfel.

**Geprüft:** `go build`, `go vet` 0; `go test -run ZehnTausend ./...` grün in allen vier Serverordnern (`TestZehnTausendHTTP` schätzte drei Einser mit 300 statt 1.000 Punkten – die Summe kommt jetzt aus `ztPunkte`; 30 Läufe je Ordner grün); Seitenprüfung im Browser (Bot-Partie, Würfeln, Sichern): Modul geladen, `ZIEL` 10000, `EINSTIEG` 350, Klang `[6]` nach dem ersten und `[6,5]` nach dem zweiten Wurf (ein Würfel behalten), keine Seitenfehler.

**Geändert:** `spiele/brettspiele/zehntausend/zehntausend.html`, `…/zehntausend-regeln.js`, `…/zehntausend-vektor.json`, `spiele/connector/zehntausend.go`, `spiele/connector/zehntausend_vektor_test.go`; beide Ablagen bytegleich. Sicherung: `arbeit/temp/zehntausend-schritt1-2026-12-09/` (Seite und Go-Datei vorher).

**Offen:** Netzwerkumstellung (Seite schickt Punkte), Entfernen von `ztPunkte`/`ztHatPunkte`/`ztDreier`/`ztZaehlt`, Online-Prüfung des Klangs mit zwei Clients. Kein Commit, kein Push.

---

## 09.12.2026 · Verbindlich: Regelverlagerung in die Spielseite

**Zweck:** Der Punktwert eines Spiels soll dort entstehen, wo er angezeigt wird – in der Spielseite. Der Server prüft dann nur noch Eingabe, Feld, Wertebereich und Spielzustand. Das gilt nicht für alle Spiele: Wo geheime Hände nötig wären, bleibt der Server Schiedsrichter. Dieser Abschnitt ist die Vorgabe für alle weiteren Umbauten.

### 1. Gruppe 1 – öffentliche Berechnungen

Kniffel, Zehntausend, Chicago, Shipcrew und Cabo können ihre öffentlich nachvollziehbaren Punktberechnungen schrittweise in die Spielseite verlagern.

- Die Seite berechnet den Wert.
- Der Server prüft Eingabe, Feld, Wertebereich und Spielzustand.
- Geheime oder serverkritische Entscheidungen bleiben serverseitig.
- Prüfvektoren sichern die Übereinstimmung der Implementierungen.
- Versionskennzeichen und Übergangsfristen werden pro Spiel dokumentiert – oder es wird in einem Zug umgestellt und ohne Frist abgeschlossen (so bei Kniffel).
- Fristen beginnen erst mit der tatsächlichen Einführung der neuen Seitenversion.

### 2. Gruppe 2 – geheime Spielinformationen

Poker, Schwimmen, MauMau, UNO, Arschloch, Mäxchen, Baccara, Siebzehn und Sechsundsechzig behalten ihre serverseitige Schiedsrichterfunktion.

- Keine Verlagerung der Wertungsentscheidung auf einen Client, wenn dafür geheime Hände offengelegt werden müssten.
- Gemeinsame Prüfvektoren sind erwünscht.
- Versionskennzeichen dürfen das Nachrichtenformat absichern, aber nicht die serverseitige Kontrolle ersetzen.

### 3. Gruppe 3 – bereits passende Architektur

Spiele wie Pig, bei denen die Seite bereits selbst rechnet und der Server nur speichert, werden zunächst lediglich geprüft und dokumentiert. Keine unnötigen Umbauten.

### 4. Kniffel

- `kniffel-vektor.json` bleibt im Kniffel-Spielordner (`spiele/brettspiele/kniffel/`).
- Die Go-Berechnung ist am 09.12.2026 entfernt; eine Übergangsfrist gibt es dafür nicht mehr.
- `kniffelWurf` bleibt serverseitig – die Würfel bestimmt der Server, nicht der Client.
- Höchstwert- und Hüllenprüfung bleiben serverseitig (`kniffelHoechstwert`, Bonus 0…100).
- Siegerermittlung über gespeicherte Werte bleibt serverseitig (`kniffelTotal`/`kniffelUpper`).
- Die Seitenregeln werden anschließend mit `node arbeit/kniffel_regeln_pruefen.js` gegen den Prüfvektor geprüft.

**Stand Kniffel (09.12.2026, abgeschlossen):** Die Seite rechnet Punkte, Zusatzbonus und Feldwahl; der Server prüft Wert (0…Höchstwert), Bonus (0…100), Feld und Spielzustand. Die Go-Regeln sind an diesem Tag entfernt, nicht erst nach einer Frist: `kniffelScoreFor` mit fünf Helfern, `kniffelWahlFeld`, `kniffelZusatzBonus`, Fassungs- und Fristprüfung – rund 180 der 694 Zeilen. `kniffel-vektor.json` bleibt im Spielordner und hält 24 Würfe, 6 Blätter, 5 Bonusfälle und 6 Wahlfälle (335 Werte) als Prüfdatei der Seite; geprüft mit `node arbeit/kniffel_regeln_pruefen.js`. Offene Tabs mit alter Seite bekommen bei „Sichern“ 400 und müssen neu laden – der bewusste Preis dafür, dass keine Frist abgewartet wird.

**Vektorprüfung in Go und Node (09.12.2026):** Kniffel bleibt bei der Aufteilung von oben – die Seite rechnet, der Server prüft die Hülle. Damit die Teile, die der Server weiter rechnet, nicht unbemerkt auseinanderlaufen, hält `kniffel-vektor.json` jetzt auch sie fest (1028 Zeilen): die 13 Felder in der Reihenfolge von `kniffelCategories` (sie entscheidet bei Gleichstand), den Höchstwert je Feld (aus allen 7776 Würfen im Modul gerechnet: 5, 10, 15, 20, 25, 30, 30, 30, 25, 30, 40, 50, 30) und je Blatt den oberen Teil und die Zahl der offenen Felder. Neu ist `kniffel_vektor_test.go` (76 Zeilen, in allen vier Serverordnern): er vergleicht `kniffelCategories`, `kniffelHoechstwert`, `kniffelTotal` (63 → 35 Bonus und Kniffel-Bonus), `kniffelUpper` und `kniffelRemaining` mit dem Vektor – die Punkte selbst prüft er nicht, die rechnet der Server seit dem Umbau nicht mehr. `arbeit/kniffel_regeln_pruefen.js` prüft zusätzlich Felder, Höchstwerte, oberen Teil und offene Felder (92 Zeilen, 374 Werte statt 335) und rechnet die Höchstwerte selbst aus allen 7776 Würfen nach. Der Kopf von `kniffel-regeln.js` sagte noch, der Vektor werde aus dem Go-Code geschrieben und von `kniffel_regeln_test.go` gelesen – beides stimmt seit dem Umbau nicht mehr; der Text nennt jetzt die beiden echten Prüfer. `kniffel.go` ist unverändert (`acfc364f…` in allen vier Ordnern). **Geprüft:** `go build`, `go vet` 0, `TestKniffelVektorStimmt` und alle bisherigen Kniffel-Tests grün in allen vier Ordnern; Node in beiden Ablagen `gleich: 374 Werte (24 Würfe, 6 Blätter, 5 Bonusfälle, 6 Wahlfälle)`; Seite im Browser (Port 8098): Modul mit 12 Ausgaben, 13 Felder in Serverreihenfolge, Kniffel 50, Full House 25, kleine Straße 30, Chance 29, oberer Teil 98, Zusatzbonus 100; Partie „Du gegen Krawinkel“ gestartet, ein Wurf gab 1, 2, 3, 4, 4 (Wurf 1 von 3), 0 Seitenfehler. Seite `18b173b1…`, Vektor `a9cfe03c…`, Test `be73b97e…`, Node-Skript `a5665e47…` – je Ablage gleich. Sicherung in `arbeit/temp/sicherung-kniffel`.

**Nachgesehen (09.12.2026, zweiter Blick):** Der neue Go-Test bleibt bei drei Prüfungen (Felder, Höchstwerte, Blätter) und hat keine doppelte. Entfallen sind die Konstante für den Vektorpfad und der Import `path/filepath` – der Pfad steht jetzt einmal im Aufruf `os.ReadFile` (80 → 76 Zeilen). Der Vektor trug ein Feld `stand`, das weder Go noch Node liest; es ist weg (1029 → 1028 Zeilen). Alle anderen Werte werden gelesen: Felder, Höchstwerte, oberer Teil und offene Felder von beiden Seiten, Würfe, Bonusfälle und Wahlfälle von Node, Gesamt und Kniffel-Bonus von beiden. Am Node-Skript ist nichts entfallen: jede Prüfung deckt einen anderen Wert ab (Felder, Höchstwerte aus allen 7776 Würfen, 13 Werte je Wurf, Gesamt, oberer Teil, offen, Bonus, Feldwahl).

### 5a. Skyjo (Punkt 6 begonnen, 09.12.2026)

**Einordnung:** Skyjo steht nicht in Gruppe 1, weil die Karten bis zum Rundenende geheim sind. Es ist auch nicht Gruppe 3: Die Seite rechnete die Rundenwerte doppelt (`punkteVon` und die Verdopplung des Finishers standen in `skyjo.html` und in `skyjo.go`). Darum wie bei Cabo: eine Regeldatei für die Seite, ein gemeinsamer Prüfvektor, der Server bleibt Schiedsrichter.

**Geändert:**
- Neu `spiele/kartenspiele/skyjo/skyjo-regeln.js` (32 Zeilen): `ziel` 100, `punkte(karten)` (entfernte Spalten zählen 0), `rundenWerte(spieler, finisher)` (Finisher verdoppelt sich, wenn er nicht unter allen anderen und nicht bei 0 liegt), `istEnde(gesamt)`.
- `skyjo.html` lädt das Modul und nutzt es an drei Stellen: `const ZIEL = SkyjoRegeln.ziel`, `punkteVon` als dünne Hülle, `rundeBeenden` über `SkyjoRegeln.rundenWerte`, Spielende über `SkyjoRegeln.istEnde`. Die eigene Verdopplungsrechnung ist weg.
- `skyjo.go`: die Rechnung stand mitten in `rundeBeenden`. Sie ist unverändert in `skyjoRundenWerte(g)` gezogen (29 Zeilen), `rundeBeenden` ruft sie auf. Kein Verhalten geändert.
- Neu `skyjo-vektor.json` mit 12 Fällen (entfernte Spalten, Finisher tiefer/gleich/höher, Finisher bei 0, negative Summen, zwei bis vier Spieler) und `skyjo_vektor_test.go`; `node arbeit/skyjo_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run 'Skyjo|BotSkyjo'` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 12 Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen, `ZIEL` 100, `rundeBeenden` mit Händen 5 und 7 (Finisher Sitz 1) liefert Werte [5, 14] und `verdoppelt: true` – dasselbe wie Vektorfall 4; 0 Seitenfehler.

**Offen:** Punkt 5 der Reihenfolge (Pig und andere Gruppe-3-Spiele prüfen) ist noch nicht gemacht. Kein Online-Spiel mit zwei Clients.

### 5b. Gruppe 3 geprüft (Punkt 5, 09.12.2026)

**Auftrag:** Prüfen, ob die Seite rechnet und der Server nur speichert. Keine Umbauten.

**Vorgehen:** Alle 17 Go-Spielserver mit Punktezeile oder einem Zahlenwert vom Client wurden gelesen (`grep` nach `Punkte +=`, `input.Hoehe|Punkte|Level|Sekunden`), dazu die Seiten der Kandidaten und die Einzelspieler-Spiele (Zahl der `/api/`-Aufrufe in der Seite).

| Spiel | Seite rechnet | Server | Ergebnis |
|---|---|---|---|
| Doodle Jump | Höhe und Punkte (`hoeheJetzt`, `punkteJetzt`), sendet `melde("hoehe", {hoehe, punkte})` | prüft Grenzen (`doodlePlausibel`: 0…`doodleMaxHoehe`, Grenze wächst mit der Laufzeit) und speichert den größten Wert | **passt zu Gruppe 3** |
| Pig | lokal ja (Wurf, 1, Sichern); online nur Absichten | würfelt selbst (`1+rand.Intn(6)`), addiert `sp.Punkte += sp.Runde`, prüft Ziel | Server rechnet, nicht Gruppe 3 |
| 1×1-Rennen | zeigt nur an | wertet Antworten, begrenzt `level` über `rechenLevelNormal` | Server rechnet |
| Quizshow | stellt Dauer und Punkttabelle ein | begrenzt `input.Sekunden` (5…120), Punkte (0…500, Falsch 0…200), wertet Antworten (`quizAntwort`) und addiert `Punkte +=` | Grenzen prüft der Server, Wertung auch |
| Tetris | sendet nur Eingaben | Engine im Server | Server rechnet |
| Bubble, Pong, Snake, Geckovolley, Uno, Domino, Galgen, Wortsuche, Mädn | zeigen den Serverstand | addieren Punkte selbst (`bubble.go:318`, `pong.go`, `snake.go:296`, `uno.go:325`, `domino.go:196`, `galgen.go:244`, `wortsuche.go:272`) | Server rechnet |
| Arkanoid, SameGame, Sokoban, Flipper, Bejeweled, Goldminer | rechnen im Browser | **kein** Server im Spiel (`0` Aufrufe `/api/`, Goldminer nennt das selbst in Zeile 292) | kein Server, also nichts zu speichern |

**Ergebnis:** Die Annahme aus Gruppe 3 stimmt nur für Doodle Jump. Dort rechnet die Seite, der Server prüft eine Obergrenze und speichert – genau das gewünschte Muster, ohne Umbau. Bei Pig und allen anderen Brettspielen rechnet der Server; bei den Einzelspieler-Spielen gibt es keinen Server, der etwas speichern könnte.

**Folge:** Kein Spiel aus Gruppe 3 wird umgebaut. Punkt 5 ist damit abgeschlossen. Prüfstand: keine Datei geändert, nur dieses Dokument; beide Ablagen gleich (`md5` verglichen).

### 6a. Sechsundsechzig (Gruppe 2, 09.12.2026)

**Einordnung:** Die Karten bleiben bis zum Stich geheim, die Punkte hängen an Stichen, Ansagen und Sperre. Darum bleibt der Server der Schiedsrichter (`sechsundsechzigPunkte`, `sechsundsechzigPunkteFuer`); die Seite bekommt eine Regeldatei und einen gemeinsamen Prüfvektor, wie bei Skyjo.

**Geändert:**
- Neu `spiele/kartenspiele/sechsundsechzig/sechsundsechzig-regeln.js` (45 Zeilen): `ziel` 66, `bummerl` 7, `farbe`, `wert`, `punktwert(karte)` (Ass 11, Zehn 10, König 4, Dame 3, Bube 2), `ansageWert(farbe, trumpf)` (40 in Trumpf, sonst 20), `punkteFuer(stand, sieger)` (gesperrt 3/2, Verlierer ohne Stich 3, Verlierer ≤ 32 Augen 2, sonst 1).
- `sechsundsechzig.js`: die eigenen Kopien von `punkte`, `punkteFuer` und der 40/20-Rechnung sind ersetzt, `START_BUMMEL` kommt aus dem Modul, die drei 66-Vergleiche laufen über `ziel`. `sechsundsechzig.html` lädt das Modul vor dem Spiel.
- `sechsundsechzig.go`: drei kleine Auszüge ohne Verhaltensänderung – `sechsundsechzigAnsageWert(farbe, trumpf)`, `sechsundsechzigAnsageZaehlt(stiche, ansage)` (Ansage ohne Stich zählt 0), Konstante `sechsundsechzigZiel = 66` statt der Zahl im Vergleich.
- Neu `sechsundsechzig-vektor.json` (24 Kartenwerte, 4 Ansagen, 9 Punkte-Fälle) und `sechsundsechzig_vektor_test.go`; `node arbeit/sechsundsechzig_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run 'Sechsundsechzig|BotSechs'` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 24 Karten, 4 Ansagen, 9 Punkte-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass 11, Neun 0, Ansage 40/20), lokale Bot-Partie startet, beide Spieler bei 7 Bummerl, 0 Seitenfehler. Alle vier Go-Kopien `fc2aa7fa…`, Test `99538fa3…`, Seite `cdf63b8b…`, Spiel `be58f44e…`, Modul `d0d44218…`, Vektor `1639ba74…` – je Ablage gleich.

**Nachtrag (09.12.2026):** Die Regel „Ansage ohne Stich zählt 0“ stand noch in `sechsundsechzig.js` (`if (p.ansage > 0 && p.stiche === 0) p.ansage = 0`). Sie liegt jetzt im Modul als `ansageZaehlt(stiche, ansage)`; die Seite ruft nur noch diese Funktion. Der Vektor hat dafür den Abschnitt `ansagenGueltig` mit 6 Fällen (0 Stiche mit 0/20/40 → 0, 1 Stich mit 20 → 20, 2 Stiche mit 40 → 40, 3 Stiche mit 0 → 0); `sechsundsechzig_vektor_test.go` prüft sie gegen `sechsundsechzigAnsageZaehlt`, das Node-Skript gegen das Modul. Nachgeprüft: `go test -run 'Sechsundsechzig|BotSechs'` grün in allen vier Ordnern; Node beidseitig `gleich: 24 Karten, 4 Ansagen, 6 Ansage-Gültig-Fälle, 9 Punkte-Fälle stimmen`; Seite (Port 8097) liefert `ansageZaehlt(0, 40) = 0`, `ansageZaehlt(1, 20) = 20`, ihr Quelltext enthält den Aufruf `SechsundsechzigRegeln.ansageZaehlt(` und **nicht** mehr `p.stiche === 0`, lokale Bot-Partie startet mit 7/7 Bummerl, 0 Seitenfehler. Neue Summen: Spiel `26f8bbf5…`, Modul `6509ae8d…`, Vektor `384b687e…`, Test `32af3252…` – je Ablage gleich. **Grenze:** Eine Runde mit Ansage und ohne Stich habe ich nicht durchgespielt; geprüft sind Modulwert, Quelltext der Seite und Vektor.

**Offen:** Kein Online-Spiel mit zwei Clients; die Wertung bleibt in Go, weil die Karten geheim sind.

### 6b. Schwimmen (Gruppe 2, 09.12.2026)

**Einordnung:** Die Hände sind bis zur Auswertung geheim, und der Verlierer wird über die niedrigsten Punkte bestimmt. Darum bleibt der Server der Schiedsrichter (`schwimmPoints`, `schwimmIsFeuer`, `schwimmFinishRound`); die Seite bekommt eine Regeldatei und einen gemeinsamen Prüfvektor.

**Geändert:**
- Neu `spiele/kartenspiele/schwimmen/schwimmen-regeln.js` (44 Zeilen): `ziel` 31, `suits`, `werte`, `kartenPunkte` (Ass 11, König/Dame/Bube 10), `handPunkte` (beste Farbe, drei gleiche Werte 30,5), `istFeuer` (drei Asse), `punkteText` („30½“).
- `schwimmen.js`: die eigenen Kopien von `kartenPunkte`, `handPunkte`, `punkteText` und `istFeuer` sind durch Hüllen auf das Modul ersetzt, `SUITS` kommt aus dem Modul, die zwei 31-Prüfungen laufen über `ziel`. `schwimmen.html` lädt das Modul vor dem Spiel.
- `schwimmen.go`: Konstante `schwimmZiel = 31` statt der Zahl an zwei Stellen; die Rechenfunktionen bleiben unverändert.
- Neu `schwimmen-vektor.json` (32 Kartenwerte, 13 Hände, 4 Feuer-Fälle, 4 Texte) und `schwimmen_vektor_test.go`; `node arbeit/schwimmen_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Schwimm` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 32 Karten, 13 Hände, 4 Feuer-Fälle, 4 Texte stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass 11, König 10, drei Siebenen 30,5, beste Farbe 20, Feuer ja, Text „30½“), lokale Bot-Partie startet mit Punktestand 20, 0 Seitenfehler. Alle vier Go-Kopien `222b667d…`, Test `0cd667be…`, Seite `804e00c7…`, Spiel `3c248904…`, Modul `3d40cf5b…`, Vektor `72eb3847…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Beim Nachsehen fielen vier Punkte auf. **(1) Tote Hülle:** `kartenPunkte` in `schwimmen.js` hatte keinen Aufrufer mehr (das Modul rechnet die Kartenwerte in `handPunkte` selbst) – entfernt. **(2) Doppelte Wertliste:** `VALUES` stand zusätzlich im Spiel; jetzt `SchwimmenRegeln.werte`, die Liste liegt einmal im Modul. **(3) Doppelte Verlierer-Regel:** „wer die wenigsten Punkte hat, verliert ein Leben“ stand in `schwimmen.js` (zweimal, Rundenende und Aufdeck-Ansicht) und in `schwimmFinishRound`. Neu `niedrigste(punkte)` im Modul (leere Liste → 0) und `schwimmNiedrigste(punkte)` in Go, beide benutzt. **(4) 31 in der Anzeige** bleibt als Spielname stehen; die Rechnung nutzt `ziel`.

**Stand nach der Prüfung:** Modul 51 Zeilen mit `ziel`, `suits`, `werte`, `kartenPunkte`, `handPunkte`, `istFeuer`, `niedrigste`, `punkteText`. Vektor um `niedrigste` erweitert (5 Fälle: `[24,20,30.5]→20`, `[0,0,12]→0`, `[31,31]→31`, `[30.5,31]→30.5`, `[]→0`). Geprüft: `go test -run Schwimm` grün in allen vier Ordnern; Node beidseitig `gleich: 32 Karten, 13 Hände, 4 Feuer-Fälle, 4 Texte, 5 Niedrigste-Fälle stimmen`; Seite (Port 8097) `niedrigste([24,20,30.5]) = 20`, `niedrigste([]) = 0`, `werte.length = 8`, Quelltext ohne `punkte === 30.5`, ohne `karte.value === "A"` und ohne `Infinity`, lokale Bot-Partie startet, 0 Seitenfehler. Neue Summen: Spiel `1337cc10…`, Modul `7e9d4a1c…`, Vektor `dfdf2e6b…`, Go `32d1560a…`, Test `f79d779d…` – je Ablage gleich. **Grenze:** Eine Runde bis zur Wertung habe ich nicht durchgespielt.

**Offen:** Kein Online-Spiel mit zwei Clients; die Wertung bleibt in Go, weil die Hände geheim sind.

### 6c. Poker (Gruppe 2, 09.12.2026)

**Einordnung:** Die Hände der Mitspieler bleiben bis zum Showdown geheim, der Sieger hängt am besten Blatt. Darum bleibt der Server der Schiedsrichter (`pokerWert5`, `pokerBest`); die Seite bekommt eine Regeldatei und einen gemeinsamen Prüfvektor.

**Geändert:**
- Neu `spiele/kartenspiele/poker/poker-regeln.js` (99 Zeilen): `rang(karte)`, `wert5(karten)` (Kategorie 0–8 mal 16^5 plus fünf Stichwerte), `best(karten)` (beste Fünf aus bis zu sieben). Der Aufbau der Zahl ist derselbe wie in Go.
- `poker.js`: 2.614 Zeichen eigene Bewertung (`pokerRang`, `pokerWert5`, `pokerBest`, 92 Zeilen) sind durch drei Hüllen auf das Modul ersetzt. `poker.html` lädt das Modul vor dem Spiel.
- `poker.go`: **unverändert** – Rang und Bewertung waren schon sauber getrennt.
- Neu `poker-vektor.json` (13 Ränge, 12 Fünf-Karten-Fälle, 6 Best-Fälle). Der Vektor speichert Kategorie und Stichwerte, nicht die gepackte Zahl; Go-Test und Node-Skript zerlegen sie (`wert >> 20` und die fünf 4-Bit-Gruppen) und prüfen getrennt.

**Tests:** `go build`, `go vet` 0; `go test -run Poker` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 13 Ränge, 12 Fünf-Karten-Fälle, 6 Best-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass 14, König 13, Royal Flush aus fünf = `best`, höherer Kicker gewinnt, gleiche Kicker gleich, vier Karten geben 0), ihr Quelltext enthält keine eigene Bewertung mehr und ruft `PokerRegeln.best(`, lokale Bot-Partie startet, 0 Seitenfehler. Seite `de78fdbe…`, Spiel `6e327086…`, Modul `999350b5…`, Vektor `5e2c0c7f…`, Test `0fea33b8…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; die Wertung bleibt in Go, weil die Hände geheim sind.

### 6d. MauMau (Gruppe 2, 09.12.2026)

**Einordnung:** MauMau hat keine Punkte – Sieger ist, wer zuerst leer ist. Die Entscheidungen sind: welche Karte passt, welche Karte taugt als erste offene, und was tun 7 und 8. Die Hände sind geheim, darum bleibt der Server der Schiedsrichter (`maumauPlayable`, `maumauFinishTurn`).

**Geändert:**
- Neu `spiele/kartenspiele/maumau/maumau-regeln.js` (34 Zeilen): `spielbar(karte, oben, wunsch)`, `startkarteErlaubt(wert)`, `ziehtKarten(wert)` (7 → 2), `ueberspringt(wert)` (7 oder 8).
- `maumau.js`: die eigene Prüfung ist durch das Modul ersetzt (Ausspielen, Ziehen, Startkarte, Effekte von 7 und 8). `maumau.html` lädt das Modul vor dem Spiel.
- `maumau.go`: drei Helfer gezogen – `maumauStartkarte`, `maumauZiehtKarten`, `maumauUeberspringt` – und der `switch` in `maumauFinishTurn` benutzt sie; die Doppelung `case "7"`/`case "7", "8"` ist aufgelöst.
- Neu `maumau-vektor.json` (9 Spielbar-Fälle, 8 Startkarten, 8 Effekte) und `maumau_vektor_test.go`; `node arbeit/maumau_regeln_pruefen.js` prüft das Modul.

**Eine Abweichung gefunden und angeglichen:** Ohne offene Karte sagte Go „passt“, die Seite „passt nicht“. Jetzt gilt überall Go: ohne offene Karte passt jede Karte (kommt im Spiel nicht vor, ist aber im Vektor festgehalten).

**Tests:** `go build`, `go vet` 0; `go test -run Mau` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 9 Spielbar-Fälle, 8 Startkarten, 8 Effekte stimmen`; Seite im Browser (Port 8097): Modul geladen (gleiche Farbe ja, gleicher Wert ja, Bube ja, falsche Farbe nein, Wunschfarbe ja, 7 als Startkarte nein, 7 zieht 2, 8 setzt aus), Quelltext ohne eigene Prüfung und mit `MauMauRegeln.spielbar(`, lokale Bot-Partie startet, 0 Seitenfehler. Seite `24762c09…`, Spiel `2704ad6f…`, Modul `f23c7e28…`, Vektor `f9ee71cd…`, Go `37f86eb7…`, Test `9dd2f279…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Zwei Punkte fielen auf. **(1) Zwei Zweige mit fester Zahl:** `effekt` prüfte erst `karte.value === "7"`, dann `=== "8"`, und im 8-Zweig stand die Frage `ueberspringt(...) ? 2 : 1`, obwohl dort immer 8 gilt. Jetzt gibt es **einen** Zweig über `MauMauRegeln.ueberspringt(karte.value)`; die Zahl der Karten kommt aus `ziehtKarten`, der Text der Meldung richtet sich nach `zieht`. Damit rufen beide Modulfunktionen die Seite auch wirklich auf. **(2) Restliche „7“/„8“ in `maumau.js`** stehen nur noch in der Bot-Abstufung (Gewichte 10/8/6/5) – das ist Spielstrategie, keine Regel, und bleibt.

**Stand nach der Prüfung:** Modul unverändert 34 Zeilen (`spielbar`, `startkarteErlaubt`, `ziehtKarten`, `ueberspringt`), `maumau.js` von 1.384 auf 1.378 Zeilen, zwei Prüfungen weniger im Effekt-Zweig. Geprüft: `go test -run Mau` grün in allen vier Ordnern (Go unverändert); Node beidseitig `gleich: 9 Spielbar-Fälle, 8 Startkarten, 8 Effekte stimmen`; Seite (Port 8097) `ueberspringt("8") = true`, `ueberspringt("9") = false`, Quelltext ohne `karte.value === "7"` und ohne `karte.value === "8"`, mit `MauMauRegeln.spielbar(` und `MauMauRegeln.ueberspringt(`, lokale Bot-Partie startet, 0 Seitenfehler. Neue Summe: Spiel `c00c97d5…`, Modul unverändert `f23c7e28…` – je Ablage gleich. **Grenze:** Eine Partie bis zum Sieg und den Effekt einer 8 auf dem Tisch habe ich nicht durchgespielt.

**Offen:** Kein Online-Spiel mit zwei Clients; die Prüfung bleibt in Go, weil die Hände geheim sind.

### 6e. UNO (Gruppe 2, 09.12.2026)

**Einordnung:** UNO hat Punkte, aber nur eine Regel entscheidet sie: der Kartenwert. Dazu kommt, was auf die offene Karte passt. Die Hände sind bis zur Auswertung geheim, darum bleibt der Server der Schiedsrichter (`unoPlayable`, `unoKartenWert`, `unoRundeAuswerten`).

**Geändert:**
- Neu `spiele/kartenspiele/uno/uno-regeln.js` (34 Zeilen): `ziel` 500, `kartenWert` (Aktionskarten 20, schwarze Karten 50, Zahlen wie geschrieben), `passtAuf(karte, oben, farbe)` (schwarz immer, sonst Farbe oder Wert), `handWert(hand)`.
- `uno.html`: `ZIEL` kommt aus dem Modul; `kartenWert` und `passtAuf` sind Hüllen um das Modul; die Rundenauswertung summiert mit `UnoRegeln.handWert(p.hand)` statt in einer eigenen Schleife. Das Modul lädt vor dem Spielskript. Kein eigener Code für Kartenwerte oder Passen mehr.
- `uno.go`: neu `unoHandWert(hand)`; `unoRundeAuswerten` benutzt es. `unoPlayable` und `unoKartenWert` waren schon sauber und bleiben.
- Neu `uno-vektor.json` (18 Karten, 8 Pass-Fälle, 4 Hände, Ziel 500) und `uno_vektor_test.go`; `node arbeit/uno_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Uno` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 18 Karten, 8 Pass-Fälle, 4 Hände stimmen`; Seite im Browser (Port 8097): Modul geladen (`skip` 20, `wild4` 50, `9` 9, gleiche Farbe ja, andere Farbe nein, gewählte Farbe ja, Hand aus 7 und `wild` 57), Quelltext ohne `k.farbe===spiel.farbe` und ohne die eigene 50-Regel, mit `UnoRegeln.passtAuf(` und `UnoRegeln.handWert(`, lokale Bot-Partie startet (Phase `spielen`), 0 Seitenfehler. Seite `40be9b93…`, Modul `0f48452e…`, Vektor `15f7af4f…`, Go `19cb973e…` (14 Zeilen geändert), Test `305ea644…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Zwei Punkte, beide behoben. **(1) Verhalten der Hülle:** `passtAuf` lieferte ohne Spiel `false`, vorher `true`. Das war eine ungewollte Änderung an der Anzeige; jetzt gilt wieder `if(!spiel)return true;`, danach erst das Modul. **(2) Tote Hülle:** `kartenWert(k)` rief nach dem Umbau niemand mehr auf (die Rundenauswertung nimmt `UnoRegeln.handWert`) – entfernt. Das Modul selbst bleibt bei 34 Zeilen und vier Ausgaben (`ziel`, `kartenWert`, `passtAuf`, `handWert`); jede hat einen Aufrufer (Vektor, Seite, Go).

**Stand nach der Prüfung:** `uno.html` 1.773 → 1.768 Zeilen, eine Hülle und vier Zeilen weniger; Go unverändert. Geprüft: `go test -run Uno` grün in allen vier Ordnern; Node beidseitig `gleich: 18 Karten, 8 Pass-Fälle, 4 Hände stimmen`; Seite (Port 8097) ohne `function kartenWert`, mit `if(!spiel)return true;`, `UnoRegeln.passtAuf(` und `UnoRegeln.handWert(`, Modulwerte wie oben, lokale Bot-Partie startet, 0 Seitenfehler. Neue Summe: Seite `b1f5a15d…`, Modul unverändert `0f48452e…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; eine Runde bis zur Auswertung und die Wirkung von `+2`, `+4` und Aussetzen habe ich nicht durchgespielt. Die Prüfung bleibt in Go, weil die Hände geheim sind.

### 6f. Arschloch (Gruppe 2, 09.12.2026)

**Einordnung:** Arschloch hat keine Punkte, nur Plätze. Geteilt sind vier Regeln: die Wertetabelle (2 bis Ass), was auf einen Stich passt (gleiche Anzahl, höherer Wert), der Kartentausch nach der Runde (2 Karten, bei drei Spielern 1; Vize 1) und die Rangnamen. Die Hände sind geheim, darum bleibt der Server der Schiedsrichter (`arschPlayable`, `arschAktion`).

**Geändert:**
- Neu `spiele/kartenspiele/arschloch/arschloch-regeln.js` (52 Zeilen): `werte`, `maxStich` 4, `erlaubt(hand, need, trickRang)`, `tauschPaare(n)`, `rangName(rang, n)`.
- `arschloch.js`: die eigene Wertetabelle kommt aus dem Modul; `spielbareIndizes` ruft `ArschlochRegeln.erlaubt`; die drei Stellen mit der festen 4 (lokale Auswahl, Legen, Online-Legen) nehmen `maxStich`; `rangName` ist gelöscht, alle fünf Aufrufer nutzen das Modul; `kartenTauschenRunde` läuft über `tauschPaare`. `arschloch.html` lädt das Modul vor dem Spiel.
- `arschloch.go`: neu `arschErlaubt` (der Körper von `arschPlayable`), `arschTauschPaare` und der Typ `arschTauschPaar`; `arschPlayable` und `arschExchange` benutzen sie. Die Fehlermeldungen in `arschAktion` bleiben, weil sie den Grund nennen.
- Neu `arschloch-vektor.json` (13 Werte, 6 Erlaubt-Fälle, 4 Tausch-Fälle, 8 Rang-Fälle, `maxStich` 4) und `arschloch_vektor_test.go`; `node arbeit/arschloch_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Arsch` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 13 Werte, 6 Erlaubt-Fälle, 4 Tausch-Fälle, 8 Rang-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass = 14, Paar 9 auf 7 erlaubt `[0,1]`, 6 auf 7 nicht, Tausch bei 4 Spielern 1↔4 zwei und 2↔3 eine Karte, Rang 2 bei 3 Spielern „Vizepräsident“, `maxStich` 4), Quelltext ohne eigene Gruppenprüfung und ohne `rangName`, ohne feste 4, mit `ArschlochRegeln.erlaubt(`, `.tauschPaare(` und `.rangName(`, lokale Partie gegen den Computer startet (`laeuft: true`, 18 Karten), 0 Seitenfehler. Seite `1e96dc77…`, Spiel `e030aac6…`, Modul `7500de75…`, Vektor `70bbaa47…`, Go `07c93139…` (42 Zeilen plus, 21 minus), Test `5c684198…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Drei Punkte, alle behoben. **(1) Vier Kopien derselben Prüfung:** „gleiche Anzahl, höherer Wert, höchstens vier“ stand in der Seite viermal (Auswahl, lokales Legen, Online-Auswahl, Online-Legen) und in Go dreimal mit eigenen Meldungen. Jetzt gibt es `stichFehler(anzahl, rang, need, trickRang)` im Modul und `arschStichFehler` in Go; der Grund (`anzahl`, `rang`, `zu-viele`, `leer`) wählt in Go die Meldung, die Seite prüft nur auf „nicht leer“. **(2) Doppelter Zweig:** `spielbareIndizes` baute den leeren Stich selbst nach, obwohl `erlaubt(hand, 0, 0)` dasselbe tut – jetzt zwei Zeilen. **(3) Feste 4 in der Seite:** alle ersetzt; die Seite kennt die Grenze nur noch über das Modul.

**Stand nach der Prüfung:** Modul 52 → 63 Zeilen (`stichFehler` kam dazu), `arschloch.js` 1.762 → 1.751 Zeilen, Go-Test 110 → 128 Zeilen (7 Stich-Fälle). Vektor um `stich` erweitert (7 Fälle). Geprüft: `go build`, `go vet` 0; `TestArschlochVektorStimmt` grün, `go test -run Arsch` grün in allen vier Ordnern; Node beidseitig `gleich: 13 Werte, 6 Erlaubt-Fälle, 7 Stich-Fälle, 4 Tausch-Fälle, 8 Rang-Fälle stimmen`; Seite (Port 8097) `stichFehler`: gültig `""`, Wert zu niedrig `rang`, falsche Anzahl `anzahl`, fünf Karten `zu-viele`; Quelltext ohne feste 4, ohne `!== g.need`, ohne eigene Gruppenprüfung, mit `ArschlochRegeln.stichFehler(`; lokale Partie startet (`laeuft: true`, 18 Karten), 0 Seitenfehler. Neue Summen: Spiel `149437cc…`, Modul `7efbebc1…`, Vektor `6411054e…`, Go `379bcd41…`, Test `e930f280…` – je Ablage gleich. **Grenze:** Keinen echten Zug gegen den Server gesendet, also die Go-Meldungen nicht im Spiel gesehen.

**Offen:** Kein Online-Spiel mit zwei Clients; eine Runde bis zum Kartentausch und ein Stich mit zwei Karten habe ich nicht durchgespielt. Die Prüfung bleibt in Go, weil die Hände geheim sind.

### 6g. Mäxchen (Gruppe 2, 09.12.2026)

**Einordnung:** Mäxchen hat keine Punkte, nur Leben (3 zu Beginn). Geteilt sind vier Regeln: die Kombination aus zwei Würfeln, die Rangfolge (Mäxchen 2-1 = 1000, Pasche 500 + Auge, sonst Hoch*10 + Tief), die Gültigkeit einer Ansage und die nächste Ansage über einer stehenden. Die Würfel sind bis zum Aufdecken geheim, darum bleibt der Server der Schiedsrichter (`mxRang`, `mxGueltig`, `mxAufdecken`).

**Geändert:**
- Neu `spiele/brettspiele/maexchen/maexchen-regeln.js` (49 Zeilen): `startEuro` 3, `combo(a, b)`, `istMax`, `rang`, `gueltig`, `alle()` (21 Ansagen aufsteigend), `naechste(c)`.
- `maexchen.js`: eigene `rang`, `gueltig`, `istMax`, `combo`, `alleCombos` und `naechsteCombo` sind gelöscht; alle 26 Aufrufe gehen an das Modul, `COMBOS` kommt aus `MaexchenRegeln.alle()`, `START_EURO` aus `startEuro`. `maexchen.html` lädt das Modul vor dem Spiel.
- `maexchen.go`: neu `mxIstMax`; `mxRang` benutzt es. `mxAlleCombos` und `mxNaechsteCombo` standen schon in `bot_maexchen.go` und bleiben.
- Neu `maexchen-vektor.json` (21 Kombinationen mit Rang, Reihenfolge, 6 Gültig-Fälle, 5 Nächste-Fälle, 3 Combo-Fälle, `startEuro` 3) und `maexchen_vektor_test.go`; `node arbeit/maexchen_regeln_pruefen.js` prüft das Modul.

**Ein Fehler im ersten Vektor, gefunden vom Go-Test:** Ich hatte „nach 3-2 kommt 3-3“ eingetragen. Richtig ist 4-1, weil 3-3 als Pasch den Rang 503 hat. Der Test hat den Fehler gezeigt, der Vektor ist berichtigt.

**Tests:** `go build`, `go vet` 0; `go test -run Maex` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 21 Kombinationen, 6 Gültig-Fälle, 5 Nächste-Fälle, 3 Combo-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (2-1 = 1000, 6-6 = 506, 1-1 = 501, 6-5 = 65, nach 6-5 kommt 1-1, nach 2-1 nichts, 21 Ansagen, 1-6 ungültig, Start 3), Quelltext ohne eigene `rang`/`naechsteCombo`/feste 3, mit `MaexchenRegeln.rang(` und `MaexchenRegeln.alle(`, lokale Partie startet (`laeuft: true`, Würfel im Bild), 0 Seitenfehler. Seite `4a8b3101…`, Spiel `50281b95…`, Modul `b9e5c405…`, Vektor `c0255e2e…`, Go `c3aaf6ea…` (7 Zeilen plus, 1 minus), Test `1a52c9f7…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Zwei Punkte, beide behoben. **(1) „Höher als die Ansage“ stand sechsmal in der Seite** (Startvorschlag, Ansage-Prüfung, Vorschau, Bot, zwei Filter) und in Go an zwei Stellen. Jetzt gibt es `hoeher(neu, alt)` im Modul und `mxHoeher` in Go; `mxSage` und der Bot benutzen sie. **(2) `vorschlagFuer`** war ein Drei-Zeilen-Umschlag um `naechste` – jetzt eine Zeile. Der Vorschlag 6-5 ohne stehende Ansage bleibt in der Seite, weil Go diesen Fall nicht kennt.

**Ein Fehler im Vektor, gefunden vom Go-Test:** Der Fall „ohne Ansage“ ließ sich in Go nicht abbilden. Go hat keinen leeren Zustand, und ein Null-Paar 0-0 zählt als Pasch mit Rang 500. Der Fall ist aus dem Vektor entfernt; die Seite prüft ihn weiter über `!alt` im Modul. **Grenze:** `rang` und `istMax` behalten ihre Null-Prüfung, weil `ansageAuswahl()` null liefern kann.

**Stand nach der Prüfung:** Modul 49 → 54 Zeilen (`hoeher` kam dazu), `maexchen.js` 1.309 → 1.308 Zeilen, Go-Test 111 → 132 Zeilen (5 Höher-Fälle). Geprüft: `go build`, `go vet` 0; `TestMaexchenVektorStimmt` grün, `go test -run Maex` grün in allen vier Ordnern; Node beidseitig `gleich: 21 Kombinationen, 6 Gültig-Fälle, 5 Nächste-Fälle, 5 Höher-Fälle, 3 Combo-Fälle stimmen`; Seite (Port 8097) `hoeher`: 6-6 über 6-5 ja, 6-5 über 6-5 nein, 3-2 ohne Ansage ja; Quelltext mit `MaexchenRegeln.hoeher(` und ohne `rang(…) > rang(…)`; lokale Partie startet, 0 Seitenfehler. Neue Summen: Spiel `889002e0…`, Modul `77019c78…`, Vektor `615ff956…`, Go `1125a9f3…`, Bot `8ba9e4aa…`, Test `4c168bf2…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; eine Runde bis zum Aufdecken und ein Leben weniger habe ich nicht durchgespielt. Die Prüfung bleibt in Go, weil die Würfel geheim sind.

### 6h. Baccara (Gruppe 2, 09.12.2026)

**Einordnung:** Baccara hat Geld statt Punkte. Geteilt sind vier Regeln: der Kartenwert (Ass 1, Zehn und Bilder 0), die Punkte (nur die Einerstelle), der Zug der Bank (die Tabelle mit der dritten Ponte-Karte) und der Ausgang (Ponte gewinnt, Gleichstand, Bank gewinnt). Dazu die vier Startwerte. Die Karten sind bis zum Aufdecken geheim, darum bleibt der Server der Schiedsrichter (`baccaraBankZug`, `baccaraAbrechnen`).

**Geändert:**
- Neu `spiele/kartenspiele/baccara/baccara-regeln.js` (46 Zeilen): `kasse` 1000, `schritt` 10, `bankMin` 100, `pakete` 6, `wert`, `punkte`, `bankZieht(bankPunkte, dritte)` (`dritte` = -1 heißt: Ponte hat zwei Karten), `ausgang(ponte, bank)`.
- `baccara.js`: eigene `wert` und `punkte` gelöscht, die Ziehtabelle durch `bankZieht` ersetzt, der Ausgang kommt aus `ausgang`, die vier Startwerte aus dem Modul. `baccara.html` lädt das Modul vor dem Spiel.
- `baccara.go`: neu `baccaraBankZieht` und `baccaraAusgang`; `baccaraBankZug` und `baccaraAbrechnen` benutzen sie. Die tote Bedingung `punkte <= 7` beim Ziehen ist entfallen (die Tabelle liefert für 7 bis 9 schon „bleibt“).
- Neu `baccara-vektor.json` (13 Werte, 7 Punkte-Fälle, 15 Bank-Fälle, 4 Ausgang-Fälle, vier Startwerte) und `baccara_vektor_test.go`; `node arbeit/baccara_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Baccara` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 13 Werte, 7 Punkte-Fälle, 15 Bank-Fälle, 4 Ausgang-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass 1, König 0, 7+5 = 2, Bank 3 mit dritter 8 bleibt, mit dritter 7 zieht, Bank 5 mit zwei Karten zieht, Ponte 9 gegen 7 gewinnt, 7 gegen 7 Gleichstand), Quelltext ohne eigene `wert`/`punkte`/Ziehtabelle, mit `BaccaraRegeln.bankZieht(` und `.ausgang(`, lokale Partie startet (`laeuft: true`), 0 Seitenfehler. Seite `c886490f…`, Spiel `c8562fac…`, Modul `0e042227…`, Vektor `9f892ef0…`, Go `23e37ff6…` (44 Zeilen plus, 25 minus), Test `e9f4b03e…` – je Ablage gleich.

**Nachtrag Prüfung (09.12.2026):** Drei Punkte, alle behoben. **(1) Der Ponte-Zug fehlte im Modul:** „Naturel, ziehen, Wahl bei 5, stehen“ stand doppelt (Seite und Go). Jetzt gibt es `ponteZug(ponte, bank)` und `baccaraPonteZug`. **(2) Toter Zweig:** Der Fall „Der Ponte ist überkauft“ konnte nie eintreten, weil 9 schon unter „Naturel“ fällt – in Seite und Go entfernt. **(3) Doppelter Aufruf:** `ausgang(p, b)` lief zweimal; jetzt einmal, und die Meldung kommt aus demselben Wert.

**Stand nach der Prüfung:** Modul 46 → 55 Zeilen (`ponteZug` kam dazu), `baccara.js` 1.766 → 1.764 Zeilen, Go-Test 95 → 111 Zeilen (8 Ponte-Fälle). Vektor um `ponteZug` erweitert. Geprüft: `go build`, `go vet` 0; `TestBaccaraVektorStimmt` grün, `go test -run Baccara` grün in allen vier Ordnern; Node beidseitig `gleich: 13 Werte, 7 Punkte-Fälle, 8 Ponte-Fälle, 15 Bank-Fälle, 4 Ausgang-Fälle stimmen`; Seite (Port 8097) `ponteZug`: 9 gegen 7 naturel, 4 gegen 3 ziehen, 5 gegen 2 wahl, 7 gegen 6 stehen, 7 gegen 8 naturel; Quelltext ohne „überkauft“, mit genau einem `BaccaraRegeln.ausgang(`; lokale Partie startet, 0 Seitenfehler. Neue Summen: Spiel `486929db…`, Modul `250bc477…`, Vektor `9d3f168a…`, Go `403d431b…`, Test `06bcd837…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; eine Runde bis zur Abrechnung und ein Bankwechsel habe ich nicht durchgespielt. Die Prüfung bleibt in Go, weil die Karten geheim sind.

### 6i. Siebzehn (Gruppe 2, 09.12.2026)

**Einordnung:** Siebzehn ist das letzte Spiel der Gruppe 2. Geteilt sind sechs Regeln: die Kartensumme (Asse 11, dann 1), die Kartennamen samt Handnamen, Blackjack (21 mit zwei Karten), Feuer (zwei Asse als erste zwei Karten), die Bankgrenze 17 und der Ausgang (überkauft, gewonnen, Gleichstand, verloren). Dazu die vier Startwerte. Die Karten sind bis zum Aufdecken geheim, darum bleibt der Server der Schiedsrichter (`siebzehnSumme`, `siebzehnAbrechnen`).

**Geändert:**
- Neu `spiele/kartenspiele/siebzehn/siebzehn-regeln.js` (60 Zeilen): `kasse` 1000, `schritt` 10, `bankMin` 100, `maxSpieler` 6, `summe`, `kartenName`, `name`, `blackjack`, `feuer`, `bankZieht`, `ausgang`. `blackjack` bekommt nur die Karten und rechnet die Summe selbst, so kann keine zweite Summe danebenstehen.
- `siebzehn.js`: eigene `kartenSumme` und `kartenName` gelöscht; alle Aufrufe laufen über das Modul; der Ausgangszweig in `abrechnen` fragt `ausgang`; die Bankgrenze fragt `bankZieht`. `ziehen` und `halten` je Spieler und Bot hatten denselben Rumpf – jetzt einmal `zieheKarte` und einmal `halte`, die vier `…Fuer`-Funktionen prüfen nur noch und rufen sie. `siebzehn.html` lädt das Modul vor dem Spiel.
- `siebzehn.go`: neu `siebzehnBlackjack`, `siebzehnFeuer`, `siebzehnBankZieht`, `siebzehnAusgang`; `siebzehnAbrechnen` benutzt sie.
- Neu `siebzehn-vektor.json` (8 Summen, 4 Namen, 4 Blackjack, 4 Feuer, 5 Bank, 6 Ausgang-Fälle, vier Startwerte) und `siebzehn_vektor_test.go`; `node arbeit/siebzehn_regeln_pruefen.js` prüft das Modul.

**Nachträglicher Prüfnachtrag (09.12.2026):** Der erste Umbau ließ in `siebzehn.js` drei Stellen mit `map(kartenName).join(" ")` stehen, obwohl `kartenName` dort gelöscht war – die Abrechnung wäre mit `ReferenceError` stehen geblieben. Jetzt baut `SiebzehnRegeln.name(...)` die Bank- und Ergebniszeilen. Dazu kamen die Bankgrenze 17 und die zusammengelegten Zugfunktionen.

**Tests:** `go build`, `go vet` 0; `go test -run Siebzehn` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 8 Summen, 4 Namen, 4 Blackjack, 4 Feuer, 5 Bank, 6 Ausgang-Fälle stimmen`; Seite im Browser (Port 8097): Modul geladen (Ass+10 = 21, zwei Asse = 12, König+Dame+5 = 25, Handname „A K“, leere Hand „“, Blackjack ja, 21 aus drei Karten nein, Feuer ja, Asse an Position 2 und 3 nein, Bank zieht bei 16 und steht bei 17, Ausgang alle vier Fälle), Quelltext ohne eigene Summe, ohne eigenen Namen, ohne `map(kartenName)` und ohne festes `length === 2 && summe === 21`, mit allen sechs Modul-Aufrufen; eine lokale Runde mit zwei Spielern bis zur Abrechnung: Bank gelegt, gesetzt, Karten gegeben, gespielt, `status: runde`, 1 Ergebnis, 3 Bankkarten, „Abrechnung“ sichtbar, Bankzeile mit Kartennamen und Summe, kein `undefined`, 0 Seitenfehler. Seite `1be89bfa…`, Spiel `bec5217d…` (1352 Zeilen statt 1365), Modul `1407a15d…` (60 Zeilen), Vektor `5838907a…`, Go `b4bda858…`, Test `bf308bae…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; ein Feuer und ein Banco habe ich nicht durchgespielt. Die Prüfung bleibt in Go, weil die Karten geheim sind. **Damit ist Gruppe 2 vollständig: Skyjo, Sechsundsechzig, Schwimmen, Poker, MauMau, UNO, Arschloch, Mäxchen, Baccara und Siebzehn haben je ein Regelmodul, einen Vektor, einen Go-Test und ein Node-Skript.**

### 6j. Dame (Brettspiel, 09.12.2026)

**Einordnung:** Dame ist das erste Brettspiel mit gemeinsamem Regelmodul. Geteilt sind sieben Regeln: Grundstellung, Einzelsprünge (Mann einen Schritt, Dame die ganze Diagonale), Schritte (Mann nur vorwärts, Dame die ganze Diagonale), Schlagzwang, Zugzwang, ein Schritt auf dem Brett und die vollständige Zugliste samt Ketten. Der Server bleibt bei Online-Partien der Schiedsrichter: `validateDameBoard` prüft das Brett, das die Seite schickt (`dameKettePasst`, `dameZugPasst`).

**Vergleich vor dem Umbau:** Die Seite hatte neun Regelfunktionen (`neuesBrett`, `springeVon`, `schritteVon`, `hatSchlag`, `figurZahl`, `hatZug`, `schrittBrett`, `alleZuege`, `ketteSammeln`), Go sechs Gegenstücke (`newDameBoard`, `dameSpruenge`, `dameSchritte`, `dameHatSchlagJa`, `dameKettePasst`, `dameZugPasst`). Sprünge (auch die weiten der Dame), Schritte, Schlagzwang, Ketten (nur vollständige Ketten, keine Abbruchstelle) und die Umwandlung (ein Mann, der im Sprung zur Dame wird, beendet den Zug) waren auf beiden Seiten gleich. **Eine Abweichung:** `dameHasAnyMove` sah nur die vier Nachbarfelder und zählte jedes freie Nachbarfeld als Zug – auch das Rückwärtsfeld eines Mannes. Damit hielt der Server eine Partie am Leben, die die Seite schon beendet hatte (Gegner ohne Zug). **Die vermutete Richtung (Dame mit weitem Schlag für unbeweglich gehalten) gab es nicht:** Ein Sprung braucht ein freies Nachbarfeld, und genau das meldete die alte Funktion als Zug. Der Vektor hält beide Fälle fest: „Dame mit weitem Schlag kann ziehen“ = ja, „Mann am Rand eingesperrt“ = nein (alte Go-Funktion: ja).

**Geändert:**
- Neu `spiele/brettspiele/dame/dame-regeln.js` (165 Zeilen): `neuesBrett`, `springeVon`, `schritteVon`, `hatSchlag`, `hatZug`, `zieleVon`, `waehlbar`, `schrittBrett`, `alleZuege`; das Brett bleibt das flache 64-Feld-Format der Seite (`null` oder `{c, k}`).
- `dame.html` (1695 → 1558 Zeilen): Regelblock entfernt, 19 Modulaufrufe, das Modul wird vor dem Spiel geladen. Die toten Helfer `farbeVon`, `letzteReihe`, `imFeld` und `istDame` sind weg; die lokale Variable `neuesBrett` heißt jetzt `serverBrett`, damit der Name frei bleibt. `figurZahl` bleibt in der Seite (nur Anzeige und Punkte). Bot, Bedienung, Stile und Offline-Spiel sind unverändert.
- `connector/dame.go` und `connector-online/dame.go`: `dameHasAnyMove` fragt jetzt `dameSpruenge` und `dameSchritte`; damit gilt dieselbe Zugmenge wie in der Seite.
- Neu `dame-vektor.json` (Grundstellung, 6 Sprünge, 5 Schritte, 4 Schlagzwang, 4 Zugzwang, 5 Zuglisten, 10 Einzelzüge; Brett kompakt als 64 Zeichen: `.` leer, `r`/`b` Mann, `R`/`B` Dame) und `dame_vektor_test.go` (191 Zeilen); `node arbeit/dame_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `go test -run Dame` grün in allen vier Serverordnern (der vorhandene `dame_kette_test.go` läuft mit); Node in beiden Ablagen `gleich: 6 Sprünge, 5 Schritte, 4 Schlagzwang, 4 Zugzwang, 5 Zuglisten, 10 Einzelzüge stimmen`; Seite im Browser (Port 8097): Modul geladen, Grundstellung 24 Steine, lokale Partie startet (`laeuft: true`, Rot am Zug, 12:12 Steine), Zug 5/0 → 4/1 gespielt (`aktion feld 40` dann `33`), danach Blau am Zug, Feld 40 leer, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-dame` (dame.html `24cfd850…`, dame.go `98ec505a…`). **Nachträglicher Prüfnachtrag (09.12.2026):** Beim zweiten Blick fielen fünf Überbleibsel auf, alle entfernt. **(1)** `ketteSammeln` hatte den Parameter `start`, den keine Zeile benutzte. **(2)** `hatZug` suchte die Sprünge je Figur, obwohl `hatSchlag` dasselbe schon macht – jetzt einmal `hatSchlag`, dann nur Schritte. **(3)** Die doppelte Schlagzwang-Prüfung stand zweimal in der Seite (`aktion feld` und der Klickweg) – jetzt `waehlbar(b, i)` im Modul, beide Stellen rufen sie. **(4)** `zielListe()` baute „bei Pflicht nur Sprünge, sonst Schritte“ selbst nach – jetzt `zieleVon(b, i)` im Modul. **(5)** Die Bedingung `!hatZug(...) || figurZahl(...) === 0` war doppelt gemoppelt: `hatZug` ist ohne Figur schon falsch. Dazu kam `dameHasAnyMove` in Go auf dieselbe Form wie `hatZug` (erst `dameHatSchlagJa`, dann nur Schritte), und der Vektor führt das unbenutzte Feld `wege` nicht mehr.

**Stand nach dem zweiten Blick:** Modul 151 → 165 Zeilen (zwei Helfer), Seite 1565 → 1558 Zeilen, Go 553 Zeilen. Seite `d5e830ec…`, Modul `0d6df486…`, Vektor `9da06d22…`, Go `98671249…`, Test `c8ae06b6…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; keine ganze lokale Partie bis zum Ende. Die Sicherung ist nur für diesen Umbau, keine dauerhafte Ablage.

### 6k. Backgammon (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind sieben Regeln: Grundstellung, Steine auf einem Punkt, Heimatprüfung, erlaubte Züge mit einem Würfel (Bar, Schlagen, Auswürfeln samt „nur der hinterste Stein“), ein Zug auf dem Brett (ein einzelner gegnerischer Stein geht auf die Bar), „hat überhaupt einen Zug“ und die Siegwertung (1, Gammon 2, Backgammon 3). Der Server bleibt bei Online-Partien der Schiedsrichter (`bgLegalMoves`, `bgApply`, `bgHasMove`, `bgFinish`).

**Vergleich vor dem Umbau:** Seite und Go hatten dieselben sieben Regeln. Zeile für Zeile geprüft: Bar-Eintritt (24 − Würfel bzw. Würfel − 1), Sperre bei zwei gegnerischen Steinen, Auswürfeln nur bei kompletter Heimat, der „hinterster Stein“-Zusatz, das Schlagen eines Blots und die Wertung 1/2/3. **Gefunden wurde keine Abweichung in diesen Regeln.** Der Unterschied lag daneben: Die Seite führt den Spieler über `optimalMoves` (längster Zug, bei nur einem möglichen Zug der höhere Würfel) und lässt nur diese Züge anklicken; der Server nimmt jeden erlaubten Zug mit einem freien Würfel an. Das ist eine Führung für Mensch und Bot, keine Schiedsrichterregel – sie bleibt in der Seite (`stateKey`, `bestCount`, `optimalMoves`), damit Bots und Bedienung unverändert laufen. `hasAnyMove` war in der Seite ohne Aufruf und ist entfallen; das Modul hat die Funktion für den Vektor und den Vergleich mit `bgHasMove`.

**Geändert:**
- Neu `spiele/brettspiele/backgammon/backgammon-regeln.js` (99 Zeilen): `initial`, `countOn`, `isHomeFor`, `legalMovesForDie`, `applyMove`, `hasAnyMove`, `siegerArt`.
- `backgammon.html` (1641 → 1572 Zeilen): Regelblock und `siegerArt` entfernt, 14 Modulaufrufe, Modul wird vor dem Spiel geladen; `siegerArt` bekommt den Zustand als Argument. Bot, Vorauswahl, Bedienung, Stile und Offline-Spiel unverändert.
- `connector/backgammon.go` und `connector-online/backgammon.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `backgammon-vektor.json` (Grundstellung, 4 Heimat-, 11 Zuglisten-, 5 Zug-, 3 Zugzwang- und 6 Sieg-Fälle; Zustand kompakt: 24 Punktzahlen, dann `|bar0 bar1|off0 off1`, Feld −1 = Bar, Ziel −1 = ausgewürfelt) und `backgammon_vektor_test.go` (185 Zeilen, in beiden Serverordnern); `node arbeit/backgammon_regeln_pruefen.js` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `TestBackgammonVektorStimmt` grün in allen vier Serverordnern (in `connector-online` einzeln mit `-v` nachgeprüft); Node in beiden Ablagen `gleich: 4 Heimat, 11 Zuglisten, 5 Züge, 3 Zugzwang, 6 Siege stimmen`; Seite im Browser (Port 8097): Modul geladen, Grundstellung 30 Steine, lokale Partie startet (`laeuft: true`, Rot am Zug), Wurf gedrückt → Würfel 6 und 2, 7 erlaubte Züge, `hasAnyMove` ja, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-backgammon` (Seite `c8a04e9b…`, Go `e7a260f1…`). **Nachträglicher Prüfnachtrag (09.12.2026):** Zwei Punkte. **(1)** `clone` hatte nur einen Aufruf in `applyMove` und ist dort eingebaut (Modul 102 → 99 Zeilen). **(2)** Ein echter Fehler in der Seite: `lokalerZug` prüfte den Treffer am Bar-Stand **nach** dem Zug. Lag beim Gegner schon ein Stein auf der Bar, meldete jeder ruhige Zug „Treffer!“. Jetzt wird der Bar-Stand vor und nach dem Zug verglichen (`barVorher`). In echter Stellung geprüft (Prüfseite mit einer Zeile Haken, danach gelöscht): ruhiger Zug bei Gegner-Bar 1 → „Kein weiterer Zug“ und Bar bleibt 1; echter Treffer → 1 auf der Bar und „Treffer! Der Stein muss von der Bar zurück.“ (mit Restwürfel) bzw. „Treffer! Danach ist der Zug beendet.“ (letzter Würfel); ruhiger Zug bei leerer Bar → keine Meldung. `isHomeFor` und `hasAnyMove` sind im Modul exportiert, obwohl nur die Seite sie nicht direkt ruft: sie sind die Gegenstücke zu `bgIsHome` und `bgHasMove` und werden über den Vektor und das Node-Skript geprüft.

**Stand nach dem zweiten Blick:** Modul 99 Zeilen, Seite 1572 Zeilen, Go unverändert. Seite `1aebb06a…`, Modul `496562d8…`, Vektor `35e52de6…`, Test `953e9d07…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; keine ganze lokale Partie. Die Führungsregel (längster Zug, höherer Würfel) prüft nur die Seite, nicht der Server – so war es vorher, und so bleibt es.

### 6l. Domino (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind neun Regeln: der Satz aus 28 Steinen, die Augensumme einer Hand, „Stein passt an ein Ende“, „Hand hat einen passenden Stein“, die möglichen Seiten (links, rechts, beide), der nächste Sitz, das Anlegen (Drehen der Hälften, Standard rechts), das Ziehen (passt der Stein nicht, geht der Zug weiter) und das Passen samt Rundenende (alle Steine weg oder gesperrt, dann entscheidet die kleinere Augensumme; Gleichstand bleibt offen). Der Server bleibt bei Online-Partien der Schiedsrichter (`dominoLegen`, `dominoZiehen`, `dominoPassen`, `dominoBeenden`).

**Vergleich vor dem Umbau:** Seite und Go hatten dieselben Regeln; Zeile für Zeile geprüft (Bar-Analogie gibt es hier nicht): Satz, Augensumme, Anlegen links/rechts mit Drehen, Standardseite rechts, Ziehen mit Zugwechsel bei nicht passendem Stein, Passen nur bei leerem Vorrat, Sperrprüfung über alle Sitze, Punkte = Augensumme der anderen Hände, Rundenzähler. **Eine Abweichung gab es nur im Text:** Bei falscher Seite sagte die Seite „Diese Seite passt nicht.“, der Server nennt die Seite („Dieser Stein passt nicht an die linke Seite.“). Die Seite nutzt jetzt den genaueren Servertext; die Regel selbst war gleich. Die Seite hatte außerdem die Konstante `AUGEN` nur noch für den Satz – sie ist mit dem Modul entfallen.

**Geändert:**
- Neu `spiele/brettspiele/domino/domino-regeln.js` (130 Zeilen): `satz`, `gleich`, `sortiert`, `augenSumme`, `passtAn`, `kannLegen`, `seiten`, `naechster`, `beenden`, `legen`, `ziehen`, `passen`. `legen`, `ziehen` und `passen` ändern den Zustand und liefern `{ ok, … }` oder `{ fehler }`; die Fehlertexte sind dieselben wie auf dem Server. Ausgeführt wird nur, was die Seite braucht: `augenSumme` und `naechster` bleiben innen (nur `beenden`, `ziehen`, `passen` und `legen` nutzen sie), die Seite hat sie nie gerufen.
- `domino.html` (1226 → 1153 Zeilen): Regelblock und `satz` entfernt, Modul wird vor dem Spiel geladen, 4 direkte Modulaufrufe plus Kurzaliase für `gleich`, `sortiert`, `augenSumme`, `passtAn`, `kannLegen`, `seiten`. Die Wrapper `legenRegel`, `ziehenRegel`, `passenRegel` bleiben für die vielen Aufrufstellen und setzen nur noch die Hinweistexte. Auch der Online-Weg rechnet nichts mehr selbst: `onlineSeiten` und `onlinePasst` geben nur noch an `seiten` und `passtAn` weiter (der Serverstand hat dieselben Felder `kette` und `enden`); beide Wrapper fangen nur noch den leeren Stand ab. `neuerStand` (Mischen und Austeilen) bleibt in der Seite, weil nur die Seite austeilt.
- `connector/domino.go` und `connector-online/domino.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `domino-vektor.json` (5 Anlegeproben, 3 Handproben, 6 Seitenfälle, 8 Züge, 5 Ziehungen, 5 Passen, 3 Siege; Zustand als schlichtes JSON: `kette`, `enden`, `vorrat`, `haende`, `zug`, `punkte`, `runden`, `status`, `gewinner`) und `domino_vektor_test.go` (262 Zeilen, in beiden Serverordnern); `node arbeit/domino_regeln_pruefen.js <Ablage>` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `TestDominoVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 5 Anlegeproben, 3 Handproben, 6 Seiten, 8 Züge, 5 Ziehungen, 5 Passen, 3 Siege stimmen`; Seite im Browser (Port 8097): Modul geladen, Satz 28, Partie gegen den Computer startet mit 7 Steinen und Vorrat 14, ein Stein wird gelegt (Kette wächst, Hand 6), der Computer antwortet (Kette 2 Steine), 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-domino` (Seite `764f87b1…`, Go `df374efe…`). Seite `a08a0666…`, Modul `d1f5d2d8…`, Vektor `97ab33ae…`, Test `50085295…` – je Ablage gleich. Online-Weg am 09.12.2026 mit einer Prüfseite (Haken, danach gelöscht) verglichen: 10 Steine in drei Stellungen (leere Kette, Enden 6/5, Enden 0/6) gaben bei `onlineSeiten`/`onlinePasst` genau dieselbe Antwort wie `seiten`/`passtAn` (`gleich: true`), ohne Stand `[]` und `true`.

**Offen:** Kein Online-Spiel mit zwei Clients; keine ganze Runde bis zum Ende. Das Anlegen setzt weiterhin voraus, dass der Spieler selbst einen passenden Stein wählt – die Seite bietet nur passende Steine an, und der Server prüft dasselbe.

### 6m. Schiffe versenken (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind sechs Regeln: Feldgröße 10 und Flotte 5, 4, 3, 2, 1 (samt Namen), die Felder eines Schiffes, die freie Stelle beim Setzen (Rand und kein Feld doppelt), die ganze Flotte samt Feld, die Schussfolge (Wasser, Treffer, versenkt mit Aufdecken aller Schiffsfelder, schon beschossen) und „alle Schiffe versenkt“. Der Server bleibt bei Online-Partien der Schiedsrichter (`schiffeSetzen`, `schiffeSchuss`, `schiffeVersenktAlle`).

**Vergleich vor dem Umbau:** Seite und Go hatten dieselben Regeln. Geprüft: Längen 5, 4, 3, 2, 1, Zellen waagerecht/senkrecht, Randprüfung, Überschneidung (Schiffe dürfen sich nicht auf einem Feld treffen), Trefferzähler je Schiff, Versenken bei `treffer >= laenge` mit Markierung 3, Wasser 1, Endeprüfung über alle Schiffe. **Eine Abweichung gab es nur beim doppelten Schuss:** Die Seite liefert „schon“, der Server weist den Schuss vorher mit 409 ab und lässt `Art` leer. Der Vektor schreibt „schon“, der Go-Test erwartet dort das leere `Art` (Kommentar im Test). Die Regel ist gleich: der Schuss zählt nicht. Der Bot behält seine Zielsuche (`botZiel`, `botOffen`, `botNachbarn`); seine Zellrechnung (`botZellen`) zeigt jetzt auf das Modul.

**Geändert:**
- Neu `spiele/brettspiele/schiffe/schiffe-regeln.js` (90 Zeilen): `GROESSE`, `FLOTTE`, `name`, `zellen`, `passt`, `setzen`, `schuss`, `alleVersenkt`.
- `schiffe.html` (2920 → 2883 Zeilen): Modul wird vor dem Spiel geladen; `GROESSE` und `SCHIFFE` kommen aus `FLOTTE`/`name` (nur die Bilder bleiben in der Seite), `zellenVon`/`botZellen` sind Kurzaliase, `frei` ruft `passt`, `schiffName` ruft `name`. `lokalFertig` prüft die Flotte zusätzlich mit `setzen` (Fehlertext wie auf dem Server). Die drei Endeprüfungen (Bot-Modus, zweiter lokaler Modus) laufen über `alleVersenkt`; `treffer`/`versenkt` an den Spielern bleiben nur als Anzeigezähler.
- `connector/schiffe.go` und `connector-online/schiffe.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `schiffe-vektor.json` (6 Zellreihen, 5 Flotten, 5 Schüsse, 3 Endeproben) und `schiffe_vektor_test.go` (148 Zeilen, in beiden Serverordnern); `node arbeit/schiffe_regeln_pruefen.js <Ablage>` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `TestSchiffeVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 6 Zellreihen, 5 Flotten, 5 Schüsse, 3 Endeproben stimmen`; Seite im Browser (Port 8097): Modul geladen, Flotte 5,4,3,2,1, „Spiel starten“ zeigt ein Brett, Zufallsaufstellung setzt 5 Schiffe, „fertig“ startet die Partie (`phase: spiel`), ein Schuss auf A1 wird angenommen und als Treffer gemeldet („Brigitte trifft I1 und schießt weiter.“), 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-schiffe` (Seite `aeb3187f…`, Go `4efc0cc2…`). Seite `e7737b1a…`, Modul `15912a87…`, Vektor `799b7920…`, Test `5a47d94a…` – je Ablage gleich.

**Nachträglicher Prüfnachtrag (09.12.2026):** Zwei Reste entfernt. **(1)** `botFlotteLegen` prüfte Rand und Überschneidung mit einem eigenen `belegt`-Raster; jetzt fragt es für jede Lage `passt` im Modul (Zufallsversuche und Notfallsuche bleiben, nur die Regel ist geteilt). **(2)** Die Längen standen doppelt (`BOT_LAENGEN=[5,4,3,2,1]` neben `FLOTTE`); `BOT_LAENGEN` zeigt jetzt auf `SchiffeRegeln.FLOTTE`. Im Modul ist `zellenVon` nicht mehr ausgeführt – die Seite hat es nie gerufen, es bleibt innen für `passt` und `schuss`. Geprüft: Platzierung im Browser setzt weiter 5 Schiffe ohne Überlappung, Partie startet, ein Schuss läuft, 0 Fehler.

**Offen:** Kein Online-Spiel mit zwei Clients; keine ganze Partie bis zum Sieg. Die Treffer-/Versenkt-Zähler an den Spielern bleiben als Anzeige, entschieden wird das Ende über `alleVersenkt`.

### 6n. Bingo (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind sieben Regeln: Karte 5×5 mit Spalten B 1–15, I 16–30, N 31–45, G 46–60, O 61–75 und freiem Mittelfeld (Feld 12, Wert 0), Marken mit dem Mittelfeld von Anfang an gesetzt, Zahlentext („B15“) und Buchstabe, volle Reihen/Spalten/beide Diagonalen zählen, Marke setzen/nehmen (Mittelfeld und fremde Zahl abgelehnt), Ziehen ohne Wiederholung bis 75, und die Bingo-Meldung: eine volle Linie und keine Marke auf einer noch nicht gezogenen Zahl. Der Server bleibt bei Online-Partien der Schiedsrichter (`bingoZiehen`, `bingoMarkieren`, `bingoPruefen`, `bingoBeenden`).

**Vergleich vor dem Umbau:** Seite und Go hatten dieselben Regeln. Geprüft: Spaltenbereiche, Mitte 0, freie Marke, Linienzählung (5 Reihen, 5 Spalten, 2 Diagonalen), Umschalten der Marke, Ablehnung von Mitte und fremder Zahl, offene Zahlen, Ziehen, Prüfung der Meldung, Runde ohne Sieger bei 75 gezogenen Zahlen. **Eine gewollte Abweichung gibt es nur beim falschen Bingo:** Die Solo-Seite beendet die Runde (ein Spieler), der Server sperrt den Spieler für die Runde (`Verpasst`, `Fehlgriff++`) und beendet erst, wenn alle gesperrt sind. Die Regel ist gleich: die Meldung zählt nicht. Der Zufall bleibt in der Seite (`Math.random`) und im Server (`bingoZufall`); das Modul bekommt ihn als Funktion.

**Geändert:**
- Neu `spiele/brettspiele/bingo/bingo-regeln.js` (106 Zeilen): `BUCHSTABEN`, `SPALTEN`, `FELDER`, `FREI`, `MAXZAHL`, `buchstabe`, `zahlText`, `karteBauen(zufall)`, `marken`, `linien`, `anzahl`, `markieren`, `ziehen`, `pruefen`.
- `bingo.js` (754 → 704 Zeilen): Modul wird vor dem Spiel geladen; `BUCHSTABEN`, `SPALTEN`, `FELDER`, `FREI`, `MAXZAHL` kommen aus dem Modul, `zahlText`/`zahlBuchstabe`/`linienZaehlen` sind Kurzaliase, `karteBauen` reicht `Math.random` weiter. `lokalNeueRunde` fragt `marken`, `lokalAuffrischen` fragt `anzahl`, `lokalMarkieren` und `lokalZiehen` rufen `markieren`/`ziehen`, `lokalBingo` ruft `pruefen` und setzt nur noch die Hinweistexte. Die Anzeige, der Online-Stand und der Stil bleiben in der Seite.
- `bingo.html` (333 → 334 Zeilen): eine Zeile für das Modul vor `bingo.js`.
- `connector/bingo.go` und `connector-online/bingo.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `bingo-vektor.json` (10 Zahlentexte, 5 Kartenproben, 6 Linien, 6 Marken, 6 Bingo-Meldungen) und `bingo_vektor_test.go` (175 Zeilen, in beiden Serverordnern); `node arbeit/bingo_regeln_pruefen.js <Ablage>` prüft das Modul samt vier Zügen.

**Tests:** `go build`, `go vet` 0; `TestBingoVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 10 Zahlentexte, 5 Karten, 6 Linien, 6 Marken, 6 Bingo-Meldungen, 4 Züge stimmen`; Seite im Browser (Port 8097): Modul geladen, Start liefert 25 Felder mit einer freien Marke, drei Züge ziehen drei Zahlen, eine gezogene Zahl lässt sich markieren (2 Marken), „Bingo“ ohne volle Reihe endet mit „Bingo – daneben: noch keine volle Reihe.“, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-bingo` (Seite `7fc0e3b3…`, Spiel `14b6c8d3…`, Go `339bb477…`). Seite `f5e7ce89…`, Spiel `ab4d4389…`, Modul `acf28a99…`, Vektor `b91ed00f…`, Test `f7cf3d99…` – je Ablage gleich.

**Offen:** Kein Online-Spiel mit zwei Clients; keine ganze Runde bis zum Sieg. Die Kartenproben prüfen den Aufbau (Spaltenbereiche, keine Doppel, Mitte 0), nicht feste Zahlen – der Zufall ist in Seite und Server verschieden.

### 6o. Kartensound: karte.wav in allen Kartenspielen (09.12.2026)

**Befund:** `spiele/sounds/karte.wav` war nur in **einem** Spiel eingebunden: `kartenspiele/maumau/maumau.js` rief `TGSound.spielen("karte")` beim lokalen Ausspielen und beim Wachsen der Online-Ablage. Alle anderen zehn Kartenspiele luden `sound.js` gar nicht – dort war nichts zu hören, auch nicht bei einem gültigen Zug.

**Neu:** `spiele/kartensound.js` (beide Ablagen, md5 `acdbd9b6…`) mit `Kartensound.zug(schluessel)`. Der Schlüssel beschreibt den Stand nach dem Zug; ein neuer Schlüssel klingt genau einmal, derselbe bleibt still. Der erste Aufruf nach dem Laden setzt nur die Grundlinie (Austeilen ohne Ton), `Kartensound.merken(schluessel)` setzt sie nach Rückgängig/Neustart neu. Stumm und Lautstärke kommen unverändert aus `TGSound` in `sound.js`; fehlt die Bibliothek, passiert nichts. Keine neue Sounddatei, keine Regel geändert.

**Geändert (je beide Ablagen, byte-gleich):** In allen elf Spielen unter `spiele/kartenspiele/` laden `sound.js` und `kartensound.js` im Kopf (vor dem Spielskript); je Spiel genau ein `Kartensound.zug(...)`-Aufruf am Ende des zentralen Zeichenwegs, der lokal **und** online denselben Stand liest:
- arschloch, baccara, cabo, maumau, poker, schwimmen, sechsundsechzig, siebzehn (`*.js`, Schlüssel aus Runde/Status, wer dran, Karten an Ablage/Tisch/Stich, Handgrößen; Poker zusätzlich Einsatz/Chips/gehandelt, damit auch ein Zug ohne Kartenwechsel klingt);
- uno und skyjo (Inline-Skript in der HTML, Schlüssel aus Phase/Runde/Zug, Ablage, Handgrößen);
- solitaer (`js/shell.js`, `zugSchluessel = Modus:Züge:Punkte` in `Shell.zugFertig`; Grundlinie in `starten`/`neu`/`zurueck`).
maumau: die eigene Funktion `klang` und beide `klang("karte")`-Aufrufe sind entfernt; der gemeinsame Weg ersetzt sie.

**Tests (kurz, Port 8098 bzw. echter Connector 8798):**
- UNO lokal gegen einen Bot: Start 0 Töne, „ziehen“ = **1** `karte`, drei zusätzliche `zustand()`-Aufrufe = **0** weitere, 0 Seitenfehler.
- Maumau online mit zwei Clients (echter Connector, Raum TG-HALLE, Anna und Bert, je eigenes Browserprofil): `presence` 200, `create`/`join`/`ready`/`start` je 200, Zug „draw“ von Anna 200. Danach zeigt **jede** Seite genau **1** Ton; derselbe Stand erneut eingespeist = **0** weitere, 0 Seitenfehler. Grundlinie vor dem Zug: 0/0.
- Stumm/Lautstärke: `TGSound.stumm(true)` → `an()` false, `spielen("karte")` false, `Kartensound.zug("probe-1")` false; `lautstaerke(0.35)` wird gelesen, danach zurück auf 0,8.
- `node --check` auf allen geänderten JS-Dateien grün; alle Dateipaare per md5 verglichen, keine Abweichung. Sicherung vor dem Umbau in `arbeit/temp/sicherung-kartensound` (38 Dateien).

**Offen:** Kein Klick-Durchlauf durch die Bedienoberfläche; der Online-Test trieb die Seite über ihre eigenen Aktionen/`stand`-Schnittstelle statt über Knöpfe. Die fünf Solitär-Varianten teilen den einen Pfad in `shell.js`, einzeln gespielt wurde nur Klondike (ein Zug = 1 Ton, Rückgängig = 0). Hörbarkeit selbst ist headless nicht messbar – gezählt wurde der Aufruf von `TGSound.spielen("karte")`.

### 6p. Mühle (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind sieben Regeln: das Brett (24 Punkte in drei Ringen zu je 8), die 16 Mühlen (vier je Ring plus vier Stege über die Ringe), die Nachbarschaften (32 Kanten, beidseitig), „liegt dieser Stein in einer Mühle“, die Zahl der Mühlen je Farbe, das Schlagen (Steine in einer Mühle sind geschützt, solange der Gegner einen Stein außerhalb einer Mühle hat) und „hat diese Farbe einen Zug“ (mit genau drei Steinen springen, sonst nur auf einen Nachbarpunkt). Der Server bleibt bei Online-Partien der Schiedsrichter (`muehleIsMill`, `muehleCanRemove`, `muehleHasMove`, `muehleEndTurn`, `muehleAdvance`).

**Vergleich vor dem Umbau:** Seite und Go hatten dieselben Regeln und dieselbe Geometrie. Geprüft: Ringe 0–7, 8–15, 16–23, Kanten um die Ringe und an den Punkten 1/3/5/7, Mühlen je Ring und Steg, Schutzregel mit Ausnahme (alle Gegnersteine in Mühlen), Springen bei drei Steinen, Blockade. **Keine Abweichung gefunden** – auch die Dreifach-Wiederholung als Remis ist auf beiden Seiten gleich, nur der Schlüssel ist anders geschrieben (`muehleStellungMerken` gegen `merken` der Seite; die Regel bleibt in beiden Dateien, weil sie am Zugablauf hängt). Die Dreifach-Wiederholung steht deshalb nicht im Vektor.

**Geändert:**
- Neu `spiele/brettspiele/muehle/muehle-regeln.js` (78 Zeilen): `KANTEN`, `NACHBARN`, `MILLEN`, `anzahl`, `muehle`, `muehlen`, `darfSchlagen`, `hatZug`.
- `muehle.html` (1789 → 1737 Zeilen): Modul wird vor dem Spiel geladen; `MILLEN`/`KANTEN`/`NACHBARN` sind Kurzaliase. `imBrett`, `istMuehleIn`, `muehlenAnzahl`, `darfSchlagenIn` und `hatZugIn` sind dünne Weiterleitungen (die 30 Aufrufstellen bleiben, auch der Bot); `hatZugIn` behält den Sonderfall „in der Setzphase gibt es immer ein freies Feld“.
- `connector/muehle.go` und `connector-online/muehle.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `muehle-vektor.json` (16 Mühlen, 32 Kanten, 24 Nachbarschaften, 5 Mühlenproben, 5 Zählungen, 3 Steinezahlen, 5 Schlagproben, 5 Zugproben) und `muehle_vektor_test.go` (93 Zeilen, in beiden Serverordnern); `node arbeit/muehle_regeln_pruefen.js <Ablage>` prüft das Modul.

**Tests:** `go build`, `go vet` 0; `TestMuehleVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 16 Mühlen, 32 Kanten, 24 Nachbarschaften, 5 Mühlenproben, 5 Zählungen, 3 Steinezahlen, 5 Schlagproben, 5 Zugproben stimmen`; Seite im Browser (Port 8098): Modul geladen mit 16 Mühlen, Partie gegen den Computer startet, ein Stein auf Feld 0 wird gesetzt (`ok`), der Zug geht an Blau, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-muehle` (Seite `fc13b771…`, Go `f5143c0b…`). Seite `4c99c6df…`, Modul `c1fe2e06…`, Vektor `0cdcdcc7…`, Test `40575697…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Kanten, Nachbarn und Mühlen entstehen in einem Durchgang statt in drei Abschnitten (Modul 88 → 78 Zeilen); `darfSchlagen` prüft mit einem Kennzeichen statt eines Zählers. Im Go-Test sind die Kanten- und die Mühlenzählungsprobe entfallen (126 → 93 Zeilen): der Server kennt keine Kantenliste und keine Mühlenzählung, die Nachbarschaften decken jede Kante ab, die Zählung braucht nur der Bot der Seite – sie bleibt im Vektor und im Node-Test. Eine erste, zu kurze Fassung von `darfSchlagen` hätte einen Mühlenstein freigegeben, obwohl ein freier Stein daneben lag; der Go-Test schlug an, die Fassung ist korrigiert, der neu gebaute Vektor ist wieder byte-gleich (`0cdcdcc7…`). In `muehle.html` bleibt keine Regelrechnung: alle 30 Aufrufe von `imBrett`, `istMuehleIn`, `muehlenAnzahl`, `darfSchlagenIn` und `hatZugIn` gehen ins Modul, die letzte Ausnahme ist die Setzphase (immer ein Zug).

**Offen:** Kein Online-Spiel mit zwei Clients; keine Partie bis zum Sieg oder Remis. Der Vektor prüft die Regeln, nicht den Zugablauf (Setzen, Schlagen, Zugwechsel, Dreifach-Wiederholung).

### 6q. Kartenton neu aufgenommen (09.12.2026)

**Anlass:** `spiele/sounds/karte.wav` sollte wie eine echte Spielkarte klingen: kurzes, leichtes Ablegen, kein stumpfer Klick, kein künstlicher Schlag.

**Befund an der alten Datei (nur gemessen, nicht gehört):** 0,24 s, Spitze −3,6 dB, mittlere Lautheit −21,5 dB – also dichter und lauter als Stein und Würfel (−26 dB). 20 % der Energie lagen bei 4–8 kHz (spitzer, tizender Anteil), die Klangmitte bei 2,9 kHz, unter 200 Hz praktisch nichts (kein Tischkörper). Die Lautstärke stieg erst nach 40 ms an; das wirkt wie Wischen, nicht wie Ablegen.

**Neu (Fassung A):** 0,185 s, 22 050 Hz, mono, 8 202 Byte, Spitze −7,1 dB, mittlere Lautheit −24,3 dB, Spitze nach 10 ms, Klangmitte 2,2 kHz, nur 6,1 % bei 4–8 kHz, leiser Tischton bei 168 Hz, kurzes Nachrutschen nach 62 ms, weiche Ein- und Ausblendung. Gebaut mit `arbeit/temp/karte_bauen.py` (Rauschen bandgeformt: Hochpass 500 Hz, Presence 1,5 kHz, weicher Abfall über 4,3 kHz), nicht aus einer Aufnahme.

**Geändert:** nur `spiele/sounds/karte.wav`, in beiden Ablagen gleich (`d9ea49c0…`). `kartensound.js`, `sound.js`, `stein.wav` und die sechs Würfeldateien sind unverändert (Prüfsummen vor und nach dem Tausch gleich). Die 11 Kartenspiele laden `kartensound.js` weiter; jedes neue Zug-Ereignis spielt den Ton genau einmal (`Kartensound.zug`).

**Tests:** Browser (Port 8098, MauMau): `karte.wav` antwortet mit 200, 8 202 Byte, `decodeAudioData` liefert 0,185 s, `TGSound.spielen("karte")` gibt `true`, 0 Seitenfehler. Klang selbst nicht geprüft – die Wahl traf der Nutzer nach Anhören von `arbeit/temp/karte_vergleich.html`. Alte Datei in `arbeit/temp/sicherung-karte/karte-alt.wav`. Die neue Datei ist etwa 3 dB leiser als die alte.

**Offen:** Kein Anhören im laufenden Spiel; kein Vergleich auf Handy-Lautsprecher.

### 6r. Reversi (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind fünf Regeln: das Brett (8 × 8), die acht Richtungen, die Startstellung (zwei schwarze und zwei weiße Steine über Kreuz in der Mitte), das Drehen (ein Zug muss in einer geraden oder diagonalen Linie mindestens einen gegnerischen Stein einschließen, alle eingeschlossenen Steine werden umgedreht) und die Zählung der Steine je Farbe. Dazu „hat diese Farbe einen Zug“ (sonst setzt sie aus; hat keiner einen Zug, ist die Partie zu Ende und die Mehrheit gewinnt). Der Server bleibt der Schiedsrichter (`reversiFlips`, `reversiHasMove`, `reversiCount`, `reversiFinish`); die Seite nutzt dieselben Regeln für Anzeige, Bot und den lokalen Zweierspiel-Modus.

**Vergleich vor dem Umbau:** Seite (`flipsFor`, `hatZug`, `anzahl`, `startBrett`) und Go (`reversiFlips`, `reversiHasMove`, `reversiCount`, `reversiNewGame`) hatten dieselben Regeln. Geprüft: acht Richtungen, Startstellung, Drehen über eine und über zwei Steine, Ecke mit zwei Richtungen gleichzeitig, belegtes Feld, kein Abschluss, Aussetzen, Ende und Mehrheit. **Keine Abweichung gefunden.** Unterschied nur in der Schreibweise: Seite `"B"`/`"W"`, Server `1`/`-1`; der Test rechnet um. `reversiFlips` prüft die Ränder nicht selbst und würde außerhalb des Bretts abstürzen – der Handler prüft vorher mit `reversiInside`, deshalb steht dieser Fall nicht im Vektor.

**Geändert:**
- Neu `spiele/brettspiele/reversi/reversi-regeln.js` (64 Zeilen): `N`, `drin`, `start`, `flips`, `hatZug`, `anzahl`.
- `reversi.html` (754 → 736 Zeilen): Modul wird vor dem Spiel geladen; `N` kommt aus dem Modul. `startBrett`, `drin`, `flipsFor`, `hatZug` und `anzahl` sind dünne Weiterleitungen; `zuege` (Liste der Züge für Anzeige und Bot) bleibt in der Seite.
- `connector/reversi.go` und `connector-online/reversi.go`: **keine Änderung nötig** – die Regeln waren schon gleich.
- Neu `reversi-vektor.json` (Startstellung mit 4 Steinen, 9 Drehproben, 5 Zugproben, 3 Zählungen) und `reversi_vektor_test.go` (108 Zeilen, in beiden Serverordnern); `node arbeit/reversi_regeln_pruefen.js <Ablage>` prüft das Modul (dazu Randprüfung mit `drin` und die acht Richtungen).

**Tests:** `go build`, `go vet` 0; `TestReversiVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: Startstellung mit 4 Steinen, 9 Drehproben, 5 Zugproben, 3 Zählungen stimmen`; Seite im Browser (Port 8098): Modul geladen mit `N = 8`, Partie gegen den Computer startet, Zug auf Feld 2/3 dreht 1 Stein (`ok`), nach dem Bot-Zug stehen 3 : 3 Steine, Schwarz ist am Zug, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-reversi` (Seite `9b18fa44…`, Go `28f091a7…`). Seite `09d0e773…`, Modul `230d98a4…`, Vektor `0ef1bfd9…`, Test `a96b1bfa…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** `RICHTUNGEN` ist aus der Schnittstelle genommen – die Seite liest die Richtungen nie, sie gehören zur Drehregel. Damit die acht Richtungen trotzdem geprüft bleiben, dreht eine Vektorprobe von der Mitte aus in alle acht Richtungen auf einmal (9 Drehproben statt 8); die Node-Prüfung zählt keine Richtungen mehr. Die Weiterleitung `drin` ist entfallen (nur eine Aufrufstelle, sie ruft jetzt `ReversiRegeln.drin`), der Lesehelfer im Go-Test ist eingebaut (113 → 108 Zeilen), die Seite hat 736 statt 737 Zeilen. Eine erste Fassung der Acht-Richtungen-Probe hatte die Abschlusssteine eine Spalte zu nah gesetzt, deshalb kamen nur sechs Drehungen heraus; die Probe ist korrigiert.

**Offen:** Kein Online-Spiel mit zwei Clients; keine Partie bis zum Ende mit Aussetzen auf beiden Seiten. Der Vektor prüft die Regeln, nicht den Zugablauf (Aussetzen, Ende, Zug zurück, Bot).

### 6s. Go (Brettspiel, 09.12.2026)

**Einordnung:** Geteilt sind die Brettgröße (9 × 9), der Ausgleich für Weiß (Komi 6,5), das leere Brett, die vier Nachbarschaften, der Stellungsschlüssel, Gruppen mit ihren Freiheiten, der Zug mit Schlagen, Selbstmord und Ko sowie die Zählung (Steine plus umschlossenes Gebiet, neutrale Flächen zählen nicht). Der Server bleibt der Schiedsrichter (`goGroup`, `goTry`, `goCalculateScore`, `goKomi`); die Seite nutzt dieselben Regeln für Anzeige, Bot und den lokalen Zweierspiel-Modus.

**Vergleich vor dem Umbau:** Seite (`gruppe`, `versuch`, `punkte`, `schluessel`, `nachbarn`) und Go (`goGroup`, `goTry`, `goCalculateScore`, `goKey`) hatten dieselben Regeln. Geprüft: Freiheiten in der Mitte, in der Ecke, eingesperrt und in einer verbundenen Gruppe, Schlagen, Selbstmord, Fangen vor Selbstmord, Ko (Stellung schon dagewesen), Randprüfung, Zählung mit Komi und neutralen Flächen. **Keine Abweichung gefunden.** Der Server prüft Rand und belegten Punkt im Handler, nicht in `goTry`; diese beiden Fälle stehen deshalb nur im Node-Test (`versuchSeite`). Ein Unterschied war nur die Schreibweise: Seite `null`/`""`, Server `0`/`1`/`-1`; das Modul nimmt beide leeren Formen, der Go-Test rechnet um.

**Geändert:**
- Neu `spiele/brettspiele/go/go-regeln.js` (96 Zeilen): `N`, `KOMI`, `drin`, `nachbarn`, `leer`, `schluessel`, `gruppe`, `versuch`, `punkte`.
- `go.html` (909 → 854 Zeilen): Modul wird vor dem Spiel geladen; `N` und `KOMI` kommen aus dem Modul. `leer`, `drin`, `nachbarn`, `schluessel`, `gruppe`, `versuch` und `punkte` sind dünne Weiterleitungen; `alleZuege` (Liste der Züge für Anzeige und Bot) bleibt in der Seite.
- `goboard.go` und `connector-online/goboard.go`: neu `goKomi = 6.5` statt der Zahl im Handler; die Regeln selbst sind unverändert.
- Neu `go-vektor.json` (Komi 6,5, 5 Randproben, 5 Nachbarschaften, 3 Schlüssel, 6 Gruppen, 5 Zugproben, 2 Seitenproben, 4 Zählungen) und `go_vektor_test.go` (156 Zeilen, in beiden Serverordnern); `node arbeit/go_regeln_pruefen.js <Ablage>` prüft das Modul, die beiden Seitenproben nur dort.

**Tests:** `go build`, `go vet` 0; `TestGoVektorStimmt` grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: Komi 6.5, 5 Randproben, 5 Nachbarschaften, 3 Schlüssel, 6 Gruppen, 5 Zugproben, 2 Seitenproben, 4 Zählungen stimmen`; Seite im Browser (Port 8098): Modul geladen mit 9 und 6,5, Partie gegen den Computer startet, Stein auf 4/4 wird gesetzt (`ok`), nach dem Bot-Zug liegen 2 Steine, Schwarz ist am Zug, 0 Seitenfehler. Sicherung vor dem Umbau in `arbeit/temp/sicherung-go` (Seite `0b2cdb33…`, Go `07b5435a…`). Seite `3951e636…`, Modul `bcbbe149…`, Vektor `be120d6f…`, Test `c17efb4b…`, `goboard.go` `1e833f7e…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Die Weiterleitung `drin` hatte nur eine Aufrufstelle und ist entfallen (`apiAktion` ruft `GoRegeln.drin`), die Seite hat 854 statt 856 Zeilen. `alleZuege` prüfte den belegten Punkt doppelt – einmal selbst, einmal über `versuch`; die eigene Prüfung ist weg. Im Go-Test ist der Sortierhelfer für die Gruppensteine eingebaut (161 → 156 Zeilen). Das Modul selbst bleibt bei 96 Zeilen: alle neun Ausgaben (`N`, `KOMI`, `drin`, `nachbarn`, `leer`, `schluessel`, `gruppe`, `versuch`, `punkte`) haben mindestens zwei Aufrufstellen in der Seite, und `gruppe` sowie `versuch` werden auch vom Bot gebraucht.

**Offen:** Kein Online-Spiel mit zwei Clients; keine Partie bis zu zwei Pässen und zur Auszählung in der Seite. Der Vektor prüft die Regeln, nicht den Zugablauf (Pass, Ende, Zug zurück, Bot).

### 6t. Halma (Brettspiel, 09.12.2026)

**Einordnung:** Halma hatte das Regelwerk schon getrennt: `js/brett.js` (188 Zeilen, Brettgeometrie für klassisch 16×16 und Stern mit 121 Feldern) und `js/regeln.js` (240 Zeilen) liegen neben der Anzeige, der Server rechnet in `halma.go` (839 Zeilen) selbst. Geteilt sind Felder und Nachbarn, Sprungpaare, Start- und Zielzonen, die Startaufstellung, Schritte, Nah- und Weitsprünge samt Ketten, die Zugprüfung, das Zählen im Ziel und der Sieg. Neu ist der gemeinsame Prüfvektor; Seite und Server sind unverändert.

**Vergleich vor dem Umbau:** `halma_jsvergleich_test.go` (325 Zeilen, seit 01.12.2026) startet Node mit beiden JS-Dateien und vergleicht für klassisch zu zweit, klassisch zu viert und Stern zu sechst: Felder, Zonen, Nachbarn, Sprungpaare, Gegenseiten und alle Züge einer gespielten Beispielstellung. **Keine Abweichung gefunden.** Der Test bleibt; der Vektor ergänzt benannte Einzelfälle, damit ein Fehler sofort eine Stelle nennt.

**Geändert:**
- Neu `spiele/brettspiele/halma/halma-vektor.json` (791 Zeilen): drei Bretter (klassisch 2/4, Stern 6) mit Felderzahl, Figuren, Zonengrößen, Gegenseite, Plätzen und vollständiger Startaufstellung; 8 Zugproben (Schritt, Nahsprung, Kette, Sperre, Weitsprung kurz und weit, Stern Schritt und Sprung); 6 Zugprüfungen (gültig, belegt, leeres Startfeld, ohne Figur im Weg, gleiches Feld); 5 Zählungen im Ziel.
- Neu `halma_vektor_test.go` (227 Zeilen, in beiden Serverordnern): liest den Vektor und prüft Brett, Aufstellung, Züge, Zugprüfung, `halmaImZiel` und `halmaSieg`.
- Neu `arbeit/halma_regeln_pruefen.js` (87 Zeilen): lädt `brett.js` und `regeln.js` über ein `window`-Ersatzobjekt und prüft denselben Vektor; Aufruf `node arbeit/halma_regeln_pruefen.js <Ablage>`.
- Vektor gebaut mit `arbeit/temp/halma_vektor_bauen.js` aus dem Seitenmodul. Seite und Server: keine Zeile geändert.

**Tests:** `go build`, `go vet` 0; `TestHalmaVektorStimmt` und alle bisherigen Halma-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 3 Bretter, 8 Zugproben, 6 Prüfungen, 5 Zählungen stimmen`. Sicherung in `arbeit/temp/sicherung-halma`. `regeln.js` `dc3185b8…`, `brett.js` `4dcc5c84…`, `halma.go` `fcef6c39…`, Vektor `4259dfa4…`, Test `5f14c9bb…`, Node-Skript `ca147fbc…` – je Ablage gleich. Die Seite wurde nicht geändert und nicht neu im Browser geprüft.

**Nachgesehen (09.12.2026, zweiter Blick):** Die Brettgeometrie war doppelt geprüft. `halma_jsvergleich_test.go` vergleicht schon alle 256 bzw. 121 Felder, alle Nachbarschaften und alle Sprungpaare beider Ablagen; die sieben Stichproben im Vektor (`nachbar`, `sprung`) brachten nichts darüber hinaus und sind entfallen (Vektor 1002 → 791 Zeilen, 11,2 KB statt 13,4 KB). Im Go-Test sind die zwei eigenen Vergleichsschleifen durch `slices.Equal` und `maps.Equal` ersetzt, die Aufstellungsprüfung ist eine Zeile (291 → 227 Zeilen). Im Node-Skript sind die zwei Stichprobenprüfungen weg (96 → 87 Zeilen). Zugproben, Zugprüfung und Zählung bleiben: die Zugliste entsteht in `zuegeVon`, die Prüfung ist ein eigener Weg (`zugGueltig`/`halmaZugPruefen`), und die Zählung im Ziel prüft der Vektor mit Zielzonen an fester Stelle.

**Offen:** Kein Online-Spiel mit zwei Clients; die KI (`js/ki.js`) und die Knobelaufgaben (`js/raetsel.js`) prüft der Vektor nicht.

### 6u. Schach (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/schach/schach-regeln.js` (312 Zeilen): Startstellung, Kopie, Feldprüfung, Gegnerfarbe, Königssuche, Angriff (`angegriffen`), Schach, Kandidatenzüge, Ziehen (mit Rochade, En passant, Umwandlung, Rochaderechten), legale Züge je Figur und je Farbe, Feldname. Der Server bleibt der Schiedsrichter (`chessPseudoMoves`, `chessApplyMove`, `chessLegalMovesAt`, `chessInCheck`); die Seite nutzt dasselbe Modul für Anzeige, Bot und den lokalen Zweierspiel-Modus.

**Vergleich vor dem Umbau:** Beide Engines waren Abschrift voneinander (gleiche Namen, gleiche Reihenfolge). **Zwei Unterschiede gefunden:** (1) `inCheck` meldete in der Seite ohne König `true`, im Server `false`; das Modul nimmt die Serverregel (ohne König kein Schach) – dieser Zustand kann im Spiel nicht entstehen, weil kein Zug den König schlägt. (2) `fullmove` startete in der Seite bei 1, im Server bei 0; der Server startet jetzt auch bei 1 (`chessInitialState`, beide Kopien). Das Feld wird nirgends angezeigt und von keiner Regel gelesen.

**Geändert:**
- Neu `schach-regeln.js` (312 Zeilen, IIFE plus `module.exports`): 12 Ausgaben für die Seite.
- `schach.html` (1225 → 932 Zeilen): Regelfunktionen entfallen, ein `const`-Block bindet die alten Namen an das Modul (`initialState`, `cloneState`, `inside`, `opposite`, `findKing`, `isAttacked`, `inCheck`, `pseudoMoves`, `applyMove`, `legalMoves`, `allLegalMoves`, `squareName`); `<script src="schach-regeln.js">` steht vor dem Spielskript. Oberfläche, Bot, Online-Teil unverändert.
- `schach.go` und `connector-online/schach.go`: nur `Fullmove: 1` in `chessInitialState`.
- Neu `schach-vektor.json` (757 Zeilen): Startstellung; 1 Kandidatenprobe (gefesselter Springer: sechs Züge ohne Königsfilter, keiner davon legal); 7 Proben legaler Züge (Bauer, gefesselt leer, König im Schach, Blocken, beide Rochaden, En passant, Umwandlung mit Schlag) mit Feld und erwarteten Zügen (Ziel, Umwandlung, Rochade, En passant); 6 Züge mit vollständiger Ergebnisstellung (Doppelschritt, kurze Rochade, Turmschlag, En passant, Umwandlung, schwarzer König); 5 Schachproben; 3 Zählungen aller Züge; 4 Feldnamen.
- Neu `schach_vektor_test.go` (263 Zeilen, in beiden Serverordnern) und `arbeit/schach_regeln_pruefen.js` (102 Zeilen); Vektor gebaut mit `arbeit/temp/schach_vektor_bauen.js`.

**Tests:** `go build`, `go vet` 0; `TestSchachVektorStimmt` und alle bisherigen Schach-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: Start, 1 Kandidatenproben, 7 Zugproben, 6 Züge, 5 Schachproben, 3 Zählungen, 4 Feldnamen stimmen`; Seite im Browser (Port 8098): Modul mit 12 Ausgaben geladen, 64 Felder, Bauer e2 zeigt 2 Züge, e4 gespielt, Bot antwortet (gemessen `1. e4 Nc6`), 32 Steine, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-schach` (Seite `87dab72f…`, Go `468c58cb…`). Seite `2a464265…`, Modul `68517c14…`, Vektor `fbc2ae2f…`, Test `fed069c5…`, `schach.go` `e0bbb8a6…`, Node-Skript `6159814b…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Vier Namen im `const`-Block der Seite rief niemand mehr (`inside`, `opposite`, `isAttacked`, `pseudoMoves`) – sie sind entfallen, die Seite hat 932 statt 933 Zeilen. Im Go-Test sind die eigenen Vergleichsschleifen durch `slices.Equal` und `slices.SortFunc` ersetzt, die Rochaderechte liest `strings.Contains` (278 → 263 Zeilen). Im Vektor waren sechs von sieben Kandidatenproben mit der Probe der legalen Züge identisch; geblieben ist der gefesselte Springer (sechs Kandidaten, null legale Züge). En passant und Umwandlung sind zu den legalen Proben gewandert, damit die Flags dort geprüft werden (911 → 757 Zeilen, 11,6 KB). Das Node-Skript blieb unverändert; es zählt jetzt 1 Kandidatenprobe und 7 Zugproben.

**Offen:** Kein Online-Spiel mit zwei Clients; die KI und die Online-Anbindung prüft der Vektor nicht. Die Rochaderechte nach einem Turmschlag auf a8/h8 und die Figurennotation (`e.p.`, `=Q`) deckt nur der Zug-, nicht der Notationstest ab.

### 6v. Tic-Tac-Toe (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/tictac/tictac-regeln.js` (72 Zeilen): die acht Gewinnreihen, Reihe einer Marke, Sieger, Anzahl der Steine, voll, Gegnermarke und der Zug (Feld prüfen, Belegung prüfen, Marke setzen, Sieger/voll/nächste Marke melden). Der Server bleibt der Schiedsrichter (`ticTacToeWinner`, `ticTacToeSetzen`); die Seite nutzt das Modul für Anzeige, Bot und den lokalen Zweierspiel-Modus.

**Vergleich vor dem Umbau:** Die Seite hatte die Gewinnreihen einmal und die gleiche Reihenschleife dreimal (`findeReihe`, `reiheImBrett`, dazu die Zähl- und Wechselschritte in `zugMachen`); der Server prüfte Gewinn, voll und Zugwechsel in `ticTacToeSetzen`. **Keine Abweichung gefunden.** Nur die Reihenfolge der Prüfungen war anders (Seite prüfte das Feld vor dem Zug, der Server Feld, Belegung und Zugrecht); das Modul prüft Feld und Belegung, das Zugrecht bleibt Sache der Seite bzw. des Servers.

**Geändert:**
- Neu `tictac-regeln.js` (72 Zeilen, IIFE plus `module.exports`): `REIHEN`, `reihe`, `sieger`, `anzahl`, `voll`, `gegner`, `zug`.
- `tictactoe.html` (1863 → 1845 Zeilen): `GEWINNREIHEN` entfällt; `findeReihe`, `reiheImBrett` und `zaehleSteine` sind Weiterleitungen; `zugMachen` ruft `TicTacRegeln.zug` und nutzt dessen Ergebnis (Brett, Sieger, voll, nächste Marke). Die eigene Belegungsprüfung mit Hinweistext ist entfallen – der Hinweis kommt jetzt aus dem Fehlercode des Moduls. `<script src="tictac-regeln.js">` steht vor dem Spielskript. Server: keine Zeile geändert.
- Neu `tictac-vektor.json` (329 Zeilen): 8 Gewinnreihen; 7 Siegerproben (drei Reihen, Spalte, beide Diagonalen, leer, zwei fertige Reihen – X gewinnt, weil die obere Reihe zuerst geprüft wird); 3 Zählungen (leer, vier, voll); 5 Zugproben (Mitte, belegt, außerhalb, letzter Zug gewinnt, letztes Feld remis).
- Neu `tictac_vektor_test.go` (125 Zeilen, in beiden Serverordnern) und `arbeit/tictac_regeln_pruefen.js` (43 Zeilen); Vektor gebaut mit `arbeit/temp/tictac_vektor_bauen.js`.

**Tests:** `go build`, `go vet` 0; `TestTictacVektorStimmt` und alle bisherigen Tic-Tac-Toe-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 8 Reihen, 7 Siegerproben, 3 Zählungen, 5 Zugproben stimmen`; Seite im Browser (Port 8098): Modul mit 7 Ausgaben und 8 Reihen geladen, lokale Partie gestartet, Feld 0 wird Kreuz (Klasse `x`, Symbol gesetzt), Kreis ist dran, Feld 4 wird Kreis (Klasse `o`), Kreuz ist dran, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-tictac` (Seite `14411643…`). Seite `13fce952…`, Modul `9778c7d0…`, Vektor `942956ab…`, Test `af14584d…`, Node-Skript `f0d709ff…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Die Weiterleitung `findeReihe` hatte nur eine Aufrufstelle (`siegerReihe`) – sie ist entfallen, die Seite hat 1845 statt 1849 Zeilen. `voll` und `gegner` sind aus der Schnittstelle des Moduls genommen; beide stehen nur noch im Inneren, ihre Wirkung zeigen die Zugproben (letztes Feld → `voll`, `naechste`). Das Modul hat 70 statt 72 Zeilen, der Vektor 329 statt 342 (die Gegnerproben sind weg, `voll` steckt weiter in den Zählungen), der Go-Test 125 statt 145 (Feld `Voll` und die Gegnerschleife sind weg), das Node-Skript 43 statt 48 Zeilen. `bedienbar` prüft das Feld weiter selbst – das ist die Klick-Sperre der Anzeige, keine Regelrechnung.

**Offen:** Kein Online-Spiel mit zwei Clients; Bot, Online-Anbindung und Bilanz prüft der Vektor nicht. Ein gebrochenes Feld (1,5) steht nur im Seitentest, nicht im Vektor, weil der Server den Index als ganze Zahl liest.

### 6w. Kalaha (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/kalaha/kalaha-regeln.js` (104 Zeilen): 14 Mulden, eigenes und gegnerisches Lager, eigene Mulden, Gegenüber (`12 − index`), leere Seite, Säen (gegnerisches Lager überspringen, fangen, Bonuszug, Ende melden) und Einsammeln der Reste mit Sieger. Der Server bleibt der Schiedsrichter (`kalahaPlay`); die Seite nutzt das Modul für Anzeige, lokalen Zweierspiel-Modus und Bot.

**Vergleich vor dem Umbau:** Seite und Server rechneten denselben Ablauf (Verteilen im Kreis, Lager überspringen, Fangen bei der letzten eigenen leeren Mulde, Bonuszug, Ende bei leerer Seite). **Keine Abweichung gefunden.** Unterschied nur im Ablauf: die Seite räumte die Reste in `finishGame`, der Server mitten in `kalahaPlay`; beide sammeln gleich. Die Startzahl (4 Steine je Mulde in der Seite) ist eine Einstellung der Anzeige, keine Regel – der Vektor arbeitet mit eigenen Stellungen, auch mit 6.

**Geändert:**
- Neu `kalaha-regeln.js` (111 Zeilen, IIFE plus `module.exports`): `lager`, `eigeneMulde`, `seiteLeer`, `saeen`, `einsammeln`.
- `kalaha.html` (1103 → 1050 Zeilen): `ownStore`, `opponentStore` und `oppositePit` hatten nach dem Umbau keine Aufrufstelle mehr und sind entfallen; `isOwnPit`, `checkGameEnd` und `finishGame` sind Weiterleitungen; `saeen` verteilt über das Modul und nutzt dessen Ergebnis (Ziel, verteilt, gefangen, bonus, ende), `finishGame` sammelt über `einsammeln`. Texte, Animation und Online-Teil unverändert. Server: keine Zeile geändert.
- Neu `kalaha-vektor.json` (554 Zeilen): 2 Lager, 2 Muldenseiten, 4 Seitenprüfungen, 7 Züge (Start links/rechts/Blau, Fangen, kein Fangen, gegnerisches Lager übersprungen, Bonuszug Blau) und 3 Einsammelproben (ungleich, Gleichstand, leer).
- Neu `kalaha_vektor_test.go` (131 Zeilen, in beiden Serverordnern) und `arbeit/kalaha_regeln_pruefen.js` (52 Zeilen). Der Go-Test prüft Lager, eigene Mulden, leere Seite und die Züge über `kalahaPlay`; `einsammeln` prüft nur Node, weil der Server diesen Schritt im Zug mitrechnet.

**Tests:** `go build`, `go vet` 0; `TestKalahaVektorStimmt` und alle bisherigen Kalaha-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 2 Lager, 2 Muldenseiten, 4 Seiten, 7 Züge, 3 Einsammelproben stimmen`; Seite im Browser (Port 8098): Modul mit 5 Ausgaben geladen, lokale Partie mit 4 Steinen je Mulde, Zug aus Mulde 0 verteilt nach 1–4 (`[0,5,5,5,5,4,…]`), Gold ist dran, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-kalaha` (Seite `5a5ee191…`). Seite `a90b8c8f…`, Modul `18e6cef1…`, Vektor `5c7e049f…`, Test `60f66f25…`, Node-Skript `322f8db0…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** `MULDEN`, `gegenueber` und `naechste` standen in der Schnittstelle, ohne dass die Seite sie rief; `naechste` wurde im Modul gar nicht gebraucht. Alle drei sind aus der Schnittstelle genommen (Modul 111 → 104 Zeilen), ihre Wirkung zeigen die Zugproben: Start links landet im Lager 6, Start rechts überspringt Lager 13, der Fang nutzt `12 − index`, `dran` wechselt richtig. Im Vektor sind damit die Gruppen „MULDEN“ (die Zahl 14 prüfte nur sich selbst), „Gegenüber“ und „Reihenfolge“ entfallen (595 → 554 Zeilen); Go-Test und Node-Skript rechnen `dran` selbst (131 statt 134, 52 statt 63 Zeilen). Die Seite selbst blieb bei 1050 Zeilen und ruft nur `eigeneMulde`, `seiteLeer`, `saeen` und `einsammeln`.

**Offen:** Kein Online-Spiel mit zwei Clients; Bot, Online-Anbindung und die Verteil-Animation prüft der Vektor nicht. Ungültige Züge (leere Mulde, fremde Mulde) prüft nur die Seite; der Server prüft sie im Handler, nicht in `kalahaPlay`.

### 6x. Käsekästchen (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/kaesekaestche/kaesekaestche-regeln.js` (94 Zeilen): Kästchen fertig, Linie frei, Linie setzen (mit den ein oder zwei Kästchen, die sie schließt), freie Linien in Zeichenreihenfolge und volles Brett. Der Server bleibt der Schiedsrichter (`kaesePlayLine`); die Seite nutzt das Modul für Anzeige, lokales Spiel, Bot und die Online-Anzeige.

**Vergleich vor dem Umbau:** Seite und Server prüften dieselben vier Linien, schlossen dieselben Kästchen (bei einer waagerechten Linie oben und unten, bei einer senkrechten links und rechts), gaben die Farbe weiter und endeten bei vollem Brett. **Keine Abweichung gefunden.** Nur die Ablage unterscheidet sich: die Seite führt drei 2-D-Felder (`horizontal[r][c]`, `vertical[r][c]`, `boxes[r][c]`), der Server flache Listen. Das Modul arbeitet auf den 2-D-Feldern der Seite; der Vektor speichert flach wie der Server, und Erbauer wie Node-Prüfung falten ihn für den Aufruf.

**Geändert:**
- Neu `kaesekaestche-regeln.js` (94 Zeilen, IIFE plus `module.exports`): `kastenFertig`, `linieFrei`, `linieSetzen`, `freieLinien`, `brettVoll`.
- `kaesekaestche.html` (1073 → 1038 Zeilen): `isComplete` ist entfallen, `setzeLinie` prüft und schließt über `linieSetzen` (Ergebnis `ok`, `fehler`, `geschlossen`), die Endfrage nutzt `brettVoll`, `freieLinien` und die Vorabprüfung im Online-Klick nutzen das Modul. Anzeige, Texte, Bot und Online-Teil unverändert. Server: keine Zeile geändert.
- Neu `kaesekaestche-vektor.json` (169 Zeilen, flache Listen in je einer Zeile): 5 Kästchenprüfungen (leer, drei Linien, vier Linien, unten rechts, unten rechts unvollständig), 5 Züge (erste Linie, ein Kästchen, zwei Kästchen auf einmal, Randlinie, schon vergebenes Kästchen daneben), 2 Reihenfolgen der freien Linien und 3 Brettprüfungen.
- Neu `kaesekaestche_vektor_test.go` (131 Zeilen, in beiden Serverordnern) und `arbeit/kaesekaestche_regeln_pruefen.js` (81 Zeilen). Der Go-Test prüft `boxComplete` und die Züge über `kaesePlayLine` samt Punkten und „Farbe bleibt bei Kästchen“; `linieFrei`, `freieLinien`, `brettVoll` und die zwei Abweisungen prüft nur Node, weil der Server diese Schritte im Handler macht.

**Tests:** `go build`, `go vet` 0; `TestKaeseVektorStimmt` und alle bisherigen Käsekästchen-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 5 Kästchen, 5 Züge, 2 Reihenfolgen, 3 Brettprüfungen und 2 Abweisungen stimmen`; Seite im Browser (Port 8098): Modul mit 5 Ausgaben geladen, Partie startet, nach drei Linien „Weiter geht's!“, die vierte Linie schließt ein Kästchen („Ein Kästchen! Du darfst nochmal.“, Gold 1), 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-kaesekaestche` (Seite `73c5d590…`). Seite `6f147f49…`, Modul `fa2b9761…`, Vektor `5813507e…`, Test `17cfd0dd…`, Node-Skript `067fd5d7…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Das Modul ist bei 94 Zeilen, und die Seite ruft alle fünf Ausgaben (`kastenFertig` nur noch dort, `linieFrei` im Online-Klick, `linieSetzen`, `freieLinien`, `brettVoll`); nichts davon ist nur für den Vektor da. `linieSetzen` liest das Feld jetzt einmal statt zweimal (`reihe`), damit die zwei Fehlercodes ohne doppelten Zugriff entstehen. In der Seite rechnet keine Regel mehr: `isComplete` ist weg, `setzeLinie` verteilt keine Kästchen selbst, die Endfrage stellt `brettVoll`, die freien Linien kommen aus dem Modul; übrig sind Anzeige, Meldung und Zugwechsel. Der Vektor war mit einer Zahl je Zeile **1813** Zeilen groß (26,7 KB, fast nur `null`); der Erbauer schreibt Listen aus Zahlen, `null` und Farben jetzt in eine Zeile – **169 Zeilen, 12,5 KB** bei gleichen Fällen. Go-Test und Node-Skript blieben unverändert (131 und 81 Zeilen).

**Offen:** Kein Zweierspiel mit zwei Clients im Vektor; Bot und Online-Anbindung prüft er nicht. Die Meldungen des Handlers („Diese Linie ist schon gezogen.“, „Der andere Spieler ist an der Reihe.“) prüft nur der Go-Handler selbst.

### 6y. Vier gewinnt (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/viergewinnt/viergewinnt-regeln.js` (81 Zeilen): Fallzeile, Steinzahl, Viererreihe (waagerecht, senkrecht, beide Schrägen), Zug möglich, volles Brett und der ganze Zug (Stein setzen, Reihe prüfen, volles Brett prüfen). Der Server bleibt der Schiedsrichter (`vierGewinntSetzen`); die Seite nutzt das Modul für Anzeige, lokale Partie, Bot und Online-Anzeige.

**Vergleich vor dem Umbau:** Seite und Server prüften dieselben vier Richtungen in derselben Reihenfolge und gaben dieselben vier Felder zurück, ließen den Stein in dieselbe Zeile fallen, gaben bei fehlender Reihe die Farbe weiter und endeten bei vollem Brett remis. **Keine Abweichung gefunden.** Zwei Unterschiede nur in der Ablage: die Seite führt das Brett flach (42 Felder), der Server als 6 × 7; das Modul arbeitet flach wie die Seite, der Vektor speichert flach, der Go-Test faltet ihn für den Server. Und „Brett voll“ rechnet die Seite als Steinzahl (42), der Server als „oberste Zeile ohne Loch“ – bei regelgerechtem Spiel dasselbe Ergebnis; der Server bleibt bei seiner Rechnung.

**Geändert:**
- Neu `viergewinnt-regeln.js` (81 Zeilen, IIFE plus `module.exports`): `fallZeile`, `anzahl`, `sieger`, `zugMoeglich`, `voll`, `setzen`.
- `viergewinnt.html` (1235 → 1215 Zeilen): `fallZeile`, `anzahl`, `siegerPruefen` und `zugMoeglich` sind Weiterleitungen; `setzeLokal` setzt den Stein über `setzen` und nutzt dessen Ergebnis (Zeile, Reihe, voll), statt selbst zu setzen, zu prüfen und zu zählen. Anzeige, Texte, Bot, Bilanz und Online-Teil unverändert. Server: keine Zeile geändert.
- Neu `viergewinnt-vektor.json` (201 Zeilen): 5 Fallzeilen (leer, drei Steine, volle Spalte, letzte Spalte, Stein oben), 8 Reihenprüfungen (waagerecht, senkrecht, beide Schrägen, nur drei, Lücke, fünf in einer Reihe, oberer Rand), 3 Brettprüfungen, 5 Züge und 3 Abweisungen (volle Spalte, Spalte 7, Spalte −1).
- Neu `viergewinnt_vektor_test.go` (139 Zeilen, in beiden Serverordnern) und `arbeit/viergewinnt_regeln_pruefen.js` (56 Zeilen). Der Go-Test prüft die Reihen über `checkVierGewinntWin`, die Züge über `vierGewinntSetzen` (Brett, Sieger, Reihe, Farbwechsel) und die Abweisungen; `fallZeile`, `anzahl` und `voll` prüft nur Node, weil der Server diese Schritte im Zug mitrechnet.

**Tests:** `go build`, `go vet` 0; `TestVierGewinntVektorStimmt` und alle bisherigen Vier-gewinnt-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 5 Fallzeilen, 8 Reihenprüfungen, 3 Brettprüfungen, 5 Züge und 3 Abweisungen stimmen`; Seite im Browser (Port 8098): Modul mit 6 Ausgaben geladen, lokale Partie gestartet, sieben Klicks (Spalten 0,1,0,1,0,1,0) geben Rot vier senkrecht in Spalte 0 (`winning` (2,0)–(5,0)), Status `finished`, Text „Rot gewinnt mit vier in einer Reihe.“, Spalte 7 wird abgewiesen, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-viergewinnt` (Seite `bbd7b958…`). Seite `7e1e2519…`, Modul `40f17648…`, Vektor `58290c90…`, Test `4819f9f6…`, Node-Skript `6015c747…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Das Modul bleibt bei 81 Zeilen und sechs kleinen Funktionen; fünf davon ruft die Seite, `voll` prüft der Vektor (der Server rechnet „voll“ selbst). In der Seite sind die zwei Einzeiler `anzahl()` und `zugMoeglich()` entfallen – sie rief nur eine Stelle, die jetzt `VierRegeln.anzahl(S.board)` bzw. `VierRegeln.zugMoeglich(S.board, spalte)` direkt nutzt (1217 → 1215 Zeilen). Übrig sind `fallZeile` und `siegerPruefen` als Weiterleitungen, weil der Bot sie oft braucht; eigene Regelrechnung gibt es in der Seite nicht mehr. Am Go-Test sind die Felder `Zeile` und `Fehler` entfallen (nie gelesen), und die eigene Listengleichheit ist durch `slices.Equal` ersetzt – 152 → 139 Zeilen. Im Node-Skript ist die Schlussprüfung „Spalte außerhalb“ entfallen; die Abweisung „Spalte sieben“ im Vektor deckt sie schon (58 → 56 Zeilen). Vektor unverändert.

**Offen:** Kein Zweierspiel mit zwei Clients im Vektor; Bot, Bilanz und Online-Anbindung prüft er nicht. Den Remis-Weg über `setzen` deckt der Vektor nicht ab (kein 41-Steine-Brett ohne Viererreihe); „Brett voll“ prüft nur die eigene Gruppe.

### 6z. Mastermind (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/mastermind/mastermind-regeln.js` (72 Zeilen): Wertung (schwarz und weiß, jede Farbe zählt nur so oft wie im Code, dazu „geknackt“), geheimer Code (Zufallsquelle austauschbar), wer nach einem Versuch dran ist und wer bei aufgebrauchten Versuchen gewinnt. Der Server bleibt der Schiedsrichter (`mastermindAktion`); die Seite nutzt das Modul für Anzeige, lokale Partie, Solo und Bot.

**Vergleich vor dem Umbau:** Wertung, Zufallscode, Sieger bei aufgebrauchten Versuchen (bestes Einzelergebnis, sonst wer überhaupt geraten hat) waren gleich. **Eine Abweichung gefunden:** Wer seine Versuche aufgebraucht hatte, setzte auf der Seite aus; der Server schaltete trotzdem auf ihn um. Dort konnte ein Spieler über zwölf Versuche hinaus raten, und die Partie endete erst, wenn beide zwölf hatten. Aufgelöst nach der Regel „zwölf Versuche je Spieler“ und nach der Seite: `mastermindAktion` lässt den erschöpften Gegner jetzt aus (`if g.Zuege[1-sitz] >= g.Max { gegner = farbe }`). Nur diese Stelle im Server ist neu.

**Geändert:**
- Neu `mastermind-regeln.js` (72 Zeilen, IIFE plus `module.exports`): `werten`, `zufallsCode`, `naechster`, `bester`.
- `mastermind.html` (1300 → 1274 Zeilen): `auswerten` und `zufallsCode` sind Weiterleitungen; der Zugwechsel kommt aus `naechster`, die Wertung aus `werten` (auch im Bot), „geknackt“ und der Sieger aus dem Modul. Anzeige, Texte, Bilanz, Solo und Online-Teil unverändert.
- `mastermind.go` (411 → 416 Zeilen): nur der Zugwechsel nach einem Versuch, siehe oben.
- Neu `mastermind-vektor.json` (218 Zeilen): 9 Wertungen (alles richtig, nichts, schwarz, weiß, gemischt, doppelte Farben), 2 Zufallscodes mit fester Folge, 5 Reihenfolgen (wer dran ist) und 6 Siegerfälle.
- Neu `mastermind_vektor_test.go` (114 Zeilen, in beiden Serverordnern) und `arbeit/mastermind_regeln_pruefen.js` (48 Zeilen). Der Go-Test prüft `mastermindWerten`, den Zugwechsel über `mastermindAktion` (echte Partie, echter Rateweg) und `mastermindBester`; `zufallsCode` prüft nur Node, weil der Server seinen eigenen Zufall hat.

**Tests:** `go build`, `go vet` 0; `TestMastermindVektorStimmt` und alle bisherigen Mastermind-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 9 Wertungen, 2 Zufallscodes, 5 Reihenfolgen, 6 Siegerfälle stimmen`; Seite im Browser (Port 8098): Modul mit 4 Ausgaben geladen, Bot-Partie gestartet, Rateversuch `[0,0,1,1]` wird gewertet (0 schwarz, 0 weiß, Hinweis „Keine Übereinstimmung“), der Bot antwortet nach 1,6 s mit einer eigenen Reihe (1 schwarz, 2 weiß), danach ist wieder Rot dran, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-mastermind` (Seite `dfdb6a1e…`, Server alt). Seite `7c18d3bc…`, Modul `2ba8fe05…`, Vektor `260f42b1…`, Server `7fe5540c…`, Test `ba1b1c61…`, Node-Skript `4950fb33…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Das Modul bleibt bei 72 Zeilen. `andere` war nur noch für den Vektor in der Schnittstelle, die Seite rief es nicht mehr; es ist jetzt innen (für `naechster`) und aus der Schnittstelle raus – vier Ausgaben, alle von der Seite gerufen. `naechster` holt die Gegenfarbe einmal statt zweimal. Die Wertung liefert zusätzlich `geknackt` (vier schwarze), damit die Seite nicht selbst `schwarz === 4` prüft. In der Seite sind die Einzeiler `andere()` und `bester()` entfallen (1276 → 1274 Zeilen); übrig sind `auswerten` und `zufallsCode` als Weiterleitungen, weil der Bot sie oft braucht. Am Go-Test ist die leere `Reihen`-Zeile entfallen (115 → 114); die zwei fest eingetragenen Prüfungen „andere Farbe“ im Node-Skript sind weg, weil `naechster` sie ohnehin über die Reihenfolgen prüft (50 → 48 Zeilen). Vektor um das Feld `geknackt` gewachsen (209 → 218 Zeilen), Inhalt der Fälle gleich.

**Offen:** Online-Duell mit zwei Clients prüft der Vektor nicht; der Zugwechsel ist hier über den Serverweg getestet, nicht im Browser. Die Exen in `spiele/connector*` sind nicht neu gebaut (kein Bau angefordert), sie sind also älter als `mastermind.go`.

### 6aa. Memory (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/memory/memory-regeln.js` (64 Zeilen): Kartenwerte eines Bretts, Mischen (Zufallsquelle austauschbar), Auswertung nach zwei Karten (Paar und Platz), „alle Paare gefunden“, Sieger nach Paaren und Farbwechsel. Der Server bleibt der Schiedsrichter (`memoryAktion`); die Seite nutzt das Modul für Anzeige, lokale Partie, Bot und den Online-Teil.

**Vergleich vor dem Umbau:** Keine Abweichung gefunden. Beide bauen das Brett als Paare 0 … paare−1 (die Seite 6/8/10 nach Knopf, der Server klemmt jede Zahl auf 6/8/10), beide halten beim Treffer den Zug und wechseln nur bei einem Fehlgriff, beide enden, wenn alle Karten gefunden sind, und beide küren nach Paaren (Gleichstand = unentschieden). `memory.go` ist deshalb **unverändert** (`5c3e581a…` in allen vier Ordnern).

**Geändert:**
- Neu `memory-regeln.js` (64 Zeilen, IIFE plus `module.exports`): `andere`, `karten`, `mischen`, `auswerten`, `alleGefunden`, `sieger`.
- `memory.html` (1211 → 1206 Zeilen): `andere()` leitet weiter; `neuesBrett` nimmt Kartenwerte und Mischen aus dem Modul (eigene Mischschleife entfallen); nach zwei Karten kommt Treffer und Platz aus `auswerten` (vorher verglich die Seite selbst und rechnete den Platz zweimal aus), das Spielende prüft `alleGefunden` statt `every(...gefunden)`, `beendeSpiel` holt den Sieger aus `sieger`. Anzeige, Texte, Bilanz, Uhr, Online-Teil und Bot unverändert.
- Neu `memory-vektor.json` (312 Zeilen): 3 Kartenlisten (6, 8, 10 Paare), 2 Mischungen mit fester Zufallsfolge, 6 Züge (Paar oder nicht, Platz je Farbe), 4 Spielenden, 5 Siegerfälle, 2 Farbwechsel.
- Neu `memory_vektor_test.go` (110 Zeilen, in beiden Serverordnern) und `arbeit/memory_regeln_pruefen.js` (55 Zeilen). Der Go-Test prüft `memoryNewGame` (Paare, Kartenwerte je zweimal), `memoryFertig` (aus der Besitzerliste gebaut), `memorySieger` und `memoryOther`; Kartenwerte, Mischen und die Auswertung prüft nur Node, weil der Server mit eigener Zufallsquelle mischt und in `memoryAktion` wertet.

**Tests:** `go build`, `go vet` 0; `TestMemoryVektorStimmt` und alle bisherigen Memory-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 3 Kartenlisten, 2 Mischungen, 6 Zügen, 4 Spielenden, 5 Siegerfälle und 2 Farbwechsel stimmen`; Seite im Browser (Port 8098): Modul mit 6 Ausgaben geladen, Partie „Zwei am Gerät“ gestartet, ein gefundenes Paar gibt Rot ein Paar und lässt Rot dran („Du findet ein Paar …“), ein Fehlgriff wechselt auf Blau („Kein Paar – Spieler 2 ist dran.“), 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-memory` (Seite `e3f0dffa…`). Seite `96642e8c…`, Modul `bce63ad9…`, Vektor `c43355aa…`, Test `45d53c63…`, Node-Skript `d3c68722…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Die Seite rechnete noch zwei Regeln selbst: den Vergleich `wert === wert` und den Platz (`farbe === "red" ? 0 : 1`, zweimal). Beides steht jetzt in `auswerten(wertA, wertB, farbe)` im Modul, die Seite setzt nur noch `besitzer` und zählt (Modul 57 → 64 Zeilen, sechs Ausgaben, alle von der Seite gerufen; Vektor 262 → 312 Zeilen mit 6 Zügen). Der Einzeiler `andere()` in der Seite ist entfallen, sie ruft `MemoryRegeln.andere` direkt (1206 Zeilen, ein paar Zeilen für die Auswertung dazu). Am Go-Test ist das Feld `Werte` entfallen (Länge kommt aus `2 * Paare`) und die Besitzerliste wird in einem Durchgang gebaut (111 → 110). Am Node-Skript ist nichts entfallen, es prüft jetzt die Züge mit (49 → 55 Zeilen). `memory.go` bleibt unverändert.

**Offen:** Das Online-Duell mit zwei Clients prüft der Vektor nicht; der Serverweg ist über `memoryAktion`-nahe Funktionen (`memoryFertig`, `memorySieger`) getestet, nicht im Browser. Die Exen in `spiele/connector*` sind nicht neu gebaut (kein Bau angefordert).

### 6ab. Risiko (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/risiko/risiko-regeln.js` (116 Zeilen): Würfeln (Zufallsquelle austauschbar), Kampfvergleich (höchster gegen höchsten, Gleichstand für die Verteidigung), Verstärkung (ein Drittel der Gebiete, mindestens drei, plus Kontinentbonus), Satzwerte, Kartensatz (drei gleiche, drei verschiedene, Joker ersetzt alles), das Ziel im Schnellspiel, die Siegprüfung aller Modi, die Missionen und die Hauptstädte. Der Server bleibt der Schiedsrichter (`risikoAktion` in `risiko.go`); die Seite nutzt das Modul für Anzeige, lokale Partie und KI.

**Vergleich vor dem Umbau:** Würfel, Kampfvergleich, Verstärkung, Satzwerte und Satzprüfung waren gleich (auch die 47 Gebiete, ihre Nachbarn und die sechs Kontinentboni stimmen überein; nur die Reihenfolge der Kontinente ist im Server sortiert). **Eine Abweichung gefunden:** Im Schnellspiel gewann der Server immer bei 24 Gebieten. Bei 47 Gebieten steht es nach dem Aufstellen aber schon etwa 24 : 23, also hätte eine Partie zu zweit sofort nach der ersten Aktion geendet. Die Seite hält zu zweit erst bei 30 Gebieten (der Starttext sagt das seit dem Umbau der Seite: „Sieger bei 24 Gebieten (zu zweit 30)“). Aufgelöst nach der Seite: neu `risikoSchnellZiel(spieler)` in `risiko.go`, `risikoSiegGrund` fragt sie. Nur diese Stelle im Server ist neu.

**Geändert:**
- Neu `risiko-regeln.js` (116 Zeilen, IIFE plus `module.exports`): `wuerfle`, `vergleiche`, `verstaerkung`, `satzWert`, `istSatz`, `schnellZiel`, `sieg`. `missionErfuellt` und `hauptstaedteGehalten` sind innen; die Seite ruft nur `sieg` und reicht Zahlen, Listen und die Gebietskarte herein.
- `risiko.html` (3611 → 3584 Zeilen): `wuerfle`, `vergleiche`, `verstaerkung`, `kartenSatzWert`, `istSatz` und `schnellZiel` leiten weiter; `siegText` baut nur die Lage (eigene Gebiete, volle Kontinente, Mission, Hauptstädte mit Gebietskarte, Team-Gebiete) und fragt `sieg`; die Texte stehen in der Seite; die eigene Satzwertliste `SATZ_WERTE` ist entfallen. Anzeige, Karte, Einrichtung, KI, Online-Teil und Hauptstädte unverändert.
- `risiko.go` (1155 → 1157 Zeilen): `risikoSchnellZiel` und sein Aufruf, siehe oben; dazu ist der tote Block im Team-Fall entfallen (`mitglieder` wurde gezählt und nie benutzt, `_ = mitglieder`).
- Neu `risiko-vektor.json` (779 Zeilen): 4 Würfe mit fester Zufallsfolge, 6 Kämpfe, 6 Verstärkungen, 5 Satzwerte, 8 Sätze, 6 Schnellspiel-Ziele, 14 Siegfälle (alle sechs Modi), 6 Missionen und 3 Hauptstadtfälle.
- Neu `risiko_vektor_test.go` (383 Zeilen, in beiden Serverordnern) und `arbeit/risiko_regeln_pruefen.js` (74 Zeilen). Der Go-Test prüft `risikoVergleiche`, `risikoSatzWert`, `risikoIstSatz`, `risikoSiegGrund` (Schnellspiel je Spielerzahl, alle Modi, Hauptstädte, Team) und `risikoMissionErfuellt`; jede Vektorgruppe trägt dafür ein Feld `fall`, aus dem der Test die Partie aufbaut. `risikoVerstaerkung` prüft Gebiete und volle Kontinente. Würfe prüft nur Node, weil der Server mit eigener Zufallsquelle würfelt.

**Tests:** `go build`, `go vet` 0; `TestRisikoVektorStimmt` und alle bisherigen Risiko-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 4 Würfe, 6 Kämpfe, 6 Verstärkungen, 5 Satzwerte, 8 Sätze und 6 Schnellspiel-Zielen, 14 Siegen, 6 Missionen und 3 Hauptstadtfällen stimmen`; Seite im Browser (Port 8098): Modul mit 7 Ausgaben geladen, `wuerfle(3)` absteigend, `vergleiche([6,4],[5,5])` 1 : 1, Satz aus drei verschiedenen Zeichen gilt, zwei gleiche und eines anders nicht, Satzwert 4; Schnellspiel zeigt zu zweit „Wer zuerst 30 Gebiete hält“, zu dritt 24; Siegprüfung im Browser: 46 Gebiete false, 47 true, Schnell zu zweit 30 true und 29 false, zwei Kontinente false und drei true, Mission mit beiden Kontinenten true, 25 Gebiete false und zerstörter Gegner true, beide Hauptstädte true und eine fremde false, Team über Welt und über ausgeschaltete Gegner true, sonst false; 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-risiko` (Seite `7d7c1869…`, Server alt `5d26d89b…`). Seite `ee84640e…`, Modul `a6e0f1c6…`, Vektor `3b33ffb5…`, Server `b4cdc150…`, Test `410332ff…`, Node-Skript `16861de7…` – je Ablage gleich.

**Nachgesehen (09.12.2026, dritter Blick):** Siegprüfung, Missionen, Hauptstädte und Teamregel sind jetzt im Modul: `sieg(modus, lage)` entscheidet je Modus, `missionErfuellt` prüft die drei Missionsarten, `hauptstaedteGehalten` alle Hauptstädte; `siegText` in der Seite liefert nur noch den Text. Der Vektor wuchs um 14 Siegfälle, 6 Missionen und 3 Hauptstadtfälle, der Go-Test um einen zweiten Test mit Aufbau je Fall (170 → 406 Zeilen). Beim Aufbau fiel ein toter Block im Server auf: der Team-Fall zählte `mitglieder` über `g.Hauptstaedte[i]` und benutzte das Ergebnis nie (`_ = mitglieder`); er ist entfallen (risiko.go 1164 → 1157). Die Regel blieb gleich; der Test lief vorher in einen Indexfehler, weil die Testpartie keine Hauptstädte hat. Die Phasenprüfungen (Nachbarschaft, Besitz, Armeen, Reihenfolge) stehen weiter doppelt; sie hängen an der Partie, nicht an einer reinen Regel.

**Nachgesehen (09.12.2026, vierter Blick):** Das Modul hatte zwei Ausgaben, die nur über `sieg` gebraucht werden: `missionErfuellt` und `hauptstaedteGehalten` sind jetzt innen, die Schnittstelle hat sieben Ausgaben (`wuerfle`, `vergleiche`, `verstaerkung`, `satzWert`, `istSatz`, `schnellZiel`, `sieg`). Die Seite reichte vorher Fertigmeldungen herein (`mission: true`, `hauptstaedte: true`, `teamWelt: true`) und rechnete selbst „Gegner zerstört“ (ausgeschieden oder keine Gebiete) und die Team-Gebiete; jetzt reicht sie Zahlen, Listen und die Gebietskarte herein, `sieg` entscheidet alles. Der Einzeiler `hauptstaedteGehalten(k)` in der Seite ist entfallen (3589 → 3584). Am Go-Test sind die Strukturen `rskLage`, `rskMission` und `rskMissionLage` entfallen, weil Go nur `fall` und Erwartung liest; die Missionsfälle laufen jetzt über `risikoSiegGrund` statt über `risikoMissionErfuellt` (406 → 383 Zeilen). Der Vektor wuchs durch die ausführlichere Lage (719 → 779 Zeilen). `risiko.go` bleibt unverändert (`b4cdc150…`).

**Offen:** Der Vektor deckt nicht die Phasenprüfungen (Nachbarschaft, Besitz, Armeen, Reihenfolge) und nicht die Vergabe der Missionen; die stehen weiter doppelt in `risiko.html` und `risiko.go` (der Server prüft dort jede Aktion selbst). Eine ganze lokale Partie und ein Live-Duell mit zwei Clients wurden nicht gespielt. Die Exen in `spiele/connector*` sind nicht neu gebaut (kein Bau angefordert), sie sind also älter als `risiko.go`.

### 6ac. Pig (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/pig/pig-regeln.js` (50 Zeilen): Ziel (100 Punkte), Augenzahl (Zufallsquelle austauschbar), ein Wurf (eine 1 löscht die Rundensumme und beendet den Zug, sonst zählt die Zahl dazu), Sichern (Rundensumme aufs Konto, ab dem Ziel gewonnen) und wer danach dran ist. Der Server bleibt der Schiedsrichter (`pigWurf`, `pigSichern` in `pig.go`); die Seite nutzt das Modul für Anzeige, lokale Partie und Bot.

**Vergleich vor dem Umbau:** Keine Abweichung gefunden. Beide haben das Ziel 100, beide löschen bei einer 1 die Rundensumme und geben den Zug weiter, beide zählen 2 bis 6 zur Summe, beide sichern nur mit einer Summe über 0, und beide entscheiden die Partie erst beim Sichern (wer über das Ziel würfelt, muss noch sichern). `pig.go` ist deshalb **unverändert** (`249241ef…` in allen vier Ordnern).

**Geändert:**
- Neu `pig-regeln.js` (50 Zeilen, IIFE plus `module.exports`): `ZIEL`, `augenzahl`, `wurf`, `sichern`, `naechster`.
- `pig.html` (1200 → 1201 Zeilen): `ZIEL` kommt aus dem Modul, die Augenzahl aus `augenzahl()`, der Wurf aus `wurf()`, das Konto aus `sichern()`, der Zugwechsel aus `naechster()`. Anzeige, Schweine, Bot-KI, Verlauf, Online-Teil und Pause unverändert.
- Neu `pig-vektor.json` (152 Zeilen): Ziel, 4 Würfe mit fester Zufallsfolge, 5 Züge (1 mit und ohne Summe, 2, 6 nach 94, 3 nach 20), 6 Sicherungen (bis 94 + 5, 90 + 9, 90 + 10, 99 + 1, 60 + 45) und 5 Reihenfolgen.
- Neu `pig_vektor_test.go` (118 Zeilen, in beiden Serverordnern) und `arbeit/pig_regeln_pruefen.js` (52 Zeilen). Der Go-Test prüft `pigWurf` (Summe und Zugwechsel), `pigSichern` (Konto, Sieg, Summe gelöscht) und die Reihenfolge über einen Wurf mit einer 1; die Augenzahl prüft nur Node, weil der Server mit eigener Zufallsquelle würfelt.

**Tests:** `go build`, `go vet` 0; `TestPigVektorStimmt` und alle bisherigen Pig-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: Ziel 100, 4 Würfe, 5 Züge, 6 Sicherungen und 5 Reihenfolgen stimmen`; Seite im Browser (Port 8098): Modul mit 5 Ausgaben geladen, eine 1 nach 17 löscht 17, eine 6 nach 94 ergibt 100, Sichern 90 + 10 gewinnt und 90 + 9 nicht, Partie „Du gegen Bot 1“ gestartet, drei Würfe ergaben 15 in diesem Zug, der Zug blieb beim Spieler, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-pig` (Seite `d034e614…`, Server `249241ef…`). Seite `9c82d9ad…`, Modul `e45dfbaa…`, Vektor `1abdda36…`, Server `249241ef…`, Test `9f811c51…`, Node-Skript `1134cdeb…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Das Modul bleibt bei 50 Zeilen und fünf Ausgaben; alle werden von der Seite gerufen, und jede Regel steht genau einmal drin. Die Seite rechnete noch die gelöschte Summe doppelt: sie setzte `wer.runde = 0` selbst, obwohl `wurf` schon 0 liefert; jetzt übernimmt sie `wer.runde = zug.runde` vor der Fallunterscheidung (1202 → 1201 Zeilen). Was in der Seite bleibt, sind Zustandsprüfungen (läuft die Partie, ist der Spieler dran, ist gerade eine Animation offen) und die Bot-Strategie mit dem Ziel 100 – beides keine Regeln des Spiels. Am Go-Test ist das Feld `Verloren` entfallen (Go liest nur Summe und Zugwechsel) und die doppelte Prüfung „gelöschte Summe“, weil `RundeNeu` sie schon abdeckt (122 → 118 Zeilen). Am Node-Skript ist nichts entfallen; es prüft weiter alle vier Ausgaben. `pig.go` und der Vektor bleiben unverändert.

**Offen:** Eine ganze Partie bis 100 Punkte wurde nicht gespielt, und der Online-Teil (Server entscheidet) nicht im Browser. Die Bot-KI (Wahrscheinlichkeitstabelle) steht nur in der Seite; der Server hat eigene Bot-Züge (`bot_pig.go`), die nicht Teil des Vektors sind. Die Exen in `spiele/connector*` sind nicht neu gebaut (kein Bau angefordert).

### 6ad. Streichholzspiel (Brettspiel, 09.12.2026)

**Einordnung:** Die Regeln stehen jetzt in `spiele/brettspiele/streichholzspiel/streichholz-regeln.js` (34 Zeilen): 21 Hölzer, erlaubt sind 1 bis 3 Hölzer und nie mehr als liegen, ein Zug liefert den neuen Rest, den nächsten Spieler und – beim letzten Holz – Verlierer und Sieger. Der Server bleibt der Schiedsrichter (`streichholzNehmen` in `streichholz.go`); die Seite nutzt das Modul für die lokale Partie, die Knöpfe und die Anzeige.

**Vergleich vor dem Umbau:** Keine Abweichung gefunden. Beide haben 21 Hölzer, beide erlauben 1 bis 3 und lehnen mehr ab, als noch liegen, beide geben nach einem Zug den Zug weiter, beide beenden die Partie beim letzten Holz, und in beiden verliert, wer es nimmt. `streichholz.go` ist deshalb **unverändert** (`bb49aaf4…` in allen vier Ordnern).

**Geändert:**
- Neu `streichholz-regeln.js` (34 Zeilen, IIFE plus `module.exports`): `TOTAL`, `erlaubt`, `nehmen`. `andere` bleibt intern.
- `streichholzspiel.js` (566 Zeilen): `TOTAL` kommt aus dem Modul, die Knöpfe fragen `erlaubt`, der Zug läuft über `nehmen` (Rest, nächster Spieler, Sieger und Verlierer). Die zwei eigenen Vergleiche `n < 1 || n > 3 || n > remaining`, die Dreiecksverteilung des Gewinners und der eigene Zugwechsel sind entfallen. Anzeige, Hölzer zeichnen, Startbild, Pause, Ton, Online-Teil und Ergebnis-Karte unverändert. `streichholzspiel.html` (535 Zeilen) lädt das Modul vor dem Spiel.
- Neu `streichholz-vektor.json` (172 Zeilen): 21 Hölzer, 10 Erlaubnis-Prüfungen (1, 3, 0, 4, −1, 3 bei 3, 3 bei 2, 1 bei 1, 2 bei 1, 1 bei 0), 6 Züge (drei und eins von 21, zwei von 18, das letzte Holz aus jeder Farbe) und 3 Reihen (siebenmal drei, elf Züge, ein Holz).
- Neu `streichholz_vektor_test.go` (129 Zeilen, in beiden Serverordnern) und `arbeit/streichholz_regeln_pruefen.js` (54 Zeilen). Der Go-Test spielt jede Erlaubnis und jeden Zug über `streichholzNehmen` und prüft Rest, Zugrecht, Ende, Sieger und Verlierer; die Reihen spielt er Zug für Zug. Nicht im Vektor: die Ablehnung bei falschem Zugrecht, bei fehlender aktiver Partie und halbe Zahlen – das erste prüft `streichholz_test.go`, das zweite die Seite selbst, das dritte kann der Server nicht bekommen (er nimmt nur ganze Zahlen).

**Tests:** `go build`, `go vet` 0; `TestStreichholzVektorStimmt` und alle bisherigen Streichholz-Tests grün in allen vier Serverordnern; Node in beiden Ablagen `gleich: 21 Hölzer, 10 Prüfungen, 6 Züge und 3 Reihen stimmen`; Seite im Browser (Port 8098): Modul mit 3 Ausgaben geladen, 4 Hölzer abgelehnt, 3 bei 3 erlaubt, 3 bei 2 nicht, Partie gestartet mit 21 Hölzern, Zug 1: 18 und Gold dran, Zug 2: 16 und Kupfer dran, danach bis zum Ende gespielt: 21 genommen, Gold nimmt das letzte Holz und verliert, Kupfer gewinnt, 0 Seitenfehler. Sicherung in `arbeit/temp/sicherung-streichholz` (Seite `ef3ddc85…`, HTML `7cf61fd0…`, Server `bb49aaf4…`). Seite `3c390bff…`, HTML `42fccc02…`, Modul `98e78853…`, Vektor `1ec4188b…`, Server `bb49aaf4…`, Test `8794667c…`, Node-Skript `663b1aba…` – je Ablage gleich.

**Nachgesehen (09.12.2026, zweiter Blick):** Das Modul bleibt bei 34 Zeilen und drei Ausgaben (`TOTAL`, `erlaubt`, `nehmen`); alle drei ruft die Seite, `andere` bleibt innen, und jede Regel steht genau einmal drin. Die Seite prüfte die Anzahl doppelt: erst mit `erlaubt`, drei Zeilen später noch einmal über den Rückgabewert `null` von `nehmen`. Die zweite Prüfung ist weg (566 Zeilen), weil `erlaubt` mit denselben Werten kurz vorher läuft. Was in der Seite bleibt, sind Zustandsprüfungen (Startbild, läuft die Partie, Pause) und das Zeichnen der Hölzer – keine Regel. Am Go-Test ist nichts entfallen: jedes Feld des Vektors wird gebraucht (Rest, Zugrecht, Ende, Sieger, Verlierer). Am Node-Skript ist eine Prüfung entfallen, die schon aus dem Rest folgt („Reihe endet“, 54 Zeilen). Im Vektor steht statt `spiel` und `stand` jetzt ein Beschreibungssatz wie bei Pig (172 Zeilen). `streichholz.go` und der Go-Test bleiben unverändert.

**Offen:** Der Online-Teil (Server entscheidet, Seite zeigt nur an) wurde nicht im Browser gespielt, und ein Spiel gegen den Bot nicht. Der Bot (`bot_streichholz.go`) wählt seine Hölzer nach eigener Rechnung; er geht durch denselben `streichholzNehmen` und ist nicht Teil des Vektors. Die Exen in `spiele/connector*` sind nicht neu gebaut (kein Bau angefordert).

### 5. Reihenfolge

1. Kniffel vollständig abschließen – erledigt am 09.12.2026, ohne Fristen.
2. Zehntausend.
3. Chicago.
4. Shipcrew.
5. Weitere Spiele aus Gruppe 3 prüfen – erledigt am 09.12.2026 (5b): nur Doodle Jump passt, kein Umbau nötig.
6. Gruppe 2 nur mit gemeinsamen Prüfvektoren absichern – Skyjo (5a), Sechsundsechzig (6a), Schwimmen (6b), Poker (6c), MauMau (6d), UNO (6e), Arschloch (6f), Mäxchen (6g), Baccara (6h) und Siebzehn (6i) fertig – Gruppe 2 abgeschlossen.
7. Brettspiele mit doppelten Regelrechnungen: Dame (6j), Backgammon (6k), Domino (6l), Schiffe versenken (6m), Bingo (6n), Mühle (6p), Reversi (6r), Go (6s), Halma (6t), Schach (6u), Tic-Tac-Toe (6v), Kalaha (6w), Käsekästchen (6x), Vier gewinnt (6y), Mastermind (6z), Memory (6aa), Risiko (6ab), Pig (6ac) und Streichholzspiel (6ad) fertig, Kniffel seit dem 09.12.2026 ebenfalls (die Seite rechnet, Vektor in Go und Node geprüft) und Zehntausend mit Vektortest in Go und Node abgesichert; die Liste ist damit abgearbeitet.

### Arbeitsregeln

- Jedes Spiel einzeln bearbeiten.
- Keine parallele Umstellung mehrerer Spiele.
- Keine Änderungen an Mahjong oder anderen ausdrücklich geschützten Spielen.
- Vor Änderungen Backups außerhalb der Projekte unter `C:\Users\DarkP\Documents\arbeit\temp`.
- Homepage und GitHub-Arbeitskopie synchron halten.
- Tests gezielt und ohne lange Browser-Testreihen.
- Nichts committen oder pushen, solange das nicht ausdrücklich beauftragt wurde.

---

## 04.12.2026 · Bop 'n Rumble: Startblocker und Touchlayout behoben

**Ursache:** Auf 390 × 844 lag der Startknopf bei y = 1251 und damit 407 px unter dem sichtbaren Bereich; ohne 770 px Scrollen war er nicht erreichbar. Nach dem Start lief die Phase auf `intro`, aber das Intro-Overlay war auf die 16:9-Bühne (219 px) begrenzt. Die Karte endete bei y = 330, „Los geht’s“ lag bei y = 381–420 und war abgeschnitten. Das Spiel wirkte deshalb wie im Startbildschirm hängend.

**Behoben:** Auf ≤ 900 px steht die Startleiste fest am unteren Rand (inkl. Safe-Area). Intro-, Pause-, Bühnenende-, Game-over- und Sieg-Overlays nutzen den ganzen Bildschirm; die Karte scrollt, die Aktionsknöpfe bleiben sichtbar. Touchgruppen neu geordnet: links ◀ ▶ mit ▼ darunter, rechts ▲/★ oben und BOP/KICK unten, mit sichtbaren Labels für Sprung, Ducken und Spezial. Keine API-2.0- oder Offline-Änderung, keine anderen Spiele angefasst.

**Geprüft (Chromium, Android-Emulation 390×844, 320×568, 844×390, echte CDP-Touch-Events, 0 JS-Fehler):** Startknopf sofort sichtbar (390: y 759–807; 320: 483–531; 320×480: 395–443; quer: 305–353); „Los geht’s“ vollständig sichtbar (390: 522–566; 320: 384–428; 320×480: 340–384; quer: 283–327); sieben Tasten 56/64, 50/58 bzw. 48/54 px ohne Überlappung oder Abschneiden, kein Querscrollen. Auch bei 320×480 (Adressleiste) enden alle Tasten bei y=479; Pause/Beenden/Vollbild und Overlay-Knöpfe sind mindestens 44 px hoch. Start → Bühne → `intro` → `spiel`; Bewegung 207 px/0,8 s; BOP, KICK, Sprung, Ducken, Spezial; Treffer 100 → 1 Energie und 5 → 4 Leben. Bühne 1 in 16,2 s (390×844, 2308 Punkte) bzw. 15,7 s (320×568, 2550 Punkte) mit vier Wellen, 5 Leben, Weiter zu Bühne 2, Pause/Weiter und Beenden zurück zum Start. Bühne 9: vier Wellen, Boss „Der Bop-König“ (398 HP), `sieg` nach 32,7 s, 19.966 Punkte, 5 Leben, Zur Auswahl. Game-over-Overlay auf 320×568: Karte 121–447, beide Knöpfe 386–430 (44 px), „Nochmal“ → intro, „Zur Auswahl“ → start; auf 320×480 Karte 77–403, Knöpfe 342–386. Endzustand für die Layoutmessung gesetzt.

**Nicht geprüft:** physisches Android-Gerät (echter Finger, Chrome-Adressleiste, Notch/Safe-Area, Lautsprecher, Vollbild, Geräteleistung). Die Emulation ersetzt diese Handyprüfung nicht.

**Geändert:** `spiele/arcade/bop-n-rumble/bop-n-rumble.html`, `bop-n-rumble.css`, `README.md`; beide Ablagen bytegleich. Sicherung: `sicherung/bop-n-rumble-2026-12-04-vor-mobile-fix/` (HTML, CSS, drei JS-Dateien). Kein Commit/Push.

---

## 03.12.2026 · Adventskalender-Gewinnspiele: 555 Einträge übernommen

**Fundort:** Die gestrige Recherche lag außerhalb des Repos unter `Documents\arbeit\adventskalender-gewinnspiele-2026.html` (1,3 MB, Stand 2. Dezember 2026), die Arbeitsdaten unter `Documents\arbeit\adventskalender-work`. Die alte Seite wurde vor dem Umbau vollständig nach `sicherung/2026-12-03-gewinnspiele/Gewinnspiele.html` gesichert (SHA-256 `e3035f18…`).

**Übernommen:** 555 eindeutige Gewinnspiele, alphabetisch nach Veranstalter (A–Z, Zahlen unter `#`), mit Beschreibung, Gewinn, Teilnahmeschluss, Bedingungen und direktem Original-Link. 10 Einträge mit nachgewiesener Telefonpflicht sind separat dokumentiert und aus der Liste entfernt (8 alte + 2 neue). 75 Einträge mit nicht prüfbarer Telefonanforderung bleiben mit dem Badge „Manuell prüfen“. Eine SMS-Pflicht oder telefonische Bestätigung war bei keinem Eintrag nachweisbar; PRISMA nennt SMS nur als alternativen Teilnahmeweg. Die alte Liste hatte 69 Gewinnspiel-Links; 19 stehen exakt in der neuen Liste, die übrigen 50 bleiben als Archiv erreichbar. Google-Suche, Zurück-Links, Datum/Uhrzeit und die alten Vermerke wurden erhalten.

**Geprüft (Chromium, 1366×900 und 390×844):** 555 Karten, 26 Gruppen, 555 eindeutige Links, keine fehlenden `href`, keine Duplikate, Sortierung je Gruppe und gesamt korrekt; 10 Ausschlüsse, 75 manuell; 50 Archiv-Links; 0 Telefon-/SMS-Treffer in den Karten; kein Querscrollen; Suche „Sparkasse“ 94 Treffer und danach wieder 555; 0 JS-Fehler; Atkinson-Schrift geladen. Statisch: 69 alte Links vollständig vorhanden, 555/555 Recherche-Links übernommen, `git diff --check` sauber.

**Geändert:** `seiten/Gewinnspiele.html`, `ENTWICKLUNGSSTAND.md`; beide Ablagen bytegleich. **Nicht geprüft:** jeder einzelne der 555 Veranstalter-Links live im Browser (498 antworten 2xx/3xx, 53 unbestätigt, 4 HTTP 404) und die Teilnahmebedingungen hinter Logins/JavaScript.

---

## 03.12.2026 · Grafikstil: Spielerwahl bleibt stehen

**Ursache:** Die Online-Brücken im Connector riefen `start({stil})` nicht nur beim Öffnen, sondern bei jeder Zustandsaktualisierung erneut auf (Scherzshow-Takt 1000 ms). Die Spiele übernahmen den Stil bei jedem Aufruf. Zusätzlich setzte `stil.js` die gespeicherte Vorgabe nach `DOMContentLoaded` noch einmal und überschrieb damit eine Stilwahl, die das Spiel beim Initialisieren gesetzt hatte.

**Behoben:** Beide Connectoren haben jetzt eine zentrale Stilsperre (`spielApiMitStilSperre`) für alle Spiele der Schnittstelle 2.0, auch für die direkten APIs von Labyrinth, Malen und Streichholz. Pro bewusst geöffneter Spielsitzung nimmt sie `stil` genau einmal an; spätere Status-, Rejoin- und Taktaufrufe verlieren das Feld. Eine reine Stilvorgabe nach der Sperre wird ganz verworfen, damit aus `start({stil})` nicht `start({})` und damit eine neue Partie wird. `spielOeffnen` mit anderer Adresse oder nach dem Schließen öffnet die Vorgabe wieder; ein Reload des Rahmens nicht. `stil.js` wendet die gespeicherte Vorgabe nach dem Aufbau nur noch an, wenn das Spiel nicht selbst eine andere Ansicht gesetzt hat.

**Geprüft (Chromium, lokaler Connector 8771, 0 JS-Fehler):** Scherzshow mit Connector-Vorgabe `klassisch`/`maedchen`/`buben` → jeweils korrekt übernommen; Wechsel im Spiel auf einen anderen Stil bleibt nach 3 Takten (3 s) stehen; Reload behält die Spielerwahl; bewusstes Schließen und Neuöffnen übernimmt wieder die aktuelle Connector-Vorgabe (`maedchen`). Labyrinth: Vorgabe `buben` → `buben`, Wahl `maedchen` bleibt nach 1,6 s und nach Reload, neue Sitzung mit Connector `maedchen` → `maedchen`. Tic Tac Toe: Vorgabe `buben` bleibt nach 3 Takten. `stil.js` unverändert in Kniffel direkt: global `buben` → `html[data-stil=buben]`. `sync.py --pruefen`: 239 Dateien synchron.

**Geändert:** `spiele/connector/connector.html`, `spiele/connector-online/connector.html` (bytegleich), `spiele/stil.js`, `SPIELE-SCHNITTSTELLE.md` (Abschnitt 3.4), beide Ablagen.

**Nicht geprüft:** komplette Partien in allen drei Ansichten, Touch-Bedienung, echter Mehrspielerbetrieb mit zwei Geräten.

---

## 03.12.2026 · Labyrinth startet nicht mehr automatisch online

**Ursache:** Der Connector rief beim bloßen Öffnen des Labyrinths `rejoin` und danach `create` auf; `labSpiel()` erkannte das Spiel nur an der Rahmen-URL. Damit entstand ohne Klick eine Lobby 1/2 und das Spiel wartete. `online-sync.js` ist dagegen von keiner Spielseite geladen; die automatische Lobby kam aus der Connector-Brücke. Risiko hatte denselben Einstieg: `risiko-fern.js` aktivierte sich bei `?room&id` ohne `modus=online`.

**Behoben:** `labSpiel()`/`labBrueckeAn()` arbeiten nur noch bei `framePartie.modus === "online"`; „Am Gerät spielen“ öffnet ausschließlich den Startbildschirm. „Online spielen“ setzt den Modus und öffnet eine vorhandene Labyrinth-Partie, statt sie erneut anzubieten. Risiko lädt die Online-Brücke nur noch mit `modus=online`, Einladungslinks tragen den Parameter. Lokale Partien und Direktaufrufe bleiben ohne `/api/`-Ruf.

**Geprüft:** Chromium gegen lokalen Connector: lokal 0 `/api/labyrinth`-Rufe, Startbildschirm sichtbar, lokale Partie startbar; bewusst online 1/2-Lobby, zweiter Client 2/2, beide bereit, Start, beide Bretter synchron; Schließen und erneutes „Online spielen“ öffnet dieselbe Partie; lokal trotz laufender Onlinepartie ohne Schleier. Risiko mit `?room&id` ohne Modus: kein `onlineLobby`, Startknopf sichtbar, 0 `/api/risiko`- und `/api/presence`-Rufe. Direktaufruf Labyrinth ohne Connector: Startbildschirm, lokale Partie, 0 `/api/labyrinth`-Rufe; 0 JS-Fehler. Go: `go vet` und `go test -count=1 ./...` in beiden Connector-Bäumen grün (80,75 s / 82,45 s). `sync.py --pruefen`: 239 Dateien synchron. `node --check risiko-fern.js`, `git diff --check` sauber.

**Geändert:** `spiele/connector/connector.html`, `spiele/connector-online/connector.html` (bytegleich), `spiele/brettspiele/risiko/risiko-fern.js`; beide Ablagen.

**Nicht geprüft:** Touch-Bedienung, echter Netzwerkabbruch, visuelle Abnahme auf Handy/Tablet.

---

## 02.12.2026 · Connector: Eigener Spielername wieder änderbar

**Ursache:** Beim Beitritt schickte die Seite den Feldnamen ohne `umbenennen`. Der Server behielt für eine bekannte Kennung den alten Namen, und die Beitrittsantwort schrieb ihn wieder ins Feld – ein vor oder während des Logins getippter Name ging verloren. Der Selbst-Weg `/api/presence` mit `umbenennen:true` änderte außerdem nur Raum und Chat: laufende Partien, offene Tische und Einladungen behielten den alten Namen, der Raumtitel des Besitzers blieb stehen. Ein `blur`-Handler verwarf halb getippte Namen.

**Behoben:** Nur eine ausdrückliche Eingabe setzt jetzt `umbenennen`; ein Entwurf bleibt beim Beitritt und bei Statusabrufen stehen und wird nach dem Login nachgereicht. Enter vor dem Login merkt den Namen vor, „Speichern“/Enter übertragen ihn, Esc verwirft ihn. Der Blur-Handler verwirft nichts mehr. Serverseitig ruft `/api/presence` beim Selbst-Umbenennen `spielerUmbenennen` (alle Partien und Angebote), `messagesUmbenennen` (Chatverlauf) und `einladungenUmbenennen` (offene Einladungen) auf; der Besitzer aktualisiert `OwnerName` und Raumtitel. Die Admin-Route zieht Einladungen ebenfalls nach. 24-Zeichen-Grenze und Namenlos-Logik bleiben.

**Geprüft:** 27 Browser-Prüfungen in Chromium gegen einen lokalen Server (Desktop, 390×844, 820×1180): Name vor dem Login getippt (mit und ohne Enter) übernommen; Umbenennen nach dem Login; Reload und Offline/Online ohne Rücksetzer; Admin-Umbenennung zieht ins Feld und überlebt den Reload; Handy-/Tablet-Speichern; 24 Zeichen; leerer Name → „Namenloser N“; 0 JS-Fehler, kein Querscrollen. Go: `go vet` und `go test ./...` in `spiele/connector` (74,75 s) und `spiele/connector-online` (93,53 s) grün, inklusive neuer Tests für Chat, Partien, Angebote, Einladungen, Besitzer, Wiederverbindung und 24-Zeichen-Grenze. `sync.py --pruefen`: 239 gemeinsame Dateien synchron.

**Geändert:** `spiele/connector/{connector.html,lobby.go,einladung.go,umbenennen.go,selbstumbenennen_test.go}` und bytegleich `spiele/connector-online/…` (beide Ablagen). Sicherung: `sicherung/2026-12-02-connector-name/`.

---

## 02.12.2026 · Zehntausend: Bot-Zug entblockt und Bot-Namen vereinheitlicht

**Gefundene Namen:** Die 65 vereinbarten Namen aus dem bisherigen Projektbestand (`spiele/connector/bot.go`, `bot_namen_test.go`) stehen wieder vollständig in der lokalen `BOT_NAMEN`-Liste – von **Klappstuhl**, **Denkpause** und **Toastbrot** bis **Sitzpinkler**, **Pantoffelheld**, **Schmuddelkind** und **Lustknabe**. Es wurden keine neuen Namen erfunden.

**Ursache des Hängens:** `botZug()` setzte `botLaeuft = true`; der nach dem ersten Wurf aufgerufene `botPruefen()` verwarf seinen Timer wegen genau dieser Sperre. Zusätzlich verlangten `darfWeiter()` und `darfSichern()` mit `menschDran()` immer einen Menschen, sodass der Bot nach dem Wurf weder weiterwürfeln noch sichern konnte. Der Zug endete daher sichtbar bei „Bot überlegt“.

**Behoben:** Der Bot-Zug ist jetzt eine zusammenhängende asynchrone Schleife mit einer eigenen `vonBot`-Berechtigung für `weiterwuerfeln()`/`sichern()`, sauberem `finally` für `botLaeuft` und `botDenkt` sowie einer Spielgeneration gegen alte Läufe nach Neustart. `naechsterSpieler()` gibt die Sperre frei; der nächste Bot wird erst nach dem Ende des laufenden Zuges eingeplant. Namen werden im Startformular, bei API-Aufrufen unsauberer Altnamen und beim Laden alter Spielstände aus der kanonischen Liste gezogen; „Bot 1“/„Bot 2“ erscheinen nicht mehr als Spielernamen.

**Geprüft (Chromium, statischer Server):** deterministische vollständige Partie mit drei Spielern bis zum Sieg (Mensch 12.000, Bots je 9.600; 0 JS-Fehler, 0 `/api/`-Aufrufe); vollständige Bot-Sieg-Partie (Bot 12.000, Mensch 9.600, Ergebnis „Siegerbot gewinnt“); erzwungener Fehlwurf mit Pech-Anzeige und Übergabe an den Menschen; zufällige Partie mit 12 Spielerwechseln, 19 menschlichen Aktionen, maximal 418 ms „Bot überlegt“, 0 Hängern; Pause/Fortsetzen während laufender Bot-Phase; Startformular mit vier Plätzen und drei eindeutigen kanonischen Bot-Namen. `git diff --check` sauber. **Nicht geprüft:** kompletter natürlicher Zufallsdurchlauf bis 10.000, Touch-Bedienung und visuelle Abnahme aller drei Grafikstile.

**Geändert:** `spiele/brettspiele/zehntausend/zehntausend.html` (aktive Homepage-Fassung und bytegleiche GitHub-Kopie), `ENTWICKLUNGSSTAND.md`. Keine Connector- oder API-Abhängigkeit; die Bot-Logik liegt vollständig im Spiel.

## 02.12.2026 · Alle Spiele: lokale Bots und eigene Bot-Namen

**Umgestellt:** 43 Spiele/Dateien führen die 65 vereinbarten Bot-Namen jetzt als **eigene lokale Liste** (keine gemeinsame JS-Datei, keine Namens-API, kein Connector-Import). Die Namen werden je neuer Partie zufällig und ohne Dopplung gezogen, im Spielstand gehalten und bleiben während der Partie stabil; sichtbare Namen „Bot 1“/„Computer 1“ sind in den lokalen Bot-Spielen entfernt. Betroffen sind 16 Brett-, 12 Karten-, 5 Arcade- und 8 Würfelspiele sowie Kniffel und Shipcrew.

**Neu lokal spielbar:** Kniffel (Gegen Bots, 1–5 Bots, drei Stufen, eigene Bot-Züge), Shipcrew (vollständige lokale 5-Würfel-Mechanik, 1–5 Bots, drei Stufen, 1/3/5/10 Runden) und alle acht Würfelspiele der Sammlung (Gegen Bots/Am Gerät, 1–5 Bots, drei Stufen, eigene `bot(z)`-Entscheidung je Regelmodul). Die lokalen Partien erzeugen **keine `/api/`-Aufrufe**; die Online-Brücken bleiben unverändert.

**Geprüft:** 91 Spielseiten geladen, **0 JS-Fehler, 0 `/api/`-Aufrufe** beim Bot-Start; 44 Bot-Seiten mit sichtbarem kanonischem Namen geprüft; Brett 7/7 + 9/9, Karten 5/5 + 7/7, Arcade 5/5, Würfel 8/8; Kniffel-Botpartie mit drei Spielern, Shipcrew **3 komplette Runden** gegen drei Bots. `node --check` für alle geänderten JS-Dateien grün, `git diff --check` sauber. **Nicht geprüft:** vollständige Partien aller 43 Spiele bis zum Ende, Mobilansichten und eine visuelle Abnahme aller Seiten.

**Connector:** Die Online-Bot-Räume und ihre zentrale Serververwaltung (`bot.go`, `BOTS_SPIELE`) bleiben für den Connector bestehen; die lokalen Spiele hängen nicht davon ab. Keine Go-Datei in diesem Arbeitsschritt geändert.

## 01.12.2026 · Connector-Go-Gesamtaudit

**Ergebnis:** 240 Go-Dateien (128 Produktion, 112 Tests), vollständiger Build, `go vet`, `go test` in beiden Fassungen grün; `go test -race` scheitert an fehlendem `gcc`. Der vollständige Lint-Lauf meldet 63 Befunde (u. a. 29 ungenutzte Funktionen). Der Bericht steht in [`CONNECTOR-GO-GESAMTAUDIT-2026-12-01.md`](CONNECTOR-GO-GESAMTAUDIT-2026-12-01.md).

**Behoben:** `GET /api/rooms` gab private Einladungsräume samt Code aus (jetzt gefiltert); `GET /api/moderation` war ohne Besitzerprüfung lesbar (jetzt 403); der Moderations-POST der Oberfläche sendete kein `id` (jetzt 204/403 wie vorgesehen); die Online-`main.go` ignorierte `PORT`/`ADDR` und startete einen Browser (jetzt Hoster-Port, kein Browser); der Risiko-Spielstand wird atomar geschrieben; ein toter Branch in `risiko_raum.go` ist entfernt; zwei eingecheckte Testdateien ohne ihren Helfer wurden aus Git genommen (lokal erhalten).

**Offen:** fehlende HTTP-Server-Timeouts, nur zwei Zufallsbytes für private Raumcodes, unbegrenzte Mute-Ziele, Server-Spielregeln für über 40 Spiele (Widerspruch zu Interface 2.0), 29 ungenutzte Funktionen und mehrere Lint-Befunde. Keine ganze Go-Datei ist nachweislich unbenutzt; die Kandidatenliste steht im Bericht. Keine Spielregeln wurden geändert.

**Geprüft:** Inventar aller Dateien, Build beider Fassungen (auch Linux/amd64-Crossbuild), 177,8 s / 132,4 s vollständige Tests, `sync.py --pruefen` (240 gemeinsame Dateien), Laufzeit auf Port 18080 (Beitritt, TicTacToe, Verlassen/Rejoin, Fehlercodes), parallele gleiche Züge mit `X-Aktion-Wiederholt`, Moderations-API. **Live nach Push `620ba1d`:** Render meldet `port:"10000"`, `/connector` 200; Pages und Render liefern 459.706 B / SHA-256 `36d5bf34…`; eine echte Einladung erzeugte `TG-864F`, der private Code fehlte in `/api/rooms`. **Nicht geprüft:** echter Browser-Klickweg, Race-Test, Langzeit-/Lasttest.

## 01.12.2026 · Das verrückte Labyrinth auf Schnittstelle 2.0 nachgetestet

**Neu:** `spiele/brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html` bleibt eigenständig: Startbildschirm, 5×5/7×7, drei Aufgaben, Pause/Resume/Stop, Einschub, Drehung, Figurenzug, Schatz und die drei Ansichten `klassisch`/`maedchen`/`buben`. `window.Labyrinth` (**2.0.0**) ist jetzt eingefroren.

**Vier echte 2.0-Fehler behoben:** Das API-Objekt war nicht eingefroren; `start({stil})` startete eine Partie statt nur umzufärben; `normal` fehlte als Alias für `klassisch`; ein Stilwechsel bei laufender Partie zeichnete das Brett nicht neu. Style-only färbt jetzt nur um, startet nicht, ist während einer Partie erlaubt und speichert die externe Wahl nicht lokal; `stil:5` meldet `stil-muss-text-sein`, ein unbekannter Stil `ungueltiger-wert`.

**Connector-Brücke:** `Labyrinth` steht in `SPIEL_API_NAMEN` beider Kopien; `labAufbau`/`labSenden` senden jetzt `version: game.version`. Vorher antwortete der Server auf `stand`/`zug` mit 409 „Die Spielstand-Version fehlt“. Beide Connectoren sind bytegleich **458.067 B**, SHA-256 `79e9e98c…`. `online-sync.js` bleibt unnötig, die eigene Brücke `/api/labyrinth` ist die Online-Anbindung.

**Lokal (Chromium, 0 JS-Ausnahmen):** eingefrorenes API, `whenReady`, Style-only ohne Start, `normal`-Alias, Fehlercodes, voller Start 5×5/3, gültiger Einschub + Figurenzug, Pause/Resume, drei Stilbilder (Canvas-Prüfsummen **67172008 / 100986264 / 595027905**), kontrollierter Sieg mit genau einem `labyrinth:ende` `{grund:"gewonnen"}`, Bot-Leicht/Mittel/Schwer je mit echtem Zug, Direktstart per Klick, 390×844 (Brett 320×320), 1280×800 (Brett 530×530), `file://` ohne `/api/`-Aufruf.

**Connector (echter lokaler Rahmen, 0 Spielausnahmen):** Lobby 1/2, Bereit, + Computer, Lobby 2/2, Start; Serverstand `version 5`, `zuege 0`; echter Einschub + Zug → `version 8`, `zuege 2`; Stil `maedchen`/`buben` ohne Neustart; Reload exakt mit `zuege 2`, `tick 2`, Figuren `[1,38]`, `thema:"buben"`. Ein 409 ist der erwartete erste `rejoin` ohne Partie.

**Sicherung:** `sicherung/2026-12-01-labyrinth-online/` (Spiel und beide Connectoren). Seite **143.213 B / 3.497 Zeilen**, `node --check` grün.

**Live auf Render und GitHub Pages (01.12.2026):** beide **143.213 B**, SHA-256 `27853139…`, bytegleich; Connector **458.067 B**, SHA-256 `79e9e98c…`, bytegleich. **9/9 Live-Prüfungen, 0 JS-Ausnahmen:** API eingefroren, Startbildschirm, Style-only, Start 7×7, Einschub + Zug, Pause/Resume, Canvas, Stop. Im Live-Rahmen keine Partie gestartet, um den gemeinsamen Raum nicht zu belegen; der Connector-Ablauf lief lokal vollständig. Code-Commit `88bed3e`, Push `cc735dd..88bed3e`.

**Grenzen:** kein kompletter natürlicher Durchspiel-Sieg (Sieg kontrolliert über `laden` + `beenden`), keine Touch-Gesten und keine Screenshot-Abnahme; Online zunächst mit einem Menschen + Server-Bot. Der Zwei-Menschen-Test steht im folgenden Nachtrag.

**Nächstes noch offenes Spiel:** keines; mit Labyrinth stehen **86 FERTIG / 0 UNGETESTET / 0 ALT**. Mahjong bleibt unangetastet.

**Nachtrag Zwei-Menschen-Private-Raum (01.12.2026):** Zwei getrennte Chromium-Kontexte mit eigenen CDP-Browserkontexten traten über echte Connector-Einladungen vom gemeinsamen `TG-HALLE` in den privaten Raum **`TG-FA65`**. Lobby **2/2**, beide bereit, Start; Server `version 6`, `zuege 0`; ein gültiger Einschub und Figurenzug von Feld 0 nach 1 ergaben `version 7`, `zuege 1`, `current 1`, beide Clients synchron. Frame-Reloads von B und A erhielten `zuege 1`, `tick 1`, Figuren `[1,48]` und Serverversion 7.

**Echter Fehler behoben:** Ein vollständiges Neuladen des Connectors setzte `activeRoom` auf `TG-HALLE` und verlor den privaten Raum, weil der Code ihn bewusst nie speicherte. `startRaum`/`privaterRaumAusSitzung` holt jetzt über `/api/ich` die aktiven Tische der Sitzung und betritt einen laufenden privaten Tisch erneut; ohne aktiven Tisch bleibt der gemeinsame Raum. `refreshPlayers` zieht außerdem den Partnernamen aus der aktuellen Spielerliste nach. Nach dem Vollreload war `activeRoom`/`privatRaum` wieder **`TG-FA65`**; nach erneutem Öffnen des Labyrinths standen `zuege 1`, `tick 1`, Figuren `[1,48]`, Version 7 und beide Spieler wieder da. Der Rahmen wird nach dem Vollreload nicht automatisch geöffnet (`spiel:null` direkt danach). Einziger Netzwerkfehler war der erwartete **409** auf dem ersten `action=rejoin` vor dem Anlegen der Partie; keine Spielausnahme.

**Stand:** Beide Connectoren bytegleich **459.674 B**, SHA-256 `1a8edece…`; Commits `b126250` und `b4d6045`, Push `212737d..b4d6045`; Render lieferte dieselbe Datei. **Grenzen:** kein echter Netzwerkabbruch, keine Touch-Gesten, keine Screenshot-Abnahme; in der 1-Sekunden-Momentaufnahme nach dem Raumwechsel hatte B nur sich selbst in der Spielerliste, die Lobby zeigte danach beide.

## 01.12.2026 · Voigt Zone auf Schnittstelle 2.0 nachgetestet

**Neu:** `spiele/zone/voigtzone.html` bleibt bei `window.VoigtZone` (**2.0.0**) mit 17 Leveln, drei Leben, Ziel 75–90 %, zwei bis fünf Gegnern, Startbildschirm, Pause/Resume/Neu/Stop und allen drei Stilen.

**API-Fehler behoben:** Das 2.0-Objekt war nicht eingefroren. Es wird jetzt in `markiereBereit()` erst nach dem Setzen von `bereit` eingefroren; ein frühes Einfrieren brach den Bootvorgang mit „Cannot assign to read only property 'bereit'“ ab. `whenReady`, Boot und Direktstart laufen danach.

**Lokal (Chromium, 0 JS-Ausnahmen):** `whenReady`, eingefrorenes API, 17 Level, fünf Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `level-muss-1-bis-17-sein`, `aktion-nicht-erlaubt`, `unbekannte-aktion`), Style-only ohne Start, Start/Pause/Resume/Stop, natürlicher Bereichsschluss (0,3 %), Level 1 → 2 (Ziel 76 %), Level 17 gewonnen (genau ein `voigtzone:ende` `{grund:"gewonnen",level:17}`), Game-over bei `leben 0` (genau ein `:ende` `{grund:"verloren"}`), drei klar verschiedene Stilbilder (Canvas-Prüfsummen 831643262 / 2375333569 / 903404432). **Level/Ende kontrolliert** über den vorhandenen Debug-Helfer `NQ.fillTo` (`?debug=1`), danach kein Testhaken im Spiel.

**Mobil:** 390×844, 360×640 und 1280×800 ohne Quer- oder Innenrollen; Canvas **390×219 / 360×203 / 1280×720**.

**Connector (echter lokaler Rahmen):** `VoigtZone` erkannt, Stil `buben` kommt an, Wechsel auf `maedchen` ohne Neustart, lokale Stilwahl unsichtbar, Start/Pause/Resume/Stop im Rahmen; 0 Spielausnahmen (ein 409 `/api/presence` des Connector-Testfensters).

**Sicherung:** `sicherung/2026-12-01-voigtzone-vor-nachtest/voigtzone.html` (nicht mehr vorhanden). Datei **925.854 B / 2.802 Zeilen**, `node --check` grün.

**Live auf Render und GitHub Pages (01.12.2026):** beide **925.854 B** (LF), SHA-256 `5521dd31…`, bytegleich; **11/11 Live-Prüfungen, 0 JS-Ausnahmen** – API eingefroren, `whenReady`, 17 Level, Startbildschirm, Style-only, Start Level 1, Pause, Resume, Ziel gefüllt → `levelcomplete`, Level 2 mit Ziel 76 %, Stop. Code-Commit `71d088b`, Push `2f3fc15..71d088b`.

**Grenzen:** kein kompletter 17-Level-Durchlauf, keine Touch-Gesten und keine Screenshot-Abnahme.

---

## 01.12.2026 · Super-Pimmelchen-Einzeldatei auf Schnittstelle 2.0 nachgetestet

**Neu:** `spiele/pimmel/Super-Pimmelchen-61-Level-Einzeldatei.html` bleibt eigenständig (eingebettete Schriften, kein CDN) und behält `window.SuperPimmelchen` (**2.0.0**, eingefroren), 61 Level, drei Stufen, drei Stile, Startbildschirm, Pause/Resume/Neu/Stop.

**Zustand ergänzt:** `zustand()` nennt `pillen: pellets.size`; nach Level 61 wird `level` auf `LEVEL_COUNT` geklammert (vorher 62).

**Lokal (Chromium, 0 JS-Ausnahmen):** `whenReady`, eingefrorenes API, 61 Level, fünf Fehlercodes, Style-only, Start Level 1 (99 Pillen), echter Schritt (`tick 1`), Pause/Resume/Stop, drei verschiedene Stilbilder (Canvas-Prüfsummen 681670894 / 791096217 / 4215490606), Level 1 → 2 (105 Pillen), Level 61 gewonnen (genau ein `:ende` `{grund:"gewonnen",level:61}`), Game-over bei `leben 0` (genau ein `:ende` `{grund:"verloren"}`). **Level/Ende kontrolliert** über einen danach entfernten Testhaken.

**Mobil:** 390×844, 360×640 und 1280×800 ohne Quer- oder Innenrollen; Spielfeld **364×200 / 334×183 / 800×440**.

**Connector (echter lokaler Rahmen):** `SuperPimmelchen` erkannt, Stil `buben` kommt an, Wechsel auf `maedchen` ohne Neustart, Stilblock verborgen (`#stil-wahl` ohne Rect), Start/Pause/Resume/Stop im Rahmen; 0 Spielausnahmen (ein 409 `/api/presence` des Connector-Testfensters).

**Sicherung:** `sicherung/2026-12-01-super-pimmelchen-einzeldatei-vor-nachtest/`. Datei **525.774 B / 4.459 Zeilen**, SHA-256 `1dde66ad…`, `node --check` grün.

**Live (01.12.2026):** Render und GitHub Pages liefern die neue Fassung inhaltlich bytegleich; 10/10 Live-Prüfungen (eingefroren, 61 Level, Startbild, Stil `buben`, Start, 99 Pillen, Schritt `tick 1`, Pause, Resume, Stop), 0 JS-Ausnahmen. **Grenzen:** kein natürlicher kompletter 61-Level-Durchlauf, keine Touch-Gesten und keine Screenshot-Abnahme.

---

## 01.12.2026 · Super Pimmelchen auf Schnittstelle 2.0 nachgetestet

**Neu:** `spiele/pimmel/spimmel.html` bleibt bei `window.SuperPimmelchen` (**2.0.0**, eingefroren); `zustand()` nennt zusätzlich `pillen: pellets.size`. Startbildschirm, drei Stufen, 61 Level, drei Stile, Pause/Resume/Neu/Stop und das Touch-Pad bleiben erhalten.

**Zustandsfehler behoben:** Nach dem letzten Level meldete `zustand().level` **62** statt 61; der Wert ist jetzt auf `LEVEL_COUNT` geklammert.

**Lokal (Chromium, 0 JS-Ausnahmen):** API/`whenReady`, fünf Fehlercodes, Style-only ohne Start, Start/Pause/Resume/Stop, ein echter Schritt (`tick 1`, Kopf 9/9 → 10/9), drei klar verschiedene Stilbilder (Canvas-Prüfsummen 415504177 / 3459452894 / 2400796324). **Level/Ende kontrolliert** (Testhaken für Restfeld und Sekunden, danach entfernt): Level 1 mit einem Restpunkt → Level 2 mit 105 Pillen; drei Lebensverluste über die echte Uhr → `leben 0`, genau ein `:ende` `{grund:"verloren",level:2}`; Level 61 mit einem Restpunkt → genau ein `:ende` `{grund:"gewonnen",level:61}`, `pillen` 0.

**Mobil:** 390×844, 360×640 und 1280×800 ohne Querscrollen; Spielfeld **364×200 / 334×183 / 800×440**, Startblatt **364×562 / 334×557 / 934×580**.

**Connector (echter lokaler Rahmen):** `SuperPimmelchen` erkannt, Stil `buben` kommt an, Wechsel auf `maedchen` ohne Neustart, lokale Stilwahl bei Connector-Vorgabe unsichtbar (Elternteil `hidden`), Start/Pause/Resume/Stop im Rahmen; 0 Spielausnahmen (ein 409 `/api/presence` des Connector-Testfensters, kein Spielruf).

**Live auf Render und GitHub Pages (01.12.2026):** beide **157.947 B** (LF), SHA-256 `a8295818…`, bytegleich; **11/11 Live-Prüfungen, 0 JS-Ausnahmen** – API 2.0.0 eingefroren, `whenReady`, Startbildschirm, Style-only mit unsichtbarer lokaler Stilwahl, Start (99 Pillen), Schritt (`tick 1`), Pause, Resume, Stil `buben`, Stop. Code-Commit `509d957`, Push `efc706c..509d957`.

**Sicherung:** `sicherung/2026-12-01-super-pimmelchen-vor-nachtest/spimmel.html` (nicht mehr vorhanden). Datei **157.947 B / 3.962 Zeilen**, `node --check` grün.

**Grenzen:** kein natürlicher kompletter Leveldurchlauf und kein natürlicher Kollisionstod (Restfeld und Uhr wurden für den Test kontrolliert gesetzt), keine Touch-Gesten und keine Screenshot-Abnahme.

---

## 01.12.2026 · Pac-Man auf Schnittstelle 2.0 nachgetestet

**Neu:** `spiele/pacman/pacman.html` bleibt bei `window.PacMan` (**2.0.0**, eingefroren); `zustand()` nennt zusätzlich `pillen: offenePillen`. Die Seite hat Startbildschirm, drei Stile, Pause/Resume/Neu, Touch-Pad und bleibt ohne Online-Zweig und ohne Bots.

**Gefundener Regelblocker:** Die vier Kraftpillen wuchsen alle 8 Sekunden nach. Die vier Ecken liegen weiter auseinander, als Pac-Man in 8 Sekunden abfahren kann – `offenePillen` erreichte dadurch nie 0, **Level 1 war unschaffbar**. Jetzt zählt `normalePillen` die einfachen Punkte; sind alle gefressen, wächst keine Kraftpille mehr nach (`bonusUpdate` steigt vorher aus).

**Lokal (Chromium, 9/9, 0 JS-Ausnahmen):** eingefrorenes API, Startbildschirm und drei Stile, Style-only, Start/Pause/Resume, Stilwechsel im Lauf, echtes Game-over nach drei Leben (120 Punkte, genau ein `pacman:ende`, GAME OVER, `neu` mit drei Leben). Der Levelwechsel wurde kontrolliert mit einem Restpunkt auf dem Startfeld geprüft: `Level 1 geschafft`, Meldung und „Weiter“, Klick → Level 2 mit **169 Pillen und 3 Leben**, 0 Ausnahmen.

**Live auf Render und GitHub Pages (01.12.2026):** beide **88.441 B** (LF), SHA-256 `b599ee22…`, nach CRLF-Normalisierung bytegleich; **5/5 Live-Prüfungen, 0 JS-Ausnahmen** – API 2.0.0 eingefroren, Style-only mit `stilWahl:false`, Start (`tick` 54), Pause, Resume, Stil `buben` ohne Neustart, Stop. Code-Commit `f0d1d85`, Push `7fdfdca..f0d1d85`.

**Sicherung:** `sicherung/2026-12-01-pacman-vor-nachtest/pacman.html` (nicht mehr vorhanden) (vor Nachtest und Fix). Datei **91.012 B / 2.571 Zeilen**, `node --check` grün.

**Grenzen:** Der Auto-Spieler schaffte den natürlichen Leveldurchlauf nicht (starb an den letzten zwei Punkten im Geisterbereich), daher kein vollständiger Level ausgespielt; Connector, Touch-Gesten und Screenshots nicht separat geprüft.

---

## 01.12.2026 · Rotlicht auf Schnittstelle 2.0

**Neu:** `spiele/rotlicht/rotlicht.html` besitzt jetzt `window.Rotlicht` (**2.0.0**, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`; Ereignisse `rotlicht:bereit|pausiert|weiter`. Aktionen: `start`, `pause`, `weiter`/`resume`/`fortsetzen`, `startseite`/`stop`, `neu`, `klick {art}` bzw. `hand`/`extra`, `kondome`, `personal {id,anzahl}`, `upgrade {id}`, `stufe`, `standort` und `stil {stil}`. Neu sind ein eigener Startbildschirm mit Titel, Kurzbeschreibung, Stufe/Geld/Personal, den drei Stilknöpfen und „Spiel starten“/„Neu anfangen“, ein Pause-Knopf im Kopf mit Pausekarte sowie drei vollständige Ansichten (`normal`, `maedchen`, `buben`) über `stil.js`. Die Mechanik blieb vollständig erhalten: zehn Stufen, 14 Personalrollen, Upgrades, Erfolge, Chronik, Kondome, Handarbeit/Zusatzgeschäft, Offline-Bericht und Autosave `tg-rotlicht-1`; `rotlicht-kern.js` wurde nicht verändert. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um, lässt den Startbildschirm stehen und verbirgt die lokale Stilwahl (`stilWahl:false`), `start({stil,online})` startet dagegen für den Connector. `Rotlicht` steht in `SPIEL_API_NAMEN` beider Connector-Kopien (bytegleich, 458.009 B, SHA-256 `f4f40202…`). Sicherung: `sicherung/2026-12-01-rotlicht-vor-2.0/` (Seite, Kern, Oberfläche). Seite **38.487 B / 616 Zeilen**, Oberfläche **36.686 B / 891 Zeilen**, Kern unverändert **30.404 B / 658 Zeilen**; `node --check` für beide JS-Dateien grün, 51 HTML-IDs ohne Doppelung.

**Lokal (Chromium, 14/14 + 4/4, 0 JS-Ausnahmen):** eingefrorenes API, `whenReady`, Startbildschirm mit drei Stilknöpfen, Style-only ohne Start, Start, Handarbeit 30 €, Personalkauf, Stufe 2, Pause mit eingefrorenem Einkommen (1,5 s unverändert), genau je ein `:pausiert`/`:weiter`, Stop, externer Stil ohne Neustart und `normal`-Alias; die drei Stile sind verschieden, der geringste Textkontrast liegt bei 4,5 (Mädchen) bzw. 13,7 (Buben). Startseite und Spiel bei 1280×800, 390×844, 360×640 und 320×568 ohne Querscrollen. `file://` startet, klickt (30 €) und stoppt.

**Connector (echter lokaler Rahmen, 5/5, 0 Ausnahmen):** `SPIEL_API_NAMEN` enthält `Rotlicht`, `apiImRahmen` erkennt das Spiel, der Startbildschirm bleibt stehen, der Connector-Stil `buben` kommt mit `stilWahl:false` an, Start/Pause/Weiter/Stop funktionieren im Rahmen.

**Live auf Render (01.12.2026):** Spielseite HTTP 200, **38.487 B**, SHA-256 `8f4f6505…`, bytegleich zur lokalen Datei; Oberfläche HTTP 200, **36.686 B**, SHA-256 `891adfa4…`, bytegleich; Connector HTTP 200, **458.009 B**, SHA-256 `f4f40202…`, bytegleich. **8/8 Live-Prüfungen, 0 JS-Ausnahmen:** API 2.0.0 eingefroren, Startbildschirm mit drei Stilen, Style-only, Start, Handarbeit 30 €, Pause hielt das Einkommen, Stil `buben`, Stop; der Connector erkennt Rotlicht, Stil `buben` kommt mit `stilWahl:false` an, Start/Pause/Weiter/Stop im Live-Rahmen. GitHub Pages liefert Spiel, Oberfläche und Connector je HTTP 200. Code-Commit `a3a8a9c`, Push `0b1c71c..a3a8a9c`.

**Grenzen:** Das Idle-Spiel hat kein Spielende, daher kein `:ende`; es wurde nicht bis Stufe 10 durchgespielt, es gibt keine Bots und keinen Online-Zweig, Touch-Gesten und eine visuelle Screenshot-Abnahme wurden nicht geprüft.

---

## 01.12.2026 · Durst auf Schnittstelle 2.0

**Neu:** `spiele/durst/durst.html` besitzt jetzt `window.Durst` (**2.0.0**, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`; Ereignisse `durst:bereit|ende|pausiert|weiter`. Aktionen: `start`, `richtung {x,y}` sowie `links`/`rechts`/`hoch`/`runter`, `pause`, `weiter`/`resume`/`fortsetzen`, `neu`, `startseite`/`stop`, `aufgeben`, `naechstes`, `level {level}` und `stil {stil}`. Startbildschirm bleibt die vorhandene Levelauswahl mit „SPIEL STARTEN“; im Spiel bleiben HUD (Level, Zeit, Leben, Bier), Statuszeile, Pause, Aufgeben, Vollbild, Handy-Steuerkreuz und die Dialogkarte. Die Mechanik blieb vollständig erhalten: 25 Level, 20×12 Felder, 2 Minuten je Level, drei Leben, Gegner, Steine, Portale, Bier als Ziel und ein zusätzliches Leben je geschafftem Level. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um, startet nicht und meldet `stilWahl:false`; `start({level})` beginnt im gewählten Level. `:ende` kommt genau einmal, wenn die Leben aufgebraucht sind (`grund: "verloren"`) oder Level 25 geschafft ist (`grund: "gewonnen"`). `Durst` steht in `SPIEL_API_NAMEN` beider Connector-Kopien (bytegleich, 457.998 B, SHA-256 `89a418fe…`). Sicherung: `sicherung/2026-12-01-durst-vor-2.0/durst.html` (nicht mehr vorhanden). Die Datei hat **44.412 B / 1.731 Zeilen**, `node --check` grün, 28 HTML-IDs ohne Doppelung, alle JS-ID-Verweise vorhanden.

**Lokal (Chromium, 15/15, 0 JS-Ausnahmen):** eingefrorenes API, `whenReady`, Startbildschirm Level 1 von 25, elf Fehlerfälle (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `stil-muss-text-sein`, `unbekannter-stil`, `level-muss-1-bis-25-sein` für 0 und 26, `spiel-laeuft-nicht`, `unbekannte-aktion`, `daten-muessen-objekt-sein`, `aktion-nicht-erlaubt`) ohne Zustandsänderung, Style-only ohne Start, Start in Level 5, Start während der Partie abgewiesen, Pause/Resume mit je genau einem Ereignis, Bewegung über alle vier Richtungen, Stilwechsel auf `buben` bei laufender Partie, dreimal Aufgeben bis `leben: 0` mit genau einem `:ende` (`verloren`), Neustart, Stop zurück zur Auswahl; Startseite 390×844 Feld **344×206 px** (Startknopf 368–405), 360×640 **314×188** (396–433), 320×568 **274×164** (Start sichtbar), 1280×800 ohne Querscrollen; `file://` startet.

**Connector (echter lokaler Rahmen, 8/8, 0 Ausnahmen):** `SPIEL_API_NAMEN` enthält `Durst`, `apiImRahmen` erkennt das Spiel, Stil `maedchen` kommt an, `stilWahl:false`, Start in Level 3, Pause/Resume, Wechsel auf `buben` ohne Neustart, Stop zurück zum Startbildschirm.

**Grenzen:** kein vollständig durchgespieltes Level (Sieg über das Bier nicht ausgelöst), keine Touch-Gesten separat geprüft, keine visuelle Screenshot-Abnahme; kein Online-Zweig und keine Bots vorhanden.

---

## 01.12.2026 · Tower Bloxx auf Schnittstelle 2.0

**Neu:** `spiele/towerbloxx/towerbloxx.html` besitzt jetzt `window.TowerBloxx` (**2.0.0**, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`; Ereignisse `towerbloxx:bereit|ende|pausiert|weiter`. Aktionen: `start`, `ablegen`/`fallen`, `pause`, `weiter`/`resume`/`fortsetzen`, `neu`, `startseite`/`stop` und `stil {stil}`. Der vorhandene Startkasten ist der Startbildschirm und hat jetzt die drei Stilknöpfe (Klassisch/Mädchen/Buben); im Spiel bleiben Menüleiste (Neues Spiel, Ablegen, Pause, Ton), Statuszeile, Regeln und die Einsturzkarte. Die Mechanik blieb vollständig erhalten: schwingender Kranblock, Auflage ab 34 %, Perfekt/Sehr gut/Gut/Knapp mit 25/50/75 … Serienbonus, Stabilität und Neigung, Stufe alle fünf Etagen, Einsturz, Rekord `towerbloxx-best`, lokale Töne. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um, lässt den Startbildschirm stehen und verbirgt die lokale Stilwahl (`stilWahl:false`). `TowerBloxx` steht in `SPIEL_API_NAMEN` beider Connector-Kopien (bytegleich, 457.990 B, SHA-256 `084fa133…`). Sicherung: `sicherung/2026-12-01-towerbloxx-vor-2.0/` (Spiel und beide Connectoren). Die Datei hat **36.231 B / 655 Zeilen**, `node --check` des Inline-Skripts ist grün, 19 HTML-IDs ohne Doppelung, alle JS-ID-Verweise vorhanden.

**Lokal (Chromium, 16/16 + 3/3, 0 JS-Ausnahmen):** eingefrorenes API, `whenReady`, Startbildschirm mit Stilwahl, Style-only ohne Start, sieben Fehlerfälle (`konfiguration-muss-objekt-sein`, `unbekanntes-feld` mit `feld`, `stil-muss-text-sein`, `unbekannter-stil`, `spiel-laeuft-nicht`, `unbekannte-aktion`, `daten-muessen-objekt-sein`) ohne Zustandsänderung, Start per API, Start während der Partie abgewiesen (`spiel-laeuft`), Pause/Resume mit genau je einem Ereignis, Ablegen baut eine Etage (Punkte > 0), Stilwechsel bei laufender Partie, `zustand()` als Kopie, echtes Spielende mit genau einem `:ende` (`grund: "eingestuerzt"`), Neustart, Stop zurück zum Startbildschirm; Startseite 390×844 Kasten **219 px** (Stilzeile 30 px), 360×640 **219 px**, 320×568 **219 px**, 1280×800 **219 px**, jeweils ohne Querscrollen und mit sichtbarem Startknopf; drei Stile verschieden (`klassisch` Verlauf `rgb(29,75,62)`, Mädchen `#eb7bc0`, Buben `#04070b`), `theme-color` zieht mit. `file://` startet direkt.

**Connector (echter lokaler Rahmen, 8/8, 0 Ausnahmen):** `SPIEL_API_NAMEN` enthält `TowerBloxx`, `apiImRahmen` erkennt das Spiel, Stil `maedchen` kommt an, `stilWahl:false`, Stilkachel verborgen, Start im Rahmen, Pause/Resume, Wechsel auf `buben` ohne Neustart, Stop zurück zum Startbildschirm.

**Grenzen:** kein Vollbild (unverändert), keine Touch-Gesten separat geprüft, keine visuelle Screenshot-Abnahme, kein Online-Zweig und keine Bots vorhanden.

---

## 01.12.2026 · Projektabgleich Homepage ↔ GitHub ↔ piloarbeit

**Ausgangslage:** 2765 Dateien in `Documents\Homepage` (D), 2650 in `Documents\GitHub\Homepage` (G), 1543 in `Documents\piloarbeit` (P, nur `spiele/`). Verglichen per SHA-256, Text zusätzlich CRLF-normalisiert; Zeitstempel nur als Zusatzsignal. Keine Löschungen.

**Übernommen (60 Dateien, jede Quelle→Ziel hashgeprüft):**

- **G→D: 16 Connector-Testdateien** (`*_test.go`, Stand 01.12. 09:15–09:23) – D hatte die Fassungen vom 22.–29.11. und damit die Tests der 435cada-Korrekturen nicht.
- **D→G: 7 Testdateien**, die nur in D lagen (`dame_kette_test.go`, `doodle_test.go`, `maen_regeln_test.go`, `maen_konfiguration_test.go`) – beide Pakete haben jetzt denselben Testsatz.
- **D→G: `spiele/ARCHITEKTUR-AUDIT-2026-11-28.md`** – G's Arbeitsdatei war der 11,9-KB-Entwurf vom 28.11., D und HEAD haben die 18,2-KB-Fassung vom 29.11. (Nachtrag UNO/Skyjo/Risiko/Mensch).
- **D→P: 20 veraltete Dateien** (17 Go/JS, 2× `connector.html`, `labyrinth.html`) **und 16 Testdateien** – P ist damit auf dem Stand von D, bleibt aber unmaßgeblich.

Sicherung der ersetzten Fassungen: `C:\Users\DarkP\Documents\sicherung\abgleich-2026-12-01`.

**Stand danach:** D und G sind in allen produktiven Dateien inhaltsgleich. Verbleibende Unterschiede:

- Laufzeit-Spielstände `spiele/connector*/risiko-staende/*.json` (je Baum eigene Testläufe, kein Quellcode),
- die beiden Connector-Binaries (D 29.11. 23:26 / G 30.11. 07:36; online D 29.11. 23:44 / G 28.11. 17:16 – **beide älter als die Go-Quellen vom 01.12., Neubau offen**),
- bewusst einseitige Artefakte: D `extra/geckohub/`, `spiele/android/keystore.properties`, `connector-test.exe`, Root-Dubletten `spiele.html`/`spieldaten.js`; G `risiko-staende/TG-*.json`, `connector/log`, `quiz-server.log`, `_shots/`, `start.json`, Smiley `034-…png`, alte `menschaerger`-Connector-Dateien,
- in D gelöschte Bestände (12 `sicherung/2026-11-25-*` (nicht mehr vorhanden), `maexchen`-Backup, ein Smiley) bleiben unangetastet.

**Schnittstelle 2.0** (geprüft am 01.12.2026 über die Marker `2.0.0` bzw. `whenReady` + `startbildschirm`/`aktion` in der Seite oder einem geladenen Skript): **78 Seiten mit 2.0**. Ohne Marker: `mahjong` (bewusst unangetastet), `durst` (+ Leveleditor), `ios`, `maumau`, `poker`, `sechsundsechzig`, `siebzehn`, `towerbloxx`, `wuerfel`; dazu Werkzeuge und Sammlungen (`spiele.html`, `wuerfelspiele/index.html`, `quizshow/fragen.html`, `rechner`, `sanduhr`, `rotlicht`, `zoll`, Leveleditoren).

**Connector:** `spiele/connector/connector.html` = `spiele/connector-online/connector.html` = 457.977 B, SHA-256 `68d3343d…`, in D und G identisch. Go-Quellen unverändert auf Commit `c86f084`.

**Hinweis:** `*_test.go` ist per `spiele/.gitignore` nicht im Repo, gehört aber zum lokalen Prüfstand und wird beim Abgleich mitgeführt.

---

## 01.12.2026 · Bomberman auf Schnittstelle 2.0

**Neu:** `spiele/bomberman/bomberman.html` besitzt jetzt `window.Bomberman` (**2.0.0**, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`; Ereignisse `bomberman:bereit|ende|pausiert|weiter`. Der neue Startbildschirm enthält Titel, gezeichnete Feldvorschau, Spielerwahl 2–4, die drei Stile, „SPIEL STARTEN“ und die lokale Stilwahl. Im Spiel bleiben Menüleiste, Pause als Karte, Startseite, Neustart, Rundenstand und die bisherige Meldungs-/Endkarte. Die Mechanik blieb erhalten: Feld 15×13, Bombe nach 2,4 s, Flamme 0,62 s, Ziel 3 Rundensiege, lokale Spieler 2–4, Power-ups und die alte Online-Brücke `/api/bomberman` samt Server-Bot. Aktionen: `start`, `pause`, `weiter`/`resume`, `naechste`/`naechste-runde`, `neu`, `startseite`, `stil`, `spielerzahl`, `richtung {x,y,spieler?}`, `bombe {spieler?}`; `richtung {0,0}` stoppt. `start({stil})` allein stellt nur die Ansicht um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat; `buben` wird intern als `jungs` dargestellt, nach außen aber als `buben` gemeldet. `Bomberman` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-bomberman-vor-2.0/` (nicht mehr vorhanden) (Spiel und beide Connectoren).

**Lokal gemessen (Chromium, 21/21 Prüfungen, 0 Fehler, 0 JS-Ausnahmen):** Inline-Skript `node --check` grün, 28 HTML-IDs ohne Doppelung, 24/24 JS-ID-Verweise, 75.866 B / 1.992 Zeilen. Geprüft: eingefrorenes API, `bereit`-Ereignis genau einmal, `whenReady`, sieben Fehlerfälle ohne Zustandsänderung, Style-only `maedchen` ohne Start, Start mit 3 und 4 Spielern, Pause mit stehendem Tick 40, Resume, Stilwechsel auf `buben` bei laufender Partie, Stop zurück zur Auswahl, Bewegung über `richtung`, echte Bombe mit Flamme, echtes Match bis 3 Rundensiegen (`tick: 860`, genau ein `bomberman:ende`), Neustart, unabhängige Zustandskopien und `file://`-Direktstart. Startseite: 390×844 **346,5 px** (STARTEN 287,5–323,5), 360×640 **326,0 px** (266,9–302,9), 844×390 **233,6 px** (200,6–230,6), 1280×800 **456,1 px** (324,5–365,5), jeweils ohne Querscrollen; Spiel 1280×800 Canvas **600×520 px**, kein Querscrollen.

**Connector (echter lokaler Rahmen, 8/8, 0 Ausnahmen):** `apiImRahmen` erkennt `Bomberman`; Connector-Stil `maedchen` kommt an, `stilWahl` ist `false`, Start/Pause/Stop im lokalen Rahmen, Wechsel auf `buben` ohne Neustart. **Online im Connector-Rahmen (5/5, 0 Ausnahmen):** derselbe Connector tritt mit der Sitzungskennung dem Raum `TG-HALLE` bei, öffnet Bomberman mit `modus=online` im Rahmen, zeigt zwei Server-Spieler und `online:true`; Stil `buben` kommt ohne Neustart an, Online-Pause wird abgelehnt. **Online mit Bot (6/6, 0 Ausnahmen):** Raum `TG-HALLE`, Serverstand geladen, Startseite ausgeblendet, `online: true`, Stil `maedchen` ohne Neustart, Online-Pause mit `aktion-nicht-erlaubt` abgelehnt, Richtung und Bombe über die 2.0-API an den Server-Bot gesendet; keine JS-Ausnahmen. **Go:** `go test -run 'TestBotBomberman(UeberDieRoute|Regeln)' ./...` in `spiele/connector` **2,220 s** und `spiele/connector-online` **2,181 s**, beide exit 0. **Grenzen:** keine zwei echten Browser-Clients in einer Partie, keine volle Online-Partie bis zum Match-Ende, kein Netzwerkabbruch/Reconnect, keine Touch-Gesten und keine visuelle Screenshot-Abnahme.

**Live auf Render (01.12.2026):** Spielseite HTTP 200, **75.866 B** (LF), SHA-256 `7056e889…`, exakt bytegleich zur lokalen Datei; Connector HTTP 200, **457.951 B**, SHA-256 `55472e8e…`, exakt bytegleich. **10/10 Live-Prüfungen, 0 JS-Ausnahmen:** API 2.0.0 eingefroren, Startbildschirm mit drei Stilen, Style-only `maedchen`, Start mit drei Spielern und `buben`, Pause/Resume, Stop, Connector erkennt `Bomberman`, Live-Rahmen mit Stil `maedchen` und Start im Rahmen. Code-Commit: `f727980`. Push: `d8fe97d..f727980`.

## 01.12.2026 · Tron auf Schnittstelle 2.0

**Nachtrag Tron (01.12.2026):** `spiele/tron/tron.html` ist auf **2.0 FERTIG** umgestellt. Die Seite besitzt `window.Tron` (`version: "2.0.0"`, `name: "Tron"`, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`; Aktionen: `start`, `pause`, `weiter`/`resume`, `neu`, `startseite`, `naechste`, `stil {stil}` sowie `richtung {x,y}` bzw. `links|rechts|hoch|runter`; Ereignisse: `tron:bereit|ende|pausiert|weiter`. Der Startbildschirm enthält Titel, Canvas-Vorschau, Steuerung, die drei Stile (`normal`, `maedchen`, `buben`) und „SPIEL STARTEN“; im Spiel bleiben Menüleiste, Pause, Startseite und die bisherige Meldungs-/Rundenkarte. Die Mechanik blieb erhalten: Feld 32×44, Takt 120 ms, Startplätze links/rechts, Umdrehen verboten, drei Rundensiege, Kopf-an-Kopf wiederholt die Runde; der Server-Bot und die Schwierigkeitsgrade bleiben in der alten Online-Brücke `/api/tron`. Direkt startet die Seite lokal über den Startbildschirm; `?room&id` nutzt weiter die alte Brücke samt Bot. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein stellt nur die Ansicht um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. `Tron` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-tron-vor-2.0/` (nicht mehr vorhanden) (Spiel und beide Connectoren). Die Datei hat 24 HTML-IDs ohne Doppelung, 22/22 vorhandene JS-ID-Verweise und **43.670 B / 1.133 Zeilen**; das Inline-Skript besteht `node --check`. Code-Commit: `9912df3`. Push: `5d1ce8a..9912df3`. Render live (01.12.2026): Spiel HTTP 200, **43.670 B** (LF), SHA-256 `7371d965…`, exakt bytegleich zur lokalen Datei; Connector HTTP 200, **457.939 B**, SHA-256 `72373ba5…`, exakt bytegleich; **9/9 Live-Prüfungen, 0 JS-Ausnahmen** – API 2.0.0, Start/Pause/Resume, Stil `maedchen`, Connector erkennt `Tron`, Live-Rahmen mit Stil `buben`, Start im Rahmen.

**Lokal gemessen (Chromium, 13/13 Prüfungen, 0 JS-Ausnahmen):** eingefrorenes API, `whenReady`, sechs Fehlerfälle (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `stil-muss-text-sein`, `unbekannter-stil`) ohne Zustandsänderung; Style-only `maedchen` startet nicht und verbirgt die Stilwahl; Start per echtem Klick auf `#startLos`; Pause hielt `tick` 5→5, Resume setzte auf 8; Richtung `{0,-1}`; Stilwechsel bei laufender Partie; Stop zurück zur Auswahl; echtes Match bis **0:3** bei `tick: 58` mit genau einem `tron:ende` (`grund: "verloren"`); Start-Layouts 390×844 **343,7 px** (Knopf 271,2–312,2), 360×640 **317,8 px** (246,5–287,5), 844×390 **181,1 px** (146,1–180,1), 1280×800 **569,5 px** (356,7–397,7) – jeweils ohne Querscrollen; Spiel 390×844 Leinwand **384×528** (Client 358×493), Seite genau 844 px; `file://` startet direkt. **Stile (5/5):** drei Knöpfe, `normal` → `rgb(29,75,62)`/`rgb(10,33,27)`, `maedchen` → `rgb(255,224,239)`/`rgb(235,123,192)`, `buben` → `rgb(28,42,61)`/`rgb(4,7,11)`; alle drei verschieden, Auswahl bleibt gespeichert.

**Connector (echter lokaler Rahmen, 7/7, 0 Ausnahmen):** `apiImRahmen` erkennt `Tron`; Connector-Stil `maedchen` kommt an, `stilWahl` ist `false`, Start/Pause im lokalen Rahmen, Wechsel auf `buben` ohne Neustart. **Online mit Bot (5/5, 0 Ausnahmen):** Serverstand im Raum `TG-HALLE`, Startseite ausgeblendet, drei Runden 0:1/0:2/0:3, danach genau ein `tron:ende` (`verloren`); Online-Pause wird mit `aktion-nicht-erlaubt` abgelehnt. **Online im Connector-Rahmen (3/3):** `online: true`, Spielbereich sichtbar, Connector-Stil `buben`. **Zwei echte Browser-Clients (4/4, 0 Ausnahmen):** Raum `TG-HALLE`, Partie `TG-E01D`, beide sahen 0:1 und Runde 2, Namen `TronA`/`TronB`, Stile `buben`/`maedchen` getrennt. **Go:** `go test -run 'Tron' ./...` in `spiele/connector` **3,829 s** und `spiele/connector-online` **3,861 s**, beide exit 0. **Grenzen:** kein Netzwerkabbruch/Reconnect, keine volle Zwei-Client-Partie bis zum Match-Ende, keine Touch-Gesten und keine visuelle Screenshot-Abnahme.

## 01.12.2026 · Tetris auf Schnittstelle 2.0

**Neu:** `spiele/tetris/tetris.html` hat jetzt `window.Tetris` (`version: "2.0.0"`, `name: "Tetris"`, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `start`, `pause`, `weiter`, `neu`, `startseite`, `stil {stil}`, `links`, `rechts`, `linksdrehen`, `rechtsdrehen`, `runter`, `fallen`; Ereignisse: `tetris:bereit|ende|pausiert|weiter`. Der Startbildschirm enthält Titel, Feldvorschau, Steuerung, drei Stile und „SPIEL STARTEN“; im Spiel stehen Menüleiste mit Vollbild, Pause als Karte, Startseite und die bestehende Ende-Karte. Die Mechanik blieb erhalten: 10×20, sieben Steine mit 7er-Tüte, Punkte 100/300/500/800 mal Level, Müll 2→1, 3→2, 4→4, Level aus Linien (`1+floor(linien/10)`), Takt bis minimal 90 ms. Direkt startet die Seite lokal über den Startbildschirm; online nutzt sie weiter die alte Brücke `/api/tetris` samt Server-Bot und startet bei `?room&id` automatisch. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein stellt nur die Ansicht um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. `Tetris` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-tetris-vor-2.0/` (nicht mehr vorhanden) (Spiel und beide Connectoren).

**Lokal gemessen (Chromium, 20/20 Prüfungen, 0 Fehler, 0 JS-Ausnahmen):** `node --check` des Inline-Skripts grün, 26 HTML-IDs ohne Doppelung, 22/22 JS-ID-Verweise, 51.906 B / 1.451 Zeilen. Geprüft: eingefrorenes API, `bereit`-Ereignis, `whenReady`, unabhängige Kopien, sechs Fehlerfälle, Style-only ohne Start, Start per API und echtem Mausklick, Pause/Resume mit stehendem Tick, alle sechs Aktionen (`tick` 2 → 8), doppelte Pause/Resume, Stop; echtes Spielende mit 198 Punkten, `tick: 11`, genau einem `tetris:ende` (`grund:"verloren"`), sichtbarem „GAME OVER“ und Neustart; `file://` startet und setzt einen Stein. Startbildschirm 390×844 **407,6 px**, 360×640 **288,5 px**, 844×390 **209,0 px**, 1280×800 **718,1 px**, STARTEN jeweils sichtbar und ohne Querscrollen. Spiel: 390×844 Canvas **325×649 px**, 360×640 **223×445 px**, 844×390 **128×255 px** (Bereich 388 px, Seite 390 px), 1280×800 **303×605 px** (Bereich 779 px); nie Querscrollen.

**Connector (echter lokaler Rahmen, 8/8, 0 Ausnahmen):** `apiImRahmen` erkennt `Tetris`; Stil `maedchen` kommt an, `stilWahl` ist `false`, Start/Pause/Resume/Stop im lokalen Rahmen, Wechsel auf `buben` ohne Neustart. **Online mit Bot (10/10, 0 Ausnahmen):** Bot-Partie im Raum `TG-HALLE`, automatischer Start, Gegneranzeige, echte Tastatur, Pause/Resume, Stil und Server-Sync. **Online mit zwei echten Browser-Clients (9/9, 0 Ausnahmen):** Einladung/Annahme, beide automatisch gestartet (Server-`seed: 932638802`), ein Client sendet 7 Linien, der andere zeigt „7 LINIEN“, beide bleiben `alive`; Stile `buben`/`maedchen` getrennt, Pause nur beim eigenen Client.

**Grenzen/offener Befund:** keine erzwungene echte Linienräumung mit Mülltransfer, keine volle Bot-Partie bis zum Ergebnis, kein Netzwerkabbruch/Reconnect, keine Touch-Gesten und keine visuelle Screenshot-Abnahme. `go test -run 'TestBotTetris' ./...` ist in beiden Connector-Ordnern grün; `connector-online` besteht vollständig, `spiele/connector` scheitert im vollständigen Lauf nur am vorhandenen, nicht zu Tetris gehörenden `TestBotBombermanPlanHundertPartien` (96/100 bzw. 17/100 Eigen-Tode). Nächstes ALT-Spiel war **Bomberman** (erledigt); danach **Flipper**.

Code-Commit: `6bec8fa`. Push: `01bffcc..6bec8fa`. Render live (01.12.2026): Spiel HTTP 200, **50.455 B** (LF), SHA-256 `f7178bbe…` (nach CRLF-Normalisierung bytegleich zur lokalen 51.906-B-Datei); Connector HTTP 200, **457.932 B**, SHA-256 `96335b77…`, exakt bytegleich; **8/8 Live-Prüfungen, 0 JS-Ausnahmen** – API 2.0.0, Start/Pause/Resume, Stil `maedchen`, Connector erkennt `Tetris`, Live-Rahmen mit Stil `buben`, Start und Pause/Resume.

## 01.12.2026 · Space Invaders auf Schnittstelle 2.0

**Neu:** `spiele/invaders/invaders.html` hat jetzt `window.SpaceInvaders` (**2.0.0**, eingefroren) mit `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `start`, `richtung {x,y}`, `feuer`, `nova`, `pause`, `weiter`, `neu`, `startseite`, `stil {stil}`; Ereignisse: `spaceinvaders:bereit|ende|pausiert|weiter`. Neu ist ein Startbildschirm mit Titel, gezeichneter Feldvorschau, Steuerung, Level/Rekord, drei Ansichten und „SPIEL STARTEN“; im Spiel stehen Titelzeile mit Vollbild, Menü, Pause als Karte, Neustart, Startseite und Regeln. Die Mechanik blieb erhalten: 440×520, 20 Level, 27 Gegner in Level 1, alle fünf Level ein Boss (`waechter`, `zerstoerer`, `koloss`, `herzogin`), drei Leben, Waffen `blaster/doppel/streu/laser/schnell`, Kapseln, Rekord `invaders-rekord` und Lautstärke `invaders-laut`. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. Die Seite hat keinen Online-Zweig und keinen Bot; der Connector öffnet sie solo. `SpaceInvaders` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-space-invaders-vor-2.0/` (nicht mehr vorhanden) (Spiel und beide Connectoren).

**Lokal gemessen (Chromium, 63/63 Prüfungen, 0 Fehler, 0 JS-Ausnahmen):** `node --check` des Inline-Skripts grün, 29 HTML-IDs ohne Doppelung, 24/24 JS-ID-Verweise. Geprüft: eingefrorenes API, `whenReady`, 11 Fehlerfälle ohne Zustandsänderung, Style-only ohne Start, Start Level 1/2, Richtung/Schuss/Nova über API, echte Maus und Tastatur (Startknopf, Pfeiltaste, Leertaste, X, P), Pause mit stehendem Tick, drei Stile, Startvorschau, `file://` und Rückwegknopf. Drei Schüsse töteten zwei Gegner (45 Punkte, 27 → 25), Game over nach `tick: 1377` mit genau einem `spaceinvaders:ende` (`grund:"verloren"`), sichtbarer Endkarte und Neustart; Level 5/10/15/20 starten mit Boss. Startbildschirm 390×844 **645 px**, 360×640 **528 px**, 844×390 **264 px**, 1280×800 **503 px**, STARTEN jeweils sichtbar und ohne Querscrollen; Spiel 390×844 Feld **340×402 px**, Seite 844 px hoch.

**Connector (echter lokaler Rahmen, 8/8, 0 Ausnahmen):** `apiImRahmen` erkennt `SpaceInvaders`; die drei Stile `klassisch`/`maedchen`/`buben` kommen als `normal`/`maedchen`/`buben` an; Start/Pause/Resume im Rahmen; der Rückwegknopf sitzt im `.titelleiste`-Ziel.

**Grenzen:** Kein Online-Zweig/Bot vorhanden; nicht durchgespielt wurden alle 20 Level bis zum Sieg, Kapseln/Waffenwechsel im freien Spiel, Touch-Gesten und eine visuelle Screenshot-Abnahme.

Code-Commit: `0b436df`. Push: `5b2d432..4c6df9b`. Render live (01.12.2026): Spiel HTTP 200, **93.595 B**, SHA-256 `28701f59…` (nach CRLF-Normalisierung bytegleich zur lokalen Datei); Connector HTTP 200, **457.923 B**, SHA-256 `31003bf0…`, exakt bytegleich; **10/10 Live-Prüfungen, 0 JS-Ausnahmen** – API 2.0.0, Start/Pause/Resume, drei Connector-Stile, Start im Live-Rahmen.

---

## 01.12.2026 · Snake auf Schnittstelle 2.0

**Neu:** `spiele/snake/snake.html` hat jetzt `window.Snake` (**2.0.0**) mit `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `start`, `richtung {x,y}`, `pause`, `weiter`, `neu`, `startseite`, `stil {stil}` und `modus {modus}`; Ereignisse: `snake:bereit|ende|pausiert|weiter`. Neu ist ein Startbildschirm mit Titel, Feldvorschau, Rekord, drei Stilen und „SPIEL STARTEN“; im Spiel stehen Menü, Pause als Karte, Neustart, Startseite und Vollbild. Die Mechanik (21×23, 240 ms Starttakt, maximal 100 ms, +10 Punkte je Apfel, Rekord `snake-rekord`), Tastatur/Wischen und die bestehende Online-Brücke `/api/snake` mit Tisch eröffnen/beitreten/Bereit/Start, Server-Bot, Runden und Endstand blieben erhalten. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. `Snake` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-snake-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** Inline-Skript `node --check` grün; 30 HTML-IDs ohne Doppelung, 26/26 JS-ID-Verweise; **36/36 CDP-Prüfungen, 0 Fehler, 0 JS-Ausnahmen**. Geprüft: eingefrorenes API, `whenReady`, unabhängige Kopien, Startseite mit Feldvorschau und drei Stilen, Style-only ohne Start, 10 Fehlerfälle mit 7 Codes, Start/Pause/Resume mit stehendem Tick, alle Aktionen, echter Game over (`tick:11`, genau ein `ende` `grund:"verloren"`), ein echter Apfel über einen BFS-Autopiloten (`tick:15`, 10 Punkte, Länge 4, Rekord 10) und sauberer Stop. Startseite 390×844 **301 px**, 360×640 **301 px**, 844×390 **233 px**, 1280×800 **457 px**, jeweils STARTEN sichtbar und ohne Querscrollen; Spiel 390×844 Canvas **360×394 px**, 1280×800 **548×600 px**, ohne Querscrollen. `file://` startet und lenkt.

**Connector (lokale Seite, echter iframe, 18/18, 0 Fehler):** `apiImRahmen` erkennt `Snake`, Stil `maedchen` kommt an und `stilWahl` ist `false`, Start/Pause/Resume/Stop im lokalen Rahmen, Stilwechsel auf `buben` während der Partie. Online mit zwei echten Clients im Raum `TG-HALLE`: Tisch, Beitritt, beide Bereit, Start, Richtung über die 2.0-API, Runde 1 endet mit Rundensieg des Gasts, „Nächste Runde“ startet Runde 2; 0 JS-Ausnahmen. **Grenzen:** keine vollständige Online-Partie bis drei Rundensiege, der Server-Bot wurde nicht separat durchgespielt, Touch-Gesten und eine visuelle Screenshot-Abnahme wurden nicht geprüft.

**Live auf Render (01.12.2026):** Spielseite HTTP 200, **52.238 B**, SHA-256 `66a7a011…`, bytegleich; Connector HTTP 200, **457.907 B**, SHA-256 `ffb48761…`, bytegleich. Der vollständige Connector-Test lief live **18/18** mit 0 JS-Ausnahmen, inklusive lokalem Rahmen, Stil `maedchen`, Start/Pause/Resume/Stop, zwei echten Online-Clients, Rundensieg des Gasts und Runde 2. Code-Commit `07045c2`, Push `9a89eaf..07045c2`.

---

## 01.12.2026 · Flappy Bird auf Schnittstelle 2.0

**Neu:** `spiele/flappybird/flappybird.html` hat jetzt `window.FlappyBird` (**2.0.0**) mit `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `start`, `fliegen`, `pause`, `weiter`, `neu`, `startseite`, `level {level}` und `stil {stil}`; Ereignisse `flappybird:bereit|ende|pausiert|weiter`. Neu ist ein Startbildschirm mit Titel, Feldvorschau, Levelauswahl 1–30, Fortschritt, Rekord, drei Stilen und „SPIEL STARTEN“; im Spiel stehen Menü, Pause, Neustart und Startseite. Die 30 Level aus `levelDaten`, Fortschritt `flappy-level-v1`, Rekord `flappy-rekord`, Canvas 400×600, Tastatur/Pointer, Meldungen, Wetter- und Partikeleffekte blieben erhalten. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein färbt nur um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. `FlappyBird` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Die Seite hat keinen Online-Zweig und keinen Bot; der Connector öffnet sie solo. Sicherung: `sicherung/2026-12-01-flappy-bird-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** Alle Inline-Skripte `node --check` grün; 37 IDs ohne Doppelung, 0 fehlende JS-ID-Verweise; **34/34 CDP-Prüfungen, 0 Fehler, 0 JS-Ausnahmen**. Geprüft: eingefrorenes API, `whenReady`, unabhängige Kopien, Startseite mit 30 Leveln, Style-only ohne Start, 13 Fehlercodes, Start/Pause/Resume mit stehendem Tick, alle Aktionen, Game over (`tick:63`, genau ein `ende` `grund:verloren`) und **Level 1 im echten Browser mit einem API-Autopiloten vollständig gewonnen** (43 Flüge, `tick:1310`, 5 Punkte, 22,1 s, genau ein `ende` `grund:gewonnen`, Level 2 freigeschaltet). Drei Stilflächen gemessen: `#0a211b` / `#eb7bc0` / `#04070b`, Knöpfe `rgb(232,205,142)` / `rgb(143,36,80)` / `rgb(200,255,61)`. `file://` startet und fliegt. Startseite 390×844 **376×382 px** (Knopf unten 395), 360×640 **346×401 px** (414), 844×390 **758×355 px** (382, Seite 476 px), 1280×800 **758×426 px** (435); Spiel 390×844 **360×540 px**, 1280×800 **400×600 px**, nie Querscrollen. **Connector (lokale Seite, echter iframe, 7/7, 0 Fehler):** `apiImRahmen` erkennt `FlappyBird`, Stil `maedchen` kommt an und `stilWahl` ist `false`, Start/Pause/Resume/Stop funktionieren, Stilwechsel auf `buben` läuft ohne Neustart weiter; 0 Ausnahmen.

**Live auf Render (01.12.2026):** Spielseite HTTP 200, **89.930 B**, SHA-256 `8286ea17…`, bytegleich zur lokalen Datei. Live im echten Chromium: **6/6 Prüfungen, 0 Ausnahmen** – API 2.0.0 eingefroren, Startseite mit 30 Leveln, Start Level 1 (`tick:25`), Pause hielt den Tick (19 → 19), Resume, Stile `maedchen`/`buben`, Stop. Live-Connector HTTP 200 (457.899 B) enthält `FlappyBird`; `apiImRahmen` erkennt es, Stil `maedchen` kommt an, Start/Pause/Resume/Stop und Stilwechsel auf `buben` funktionieren ohne Neustart. Commit `97f4b1c`, Push `9c43b7e..97f4b1c`.

**Prüfungen/Grenzen:** Kein Online-Zweig und kein Bot vorhanden; getestet wurde der Solo-Rahmen. Nur Level 1 wurde vollständig ausgespielt, die Level 2–30 nicht. Touch-Gesten, echtes Vollbild und eine visuelle Screenshot-Abnahme wurden nicht geprüft.

## 01.12.2026 · Bubble Shooter auf Schnittstelle 2.0

**Neu:** `spiele/bubbleshooter/bubbleshooter.html` hat jetzt `window.BubbleShooter` (`version: "2.0.0"`, `name: "Bubble Shooter"`) mit `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `start`, `pause`, `weiter`, `neu`, `startseite`, `zielen {x,y}`, `schiessen`, `modus {modus}`, `stil {stil}`; Ereignisse: `bubbleshooter:bereit|ende|pausiert|weiter`. Neu ist ein Startbildschirm mit Titel, Feldvorschau, 1/2 Spielern, drei Ansichten und „SPIEL STARTEN“; im Spiel stehen Menü/Pause/Neustart/Startseite. Solo (400×600), Duell (zwei 196×560-Felder), Rekord, die alte Online-Brücke `/api/bubble` mit Tisch eröffnen/beitreten/Bereit/Start, Server-Bot und Endstand blieben erhalten. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein stellt nur die Ansicht um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. Der Connector übergibt `modus=online` für „Online spielen“ und die Bot-Partie; „Spielen“ bleibt lokal, die alten `/api/bubble`-Rufe laufen nur im Online-Modus. `BubbleShooter` steht in `SPIEL_API_NAMEN` beider Connector-Kopien. Sicherung: `sicherung/2026-12-01-bubble-shooter-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** Inline-Skript `node --check` grün (51.823 Zeichen), **26/26 Direktprüfungen und 0 JS-Ausnahmen**. Geprüft: eingefrorenes API, `whenReady → {ok:true,version:"2.0.0"}`, Startseite mit 2 Modi/3 Stilen, Startlayout 390×844 (Start 401 px, Knopf unten 396), 360×640 (318/329), 844×390 (289/304), 1280×800 (680/414), kein Querscrollen; alle drei Stile; Style-only ohne Start; API-Fehler; Duellstart; Zielen; echter Schuss (42→43 Kugeln); Stilwechsel während der Partie; Start während der Partie abgewiesen; Pause/Resume mit eingefrorenem Tick; Ereignisse; Kopien; Stop. **Endpartie:** 15 Schüsse, 18 Reihen/81 Kugeln, genau ein `bubbleshooter:ende`, Titel „Vorbei“, danach Neustart mit `laeuft:true`. **`file://`:** Start und Schuss, 0 Ausnahmen. **Connector (echter Rahmen, 14/14):** lokale Karte „Spielen“, Stil `maedchen`/`buben` ohne Neustart, Start/Pause/Resume/Stop im Rahmen; Online `Tisch eröffnen`, zweiter echter Client, Beitritt, beide Bereit, Duellstart, Schuss über den Server (`schuesse:1`); Bot-Karte „Gegen Computer“ mit Start und Schuss (4/4). 0 Ausnahmen. **Grenzen:** keine volle Online-Partie bis Ende/Reset, keine Touch-Gesten, keine visuelle Abnahme per Screenshot.

**Live auf Render (01.12.2026):** `spiele/bubbleshooter/bubbleshooter.html` HTTP 200, **72.365 B**; nach Zeilenende-Normalisierung bytegleich (SHA-256 `f23611d…`). Live im echten Chromium: `BubbleShooter` 2.0.0, Startbildschirm, lokale Partie mit Schuss (`schuesse:1`), Pause/Resume. Live-Connector HTTP 200 (457.886 B), Bubble-Karte mit „Spielen“ und „Online spielen“, Stil `maedchen` kam im Rahmen an, Start und Schuss im Rahmen; **0 Ausnahmen**. Commit `229f3f3` auf `main`, Push `5d40a60..229f3f3`.

## 30.11.2026 · Acia auf Schnittstelle 2.0

**Neu:** `spiele/acia/acia.html` hat jetzt `window.Acia` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Feldvorschau, zehn Felder, 1/2 Spieler am Gerät, Stilwahl, „SPIEL STARTEN“), `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`. Aktionen: `richtung {x,y}` (genau eine Achse ±1, Spieler 1/2), `start`, `pause`, `weiter`, `neu`, `level`, `modus`, `ton`; Ereignisse `acia:bereit|ende|pausiert|weiter`. Die bestehende Acia-Mechanik (dauerhaft fahrendes Schiff, Blöcke in eigener Farbe, Farbwechsler, Schild, Leben, Zeit, Portale, Gegner, zehn Level, Editor, zwei Spieler am Gerät) und `window.__acia` blieben erhalten. `normal` ist der API-Name, `klassisch` bleibt Alias; `start({stil})` allein stellt nur die Ansicht um und verbirgt die lokale Stilwahl, damit die Connector-Vorgabe Vorrang hat. Die Seite hat keinen Online-Zweig und keinen Bot; der Connector öffnet sie solo, beide Kopien erkennen `Acia` in `SPIEL_API_NAMEN`. Sicherung: `sicherung/2026-11-30-acia-vor-2.0/` (nicht mehr vorhanden) (alte Seite, Quelle, gebaute Fassung, beide Connectoren).

**Lokal gemessen (Chromium):** `node --check` des gebauten Skripts grün; `fahrten_pruefen.js` **6/6 Läufe regelgleich** sowie **2/2 Regelfälle** (Kachelfolge, Farbe, Punkte). **20 CDP-Prüfungen, 0 Fehler:** API-Version und eingefrorenes Objekt, zehn Startfelder, Startbildschirm sichtbar, echte Klicks auf `normal`/`maedchen`/`buben` (Speicherung, Flächen, `theme-color`), Feld 3 mit zwei Spielern, Startknopf, rAF-Takte, echte Pfeiltaste, Pause mit eingefrorenem Tick (81 → 81), Resume, `acia:pausiert`/`acia:weiter`, Kollisionsende mit genau einem `acia:ende`, Ergebniskarte „VORBEI“, Neustart auf Feld 1, Stilstart während der Partie ohne Neustart, API-Fehlerfälle, `file://`. Startbildschirm: 390×844 **364×755 px**, 360×640 **334×327 px**, 844×390 **818×371 px**, 1280×800 **828×475 px**; STARTEN überall sichtbar, bei 360×640 ohne Scrollen, kein Querscrollen. **Connector (echter lokaler Rahmen, 8/8, 0 Fehler):** Acia-Karte „Spielen“, Solo-Start im Rahmen, Stil `maedchen` kommt an und `stilWahl` ist `false`, Start im Rahmen, Stilwechsel auf `buben` bei laufender Partie ohne Neustart. **Editor/Umgebung:** Editor öffnet mit 64 Kacheln und 480×384-Leinwand, schließt wieder, Menü führt zum Startbildschirm, zwei Spieler zeigen das zweite Pad, `zurueck.js` ist eingebunden. **Grenzen:** kein Online-Zweig/Bot; keine vollständige Level- oder Siegpartie, kein Screenshot, keine Touch-Gesten.

**Live auf Render (30.11.2026):** `spiele/acia/acia.html` HTTP 200, 103.457 B; Inhalt nach Zeilenende-Normalisierung gleich (live SHA-256 `4c94d987…`, lokal CRLF-bedingt `c9ea99fd…`). Im echten Chromium: `Acia` 2.0.0, zehn Felder, Startknopf, laufende Partie (`tick: 31`) und Pause (`tick: 31`, Karte „PAUSE“). Connector HTTP 200, `Acia` steht in `SPIEL_API_NAMEN`. Commit `4dce061` auf `main`, Push `9e36a16..4dce061`.

## 30.11.2026 · Sudoku auf Schnittstelle 2.0

**Neu:** `spiele/sudoku/sudoku.html` hat jetzt `window.Sudoku` (`version: "2.0.0"`) mit Startbildschirm (Titel, 9×9-Grafik, Kurzbeschreibung, Bestzeit, Stufen Leicht/Mittel/Schwer mit 44/36/29 Vorgaben, „SPIEL STARTEN“), Kopfleiste mit Menü/Pause/Neues Spiel/Stufenwahl/Notizen/Hinweis, Pause- und Ergebniskarte sowie `stop()`/`startbildschirm()`. Aktionen: `waehlen`, `zahl`, `setzen`, `loeschen`, `notizen`, `notiz`, `hinweis`, `neu`; Ereignisse `sudoku:bereit|ende|pausiert|weiter`. Die bestehende Sudoku-Mechanik (eindeutige Gitter, 1–9, 3×3-Blöcke, Notizen, Fehlerzählung, Hinweis +30 Sekunden, Bestzeiten `sudoku-best-<stufe>`), `zurueck.js` und die drei Stile `normal`/`maedchen`/`buben` blieben erhalten; `klassisch` bleibt Alias. Kein Online-Serverzweig und kein lokaler Bot vorhanden; der Connector öffnet Sudoku solo, beide Kopien erkennen `Sudoku` in `SPIEL_API_NAMEN` und übergeben den Stil per `start({stil})`. Sicherung: `sicherung/2026-11-30-sudoku-vor-2.0/` (nicht mehr vorhanden) (Spiel und beide Connectoren).

**Lokal gemessen (Chromium):** `node --check` aller drei Inline-Skripte; **47 API-/Spielprüfungen und 17 zusätzliche UI-/`file://`-/Connector-Prüfungen, 0 Fehler**. Volle schwere Partie: 29 Vorgaben, 52 gesetzt, genau ein `ende` mit `grund:"gewonnen"`, `tick:52`, Ergebniskarte; falsche rote Zahl und Korrektur, Notizen, Hinweis +30 Sekunden, Pause/Resume mit eingefrorener Uhr, `neu`, `startbildschirm`; je genau ein `bereit`, `pausiert`, `weiter`, `ende`; alle 14 getesteten Fehlercodes; drei Stile; `file://`; Start 390×844 378×538 px, 360×640 348×319 px, 844×390 760×286 px, 1280×800 760×580 px, kein Querscrollen; Spielbrett 360 bzw. 420 px; 0 Netzwerkfehler, 0 direkte `/api/`-Rufe.

**Connector (echter lokaler Rahmen):** 17/17, 0 Fehler; `openGame('/spiele/sudoku/sudoku.html')` und `apiImRahmen` erkennen Sudoku, Stil `buben`/`maedchen` kommt ohne Neustart an, Start mit 37 freien Feldern, Pause/Resume/Stop funktionieren. Kein Mehrspieler-Zweig; nicht geprüft: Touch-Gesten, zweite volle Partie, visuelle Screenshot-Abnahme.

**Live auf Render (30.11.2026):** Spielseite HTTP 200 und bytegleich (SHA-256 `7c51dcf4…`, 36.820 B); **47/47 Live-Prüfungen, 0 Fehler** inklusive voller schwerer Partie, Pause/Resume, drei Stilen und 0 Netzwerkfehlern. Live-Connector: `Sudoku` wird erkannt, Stil `buben`/`maedchen` kommt ohne Neustart an, Start mit 37 freien Feldern, Pause/Resume/Stop im Rahmen; 0 Netzwerkfehler/0 Ausnahmen. Kein Online-Mehrspieler-Zweig.

## 30.11.2026 · 21 Streichhölzer auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/streichholzspiel/streichholzspiel.html` hat jetzt `window.Streichholz` (`version: "2.0.0"`, `name: "21 Streichhölzer"`) mit eigenem Startbildschirm (Titel, 21-Holz-Grafik, Kurzbeschreibung, vier Regeln, „SPIEL STARTEN“), Aktionen `nehmen {anzahl}` (1–3), `neu` und `stand` für die Connector-Brücke, Ereignissen `streichholz:bereit|ende|pausiert|weiter` sowie `streichholz:nehmen|neu`. Im Spiel stehen „Menü“, „Pause“, „Neues Spiel“ und bei Ende eine Ergebniskarte. Die Hotseat-Mechanik (21 Hölzer, KUPFER/GOLD, wer das letzte nimmt verliert), der Rückweg über `zurueck.js` und die drei Stile `normal`/`maedchen`/`buben` blieben erhalten. Die alten direkten `/api/streichholz`-Rufe sind entfernt; online hält der Connector den Serverstand und schiebt ihn per `aktion("stand", {spiel})` hinein, `nehmen`/`neu` gehen als Ereignisse zurück. Beide Connector-Kopien erkennen `Streichholz`, `openGame` öffnet online, der Server-Bot bleibt über `BOTS_SPIELE` erreichbar. Sicherung: `sicherung/2026-11-30-streichholz-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` der neuen Datei; `whenReady` → `{ok:true,version:"2.0.0"}`; Startbildschirm mit 21 Hölzern; `start({stil})` stellt nur die Ansicht um, `start()` startet KUPFER; Klick auf 2 → 19 Hölzer und GOLD am Zug; Pause sperrt die Zugknöpfe, Resume gibt sie frei; Fehler 0/4 und unbekannte Aktion abgelehnt; volle Partie in 8 Zügen (GOLD nimmt das letzte Holz, KUPFER gewinnt, genau ein `ende`, Ergebniskarte), „NOCHMAL“ → 21; drei Stile, `file://`, 390×844 Start 374×561 px / Spiel 374×815 px, 1280×800 Spiel 850 px, kein Querscrollen, 0 Seitenfehler, 0 `/api/`-Rufe.

**Connector (echter lokaler Rahmen):** `apiImRahmen` erkennt `Streichholz`; Stil `buben` kommt an, Wechsel auf `maedchen` ohne Neustart; Bot-Partie gegen „Brunhilde“ (Klick 1 → 20, Bot antwortet, Ende, Neustart 21); zwei echte Spieler (Namenloser 1 und Bert) über Einladung/Annahme, Host-Zug 21→20, Bert-Zug 20→19, gemeinsame Partie bis zum Ende und Neustart auf 21; 0 Ausnahmen.

**Live auf Render (30.11.2026):** Spielseite und JS-Datei waren nach rund einer Minute live und bytegleich (SHA-256 `19b7305…`, 22.367 B; `836deb6…`, 18.571 B; HTTP 200). Live-Spielseite: 0 Netzwerkfehler, Startbildschirm, volle 8-Zug-Partie mit Ergebniskarte, „NOCHMAL“, Pause/Resume, drei Stile, 390×844 ohne Querscrollen, 0 direkte `/api/`-Rufe. Live-Connector: `buben` kam im Rahmen an, Bot-Partie gegen „Resi“ (Klick 1 → 20), Wechsel auf `maedchen` ohne Neustart, Ende, Ergebniskarte, Neustart auf 21; 0 Netzwerkfehler, 0 Ausnahmen.

**Prüfungen/Grenzen:** Der lokale Modus hat wie zuvor keinen eigenen Offline-Bot; Bots laufen serverseitig über den Connector. Nicht geprüft: Touch-Gesten, eine zweite volle Partie mit anderem Verlauf und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Steine-Solitär auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/solitaer/solitaer.html` hat jetzt `window.SteineSolitaer` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, 33-Loch-Grafik, Kurzbeschreibung, drei Regeln, Rekord, „SPIEL STARTEN“), Aktionen `springen {von,nach}` (Index, `[x,y]` oder `{x,y}`), `zurueck`, `neu` und `weiter`, Ereignissen `steine-solitaer:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Das klassische 33-Loch-Brett mit 32 Steinen und leerer Mitte, Sprünge, Rückgängig, Rekord (`solitaer-best`), Rekord- und Ergebnisfenster, der Rückweg über `zurueck.js` und die drei Stilansichten blieben erhalten; `normal` ist der API-Name, `klassisch` bleibt Alias. Die Seite hat keinen Online-Zweig; der Connector öffnet sie solo, und beide Connector-Kopien erkennen sie jetzt in `SPIEL_API_NAMEN` und übergeben den Stil über `start({stil})`. Sicherung: `sicherung/2026-11-30-steine-solitaer-vor-2.0/` (Spiel und beide Connector-Kopien).

**Lokal gemessen (Chromium):** `node --check` des Inline-Skripts; **60 Prüfungen, 0 Fehler** mit zehn Fehlercodes, `whenReady`, eingefrorenem API und genau einem `steine-solitaer:bereit`; `start({stil})` stellt nur die Ansicht um; Doppelstart und Aktionen vor dem Start abgewiesen; echter Sprung, Rückgängig, Pause/Resume mit je einem Ereignis; **volle 31-Zug-Partie: ein Stein in der Mitte, `tick` 31, genau ein `ende` `grund:"gewonnen"`, Rekord 1**, danach Pause gesperrt, `weiter`/`neu`/`stop`; echter Klickweg (Startknopf, Stein, Zielloch, Pause, Weiter, Menü); drei Stile mit unterschiedlichen Paletten; `file://` startbar (Start und ein Zug); Startbildschirm 390×844 **556 px**, 360×640 **543 px**, 844×390 **201 px**, 1280×800 **490 px** – kein Querscrollen, STARTEN sichtbar; Spiel 390×844 **359 px** Brett, 360×640 **331 px** (nur senkrecht scrollbar), 1280×800 **430 px**, nie Querscrollen; 0 Seitenfehler, **0 `/api/`-Rufe**. **Connector (echter lokaler Rahmen, 12 Prüfungen, 0 Fehler):** Kachel und Stilsteuerung, Stil `maedchen` im iframe, Start und Zug im Rahmen, Stilwechsel auf `buben` bei `tick: 1` ohne Neustart, volle 31-Zug-Partie im Rahmen gelöst, `stop`; 0 Ausnahmen/Konsolenfehler. Screenshots bei 390 und 1280 px gesichtet.

**Live auf Render (30.11.2026):** Die ausgelieferte Datei war bytegleich (SHA-256 `bc6568ff…`, 38.822 B); **60 Live-Prüfungen, 0 Fehler** inklusive `file://`, voller 31-Zug-Partie, Pause/Resume, drei Stilen und 0 `/api/`-Rufen. **Live-Connector 12/12, 0 Fehler:** `maedchen` im iframe, Start/Zug/volle Lösung, Stilwechsel auf `buben` bei `tick: 1` ohne Neustart, `stop`; 0 Ausnahmen.

**Prüfungen/Grenzen:** Kein Online-Serverzweig; getestet wurde der Solo-Start im echten Connector-Rahmen samt Stilvorrang, nicht eine Online-Partie. Nicht geprüft: Touch-/Wischgesten, eine zweite volle Partie mit anderem Verlauf und eine Bestwert-Verbesserung in einem zweiten Anlauf.

## 30.11.2026 · Sokoban auf Schnittstelle 2.0

**Neu:** `spiele/sokoban/sokoban.html` hat jetzt `window.Sokoban` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Brettgrafik, Kurzbeschreibung, Fortschritt 0–100, Bestwert des Startlevels, Startlevel-Auswahl, „SPIEL STARTEN“), Aktionen `richtung {x,y}` (genau eine Achse ±1), `zurueck`, `neu`, `weiter` und `level {level}` (1–100), Ereignissen `sokoban:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Die 100 Level aus `level.js`, Züge/Schieben, Kistenziele, Rückgängig, Bestwerte je Level (`sokoban-best-<nr>`), Fortschritt (`sokoban-fertig`), der Rückweg und die drei Stilansichten blieben erhalten; `normal` ist der API-Name, `klassisch` bleibt Alias. Die Seite hat keinen Online-Serverzweig; der Connector öffnet sie solo, und beide Connector-Kopien erkennen sie jetzt in `SPIEL_API_NAMEN` und übergeben den Stil über `start({stil})`. Sicherung: `sicherung/2026-11-30-sokoban-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` des Inline-Skripts; **73 Prüfungen, 0 Fehler** mit allen 11 Fehlercodes, `whenReady`, eingefrorenem API und genau einem `sokoban:bereit`; `start({stil})` stellt nur die Ansicht um; Startknopf startet Level 1; **Level 1 in zwei Zügen gelöst** (`tick` 2, `schieben` 2, genau ein `ende` `grund:"gewonnen"`, Bestwert 2 und Fortschritt 1 gespeichert, Ergebnisfenster); `weiter` startet Level 2, `level` springt auf 100; Rückgängig, `neu`, Pause/Resume mit je einem Ereignis; Tastatur, Pad, Wischen, Menü, Pause- und Weiter-Knopf; drei Stile; Startbildschirm 390×844 **461 px**, 360×640 **479 px**, 844×390 **287 px**, 1280×800 **519 px** – kein Querscrollen, STARTEN sichtbar; Spiel 390×844 und 1280×800 ohne Querscrollen; 0 Seitenfehler, **0 `/api/`-Rufe**. **Connector (13 Prüfungen, 0 Fehler):** Kachel öffnet Sokoban im Rahmen, Stil `maedchen` kommt an, Start und Zug im Rahmen, Stilwechsel auf `buben` bei `tick: 1` ohne Neustart, Level 1 gelöst, Stilwechsel nach der Lösung erhält das Ergebnis, `stop` zeigt den Startbildschirm.

**Prüfungen/Grenzen:** Sokoban hat keinen Online-Serverzweig; getestet wurde der Solo-Start im echten Connector-Rahmen samt Stilvorrang, nicht eine Online-Partie. Alle 100 Level werden geladen; gelöst wurde Level 1, gestartet Level 2 und 100, die übrigen 97 nicht durchgespielt. Nicht geprüft: eine Bestzeit-Verbesserung in einem zweiten Anlauf und eine visuelle Abnahme jedes Levels.

**Live auf Render (30.11.2026):** Die ausgelieferte Datei war bytegleich (SHA-256 `ebeea065…`, 49.362 B); **12 Live-Prüfungen, 0 Fehler** (API/Startbildschirm, Startknopf, Level 1 in zwei Zügen gelöst, genau ein `ende`, Stilwechsel ohne Neustart, `stop`, 390×844 ohne Querscrollen, 0 Seitenfehler, 0 `/api/`). **Live-Connector 13/13, 0 Fehler:** Kachel und Stilsteuerung auf der Render-Seite, `maedchen` im iframe, Start/Zug/Lösung, Stilwechsel `buben` bei `tick: 1` ohne Neustart, Stilwechsel nach der Lösung, `stop`; 0 Ausnahmen.

## 30.11.2026 · SameGame auf Schnittstelle 2.0

**Neu:** `spiele/samegame/samegame.html` hat jetzt `window.SameGame` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Farbstein-Grafik, Kurzbeschreibung, drei Hinweise, Größenwahl 10×12/12×14/14×16 mit Rekord, „SPIEL STARTEN“), Aktionen `tippen` (mit `{z,s}` oder `{feld}` als Index bzw. `[z,s]`), `zurueck`, `neu` und `weiter`, Ereignissen `samegame:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Gruppen ab zwei, Nachrutschen, Punkte `(n−2)²`, 1000 Leerbonus, Vorschau, Punkteflug, Rekorde je Größe (`samegame-best-10x12|12x14|14x16`) und die drei Stilansichten blieben erhalten; `normal` ist der API-Name, `klassisch` bleibt Alias. Die Seite hat keinen Online-Zweig; der Connector öffnet sie solo, und beide Connector-Kopien erkennen sie jetzt in `SPIEL_API_NAMEN` und übergeben den Stil über `start({stil})`. Sicherung: `sicherung/2026-11-30-samegame-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; **104 Prüfungen, 0 Fehler** mit allen 18 Fehlercodes, `whenReady`, eingefrorenem API und `samegame:bereit`; `start({stil})` stellt nur die Ansicht um; Start 10×12/12×14/14×16 (120/168/224 Steine); unabhängige Kopien aus `zustand()`/`einstellungen()`; Zug, Punkte, Nachrutschen, leeres Feld, Einzelstein und Rückgängig; Pause/Resume mit je einem Ereignis und gesperrten Zügen; **volle 10×12-Partie: 41 Züge, 73 Punkte, 11 Steine Rest, genau ein `ende` `grund:"verloren"`, Rekord 73 gespeichert**; nach dem Ende gesperrt, `weiter`/`neu`/`stop`; echter Klickweg (Startknopf, Pause-Knopf); drei Stile mit unterschiedlichen Paletten; Startbildschirm bei 390×844, 360×640, 844×390 und 1280×800 ohne Querscrollen und mit sichtbarem STARTEN; Connector: `apiImRahmen` erkennt SameGame, Stil `buben`/`maedchen` kommt an, Stilwechsel startet die laufende Partie nicht neu, `start({stil})` startet nicht automatisch; 0 Seitenfehler, 0 `/api/`-Rufe direkt.

**Prüfungen/Grenzen:** SameGame hat keinen Online-Serverzweig; getestet wurde der Solo-Start im echten Connector-Rahmen samt Stilvorrang, nicht eine Online-Partie. Nicht geprüft: visuelle Abnahme per Screenshot und eine volle Partie auf 12×14/14×16.

**Live auf Render (30.11.2026):** Die nach dem Push ausgelieferte Datei war bytegleich (SHA-256 `016d354e…`); **22 Live-Prüfungen, 0 Fehler**: API/Startbildschirm, Start 10×12, ein Zug, Pause/Resume, Stilwechsel ohne Neustart, Stop, 0 `/api/`-Rufe und 0 Seitenfehler; im echten Connector erkannten `apiImRahmen`/`stilAnSpiel` SameGame, und die Stile `buben`/`maedchen` kamen ohne Neustart an.

## 30.11.2026 · 15-Puzzle auf Schnittstelle 2.0

**Neu:** `spiele/puzzle15/puzzle15.html` hat jetzt `window.Puzzle15` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Plattenbild, Kurzbeschreibung, drei Hinweise, Größenwahl 3×3/4×4/5×5 mit Rekord, „SPIEL STARTEN“), Aktionen `schieben {feld}`, `neu` und `weiter`, Ereignissen `puzzle15:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Mischen durch echte Züge, Uhr ab dem ersten Zug, Rekorde je Größe (`puzzle15-best-3/4/5`), Bildmodus mit sechs Motiven und die drei Stilansichten blieben unverändert; die Größenknöpfe der Kopfzeile sind im Startbildschirm aufgegangen. Die Seite hat keinen Online-Zweig. Sicherung: `sicherung/2026-11-30-puzzle15-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 20 HTML-IDs ohne Doppelung, 34/34 JS-ID-Verweise; **80 Prüfungen, 0 Fehler** (28 Fehlerfälle, 14 vor dem Start, alle 17 Codes), `whenReady`, eingefrorenes API, `bereit`-Ereignis; `start({stil})` stellt nur die Ansicht um; Start mit 8/15/24 Platten, Parität der geprüften 4×4- und 5×5-Bretter geprüft; volle 3×3-Runde per BFS gelöst (zuletzt 24 Züge, genau ein `ende` `grund:"gewonnen"`, Rekord gespeichert, Endzeit eingefroren); nach dem Ende gesperrt, `weiter`/`neu`/`stop`; Pause hielt die Uhr 1,2 s an, Resume setzte fort (+800 ms), je ein Ereignis, Pause vor dem ersten Zug erlaubt; Bildstart mit Teddy und Bildwahl-Knopf; echter Klickweg (Größe, Start, Platte, Neues Spiel, Menü); drei Stile; Startbildschirm 276/294/549 px bei 390×844 / 320×568 / 1280×800, Knopf sichtbar, kein Querscrollen; 4×4-Brett 360/290/440 px, Seite 844/618/800 px (bei 320×568 50 px vertikaler Rollweg durch die Bildleiste); 0 Seitenfehler, 0 `/api/`-Rufe.

**Prüfungen/Grenzen:** `?room=TG-ABCD&id=abc` ändert nichts (kein Online-Zweig): `betrieb` „lokal“, Start läuft, kein Rückweg-Knopf im Raum, keine Skriptfehler. Nicht geprüft: volle 4×4-/5×5-Runde, Bildrunde bis zum Sieg, visuelle Abnahme per Screenshot.

## 30.11.2026 · Minensucher auf Schnittstelle 2.0

**Neu:** `spiele/minesweeper/minesweeper.html` hat jetzt `window.Minensucher` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Minengrafik, Kurzbeschreibung, drei Hinweise, Stufenwahl Anfänger/Fortgeschritten/Experte mit Bestzeit, „SPIEL STARTEN“), Aktionen `oeffnen {feld}`, `flagge {feld}`, `nachbarn {feld}`, `neu` und `weiter`, Ereignissen `minensucher:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Erster Klick sicher, Flutöffnung, Flaggen per Rechtsklick/Langdruck/Knopf, Weiterschieben, Bestzeiten je Stufe und die drei Stilansichten blieben unverändert; die Stufenknöpfe der Kopfzeile sind im Startbildschirm aufgegangen. Die Seite hat keinen Online-Zweig. Sicherung: `sicherung/2026-11-30-minensucher-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 20 HTML-IDs ohne Doppelung, 15/15 JS-ID-Verweise; **128 Prüfungen, 0 Fehler** (35 Fehlerfälle, 13 vor dem Start, alle 19 Codes), `whenReady`, eingefrorenes API, `bereit`-Ereignis; `start({stil})` stellt nur die Ansicht um; Start mit 81/256/480 Feldern und 10/40/99 Minen; erster Klick sicher (Feld und Nachbarn ohne Mine, alle Nachbarzahlen unabhängig nachgezählt), auch auf Experte; volle Runde gewonnen (71 sichere Felder, 10 Minen geflaggt, genau ein `ende` `grund:"gewonnen"`, Bestzeit gespeichert, Endzeit eingefroren) und eine Runde verloren (alle Minen sichtbar, Explosionsfeld markiert, genau ein `ende` `grund:"verloren"`); Flaggen, Weiterschieben, Sperren nach dem Ende, `weiter`/`neu`/`stop`; Pause hielt die Uhr 1,2 s an, Resume setzte fort (+800 ms), je ein Ereignis, Pause vor dem ersten Klick erlaubt; echter Klickweg (Feld, Flaggen-Knopf, Neues Spiel, Menü, Startknopf mit Stufenwahl); drei Stile; Startbildschirm 276/276/566 px bei 390×844 / 320×568 / 1280×800, Knopf sichtbar, kein Querscrollen; Anfängerbrett 278/274/278 px, Expertenbrett 488 px im innen scrollenden 344/274/726-px-Rahmen; 0 Seitenfehler, 0 `/api/`-Rufe.

**Prüfungen/Grenzen:** `?room=TG-ABCD&id=abc` ändert nichts (kein Online-Zweig): `betrieb` „lokal“, Start läuft, kein Rückweg-Knopf im Raum, keine Skriptfehler. Nicht geprüft: Langdruck/Rechtsklick mit echtem Zeiger, mehrere Runden bis zur Bestzeit, visuelle Abnahme per Screenshot.

## 30.11.2026 · Lights Out auf Schnittstelle 2.0

**Neu:** `spiele/lightsout/lightsout.html` hat jetzt `window.LightsOut` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Lichtergrafik, Kurzbeschreibung, drei Hinweise, Stufenwahl Leicht/Mittel/Schwer, „SPIEL STARTEN“), Aktionen `druecken {feld}`, `hinweis`, `neu` und `weiter`, Ereignissen `lightsout:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Das 5×5-Brett, die Zugwirkung (Feld plus vier Nachbarn), der GF(2)-Löser mit der kürzesten Lösung, die 15-Sekunden-Strafe je Hinweis, die Rekorde je Stufe und die drei Stilansichten blieben unverändert; die Stufenauswahl der Kopfzeile ist im Startbildschirm aufgegangen. Die Seite hat keinen Online-Zweig. Sicherung: `sicherung/2026-11-30-lightsout-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 23 HTML-IDs ohne Doppelung, 18/18 JS-ID-Verweise; **103 Prüfungen, 0 Fehler** (28 Fehlerfälle, 13 vor dem Start, 14 von 15 Codes), `whenReady`, eingefrorenes API, `bereit`-Ereignis; `start({stil})` stellt nur die Ansicht um; Start mit 25 Lichtern, mindestens 4 an; zwei volle Runden über 4 und 12 Züge mit unabhängigem Chase-Löser und Brettvergleich nach jedem Zug, je genau ein `ende` mit `grund:"gewonnen"`; nach dem Ende Uhr eingefroren, Zug/Pause/Hinweis abgelehnt; `weiter` → Runde 2, `neu` → Runde 3, `stop`; Hinweis markiert ein Feld der kürzesten Lösung und kostet 15 s; Pause hielt die Uhr 1,2 s an, Resume setzte fort (+800 ms), je ein Ereignis; echter Klick auf Feld, Hinweis und Meldungsknopf, echter Startknopf übernimmt die Stufe; drei Stile; Startbildschirm 231/249/510 px bei 390×844 / 320×568 / 1280×800, Knopf sichtbar, kein Querscrollen; Brett 356/286/420 px, Seite 844/568/800 px, kein Querscrollen; 0 Seitenfehler, 0 `/api/`-Rufe.

**Prüfungen/Grenzen:** `?room=TG-ABCD&id=abc` ändert nichts (kein Online-Zweig): `betrieb` „lokal“, Start läuft, kein Rückweg-Knopf im Raum, keine Skriptfehler. Ein echter Fehler behoben: Nach dem Sieg lief `zustand().zeit` weiter; jetzt wird die Endzeit festgehalten. Nicht geprüft: alle drei Mischzugzahlen über viele Partien, ein dritter Durchlauf nach `neu`/`stop`, visuelle Abnahme per Screenshot.

## 30.11.2026 · Wortsuche auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/wortsuche/wortsuche.html` hat jetzt `window.Wortsuche` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Buchstabengrafik, Kurzbeschreibung, drei Hinweise, Feldgröße Automatisch/8 × 8/10 × 10, Wortzahl 4–8, „SPIEL STARTEN“), Aktionen `waehlen {index}`, `neu` und `weiter`, Ereignissen `wortsuche:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Gitter, Wortliste, Ziehen/Tippen, drei Minuten, Punkte je Buchstabe und die Online-Brücke (`/api/wortsuche`, `WG`) blieben unverändert; die frühere Startleiste in der Kopfzeile ist im Startbildschirm aufgegangen. Sicherung: `sicherung/2026-11-30-wortsuche-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 27 HTML-IDs ohne Doppelung, 48/48 JS-ID-Verweise; **102 Prüfungen, 0 Fehler** (11 Start-Fehlerfälle mit 10 Codes, im Spiel 7 weitere), `whenReady`, eingefrorenes API, `bereit`-Ereignis; `start({stil})` stellt nur die Ansicht um; Start mit Feld 10 und 8 Wörtern (100 Zellen, alle Wörter im Gitter nachgerechnet); Index als Text, 1,5, −1 und 100 abgelehnt; schiefe Linie und falsches Wort als Fehlversuch; volle Runde über 8 Wörter (430 Punkte, 41 Zellen, genau ein `ende` mit `grund:"gewonnen"`); Pause hielt die Uhr 1,2 s bei 2 s an, Resume setzte fort (809 ms); `weiter` → Runde 2, `neu` → Runde 3, `stop` ohne zweites `ende`; echter Klick auf „SPIEL STARTEN“; drei Stile; Start 316/316/564 px bei 390×844 / 320×568 / 1280×800, Knopf sichtbar, kein Querscrollen; Spiel mit 100 Zellen (Gitter 370/285/570 px) ohne Querscrollen; 0 Seitenfehler, 0 `/api/` lokal.

**Prüfungen/Grenzen:** Online (`?room=TG-ABCD&id=abc`) zeigt das Spiel ohne Startbildschirm, `betrieb` „online“, 2.0-Aktionen antworten `online-nicht-unterstuetzt`, `stop`/`startbildschirm` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404, kein Rückweg-Knopf, keine Skriptfehler. Ein echter Fehler behoben: Der Startknopf setzte Feldgröße und Wortzahl auf „Automatisch“ zurück. Nicht geprüft: Zeitablauf nach 180 s, echte Online-Partie mit zwei Browsern und Wiederverbindung, Ziehgeste mit Maus/Finger, visuelle Abnahme per Screenshot.

## 30.11.2026 · Paare finden auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/paare/paare.html` hat jetzt `window.PaareFinden` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Kachelgrafik, Kurzbeschreibung, drei Hinweise, Spielart, Paaranzahl 1–12, „SPIEL STARTEN“), Aktionen `waehlen {index}`, `neu` und `weiter`, Ereignissen `paarefinden:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Die 25 Felder, Mischen, Zeit/Fehler, Bestzeiten je Einstellung und die Online-Brücke (`/api/paare`, `/api/presence`) blieben unverändert. Sicherung: `sicherung/2026-11-30-paare-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 21 HTML-IDs ohne Doppelung, 18/18 JS-ID-Verweise; **82 Prüfungen, 0 Fehler** (13 Start-Fehlerfälle, 10 Codes; im Spiel 6 weitere), `whenReady`, eingefrorenes API; `start({stil})` stellt nur die Ansicht um; Start mit Sonderzeichen/8 Paaren (25 Felder, 9 Einzelzeichen, 8 doppelte); Fehlgriff gezählt und 800 ms gesperrt; Pause hielt die Uhr 1,2 s an, Resume setzte fort; volle Runde über 8 Paare (`tick: 9`, `zeit: 1993`, genau ein `ende` mit `grund:"gewonnen"`); `weiter` → Runde 2, `neu` → Runde 1, `stop`; echter Klickweg (1 Paar); drei Stile; Start 379/379/653 px bei 390×844 / 320×568 / 1280×800, Knopf sichtbar, kein Querscrollen; Spiel bei 390/320 px ohne Querscrollen; 0 Seitenfehler, 0 `/api/` lokal.

**Prüfungen/Grenzen:** Online (`?room=TG-ABCD&id=abc`) zeigt die Wartekarte ohne Startoptionen, `betrieb` „online“, 2.0-Aktionen antworten `online-nicht-unterstuetzt`, `stop`/`startbildschirm` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404, keine Skriptfehler (15 Prüfungen, 0 Fehler). Nicht geprüft: echte Online-Partie mit zwei Browsern und Wiederverbindung, eine zweite volle Runde mit anderem Verlauf, Bestzeit über zwei Partien, visuelle Abnahme per Screenshot.

## 30.11.2026 · Galgenmännchen auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/galgen/galgen.html` hat jetzt `window.Galgenmaennchen` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Galgengrafik, Kurzbeschreibung, drei Hinweise, Variantenwahl, „SPIEL STARTEN“), Aktionen `raten {buchstabe}`, `neu` und `weiter`, Ereignissen `galgenmaennchen:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Wortliste, Kategorie-Hinweis, Tastatur, Galgenzeichnung, Herzen, Punkte, Runden und die Online-Brücke `/api/galgen` blieben unverändert; die frühere Startleiste in der Kopfzeile ist im Startbildschirm aufgegangen. Sicherung: `sicherung/2026-11-30-galgen-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 35 HTML-IDs ohne Doppelung, 21/21 JS-ID-Verweise; **172 Prüfungen, 0 Fehler** (16 Fehlerfälle, 16 Codes), `whenReady`, eingefrorenes API, unabhängige Kopien; `start({stil})` stellt nur die Ansicht um; volle Runde gewonnen (Wort „stuhl“: ein Fehlgriff q, dann fünf Treffer, 5 Punkte, genau ein `ende` mit `grund:"gewonnen"`, Wort aufgedeckt) und volle Runde verloren (Streng, q/x/y/j/ä/ö, sechs Fehler, `ende` mit `grund:"verloren"`, Lösung genannt); Pause sperrte `raten` und `neu`, Status „Pausiert“; `weiter` → Runde 2 mit `tick: 0`, `neu`, `stop` ohne weiteres `ende`; echter Klick zählt als Fehlgriff; drei Stile; Startbildschirm 433 px bei 390×844, 450 px bei 320×568, 569 px bei 1280×800, jeweils ohne Scrollen; Spiel 824/548/780 px, kein Querscrollen; 0 Seitenfehler, 0 `/api/` lokal.

**Prüfungen/Grenzen:** Online-Ladezustand (`?room=TG-ABCD&id=abc`) zeigt das Spiel ohne Startbildschirm, `einstellungen().betrieb` „online“, 2.0-Aktionen antworten `online-nicht-unterstuetzt`, `stop` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404, keine Skriptfehler. Ein echter Fehler behoben: `TGErgebnis.gewonnen()`/`verloren()` liefen bisher bei jedem Treffer bzw. Fehlgriff statt nur am Rundenende. Nicht geprüft: eine echte Online-Partie mit Wiederverbindung (Brücke unverändert), eine Eingabe über eine physische Tastatur und eine visuelle Abnahme per Screenshot.
## 30.11.2026 · Bejeweled auf Schnittstelle 2.0

**Neu:** `spiele/bejeweled/bejeweled.html` hat jetzt `window.Bejeweled` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Steingrafik, Kurzbeschreibung, drei Hinweise, „SPIEL STARTEN“), Aktionen `tauschen {von, nach}`, `mischen`, `neu` und `weiter`, Ereignissen `bejeweled:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Brett (8×8, sechs Steinsorten), 60 Sekunden, 20 Punkte je Stein, Ketten, automatisches Mischen, Rekord und die drei Stilansichten blieben unverändert; der Rückweg sitzt jetzt in der Menüleiste. Sicherung: `sicherung/2026-11-30-bejeweled-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 17 HTML-IDs ohne Doppelung; **77 Prüfungen, 0 Fehler** (13 Codes), `whenReady`, eingefrorenes API; drei echte Tauschzüge (60 → 240 → 300 Punkte, `tick` 1–3), ungültige Züge abgelehnt; volle Runde bis Zeitablauf (genau ein `ende` mit `grund:"zeit-um"`), danach `weiter` mit `tick: 0`; Pause hielt die Zeit 1,6 s an, Resume setzte fort; drei Stile; Startbildschirm 387 px bei 390×844, 404 px bei 320×568, 513 px bei 1280×800, jeweils ohne Scrollen; Spiel 595/525/581 px, Leinwand 360/290/400 px, kein Querscrollen; 0 Seitenfehler, 0 `/api/`.

**Prüfungen/Grenzen:** Kein Online-Zweig. Drei Verdrahtungsfehler behoben (Startwechsel blendete die Bildschirme nicht um, `neu` nach Ende nicht gesperrt, `stop` ließ Punkte/Restzeit stehen). Nicht geprüft: eine echte Zeiger-/Ziehgeste auf der Leinwand, eine zweite volle Runde und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · 1×1-Training auf Schnittstelle 2.0

**Neu:** `spiele/1x1/1x1.html` hat jetzt `window.EinsMalEins` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Grafik, Kurzbeschreibung, drei Hinweise, „SPIEL STARTEN“, vier Spielarten-Kacheln), Aktionen `tippen {ziffer}`, `loeschen`, `leeren`, `bestaetigen`, `neu`, `weiter`, Ereignissen `einsmaleins:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Die vier Spielarten, drei Stufen, acht bzw. fünf Aufgaben, Auswertung, Endtafel und die Online-Brücke `/api/einsxeins` blieben unverändert; die frühere Startseite ist im Startbildschirm aufgegangen. Sicherung: `sicherung/2026-11-30-1x1-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` beider Inline-Skripte; **175 Prüfungen, 0 Fehler** (14 Start-Fehlerfälle, 17 Codes), `whenReady`, unabhängige Kopien; volle Runde Grundrechenarten 8/8 (`tick: 8`, genau ein `:ende`), jede Aufgabe nachgerechnet; Pause hielt den Fragenwechsel an, Resume holte ihn nach; Zahlen merken 5/5 mit sechs Ziffern; Gleichung Stufe 1 gelöst, Kette mit Regel-Hinweis; `weiter`, `neu`, `stop`; drei Stile; Startbildschirm 579 px bei 390×844, 534 px bei 320×568, 758 px bei 1280×800, jeweils ohne Scrollen; Spiel 798/739/812 px, kein Querscrollen; 0 Seitenfehler.

**Prüfungen/Grenzen:** Online-Ladezustand zeigt die Lobby, 2.0-Aktionen antworten `online-nicht-unterstuetzt`, `stop` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404. Nicht geprüft: eine echte Online-Partie mit Wiederverbindung (Brücke unverändert), ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Sim auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/sim/sim.html` hat jetzt `window.Sim` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Sechseck-Grafik, Kurztext, drei Regeln, „SPIEL STARTEN“, eigene Farben für alle drei Ansichten), Aktionen `linie {index}`, `neu`, `weiter`, Ereignissen `sim:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Regel, Zugwechsel, Brett (6 Punkte, 15 Linien), „NEUES SPIEL“ und die Online-Brücke `/api/sim` blieben unverändert; das Spiel beginnt erst nach „SPIEL STARTEN“. Sicherung: `sicherung/2026-11-30-sim-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check`; API-Vertrag, **26 Fehlerprüfungen mit 14 Codes**, `whenReady`, unabhängige Kopien, Startbildschirm mit 15 Linien und 6 Punkten; `start({stil})` allein stellt nur die Ansicht um; fünf Probezüge und eine **volle Partie über 7 Züge** (Kupfer schließt ein Dreieck, GOLD gewinnt, Züge 4 : 3, `tick: 7`, genau ein `ende`) – nach jedem Zug Farbe, `belegt`, `zuege`, Dreieck, Sieger und Zugrecht unabhängig nachgerechnet, **0 Abweichungen**; danach `weiter` auf Runde 2, `neu`, `stop`; Pause blockierte die Linie, Status „PAUSE“, Resume setzte fort; drei Stile; Startbildschirm 445 px bei 390×844, 465 px bei 320×568, 588 px bei 1280×800, jeweils ohne Scrollen; Brett 342 × 351 / 272 × 279 / 598 × 613, kein Querscrollen; 0 Seitenfehler.

**Prüfungen/Grenzen:** Online-Ladezustand (`?room=TG-ABCD&id=abc`) zeigt das Spiel ohne Startbildschirm, Aktion/Pause/Resume/Start antworten `online-nicht-unterstuetzt`, `stop` und `startbildschirm` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404, keine Skriptfehler. Nicht geprüft: eine echte Online-Partie mit zwei Browsern und Wiederverbindung (Brücke unverändert), eine zweite volle Partie mit anderem Verlauf und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Schlangen und Leitern auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/schlangen/schlangen.html` hat jetzt `window.SchlangenUndLeitern` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Würfelgrafik, Kurzbeschreibung, Hinweise, Spielerzahl 2–4, „SPIEL STARTEN“), Aktionen `wurf`, `weiter` und `neu`, Ereignissen `schlangenundleitern:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Regeln, Zufallsbrett (6 Leitern, 6 Schlangen), „zu weit“, Feld 100 genau, Würfelanimation und die Online-Brücke `/api/schlangen` blieben unverändert; die alten Startknöpfe in der Kopfzeile sind entfallen. Sicherung: `sicherung/2026-11-30-schlangen-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` beider Inline-Skripte; API-Vertrag, **30 Fehlerprüfungen mit 14 Codes**, `whenReady`, unabhängige Kopien, Startbildschirm mit 100 Feldern; Start mit 2/3/4 Spielern und Namen; sechs Probezüge und eine **volle Zweierpartie über 89 Würfe** (Augen 19/14/14/14/12/16, 2 Leitern, 8 Schlangen, einmal zu weit, Endstand 100 : 67, `tick: 89`, genau ein `ende`) – nach jedem Wurf Position, Zugrecht und `zuege` unabhängig nachgerechnet, **0 Abweichungen**; danach `weiter` auf Runde 2, `neu`, `stop`; Pause blockierte den Wurf, Resume setzte fort (je ein Ereignis); drei Stile; Startbildschirm 494 px bei 390×844, 512 px bei 320×568, 472 px bei 1280×800, jeweils ohne Scrollen; Brett 356/286/550 px, kein Querscrollen; 0 Seitenfehler.

**Prüfungen/Grenzen:** Online-Ladezustand (`?room=TG-ABCD&id=abc`) zeigt das Spiel ohne Startbildschirm, Aktionen antworten `online-nicht-unterstuetzt`, `stop` `{ok:true, ignoriert:true}`, nur die erwarteten `/api/`-404, keine Skriptfehler. Nicht geprüft: eine echte Online-Partie mit zwei Browsern und Wiederverbindung (Brücke unverändert), ein zweiter voller Durchgang mit 3–4 Spielern und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Mahjong auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/mahjong/mahjong.html` hat jetzt `window.Mahjong` (`version: "2.0.0"`) mit eigenem Startbildschirm (Titel, Steingrafik, Kurzbeschreibung, Hinweise, Level-/Rundenzeile, „SPIEL STARTEN“), Aktionen `stein` mit `{id}`, `tipp`, `mischen`, `weiter` und `neu`, Ereignissen `mahjong:bereit|ende|pausiert|weiter` sowie Pause/Resume/Stop. Die neue Datei `js/schnittstelle.js` trägt die Schnittstelle; `js/main.js` führt Züge, Pause und Ergebnis. Levelauswahl, Einstellungen, Fortschritt, Bestzeiten, Punkte, Tipp, Mischen, 100 Formen, zehn Farbrunden und die drei Stilansichten blieben unverändert. Die alte Seite liegt unter `sicherung/2026-11-30-mahjong-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` für `js/main.js` und `js/schnittstelle.js` sowie beide Inline-Skripte; API-Vertrag, **43 Fehlerprüfungen mit 19 Codes**, eingefrorenes API, `whenReady`, unabhängige Kopien; volle Partie über **144 Züge** (72 Paare, `tick: 144`, 8.200 Punkte, genau ein `mahjong:ende` mit `grund: "gewonnen"`, `level: 1`, `levelAnzahl: 1000`), danach `weiter` auf Level 2; Pause hielt die Uhr an und blockierte Zug, Tipp, Mischen und `neu`, Resume setzte fort (je ein Ereignis); Tipp kostete 200 Punkte, Mischen nur in Schwer, `neu` und `stop` kehrten sauber zurück; drei Stile; Startbildschirm 493 px bei 390×844, 418 px bei 320×568, 749 px bei 1280×800, jeweils ohne Scrollen; Brett bei 390 px 752 px hoch, kein Querscrollen bei 320/390/1280; 0 Seitenfehler, kein `/api/`-Aufruf.

**Prüfungen/Grenzen:** Mahjong hat keinen Online-Zweig (kein `/api/`, kein Raum in der Adresse). Nicht geprüft: eine visuelle Abnahme per Screenshot, eine zweite volle Partie in Schwer, ein echter Zeigerklick auf einen gerenderten Stein (die Aktion ruft dieselbe Funktion wie der Klick) und eine Connector-Einbindung.

## 30.11.2026 · Kalaha auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/kalaha/kalaha.html` hat jetzt `window.Kalaha` (`version: "2.0.0"`) mit Startbildschirm (zwei Namensfelder, „Partie starten“), Aktionen `saeen` mit `{mulde}` und `neu`, Ereignissen `kalaha:bereit|pausiert|weiter|ende` sowie Pause/Resume/Stop. Die Namen ersetzen die festen Beschriftungen KUPFER/GOLD (online werden `redName`/`blueName` übernommen); Startaufstellung, Verteilen gegen den Uhrzeigersinn, übersprungenes gegnerisches Sammelbecken, Bonuszug, Fangen, Schlusswertung und die Online-Brücke `/api/kalaha` blieben unverändert. Die alte Seite liegt unter `sicherung/2026-11-30-kalaha-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` des Seitenskripts; API-Vertrag und 32 Fehlerprüfungen mit 18 Codes, eingefrorenes API, `whenReady`; drei volle Partien über 10, 20 und 66 Züge (Endstände 12 : 36, 24 : 24, 22 : 26) – nach jedem Zug Mulden, Zugrecht, `tick`, Bonuszug und Fangzahl gegen eine unabhängige Nachrechnung geprüft, 48 Steine als Summe, **0 Abweichungen**, je ein `kalaha:ende`; Klickweg mit Verteil-Animation (859 ms); Pause blockierte den Zug, Resume setzte fort; `neu`/`stop`; drei Stile; Startbildschirm 401 px bei 390×844, Spiel 342 px (Brett 380 px), 320×568 Start 442 px/Spiel 343 px, 1280×800 Spiel 413 px – kein Querscrollen; Online-Ladezustand (`?room=TG-ABCD&id=abc`) mit nur den erwarteten 404 von `/api/kalaha` und `/api/imspiel`.

**Prüfungen/Grenzen:** keine Seitenfehler. Nicht geprüft: eine echte Online-Partie mit zwei Browsern und Wiederverbindung (Brücke unverändert) und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Käsekästchen auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/kaesekaestche/kaesekaestche.html` hat jetzt `window.Kaesekaestchen` (`version: "2.0.0"`) mit Startbildschirm (zwei Namensfelder, „Partie starten“), Aktionen `linie` mit `{art, reihe, spalte}` / `neu` und den Ereignissen `kaesekaestchen:bereit|pausiert|weiter|ende`. Die 5×6-Regeln, die Kästchenwertung und die Online-Brücke (`/api/kaesekaestche`) sind unverändert; lokal spielen zwei Menschen, einen lokalen Bot gibt es nicht. Sicherung: `sicherung/2026-11-30-kaesekaestchen-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` des Seitenskripts; API-Vertrag und **22 Fehlerfälle mit 18 Codes** (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-2-sein`, `namen-muessen-liste-sein`, `namen-muessen-zwei-sein`, `namen-muessen-text-sein`, `stil-muss-text-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft`, `spiel-laeuft-nicht`, `spiel-beendet`, `nicht-pausiert`, `aktion-nicht-erlaubt`, `linie-nicht-erlaubt`, `linie-schon-gesetzt`), eingefrorenes API, `whenReady`; Startbildschirm sichtbar/Spiel versteckt; Start mit „Anna“/„Bert“ (ANNA/BERT, 71 freie Linien, 30 offene Kästchen), Start doppelt abgelehnt; ein echter Klick auf eine Linie färbt sie und übergibt den Zug; doppelte Linie, Reihen außerhalb 0–6/0–5, halbe Werte und unbekannte Art abgelehnt; **drei volle Partien** über je 71 Linien – 15 : 15 (Unentschieden), 21 : 9 und 17 : 13 (Siegerin Anna); alle 30 Kästchenfarben je Partie unabhängig aus der Zugfolge nachgerechnet – **0 Abweichungen**, je genau ein `kaesekaestchen:ende`, `sieger`/`siegerName` passend; nach dem Ende Linie und Pause abgelehnt; Pause blockierte die Linie („Pausiert – …“), Resume setzte fort (je ein Ereignis); `neu` setzte Zugzahl und Kästchen zurück, `stop` kehrte zum Startbildschirm; drei Stile, Buben geprüft (`#111316`). Startbildschirm 390×844 403 px, Spiel 818 px; 320×568 Start 425 px, Spiel 612 px (vertikal scrollbar, kein Querscrollen); 1280×800 Spiel 846 px, `scrollWidth` 1265. Keine Seitenfehler.

**Online:** Seite mit `?room=TG-ABCD&id=abc` geladen – Startbildschirm aus, Spiel sichtbar, `einstellungen().modus` „online“, 2.0-Aktionen mit `online-nicht-unterstuetzt` abgelehnt, „Spiel verlassen“ vorhanden, nur die erwarteten 404 von `/api/presence`, `/api/kaesekaestche` und `/api/imspiel`, keine Skriptfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: eine echte Online-Partie mit zwei Browsern und Wiederverbindung (Brücke unverändert) und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Hold the Line auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/hold/holdtheline.html` hat jetzt `window.HoldTheLine` (`version: "2.0.0"`) mit Startbildschirm (zwei Namensfelder, „Partie starten“), Aktionen `linie` mit `{a, b}` / `zurueck` / `neu` und den Ereignissen `holdtheline:bereit|pausiert|weiter|ende`. Die 5×5-Regeln, die Linienprüfung, „Zug zurück“ und die Online-Brücke (`/api/hold`) sind unverändert; lokal spielen zwei Menschen, einen lokalen Bot gibt es nicht. Sicherung: `sicherung/2026-11-30-hold-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` des Seitenskripts; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-2-sein`, `namen-muessen-liste-sein`, `namen-muessen-zwei-sein`, `namen-muessen-text-sein`, `stil-muss-text-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft`, `spiel-laeuft-nicht`, `spiel-beendet`, `nicht-pausiert`, `punkt-nicht-erlaubt`, `linie-nicht-erlaubt`), eingefrorenes API, `whenReady`; Startbildschirm sichtbar/Spiel versteckt; Start mit Namen (25 Punkte, „Anna“/„Bert“), Start doppelt abgelehnt; echter Klickweg (Punkt 0 → 24) zeichnet genau eine Linie; Pause blockierte die Linie, Resume setzte fort (je ein Ereignis); Kreuzung, gleicher Punkt und Punkt außerhalb 0–24 abgelehnt; `zurueck` nahm die Linie zurück; volle Partie bis zum Ende: **12 Linien** (6 : 6), `tick: 12`, Sieger Bert (Spieler des letzten Zuges), genau ein `holdtheline:ende`; alle **66 Linienpaare** unabhängig auf Kreuzung/Berührung geprüft – **0 Verstöße**; `neu` setzte auf 0 Züge/300 mögliche Züge, `stop` zeigte den Startbildschirm; drei Stile (Klassisch, Mädchen, Buben) inkl. `--cyan`/`--status`. Start 390 × 844 844 px, Spiel 844 px; 320 × 568 Start 568 px, Spiel 765 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 939 px, `scrollWidth` 1265. Keine Seitenfehler.

**Online:** Seite mit `?room=TEST&id=abc` geladen – Startbildschirm aus, Spiel sichtbar, `einstellungen().modus` „online“, 2.0-Aktionen mit `online-nicht-unterstuetzt` abgelehnt, „Spiel verlassen“ vorhanden, nur die erwarteten 404 von `/api/hold` und `/api/imspiel`, keine Skriptfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: eine echte Online-Partie mit zwei Browsern und Wiederverbindung (Brücke unverändert), der Online-Bot und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Würfelpoker auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/wuerfelpoker.html` hat mit `wuerfelpoker-2.0.js` ein eigenes 2.0-Global (`window.Wuerfelpoker`, `version: "2.0.0"`). Aktionen: `wurf`, `halten` mit `{index}`, `nochmal`, `werten`, `neu`, `zurueck`; Ereignisse: `wuerfelpoker:bereit|pausiert|weiter|ende`. Der Rahmen liefert zusätzlich `blatt`, `nachwuerfe`, `hand`, `halten` und `haende` je Spieler; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 1–6 Menschen (auch solo); Online bleibt die alte Würfelbrücke. Damit sind alle acht Würfelspiele der Sammlung auf 2.0. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-wuerfelpoker-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-1-bis-6-sein`, `namen-muessen-liste-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft-nicht`, `aktion-nicht-erlaubt`, `index-nicht-erlaubt`, `index-muss-ganzzahl-sein`), eingefrorenes API, `whenReady`, unabhängige Kopien; Halten, Nachwurf und Werten ohne ersten Wurf abgelehnt, zweiter Erstwurf abgelehnt; volle Zweierpartie über **30 Aktionen** (`tick: 30`, je 3 Blätter, Endstand 607160 : 313130, Sieger Anna, genau ein `wuerfelpoker:ende`) – alle sechs Blätter mit einer unabhängigen Nachrechnung aus den Würfeln verglichen (Name und Punkte), jede Punktgutschrift geprüft, **0 Abweichungen**; dritter Nachwurf abgelehnt; volle Solo-Partie über 3 Blätter bis 307180 Punkte mit genau einem `ende`; Pause blockierte den Wurf, Resume setzte fort; `neu` setzte `tick`, Punkte und Blätter zurück, `stop` kehrte zum Startbildschirm; sichtbarer Knopf „Partie starten“; Start mit 1, 2 und 6 Spielern; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 844 px, Spiel mit 6 Spielern 1034 px; 320 × 568 Start 816 px, Spiel 1116 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 952 px, `scrollWidth` 1265. Keine Seitenfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: Online über die 2.0-Schnittstelle (alte Würfelbrücke unverändert), Online-Wiederverbindung, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Unter oder über sieben auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/unter-oder-ueber.html` hat mit `unter-oder-ueber-2.0.js` ein eigenes 2.0-Global (`window.UnterOderUeber`, `version: "2.0.0"`). Aktionen: `ansage` mit `{tipp}`, `wurf`, `neu`, `zurueck`; Ereignisse: `unter-oder-ueber:bereit|pausiert|weiter|ende`. Der Rahmen liefert zusätzlich `zuege`, `tipp` und `fertig` je Spieler; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 1–6 Menschen (auch solo); Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-unter-oder-ueber-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-1-bis-6-sein`, `namen-muessen-liste-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft-nicht`, `tipp-nicht-erlaubt`), eingefrorenes API, `whenReady`, unabhängige Kopien; Wurf ohne Ansage abgelehnt; eine volle Zweierpartie über 16 Ansagen und 16 Würfe (`tick: 32`, Endstand −15 : 10, Sieger Ben, genau ein `unter-oder-ueber:ende`), alle drei Tipparten gespielt und jede Punkteänderung gegen die Regel (+5/−5, Sieben ±10) nachgerechnet – 0 Abweichungen; eine volle Solo-Partie über 8 Würfe bis 30 Punkte mit genau einem `ende`; Pause blockierte die Ansage, Resume setzte fort; `neu` setzte `tick`, Punkte und Züge zurück, `stop` kehrte zum Startbildschirm; sichtbarer Knopf „Partie starten“; Start mit 1, 2 und 6 Spielern; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 844 px, Spiel mit 6 Spielern 1178 px; 320 × 568 Start 836 px, Spiel 1261 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 934 px, `scrollWidth` 1265. Keine Seitenfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: Online über die 2.0-Schnittstelle (alte Würfelbrücke unverändert), Online-Wiederverbindung, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Teure Sieben auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/teure-sieben.html` hat mit `teure-sieben-2.0.js` ein eigenes 2.0-Global (`window.TeureSieben`, `version: "2.0.0"`). Aktionen: `wurf`, `waehlen` mit `{zahl}`, `neu`, `zurueck`; Ereignisse: `teure-sieben:bereit|pausiert|weiter|ende`. Der Rahmen liefert zusätzlich `aus` und `wahl` je Spieler; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 2–6 Menschen; Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-teure-sieben-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-2-bis-6-sein`, `namen-muessen-liste-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft-nicht`, `zahl-muss-ganzzahl-sein`, `zahl-nicht-erlaubt`), eingefrorenes API, `whenReady`, unabhängige Kopien; eine volle Zweierpartie über 34 Aktionen (34 Würfe, `tick: 34`, Endstand 8/10 : 10/10, Sieger Ben, genau ein `teure-sieben:ende`); zwei Sieben-Phasen mit höchstens zwei Strichen, ungültige Zahl und die reservierte 7 abgelehnt, Striche nach jedem Zug geprüft; Pause blockierte den Wurf, Resume setzte fort; `neu` setzte `tick` und alle Striche zurück, `stop` kehrte zum Startbildschirm; sichtbarer Knopf „Partie starten“; Start mit 2 und 6 Spielern; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 844 px, Spiel mit 6 Spielern 1447 px; 320 × 568 Start 836 px, Spiel 1531 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 1113 px, `scrollWidth` 1265. Keine Seitenfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: Online über die 2.0-Schnittstelle (alte Würfelbrücke unverändert), Online-Wiederverbindung, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Streichhölzer auswürfeln auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/streichhoelzer.html` hat mit `streichhoelzer-2.0.js` ein eigenes 2.0-Global (`window.Streichhoelzer`, `version: "2.0.0"`). Aktionen: `wurf`, `neu`, `zurueck`; Ereignisse: `streichhoelzer:bereit|pausiert|weiter|ende`. Der Rahmen liefert zusätzlich `hoelzer` und `raus` je Spieler sowie `mitte`; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 2–6 Menschen; Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-streichhoelzer-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-2-bis-6-sein`, `namen-muessen-liste-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft-nicht`), eingefrorenes API, `whenReady`, unabhängige Kopien; eine volle Dreierpartie über 43 Würfe (43 Aktionen, `tick: 43`, Endstand 0/0/12 Hölzer, 18 in der Mitte, Summe 30, genau ein `streichhoelzer:ende` mit `grund:"gewonnen"` und Siegerin Clara); Zustand nach jedem Wurf geprüft (kein negativer Stand, `raus` genau bei 0 Hölzern, höchstens zwei ausgeschiedene Spieler); Pause blockierte den Wurf, Resume setzte fort (je ein Ereignis); `neu` setzte `tick`, Hölzer und Mitte zurück, `stop` kehrte zum Startbildschirm; sichtbarer Knopf „Partie starten“; Start mit 3 und 6 Spielern; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 844 px, Spiel mit 6 Spielern 1079 px; 320 × 568 Start 836 px, Spiel 1161 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 952 px, `scrollWidth` 1265. Keine Seitenfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: Online über die 2.0-Schnittstelle (alte Würfelbrücke unverändert), Online-Wiederverbindung, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot.

## 30.11.2026 · Rentmeister auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/rentmeister.html` hat mit `rentmeister-2.0.js` ein eigenes 2.0-Global (`window.Rentmeister`, `version: "2.0.0"`). Aktionen: `wurf`, `waehlen` mit `{index}`, `neu`, `zurueck`; Ereignisse: `rentmeister:bereit|pausiert|weiter|ende`. Lokal spielen 1–6 Menschen; Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-rentmeister-vor-2.0/`. Der Rahmen zeichnet nach `neu`/`stop` nicht mehr aus einer noch laufenden Würfelanimation (der Fehler trat auch bei Fenster würfeln auf).

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-1-bis-6-sein`, `namen-muessen-liste-sein`, `unbekannter-stil`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `spiel-laeuft-nicht`, `index-muss-ganzzahl-sein`, `index-nicht-erlaubt`), eingefrorenes API, `whenReady`; eine volle Zweierpartie über 12 Würfe (23 Aktionen, `tick: 24`, alle zwölf Summen `Zahl × Würfel` nachgerechnet, Endstand 153:165, genau ein `rentmeister:ende`); Wählen in der Wurfphase abgelehnt; Pause blockierte den Wurf, Resume setzte fort (je ein Ereignis); `neu` setzte `tick` und Summen zurück, `stop` kehrte zum Startbildschirm; sichtbarer Knopf „Partie starten“; Start mit 2 und 6 Spielern; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 844 px, Spiel 963 px; 320 × 568 Start 816 px, Spiel 1062 px (vertikal scrollbar, kein Querscrollen); 1280 × 800 Spiel 934 px, `scrollWidth` 1265. Keine Seitenfehler.

**Prüfungen/Grenzen:** `node --check` grün; keine Seitenfehler. Nicht geprüft: Online über die 2.0-Schnittstelle, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot. Kein Commit.

## 30.11.2026 · Fenster würfeln auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/fenster.html` hat mit `fenster-2.0.js` ein eigenes 2.0-Global (`window.Fenster`, `version: "2.0.0"`). Aktionen: `wurf`, `halten`, `neu`, `zurueck`; Ereignisse: `fenster:bereit|pausiert|weiter|ende`. Der gemeinsame Rahmen liefert zusätzlich `wuerfe` je Spieler und `wert`; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 1–6 Menschen; Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-fenster-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`spielerzahl-muss-1-bis-6-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`, `daten-muessen-objekt-sein`, `unbekannte-aktion`), eingefrorenes API; eine volle Solo-Partie über 63 Würfe bis 32 Punkte (`tick: 63`, genau ein `fenster:ende`); Start mit 1, 2 und 6 Spielern; `halten` nach einem Wurf gab weiter, `halten` ohne Wurf wurde abgelehnt; Pause blockierte den Wurf, Resume setzte fort; `neu` und `stop` kehrten zurück; sichtbarer „Halten“-Knopf; drei Stile, Buben geprüft (`--bg #04070b`, `--flaeche #12161c`, `--gold #c8ff3d`). Start 390 × 844 401 px, Zweierpartie 589 px, Sechserpartie 994 px; 320 × 568 Start 835 px, Zweierpartie 817 px, Sechserpartie 1078 px, jeweils ohne Querscrollen (vertikal scrollbar); 1280 × 800 ohne Querscrollen, Tafel 622 px.

**Prüfungen/Grenzen:** `node --check` grün. Nicht geprüft: eine volle Zweierpartie (nur Solo vollständig), Online über die 2.0-Schnittstelle, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot. Kein Commit.

## 30.11.2026 · Eins bis Sechzehn auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/eins-bis-sechzehn.html` hat mit `eins-bis-sechzehn-2.0.js` ein eigenes 2.0-Global (`window.EinsBisSechzehn`, `version: "2.0.0"`). Aktionen: `wurf`, `bilden` mit `{zahl}`, `neu`, `zurueck`; Ereignisse: `eins-bis-sechzehn:bereit|pausiert|weiter|ende`. Der gemeinsame Rahmen liefert dafür zusätzlich `feld`, `rueck`, `gesucht` und `formeln`; die übrigen Würfelspiele bleiben unverändert. Lokal spielen 1–6 Menschen; Online bleibt die alte Würfelbrücke. Die alte Seite und das Regelmodul liegen unter `sicherung/2026-11-30-eins-bis-sechzehn-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` für Rahmen und Adapter; API-Vertrag und Fehlercodes (`spielerzahl-muss-1-bis-6-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`, `daten-muessen-objekt-sein`, `unbekannte-aktion`, `zahl-muss-ganzzahl-sein`, `zahl-nicht-erlaubt`), eingefrorenes API, Kopien; eine volle Solo-Partie über 230 Aktionen bis vorwärts und rückwärts alle 16 Zahlen (`tick: 232`, genau ein `eins-bis-sechzehn:ende`); eine ungültige Zahl ließ `tick` und Auswahl unverändert; Start mit 1, 2 und 6 Spielern; sichtbarer Startknopf und Formel-Knopf (`4 − 3 = 1`) im Spielfeld; Pause blockierte den Wurf, Resume setzte fort; `neu` und `stop` kehrten zurück; drei Stile, Buben geprüft (`data-stil="buben"`, `--bg #04070b`, heller Text). Start 390 × 844 625 px, Spiel mit 6 Spielern 933 px; 320 × 568 Start 816 px, Zweierpartie 946 px, Sechserpartie 1207 px, jeweils ohne Querscrollen (vertikal scrollbar); 1280 × 800 ohne Querscrollen, Sechserpartie 854 px hoch.

**Prüfungen/Grenzen:** `node --check` grün. Nicht geprüft: eine volle Zweierpartie (nur Solo vollständig), Online über die 2.0-Schnittstelle, ein Pause-Knopf in der Oberfläche und eine visuelle Abnahme per Screenshot. Kein Commit.

## 30.11.2026 · Der Turm auf Schnittstelle 2.0

**Neu:** `spiele/wuerfelspiele/der-turm.html` hat mit `der-turm-2.0.js` ein eigenes 2.0-Global (`window.DerTurm`, `version: "2.0.0"`) bekommen. Der gemeinsame Würfelrahmen `rahmen.js` stellt dafür einen kleinen generischen Haken bereit (Start mit Namen, Pause/Resume, Zustand, Aktionen, Startbildschirm, Ereignisse); die übrigen sieben Würfelspiele bleiben ohne eigenes 2.0-Global und unverändert bedienbar. Aktionen: `wurf`, `neu`, `zurueck`; Ereignisse: `der-turm:bereit|pausiert|weiter|ende`. Der Turm bleibt lokal für 2–6 Menschen am Gerät (Stichzahl, gemeinsamer Turm aus drei Steinen je Spieler, Treffer nehmen Steine, bei leerem Turm weitergeben, Sieg bei null Steinen und leerem Turm). Online bleibt die alte Würfelbrücke `/api/wuerfel`; sie ist nicht Teil der 2.0-Schnittstelle. Die alte Seite und der alte Rahmen liegen unter `sicherung/2026-11-30-der-turm-vor-2.0/` (nicht mehr vorhanden).

**Lokal gemessen (Chromium):** `node --check` für `rahmen.js` und `der-turm-2.0.js`; API-Vertrag inklusive `whenReady`, eingefrorenem `window.DerTurm`, unabhängigen Kopien und Fehlercodes (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`, `spielerzahl-muss-2-bis-6-sein`, `unbekannter-modus`, `spiel-laeuft`, `spiel-laeuft-nicht`, `daten-muessen-objekt-sein`, `unbekannte-aktion`); Start über API und sichtbaren Knopf, Startbildschirm mit 2 und 6 Plätzen; eine volle Zweierpartie mit 65 Würfen und `tick: 65` bis zum Sieg von Anna, genau ein `der-turm:ende`; Pause blockierte den Wurf, Resume setzte fort; `neu`, `stop` und „Neu aufstellen“ kehrten sauber zum Startbildschirm zurück; Pause-/Weiter-Ereignisse je einmal; alle drei Stile über `TGStil`. Start 390 × 844 (401 px) und Spiel 390 × 844 (607 px) ohne Querscrollen; 320 × 568 mit vertikalem Scrollen (Start 611 px, Spiel 834 px), `scrollWidth` jeweils gleich der Fensterbreite. Die andere Würfelseite Rentmeister lud und startete unverändert.

**Prüfungen/Grenzen:** `node --check` grün; beide Ablagen byte-gleich. Nicht geprüft: Online über die 2.0-Schnittstelle (die alte Brücke bleibt), ein Pause-Knopf in der Oberfläche, eine volle Partie mit 3–6 Menschen und eine visuelle Abnahme per Screenshot. Kein Commit.

## 30.11.2026 · Lügen Mäxchen auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/maexchen/maexchen.html` ist mit eigener `maexchen.css` und `maexchen.js` auf die Schnittstelle 2.0 umgestellt (`window.Maexchen`, `version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (Lotte/Emil, Leicht/Mittel/Schwer) und „Am Gerät“ (2–6 Menschen mit Übergabeschirm), dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (3 € Startgeld, zwei Würfel, Ansage, Lüge oder Wahrheit, Aufdecken, 1 € Strafe, Ausscheiden bei 0 €, neue Runde beim Verlierer, Rangfolge Mäxchen > Pasch > Augenzahl) und die Bots liegen im Spiel; Online bleibt `/api/maexchen` die Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über `aktion("stand")` und meldet Absichten als `maexchen:create|beitreten|bereit|start|roll|ansage|aufdecken|reset`. Die alte Inline-Seite mit bloßem Connector-Hinweis liegt unter `sicherung/2026-11-30-maexchen-vor-2.0/maexchen.html`.

**Lokal gemessen (Chromium):** `node --check`; 70 HTML-IDs ohne Doppelung, alle 62 JS-ID-Verweise vorhanden; vollständige API inklusive `whenReady`, eingefrorenem `window.Maexchen`, unabhängigen Kopien und Fehlercodes (u. a. `unbekanntes-feld`, `unbekannter-modus`, `spielerzahl-muss-2-bis-6-sein`, `pause/resume` ohne Partie), Zustand nach Fehlern unverändert, Stil-only; Direktstart; Bot Leicht/Mittel/Schwer (Wurf und Ansage, Pause hielt `tick` 2, Resume → 3); 2, 3 und 6 Menschen am Gerät mit Übergabeschirm, Wurf vor Übergabe → `nicht-am-zug`; eine volle Zweierpartie bis Sieger Ben (Endstand `[0,3]`, genau ein `maexchen:ende`); Pause/Resume/Stop; alle drei Stile. Start 320×568 (503 px), 390×844 (776 px), 844×390 (308 px) und 1280×800 (705 px); Spiel mit sechs Spielern bei 390 px 776 px und bei 1280 px 705 px, ohne Querscrollen; bei 320 px 788 px hoch mit vertikalem Scrollen, ohne Querscrollen.

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):** Raum `TG-HALLE`, Spiel `TG-D72D`, Tisch eröffnen, Beitritt, beide Bereit, Start, Wurf mit nur eigenem Würfelblick, Ansage 5-4, Gegenansage 6-1, Aufdecken mit erkannter Lüge und 1 € Strafe, Runden 2 und 3, Ausscheiden bei 0 €, Sieger-Overlay, „Neue Partie“ zurück in die Lobby, Reload und Wiederverbindung mit erhaltenem Sitz und Stand (Runde 2, 2 €, offenes Reveal); **0 `/api/`-Aufrufe im Spielrahmen**. Die beiden Sitzungen spielten unterschiedliche Stile (`buben` und `normal`).

**Prüfungen/Grenzen:** `node --check` grün; beide Ablagen byte-gleich; beide Connector-Kopien md5-gleich. Im versteckten Testtab drosselte der Browser den 1-s-Takt; der Stand wurde für die Prüfung manuell über `refreshMaexchen` geholt. Nicht getestet: realer Netzwerkabbruch, Online mit 3–6 Menschen und eine visuelle Abnahme per Screenshot. `maexchen.go` und `bot_maexchen.go` blieben unverändert.

## 30.11.2026 · 31 Schwimmen auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/schwimmen/schwimmen.html` ist mit eigener `schwimmen.css` und `schwimmen.js` auf die Schnittstelle 2.0 umgestellt (`window.Schwimmen`, `version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (ein Computer, Leicht/Mittel/Schwer) und „Am Gerät“ (2–9 Menschen mit Übergabeschirm), dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (32 Karten, drei Karten je Spieler, Tausch mit dem Tisch, Schieben, Klopfen, Klopfrunde, drei gleiche Werte 30½, Asse 11, B/D/K 10, Feuer aus drei Assen, niedrigste Punktzahl verliert ein Leben, drei Leben) und der Bot liegen im Spiel; Online bleibt `/api/schwimmen` die Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über `aktion("stand")` und meldet Absichten als `schwimmen:create|beitreten|bereit|start|swap|swapall|pass|knock|next|reset`. Die alte Inline-Seite und beide alten Connector-Kopien liegen unter `sicherung/2026-11-30-schwimmen-vor-2.0/`.

**Lokal gemessen (Chromium):** `node --check`; 56 HTML-IDs ohne Doppelung, alle 45 JS-ID-Verweise vorhanden; vollständige API inklusive `whenReady`, Fehlercodes und Kopien; Direktstart; Bot Leicht/Mittel/Schwer; 2, 3 und 9 Menschen am Gerät mit Übergabeschirm; Klopfrunde und Rundenwertung; Feuer aus drei Assen mit kontrolliertem Blatt; eine vollständige Partie bis zum Sieger; Ende/Reset; Pause/Resume (Bot-Timer hielt `tick` 1, Resume → 2) und Stop; alle drei Stile; Start 320×568, 390×844 und 1280×800; Spiel mit neun Spielern bei 390 px exakt 844 px hoch, ohne Querscrollen.

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):** Raum `TG-HALLE`, Spiel `TG-02C3`, Tisch eröffnen, Beitritt, beide Bereit, Start, Handkarten, Schieben, Tausch, Rundenwertung, nächste Runde, Reload und Wiederverbindung mit gleichem Sitz und Stand; **0 `/api/`-Aufrufe im Spielrahmen**. Dabei behoben: `emit` verschickte Ereignisse nur auf `document`; der Connector lauscht am Fenster, deshalb läuft die Brücke jetzt über `window.dispatchEvent`. Außerdem geben `zustand()` und `aktion("stand")` Karten und Sitze nur noch als Kopien heraus.

**Prüfungen/Grenzen:** `node --check` grün; beide Ablagen byte-gleich; beide Connector-Kopien md5-gleich (`473a5f00…`). Nicht getestet: realer Netzwerkabbruch, eine vollständige Online-Partie bis `ende`/`reset`, Online mit 3–9 Menschen und eine visuelle Abnahme per Screenshot. `schwimmen.go` und `bot_schwimmen.go` blieben unverändert.

## 30.11.2026 · 17 und 4 auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/siebzehn/siebzehn.html` ist mit eigener `siebzehn.css` und `siebzehn.js` auf die Schnittstelle 2.0 umgestellt (`window.Siebzehn`, `version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (zwei Computer, Leicht/Mittel/Schwer) und „Am Gerät“ (2–6 Menschen), dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (10,00 € Kasse, 10-Cent-Schritte, Bank mindestens 1,00 €, Banco, Gleichstand für die Bank, Blackjack 2:1 gedeckelt, Feuer, Bankwechsel) und die Bots liegen im Spiel; Online bleibt `/api/siebzehn` die Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über `aktion("stand")` und meldet Absichten als `siebzehn:create|beitreten|bereit|start|bank|setzen|banco|geben|ziehen|halten|naechste|abgeben|reset`. Die alte Fassung liegt unter `sicherung/2026-11-30-siebzehn-vor-2.0/siebzehn.html`.

**Lokal gemessen (Chromium):** `node --check`; 47 HTML-IDs ohne Doppelung, alle 38 JS-ID-Verweise vorhanden; vollständige API inklusive `whenReady`, Fehlercodes und Kopien; Direktstart; drei Bot-Stufen (Bank 1,00/1,00/2,50 €, Bot-Sätze 0,50/0,30/0,10 €); 2–6 Menschen; eine vollständige Hotseat-Partie (2.627 Runden, 9.333 Aktionen, Endstand 0,00 € : 15,60 €) bis `ende` und `reset`; Banco 100; Feuer dreimal; Bankabgabe; Pause/Resume/Stop; alle drei Stile; Start 320 × 568, 390 × 844 und 1280 × 800; Tisch mit sechs Spielern bei 320 px ohne Querscrollen.

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):** Raum `TG-HALLE`, Tisch eröffnen, Beitritt, beide Bereit, Start, Bank 5,00 €, Satz 0,10 €, Geben, Ziehen/Halten, Bank zieht auf 17 und rechnet ab, Runde 2, Bankübergabe, Connector-Stil `maedchen`, Reload und „Fortsetzen“ mit vollständigem Stand (Runde 2, Karten, Einsätze, Bank); **0 `/api/`-Aufrufe im Spielrahmen**. Dabei behoben: Der generische Connector-Knopf „Fortsetzen“ öffnete 17 und 4 ohne `modus=online` und zeigte den Startbildschirm; er schließt 17 und 4 jetzt wie Mau Mau und Poker ausdrücklich online.

**Prüfungen/Grenzen:** `node --check` für Spiel, Spieldaten und beide Connector-Skriptblöcke; beide Connector-Kopien byte-gleich und mit LF-Zeilenenden. Nicht getestet: realer Netzwerkabbruch, eine vollständige Online-Partie bis `ende`/`reset` und eine visuelle Abnahme per Screenshot. `siebzehn.go` und `bot_siebzehn.go` blieben unverändert.

## 30.11.2026 · Sechsundsechzig auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/sechsundsechzig/sechsundsechzig.html` ist mit eigener `sechsundsechzig.css` und `sechsundsechzig.js` auf die Schnittstelle 2.0 umgestellt (`window.Sechsundsechzig`, `version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (Leicht/Mittel/Schwer) und „Am Gerät“ (zwei Menschen mit Übergabeschirm), dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (24 Karten, 12er-Talon mit offener Trumpfkarte, Ansagen, Sperren, 66 melden, letzter Stich +10, Bummerl) und die Bots liegen im Spiel; Online bleibt `/api/sechsundsechzig` die Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über `aktion("stand")` und meldet Absichten als `sechsundsechzig:create|beitreten|bereit|start|spielen|heiraten|sperren|melden|naechste|reset`. Die alte Fassung liegt unter `sicherung/2026-11-30-sechsundsechzig-vor-2.0/sechsundsechzig.html`.

**Lokal gemessen (Chromium):** `node --check`, 44 HTML-IDs ohne Doppelung und alle 37 JS-ID-Verweise vorhanden, vollständige API inklusive `whenReady` und Fehlercodes, Direktstart, drei Bot-Stufen, eine vollständige Hotseat-Partie (11 Runden, 264 Kartenzüge, 218 Übergaben, Endstand 0:2), eine Einzelrunde (75:55, `grund:"letzter"`), gültiges 66-Melden mit 69 Augen, falsches Melden mit 0 Augen, Sperren, Ansage, Pause/Resume/Stop und alle drei Stile. Start 390 × 844 ohne Querscrollen; Spiel 390 × 844 ohne Querscrollen (Karten 48 × 68, Startkarte 354 × 470, Atkinson Hyperlegible geladen).

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):** Raum `TG-HALLE`, Spiel `TG-9DDB`, Eröffnen, Beitritt, beide Bereit, Start, Karten ausspielen, Stich, Ansage „Karo +20“, Talon zudrehen, Reload/Wiederverbindung mit erhaltenem Stand, eine volle Runde über 17 Serverzüge bis 79:71 (`grund:"letzter"`) und „Nächste Runde“ mit Geberwechsel; beide Rahmen zeigten den Stand. **Kein `/api/`-Aufruf im Spielrahmen**, sondern nur die Connector-Brücke.

**Prüfungen/Grenzen:** `node --check` grün; beide Connector-Kopien byte-gleich und mit LF-Zeilenenden. Nicht getestet: realer Netzwerkabbruch, eine vollständige Online-Partie bis zum Matchende mit „Neue Partie“ (`reset`), Online-Melden über den sichtbaren Knopf und eine visuelle Abnahme per Screenshot. `sechsundsechzig.go` und `bot_sechsundsechzig.go` blieben unverändert.

## 30.11.2026 · Poker auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/poker/poker.html` ist mit eigener `poker.css`
und `poker.js` auf die Schnittstelle 2.0 umgestellt (`window.Poker`,
`version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (1–5 Bots,
Leicht/Mittel/Schwer) und „Am Gerät“ (2–6 Menschen mit Übergabeschirm),
dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (1000
Chips, Blinds 10/20 ct, 10-ct-Schritte, Flop/Turn/River, Seitenpötze,
Showdown) und die Bots liegen im Spiel; Online bleibt `/api/poker` die
Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über
`aktion("stand")` und meldet Absichten als
`poker:create|beitreten|bereit|start|fold|check|call|raise|allin|naechste|reset`.
Die Connector-Brücke in beiden Kopien reiht Aktionen ein, hält den Online-Stand
bei Polls stabil und startet ihren Takt erst nach `pokerBrueckeAn()`.

**Lokal gemessen (Chromium):** `node --check`, HTML-IDs ohne Doppelung,
vollständige API und Fehlercodes (u. a. `spielerzahl-muss-2-bis-6-sein`,
unbekannter Modus/Stufe, Stil-only, Zustand nach fehlerhaftem Start
unverändert), `whenReady`, eingefrorenes API-Objekt, Direktstart,
Computer-Leicht/Mittel/Schwer je eine Hand, eine volle 6er-Bot-Partie über
180 Hände und 1688 Aktionen bis zum Sieger Computer 4 (6000 Chips erhalten),
eine 4-Menschen-Hotseat-Runde mit Übergaben, eine volle Zweierpartie bis
`ende` und `reset` (59 Aktionen, 2000:0), Pause/Resume/Stop und alle drei
Stile. Start 320 × 568 und 390 × 844 ohne Scrollen; Desktop 1280 × 800 exakt
im Viewport; Spiel 320/390/1280 px ohne Querscrollen.

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):** Raum
`TG-HALLE`, Spiel `TG-5469`, Eröffnen, Beitritt, beide Bereit, Start,
Call/Raise/Check/Fold, Showdown, „Nächste Hand“, Pause/Resume, Reload des
ersten Clients mit eigenem Blatt und vollständigem Stand, Connector-Stilwechsel
`maedchen`/`buben`/`klassisch`; **0 `/api/`-Aufrufe im Spielrahmen** und der
Fehlertext „Du bist nicht an der Reihe.“ sichtbar.

**Prüfungen/Grenzen:** `node --check` für `poker.js` und beide
Connector-Skriptblöcke; `go test -run 'Poker' ./...` grün (3,783 s). Nicht
getestet: realer Netzwerkabbruch, eine vollständige Online-Partie bis
`ende`/`reset`, Online mit 3–6 Menschen und eine visuelle Abnahme per
Screenshot. `poker.go` und `bot_poker.go` blieben unverändert. Die alte
Online-Fassung liegt unter `sicherung/2026-11-30-poker-vor-2.0/poker.html`.

---

## 30.11.2026 · Mau Mau auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/maumau/maumau.html` ist mit eigener
`maumau.css` und `maumau.js` auf die Schnittstelle 2.0 umgestellt
(`window.MauMau`, `version: "2.0.0"`). Der Startbildschirm bietet „Gegen
Computer“ (1–3 Bots, Leicht/Mittel/Schwer) und „Am Gerät“ (2–4 Menschen),
dazu die drei Stile `normal`, `maedchen` und `buben`. Die Regeln (7/8
aussetzen, Bube mit Wunschfarbe, Ass als 8, MAU/Erwischt, Sieg bei leerer
Hand) und die Bots liegen im Spiel; Online bleibt `/api/maumau` die
Regelquelle. Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über
`aktion("stand")` und meldet Absichten als
`maumau:create|beitreten|bereit|start|ziehen|legen|behalten|farbe|mau|erwischen`.
Die Brücke hält den Zug nach der vorletzten Karte bis MAU/Erwischt an, reiht
schnelle Aktionen ein und startet ihren Takt auch, bevor die Spiel-API
geladen ist.

**Lokal gemessen (Chromium):** `node --check`, vollständige API und
Fehlercodes, `whenReady`, Direktstart, Computer Leicht/Mittel/Schwer mit 2
und 3 Spielern, eine volle Bot-Partie (Sieg Du, 31 `tick`), 2–4 Menschen am
Gerät mit 28 Übergaben und Sieger Spieler 2, 7-Effekt, Bube/Wunschfarbe,
MAU ohne Strafe, Erwischt mit zwei Strafkarten, Pause/Resume/Stop und alle
drei Stile. Startseite 320 × 568 ohne Scrollen (Startknopf sichtbar,
`scrollWidth` 320), Spiel 390 × 844 ohne Überlauf; bei 320 × 568 scrollt der
Spieltisch 714 px hoch (kein Querscrollen).

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):**
Raum `TG-HALLE`, Eröffnen, Beitritt, Bereit, Start, echter Kartenzug,
Zugwechsel 0 → 1, Reload des Gasts und „Fortsetzen“ mit vollständigem Stand
(5 Karten, Zug 0). Die automatische Aktualisierung im versteckten Testtab
war wegen der Timer-Drosselung des Browsers nicht messbar; mit manuellem
Abruf kam der neue Stand sofort. Nicht getestet: realer Netzwerkabbruch,
Online mit 3–4 Menschen, eine vollständige Online-Runde bis zum Ende und
eine visuelle Abnahme per Screenshot. `maumau.go` und `bot_maumau.go`
blieben unverändert.

---

## 30.11.2026 · Cabo auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/cabo/cabo.html` ist mit eigener `cabo.css` und
`cabo.js` auf die Schnittstelle 2.0 umgestellt (`window.Cabo`,
`version: "2.0.0"`). Der Startbildschirm bietet „Gegen Computer“ (1–3 Bots,
Leicht/Mittel/Schwer) und „Am Gerät“ (2–4 Menschen), dazu die drei Stile
`normal`, `maedchen` und `buben`. Die Regeln (vier Karten, zwei Startblicke,
7/8 anschauen, 9/10 spähen, 11/12 tauschen, Sätze, Cabo, Kamikaze, 101
Punkte) und die Bots liegen im Spiel; Online blieb damals `/api/cabo` die
Regelquelle (am 10.12.2026 entfernt). Der Rahmen ruft selbst kein `/api/` auf, bekommt den Stand über
`aktion("stand")` und meldet Absichten als
`cabo:create|beitreten|bereit|start|anschauen|nehmen|ziehen|legen|abwerfen|peek|spy|swap|satz|cabo|naechste|reset`.
Die Brücke reiht schnelle Aktionen ein, statt sie zu verwerfen, und setzt den
Online-Stand nicht bei jedem Abruf zurück.

**Lokal gemessen (Chromium):** API-Vertrag, Fehlercodes (auch
`unbekannte-aktion`), eingefrorenes API-Objekt, `whenReady`, Direktstart,
Computer Leicht/Mittel/Schwer mit 2 und 3 Spielern, 2 und 4 Menschen am
Gerät, Startblicke mit Sitzwechsel (Anna → Ben), Ziehen/Abwerfen, eine volle
Runde bis zur Wertung und „Neue Partie“, Pause/Resume/Stop mit korrektem
Knopftext, alle drei Stile (auch Stil-only) und 320/1280 px ohne
Querscrollen. `zustand()` und `einstellungen()` liefern Kopien.

**Online gemessen (zwei echte Browser-Sitzungen, lokaler Connector):**
Raum `TG-HALLE`, Eröffnen, Beitritt, beide Bereit, Start, zwei Startblicke je
Spieler, Ziehen und Abwerfen, Zugwechsel 0 → 1, Pause/Resume im Rahmen,
Reload des Gasts mit Wiederherstellung von Runde, Zug und den eigenen zwei
bekannten Karten; **0 `/api/`-Aufrufe im Spielrahmen**.

**Prüfungen/Grenzen:** `node --check` für `cabo.js` und beide
Connector-Skriptblöcke, HTML ohne doppelte IDs. Nicht getestet: realer
Netzwerkabbruch, eine vollständige Online-Runde bis Wertung/Ende, Online mit
3–4 Menschen und eine visuelle Abnahme per Screenshot. `cabo.go` blieb damals
unverändert (heute entfernt).

---

## 29.11.2026 · Baccara auf Schnittstelle 2.0

**Neu:** `spiele/kartenspiele/baccara/baccara.html` ist mit eigener
`baccara.css` und `baccara.js` auf die Schnittstelle 2.0 umgestellt
(`window.Baccara`, `version: "2.0.0"`). Der Startbildschirm bietet
„Gegen Computer“ (ein Bot, drei Stufen) und „Am Gerät“ (2–6 Menschen),
dazu die drei Stile `normal`, `maedchen`, `buben`. Die Regeln, die Bank,
die Ponte-Entscheidung und der Bot liegen im Spiel; Online bleibt
`/api/baccara` die Regelquelle. Der Rahmen ruft selbst kein `/api/` auf,
bekommt den Stand über `aktion("stand")` und meldet Absichten als
`baccara:create|beitreten|bereit|start|bank|setzen|banco|geben|karte|stehen|naechste|abgeben|reset`.

**Lokal gemessen (Chromium):** API-Vertrag und Fehlerfälle, eingefrorenes
API-Objekt, `whenReady`, Direktstart, Computer Leicht/Mittel/Schwer
(Bank 1,00/1,50/2,50 €), 2 und 6 Menschen, eine vollständige Partie über
27 Runden mit Sieger Bert und genau einem `baccara:ende`, Pause/Resume/Stop,
drei Stile und 320/390/1280 px ohne Querscrollen. Der lokale Start über den
Connector bleibt im Startmenü (`online:false`, `modus:menue`), auch wenn im
Raum eine fremde Online-Partie liegt.

**Online gemessen (zwei echte Browser-Sitzungen):** Raum `TG-HALLE`, Partie
`TG-A51A`; Eröffnen, Beitritt, beide Bereit, Start, Bank 500, Einsatz 100,
Karten geben, Abrechnung, Runde 2 mit Bank 600 und Einsatz 200, Bankwechsel,
Runde 3/4, Spielende (Host 4,00 €, Gast 0,00 €), „Neue Partie“ → `invited`,
Reload beider Tabs mit identischem Stand; **0 `/api/`-Aufrufe im Spielrahmen**.

**Prüfungen/Grenzen:** `node --check` für `baccara.js` und beide
Connector-Skriptblöcke 0 Fehler; HTML ohne doppelte IDs. Nicht getestet:
realer Netzwerkabbruch (nur lokaler Connector), Online-Runde mit 3–6
Menschen und eine visuelle Abnahme per Screenshot. Keine Änderung an
`baccara.go` oder `bot_baccara.go`.

## 29.11.2026 · Ship Captain Crew auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/shipcrew/shipcrew.html` nutzt jetzt
`shipcrew.js` mit einem eigenen `window.ShipCaptainCrew` (`2.0.0`). Die alte
Inline-Fernbedienung und `token.js` sind entfernt; die Seite startet ohne
Connector. Der Startbildschirm bietet Computergegner (1–5 Bots, drei Stufen)
oder 2–6 Menschen am Gerät, 1/3/5/10 Runden und die drei Stile `normal`,
`maedchen`, `buben`. Die Regeln (Schiff 6, Kapitän 5, Maat 4, drei Würfe,
Ladungssumme) liegen lokal; Online bleibt `/api/shipcrew` die Regelquelle.
Der Connector schiebt den Stand über `aktion("stand")` hinein, das Spiel
meldet Würfe, Sicherungen, Bestätigungen und Lobby-Absichten als
`shipcaptaincrew:*`-Ereignisse. Pause/Resume/Stop funktionieren lokal; die
Online-Pause hält nur die lokale Anzeige an, weil der Server keinen Pausenknopf
kennt.

**Lokal gemessen (headless Chromium):** Drei Runden mit einem Menschen und
zwei Bots liefen bis zum Ende (18 Aktionen, `tick` 23, Endstand 1:0:2, genau ein
`shipcaptaincrew:ende` mit `verloren`); danach war der Startbildschirm wieder
da. Ein gezielter Lauf mit Schiff/Kapitän/Maat nach zwei Würfen und Ladung 2
endete 2:0 mit genau einem `shipcaptaincrew:ende` und `grund:"gewonnen"`.
Pause hielt `tick` bei 1 über 1,8 s, Resume setzte fort; drei Menschen am
Gerät starteten und würfelten über die sichtbaren Knöpfe. API-Fehlerfälle:
Start ohne Objekt, unbekannte Felder/Stufe/Runden/Modus, Aktionen ohne Partie
und ungültige Datentypen wurden abgelehnt; `zustand()` liefert Kopien.

**Online gemessen (zwei echte Browser-Kontexte):** Raum `TG-HALLE`, Partie
eröffnet/beigetreten, beide Rahmen zeigten `invited` mit zwei Plätzen; Start
über den Rahmen, beide Spieler würfelten und beendeten die Runde. Beide
Rahmen hatten danach `finished`, je genau ein Ende-Ereignis, **0 `/api/`-Aufrufe
im Spielrahmen**; Neustart setzte beide auf `invited`, Reload von B blieb
online mit zwei Plätzen. Die Online-Pause blieb lokal (`tick` 0, B aktiv);
beim ersten Lauf erzeugte das Resume-Ereignis `weiter` einen 409, weil der
Connector es als Serveraktion sandte. Der Connector prüft jetzt den Status
`runde` und sendet `weiter` nur aus der Rundenübersicht. Danach: keine Seiten-
oder Konsolenfehler.

**Prüfungen:** `node --check` für `shipcrew.js` 0 Fehler, `go vet ./...` und
`go test -run Shipcrew ./...` in beiden Connector-Fassungen PASS (Serverregeln
unverändert). Grenze: headless Chromium, kein echtes Handy; `go test -race`
bleibt ohne CGO/gcc nicht möglich. Kein Commit, keine Veröffentlichung.

## 29.11.2026 · Kniffel-Nachprüfung: harte Regeln, Pause und Online-Ende

**Server gehärtet:** `score` übernimmt keinen frei gesetzten Punktwert mehr;
allein `0` ist als ausdrückliches Streichen erlaubt, alles andere antwortet mit
400. Der erste Wurf ignoriert ein mitgeschicktes `kept` und würfelt immer alle
fünf Würfel – vorher konnten fünf `true`-Werte fünf Nullwürfel einfrieren. Zwei
Regressionstests in `kniffel_regel_test.go` decken beides ab.

**Client aufgeräumt:** Die toten Felder `S.modus` und `S.dialogOffen` sind weg,
die doppelte Bot-Planung nach einem Eintrag ebenfalls. Ein neuer Online-Stand
setzt `onlineEnde` zurück; `kniffelWarten` löscht einen alten Rahmenstand, wenn
der Server keine Partie mehr kennt. Nach dem Schließen des Ergebnisdialogs
bleibt oben „Neu“ sichtbar, sodass eine neue Runde erreichbar ist.

**Lokal gemessen (headless Chromium, echte 2.0-API):** Volle Partie gegen einen
Bot bis **13/13 Feldern**, Endstand **111 : 173**, `tick` 76, genau ein
`kniffel:ende`, Ergebnisdialog, 0 Seitenfehler. Pause während des Bot-Zugs:
`tick` blieb **3** über 1,8 s, nach Resume lief es auf **6** und der Bot trug ein.

**Online gemessen (zwei getrennte Browser-Kontexte):** Start `TG-7B15`, Anna
und Ben aktiv; A würfelte und trug ein (12), Zug 0 → 1; B lud den Rahmen neu
und blieb online bei `current:1`; Pause war lokal `true`, nach Weiter `false`;
B trug 15 ein, Zug zurück auf 0. **0 `/api/`-Aufrufe** im Spielrahmen, keine
Seitenfehler. Der Ergebnisdialog zeigt nach dem Schließen den „Neu“-Knopf.

**Prüfungen:** `node --check` 0 Fehler, Connector-Inline-Skripte 2/2 gültig,
`go vet ./...` in beiden Connector-Fassungen 0, `go test -run Kniffel ./...` in
beiden Fassungen PASS. Kein Commit, keine Veröffentlichung. Grenze: die Tests
liefen headless, nicht auf einem echten Handy; `go test -race` bleibt ohne
CGO/gcc nicht möglich.

## 29.11.2026 · Kniffel auf Schnittstelle 2.0

**Neu:** `spiele/brettspiele/kniffel/kniffel.html` ist mit eigener
`css/kniffel.css` und `js/kniffel.js` auf die Schnittstelle 2.0 umgestellt
(`window.Kniffel`, `version: "2.0.0"`). Der Startbildschirm bietet 1–3 lokale
Bots in drei Stufen, 2–6 Menschen am Gerät und Online über den Connector; die
drei Stilansichten `normal`, `maedchen` und `buben` haben einen eigenen
Speicher (`kniffel-stil`) und übernehmen ohne eigene Wahl den zentralen Stil.
Der Server bleibt die Regelquelle: Die Seite ruft selbst kein `/api/` auf,
sondern meldet Würfe, Einträge, Neustart, Beitritt, Bereitschaft und Start als
`kniffel:*`-Ereignisse; der Connector schiebt den Stand mit `aktion("stand")`
zurück.

**Geprüft lokal (Chromium, 29.11.2026):** API eingefroren, `whenReady` grün,
falsche Modi/Felder und Pause ohne Partie abgelehnt; 1–3 Bots und 2–6 Menschen
gestartet; Halten, Würfeln und Eintragen ausgeführt; Pause/Resume/Stop und
Stil-only ohne Fehler. Eine volle Partie gegen einen Bot lief bis 13/13
Feldern (118 : 103, `tick` 61), genau ein `kniffel:ende`, Ergebnisdialog
vorhanden. Startseite und Spieltisch passen bei 320 × 568 und 1280 × 800 ohne
horizontalen oder vertikalen Überlauf.

**Geprüft online (zwei echte Browser-Kontexte im selben Raum):** Die Brücke
übernahm den Serverstand, Anna und Ben würfelten und trugen ein (23 bzw. 19);
der Zug wechselte 0 → 1 → 0. Die volle 13-Runden-Partie wurde mit einem
Browser-Client und dem zweiten Teilnehmer über die Server-API bis zum Ende
gespielt (115 : 111, ein Ende-Ereignis, Ergebnisdialog); Neustart, Bereit und
Start wurden anschließend über die Rahmen-Ereignisse ausgelöst. Der
Spielrahmen machte **0 `/api/`-Aufrufe**.

**Behoben:** Der Bot blieb nach dem ersten menschlichen Eintrag stehen, weil
`eintragenIntern` den nächsten Zug nicht plante; `planBot()` läuft jetzt nach
dem Zugwechsel. `uebernehmen` setzt bei einem neuen Serverstand auch die
`marke`; die Connector-Zuhörer hängen jetzt am Dokument statt am Fenster,
damit ein Rahmen-Reload die Brücke nicht verliert.

**Grenzen:** `go test -race` ist weiterhin nicht möglich (CGO/gcc fehlt). Das
Layout wurde über DOM-Maße und Scrollgrenzen geprüft, nicht per Screenshot
beurteilt. Die Online-Vollpartie lief mit einem Browser plus API-Gegenprobe;
die zwei Browser deckten den laufenden Zugwechsel ab. Kein Commit, keine
Veröffentlichung.

## 28.11.2026 · Online-Prüfung Risiko, UNO, Skyjo: drei Einzelursachen

**Risiko:** Ein verspäteter Abgleich konnte einen bestätigten Zug auf den alten
Stand zurücksetzen; der Client hatte keine Standsnummer. `risiko-fern.js`
verwirft jetzt ältere `version`-Stände, bricht hängende Rufe nach 8 s ab und
`risiko_raum.go` speichert auch einen teilweise ausgeführten Sammelzug. Im
UI-Test setzte der Host 3 + „Rest hierher“ (43 Armeen), der Gast 40; danach
`verstaerken`, Pool 8; Aufgeben bestätigt mit dem zweiten Klick und beendet.

**UNO:** Der gemeldete Block nach dem Ziehen war lokal nicht reproduzierbar.
14 echte Züge über die Oberfläche (Ziehen, Passen, passende Karte legen)
wechselten den Zug korrekt; keine Änderung an der Zuglogik.

**Skyjo:** „Start“ ließ sich mit nur einem Tischplatz drücken und füllte den
zweiten Platz mit einem Bot; ein danach beitretender Gast sah keine Karten.
Der Connector verlangt jetzt zwei Tischplätze, „Start mit Bots“ bleibt der
ausdrückliche Solo-Weg; `skyjo.html` zeigt ohne eigenen Platz keine fremden
Karten mehr. Geprüft: 12 Karten je Spieler, Aufdecken, Ziehen/Abwerfen/Aufdecken,
Zugwechsel und vollständiges Neuladen mit erneutem Öffnen.

**Live nach dem Push `dabd912`:** `risiko-fern.js` 18007 B und `skyjo.html`
80251 B sind md5-gleich zur lokalen Fassung; `/connector` enthält den neuen
Skyjo-Starttext. Zwei Browser im frischen privaten Live-Raum: Skyjo je 12
Karten, UNO nach `ready` Start und 7 Handkarten, Risiko Start `active` /
`aufstellen`. Details und Grenzen: `spiele/ONLINE-FEHLER-2026-11-28.md`.

## 28.11.2026 · Architektur-Audit: Mensch-ärgere-dich-nicht ohne freien Browserstand

**Ursache:** `/api/maensync` war ein generischer Vollstand-Relay. Der Browser
schickte Figuren, Würfel und Sieg als fertigen Stand; der Server prüfte nur
Sitz, Zugrecht und Version. Online-Bots waren deshalb gesperrt. Das war der
letzte große Verstoß gegen Abschnitt 3 der SPIELE-SCHNITTSTELLE 2.0.

**Neu:** `maen.go` führt die Partie serverseitig (Würfeln, Figuren, Schlagen,
Zielfelder, drei Fehlversuche, Sieg, Bots in drei Stufen). `/api/maensync`
nimmt nur noch `wurf` und `figur` an; `zug`/`stand` werden mit 400 abgewiesen.
`menschaerger-fern.js` schickt Absichten und lädt den bestätigten Stand;
`online-sync.js` ist jetzt ausschließlich die Labyrinth-Brücke. Der Connector
bietet für Mensch wieder „Computer hinzufügen/entfernen“ an.

**Geprüft:** `go vet ./...` 0; `go test -run Maen ./...` grün (Regeln,
Schlagen, Sechs, Fehlversuche, API-Ablehnung); Skyjo 2 Browser mit je 12
Karten; UNO 2 Browser mit Start und je 7 Karten; Risiko 2 Browser mit
serverseitigem `setzen` (3 → 4 Armeen); Mensch Chromium + Firefox mit 3 Sitzen
und Reload; Bot-Partie 76 Züge bis zum Sieg. Die vollständige `go test ./...`
Suite lief nach 295 s noch und wurde abgebrochen; offene Details und die
Dateiinventur stehen in `spiele/ARCHITEKTUR-AUDIT-2026-11-28.md`.

**Live nach dem Push (`trashygecko.onrender.com`):** `menschaerger-fern.js`
3936 B und die neue Seite 114786 B; Chromium + Firefox eröffneten einen
3er-Tisch, beide sahen dieselben drei Sitze und den Wechsel auf Spieler 2;
ein freier `stand` wurde live mit **400** abgewiesen. **Nicht geprüft:**
Skyjo mit geleertem Cache auf der Live-Adresse; Labyrinth behält bewusst den
Relay-Stand.

## 28.11.2026 · Admin-Befehl nach Umbenennung und Wiederholung

**Ursache:** `/admin admin` war auf dem lokalen Connector ein normales
Passwort-Raten gegen ein Zufallspasswort; die Zeile zeigte nur „Nicht
gesendet“, die wirkliche Ursache stand bloß in der Statuszeile. Ein
erfolgreicher Befehl legte eine Systemzeile **ohne** `msgId` an, deshalb blieb
die eigene Befehlzeile dauerhaft als „gesendet“ stehen und ein Wiederholen
konnte den Besitz erneut setzen.

**Behoben:** Lokal gilt wieder `admin`, sofern `TG_ADMIN_PASSWORT` nicht
 gesetzt ist; online bleibt es beim Zufallswert je Start (oder eigener
Umgebungsvariable). Der Server erkennt nur genau `/admin <Passwort>` (nicht
`/administrator`), prüft die `msgId` **vor** der Ausführung und schreibt sie in
die Systemzeile. Damit ist ein Wiederholungsversuch eine neue Übertragung,
aber keine zweite Admin-Zeile. Die Seite erkennt den Befehl, entfernt ihn nach
Erfolg sofort aus dem Ausgang, lädt die Admin-Rechte nach und zeigt bei einem
Fehler den Servertext direkt an der Zeile. Nach einer Umbenennung zieht das
Namensfeld den Server-Namen nach; Kennung und Token bleiben gleich.

**Geprüft (Chromium, Online-Fassung mit `TG_ADMIN_PASSWORT=admin`, drei
getrennte Browser-Kontexte, 21:02–21:03):** falsches Passwort → Zeile
„Nicht gesendet – Falsches Passwort für /Admin …“; A wird Admin (Befehl
verschwindet, Status „Admin-Status aktiviert.“); A benennt B um, B zeigt sofort
„ZweiterPC“; B wird per `/admin admin` Admin; dieselbe `msgId` ein zweites Mal
abgeschickt → HTTP 200, **2 → 2** Admin-Zeilen, Besitz unverändert; Reload von
B → gleiche ID, gleicher Token, Name „ZweiterPC“, weiter Admin. Offline senden
→ 2 POSTs, Zeile „Netzwerkfehler“; online „Erneut senden“ → 3. POST,
Admin-Status, keine doppelte Zeile. Lokal ohne Umgebungsvariable: `/admin
admin` wird angenommen; `Hallo Welt` und `/administrator ist ein Wort` bleiben
normale Nachrichten. `go vet ./...` und die gezielten Tests (`TestChat`,
`TestUmbenennen`, `TestModeration`, `TestZustand`) sind in beiden Fassungen
grün (je 0,2 s).

**Nicht geprüft:** echter zweiter PC/Handy, echter Render-Neustart mit
Zufallspasswort, vollständiges `go test ./...` (bekannt langsam). Kein Commit,
kein Deployment.

## 28.11.2026 · UNO: einfache Startseite, echte Bot- und Online-Tische

**Startseite neu geordnet:** Drei gleichwertige Modi stehen direkt zur Wahl:
**Einzelspieler** (Mensch gegen 1–3 Bots), **Lokales Spiel** (2–4 Menschen
am Gerät) und **Online** (gemeinsamer TrashyGecko-Connector). Der Hauptknopf
bleibt **SPIEL STARTEN**; darunter steht immer, was gerade startet. Die
Bot-Konfiguration ist keine Attrappe: Anzahl, Schwierigkeit und die
Spielerübersicht mit „DU“/„BOT“ werden beim Start tatsächlich verwendet.
Bot-Namen sind Nova, Rex und Mika.

**Online ohne zweite Raumverwaltung:** Die Seite erfindet keine eigenen
Räume. Im Connector erscheint der gemeinsame UNO-Tisch; außerhalb führt der
Online-Weg zum bestehenden `/connector`. Der Gastgeber ist nach dem Eröffnen
automatisch bereit, Gäste drücken BEREIT, danach startet nur der Gastgeber.
Ein Bot kann vor dem Start an einen offenen Tisch dazukommen. **Tisch
verlassen** und **Tisch auflösen** räumen den Tisch am Server ab; die
Startseite verwirft dabei ihren alten Online-Stand. Nach dem Verlassen eines
aktiven Zweiertischs bleibt kein toter Tisch zurück.

**Spieloberfläche:** Die neuen Karten und alle drei Stile bleiben unverändert.
Ergänzt wurden eine klare Handzeile („Du“ bzw. eigener Name, Karten/Punkte),
eine deutliche Auswahl-/Fokusmarkierung spielbarer Karten und im Rundendialog
neben „Nächste Runde“/„Neue Partie“ ein direkter Weg zur **Startseite**.
Spieleranzeige, Farbe, Richtung, Ziehen, Ablegen, Aktionskarten und
+4-Anfechtung laufen weiter über die bestehende Spiellogik.

**Geprüft (Chromium, lokaler Connector-Testserver 8806, frische Quelle):**
- **Einzelspieler, komplette Partie:** 1 Bot (leicht), **9 Runden** bis
  „Partie gewonnen“, Nova 585 : Du 6; „Neue Partie“ setzt auf Runde 1, beide
  0 Punkte und 7 Karten zurück. Dabei 172-mal gelegt, 23 Farbwahlen, 11
  UNO-Rufe, 79-mal gezogen, 52-mal gepasst und 8-mal eine +4 angenommen.
- **Startkonfiguration:** 3 Bots auf Schwer → Übersicht „Du“ + Nova/Rex/Mika,
  danach 4 Spieler am Tisch, 7 Handkarten, „Du bist am Zug“.
- **Lokales Spiel:** 3 Menschen, Übersicht Spieler 1–3, Start, Übergabe
  „Weitergeben an Spieler 1“, Hand mit 7 Karten; Rückkehr zur Startseite.
- **Online, zwei echte Clients:** Tisch eröffnet, Gast beigetreten, Gast
  BEREIT, Gastgeber gestartet; beide 7 Karten; eine Karte gelegt; Gast über
  „Startseite“ raus → Tisch und alter Zustand beim Gastgeber verschwunden.
- **Online mit Bot, komplette Runde:** Tisch eröffnet, „Bot hinzufügen“,
  gestartet, Runde mit Farbwahl, +4-Annahme und UNO-Ruf beendet; Sieger und
  Punkte im Dialog; „Startseite“ räumt den Tisch ab.
- **Tisch auflösen:** Gastgeber bestätigt, Tisch verschwindet, Hauptknopf
  steht wieder auf „TISCH ERÖFFNEN“.
- **Darstellung:** 390×844 ohne Querscrollen (`scrollWidth` 390), 7 Karten,
  spielbare Karte mit Auswahlklasse; Normal, Mädchen und Buben je gestartet
  und auf Kartenlesbarkeit geprüft. Keine JavaScript-Fehler in den Läufen.
- `go test -run 'Uno|uno' ./...` in `spiele/connector` **und**
  `spiele/connector-online`: beide **ok**, inklusive neuer Lebenszyklus-Tests
  für Bot, Verlassen und Auflösen.

**Nicht geprüft:** eine komplette Online-Partie über mehrere Runden bis 500
(nur eine vollständige Online-Runde), echte Touch-Hardware und die private
Connector-Einladung (unverändert bestehende Funktion).

**Live-Stand:** Render (`https://trashygecko.onrender.com`) und GitHub Pages liefern die neue Startseite; der Render-Connector wurde mit Gastgeber, Bot, Start und 7 Handkarten geprüft.

**Sicherung vor den Änderungen:**
`arbeit/sicherung/uno-2026-11-28/` (`uno.html`, `uno.go`, `bot_uno.go`,
`connector.html`).

---

## 28.11.2026 · Skyjo: „Runde beendet“ beim Start behoben

**Fehler:** Skyjo zeigte direkt nach dem Start „Runde beendet“, der
Endbildschirm lag über dem Spiel, Karten waren nicht anklickbar. Ursache war
**keine** kaputte Rundenlogik: Die Spielseite setzt für `#spiel` und `.blatt`
eigene `display`-Regeln (`grid` bzw. `flex`). Diese überschreiben das
`hidden`-Attribut des Browsers. Dadurch war das Endblatt mit dem statischen
Titel „Runde beendet“ von Anfang an sichtbar und fing alle Klicks ab; der
Startknopf wurde blockiert. Zusätzlich warf `Skyjo.zustand()` beim
Online-Start eine Ausnahme, solange der erste Serverstand noch keine Spieler
enthielt.

**Behebung (`spiele/kartenspiele/skyjo/skyjo.html`, 1493 Zeilen, 60.555 B):**
- `[hidden]{display:none!important}` in der Spielseite. Damit sind
  Startbildschirm, Spiel und Endblatt wieder wirklich getrennt; die
  vorhandenen Stile und Layouts bleiben unverändert.
- `zustand()` liefert im Online-Wartezustand einen leeren Stand
  (`phase:"warten"`, `spieler:[]`), statt auf `sp.spieler[0]` zuzugreifen.
- Sicherung vor der Reparatur:
  `arbeit/sicherung/skyjo-2026-11-28/skyjo.html`
  (md5 `05e16a6283c6fa936b1fbea36561e423`).

**Geprüft (Chromium, lokaler Server):**
- Start über den sichtbaren Knopf: Startbildschirm, danach **12 Karten**,
  **zwei offen**, „Decke zwei deiner Karten auf“; kein „Runde beendet“.
- **Komplette 4-Spieler-Partie** (1 Mensch, 3 Bots): Runde 1 mit
  72/19/17/21 Punkten, „Nächste Runde“ → frische 12 Karten und Gesamtstände
  72/19/17/21; Runde 2 endet nach 161/18/51/33, „Bot 1 gewinnt!“, Tabelle und
  „Neue Partie“; danach wieder Runde 1, alle Stände 0, 12 verdeckte Karten.
- Ebenfalls vollständig: 2-Spieler-Partie (Mensch + Bot) bis zum Endstand,
  inklusive Aufdecken, Ziehen, Tauschen/Abwerfen und Neustart.
- **Stile:** Normal, Mädchen und Buben über die Startauswahl umgeschaltet,
  je 12 Karten; Mädchen-Karten `rgb(255,217,189)` auf rosa Fläche,
  Buben-Karten im dunklen Neonbild.
- **Handy 390×844:** 12 Karten, zwei offen, `scrollWidth` 390 (kein
  Querscrollen), Endblatt geschlossen.
- **Direkter API-Start:** `Skyjo.start({spieler:3,menschen:2,stufe:"schwer"})`
  → Phase `setup`, 3 Spieler, 12 Karten, zwei Menschen.
- **Connector 2.0 (aktuelle Go-Version auf Testport 8798):** Skyjo gegen Bot
  angelegt, Rahmen geöffnet, Phase `setup`, 2 Spieler, **12 Karten, zwei
  offen**, danach Bot am Zug. Keine JavaScript-Fehler.
- `go test -run 'Skyjo|skyjo' ./...` in `spiele/connector` und
  `spiele/connector-online`: beide **ok**.

**Nicht geprüft:** eine komplette Online-Partie über mehrere Runden (nur
Connector-Start, Aufdecken und Bot-Zug), kein echtes Touch-Gerät und nicht
alle drei Bot-Stufen in einer vollen Partie.

**Veröffentlichung:** Commit `567ad6e`; Datei in beiden Ablagen gleich.
Render lieferte nach dem Push **60.555 B** und den korrekten Start (12 Karten,
zwei offen, kein Endblatt); GitHub Pages ebenfalls **60.555 B**.

---

## 28.11.2026 · Flappy Bird: 30 Level, Levelwahl und dauerhafter Fortschritt

**Auftrag:** Flappy Bird untersuchen und zu einem echten Spiel mit 30
unterschiedlichen, fairen Leveln machen – Levelauswahl, dauerhafter
Fortschritt, drei Stile, Prüfung und Veröffentlichung.

**Befund:** Eine Datei `spiele/flappybird/flappybird.html` (1373 Zeilen) mit
**keinem Level**: ein Endlosspiel mit zufälligen Rohren, Tempo 2,15 → 3,7 und
Lücke 176 → 132 pro Punkt. Steuerung (Tippen, Leertaste, Pfeil hoch, W) und
die drei Stile samt Wetter waren vorhanden und sind erhalten.

**Neu (1605 Zeilen, 69.552 B):**
- **30 Level** als JSON im HTML (`<script id="levelDaten">`), damit Spiel und
  Prüfskript dieselben Werte lesen. Jedes Level hat Name, Ziel (5–28 Lücken),
  Tempo, Lückenhöhe, Rohrabstand, Rohrbreite, Muster und Hinweis.
- **Muster:** `frei` (ganze Spielfläche), `mitte` (Lücken um die Mitte),
  `treppe` (oben/unten im Wechsel), dazu sanfte `wander`-Bewegung (8–22 px)
  und kleine `puls`-Änderungen der Lückenhöhe (3–7 px). Alles ist vor dem
  Start lesbar; keine Kombination ist unmöglich.
- **Schwierigkeit:** Tempo 1,45 → 2,70, Lücke 216 → 134, Abstand 305 → 194,
  Ziel 5 → 28. Level 1 ist bewusst breit und langsam (216 px Lücke, 305 px
  Abstand, Tempo 1,45, nur 5 Lücken). Keine Sprünge: das Tempo steigt je Level
  um 0,04–0,07, Lücke und Abstand werden schrittweise kleiner; einzelne Level
  lockern bewusst wieder etwas, damit der Rhythmus lesbar bleibt.
- **Levelwahl:** Overlay über der Bühne mit 30 Kacheln (Nummer, Name, Ziel,
  „Gesperrt“/„✓ Geschafft“), Fortschrittszeile, Schließen; am PC sechs Spalten
  (fünf Reihen), am Handy drei Spalten mit Scrollen im Blatt.
- **Fortschritt:** `localStorage` `flappy-level-v1` mit `frei`, `geschafft`,
  `beste`; geschaffte Level bleiben wiederholbar, das nächste wird
  automatisch freigeschaltet. Alter Rekord `flappy-rekord` bleibt.
- **Ablauf:** Startdialog je Level (Ziel und Hinweis), HUD „Level“, „Lücken
  x / Ziel“, „Rekord“, Ende mit „Nochmal“/„Levelwahl“, Sieg mit „Nächstes
  Level“/„Levelwahl“. „Neustart“ startet das laufende Level sofort neu.
- **Optik:** Drei Stile über `/spiele/stil.js` (`klassisch`, `maedchen`,
  `buben`), Atkinson Hyperlegible wie bisher; Wetter, Tag/Nacht und
  Rohrzeichnung unverändert. Kein eigener Stil-Schalter im Spiel.

**Schwierigkeitsverlauf (sechs Stufen):**

| Level | Tempo | Lücke | Abstand | Ziel | Muster |
|---|---|---|---|---|---|
| 1–5 | 1,45–1,68 | 216–184 | 305–278 | 5–9 | frei, mitte, treppe |
| 6–10 | 1,72–1,92 | 186–164 | 272–250 | 10–12 | wander, treppe |
| 11–15 | 1,96–2,12 | 170–158 | 246–232 | 13–16 | wander, puls |
| 16–20 | 2,16–2,32 | 150–146 | 228–216 | 16–19 | eng, treppe |
| 21–25 | 2,36–2,52 | 152–144 | 214–204 | 20–22 | puls, treppe |
| 26–30 | 2,56–2,70 | 146–134 | 202–194 | 23–28 | Doppelwelle, puls |

**Geprüft:**
- **Simulation** mit derselben Physik und Autopilot, **200 Läufe je Level**:
  Level 1–29 **100 %**, Level 30 **99,5 %**, alle ≥ 90 %; ein früherer Lauf
  mit 300 Läufen je Level lag ebenfalls überall ≥ 90 %.
- **Browser (Chromium, lokal):** alle **30 Level** einzeln geöffnet – richtige
  Nummer, richtiges Ziel, Startdialog, keine Konsolenfehler. Level 1, 6, 16,
  24 und 30 mit Autopilot **wirklich durchgespielt** (5 / 10 / 16 / 22 / 28
  Lücken, 34–48 s), „Level geschafft“, Freischaltung und „Nächstes Level“
  kontrolliert.
- **Fortschritt:** nach Level 1 `{frei:2, geschafft:{1:true}, beste:{1:5}}`;
  nach Neuladen 1 von 30 geschafft, 2 freigeschaltet, Level 3 gesperrt;
  Level 1 wiederholbar. Absturz ohne Flattern zeigt „Vorbei“ mit „Nochmal“
  und „Levelwahl“; „Neustart“ läuft sofort wieder.
- **Layout:** 1280×900 alle 30 Kacheln sichtbar (6 Spalten, 5 Reihen);
  390×844 `scrollWidth` 390 (kein Querscrollen), Levelblatt 916 px Inhalt bei
  540 px Sichtfläche (innen scrollbar), 30 Kacheln.
- **Stile:** Kachelfläche klassisch `rgb(20,66,56)`, Mädchen
  `rgb(255,184,212)`, Buben `rgb(17,24,32)`; Umschalten ohne Fehler.

**Nicht geprüft:** die übrigen 25 Level nicht im Browser durchgespielt (nur
Simulation und Startprüfung), kein echtes Touch-Gerät, Tablet 768 px nicht
separat.

**Veröffentlichung:** Commit `7aab8e9` (nur `spiele/flappybird/flappybird.html`
und die Beschreibung in `spiele/spiele.html`). Render lieferte nach dem Push
**69.552 B** (vorher 54.719 B) und die Levelwahl mit 30 Kacheln, 29 gesperrt;
Level 1 startet mit „LEVEL 01 · ERSTER FLUG“, Ziel 5, ohne Konsolenfehler.
GitHub Pages liefert ebenfalls 69.552 B mit den Leveldaten.

---

## 28.11.2026 · Doodle Jump: Bots, Online-Rennen und Touch-Tasten

**Auftrag:** Doodle Jump prüfen, reparieren und vollständig auf Schnittstelle 2.0
bringen – eigenständiger Start, drei Stile, Bot-Rennen, Online über den
Connector, gute Bedienung an PC/Tablet/Handy, danach angleichen und
veröffentlichen.

**Befund:** Die Reparatur vom 27.11.2026 war vorhanden und vollständig
(`spiele/doodlejump/doodlejump.html`, 1783 Zeilen, API 2.0, drei Welten,
Startseite). Es fehlten aber Bot-Spiele, Online-Betrieb, Touch-Tasten und der
Eintrag in der Spieleverwaltung – online war Doodle Jump nur ein Name in
`SPIEL_API_NAMEN`, ohne Tisch, Server oder Brücke.

**Spiel (jetzt 2063 Zeilen):**
- **Modi:** Einzelspieler und „Gegen Bots“ auf der Startseite; Online wird nur
  vom Connector gesetzt. Bot-Zahl 1–3, Stufe Leicht/Normal/Schwer, Wahl und
  Marke („3 Bots · Schwer“) stehen im Startbildschirm.
- **Bots:** eigene Läufer mit Tempo und Endhöhe je Stufe (Leicht 5,5–8 m/s,
  Ziel 50–130 m; Normal 9–12,5 m/s, 140–300 m; Schwer 13–17 m/s, 300–520 m).
  Sie klettern sichtbar in der Leiste über dem Feld; das Rennen endet mit dem
  eigenen Sturz, Sieger ist die größte Höhe.
- **Online:** `doodle.go` hält je Springer Höhe, Punkte und „fertig“, sortiert
  nach Platz und liefert den Stand über `GET /api/doodlejump`. Das Spiel meldet
  `doodlejump:hoehe` (alle 600 ms) und `doodlejump:ende`; der Connector schiebt
  den Stand über `DoodleJump.stand(game)` hinein. Nach einem Neuladen zählt das
  Spiel von der gemeldeten Höhe weiter (`startHoehe`). Aktionen: `create`,
  `join`, `ready`, `start`, `hoehe`, `ende`, `reset`; nur der Gastgeber startet
  und schließt.
- **Touch:** zwei Tasten ◀ ▶ unten im Feld, nur bei `pointer: coarse`
  eingeblendet (am PC `display:none`).
- **Stil:** Connector-Stil hat Vorrang (`start({online, stil})`), die Kachel
  verschwindet dann (`stilBlock.hidden`), Direktstart behält die eigene Wahl.

**Geprüft (Chromium, echter lokaler Server, 1280×800 und 390×844):**
- Startseite: 2 Modusknöpfe, Bot-Block erst nach „Gegen Bots“, Marke
  „3 Bots · Schwer“, Mädchen-Vorschau Helligkeit 220, Feld 221; Buben 25.
- Bot-Rennen: nach 7 s eigene Höhe 19 m, Bots 86/89/91 m, Leiste sichtbar,
  keine Konsolenfehler. Ohne Eingabe keine Seitenbewegung (x 200 → 200,
  Drift 0 px). Pause/Weiter über P je `pause`/`laeuft`.
- Rennende (Bot, Schwer): Ereignis `{grund:"verloren",punkte:14,hoehe:14,
  modus:"bot",tick:174}`, Text „Mika gewinnt mit 28 m – du kamst auf 14 m.“,
  Bots danach 28/24/23 m; „Nochmal“ startet mit Tick 26, Bots 3/3/4 m,
  `navigation` bleibt 1.
- Online (echter Connector, Raum TG-HALLE): zwei Fenster, Tisch, Start;
  nach 2,5 s 27 m und 35 m, Leiste „ONLINE-RENNEN … Du 27 m“; Serverstand
  sortiert (35 m Platz 1, 27 m Platz 2), Ende „Namenloser 2 gewinnt …“.
- **Wiederverbindung:** mitten im Rennen (47 m) neu geladen → Phase `laeuft`,
  `startHoehe 47`, nach 2,5 s 66 m, Gegner in der Leiste, Server sah beide
  Höhen; keine Fehlermeldung.
- Connector: Eintrag `doodlejump` (2–6, `tisch`), Frame mit `data-stil="buben"`,
  `stilWahl:false`, `stilBlock.hidden:true`, Modus `online`, Startseite sichtbar.
- Handy 390×844: Tasten `flex`, Rechts-Taste bewegt den Springer (x 200 → 54
  über den Rand, also umlaufend), kein Querscrollen, Seite 844 = Fenster.
- `go vet ./...` 0; neuer `TestDoodleRennenUeberDieRoute` grün (create, join,
  Start nur Gastgeber, Höhen monotonic, 999999 → 400, Rangliste, Ende mit
  Sieger, Sitz entfernen, reset nur Gastgeber). Die zwei bekannten
  Gesamtpaket-Fehler bleiben (`TestRegisterDecktAlleSpieleAb` 61 statt 71,
  `TestSpieleverwaltungPasstZuGo` pig).
- **Nicht geprüft:** ein langer menschlicher Hochlauf, echtes Handy, und das
  Ende einer Online-Runde durch zwei echte Spieler (im Test wurde der
  Endstand über die gemeldeten Höhen ausgelöst).

**Dateien:** `spiele/doodlejump/doodlejump.html`, `spiele/connector/doodle.go`,
`angebot.go`, `types.go`, `server.go`, `leave.go`, `connector.html` (Brücke),
`spiele/multiplayer-register.js`, `connector-online` gespiegelt.
`doodle_test.go` bleibt lokal (`*_test.go` ist ignoriert).

## 28.11.2026 · Skyo: echtes Mehrspieler-Spiel nach Standard 2.0

**Auftrag:** Skyo von zwei Plätzen auf 2–8 Spieler erweitern (Menschen und Bots
frei gemischt), mehrere Bots in drei Stufen, kompakte Gegnerübersichten,
Rundenwertung bis 100 Punkte, Migration auf die Spiele-Schnittstelle 2.0,
online über den Connector, veröffentlichen.

**Vorher:** `skyjo.html` hatte 1.499 Zeilen, genau zwei Plätze (rot/blau), holte
seinen Stand selbst über `/api/skyjo` und `/api/presence`, las `room` und `id`
aus der Adresse und hatte kein `window.Skyjo`. Der Go-Teil hielt Karten in
`[2]`-Arrays. Ein Backup der Ausgangsfassungen liegt unter
`temp/2026-11-28-skyjo-umbau/`.

**Jetzt (Spiel, `spiele/kartenspiele/skyjo/skyjo.html`, 1.462 Zeilen):**
- eigenständig: Startbildschirm mit Spielerzahl 2–8, Menschen 1–8, Bot-Stufe,
  Grafikstil, Regeln, Start – ohne Connector voll spielbar
- genau ein Global `window.Skyjo` mit `version` (`2.0.0`), `bereit`,
  `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`,
  `pause`, `resume`, `aktion`; Ereignisse `skyjo:bereit|ende|pausiert|weiter`
- Regelkern: 12 Karten (4×3), zwei Startkarten offen, höchste Startsumme
  beginnt, Ablagekarte erzwingt den Tausch, Stapelkarte tauschen oder
  abwerfen+aufdecken, drei gleiche in einer Spalte zählen 0, wer alle Karten
  offen hat, löst die letzte Runde aus (jeder andere genau ein Zug),
  Verdopplung, wenn der Auslöser nicht die niedrigste Summe hat, bis 100
- Bots leicht/normal/schwer mit eigenen Karten und Zügen; sie handeln sichtbar
  verzögert (gemessen 657 ms Minimum, 1.395 ms im Mittel zwischen zwei
  Bot-Zügen)
- Gegner als kompakte Kästchen (Name, Gesamtpunkte, Rundenstatus, Kartenzahl,
  aktiver Spieler hervorgehoben); Antippen zeigt nur die offenen Karten
- Rundenergebnis bleibt als Blatt stehen, „Nächste Runde“ nur auf Knopfdruck,
  Endstand mit Sieger und allen Punkten
- Atkinson Hyperlegible, drei Stile über `data-stil`

**Geprüft (Browser, Chromium):**
- ganze Partie 2 Menschen: 3 Runden, 121:153, Rundensummen ergeben exakt die
  Gesamtpunkte, Sieger ist der niedrigste Stand, `skyjo:ende` genau einmal,
  keine Konsolenfehler
- 1 Mensch gegen 3 Bots (schwer): Bots decken auf, spielen eigene Züge, alle
  12 Karten je Bot, keine geteilten Entscheidungen
- 1 Mensch gegen 6 Bots auf 360×640: 7 Plätze, 6 Kästchen, kein Scrollen
  (Seite 360×640, eigenes Feld 326×314, Karten 79×101)
- 390×844: Seite passt (390×844), Karten 79×101, Kästchen 80×60 in einer Reihe
- 1280×800: Seite passt, Karten 104×133, Kästchen 96×62
- Online-Stand aus echten Serverdaten: eigene Karten vollständig, fremde nur
  offen, Rundensummen und Endstand im Blatt, keine Fehler

**Geprüft (Go, `spiele/connector`):**
- `TestSkyjoPartienVerschiedeneGroessen`: Partien mit 2, 3, 4, 5, 6, 7 und 8
  Plätzen laufen bis zum Ende (z. B. 8 Plätze: 2 Runden, 779 Schritte)
- `TestSkyjoStufenUnterscheidenSich`: 60 Partien mit je einem Bot pro Stufe –
  Punkte leicht 6.178, mittel 5.477, schwer 345; alle 60 Siege an „schwer“
- `TestSkyjoSichtVerbirgtFremdeKarten`, `TestSkyjoRouteBotsUndSicht`,
  `TestSkyjoRouteTischUndStart`, `TestSkyjoBotPauseSichtbar`: fremde verdeckte
  Karten haben im JSON keinen Wert, Nicht-Sitzende bekommen 403, der Gastgeber
  startet, Bots ziehen nicht ohne Denkpause

**Connector:** neuer Server (`skyjo.go`) mit 2–8 Plätzen, Sitzverwaltung,
serverseitigen Bots und je Spieler gefilterter Sicht (`eigeneKarten`,
`spieler[].karten` nur offen, `gesamt`, `runden`, `deckCount`, `ablageOben`,
`gezogen`, `quelle`, `phase`, `zug`, `status`, `sieger`, `notiz`,
`letzteRunde`). `connector.html` hat jetzt eine Skyjo-Brücke nach dem
Pick-Muster: Stand über `aktion("stand")`, Absichten als
`skyjo:aufdecken|ziehen|tauschen|abwerfen|umdrehen|neueRunde`, Takt 1 s,
„Start“/„Start mit Bots“ für den Gastgeber, „Mitspielen“ für die anderen.
`Skyjo` steht in `SPIEL_API_NAMEN`, die Spieleverwaltung
(`spiele/multiplayer-register.js`) führt Skyo als Tischspiel mit 2–8 Plätzen
(`art: "tisch"`), und der Raum eröffnet den Tisch über `create`, nimmt
Mitspieler über das Angebot auf und startet ihn über `start`.

**Offen/ Grenzen:** Die Online-Strecke wurde mit echten Serverdaten im Browser
und über die Go-Route geprüft, aber nicht in einem echten Raum mit zwei
Geräten durchgeklickt. Das vollständige Go-Paket enthält einen langsamen,
vorbestehenden Arschloch-Routentest (Eigenfrist 240 s); die Skyjo-Tests laufen
in unter einer Sekunde.

---

## 28.11.2026 · Smilies nach Aussehen benannt (557 Dateien)

**Auftrag:** den Bestand `spiele/connector/smilies` endgültig sortieren und
passend benennen, Referenzen nachziehen, veröffentlichen.

**Bestand:** **557 Grafiken** in acht Gruppen – Wurzel 203, `böse` 108,
`xxx` 106, `love` 65, `tanz` 23, `essen` 19, `traurig` 18, `tiere` 15.
Dazu die (gitignorierte) Anleitung `s (1).md`. Die Ordnervorlage und die
Reihenfolge darin sind unverändert; gezählt wurde vor und nach dem Umbau
identisch.

**Namen:** jede Datei heißt jetzt `NNN-beschreibung.ext` (z. B.
`001-vogel-in-der-sonne.gif`, `böse/016-schild-hier-nix-ficki-ficki.png`,
`tiere/013-esel.gif`). `NNN` ist die bisherige Position in der Gruppe, damit
die vom Nutzer vorgenommene Sortierung erhalten bleibt; die Beschreibung
kommt aus dem tatsächlichen Bild (drei Schweine-Charaktere, Meme-Text,
Emoji, Tier …). Grundlage waren 18 Kontaktblätter zu je 36 Bildern, also
jedes Bild einzeln angesehen. Umlaute sind in Dateinamen als `ae/oe/ue/ss`
geschrieben.

**Geprüft:**
- **Doppelte Dateien:** genau ein Paar – `love/024-haende-formen-ein-herz.webp`
  und `xxx/089-haende-formen-ein-herz-zwei.webp` sind byte-gleich (md5
  `ec148f8e…`, 12.358 B). Beide bleiben, weil die Anzahl nicht schrumpfen
  darf; die Namen unterscheiden sie.
- **Dateiendungen:** alle 557 Dateien gegen ihre Magic Bytes geprüft – 216
  GIF, 316 PNG, 24 WEBP, 1 JPEG, **keine** falsche Endung.
- **Connector:** temporärer Go-Test liest den Ordner über `smileyListe()`:
  557 Einträge, Kategorien wie oben, jeder Pfad existiert und hat die im
  Eintrag genannte Größe. (Test danach wieder entfernt.)
- **Referenzen:** es gibt keine fest verdrahteten Smiley-Namen. `smilies.go`
  liest den Ordner bei jeder Abfrage, der Chat prüft über `smileyErlaubt`,
  ausgeliefert wird über den Dateiserver der Webseite – Umbenennen genügt.
- **Live (Render, nach dem Deploy):** `/api/smilies` liefert 557 Einträge,
  erster `001-vogel-in-der-sonne.gif`; alle 557 Datei-URLs antworten 200
  mit passendem Content-Type (216× image/gif, 316× image/png, 24× image/webp,
  1× image/jpeg). GitHub Pages ebenso (Stichproben 200).

**Git:** 557 Umbenennungen, 26 Bilder aus Git entfernt, die beim Sortieren
weggefallen sind; der Repo-Bestand entspricht dem lokalen Ordner. Commit
`7805f23`, Hauptablage und GitHub-Klon inhaltlich gleich (nur `s (1).md`
liegt wie bisher nur lokal).

---

## 28.11.2026 · Pick auf Schnittstelle 2.0, drei Schweine, drei Bot-Stufen

**Auftrag:** `spiele/brettspiele/pig/pig.html` vollständig auf Standard 2.0
umbauen, das Schweinegesicht als Wiedererkennungsmerkmal erhalten, drei echte
Charaktere und drei tatsächlich unterschiedliche Bot-Stufen (schwer
mathematisch begründet) umsetzen, testen und veröffentlichen.

**Neu geschrieben (1.182 Zeilen / 53.551 B, vorher 427 / 17.344 B):** eigenständiges Spiel mit
Startbildschirm, Regeln, Modi, Bot-Zahl, Stufe, Stilwahl und Neustart. Ein
Global `Pick` (2.0.0, eingefroren): `whenReady`, `start`, `einstellungen`,
`zustand`, `startbildschirm`, `stop`, `pause`, `resume`, `aktion`. Ereignisse
`pick:bereit|wurf|sichern|ende|pausiert|weiter|neu`. Kein `/api`, keine
Adressdaten, kein `alert`; Antworten sind Kopien und werfen nie.

**Aktionen:** `wuerfeln`, `sichern`, `start`, `pause`, `weiter`, `neu`,
`regeln`, `stand` (Online-Stand), `online` (Connector-Anmeldung). Fehlercodes
u. a. `unbekannte-stufe`, `unbekannter-stil`, `unbekannter-modus`,
`bots-muessen-1-bis-3-sein`, `spieler-muessen-2-bis-4-sein`,
`unbekanntes-feld`, `konfiguration-muss-objekt-sein`, `aktion-nicht-erlaubt`.

**Drei Schweine als echte Charaktere** (SVG, je eigene Zeichnung, kein
Farbwechsel): *Normal* das bisherige niedliche Gesicht; *Mädchen* mit langen
seitlichen Haaren, Pony, Schleife, Wimpern, roten Bäckchen, großen Augen;
*Buben* als Eber mit Hauern, Narben, dunkleren Farben und wilderem Blick.
Jedes Schwein erscheint auf Startbildschirm, im Spielbereich, in der
Spielerliste und im Ergebnis.

**Bot-KI (keine Würfelmanipulation, gleiche Regeln):**

| Stufe | Verfahren |
| --- | --- |
| leicht | Grenze ≈ 46, sichert zu spät oder zu früh, rund 40 % Fehlgriffe, aber nie planlos |
| normal | Grenze 21, an Führung/Rückstand angepasst, 7 % kleine Fehler |
| schwer | Wertiteration über (eigene Punkte, Gegnerpunkte, Zugsumme): `W(p,q)` = Gewinnwahrscheinlichkeit am Zug; konvergiert nach 102 Durchgängen (Abbruch maxDiff < 1e-9, Grenze 400), ~350 ms im Browser, einmalig |

Der schwere Bot löst die echte Gewinnstrategie (nicht die 20-Punkte-Regel):
bei 0:0 sichert er ab 22, bei 26 Punkten Rückstand erst ab 26, bei klarer
Führung früher. Die 20-Punkte-Grenze bleibt als Erwartungswert-Anker in der
Doku, wird aber nicht blind angewendet.

**Simulation (20.000 Partien je Paarung, `node sicherung/pick-2026-11-28/simulation.mjs`):**

| Paarung | Gewinnraten | Ø Punkte |
| --- | --- | --- |
| schwer – normal | **63,2 %** – 36,8 % | 81,7 – 73,8 |
| schwer – leicht | **63,6 %** – 36,4 % | 81,7 – 73,1 |
| normal – leicht | 53,6 % – 46,4 % | 83,6 – 80,1 |
| 4er: schwer, normal, 2×leicht | 42,7 / 20,8 / 19,1 / 17,4 % | 68,0 / 64,1 / 62,3 / 60,8 |
| 4er: 2×schwer, 2×normal | 36,5 / 34,2 / 15,0 / 14,4 % | 64,8 / 62,4 / 58,8 / 57,9 |

Ein erster DP-Entwurf hatte die Zugwechsel-Werte nicht gespiegelt und verlor
gegen „normal" (48,8 %); nach der Korrektur (1 − W des Gegners) liegt „schwer"
bei 63,2 % und ist damit deutlich stärker.

Die Wertiteration lief zuerst mit Grenze 60 und Abbruch `maxDiff < 1e-6` – sie
konvergierte nicht: nach 60 Durchgängen stand `maxDiff` noch bei 5,3e-6, für
1e-6 wären 68 Durchgänge nötig gewesen. Jetzt gilt Grenze 400 und Abbruch
`maxDiff < 1e-9`; sie endet nach **102 Durchgängen** (letzter `maxDiff`
8,5e-10, asymptotisch 1,1e-15), gemessen 353 ms im Browser und 376 ms in
`simulation.mjs`, `W(0,0)` = 0,5306.

**Geprüft (Playwright, Server 127.0.0.1:8791):** Startbildschirm, alle drei
Stile (gesetzt und gezeichnet), Fehlercodes, `zustand()`-Kopien, zwei volle
Runden gegen den schweren Bot (Sieger, 100 Punkte, `pick:ende` je Runde),
Pause/Weiter, `stop`, zwei Personen am Gerät (Wurf, Sichern, Zugwechsel),
Online-Stand über `aktion('stand')` (Ereignis statt lokalem Wurf, Ende-Blatt),
Handy 360×640 und 390×844 ohne Überlauf, keine Konsolenfehler.

**Connector:** `SPIEL_API_NAMEN` kennt `Pick`; neue Brücke `pigSpiel`,
`pigStandSchieben`, `pigZuhören`, `pigBrueckeAn` und ein 1-s-Takt schieben den
Serverstand über `aktion('stand')` ins Spiel und senden `pick:wurf`,
`pick:sichern`, `pick:neu` als `wuerfeln`, `sichern`, `naechste` an
`/api/pig`. Beide `connector.html` sind byte-gleich. Go blieb unverändert.

**Sicherung:** `sicherung/pick-2026-11-28/` (8 Dateien: altes `pig.html` aus
beiden Bäumen, `pig.go`, `bot_pig.go`, `pig_test.go` für beide Connectoren).

---

## 28.11.2026 · Alte Versionsstände bereinigt

**Auftrag:** Pro Spiel und Funktion nur noch eine maßgebliche Version.
Geprüft wurden `malen.html`, `skyjo.html` und `connector.html` – Inhalt,
Funktionen und Änderungsstand.

**Maßgeblich (behalten, unverändert):**

| Datei | Größe | Stand | Merkmal |
| --- | --- | --- | --- |
| `spiele/malen/malen.html` | 101.465 B | 28.11. 09:13 | Neufassung mit drei Welten, `TGNAV` |
| `spiele/kartenspiele/skyjo/skyjo.html` | 39.091 B | 28.11. 09:12 | eigener Sitz korrekt, `zurueck.js` |
| `spiele/connector/connector.html` | 301.531 B | 28.11. 09:45 | byte-gleich zu `connector-online/connector.html` |

Die Connectoren bleiben doppelt: `connector-online/connector.html` ist die vom
Dockerfile ausgelieferte Kopie, beide sind byte-gleich (keine Dublette im
Sinne des Auftrags).

**Gelöscht (9 alte Versionen, lokal und im Repo):**

- `spiele/sicherung/2026-11-25-ergebnisfilter/skyjo.html` (nicht mehr vorhanden) (38.961 B)
- `spiele/sicherung/2026-11-25-ergebnistexte-rest/skyjo.html` (nicht mehr vorhanden) (38.175 B)
- `sicherung/ein-raum-2026-11-24/connector.html` (nicht mehr vorhanden) (232.277 B)
- `sicherung/spieleuebersicht-2026-11-24/connector.html` (nicht mehr vorhanden) (238.667 B)
- `sicherung/2026-11-25-snake-wuerfel/connector.html` (nicht mehr vorhanden) (242.412 B)
- `sicherung/2026-11-26-chat-handy/connector.html` (nicht mehr vorhanden) (242.787 B)
- `sicherung/2026-11-26-favoriten-multiplayer/connector.html` (nicht mehr vorhanden) (246.286 B)
- `sicherung/2026-11-26-reconnect/connector.html` (nicht mehr vorhanden) (249.201 B)
- `sicherung/labyrinth-2026-11-26/connector.html` (nicht mehr vorhanden) (268.988 B)

Sicherung vorher: `sicherung/bereinigung-dubletten-2026-11-28/` (9 Dateien).

**Build-Kopien:** Die veralteten Fassungen in
`spiele/android/app/src/main/assets/www/spiele/` (malen 37.291 B,
skyjo 38.071 B, Stand 25.11.) sind durch die aktuellen ersetzt. Der Ordner ist
per `spiele/android/.gitignore` vom Repo ausgenommen; die APK
`spiele/android/tmahjong.apk` selbst ist unverändert (Stand 25.11.).

**Geprüft:** `malen.html` lädt mit Canvas und `TGNAV`, `skyjo.html` mit
`TGNAV`, keine Konsolenfehler; alle Verweise (`spiele.html`, `spieldaten.js`,
`multiplayer-register.js`, beide Connectoren) zeigen auf die maßgeblichen
Pfade.

---

## 28.11.2026 · Pärchen und Plus-Minus entfernt

**Auftrag:** Nur diese beiden Würfelspiele vollständig aus TrashyGecko
entfernen – Übersicht, Kategorien, Mehrspieler-Register, Connector und
API-Tabellen sollten sie nicht mehr führen.

**Entfernt (4 Dateien):** `spiele/wuerfelspiele/paerchen.html`,
`spiele/wuerfelspiele/plus-minus.html` und die Regelmodule
`spiele/wuerfelspiele/spiele/{paerchen,plus-minus}.js`. Eigene Grafiken
hatten beide nicht.

**Bereinigt:** je eine Karte in `spiele/spiele.html` und im Sammlungsindex,
je ein Eintrag in `spieldaten.js` und `multiplayer-register.js`, die
Kategorie-Tabelle in beiden `connector.html`, `wuerfelKatalog` in
`wuerfel.go` und die drei Tabellen in `angebot.go` – in `connector` und
`connector-online` byte-gleich. Der Würfelkatalog hat jetzt **8** statt 10
Spiele; die Sammlung umfasst 8 Spielseiten plus `index.html`.

**Tests:** Namenslisten in `tabellen_test.go` und `spielzuege_test.go`
bereinigt. `go vet ./...` 0, `go build ./...` 0, `go test -run
'Angebot|Tabellen|Spielzuege|Wuerfel|Bots'` in beiden Paketen grün
(11,2 s / 11,3 s), `-run Abrechnung` grün. Die drei Binaries sind neu gebaut.

---

## 28.11.2026 · Gestrichene Zwölf, Hin und her und Jule entfernt

**Auftrag:** Die drei Würfelspiele vollständig aus TrashyGecko entfernen –
nicht ausblenden. Übersicht, Sammlung, Mehrspieler-Register, API-Tabellen und
Connector sollten sie nicht mehr kennen, die Spieldateien selbst verschwinden.

**Entfernt (6 Dateien):** `spiele/wuerfelspiele/{gestrichene-zwoelf,
hin-und-her,jule}.html` und die zugehörigen Regelmodule in
`spiele/wuerfelspiele/spiele/`. Eigene Grafiken hatten die drei nicht.

**Bereinigt:** drei Karten in `spiele/spiele.html`, drei im Sammlungsindex,
je ein Eintrag in `spieldaten.js` und `multiplayer-register.js`, die
Kategorie-Tabelle in beiden `connector.html`, `wuerfelKatalog` in
`wuerfel.go`, die drei Tabellen in `angebot.go` (Kategorie, Anzeigename,
Tischspiel) – jeweils in `connector` und `connector-online`, byte-gleich.
Der Würfelkatalog hat jetzt **10** statt 13 Spiele.

**Tests:** `TestWuerfelVariantenOnline` entfiel, weil „Jule“ das einzige Spiel
mit Zusatzregel (`varianten: stumm`) war; die Namenslisten in
`tabellen_test.go` und `spielzuege_test.go` sind bereinigt.
`go vet ./...` 0, `go build ./...` 0, `go test -run
'Angebot|Tabellen|Spielzuege|Wuerfel|Bots'` in beiden Paketen grün
(11,7 s / 10,8 s), `-run Abrechnung` grün. Die drei Binaries sind neu gebaut.

---

## 28.11.2026 · Rücknavigation folgt der tatsächlichen Herkunft

**Auftrag:** Spiele führten über „Zurück“ grundsätzlich zum Online-Connector,
auch wenn sie lokal gestartet wurden. Projektweit sollte jedes Spiel zu seiner
Herkunft zurückfinden (lokale/veröffentlichte Spieleübersicht, lokaler/Online-
Connector), mit sicher geprüftem Rücksprungziel.

**Umsetzung:**

- `spiele/zurueck.js` ist die einzige Navigationslogik: Herkunft aus
  `?zurueck=`, sonst `document.referrer`, sonst Rahmen (`postMessage`), sonst
  Spieleübersicht. Ziele werden geprüft (gleiche Herkunft,
  `trashygecko.onrender.com`, `trashygecko-collab.github.io/Trashygecko/`;
  nur Pfade unter `/spiele` oder `/connector`; `file:` nur mit `/spiele`-Pfad).
  Fremde oder manipulierte Ziele werden verworfen.
- Neue Schnittstelle `window.TGNAV` (`zurueckZiel()`, `connectorZiel()`,
  `uebersichtZiel()`, `herkunft`, `geprueft`); `window.tgZurueck()` bleibt.
- `spiele/spiele.html` hängt beim Klick auf eine Karte `?zurueck=<Übersicht>`
  an – außer bei Karten, die bewusst in den Connector führen (Spiele mit
  Mehrspieler-Teil, unverändert).
- Beide Connectoren übergeben in `spielOeffnen` ihre eigene Adresse samt Pfad
  und Parametern als `zurueck`.
- `wuerfelspiele/rahmen.js` bindet die zentrale Navigation für alle 13
  Würfelspiele ein; im Rahmen wird der Rahmen über `postMessage` geschlossen,
  die Connector-Seite bleibt stehen.
- 36 Spiele ohne eigenen Rückweg wurden nachgerüstet, 6 feste
  `/connector`-Rücklinks auf `data-tg-zurueck` umgestellt, `malen`, `pimmel`
  und `pong` von eigenen Connector-Adressen auf `TGNAV.connectorZiel()`
  gebracht. Keine Spielmechanik und kein Design geändert.

**Geprüft (lokal, Server 127.0.0.1:8791 und Connector 127.0.0.1:8770):**

| Fall | Ergebnis |
| --- | --- |
| Übersicht → Spiel → Zurück (PC und 390×844) | „Zurück zur Spieleübersicht“ → `spiele.html` |
| Connector → Spiel im Rahmen → Zurück (PC und 390×844) | Rahmen `about:blank`, Connector-URL unverändert |
| Direktstart der Spielseite | „Zurück zur Spieleübersicht“ → `spiele.html` |
| `?zurueck=https://evil.example/x` | verworfen, Ziel bleibt die Übersicht |
| `?zurueck=https://trashygecko.onrender.com/admin` | verworfen, Ziel bleibt die Übersicht |
| Veröffentlichte Übersicht → Spiel → Zurück (PC und 390×844) | „Zurück zur Spieleübersicht“ → `…/Trashygecko/spiele/spiele.html` |
| Online-Connector → Spiel im Rahmen → Zurück (PC und 390×844) | Rahmen `about:blank`, `…/connector?spiel=jule` bleibt stehen |

Geprüft gegen `https://trashygecko-collab.github.io/Trashygecko` und
`https://trashygecko.onrender.com` nach dem Deploy, ohne Konsolenfehler.

---

## 28.11.2026 · PNG-Smilies auf sichtbaren Inhalt beschnitten

**Auftrag:** Nur statische PNGs im Smilie-Ordner
(`spiele/connector/smilies`, samt Unterordnern) von vollständig transparenten
Außenrändern befreien. GIFs, WebP und JPG bleiben unangetastet.

**Bestand:** 342 PNG (davon 332 RGBA, 9 Paletten-PNG mit Transparenz, 1 RGB) in
sechs Ordnern, zusammen 47.277.290 B; dazu 216 GIF, 24 WebP, 1 JPG, 1 MD – die
letzten vier Gruppen wurden nicht angefasst.

**Vorgehen:** Rand je Bild über die Alpha-Bounding-Box bestimmt
(`convert('RGBA')` auch für Palettenbilder, damit deren Transparenz mitzählt),
dann exakt dieser Bereich ausgeschnitten; kein Skalieren, kein Umfärben, kein
Neuzeichnen. Backup vorher: `sicherung/smilies-png-2026-11-28/` (247 Dateien).
Neue Fassungen zuerst separat erzeugt und geprüft, erst danach übernommen.

**Ergebnis:**
- **247** PNG hatten unnötigen Rand und wurden beschnitten, **95** blieben
  unverändert (kein Rand). Keine Datei gelöscht, kein Name geändert.
- **5.715.926 px** Randfläche entfallen – 14,0 % der Fläche dieser 247 Bilder
  (im Schnitt war nur 86,0 % der Fläche sichtbar). Größte Fälle:
  `ggll5-03.png` 69,5 %, `love/love (21).png` 58,1 %, `xxx/xxx (01).png` 58,0 %.
- Dateigröße der 247: **32.856.402 → 28.847.971 B** (−4.008.431 B, **−12,2 %**);
  alle PNG zusammen **47.277.290 → 43.268.859 B** (−4.008.431 B, −8,5 %).

**Vorher-Nachher-Kontrolle (je Bild automatisch):** geschnittenes Bild ist
pixelgleich zum Original im erhaltenen Bereich (RGBA-Differenz leer),
Alpha-Verteilung im erhaltenen Bereich identisch (weiche Kanten bleiben),
Bildmodus und Palettentransparenz erhalten, Maße exakt die Bounding-Box, keine
Datei unter 8 px Kante. `lesen`/`load` ohne Warnung.

**Nicht angefasst:** alle GIFs (auch animierte), WebP, JPG, die `.md`,
Dateinamen, Reihenfolge, die Android-Bauartefakte unter
`spiele/android/app/src/main/assets/www` und die Smiley-Liste im Connector
(`smileyListe()` liest den Ordner; es kam nichts hinzu und nichts weg).

## 28.11.2026 · Dufte Hundert ersatzlos entfernt

**Auftrag:** Das Würfelspiel „Dufte Hundert“ vollständig aus TrashyGecko
nehmen – Spieldateien, Karte, Listen, Connector- und Bot-Einträge. Kein
Ersatz, keine leeren Kategorien. Vorher gesichert:
`sicherung/dufte-100-2026-11-28/` (17 Dateien, gespiegelte Pfade).

**Entfernt:**
- Spielseite `spiele/wuerfelspiele/dufte-hundert.html` und Regelmodul
  `spiele/wuerfelspiele/spiele/dufte-hundert.js` (einzige Fassung; eigene
  Grafiken hatte das Spiel nicht, es zeichnet im gemeinsamen Rahmen).
- Übersicht `spiele/spiele.html`: Karte und alle vier Zählungen der Kategorie
  Würfelspiele (**20 → 19**: ARIA-Label, Kopfzahl, Kachel „19 Spiele“,
  „Alle 19 ansehen“); insgesamt 101 Karten, Brettspiele unverändert 22.
- Sammlung `spiele/wuerfelspiele/index.html`: die Karte (**14 → 13**).
- Suche `spiele/spieldaten.js`: Listeneintrag und Kurzbeschreibung.
- Mehrspieler `spiele/multiplayer-register.js`: der Tisch-Eintrag.
- `spiele/ergebnis-texte-uebersicht.md`: aus der Liste der Spiele mit
  gemeinsamem Hook (13 Spiele).
- Connector, beide Ablagen byte-gleich: die drei Tabellen in `angebot.go`
  (Kategorie, Name, Bot-fähig), der Eintrag in `wuerfelKatalog`
  (`wuerfel.go`), der Eintrag in `BOTS_SPIELE` (`connector.html`);
  Zählkommentare 14 → 13.
- Testtreiber (lokal, nicht im Repo): `spielzuege_test.go` (Klickfolge) und
  `tabellen_test.go` (Katalogtabelle).

**Erhalten:** die gemeinsame Würfelmaschine (`rahmen.js`, `online.js`,
`TGW.wurfDannWahl`), Würfelgrafiken und alle 13 übrigen Spiele der Sammlung;
die Treffer in `lob.js`, `pech.js`, `connector/lob.txt` und `pech.txt` sind
das Wort „dufte“ in Sprüchen und bleiben.

**Gemessen (Chromium, echter Seitenaufruf, lokal 8791):**
- `spiele.html`: **19** Karten in der Würfelkategorie, Kopfzahl 19, Kachel
  „19 Spiele“, „Alle 19 ansehen“, ARIA „Würfelspiele – 19 Spiele“; kein
  „Dufte“ im Dokument; Brettspiele weiter 22, 101 Karten insgesamt.
- `spiele/wuerfelspiele/index.html`: **13** Karten, kein Dufte-Link.
- `dufte-hundert.html` → **404**; Der Turm, Eins bis Sechzehn und Jule laden
  (200), keine JS-Fehler.
- `node --check` auf `spieldaten.js` und `multiplayer-register.js` grün;
  `gofmt -l` leer; `go build ./...` grün; `go test -run
  'Angebot|Tabellen|Spielzuege|Wuerfel|Bots'` ok (11,5 s / 11,1 s) in
  `connector` und `connector-online`.
- Projektweite Textsuche nach „dufte-hundert“/„Dufte Hundert“/„Dufte100“ in
  `spiele/`: keine Treffer außerhalb der Android-Bauartefakte, der Sicherung
  und alter Binaries.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json`
(gitignoriert, Bauartefakt), die APKs und die Playwright-Schnappschüsse.

## 28.11.2026 · Auf nach Boston ersatzlos entfernt

**Auftrag:** Das Würfelspiel „Auf nach Boston“ (Brettspiel-Ablage, Kategorie
Würfel, online über den Connector) vollständig aus TrashyGecko nehmen – Datei,
Karte, Listen, Connector- und Bot-Einträge. Kein Ersatz, keine leeren
Kategorien. Vorher gesichert: `sicherung/auf-nach-boston-2026-11-28/`
(36 Dateien, gespiegelte Pfade).

**Entfernt:**
- Spielseite `spiele/brettspiele/boston/boston.html` (einzige Fassung, keine
  eigenen Grafiken – das Verzeichnis ist damit leer und entfällt).
- Übersicht `spiele/spiele.html`: die Karte und alle vier Zählungen der
  Kategorie Würfelspiele (**21 → 20**: ARIA-Label, Kopfzahl, Kachel
  „20 Spiele“, „Alle 20 ansehen“).
- Suche `spiele/spieldaten.js`: Listeneintrag und Kurzbeschreibung.
- Mehrspieler `spiele/multiplayer-register.js`: der Tisch-Eintrag
  (id `boston`, API `boston`).
- `spiele/ergebnis-texte-uebersicht.md`: die Zeile zur Siegerliste.
- `spiele/brettspiele/regeln.css`: der Kommentarkopf nannte Boston als
  Nutzer der gemeinsamen Bausteine (jetzt 10.000, Mäxchen, Chicago, Shipcrew).
- Connector, beide Ablagen byte-gleich:
  - Spiel-Engine `boston.go` samt `boston_test.go`, Bot `bot_boston.go` samt
    `bot_boston_test.go`;
  - Route `/api/boston` (`server.go`), Feld `Room.Boston` (`types.go`);
  - drei Bot-Angebotstabellen und die Statusabfrage (`angebot.go`), die
    Bereitschaftsliste (`bereit.go`), der Eintrag in `SUPPORTED_GAMES`
    (`connector.html`);
  - Verlassen/Aufräumen (`leave.go`, drei Stellen), Lobby-Status (`lobby.go`),
    Umbenennen (`umbenennen.go`);
  - Testtreiber `spielzuege_test.go` und `tabellen_test.go`.
- Regressionstest `TestAbrechnungBostonBleibtStehen` (das Spiel gibt es nicht
  mehr); die übrigen elf Abrechnungstests bleiben.

**Erhalten:** die gemeinsame Würfelmaschine (`rahmen.js`, `online.js`), die
Würfelgrafiken und alle übrigen Spiele – auch Chicago, Shipcrew, 10.000 und
Mäxchen, die dieselben Regel-Bausteine und -Dateien nutzen.

**Gemessen (Chromium, echter Seitenaufruf, lokal 8791):**
- `spiele.html`: **20** Karten in der Würfelkategorie, Kopfzahl 20, Kachel
  „20 Spiele“, „Alle 20 ansehen“; kein „Boston“ mehr im Dokument; Brettspiele
  unverändert 22 Karten / 22 Spiele, insgesamt 102 Karten.
- `spiele/wuerfelspiele/index.html`: 14 Karten, kein Boston.
- `brettspiele/boston/boston.html` → **404**; Schach und Mahjong laden (200),
  keine JS-Fehler.
- `node --check` auf `spieldaten.js` und `multiplayer-register.js` grün;
  `gofmt -l` auf beiden Go-Bäumen leer; `go build ./...` grün;
  `go test -run 'Angebot|Tabellen|Spielzuege|Bereit|Leave|Umbenennen|Wuerfel'`
  ok (6,0 s / 5,7 s), `go test -run 'Abrechnung'` ok (0,17 s / 0,16 s) – je
  `connector` und `connector-online`.
- Projektweite Textsuche nach „boston“/„Boston“ in `spiele/`: keine Treffer
  außerhalb der Android-Bauartefakte, der Sicherung und alter Binaries.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json`
(gitignoriert, Bauartefakt), die APKs und die Playwright-Schnappschüsse.

## 28.11.2026 · Hohe Hausnummer ersatzlos entfernt

**Auftrag:** Das Würfelspiel „Hohe Hausnummer“ vollständig aus TrashyGecko
nehmen – Dateien, Karten, Listen, Connector-Einträge, Registrierungen. Kein
Ersatz, keine leeren Karten. Vorher gesichert:
`sicherung/hohe-hausnummer-2026-11-28/` (19 Dateien, beide Ablagen).

**Entfernt:**
- Spiel und Regelmodul: `spiele/wuerfelspiele/hohe-hausnummer.html`,
  `spiele/wuerfelspiele/spiele/hohe-hausnummer.js` – nur diese eine Fassung,
  keine weiteren Versionen außerhalb der Bauartefakte.
- Übersicht `spiele/spiele.html`: die Karte und alle vier Zählungen der
  Kategorie (Würfelspiele **22 → 21**, ARIA-Label, Kachel „21 Spiele“,
  „Alle 21 ansehen“). Achtung: Die Brettspiele haben ebenfalls 22 Spiele –
  die Kachel wurde gezielt über ihren Text getroffen, Brettspiele bleiben 22.
- Sammlung `spiele/wuerfelspiele/index.html`: die Karte (**15 → 14**).
- Suche `spiele/spieldaten.js`: Listeneintrag und Kurzbeschreibung.
- Mehrspieler `spiele/multiplayer-register.js`: der Tisch-Eintrag.
- Connector (beide Ablagen byte-gleich): die drei Tabellen in `angebot.go`
  (Kategorie, Name, online), der Eintrag in `wuerfelKatalog` (`wuerfel.go`) und
  in `BOTS_SPIELE` (`connector.html`); Zählkommentare 15 → 14.
- `spiele/wuerfelspiele/rahmen.js`: der Kommentar nannte das Spiel als Beispiel
  für `TGW.wurfDannWahl` (jetzt nur noch Rentmeister).
- `spiele/ergebnis-texte-uebersicht.md`: Kennung in der Liste (14 Spiele).
- Tests (lokal, nicht im Repo): `spielzuege_test.go`, `tabellen_test.go`.

**Erhalten:** die gemeinsame Würfelmaschine (`rahmen.js`, `online.js`,
`TGW.wurfDannWahl`), die Würfelgrafiken und alle 13 übrigen Würfelspiele; das
Modul hatte keine eigenen Grafiken.

**Gemessen (Chromium, echter Seitenaufruf):**
- `spiele.html`: **21** Karten in der Würfelkategorie, Kopfzahl 21, Kachel
  „21 Spiele“, „Alle 21 ansehen“; kein „Hohe Hausnummer“/`hohe-hausnummer`
  mehr im Dokument; Brettspiele unverändert 22, Kartenspiele 11,
  Denkspiele 15, Arcade 21, Quiz 1.
- `spiele/wuerfelspiele/index.html`: **14** Karten, kein Hausnummer-Link.
- `hohe-hausnummer.html` → **404**; „Jule“ lädt normal; keine JS-Fehler.
- `node --check` auf `spieldaten.js`, `multiplayer-register.js`, `rahmen.js`
  grün; `gofmt -l` auf allen geänderten Go-Dateien leer; `go build ./...` und
  `go test -run 'Angebot|Tabellen|Spielzuege|Wuerfel|Bots' ./...` in
  `connector` (**11,7 s**) und `connector-online` (**11,5 s**) grün.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json` (gitignoriert,
Bauartefakt), die APKs und die Playwright-Schnappschüsse in
`spiele/tests/...-snapshots`.

## 28.11.2026 · Die böse Drei ersatzlos entfernt

**Auftrag:** Das Würfelspiel „Die böse Drei“ vollständig aus TrashyGecko
nehmen – Dateien, Karten, Listen, Connector-Einträge, Registrierungen. Kein
Ersatz, keine leeren Karten. Vorher gesichert:
`sicherung/boese-drei-2026-11-28/` (18 Dateien, beide Ablagen).

**Entfernt:**
- Spiel und Regelmodul: `spiele/wuerfelspiele/boese-drei.html`,
  `spiele/wuerfelspiele/spiele/boese-drei.js` – nur diese eine Fassung, keine
  weiteren Versionen außerhalb der Bauartefakte.
- Übersicht `spiele/spiele.html`: die Karte und alle vier Zählungen der
  Kategorie (Würfelspiele **23 → 22**, ARIA-Label, Kachel „22 Spiele“,
  „Alle 22 ansehen“).
- Sammlung `spiele/wuerfelspiele/index.html`: die Karte (**16 → 15**).
- Suche `spiele/spieldaten.js`: Listeneintrag und Kurzbeschreibung.
- Mehrspieler `spiele/multiplayer-register.js`: der Tisch-Eintrag.
- Connector (beide Ablagen byte-gleich): die drei Tabellen in `angebot.go`
  (Kategorie, Name, online), der Eintrag in `wuerfelKatalog` (`wuerfel.go`) und
  in `BOTS_SPIELE` (`connector.html`); Zählkommentare 16 → 15.
- `spiele/ergebnis-texte-uebersicht.md`: Kennung in der Liste (15 Spiele).
- Tests (lokal, nicht im Repo): `spielzuege_test.go`, `tabellen_test.go`.

**Erhalten:** die gemeinsame Würfelmaschine (`wuerfelspiele/rahmen.js`,
`online.js`, `TGW.wurfDannWahl`, `TGW.plusMinusRunden`), die Würfelgrafiken und
alle 14 übrigen Würfelspiele; das Modul hatte keine eigenen Grafiken.

**Gemessen (Chromium, echter Seitenaufruf):**
- `spiele.html`: **22** Karten in der Würfelkategorie, Kopfzahl 22, Kachel
  „22 Spiele“, „Alle 22 ansehen“; kein „böse Drei“/`boese-drei` mehr im Dokument.
- `spiele/wuerfelspiele/index.html`: **15** Karten, kein Böse-Drei-Link.
- `boese-drei.html` → **404**; „Dufte Hundert“ lädt normal (Titel, Würfelknopf);
  keine JS-Fehler.
- `node --check` auf `spieldaten.js`, `multiplayer-register.js` grün;
  `gofmt -l` auf allen geänderten Go-Dateien leer; `go build ./...` und
  `go test -run 'Angebot|Tabellen|Spielzuege|Wuerfel|Bots' ./...` in
  `connector` (**12,0 s**) und `connector-online` (**11,6 s**) grün.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json` (gitignoriert,
Bauartefakt), die APKs und die Playwright-Schnappschüsse in
`spiele/tests/...-snapshots`.

## 28.11.2026 · Die böse Eins ersatzlos entfernt

**Auftrag:** Das Würfelspiel „Die böse Eins“ vollständig aus TrashyGecko
nehmen – Dateien, Karten, Listen, Connector-Einträge, Registrierungen. Kein
Ersatz, keine leeren Karten. Vorher gesichert: `sicherung/boese-eins-2026-11-28/`
(18 Dateien, beide Ablagen).

**Entfernt:**
- Spiel und Regelmodul: `spiele/wuerfelspiele/boese-eins.html`,
  `spiele/wuerfelspiele/spiele/boese-eins.js` – es gab nur diese eine Fassung,
  keine weiteren Versionen oder Kopien außerhalb der Bauartefakte.
- Übersicht `spiele/spiele.html`: die Karte und alle vier Zählungen der
  Kategorie (Würfelspiele **24 → 23**, ARIA-Label, Kachel „23 Spiele“,
  „Alle 23 ansehen“).
- Sammlung `spiele/wuerfelspiele/index.html`: die Karte (**17 → 16**).
- Suche `spiele/spieldaten.js`: Listeneintrag und Kurzbeschreibung.
- Mehrspieler `spiele/multiplayer-register.js`: der Tisch-Eintrag.
- Connector (beide Ablagen byte-gleich): die drei Tabellen in `angebot.go`
  (Kategorie, Name, online), der Eintrag in `wuerfelKatalog` (`wuerfel.go`) und
  in `BOTS_SPIELE` (`connector.html`); Zählkommentare 17 → 16.
- `spiele/ergebnis-texte-uebersicht.md`: Kennung in der Liste (16 Spiele).
- Tests (lokal, nicht im Repo): `spielzuege_test.go`, `tabellen_test.go`.

**Erhalten:** die gemeinsame Würfelmaschine (`wuerfelspiele/rahmen.js`,
`online.js`, `TGW.plusMinusRunden`), die Würfelgrafiken und alle 15 übrigen
Würfelspiele sowie sämtliche anderen Spiele. Keine fremde Datei angefasst;
eigene Grafiken hatte das Spiel keine.

**Gemessen (Chromium, echter Seitenaufruf):**
- `spiele.html`: **23** Karten in der Würfelkategorie, Kopfzahl 23, Kachel
  „23 Spiele“, „Alle 23 ansehen“; im Dokument kein „böse Eins“/`boese-eins` mehr.
- `spiele/wuerfelspiele/index.html`: **16** Karten, kein Böse-Eins-Link.
- `boese-eins.html` → **404**; „Hohe Hausnummer“ lädt normal (Titel, Würfelknopf);
  keine JS-Fehler.
- `node --check` auf `spieldaten.js`, `multiplayer-register.js` grün;
  `gofmt -l` auf allen geänderten Go-Dateien leer; `go build ./...` und
  `go test -run 'Angebot|Tabellen|Spielzuege|Wuerfel|Bots' ./...` in
  `connector` (**11,7 s**) und `connector-online` (**11,3 s**) grün.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json` (gitignoriert,
Bauartefakt), die alten APKs und die Playwright-Schnappschüsse in
`spiele/tests/...-snapshots` – sie zeigen den Stand vor dieser Änderung.

## 28.11.2026 · Beelzebub ersatzlos entfernt

**Auftrag:** Das Würfelspiel Beelzebub vollständig aus der Sammlung nehmen –
Dateien, Karten, Listen, Connector-Einträge, Registrierungen. Kein Ersatz, keine
leeren Stellen. Vorher gesichert: `sicherung/beelzebub-2026-11-28/` (21
Dateien, beide Ablagen).

**Entfernt:**
- Spiel und Regelmodul: `spiele/wuerfelspiele/beelzebub.html`,
  `spiele/wuerfelspiele/spiele/beelzebub.js`.
- Übersicht `spiele/spiele.html`: die Karte und die vier Zählungen der
  Kategorie (Würfelspiele **25 → 24**, „Alle 24 ansehen“).
- `spiele/wuerfelspiele/index.html`: die Karte der Sammlung (**18 → 17**).
- `spiele/spieldaten.js`: Suchzeile und Kurzbeschreibung.
- `spiele/multiplayer-register.js`: der Mehrspieler-Eintrag.
- Connector (beide Ablagen, byte-gleich): die drei Tabellen in `angebot.go`
  (Kategorie, Name, online), der Eintrag in `wuerfelKatalog` (`wuerfel.go`)
  und der Bot-Eintrag in `connector.html`; Zählkommentare 18 → 17.
- `spiele/ergebnis-texte-uebersicht.md`: Kennung in der Liste und der
  Beelzebub-Prüfpunkt.
- Kommentare, die Beelzebub als Beispiel nannten (`rahmen.js`, `leave.go`).
- Tests (lokal, nicht im Repo): `spielzuege_test.go`, `tabellen_test.go`.

**Erhalten:** die gemeinsame Würfelmaschine (`wuerfelspiele/rahmen.js`,
`online.js`, `TGW.plusMinusRunden`) und alle 17 übrigen Würfelspiele; die
`minus`-Vorlage wird weiter von Pärchen benutzt. Keine anderen Spiele,
Grafiken oder Bibliotheken angefasst.

**Gemessen (Chromium, echter Seitenaufruf):**
- `spiele.html`: **24** Karten in der Würfelkategorie, Kopfzahl 24,
  Kategorie-Kachel „24 Spiele“, „Alle 24 ansehen“; im ganzen Dokument kein
  „Beelzebub“ mehr, Spielesuche lädt.
- `spiele/wuerfelspiele/index.html`: **17** Karten, kein Beelzebub-Link.
- `beelzebub.html` → **404**; „Die böse Drei“ lädt normal (Titel, Würfelknopf,
  Regelmaschine vorhanden); keine JS-Fehler außer dem selbst erzeugten 404.
- `node --check` auf `spieldaten.js`, `multiplayer-register.js`,
  `rahmen.js` grün; `gofmt -l` auf allen geänderten Go-Dateien leer;
  `go build ./...` und `go test -run 'Angebot|Tabellen|Spielzuege|Wuerfel|
  Beelzebub|Bots' ./...` in `connector` (**12,2 s**) und `connector-online`
  (**11,9 s**) grün.

**Nicht angefasst:** die erzeugten Android-Kopien unter
`spiele/android/app/src/main/assets/www` samt `katalog.json` (gitignoriert,
Bauartefakt) und die alten APKs – sie enthalten den Stand vor dieser Änderung.

## 28.11.2026 · Chicago: neu geschrieben nach Schnittstelle 2.0

**Auftrag:** `spiele/brettspiele/chicago/chicago.html` vollständig überarbeiten
und auf den Standard 2.0 migrieren – eigenständiges Spiel, reparierter Bot mit
drei Stufen, drei Grafikstile, eigener Startbildschirm, Mehrspieler am Gerät,
Online über den Connector. Vorher gesichert:
`sicherung/chicago-2026-11-28/` (beide Ablagen, Doku).

**Was schon da war und blieb:** Regeln, Wertung und Phasen lagen im
Go-Server (`spiele/connector/chicago.go`, `bot_chicago.go`) und wurden 1:1 ins
Spiel portiert. Das alte `chicago.html` war rein servergetrieben
(`/api/chicago`, `?room&id`, Würfeln auf dem Server) und hatte keine eigene
Anzeige für direkte Starts; es ist ersetzt, nicht ergänzt.

**Neu im Spiel (1.639 Zeilen, 71.016 Bytes):**
- **Schnittstelle 2.0:** `window.Chicago`, Version **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, Ereignisse `chicago:bereit|ende|pausiert|weiter`.
  Kein `/api/`, kein `room`/`id` aus der Adresse, keine zweite Fassung.
- **Startbildschirm:** Modus (gegen Bots / mehrere am Gerät), Bot-Anzahl 1–5,
  Stufe, Spieler 2–6, drei Stil-Kacheln, Regeln im Klapptext; Speicher
  `chicago-modus|stufe|bots|spieler|stil`.
- **Tisch:** drei klickbare Würfel mit Punktbild, liegende Würfel mit „liegt“,
  Wert, Würfe übrig, „Es stehen“, tiefster Spieler, Bierfilz-Reihe mit
  Neu-Markierung, Spielerliste mit aktivem Rand, Hinweiszeile, Blätter für
  Runde, Ende und Pause. `prefers-reduced-motion` schaltet das Rollen ab.
- **Bot:** würfelt sichtbar über dieselben Aktionen wie ein Mensch
  (`botPruefen` → `planen`, 560 ms Denkpause, 760 ms vor dem Wurf), keine
  Punkte ohne Wurf. `leicht` behält 1 immer, 6 zu 70 %, 5 zu 35 %; `mittel`
  hält 1 und 6 und gibt als Vorleger ab 200 früh ab; `schwer` hält 1 und 6
  und gibt ab 140 ab.
- **Drei Stile:** `html[data-stil]` färbt Filz, Tisch, Würfel, Filze, Knöpfe,
  Blätter und Startbildschirm – `normal` grüner Filz mit Goldrand,
  `maedchen` Pastellrosa mit Herzen und Punkten, `buben` schwarzes Metall mit
  Gefahrenstreifen und Blutrot. Die Augen bleiben dunkel auf hellem Würfel.
- **Online:** Lobby mit „Runde eröffnen“, „Mitspielen“, „Bereit“, „Spiel
  starten“; `start({stil, online})` und `aktion("stand")` nehmen den Stand,
  Absichten gehen als `chicago:wurf|halten|weitergeben|drehen|weiter|neu|
  bereit-melden|start|create|beitreten` hinaus. Der Connector-Stil hat
  Vorrang, die eigene Stilwahl ist dort verborgen.

**Gemessen (Chromium, echter Seitenaufruf über den lokalen HTTP-Server):**
- Schnittstelle: `version` 2.0.0, eingefroren, `whenReady()` ok; `start('x')`
  → `konfiguration-muss-objekt-sein`, `{foo:1}` → `unbekanntes-feld`,
  `{modus:'drei'}` → `unbekannter-modus`, `{stufe:'x'}` → `unbekannte-stufe`,
  `{stufe:3}` → `stufe-muss-text-sein`, `{bots:0}` und `{bots:2.5}` →
  `botanzahl-muss-1-bis-5-sein`, `{spieler:1}` → `spieler-muessen-2-bis-6-sein`,
  `{stil:5}` → `stil-muss-text-sein`, `{online:'x'}` → `online-muss-objekt-sein`,
  `pause()` ohne Partie → `spiel-laeuft-nicht`, `aktion("quatsch")` →
  `unbekannte-aktion`, `aktion("wurf",5)` → `daten-muessen-objekt-sein`;
  `zustand()` blieb nach jedem Fehler gleich und liefert Kopien
  (eingeschleuster Spieler verschwindet wieder). `start({stil:'maedchen'})`
  allein: Startbildschirm bleibt, `data-stil` und Fläche
  `rgb(246,228,236)`, `stilWahl:false`.
- Wertung: alle **216** Würfe gegen die Sollrechnung geprüft, 0 Abweichungen
  (1 1 1 = 300, 6 6 6 = 180, 6 6 4 = 124, 1 6 2 = 162, 5 5 5 = 15).
- Bot-Partien, je eine ganze Partie mit zwei Bots, Stufe leicht/mittel/schwer:
  **29,9 s / 16,7 s / 11,1 s**, 7 / 7 / 6 Runden, alle in Phase 2 mit
  Verlierer beendet („Du verliert“), **Würfe je Runde 2,14 / 1,29 / 1,00** –
  die Stufen spielen messbar unterschiedlich. Kein Hänger: eine 7-s-Wache auf
  `tick` schlug nie an, 0 Konsolenfehler.
- Mehrspieler am Gerät: drei Spieler, Wurf → Wert 11, Weitergeben setzt
  „Spieler 2“ an den Zug, ganze Partie bis „Spieler 3 verliert“ durchgespielt.
- Pause/Stop: `pause()` zweimal → `{ok:true,pausiert:true}`, `resume()`
  zweimal → `{ok:true,pausiert:false}`, Ereignisse `chicago:pausiert` und
  `chicago:weiter` je einmal; `stop()` → `{ok:true}`, Startbildschirm zurück.
- Stile am Tisch: Seite `rgb(10,38,32)` / `rgb(246,228,236)` / `rgb(8,9,11)`,
  Tisch `rgb(15,52,44)` / `rgb(255,247,251)` / `rgb(17,19,24)`, Schrift in
  allen drei Atkinson Hyperlegible.
- Darstellung Handy 390 × 844: `scrollWidth` **390**, Seitenhöhe **844**
  (kein Scrollbalken), Startbildschirm 547 px mit SPIELEN bei 524 px,
  Würfel 115 px, Tisch 549 px, Knöpfe 42 px hoch, drei Spieler in der Liste.
- Online-Weg mit zwei Rahmen und gestubbtem Server: Lobby statt
  Startbildschirm, Stand mit Würfeln 6/1/4 → Wert 164, „Es stehen 60“,
  Würfelwahl → `chicago:halten {indizes:[0]}`, „WEITERGEBEN“ →
  `chicago:weitergeben`, Endstand → `chicago:ende` **genau einmal** (auch beim
  zweiten gleichen Stand), `stop()` → `{ok:true,ignoriert:true}`.
- Connector-Brücke (gestubbter Server, echter Rahmen): `chicagoBrueckeAn`
  meldet sich an, „Runde eröffnen“ → `POST /api/chicago?room=…&action=create`,
  danach `GET …&id=…`, Stand erscheint im Rahmen (Würfel 6/6/4, Wert 124, drei
  Spieler, „1 / 4 vergeben“), „Weitergeben“ → `POST …&action=weitergeben`
  mit `{"id":"p0"}` und erneutem `GET`. 0 Seitenfehler.
- Go: `weitergeben` ohne Würfel auf dem Tisch war gesperrt (nach dem
  Liegenlassen ohne Würfe ging nichts mehr) und der Bot gab bei erschöpften
  Würfen auf; beides behoben, `TestChicagoWeitergebenNachLiegenlassen` und
  `TestChicagoBotGibtBeiErschoepftenWuerfenAb` neu,
  `go test -run Chicago ./...` in `connector` grün (2,3 s).
- `node --check` auf dem ausgelösten Spielskript und auf dem
  Connector-Skript grün.

**Grenze:** Der echte Connector-Server (bzw. die EXE) wurde für den
Online-Test nicht gestartet – die Brücke lief gegen einen gestubbten Server im
echten Rahmen; ein zweites echtes Gerät gab es nicht.

**Sicherung/Ablagen:** `sicherung/chicago-2026-11-28/` in beiden Ablagen;
`chicago.html`, `chicago.go`, `bot_chicago.go`, `chicago_test.go` und beide
`connector.html` sind in beiden Ablagen byte-gleich.

## 28.11.2026 · Schiffe versenken: vollständiges Seeschlacht-Spiel

**Auftrag:** `spiele/brettspiele/schiffe/schiffe.html` zum hochwertigen
Seeschlacht-Spiel ausbauen – Brett, Schiffe, Effekte, drei Stufen, drei
Stile, vier Spielmodi, Schnittstelle 2.0 erhalten. Vorher gesichert:
`sicherung/schiffe-2026-11-28/` (beide Ablagen, Doku).

**Was schon da war und blieb:** 10 × 10, Flotte 5/4/3/2/1 mit den fünf
PNG-Grafiken (als Daten-URI eingebettet), Setzen/Drehen/Ziehen, Bot mit
`leicht|mittel|schwer`, Schnittstelle 2.0 mit Ereignissen und die
Online-Brücke des Connectors. Regeln, Trefferlogik (`botTreffer`) und
Bot-Rechnung (`botZiel`) sind unverändert.

**Neu im Spiel (2.108 → 2.879 Zeilen, 314.033 Bytes):**
- **Zwei Spieler am Gerät:** eigener Modus `zwei`. Beide stellen
  nacheinander auf, dazwischen und nach jedem Fehlschuss deckt `#uebergabe`
  das ganze Brett ab („Gerät an Spieler 2 geben“). Treffer behalten den Zug,
  Wasser gibt ihn ab, der Name des Spielers steht am eigenen Feld, das
  Gegnerfeld bekommt bei Zug einen Goldrand.
- **Zufallsaufstellung:** `aufstellung:"zufall"` beim Start und der Knopf
  „Zufällig“ in der Aufstellung; Verschieben danach bleibt möglich.
- **Flottenleiste:** alle fünf eigenen und gegnerischen Schiffe mit
  Trefferpunkten und „versenkt“, dazu „x von 5 seebereit“ bzw.
  „x von 5 versenkt“.
- **Trefferstellen:** ein Rumpfstück mit Brandloch sitzt genau im
  getroffenen Kästchen (auch auf dem eigenen Feld); versenkte Schiffe
  liegen als ganzes Wrack mit allen Trefferstellen auf dem Feld.
- **Effekte:** Wellen über dem Wasser, Spritzer beim Fehlschuss, Fontäne
  mit Rauch beim Treffer, Untergang mit Blasen und Absacken. Drei
  verschiedene Töne über WebAudio (kein Abspielmaterial): Wasser, Treffer,
  Versenken; Schalter „♪ Ton“ (`schiffe-ton` gespeichert).
- **Grafik:** ab 1000 px stehen beide Felder nebeneinander, die Sprüche
  dazwischen; darunter bleibt es untereinander. `maedchen` ist pastellrosa
  mit Delfin, Muschel und Meerjungfrau und hellen Schiffsaufklebern, `buben`
  ist dunkles Stahlmeer mit roten Kanten und entsättigten Schiffen, `normal`
  bleibt tiefblau. `prefers-reduced-motion` schaltet alle Animationen ab.
- **Schnittstelle:** `start({modus,aufstellung})`, `einstellungen()` mit
  `modi:["bot","zwei"]` und `aufstellungen:["selbst","zufall"]`,
  `zustand()` mit `aufstellung` und `uebergabe`, Aktionen `zufall`,
  `uebergabe` und `ton {an}`. Unbekannte Werte antworten
  `unbekannter-modus` bzw. `unbekannte-aufstellung`, ohne den Zustand zu
  ändern. `start({stil})` allein stellt weiter nur die Ansicht um – jetzt
  auch während einer Partie (der Connector schiebt den Stil nach).

**Gemessen (Chromium, eigener HTTP-Server, echter Seitenaufruf):**
- Schnittstelle: `version` 2.0.0, eingefroren, `whenReady()` ok; `start('x')`
  → `konfiguration-muss-objekt-sein`, `{foo:1}` → `unbekanntes-feld`,
  `{modus:'drei'}` → `unbekannter-modus`, `{aufstellung:'x'}` →
  `unbekannte-aufstellung`, `{stufe:'x'}` → `unbekannte-stufe`,
  `{stufe:3}` → `stufe-muss-text-sein`, `pause()` ohne Partie →
  `spiel-laeuft-nicht`, `aktion("quatsch")` → `unbekannte-aktion`,
  `daten:"x"` → `daten-muessen-objekt-sein`; `zustand()` blieb nach jedem
  Fehler gleich und liefert Kopien.
- Bot-Partie: Zufallsaufstellung 5/5, `fertig` → `spiel`. Ganze Partie
  gespielt: **verloren** nach 91 Schüssen (Bot Leicht), `schiffe:ende` mit
  `{grund:"verloren",tick:180,…}` genau einmal vor der Ergebniskarte.
  Sieg-Test (Testhilfe liest die Botflotte nur zum Zielen): 15 Treffer,
  5 versenkt, „Gewonnen!“, `:ende {grund:"gewonnen"}`. `zustand().feind`
  enthält nur `name` und `beschuss`, keine Schiffslage.
- Zwei Spieler: Übergabe nach der Aufstellung (`uebergabe:true`, Schießen
  gesperrt), Wechsel nach Wasser per Klick („Wasser bei F6“, Spieler 2 am
  Zug, eigene Flotte von Spieler 2 sichtbar), Treffer behält den Zug
  („Treffer auf A1 – Spieler 2 schießt noch einmal“), 15 gezielte Treffer →
  „Spieler 1 hat alle fünf Schiffe von Spieler 2 versenkt“, `:ende` mit
  `tick:15`.
- Bot-Stufen: alle drei schießen im Spiel (je 1 Schuss nach dem ersten
  Fehlschuss). Engine-Messung 400 Partien je Stufe unverändert **94,6 /
  68,8 / 63,5** Schüsse bis alle fünf versenkt (Trefferquote 15,9 / 23,5 /
  26,1 %); `botZiel(beschuss,rest,zufall,stufe)` nennt keine Flotte.
- Drehen: `rotate(90deg)`, gesetztes Fünfer-Schiff 92 × 247 px, Überlappen
  antwortet `aktion-nicht-erlaubt` und ändert nichts.
- Effekte: Treffer → 1 × `.schaden` und `.fx-treffer`; Versenken →
  `.fx-versenkt` und Wracks auf dem Feindfeld.
- Stile am Brett: Wasser `rgb(12,44,62)` / `rgb(246,195,218)` /
  `rgb(7,13,18)`, Rahmenverlauf und Schiffsfilter je Stil verschieden;
  `prefers-reduced-motion` → `animation-name:none`.
- Darstellung: PC 1280 × 800 → beide Felder **367 × 367** (Kästchen
  36,5 px), Spruchband 236 px dazwischen, Leiste 1050 px, kein
  Querscrollen, Seite 1226 px. Handy 390 × 844 → Feld **248 × 248**
  (Kästchen 24,6 px), Leiste 274 × 112 px, `scrollWidth` 390, Startseite
  657 px hoch, STARTEN endet bei 660 px (im Bild). 0 Konsolenfehler,
  `node --check` auf dem ausgelösten Skript grün.
- Online-Weg mit einer nachgebauten Connector-Brücke (zwei Rahmen, dieselben
  Aufrufe `start({stil,online})` + `aktion("stand")` und Ereignisse
  `schiffe:zug|setzen|neu`): kein Startbildschirm, Aufstellen über
  `schiffe:setzen`, Schuss über `schiffe:zug`, Marken auf beiden Feldern,
  Zugwechsel nach Wasser, Stilwechsel während der Partie, Wiederbeitritt
  nach Neuladen stellt Brett, Marken und Phase wieder her, versenktes
  Schiff als Wrack aus den 3er-Läufen („1 von 5 versenkt“), `stop()`
  antwortet `{ok:true,ignoriert:true}`. **Grenze:** der echte
  Connector-Server wurde dafür nicht gestartet (Go-Code unverändert; sein
  Start öffnet ein Browserfenster), und es gab kein zweites echtes Gerät.

**Sicherung:** `sicherung/schiffe-2026-11-28/` (schiffe.html beider
Ablagen, SPIELE-SCHNITTSTELLE.md, ENTWICKLUNGSSTAND.md vor dem Umbau).
**Ablagen:** beide gleich (2.879 Zeilen, 314.033 Bytes; LF-Fassung
311.155 Bytes, md5 `9caf5195d376dbfcba0c5578a8761f16`).

## 28.11.2026 · Frogger: Schnittstelle 2.0 (`window.Frogger`)

**Auftrag:** Das nächste Spiel nach dem Standard. In `SPIELE-SCHNITTSTELLE.md`
stand Frogger als einziges Spiel noch unter „Noch ohne öffentliche
Schnittstelle“.

**Neu:** `spiele/frogger/frogger.html` meldet `window.Frogger`, Version
**2.0.0**, eingefroren – `version`, `bereit`, `whenReady()`, `start()`,
`einstellungen()`, `zustand()`, `startbildschirm()`, `stop()`, `pause()`,
`resume()`, `aktion(name, daten)` und die Ereignisse
`frogger:bereit|ende|pausiert|weiter`. Aktionen: `richtung {x,y}` (ein Satz,
nur im Lauf), `start`, `pause`, `weiter`, `neu`. `tick` zählt die Sätze seit
Partiebeginn, `zustand()` nennt dazu `leben`, `zeit`, `buchten`, `huepfend`,
`levelAnzahl`, `stil`; `extras` sind die fünf Buchten. Spielmechanik, zwölf
Level, Grafik, Tasten, Touch, Vollbild und die Speicher (`frogger-rekord`,
`frogger-erreicht`) sind unverändert; die Datei wuchs von 1.750 auf 1.945
Zeilen (Schnittstelle, Zähler, vier Ereignisse).

**Stil:** `start({stil})` allein stellt nur die Ansicht um und lässt den
Startbildschirm stehen (so kann der Connector `TGStil` übergeben, ohne eine
Partie zu beginnen); ohne Connector gilt weiter `tg-stil`.

**Gemessen (Chromium, 1280×800, eigener HTTP-Server, echter Seitenaufruf):**
`version` `2.0.0`, `whenReady()` → `{ok:true,version:"2.0.0"}`, eingefroren;
`start({level:4})` → `{ok:true,level:4,levelAnzahl:12}`; `start('x')` →
`konfiguration-muss-objekt-sein`, `start({foo:1})` → `unbekanntes-feld`
(`feld:"foo"`), `start({level:13})` und `{level:"3"}` →
`level-muss-1-bis-12-sein`, zweiter Start → `spiel-laeuft`, `pause()` ohne
Partie → `spiel-laeuft-nicht`, `aktion("springen")` → `unbekannte-aktion`,
Diagonale, `0/0` und fehlende Daten → `aktion-nicht-erlaubt`, `daten:"x"` →
`daten-muessen-objekt-sein` – der Zustand blieb jedes Mal gleich.
`start({stil:"maedchen"})` ließ den Startbildschirm stehen (`data-stil`
`maedchen`, Fläche `rgb(246,228,236)`), zurück auf `klassisch` ebenso.
Ein Satz über `aktion` setzte `tick` 0 → 1 mit `richtung {0,-1}`, die
Pfeiltaste danach 1 → 2 (ein Eingabe-Seam). `pause`/`resume` meldeten
`pausiert:true/false` und feuerten `frogger:pausiert` und `frogger:weiter`
mit `tick`; drei Sätze in die Straße kosteten alle drei Leben, `frogger:ende`
kam vor der Ergebniskarte mit
`{grund:"verloren",punkte:0,level:1,levelAnzahl:12,tick:3}`; `stop()` setzte
auf die Auswahl zurück (`startbildschirm:true`, kein `:ende`), `aktion("neu")`
startete Level 1 mit `tick:0`. **0 Konsolenfehler**, `node --check` auf dem
ausgelösten Skript grün, beide Ablagen byte-gleich (md5 `d6a6f638…`).
Der Connector wurde nicht angefasst: Frogger ist ein Einzelspieler-Spiel und
holt sich die Ansicht selbst über `spiele/stil.js`; `SPIEL_API_NAMEN` bleibt
deshalb unverändert.

**Sicherung:** `sicherung/frogger-2026-11-28/frogger.vor.html` (nicht mehr vorhanden) und
`frogger.documents.vor.html` (beide vorherigen Fassungen).

## 27.11.2026 · Smileys: 583 im Bestand, 500er-Grenze entfernt, Vorschauen laden in Sicht

**Auftrag:** Der Smiley-Ordner ist gewachsen, die Anleitung sprach noch von
„höchstens 500“. Bestand prüfen, Grenze weg, beide Ablagen gleichziehen,
veröffentlichen.

**Bestand:** **583 Grafiken, 112,1 MB** – 342 PNG, 216 GIF, 24 WebP, 1 JPG.
Ohne Ordner 379, xxx 68, böse 56, love 37, tanz 15, tiere 15, traurig 13.
Die Documents-Ablage hatte 573, das Repo 275; 298 Dateien kamen aus Documents
ins Repo. Zehn alte `s (n)`-Grafiken lagen nur im Repo (klein, eigener Inhalt)
und stehen jetzt in beiden Ablagen – nichts gelöscht, umbenannt oder ersetzt.
Alle 583 Dateien mit gültigem Bildkopf (PNG/GIF/WebP/JPEG), **0 defekt, 0
leer**, keine über 1 MiB (größte `MyLittleDevil-07.gif`, 1.040.801 B). Bekannte
Doppelung: `love/love (1).webp` = `xxx/xxx (4).webp` (12.358 B) – zwei gewollte
Einträge, nichts angefasst.

**Ursache der fehlenden Einträge:** `smilies.go` (connector und
connector-online, beide Ablagen) brach das Einlesen bei
`smileyMaxAnzahl = 500` ab – mitten in der Ordnerreihenfolge. Deshalb fehlten
83 Grafiken, und welche, hing vom Dateisystem ab. Grenze ersatzlos entfernt;
die 1-MiB-Grenze je Datei bleibt. Die Anleitung `s (1).md` nennt jetzt 583
und keine Obergrenze mehr.

**Zweiter Fehler beim Messen:** Beim Öffnen des Auswahlfensters holte der
Browser 392 von 583 Bildern auf Vorrat (89,4 MB in 1,5 s) – bei GIFs bis 1 MB
am Handy unbrauchbar. `connector.html` legt die Adresse jetzt in `data-src`
und lädt per IntersectionObserver (Wurzel = Raster, 240 px Vorlauf) nur die
Kacheln in Sicht.

**Geprüft am laufenden Connector (Port 8770, frischer Bau):**

- `GET /api/smilies`: **583 Einträge**, 74.551 B, 12–14 ms, 0 doppelte Namen,
  Arten und Kategorien wie oben.
- PC 1400×900: Fenster nach **71 ms** da, 583 Kacheln, davon 63 geladen
  (**20,0 MB** statt 89,4 MB); nach Durchscrollen **583/583 geladen, 0 kaputt**.
  Reiter „Alle · böse · love · tanz · tiere · traurig · xxx · Ohne Ordner“;
  Suche „love (3“ → 2 Treffer, Reiter „böse“ → 56. `böse/böse (1).gif`
  eingefügt, gesendet und im Chat geladen; 4 Nachrichten in 862 ms;
  0 Konsolenfehler.
- Handy 390×844: Fenster nach **91 ms**, 583 Kacheln, 54 geladen, Panel
  374×340 px bei top 56 (im Bild), Raster scrollt 5.623 von 5.874 px, Senden
  mit Grafik ok, kein Querscrollen, 0 Konsolenfehler.
- Die Spamgrenze des Chats bleibt unverändert (5 Nachrichten je 10 s,
  `chat.go`): ein Lauf mit 20 Nachrichten lief erwartungsgemäß in 429 – kein
  Smiley-Problem.
- `go vet ./...` 0 in beiden Paketen; `go test -count=1 ./...` connector
  **201,5 s, ok** (kein Go-Test berührt Smilies).

**Ablagen:** byte-gleich – `spiele/connector/smilies` mit 584 Dateien
(583 Grafiken + `s (1).md`, das per `.gitignore` außerhalb des Repos bleibt),
`smilies.go` und `connector.html` in `connector` und `connector-online`.
Sicherung vorher: `arbeit/sicherung/2026-11-27-smilies-573/` (altes
`smilies.go`, alte Anleitung, alter ENTWICKLUNGSSTAND, Repo-Dateiliste).
Die laufende `trashygecko-connector.exe` war von geöffneten Instanzen gesperrt
und ist deshalb nicht neu gebaut – lokal zeigt sie bis zum Neubau weiter 500.
Neubau: `go build -o trashygecko-connector.exe .`, dann Connector neu starten.

## 27.11.2026 · Risiko: Kampf auf der Karte, Würfelmarken, Bot-Charaktere, Tastatur

**Auftrag:** Das Risiko sollte taktisch und optisch nach vorn: nachvollziehbare
Kämpfe mit Würfelanimation, Erklärungen bei ungültigen Zügen, eigenständige
Computergegner, mehr Tiefe in Mädchen und Buben. Der Normal-Stil musste die
Referenz bleiben, Schnittstelle 2.0 und Online-Weg unangetastet.

**Normal-Stil bleibt pixelgleich**

- Sicherung (`sicherung/risiko-2026-11-27-stufe2/` (nicht mehr vorhanden)) und neue Fassung mit
  demselben exportierten Spielstand bei 1400×950 gerendert: ganze Seite
  `bbox=None`, Kartenspalte 812×417 `bbox=None` – 0 abweichende Pixel.
- Alle neuen Kartenelemente (Kampfpfeil, Ring, Funken, Blitz, Randschmuck)
  liegen in eigenen Gruppen, sind im Ruhezustand unsichtbar bzw. per CSS
  `display:none` und werden nach dem Kampf wieder entfernt.

**Kampf wird sichtbar**

- `kampfZeigen(von, nach, ergebnis)` zeichnet einen Pfeil vom Angreifer zum
  Ziel (mit Spitze), einen Einschlagring auf dem Ziel und bei einer Eroberung
  acht Funken plus einen kurzen Weißblitz über dem eroberten Gebiet. Die
  Gruppe räumt sich nach 1,15 s selbst ab; ein Test nach 1,4 s findet
  0 Kampfelemente.
- Farben je Welt: Normal Goldbeige, Mädchen `#e2709b`, Buben `#ff5a4a`.

**Würfel**

- Während des Wurfs wirbeln beide Gruppen mit wechselnden Augen (Takt 85 ms,
  versetzte Animation), nach 600 ms steht das Ergebnis.
- `wuerfelMarken()` markiert je Vergleich: gewonnene Würfel mit Goldring
  (`box-shadow` + 2 px hoch), verlorene gedimmt und kleiner, überzählige
  Würfel blass. Gemessen: Wurf 6·4 gegen 5·2 → 2 Sieg- und 2 Verlustmarken;
  Wurf 4·1 gegen 5·1 → 0 Sieg-, 2 Verlustmarken beim Angreifer.
- Beim neuen Spiel und beim Zurück zur Startseite räumt `kampfLeeren()` alte
  Würfel, Texte und den Hinweis weg (vorher stand der letzte Kampf noch da).

**Ungültige Züge werden erklärt**

- Neuer Toast über der Karte (`#hinweisToast`, 3,6 s, `role="status"`), keine
  feste Fläche. Gemessene Texte: „Nordwest-Territorien gehört Computer 1.
  Armeen lassen sich nur auf eigene Gebiete setzen.“, „Alaska hat nur eine
  Armee – eine muss immer zurückbleiben.“, „Grönland ist keine direkte Grenze
  von Alberta.“, dazu Hinweise für Nachrücken, fehlenden Vorrat, fremde
  Gebiete beim Verschieben und die eine Verschiebung je Zug.

**Computergegner**

- Vier Handschriften, reihum je Bot: **Eroberer**, **Wächter**, **Stratege**,
  **Hitzkopf**; sie stehen in der Spielerliste und in der Startvorschau.
- Wirkung: Eroberer mag schwache Nachbarn (d ≤ 2) und Fronten, Wächter
  verstärkt bedrohte Grenzen und greift vorsichtiger an, Stratege bevorzugt
  klare Übermacht und Kontinentbonus, Hitzkopf greift früher und auch gegen
  stärkere Gegner an. Schwellen: Hitzkopf −0,12, Eroberer −0,06, Wächter +0,10.
- Gemessen (5 Spieler, Schwer, gleicher Spielstand): vier Bots wählten vier
  verschiedene Ziele (Sibirien→Mongolei, Indien→Südostasien,
  Ostafrika→Zentralafrika, Indonesien→Westaustralien).
- Drei volle Partien: Leicht 6 Runden/171 Angriffe, Mittel 12/204,
  Schwer 13/195 – sichtbar unterschiedliches Spiel.

**Bedienung**

- Tastatur: **A** greift an, **Enter** löst die Hauptaktion der Phase aus,
  **Esc** schließt Regeln/Sieg oder löscht die Auswahl, **←/→** wandern durch
  die eigenen Gebiete (mit Hinweis „Gebiet · Armeen“), **F** Vollbild. In den
  Regeln steht jetzt eine Zeile dazu; Eingabefelder bleiben ausgenommen.
- Handy 390×844: Karte 364×386 mit Zoom, Truppenzahl 11,1 px,
  `scrollWidth` 390 = kein Querscrollen, keine Skriptfehler.

**Mädchen und Buben**

- Mädchen: Krone, Sterne und Herzen am Kartenrand (rosa `#c46b91`), weiche
  Chips; Buben: Klingen, Blutspritzer und Totenkopf am Rand (`#93302f`),
  dazu weiter die dunkle Karte und der rote Rand.
- Die Buben-Spielerfarben sind jetzt Rot, Stahl, Messing, Grau, Violett und
  Rost – das alte Olivgrün (`#577b4d`) ist raus, wie gefordert kein Grün.

**Online-Weg**

- `Risiko.fern`/`fernStand` unverändert im Vertrag; der Serverstand markiert
  die Würfel jetzt ebenfalls (gemessen 2 Sieg / 2 Verlust bei 6·4 gegen 5·2).
- **Behoben:** Im Online-Betrieb lief die Würfelanimation weiter und
  überschrieb den Serverwurf; außerdem blieb `sperre` gesetzt. Jetzt stoppt
  der Online-Angriff das Wirbeln, zeigt „Angriff läuft …“ und gibt die
  Bedienung frei; `fernStand` setzt die Sperre ebenfalls zurück.
- `exportieren`/`laden` führen zusätzlich `sieger` und je Spieler
  `charakter`; Rundlauf geprüft.

**Geprüft (27.11.2026)**

- 34 von 34 Prüfungen im Browsertest (Playwright/Chromium): direkter Start,
  volle Partie bis zum Sieg-Overlay, Hinweise, Würfel, Kampfgrafik, Tastatur,
  drei Stufen, Bot-Charaktere, drei Stile, Handy, Pixelvergleich.
- 6 von 6 Prüfungen zum Online-Weg mit Mock (`fern`, `fernStand`, A-Taste).
- `node --check` auf dem ausgelagerten Spielskript: 0 Fehler.
- **Nicht geprüft:** echter Connector-Raum mit zwei Geräten, echtes Vollbild
  auf einem Gerät, kompletter Durchlauf aller sechs Modi in den neuen Stilen.

---

## 27.11.2026 · Risiko: neue Startseite, Mädchen- und Buben-Welt, drei Bot-Stufen

**Auftrag:** Das bestehende Risiko erhielt eine eigene Startseite, zwei neue,
selbstständige Spielwelten und klar unterscheidbare Computergegner. Der
Normal-Spielstil musste optisch exakt die Referenz bleiben; Regeln, Karten,
Mehrspielerbetrieb und Connector-Anbindung durften nicht verloren gehen.

**Normal-Stil unverändert**

- Keine neuen Farben, Formen oder Animationen im normalen Spiel. Alle neuen
  Regeln hängen ausschließlich an `html[data-risiko-stil="maedchen"]` oder
  `[data-risiko-stil="buben"]`; das Kartenemblem ist im Normal-Stil
  `display:none`.
- Nachweis: Sicherung und neue Fassung mit demselben exportierten Spielstand
  bei 1600×900 gerendert. Die Screenshots
  `vergleich/final-alt.png` und `vergleich/final-neu.png` sind pixelgleich
  (Pillow/ImageChops: keine Differenz, `bbox=None`). Zusätzlich wurde die
  Sicherung bei 1280×900 gegen die neue Spielfeldansicht geprüft.
- Die neue Startseite ist erlaubt neu gestaltet; der laufende Normal-Stil
  bleibt davon getrennt.

**Startseite**

- Titel `RISIKO`, eigene Vorschaukarten für Normal, Mädchen und Buben,
  Spielerzahl 2–6, einstellbare Zahl menschlicher Spieler, Bot-Stärke
  Leicht/Mittel/Schwer, Namensliste, Startknopf, Kurzregeln und
  Spielmöglichkeiten (Weltherrschaft, Schnellspiel, Kontinentkrieg,
  Geheime Mission, Hauptstadtkrieg, Teamkrieg).
- Jede Stilwahl zeigt eine eigene Vorschau; die Startseite übernimmt den
  gewählten Stil. Ein vom Connector übergebenes `start({stil})` hat Vorrang
  und blendet die Stilwahl aus, sodass keine doppelte Auswahl entsteht.
- Direktstart ohne Connector bleibt möglich; die Auswahl wird nicht erzwungen.

**Mädchen**

- Pastellrosa, Flieder, Mint und Creme, weiße Truppenchips mit roséfarbenem
  Rand, Kronen-/Herz-/Sternemblem, Herzstaub und sanfte Kartenanimation.
- Eigene Farben für Spieler, Panels, Knöpfe, Würfel, Karten, Log und
  Sieg-/Niederlagekarte; Truppenzahlen und Gebietsnamen bleiben dunkel und
  gut lesbar.

**Buben**

- Dunkle Stahl-/Aschefarben, rote und blaue Gebiete, schwarze Truppenchips,
  rot glühende Auswahl, Rauch-/Funkenanimation, stilisierte Blutspritzer an
  den Kartenrändern und rote Treffer-/Eroberungseffekte. Keine realistischen
  Wunden oder Körperteile.
- Panels, Knöpfe, Würfel, Karten, Log und Ergebnisoverlay nutzen dieselbe
  düstere Metallsprache; Informationen bleiben kontrastreich.

**Bots**

- Lokale Stufen heißen jetzt `leicht`, `mittel`, `schwer`. Leicht würfelt
  bewusst ungenau und lässt Chancen aus; Mittel bewertet Eroberungschance,
  Kontinentfortschritt und Risiko; Schwer plant Nachbargebiete, Fronten,
  Gegenangriffe, Verteidigung und langfristige Kontinente/Missionen. Die
  Entscheidungsfunktionen (`kiVerstaerkungNote`, `kiAngriffsWert`,
  `kiBesteAttacke`, `kiVerschieben`) sind je Stufe unterschiedlich; die
  Würfel selbst werden nicht manipuliert und Bots sehen nur öffentliche
  Nachbar- und Gebietsdaten.
- Bot-Stärke, Spielerzahl und Menschenzahl sind auf der Startseite und über
  `start({anzahl, menschen, stufe})` einstellbar.

**Schnittstelle und Mehrspieler**

- `window.Risiko` bleibt Schnittstelle 2.0 mit `version`, `bereit`,
  `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`,
  `stop`, `pause`, `resume` und `aktion`; `zustand()` ergänzt `richtung` und
  `einstellungen()` `level`/`levelAnzahl`. `start({stil})` setzt nur den Stil,
  `start()` ohne Argumente startet lokal bzw. zeigt online den Serverstand.
- `risiko-fern.js` bleibt unverändert und kompatibel: Online wird weiterhin
  ausschließlich der Serverstand über `fernStand` gespiegelt; lokale Aktionen
  werden über `FERN.sende` weitergereicht. Connector-Dateien führen `Risiko`
  in `SPIEL_API_NAMEN`.

**Geprüft**

- Vollständige Partie gegen Bots (2 Spieler, 1 Mensch, Schwer): 26 Runden,
  295 Angriffe, 50 Ticks, Mensch 47 Gebiete, Bot 0; Sieg-Overlay und
  Neustart funktionierten. Zusätzlich je eine vollständige Partie mit Leicht,
  Mittel und Schwer (Ergebnisse variierten: Leicht/Mittel/Schwer 15/15/19
  Runden).
- Startkonfigurationen 2–6 Spieler mit 1–6 Menschen, alle sechs Modi,
  Kartentausch (+4 Armeen aus drei Infanteriekarten), Würfel/chance,
  Verstärkung, Angriff/Nachrücken/Verschieben, Sieg und Neustart.
- Startseite direkt, Stilübergabe per API (Stilwahl verschwindet), Mädchen-
  und Bubenansicht, Handy 390×844 ohne Seiten-Querscrollen und mit
  automatischem Kartenzoom, Desktop 1280×900.
- Keine JavaScript-Konsolenfehler in den geprüften Ansichten.

**Nicht geprüft**

- Echter Online-Raum mit zwei getrennten Sitzungen und echte Connector-
  Einladung; die Brücke wurde nur mit einem nachgebildeten Serverstand
  geprüft. Vollbild konnte in der Vorschau nicht in den echten Fullscreen
  wechseln (Button vorhanden, Browser verweigerte den Wechsel).

**Dateien/Sicherung**

- Geändert: `spiele/brettspiele/risiko/risiko.html`,
  `spiele/connector/connector.html`, `spiele/connector-online/connector.html`;
  `risiko-fern.js` blieb unverändert. Beide Risiko-Ablagen wurden gespiegelt.
- Sicherung: `C:\Users\DarkP\Documents\arbeit\sicherung\risiko-umbau-2026-11-27\`
  (Original `risiko.html` und `risiko-fern.js`).

---

## 27.11.2026 · Arkanoid 2.0: Startseite, drei Welten, Kanonen, Tastatur und Balance

**Auftrag:** Das bestehende Arkanoid deutlich aufwerten, ohne gute vorhandene
Grafik, Extras oder Mechanik zu verlieren: eigene Startseite, drei
eigenständige Grafikstile, zwei sichtbare Kanonen, vollständige Tastatur- und
Maussteuerung ohne vorherigen Klick, bessere Extras, spürbare
Schwierigkeitsgrade, sauberer Ablauf und eine Darstellung, die vom kleinen
Handy bis zum großen PC passt.

**Startseite und Auswahl**

- Eigene Startseite mit Titel, animierter Spielfeld-Vorschau, drei
  Stil-Kacheln (Normal, Mädchen, Buben), drei Schwierigkeitskarten,
  Steuerungsübersicht, Extras/Level/Kanonen-Merkmalen und Startknopf.
- Der Stil wird lokal als `arkanoid-stil` gemerkt, die Stufe als
  `arkanoid-stufe`. Ein vom Connector übergebener Stil hat Vorrang, wird
  nicht gespeichert und blendet die eigene Stilwahl aus. `start({stufe})`
  oder `start({level})` startet eine Partie; `start({stil})` setzt nur den
  Stil. Keine doppelte Auswahl.
- Die Schnittstelle 2.0 ist vollständig: `window.Arkanoid`, Version
  `2.0.0`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`,
  `startbildschirm`, `stop`, `pause`, `resume`, `aktion` sowie die Ereignisse
  `arkanoid:bereit|ende|pausiert|weiter`. `zustand()` liefert jetzt auch
  `bricks`, `schüsse`, `bälle`, Paddle- und Ballwerte.

**Drei Welten (nicht nur Umfärbung)**

- **Normal:** grün-goldene Arcade-Welt, facettierte Edelsteinplatten mit
  Lichtkante, Punkten für Trefferpunkte und Riss-/Blitz-Effekten.
- **Mädchen:** creme-rosa Bonbonwelt mit runden Steinen, Herzen, Glitzer,
  Lippenstift-Schläger und eigener Hintergrundanimation.
- **Buben:** fast schwarzes Neon-Stahlfeld mit Messraster, kantigen
  Leuchtsteinen, Metallsteg und Energieeffekten; die vorhandene
  Metallkugel-/Metallsteg-Idee wurde weitergeführt.
- Steine, Hintergrund, Ball, Schläger, Kanonen, Extras und Rahmen sind je
  Stil unterschiedlich; Maße, Punkte und Tempo bleiben gleich.

**Kanonen und Extras**

- Das Laser-Extra zeigt zwei kleine Kanonen links und rechts am Schläger.
  Beide feuern gleichzeitig nach oben, mit sichtbaren Geschossen, eigener
  Form/Farbe je Stil, Trefferprüfung an Steinen, 0,22 s Schussrate und
  höchstens 28 Geschossen. Nach Ablauf des Extras verschwinden Kanonen und
  Geschosse wieder.
- Alle elf vorhandenen Extras bleiben erhalten: E (breiter), K (schmaler),
  C (Ball klebt), L (Laser), D (drei Bälle), S (langsam), F (schnell),
  T (durchdringend), G (Schild), P (Extraleben), B (Bonus). Jedes hat ein
  eigenes Symbol und eine sichtbare Restzeit.

**Steuerung und Ablauf**

- Pfeiltasten und A/D bewegen, Leertaste startet/löst aus, Enter startet und
  bestätigt, X oder Strg schießt, P pausiert. Funktioniert nach Levelwechsel,
  Lebensverlust und Neustart ohne vorherigen Mausklick.
- Maus und Touch bleiben erhalten; Touch zieht den Schläger und tippt den
  Ball los. Auf der Startseite steht die Tastaturbelegung.
- Pause/Fortsetzen, Levelwechsel, Ballverlust, Game Over, Neustart,
  Rekordanzeige, Ton und Vollbild sind geprüft. Level 10 beendet die Partie
  mit `gewonnen`; Game Over meldet `verloren`.

**Schwierigkeitsgrade (gemessen, Level 1)**

| Stufe | Leben | Schläger | Steine | Ballstart |
|---|---:|---:|---:|---:|
| Leicht | 4 | 104 px | 37 | 268 + Level |
| Normal | 3 | 84 px | 50 | 298 + Level |
| Schwer | 2 | 70 px | 60 | 338 + Level |

Leicht lässt zusätzlich Felder aus und hat mehr Extra-Chancen; Schwer hat
eine Extrareihe und weniger Extra-Chancen. Die Werte bleiben über die Partie
konstant.

**Geprüft (Chromium/Playwright, lokaler HTTP-Server, kein Testcode in der
Auslieferung)**

- **Startseite:** 18/18 Prüfungen; sieben Größen von 1280×800 bis 320×568
  ohne Seiten- oder Innenüberlauf, Startknopf jeweils sichtbar; drei
  Stil-Klicks, lokale Speicherung, API-Fehlerfälle und Kopien von `zustand()`
  geprüft.
- **Partie:** 10/10 Prüfungen; Enter-Start ohne Maus, Leertaste, Pfeil/A/D,
  Maus, Pause/Fortsetzen, vollständige Partie bis Game Over (Leben
  4→3→2→1→0), genau ein `arkanoid:ende`, Neustart mit Enter und erneuter
  Ballstart.
- **Darstellung:** drei Stile auf 390×844 mit Spielfeld 369×400, kein
  Querscrollen; Maus und Touch bewegen den Schläger; Vollbild betreten und
  mit Escape verlassen.
- **Spielbetrieb:** Bot-Partien erreichten Level 2, Levelwechsel und
  Fortsetzung; Laser-Extra: zwei Kanonen, zwei gleichzeitige Schüsse,
  verschwinden nach Ablauf. Drei-Bälle-Extra erzeugte drei Bälle.
- **Extras instrumentiert:** 13/13 Prüfungen auf einer temporären Kopie
  (`arkanoid-test.html`, danach gelöscht): E 84→126 px, K 84→59 px, C aktiv,
  L zwei Schüsse, D drei Bälle, P +1 Leben, B +350 Punkte, S exakt 72 %,
  F exakt 128 %, T und G aktiv. Die ausgelieferte Datei enthält keinen
  Prüfhaken.
- **Connector:** echte Connector-Seite auf Port 8766, Arkanoid im
  Spielrahmen geöffnet; `start({stil})` kam an, Mädchen/Buben/Normal wurden
  im laufenden Spiel umgeschaltet, Startknopf startete die Partie. Der
  Connector-Eintrag `Arkanoid` steht in beiden `SPIEL_API_NAMEN`-Listen
  beider Ablagen.
- **Nicht geprüft:** ein physisches Handy/Tablet (nur Touch-Emulation), eine
  vollständige Partie bis Level 10/`gewonnen` (der Abschluss wurde über den
  Game-Over-Weg geprüft), und ein echtes Vollbild auf einem Mobilgerät.
  Kein Commit, Push oder Deployment.

**Dateien/Sicherung:** `spiele/arkanoid/arkanoid.html` in beiden Ablagen,
byte-gleich, **94.535 B / 2.659 Zeilen**, SHA-256
`ec5f2459755f9dae0785facad7f0b8f87f62c2fa9fc95e987be753d4b54cb647`.
Connector-Dateien beider Ablagen: SHA-256
`5925013c0d9dc5a157c6373cc99ec69543c12b739b58f33947d1d429bc5c4aba`.
Ausgangssicherung: `arbeit/sicherung/arkanoid-umbau-2026-11-27/arkanoid.html`
(58.504 B, SHA-256 `1eaa06efa789cb009c9f468b991f3ec3db798416d803dd61b4455dedc1e92956`).
Temp-Testdateien lagen ausschließlich unter `arbeit/temp/arkanoid` und wurden
entfernt; die Sicherung bleibt.

---

## 27.11.2026 · Pac-Man: Touch-Steuerung nur mobil, vier Eckboni respawnen

**Auftrag:** Die Touch-Steuerung ausschließlich für Mobilgeräte anzeigen und
fest unten rechts schweben lassen. Die vier großen Eckboni sollen nach dem
Einsammeln jeweils nach acht Sekunden an ihrer Originalposition zurückkehren.
Grafik, Geschwindigkeit, Geister-KI, Levelaufbau und die übrige Mechanik
bleiben unverändert.

**Touch-Steuerung**

- Das Pad wurde aus `.seitenleiste` und dem Spielfeld-Grid direkt in den
  `body` verschoben. Damit hängt seine feste Position nicht von einem
  transformierten oder scrollenden Vorfahren ab.
- Die Basisregel ist jetzt `display:none`. Sichtbar wird es nur über
  `@media (hover:none) and (pointer:coarse)`, also auf Geräten ohne Mauszeiger;
  auf dem Startbildschirm bleibt es ebenfalls ausgeblendet.
- `position:fixed` mit `env(safe-area-inset-right)` und
  `env(safe-area-inset-bottom)` hält es unten rechts im sichtbaren Bereich.
  Die Viewport-Angabe enthält außerdem `viewport-fit=cover`, damit die
  Safe-Area-Werte auf iPhones tatsächlich ankommen.
  Die früheren 148 px Reservierung im Hochformat und die eigene Pad-Spalte
  im Querformat sind entfernt; das Spielfeld wird durch das Pad weder
  verkleinert noch verschoben.
- Die Tasten bleiben mit `clamp(48px…60px)` auch auf kleinen Displays
  erreichbar; das Pad bleibt über dem Spielfeld schwebend.

**Eckboni**

- `pillenLaden()` legt für jede der vier `o`-Kraftpillen einen eigenen Eintrag
  in `bonusTimer` mit `{x,y,rest}` an. Beim Einsammeln setzt nur die betroffene
  Pille ihren Timer auf acht Sekunden.
- `bonusUpdate(dt)` zählt die vier Restzeiten unabhängig herunter und setzt
  genau die eingesammelte Pille an ihrer gespeicherten Position auf `2`
  zurück, sofern das Feld noch leer ist. `offenePillen` wird dabei erhöht.
- `pillenLaden()` wird bei neuem Spiel und bei jedem Levelstart aufgerufen und
  setzt `bonusTimer` vollständig zurück; alte Timer können dadurch nicht in
  eine neue Runde laufen. Die bestehende Fressbarkeit von sieben Sekunden und
  die Geistermechanik wurden nicht verändert.

**Geprüft (Chromium, lokaler HTTP-Server)**

- **Layout/Bedienung: 57/57 Prüfungen bestanden.** PC 1280×900, 900×700 und
  ein schmaler Desktop 390×844 ohne Touch: Pad jeweils `display:none`, keine
  Layoutfläche. Mobil 390×844, 844×390 und 320×568: Pad `display:grid`,
  `position:fixed`, direkt im `body`, unten rechts und vollständig im
  Viewport. Das Canvas blieb nach dem Ausblenden des Pads pixelgleich; der
  Body reservierte keine 148 px mehr.
- **Boni: 42/42 Prüfungen bestanden.** Jede der vier Ecken einzeln
  eingesammelt: eigene Restzeit acht Sekunden, andere Timer unberührt, vor
  acht Sekunden noch weg, danach genau an der Originalposition, keine
  Doppelung. Zwei Boni nacheinander respawnten unabhängig; dieselbe Ecke
  funktionierte in zwei Runden; ein Neustart nach zwei Sekunden setzte alle
  vier Boni zurück und hinterließ keine alten Timer.
- **Geister:** Während der Fressbarkeit ergab eine erzwungene Berührung +200
  Punkte und Heimweg; nach sieben Sekunden führte dieselbe Berührung zum
  Lebensverlust. Keine Konsolen- oder Seitenfehler.
- **Spielende: 4/4 Prüfungen bestanden.** Drei Lebensverluste führten zur
  sichtbaren GAME-OVER-Meldung; „Nochmal“ startete mit drei Leben, Level 1
  und 0 Punkten neu; keine Konsolenfehler.
- **Testweise Instrumentierung:** Die Bonustests liefen auf einer externen
  Testantwort mit einem temporären Hook, damit die vier Timer und Positionen
  direkt geprüft werden konnten. Die ausgelieferte `pacman.html` enthält
  keinen Testcode; die Layout- und Bedientests liefen direkt auf ihr.
- **Nicht geprüft:** ein echtes physisches Smartphone/Tablet; die mobilen
  Läufe waren Chromium-Emulationen mit Touch und `pointer:coarse`.

**Dateien/Sicherung:** `spiele/pacman/pacman.html` in beiden Ablagen,
byte-gleich (SHA-256 `7d9b7ca25d6c0a98ed4ce58091b7b65f1c2ef06fab5697896517648b5f4cdaa4`).
Ausgangssicherung: `arbeit/sicherung/pacman-2026-11-27-touch-bonus/`.
Kein anderes Spiel und keine allgemeinen Spielsysteme geändert. Push und
Deployment wurden nicht ausgeführt.

---

## 27.11.2026 · Mensch ärgere dich nicht: Parkuntergrund auf Parkmitte, Mädchen ohne Wasser

**Auftrag:** Den zusätzlichen Grafik-Layer um die Parkplätze in allen vier
Ecken richtig ausrichten. Im Mädchenstil alle Wasserläufe ersatzlos entfernen
und die grüne Fläche in der Mitte durch eine passende Farbe ersetzen.
Parkplätze, Hintergrundgrafiken, Figuren, Mechanik und Schnittstelle 2.0
bleiben unverändert.

**Ursache**

- Die Parkkreise, die Figuren und die Eckmedaillons lagen bereits richtig bei
  `1,25/2,75` Zellen, also mit der Mitte bei `2,0` Zellen.
- Der zusätzliche Untergrund-Layer (die große 3×3-Platte mit Rand, Eckpunkten,
  Rosetten bzw. Schrauben und Zierlinien) wurde dagegen noch mit
  `x + s / 2` bzw. `y + s / 2` gezeichnet. Das ist die Mitte des 3×3-Feldes
  bei `1,5` Zellen – eine halbe Zelle links und oben von den Parkkreisen.
  Deshalb hing diese Ebene in jeder Ecke nach links oben.

**Umgesetzt**

- In `startbereichNormal`, `startbereichMaedchen` und `startbereichBuben`
  liegt der Untergrund jetzt auf `px = x + (PARK_MITTE - s / 2)` und
  `py = y + (PARK_MITTE - s / 2)`. Damit sind Platte, Rand, Eckpunkte,
  Rosetten, Schrauben und die kleinen Zierlinien um die Parkmitte zentriert.
- **Nicht verschoben:** `PARKPLATZ` (die vier Parkkreise), `mx/my`
  (Rosenmedaillon), die großen Eckmedaillons, alle Figuren, Felder,
  Laufwege und Zielbahnen. Sie behalten ihre bisherige Lage.
- **Mädchenstil:** `zierratMaedchen` samt Aufruf und der unbenutzte
  Gradient `m-wasser` sind vollständig entfernt. Damit sind alle Flüsse,
  Uferlinien, Kiesel und Blätter weg; es wurden keine Ersatzlinien oder
  Wellen hinzugefügt. Die übrige Welt (Himmel, Sonne, Wiese, Muster) bleibt.
- **Mitte:** Die vormals grüne Spielfläche `m-wiese` ist jetzt ein warmes
  Rosenholz mit den Stopps `#704654`, `#4a2c39`, `#281621`. Sie passt
  zwischen die Pflaumenflächen der Parkplätze und das Pergament der Felder.

**Geprüft**

- **Alle vier Ecken in allen drei Stilen**, PC **1280×900** und Handy
  **390×844**: Die Untergrundmitten liegen exakt bei
  `145,45/145,45` (oben links), `654,55/145,45` (oben rechts),
  `145,45/654,55` (unten links) und `654,55/654,55` (unten rechts).
  Die Parkmitten sind dieselben Werte; Abweichung **0,00** in x. In
  Mädchen/Buben liegt die gemessene Kreis-Mitte durch Schatten und Glanz
  höchstens **0,9** Einheiten tiefer, die Platte selbst exakt auf `2,0`.
- **Mädchen:** `document.querySelectorAll` findet **0** Elemente mit
  `url(#m-wasser)`, `#5fa8a1`, `#153f3f` oder `#d6eee4`. Der Zierrat-Layer
  fehlt vollständig (64 statt 65 SVG-Gruppen); die Wasserläufe sind damit
  restlos entfernt, nicht nur überdeckt.
- **Mitte:** Gradient `m-wiese` mit den drei oben genannten Stopps; kein
  Grün mehr in der Spielfläche.
- **Layout:** Brett **741×741** bei 1280×900, **380×380** bei 390×844;
  `scrollWidth` jeweils gleich der Fensterbreite, kein Querscrollen.
  Keine Konsolen- oder Seitenfehler in sechs Läufen.
- **Mechanik/Schnittstelle:** `MenschAergereDichNicht.version` ist
  **2.0.0**. Ein erzwungener Sechserzug (`MaenDebug.setze({wurf:6})`, dann
  `aktion('figur',{figur:1})`) setzte die erste Figur von `0` auf `6`;
  danach war der Würfel wieder leer. Keine Fehler.
- **Nicht geprüft:** Eine vollständige Partie wurde für diese reine
  Grafikänderung nicht erneut durchgespielt.

**Sicherung:** `arbeit/sicherung/menschaerger-2026-11-27-parkplatz-wasser/`
(beide Ablagen vor der Änderung, SHA-256
`cba74a5a4ed071ed55d4899564c0e69ee9208794c21892456b20ff83e38f160d`).
Bilder: `arbeit/screens/maen-parkplatz-wasser-ecken-normal.png`,
`…-maedchen.png`, `…-buben.png` (PC) sowie
`…-ecken-handy-normal.png`, `…-ecken-handy-maedchen.png`,
`…-ecken-handy-buben.png`; Brettbilder
`arbeit/screens/maen-parkplatz-wasser-pc-normal.png`, `…-maedchen.png`,
`…-buben.png`.

**Dateien:** `spiele/brettspiele/menschaerger/menschaerger.html` in beiden
Ablagen, `ENTWICKLUNGSSTAND.md`.

---

## 27.11.2026 · Pac-Man: großes PC-Feld, Daumensteuerung, ruhigeres Tempo

**Auftrag:** Pac-Man gezielt überarbeiten: großes PC-Spielfeld, feste
Daumensteuerung rechts unten am Handy, spürbar langsameres Spieltempo,
dunklerer Mädchenstil, Start/Pause/Neustart/Ende im Spiel und vollständige
Schnittstelle 2.0. Normal- und Bubenstil sowie Labyrinth, Punkte, Leben,
Geisterregeln und Kraftpillen bleiben erhalten. Keine anderen Spiele ändern.

**Umgesetzt**

- **PC-Layout:** `main` ist jetzt bis 1440 px breit; das Spielfeld sitzt in
  einer großen Bühne, Status und Hinweis stehen darüber, die Steuerung und
  der Tastaturhinweis in einer schmalen rechten Leiste. Das Seitenverhältnis
  bleibt exakt 19:21 und wird aus dem freien Platz berechnet. Gemessen:
  **1280×800 → Feld 586×648**, Bühne 964×666; **1920×1080 → Feld 839×928**,
  Bühne 1121×946; kein Abschneiden, kein Querscrollen.
- **Startbildschirm:** eigener Bereich mit Titel, Figurenvorschau, kurzer
  Erklärung, Grafikstilwahl (Normal/Mädchen/Buben), großem Startknopf und
  aufklappbaren Regeln. Der Spielbereich ist bis zum Start verborgen. Die
  Wahl wird unter `pacman-stil` gemerkt; beim direkten Start ist sie sichtbar,
  bei einem von außen übergebenen Stil nicht.
- **Handysteuerung:** Das Steuerkreuz sitzt fest rechts unten
  (`position:fixed`, Safe-Area-Abstand), nicht mehr mittig über dem Feld.
  Gemessen bei 390×844: Feld 360×397, Pad **175,8×108,4 px** bei
  x 204,2/y 725,6 (rechts 380, unten 834), kein Überlappen. Bei 320×568:
  Feld 243×269, Pad 156×99; bei 260×563 (150-%-Zoom-Ersatz): Feld 230×254,
  Pad 156×99, kein Überlappen. Querformat 844×390: Feld 256×284, Pad 152×92,
  Tasten 48×44 px, ebenfalls ohne Überlappen. Im Querformat sitzt das Pad
  rechts neben der Bühne.
- **Tempo tatsächlich langsamer:** Pac-Man **6,1 → 3,6 Kacheln/s** (Level-
  Zuwachs 1,2 → 0,75, pro Level 0,2 → 0,12). Geister **5,2/5,02/4,84/4,66 →
  3,15/3,00/2,85/2,70 Kacheln/s** (Level-Zuwachs 1,4 → 0,6, pro Level 0,18 →
  0,10), Heimweg **9 → 4,8**; Angstfaktor bleibt 0,62. Geändert ist die in
  `bewegePac`/`bewegeGeist` benutzte Geschwindigkeit, nicht nur die Animation.
  Gemessen: Pac-Man 72 px in 1 s = **3,6 Kacheln/s**; Geister im geraden Lauf
  rund 3,0–3,3 Kacheln/s (Rasterabtastung).
- **Grafik:** Normal und Buben bleiben in ihrer vorhandenen Zeichenwelt.
  Der Mädchenstil wurde von Leuchtrosa auf **dunkles Rosenholz** umgestellt:
  Seitenfläche `#9a446a → #6d2948 → #3b1228`, Bühne `#240b18`, Wände
  `#c07a9c/#8f4a6c/#6d3250/#4a2038`, Punkte warmgold, Figuren hell und klar
  erkennbar. Der Start-Pac-Man ist jetzt ein echter Kreis mit Mund und Auge
  statt eines Dreiecks. Keine neuen Dekorationen im Spielfeld.
- **Schnittstelle 2.0:** `window.PacMan` mit `version 2.0.0`, `bereit`,
  `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`,
  `pause`, `resume` und `aktion`. Erlaubtes Startfeld nur `stil`
  (`normal`/`maedchen`/`buben`); ein reiner `start({stil})` richtet nur die
  Welt ein. Aktionen `richtung`, `start`, `pause`, `weiter`, `neu`; Ereignisse
  `pacman:bereit|ende|pausiert|weiter`. Pause/Weiter sind idempotent,
  `zustand()`/`einstellungen()` liefern Kopien, Fehlercodes nach Schnittstelle.
- **Connector:** `PacMan` steht jetzt in `SPIEL_API_NAMEN` beider
  `connector.html`; der Connector ruft `start({stil})` auf. Die eigene
  Stilwahl bleibt dort verborgen; ein Connector-Stil hat Vorrang, auch vor
  einer im Spiel gespeicherten Wahl. Keine CDN- oder Netzabhängigkeit.

**Geprüft**

- **PC 1280×800 und 1920×1080**, Handy **390×844, 320×568, 260×563** und
  Querformat **844×390**, jeweils alle drei Stile: Feld vollständig sichtbar,
  Seitenverhältnis erhalten, kein Querscrollen, Pad innerhalb des Viewports
  und ohne Überlappung mit dem Feld. Startbildschirm bei 390 und 320 ohne
  Scrollen; Stilwahl bleibt nach Neuladen erhalten (Mädchen getestet).
- **Tastatur:** Pfeil links bewegt Pac-Man (190 → 145,6 px in 600 ms),
  Pfeil hoch wird angenommen; Pause/Weiter-Knopf wechselt `laeuft → pause →
  laeuft`; „Neu“ startet sofort eine neue Runde, „Start“ öffnet den
  Startbildschirm. Keine Konsolen- oder Seitenfehler.
- **Touch:** Tipp auf das rechte Pad-Feld bewegt Pac-Man (390: 190 → 227,2 px
  in 500 ms; 320 und Querformat ebenso); Pad ist sichtbar und erreichbar.
- **Schnittstelle:** Version/`whenReady`; `start({stil})` ohne Start;
  unbekannter Stil → `normal`; fremdes Feld, falscher Typ und laufende Partie
  liefern die vorgesehenen Fehler; `pause`/`resume` zweimal hintereinander
  antworten mit demselben Pausenzustand; `aktion` prüft Richtung und Felder;
  Kopien bleiben unabhängig; Ereignisse `bereit`, `pausiert`, `weiter` und
  `ende` wurden beobachtet. Ein Testlauf bis **GAME OVER** (3 Leben, 130
  Punkte, „Nochmal“) und drei kurze Neustart-Runden (je 60 Punkte) liefen ohne
  Fehler; Kraftpille an der Ecke: 130 Punkte, 3 Leben.
- **Connector:** Pac-Man im Rahmen geöffnet, `stilAnSpiel()` meldet Erfolg;
  Mädchen aus dem Connector kommt an (`stil:maedchen`, `stilWahl:false`,
  Kachel verborgen), Startknopf startet die Partie; Connector `klassisch`
  überschreibt eine gespeicherte Mädchenwahl auf `normal`. Die statische
  Connector-Prüfseite meldete nur die erwarteten 501/404 des nicht laufenden
  Go-Backends, keine Pac-Man-Skriptfehler.

**Offen / Grenzen**

- Kein vollständiger Levelabschluss und keine Frucht wurde separat
  durchgespielt; Levelstruktur, Punkte, Leben, Kollisionen, Geisterregeln und
  Kraftpillen wurden nicht umgebaut. Ein echter Browser-Zoom wurde nicht
  separat gemessen; 260×563 diente als 150-%-Ersatz für 390×844.
- **Nicht gepusht, nicht deployed.** Nur der Commit folgt nach den Tests.

**Sicherung:** `arbeit/sicherung/pacman-2026-11-27/` (GitHub- und
Homepage-Kopie vor der Änderung). Bilder: `arbeit/screens/pacman-*.png`.

**Dateien:** `spiele/pacman/pacman.html` in beiden Ablagen;
`spiele/connector/connector.html` und `spiele/connector-online/connector.html`
(nur `PacMan` in der API-Liste); `ENTWICKLUNGSSTAND.md`.

---


## 27.11.2026 · Mensch ärgere dich nicht: Eckmedaillons an die Figuren gesetzt

**Auftrag:** Die Spielfiguren wieder in ihre ursprünglichen Parkplätze
setzen und die Hintergrundgrafiken der vier Ecken daran ausrichten – nicht
umgekehrt. Nur diese Korrektur; Mädchenstil, Blinken, Würfelposition,
Spielmechanik, Laufwege, Bots und Schnittstelle 2.0 bleiben unverändert.

**Ursache und Umgesetzt**

- Die letzte Änderung hatte `PARKPLATZ` von `1,25/2,75` auf `0,75/2,25`
  Zellen verschoben. Dadurch standen die Figuren links oben im 3×3-Feld,
  passend zu den bereits links oben stehenden Medaillons. Das ist
  rückgängig gemacht.
- **Figuren:** `PARKPLATZ` liegt wieder exakt bei `1,25` und `2,75` Zellen,
  also mit der Mitte bei `2,0` Zellen. Die vier Parkplätze sind damit wieder
  die ursprünglichen; die Startfelder und Laufwege sind unverändert.
- **Eckgrafiken:** Die zentralen Medaillons/Symbole sitzen jetzt bei
  `2,0` Zellen, nicht mehr bei `1,5`. Das betrifft den Stern (Normal), das
  Rosenmedaillon samt Symbol (Mädchen) und das Symbol (Buben) in allen vier
  Ecken.
- **Sichtbare Bildmitte:** Neu ist `zentriereEckSymbol(basis)`: Nach dem
  Einsetzen wird die sichtbare SVG-Zeichnung über ihre `getBBox()`-Mitte
  ausgerichtet. Dadurch verschieben leere Ränder bzw. asymmetrische Formen
  wie Krone und Kleeblatt die optische Mitte nicht.
- **Unverändert:** Mädchenstil, Normal-/Bubenstil, Blinkanimation,
  Würfelposition in der Brettmitte, Regeln, Laufwege, Bots, Mehrspieler und
  Schnittstelle 2.0.

**Geprüft**

- **PC 1280×800 und Handy 390×844**, jeweils **Normal, Mädchen und Buben**,
  jeweils alle vier Ecken (`yellow`, `green`, `blue`, `red`).
- **Figuren:** 12 Figuren in den Parkplätzen exakt auf den vorgesehenen
  Mittelpunkten, maximale Abweichung **0,00** SVG-Einheiten; die übrigen
  4 Figuren stehen erwartungsgemäß auf den Startfeldern und wurden nicht
  verändert. Geprüfte Parkplatzmitten:
  `yellow 145,45/145,45`, `green 654,55/145,45`,
  `blue 145,45/654,55`, `red 654,55/654,55`.
- **Grafiken:** sichtbare Symbolmitte bzw. Medaillonmitte in allen vier
  Ecken und allen drei Stilen exakt auf der jeweiligen Parkplatzmitte;
  maximale Abweichung **0,00**.
- Keine Konsolen- oder Seitenfehler; keine Figuren wurden verschoben, um
  einen Grafikfehler zu kaschieren. Sichtprüfung aller vier Ecken in beiden
  Größen über die Bilder unten.
- **Nicht geprüft:** Eine vollständige Partie wurde für diese reine
  Ausrichtungsänderung nicht erneut durchgespielt; Regeln und Spielablauf
  sind nicht angefasst.

**Sicherung:** `arbeit/sicherung/menschaerger-ecken-2026-11-27/` (beide
Ablagen vor der Änderung). Bilder: `arbeit/screens/maen-ecken-normal-pc.png`,
`…-maedchen-pc.png`, `…-buben-pc.png`, `…-normal-handy.png`,
`…-maedchen-handy.png`, `…-buben-handy.png`.

**Dateien:** `spiele/brettspiele/menschaerger/menschaerger.html` in beiden
Ablagen, `ENTWICKLUNGSSTAND.md`.

---

## 27.11.2026 · Mensch ärgere dich nicht: Würfel wieder in der Brettmitte

**Auftrag:** Den Würfel auf PC und Handy zurück in den freien zentralen
Bereich des Spielfelds holen – nicht in die Fußzeile, nicht links oder rechts
unten. Die zuletzt umgesetzten Eckpositionen, Stile, Blinkanimation,
Spielmechanik, Bots, Mehrspieler und Schnittstelle 2.0 bleiben unverändert.

**Umgesetzt**

- **Ursprüngliche Position wiedergefunden:** In der früheren Fassung lag der
  Würfel absolut mit `left:50%;top:50%;transform:translate(-50%,-50%)` im
  Brettbereich. Genau diese zentrale Overlay-Position ist wiederhergestellt.
- **Markup:** Der Würfel steht jetzt als `.wuerfel-mitte` innerhalb von
  `.buehne` direkt über dem SVG-Brett. Er wird nicht mehr im `.fuss`
  gerendert; die Fußzeile enthält nur noch Meldung und Spielerkarten.
- **Responsiv:** Die Position bindet an die Mitte des Brettbereichs, nicht an
  eine feste Pixelkoordinate. Die Würfelgröße bleibt 56 px am PC, 50 px bei
  höchstens 520 px Breite und 42 px in flachen Fenstern; Maus- und
  Touch-Bedienung sowie die Touchfläche bleiben erhalten.
- **Fußzeile:** Auf schmalen Fenstern stehen Meldung und Karten jetzt in zwei
  Zeilen statt in drei; unter dem Brett entsteht kein zusätzlicher
  Würfelbereich.
- **Unverändert:** Ecken und Figuren, dunkler Mädchenstil, Normal- und
  Bubenstil, Blinkanimation, Regeln, Laufwege, Bots, Mehrspieler und
  Schnittstelle 2.0.

**Geprüft**

- **1280 × 800:** Brett 641 × 641 px, Würfel 56 × 56 px, beide Mittelpunkte
  exakt `(640, 379,95)`; Abstand dx/dy **0**. Würfel vollständig im Brett,
  `footerContainsDie` **false**, Fußzeile 7,5 px unter dem Brett.
- **390 × 844:** Brett 380 × 380 px, Würfel 50 × 50 px, Mittelpunkte beide
  `(195, 402,23)`; dx/dy **0**. Keine Figur überlappt den Würfel; die
  Fußzeile beginnt 140,3 px unter dem Brett, kein Querscrollen.
- **Alle drei Stile** (Normal, Mädchen, Buben) auf PC und Handy: Würfel jeweils
  sichtbar und zentriert, keine Konsolen- oder Seitenfehler.
- **Kleinere Größen und Zoom:** 320 × 568, 844 × 390 (quer) sowie 260 × 562
  (entspricht 150 % Zoom auf 390 × 844) und 195 × 422 (200 % Zoom): Würfel
  jeweils mittig im Brett, vollständig sichtbar, kein Querscrollen. Bei
  200 % bleibt die Touchfläche 42 × 42 px.
- **Bedienung:** PC-Mausklick und Handy-Touch auf den Würfel starten den Wurf
  (`phase` `wartenWurf` → `wurfLaeuft`, Klasse `rollt`, Meldung „Der Würfel
  rollt …“). Trefferpunkt ist der Würfel selbst.
- **Nicht geprüft:** Eine vollständige Partie wurde für diese reine
  Positionsänderung nicht erneut durchgespielt; Regeln und Spielablauf wurden
  nicht angefasst.

**Sicherung:** `arbeit/sicherung/menschaerger-wuerfel-2026-11-27/` (beide
Ablagen vor der Änderung). Bilder: `arbeit/screens/maen-wuerfel-mitte-pc.png`,
`arbeit/screens/maen-wuerfel-mitte-handy.png`.

**Dateien:** `spiele/brettspiele/menschaerger/menschaerger.html` in beiden
Ablagen, `ENTWICKLUNGSSTAND.md`.

---

## 27.11.2026 · Gold Miner: Nuggets, Gestein und klarer Startbildschirm

**Auftrag:** Die Startseite von Gold Miner auf das Nötige reduzieren und
Gold sowie Steine als echte, plastische Objekte zeichnen – ohne Änderung an
Seil, Haken, Treffern, Einholen, Punkten, Zeit, Leveln, Schnittstelle oder
Mehrspieler.

**Umgesetzt**

- **Startseite:** Die Marke „Arcade · ein Spieler“ sowie der Erklärungstext,
  die Steuerungsliste und die Info-Karten unter der Grafikstil-Auswahl sind
  entfernt. Es bleiben Titel, kurze Unterzeile, Minenvorschau, die drei
  Stile **Normal / Mädchen / Buben**, die Startfunktion und die
  Vollbild-/Rückwege. Die Inhalte werden vertikal gleichmäßig verteilt; auf
  flachen Geräten bleibt der Startknopf sichtbar.
- **Gold:** Jedes Stück bekommt beim Anlegen eine feste, aus seinem Startwert
  erzeugte Silhouette aus 10–12 Punkten mit drei Buckeln, einer tiefen Kerbe
  und unterschiedlicher Streckung. Dazu kommen eine helle, kantige
  Goldfacette, eine zweite kleine Facette, eine dunkle Unterseite,
  Goldadern, eingesprengte Körner und zwei scharfe Glanzpunkte. Die Pfade
  werden einmal als `Path2D` gebaut und nicht pro Bild neu erzeugt.
- **Stile der Nuggets:** Normal warmes Amber-/Goldbraun, Mädchen ein
  gedämpftes Roségold mit warmem Goldkern, Buben ein kräftiges Messinggold
  mit harten Facetten. Das sind eigene Paletten und Formkanten, keine
  bloßen Farbfilter über einem Kreis.
- **Steine:** 7–10 unregelmäßige, kantige Eckpunkte, graue bis lavendelgraue
  bzw. kalte Schiefer-Paletten, eine helle Bruchfläche, eine dunkle Flanke,
  feine Gesteinskrümel, Risse mit Gegenlicht und ein dezenter Glanzreflex.
  Buben bekommen zusätzlich eine rote Erzader, Mädchen eine weichere, aber
  weiterhin eckige Silhouette. Gold und Gestein sind damit auch klein klar
  unterscheidbar.
- **Beutel:** Der frühere Kreis mit „?“ ist jetzt ein kleiner Lederbeutel
  mit Band, Knoten und Volumen; der Wert bleibt verdeckt. Der Diamant behält
  seine bisherige Form.
- **Startvorschau:** Die Minenvorschau zeigt einige der neuen Gold- und
  Gesteinsstücke. Sie wird einmal je Vorschaugröße gebaut und dann nur
  gezeichnet.
- **Objektplatzierung:** Das Spielfeld wird jetzt **vor** dem Erzeugen eines
  Levels gemessen; vorher entstanden die Objekte für die alte, versteckte
  Fläche und wurden beim ersten `ResizeObserver` an den Rand gedrückt. Bei
  einer späteren Größenänderung werden die Positionen mit dem Feld skaliert,
  danach mit einem Zeichenrand begrenzt. Dadurch überlappen die größeren
  Brocken nicht mehr und ragen nicht aus dem Feld.
- **Unverändert:** Regeln, Hakenfahrt, Trefferradius, Einholtempo, Punkte,
  Zeit, Level, Pause, Neustart, Speicher und die Schnittstelle 2.0.0.

**Geprüft**

- Drei Stile auf PC 1280×800 und Handy 390×844 gestartet und fotografiert;
  Gold, Steine, Beutel und Diamant sichtbar, keine Konsolenfehler.
- **Treffer und Einholen** über die öffentliche Aktion `werfen` in allen drei
  Stilen: Normal holte in 20 Versuchen u. a. `goldM` (+120), `goldS` (+50),
  `goldG` (+260) und `steinS` (+11); Mädchen in 13 Versuchen `goldS` (+50),
  `goldM` (+120) und `steinS` (+11); Buben in 13 Versuchen `goldS` (+50),
  `goldM` (+120) und `steinS` (+11). Die Punkte entsprachen den Objektwerten,
  die Objekte verschwanden nach dem Einholen.
- Startseite: Marke, Erklärung, Steuerungsliste und Info-Karten sind nicht
  mehr vorhanden; alle drei Stilknöpfe und der Startknopf funktionieren;
  Stilwechsel aktualisiert Vorschau und Welt. Geprüft bei 320×568,
  360×640, 390×844, 844×390, 1024×600 und 1280×800: kein Scrollen,
  Startknopf im Bild.
- PC-Mausklick und Handy-Touch starten den Haken (`tick` 1); Pause/Weiter,
  Neu und Zum Start funktionieren. Bei einer Größenänderung von 390×844 auf
  844×390 bleiben Level und Objektzahl erhalten, keine Fehler.
- Schnittstelle **2.0.0**: `version`, `whenReady()`, `zustand()`-Kopie,
  Fehlercodes `unbekannte-aktion`, `daten-muessen-objekt-sein`,
  `unbekanntes-feld`, `level-muss-1-bis-50-sein`; direkter Start über die
  Seite funktioniert.
- **Connector-Rahmenpfad:** In einem Rahmen mit `TGStil.lokal()` = Mädchen
  öffnete das Spiel mit `stilWahl:false`, verborgener Stilkachel und
  Mädchenwelt; `start()` startete die Partie. `start({stil:'buben'})`
  wechselte bei laufender Partie auf Buben, Level 1 und Takt 0 blieben
  gleich, die Stilkachel blieb verborgen. Keine doppelte Auswahl.
- **Offen:** Eine vollständige 50-Level-Partie wurde nicht durchgespielt. Der
  laufende Connector auf 8766 zeigt weiterhin die alten 404-Aufrufe und
  öffnet keinen Spielkatalog; deshalb wurde der Connector-Pfad über den
  beschriebenen `TGStil`-Rahmen geprüft, nicht über eine echte Connector-Runde.

**Sicherung:** `arbeit/sicherung/goldminer-2026-11-27/` (beide Ablagen vor
der Änderung). Bilder: `arbeit/screens/gold-final-*`, `gold-start-final-*`,
`gold-game-final-*`, `gold-game-touch-maedchen.png`.

**Dateien:** `spiele/goldminer/goldminer.html` in beiden Ablagen,
byte-gleich; `SPIELE-SCHNITTSTELLE.md` (Grafik-Absatz aktualisiert). Keine
anderen Spiele geändert.

---

## 27.11.2026 · Mensch ärgere dich nicht: Ecken, Mädchenstil, Blinken, Würfel

**Auftrag:** In allen drei Stilen die vier Eckbereiche und Figuren mittig
ausrichten, den zu hellen Mädchenstil hochwertiger machen, das Blinken
aktiver Figuren sichtbar machen und den Würfel wieder in die Mitte des
Spielbereichs holen – ohne Änderung an Regeln, Laufwegen, Bot oder
Mehrspieler.

**Ursache der versetzten Ecken:** `PARKPLATZ` lag mit den Offsets
`[1.25,1.25] … [2.75,2.75]` um **0,5 Zellen** (bei 800 Einheiten
**36,36 px**) rechts und unten neben der Mitte des 3×3-Startbereichs.
Gemessen lag der Figurenmittelpunkt vorher **36,4 px** neben dem
Bereichsmittelpunkt; Eckmedaillon und Parkkreise hatten dadurch keine
gemeinsame Mitte.

**Umgesetzt**

- **Ecken:** `PARKPLATZ` auf `[0.75,0.75] … [2.25,2.25]` gesetzt – also
  symmetrisch um 1,5 Zellen. Gemessene Home-Transforms:
  `563.64 / 672.73`; Gruppenmittelpunkte **109.095 / 618.185** in allen vier
  Ecken und allen drei Stilen. Die Figuren selbst wurden nicht einzeln
  verschoben.
- **Mädchenstil:** tiefes Pflaumen-/Beerenbild statt grellem Rosa:
  Seite `#160912`, Panel `#2a1020`, Felder `#24101a`, Parkflächen `#1d0b14`,
  Text `#f8edf1`, Gold/Rosé `#f0c9a8`/`#c98a9d`. Ruhiger Abendgarten mit
  Bach, Goldrosetten, Rosenmedaillon in jeder Basis, Blütenfeldern und
  Goldrahmen statt großer weißer Flächen. Die Figurenfarben sind tiefer
  (Rosa `#c9366b`, Zitrone `#c9971b`, Minze `#238a68`, Veilchen `#7140b8`).
- **Warum die Seite am PC zunächst hell blieb:** `/spiele/stil.js` setzt für
  Mädchen am PC eine helle Herz-Kulisse und `color-scheme:light`. Die
  spezifischere Regel `html[data-stil="maedchen"][data-stil] body` und
  `stilSetzen()` (setzt `color-scheme:dark` und `theme-color`) übernehmen
  jetzt die Spielpalette. Kontraste gemessen: Text/Panel **15,40 : 1**,
  gedämpft/Panel **8,65 : 1**, Gold/Panel **11,42 : 1**, Ring/Park
  **16,24 : 1**.
- **Blinken:** pro aktiver Figur ein weicher Schein hinter dem Stein, ein
  dunkler Halo (11 Einheiten) und ein heller Ring (6 Einheiten), dazu
  helligkeitspulsierender Stein. Takt **0,62 s**; Ringopazität
  **1 → 0,28**, Schein **0,30 → 0,06**. Gemessene Ringopazitäten im Verlauf:
  `0,974 · 0,844 · 0,660 · 0,442 · 0,320 · 0,281 · 0,329` – der Ring
  verschwindet nicht mehr im hellen Feld.
- **Würfel:** Fuß wieder als Grid `minmax(0,1fr) auto minmax(0,1fr)`:
  Meldung links, Würfel Mitte, Karten rechts. Am Handy gestapelt Würfel →
  Meldung → Karten. Gemessen: PC Würfelmittelpunkt **640 / 726**, Fußmitte
  **640**; Handy **195 / 707,5**, Fußmitte **195**; Touchfläche **50 px**
  (PC 56 px). Maus- und Touch-Klick zeigen danach „Deine leuchtende Figur
  anklicken (oder 1–4).“.
- **Feldquadrat:** `.buehne` ist Größencontainer, `.brett` nimmt
  `min(100cqw,100cqh)`; dadurch bleibt das Brett auch bei 320×568 quadratisch
  (vorher 266 × 258,6). Gemessen: 320 → **256 × 256**, 360 → **350 × 350**,
  390 → **380 × 380**, 768 → **752 × 752**, 1280 → **624 × 624**; überall
  `scrollWidth = Fensterbreite`, kein Quer- oder Hochscrollen.

**Geprüft**

- Drei Stile × PC 1280×800 und Handy 390×844: Start, Vier-Spieler-Partie,
  alle 16 Figuren, vier Ecken, keine Konsolenfehler.
- Schnittstelle **2.0.0**: `version`, `whenReady()`, `start({anzahl:4,
  stil, seed})`, `zustand()`, `aktion('wuerfeln')` und
  `aktion('figur',{figur})` in allen drei Stilen; Figur zog von `0` nach
  `4`, der Zug wechselte zum nächsten Spieler.
- Würfel mit Maus (PC) und `touchscreen.tap` (390×844 und 320×568);
  Auswahlphase und Meldung danach korrekt.
- Größen 320×568, 360×640, 390×844, 768×1024 und 1280×800 in allen drei
  Stilen; Brett quadratisch, Karten im Fuß sichtbar, kein Überlauf.
- Connector-Seite geladen; der laufende Connector-Prozess auf 8766 liefert
  für `/api/maensync` weiterhin **404** (alter Prozess), daher keine echte
  Online-Runde gestartet. Der direkte Spielstart und die Connector-
  Adressform (`?modus=online&room=…&id=…&anzahl=…`) wurden geprüft.

**Sicherung:** `arbeit/sicherung/menschaerger-2026-11-27/` (beide Ablagen
vor der Änderung). Bilder: `arbeit/screens/maen-start-*`,
`maen-neu-*`, `maen-ringpeak-*`, `maen-size-*`.

**Dateien:** `spiele/brettspiele/menschaerger/menschaerger.html` in beiden
Ablagen, byte-gleich; keine anderen Spiele geändert.

---

## 27.11.2026 · 10.000: eigenständig, Bot und Schnittstelle 2.0

**Auftrag:** Das vorhandene Würfelspiel 10.000 vollständig überarbeiten –
eigener Startbildschirm mit Stil-, Modus-, Spielerzahl- und Bot-Wahl, drei
eigenständige Grafikstile, Bot, lokale Mehrspieler-Runden, Pause, Regeln,
Schnittstelle 2.0 und Connector-Anbindung. Danach testen, dokumentieren,
beide Ablagen spiegeln und committen.

**Umgesetzt**

- **Sicherung vor dem Umbau:**
  `sicherung/zehntausend-schnittstelle-2026-11-27/zehntausend.html` (nicht mehr vorhanden)
  (71.147 Bytes, alte Fassung mit `/api/zehntausend` und `?room&id`).
- **Mechanik und Wertung unverändert:** sechs Würfel, 1 = 100, 5 = 50,
  Dreierpasch 1er = 1.000, sonst Augenzahl × 100, jeder weitere gleiche
  Würfel zählt den Satz erneut; nur 1/5/ab drei gleiche zählen; Einstieg
  350, Ziel 10.000. Die Wertung steht als reine `REGELN`-Funktion im Spiel
  und wechselt während einer Partie nicht.
- **Startbildschirm im Spiel:** Stilwahl (Normal/Mädchen/Buben), Spielart
  (Einzelspieler gegen Bot oder Mehrspieler an einem Gerät), Spielerzahl
  2–6, je Platz Name und Mensch/Bot, „Spiel starten“ und „Laufendes Spiel
  fortsetzen“. Ohne Spielstand öffnet immer diese Auswahl.
- **Modi:** Einzelspieler gegen einen oder mehrere Bots, zwei bis sechs
  Menschen an einem Gerät, gemischte Sitze. Wer am Zug ist, steht in der
  Kopfzeile und wird in der Spielerliste hervorgehoben.
- **Bot gehört zum Spiel:** Er spielt über dieselben Funktionen wie ein
  Mensch, legt alle wertbaren Würfel beiseite (1er, 5er, vollständige Sätze),
  würfelt weiter und sichert ab 350 Punkten – früher bei wenigen freien
  Würfeln oder ab 1.000 Punkten. Seine Auswahl ist kurz sichtbar, damit der
  Zug nachvollziehbar bleibt. Ein Wächter verhindert doppelte Bot-Züge.
- **Drei eigenständige Stile:** Normal ist grüner Filz mit Elfenbeinwürfeln
  und Gold; Mädchen ist Aubergine/Rosé mit gepunkteten Würfeln, weichem
  Innenrahmen und Serifentiteln; Buben ist Anthrazit/Stahl mit gebürsteten
  Würfeln, roter Kante und klaren Linien. Die Augenzahlen bleiben in allen
  Stilen dunkel bzw. hell genug und werden von keiner Dekoration überdeckt.
- **Animationen:** Würfelrollen mit gestaffelter Bewegung, deutliche
  Auswahl-/Sichert-Marken, Punktepuls bei Änderungen, Fehlwurmkarte mit
  den stehen gebliebenen Würfeln. `prefers-reduced-motion` schaltet die
  Bewegung ab.
- **Bedienung im Spiel:** Würfeln/Weiterwürfeln, Würfel antippen, Punkte
  sichern, Pause (Knopf und Taste P), Neues Spiel, Regeln (Kopfknopf und
  „Spielregeln“), Spielstand (ständige Spielerliste), Rückweg über
  `zurueck.js`/`window.tgZurueck()`.
- **Schnittstelle 2.0:** `window.Zehntausend`, Version **2.0.0**, eingefroren;
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`. Ereignisse `zehntausend:bereit|ende|pausiert|weiter`
  (zusätzlich `wurf`, `zug`, `neu`); `:ende` kommt vor dem Ergebnisfenster.
- **Aktionen:** `wuerfeln`, `weiterwuerfeln`, `sichern`, `waehlen {index}`,
  `wertung {wuerfel}` (reine Prüf-/Testfunktion), `pause`, `fortsetzen`,
  `neu`, `start`, `regeln`. Unbekannte Namen antworten
  `unbekannte-aktion`, falsche Zustände `aktion-nicht-erlaubt`, `daten`
  außerhalb eines Objekts `daten-muessen-objekt-sein`.
- **Konfiguration:** `start({stil})` stellt nur die Welt ein und lässt den
  Startbildschirm stehen (Connector-Weg); `start({spieler, modus, anzahl})`
  beginnt eine Partie; `start()` ohne Angaben übernimmt die sichtbare Auswahl. Erlaubt sind `stil`, `spieler`, `modus` (`bot`/`lokal`)
  und `anzahl` (2–6); eigene Fehlercodes
  `spieler-muessen-2-bis-6-sein`, `spieler-braucht-mindestens-einen-menschen`,
  `modus-muss-bot-oder-lokal-sein`, `anzahl-muss-2-bis-6-sein`.
- **Speicher:** laufende Partie `tg-zehntausend-spiel` (alter Schlüssel
  bewusst behalten), eigene Stilwahl `zehntausendStil`. Eine beendete oder
  abgebrochene Partie hinterlässt kein „Fortsetzen“.
- **Connector:** `Zehntausend` steht in `SPIEL_API_NAMEN` beider
  `connector.html` (byte-gleich, je 2 NUL-Bytes unverändert). Der Rahmen
  übergibt den Stil über `start({stil})`; die Stilkachel im Spiel ist dann
  verborgen. Kein `/api/`, kein `room`/`id` aus der Adresse, kein
  `token.js`/`ergebnis.js` mehr.
- **Regelblatt:** `regeln.js` öffnet die vorhandene Regelliste; die neue
  Zeile erklärt Spielarten und die feste Wertung. Der geschlossene Schleier
  wird in dieser Seite ausgeblendet, damit er keine Klicks abfängt.

**Geprüft (Chromium, lokaler HTTP-Server, 103 Prüfungen grün)**

- Startbildschirm mit drei Stilen, zwei Spielarten, 2–6 Spielern und
  Namens-/Bot-Zeilen; `window.Zehntausend` 2.0.0, `whenReady()`, Kopien von
  `einstellungen()`/`zustand()`, nur ein neuer globaler Name.
- Wertungen: 1, 5, 1+5, 3×1, 4×2, 5×6, 4×1, unwertbare 2/3/4/6, ungültige
  Würfel; unbekannte Aktion und falsche Daten.
- Alle Startfehler ohne Zustandsänderung; `start` während einer Partie,
  `pause` ohne Partie, `stop` und Fortsetzen.
- Einzelspieler gegen Bot: Fehlwurf mit stehenden Würfeln, Verlust der
  Zugpunkte, Bot würfelt selbstständig und gibt den Zug zurück; 1 und 5
  sichern, unter 350 gesperrt, „Weiterwürfeln“ beschriftet.
- Vier Menschen, Pause über Kopfzeile und API, genau ein
  `pausiert`/`weiter`-Ereignis, Regeln öffnen/schließen, Neues Spiel mit
  Fortsetzen.
- Sieg über einen gespeicherten Stand: `:ende` mit `grund: gewonnen`,
  Punkte und Gewinner, Rangliste, Neustart ohne Fortsetzen-Leiche.
- Drei Stile und Connector-Weg (`start({stil})` startet nicht, Kachel weg)
  geprüft; Prüfbilder für Start, Normal, Mädchen, Buben (390×844) und
  Normal (1280×800) angesehen: Würfel groß und lesbar, keine abgeschnittenen
  Elemente, kein Querscrollen, Handy-Würfel 3 × 2, Knöpfe ≥ 44 px.
- Keine Konsolen- oder Seitenfehler in den Läufen.

**Offen**

- **Connector-Online für 10.000:** Die alte Fassung holte Raum und Kennung
  aus der Adresse und sprach `/api/zehntausend` an. Das ist nach
  Schnittstelle 2.0 verboten und wurde entfernt. Eine 2.0-Brücke im Connector
  (Lobby, `start({online})`, `aktion("stand")`, `zehntausend:aktion`) gibt es
  für dieses Spiel noch nicht. Die Online-Kachel im Mehrspieler-Register
  bleibt deshalb vorerst bestehen, öffnet aber die lokale Auswahl; das ist
  der einzige offene Punkt. Lokal, gegen Bot und im Connector-Rahmen (Stil)
  ist die Fassung vollständig.

---

## 27.11.2026 · Solitär und Spider: Grafik, Karten und Layout

**Auftrag:** Karten vollständig deckend machen, die drei Grafikstile sichtbar
hochwertiger und eigenständiger gestalten und den Spider-Fuß auf PC und Handy
sauber vom Tableau trennen. Beide Spielvarianten, alle drei Stile und beide
Geräte prüfen; Schnittstelle 2.0 und Regeln unverändert lassen.

**Umgesetzt**

- **Deckende Karten:** Die Ursache war `opacity` auf `.karte.verdeckt`
  (0,52), `.karte.bedeckt` (0,8) sowie auf Kartenzeichen und Zieh-Geist.
  Karten, Zeichen und Rückseiten stehen jetzt in allen Stilen auf `opacity:1`;
  Vorderseiten haben ein deckendes Elfenbein, Rückseiten einen deckenden
  Grund. Keine Transparenz, kein Filter, kein Blend-Modus auf Karten.
- **Normal:** tiefer dunkelgrüner Tisch mit Goldkante, Elfenbeinkarten,
  Goldmedaillon-Rückseite, ruhige Licht- und Schattenflächen.
- **Mädchen:** dunkles Beeren-/Pflaumengarn statt heller Fläche, Rosé- und
  Violettakzente, Beerenrosette als Rückseite, eigene Kartenkante und
  Dekorlinien; die Karten bleiben hell und gut lesbar.
- **Buben:** Anthrazit/Teal statt Blau-Einfärbung, eigenes Chevron-Muster auf
  der Rückseite, harte Kanten und türkise Akzente.
- **Spider-Fuß:** eigener Bereich mit den zwei beschrifteten Zonen „Ablagen“
  (8 Plätze) und „Vorrat“; 30 px Abstand zum Tableau, eigene Tischkante und
  klare Trennung. Auf dem Handy liegen die acht Ablagen und der Vorrat
  nebeneinander in der Fußzeile; auf dem PC rechts neben den Ablagen.
- **Handy-Spider:** Das Tableau bricht unter 521 px auf zwei Reihen mit je
  fünf Spalten um. Dadurch bleiben die Karten 69 px breit (statt 35 px) und
  die Werte lesbar; auf dem PC bleiben zehn Spalten nebeneinander. Die
  Kartenabstände im Stapel werden für die schmale Ansicht leicht verringert.
- **Hintergrund:** Die von `stil.js` gesetzte 264-px-Herzkachel und ihre
  `background-size` werden für Solitär überschrieben; der Mädchen-PC zeigt
  dadurch keinen waagerechten Kachelstreifen mehr.
- **Schnittstelle 2.0 und Regeln:** unverändert. Keine externen Ressourcen,
  keine neuen Bibliotheken.
- **Sicherungen:** `sicherung/solitaer-2026-11-27-vor-final/` (nicht mehr vorhanden) (Arbeitsstand
  vor der letzten Layoutrunde) und `sicherung/solitaer-2026-11-27-mirror-vorher/` (nicht mehr vorhanden)
  (Spiegel vor dem Angleichen).

**Geprüft (echte Läufe)**

- `solitaer_pruefen.js`: **236/236** Prüfungen bestanden, alle sechs
  Kombinationen aus Normal/Mädchen/Buben und Klondike/Spider, jeweils PC
  1280×800 und Handy 390×844.
- Zusätzlich 360×740 als Layout- und Sichtprüfung: kein Querscrollen,
  Karten 62,8 px breit, Fuß vollständig sichtbar.
- Geprüft wurden Deckkraft und Alpha-Werte aller Karten, Vorder-/Rückseiten,
  Rot/Schwarz-Kontrast, Drag, Nachziehen, Aufdecken, Neustart, keine
  Querscrollung, Fußabstand, acht Ablagen und Vorrat, keine Konsolenfehler.
- Zusätzlicher Smoke-Test aller fünf Varianten in allen drei Stilen auf PC
  und Handy: keine transparenten Karten, kein Querscrollen, keine Fehler.
- Sichtprüfung per Screenshots: `screens/sol-final-*.png`,
  `screens/sol-start-*.png`, `screens/sol-zoom-handy-spider.png`.
- Beide Ablagen (`Documents/Homepage` und `Documents/GitHub/Homepage`)
  byte-gleich; `sha256sum` ohne Unterschied.

**Offen:** nichts aus dem Auftrag.

---

## 26.11.2026 · Solitär: eigenständig und Schnittstelle 2.0

**Auftrag:** Solitär vollständig eigenständig machen – eigener
Startbildschirm mit Stil- und Variantenwahl, drei eigenständige Kartenbilder,
Pause, Statistik, Neumischen – und über die Spiele-Schnittstelle 2.0 in den
Connector aufnehmen. Danach testen, dokumentieren, beide Ablagen spiegeln,
committen.

**Umgesetzt**

- **Neue Schnittstelle** `spiele/kartenspiele/solitaer/js/schnittstelle.js`
  (zuletzt geladen): `window.Solitaer` mit `version` 2.0.0, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`, `stop()`, `pause()`, `resume()`, `aktion()`; Ereignisse
  `solitaer:bereit|ende|pausiert|weiter`. `:ende` kommt vor dem
  Ergebnisfenster und trägt `grund`, `punkte`, `level`, `levelAnzahl`, `tick`,
  `modus`, `zuege`, `zeit`, `stil`.
- **`start({stil})`** stellt nur die Welt ein (Connector-Weg, keine
  Doppelwahl); `start({modus})` beginnt eine Partie. Unbekannte Felder,
  falsche Typen und unbekannte Varianten antworten mit den festen Codes;
  eigener Code `unbekannter-modus` statt `unbekannte-stufe`.
- **Rahmen** `js/shell.js`: Pause/Fortsetzen (`#btnPause`, Taste P, Uhr steht,
  Brett gesperrt, `#pauseSchleier`), Statistikfenster je Variante
  (`#btnStat`), Stilwahl (`#stilKnoepfe`, eigenes Gedächtnis
  `solitaer-stil`), Ergebnismeldung vor dem Dialog, Eingabesperre in der
  Pause; Tastenkürzel halten sich auf Knöpfen und Feldern zurück.
- **Startbildschirm** `solitaer.html`: Stilwahl-Kachel über den fünf
  Varianten, „Neues Spiel“, Pause, Rückgängig, Tipp, Automatisch, Regeln,
  Statistik, Pausenfenster; Rückweg über `zurueck.js`/`window.tgZurueck()`.
- **Drei eigenständige Kartenbilder** in CSS: Normal Elfenbein/Goldrand,
  Nachtblau-Rückseite mit Ovalmedaillon; Mädchen Rosé, runde Ecken,
  gepunktete Innenlinie, Rautengitter mit Schleifenmitte; Buben Anthrazit,
  harte Kante, rote Schrägkante, Kohlefaser mit Winkeln. Je Stil eigene
  Vorderseite, Rückseite, Radius, Schrift und Dekor – keine Umfärbung.
- **Connector:** `Solitaer` in `SPIEL_API_NAMEN` beider `connector.html`
  (byte-gleich, 2 NUL-Bytes unverändert).
- **Sicherung:** `sicherung/solitaer-schnittstelle-2026-11-27/` mit
  `solitaer.html` und allen `js/`-Dateien vor dem Umbau.

**Geprüft (echte Läufe)**

- Direktstart ohne Connector: Startbildschirm, Stilwahl sichtbar, fünf
  Varianten, `window.Solitaer` vollständig, `whenReady()` und
  `solitaer:bereit` je einmal.
- Drei Stile: Datenattribut, gespeicherte Wahl, sichtbarer Knopf und
  Kartenvorderseite/-rückseite unterscheiden sich messbar; gespeicherter
  Stil überlebt das Neuladen.
- Connector (Port 8765, IPv6): Katalog enthält Solitär; Rahmen öffnete die
  Seite; Stil „Mädchen“ kam an, Kachel verborgen; Partie im Rahmen, 1 Zug;
  Umschalten auf „Buben“ wechselte das Bild bei laufender Partie.
- TriPeaks echt gespielt: 7 Verluste („Keine Züge mehr“) und ein Gewinn in
  51 Zügen mit Ergebnisfenster; `:ende` jeweils mit richtigem `grund`.
- Klondike: Nachziehstapel, Rückgängig (1 → 0), Tipp, Neumischen (Züge 0,
  Zeit 0); Pause hält die Uhr an, `resume` startet sie wieder.
- Handy 390×844 (Spider 33-px-Karten, Klondike 46 px): kein horizontaler
  Überlauf, keine Karte außerhalb, Stapel sichtbar, Rang 12,5 px; Tippen ohne
  Zug. PC 1280×800: Karten 151 px, Bahn 1118 px.
- Keine Seitenfehler in allen Läufen.

**Offen:** nichts aus dem Auftrag.

---

## 26.11.2026 · Verrücktes Labyrinth: zwei neue Kachelwelten und Schnittstelle 2.0

**Auftrag:** Das Kachelspiel „Das verrückte Labyrinth“ neu gestalten – Mädchen-
und Bubenstil vollständig eigene Kachelsätze, Normalstil unverändert – und auf
die Spiele-Schnittstelle 2.0 umstellen, inklusive Connector, Mehrspieler,
Sicherung, Doku und Commit.

**Wichtig vorab:** `spiele/brettspiele/labyrinth/labyrinth.html` ist das
Kugel-Labyrinth „Labyrinth Plus!“ und blieb unangetastet. Umgebaut wurde
`spiele/brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html`.

### Grafik

- **Normalstil unverändert.** Der Zeichenpfad für Klassisch, Schloss, Dungeon,
  Wald und Eis ist byte-gleich geblieben. Gegenprobe: Brett-Canvas im
  Sicherungsstand und im neuen Stand mit gleichem Zufallsstart gerendert –
  beide PNGs sind identisch (271.035 B, `NORMAL-GLEICH: true`).
- **Mädchen – „Porzellan & Rosengarten“:** eigener Kachelmaler
  (`kachelMaedchen`). Rosé-Marmor als Mauerwerk mit Adern, Perlmuttpunkten und
  Porzellankante, Elfenbein-Gang mit Rosenholz-Fassung, Perlenreihe an beiden
  Gangrändern, Goldrahmen mit Eckherzen auf festen Kacheln, runde
  Porzellan-Medaillons für die Gegenstände.
- **Buben – „Werkstatt & Kommandobasis“:** eigener Kachelmaler
  (`kachelBuben`). Gebürstete Stahlplatten mit Nieten, helle Stahlbahn mit
  Trittprofil und gestrichelter Leitlinie, sechseckige Stahlplaketten für die
  Gegenstände; feste Kacheln mit verschraubtem Rahmen.
- **Neue Motive statt Palettentausch:** Mädchen Herzkrönchen, Seidenschleife,
  Rosenblüte, Schmetterling, Handspiegel, Teetasse, Perlenkette, Märchenbuch;
  Buben Kompass, Zahnrad, Anker, Energieblitz, Eiskristall, Signalflagge,
  Seilrolle, Taschenlampe. Alle als Vektorpfade im Einheitsquadrat, DPR-scharf.
- **Mechanik unberührt:** Beide Maler benutzen dieselbe `wegUnion`-Geometrie
  und dieselbe Gangbreite (46 % der Kachel) wie der Normalstil. Wege, Drehungen
  und Schieben ändern sich dadurch nicht – nur Material und Zierrat.
- Seitenfarben der beiden Welten (CSS-Variablen) auf Rosé-Gold bzw. Stahl-Cyan
  abgestimmt.

### Schnittstelle 2.0

- Genau ein Global `window.Labyrinth` mit `version` (`2.0.0`), `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`, `startbildschirm()`,
  `stop()`, `pause()`, `resume()`, `aktion()`; alle Aufrufe antworten, werfen
  nie, Fehlercodes wie im Standard. `zustand()`/`einstellungen()` liefern tiefe
  Kopien.
- Ereignisse `labyrinth:bereit`, `:ende` (mit `grund`, `tick`, `sieger`,
  `aufgaben`), `:pausiert`, `:weiter`.
- Aktionen: `schiebe`, `ziehe`, `drehen`, `beenden`, `stand`, `neu`, `thema`,
  `platz`. `start()` prüft Stil, Feldgröße (5/7/9), Aufgaben (3/5/7),
  Spielerzahl (2–4), Modus, Stufe und Kreuzungen, bevor irgendetwas übernommen
  wird.
- **Kein `/api/` mehr im Spiel:** `online-sync.js`, `token.js` und
  `TG_ONLINE_SPIEL` sind aus der Seite entfernt; sie liest weder `room` noch
  `id` aus der Adresse. Das Brett bleibt bei fehlender Serverantwort stehen.
- Vollbild-Knopf in der Titelleiste (echtes Fullscreen, Pseudo-Vollbild als
  Rückfall, Escape verlässt es).
- Startbildschirm bleibt der eigene Einrichtungsbereich (Titel, Beschreibung,
  Spielart, Feld, Aufgaben, STARTEN).

**Bewusste Abweichungen (in der Spieldoku genannt):**
1. Die Startbildschirm-Vorlage aus Abschnitt 9 (`spiel-start.js`,
   `TGSpiel.feldPassen`) wurde **nicht** übernommen, weil sie Raster und
   Feldmaß ändert – das würde den bestandsgeschützten Normalstil verschieben.
   Der vorhandene Einrichtungsbereich erfüllt „eigener Startbildschirm“.
2. Für Werte ohne Levelbedeutung (Stil, Feldgröße, Aufgaben, Spielerzahl,
   Modus) gibt es den zusätzlichen Code `ungueltiger-wert` mit `feld`; die
   Level-Codes der Vorlage passen hier nicht.

### Connector

`spiele/connector/connector.html` bekam eine Brücke `labBrueckeAn` /
`labTaktStarten`: Sie sichert den Sitz (`rejoin`, sonst `create`), zeigt die
Lobby (Bereit, + Computer, Start), baut als Gastgeber die Aufstellung und
schickt sie als Stand, schiebt Serverstände über `aktion("stand")` hinein und
meldet eigene Züge als vollständigen Stand zurück. Der gewählte Connector-Stil
hat Vorrang (`aktion("thema")`, auch bei Stilwechsel). Ein mitlaufender Schutz
verhindert Senden und Laden mitten in einer Animation – sonst könnte ein
Serverstand einen laufenden Figurenzug verschlucken.

### Tests (Playwright, Chromium)

- **Vertrag:** alle Pflichtfelder vorhanden; `start(5)` →
  `konfiguration-muss-objekt-sein`, unbekanntes Feld, ungültiger Stil,
  Feldgröße 6 und Stufe als Zahl werden abgelehnt; `start()` während einer
  Partie → `spiel-laeuft`; `pause()/resume()` mit bzw. ohne Partie korrekt;
  `schiebe` in der Pause → `aktion-nicht-erlaubt`; `zustand()`-Kopien
  unabhängig; `stop()` setzt den Startbildschirm zurück.
- **Kacheln und Drehungen:** künstliches 4×4-Brett mit allen 16
  Seitenkombinationen (Gerade, Kurve, T-Kreuz, Kreuzung, geschlossen) in
  Klassisch, Mädchen und Buben; je Kachel alle vier Kanten pixelweise gegen
  `offen` geprüft – **0 Abweichungen**. Freier Stein: vier Drehungen, jede
  Kante pixelweise gegen `dreheSeiten` – korrekt in allen drei Stilen.
- **Ganze Partie:** 5×5, zwei Spieler am Gerät, geschieht über `aktion()`;
  alle Aufgaben eingesammelt, zurück ins Startfeld, `labyrinth:ende` genau
  einmal mit `grund: "gewonnen"`, Figuren immer im Feld, keine Ablehnung.
- **Handy 390×844:** STARTEN sichtbar ohne Scrollen, Brett quadratisch und
  innerhalb der Breite, kein Querscroll, Vollbild-Knopf vorhanden.
- **Connector live** (Port 8779, echter Go-Server): Labyrinth-Runde im Raum
  geöffnet, Lobby 1/2, Computer ergänzt, Bereit, Start; Aufstellung wurde vom
  Gastgeber gebaut, Schieben und Figurenzug kamen über den Server an
  (Stand-Version 7, Figur auf Feld 1, Bot zog danach), keine Seitenfehler.
- **Normalstil:** Brett-PNG aus Sicherung und neuem Stand identisch.

### Dateien

- `spiele/brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html`
- `spiele/connector/connector.html`
- `sicherung/labyrinth-2026-11-26/` (beide Dateien vor dem Umbau)
- `ENTWICKLUNGSSTAND.md`

Keine Go-Dateien, keine anderen Spiele, keine gemeinsamen Helfer geändert.

---

## 26.11.2026 · Alter Endpunkt /api/menschaerger entfernt

**Auftrag:** Der alte Endpunkt `/api/menschaerger` lief live noch neben
`/api/maensync`, obwohl ihn keine Seite mehr aufrief. Prüfen, wer ihn noch
braucht, und ihn samt Handler entfernen, wenn er wirklich tot ist – Labyrinth
und die übrigen Spiele bleiben unberührt.

**Wer rief ihn noch auf?** Keine ausgelieferte Seite: `connector.html` spricht
seit dem Standweg-Umbau ausschließlich `/api/maensync` an. Aufrufer waren nur
`bot_steuerung_test.go` (beide Fassungen) und die **veraltete** Android-Kopie
`spiele/android/app/src/main/assets/www/spiele/brettspiele/menschaerger/menschaerger.html`
(40.359 B vom 25.11., während die echte Seite 110.037 B vom 26.11. hat) – der
Asset-Spiegel ist ohnehin breit veraltet (84 Dateien gleich, 97 anders,
412 Seiten fehlen) und wurde deshalb nicht als „braucht den Endpunkt“ gewertet.

**Beweis am laufenden Router** (`httptest` um `routes()`, beide Fassungen):

| Anfrage | Antwort |
| --- | --- |
| `GET /api/menschaerger?room=ABC123` | 404 `404 page not found` (ServeMux – Route weg) |
| `GET /api/maensync?room=ABC123` | 404 `Spielraum nicht gefunden` (Handler antwortet) |
| `GET /api/maensync` | 400 `Spielraum-Code fehlt` |

**Entfernt (in `connector/` und `connector-online/`, je identisch):**

- Route in `server.go` und der Handler samt Altspiel in `menschaerger.go`
  (`MenschaergerGame`, `MaenPlayer`, Regeln, `maenSync`-fremde Sitzlogik).
- `bot_mensch.go` (`maenBotTreiben`, `maenBotSitz`, `maenRoll`, `maenBotFigur`,
  `maenBotWert`) – der alte Bot hing allein am alten Handler.
- `types.go`: Feld `Room.Menschaerger`, der Statustext-Zweig und
  `cloneMenschaerger`.
- `leave.go`: der Sitz-Block „Mensch ärgere dich nicht“, die Zweige in
  `aktivesSpiel` und `playerInGame` sowie `maenRemoveSeat`.
- `lobby.go`: Raumliste zeigte für den alten Stand „Mensch ärgere dich nicht“.
- `umbenennen.go`: Umbenennen im alten Spielstand.
- Tests: Menschaerger-Block in `bot_steuerung_test.go`,
  `TestBotMenschGanzePartien` in `bot_brett2_test.go`; `tabellen_test.go`
  prüft das Spiel jetzt über das neue Feld `Room.Maen` (das trägt die
  Sitz-/Umbenenn-Pflege weiter).

**Unberührt:** `/api/maensync` (Handler `maenSyncHandler`, `Room.Maen`,
`syncArten`, `angebot.go`-Zuordnung), `/api/labyrinth` und alle übrigen Spiele.

**Geprüft:** `gofmt` sauber (außer der lokalen, nicht getrackten
`bot_steuerung_test.go` mit CRLF), `go vet ./...` und `go build` in beiden
Fassungen; volle Suiten `go test -count=1 ./...` in `connector` (221 s) und
`connector-online` (232 s), beide **exit 0**; die Routen-Probe oben lief in
beiden Fassungen grün und wurde danach gelöscht. Beide Ablagen
(`Documents\Homepage` und `Documents\GitHub\Homepage`) sind für diese Dateien
byte-gleich.

## 26.11.2026 · Acht Spiele nach der Grafik-Überarbeitung technisch geprüft

**Auftrag:** Arkanoid, Flappy Bird, Frogger, Pac-Man, Snake, Space Invaders,
Doodle Jump und Pong sollten nach den optischen Überarbeitungen wieder
zuverlässig spielbar sein – ohne die neuen Grafiken anzufassen.

**Vorgehen:** Statt jede Datei nur zu öffnen, wurden Steuerung und Mechanik
gemessen (Playwright/Chromium, echter lokaler Server): je Spiel und Stil
(Klassisch/Mädchen/Buben) auf PC 1280 × 800 und Handy 390 × 844, mit Tastatur,
Mausklick und Wischen, dazu Spielstart, Neustart und Spielende. Die Spiele
haben keine Test-Globals (alles in IIFEs); deshalb saßen für die Messung
kurzzeitig Zustandshaken in den acht Dateien und wurden danach entfernt –
alle acht sind wieder hakenfrei (`window.__t` gibt es nirgends), die
Rückkehr wurde per md5 gegen die Sicherungen geprüft.

**Drei echte Fehler gefunden und behoben:**

1. **Arkanoid: Feld zu hoch (der gemeldete Fehler).** Die Leinwand ist
   480 × 520, stand aber mit `width:100%` in einer 760 px breiten Spalte:
   am PC **742 × 804 px**, Unterkante 898 bei 800 px Fensterhöhe, die Seite
   scrollte 204 px. Neu: `passeFeld()` in `arkanoid.html` begrenzt die
   Feldbreite auf die freie Fensterhöhe (Kopf, Fuß und Regelzeile werden
   abgezogen); die Bühne bekommt genau die Feldbreite, damit der Startschleier
   deckungsgleich bleibt; neu gerechnet bei `resize`, Drehung und
   `visualViewport`. Gemessen: 1280 × 800 → **551 × 596**, Seite genau 800;
   1024 × 768 → 521 × 564 / 768; 1920 × 1080 → 742 × 804 / 1080;
   Handy 390 × 844 unverändert 360 × 390 / 844. Zeigerzuordnung geprüft:
   Klick bei 15 / 50 / 85 % der Feldbreite setzt den Schläger auf
   72 / 240 / 408 von 480 – links ist links.
2. **Space Invaders am Handy: 8 px zu lange Seite.** `body` hatte 18 px
   Unterrand, die Seite war 852 statt 844 px hoch. Jetzt 2 px unter 430 px
   Breite: Seite 844 px, kein Quer- oder Hochscrollen, Feld 374 × 442.
3. **Frogger: erste Pfeiltaste nach „Starten“ wurde geschluckt.** Der
   Tastaturwächter (`bedienelementFokussiert()`) lässt Tasten liegen, solange
   ein Bedienelement den Fokus hat – nach dem Klick auf „Starten“ war das der
   Knopf. `starten()` gibt den Fokus jetzt ab (nur `BUTTON`; ein Auswahlfeld
   behält ihn). Gemessen: nach dem Klick bewegen alle vier Richtungen sofort
   (hoch −32, runter +32, links −32, rechts +32 px).

**Gemessen in Ordnung (keine Änderung nötig):**

- **Flappy Bird:** Flattern hebt (y 204 → 148, vy −2), Rohre, Tod und
  „Nochmal“ (danach wieder `laeuft`, y 202) – in allen drei Stilen.
- **Frogger:** vier Richtungen, Wischen, echte Vollbild-API (an: Feld
  553 → 565 px, Knopf „Vollbild beenden“, Escape aus, danach bewegt sich der
  Frosch weiter), alle drei Stile.
- **Pac-Man:** links/rechts/hoch aus je einem frischen Spiel (−51 / +51 / −51
  px). „Runter“ ist am Startfeld **absichtlich** durch die Wand blockiert
  (Reihe 20 ist `###`), nach dem Losfahren greift es.
- **Snake:** hoch → links → runter → rechts, ohne Umkehrfehler,
  Einzelspieler läuft.
- **Space Invaders:** Schuss existiert (alle 10 ms gemessen: 1, 1, 1, 0 – er
  trifft zuerst den eigenen Bunker), nach dem Durchschießen fliegt er weiter,
  Punkte 0 → 90/105, Gegner werden zerstört.
- **Doodle Jump:** Sprung −10,8 → +10,8 (Sprunghöhe 146 px bei 0,40
  Schwerkraft, größter Plattformabstand 98 px), Seitensteuerung
  200 → 132 → 216, Gegner exakt 24 × 18 px in allen drei Stilen,
  Trefferellipse 23,4 × 20,7 px (Treffer bis 23 px Abstand, bei 26 px keiner)
  – also nie größer als Gegner plus Spielfigur, kein unfairer Treffer.
- **Pong:** Schläger links/rechts, Ball prallt, Solo läuft.
- **Neustart:** `#btnNeu` in allen acht Spielen führt zurück in den
  Startzustand (Punkte 0). Arkanoid bis zum Ende gespielt: 3 → 2 → 1 → 0
  Leben, „Nochmal“ gibt 3 Leben und 0 Punkte.
- **Rahmen (Connector-Start):** Spiel im iframe geöffnet und dort gestartet –
  die Tastatur kommt im Spiel an (Schläger 240 → 42), sobald ein Klick im
  Rahmen war; Klick und Wischen funktionieren dort genauso. Der laufende
  Go-Connector wurde dafür nicht gestartet (iframe-Nachbau im Browser).

**Offen:** Kein Spiel wurde in einem durchgehenden Durchlauf bis zum Sieg
gespielt (Ausnahme Arkanoid bis Game over); Power-ups bei Arkanoid und
Invaders wurden nur indirekt über Punkte geprüft. Doodle-Jump-Gegner
erscheinen erst ab 150 m und dann mit 0,07 % je Plattform – gemessen wurde
deshalb mit kurzzeitig gesetztem Abstand, nicht im freien Spiel.

## 26.11.2026 · Live-Stand zusammengeführt: Mensch ärgere dich nicht am Standweg

Vor dem Live-Test im Mehrspieler lief die Go-Suite über den unfertigen Stand.
Sie fand zwei Lücken zwischen Seite und Server:

- **Mensch ärgere dich nicht:** Die Seite sprach schon den Standweg
  (`TG_ONLINE_SPIEL = "maensync"`, `online-sync.js`), die Verwaltung sagte
  `"api": "maensync"`, aber der Server führte das Spiel weiter unter
  `"menschaerger"`: `spielApi` (Runde anbieten, bereit, Anwesenheit), die
  Tischart (`tischspiel`) und die Sitzpflege in `leave.go` kannten nur den alten
  Weg. Jetzt sind beide Seiten auf `maensync`: `spielApi` und `tischspiel` zeigen
  darauf, `angebot.go` liest den Status aus `room.Maen`, `leave.go` räumt Sitze
  und „laufende Partie“ auf, `umbenennen.go` benennt mit um, und der
  Register-Eintrag steht auf `"art": "tisch"` wie das Labyrinth. Damit läuft
  „bieten → beitreten → bereit → Start → Zug“ im Test durch; der `create`-Aufruf
  beim Anbieten legt den Stand an, der Beitritt nimmt den Sitz.
- **Schiffe:** Das Spiel und der Server setzen seit dem Umbau die Flotte
  5, 4, 3, 2, 1 (Flugzeugträger, Zerstörer, Patrouillenboot, U-Boot, Ente); der
  Zug-Test schickte noch die alte Flotte 5, 4, 3, 3, 2. Der Test folgt jetzt der
  Flotte aus `schiffe.go`; die nicht mehr benutzten Schiffsbilder
  (`ansicht_schlachtschiff.png`, `bilder/kleines-boot.png` u. a.) sind entfallen,
  die Seite zeichnet die Schiffe selbst.

Geprüft: `go vet`, `go build` und die gezielten Läufe
(`TestSpieleverwaltungPasstZuGo`, `TestSpieltabellenVollstaendig`,
`TestJedesAngeboteneSpielZuZweit`, `TestJedesSpielIstImRaumSichtbar`,
`TestZehnTausendHTTP`) sind grün. Im Gesamtlauf bleiben zwei bekannte
Wackelkandidaten (`TestZehnTausendHTTP`, `TestBotDomino` – Zufall bzw. geteilter
Raumzustand); einzeln laufen sie durch.

### Live-Kontrolle (nach dem Push, 26.11.2026)

Gegen `https://trashygecko.onrender.com` geprüft, nachdem Render das Abbild neu
gebaut hatte:

- `/api/maensync` antwortet (vorher „404 page not found“, jetzt die Meldung des
  Standwegs) – der neue Connector läuft.
- Homepage `200`, `/connector` `200` ohne Konsolenfehler,
  `spiele/goldminer/goldminer.html` mit `window.GoldMiner` 2.0.0, Startbildschirm
  und den drei Stilknöpfen; in der Seite umgeschaltet: `normal`, `maedchen`,
  `buben` (Zustand meldet jeweils den Stil), `start()` läuft (Level 1, Phase
  „schwingt“), 0 Fehler.
- Register live: `"api": "maensync", "art": "tisch"`.
- Mehrspieler mit zwei getrennten Browsersitzungen im Raum `TG-HALLE`:
  „bieten“ und „annehmen“ je `204`, der Stand steht danach mit zwei Sitzen auf
  `invited`; beide „bereit“ und „Start“ `200` → `active`; ein Zug von A `200`,
  B sieht denselben Stand mit beiden Spielern. (Die Prüfpartie hing danach im
  Speicher, weil die Testsitzung geschlossen war; der Neuaufbau durch diesen
  Commit räumt sie weg.)

Veröffentlicht mit dem Commit dieser Änderung auf `origin/main`; Render baut
daraus das Docker-Abbild (Website aus dem Repo, `connector.html` aus
`connector-online`).

---

## 26.11.2026 · Goldminer auf Schnittstelle 2.0 – Grafik unangetastet

`spiele/goldminer/goldminer.html` (beide Ablagen und die Android-Assets
byte-gleich, md5 `e06b155c…`): Das Spiel hat jetzt den Standard 2.0.0 –
`window.GoldMiner` mit `version`, `bereit`, `whenReady()`, `start()`,
`einstellungen()`, `zustand()`, `startbildschirm()`, `stop()`, `pause()`,
`resume()`, `aktion()` und den Ereignissen
`goldminer:bereit|ende|pausiert|weiter`.

- **Grafik unverändert:** Himmel, Erde, Vordergrund, Winde und Fundstücke sind
  Canvas-Funktionen in der Datei (kein CDN, keine Bilddateien). Der Vergleich
  mit der Sicherung `sicherung/goldminer-2.0-2026-11-26/` (nicht mehr vorhanden) ergibt für den
  gesamten Zeichenblock (17.648 Zeichen) **0 Unterschiede**; `LEVEL` und
  `ARTEN` sind ebenfalls gleich. Mädchen- und Bubenansicht sind damit
  nachweislich nicht angefasst (Pixelprobe der Seitenfläche und des Himmels
  vor/nach dem Umbau gleich: Mädchen `247,228,236` / `243,236,248`, Buben
  `10,10,11` / `4,4,5`).
- **Regeln unverändert:** Der Regelblock unterscheidet sich nur um drei
  Stellen – Pausen-/Startbildschirmsperre in `auswerfen()`, `tick++` und zwei
  `meldeEnde()`-Aufrufe. Physik, Tempo, Werte, Zielrechnung, Zeit und
  Levelaufbau sind gleich.
- **Startbildschirm:** eigener Bereich (`spiel-start.css`/`-js`) mit Titel,
  echter Minenvorschau (dieselben Ansichtsfunktionen, `#startSzene`),
  Steuerung, Infos und „Graben beginnen“. Gemessen 0 px innerer Überlauf und
  STARTEN im Bild bei 360×640, 390×844, 844×390, 1024×600 und 1280×800, Seite
  jeweils 0 px Quer- und Hochscrollen; auf Höhen ≤ 680 entfällt die Vorschau.
- **Stil:** `start({stil})` stellt nur die Welt ein (Connector beim Öffnen und
  Wechseln), `start()`/`start({level})` beginnt. Direkt wählt der Spieler über
  `#stilKnoepfe` (gemerkt in `goldminerStil`); kommt der Stil von außen, ist
  die Wahl verborgen. `buben` zeichnet weiter die Ansicht `jungs`, `normal`
  die Ansicht `klassisch`.
- **Geprüft (Playwright, Chromium, 1280×800 und 390×844):** 16 Fehlerfälle mit
  den Codes aus Abschnitt 3.2, Zustand nach jedem Fehler unverändert; Kopien
  von `zustand()` und `einstellungen()` unabhängig; `:bereit` genau einmal;
  `:pausiert`/`:weiter` je einmal pro Wechsel (zweites `pause()` löst nichts
  aus); `:ende` mit vorgespulter Uhr: `{grund:"verloren", punkte:0, level:1,
  levelAnzahl:50, tick:0}` samt Ergebniskarte; Leertaste wirft (Takt 0→1),
  `P` pausiert, `Escape` setzt fort, Klick auf die Leinwand wirft (1→2);
  Fang: 17 → 16 Fundstücke, +50 Geld. 0 Konsolen- und Seitenfehler.
- **Connector (echt, Port 8779):** `GoldMiner` steht jetzt in
  `SPIEL_API_NAMEN`. Im Rahmen kam „Mädchen“ an (`stilWahl false`, Kachel
  verborgen), `start()` lief; Umschalten auf „Buben“ wechselte die Welt bei
  **laufender** Partie (Level 1, Takt 0 unverändert). 0 Fehler.
- **Speicher:** neu `goldminerStil`; `tg-stil` wird weiter gelesen, aber nicht
  geschrieben. Der Prüf-Global `window.goldMinerStand` ist entfallen (jetzt
  `GoldMiner.zustand()`).

---

## 26.11.2026 · Super Pimmelchen: Pause/Weiter nachgesehen und den Takt an eine Stelle gezogen

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich):
Regeln, Level, Stufen und die Schnittstelle **2.0.0** unverändert; nur der
Code um Pause und Fortsetzen ist aufgeräumt.

- **Die Abfrage stand richtig:** `resumeGame()` prüft im Zweig
  `state === 'playing'` nach dem Neustart von Uhr und Special-Takt, ob eine
  Richtung gehalten wird – genau dort, wo auch vorher der Takt gesetzt wurde.
  Am Verhalten ändert sich nichts: gehaltene Taste läuft weiter (tick 1 → 3),
  ein unter dem Pausenblatt losgelassener Finger nicht mehr (2 → 2), ohne
  gehaltene Richtung keine Eigenbewegung (1 → 1).
- **Überflüssig war das `!moveTimer`:** In der Pause kann kein Takt entstehen
  (`setDirection` und `schrittFuerRichtung` steigen vorher aus), der Zusatz
  prüfte also etwas, das nie eintritt. Dasselbe `clearInterval`+`setInterval`
  stand an vier Stellen (`setDirection`, `resumeGame`, `activateSpeed` zwei
  Mal) – jetzt einmal in `starteMove()` neben `stopMove()`.
- **`heldDirections` bleibt, wo es ist:** Die Zuordnung steht bei den
  Tastaturzuständen, weil `haeltRichtung()` beides liest; `pauseGame()` leert
  sie weiterhin (ein Finger bekommt unter dem Pausenblatt kein `pointerup`).
  `pressedDirs` wird bewusst **nicht** geleert – eine Taste, die über die Pause
  gehalten wird, soll danach weiterlaufen; `blur` räumt beide Wege ab.
- **Kommentar gekürzt:** Der lange Absatz mit der Vorgeschichte („vorher
  startete hier immer ein Takt …“) steht jetzt in zwei Zeilen als Regel; die
  Historie gehört in dieses Dokument.
- **Geprüft:** eigenes Prüfskript Pause/Weiter **13 grün, 0 rot** in beiden
  Fassungen (Taste gehalten, Steuerkreuz losgelassen, nichts gehalten),
  `pimmel_richtung_pruefung.js` **43 grün, 0 rot**,
  `pimmel_2_0_pruefen.js` **119 grün, 0 rot**, Skript-Syntax (`node --check`)
  grün.

## 26.11.2026 · Super Pimmelchen: `aktion('richtung')` macht einen Schritt statt eines Dauerlaufs

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich):
Regeln, Level, Stufen und die Schnittstelle **2.0.0** unverändert.

- **Fehler:** `aktion('richtung', {x,y})` rief `setDirection()`, und das setzt
  neben dem Schritt auch den Bewegungstakt – ein einzelner Aufruf startete
  damit denselben Dauerlauf, der beim Fortsetzen (`resume`) schon entfernt
  wurde. Die Doku verspricht „ein Schritt“.
- **Jetzt:** neue Funktion `schrittFuerRichtung()` – dieselben Prüfungen wie
  Tastatur und Steuerkreuz (nur im Spiel, nicht in der Pause, keine
  Kehrtwende bei Länge > 1), aber ohne Takt. Ein Aufruf dreht und geht genau
  einen Takt; die Antwort lautet `{ok: true, schritt: true|false}`, wobei
  `false` eine gesperrte Richtung meldet (Wand/Brücke) – dort bleibt auch die
  Taste stehen.
- **Gemessen** (Level 1, mittel, beide Fassungen): rechts und links je
  **tick +1** und ein Feld weiter, danach 900 ms ohne weitere Bewegung
  (vorher wären es ~4 Schritte gewesen); hoch und runter **tick +0** an der
  Startposition – genau wie ein kurzer Tastendruck dort; gedrückte Taste läuft
  weiter (tick 1 → 5) und hält nach dem Loslassen an (5 → 5).
- **Geprüft:** neues Prüfskript **43 grün, 0 rot** über beide Fassungen
  (vier Richtungen gegen die Tastatur, kein Dauerlauf, Sperre in der Pause,
  Fortsetzen ohne Eigenbewegung, keine Konsolenfehler).

## 26.11.2026 · Super Pimmelchen: Startbildschirm aufgeräumt

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich,
`05647b1cee9126156a51ad78d94cd0dd` / `d4465f7e3979896f1e73c67866ce3cbf`):
Regeln, die 61 Level, Stufen, Punkte, Highscore und die Connector-Schnittstelle
**2.0.0** sind unverändert – geändert ist nur der Startbildschirm.

- **Weg:** der Hinweis „Gilt beim nächsten Start ohne Connector.“ unter der
  Stilwahl und der ganze Platzhalterbereich „EINSTELLUNGEN“ (Leben 3, Zeit je
  Leben 120 s, Feld 20 × 11, Specials, Triebwerk). Dazu die zugehörigen
  CSS-Regeln (Liste, Farben in Mädchen/Buben, Querformat-Sonderfälle) und der
  tote Verweis auf `#start-takt` im Skript. Die drei Grafikstile Normal,
  Mädchen und Buben bleiben samt Wahl.
- **Neu ausgerichtet:** Im Querformat (zwei Spalten) deckt die Stilwahl jetzt
  beide Zeilen der zweiten Spalte ab und trägt ihre Überschrift wieder – vorher
  saß dort der Einstellungsblock, darunter blieb eine Lücke von **24 px**.
  Gemessen bei 640 × 360 und 844 × 390: Stilblock **169 px** hoch über beide
  Zeilen, Unterkante bündig (Lücke 0 px), kein Scrollen.
- **Kürzer:** Der Startbildschirm passt bei 360 × 640 jetzt in ein Fenster
  (Dokument **640 px** statt vorher 738 px); 390 × 844, 640 × 360, 844 × 390
  und 1280 × 800 bleiben ohne Hoch- und Querscrollen.
- **Geprüft:** eigenes Prüfskript in beiden Fassungen **39 grün, 0 rot**
  (Texte weg, drei Stile vorhanden und umschaltbar, Spiel startet, fünf
  Fenstergrößen ohne Scrollen, Spalte im Querformat geschlossen, Stil vom
  Connector blendet die Wahl in jeder Größe aus, keine 404 und keine
  Konsolenfehler); `pimmel_2_0_pruefen.js` **119 grün, 0 rot**;
  `pimmel_datei_pruefen.js` lädt die Einzeldatei über `file://` fehlerfrei.
  Die vier verbleibenden Meldungen in `pimmel_einzel_pruefen.js`
  (`specialsTaktMs`, Highscore) treten mit dem Stand **vor** dem Aufräumen
  genauso auf – ältere Prüferwartung, kein Rückschritt.

## 26.11.2026 · Tic Tac Toe: Spielfeldsymbole je Grafikstil (SVG)

`spiele/brettspiele/tictac/tictactoe.html` (beide Ablagen byte-gleich,
`34196dad3be54508fad6a1fe273d513d`): Regeln, Gewinnprüfung, Bot, Online-Synchronisierung und
Schnittstelle unverändert; Sicherung davor unter
`sicherung/tictac-symbole-2026-11-26/tictactoe-vor-symbolen.html` (nicht mehr vorhanden)
(`28cd70eda2e5ba119364db952b04ac81`).

- **Paare je Stil:** `normal` Kreuz (X) und Kreis (O) wie bisher, `maedchen`
  Herz (X) und Teddy (O), `buben` Pentagramm (X, durchgezogene Linien) und
  Totenkopf (O) – alle als gezeichnetes SVG, keine Schriftzeichen, keine
  Emojis.
- **Gleiche Maße:** jedes Symbol sitzt in `viewBox="0 0 100 100"` und füllt
  62 % der Zelle, mittig; gemessen 103 px in 167-px-Zellen (1280 × 800),
  66 px in 110 px (390 × 844), 45 px in 77 px (640 × 360). Kein Symbol
  berührt den Zellrand, X und O sind gleich groß.
- **Wechsel:** `stilSetzen()` zeichnet neu, also tauscht auch der
  Connector-Stil (`start({stil})`) mitten in der Partie die Symbole, ohne
  Brett oder Züge anzufassen (geprüft: Brett „XO“, Züge 2 unverändert,
  alle drei Fassungen nacheinander).
- **Online:** jeder Rahmen zeichnet seine eigene Fassung – geprüft mit zwei
  Sitzungen: A Mädchen (Herz/Teddy), B Buben (Pentagramm/Totenkopf), gleiches
  Brett, keine Vermischung.
- **Texte:** Statuszeile und Ergebniskarte nennen das Symbol des eigenen Stils
  („Herz ist dran.“, „Totenkopf hat drei in einer Reihe.“), die Startzeile bei
  Mädchen heißt „Herz und Teddy, ganz lieb – drei in einer Reihe.“, das
  `aria-label` der Felder ebenso („Feld 5: Teddy“).
- **Geprüft:** `pruefung_symbole.js` **57** grün (drei Stile, Größe und Mitte,
  Wechsel mitten in der Partie, Sieg mit Linie und Ergebniskarte, Remis,
  neue Runde, Bot, 1280 × 800 / 390 × 844 / 640 × 360), `pruefung_start.js`
  **73**, `pruefung_solo.js` **78**, `pruefung_multi.js` **35** und
  `pruefung_umgebung.js` **16** grün (vier neue Symbolprüfungen über den
  echten Connector).

- **Nachtrag 320 px und Kontrast (26.11.2026):** Bei **320 px** Breite
  (320 × 568 und 320 × 640) schob das Brett die Seite um 25 px auseinander
  (Brett 326 px im 320-px-Fenster, rechte Spalte angeschnitten). Ursache war
  das Seitenraster: ohne `grid-template-columns` bestimmte das größte Kind die
  Spaltenbreite. Mit `grid-template-columns:minmax(0,1fr)` misst die Seite
  jetzt 320 × 568 bzw. 320 × 640 **ohne Scrollen**, das Brett **274–280 px**,
  Zellen 87–93 px, Symbole **51–57 px** (62 %), Rand 17–18 px; die drei
  Leistenknöpfe sind 34 px hoch. Alle sechs Symbole sitzen mittig in der
  Zelle, kein Randkontakt.
- **Kontrast an gerenderten Zellbildern gemessen** (Zelle 2× und 3×
  aufgenommen, Hintergrund je Bildzeile aus den Seitenrändern, Symbolfläche
  gegen diesen Grund, WCAG-Verhältnis): Kreuz **4,35 : 1**, Kreis
  **7,82 : 1**, Herz **4,66 : 1**, Teddy **4,90 : 1**, Pentagramm
  **4,56 : 1**, Totenkopf **12,47 : 1** – bei 320 px und 1280 px gleich
  (Abweichung ≤ 0,04). Zwei Farben wurden dafür nachgezogen: Herz `#e8407e`
  → `#de2f6c` (3,9 → 4,7 : 1) und Teddys Augen/Nase/Mund `#3b2216` →
  `#241209` (2,3 → 4,1 : 1 auf dem Fell). Innere Details: Augen des Totenkopfs
  8,08 : 1, Kreuzungen des Pentagramms 3,3–3,6 : 1, Teddy-Kontur 2,29 : 1
  (nur eine Linie). Werkzeuge: `arbeit/tmp/tictac/symbole_320.js`
  (30 Prüfungen, 18 Zellbilder) und `kontrast_messen.py` (Schwelle 3 : 1 für
  die Hauptfläche, alle grün).
- **Nach dem Eingriff erneut geprüft:** `pruefung_symbole.js` **57**,
  `pruefung_start.js` **73**, `pruefung_solo.js` **78**, `mess_layout.js`
  **24/24**, `pruefung_multi.js` **35** und `pruefung_umgebung.js` **16**
  grün; 1280 × 800 unverändert (Zellen 167 px, Brett 502 px).
- **Offen bei 320 px:** Die Knöpfe der Kopfzeile („Vollbild“, „Zurück zum
  Connector“) überlappen den Titel „TIC TAC TOE“. Nicht angefasst – betrifft
  die Spielfeldsymbole nicht.

## 26.11.2026 · Tic Tac Toe: Startbildschirm auf zwei Modi vereinfacht

`spiele/brettspiele/tictac/tictactoe.html` (beide Ablagen byte-gleich,
`28cd70eda2e5ba119364db952b04ac81`): Regeln, Gewinnprüfung, Bot und
Online-Weg unverändert; Sicherung des Stands davor unter
`sicherung/tictac-startbildschirm-2026-11-26/tictactoe-vor-vereinfachung.html` (nicht mehr vorhanden)
(`01e1c3fc24180bb429d1850aba741aec`). Der Abschnitt darunter beschreibt die
Moduswahl davor.

- **Zwei Modi** statt drei: „Zwei am Gerät“ und „Gegen den Bot“. Entfernt sind
  die Schaltfläche „Online zu zweit im Connector“, ihre Erklärung, der Block
  „Deine Wahl“ (Modus/Feld/Bilanz samt Tipp) und der Hinweis unter dem
  Startknopf zur Stilwahl – dazu die zugehörigen CSS-Regeln und die toten
  JS-Zweige für einen gewählten Modus `online`; `einstellungen().modi` nennt
  jetzt `["lokal","bot"]`.
- **Online unverändert:** `start({online:{…}})` des Connectors setzt weiter
  Marke, Gegner und Stil, zeigt den Wartetext ohne Wahl und blendet den
  Starten-Knopf aus; die Partie startet wie bisher, sobald die eigene Marke
  kommt. Geprüft mit zwei Sitzungen über Port 8778.
- **Stil und Bot bleiben:** drei Stile beim direkten Start (gespeichert in
  `ticTacToeStil`), im Connector-Rahmen vom Rahmen; drei Bot-Stufen wie zuvor.
  Die Bilanz wird weiter gebucht (`ticTacToeBilanz`), nur nicht mehr im
  Startbildschirm angezeigt.
- **Layout (24 Messungen: 1280 × 800, 640 × 360, 390 × 844, 360 × 640, je drei
  Stile und zwei Modi):** überall ohne Hoch- und Querscrollen, Startknopf im
  Bild; Startbildschirm bei 390 × 844 **796 px** und damit genau ein Fenster,
  bei 640 × 360 **327 px** (Knopf unten 311/360), bei 360 × 640 592 px,
  bei 1280 × 800 Knopf unten 592/800. Im Querformat stehen die drei Wahlzeilen
  einspaltig untereinander, damit im Modus „Zwei am Gerät“ keine leere Spalte
  bleibt.
- **Geprüft:** `pruefung_start.js` **73** grün (neu geprüft: keine
  Online-Wahl, kein Block „Deine Wahl“, kein Tipp, keine Fußnote im DOM; der
  Connector-Start übernimmt Stil und Marke und zeigt nur den Wartetext),
  `pruefung_solo.js` **78**, `pruefung_multi.js` **35** und
  `pruefung_umgebung.js` **12** grün.

## 26.11.2026 · Tic Tac Toe: Startbildschirm, drei Spielmodi, Bot in drei Stufen

`spiele/brettspiele/tictac/tictactoe.html` (beide Ablagen byte-gleich,
`01e1c3fc24180bb429d1850aba741aec`): Regeln, Gewinnprüfung, Online-Weg und
Schnittstelle **2.0.0** unverändert; Sicherung des Ausgangsstands liegt unter
`sicherung/tictac-start-2026-11-26/tictactoe-vor-start.html` (nicht mehr vorhanden)
(`840a6c65a2b65978d29a2ed0ea0ef7a2`).

- **Drei Modi** auf einem neuen Startbildschirm: „Zwei Spieler an einem Gerät“
  (`lokal`), „Gegen den Bot“ (`bot`), „Online über den Connector“ (`online`).
  `start()` ohne Daten startet den gewählten Modus (Vorgabe `lokal`);
  `start({stil, online})` verhält sich wie bisher. Die Stufenleiste erscheint
  nur bei `bot`, die Stilwahl nur beim direkten Start ohne Connector; eine
  Zeile unter den Knöpfen nennt die Wahl in Worten. Kein `alert`/`prompt`.
- **Bot vollständig im Spiel** (kein Go-Code angefasst, `tictactoe.go` und
  `bot_tictactoe.go` unverändert): Der Bot spielt Kreis, der Mensch Kreuz und
  beginnt, und zieht nach 320 ms über dieselbe Prüfung wie ein Mensch.
  `leicht` nimmt einen Sieg in etwa drei von vier Fällen und blockt nie;
  `mittel` spielt Sieg → Block → Mitte → Ecke; `schwer` rechnet vollständiges
  Minimax mit Zufall unter gleich guten Zügen.
- **Gemessen (je 60 Partien, Zufallsspieler als Mensch):** `leicht` blockt
  31 %, nutzt 89 % der Siege, Mensch 25 / Bot 26 / Remis 9; `mittel` und
  `schwer` blocken und siegen 100 % (mittel 1 / 50 / 9, schwer 0 / 47 / 13).
  Jäger-Test (Drohung erzwingt Doppeldrohung): gegen `mittel` gewinnt der
  Mensch **40 von 40**, gegen `schwer` **0 von 40** (alle Remis) – der
  Unterschied ist damit nicht nur eine Zahl, sondern spielbar.
- **Drei Stile** unverändert in den Farben, jetzt auch wählbar: `normal`
  (dunkelgrün/gold), `maedchen` (rosa, Herzen), `buben` (düster, blutig).
  Eigene Wahl beim Direktstart liegt in `ticTacToeStil`; im Connector-Rahmen
  kommt der Stil von außen (`TGStil`/`data-stil` des Rahmens), dann ist die
  Wahl im Spiel verborgen (`stilWahl: false`). X und O bleiben überall
  erkennbar – Kontrast zum Feld: normal 3,99 : 1 / 6,96 : 1,
  Mädchen 5,04 : 1 / 7,81 : 1, Buben 4,80 : 1 / 12,55 : 1.
- **Layout:** 1280 × 800, 640 × 360, 390 × 844 und 360 × 640, je drei Stile und
  zwei Modi – überall ohne Hoch- und Querscrollen, Startknopf und Fußnote im
  Bild; Startbildschirm bei 390 × 844 **844 px** hoch (genau ein Fenster).
- **Geprüft:** `pruefung_solo.js` **78** grün, `pruefung_start.js` **73** grün
  (Startbildschirm, Modus-/Stufenwechsel, drei Stile in beiden Modi,
  Bot-Statistik, Tastatur/Maus/Touch, vier Fenstergrößen, keine
  Konsolenfehler), `pruefung_multi.js` **35** grün und `pruefung_umgebung.js`
  **12** grün über den echten Connector (Port 8778, zwei getrennte Sitzungen:
  Einladung, Annahme, Züge in beide Richtungen, gleiches Brett, A Mädchen /
  B Buben ohne Überschwappen, keine Stil- und Moduswahl im Rahmen).
- **Fallstrick beim Prüfen:** Der Connector merkt sich Räume und Angebote; nach
  mehreren Läufen lagen alte Karten im selben Raum und die Testannahme traf
  ein altes Angebot. Jede Online-Prüfung braucht einen **frisch gestarteten**
  Connector, sonst sind die Ergebnisse nicht eindeutig.
- **Offen:** nicht auf zwei echten Handys geprüft (nur zwei Browser-Sitzungen
  auf einem Rechner); nichts committet.

## 26.11.2026 · Super Pimmelchen: „WEITERSPIELEN“ setzt die Schlange nicht mehr in Bewegung

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich):
Nach einer Pause lief die Schlange ohne jede Eingabe in ihrer letzten Richtung
weiter, bis sie an die Wand stieß.

**Ursache:** `resumeGame()` stellte beim Fortsetzen immer
`moveTimer = setInterval(step, moveDelay)` und damit einen eigenen Takt auf,
obwohl das Spiel sonst nur fährt, solange eine Richtung gehalten wird
(`keydown`/`pointerdown` startet, `keyup`/`pointerup` beendet über
`stopMove()`). Mit der Startrichtung `{x:1,y:0}` wurde daraus „läuft von
selbst nach rechts“; mit einer zuletzt gehaltenen Richtung links war es
genauso (4 statt 5 Takte, weil die Wand näher lag), und oben/unten war der
erste Schritt am Startplatz ohnehin Wand – deshalb fiel der Fehler nur rechts
auf. Kein Sonderfall im Code, sondern ein zusätzlicher Taktgeber.

**Korrektur:** `resumeGame()` startet den Takt nur noch bei gehaltener
Richtung (`haeltRichtung()` prüft `pressedDirs` und `heldDirections`);
`pauseGame()` leert zusätzlich `heldDirections`, damit ein unter dem
Pausenblatt losgelassener Finger nicht als gehalten gilt. `heldDirections`
steht jetzt bei `pressedDirs`. `dir`, `facing`, `step()`, Leveldaten und
Spielregeln sind unverändert – die Rechtsbewegung ist kein Sonderfall.

**Vorher gemessen** (Chromium; Sicherung `sicherung/pimmel-pause-2026-11-26/`
mit den md5 `bc5b1e63…` und `330385ab…`, also exakt der Stand vor der
Korrektur, gegengeprüft): Pause bei Fahrt nach rechts → nach „WEITERSPIELEN“
5 Takte in 1,2 s ohne Eingabe, nach links 4 Takte, oben/unten 0 (Wand am
Startplatz).

**Nachher** (140 Prüfungen grün, `arbeit/tmp/pruefung_pimmel_pause.js`, je
Fassung 70): oben, unten, links, rechts je 0 Takte in 1,4 s nach dem Weiter,
Richtung und Kopf unverändert; fünf Pausen hintereinander 0 Takte; Weiter per
Mausklick, per Tipp, per `P`, nach Fensterverlust und nach Tabwechsel jeweils
0 Takte; danach zählt die erste Taste genau einen Takt in derselben Richtung,
Querrichtungen greifen weiter; 6 Schritte je Sekunde vor und nach der Pause
(kein doppelter Timer). Die bestehenden 69 Prüfungen (Stilwahl/Direktstart)
bleiben grün. Schnittstelle weiter **2.0.0**.

## 26.11.2026 · Super Pimmelchen: Stilwahl beim direkten Start

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich):
Leveldaten, 61 Level, Regeln, Aktionen und Schnittstelle 2.0.0 unverändert.

- **Neue Kachel „GRAFIKSTIL“** auf dem Startbildschirm mit `NORMAL`,
  `MÄDCHEN`, `BUBEN` – nur ohne Connector. Ein Klick stellt die Welt sofort
  um (Startbildschirm und Leinwand ziehen mit) und merkt sie in
  `localStorage` unter `superPimmelchenStil`; der nächste direkte Start öffnet
  mit dieser Welt.
- **Connector hat Vorrang:** `start({ stil })` setzt die Welt und blendet die
  Kachel aus (`#stil-block` verborgen, auch nach `startbildschirm()`); die
  gemerkte Lokalwahl wird dabei weder gelesen noch überschrieben. Eine
  Konfiguration ohne `stil` (z. B. nur `stufe`) lässt die Kachel ebenfalls weg.
- **Feldmaß:** Die Kachel kostet auf dem Startbildschirm eine Zeile. Gemessen:
  844 × 390 → Seite 390 px (kein Scrollen), 740 × 360 und 640 × 360 → 360 px
  (dort weicht die reine Einstellungsliste), 390 × 844 → 844 px; überall kein
  Querscrollen, Startknopf und Stilwahl im Bild.
- **Geprüft** (Chromium, Port 8311): **69 Prüfungen** an beiden Fassungen grün
  – Direktstart mit leerem Speicher (`normal`), Umschalten auf Mädchen und
  Buben (Leinwand 5,18,12 → 248,223,234 → 7,6,6), gespeicherte Wahl nach
  Neuladen, Partie im gewählten Stil, alle drei Connector-Stile über
  `start({ stil })` (Kachel weg, Lokalwahl `buben` unberührt), Handy und
  Querformat ohne Hoch- oder Querscrollen, keine Konsolenfehler. Dazu **16
  Prüfungen über den echten Connector** (Port 8778): Rahmen öffnet Pimmel,
  Stilwechsel klassisch/Mädchen/Buben kommt im Rahmen an, keine Stilwahl im
  Spiel, Lokalwahl unberührt, Partie läuft im Connector-Stil, Stilwechsel
  während der Partie, und ein Direktstart danach zeigt wieder die eigene Wahl.
- **Nebenbei behoben:** Die Initialisierung setzte die Welt, bevor das Feld
  aufgebaut war – bei einer gemerkten Welt lief `draw()` ins Leere und die
  Initialisierung brach ab (Seite blieb auf „nicht bereit“). Jetzt erst
  `resetStage()`, dann `setzeStil()`.

## 26.11.2026 · Neon-Tic-Tac-Toe: Schnittstelle 2.0, drei Welten, Connector-Mehrspieler

`spiele/brettspiele/tictac/tictactoe.html` (beide Ablagen byte-gleich) ist von
der eigenen Abfrage auf die Schnittstelle **2.0.0** umgestellt; Regeln (drei in
einer Reihe, Kreuz beginnt, Remis) unverändert.

- **Kein eigenes Netz mehr:** Das Spiel ruft kein `/api/tictactoe` und liest
  `room`/`id` nicht aus der Adresse. Der Connector schiebt den Stand mit
  `aktion("stand", …)` hinein (1-s-Takt, solange das Brett im Rahmen offen ist)
  und horcht auf `tictactoe:zug` / `tictactoe:neu`; Einladung und Tisch laufen
  über den bestehenden Weg `angebotAktion("bieten")` → `invite`/`accept` am
  Server. Server, `tictactoe.go` und `bot_tictactoe.go` sind unverändert.
- **Drei Welten:** `normal` (Kasino-Grün/Gold, kupfernes X, goldenes O),
  `maedchen` (rosa, weiße Bonbonzellen, Herzen) und `buben` (fast schwarz,
  blutrote Fugen, Tropfen unter dem Rahmen). Wahl ausschließlich im Connector;
  keine Stil-Leiste im Spiel, `start({stil})` richtet nur die Welt ein.
- **Startbildschirm, Ergebnis, Pause** als Karten über `spiel-start.css` und
  `spiel-start.js`; kein `alert`/`prompt`/`confirm`. Ergebnis nennt Sieger und
  Züge, „Neue Runde“ im Online-Spiel fragt die Runde beim Connector an.
- **Feldmaß:** `passeBrett()` rechnet Rahmenbreite, Fensterhöhe und Fußleiste
  ein; Brett 502 px (1280 × 800), 350 px (390 × 844), 320 px (360 × 640),
  281 px (844 × 390) – überall quadratisch, ohne Scrollen.
- **Geprüft:** 78 Einzelprüfungen ohne Connector grün (Schnittstelle,
  Fehlercodes, Ereignisse, Sieg/Remis, Tastatur/Klick, drei Stile, vier
  Fenstergrößen, keine Konsolenfehler) und **35 Prüfungen mit zwei getrennten
  Browsersitzungen** über den echten Connector (Port 8778, Raum TG-HALLE):
  Einladung annehmen, abwechselnde Züge beidseitig synchron, fremder und
  doppelter Zug abgewiesen (Spiel `aktion-nicht-erlaubt`, Server 409), Sieg →
  „Sieg“/„Niederlage“, Remis → „Unentschieden“ auf beiden Seiten, neue Runde,
  Neuladen mitten in der Partie und nach dem Ende (Brett und Ergebnis wieder
  da), eigener Stil je Spieler, keine Konsolenfehler.
- **Offen:** nicht auf zwei echten Handys geprüft (nur zwei Browser-Sitzungen
  auf einem Rechner).
- **Nachtrag (26.11.2026):** Der Stil ist nicht mehr nur im Connector wählbar –
  beim direkten Start gibt es eine eigene Stilwahl, dazu drei Spielmodi und
  einen Bot mit drei Stufen (Abschnitt „Tic Tac Toe: Startbildschirm, drei
  Spielmodi, Bot in drei Stufen“).

## 26.11.2026 · Super Pimmelchen: drei Spielwelten, Highscore-Karte, Feldmaß

`spiele/pimmel/spimmel.html` und die daraus gebaute
`Super-Pimmelchen-61-Level-Einzeldatei.html` (beide Ablagen byte-gleich):
Leveldaten, 61 Level, Stufen und Spielregeln unverändert.

- **Drei Spielwelten** statt reiner Farbvarianten: `normal` (dunkles
  Grün, Gold, Marmor, Zierlinien – der grün-goldene Kasino-Look),
  `maedchen` (Rosa, Herzen, Bögen, weiche Formen) und `buben` (Schwarz,
  Blut, Risse, harte Kanten). Geändert sind
  Boden- und Wandmuster, Brücken, Figurenleuchten, Rahmen, Anzeigen, Knöpfe,
  Startbildschirm, Pause, Spielende und Deko – pro Welt im CSS und auf der
  Leinwand. Keine neuen Bilddateien: die Verzierungen werden gezeichnet, die
  Einzeldatei bleibt ohne Asset-Ordner lauffähig.
- **Stil von außen:** `start({ stil })`; unbekannt oder fehlend heißt `normal`.
  Nur `stil` in der Konfiguration richtet die Welt ein, ohne eine Partie zu
  beginnen – der Connector übergibt so die Wahl aus `stil.js` beim Öffnen und
  bei jedem Wechsel. Das Spiel liest `tg-stil` nicht mehr und hat keine eigene
  Stilwahl; `stil.js` bleibt bei seinen drei Werten.
- **Highscore ohne `prompt`/`alert`:** Karte in der Seite mit Rangliste,
  Namensfeld, „Speichern“ und „Ohne Namen“, per Tastatur (Escape) und Finger
  bedienbar; sie liegt fest über der Seite und bleibt auch nach dem Spielende
  sichtbar, wenn das Spielfeld ausgeblendet ist.
- **Feldmaß:** `passeBuehne()` misst nach und zieht das Feld nach, bis es
  vollständig im Bild liegt; bei 844 × 390 ragt nichts mehr über den Rand.
- **Geprüft** (Chromium, Prüfkopien in `arbeit/tmp/stil/pruefung`,
  131 Prüfungen grün): drei Welten je Fassung (Startbildschirm, laufendes
  Spiel, Pause/Weiter, Highscore, Spielende mit Namenseingabe), 844 × 390
  ohne Überlauf, Touch-Bedienung sichtbar, Connector-Übergabe über
  `start({ stil })` samt Rückfall auf `normal`, Einzeldatei ohne jede
  Fremdanfrage. Die Welten unterscheiden sich messbar in Schriftfarbe,
  Rahmen, Radius und Knopfverlauf sowie im Leinwandbild; angesehen wurden sie
  nicht am Bildschirm, nur gemessen.

- **Korrektur (26.11.2026):** TrashyGecko hat genau drei Spielstile. Der
  zwischenzeitlich eingeführte vierte Stil ist wieder entfernt – aus dem
  Spiel, aus `stil.js`, aus der Connector-Zuordnung, aus Doku und Prüfungen.
  Sein edler Grün-Gold-Look ist jetzt der Stil `normal`; `maedchen` und
  `buben` sind unverändert. Gesichert vorher unter
  `sicherung/pimmel-drei-stile-2026-11-26/`.

- **Visuelle Kontrolle (26.11.2026):** beide Fassungen in Chromium bei 1280 × 800,
  844 × 390, 390 × 844 und 1600 × 900 durchgesehen (Start, Spielfeld, Pause,
  Highscore-Karte samt Formular, Spielende). Behoben: im Mädchen-Stil waren
  Einstellungs-Labels, Werte, Hinweis und „Letzte Runde“ in den dunklen
  Grundfarben auf fast weißem Papier (1,1:1) — jetzt Rosa-Töne; gewählte
  Schwierigkeit dunkler für weiße Schrift; Titel bricht wie in den anderen
  Welten. Hochformat: Anzeige-Labels stießen zusammen und der Connector-Knopf
  lag darüber — Knopf jetzt eigene Zeile, Labels enger. Der Highscore-Schleier
  war neutral und färbte Mädchen grau — jetzt je Welt getönt; Buben-Karte
  hebt sich mit roter Kante ab, Ränge und Formular-Label sind heller. Buben:
  Wände und Risse eine Stufe heller, der Irrgarten ist wieder lesbar; das
  Feld passt in jeder Größe ohne Seitenlauf, auch mit geladenen Schriften.
  Keine Leveldaten, keine Stilarchitektur geändert; Einzeldatei neu gebaut.

## 26.11.2026 · Frogger: Vollbild, Feldmaß und eigener Startbildschirm

`spiele/frogger/frogger.html` neu aufgebaut; Spielregeln, Leveldaten, Tempi,
Zeit, Punkte und Speicherschlüssel (`frogger-rekord`, `frogger-erreicht`)
unverändert. Neu daneben: `spiele/spiel-start.css` und `spiele/spiel-start.js`
als gemeinsames Gerüst für weitere Spiele (siehe
[`SPIELE-SCHNITTSTELLE.md`](SPIELE-SCHNITTSTELLE.md), Abschnitt 9).

- **Vollbild** lag vorher gar nicht vor. Jetzt übernimmt `TGSpiel.vollbild`
  echtes Fullscreen auf `#app`, auf iPhone/Safari ersatzweise ein randloses
  Pseudo-Vollbild mit derselben Bedienung. Der Knopf zeigt Zustand
  (`aria-pressed`, Beschriftung „Vollbild beenden“, Symbol ⤡), Escape beendet
  den Modus, ein zweiter Klick ebenso. Nach dem Aussteigen wird die Darstellung
  über `fullscreenchange` neu berechnet und die Fußzeile wieder eingeblendet.
- **Feldmaß:** Das Feld war 744 px hoch (quadratisch, aber höher als der
  Bildschirm) und schob die Bedienleisten aus dem Bild. `TGSpiel.feldPassen`
  misst jetzt den freien Platz der Bühne (ResizeObserver, `resize`,
  `orientationchange`, `visualViewport`, Vollbildwechsel) und setzt nur die
  CSS-Größe; gezeichnet wird weiter in 416×416, scharf über einen
  DPR-Backing-Store (`ctx.setTransform`). Gemessen: 553 px bei 1280×800,
  832 px bei 1920×1080, 565 px im Vollbild, 344 px bei 390×844, 314 px bei
  360×640, 410 px bei 1024×600, 200 px bei 844×390 – überall quadratisch,
  vollständig sichtbar, ohne Seiten-Scrollen.
- **Startbildschirm** ist kein Overlay über dem Feld mehr: Er besetzt die
  Fläche zwischen Kopfleiste und Menü (Rasterbereich `start`), HUD, Feld und
  D-Pad sind so lange ausgeblendet. Inhalt: großer Titel, SVG-Szene aus Straße,
  Fluss und Frosch, Kurzbeschreibung, Steuerungshilfen, sechs Spielinfos
  (Level, Leben, Zeit, Buchten, Levelanzahl, Rekord), hervorgehobener
  STARTEN-Knopf, Hinweis zur Levelwahl. Passt ohne internes Scrollen: 693/693
  bei 390×844, 489/489 bei 360×640, 282/282 bei 844×390, 492/492 bei
  1024×600, 895/895 bei 768×1024.
- **Gestaltung:** Arcade-Kopfleiste mit LED und Vollbild-Knopf, HUD-Chips mit
  Ziffern in Tabellenbreite, Rahmen mit Schrauben und Innenlicht, Menüleiste,
  D-Pad, Raster- und Vignettenebene über der Seite, Pause-/Level-/Game-over-
  Karten im selben Blattstil. Alle drei Grafstile (klassisch, maedchen, buben)
  mit eigenen neuen Tokens (`--akzent`, `--hud-*`, `--knopf-*`, `--rahmen-a/b`,
  `--gefahr`, `--glanz`).
- **Einbindung unverändert:** Katalogeintrag in `spiel-daten`/`spieldaten.js`,
  Öffnen über Connector-Rahmen oder eigenen Tab, Rückweg über
  `zurueck.js` (`data-ziel=".kopf" data-vor=".kopf-rechts"`) mit
  `postMessage {tg:'spiel', art:'verlassen'}`. Keine zweite Einbindungslogik,
  keine Änderung an `multiplayer-register.js` oder `halle-online.js`.
- **Tastatur:** Pfeile/WASD, P für Pause, Leertaste/Enter nur ohne
  fokussiertes Bedienelement; Escape schließt zuerst Regelblatt oder Pause und
  beendet erst danach (bzw. im Vollbild zuerst) den Vollbildmodus. Das
  Regelblatt merkt sich, ob es die Partie angehalten hat, und setzt nur dann
  fort.
- **Geprüft** (Chromium, 118 Prüfungen grün, `arbeit/tmp/frogger_pruefen.js`):
  Startbildschirm und Spielstart, Zeit läuft, Pfeiltaste bewegt den Frosch,
  Pause über P, Weiter, Escape schließt Pause und Regelblatt, Level neu,
  Vollbild an/aus per Knopf und per Escape inklusive Knopfzustand und
  Wiederherstellung, Pseudo-Vollbild auf dem iPhone-Pfad, sechs Bildschirm-
  größen (Start und Spiel), Game over über eine Testkopie mit 2 s Zeit und
  einem Leben, Neustart, Connector-Rahmen mit Zurück-Meldung, 0 Konsolenfehler.

## 26.11.2026 · Super Pimmelchen: Schnittstelle 1.1.0 (stop/pause/resume, :ende, feste Fehlercodes)

`spiele/pimmel/spimmel.html` (beide Ablagen byte-gleich): Die Startschnittstelle
ist auf **1.1.0** gehoben – `stop()`, `pause()`, `resume()` ergänzt, dazu das
Ereignis `superpimmelchen:ende` mit `{grund, punkte, level, levelAnzahl, tick}`
und ein übertragbarer `zustand()` (`tick`, `richtung`, `extras`). Der Vertrag
steht in [`SPIELE-SCHNITTSTELLE.md`](SPIELE-SCHNITTSTELLE.md).

- **Validierung streng:** nur `stufe` und `level`, nur echte Typen,
  `hasOwnProperty` statt `in`, unbekannte Felder abgelehnt. Feste Codes:
  `spiel-nicht-bereit`, `konfiguration-muss-objekt-sein`, `unbekanntes-feld`
  (Antwort nennt `feld`), `stufe-muss-text-sein`, `unbekannte-stufe`,
  `level-muss-1-bis-61-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`.
- **Tastatur:** Leertaste und Enter starten nur, wenn **kein Bedienelement**
  fokussiert ist; auf Knopf, Auswahl oder Feld löst der Browser selbst aus
  (`button, select, input, textarea, a[href], [contenteditable]`). Gemessen mit
  echten Tastendrücken (15 Prüfungen, `arbeit/tmp/pimmel_tastatur_pruefen.js`):
  ohne Fokus starten Enter und Leertaste, im Level-Feld nicht (Fokus bleibt am
  Feld), HIGHSCORE öffnet mit beiden Tasten den Dialog statt der Partie,
  VOLLBILD startet nicht, „SPIEL STARTEN“ startet mit beiden, im Spiel feuert
  die Leertaste weiter, „WEITERSPIELEN“ setzt mit Leertaste fort.
- **Pause ohne Partie:** `pauseGame()` prüft den Zustand – `zustand().pausiert`
  steht auf dem Startbildschirm nicht mehr auf `true`.
- **Gemessen** (Chromium, 41 Prüfungen grün, `arbeit/tmp/pimmel_p1_p5_pruefen.js`):
  `{level:true}`, `{level:'12'}`, `{level:12.5}`, `{level:null}` →
  `level-muss-1-bis-61-sein`; `{stufe:3}` und `{stufe:null}` →
  `stufe-muss-text-sein`; `{farbe:'blau'}` → `unbekanntes-feld` (Feld `farbe`);
  Zustand danach unverändert. `tick` zählt Züge (0 → 4 nach vier Tasten),
  `pause()` hält Uhr und tick (120/4 → 120/4), `resume()` läuft weiter
  (120 → 118), `stop()` setzt `laeuft:false` und `startbildschirm:true`,
  `pause()`/`resume()` ohne Partie → `spiel-laeuft-nicht`. Enter auf HIGHSCORE
  öffnet den Dialog (vorher startete die Partie), Leertaste ohne Fokus startet
  nicht und feuert im Spiel weiter, 50 Startaufrufe → 0 Starts, P-Taste schaltet
  genau einmal, `blur` auf dem Startbildschirm setzt `pausiert` nicht,
  `zustand()` bleibt Kopie, 0 Konsolenfehler.
- **`:ende`** gemessen an einer Testkopie außerhalb des Repos (nur `start()`
  mit `lives = 1`, sonst unverändert): Selbstkollision nach `tick 56` →
  `{grund:'verloren', punkte:560, level:1, levelAnzahl:61, tick:56}`, danach
  `laeuft:false`, `startbildschirm:true`. Der Zweig „gewonnen" ruft dieselbe
  Funktion (`meldeEnde('gewonnen')`).
- Leveldaten unverändert (Levelblock 36 221 Zeichen, sha256 `0856654…` vor und
  nach der Änderung gleich), Spielablauf und Speicherschlüssel unangetastet.
  Die Einzeldatei bleibt bei Schnittstelle 1.0.0.

## 26.11.2026 · Super Pimmelchen: eigener Startbildschirm + Startschnittstelle

`spiele/pimmel/spimmel.html` (beide Ablagen byte-gleich): Beim Öffnen erscheint
ein eigener Startbildschirm im Retro-Stil – Titel, Schwierigkeit, Start-Level
(1–61), Übersicht der Einstellungen, großer Knopf „SPIEL STARTEN“, Highscore und
Vollbild. HUD, Spielfeld und Touch-Pad sind so lange ausgeblendet; es laufen
keine Timer. Kein Grafikstil-Knopf (KLASSISCH/MÄDCHEN-BOOM bleiben zurückgestellt).

- **Stufen:** LEICHT 5 s (vorher 10 s, jetzt laut Vorgabe), MITTEL 15 s, SCHWER
  20 s. Ein neues Special erscheint je Takt, alle bleiben liegen (Ausnahme
  Totenkopf wie bisher). Gespeichert wird weiter `superPimmelchenStufe`.
- **Ein Startweg:** `starteSpiel()` ist die einzige Stelle, die eine Partie
  beginnt – Startknopf, Enter/Pfeiltasten, Pause-Neustart und die Schnittstelle
  laufen alle darüber. Rückkehr zum Startbildschirm über das Pause-Blatt
  („STARTBILDSCHIRM“), Timer werden dabei gestoppt (`stoppeAlles`). Nach
  Spielende kommt der Startbildschirm von selbst zurück und zeigt „Letzte
  Runde: … Punkte · Level …“.
- **Schnittstelle:** `window.SuperPimmelchen` mit `version` (1.0.0), `bereit`,
  `start({stufe, level})`, `einstellungen()`, `zustand()` (nur Lesen) und
  `startbildschirm()`. `stufe` = `leicht|mittel|schwer`, `level` = 1–61;
  fehlende Felder bleiben auf der aktuellen Auswahl, ungültige Werte werden mit
  `{ok:false, fehler}` abgelehnt, ohne das Spiel anzufassen; bei laufender
  Partie `fehler:'spiel-laeuft'`. Nach der Initialisierung `bereit = true` und
  Ereignis `superpimmelchen:bereit`. Ein gültiger Aufruf überspringt den
  Startbildschirm; unbekannte Felder werden ignoriert (später erweiterbar).
- **Geprüft (Chromium, 24 Einzelprüfungen grün + Takt-/Layout-/Ende-Läufe):**
  Startbildschirm beim Öffnen, MITTEL vorgewählt, LEICHT/MITTEL/SCHWER schalten
  Anzeige und Takt; echte Specials gemessen: 4 s → 0 und 6,1 s → 1 (5 s),
  13 s → 0 und 16 s → 1 (15 s), 18 s → 0 und 21 s → 1 (20 s), nach 22 s liegen
  4; Pause hält Takt und Uhr an; Start-Level 1, 30 und 61 laden; Uhr läuft nach
  Neustart einfach (3 s → 3 s); Pause → Startbildschirm → Neustart sauber;
  Spielende bringt den Startbildschirm mit Ergebniszeile; Highscore-Eintrag
  bleibt lesbar; ungültige Schnittstellenwerte (Level 0/99/„abc“, Stufe
  „ultra“, String, leeres Objekt bei laufender Partie) ändern nichts; 0
  Konsolenfehler. Layout: Startblatt 581 px (PC/Tablet), 604 px (Handy hoch),
  345 px (Handy quer, zweispaltig) – ohne Scrollen, alle Knöpfe im Bild,
  Startknopf 52/40 px, Stufen 44/38 px; Vollbild aus dem Startmenü und im Spiel
  (Feld 1272×699, 382×210, 628×345) ohne Verschiebung; Tastatur 9,9→13,9,
  Touch 13,9→17,9. Leveldaten (36 221 Zeichen) byte-gleich.
- **Einzeldatei nachgezogen:** `Super-Pimmelchen-61-Level-Einzeldatei.html`
  zeigt denselben Startbildschirm (gleiches Blatt, gleiche Blöcke) und hat
  dieselbe Schnittstelle (`window.SuperPimmelchen` 1.0.0 mit `bereit`,
  `start`, `einstellungen`, `zustand`, `startbildschirm`). Ihre Eigenheiten
  bleiben: `:fullscreen` statt `bildschirm-voll`, ein einzelnes Special
  (`extra`) statt Liste, kein Pause-Blatt. Ihr bisheriger Zufallstakt
  (5–20 s) folgt jetzt der Stufe (5/15/20 s, gespeichert in
  `superPimmelchenStufe`). Leveldaten ebenfalls byte-gleich (36 221 Zeichen);
  20 Prüfungen grün (Startbildschirm, 61 Level, MITTEL vor, Takt echt gemessen
  4 s→0/6,2 s→1, 13 s→0/16 s→1, 18 s→0/21 s→1, Level 30/61, Schnittstelle
  gültig/ungültig, Highscore, 0 Konsolenfehler) und Layout 575/565/336/575 px
  ohne Scrollen. Ohne Pause-Blatt gibt es dort keinen Weg zurück mitten in der
  Partie – nur nach Spielende (automatisch) und über
  `SuperPimmelchen.startbildschirm()`.

## 26.11.2026 · Smilie-Auswahl: Kategorien beim ersten Einblenden zusammengedrückt

Die Reiter über dem Smilie-Raster waren beim ersten Öffnen nur noch ein dünner
Streifen (Höhe 10 px, Text abgeschnitten); erst nach einem Klick auf eine Kategorie
hatten sie ihre richtige Höhe. Breite war nie betroffen (41–94 px je Reiter).

- Ursache: `.smiley-panel` ist eine Spalte mit `max-height:min(50vh,340px)`. Beim
  Reiter „Alle“ meldet das Raster 2100 px Inhaltshöhe; da Reiterzeile (durch
  `overflow-x:auto` mit Mindesthöhe 0) und Kopfzeile schrumpfbare Flex-Elemente
  waren, verteilte der Browser die fehlende Höhe auf genau diese beiden – das
  Raster selbst behielt seine Mindesthöhe. Am Handy stand die Schutzregel
  (`flex:0 0 auto`) schon im `@media (max-width:1023px)`-Block, am Desktop fehlte sie.
- Korrektur (nur CSS, `connector.html`): `.smiley-panel .smiley-kopf,
  .smiley-panel .smiley-tabs{flex:0 0 auto}` – Kopf und Reiter behalten ihre Höhe,
  das Raster scrollt wie bisher.
- Gemessen (Chromium, erster Ladevorgang): Reiterhöhe 24 px sofort, nach 900 ms,
  nach Kategorieklick und nach Schließen/erneutem Öffnen – alle acht Reiter gleich
  hoch, Reiterzeile 26 px. Desktop 1280×800 (Panel 383 px, Reiterzeile 365 px breit),
  Desktop 900×700, Handy 390×844 (374/356) und Handy quer 844×390 (828/810) gleich.
  Vorher: 10 px beim ersten Öffnen, 19,8 px nach Klick (Desktop).
- Funktion unverändert: 275/275 Bilder geladen, Suche „tanz“ 15 Treffer, Kategorie
  „tiere“ 15, Auswahl schließt das Panel und setzt die Vorschau, 0 Konsolenfehler,
  Raster scrollt (2100 px Inhalt bei 251 px Höhe).
- Ablagen byte-gleich, Sicherung der Hilfsskripte nicht nötig (Einmalprüfungen).

## 26.11.2026 · Smilies auf den neuen, sortierten Bestand umgestellt

Maßgeblich ist jetzt der neu sortierte Ordner `spiele/connector/smilies` mit
Unterordnern als Kategorien. Er ist in beiden Ablagen byte-gleich übernommen;
der alte Stand (341 Dateien) liegt als Sicherung in
`arbeit/sicherung/2026-11-26-smilies-neu/smilies-alt`.

**Bestand:** 275 Grafiken – **149 png, 101 gif, 24 webp, 1 jpg**; dazu die
unveränderte Anleitung `s (1).md` (per `.gitignore` nicht im Repo). Verteilung:
**böse 56, love 37, tanz 15, tiere 15, traurig 13, xxx 68**, ohne Ordner 71.
Im Repo sind dafür 272 alte Dateien entfallen, 68 an gleicher Stelle ersetzt und
207 neu dazugekommen. Inhaltlich sind alle Bilder des alten Standes bis auf zwei
(`s (138).png`, `s (139).png`, je ~1,1 kB) im neuen Bestand enthalten – die
übrigen sind umbenannt oder ersetzt; 63 Bildinhalte sind neu. Nichts gelöscht,
umbenannt oder ausgetauscht wurde von mir.

**Kein Codeeingriff nötig:** Server (`smilies.go`) liest den Ordner bei jeder
Abfrage neu, ein Unterordner ist die Kategorie, und die Auswahl im Connector
(`connector.html`) baut Reiter, Suche und Vorschau aus dieser Antwort. Ein
Unterordner mit Umlaut (`böse`) funktioniert ohne Sonderfall, weil der Pfad
kodiert und serverseitig wieder dekodiert wird.

**Geprüft am laufenden Connector (Port 8778, echter Server):**
`GET /api/smilies` → **275 Einträge**, Kategorien wie oben, keine doppelten
Namen; **alle 275 Pfade 200** und byte-gleich zur Dateigröße, auch
`/spiele/connector/smilies/böse/böse (1).gif`. Auswahlfenster: Reiter
„Alle · böse · love · tanz · tiere · traurig · xxx · Ohne Ordner“, **275 Bilder
in „Alle“, 0 kaputt, 0 doppelt**, je Kategorie 56/37/15/15/13/68/71 mit allen
Bildern geladen. Suche „love (3“ → 2 Treffer, „böse“ → 56, „tanz“ → 15. Eine
Grafik aus `böse` gewählt, gesendet und im Chat wieder gefunden
(`böse/böse (10).gif`, geladen, nicht als „Nicht gesendet“ markiert, 0
Konsolenfehler). `go vet ./...` sauber, `go test -count=1 ./...` **283,6 s, ok**
(kein Go-Test berührt Smilies).

**Bekannt, bewusst nicht angefasst:** `love/love (1).webp` und
`xxx/xxx (4).webp` sind byte-gleich (12 358 B) – doppelter Inhalt, aber zwei
gewollte Einträge; gelöscht wird hier nichts ohne Ansage.

---

## 26.11.2026 · Super Pimmelchen: Pausenzeile im Hochformat unter dem Feld

Die Leiste mit Pause, Neustart und Vollbild lag im Hochformat als schwebender
Block über den obersten Feldreihen, obwohl unter dem Feld viel Platz frei war.
Jetzt steht sie dort im Textfluss **unter dem Spielfeld** (gemessen 390 × 844:
Feld endet bei 258 px, Leiste beginnt bei 264 px, 30 px hoch, rechtsbündig,
Steuerung darunter ab 306 px) und `passeBuehne()` zieht ihre Höhe von der freien
Fläche ab. Im Querformat bleibt sie die schwebende Leiste (844 × 390: Leiste
`absolute` bei x 699/y 33), im Vollbild ebenfalls. Geprüft: Hochformat,
Drehung hin und zurück, Pause an/aus, keine Konsolenfehler.

---

## 26.11.2026 · Super Pimmelchen fertiggestellt: drei Stufen, Querformat, Vollbild, Pause

**Nur `spiele/pimmel/spimmel.html` angefasst** (beide Ablagen byte-gleich), Sicherung
vorher in `arbeit/sicherung/2026-11-26-super-pimmelchen/`. Die 61 Level sind
unverändert: `LEVEL_1_MAP` plus 60 Einträge in `LEVEL_MAPS`; alle 61 über die
Levelauswahl geladen, 0 Warnungen („Level … fehlt oder hat falsche Dimension“),
Anzeige läuft bis „61“.

**Stufen.** Leicht 10 s, Mittel 15 s, Schwer 20 s – nur der Takt der Specials hängt
daran (`STUFEN`), die Wahl steht in der Levelauswahl und wird als
`superPimmelchenStufe` gespeichert. Gemessen im Browser (Zeitstempel im Taktgeber):
Leicht **10,01 / 9,99 s**, Mittel **15,01 s**, Schwer **20,00 s**.
Der Auftrag nennt in §9 für Leicht „5 Sekunden“, in §3 „10 Sekunden“ – umgesetzt
ist §3 (10 s); eine Zeile in `STUFEN` ändert das.

**Specials bleiben liegen.** Bisher gab es genau einen Platz (`extra`): lag dort
etwas, erschien nichts Neues. Jetzt eine Liste (`extras`), neue Specials suchen sich
ein freies Feld, ein liegendes wird weder ersetzt noch gelöscht; nur der Totenkopf
verschwindet weiter nach 5–10 s (bestehende Regel). Gemessen: nach 11 / 22 / 33 s
lagen **1 / 2 / 3** Specials gleichzeitig.

**Takt ohne Doppelauslösung.** Ein einziger `setInterval` (200 ms) prüft eine
Fälligkeit; er wird beim Pausieren angehalten, beim Weiterlaufen neu gestellt und
von Levelwechsel oder Drehung **nicht** neu gestartet. Gemessen: 10,43 → 9,99 s
über eine Drehung hinweg, 18,09 s über eine 6-s-Pause (Pause + neuer Takt, kein
Nachtrag), 9,99 s über einen Levelwechsel.

**Querformat (390 × 844 → 844 × 390, Touch).** `passeBuehne()` rechnet das Feld aus
der freien Fläche (20:11, nie verzerrt): Hochformat **378 × 207** (Verhältnis 1,826),
Querformat **631 × 347** (1,818) bei 31 px hoher Anzeigezeile, kein Hoch- oder
Querscrollen (Seite genau 844 bzw. 390). Im Querformat liegt die Steuerung
halbtransparent unten rechts über dem Feld (44-px-Tasten, Feuerknopf 84 px),
Überschriften, Startleiste und der Connector-Knopf sind im Spiel ausgeblendet.
Drehen zurück ergibt wieder 378 × 207; Neuberechnung über `resize`,
`orientationchange`, `visualViewport` und `fullscreenchange`.

**Vollbild.** Ein und aus über die Leiste (PC/Handy), zusätzlich aus dem Pause-Blatt;
die Größe wird nach dem Wechsel neu gerechnet (Hochformat **382 × 210**, Verhältnis
1,819; Querformat 345 px hoch). Erlaubt der Browser kein echtes Vollbild, füllt
`body.pseudo-vollbild` das Fenster – gleiche Ansicht, gleicher Weg zurück.

**Pause.** Neu: Knopf in der Spielleiste, `P`/`Escape`, Tabwechsel und Fensterverlust;
das Blatt bietet Weiterspielen, Neustart, Vollbild und Verlassen. Nach dem Weiter
läuft die Bewegung von selbst wieder an.

**Steuerung.** Pfeiltasten und WASD unverändert, Leertaste schießt, Enter startet.
Loslassen hält an (gemessen: x 10 → 13, danach 0,6 s unverändert), Tippen auf ▲ setzt
die Richtung. Der Connector-Knopf bleibt in der Kopfzeile, ohne eine zweite Reihe zu
öffnen (sechste Spalte).

**Geprüft:** alle 61 Level, Takt je Stufe, liegende Specials, Drehung, Pause,
Levelwechsel, Neustart (Punkte 0, Level 01), Tastatur, Touch, Vollbild an/aus,
PC 1280 × 800 (Feld 948 × 521, Seite genau 1280 × 800) – **0 Konsolenfehler**.
Nicht durchgespielt: eine Partie über alle 61 Level am Stück; IOS-Safari und echte
Geräte wurden nicht getestet.

---

## 26.11.2026 · Mädchenstil am PC ruhiger, Rotlicht auf vier Stunden ausgelegt

**Mädchenstil.** Am Handy trägt die kräftige Rosafläche die Seite, am PC wurde
dieselbe Fläche zur Leuchtwand: bei 1440 px füllte `#f7a6d4` alles außer der
Inhaltsspalte, Karten und Tafeln hoben sich kaum ab. Jetzt liegt auf großen
Bildschirmen ein Verlauf aus Weiß, Rosé und Altrosa (`#fdf8fa → #f9e7ee →
#f3d5e1 → #eecad7`) unter einer sehr leisen Herzkulisse (SVG-Kachel, 264 px,
Deckkraft 3,4–4,8 %, keine Animation). Geändert in `spiele/stil.js` – dort
liegt die zentrale Stilwahl, 101 der 104 Seiten mit Mädchenstil laden sie –
und in `spiele/wuerfelspiele/stil.css` (hellere Tafeln und Karten, feinere
Linien, weicherer Schatten, Herz neben der Überschrift, sichtbarer
Tastaturfokus). Alles hängt an `@media (min-width: 641px)` bzw. `561px` und an
`html[data-stil="maedchen"]`: Klassisch und Buben sind unberührt, die
Handy-Ansicht ist **pixelgleich** geblieben (Vergleich 390 × 844 vorher/nachher
mit `cmp`). Geprüft bei 1024, 1440 und 1920 px an Sammlung, Würfelpoker, Dame,
Kniffel, 1×1 und der Spielehalle; Text auf Karte und Tafel bleibt dunkel auf
fast weiß (Kontrast über 7:1), nur Flächen, Rahmen und Hintergrund ändern sich.

**Rotlicht.** Die Partie war nach **58 Minuten** durch (Simulation, optimales
Spiel), weil die Einnahmen am gesamten Multiplikator hingen: Stufe, Upgrades und
Standorte multiplizierten den Lohn, die Preise blieben aber gleich – jede Stufe
machte die nächste billiger, die letzten fünf Stufen fielen im Minutentakt.
Neu:
- **Stufen** kosten gleichmäßig das 43-Fache der vorigen (500 € bis 5,84 Brd. €)
  und heben die Einnahmen nur noch von ×1,5 auf ×3,48 (vorher ×1 bis ×6).
- **Personal** ist teurer (Preise ×1,6 bis ×2,2 ab Ali), zahlt mehr Lohn und
  steigt je Kopf um 1,33–1,39 (vorher 1,23–1,29) – Mengenkauf lohnt nicht mehr.
- **Verbesserungen** wirken schwächer (×1,06 bis ×1,32 statt ×1,15 bis ×1,8),
  **Standorte** geben ×1,05 (vorher ×1,22) und kosten das 2,5-Fache.
- **Erfolge** geben zusammen +30 % (vorher +85 %), **Ereignisse** zahlen 15–45 s
  Ertrag statt 20–90 s.
- **Offline:** zwei Stunden zählen voll, die beiden Buchhaltungen geben je eine
  dazu (maximal vier, vorher acht). Eine Nacht kürzt die Partie damit nicht ab.
- Der Klick-Erfolg „1000 Handgriffe“ war bei 60 s Takt nie erreichbar und heißt
  jetzt „400 Handgriffe“.

Gemessene Spieldauer bis „Stufe 10 + alle Verbesserungen“ (1-s-Simulation,
`pruefung.js`, drei Spielweisen): aktiv **3:55–4:21 h**, normal **3:49–4:30 h**,
vorsichtig **5:25–5:48 h**. Alle 20 Erfolge werden in jedem Lauf erreicht.
Stufenabstände im Normallauf: 9, 31, 27, 22, 18, 42, 39, 23, 35 Minuten – in
jeder halben Stunde passiert etwas. Zwei Stunden Pause nach 20 Minuten Spiel
kürzen die aktive Spielzeit um rund 20 Minuten (4:17 → 3:57); acht Stunden
Pause bringen nichts mehr, weil bei vier Stunden gekappt wird. Neue Prüfung `sicherung/2026-11-26-rotlicht-balance/pruefung.js`
(71 Prüfungen, 0 Fehler) samt `durchspiel.js` und `offline.js`; der alte Kern
liegt als `rotlicht-kern.vorher.js` daneben.

---

## 26.11.2026 · Wiederverbindung: Partie, Chat und Platz überleben den Abbruch

**Fehler (reproduziert, nicht vermutet):** Bei einer laufenden 10.000-Runde zu
zweit erschien „Verbindung wackelt“, danach war der Chat leer, die Partie weg,
beide Spieler standen aber weiter im Raum und die Anzeige sagte „Verbunden“.
Nachgestellt mit einem echten Serverneustart: vorher Raum `TG-F000`, 7
Chatzeilen, Partie `active`; nachher standen beide in einem **neuen** Raum
`TG-4C0C` mit 3 Zeilen (nur Beitritt), der Spielrahmen zeigte weiter auf
`TG-F000` und blieb bei „Verbindung wackelt“ – dauerhaft.

**Ursache (drei Punkte, alle im Code nachweisbar):**
1. Räume und Partien liegen nur im Speicher; `/api/zustand` antwortet nach einem
   Neustart mit 404. `join()` hat das als „Raum weg“ gedeutet, `activeRoom`
   geleert und über `/api/rooms` **still einen neuen Raum** angelegt (dessen
   Kennung war zufällig). Der Chat war damit leer, die Partie unerreichbar – und
   der Rahmen fragte weiter den alten Raum, also für immer „wackelt“.
2. `gameTimeout` stand bei **90 s**, die Platzreservierung bei 150 s: Ein Funkloch
   über 90 s beendete die Partie, obwohl der Platz noch reserviert war.
3. Die Verbindungsanzeige meldete „Verbunden“, sobald irgendein Ruf durchging –
   ohne zu prüfen, ob die Spielsitzung noch existiert. Es gab keinen Weg zurück
   und keinen Endzustand, nur eine Endlosschleife.

**Geändert:**
- `spiele/connector/types.go`: `gameTimeout` 90 → **150 s**, `presenceTimeout`
  150 → **180 s** (erst die Partie, dann der Platz). Nach 60 s Stille meldet der
  Server **einmal** „X ist gerade nicht erreichbar – die Partie bleibt bis zu
  zwei Minuten stehen.“ (neues Feld `WegGemeldet`), statt sofort aufzulösen.
- `spiele/connector/lobby.go`: Der gemeinsame Raum hat die **feste Kennung
  `TG-HALLE`** und wird bei Bedarf neu angelegt. Nach einem Neustart finden
  offene Seiten denselben Raum wieder, statt in einem neuen zu landen.
- `spiele/connector/zustand.go`: `start` (Startzeit des Prozesses) in jeder
  Antwort – daran erkennt die Seite einen Neustart.
- `spiele/connector/idempotenz.go` (neu): Doppelte Spielzüge. Jeder POST trägt
  eine Marke (`X-Aktion`); dieselbe Marke wird innerhalb von 90 s **nicht noch
  einmal ausgeführt**, sondern liefert die gespeicherte Antwort (nur 2xx, max.
  128 KB, max. 400 Einträge). Lebenszeichen, Chat, Raumverwaltung und
  Einladungen sind ausgenommen.
- `spiele/connector/connector.html` (byte-gleich in `connector-online/`):
  Zustandsautomat für die Verbindung – „Verbunden“, „Verbindung unterbrochen –
  Wiederherstellung läuft“, „Wiederverbindung läuft (Versuch n von 6)“,
  „Wieder verbunden“, „Verbindung verloren“ mit Knopf **„Zurück ins Spiel“**.
  Sechs Versuche mit 1/2/4/8 s Pause, ohne die alte 30-s-Sperre; kein stiller
  Raumwechsel mehr (404 → ehrliche Meldung + Knopf). Nach einer Wiederverbindung
  prüft derselbe Statusruf die Partie: Fehlt sie, wird der tote Rahmen
  geschlossen und der Grund genannt. Ein Serverneustart (andere `start`-Zeit)
  wird ausdrücklich gemeldet.
- `spiele/token.js`: Zentral für **alle** Spielseiten – ein 403 „bitte
  beitreten“ meldet den Platz einmal neu an (mit eigenem Token und
  Gerätekennung) und wiederholt dieselbe Anfrage mit derselben Aktionsmarke.

**Geprüft (echter Connector, Chromium, zwei getrennte Browser-Kontexte):**
- Serverneustart mitten in der Partie: beide bleiben in `TG-HALLE`, Status nach
  2 s „Verbunden“, toter Rahmen geschlossen, Meldung „Der Spielserver wurde neu
  gestartet …“; vorher (alter Stand) landeten beide in `TG-4C0C` mit leerem Chat.
- 12 s weg während eines Zuges, Gegner schreibt: gleiche Kennung, Partie
  `active`, Würfel `4,2,2,5,3,4` unverändert, Nachricht des Gegners im Chat.
- 100 s weg: Partie `active`, gleiche Würfel und Punkte, Rahmen offen; der
  Mitspieler sah nach 60 s die „nicht erreichbar“-Meldung.
- Beide gleichzeitig 20 s weg: beide wieder `active`, gleiche Würfel, Rahmen
  offen.
- 50 s ohne Netz: „Wiederverbindung läuft (Versuch 4/6)“ → „Verbindung
  unterbrochen – Wiederherstellung läuft“ → nach 6 Versuchen „Verbindung
  verloren“ **mit Knopf**; Netz zurück → „Verbunden“, gleiche Partie, gleiche
  Kennung.
- `go vet ./...` 0; `go test ./...` connector **237,6 s**, grün; connector-online
  `go vet` + `go build` grün, `connector.html` byte-gleich.
- Neu: `wiederaufnahme_test.go` (lokal, nicht im Repo) – 100 s Aussetzer beendet
  die Partie nicht, 160 s beenden sie, der Platz bleibt bis 180 s; fester
  Hauptraum überlebt einen Neustart; dieselbe Aktionsmarke wird nur einmal
  ausgeführt (`X-Aktion-Wiederholt: 1`).

**Grenzen:** Ein echter Serverneustart löscht den Speicher – Chat und Partie von
vorher sind dann wirklich weg (Render hat keine dauerhafte Platte). Das wird
jetzt gesagt und der Rahmen geschlossen, statt es zu verstecken. Getestet ist
10.000 durchgespielt; die Wiederverbindung sitzt zentral in `connector.html`,
`token.js` und `idempotenz.go` und gilt damit für alle Spiele, einzeln
durchgespielt wurden sie nicht. Zweiter Spieler war ein zweiter Browser-Kontext,
kein echtes zweites Gerät.

---

## 26.11.2026 · Favoriten-Kacheln öffnen wieder den Mehrspieler-Weg

**Fehler:** Die sechs Bild-Kacheln über der Spieleübersicht starteten mit
`openGame(…)` direkt in die Partie – ohne den Tisch, den „Online spielen“ über
`/api/angebot` anlegt. Niemand konnte beitreten, die Partie wartete ohne Runde.
Dasselbe tat `?spiel=…`. Die Spielhalle hatte den Weg in den Connector ganz
verloren: beim Vorab-Rendern von `spiele.html` (Commit `c24f11c`) fielen
`multiplayer-register.js` und `halle-online.js` heraus, jede Kachel verlinkte
direkt auf die Spielseite – auch bei den 71 Spielen mit Mehrspieler-Modus.

**Geändert** (`spiele/connector/connector.html`, byte-gleich in
`connector-online/`): Favoriten-Kachel und `?spiel=…` rufen `zeigeSpielKarte()` –
Kategorie auf, Karte in den Blick, kurz umrandet, Hauptknopf fokussiert. Damit
gilt für Kachel und Karte dieselbe Startlogik mit allen Modi. In
`spiele/spiele.html` und `spiele/halle-online.js` sind beide Skripte wieder
eingebunden; Klicks auf Favoriten- und Hallenkacheln führen für Spiele aus
`multiplayer-register.js` in den Connector (`?spiel=<kennung>`), Einzelspieler
und Werkzeuge bleiben direkt. Kachel-Ziele werden mit umgeschrieben (neuer Tab),
Pfade normalisiert (`brettspiele/…` ↔ `/spiele/brettspiele/…`).

**Geprüft** (Chromium, echter Connector): 10.000 über Favoriten-Kachel →
Karte/Modi, „Online spielen“ legt den Tisch an; zweiter Browser über
`?room=TG-…` im selben Raum, „Mitspielen“ öffnet dieselbe Partie, beide Lobbys
zeigen beide Spieler, „Bereit“ beider schaltet „Spiel starten“ frei. Normale
Hallenkarte nimmt denselben Weg; Mahjong und Würfelbecher starten direkt;
Mahjong-Karte ohne „Online spielen“; „Gegen Computer“ (Pig) mit Bot, ohne
Angebot; Handy 390 × 844 mit Karte im Bild (337 px). `go test ./...` grün.
Grenze: Emulation statt echtem Telefon, zweiter Spieler als zweiter
Browser-Kontext.

## 26.11.2026 · Chat am Handy tiefer, Smiley-Auswahl passt ins Bild

**Fehler:** Im Handy-Layout stand `#chatbox` per `order:1` direkt unter dem Kopf
(Chatbeginn bei 46 px). Das Smiley-Fenster hing fest über der Eingabezeile
(`position:absolute; bottom:calc(100% + 6px)`) – weil die Eingabezeile ganz oben
lag, öffnete es nach oben aus dem Bild: hochkant `top −2 px`, quer `−24 px`, die
obersten Kacheln waren abgeschnitten und nicht antippbar.

**Geändert** (`spiele/connector/connector.html`, byte-gleich in `connector-online/`):
Reihenfolge im Handy-Block jetzt Spieler (1), Einstellungen (2), Chat (3); dazu
`smileyPanelPlatzieren()`, das die Eingabezeile und den sichtbaren Bereich
(`visualViewport`) misst und das Fenster über der Eingabe (ab 240 px Platz), sonst
darunter, sonst über die ganze Höhe öffnet – Lage und Höhe auf 8 px Rand begrenzt,
`position:fixed` nur in diesem Bereich, neu gerechnet bei Drehen, Tastatur,
Adressleiste und Scrollen. Solange es offen ist, ist der schwebende Chat-Knopf aus.
Am PC (≥1024 px) steigt die Rechnung sofort aus; dort bleibt alles beim CSS.

**Gemessen** (Chromium-Emulation, echter Connector 8767): Chat beginnt statt bei
46 px bei **320 px**; Fenster hochkant **8 … 306** (vorher `−2 … 338`), quer
**8 … 348** (vorher `−24 … 171`), bei auf 560 px verengtem Fenster (Tastatur)
**227 … 552**, mit offener Partie (Chat 287 px) **274 … 614** – überall `passt: true`.

Oberste und unterste Kachel angetippt → Auswahl übernommen, Nachricht mit Bild
gesendet (`naturalWidth > 0`), Escape und Klick daneben schließen, Drehen bei
offenem Fenster rechnet neu (298 → 340 → 298), Partie öffnen/schließen unverändert,
keine Seitenfehler. **PC 1280 × 800 unverändert:** Chat 147 … 800 (653 px), Fenster
381 … 721 (340 px). Grenze: Geräte-Emulation statt echtem Telefon, Tastatur über
kleinere Fensterhöhe nachgestellt.

## 25.11.2026 · Snake wieder Einzelspieler, Würfelspiele als Mehrspieler

**Snake:** Die Spielhalle öffnet jede Seite mit `?room=…&id=…`; Snake schaltete daraufhin
in die Zwei-Spieler-Lobby um – der Einzelspieler war aus der Halle nicht erreichbar. Das
Duell gilt jetzt nur mit `&art=duell` (der Connector setzt das an seinen vier
Snake-Aufrufen, `spielAdresse(path, art)`); ohne den Zusatz startet Snake allein, bei
Raum+Kennung steht zusätzlich „Duell im Raum“ im Menü.
Geprüft (headless Chromium, ohne Testhaken): Startbild „SNAKE · EINZELSPIELER“, HUD nur
Punkte/Länge/Tempo/Rekord, kein Mitspielertext im DOM, Game Over nach 3,9 s, „Nochmal“
setzt auf 0 Punkte / Länge 3, zweiter Lauf läuft. Apfel: 10 Punkte, Länge 3 → 4, Rekord
10 im `localStorage`. Duell im Raum TG-33D5 gegen Bot „Mumpitz“ (`action=bot`): Menü
ausgeblendet, Stand „Namenloser 2 0 : Mumpitz 1“, Runde 1 abgeschlossen.

**Würfelspiele:** Alle 25 (7 unter `brettspiele/`, 18 in `wuerfelspiele/`) waren als
`solo` geführt und standen damit unter „Einzelspieler“, obwohl sie einen Tisch für 2–6
Personen und über den Connector Computergegner haben. Merkmale jetzt
`lokal zwei computer`, auf den Hallenkarten „Solo“ → „Bots“.
Gemessen im Connector: „Einzelspieler“ 52 → **36** Spiele (0 Würfelspiele),
„Mehrspieler“ **72** mit allen 25; je Würfelkarte die Knöpfe „Am Gerät spielen“,
„Gegen Computer“, „Online spielen“. Lokal zu zweit: Beelzebub, 5 Runden,
**40 : 20** mit Siegmeldung. Gegen Computer: Beelzebub mit Bot „Vroni“, Bot würfelt und
punktet (27). `go test ./...` in `spiele/connector` grün (229 s, u. a.
`bot_wuerfel_test.go` über alle 18 Spiele, `bot_snake_test.go`).

**Zahlen und Wege:** `spiele.html` lädt jetzt `spieldaten.js` und setzt „N Spiele ·
N Kategorien“ daraus (**95 / 6**, vorher 94); Werkzeugkachel und
`android/start/app.html` ebenfalls 95. `python spiele/pruefe-spieldaten.py` läuft ohne
Abweichung (vorher 3). Keine CDNs, keine neuen Bibliotheken.

**Noch offen:** Das verlinkte APK ist der alte Bau; `assets/www` und `katalog.json`
entstehen beim Bauen und wurden nicht von Hand geändert – die App zeigt die neue
Zuordnung erst nach einem Neubau.

## 24.11.2026 · Schritt 7: Cache- und Ausfallverhalten geprüft

Geprüft auf Emulator B (Android 14) mit dem Debug-Bau 1.17/18, Flugmodus
(`Active default network: none`), echte Tipps über `uiautomator`, WebView-Inhalt über
DevTools. Kein Quellcode geändert – nur Messungen; Testkatalog und Testseite danach
zurückgebaut (Katalog `fa50d261…`, Mahjong-Seite `1eaab258…`).

- **Ohne Netz:** Start 722 ms (`am start -W`, COLD), Spielhalle 94 Spiele / 6 Kategorien
  in 54 ms, lokales Spiel (Mahjong) 3,52 s nach dem Tipp geladen, 144 Bilder / 0 kaputt,
  `readyState complete`. Einziges Log: `www/favicon.ico` fehlt (404). Ein Online-Spiel
  ohne Netz zeigt die englische Chromium-Seite „Webpage not available“
  (`net::ERR_INTERNET_DISCONNECTED` −2); die App schreibt danach trotzdem
  „Spielseite geladen“.
- **Veralteter Katalog:** 95 Einträge – einer auf eine fehlende Seite, einer mit
  unbekannter Kategorie – werden ungeprüft gelistet. Fehlende Seite → 404 aus
  `HomepageAssets`, Chromium-Seite `net::ERR_HTTP_RESPONSE_CODE_FAILURE`, keine
  App-Meldung und kein Weg außer „Zurück“. Unbekannte Kategorie → Kopf „Weitere · 1“.
  Unlesbares JSON → „Der Spielekatalog fehlt im App-Paket. Bitte die App neu
  installieren.“, kein Absturz.
- **Liegengebliebene Seiten:** 303 HTML-Seiten im Paket, 105 unter `spiele/`, 94 im
  Katalog; die 11 übrigen sind Werkzeuge/Infoseiten und alle verlinkt (0 verwaist). Eine
  künstlich abgelegte Alt-Seite (60 B) verschwindet beim nächsten `homepageKopieren`.
  Nach einem App-Update erscheint ein geänderter Seitentitel sofort – kein alter
  Cache-Stand.
- **Cache:** nach dem Leeren und einem Spiel + Halle 324 KB in 22 Dateien, davon 216 KB
  V8-Code-Cache; keine Seitenkopien im HTTP-Cache.

Offen (nur festgestellt, nicht geändert): Für Online-Spiele ohne Netz und für
Katalogeinträge ohne Seite gibt es keine deutsche Meldung in der App.

---

## 24.11.2026 · Schritt 2: Alte Zahlen und Bauskripte bereinigt

- **Spielzahlen:** Die App-Kachel in `spiele.html` sagte „91 Spiele offline“ →
  **94**. Der App-Start (`start/app.html`) sagte „65 Spiele mit mehreren“ →
  **71** (Online-Spiele; 72 ist die Vereinigung mit den lokalen
  Zwei-Personen-Spielen). `spiele/android/README.md` nannte zweimal 91 →
  **94**. `ANDROID-ARCHITEKTUR.md`: 91 → 94, 9 → **6 Kategorien** (so viele
  stehen in `spieldaten.js` und `katalog.json`). `ENTSCHEIDUNGEN.md`: 91 → 94,
  Stand 24.11.2026 mit 6 Kategorien; der alte Widerspruch bleibt als Hinweis
  („früher stand dort 91, im Katalog 94“) erhalten.
- **Alte Bauskripte aus dem App-Paket:** `gewonnen_js_bauen.py` und
  `lob_js_bauen.py` lagen als Kopien unter
  `assets/www/spiele/` und damit im APK. Entfernt; `homepageKopieren`
  schließt jetzt `**/*.py`, `**/*.sh` und `**/*.ps1` aus. Die Quellwerkzeuge
  unter `spiele/` bleiben (sie bauen `gewonnen.js`/`lob.js` aus den lokalen
  Textdateien).
- **Keine eingebettete Spieleliste mehr:** `KATEGORIEN`, `SPIELE`, `TEXTE`
  und `HIGHLIGHTS` werden nur noch in `spiele/spieldaten.js` definiert.
  `spiele.html` und beide `connector.html` laden die Datei je einmal
  (`<script src…spieldaten.js>`), enthalten keine Pfad-Zeilen der alten Liste
  (0 Treffer) und keine Inline-Definition. Gemessen im laufenden Connector:
  Halle **94 Karten**, Connector **95 Karten**, je **1** Daten-Skript,
  **0** Inline-Listen, **0** Seitenfehler.
- **Noch nicht neu gebaut:** Das vorhandene APK (17 / 1.16) enthält die zwei
  `.py`-Kopien und die alte Cabo-Zuordnung weiterhin; beides verschwindet
  erst mit dem Neubau in Schritt 4. Nichts veröffentlicht, nichts gepusht.

---
## 24.11.2026 · Spielzuordnung abgeschlossen: Cabo ist Einzelspieler

**Prüfung (alle 94 Spiele der Halle):**
- **Online (71):** Register-Eintrag, Seitenaufruf des eigenen Endpunkts (direkt oder über
  das jeweilige Modul, z. B. `wuerfelspiele/online.js`, `halma/js/main.js`,
  `risiko-fern.js`, `paare` über `API+"/paare"`), Route als `mux.HandleFunc` in
  `connector/server.go`; `go test -run Register` grün. Kein Spiel außerhalb des
  Registers ruft einen Spiel-Endpunkt auf.
- **Lokal (55):** 54 Spiele mit ausdrücklichem Zwei-Personen-Modus (Spielerzahl 2,
  „2 Spieler“, „Lokal 2–4“, geteilte Steuerung/abwechselnde Seiten); Arschloch lokal
  3–9 (Optionen 3…9), also lokal, aber nicht zu zweit.
- **Einzelspieler (56):** Solo-Modus, „1 Spieler“ oder Gegner-KI.

**Korrektur:** `Cabo` hat einen eigenen Knopf **„Gegen Computer“** (`#btnSolo` →
`tu("solo")`, Schwierigkeit Leicht/Mittel/Schwer) und war fälschlich ohne
Einzelspieler geführt. In `spieldaten.js` jetzt `solo`. Damit: **56 Einzelspieler**,
55 lokal, 54 zu zweit, 71 online, Mehrspieler 72. Gemessen: Connector 95/56/72/71/54,
Halle Solo 56, Cabo in beiden „Solo“+„Online“.

**Arschloch und Acia – kein Widerspruch, zwei verschiedene Fragen:**
- Arschloch: lokal 3–9 → „Lokal“ ja, „Zu zweit“ nein.
- Acia: 1 oder 2 Spieler → „Lokal“ ja, „Zu zweit“ ja.
- Die Halle kennzeichnet „Lokal“ (Mehrspieler am Gerät, beliebige Zahl), der Connector
  filtert „Zu zweit“ (genau zwei). In der App müssen beide Kennzeichen nebeneinander
  stehen: Acia „Lokal“ **und** „Zu zweit“, Arschloch nur „Lokal“ (plus Online).

**Nicht angefasst:** Versionsnummer (weiter 17 / 1.16), APK und App-Assets – die werden
erst beim abschließenden Neubau erzeugt und enthalten deshalb noch Cabo ohne
Einzelspieler. Nichts veröffentlicht, nichts gepusht.

---

## 24.11.2026 · APK mit den gemeinsamen Spieldaten neu gebaut

**Anlass:** Die Spielhalle in der App soll dieselben Merks zeigen wie Website und
Connector. Der Android-Bau las den Katalog aber noch aus `spiele/spiele.html`, wo die
Liste seit dem Umbau nicht mehr steht – ohne Anpassung wäre der Bau gar nicht
durchgelaufen.

**Geändert** (`android/app/build.gradle`, beide Ablagen)
- `verifyHomepageGames` und `katalogBauen` lesen die Spieleliste, Kategorien, Texte und
  Highlights aus `spiele/spieldaten.js`; die Spielzeichen (`SPIELSYMBOLE`, `IKONEN`,
  `SYMBOLREGELN`) weiter aus `spiele.html`.
- Die native Spieleliste kennt kein `zwei`: der Bau lässt es weg und ergänzt bei
  `lokal` das Merkmal `multi` (Mehrspieler am Gerät). `katalog.json` nennt als Quelle
  jetzt `spiele/spieldaten.js`.

**Gebaut** (signierte Release-APK, gleicher Schlüssel wie zuvor: CN=TrashyGecko,
SHA-256 `73019c01…`): `gradle clean packageTrashyGeckoApk`, **BUILD SUCCESSFUL in 37 s**,
94 Spiele geprüft. APK **14.669.149 B**, md5 `c41dbb0e…`, versionCode 17 / 1.16, in
beiden Ablagen als `spiele/android/tmahjong.apk`.

**Im APK geprüft**
- `assets/www/spiele/spiele.html` lädt `spieldaten.js`; `assets/www/spiele/spieldaten.js`
  enthält Arschloch `lokal` und Acia `solo lokal zwei`.
- `assets/katalog.json`: 94 Spiele, Quelle `spiele/spieldaten.js`; Arschloch
  `[lokal, multi, online]`, Acia `[solo, lokal, multi]`, Bingo `[solo, multi, online]`.
- App-Halle im Testbrowser (aus den Build-Assets): 94 Karten, Arschloch „Lokal & Online“,
  Acia „Solo“+„Lokal“, Bingo/Galgenmännchen „Solo“+„Online“, 0 Fehler, 0 Antworten ≥ 400.
- Die Installer-Kacheln (`android/*.apk`) und die Fernbedienungs-Kachel fehlen in der
  App-Halle wie bisher (der Bau entfernt sie aus der Kopie).

**Aufgeräumt:** `app/build`, `.gradle` und `build` wieder entfernt. APK nicht auf einem
Gerät installiert (kein Gerät angeschlossen), nichts veröffentlicht, nichts gepusht.

---

## 24.11.2026 · Spielarten: eine Quelle für Spielhalle und Connector

**Befund:** Die Trennung war nicht sauber. `lokal` hieß in der Halle „Mehrspieler am
selben Gerät“ (auch Arschloch ab drei), im Connector über `lokal && multi` aber „zu
zweit“. `multi` wurde dort aus dem Online-Register dazuerfunden – deshalb brauchte Acia
ein künstliches `multi`, und Arschloch musste sein `lokal` verlieren, obwohl es lokal
spielbar ist. Dieselben 94 Spiele standen außerdem zweimal (inline in `spiele.html` und
eingebettet in `connector.html`) und waren bereits auseinandergelaufen.

**Geändert**
- Neue gemeinsame Datei `spiele/spieldaten.js` (Kategorien, Spiele, Kurztexte,
  Highlights). Die Halle lädt `spieldaten.js`, der Connector `/spiele/spieldaten.js`;
  die eingebettete Kopie im Connector ist ersatzlos weg (rund 240 Zeilen).
- Merkmale eindeutig: `solo`, `lokal` (am Gerät, beliebige Spielerzahl), `zwei` (lokal
  zu zweit), `computer`, `highscore`, `controller`. `online` und `multi` sind keine
  Merkmale mehr: online kommt ausschließlich aus `multiplayer-register.js`, multi ist
  `online || zwei`.
- Arschloch: `lokal` ohne `zwei` – die Halle zeigt wieder „Lokal & Online“, der
  Connector zählt es nicht zu „zu zweit“. Acia: `solo lokal zwei`.
- Code: Connector liest `solo`/`zwei` direkt aus den Merkmalen (kein `lokal && multi`,
  kein Register-Push mehr); die Halle nutzt `s.online`, ohne `multi`/`online` in die
  Merkmale zu schreiben, und hat den „Mehrspieler“-Zweig in `modiVon` verloren.

**Gemessen** (Playwright, 1440 × 1000): Halle 94 Karten – Solo 55, nur Online 16,
Lokal & Online 54, nur Lokal 1 (Acia), Bots 5; Bingo/Galgenmännchen/Paare
finden/Wortsuche „Solo“+„Online“, Arschloch wieder „Lokal & Online“, Risiko und Domino
„Solo“+„Lokal & Online“+„Bots“; 0 Konsolenfehler, 0 Antworten ≥ 400, `spieldaten.js`
200 (20.598 B). Connector: Alle 95, Einzelspieler 55, Mehrspieler 72, Online 71, Zu
zweit 54; Acia weiter nur lokal, Arschloch nicht unter „zu zweit“, 0 Fehler.

**Nachtrag (gleicher Tag):** Die dritte Kopie der Spieleliste – die Spielhalle in den
Web-Assets der Android-App – trug noch die alten Merks (Arschloch „lokal online multi“,
Acia „solo lokal“). Sie ist jetzt ebenfalls auf die gemeinsame Datei gezogen: in beiden
Ablagen liegen `spiele.html` und `spieldaten.js` byte-gleich zur Quelle, die App-Halle
lädt `spieldaten.js` und zeigt dieselben Kennzeichen (94 Karten, 0 Fehler, 0 Antworten
≥ 400). Alte Merk-Zeilen gibt es außerhalb von Sicherungen und Build-Zwischenständen
nicht mehr; die APK selbst wurde nicht neu gebaut.

**Nicht geändert:** Navigation, Filterbedienung, Spielseiten, Server- und Go-Code.
`spieldaten.js` `b6d27ce4…`, `spiele.html` `87cc12cc…`, `connector.html` `a9bf7a94…` –
in beiden Ablagen und in den App-Assets gleich. Nichts veröffentlicht, nichts gepusht.

---

## 24.11.2026 · Spielhalle: Merks an die geprüfte Zuordnung angeglichen

**Warum:** Die Spielkarten in `spiele/spiele.html` zeigten für Bingo, Galgenmännchen,
Paare finden und Wortsuche „Lokal & Online“, obwohl deren lokaler Modus Einzelspieler ist
(der Connector war bereits korrigiert, die Halle nicht).

**Geändert** (SPIELE-Zeilen in `spiele.html`)
- `Bingo`, `Galgenmännchen`, `Paare finden`, `Wortsuche`: `lokal online multi` →
  `solo online multi`.
- `Risiko – Welt erobern` und `Domino`: `solo` ergänzt (Computergegner) – damit stimmen
  auch diese Karten mit der geprüften Zuordnung überein.
- `Arschloch` bleibt `lokal online multi` (lokal erst ab 3 Spielern, also nicht „zu
  zweit“, aber sehr wohl am Gerät), `Acia` bleibt `solo lokal` (kein Online).

**Gemessen** (Playwright, echte Seite, 1440 × 1000, 0 Konsolenfehler): Bingo,
Galgenmännchen, Paare finden, Wortsuche zeigen **„Solo“ + „Online“** (vorher
„Lokal & Online“); Risiko und Domino **„Solo“ + „Lokal & Online“ + „Bots“**; Arschloch
„Lokal & Online“, Acia „Solo“ + „Lokal“.

**Nicht geändert:** Filter, Navigation, Spielseiten, Connector. Beide Ablagen byte-gleich
(`spiele.html` md5 `9036603d…`). Die Web-Assets der Android-App
(`spiele/android/app/src/main/assets/www/spiele/spiele.html`) tragen weiterhin die alte
Kopie und wurden nicht angefasst. Nichts veröffentlicht, nichts gepusht.

---

## 24.11.2026 · Verrücktes Labyrinth: Suchgegenstände neu gezeichnet

**Warum:** Die 25 Gegenstandssymbole waren einfarbige Silhouetten in der Tintenfarbe der
Welt und saßen durch einen halben Einheitsversatz (`translate(-.5,-.5)` in
`zeichneGegenstand`) nicht mittig auf ihrem Plättchen, sondern ragten oben links heraus.
Auf dem Feld (16–42 px) war kaum zu erkennen, wonach gesucht wird.

**Geändert** (`spiele/brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html`,
beide Ablagen byte-gleich, md5 `75b21e73a879a219827f97fd55a81925`)
- Zeichenblock der Gegenstände ersetzt: jede Figur jetzt zwei- bis dreifarbig mit dicker
  dunkler Kontur – Krone, Schlüssel, Edelstein, Münze, Buch, Ring, Glocke, Kelch,
  Heiltrank, Schwert, Schild, Hammer, Kette, Laterne, Schriftrolle, Blatt, Pilz, Eichel,
  Eule, Blume, Fisch, Feder, Stern, Schneeflocke, Eiskristall. Nur große Formen, keine
  feinen Details.
- Eine Zeile: der Versatz in `zeichneGegenstand` entfernt – die drei Aufrufer übergeben
  ohnehin die linke obere Ecke, das Symbol sitzt nun mittig im Plättchen.
- **Unverändert:** Zuordnung Aufgabe → Gegenstand (alle acht Namen je Welt), Karten, Wände,
  Figuren, Regeln, Suchlogik, Spielerreihenfolge, Mehrspieler. Diff zum alten Stand: genau
  zwei Stellen, 235 Zeilen neu / 177 alt.

**Geprüft** (Chromium/Playwright, Server 8797, 1280 × 900 und 390 × 844, alle sieben Welten)
- Feldgrößen: 7 × 7 am Handy Brett 315 px → Kachel 45 px, Plättchen 27 px, Symbol 21 px;
  7 × 7 am PC Brett 630 px → Kachel 90 px, Plättchen 54 px, Symbol 42 px; 9 × 9 am Handy
  Kachel 35 px, Plättchen 21 px, Symbol 16,4 px. Aufgaben-Chips 26 px (Canvas 56 px).
- Kontrast der dunklen Kontur zum Plättchen: **7,95 : 1** ab 24 px, **3,80 : 1** bei 20 px
  (schwächster Wert, Schneeflocke), 3,34 : 1 bei 16 px.
- Je Symbol 1–7 deutlich getrennte Farbtöne (Flächenanteil ≥ 6 %), Deckung 25–76 % der
  Plättchenfläche.
- Alle sieben Welten am PC und am Handy durchgeklickt, 9 × 9 nachgeprüft: keine Konsolen-
  oder Seitenfehler, Gegenstände sitzen mittig und heben sich vom hellen Plättchen ab.
- Kontaktbogen aller 25 Symbole in 56/32/24/20/16 px:
  `arbeit/screens/labyrinth-gegenstaende/bogen-groessen.png`; Brettfotos je Welt daneben.
- Gesichert: `arbeit/sicherung/2026-11-24-labyrinth-gegenstaende/verruecktes-labyrinth.vorher.html`
  (md5 `88712e1729e9a2d69de3f74a426b73e5`).

**Offen**
- Bei 16 px (9 × 9 am Handy) werden Feder und Kette feiner; erkennbar, aber am Rand der
  Deutlichkeit. 5 × 5 und 7 × 7 sind unkritisch.
- Nicht committet, nicht veröffentlicht (Regel „nichts committen").

## 24.11.2026 · Connector: Spielarten an den Spielen selbst geprüft

**Warum:** „Mehrspieler“ und „Online-Mehrspieler“ zeigten beide 71 Spiele. Die Zuordnung
kam aus dem `merk`-Feld und der Mitgliedschaft in `multiplayer-register.js`, nicht aus
der tatsächlichen Spielintegration.

**Geprüft**
- **Online (71):** Für jedes der 71 Register-Spiele ruft die Spielseite ihren eigenen
  Endpunkt auf (`/api/<id>` bzw. `/api/wuerfel`, 18 Würfelspiele über
  `wuerfelspiele/online.js`). Jede dieser Routen existiert als `mux.HandleFunc` in
  `connector/server.go`; `go test -run Register ./...` grün. Kein Spiel außerhalb des
  Registers ruft einen Spiel-Endpunkt auf → 71 online bestätigt, keine Streichung.
- **Zu zweit (54):** nur Spiele mit ausdrücklichem lokalen Modus für zwei Personen am
  Gerät (Spielerzahl-Auswahl ab 2, „2 Spieler“, „Lokal 2–4 Spieler“, geteilte Steuerung).
  `lokal` im `merk`-Feld bedeutete teils nur „ohne Server“.
- **Einzelspieler (55):** Solo-Modus, Gegner-KI oder „1 Spieler“ vorhanden.

**Korrigiert** (TGSpieldaten in `connector.html`)
- `Acia`: `solo lokal` → `solo lokal multi` (1/2 Spieler, geteilte Tasten) – damit erstmals
  unter „Zu zweit“ und „Mehrspieler“.
- `Arschloch`: `lokal online multi` → `online multi` (lokal erst ab 3 Spielern).
- `Bingo`, `Galgenmännchen`, `Paare finden`, `Wortsuche`: `lokal online multi` →
  `solo online multi` (der lokale Modus ist Einzelspieler, keine zweite Person).
- `Risiko – Welt erobern`: `lokal multi computer` → `solo lokal multi computer`.
- `Domino`: `lokal online multi computer` → `solo lokal online multi computer`
  („Gegen Computer“).

**Gemessen** (Playwright, lokaler Connector, 1920 × 1080, 0 Konsolenfehler): Alle 95,
Einzelspieler 55, Mehrspieler 72, Online 71, Zu zweit 54. Schnittmenge Online ∩ Zu zweit
53, nur lokal `Acia`, Vereinigung 71 + 54 − 53 = 72 = Mehrspieler. Jede Ansicht ohne
Doppelungen.

**Nicht geändert:** Navigation, Spielseiten, Server- und Go-Spielmechanik. Alle vier
`connector.html`-Kopien byte-gleich. Nichts veröffentlicht, nichts gepusht.

---

## 24.11.2026 · Connector: drei Hauptfilter statt doppelter Reiter

**Warum:** Rechts oben standen zwei Reiter („Einzelspieler“, „Multiplayer“) und darunter
noch einmal vier Filter („Alle“, „Einzelspieler“, „Online-Mehrspieler“, „Zu zweit am
Gerät“). „Einzelspieler“ kam doppelt vor, „Multiplayer“/„Mehrspieler“ waren zwei
Bezeichnungen für dasselbe.

**Was gemacht wurde**
- Die Reiterzeile samt Solo-Bereich (`#modusSolo`, `#modusMulti`, `#soloPanel`,
  `#soloListe`) ist entfernt. Es gibt genau **eine** Spieleliste rechts.
- Oben stehen nur noch drei Hauptauswahlen: **Alle Spiele** (alle), **Einzelspieler**
  (solo), **Mehrspieler** (multi = online oder zu zweit).
- Bei „Mehrspieler“ erscheinen darunter die zwei Unterfilter **Online-Mehrspieler** und
  **Zu zweit am Gerät** (mit „Mehrspieler:“ davor); außerhalb dieses Zweigs sind sie weg.
- `ueberPasst()` kennt den Filter `multi`; die Reiter-Reste (`setModus`, `soloAuswahl`)
  sind abgesichert, `sessionStorage` merkt sich nur noch „multi“.

**Gemessen** (Playwright, lokaler Connector, 1920 × 1080)
- Hauptleiste: `["Alle Spiele","Einzelspieler","Mehrspieler"]`, 0 Reiter-Knöpfe mehr.
- Karten: Alle **95** (95 verschiedene Namen), Einzelspieler **49**, Mehrspieler **71**,
  Online-Mehrspieler **71**, Zu zweit am Gerät **58**; jedes Spiel genau einmal je Ansicht.
  Die 49 + 71 ergeben 120, weil 25 Spiele beides können (z. B. Kniffel solo und zu zweit);
  die Sammlung bleibt bei 95 Spielen.
- Unterfilter erscheinen nur bei „Mehrspieler“ (`["Online-Mehrspieler","Zu zweit am Gerät"]`),
  bei „Alle Spiele“ und „Einzelspieler“ ist die Reihe leer; Highlights (6) nur bei
  „Alle Spiele“.
- Zweispaltige Anordnung unverändert: links 614 px, rechts 1306 px, Chat unten links;
  Spiel öffnet rechts (1306 × 1030), „‹ Spieleauswahl“ 131 × 33, Raum bleibt gleich.
- Handy 390 × 844: Hauptleiste 342 px breit, Unterfilter passen, `scrollWidth` 390
  (kein Querscrollen). 0 Skriptfehler auf allen Seiten.

**Offen:** Render und Pages haben den Stand noch nicht (nicht veröffentlicht), nichts
committet. Server- und Spielmechanik unangetastet.

---

## 24.11.2026 · Connector: echte zwei Spalten

**Warum:** Der Chat lief als breite Leiste über den unteren Rand der ganzen Seite, die
Spieleauswahl saß in der oberen rechten Ecke, und die linke Spalte war voller Einstellungen
und Formulare. Die Aufteilung war nicht die, die sie sein sollte.

**Was gemacht wurde**
- Der Chat liegt jetzt **in** der linken Spalte (`#chatbox` im `<main>`), nicht mehr als
  Geschwister unter beiden Spalten. Die alten Regeln (`grid-column:1 / -1`, Chatzeile im
  Raster, `58dvh`-Sondermaß) sind ersetzt, nicht überdeckt.
- Links (30–35 %, Standard 32 %): Kopfzeile mit TRASHYGECKO und Verbindungsstatus, kompakte
  Spielerliste, Namenszeile, zugeklappte Einstellungen („Grafikstil, Einladung & Vollbild“),
  darunter der Chat: Verlauf scrollt, Eingabe sitzt unten links.
- Rechts (65–70 %): Übersicht mit Filtern, Suche, sechs flachen Highlights und allen
  Kategorien; am PC sind die Kategorien offen (95 Karten, sieben je Zeile), am Handy
  zugeklappt. Beim Start einer Partie ersetzt das Spielfeld die Übersicht; „‹ Spieleauswahl“
  führt zurück, ohne den Raum zu verlassen.
- Handy: Chat direkt unter dem Kopf (44 dvh), Spieler/Name/Einstellungen darunter, Spiele
  folgen; kein horizontales Scrollen.

**Geprüft** (Playwright gegen den lokalen Connector)
- **1920 × 1080:** links 614 px (32 %), rechts 1306 px (68 %), beide 1080 px hoch; Chat 816 px
  hoch, Eingabe bei y 1015–1061 unten links; Seite scrollt nicht (Höhe 1080), kein
  Querüberlauf. Übersicht 1306 × 1032 scrollt für sich. Spiel öffnen: Feld 1306 × 1030 rechts,
  Übersicht weg, „‹ Spieleauswahl“ 131 × 33, Raumcode unverändert, Chat bleibt sichtbar.
  Zurück: Übersicht wieder da, „Verbunden“. 0 Skriptfehler.
- **1366 × 768 / 1024 × 768** (Einstellungen aufgeklappt): links 437 / 328 px, Chat 375 / 391 px,
  Eingabe vollständig sichtbar, kein Überlauf.
- **390 × 844:** Breite 390 px ohne Querscrollen; Chat bei y 46–417 mit Eingabe bei 352–398;
  Spiele darunter; Spiel öffnet 801 px hoch, Zurück-Knopf sticky, Raum unverändert,
  0 Skriptfehler.
- Chat senden, Einzelspieler-Reiter (49 Karten), Einstellungen mit „Einladung teilen“
  (115 × 28 px) funktionieren weiter.

**Offen:** Render und Pages haben diesen Stand noch nicht (nicht veröffentlicht); nichts
committet. Spielfenster und Serverlogik (Go) sind unverändert.

---

## 24.11.2026 · Connector: „Einladung teilen“ neben dem QR-Code

**Warum:** Eine Runde per WhatsApp einzuladen hieß bisher: Raumcode abtippen. Der Link lag
nirgends griffbereit.

**Was gemacht wurde**
- `connector.html`: unter dem QR-Bild stehen zwei Knöpfe nebeneinander („Adresse kopieren“,
  „Einladung teilen“); das Aufklappfeld heißt jetzt „QR-Code & Einladung“.
- `einladungTeilen()` nutzt `navigator.share` (Handy: Systemblatt mit WhatsApp, Signal,
  Mail …) und fällt sonst auf die Zwischenablage zurück („Link kopiert – jetzt in WhatsApp
  einfügen.“), zuletzt auf ein Eingabefeld. Text: „TrashyGecko – spiel mit mir! Raum CODE“.
- Der Link nimmt die erreichbare Adresse aus `/api/status` (WLAN-IP bzw. öffentliche
  Adresse) und hängt `?room=CODE` an; `localhost` wird bewusst nicht geteilt.
- Vier Kopien gleich (md5 `629f3603…`), keine Änderung an Räumen, Chat oder Spielen.

**Geprüft** (Playwright, lokaler Connector Port 8769)
- Desktop 1440 × 900 ohne `navigator.share`: Zwischenablage
  „…Raum TG-F5E5 / http://192.168.2.106:8769/connector?room=TG-F5E5“, Hinweis sichtbar,
  0 Skriptfehler, kein Querscrollen.
- Handy 390 × 844: `navigator.share` mit `{title, text, url}` samt Raumcode aufgerufen;
  beide Knöpfe in einer Reihe (65–343 px von 390), kein Querscrollen, 0 Skriptfehler.
- Einladungslink in einem zweiten Kontext geöffnet: **gleicher Raum** (TG-F5E5),
  0 Skriptfehler.
- **Offen:** kein echter WhatsApp-Aufruf auf einem Gerät (nur die System-Schnittstelle
  geprüft); Render und Pages haben den Stand noch nicht (nicht veröffentlicht).

---

## 24.11.2026 · App-Halle: eigene Spielzeichen, Kategorien-Wechsel, Spielstatus repariert

**Warum:** Die frische APK auf dem Emulator zeigte die neue Halle nur halb: eigene
Spielzeichen fehlten, unter einer Kategorie führte kein Weg zu den anderen, und im
Connector (Online-Räume) verschwanden die Reiter unter dem klebenden Kopf, während der
Spielstatus als leerer Kasten stehen blieb.

**Was gemacht wurde**
- `Spielsymbol.java` (neu): zeichnet die Zeichen der Web-Halle im 24er-Raster mit der
  Kategorie-Farbe; liest `<path>`, `<circle>` und `<rect>` über
  `androidx.core.graphics.PathParser`, also dieselben Linien wie `spiele.html`.
- `katalogBauen` liest `SPIELSYMBOLE`, `SYMBOLREGELN` und `IKONEN` aus `spiele.html` und
  schreibt je Spiel `symbol`, je Kategorie `ikon` und alle Zeichen als `symbole` in
  `katalog.json` – eine Quelle, kein zweiter Katalog.
- `SpieleActivity`: Spielzeile mit Zeichen links, Kategorie-Kacheln mit dem echten Symbol
  statt Textzeichen (⚄ ♠ ♞ …), „Andere Kategorien“ unter einer geöffneten Kategorie wie in
  der Web-Halle. Die Suche findet wieder alle Spiele; vorher blieb sie in der offenen
  Kategorie („schach“ → 0 Treffer).
- `connector.html`: `scrollZuDenSpielen()` setzt `scroll-margin-top` auf die Höhe des
  klebenden Kopfs (die Reiter lagen 29 px darunter); `statusAnzeigen()` schreibt bei leerem
  Stand wieder „Noch keine Runde offen.“ statt eines 140 px hohen leeren Kastens.
- Beide Ablagen gleich: vier `connector.html` md5 `b4b3e379…`, `Spielsymbol.java`,
  `SpieleActivity.java` und `build.gradle` je md5-gleich. Version bleibt **1.16 / 17**.

**Geprüft**
- `:app:assembleDebug` grün in beiden Ablagen; `katalogBauen`: 94 Spiele, 6 Kategorien,
  45 Spielzeichen.
- Emulator 1080 × 2340 (Debug-APK installiert): Start mit 94 Spielen und 6 Highlights;
  Würfelspiele 25 Karten mit Zeichen; „Andere Kategorien“ zeigt 5 Kacheln und wechselt
  (Würfelspiele → Kartenspiele); Suche „schach“ → 1 Treffer mit Kronen-Symbol; 0 `FATAL`,
  0 Skriptfehler.
- Connector lokal (Port 8769, Playwright): 390 × 844 Reiter-Oberkante **59 px** bei
  Kopf-Unterkante **43 px** (vorher 11 px bei 40 px, also 29 px verdeckt); Status
  „Noch keine Runde offen.“ bei 390 und 1440 (vorher leer).
- **Offen:** Render und Pages haben den Stand noch nicht (nicht veröffentlicht); die
  „eigene Runde“ im Connector nur bis zur Statuszeile geprüft, keine Partie eröffnet.

---

## 24.11.2026 · Connector: Spielebereiche und Kacheln einzeln klappbar, Chat ganz unten

**Warum:** Die Spieleübersicht im Connector war eine lange, immer offene Liste; der Chat
stand in der linken Spalte zwischen den Elementen und wurde am Handy weggeschoben.

**Was gemacht wurde**
- **Jeder Spielebereich klappt für sich** (native `<details>`, Zustand je Liste in
  `offeneBereiche`): Kopfzeile mit Pfeil, Name, Anzahl und den ersten Spielnamen
  („Würfel · Karten · …“). Standard zu; ein Bereich öffnet keinen anderen.
- **Jede Kachel klappt für sich** (`geschlosseneKarten`): zugeklappt bleiben Name und
  ein ▸-Knopf, Text/Kennzeichen/Knöpfe verschwinden. Standard offen, damit nichts
  versteckt ist; gespielte Ansicht (iframe) wird dabei nicht neu geladen.
- **Chat als eigene Vollbreiten-Zeile** unten im `.zentrale-geruest` (Desktop Rasterzeile 2,
  `--chat-hoehe:clamp(220px,30vh,300px)`; am Handy nach den Spielen). `#spielGriff`
  endet über dem Chat.
- **Kein Seitensprung mehr** bei neuen Nachrichten: nur noch der Chatverlauf rückt nach
  (`if(atBottom || !chatSprungBereit)…`); `chatbox.scrollIntoView` entfällt. Beim ersten
  Aufbau nach dem Beitritt steht der Verlauf immer am Ende.

**Geprüft** (Chromium, Testinstanz 8767, alle vier Kopien byte-gleich,
md5 `7dea5c56664c7a76f955b678ee84abf9`)
- Alle 8 Inline-Skripte `node --check` ohne Fehler.
- Bereiche unabhängig: Würfel und Karten gleichzeitig offen, Schließen des einen lässt den
  anderen offen; Suche „risiko“ öffnet nur Brettspiele (1 Karte), Leeren stellt die vorher
  offenen Bereiche wieder her; Zustand über Größenänderung erhalten.
- Kachel 174 px → 40 px beim Zuklappen, Nachbarkachel bleibt 174 px.
- Desktop 1280 × 800: links 410 × 560, rechts 870 × 560, Chat 1280 × 240 bei y 560–800,
  Seite ohne Scrollen; mit offenem Spiel Fenster 870 × 508, Chat darunter.
- Handy 390 × 844: Chat beginnt bei y 1286 unter der Spielauswahl (372 × 287),
  `scrollWidth` 374 → kein Querscrollen, Kategorie-Kopf 51 px.
- Chat: initial `scrollTop` 48,8 bei max 49; Testkasten 60 px: nach neuer Nachricht
  `top` 234 = `max` 234, `scrollY` bleibt 0.

**Offen:** keine zweite echte Spielersitzung; eine eingehende Fremdnachricht wurde nicht
live erzeugt (nur über den bestehenden Verlauf geprüft). Sicherung vor der Änderung:
`sicherung/2026-11-24-connector-klapp/` (nicht mehr vorhanden).

---

## 24.11.2026 · Spielhalle: eigene Spielsymbole, Kategorien-Navigation, sichtbare eigene Runde

**Warum:** Die Spielkarten zeigten nur Buchstabenkürzel, zwischen Kategorien führte
nur der Umweg über den Start, und eine eröffnete Runde war nach dem Schließen des
Tisches nicht mehr sichtbar.

**Was gemacht wurde**
- **Eigene Spielsymbole für alle 94 Karten:** 45 SVG-Zeichen (Würfel, Karten, Krone, Mühle, Bombe,
  Kiste, Juwel, Alien, Galgen …), Zuordnung über Pfadregeln, Rückfall Kategorie.
  Gemessen: 94/94 Karten mit Symbol, Würfelspiele 25/25.
- **Kategorien-Navigation:** unter jeder Kategorie die fünf anderen als Kacheln mit
  Symbol, Name und Spielzahl; gemessen 5 Ziele, beschriftet.
- **Eigene Runde bleibt sichtbar:** Leisten-Knopf „Runde: 10.000“, Panel-Block
  „Offene Runde“ mit Tisch öffnen / Zurückziehen (`/api/angebot` `zurueck`);
  „Partie fortsetzen“ überlebt das Schließen (`letzterTisch`, `tg-halle-tisch`).
- **Textfehler behoben:** `el(tag, klasse)` nimmt keinen dritten Parameter – Stern,
  ›-Pfeil, „Raum + Chat“ und die Kategorien-Beschriftungen waren leer. Jetzt
  `textContent`; Zurück-Pfeil der Suche ist ein echtes `←`.

**Geprüft** (Chromium, Connector 8768, zwei Ursprünge: 127.0.0.1 und
192.168.56.1)
- Raum TG-6348, Anna + Gast YU1, je 2 Spieler; 10.000 eröffnet, Angebot
  angenommen, beide bereit, Host startet; Chat in beide Richtungen (9 Beiträge);
  0 Konsolenfehler.
- Nach dem Schließen: „Runde: 10.000“ in der Leiste, Panel „Deine Runde wartet …“,
  Tisch öffnet ohne zweite Runde.
- Handy 390 × 844: Start/Kategorie/Highlights je 0 px Querscrollen.
- `go test -run Register ./...`: PASS (71 Register-Einträge, 70 Katalogspiele,
  24 Spiele ohne Online-Teil, `malen` ist Werkzeug).
- APK neu gebaut (Assets enthalten `halle.css`, `halle-online.js`), Version
  unverändert 1.16 / Code 17.

**Nachtrag: Bereitschaft und Start in der Halle, drei weitere Spiele geprüft**
- Die Tisch-Kopfzeile hat **Bereit** und **Spiel starten** (Gastgeber, erst wenn
  alle bereit sind). Dieselben Endpunkte wie die Spielseite (`action=ready/start`),
  keine zweite Lobby.
- **Galgen/Kniffel/Schach** vollständig über die Halle gespielt (Raum TG-96F2,
  Loopback + LAN): Beitritt, Bereit, Start, laufende Partie sichtbar, 0 Fehler.
- Behoben: laufender Zustand `spiel` wurde nicht als „Partie läuft“ erkannt;
  offenes Tisch-Angebot blieb nach dem Start stehen; Schach (ohne `players`)
  meldete fälschlich „Warte auf Mitspieler“.
- Handy 390 px mit den neuen Knöpfen: 0 px Querscrollen in Kopfzeile und Seite.

**Offen:** vier Spiele durchgespielt (10.000, Kniffel, Galgen, Schach), 66 weitere
ungetestet; zwei Ursprünge auf einem Rechner statt zwei echter Geräte; kein
Freundesystem im Connector (Anwesenheit nur im Raum); Start aus der Spielseite
räumt das Hallen-Angebot nicht auf (Connector hat keine gemeinsame Statusabfrage).

---

## 24.11.2026 · Web-Spielhalle: neue Optik, neue Highlights, durchgängiger Online-Ablauf

**Warum:** Die Übersicht war grau und schlicht; Räume, Einladungen und Chat lagen nur im
Connector, nicht in der Spielhalle.

**Highlights**
- Flipper und Quizshow sind aus den vier Highlights entfernt, **Mahjong** und **10.000**
  sind neu. Bilder: `spiele/bilder/highlights/{mahjong,zehntausend}.jpg` (1392 × 752,
  91 KB / 86 KB), erzeugt im Stil der vorhandenen zwei Bilder.
- Jede Highlight-Karte zeigt Bild, Kategorie, Kurztext, Modus-Marken und einen direkten
  Einstieg; 10.000 trägt zusätzlich „Online 2–6“. Der Pfad `/spiele/bilder/highlights/…`
  bleibt im Katalog und damit im Android-Bau unverändert.

**Optik** (`spiele/halle.css`, ersetzt das bisherige Inline-CSS in `spiele.html`)
- Dunkler Grund aus drei Radialverläufen, feinem Raster und Vignette; Kategorie-Farben
  wirken als Tint, Rand, Symbol und Akzentkante. Große Bildkarten, sechs
  Kategorie-Kacheln, kompakte Spielkarten mit Modus-Chips.
- Hover/Fokus-Animationen, gestaffelter Auftritt (`--i`, 26 ms), `prefers-reduced-motion`
  schaltet alles ab, `prefers-contrast:more` hebt Texte an, Fokus bleibt sichtbar.
- Raster: Handy 1 Spalte Karten/2 Kategorien, ab 560 px 2, ab 940 px 3, ab 1240 px 4
  Karten und 6 Kategorien. Kopfzeile und Online-Leiste sind auf 390 px einzeilig.
- Mädchen-/Buben-Stil bleiben über die vorhandenen `--tg-*`-Tokens erhalten; die dunklen
  Kartenspiele wurden nicht angefasst.

**Online** (`spiele/halle-online.js`, neue Schicht – kein zweiter Connector)
- Identität wie im Connector: `tg-player-id`, `tg-player-name`, `token.js`; ohne Namen
  entsteht „Gast XYZ“, änderbar im Panel.
- „Mit Freunden spielen“ legt einen **eigenen Raum** an (`POST /api/rooms` mit
  `neuerRaum`), Einladungen laufen über `?raum=CODE`, Raumcode und QR-Bild
  (`/api/qr?url=`). Betreten per Code oder Link; Anwesenheit über `/api/presence` und
  `/api/players` (20 s / 7,5 s).
- Offene Runde über `/api/angebot`: Host „bieten“ (Tischspiele erzeugt der Server),
  Gäste „annehmen“ oder „ablehnen“; eigene Runde lässt sich wieder öffnen. Ein
  laufendes Spiel wird über `/api/<spiel>` erkannt und fortgesetzt statt doppelt eröffnet.
- Der Tisch läuft im Overlay als **dieselbe Spielseite** (`?room&name&id&v`); Bereitschaft
  und Start bleiben dort, wo die Lobby schon war. Die Kopfzeile zeigt Spielerzahl,
  Bereitschaft und Status (alle 2,5 s).
- Chat: `/api/messages`, als Dock rechts (Desktop) bzw. Blatt unten (Handy), ungelesene
  Beiträge am Chat-Knopf, Einladungszeilen mit „Mitspielen/Ablehnen“.
- Reconnect: 409 → gleicher Platz neu, 403 → neue Kennung (höchstens alle 30 s),
  404 → neuer Raum; gespeicherter Raum und Tisch werden beim Laden wieder aufgenommen.
- Nur Spiele aus `multiplayer-register.js` bekommen den Online-Einstieg; alle anderen
  starten unverändert sofort. Der Filter „Online spielbar“ zeigt die echten Fälle.

**Geprüft** (Chromium/Playwright, zwei getrennte Kontexte, Connector lokal Port 8769)
- Startseite 1440 × 900: 4 Highlights, 6 Kategorien, keine Konsolenfehler.
- Raum TG-5BD3 über „Mit Freunden spielen“, Gast über `?raum=TG-5BD3`: beide sehen
  2 Spieler. 10.000 → „Online-Runde“ → Tisch; Gast nimmt das Angebot an; beide „Bereit“,
  Host startet. Danach in beiden Köpfen „Partie läuft · 2 Spieler“.
- Chat in beide Richtungen („Hallo von A …“, „Hallo von B …“), 10 Beiträge im Verlauf.
- Handy 390 × 844: gleicher Ablauf, Chat als Blatt unten (62 % Höhe), Screenshots geprüft.
- Neuladen des Gasts → „Partie fortsetzen“ → laufende Partie wieder da. Schließen und
  erneut 10.000 wählen → „Eigene Runde öffnen“, **1 am Tisch** (keine zweite Runde).
- „Jetzt spielen“ führt weiterhin auf `…/zehntausend.html` **ohne** `?room`.
- `node --check` für `halle-online.js` und die ausgelagerte Inline-JS: grün.

**Android**
- `:app:katalogBauen` neu: 94 Spiele, 6 Kategorien, Highlights Mahjong/10.000/Risiko/
  Labyrinth. `:app:packageTrashyGeckoApk`: 14.690.966 B,
  md5 `0c0450069e852ff4151b9e79e7658ddb`; APK enthält `halle.css`, `halle-online.js` und
  beide neuen Bilder. Version bleibt **1.16 / Code 17** (Änderung nur mit Rückfrage).
- Die App selbst wurde in dieser Runde nicht neu installiert/getestet.

**Offen**
- Ende-zu-Ende nur mit 10.000 geprüft; die übrigen Online-Spiele des Registers nutzen
  denselben Weg, wurden aber nicht durchgespielt.
- Zwei Browser-Kontexte auf einem Rechner, **kein** echtes zweites Gerät im WLAN.
- Bereitschaft/Start bleiben bewusst in der Spielseite; die Halle zeigt nur den Stand.
- Ohne laufenden Connector bleibt die Halle beim Einzelspieler-Teil.

---

## 23.11.2026 · App-Spielhalle: Startseite, Kategorien und Suche aus `katalog.json`

**Warum:** Die Web-Spielhalle hatte Kategorien, Highlights und eine Suche, die App zeigte
weiterhin die flache Liste mit 94 Einträgen.

**Was gemacht wurde** (D-26)
- `katalogBauen` überträgt jetzt auch die Kurzbeschreibungen (`TEXTE`), die
  Kategorie-Texte samt `akzent`-Farbe und die vier `HIGHLIGHTS` nach `katalog.json`
  (94 Spiele mit Text, 6 Kategorien, 4 Highlights). Die Zeilenform in `spiele.html`
  bleibt unverändert; Highlight-Pfade werden relativ zu `spiele/` aufgelöst.
- `SpieleActivity` (614 → **1055** Zeilen) hat drei Ansichten: Start mit vier
  Highlight-Karten (2 Spalten, ab 900 dp 4) und sechs Kategorie-Kacheln (2/3/6 Spalten je
  Breite), eine Kategorie mit Beschreibung und **nur** ihren Spielen sowie die
  Trefferliste für Suche/Filter, nach Kategorie gruppiert. Jede Spielkarte zeigt Name,
  Kurztext und vorhandene Modi; die Suche prüft Name, Suchwörter, Text und
  Kategoriename (Umlaute egal), die Chips bleiben unverändert (UND).
- Zurück führt in dieser Reihenfolge: Filter löschen → Kategorie verlassen → Activity
  beenden; der Pfeil in der Kopfzeile nimmt denselben Weg.
- Prozess-Tod: `onSaveInstanceState` sichert zusätzlich Ansicht und offene Kategorie
  (`ZUSTAND_ANSICHT`, `ZUSTAND_KATEGORIE`); Suche, Merkmale und Scroll bleiben wie
  bisher. Die Reihenfolge `stelleWieder` → einmal `zeichne` ist unverändert.
- Highlight-Bilder kommen aus `assets/www/spiele/bilder/highlights/*.jpg`, verkleinert
  gelesen (`inSampleSize = 3`, ~464 × 251); Karten einer Rasterzeile bekommen die Höhe
  der höchsten Karte.

**Geprüft (Emulator 1080 × 2340, Debug-APK)**
- Start: „94 Spiele“, 7 Filter-Chips, 4 Highlights (Karten einer Zeile gleich hoch),
  6 Kacheln mit 25/11/22/15/20/1 Spielen, keine abgeschnittenen Texte.
- „Würfelspiele“ → 25 Einträge mit Beschreibung; Suche „kniffel“ → „1 Treffer“.
- Prozess-Tod in der Kategorie bei Scroll 1014: `am kill` (PID 18129 → leer), Start
  über die Übersicht → PID 18451, Log „Ansicht kategorie (wuerfel), Scroll 1014“,
  Liste an derselben Stelle. Suche „kniffel“ überlebte ebenso („1 Treffer“).
- Prozess-Tod mit dem endgültigen Bau: Suche „bejeweled“ gesetzt, `am kill`
  (PID 4883 → leer), Task zurückgeholt → PID 5308, Log „Zustand wiederhergestellt:
  „bejeweled“, 0 Merkmale, Ansicht start“, „1 Treffer“.
- Dialog „Lokal / offline“ / „Online-Spiel“ erscheint, „Lokal / offline“ öffnet
  `GameActivity`; Bejeweled lädt („Neues Spiel“, Anleitung, Spielfeld), der Prozess
  bleibt, 0 `FATAL` im Logcat. (Beim ersten Versuch verschwand der Emulator selbst –
  Adb „device offline“, kein App-Absturz; nach einem Neustart lief es.)
- `:app:assembleDebug` und `:app:packageTrashyGeckoApk` grün; `katalog.json` in beiden
  Ablagen md5-gleich (`440ee0e5…`), ebenso `SpieleActivity.java` (`005b4b3d…`) und
  `build.gradle` (`9a5f009d…`).
- App **1.16** (versionCode 17), signiert (CN=TrashyGecko), **14.475.624 B**;
  `tmahjong.apk` und `TrashyGecko.apk` in beiden Ablagen md5-gleich (`ed23415b…`).

**Grenze:** Keine ganze Partie durchgespielt; Mehrspieler nur bis zum Modus-Dialog
geprüft (die Spielseiten selbst sind unverändert). Nicht committet, nicht veröffentlicht.

## 23.11.2026 · Spielhalle: Kategorien, Highlights und Suche statt langer Liste

**Warum:** Die Spieleübersicht war eine einzige, immer länger werdende Liste mit
aufklappbaren Abschnitten. Am Handy musste man weit scrollen, Kategorien und Spielmodi
waren nicht auf einen Blick zu erkennen.

**Was gemacht wurde** (D-25)
- `spiele/spiele.html` neu aufgebaut: Startseite mit vier großen Highlight-Karten, sechs
  Kategorie-Kacheln (Würfel, Karten, Brett, Denken, Arcade/Geschicklichkeit,
  Quiz/Partyspiele), zentrale Suche und je Kategorie eine eigene Ansicht mit kompakten
  Spielkarten (Name, Symbol, Kurzbeschreibung, vorhandene Spielmodi, „Spielen“).
- Ansichten über Hash-Adressen (`#/k/wuerfel`, `#/highlights`, `#/werkzeuge`); der
  Zurück-Pfeil bleibt beim Scrollen oben stehen. Keine waagerechte Scrollleiste.
- Spielmodi kommen ausschließlich aus den vorhandenen Merkmalen (`solo`, `lokal`,
  `online`, `computer`); nicht vorhandene Modi werden nicht angezeigt. Die Auswahl
  passiert weiterhin erst im Spiel.
- Kategorie-Zuordnung gestrafft: Action, Jump & Run und Abenteuer gehören jetzt zu
  „Arcade und Geschicklichkeit“, die Scherzshow zu „Quiz und Partyspiele“. Das zweite
  „Solitär“ heißt zur Unterscheidung „Steine-Solitär“ (gleiche URL, gleiches Spiel).
- Katalogzeilen in `SPIELE`/`WERKZEUGE` unverändert im Format – `katalogBauen` und
  `homepageKopieren` lesen sie weiterhin. Neu sind nur `TEXTE` (Kurzbeschreibungen),
  `HIGHLIGHTS` und vier Vorschaubilder unter `spiele/bilder/highlights/`.
- Nichts an Spielen, Connector, Spielständen, URLs oder der Grafikstil-Auswahl geändert.

**Tatsächlich getestet** (Playwright gegen `python -m http.server`, Desktop-Chromium)
- 360×740: 6 Kategorie-Kacheln, 4 Highlights, Startseite **1274 px** hoch (vorher 1809),
  keine waagerechte Scrollleiste; Würfelspiele 25 Karten, davon 16 mit Einzelspieler.
- Suche: „mau“ → Mau Mau, „kniffel“ → Kniffel, „muhle“ → Mühle (ohne Umlaut),
  „qqqq“ → Hinweis; Leeren stellt die Übersicht wieder her.
- Modi: UNO zeigt „Mehrspieler: lokal & online“, Solitär nur „Einzelspieler“.
- 1280×800: 6 Kacheln und 4 Highlights je in einer Reihe, Spielkarten in 4 Spalten.
- Alle **94** Spiele per HTTP **200**; UNO, Schach, Jule und Pong laden ohne Konsolen-,
  Seiten- oder Ladefehler. Grafikstil „Mädchen“ greift weiterhin.
- `:app:katalogBauen` und `:app:verifyHomepageGames`: **94 Spiele, 6 Kategorien**,
  `BUILD SUCCESSFUL in 41s`; die APK-Kopie enthält die beiden Installer-Zeilen nicht mehr.

**Offen**
- Nur Browserprüfung bei zwei Größen; kein Emulator- oder Gerätetest in dieser Runde.
- Die zwei zufallsabhängigen Go-Tests (Quiz-Antwortzitate, Zehntausend-Wurf) bleiben
  sporadisch – unabhängig von dieser Arbeit.

---

## 23.11.2026 · Etappe 3, Schritt 11: Homepage-Seiten liegen im APK

**Warum:** Im APK lag nur `index.html` (als `homepage.html`). Fast jede Kachel der
Startseite (Tagebuch, Bücher, Rezepte, Tipps …) lief deshalb auf 404 – die Seite war ohne
Netz weitgehend tot.

**Was gemacht wurde** (D-24)
- `app/build.gradle`: neue Liste `homepageSeiten` mit den 19 Ordnern, die `index.html`
  verlinkt; `homepageKopieren` kopiert sie samt `main.css` nach `www/<ordner>/`. Draußen
  bleiben der alte Seiten-Spiegel unter `css/` (in `.gitignore`, u. a. mit alten
  Zugangsdaten), `musik/.backup-*` und `tagebuch/Textdokument (neu).txt`.
- Sonst keine Codeänderung: `HomepageActivity`, `WebNavigation` und `HomepageAssets`
  bleiben, weil interne Links schon im WebView bleiben.

**Tatsächlich getestet** (Emulator Android 14, Flugmodus, `Active default network: none`)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 18s`; APK 11.460.085 → **11.959.743 B**
  (+499.658 B), `assets/www` 13 → 14 MB, **303** HTML-Seiten im Paket.
- 23 lokale Adressen aus der Seite heraus abgerufen (`fetch`): alle **200**.
- Echte Klicks: Tagebuch, Rezepte, Bücher, Tipps öffnen (Titel „Tagebuch“, „Rezepte“,
  „Bücher“, „Tipps“), zwei Ebenen tiefer `tipps/hoersturz.html` („Hörsturz (Gehörsturz)“)
  und `seiten/programmieren.html` → `../css/css.html` („CSS“).
- 0 `Seitenfehler` im Protokoll, 0 kaputte Bilder, 0 `FATAL EXCEPTION`.

**Offen**
- Neun Ziele gibt es auch in der Quelle nicht (Beispielpfade der Anleitungen:
  `bilder/beispiel.jpg`, `home.png`, `html/home.png`, `css/bild.gif`, `css/bild.png`,
  „Adresse des Bildes“) – die bleiben tot, im Browser wie im APK.
- Android 9 auf Gerät A (gesperrt) und eine Sichtprüfung des Seitenbildes.

---

## 23.11.2026 · Etappe 3, Schritt 10: Online-Kachel sagt die Wahrheit

**Warum:** Ohne Netz zeigte die Online-Kachel Chromiums englische Fehlerseite
(`net::ERR_INTERNET_DISCONNECTED`), während die Statuszeile „Online-Connector · bestehender
Server“ behauptete. Ein Nutzer ohne Netz sah also eine englische Technikmeldung plus eine
falsche Zusage.

**Was gemacht wurde** (D-23)
- `ConnectorActivity` (458 → **494**): `istOnline()` prüft vor dem Laden das aktive Netz;
  ohne Netz wird gar kein WebView gebaut.
- `zeigeOnlineFehler(...)` verwirft den WebView und zeigt „Online-Connector nicht erreichbar“
  mit deutschem Erklärungssatz und Knopf „Erneut versuchen“.
- Statuszeile folgt dem Verlauf: „wird geladen …“ → „Server erreichbar“; bei Fehler
  „Offline · keine Verbindung“ bzw. „Online-Connector · Server nicht erreichbar“.
- `onReceivedError` im Hauptframe greift auch, wenn das Netz da ist, der Server aber nicht
  antwortet.

**Tatsächlich getestet** (Emulator Android 14)
- Flugmodus (`Active default network: none`): Kachel → deutsche Meldung mit Knopf, Status
  „Offline · keine Verbindung“.
- Flugmodus aus, Knopf gedrückt → Seite lädt, Status „Online-Connector · Server erreichbar“.
- Server weg (Testbau mit unerreichbarer Adresse): Status „Server nicht erreichbar“, gleiche
  Meldung; Testbau zurückgebaut, Endfassung erneut im Flugmodus geprüft.
- 0 Abstürze in allen Läufen.

**Offen**
- Gerätetest Android 9 für diesen Weg (Gerät gesperrt, siehe Schritt 9) und eine Sichtprüfung
  der geladenen Connector-Seite (WebView-Inhalt steht nicht im UI-Baum).

---

## 23.11.2026 · Etappe 3, Schritt 9: Startansicht und Spieleliste teilen Farben und Bausteine

**Warum:** Die native Startansicht hatte ihr eigenes Farbbild (leicht andere Grün- und
Grautöne als die Spieleliste) und eigene Kopien von `dp` und `flaeche`; `onResume` prüfte
außerdem `status` auf null, obwohl die Ansicht in `onCreate` immer entsteht.

**Was gemacht wurde**
- Neu `Ansicht.java` (53 Zeilen): `BG`, `KARTE`, `RAND`, `GOLD`, `TEXT`, `MUTED` an einer
  Stelle, dazu `flaeche(farbe,radius)`, `flaeche(farbe,radius,rand,breite)`, `text(...)` und
  `dp(context,wert)`.
- `MainActivity` (193 → **173**): benutzt nur noch `Ansicht`; eigene Farbkonstanten,
  `text()`, `flaeche()`, `dp()` und der `status != null`-Test sind weg. Die Netzstatus-Logik
  ist unverändert, nur mit einer Notiz zur API-Lage.
- `SpieleActivity` (630 → **614**): Farben und Helfer ebenfalls aus `Ansicht`, lokal bleibt
  nur der Chip-Füllton. `CHIP_RAND` ist entfallen, die Chip-Kante nimmt `Ansicht.RAND`.
- Startseite nutzt jetzt dieselben Töne wie die Spieleliste (Hintergrund `#0B241D` statt
  `#07140F`, Text `#E9F1EB`, Grau `#9AA7A0`, Karte `#123028`, Kante `#2B4C40`).

**Tatsächlich getestet** (Emulator Android 14; Android 9 nur Statuslogik)
- Build `BUILD SUCCESSFUL in 10s`; Startansicht mit gleichen Maßen (Titel y 241, Kacheln
  553/864/1175/1486), Status „WLAN · online bereit“.
- Spieleliste: „94 Spiele“ → „Mehrspieler“ „70 von 94“ → „Zurücksetzen“ „94 Spiele“,
  `Liste: 94 Zeilen in 39 ms`, 0 Abstürze.
- Android 9 (Gerät A, API 28): Testbau mit eigener Paket-ID, Gerät gesperrt, deshalb über
  eine Protokollzeile gemessen – `Netzstatus: WLAN · online bereit`, keine Ausnahme.
  Testbau wieder deinstalliert, die release-signierte 1.15 blieb unangetastet.

**Offen**
- Startansicht und Offline-Zweig auf Android 9 mit Bildschirm (Gerät gesperrt; Flugmodus
  dort nicht geschaltet).

**Nächster konkreter Arbeitsschritt**
1. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.
2. Danach Statusanzeige mit Serverprüfung und Einstellungen.

---

## 23.11.2026 · Etappe 3, Schritt 8: „Extras → Homepage“ mit der echten Startseite

**Warum:** D-12 verlangt die echte Website als eigenen Eintrag unter Extras; bis hierher
gab es den Eintrag nicht.

**Was gemacht wurde**
- `homepageKopieren` kopiert die echte `index.html` als `www/homepage.html`; `main.css`
  liegt dort schon. `www/index.html` bleibt die alte App-Startseite (`app.html`) als
  Rückweg aus Spielseiten – die beiden Namen kollidieren also nicht.
- Neu `HomepageActivity` (142 Zeilen): WebView über denselben `HomepageAssets`-Lader,
  Vollbild, `WebBasis`-Einstellungen und die Link-Regel `WebNavigation.pruefe(uri, true)`
  („Spiele“ öffnet die native Liste, fremde Adressen den Browser); Zurück geht erst im
  Verlauf zurück, sonst in die App.
- `ConnectorActivity.showExtras` (442 → **453** Zeilen) hat die Karte „Homepage“; sie
  erscheint nur, wenn `www/homepage.html` im Paket liegt (`isAssetAvailable`), sonst steht
  dort ein Hinweis. Die Fernbedienungs-Prüfung nutzt jetzt denselben Helfer.
- Manifest: `HomepageActivity` mit denselben `configChanges` wie die übrigen Activities.

**Tatsächlich getestet** (Emulator Android 14, Debug-Build)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 17s`; `assets/www/homepage.html`
  md5-gleich zu `index.html` (`08e7a1b8…`), `main.css` 17.579 B daneben, `www/index.html`
  (App-Start) unverändert 4.249 B.
- Extras zeigt die Karte „Homepage“ (Titel `[94,1145]`, Knopf „Homepage öffnen“ `[94,1383]`).
- Tipp auf den Knopf: `HomepageActivity` oben, Log
  „Homepage geladen: https://appassets.androidplatform.net/homepage.html“; Inhalt:
  Titel „TrashyGecko“, „Google Search“, Links (ChatGPT, deepseek, Gemini …), Uhr
  „18:51:14 Uhr“. Einziger Fehlzugriff: `www/favicon.ico` (harmlos).
- Zurück-Taste: wieder `ConnectorActivity` (Extras-Kopfzeile), 0 `FATAL EXCEPTION`.

**Offen / nicht getestet**
- Die weiteren Seiten der Website (Tagebuch, Bücher, Rezepte …) liegen seit Schritt 11
  (D-24) im Paket; dieser Abschnitt bleibt als Stand von Schritt 8 stehen.
- Das Google-Formular zielt auf `http://` und erzeugt eine Mixed-Content-Warnung im Log;
  ob die Suche danach funktioniert, ist nicht geprüft.
- Echtes Android 9.

**Nachtrag (Online-Kachel, 18:52–18:59):** Die Kachel öffnet
`https://trashygecko.onrender.com/connector` (Ziel über die WebView-Debug-Schnittstelle
ausgelesen). Zurück führte vorher zuerst auf die Connector-Startseite und erst mit dem
zweiten Druck auf den nativen Start; `ConnectorActivity` (453 → **458** Zeilen) merkt sich
jetzt in `vonAussen`, ob sie über eine Kachel geöffnet wurde, stoppt das lokale Netz und
schließt dann. Ohne Netz zeigt der WebView die englische Chromium-Fehlerseite
(`net::ERR_INTERNET_DISCONNECTED`), die Statuszeile bleibt bei „bestehender Server“ – ein
deutscher Fehlertext fehlt noch.

**Nächster konkreter Arbeitsschritt**
1. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.
2. Danach Statusanzeige mit Serverprüfung und Einstellungen.

---

## 23.11.2026 · Etappe 3, Schritt 7: native Startansicht, Zustandssicherung vereinfacht

**Warum:** Der Start der App war wieder eine Webseite (`app.html` im WebView) – genau der
Eindruck, den D-12 vermeiden will. Außerdem hatte die Zustandssicherung aus Schritt 6 einen
Fehler: `onCreate` zeichnete die Liste **vor** `stelleWieder`. Wurde nur ein Merkmal ohne
Suchtext gesichert, kam die Liste ungefiltert zurück, während der Chip schon gold war.

**Was gemacht wurde**
- `MainActivity` (134 → **193** Zeilen): kein WebView mehr. Marke, Titel, Unterzeile und
  vier Kacheln (Spiele, Lokales Netz, Online-Räume, Extras) als Views, im Farbbild von
  `start/app.html`; jede Kachel öffnet `SpieleActivity` bzw. `ConnectorActivity` mit
  `EXTRA_INITIAL_SCREEN = local | online | extras`.
- Kopfzeile zeigt den **Netzstatus des Geräts**: „offline spielbar“, „WLAN · online
  bereit“, „Mobilfunk · online bereit“ (neu gelesen in `onResume`). Er sagt nur, ob ein
  Netz da ist – nicht, ob der Render-Server antwortet.
- `start/app.html` bleibt im Paket, aber nur noch als `index.html` für „zurück zum Start“
  aus einer Spielseite; die App selbst öffnet sie nicht mehr.
- `SpieleActivity` (619 → **630** Zeilen): `stelleWieder` stellt erst her und zeichnet dann
  **einmal**; während `suchfeld.setText` läuft, ist `stelleWiederLaeuft` gesetzt, damit der
  Textwächter nicht ein zweites Mal baut. Nullprüfungen im Bundle-Weg sind entfallen (die
  Ansichten existieren, wenn gesichert wird), unbekannte Merkmale werden weiter verworfen.

**Tatsächlich getestet** (Emulator Android 14, Debug-Build)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 10s` (exit 0).
- Start nativ: „TRASHYGECKO“ + „WLAN · online bereit“, Titel, vier Kacheln mit
  Beschreibung, Fußzeile; alles innerhalb 1080 × 2340, 0 `FATAL EXCEPTION`.
- Kacheln: „Extras“ → Connector-Seite „Extras“, „Lokales Netz“ → „Lokales Netzwerk“,
  Zurück führt jeweils auf den nativen Start.
- **Chip ohne Suchtext** (der vorher fehlerhafte Fall): „Mehrspieler“ → „70 von 94“, drei
  Wischgesten (Scroll 5237) → Home → `am kill` (PID 9573 → leer) → Übersicht: neuer
  Prozess 9782, Log „Zustand wiederhergestellt: „“, 1 Merkmale, Scroll 5237“,
  `Liste: 70 Zeilen in 103 ms`; `uiautomator`-Ausdruck vor/nach **identisch**, Chip
  `selected="true"`, „70 von 94“, 0 Abstürze.
- Suchtext: „a“ → „55 von 94“ → `am kill` → neuer Prozess 10044, „55 von 94“, Feld zeigt
  „a“; danach „b“ getippt → „5 von 94“ (Textwächter wieder scharf). „Zurücksetzen“ →
  „94 Spiele“, `Liste: 94 Zeilen in 60 ms`.

**Offen / nicht getestet**
- Online-Kachel (öffnet nur die Connector-Seite gegen `trashygecko.onrender.com`).
- Server-Erreichbarkeit und „erneut versuchen“ – der Netzstatus prüft nur das Gerät.
- „Extras → Homepage“ aus D-12 fehlt noch; dafür müsste die echte Website in die Assets.
- Echtes Android 9, Wiederherstellung bei anderer Bildschirmhöhe.

**Nächster konkreter Arbeitsschritt**
1. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.
2. Danach Statusanzeige mit Serverprüfung und Einstellungen.

---

## 23.11.2026 · Etappe 3, Schritt 6: Zustand überlebt den Prozess-Tod

**Warum:** Die Drehung lässt die Activity stehen (D-21), ein beendeter Prozess nicht. Bis
hierher sicherte `SpieleActivity` nichts: nach „Aktivitäten nicht behalten“ oder einem
Prozess-Tod im Hintergrund wären Suchtext, Filter und Scrollposition weg.

**Was gemacht wurde**
- `SpieleActivity` (560 → **619** Zeilen): `onSaveInstanceState` legt Suchtext
  (`suche`), die gewählten Merkmale (`merkmale`, `StringArrayList`) und
  `rollen.getScrollY()` (`scroll`) in das Bundle.
- `stelleWieder(bundle)` läuft in `onCreate` nach `ladeKatalog()` und `zeichne()`:
  Merkmale werden nur übernommen, wenn sie in `MERKMAL_FILTER` stehen (keine Chips aus
  alten Ständen), der Suchtext geht über `suchfeld.setText(...)` durch dieselbe
  `TextWatcher`-Kette wie eine Eingabe, `chipAussehen()` malt die Auswahl an.
- Die Scrollposition wird erst nach dem ersten Layout gesetzt
  (`ViewTreeObserver.addOnGlobalLayoutListener`, danach wieder abgemeldet) – ein
  `post()` davor liefe gegen eine Inhaltshöhe von 0 und würde auf 0 geklemmt.
- Ohne Bundle bleibt alles beim Anfang; die Drehung braucht den Weg nicht (D-21).

**Tatsächlich getestet** (Emulator Android 14)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 10s`.
- Zustand gesetzt: Suche „a“, Chip „Mehrspieler“ `[GEWÄHLT]`, „37 von 94“, Liste drei
  Wischgesten nach unten (Scroll 3210).
- Home-Taste → `adb shell am kill de.trashygecko.tmahjong` → **Prozess weg** (PID 8844),
  Rückkehr über die Übersicht (Recents): **neuer Prozess 9354**, neuer `onCreate`
  („Katalog: 94 Spiele“ im Log), Logzeile
  „Zustand wiederhergestellt: „a“, 1 Merkmale, Scroll 3210“.
- Danach dieselben Zeilen an denselben Stellen wie vorher: „Risiko – Welt erobern“
  `[83,2268][997,2327]`, „Halma“ `[83,1882]`, „Go“ `[83,1689]`, „Kalaha“ `[83,2075]`;
  Zähler „37 von 94“, „Mehrspieler“ `selected="true"`, Suchfeld „a“.
- Weiterfilterbar: „Zurücksetzen“ → Suchfeld leer, kein Chip gewählt, „94 Spiele“
  (`Liste: 94 Zeilen in 23 ms`). 0 `FATAL EXCEPTION`.

**Offen / nicht getestet**
- Echtes Android 9, Online-Modus.
- Scrollposition auf einem Gerät mit anderer Bildschirmhöhe (der gesicherte Wert wird
  unverändert gesetzt; bei kleinerem Bildschirm klemmt die Ansicht selbst ab).

**Nächster konkreter Arbeitsschritt**
1. Native Startansicht (D-12) und Verbindungsstatus.
2. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.

---

## 23.11.2026 · Etappe 3, Schritt 5: Drehung – Zustand bleibt, Chips brechen neu um

**Warum:** Prüfen, ob Suchtext, Filter-Chips und Scrollposition eine Drehung überstehen.

**Befund**
- Die `SpieleActivity` wird bei Drehung **nicht neu gebaut** (`configChanges` im Manifest,
  D-21). Suchtext, gewählte Merkmale und Scrollposition bleiben dadurch von selbst erhalten.
- **Aber die Chip-Leiste wurde nur einmal umbrochen**, mit der Breite vom Start. Im
  Querformat (2296 px) passen alle sieben Chips in eine Zeile; nach dem Zurückdrehen auf
  1080 px blieb diese eine Zeile stehen: „Lokal am Gerät“ wurde auf 74 px zusammengedrückt
  (Bounds `[940,444][1014,1082]`, Buchstaben übereinander), „Online“, „Gegen Computer“ und
  „Highscore“ lagen ganz außerhalb des Bildes – diese Filter waren nicht mehr erreichbar,
  und die Liste begann erst bei y = 1115.

**Was gemacht wurde**
- `SpieleActivity` (541 → **560** Zeilen): `onConfigurationChanged` baut die Chip-Leiste
  mit der neuen Anzeigebreite neu (`baueChips()`) und stellt die Scrollposition wieder her
  (`rollen.post(scrollTo)`). Die Auswahl steht in `aktiveMerkmale`, `chipAussehen()` malt
  sie danach wieder an; `WebBasis.vollbild` wird erneut gesetzt.
- `baueChips()` rechnet die verfügbare Breite jetzt immer aus
  `getResources().getDisplayMetrics().widthPixels - dp(32)` – die Breite der Ansicht ist im
  Callback noch die alte.

**Tatsächlich getestet** (Emulator Android 14, echte Drehung per `adb emu rotate`)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 9s`.
- Hochkant (1080 × 2340) → quer (2340 × 1080) → hochkant: Chips einmal in einer Zeile
  (letzter Chip endet bei 2080 von 2160), danach wieder drei Zeilen innerhalb 1036 px,
  alle sieben erreichbar.
- Unverändert über beide Drehungen: Zähler „37 von 94“, Suchfeld „a“, „Mehrspieler“
  `[GEWÄHLT]`, oberste sichtbare Zeile „Risiko – Welt erobern“. 0 `FATAL EXCEPTION`.

**Offen / nicht getestet**
- Echtes Android 9, Online-Modus; Drehung mit geöffneter Tastatur nicht eigens geprüft.
- Prozess-Tod (Activity wird wirklich neu erstellt): Suchtext und Chips wären weg, weil
  die Ansichten keine IDs haben und `onSaveInstanceState` nichts sichert.

**Nächster konkreter Arbeitsschritt**
1. `onSaveInstanceState` für Suche, Chips und Scrollposition (deckt Prozess-Tod ab).
2. Native Startansicht (D-12) und Verbindungsstatus.
3. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.

---

## 23.11.2026 · Etappe 3, Schritt 4: kein zweiter Einstieg zur Spieleliste

**Warum:** Die Connector-Karte „Alle Spiele (offline)“ lag auf der Connector-Startseite,
die App-Startseite öffnet den Connector aber auf „Lokales Netzwerk“ – man kam nur über den
Kopfknopf „Start“ daran vorbei. Außerdem hat die Startseite die Kachel „Spiele“, die
dieselbe native Liste öffnet.

**Entscheidung (D-20):** Die Karte ist **entfernt**, nicht verschoben. Ein zweiter Einstieg
auf dem Lokal-Bildschirm hätte dieselbe Liste ein zweites Mal angeboten, mitten in einem
Bildschirm, der Räume und Chat koordiniert (dort spielbar ist nur der Galgen). Damit gibt
es genau einen Weg zu den Spielen: die Kachel „Spiele“ auf der Startseite.

**Was gemacht wurde**
- `ConnectorActivity` (461 → **442** Zeilen): Karte „Alle Spiele (offline)“ samt
  `spieleAnzahl()` entfernt (die Hilfsmethode hatte keinen anderen Aufrufer). Die
  Connector-Startseite zeigt nur noch „Lokales Netzwerk“ und „Online verbinden“.
- Keine Änderung an `SpieleActivity`, `WebNavigation`, Manifest, Spielen oder Version.

**Tatsächlich getestet** (Emulator Android 14)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 9s`.
- Connector-Startseite: nur noch zwei Karten, kein „Alle Spiele (offline)“ mehr.
- Lokal-Bildschirm (dort landet man von der Startseite): unverändert – Räume, Chat,
  „Galgenmännchen im Raum“.
- Startseite → Kachel „Spiele“ → `SpieleActivity` („94 Spiele“, Filterleiste). 0 FATAL.

**Offen / nicht getestet**
- Echtes Android 9, Rotation, Online-Modus.

**Nächster konkreter Arbeitsschritt**
1. Native Startansicht (D-12) und Verbindungsstatus.
2. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.

---

## 23.11.2026 · Etappe 3, Schritt 3: Merkmalsfilter, Connector-Karte geprüft

**Warum:** Die native Liste konnte nur per Text suchen; der HTML-Katalog filtert zusätzlich
nach Merkmalen. Und die Connector-Karte „Alle Spiele (offline)“ war nach dem Umbau noch
nicht angesehen worden.

**Was gemacht wurde**
- `SpieleActivity` (363 → **541** Zeilen): Filterleiste aus `katalog.json`.
  - Chips wie im HTML-Katalog: Einzelspieler, Mehrspieler, Lokal am Gerät, Online,
    Gegen Computer, Highscore, Controller. Angeboten wird nur, was im Katalog vorkommt –
    `controller` fehlt deshalb (in den 94 Einträgen nicht vergeben, Stand heute).
  - Mehrere Chips sind **UND**-verknüpft, Suche und Chips wirken zusammen: dieselbe Regel
    wie `passt(s, q)` in `spiele.html`.
  - „Zurücksetzen“ leert Suche und Chips und bleibt immer sichtbar, damit die Leiste beim
    Filtern nicht springt.
  - Kategorieköpfe zeigen bei aktivem Filter „x / gesamt“, der Zähler „x von 94“.
  - Leere Treffermenge: eigener Hinweis statt leerer Fläche.
- Chips **brechen um** (drei Zeilen bei 1080 px) statt seitlich zu scrollen; sonst lägen
  „Gegen Computer“ und „Highscore“ außerhalb des Sichtbereichs.
- Zeilenansichten werden einmal gebaut und beim Filtern nur umgehängt (`zeilen`-Cache);
  nach jedem Filterwechsel steht die Liste wieder oben.
- `ConnectorActivity` (443 → **461** Zeilen): Die Karte „Alle Spiele (offline)“ sagt nicht
  mehr „dazu die Startseite“ – die öffnet die native Liste nicht –, sondern beschreibt die
  Liste. Die Zahl kommt aus `katalog.json` (`spieleAnzahl()`), ist also nicht mehr fest
  eingetippt.

**Tatsächlich getestet** (Emulator Android 14, Details im Prüfbericht)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 10s`.
- „Mehrspieler“ → „70 von 94“, „Kartenspiele · 10 / 11“; zusätzlich „Gegen Computer“ →
  „5 von 94“ (UND-Verknüpfung); „Zurücksetzen“ → 94 Spiele, Suchfeld leer.
- Suche „zzz“ → „0 von 94“ und der Hinweis auf das Zurücksetzen.
- Filterwechsel laut Log (`Liste: … Zeilen in … ms`): 94 Zeilen 31 ms, 23 Zeilen 39 ms,
  5 Zeilen 14 ms; erster Aufbau 82 ms.
- Scrollen mit `dumpsys gfxinfo`: 94 Zeilen 36 ms Median / 57 ms 90er-Perzentil (33 %
  Janky), 23 Zeilen 40 ms / 61 ms (39 % Janky) – die Zahl der Einträge ändert die
  Bildzeit nicht. Der Emulator rendert mit `ro.hardware.egl=emulation` (Software-GL).
- Connector-Karte: Startseite → „Lokales Netz“ → im Connector „Start“ → Karte gelesen
  („94 Spiele, ohne Internet nutzbar“) → „Spiele öffnen“ → `SpieleActivity` → Zurück →
  `ConnectorActivity`. 0 `FATAL EXCEPTION`.

**Offen / nicht getestet**
- Echtes Android 9 (Huawei), Rotation, Online-Modus.
- Flüssigkeit auf echter Hardware: die Emulatorzahlen sind softwaregerendert.
- Die Karte liegt auf der Connector-Startseite (Kopfknopf „Start“); die App-Startseite
  öffnet den Connector direkt auf „Lokales Netzwerk“. Dorthin ist es ein Umweg.

**Nächster konkreter Arbeitsschritt**
1. Entscheiden, ob die Karte „Alle Spiele (offline)“ auf der Connector-Startseite bleibt
   oder auf den Lokal-Bildschirm wandert, wo man von der App-Startseite landet.
2. Native Startansicht (D-12) und Verbindungsstatus.
3. `keystore.properties` wiederherstellen → release bauen → Gerätetest Android 9.

---

## 23.11.2026 · Etappe 3, Schritt 2: ein Routing, native Spieleliste, Zähler

**Warum:** Nachkontrolle mit frischem Blick – und der nächste Schritt zum Zielbild.

**Befund der Nachkontrolle**
- Das URL-Routing stand **doppelt** da (`MainActivity.routeNavigation` und
  `GameActivity.leiteUm`) und war schon auseinandergelaufen: der Online-Sonderfall
  (`onlineGamePage`) gab es nur in `MainActivity`, die Fernbedienungs-Regel prüfte dort
  zusätzlich `/WLAN-Fernbedienung/index.html`. Dazu zwei Kopien der WebView-Einstellungen
  und des Konsolenprotokolls.
- Die Spielzahlen waren veraltet: `start/app.html` sagte „93 Spiele“, die Connector-Karte
  „91 Spiele“, im Katalog stehen **94**.

**Was gemacht wurde**
- Neu `WebNavigation.java` (142 Zeilen): **eine** Regel für alle Activities
  (`pruefe` → `BLEIBT | KATALOG | SPIEL | KONNECTOR_LOKAL/EXTRAS/ONLINE | BROWSER`,
  `starte` führt aus). Spielseiten werden nur umgeleitet, wenn der Aufrufer es erlaubt –
  in einer Spielseite bleiben Links im selben WebView.
- `MainActivity` (267 → **134** Zeilen): nur noch Startansicht. Entfallen sind `TGApp`,
  `injectGameModeChooser`, der Modus-Dialog, `safeGamePath`, `onlineGamePage` und
  `EXTRA_START_PATH` (der Katalog ist nativ, die Brücke hatte keinen Aufrufer mehr).
- `GameActivity` (266 → **219** Zeilen): Routing nur noch über `WebNavigation`,
  Online-Adresse aus `WebBasis`.
- Neu `SpieleActivity.java` (363 Zeilen): **native Spieleliste** aus `assets/katalog.json`
  (Suche, Kategorien mit Anzahl, Merkmale, Dialog „Lokal / Online“, startet `GameActivity`).
- `WebBasis`: `ONLINE_HOST`/`ONLINE_ROOT` und `protokoll(tag)` (Konsolenmeldungen).
- Zahlen: `app.html` 93 → **94**, Connector-Karte 91 → **94** und öffnet jetzt
  `SpieleActivity` statt der HTML-Seite.
- `AndroidManifest.xml`: `SpieleActivity` (`exported=false`, `fullSensor`).

**Tatsächlich getestet** (Emulator Android 14, Details im Prüfbericht)
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 16s`.
- Start auf `app.html` mit „94 Spiele“; Tipp auf „Spiele“ → `SpieleActivity`,
  Log `Katalog: 94 Spiele, 9 Kategorien`.
- Suche „kniffel“ → „1 von 94“, nur Würfelspiele · Kniffel.
- „Solitär“ (nur Solo) → sofort `GameActivity`; „Baccara“ (Online) → Dialog →
  „Lokal / offline“ → `GameActivity`; Zurück führt beide Male zur Liste. 0 FATAL.

**Offen / nicht getestet**
- HTML-Katalog wird von der App nicht mehr verlinkt (bleibt im Paket und bleibt Quelle).
- Filter nach Merkmalen (nur Textsuche), Online-Modus, Rotation, echtes Android 9.
- Gerät A unverändert (1.15, release-signiert).

**Nächster konkreter Arbeitsschritt**
1. Feinschliff der Liste: Merkmals-Filter wie im HTML-Katalog, zuletzt gespielte Spiele.
2. Native Startansicht (D-12) und Verbindungsstatus.
3. `keystore.properties` wiederherstellen → release bauen → Gerätetest.

---

## 23.11.2026 · Etappe 3, Schritt 1: Spielseiten als eigene Activity, Katalog als JSON

**Warum:** Spiele lagen im selben WebView wie Startseite und Katalog – kein eigener
Zurück-Weg, Katalogzustand ging beim Spielen verloren, und es gab keine maschinenlesbare
Spieleliste für eine spätere native Ansicht.

**Was gemacht wurde**
- Neu `GameActivity.java` (266 Zeilen): zeigt genau eine Spielseite, lokal aus den Assets
  (`EXTRA_PFAD`, `EXTRA_ONLINE`) oder vom Render-Server; eigenes URL-Routing
  (`/lokal`, `/extras`, `/WLAN-Fernbedienung` → `ConnectorActivity`), Mahjong-Brücke,
  Zurück = `goBack()` sonst `finish()`, `onRenderProcessGone` wie bisher.
- Neu `WebBasis.java` (68 Zeilen): gemeinsame WebView-Einstellungen (`LOAD_NO_CACHE`,
  DOM-Speicher, kein Dateizugriff), Vollbild und die Pfadprüfung – damit Start- und
  Spielansicht nicht auseinanderlaufen.
- `MainActivity.java` (296 → 267 Zeilen): behält `app.html` und den Katalog, gibt
  Spielklicks an `GameActivity` ab (auch der Dialog „Lokal / Offline“ / „Online-Spiel“),
  Mahjong-Brücke und doppelte Vollbild-/WebView-Einstellungen sind entfallen.
- `AndroidManifest.xml`: `GameActivity` (`exported=false`, `fullSensor`, `singleTask`,
  `configChanges` wie `MainActivity`).
- `app/build.gradle`: neue Aufgabe `katalogBauen` (hängt an `preBuild`) liest den fertigen
  Katalog `www/spiele/spiele.html` und schreibt `src/main/assets/katalog.json`
  (94 Spiele, 9 Kategorien, Merkmale inkl. `multi`/`online` aus `multiplayer-register.js`).
  Bricht ab, wenn keine Spiele oder eine genannte Datei fehlt.
- `.gitignore`: `app/src/main/assets/katalog.json` (erzeugt, nicht eingecheckt).

**Verhalten:** unverändert für den Nutzer – gleiche Seiten, gleiche Dialoge, gleiches
Routing. Neu ist nur, dass eine Spielseite in einer zweiten Activity liegt.

**Tatsächlich getestet** (Details im Prüfbericht):
- `:app:assembleDebug` → `BUILD SUCCESSFUL in 17s`, Debug-APK 11.377.723 B.
- `katalog.json` im APK (`assets/katalog.json`, 33.896 B), 94 Spiele, keine doppelten Pfade.
- Emulator Android 14: Start landet auf `app.html`, Tipp auf „Spiele“ öffnet den Katalog
  (94 Spiele in 6 Kategorien), „Baccara → Lokal / offline“ öffnet `GameActivity`,
  Zurück führt mit erhaltener Kategorie und Scrollposition zum Katalog.
- Mahjong öffnet ebenfalls in `GameActivity`, Brett wird korrekt gezeichnet.

**Offen / nicht getestet**
- `SPIEL VERLASSEN` im Mahjong-Menü nicht gedrückt (Brücke injiziert wie vorher, aber nicht
  ausgelöst); „ZURÜCK ZUM CONNECTOR“ im Mahjong-Menü nicht geprüft.
- Kein Test auf dem echten Android-9-Gerät (Debug-APK passt nicht über die
  release-signierte 1.15, siehe D-14).
- Rotation, Online-Modus, LAN, Hotspot: unverändert offen.
- Zahlen im Text sind veraltet: `start/app.html` sagt „93 Spiele“, `ConnectorActivity`
  „91 Spiele“, der Katalog enthält 94. Noch nicht angefasst (nur Text).

**Nächster konkreter Arbeitsschritt**
1. Native Spieleliste aus `katalog.json` (RecyclerView oder ListView, Suche/Filter),
   damit der Katalog nicht mehr HTML sein muss.
2. Danach native Startansicht (D-12) und Verbindungsstatus.
3. `keystore.properties` wiederherstellen → release-signierter Build → Gerätetest.

---

## 23.11.2026 · Etappe 1: Bestandsaufnahme und Dokumentation

**Warum:** Die App wirkt wie eine verkleinerte Webseite; vor jedem Umbau musste klar
werden, was tatsächlich existiert, was fehlt und warum.

**Was gemacht wurde**
- Beide Android-Projekte gelesen: `spiele/android` (Gradle, `de.trashygecko.tmahjong`,
  1.15 / Code 16, minSdk 21, targetSdk 34) und `apps/t-spiele` (Altlast, `bauen.sh`, 1.4).
- Alle Java-Dateien der App gesichtet (2.445 Zeilen): `MainActivity` (WebView-Wirt der
  Homepage), `ConnectorActivity` (native Connector-Ansicht), `LocalNetworkCoordinator`
  (NSD + TCP-Relay), `GalgenLokal`, `RemoteControlActivity`, `remote/*`, `HomepageAssets`.
- Bauweg verstanden: `homepageKopieren` → `assets/www` (353 Dateien, 108 HTML-Seiten),
  `verifyHomepageGames`, `packageTrashyGeckoApk`.
- Umgebung geprüft: echtes Android-9-Gerät (Huawei FIG-LX1) und Emulator (Android 14)
  sind per `adb` erreichbar; Werkzeuge (JDK 17, SDK 34, Gradle 8.7) liegen in
  `Documents\arbeit\werkzeuge`.
- Echter Build ausgeführt: `:app:assembleDebug` → `BUILD SUCCESSFUL in 46s`,
  Debug-APK 11.346.443 B.
- Neue Dokumente angelegt: `AGENTS.md`, `ANDROID-ARCHITEKTUR.md`, `ENTSCHEIDUNGEN.md`,
  `ENTWICKLUNGSSTAND.md`, `PRUEFBERICHT-ANDROID.md`.

**Bearbeitete Dateien**
- nur Dokumentation (5 neue Markdown-Dateien im Projektwurzelverzeichnis)
- keine Änderung an Code, Gradle, Manifest oder Assets

**Was jetzt funktioniert (Ist-Stand, nicht neu getestet)**
- Die App baut über Gradle und enthält die komplette Spieleabteilung als Assets.
- Start über `app.html` (HTML) mit vier Kacheln; Katalog als `spiele/spiele.html`;
  Spiele öffnen im selben WebView.
- Nativer Connector-Bereich (`ConnectorActivity`): Start, Lokales Netz (Chat + Galgen),
  Online-Connector (WebView auf onrender.com), Extras mit Fernbedienung.
- Lokales Netz technisch vorhanden (NSD + Relay, 8-stelliger Code, Wiederverbindung).

**Erkannte Hauptprobleme**
1. Start und Spieleliste sind HTML → „verkleinerte Webseite“.
2. Zwei getrennte Welten (WebView-Home vs. native Connector-Ansicht) ohne gemeinsame
   Navigation und ohne Verbindungsstatus.
3. Nur Galgen läuft im lokalen Netz; alles andere braucht den Online-Server.
4. `keystore.properties` fehlt → derzeit kein release-signierter Build möglich
   (Keystore liegt außerhalb, Passwort in `passwort.txt` daneben).
5. `apps/t-spiele` (Zwei-Knopf-App) wird mit „der App“ verwechselt.

**Offen**
- Entscheidung des Nutzers zum Zielbild (siehe `ANDROID-ARCHITEKTUR.md`, Abschnitte 4
  und 5, sowie D-12 in `ENTSCHEIDUNGEN.md`): bleibt der Start nativ (empfohlen) und die
  echte Website unter Extras?
- Danach Umsetzung: `GameActivity` herauslösen, `katalog.json` im Build erzeugen,
  native Oberfläche (Tabs, Start, Spieleliste, Einstellungen), Netzwerkstatus.
- `keystore.properties` wiederherstellen, damit `TrashyGecko.apk` release-signiert
  entsteht (ohne die Datei ist kein Update über 1.15 möglich).
- Gerätetests (siehe `PRUEFBERICHT-ANDROID.md`, Abschnitt 4) – in dieser Runde keine.

**Nächster konkreter Arbeitsschritt**
1. `GameActivity` aus `MainActivity` herauslösen (WebView + Asset-Loader + Zurück),
   `MainActivity` behält vorerst `app.html` als Start. Danach bauen und auf dem Emulator
   starten. → Fundament für alles Weitere, ohne sichtbare Änderung.

**Tatsächlich durchgeführte Tests**
- `:app:assembleDebug` erfolgreich (46 s, siehe Prüfbericht).
- `adb devices`: Gerät A und Emulator B erkannt; Version auf Gerät A abgefragt (1.15/16).
- **Keine** Installations-, Start-, Navigations- oder Netzwerktests in dieser Runde.

---

## Vorheriger Stand (aus `spiele/android/README.md`, nicht neu geprüft)

- **1.15 / Code 16** (22.11.2026): letzte Fassung; enthielt die Moderator-/Quiz-Arbeit
  nicht (die betrifft nur den Connector und die Web-Seite).
- **1.14 / Code 15** (21.11.2026): Fernbedienung ausschließlich unter Extras, Startseite
  mit vier Kacheln, `LOAD_NO_CACHE`, `onRenderProcessGone`, Release-Signatur eingeführt.
- **1.13 und früher**: Umbau von „nur Mahjong“ zur Spiele-App, lokale Räume, Galgen im
  LAN, Fernbedienung.

---

## Scherzshow: Zeitsteuerung (24.11.2026)

- **Antwortzeit 30 s in beiden Modi** (`quizZeitTempo` und `quizZeitPunkte` in
  `spiele/connector/quiz.go`, vorher 20 s bzw. 15 s). Die Zeit ist eine Höchstzeit;
  angezeigt wird sie aus `zeitMs`, die Spielseite hat keine eigenen Sekunden.
- **Sofortiger Rundenabschluss**: `quizAntwort` wertet aus, sobald `quizAlleDran()`
  meldet, dass alle Spieler geantwortet haben – es wird nicht auf die Restzeit
  gewartet. Bestand schon, ist jetzt durch Tests festgenagelt; ebenso der Abgang
  eines Spielers (`quizRemoveSeat`) und die Frist als Obergrenze.
- **Spielseite** (`spiele/quizshow/quizshow.html`): Nachladen und eigene Aktion haben
  getrennte Sperren (`busy` / `sendet`). Vorher verschluckte ein laufendes Nachladen
  (alle 900 ms) einen Klick auf eine Antwort – der Spieler stand dann als „hat nicht
  geantwortet“ da und die Runde lief in die Höchstzeit. Wer geantwortet hat, sieht
  Frage, alle vier Antworten und den Quizmaster-Kommentar weiter, kann aber keine
  zweite Antwort abgeben.
- Auflösungsdauer unverändert 7 s (`quizPauseZeit`), Punkte, Fragen, Regeln und
  Gestaltung unverändert.
- Binaries neu gebaut (`trashygecko-connector.exe`, `trashygecko-connector-online.exe`,
  `trashygecko-connector-online-linux`), `connector-online` über `sync.py` abgeglichen,
  APK neu gebaut (14.677.021 B). Sicherung: `Homepage/sicherung/quizzeit-2026-11-24/` (nicht mehr vorhanden).

## Spielehalle ohne Fuß (24.11.2026)

- Der Fußbereich unter dem Spielekatalog ist ganz weg: Links (Startseite, Highlights,
  Werkzeuge & Extras), Datum/Uhrzeit und das Gameboy-Zeichen aus Text. Mit dem Rest der
  Seite hatte er nichts mehr zu tun.
- Entfernt: `<footer class="fuss">` samt Inhalt und das 1-s-Skript für Datum/Uhrzeit in
  `spiele/spiele.html`; die Regeln `.fuss`, `.fuss-links`, `#local-date-time`, `.gameboy`
  (auch die Handy-Regel `.gameboy{display:none}`) in `spiele/halle.css`. Reine
  Anzeige – Katalog, Suche, Filter, Online-Halle unverändert.
- Geprüft (Chromium 390×844 und 1280×800): 0 Elemente `.fuss`/`footer`/`.gameboy`,
  letztes Element ist die Hallen-Auswahl, Seite 1647 px bzw. 1030 px hoch, kein
  Querscrollen, keine Konsolenfehler, 10 Karten wie zuvor.
- Beide Ablagen und die Android-Assets byte-gleich; APK neu 14.676.443 B.

## Super Pimmelchen auf Schnittstelle 2.0 (26.11.2026)

- **`spiele/pimmel/spimmel.html` erfüllt jetzt `SPIELE-SCHNITTSTELLE.md` 2.0**
  (`version` 2.0.0, Schnittstellenobjekt eingefroren): `whenReady()` löst auch
  dann auf, wenn es erst nach dem Laden gefragt wird; `aktion(name, daten)`
  führt `richtung`, `feuer`, `start`, `pause`, `weiter` und `neu` über
  dieselben internen Funktionen wie Tastatur und Touch aus; `:bereit`, `:ende`,
  `:pausiert` und `:weiter` kommen nur bei echter Zustandsänderung und tragen
  die Details aus dem Standard als Kopie.
- **`einstellungen()` ohne Bedeutung:** `specialsTaktMs` ist entfernt, geliefert
  werden `stufe`, `stufen` (nur die Namen), `level` und `levelAnzahl`.
  `zustand().startbildschirm` folgt jetzt dem Spielzustand statt der
  Body-Klasse.
- **Fehlercodes bleiben in der Tabelle des Standards:** ungültige `daten` bei
  `richtung` (diagonal, `0/0`, Text) → `aktion-nicht-erlaubt`, fremde Felder →
  `unbekanntes-feld`. Ein eigener Code wäre eine Änderung am Standard.
- **Behoben:** Pfeiltasten im fokussierten Level-Feld starteten die Partie
  (Fokusregel gilt jetzt auch für Pfeile, unsichtbare Bedienelemente zählen
  nicht); das automatische Fortsetzen bei `focus` hob eine manuelle Pause beim
  Tabwechsel auf (`blur → pause` bleibt); der Respawn nach verlorenem Leben
  pausiert mit; Totenkopf-Entferner-Timer werden verfolgt und beim Stoppen
  gelöscht; Escape verlässt im Vollbild zuerst das Vollbild, ohne zu pausieren.
- **Unverändert:** alle 61 Level samt Leveldaten, Mechanik, Stufen 5/15/20 s,
  Startbildschirm, Touch-Steuerung, Pause, Vollbild, Highscore und gespeicherte
  Stufe, Einzeldatei-Fassung (1.0.0, gemeinsame Speicherschlüssel bleiben).
- **Offen:** der Highscore nutzt weiter `prompt`/`alert` (Abschnitt 10 verbietet
  das; der Auftrag nahm den Highscore ausdrücklich aus). Für fehlerhafte
  Aktionsdaten fehlt in Abschnitt 3.2 ein eigener Code – im Standard vermerkt,
  nicht eigenmächtig ergänzt.
- **Geprüft** (Chromium, lokaler HTTP-Server, Sicherung vorher): 119 Prüfungen
  grün – Laden, `whenReady()` vor und nach der Bereitschaft, alle drei Stufen,
  Level 1/30/61, alle 61 Level, Kopien von `zustand()`/`einstellungen()`, zehn
  ungültige Konfigurationen und alle Aktionsfehler ohne Zustandsänderung,
  Tastatur/Touch/`aktion()` auf demselben Weg, Pause/Weiter/Stopp/Ende
  inklusive Detailfeldern, 50-fache Wiederholungen ohne Doppel-Timer, Specials
  nach dem Stoppen, Vollbild mit Escape, 1280×800, 390×844, 844×390, 360×640,
  0 Konsolenfehler; dazu die beiden älteren Prüfläufe (41 und 15 Prüfungen) auf
  2.0.0 gezogen, beide grün. Bei 844×390 endet das Feld 2 px unter der
  Fensterhöhe (bestehende Rundung der Bühnenberechnung, nicht angefasst).
  Sicherung: `Homepage/sicherung/pimmel-2.0-2026-11-26/`.

## Einzeldatei auf Schnittstelle 2.0 (26.11.2026)

- **Beide Pimmel-Fassungen sind jetzt eine Version:**
  `Super-Pimmelchen-61-Level-Einzeldatei.html` wird aus `spimmel.html` gebaut
  (Bauskript `Documentsrbeit	mp\pimmel_einzel_bauen.py`) und hat damit
  Schnittstelle 2.0.0, dieselbe Spiellogik, dieselben 61 Level, dieselben
  Stufen 5/15/20 s, dieselben Aktionen und dieselben Fehlercodes. Diff der
  beiden Hauptskripte: nur der Asset-Lader unterscheidet sich.
- **Eingebettet statt geladen:** 19 Spielgrafiken als Data-URI, Fredoka und
  Press Start 2P als Data-URI, dazu die vier Atkinson-Schnitte; `/spiele/stil.js`,
  `/spiele/schrift.css` und `/spiele/zurueck.js` stehen jetzt als Text in der
  Datei. Kein `<link>`, keine Anfrage nach außen – auch `file://` läuft
  (gemessen: Version 2.0.0, Start, 314 Farben auf der Leinwand, 0 Fehler).
- **Vorher (Schnittstelle 1.0.0):** kein `whenReady`, kein `aktion()`, kein
  `pause`/`resume`/`stop`, `specialsTaktMs` in `einstellungen()`, weiche
  Validierung (`'7'` als Level erlaubt). Außerdem war `var(--tg-schrift)`
  nirgends definiert (die Datei band `schrift.css` nicht ein), der Text fiel
  also auf die Browser-Schrift zurück; jetzt stehen die Regeln samt Schriften
  in der Datei, `getComputedStyle(body).fontFamily` ist in beiden Fassungen
  gleich.
- **Entfallen:** der alte Querformat-Helfer der Einzeldatei (eigenes
  `.game-area`-Flex-Layout unter 560 px Höhe) und das Vorladen der Schriften.
  Beides war an das ältere Gerüst gebunden; die Einzeldatei nutzt jetzt
  dasselbe responsive Layout wie die Referenz, damit sich die Fassungen nicht
  unterschiedlich verhalten.
- **Unverändert:** gemeinsame Speicherschlüssel `superPimmelchenStufe` und
  `superPimmelchenHighscore` (bekannte Ausnahme), Startbildschirm, Touch,
  Vollbild, Highscore, Dateiname und Katalogeintrag.
- **Geprüft:** beide Fassungen einzeln mit demselben 2.0-Prüfsatz –
  `spimmel.html` 120 Prüfungen grün, Einzeldatei 125 grün (5 zusätzliche zur
  Eigenständigkeit), je 0 rot; die Einzeldatei dabei aus einem leeren Ordner
  ausgeliefert (keine Anfrage außer der Seite selbst). Direktvergleich über
  21 Punkte (Schnittstellenflächen, `whenReady`, `einstellungen()`, `zustand()`,
  21 Fehlerfälle, `start`, `pause`, `resume`, alle Aktionen, `stop`,
  Ereignisabfolge, Speicherschlüssel, Konsolenfehler): alle gleich.
  Sicherung vorher: `Homepage/sicherung/pimmel-einzeldatei-2026-11-26/`.


## Pong auf Schnittstelle 2.0 und drei Spielwelten (27.11.2026)

- **`spiele/pong/pong.html` erfüllt jetzt `SPIELE-SCHNITTSTELLE.md` 2.0**
  (`version` 2.0.0, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, eingefrorenes Schnittstellenobjekt). Die frühere
  `/api/pong`- und `?room&id`-Logik steckt nicht mehr im Spiel; es liest keine
  Raumkennung und ruft selbst kein `/api/` auf. Die Ereignisse `pong:bereit`,
  `pong:ende`, `pong:pausiert` und `pong:weiter` tragen die Daten aus dem
  Standard; `zustand()` liefert Kopien inklusive `richtung`, `level` und
  `extras`, `start()` antwortet mit den übernommenen Werten.
- **Eigener Startbildschirm:** große Vorschau im aktuellen Stil, Grafikstil
  Normal/Mädchen/Buben, Modus Computer/Zwei Personen/Online, die drei
  Bot-Stufen Leicht/Mittel/Schwer, ein hervorgehobener Startknopf und ein
  eingebautes Regelblatt. Direktstart zeigt die Stilwahl; kommt der Stil von
  außen (`start({stil})` oder Connector), ist sie verborgen und hat Vorrang.
  Keine doppelte Stilwahl, keine externen CDNs.
- **Drei eigenständige Spielwelten statt Farbwechsel:** Normal ist ein
  klassischer grün-goldener Tisch mit Netz, Rahmen und dezenten Lichtspuren;
  Mädchen ist eine dunkle Aubergine-/Rosé-Welt mit Herzkulisse, Medaillon,
  Rosenranken und passend gezeichneten Schlägern; Buben ist eine
  anthrazit-neongelbe Sport-Arena mit Raster, harten Kanten und
  Kohlefaser-/Stahl-Details. Ball und Schläger bleiben in allen drei Welten
  kontrastreich sichtbar; die Startseite übernimmt den gewählten Stil sofort.
- **Lokale Modi:** Einzelspieler gegen den Computer und Zwei Personen an einem
  Gerät bleiben getrennt wählbar. Pfeiltasten bzw. A/D, Touch in der eigenen
  Bildschirmhälfte, Pause/Weiter, Neustart, Startseite, Vollbild mit Escape
  und die Ergebniskarte sind vorhanden. Die drei lokalen Bot-Stufen nutzen
  dieselben Tempo-/Fehlerwerte wie der Server-Bot (250/350/480 px/s); die
  Stufe Schwer sagt den Ballweg zusätzlich voraus. Gemessen bewegte sich der
  Bot-Schläger bei gleicher Abtastung mit 12,5 / 17,5 / 24 px je Schritt –
  die Unterschiede sind im Spiel spürbar, nicht nur beschriftet.
- **Online über die Connector-Brücke:** `spiele/pong-bruecke.js` ist die
  einzige Netzwerkstelle. Sie holt `/api/pong`, schiebt den Serverstand über
  `aktion("stand", game)` ins Spiel und sendet Schlägerbewegungen und
  Absichten (create/join/ready/start/reset) zurück. Tisch, Einladung, Beitritt,
  Bereitschaft, Host-Start, Sieger und Neustart bleiben beim Connector; das
  Spiel zeigt Lobby, Verbindungsfehler und Ergebnis als eigene Karte. Die
  Brücke liest die zentrale Connector-Stilwahl (`TGStil`/`tg-stil`) und
  übergibt sie beim Öffnen; alle drei Stile kamen im Rahmen an.
- **Connector:** `Pong` steht in `SPIEL_API_NAMEN`; die drei Pong-Öffnungen
  übergeben `online`; beide `connector.html` (GitHub- und Documents-Ablage)
  sind byte-gleich. Die Brücke liegt in beiden Ablagen.
- **Geprüft:** `go test -run 'TestPong|TestBotPong' ./...` grün. Chromium direkt
  über `127.0.0.1:8850`: alle drei Stile und alle drei Bot-Stufen, Start/Pause/
  Weiter/Neustart/Spielende (Duell 7:6), Tastatur und Touch für beide Spieler,
  Vollbild an/aus per Knopf und Escape, API-Fehlerfälle, Kopien von
  `zustand()`, 0 Konsolenfehler. Größen 1280×800 (Feld 441×661), 1920×1080
  (627×941), 390×844 (372×558), 360×640 (292×438), 320×568 (244×366) und
  844×390 (173×259): kein Seiten- oder Startbildschirm-Scrollen, keine
  Überlappung. **Echte Online-Partie mit zwei getrennten Browser-Sitzungen**
  über den laufenden Go-Connector: Host eröffnet, Gast tritt über „Mitspielen“
  bei, beide „Bereit“, Host startet, Server führt den Ball, Endstand 7:0,
  beide sehen das Ergebnis, „Neue Partie“ setzt zurück, zweiter Start läuft;
  Reload des Gasts kam mit derselben Kennung und `du=1` in die laufende Partie
  zurück. Die lokale Simulation wurde nicht als Online-Nachweis verwendet.
  Dabei gefunden und behoben: Der Endstand zeigte zunächst die alte Lobby
  statt „Neue Partie“; der Connector-Stil wurde anfangs nicht an Pong
  weitergegeben.
- **Sicherung:** `arbeit/sicherung/pong-2026-11-27/` (alte `pong.html`,
  `pong.go`, `bot_pong.go`, Tests, `connector.html`,
  `ENTWICKLUNGSSTAND.md`, `SHA256.txt`).
- **Offen:** kein technischer Blocker. Push und Deployment wurden nicht
  durchgeführt; der Online-Nachweis lief gegen den lokalen Connector, nicht
  gegen eine veröffentlichte Instanz.


## Doodle Jump – Reparatur, Startseite, drei Welten und Schnittstelle 2.0 (27.11.2026)

- **Alte Fehler und Ursachen:** Die Nachgenerierung erzeugte neue Plattformen,
  fügte sie aber nicht in `plattformen` ein (`plattformen.push(p)` fehlte).
  Dadurch endete die Kette nach den Startbrettern; der Spieler hing bei
  14/34/68 m fest. Die alte Fassung hatte außerdem keine eigene Startseite,
  keine Pause, kein Vollbild, keine Schnittstelle 2.0 und nur den alten
  Rekordschlüssel `doodle-rekord`.
- **Spielkern repariert:** `plattformen.push(p)` in `nachfuellen()`; die Kette
  hängt jetzt am höheren von Bildschirmrand und Spielerposition, damit auch
  Feder- und Goldsprünge Anschluss behalten. Sprung −10,8, Gravitation 0,40
  (Höhe 146 px), größter neuer Abstand 92 px; Landung nur beim Fallen,
  Kamera folgt weich nach oben, Absturz unter dem Bild beendet zuverlässig.
- **Startseite:** eigene Startseite mit Normal/Mädchen/Buben, Vorschau,
  Rekord, Tastatur-/Touchhinweis, Regeln und Startknopf. Die Wahl liegt in
  `doodlejump-stil`; ein externer Stil (`DoodleJump.start({stil})`) hat
  Vorrang, blendet die Kachel aus und wird nicht lokal gespeichert.
- **Drei Welten:** Normal = grün-goldene Kreidewelt mit gezeichneten Figuren,
  Hügeln, Kreidestrichen und Partikeln; Mädchen = Zuckerwolken mit Sonne,
  Wolken, Macarons/Lollis und eigener Figur; Buben = Neon-Nacht mit Mond,
  Skyline, Stahlplatten, Energieplatten und eigener Figur. Keine CDNs,
  Grafiken vollständig im Spiel.
- **Wichtig für die Stilwahl:** `stil.js` setzt beim `DOMContentLoaded` seinen
  zentralen Wert und überschrieb zunächst die Spielwahl. `stilNachziehen()`
  setzt danach die eigene Welt erneut, ohne die lokale Wahl zu ändern.
- **Regeln-Dialog:** Öffnen pausiert; Schließen setzt nur dann fort, wenn
  wirklich aus dem laufenden Spiel geöffnet wurde. Escape schließt den Dialog
  auch bei fokussiertem Schließen-Knopf.
- **Schnittstelle 2.0:** `window.DoodleJump` mit `version:"2.0.0"`,
  `bereit`, `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()`, `aktion()`,
  Ereignissen `doodlejump:bereit|ende|pausiert|weiter`; Antworten sind Kopien,
  das API-Objekt ist eingefroren. `start(null)`/`start(undefined)` gelten wie
  fehlend; falscher Typ liefert `stil-muss-text-sein` (im Standard nicht
  eigener Code, daher hier dokumentiert). Unbekannter Stil wird wie `normal`
  behandelt.
- **Geprüft (Chromium, echter lokaler Server):** Direkter Start über HTTP und
  `file:///…/doodlejump.html` ohne Konsolenfehler. Größen: 1280×800 Feld
  449×674, 1920×1080 636×954, 390×844 378×567, 320×568 283×424 (Kopf 75 px),
  844×390 176×264; jeweils kein Seiten-Scrollen, Startseite und Spielfeld
  getrennt sichtbar. Drei Stile im laufenden Spiel umgeschaltet: Canvas-
  Durchschnitt Normal `[13,46,35]`, Mädchen `[198,228,236]`, Buben
  `[19,25,34]`, `data-stil` jeweils passend, keine Fehler.
- **Game Over/Neustart:** Bei 27 m endete die Partie, Karte „Vorbei“, Meldung
  „Punkte: 27 · Höhe: 27 m“, Ereignis `doodlejump:ende`
  `{grund:"verloren",punkte:27,level:1,tick:159}`, Rekord und
  `localStorage["doodle-rekord"]="27"`. „Nochmal“ startete mit Tick 21
  (nach 350 ms), `performance.getEntriesByType("navigation").length` blieb 1;
  kein Neuladen. Pause/Weiter, Regeln öffnen/schließen, Startseite und
  erneuter Start geprüft.
- **Mehrminten-Test:** Ein Bot spielte **180 s** ohne Ausnahme, ohne Absturz
  und ohne Konsolenfehler; er erreichte **329 m**, **Stufe 3** und **4 Extras**
  und blieb danach wegen seiner einfachen Zielwahl hängen. Ein anderer
  180-s-Lauf blieb bei 66 m, ein früherer 120-s-Lauf erreichte 846 m. Damit
  ist belegt, dass die Mechanik über Minuten läuft; ein durchgehender,
  immer weiter steigender Hochlauf eines echten Spielers ist damit noch
  nicht bewiesen.
- **Connector:** `DoodleJump` in beiden `SPIEL_API_NAMEN`; Kachel und
  Einzelspieler-Start öffnen das Spiel als Solo-Rahmen. Mit `TGStil` Buben
  geöffnet: Frame `stil:"buben"`, `data-stil:"buben"`, `stilBlock.hidden:true`,
  Startknopf → `phase:"laeuft"`, keine Fehler. Keine doppelte Stilwahl.
- **Dateien:** `spiele/doodlejump/doodlejump.html` in beiden Ablagen
  byte-gleich (1783 Zeilen, SHA-256 `80f2c2aa…`); die vier
  `connector.html`-Kopien sind byte-gleich. Sicherung:
  `arbeit/sicherung/doodlejump-2026-11-27/`. Kein anderes Spiel geändert.
- **Offen:** längerer menschlicher Hochlauf und Extras/Feder/Propeller/Schild
  im Spielverlauf nicht einzeln nachgewiesen; Push und Deployment wurden
  nicht ausgeführt. Die Projektregel „nichts committen“ bleibt eingehalten.


## Solitär – deckende Karten und sichtbare Auswahl (27.11.2026)

- **Ursache der Transparenz:** In der Grund-CSS standen `.karte.verdeckt`
  (`opacity:.52`), `.karte.bedeckt` (`opacity:.8`), `.geist` (`opacity:.9`) und
  `.waste-rest` (`opacity:.55`). Die modernen `.bahn`-Regeln hoben die meisten
  Karten zwar schon auf `opacity:1`, aber die Grundwerte wirkten weiter auf
  Drag-Geist, Ablage-Rest und Karten außerhalb der `.bahn`. Außerdem waren
  Vorder- und Rückseiten nur über Farbverläufe mit transparenten Stopfen
  gefüllt; eine harte undurchsichtige `background-color` fehlte in der Basis.
- **Deckende Karten:** `.karte` und `.karte.hinten` haben jetzt zusätzlich eine
  deckende `background-color`; `verdeckt`, `bedeckt`, `geist` und `waste-rest`
  stehen auf `opacity:1`. Die vorhandenen Stilwelten behalten ihre Farben und
  Muster. Gemessen in Klondike, Spider, FreeCell, Pyramid und TriPeaks:
  29/55/52/30/30 Karten, jeweils `opacity:1` und deckende
  `background-color` (Alpha 1); in Normal, Mädchen und Buben keine Ausnahme.
- **Auswahl:** Ein eigener, nach allen Stilregeln eingefügter CSS-Block zeichnet
  einen 3 px breiten, innen liegenden Rahmen plus 2/5-px-Ring und setzt die Karte
  auf `z-index:4`; der Übergang läuft in 120 ms (bei `prefers-reduced-motion`
  ohne Übergang). Die Karte bleibt an ihrem Platz.
- **Nachtrag nach Browservergleich (1280×800/390×844):** Die Karten selbst sind
  deckend; Sicherung und aktueller Stand sind ohne Auswahl pixelgleich. Sichtbar
  durchscheinend war die Tischfläche **unter der ausgewählten Karte**, weil der
  vorherige Auswahlstil sie um 7 px anhob und einen Schatten mit
  `rgba(0,0,0,.68)` darüberlegte. Beim ausgewählten 7♥ lagen die Pixel unter der
  Karte vorher bei RGB 80/83/51 (Tisch + Schatten), nachher bei 15/59/45
  (Tisch). Versatz und Schlagschatten sind entfernt; Rahmen und Ring bleiben.
  Farben: Normal `#b98a4c`, Mädchen `#b02a5b`, Buben `#1c8f86` – passend, aber
  deutlich. Bei überlappenden Folgen werden alle Karten ab der gewählten Karte
  markiert und angehoben.
- **Auswahlverhalten:** `Shell.brettKlick()` schreibt die Auswahl nicht mehr
  vorab auf die angeklickte Karte. Die `waehlen()`-Pfade in Klondike, Spider,
  FreeCell und TriPeaks lassen bei einer ungültigen Karte die bisherige Auswahl
  stehen und erklären das im Hinweis. Erneutes Antippen derselben Karte hebt
  die Auswahl auf; ein erfolgreicher Zug löscht sie weiterhin. Geprüft:
  Auswahl, Wechsel, Aufheben, ungültiges Ziel (Nachziehstapel), verdeckte Karte
  in Klondike/Spider, bedeckte Karte in Pyramid, nicht passende freie Karte in
  TriPeaks, gültiger Zug (Auswahl weg, Zug gezählt), Drag-and-drop.
- **Überlappende Karten:** In Klondike eine offene Folge aufgebaut und die
  untere Karte gewählt: zwei `.karte.gewaehlt` mit `outline:3px solid` und
  `transform:none`, beide über den Nachbarn (`z-index:4`).
- **Geprüft (Chromium, echter lokaler HTTP-Server):** Direktstart über die
  sichtbare Klondike-Kachel, 1280×800 und 1920×1080; Handy 390×844 mit
  Touch-Tap und 320×568, jeweils ohne Querscrollen. Alle fünf Varianten
  startbar, keine Spielkonsolenfehler; `window.Solitaer.version` bleibt
  `2.0.0`.
- **Connector:** Über `openGame('/spiele/kartenspiele/solitaer/solitaer.html')`
  im Connector-Rahmen geöffnet; `Solitaer` 2.0.0 erkannt, Klondike gestartet,
  Karte ausgewählt und markiert. Der lokale statische Server liefert keine
  Connector-API (`404`/`501` beim Host), das Spiel selbst blieb fehlerfrei.
- **Dateien/Sicherung:** Beide Solitärkopien sind byte-gleich
  (`solitaer.html` SHA-256 `05c054d71ec5355a7c966239f0998209e1e014f40e65594bc72735afa5ca3506`;
  geänderte Module `shell.js`, `klondike.js`, `spider.js`, `freecell.js`,
  `tripeaks.js` ebenfalls gleich). Ausgangssicherung:
  `arbeit/sicherung/solitaer-2026-11-27-karten-vorher/`; zusätzlich liegt die
  alte `ENTWICKLUNGSSTAND.vor.md` dort.
- **Offen/Projektregel:** Die Projektregel in `AGENTS.md` sagt „nichts
  committen“. Der Auftrag verlangt einen Commit erst nach erfolgreichen Tests;
  dieser Widerspruch wurde zugunsten der Projektregel aufgelöst. Es wurde
  **kein Commit, kein Push und kein Deployment** ausgeführt. Andere Spiele
  wurden nicht geändert.
## Malen – eigenständiges Spiel mit drei Stilen und gemeinsamem Malen (27.11.2026)

- **Ausgangslage:** Die alte `spiele/malen/malen.html` war nur über den Connector
  sinnvoll zu starten. Die Leinwand war quadratisch (1200 × 1200), der Server
  klemmte y bei 1200 ab – bei einer A4-Seite fehlte damit das untere Fünftel.
  Es gab keinen eigenen Startbildschirm, keine lokale Speicherung, kein
  Undo/Redo und keinen PNG-Export. Die drei Stile färbten im Wesentlichen
  dieselbe Oberfläche um.
- **Eigenständigkeit:** Die Seite ist jetzt eine vollständige Spielseite nach
  `SPIELE-SCHNITTSTELLE.md` 2.0. Sie ruft selbst **kein** `/api/` auf, liest
  keine Raum- oder Kennungsdaten aus der Adresse und startet per
  `file:///…/malen.html` ohne Homepage und ohne Connector. Der Einzelmodus
  braucht keine Netzverbindung.
- **API 2.0:** `window.Malen` bietet `version`, `bereit`, `whenReady`, `start`,
  `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und
  `aktion`; Events sind `malen:bereit`, `malen:strich`, `malen:leeren`,
  `malen:verlassen`, `malen:pausiert` und `malen:weiter`. `start({stil})`
  übernimmt nur den Stil, `start({modus:"gemeinsam"})` ohne `online` antwortet
  mit `online-fehlt`, `start({online:{room,id,…}})` startet den geteilten
  Modus. Ein übergebener Stil hat Vorrang und blendet die Stilwahl dauerhaft
  aus; der Direktstart zeigt sie.
- **A4 und Server:** Die Leinwand ist 1200 × 1697 Punkte (Seitenverhältnis
  1 : √2), der Server klemmt y jetzt bei `malSize*√2` (1697) statt 1200.
  Gemessen im Connector-Test: ein Strich bis unten endet bei
  `y = 1578,209992…`, nicht mehr bei 1200.
- **Drei eigenständige Stile:**
  - **Normal/Atelier:** warme Papierfläche, Holztöne, Werkzeugleiste wie ein
    Maltisch, ruhige Typografie.
  - **Mädchen/Papierwerkstatt:** rosé Papier mit Punktraster, Washi-Tape an
    den Ecken, weiche Karten und runde Werkzeuge.
  - **Buben/Neon-Labor:** dunkle Fläche mit Raster und Leuchtkanten,
    Clip-Path-Ecken, Cyan/Acid-Akzente.
  Die Leinwand bleibt in allen Stilen weiß; die Werkzeuge liegen außerhalb
  der Zeichenfläche. Gemessen: Normal `rgb(239,233,221)`, Mädchen
  `rgb(251,231,241)`, Buben `rgb(13,23,36)`; die Stilwahl bleibt je Browser
  unter `malen-stil` gespeichert.
- **Einzelmodus:** Startbildschirm mit Modus- und Stilwahl, freies Zeichnen
  mit Maus und Touch, Pinselgrößen 2–40, zwölf Farben plus Farbwähler,
  Radierer, Undo/Redo (bis 30 Schritte), Speichern/Laden unter
  `localStorage["malen-bild"]` (Version 1, Zeitstempel, Striche), PNG-Export,
  Löschen mit Sicherheitsabfrage, Zoom/Pan/Pinch, Vollbild, Pause und Hilfe.
  Die Zeichenfläche passt sich an den freien Platz an: 1280 × 800 →
  Leinwand 542 × 767, 390 × 844 → 272 × 384, 320 × 568 → 132 × 186; kein
  Querscrollen.
- **Gemeinsam malen:** Der Connector bleibt der Vermittler. Er öffnet die
  saubere Adresse `/spiele/malen/malen.html?v=2`, übergibt Raum, Kennung, Name
  und Besitzerrolle nur über `start({online:…})`, sendet Striche über
  `malen:strich` und Leeren über `malen:leeren`, schiebt den Stand mit
  `aktion("stand")` hinein und zeigt Verbindungsstatus sowie Spielerchips.
  Eine Warteschlange sendet nach einem Abriss nach; der Server nimmt einen
  Strich mit gleicher `clientId` nur einmal an. Der Ersteller darf leeren,
  andere erhalten 403 mit Hinweis.
- **Reconnect-Fehler behoben:** `nachWiederverbindung()` schloss den Rahmen,
  wenn der Server für das Spiel keinen „aktiv“-Status meldete. Malen hat
  keinen Partiestatus; die Leinwand lebt im Raum weiter. Für
  `framePartie.gameId === "malen"` kehrt die Funktion jetzt vor dem Schließen
  zurück. Vorher blieb nach einem kurzen Netzausfall `Malen` undefiniert und
  der Offline-Strich kam nie an.
- **Geprüft, Direktstart (`node temp/malen-pruefen.js`): 44 von 44.** Maus und
  Touch, Pinselgrößen und Farben, Radierer, Undo/Redo, Speichern/Laden, PNG
  (54.033 B), alle drei Stile, Löschdialog, 1280 × 800, 390 × 844 und
  320 × 568 ohne Querscrollen, keine Seitenfehler und **keine `/api/`-Rufe**
  im Spiel.
- **Geprüft, Connector mit zwei unabhängigen Browser-Sitzungen
  (`node temp/malen-connector-pruefen.js`): 21 von 21.** Beide Sitzungen im
  Raum `TG-HALLE`, getrennte Kennungen, getrennte lokale Stile, Striche in
  beide Richtungen, A4-Punkt bei y 1578, doppelter `clientId` nur einmal
  (`erst: 1, zweit: 0`), Offline-Anzeige „Getrennt“, nach dem Wiederverbinden
  automatisch wieder verbunden, der offline gezeichnete Strich kommt an
  (B 4 → 5), Ersteller leert beide Flächen auf 0, B bleibt nach dem Verlassen
  des Hosts bedienbar, „Beenden“ setzt den Rahmen auf `about:blank`, keine
  Seitenfehler.
- **Vollbild:** im echten Chromium (headless, Nutzergeste) geprüft:
  `document.fullscreenElement` und `TGSpiel.vollbild.ist()` sind an, nach
  Escape sind beide aus, Beschriftung wechselt zurück auf „Vollbild“.
- **Go:** `gofmt` und `go vet ./...` in beiden Connector-Ordnern 0.
  `go test ./...` im lokalen Connector: **ok, 209,587 s** (Protokoll
  `arbeit/temp/malen-go-test.log`). Die drei Fehler in `connector-online`
  (`TestBotDominoStufen` 198:201, `TestBotPongUeberDieRoute`,
  `TestZehnTausendHTTP`) sind nicht Malen-bezogen und blieben unverändert.
- **Dateien:** `spiele/malen/malen.html` (beide Ablagen byte-gleich,
  2.388 Zeilen, 101.325 B, md5 `64195bca1caf7ac86e0d901680736cd3`),
  `spiele/connector/malen.go` und `connector-online/malen.go`
  (byte-gleich, md5 `96bc618f8ee293269f3f7531562bfdb7`), die vier
  `connector.html`-Kopien (byte-gleich, md5
  `c25987ca6f27e407db5d4d4542ff82f3`). Sicherung:
  `arbeit/sicherung/malen-2026-11-27-vorher/`.
- **Nicht geprüft:** echtes Touch-Gerät (nur Playwright-Touch), Connector auf
  einem echten Handy, Einladung/Beitritt über die Connector-Oberfläche
  (Raumverwaltung unverändert; getestet wurde der Beitritt zweier Sitzungen
  zum bestehenden Raum), Admin-Neuzuweisung nach Host-Verlassen, eine
  vollständige menschliche Malrunde, optische Bewertung per Bildschirmfoto.
  Die laufenden lokalen Connector-Programme halten ihre EXE-Dateien; ein
  Neubau der verteilten EXE war deshalb nicht möglich. Quelltext, Seite und
  Spiel sind gespiegelt, die laufenden Programme müssen für den neuen Server
  neu gebaut und gestartet werden.
- **Projektregel:** Kein Commit, kein Push und kein Deployment ausgeführt.
  Andere Spiele wurden nicht geändert. Temporäre Dateien liegen nur unter
  `C:\Users\DarkP\Documents\arbeit\temp`; die bereits vorhandenen
  untracked `spiele/connector/_shots/` und `spiele/connector/log` wurden
  nicht angefasst.
## Scherzshow: Startseite, drei Stile und Bots (27.11.2026)

- **Eigenständige Spielseite:** `spiele/quizshow/quizshow.html` ist jetzt eine
  vollständige Seite mit Startbildschirm, Spielbrett, Pause und Regelblatt.
  Die alte Fassung hatte nur die Online-Seite (`/api/quiz`); direkt im Browser
  ließ sie sich nicht starten. Das Spiel lädt `quizshow.css`,
  `quizshow-fragen.js` (243 Fragen) und `quizshow.js`; ein `fetch` auf
  `/api/` gibt es in der Spielseite nicht. Der Namensraum ist `Scherzshow`
  mit `version` 2.0.0, `bereit`, `whenReady`, `start`, `einstellungen`,
  `zustand`, `startbildschirm`, `stop`, `pause`, `resume` und `aktion`.
- **Startseite:** Titel „SCHERZSHOW“, Moduswahl (Tempo/Punkte), Stilwahl,
  Besetzung (0–3 Computer), Schwierigkeit (Leicht/Mittel/Schwer), Kategorie,
  5/10/15 Fragen, Startknopf und eine kurze Regelzeile mit eigenem
  Regelblatt. Bei extern übergebenem Stil (`start({stil})`, Connector) ist
  die Stilwahl ausgeblendet; der externe Stil hat Vorrang.
- **Drei Stile, nicht nur Farben:** Normal/Klassisch ist eine dunkle
  Gold-Bühne (Akzent `#e7c46a`, Radius 18/12 px), Mädchen eine helle
  Rosé-Bühne (Akzent `#d6336c`, Radius 28/18 px), Buben eine fast schwarze
  Neon-Bühne (Akzent `#b7ff3c`, Radius 3/0 px). Gemessen im Chromium:
  `--stage` ist in allen drei Fällen ein anderer Verlauf; zusätzlich ändern
  sich Kartenform, Knöpfe, Typografie, Host-Gesicht und Antwortflächen.
  Die Wahl liegt unter `scherzshowStil`; `TGStil` wird nur gelesen.
- **Modi und Bots:** Tempo (100/75/50/25 nach Reihenfolge, falsch −25) und
  Punkte (richtig +100, falsch −25) sind erhalten. Bots leicht/mittel/schwer
  antworten mit 44/69/88 % Trefferquote und eigenen Wartezeiten; sie kennen
  die richtige Antwort nicht aus der Spielerwahl. Gemessen mit je drei Bots
  und drei Fragen: Leicht 4/9 richtig, Mittel 5/9, Schwer 9/9; die
  Antwortzeiten lagen bei Leicht 5,7–6,3 s, Mittel 3,1–5,7 s, Schwer
  1,4–3,2 s.
- **Connector-Brücke:** `Scherzshow` steht in `SPIEL_API_NAMEN`;
  `quizshowBrueckeAn()` schiebt den Serverstand mit `aktion("stand")` hinein
  und hört auf `scherzshow:antwort`, `:weiter`, `:start`, `:bereit`,
  `:beitreten` und `:neu`. Der Connector fragt `/api/quiz` im 1-s-Takt ab;
  `quizshowTaktStoppen()` räumt beim Leeren des Rahmens auf. Der Connector
  übergibt nur den Stil und die Online-Kennung, keine Regeln oder Startseite.
- **Geprüft, Direktstart (`node temp/quizshow-*.cjs`):** Start ohne
  Connector, alle drei Stile, beide Modi, 0–3 Bots, alle drei
  Schwierigkeiten, vollständige Runden bis „ende“, „Noch eine Show“ und
  „Zum Start“, Pause/Resume, Tastatur A–D und Enter, Touch-Tap, 1280×800,
  390×844, 360×640 und 320×568; kein Querscrollen, keine JavaScript-Fehler.
  Bei 320×568 liegt die letzte Antwort (unten 499 px) vor der Fußzeile
  (531 px), nicht mehr darüber; die Startseite ist am Handy 390×844 752 px hoch.
- **Geprüft, Connector mit zwei echten Sitzungen:** lokaler Go-Connector auf
  Port 8770, Raum `TG-HALLE`, zwei getrennte Browser-Kontexte mit eigenen
  Kennungen; `create`/`join` je 200, beide bereit, Start, zwei Fragen,
  gegenseitige Antworten, Auflösung, Ende. Host-Stil Mädchen, Gast-Stil
  Buben; beide Iframes zeigten den jeweils eigenen Stil und keine
  Stilwahl. Der Connector-Takt hielt den Serverstand aktuell; die
  abschließende Endanzeige erreichte den zweiten Client einen Takt später
  (≤ 1 s). Keine Seitenfehler.
- **Dateien:** neu `spiele/quizshow/quizshow.css`, `quizshow.js` und
  `quizshow.html`; `quizshow-fragen.js` bleibt die erzeugte Fragenkopie;
  `spiele/connector/connector.html` und `connector-online/connector.html`
  wurden byte-gleich ergänzt. Beide Ablagen sind gespiegelt. Sicherung:
  `C:\Users\DarkP\Documents\arbeit\sicherung\quizshow-umbau-2026-11-27\`.
- **Nicht geprüft:** echtes Touch-Gerät (nur Playwright-Touch), ein
  veröffentlichter Render-/Pages-Stand, eine echte Einladung über die
  Connector-Oberfläche (der Test trat dem bestehenden Raum direkt bei) und
  eine optische Bewertung per Bildschirmfoto. Kein Commit, kein Push und
  kein Deployment ausgeführt; andere Spiele wurden nicht geändert.

## Spider-Solitär: flüssige Züge und vollständig deckende Karten (29.11.2026)

- **Ursachen:** Der Einzelklick wartete 240 ms auf einen möglichen Doppelklick –
  jede Auswahl fühlte sich verzögert an. Jede Auswahl baute außerdem das ganze
  Brett mit 55 Karten neu auf. Bei jedem Zug wurden alle Karten zweimal
  vermessen. Die Spaltenbreite wurde vor dem Einhängen ins DOM gemessen und war
  deshalb immer 0, sodass alle Abstände mit dem Ersatzwert 72 px rechneten.
  Der Zieh-Geist hängt am `body`, außerhalb von `.bahn`; dort fehlte die
  deckende Kartenfläche (`background-color: transparent`).
- **Klick:** Der 240-ms-Timer ist entfernt. Der erste Klick wählt sofort, der
  zweite Klick bzw. `dblclick` macht weiterhin den Doppelklick (genau ein Zug).
  Gemessen: **248 ms → 8 ms** bis zur sichtbaren Auswahl (Desktop), 5,5 ms am
  Handy; spätere Klicks 0,2–2,1 ms.
- **DOM:** Auswahl und Ziele werden nur noch als Klassen umgeschaltet
  (`markiere`), ohne Neuaufbau: **0 ChildList-Änderungen, 55 Karten bleiben**.
  Spider verwendet seine Kartenelemente über `Map` weiter; Züge verschieben
  nur Knoten, Positionen und Höhen. Nur neue oder aufgedeckte Karten entstehen.
  Es werden nur die tatsächlich bewegten Karten vor dem Zug vermessen.
- **Spaltenbreite:** Erst Spalten einhängen, dann messen und die gemessene
  Breite an alle zehn Spalten geben. Damit stimmen die Abstände auch am Handy.
- **Messung unter 6-facher CPU-Drosselung, 20 Züge:** vorher 17 lange Aufgaben
  (54–101 ms, größter Frame-Abstand 133 ms), nachher **0 lange Aufgaben**,
  größter Frame-Abstand **33 ms**, 92 Frames. Ein Zug selbst dauert 1,6 ms.
  Animationen laufen als Transform auf dem Compositor; ein Klick während der
  Animation wählt sofort weiter. Keine Netzwerkzugriffe im Solo-Spiel (`[]`).
- **Deckkraft:** Vorder- und Rückseiten in allen drei Stilen geprüft:
  `background-color` voll deckend (Alpha 1), `opacity: 1`, `filter: none`;
  Pseudoelemente nur als Rahmen ohne Flächenfüllung. Der Zieh-Geist übernimmt
  die berechneten Farben der Originalkarte und ist damit ebenfalls deckend
  (gemessen `rgb(255, 253, 247)`, Opazität 1). Die Karten-CSS nutzt getrennte
  `background-color` und `background-image`; `.verdeckt`, `.bedeckt`,
  `.geist` und `.waste-rest` haben keine Teiltransparenz mehr.
- **Geprüft:** Desktop 1280×900 und Handy 390×844/320×568, alle drei Stile,
  acht Klickzüge, 20-Zug-Stresstest, Touch-Auswahl und Touch-Ziehen, Undo,
  Nachlegen (55 → 65 Karten), Doppelklick (ein Zug), dazu Klondike und
  FreeCell als Smoke-Test. Kein Querscrollen (rechts 379 px bei 390 px,
  309 px bei 320 px), keine Konsolenfehler.
- **Dateien:** `spiele/kartenspiele/solitaer/js/{spider,shell,karten,tableau}.js`
  und `solitaer.html` (Kartenflächen/Auswahl). Sicherung:
  `C:\Users\DarkP\Documents\arbeit\sicherung\solitaer-2026-11-29-performance\`.

## Scherzshow: Startseite mit Solo und Online (29.11.2026)

- **Spielart-Wahl:** Die Startseite hat jetzt oben „Alleine“ und „Online“.
  Solo ist vorgewählt, sobald kein Connector da ist; Online ist ohne
  Connector gesperrt und erklärt das. Solo zeigt Modus, Besetzung (0–3 Bots,
  vorgewählt 1), Schwierigkeit, Kategorie, Fragen und die drei Grafikstile;
  Online blendet die Bot-Felder aus und zeigt den Raumstatus.
- **Startseite im Connector:** Der Connector rief beim Laden `start({online})`
  und schob `{game:null}` hinein – die Seite verschwand dadurch sofort in
  „Warte auf die Bühne“. Jetzt bleibt die Startseite stehen, solange keine
  Show läuft; ein laufendes Spiel übernimmt sie nur, wenn „Online“ gewählt ist.
- **Solo ohne Server:** Ein im Connector gestartetes Solo setzt `lokalSolo`,
  sendet keine `scherzshow:*`-Ereignisse und ignoriert eintreffende
  Serverstände; erst die Wahl „Online“ gibt die Verbindung wieder frei. Ohne
  Connector war Solo schon immer lokal – `quizshow.js` enthält keinen
  `fetch`-Aufruf.
- **Geprüft (29.11.2026):** `file://`-Direktstart ohne Connector, Startseite
  sichtbar, Online gesperrt, 1 Bot vorgewählt, drei Stile, alle drei Stufen
  (Bot antwortete selbst nach 8,1 s / 3,5 s / 1,6 s und traf), komplette
  Runde mit 3 Fragen (300 Punkte, Ende, Sieger), **0 Netzwerkzugriffe**.
  Connector-Kontext simuliert: Startseite bleibt, Solo sendet **0** Ereignisse
  und wird von einem Serverstand nicht übernommen. Echte Online-Runde mit
  zwei Chromium-Kontexten über den lokalen Go-Connector (Port 8799): gleiche
  Frage in beiden, zwei Runden, Punkte 75 / −50, Ende in beiden, Neuladen
  und Wiederverbindung mit beiden Spielern. Handy 390×844: kein
  Querscrollen, Startknopf bei y 749 vollständig sichtbar; 320×568: vier
  Antworten enden bei 523 px. Keine Konsolenfehler.
- **Dateien:** `spiele/quizshow/quizshow.{html,js,css}`; Katalog
  `fragen.json` unverändert. Sicherung:
  `C:\Users\DarkP\Documents\arbeit\sicherung\quizshow-2026-11-29-startseite\`.

## Scherzshow: 403 Fragen, kuratierte Antworten und zwölf Kategorien (29.11.2026)

- **Katalog:** Der Altbestand bleibt vollständig erhalten: 243 alte Fragen, davon
  eine nicht ausgeliefert (die Altfrage, die Sex mit einer 12-Jährigen
  suggeriert). 200 neue Fragen wurden geschrieben, 39 wörtliche Doppelungen
  gegen den Altbestand verworfen (die alte Fassung gewann), 161 übernommen.
  Ergebnis: **403 Fragen in zwölf Kategorien** – die acht alten plus
  „Verrückte Fakten“ (45), „Tierisch daneben“ (30), „Unglaubliche Welt“ (30)
  und „Frech & zweideutig“ (20); Denkfallen wuchsen um 21 auf 34, Scherzfragen
  um 15 auf 55. Kein Fragetext ist doppelt, jede Frage hat vier verschiedene
  Antworten, eine Auflösung und eine Stufe 1–3.
- **Kuratierte Antworten:** Neue Fragen tragen `antwort` und `falsch` (drei
  Distraktoren). `quizshow.js` nimmt sie in `antwortenFuer()`, der Go-Server in
  `quizOptionen()`; nur der Altbestand ergänzt seine Optionen weiter aus dem
  Antwortpool. `QuizFrage.Falsch` überlebt `quizFrageNormal`, `quizBankPruefen`
  lehnt leere, doppelte und die richtige Antwort als Distraktor ab.
- **Auswahl:** `frageWaehlen()` mischt den Pool und wechselt die Kategorie,
  solange Alternativen da sind – keine zwei Fragen derselben Kategorie direkt
  hintereinander. Innerhalb einer Runde wiederholt sich keine Frage.
- **Regeln und Startseite:** Der Regeltext behauptet nicht mehr, es gebe keine
  Wissensfragen, und nennt die zwölf Kategorien und die Stufen. Die
  Kategorieauswahl wird aus dem Katalog gefüllt, die drei Stile, Bots, Pause,
  Neustart und die 2.0-Schnittstelle bleiben unverändert.
- **Geprüft (Chromium/Playwright, 29.11.):** Direktstart und Startknopf, alle
  drei Stile (verschiedene `--stage`-Verläufe, Stilwahl bei externem Stil
  ausgeblendet), neun Fehlercodes der Schnittstelle, vollständige Runde mit
  zwei Bots und fünf Fragen (keine Wiederholung, keine Kategorie doppelt
  direkt hintereinander), richtige Antwort +100, falsche −25, Tempo-Modus,
  Auflösungsmarkierung, Rangliste, Neustart, Pause/Fortsetzen, 1280×800 und
  390×844 ohne Querscrollen; keine Konsolen- oder Seitenfehler. `node --check`
  für `quizshow.js`; `go test -run TestQuiz` in `connector` grün, inklusive
  neuem `TestQuizKuratierteAntworten`.
- **Go-Suite (29.11.2026):** Der Hänger war `TestBotArschlochUeberDieRoute`.
  Seit `61bc95a` startet kein Bot mehr die nächste Runde; der Test wartete 240 s
  auf Runde 2, ohne `action=next` zu senden, und `go test` puffert die Ausgabe –
  daher sah es wie ein Hänger aus. Der Test drückt jetzt selbst „Nächste
  Runde“: **63,2 s** statt 240 s. `go test ./... -timeout 480s` endet nach
  **177 s** (connector) bzw. **217 s** (connector-online) mit **exit 1**. Die
  sieben Fehler sind vorbestehend und unabhängig von der Scherzshow:
  doodlejump fehlt in Testtabellen und Raum-Erkennung, menschaerger-Zug 400,
  Spieleverwaltung 61 statt 71, nur 56 Bot-Spiele gelesen, pig ohne
  `/api/pig`, spielFeld 60 statt 61. Der Connector-Bridge-Test mit zwei
  Browsern stammt vom 27.11. und wurde nach dem Katalogumbau nicht wiederholt.
  Render ist geprüft; ein echtes Touch-Gerät stand nicht zur Verfügung.
- **Dateien:** `spiele/quizshow/{quizshow.html,quizshow.js,quizshow.css,
  fragen.json,quizshow-fragen.js}`, `spiele/connector/quizfragen.go`,
  `spiele/connector/quiz_test.go` und die gleichen Dateien in
  `spiele/connector-online/`. Sicherung:
  `C:\Users\DarkP\Documents\arbeit\sicherung\quizshow-2026-11-29\`.

## UNO – Startseite, drei Kartenstile, Bots und Schnittstelle 2.0 (28.11.2026)

- **Ausgangslage:** `spiele/kartenspiele/uno/uno.html` war die alte 1329-Zeilen-
  Fassung ohne Startseite, ohne Bots und ohne `window.Uno`; sie las Raum und
  Kennung direkt aus der Adresse und malte die Stile nur als Tönung über das
  normale Spiel. Der Server (`uno.go`, `bot_uno.go`) hatte die Mechanik bereits.
  Die Seite wurde vollständig neu gebaut, der Server um Punkte und Runden ergänzt.
- **Startseite:** eigener Arcade-Startbildschirm mit Stilvorschau, Modus
  (Gegen Bots / Am Gerät), 1–3 Bots, drei Stufen, 2–4 Spieler am Gerät,
  kurzen Regeln im Intro und einem Regeln-Dialog. Im Connector ersetzt der
  Online-Block den Modusblock: Tisch eröffnen, mitspielen, bereit, Runde
  starten, nächste Runde und „Mit Bot“ (Stufe in der UNO-Startseite).
  Bei eingebettetem Spiel ist die Stilvorschau ausgeblendet; `start({stil})`
  hat Vorrang. Keine Bot-Stufe in einer allgemeinen Connector-Einstellung.
- **Drei echte Stile:** `normal` (klassisch, kräftige Farben, weiße Ziernaht,
  Oval, große weiße Zahl), `maedchen` (Pastell-Rosa/Flieder/Mint/Pfirsich,
  Bonbon-Mitte mit Herz, gepunktete Fläche, rosa Ziernaht, Herzkartenrücken,
  eigener Verlauf im Logo) und `buben` (schwarzes Metall, rivetierte Ecken,
  Facettenkanten, Blutrot, dunkles Militärgrün, goldene Kanten, aggressive
  Symbole, Metallrücken mit rotem UNO-Siegel). Alle Karten werden als DOM/SVG
  im Spiel erzeugt; keine Referenzgrafik aus `I:\Downloads` ist eingebunden.
  Zahlen und Symbole stehen zusätzlich in beiden Ecken und bleiben durch
  große Mittenzeichen auch auf 390×844 lesbar. Rückseiten sind deckend.
- **Mechanik:** 108 Karten (0 einmal, 1–9 und drei Aktionen je zweimal,
  je vier Farbwahl/+4), sieben Handkarten, Startkarte ohne wilde Karte,
  Farb-/Wertvergleich, Aussetzen, Richtungswechsel (bei zwei Spielern wie
  Aussetzen), +2, Farbwahl, +4 mit Anfechten (alte Farbe entscheidet: vier
  Karten für den Legenden oder sechs für den Zweifler), Ziehen/Passen,
  UNO-Fenster mit zwei Strafkarten, Rundenpunkte (Zahl = Wert, Aktionen 20,
  Farbwahl/+4 = 50) und Partie bis 500. Der Server führt dieselben Regeln;
  `Runde`, `Ziel`, `MatchSieger` und `Punkte` stehen im Stand, `next` startet
  die nächste Runde für den Gastgeber. Die englischen Serverfarben
  (`red/blue/green/yellow`) werden an der Online-Grenze auf die deutschen
  Seitennamen abgebildet – vorher blieben Farbwahl und Kartenfarben online leer.
- **Bots:** drei Stufen mit unterscheidbarem Verhalten. Leicht legt zufällig
  eine passende Karte und wählt zufällig Farbe; Normal bewertet Aktionskarten,
  hält Mehrfachfarben zusammen und wählt die häufigste Farbe; Schwer legt
  Aussetzen/+2/+4 bevorzugt, wenn der Nächste knapp ist, hält Wertepaare
  zusammen, wählt die stärkste Farbe und zweifelt +4 mit 35 % an. Bots rufen
  UNO stufenabhängig (60/85/100 %) und ziehen nach einer unpassenden Karte.
  Der Server-Bot nutzt dieselbe Staffelung; lokale und Online-Partie teilen
  die Regeln, nicht den Zustand.
- **Schnittstelle 2.0:** `window.Uno` mit `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()`, `stand(game)` und
  `aktion(name, daten)`; Ereignisse `uno:bereit`, `uno:aktion`, `uno:ende`,
  `uno:pausiert`, `uno:weiter`. Aktionen: `start`, `pause`, `weiter`,
  `startseite`, `legen`, `ziehen`, `passen`, `uno`, `farbe`, `annehmen`,
  `anfechten`, `naechsteRunde`, `beitreten`, `bereit`, `runde`, `bot`, `neu`.
  `stand(game)` nimmt den Serverstand, normalisiert Karten und Farben und
  schaltet bei `active` selbst auf den Tisch. `zustand()` liefert Kopien.
- **Connector:** UNO-Brücke im Connector (`unoBrueckeAn`, Takt 1200 ms,
  `stand(game)`, `uno:aktion` → `gameApiAction("uno", …)`); `"Uno"` steht in
  `SPIEL_API_NAMEN`, `unoTaktStoppen()` in `rahmenLeeren()`. Der Connector
  hält nur Identität, Raum, Transport und Wiederverbindung; Startseite, Bots,
  Stile und Regeln liegen im Spiel. `connector.html` ist in beiden Ablagen
  byte-gleich (md5 `7fc0a7e5…`). Serverstand und Connector-Status nennen
  Runde, Punkte und den Gastgeber.
- **Geprüft (Chromium, lokaler statischer Server und echter Go-Connector):**
  Startseite, alle drei Stile im Spiel und in der Vorschau, Botpartie mit
  drei Bots bis Rundenende (156 Punkte), Punkteübernahme in Runde 2,
  Hotseat-Abdeckung mit drei Menschen und „Hand anzeigen“. Online mit zwei
  getrennten Browser-Kontexten: Tisch eröffnen, beitreten, bereit, Start,
  Farbe wählen (200), Karten legen/ziehen/passen, UNO rufen, Rundenende mit
  47 Punkten, Wiederverbindung nach Neuladen (`status:finished`, eigenes Blatt
  wieder da). Ein weiterer Lauf spielte 60 Züge ohne Fehler. 1280×800 und
  390×844: Startseite, Tisch, Gegnerzeile und Hand ohne Querscrollen; die
  Hand bricht am Handy in zwei Reihen um. Go: `go build` und
  `go test -run 'Uno|UNO'` grün; die bekannten fremden roten Tests
  (`TestRegisterDecktAlleSpieleAb`, `TestSpieleverwaltungPasstZuGo`) wurden
  nicht angefasst.
- **Render nach dem Push:** `https://trashygecko.onrender.com` lieferte die
  neue Seite (80.707 B, `window.Uno.version` 2.0.0) ohne Konsolenfehler;
  Start mit Stil „buben“ und sieben Handkarten. Zwei frische Browser-Kontexte
  über den veröffentlichten Connector: Raum eröffnen, beitreten, beide bereit,
  Runde starten – Host erkannt, beide sieben Karten, `phase:"spielen"`.
- **Nicht geprüft:** echtes Touch-Gerät, +4-Anfechten im Browser (nur über die
  Go-Botpartien und die gemeinsame Regelprüfung), ein vollständiger
  Mehrrundenlauf bis 500 online, GitHub Pages nach dem Push.
- **Dateien:** `spiele/kartenspiele/uno/uno.html` (1571 Zeilen, 80.707 B),
  `spiele/connector/uno.go` und `spiele/connector-online/uno.go` (Punkte,
  Runden, `next`), beide `connector.html`. Keine Referenz-PNGs übernommen.

## 28.11.2026 · Arkanoid: 50 eigene Level, Auswahl und Fortschritt

**Auftrag:** Aus den bisherigen zehn Leveln genau 50 eigenständige,
abwechslungsreiche Level machen, ohne Grafik, Extras, Kanonen oder die
bewährte Mechanik zu verlieren. Dazu eine Levelauswahl mit sichtbarem
Fortschritt, Freischaltung und lokalem Speichern; alle drei Ansichten und
PC wie Handy; zum Schluss beide Ablagen, GitHub, Render und Pages.

**Ausgangsstand:** `arkanoid.html` hatte `LEVEL_ANZAHL = 10` und zehn
`MUSTER`-Einträge, die als vier Zeilen à zehn Steine aufgebaut wurden.
Die Startseite schrieb „zehn Level“; eine Auswahl gab es nicht.
Sicherung: `arbeit/sicherung/arkanoid-2026-11-28/arkanoid.html`
(94.535 B, md5 `b920c91c835edf9f9a254394303a11e6`).

**Neu:**

- **50 Level als Daten:** `LEVELS` enthält 50 `{name, rows}`-Einträge.
  Jede Zeile ist genau 10 Zeichen; erlaubt sind `0` (leer), `1` (ein
  Treffer), `2` (zwei), `3` (drei) und `P` (Kraftstein mit garantiertem
  Extra). 1875 `1`, 101 `2`, 41 `3`, 5 `P`; 4–7 Reihen, 23–70 Steine.
  Alle 50 Namen und alle 50 Aufbauten sind verschieden (geprüft).
- **Formen statt Farbvarianten:** Treppe, Pyramide, Schachbrett, Tunnel,
  Labyrinth, Kreuz, Wabe, Pfeil, Burg, Brücke, Ring, Gitter, Bastion,
  Festung und weitere eigenständige Muster. Spätere Level kombinieren
  mehrfach brechende Steine und Kraftsteine; das Balltempo steigt mit dem
  Level weiter über die vorhandenen Schwierigkeitsstufen.
- **Levelauswahl:** Ein Knopf im Startpanel öffnet ein Raster mit allen 50
  Feldern. Offene Level sind hell, geschaffte tragen ein ✓, gesperrte sind
  gedimmt und nicht anklickbar; die Fußzeile nennt Name und Stand,
  „Level n spielen“ startet die Auswahl. Schließen per ×, Escape oder
  Klick daneben; solange das Raster offen ist, startet die Leertaste keine
  Partie. Kein zusätzliches Menü.
- **Fortschritt:** `localStorage`-Schlüssel `arkanoid-fortschritt` speichert
  `{freigeschaltet, geschafft[]}`. Nach einem Sieg wird das nächste Level
  freigeschaltet, das aktuelle als geschafft markiert und die Auswahl
  sofort aktualisiert. Geschaffte Level bleiben erneut spielbar; ein
  beschädigter oder fehlender Eintrag fällt auf Level 1 zurück.
- **Kraftstein:** `P` zeichnet eine kleine Sternmarke und lässt beim
  Zerbrechen sicher eine der vorhandenen Kapseln fallen (sonst bleibt die
  bisherige Zufallswahrscheinlichkeit der Stufe).
- **Schnittstelle:** `Arkanoid.levelListe()` liefert alle 50 Level mit
  Namen, Zeilen und Steinzahl; `einstellungen()` und `zustand()` nennen
  `levelAnzahl`, `freigeschaltet`, `geschafft` und den Levelnamen.
  `start({level})` startet weiterhin gezielt ein Level (auch für Tests);
  die sichtbare Auswahl lässt gesperrte Level nicht zu.

**Geprüft (Chromium, lokaler Server `127.0.0.1:8814`):**

- `levelListe()`: **50** Einträge; Strukturprüfung `bad: []`, Steine
  **23–70**, Zeichen nur `1/2/3/P`; alle Zeilen 10 Zeichen; keine doppelten
  Namen oder Aufbauten.
- **150 Starts** (50 Level × Normal/Mädchen/Buben): alle `ok`,
  Levelnummer, Stil und Steinzahl stimmten, kein Seiten- oder
  Konsolenfehler.
- **Echte Partie Level 1** (Stufe Leicht, automatisch gesteuerter
  Schläger): nach 120 s **0 Steine**, **1.700 Punkte**, Meldung „Level 1
  geschafft“, Fortschritt `{"freigeschaltet":2,"geschafft":[1]}` in
  `localStorage`; Laser-Extra wurde im Lauf eingesammelt und die Kanonen
  erschienen. Nach Neuladen: **1 von 50 geschafft**, Level 2 offen,
  Level 3 gesperrt; „Spiel starten“ begann Level 2 mit 28 Steinen,
  Level 1 ließ sich über die Auswahl erneut starten. Eine zweite Partie
  in Level 2 (Leicht) endete nach 105 s mit 0 Steinen und 680 Punkten;
  „Nächstes Level“ startete Level 3 „Pyramide“ mit 23 Steinen und
  Freischaltung 3.
- **Auswahl:** 50 Kacheln; auf frischem Stand 1 offen / 49 gesperrt; nach
  Fortschritt 1 geschafft (✓), 2 offen, 3 gesperrt; Escape schließt und
  gibt den Fokus zurück; Leertaste startet bei offenem Raster nicht.
- **Darstellung:** Desktop 1280×900: Raster **760×512 px**, Startpanel
  **517×441 px**, Seite ohne Überlauf; Handy 390×844: Seite genau **844 px**
  hoch, kein Querscrollen, Raster **374×802 px** mit 5 Spalten und allen
  50 Feldern, Spielfeld **367×398 px**. Atkinson Hyperlegible ist in
  Startseite und Raster aktiv. Alle drei Stile im Raster und im Spiel
  umgeschaltet; Level 50 (70 Steine, `P`) in Buben und Normal gezeichnet.

**Nicht geprüft:** nicht alle 50 Level wurden von Anfang bis Ende
durchgespielt – geprüft wurden Struktur, Startbarkeit in allen drei Stilen
und eine vollständige Partie in Level 1; Kraftstein `P` wurde im Aufbau
und in der Zeichnung geprüft, nicht bis zum Einsammeln der Kapsel
nachgespielt; kein echtes Touch-Gerät, nur 390-px-Emulation.

**Dateien:** `spiele/arkanoid/arkanoid.html`, beide Ablagen byte-gleich;
**112.124 B / 2.954 Zeilen**, md5 `40f093f524cc462884bd780e2667e8ed`,
SHA-256 `62af8f00ec6f610cbc82c39666ad9a330d8f94174f1fff9ca9e8183c18c84914`.
Sicherung des Ausgangsstands:
`arbeit/sicherung/arkanoid-2026-11-28/arkanoid.html`.

**Veröffentlicht:** Commit `df159df` auf `main` gepusht. Render und GitHub
Pages lieferten direkt danach **200** und dieselben **112.124 B**; beide
Seiten meldeten `levelAnzahl 50`, 50 Auswahlfelder (1 offen, 49 gesperrt),
Start von Level 1 mit 40 Steinen und Atkinson Hyperlegible, ohne
Konsolenfehler. Am Handy (390×844) blieb die Seite 844 px hoch und ohne
Querscrollen; Raster 374×802 px mit allen 50 Feldern.
## 28.11.2026 · Risiko: Kartenzoom und Verschieben für PC, Handy und Tablet

**Auftrag:** Die bestehende Weltkarte komfortabel vergrößern und verschieben
können, ohne die Spielmechanik oder die drei Grafikstile zu verändern.
Mausrad, Plus/Minus und Zurücksetzen am PC; Pinch-Zoom und Ein-Finger-Pan
am Handy und Tablet.

**Ausgangsstand:** Es gab bereits einen Schalter „Karte ×2“. Er setzte nur
`.karteBox.zoom #weltkarte{width:210%}` und machte den Kartenkasten
scrollbar. Damit wurden Karte und Trefferflächen über den Scrollbalken
verschoben; weitere Zoomstufen, Mausrad, Pinch oder ein echtes Verschieben
gab es nicht. Am Handy startete die Karte automatisch in dieser 210-%-Ansicht.
Sicherung: `arbeit/sicherung/risiko-zoom-2026-11-28/risiko.html`
(286.056 B, md5 `f68a2e81cb40e57133644000591f95ef`).

**Umsetzung:**

- **Ein echter SVG-Ausschnitt:** Die Karte zoomt über `viewBox` von
  `0 0 850 430` bis maximal 400 %. Dadurch skalieren Gebietsgrenzen,
  Küsten, Namen, Armeekreise und Truppenzahlen gemeinsam; die
  Klickerkennung bleibt die native SVG-Trefferfläche und funktioniert bei
  jedem Ausschnitt.
- **PC:** Mausrad über der Karte zoomt stufenlos um den Mauszeiger. Die
  Schaltflächen **−**, **1×** und **+** stehen oben rechts; **1×** ist der
  Rücksetzer. Mit gedrückter linker Maustaste lässt sich die vergrößerte
  Karte ziehen. Der Ausschnitt wird an allen vier Weltkanten begrenzt,
  sodass keine leere Fläche oder unerreichbarer Kartenrest entsteht.
- **Handy/Tablet:** Zwei-Finger-Pinch zoomt um die Mitte der Finger;
  ein Finger verschiebt die vergrößerte Karte. Ein Ziehen oder Pinch
  setzt für 450 ms eine Klicksperre, damit daraus kein Gebietsklick,
  keine Armeebewegung und kein Angriff wird. Ein kurzer Tipp wählt
  weiterhin normal ein Gebiet. Fingertipps werden beim Loslassen
  ausgewertet, weil Chromium nach einem Pinch oder Pan keinen nativen
  `click` mehr liefert; der native Klick wird danach unterdrückt, damit
  nicht zwei Armeen gesetzt werden.
- **Bedienung:** `touch-action:none` und `overscroll-behavior:contain`
  verhindern, dass der Browser die Kartengeste als Seiten-Scroll oder
  Seiten-Zoom übernimmt. Die Zoomleiste liegt außerhalb der SVG-Fläche
  und bleibt erreichbar; die Seitenleiste wird nicht überdeckt.
- **Kompatibilität:** `Risiko.zoom(true)` öffnet weiterhin die große
  Karte (am Handy automatisch 200 %), `Risiko.zoom(false)` setzt auf
  1× zurück. Die Spielmechanik, Phasen, Karten, Kontinente, Armeen und
  Ereignisse wurden nicht angefasst.

**Geprüft (Chromium, lokaler Server `127.0.0.1:8815`):**

- **PC 1280×900:** Karte **802×406 px** in einem **812×416 px** großen
  Kasten, Ausgangs-`viewBox` `0 0 850 430`; Mausrad um 320 Einheiten
  ergab **167 %** (`viewBox 170.299 85.896 509.401 257.697`), **+** ergab
  150 %, viermal **+** exakt **400 %**. Ziehen verschob den Ausschnitt
  auf der x-Achse von `170.299` auf `246.519`; **1×** setzte auf
  `0 0 850 430` zurück. Klick auf Alaska wählte „Alaska“; Ziehen über der
  Karte änderte die Auswahl nicht. Kein Querscrollen.
- **Handy 390×844:** Karte **354×179 px** im **364×189 px** Kasten.
  Automatischer Start bei **200 %**; **1×** setzte zurück. Pinch von
  100 auf 200 px ergab wieder **200 %**. Ein-Finger-Pan verschob den
  Ausschnitt von `212.500 107.500` horizontal auf `278.531 107.500`; die Auswahl
  blieb „Nichts gewählt“. Ein Tipp auf Ostafrika wählte bei 200 %
  „Ostafrika“, ein Tipp auf West-USA bei 1× „West-USA“. Nach einem Pan
  wählte ein Tipp Ostafrika ebenfalls; ein Tipp auf ein eigenes Gebiet
  setzte genau eine Armee (Vorrat 39 → 38, Armeen 3 → 4). Nach einem
  Pinch wählte ein Tipp Ostafrika, ohne dass die Geste selbst etwas
  auswählte. Kein Querscrollen (`scrollWidth = clientWidth = 390`).
- **Tablet 768×1024:** Karte **720×364 px**; Pinch von 100 auf 200 px
  ergab **200 %**, Ein-Finger-Pan verschob den Ausschnitt; kein
  Querscrollen, keine Fehler.
- **Kleine Ansicht 320×568:** Karte **284×144 px**, Zoomleiste mit
  Schaltflächen **40×38 px** (Rücksetzer 44×38) passt vollständig,
  `scrollWidth = clientWidth = 320`.
- **Alle drei Stile:** `normal`, `maedchen` und `buben` bei 1280×900 und
  390×844 gestartet und gezoomt; Karte, Zoomleiste und Trefferflächen
  blieben funktionsfähig, keine Konsolen- oder Seitenfehler.
- **Sicherheit der Gesten:** Pinch und Pan hinterließen keine Auswahl;
  nach einem Pan blieb die zuvor gewählte Auswahl unverändert. Die
  Kartenklicks laufen weiterhin über `klickGebiet`; die Spielregeln
  wurden nicht verändert.

**Nicht geprüft:** ein physisches Touch-Gerät (Pinch über CDP-Touch-
Ereignisse emuliert), eine echte Online-Partie über den Connector und
alle 47 Gebiete bei jeder Zoomstufe einzeln. Die vorhandene Spielmechanik
wurde nicht durchgespielt; geändert wurde ausschließlich Darstellung und
Eingabe der Karte.

**Dateien:** `spiele/brettspiele/risiko/risiko.html`, beide Ablagen
byte-gleich; **295.896 B / 3.385 Zeilen**, md5
`5da15542183e571d5da286b3c26f0c90`, SHA-256
`9ba6990a7870e6b5fe5cdabff059e141eaf148c208d828bc4febce47eeef5eba`.

## 28.11.2026 · Mühle: Startseite, drei Brettwelten und Schnittstelle 2.0

**Gewählt:** `spiele/brettspiele/muehle/muehle.html` – als nächstes noch nicht
vollständig migriertes Spiel (Mahjong bleibt ausgelassen). Die Seite wurde
neu geschrieben (rund 1.800 Zeilen), der Server blieb im Aufbau gleich.

**Was neu ist**
- **Startbildschirm** mit Modus (gegen den Computer / zwei am Gerät), drei
  Bot-Stufen (Leicht, Normal, Schwer), Stilwahl **vor** dem Start und einem
  großen Startknopf; kein Erklärkasten, nur eine Zeile „So geht's“ und die
  Regeln als Blatt.
- **Drei echte Brettwelten:** *Normal* Kupfer/Gold auf grünem Filz mit
  Holzrahmen, *Mädchen* rosa/lila Herzfiguren auf Perlenschnur mit
  Herzkranz, *Buben* Stahlplatte mit Hexfiguren, Gefahrenstreifen und
  rotem Glühen. Die Figuren sind Kreis, Herz und Sechseck – nicht nur
  andere Farben; Lesbarkeit vor Optik.
- **Drei Bots** mit echtem Mühle-Wissen: Leicht wählt zufällig unter den
  besten zwei Zügen, Normal rechnet zwei Züge tief mit kleiner Streuung,
  Schwer vier Züge tief mit 320-ms-Frist. Alle drei setzen, schlagen,
  ziehen und springen mit drei Steinen.
- **Lokales Zweierspiel** und **Online über Connector 2.0** (Brücke im
  Connector, Aktionen `setzen/schlagen/ziehen`, Stand über `aktion("stand")`).
  Die Seite läuft ohne Connector; `window.Muehle` ist Version **2.0.0**,
  eingefroren, mit `whenReady`, `start/pause/resume/stop/neu/stand/regeln/stil`.

**Behobene Fehler**
- Ein Schlag in der **Setzphase** beendete die Partie vorzeitig, sobald der
  Gegner nur noch zwei Steine **auf dem Brett** hatte – die Steine in der
  Hand zählten nicht. Jetzt endet die Partie erst in der Zugphase
  (`phase == "ziehen"`), gleiches gilt für den Server (`muehle.go`,
  `bot_muehle.go`) und die Bot-Bewertung.
- Der Bot kannte das **Springen mit drei Steinen** nicht und erklärte sich
  sonst für bewegungsunfähig; `simZuege` erzeugt jetzt alle freien Ziele.
- Die Wurzelsuche hielt die Denkfrist nicht ein (bis 1,26 s); sie bricht
  jetzt nach der Frist ab, längste gemessene Antwort **886 ms**.

**Gemessen (Chromium, echter lokaler Server)**
- **API:** alle Fehlerfälle korrekt (`konfiguration-muss-objekt-sein`,
  `unbekanntes-feld`, `stufe-muss-text-sein`, `unbekannte-stufe`,
  `unbekannter-modus`, `spiel-laeuft-nicht`, `unbekannte-aktion`,
  `daten-muessen-objekt-sein`); `pause/resume/stop` doppelt aufrufbar.
- **Mühle/Schlagen:** nach neun Setzzügen Mühle auf 0-1-2, Schlag auf 11
  entfernt den blauen Stein (4 → 3), Zug wechselt; unerlaubter Schlag
  (`index 99`) wird mit `aktion-nicht-erlaubt` abgewiesen.
- **Ganze lokale Partie:** 54 Halbzüge, Setz- und Zugphase, Mühlen und
  Springen, Ende als Remis (dreimal dieselbe Stellung), Neustart leer,
  0 Konsolenfehler.
- **Bot-Stufen (je 4 Partien, gleicher menschlicher Gegner):** Leicht
  3 Siege Mensch / 1 Sieg Bot, Normal 2 Siege / 2 Remis, Schwer 1 Sieg Bot
  / 3 Remis und **keine Niederlage** – die Stufen unterscheiden sich.
- **Maße:** PC 1280×800 Brett **592 px** (Unterkante 713, Knöpfe 788,
  Seite 1280×800); Tablet 768×1024 **734 px**; Handy 390×844 **368 px**
  (Seite genau 844, kein Scrollen); 320×568 **298 px**; Querformat 844×390
  **293 px** mit Spielerkarten links. Überall `scrollWidth` = Fensterbreite,
  keine abgeschnittenen Felder.
- **Drei Stile** je gestartet und gespielt: Figuren `rgb(193,120,79)` /
  `rgb(255,111,168)` (Herz) / `rgb(201,32,44)` (Sechseck), Linien
  `#d9548f` bzw. `#9aa3ad`; Startseite und Spiel je ohne Fehler.
- **Online (echter Connector, frisch gebaut, Port 8799):** Kachel „Mühle“
  → „Gegen Computer“, Seite lädt mit `online: true`, Namen vom Server,
  Klick auf Punkt 0 setzt den Stein, der Server antwortet (1 : 1), keine
  Konsolenfehler.
- **Go:** `go vet ./...` sauber und `go test -run Muehle` grün in
  `spiele/connector` und `spiele/connector-online`; Connector-Binaries neu
  gebaut (Windows/Linux).

**Veröffentlichung**
- Beide Ablagen byte-gleich für `muehle.html`, beide `connector.html`,
  `muehle.go` und `bot_muehle.go`; Commit `c7b647c`, Push auf `main`.
- GitHub Pages liefert **67.751 B** (neue Seite), Version 2.0.0, Start und
  Buben-Partie live geprüft, 0 Fehler. Render brauchte diesmal rund
  20 Minuten und liefert jetzt ebenfalls **67.751 B**: Version 2.0.0,
  Startbildschirm, Mädchen-Partie gestartet, Brett **592 px**, Seite
  1280×800, 0 Fehler.
- Das GitHub-Binary `trashygecko-connector.exe` ließ sich nicht ersetzen,
  weil dort ein laufender Connector die Datei sperrt (Render baut ohnehin
  aus dem Quelltext).

**Nicht geprüft:** eine Online-Partie mit zwei echten Spielern (nur gegen
den Server-Bot) und ein physisches Handy.

**Als Nächstes:** `spiele/brettspiele/dame/dame.html` – noch ohne
2.0-Brücke und Startbildschirm.

## 28.11.2026 · Dame: Startseite, drei Brettwelten und Schnittstelle 2.0

**Gewählt:** `spiele/brettspiele/dame/dame.html` – das nächste noch nicht
vollständig migrierte Spiel (Mahjong bleibt ausgelassen). Die Seite wurde
vollständig neu geschrieben (rund 1.450 Zeilen), der Go-Server behielt seine
Aktionen. Vorher gesichert:
`sicherung/2026-11-28-dame/dame.html` (nicht mehr vorhanden) (29.629 B, md5
`49441b1c9647907016c4376db7be1ae4`, beide Ablagen).

**Was neu ist**
- **Startbildschirm** mit Modus (gegen den Computer / zwei am Gerät), drei
  Bot-Stufen (Leicht, Normal, Schwer), Stilwahl **vor** dem Start und einem
  großen Startknopf; darunter nur eine Zeile „So geht's“ und das Regelblatt.
- **Drei echte Brettwelten:** *Normal* grüner Filz mit Gold und Kupfer,
  *Mädchen* rosa/lila Felder mit Herzfiguren und Perlenschmuck, *Buben*
  schwarze Stahlplatte mit blutroten Figuren und Gefahrenkante. Figuren,
  Feldfarben, Rahmen und Knöpfe unterscheiden sich, nicht nur der Hintergrund.
- **Drei Bots mit Dame-Wissen:** Leicht spielt mit 40 % Zufall und Tiefe 1,
  Normal rechnet Tiefe 2, Schwer Tiefe 4 mit Zeitfrist. Alle nutzen dieselben
  Regeln wie der Mensch (Schlagen, Ketten, Dame, Umwandlung).
- **Lokales Zweierspiel** an einem Gerät und **Online über Connector 2.0**.
  `window.Dame` ist Version **2.0.0**, eingefroren, mit `whenReady`,
  `start/einstellungen/zustand/startbildschirm/stop/pause/resume/aktion`,
  Ereignissen `dame:bereit|ende|pausiert|weiter|zug|neu` und
  `aktion("stand",{spiel})` für den Connector. Die Seite ruft kein `/api/`
  auf und liest `room`/`id` nicht aus der Adresse.

**Behobene Fehler**
- Alle Figuren sahen gleich aus: das Spiel schrieb die Klasse `figur blue`,
  das CSS erwartet `figur blau`; jetzt sauber auf `rot`/`blau` abgebildet.
- Das Ende-Blatt zeigte „Pause“ und leeren Text, weil `blattAuf` ohne
  `titel/text` aufgerufen wurde; die Parameter sind ergänzt.
- Die Startseite überlappte bei 320 px (Grid-Zeilen schrumpften auf 79 px);
  `grid-auto-rows:max-content` und das Ausblenden der Beschreibung unter
  380 px beheben das.
- Ein laufender Online-Zug wurde vom Sekundenstand überschrieben, wenn nur
  die Auswahl gleich blieb; der Stand vergleicht jetzt Brett und Zugrecht und
  lässt die Auswahl stehen.
- **Server-Kettenprüfung:** `validateDameBoard` prüfte nur Einzelsprünge und
  hätte den vollständigen Kettenzug des Clients abgelehnt. `dame.go` erzeugt
  jetzt per DFS alle legalen Züge (Schritte, Sprünge, Ketten, Rückwärtsschlag,
  Dame, Umwandlung beendet die Kette) und vergleicht das Ergebnisbrett.
  Regressionstests lokal (`dame_kette_test.go`): Doppelschlag gültig, halber
  Kettenzug und erfundener Schlag ungültig, Rückwärtsschlag, einfacher Zug und
  Umwandlung gültig.

**Gemessen (Chromium, echter lokaler Server)**
- **API:** `konfiguration-muss-objekt-sein`, `unbekanntes-feld` (mit
  `feld:'foo'`), `unbekannte-stufe`, `unbekannter-modus`,
  `spiel-laeuft-nicht`, `unbekannte-aktion`, `daten-muessen-objekt-sein`;
  `pause/resume/stop` doppelt aufrufbar, 0 Konsolenfehler.
- **Ganze lokale Partie:** 47 Züge, 3 Ketten, 14 Schlagzwang-Situationen,
  Rot gewinnt 7:0; Neustart 12:12 mit `tick 0`.
- **Regeln einzeln:** Schlagzwang blockiert den falschen Stein
  (`auswahl null`, Hinweis „Schlagzwang! …“), Rückwärtsschlag erlaubt,
  Kette setzt `kette` und wechselt erst nach dem letzten Sprung, Dame fliegt
  und schlägt über Distanz, Umwandlung macht Dame und beendet den Zug.
- **Bot-Stufen:** je gestartet, ein roter Zug gespielt, Blau antwortet in
  allen drei Stufen, `tick` 1 → 2, keine Fehler; Pause hält den Bot an,
  `resume` gibt ihn frei, `dame:pausiert/weiter` feuern mit `tick`, `stop()`
  zeigt die Startseite.
- **Drei Stile** bei 1280, 390 und 320 px gestartet; Figuren-, Feld- und
  Rahmenfarben unterscheiden sich, 0 Konsolenfehler.
- **Maße:** 1280×800 Brett **594 px** (Seite 1280×800); 390×844 Brett
  **370 px** (Seite 390×844); 320×568 Brett **300 px**; Startseite passt bei
  320 (Ende 556/568), 360 und 390 px.
- **Online mit zwei echten Clients (frischer Connector, Port 8904):** Kachel
  „Dame“ → „Online spielen“, zweiter Rahmen „Mitspielen“, beide Bretter
  `online:true`, 12:12, Rot zieht 40→33, Server `current:"blue"`, beide
  Rahmen zeigen Blau am Zug; Blau antwortet 17→24, Server und beide Rahmen
  wieder Rot; 0 Konsolenfehler, 0 Seitenfehler.
- **Go:** `go vet ./...` sauber, `go test -run Dame` grün in
  `spiele/connector` und `spiele/connector-online`; beide Connector-Binaries
  neu gebaut.

**Veröffentlichung**
- Beide Ablagen byte-gleich für `dame.html`, beide `connector.html`,
  `dame.go` und `main.go`; Doku in `ENTWICKLUNGSSTAND.md` und
  `SPIELE-SCHNITTSTELLE.md`. Commit und Push auf `main`; GitHub Pages und
  Render liefern die neue Seite (Version 2.0.0, Startseite und Partie
  geprüft).

**Nicht geprüft:** eine Schlagkette in einer echten Online-Partie (die
Serverprüfung ist per Go-Test abgedeckt), ein physisches Handy.

## 28.11.2026 · Schach: Startseite, drei Brettwelten und Schnittstelle 2.0

**Gewählt:** `spiele/brettspiele/schach/schach.html` – das nächste noch nicht
vollständig migrierte Spiel (Mahjong bleibt ausgelassen). Die Seite wurde neu
geschrieben (rund 1.190 Zeilen); Rochade, En passant, Umwandlung, Schach und
Patt stammen aus der alten Engine und wurden übernommen. Vorher gesichert:
`sicherung/2026-11-28-schach/schach.html` (nicht mehr vorhanden) (31.248 B, md5
`3a0ce56cae7f098df95d1b77d3c863ca`, beide Ablagen).

**Was neu ist**
- **Startbildschirm** mit Modus (gegen den Computer / zwei am Gerät), drei
  Stufen, Stilwahl **vor** dem Start und großem Startknopf; darunter eine
  Zeile „So geht's“ und das Regelblatt. Kein Erklärkasten.
- **Drei echte Brettwelten:** *Normal* grüner Filz mit Gold und Elfenbein,
  *Mädchen* rosa/lila mit Herzakzent auf jeder Figur, *Buben* schwarze
  Stahlplatte mit sechseckigen Figuren, Blutrot und Acid-Grün. Figurenform,
  Felder, Rahmen und Knöpfe unterscheiden sich, nicht nur die Fläche.
- **Drei Bots mit Schach-Wissen:** Leicht Tiefe 1 mit 40 % Zufall, Normal
  Tiefe 2, Schwer Tiefe 3 mit 900-ms-Frist; Bewertung aus Material und
  Figurenstellung, Alpha-Beta, Schlagzüge zuerst. Alle ziehen über dieselben
  Regeln wie der Mensch.
- **Lokales Zweierspiel** und **Online über Connector 2.0**. `window.Schach`
  ist Version **2.0.0**, eingefroren, mit `whenReady`,
  `start/einstellungen/zustand/startbildschirm/stop/pause/resume/aktion`,
  Ereignissen `schach:bereit|ende|pausiert|weiter|zug|neu` und
  `aktion("stand",{spiel})`. Die Seite ruft kein `/api/` auf und liest
  `room`/`id` nicht aus der Adresse.
- **Online-Brücke** in beiden `connector.html`: `Schach` in
  `SPIEL_API_NAMEN`, `refreshSchach` mit „Zum Spiel“, Takt nur bei offenem
  Schach-Rahmen; das Spiel meldet `schach:zug {from,to,promotion}` und
  `schach:neu`, der Connector antwortet mit `start({stil,online})` und
  `aktion("stand")`.

**Gemessen (Chromium, echter lokaler Server)**
- **API:** `unbekanntes-feld`, `unbekannter-modus`, `unbekannte-stufe`,
  `unbekannte-aktion`, `aktion-nicht-erlaubt` bei Feld 99; `pause` doppelt,
  `stop` zeigt die Startseite; 0 Konsolenfehler.
- **Regeln:** 20 legale Züge in der Grundstellung; Rochade zieht König und
  Turm, En passant entfernt den geschlagenen Bauern, Umwandlung in Springer
  über das Blatt (4 Optionen) beendet den Zug; Fool's Mate (`f3 e5 g4 Qh4`)
  meldet **SCHACHMATT! Schwarz gewinnt!**, Ende-Blatt und `schach:ende`;
  „Neue Partie“ setzt auf 16:16, `tick 0`.
- **Zufallspartie:** 80 Halbzüge ohne einen Zug, der das Zugrecht nicht
  wechselt (0 illegal), danach neu gestartet.
- **Bot-Stufen:** je sechs menschliche Züge, jede Stufe antwortet, `tick` 12,
  keine Fehler; Pause hält an, `resume` gibt frei, `stop` räumt auf.
- **Drei Stile** bei 1280 px: Feld `rgb(201,180,137)` / `rgb(255,246,250)` /
  `rgb(43,50,58)`, Buben-Figuren mit Sechseck-Clip; 0 Fehler.
- **Maße:** 1280×800 Brett **528 px**, Seite 1280×800; 768×1024 Brett
  **540 px**; 390×844 Brett **304 px**, Seite 390×844; 320×568 Brett
  **224 px**, Seite 320×568; Startseite endet bei 320 px nach **449 px**.
- **Online mit zwei echten Clients (frischer Connector, Port 8907):**
  „Online spielen“ + „Mitspielen“, beide Rahmen `online:true`, 16:16,
  Weiß `e4` → Server `turn:"b"`, Schwarz `e5` → beide wieder Weiß; Fool's
  Mate in vier Zügen endet auf beiden Seiten mit Ende-Blatt, Server
  `status:"finished"`, `winner:"b"`; „Neue Partie“ startet auf beiden Rahmen
  `tick 0`; 0 Konsolenfehler.
- **Go:** `go build` in beiden Connector-Ordnern (connector-Binary war durch
  einen laufenden Prozess gesperrt, daher als `…-schach.exe` gebaut),
  `go vet ./...` sauber, `go test -run Schach ./...` in beiden Ordnern grün
  (72 s bzw. 11 s).

**Veröffentlichung**
- Beide Ablagen byte-gleich für `schach.html`, beide `connector.html` und die
  Doku; Commit und Push auf `main`; GitHub Pages und Render liefern die neue
  Seite (Version 2.0.0, 64 Felder, lokale Partie ohne Fehler; auf Render
  zusätzlich eine echte Online-Partie mit `e4`/`e5`).

**Nicht geprüft:** ein physisches Handy und eine Online-Partie mit Umwandlung
oder Rochade (Brett und Regeln sind lokal und im Go-Server getestet).

**Als Nächstes:** `spiele/brettspiele/go/go.html` – noch ohne 2.0-Brücke und
Startbildschirm.

## 28.11.2026 · Go: Startseite, drei Brettwelten und Schnittstelle 2.0

**Gewählt:** `spiele/brettspiele/go/go.html` – das nächste noch nicht
vollständig migrierte Spiel nach Schach (Mahjong bleibt ausgelassen). Die alte
Seite (22.355 B) wurde vorher gesichert: `sicherung/2026-11-28-go/go.html` (nicht mehr vorhanden)
(md5 `e83696eee84d790218e9177fc1cc1a58`, beide Ablagen). Die neue Seite hat
rund 872 Zeilen und 37,7 KB.

**Was neu ist**
- **Startbildschirm** mit Spielart (Computer / zwei am Gerät), drei Stufen,
  Stilwahl **vor** dem Start und großem Startknopf; kein Erklärkasten, nur eine
  Zeile Regelhinweis und ein kleiner Regelknopf.
- **Drei echte Brettwelten:** *Normal* Kaya-Holz mit Goldrand, *Mädchen*
  zartes Rosé mit lila Sternpunkten und Herzen auf den schwarzen Steinen,
  *Buben* schwarze Stahlplatte mit Cyan-Linien, roten und stählernen Steinen.
  Fläche, Linien, Steine, Karten und Knöpfe ändern sich, nicht nur der
  Hintergrund.
- **Drei Bots mit Go-Wissen:** Leicht bewertet Schlagen/Freiheiten mit viel
  Zufall, Normal heuristisch (Schlagen, Atari, eigene Luft, Mitte, Augen
  vermeiden), Schwer prüft zusätzlich die beste Gegnerantwort auf die zehn
  stärksten Züge. Der Server-Bot bleibt unverändert und wird weiter geprüft.
- **Lokales Zweierspiel**, Zug zurück (im Bot-Modus beide Halbzüge), Passen,
  Neustart und Regelblatt.
- **Schnittstelle `window.Go` 2.0.0**, eingefroren: `whenReady`, `start`,
  `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume`,
  `aktion`; Ereignisse `go:bereit|ende|pausiert|weiter|zug|pass|neu`.
  Kein `/api/`-Aufruf, kein `room`/`id` aus der Adresse.
- **Connector-Brücke** in beiden `connector.html`: `Go` in
  `SPIEL_API_NAMEN`, `refreshGo` mit „Zum Spiel“, Takt nur bei offenem
  Go-Rahmen; das Spiel meldet `go:zug {r,c}`, `go:pass`, `go:neu`, der
  Connector antwortet mit `start({stil,online})` und `aktion("stand")`.

**Gemessen (Chromium, echter lokaler Server)**
- **Regeln:** Suizid verboten, Schlagen entfernt den eingeschlossenen Stein,
  Ko verhindert die sofortige Wiederholung, zwei Pässe werten aus
  (Grundstellung: Schwarz 0, Weiß 0 + 6,5 = 6,5, 81 neutrale Punkte).
- **API:** `unbekannter-stil`, `unbekannter-modus`, `unbekannte-stufe`,
  `unbekannte-aktion`, `unbekanntes-feld` (r=9), `pause` im Startzustand;
  `start({stil})` stellt nur die Ansicht um und lässt den Startbildschirm
  stehen; `pause`/`resume` doppelt antworten `bereits`, `stop` zeigt die
  Startseite.
- **Oberfläche:** Startknopf und Stilwahl per Klick gestartet (Mädchen,
  Bot), Ende-Blatt über „Nochmal“ geschlossen, `tick 0`, 0 Steine.
- **Bot-Stufen:** gleiche Stellung, je drei Läufe – Leicht `(2,4)`, `(7,6)`,
  `(3,2)`; Normal `(5,5)`, `(4,6)`, `(5,5)`; Schwer dreimal `(3,5)`. Die
  Go-Tests des Servers melden für Schwer 12/12 Siege gegen den Zufallsspieler,
  Leicht 0/12 gegen Mittel.
- **Maße:** Startkarte 320×568 **310×470** (endet bei 475), 390×844
  **380×476**, 768×1024 **680×607**, 1280×800 **680×607**; Spielbrett
  **302 / 372 / 546 / 546 px**, überall 81 Kreuzungen, `scrollWidth` = Fenster,
  keine Scrollbalken (1280×800 Seite genau 800 hoch).
- **Stile:** Brettfläche `rgb(217,184,120)` / `rgb(255,227,239)` /
  `rgb(20,25,29)`, jeweils eigene Linien, Steine und Karten; 0 Konsolenfehler.
- **Online mit zwei echten Clients (lokaler Connector, Port 8915):**
  Einladung + Annahme, beide Rahmen `online:true`, 81 Felder; Schwarz Mitte,
  Weiß daneben, Schwarz daneben → Server `turn:"W"`, drei Steine, beide
  Ansichten gleich; zwei Pässe → Server `finished`, `winner:"W"`,
  `scoreBlack 2`, `scoreWhite 7.5`, Ende-Blatt auf beiden Seiten; „Nochmal“
  → Server `active`, beide Rahmen leer, Ende-Blatt zu; 0 Konsolenfehler.
- **Go:** `go vet ./...` in beiden Ordnern sauber; `go test -run TestBotGo`
  connector **3,38 s**, connector-online **3,19 s**, beide grün. Der
  allgemeine Register-Test meldet weiterhin den alten, nicht angefassten
  Fehler `pig: Startseite spricht den Endpunkt /api/pig nicht an`.

**Nicht geprüft:** ein physisches Handy, eine Online-Partie mit Schlagen/Ko
(die Regeln sind lokal und im Go-Server getestet) und der Server-Bot in einer
echten Connector-Runde.

**Als Nächstes:** `spiele/brettspiele/reversi/reversi.html` – noch ohne
2.0-Brücke und Startbildschirm.

## 2026-11-28 – UNO: Karten-Layer und abgeschnittene Karten

**Ursache:** Die Karten sind reines DOM/CSS (kein PNG, kein Canvas; Symbole als
Inline-SVG), also gab es keine fehlerhaften Bilddateien. Der Bruch lag in der
Handzeile: `@media(max-width:640px)` setzte `#handReihe{flex-wrap:wrap}` und
`#handBereich{overflow:visible}`. Auf dem Handy entstanden dadurch mehrere
Kartenreihen; die drückten den Tisch zusammen, schoben die Aktionsleiste aus
dem Fenster und die unteren Reihen wurden von `#spieltisch{overflow:hidden}`
abgeschnitten. Zusätzlich verdeckte die negative Staffelung
(`margin-left` bis −30 px) die unteren Eckindizes der Nachbarkarte – das sah
wie eine lose, transparente Ebene über der Karte aus.

**Reparatur (Design und Kartengrafik unverändert):** eine einzige,
nicht umbrechende Handreihe. Negative Überlappung entfernt, stattdessen
`gap`; passt die Hand, wird sie zentriert, sonst horizontal scrollbar
(`overflow-x:auto;overflow-y:hidden`). Karten bleiben im Seitenverhältnis 5/7.
Oben 22 px Luft, damit Hover-/Fokus-Anheben (14 px) und der Fokusring nicht
abgeschnitten werden. Wächst die Hand über die Breite, scrollt die Zeile zur
neuen Karte. `appearance:none` und `isolation:isolate` an `.karte` sorgen für
sauberes Stacking in allen Browsern.

**Messwerte (Chromium, nach der Reparatur):**
- 390×844: 7 Karten 49×68 px, **1 Reihe**, Hand 388/388 px (passt genau),
  Aktionsleiste Unterkante 843 bei Fenster 844, Seite 390×844.
- 375×667: 47 px, 1 Reihe, 373/373; 360×640: 45 px (1 px Scroll);
  320×568: 40 px; 768×1024: 68 px; 1280×800: 84×118 px, Hand 1098/1098.
- 22 Karten: überall **1 Reihe**, `untenAusser:0`, `eckenAusser:0`,
  Aktionsleiste = Fenster−1, kein Seiten-Scrollen; Hand scrollt
  (z. B. 390: 1147/388).
- Alle drei Stile (Normal, Mädchen, Buben) bei 1280 und 390: 0 Layer außerhalb
  der Karte, 0 Eckindizes außerhalb, 0 Konsolenfehler; Ablagekarte
  114×160 (390) bzw. 108×151 (1280) vollständig.
- Firefox 390×844: Karte 49×68 (Verhältnis 1,40), Eckindex 8 px über der
  Unterkante, 1 Reihe, 0 Fehler.
- Gespielt/gezogen: 6, 7, 8, 9 und 10 Karten – 1 Reihe, letzte Karte nach dem
  Ziehen sichtbar, Ablage vollständig.

**Veröffentlichung:** beide Ablagen byte-gleich (`spiele/kartenspiele/uno/uno.html`),
Commit und Push auf `main`; GitHub Pages und Render geprüft.

## 2026-11-28 – Skyjo: Karten, Gegnerübersicht und Tisch neu

**Ursache des schwachen Bildes:** Die Karten waren reine Farbflächen mit einer
Zahl und dem Wort „SKYJO“; die Gegnerleiste zeigte nur 9 × 12 px große Striche
ohne Werte. Außerdem hat `stil.js` beim `DOMContentLoaded` sein eigenes
`data-stil` gesetzt und damit die Stilwahl der Seite überschrieben – nach dem
Neuladen war immer „klassisch“ aktiv. Das ist behoben: Skyjo bildet seine drei
Namen auf die zentrale Wahl ab (`normal` ↔ `klassisch`) und übernimmt sie.

**Karten (Optik, keine Regeländerung):** Jede Karte hat jetzt einen Rahmen mit
Verlauf und Goldkante, eine Papierfläche mit Wasserzeichen (◆ / ♥ / ✦),
Eckindizes oben links und gespiegelt unten rechts, große Zahl in der Mitte und
eine Rückseite mit Rautenmuster, Oval und „SKYJO“-Logo. Wertegruppen:
−2/−1 eisblau-silbern, 0 neutral, 1–4 grün, 5–8 gelb, 9–10 orange, 11–12 rot.
Klassisch = Elfenbein/Casino, Mädchen = Rosé/Lila mit Herzen, Buben = dunkles
Metall mit Neonzahlen. Aufdecken flippt kurz ein (0,36 s), die Ablage hüpft
beim Wechsel, mögliche Ziele tragen einen gestrichelten Goldring, Tastaturfokus
einen Goldrahmen; `prefers-reduced-motion` schaltet alles ab.

**Gegner:** Pro Gegner eine Karte mit Name, **Gesamtpunkten** (17 px, am Handy
15 px), Status „● am Zug“, einem 4 × 3-Raster aus echten Mini-Karten
(30/23/18 px breit, Zahlen 18/14/11 px) und der Zeile „x offen · y verdeckt“.
Verdeckte Karten zeigen nur das Muster, niemals einen Wert; die Rundensumme
wird während der Runde bewusst nicht angezeigt (sie enthält verdeckte Werte).
Am Handy läuft die Leiste quer und holt den Spieler am Zug automatisch ins
Bild; ein Tipp öffnet das Blatt mit allen 12 Karten (4 × 3, 320 × 302 px).

**Tisch:** Runde/Ziel/Ablage links, Stapel und Ablage in der Mitte, Aktionen
rechts; die gezogene Karte steht als eigenes Fach neben der Ablage. Eigene
Hand: 4 × 3 Karten, Kopfzeile mit Runde, offen/verdeckt und Gesamtpunkten.

**Gemessen (Chromium, alle drei Stile):**
- 1280 × 800: eigene Karten **95 × 122**, Hand 3 Reihen, Seite genau
  1280 × 800; Gegnerfeld 138 × 183, Mini 30 × 38; 7 Gegner in einer Reihe
  (Leiste 1172 px).
- 1366 × 768: 91 × 117, Seite 768; 1280 × 720: 74 × 95 (eigene Höhenregel),
  Seite 720; 1920 × 1080: **118 × 151**.
- 390 × 844: Karten **87 × 111**, Seite 390 × 844, Gegnerfeld 110 × 153,
  Mini 23 × 29; Leiste 806/384 px mit Auto-Scroll zum aktiven Spieler.
- 320 × 568: Karten 59 × 76, Feld 90 × 147, Seite **320 × 568**, kein
  Überlauf; 360 × 640: 67 × 86; Querformat 844 × 390 scrollt (617 px Inhalt).
- 2 Spieler: ein Gegnerfeld mittig (140–250 px bei 390).
- Kontraste Zahl/Fläche je Stil: schlechtester Wert **5,00 : 1**
  (Mädchen rot), bester **16,66 : 1** (Buben null), alle ≥ 5 : 1.
- Alle Ecken und Zahlen liegen innerhalb der Karte (0 Überläufer bei 12 Karten
  in jedem Stil, 390 und 1280).

**Spielbarkeit geprüft:** Aufdecken im Setup (gestrichelte Ziele), Ziehen
(gezogene Karte im Fach), Tauschen, Abwerfen + Aufdecken (10 Ziele), Rundenende
und nächste Runde, Gegner-Blatt, Endstand. Eine **komplette Partie über 3
Runden** (4 Spieler): 30 → 46 → 110 für „Du“, 5 → 38 → 56, 25 → 26 → 44,
20 → 35 → 59; Runde 1 30 Punkte, Runde 2 +16 usw. – die Summen stimmen,
Sieger Bot 2 mit 44, 144 Züge, 0 Konsolenfehler. Die Regel- und Botfunktionen
wurden nicht angefasst (Diff nur Anzeige/Elemente).

## 2026-11-28 · Reversi: Startseite, drei Brettwelten und Schnittstelle 2.0

**Ausgangslage:** `spiele/brettspiele/reversi/reversi.html` war 866 Zeilen
groß, hatte keine Startseite, keinen Bot, nur ein Design und verband sich über
alte Adressparameter (`room`/`id`) direkt mit `/api/reversi`. Die Partie lief
zwar, war aber weder über die Schnittstelle 2.0 noch über den Connector
steuerbar.

**Neu gebaut:** eine komplette Startseite mit „Gegen Computer“ und „Zwei am
Gerät“, drei Stufen (Leicht/Normal/Schwer), drei klar getrennten Brettwelten
und einem großen Startknopf. Die Stilwahl wirkt sofort auf Vorschau und Spiel;
der Connector-Stil hat im Rahmen Vorrang.

**Brett und Bedienung:** 8 × 8 als echtes Raster (kein Canvas), 64
Tastenfelder mit Rollen- und Sprechtexten, goldene Punkte für erlaubte Züge,
Markierung des letzten Zuges, Punktezähler beider Seiten, Zug-, Aussetz- und
Endmeldung. Ein Zug dreht alle eingeschlossenen Steine; wer nicht setzen kann,
setzt nach kurzer Anzeige automatisch aus; sind beide blockiert, wird
abgerechnet. „Zug zurück“ nimmt lokal den letzten Halbzug zurück (gegen den
Computer den kompletten eigenen Zug), „Neu“ beginnt frisch, „Regeln“ öffnet
ein kurzes Regelblatt.

**Drei Stile:** `normal` grün/goldenes Casino mit Goldrand auf den schwarzen
Steinen; `maedchen` zartes Rosé/Lila mit dunklen Steinen und kleinen Herzen;
`buben` Schwarz/Stahl/Dunkelrot mit Neon-Zielpunkten und rot glühenden Steinen.
Die Flächen, Steine, Zielpunkte, Knöpfe und das Startbild unterscheiden sich,
nicht nur der Hintergrund.

**Bots:** gemeinsame Regel-Engine, Stellungsmatrix (Ecken stark, X-Felder
schwach), Alpha-Beta-Suche. Leicht wählt überwiegend aus den ersten drei
Zügen und irrt zu 40 % zufällig, Normal sucht Tiefe 2, Schwer Tiefe 4; die
Bewertung gewichtet Steine, Stellungsfelder, Mobilität und im Endspiel die
Steindifferenz. Die drei Stufen wählen nachweislich unterschiedliche Züge.

**Schnittstelle 2.0:** `window.Reversi`, Version **2.0.0**, eingefroren:
`version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
`startbildschirm()`, `stop()`, `pause()`, `resume()`, `aktion(name, daten)`.
Aktionen: `feld {r,c}` (auch `move`/`play`), `pass`, `stand {spiel,hinweis}`
(nur Online), `neu`, `zurueck` (nur lokal). Ereignisse:
`reversi:bereit|zug|ende|neu|pausiert|weiter`; Online meldet `reversi:zug` und
`reversi:pass`, der Connector antwortet mit `start({stil,online:{id,name,marke}})`
und `aktion("stand",{spiel})`. Kein eigener `/api/`-Aufruf, kein `room` oder
`id` aus der Adresse; direkter Start ohne Connector funktioniert vollständig.

**Online-Brücke:** beide `connector.html` byte-gleich, `Reversi` in
`SPIEL_API_NAMEN`, `refreshReversi` mit Status und „Zum Spiel“;
`reversiSpiel/Spielstand/Warten/Zuhören/BrueckeAn/TaktStarten/Stoppen` im
1-s-Takt nur bei offenem Reversi-Rahmen. Der Server (`reversi.go`) bleibt
autoritativ: er prüft Farbe, Zugrecht, Drehen, Aussetzen, Ende und Neustart.

**Gemessen (Chromium, ohne Scrollen):** Startkarte 310 × 463 px bei 320 × 568,
380 × 487 bei 390 × 844, 680 × 602 bei 768 × 1024 und 1280 × 800; Brett 302,
372 bzw. 528 px, 64 Felder, 4 legale Startzüge. Alle drei Stile, alle drei
Bot-Stufen (je 3 Züge), Undo, Pause/Resume, vollständige Zufallspartie (60
Züge, 17 : 47), Endblatt, Neustart und Rückkehr zur Startseite geprüft; 0
Konsolenfehler. Zwei echte Online-Clients: Einladung/Annahme, Zug und
Gegenantwort synchron (4 : 1, dann 3 : 3), komplette Partie bis 41 : 23,
Endblatt auf beiden Seiten, „Nochmal“ setzt beide auf 2 : 2 zurück, 0 Fehler.
`go vet ./...` sauber, `go test -run Reversi` grün.

**Schnittstelle 2.0 vollständig:** ja. Lokale Hauptablage und
GitHub-Arbeitskopie sind byte-gleich, committet und veröffentlicht. GitHub
Pages und Render liefern dieselbe Datei (`ced91cd7f0a5c8da74064c5b8e1ecc7b`);
eine Live-Partie über den Render-Connector lief vollständig bis 35 : 29,
beide Endblätter erschienen, „Nochmal“ setzte auf 2 : 2 zurück, 0 Fehler.

**Welches Spiel ist als Nächstes noch nicht auf 2.0?** **Backgammon**
(`spiele/brettspiele/backgammon/backgammon.html`): große SVG-Brettmechanik,
aber noch ohne Startseite, ohne Bot-Stufen, mit nur einem Design und alter
Online-Anbindung. Danach folgen die übrigen Brettspiele ohne 2.0, z. B.
Halma, Domino, Gänsespiel und Labyrinth; **Mahjong bleibt ausdrücklich
unangetastet**.

## Connector: Verbindungsanzeige und Chat stabilisiert (28.11.2026)

**Ursache der falschen Leuchte:** Die gemeinsame `spiele/design.css` überschrieb
für Mädchen und Buben `#verbindung[data-zustand="ok"]` mit dem jeweiligen
Akzent (Pink bzw. Rot). Der Text kam aus der Verbindungslogik, die Farbe aus
einer zweiten, widersprechenden Regel. Verbindung ist jetzt eine eigene
semantische Farbe: Grün `#35b95f` = verbunden, Rot `#d92d3a` = getrennt;
Start/Neu bleibt der Zwischenstatus.

**Ursache der verschwindenden Smilies:** Der Chat zeichnete bei jedem
Statusabruf neu und übernahm dabei die bloße Serverliste. Eine leere oder
veraltete Antwort (Race zwischen Senden, `/api/zustand` und `/api/messages`)
konnte bereits sichtbare Zeilen entfernen. Zusätzlich fehlten `bild` und
`msgId` in der Zeichensignatur, sodass zwei Smilies derselben Minute nicht als
Änderung erkannt wurden. Der Chat führt nun einen lokalen Verlauf, führt ihn
mit jeder Serverantwort zusammen und entfernt eine bestätigte eigene Zeile
erst, wenn der Server sie tatsächlich zurückgibt. Beim Raumwechsel und nach
einem Serverneustart wird der lokale Verlauf bewusst geleert.

**Geändert:** `spiele/connector/connector.html`,
`spiele/connector-online/connector.html` (byte-gleich) und
`spiele/design.css`. Sicherung: `sicherung/2026-11-28-connector-chat/`.

**Getestet (Chromium, lokaler und Online-Connector):** alle drei Stile mit
`ok` grün und `weg` rot; drei Teilnehmer; Text und mehrere Smilies; mehrere
Nachrichten hintereinander; leerer und um die letzten Zeilen gekürzter
`/api/zustand`-Stand (Smilies blieben sichtbar); Offline-Phase mit Nachricht
eines anderen Teilnehmers und Wiederverbindung; Reload beider Teilnehmer mit
vollständiger Historie; eigene Nachricht genau einmal. 0 Konsolenfehler,
0 `pageerror`. `go vet ./...` sauber, gezielte Chat-/Zustand-/Neustarttests
grün, Online-Fassung baut. Der vollständige `go test ./...`-Lauf überschritt
das 295-s-Zeitfenster und lieferte kein Ergebnis.

## Mensch ärgere dich nicht: Online-Tisch konfigurierbar (28.11.2026)

**Ursache:** Der Connector eröffnete jede Online-Partie mit vier Sitzen und
übertrug beim Öffnen nur `anzahl=4`. Die Spielseite bekam keinen eigenen
Startbildschirm im Online-Modus; sie wartete deshalb auf vier Menschen. Eine
Einstellung für Menschenzahl oder Computer existierte weder im Connector noch
im Serverzustand.

**Geändert:** `SyncGame` speichert `menschSitze` und die sichtbare Bot-Stufe.
`create` nimmt `menschen` und `stufe` an, `config` darf nur der Gastgeber vor
dem Start ändern. `join` ist auf die vereinbarte Menschenzahl begrenzt; `start`
füllt die übrigen Sitze serverseitig mit Computern und verlangt nur noch die
vorgesehenen Menschen. `ready` und `join` erhöhen die Version, damit beide
Browser Änderungen sehen. Die Spielseite zeigt online den normalen
Startbildschirm mit einem Lobby-Bedienfeld: Gastgeber ändern Sitze, Menschen
und Stufe, Gäste sehen dieselbe Vereinbarung nur lesend. Der Connector zeigt
Menschen-/Computerzahl und startet erst, wenn alle vorgesehenen Menschen
bereit sind. Offline bleiben alle lokalen Schalter unverändert.

**Getestet:** Go-Tests für 2+2, 3+1, 4+0, Gast-Konfigurationssperre und
automatisches Bot-Füllen grün; `go vet ./...` und der Bau von
`connector-online` sauber. Zwei Browser: 2 Menschen + 2 Computer (identische
Lobby, Start, 4 Figuren, Bot-Züge bis Figuren auf dem Brett), 3 Menschen + 1
Computer und 4 Menschen ohne Computer (jeweils aktiver Stand mit 4 Sitzen).
Offline in einem Browser: 2 Menschen + 1 Bot, 3 Menschen + 2 Bots, 4 Menschen,
alle drei Stile Normal/Mädchen/Buben. Der vollständige `go test ./...`-Lauf
wurde nicht abgewartet; die gezielten Tests liefen grün.

**Veröffentlichung:** Commits `1795ad5` und `2e7233d` auf `main`; Render baute
den Dienst neu. Live lieferten `/connector`, die Spielseite und die Brücke die
neuen Fassungen. Eine Live-Partie mit zwei Browsern startete als 2 Menschen +
2 Computer mit vier Figuren und aktivem Stand.

## Backgammon auf Schnittstelle 2.0 (29.11.2026)

**Ursache:** Die alte Seite rief `/api/backgammon` selbst auf, las Raum und
Kennung aus der Adresse und hatte keinen Startbildschirm, keine lokalen Bots
und keine einheitliche API.

**Geändert:** `spiele/brettspiele/backgammon/backgammon.html` ist neu
geschrieben: Startseite mit Bot (Leicht/Normal/Schwer), zwei Personen am Gerät
und Online, drei Designkarten, großer Startknopf, SVG-Brett mit 24 Punkten,
Bar, realistischen Steinen, Ziel-/Quellmarkierungen, Würfelanimation, Pause,
Ergebnisblatt, Neustart und Zurück. Schnittstelle **2.0.0** mit
`window.Backgammon`, `whenReady`, `start`, `einstellungen`, `zustand`,
`startbildschirm`/`stop`, `pause`/`resume`, `aktion` und Ereignissen
`backgammon:bereit|wurf|zug|ende|neu|pausiert|weiter`. Aktionen: `wurf`/`roll`,
`zug`/`move`, `stand`, `neu`, `pause`, `weiter`, `zurueck`. Das Spiel ruft kein
`/api/` auf und liest nichts aus der Adresse.

Die drei Stile sind mehr als Farben: Normal grün-golden, Mädchen creme-rosa
mit rosa Steinen und Schleifen, Buben schwarz-dunkelrot-metallisch mit
Stahlraster und roten Kanten. Der Connector-Stil hat Vorrang; die Stilwahl im
Spiel ist online ausgeblendet. Die Bots nutzen alle volle legale Zugfolgen:
Leicht 55 % Zufall, Normal Stellungsbewertung, Schwer zusätzlich Risiko,
Blockade und Heimatfeld. Auf einer festen Mittelfeldstellung mit 55 legalen
Zugfolgen (500 Läufe): Leicht im Mittel −39,6 Punkte der gemeinsamen
Schwer-Bewertung (Maximum 51,2), 8,8 % riskante Blots, alle 55 Varianten;
Normal und Schwer 51,2, 0 % riskante Blots, je eine Variante. Auf 80
zufälligen Stellungen wählten Normal und Schwer in 29 Fällen unterschiedlich;
in den sechs ausgewerteten Fällen war Schwer unter derselben Bewertung besser
(z. B. 26,7 statt −37,5; 213,3 statt 156,3).

Der Connector bekam `Backgammon` in `SPIEL_API_NAMEN` und eine Brücke
(`bgBrueckeAn`, Takt 900 ms): Serverstand über `aktion("stand")` hinein,
`backgammon:wurf|zug|neu` hinaus, Statuszeile über `refreshBackgammon`.
`connector.html` ist in `spiele/connector`, `spiele/connector-online` und der
GitHub-Kopie byte-gleich. Die Go-Dateien (`backgammon.go`,
`bot_backgammon.go`) blieben unverändert.

**Getestet (Chromium, statischer Server und echter Go-Connector):**
Direktstart bei 390 × 844 (Startseite 786 px, Spiel genau 844 px, kein
Scrollen), 320 × 568 (Startseite 512 px), 1280 × 800; alle drei Designs je
30 Figuren, keine Konsolenfehler. Vollständige lokale Partie: 178 Züge,
15 : 0 für Blau, „Backgammon · 3 Punkte“, Ergebnisblatt, „Noch eine Runde“
auf 0 : 0, „Zum Start“ zur Startseite. API: `whenReady`, ungültige
Konfigurationen, Stil-only, Start/Pause/Resume, unbekannte Aktion, `stop`,
Kopien; 0 Fehler. Bots: Leicht 12, Normal 8, Schwer 14 Bot-Züge in je einem
Ausschnitt, alle aktiv; keine vollständigen Partien pro Stufe gemessen.

**Online mit zwei getrennten Browser-Kontexten:** Einladung und Annahme,
Startzustand `online:true`, Marke `red`, 12 Karten/Steine, Brücke offen und
Takt aktiv. Vollständige Partie über 117 Aktionen bis 15 : 10 für Rot, beide
Seiten `finished` und beide Ergebnisblätter; „Noch eine Runde“ setzt beide
auf 0 : 0 und `active`; Wiederverbindung nach Neuladen des blauen Tabs
liefert Marke `blue`, Status `active` und dieselbe Marke `TG-80D4`. Keine
Konsolen- oder Seitenfehler. Ein früherer Lauf verlor einmal den Frame nach
einem Wurf; der Fehler war im wiederholten Lauf und im Debug-Lauf mit 155
Iterationen nicht reproduzierbar (0 verlorene Kontexte).

**Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz, mehrere
aufeinanderfolgende Online-Runden nach der Wiederverbindung, vollständige
Bot-Partien je Stufe.

**Veröffentlicht (Commit `571980b`):** Render und GitHub Pages liefern den
Spielstand mit Hash
`2229d2ce76b448d44bbfa6b3adc122d5c7b5bcca538c688c5a105b9996423940` und den
Connector mit Hash
`1f3cc7c5076b7932f8acf42150042f98ac76a2bc29650343151ea0c0ac4a20e6`.
Live-Smoke auf Render mit zwei Kontexten: Einladung und Annahme, beide
Rahmen `active` mit Marke `red`/`blue` und 30 Steinen, Roll kam als Pasch
`[3,3,3,3]` an, keine Konsolen- oder Seitenfehler.

**Sicherung:** `sicherung/backgammon-2026-11-29-vor-2.0/` mit alter Seite,
beiden Connector-Fassungen und den beiden Go-Dateien.

**Nächstes noch offenes Spiel:** Halma (keine Schnittstelle 2.0). Mahjong
bleibt ausdrücklich unangetastet.


## Gänsespiel auf Schnittstelle 2.0 (29.11.2026)

**Ursache:** Die alte Seite hatte keinen Startbildschirm, keine lokalen Bots und
rief `/api/gaensespiel` selbst auf; Raum und Kennung kamen aus der Adresse.

**Geändert:** `spiele/brettspiele/gaensespiel/gaensespiel.html` ist mit
`css/gaensespiel.css` und `js/gaensespiel.js` neu geschrieben. Startseite mit
zwei Spielarten (1–3 Bots oder 2–4 Menschen am Gerät), drei Designansichten und
großem Startknopf; Spielbrett mit 63 Feldern, zwei Würfeln, Würfelanimation,
Spielerliste, Verlauf, Pause, Regeln, Ergebnis und Neustart. Die Regeln und
Sonderfelder (Brücke, Gänsefelder, Gasthaus, Brunnen, Labyrinth, Gefängnis,
Tod, Rücklauf über 63) bleiben inhaltlich wie zuvor. Schnittstelle **2.0.0**
mit `window.Gaensespiel`, `whenReady`, `start`, `einstellungen`, `zustand`,
`startbildschirm`/`stop`, `pause`/`resume`, `aktion` und Ereignissen
`gaensespiel:bereit|pausiert|weiter|ende`. Lokale Bots würfeln automatisch;
das reine Würfelspiel hat bewusst keine vorgetäuschten Bot-Stufen. Die Seite
ruft kein `/api/` auf und liest nichts aus der Adresse.

Der Connector bekam `Gaensespiel` in `SPIEL_API_NAMEN`,
`gaensespiel:refreshGaense` in `SPIEL_ABFRAGEN` und eine Brücke
(`gaenseBrueckeAn`, Takt 1200 ms): Serverstand über `aktion("stand")` hinein,
`gaensespiel:wuerfeln|neu|create|beitreten|bereit|start` hinaus. `connector.html`
ist in `spiele/connector` und `spiele/connector-online` byte-gleich; die
Go-Datei `gaensespiel.go` wurde bei der Nachprüfung am 29.11.2026 angefasst: Prüfung vor dem Wurf, additives Feld `zuege` für den Tick über die Verlaufskappung, Brücke mit einmaligem Hinweis und Abfragenummer und Standvergleich gegen zurückrollende Antworten; `bot_gaensespiel.go` blieb unverändert.

**Getestet (Chromium, statischer Server und echter Go-Connector):** API-Fehler,
Start mit 1 und 3 Bots, 2 und 4 Menschen am Gerät, Stil-only, Pause/Resume,
volle lokale Runde gegen den Computer (Sieg Bot 1 auf Feld 63, genau ein
`gaensespiel:ende`), „Nächste Runde“, dreimal `stop`, 0 `/api/`-Aufrufe,
0 Seitenfehler; Startseite und Brett ohne Querscrollen bei 320 × 568 bis
1280 × 800. Zwei echte Online-Clients: Eröffnen, Beitritt, Bereit, Start,
zwei Züge (Brücke 6 → 12), Pause von A während B zieht (`pausiert:true` bleibt,
Dialog nur „Weiterspielen“), Weiter, UI-Wurf, volle Runde bis Feld 63, genau
je ein `gaensespiel:ende`, „Nächste Runde“ auf `tick:0`, 0 Fehler.

**Nachprüfung (29.11.2026):** Vier echte Browser-Kontexte im selben Raum: Eröffnen, drei Beitritte, vier Bereit, Start; vier Figuren je Rahmen. B pausierte während A zog und blieb pausiert; auf seinem Zug verweigerte das Spiel den Wurf (`spiel-laeuft-nicht`), nach „Weiterspielen“ lief es weiter. Die volle Partie (langer Lauf 38 Würfe) endete auf Feld 63 mit genau einem `gaensespiel:ende` je Client; `tick` stand auf 38, obwohl der Verlauf bei 10 gekappt ist. „Nächste Runde“ setzte alle auf `runde:2`, `tick:0`, Feld 0. 0 `/api/`-Aufrufe im Spielrahmen, 0 Seitenfehler (eine erwartete 409-Konsole des absichtlich abgelehnten Beitritts ausgenommen).

**Nicht geprüft:** vollständige Online-Partie mit 3–4 Spielern, echtes
Touch-Gerät, Wiederverbindung nach Netzabbruch und eine lange
Mehrrundenfolge online; die lokale Volldauer nur mit zwei Bots.

## GECKO WARS in die Homepage integriert (01.12.2026)

**Quelle:** `Documents/arbeit/gecko-wars` (neueste Freebuff-Fassung, 22 Dateien,
ca. 653 kB in der Zielkopie). `piloarbeit/gecko-wars` blieb unangetastet.
**Ziel:** `spiele/gecko-wars`; Eintrag in `spiele/spieldaten.js` und
`spiele/spiele.html`; Vorschaugrafik `spiele/bilder/highlights/gecko-wars.jpg`
(1392×752, aus der Spielvorschau erzeugt). Der Kartenlink führt direkt auf
`gecko-wars/index.html`, nicht in den Connector. `HIGHLIGHTS` in
`spieldaten.js` blieb unverändert, damit der Connector das Spiel nicht
einbettet.

**Größenfehler:** `Renderer.fit()` maß den Elternrahmen mit
`getBoundingClientRect()` inklusive Rahmen, war nicht idempotent und wurde
beim Start, über `requestAnimationFrame`, ResizeObserver und die
Render-Schleife mehrfach aufgerufen. Jetzt werden nur die Innenmaße
(`clientWidth/clientHeight` minus Padding) verwendet; eine Kante gibt das
Maß vor, die andere wird daraus gerundet. `fit()` merkt sich die zuletzt
gesetzten Maße und fasst den Canvas nur bei einer echten Änderung an. Ein
gemeinsamer Resize-Pfad bündelt Fenster-, Orientierungs- und
Behälteränderungen; der Renderer ruft `fit()` nicht mehr pro Frame auf.

**Schnittstelle 2.0:** Nur noch `window.GeckoWars` (kein
`window.GeckoWarsAPI`), `version: '2.0.0'`, `bereit`, `whenReady`, synchrones
`start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`,
`resume` und `aktion(name, daten)`. Ereignisse `geckowars:bereit`,
`:pausiert`, `:weiter` und `:ende`; Ergebnisdetails als Kopien. `start`
während einer laufenden Partie wird abgelehnt, nach Gameover oder `stop`
startet es neu. Der Rückweg und die Stilwahl laufen über
`spiele/zurueck.js` und `spiele/stil.js`.

**Getestet (Chromium, lokaler statischer Server `127.0.0.1:8766`):**
Einstieg über `spiele/spiele.html` per Klick auf das GECKO-WARS-Highlight,
direkte URL, Start über den sichtbaren Startknopf, vollständige lokale
Partie mit 2 Spielern und je 1 Figur (10 Schüsse, Gameover, HP 0/50),
genau ein `geckowars:ende` in einer separaten Partie, Pause/Resume,
Stilwechsel über API und `TGStil`, Start nach Gameover und nach `stop`,
Fehlerantworten und Kopien. Feld: 919×517 bei 1280×800, 352×198 bei
390×844, 489×275 bei 844×390; kein horizontales Scrollen; 22 Größenproben
über 1,8 s bei ruhigem Fenster ohne Änderung. Während des Spiels keine
Konsolenfehler und keine fehlgeschlagenen lokalen Anfragen.

**Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz.

**Veröffentlicht (Commit `4f3de6f`):** Push auf `origin/main`; die lokale
Homepage und `GitHub/Homepage` stehen auf demselben Commit. Render hat den
Docker-Neubau ausgelöst und liefert die Spielseite unter
`https://trashygecko.onrender.com/spiele/gecko-wars/` (HTTP 200), die
Katalogseite mit GECKO WARS und den Assets `api.js`, `graphics.css` und
`gecko-wars.jpg` (alle HTTP 200). Die lokale Sicherung
`sicherung/2026-12-01-gecko-wars-vor-integration/` bleibt lokal.

## GECKO REBORN als Arcade-Spiel ergänzt (02.12.2026)

**Spiel:** `spiele/arcade/gecko-reborn/` mit eigener HTML-Seite, CSS,
`js/grafik.js` und `js/spiel.js`; Grafik und Mechanik liegen vollständig
im Spiel, keine CDNs. Eine Welt mit Lager, Flüsterwald, Truhen, vier
Gegnertypen und Endboss; Skilltree für Leben, Angriff, Verteidigung,
Bewegung und Beute; Buffer, Heiler und Beschützer werden per Fortschritt
freigeschaltet. Drei Stile (`normal`, `maedchen`, `buben`) und drei
Schwierigkeitsgrade (Gemütlich, Normal, Herausfordernd) sind auch während
der Partie umstellbar. Steuerung: WASD, Maus/Leertaste, Q, E, Touch.

**Schnittstelle 2.0:** `window.GeckoReborn` mit `version`, `bereit`,
`whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`,
`pause`, `resume` und `aktion`; Ereignisse `geckoreborn:bereit`,
`:pausiert`, `:weiter` und `:ende`. Der Einzelspielermodus läuft ohne
Connector; der Connector vermittelt nur Tisch, Identität und Snapshots.
Online ist host-autoritativ: Der Host simuliert beide Figuren, der Gast
sendet nur Eingaben. Jeder bringt eigene Skills und einen Begleiter mit;
Wiederbelebung und gemeinsames Ergebnis sind enthalten, veraltete
Snapshots werden am Seed abgelehnt.

**Integration:** Eintrag in `spiele/multiplayer-register.js` und
`spiele/spieldaten.js`, Kachel und Zähler in `spiele/spiele.html`,
Arcade-Zähler in `spiele/android/start/app.html` (88 offline, 63 mit
mehreren, 8 Würfelspiele), Brücke `spiele/gecko-reborn-bruecke.js` sowie
`geckoreborn.go` in beiden Connector-Bäumen. `spiele.html` nennt jetzt 25
Arcade-Spiele.

**Getestet (Chromium/Playwright, lokaler Connector):** Solo Start,
Bewegung, Kampf, Treffer, Beute, Tod, Ergebnis, Lager, Skillkauf und
Persistenz; Heiler, Pause/Resume, Schwierigkeitswechsel, alle drei Stile
und mobile Ansicht. Ein assistierter Boss-Sieg lieferte `sieg:true`. Online
mit zwei Kontexten: Erstellung, Skills und Begleiter, beidseitige Bewegung,
Tod, Wiederbelebung, Ergebnis auf beiden Seiten, „Nochmal“ mit neuem Seed
sowie Verlassen durch Host und Gast. `node --check` für Spiel, Grafik und
Brücke grün; fokussierte Go-Tests und `go build ./...` in beiden
Connector-Bäumen grün.

**Offen / nicht geprüft:** kein echtes Touch-Gerät und kein Online-Lauf
über zwei getrennte physische Geräte (nur zwei Browser-Kontexte am lokalen
Connector). Der volle `go test ./...`-Lauf traf den unabhängigen, flaky
Test `TestBotDominoStufen` (196 : 201); die Gecko-Reborn-Tests waren grün.
`python spiele/pruefe-spieldaten.py` meldet weiterhin 29 vorbestehende
Abweichungen anderer Spiele, keine zu Gecko Reborn.

**Veröffentlicht (Commit `d5661db`):** Push auf `origin/main`; die lokale
Homepage und `GitHub/Homepage` stehen auf demselben Commit. Die Live-Seite
`https://trashygecko.onrender.com/spiele/arcade/gecko-reborn/gecko-reborn.html`
und der Katalog mit der neuen Kachel antworten mit HTTP 200.

## 2./3.12.2026 – Nachtschicht: Qualitätskontrolle, Schnittstelle 2.0, mobile Fixes

**Gefunden und behoben (beide Ablagen):**

- **Würfelspiele-Zähler:** `spiele/spiele.html` nannte bei den Würfelspielen
  an vier Stellen **19**, im Raster stehen **14** Karten. Jetzt überall 14
  (aria-label, Kategoriezahl, Abschnittszahl, „Alle 14 ansehen“).
- **Toter Rückweg:** `spiele/arcade/gecko-shooter/gecko-shooter.html` zeigte
  mit `../spiele.html` eine Ebene zu hoch; jetzt `../../spiele.html`.
- **Connector-Ziel:** `spiele/1x1/1x1.html` springt über `TGNAV.connectorZiel()`
  mit Rückfall auf `/connector`, damit der Pfad auch auf GitHub Pages stimmt.
- **Startseite am Handy:** Die ASCII-Tabelle war 399 px breit. Über
  `table.ascii-rahmen` und eine 480-px-Regel in `main.css` ist die Seite bei
  390 px genau **390 px** breit; die Grafik scrollt in ihrem eigenen Kasten
  (Tabelle 374 px, sichtbar 372 px, Inhalt 389 px), statt die Seite zu ziehen.
- **Fragenseite am Handy:** `.editor .reihe > *` und die Auswahlfelder haben
  `min-width:0`; `spiele/quizshow/fragen.html` ist bei 390 px genau **390 px**
  breit (vorher 417 px).
- **Doppelte Überschriften:** Pig (Kopf), TicTacToe und Frogger (Startblatt)
  hatten je zwei sichtbare `h1`. Pig trägt den Kopftitel jetzt als `p.pk-titel`,
  die beiden Startblätter als `div.arcade-start__titel`; je Seite bleibt genau
  **eine** sichtbare `h1`, die Darstellung ist unverändert.
- **Schnittstelle 2.0:** Go und Reversi lehnen unbekannte Startfelder jetzt mit
  `unbekanntes-feld` ab. Mastermind, Memory und VierGewinnt melden bei
  `start(5)` den vereinbarten Code `konfiguration-muss-objekt-sein`. Memory,
  Risiko und der GeckoWars-Namensraum werden nach dem Aufbau eingefroren
  (`Object.freeze`), ohne spätere Zuweisungen zu blockieren.
- **Connector am Handy:** Die Modusknöpfe („Am Gerät spielen“ / „Online
  spielen“) waren 25 px hoch bei 11 px Schrift. Unter 1024 px sind sie jetzt
  **32 px** hoch bei 12,5 px Schrift; am PC bleibt es bei 25 px.

**Geprüft (echte Messungen):**

- Vollständiger Browser-Smoke über **97 Seiten × 3 Größen = 291 Messungen**
  (390×844, 820×1180, 1280×800, lokaler Connector auf Port 8799):
  **0 HTTP-Fehler, 0 JS-/Konsolenfehler, 0 Querüberlauf, 0 doppelte sichtbare
  h1**. Drei „kaputte Bilder“ sind das absichtlich versteckte Platzhalterbild
  `#smileyAnhangBild` ohne `src` in der Anhang-Leiste des Connectors; sichtbar
  ist nichts.
- Fokussierte Nachprüfung der geänderten Seiten in allen drei Größen:
  21 Messungen, 0 Überlauf, 0 doppelte h1, 0 JS-Fehler; Connector-Knöpfe
  32 px (390/820) bzw. 25 px (1280).
- Vertragsprüfung 2.0 über **61 Seiten mit „2.0.0“: 0 Befunde** (vorher 7).
- `node --check` der geänderten Inline-Skripte und `spiele/gecko-wars/js/api.js`
  grün; statische Prüfung: **0 JS-Syntaxfehler**. Die drei weiterhin
  gemeldeten doppelten Funktionsnamen (Arkanoid, Doodle Jump, Super
  Pimmelchen) sind unverändert und ohne Wirkung.
- `go vet ./...` und `go test ./...` in `spiele/connector`: **exit 0**
  (`ok trashygecko-connector (cached)`).
- `python sync.py --pruefen`: **synchron (239 gemeinsame Dateien, 4
  Online-Dateien)**. Alle geänderten Dateien sind in beiden Ablagen
  inhaltlich gleich (nur Zeilenenden unterscheiden sich wie bisher).

**Offen / nicht angefasst:**

- Signaturschlüssel `apps/t-spiele/schluessel.jks` liegt weiter im Repo
  (bekanntes Sicherheitsthema, nicht Teil dieser Runde).
- Die Connector-Binaries und die APK sind älter als einzelne Go-Quellen bzw.
  weichen von den Assets ab; das war schon vor dieser Runde so und wurde
  nicht neu gebaut, weil in dieser Runde kein Go-Code geändert wurde.
- `stand_pruefen.py` meldet weiterhin die bekannten **32 Fehler / 12
  Warnungen** (Binaries, APK, Altlasten), keine neuen durch diese Runde.
- Der vollständige 291er-Lauf des ersten Prüfskripts blieb nach 20 Minuten
  ohne Ausgabe stehen und wurde abgebrochen; der zweite Lauf mit
  Fortschrittsausgabe lief dieselben 291 Messungen in gut drei Minuten
  vollständig durch (Ergebnis oben).
- Live-API-Test am lokalen Connector: zwei Sitzungen (Anna-Nacht, Bert-Nacht),
  Beitritt zum Raum TG-HALLE, Chat (Senden 200, Nachricht für den anderen
  lesbar), Anwesenheit und Sitzungswiederherstellung je 200. Private
  Einladungen, Flüstern und eine komplette Mehrspieler-Partie wurden in
  dieser Runde nicht erneut gespielt; die Mechanik blieb unverändert.

## 3.12.2026 – Praxisrunde: Connector, vollständige Partien, Optik

**Gefunden und behoben (beide Ablagen):**

- **Memory, Schnittstelle 2.0:** `aktion("flip")` nahm `999`, `-1` und `1.5`
  als Feld an und meldete auch für eine bereits offene oder gefundene Karte
  `{ok:true}`, obwohl nichts geschah. Jetzt kommen `feld-ungueltig`,
  `karte-nicht-verfuegbar` bzw. `aktion-nicht-erlaubt`; gültige Züge und die
  Oberfläche bleiben unverändert.
- **Mastermind, lokales Zwei-Spieler-Spiel:** Jeder Rateversuch wurde
  unabhängig vom tatsächlichen Zug immer als Rot gewertet. Blau kam dadurch
  nie an die Reihe, Rot konnte über `max` hinaus weiterraten, und eine
  Niederlage war nicht erreichbar. Die Auswertung nimmt jetzt die tatsächlich
  am Zug befindliche Seite; ein erschöpfter Spieler wird übersprungen. Damit
  wechseln sich Rot und Blau ab, Blau kann gewinnen, und nach 12 Versuchen je
  Seite endet die Partie mit Vergleich bzw. Unentschieden.
- Beim Testen zusätzlich bestätigt: `start(5)` wird weiterhin mit
  `konfiguration-muss-objekt-sein` abgelehnt; ungültige Rate- und Farbwerte
  werden weiterhin abgewiesen.

**Geprüft (echte Messungen, lokaler Connector auf Port 8799):**

- **Connector-Stresstest:** 8 verschiedene Spiele schnell geöffnet und
  geschlossen; nie mehr als ein iframe, keine JS-Fehler, kein Querüberlauf.
  Timer stiegen von 3 auf höchstens 18 und pendelten sich auf 13–15 ein; pro
  weitere Runde kein Wachstum. Reload während Mahjong: 0 iframes. Größenwechsel
  844×390, 1280×800 und 390×844 ohne Überlauf, iframe-Quelle bleibt erhalten.
- **Chat und Namen:** leerer Name bleibt unverändert; Sonderzeichen
  (`<b>Anna & "Bert"</b>`) und `<img onerror>` werden escaped dargestellt
  (kein XSS); leere Nachricht wird nicht gesendet; 1000 Zeichen kommen an;
  5 schnelle Nachrichten: 3 gesendet, 2 mit HTTP 429 abgewiesen und im Ausgang
  mit „Erneut senden“ sichtbar; Name mitten im Chat änderbar.
- **Zwei Tabs und Offline:** beide Tabs teilen dieselbe Sitzung; Nachrichten
  erscheinen in beiden Richtungen. Offline zeigt der Connector
  „Wiederverbindung läuft (Versuch 2 von 6)“ bzw. „Verbindung unterbrochen –
  Wiederherstellung läuft“; die Nachricht landet mit „Netzwerkfehler“ im
  Ausgang. Nach dem Wiederverbinden: „Verbunden“, neue Nachricht kommt an.
- **Alle 61 Seiten mit Schnittstelle 2.0:** je Start, Stop und drei Zyklen;
  `FERTIG 61 Seiten | Timer-Verdacht 0 | JS 0 | ungueltige Aktion ohne Fehler 0`.
- **Vollständige Partien und Grenzfälle (2.0-API, zusätzlich UI-Stichproben):**
  - TicTacToe: X gewinnt, O gewinnt, belegtes und außerhalb liegendes Feld
    werden abgelehnt, Neustart; Bot antwortet nach einem echten UI-Klick;
    alle drei Grafikstile setzen `data-stil` korrekt.
  - Memory: vollständige Partie mit allen 8 Paaren gewonnen (8:0), Neustart;
    ungültige Felder und wiederholtes Aufdecken werden abgelehnt.
  - Mastermind: Sieg durch den geheimen Code; Solo-Niederlage nach 10 falschen
    Versuchen (`bilanz.niederlage` 1); lokales Rot/Blau wechselt korrekt,
    Blau gewinnt; Bot antwortet; ungültige Eingaben werden abgelehnt.
  - Galgen: Niederlage nach 8 Fehlern, vollständiger Gewinn, doppelter
    Buchstabe und ungültige Eingabe werden abgelehnt, Neustart.
  - Snake: Fahrt in die Wand → „GAME OVER“, Neustart, Pause/Weiter,
    ungültige Richtungen werden abgelehnt.
  - VierGewinnt: X- und O-Sieg, ungültige Spalten (`7`, `-1`, `1.5`) werden
    abgelehnt.
- **Optik:** 25 Seiten × 2 Größen (390×844, 1280×800) = **50 Messungen**:
  **0 Querüberlauf, 0 abgeschnittener Text, 0 Bedienelemente außerhalb des
  Viewports, 0 JS-Fehler**. 12 Bildhinweise waren ausschließlich die
  Empfehlungsstreifen im Connector; sie nutzen `object-fit:cover` und werden
  absichtlich beschnitten, nicht verzerrt. Zusätzlich 25 Seiten bei 320×568:
  0 Überlauf, 0 Elemente außerhalb. Größenwechsel und Hoch-/Querformat während
  laufender Partien ohne Überlauf; zehn schnelle TicTacToe-Klicks ergeben genau
  einen Zug; wiederholte Memory-Klicks werden jetzt sauber abgewiesen.
- `python spiele/connector-online/sync.py --pruefen`: **synchron (239
  gemeinsame Dateien, 4 Online-Dateien)**. Beide geänderten Spiele sind in
  beiden Ablagen inhaltlich gleich (nur Zeilenenden wie bisher).

- **Online-Fassung:** Nach dem Push auf `origin/main` hat Render die Seite
  neu gebaut. `mastermind.html` und `memory.html` antworten live mit HTTP
  200; auf der Live-Seite wechselt Mastermind nach einem Rateversuch zu
  Blau, Memory weist `999` und eine bereits offene Karte ab.

**Offen / bewusst nicht umgebaut:**

- Ein echter Mehrpersonen-Test mit zwei getrennten Personen, private
  Einladungen, Flüstern und eine komplette Online-Partie wurden in dieser
  Runde **nicht** erneut durchgeführt. Die vorhandenen Prüfungen decken
  Chat/Präsenz/Sitzungswiederherstellung und lokale Partien ab, nicht einen
  vollständigen Online-Spielverlauf.
- Nicht alle 88 Spiele wurden vollständig durchgespielt. Vollständig geprüft
  wurden die oben genannten sechs; die übrigen 55 Seiten mit 2.0-Schnittstelle
  liefen durch den Start-/Stop-/Timer-Stresstest.
- Kleine Zusatzschaltflächen (23–29 px) in Pacman, Skyjo und Backgammon bleiben
  unter der 32-px-Konvention des Connectors. Sie sind erreichbar und wurden
  nicht umgebaut; das ist eine offene Optik-/Touch-Aufgabe, kein neuer Fehler.
- Service Worker und Browsercache wurden nur gesichtet: `spiele/sw.js` ist ein
  Cache-first-Speicher für die iOS-/Mahjong-/Risiko-Teilmenge. Die geänderten
  Spiele Memory und Mastermind liegen nicht in diesem Cache; ein vollständiger
  Offline-Test des Service Workers war nicht Teil dieser Runde.
- APK und Connector-Binaries wurden nicht neu gebaut, weil kein Go-Code
  geändert wurde. Die bekannten Themen (Signaturschlüssel im Repo,
  `stand_pruefen.py`-Altlasten) bleiben unverändert.

## Gecko Reborn – Ausbau zum Action-RPG (04.12.2026)

**Sicherung:** `sicherung/gecko-reborn-2026-12-04-vor-ausbau/` mit HTML, CSS,
`js/grafik.js` und `js/spiel.js` des vorherigen Stands.

**Kampf:** Der Schwertangriff trifft jetzt rundum (360°), unabhängig von der
Blickrichtung. Die Trefferfläche liegt um die Figur, Basisreichweite
74/82/92 × 1,18, aufgeladen × 1,5; ein sichtbarer Wirbel mit Ring zeigt den
Hieb. Treffer haben Hitstop (45 ms, aufgeladen 90 ms), Rückstoß (165/340),
Funken und Screenshake; Krits und Lebensraub skalieren mit der Schmiede.
Gegner werden beim Körperkontakt auf Mindestabstand geschoben, statt durch die
Figur zu laufen (auch bei exakt gleicher Position), und teilen dabei Kontakt-
schaden aus. Angriffstakt und Reichweite sind über die Schmiede veränderbar.

**Figur:** `zeichneHeld()` in `js/grafik.js` zeichnet die Spielfigur prozedural
statt als skaliertes Raster: Lauf-, Stand-, Angriffs-, Auflade- und
Trefferanimation, sichtbares Schwert, Schal, Kamm, Auge und Schwanz, in allen
drei Stilen. Neue Rastersprites für Hüter, Koloss, Glutling, Aschefliege und
Golem; neue Hintergründe für Glutschlucht und Wurzelthron.

**Glut und Schmiede:** Glut ist jetzt Währung, Erfahrung davon getrennt.
Alte Spielstände (v1) werden migriert: das bisherige Glut wird Erfahrung, das
Guthaben bleibt zusätzlich erhalten. Zehn Verbesserungen im Lager-Tab
„Schmiede“: Klinge, Wucht, Tempo, Herz, Haut, Krit, Raub, Aufladung, Schock,
Wind; Kosten 35–330 Glut. Der Kauf ist eine echte Entscheidung, weil Glut
knapp ist und jede Stufe teurer wird.

**Fähigkeiten:** Aufladen durch Halten (erst nach Kauf der Schmiede-Stufe),
Donnerhieb/Schockwelle mit wachsendem Ring, Ausweichschritt, Rundumschlag und
Spezialangriff; Freischaltung schrittweise über Glut und Spielstufen.

**Welt:** Drei Gebiete in einem Lauf – Flüsterwald (2400×1500,
Wurzelwächter), Glutschlucht (2800×1700, Glutkoloss, sieben Lavafelder,
Felsengelände) und Wurzelthron (1800×1500, Wurzelkönig). Nach dem Boss öffnet
das Tor; Betreten wechselt das Gebiet, heilt und baut die neue Welt auf. Jedes
Gebiet hat eigene Gegnermischungen, größere Gegner und einen Boss mit eigenen
Angriffsradien und Projektilen; der König ruft zusätzlich Kinder. Lava
verursacht Schaden. Im Flüsterwald und in der Glutschlucht gibt es versteckte
Truhen (nur in der Nähe sichtbar); sie geben +25 Glut, seltene Beute und
zählen in `meta.geheimnisse`.

**Fortschritt:** `meta.erfahrung` (Stufen), `meta.schmiede`,
`meta.bestesGebiet` und `meta.geheimnisse` werden gespeichert; das Ergebnis
nennt Gebiet und gefundene Geheimnisse. Die Speicherung über
`gecko-reborn-spielstand` bleibt kompatibel.

**Schnittstelle 2.0:** unverändert. `einstellungen()` und `zustand()` liefern
zusätzlich Erfahrung, Glut, Schmiede und Gebiete; Stand und Snapshot enthalten
`gebiet`, `schwelle`, `torOffen` und `geheim`. Online/Koop blieb host-
autoritativ und unangetastet.

**Steuerung:** Desktop WASD/Pfeile, Maus oder Leertaste (halten lädt auf),
Q für Spezial, E für Ausweichen; Touch-Angriffsknopf mit Ladebalken.

**Geprüft (headless Chromium/Playwright, Testhaken nur im Prüfskript, nicht im
Spiel):** Rundumschlag trifft alle vier Seiten (4/4) mit Rückstoß und Hitstop;
echter Kampf über mehrere Sekunden mit Kills, Glut und Erfahrung; Aufladen
erzeugt geladenen Wirbel und Schockring; Schmiedekauf 600 → 395 Glut
(Klinge + Aufladung), zehn Karten; Geheimtruhe +25 Glut und Zähler; beide Tore,
Gebietswechsel (Glutschlucht, Wurzelthron) und Sieg mit Ergebnisblatt
(`siege` +1); Gegnerabstand 31 px bei 32 px Mindestabstand; Migration eines
v1-Spielstands (250 Glut → 250 Erfahrung, Stufe 4, Siege und Talente erhalten);
Handy 390×844 ohne Querüberlauf mit sichtbarer Touch-Steuerung und
Ladebalken; keine Konsolen- oder Seitenfehler. `node --check` für beide
JS-Dateien grün, alle 17 Sprite-Figuren mit einheitlichen Zeilenbreiten.
Beide Ablagen (Homepage und GitHub/Homepage) sind bytegleich.

**Offen:** Die neue Figur und die Animationen wurden nicht am Bildschirm
begutachtet (nur Code und fehlerfreie Darstellung); ein echtes
Touch-Gerät und ein vollständiger Lauf von Hand durch alle drei Gebiete stehen
aus (die Bosse wurden im Test gezielt besiegt); Performance mit sehr vielen
Gegnern und Effekten wurde nicht gemessen; Online/Koop wurde in dieser Runde
nicht erneut getestet. Kein Commit und kein Push.

## Gecko Reborn – mobile Spielfeldsteuerung (04.12.2026)

**Standard auf Touch-Geräten:** Das Spielfeld ist die Steuerung; Steuerkreuz
und großer Angriffsknopf sind ausgeblendet. Ein Tipp setzt einen Zielpunkt,
die Figur läuft weich und diagonal dorthin und hält bei höchstens 7 px an.
Ziehen aktualisiert den Zielpunkt fortlaufend, der Finger darf also führen.
Ein kleiner Ring am Boden zeigt das Ziel, ein gestrichelter Ring den
gewählten Gegner. Zwei Finger dürfen gleichzeitig bedienen; der zuletzt
gesetzte Punkt oder Gegner gilt. `touch-action:none` und `preventDefault`
verhindern Seitwärts- und Gummiband-Scrollen.

**Gegner antippen:** Die Trefferfläche ist großzügig (Mindestradius 28 px,
sonst Gegnerradius + 20). Bei mehreren nahen Gegnern wird der dem Finger
nächste gewählt, auch der Boss. Ein Gegnertipp ist nie ein Bewegungsbefehl:
Die Figur läuft nur so weit in Reichweite (0,82 × Waffenreichweite + halber
Gegnerradius), dreht sich zum Ziel und schlägt selbstständig zu; der
Rundumschlag trifft weiterhin alle Seiten. Stirbt das Ziel, endet der
Autokampf; ein Tipp auf den Boden bricht ihn ab. Auf einem Gegner halten lädt
auf, sofern die Schmiede-Stufe „Aufladung“ gekauft ist (nach 0,5 s
aufgeladener Schlag, gemessen 34 statt rund 12 Schaden).

**Knöpfe:** Der bisherige Knopf „Ruf“ war keine Beschwörung, sondern die
Schockwelle (`spielerSpezial`, Q, 9 s Abklingzeit); „Weg“ war kein
Platzhalter für Wegfindung, sondern der Ausweichschritt (`spielerAusweichen`,
E). Beide sind jetzt richtig beschriftet („Schock“, „Ausweichen“) und bleiben
als zwei kleine Hilfsknöpfe unten rechts; ihre Wirkung wurde geprüft
(Abklingzeiten 8,8 s und 2,1 s, Bewegung lief weiter). Der große
Angriffsknopf und das Steuerkreuz erscheinen nur noch in der alternativen
Tastensteuerung.

**Alternative:** Lager → Einstellungen → „Handy-Steuerung“ schaltet zwischen
„Spielfeld“ (Standard) und „Tasten“; die Wahl liegt in
`localStorage["gecko-reborn-touch"]`. Im Tastenmodus ist alles wie vorher
(Steuerkreuz, Angriff mit Ladebalken, Schock, Ausweichen). Im Online-Koop
bleibt der Gast bei der Tastensteuerung, weil der Host die Bewegungen führt.

**Desktop:** unverändert; WASD/Pfeile, Maus/Leertaste, Q und E. Die neuen
Feldgesten reagieren nur auf `pointerType === "touch"`.

**Geprüft (headless Chromium mit Touch-Emulation, Testhaken nur im
Prüfskript):**
- 390 × 844: Standard „direkt“, Steuerkreuz und Angriffsknopf `display:none`,
  beide Hilfsknöpfe im Bild, kein Querüberlauf (390 = 390). Tipp 120 px nach
  oben: 900 → 784, danach 450 ms unverändert (angehalten), `scrollY` 0.
- Wischen: Zielpunkt wird fortgeschrieben, Figur läuft weiter, `scrollY` 0.
- Gegner antippen: `autoZiel` gesetzt, `weg` bleibt leer, Abstand 95 → 63,
  Gegner-HP 9999 → 9955, Ziel bleibt nach dem Loslassen aktiv.
- Zwei nahe Gegner: der angetippte (7 px vom Finger) wird gewählt, nicht der
  weiter entfernte.
- Bodentipp bricht das Gegnerziel ab (`autoZiel` leer, `weg` gesetzt).
- Beide Hilfsknöpfe: Schock 8,8 s, Ausweichen 2,1 s, Bewegungsziel bleibt.
- Gleichzeitig: 77 px gelaufen, während der Schock ausgelöst wurde.
- Diagonale bewegt beide Achsen; schneller Richtungswechsel dreht um
  (1035 → 970 nach Tipp links).
- Pause räumt Bewegungs- und Gegnerziel ab.
- Zwei Finger gleichzeitig setzen ein Ziel, kein Fehler.
- Umschalten auf „Tasten“: Modus und Speicher „tasten“, Steuerkreuz sichtbar,
  Angriffsknopf sichtbar, Feldtipp bewegt nicht mehr.
- 320 × 568: kein Querüberlauf, Knöpfe 62 px und im Bild, Tipp läuft 85 px.
- 844 × 390 (quer): kein Querüberlauf, Knöpfe im Bild, Tipp läuft 95 px.
- Desktop 1280 × 800: Pfeil rechts 475 → 585, Touch-Steuerung bleibt aus.
- `node --check` für `spiel.js` und `grafik.js` grün, keine Konsolen- oder
  Seitenfehler. Beide Ablagen bytegleich.

**Offen:** Kein echtes Android-/iOS-Gerät, nur Touch-Emulation im
Chromium-Test. Es gibt keine Hindernis-Wegfindung: Ein Ziel hinter einem Baum
wird direkt angelaufen, die Figur schiebt dagegen und gleitet höchstens am
Hindernis entlang; eine Route um das Hindernis wird nicht berechnet. Der
Online-Gast behält bewusst die Tastensteuerung. Kein Commit und kein Push.

## Connector: offenes Spiel überlebt App-Wechsel und Neuladen (04.12.2026)

**Ursache:** Der Connector hielt das offene Spiel nur in `framePartie` im
Arbeitsspeicher. Ein Neuladen verlor damit die Spielansicht. Außerdem meldete
`pagehide` auch bei laufender Online-Partie den Platz als verlassen; nach der
Zehn-Sekunden-Frist beendete der Server die Partie.

**Änderung:** `spiele/connector/connector.html` (und die bytegleiche Kopie in
`spiele/connector-online/`) merkt sich den zuletzt bewusst geöffneten
Spielplatz unter `localStorage["tg-connector-aktives-spiel"]` mit Pfad, Art,
Modus, Spielkennung und Spieler-Kennung. Nach dem Beitritt zum Raum wird nur
dieses eine Spiel wieder geöffnet; bei Online-Spielen nur, wenn der Server
dieselbe Partie noch führt. Schließen, Spielende, Raumwechsel und
Server-Neustart löschen den Merker. `pagehide`, `freeze` und ein Wechsel in den
Hintergrund melden eine laufende Online-Partie als `versteckt`, damit die
Schonfrist des Servers greift; lokale Spiele behalten ihre eigene Speicherung.

**Geprüft:** `node --check` für beide Inline-Skripte grün. Headless-Chromium-Test
mit nachgebildeten `/api`-Antworten: Rotlicht öffnen, Hintergrund/`pagehide`,
vollständiges Neuladen, Spielwechsel, bewusstes Schließen, Online-Partie mit
Raum, `freeze`, fehlende Online-Partie und fremde Spieler-Kennung – alle Fälle
grün, keine Seitenfehler. Go-Tests `TestNeuladenBleibtImRaum` und
`TestSchliessenBeendetPartieUndGibtDenRaumWeiter` grün. Beide Homepage-Ablagen
und beide Connector-Bäume sind bytegleich (MD5
`0cb1b138282a84f85cd0f85aba07b088`).

**Offen:** Kein echtes Android-Gerät; der App-Wechsel und das Entladen wurden
nur im Chromium-Test nachgebildet. Ein echter Android-Nachweis mit Messenger,
Home-Taste und Prozess-Tod steht aus. Kein Commit und kein Push.

## Super Mario Land 2: Art 17 („Pilz“ in Level 1) schadet nicht mehr (10.12.2026)

**Ursache:** Das dritte Objekt in Level 1 (`kind 17`, x 680/y 440) fiel in
`kern.js` auf die Standardklasse `gegner`, weil Art 17 in keiner Art-Liste stand.
Jeder Kontakt nahm ein Leben ab.

**Original:** Handler `$4712` (Datei `$58712`, Bank 22), gemeinsam mit Art 21.
Zustand 0 setzt Sprite `$86`; Eintrag #134 der Sprite-Tabelle `$CF11` ist eine
8×8-Kachel `(-8,-8,194,0)`. Im Emulator (PyBoy, `L01.state`) springt Mario bei
(676, 420) in das Objekt: `power 0` bleibt, `tot 0`, Leben 3, Slot unverändert.

**Änderung:** `deko` gilt jetzt auch für Art 17 und Art 21 (alle Level, keine
Sonderregel für L1). Deko-Objekte bleiben sichtbar; der Kontaktzweig überspringt
sie. Grafik und Bewegung unverändert. `kern.js?v=117`.

**Geprüft:** `node pruefung.js` 496/496; Gegenprobe mit dem alten `kern.js`
meldet `Leben [3,2]`/`tot 21`; `regress.js` „Level 1-32: ok“; Spurtest md5
`5310de13…` gleich; Browser L01: Mario steht bei (672, 420) im Objekt, Leben 3,
`tot 0`.

**Offen:** Art 21 nicht separat gemessen (gleicher Handler). Bewegung von Art 17
im Original nur grob erfasst. Kein Commit, kein Push.

## Super Mario Land 2: Blockstoß besiegt die Schildkröte (10.12.2026)

**Getrennt vom Pilz-Fehler (Phase 99)** – andere Ursache, anderer ROM-Weg.

**Objekt:** zweites Objekt in L01: `kind 1`, x 584, y 448, auf dem Ziegelpaar
x 576…608.

**ROM:** Blockstoß `$2F72` (Datei `$02F72`) läuft über alle Slots `$AD00` und
setzt für jedes Objekt im Fenster (`+$09` 16 px, `+$0A` 20 px um den
Stoßpunkt) Bit 5 von `+$17`. Art 1 → Handler `$42D1`, Art 2 → `$434F`
(Tabelle `$4040`, Bank 22).

**Original (PyBoy, L01, Bild 502 ff.):** Slot vorher `art 1, x 596, y 448,
+$12 = $56`; im Bild des Kopfstoßes `art 2, +$12 = $00`, danach steigt er
448 → 424 und driftet 597 → 614. Mario bleibt unverletzt.

**Änderung:** `stossGegner(c, r)` in `kern.js`, aufgerufen am Anfang von
`blockTreffer()`: Fenster `|x+8 − Zellmitte| < 20`, `|y − Ziegelkante| < 16`,
nur `klasse 'gegner'` ohne Deko/tot/verwandelt; Art 1 → Art 2 (gemessen),
Art 9 → Art 10, sonst besiegt. `kern.js?v=118`.

**Geprüft:** `node pruefung.js` 503/503 (neu: 7 Prüfungen zum Blockstoß,
darunter „erreicht den Pilz nicht“ und „Block ohne Gegner gibt eine Münze“);
Gegenprobe ohne `stossGegner` meldet `kind 1`/`y 448`; `regress.js`
„Level 1-32: ok“; Spurtest md5 `5310de13…` unverändert; Browser L01 zeigt die
Schildkröte kopfüber über den Blöcken.

**Offen:** Nur Art 1 am Blockstoß gemessen; Panzer driftet im Nachbau nach
links statt rechts. Kein Commit, kein Push.

## Super Mario Land 2: Pilz (Art 17) ist wieder das Power-up (10.12.2026)

**Korrigiert Phase 99** (dort war Art 17 als `deko` abgelegt).

**Original (PyBoy, L01):** Slot `art 17, x 680, y 440, +$12 = $80`, unsichtbar.
Blockstoß am Fragezeichenblock (x 672…688): `$A220 = $FF`, `$A256 = $FF`
(keine Münze), `+$12 = $81`; y 440 -> 456 (im Block), wächst in 15 Bildern auf
448, läuft 0,5 px/Bild nach rechts (bis x 707), fällt auf y 480. Aufnahme:
`$A26C = $01`, `$A216 = $01` – Mario groß. Handler `$4712` (Bank 22).

**Änderung:** Art 17 ist jetzt Item-Pose (`POSE_ART[17]`), vom Blockstoß
freigegeben, wächst heraus, läuft, fällt mit Bodenprobe, Aufnahme setzt
`power 1`. Levelstart und Tod setzen `power 0` (vorher trug `neustart()` den
Zustand mit – der Nachbau startete groß). `kern.js?v=119`.

**Geprüft:** `node pruefung.js` 516/516; Gegenprobe ohne die Änderung: alle
Pilz-Prüfungen rot; `regress.js` „Level 1-32: ok“; Spurtest md5 `5310de13…`
unverändert; Browser L01: Pilz wächst aus dem Block, fällt, HUD „Zustand Super“.

**Offen:** Landehöhe im Nachbau 496 statt 480 (Kachelkonvention der
Objekt-Bodenprobe); Art 21 nicht angefasst. Kein Commit, kein Push.

## Super Mario Land 2: Pilz-Landehöhe und Bildtakt geprüft (10.12.2026)

**Kein 16-px-Fehler:** die Zahl 480 aus Phase 101 war ein Bild mitten im Fall.

**Original (PyBoy, L01):** Fallkurve 449 → 497 in 42 Bildern (Schrittweite
wächst von 1 auf 3 px), danach bleibt der Pilz auf 497. **Nachbau:** 496 (Kante
der festen Kachelreihe), also 1 px höher; Ursache ist die 1-px-Schrittweite.
Keine Codeänderung.

**Bildtakt:** `spiel.js` läuft bereits in festen 60-Hz-Schritten
(`schrittMs = 1000/60`), Zeichnen bestimmt die Spielzeit nicht. Gemessen:
100 Schritte = 50 px = 0,5 px/Bild (Original 0,48).

**Geprüft:** `node pruefung.js` 517/517 (neu: „Pilz läuft 0,5 px je Bild“);
`regress.js` „Level 1-32: ok“; Spurtest md5 `5310de13…` unverändert. Art 9
unverändert.

**Offen:** 1 px Landehöhe; Browser-Takt nicht messbar (Vorschau-Tab im
Hintergrund rechnet keine Bilder). Kein Commit, kein Push.

## Super Mario Land 2: keine gemeinsame Gegner-Schwerkraft belegt (10.12.2026)

**Ergebnis:** PyBoy-Messungen in L01 (bis x 2620), L04 und L15 zeigen: Gegner
erscheinen auf ihrer Levelhöhe und behalten sie. Gefallen ist nur der Pilz
(Art 17, Item) – schon in Phase 101/102 umgesetzt. **Keine Codeänderung.**

**Handler (Tabelle $4040, Bank 22):** Art 1 `$42D1`, 2 `$434F`, 5 `$4100`,
8 `$462E`, 9 `$4201`, 10 `$42A9`, 12 `$44E0`, 17/21 `$4712`, 23 `$47D7`,
53 `$502D`, 61 `$5270`, 62 `$534A`, 65 `$5431`.

**Messwerte:** Art 9 @472/496 y konstant, x 472→450 in 104 Bildern. Art 1
@584/448 y konstant. Art 1 @1368/400 y konstant (Stufe). Art 12 y 471…496 im
Zyklus. Art 53 (L04) y 192 über 2400 Bilder. Art 61 und Art 5 (L15) y
konstant über 2400 Bilder.

**ROM:** Die vier Slot-Schleifen der festen Bank (`$2D7D`, `$2EDD`, `$2F72`,
`$2FED`/`$3007`) schreiben kein Y-Feld; die Bewegung liegt in den Arts-Handlern.

**Geprüft:** `node pruefung.js` 519/519 (neu: Art 9 hält y 496, läuft links);
`regress.js` „Level 1-32: ok“; Spurtest md5 `5310de13…` unverändert.

**Offen:** Arts 4, 6, 33, 34, 45, 46, 47, 58, 64, 77, 80, 86, 87, 91, 94 nicht
einzeln gemessen. Kein Commit, kein Push.

## Super Mario Land 2: Art 9 fällt in Level 1 vom Vorsprung (10.12.2026)

**Gefunden:** Das vierte L01-Objekt nach X ist **Art 9 bei x 1080/y 464**
(kein Pilz). PyBoy, Bild für Bild: erscheint bei Bild 903 in der Luft, x läuft
1080 → 1076, dann **y 464 → 480** (Bild 937–973, Schritte 1,1,1,2,1,2,2,1,2,3
= Kurve `$5B451`), 116 Bilder auf 480, dann **480 → 496** (Bild 1089–1109,
2,3,3,3,2,3 – Fallzähler läuft weiter) und weiter auf dem Boden. Handler
`$4201` (Bank 22); die Fallkurve teilt Art 9 mit Art 64/66.

**Nachbau vorher:** Art 9 blieb auf y 464 und lief über die Grube – die
Schwerkraft fehlte für diese eine Art. **Korrektur:** im Läufer-Zweig fällt
nur Art 9, wenn die Kachel am Anker nicht fest ist (`FALL_SPEED[fallT]` alle
4 Bilder, danach aus der Kachel heben); Nachbau jetzt 464 → 480 (Bild 48) →
496 (Bild 184) wie im Original. Art 1 dreht weiter an der Kante, Flieger
(Art 53/61/5) schweben, kein pauschaler Fall.

**Geprüft:** `node pruefung.js` 525/525 (5 neue Art-9-Prüfungen, Gegenprobe
Art 53 L4 y 192); `regress.js` „Level 1-32: ok“; Spurtest md5 `5310de13…`
unverändert. **Offen:** andere Lauf-Arten (34, 5, 6, 61, 78, 87, 91) an
Kanten nicht gemessen. Kein Commit.

## Super Mario Land 2: Art 9 im Browser geprüft, Takt wie im ROM (10.12.2026)

Browser-Test in Level 1 (Chromium, Bild für Bild über `tick`, nicht über die
Browser-Bildrate): Art 9 erscheint bei x 1079/y 464 in der Luft, fällt bei
Bild 40 auf y 475, steht bei Bild 100 auf y 480 (x 1055) und läuft bei
Bild 220 auf y 496 (x 1025) weiter. Bilder: `arbeit/temp/l1-art9-464.png`,
`…-fall40.png`, `…-480.png`, `…-496.png` (dazu `…-gross.png`).

Taktvergleich: Fallbeginn bei x 1076, dann 36 Bilder bis y 480, 116 Bilder
Pause, 20 Bilder bis y 496 – Original (Bild 937/973/1089/1109) und Nachbau
(Bild 10/46/162/182) stimmen in allen vier Abschnitten; y ändert sich nur
jedes 4. Bild, Schritte 1,1,1,2,1,2,2,1,2,3 und 2,3,3,3,2,3.

Gegenproben: Art 1 dreht an der Kante (x 576, bleibt y 448), Art 9 auf festem
Boden bleibt y 496, Art 53 L4 schwebt (y 192), Pilz Art 17 unverändert.
`pruefung.js` 530/530, `regress.js` „Level 1-32: ok“, Spurtest md5
`5310de13…` unverändert. `kern.js` in dieser Phase nicht geändert, kein Commit.

## Super Mario Land 2: Art 9 mit richtiger Palette, Mario startet klein (10.12.2026)

**Art 9 (erster Gegner L1, x 472/y 496):** PyBoy-OAM (Bild 407) zeigt die
Kacheln 177/177/178/180 mit Attr `$10`/`$30` – alle vier Teile laufen über
**OBP1** (`$FF49 = $38`, OBP0 = `$D0`). `anim.js` hatte das Palettenbit nicht,
deshalb zeichnete der Nachbau mit `o0` (dunkle Augen). Neu: Teilestätze
`300`/`301` mit Bit `$10` für Art 9 (beide Sätze 1/2); Art 59 bleibt.
`anim.js?v=1.9.2`. Rahmenwechsel im Original alle 8 Bilder (takt 8/8), war
schon richtig.

**Mario groß:** Im Arbeitsstand nicht reproduzierbar – Neustart, Level laden,
Seite neu laden und Tod nach Pilz ergeben alle `power 0`, HUD „Normal“, kleiner
Mario (kein Weiß). Klein/groß unterscheiden sich in genau 29 Pixeln
(`mario.png` `(155,188,15)` gegen `mario_f1.png` `(255,255,255)`). Ursache der
Meldung: `git show HEAD:…/kern.js` enthält kein `mario.power = 0`; die
veröffentlichte Seite läuft mit dem Stand vor Phase 101. Veröffentlichen
braucht einen Commit (nicht ohne Zuruf).

**Geprüft:** `pruefung.js` 537/537 (7 neue), `regress.js` „Level 1-32: ok“,
Spurtest md5 `5310de13…` unverändert. Browsertest: Gegner mit hellen Augen
(`arbeit/temp/l1-art9-palette.png`), Mario klein am Start.

## Super Mario Land 2: Geheimraum-Ausgang und Kamera links (10.12.2026)

**Röhren in L1.** Eingang: Spalten 71/72, Mündung Zeile 28 (x 1136..1167,
y 448); sein Rand `$0A/$0B` liegt in Zeile 33 (y 528) über der Raumdecke und
ist im Raum nicht erreichbar. Ausgang ist die zweite Röhre, Spalten 91/92, Rand
in Zeile 36 (y 592..607) – der einzige, der in den Raum hängt. ROM: `$134F` setzt
Richtung 1 bei `$A20D & $FE == $08`, `$15CF` Richtung 2 bei `== $0A`; `$1189`
und `$11C0` verlangen `$FFC2` Bit 4 und `x & $0F` in 5..11. x-Sweep auf der
Mündung: Abwärtsfahrt nur bei x 1142/1144/1146, `$A221 = 1` von 1136 bis 1162.

**Nachbau.** Die Ausfahrt löst im Raum zusätzlich über die ROM-Probe `Y+20`
(`$1E9C`) aus; der Sprung unter den Rand setzt Mario in das Röhrenstück, damit
`$1E36` die Fahrt nicht sofort beendet (der Raum ist im Original eine eigene
Karte). `spiel.js` kannte kein Hoch – `ArrowUp`/`KeyW` ergänzt, Hoch-Knopf im
Level sichtbar.

**Kamera.** Sie rechnete mit `dxX` statt mit dem echten Schritt; die
Wandkorrektur `$1413` am Bildanfang zählte mit, die Kamera lief an einer Wand
davon (Bild-X 96 → 173). Jetzt `dxNet` ab Bildanfang plus Bandgrenze
(links 96, rechts 47).

**Geprüft:** `pruefung.js` 554/554 (17 neue), `regress.js` „Level 1-32: ok“,
Spurtest 3952 Bilder md5 `e5c42b09…` – gegen die alte Kameralogik weicht nur
camX ab (106 Bilder, 1 px), x/y/vx gleich. Browser mit echten Tasten: Mündung
x 1157/y 420 → ↓ → Raum 1157/612 (Kamera 1074/584) → → bis 1468 → Sprung+↑ →
Fahrt ab Bild 18 → Hauptebene x 1477/y 436 (Kamera 1502/466) → ← Bild-X 96.

## Rotlicht Tycoon: Neue Benutzerführung, Raumverwaltung und Hausübersicht (17.12.2026)

**Sicherung.** Die vier Ausgangsdateien liegen unter
`C:\Users\DarkP\Documents\arbeit\sicherung\rotlicht-umbau-2026-12-17\`.

**Kern (`rotlicht-kern.js`).** Jede Person hat jetzt ein optionales, abwärtskompatibles
Feld `raum` (`zimmer-1` … / `standort-1` …). Neue Helfer: `raumName`, `raumListe`,
`raumBelegt`, `raumVonCharakter`, `freierRaum`, `raumNormalisieren`. Einstellen, Betten
auffüllen und `charakterZuweisen` (neuer optionaler fünfter Parameter `raum`) führen die
Raumkennung mit; alte Aufrufe mit vier Parametern funktionieren weiter. `charakterSpeicher`
speichert `raum`, `laden` liest es und ordnet alte Stände ohne `raum` automatisch den
freien Räumen zu. Preise, Verdienst, Gage, Kapazität, Ausbaukosten und alle
wirtschaftlichen Regeln sind unverändert; `haus` bleibt das wirtschaftlich wirksame Flag.
Die dauerhafte Porträtzuordnung in `s.portraits` blieb unangetastet.

**Oberfläche und Gestaltung.** `rotlicht.html` wurde auf den hellen Comic-Stil umgestellt
(warmes Papier, dunkle Plum-Tinte, kräftige Umrandungen, Offset-Schatten, Himbeer/Gelb/
Türkis). Die Hauptnavigation führt jetzt Haus, Personal, Sexshop, ROSA Pictures,
Schwarzmarkt, Szene und Archiv; Haus und Personal sind einflächige Bereiche ohne
Untertabs. Neu sind der „Nächster Schritt“-Leitfaden (`#leitfaden`), Punkte an Haus/Personal
für offene sinnvolle Aktionen und die Gebäudeübersicht mit Stufe, Kennzahlen, RG-Bild,
Grundriss mit Raumkarten und Porträts, Bauoptionen, Ausbauvorschau, Stufenpfad und
Verbesserungen. Aufträge sowie Stammgäste/Beziehungen sind einklappbar. Personal zeigt
Teamkarten mit Porträt, Status, Kennzahlen und Aktionen, Filter/Sortierung nach Bereich,
Status und Wert, den Personalmarkt mit Verfügbarkeit/Kategorie/Sortierung und „Mehr
anzeigen“ sowie die Stammcrew. Räume zeigen Funktion, Belegung, Netto, Haus-Ausstattung
und bieten direkte Zuordnung über einen Raum-Picker; unzulässige Belegungen nennen den
Grund. Die bestehenden Bereiche (Sexshop, ROSA Pictures, Schwarzmarkt, Szene, Archiv,
Startbildschirm, Offline-Bericht) behalten ihre Funktionen und wurden an die helle Palette
angepasst. Alte Tabnamen leiten weiter auf die neuen Bereiche um.

**Geprüft.** `node --check` für `rotlicht-kern.js` und `rotlicht-oberflaeche.js` grün.
Playwright/Chromium (PC 1280 × 950 und Mobil 390 × 844, echte Klicks): Start, zwei Zimmer
bauen, drei Personen einstellen (zwei im Haus, eine auf der Straße), Entfernen aus dem
Zimmer mit Nachrücken der wartenden Person, Umzug Zimmer 1 → Zimmer 2 über den
Raum-Picker, Ablehnung einer Doppelbelegung (`raum-belegt`), Gebäudestufe 1 → 2,
Zusatzstandort eröffnen, Team-/Marktfilter und Sortierung, alte Tabnamen, Archiv,
Speichern/Neuladen (Zimmer, Stufe, Standort, Räume und Porträts identisch), alter Stand
ohne `raum`, `portraits` und `haus`-Flags (automatische Zuordnung und 39 neue Porträts).
Mobil: 0 px horizontales Scrollen in Haus, Personal, Sexshop, ROSA Pictures,
Schwarzmarkt und Szene, kein Überlauf im Raum-Picker, Schaltflächen mindestens 40 px hoch
(Hauptknöpfe 44 px, Raum-Picker 50 px, Navigation 46 px). Stilwechsel Klassisch/Mädchen/
Buben schaltet `data-stil` und `theme-color`; 0 Konsolen- oder Seitenfehler.
**Nicht geprüft:** echtes Android-Telefon oder Emulator; die Mobilprüfung lief in
Chromium mit 390 × 844.

**Spiegel.** `spiele/rotlicht/` wurde nach erfolgreicher Prüfung bytegleich nach
`Documents\GitHub\Homepage\spiele\rotlicht\` übernommen; Hash-Vergleich durchgeführt.
Keine Commits, keine Veröffentlichung.

## Rotlicht Tycoon: Aufräumen und Randfälle (17.12.2026)

**Entfernt.** In `rotlicht-oberflaeche.js` lagen noch die alte, ungenutzte
Personalbau-Funktion `bauePersonalAlt` samt `karteCharakter`, `personalPlanerZeile`,
`personalEntwicklung`, `charakterStatus` und `charakterAktion` sowie das alte
`baueAusbau` (rund 32.000 Zeichen toter Code). Dazu entfernt: die Zustände
`personalAnsicht` und `neuEingestellt`, unbenutzte Variablen (`gesamtNicht`, `waiting`,
`imDreh` in `bauePersonal`) und die nur dort verwendeten CSS-Regeln (Entwicklung,
Zimmer-Chips, Stufenkarten, `k-preis`, `char-status`).

**Vereinfacht.** `charakterZuweisen` prüft Raum, freien Platz und Kapazität jetzt in
einem Block vor dem Abrechnen; doppelte Prüfungen und der Sonderfall eines leeren
`raum`-Felds bei bereits im Haus lebenden Personen sind bereinigt. Bei alten Tabnamen
steuert eine Tabelle `TAB_ZU_ZIEL` die Sprungziele, neu auch `leute` → `personal-team`
und `beziehungen` → `haus-nebeninfos`. Die Marktsumme nutzt `RL.freierRaum` direkt.

**Randfälle behoben.** Der Knopf „Zur Straßen-Crew“ im Haus sprang bisher nicht zu
Personal, weil der Teamfilter-Zweig vor `data-gehe` griff; jetzt wechselt er zu Personal
und setzt den Straßenfilter. Eine leere Markt-Kategorie meldet nicht mehr fälschlich
„Team komplett“, sondern den Bereich. Das Nachleuchten der frisch eingestellten Karte
hängt nicht mehr am dauerhaften Zustand `neuEingestellt` (das nur bei jedem Neuzeichnen
wieder kam).

**Geprüft.** `node --check` für Kern und Oberfläche grün. Differenzvergleich alt/neu in
Node über 23 Schritte (Zimmer, Standort, Stufen, Upgrade, Einstellen, Zuordnen mit alter
4-Parameter-Signatur, Abrechnen, Ereignis, Laden): wirtschaftlicher Zustand, Werte und
Ergebnisse gleich, Unterschiede nur im neuen Feld `raum` und im Chroniktext. Playwright/
Chromium erneut: 3 eingestellt (2 Haus, 1 wartend), Entfernen mit Nachrücken, freies Bett
+ 2 Straße, Straßen-Crew-Sprung mit Filter (2 Karten), Raum-Picker (3 Kandidaten, Einzug,
Umzug), Doppelbelegung `raum-belegt`, 3. Zimmer, Stufe 2, Standort 1, 7 eingestellt mit
Nachrücken, Teamfilter, Sortierung, leere Kategorie `film`, alte Tabnamen sichtbar,
Speichern/Neuladen mit 39 Porträts, alter Stand ohne `haus`/`raum`/`portraits` (4 im Haus,
gültige eindeutige Räume, 39 Porträts), doppelte/ungültige Räume bereinigt.
Mobil 390 × 844: 0 px Überlauf in allen sechs Bereichen, Raum-Picker 390/390,
sichtbare Knöpfe 40–66 px; 0 Konsolen-/Seitenfehler. **Nicht geprüft:** echtes
Android-Gerät oder Emulator.

**Spiegel.** Beide Ablagen bytegleich nachgezogen; keine Commits, keine Veröffentlichung.

## Rotlicht Tycoon: Sexshop neu gestaltet (17.12.2026)

**Ausgangsstand gesichert.** `rotlicht.html`, `rotlicht-oberflaeche.js`,
`rotlicht-kern.js` und `rotlicht-grafik.js` liegen unverändert in
`arbeit/sicherung/rotlicht-sexshop-umbau-2026-12-17/`. Der Kern wurde in dieser
Runde nicht verändert (SHA-256 weiterhin `4a134d79…`, identisch zur Sicherung).

**Sortiment.** 58 Produkte in 12 Kategorien als einheitliche Produktkarten mit
Preis, Verkaufspreis, Kurzwirkung, Bestand, Nachfrage/Marge und Restlaufzeiten.
Jedes Produkt hat eine eigene SVG-Illustration (`RG.sortimentBild`, 58 eindeutige
Motive) im Comic-Stil; die vier Grundregale haben eigene Motive (`RG.regalBild`).
Kategorie-Chips mit Zählern filtern das Raster (auch „Sonderartikel & Luxus“);
keine aufklappbaren Textlisten mehr pro Karte. Boni, Sets und Hüllen bleiben als
kleine Marken sichtbar, Bernds Kommentar steht als Tooltip auf der Illustration.

**Warenkorb und Bestellung.** Der Warenkorb ist reiner Oberflächenzustand (nicht
im Spielstand). Er zeigt offene Positionen mit Bild, Menge, Einzel- und
Gesamtpreis, Kassenstand vor/nach der Bestellung und markiert Artikel für offene
Wünsche. Die Bestellung ruft je Position weiterhin `sortimentKaufen` auf; Preise
kommen aus `sortimentKaufPreis`, Bestand, Fächer, Lieferungen und Geld prüft der
Kern. Nach dem Kauf erscheint ein Beleg „Zuletzt bestellt“ mit Positionen und
Summe; offene Positionen und Nachbestellungen bleiben getrennt sichtbar.

**Sonderwünsche und Sammelbestellungen.** Der große Textblock ist ersetzt durch
eine kompakte Wunschkarte mit Illustration(en): Einzelwunsch oder
Sammelbestellung (Set-Wunsch) bleibt als **eine** Karte zusammen. Beide Teile
tragen denselben Hinweis „Sammelbestellung · [Set]“ und werden gemeinsam in den
Korb gelegt, bestellt und erfüllt. Fehlende Artikel lassen sich direkt aus der
Wunschkarte oder aus der Set-Karte in den Korb legen; Bonusquellen, Match und
Stammgäste stehen in einem eingeklappten Bereich. Auf der Kasse-Seite gibt es
nur einen kleinen Verweis auf den offenen Wunsch, keine zweite Wunschkarte.

**Untertabs.** `Sortiment` (Standard), `Kasse` (Ladenkasse, Nachbestellungen,
Boni, Bernd) und `Lager & Sets` (9 Set-Karten mit je zwei Illustrationen und
fehlenden Teilen, 4 Grundregale). Alte Untertab-Namen `sets` und `grundware`
werden auf `lager` abgebildet. Sets, Grundware und alle Kernfunktionen bleiben
erhalten.

**Geprüft.** `node --check` für Grafik, Kern und Oberfläche grün. Playwright/
Chromium 1280 × 950 und 390 × 844: 41 Prüfungen grün, 0 Konsolen-/Seitenfehler.
Alle 58 Produkte und 58 eindeutigen Illustrationen, 12 Kategorie-Filter, Warenkorb
(2 Artikel, Menge erhöhen, Summe = Kernpreise, Belastung exakt 19 €, Bestand
2/1), Einzelwunsch (zuordnen, bestellen, erfüllen) und Sammelbestellung „Handfest“
(ein Paket, zwei Teile im Korb markiert, gemeinsamer Erlös 36,48 €, Erfüllung
verbraucht beide Teile), 9 Set-Karten mit 18 Bildern, 4 Grundregale, Kasse-Tab,
Speichern/Neuladen (Geld, Bestand, 58 Karten). Mobil 390 × 844: 0 px Überlauf,
2-spaltiges Raster (Karten 183 px, gleiche Höhen), sichtbare Knöpfe ≥ 40 px,
Warenkorb ohne Überlauf. **Nicht geprüft:** echtes Android-Gerät/Emulator.

**Spiegel.** Beide Ablagen bytegleich nachgezogen; keine Commits, keine Veröffentlichung.

## Rotlicht Tycoon: Natürliche Unternehmensentwicklung (17.12.2026)

**Ausgangsstand gesichert.** `rotlicht-kern.js`, `rotlicht-oberflaeche.js`,
`rotlicht-grafik.js` und `rotlicht.html` liegen unverändert in
`arbeit/sicherung/rotlicht-natuerliche-entwicklung-2026-12-17/`.

**Gebäude statt Level.** Neun Immobilien ersetzen die künstlichen Stufen als
Fortschritt: Kleines Haus (0 €, Faktor 1,72, 2 Startzimmer, höchstens 4 Räume),
Geschäftshaus (21.500 €, 8 Räume, Büro), Freudenhaus (924.500 €, 12 Räume,
Fotostudio), Etablissement (39.753.500 €, 18 Räume, Filmstudio), Mehrstöckiges
Rotlichtgebäude (1.709.400.500 €, 26 Räume, Gastraum), Luxus-Freudenhaus
(73.504.221.500 €, 34 Räume, Hotel), Großes Stundenhotel (3.160.681.524.500 €,
44 Räume), Luxushotel (135.909.305.535.000 €, 56 Räume) und Internationales
Luxusimperium (5.844.100.138.005.000 €, 72 Räume). Faktoren und Preise entsprechen
den alten Stufen 2–10; `stufe` bleibt als abgeleiteter Kompatibilitätswert erhalten.
Ein Zimmerkauf prüft den festen Bauplatz des Gebäudes (`max-raeume`).

**Anlagen und echte Voraussetzungen.** Fünf Funktionsräume kosten je einen Bauplatz:
Büro (500 €), Fotostudio (8.000 €), Filmstudio (40.000 €), Gastraum (25.000 €) und
Hotel (250.000 €). `maxRaeume = max(Gebäudewert, vorhandene Zimmer + gebaute Anlagen)`
erhält Altbestände. Ausstattung prüft `upgradeFehlt`: Ladenausstattung braucht den
Sexshop, Buchhaltung das Büro, Studio-Technik das Fotostudio, Kulisse/Schnitt/Werbung
das Filmstudio, VIP/Lounge den Gastraum, Wäscherei/Chauffeur das Hotel. Personal ist
über `CHARAKTER_BEREICH` an Büro, Fotostudio, Filmstudio, Gastraum oder Hotel gebunden
und braucht ein freies Zimmer; ohne Bereich oder Ruf erscheint ein natürlicher
Sperrgrund. Filmgenres hängen nur noch am Ruf; `filmBereitInfo` verlangt Fotostudio,
Filmstudio, Kamera und Licht. Der Schwarzmarkt braucht Sexshop, Büro, Ruf 45 und ein
Produkt im Laden; `schwarzStufe` bleibt der physische Ausbau. Erfolge, Szene-Aktionen
und Meldungen beziehen sich auf Gebäudeindex, Anlagen und Ruf. Der Unternehmensstatus
(`CHEF`) steigt automatisch aus Aktionen, Räumen, Büro, Filmen, Ruf und Hotel – ohne
XP, ohne Aufstiegsknopf.

**Oberfläche.** Kopfzeile und Startbildschirm zeigen das Gebäude („Kleines Haus ·
2 Zimmer“); der Starttext erklärt den Aufbau. Der Haus-Tab zeigt Grundriss,
Zimmer, Funktionsraum-Karten mit Bauplätzen, Immobilien und Ausstattung. Nicht
vorhandene Räume bieten keine Funktionen und erklären ehrlich, was fehlt. Sichtbare
XP- und Stufenanzeigen sind entfernt; bestehende Wirtschafts-, Personal-, Film- und
Schwarzmarktregeln bleiben erhalten.

**Migration.** `laden` übernimmt `gebaeude` oder leitet es aus `stufe` ab, ergänzt
`anlagen` aus alten Studio-Upgrades, Filmen, `sexshopBesitz`, `berndRang` und
`schwarzStufe`, setzt `zimmer` mindestens auf 2 und prüft den Unternehmensstatus.
Charaktere, Porträts, Raumzuordnungen, Ränge, Erfolge und Filme bleiben erhalten.

**Geprüft.** `node --check` für Kern und Oberfläche grün. Playwright/Chromium
1280 × 950 und 390 × 844: **40/40 Prüfungen grün, 0 Konsolen-/Seitenfehler, 0 px
Überlauf.** Geprüft wurden Neustart (Kleines Haus, 2/4 Zimmer), fünftes Zimmer
(`max-raeume`), Personal mit/ohne Zimmer, Nina ohne Büro, Geschäftshaus, Büro,
Bernd, Sexshop-Produkt ohne Stufensperre, Fotostudio, ehrliche ROSA-Sperre,
Filmstudio, Filmstart, Gastraum, Hotel, VIP-Bedingung, Unternehmensstatus ohne XP,
Altstand-Migration (Stufe 4 → Freudenhaus, 5 Zimmer, Büro/Studios, Charakter,
Raum, Porträt, Rang, Film, Schwarzmarkt) und Sichtprüfung von fünf Screenshots.
Dabei fiel ein falscher ROSA-Hinweis („ab Etablissement“ trotz vorhandenem
Fotostudio) auf; er zeigt jetzt den tatsächlich nächsten nötigen Raum. **Nicht
geprüft:** echtes Android-Gerät oder Emulator.

**Spiegel.** Beide Ablagen bytegleich nachgezogen; keine Commits, keine Veröffentlichung.

## Rotlicht Tycoon: Frischprüfung und Vereinfachung (17.12.2026)

**Gebäude- und Raumlogik.** `gebaeudeNaechsteMit` bündelt die Suche nach dem
nächsten Gebäude mit einem Funktionsraum; `anlageFehlt`, die Haus-Karten und
`filmBereitInfo` nutzen sie. `filmBereitInfo` liefert den Hinweis auf den
nächsten fehlenden Raum jetzt selbst, statt ihn in der Oberfläche mehrfach zu
berechnen. Fehlt das Gebäude für einen Raum, kennzeichnet die Oberfläche die
Karte mit „GEBÄUDE FEHLT“ statt „PLATZ FEHLT“; der doppelte Standort-Hinweis
ist entfernt.

**Personal.** `charakterEinstellen` prüft über `charakterFehlt` dieselben
Bedingungen wie der Markt (Bereich/Gebäude, Ruf, freies Zimmer) und baut die
Sperrgründe nicht mehr doppelt nach. Die alte Regel „zur Not Straße“ ist nur
noch ein Kommentarrest gewesen und ist bereinigt; das bestehende Verhalten
mit Zimmerbegrenzung bleibt.

**Altcode und XP-Reste.** Entfernt: `chefXp`, `chefSeen`, der ungenutzte
`altOhneChef`, die leeren No-ops `chefXpGeben`/`chefXpPruefen`, der alte
`chefBefoerdern`-Knopfpfad, XP-Felder in Auftragsbelohnungen, der tote
`ab.stufe`-Zweig in Szene-Anforderungen, tote Stufen-Zweige in Produkt- und
Set-Karten sowie die nicht mehr genutzten CSS-Blöcke `.chef-xp`,
`.stufe-chip`, `.fortschritt` und `.chef-streifen`. Sichtbare Texte heißen
jetzt „Sicherheitstechnik ausgebaut auf 1“ und „Alarmanlage, Ausbau, Risiko“.
Kompatibilitätsfelder wie `stufe`, `STUFEN`, `chefRang` und Erfolgs-IDs bleiben
für alte Spielstände erhalten; Preise, Faktoren und Wirtschaftsformeln sind
nicht verändert.

**Migration.** Zusätzlich zu Sexshop/Bernd/Schwarzmarkt und Studio-Upgrades/
Filmen setzt vorhandene Ausstattung jetzt auch die passenden Räume voraus:
Buchhaltung → Büro, VIP/Lounge → Gastraum, Wäscherei/Chauffeur → Hotel.
Alte `chefXp`/`chefSeen`-Felder werden ignoriert; Charaktere, Porträts, Räume,
Personalzuordnungen, Ränge und Filme bleiben erhalten. Speichern schreibt
keine XP- oder `chefSeen`-Felder mehr.

**Geprüft.** `node --check` für Kern und Oberfläche grün. Playwright/Chromium
auf PC 1280 × 950 und Mobil 390 × 844: **18/18 Prüfungen grün, 0 Konsole-/Seitenfehler,
0 px Überlauf.** Geprüft wurden Neustart (Kleines Haus 2/4), fünftes Zimmer
(`max-raeume`), fünfte Person (`zimmer`), Nina ohne Büro (`bedingung`),
Geschäftshaus/Büro/Bernd/Sexshop, Filmhinweise, ROSA-Sperre, Filmstart,
Gastraum/Marco, Hotel/Carla, Migration (Stufe 5 mit Buchhaltung/VIP/Wäscherei
→ Etablissement mit Büro/Gastraum/Hotel; alter Studio-/Filmstand → Freudenhaus
mit Fotostudio/Filmstudio; Charakter, Raum, Porträt, Rang erhalten),
Speichern/Laden ohne XP-Felder sowie keine sichtbaren XP-/Stufen-Texte in sechs
Bereichen. **Nicht geprüft:** echtes Android-Gerät oder Emulator.

**Spiegel.** Beide Ablagen bytegleich nachgezogen; keine Commits, keine Veröffentlichung.

## 10.000: Große Straße erkannt (17.12.2026)

**Fehler und Ursache.** `punkte` wertete bei 1–2–3–4–5–6 nur die einzelne 1
und 5 (150 Punkte); `buchung` legte nur diese beiden Würfel beiseite. Die
Kombination galt daher nicht als eigene Straße und brachte nicht 1.000 Punkte.

**Änderung.** `istGrosseStrasse` in `zehntausend-regeln.js` erkennt alle sechs
Zahlen 1 bis 6 genau einmal in beliebiger Reihenfolge. `punkte` prüft die
Straße vor Einzelwerten und Pasches (1.000), `hatPunkte` liefert true,
`buchung` legt alle sechs Würfel gemeinsam beiseite (auch wenn 1 und 5 in
demselben Wurf schon gesichert waren). Die Oberfläche markiert alle sechs
Würfel als gültig, der Bot wählt die Straße, Regelblatt und „So geht's“ nennen
sie. Die Connector-Kopien (`connector`, `connector-online`) erkennen die Straße
in `ztSichere`/`ztHatPunkte`; der Prüfvektor enthält beide Reihenfolgen. Alle
anderen Wertungen bleiben unverändert.

**Geprüft.** `node arbeit/zehntausend_regeln_pruefen.js`: **753 Fälle grün**
(17 Vektor-Fälle inkl. 1–2–3–4–5–6 und 6–3–1–5–2–4, alle 720 Reihenfolgen,
Teilfolge 1+5 → 1.000, Bestandswerte). `go test -run 'TestZehnTausend' .` in
`spiele/connector` und `spiele/connector-online` grün. Playwright/Chromium
1280 × 950: **19/19 Ablaufprüfungen grün, 0 Konsolen-/Seitenfehler** (Straße
antippen und sichern → 1.000 auf dem Konto; Weiterwürfeln → alle sechs zurück,
Zug bleibt 1.000, Sichern möglich; 1 und 5 zuerst, dann ergänzen; Bot sichert
1.000). **Nicht geprüft:** echtes Android-Gerät oder Online-Partie im Browser
(der Server ist über die Go-Tests abgedeckt).

**Spiegel.** Bytegleich nach `Documents/GitHub/Homepage` kopiert; keine Commits,
keine Veröffentlichung.
## Schlangen und Leitern: Spielstile, Bot und Einstellungen (18.12.2026)

**Änderung.** `spiele/brettspiele/schlangen/schlangen.html` bietet vor Spielbeginn die Spielmodi „Gegen Bot“ und „Mehrspieler“ (2–4 Spieler), die Spielstile `normal`, `maedchen` und `buben` sowie den lokalen Bot-Betrieb. Der Startbildschirm zeigt Modus, Spielerzahl und Stil; die Wahl wird über `TGStil` abgebildet (`normal` ↔ `klassisch`) und wirkt auch im laufenden Spiel und im Connector-Rahmen. Bot und Mehrspieler nutzen unverändert `zugMachen`, Würfel 1–6, Leitern/Schlangen und Feld 100 genau. Eine Bot-Schwierigkeit entfällt bewusst, weil das Spiel keine Entscheidungen kennt; der Hinweis nennt das. Die API 2.0 kennt `modus`, `botDran`, `bot` je Spieler und `aktion("stil")`; bestehende Online-Brücke `/api/schlangen` und Connector bleiben erhalten.

**Geprüft.** `node --check` beider Inline-Skripte grün. Playwright/Chromium 1280×800 und 390×844: Start/Modi/Stile, Stilwechsel im Spiel, Bot (automatischer Wurf, Zuganzeige, Pause/Resume, komplette Partie bis Feld 100 mit 45 Zügen, Runde 2), Mehrspieler mit 3 Spielern reihum, API-Validierung, Mobil ohne Querscrollen, 0 JS-Fehler. Online mit Connector-Server: 4 Züge synchron (`tick=4`, Positionen `[10,10]`), Stilwechsel im laufenden Spiel; Connector-Rahmen: lokaler Start, Stilwechsel klassisch/maedchen/buben und Bot im Rahmen. `go test -run Schlangen ./...` im Connector grün. **Nicht geprüft:** echtes Android-Gerät/Emulator.

**Spiegel.** Bytegleich nach `Documents/GitHub/Homepage` kopiert; keine Commits, keine Veröffentlichung.
## SameGame: Stilauswahl auf der Startseite (18.12.2026)

**Änderung.** Nur `spiele/samegame/samegame.html`: Die Start-Einstellungen `#startEinstellungen` enthalten direkt nach `SPIELMODUS` die neue Gruppe `SPIELSTIL` mit `Normal`, `Mädchen`, `Buben` (`data-wert` = `normal`, `maedchen`, `buben`). Sie nutzt die vorhandene Stil-Implementierung (`STIL_NAMEN`, `stilSetzen(name, merken)`, `TGStil`/`tg-stil`); die bisherigen Gruppen und der Einstellungsdialog bleiben unverändert (26 Knöpfe = 23 alte + 3 Stil). Die Gruppe wird über `baueGruppen`/`optionenFuer("stil")` gezeichnet, zeigt den aktiven Stil aus `stil` (nicht aus `einst`) und ruft beim Klick `stilSetzen(wert, true)`. Ein Stilwechsel aktualisiert `body[data-stil]`, `theme-color`, die Markierung, die Vorschau und ein laufendes Spiel; die Auswahl bleibt bei neuem Spiel, Einstellungs-Neustart, Stop/Startseite, Neuladen und im Connector erhalten. Keine Spiellogik, keine anderen Spiele, keine Online-Payload-Felder geändert.

**Geprüft.** Playwright/Chromium 1280×900 und 390×844: `stil_test.js` **62/62 grün**, 0 Konsolen-/Seitenfehler. Startseite: Stilreihe PC `y=396`, `h=42`; Handy drei Knöpfe `113×48 px` bei `y=314–362` ohne Scrollen, `scrollWidth=390`, kein Quer-Scrollen. Alle drei Stile sofort umgestellt (`body[data-stil]`, `html[data-stil]`, `tg-stil`, `theme-color`), Start gestartet, `Neues Spiel` (Runde 2), Einstellungen anwenden, Stop und Neuladen erhalten. Spielfeld-Fläche je Stil: normal `rgba(217,188,124,0.094)`, maedchen `rgb(240,191,211)`, buben `rgba(255,255,255,0.08)`; Wechsel während laufendem Spiel ändert Fläche und Kachel-Schatten. Bisherige SameGame-Regression `ui_test.js` **60/60 grün** (alle Größen, Schwierigkeiten, Formen, Darstellungen, Themen, Solo/Lokal, Mobil). Connector lokal: alle drei Stile im Rahmen übernommen, Wechsel `maedchen`→`buben` ohne Neuladen, Wahl im Spiel zentral übernommen. Online mit Connector (zwei Browser, Test an aktuellen Einladungsablauf angepasst): `online_test.js` **47/47 grün**, A=`maedchen`, B=`buben`, Stilwechsel im Connector während laufender Partie auf `normal` ohne Neustart synchron (`rev=4`), komplette Partie bis Ende gespielt. **Nicht geprüft:** echtes Android-Gerät oder Emulator.

**Spiegel.** `samegame.html` und Doku bytegleich nach `Documents/GitHub/Homepage` kopiert (`SHA-256 27f83fe7173e1f3fa036f01266e2bd5367a561a458446883726016f39c183002`); Sicherung `arbeit/temp/samegame-start-2026-12-18/samegame.html`; keine Commits, keine Veröffentlichung.

## Sudoku: Stilauswahl auf dem Startbildschirm (18.12.2026)

**Änderung.** Nur `spiele/sudoku/sudoku.html`: Der Startbildschirm enthält direkt vor der Schwierigkeitsauswahl `#startStufen` den sichtbaren Block `SPIELSTIL` mit `#startStil` und den drei Knöpfen `Normal`, `Mädchen`, `Buben` (`data-stil` = `normal`, `maedchen`, `buben`, `aria-pressed`). Die Auswahl nutzt die vorhandene Stil-Implementierung (`STIL_ALIASE`, `stilSetzen(name, merken)`, `TGStil`/`tg-stil`, `html[data-stil]`); `stilMarkieren()` setzt die aktive Markierung, ein Klick ruft `stilSetzen(wert, true)` und schreibt die Zentralwahl (`normal` ↔ `klassisch`). `stilSetzen` aktualisiert weiter `theme-color`; die bestehende `theme-color`-Nachführung setzt bei externem Stilwechsel das lokale `html[data-stil]` erneut auf `normal`/`maedchen`/`buben`, damit auch der Connector-Wechsel auf Klassisch die normale Sudoku-Gestaltung behält. `start({stil})` übernimmt die Stilvorgabe weiter und merkt sie zentral; `zeigeStart()` markiert die Auswahl erneut. Schwierigkeitsauswahl, Bestzeiten, Regeln, Rätselmechanik, API-Felder und Online-Ablauf bleiben unverändert; keine anderen Spiele bearbeitet.

**Geprüft.** Playwright/Chromium 1280×900 und 390×844: `stil_test.js` **53/53 grün**, 0 Konsolen-/Seitenfehler. Startseite PC: drei Stilknöpfe `149×42 px` bei `y=445–487`, Startfläche `760×672 px` (`y=6–678`), `scrollWidth=1280`; Handy: drei Knöpfe `112×48 px` bei `y=365–413`, Startfläche `378×750 px` (`y=6–756`), `scrollWidth=390`, kein Quer-Scrollen. Alle drei Stile sofort umgestellt (`html[data-stil]`, `tg-stil`, `theme-color`, aktive Markierung): Startflächen normal `rgb(15,43,35)`, maedchen `rgb(255,246,250)`, buben `rgb(17,19,22)`; Vorschauzahlen `rgb(232,205,142)` / `rgb(143,36,80)` / `rgb(200,255,61)`; `theme-color` `#0b241d` / `#f7a6d4` / `#0a0d10`. Im Spiel je Stil verschieden: Spielfläche `rgb(15,43,35)` / `rgb(255,246,250)` / `rgb(17,19,22)`, freie Zahlen `rgb(232,205,142)` / `rgb(143,36,80)` / `rgb(200,255,61)`, Ziffernblock `rgb(18,49,42)` / `rgb(255,246,250)` / `rgb(27,30,35)`, Vorgabenzahlen `rgb(247,239,216)` / `rgb(58,15,36)` / `rgb(230,233,236)`. Stil bleibt bei Spielstart, „Neues Spiel“ (neues Rätsel), Menü/Startseite, API-Start, Neuladen und zentralem Wechsel während laufender Partie erhalten; Schwierigkeiten Leicht/Mittel/Schwer (44/36/29 Vorgaben) und Auswahlfeld funktionieren weiter. Connector lokal: alle drei Stile im Sudoku-Rahmen übernommen, Wechsel `maedchen`→`buben`→`normal` ohne Neuladen, Stilwahl im Rahmen zentral übernommen, Spielstart und „Neues Spiel“ im Rahmen mit Stil. Bisherige Sudoku-Regression an den aktuellen Connector-Einladungsablauf angepasst: **37/37 grün**, 0 Konsolenfehler (Solo inkl. Notizen, Fehler, Pause, Menü; Online kooperativ mit vorbereiteter Einladung Stufe Leicht = 44 Vorgaben, A=`maedchen`, B=`buben`, Stilwechsel A→`normal` während laufender Partie ohne Änderung von `rev=4`, kompletter gemeinsamer Partie bis Erfolg, „Neue Runde“ behält Stile). **Nicht geprüft:** echtes Android-Gerät oder Emulator.

**Spiegel.** `sudoku.html` und Doku bytegleich nach `Documents/GitHub/Homepage` kopiert (`SHA-256 d5b80ec428da01601e334a06f5fbb5f27bda687a702174e988f388fad47dda04`); Sicherung `arbeit/temp/sudoku-start-2026-12-18/sudoku.html`; keine Commits, keine Veröffentlichung.

## Gecko Shooter: Waffensteuerung, Nachladen, Gegner und Grafik (18.12.2026)

**Änderung.** Nur `spiele/arcade/gecko-shooter/`: `js/spiel.js`, `gecko-shooter.html`, `gecko-shooter.css`, `js/lader.js` (`VERSION` 2), `README.md` sowie sechs SVG-Dateien (`assets/{normal,buben,maedchen}/vordergrund.svg`, `assets/normal/hintergruende/hof.svg`, `assets/buben/hintergruende/friedhof.svg`, `assets/maedchen/hintergruende/wolkenland.svg`). Keine anderen Spiele, keine Connector- oder Online-Dateien geändert.

**Waffensteuerung.** Die Begrenzung des Drehwinkels auf ±90° ist entfernt. Die Waffe dreht am Griff unten in der Mitte (`gunX = Feldmitte`, `gunY = Feldhöhe − 2`) bis an beide Bildschirmränder; der Zielpunkt wird nur auf die Höhe des Drehpunkts begrenzt, damit die Waffe am unteren Rand nicht kopfüber kippt. Der Griff sitzt als Drehpunkt im Bild (`0,36 × Breite`, `0,59 × Höhe`), der Rückstoß läuft entlang des Laufs, das Mündungsfeuer sitzt am tatsächlichen Laufende. Maus und Touch nutzen denselben Pointer-Pfad ohne Glättung oder Nachlauf. `zustand()` liefert zusätzlich `waffenWinkel`, `waffenPosition` und `nachladeFortschritt`.

**Nachladen.** Sobald das Magazin leer geschossen ist, startet das Nachladen sofort automatisch (wenn Reserve vorhanden ist); `R`, der Nachladen-Knopf und `aktion("nachladen")` funktionieren weiter. Während des Nachladens blockiert `schiessen()` jeden Schuss (`grund: "nachladen"`), danach werden Schuss-Cooldown und Nachladezustand sofort zurückgesetzt. Die Waffe senkt sich sichtbar ab, das Magazin fährt aus dem Griff und zurück (bei der Doppelläufigen wandert eine Patrone ins Patronenlager), dazu ein Fortschrittsbalken mit Prozentanzeige am unteren Rand. HUD (`NACHLADEN 26 %` + Ladebalken) und Nachladen-Knopf (`Lädt 26 %`) zeigen den Fortschritt; nach Abschluss erscheint kurz „GELADEN“. Das Spielprinzip und alle Munitionsregeln (inklusive Präzisionsmodus ohne Reserve) bleiben unverändert.

**Gegnerverhalten.** Eine gemischte Reihe wählt je Ziel eines von fünf Verhalten: `flug` (Durchqueren mit wechselnder Geschwindigkeit und den vier Bahnen `welle`, `gerade`, `bogen`, `diagonal`), `busch` (plötzlich hinter einem Busch hervorschauen, kurz halten, abtauchen), `deckung` (schnell hinter Baum/Grabstein auftauchen und wieder verschwinden), `kopf` (nur kurz den Kopf über der Deckung zeigen) und `ueberraschung` (seltener Gast, nur kurz sichtbar, 1,5-fache Punkte). Jedes Ziel hat eine Tiefe von 0,5 bis 1,38; Größe, Tempo und Dunst skalieren damit, die Zeichenreihenfolge läuft von fern nach nah. Hervorschauende Ziele werden an der Deckungskante beschnitten und sind nur oberhalb der Kante treffbar; versteckte Ziele können nicht getroffen werden. Treffer zeigen Ring, Funken, Federn, kurzes Aufblinken und Rückstoß; Abschüsse fallen mit Taumel- und Fallanimation hinter die Deckung. Alle drei Welten nutzen dieselben Verhaltensweisen.

**Grafik.** Die drei Hintergründe wurden um Himmelsschichten, Wolken, Sonne/Mond, ferne Hügel, Bäume, Zaun, Feldwege, Blumen, Vögel, Fledermäuse, Gräber, Kürbisse, Schloss, Regenbogen und schwebende Inseln erweitert. Die drei Vordergründe wurden als mehrschichtige Deckung neu aufgebaut (Büsche, Holzzaun, Blumen, Grabsteine, Kreuze, Kürbisse, toter Baum, Pastellhügel, große Blumen) und beginnen an der Deckungskante, sodass Bild und Trefferprüfung übereinstimmen. Im Canvas kommen Lichtstrahlen, Dunst, Pollen, Glühwürmchen, schwebende Funken, weiche Ziele-Schatten und Tiefenalpha hinzu; die Atmosphären-Gradienten werden je Größe zwischengespeichert, die Pixeldichte ist auf 2 begrenzt. `lader.js` `VERSION` steht auf 2.

**Geprüft.** `node --check js/spiel.js` grün, alle sechs SVGs valide. Playwright/Chromium auf PC 1280×800 und Smartphone 390×844 (Touch, DPR 2): **0 Konsolen-/Seitenfehler, 0 Grafikwarnungen**. Waffe PC: links `−2,63 rad` bei mittlerer Höhe, rechts `−0,51 rad`, unten links `−3,1346 rad`, unten rechts `−0,0070 rad`, Mitte oben `−1,5708 rad`; Drehpunkt `(626, 630)` im Feld `1252×632`. Mobil: links unten `−2,9707 rad`, rechts unten `−0,1709 rad`, Drehpunkt `(190, 667,7)` im Feld `380×670`; Touch-Schuss senkt Munition `10 → 9`. Nachladen PC (Pistole): 12. Schuss → Magazin 0, `nachladen=true`, HUD `NACHLADEN 26 %`, Balken 26 %, Knopf `Lädt 26 %`; Schuss währenddessen `geschossen=false`, `grund="nachladen"`, `schuesse` bleibt 12; bei 89 % Fortschritt; nach 1,1 s Magazin 12 / Reserve 36, HUD `12 / 36`, Balken aus, Knopf `Nachladen`, sofortiger Schuss `geschossen=true`. Doppelläufige: nach 2 Schuss automatisch `nachladen=true` (HUD `NACHLADEN 7 %`). Nachladen per Knopf: `Lädt 15 %`. Mobil: HUD `NACHLADEN 77 %` einzeilig (Höhe 9 px), Balken `83×3 px`, Knopf `Lädt 77 %`, `scrollWidth=390`, danach `12 / 36`. Gegner (20 s, Extrem, Welt normal): Flug 946, Busch 98, Deckung 57, Kopf 56, Überraschung 16 Proben; Bahnen Welle 170, Gerade 363, Bogen 213, Diagonal 200; Tiefe 0,54–1,34. Huhn: Basis 135,2 px, Tiefe 0,77–1,10 → Breite 104,1–148,7 px; Ente: Basis 130,2 px, Tiefe 0,73–1,34 → 95,0–174,5 px; Hahn: Basis 147,7 px, Tiefe 0,54–1,13 → 79,8–166,9 px. Busch: y 501 → 467 → 514, x konstant, verschwunden; Kopf: y 507 → 482 → 516; Deckung (früherer Lauf): y 507 → 469 → 522; Überraschung 0,84 s sichtbar. Schuss auf verstecktes Ziel: kein Treffer; Schuss auf sichtbares Versteckziel bei y 470,32: Treffer; Schuss auf Überraschung: Treffer. Buben und Mädchen: alle fünf Verhalten in je 11 s beobachtet. Welten normal/buben/maedchen starten und zeichnen. Bildrate über 3 s: PC 60,1 fps, Mobil 54,0 fps. API-Regression: Version 2.0.0, `whenReady`, Fehlercodes, Start/Pause/Resume/Stop und Schusssperre nach Stop grün. **Nicht geprüft:** echtes Android-Gerät oder Emulator.

**Spiegel.** Alle geänderten Dateien und die Doku bytegleich nach `Documents/GitHub/Homepage` kopiert; keine Commits, keine Veröffentlichung.
