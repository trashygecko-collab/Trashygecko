# Gecko Dungeon Escape – Übersicht der benötigten Grafiken

Stand: 01.01.2027, umgesetzt am 02.01.2027 (Priorität 1). Diese Übersicht beschreibt, was
das Spiel heute darstellt und welche individuellen Grafiken fehlen, um die provisorischen
Zeichnungen zu ersetzen. **Priorität 1 ist umgesetzt** (siehe Abschnitt 6); Priorität 2 und 3
fehlen noch.

## 1. Was heute schon vorhanden ist

Das Spiel lädt **keine einzige Bilddatei**. Alle Darstellungen entstehen zur Laufzeit
auf Canvas und in CSS und sind bewusst als hochwertige Provisorien angelegt:

| Bereich | Heutige Umsetzung | Ort im Spiel |
|---|---|---|
| Boden, Wände, Treppe | prozedural erzeugte, nahtlose Canvas-Texturen (Steinplatten, Mauerwerk, Stufen) in drei dunklen Paletten | `30_sicht.js`, `baueBodenTextur`, `baueWandTextur`, `baueTreppenTextur` |
| Türen | gezeichnete Türblätter mit Öffnungswinkel, Scharnier und Dunkelheit dahinter | `zeichneTuer`, `zeichneTuerBlatt` |
| Spieler | Junge und Mädchen als gezeichnete Figuren mit Lauf-, Blick- und Taschenlampen-Animation; Todesfigur liegend | `zeichneFigur` |
| Gegner | Geist, Skelett, Zombie und Riesenspinne als gezeichnete Figuren mit eigenen Bewegungsmustern | `zeichneGegner` |
| Dekorationen | Fass, Kiste, Sack, Eimer, Sarkophag, Tisch, Stuhl, Truhe, Streckbank, Käfig, Säule, Kette, Gitter, Fackel, Waffenständer, Schild, Banner, Bogen, Kerze, Spinnweben; am Boden Riss, Kiesel, Knochen, Stroh, Blut, Pfütze | `baueDekoSprite`, `zeichneBodenDeko` |
| Startvorschau | gezeichnete Szene mit Flamme, Figur, Skelett und Spinne | `startVorschauZeichnen` |
| Oberfläche | CSS-Formen, Farbverläufe, Text, SVG der Trashy-Gecko-Seiten | `gecko-dungeon.css`, `gecko-dungeon.html` |

Die Provisorien sind vollständig spielbar und bleiben Fallback, wenn eine Grafik fehlt
oder nicht geladen werden kann. Licht, Sichtpolygone und Sichtbarkeit hängen **nicht** von
den Grafiken ab.

## 2. Technische Vorgaben für alle neuen Grafiken

- Format: **WebP mit Alpha** (verlustfrei für Figuren und Deko, verlustbehaftet mit
  Qualität 82–90 für große Flächen); PNG nur als Quelle im Arbeitsordner.
- Farbraum sRGB, keine eingebrannten Lichtkegel, keine harten Schlagschatten, keine
  eingebrannte Vignette – Licht und Dunkelheit zeichnet das Spiel selbst.
- Drei Stile (`klassisch`, `mädchen`, `buben`) nutzen dieselben Dateien und werden über
  Palettenfärbung (Tint/Filter) dunkel eingestimmt. Keine dreifachen Dateisätze nötig.
- Kacheln nahtlos kachelbar, Kanten ohne sichtbare Nähte, Steinplatten mit Fugen an der
  Kachelgrenze.
- Figuren immer nach **unten blickend** (Draufsicht) mit Blickrichtung Norden als
  Referenz; das Spiel dreht die Waffe/Lampe separat, die Figur wird über Richtung und
  Laufphase animiert.
- Wegen schwacher Android-Geräte: Figurenblätter ≤ 1024 × 1024 px, Einzeldateien
  ≤ 150 KB, gesamter neuer Bildbedarf ≤ 2,5 MB (idealerweise ≤ 1,5 MB), Lazy Loading
  außerhalb des ersten Bildes nicht nötig, da nur wenige Atlanten geladen werden.
