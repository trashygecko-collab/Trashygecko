# Gecko Shooter

Eigenständiges Moorhuhn-Arcade-Spiel für TrashyGecko. Solo und lokal zu zweit
läuft es ohne Server direkt über `file://` oder einen statischen Server. Für
den Online-Koop zu zweit kommt der Trashy-Gecko-Connector dazu
(`/api/geckoshooter`, Brücke `spiele/geckoshooter-bruecke.js`).

## Start und Steuerung

- **PC:** linke Maustaste schießt (die Pistole mit jedem Klick, Gag-Waffen
  werfen einmal je Klick), `R` lädt nach, `1`–`4` wechselt die Waffe,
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
  Seite in der Sammlung läuft. Im Connector-Rahmen steht oben bereits ein
  Vollbild-Knopf; der eigene Kopf-Knopf ist dort ausgeblendet.

## Zu zweit (online)

- **Startseite:** Die Startseite ist kompakt: nur Titel, Weltwahl,
  Highscore, Spielmodi, Schwierigkeit, Waffenwahl und Startknopf – ohne
  großes Vorschaubild und ohne Erklärungstexte. Der lokale Koop bleibt als
  API (`start({ zwei: true })`) erhalten; online wird zu zweit über den
  Connector gespielt.
- **Online:** Beide Geräte spielen über den Connector auf demselben Feld.
  Der Gastgeber führt Feld, Ziele und Effekte und schickt den Stand; der Gast
  schickt seine Zielposition und seine Schüsse. Der Server führt Tisch,
  Status, Teamwertung, beide Spielerstände und die letzten Gast-Schüsse.
- **Gemeinsam:** ein Feld mit denselben Zielen, gemeinsame Spielzeit und
  gemeinsames Ende. Treffer und Punkte werden je Spieler getrennt gezählt;
  die Teamwertung ist die Summe beider Spielerstände. Pause ist online
  deaktiviert, die Revanche startet der Gastgeber.
- Die Teamwertung und beide Spielerstände stehen im Koop-HUD
  (`#coopHud`) und im Ergebnisblatt; die P2-Farbe kommt aus `--akzent2` der
  jeweiligen Welt.

## Modi

| Modus | Dauer | Besonderheit |
|---|---|---|
| 60 Sekunden | 60 s | Klassische Jagd |
| 90 Sekunden | 90 s | Längere Jagd, etwas dichtere Spawns |
| Endlos | offen | Leben; entkommene normale Ziele kosten ein Leben, die Schwierigkeit steigt |
| Level | 20 Level | Quote `7 + 2 × Level`, danach steigen Tempo und Anzahl; Levelzeit `42 + 3 × Level` |
| Präzision | 60 s | Nur Pistole mit unendlicher Reserve (Magazin wird nachgeladen), 16 normale Ziele, Spezialwaffen gesperrt |

Die Schwierigkeit (`leicht`, `normal`, `schwer`, `extrem`) ändert Tempo,
Spawnabstand, maximale Zielzahl, Punktefaktor und (im Endlosmodus) die Leben.
Die API-Levelauswahl reicht von 1 bis 20; der Startbildschirm beginnt beim
gespeicherten Level und steigert es automatisch.

## Waffen

Die **Pistole** ist die Hauptwaffe und bleibt immer zuverlässig verfügbar.
Ihre Reserve ist unbegrenzt (`12 / ∞`), das Magazin mit 12 Schüssen muss aber
wie bei jeder Waffe nachgeladen werden. Ist das Magazin leer, lädt die Pistole
automatisch nach; `R` und der Nachladen-Knopf laden vorher nach. Die drei
weiteren Plätze sind alberne **Gag-Waffen** mit begrenzter Munition: 8 Würfe
(1 im Magazin, 7 Reserve) je Partie. Danach zeigen sie `0 / 0` und „leer“;
der Wechsel zur Pistole bleibt jederzeit möglich. Im Präzisionsmodus sind sie
gesperrt; im Koop startet Spieler 2 immer mit der Pistole.

| Waffe | Verhalten | Munition | Wirkung |
|---|---|---|---|
| Pistole | Einzelschuss im Fadenkreuz, 260 ms | 12 / ∞, Nachladen 0,95 s | 1 Schaden, normale Jagd und Bosskampf |
| Quietschente | Wurf in hohem Bogen, 430 ms | 1 / 7, Nachladen 0,2 s | Quiekt, wackelt am Ziel, 1 Punkt, kein Schaden |
| Konfettikanone | Plopp mit Konfettischauer, 620 ms | 1 / 7, Nachladen 0,2 s | Wirbelt Konfetti ums Ziel, 1 Punkt, kein Schaden |
| Sahnetorte | Tortenwurf mit Sahne, 760 ms | 1 / 7, Nachladen 0,2 s | Klebt am Ziel, 1 Punkt, kein Schaden |

