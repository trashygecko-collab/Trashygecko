# Prüfbericht: Cabo – Grundüberarbeitung

Stand: 17. Dezember 2026 · Arbeitsordner: `C:\Users\DarkP\Documents\Homepage` ·
Nicht committet, nicht gepusht, nicht veröffentlicht.

## 1. Auftrag, Umfang und Sicherung

Überarbeitet wurden ausschließlich die sieben Cabo-Dateien in
`spiele/kartenspiele/cabo/`:

`regeln.js`, `bot.js`, `spiel.js`, `cabo.html`, `pruefen.js`, `ui-pruefen.js`,
`README.md` – zusätzlich neu: `PRUEFBERICHT.md`.

Vor der ersten Änderung wurden alle sieben Ausgangsdateien außerhalb des
Projekts gesichert nach:

`C:\Users\DarkP\Documents\arbeit\sicherung\cabo-grundueberarbeitung-2026-12-17\`

Andere Spiele, der Connector und die Startseite wurden nicht verändert. Für Cabo
gab es keine Online- beziehungsweise Connector-Anbindung; daran wurde nichts
geändert.

## 2. Regelrecherche und gewählte Fassung

### 2.1 Quellen

- Offizielle Spielregeln: <https://www.cabogame.com/how-to-play>
- Offizielles Regelheft **Bezier Games, Cabo Second Edition (2019)**:
  `board-game-rules.com/wp-content/uploads/2025/01/cabo-second-edition_Official-Rules.pdf`
- Deutsche Kurzanleitung: <https://www.hall9000.de/rubriken/spiele/kurzspielregeln/cabo.pdf>
- Deutsche Regelerklärung: <https://www.boardgamez.de/spiele/cabo>
- Weitere vergleichende Quellen: Wikipedia (Cabo), rulespal, cardrulesplus,
  whatsericplaying, spielregeln.de sowie das ältere deutsche Regelheft von
  Smiling Monster.

### 2.2 Gewählte Variante und Abgrenzung

Die Ausgangsdateien verwiesen bereits auf **Bezier Games, 2. Ausgabe 2019**.
Deshalb wurde genau diese Fassung durchgehend verbindlich umgesetzt; die
Regeln wurden nicht zwischen Editionen gemischt.

Abweichende oder verbreitete andere Fassungen (nicht verwendet):

- ältere deutsche Kartenblätter mit anderer Kartenverteilung,
- Nachmischen des Ablagestapels bei leerem Nachziehstapel,
- Wertungen, bei denen auch Nicht-Ansager mit kleinster Summe 0 bekommen,
- Kamikaze auch mit zusätzlichen Karten,
- andere Startspieler-Regeln für die Folgerunde.

## 3. Vollständige Regelübersicht (umgesetzte Fassung)

| Bereich | Regel in dieser Umsetzung |
| --- | --- |
| Spieler | 2 bis 4; eine menschliche Hand, übrige Sitze Bots |
| Deck | 52 Karten: 0 und 13 je zweimal, 1–12 je viermal; 0 ist bester, 13 schlechtester Wert |
| Aufbau | Jeder erhält vier verdeckte Karten an festen Plätzen; oberste Karte des Reststapels liegt offen als Ablage |
| Erster Startspieler | zufällig in Runde 1 |
| Startblick | Jeder sieht geheim genau zwei eigene Karten an; Reihenfolge der Plätze bleibt unverändert |
| Zugarten | Genau eine: vom Nachziehstapel ziehen, oberste Ablagekarte nehmen oder CABO ansagen |
| Vom Stapel gezogen | Geheim ansehen; dann offen abwerfen, gegen eine eigene Karte tauschen, Satz nutzen oder – bei 7–12 – Aktion nutzen |
| Ablage nehmen | Karte muss gegen eine eigene Karte oder einen Satz getauscht werden; keine Aktion; in der Auslage bleibt sie offen |
| PEEK (7, 8) | Eine eigene verdeckte Karte geheim ansehen; Karte bleibt verdeckt; Aktionskarte kommt offen auf die Ablage |
| SPY (9, 10) | Eine verdeckte Karte eines Mitspielers geheim ansehen; Karte bleibt verdeckt; Aktionskarte kommt offen auf die Ablage |
| SWAP (11, 12) | Eine eigene Karte blind mit einer gegnerischen tauschen; keine Karte wird aufgedeckt; Offenlage/Verdecktheit bleibt bei der jeweiligen Karte; bekanntes Wissen wandert mit; Aktionskarte kommt offen auf die Ablage |
| Satz | Zwei bis vier eigene Karten gleichen Werts gegen die gezogene Karte |
| Satz erfolgreich | Gewählte Karten auf die Ablage; gezogene Karte auf den ersten Satzplatz; übrige Plätze werden leer |
| Satz misslungen | Gewählte Karten bleiben offen an ihrem Platz; gezogene Karte kommt ans Ende der Reihe (von Ablage offen, vom Stapel verdeckt); ab drei gewählten Karten zusätzlich eine ungesehene verdeckte Karte vom Stapel |
| CABO | Einmal je Runde im eigenen Zug, bevor eine Karte gezogen wurde; alle anderen sind noch genau einmal dran, danach endet die Runde; Ansager ist nicht noch einmal dran |
| Nachziehstapel leer | Runde endet sofort; kein Nachmischen |
| Wertung ohne/ mit CABO | Jeder erhält seine Kartensumme. Wer CABO rief: 0 bei kleinster oder geteilter kleinster Summe, sonst Summe + 10. Nicht-Ansager erhalten immer ihre Summe |
| Kamikaze | Nur mit genau zwei 12ern, beiden 13ern und keinen weiteren Karten: 0 für diesen Spieler, je 50 für alle anderen |
| Genau 100 | Einmal je Spieler Rückfall auf 50; beim zweiten Mal bleiben 100 stehen |
| Spielende | Sobald jemand mehr als 100 Punkte hat; Sieger mit kleinster Gesamtsumme, bei Gleichstand entscheidet die letzte Runde |
| Nächste Runde | Startspieler mit niedrigsten Rundenpunkten; bei Gleichstand im Uhrzeigersinn der Nächste zum bisherigen Startspieler (Abstand 0 zählt mit) |
| Wissen | Verdeckte Werte sind nur über Startblick, eigenes Ziehen, PEEK, SPY, SWAP-Wissensübertragung oder offene Karten sichtbar |

## 4. Codeuntersuchung: gefundene Abweichungen und Fehler

### 4.1 Fachliche Fehler in der alten Fassung (Priorität hoch)

1. **Leerer Nachziehstapel:** Statt sofortigem Rundenende wurde nachgemischt.
2. **Wertung:** Auch Nicht-Ansager mit kleinster Summe bekamen fälschlich 0;
   die 2.-Ausgaben-Regel „nur der Cabo-Rufer wird bei kleinster Summe 0, sonst
   Summe + 10“ war nicht sauber getrennt.
3. **Startspieler der Folgerunde:** Wurde nach Gesamtpunkten beziehungsweise
   zufällig bestimmt statt nach den Rundenpunkten mit dem Uhrzeigersinn-Tiebreak.
4. **Kamikaze:** Wurde auch mit zusätzlichen Karten anerkannt; die 2. Ausgabe
   verlangt genau zwei 12er und beide 13er ohne weitere Karten.
5. **Satz mit Ablagekarte:** Offene Karten von der Ablage verloren beim Satz
   beziehungsweise Fehlversuch ihren Offenstatus.
6. **Wissensleck im Protokoll:** Notizen nannten verdeckt gezogene Werte, die
   andere Spieler nicht kennen durften.
7. **PEEK/SPY-Ziele:** Offen liegende Karten waren als Ziele erlaubt, obwohl
   PEEK/SPY nur verdeckte Karten betreffen.
8. **SWAP:** Bekanntes Wissen wurde nicht korrekt mitgeführt; der Bot nutzte
   bekannte gegnerische Karten nicht sinnvoll für einen Tausch.

### 4.2 Darstellung und Bedienung der alten Fassung (Priorität hoch/mittel)

1. **Karten zu klein:** Gegnerkarten etwa 16×23 px, eigene Karten etwa 69×98 px
   auf dem Smartphone; Aktionskarten zeigten nur Zahlen, keine Aktionsnamen.
2. **Falscher Starttitel:** Auf dem Startbildschirm stand „Smiling Monster“
   statt Cabo.
3. **Bot zu schwach:** Keine sinnvolle Nutzung von PEEK/SPY-Wissen, schwache
   Satz-, Tausch- und CABO-Heuristik, kaum unterscheidbare Stufen.
4. **Bedienung/Rückmeldung:** Zu kleine Aktionen, unklare Aktionsauswahl und
   kein durchgängig sichtbarer Regelknopf.

### 4.3 Beim neuen Oberflächentest gefundene und sofort behobene Fehler

1. **Startblick:** Nach zwei angesehenen Karten wurden noch nicht angesehene
   Karten weiterhin als wählbar markiert; ein Klick erzeugte einen Fehler.
   Behoben: Wählbarkeit endet nach zwei Blicken.
2. **Regelblatt vom Start aus:** Das Regelblatt lag in der Ebenenreihenfolge
   hinter dem Startblatt und war nicht bedienbar. Behoben durch
   `z-index: 70`; der Schließen-Knopf bleibt nun beim Scrollen sichtbar.
3. **Desktop mit zwei Gegnern:** Die Gegnerkarten liefen aus ihrem Feld heraus
   und überlappten die Karten des Nachbarn. Behoben durch angepasste
   Höchstbreiten der Gegnerfelder.
4. **320×568:** Größere Karten führten zu Überlappungen und dazu, dass Chrome
   das Layout auf 442 px verbreiterte (kleiner wirkende Karten). Behoben durch
   ein eigenes Layout für sehr kleine Höhen (einreihige Gegnerkarten, kompakte
   Abstände/Knöpfe) sowie Korrektur der CSS-Spezifität.
5. **Konsole:** Fehlende Favicon-Anfrage erzeugte einen 404-Konsolenfehler.
   Behoben durch ein leeres Inline-Favicon.
6. **Tippfehler im Regeltext:** „simply“ → „einfach“, doppelte CSS-Angabe
   bereinigt.

## 5. Umsetzung im Einzelnen

- **`regeln.js`:** Neu geschriebene, einzige Regelquelle der 2. Ausgabe mit
  `neuesSpiel`, `anschauen`, `ziehen`, `vonAblage`, `zurueck`, `tauschen`,
  `abwerfen`, `satz`, `aktion`, `cabo`, `werten`, `weiter`, `sicht` sowie
  `testZustand` für Prüfungen. Öffentliche Notizen nennen keine verdeckten
  Ziehwerte. `sicht(g, sitz)` liefert nur erlaubte Informationen; fremde
  verdeckte Karten haben `wert: null`.
- **`bot.js`:** Drei Stufen (leicht, mittel, schwer). Entscheidungen beziehen
  sich ausschließlich auf `sicht()`: bekannte eigene Werte, PEEK/SPY-Wissen,
  bekannte Gegnerkarten für SWAP, Satzchancen, Ersetzungs- und Ablegeheuristik
  sowie CABO-Zeitpunkt. Kein Zugriff auf `g.spieler[].hand`, `g.deck` oder
  fremdes Wissen.
- **`spiel.js`:** Neu geschrieben. Board-Anzeige aus `sicht()`, große Karten mit
  Wert, Aktionsname und Kurztext, „gemerkt“-Markierung ohne Wert, Stapel,
  offene Ablage, gezogene Karte, klare Zugknöpfe, PEEK-/SPY-/SWAP-Modi,
  Satzauswahl, Mausziehen, Startblick-/Aktions-/Satzfehlerblätter,
  Ergebnisblatt mit direkter Folgerunde und neuer Partie, Bot-Takt mit
  Notfallaktion, Regelknopf, Escape/Backdrop-Schließen.
- **`cabo.html`:** Neue Gestaltung mit großen Karten, getrennten Bereichen für
  Gegner, Tisch und eigene Auslage, kompakten Layouts für 390×844, 1280×800
  sowie kleinen Größen; Aktionsnamen **PEEK**, **SPY**, **SWAP** und Kurztexte
  direkt auf der Karte; vollständiges Regelblatt; eigenes Favicon.
- **Aktionsbeschriftungen auf der Karte:** PEEK „Eigene Karte ansehen“, SPY
  „Gegnerkarte ansehen“, SWAP „Blind tauschen“.
- **`pruefen.js`:** 210 Prüfungen: Deck und Kartenwerte, Wissen/Geheimhaltung,
  alle Aktionen, Satz erfolgreich/misslungen inkl. 3+-Zusatzkarte, Ablage,
  leerer Stapel, CABO, alle Wertungsfälle, 100-Regel, Kamikaze, Startspieler,
  Neustart, mehrere Runden, Bots und illegale Informationszugriffe, 2–4
  Spieler, 500 vollständige Partien.
- **`ui-pruefen.js`:** 434 Prüfungen mit Playwright/Chrome: Startblatt,
  Regelblatt, Kartenmaße, Layout, Überläufe/Überlappungen, verdeckte Werte im
  DOM, PEEK/SPY/SWAP, Ablage und Zurücklegen, Karte behalten, Satz erfolgreich
  und Fehlversuch, CABO, Wertung, mehrere Runden, Partieende, direkte neue
  Partie, Mausziehen, Konsole.

## 6. Testergebnisse

### 6.1 Regelprüfungen

Aufruf: `cd spiele/kartenspiele/cabo && node pruefen.js`

```
GRÜN: 210 Prüfungen bestanden, 0 fehlgeschlagen.
```

Enthaltene Langläufe: 500 vollständige Bot-Partien mit 2791 Runden, längste
Partie 485 Schritte, 93 Rücksetzer von genau 100 auf 50. Kein ungültiger
Zustand, kein Abbruch, keine Kartenverluste (jede Prüfung vergleicht das
gesamte 52-Karten-Blatt mit Stapel, Ablage, Händen und gezogener Karte).

### 6.2 Bedien- und Darstellungsprüfungen

Aufruf: `NODE_PATH="…/node_modules" BASE=http://127.0.0.1:8098 node ui-pruefen.js`

