# Gecko Shooter

Eigenständiges Moorhuhn-Arcade-Spiel für TrashyGecko. Solo und lokal zu zweit
läuft es ohne Server direkt über `file://` oder einen statischen Server. Für
den Online-Koop zu zweit kommt der Trashy-Gecko-Connector dazu
(`/api/geckoshooter`, Brücke `spiele/geckoshooter-bruecke.js`).

## Start und Steuerung

- **PC:** linke Maustaste schießt, `R` lädt nach, `1`–`4` wechselt die Waffe,
  `Escape` pausiert (im Pausenblatt setzt `Escape` fort, im Ergebnis geht es
  zurück zur Auswahl). `M` schaltet den Ton. P2 im lokalen Koop: Pfeiltasten
  zielen, `Leertaste` schießt, `Enter` lädt nach, `E` wechselt die Waffe.
- **Smartphone/Tablet:** auf das Feld tippen; die vier Waffenknöpfe und der
  große Nachladen-Knopf sitzen unter dem Feld. Hoch- und Querformat werden
  unterstützt, die Bühne nutzt `100dvh` und die Safe-Area-Ränder. Im flachen
  Querformat steht der Titel in der Kopfzeile, damit die Startseite mit
  48-px-Bedienflächen vollständig sichtbar bleibt.
- **Waffensteuerung:** Die Waffe dreht sich am Griff unten in der Mitte
  vollständig in Richtung von Mauszeiger oder Finger. Der Zielpunkt wird nur
  so weit begrenzt, dass die Waffe am unteren Rand nicht kopfüber kippt.
- **Vollbild:** Knopf im Kopf; nutzt `spiel-start.js` (`TGSpiel`), wenn die
  Seite in der Sammlung läuft. Im Connector-Rahmen steht oben bereits ein
  Vollbild-Knopf; der eigene Kopf-Knopf ist dort ausgeblendet.
- **Startseite:** nur Titel, Weltwahl, Highscore, Spielmodi, Schwierigkeit,
  Waffenwahl, Regeln und Startknopf – ohne großes Vorschaubild, lange
  Erklärungstexte oder Connector-Schaltflächen. Es gibt vier Spielmodi:
  Level, Endlos, 60 Sekunden und 90 Sekunden. Einen Präzisionsmodus gibt es
  nicht mehr.

## Modi

| Modus | Dauer | Besonderheit |
|---|---|---|
| Level | 18 Level, je 45–76 s | Eigene Quote, Zeit, Tempo, Gegnerarten, Formationen und Hintergründe je Level; Zwischenbosse und Endgegner; automatischer Wechsel zum nächsten Level; nach Level 18 „Alle 18 Level gemeistert.“ |
| Endlos | offen | Leben; steigende Schwierigkeit und Wellen; erster Boss nach 22 s, danach alle 26 s in der Reihe Wächter → Sturmjäger → Regenmeister → Titan; Boss-HP ×(1 + 0,22 × (Runde − 1)) × Tempo; Hintergrund wechselt mit der Bossrunde; Ziel ist der höchste Punktestand |
| 60 Sekunden | 60 s | Klassische Jagd; nach 34 s erscheint ein Wächter |
| 90 Sekunden | 90 s | Längere Jagd, etwas dichtere Spawns; nach 56 s erscheint ein Wächter |

Die Schwierigkeit (`leicht`, `normal`, `schwer`, `extrem`) ändert Tempo,
Spawnabstand, maximale Zielzahl, Punktefaktor und (im Endlosmodus) die Leben.
Die API-Levelauswahl reicht von 1 bis 18; der Startbildschirm beginnt beim
gespeicherten Level, im Level-Modus steigert das Spiel es automatisch.

### Die 18 Level

Hintergrund-Nummern je Welt: `0` = Hof / Friedhof / Wolkenland, `1` = Felder /
Stadt / Blumenwiese, `2` = Wald / Fabrik / Regenbogen. Die Gegnerarten bauen
sich mit dem Level auf: `normal`, `sturz`, `zickzack`, `schwarm`, `schnell`,
`nah`. Die Quote steigt von 8 auf 25 Ziele, die Zeit von 45 auf 76 s, das
Tempo von 1,00 auf 1,60; die Formationen wechseln je Level.

