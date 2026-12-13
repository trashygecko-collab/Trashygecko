# Entscheidungen – TrashyGecko Android

Jede Entscheidung gilt, bis sie hier ausdrücklich geändert wird. Wer eine verworfene
Lösung erneut vorschlägt, muss zuerst die Begründung unten widerlegen.

Format: **D-Nr · Entscheidung · Begründung · Folgen**.

---

## D-01 · Eine App: `spiele/android`, Paket `de.trashygecko.tmahjong`
Die Spiele-App bleibt das einzige Produkt. Der Paketname ist historisch (früher nur
Mahjong), wird aber **nicht** geändert: Android erkennt Updates an Paket-ID **und**
Signatur. Ein neuer Name würde jede bestehende Installation zu einer Neuinstallation
machen und alle lokalen Spielstände kosten.
*Folge:* Anzeigename „TrashyGecko“, interne Klasse `MainActivity` darf umbenannt werden,
die Application-ID nicht.

## D-02 · Spiele bleiben Web-Technik, die App wird nativ
94 Spiele als HTML/Canvas/JS neu zu schreiben wäre Monate Arbeit ohne Spielgewinn.
Nativ wird alles, was der Nutzer als **App** erlebt: Start, Spieleliste, Navigation,
Status, Einstellungen. Die Spiele laufen weiter in einem WebView mit Asset-Loader.
*Folge:* Es gibt genau **einen** WebView-Wirt für Spiele (`GameActivity`, aus
`MainActivity` herausgelöst), nicht mehrere.

## D-03 · Kein Go-Connector im APK
Der Connector ist ein Go-Programm für Windows/Linux. Ihn in die App zu holen hieße
zweite Engine, zweite Datenhaltung, doppelte Regeln. Lokales Mehrspieler läuft über den
vorhandenen NSD+TCP-Relay; Spiele werden einzeln angebunden, wenn ihre Regeln klein
genug sind (Vorbild: `GalgenLokal`).
*Folge:* Auf einem Handy ohne Internet sind Chat und Galgen mehrspielerfähig, andere
Spiele nicht. Das ist eine bewusste Grenze, keine offene Baustelle.

## D-04 · Die beiden Go-Bäume werden nicht zusammengelegt
`spiele/connector` und `spiele/connector-online` bleiben getrennt (Windows-Betrieb vs.
Render-Dienst) und werden über `sync.py` synchron gehalten. Eine Zusammenführung wurde
nie geprüft und würde den Betrieb auf beiden Seiten riskieren.

## D-05 · Der Spielekatalog hat genau eine Quelle
`spiele/spiele.html` (JS-Liste `SPIELE`) bleibt die Wahrheit. Beim Bauen erzeugt ein
Gradle-Task daraus `assets/katalog.json` für die native Ansicht. Kein zweiter
handgepflegter Katalog, kein HTML-Parsen zur Laufzeit.
*Folge:* Ein neues Spiel erscheint in der App automatisch, sobald es im Katalog steht
und die Datei existiert; der Build bricht bei einem toten Eintrag ab.

## D-06 · minSdk 21, targetSdk 34, Android 9 ist Pflicht
Android 9 (API 28) muss laufen – das tut es mit `minSdk 21`. Anheben auf 28 würde
Altgeräte ohne Nutzen aussperren. `targetSdk 34` bleibt, bis die lokale
Netzwerkberechtigung (ab API 37) umgesetzt ist.

## D-07 · Version wird fortgeschrieben, nie zurückgesetzt
Aktuell **1.15 / versionCode 16**. Die nächste Fassung ist 1.16 / 17. Ein Rücksetzen
bricht die Update-Kette im Play Store und bei `adb install -r`.

## D-08 · `apps/t-spiele` ist Altbestand
Die 144-KB-App (zwei Knöpfe in den Browser, `bauen.sh` ohne Gradle) wird nicht
weiterentwickelt und **nicht** auf Gradle umgestellt: sie ist nicht das Produkt, sondern
eine Verteilkopie für die Kachel „Meine Android App“. Sie bleibt unverändert liegen.
*Folge:* Die Regel „APK nur über Gradle“ gilt für **TrashyGecko.apk**, nicht für diese
Altlast.

