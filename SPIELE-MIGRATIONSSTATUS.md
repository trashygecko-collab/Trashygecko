# SPIELE-MIGRATIONSSTATUS

Stand: **30.11.2026** · Projekt: `C:/Users/DarkP/Documents/Homepage`

Diese Datei ist die verbindliche Bestandsaufnahme für die Migration auf die Connector-Schnittstelle 2.0. Sie wird bei jeder weiteren Spielmigration fortgeschrieben. In diesem Auftrag wurden **fünf 2.0-Vertragsfehler behoben**, die 24 ursprünglichen FERTIG-Markierungen streng nachgeprüft (8 zunächst auf **2.0 UNGETESTET**) und danach **9 lokale 2.0-Abläufe** sowie **7 Connector-ALT-Partien** getestet. Fünf der acht herabgestuften Spiele sind wieder **2.0 FERTIG**; drei bleiben mit Teilablauf UNGETESTET. Für alle 53 ALT-Seiten wurde der lokale Direktstart bestimmt (46 ja, 7 nein, 0 UNKLAR); die 46 lokal startbaren Seiten bestanden den Browser-Smoke-Test. Halma, Domino, Gänsespiel und Kniffel sind seit dem 29.11.2026 **2.0 FERTIG** und aus der ALT-Liste heraus. Die Arschloch-Migration ist mit Commit `63ee988` auf `main` veröffentlicht und auf Render live geprüft; die übrigen Änderungen bleiben uncommittet.

**Nachtrag Arschloch (29.11.2026):** `kartenspiele/arschloch/arschloch.html` ist mit eigener `arschloch.css` und `arschloch.js` auf **2.0 FERTIG** umgestellt. Das Spiel besitzt Startbildschirm, zwei lokale Spielarten (gegen zwei Bots mit drei Stufen oder 3–9 Menschen am Gerät), drei Stilansichten, Pause/Resume/Stop und die vollständige Mechanik samt Kartentausch. Online führt der Go-Server den Stand; der Rahmen ruft kein `/api/` auf, sondern bekommt ihn über `aktion("stand")` und meldet Absichten als `arschloch:spielen|passen|next|create|beitreten|bereit|start`. Getestet: API-Vertrag und Fehlercodes, `whenReady`, eingefrorenes `window.Arschloch`, Direktstart, Computer-Leicht/Mittel/Schwer (Bots zogen), 3 und 9 Menschen (52/104 Karten), vollständige lokale Runde mit Rangliste (Präsident/Vizepräsident/Arschloch), Runde 2 mit Kartentausch, Pause/Resume/Stop, drei Stile, 320/390/1280 px ohne horizontalen Überlauf. Online mit drei echten Browser-Kontexten im selben Raum: Eröffnen, zwei Beitritte, Bereit, Start, drei echte Kartenzüge über die Rahmen-Ereignisse, Pause eines Clients über einen Zug eines anderen (`pausiert` blieb, `tick` stieg weiter), Weiter, volle Runde mit korrekter Rangliste, Runde 2, Reload und Wiederöffnen eines Rahmens mit identischem Stand; **0 `/api/`-Aufrufe im Spielrahmen**; der Connector-Start im Modus „Am Gerät“ bleibt lokal und zieht den Rahmen nicht in die Online-Lobby. Bewusst nicht getestet: realer Netzwerkabbruch (nur lokaler Connector), Online-Runde mit 4–9 Menschen, vollständige zweite Online-Runde und eine visuelle Abnahme per Screenshot. Keine Änderung an `arschloch.go` oder `bot_arschloch.go`.

**Nachtrag Baccara (29.11.2026):** `kartenspiele/baccara/baccara.html` ist mit eigener `baccara.css` und `baccara.js` auf **2.0 FERTIG** umgestellt. Das Spiel besitzt Startbildschirm, zwei lokale Spielarten (gegen einen Computer mit drei Stufen oder 2–6 Menschen am Gerät), drei Stilansichten, Pause/Resume/Stop und die vollständige Baccara-Mechanik (Bank legen, Ponte-Einsätze, Banco, Karten geben, Tableau, Gleichstand, Bankwechsel, Pleite/Ende). Online führt der Go-Server den Stand; der Rahmen ruft kein `/api/` auf, sondern bekommt ihn über `aktion("stand")` und meldet Absichten als `baccara:bank|setzen|banco|geben|karte|stehen|naechste|abgeben|reset|create|beitreten|bereit|start`. Getestet: API-Vertrag, Fehlercodes, `whenReady`, eingefrorenes `window.Baccara`, Kopien, Direktstart, Computer-Leicht/Mittel/Schwer (Bots legten 1,00 €/1,50 €/2,50 € und gaben die Karten), 2 und 6 Menschen, eine volle lokale Partie (27 Runden, Sieger Bert, genau ein `baccara:ende`), Pause/Resume/Stop, drei Stile, 320/390/1280 px ohne Querscrollen. Online mit zwei echten Browser-Sitzungen im selben Raum: Eröffnen, Beitritt, beide Bereit, Start, Bank legen, Einsatz, Karten geben, Abrechnung, Runde 2, Bankwechsel, ein weiterer Banco bis zum Spielende, „Neue Partie“ zurück in die Lobby, Reload und Wiederöffnen beider Rahmen mit identischem Stand; **0 `/api/`-Aufrufe im Spielrahmen**. Bewusst nicht getestet: realer Netzwerkabbruch (nur lokaler Connector), Online-Runde mit 3–6 Menschen und eine visuelle Abnahme per Screenshot. Keine Änderung an `baccara.go` oder `bot_baccara.go`.

**Nachtrag Cabo (30.11.2026):** `kartenspiele/cabo/cabo.html` ist mit eigener `cabo.css` und `cabo.js` auf **2.0 FERTIG** umgestellt. Das Spiel besitzt Startbildschirm, zwei lokale Spielarten (gegen 1–3 Computer mit drei Stufen oder 2–4 Menschen am Gerät), drei Stilansichten, Pause/Resume/Stop und die vollständige Cabo-Mechanik (vier Karten, zwei Startblicke, 7/8 anschauen, 9/10 spähen, 11/12 tauschen, Sätze, Cabo, Kamikaze, 101 Punkte). Online führt der Go-Server den Stand; der Rahmen ruft kein `/api/` auf, sondern bekommt ihn über `aktion("stand")` und meldet Absichten als `cabo:create|beitreten|bereit|start|anschauen|nehmen|ziehen|legen|abwerfen|peek|spy|swap|satz|cabo|naechste|reset`. Die Brücke reiht schnelle Aktionen ein und setzt den Online-Stand nicht bei jedem Poll zurück. Getestet: API-Vertrag und Fehlercodes (auch `unbekannte-aktion`), `whenReady`, eingefrorenes `window.Cabo`, Kopien, Direktstart, Computer-Leicht/Mittel/Schwer mit 2 und 3 Spielern, 2 und 4 Menschen am Gerät, Startblicke mit Sitzwechsel, Ziehen/Abwerfen, eine volle lokale Runde bis zur Wertung und „Neue Partie“, Pause/Resume/Stop, alle drei Stile (auch Stil-only), 320/1280 px ohne Querscrollen. Online mit zwei echten Browser-Sitzungen im selben Raum: Eröffnen, Beitritt, beide Bereit, Start, zwei Startblicke je Spieler, Ziehen und Abwerfen, Zugwechsel 0 → 1, Pause/Resume, Reload des Gasts mit Runde, Zug und den eigenen zwei bekannten Karten; **0 `/api/`-Aufrufe im Spielrahmen**. Bewusst nicht getestet: realer Netzwerkabbruch, eine vollständige Online-Runde bis Wertung/Ende, Online mit 3–4 Menschen und eine visuelle Abnahme per Screenshot. Keine Änderung an `cabo.go`.

