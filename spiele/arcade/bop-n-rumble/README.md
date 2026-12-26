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
  springen, BOP, KICK, ★), im Querformat in den Seitenrändern. Auf schmalen
  Seiten steht der Startknopf fest am unteren Bildschirmrand; Intro-, Pause-
  und Ergebnis-Karten nutzen den ganzen Bildschirm.
- **Vollbild:** Genau ein Vollbild-Knopf, der `⛶ Vollbild` im Kopf
  (Zustand: `⤡ Vollbild aus`, `aria-pressed`, `Esc` beendet). Er nutzt
  `spiel-start.js` (`TGSpiel`). Läuft die Seite im Connector-Rahmen
  (`html.tg-im-rahmen`), ist der eigene Knopf ausgeblendet; dort gibt es
  nur den Vollbild-Knopf der Connector-Leiste (`#spielVoll`).
- **Titel:** Auf dem Startbildschirm steht „BOP 'N RUMBLE“ einmal im
  großen `h1`; die kleine Kopfzeile blendet den Namen dort aus und zeigt
  ihn in der Spielansicht (dort ohne `h1`). Im Connector-Rahmen steht der
  Name in der Connector-Leiste.

## Grafikstile

Auf der Startseite steht die zentrale Stilauswahl aus `../../stil.js`
(`Klassisch · Mädchen · Buben`, `[data-tg-start-stil]`). Sie speichert
unter `tg-stil` (localStorage dieses Browsers) und setzt
`html[data-stil]`; der Connector und andere Spiele nutzen dieselbe Wahl.

- **Klassisch:** Originalpalette (Melbourne bei Nacht, Gold, Orange, Beton).
- **Mädchen:** Rosé und Pflaume; helle Flächen, dunkle Schrift, rosa Himmel,
  Figuren mit rosa Kleidung, Gecko mit rosa Stirnband.
- **Buben:** Chrom und Plasma; Stahlblau und Schwarz, Neon-Limette und Cyan,
  Figuren mit dunkler Kleidung und Limetten-Akzenten.

Die Stile sind reine Farbvarianten der vorhandenen Zeichnungen (keine neuen
Bilder): `bop-n-rumble.css` färbt Kopf, Startseite, HUD, Blätter und
Touch-Tasten über `html[data-stil]`; `js/grafik.js` färbt Bühnenkulisse
(`stilStufe`), Starttafel, Figuren-Kleidung (`GR.stilSetzen`) und die
Spezialfarben im Canvas passend um. Die Wahl auf der Startseite wirkt
sofort auf die Starttafel und wird beim Start der Partie übernommen; eine
Änderung während der Partie zeichnet sofort neu.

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
- **Aus der Duckhaltung:** Ducken gedrückt halten und Jab oder Tritt auslösen.
  Beide Angriffe haben eigene tiefe Animationen (Haken, flacher Tritt), eine
  kürzere Reichweite (54 statt 60 px beim Jab, 78 statt 84 px beim Tritt) und
  eine flachere Trefferhöhe (62 statt 100 px). Nach dem Angriff bleibt die
  Figur in der Hocke, solange Ducken gehalten wird; erst beim Loslassen
  richtet sie sich wieder auf.
- **Gegner (24 Typen):** Schläger, Straßenhund, Gorilla, Flaschenzwerg,
  Basketballer, Bierbauch, Karatekämpfer, Motorradrowdy, Oma mit Tasche,
  kleines Mädchen, Dojo-Meister, Der Riese, Der Bop-König sowie Opa mit
  Stock, Boxer, Bodybuilder, Punk, Koch, Ninja, Anzugträger, Türsteher,
  Rollschuhfahrer, Zauberer und Kellner. Jeder Typ hat eine eigene Figur,
  einen eigenen Spezialmove mit Vorbereitung, Hauptanimation und
  Trefferreaktion sowie ein eigenes KI-Profil.