## D-09 · Fernbedienung ausschließlich unter Extras
Bereits seit 1.14 so umgesetzt (Startbildschirm-Kachel und Katalogzeile entfernt,
`MainActivity` fängt `/WLAN-Fernbedienung/…` ab und leitet auf Extras). Bleibt so; die
Website behält ihre Katalogzeile.

## D-10 · Einstellungen werden nativ, Spielstände bleiben im WebView
Der Name und der Grafikstil gelten für alle Spiele und gehören deshalb in
`SharedPreferences`; die Spiele lesen sie über eine Brücke (`TGApp`) und schreiben sie
dorthin zurück. Spielstände (`localStorage`) bleiben, wo sie sind – sie sind
Spielzustand, nicht App-Einstellung.
*Folge:* Beim ersten Start werden vorhandene `localStorage`-Werte einmalig übernommen,
damit niemand seinen Stil verliert.

## D-11 · Keine neuen Bibliotheken
Vorhanden sind nur `androidx.core` und `androidx.webkit`. Die native Oberfläche wird mit
Board-Mitteln gebaut (Views, RecyclerView nur wenn unvermeidbar – dann als einzige
Ergänzung mit Begründung hier). Kein Compose, keine Navigation-Bibliothek, kein Kotlin.

## D-12 · Die echte Homepage kommt als „Extras → Homepage“ in die App
„Die richtige TrashyGecko-Startseite“ ist die Website (`index.html`). Sie als
App-Startbildschirm zu nehmen hieße wieder Webseite statt App. Sie wird deshalb
mitgeliefert und über Extras geöffnet; der Startbildschirm der App bleibt nativ.
*Offen:* Wenn du sie doch als Start willst, ist das eine Zeile – aber dann ist D-02
verletzt und muss neu entschieden werden.

*Stand 23.11.2026:* Der Start ist nativ umgesetzt. `MainActivity` baut die vier Kacheln
(Spiele, Lokales Netz, Online-Räume, Extras) als Views und zeigt den Netzstatus des
Geräts; `start/app.html` liegt nur noch als `index.html` im Paket.
*Stand 23.11.2026 (Fortsetzung):* „Extras → Homepage“ ist umgesetzt. Beim Bauen wird die
echte `index.html` als `www/homepage.html` mitkopiert (neben `main.css`) und von
`HomepageActivity` geöffnet; `www/index.html` bleibt der Rückweg aus den Spielen. Im
Paket liegt die Startseite selbst, nicht die übrigen Seiten der Website (Tagebuch,
Bücher, Rezepte …).

## D-13 · Online-Ziel ist fest `https://trashygecko.onrender.com`
Kein konfigurierbarer Server in den Einstellungen: die Spiele-Seiten bringen ihre
`/api`-Pfade relativ mit, ein fremder Host würde Authentifizierung und Räume brechen.
*Folge:* Ein Umzug des Dienstes ist ein App-Update.

## D-14 · Tests nur auf vorhandener Hardware, nichts erfinden
Es stehen ein echtes Android-9-Gerät (Huawei FIG-LX1) und ein Emulator (Android 14) zur
Verfügung. Was dort nicht lief, steht in `PRUEFBERICHT-ANDROID.md` als „nicht getestet“.
Eine Debug-APK darf **nicht** über die release-signierte Installation gelegt werden
(Signaturkonflikt) – für Gerätetests entweder release-signiert bauen oder den Emulator
nehmen.

## D-15 · `katalog.json` entsteht beim Bauen aus `spiele/spiele.html`
Die App bekommt beim Bauen eine maschinenlesbare Spieleliste (`src/main/assets/katalog.json`,
Aufgabe `katalogBauen`): Name, Pfad, Kategorie, Kategoriename, Merkmale, Suchworte.
Quelle bleibt ausschließlich der Website-Katalog (D-05); die JSON-Datei wird nicht
eingecheckt und nicht von Hand gepflegt. Der Bau bricht ab, wenn der Katalog nicht
gelesen werden kann, ein Eintrag auf eine fehlende Datei zeigt oder 0 Spiele übrig sind.
Stand 24.11.2026: 94 Spiele, 6 Kategorien.

