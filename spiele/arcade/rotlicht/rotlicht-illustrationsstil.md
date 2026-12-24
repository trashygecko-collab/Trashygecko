# ROTLICHT – verbindlicher Illustrationsstil (Stufe 7)

Stand: 3.12.2026. Gilt für alle neu gezeichneten Figuren, Porträts und Szenen.
Die Stilprobe `rotlicht-stilprobe.html` zeigt sechs Figuren; `rotlicht-grafik.js`
bleibt unverändert, bis der Stil freigegeben ist.

## 1. Was das ist

Klassische 2D-Adventure-Illustration, wie sie in Erwachsenen-Adventures und
Wirtschaftsspielen der 90er aussah: handgemalt wirkende Flächen, warme
Konturen, weiche Schatten, ausgearbeitete Gesichter und ein Gag pro Figur.
Kein flacher Comic-Look, keine Icon-Sammlung, keine Emoji-Gesichter.

## 2. Format und Technik

- Canvas `0 0 360 600`, Figur steht auf einer Fußlinie bei y = 566–577.
- Jede Figur ist ein `<symbol>` mit eigener `<defs>`-Nutzung; eingebunden wird
  über `<use href="#fig-…" width="360" height="600">`.
- Keine externen Bilder, keine CDNs, keine Animation, kein Spieltext.
- Schriften nur als gezeichnete Grafik (Schilder, Etiketten), nie als UI-Text.
- Dateien bleiben CRLF; beide Ablagen (`Documents\Homepage` und
  `Documents\GitHub\Homepage`) sind byte-gleich.

## 3. Proportionen

- **2,7 bis 3,7 Kopflängen.** Je schäbiger die Figur, desto gedrungener.
  Gemessen an der Stilprobe: Omi 2,7 · Bernd 2,8 · Gerd 2,9 · Roxy 3,0 ·
  Luna 3,3 · Dr. Winkel 3,7.
- Der Kopf ist zu groß für den Körper, die Hände sind zu groß für die Arme,
  die Beine zu kurz für den Oberkörper. Das ist Absicht.
- Jede Figur hat eine eigene Silhouette: Roxy Sanduhr und Standbein, Bernd
  Bauch und Standfläche, Luna hängende Schultern, Gerd breite Schultern und
  kurze Beine, Dr. Winkel hohe schmale Linie, Omi Kugel mit Lockenwicklern.
- Nie zwei Figuren in derselben Haltung. Eine Schulter hängt, eine Hüfte ist
  herausgedrückt, der Kopf ist schief.

## 4. Aufbau von außen nach innen

1. **Silhouette** (Körper, Kleidung, Haare) – muss bei 48 px noch lesbar sein.
2. **Volumen** – Grundverlauf, zwei Schattenlagen, eine Glanzkante.
3. **Kleidung** – Falten, Nähte, Flecken, Muster, schlechter Sitz.
4. **Kopf** – Hals, Ohren, Kiefer, Wangen, Nase, Augen, Mund.
5. **Macken** – Pickel, Falte, Augenring, Schweiß, Pflaster, schiefer Zahn.
6. **Requisite** – ein Gegenstand, der die Geschichte erzählt.
7. **Hintergrund** – Wand, Möbel, Vordergrund-Dreck, Vignette.

## 5. Linie

- Außenkontur 2,6–3,2 px, Binnenlinien 1,2–2,0 px, Haarsträhnen 1,4–2,2 px.
- Farbe immer warmes Dunkelbraun `#2b1712`, nie reines Schwarz.
- `stroke-linecap="round"`, `stroke-linejoin="round"`; keine perfekten
  geometrischen Kreise für Köpfe, Augen oder Hände.
- Der Filter `#maler` (Turbulenz + 2,4 px Verschiebung) bricht die Linien
  leicht, damit sie handgezogen wirken. Er liegt über der ganzen Figur,
  nicht über dem Seitenhintergrund.