- Dateinamen und Ablage unter `spiele/arcade/gecko-dungeon/grafik/`. Das Spiel erkennt
  vorhandene Dateien; fehlt eine Datei, wird weiterhin die gezeichnete Ersatzdarstellung
  verwendet.

## 3. Benötigte Grafiken im Einzelnen

### 3.1 Priorität 1 – Kerker-Grundfläche (Tileset)

| Datei | Inhalt | Maße | Hinweise |
|---|---|---|---|
| `grafik/boden-platten-a.webp` | graue Steinplatten, große Platten, Fugen, leichte Abnutzung | 256 × 256, nahtlos | Grundkachel für alle Räume; Variante A: regelmaßiges Plattenraster |
| `grafik/boden-platten-b.webp` | gebrochene/versetzte Platten, Moos in Fugen | 256 × 256, nahtlos | Variante B für Gänge und ältere Gewölbe |
| `grafik/boden-platten-c.webp` | grober Steinboden mit Kies und Rissen | 256 × 256, nahtlos | Variante C für Zellen, Gruften, Folterraum |
| `grafik/boden-platten-d.webp` | Ton-/Erdreich mit Steinen und Strohresten | 256 × 256, nahtlos | Variante D für Lager und Sackgassen |
| `grafik/wand-stein-a.webp` | graues Bruchsteinmauerwerk mit dunklen Fugen | 256 × 256, nahtlos | Wandfläche; Variante A |
| `grafik/wand-stein-b.webp` | behauener Quaderstein, feiner Mörtel, Algen | 256 × 256, nahtlos | Wandfläche; Variante B für Hallen/Wachräume |
| `grafik/wand-stein-c.webp` | roher Fels mit Wurzelresten und Feuchtigkeit | 256 × 256, nahtlos | Wandfläche; Variante C für Gewölbe/Gruften |
| `grafik/wand-kante.webp` | dunkle Abschlusskante/Mauerkrone als Overlay | 256 × 64, nahtlos in X | Wird über Wandkacheln gelegt, um die steile Draufsicht räumlich zu machen |
| `grafik/treppe.webp` | Steintreppe nach oben, dunkler Schacht mit Stufen und warmem Schimmer am oberen Rand | 256 × 256 | Ersetzt die gezeichnete Treppe; kein Leuchteffekt eingebrannt, nur Material und Tiefe |

### 3.2 Priorität 1 – Türen

| Datei | Inhalt | Maße | Hinweise |
|---|---|---|---|
| `grafik/tuer-blatt.webp` | schweres Eichen-/Eisenblatt mit Beschlägen, Nagelbändern und Ring | 128 × 192, transparent | Wird um den Scharnierpunkt gedreht (Öffnungswinkel 0–90°); zwei Ausführungen nicht nötig, Drehung reicht |
| `grafik/tuer-rahmen.webp` | steinerner Türrahmen mit Eisenscharnieren, seitlich offen | 256 × 96, transparent | Liegt unter dem Türblatt auf der Wandkante |
| `grafik/tuer-gitter.webp` | halbtransparentes Eisenfallgitter für Zellen | 128 × 192, transparent | Zusätzliche Variante für Gefängniszellen; gleiche Dreh-/Öffnungslogik |

### 3.3 Priorität 1 – Spieler (Junge und Mädchen)

| Datei | Inhalt | Maße | Hinweise |
|---|---|---|---|
| `grafik/spieler-junge.webp` | Animationsblatt: Junge mit dunkler Jacke, Hose, Stiefeln und Taschenlampe in der Hand | 768 × 768, 8 Spalten × 8 Reihen, Einzelbild 96 × 96 | 8 Reihen: Gehen in 4 Richtungen (je 6–8 Bilder), Stehen in 4 Richtungen (je 1–2 Bilder); das untere Ende der Figur liegt auf der Zellmitte |
| `grafik/spieler-maedchen.webp` | Animationsblatt: Mädchen mit Zopf/Kapuze, Umhang oder Jacke, Stiefeln und Taschenlampe | 768 × 768, 8 × 8, Einzelbild 96 × 96 | Gleiches Raster und gleiche Fußposition wie der Junge, damit die Animationen getauscht werden können |
| `grafik/spieler-tot.webp` | liegende Figur (Junge/Mädchen je ein Bild, nebeneinander) | 256 × 128, transparent | 2 Einzelbilder 128 × 128: auf dem Boden liegend, Lampe erloschen daneben |
| `grafik/lampe-kegel.webp` | weicher Lichtkegel nur als optionale Textur für die Startvorschau (nicht für die Spielwelt!) | 512 × 512, transparent | Im Spiel selbst bleibt die Lichtmaske mathematisch (Sichtpolygon); diese Datei ist nur Deko der Startvorschau und kann entfallen |