```
GRÜN: 434 Bedien-/Darstellungsprüfungen bestanden, 0 fehlgeschlagen.
```

Geprüft wurden echte Chrome-Seiten (headless über Playwright) mit den
Viewports **390×844** und **1280×800** sowie zusätzlich 360×640, 320×568 und
430×932. Geprüfte Punkte unter anderem:

- Startblatt und Regelblatt auf allen Größen, kein Dokument-Scrollen, kein
  Überlauf, Knöpfe im Bild; Regeln mit PEEK/SPY/SWAP und ohne „simply“.
- 390×844: Startblick, zwei gemerkte Karten, keine Werte verdeckter Karten im
  sichtbaren Text, in `aria-label` oder `title`; Karten- und Layoutmaße; PEEK
  mit Abbrechen und echtem Durchlauf; SPY; SWAP blind; Ablage nehmen und
  zurücklegen; offene Aktionskarte 12 mit SWAP; Karte behalten;
  Satz-Erfolg; Satz-Fehlversuch mit drei Karten und Zusatzkarte; CABO mit
  Restzügen, Wertung, `Nächste Runde`, mehrere Runden, Partieende und
  `Neue Partie starten`; Regeln aus dem Ergebnisblatt; Konsole fehlerfrei.
- 1280×800: Kartenmaße, kein Überlappen, Mausziehen der gezogenen Karte auf
  eine eigene Karte, Satzauswahl per Mausziehen, Runde bis zur Wertung,
  Ergebnisblatt, Start der zweiten Runde, Konsole fehlerfrei.