Die Gag-Treffer laufen über eigene Würfe und Spritzer (`gagWuerfe`,
`gagSpritzer`) und zählen getrennt (`gagTreffer`); sie beschädigen weder
normale Ziele noch den Boss. Der Waffenwechsel bleibt bei 160 ms und bricht
ein laufendes Nachladen ab. Der aktive Waffenknopf im Dock ist mit Rahmen,
Leuchten, ✓-Badge und `aria-pressed="true"` eindeutig markiert; alle Knöpfe
zeigen `Magazin/Reserve`, HUD und Koop-HUD zeigen Waffe und Munition des
eigenen Spielers. `R` und der Touch-Knopf lösen das Nachladen aus,
Touch-Geräte wechseln die Waffe per Tipp auf den Dock-Knopf. Im Online-Spiel
führt der Gastgeber Waffe und Munition beider Spieler getrennt. Der Gast
wechselt per Taste, Tipp oder API; sein Wunsch geht als Aktionsnachricht
(`schussArt: "waffe"`, `schussWaffe`) durch den Sync an den Gastgeber.
Nachladen per Knopf oder `R` beim Gast sendet `schussArt: "laden"`; der
Gastgeber führt es aus und spiegelt den Stand zurück. `zustand()` liefert
dem Gast seinen eigenen Waffen- und Munitionsstand.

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

Jede Welt besitzt fünf eigene, gezeichnete Verstecke am unteren Bildrand:
zwei Büsche, einen Stein (bei Buben einen Grabstein, bei Mädchen einen
Zuckerstein), eine Kiste (Heukiste, Sargkiste oder Geschenkbox) und einen
Stamm. Farben und Details stehen in `welt.versteckFarben`, Positionen und
Breiten in `welt.verstecke`. Die Verstecke liegen vor den Zielen und decken
sie an ihrer jeweiligen Oberkante ab; nur der Teil oberhalb des Verstecks ist
sichtbar und treffbar.

### Gegnerverhalten, Flugarten und Ebenen

Fliegende Ziele haben zusätzlich zur Figur eine **Flugart** (`flugArt`), die
Bewegung, Tempo und Größe bestimmt:

- **normal:** verschiedene Höhen und Geschwindigkeiten, Bahnen `welle`,
  `gerade`, `bogen`, `diagonal`.
- **sturz:** kommt schräg von oben, stürzt in einer weichen Kurve nach unten
  und fliegt danach wellenförmig weiter.
- **zickzack:** wechselt plötzlich die Richtung, prallt an den Feldgrenzen ab
  und dreht gelegentlich um.
- **schwarm:** 3–5 kleine Gegner erscheinen als Staffel in versetzten Reihen.
- **schnell:** flitzt mit etwa 2,35-fachem Tempo, kleiner und tief im oberen
  Bildbereich durch das Feld.
- **nah:** großer Flieger (1,36-fache Größe), langsam und dicht über der
  Deckung, mit eigenem „NAHES ZIEL!“-Hinweis.

Die Spawn-Reihenfolge mischt außerdem sechs Verhaltensweisen, damit nicht alle
Ziele dasselbe Muster zeigen:

- **Flug:** durchquert das Feld von links oder rechts in einer der Flugarten
  (im Präzisionsmodus und für Bonuszziele bleibt es bei `normal`).
- **Busch:** schaut plötzlich aus einem der Büsche hervor, bleibt kurz oben
  und taucht wieder darin ab.
- **Deckung:** taucht schnell hinter einem Stein oder Stamm auf, bleibt kurz
  und verschwindet wieder dahinter.
- **Kopf:** zeigt nur kurz Kopf und Schultern über Kiste oder Busch und duckt
  sich wieder.
- **Vordergrund:** erscheint gelegentlich riesig und nah ganz vorne im Bild,
  bleibt nur kurz sichtbar, bringt 2,4-fache Punkte und wird nicht von
  Verstecken verdeckt.
- **Überraschung:** seltener Gast, der plötzlich erscheint, nur kurz sichtbar
  bleibt und wieder verschwindet; bringt 2,2-fache Punkte.

Jedes Ziel hat eine Tiefe zwischen 0,46 und 1,36. Kleine, weit entfernte
Ziele sind flinker unterwegs und bringen 1,3-fache Punkte; nahe Ziele sind
größer und werden zuletzt gezeichnet. Die Trefferbox skaliert mit der
Größe und Tiefe des Ziels. Versteckziele sind nur oberhalb ihrer eigenen
Deckungskante und innerhalb ihres Verstecks treffbar; fliegende Ziele sind
hinter Verstecken und der vorderen Hecke nicht treffbar.