### 3.4 Priorität 1 – Gegner

| Datei | Inhalt | Maße | Hinweise |
|---|---|---|---|
| `grafik/gegner-geist.webp` | blass bläulicher Geist, schwebend, verzerrter Saum, dunkle Augenhöhlen | 512 × 512, 4 × 4, Einzelbild 128 × 128 | 8–12 Bilder: Schweben, Wogen des Saums, leichtes Auf-/Abgleiten; halbtransparente Ränder; im Spiel zusätzlich mit 0,8–0,95 Deckkraft |
| `grafik/gegner-skelett.webp` | Skelett mit Helmresten/Lumpen, klappernde Glieder | 512 × 512, 4 × 4, Einzelbild 128 × 128 | 4 Richtungen × 4 Gehbilder; Knochen klar getrennt, damit die Bewegung bei kleiner Kachel lesbar bleibt |
| `grafik/gegner-zombie.webp` | schlurfender Zombie in zerrissener Kleidung, hängende Arme | 512 × 512, 4 × 4, Einzelbild 128 × 128 | 4 Richtungen × 4 Gehbilder; asymmetrische Haltung für das Schlurfen |
| `grafik/gegner-spinne.webp` | Riesenspinne mit langen behaarten Beinen, dunkler Panzer, rote Augenpunkte | 512 × 512, 4 × 4, Einzelbild 128 × 128 | 4 Richtungen × 3 Laufphasen (oder 8 Beinphasen); deutliche Beinbewegung, damit Tempo und Pausen erkennbar sind |

### 3.5 Priorität 2 – Dekorationen (Objekte)

Einzelbilder als transparente WebP, jeweils mit Licht von oben links, ohne Bodenschatten
(den Schatten setzt das Spiel). Größenangabe = Motorgröße in Kacheln bei 1,0.

| Datei | Inhalt | Maße (px) | Spielgröße |
|---|---|---|---|
| `deko/fass.webp` | Eichenfass mit Eisenreifen, Dauben, Deckel | 160 × 192 | 1,0 × 1,2 |
| `deko/kiste.webp` | schwere Holzkiste mit Eisenbeschlägen | 160 × 144 | 1,0 × 0,9 |
| `deko/sack.webp` | Jutesack, prall gefüllt, verschnürt | 128 × 128 | 0,8 × 0,8 |
| `deko/eimer.webp` | Holzeimer mit Eisenring und Wasserrand | 96 × 112 | 0,6 × 0,7 |
| `deko/truhe.webp` | eisenbeschlagene Truhe mit Schloss | 176 × 128 | 1,1 × 0,8 |
| `deko/tisch.webp` | alter Holztisch mit abgenutzter Platte | 192 × 144 | 1,2 × 0,9 |
| `deko/stuhl.webp` | windschiefer Holzstuhl | 112 × 144 | 0,7 × 0,9 |
| `deko/sarkophag.webp` | steinerner Sarkophag mit Deckelrelief und Rissen | 192 × 256 | 1,2 × 1,6 |
| `deko/streckbank.webp` | Folter-Streckbank mit Lederriemen, Kurbel, Rost | 288 × 144 | 1,8 × 0,9 |
| `deko/kaefig.webp` | eiserner Käfig mit Kette am Boden, Gitterstäbe | 176 × 208 | 1,1 × 1,3 |
| `deko/saeule.webp` | gemauerte Steinsäule mit Kapitell und Sockel | 128 × 224 | 0,8 × 1,4 |
| `deko/waffenstaender.webp` | Holzbock mit Speer, Schwert und Schild | 192 × 176 | 1,2 × 1,1 |
| `deko/banner.webp` | zerfetztes Stoffbanner mit Wappenrest | 96 × 192 | 0,6 × 1,2 |
| `deko/bogen.webp` | Wandbogen/Nische als Wandaufsatz | 192 × 128 | 1,2 × 0,8 |
| `deko/schild.webp` | verbeulter Wappenschild an der Wand | 96 × 112 | 0,6 × 0,7 |
| `deko/fackel.webp` | eiserne Wandfackel mit Rußspuren (ohne Flamme; Flamme animiert das Spiel) | 64 × 128 | 0,4 × 0,8 |
| `deko/kerze.webp` | Wachskerze mit Tropfenrand auf kleinem Teller | 64 × 96 | 0,4 × 0,6 |
| `deko/kette.webp` | schwere Wandkette mit Haken und Ringen | 96 × 160 | 0,6 × 1,0 |
| `deko/gitter.webp` | eisernes Zellgitter/Fenster für Wände | 128 × 128 | 0,8 × 0,8 |