- 360×640, 320×568, 430×932: Layout und Maße im laufenden Zug mit gezogener
  Karte, kein Überlappen, keine Layout-Verbreiterung, keine Seitenfehler.
- Jede getestete Seite: 0 `pageerror`- und 0 `console.error`-Einträge.

### 6.3 Bot-Messungen

Reine Stufenpartien (je Stufe 300 Partien, 2–4 Spieler, alle Sitze gleiche
Stufe; Größe „Ø Punkte“ ist der Durchschnitt pro Spieler):

| Stufe | Ø Punkte | Ø Runden | CABO-Rufe/Runde | Ø Schritte |
| --- | ---: | ---: | ---: | ---: |
| Leicht | 85,5 | 6,8 | 1,14 | 419 |
| Mittel | 88,0 | 5,9 | 1,17 | 234 |
| Schwer | 86,6 | 6,3 | 1,16 | 266 |

Reine Stufenpartien sind kein guter Stärkevergleich, weil alle Sitze dieselbe
Stufe spielen. Aussagekräftiger ist der gemischte Tisch (300 Partien, 4 Spieler,
Stufen leicht/mittel/schwer/mittel rotierend):

| Stufe | Ø Punkte pro Sitz | Siege (von 300 Partien) |
| --- | ---: | ---: |
| Leicht | 103,0 | 14 |
| Mittel (2 Sitze je Partie) | 79,2 | 177 |
| Schwer | 73,7 | 109 |

