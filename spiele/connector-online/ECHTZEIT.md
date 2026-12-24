> Connector 2.0: Architektur, Spielvertrag und Migrationsstand stehen in `CONNECTOR2.md`.

# Echtzeitkanal 2.0 (Netzwerkprofil B)

Stand: 8. Dezember 2026 (Messungen); Registerstand 23.12.2026: 11 Spiele mit
Profil `echtzeit`, 73 mit `runde`; nur Gecko Volley nutzt den gemeinsamen Kanal
`/api/echtzeit`. Referenzspiel: Gecko Volley.

## Warum es diesen Kanal gibt

Die rundenbasierte Schnittstelle überträgt jeden Zug als eigenen HTTP-Aufruf
und antwortet mit dem vollständigen Spielstand. Für Tischspiele ist das
richtig: selten, bestätigt, nachvollziehbar. Für ein Spiel mit 60 Bildern je
Sekunde ist es der falsche Weg. Gemessen am alten Gecko-Volley-Weg (Connector
pollte `GET /api/geckovolley` im 50-ms-Takt, jede Eingabe war ein eigener
`POST input`):

| Größe | HTTP-Weg | Echtzeitkanal |
|---|---|---|
| Zustände je Sekunde | 8,5 (bei 200 ms Latenz) | 30 |
| Ballrückstand zur Serverposition | 90 px | 24 px |
| Gegnerbewegung in 500 ms sichtbar | nein | ja (740 → 604) |
| Datenmenge | ~35 KB/s (Zustände + Eingaben) | 8,7 KB/s |
| Verhalten bei einem Fehler | 900 ms Pause, dann neu fragen | Kanal bleibt offen |
| Eigene Figur reagiert | nach dem Serverstand | im nächsten Bild (Vorhersage) |

Der Grund für die Latenz war nicht die Rechenzeit, sondern der Weg: jede
Bewegung wartete auf einen vollen Umlauf (Anfrage → Server → Antwort),
und die Darstellung bekam nur 8–20 Zustände je Sekunde.

## Aufbau

```
Spielseite (Gecko Volley)        Connector (Brücke)            Server
  Eingabe  ──CustomEvent──▶  wsEingabe  ──{t:"i",s,x,j}──▶  echterzeitNachricht
                                                                  │
                                                            Eingabe in die Simulation
  Darstellung ◀──aktion("stand")── Interpolation ◀──{t:"s",…}── echterzeitSchnappSenden
                                   (60 ms Puffer)                 ▲
                                                            60-Hz-Takt, 30 Hz Senden
```

- **Simulation:** fester Takt 60 Hz (`echtzeitSimHz`), unabhängig von Anfragen
  und von der Bildrate. Ein hängender Client bremst sie nicht: Der Takt läuft
  in einer eigenen Goroutine, Eingaben werden nur eingetragen.
- **Netzwerk:** 30 Zustände je Sekunde (`echtzeitSchnappHz`) – ausdrücklich
  nicht 60. Ein Zustand wiegt rund 250 Byte (kurze Feldnamen, auf eine
  Nachkommastelle gerundet, keine Namen in jedem Paket).
- **Eingaben:** sofort, höchstens 60 je Sekunde, mit Sequenznummer `s`. Der
  Server bestätigt je Spieler die zuletzt verarbeitete Nummer im Zustand
  (`a`), damit der Client erkennt, was angekommen ist.
- **Wiederverbinden:** Der Kanal bricht ab → die Brücke schaltet auf den alten
  HTTP-Weg zurück (kein Spielstopp), versucht den Kanal erneut und bekommt
  beim nächsten Verbinden sofort einen vollen Zustand.
- **Transport:** WebSocket über den bestehenden HTTP-Server, selbst
  implementiert (RFC 6455, `websocket.go`) – kein neues Go-Paket, keine neue
  Abhängigkeit, kein zweiter Port.

## Client-Seite: Vorhersage, Interpolation, Abgleich

- **Vorhersage:** Die eigene Figur rechnet das Spiel selbst weiter
  (`onlineRenderUpdate` in `gecko-volley.js`); Tastendruck und Bewegung sind
  sofort da, unabhängig von der Latenz. Der Server bleibt maßgeblich.
- **Interpolation:** Die Brücke hält die letzten Zustände und zeigt sie um
  60 ms versetzt zwischen zwei Nachbarn gemischt an. Dadurch läuft die
  Darstellung auch bei schwankender Laufzeit gleichmäßig; Messung: Bildabstand
  Median 18 ms, p95 18 ms, kein Bild über 30 ms – bei 0, 100 und 200 ms
  Zusatzlatenz.