- **Verhalten:** Manche Gegner greifen schnell und in Kombos an, andere
  lauern auf eine Lücke, weichen zurück, blocken und kontern oder laufen um
  den Spieler herum. Der Anzugträger verliert unter 55 % Energie die
  Beherrschung, der Punk zappelt unruhig, der Motorradrowdy nimmt Anlauf,
  Werfer halten Abstand, und der Hund ist zu tief für einen Jab aus dem
  Stand. Spezialmoves sind an ihrem Namensschild über dem Gegner erkennbar.
- **Kleines Mädchen:** nicht angreifen. Ein Treffer löst ihr harmloses
  Heul-Konzert aus (kein Schaden, aber Rückstoß), die Serie fällt auf 0,
  und sie läuft weinend weg.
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
BopNRumble.start({ level: 4, ton: true, stil: "maedchen" })
BopNRumble.einstellungen()
BopNRumble.zustand()
BopNRumble.startbildschirm()
BopNRumble.stop()
BopNRumble.pause()
BopNRumble.resume()
BopNRumble.aktion(name, daten)
```

`start()` antwortet mit `{ok, version, gestartet, level, name, spezial,
levelAnzahl, stil}`. `start()` ist nur auf dem Startbildschirm erlaubt;
`level` liegt zwischen 1 und 9. `stil` ist `klassisch`, `maedchen`,
`buben` (oder `normal` für `klassisch`); eine reine Stilvorgabe ohne
`level` (z. B. `start({ stil: "buben" })` vom Connector) wechselt nur das
Aussehen und antwortet mit `{ok, gestartet: false, stil, nurAnsicht: true}`.
`einstellungen()` nennt `stile: ["klassisch", "maedchen", "buben"]`,
`stil` und `stilWahl: true`; `zustand()` enthält `stil`.

### Aktionen

| Name | Daten | Erlaubt |
|---|---|---|
| `schlag` / `tritt` / `spezial` | – | laufende Partie |
| `springen` | – | laufende Partie, am Boden |
| `ducken` | `{an}` | laufende Partie |
| `richtung` | `{richtung: "links"\|"rechts"\|"stop"}` | laufende Partie |
| `defusen` | – | laufende Partie, Bombe in Reichweite |
| `gegner` | `{typ, abstand?, spezCd?}` | laufende Partie; Test/Demo, spawnt einen Typ |
| `gegnerSpezial` | `{typ}` | laufende Partie; Test/Demo, startet dessen Spezialmove |
| `pause` / `weiter` | – | laufende bzw. pausierte Partie |
| `neu` | – | Pause, Bühnenende oder Game over |
| `level` | `{level}` | Startbildschirm |
| `stil` | `{stil}` | jederzeit; wechselt nur das Aussehen |
| `start` | `{level, ton, stil}` | Startbildschirm |

Feste Fehlercodes: `spiel-laeuft`, `spiel-laeuft-nicht`,
`konfiguration-muss-objekt-sein`, `daten-muessen-objekt-sein`,
`level-muss-1-bis-9-sein`, `unbekannter-stil`, `unbekannte-aktion`,
`aktion-nicht-erlaubt`.

### Ereignisse

`bopnrumble:bereit`, `bopnrumble:ende`, `bopnrumble:pausiert`,
`bopnrumble:weiter`, `bopnrumble:gegnerspezial`, `bopnrumble:gegneraktion`.

- `bereit`: `{version}` genau einmal.
- `ende`: `{grund: "gewonnen"|"verloren", punkte, level, levelAnzahl, leben,
  waffen}` genau einmal je ausgespielter Partie.
- `pausiert`/`weiter`: `{tick}` nur bei einer echten Zustandsänderung.
- `gegnerspezial`: `{typ, name, phase: "vor"|"haupt"|"nach"|"ende", x, boss}`.
- `gegneraktion`: `{typ, aktion: "kombo"|"ausweichen"|"block"|"konter"|"wut", index?}`.
- `stop()`/`startbildschirm()` lösen **kein** `:ende` aus.

`zustand()` liefert unter anderem `phase`, `level`, `punkte`, `leben`,
`energie`, `zeit`, `gegner`, `combo`, `waffen`, `ausgangOffen`,
`spezialBereit`, `inDerLuft`, `duckt`, `helferAktiv`, `bomben`, `beute`,
`trefferArt`, `stil` und den nächsten Gegner (`naechster` mit `typ`, `abstand`, `hp`,
`maxHp`, `zustand`, `spezAktiv`, `spezPhase`, `spezQ`, `spezName`, `spezCd`,
`wut`, `blockT`). `gegnerListe` enthält dieselben Angaben für alle aktiven
Gegner.

## Grafik und Ton

Alle Figuren, Hintergründe, Partikel und die Starttafel sind eigene
Canvas-Zeichnungen in `js/grafik.js`; die neun Bühnenpaletten und Gegnerwerte
stehen in `js/level.js`. Der Ton ist ein eigener WebAudio-Chiptune
(`js/spiel.js`), keine Originalmusik und keine fremden Samples. Es werden
keine Dateien aus dem C64-Image ausgeliefert.

## Dateien

```
bop-n-rumble.html      Seite, Startbildschirm (mit Stilauswahl), HUD, Canvas, Touch-Tasten
bop-n-rumble.css       Layout, Gestaltung, Stilfarben, Hoch-/Querformat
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