Damit gilt in diesem Test: Leicht ist deutlich schwächer, Mittel liegt dazwischen,
Schwer spielt am besten (niedrigste Punkte, meiste Siege pro Sitz). Die Zahlen
sind Selbstspiel-Messungen, keine Studie mit menschlichen Spielern.

### 6.4 Kartenmaße und Layout

Alte Werte laut Sicherung: eigene Karte auf dem Smartphone etwa 69 px breit
(bei 390 px), Gegnerkarte fest 16×23 px. Neue Messwerte (Breite in CSS-Pixeln):

| Viewport | Eigene Karte | Faktor eigene | Gegnerkarte | Faktor Gegner | Knopfhöhe |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390×844 | 97,5 px | 1,42× | 62,4 px | 3,9× | 42 px |
| 1280×800 | 128,0 px | 1,86× | 94,7 px | 5,9× | 42 px |
| 360×640 | 88,9 px | 1,40× | 57,6 px | 3,6× | 36 px |
| 320×568 | 79,0 px | 1,40× | 34,0 px | 2,1× | 34 px |
| 430×932 | 102,0 px | 1,48× | 66,0 px | 4,1× | 42 px |

Anmerkungen: Die Gegnerwerte gelten für die getesteten 3-Spieler-Partien
(2 Gegner). Bei 4 Spielern sind die Gegnerkarten etwas kleiner, bei 2 Spielern
größer; auf 320×568 gilt ein eigenes Kompaktlayout mit einreihigen
Gegnerkarten. Auf 390×844 und 1280×800 passen alle geprüften Zustände ohne
Dokument-Scrollen und ohne Überlappung; vier Aktionsknöpfe passen auf 390×844
in eine Reihe (42 px hoch). Screenshots wurden zur Sichtprüfung erstellt
(Start, Anschauen, Zug, PEEK, SPY, Satzfehler, offene Karte, Regelblatt,
Ergebnis, Partieende) und nicht im Projekt abgelegt.