| # | Name | BG | Quote | Zeit | Tempo | Neue/aktive Gegnerarten | Besonderheit |
|---|---|---|---|---|---|---|---|
| 1 | Aufwärmrunde | 0 | 8 | 45 s | 1,00 | normal | Zwischenboss Wächter (8 HP) |
| 2 | Federschwarm | 1 | 10 | 46 s | 1,03 | + sturz | – |
| 3 | Hahn im Ring | 2 | 11 | 48 s | 1,06 | + zickzack | Endboss Sturmjäger (16 HP) |
| 4 | Zickzack-Rodeo | 0 | 12 | 50 s | 1,09 | zickzack | Zwischenboss Wächter (10 HP) |
| 5 | Panzer & Federn | 1 | 13 | 52 s | 1,12 | Panzer-Formation | – |
| 6 | Sturmflug | 2 | 14 | 54 s | 1,15 | + schwarm | Endboss Sturmjäger (22 HP) |
| 7 | Schwarmalarm | 0 | 15 | 55 s | 1,18 | schwarm | Zwischenboss Regenmeister (12 HP) |
| 8 | Schattenspiel | 1 | 16 | 57 s | 1,22 | + schnell | – |
| 9 | Wolkenbruch | 2 | 16 | 59 s | 1,25 | schnell | Endboss Regenmeister (26 HP) |
| 10 | Doppelzange | 0 | 17 | 61 s | 1,29 | Kreuz-Formation | Zwischenboss Sturmjäger (14 HP) |
| 11 | Sturzsee | 1 | 18 | 62 s | 1,32 | Überraschungsformation | – |
| 12 | Sturmfalkes Rache | 2 | 19 | 64 s | 1,36 | + nah | Endboss Sturmjäger (30 HP) |
| 13 | Überraschungsparty | 0 | 20 | 66 s | 1,39 | Überraschung | Zwischenboss Regenmeister (16 HP) |
| 14 | Flinke Beute | 1 | 21 | 68 s | 1,43 | schnell, nah | – |
| 15 | Wolkenbruch II | 2 | 22 | 69 s | 1,47 | schwarm, Überraschung | Endboss Regenmeister (36 HP) |
| 16 | Titanwache | 0 | 23 | 71 s | 1,51 | Panzer, Kreuz, nah | Zwischenboss Titan (20 HP) |
| 17 | Königsflug | 1 | 24 | 73 s | 1,55 | schnell, nah, Panzer | – |
| 18 | Der große Auftritt | 2 | 25 | 76 s | 1,60 | alle Arten | Endboss Titan (48 HP) |

Zwischenbosse erscheinen bei halber Quote, Endgegner nach Erreichen der Quote.
In Leveln mit Endgegner endet das Level erst nach dessen Sturz, in Leveln
ohne Endgegner sofort nach erreichter Quote. Danach folgt eine kurze
Übergangsanzeige und automatisch das nächste Level. Die Anzeige oben zeigt
`Level n/18 · Fortschritt/Quote · Bossname`.

## Waffen

Die **Pistole** ist die Standardwaffe und jederzeit verfügbar. Ihre Reserve
ist unbegrenzt (`12 / ∞`), das Magazin mit 12 Schüssen wird nachgeladen. Ist
es leer, lädt die Pistole automatisch nach; `R` und der Nachladen-Knopf laden
vorher nach. Die drei Spezialwaffen verbrauchen begrenzte Munition und füllen
sie über Munitionskisten, Boss-Siege und Levelabschlüsse wieder auf:

- Munitionskiste: +2 Reserve für alle Spezialwaffen, +3 zusätzlich für die
  gerade gehaltene Waffe.
- Zwischenboss oder Endgegner besiegt: +2 für alle Spezialwaffen, +3 für die
  aktuelle Waffe – für beide Spieler.
