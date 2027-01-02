# Prüfbericht Android

Grundregel: Hier steht nur, was **tatsächlich ausgeführt** wurde. Was nicht lief, steht als
„nicht getestet“ – ein erfolgreicher Build ist **kein** Funktionsnachweis.

Letzte Aktualisierung: 24.11.2026 (Etappe 4, Schritt 7: Cache- und Ausfallverhalten).

---

## 1. Umgebung

| | |
|---|---|
| Bauwerkzeuge | JDK 17.0.21+9, Android SDK (`platforms/android-34`, `build-tools/34.0.0`), Gradle 8.7 – alle unter `Documents\arbeit\werkzeuge\` |
| Gerät A (echt) | Huawei **FIG-LX1**, Android **9 / API 28**, `arm64-v8a`, per `adb` erreichbar |
| Gerät B | Emulator `sdk_gphone64_x86_64`, Android **14 / API 34**, `x86_64` |
| Installiert auf A | `de.trashygecko.tmahjong` **1.15 / versionCode 16**, Erstinstallation 20.11.2026, letztes Update 22.11.2026 23:22 |
| Signatur auf A | eine Signatur, `version:2` – die release-signierte Fassung (`CN=TrashyGecko`) |

Achtung für alle künftigen Tests: Eine **Debug**-APK lässt sich nicht über die
release-signierte 1.15 legen (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`). Entweder mit
`keystore.properties` release bauen oder auf dem Emulator testen. Ein Deinstallieren auf
Gerät A löscht alle lokalen Spielstände.

---

## 1m. Etappe 4, Schritt 7 · Cache- und Ausfallverhalten (24.11.2026, 23:00–23:12)

Geänderter Code: keiner. Geprüft wurde der Debug-Bau 1.17/18 auf Emulator B; für die
beiden Ausfallfälle entstanden kurzzeitig ein Testkatalog und eine geänderte
Mahjong-Seite in `assets/` (danach über `katalogBauen`/`homepageKopieren` zurückgebaut).

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| **Flugmodus** | `Active default network: none` während aller Offline-Läufe | `dumpsys connectivity` |
| Start ohne Netz | **722 ms** (COLD, `am start -W`), Statuszeile „offline spielbar“ | `am start -W`, `uiautomator` |
| Spielhalle ohne Netz | **94 Spiele**, 6 Kategorien, 6 Highlights; „Liste: 8 Ansichten in **54 ms**“ | `logcat` `TrashyGeckoSpiele`, `uiautomator` |
| Lokales Spiel (Mahjong) ohne Netz | Seite **3,52 s** nach dem Tipp geladen; **144** Bilder, **0** kaputt, `readyState complete` | `logcat`, DevTools `Runtime.evaluate` |
| Fehlendes favicon | 1 Warnung `www/favicon.ico` (404), sonst 0 Seitenfehler | `logcat` |
| Online-Spiel ohne Netz | Chromium-Seite **„Webpage not available“**, `net::ERR_INTERNET_DISCONNECTED` (−2); App loggt trotzdem „Spielseite geladen“ | DevTools, `logcat` |
| Veralteter Katalog (95 Einträge) | alle **95** gelistet, keine Existenzprüfung | `logcat` „Katalog: 95 Spiele“, `uiautomator` |
| Katalogeintrag ohne Seite | 404 aus `HomepageAssets` → Chromium `net::ERR_HTTP_RESPONSE_CODE_FAILURE`, **0** App-Hinweise | `logcat`, DevTools |
| Unbekannte Kategorie | Spiel erscheint unter **„Weitere · 1“** | `uiautomator` |
| Unlesbares `katalog.json` | Meldung **„Der Spielekatalog fehlt im App-Paket. Bitte die App neu installieren.“**, kein `FATAL` | `uiautomator`, `logcat` |
| Seiten im Paket | **303** HTML-Seiten, **105** unter `spiele/`, **94** im Katalog, 11 Werkzeuge/Infos – **0 verwaist** (alle verlinkt) | Python-Prüfung der Verweise |
| Alt-Seite im Asset-Baum | künstlich abgelegte Seite (60 B) nach `homepageKopieren` **weg** | `ls` vor/nach |
| App-Update bei gefülltem Cache | neuer Seitentitel sofort sichtbar (`… NEU24`), nach Rückbau wieder Original | DevTools `document.title` |
| Cache-Größe | nach `rm -rf cache` + Halle + 1 Spiel **324 KB / 22 Dateien**, davon 216 KB V8-Code-Cache, 0 Seitenkopien | `run-as … du -sk` |

**Nicht getestet:** echtes Gerät A (release-signiert, Debug-APK nicht installierbar);
keine Sichtprüfung des Spielbildes (nur DOM/DevTools/Log); kein echter Netzabbau mitten
im Spiel (nur Flugmodus vor dem Start).

---

## 1l. Etappe 3, Schritt 11 · Homepage-Seiten im APK (23.11.2026, 19:40–20:05)

Geänderter Code: nur `spiele/android/app/build.gradle` – neue Liste `homepageSeiten`
(19 Ordner) und ihre Aufnahme in `homepageKopieren`, dazu Ausnahmen für den alten
`css/`-Spiegel, `musik/.backup-*` (seit 9.12.2026 ausgelagert) und `tagebuch/Textdokument (neu).txt`. Keine Java-Datei
angefasst.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 18s`, exit 0 | Terminalausgabe |
| APK-Größe | 11.460.085 → **11.959.743 B** (+499.658 B), `assets/www` 13 → 14 MB | `ls`, `du` |
| Seiten im Paket | **303** HTML-Dateien (vorher nur Spiele + Startseite) | `find` |
| Vollständigkeit | alle **204** von `index.html` aus erreichbaren Dateien liegen in `assets/www`; 0 unerwünschte Dateien (`.jks`, `.exe`, `.go`, `.apk`, `Textdokument`) | Prüfskript (Python, gleiche Linkregeln wie ein Browser) |
| **Flugmodus** | `Active default network: none` während der ganzen Prüfung | `dumpsys connectivity` |
| 23 lokale Adressen | `fetch` aus der geladenen Seite: **alle 200** (Tagebuch, Rezepte, Bücher, Witze, Tipps, Programmieren, Downloads, Musik, Filme, Youtube, Cheats, Gedichte, Russisch, Anbau, Sprüche, Weisheiten, HTML, Batch, Script, CSS-Seiten, `main.css`) | DevTools `Runtime.evaluate` |
| Echte Klicks | Tagebuch → „Tagebuch“, Rezepte → „Rezepte“, Bücher → „Bücher“, Tipps → „Tipps“ (jeweils URL `appassets.androidplatform.net/…`) | DevTools, `logcat` `Homepage geladen: …` |
| Zwei Ebenen tiefer | `tipps/tipps.html` → `hoersturz.html` („Hörsturz (Gehörsturz)“); `seiten/programmieren.html` → `../css/css.html` („CSS“) | DevTools |
| Fehlzugriffe | **0** `Seitenfehler`, 0 kaputte Bilder (`document.images`), 0 `FATAL EXCEPTION` | `logcat`, DevTools |

Der Weg im WebView: Debug-Build auf Emulator B, `adb forward tcp:9222`
`localabstract:webview_devtools_remote_<pid>`, dann `Runtime.evaluate` über einen kleinen
Node-Helfer in `Documents\arbeit\cdp.mjs` (nutzt `WebSocket` aus Node 24). Die Klicks sind
echte `a.click()`-Aufrufe auf den Links der Startseite – derselbe Weg wie ein Fingertipp.
Ein Ausrutscher beim Suchen: der erste relative Link auf der Tipps-Seite ist „<− back“ und
führte nach `www/index.html` (App-Start) – so gewollt, kein Fehler.

**Nicht getestet:** neun Ziele existieren auch in der Quelle nicht (Beispielpfade der
Anleitungen `bilder/beispiel.jpg`, `home.png`, `html/home.png`, `css/bild.gif`,
`css/bild.png`, „Adresse des Bildes“) und bleiben tot. Keine Sichtprüfung des Seitenbildes
(nur DOM/URL/Log), kein Android-9-Gerät (gesperrt).

---

## 1k. Etappe 3, Schritt 10 · Online-Kachel ohne Netz (23.11.2026, 19:14–19:33)

Geänderter Code: `ConnectorActivity.java` (458 → **494** Zeilen) – neu `istOnline()` und
`zeigeOnlineFehler(...)`; `openOnline()` lädt ohne Netz nicht mehr, die Statuszeile folgt
dem echten Verlauf statt sofort „bestehender Server“ zu behaupten.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, exit 0 | Terminalausgabe |
| **Flugmodus, Online-Kachel** | Status „Offline · keine Verbindung“; Körper „Online-Connector nicht erreichbar“, deutscher Erklärungssatz, Knopf „Erneut versuchen“ – **keine** Chromium-Seite | `uiautomator` (`Active default network: none`) |
| „Erneut versuchen“ nach Netzaus/an | Status „Online-Connector · Server erreichbar“, Seite lädt | `uiautomator` |
| Server antwortet nicht (Testbau mit `…trashygecko.invalid`) | Status „Online-Connector · Server nicht erreichbar“, gleiche Meldung mit Knopf; Testbau danach zurückgebaut | `uiautomator` |
| Abstürze | **0** `FATAL EXCEPTION` in allen Läufen | `logcat` |

Der Server-Zweig lief über eine kurzzeitig geänderte `ONLINE_URL` auf eine nicht auflösbare
Adresse; danach zurückgenommen, neu gebaut (`ONLINE_URL` wieder `…onrender.com/connector`)
und der Flugmodus-Fall auf der Endfassung wiederholt.

**Nicht getestet:** der gerenderte Seiteninhalt (WebView-Text erscheint nicht im UI-Baum,
DevTools sind im Connector nicht freigeschaltet). Geprüft ist die Statuszeile, die aus
`onPageFinished` kommt – also „Seite fertig geladen“, nicht „Seite sieht richtig aus“.

---

## 1j. Etappe 3, Schritt 9 · Startansicht aufgeräumt (23.11.2026, 19:00–19:07)

Geänderter Code: neu `Ansicht.java` (53 Zeilen: `BG`, `KARTE`, `RAND`, `GOLD`, `TEXT`,
`MUTED`, `flaeche`, `text`, `dp`), `MainActivity.java` (193 → **173** Zeilen),
`SpieleActivity.java` (630 → **614** Zeilen). Beide Activities holen Farben und Bausteine
jetzt aus `Ansicht`; in `MainActivity` gibt es keine eigenen Farbkonstanten und keinen
`status != null`-Test mehr, in `SpieleActivity` bleibt nur der Chip-Füllton lokal.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 10s`, exit 0 | Terminalausgabe |
| Startansicht Aufbau | Titel `[50,241][1030,394]`, Kacheln y 553/864/1175/1486, Status „WLAN · online bereit“ – gleiche Maße wie vor dem Umbau | `uiautomator` |
| Spieleliste | „94 Spiele“ → Chip „Mehrspieler“ „70 von 94“ → „Zurücksetzen“ „94 Spiele“; `Liste: 94 Zeilen in 39 ms` | `uiautomator`, `logcat` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |
| **Android 9, Netzstatus** | Gerät A (API 28), Testbau mit eigener Paket-ID `…tmahjong.probe`: Log `Netzstatus: WLAN · online bereit`; `getActiveNetworkInfo()` liefert also auf Android 9 den WLAN-Typ, keine Ausnahme | `logcat` (Gerät A) |
| Rückbau der Testfassung | Probe-Paket deinstalliert (`pm list packages` zeigt nur `de.trashygecko.tmahjong`), Logzeile und `applicationId` zurückgenommen, normaler Build erneut grün | `pm list`, Quelltext, Build |

Warum die Testfassung: Eine Debug-APK lässt sich nicht über die release-signierte 1.15
legen (D-14). Das Gerät hat eine gesicherte Sperre (`wm dismiss-keyguard` bleibt
wirkungslos), deshalb lief die Messung über eine Protokollzeile hinter dem Sperrbildschirm
statt über die sichtbare Ansicht. Die 1.15 auf dem Gerät blieb unangetastet.

**Nicht getestet:** Startansicht und Offline-Zweig auf Android 9 mit Bildschirm (Sperre,
Flugmodus dort nicht geschaltet) – der Offline-Zweig ist auf API 34 gemessen (1i).

---

## 1i. Etappe 3, Schritt 8 · Online-Kachel (23.11.2026, 18:52–18:59)

Prüfung der Kachel „Online-Räume“ der nativen Startansicht. Das WebView-Ziel wurde über
die Debug-Schnittstelle gelesen (`adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`,
dann `GET /json`); das Netz über `adb shell cmd connectivity airplane-mode` an- und
abgeschaltet (`dumpsys connectivity`: „Active default network: none“). Debug-Build auf
Emulator B, Gerät A unberührt.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| Kachel öffnet den Connector | `ConnectorActivity` oben, WebView-Ziel **`https://trashygecko.onrender.com/connector`**, Seite geladen (Konsole: `Allow attribute …`, Quelle `https://trashygecko.onrender.com/connector`) | `dumpsys`, DevTools `/json`, `logcat` |
| Inhalt der Seite | „Einzelspieler“, „Spiel auswählen“, „Alle Mehrspieler-Spiele“, „WÜRFELSPIELE“, „KARTENSPIELE“ | `uiautomator` |
| Startstatus mit Netz | „WLAN · online bereit“ | `uiautomator` |
| **Zurück, vor der Korrektur** | 1. Druck: Connector-Startseite („Spielen mit TrashyGecko“), 2. Druck: native Startansicht, 3. Druck: Launcher | `dumpsys`, `uiautomator` |
| **Zurück, nach der Korrektur** | 1. Druck: `MainActivity` („Was möchtest du spielen?“) | `dumpsys`, `uiautomator` |
| Ohne Netz (Flugmodus) | `Active default network: none`; Startansicht zeigt **„offline spielbar“** | `dumpsys connectivity`, `uiautomator` |
| Kachel ohne Netz | `ConnectorActivity` öffnet trotzdem; WebView zeigt die Chromium-Fehlerseite **„Webpage not available … net::ERR_INTERNET_DISCONNECTED“** (englisch), Statuszeile weiter „Online-Connector · bestehender Server“ | Bildschirmfoto `arbeit/offline-online-kachel.png`, `uiautomator` |
| Zurück ohne Netz | 1. Druck: `MainActivity`, Status „offline spielbar“ | `dumpsys`, `uiautomator` |
| Netz wieder da | Flugmodus aus, Rückkehr auf den Start: „Mobilfunk · online bereit“ | `uiautomator` |
| Abstürze | **0** `FATAL EXCEPTION` in allen drei Läufen | `logcat` |

Korrektur: `ConnectorActivity` (453 → **458** Zeilen) merkt sich in `vonAussen`, ob sie über
eine Kachel der Startansicht geöffnet wurde (`EXTRA_INITIAL_SCREEN` gesetzt). Zurück stoppt
das lokale Netz und schließt dann die Activity, statt die Connector-Startseite einzublenden;
ohne diesen Eintrag (Aufruf ohne Bildschirm) bleibt das bisherige Verhalten mit `showHome()`.

**Nicht getestet:** eine echte Online-Partie, ein antwortender Server mit Fehlerseite,
echtes Android 9.

---

## 1h. Etappe 3, Schritt 8 (23.11.2026, 18:47–18:51)

Geänderter Code: neu `HomepageActivity.java` (142 Zeilen), `ConnectorActivity.java`
(442 → **453** Zeilen: Karte „Homepage“, `isAssetAvailable`), `app/build.gradle`
(`homepageKopieren` kopiert `index.html` als `www/homepage.html`), Manifest-Eintrag mit
denselben `configChanges`. Debug-Build auf Emulator B, Gerät A unberührt.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 17s`, exit 0 | Terminalausgabe |
| Startseite im Paket | `assets/www/homepage.html` md5 `08e7a1b8…` = `index.html` (7.117 B); `main.css` 17.579 B daneben; `www/index.html` (App-Start) 4.249 B unverändert | `md5sum`, `ls` |
| Eintrag in Extras | Karte „Homepage“ `[94,1145][986,1212]`, Knopf „Homepage öffnen“ `[94,1383][986,1515]` | `uiautomator` |
| Öffnen | `HomepageActivity` oben (`topResumedActivity`), Log `Homepage geladen: https://appassets.androidplatform.net/homepage.html` | `dumpsys`, `logcat` |
| Inhalt | Titel „TrashyGecko“, „Google Search“, Links ChatGPT/deepseek/Gemini/…, Uhr „18:51:14 Uhr“ | `uiautomator` |
| Lokal statt Netz | Herkunft `appassets.androidplatform.net`; einziger Fehlzugriff `www/favicon.ico` | `logcat` |
| Zurück | `ConnectorActivity` wieder oben, Extras-Kopfzeile sichtbar | `uiautomator`, `dumpsys` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

**Nicht getestet:** die Links auf weitere Website-Seiten (liegen nicht im Paket, laufen auf
404), das Google-Formular (Mixed-Content-Warnung im Log, Suche nicht ausprobiert), echtes
Android 9.

---

## 1g. Etappe 3, Schritt 7 (23.11.2026, 18:29–18:34)

Geänderter Code: `MainActivity.java` (134 → **193** Zeilen: native Startansicht, Netzstatus),
`SpieleActivity.java` (619 → **630** Zeilen: wiederherstellen vor dem Zeichnen). Debug-Build
auf Emulator B (`adb install -r`), Gerät A unberührt; gelesen über `uiautomator` (Text,
`selected`, `bounds`), `logcat` und `pidof`.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 10s`, exit 0 | Terminalausgabe |
| Startansicht nativ | „TRASHYGECKO“ + „WLAN · online bereit“ `[730,197][1030,241]`, Titel `[50,241][1030,394]`, vier Kacheln (y 553/864/1175/1486) mit Beschreibung, Fußzeile endet bei y 2018 (Bildschirm 2340) | `uiautomator` |
| Kachel „Extras“ | Connector-Seite mit Überschrift „Extras“ | `uiautomator` |
| Kachel „Lokales Netz“ | Connector-Seite „Lokales Netzwerk“ | `uiautomator` |
| Zurück von beiden | native Startansicht unverändert (Titel, Status, vier Kacheln) | `uiautomator` |
| **Chip ohne Suchtext** vorher | „Mehrspieler“ `selected="true"`, „70 von 94“, Scroll 5237 | `uiautomator`, `logcat` |
| Prozess wirklich beendet | PID 9573 → `pidof` leer | `adb` |
| Neuer Prozess | PID **9782**, `Zustand wiederhergestellt: „“, 1 Merkmale, Scroll 5237`, `Liste: 70 Zeilen in 103 ms` | `logcat` |
| Liste nachher | Auszug vor/nach **identisch** (`diff` leer), „70 von 94“, Chip `selected="true"` | `uiautomator`, zwei Dumps |
| Suchtext-Wiederherstellung | „a“ → „55 von 94“; nach `am kill` PID **10044**, „55 von 94“, Feld „a“, `Liste: 55 Zeilen in 93 ms` | `uiautomator`, `logcat` |
| Tippen danach | „b“ → „5 von 94“, `Liste: 5 Zeilen in 19 ms` | `uiautomator`, `logcat` |
| „Zurücksetzen“ | „94 Spiele“, `Liste: 94 Zeilen in 60 ms` | `uiautomator`, `logcat` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

Ursache des vorher falschen Falls (aus dem Code abgeleitet, **nicht** durch einen Lauf mit
der alten Fassung belegt): `onCreate` rief `zeichne()` vor `stelleWieder`; ohne Suchtext
löste danach nichts mehr ein Neuzeichnen aus.

**Nicht getestet:** Online-Kachel, Erreichbarkeit des Render-Servers, echtes Android 9,
Wiederherstellung bei anderer Bildschirmhöhe.

---

## 1f. Etappe 3, Schritt 6 (23.11.2026, 18:12–18:19)

Geänderter Code: `SpieleActivity.java` (560 → **619** Zeilen: `onSaveInstanceState`,
`stelleWieder`). Debug-Build auf Emulator B, Gerät A unberührt. Prozess-Tod echt erzeugt
mit `adb shell am kill`, Rückkehr über die Übersicht (Recents); Zustand über
`uiautomator` (Text, `selected`, `bounds`) und `logcat` gelesen.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 10s` | Terminalausgabe |
| Prozess wirklich beendet | PID 8844 vorher, `pidof` nach `am kill` leer | `adb`, `pidof` |
| Neuer Prozess, neuer `onCreate` | PID **9354**, `Katalog: 94 Spiele, 9 Kategorien` neu im Log | `logcat` |
| Sicherung gelesen | `Zustand wiederhergestellt: „a“, 1 Merkmale, Scroll 3210` | `logcat` |
| Suchtext | „a“ im Suchfeld, Zähler „37 von 94“ | `uiautomator` |
| Filter-Chips | „Mehrspieler“ `selected="true"` | `uiautomator` |
| Scrollposition | dieselben Zeilen an denselben Stellen wie vor dem Tod: „Go“ `[83,1689]`, „Halma“ `[83,1882]`, „Kalaha“ `[83,2075]`, „Risiko – Welt erobern“ `[83,2268][997,2327]` | `uiautomator`, zwei Dumps verglichen |
| Weiterfiltern nach der Wiederherstellung | „Zurücksetzen“ → Suchfeld leer, kein Chip gewählt, „94 Spiele“, `Liste: 94 Zeilen in 23 ms` | `uiautomator`, `logcat` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

Ablauf der Messung: Zustand gesetzt (Suche „a“, Chip „Mehrspieler“, drei Wischgesten →
Scroll 3210) → Home-Taste → `am kill` → Übersicht → Task-Karte. Ein Start der App über
`am start … MAIN/LAUNCHER` taugt für diesen Test **nicht**: er räumt den Task über
`MainActivity` ab (danach `sz=1`), die gesicherte `SpieleActivity` ist dann weg.

**Nicht getestet:** echtes Android 9, Online-Modus, Wiederherstellung bei anderer
Bildschirmhöhe.

---

## 1e. Etappe 3, Schritt 5 (23.11.2026, 18:00–18:10)

Geänderter Code: `SpieleActivity.java` (560 Zeilen: `onConfigurationChanged`, Breite in
`baueChips`). Debug-Build auf Emulator B, Gerät A unberührt. Drehung mit `adb emu rotate`;
Zustand über `uiautomator` (Text, `selected`, `bounds`) gelesen.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 9s` | Terminalausgabe |
| Drehung **vor** der Änderung (Gegenprobe) | quer 2296 px → hochkant: „Lokal am Gerät“ auf 74 px gequetscht `[940,444][1014,1082]`, „Online“, „Gegen Computer“, „Highscore“ fehlen ganz, Liste beginnt erst bei y = 1115 | `uiautomator` |
| hochkant → quer (nach der Änderung) | alle 7 Chips in **einer** Zeile, letzter endet bei x = 2080 (Breite 2160) | `uiautomator` |
| quer → hochkant | wieder 3 Zeilen, alle innerhalb x ≤ 1036, jeder Chip normal breit | `uiautomator` |
| Suchtext | „a“ vor und nach beiden Drehungen | `uiautomator` |
| Filter-Chips | „Mehrspieler“ `selected="true"` vor und nach beiden Drehungen | `uiautomator` |
| Zähler | „37 von 94“ unverändert | `uiautomator` |
| Scrollposition | oberste sichtbare Zeile „Risiko – Welt erobern“ (quer y = 499, hochkant y = 753) | `uiautomator` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

Drehfolge der Messung: hochkant (1080 × 2340) → quer (2340 × 1080) → hochkant
(1080 × 2340); die Liste blieb dabei dieselbe Instanz (kein neuer `onCreate`-Log).

**Nicht getestet:** echtes Android 9, Drehung mit geöffneter Tastatur. Der damals offene
Prozess-Tod ist in Abschnitt 1f nachgeholt.

---

## 1d. Etappe 3, Schritt 4 (23.11.2026, 17:58–18:04)

Geänderter Code: `ConnectorActivity.java` (Karte „Alle Spiele (offline)“ und
`spieleAnzahl()` entfernt, 461 → 442 Zeilen). Debug-Build auf Emulator B, Gerät A unberührt.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 9s` | Terminalausgabe |
| Connector-Startseite | nur „Lokales Netzwerk“ und „Online verbinden“, **kein** „Alle Spiele (offline)“ | `uiautomator` |
| Lokal-Bildschirm | unverändert: „Räume suchen“, „Raum erstellen“, Raumcode, Chat, „Galgenmännchen im Raum“ | `uiautomator` |
| Startseite → „Spiele“ | `SpieleActivity`, Kopf „94 Spiele“, Filterleiste | `dumpsys window`, `uiautomator` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