## D-16 · Spielseiten liegen in einer eigenen Activity
`GameActivity` zeigt eine einzelne Spielseite (lokal oder online), `MainActivity` behält
die Startseite. Damit hat ein Spiel seinen eigenen Verlauf und seine eigene Zurück-Taste,
und die Spieleliste behält Suche, Filter und Scrollposition.
*Folge:* Die WebView-Einstellungen liegen gemeinsam in `WebBasis`, damit beide Ansichten
nicht auseinanderlaufen. Die Mahjong-Brücke (`TMahjong`) wird nur noch dort injiziert.

## D-17 · Die Spieleliste ist nativ, `spiele.html` bleibt die Quelle
`SpieleActivity` zeigt den Katalog nativ (Suche, Kategorien, Merkmale) aus `katalog.json`;
`spiele.html` wird von der App nicht mehr geöffnet. Die HTML-Seite bleibt im APK
(Sicherheitsnetz) und bleibt die einzige Quelle der Daten (D-05, D-15).
*Folge:* Neue Spiele brauchen keine App-Änderung – eine Katalogzeile genügt, `katalogBauen`
nimmt sie mit. Änderungen an der HTML-Optik des Katalogs wirken nur noch auf der Website.

## D-18 · Eine Link-Regel für alle Activities
`WebNavigation` entscheidet, was mit einer Adresse passiert (WebView, Spieleliste,
Spielseite, Connector, Browser). Vorher stand die Regel doppelt in `MainActivity` und
`GameActivity` und lief bereits auseinander.
*Folge:* Neue Ziele werden nur dort ergänzt. Spielseiten leiten Spiel-Links nur um, wenn
der Aufrufer `spieleUmleiten = true` setzt (Start/Liste ja, Spielseite nein).

## D-19 · Merkmalsfilter verhalten sich wie im HTML-Katalog
Die native Liste bietet genau die Merkmale an, die im Katalog vorkommen, verknüpft mehrere
gewählte Merkmale mit **UND** und kombiniert sie mit der Textsuche – dieselbe Regel wie
`passt(s, q)` in `spiele.html`. „Zurücksetzen“ leert beides und bleibt sichtbar.
*Folge:* Neue Merkmale brauchen nur eine Zeile in `MERKMAL_FILTER` (`SpieleActivity`);
ob ein Chip erscheint, entscheidet der Katalog. Die Zeilenansichten werden einmal gebaut
und beim Filtern nur umgehängt – kein `RecyclerView`, keine neue Bibliothek (D-11).
Ändert sich die Filterregel im HTML, muss `SpieleActivity.passt` mitgezogen werden.

## D-20 · Die Spieleliste hat genau einen Einstieg: die Startseite
Die Kachel „Spiele“ in `start/app.html` öffnet `SpieleActivity`; das ist der einzige Weg.
Die Karte „Alle Spiele (offline)“ in `ConnectorActivity` ist am 23.11.2026 entfernt worden:
sie lag auf der Connector-Startseite, die man von der App aus nur über den Kopfknopf
„Start“ erreicht, und bot dieselbe Liste ein zweites Mal an. Verschieben auf den
Lokal-Bildschirm wurde verworfen – dort geht es um Räume und Chat, spielbar ist dort nur
der Galgen.
*Folge:* Der Connector kümmert sich um Räume (lokal/online) und Extras, nicht um die
Spieleliste. Ein Einstieg dorthin wird dort nicht wieder ergänzt – sonst gibt es zwei
Türen zu einer Liste, und die Texte laufen auseinander (früher stand dort „91 Spiele“, im Katalog 94).

## D-21 · Drehung baut keine Activity neu – Breitenabhängiges wird nachgezogen
Alle Activities tragen `configChanges` für `orientation|screenSize|…`, werden bei einer
Drehung also nicht neu erstellt. Suchtext, gewählte Chips und Scrollposition der
Spieleliste bleiben dadurch erhalten; es geht nichts über `onSaveInstanceState` verloren.
*Folge:* Alles, was von der Breite abhängt, muss `onConfigurationChanged` neu berechnen –
zurzeit nur der Umbruch der Filter-Chips. Die Breite dafür kommt aus
`getResources().getDisplayMetrics()`, nicht aus `View.getWidth()` (im Callback noch alt).
Prozess-Tod ist damit **nicht** abgedeckt – dafür sorgt D-22.

---

