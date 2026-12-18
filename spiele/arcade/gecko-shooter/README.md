# Gecko Shooter

Eigenständiges Moorhuhn-Arcade-Spiel für TrashyGecko. Kein Connector, kein
Server, kein `/api/`, kein Internet. Die Seite läuft direkt über `file://`
oder über einen beliebigen statischen Server.

## Start und Steuerung

- **PC:** linke Maustaste schießt, `R` lädt nach, `1`–`4` wechselt die Waffe,
  `Escape` pausiert (im Pausenblatt setzt `Escape` fort, im Ergebnis geht es
  zurück zur Auswahl). `M` schaltet den Ton.
- **Smartphone/Tablet:** auf das Feld tippen; die vier Waffenknöpfe und der
  große Nachladen-Knopf sitzen unter dem Feld. Hoch- und Querformat werden
  unterstützt, die Bühne nutzt `100dvh` und die Safe-Area-Ränder.
- **Waffensteuerung:** Die Waffe dreht sich am Griff unten in der Mitte
  vollständig in Richtung von Mauszeiger oder Finger – ohne Begrenzung auf
  die Bildschirmmitte und ohne Nachlaufen. Der Zielpunkt wird nur so weit
  begrenzt, dass die Waffe am unteren Rand nicht kopfüber kippt.
- **Vollbild:** Knopf im Kopf; nutzt `spiel-start.js` (`TGSpiel`), wenn die
  Seite in der Sammlung läuft.

## Modi

| Modus | Dauer | Besonderheit |
|---|---|---|
| 60 Sekunden | 60 s | Klassische Jagd |
| 90 Sekunden | 90 s | Längere Jagd, etwas dichtere Spawns |
| Endlos | offen | Leben; entkommene normale Ziele kosten ein Leben, die Schwierigkeit steigt |
| Level | 20 Level | Quote `7 + 2 × Level`, danach steigen Tempo und Anzahl; Levelzeit `42 + 3 × Level` |
| Präzision | 60 s | Ein Magazin je Waffe (50 Schüsse insgesamt), 16 normale Ziele, keine Munitionskisten |

Die Schwierigkeit (`leicht`, `normal`, `schwer`, `extrem`) ändert Tempo,
Spawnabstand, maximale Zielzahl, Punktefaktor und (im Endlosmodus) die Leben.
Die API-Levelauswahl reicht von 1 bis 20; der Startbildschirm beginnt beim
gespeicherten Level und steigert es automatisch.

## Waffen

| Waffe | Magazin | Reserve | Feuerrate | Schaden | Besonderheit |
|---|---:|---:|---:|---:|---|
| Pistole | 12 | 48 | 250 ms | 1 | präzise |
| Doppelläufige | 2 | 10 | 900 ms | 2,5 | 5 Körner, Streuung 82 |
| Schnellfeuer | 30 | 90 | 95 ms | 1 | Dauerfeuer bei gehaltenem Zeiger |
| Glitzerstrahl | 6 | 18 | 480 ms | 3 | Kette auf Nachbarziele im Umkreis von 180 px |

Munition wird je Waffe getrennt geführt. Sobald das Magazin leer geschossen
ist, startet das Nachladen automatisch (sofern Reserve vorhanden ist); `R`
oder der Nachladen-Knopf startet es vorher. Während des Nachladens ist kein
Schuss möglich, danach ist die Waffe sofort wieder feuerbereit. Die Waffe
senkt sich dabei sichtbar ab, das Magazin fährt aus dem Griff und zurück (bei
der Doppelläufigen wandert eine Patrone ins Patronenlager); HUD, Fortschritts-
balken, Fadenkreuz und Nachladen-Knopf zeigen den Fortschritt in Prozent.
Munitionskisten geben der aktuellen Waffe Munition. Im Präzisionsmodus gibt es
keine Reserve und keine Munitionskisten.

## Welten und Figuren

Alle Figuren und Hintergründe sind eigene SVG-Zeichnungen. Es werden keine
geschützten Figuren aus Moorhuhn, Glücksbärchis oder anderen Spielen verwendet.

- **`normal` – Moor & Huhn:** Huhn, Hahn, Ente, Gans, Goldenes Huhn, Heukiste,
  Multiplikator und der Große Farmhahn als Boss. Hintergrund: Bauernhof.
- **`buben` – Zombie-Welt:** Zombie, Skelett, Kürbiskopf, Gespenst, Fledermaus,
  Goldener Zombie, Sargkiste, Multiplikator und der Friedhofsboss.
  Hintergrund: Friedhof.
