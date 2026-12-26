# Cabo – Bezier Games, 2. Ausgabe 2019 (lokale Partie)

Vollständig überarbeitete Umsetzung der **zweiten Ausgabe von Bezier Games (2019)**.
Eine menschliche Hand, 1–3 Bots, 2 bis 4 Spieler. Kein Online-Cabo, keine
Connector-Anbindung. Die Oberfläche ist für Hochformat-Handys gebaut und
funktioniert ebenso auf dem PC.

Aufruf: `spiele/kartenspiele/cabo/cabo.html`

Ausführlicher Bericht über Regelrecherche, gefundene Fehler, Umsetzung, Tests und
Messwerte: [`PRUEFBERICHT.md`](PRUEFBERICHT.md).

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `regeln.js` | einzige Regelquelle: 52 Karten, Plätze, Wissen, Züge, Satz, Aktionen, Cabo, Wertung |
| `bot.js` | drei Stufen; entscheidet ausschließlich aus `sicht()` und liest keine fremden Werte |
| `spiel.js` | Anzeige und Eingabe, Mausziehen, Bot-Takt, Kartenblätter, Wertungsblatt |
| `cabo.html` | Aufbau, Gestaltung und Regelblatt (eine Seite, kein Build) |
| `pruefen.js` | 210 automatisierte Regelprüfungen inklusive 500 vollständiger Bot-Partien |
| `ui-pruefen.js` | 434 Bedien- und Darstellungsprüfungen mit Playwright/Chrome |
| `PRUEFBERICHT.md` | nachvollziehbarer Prüfbericht |

## Regeln (so umgesetzt)

- **Deck:** 52 Karten – 0 und 13 je zweimal, 1–12 je viermal. 0 ist der beste
  Wert, 13 der schlechteste.
- **Aufbau:** Jeder erhält vier verdeckte Karten an festen Plätzen. Jeder sieht
  sich zu Beginn geheim zwei davon an. Die Plätze werden nicht umsortiert.
- **Zug:** Genau eine Möglichkeit: vom Nachziehstapel ziehen, die oberste Karte
  der offenen Ablage nehmen oder CABO ansagen.
- **Nachziehstapel:** Geheime Karte ansehen; dann offen abwerfen (bei 7–12
  optional mit Aktion), gegen eine eigene Karte tauschen oder als Satz nutzen.
- **Aktionskarten (nur vom Nachziehstapel):**
  - 7/8 **PEEK** – eine eigene verdeckte Karte ansehen.
  - 9/10 **SPY** – eine gegnerische verdeckte Karte ansehen.
  - 11/12 **SWAP** – eine eigene Karte blind mit einer gegnerischen tauschen.
  - Die Aktionskarte wird danach offen abgelegt. Vom Ablagestapel genommene
    Karten lösen keine Aktion aus.
- **Ablage:** Die oberste Karte muss gegen eine eigene Karte oder einen Satz
  getauscht werden. Karten von der Ablage bleiben in der eigenen Auslage offen
  liegen.
- **Satz:** Zwei bis vier eigene Karten mit gleichem Wert. Erfolg: gewählte
  Karten auf die Ablage, gezogene Karte auf den ersten Platz, übrige Plätze leer.
  Fehlschlag: gewählte Karten bleiben offen liegen, gezogene Karte kommt ans
  Ende der Reihe; bei drei oder mehr gewählten Karten zusätzlich eine verdeckte
  Karte vom Stapel. Die Reihe kann dadurch länger als vier werden.
- **CABO:** Einmal je Runde im eigenen Zug, bevor eine Karte gezogen wurde. Alle
  anderen sind noch genau einmal dran; danach endet die Runde. Der Ansager ist
  nicht noch einmal dran.
- **Leerer Nachziehstapel:** Die Runde endet sofort. Es wird nicht nachgemischt.
- **Wertung:** Jeder erhält die Summe seiner Karten. Wer CABO gerufen hat,
  bekommt 0, wenn seine Summe die kleinste ist oder er an der kleinsten Summe
  beteiligt ist; sonst Summe + 10 Strafpunkte. Wer nicht gerufen hat, erhält
  immer seine Summe – auch als Kleinster.
- **Kamikaze:** Genau zwei 12er und beide 13er, keine weiteren Karten: 0 Punkte
  für diesen Spieler, je 50 für alle anderen.
- **Genau 100:** Wird einmal je Spieler auf 50 zurückgesetzt; beim zweiten Mal
  bleiben die 100 stehen.