### 3.6 Priorität 2 – Bodendetails (Overlay-Deko)

| Datei | Inhalt | Maße (px) | Hinweise |
|---|---|---|---|
| `deko/boden-knochen.webp` | verstreute Knochen, Rippen, kleiner Schädel | 128 × 96 | transparent, flach liegend |
| `deko/boden-stroh.webp` | Stroh- und Heuhäufchen mit einzelnen Halmen | 128 × 96 | transparent |
| `deko/boden-riss.webp` | Netz aus Bodenrissen | 128 × 128 | transparent, dunkle Fugen |
| `deko/boden-pfuetze.webp` | dunkle Wasserpfütze mit Rand | 128 × 96 | transparent, leicht glänzend |
| `deko/boden-blut.webp` | eingetrocknete dunkle Blutflecken | 128 × 96 | transparent, dezent |
| `deko/boden-kiesel.webp` | Gruppe kleiner Kieselsteine | 96 × 64 | transparent |
| `deko/spinnwebe-ecke.webp` | Spinnwebe für Raumecken | 128 × 128 | transparent, halbtransparente Fäden |
| `deko/spinnwebe-wand.webp` | Spinnwebe über Wand/Balken | 160 × 96 | transparent |

### 3.7 Priorität 3 – Startseite, Vorschau und Marke

| Datei | Inhalt | Maße | Hinweise |
|---|---|---|---|
| `grafik/start-titel.webp` | Startillustration: Kerkerflur mit Taschenlampenkegel, Junge und Mädchen von hinten, Schattenriss eines Geists | 1600 × 900, WebP q85 | Wird in der Startkarte als Hintergrund mit dunklem Verlauf eingebunden; alle drei Stile tönen sie dunkel ein |
| `grafik/start-titel-hoch.webp` | gleiche Szene im Hochformat beschnitten | 900 × 1200 | Für Handy/Tablet hoch |
| `grafik/start-preview.webp` | kleine Vorschau für die Connector-/Spielhallen-Kachel | 640 × 360 | Optional; die Kachel nutzt heute Symbol-SVG |
| `grafik/marke-gecko-dungeon.webp` | Logo/Schriftzug „Gecko Dungeon Escape“ (Fackel oder Gecko-Silhouette im Buchstaben G) | 800 × 220, transparent | Optional für Startkarte und Teilen-Bild |
| `grafik/icon-gegner.webp` | vier kleine Gegner-Symbole (Geist, Skelett, Zombie, Spinne) für Regeln/Übersicht | 4 × 96 × 96, transparent | Optional; Regeln sind heute reiner Text |

## 4. Nicht benötigt

- Keine Minimap, keine Kompass-, Pfeil-, Pfad- oder Zielmarkierungen (ausdrücklich
  ausgeschlossen).
- Keine Waffen, Munition, Lebenspunkte, Batterien, Inventar- oder Fähigkeitssymbole.
- Keine Partikel- oder Lichtkegel-Texturen für die Spielwelt; die Beleuchtung bleibt
  geometrisch (Raycast-Sichtpolygon).
- Keine Hintergrundmusikdateien (nur räumliche Einzelklänge, siehe Spiel).
- Keine dreifachen Stilsätze; die Stile tönen dieselben Grafiken dunkel ein.

