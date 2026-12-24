# Rotlicht – verbindliche Kunst- und Humorrichtung

Gilt dauerhaft für alle Grafiken, Gebäude, Figuren, Gegenstände und Oberflächen.
Keine realistische, saubere oder sterile Darstellung: überzeichnet, schmutzig, respektlos, absurd.

## Grundsatz
1. **Anfang = ganz unten.** Müll, Graffiti, Risse, Rost, flackerndes (statisch gebrochenes) Neon, schiefe Schilder, fleckige Tapeten, durchgelegene Matratzen, zusammengewürfelte Möbel.
2. **Aufstieg = sichtbarer Protz.** Jede Ausbaustufe macht die Umgebung reicher: Gold, Neon, Kronleuchter, Spiegelkugeln, rote Teppiche, Säulen, Vitrinen. Luxus bleibt geschmacklos und übertrieben.
3. **Humor überall.** Omi fegt mit dem Besen die Fassade, Opi sperrt sich mit der eigenen Alarmanlage aus, Bernds Verpackungen versprechen mehr als der Inhalt, Ricos Weltstar-Studio besteht aus drei Sperrholzplatten.
4. **Visuelle Witze statt Text.** Schrägen, Beulen, Klebeband, Kabelkuddel, Spinnweben, Pfandflaschen, ein Podest für ein Daumenkino-Produkt.

## Technische Regeln (unverändert)
- viewBox `0 0 320 150`, alles im Rahmen, Figuren auf festen Fußlinien (Straße 110, Zimmer 122, Laden/Schwarzmarkt 150, Studio 140, Zentrale 138, Bühne 132).
- Keine Animationen, kein neuer Text auf Schildern, keine Mechanik-, Wirtschafts- oder Speicheränderung.
- Farben nur über `P.*` / CSS-Variablen, damit alle drei Designs (normal, maedchen, buben) tragen.
- Dateien bleiben CRLF; vor Änderungen Sicherung in `sicherungen/`; beide Ablagen synchron.

## Wo die Richtung umgesetzt ist
| Bereich | Elend (Stufe 0) | Protz (höchste Stufe) |
| --- | --- | --- |
| Straße (`strasse(stufe)`) | Müllsäcke, Flasche, Risse, Pfütze, Graffiti, gebrochenes Neon, flackernde Laterne, Omi mit Besen | Goldpfosten, roter Teppich, ganzes Gold-Neon |
| Bordell (`bordell(0–3)`) | Flecken, Graffiti, loses Brett, Müllsack | Goldsäulen, Neon mit Halterung, roter Läufer |
| Zimmer (`zimmer(0–2)`) | Fleckentapete, Schimmel, durchgelegene Matratze mit Feder, schiefes Bild | Goldrahmen, Kronleuchter-Anspielung, Spiegelkugel, Barflaschen |
| Laden (`laden(0–2)`) | Graffiti, schiefes Schild, Müll, halbes Neon | Goldneon, Säule, Vitrine mit Mini-Produkt |
| Studio (`studio(0–2)`) | drei Sperrholzplatten, Klebeband, nackte Birne | Kronleuchter, Goldkante, Kran, goldene Statue |
| Schwarzmarkt | Spinnweben, Kabelkuddel, verbeulte Alarmanlage mit Schloss | – |
| Zentrale | Pfandflaschen, Aschenbecher, geflicktes Mikro, schiefer Rahmen | – |

## Stufe 4 (3.12.2026)