- Levelabschluss: +1 für alle Spezialwaffen, +2 für die aktuelle Waffe – für
  beide Spieler.
- Obergrenze je Spezialwaffe: doppelte Startreserve + 2 (Quietschente 20,
  Konfettikanone 22, Tortenwerfer 14).

| Waffe | Verhalten | Munition / Takt | Wirkung |
|---|---|---|---|
| Pistole | Einzelschuss exakt im Fadenkreuz; unendliche Reserve, jederzeit verfügbar | 12 / ∞, 260 ms, Nachladen 0,95 s | 1 Schaden; zuverlässig gegen einzelne Ziele und Bosse |
| Quietschente | Sichtbarer Wasserstrahl mit Quietschton, Rückstoß und Spritzern | 1 + 9, 680 ms, Nachladen 0,35 s; Strahl 0,62 s, Länge 560, 4 Ticks | 1 Schaden je Tick (mehrfach pro Ziel), Rückstoß 520, trifft mehrere Ziele in Strahlrichtung |
| Konfettikanone | Kurzer, kräftiger Konfettiknall; sieben bunte Geschosse im breiten Fächer | 2 + 10, 640 ms, Nachladen 0,7 s; 7 Geschosse, Streuung 150 | 1 Schaden je Treffer; erstes Geschoss sitzt im Fadenkreuz, sechs weitere sternförmig herum – sicher gegen Einzelziele und stark gegen Gruppen |
| Tortenwerfer | Deutlich erkennbare Sahnetorte im Bogen; zerplatzt in Sahne, Krümel und Tortenstücke | 1 + 6, 820 ms, Nachladen 0,85 s | 4 Schaden (viermal Pistole), Flächenschaden im Radius 155, Rückstoß 300, humorvoller Klatsch |

Jede Waffe hat eigene Grafik, eigene Animation, eigenen Klang und einen
eigenen Einsatzzweck. Die Spezialwaffen sind keine schwächeren Pistolen:
Quietschente drängt zurück und trifft Reihen mehrfach, Konfettikanone deckt
Fächer und Gruppen ab, der Tortenwerfer räumt Umgebungen mit Flächenschaden.
Treffer zeigen eigene Effekte (`wasser`, `sahne`, `kruemel`, `tortenstueck`,
`konfetti`) und Spritzer; sie bleiben kleinteilig und verdecken das Feld nicht.

Der Waffenwechsel bleibt bei 160 ms und bricht ein laufendes Nachladen ab.
Der aktive Waffenknopf im Dock ist mit Rahmen, Leuchten, ✓-Badge und
`aria-pressed="true"` markiert; alle Knöpfe zeigen `Magazin/Reserve`, HUD und
Koop-HUD zeigen Waffe und Munition des eigenen Spielers. `R` und der
Touch-Knopf laden nach, Touch-Geräte wechseln die Waffe per Tipp auf den
Dock-Knopf. Im Online-Spiel führt der Gastgeber Waffe und Munition beider
Spieler getrennt. Der Gast wechselt per Taste, Tipp oder API; sein Wunsch geht
als Aktionsnachricht (`schussArt: "waffe"`, `schussWaffe`) durch den Sync an
den Gastgeber. Nachladen per Knopf oder `R` beim Gast sendet
`schussArt: "laden"`; der Gastgeber führt es aus und spiegelt den Stand
zurück. `zustand()` liefert dem Gast seinen eigenen Waffen- und
Munitionsstand sowie `waffenMunition` für alle vier Waffen.

## Welten und Figuren

Alle Figuren und Hintergründe sind eigene SVG-Zeichnungen. Es werden keine
geschützten Figuren aus Moorhuhn, Glücksbärchis oder anderen Spielen verwendet.
Jede Welt hat drei Hintergründe und vier Bossnamen (`welt.bosse`):

- **`normal` – Moor & Huhn:** Huhn, Hahn, Ente, Gans, Goldenes Huhn,
  Heukiste, Multiplikator und der Große Farmhahn als Bossfigur. Hintergründe:
  `hof.svg` (0), `felder.svg` (1), `wald.svg` (2). Bosse: Feldhüter (Wächter),
  Sturmfalke (Sturmjäger), Federvulkan (Regenmeister), Farmkönig (Titan).