### Spielfluss und Bosskampf

Der Spawner folgt einem sichtbaren Bogen (`spielfluss`):

- **anfang:** einzelne Flieger, gelegentliche Bodenziele (höchstens eines).
- **mitte:** mehrere Flugarten (Sturz, Zickzack) und bis zu zwei Bodenziele
  aus verschiedenen Verstecken, gemischt mit Flugstaffeln.
- **spaet:** erstes Spätfenster mit fester Reihenfolge (normal, Sturz,
  Zickzack, Schwarm, Schnell, Nah), danach frei gemischt; kurze Ruhephasen
  verhindern ein Zuviel. Große Vordergrundziele erscheinen nur außerhalb des
  Bosskampfs, mit 13 s Abstand und nie zwischen anderen Zielen.
- **boss:** Warnung „ACHTUNG · <Name>“ (2 s), dann genau **ein** Bossziel.
  Während des Bosskampfs erscheinen keine regulären Ziele.
- **nachspiel:** nach dem Sieg kurze Abklingphase, danach wieder der volle
  Mix (im Endlosmodus folgt nach ~34 s der nächste Boss).

Der Boss ist deutlich größer als normale Gegner und hat eine eigene
Lebensanzeige (`#bossHud`) mit Name, Phase, Prozent und Balken. Er hat drei
Phasen: **1 Wachsam** (über 66 %), **2 Wütend** (33–66 %) und **3 Finale**
(unter 33 %). Er bewegt sich in weiten Bögen, teleportiert sich regelmäßig
(kurzes Verschwinden, Rauch, Wiederauftauchen an anderer Stelle mit Ring),
greift mit Eier-/Geister-/Sternenregen und ab Phase 2 mit Sturzflug an,
reagiert auf Treffer mit Rückstoß und Blitz und zeigt beim Abschuss eine
2-sekündige Explosion mit Konfetti und Bonus (400 × Punktefaktor). Die
Boss-Instanz wird zentral in `spiel.bossKampf` geführt; `erzeugeBossZiel`
entfernt vorhandene Bossziele, `pruefeBossEinmaligkeit` dedupliziert und der
Online-Snapshot übernimmt höchstens ein Bossziel. Host und Gast sehen denselben
Boss mit identischer Lebensanzeige; beide beschießen ihn auf demselben Feld.

Mit laufender Zeit (Endlos) bzw. Level (Level-Modus) steigen Schwallanteil
und Tempo leicht an, Ruhephasen werden kürzer und Versteckziele bleiben etwas
kürzer oben. Treffer zeigen
einen Ring, Funken, Federn, ein Treffer-X, eine kurze Abschussreaktion und
Punkte; Fehlschüsse zeigen ein graues X mit „DANEBEN“, Staub und einen roten
Fadenkreuzblitz. Jeder Schuss zieht eine sichtbare Leuchtspur vom Waffenmund
zum Zielpunkt.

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
- Waffe: Eintrag in `i.waffen` (`js/waffen.js`) mit `bild`, `sound`, `modus`,
  `feuerrate`, `magazin`, `nachladezeit`, `streuung`, `schuesse`, `schaden`,
  `automatisch`, `reserveUnendlich` und `reserve` sowie optional `gag`,
  `gagArt`. `reserveUnendlich: true` steht für die Pistole mit unendlicher
  Reserve; Spezialwaffen haben eine feste Reserve.
- Flugarten: `welt.flugFiguren` ordnet den Arten `normal`, `sturz`, `zickzack`,
  `schwarm`, `schnell` und `nah` je eine Figurenliste zu.
- Verstecke: `welt.verstecke` (Liste aus `{art: "busch"|"stein"|"kiste"|"stamm",
  x, breite}`) und `welt.versteckFarben` für die Farben.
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
GeckoShooter.start({ stufe: "schwer", modus: "level", level: 4, waffe: "schnell", welt: "buben", sound: true })
GeckoShooter.start({ zwei: true, modus: "zeit60", welt: "normal" }) // lokaler Koop
GeckoShooter.start({ stil: "normal", online: { rolle: "host", eigeneId, eigeneName, partnerId, partnerName, jetzt } })
GeckoShooter.einstellungen()
GeckoShooter.zustand()      // u. a. waffenWinkel, waffenPosition, nachladeFortschritt,
                            // spielfluss, boss{aktiv,name,hp,maxHp,phase,zustand,angriff,versteckt,besiegt,bonus,anzahl,...},
                            // gagTreffer, gagAktiv, bossAngriffe, munition{magazin,reserve,unendlichReserve,anzeige},
                            // waffenDaten[].gag/unendlich/reserve/reserveUnendlich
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
| `schiessen` / `feuer` | `{x, y, spieler?}` in Spielfeldkoordinaten (`spieler: 1` für P2) | laufende, nicht pausierte Partie; Gast schießt online über den Serverweg |
| `nachladen` | `{spieler?}` | laufende Partie; Gast lädt online über den Sync an den Gastgeber nach |
| `waffe` | `{waffe, spieler?}` oder `{index: 1…4, spieler?}` | laufende Partie; Gast wechselt online über den Sync; Gag-Waffen im Präzisionsmodus gesperrt |
| `pause` / `weiter` | – | laufende Partie |
| `neu` | – | nach Partieende oder in der Pause |
| `start` | – | Startbildschirm |
| `welt` / `stil` | `{welt}` bzw. `{stil}` | Startbildschirm, nur ohne externe Welt |
| `onlineStand` | `{game, du, jetzt}` der Brücke | online, intern |
| `onlineWeg` | `{text}` der Brücke | online, intern |

