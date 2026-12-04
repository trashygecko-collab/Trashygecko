# Bop 'n Rumble

Eigenständiger Beat'em-up-Nachbau für TrashyGecko nach der C64-Vorlage
**Bop 'n Rumble** von 1987 (Melbourne House). Neun Straßen, fünf Leben, ein
Boxgecko auf dem Heimweg. Kein Connector, kein Server, kein `/api/`, kein
Internet – die Seite läuft über `file://` oder einen beliebigen statischen
Server.

## Start und Steuerung

- **PC:** `←`/`→` (oder `A`/`D`) laufen, `↑`/`W` springen, `↓`/`S` ducken,
  `Leertaste`/`J` Jab, `K` Tritt, `L` Spezialmove, `Esc`/`P` Pause.
  `↑` gedrückt halten und `Leertaste` löst den Spezialmove aus; der Sprung
  wird dabei zum Move.
- **Bombe:** `↓` + `Leertaste` entschärft eine liegende Bombe in Reichweite
  (+300 Punkte). Wer sie anfasst, verliert ein Leben.
- **Smartphone/Tablet:** Tasten unter dem Feld (links, rechts, ducken,
  springen, BOP, KICK, ★). Hoch- und Querformat werden unterstützt; im
  Querformat liegen die Tasten über dem unteren Bildrand.
- **Vollbild:** Knopf im Kopf; nutzt `spiel-start.js` (`TGSpiel`), wenn die
  Seite in der Sammlung läuft.

## Bühnen

Neun wählbare Bühnen mit eigener Palette, eigener Musiktransponierung und
einem eigenen Spezialmove:

| Nr. | Bühne | Spezialmove | Radius | Schaden | Zeit |
|---:|---|---|---:|---:|---:|
| 1 | Hinterhof | Der Ohrwutzler | 108 | 27 | 100 s |
| 2 | Nachtmarkt | Die Tütenwirbel | 116 | 28 | 100 s |
| 3 | Stadtpark | Der Kopfstoß | 100 | 29 | 105 s |
| 4 | Hafenkai | Die Ankerramme | 122 | 30 | 105 s |
| 5 | Disco Komet | Der Discowirbel | 132 | 31 | 110 s |
| 6 | Stadion | Der Schlagschatten | 112 | 33 | 110 s |
| 7 | Dojo | Der Drachenstoß | 118 | 34 | 115 s |
| 8 | Autobahn | Der Reifenroller | 138 | 35 | 115 s |
| 9 | Innenstadt | Die große Bop-Welle | 168 | 38 | 120 s |

Jede Bühne hat vier Wellen. Die letzte Welle der Bühnen 7–9 ist ein Boss
(Dojo-Meister, Der Riese, Der Bop-König). Der Ausgang öffnet erst, wenn alle
Gegner liegen; die Restzeit wird am Bühnenende in Punkte umgerechnet
(10 je Sekunde), jede eingesammelte Waffe gibt 250.

## Mechanik

- **Leben und Energie:** fünf Leben, 100 Energie je Leben. Ist die Energie
  leer, kostet das ein Leben; danach gibt es 60 Energie und 2,2 s
  Unverwundbarkeit. Bei 0 Leben endet die Partie.
- **Schläge:** Jab 9, Tritt 15, Spezialmove 27–38 Schaden. Der Tritt trifft
  bis zu zwei Gegner, der Spezialmove alle im Radius. Die Serie steigt mit
  jedem Treffer und erhöht Punkte und Schaden (maximal ×5).
- **Gegner:** Schläger, Straßenhund, Gorilla, Flaschenzwerg, Basketballer,
  Bierbauch, Karatekämpfer, Motorradrowdy, Oma mit Tasche, kleines Mädchen
  und die drei Bosse. Werfer halten Abstand und werfen Flaschen bzw.
  Handtaschen; der Motorradrowdy nimmt Anlauf; der Hund ist zu tief für
  einen Jab aus dem Stand.
- **Kleines Mädchen:** nicht angreifen. Ein Treffer kostet 6 Energie, die
  Serie fällt auf 0, und sie läuft weinend weg.
- **Mantelzwerg:** kommt nach einiger Zeit von rechts und wirft ein Herz
  (+35 Energie) oder eine Bombe. Bomben liegen drei Sekunden, piepen und
  müssen entschärft werden.
- **Waffen:** Besiegte Gegner lassen manchmal Knüppel, Flasche oder
  Handtasche fallen. Einsammeln gibt eine Waffe und 25 Punkte; am Bühnenende
  zählt jede 250 Punkte.
- **Punkte:** Treffer, K.O.s, Serienmultiplikator, Waffen, Restzeit. Die
  besten acht Ergebnisse stehen lokal in `bopnrumble-rekorde`.

## Schnittstelle 2.0

Global ist ausschließlich `window.BopNRumble` (eingefroren); gemeinsame
Helfer heißen `TG…`.

```js
BopNRumble.version        // "2.0.0"
BopNRumble.bereit         // true nach der Initialisierung
await BopNRumble.whenReady()
BopNRumble.start({ level: 4, ton: true })
BopNRumble.einstellungen()
BopNRumble.zustand()
BopNRumble.startbildschirm()
BopNRumble.stop()
BopNRumble.pause()
BopNRumble.resume()
BopNRumble.aktion(name, daten)
```