## 6. Umgesetzter Stand (02.01.2027)

**Gebaut (Priorität 1, 19 Dateien, 449,9 KB, größte 96,4 KB):**
`grafik/boden-platten-{a,b,c,d}.webp`, `wand-stein-{a,b,c}.webp`, `wand-kante.webp`,
`treppe.webp`, `tuer-blatt.webp`, `tuer-rahmen.webp`, `tuer-gitter.webp`,
`spieler-junge.webp`, `spieler-maedchen.webp`, `spieler-tot.webp`,
`gegner-{geist,skelett,zombie,spinne}.webp`. Erzeugt aus den Quellen
`temp/geckodungeon-2027/grafik_bauen.py`, `grafik_kacheln.py`, `grafik_zeichner.py`,
`grafik_skelett.py`, `grafik_zombie.py`, `grafik_getier.py`; PNG-Quellen und
Kontaktbögen liegen unter `temp/geckodungeon-2027/grafik-quelle/`.

**Einbindung mit Rückfall:** `gecko-dungeon.js` lädt alle 19 Dateien asynchron unter
`grafik/`. Fehlt eine Datei oder schlägt der Abruf fehl, bleibt für genau diesen Bereich
die bisherige Canvas-Zeichnung aktiv; das Spiel bleibt vollständig spielbar. Kacheln und
Sprites werden je Stil eingetönt (klassisch `rgb(255,244,228)`, Mädchen `rgb(238,198,222)`,
Buben `rgb(190,206,236)`).

**Abweichungen zur Planung:**
- Fußpunkt der Spielerzelle liegt bei y = 87 von 96 (nicht Zellmitte), damit die Figur die
  Kachelhöhe natürlich füllt; das Spiel rechnet den Fußpunkt auf die Figurposition um.
- Die Taschenlampe steckt nicht fest im Blatt: der Körper kommt aus dem Animationsblatt,
  Arm und Lampe dreht das Spiel separat in Blickrichtung (mit kleinem Lichthof an der Linse).
- Die eigene Figur wird nach der Lichtmaske gezeichnet, damit sie auch sichtbar bleibt,
  wenn die Lampe nach Süden oder zur Seite zeigt; die Lichtmaske selbst (Sichtpolygon,
  Raycast, Wände/Türen) ist unverändert.
- Geist nutzt alle 16 Bilder als Schwebezyklus (4 × 4), die Spinne 4 Laufphasen je Richtung.

**Geprüft:** 19/19 Dateien laden mit HTTP 200 und `image/webp`, 0 Konsolenfehler; drei
Stile auf Startseite und im Spiel gesichtet; Rückfalltest mit drei blockierten Dateien
(16 geladen, Spiel startet, gezeichnete Ersatzdarstellung für die fehlenden Teile);
Online-Runde über den Connector mit neuen Figuren für Junge und Mädchen grün.
**Offen:** Priorität 2 (Deko, Bodendetails) und 3 (Startillustration, Marke) sind nicht
gebaut; keine Sichtprüfung auf einem echten 360 × 640-Handy; kein fps-Vergleich auf
schwachen Androiden.

## 5. Abnahme und Rückfall

1. Datei nach Namensschema unter `grafik/` bzw. `deko/` ablegen; das Spiel lädt sie beim
   nächsten Start automatisch und nutzt sie anstelle der gezeichneten Ersatzdarstellung.
2. Prüfen: vollständige Figur je Animationsphase sichtbar, Fußpunkt auf der Kachelmitte,
   keine Ränder/abgeschnittenen Glieder, transparente Bereiche sauber, bei allen drei
   Stilen dunkel genug, auf 360 × 640 noch lesbar, 60 fps auf Desktop und keine
   Größenüberschreitung der Atlanten.
3. Fällt eine Datei aus oder fehlt sie, bleibt die heutige Canvas-Zeichnung aktiv; das
   Spiel bleibt vollständig spielbar.

## 7. Dekorationsgrafiken einbinden (02.01.2027)