- Kontur bleibt sichtbar, auch wo weich schattiert wird.

## 6. Licht und Farbe

- Licht von links oben, warm und staubig. Schatten sind rotbraun oder
  grünlich, nie neutralgrau.
- Drei Stufen pro Fläche: Grundverlauf (4 Stopps), weicher Schatten
  (`#weich`, 4 px), Kernschatten (`#weich2`, 7 px), Glanzkante.
- Glanz sitzt auf Nase, Oberlippe, Schulter, Knöchel und Schuhspitze.
- Hintergrund drei Ebenen: Wand/Neon, Möbel/Requisiten, Vordergrund
  (Flaschen, Kippen, Geldscheine, Dreck) plus Vignette `#vignette`.
- Papierkorn `#korn` liegt mit 26 % Deckkraft auf der Figur, nicht auf dem
  ganzen Bild.

## 7. Gesicht

- **Augen:** Oberlid, Unterlid, Iris, Pupille, ein bis zwei Glanzpunkte.
  Lider dürfen hängen, Augenringe dürfen sprechen, ein Auge darf zukneifen.
- **Brauen:** asymmetrisch, eine hoch, eine tief; nie gespiegelt.
- **Nase:** Rücken, Spitze, zwei Nasenlöcher, Schatten an einer Seite.
  Kein Strich, kein Punkt.
- **Mund:** Oberlippe mit Lippenbogen, Unterlippe, Mundwinkel. Ein Mundwinkel
  geht hoch, einer runter. Zähne nur, wenn sie eine Geschichte erzählen
  (Goldzahn, Lücke, Lippenstift auf den Zähnen).
- **Ohren:** Helix, Läppchen, Innenfalte; Ohrringe hängen, sie kleben nicht.
- **Alter:** Falten als weiche Linien, nicht als Kratzer; Stoppeln als
  Punktgruppe, nicht als Fläche.
- **Mimik:** schmierig, gelangweilt, falsch freundlich, selbstüberschätzend,
  beschämt, boshaft, verzweifelt. Jede Figur hat genau eine Grundmimik.

## 8. Hände

- Handrücken, drei sichtbare Finger, Daumen. Keine Handschuhform, keine
  Strichfinger.
- Die Handhaltung erzählt: Roxy stützt die Hand in die Hüfte, Bernd umklammert
  den Wender, Luna balanciert das Tablett, Gerd hält Zigarre und Glas, Omi
  trägt Tasche und Stock, Dr. Winkel Spritze und Klemmbrett.

## 9. Kleidung

- Jede Figur trägt etwas, das nicht richtig sitzt: Bernds Schürze ist zu
  klein, Lunas Schürze fleckig, Gerds Hemd offen, Omis Morgenmantel formlos,
  Dr. Winkels Kittel zu lang, Roxys Kleid zu eng.
- Mindestens zwei Falten, eine Naht und ein Fleck pro Kleidungsstück.
- Muster nur, wenn es die Figur erzählt: Leopardenrosetten bei Roxy,
  Punktmuster bei Omi, Fischgrät bei Gerds Mantel.

## 10. Hintergrund und Gag

- Jede Figur steht in einem Ort, der zu ihr gehört: Roxys Bar mit Neonschild,
  Bernds Grillwand mit Rauch und Würsten, Lunas Diner mit „OPEN“, Gerds
  Goldbogen mit Spiegelkugel, Dr. Winkels Praxis mit Vorher-Nachher-Plakat,
  Omis Treppenhaus mit Briefkästen und „MIETE“-Schild.
- Jede Figur hat **einen** visuellen Gag, der ohne Text funktioniert:
  - Roxy: Zigarettenhalter, Leopardenmuster, Blick „Du bist Nummer 47“.
  - Bernd: zu kleine Schürze, „GRILL“, Schweiß, Wender wie ein Zepter.
  - Luna: Tablett mit einem Drink und einem Stapel Rechnungen, Bleistift
    hinter dem Ohr, Lächeln aufgemalt.
  - Gerd: Toupet zu hoch, Kette mit eigenem Namen, billiger Champagner.
  - Dr. Winkel: Stirnspiegel, schiefe Brille, Spritze, eigene Werbung.
  - Omi: Lockenwickler, Geldbörse voll Miete, „MIETE + NEBENKOSTEN“.