- **`maedchen` – Glücksbärchen-Welt:** Plüschbär, Zauberhase, Sternenwesen,
  Herzflügel, Wolkenwesen, Regenbogenwesen, Geschenkbox, Multiplikator und
  die Traumkönigin als Boss. Hintergrund: Fantasiewolken.

Jede Welt hat zwei Animationsbilder je Figur (im Wechsel über die Zeit),
eigene Treffer-Effekte, Umgebungspartikel und eine eigene Musikschleife.
Ziele fliegen, schweben, laufen oder hüpfen; die Deckung am unteren Rand
verdeckt tiefliegende Ziele, die Trefferprüfung endet an derselben Kante.

### Gegnerverhalten

Die Spawn-Reihenfolge mischt fünf Verhaltensweisen, damit nicht alle Ziele
dasselbe Muster zeigen:

- **Flug:** durchquert das Feld von links oder rechts, mit wechselnden
  Geschwindigkeiten und vier Bahnen (`welle`, `gerade`, `bogen`, `diagonal`).
- **Busch:** schaut plötzlich hinter einem Busch hervor, bleibt kurz oben und
  taucht wieder ab.
- **Deckung:** taucht schnell hinter Bäumen oder Grabsteinen auf, bleibt kurz
  und verschwindet wieder.
- **Kopf:** zeigt nur kurz den Kopf über der Deckung und duckt sich wieder.
- **Überraschung:** seltener Gast, der plötzlich erscheint, nur kurz sichtbar
  bleibt und wieder verschwindet; bringt 1,5-fache Punkte.

Jedes Ziel hat eine Tiefe zwischen 0,5 und 1,38. Weit entfernte Ziele sind
kleiner, langsamer und etwas dunstiger; nahe Ziele sind größer und werden
zuletzt gezeichnet. Hervorschauende Ziele sind nur oberhalb der Deckungskante
treffbar. Treffer zeigen einen Ring, Funken, Federn und eine kurze
Abschussreaktion, bei der das Ziel taumelnd nach hinten fällt.

## Grafik austauschen

Die Spiellogik liest **keine konkreten Dateinamen**. Alle Pfade stehen in den
Weltdateien und in `js/waffen.js`:

```
assets/normal/{figuren,hintergruende,animationen}/
assets/buben/{figuren,hintergruende,animationen}/
assets/maedchen/{figuren,hintergruende,animationen}/
assets/waffen/
assets/effekte/
assets/sounds/
```

- Hintergrund: `welt.hintergrund`, Vordergrund/Deckung: `welt.vordergrund`,
  Startfiguren: `welt.held`, Treffereffekt: `welt.effektTreffer`.
- Figur: Eintrag in `welt.figuren` mit `dateien` (ein oder mehrere Bilder),
  `breite`, `hoehe`, `punkte`, `tempo`, `bewegung`, `gewicht` und `treffer`.
- `treffer` ist die **Hitbox** relativ zur Figur (`x`, `y`, `w`, `h` in
  0…1). Sie ist unabhängig von der Darstellung; Bild und Hitbox dürfen
  unterschiedlich groß sein.
- Waffe: Eintrag in `i.waffen` (`js/waffen.js`) mit `bild`, `sound`,
  `feuerrate`, `magazin`, `nachladezeit`, `streuung`, `schuesse`, `schaden`.
- Effekte: `i.effekte` in `js/kern.js`; Sounds: `i.sounds` und `welt.musik`.

**Neue Grafik einsetzen:** Datei im passenden Ordner ersetzen oder in der
Weltkonfiguration einen neuen Pfad eintragen. Das Bild sollte transparentes
PNG/SVG/WebP mit denselben ungefähren Seitenverhältnissen sein. Danach in
`js/lader.js` `VERSION` erhöhen (aktuell `2`), damit der Browser nicht die
alte Datei aus dem Cache nimmt.

**Fehlende Grafik:** Der Lader protokolliert eine Warnung und zeichnet einen
klaren Platzhalter (gestrichelter Kasten mit `?`); Hintergrund und Deckung
haben eigene Rückfälle. Das Spiel läuft weiter. Die Trefferprüfung bleibt
aktiv, auch wenn ein Bild fehlt.

## Schnittstelle 2.0

Global ist ausschließlich `window.GeckoShooter` (eingefroren); gemeinsame
Helfer heißen `TG…`.