Das Spiel hat jetzt ein regelbasiertes Dekorationssystem (`src/22_deko.js` im Arbeitsordner,
im gebauten `gecko-dungeon.js` als eigener Teil sichtbar). Jeder Gegenstand steht im Katalog
`DEKO_KATALOG` mit Ort (`wand`/`boden`), Groesse in Kacheln, Seltenheit, Raumthemen, Blockierung,
Ausrichtung, Kosten und Begleitobjekten. **Die Katalogwerte sind massgeblich**, auch fuer Bilder:
Ein Bild wird immer auf das Feld `groesse` skaliert (z. B. Sarkophag 0,98 x 1,28 Kacheln,
Tisch 1,18 x 0,86, Streckbank 1,18 x 0,74, Wiege 1,05 x 0,85, Spiegel 0,62 x 0,98,
Puppe 0,5 x 0,68, Torte 0,55 x 0,5). Die frueheren Groessenangaben in Abschnitt 3.5 weichen
davon ab; bitte die Katalogwerte verwenden, damit nichts ueberlappt.

**Neue Deko-Art anlegen (ohne die Generierung anzufassen):**
1. Bild als WebP mit Alpha unter `spiele/arcade/gecko-dungeon/deko/<name>.webp` ablegen.
   Das Bild wird unten mittig auf dem Feld verankert gezeichnet (wie die bisherigen Sprites),
   fuer Bodenmoebel quer (Standard) oder hochkant (wenn `ausrichtung: ["h","v"]` gedreht wird).
   Wandstuecke werden auf allen vier Seiten gleich ausgerichtet gezeichnet; Schatten und
   Lichtkanten bringt der Zeichner selbst an.
2. In `src/22_deko.js` einen Eintrag ergaenzen, z. B.
   `dekoDefiniere("spinnennetz_gross", { ort: "wand", seite: ["N","W","O","S"], groesse: [0.85,0.85],
   kosten: 1.0, seltenheit: 0.9, themen: { keller: 1.5, gruft: 1.0 }, grafik: "spinnennetz_gross.webp" });`
   Fuer neue Gegenstandsgruppen (z. B. Kueche, Schmiede, Zauberkammer) lohnt ein neues Thema
   in `DEKO_RAUMTHEMEN` (mit Gewicht je Raumtyp); die Titel der Themen sind frei waehlbar,
   solange die `themen`-Schluessel der Gegenstaende dazu passen.
   Bodenmoebel: `blockiert: true`, `ausrichtung: ["h"]` oder `["h","v"]`, evtl. `begleiter`.
   Bodenzeichen: `blockiert: false` (werden auf den Boden gezeichnet, ohne zu blockieren).
3. Bauen (`python bauen.py` im Arbeitsordner) und spiegeln (`python spiegeln.py`); `t16_deko.js`
   prueft neue Arten automatisch mit (Katalog, Platzierung, Ueberlappung, Erreichbarkeit).
4. Fehlt die Bilddatei oder fehlt `grafik`, bleibt die gezeichnete Darstellung (bei unbekannter
   Art ein schlichter Steinblock) – das Spiel laeuft weiter.

**Geprueft mit einer Testdatei:** Eine nur per Katalogeintrag angemeldete Art mit
`grafik: "testbild.webp"` loeste genau einen Abruf aus, wurde nach dem Laden gezeichnet
(6561 Bildpunkte im Bildschirmfoto) und erzeugte ohne `grafik` keinen Abruf und keinen Fehler.
Die bisherigen 30 Arten zeichnet das Spiel weiterhin selbst (Prioritaet 2 ist offen).

## 8. Grundlegende grafische Darstellung: Texturen und Ersatzgrafik-Liste (02.01.2027)

**Befund.** Die bisherigen Boden- und Wanddateien (`boden-platten-a..d.webp`, `wand-stein-a..c.webp`)
sind Mosaikboegen aus mehreren kleinen Einzelkacheln ohne durchgehende Kanten. Sie lassen sich
nicht nahtlos ueber eine Raumflaeche legen und erzeugten den sichtbaren Flickenteppich. Als
Endloesung sind sie ungeeignet. Die Dateien bleiben ungenutzt im Ordner liegen (nichts geloescht)
und stehen nicht mehr in `GRAFIK_DATEIEN` (dort jetzt 17 Dateien).