**Nachtrag Mau Mau (30.11.2026):** `kartenspiele/maumau/maumau.html` ist mit eigener `maumau.css` und `maumau.js` auf **2.0 FERTIG** umgestellt. Das Spiel besitzt Startbildschirm, zwei lokale Spielarten (gegen 1–3 Computer mit drei Stufen oder 2–4 Menschen am Gerät), drei Stilansichten, Pause/Resume/Stop und die vollständige Mau-Mau-Mechanik (7/8 aussetzen, Bube mit Wunschfarbe, Ass als 8, MAU/Erwischt, Sieg bei leerer Hand). Online führt der Go-Server den Stand; der Rahmen ruft kein `/api/` auf, sondern bekommt ihn über `aktion("stand")` und meldet Absichten als `maumau:create|beitreten|bereit|start|ziehen|legen|behalten|farbe|mau|erwischen`. Die Brücke reiht Aktionen ein, hält den Zug bis MAU an und startet ihren Takt auch, bevor die Spiel-API geladen ist. Getestet: `node --check`, vollständige 2.0-API inklusive `whenReady` und Fehlercodes, Direktstart, Computer-Leicht/Mittel/Schwer mit 2 und 3 Spielern, 2–4 Menschen am Gerät, eine volle Bot-Partie (Sieg Du, 31 `tick`) und eine volle Viererrunde am Gerät (28 Übergaben, Sieger Spieler 2), 7-Effekt, Bube/Wunschfarbe, MAU ohne Strafe, Erwischt mit zwei Strafkarten, Pause/Resume/Stop, drei Stile, Startseite 320×568 ohne Überlauf, Spiel 390×844 ohne Überlauf; Online mit zwei echten Browser-Sitzungen: Eröffnen, Beitritt, Bereit, Start, echter Kartenzug, automatischer Zugwechsel, Reload des Gasts mit „Fortsetzen“ und vollständigem Stand. Bewusst nicht getestet: realer Netzwerkabbruch (nur lokaler Connector), Online-Runde mit 3–4 Menschen, eine vollständige Online-Runde bis zum Ende und eine visuelle Abnahme per Screenshot. Das Spiel selbst ruft kein `/api/` auf; der Server blieb unverändert.

**Nachtrag Poker (30.11.2026):** `kartenspiele/poker/poker.html` ist mit eigener `poker.css` und `poker.js` auf **2.0 FERTIG** umgestellt; die alte Online-Fassung liegt unter `sicherung/2026-11-30-poker-vor-2.0/poker.html`. Das Spiel besaß vorher keine 2.0-API, keinen lokalen Start und nur den Connector-Hinweis. Jetzt besitzt es einen eigenen Startbildschirm, zwei Spielarten (gegen 1–5 Computer mit drei Stufen oder 2–6 Menschen am Gerät mit Übergabeschirm), drei Stilansichten, Pause/Resume/Stop und die vollständige Texas-Hold'em-Mechanik aus `poker.go` (1000 Chips, Blinds 10/20 ct, 10-ct-Schritte, Flop/Turn/River, Seitenpötze, Showdown, Bot-Strategien). Online führt der Go-Server den Stand; der Spielrahmen ruft kein `/api/` auf, sondern erhält ihn über `aktion("stand")` und meldet Absichten als `poker:create|beitreten|bereit|start|fold|check|call|raise|allin|naechste|reset`. Getestet: `node --check`, HTML-IDs ohne Doppelung, API-Vertrag und Fehlercodes (u. a. `spielerzahl-muss-2-bis-6-sein`, unbekannter Modus/Stufe, Stil-only, Zustand nach fehlerhaftem Start unverändert), `whenReady`, eingefrorenes `window.Poker`, Direktstart, Computer-Leicht/Mittel/Schwer je eine Hand, eine volle 6er-Bot-Partie über 180 Hände und 1688 Aktionen bis zum Sieger Computer 4 (6000 Chips erhalten), eine 4-Menschen-Hotseat-Runde mit Übergaben, eine volle Zweierpartie bis `ende` und `reset` (59 Aktionen, 2000:0), Pause/Resume/Stop, drei Stile, Start 320×568/390×844 ohne Scrollen, Desktop 1280×800 und Spiel 320/390/1280 px ohne Querscrollen. Online mit zwei echten Browser-Sitzungen im Raum `TG-HALLE` (Spiel `TG-5469`): Eröffnen, Beitritt, beide Bereit, Start, Call/Raise/Check/Fold, Showdown, „Nächste Hand“, Pause/Resume, Reload des ersten Clients mit eigenem Blatt und vollständigem Stand, Connector-Stilwechsel `maedchen`/`buben`/`klassisch`, **0 `/api/`-Aufrufe im Spielrahmen** und sichtbarer Fehlertext „Du bist nicht an der Reihe.“. Bewusst nicht getestet: realer Netzwerkabbruch (nur lokaler Connector), eine vollständige Online-Partie bis `ende`/`reset`, Online mit 3–6 Menschen und eine visuelle Abnahme per Screenshot. Keine Änderung an `poker.go` oder `bot_poker.go`.

**Nachtrag Ship Captain Crew (29.11.2026):** `brettspiele/shipcrew/shipcrew.html` ist mit `shipcrew.js` auf **2.0 FERTIG** umgestellt: eigenes `window.ShipCaptainCrew`, Startbildschirm mit Spielart (Computer oder mehrere am Gerät), 2–6 Plätzen, drei Bot-Stufen, 1/3/5/10 Runden, drei Stilansichten, Pause/Resume/Stop und eigener lokaler Regel-Engine. Der Server bleibt für Online zuständig; die Connector-Brücke schiebt den Stand über `aktion("stand")` hinein, das Spiel meldet Absichten über `shipcaptaincrew:wurf|sichern|bestaetigen|weiter|neu|create|beitreten|bereit|start|modus`. Lokal: drei Runden mit einem Menschen und zwei Bots beendet, 18 Aktionen (`tick` 23), genau ein `shipcaptaincrew:ende`, sauberer Startbildschirm; Pause hielt `tick` bei 1, Resume setzte fort; drei Menschen am Gerät und ein 390-px-Durchlauf über die sichtbaren Knöpfe. Online: zwei echte Browser im selben Raum, Start über die Rahmen-Ereignisse, Pause nur im lokalen Rahmen (`tick` blieb stehen, B blieb aktiv), beide Spieler würfelten und beendeten die Runde, **0 `/api/`-Aufrufe im Spielrahmen**, genau ein Ende je Client, Neustart und Reload von B mit zwei Plätzen. Dabei behoben: Der Connector sandte das Resume-Ereignis `weiter` fälschlich als Serveraktion und erzeugte im aktiven Zug einen 409; er sendet es jetzt nur noch aus der Rundenübersicht. Lokal zusätzlich ein gezielter Sieg (Schiff/Kapitän/Maat nach zwei Würfen, Ladung 2, Endstand 2:0) mit genau einem `shipcaptaincrew:ende` und `grund:"gewonnen"`. Kein Commit, keine Veröffentlichung.

**Nachtrag Kniffel (29.11.2026):** `kniffel.html` ist mit eigener `css/kniffel.css` und `js/kniffel.js` auf **2.0 FERTIG** umgestellt: Startbildschirm, drei Stilansichten, 1–3 lokale Bots in drei Stufen, 2–6 Menschen am Gerät und Online über die Connector-Brücke. Lokal wurden API-Fehlerfälle, `whenReady`, eingefrorenes API-Objekt, Pause/Resume/Stop, Stil-only, 6 Menschen, 3 Bots und eine volle Partie gegen einen Bot geprüft (13/13 Felder, 118:103, genau ein `kniffel:ende`, Ergebnisdialog). Online mit zwei echten Browser-Kontexten im selben Raum: Eröffnen/Beitritt/Bereit/Start waren serverseitig vorbereitet, Anna und Ben würfelten und trugen ein (23 bzw. 19), der Zug wechselte 0 → 1 → 0; Neustart, Bereit und Start wurden über die Rahmen-Ereignisse ausgelöst. Der Spielrahmen machte **0 `/api/`-Aufrufe**. Startseite und Spieltisch passen bei 320 × 568 und 1280 × 800 ohne Überlauf. Kein Commit, keine Veröffentlichung.