## 7. Bekannte Grenzen und nicht geprüfte Punkte

- **Kein Online-Cabo:** Es gab keine Connector-Anbindung für Cabo; eine
  Zwei-Geräte-/Online-Partie existiert daher nicht und wurde nicht getestet.
- **Nur eine menschliche Hand:** Mehrere Menschen an einem Gerät sind nicht
  vorgesehen.
- **Emulierte Geräte:** Geprüft wurde Chrome über Playwright mit
  Mobil-/Touch-Emulation und Desktop-Viewport, nicht auf einem echten
  Smartphone und nicht in Firefox/Safari.
- **Nicht separat automatisiert:** Der Knopf `Einstellungen ändern` auf dem
  Partieende-Blatt (Rückkehr zum Startblatt) wurde nicht durch einen eigenen
  Testfall ausgelöst; `Neue Partie starten` und `Nächste Runde` sind getestet.
- Die Sichtprüfung per Screenshot umfasste die genannten Hauptzustände, nicht
  jede denkbare Kartenkombination bei jeder Bildschirmgröße.

## 8. Reproduktion

```
cd C:\Users\DarkP\Documents\Homepage\spiele\kartenspiele\cabo
node pruefen.js
```

Für die Oberfläche im Ordner `spiele/`:

```
python -m http.server 8098 --bind 127.0.0.1
```