`zustand()` enthält zusätzlich `zwei`, `team: {punkte, treffer, schuesse}`,
`spieler: [{name, punkte, treffer, schuesse, fehlschuesse, x, y, imFeld,
magazin, reserve, waffeId, nachladen, combo, multi}, …]` und `online:
{aktiv, rolle, status, phase, rev, startAt, serverJetzt, gastWaffeAutomatisch,
gastZiel, p1Ziel, …}`. `zustand().extras` enthält je Ziel zusätzlich `id`,
`verhalten`, `tiefe`, `sichtbar`, `bahn`, `ueberraschung`, `richtung`,
`versteck`, `deckungOben`, `fern`, `t` sowie `auf`/`halt`/`ab`/`gesamt`.
`zustand().munition` enthält den Stand des eigenen Spielers
(`{magazin, reserve, unendlichReserve, anzeige}`), `zustand().waffe` und
`zustand().waffeName` die eigene Waffe. `zustand().waffenDaten` liefert die
vier Waffenkonfigurationen (Modus, Schaden, Feuerrate, Magazin, Nachladezeit,
Streuung, Kugeln, Automatik, Kette, `reserve`, `reserveUnendlich`).

Ungültige Konfigurationen verändern den Zustand nicht. Die festen
Fehlercodes sind `spiel-nicht-bereit`, `konfiguration-muss-objekt-sein`,
`unbekanntes-feld`, `unbekannte-stufe`, `stufe-muss-text-sein`,
`level-muss-1-bis-20-sein`, `spiel-laeuft`, `spiel-laeuft-nicht`,
`unbekannte-aktion`, `aktion-nicht-erlaubt` und `daten-muessen-objekt-sein`;
zusätzlich `unbekannte-welt` und `unbekannte-waffe` für die Auswahlfelder.

### Ereignisse

`geckoshooter:bereit`, `geckoshooter:ende`, `geckoshooter:pausiert`,
`geckoshooter:weiter`, `geckoshooter:onlineSync`, `geckoshooter:onlineStarten`,
`geckoshooter:onlineNochmal`, `geckoshooter:onlineVerlassen`.

- `bereit`: `{version}` genau einmal.
- `ende`: `{grund: "gewonnen"|"verloren", punkte, level, levelAnzahl, tick,
  welt, modus, stufe, waffe, treffer, schuesse, besteCombo, zwei,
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
js/spiel.js             Mechanik, Darstellung, Eingaben, Schnittstelle
js/lader.js             Bildcache, Platzhalter, Cache-Version
js/ton.js               WAV-Sounds und Musik
js/waffen.js            vier Waffen mit eigenen Spielweisen
js/welten/{normal,buben,maedchen}.js  Figuren, Farben und Verstecke je Stil
assets/…                eigene SVGs, WAVs (Verstecke werden im Canvas gezeichnet)
../../geckoshooter-bruecke.js  Connector-Brücke (Online-Koop)
../../connector/geckoshooter.go  Serverlogik (/api/geckoshooter)
```

## Bewusste Grenzen

- Online gibt es nur den Koop zu zweit auf einem Feld; Solo und lokaler Koop
  brauchen keinen Connector. Online-Rekorde werden nicht gespeichert, Pause
  und lokale Revanche sind online gesperrt (Revanche startet der Gastgeber).
- Die Grafiken sind eigene, hochwertige Platzhalter im einheitlichen
  SVG-Stil, keine lizenzierten Markenfiguren.
- Im Testbrowser laufen `requestAnimationFrame` und echte Vollbildumschaltung
  eingeschränkt; die Spielmechanik wurde dort über die API und echte
  Maus-/Touch-Ereignisse geprüft.