## Geprüft (25.12.2026, Titel, Vollbild, Grafikstile)

Chromium (Playwright), PC 1280 × 800 und Handy 390 × 844 (Touch, 2× DPR),
Skript `temp/2026-12-25-bop-n-rumble/test.mjs` (43 Prüfungen, alle bestanden,
keine JS-/Konsolenfehler):

- **Titel:** Auf dem Startbildschirm ist „BOP 'N RUMBLE“ genau einmal sichtbar
  (großes `h1`; `.kopf-name` ausgeblendet), in der Spielansicht genau einmal
  (`.kopf-name` im Kopf, `h1` ausgeblendet). Im Connector-Rahmen
  (`html.tg-im-rahmen`) ist `.kopf-name` ausgeblendet.
- **Vollbild:** In Start- und Spielansicht ist genau ein Vollbild-Knopf
  sichtbar (`#vollbildKnopf`). Klick: `body.vollbild-an`, `TGSpiel.vollbild.ist()`
  true, Text „Vollbild aus“, Symbol ⤡, `aria-pressed="true"`; zweiter Klick
  zurück („Vollbild“, ⛶, `false`). Mit `html.tg-im-rahmen` ist der eigene Knopf
  ausgeblendet (dort nur `#spielVoll` der Connector-Leiste).
- **Stilauswahl:** `[data-tg-start-stil]` zeigt „Klassisch · Mädchen · Buben“.
  Klick setzt `html[data-stil]`, speichert `tg-stil` und setzt `aria-pressed`;
  ein Reload behält die Wahl. Die Starttafel (Canvas-Mittel `#2a3631` /
  `#81476b` / `#1a3941`) und die Spielfeld-Mittel (`#1b2527` / `#382736` /
  `#172123`) unterscheiden sich deutlich je Stil; HUD-Punktefarbe
  `#e8c24a` / `#3a0f24` / `#e6e9ec`. Die Wahl wird beim Start der Partie
  übernommen (`zustand().stil`, `BopGrafik.stilAktuell()`).
- **Schnittstelle:** `aktion("stil", {stil})` wechselt auch während der Partie
  (unbekannter Stil → `unbekannter-stil`), `start({stil: "buben"})` wechselt
  nur das Aussehen (`gestartet: false`), `start({level: 2, stil: "maedchen"})`
  startet mit Stil, `einstellungen()` nennt `stile`, `stil`, `stilWahl`.
- **Layout:** Kein Querscrollen auf 1280 × 800 und 390 × 844.
- **Bilder:** `temp/2026-12-25-bop-n-rumble/bild-*.png` und `szene-*.png`.
- **Nicht geprüft:** echtes Connector-Fenster (dort nur `html.tg-im-rahmen`
  simuliert), echtes Mobilgerät, echtes Browser-Vollbild (Fullscreen-API im
  Headless-Browser).