## D-22 · Prozess-Tod: Zustand der Spieleliste geht über `onSaveInstanceState`
Die Drehung baut die Activity nicht neu (D-21), ein beendeter Prozess schon. Weil die
Ansichten der Spieleliste keine IDs haben, sichert das System von sich aus nichts –
`SpieleActivity` legt Suchtext, gewählte Merkmale und Scrollposition deshalb selbst ins
Bundle und stellt sie in `onCreate` wieder her.
*Folge:* Die drei Werte sind dort die einzige Wahrheit über einen Neustart; wer eine neue
Filterart ergänzt, muss sie ebenfalls sichern. Unbekannte Merkmalsnamen aus einem alten
Bundle werden verworfen, damit kein Chip ohne Beschriftung entsteht; die Scrollposition
wird erst nach dem ersten Layout gesetzt (`addOnGlobalLayoutListener`), sonst klemmt sie
auf 0.
*Nachtrag 23.11.2026:* Erst wiederherstellen, dann **einmal** zeichnen; solange
`suchfeld.setText` den Textwächter auslöst, ist `stelleWiederLaeuft` gesetzt. Vorher lief
`zeichne()` vor `stelleWieder`, dadurch blieb ein gesichertes Merkmal ohne Suchtext
ungefiltert stehen.

## D-23 · Kein englischer Chromium-Fehlertext: Online-Ziele zeigen eine deutsche Meldung
Der Online-Connector liegt auf einem fremden Server. Ohne Netz zeigte der WebView bisher
Chromiums „Webpage not available … net::ERR_INTERNET_DISCONNECTED“, und die Statuszeile
behauptete weiter „Online-Connector · bestehender Server“ – beides war für Nutzer falsch.

*Regel:* Vor dem Laden prüft `ConnectorActivity` das aktive Netz (`getActiveNetworkInfo()`,
API-28-tauglich) und baut ohne Netz gar keinen WebView. Antwortet der Server trotz Netz
nicht, fängt `onReceivedError` den Hauptframe ab. In beiden Fällen wird der WebView
verworfen, eine deutsche Erklärung mit „Erneut versuchen“ gezeigt und der ehrliche Stand in
die Statuszeile geschrieben („Offline · keine Verbindung“ bzw. „Online-Connector · Server
nicht erreichbar“); nach erfolgreichem Laden steht dort „Online-Connector · Server erreichbar“.

*Folge:* Ein WebView, der ins Internet zeigt, braucht diesen dreiteiligen Weg (laden →
`onPageFinished` → `onReceivedError`), sonst lügt die Statuszeile. Erklärungen wiederholen
keine englischen Chromium-Codes.

## D-24 · Die verlinkten Homepage-Seiten liegen im APK, der alte css-Spiegel nicht
Die Startseite ist eine Sammlung statischer Seiten; im APK lag bisher nur `index.html`.
Fast jede Kachel lief deshalb auf 404. `homepageKopieren` kopiert jetzt die 19 Ordner,
die von `index.html` aus erreichbar sind (`anbau`, `batch`, `bucher`, `cheats`, `css`,
`filme`, `gedichte`, `html`, `musik`, `rezepte`, `russisch`, `script`, `seiten`, `sprueche`,
`tagebuch`, `tipps`, `weisheiten`, `witze`, `youtube`) samt `main.css`.

*Warum eine Liste statt „alles außer…“:* Der Baum enthält 521 KB alten Seiten-Spiegel
unter `css/` (in `.gitignore`, mit alten Zugangsdaten), `musik/.backup-20261021-133340` (seit 9.12.2026 ausgelagert)
und `tagebuch/Textdokument (neu).txt` ohne Seite. Eine Positivliste ist außerdem die
Stelle, an der ein neuer Bereich auffällt.

*Folge:* Ein neu verlinkter Ordner gehört in `homepageSeiten` in `app/build.gradle`; sonst
ist seine Kachel im APK tot, während sie im Netz geht. Die Assets wachsen um 1,38 MB
(204 Dateien), das APK um 0,5 MB.

## D-25 · Spielhalle: Kategorien und Highlights sind Ansichten derselben Liste
`spiele/spiele.html` bleibt die einzige Spielequelle (D-05). Kategorien, Spielmodi und
Highlights werden aus derselben `SPIELE`-Liste abgeleitet; die Kategorie-, Highlight- und
Werkzeugansichten sind reine Ansichten über Hash-Adressen (`#/k/…`), kein zweiter
Katalog. Kurzbeschreibungen (`TEXTE`) und Vorschaubilder (`HIGHLIGHTS`) stehen in
derselben Datei und sind optional – ein neues Spiel braucht weiterhin nur eine Zeile in
`SPIELE`.