- **`buben` – Friedhofsfieber:** Zombie, Skelett, Kürbiskopf, Gespenst,
  Fledermaus, Goldener Zombie, Sargkiste, Multiplikator und der
  Friedhofsboss. Hintergründe: `friedhof.svg` (0), `stadt.svg` (1),
  `fabrik.svg` (2). Bosse: Gruftwächter, Schattenreiter, Geisterbeschwörer,
  Friedhofskönig.
- **`maedchen` – Wolkenzauber:** Plüschbär, Zauberhase, Sternenwesen,
  Herzflügel, Wolkenwesen, Regenbogenwesen, Geschenkbox, Multiplikator und
  die Traumkönigin als Bossfigur. Hintergründe: `wolkenland.svg` (0),
  `blumenwiese.svg` (1), `regenbogen.svg` (2). Bosse: Wolkenhüter,
  Sternenreiter, Zuckerwirbel, Traumkönigin.

Jede Welt hat zwei Animationsbilder je Figur (im Wechsel über die Zeit),
eigene Treffer-Effekte, Umgebungspartikel und eine eigene Musikschleife.
Ziele fliegen, schweben, laufen oder hüpfen; die Deckung am unteren Rand
verdeckt tiefliegende Ziele, die Trefferprüfung endet an derselben Kante.
Jede Welt besitzt fünf eigene, gezeichnete Verstecke am unteren Bildrand:
zwei Büsche, einen Stein (bei Buben einen Grabstein, bei Mädchen einen
Zuckerstein), eine Kiste (Heukiste, Sargkiste oder Geschenkbox) und einen
Stamm. Farben und Details stehen in `welt.versteckFarben`, Positionen und
Breiten in `welt.verstecke`.

### Gegnerarten, Formationen und Verhalten

Fliegende Ziele haben zusätzlich zur Figur eine **Flugart** (`flugArt`), die
Bewegung, Tempo und Größe bestimmt:

- **normal:** verschiedene Höhen und Geschwindigkeiten, Bahnen `welle`,
  `gerade`, `bogen`, `diagonal`.
- **sturz:** kommt schräg von oben, stürzt in einer weichen Kurve nach unten
  und fliegt danach wellenförmig weiter.
- **zickzack:** wechselt plötzlich die Richtung, prallt an den Feldgrenzen ab
  und dreht gelegentlich um.
- **schwarm:** 4–6 kleine Gegner erscheinen als Staffel in versetzten Reihen.
- **schnell:** flitzt mit etwa 2,35-fachem Tempo, kleiner und tief im oberen
  Bildbereich durch das Feld.
- **nah:** großer Flieger (1,36-fache Größe), langsam und dicht über der
  Deckung, mit eigenem „NAHES ZIEL!“-Hinweis.
- **Panzer:** zwei Treffer nötig, robuster Flieger in der Panzer-Formation,
  nimmt weniger Rückstoß.
- **Überraschung:** plötzlicher Kurzauftritt mit eigenem Hinweis und
  Extra-Punkten.

Die Formationen werden je Level gemischt und reihum gespielt: `reihe` (4
hintereinander), `trupp` (3 versetzt), `v` (5 im Keil), `welle` (4 gemischt
plus Boden Ziel), `staffel` (4 schnelle), `kreuz` (Zickzack und Sturz im
Wechsel), `schwarm` (4–6 dicht), `zickzack` (4 Zickzackflieger), `sturz`
(4 Sturzflieger), `schnell` (4 schnelle), `nah` (großer Flieger plus Begleiter
und Boden Ziel), `panzer` (2 gepanzerte plus Begleiter), `ueberraschung`
(Kurzgast plus zwei Flieger) und `boden` (zwei Bodenziele).

Die Spawn-Reihenfolge mischt außerdem sechs Verhaltensweisen:

- **Flug:** durchquert das Feld von links oder rechts in einer der Flugarten.
- **Busch:** schaut plötzlich aus einem der Büsche hervor, bleibt kurz oben
  und taucht wieder darin ab.
- **Deckung:** taucht schnell hinter einem Stein oder Stamm auf, bleibt kurz
  und verschwindet wieder dahinter.
- **Kopf:** zeigt nur kurz Kopf und Schultern über Kiste oder Busch und duckt
  sich wieder.
- **Vordergrund:** erscheint gelegentlich riesig und nah ganz vorne im Bild,
  bleibt nur kurz sichtbar, bringt mehr Punkte und wird nicht von Verstecken
  verdeckt.
- **Überraschung:** seltener Gast, der plötzlich erscheint, nur kurz sichtbar
  bleibt und wieder verschwindet.

Jedes Ziel hat eine Tiefe zwischen 0,46 und 1,36. Kleine, weit entfernte
Ziele sind flinker unterwegs und bringen mehr Punkte; nahe Ziele sind größer
und werden zuletzt gezeichnet. Die Trefferbox skaliert mit Größe und Tiefe.
Versteckziele sind nur oberhalb ihrer Deckungskante und innerhalb ihres
Verstecks treffbar; fliegende Ziele sind hinter Verstecken und der vorderen
Hecke nicht treffbar. Goldene Ziele und Bonusziel-Kisten (Munition,
Multiplikator) bringen Extra-Punkte bzw. füllen die Spezialmunition auf.

### Bosse und Bosskampf

Es gibt vier Boss-Archetypen (`js/level.js`, `i.bossArten`) mit eigenen
Bewegungen und Angriffen:

| Archetyp | Basis-HP | Phasen | Verhalten |
|---|---|---|---|
| Wächter | 9 | 2 | Ruhiger Flug (0,85), seltene Teleports (8,5 s), 2–4 Eier je Angriff |
| Sturmjäger | 12 | 3 | Schneller Flug (1,35), Teleport 9,5 s, Sturzflug-Chance 55 %, 2–3 Eier |
| Regenmeister | 14 | 3 | Langsam (0,75), Teleport alle 4,4 s, breiter Regen (3–6 Eier, Breite 1,4) |
| Titan | 20 | 3 | Größe 0,94, Teleport 6 s, 3–6 Eier, Sturzflug-Chance 35 %, hohe Belohnung |

Die Level legen fest, welcher Archetyp mit wie vielen Lebenspunkten auftritt
(Zwischenbosse 8, 10, 12, 14, 16, 20 HP; Endgegner 16, 22, 26, 30, 36, 48 HP).
Der Boss ist deutlich größer als normale Gegner und hat eine eigene
Lebensanzeige (`#bossHud`) mit Name, Phase, Prozent und Balken. Die Phasen
sind **1 Wachsam**, **2 Wütend** und **3 Finale** (je nach Archetyp 2 oder 3
Phasen). Er bewegt sich in Bögen, teleportiert sich, greift mit Eier-/
Geister-/Sternenregen und ab Phase 2 mit Sturzflug an, reagiert auf Treffer
mit Rückstoß und Blitz und zeigt beim Abschuss eine Explosion mit Konfetti
und Bonus. Die Boss-Instanz wird zentral in `spiel.bossKampf` geführt;
`erzeugeBossZiel` entfernt vorhandene Bossziele, `pruefeBossEinmaligkeit`
dedupliziert und der Online-Snapshot übernimmt höchstens ein Bossziel. Host
und Gast sehen denselben Boss mit identischer Lebensanzeige; beide beschießen
ihn auf demselben Feld.

Mit laufender Zeit (Endlos) bzw. Level (Level-Modus) steigen Schwallanteil
und Tempo an, Ruhephasen werden kürzer und Versteckziele bleiben etwas
kürzer oben. Treffer zeigen einen Ring, Funken, Federn, ein Treffer-X, eine
kurze Abschussreaktion und Punkte; Fehlschüsse zeigen ein graues X mit
„DANEBEN“, Staub und einen roten Fadenkreuzblitz. Jeder Schuss zieht eine
sichtbare Leuchtspur vom Waffenmund zum Zielpunkt.