## Geprüft (4.12.2026, Android-Emulation mit echten Touch-Events)

**Gefundene Startursache:** Auf 390 × 844 lag der Startknopf bei y = 1251
(unteres Bildende 844) und war erst nach 770 px Scrollen sichtbar. Nach dem
Start lief die Phase zwar auf `intro`, aber das Intro-Overlay war auf die
16:9-Bühne (219 px) begrenzt: Die Karte endete bei y = 330, der einzige
Weiter-Knopf „Los geht’s“ lag bei y = 381–420 und war damit abgeschnitten.
Das erklärt sowohl „bleibt im Startbildschirm“ als auch „Level startet nicht“.

**Behoben:** Auf ≤ 900 px ist die Startleiste mit dem Startknopf fest am
unteren Rand (inkl. Safe-Area) und sofort sichtbar. Intro-, Pause-,
Bühnenende-, Game-over- und Sieg-Overlays sind bildschirmfüllend; die Karte
scrollt bei Bedarf, die Aktionsknöpfe bleiben sichtbar. Die Touchgruppen sind
neu geordnet: links ◀ ▶ mit ▼ darunter, rechts ▲/★ oben und BOP/KICK unten,
mit sichtbaren Labels für Sprung, Ducken und Spezial. Keine API- oder
Offline-Änderungen, keine anderen Spiele berührt.

**Gemessen (Chromium, Android-Emulation, echte CDP-Touch-Events):**

- 390 × 844: Startknopf y = 759–807, sofort sichtbar; Intro-Karte 263–581,
  „Los geht’s“ 522–566; Tasten 56/64 px, sieben Tasten ohne Überlappung oder
  Abschneiden; Seite 390 px breit, kein Querscrollen.
- 320 × 568: Startknopf y = 483–531; Intro-Karte 125–443, „Los geht’s“
  384–428; Tasten 50/58 px; alle sieben Tasten enden spätestens bei y = 560.
- 320 × 480 (sichtbare Höhe mit Android-Adressleiste): Startknopf 395–443,
  Intro 340–384; Infozeile auf den Bühnenamen reduziert, alle Tasten enden
  bei y = 479; nichts abgeschnitten.
- 844 × 390 (Querformat): Startknopf y = 305–353; Intro-Karte 49–341,
  „Los geht’s“ 283–327; Tasten 48/54 px in den schwarzen Seitenrändern,
  nicht über der Straße.
- Pause, Beenden, Vollbild und die Knöpfe in den Overlays sind mindestens
  44 px hoch; die sieben Spieltasten 48–64 px.
- Startablauf per Touch: Startbildschirm → Bühne wählen → Start → `intro` →
  „Los geht’s“ → `spiel`, ohne JS-Fehler; „Zur Auswahl“ im Intro führt
  zurück. Drehung 390 × 844 → 844 × 390 → 390 × 844 lässt die Partie
  weiterlaufen, alle Tasten bleiben im Bild.
- Bewegung 207 px in 0,8 s; BOP, KICK, Sprung, Ducken und Spezial lösen aus;
  gleichzeitiges Halten von „rechts“ und Tippen auf BOP funktioniert
  (Mehrfinger-Touch). Treffer senken Energie von 100 auf 1 und kosten ein
  Leben (5 → 4).
- Bühne 1 mit reinen Touch-Eingaben in 16,2 s auf 390 × 844 (2308 Punkte)
  und in 15,7 s auf 320 × 568 (2550 Punkte): vier Wellen, 5 Leben, Ausgang,
  Bühnenblatt, Weiter zu Bühne 2; Pause/Weiter und „Beenden“ zurück zum
  Startbildschirm funktionieren.
- Bühne 9: vier Wellen, Boss „Der Bop-König“ (398 HP) besiegt, `sieg` nach
  32,7 s, 19.966 Punkte, 5 Leben; Sieg-Overlay vollständig sichtbar,
  „Zur Auswahl“ führt zurück.
