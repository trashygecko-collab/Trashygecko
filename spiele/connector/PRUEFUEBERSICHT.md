# Prüfübersicht Connector 2.0 (Stand 08.12.2026)

Gemessen mit zwei getrennten Browser-Clients gegen den lokalen Connector:
Einladung, automatischer Start, echte Aktion im Spielrahmen, Serverstand vor
und nach der Aktion, Serverstand beider Clients. Eine Lobby oder HTTP 200
zählt nicht als Nachweis.

Wichtig: „keine Aktion gefunden“ heißt zuerst *Testwerkzeug*. Der Prüfer
klickt blind Kandidaten (Felder, Knöpfe, Leinwandpunkte) durch. Trifft er das
falsche Feld, ist das kein Fehler des Spiels. Nur Zeilen ohne Start oder mit
HTTP-Fehler sind sichere Befunde.

## Aktion erreicht den Server, beide Clients gleich (7)

go, kaesekaestche, kniffel, schlangen, siebzehn, tictactoe, viergewinnt

## Startet, aber blind keine Aktion getroffen (32)

baccara, backgammon, bubble, chicago, dame, der-turm, eins-bis-sechzehn, fenster, gaensespiel, geckovolley, halma, hold, kalaha, maexchen, mastermind, muehle, paare, pig, rentmeister, reversi, schach, schiffe, shipcrew, sim, streichhoelzer, streichholzspiel, tetris, teure-sieben, tron, unter-oder-ueber, wuerfelpoker, zehntausend

## Kein Start (6)

arschloch, einsxeins, galgen, geckoreborn, malen, wortsuche

## Noch nicht geprüft (2)

labyrinth, risiko

## Sichere Befunde aus diesem Lauf

- `arschloch` verlangt drei Plätze (`min: 3`) – mit zwei Clients startet es
  daher nicht. Kein Fehler.
- `einsxeins` und `geckoreborn` antworten mit HTTP 404: die Partie wurde nicht
  angelegt, der Startweg greift dort nicht.
- `galgen`, `wortsuche`, `malen` laufen in eigenen Modi (Einzelspiel bzw.
  gemeinsame Fläche), nicht im Einladungsweg.