**Nachtrag 29.11.2026:** Halma und Domino sind auf **2.0 FERTIG** nachgezogen (je Startbildschirm und Connector-Brücke; Domino zusätzlich mit drei Ansichten und lokalen Bot-Stufen). Domino wurde lokal mit einer vollen Runde gegen den Computer (Sieg 16 : 0, genau ein `domino:ende`), Pause/Resume, Übergabe zu zweit sowie online mit zwei Clients (Angebot, Beitritt, Bereit, Start, Zug `[0|1]`, Server `spiel`, `zug` 0 → 1, beide Rahmen `tick:1`) geprüft; 0 `/api/`-Aufrufe im Spiel, 0 Seitenfehler. Bei der Nachprüfung am selben Tag wurden tote Zustände entfernt, Pause für Endkappen gesperrt, der Online-Pausendialog auf „Weiterspielen“ reduziert und das Schließen bei Rundenende/neuer Runde ergänzt; A blieb während eines B-Zugs pausiert (`tick` 1 → 2). Halma: lokale 2.0-Abläufe und Online-Start/Zug synchron. Beide Startseiten passen ohne Scrollen bei 320 × 568 bis 1280 × 800.

**Nachtrag Gänsespiel (29.11.2026):** `gaensespiel.html` ist mit `css/gaensespiel.css` und `js/gaensespiel.js` auf **2.0 FERTIG** umgestellt: Startbildschirm mit zwei Spielarten (1–3 lokale Bots oder 2–4 Menschen am Gerät), drei Stilansichten, 63 Felder und die unveränderten Sonderfelder. Lokal wurden API-Fehlerfälle, 1/3 Bots, 2/4 Menschen, Pause/Resume, eine volle Runde gegen den Computer (Sieg Bot 1 auf Feld 63, genau ein `gaensespiel:ende`), „Nächste Runde“ und Stil-only geprüft; Startseite und Brett passen bei 320 × 568 bis 1280 × 800 ohne Scrollen. Online mit zwei echten Clients: Eröffnen, Beitritt, Bereit, Start, zwei Züge (Brücke 6 → 12), Pause von A während B zieht (`pausiert:true` bleibt, Dialog nur „Weiterspielen“), Weiter, UI-Wurf, volle Runde bis Feld 63 und Runde 2 (`tick:0`); je genau ein `gaensespiel:ende`, 0 `/api/`-Aufrufe im Spielrahmen, 0 Seitenfehler. Die Go-Dateien wurden bei der Nachprüfung am 29.11.2026 angefasst: `gaenseWuerfeln` prüft Status und Sitz vor dem Wurf, ein additives Feld `zuege` zählt die gültigen Würfe (der Verlauf ist nach zehn Einträgen gekappt), und die Brücke übergibt den Fehlerhinweis nur noch einmal; Abfragenummer und ein Standvergleich (Runde, `zuege`, Status) verhindern, dass ein älterer Stand den laufenden zurückdreht.

**Nachtrag Gänsespiel-Nachprüfung (29.11.2026):** Vier getrennte Browser-Kontexte im selben Raum: Eröffnen, drei Beitritte, vier Bereit, Start; vier Figuren und vier Spielerzeilen je Rahmen. B pausierte während A zog und blieb pausiert (`tick` 1); auf seinem Zug verweigerte das Spiel den Wurf (`spiel-laeuft-nicht`), nach „Weiterspielen“ lief es weiter. Die volle Partie endete auf Feld 63 (langer Lauf: 38 Würfe) mit genau einem `gaensespiel:ende` je Client; `tick` stand auf 38, obwohl der Verlauf bei 10 gekappt ist. „Nächste Runde“ setzte alle auf `runde:2`, `tick:0`, Feld 0; 0 `/api/`-Aufrufe im Spielrahmen, 0 Seitenfehler (eine erwartete 409-Konsole des absichtlich abgelehnten Beitritts ausgenommen). Die Brücke zeigt den Serverfehler eines abgelehnten Beitritts („Es gibt keine offene Runde.“) als Text im Rahmen an.

## 1. Statuskennzeichnung

| Status | Bedeutung |
|---|---|
| **2.0 FERTIG** | Schnittstelle vollständig implementiert und die Pflichtfunktionen im Test nachweislich ausgeführt. |
| **2.0 UNGETESTET** | Schnittstelle implementiert, aber nicht in allen vorgesehenen Abläufen getestet. |
| **2.0 TEILWEISE** | Teile der 2.0-Schnittstelle vorhanden, Vertrag oder Verhalten aber unvollständig. |
| **ALT** | Verwendet noch die bisherige Schnittstelle; keine eigene 2.0-API. |
| **UNKLAR** | Technischer Zustand konnte nicht eindeutig festgestellt werden. |

Ein Spiel gilt **nicht** allein wegen vorhandener Funktionen `start()`, `stop()` oder `zustand()` als 2.0 FERTIG. Entscheidend sind das tatsächlich vorhandene API-Objekt, die Pflichtfelder, die Rückgabeformen und die ausgeführten Abläufe.

## 2. Ergebnis der Inventur

Geprüft wurden **86 Seiten**: 84 Katalogspiele aus `spieldaten.js` sowie `malen/malen.html` und `pimmel/Super-Pimmelchen-61-Level-Einzeldatei.html`. Nicht als Spiele gezählt wurden reine Übersichts-, Service- und Fragendateien.

| Status | Anzahl |
|---|---:|
| 2.0 FERTIG | 36 |
| 2.0 UNGETESTET | 5 |
| 2.0 TEILWEISE | 0 |
| ALT | 45 |
| UNKLAR | 0 |
| **Gesamt** | **86** |

**Kurzfazit:** 41 Seiten besitzen ein echtes 2.0-API-Objekt. Davon sind 36 nach den durchgeführten Tests FERTIG, 5 UNGETESTET und 0 TEILWEISE. Von den 24 ursprünglichen FERTIG-Markierungen hatten 16 einen dokumentierten echten Spielablauf; 8 hatten keinen ausreichenden echten Spielablauf (nur Vertrag/Start/Stop/Pause oder eine Einzelaktion) und wurden zunächst herabgestuft. Nach der Nachprüfung sind 5 davon wieder FERTIG (Mensch ärgere dich nicht, Vier gewinnt, Mastermind, Memory, Gold Miner); Pac-Man, Super Pimmelchen und Voigt Zone bleiben UNGETESTET. Zusätzlich bleiben Labyrinth (Online nicht verdrahtet) und die Einzeldatei (kein Levelabschluss) UNGETESTET. Die übrigen 45 Seiten sind ALT; darunter 8 Würfelspiele, die sich den gemeinsamen Rahmen `TGW`/`WG` teilen und kein eigenes 2.0-Global besitzen.

## 3. Spiele mit 2.0-Schnittstelle

Alle 41 Seiten melden `version: "2.0.0"`, `bereit: true` und ein Promise aus `whenReady()`. Die Spalte „fehlend/Fehler“ nennt nur Abweichungen, die im Laufzeit-Contract-Test tatsächlich beobachtet wurden.