**Nicht getestet:** echtes Android 9, Rotation, Online-Modus.

---

## 1c. Etappe 3, Schritt 3 (23.11.2026, 17:44–17:55)

Geänderter Code: `SpieleActivity.java` (Merkmalsfilter, Zeilen-Cache),
`ConnectorActivity.java` (Kartentext, `spieleAnzahl()`). Keine Änderung an Spielen,
Assets, Manifest oder Version. Debug-Build auf Emulator B, Gerät A unberührt.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 10s`, keine Warnung/Fehler im Filter | Terminalausgabe |
| Start → „Spiele“ | `SpieleActivity`, Log `Katalog: 94 Spiele, 9 Kategorien` | `logcat`, `uiautomator` |
| Filterleiste | 6 Chips in 3 Zeilen: Zurücksetzen, Einzelspieler, Mehrspieler / Lokal am Gerät, Online, Gegen Computer / Highscore – `controller` fehlt (kommt im Katalog nicht vor) | `uiautomator` |
| „Mehrspieler“ | Zähler **„70 von 94“**, Köpfe „Kartenspiele · 10 / 11“ | `uiautomator` |
| „Mehrspieler“ + „Gegen Computer“ | Zähler **„5 von 94“** (UND-Verknüpfung), Köpfe „Brettspiele · 4 / 22“, „Arcade und Klassiker · 1 / 14“ | `uiautomator` |
| „Zurücksetzen“ | „94 Spiele“, Suchfeld leer, alle Kategorien wieder da | `uiautomator` |
| Suche „zzz“ | „0 von 94“ und Hinweis „Kein Spiel passt zu Suche und Filtern …“ | `uiautomator` |
| Filterwechsel (Log `Liste: … Zeilen in … ms`) | 94 Zeilen **31 ms**, 23 Zeilen **39 ms**, 5 Zeilen **14 ms**; erster Aufbau 94 Zeilen **82 ms** | `logcat` |
| Scrollen, 6 Wischgesten, `gfxinfo` | 94 Zeilen: 237 Frames, Median **36 ms**, 90er **57 ms**, 33 % Janky | `dumpsys gfxinfo` |
| Scrollen, Vergleich 23 Zeilen | 140 Frames, Median **40 ms**, 90er **61 ms**, 39 % Janky – **kein** Unterschied durch die Eintragszahl | `dumpsys gfxinfo` |
| Renderer des Emulators | `ro.hardware.egl=emulation` (Software-GL) – erklärt die 36–40 ms | `getprop` |
| Connector-Karte | Connector-Startseite: „Alle Spiele (offline)“, „Die komplette Sammlung aus dieser App: **94 Spiele**, ohne Internet nutzbar …“ (Zahl aus `katalog.json`) | `uiautomator` |
| Karte antippen | „Spiele öffnen“ → `SpieleActivity` (94 Spiele, Filterleiste) | `dumpsys window`, `uiautomator` |
| Zurück aus der Liste | `ConnectorActivity` mit unveränderter Startseite | `dumpsys window` |
| Abstürze | **0** `FATAL EXCEPTION` | `logcat` |

**Weg zur Karte:** App-Startseite → „Lokales Netz“ öffnet den Connector auf dem
Lokal-Bildschirm; die Karte liegt auf dem Connector-Start (Kopfknopf „Start“). Das ist ein
Umweg, kein Fehler – im Entwicklungsstand als offener Punkt notiert.

**Nicht getestet:** echtes Android 9, Rotation, Online-Modus, Flüssigkeit auf echter
Hardware (nur softwaregerenderter Emulator), Antippen eines Spiels aus der über die Karte
geöffneten Liste (dieselbe Liste, bereits separat geprüft).

---

## 1b. Etappe 3, Schritt 2 (23.11.2026, 17:28–17:36)

Geänderter Code: `WebNavigation.java` (neu), `SpieleActivity.java` (neu),
`MainActivity.java` (stark gekürzt), `GameActivity.java` (Routing ausgelagert),
`WebBasis.java`, `AndroidManifest.xml`, `ConnectorActivity.java` (Text + Ziel),
`start/app.html` (Zahl).

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 16s` | Terminalausgabe |
| Start landet auf `app.html` | ja, Startseite zeigt „94 Spiele“ | `logcat`, Screenshot |
| Tipp auf „Spiele“ | öffnet **`SpieleActivity`** (`ResumedActivity`), Log `Katalog: 94 Spiele, 9 Kategorien` | `logcat`, `dumpsys activity` |
| Native Liste | Kopf „Spiele / 94 Spiele“, Suchfeld, „Kartenspiele · 11“, Zeilen mit Merkmalen | Screenshot |
| Suche „kniffel“ | Zähler „1 von 94“, nur „Würfelspiele · 1“ mit Kniffel | Screenshot |
| „Solitär“ (nur Solo) | ohne Dialog `GameActivity`, `Seite geladen: …/solitaer.html` | `logcat` |
| „Baccara“ (Online) | Dialog → „Lokal / offline“ → `GameActivity`, `…/baccara.html` | `logcat`, `uiautomator` |
| Zurück aus dem Spiel | zurück in `SpieleActivity` (Liste bleibt stehen) | `dumpsys activity` |
| Abstürze | **0** `FATAL EXCEPTION` im Log | `logcat` |

**Nicht getestet:** Merkmals-Filter (die Liste filtert nur per Textsuche), Online-Modus,
Rotation, echtes Android 9, Connector-Karte „Alle Spiele (offline)“ (Ziel geändert, nicht
angetippt).

---

## 1a. Etappe 3, Schritt 1 (23.11.2026, 17:15–17:25)

Geänderter Code: `GameActivity.java` (neu), `WebBasis.java` (neu), `MainActivity.java`
(gekürzt), `AndroidManifest.xml`, `app/build.gradle` (Aufgabe `katalogBauen`),
`.gitignore`. Keine Änderung an Spiele-HTML, Assets oder Connector.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 17s` | Terminalausgabe |
| Debug-APK | **11.377.723 B** (vorher 11.346.443 B) | `ls -la` |
| `katalogBauen` gelaufen | 94 Spiele, 9 Kategorien → `assets/katalog.json` (33.896 B), im APK enthalten | `unzip -l`, JSON gelesen |
| Katalog-Daten | 94 Spiele, keine doppelten Pfade; Kategorien karten/wuerfel/brett/denk/arcade/action/jump/abenteuer (+ sonstige in der Liste) | JSON-Auswertung |
| Start landet auf `app.html` | **ja** – `I TrashyGeckoHome: Seite geladen: https://appassets.androidplatform.net/app.html` | `logcat` |
| Katalog öffnet weiterhin in `MainActivity` | `Seite geladen: …/spiele/spiele.html`, Anzeige „94 Spiele in 6 Kategorien“ | `logcat`, Screenshot |
| Spielklick → `GameActivity` | Tipp auf „Baccara“ → Dialog → „Lokal / offline“: `I TrashyGeckoGame: Spielseite geladen: …/baccara.html`, `ResumedActivity = GameActivity` | `logcat`, `dumpsys activity` |
| Zurück aus dem Spiel | kurzer Druck auf Zurück → `ResumedActivity = MainActivity`, Katalog mit aufgeklappter Kategorie und gleicher Scrollposition | `dumpsys activity`, Screenshot |
| Mahjong | öffnet in `GameActivity` (`…/mahjong.html`), Brett und Einstellungen werden gezeichnet | `logcat`, Screenshot |
| Abstürze | keine `FATAL`/`AndroidRuntime`-Fehler der App im Log | `logcat` |

**Nicht getestet:** „SPIEL VERLASSEN“ im Mahjong-Menü (Brücke wird wie vorher injiziert,
aber nicht ausgelöst), „ZURÜCK ZUM CONNECTOR“, Online-Modus, Rotation, echtes Android-9-Gerät.

**Umgebungsproblem am Rand:** Der Emulator zeigte nach dem Start erneut „System UI isn't
responding“ (Fokus im ANR-Fenster). Nach Tipp auf „Wait“ war die App bedienbar; dieser
Dialog gehört zur System-UI des Emulators, nicht zur App.

---