- **Straße:** Flickwerk im Asphalt, alte Zeitungen, Kippen, Pfütze, abgeplatzter Putz, schiefe Laterne mit flackerndem Licht, **Bretterbude mit schiefem Sonnenschirm** („ALLES 1EURO“ / „RAMPE“), ab Stufe 2 Kiosk mit Neon („24H“).
- **Bordell:** Stufe 0 mit **kaputtem Schild an einem Nagel** („BORD“, Ecke abgebrochen), milchigen Fenstern, Sprung, zugeklebtem Papier, Kiste und Eimer vor der Tür; Stufe 3 als Palast mit **Kuppel samt Spitze, zwei Goldsäulen, Marquise „LUST“ mit Glühbirnen, rotem Teppich, Putte und Vorhängen** in den Fenstern.
- **Laden:** Stufe 0 mit **Plakat „WIRKT WUNDER“** an der Scheibe, überquellenden Kisten und Flaschen; Stufe 2 mit Neonname **„SEXSHOP“** und absurdem **„-90%“-Aufkleber**; Bernds Theke ist immer voll: Papierstapel, Kaffeebecher, Telefon, Kartons.
- **Studio:** Stufe 0 mit **Kabelsalat, Putzlampe, aufgeklebtem „SET 1“**, winzigem Stern auf dem Boden – und **Rico posiert schon vor den drei Sperrholzplatten**; Stufe 2 mit Plakette „SET 12“, Kronleuchter, Kran und Goldkante.
- **Schwarzmarkt:** **30 Jahre Unordnung** – Kisten, Dosen, Staub, Spinne samt Netz, schiefes „LAGER“-Schild; **Opi steht vor seiner eigenen Alarmanlage**.
- **Zimmer:** Variante 0 mit Wäschehaufen, Eimer, Fliegenfänger und kaputtem Stuhl; Variante 2 mit goldener Putte und Neonherz.
- **Schriften:** kleine, absurde Beschriftungen sind erlaubt (Schilder, Plakate, Aufkleber) – aber nur als Grafik, nie als Spieltext.

## Stufe 5 (3.12.2026) – fünf Gags

1. **Bernds Verpackungsschwindel** (Laden, alle Stufen, `schwindel()`): 40 px breites Stufenpodest, darauf ein 4 × 6 px kleiner Flakon mit Sternenkranz, daneben eine 16 × 28 px große „XXL“-Packung schief angelehnt, davor das erbärmliche Original (5 × 5 px, halb leer). Kein Erklärtext.
2. **Omis wiederkehrender Dreck** (`kehrspur()`, `dreckshaufen()`): gefegte helle Spur vor dem Besen, dahinter liegt sofort wieder ein Haufen mit Kippe und Papier – auf der Straße (Stufe 0) und vor der Bordelltür (ab Stufe 1).
3. **Opis Alarmanlage** (Schwarzmarkt): Funken, Schwelstelle, zwei abgerissene Kabel, verbogene Bügel, lose Schraube – und Opi trägt jetzt ein **Kopfpflaster** (auch im Porträt), weil sein Werk ihn erwischt hat.
4. **Ricos Hollywood-Stern** (Studio Stufe 0): goldener Bodenstern mit Scheinwerferkegel, roter Teppichfetzen, zwei Blitzlichter – mitten im Sperrholzbau.
5. **Protz mit Macken** (Bordell Stufe 3): Riss in der Goldsäule, abgeplatzte Vergoldung, Putzeimer neben der Säule, Sektpyramide mit einem gesprungenen Glas und Pfütze.

**Ausbau-Architektur geschärft:** Bordell Stufe 2 bekommt ein eigenes Satteldach mit zwei beleuchteten Gauben (andere Silhouette als Stufe 1), Straße Stufe 2 eine Lichterkette plus roten Teppich mit Absperrung, Studio Stufe 1 eine echte Papierrollen-Kulisse mit Galgenmikro, Regiestuhl und Pokal, Zimmer Stufe 1 Teppich, Sprung im Spiegel und Hocker.

**Gemessen (Zeichenlängen der SVG-Ausgabe):** Straße 15 771 / 9 755 / 10 242; Bordell 6 319 / 10 704 / 11 733 / 16 609; Laden 9 327 / 9 332 / 11 338; Studio 9 201 / 9 266 / 9 687; Zimmer 5 988 / 5 148 / 5 644.

## Stufe 7 (3.12.2026) – verbindliche Figurensprache

Die neue Illustrationsrichtung steht in `rotlicht-illustrationsstil.md`,
die Stilprobe mit sechs Figuren in `rotlicht-stilprobe.html`. Maßstab:
handgemalt wirkende 2D-Adventure-Illustration, 360 × 600 je Figur, warme
Konturen, vollständige Gesichter, je eine Macke und ein visueller Gag.
Die alten 320 × 150-Szenen bleiben vorerst unverändert; `rotlicht-grafik.js`
wird erst nach Freigabe umgestellt.