| Spiel | Pfad | Status | API | Startbild | Online | Bots | Direktstart | Fehlend/Fehler | Tests |
|---|---|---|---|---|---|---|---|---|---|
| **Arschloch** | `kartenspiele/arschloch/arschloch.html` | **2.0 FERTIG** | `window.Arschloch` / 2.0.0 | ja | ja | ja (2 Bots, drei Stufen) | Ja | keine erkannt | Lokal Computer/3/9 Menschen, volle Runde + Rangliste + Runde 2 (Tausch), Pause/Resume/Stop, drei Stile, 320/390/1280 px; Online 3 echte Browser, Eröffnen/Beitritt/Bereit/Start, drei Züge, Pause eines Clients, volle Runde + Runde 2, Reload/Reconnect, 0 `/api/` im Rahmen (29.11.2026) |
| **Baccara** | `kartenspiele/baccara/baccara.html` | **2.0 FERTIG** | `window.Baccara` / 2.0.0 | ja | ja | ja (1 Bot, drei Stufen) | Ja | keine erkannt | Lokal Computer (Leicht/Mittel/Schwer), 2–6 Menschen am Gerät, Bank legen/setzen/geben/fünf entscheiden, volle Partie bis Ende (27 Runden, genau ein `baccara:ende`), Pause/Resume/Stop, drei Stile, 320/390/1280 px; Online 2 echte Browser, Eröffnen/Beitritt/Bereit/Start, Bank, Einsatz, Karten, vier Runden bis Ende, Neue Partie, Reload/Reconnect beider Tabs, 0 `/api/` im Rahmen (29.11.2026) |
| **Cabo** | `kartenspiele/cabo/cabo.html` | **2.0 FERTIG** | `window.Cabo` / 2.0.0 | ja | ja | ja (1–3 Bots, drei Stufen) | Ja | keine erkannt | Lokal Computer (Leicht/Mittel/Schwer), 2–4 Menschen am Gerät, Startblicke/Sitzwechsel, Ziehen/Abwerfen, volle Runde bis Wertung + Neue Partie, Pause/Resume/Stop, drei Stile, 320/1280 px; Online 2 echte Browser, Eröffnen/Beitritt/Bereit/Start, zwei Startblicke, Zugwechsel, Pause/Resume, Reload/Reconnect, 0 `/api/` im Rahmen (30.11.2026) |
| **Mau Mau** | `kartenspiele/maumau/maumau.html` | **2.0 FERTIG** | `window.MauMau` / 2.0.0 | ja | ja | ja (1–3 Bots, drei Stufen) | Ja | keine erkannt | Lokal Computer (Leicht/Mittel/Schwer), 2–4 Menschen am Gerät, volle Bot-Partie (31 `tick`), volle Viererrunde am Gerät (28 Übergaben), 7/B/MAU/Erwischt, Pause/Resume/Stop, drei Stile, Start 320 px ohne Scrollen, Spiel 390 px; Online 2 echte Browser, Start, Zugwechsel, Reload/„Fortsetzen“ mit vollem Stand (30.11.2026) |
| **Poker** | `kartenspiele/poker/poker.html` | **2.0 FERTIG** | `window.Poker` / 2.0.0 | ja | ja | ja (1–5 Bots, drei Stufen) | Ja | keine erkannt | Lokal Computer Leicht/Mittel/Schwer (je eine Hand), Hotseat 4, volle 6er-Bot-Partie (180 Hände, 1688 Aktionen, Gewinner Computer 4), Ende/Reset, Pause/Resume/Stop, drei Stile, Start 320×568/390×844, Spiel 320/390/1280 px ohne Querscrollen; Online 2 echte Browser, Eröffnen/Beitritt/Bereit/Start, Call/Check/Raise/Fold, Showdown, Nächste Hand, Pause/Resume, Reload/Reconnect, 0 `/api/` im Rahmen (30.11.2026) |
| **SKYJO** | `kartenspiele/skyjo/skyjo.html` | **2.0 FERTIG** | `window.Skyjo` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Solitär** | `kartenspiele/solitaer/solitaer.html` | **2.0 FERTIG** | `window.Solitaer` / 2.0.0 | ja | nein | nein | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **UNO** | `kartenspiele/uno/uno.html` | **2.0 FERTIG** | `window.Uno` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Zustand vor/nach Start geprüft (`startbildschirm` true→false→true); Start/Stop/Pause/Resume ohne Fehler |
| **10.000** | `brettspiele/zehntausend/zehntausend.html` | **2.0 FERTIG** | `window.Zehntausend` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Chicago** | `brettspiele/chicago/chicago.html` | **2.0 FERTIG** | `window.Chicago` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Pig** | `brettspiele/pig/pig.html` | **2.0 FERTIG** | `window.Pick` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Backgammon** | `brettspiele/backgammon/backgammon.html` | **2.0 FERTIG** | `window.Backgammon` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Dame** | `brettspiele/dame/dame.html` | **2.0 FERTIG** | `window.Dame` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Das verrückte Labyrinth** | `brettspiele/verruecktes-labyrinth/verruecktes-labyrinth.html` | **2.0 UNGETESTET** | `window.Labyrinth` / 2.0.0 | ja | nein (online-sync.js fehlt) | ja | Ja | Online-Wiedereintritt nicht verdrahtet: aktuelle HTML lädt `online-sync.js` nicht, `TG_ONLINE_SPIEL` leer, keine `/api/labyrinth`-Aufrufe | Contract + Direktstart; lokaler Einschub ok (tick 1, danach Phase ziehen), ein getestetes Ziehen abgelehnt; Online nicht eingebunden (29.11.2026) |
| **Go** | `brettspiele/go/go.html` | **2.0 FERTIG** | `window.Go` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | `startbildschirm()` liefert `{ok,startbildschirm}`; `start("text")` abgelehnt; Start/Stop/Pause/Resume + Rückkehr geprüft |
| **Mensch ärgere dich nicht** | `brettspiele/menschaerger/menschaerger.html` | **2.0 FERTIG** | `window.MenschAergereDichNicht` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start, Figur 0→6, Sieg mit [41,42,43,39] + Figur 4, `beendet:true`, `sieger:0`, Neustart (29.11.2026) |
| **Mühle** | `brettspiele/muehle/muehle.html` | **2.0 FERTIG** | `window.Muehle` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Reversi** | `brettspiele/reversi/reversi.html` | **2.0 FERTIG** | `window.Reversi` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | `startbildschirm()` liefert `{ok,startbildschirm}`; `start("text")` abgelehnt; Start/Stop/Pause/Resume + Rückkehr geprüft |
| **Risiko – Welt erobern** | `brettspiele/risiko/risiko.html` | **2.0 FERTIG** | `window.Risiko` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | `zustand()` vor dem Start ohne Ausnahme; Start/Pause/Resume/Stop; Online: zwei Browser, Raum, Bereit, echter `setze`-Zug (`amazonien`), Serverversion 5, Reconnect von B mit identischem Stand (29.11.2026) |
| **Schach** | `brettspiele/schach/schach.html` | **2.0 FERTIG** | `window.Schach` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | `startbildschirm()` liefert `{ok,startbildschirm}`; `start("text")` abgelehnt; Start/Stop/Pause/Resume + Rückkehr geprüft |
| **Schiffe versenken** | `brettspiele/schiffe/schiffe.html` | **2.0 FERTIG** | `window.SchiffeVersenken` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Tic Tac Toe** | `brettspiele/tictac/tictactoe.html` | **2.0 FERTIG** | `window.TicTacToe` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Vier gewinnt** | `brettspiele/viergewinnt/viergewinnt.html` | **2.0 FERTIG** | `window.VierGewinnt` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Lokal 7 Züge, Rot gewinnt senkrecht in Spalte 0, Neustart (29.11.2026) |
| **Mastermind** | `brettspiele/mastermind/mastermind.html` | **2.0 FERTIG** | `window.Mastermind` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Solo, falscher Ratezug (3 schwarz), geheimer Code (4 schwarz), Sieg, Neustart (29.11.2026) |
| **Memory** | `brettspiele/memory/memory.html` | **2.0 FERTIG** | `window.Memory` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | 8 Paare, alle gefunden, 8:0, Sieg, Neustart (29.11.2026) |
| **Halma** | `brettspiele/halma/halma.html` | **2.0 FERTIG** | `window.Halma` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Lokaler Zug, Pause/Resume, Solo-Bot, Knobel-Sieg; Online Tisch/Beitritt/Bereit/Start/Zug synchron (29.11.2026) |
| **Domino** | `brettspiele/domino/domino.html` | **2.0 FERTIG** | `window.Domino` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Volle Runde gegen den Computer (Sieg 16:0), Pause/Resume (auch Bot und Endkappen), zu zweit mit Übergabe, Online Start/Zug/Pause über Polls synchron (29.11.2026) |
| **Gänsespiel** | `brettspiele/gaensespiel/gaensespiel.html` | **2.0 FERTIG** | `window.Gaensespiel` / 2.0.0 | ja | ja | ja (1–3, reines Würfeln) | Ja | keine erkannt | Lokal 1–3 Bots/2–4 Menschen, volle Runde bis Feld 63, Pause/Resume, Stil-only, 320–1280 px; Online zwei Clients, Beitritt/Bereit/Start, zwei Züge, Pause eines Clients über B-Zug, volle Runde und Runde 2; Nachprüfung mit vier Clients: Pause bleibt, je ein Ende, Runde 2, 38 Würfe und `tick` 38 bei Verlauf 10 (29.11.2026) |
| **Kniffel** | `brettspiele/kniffel/kniffel.html` | **2.0 FERTIG** | `window.Kniffel` / 2.0.0 | ja | ja | ja (1–3, drei Stufen) | Ja | keine erkannt | Lokal 6 Menschen/3 Bots, Halten/Würfeln/Eintragen, Pause/Resume/Stop, Stil-only, volle Partie 13/13 (118:103, ein `kniffel:ende`), 320–1280 px; Online zwei Browser, Beitritt/Bereit/Start, Wurf/Eintrag 23:19 und Zugwechsel 0→1→0, Neustart, 0 `/api/` im Rahmen; Nachprüfung: 13/13 (111:173), Pause `tick` 3→6, Online 12:15, Rahmen-Reload, Neu-Knopf (29.11.2026) |
| **Ship Captain Crew** | `brettspiele/shipcrew/shipcrew.html` | **2.0 FERTIG** | `window.ShipCaptainCrew` / 2.0.0 | ja | ja | ja (1–5, drei Stufen) | Ja | keine erkannt | Lokal 3 Runden mit 2 Bots (18 Aktionen, `tick` 23, ein `shipcaptaincrew:ende`), Pause/Resume, 3 Menschen, 390 px; Online 2 Browser, Start über Rahmen, beide Züge, ein Ende je Client, 0 `/api/` im Rahmen, Neustart, Reload (29.11.2026) |
| **Scherzshow** | `quizshow/quizshow.html` | **2.0 FERTIG** | `window.Scherzshow` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Arkanoid** | `arkanoid/arkanoid.html` | **2.0 FERTIG** | `window.Arkanoid` / 2.0.0 | ja | nein | nein | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Frogger** | `frogger/frogger.html` | **2.0 FERTIG** | `window.Frogger` / 2.0.0 | ja | nein | nein | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Gold Miner** | `goldminer/goldminer.html` | **2.0 FERTIG** | `window.GoldMiner` / 2.0.0 | ja | nein | nein | Ja | keine erkannt | 20 Hakenzüge, 9 Treffer, 1391 Punkte, Pause/Resume/Neu (29.11.2026) |
| **Pac-Man** | `pacman/pacman.html` | **2.0 UNGETESTET** | `window.PacMan` / 2.0.0 | ja | nein | nein | Ja | Testlücke: kein Level/Game-over | 2 Richtungsaktionen, tick 110, 70 Punkte, Pause/Resume/Neu; kein Level/Game-over (29.11.2026) |
| **Pong** | `pong/pong.html` | **2.0 FERTIG** | `window.Pong` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Super Pimmelchen** | `pimmel/spimmel.html` | **2.0 UNGETESTET** | `window.SuperPimmelchen` / 2.0.0 | ja | nein | nein | Ja | Testlücke: kein Level/Game-over | 6 Schritte, tick 6, Länge 7, 60 Punkte, Pause/Resume/Stop; kein Level (29.11.2026) |
| **Voigt Zone** | `zone/voigtzone.html` | **2.0 UNGETESTET** | `window.VoigtZone` / 2.0.0 | ja | nein | nein | Ja | Testlücke: keine Runde/kein Level/kein Ergebnis | 2 Richtungsaktionen, tick 56, Pause/Resume/Stop; Prozent blieb 0; keine Runde (29.11.2026) |
| **Doodle Jump** | `doodlejump/doodlejump.html` | **2.0 FERTIG** | `window.DoodleJump` / 2.0.0 | ja | ja | ja | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Malen** | `malen/malen.html` | **2.0 FERTIG** | `window.Malen` / 2.0.0 | ja | ja | nein | Ja | keine erkannt | Start/Stop/Pause/Resume, Startbildschirm und – soweit vorhanden – Online geprüft; echter Spielablauf dokumentiert (siehe 6.6) |
| **Super-Pimmelchen (Einzeldatei)** | `pimmel/Super-Pimmelchen-61-Level-Einzeldatei.html` | **2.0 UNGETESTET** | `window.SuperPimmelchen` / 2.0.0 | ja | nein | nein | Ja | kein Levelabschluss/Game-over getestet | 6 Schritte, tick 6, Länge 7, 60 Punkte, Pause/Resume/Stop; harmloser 404 `/zurueck.js` (29.11.2026) |