- Game-over-Overlay auf 320 × 568 (Endzustand für die Layoutmessung gesetzt):
  Karte 121–447, beide Knöpfe 386–430 und 44 px hoch; „Nochmal“ → `intro`,
  „Zur Auswahl“ → `start`. Auf 320 × 480 liegt die Karte 77–403, die Knöpfe
  342–386.

**Nicht geprüft (wichtig):** Es stand kein physisches Android-Gerät zur
Verfügung. Die Prüfung lief in Chromium mit Android-Viewports, `hasTouch` und
echten Touch-Events, ersetzt aber **keine** Handyprüfung mit echtem Finger,
Android-Chrome-Adressleiste, Notch/Safe-Area, Lautsprecherausgabe, Vollbild
oder Geräteleistung. Diese Punkte bleiben offen.

## Geprüft (16.12.2026, Angriffe aus der Duckhaltung)

- **PC-Tastatur (Chromium, 1280 × 900):** `↓` gehalten, dann Leertaste (Jab),
  `K` (Tritt) und noch einmal Leertaste. Alle drei Angriffe liefen aus der
  Hocke, und über 68 aufgezeichnete Bilder gab es kein Bild ohne Duckhaltung
  (`duckt: false` in 0 Bildern, Pausen zwischen den Angriffen 16 Bilder, davon
  16 mit Duckhaltung). Nach dem Loslassen `duckt: false`; normaler Jab, Tritt,
  Spezialmove und Sprung funktionieren weiter.
- **Mobile Touchsteuerung (390 × 844, echte CDP-Touch-Events):** Ducken mit
  einem Finger halten, BOP und KICK mit weiteren Fingern drücken. 53 Bilder,
  davon 14 Jab- und 24 Tritt-Bilder, alle mit Duckhaltung; in 0 Bildern fehlte
  die Hocke. Zusätzlich mit Touch-Pointern durchgespielt: Jab → Tritt → Jab,
  70 Bilder, 0 ohne Duckhaltung. Nach dem Loslassen normale Haltung.
- **Treffer und Reichweiten (gesteuerte Testuhr, Türsteher als Ziel):** Größter
  Startabstand mit Treffer stehend/geduckt: Jab **104/98 px**, Tritt
  **134/128 px**; jeweils 6 px kürzer aus der Hocke. Bei 60 px treffen beide
  geduckten Angriffe. Die Trefferhöhe ist mit 62 px getrennt eingestellt
  (stehend 100 px).
- **Bilder:** `temp/2026-12-16-bop-n-rumble/pose-*.png` zeigen Hocke, Jab und
  Tritt stehend sowie geduckt.
- **Ellbogenkorrektur (bewegter Ablauf, 60 Bilder/s):** Die Handziele von
  Duckhaltung und geduckten Angriffen liegen jetzt außerhalb der
  IK-Mindestreichweite (Rohabstand mindestens 6,0 statt bis 0,5 Einheiten;
  keine geklemmten Armziele). Über alle 15 Jab- bzw. 24 Tritt-Bilder: Ellbogen
  max. 23,6 px (Jab rechts), 9,5 px (Jab links) und 2,7 px (Tritt) pro Bild,
  Oberarmdrehung max. 28,7° (vorher 178,8°); Start und Ende weichen 0 px von
  der Hocke ab. Die Hockhaltung wurde getrennt (nahe Hand tief, ferne Hand
  vorn hoch) und der linke Jab neu geführt: Über alle 15 Bilder bleiben Arme
  und Handschuhe frei vom Kopf (Unterarm–Kopf mind. 3,31 E, Handschuhe–Kopf
  mind. 4,49 E; vorher Handschuhe bis 1,05 E im Kopf) und die Handschuhe
  überlappen nie (Trennung mind. 3,19 E, Mittelabstand mind. 12,72 E; vorher
  Überlappung bis 5,48 E). Rechter Jab und Tritt auf die getrennte Hockhaltung
  abgestimmt (keine neuen Ellbogen- oder Winkelspitzen).