```js
GeckoShooter.version        // "2.0.0"
GeckoShooter.bereit         // true nach der Initialisierung
await GeckoShooter.whenReady()
GeckoShooter.start({ stufe: "schwer", modus: "level", level: 4, waffe: "schrot", welt: "buben", sound: true })
GeckoShooter.einstellungen()
GeckoShooter.zustand()      // u. a. waffenWinkel, waffenPosition, nachladeFortschritt
GeckoShooter.startbildschirm()
GeckoShooter.stop()
GeckoShooter.pause()
GeckoShooter.resume()
GeckoShooter.aktion(name, daten)
```

`start()` antwortet mit den tatsächlich übernommenen Werten inklusive
`level`/`levelAnzahl`; `start({ stil: "buben" })` setzt nur die Welt und bleibt
auf dem Startbildschirm. Kommt der Stil von außen, ist die lokale Weltkarte
verborgen, auch nach `startbildschirm()`.

### Aktionen

| Name | Daten | Erlaubt |
|---|---|---|
| `schiessen` / `feuer` | `{x, y}` in Spielfeldkoordinaten | laufende, nicht pausierte Partie |
| `nachladen` | – | laufende Partie |
| `waffe` | `{waffe}` oder `{index: 1…4}` | laufende Partie |
| `pause` / `weiter` | – | laufende Partie |
| `neu` | – | nach Partieende oder in der Pause |
| `start` | – | Startbildschirm |
| `welt` / `stil` | `{welt}` bzw. `{stil}` | Startbildschirm, nur ohne externe Welt |

`zustand().extras` enthält je Ziel zusätzlich `id`, `verhalten`, `tiefe`,
`sichtbar`, `bahn`, `ueberraschung` und `richtung`.

Ungültige Konfigurationen verändern den Zustand nicht. Die festen
Fehlercodes sind `spiel-nicht-bereit`, `konfiguration-muss-objekt-sein`,
`unbekanntes-feld`, `unbekannte-stufe`, `stufe-muss-text-sein`,
`level-muss-1-bis-20-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`,
`unbekannte-aktion`, `aktion-nicht-erlaubt` und `daten-muessen-objekt-sein`;
zusätzlich `unbekannte-welt` und `unbekannte-waffe` für die Auswahlfelder.

### Ereignisse

`geckoshooter:bereit`, `geckoshooter:ende`, `geckoshooter:pausiert`,
`geckoshooter:weiter`.

- `bereit`: `{version}` genau einmal.
- `ende`: `{grund: "gewonnen"|"verloren", punkte, level, levelAnzahl, tick,
  welt, modus, stufe, waffe, treffer, schuesse, besteCombo}` genau einmal je
  ausgespielter Partie.
- `pausiert`/`weiter`: `{tick}` nur bei einer echten Zustandsänderung.
- `stop()`/`startbildschirm()` lösen **kein** `:ende` aus.

## Speicher

Nur lokale Spielstände, keine Konten:

- `gecko-shooter-einstellungen` – Welt, Modus, Stufe, Level, Waffe, Ton.
- `gecko-shooter-highscores` – die besten zehn Ergebnisse.
- `gecko-shooter-letzte` – das letzte Ergebnis.
- `tg-stil` – die gemeinsame Stilwahl (`TGStil`) wird gelesen und beim
  lokalen Weltwechsel gesetzt; sie gehört dem Spieler, nicht dem Raum.

## Dateien

```
gecko-shooter.html      Seite, HUD, Canvas, Startbildschirm
gecko-shooter.css       Layout und Gestaltung
js/kern.js              Global, API-Gerüst, Effekt-/Soundpfade
js/spiel.js             Mechanik, Darstellung, Eingaben, Schnittstelle
js/lader.js             Bildcache, Platzhalter, Cache-Version
js/ton.js               WAV-Sounds und Musik
js/waffen.js            vier Waffen
js/welten/{normal,buben,maedchen}.js
assets/…                eigene SVGs, WAVs
```

## Bewusste Grenzen

- Kein Online-Modus. Der Connector 2.0 kann später Identität, Raum und
  Zugübertragung übernehmen; das Spiel selbst bleibt eigenständig.
- Die Grafiken sind eigene, hochwertige Platzhalter im einheitlichen
  SVG-Stil, keine lizenzierten Markenfiguren.
- Im Testbrowser laufen `requestAnimationFrame` und echte Vollbildumschaltung
  eingeschränkt; die Spielmechanik wurde dort über die API und echte
  Maus-/Touch-Ereignisse geprüft.