## 4. ALT-Spiele ohne eigene 2.0-API

Diese Seiten wurden geladen und auf ein 2.0-API-Objekt geprüft. Sie besitzen keines. `TGW`/`WG` ist der gemeinsame Rahmen der acht Würfelspiele, kein 2.0-Namensraum. „Bots“ ist hier aus Katalog/UI abgeleitet und **nicht** im laufenden Spiel getestet. „Direktstart“ meint den lokalen Start ohne Connector, nicht den 2.0-Ablauf: **42 ja, 3 nein, 0 UNKLAR** (30.11.2026, Quelltext und Chromium-Test; Gänsespiel, Ship Captain Crew, Arschloch, Cabo, Mau Mau und Poker sind inzwischen **2.0 FERTIG** und nicht mehr in dieser ALT-Tabelle). Der frühere Smoke-Test über 47 ALT-Seiten (Start, eine Aktion, 390 px) bestand; die Zählung stammt aus der Zeit vor der Ship-Crew-Migration.

| Spiel | Pfad | Status | Schnittstelle | Startbild | Online | Bots | Direktstart | Fehlend/Fehler | Tests |
|---|---|---|---|---|---|---|---|---|---|
| Sechsundsechzig | `kartenspiele/sechsundsechzig/sechsundsechzig.html` | **ALT** | keine 2.0-API | nur Connector-Hinweis | ja (alte Brücke) | nein (Katalog) | nein (nur Connector) | gesamte 2.0-API fehlt | Seite lädt; nur Connector-Hinweis; 2.0-Test nicht anwendbar |
| 17 und 4 | `kartenspiele/siebzehn/siebzehn.html` | **ALT** | keine 2.0-API | nur Connector-Hinweis | ja (alte Brücke) | nein (Katalog) | nein (nur Connector) | gesamte 2.0-API fehlt | Seite lädt; nur Connector-Hinweis; 2.0-Test nicht anwendbar |
| 31 Schwimmen | `kartenspiele/schwimmen/schwimmen.html` | **ALT** | keine 2.0-API | ja (Startknopf) | ja (alte Brücke) | nein (Katalog) | ja (lokaler Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Lügen Mäxchen | `brettspiele/maexchen/maexchen.html` | **ALT** | keine 2.0-API | nur Connector-Hinweis | ja (alte Brücke) | ja (Katalog) | nein (nur Connector) | gesamte 2.0-API fehlt | Seite lädt; nur Connector-Hinweis; 2.0-Test nicht anwendbar |
| Der Turm | `wuerfelspiele/der-turm.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Eins bis Sechzehn | `wuerfelspiele/eins-bis-sechzehn.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Fenster würfeln | `wuerfelspiele/fenster.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Rentmeister | `wuerfelspiele/rentmeister.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Streichhölzer auswürfeln | `wuerfelspiele/streichhoelzer.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Teure Sieben | `wuerfelspiele/teure-sieben.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Unter oder über sieben | `wuerfelspiele/unter-oder-ueber.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Würfelpoker | `wuerfelspiele/wuerfelpoker.html` | **ALT** | `TGW`/`WG` (gemeinsam) | ja (Startknopf) | ja (alte Brücke) | ja (Katalog) | ja (Rahmen-Startknopf) | kein eigenes 2.0-Global; gemeinsamer Würfelrahmen | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Bingo | `brettspiele/bingo/bingo.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (lokaler Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Hold the Line | `brettspiele/hold/holdtheline.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Käsekästchen | `brettspiele/kaesekaestche/kaesekaestche.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Kalaha | `brettspiele/kalaha/kalaha.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Mahjong | `brettspiele/mahjong/mahjong.html` | **ALT** | keine 2.0-API | ja (Levelauswahl) | nein | nein (Katalog) | ja (Levelauswahl) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Schlangen und Leitern | `brettspiele/schlangen/schlangen.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (Lokal starten) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Sim | `brettspiele/sim/sim.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| 1×1-Training | `1x1/1x1.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (Modus-/Levelauswahl) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Bejeweled | `bejeweled/bejeweled.html` | **ALT** | keine 2.0-API | ja (Startknopf) | nein | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Galgenmännchen | `brettspiele/galgen/galgen.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (Spiel starten) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Lights Out | `lightsout/lightsout.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Minensucher | `minesweeper/minesweeper.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Paare finden | `brettspiele/paare/paare.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (SPIEL STARTEN) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| 15-Puzzle | `puzzle15/puzzle15.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| SameGame | `samegame/samegame.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Sokoban | `sokoban/sokoban.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Steine-Solitär | `brettspiele/solitaer/solitaer.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| 21 Streichhölzer | `brettspiele/streichholzspiel/streichholzspiel.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Sudoku | `sudoku/sudoku.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Wortsuche | `brettspiele/wortsuche/wortsuche.html` | **ALT** | keine 2.0-API | ja | ja (alte Brücke) | nein (Katalog) | ja (Spiel starten) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Acia | `acia/acia.html` | **ALT** | keine 2.0-API | ja (Startknopf) | nein | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Bubble Shooter | `bubbleshooter/bubbleshooter.html` | **ALT** | keine 2.0-API | ja (Startknopf) | ja (alte Brücke) | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Flappy Bird | `flappybird/flappybird.html` | **ALT** | keine 2.0-API | ja (Levelauswahl) | nein | nein (Katalog) | ja (Levelauswahl) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Snake | `snake/snake.html` | **ALT** | keine 2.0-API | ja (Startknopf) | ja (alte Brücke) | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Space Invaders | `invaders/invaders.html` | **ALT** | keine 2.0-API | ja (Startknopf) | nein | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Tetris | `tetris/tetris.html` | **ALT** | keine 2.0-API | nein (startet direkt) | ja (alte Brücke) | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Tron | `tron/tron.html` | **ALT** | keine 2.0-API | ja (Startknopf) | ja (alte Brücke) | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Bomberman | `bomberman/bomberman.html` | **ALT** | keine 2.0-API | ja (Startknopf) | ja (alte Brücke) | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Flipper | `flipper/flipper.html` | **ALT** | keine 2.0-API | ja (Startknopf) | nein | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Labyrinth Plus! | `brettspiele/labyrinth/labyrinth.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |
| Tower Bloxx | `towerbloxx/towerbloxx.html` | **ALT** | keine 2.0-API | ja (Startknopf) | nein | nein (Katalog) | ja (Startknopf) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Durst | `durst/durst.html` | **ALT** | keine 2.0-API | ja | nein | nein (Katalog) | ja (Startknopf/Levelwahl) | gesamte 2.0-API fehlt | Seite lädt; Startansicht/Startknopf erkannt; 2.0-Test nicht anwendbar |
| Rotlicht | `rotlicht/rotlicht.html` | **ALT** | keine 2.0-API | nein (startet direkt) | nein | nein (Katalog) | ja (sofort) | gesamte 2.0-API fehlt | Seite lädt; beginnt ohne Startbildschirm; 2.0-Test nicht anwendbar |

## 5. Verwendete Schnittstellenfunktionen

Bei den 36 2.0-Seiten wurden diese Pflichtfunktionen vorgefunden und aufrufbar geprüft:

| Funktion/Feld | Vorkommen | Befund |
|---|---|---|
| `name`, `version`, `bereit` | 36/36 | vorhanden; `version` jeweils `2.0.0` |
| `whenReady()` | 36/36 | Promise löst sich; kein Timeout im Contract-Test |
| `start(konfiguration)` | 36/36 | vorhanden; bei Go/Reversi wird ein String fälschlich akzeptiert |
| `einstellungen()` | 36/36 | vorhanden |
| `zustand()` | 36/36 | vorhanden; Risiko wirft vor dem Start; UNO ohne `startbildschirm` |
| `startbildschirm()` | 36/36 | vorhanden; Go/Reversi/Schach liefern boolean statt `{ok:…}` |
| `stop()` | 36/36 | vorhanden; Rückkehr zum Startbildschirm geprüft |
| `pause()` / `resume()` | 36/36 | vorhanden; im laufenden Zustand ausgeführt |
| `aktion(name, daten)` | 36/36 | vorhanden; unbekannte Aktion wird mit `{ok:false, fehler:"unbekannte-aktion"}` beantwortet |

Arschloch ist seit dem 29.11.2026 die 37. 2.0-Seite; Baccara folgt als 38. 2.0-Seite und wurde mit demselben Pflichtfunktionssatz separat geprüft (`name`, `version`, `bereit`, `whenReady`, `start`, `einstellungen`, `zustand`, `startbildschirm`, `stop`, `pause`, `resume`, `aktion`).

Die ALT-Seiten besitzen diese 2.0-Funktionen nicht. Bei den acht Würfelspielen übernimmt `TGW`/`WG` die gemeinsame Bedienung, aber ohne 2.0-Version, `whenReady()`, `zustand()` oder `aktion()`.

## 6. Behobene 2.0-Vertragsfehler (29.11.2026)

### 6.1 Risiko – `zustand()` vor dem Start

- Vorher: `brettspiele/risiko/risiko.html` warf nach dem Laden in `zustand()` `TypeError: Cannot read properties of undefined (reading 'besitzer')`, weil `S.gebiete` vor der Partie noch leer war.
- Jetzt prüft `gebieteVon()` das Gebietsobjekt (`var g = S.gebiete && S.gebiete[id]`) und überspringt fehlende Einträge.
- Retest: initial `{laeuft:false,startbildschirm:true,phase:"aufstellen",spieler:[]}` ohne Ausnahme; nach `start()` `laeuft:true,startbildschirm:false`; `pause()`/`resume()`/`stop()` und Rückkehr zum Startbildschirm erfolgreich.
- Status jetzt **2.0 FERTIG**. Der Online-Wiedereintritt wurde in diesem Retest nicht erneut geprüft.

### 6.2 UNO – `startbildschirm` im Zustand

- `zustandApi()` setzt jetzt `startbildschirm = !s || s.status === "invited" || s.phase === "start"` und liefert das Feld im Zustandsobjekt.
- Retest: initial `startbildschirm:true`, `phase:"start"`; nach `start()` `startbildschirm:false`, `phase:"spielen"`, drei Spieler; `pause()`/`resume()` erfolgreich; nach `stop()` wieder `startbildschirm:true`.
- Status jetzt **2.0 FERTIG**.

### 6.3 Go, Reversi und Schach – Rückgabe von `startbildschirm()`

- `startbildschirm()` liefert bei allen drei Spielen jetzt `{ok:true, startbildschirm:<boolean>}` statt eines nackten Booleans.
- Bei Go und Reversi lehnt `start()` zusätzlich Nicht-Objekte mit `{ok:false, fehler:"konfiguration-muss-objekt-sein"}` ab; `start("kein-objekt")` wurde geprüft.
- Retest je Spiel: initial `{ok:true,startbildschirm:true}`, nach `start({})` `false`, nach `stop()` wieder `true`; `pause()`/`resume()` erfolgreich; keine Seitenfehler.
- Status jetzt **2.0 FERTIG**.

### 6.4 Labyrinth und Einzeldatei

- `Das verrückte Labyrinth` hat die vollständige 2.0-API. Ein lokaler Einschub lief (tick 1, danach Phase `ziehen`), ein getestetes Ziehen wurde jedoch abgelehnt. Die aktuelle HTML-Datei lädt außerdem `online-sync.js` nicht: `window.TG_ONLINE_SPIEL` bleibt leer, `#onlineLeiste`/`#fernLeiste` fehlen, und es gibt keine `/api/labyrinth`-Aufrufe; der Online-Wiedereintritt ist damit nicht verdrahtet und nicht testbar. Status **2.0 UNGETESTET**.
- `Super-Pimmelchen (Einzeldatei)` ist eine separate 2.0.0-Datei. Contract, Direktstart und 6 Spielschritte liefen; ein Levelabschluss/Game-over und ein eigener Regressionstest fehlen. Status **2.0 UNGETESTET**.

### 6.5 Dokumentationsabweichung

`SPIELE-SCHNITTSTELLE.md` nennt für Super Pimmelchen noch die Referenz `1.1.0`. Die tatsächlich geladene Seite `pimmel/spimmel.html` meldet `version: "2.0.0"` und besitzt die vollständige 2.0-API. Die Spezifikationsreferenz ist damit veraltet; die Seite wurde in dieser Inventur nicht verändert.

### 6.6 Strenge FERTIG-Prüfung (29.11.2026)

Maßstab: **2.0 FERTIG** nur, wenn zusätzlich zum API-Vertrag und Start/Stop/Pause ein echter Spielablauf dokumentiert ist – eine Partie/Runde, mehrere Spielaktionen oder ein erreichtes Spielergebnis. Reine Lade-, Vertrags- und Startbildschirmtests reichen nicht.

**Von den 24 ursprünglichen FERTIG-Markierungen bestätigt (16):**

| Spiel | Dokumentierter echter Ablauf |
|---|---|
| SKYJO | Vollständige 4-Spieler-Partie (1 Mensch, 3 Bots) über 2 Runden bis „Bot 1 gewinnt!“, zusätzlich 2-Spieler-Partie |
| Solitär | TriPeaks: 7 Verluste und ein Gewinn in 51 Zügen; Klondike-Nachziehen, Undo und Neustart |
| 10.000 | Vollständige Online-Partie sowie lokale Runden |
| Chicago | Vollständige lokale Partie und Bot-Partien auf allen drei Stufen |
| Pig | Zwei volle Runden gegen den schweren Bot bis 100 Punkte/`pick:ende` |
| Backgammon | Vollständige lokale Partie über 178 Züge bis 15 : 0; Online-Partie über 117 Aktionen |
| Dame | Vollständige lokale Partie über 47 Züge, Kettenzüge, Online-Zug und Gegenantwort |
| Mühle | Vollständige lokale Partie über 54 Halbzüge inklusive Mühlen und Springen |
| Schiffe versenken | Ganze Bot-Partie (91 Schüsse, verloren) und Zwei-Spieler-Partie mit 15 Treffern |
| Tic Tac Toe | 57/73/78/35/16 Prüfungen inklusive Sieg, Remis, Bot und Online-Synchronisierung |
| Scherzshow | Vollständige Runden bis „ende“ in allen Modi sowie Online-Runde mit zwei Sitzungen |
| Arkanoid | Bis Game over gespielt (3 → 2 → 1 → 0 Leben), Neustart mit 3 Leben |
| Frogger | 118 Prüfungen inklusive Bewegung, Pause, Level neu und Game over |
| Pong | Lokale Partie 7 : 6 und echte Online-Partie 7 : 0 bis zum Ergebnis |
| Doodle Jump | Game over bei 27 m und 180-s-Bot-Lauf (329 m, Stufe 3) |
| Malen | 44/44 Direktstart-Prüfungen und 21/21 Connector-Prüfungen mit echten Strichen |

**Auf 2.0 UNGETESTET herabgestuft (8, damals; Nachprüfung unten):**

| Spiel | Testlücke |
|---|---|
| Mensch ärgere dich nicht | Nur eine erzwungene Einzelaktion (`figur 1`: 0→6), keine vollständige Partie |
| Vier gewinnt | Kein Zug, kein Sieg/Remis, kein Neustart |
| Mastermind | Kein Code, kein Ratezug, kein Ergebnis |
| Memory | Kein Aufdecken, kein Kartenpaar, kein Spielende |
| Gold Miner | Kein Hakenzug, kein Treffer, kein Levelabschluss |
| Pac-Man | Kein Level, keine Frucht, keine Kollision, kein Game-over |
| Super Pimmelchen | Nur ein einzelner `richtung`-Schritt, kein Level/Game-over |
| Voigt Zone | Keine Runde, kein Level, kein Ergebnis |

**Nachprüfung der 8 herabgestuften Spiele (29.11.2026):** Neun lokale 2.0-Browsertests (die acht plus Einzeldatei) liefen mit echten Aktionen; 9/9 bestanden. Fünf Spiele erfüllen den Maßstab jetzt und stehen wieder auf **2.0 FERTIG**: Mensch ärgere dich nicht (Sieg), Vier gewinnt (Sieg), Mastermind (Sieg), Memory (8 Paare, Sieg) und Gold Miner (20 Hakenzüge, 1391 Punkte). Drei bleiben **2.0 UNGETESTET**, weil nur ein Teilablauf ohne Level/Game-over belegt ist: Pac-Man (70 Punkte), Super Pimmelchen (60 Punkte) und Voigt Zone (keine Runde). Die Einzeldatei bleibt ebenfalls UNGETESTET.

Die fünf zuletzt gefixten Spiele (UNO, Go, Reversi, Schach, Risiko) bleiben FERTIG; für sie sind ebenfalls echte Partien bzw. Spielaktionen dokumentiert, nicht nur der Vertrags-Retest.

### 6.7 ALT: Startbildschirm und Direktstart (29.11.2026)

Geprüft wurden alle **53 ALT-Seiten** (Stand vor der Gänsespiel- und Kniffel-Migration) anhand der Seite und eines kurzen Chromium-Laufs gegen `127.0.0.1:8845`; wo ein lokaler Startknopf vorhanden war, wurde er gedrückt. „Direktstart“ heißt: Die Seite lässt sich ohne Connector lokal starten. Die Spalte **Startbild** ist vollständig: 15 × nein (startet direkt), 34 × ja (davon 19 Startknopf, 12 allgemein, 2 Levelauswahl, 1 Cabo nur Connector) und 6 × nur Connector-Hinweis; keine Zeile mehr „nicht geprüft“.

- **48 × ja:** 15 × sofort ohne Startbildschirm, 33 × über lokalen Startknopf, Level- oder Modusauswahl (darunter die acht Würfelspiele über „Partie starten“).
- **3 × nein (nur Connector):** Sechsundsechzig, 17 und 4, Lügen Mäxchen. Baccara ist seit dem 29.11.2026 direkt startbar und 2.0 FERTIG; Ship Captain Crew ebenfalls.
- **0 × UNKLAR.** Für alle 53 Zeilen ist der Direktstart eindeutig bestimmt; `Cabo` wurde von „ja“ auf „nein (Startknopf nur im Connector)“ präzisiert. Der Smoke-Test am 29.11.2026 bestand für alle **46** lokal startbaren Seiten: geladen, Start ausgelöst, eine Aktion ausgelöst, 390 px ohne horizontalen Überlauf. 44 Seiten zeigten einen Neustart-/Zurück-Knopf; 44 wurden geklickt, 35 mit sichtbarer Wirkung. Vier Seiten (Gänsespiel, Käsekästchen, Mahjong, Schlangen) hatten keinen solchen Knopf.
- **Cabo „Gegen Computer“:** kein lokaler Bot. `#btnSolo` ruft `tu("solo")`; `tu()` kehrt ohne `ONLINE` sofort zurück (0 `/api/cabo`-Aufrufe), der Startbildschirm bleibt stehen. Im Connector-Raum legt `caboHandler` bei `action=solo` einen zweiten Sitz mit `Bot:true` an; `caboBotSchritt` spielt ihn serverseitig. `TestBotCaboRoute` ist grün (Computer schaut sich 2 Karten an). Die UI wurde am 29.11.2026 korrigiert: ohne Connector ist `#wahl` ausgeblendet und `#btnCreate`/`#btnSolo` sind deaktiviert; der Browser-Test zeigt `wahl:false`, `create:false`, `solo:false`, Start sichtbar, 0 `/api/cabo`-Aufrufe. Die Änderung ist in Homepage und GitHub byte-gleich; die Spielelogik wurde nicht geändert.

## 7. Durchgeführte Tests

| Test | Umfang | Ergebnis |
|---|---|---|
| Seiten-Ladetest | 86/86 Seiten, headless Chromium | alle geladen, keine Ladefehler |
| API-Erkennung | 86 Seiten | 37 echte 2.0-Objekte, 49 ALT |
| Contract-Test | 35 2.0-Seiten | `whenReady`, `einstellungen`, `zustand`, `start`, `pause`, `resume`, `stop`, `startbildschirm`, `aktion` aufgerufen; fünf Abweichungen behoben und erneut geprüft |
| Vertragsfehler-Retest | Risiko, UNO, Go, Reversi, Schach | 5/5 bestanden: Zustand vor dem Start, `startbildschirm` im Zustand, Objekt-Rückgaben, `start("text")` abgelehnt; keine Seitenfehler |
| Strenge FERTIG-Prüfung | 24 ursprüngliche FERTIG-Markierungen | 16 mit dokumentierter Spielrunde/Spielaktion bestätigt; 8 ohne ausreichenden Spielablauf (nur Vertrag/Start/Stop/Pause bzw. Einzelaktion) → auf **2.0 UNGETESTET** herabgestuft |
| ALT-Direktstart | 53 ALT-Seiten (vor Gänsespiel-Migration) | 46 ohne Connector lokal startbar (15 sofort, 33 über Start-/Level-/Modusauswahl); 7 nur über Connector; 0 UNKLAR |
| 2.0-Lokalnachtest | 8 herabgestufte + Einzeldatei | 9/9 bestanden: echte Aktionen/Siege; 5 Spiele wieder FERTIG, 3 + Einzeldatei weiter UNGETESTET |
| Labyrinth lokal | 2.0-API im Browser | Einschub ok (tick 1, danach Phase `ziehen`); ein getestetes Ziehen abgelehnt; kein Level/Ergebnis |
| Connector-ALT | 5 Seiten: Poker, Sechsundsechzig, 17 und 4, Lügen Mäxchen, Cabo (Baccara und Ship Captain Crew sind seit 29.11.2026 2.0 FERTIG) | historischer PASS in 11,827 s: u. a. 9 Baccara- und 9 Poker-Partien, je 4 Sechsundsechzig/17-und-4-Partien; Cabo-Raum + Multiplayer |
| Arschloch | lokal Computer/3/9 Menschen; online 3 Browser | Lokal volle Runde (Rangliste, Runde 2 mit Tausch), Bots Leicht/Mittel/Schwer zogen, Pause/Resume/Stop, drei Stile, 320/390/1280 px; online Eröffnen/Beitritt/Bereit/Start, drei Züge, Pause eines Clients, volle Runde + Runde 2, Reload/Reconnect, 0 `/api/` im Rahmen |
| Kniffel | lokal 1–3 Bots/2–6 Menschen; online 2 Browser | volle Partie 13/13 (118:103), genau ein `kniffel:ende`, Ergebnisdialog; online Wurf/Eintrag 23:19, Zug 0→1→0, Neustart/Bereit/Start; 0 `/api/` im Rahmen; 320–1280 px ohne Überlauf |
| Poker | lokal Bots/Hotseat/volle Partie; online 2 Browser | `node --check`; API-Vertrag, Fehler ohne Zustandsänderung, Stil-only; Leicht/Mittel/Schwer; 4 Menschen mit Übergabe; 6er-Bot-Partie 180 Hände/1688 Aktionen bis Sieger Computer 4; Zweierpartie bis `ende`/`reset`; Pause/Resume/Stop; drei Stile; 320/390/1280 px; online Raum `TG-HALLE`, Eröffnen/Beitritt/Bereit/Start, Call/Raise/Check/Fold, Showdown, Nächste Hand, Pause/Resume, Reload/Reconnect; 0 `/api/` im Rahmen |
| ALT-Smoke | 46 lokal startbare ALT-Seiten | 46/46: Seite geladen, Start + eine Aktion ausgelöst, 390 px ohne horizontalen Überlauf; 44 Neustart-/Zurück-Knopf, 44 geklickt, 35 mit sichtbarer Wirkung; 4 ohne solchen Knopf |
| Risiko Online | 2 Browser, ein Raum | bestanden: Eröffnen, Platz nehmen, Bereit, Start, echter `setze`-Zug (`amazonien`), Serverversion 5, Reconnect von B mit identischem Stand; keine Skriptfehler |
| Labyrinth Online | Browser + Quelltext | Befund: `online-sync.js` nicht eingebunden, `TG_ONLINE_SPIEL` leer, keine `/api/labyrinth`-Aufrufe; Reconnect nicht testbar |
| Cabo „Gegen Computer“ | Seite, `cabo.go`, Browser + `TestBotCaboRoute` | kein lokaler Bot; ohne Connector 0 `/api/cabo`-Aufrufe und Startbildschirm bleibt; `TestBotCaboRoute` grün: Server legt Bot an, Computer schaut 2 Karten an |
| Startbildschirm/Online | 30 2.0-Kandidaten aus dem vorherigen Auftrag | Startbildschirm, Online-Eintritt und aktiver Serverstand geprüft; Risiko-Wiedereintritt am 29.11.2026 bestanden; Labyrinth-Online nicht verdrahtet |
| Direktstart | 37 2.0-Seiten | Start ohne Connector gestartet; Sonderfälle oben |
| Würfelspiele | 8 Seiten | geladen, gemeinsamer `TGW`-Rahmen erkannt; kein 2.0-Test |
| ALT-Seiten | 53 Seiten (vor Gänsespiel-Migration) | geladen, Startbild/Startknopf und Online-Brücke erfasst; keine 2.0-Funktion |

**Nicht getestet:** echte Netzwerkabbrüche/Reconnect über einen realen Server (nur lokaler Connector), vollständige Spielregeln/E2E-Siegbedingungen, Levelabschluss/Game-over bei Pac-Man, Super Pimmelchen, Voigt Zone und Einzeldatei, Labyrinth-Zug/Level, visuelle Abnahme aller ALT-Seiten, Online-Wiedereintritt von Labyrinth. Die ALT-Spalten Startbild/Direktstart sind bestimmt; der ALT-Smoke-Test prüft Start und eine Aktion, keine vollständigen Partien. Bots/Online bleiben Katalogwerte.

## 8. Nächste Schritte

1. **Offene 2.0-Tests:** Pac-Man, Super Pimmelchen, Voigt Zone und Einzeldatei bis Level/Game-over testen; erst danach FERTIG.
2. **Labyrinth:** `online-sync.js` wieder einbinden und Online-Raum/Reconnect prüfen; aktuell nicht verdrahtet.
3. **ALT:** die 45 Seiten priorisiert migrieren; die 8 Würfelspiele zuerst als gemeinsamen Rahmen oder bewusst ALT belassen.
4. **Optional:** den Test-Helfer `Risiko.karte()` prüfen; er wirft in der aktuellen Datei (`g.p` fehlt), die UI nutzt ihn nicht.

## 9. Pflege

Bei jeder weiteren Spielmigration: Status, verwendete Funktionen, fehlende Funktionen, bekannte Fehler und die erfolgreich durchgeführten Tests in dieser Datei aktualisieren. Ein Statuswechsel auf **2.0 FERTIG** ist nur nach einem ausgeführten Test der betroffenen Abläufe zulässig.

---

_Stand 29.11.2026: Fünf 2.0-Vertragsfehler behoben, 16/24 ursprüngliche FERTIG-Markierungen bestätigt, 8 nachgeprüft (5 wieder FERTIG, 3 UNGETESTET), 9 lokale 2.0-Abläufe und 7 Connector-ALT-Partien grün, 46/46 ALT-Smoke-Test, Risiko-Online-Reconnect grün; Halma, Domino, Gänsespiel, Kniffel, Ship Captain Crew, Arschloch und Baccara 2.0 FERTIG; Labyrinth-Online nicht verdrahtet; Arschloch mit `63ee988` auf `main` veröffentlicht und Render live geprüft._