**Aktuelle Loesung (prozedural, nahtlos).** `tex_erzeugen.py` (Pillow + numpy) erzeugt fuenf
kachelbare WebP-Texturen; jede wurde als 2x2-Kachelprobe auf Kanten geprueft. Das Material eines
Raums wird deterministisch aus Raumtyp und Thema gewaehlt, nicht je Kachel. Die Textur wird
durchgehend mit 128 px je Kachel gemappt (512er Textur = 4 x 4 Kacheln). Risse, Schmutz, Feuchte,
Moos, Staub und beschaedigte Platten liegen als prozedurale Overlays je Raum (40 px je Kachel)
bzw. als 8x8-Kachelstuecke fuer Gaenge (32 px je Kachel) darueber; sie sind gecacht.

| Nr | Datei | Groesse / Bytes | Inhalt | Verwendung |
| 1 | grafik/boden-steine.webp | 512 x 512, 43.818 B | 4 x 4 dunkle unregelmaessige Steinplatten mit Moertelfugen, Rissen, Flecken | Raumtyp je Thema (Steine) |
| 2 | grafik/boden-pflaster.webp | 512 x 512, 41.448 B | 4 x 4 Kopfsteinpflaster | Raumtyp je Thema (Pflaster), Gaenge |
| 3 | grafik/boden-erde.webp | 512 x 512, 40.944 B | 4 x 4 festgetretene Erde mit Kies und Steinen | Raumtyp je Thema (Erde) |
| 4 | grafik/wand-front.webp | 512 x 512, 33.424 B | Mauerwerk aus groesseren Bloecken, 256 px je Kachel | sichtbare Wandflaeche der Nordwand |
| 5 | grafik/wand-krone.webp | 256 x 256, 8.806 B | dunkle Blockkrone (Mittelwert 44,5/255) | Seiten- und Suedmauern, obere Kante der Nordwand |

**Konkrete Ersatzgrafik-Liste (falls hoehere Qualitaet gewuenscht ist).** Die fuenf obigen Texturen
sind vollwertige, nahtlose Endgrafiken und keine Platzhalter. Werden sie durch gezeichnete oder
fotografierte Kuenstlertexturen ersetzt, gilt fuer alle: Boden in senkrechter Draufsicht ohne
Fluchtpunkt, Wand in Frontalansicht ohne Fluchtpunkt; keine eingebackene Beleuchtung oder
Schatten (Licht, Lichtkegel und Schatten bringt die Engine an); Kanten an allen Seiten nahtlos
(2x2-Probe); WebP Qualitaet 80, 512 x 512 (oder 1024 x 1024 fuer hohe Aufloesung), hoechstens
120 KB je Datei; dunkle, entsaettigte Farben, damit der Lichtkegel die Flaeche praegt.

| Nr | Datei | Groesse | Inhalt | Prioritaet |
| 1 | grafik/boden-steine.webp | 512 x 512, nahtlos, 4 x 4 Platten | dunkle Steinplatten, Moertel, Risse, Flecken | hoch |
| 2 | grafik/boden-pflaster.webp | 512 x 512, nahtlos, 4 x 4 | kleineres Kopfsteinpflaster | hoch |
| 3 | grafik/boden-erde.webp | 512 x 512, nahtlos | Erde, Kies, einzelne Steine | mittel |
| 4 | grafik/wand-front.webp | 512 x 512, nahtlos | Mauerwerk der Wandflaeche (256 px je Kachel) | hoch |
| 5 | grafik/wand-krone.webp | 256 x 256, nahtlos | dunkle Blockkrone | hoch |
| 6 | optional: je Boden drei Zustandsvarianten (trocken, feucht, moosig) | 512 x 512, nahtlos | fuer die Liste 1-3 | mittel |
| 7 | optional: wand-front-beschaedigt.webp, wand-krone-riss.webp | wie 4/5 | beschaedigte Wandvarianten | niedrig |

Ersetzen: neue Datei unter demselben Namen ablegen, `python bauen.py`, `python spiegeln.py`.
Die alten Mosaikboegen (`boden-platten-a..d`, `wand-stein-a..c`) nicht mehr verwenden.
Figuren, Gegner, Tueren und Dekorationen sind weiterhin gezeichnete Sprites und nicht Teil
dieser Texturliste.