## Zu zweit (online)

- **Online:** Beide Geräte spielen über den Connector auf demselben Feld.
  Der Gastgeber führt Feld, Ziele, Bosse, Levelwechsel, Effekte, Waffen und
  Munition beider Spieler und schickt den Stand; der Gast schickt seine
  Zielposition, Schüsse, Waffenwünsche und Nachladeanfragen. Der Server führt
  Tisch, Status, Teamwertung, beide Spielerstände und die letzten Gast-Schüsse
  (Waffen-Whitelist unverändert: `pistole`, `schrot`, `schnell`, `bonus`).
- **Synchron:** ein Feld mit denselben Zielen, Bossen mit identischer HP,
  gemeinsamer Levelwechsel (`levelWechsel`, `levelSieg`), gleiche
  Waffenwirkungen (Wasserstrahl, Konfetti, Torte), gleiche Treffer- und
  Flächenschadenwerte, getrennte Spielerstände, identische Teamwertung und
  gemeinsames Spielende inklusive Ergebnisblatt. Der Snapshot enthält dafür
  `boss`, `ziele`, `levelWechsel`, `levelSieg`, `wasserStrahlen`, `gagWuerfe`,
  `gagSpritzer` und den Munitionsstand beider Spieler. Pause ist online
  deaktiviert, die Revanche startet der Gastgeber; danach laufen beide mit
  leeren Ständen neu los.
- Die Teamwertung und beide Spielerstände stehen im Koop-HUD
  (`#coopHud`) und im Ergebnisblatt; die P2-Farbe kommt aus `--akzent2` der
  jeweiligen Welt.

## Grafik und Klang austauschen

Die Spiellogik liest **keine konkreten Dateinamen**. Alle Pfade stehen in den
Weltdateien, in `js/level.js` und in `js/waffen.js`:

```
assets/normal/{figuren,hintergruende,animationen}/
assets/buben/{figuren,hintergruende,animationen}/
assets/maedchen/{figuren,hintergruende,animationen}/
assets/waffen/
assets/effekte/        (u. a. wasser.svg, sahne.svg, kruemel.svg, tortenstueck.svg)
assets/sounds/         (u. a. schuss-konfetti.wav, torten-klatsch.wav, wasser-spritzer.wav)
```

- Hintergrund: `welt.hintergruende[level.bg]`, Vordergrund/Deckung steht in
  `welt.vordergrund`, Startfiguren in `welt.held`, Treffereffekte in
  `welt.effektTreffer`.
- Figur: Eintrag in `welt.figuren` mit `dateien`, `breite`, `hoehe`, `punkte`,
  `tempo`, `bewegung`, `gewicht` und `treffer`.
- `treffer` ist die **Hitbox** relativ zur Figur (`x`, `y`, `w`, `h` in
  0…1). Sie ist unabhängig von der Darstellung; Bild und Hitbox dürfen
  unterschiedlich groß sein.
- Waffe: Eintrag in `i.waffen` (`js/waffen.js`) mit `bild`, `sound`, `modus`,
  `feuerrate`, `magazin`, `nachladezeit`, `streuung`, `schuesse`, `schaden`,
  `automatisch`, `reserveUnendlich` und `reserve` sowie optional `wirkung`,
  `flaeche`, `rueckstoss`, `strahlLaenge`, `strahlTakt`, `wasserTicks` und
  `gag`. Die Modi sind `praezision` (Pistole), `wasser` (Quietschente),
  `garbe` (Konfettikanone) und `torte` (Tortenwerfer).
- Flugarten: `welt.flugFiguren` ordnet den Arten `normal`, `sturz`, `zickzack`,
  `schwarm`, `schnell` und `nah` je eine Figurenliste zu.
- Level: `js/level.js` enthält `i.level` (18 Einträge mit `name`, `bg`,
  `quote`, `zeit`, `tempo`, `arten`, `formationen`, `zwischenboss`, `boss`)
  und `i.bossArten`.