- **Abgleich:** Weicht die eigene Figur stark vom Serverstand ab (über 135 px),
  springt sie auf den Serverwert; sonst gleitet sie hin. Punkte, Ball und
  Gegner kommen ausschließlich vom Server.
- **Rendering wartet nie:** Alle Netzwerkarbeit läuft außerhalb der
  Zeichenschleife; die Schleife liest nur den zuletzt berechneten Stand.

## Was der Connector dabei *nicht* tut

Der Kanal kennt Räume, Verbindungen, Takt, Sequenzen und Bestätigungen. Er
kennt **keine Spielregel**. Ein Spiel meldet sich mit vier Funktionen an
(`echtzeitAnbieter` in `echtzeit.go`):

```go
Schritt()                                  // Simulation einen Schritt weiter
Schnapp(acks map[string]uint64) (string, bool) // kompakter Zustand als JSON
Eingabe(sitz int, x float64, sprung bool)  // eine Eingabe anwenden
Sitz(id string) int                        // Platz eines Spielers
```

Gecko Volley macht das in `geckovolley_echtzeit.go` in rund 90 Zeilen. Ein
neues Echtzeitspiel braucht dieselbe Anmeldung (`echtzeitSpielAnmelden`) und
eine Spielseite, die den Zustand über `aktion("stand", …)` annimmt – keine
Änderung an `connector.html`.

## Offline und Online

Physik, Regeln, Bots und Einzelspieler liegen weiter im Spiel. Der
Einzelspielerpfad (`lokalSchritt`) ist unverändert; online ersetzt nur die
Quelle des Zustands. Gecko Volleys Go-Simulation (`geckovolley.go`) ist die
maßgebliche Instanz im Onlinefall und wird vom Echtzeitkanal im 60-Hz-Takt
weitergerechnet statt pro Anfrage.

## WebRTC: geprüft, nicht eingeführt

Ein DataChannel würde bei diesem Spiel keinen messbaren Vorteil bringen:

- Die Zustände sind klein (250 Byte) und selten (30/s). Kopfdaten und
  Reihenfolgekontrolle von TCP kosten hier keine spürbare Zeit.
- Blockierende Kopfdaten (Head-of-Line) träten erst bei Paketverlust und
  größeren Staus auf. Im Test mit 200 ms Latenz kamen 30 von 30 Zuständen je
  Sekunde an, ohne Lücke über 120 ms.
- WebRTC bräuchte Signalisierung, ICE/STUN und eine zweite Fehlerquelle – bei
  zwei Spielern in einem lokalen Netz kein Gegenwert.

Ein zweiter Weg wird erst eingeführt, wenn eine Messung ihn fordert: mehr als
1 % verlorene Zustände über längere Zeit, sichtbare Staus über 150 ms oder
Zustände über 1 KB bei 60/s.

## Grenzen (Stand dieser Fassung)

- Nur Gecko Volley nutzt den gemeinsamen Kanal `/api/echtzeit`. Das Register
  führt 11 Spiele mit Profil `echtzeit` und 73 mit `runde` (Stand 23.12.2026);
  die übrigen zehn Echtzeitprofile sind noch nicht an den gemeinsamen Kanal
  angebunden (siehe `CONNECTOR2.md`, Abschnitt 9 Punkt 5).
- Getestet mit zwei Browserfenstern und künstlicher Latenz (CDP), nicht mit
  zwei echten Geräten in einem echten Netz.
- Paketverlust und Verbindungsabbrüche wurden über den Rückfall auf HTTP
  geprüft, nicht mit einem echten Funkloch.

## Latenz, Jitter, Paketverlust (Stand 8.12.2026)

- **Jitter:** Die Anzeige läuft 60 ms hinter dem letzten Zustand und mischt
  zwischen zwei Zuständen. Schwankt die Laufzeit, ändert das nur den Abstand
  der Pufferpunkte, nicht die Bildrate.
- **Verlust:** Bleibt ein Zustand länger als 250 ms aus, leert die Brücke den
  Puffer, extrapoliert höchstens 60 ms und fordert sofort einen vollen Stand
  über den HTTP-Weg an. Es wird also nicht stumm weiterinterpoliert.
- **Verlorene Eingabe:** Die gehaltene Richtung wird alle 300 ms erneut
  bestätigt (auch die Ruhelage 0); ein verlorenes Paket heilt damit von selbst.
- **Abbruch:** `close` → Rückfall auf die rundenbasierte HTTP-Abfrage, der
  Kanal wird alle 800 ms erneut versucht; beim Verbinden kommt sofort ein
  voller Zustand, kein Zwischenschritt.