`start()` antwortet mit `{ok, version, level, name, spezial, levelAnzahl}`.
`start()` ist nur auf dem Startbildschirm erlaubt; `level` liegt zwischen 1
und 9.

### Aktionen

| Name | Daten | Erlaubt |
|---|---|---|
| `schlag` / `tritt` / `spezial` | – | laufende Partie |
| `springen` | – | laufende Partie, am Boden |
| `ducken` | `{an}` | laufende Partie |
| `richtung` | `{richtung: "links"\|"rechts"\|"stop"}` | laufende Partie |
| `defusen` | – | laufende Partie, Bombe in Reichweite |
| `pause` / `weiter` | – | laufende bzw. pausierte Partie |
| `neu` | – | Pause, Bühnenende oder Game over |
| `level` | `{level}` | Startbildschirm |
| `start` | `{level, ton}` | Startbildschirm |

Feste Fehlercodes: `spiel-laeuft`, `spiel-laeuft-nicht`,
`konfiguration-muss-objekt-sein`, `daten-muessen-objekt-sein`,
`level-muss-1-bis-9-sein`, `unbekannte-aktion`, `aktion-nicht-erlaubt`.

### Ereignisse

`bopnrumble:bereit`, `bopnrumble:ende`, `bopnrumble:pausiert`,
`bopnrumble:weiter`.

- `bereit`: `{version}` genau einmal.
- `ende`: `{grund: "gewonnen"|"verloren", punkte, level, levelAnzahl, leben,
  waffen}` genau einmal je ausgespielter Partie.
- `pausiert`/`weiter`: `{tick}` nur bei einer echten Zustandsänderung.
- `stop()`/`startbildschirm()` lösen **kein** `:ende` aus.

`zustand()` liefert unter anderem `phase`, `level`, `punkte`, `leben`,
`energie`, `zeit`, `gegner`, `combo`, `waffen`, `ausgangOffen`,
`spezialBereit`, `inDerLuft`, `duckt`, `helferAktiv`, `bomben`, `beute` und
den nächsten Gegner (`naechster` mit `typ`, `abstand`, `hp`, `maxHp`).

## Grafik und Ton

Alle Figuren, Hintergründe, Partikel und die Starttafel sind eigene
Canvas-Zeichnungen in `js/grafik.js`; die neun Bühnenpaletten und Gegnerwerte
stehen in `js/level.js`. Der Ton ist ein eigener WebAudio-Chiptune
(`js/spiel.js`), keine Originalmusik und keine fremden Samples. Es werden
keine Dateien aus dem C64-Image ausgeliefert.

## Dateien

```
bop-n-rumble.html      Seite, Startbildschirm, HUD, Canvas, Touch-Tasten
bop-n-rumble.css       Layout, Gestaltung, Hoch-/Querformat
js/level.js            neun Bühnen, Gegnertypen, Wellen
js/grafik.js           alle Zeichnungen (Figuren, Hintergründe, Effekte)
js/spiel.js            Mechanik, Gegner-KI, Ton, Eingaben, Schnittstelle
```

## Bewusste Grenzen

- Nur Einzelspieler. Ein zweiter Spieler am selben Gerät passt nicht zur
  Originalsteuerung und wurde bewusst weggelassen.
- Kein Online-Modus, keine Connector-Anbindung. Das Spiel bleibt
  eigenständig und offline spielbar.
- Die C64-Vorlage ist gepackt; die Originalmechanik wurde aus dem
  Diskettenverzeichnis, dem C64-Wiki und GameFAQs belegt. Originalgrafik und
  -sound sind nicht enthalten.

## Geprüft (4.12.2026)

- Alle neun Bühnen starten im echten Chromium ohne Seitenfehler; die
  Zeichenfläche liefert in jeder Bühne ein gefülltes Bild.
- Bühne 1 mit echter Tastatur in 15,8 s durchgespielt: 4851 Punkte, 5 Leben,
  alle vier Wellen, Ausgang, Bühnenblatt „Straße frei!“.
- Kampf: Jab/Tritt/Spezial, Treffer, K.O., Serie, Punkte; Gegnerangriff
  kostet 8 Energie, das kleine Mädchen 6.
- Herz +35 Energie, Bombe fangen kostet ein Leben, `↓` + `Leertaste`
  entschärft (+300), Zeitablauf kostet ein Leben, Game over und Sieg
  inklusive Ereignis und Rekord.
- Handy 390 × 844: kein Querscrollen, Seite genau 844 px, Feld 390 × 219,
  Tasten 56/64 px; Touch läuft und schlägt. 320 × 568: 320/568 px, Feld
  320 × 180, Tasten 50/58 px. Querformat 844 × 390: Feld 562 × 316, Tasten
  in den Seitenrändern und nicht über der Straße.
- `file://` startet ohne externe Anfragen.
- Freier Bot-Durchlauf über alle neun Bühnen: 250,4 s, 65.942 Punkte,
  Game over auf Bühne 9. Sieg, Zeitablauf, Herz, Bombe und Entschärfen
  wurden zusätzlich über die Spielzustände geprüft.