- Verstecke: `welt.verstecke` (Liste aus `{art: "busch"|"stein"|"kiste"|"stamm",
  x, breite}`) und `welt.versteckFarben` für die Farben.
- Effekte: `i.effekte` in `js/kern.js`; Sounds: `i.sounds` und `welt.musik`.

**Neue Grafik einsetzen:** Datei im passenden Ordner ersetzen oder in der
Konfiguration einen neuen Pfad eintragen. Danach in `js/lader.js` `VERSION`
erhöhen (aktuell `3`), damit der Browser nicht die alte Datei aus dem Cache
nimmt.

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
GeckoShooter.start({ stufe: "schwer", modus: "level", level: 4, waffe: "schnell", welt: "buben", sound: true })
GeckoShooter.start({ zwei: true, modus: "zeit60", welt: "normal" }) // lokaler Koop
GeckoShooter.start({ stil: "normal", online: { rolle: "host", eigeneId, eigeneName, partnerId, partnerName, jetzt } })
GeckoShooter.einstellungen()
GeckoShooter.zustand()      // u. a. waffenWinkel, waffenPosition, nachladeFortschritt,
                            // spielfluss, level{..}, levelName, levelWechsel, levelSieg,
                            // boss{aktiv,name,hp,maxHp,phase,zustand,angriff,versteckt,besiegt,bonus,anzahl,...},
                            // gagTreffer, gagAktiv{wuerfe,spritzer,wasser}, bossAngriffe,
                            // munition{magazin,reserve,unendlichReserve,anzeige},
                            // waffenMunition[id]{magazin,reserve,unendlichReserve,anzeige},
                            // waffenDaten[].wirkung/flaeche/rueckstoss/...