- **Spielende:** Sobald jemand mehr als 100 Punkte hat. Es gewinnt die kleinste
  Gesamtsumme; bei Gleichstand entscheidet die Punktzahl der letzten Runde.
- **Nächste Runde:** Startspieler ist, wer die wenigsten Rundenpunkte hatte. Bei
  Gleichstand beginnt der dem bisherigen Startspieler am nächsten sitzende
  Spieler im Uhrzeigersinn (Abstand 0 eingeschlossen).

## Bedienung

- Eigene Karte antippen: ansehen (Anfang), tauschen, PEEK-Ziel, SWAP-Ziel,
  Satz-Auswahl.
- Gegnerkarte antippen: SPY-Ziel oder SWAP-Ziel.
- Mit der Maus: gezogene Karte auf eine eigene Karte ziehen ersetzt sie; im
  Satzmodus Karte auf Karte ziehen wählt beide aus.
- Die Aktionsnamen **PEEK**, **SPY**, **SWAP** und ihre Kurzbeschreibung stehen
  direkt auf jeder offenen Aktionskarte.
- Gemerkte verdeckte Karten tragen nur die Markierung „gemerkt“; ihr Wert steht
  nicht im sichtbaren Text, nicht in `aria-label` und nicht im `title`.
- `? Regeln` ist oben immer sichtbar; das Regelblatt lässt sich zusätzlich mit
  Escape oder Klick auf den Hintergrund schließen.
- Das Ergebnisblatt zeigt Karten, Summe, Rundenpunkte und Gesamtstand und bietet
  `Nächste Runde` direkt an. Bei Spielende gibt es `Neue Partie starten`.

## Grafikstil

Auf dem Startblatt steht die zentrale Stilauswahl aus `../../stil.js`
(`Grafikstil wählen: Klassisch · Mädchen · Buben`, `[data-tg-start-stil]`).
Sie speichert die persönliche Wahl unter `tg-stil` (localStorage dieses
Browsers) und setzt `html[data-stil]`; der Connector und die anderen Spiele
nutzen dieselbe Wahl.

- **Klassisch:** das bisherige Grün-Gold (Filz, goldene Knöpfe, warme Karten).
- **Mädchen:** Rosé und Pflaume – heller Rosé-Filz, rosa Kartenrückseiten mit
  weißem CABO, helle Blätter mit dunkler Schrift, pinke Knöpfe.
- **Buben:** Stahlblau und Schwarz – dunkler Tisch, blaue Kartenrückseiten mit
  Cyan-Raute und Limetten-CABO, Neon-Limette/Cyan/Rot an Knöpfen und Rahmen.

Die Stile sind reine Farbvarianten derselben Karten und Abläufe (keine neuen
Bilder, Regeln unverändert): `cabo.html` färbt über `html[data-stil]` alle
Flächen, Karten, Knöpfe und Blätter; `spiel.js` führt `theme-color`,
`color-scheme` und die Schnittstelle mit (`einstellungen()` nennt `stile`,
`stil`, `stilWahl`; `zustand().stil`; `aktion("stil", {stil})`;
`start({stil})`; unbekannter Stil → `unbekannter-stil`). Die Wahl auf dem
Startblatt gilt sofort und bleibt beim Start der Partie erhalten.

## Prüfen

```
cd spiele/kartenspiele/cabo
node pruefen.js
```

Ergebnis: `GRÜN: 210 Prüfungen bestanden, 0 fehlgeschlagen.`

Bedienung (statischer Server im Ordner `spiele/`):

```
python -m http.server 8098 --bind 127.0.0.1
# zweites Terminal, im Cabo-Ordner:
NODE_PATH="…/node_modules" BASE=http://127.0.0.1:8098 node ui-pruefen.js
```

Ergebnis: `GRÜN: 434 Bedien-/Darstellungsprüfungen bestanden, 0 fehlgeschlagen.`
Zuletzt geprüft mit Node 24.22.2, Playwright und Google Chrome unter Windows.

## Grenzen

- **Online:** Für Cabo gibt es keine Connector-Anbindung; die Regeln gelten nur
  lokal.
- **Mehrere Menschen am Gerät:** Nicht vorgesehen; eine menschliche Hand und
  Bots.
- **Geräteprüfung:** Geprüft wurde in Chrome (Playwright) mit den Viewports
  390×844, 1280×800 sowie 360×640, 320×568 und 430×932, nicht auf einem echten
  Smartphone oder einem zweiten Browser.
