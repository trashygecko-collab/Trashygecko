# Prüfübersicht Connector 2.0 (Stand 10.12.2026)

Gemessen mit zwei getrennten Browser-Clients gegen den lokalen Connector:
Einladung, automatischer Start, echte Aktion im Spielrahmen, Serverstand vor
und nach der Aktion, Serverstand beider Clients. Eine Lobby oder HTTP 200
zählt nicht als Nachweis.

Wichtig: „keine Aktion gefunden“ heißt zuerst *Testwerkzeug*. Der Prüfer
klickt blind Kandidaten (Felder, Knöpfe, Leinwandpunkte) durch. Trifft er das
falsche Feld, ist das kein Fehler des Spiels. Nur Zeilen ohne Start oder mit
HTTP-Fehler sind sichere Befunde.

## Aktion erreicht den Server, beide Clients gleich (33)

go, kaesekaestche, kniffel, schlangen, siebzehn, tictactoe, viergewinnt,
baccara, backgammon, bubble, chicago, dame, der-turm, eins-bis-sechzehn,
fenster, gaensespiel, geckovolley, kalaha, maexchen, muehle, pig, rentmeister,
reversi, shipcrew, streichhoelzer, tetris, teure-sieben, tron,
unter-oder-ueber, wuerfelpoker, zehntausend, einsxeins, geckoreborn

Die letzte Gruppe wurde mit spielbezogenen Plänen über die tatsächlichen
Bedienelemente geprüft, nicht mit dem blinden Kandidatenraster. Je Spiel gilt
eine echte Aktion als Nachweis, keine vollständige Partie und kein Spielende.

## Behobene Fehler dieser Runde

- `einsxeins`, `geckoreborn`: Im Register fehlte `fensterApi`. Der Connector
  fand die Spiel-API im Rahmen nicht, meldete die geladene Seite nicht und
  legte die Partie nie an (GET 404). Jetzt `EinsMalEins` bzw. `GeckoReborn`.
- `geckoreborn`: `start({stil})` begann einen Solo-Lauf. Der Connector ruft
  diese Ansichtsvorgabe bei jeder Aktualisierung auf; dadurch war der
  Online-Start blockiert. Reine Stilvorgabe startet jetzt nicht.
- `zehntausend`: `start({online})` wurde als unbekanntes Feld abgewiesen; die
  Seite blieb lokal und der Würfeln-Knopf erreichte den Server nie.
- `geckovolley`: Die Brücke merkte Zuhörer mit `WeakSet` je Fenster. Nach dem
  Neuladen des Rahmens fehlten sie. Jetzt `WeakMap` mit Dokumentvergleich.

## Weiter offen (2 + Randfälle)

labyrinth, risiko

- `arschloch` verlangt drei Plätze (`min: 3`) – mit zwei Clients startet es
  daher nicht. Kein Fehler.
- `galgen`, `wortsuche`, `malen` laufen in eigenen Modi (Einzelspiel bzw.
  gemeinsame Fläche), nicht im Einladungsweg.
- Vollständige Partien, Spielende und Wiederverbindung wurden in dieser Runde
  nicht je Spiel geprüft.