*Warum:* Eine zweite Liste für Kategorien oder Highlights würde sofort auseinanderlaufen
und die Android-Ansicht (`katalogBauen`) brechen. Die Zeilenform bleibt deshalb
unverändert; der Android-Bau liest sie weiterhin mit denselben Ausdrücken.

*Folge:* Ein Spiel steht genau einmal in `SPIELE` und gehört zu genau einer Kategorie.
Ein Highlight ist eine zusätzliche Empfehlung, kein eigener Eintrag. Wer die Zeilenform
ändert, muss `homepageKopieren`, `katalogBauen` und `verifyHomepageGames` mitziehen.

## D-26 · Die App-Spielhalle hat dieselben drei Ansichten wie das Web
`SpieleActivity` liest weiterhin nur `assets/katalog.json`. `katalogBauen` überträgt
zusätzlich Kurztexte, Kategorie-Texte/-Farben und die Highlights aus `spiele.html`; die
App kennt drei Ansichten (Start, Kategorie, Treffer) und hält sie in `ansicht` und
`offeneKategorie`.

*Warum:* Die App soll sich wie die Web-Spielhalle anfühlen, ohne einen zweiten Katalog
zu pflegen. Ein Highlight ist nur ein Verweis auf ein Spiel, keine Kopie.

*Folge:* Neue Kategorien brauchen in `SpieleActivity.symbolFuer` ein Zeichen (sonst ▦),
neue Highlights erscheinen automatisch. Prozess-Tod sichert zusätzlich Ansicht und
Kategorie; die Zurück-Reihenfolge (Filter → Kategorie → Activity) gilt für die
Systemtaste und den Pfeil gemeinsam.

## D-27 · Die Spielhalle nutzt den Connector, statt einen zweiten zu bauen
`spiele/halle-online.js` spricht ausschließlich vorhandene Endpunkte an: `/api/rooms`,
`/api/presence`, `/api/players`, `/api/messages`, `/api/angebot` und die Spiel-APIs.
Kennung, Name und Token sind dieselben wie im Connector (`tg-player-id`,
`tg-player-name`, `token.js`); der Tisch ist die bestehende Spielseite im Overlay, keine
Kopie. Bereitschaft und Start bleiben dort, die Halle zeigt den Stand und den Chat.

> **Überholt (13.12.2026):** Die Lobby-Bereitschaft ist entfernt. Anwesende Spieler
> sind automatisch bereit; der Gastgeber startet direkt. Der Beschluss bleibt als
> historische Aufzeichnung unverändert.

*Warum:* Ein zweiter Raum-, Einladungs- oder Chatweg würde Identitäten und Spielstände
trennen; der Connector kann das bereits, inklusive Reconnect und Flüstern.

*Folge:* Neue Online-Spiele erscheinen automatisch, sobald sie in
`multiplayer-register.js` stehen; die Halle braucht keine Spiel-Liste. Ohne Connector
bleibt der Einzelspieler-Teil nutzbar. Ein eigener Raum entsteht beim Verbinden, damit
nicht alle Besucher im offenen Hauptraum landen.

## Verworfene Wege

| Vorschlag | Warum verworfen |
|---|---|
| Alles in Kotlin/Compose neu schreiben | Neue Abhängigkeiten (D-11), Risiko für alle Spiele, kein Mehrwert |
| Spiele nativ nachbauen | Monate Arbeit, 94 Spiele, laufende Pflege doppelt |
| Go-Connector in die App einbetten (gomobile) | Zweite Engine, Konflikte mit lokalen Räumen (D-03) |
| Nur die Website im WebView (Status quo von `T.Spiele`) | Genau das, was abgelöst werden soll |
| Spielekatalog als zweite JSON-Datei pflegen | Zwei Wahrheiten, sofort auseinanderlaufend (D-05) |
| Eigener Server pro Raum auf dem Handy (HTTP-Server im Gerät) | Android verbietet/Hintergrunddienste, Sicherheitsrisiko; NSD-Relay reicht |