und im Cabo-Ordner (Playwright muss installiert sein):

```
NODE_PATH="C:/Users/DarkP/Documents/arbeit/node_modules" BASE=http://127.0.0.1:8098 node ui-pruefen.js
```

Verwendet: Node v24.22.2, Playwright, Google Chrome unter Windows.

## 9. Synchronisierung und Unversehrtheit

Die acht Cabo-Dateien (`regeln.js`, `bot.js`, `spiel.js`, `cabo.html`,
`pruefen.js`, `ui-pruefen.js`, `README.md`, `PRUEFBERICHT.md`) wurden vom
Arbeitsstand `C:\Users\DarkP\Documents\Homepage\spiele\kartenspiele\cabo\`
nach `C:\Users\DarkP\Documents\GitHub\Homepage\spiele\kartenspiele\cabo\`
kopiert und anschließend mit `cmp -s` byteweise verglichen. Ergebnis: **alle
acht Dateien sind identisch.** Andere Spiele, die Startseite und der Connector
wurden nicht verändert. Es gab keinen Commit, keinen Push und keine
Veröffentlichung.

## 10. Nachtrag 25.12.2026: Grafikstil (Klassisch · Mädchen · Buben)

Ergänzt wurde die zentrale Stilauswahl aus `../../stil.js` auf dem Startblatt
(`<div data-tg-start-stil></div>`, `Klassisch · Mädchen · Buben`, Speicher
`tg-stil`, `html[data-stil]`). Klassisch ist unverändert; Mädchen
(Rosé/Pflaume, helle Flächen, dunkle Schrift) und Buben (Stahlblau/Schwarz,
Neon-Limette, Cyan, Rot) sind reine Farbvarianten in `cabo.html` über
`html[data-stil]`. `spiel.js` führt `theme-color`, `color-scheme` und die
Schnittstelle (`stile`, `stil`, `stilWahl`, `aktion("stil")`, `start({stil})`,
Fehler `unbekannter-stil`) und meldet sich bei `TGStil.beiWechsel` an. Das
Startblatt bleibt auf allen geprüften Größen ohne eigenes Scrollen (kompakte
Stilzeile, auf Höhen ≤ 700 px engere Abstände).

Geprüft: `node --check spiel.js` OK; `node pruefen.js` → `GRÜN: 210
Prüfungen bestanden, 0 fehlgeschlagen.`; `ui-pruefen.js` → `GRÜN: 487
Bedien-/Darstellungsprüfungen bestanden, 0 fehlgeschlagen` (vorher und nachher
gleich). Playwright-Skript `arbeit/temp/2026-12-25-spiel-untersuchung/
agent-cabo-test.mjs`: 33 Prüfungen bestanden (1280×800 und 390×844, Touch): drei
Knöpfe, Klick setzt `html[data-stil]`, `tg-stil` und `aria-pressed`, Reload
behält die Wahl, Start der Partie übernimmt den Stil (`zustand().stil`,
`einstellungen().stil`), Start- und Spielfarben je Stil verschieden (`#tisch`,
`#stapelBild`, `#ich`, `.karte.verdeckt`, `.knopf`, `.regelnBtn`), kein
Querscrollen, keine JS-/Konsolenfehler; Startblatt-Maße auf 390×844, 1280×800,
360×640, 320×568 und 430×932 (solo und online) in Ordnung (z. B. 320×568 solo:
Blatt 32–536, `scrollHeight` = `clientHeight` = 502). Bilder unter
`arbeit/temp/2026-12-25-spiel-untersuchung/`: `cabo-pc-start-*.png`,
`cabo-handy-start-maedchen.png`, `cabo-pc-spiel-*.png`,
`cabo-handy-spiel-buben.png`, `cabo-handy-regeln-*.png`. Nicht geprüft: echtes
Smartphone, ein zweiter Browser, eine Online-Partie (unverändert, kein
Connector).
