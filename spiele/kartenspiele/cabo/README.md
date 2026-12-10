# Cabo – verbindliche Fassung (lokale Partie)

Eigenständige Umsetzung der Ausgabe **Bezier Games, zweite Ausgabe 2019**.
Eine menschliche Hand, 1–3 Bots, 2 bis 4 Spieler. Die Oberfläche ist für
Hochformat-Handys gebaut.

Aufruf: `spiele/kartenspiele/cabo/cabo.html`

Es gibt nur diese eine Regelimplementierung: `regeln.js`. Die frühere
Online-Regelengine im Connector ist entfernt; ein Onlinespiel für Cabo
existiert nicht mehr (`find -iname "*cabo*.go"` findet keine Datei).

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `regeln.js` | einzige Regelquelle: Karten, Plätze, Wissen, Züge, Satz, Aktionen, Cabo, Wertung |
| `bot.js` | Entscheidungen nur aus `sicht()`; ein Bot liest keine fremden Werte |
| `spiel.js` | Anzeige und Eingabe, Mausziehen, Bot-Takt, Wertungsblatt |
| `cabo.html` | Aufbau und Gestaltung (eine Seite, kein Build) |
| `pruefen.js` | 142 Prüfungen: alle Pflichtfälle, Bestand inkl. Deckzusammensetzung, 500 ganze Bot-Partien |
| `ui-pruefen.js` | 26 Bedienprüfungen mit Playwright (davon 3 zum Mausziehen) |

## Regeln (so umgesetzt)

- **Deck:** 52 Karten – **0 und 13 je zweimal, 1–12 je viermal**
  (4 × 12 + 2 + 2 = 52). 0 ist der beste Wert, 13 der schlechteste.
  **Beleg aus dem Regelheft der Ausgabe** (Abschnitt „Spielmaterial“): „52
  Spielkarten mit Werten von 0 bis 13 (je 2 Karten mit den Werten 0 und 13
  und jeweils 4 Karten mit den Werten 1 bis 12)“ –
  `smiling-monster.de/spiele/smg007/download/SMG-Cabo-DE.pdf`. Die englische
  2. Ausgabe (Bezier Games, 2019) beschreibt dasselbe Blatt („1–12 four
  times, two 13s, two 0s“). „Je vier Werte 0 bis 13“ wären 56 Karten und
  damit **nicht** das 52er-Blatt der Ausgabe; die Ausgabe verteilt nur die
  beiden Endwerte doppelt, nicht alle vierzehn Werte viermal.
- **Aufbau:** Jeder hat vier verdeckte Karten an festen Plätzen 0–3. Er sieht
  sich zu Beginn zwei davon an. Plätze werden nie umsortiert.
- **Aktionen** nur mit einer Karte vom Nachziehstapel, die sofort offen abgelegt
  wird: 7/8 Peek (eigene Karte), 9/10 Spy (fremde Karte), 11/12 Swap (eigene
  Karte blind mit einer fremden tauschen). Eine Karte vom Ablagestapel löst
  keine Aktion aus.
- **Nachziehstapel:** ansehen, dann offen ablegen (mit Aktion) oder gegen eine
  eigene Karte tauschen; die ersetzte Karte kommt offen auf die Ablage.
- **Ablagestapel:** die oberste Karte muss gegen eine eigene getauscht werden.
  Sie bleibt **offen** in der eigenen Reihe liegen und ist für alle sichtbar.
- **Mehrfachtausch:** zwei oder mehr eigene Karten desselben Werts gegen die
  gezogene Karte. Erfolg: die gewählten Karten kommen auf die Ablage, die
  gezogene Karte nimmt den ersten Satzplatz ein, die übrigen Plätze werden leer
  (die Reihe wird kürzer). Misserfolg: die aufgedeckten Karten bleiben offen
  liegen, die gezogene Karte kommt **zusätzlich** in die eigene Reihe; bei drei
  oder mehr gewählten Karten kommt noch eine verdeckte, ungesehene Karte vom
  Nachziehstapel dazu. Die Reihe kann dadurch länger als vier werden.
- **Cabo:** zu Beginn des eigenen Zuges, einmal je Runde. Der Zug endet sofort,
  jeder andere ist genau einmal dran, Spy und Swap bleiben erlaubt.
- **Wertung:** jeder bekommt seine Summe. Erfolgreiches Cabo: der Rufer hat die
  kleinste Summe (auch geteilt) und bekommt 0, alle anderen ihre Summe.
  Gescheitertes Cabo: Summe **+ 10** Strafpunkte. Kamikaze (genau zwei 12er und
  beide 13er): 0 für ihn, 50 für alle anderen.
- **Hundert:** genau 100 Punkte werden zu 50 – nur einmal je Spieler und Spiel.
  Beim zweiten Mal bleiben die 100 stehen.
- **Ende:** sobald ein Spieler über 100 liegt. Sieger ist die kleinste
  Gesamtsumme; bei Gleichstand entscheidet die Punktzahl der letzten Runde.
- **Bestand:** Kartenidentitäten bleiben eindeutig. Jede Prüfung vergleicht das
  gesamte Deck (Stapel, Ablage, Hände, gezogene Karte) mit den 52 Ausgangskarten.

## Bedienung

- Eigene Karte antippen: ansehen (Anfang), tauschen, Peek, Swap-Ziel, Satz-Auswahl.
- Gegnerkarte antippen: Spy-Ziel oder Swap-Ziel.
- Mit der Maus: die gezogene Karte auf eine eigene Karte ziehen ersetzt sie; im
  Satzmodus Karte auf Karte ziehen wählt beide aus.
- Gewählte Karten sind gold umrandet und angehoben. Nach jeder Aktion zeigt die
  Reihe den tatsächlichen Bestand, auch die zusätzlichen Plätze.

## Prüfen

```
cd spiele/kartenspiele/cabo
node pruefen.js
```

Ergebnis: `GRÜN: 142 Prüfungen bestanden, 0 fehlgeschlagen.`

Bedienung (Server im Ordner `spiele/` starten):

```
BASE=http://127.0.0.1:8099 node ui-pruefen.js
```

## Grenzen

- **Online:** kein Cabo-Angebot mehr. Die Regeln gelten nur lokal.
- **Mehrere Menschen am Gerät:** nicht vorgesehen; eine menschliche Hand, Bots.