GeckoShooter.startbildschirm()
GeckoShooter.stop()
GeckoShooter.pause()
GeckoShooter.resume()
GeckoShooter.aktion(name, daten)
```

`start()` antwortet mit den tatsächlich übernommenen Werten inklusive
`level`/`levelAnzahl` und `zwei`; im Solo-Modus bleiben `spieler`/`team`
leer bzw. auf dem Einzelwert. `online` startet die Online-Lobby (Host/Gast)
und wird von der Connector-Brücke gesetzt; `start({ stil: "buben" })` setzt
nur die Welt und bleibt auf dem Startbildschirm. Eine Vorgabe von außen ist
nur der Anfangswert: Die drei Stil-Karten (Klassisch, Mädchen, Buben) bleiben
auf der Startseite sichtbar und bedienbar; ein Klick setzt Welt, Darstellung
und `TGStil` auch im Connector-Rahmen.

### Aktionen

| Name | Daten | Erlaubt |
|---|---|---|
| `schiessen` / `feuer` | `{x, y, spieler?}` in Spielfeldkoordinaten (`spieler: 1` für P2) | laufende, nicht pausierte Partie; Gast schießt online über den Sync zum Gastgeber |
| `nachladen` | `{spieler?}` | laufende Partie; Gast lädt online über den Sync an den Gastgeber nach |
| `waffe` | `{waffe, spieler?}` oder `{index: 1…4, spieler?}` | laufende Partie; Gast wechselt online über den Sync; alle vier Waffen sind überall erlaubt |
| `pause` / `weiter` | – | laufende Partie (online deaktiviert) |
| `neu` | – | nach Partieende oder in der Pause |
| `start` | – | Startbildschirm |
| `welt` / `stil` | `{welt}` bzw. `{stil}` | Startbildschirm, nur ohne externe Welt |
| `onlineStand` | `{game, du, jetzt}` der Brücke | online, intern |
| `onlineWeg` | `{text}` der Brücke | online, intern |

`zustand()` enthält zusätzlich `zwei`, `team: {punkte, treffer, schuesse}`,
`spieler: [{name, punkte, treffer, schuesse, fehlschuesse, x, y, imFeld,
magazin, reserve, waffeId, nachladen, combo, multi}, …]` und `online:
{aktiv, rolle, status, phase, rev, startAt, serverJetzt, gastWaffeAutomatisch,
gastZiel, p1Ziel, seq, gastSchussSeq}`. `zustand().extras` enthält je Ziel
zusätzlich `id`, `verhalten`, `tiefe`, `sichtbar`, `bahn`, `ueberraschung`,
`richtung`, `versteck`, `deckungOben`, `fern`, `panzer`, `flugArt`,
`versteckt`, `bossPhase`, `schwarmId`, `vx`, `maxFlugZeit`, `t` sowie
`auf`/`halt`/`ab`/`gesamt`. `zustand().munition` und `zustand().waffenMunition`
liefern Magazin und Reserve des eigenen Spielers bzw. aller vier Waffen;
`zustand().waffe` und `zustand().waffeName` die aktive Waffe.
`zustand().waffenDaten` liefert die vier Waffenkonfigurationen (Modus,
Schaden, Feuerrate, Magazin, Nachladezeit, Streuung, Kugeln, Automatik, Kette,
`reserve`, `reserveUnendlich`, `wirkung`, `flaeche`, `rueckstoss`).

Ungültige Konfigurationen verändern den Zustand nicht. Die festen
Fehlercodes sind `spiel-nicht-bereit`, `konfiguration-muss-objekt-sein`,
`unbekanntes-feld`, `unbekannte-stufe`, `stufe-muss-text-sein`,
`level-muss-1-bis-18-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`,
`unbekannte-aktion`, `aktion-nicht-erlaubt` und `daten-muessen-objekt-sein`;
zusätzlich `unbekannte-welt` und `unbekannte-waffe` für die Auswahlfelder.

### Ereignisse

`geckoshooter:bereit`, `geckoshooter:ende`, `geckoshooter:pausiert`,
`geckoshooter:weiter`, `geckoshooter:onlineSync`, `geckoshooter:onlineStarten`,
`geckoshooter:onlineNochmal`, `geckoshooter:onlineVerlassen`.

- `bereit`: `{version}` genau einmal.
- `ende`: `{grund: "gewonnen"|"verloren", punkte, level, levelName, levelAnzahl,
  tick, welt, modus, stufe, waffe, treffer, schuesse, besteCombo, zwei,
  punkteSpieler1, punkteSpieler2, trefferSpieler1, trefferSpieler2}` genau
  einmal je ausgespielter Partie.
- `onlineSync`/`onlineStarten`/`onlineNochmal`/`onlineVerlassen`: Ereignisse
  der Connector-Brücke; Snapshots laufen etwa im 90-ms-Takt, Gast-Ziele
  gedrosselt, Gast-Schüsse sofort mit Sequenznummer. Die laufende Online-Partie
  speichert keine lokalen Rekorde.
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
js/level.js             18 Level und vier Boss-Archetypen
js/spiel.js             Mechanik, Darstellung, Eingaben, Schnittstelle
js/lader.js             Bildcache, Platzhalter, Cache-Version (3)
js/ton.js               WAV-Sounds und Musik
js/waffen.js            vier Waffen mit eigenen Spielweisen
js/welten/{normal,buben,maedchen}.js  Figuren, Farben, Hintergründe und Verstecke
assets/…                eigene SVGs, WAVs (Verstecke werden im Canvas gezeichnet)
../../geckoshooter-bruecke.js  Connector-Brücke (Online-Koop)
../../connector-online/geckoshooter.go  Serverlogik (/api/geckoshooter)
```

## Bewusste Grenzen

- Online gibt es nur den Koop zu zweit auf einem Feld; Solo und lokaler Koop
  brauchen keinen Connector. Online-Rekorde werden nicht gespeichert, Pause
  ist online gesperrt (Revanche startet der Gastgeber).
- Die Grafiken sind eigene, hochwertige Platzhalter im einheitlichen
  SVG-Stil, keine lizenzierten Markenfiguren.
- Im Testbrowser laufen `requestAnimationFrame` und echte Vollbildumschaltung
  eingeschränkt; die Spielmechanik wurde dort über die API und echte
  Maus-/Touch-Ereignisse geprüft.