- Requisiten liegen im Vordergrund, nicht als Dekoration im Hintergrund.

## 11. Verboten

- Kreisaugen, Strichmund, perfekt gespiegelte Gesichter.
- Reine Volltonflächen ohne Schatten oder Kontur.
- Glatte, saubere Kleidung ohne Falte, Fleck oder Naht.
- Dieselbe Körperhaltung für zwei Figuren.
- Text als Ersatz für Zeichnung; die Figur muss ohne Namen funktionieren.
- Moderne flache Icons, Verläufe ohne Kontur, Emoji-Münder, Anime-Augen.
- Fotorealistische oder 3D-gerenderte Köpfe.

## 12. Farbpalette

| Rolle | Wert |
| --- | --- |
| Kontur | `#2b1712` |
| Haut hell | `#ffe9d6` |
| Haut mittel | `#eab68f` |
| Haut Schatten | `#b06a4e` |
| Haut tief | `#8a4a3a` |
| Rotlicht | `#b52f4e` |
| Rotlicht dunkel | `#4a0a20` |
| Messing | `#d9a24a` |
| Dunst | `#6b3a4a` |
| Tiefe | `#1b2a2a` |
| Diner-Mint | `#5a8a7a` |
| Omi-Rosa | `#8a5a6a` |
| Gerd-Purpur | `#3a1830` |
| Winkel-Grün | `#2a4a42` |

## 13. Figuren der Stilprobe

| Figur | Kopflängen | Haltung | Requisite | Gag |
| --- | --- | --- | --- | --- |
| Roxy | 3,0 | Hüfte heraus, Hand in der Hüfte | Zigarettenhalter | „Du bist Nummer 47“ |
| Bernd | 2,8 | breit, Bauch voran | Pfannenwender | Schürze zu klein, Stolz zu groß |
| Luna | 3,3 | hanging shoulders, Tablett | Tablett mit Rechnungen | Lächeln aufgemalt, Augenringe echt |
| Gerd | 2,9 | Brust raus, kurze Beine | Zigarre, Champagner | Toupet zu hoch, Kette „BOSS“ |
| Dr. Winkel | 3,7 | hohe schmale Linie, Kopf vor | Spritze, Klemmbrett | eigene Vorher-Nachher-Werbung |
| Omi | 2,7 | Kugel, Kopf vorgeschoben | Geldbörse, Stock | Lockenwickler seit Dienstag |

## 14. Prüfung und Status

- Gerendert mit `resvg` (lokales venv, keine Browser-/Netzabhängigkeit):
  sechs Symbole, je 360 × 600, keine XML-Fehler.
- Keine doppelten IDs; 47 IDs insgesamt, 0 Dubletten.
- 48-px-Streifen: alle sechs Silhouetten unterscheidbar (Dutt/Leopard,
  Käppi/Bauch/Schürze, Dutt/Tablett, Toupet/Fell, Kittel/Spiegel,
  Lockenwickler/Morgenmantel).
- Porträts mit 136 px gerendert, Ausschnitte 154–170 px; Kopfbedeckung und
  Gesicht bleiben im Ausschnitt.
- **Nicht geprüft:** Browserdarstellung der HTML-Seite, Klickpfade, mobiles
  Layout, Kontrastmessung. Die Spielgrafik `rotlicht-grafik.js` wurde nicht
  angefasst.
- Nächster Schritt nach Freigabe: die 51 festen Figuren nacheinander ersetzen,
  zuerst die Porträts, dann die Szenenfiguren; Szenen bleiben 320 × 150 und
  werden nur ergänzt, nicht neu erfunden.