## 2. Was am 23.11.2026 wirklich lief (Etappe 1)

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| Gradle-Build `:app:assembleDebug` | **erfolgreich**, `BUILD SUCCESSFUL in 46s`, 34 Tasks | Terminalausgabe |
| Debug-APK entstanden | **11.346.443 B**, `app/build/outputs/apk/debug/app-debug.apk` | `ls -la` |
| `homepageKopieren` beim Bauen | gelaufen (hängt an `preBuild`), keine `GradleException` | Buildprotokoll |
| Asset-Baum danach | **353 Dateien, 108 HTML-Seiten** unter `assets/www` | `find … | wc -l` |
| Katalogprüfung `verifyHomepageGames` | **nicht** gelaufen (hängt an `packageTrashyGeckoApk`, nicht an `assembleDebug`) | – |
| Geräteverbindung | Gerät A und Emulator B von `adb devices` erkannt | `adb devices` |
| Versionsstand auf Gerät A | 1.15 / 16 abgefragt | `dumpsys package` |
| Debug-APK auf Emulator B installieren | **erst gescheitert** (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`: dort lag die release-signierte Fassung), nach `adb uninstall` → `Success` | `adb install` |
| App auf Emulator B starten | Prozess lief (`pidof` = 2991), **kein** `AndroidRuntime`-Absturz im Log | `logcat` |
| Sichtprüfung auf dem Emulator | **nicht möglich**: Emulator meldete nach dem Neustart „System UI isn't responding“, das ANR-Fenster hielt den Fokus, ein Screenshot zeigt nur den Dialog | `dumpsys window`, Screenshot |

**Nicht** gelaufen (und deshalb nicht behauptet): Navigation, Spieleliste, Spielstart,
Connector-Verbindung, LAN-Raum, Hotspot, Online-Multiplayer, Fehlerbehandlung, Rotation,
Android-9-Tauglichkeit dieser Änderung. Grund: Etappe 1 war Bestandsaufnahme; die App
wurde in dieser Runde nicht verändert, und der Emulator war danach nicht mehr bedienbar
(System-UI-ANR).

**Zustand der Geräte nach dieser Runde:** Gerät A unverändert (1.15, release-signiert,
Daten intakt). Emulator B hat jetzt die Debug-APK ohne Daten (die alte Installation wurde
entfernt); er braucht vor weiteren Tests einen Neustart, weil die System-UI hängt.

---

## 3. Was aus früheren Runden dokumentiert ist (fremde Messungen, nicht von mir wiederholt)

Aus `spiele/android/README.md` (Fassungen 1.10–1.14, 20./21.11.2026) – **nicht** neu
geprüft, hier nur als Ausgangsstand zitiert:

- Release-APK 1.14: `BUILD SUCCESSFUL in 16s`, 10.492.045 B, md5 `cc5484bb…`,
  release-signiert (`CN=TrashyGecko`, SHA-256 `73:01:9C:01:…:BA:FF`), 470 APK-Einträge.
- `adb install -r` auf dem Emulator (Android 14): `Success`, keine Daten gelöscht.
- Auf dem Emulator geprüft: Startseite mit vier Kacheln, Extras-Bildschirm,
  Fernbedienung geladen, Zurück-Weg Fernbedienung → Extras → Start.
- `:app:remoteProtocolTest`: 47 Assertions bestanden.
- Huawei FIG-LX1 (Android 9): Installation und Update ohne Deinstallation bestanden,
  Mahjong-WebView mit lokalen Assets, lokaler NSD-Raum auf demselben Gerät gefunden.
- Ausdrücklich **nicht** bestätigt (auch damals nicht): zweites Gerät im WLAN, Hotspot,
  Chat-/Spielzug-Synchronisierung zwischen zwei Geräten, echte Fernseher, Tablets,
  API 21/24, Play-Store-Installation.

---

## 4. Offene Prüfungen für die nächsten Etappen

1. **Nach dem Umbau**: `:app:packageTrashyGeckoApk` inklusive `verifyHomepageGames`
   (Katalogzahl > 0, jede Datei vorhanden).
2. **Gerät A (Android 9)**: release-signiert bauen, `adb install -r`, Start, native
   Startseite, Spieleliste (alle Kategorien), drei Spiele öffnen und zurück, Rotation,
   Zurück-Taste, App-Neustart, Offline-Betrieb (Flugmodus).
3. **Netzwerk**: Online-Status bei erreichbarem und bei abgeschaltetem Server
   (Flugmodus bzw. falscher Host) – die Fehlermeldung muss stimmen, nicht „verbunden“
   zeigen.
4. **LAN**: zwei Geräte im selben WLAN (Gerät A + Emulator erreichen sich nicht, dafür
   braucht es ein zweites echtes Gerät oder zwei Emulatoren im selben virtuellen Netz).
5. **Hotspot**: echtes Gerät als Hotspot, zweites Gerät als Client.
6. **Online-Multiplayer**: Raum auf `trashygecko.onrender.com` mit zwei Clients.
7. **Android 9-Kompatibilität**: mindestens Start, Spieleliste, ein Spiel und die
   Einstellungen auf Gerät A.

---

## 5. Bekannte Fehler und Stolperfallen (aus Code und Dokumentation)

- `keystore.properties` fehlt im Projekt → `packageTrashyGeckoApk` baut nur Debug.
  Der Keystore liegt unter `Documents\arbeit\werkzeuge\trashygecko-release\`
  (Passwort in `passwort.txt` daneben – **nie** in den Chat oder ins Repo).
- `MainActivity` lädt mit `LOAD_NO_CACHE`; ohne das zeigte der WebView nach einem Update
  alte Dateien (behoben in 1.14, nicht zurückdrehen).
- `onRenderProcessGone` in `MainActivity`/`RemoteControlActivity`: ohne den Neustart
  bleibt die App nach einem WebView-Absturz schwarz.
- Der lokale Relay ist unverschlüsselt; nur im vertrauenswürdigen Heimnetz.
- Emulator B meldete beim Prüfen zeitweise `Can't find service: package` – er war noch
  nicht fertig gebootet. Vor Gerätetests immer `adb wait-for-device` und
  `getprop sys.boot_completed` prüfen.

---

## 6. Scherzshow-Zeitsteuerung, Prüfung am 24.11.2026 (Go-Tests, kein Gerät)

Ausgeführt in `spiele/connector` (und nach `sync.py` in `spiele/connector-online`):

- `go vet ./...` – ohne Befund.
- `go test -run "TestQuiz" -skip "TestQuizModeratorSituationen" ./...` und
  `go test -run "TestScherzshow" ./...` – alle Tests bestanden, darunter die neuen:
  - `TestQuizAntwortzeitUndSofortigesEnde`: 30 000 ms in beiden Modi; nach zwei von drei
    Antworten läuft die Runde, mit der dritten endet sie sofort; der nächste Abruf zeigt
    Auflösung samt Lösung, Restdauer ≤ 7 s; ohne letzte Antwort endet sie erst mit der
    Frist, eine Antwort zum Fristende wird abgelehnt; `quizZeit(0) = 30 s`.
  - `TestScherzshowTempoEndetSofort`: über die echten Routen (`create`, `join`, `ready`,
    `start`, `antwort`) im Tempo-Modus; der Stand meldet 30 000 ms, nach der letzten
    Antwort steht „aufloesung“ samt Lösung, gemessene Dauer < 5 s.
  - `TestScherzshowUeberDieRouten` prüft zusätzlich `zeitMs = 30 000` und eine
    Auflösungsdauer von 0 < x ≤ 7000 ms im Punktequiz.
- `node --check` auf dem ausgelagerten Skript der Spielseite – ohne Befund.
- Zehn Wiederholungen der Zeit- und Routentests (`-count=10`) ohne Fehler.
- **Nicht** geprüft: Klicken im Browser gegen einen laufenden Connector (keine
  Zwei-Spieler-Sitzung im Browser aufgebaut); die Seitenänderung ist nur syntaktisch
  und über die Servertests abgedeckt.
- Nebenbefund (vorbestehend): `TestQuizModeratorSituationen/falschantwort` schlägt
  gelegentlich fehl („keine Antwortzitate in 300 Runden“, zufallsabhängig). Mit der
  **alten** `quiz.go` aus `sicherung/quizzeit-2026-11-24/` (nicht mehr vorhanden) trat derselbe Fehlschlag auf
  (6 Läufe, mindestens einer rot) – die Zeitsteuerung ist nicht die Ursache. Der Test
  gehört zum Moderator-Vorrat und wurde nicht verändert.
---

## 7. Gecko Runner: drei Figuren, Auswahl und Gegner-Geist, Prüfung am 16.12.2026 (Go-Tests und Chromium, kein Android-Gerät)

Ausgeführt in `arbeit/temp/gecko-runner-2026-12-16` gegen den lokalen Connector auf
`127.0.0.1:8917` (Chromium headless) und in beiden Go-Bäumen:

- `figuren-e2e.cjs`: **46 Prüfungen grün**, 0 unerwartete Konsolenfehler. Je Figur
  (`normal`, `maedchen`, `buben`) Auswahl im Startbildschirm, Speicherung in
  `localStorage` `tg-stil`, drei animierte und unterschiedliche Vorschauen,
  Lauf/Sprung/Rutsch, tödliche Kollision, Einzelspieler-Ergebnis; Mobil 390 × 844
  mit Touch-Sprung und Touch-Rutschen, kein Querscrollen; Mehrspieler mit zwei echten
  Connector-Clients: A wählt Mädchen, B wählt Buben, beide sehen die eigene Figur und
  den Gegner-Geist in der Figur des anderen (`online.partner.stil`), Lobby zeigt beide;
  Auswahl bleibt nach Neuladen erhalten.
- `solo-e2e.cjs`: **64 Prüfungen grün**, 0 Konsolenfehler, inklusive 390 × 844 und
  320 × 568 sowie `file://` ohne `/api/`-Aufrufe.
- `online-e2e.cjs` und `online-tod-e2e.cjs` grün: Lobby, Start, Sync, Aufgabe, Revanche,
  Reload/Resume, Distanz-/Münzen-/Gleichstands-/Karenz-Entscheidung, Todesanimation vor
  dem Ergebnis; `collision-e2e.cjs`: 7/7 Hindernistypen tödlich.
- `go test -run TestGeckoRunner .` in `spiele/connector/` und
  `spiele/connector-online/` (beide Ablagen) grün, inklusive `TestGeckoRunnerStil`;
  `python sync.py --pruefen` in beiden Ablagen synchron (283 gemeinsame Dateien).
- Angesehen: Startvorschauen (Desktop und Mobil), Lauf/Sprung/Rutsch von Mädchen und
  Buben, Mehrspieler-Screenshots mit beiden Geist-Figuren, normaler Gecko unverändert.
- **Nicht geprüft:** echtes Android-Telefon; die Touch-Pfade liefen mit echten
  Touch-/Pointer-Ereignissen in Chromium.

---

## 8. Gecko Runner: lange Landschaften mit weichen Übergängen, Prüfung am 16.12.2026 (Chromium, kein Android-Gerät)

Ausgeführt in `arbeit/temp/gecko-runner-2026-12-16` gegen den lokalen Connector auf
`127.0.0.1:8917` (Chromium headless):

- `landschaft-e2e.cjs`: **132 Prüfungen grün**, 0 unerwartete Konsolenfehler. Autopilot
  durch 5850 m: Wald 0–1200 m, Übergang Wald→Wüste 1200–1440 m, Wüste 1440–2640 m,
  Übergang Wüste→Dschungel 2640–2880 m, Dschungel 2880–4080 m, Übergang
  Dschungel→Eis 4080–4320 m, Eis 4320–5520 m, Übergang Eis→Wald 5520–5760 m, danach
  wieder Wald. Jedes Gebiet 1200 m, jeder Übergang 240 m.
- Farbmessung (Mittelwert RGB je Band): Gesamtänderung Himmel 72–256, Mitte 112–251,
  Boden 154–358; maximale Änderungsrate 0,47–1,56 RGB/m (Himmel), 0,98–1,98 (Mitte),
  0,87–2,69 (Boden); an den Grenzen 1439→1443 m, 2879→2883 m, 4319→4323 m und
  5759→5763 m jeweils Δ ≤ 3,0 RGB – keine abrupten Farb-, Boden- oder Ebenensprünge.
- Hochformat 390 × 844: alle vier Gebiete und Übergänge erreicht, kein Querscrollen
  (390/390), Canvas 372 × 208 px. Zwei echte Connector-Clients im Rennen: gleicher Seed,
  in Wald→Wüste, Wüste, Wüste→Dschungel und Dschungel jeweils Δ Distanz 0,0 m und
  Δ RGB ≤ 0,17.
- `solo-e2e.cjs`: 63 Prüfungen grün, 0 Konsolenfehler; `collision-e2e.cjs`: 7/7
  Hindernistypen tödlich; `figuren-e2e.cjs`: 46 Prüfungen grün; `online-e2e.cjs` und
  `online-tod-e2e.cjs` grün.
- Angesehen: reine Landschaften, Start/Mitte/Ende jedes Übergangs und
  Hochformat-Screenshots; alte Elemente bleiben eine Weile sichtbar, neue kommen
  schrittweise hinzu.
- **Nicht geprüft:** echtes Android-Telefon; das Hochformat lief in Chromium 390 × 844.

---

## 9. Bop 'n Rumble: Gegnertypen und Duckhaltung, Prüfung am 16.12.2026 (Chromium, kein Android-Gerät)

Ausgeführt in `arbeit/temp/2026-12-16-bop-n-rumble` gegen den lokalen Connector auf
`127.0.0.1:8792` (Chromium headless):

- `pruefe-tasten.js`: PC 1280 × 900, 67 Bilder, 0 ohne Duckhaltung, 28 Jab-, 24 Tritt-Bilder,
  15 Pausen mit Duckhaltung; Loslassen richtet auf, normale Angriffe und Sprung danach grün;
  0 Konsolenfehler.
- `pruefe-touch.js`: 390 × 844 mit echten CDP-Touch-Events, 54 Bilder (14 Jab, 24 Tritt,
  0 ohne Duckhaltung) und 70 Pointer-Bilder (28 Jab, 24 Tritt, 0 ohne Duckhaltung); kein
  Querscrollen (390/390), Tasten 56/64/56 px; 0 Fehler.
- `pruefe-treffer.js`: größter Trefferabstand stehend/geduckt Jab 104/98 px, Tritt
  135/129 px (je 6 px kürzer geduckt); bei 60 px treffen alle vier Varianten.
- `pruefe-ablauf.js`: geduckte Angriffe ohne IK-Zielverfehlung, Start und Ende 0 px von der
  Hocke; Handschuhe–Kopf mind. 14,88 E, Handschuhe zueinander mind. 10,01 E; 0 Fehler.
- `node --check` für `js/grafik.js`, `js/level.js`, `js/spiel.js` grün.
- **Nicht geprüft:** echtes Android-Telefon; die Touch-Pfade liefen mit echten Touch-Events in
  Chromium.

---

## 10. Gecko Reborn: Start, Held, Gegnerverteilung und Aggro, Prüfung am 16.12.2026 (Chromium, kein Android-Gerät)

Ausgeführt in `arbeit/temp/2026-12-14-gecko-reborn` gegen den lokalen Connector auf
`127.0.0.1:8792` (Chromium headless):

- `pruefe-umbau.js`: Start PC 1280 × 800 und Mobil 390 × 844, sichtbarer Text exakt
  `GECKO REBORN SPIELEN EINSTELLUNGEN` (34 Zeichen), Panel versteckt, öffnet mit fünf Gruppen
  (2/3/3/4/2 Knöpfe), kein Querscrollen, Schließen per FERTIG/Escape/Schleier, SPIELEN
  startet, Touch auf Mobil sichtbar; alle 8 Laufrichtungen passen, Gegner-Treffer bestätigt;
  0 Konsolen-/Seitenfehler.
- `pruefe-verteilung.js`: 0 Fehler; Normal 23/27/29/30/32/33, Gemütlich 14→18,
  Herausfordernd 32→48; Startabstand 492–552 px gegen größten Radius 360–395 px; 8–11
  Abschnitte, höchstens 4 Gegner je Abschnitt, letzter Abschnitt mit Elite.
- `pruefe-aggro.js`: 0 Start-Aggro in allen sechs Gebieten; erster Aggro innerhalb des
  eigenen Radius (209–291 px), nur im eigenen Abschnitt; Verlieren und Heimkehr in allen
  sechs Gebieten, blockierte Sichtlinien belegt; 0 Fehler.
- `pruefe-bot.js` Gebiete 0–5: alle Gebiete erreicht, kein Tod; Kills 19/23/24/26/26/27,
  Schwellen 8/10/0/12/13/14; 0 Fehler.
- `node --check` für `js/grafik.js` und `js/spiel.js` grün.
- **Nicht geprüft:** echtes Android-Telefon; die Touch-Pfade liefen in Chromium 390 × 844.

---

## 11. Rotlicht Tycoon: Benutzerführung und Raumverwaltung, Prüfung am 17.12.2026 (Chromium, kein Android-Gerät)

Ausgeführt gegen `http://127.0.0.1:8123/spiele/rotlicht/rotlicht.html` mit Chromium headless
(PC 1280 × 950 und Mobil 390 × 844, echte Klicks; Teststand war ein lokaler Spielstand):

- Startbildschirm, Stilwechsel Klassisch/Mädchen/Buben (`data-stil`, `theme-color`), Start.
- Zwei Zimmer bauen, drei Personen einstellen: zwei im Haus (`zimmer-1`, `zimmer-2`), eine
  auf der Straße. Entfernen über die Raumkarte ließ die wartende Person ins frei gewordene
  Zimmer rücken (`belegt 2 / frei 0`).
- Raum-Picker: Umzug von Zimmer 1 nach Zimmer 2 (`raum: zimmer-2`, wieder ein freies Zimmer);
  Doppelbelegung über `RLSpiel.zuweisenRaum` wurde mit `{ok:false, grund:'raum-belegt'}`
  abgelehnt. Entfernen und erneutes Einziehen auf dem Handy-Viewport geprüft.
- Hausausbau: Stufe 1 → 2 (`#szene data-s=2`, Stufenpfad „Erreicht/Aktuell“), Zusatzstandort 1
  eröffnet (`raumKarten` 3, Raum „Zusatzstandort 1“).
- Filter und Sortierung (Team, Markt, Kategorie, „Gesperrt“), alte Tabnamen (`ausbau`,
  `zimmer`, `stammcrew`), Archiv, Sexshop, ROSA Pictures, Schwarzmarkt, Szene.
- Speichern/Neuladen: Zimmer 2, Stufe 2, Standort 1, Raumzuordnungen und alle 39 Porträts in
  `s.portraits` bytegleich; Porträtbilder auf den Teamkarten stimmten mit `s.portraits`
  überein. Alter Stand ohne `raum`, `portraits` und `haus`-Flags lud mit 2 Hauspersonen,
  gültigen Räumen und 39 neu zugeordneten Porträts.
- Mobil 390 × 844: `scrollWidth` = 390 in Haus, Personal, Sexshop, ROSA Pictures,
  Schwarzmarkt und Szene; Raum-Picker ohne Überlauf; sichtbare Knöpfe mindestens 40 px,
  Hauptknöpfe 44 px, Raum-Picker 50 px, Reiter 46 px. 0 Konsolen- und Seitenfehler.
- `node --check` für `rotlicht-kern.js` und `rotlicht-oberflaeche.js` grün.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator; die Mobilprüfung lief in
  Chromium mit 390 × 844.

### Nachtrag Aufräumen und Randfälle (17.12.2026, Chromium, kein Android-Gerät)

- Differenzvergleich `rotlicht-diff.js` (Node, alt/neu, 23 Schritte mit Zimmern, Standort,
  Stufen, Upgrade, Einstellen, Zuordnen mit alter 4-Parameter-Signatur, Abrechnen, Ereignis
  und Laden): wirtschaftlicher Zustand, Werte und Ergebnisse gleich; Unterschiede nur im
  neuen Feld `raum` und im Chroniktext.
- `rotlicht-pruef.js` (Chromium 1280 × 950): 2 Zimmer über die Oberfläche gebaut, 3 Personen
  eingestellt (2 Haus, 1 wartend), Entfernen mit Nachrücken, freies Bett + 2 Straße,
  „Zur Straßen-Crew“ öffnet Personal mit Straßenfilter (2 Karten), Raum-Picker mit 3
  Kandidaten, Einzug und Umzug, Doppelbelegung `raum-belegt`, Entfernen aus Raumkarte,
  4. und drei weitere Personen (7 gesamt, 1 wartend), Nachrücken, Stufe 1 → 2, Standort 1,
  Teamfilter, Sortierung, leere Markt-Kategorie `film` ohne falsche „Team komplett“-Meldung,
  alte Tabnamen (`leute`, `ausbau`, `zimmer`, `beziehungen`, `stammcrew`, `auftraege`) im
  Fenster sichtbar.
- Speichern/Neuladen: Zimmer, Standorte, Stufe, Charaktere und 39 Porträts identisch,
  Team-Porträtbilder unverändert. Alter Stand ohne `haus`/`raum`/`portraits`: 4 von 7 im
  Haus, gültige eindeutige Räume, 39 Porträts. Doppelter und ungültiger Raum (`zimmer-99`)
  beim Laden bereinigt.
- Mobil 390 × 844: `scrollWidth` = 390 in Haus, Personal, Sexshop, ROSA Pictures,
  Schwarzmarkt und Szene; Raum-Picker 390/390; sichtbare Knöpfe 40–66 px; 0 Konsolen- und
  Seitenfehler. **Nicht geprüft:** echtes Android-Telefon oder Emulator.

### Nachtrag Sexshop-Umbau (17.12.2026, Chromium, kein Android-Gerät)

- `test-sexshop.js` (Chromium 1280 × 950 und 390 × 844): **41 Prüfungen grün, 0 FAIL,
  0 Konsolen-/Seitenfehler.**
- Sortiment: 58/58 Produktkarten, 58 eindeutige SVG-Illustrationen (`RG.sortimentBild`)
  ohne leere Motive, 13 Kategorie-Chips inkl. „Sonderartikel & Luxus“, alle 12 Kategorien
  filtern korrekt, „Alle“ stellt 58 Karten wieder her, PC-Überlauf 0 px.
- Warenkorb: 2 offene Artikel im Dock, Gesamtpreis = Summe der Kernpreise, Menge erhöhen
  aktualisiert den Preis, Bestellung belastet `gesamtAusgaben` exakt um 19 € (19 vs. 19),
  Bestand `vib-mini` 2 / `gleit-samt` 1, Beleg „BESTELLT“ mit 3 Artikeln, Korb geleert.
- Einzelwunsch (`dildo-glas`): eine Karte mit einer Illustration und einem Fehlteil,
  „Sonderwunsch“-Marke, Fehlteil landet mit Wunsch-Zuordnung im Korb, nach Bestellung
  „Wunsch erfüllen“ verfügbar, Erfüllung bucht Erlös, verbraucht Bestand, entfernt Karte.
- Sammelbestellung (`handfest`: `gleit-samt` + `vib-mini`): eine Karte mit 2 Teilen und
  2 Illustrationen, Kennzeichnung „SAMMELBESTELLUNG / SET · 2 TEILE“, gemeinsamer Hinweis
  im Korb, beide Positionen mit „Sammelbestellung · Handfest“ markiert, Beleg listet beide
  Teile, gemeinsamer Erlös 36,48 €, Erfüllung verbraucht beide Teile (0/0), Zahleingang
  36,57 € inkl. laufender Einnahmen, vollständig in `ladenEinnahmen`.
- Sets/Lager: 9 Set-Karten mit 18 Produktbildern, 4 Grundregale mit 4 Bildern,
  „Fehlendes in den Korb“ springt ins Sortiment und legt beide fehlenden Teile ab;
  Kasse-Tab zeigt Ladenkasse, Nachbestellungen, Boni und Bernd.
- Speichern/Neuladen: Geld (987.654,32 € plus minimale laufende Einnahmen), Bestand
  `dildo-glas` 3, Shop-Besitz und 58 Karten bleiben erhalten.
- Mobil 390 × 844: Überlauf 0 px, 2-spaltiges Raster mit 183 px Kartenbreite und gleichen
  Kartenhöhen, alle sichtbaren Buttons ≥ 40 px (inkl. Kategorie-Chips, Untertabs,
  Mengen-/Entfernen-Schalter), Warenkorb mit Sammelbestellung 0/0 Überlauf, Sets einspaltig.
- `node --check` für `rotlicht-grafik.js` und `rotlicht-oberflaeche.js` grün; Kern in dieser
  Runde unverändert (SHA-256 `4a134d79…`, identisch zur Sicherung).
- Sichtprüfung der Screenshots (PC Sortiment/Wunschkarte/Produkte/Beleg/Lager, Mobil
  Sortiment/Produkte/Wunschkorb/Lager): nach Korrektur des Scroll-Abstands steht die
  Warenkorb-Überschrift auf dem Smartphone nicht mehr unter dem Sticky-Kopf.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Nachtrag Natürliche Unternehmensentwicklung (17.12.2026, Chromium, kein Android-Gerät)

- `node --check rotlicht-kern.js` und `node --check rotlicht-oberflaeche.js` grün.
- Playwright/Chromium gegen `http://127.0.0.1:8123/spiele/rotlicht/rotlicht.html`:
  **40/40 Prüfungen grün, 0 FAIL, 0 Konsolen-/Seitenfehler** auf PC 1280 × 950 und
  Mobil 390 × 844.
- Neustart: `gebaeude: klein`, `stufe: 2`, 2 Zimmer, `maxRaeume: 4`, 2 freie
  Bauplätze, Kopfzeile „Kleines Haus“, Szene `data-s=2`, Haus sichtbar; Startbildschirm
  nennt „Kleines Haus · 2 Zimmer“ und enthält kein „Wohnung“ oder „XP“.
- Zimmer: zwei Käufe erhöhen auf 4 Zimmer; der dritte Kauf wird mit
  `{ok:false, grund:'max-raeume', max:4, gebaeude:'Kleines Haus', naechste:'Geschäftshaus'}`
  abgelehnt. Personal: Mia und Robby einstellbar; Kalle bei vollem Bett mit
  `grund:'zimmer'` blockiert; Nina ohne Büro mit `grund:'bedingung'` und
  `fehlt:['Büro eingerichtet']` blockiert.
- Geschäftshaus: Kauf 21.500 €, `maxRaeume: 8`; Büro 500 € einrichtbar; danach Nina
  einstellbar und `berndInfo.frei === true`; Bernd-Übernahme 15.000 € setzt
  `sexshopBesitz`; Produktkauf `vib-mini` ohne Stufensperre erfolgreich.
- Fotostudio: vor Freudenhaus `anlageFehlt: ['Gebäude mit Fotostudio (Freudenhaus)']`;
  im Freudenhaus baubar. ROSA-Tab ohne Filmstudio zeigt „ROSA Pictures braucht ein
  Studio“ und „Filmstudio eingerichtet“ als fehlend; nach Etablissement, Filmstudio,
  Kamera und Licht ist `filmBereitInfo.bereit === true`, alle fünf Genres sind nur
  noch Ruf-gesteuert, Filmstart mit Requisite und Nina erfolgreich.
- Weitere Bereiche: Gastraum im Rotlichtgebäude und Marco einstellbar; Hotel im
  Luxus-Freudenhaus und Carla einstellbar; `upgradeFehlt` für VIP ist leer.
- Unternehmensstatus: kein „XP“ und kein Aufstiegsknopf im Szene-Tab; Haus-Tab zeigt
  Gebäude, Funktionsräume und Bauplätze.
- Altstand-Migration: `stufe:4`, 5 Zimmer, `sexshopBesitz`, `berndRang:1`,
  `schwarzStufe:2`, Studio-Upgrades, Charakter mit Raum/Porträt und Filmarchiv wird zu
  `gebaeude:'freudenhaus'`, `maxRaeume:12`, `anlagen:{buero:true, fotostudio:true,
  filmstudio:true}`, Charakter, Raum, Porträt, `chefRang:3`, Film, Standort und
  Schwarzmarkt bleiben erhalten. Alter Stand im Browser geladen: Startbildschirm
  „Freudenhaus · 5 Zimmer“, Haus-Tab „5 / 12“.
- Mobil 390 × 844: `scrollWidth` 390, 0 px Überlauf, Bühne 372 px, Haus sichtbar,
  0 Konsolen-/Seitenfehler. Desktop 1280 × 950: `scrollWidth` 1280, 0 px Überlauf,
  0 Konsolen-/Seitenfehler.
- Sichtprüfung von fünf Screenshots (Start, Kleines Haus, Geschäftshaus mit Büro,
  ROSA-Sperre, Mobil): Layout ohne Überlauf; der ROSA-Hinweis wurde korrigiert, damit
  er bei vorhandenem Fotostudio nicht fälschlich „ab Etablissement“ nennt.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Nachtrag Frischprüfung und Vereinfachung (17.12.2026, Chromium, kein Android-Gerät)

- `node --check rotlicht-kern.js` und `node --check rotlicht-oberflaeche.js` grün.
- Playwright/Chromium 1280 × 950 und 390 × 844: **18/18 Prüfungen grün, 0 FAIL,
  0 Konsolen-/Seitenfehler, 0 px Überlauf.**
- Neustart: Kleines Haus, 2/4 Zimmer, 2 freie Bauplätze; kein `chefXp`/`chefSeen`
  im Zustand, kein „XP“ im Startbildschirm oder Hauptbereich. Fünftes Zimmer:
  `max-raeume`; fünfte Person: `zimmer`; Nina ohne Büro: `bedingung`.
- Geschäftshaus, Büro, Büropersonal Nina, Bernd-Übernahme und Sexshop-Produkt
  erfolgreich. Filmhinweise: Kleines Haus → „ab dem Gebäude Freudenhaus“,
  Freudenhaus ohne Fotostudio → „Richte im Haus-Tab ein Fotostudio ein.“;
  Freudenhaus mit Fotostudio ohne Filmstudio → ROSA-Sperre mit „ab dem Gebäude
  Etablissement“ und ohne falschen Fotostudio-Hinweis; Filmstart mit Nina,
  Kamera, Licht und Requisite erfolgreich.
- Gastraum mit Marco und Hotel mit Carla (jeweils nach Zimmerbau) erfolgreich.
- Migration: `stufe:5` + `buchhaltung`, `vip`, `waescherei` ergibt Etablissement
  mit Büro, Gastraum und Hotel; `stufe:4` + Studio-Upgrades/Film ergibt
  Freudenhaus mit Fotostudio und Filmstudio; Charakter (Level 4, `zimmer-1`),
  Porträt und `chefRang:3` bleiben erhalten; alte `chefXp`/`chefSeen`-Felder werden
  ignoriert. Speichern enthält kein `chefXp`/`chefSeen`; Laden erhält Gebäude,
  Anlagen, Zimmer, Personal und Porträt.
- Sechs Bereiche (Haus, Personal, Sexshop, ROSA, Schwarzmarkt, Szene) enthalten
  sichtbar kein „XP“ und kein „Stufe [Zahl]“; Haus-Tab zeigt Funktionsräume.
- Mobil 390 × 844: `scrollWidth` 390, 0 px Überlauf, Haus und Personalmarkt
  sichtbar, 0 Konsolen-/Seitenfehler. Desktop 1280 × 950: 0 px Überlauf,
  0 Konsolen-/Seitenfehler.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.
### Nachtrag Schlangen und Leitern (18.12.2026, Chromium, kein Android-Gerät)

- `node --check` beider Inline-Skripte in `schlangen.html` grün.
- Lokal 1280×800 und 390×844: Startbildschirm mit Bot/Mehrspieler, Stilen `normal`/`maedchen`/`buben` und Spielerzahl 2–4; drei Stile mit eigenen Farben, Figuren (Klassisch-Spielfigur, Mädchen-Figur, Buben-Roboter) und Brett-Dekoration (BASISLAGER/FEENGARTEN/NEON-ARENA) auch im laufenden Spiel; Bot würfelt automatisch (Zuganzeige „Bot ist dran“, Knopf gesperrt, `bot-ist-dran`), Pause/Resume stoppt/startet den Bot, komplette Bot-Partie bis Feld 100 (45 Züge, Sieger „Du“), Mehrspieler mit 3 Spielern reihum, Mobil ohne Querscrollen, 0 JS-Fehler.
- Online mit Connector-Server 8796: 4 Züge synchron (`tick=4`, Positionen `[10,10]`), Stilwechsel im laufenden Spiel je Gerät. Connector-Rahmen: Schlangen lokal geöffnet, Stilwechsel klassisch→normal / maedchen / buben wirkt im Iframe, Bot im Rahmen aktiv. `go test -run Schlangen ./...` grün.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.



### Nachtrag Minensucher (18.12.2026, Chromium, kein Android-Gerät)

- `minesweeper.html`: drei Stile `normal`/`maedchen`/`buben` über zentrale Stilwahl (`TGStil`/Connector), eigene SVG-Symbole (Mine, Flagge, Uhr, Smiley), einheitliche Farben für Feld, Bedienelemente und Anzeigen.
- Anordnung geprüft: Bomben links, Smiley mittig, Zeit rechts; Menü/Neues Spiel in der Kopfzeile; großer Flaggenknopf rechts unter dem Spielfeld ohne Überdeckung; mobil 390×844 `scrollWidth` 390, `scrollHeight` 844, Zellen 35/32/33 px, Flaggenknopf 283×58 bzw. 292×64 px, Menü/Neu 44 px hoch; PC 1280×800 Fenster kompakt ca. 440–466 px ohne Scrollen. Experte (480 Felder) ohne Querscrollen, Rahmen intern scrollbar.
- Bedienung: Flaggenknopf schaltet mit einem Tipp zwischen Aufdecken und Flaggenmodus, aktiver Modus hervorgehoben, Mine direkt geflaggt (Zähler 010→009→010), erneutes Antippen zurück auf Aufdecken; Rechtsklick erhalten. Gewinn (alle sicheren Felder, „000“, Uhr steht) und Verlust (10 Minen, „Mine getroffen“, Uhr steht) geprüft; Kontraste der Zahlen gegen offene Zelle 4,74–17,95 (alle Stile), übrige Beschriftungen ≥ 4,5; 0 JS-Fehler.
- Online über Connector mit zwei Browsern: Start mit beiden Namen, Aufdecken und Flagge synchron, Niederlage synchron, neue Runde; Rahmen mobil ohne Querscrollen.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.



### Nachtrag Sokoban Startseite (18.12.2026, Chromium, kein Android-Gerät)

- `sokoban.html`: lokale Startseite hat den Block `#startStilBlock` mit `Normal`, `Mädchen`, `Buben` (`data-stil="normal|maedchen|buben"`), Zentralwahl über `TGStil`/`tg-stil`; Klick zeichnet Seite und Feld über die vorhandenen `STILE`-Funktionen neu. Startseite mobil 390×844 `scrollWidth` 390, Knöpfe 94×48 px, PC 141×40 px, Kontraste 4,71–14,18, 0 JS-Fehler.
- Auswahl wird bei Start, „Neues Spiel“, „Level neu“, „Menü“/Neustart und nach Neuladen übernommen; Feldfarben je Stil verschieden (Mittel normal 30/69/55, Mädchen 248/195/215, Buben 42/40/45). Stilwechsel im laufenden Spiel zeichnet neu, ohne Züge zu ändern.
- Connector-Rahmen: externer Stil kommt an, lokale Auswahl verborgen, Wechsel `maedchen`→`buben` im Rahmen ohne Neustart; bestehende Solo- und Online-Tests grün.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Nachtrag SameGame (18.12.2026, Chromium, kein Android-Gerät)

- `samegame.html`: Startseite zeigt in `#startEinstellungen` direkt nach `SPIELMODUS` die Gruppe `SPIELSTIL` mit `Normal`, `Mädchen`, `Buben` (`data-wert` = `normal`, `maedchen`, `buben`), nutzt `stilSetzen(..., true)`/`TGStil` und lässt alle bisherigen Gruppen und den Einstellungsdialog unverändert (26 Knöpfe = 23 alte + 3 Stil).
- Geprüft mit Playwright/Chromium 1280×900 und 390×844: `stil_test.js` 62/62 grün, 0 JS-Fehler; bisherige `ui_test.js` 60/60 grün; Online-Connector `online_test.js` 47/47 grün. PC-Stilreihe `y=396`, `h=42`; mobil drei Knöpfe `113×48 px` bei `y=314–362` ohne Scrollen, `scrollWidth=390`. Alle drei Stile sofort umgestellt und bei Start, „Neues Spiel“, Einstellungen anwenden, Stop und Neuladen erhalten. Spielfeld-Fläche normal `rgba(217,188,124,0.094)`, maedchen `rgb(240,191,211)`, buben `rgba(255,255,255,0.08)`; Wechsel im laufenden Spiel ändert Fläche und Kachel-Schatten.
- Connector: alle drei Stile im lokalen Rahmen übernommen, Wechsel `maedchen`→`buben` ohne Neuladen, Stilwahl im Spiel zentral übernommen; online A=`maedchen`, B=`buben`, Wechsel auf `normal` während laufender Partie synchron (`rev=4`).
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Nachtrag Sudoku (18.12.2026, Chromium, kein Android-Gerät)

- `sudoku.html`: Startbildschirm zeigt direkt vor der Schwierigkeitsauswahl den Block `SPIELSTIL` mit `#startStil` und `Normal`, `Mädchen`, `Buben` (`data-stil` = `normal`, `maedchen`, `buben`, `aria-pressed`), nutzt `STIL_ALIASE`, `stilSetzen(..., true)` und `TGStil`/`tg-stil`; `start({stil})` übernimmt die Vorgabe weiter, `zeigeStart()` markiert erneut. Schwierigkeiten, Regeln, Rätselmechanik und Online-Ablauf unverändert; keine anderen Spiele bearbeitet.
- Geprüft mit Playwright/Chromium 1280×900 und 390×844: `stil_test.js` 53/53 grün, 0 JS-Fehler; bisherige Sudoku-Regression an aktuellen Connector-Einladungsablauf angepasst 37/37 grün, 0 JS-Fehler. PC-Stilknöpfe `149×42 px` bei `y=445–487`, Startfläche `760×672 px`; mobil drei Knöpfe `112×48 px` bei `y=365–413`, Startfläche `378×750 px`, `scrollWidth=390`. Startflächen normal `rgb(15,43,35)`, maedchen `rgb(255,246,250)`, buben `rgb(17,19,22)`; Spielfläche, freie Zahlen, Ziffernblock und Vorgabenzahlen je Stil verschieden. Stil bleibt bei Start, „Neues Spiel“, Menü, API-Start, Neuladen und zentralem Wechsel im laufenden Spiel erhalten; Leicht/Mittel/Schwer (44/36/29 Vorgaben) funktionieren weiter.
- Connector: lokal alle drei Stile im Rahmen übernommen, Wechsel `maedchen`→`buben`→`normal` ohne Neuladen, Stilwahl im Rahmen zentral übernommen; online A=`maedchen`, B=`buben`, Stilwechsel A→`normal` während laufender Partie ohne Änderung von `rev=4`, neue Runde behält Stile; vorbereitete Einladung mit Stufe Leicht = 44 Vorgaben, komplette gemeinsame Partie bis Erfolg.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Nachtrag Gecko Shooter (18.12.2026, Chromium, kein Android-Gerät)

- `spiele/arcade/gecko-shooter/`: Waffensteuerung ohne ±90°-Begrenzung (Drehpunkt am Griff unten in der Mitte, volle Drehung bis an beide Bildschirmränder, Maus und Touch), automatisches Nachladen sofort bei leerem Magazin mit sichtbarer Waffen-/Magazinanimation, Fortschrittsbalken, Prozentanzeige in HUD und Knopf, Schusssperre während des Nachladens und sofortiger Feuerbereitschaft danach; fünf Gegnerverhalten (`flug` mit vier Bahnen, `busch`, `deckung`, `kopf`, `ueberraschung`), Tiefe 0,5–1,38 mit Größen-/Tempo-/Dunststaffelung, Treffer- und Abschussanimationen; drei Hintergründe und drei Vordergründe erweitert, Canvas-Atmosphäre und Tiefenwirkung ergänzt, `lader.js` `VERSION` 2. Keine anderen Spiele geändert.
- Geprüft mit Playwright/Chromium 1280×800 und 390×844 (Touch, DPR 2): 0 Konsolen-/Seitenfehler, 0 Grafikwarnungen. Waffe PC links `−2,63 rad`, rechts `−0,51 rad`, unten links `−3,1346 rad`, unten rechts `−0,0070 rad`, Mitte `−1,5708 rad`; Mobil links unten `−2,9707 rad`, rechts unten `−0,1709 rad`; Touch-Schuss `10 → 9`. Nachladen PC: 12. Schuss → `nachladen=true`, HUD `NACHLADEN 26 %`, Balken 26 %, Knopf `Lädt 26 %`; Schuss währenddessen blockiert (`schuesse` bleibt 12); nach 1,1 s `12 / 36`, sofortiger Schuss möglich. Doppelläufige nach 2 Schuss automatisch `nachladen=true`; Knopf-Nachladen `Lädt 15 %`. Mobil: HUD `NACHLADEN 77 %` einzeilig (9 px), Balken `83×3 px`, `scrollWidth=390`, danach `12 / 36`.
- Gegner (20 s, Extrem, normal): Flug 946, Busch 98, Deckung 57, Kopf 56, Überraschung 16 Proben; Bahnen Welle/Gerade/Bogen/Diagonal = 170/363/213/200; Tiefe 0,54–1,34; Huhn 104,1–148,7 px bei Tiefe 0,77–1,10, Ente 95,0–174,5 px bei 0,73–1,34, Hahn 79,8–166,9 px bei 0,54–1,13. Busch y 501→467→514, Kopf 507→482→516, Deckung (früherer Lauf) 507→469→522, alle mit konstantem x und verschwunden; Überraschung 0,84 s sichtbar. Verstecktes Ziel nicht treffbar, sichtbares Versteckziel und Überraschung treffbar. Buben und Mädchen: alle fünf Verhalten in je 11 s. Bildrate: PC 60,1 fps, Mobil 54,0 fps. API-Regression (Version 2.0.0, Fehlercodes, Start/Pause/Resume/Stop) grün.
- **Nicht geprüft:** echtes Android-Telefon oder Android-Emulator.

### Browserprüfung der Spielansichten

Chrome mit emuliertem Touch hat 816 Startansichten bei 5, 6, 7 und 10 Zoll in Hoch- und Querformat geladen. 136 Startklicks in 78 Spielen mit Folgemessung. Von 204 Vollbildversuchen wurden 56 CSS-Vollbildwechsel beobachtet. Neun Touch-Stichprobenversuche liefen in ein Zeitlimit. Kein physisches Gerät geprüft. Details und Einschränkungen stehen in SPIELE-VIEWPORT-BERICHT-2026-12-23.md.


### Kartenbibliothek in Chrome mit emuliertem Touch

- 54 Karten im Atelier in drei Stilen und beiden Ansichten bei 390, 800 und 1440 CSS-Pixeln Breite geladen und dekodiert. Internationale Ränge, Anzahl der Augen, Auswahl aller zwölf Rückseiten, überlappende Hand und Link aus der Spielhalle geprüft.
- Arschloch, Bridge, Canasta, Doppelkopf, Mau Mau, Poker, Rommé, Schwimmen, Sechsundsechzig, Siebzehn, Skat und Solitär lokal gestartet und Zustand abgefragt. Kartenebenen bei 390, 800 und 1440 px mit den Elternflächen verglichen. Nach Korrektur des Positionierungsfehlers bei Mau Mau und Wiederherstellung des Solitär-Exports PIPS keine Größenabweichung über drei Pixel im Nachtest. Klondike, Spider, FreeCell, Pyramid und TriPeaks einzeln gestartet.
- Gespeicherte Rückseiten je Stil bei Rommé, Canasta, Mau Mau, Solitär, Poker und Schwimmen über einen gemeinsamen simulierten HTTP-Ursprung geprüft. Ziehen per Touch bei Rommé und Mau Mau ausprobiert.
- Node-Regeltests bestanden bei Bridge (1264), Skat (30), Rommé (30), Canasta (28) und Doppelkopf (25).
- Keine physischen Android-Geräte, keine vollständigen Partien aller Varianten und keine Online-Mehrspielerpartien im Browser geprüft.


### 10.000 mit zentraler Würfelanzeige

Chrome mit emuliertem Touch. 84 Zeichenvarianten aus sieben Farben, sechs Augenwerten und zwei Indexvarianten auf Augenzahl und transparente Ecken geprüft. Bei sechs Spielern und drei Stilen 33 Ansichten von 320 × 568 bis 1440 × 900 einschließlich kurzem Querformat vermessen. Würfel quadratisch, mindestens 44 CSS-Pixel groß und mit Aktionstasten im sichtbaren Bereich.

Per Touch drei Einsen ausgewählt und 1.000 Punkte gesichert. Farbwechsel ohne Zustandsänderung, Fehlwurf mit sechs Würfeln, Spielerwechsel sowie Bot-Zug und Rückgabe an den Menschen geprüft. Über die Spiel-API mit simuliertem Serverstand Wurf, Weiterwürfeln, Sichern, wiederholten Stand, Spielerwechsel und Fehlwurf kontrolliert. Lokaler Go-Connector mit sechs Fenstergrößen geprüft. Chat öffnet per Touch im Kopf ohne Überdeckung der Würfel oder Schließen des Spiels. Wechsel zu einem anderen Spiel gibt den schwebenden Knopf zurück.

Keine physischen Geräte und keine vollständige Onlinepartie mit zwei Browsern geprüft.

Zusätzlich zwei getrennte Chrome-Sitzungen über den lokalen Go-Connector verbunden. Erstellen, Beitreten und Start antworteten mit HTTP 200. Nur der aktive Spieler konnte würfeln. Beide Spielzustände und beide Canvas-Anzeigen zeigten nach dem Wurf dieselben sechs Werte. Die Veröffentlichungssperre mit Synchronisationsprüfung, go vet, Plattform-Builds und vier Go-Testläufen war erfolgreich.


### Prüfung der gemeinsamen Spieloberfläche

Chrome im lokalen Connector: 210 Ansichten (105 Katalogseiten bei 390 und 1366 CSS-Pixeln) ohne erfasste Lade- oder Skriptfehler im zweiten Durchlauf. 18 gezielte Nachtests. 3D-Würfel-Mahjong zusätzlich per Startknopf gestartet und zurückgeführt. Mau Mau: Mädchen gewählt, Spiel gestartet, Startansicht und Auswahl erreicht. Mit zwei lokalen Online-Clients blieb der Serverstatus nach beiden Rückschritten active. Besondere Einstiege bei SOS, Kopf oder Zahl, Wer ist es? und C64 nicht als vollständiger Spielstart geprüft. Keine vollständigen Spielrunden aller Spiele oder echten Mobilgeräte geprüft.

Zusätzlicher Startansichtstest außerhalb des Connectors: alle 105 Seiten in Chrome ohne erfassten Lade- oder Skriptfehler. Regeln-Schaltfläche von 3D-Würfel-Mahjong geöffnet. Der parallel bearbeitete Gecko-Shooter-Stand blieb außerhalb dieses Commits; der veröffentlichte Shooter erhält nur die gemeinsame UI-Einbindung.

Ergänzender Test: SOS und Kopf oder Zahl über sichtbare Spielstart-/Modusknöpfe gestartet und zum Start zurückgeführt. Wer ist es? bis zur Figurenwahl und zurück geprüft.


### Mensch ärgere dich nicht – Brettbildprüfung

- 216 Bildfelder auf Grundlage der Konturmessung überprüft; Kontrollbilder im externen Sicherungsordner. In Chrome je Stil alle 72 Figurenmittelpunkte und Trefferflächen in 320 × 568 auf Übereinstimmung mit den gemessenen Koordinaten und elementFromPoint geprüft. Je Stil nur ein Bild im Brett und keine gezeichneten Hintergrundfelder.
- Quadratisches Brett bei 320 × 568, 390 × 844, 800 × 1280 und 1440 × 900. Mobile Breite 320 bzw. 390 CSS-Pixel vollständig genutzt; bei 800 Pixeln 784 und bei 1440 × 900 723 CSS-Pixel.
- Schlag mit Rückkehr auf den Parkplatz sowie Einzug auf das erste Zielfeld per Figurenklick in allen drei Designs geprüft. Bot-Partie gestartet und Bot-Zug samt Rückgabe an den Menschen in allen Designs beobachtet. 36 Stichproben der Würfelanimation über alle zwölf Stil-/Farbkombinationen; jeweils erwartete Spielerfarbe.
- Zwei echte lokale Connector-Sitzungen: Erstellen, Beitreten, Start HTTP 200. Zwei bestätigte Figurenbewegungen, identische Server-/Clientstände bei unterschiedlichen Designs. Wechsel auf Buben während der Partie unverändert synchron. Im betrachteten Spielverlauf je Client ein Abruf des Brettbilds.
- Keine vollständige Partie bis zum Sieg in jeder Kombination und keine physischen Geräte geprüft.

Zusatzprüfung im echten Connector: 3 Stile × 3 Viewports (320 × 568, 390 × 844, 1440 × 900). Quadratisches Brett, Chatknopf oberhalb des Bretts, Touch-Öffnen des Chats bestätigt. Bei 320, 390 und 1440 CSS-Pixeln Brettbreite 310, 388 und rund 710 CSS-Pixel.

Zusatzprüfung auf 320 × 568: Parkfigur mit einer Sechs per Touch auf den Startplatz gezogen, Position in allen drei Designs bestätigt.

Veröffentlichungssperre bestanden: Sync, go vet, sechs Plattform-Builds und vier Go-Testläufe. Vollständiger Projektabgleich 2846 Dateien.


## 28.12.2026 – Schlangen und Leitern: Grafikprüfung

- Chrome/Playwright: drei Stile auf 360 × 640, 800 × 1100 und 1440 × 900. Jeweils 100 Nummern, sechs Schlangen, sechs Leitern, Canvas-Darstellung und proportionale Skalierung geprüft; neun Bildschirmbilder gesichtet.
- Kurze, lange und diagonale Verbindungen für alle drei Stile berechnet, sämtliche sieben Grafikvarianten je Stil berücksichtigt.
- Lokale Bot-Partie je Stil: menschlicher und automatischer Zug erfolgreich, Spielstand und Stil bestätigt.
- Vollständige Onlinepartie mit zwei getrennten Browserkontexten über den lokal gebauten Connector: 55 Würfe, nach jedem Zug identische Positionen, beide Clients melden denselben Sieger (100 zu 98). Klassisch und Mädchen; je Client vier Kletter- und zwei Rutschvorgänge beobachtet. Nach den ersten vier Würfen wurde die Browserzeit beschleunigt.
- Mobiler Connector bei 390 × 844: Chatknopf in allen drei Stilen oberhalb des Spielrahmens; Öffnen und Schließen per Touch erfolgreich.
- Physische Geräte und eine vollständige Bot-Partie wurden nicht geprüft. Die Online-Vollpartie erfolgte lokal.


## 28.12.2026 – Gänsespiel im Hochformat

Chrome mit Touch-Emulation, je drei Stile auf 320 × 568, 390 × 844, 800 × 1200, 1440 × 900 und 844 × 390. Alle 960 Feldmitten trafen den richtigen Knopf. Bot und Mensch zogen in allen Stilen. Vier lokale Spieler, Labyrinth-Info und erster Wurf je Stil geprüft. Zwei lokale Connector-Clients (Klassisch und Mädchen) nach vier Würfen positionsgleich, Chat oberhalb des Bretts. Keine physischen Geräte oder vollständigen Partien getestet.


## 29.12.2026 – C64 und Game Boy im Connector

Chrome, zwei unabhängige Kontexte am lokalen Connector. Bubble Bobble mit zwei gleichzeitig gesteuerten Figuren und Punkten für beide Spieler. Nach Umstellung der Signaturprüfung bei beiden Clients Bild 232 und getrennte Portmasken 8/4, gemessene Touch-Weitergabe 112 ms inklusive Teststeuerung. Gast neu geladen, Gastgeber pausierte, beide bei Bild 250 wieder aktiv. Mario Kart – Super Circuit über Multi-Pak Link bis ins Rennen mit zwei Fahrern, Touch und Tastatur. Neuer Link nach vollständigem Reload mit denselben Rollen, Verlust des laufenden Rennens. Tisch nach dem Schließen entfernt. Solo-C64 mit Test-PRG und GBC-Einzelstart ohne automatischen Link geprüft. Weitere Titel und physische Geräte nicht einzeln getestet.


## Gecko Clever · 29.12.2026

Chrome mit 320 × 640, 768 × 1024 und 1280 × 840 CSS-Pixeln. Drei Stile, Solo und lokal mit zwei bis vier Plätzen bis zur Wertung, Botzüge in allen Stufen, Touch auf 320 px. Lokaler Connector mit unabhängigen Browserprofilen, Einladung und Autostart. Drei Plätze 122/163/108, vier Plätze 142/136/127/144. Falsche Solo-Beschriftung im Online-Endstand korrigiert und zu zweit 114/125 mit übereinstimmender Siegeranzeige und Revanche geprüft. Go-Tests für Ketten, Restwahl und Wiederholungsschutz bestanden. Keine physischen Android-Geräte.

## Gecko Clever · Spieltrainer, Wertungskarten und Endabrechnung · 29.12.2026

Chrome/Playwright gegen lokalen Server auf 127.0.0.1:8798, 320 × 640, 390 × 844, 820 × 1180, 1280 × 800 und 844 × 390. 203 Einzelprüfungen bestanden, 0 JavaScript-Fehler, kein Querscrollen. Trainer standardmäßig an, im Spiel aus- und wieder einschaltbar, Zug ohne Trainer möglich. Trainer verdeckt keine Würfel oder Karten (Höhe 217/143/98/105 px auf 320/Tablet/PC/quer); Karten einspaltig auf Handy, zweispaltig auf Tablet, dreispaltig auf PC. Solo 10 Runden bis zur Endabrechnung (Karten 107 + Balancebonus 24 = 131 P., 5 Bonusauslösungen mit automatischer Eintragung), zu zweit 8 Runden mit vollständiger Endabrechnung beider Spieler (155/128 P.). Wertungskarten in Würfelfarben; Lila zeigte beide Formen „Jetzt gerade Zahl (2, 4 oder 6)“ und „Jetzt ungerade Zahl (1, 3 oder 5)“; Joker hob alle fünf Karten mit Einzelgewinn hervor; Vorschaugewinn stimmte in jedem geprüften Zug mit der tatsächlichen Punktdifferenz überein; nicht nutzbare Würfel und Restwahl erklärt; Botzug und eigene Restwahl geprüft. Online nur mit simuliertem Serverstand (60er-Werte-Arrays, Revisionen, Zugereignis, Wartehinweis, Endabrechnung, Revanche) geprüft. Nicht getestet: echte Online-Partie über den Connector mit zwei Browserprofilen, physische Geräte, andere Browser als Chromium.

## Kopf oder Zahl · Münzen, 3D-Wurf und Orakel · 29.12.2026

Chrome/Playwright gegen lokalen Server auf 127.0.0.1:8799, 390 × 844, 360 × 640, 820 × 1180, 1280 × 800 und 844 × 390. Drei Stile, 556/556 Prüfungen bestanden, 0 JavaScript-Fehler, kein Querscrollen. Neun freigestellte WebP (RGBA, transparente Ränder), Münzwurf als 3D-Animation mit 24 Randstreifen, 1,8 s Bewegung, Ergebnis nach 1,9 s, exakte Endlage 1800°/1620°, 300 Testwürfe 142:158. Orakel mit Nebel/Puls, Antwort JA/NEIN in der Kugel (1,3 s Einblendung), Langantwort darunter, magische Klänge; Stilwechsel und reduzierte Bewegung geprüft. Screenshots aller Stile gesichtet. Keine physischen Android-Geräte, andere Browser oder echte Online-Partie getestet.

## Schere, Stein, Papier · Neun Motive und Aufdeck-Animationen · 29.12.2026

Chrome/Playwright gegen lokalen Server auf 127.0.0.1:8795, 390 × 844, 820 × 1180 und 1280 × 800, drei Stile: 639/639 Prüfungen bestanden, 0 JavaScript-Fehler, 0 HTTP-Fehler, kein Querscrollen, kein vertikales Scrollen (800/800, 844/844, 1180/1180). Neun freigestellte WebP mit je 512 × 512 px und Transparenz; Stilzuordnung Klassisch/Mädchen/Buben; Auswahlbilder 109/172/136 px, Duellfläche 162/264/240 px. Alle vier Ausgänge je Stil mit passenden Animationen (Scherenschnitt mit zwei Papierhälften, Steinaufprall mit Blitz und Scheren-Wackeln, Papier über Stein mit 210 px/463 px Flugstrecke, beidseitiges Zurückprallen), Ergebnisbanner exakt nach 760 ms mit „Du hast gewonnen!“, „Du hast verloren!“ oder „Unentschieden!“, Klänge über TGSound (arcade-muenze, karte-ziehen, arcade-landen, stein, denk-richtig, denk-falsch, arcade-ereignis, arcade-sieg, arcade-niederlage). Botentscheidung unabhängig von der Spielerwahl, Rundenwechsel räumt Bühne und Bilder, Revanche setzt zurück, Online mit simuliertem Serverstand (Gegnerwahl vor Aufdeckung verborgen, Gastgeber- und Gast-Sitz, ssp:waehlen/ssp:neu, Endstand über siegerId), reduzierte Bewegung ohne laufende eigene Animationen. Go-Build in beiden Connector-Ordnern erfolgreich. Screenshots gesichtet. Nicht getestet: physische Android-Geräte, andere Browser, echte Online-Partie über den Connector, echte Audioausgabe.

## Gecko Volley · Strandhintergründe, Netze und Spieleffekte · 29.12.2026

Chrome/Playwright gegen lokalen Server auf 127.0.0.1:8796 (GitHub-Ablage), Handy 390 × 844 mit Touch, Tablet 820 × 1180 mit Touch, PC 1280 × 800, drei Stile (Klassisch/Mädchen/Buben). Drei WebP mit je 1500 × 900 px und RGB direkt im Spielordner: `hintergrund-klassisch.webp` 227.222 B, `hintergrund-maedchen.webp` 115.922 B, `hintergrund-buben.webp` 146.864 B (zus. 490.008 B, Qualität 88, Methode 6); Quellen 1672 × 941 px, mittig auf 5:3 beschnitten und mit LANCZOS skaliert. Wasserlinie der Quellen bei 73,3/75,5/76,3 % der Höhe; Spiel-Bodenlinie `FLOOR = 540` (90 % von 600 px), Geckos bei `PLAYER_Y = 486`, Pfosten bis y = 547 (7 px im Sand). `arenaStatisch` zeichnet nur WebP und Netz und cacht beides; Netze mit durchsichtigen Maschen (Klassisch Holz und weißes Band, Mädchen Roségold mit Blüten, Buben Metall mit Lava-Glut); Kontaktschatten für Geckos und Ball, Ball mit Verlauf, Außenkontur 2,6 px und Innenkante 1,1 px. Sandpartikel (5–9 je Auslösung, 0,34–0,56 s) bei Abspringen und Landen, Treffereffekt (Ring plus sechs Strahlen, 0,15–0,22 s) nur bei `kraft > 0,22`; `G.shake` entfernt; keine zusätzlichen Netzwerkdaten. 9 Läufe (3 Stile × 3 Geräte): 0 JavaScript-Fehler, 0 HTTP-Fehler, 0 Aufrufe an `/api/` oder WebSockets, Canvas-Ecke in allen Läufen Alpha 255; Sand mit 16–18 Partikeln und Treffereffekt in allen Läufen beobachtet, Screenshots gesichtet. Layout: Handy Feld 374 × 224 px, Tablet 800 × 480 px, PC 1085 × 651 px (Touch `none`, Fuß `flex`), 1920 × 1080 1360 × 816 px, 1366 × 768 1033 × 620 px, Querformat 844 × 390 447 × 268 px (Touchfelder in Seitenspalten, keine Überdeckung), 800 × 360 397 × 238 px, 667 × 375 319 × 191 px, Tablet quer 1180 × 820 979 × 587 px; Startseite quer 844 × 390 und 667 × 375 ohne Scrollen (scrollHeight = clientHeight). Pause per P mit Overlay und Fortsetzen geprüft. Online mit simuliertem Serverstand: Sand bei Sprung/Landung, `burst` beim Punktwechsel, Stilwechsel mit Hintergrundwechsel, 0 Fehler. Funktionsvergleich mit der Sicherung: Physik-, Kollisions-, Bot-, Aufschlag- und API-Funktionen zeichengleich; nur Effektaufrufe, Klangvariante und entferntes Schütteln geändert. `node --check gecko-volley.js` grün. Screenshots gesichtet. Nicht getestet: physische Android-Geräte (Leistung nicht gemessen), andere Browser, echte Online-Partie über den Connector, echte Audioausgabe, tatsächlicher Vollbildwechsel.


## Gecko Volley · Schleimfiguren · 29.12.2026

Chrome mit zwei unabhängigen Profilen am lokalen Connector (390 × 844 und 1366 × 870, Mädchen und Buben). Gezielte Einladung, automatischer Start, simultane Steuerung per Spiel-API über WebSockets, vollständige Partie 10 zu 5. Beide sahen denselben Sieger, Sprünge, Trefferanimationen und Punktreaktionen. Längster Ballwechsel mit 20 Kontakten. Keine JavaScript-Fehler. Bei reproduzierbaren lokalen Eingaben stimmten 1.200 Zustände in drei Stilen mit dem Original überein. node --check und go test -run GeckoVolley bestanden. Keine physischen Geräte. Bestehende Besonderheit der Auskunft: zustand().ziel liefert die lokale Voreinstellung 15, die Onlineanzeige und Wertung verwenden die vereinbarten 10.

## Kopf oder Zahl & Orakel · Münzwurf bei jedem Wurf, atmosphärisches Orakel · 29.12.2026

Chrome/Playwright, Solo gegen `127.0.0.1:8902` (Homepage-Ablage): 261/261 Prüfungen, 0 JavaScript-/Konsolen-/HTTP-Fehler. 20 Würfe in Folge (10 PC 1280 × 800, 10 Handy 390 × 844 mit Touch; alle drei Stile; 12 × Zahl, 8 × Kopf): volle Animation bei jedem Wurf (7 verschiedene Transforms), Klick bis Ergebnis 2206–2244 ms, Ergebnis erst nach der Animation sichtbar, weitere Würfe blockiert, Endlage `rotateX(1620deg)`/`rotateX(1800deg)`, Stilbilder geladen, kein Querscrollen. 10 Orakelfragen: 8 verschiedene JA-/NEIN-Sprüche, wechselnde Wartetexte, Ergebnis nach 2770–2867 ms; 320 × 568 ohne Querscrollen. Hinweistexte („keine echte Vorhersage“, `.orakel-hinweis`, `#orakelPrompt`) aus DOM und Quelltext entfernt. Online gegen neuen lokalen Connector (`127.0.0.1:8904`), zwei echte Clients (PC + Handy): 47/47 Prüfungen, 0 Fehler; 3 Würfe nacheinander mit Werfer- und Zuordnungswechsel (Ergebnis nach 2863–3134 ms, Server und beide Clients stimmig), 6 Orakelfragen mit Server-`spruch`, identischer Anzeige bei beiden und 6 verschiedenen Sprüchen. `node --check` grün; `go vet ./...` und `go test ./...` in `spiele/connector` (94,2 s) und `spiele/connector-online` (87,9 s) grün; 32 Sprüche in JS und Go identisch. Screenshots gesichtet. Nicht getestet: physische Android-Geräte, andere Browser, echte Audioausgabe, Live-Instanz zum Testzeitpunkt.


## Gecko Clever · Farbbrücken · 30.12.2026

Chrome mit zwei unabhängigen Profilen am lokalen Connector. Einladung und automatischer Start, acht Runden, 233 zu 237 mit identischer Anzeige und nachgerechneter Wertung. Einzelpartie gegen schweren Bot 227 zu 268, Solo mit gespeichertem Rekord. Geführter Einstieg per Touch, drei abgelegte Würfel nach Gelb 4. Breiten 320, 800 und 1366 ohne horizontalen Überlauf. Go-Tests für Gelb → Blau → Grün, einmalige Einlösung, Restwahl zu viert und doppelte Eingaben bestanden. Keine physischen Geräte.


## Gecko Clever · Vorgedruckte Felder und erster Wurf · 30.12.2026

Chrome/Playwright, Solo, Lernrunde, Bot und Online-Simulation gegen lokalen Server: 35 Prüfungen bestanden, 0 JavaScript-Fehler. Gelb 4×4 wie im Original mit vier bei jedem Start markierten X-Feldern an Positionen 3, 6, 9 und 12; Blau ohne vorgedruckte Kreuze. Vor dem ersten Wurf keine Augenzahlen, keine Würfelwahl, kein Feld und kein „Weiter“; Klick auf „Würfeln“ zeigt Zahlen und gibt Würfel frei. Drei Stile, Solo 10 Runden (143), Bot (204 zu 275), Lernrunde Gelb 4 in Reihe 3, Breiten 320/390/800/1280 ohne Querscrollen. Echte Online-Partie am lokalen Connector mit zwei unabhängigen Chrome-Profilen (1280 × 900, 390 × 844): 8 Runden, 152 zu 270, identischer Endstand, 16 Erststartwürfe, 0 Fehler. Go-Tests für Vorgedruckt, ersten Wurf, Kette und Restwahl in beiden Fassungen grün. Keine physischen Android-Geräte und keine anderen Browser geprüft.


## Gecko Labyrinth · Extrem: Sichtkreis und erkundender Bot · 30.12.2026

Chrome/Playwright gegen lokalen Server, 59 Prüfungen bestanden, 0 JavaScript-Fehler. Pixel-Vollscan in allen drei Stilen: außerhalb 1,56 Kacheln 0 Verletzungen, alles vollständig schwarz; weicher Rand (Helligkeitsbänder 604/600/473/224 klassisch, 730/723/566/270 Mädchen, 724/488/393/204 Buben); Ausgang außerhalb des Sichtkreises schwarz; verlassener Startbereich nach Bewegung vollständig dunkel. Bot Extrem: Ausgang nach 19,0 s erreicht, 7 eigene Räume abseits der Lösung, 59 Wiederbesuche, 0,42 s Orientierungspause, Figur außerhalb des Sichtkreises schwarz, 4 Sichtkreis-Scans ohne Verletzung; erste Ausgangsnähe erst nach 6 eigenen Räumen und 17,4 s. Online mit zwei getrennten Browserseiten (gleicher Seed, 15,27 Kacheln getrennt): jeder Sichtkreis schwarz außerhalb, Mitspielerposition auf beiden Seiten schwarz, eigener Kreis sichtbar. Lokal 2 Spieler: außerhalb beider Kreise schwarz. Leicht/Mittel/Schwer unverändert sichtbar ohne Sichtkreis. Keine physischen Android-Geräte, keine anderen Browser, kein echter Connector-Durchlauf (Server unverändert).

## Gecko Reborn · 30.12.2026

Gecko Reborn in Chrome lokal gestartet, vier Blickrichtungen und Angriff geprüft. Im lokalen Connector zwei getrennte Chrome-Profile (390 × 844 und 1366 × 870), gezielte Einladung, gleicher Seed, gleichzeitiges Laufen und Angreifen. Canvas-Zeichnungen auf beiden Clients für alle vier Richtungen je Figur geprüft. Host blau und Gast rot. Keine JS-Fehler im Koop-Test. Kein physisches Android-Gerät geprüft.

Alle sechs Gebiete in Chrome bei 960 × 680 gestartet und die Startbereiche anhand von Bildschirmaufnahmen visuell geprüft. Die zugehörigen Texturen wurden geladen. Keine JavaScript-Fehler. Keine Leistungsmessung auf älteren Geräten.

Vegetation in sechs Chrome-Ausschnitten mit versetzter Testkamera kontrolliert, 16 Motivtypen erfasst und Deckkraft vor und hinter einem Objekt je Gebiet verglichen. Lokales Koop mit zwei Browserprofilen erneut geprüft. Keine JS-Fehler. Keine Messung auf Android-Hardware.

Gecko Reborn mit Geländeobjekten in Chrome bei 960 × 680 geprüft. Sechs Gebiete mit versetzter Testkamera gesichtet, 16 Motivtypen im Objektplan nachgewiesen und Deckkraft vor und hinter je einem Objekt verglichen. Lokaler Connector-Koop mit zwei Browserprofilen, beiden Rollen und vier Blickrichtungen geprüft. Keine Messung auf Android-Hardware.

Gecko Reborn in lokalem Chrome mit Testkamera und gesetzten Spielzuständen geprüft. 16 Motive in sechs Gebieten erfasst. Acht Brücken und eine Treppe mit bewegeKoerper passiert. Geschlossene Tore, fünf freigegebene Übergänge und Ende der Gebietsliste geprüft. In den ersten beiden Gebieten lag das ursprüngliche Testziel hinter dem Kartenrand. Die Tormitte war erreichbar. Zwei lokale Connector-Clients mit Ritter und Ritterin geprüft. Kein vollständiger Kampagnendurchlauf.

Gecko Reborn im lokalen Chrome geprüft. Alle sechs Gebiete gestartet, je sechs Lagerkollisionen und Bewegung vom Startpunkt kontrolliert. In 960 × 680 und 390 × 844 die Truhe durch Annäherung geöffnet und den Wechsel der Canvas-Bilder protokolliert. Alle fünf Beutearten mit Testdaten dargestellt. 13 Bilder in Talenten und Schmiede geladen. Nach der Kameraanpassung das Startlager erneut gesichtet. Lokaler Connector-Koop mit zwei Browserprofilen und allen vier Richtungen beider Figuren bestanden. Kein physisches Android-Gerät geprüft.

Gecko Reborn lokal mit zwei unabhängigen Chrome-Profilen (390 × 844 und 1366 × 870) über Einladung geprüft. Beide Perspektiven visuell kontrolliert, alle vier Richtungen von Ritter und Ritterin im Canvas erfasst. Drache und Einhorn mit persönlichen Stilen, zwei Zauberer mit Farbvariation. Für den Test den Gast gezielt kampfunfähig gesetzt und das erste Tor freigegeben. Wiederbelebung, Übergang zur Glutschlucht und Bewegung nach kurzer Offline-Schaltung des Gastprofils bestanden. Die erste Prüfung ergab HTTP 409 beim Wechsel, die Nachprüfung mit getrennten Seeds bestand. Go-Prüfsperre in beiden Ablagen bestanden. Kein physisches Android-Gerät und kein kompletter Browser-Neustart geprüft.

30.12.2026 – Gecko Reborn in Chrome lokal geprüft. Sichtproben in sechs Gebieten, 18 Gegnertypen und sechs Bosse in drei Stilen mit vorbereiteten Testzuständen. Lager bei 390 × 844 und 960 × 680, Blickrichtungen, Hindernisse und Tonaufrufe geprüft. Zwei Connector-Clients mit Einladung, Bewegung, Angriffen, Wiederbelebung, Gebietswechsel und kurzer Netzunterbrechung geprüft. Kein physisches Android-Gerät und kein vollständiger Kampagnendurchlauf.

## Mahjong & 3D-Würfel-Mahjong · Grafiken vollständig vorgeladen · 30.12.2026

Chrome/Playwright gegen lokalen Server, leerer Browsercache und bei langsamer Verbindung 250 ms Latenz / 300 KB/s Download: 103 Prüfungen bestanden, 0 JavaScript- und Konsolenfehler. Mahjong Klassisch Desktop, Mädchen Handy (Touch) und Buben Handy: 72 Motive und 6 Alterungstexturen vor dem Start geladen und dekodiert, dezente Ladeanzeige sichtbar, Startknopf bis dahin gesperrt, Spielfeld verborgen; nach dem Start alle 144 Steinbilder sofort vollständig sichtbar, keine Bildanfrage nach dem Start, weitere Runde ohne neue Bildanfrage und ohne Wartezeit, freies Paar weiterhin abräumbar. 3D-Würfel-Mahjong Klassisch Desktop, Mädchen Handy (langsam) und Buben Handy: alle 50 Motive des gewählten Stils vor dem WebGL-Atlas dekodiert, dezente Ladeanzeige, Start erst nach fertigem Atlas, sofortige WebGL-Zeichnung, keine Bildanfrage nach dem Start oder bei neuer Runde; Stilwechsel Klassisch→Buben mit 50 neuen Motiven, Rückwechsel Klassisch aus dem Bildcache ohne neue Anfrage in 5 ms. Screenshots der Ladeanzeigen gesichtet. Keine physischen Handys/Android-Geräte, keine anderen Browser als Chromium, keine echte mobile Funkverbindung und keine Verbindung unter 300 KB/s geprüft.


## Gecko Labyrinth · Sichtkreis zurück auf 4,4 Kacheln · 30.12.2026

`SICHT_RADIUS` im Extremmodus von 1,5 auf 4,4 Gangbreiten (früherer Wert), `SICHT_KERN` von 0,66 auf 0,46 und weicher Rand wie zuvor; außerhalb bleibt alles vollständig schwarz. Chrome/Playwright gegen lokalen Server, 12 Prüfungen bestanden, 0 JavaScript-Fehler: Klassisch, Mädchen und Buben bei 1280×800 und 390×844 (Klassisch auch 320×568) ohne Pixel außerhalb von 4,4 Kacheln + 1,5 px (Kantenglättung ≤ 0,55 px); sichtbarer Bereich jenseits 1,55 Kacheln 5.995–31.505 Pixel je Auflösung; lokal zu zweit 0 Verletzungen; online zwei getrennte Browserseiten mit gleichem Seed, 2,96–3,23 Kacheln auseinander, jeder Client mit eigenem Kreis und 0 Verletzungen; Bot Extrem bewegt sich ohne Fehler. Screenshots gesichtet. Keine physischen Geräte, keine anderen Browser als Chromium, kein echter Connector-Durchlauf.

## Gecko Labyrinth · Maus- und Touchsteuerung über das ganze Spielfeld · 30.12.2026

Richtung wird relativ zur eigenen Figur in vier Sektoren bestimmt (längere Achse entscheidet), auch bei weit entfernten Klicks und im schwarzen Nebel; Gedrückthalten läuft bis Loslassen oder Wand, Verschieben wechselt die Richtung sofort. Gilt für PC/Handy, Einzelspieler/lokal/Online und alle drei Stile; Tastatur und Steuerkreuz unverändert. Chrome/Playwright gegen lokalen Server: 47 Prüfungen bestanden, 0 JavaScript-Fehler. PC 1280×800: acht schräge Sektoren 1,26–1,33 Kacheln, Ränder und Ecken im Nebel (`[0,0,0,255]`), Wand stoppt nach 0,28 Kacheln ohne Wandzelle, Gedrückthalten 4,27 Kacheln bis Wand stabil, Figur-Ursprung 45 px neben Feldmitte bestätigt, Tastatur unverändert. Handy 390×844 Touch: Rechts-Klick und sofortiger Wechsel nach oben auf Verschieben (0,35 dann 1,12 Kacheln), Ecken/Ränder/Schräg im Nebel, Wand blockiert, Figur-Ursprung 21,6 px, Steuerkreuz unverändert. Online zwei Browserseiten, Maus (Klassisch) und Touch (Buben), gleicher Seed: eigene Spieler bewegt (1,33/1,54 Kacheln), Wand blockierte; lokal zu zweit steuerte Maus Spieler 1. Screenshots gesichtet. Keine physischen Geräte, keine anderen Browser als Chromium, kein echter Connector-Durchlauf.

30.12.2026 – Gecko Reborn in Chrome am lokalen Connector geprüft. Sichtkontrolle aller sechs Lager und fünf Torwechsel mit gezielt ausgelösten Bossniederlagen. Talent- und Schmiedekauf, Neustart nach Sieg und Niederlage, Verlassen, Neuladen und erneutes Öffnen mit 80 LP und ohne Fortschritt bestanden. Zwei getrennte Browserclients mit alten Testspielständen starteten ohne deren Werte oder Begleiter. Einladung, Bewegung, Wiederbelebung, Gebietswechsel und kurze Netzunterbrechung geprüft. Kein vollständiger manueller Kampagnendurchlauf.

30.12.2026 – Gecko Labyrinth: Gegnerische Laufspur ausserhalb des Sichtkreises und in dunklen Bereichen sichtbar (Bot, lokal zu zweit, Online-Mehrspieler, alle drei Grafikstile), Figur weiter nur im eigenen Sichtkreis, Nebel und verdeckte Waende unveraendert. Online liefert der Connector die Spur je Spieler mit (hoechstens 1500 Punkte, Anfragegrenze 64 KB). Geprueft mit Playwright/Chromium: Bot Extrem in drei Stilen 231/229/298 Spurtreffer ausserhalb, 0 helle Figurtreffer im Figurbereich, alte Treffer 10/10, 9/9, 12/12 erhalten; lokal zu zweit 236 blaue Treffer ausserhalb beider Kreise; Online-Simulation drei Stile 494 violette Treffer ausserhalb, 98/135/93 Figurtreffer innen nach Rueckkehr; Go-Routentest fuer Spurweitergabe, Verwerfen ungueltiger Werte und Begrenzung auf 1500 Punkte bestanden. Kein echter Connector-Durchlauf im Browser, keine physischen Geraete.
## Zehntausend · Bot-Schwierigkeitsstufen Leicht, Normal und Schwer · 30.12.2026

Startseite zeigt unter „Spielart“ nur bei „Gegen Bots“ die kompakte Auswahl Leicht/Normal/Schwer (Standard Normal, `localStorage` `tg-zehntausend-stufe`; API-Feld `stufe`; beim Fortsetzen erhalten). Neue gemeinsame Bot-Datei `zehntausend-bot.js`: Leicht mit Zufallsauswahl und frühem Sichern, Normal mit bester Sofortauswahl und punktestandsbezogenem Risiko, Schwer mit exakten Erwartungswerten und Gewinnchancen-Rennmodell (Zugmittel 499,80, Streuung 459,27); echte Würfel für alle, keine Manipulation. 44.000 simulierte Partien in Node: Normal schlägt Leicht in 10.000 Partien mit 77,37 % zu 22,63 % (Ø 9.900,8 zu 7.923,5), Schwer schlägt Normal in 10.000 Partien mit 73,39 % zu 26,61 % (Ø 9.690,0 zu 8.114,8), Schwer schlägt Leicht mit 90,98 % zu 9,02 %; Dreiertisch Leicht/Normal/Schwer 69,39 / 25,27 / 5,34 %; bei Ziel 5.000 Schwer 69,30 %, bei Ziel 15.000 77,00 % gegen Normal; Schwer verlor in 10.000 Partien durch 60.300 Fehlwürfe 13.100.750 Zugpunkte. Playwright/Chromium lokal: drei vollständige Bot-Partien, Persistenz, API, Fortsetzen, Mobilansicht 390×844 ohne Überlauf, keine Skriptfehler (nur vorbestehender favicon.ico-404). Connector 127.0.0.1:8790: Rahmen über „Am Gerät spielen“, Schwierigkeit wählbar und persistent, Bot-Partie mit Schwer gewonnen (10.400:3.050). Regeln, Grafik und übrige Bedienung unverändert.


30.12.2026 – Klangprüfung mit lokalem Connector und Chrome. Alle 228 Hörproben dekodiert. Alle 126 neuen WAVs bis zum Ende abgespielt und per Web Audio Signal nachgewiesen. Keine geclippten Samples. Desktop und Touch-Emulation mit 360 × 740 für A/B, Mau-Mau-Kartensound, Kniffel-Würfel, Mahjong und Reborn. Zwei Schüsse mit Varianten in Gecko Shooter. Reborn-Koop über Einladung mit zwei Browserprofilen, Schläge und Magie auf beiden Clients geprüft. Keine subjektive Hörprüfung an physischen Geräten.

## Zehntausend · Festes Layout für Schaltflächen und Meldungen · 30.12.2026

Schaltflächen „Weiterwürfeln“ und „Punkte sichern“ bleiben bei jeder Meldung an fester Position. Meldungsbereich `.hinweis` mit fest reservierter Höhe (2 Zeilen PC/Tablet quer, 3 Zeilen Tablet hoch und 365–535 px Handy, 4 Zeilen bis 364 px, kurzes Querformat 2 bzw. bis 540 px Breite 3 Zeilen), Fehlwurf-Zeile `.risiko` und Statuszeile `.stand-zeile` mit fester einzeiliger Höhe, Schaltflächen mit fester Höhe in aktiviert/deaktiviert. Kurzes Querformat: Schaltflächen in eigener Grid-Zeile, Meldung darunter über die ganze Breite; vorher verschob eine lange Meldung die Schaltflächen um bis zu 24,3 px, die Fehlwurf-Zeile um 3,6 bzw. 6 px. Geprüft mit Playwright/Chromium: 15 Größen ohne Positionsabweichung (0 px) bei leerer, kurzer, langer und mittlerer Meldung; echte Partien auf 11 Größen (700–1200 Proben je Größe) ohne Überdeckung oder Textüberlauf; Schaltflächen-Höhen aktiviert/deaktiviert unverändert (PC 62 px, Tablet 64 px, Handy 390: 50,6/63,3 px, 360: 44/56 px, 320: 48/48 px, Querformat 44/44 px), „Punkte sichern (10.000)“ passt bis 280 px Breite. Eigenständiges Spiel mit Bot-Stufen Leicht/Normal/Schwer (Standard Normal, Schwer nach Neuladen persistent, Bot-Partie auf 4 Größen) und lokaler Connector 127.0.0.1:8790 auf 7 Größen (Rahmen 870×749 PC, 696×706 bei 1024×768, 844×337 quer; Normal vorgewählt, Schwer startet Bot-Partie) ohne Positionsfehler, Überdeckung oder Scrollen; Bildschirmfotos von Tablet quer/hoch, Handy und Querformat gesichtet. Regeln, Würfel, Grafik und Bot-Logik unverändert.

## Würfelspiele: Festes Layout für Schaltflächen und Meldungen · 30.12.2026

**Anlass.** Die 15 übrigen Spiele der Kategorie „Würfelspiele“ wurden auf springende Schaltflächen durch Meldungen geprüft: die acht Rahmen-Spiele (`der-turm`, `eins-bis-sechzehn`, `fenster`, `rentmeister`, `streichhoelzer`, `teure-sieben`, `unter-oder-ueber`, `wuerfelpoker`) sowie `chicago`, `shipcrew`, `maexchen`, `kniffel`, `pig`, `ferkelspiel` und `geckoclever`.

**Ursachen und Änderungen.**
- Gemeinsame Rahmen-Spiele: `#tg-ergebnis` („Jetzt ist … dran.“) wurde vor `.tasten` eingefügt und verschob die Knöpfe um 69,6–91,2 px; `.hinweis` hatte wechselnde Höhe. Jetzt hat `.hinweis-zone` feste Höhe (59 px basis, 68,3 px Tablet/Touch, 100,3 px Hochformat 701–720, 84,5 px bis 560, 104 px bis 430); `#tg-ergebnis` liegt absolut darin (max. 520 px, `overflow:auto`). Außerdem werden lange Spielernamen in `.spieler .name` einzeilig gekürzt und „am Zug“ bleibt einzeilig (vorher +13,5 px bei „Hannelore“ auf 390 px). Cache-Version `stil.css`/`rahmen.js`: `?v=2.0.8`.
- Chicago: `.seite` oben verankert, `.stand-zeile` einzeilig mit Ellipsis (vorher 22,4–58 px), `.wertformel` Ellipsis, `.hinweis` fest 2,8em. Knöpfe lagen vorher bei y 463,3–504,8 (Spanne 41,5 px).
- Shipcrew: `.zeile-oben` fest 30 px einzeilig, `.dran` Ellipsis, `.becher-titel` fest 1,8em, `.hinweis` fest 2,9em, `.stand` `min-height:1.4em` (0,8-px-Schwankung bei 1180×820 beseitigt).
- Mäxchen: `.wurfzone` als fester Würfel-Slot; `#ansageWahl` liegt absolut darin, Würfel werden bei offener Ansage ausgeblendet, kompakte 3-Spalten-Ansage bis 620 px. `.ansageReihe.leer .ansageWert` nutzt dieselbe Schriftgröße wie gefüllt (vorher +7,3 px auf Handys). Cache-Version 2.0.7.
- Kniffel: `.player-meta` reserviert feste 26-px-Zeile für Bot-Stufe/„AM ZUG“, Namen einzeilig mit Ellipsis, aktiver Rand ohne Breitenänderung (Box-Shadow), `#diceTitle` einzeilig mit Ellipsis (vorher +22,4 px durch Kartenhöhe 139→161 px und +30 px durch Titelumbruch bei langen Bot-Namen auf 768 px).
- Ferkelspiel: `.fs-sp-kopf` einzeilig, Namen mit Ellipsis, Badges nicht schrumpfend (vorher +26,5 px auf 390 px bei langem aktivem Bot-Namen).
- PICK und Gecko Clever: keine Sprünge durch Meldungen gefunden; PICKs Blase ist absolut positioniert (Knöpfe stabil ±0,2 px, auf 320×568 1 px). Gecko Clevers Hinweis liegt unter der Aktionszeile; die Aktionszeile bleibt vertikal fest, nur Labelbreiten ändern sich horizontal. Die Optionslisten in Rentmeister, Eins bis Sechzehn und Teure Sieben wechseln mit den Spieloptionen; die Hauptknöpfe und die Meldungszone bleiben fest.

**Geprüft (Playwright/Chromium, echte Klickfolgen, Dokumentkoordinaten).** Gemeinsame Spiele bei 1024×768, 1180×820, 768×1024, 390×844, 360×640, 844×390 und 320×568: 17 Zustände je Spiel, alle Hauptknöpfe dY=0; Meldungszone 68,3/68,3/68,3/104/104/59/104 px; kein Textüberlauf (`hintOver=0`); `#tg-ergebnis` liegt exakt in der Zone (Höhe 68,3/59/104, Text `scrollHeight` = `clientHeight` 66/57/102), kein Überlappen von Knöpfen oder Würfeln. Chicago, Shipcrew, Mäxchen, Kniffel und Ferkelspiel: 19 Zustände je Spiel bei 1024×768, 1180×820, 768×1024, 390×844, 360×640, 844×390, 667×375, 320×568 und 1280×800; alle Knöpfe dY=0 (Rundung max. 0,1–0,2 px). Kniffel zusätzlich mit erzwungenem langem Bot-Namen „Schürzenjäger“ (Knopf y konstant, Titel gekürzt); Ferkelspiel mit erzwungenem langem Namen (Kartenhöhe konstant 72,7/101 px); Mäxchen mit langem Namen und „6-6“ (Reihe konstant 42,1/47 px, Ansage 75–91 px im Slot 87–142 px). PICK bei 667×375 (Handy quer) war in dieser Runde noch eingeengt und wurde danach separat behoben (siehe „PICK · Handy-Querformat“).

**Spiegel und Veröffentlichung.** Die geänderten Dateien und diese Doku liegen bytegleich in `Documents/Homepage` und `Documents/GitHub/Homepage` und wurden am 30.12.2026 mit Commit `07040aa7800490b560f5dd0828502297e9478cef` auf `origin/main` veröffentlicht.

## PICK · Handy-Querformat · 30.12.2026

Bei 667×375 lag die Bühne nur bei 90,1 px Höhe (y 115,9–206); Schwein (180×163,6), Würfel (56) und Knöpfe (53,5, y 232,5–286) wurden beschnitten. Für `(max-width:820px) and (max-height:560px) and (orientation:landscape)` gilt jetzt ein zweispaltiges Spiel-Layout: kompakte Kopfzeile, einzeilige Spielerleiste (39,3 px, auch mit 4 Spielern), Bühne links, Panel rechts; Bühne mit 38 px linkem Innenabstand, damit der feste Ton-Knopf (x 8–42) nicht auf „Würfeln“ liegt. Gemessen 667×375: Bühne 343,9×289,7 px, Schwein 135×122,7 px, Würfel 48×48 px, Knöpfe je 145×42 px bei y 292,5–334,5; `scrollWidth=clientWidth=342`, `scrollHeight=clientHeight=288`, `scrollTop=0`, kein Querscrollen (Dokument 667×375). 568×320: Bühne 291×234,7, Knöpfe je 118,5×42 px bei y 256–298; 740×360: Bühne 383×274,7, Knöpfe je 164,5×42 px bei y 282,5; 480×320: Knöpfe je 95×42 px. Lange Blase („Eine 1 – 100 Punkte weg“) 140,4×24,5 px, Überlappung mit Würfel und Knöpfen 0. 8 Klickzustände je Größe (568×320, 640×360, 667×375, 736×414, 740×360, 812×375, 820×560): Knöpfe dY=0/dX=0, alle Elemente in der Bühne, Ton-Knopf ohne Überlappung; 4 Spieler am Gerät: Leiste bleibt 39,3 px, Knöpfe sichtbar. Regression 844×390, 1024×768, 1180×820, 768×1024, 390×844, 360×640, 320×568, 1280×800: alle Elemente sichtbar, keine Seitenfehler. Sichtprobe per Screenshot 667×375 und 568×320: Schwein, Würfel, beide Knöpfe und Panel vollständig sichtbar, Ton-Knopf frei.

## Bingo – 30.12.2026

Playwright/Chromium: alle drei Stile auf 390×844, 844×390, 768×1024 und 1280×720; jeweils 25 Felder, kein horizontaler Überlauf, Karte vollständig im Sichtbereich. Echtzeit-Intervalle 7499–7500 ms zwischen Ziehungen; Touch-Markieren/Entmarkieren, Verlauf nach 12 Zahlen, Pause/Fortsetzen. Zweispieler-Gewinnrunde mit beschleunigter Uhr, einmaligem Ende-Ereignis, 36 Konfettiteilen und Neustart. Echter lokaler Connector mit drei Browserprofilen: Serverintervalle 7500 ms, gleiche Zahlenfolge, 1021 Sichtbarkeitsproben ohne Fehler, alle drei Markierungen bestätigt. Go TestBingo bestanden; JS-Syntax und SHA-256-Vergleich der 13 Bingo-Dateien bestanden.

## Veröffentlichung Bingo, Würfelspiele und PICK (30.12.2026)

Commit `07040aa7800490b560f5dd0828502297e9478cef` auf `origin/main` (40 Dateien). GitHub Pages und Render liefern alle 13 Bingo-Dateien, `spieldaten.js`, `spiele/sounds/holz-klick.wav` und `spiele/connector/connector.html` mit HTTP 200 und byte-gleich; Render `/api/status` 200 und `/connector` byte-gleich. Drei Bingo-Stile auf Pages und Render bei 1280×800 geprüft: 25 Felder an den Sollpositionen (≤ 1,5 px Abweichung, alle im Kartenrahmen), Kugel 0 px versetzt, Stilbilder 200 (image/webp), kein Querscrollen; Ziehintervall Pages 7502/7505 ms, Render 7503/7488 ms, erste Zahl 7562–7614 ms. Online-Runde auf Render (TG-HALLE, zwei Browser): Startnotiz 7,5 Sekunden, Serverintervalle 4 × 7500 ms, gleiche Zahlenfolge (49, 71, 45), Markierung bestätigt, beide Rahmen mit 25 Feldern an Sollposition.

## Mensch ärgere dich nicht · Figurenklang · 30.12.2026

`spiele/brettspiele/menschaerger/menschaerger.html` spielt bei bestätigten Figurenzügen (eigener Zug und Serverzug/Bot) `holz-klick` (0,48); lokal geprüft: Figur 1 nach Sechs gezogen, Klangaufruf genau einmal, keine Seitenfehler (außer `favicon.ico`).

## Labyrinth Plus · Kugelphysik, 3D-Neigung, Holzoptik · 30.12.2026

`spiele/puzzlespiele/labyrinth/labyrinth.html`: schnellere Kugelphysik mit Teilschritten, 1,55-fache Zeigerneigung, 3D-Kippung (±13°, `--tiefe`), Holzmaserung/Wandkanten/Kugelglanz, `lostpointercapture` und `blur` statt `pointerleave`, `prefers-reduced-motion` schaltet die Neigung ab. Lokal geprüft (1024×768): Level 1 läuft, Leinwand 379 × 526 px, `--tiefe` 1367 px, Transform `perspective(var(--tiefe)) rotateX(0deg) rotateY(0deg)`, kein Querscrollen, keine Seitenfehler (außer `favicon.ico`). Keine ganze Partie durchgespielt.

## 31.12.2026 – Bingo, Kniffel und Touch
Android 14 im AVD tg34, Chrome, 393 und 800 CSS-Pixel Breite. Sechs schnelle
Tipps auf Bingo und Kniffel je Profil, Seitenzoom 1, keine Überbreite. Chat-Eingabe
ohne Versand geprüft. Keine physischen Geräte angeschlossen.
Chromium mit Touch: je Spiel drei Stile und acht Ansichten (320×568, 390×844,
768×1024, 1080×1920 und jeweils gedreht, PC quer 1366×768 statt 1920×1080).
Bingo zusätzlich 24 Vollbildprüfungen. Mit Testuhr drei Bingo-Siege mit
Markieren und Entfernen, Kniffel gegen alle drei Bot-Stufen je 13 Felder beider Spieler.
Lokaler Neubau, zwei Browserprofile: Bingo vier Serverintervalle von 7500 ms,
gleiche Ziehungen und bestätigte Markierung. Kniffel Einladung und 26 Züge,
beide Clients finished, 13+13 Felder. Würfel-Mahjong Zoom 1 → 1,15 → 1,
Browserzoom konstant 1. JS-Syntaxprüfungen für mobil.js, Bingo und Kniffel.

Nachprüfung nach Auslagerung in touch.css: Alle 117 HTML-Ziele aus spiele.html
in Chromium mit 393 px geöffnet. Berechnetes touch-action am Dokument jeweils
manipulation, auch bei Dingbat, Spielkarten und WLAN-Fernbedienung. Android-
Profile erneut mit deaktiviertem Browsercache geprüft. Layout, Vollbild,
lokale Partien und Mahjong-Zoom erneut bestanden. Der Chatknopf war in beiden
Bingo-Online-Profilen im Element rechtsKopf angedockt.


## Bingo · zwei Karten und aufgeräumte Spielansicht · 31.12.2026

Lokal (Chromium/Playwright, Testuhr) alle 18 Kombinationen aus drei Grafikstilen, einer und zwei Karten sowie den Zielen eine Reihe, zwei Reihen und volle Karte durchgespielt: getrennte Markierungen, getrennte Zähler, Ziel je Karte, Sieg auf der richtigen Karte; Zweispieler lokal bestanden. Layout 12 Größen (320×568 bis 1920×1080, Handy/Tablet hoch und quer) ohne Querscrollen und ohne Überlappung; Karten 374×196 bei 390×844 (Zahl 23,9 px), 617×324 bei 768×1024 (39,5 px), 720×372 bei 820×1180 (42 px), nebeneinander 336×180 bei 1024×768 (18,1 px) und 784×396 bei 1920×1080. Startseite mit „ANZAHL DER KARTEN“, Auswahl bleibt gespeichert; entfernte Texte und Container nicht mehr vorhanden. Lokaler Connector 8772: Host 2 Karten, Gast 1 Karte, individuelle Kartenwahl über die Startseite (Server zog nach), gleiche Ziehungen, getrennte Marken `[[63],[9]]` und `[[33]]`, Chatknopf 42×42 bei (338, 5) ohne Überdeckung der Kartenfelder (y 257/456). `go vet` 0, `go test ./...` in beiden Fassungen beider Ablagen grün (Sperre bestanden). Nicht geprüft: physische Geräte, andere Browser als Chromium, Online-Sieg im echten Browser (online nur Ziel „eine Reihe“; Gewinnprüfung mit zwei Karten per Go-Test).

## Gecko Reborn · Spielprinzip, Lager, Ausrüstung und Begleiter · 31.12.2026

Kein Android-Gerät beteiligt; alle Prüfungen mit Chromium/Playwright über den lokalen Server 127.0.0.1:8771 und einen lokalen Connector auf 127.0.0.1:8772.

**Funktion und Speicherung (90/90):** Start, alte Spielstände v1 (`{v:1,glut:123}` → Stufe 3, `erfahrung=123`) und v2 (`{erfahrung:250}` → Stufe 4) bleiben kompatibel; 170 Farm-Iterationen ergaben ca. 26–28 Gold, 52–54 Glut und 8 Kills; Landwirtschaft bis 230–240 Gold und 150–160 Glut mit einem Tod. Solo-Tod führte automatisch ins Lager (475, 900) mit vollen LP und unverändertem Gold, Talenten, Schmiedekünsten, Ausrüstung, Begleitern und Stufen; drei Wiedergeburten mit erhaltenem Fortschritt. Zelt, Schmied und Magier wurden geöffnet und benutzt: Talente, Glücksring, Dornenklinge, Kristallaxt, Moosmantel, Drachenschuppe, Lebenselixier, Runenschriftrolle, Ablegen, Waffen-/Rüstungs-/Gegenstandsverbesserung, Schmiedekünste und Begleiterverbesserungen; Neuladen erhielt Gold, Glut, Erfahrung, Talente, Schmied, Ausrüstung und Begleiter. Freiwillige Rückkehr ins Lager ließ Level, Position und Gegner unverändert; „Weiterkämpfen“ setzte den Kampf fort. Keine JS-Fehler.

**Darstellung und Touch (62/62):** 7 Viewports (PC 1280×800; Tablet hoch 768×1024 und 820×1180; Tablet quer 1024×768; Handy hoch 390×844; Handy quer 844×390 und 667×375), drei Stile (Klassisch, Mädchen, Buben) auf PC und Handy: kein horizontales Überlaufen, Lagerblatt und Sticky-Knöpfe im Bild, 9 Ausrüstungskarten, 4 Begleiterkarten, keine JS-Fehler; Bildschirmfotos gesichtet. Echte Touch-Eingaben (390×844): Zelt sofort geöffnet, ferner Schmied per Antippen angelaufen und automatisch geöffnet, Magier geöffnet, danach jeweils zurück im Level. Korrigiert wurden dabei die kurze Querformat-Bühne (`min-height:0` bei 667×375) und 2-spaltige Ausrüstungskarten bis 820 px.

**Online-Koop (22/22):** Lokaler Connector (`go build` → `test-connector.exe`, danach gelöscht), Host 1280×800 und Gast 390×844 mit Touch. Gleicher Raum/Runde/Seed; Host behielt Kristallaxt+1, Moosmantel+1, Glücksring+1, Save-Leben 132 und Buffer; Gast brachte eigene Talente (Angriff 2, Verteidigung 1, Beute 1), Heiler und max. 96 LP mit; Host führte den Gast mit dessen Talenten und Heiler aus; Gast sah Hostname, Buffer, Waffe 2 und Rüstung 1. Bewegung: Gast 600→832 px lokal, Host-Partner 600→840 px; Gast-Spezial erschien auf dem Host (`spezialCd` 8,91). Spielstände blieben unverändert (Gold 420 bzw. 77, `laeufe` 3); keine automatische Solo-Wiedergeburt online; keine JS-Fehler.

**Nicht geprüft:** physische Android-Geräte, andere Browser als Chromium, vollständiger Online-Durchlauf bis zum Ergebnisblatt.

**Spiegel und Veröffentlichung:** Commit `9eec57caecc9abb7c7df6585170d03a706143e3a` auf `origin/main`; Pages und Render liefern Gecko-Reborn-HTML, CSS, `js/spiel.js` und README bytegleich (HTTP 200), Render `/api/status` 200 und `/connector` bytegleich. Live in Chromium auf beiden Seiten 32/32 Prüfpunkte (Fassung 3, Käufe in Zelt/Schmied/Magier, Neuladen erhält Gold 110/Glut 160/Drachenschuppe+1/Leben 3/Buffer 2, Pause → Ins Lager → Weiterkämpfen ohne Positionsänderung, Handy 390×844 ohne Überlauf, keine JS-Fehler).

## 31.12.2026 – Mahjong und responsive Spielansichten

Vergleich der gesicherten Mahjong-Dateien mit dem neuen Stand am lokalen Connector.
Chrome auf Android 14 im Emulator tg34 in Tablet-Konfiguration und Chromium mit
vierfacher CPU-Drosselung. Browsercache deaktiviert. Je ein Lauf pro Profil und
Schwierigkeit. Gemeinsame Stylesheets in beiden Messungen gleich. Kein Test auf
physischer Hardware. Die Zeit bis zum Brett enthält den Seitenaufruf und zwei
Animationsframes. 60 Zoomschritte und 16 kombinierte Farb-, Form- und
Zustandswechsel. Zeit bis zum nächsten Animationsframe als Mittel und P95,
keine GPU-Zeit. TaskDuration misst die belegte Hauptthreadzeit während der
Interaktionen, keine geräteweite CPU-Auslastung. JS-Heap nach Garbage Collection.
RGBA ist eine Schätzung aus den Abmessungen eindeutiger Bilder im JS-Vorrat
bei vier Byte je Pixel. Keine Aussage über den gesamten Prozessspeicher,
CSS-Texturen, komprimierte Blobs oder GPU-Speicher.

| Profil | Stufe | Stand | decode-Aufrufe | RGBA MiB | Heap MiB | Brett ms | Zoom Ø/P95 ms | Wechsel Ø/P95 ms | Hauptthread ms |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| android | leicht | vorher | 294 | 9.41 | 4.01 | 1838 | 17.8/18.3 | 94.7/171.6 | 1144 |
| android | leicht | nachher | 72 | 7.03 | 4.00 | 2371 | 17.5/19.5 | 73.2/107.3 | 1187 |
| android | schwer | vorher | 294 | 9.41 | 4.01 | 1903 | 17.3/18.4 | 91.7/181.1 | 1086 |
| android | schwer | nachher | 36 | 3.52 | 3.99 | 1563 | 16.7/18.2 | 64.7/88.6 | 1127 |
| cpu | leicht | vorher | 294 | 9.41 | 4.19 | 741 | 16.7/18.3 | 126.9/185.9 | 2373 |
| cpu | leicht | nachher | 72 | 7.03 | 4.20 | 843 | 16.7/18.2 | 126.2/180.2 | 2288 |
| cpu | schwer | vorher | 294 | 9.41 | 4.19 | 1018 | 16.7/18.4 | 137.5/219.9 | 2566 |
| cpu | schwer | nachher | 36 | 3.52 | 4.19 | 955 | 16.7/17.8 | 125.0/178.0 | 2230 |

Der alte Pool hielt vier Bildobjekte je Motiv und sechs Alterungstexturen.
Browser können Pixeldaten intern teilen. Eine Vervierfachung des RAM-Verbrauchs
ist nicht belegt. Ein Zwischenstand mit direkten CSS-URLs erzeugte auf Android
bei abgeschaltetem Cache 147 Motivabrufe einschließlich Startdekoration.
Mit Objekt-URLs waren es 36 bzw. 72. Die mittleren Wechselzeiten auf Android
sanken. Der Kaltstart in Leicht und die Hauptthreadzeiten auf Android lagen
im Vergleichslauf höher. Der Zoom-Mittelwert änderte sich nur geringfügig.

Drei Partien mit je 72 Paaren gewonnen, leerer Cache nach Sieg und Abbruch.
Drei Durchläufe mit je 96 Kombinationen aus Stil, Hintergrund, Form und Zustand
ohne neue Motivdekodierung. Würfel-Mahjong vier Stilwahlen mit jeweils acht
Zoomzyklen, nur ein Stil im Cache. Gecko Reborn und Verrücktes Labyrinth
verwenden eigene Lader, kein Vierfachpool. Letzteres lädt weiterhin alle
Schätze und Ritter. Diese beiden Lader wurden nur im Quellcode untersucht.

Katalogprüfung in Chromium mit Touch, 118 Ziele inklusive Connector, sechs Größen
und drei Stilanforderungen, soweit unterstützt. 2124 Startproben, 1926 Proben
nach Startversuch und 288 Menüproben. Kein horizontaler Seitenüberlauf über
zwei Pixel. Vollbildprüfung bei 107 Zielen inklusive Nachtest Durst und VoigtZone.
Ergänzende isolierte Layoutproben an vorhandenen Auswahl- und Ergebniscontainern
(59 bzw. 20 Seiten) durch Sichtbarmachen im Testbrowser. Das ersetzt keine
vollständigen Spielverläufe. Dynamische Dialoge, alle Ergebnisvarianten,
Überlappungen und sämtliche Spielzustände der Sammlung sind nicht lückenlos belegt.
1×1-Rennen separat mit vier Spielarten, drei Stilen und acht Größen einschließlich
Auswahl und aufgerufener Ergebnisansicht. Im Connector zusätzlich 1×1, Mahjong
und Würfel-Mahjong in sechs Größen und drei Stilen. Gecko Wars und Gecko Shooter
nach Korrektur der Beschriftungen bei 800, 900, 1100 und 1366 Pixeln geprüft.

Zusätzlich 2394 Desktop-Proben mit Mausbedienung einschließlich 225 Anzeigen
der gemeinsamen Ergebnismeldung auf 25 Seiten. Nachprüfung der Arcade-Texte
bei 800, 900, 929, 1100 und 1366 Pixeln ohne gemessenen Breitenüberlauf.
Der SOS-Treffer betrifft die absichtlich überstehende gestreifte Dekoration.
Mahjong mit simuliertem Bildfehler und erneutem Start, Einstellungen während
des Ladens bedienbar, anschließend 144 Steine. Android mit acht Zwei-Finger-
Gesten, unverändert 36 Motivabrufe. Erster Test mit schnellen Tipps auf
Steinmitten zeigte einen Fehlgriff, zwei Wiederholungen mit geprüften sichtbaren
Trefferpunkten ergaben jeweils zehn richtige Paare ohne Fehlgriff.

## 31.12.2026 – Gecko Reborn und Kniffel im lokalen Chromium

Playwright mit simulierten Touch-Eingaben und Maus, keine physischen Geräte.
Gecko Reborn mit Testzugriff im Browser auf die Spielsimulation. 512 Fälle
für die Übernahme aus Fassung 3 inklusive erneutem Speichern und Laden.
Beide Reihen bis Rang 9, Wiedergeburt mit Begleiter, Beutefund.
6 Gebiete × 3 Stile × 390×844, 820×1180, 1180×820 und 1440×900.
Bossangriff mit Warnung, Ortsmenü, Torwechsel nach ausgelöstem Bossende
und abschließender Siegtimer in 72 Durchläufen. Sichtkontrolle aller sechs
Arenen und Orte. Keine durchgehend manuell gespielte Kampagne.
Kniffel mit allen Stilen auf diesen vier Formaten sowie 740×360.
15 Durchläufe mit Wurf und Kontrolle beider Ansichten, identischen Maßen
je Format, transparenten Ecken und ohne horizontalen Seitenüberlauf.
Freistellungen vor Einbau auf hellem und dunklem Grund angesehen.
Unveränderte Browserausführung ohne Testzugriff zusätzlich für Start,
Bewegung und Angriffseingabe in Gecko Reborn sowie Wurf und Punkteeintrag
in Kniffel. Keine neue vollständige Online-Partie in diesem Testlauf.

## 31.12.2026 – Zehntausend im lokalen Chromium und mit echtem Connector

Playwright/Chromium, keine physischen Geräte. Lokal 61/61 Prüfpunkte:
Start, drei Stile, Regelblatt, Markieren, sofortige Wertung, Risikozeile,
Weiterwürfeln, Sichern, Pech, heiße Würfel, Neuladen mit Fortsetzen,
Spielende mit Revanche, Pause und Knopfpositionen in sechs Viewports ohne
Abweichung. Bots 41/41 Prüfpunkte, darunter 25.000 Zufallslagen und 300
Partien bis 10.000. Optik: 90 Bildschirmfotos (10 Viewports × 3 Stile),
0 Fehler, kein horizontales Überlaufen, Textkontraste über 8,6:1 auf
dunklen Flächen. Online mit echtem Connector und zwei getrennten
Browserclients 193/193 Prüfpunkte: vollständige Partie bis 10.000 (51 Züge,
21 Fehlwürfe, 2 heiße Würfel, Anna gewinnt 10.350 : 7.300), Synchronisierung
in 449 ms, Pech-Meldung und Sperre bei beiden Clients, Spielende und
Rangliste bei beiden Clients, Neuladen mit gleichem Endstand, kein lokaler
Speicherstand, keine JS- oder HTTP-Fehler. Kein physisches Handy oder Tablet
und kein anderer Browser als Chromium geprüft. Veröffentlichung: Trockenlauf
mit Sperre, `go vet`, drei Builds je Ablage und Go-Tests in beiden Fassungen
beider Ablagen bestanden; Commit `10f1118` auf `origin/main`. GitHub Pages und
Render liefern alle 25 geprüften Spieldateien bytegleich, Render `/api/status`
200 und `/connector` bytegleich; Chromium auf Pages lud die Seite (HTTP 200),
zeigte 6 Würfel und die Pech-Karte ohne JS- oder HTTP-Fehler.

## 31.12.2026 – Spielübersicht im Connector kompakter

Playwright/Chromium, keine physischen Geräte. Geprüft wurde die Spieleübersicht
des Connectors (`#uebersicht`) gegen einen lokalen Connector (Port 8796,
Test-EXE danach entfernt) im Vergleich zur Live-Fassung auf Render in fünf
Größen: PC 1280×800, Handy 390×844 und 320×640, Tablet hoch 820×1180 und
Tablet quer 1180×820 mit Touch. In allen Größen 0 Beschreibungsabsätze
(vorher 112), 112 Karten, 206 gleich beschriftete Modusknöpfe, 7 Kategorien
mit gleichen Namen und Zahlen, 6 Favoriten mit geladenen Bildern, 0
Überläufe, 0 JavaScript- und 0 HTTP-Fehler. Spielnamen 15 px/700 an PC und
Handy (vorher 12,5 px/600), Tablet 24 px/700 (vorher 20 px/600). Mittlere
Kartenhöhe PC 103 px statt 163 px, Handy 390 110 statt 160 px, Handy 320
105 statt 136 px, Tablet hoch 157 statt 251 px, Tablet quer 157 statt 257 px;
vollständig sichtbare Karten PC 21 statt 15, Handy 390 6 statt 4, Handy 320
3 statt 2, Tablet je 6 statt 3. Bildschirmfotos gesichtet. Kein physisches
Gerät und kein anderer Browser als Chromium geprüft. Veröffentlichung: Trockenlauf mit Sperre bestanden (Go-Tests Homepage 68,0 s/74,2 s,
GitHub 75,1 s/69,1 s, Spiegel 3.444 Dateien byte-gleich); Commit `5cb10a6` auf
`origin/main`. GitHub Pages liefert die vier geänderten Dateien bytegleich, Render
`/connector` und `/api/status` 200; Render-Chromium-Prüfung: 112 Karten, 0
Beschreibungen, 206 Knöpfe, 6 Favoriten, 21/6/6 sichtbare Karten (PC/Handy/Tablet),
0 Überläufe, 0 JS- und 0 HTTP-Fehler.

## Connector und gemeinsame Stilwahl · 31.12.2026

- Stilwahl zentral in `spiele/stil.js` für Connector und alle Spielstartseiten; drei Knöpfe zeigen unabhängig von der aktiven Wahl ihre eigene Welt (Klassisch Dunkelgrün/Gold, Mädchen Rosa-Lila/Perlmutt, Buben Metall/Rot), Auswahl mit Ring und Häkchen. Seiteneigene Umfärbungen in 9 Dateien entfernt.
- Connector: neue Paletten und Knopfmaterialien (--c-knopf-*), Weltdetails an Kopfleiste, Bereichen, Karten und Favoriten; Übersicht flacher, Namen 15 px/700 mittig (Tablet 24 px/700), linke Kartenmarke in Weltfarbe statt Grün; beide Spielknöpfe erhalten, 6 Favoriten mit Bildern.
- Geprüft lokal (Chromium): Connector 15 Läufe (PC 1280×800, Handy 390/320, Tablet hoch/quer × 3 Stile) mit je 112 Karten, 206 Knöpfen, 0 Beschreibungen, 0 JS-/HTTP-Fehlern, keinem Überlauf; mittlere Kartenhöhe 79,4 px PC / 93,3 px Handy 390 / 99,9 px Handy 320 / 131,8 px Tablet. Stilwahl auf 46 Startseiten bei 1280×800: alle sichtbar, drei Welten, Auswahl eindeutig, eigene Farben stabil, 0 Fehler; Stichprobe 320/390/820 auf 5 Seiten ohne Überlauf. Bildschirmfotos gesichtet.
- Veröffentlicht am 31.12.2026 mit Commit `ec13ab4e` (Sperre bestanden: Tests 110,2 / 79,7 / 92,3 / 87,8 s, Spiegel 3444 Dateien byte-gleich). Live: Pages und Render bytegleich für `stil.js`, `design.css`, beide `connector.html`, Stichproben-Spielseiten und beide Doku-Dateien; Render `/api/status` 200. Render-Chromium 9 Läufe (PC/Handy/Tablet × 3 Stile): 112 Karten, 206 Knöpfe, 6 Favoriten mit Bildern, Stilknöpfe 118×42 / 111×42 / 254×42, Kartenhöhe 79,4 / 93,3 / 131,8 px, kein Überlauf, 0 Fehler; Stilwahl auf der Kniffel-Startseite live auf Pages und Render mit drei Welten und eindeutiger Auswahl.

- Gecko Reborn (Startfehler, 01.01.2027): Ursache waren zwei Fehler im Kartenrenderer (`js/grafik.js`, `js/spiel.js`). Ein abgelehntes `decode()` ließ `bereiteBoden` dauerhaft gesperrt und das Gebiet für immer auf der grünen Ersatzfläche `#538338`; eine Ausnahme in `baeueHintergrund` (fehlender 2D-Kontext des Weltcanvas, `createPattern` null, fehlendes `DOMMatrix`/`setTransform`, fehlendes Bild) beendete die rAF-Schleife und ließ das Canvas auf der grünen Grundfüllung stehen. Nachgestellt: 1 Farbe `rgb(46,91,61)` mit eingefrorenem Tick bzw. dauerhaft 3064 statt rund 8000 Farben. Behoben durch Bild-Wiederholung (`ladeBild`, bis 5×), erneutes `bereiteBoden` nach 0,8–5 s, null-sicheren `musterFuer`/`landschaft`/`naturPfad`/`lagerBoden`, Kontextprüfung und Fehlerdrosselung in `baeueHintergrund`, Ausnahmeschutz der Bildschleife sowie `Object.prototype.hasOwnProperty.call` statt `Object.hasOwn` (alte WebViews). Keine Änderung an Mechanik, Grafik, Bedienung oder Speicherformat.
- Geprüft (Playwright, Chromium 1280×800/820×1180/390×844 sowie Firefox und WebKit je drei Stile × drei Formate): 6913–10715 Farben, 0 Fehler; drei Stile × sechs Gebiete × PC/Handy mit echtem Torwechsel 5307–10767 Farben; Lager mit Käufen, Pause→Lager, Sieg→„Neuer Lauf“ 8199–10328 Farben; alte Spielstände v1–v4/kaputt/groß/altstruktur 7779–8282; Connector-Rahmen „Einzelspieler“ 6084 Farben. Nachgestellte Fehlerpfade heilen (Netzabbruch, abgelehntes `decode`, `createPattern` null, fehlender Kontext, fehlendes `DOMMatrix`) oder laufen ohne Absturz weiter (dauerhaft kein Weltkontext: 2383 Farben, Tick läuft). Offen: kein echtes Android-Gerät, kein realer Speicherdruck; der `Object.hasOwn`-Ersatz wurde nicht auf einem alten WebView gemessen.
## Rotlicht Tycoon: Wirtschaftsumbau, Tausch, Arbeitsstatus und Tagebuch · 01.01.2027

- **Sicherung.** Vor den Änderungen angelegt: `sicherung/rotlicht-weiterentwicklung-2027-01-01/` mit Rotlicht-Ordner und beiden Dokumenten im Ausgangsstand.
- **Wirtschaftsumbau.** `charakterHireFehlt` prüft Gebäudestufe (`Stufe − 2`) und festen Bereich; Markt, Einstellen, Anwerbe-Pool und Tausch nutzen dieselbe Prüfung, Altbestände bleiben gültig. Gesperrte Marktkarten mit Grund; bei vollem Haus direkter Tausch (`charakterEinstellenMitTausch`) gegen die schwächste Hauskraft oder „Nur auf die Straße einstellen“. Zimmerkosten ×1,75 bis Zimmer 10, danach ×1,22. Gebäudepreise 150 € / 21.500 € / 300.000 € / 2,5 Mio. € / 25 Mio. € / 250 Mio. € / 3 Mrd. € / 40 Mrd. € / 600 Mrd. € (Faktoren unverändert).
- **Straßenarbeit und Tagebuch.** Laterne und Bahnhofsklo zeigen Status, Countdown und gesperrten Knopf während der Abklingzeit (`arbeitStatusText`/`arbeitGesperrt`, 250 ms). Sichtbarer Kopfknopf „Tagebuch“ öffnet das Archiv, bei offener Chefsache direkt „Entscheidungen“; „!“ bei offener Chefsache, Zahl bei ungelesener Chronik; Chefsache-Toast nennt den Fundort.
- **Geprüft (Node, 01.01.2027).** `node --check` für `rotlicht-kern.js`, `rotlicht-welt.js`, `rotlicht-oberflaeche.js` grün. Simulation `sim8.js` 600 Spielminuten: Gebäude bei 2 / 34 / 70 / 103 / 130 / 185 / 228 / 266 / 357 min (Unterkunft bis Imperium), Ende 47 Charaktere, 13 Zimmer, alle fünf Funktionsräume, 58,2 Mrd. €/h, 16,7 Bio. € Kasse. Alter Spielstand mit hochstufigen/bereichsfremden Kräften im Geschäftshaus ohne Büro: `werte` positiv, Altbestand erhalten, neue Einstellung `bedingung`, Tausch gegen gesperrten Kandidaten abgelehnt.
- **Geprüft (Playwright/Chromium, 1440 × 1000).** Frischer Start: Laterne-Knopf vorher „Sofort · +20,00 € · danach 1:00 min Pause“, nach Klick deaktiviert und „Bereit in 59 s“, nach 2 s „Bereit in 57 s“. Alter Stand `mid.json`: 14 verfügbar · 28 gesperrt, Tausch „Tauschen gegen Mia · 1.520 €“ ersetzte Mia durch Omi. Tagebuch öffnet Chronik; injizierte Chefsache `c01`: „!“ am Knopf, Reiter „Entscheidungen“ mit drei Optionen, nach Wahl `entscheidung: null`. 0 Seiten-/Konsolenfehler.
- **Geprüft (Mobil 390 × 844).** Kopf ohne Überlauf (`scrollWidth` 390; Tagebuch 214–317 px, Orte 322–372 px), Markt 9 Karten/16 Knöpfe vollständig im Bild, `docScrollWidth` 390; Bildschirmfotos gesichtet. **Offen:** kein kompletter menschlicher Durchlauf aller Gebäude, kein echtes Android-Gerät, Filme/Schwarzmarkt im Spätspiel nicht im Browser durchgespielt. **Spiegel:** Dateien und Doku bytegleich in beiden Ablagen; kein Commit, keine Veröffentlichung.

## Rotlicht Tycoon: Gästeabend, Charakterprofile und komprimiertes Spätspiel · 01.01.2027

- **Sicherung.** `sicherung/rotlicht-weiterentwicklung-2027-01-01-pass2/` mit Rotlicht-Ordner und beiden Dokumenten im Ausgangsstand.
- **Gästeabend.** Neuer goldener Aktionsknopf in der Welt (ohne neues Menü): 15 vorhandene `BESUCHER` als Gäste, acht Wunschtypen, Raumzuordnung, Produktwunsch aus Laden/Schwarzmarkt, 47 Personen mit festen `CHARAKTER_TAGS`, jede Person einmal pro Abend, Dreh blockiert, Qualitäten Laufkunde/Gast/VIP, Macken- und Beziehungseffekte; 3–6 Gäste je nach Gastraum/Hotel/Stufe/Flag; 18 s Pause zwischen Abenden mit Live-Beschriftung; „Perfekter Abend“ +1 Ruf; Panel mit „Passt“/„Zur Not“-Knöpfen und Auswertung. Neue Kern-APIs: `abendAktion`, `abendStarten`, `abendBedienen`, `abendVerstreichen`, `abendInfo`, `abendSauber`, `charakterTags`, `paarBoni`.
- **Verzahnung.** Beziehungen jetzt wirksam (+1 %/+1,5 % Einnahmen, im selben Abend +12 %/−28 %), Hausräume mit Effekten im Raumdialog, Filme ≥ 55 senken VIP-Schwelle, Entscheidungs-Flags dauerhaft in `welt.flags` (Flatrate, Nachbar, Doku, Kultur/Rotlicht, Stiftung, Broschüre) und im Folgetext genannt, Straßenarbeit 20 s/30 s statt 60 s.
- **Spätspiel.** Acht Top-Charaktere komprimiert (2,1 Mio.–1,4 Mrd. → 620.000–42 Mio. €/h), Stundenhotel 2 Mrd., Luxushotel 12 Mrd., Luxusimperium 80 Mrd., Ausstattung ab Stufe 6 deutlich günstiger (u. a. Steueroptimierung 1,2 Bio. statt 320 Brd.). Extreme sinken, das Ansparen nach dem Komplettkauf bleibt als Grenze.
- **Geprüft (Node, 01.01.2027).** `node --check` grün; `test-pass2.js` 22/22 grün; `sim10.js` 480 min (optimaler Bot mit Gästeabend, ohne Filme/Laden/Schwarzmarkt): Unterkunft 0,7 / Geschäftshaus 17,9 / Freudenhaus 33,6 / Etablissement 48,6 / Rotlichtgebäude 63,5 / Luxus-Freudenhaus 87,7 / Stundenhotel 113,0 / Luxushotel 172,0 / Luxusimperium 220,7 min; 5 min 2 Team/138 €/h, 15 min 9/2.197 €/h, 30 min 19/17.114 €/h, 60 min 34/1,36 Mio. €/h, 120 min 43/102 Mio. €/h; Ende 47 Charaktere, 5 Anlagen, 1.438 Abende, Ruf 100, 12 Stammkunden, 2,32 Mrd. €/h, 1,91 Bio. € Kasse (vorher 58,2 Mrd. €/h bzw. 16,7 Bio. €). `test-altstand.js` und `test-tagebuch.js` grün.
- **Geprüft (Playwright/Chromium, 1440 × 1000, 820 × 1180, 390 × 844).** `mid.json`: Gästeabend-Knopf, 3 Gäste, 15 Personal-Knöpfe (9 passend), Roxy bedient Marek +168,50 €, Ergebnis, Laune +0,5; Neuladen behält Runde/Gäste; Pause und nächste Runde; 0 Seiten-/Konsolenfehler. Frischer Start: Laterne „Sofort · +20,00 € · danach 20 s Pause“, danach „Bereit in 19 s“. Mobil 390 × 844: kein Überlauf, Panel 374 px, Bedienung +168,50 €; Tablet 820 × 1180: kein Überlauf; Bildschirmfotos gesichtet. **Offen:** kein menschlicher Komplettdurchlauf, Filme/Schwarzmarkt nicht im Browser durchgespielt, kein echtes Mobilgerät; Spätspiel-Kasse nach Komplettkauf weiterhin hoch. **Spiegel:** Dateien und Doku bytegleich in beiden Ablagen; Veröffentlichung über `veroeffentlichen.py`.


## Prüfbericht-Nachtrag: Doppelwunsch, Abend-Stimmung, Hausprogramm, Kultfilme, Einstieg (01.01.2027)

- **Sicherung.** `sicherung/rotlicht-weiterentwicklung-2027-01-01-pass3/` vor dem Durchgang angelegt.
- **Gästeabend.** VIPs mit Doppelwunsch (`tags`; zweiter Wunsch nur mit gebautem Raum und eingestelltem Paar), Bewertung „passt“ ×1,55 / „passt teilweise“ ×0,85 / „passt nicht“ ×0,60; Abend-Stimmung +12 % je Folgegast bis +36 %, Reset bei Teil-Treffer, Fehlgriff und Vorbeigehen; Anzeige von Stimmung, Doppelwunsch, Stargast und Hausprogramm im Panel; `s.abend.serie` überlebt Speichern/Laden. Neue Kern-APIs: `abendPauseFuer`, `abendStimmung`, `hausProgramm`, `filmKultBonus`, `filmKultAnzahl`, `gastTagListe`, `gastTagNamen`.
- **Hausprogramm.** Stundenhotel Zimmerservice (keine 18-s-Pause), Luxushotel Concierge (garantiert mindestens ein VIP, bevorzugt mit Doppelwunsch), Luxusimperium Weltempfang (Stargast mit ×1,5 Honorar, Doppelwunsch und +2 Ruf). In Ausbau-Vorschau und Abend-Panel sichtbar.
- **Filme.** Drehzeiten halbiert (90/210/240/300/420 s); Kultfilm-Bonus +3 % Gästeerlös je lizenziertem Archivfilm ab Qualität 60, gedeckelt auf 4 Filme (+12 %).
- **Einstieg/Hauptbildschirm.** Aktionsleiste und Leitfaden direkt unter der Szene sichtbar; Leitfaden-Knopf bedienbar; Leitfaden-Texte für Straßenstart, erstes Zimmer und erstes Teammitglied neu, Fehltext „In Noch kein eigenes Gebäude …“ entfernt; Kopfzeile bricht auf Tablet-Breiten um, ohne dass Geldbetrag und Logo überlappen.
- **Wirtschaft.** GAST_WERT 0,38, Faktoren und Preise unverändert; extreme Kasse nach Komplettkauf bleibt bekannte Grenze.
- **Geprüft (Node, 01.01.2027).** `node --check` grün; `test-pass3.js` 36/36 grün; `test-pass2.js` 22/22 grün; `test-abend.js`, `test-altstand.js`, `test-tagebuch.js`, `test-oberflaeche2.js` ohne Fehler. `sim11.js` 480 min (Bot mit Tag-Abdeckung): 5 min 2 Team/138,55 €/h/7 Abende, 15 min 9/2.294 €/h, 30 min Freudenhaus 24 Team/75.623 €/h, 60 min Etablissement 34/1,33 Mio. €/h, 120 min Stundenhotel 43/102 Mio. €/h, 240 min Luxusimperium 47/2,32 Mrd. €/h, Ende 13.527 Abende/7,59 Bio. € Kasse/2,32 Mrd. €/h; 79.628 Bedienungen, 97,6 % passend, 2,4 % teilweise, 0 Fehlgriffe. `sim10.js` (Bot wie Durchgang 2): 480 min 11,6 Bio. € Kasse, 11.149 Abende.
- **Geprüft (Playwright/Chromium, PC 1440×1000, Tablet 820×1180, Handy 390×844).** `test-ui3.js` 32/32 grün, 0 Fehler: Leitfaden und Aktionsleiste sichtbar, Handarbeit 5,00 € → 25,00 €, Leitfaden-Knopf öffnet Immobilien, drei Leitfaden-Zustände korrekt, Imperium-Gästeabend mit Stargast, Doppelwunsch, Hausprogramm, Teil-Treffer +826,92 €, Runde 2 ohne Pause; kein waagerechtes Scrollen, Kopfzeile ohne Überlappung; Bildschirmfotos `p3b-*.png` gesichtet. **Offen:** kein menschlicher Komplettdurchlauf, Filmdreh/Kultfilm nur per Kern-Test, kein echtes Mobilgerät, Spätspiel-Kasse weiterhin hoch. **Spiegel:** alle fünf Spiel-Dateien und beide Doku-Dateien bytegleich in beiden Ablagen; Veröffentlichung über `veroeffentlichen.py`.

## Durchgang 4: Macken mit Wirkung und Gäste mit Gedächtnis (01.01.2027)

**Geändert.** `rotlicht-kern.js`: Abend-Regeln für Workaholic (2 Gäste), Überstunden (+15 % ab der 2. Bedienung), Eiskalt (VIP +20 %, Laufkunde −15 %), Sparfuchs (+10 % ohne Produktverkauf), Philosoph (+1 Stammpunkt); Gunst-Karte `abendGunst` (0–3, +10 % je Stufe nur bei voller Passung), Helfer `abendGunstWert`, `abendGunstSauber`, `eigAbendText`; `abendInfo` mit `eig`, `eigName`, `eigAbend`, `maxEinsatz` und `gunst`; Speichern/Laden/Altstand bereinigt. `rotlicht-welt.js`: Kurzbadges an den Personal-Chips (nur wenn die Macke für diesen Gast greift), Tooltip mit der vollen Regel, Gunst-Abzeichen am Gast. `rotlicht-welt.css`: `.abend-chip em.abend-macke`, `.abend-gunst`.

**Geprüft (Node, 01.01.2027).** `node --check` grün; `test-pass4.js` 24/24; `test-pass3.js` 36/36; `test-pass2.js` 22/22; `test-abend.js`, `test-tagebuch.js`, `test-oberflaeche2.js`, `test-altstand.js` ohne Fehler. Messwerte: Überstunden ×1,15 (1.417,61 € → 1.630,25 €); Eiskalt VIP 111.383,52 € statt 69.614,70 € (×1,20 auf den Erlös), Laufkunde 35.065,18 € (×0,85); Sparfuchs 812,17 € statt 738,34 € (×1,10) und kein Bonus mit Produkt; Philosoph 2 statt 1 Stammpunkt; Gunst +10/20/30 % (71,20 € → 85,44 € → 92,56 €), Deckel 3, Reset durch Fehlgriff/Vorbeigehen, Speichern bereinigt. `sim11.js`: 480 min 9,60 Bio. € (13.726 Abende), Ende 600 min 13,0 Bio. €/18.079 Abende/107.067 Bedienungen/97,6 % passend; Bot nicht deterministisch, Vergleich zu Durchgang 3 nur grob.

**Geprüft (Playwright/Chromium, 1440×1000, 820×1180, 390×844).** `test-ui4.js` 21/21 grün, 0 Fehler: Gunst-Abzeichen „★2 · +20 %“/„★1 · +10 %“, Badges „2 Gäste“, „+1 Stammpunkt“, „VIP +20 %“, „Laufkunde −15 %“, „ohne Produkt +10 %“ mit Tooltip, „Überstunden +15 %“ erst nach der ersten Bedienung, Ergebnisse „Gunst +20 %“, „Eiskalt: VIP +20 %“, „Sparfuchs: ohne Produkt +10 %“, Workaholic bleibt nach der ersten Bedienung wählbar, Kalt danach nicht mehr, Runde endet mit „Nächste Runde starten“, Autosave mit Gunst Rudi 3/Ole 2/Timo 1/Marvin 1; Tablet 820/820 und Handy 390/390 ohne waagerechtes Scrollen; Bildschirmfotos `p4-*.png` gesichtet. **Offen:** kein menschlicher Komplettdurchlauf, kein echtes Mobilgerät, Spätspiel-Kasse weiterhin hoch. **Spiegel:** alle fünf Spiel-Dateien und beide Doku-Dateien bytegleich in beiden Ablagen; Veröffentlichung über `veroeffentlichen.py`.

## Würfelbecher als universelles 3D-Würfelwerkzeug (01.01.2027)

**Geändert.** `spiele/wuerfel/wuerfel3d.js` neu (`TGWuerfel3D`: W4/W6/W8/W10/W12/W20/W100/Fate, `wuerfeln`, `gesamt`, `notation`, `Becher` mit Software-Renderer und Kugelphysik, Ergebnisfläche aufrecht nach vorn oben, Endraster, `treffer`, `setzeStil`); `spiele/wuerfel/wuerfel.css` um `.tg-w3d`; `spiele/werkzeuge/wuerfel/wuerfel.html` neu (8 Würfelarten bis 30 kombinierbar, Chips mit Festhalten und Einzelwurf, Klick auf 3D-Würfel, Modifikator ±99, W20 Vorteil/Nachteil, Summe + Aufschlüsselung, Verlauf 10, Kombinationen in `tg-wuerfel-kombis`, Online-Teilen nur mit `?room&id&token` über `/api/messages`, TGSound, alle drei Stile, Standard 6 W6); `spiele/spieldaten.js` und `spiele/spiele.html` Kacheltext „Alle Würfelarten in 3D, Vorteil, Modifikator“. `wuerfel.js` (`TGWuerfel`) unverändert.

**Geprüft.** `test-wuerfel3d.js` 788/788 (Formen, Flächennormalen, Wertebereiche, W100 alle 100 Werte, Fate-Verteilung, Vorteil/Nachteil, Summen, Notation). `test-wuerfel-ui.js` 284/284, 0 Browserfehler auf 1440×1000, 820×1180 (Touch) und 390×844 (Touch, DPR 2): alle Arten einzeln und kombiniert, Modifikator, Vorteil/Nachteil, Festhalten per Chip und 3D-Klick, Einzelwurf, Verlauf, Kombinationen mit Neuladen und bereinigten Altdaten, drei Stile, kein Querscrollen, Ergebnisfläche jedes 3D-Würfels programmatisch als aufrecht und korrekt geprüft, kein Überlappen, alle Würfel im Tisch; Online-Teilen mit simulierter Chat-Schnittstelle; Kniffel lädt ohne Fehler. **Offen:** kein echter Connector, kein physisches Gerät, nur Chromium. Bildschirmfotos `w3d-*.png` gesichtet.

## Gecko Visualizer (01.01.2027)

**Neu.** `spiele/werkzeuge/visualizer/` mit `visualizer.html`, `visualizer.css`, `visualizer.js`, `effekte.js` und lokalem `lib/` (Butterchurn 2.6.7, Butterchurn-Presets 2.4.7 in drei Paketen, MIT; Lizenztexte und `LIZENZEN.md`). 15 eigene WebGL-2-Effekte in 7 Kategorien plus 367 eindeutige MilkDrop-Vorlagen (382 Visualisierungen); Quellen Datei/Playlist, Mikrofon, Bildschirm-Ton und Demo-Synth; Web-Audio-Analyse (Bass, Mitten, Hoehen, Pegel, Beat, Spektralfluss, 256er-Spektrumstextur); weiche 1,8-s-Uebergaenge zwischen zwei WebGL-2-Ebenen und Butterchurn; Auto-Wechsel, Zufall, Favoriten, Kategorien, Suche, Empfindlichkeit, Intensitaet, Qualitaetsstufen, Vollbild mit ausgeblendeten Bedienelementen, Speicherung in `tg-visualizer-v1`; automatische Qualitaetsanpassung (4 Stufen, Pixeldeckel fuer 4K). Kachel in `spieldaten.js` und `spiele.html` (Werkzeuge & Extras: 12).

**Geprueft.** `test-desktop.js` 101/101 (1440×900), 0 Browserfehler: alle 15 Effekte rendern und reagieren auf Klang, Demo-/Datei-/Mikrofon-/Bildschirm-Ton-Pfade, Playlist, MilkDrop, Uebergaenge, Favoriten, Kategorien, Einstellungen, Neuladen, Auto-Wechsel, Zufall, Tasten, Vollbild, Qualitaet, 4K-Deckelung. `test-mobil.js` 30/30 auf 390×844 (Touch, DPR 2), 820×1180 und 844×390, 0 Fehler: kein Querscrollen, Touch-Ziele, Panels, Playlist, Vollbild, Querformat. `test-integration.js`: Kachel und Link in `spiele.html` in Ordnung. Bildschirmfotos `d-*.png`, `m-*.png`, `t-szene.png` gesichtet. **Offen:** keine echte GPU, kein Android-Geraet, kein 4K-Fernseher; Bildschirm-Ton browservariant; Software-FPS (SwiftShader) sind kein Leistungsmass. **Spiegel:** bytegleich in beiden Ablagen, Veroeffentlichung ueber `veroeffentlichen.py`.

## Gecko Dungeon Escape (01.01.2027)

**Neu.** `spiele/arcade/gecko-dungeon/` mit `gecko-dungeon.html`, `gecko-dungeon.css`, `gecko-dungeon.js` (ca. 182 KB) und `GRAFIK-BEDARF.md`. Prozedurale Kerker (48×35–63×45, 10–17 Raeume, 12–29 Tueren, Deko nach Raumtyp), echte Taschenlampen-Sichtpolygone (Waende und geschlossene Tueren blockieren, offene Tueren lassen Licht durch, keine runde Beleuchtung, keine Minimap, keine Wegmarken), Solo und Online-Koop ueber Connector (`geckodungeon.go`, Route `/api/geckodungeon`, Bruecke `BRUECKE_GECKDUNGEON`), Geist/Skelett/Zombie/Riesenspinne ohne Verfolgung mit sofortigem Tod bei Beruehrung, 3 Schwierigkeitsgrade, Laengen Kurz 5/Mittel 8/Lang 12/Endlos, Sieg nach dem letzten Stockwerk, Todesregel 6 s Rueckkehr + 2,5 s Schutz bei lebendem Partner, beide tot → Versuch oder neuer Lauf, Treppe nur gemeinsam, raeumliche Web-Audio-Klaenge, PC-/Touch-Steuerung, drei dunkle Stile, Kachel in `spieldaten.js` und `spiele.html` (Arcade 28, Katalog 113).

**Geprueft.** `node --check` gruen. Generator-Sweep 864 Welten (3 Stufen × 12 Stockwerke × 24 Seeds × Versuche): 0 Fehler, 0 Nullwerte, 1,4 s; 10–17 Raeume, 3–21 Gegner, Wege 43–147, 19 Groessenvarianten, Startfairness und Erreichbarkeit ueberall. Solo: Bewegung, Mausblick, Pause/Weiter, Audio laeuft, Lichtpolygon maxR 6,35, hinter Wand unsichtbar, 16/16 Tueren korrekt; Gegnerbewegung, Kontakt → sofort Tod, 5 Stockwerke → Sieg, Endlos, Startbildschirm-API, 0 Fehler. Layout 360×640, 390×844, 844×390, 1280×800, 412×915 ohne Scrollen, Screenshots gesichtet. Server-/Brueckentest: Regeln, Start, Positionen, Tod/Rueckkehr, Schutzzeit, beide tot, Versuch, Treppe allein/ gemeinsam, Sieg, neuer Lauf. Echte Online-Runde (zwei Chromium-Clients am Connector): gemeinsame Welt, Junge/Maedchen, unabhaengige Bewegung, Stand-Sync, Tod in 192 ms sichtbar, Rueckkehr nach 6,1 s, „Beide gefallen“ mit beiden Knoepfen, Versuch gleicher FloorSeed, Treppe gemeinsam durch Stockwerke 2–5, „Der Ausgang!“ auf beiden Seiten, neuer Lauf neuer Seed, 0 Konsolenfehler. Go-Zieltests gruen; `pruefe-spieldaten.py`: 113 Seiten, 113 Kurztexte, 97 Register-Eintraege; 5 alte Meldungen anderer Spiele bleiben. Screenshots `online-*.png`, `start-*.png`, `play-*.png`, `ende-*.png`, `pause-1280.png` gesichtet. **Offen:** kein Android-Geraet, keine subjektive Hoerpruefung, kein menschlicher Komplettdurchlauf; Veroeffentlichung ueber `veroeffentlichen.py`. **Spiegel:** bytegleich in beiden Ablagen.

## Gecko Dungeon Escape: Bildgrafiken (02.01.2027)

**Neu.** 19 WebP-Dateien (449,9 KB) unter `spiele/arcade/gecko-dungeon/grafik/`: Boden/Wand-Kacheln, Wandkante, Treppe, Tuerblatt/Rahmen/Gitter, Spielerblaetter Junge/Maedchen, tote Figur, vier Gegnerblaetter. Das Spiel laedt sie asynchron und faellt pro Bereich auf die gezeichnete Darstellung zurueck, wenn eine Datei fehlt; Stile toenen die Bilder ein.

**Geprueft.** `t9_grafik.js`: 19/19 geladen, 0 Fehler, drei Stile gesichtet; Rueckfall mit 3 blockierten Dateien (16/19 geladen, Spiel spielbar). `t10_vielfalt.js`: alle vier Gegnerarten, Tuer, Treppe, Tod im Bild, 0 Fehler. `t7_online_round.js`: Online-Runde gruen, 0 Fehler. `t3_play.js`, `t5_solo_round.js`: gruen, 0 Konsolenfehler. **Offen:** Prioritaet 2/3 der Grafikuebersicht, 360×640 mit Bildern, Android-Geraet.

## Gecko Dungeon Escape: Beleuchtung und Bewegungsfluss (02.01.2027)

**Geaendert.** Lichtpolygon mit Eckstrahlen und 1 Kachel Leuchttiefe auf getroffenen Waenden (nie dahinter); weiche 10-stufige Kegelseiten, hellerer warmer Lichtkern und dezentes reflektiertes Licht an Wandflaechen; Dunkelschicht statt Maskieren (weniger volle Bilddurchgaenge); weiche Blickdrehung fuer Maus, Tastatur und Touch; Kamera mit Vorschau und Geschwindigkeitsbegrenzung ohne Sprung bei Groessenwechsel; Tueren oeffnen frueher und schneller (kein Anstossen); Qualitaetsautomatik nur noch absenkend und ohne Messfehler im Hintergrund-Tab; Pixelbudget 2,0 Mio.; ruhiger Staub; HUD schreibt nur Geaendertes; Online-Mitspieler gleitet zwischen den Staenden.

**Geprueft.** `t13_pruefung.js`: 5600 Strahlproben ohne Lichtdurchtritt, Wandflaechen 1,00 Kachel tief, Kantenruhe max. 0,8 % Flaechenaenderung je 0,0025 rad, Blickdrehung max. 0,307 rad/Bild, Kamera max. 0,117 Kacheln/Bild und 0,126 beim Groessenwechsel, Tuerdurchlauf Mindesttempo 3,11 Kacheln/s, Touch max. 17,6 rad/s; alles gruen. Benchmark: Sichtpolygon 0,153 ms, Kollision 0,06 us. Profil intern: 8,4 / 13,6 / 8,4 ms (PC/Tablet/Handy) statt 9,5–11,7 / 27,2 / 10,5–10,8 ms. `t3`, `t4`, `t5`, `t7`, `t9`, `t10` gruen, 0 Konsolenfehler; Screenshots `licht-*.png` gesichtet. **Offen:** kein Android-Geraet, nur Software-Rendering headless, kein GPU-Vergleich. **Spiegel:** bytegleich in beiden Ablagen.

## Gecko Dungeon Escape: Prozedurales Dekorationssystem (02.01.2027)

**Neu.** Eigener Quellteil `22_deko.js` mit datengetriebenem Katalog (30 Gegenstandsarten), zwoelf Raumthemen, vier Raumstufen (leer/minimal/normal/reich), Begleiterregeln, vier surrealen Ensembles und Platzierungspruefung. Regeln: Hindernisse nur in Raeumen mit einer Zelle Abstand, Tueren/Start/Treppe frei, Rechteckpruefung gegen Ueberlappung, Erreichbarkeitspruefung nach jedem Hindernis, Wandabstand, max. Dichte; neue Arten und Bilddateien (`deko/<datei>`, Katalogfeld `grafik`) nur per Daten eintragbar. Neue gezeichnete Arten: Spiegel, Wiege, Puppe, Torte; Moebel koennen um 90 Grad gedreht werden.

**Geprueft (`t16_deko.js`).** 195 zufaellige Stockwerke, 195 gueltig, 17 Regeln ohne Fehler, 3315 Raeume, 12730 Gegenstaende; 56,6 % der Raeume leer (23,9 %) oder minimal (32,7 %); Erreichbarkeit per BFS bestaetigt, 0 Ueberlappungen, 0 Hindernisse im Gang/an Tueren, max. 16 % blockierte Flaeche eines Raums. Abwechslung: 9,82 Themen und 20,4 Arten je Stockwerk, alle 30 Arten vorhanden; 90 Ensembles auf 75 von 195 Stockwerken. Modularitaet: 27 neue Arten per Katalogeintrag, alle 27 auf 70 gueltigen Stockwerken erschienen; optionale Bilddatei getestet (1 Abruf, gezeichnet, Rueckfall ohne Datei). Bildschirmfotos gesichtet (dreizehn Aufnahmen, inkl. gedrehter Moebel, Gitterreihe, Torte, Puppe, Wiege, Spiegel). Bestandstests `t3`, `t4`, `t5`, `t7`, `t9`, `t10`, `t13` gruen. Profil: PC 9,01 / Tablet 14,73 / Handy 9,48 ms intern. **Offen:** kein Android-Geraet, nur Software-Rendering; Bilder unter `deko/` fehlen noch. Gespiegelt in beiden Ablagen, nicht committet.

## Gecko Dungeon Escape: Grundlegende grafische Darstellung (02.01.2027)

**Neu.** Fuenf nahtlose prozedurale Texturen ersetzen die alten Mosaikboegen (Boden: Steine, Pflaster, Erde je 512 x 512; Wand: Front 512 x 512, Krone 256 x 256). Material je Raum aus Raumtyp/Thema, 128 px/Kachel, Abnutzungs-Overlays (Risse, Schmutz, Feuchte, Moos, Staub, Schaeden) je Raum und Gangstueck. Waende in der Zelle projiziert mit dunkler Krone, gemauerter Flaeche, Kanten, Sockel und Schatten; Tueren hochkant (Nord/Sued) bzw. als Draufsicht (West/Ost) in der Tuerzelle. Lichtursprung an der Lampe vor dem Oberkoerper, weiches Kegel-Sprite mit Streulicht und Linsenschein, Wandblockierung erhalten. Perspektive von Moebeln, Wanddeko und Deko-Sichtbarkeit angepasst. Connector blendet doppelte Ueberschrift und doppelten Tonknopf per CSS aus. Rueckfallfunktionen fuer fehlende Texturen.

**Geprueft.** Bau 273.661 Bytes, 7 Teile, `node --check` ok. Tests gruen: `t3_play`, `t4_layout`, `t5_solo_round`, `t7_online_round` (Connector, 0 Fehler), `t9_grafik` (17/17; Rueckfall 14/17), `t10_vielfalt`, `t12_licht`, `t13_pruefung` (ok, 0 Fehler), `t15_mobil`, `t16_deko` (195/195, 0 Fehler). Profil `t11`: PC 6,09 / Tablet 10,41 / Handy 7,04 ms intern (vorher 9,01 / 14,73 / 9,48). Connector-Zustand: doppelter Titel und Tonknopf im Frame ausgeblendet, Connector-Ton sichtbar. Bildschirmfotos gesichtet (Wandarten, Ecke, Tuer, Geist, Stile, Start, Handy 390 x 844, Tablet). **Offen:** kein Android-Geraet, keine GPU-Messung; Ersatzgrafik-Liste in `GRAFIK-BEDARF.md` Abschnitt 8. Gespiegelt in beiden Ablagen, nicht committet.

## Gecko Dungeon Escape: Streulicht korrigiert (02.01.2027)

**Neu.** Das 360-Grad-Streulicht (2,6 Kacheln) ist entfernt; hinter der Figur bleibt es dunkel. Dezentes Streulicht (Radius 1,05 Kacheln, Alpha 0,22/0,09/0) liegt nur im vorderen Kegel unmittelbar an der Lampe; Linsenschein, kurzer Lichtschlauch, Oberflaechenreflexe, weicher Kegel und Wandblockierung bleiben. Bau 273.516 Bytes, 7 Teile, `node --check` ok.

**Geprueft.** Pixelmittel hinter der Figur 12,2/6,8/14,0 -> 0,0; vorn 108,6 -> 106,4, 105,5 -> 105,2, 38,1 -> 38,1. `t3_play`, `t9_grafik` (17/17), `t12_licht`, `t15_mobil` gruen; `t13_pruefung` zweimal gruen (0 Fehler, `wechselMaxSchritt` 0,126; zuvor ein Timing-Ausreisser 0,251 bei Grenze 0,25). Profil: PC 5,28 / Tablet 8,68 / Handy 6,52 ms intern. Bildschirmfotos gesichtet. **Offen:** kein Android-Geraet, keine GPU-Messung. Gespiegelt und ueber `werkzeuge/veroeffentlichen.py` veroeffentlicht.

## Gecko Dungeon Escape: 3D-Fassung ersetzt die 2D-Version (02.01.2027)

**Neu.** 3D-Fassung aus `temp/geckodungeon-3d/dist` unter `spiele/arcade/gecko-dungeon/` (67 Dateien, 6.356.793 B): `gecko-dungeon.html` 9.437 B, `gecko-dungeon.css` 21.073 B, `gecko-dungeon.js` 316.156 B (ES-Modul, 10 Teile), `gltf-loader.js` 108.101 B, `vendor/three.module.min.js` 760.374 B, `deko/` 62 Dateien (61 WebP, 1 GLB). Entfernt: 2D-`gecko-dungeon.js`, `GRAFIK-BEDARF.md`, `grafik/` (24 WebP). Name, URL, Spielhallen-Karte, Register und Connector unveraendert; keine 2D/3D-Auswahl. Fehler behoben: `klangTonSetzen` nutzte `tonKnopf` statt `#knopfTon`; jetzt `tonAnzeigeAktualisieren()`.

**Geprueft.** `pruefe_dateien.py`: 62/62 Manifest-Dateien vorhanden, 73 relative Verweise ok, 0 Fehler. `t_pub.js`: 67/67 Dateien HTTP 200 mit Art und Groesse, 2D-Reste 404; Karte Solo/Online -> `connector.html?spiel=geckodungeon`; Stilwahl 3 Stile und Persistenz; Zurueck -> `spiele.html`; Regeln Schwer/Lang/Hoch, Endlos, Pause P + Weiter, Treppe, `stop()`; 0 Fehler. Geraete (je 0 Fehler, Startbildschirm ohne Scrollen, Canvas voll, 3 Stile): PC 1440x900 60,6 fps / 54 Draw Calls / 30.212 Dreiecke; Tablet quer 1180x820 60,6 / 64 / 31.942; Tablet hoch 820x1180 60,6 / 67 / 30.872; Handy quer 844x390 60 / 52 / 23.182; Handy hoch 390x844 60,6 / 37 / 26.782. `t_funktional` ALLES OK; `t_neu` 30/30 Welten, 200 Zellen (88 Untote, 112 leer, 50 Kette), 96 Lichter; `t_zellen` 5 Zellen, 2 Untote, Figur hinter Gitter, 46 Draw Calls, 24.982 Dreiecke; `t_verdeckung` Zelle 0,321, groesster Sprung 0.000; `t_hybrid` 50 Objekte, 29 Texturen + 1 GLB, 0 Fehler, 65 Draw Calls, 24.582 Dreiecke; `t_deko` 30/30, 1.749 Objekte, 102 Ensembles; `t_grafiken` 62 Manifest, 17/17 Texturen, 1/1 GLB, 0 Fehler, 60 fps; `t_licht_neu` 1 Deko-Licht aktiv neben Fackel, 0 in 20,67 Kacheln; `t_mobil3d` Touch-Strecke 4,49; `t_start3d` ok; `t_perf3d` 57,8-60 fps, 0-1 Bilder ueber 24 ms, 44-61 Draw Calls, 24.862-25.092 Dreiecke, 2,29-3,0 ms intern. `t_online3d` (lokaler Connector, Host Anna, Gast Ben): Karte, create/join, Regeln, gleiche Welt 48x35, Rollen, Partnernamen, Bewegung sichtbar, Tod nach 1.626 ms, Rueckkehr nach 7.672 ms, beide tot "Beide gefallen", Versuch gleicher Seed, Treppe allein wirkungslos, gemeinsam Stockwerke 1-5, Sieg "Der Ausgang!", neuer Lauf, 0 Fehler. Bildschirmfotos `pub-*-start.png`/`pub-*-spiel.png` gesichtet. **Offen:** kein physisches Geraet, Online nur lokal. Gespiegelt und ueber `werkzeuge/veroeffentlichen.py` veroeffentlicht.
## Gecko Dungeon Escape 3D: Darstellungsfehler behoben (02.01.2027)

**Geprueft.** Bau 67 Dateien, 6.358.827 B (`gecko-dungeon.js` 318.190 B, 10 Teile), `node --check` ok. `t_darstellung.js` ALLES OK: Dunkelheit (Bildecken exakt 0, kein Grundlicht, kein Deko-Licht im dunklen Raum), keine Traegerbalken ueber 1,0 Hoehe, Kettenhalter blendet mit abgesenkter Wand aus, Figurschatten ueber Schattenkoerper 0,27, Fackel leuchtet nicht durch Waende (hinter Wand 0, im Raum 1), geschlossene Tuer blockt das Taschenlampenlicht (Punkt dahinter 0 gegen 189 ohne Tuerblatt, 190 offen). `t_stile.js` klassisch/maedchen/buben gruen. Bestehende Tests gruen: `t_funktional`, `t_zellen`, `t_verdeckung`, `t_hybrid`, `t_deko` (30/30), `t_licht_neu`, `t_grafiken`, `t_neu` (30/30), `t_start3d`, `t_perf3d` (59,4-60 fps, Schatten mittel/hoch/niedrig, Tablet, Handy), `t_mobil3d`, `t_pub` (67/67 HTTP 200, PC/Tablet/Handy 60-60,6 fps, 0 Fehler), `t_online3d` (Host/Gast, 5 Stockwerke, Sieg, neuer Lauf, 0 Fehler). **Offen:** kein physisches Geraet, Online nur lokal. Gespiegelt und ueber `werkzeuge/veroeffentlichen.py` veroeffentlicht.

## Gecko Dungeon Escape 3D: Start ohne Connector, kuerzere Figurschatten (02.01.2027)

**Ursache.** Das Spiel-Skript war ein ES-Modul (`type="module"`, three-Import); ohne http (Homepage per file://, APK/WebView) blockt CORS es komplett - Startseite sichtbar, Startknopf wirkungslos. Der Connector liefert ueber http aus und funktionierte. Kein Warten auf Connector-Daten in `anlauf()`/`starteSpiel()`.

**Aenderungen.** Klassisches Skript mit eingebettetem three (esbuild in `bauen.py`): `gecko-dungeon.js` 1.369.321 B statt 318.190 B (ES-Modul), HTML `<script defer src="gecko-dungeon.js">`. Auf file:// ohne Bilddeko/GLB/Zellgitter (CORS fuer WebGL-Texturen/fetch); auf http/Connector unveraendert. Figurschatten-Proxy 0,11 hoch statt 0,27 (bbox 0,11; Schatten ~3x kuerzer).

**Geprueft.** `t_direktstart.js` ALLES OK (http ohne ?test=1: phase spiel, tick 113; file:// ueber die Homepage-Karte: phase spiel, tick 111; jeweils online false, 0 Fehler). `t_darstellung.js` ALLES OK (Hoehe 0,11; Bildecken exakt 0; Fackel hinter Wand aus; Tuer zu dunkel 0 / ohne Blatt 189 / offen 190). `t_start3d`, `t_funktional`, `t_stile`, `t_pub` (67/67), `t_online3d` (0 Fehler), `t_perf3d` 59.1-60 fps, `t_mobil3d`, `t_hybrid`, `t_deko`, `t_licht_neu`, `t_grafiken`, `t_zellen`, `t_verdeckung` gruen. Dateien: 67, 7.409.950 B.
