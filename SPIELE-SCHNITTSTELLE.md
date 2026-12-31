# Spielstandard – TrashyGecko

**Verbindlich für jedes Spiel.** Diese Datei ist vor der Arbeit an einem Spiel
zu lesen. Sie beschreibt die Drei-Schichten-Architektur und die öffentliche
Schnittstelle, über die Konnektor, Sammlung und Tests ein Spiel bedienen.

- **Standard:** 2.0 (26.11.2026)
- **Grundlage:** Architektur-Audit von Super Pimmelchen (Commit `2bbdebb`,
  Prüfbericht `48a7af9`)
- **Umsetzungsreferenz:** `spiele/pimmel/spimmel.html`, Schnittstelle 1.1.0 –
  erfüllt den Standard noch **nicht** vollständig, siehe Abschnitt 11
- **Prüfungen:** `arbeit/tmp/pimmel_p1_p5_pruefen.js` (41) und
  `arbeit/tmp/pimmel_tastatur_pruefen.js` (15)

Zwingende Anforderungen und optionale Erweiterungen sind in Abschnitt 8
getrennt. Wo „muss“ steht, ist es Prüfgegenstand.

## 1. Drei Schichten

| Schicht | Zuständig für | Nicht zuständig für |
|---|---|---|
| **Spiel** | Mechanik, Regeln, Grafik, Sound, Steuerung, Bots, Schwierigkeitsgrade, Wertung, eigene Einstellungen, Startbildschirm, Start über den gemeinsamen Initialisierungsweg | Räume, Einladungen, Spieleridentitäten, Netzwerk, `/api/`, Spielerlisten |
| **Konnektor** | Räume, Einladungen, Spieleridentitäten, Verbindungsaufbau und -abbruch, Nachrichtenübertragung, Synchronisierung, Koordination von Start/Pause/Ende, Weitergabe der Einstellungen, Wiederverbindung, Host-Rolle | Spielregeln, Mechanik, Botlogik, Bedeutung einzelner Werte, Leveldaten, Grafik |
| **Sammlung** | Spielübersicht, Kategorien und Navigation, Öffnen und Schließen, Kataloginformationen, Anzeige von Solo-, Online-, Bot- und Rekordfunktionen | Spielmechanik, Zustandslogik, Regeln, Räume, Netzwerk |

Der Konnektor reicht `stufe: 'schwer'` als Zeichenkette durch und weiß nicht,
dass das 20 s Special-Takt bedeutet. Das Spiel weiß nicht, in welchem Raum es
läuft. Die Sammlung verlinkt ein Spiel, kennt aber seine Regeln nicht.

Keine Schicht ersetzt eine andere: Ein Spiel darf ohne Konnektor und ohne
Sammlung laufen; Konnektor und Sammlung dürfen ohne Spielmechanik arbeiten.

## 2. Eigenständiges Spiel

Jedes Spiel muss:

- **direkt im Browser laufen** – per Doppelklick (`file://`), über GitHub Pages
  oder im Konnektor-Rahmen, ohne Server und ohne Anmeldung;
- seine **vollständige Mechanik und seine eigenen Regeln** besitzen;
- Grafik, Sound, Steuerung, Bots, Schwierigkeitsgrade, Wertung und
  Einstellungen **selbst** verwalten;
- einen **eigenen Startbildschirm** haben (Abschnitt 9);
- über **einen gemeinsamen Initialisierungsweg** startbar sein:
  `start(konfiguration?)` – derselbe Weg für den Startknopf, den Konnektor,
  Bots und Tests. Kein zweiter Startpfad, keine Sonderfunktion für den
  Konnektor;
- **keine Raumverwaltung, keine Spieleridentitäten** und **keine eigene
  Netzwerkkommunikation** enthalten;
- **kein `/api/` aufrufen**, keine WebSockets öffnen und `room`, `name`, `id`
  nicht aus der Adresse lesen;
- den Rückweg zur Sammlung **ausschließlich** über den gemeinsamen Helfer
  `spiele/zurueck.js` bzw. `window.tgZurueck()` lösen, nicht selbst gebaut.

Ein Spiel, das diese Punkte erfüllt, ist auch ohne Konnektor vollständig
spielbar – das ist die Abnahmebedingung.

## 3. Öffentliche Spielschnittstelle

Jedes Spiel stellt **genau einen** eindeutig benannten globalen Namensraum
bereit: `window.<SpielName>` in PascalCase, abgeleitet aus dem Spielnamen
(`SuperPimmelchen`, `Frogger`, `Arkanoid`). Weitere Globals sind verboten;
gemeinsame Helfer heißen `TG…` (`TGStil`, `TGSpiel`, `TGW`).

| Feld | Typ | Bedeutung |
|---|---|---|
| `version` | string | SemVer der **Schnittstelle**, z. B. `'1.1.0'` |
| `bereit` | boolean | `true`, sobald vollständig initialisiert |
| `whenReady()` | Funktion → Promise | löst mit `{ok:true, version}` auf, sobald bereit; sofort, wenn schon bereit; lehnt nie ab |
| `start(konfiguration?)` | Funktion | Partie beginnen, Antwort unten |
| `einstellungen()` | Funktion | Startmöglichkeiten, **ohne** Bedeutung der Werte |
| `zustand()` | Funktion | Momentaufnahme als **Kopie** |
| `startbildschirm()` | Funktion | zurück zur Auswahl |
| `stop()` | Funktion | Partie abbrechen, zurück zur Auswahl |
| `pause()` | Funktion | Partie anhalten |
| `resume()` | Funktion | Partie fortsetzen |
| `aktion(name, daten)` | Funktion | eine dokumentierte Spielaktion auslösen |

Die Schnittstelle kann mit `Object.freeze` eingefroren werden – empfohlen für
neue Spiele, optional für Bestandsspiele (Abschnitt 8).

### 3.1 Rückgaben

Alle Aufrufe **antworten** und **werfen nie**:

```js
start({stufe:'schwer', level:4})  → {ok:true, stufe:'schwer', level:4, levelAnzahl:61}
start({level:'4'})                → {ok:false, fehler:'level-muss-1-bis-61-sein'}
pause()                           → {ok:true, pausiert:true}
resume()                          → {ok:true, pausiert:false}
stop() / startbildschirm()        → {ok:true}
aktion('richtung', {x:0,y:-1})    → {ok:true}
aktion('springen')                → {ok:false, fehler:'unbekannte-aktion'}
```

- `start()` antwortet bei Erfolg mit den **tatsächlich übernommenen** Werten
  (fehlende Felder bleiben auf der aktuellen Auswahl) und der Anzahl der
  Level/Stufen, wenn das Spiel welche hat.
- `pause()`/`resume()` antworten mit dem **neuen** Pausenzustand, auch wenn er
  sich nicht geändert hat.
- `whenReady()` ist der einzige asynchrone Weg; der Konnektor wartet darauf,
  statt zu pollen.

### 3.2 Feste Fehlercodes

| Code | Wann |
|---|---|
| `spiel-nicht-bereit` | Aufruf vor der Initialisierung |
| `konfiguration-muss-objekt-sein` | Zahl, Array, Funktion statt Objekt |
| `unbekanntes-feld` | Feld außerhalb der erlaubten Liste (Antwort nennt `feld`) |
| `unbekannte-stufe` | Stufe nicht in `einstellungen().stufen` |
| `stufe-muss-text-sein` | Stufe kein Text |
| `level-muss-1-bis-<n>-sein` | Level keine ganze Zahl im Bereich (Code nennt den Bereich) |
| `spiel-laeuft` | `start()` während einer laufenden Partie |
| `spiel-laeuft-nicht` | `pause()`/`resume()` ohne Partie (`stop()` ist dagegen wiederholbar und antwortet immer `{ok:true}`) |
| `unbekannte-aktion` | `aktion()` mit einem Namen außerhalb der Spielliste |
| `aktion-nicht-erlaubt` | Aktion im aktuellen Zustand nicht möglich |
| `daten-muessen-objekt-sein` | `daten` ist kein Objekt |

Regeln für die Prüfung:

- nur **bekannte Felder**, nur **echte Typen** (`'12'` ist kein Level, `true`
  ist kein Level, `null` ist kein Wert);
- `Object.prototype.hasOwnProperty` statt `in`;
- fehlende Felder bleiben auf der aktuellen Auswahl, `null`/`undefined` als
  ganzes Argument ebenfalls;
- bei einem Fehler bleibt der Spielzustand **unverändert** – keine halb
  übernommene Konfiguration, keine gestartete Partie.

### 3.3 Kapselung

- `zustand()` und `einstellungen()` geben **Kopien** zurück; verschachtelte
  Objekte und Listen (`richtung`, `extras`, `spieler`) werden ebenfalls
  kopiert. Mutationen an der Antwort ändern das Spiel nicht.
- Die Schnittstelle gibt **keine internen Spielobjekte** frei: keine Referenz
  auf Figuren, Spielfeld, Timer, Canvas oder Konfigurationsobjekte.
- Interne Namen bleiben intern; nur die Tabelle oben ist Zusage.

### 3.4 Grafikstil als Startvorgabe

`start({stil})` ist eine **Vorgabe für den ersten Aufbau**, keine dauerhafte
Einstellung. Der Connector übergibt den Stil genau einmal je bewusst geöffneter
Spielsitzung; Zustands-, Rejoin- und Synchronisationsaufrufe enthalten keinen
Stil mehr. Ein Reload des Rahmens ist keine neue Sitzung und setzt eine
Spielerwahl deshalb nicht zurück.

- Werte sind `normal`, `maedchen` und `buben`; ein Spiel mit eigenem
  Themenkatalog darf `normal` als `klassisch` verstehen.
- Das Spiel wendet den Stil beim ersten `start` an, solange der Spieler in
  dieser Sitzung noch nichts gewählt hat.
- Eine spätere Wahl im Spiel (`TGStil.setze` oder die eigene Themenauswahl)
  hat Vorrang und wird vom Connector nicht erneut überschrieben.
- Erst ein neues `spielOeffnen` (andere Adresse oder nach dem Schließen) nimmt
  den dann aktuellen Connector-Stil wieder als Vorgabe.
- Der Stil gehört nie in `zustand()` oder den Spielstand: Jeder Spieler sieht
  seine eigene Ansicht.

## 4. Ereignisse

Ereignisse laufen als `CustomEvent` auf `window`. Name: `<spiel>:<was>`, alles
klein geschrieben, abgeleitet vom globalen Namen (`SuperPimmelchen` →
`superpimmelchen`).

| Ereignis | Detail | Wann |
|---|---|---|
| `<spiel>:bereit` | `{version}` | genau einmal, nach der Initialisierung |
| `<spiel>:ende` | `{grund:'gewonnen'\|'verloren'\|'unentschieden', punkte, level, levelAnzahl, tick}` | genau einmal je ausgespielter Partie |
| `<spiel>:pausiert` | `{tick}` | wenn eine laufende Partie angehalten wird |
| `<spiel>:weiter` | `{tick}` | wenn eine angehaltene Partie fortgesetzt wird |

- `:ende` kommt **bevor** Highscore- oder Ergebnisfenster den Faden anhalten,
  damit der Konnektor das Ergebnis zuerst erhält.
- Kein Ereignis ohne Zustandsänderung: `pause()` in der Pause und `resume()`
  im Lauf lösen nichts aus.
- Die Details sind Kopien und enthalten die für das Ergebnis nötigen Zahlen.
  Spiele dürfen Felder ergänzen, nicht ersetzen.
- Ereignisse feuern auch ohne Zuhörer und auch im eigenständigen Betrieb; der
  Konnektor pollt nicht, er hört zu.
- Ein Abbruch über `stop()`/`startbildschirm()` ist **kein Ergebnis** und löst
  `:ende` nicht aus – der Aufrufer hat ihn selbst veranlasst.

## 5. Eingaben und Aktionen

- **Ein Eingabe-Seam:** Tastatur, Touch, Zeiger, Bot und spätere externe
  Spieleraktionen rufen **dieselben** spielinternen Aktionsfunktionen auf
  (`setDirection`, `fire`, `pause` …). Kein zweiter Weg an der Mechanik vorbei.
- **Externe Komponenten** – Konnektor, Sammlung, Test, Bot – lösen
  ausschließlich über `aktion(name, daten)` aus. Direkte Änderungen an
  internen Variablen sind verboten.
- Jedes Spiel dokumentiert seine Aktionsnamen (im Kopf der eigenen Datei oder
  in einem kurzen Abschnitt der Spieldoku): Name, erwartete `daten`, erlaubte
  Zustände.
- `aktion()` prüft wie `start()`: unbekannter Name → `unbekannte-aktion`,
  falscher Zustand → `aktion-nicht-erlaubt`, `daten` kein Objekt →
  `daten-muessen-objekt-sein`; der Zustand bleibt unverändert.
- **Tastatur:** Leertaste und Enter starten nur ohne fokussiertes
  Bedienelement. Steht der Fokus auf Knopf, Auswahl oder Feld (`button`,
  `select`, `input`, `textarea`, `a[href]`, `[contenteditable]`), löst der
  Browser selbst aus; das Spiel hält sich heraus. Kein `preventDefault` für
  Tasten, die das Spiel nicht benutzt.

## 6. Spielzustand

`zustand()` liefert eine flache Kopie mit Pflichtfeldern; Spiele dürfen Felder
ergänzen, nicht ersetzen:

```js
{
  laeuft, pausiert, tick, richtung: {x, y},
  level, punkte, extras: [{x, y, type}],
  startbildschirm
}
```

- `tick` zählt ausgeführte Spielzüge seit Partiebeginn (Neustart = 0). Er ist
  die spätere Vergleichsnummer für synchronisierte Partien.
- `startbildschirm` ist `true`, solange die Auswahl steht.
- `einstellungen().level` = **Auswahl** für den nächsten Start,
  `zustand().level` = **laufendes** Level. Nicht verwechseln.
- `einstellungen()` enthält keine Bedeutung der Werte (nicht „schwer = 20 s“),
  sondern nur die Möglichkeiten (Stufen, Levelbereich, Anzahl).

## 7. Spielübergreifende Regeln

- **Eindeutige globale Namen.** Ein Global je Spiel, keine generischen Helfer
  auf `window`. Gemeinsame Module behalten ihr `TG`-Präfix.
- **Eigene Speicherpräfixe.** Jeder `localStorage`-Schlüssel beginnt mit dem
  Spielnamen (`frogger-rekord`, `frogger-erreicht`, `superPimmelchenHighscore`);
  kein `rekord`, `level` oder `stil` als nackter Schlüssel. Neue Spiele nehmen
  die Schreibweise `<spiel>-…`. Ausnahme ist die bewusst spielweite Stilwahl
  `tg-stil` über `spiele/stil.js`. Die Schlüssel stehen in der Spieldoku;
  bestehende Schlüssel werden nicht umbenannt, sonst sind Spielstände weg.
- **Keine doppelten Spielkopien** mit derselben API-Version und denselben
  Speicherschlüsseln. Ist eine Sonderfassung nötig (Einzeldatei für den
  Offline-Betrieb), wird sie eingefroren, mit eigener Version und eigenem
  Speicherpräfix versehen und in der Doku genannt (bekannte Ausnahme:
  Abschnitt 11).
- **Keine blockierenden `alert()`-, `prompt()`- oder `confirm()`-Dialoge** für
  reguläre Spielergebnisse. Game over, Rekord, Pause und Levelwechsel laufen
  als Karte in der Seite und über `:ende`. Dialoge des Browsers sind auch im
  eingebetteten Rahmen nicht bedienbar.
- **Saubere Timer- und Listener-Verwaltung.** Timer-IDs werden gesammelt und
  bei `stop()`, Neustart und Spielende gelöscht; `requestAnimationFrame` läuft
  höchstens eine Schleife; Fenster- und Dokument-Listener werden mit
  `removeEventListener` abgemeldet. Pause hält den Spielfluss an (keine
  Zustandsänderung, keine Punkte, keine Zeit), auch wenn die Zeichenschleife
  weiterläuft. Keine Listener pro Bild, kein Wachstum über mehrere Partien.
- **Keine ungefragten Änderungen an anderen Spielen.** Wer ein Spiel umbaut,
  lässt die übrigen unangetastet; gemeinsame Dateien (`stil.js`,
  `spiel-start.js`, `zurueck.js`) werden nur erweitert, nicht umgedeutet.
- **Schrittweise Migration.** Bestehende Spiele werden im Rahmen ausdrücklich
  beauftragter Arbeiten angepasst, nicht pauschal und nicht „nebenbei“.

## 8. Zwingend und optional

**Zwingend (Abnahme):**

1. läuft eigenständig im Browser, ohne Konnektor und ohne `/api/`;
2. genau ein globaler Namensraum mit allen Feldern aus Abschnitt 3;
3. alle Aufrufe antworten, werfen nie, Fehlercodes aus Abschnitt 3.2;
4. ungültige Konfigurationen verändern den Zustand nicht;
5. `zustand()` und `einstellungen()` liefern unabhängige Kopien;
6. `:bereit`, `:ende`, `:pausiert`, `:weiter` mit den genannten Daten;
7. ein Eingabe-Seam für Tastatur, Touch und `aktion()`;
8. eigener Startbildschirm;
9. eigener Speicherpräfix, keine blockierenden Dialoge, aufgeräumte Timer;
10. Rückweg über `zurueck.js`.

**Optional (mit Begründung, darf Zwingendes nicht brechen):**

- `Object.freeze` auf der Schnittstelle (für neue Spiele empfohlen);
- Seed in `start()` für wiederholbare Partien;
- weitere Ereignisse (`:level`, `:punkte`) und weitere `zustand()`-Felder;
- weitere Aktionen über die Grundbedienung hinaus (Bot-Züge, Tipp, Undo);
- zusätzliche Konfigurationsfelder neben `stufe`/`level`;
- mehrere Grafstile über `TGStil` (Pflicht nur dort, wo das Spiel sie hat).

Abweichungen werden in der Spieldoku genannt, nicht stillschweigend geduldet.

## 9. Startbildschirm, Vollbild und Feldmaß (Vorlage)

**Vorbild:** `spiele/frogger/frogger.html` mit `spiele/spiel-start.css` und
`spiele/spiel-start.js`. Das Gerüst ist absichtlich spielunabhängig: Farben
kommen aus den Tokens der Spielseite (`--panel`, `--gold`, `--hell`, `--muted`,
`--rand`, `--buehne`, `--schatten`), jeder der drei Grafstile bleibt eigen.

### 9.1 Was das Gerüst liefert

| Aufruf | Wirkung |
|---|---|
| `TGSpiel.vollbild.ist()` | läuft Vollbild (echt oder Pseudo)? |
| `TGSpiel.vollbild.an()` / `.aus()` / `.um()` | gezielt schalten |
| `TGSpiel.vollbild.knopf(el, {textAn, textAus})` | Knopf anschließen: Klick, Beschriftung, `aria-pressed`, Titel, Symbol |
| `TGSpiel.vollbild.beiWechsel(fn)` | `fn(an)` bei jedem Wechsel (neu messen) |
| `TGSpiel.feldPassen(canvas, behaelter, {rand, verhaeltnis, beiGroesse})` | quadratisch/verhältnistreu in den freien Platz setzen, bei jeder Größenänderung neu |
| `TGSpiel.zeige(el, an)` | `hidden` setzen/entfernen |

### 9.2 Vollbild

- Ein **sichtbarer** Knopf mit Zustand ist Pflicht; er bleibt auch im Vollbild
  erreichbar (im Spiel: Kopfleiste, nicht im Spielfeld).
- **Escape beendet den Vollbildmodus** – auch dort, wo es kein Fullscreen-API
  gibt (iPhone: Pseudo-Vollbild über `body.ist-vollbild`). Das Modul hört
  selbst auf Escape; Spiele prüfen zuerst `TGSpiel.vollbild.ist()` und
  behandeln Escape erst danach für eigene Dialoge.
- Nach dem Aussteigen wird die Darstellung über `fullscreenchange` neu
  berechnet; `beiWechsel` ist der Ort für eigenes Nachmessen.
- Ein Dialog mit `data-esc-sperre` ist kein Ersatz für den Ausstieg: Der
  Vollbild-Knopf bleibt bedienbar, Escape verlässt zuerst das Vollbild.

### 9.3 Feldmaß

- Gezeichnet wird in **festen logischen Maßen** (Frogger 416×416); nur die
  CSS-Größe ändert sich. Schärfe über einen DPR-Backing-Store und
  `ctx.setTransform(bw/W, 0, 0, bh/H, 0, 0)`.
- `feldPassen` misst den Behälter (ResizeObserver, `resize`,
  `orientationchange`, `visualViewport`, Vollbildwechsel, geladene Schriften)
  und setzt `width`/`height` in Pixeln, nie Prozent – sonst verzerrt das Feld.
- Das Spielfeld darf die Seite **nicht** scrollen: `body{overflow:hidden}`,
  Raster mit `minmax(0,1fr)` für die Bühne, Bedienleisten in eigenen Zeilen.

### 9.4 Startbildschirm

- Eigenständiger Bereich, **nicht** das Spielfeld mit einem Knopf darüber:
  eigener Rasterbereich zwischen Kopfleiste und Menü, HUD/Feld/Steuerung
  ausgeblendet (`body.zeigt-start`).
- Pflichtinhalt: großer Titel, Spielgrafik, Kurzbeschreibung,
  Steuerungshinweise, Spielinfos, hervorgehobener STARTEN-Knopf.
- Der Startbildschirm muss **ohne internes Scrollen** passen, sonst liegt
  STARTEN unter dem Rand. Gemessene Zielgrößen (Frogger): 693 px bei 390×844,
  489 px bei 360×640, 282 px bei 844×390, 492 px bei 1024×600.
- Querformat mit wenig Höhe bekommt ein eigenes Raster (Titel links, Inhalt
  Mitte, STARTEN rechts); sehr flache Geräte lassen die Szene weg, nie den
  Knopf.

### 9.5 Einheitliche Bedienlogik

- Start, Pause, Neustart, Beenden liegen an denselben Stellen und heißen in
  jedem Spiel gleich; Pause und Spielende erscheinen als Karte
  (`arcade-blatt`), nicht als `alert`.
- Tastatur: Pfeile/WASD steuern, `P` pausiert, `Escape` schließt Dialoge;
  **Leertaste und Enter starten nur ohne fokussiertes Bedienelement**.
- Der Rückweg zur Sammlung bleibt `zurueck.js` – keine eigene
  Connector-Logik im Spiel.

### 9.6 Übernahme in ein weiteres Spiel

1. `spiel-start.css` und `spiel-start.js` einbinden.
2. Kopfleiste mit Vollbild-Knopf, Startbildschirm und Karte nach obigem
   Markup einsetzen; Texte und Szene an das Spiel anpassen.
3. `TGSpiel.vollbild.knopf(...)` und `TGSpiel.feldPassen(...)` anschließen,
   Rasterbereich `start` im eigenen CSS anlegen.
4. Gegenprobe bei 390×844, 360×640, 844×390 und 1280×800: kein Scrollen,
   quadratisches Feld, STARTEN sichtbar, Vollbild an/aus per Knopf und Escape.

Nicht alle Spiele gleichzeitig umbauen: Jedes Spiel übernimmt das Gerüst erst
bei seinem eigenen Umbau.

## 10. Verboten

- Spiel ruft selbst `/api/` oder öffnet WebSockets; Spiel liest `room`, `name`,
  `id` aus der Adresse.
- Konnektor oder Sammlung kennen Levelbedeutung, Punkteregeln, Botlogik.
- Spiel öffnet `prompt`/`alert`/`confirm` für Ergebnisse (Ergebnis über
  `:ende`).
- Zwei Kopien desselben Spiels mit derselben API-Version und denselben
  Speicherschlüsseln.
- Externe Komponenten ändern interne Spielvariablen oder rufen interne
  Funktionen auf, die nicht in Abschnitt 3 stehen.
- Zweiter Startpfad neben `start(konfiguration?)`.
- `zustand()` liefert Referenzen statt Kopien.

## 11. Übergang und Migrationsstand

- **Referenz:** `spiele/pimmel/spimmel.html`, Schnittstelle **2.0.0** –
  vollständig: `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)` sowie `superpimmelchen:bereit|ende|pausiert|weiter`.
  `einstellungen()` nennt nur die Möglichkeiten (`stufe`, `stufen`, `level`,
  `levelAnzahl`), keine Sekunden; das Objekt ist eingefroren, alle Antworten
  sind Kopien.
- **Pimmel-Aktionen:** `richtung {x,y}` (genau eine Achse ±1, nur im Spiel),
  `feuer`, `start`, `pause`, `weiter`, `neu` – alle über dieselben internen
  Funktionen wie Tastatur und Touch.
- **Ein `richtung`-Aufruf ist genau ein Schritt (26.11.2026):** Er dreht und
  geht **einen** Takt weit, danach steht die Schlange wieder – ein Aufruf hält
  keine Richtung. Tastatur und Steuerkreuz drehen über dieselbe Prüfung und
  laufen nur weiter, solange sie gehalten werden (`keydown`/`pointerdown` bis
  `keyup`/`pointerup`). Vorher startete `aktion('richtung')` denselben
  Dauerlauf, der beim Fortsetzen schon entfernt wurde. Geprüft: Ist eine
  Richtung gesperrt (Wand oder Brücke), bleibt der Schritt aus – genau wie bei
  der Taste; die Antwort nennt das in `schritt: false`. Kehrtwenden verwirft
  die Prüfung wie bei der Tastatur, sobald die Schlange länger als ein Feld
  ist. Schnittstelle bleibt **2.0.0** (neues Feld nur in der Antwort).
- **Fortsetzen bewegt nicht von selbst (26.11.2026):** `resume()` und
  `aktion('weiter')` heben nur die Pause auf und stellen keinen Bewegungstakt
  auf. Gefahren wird wie außerhalb der Pause ausschließlich, solange eine
  Richtung gehalten wird (`keydown`/`pointerdown` bis `keyup`/`pointerup`);
  `pause()` vergisst gehaltene Steuerkreuz-Finger. `zustand().richtung` bleibt
  über die Pause hinweg gleich, die erste Eingabe danach zählt genau einen
  Takt. Gilt für alle vier Richtungen gleich; Schnittstelle bleibt **2.0.0**.
- **Drei Spielwelten bei Pimmel (26.11.2026):** `start({ stil })` nimmt
  `normal`, `maedchen` oder `buben`; unbekannt oder fehlend heißt `normal`
  (kein Fehler). Eine Konfiguration mit ausschließlich `stil` richtet die Welt
  ein und lässt den Startbildschirm stehen – so übergibt der Connector die
  Wahl aus `spiele/stil.js` beim Öffnen. Das Spiel liest keinen globalen Stil
  mehr und hat keine eigene Stilwahl; `einstellungen()` nennt `stil` und
  `stile`, `zustand()` nennt `stil`. `normal` ist der grün-goldene
  Kasino-Look; `stil.js` bleibt bei seinen drei Werten.
- **Stilwahl beim direkten Start (26.11.2026):** Ohne Connector zeigt
  Pimmel auf dem Startbildschirm die Kachel `GRAFIKSTIL` mit `NORMAL`,
  `MÄDCHEN`, `BUBEN` (`#stil-wahl`). Ein Klick stellt die Welt sofort um
  (Vorschau auf Startbildschirm und Leinwand) und merkt sie unter
  `superPimmelchenStil`; der nächste direkte Start öffnet damit. Kommt der
  Stil von außen – `start({ stil })` mit `stil`-Feld –, hat er Vorrang: Die
  Kachel verschwindet (`#stil-block` bleibt verborgen, auch nach
  `startbildschirm()`), und die lokale Wahl wird weder gelesen noch
  überschrieben. Eine Konfiguration ohne `stil` (z. B. nur `stufe`) lässt die
  Kachel ebenfalls weg. `einstellungen()` und `zustand()` nennen weiterhin nur
  `stil` und `stile`; die Schnittstelle bleibt **2.0.0**.
- **Pimmel-Highscore ohne Browserdialog:** Der Highscore läuft seit 26.11.2026
  als Karte in der Seite (`#highscore-blatt`) mit Rangliste, Namensfeld,
  „Speichern“ und „Ohne Namen“; `prompt` und `alert` sind im Spiel vollständig
  entfernt. Für fehlerhafte Aktionsdaten (diagonal, `0/0`, Text) gibt es in
  Abschnitt 3.2 weiter keinen Code – Pimmel antwortet mit
  `aktion-nicht-erlaubt`, fremde Felder mit `unbekanntes-feld`.
- **Zweite Fassung mit eingebetteten Grafiken:**
  `spiele/pimmel/Super-Pimmelchen-61-Level-Einzeldatei.html` hat dieselbe
  Schnittstelle 2.0.0, dieselbe Spiellogik, dieselben 61 Level, dieselben
  Aktionen und dieselben drei Spielwelten wie die Referenz; unterschiedlich
  ist nur die Einbindung: Grafiken, Schriften und `zurueck.js` stecken in der
  Datei. Sie wird aus `spimmel.html` gebaut (Bauskript in
  `Documents\arbeit\tmp`), damit die beiden Fassungen nicht auseinanderlaufen.
- **Bekannte Abweichung:** Diese Einzeldatei teilt Stufe und Highscore mit
  `spimmel.html` (`superPimmelchenStufe`, `superPimmelchenHighscore`). Beide
  Seiten im selben Browser beeinflussen sich also gegenseitig. Getrennte
  Schlüssel wären ein eigener Auftrag, weil sie bestehende Spielstände
  betreffen – bis dahin bleibt es so.
- **Frogger nach dem Standard (28.11.2026):**
  `spiele/frogger/frogger.html`, Schnittstelle **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`; Ereignisse `frogger:bereit|ende|pausiert|weiter`.
  Das Spiel ruft kein `/api/` auf und liest nichts aus der Adresse. `tick`
  zählt die ausgeführten Sätze seit Partiebeginn (auf 0 bei `starten`,
  `levelStarten`, `neuesSpiel`), `richtung` ist der letzte Satz. `zustand()`
  nennt zusätzlich `leben`, `zeit`, `buchten`, `huepfend`, `levelAnzahl`,
  `stil`; `extras` sind die fünf Buchten (`bucht-frei`/`bucht-voll`).
  Ein gesperrter Rand antwortet `{ok:true, sprung:false}` – wie bei der Taste.
- **Frogger-Aktionen:** `richtung {x,y}` (genau eine Achse ±1, nur im Lauf),
  `start`, `pause`, `weiter` (auch während der Levelkarte), `neu`. Diagonale,
  `0/0` und Text antworten mit `aktion-nicht-erlaubt` (Abschnitt 3.2 hat dafür
  weiterhin keinen eigenen Code, wie bei Pimmel).
- **Frogger-Start mit Stil:** `start({stil})` allein stellt nur die Ansicht um
  (`klassisch`, `maedchen`, `buben`; `normal` = `klassisch`) und lässt den
  Startbildschirm stehen – so kann der Connector die Wahl aus `spiele/stil.js`
  übergeben, ohne eine Partie zu beginnen. Ohne Connector gilt weiter allein
  `tg-stil`. `start({level})` startet eine Partie (1–12); außerhalb des
  Bereichs `level-muss-1-bis-12-sein`, während einer Partie `spiel-laeuft`.
- **Geprüft (28.11.2026, Chromium 1280×800, eigener HTTP-Server):** Version
  `2.0.0`, `whenReady()` → `{ok:true,version:'2.0.0'}`, eingefroren; alle
  Fehlercodes wie oben (`konfiguration-muss-objekt-sein`, `unbekanntes-feld`
  mit `feld:'foo'`, `spiel-laeuft`, `spiel-laeuft-nicht`, `unbekannte-aktion`,
  `daten-muessen-objekt-sein`); `start({stil:'maedchen'})` ließ den
  Startbildschirm stehen (`data-stil` maedchen, Fläche `rgb(246,228,236)`);
  ein Satz über `aktion` setzte `tick` 0 → 1, die Pfeiltaste danach 1 → 2
  (derselbe Weg); `pause`/`resume` meldeten `pausiert` und feuerten
  `frogger:pausiert`/`frogger:weiter` mit `tick`; drei Sätze in die Straße
  kosteten alle Leben, `frogger:ende` kam mit
  `{grund:'verloren',punkte:0,level:1,levelAnzahl:12,tick:3}`; `stop()` setzte
  zurück auf die Auswahl, `aktion('neu')` startete Level 1 mit `tick:0`.
  0 Konsolenfehler, `node --check` auf dem ausgelösten Skript grün.
- **Bestehende Online-Spiele** holen Raum und Kennung heute noch aus der
  Adresse (`?room=…&id=…`). Der Standard verbietet das; der Umbau erfolgt
  spielweise mit dem jeweiligen Auftrag, nicht vorher.
- **Neue Spiele** erfüllen den Standard von Anfang an.
- **Bestehende Spiele** werden nur im Rahmen ausdrücklich beauftragter
  Arbeiten angepasst, nicht pauschal.
- **Zweite Fassung nach dem Standard (26.11.2026):**
  `spiele/brettspiele/tictac/tictactoe.html`, Schnittstelle **2.0.0** wie
  Pimmel – `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, Ereignisse `tictactoe:bereit|zug|ende|pausiert|weiter|neu`.
  Das Spiel ruft kein `/api/` mehr auf und liest `room`/`id` nicht aus der
  Adresse: Der Connector schiebt den Stand mit `aktion("stand", …)` hinein und
  horcht auf `tictactoe:zug` und `tictactoe:neu`. Ohne Antwort des Servers
  bleibt das Brett stehen, wie es war – ein Verbindungsabriss kann so keinen
  falschen Stand erzeugen.
- **Tic-Tac-Toe-Aktionen:** `setzen {feld}` (0–8, nur im Spiel und nur, wenn
  man dran ist), `stand {mark,gegner,marke,brett,amZug,status,sieger,hinweis}`
  (nur Online), `start`, `pause`, `weiter`, `neu` – dieselben internen
  Funktionen wie Maus, Taste und Touch. Doppelte oder fremde Züge antwortet
  das Spiel mit `aktion-nicht-erlaubt`; der Server weist ein belegtes Feld mit
  **409** „Der andere Spieler ist an der Reihe.“ ab.
- **Startbildschirm bei Tic-Tac-Toe (26.11.2026):** Zwei wählbare Modi –
  `lokal` (zwei Spieler am Gerät) und `bot` (gegen den Computer). Online gibt
  es nur über den Connector: `start({online:{…}})` setzt Marke, Gegner und
  Stil, eine Wahl dafür gibt es auf dem Startbildschirm nicht. `start()` ohne
  Daten startet den gewählten Modus, Vorgabe `lokal`; `start({stil, online})`
  verhält sich wie bisher. Die Stufenleiste erscheint nur bei `bot`, die
  Stilwahl nur beim direkten Start ohne Connector. Neue Felder sind rein
  lesend: `einstellungen()` nennt zusätzlich `modi` (`["lokal","bot"]`),
  `modus`, `botStufen`, `stufe` und `stilWahl`, `zustand()` zusätzlich `modus`,
  `stufe`, `stilWahl`, `botMark`, `botDenkt`. Die Schnittstelle bleibt
  **2.0.0**.
- **Bot gehört zum Spiel:** `tictactoe.html` rechnet alle drei Stufen selbst
  (`leicht`: nimmt einen Sieg meist, blockt nie; `mittel`: Sieg → Block →
  Mitte → Ecke; `schwer`: vollständiges Minimax). Der Bot spielt Kreis und
  zieht über dieselbe Prüfung wie ein Mensch; `tictactoe.go` und
  `bot_tictactoe.go` im Connector sind unverändert und werden vom Spiel nicht
  benutzt.
- **Drei Welten bei Tic-Tac-Toe:** `start({stil})` nimmt `normal`, `maedchen`,
  `buben`. Beim direkten Start wählt der Spieler selbst (gespeichert in
  `ticTacToeStil`, ohne Wahl `normal`); im Connector-Rahmen ist die Wahl
  verborgen und der Stil kommt von außen (`start({stil})` bzw.
  `TGStil`/`data-stil` des Rahmens) – dort meldet `einstellungen().stilWahl`
  `false`. Der Stil ist rein lokal (eigenes `data-stil` im Rahmen), wird nie
  als Zug gesendet und bleibt im Mehrspieler je Spieler getrennt – geprüft mit
  zwei Sitzungen in derselben Partie: A `maedchen`, B `buben`, beide Brett und
  Ergebnis gleich, keine Wahl im Spiel sichtbar.
- **Symbole je Stil (26.11.2026):** Die Marken X und O werden als SVG
  gezeichnet, je eigener Ansicht: `normal` Kreuz/Kreis, `maedchen`
  Herz/Teddy, `buben` Pentagramm/Totenkopf. Die Zuordnung hängt nur an Marke
  und lokalem Stil – im Connector-Rahmen zeichnet jeder Spieler seine Fassung,
  das Brett (`brett`, `amZug`) bleibt unverändert. `zustand().stil` nennt
  weiter den eigenen Stil; die Symbole sind reine Anzeige.
- **Speicher:** `ticTacToeBilanz` (Siege, Niederlagen, Remis am Gerät) und
  `ticTacToeStil` (eigene Stilwahl beim direkten Start) je Browser; im
  Connector-Rahmen gilt weiter allein `tg-stil` des Rahmens.
- **Zweite Fassung nach dem Standard (26.11.2026):**
  `spiele/brettspiele/schiffe/schiffe.html`, Schnittstelle **2.0.0** wie
  Pimmel – `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, Ereignisse `schiffe:bereit|ende|pausiert|weiter`.
  Die fünf Schiffsgrafiken stecken als Daten-URI in der Datei; es gibt keinen
  `/api/`-Aufruf und kein `room`/`id` in der Adresse. Online kommt die Partie
  über `start({online:{id,name,gegner,marke}})` und `aktion("stand", …)`;
  `zustand().online` meldet den Rahmen.
- **Schiffe-Aktionen:** `schiff {i}` (0–4), `drehen`, `vorschau {x,y}`,
  `setzen`, `fertig` (nur in der Setzphase), `schuss {x,y}` (nur im Spiel,
  nur wenn man dran ist, nur unbeschossene Felder), `zufall` (Flotte mischen,
  nur in der Setzphase), `uebergabe` (nur `zwei`, nur bei verdecktem Brett),
  `ton {an}` (Ton an/aus), `neu`, `stand`, `start`, `pause`, `weiter` – alle
  über dieselben internen Funktionen wie Maus,
  Ziehen, Touch und die Taste R. Online werden `fertig` und `schuss` zu
  Ereignissen (`schiffe:setzen`, `schiffe:zug`), `stand` nimmt den Stand des
  Connectors an; alles andere antwortet dort `aktion-nicht-erlaubt`. Fehlercodes nach Abschnitt 3.2; falscher Zustand
  antwortet mit `aktion-nicht-erlaubt`, ein belegtes Feld mit
  `aktion-nicht-erlaubt` statt eines zweiten Schusses. `zustand()` ergänzt
  `modus`, `stufe`, `stil`, `stilWahl`, `phase` (`start|setzen|spiel|ende`),
  `amZug`, `botDenkt`, `eigen` (`fertig`, `schiffe`, `beschuss`), `feind`
  (`name`, `beschuss`), `treffer`, `versenkt`, `eigeneVerluste`, `sieger`.
- **Flotte 5, 4, 3, 2, 1 (26.11.2026):** Flugzeugträger (5), Zerstörer (4),
  Patrouillenboot (3), U-Boot (2), Ente (1) – insgesamt 15 Trefferflächen auf
  10 × 10 Feldern. Dieselbe Liste steht in `einstellungen().schiffe`, in der
  Aufstellungsanzeige, im Bot und im Connector: `schiffeFlotte` in
  `spiele/connector/schiffe.go` (vorher 5, 4, 3, 3, 2), `schiffeSchiffName`
  (5 Flugzeugträger … 1 Ente) und `schiffeBotFlotte` sind angepasst, beide
  Binaries neu gebaut. Die Grafik füllt die Kästchenlänge; die Höhe folgt
  unverzerrt aus dem Seitenverhältnis (Träger 1,86 Kästchen), die Wasserlinie
  bleibt unten in der eigenen Reihe.
- **Bot gehört zum Spiel:** drei Stufen `leicht`, `mittel`, `schwer`
  (`einstellungen().stufen`). Leicht rät blind, mittel verfolgt Treffer
  (Nachbarfelder, Verlängerung einer Zweierreihe), schwer rechnet die
  Wahrscheinlichkeitsdichte über alle noch möglichen Lagen der Restflotte
  (mit offenen Treffern nur Lagen, die einen davon berühren). Keine Stufe
  liest die gegnerische Aufstellung; sie kennt nur das eigene Beschussbild
  und die noch fahrenden Längen. Gemessen, 400 Partien je Stufe: **94,6 /
  68,8 / 63,5** Schüsse bis alle fünf versenkt (Trefferquote 15,9 / 23,5 /
  26,1 %). `schiffe.go` und `bot_schiffe.go` im Connector bleiben für den
  Online-Betrieb unverändert; lokal werden sie nicht benutzt.
- **Drei Stile bei Schiffe versenken:** `start({stil})` nimmt `normal`,
  `maedchen`, `buben` (unbekannt oder fehlend heißt `normal`). Beim direkten
  Start wählt der Spieler selbst (Kachel `#stilWahl`, gespeichert in
  `schiffeStil`); kommt der Stil von außen, ist die Kachel verborgen, auch
  nach `startbildschirm()`, und `einstellungen().stilWahl` meldet `false`.
  Der Stil ist rein lokal, wird nie als Zug gesendet und bleibt im
  Mehrspieler je Spieler getrennt.
- **Startbildschirm bei Schiffe versenken:** eigener Bereich mit Spielmodus
  (gegen Computer / zwei Spieler), Bot-Stufe, Grafikstil, Aufstellung
  (selbst setzen / zufällig) und „Spiel starten“; `einstellungen().modi`
  nennt `["bot","zwei"]`. Online gibt es keine Auswahl – dort kommt die
  Partie vom Connector.
- **Online über Relay wie Tic-Tac-Toe (26.11.2026):** Der Connector besitzt
  Raum, Kennung, Einladungen und die Abfrage beim Server; die Spielregeln
  liegen im Spiel. Er schiebt Kennung, Name, Gegner und den Stand hinein
  (`start({online})`, `aktion("stand")`) und horcht auf die Absichten des
  Spiels: `schiffe:setzen {schiffe}` (Flotte fertig), `schiffe:zug {x,y}`
  (Schuss), `schiffe:neu` (nach dem Ende). Brücke und Abfrage stehen in
  `spiele/connector/connector.html` (`schiffeSpiel`, `schiffeSpielstand`,
  `schiffeBrueckeAn`, 1-s-Takt nur bei offenem Schiffe-Rahmen). Das Spiel
  ruft selbst kein `/api/` auf: ohne neuen Stand bleibt das Brett stehen, ein
  zweiter Schuss vor der Antwort wird verworfen (`zugGesendet`). Aufstellung,
  Zugrecht und Treffer prüft weiter der Server; ein fremder oder doppelter
  Zug kommt als Fehlertext zurück und der Stand bleibt unverändert.
  `stop()` und `startbildschirm()` antworten online mit
  `{ok:true, ignoriert:true}`, „Zum Start“ ist dort ausgeblendet.
- **Seeschlacht-Ausbau (28.11.2026):** Das Spiel ist jetzt ein vollständiges
  Seeschlacht-Spiel; Regeln, Go-Server und Connector blieben unverändert.
  **Modi:** `start({modus})` nimmt `bot` und `zwei`, `aufstellung` nimmt
  `selbst` und `zufall` (Zufall legt die ganze Flotte, Verschieben geht
  danach weiter). Bei `zwei` stellen beide Spieler nacheinander auf; vor
  jedem Wechsel deckt `#uebergabe` das ganze Brett ab, nach einem
  Fehlschuss ebenso. `zustand().uebergabe` meldet die Übergabe,
  `aktion("uebergabe")` oder der Knopf „Weiter“ zeigt den nächsten Spieler.
  Treffer behalten den Zug, Wasser gibt ihn ab. Unbekannte Modi antworten
  `unbekannter-modus`, unbekannte Aufstellungen `unbekannte-aufstellung`;
  der Zustand bleibt unverändert, `start({stil})` allein stellt weiter nur
  die Ansicht um (auch während einer Partie).
  **Anzeige:** Flottenleiste mit allen fünf eigenen und gegnerischen
  Schiffen (Trefferpunkte, „versenkt“), Trefferstelle als Rumpfstück mit
  Brandloch genau im getroffenen Kästchen, versenkte Schiffe als ganzes
  Wrack, Wellen, Spritzer, Fontäne und Untergang, drei verschiedene Töne
  über WebAudio (kein Abspielmaterial; Schalter `schiffe-ton`, „♪ Ton“).
  **Stile:** `maedchen` färbt Wasser, Rahmen und Schiffe pastell und zeigt
  Delfin, Muschel und Meerjungfrau; `buben` zeigt dunkles Stahlmeer, rote
  Kanten und entsättigte Schiffe; `normal` bleibt tiefblau. Ab 1000 px
  stehen beide Felder nebeneinander (367 px, 36,5-px-Kästchen), darunter
  untereinander (390 × 844: 248 px, 24,6-px-Kästchen, kein Querscrollen).
  **Bot unverändert:** drei Stufen, 400 Partien je Stufe 94,6 / 68,8 / 63,5
  Schüsse; `botZiel(beschuss,rest,zufall,stufe)` liest keine Schiffslage.
- **Chicago nach dem Standard (28.11.2026):**
  `spiele/brettspiele/chicago/chicago.html` ist neu geschrieben (1.639 Zeilen,
  71.016 Bytes) und folgt der Schnittstelle **2.0.0**: `version`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`, `startbildschirm()`,
  `stop()`, `pause()`, `resume()`, `aktion(name, daten)`, Ereignisse
  `chicago:bereit|ende|pausiert|weiter`; einziger globaler Name
  `window.Chicago`, eingefroren, alle Antworten Kopien. Kein `/api/`-Aufruf,
  kein `room`/`id` aus der Adresse. Vorher gesichert:
  `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\chicago-2026-11-28\` (beide Ablagen).
- **Chicago-Aktionen:** `wurf`, `halten {indizes}`, `weitergeben`, `drehen`
  (nur mit zwei Sechsern im Wurf), `weiter` (nächste Runde), `neu`, `start`,
  `pause`, `fortsetzen`, `stand` (Online), `zum-start`. Fehlercodes nach 3.2;
  falscher Zustand → `aktion-nicht-erlaubt`, fremde Felder →
  `unbekanntes-feld`, `start({stil})` allein stellt nur die Ansicht um.
  Regeln wie im Go-Server: 1 = 100, 6 = 60, sonst Auge; der Vorleger bestimmt
  die Wurfzahl, Gleichstand genügt nicht, zwei Sechser → eine Eins, drei
  Sechser → zwei Einser (200), Chic (drei Einser) befreit von allen Filzen.
  Alle **216** Würfe geprüft: `chWert` stimmt in jeder Kombination.
- **Chicago-Bot, drei Stufen:** `leicht` behält Einsen immer, Sechsen zu 70 %,
  Fünfen zu 35 % und dreht keine drei Sechser; `mittel` behält 1 und 6 und
  gibt als Vorleger ab 200 früh ab; `schwer` behält 1 und 6 und gibt als
  Vorleger schon ab 140 ab. Gemessen an je einer ganzen Partie mit zwei Bots
  (6–7 Runden): **2,14 / 1,29 / 1,00 Würfe je Runde** – die Stufen spielen
  messbar unterschiedlich. Der Bot würfelt sichtbar über dieselben Aktionen
  wie ein Mensch (Denkpause 560 ms, Wurf 760 ms), nie über eine Abkürzung.
- **Drei Stile:** `html[data-stil]` färbt Filz, Würfel, Filze, Knöpfe,
  Blätter und Startbildschirm: `normal` grüner Filz mit Gold, `maedchen`
  Pastellrosa mit Herzen und Punkten, `buben` schwarzes Metall mit
  Gefahrenstreifen und Blutrot. Die Zahlen bleiben in allen drei Stilen
  dunkel auf hellem Würfel.
- **Startbildschirm:** Modus (gegen Bots / mehrere am Gerät), Bot-Anzahl 1–5,
  Stufe, Spieler 2–6, Stil-Kacheln und die Regeln; gespeichert in
  `chicago-modus|stufe|bots|spieler|stil`. Im Connector erscheint statt der
  Auswahl die Lobby („Runde eröffnen“, „Mitspielen“, „Spiel starten“); der
  Connector-Stil hat Vorrang (`einstellungen().stilWahl`).
- **Online-Brücke:** `spiele/connector/connector.html` und
  `connector-online/connector.html` (byte-gleich) nennen `Chicago` in
  `SPIEL_API_NAMEN`, `chicago:refreshChicago` in `SPIEL_ABFRAGEN` und haben
  die Brücke `chicagoSpiel/Spielstand/Warten/Aktion/BrueckeAn/TaktStarten`
  (1-s-Takt nur bei offenem Chicago-Rahmen). Das Spiel meldet
  `chicago:wurf|halten|weitergeben|drehen|weiter|neu|start|create|beitreten`,
  der Connector antwortet mit
  `start({stil,online:{id,name,marke}})` und `aktion("stand",{spiel})`.
  Geprüft mit zwei Rahmen und gestubbtem Server: Lobby, `create`, Stand,
  Weitergeben, `:ende` genau einmal, `stop()` → `{ok:true,ignoriert:true}`.
- **Zwei Server-Fehler behoben (28.11.2026):** `weitergeben` verlangte Würfel
  auf dem Tisch – nach dem Liegenlassen ohne Würfe war der Zug unlösbar; jetzt
  genügt der eigene Wurf. Der Bot gab bei erschöpften Würfen auf
  (`("",nil,false)`) und ließ den Tisch stehen; er gibt jetzt ab.
  Regressionstests `TestChicagoWeitergebenNachLiegenlassen` und
  `TestChicagoBotGibtBeiErschoepftenWuerfenAb` in beiden Ablagen,
  `go test -run Chicago` grün.
- **Goldminer nach dem Standard (26.11.2026):**
  `spiele/goldminer/goldminer.html`, Schnittstelle **2.0.0** wie Pimmel –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, Ereignisse `goldminer:bereit|ende|pausiert|weiter`.
  Das Spiel ruft kein `/api/` auf und liest `room`/`id` nicht aus der Adresse;
  der einzige globale Name ist `window.GoldMiner`.
- **Goldminer-Aktionen:** `werfen` (Haken auswerfen; nur im Spiel, nicht in der
  Pause), `start`, `pause`, `weiter`, `neu` – alle über dieselben internen
  Funktionen wie Knopf, Leertaste, Klick und Touch. `zustand()` ergänzt
  `levelAnzahl`, `ziel`, `zeit`, `phase`, `zieht`; Fehlercodes nach
  Abschnitt 3.2, `stufe` gibt es nicht (keine Schwierigkeitsstufen).
- **Grafik bei Goldminer:** Himmel, Erde, Vordergrund und Winde sind
  Canvas-Funktionen in der Datei (kein CDN, keine Bilddateien). Die drei
  Weltansichten blieben erhalten; am 27.11.2026 wurden Gold, Gestein und der
  Beutel neu gezeichnet: feste, unregelmäßige Silhouetten mit stileigenen
  Paletten, Facetten, Glanz, Rissen und Gesteinskrümeln. Die Pfade werden
  einmal je Objekt gebaut; die Startvorschau zeigt einige der Fundstücke.
  Regeln, Trefferradius und Laufwege blieben unverändert.
- **Stil bei Goldminer:** `start({stil})` stellt **nur** die Welt ein (so
  übergibt der Connector beim Öffnen und beim Wechsel, ohne die Partie neu zu
  starten); `start()` und `start({level})` beginnen eine Partie. Beim direkten
  Start wählt der Spieler auf dem Startbildschirm (`#stilKnoepfe`, gemerkt in
  `goldminerStil`); kommt der Stil von außen (Rahmen/TGStil oder
  `start({stil})`), ist die Wahl verborgen (`einstellungen().stilWahl false`).
  `normal` zeichnet die Ansicht `klassisch`, `buben` die Ansicht `jungs` – die
  Ansichtstabelle bleibt unverändert.
- **Startbildschirm bei Goldminer:** eigener Bereich nach Abschnitt 9 mit
  Titel, echter Minenvorschau (`#startSzene`, dieselben Ansichtsfunktionen),
  der Stilwahl Normal/Mädchen/Buben und „Graben beginnen“. Die frühere
  Marke, der Erklärungstext, die Steuerungsliste und die Info-Karten sind
  entfernt. Ohne inneres Scrollen bei 320×568, 360×640, 390×844, 844×390,
  1024×600 und 1280×800. Auf flachen Geräten (Höhe ≤ 680) entfällt die
  Vorschau, der Knopf bleibt sichtbar.
- **Connector:** `GoldMiner` steht in `SPIEL_API_NAMEN` (`connector.html` in
  `connector` und `connector-online`, byte-gleich). Geprüft im echten
  Connector (Port 8779): Stil „Mädchen“ kam im Rahmen an (Kachel verborgen),
  `start()` lief; Umschalten auf „Buben“ wechselte die Welt bei laufender
  Partie, Level und Takt blieben gleich.

- **Solitär nach dem Standard (26.11.2026):**
  `spiele/kartenspiele/solitaer/solitaer.html`, Schnittstelle **2.0.0** –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`, Ereignisse `solitaer:bereit|ende|pausiert|weiter`;
  einziger globaler Name `window.Solitaer`. Die fünf Varianten Klondike,
  Spider, FreeCell, Pyramid und TriPeaks bleiben unverändert. `zustand()`
  ergänzt `modus`, `modi`, `zuege`, `zeit`, `stil` und `beendet`; `richtung`
  bleibt `{x:0,y:0}`, `level` ist 1. Nach dem Ergebnis bleiben Züge, Punkte
  und Zeit stehen.
- **Aktionen bei Solitär:** `start` (Partie mit der aktuellen Wahl), `modus`
  `{modus}` (Variante beginnen), `neu`/`mischen` (frisch gemischt), `pause`,
  `weiter`, `tipp`, `zurueck`, `regeln`, `statistik` – alle über dieselben
  internen Funktionen wie Knopf, Taste und Finger. Fehlercodes nach
  Abschnitt 3.2; eine unbekannte Variante antwortet mit dem eigenen Code
  `unbekannter-modus` (Solitär hat keine Stufen – die einzige Abweichung).
- **Drei Stile bei Solitär:** `start({stil})` nimmt `normal`, `maedchen`
  oder `buben` (Unbekanntes heißt `normal`) und stellt **nur** das Kartenbild
  ein, ohne die Partie zu beginnen. Beim direkten Start wählt der Spieler in
  `#stilWahl` (gemerkt in `solitaer-stil`, die zentrale Wahl `tg-stil` wird
  nur gelesen); kommt der Stil von außen, ist die Kachel verborgen, auch nach
  `startbildschirm()`, und `einstellungen().stilWahl` meldet `false`.
- **Eigenständig:** Startbildschirm mit Stilwahl und fünf Varianten, Pause
  als eigener Schleier (`#pauseSchleier`, Taste P, Uhr steht, Brett
  gesperrt), Statistik je Variante, „Neu mischen“, Rückgängig, Tipp, Regeln,
  Automatisch fertigspielen, Gewinn- und Verlustfenster; der Rückweg läuft
  über `window.tgZurueck()` (`zurueck.js` mit `data-kein-knopf="1"`).
- **Kartenbilder:** Normal Elfenbein mit Goldrand und Nachtblau-Rückseite
  (Ovalmedaillon), Mädchen Rosé mit runden Ecken, gepunkteter Innenlinie und
  Rautengitter, Buben Anthrazit mit harter Kante und Kohlefaser-Winkeln –
  eigene Vorderseite, Rückseite, Radius, Schrift und Dekor je Stil. Bei 33 px
  breiten Spider-Karten bleibt der Rang 12,5 px lesbar.
- **Connector:** `Solitaer` steht in `SPIEL_API_NAMEN` (`connector.html` in
  `connector` und `connector-online`, byte-gleich, NUL-Zahl unverändert 2).
  Geprüft im echten Connector (Port 8765, IPv6): Katalog enthält „Solitär |
  kartenspiele/solitaer/solitaer.html“, der Rahmen öffnete die Seite, Stil
  „Mädchen“ kam an (`stilWahl:false`, Kachel verborgen), die Partie wurde im
  Rahmen gestartet (1 Zug), Umschalten auf „Buben“ wechselte das Kartenbild
  bei laufender Partie (Züge blieben 1), danach „klassisch“ ebenso.
- **Geprüfte Partien:** TriPeaks echt durchgespielt – 8 Partien, 7-mal
  „Keine Züge mehr“ (`solitaer:ende grund:'verloren'`) und eine gewonnene
  Partie (51 Züge, `grund:'gewonnen'`, Punkte 280, Ergebnisfenster).
  Klondike: Nachziehstapel, Rückgängig, Tipp, Neumischen. Handy 390×844:
  kein Überlauf (Seitenbreite 390), keine Karte außerhalb, alle Stapel
  sichtbar; PC 1280×800: Karten 151 px breit, Bahn 1118 px.

- **Zweite Fassung nach dem Standard (27.11.2026):**
  `spiele/brettspiele/zehntausend/zehntausend.html`, Schnittstelle **2.0.0**
  wie Pimmel – `version`, `bereit`, `whenReady()`, `start()`,
  `einstellungen()`, `zustand()`, `startbildschirm()`, `stop()`, `pause()`,
  `resume()`, `aktion(name, daten)`, Ereignisse
  `zehntausend:bereit|ende|pausiert|weiter` (zusätzlich `wurf`, `zug`, `neu`).
  Kein `/api/`, kein `room`/`id` aus der Adresse, `token.js` und
  `ergebnis.js` sind entfernt; der Rückweg läuft über `zurueck.js`.
- **10.000-Start und -Modi:** eigener Startbildschirm mit drei Stilen,
  `bot`/`lokal`, 2–6 Spielern und je Platz Mensch/Bot. `start({stil})`
  richtet nur die Welt ein und lässt die Auswahl stehen (Connector-Weg);
  `start({spieler, modus, anzahl})` beginnt eine Partie; `start()` ohne Angaben übernimmt die sichtbare Auswahl. `einstellungen()`
  nennt `modi`, `modus`, `anzahl`, `stile`, `stil`, `stilWahl`, `spieler`,
  `ziel`, `einstieg`; `zustand()` ergänzt `modus`, `stil`, `stilWahl`,
  `spieler`, `dran`, `amZug`, `wuerfel`, `gesichert`, `auswahl`,
  `wurfPunkte`, `zugPunkte`, `wuerfe`, `botDenkt`, `ziel`, `einstieg`,
  `beendet`, `sieger`.
- **10.000-Aktionen:** `wuerfeln`, `weiterwuerfeln`, `sichern`,
  `waehlen {index}` (0–5), `wertung {wuerfel}` (reine Prüffunktion),
  `pause`, `fortsetzen`, `neu`, `start`, `regeln` – alle über dieselben
  internen Funktionen wie Maus, Touch, Tastatur und Bot. Eigene
  Startfehlercodes: `spieler-muessen-2-bis-6-sein`,
  `spieler-braucht-mindestens-einen-menschen`,
  `modus-muss-bot-oder-lokal-sein`, `anzahl-muss-2-bis-6-sein`.
- **10.000-Wertung (fest):** 1 = 100, 5 = 50, Dreierpasch 1er = 1.000, sonst
  Augenzahl × 100, jeder weitere gleiche Würfel zählt den Satz erneut; nur
  1/5/ab drei gleiche zählen; Einstieg 350, Ziel 10.000. Die Regel steht im
  Spiel und im Regelblatt.
- **10.000-Bot:** gehört zum Spiel, spielt über dieselben Aktionen, legt alle
  wertbaren Würfel beiseite und sichert ab 350 (früher bei wenigen freien
  Würfeln oder ab 1.000). Kein Server-Bot im lokalen Betrieb.
- **10.000-Speicher:** `tg-zehntausend-spiel` (laufende Partie, alter
  Schlüssel bewusst behalten) und `zehntausendStil` (eigene Stilwahl).
- **10.000-Connector:** `Zehntausend` steht in `SPIEL_API_NAMEN` beider
  `connector.html`; der Rahmen übergibt den Stil, die Stilkachel ist dann
  verborgen. **Offen:** eine 2.0-Online-Brücke (Lobby, `start({online})`,
  `aktion("stand")`) gibt es für 10.000 noch nicht; die alte `/api/`- und
  `?room&id`-Logik ist auftragsgemäß entfernt. Die Online-Kachel des
  Registers bleibt vorerst bestehen und öffnet die lokale Auswahl.

- **Pick (28.11.2026):** `spiele/brettspiele/pig/pig.html`, Schnittstelle
  **2.0.0**, ein Global `Pick`. Ereignisse `pick:bereit|wurf|sichern|ende|
  pausiert|weiter|neu`. Aktionen `wuerfeln`, `sichern`, `start`, `pause`,
  `weiter`, `neu`, `regeln`, `stand`, `online`. Drei Stile (`normal`,
  `maedchen`, `buben`) mit drei eigenen Schweine-Charakteren; ohne Connector
  wählbar, mit Connector übernimmt `start({stil})` die Vorgabe
  (`einstellungen().stilWahl` ist dann `false`). Drei Bot-Stufen: `leicht`
  (Grenze ≈ 46 mit Fehlgriffen), `normal` (Grenze 21, an den Stand angepasst),
  `schwer` (Wertiteration über eigene Punkte, Gegnerpunkte und Zugsumme,
  102 Durchgänge bis maxDiff < 1e-9, ~350 ms). Online hält der Connector den
  Stand und schiebt ihn über `aktion('stand', { spiel, ich })` hinein; das Spiel
  rechnet dann nichts selbst, sondern meldet `pick:wurf`/`pick:sichern`/`pick:neu`.

### Skyo (28.11.2026)

- **Stand:** `spiele/kartenspiele/skyjo/skyjo.html` ist eigenständig und
  vollständig auf **2.0.0**; ein einziges Global `Skyjo` mit allen Pflicht-
  funktionen, Ereignisse `skyjo:bereit|ende|pausiert|weiter`.
- **Partie:** 2–8 Plätze, Menschen und Bots frei gemischt (auch mehrere
  Menschen am Gerät), Startbildschirm mit Spielerzahl, Menschenzahl,
  Bot-Stufe (`leicht`, `normal`, `schwer`), Stil und Regeln.
- **Regeln im Spiel:** 12 Karten in 4×3, zwei Startkarten offen, höchste
  Startsumme beginnt, Ablagekarte erzwingt den Tausch, Stapelkarte tauschen
  oder abwerfen und aufdecken, drei gleiche in einer Spalte zählen 0, letzte
  Runde nach dem ersten vollständig aufgedeckten Feld, Verdopplung des
  Auslösers, wenn er nicht die niedrigste Summe hat, Ende ab 100 Punkten.
- **Bots:** eigener Platz, eigene Karten, eigene Entscheidungen, sichtbar
  verzögert (gemessen mindestens ~0,66 s, im Mittel ~1,4 s zwischen zwei
  Zügen). Die Stufen unterscheiden sich messbar (60 Partien: leicht 6.178,
  mittel 5.477, schwer 345 Punkte).
- **Anzeige:** eigenes Feld groß, Mitspieler als kompakte Kästchen mit Name,
  Gesamtpunkten, Rundenstatus und Kartenzahl; Antippen zeigt nur die offenen
  Karten. Rundenergebnis und Endstand bleiben als Blatt stehen, die nächste
  Runde startet nur über eine Aktion.
- **Online:** Der Connector hält den Stand (`skyjo.go`: Plätze, Bots,
  Wertung) und schiebt ihn über `aktion("stand", {spiel, ich})` hinein; das
  Spiel meldet Absichten als `skyjo:aufdecken`, `skyjo:ziehen`,
  `skyjo:tauschen`, `skyjo:abwerfen`, `skyjo:umdrehen`, `skyjo:neueRunde`.
  Fremde verdeckte Karten verlassen den Server nicht (`wert: null`).
- **Ohne Connector:** Direktstart läuft vollständig, keine `/api/`-Aufrufe,
  kein `room`/`id` aus der Adresse.

### Doodle Jump (28.11.2026)

- **Stand:** `spiele/doodlejump/doodlejump.html` ist eigenständig und
  vollständig auf **2.0.0**; ein Global `DoodleJump` mit `start`,
  `einstellungen`, `zustand`, `startbildschirm`, `pause`, `resume`, `stand`,
  `aktion`, Ereignisse `doodlejump:bereit|ende|pausiert|weiter`.
- **Modi:** Einzelspieler, „Gegen Bots“ (1–3 Bots, Leicht/Normal/Schwer) und
  Online. Online setzt nur der Connector; der Direktstart bietet Einzelspieler
  und Bots an.
- **Bots:** eigene Läufer mit Tempo und Endhöhe je Stufe, sichtbar in einer
  Leiste; das Rennen endet mit dem eigenen Sturz, die größte Höhe gewinnt.
- **Online:** Der Connector hält je Springer Höhe/Punkte/fertig (`doodle.go`)
  und schiebt den Stand über `stand(game)` hinein; das Spiel meldet
  `doodlejump:hoehe` (600 ms) und `doodlejump:ende`. Physik, Plattformen,
  Bots und Stile bleiben im Spiel. Nach einem Neuladen zählt es von der
  gemeldeten Höhe weiter (`startHoehe`).
- **Ohne Connector:** Direktstart vollständig, keine `/api/`-Aufrufe, kein
  `room`/`id` aus der Adresse.

- **Dame nach dem Standard (28.11.2026):**
  `spiele/brettspiele/dame/dame.html`, Schnittstelle **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`; Ereignisse `dame:bereit|ende|pausiert|weiter|zug|neu`.
  Kein `/api/`-Aufruf, kein `room`/`id` aus der Adresse; einziger globaler
  Name `window.Dame`.
- **Dame-Aktionen:** `feld {i}` (0–63, Auswahl und Ziel über denselben Weg),
  `stand {spiel,hinweis}` (nur Online), `start`, `pause`, `weiter`, `neu`,
  `aufgeben`. Fehler nach 3.2; ein Feld außerhalb 0–63 oder eine Aktion im
  falschen Zustand antwortet `aktion-nicht-erlaubt`, fremde Felder
  `unbekanntes-feld`. `start({stil})` allein stellt nur die Ansicht um und
  lässt den Startbildschirm stehen; `start({modus,stufe})` beginnt eine
  Partie, `start({online:{id,name,marke}})` übernimmt den Connector-Stand.
- **Regeln im Spiel:** 8×8, je 12 Steine, Rot beginnt unten, Männer ziehen
  vorwärts, **schlagen in alle vier Diagonalen**, Schlagzwang und
  Mehrfachschlag, Dame fliegt und schlägt über Distanz, Umwandlung beendet
  den Zug, Remis nach 100 Halbzügen ohne Schlag. Der Server prüft den
  vollständigen Kettenzug mit `validateDameBoard` (DFS über alle Sprünge,
  Brettvergleich) und lehnt halbe oder erfundene Ketten ab.
- **Drei Stile:** `normal` grün/gold, `maedchen` rosa/lila mit Herzen,
  `buben` schwarz/rot mit Metall; Figuren, Felder, Rahmen und Knöpfe sind je
  Stil verschieden. Direktstart zeigt die Stilwahl, im Connector-Rahmen hat
  `start({stil})` Vorrang und die Kachel bleibt verborgen.
- **Bots:** Leicht Tiefe 1 mit 40 % Zufall, Normal Tiefe 2, Schwer Tiefe 4
  mit Zeitfrist; alle rechnen auf demselben Brett wie der Mensch.
- **Online-Brücke:** beide `connector.html` byte-gleich, `Dame` in
  `SPIEL_API_NAMEN`, `refreshDame` mit Status, Brettstand (Steine), „Zum
  Spiel“ und „Einladung annehmen“; `dameSpiel/Spielstand/Warten/Aktion/
  BrueckeAn/TaktStarten/Stoppen` im 1-s-Takt nur bei offenem Dame-Rahmen.
  Das Spiel meldet `dame:zug {brett}` und `dame:neu`; der Connector antwortet
  mit `start({stil,online:{id,name,marke}})` und `aktion("stand",{spiel})`.
- **Geprüft (28.11.2026):** API-Fehler, vollständige lokale Partie (47 Züge,
  3 Ketten, 14 Zwangslagen), Regeln einzeln, drei Bot-Stufen, Pause/Resume/
  Stop, drei Stile, 320/390/1280 px, zwei echte Online-Clients (Züge in beide
  Richtungen, Server und beide Rahmen synchron), `go vet` und
  `go test -run Dame` grün.

- **Schach nach dem Standard (28.11.2026):**
  `spiele/brettspiele/schach/schach.html`, Schnittstelle **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`; Ereignisse `schach:bereit|ende|pausiert|weiter|zug|neu`.
  Kein `/api/`-Aufruf, kein `room`/`id` aus der Adresse; einziger globaler
  Name `window.Schach`.
- **Schach-Aktionen:** `feld {i}` (0–63, Auswahl und Ziel über denselben Weg),
  `stand {spiel,hinweis}` (nur Online), `start`, `pause`, `weiter`, `neu`,
  `aufgeben` (nur lokal). Fehler nach 3.2; ein Feld außerhalb 0–63 oder eine
  Aktion im falschen Zustand antwortet `aktion-nicht-erlaubt`, fremde Felder
  `unbekanntes-feld`. `start({stil})` allein stellt nur die Ansicht um und
  lässt den Startbildschirm stehen; `start({modus,stufe})` beginnt eine
  Partie, `start({online:{id,name,marke}})` übernimmt den Connector-Stand.
- **Regeln im Spiel:** vollständiges Schach mit Rochade (kurz/lang), En
  passant, Umwandlung, Schach, Matt und Patt; ein Zug, der den eigenen König
  im Schach lässt, ist verboten. Der Go-Server prüft jeden Zug mit derselben
  Engine (`chessLegalMovesAt`) und führt Matt, Patt, 50-Züge-Regel und
  dreifache Stellung selbst herbei.
- **Drei Stile:** `normal` grün/gold, `maedchen` rosa/lila mit Herzen,
  `buben` schwarz/rot mit Sechseckfiguren und Metall; Felder, Figuren, Rahmen
  und Knöpfe sind je Stil verschieden. Direktstart zeigt die Stilwahl, im
  Connector-Rahmen hat `start({stil})` Vorrang.
- **Bots:** Leicht Tiefe 1 mit 40 % Zufall, Normal Tiefe 2, Schwer Tiefe 3
  (900-ms-Frist), Alpha-Beta mit Material- und Stellungsbewertung; alle ziehen
  über dieselben Regeln wie der Mensch.
- **Online-Brücke:** beide `connector.html` byte-gleich, `Schach` in
  `SPIEL_API_NAMEN`, `refreshSchach` mit Status und „Zum Spiel“;
  `schachSpiel/Spielstand/Warten/Aktion/Zuhören/BrueckeAn/TaktStarten/Stoppen`
  im 1-s-Takt nur bei offenem Schach-Rahmen. Das Spiel meldet
  `schach:zug {from,to,promotion}` und `schach:neu`; der Connector antwortet
  mit `start({stil,online:{id,name,marke}})` und `aktion("stand",{spiel})`.
  Der Stand lässt eine laufende Auswahl stehen, solange Brett und Zugrecht
  gleich bleiben.
- **Geprüft (28.11.2026):** API-Fehler, Rochade/En passant/Umwandlung,
  Fool's Mate lokal und online, 80 Halbzüge ohne illegale Stellung, drei
  Bot-Stufen, Pause/Resume/Stop, drei Stile, 320/390/768/1280 px, zwei echte
  Online-Clients (e4/e5, Matt, neue Runde), 0 Konsolenfehler.

- **Go nach dem Standard (28.11.2026):**
  `spiele/brettspiele/go/go.html`, Schnittstelle **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`; Ereignisse `go:bereit|ende|pausiert|weiter|zug|pass|neu`.
  Kein `/api/`-Aufruf, kein `room`/`id` aus der Adresse; einziger globaler
  Name `window.Go`.
- **Go-Aktionen:** `feld {r,c}` (oder `play`), `pass`, `stand {spiel,hinweis}`
  (nur Online), `neu`, `zurueck` (nur lokal). Fehler nach 3.2; ein Feld
  außerhalb 0–8 oder eine Aktion im falschen Zustand antwortet
  `aktion-nicht-erlaubt` bzw. `unbekanntes-feld`, fremde Aktionen
  `unbekannte-aktion`. `start({stil})` allein stellt nur die Ansicht um;
  `start({modus,stufe})` beginnt eine Partie, `start({online:{id,name,marke}})`
  übernimmt den Connector-Stand.
- **Regeln im Spiel:** 9×9, Schwarz beginnt, Freiheiten, Schlagen,
  Selbstmordverbot, Superko (keine bereits aufgetretene Stellung), zwei Pässe
  beenden, Auswertung aus Steinen plus umschlossenem Gebiet, neutrale Flächen
  zählen nicht, Weiß bekommt 6,5 Komi. Der Go-Server prüft jeden Zug mit
  derselben Logik (`goTry`, `goGroup`, `goCalculateScore`) und führt Matt-
  bzw. Patt-ähnliche Enden selbst herbei.
- **Drei Stile:** `normal` Kaya/Gold, `maedchen` Rosé/Lila mit Herzen,
  `buben` Stahl/Cyan/Rot; Brettfläche, Linien, Sterne, Steine, Karten und
  Knöpfe sind je Stil verschieden. Direktstart zeigt die Stilwahl, im
  Connector-Rahmen hat `start({stil})` Vorrang.
- **Bots:** Leicht bewertet Schlagen/Freiheiten mit viel Zufall, Normal
  heuristisch (Atari, eigene Luft, Mitte, Augen), Schwer prüft zusätzlich die
  beste Gegnerantwort auf die zehn stärksten Züge; alle ziehen über dieselben
  Regeln wie der Mensch.
- **Online-Brücke:** beide `connector.html` byte-gleich, `Go` in
  `SPIEL_API_NAMEN`, `refreshGo` mit Status und „Zum Spiel“;
  `goSpiel/Spielstand/Warten/Zuhören/BrueckeAn/TaktStarten/Stoppen` im
  1-s-Takt nur bei offenem Go-Rahmen. Das Spiel meldet `go:zug {r,c}`,
  `go:pass` und `go:neu`; der Connector antwortet mit
  `start({stil,online:{id,name,marke}})` und `aktion("stand",{spiel})`.
  Ein neuer Stand lässt eine laufende Auswahl stehen, solange Brett und
  Zugrecht gleich bleiben; das Ende-Blatt schließt bei einer neuen Runde.
- **Geprüft (28.11.2026):** Suizid/Schlagen/Ko, zwei Pässe, API-Fehler,
  Startknopf, drei Stile, drei Bot-Stufen, 320/390/768/1280 px, zwei echte
  Online-Clients (drei Steine, zwei Pässe, 2 : 7,5, Neustart), 0
  Konsolenfehler; `go vet` sauber, `go test -run TestBotGo` grün.

- **Reversi nach dem Standard (28.11.2026):**
  `spiele/brettspiele/reversi/reversi.html`, Schnittstelle **2.0.0**, eingefroren –
  `version`, `bereit`, `whenReady()`, `start()`, `einstellungen()`,
  `zustand()`, `startbildschirm()`, `stop()`, `pause()`, `resume()`,
  `aktion(name, daten)`; Ereignisse `reversi:bereit|zug|ende|neu|pausiert|weiter`.
  Kein `/api/`-Aufruf, kein `room`/`id` aus der Adresse; einziger globaler
  Name `window.Reversi`.
- **Reversi-Aktionen:** `feld {r,c}` (auch `move`/`play`), `pass`,
  `stand {spiel,hinweis}` (nur Online), `neu`, `zurueck` (nur lokal). Ein
  Feld außerhalb 0–7 oder eine Aktion im falschen Zustand antwortet
  `unbekanntes-feld` bzw. `startbildschirm`/`beendet`/`nicht-am-zug`;
  fremde Aktionen `unbekannte-aktion`. `start({stil})` allein stellt nur die
  Ansicht um, `start({modus,stufe})` beginnt eine Partie,
  `start({online:{id,name,marke}})` übernimmt den Connector-Stand.
- **Regeln im Spiel:** 8×8, Schwarz beginnt, Kreuzstellung in der Mitte,
  eingeschlossene Steine werden gedreht, wer nicht setzen kann, setzt aus;
  zwei blockierte Seiten beenden die Partie, es zählen die Steine, Gleichstand
  ist unentschieden. Der Reversi-Server prüft jeden Zug mit derselben Logik
  (`reversiFlips`, `reversiHasMove`, `reversiFinish`) und schaltet das
  Zugrecht nach Aussetzen selbst weiter.
- **Drei Stile:** `normal` Grün/Gold, `maedchen` Rosé/Lila mit Herzen,
  `buben` Schwarz/Stahl/Dunkelrot; Brett, Steine, Zielpunkte, Karten und
  Knöpfe sind je Stil verschieden. Direktstart zeigt die Stilwahl, im
  Connector-Rahmen hat `start({stil})` Vorrang.
- **Bots:** Stellungsmatrix plus Alpha-Beta; Leicht wählt aus den ersten drei
  Zügen mit 40 % Zufall, Normal Tiefe 2, Schwer Tiefe 4. Bewertung: Steine,
  Ecken/X-Felder, Mobilität, Endspiel-Steindifferenz; alle ziehen über
  dieselben Regeln wie der Mensch.
- **Online-Brücke:** beide `connector.html` byte-gleich, `Reversi` in
  `SPIEL_API_NAMEN`, `refreshReversi` mit Status und „Zum Spiel“;
  `reversiSpiel/Spielstand/Warten/Zuhören/BrueckeAn/TaktStarten/Stoppen` im
  1-s-Takt nur bei offenem Reversi-Rahmen. Das Spiel meldet `reversi:zug {r,c}`
  und `reversi:pass`, der Connector antwortet mit
  `start({stil,online:{id,name,marke}})` und `aktion("stand",{spiel})`.
  Ein neuer Stand schließt das Ende-Blatt bei einer neuen Runde.
- **Geprüft (28.11.2026):** Undo, Aussetzen/Ende, API-Fehler, Startknopf, drei
  Stile, drei Bot-Stufen, 320/390/768/1280 px, zwei echte Online-Clients
  (Zug und Antwort, komplette Partie 41 : 23, Neustart 2 : 2), 0
  Konsolenfehler; `go vet` sauber, `go test -run Reversi` grün.

## 12. Prüfliste für ein neues Spiel

1. Ohne Konnektor geöffnet: Startbildschirm, Start, Pause, Neustart, Ende.
2. Globale Namen geprüft: genau ein `window.<SpielName>`, keine weiteren.
3. `start()` mit gültiger, fehlender, falscher und unbekannter Konfiguration –
   Zustand nach jedem Fehler unverändert.
4. `whenReady()` vor und nach der Initialisierung.
5. `pause()`/`resume()` im Lauf und ohne Partie, inklusive Ereignissen
   `:pausiert`/`:weiter` (genau einmal je Wechsel).
6. `:ende` genau einmal, mit Ergebnis, vor dem Ergebnisfenster.
7. `zustand()` zweimal holen, die erste Antwort verändern – Spiel unberührt.
8. Tastatur, Touch und `aktion()` lösen dieselbe Mechanik aus.
9. `localStorage`-Schlüssel mit Spielpräfix; kein `alert`/`prompt` im Pfad.
10. Mehrere Partien hintereinander: keine wachsenden Timer oder Listener.

## UNO – Startseite, drei Kartenstile, Bots und Schnittstelle 2.0 (28.11.2026)

- **Ausgangslage:** `spiele/kartenspiele/uno/uno.html` war die alte 1329-Zeilen-
  Fassung ohne Startseite, ohne Bots und ohne `window.Uno`; sie las Raum und
  Kennung direkt aus der Adresse und malte die Stile nur als Tönung über das
  normale Spiel. Der Server (`uno.go`, `bot_uno.go`) hatte die Mechanik bereits.
  Die Seite wurde vollständig neu gebaut, der Server um Punkte und Runden ergänzt.
- **Startseite:** eigener Arcade-Startbildschirm mit Stilvorschau, Modus
  (Gegen Bots / Am Gerät), 1–3 Bots, drei Stufen, 2–4 Spieler am Gerät,
  kurzen Regeln im Intro und einem Regeln-Dialog. Im Connector ersetzt der
  Online-Block den Modusblock: Tisch eröffnen, mitspielen, bereit, Runde
  starten, nächste Runde und „Mit Bot“ (Stufe in der UNO-Startseite).
  Bei eingebettetem Spiel ist die Stilvorschau ausgeblendet; `start({stil})`
  hat Vorrang. Keine Bot-Stufe in einer allgemeinen Connector-Einstellung.
- **Drei echte Stile:** `normal` (klassisch, kräftige Farben, weiße Ziernaht,
  Oval, große weiße Zahl), `maedchen` (Pastell-Rosa/Flieder/Mint/Pfirsich,
  Bonbon-Mitte mit Herz, gepunktete Fläche, rosa Ziernaht, Herzkartenrücken,
  eigener Verlauf im Logo) und `buben` (schwarzes Metall, rivetierte Ecken,
  Facettenkanten, Blutrot, dunkles Militärgrün, goldene Kanten, aggressive
  Symbole, Metallrücken mit rotem UNO-Siegel). Alle Karten werden als DOM/SVG
  im Spiel erzeugt; keine Referenzgrafik aus `I:\Downloads` ist eingebunden.
  Zahlen und Symbole stehen zusätzlich in beiden Ecken und bleiben durch
  große Mittenzeichen auch auf 390×844 lesbar. Rückseiten sind deckend.
- **Mechanik:** 108 Karten (0 einmal, 1–9 und drei Aktionen je zweimal,
  je vier Farbwahl/+4), sieben Handkarten, Startkarte ohne wilde Karte,
  Farb-/Wertvergleich, Aussetzen, Richtungswechsel (bei zwei Spielern wie
  Aussetzen), +2, Farbwahl, +4 mit Anfechten (alte Farbe entscheidet: vier
  Karten für den Legenden oder sechs für den Zweifler), Ziehen/Passen,
  UNO-Fenster mit zwei Strafkarten, Rundenpunkte (Zahl = Wert, Aktionen 20,
  Farbwahl/+4 = 50) und Partie bis 500. Der Server führt dieselben Regeln;
  `Runde`, `Ziel`, `MatchSieger` und `Punkte` stehen im Stand, `next` startet
  die nächste Runde für den Gastgeber. Die englischen Serverfarben
  (`red/blue/green/yellow`) werden an der Online-Grenze auf die deutschen
  Seitennamen abgebildet – vorher blieben Farbwahl und Kartenfarben online leer.
- **Bots:** drei Stufen mit unterscheidbarem Verhalten. Leicht legt zufällig
  eine passende Karte und wählt zufällig Farbe; Normal bewertet Aktionskarten,
  hält Mehrfachfarben zusammen und wählt die häufigste Farbe; Schwer legt
  Aussetzen/+2/+4 bevorzugt, wenn der Nächste knapp ist, hält Wertepaare
  zusammen, wählt die stärkste Farbe und zweifelt +4 mit 35 % an. Bots rufen
  UNO stufenabhängig (60/85/100 %) und ziehen nach einer unpassenden Karte.
  Der Server-Bot nutzt dieselbe Staffelung; lokale und Online-Partie teilen
  die Regeln, nicht den Zustand.
- **Schnittstelle 2.0:** `window.Uno` mit `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()`, `stand(game)` und
  `aktion(name, daten)`; Ereignisse `uno:bereit`, `uno:aktion`, `uno:ende`,
  `uno:pausiert`, `uno:weiter`. Aktionen: `start`, `pause`, `weiter`,
  `startseite`, `legen`, `ziehen`, `passen`, `uno`, `farbe`, `annehmen`,
  `anfechten`, `naechsteRunde`, `beitreten`, `bereit`, `runde`, `bot`, `neu`.
  `stand(game)` nimmt den Serverstand, normalisiert Karten und Farben und
  schaltet bei `active` selbst auf den Tisch. `zustand()` liefert Kopien.
- **Connector:** UNO-Brücke im Connector (`unoBrueckeAn`, Takt 1200 ms,
  `stand(game)`, `uno:aktion` → `gameApiAction("uno", …)`); `"Uno"` steht in
  `SPIEL_API_NAMEN`, `unoTaktStoppen()` in `rahmenLeeren()`. Der Connector
  hält nur Identität, Raum, Transport und Wiederverbindung; Startseite, Bots,
  Stile und Regeln liegen im Spiel. `connector.html` ist in beiden Ablagen
  byte-gleich (md5 `7fc0a7e5…`). Serverstand und Connector-Status nennen
  Runde, Punkte und den Gastgeber.
- **Geprüft (Chromium, lokaler statischer Server und echter Go-Connector):**
  Startseite, alle drei Stile im Spiel und in der Vorschau, Botpartie mit
  drei Bots bis Rundenende (156 Punkte), Punkteübernahme in Runde 2,
  Hotseat-Abdeckung mit drei Menschen und „Hand anzeigen“. Online mit zwei
  getrennten Browser-Kontexten: Tisch eröffnen, beitreten, bereit, Start,
  Farbe wählen (200), Karten legen/ziehen/passen, UNO rufen, Rundenende mit
  47 Punkten, Wiederverbindung nach Neuladen (`status:finished`, eigenes Blatt
  wieder da). Ein weiterer Lauf spielte 60 Züge ohne Fehler. 1280×800 und
  390×844: Startseite, Tisch, Gegnerzeile und Hand ohne Querscrollen; die
  Hand bricht am Handy in zwei Reihen um. Go: `go build` und
  `go test -run 'Uno|UNO'` grün; die bekannten fremden roten Tests
  (`TestRegisterDecktAlleSpieleAb`, `TestSpieleverwaltungPasstZuGo`) wurden
  nicht angefasst.
- **Render nach dem Push:** `https://trashygecko.onrender.com` lieferte die
  neue Seite (80.707 B, `window.Uno.version` 2.0.0) ohne Konsolenfehler;
  Start mit Stil „buben“ und sieben Handkarten. Zwei frische Browser-Kontexte
  über den veröffentlichten Connector: Raum eröffnen, beitreten, beide bereit,
  Runde starten – Host erkannt, beide sieben Karten, `phase:"spielen"`.
- **Nicht geprüft:** echtes Touch-Gerät, +4-Anfechten im Browser (nur über die
  Go-Botpartien und die gemeinsame Regelprüfung), ein vollständiger
  Mehrrundenlauf bis 500 online, GitHub Pages nach dem Push.
- **Dateien:** `spiele/kartenspiele/uno/uno.html` (1571 Zeilen, 80.707 B),
  `spiele/connector/uno.go` und `spiele/connector-online/uno.go` (Punkte,
  Runden, `next`), beide `connector.html`. Keine Referenz-PNGs übernommen.

## Mensch ärgere dich nicht – serverseitiger Stand (28.11.2026)

Der frühere Relay-Weg ist ersetzt. `/api/maensync` nimmt in einer laufenden
Partie nur noch **Absichten** an:

- `action=wurf` – der Server würfelt für den Spieler am Zug.
- `action=figur` mit `{figur:1..4}` – der Server prüft Haus, Rundweg,
  Zielfelder, eigene Blockade und Schlagen.

`action=zug`/`action=stand` werden mit HTTP 400 abgewiesen; ein Client kann
Figuren, Würfel oder Sieger nicht mehr frei setzen. Der Server führt den
vollständigen Stand (`stand` in der Antwort) und treibt Computersitze bei
jedem Abruf selbst weiter. Die Offline-Partie in `menschaerger.html` bleibt
unverändert eigenständig; `menschaerger-fern.js` ist nur die Online-Brücke und
lädt den bestätigten Stand über `laden()`.

Damit gilt für Skyjo, UNO, Risiko und Mensch dieselbe Regel: Der Client
entscheidet offline, der Server entscheidet online. Ein Clientstand ist
höchstens eine Absicht, nie eine Speicheranweisung.

## Vier gewinnt – Startseite, drei Designs, lokale Bots und Schnittstelle 2.0 (28.11.2026)

Die alte Seite (rund 20 KB, direkter `/api/viergewinnt`-Aufruf, Raum und
Kennung aus der Adresse) ist ersetzt. Das Brett bleibt 7 × 6, die Regeln sind
unverändert: Stein fällt in die gewählte Spalte, vier gleiche Steine
waagerecht, senkrecht oder schräg gewinnen, ein volles Brett ist remis.

- **Schnittstelle 2.0:** `window.VierGewinnt`, `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()` und
  `aktion(name, daten)`. Aktionen: `spalte {spalte:0…6}`, `start`, `pause`,
  `weiter`, `neu`, `stand {spiel,mark,gegner,marke,hinweis}`. Ereignisse:
  `viergewinnt:bereit`, `:zug {spalte}`, `:neu`, `:ende {grund,sieger,zuege}`,
  `:pausiert`, `:weiter`. Das Spiel ruft kein `/api/` auf und liest weder Raum
  noch Kennung aus der Adresse.
- **Startseite:** Einzelspieler gegen den Bot, zwei Spieler am Gerät,
  Bot-Stufen Leicht/Normal/Schwer, Designwahl vor dem Start und ein großer
  Startknopf. Die Auswahl bleibt über `localStorage` erhalten; im
  Connector-Rahmen hat dessen Stilwahl Vorrang.
- **Bots:** Leicht zieht meist zufällig und sieht nur selten einen direkten
  Sieg. Normal gewinnt sofort, blockt, meidet Spalten, die dem Gegner den
  nächsten Sieg schenken, und bewertet die Stellung. Schwer sucht vier Züge
  voraus (Alpha-Beta) und bewertet alle Viererfenster. Die drei Stufen sind
  damit nicht nur unterschiedlich schnell, sondern wählen andere Züge.
- **Drei Designs, nicht nur Farben:** Normal ist grün-goldenes Kasino mit
  runden Jetons und Goldrand. Mädchen ist creme-rosa mit Herzen, weichen
  Perlsteinen und rosa Rahmen. Buben ist schwarz-rot-metallisch mit
  rautenförmigen Steinen, Stahlrahmen und bedrohlicher Schrift. Jede Ansicht
  hat eigene Brettrahmen, Steinformationen und Startflächen.
- **Connector:** `VierGewinnt` steht in `SPIEL_API_NAMEN`; die Brücke
  (`vgBrueckeAn`, Takt 1000 ms) schiebt den Serverstand über
  `aktion("stand")` hinein und hört auf `viergewinnt:zug|neu`. Der Connector
  hält Raum, Identität, Transport und Wiederverbindung; Brett, Regeln, Bots
  und Designs liegen im Spiel. `connector.html` ist in beiden Ablagen
  byte-gleich.
- **Geprüft (Chromium, statischer Server und echter Go-Connector):**
  Direktstart, alle drei Designs (Hintergrund, Rahmen und Steine messbar
  verschieden), lokale Zwei-Spieler-Partie, Bot-Partie über die sichtbare
  Startseite. Bot-Messung mit derselben zufälligen Anfänger-Strategie, je
  fünf Partien: Leicht 3 Siege / 2 Niederlagen, Normal 0/5, Schwer 0/5;
  Normal und Schwer antworten auf dieselbe Eröffnung ab dem sechsten Zug
  unterschiedlich. 390 × 844: Brett 374 × 323 px, Seite genau 844 px hoch,
  `scrollWidth` 390 = kein Querscrollen, Startknopf ohne Scrollen sichtbar.
  1100 × 800: kein Querscrollen, kein Konsolenfehler.
- **Online geprüft mit zwei getrennten Browser-Kontexten:** Einladung und
  Annahme (je 200), beide sehen ihr eigenes Brett (`red`/`blue`), sieben
  Züge bis zum Sieg, Ergebnis „Gewonnen“/„Verloren“ auf beiden Seiten,
  „Noch eine Runde“ setzt beide auf 0 Züge zurück. Wiederverbindung: nach
  Neuladen des blauen Tabs sind Marke `blue`, Status `active`, der gesetzte
  Stein und der Zugstand wieder da. Keine Konsolenfehler.
- **Veröffentlicht:** Spiel-Hash `284d0d9a72b8…` lokal, auf Render und auf
  GitHub Pages identisch; der Connector auf Render hat denselben Hash wie
  lokal. Live-Smoke auf Render: Direktstart (Status `active`, zwei Züge) und
  eine Online-Partie mit zwei getrennten Kontexten bis „Gewonnen“/„Verloren“,
  danach „Noch eine Runde“ auf 0 Züge. Keine Konsolenfehler.
- **Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz, ein zweiter
  kompletter Mehrrundenlauf nach der Wiederverbindung.
- **Dateien:** `spiele/brettspiele/viergewinnt/viergewinnt.html`,
  `spiele/connector/connector.html` und `spiele/connector-online/connector.html`.
  Der Go-Server (`viergewinnt.go`, `bot_viergewinnt.go`) blieb unverändert.
- **Nächstes noch offenes Spiel:** Mastermind (die bestehende Seite nutzt
  noch den alten Weg und hat keine Schnittstelle 2.0).


## Mastermind – Startseite, drei Designs, lokale Bots und Schnittstelle 2.0 (29.11.2026)

Die alte Seite (direkter `/api/mastermind`-Aufruf, Raum und Kennung aus der
Adresse, keine Startseite) ist ersetzt. Der Code bleibt vier Farbplätze lang,
Farben dürfen sich wiederholen, schwarze Stifte zählen richtige Plätze, weiße
Stifte richtige Farben an falscher Stelle.

- **Schnittstelle 2.0:** `window.Mastermind`, `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()` und
  `aktion(name, daten)`. Aktionen: `rate {rate:[…]}`, `start`, `pause`,
  `weiter`, `neu`, `stand {spiel,mark,gegner,marke,hinweis}`. Ereignisse:
  `mastermind:bereit`, `:rate {rate}`, `:neu`, `:ende
  {grund,sieger,versuche,farben,modus}`, `:pausiert`, `:weiter`. Das Spiel ruft
  kein `/api/` auf und liest weder Raum noch Kennung aus der Adresse.
- **Startseite:** Gegen den Bot (wer den Code zuerst knackt), allein (Code in
  zehn Versuchen) und zwei Personen am Gerät. Bot-Stufen Leicht/Normal/Schwer
  steuern Farbzahl und Bot; im lokalen Zweierspiel sind sechs Farben fest.
  Designwahl vor dem Start, großer Startknopf, keine zusätzlichen Erklärboxen.
- **Bots:** Leicht rät ohne Rücksicht auf Rückmeldungen. Normal behält nur
  Codes, die zu den schwarzen Treffern passen, und rät zufällig daraus; damit
  übersieht sie weiße Treffer bewusst. Schwer filtert mit schwarzen und weißen
  Treffern und wählt per Minimax den Versuch, der den schlimmsten
  Kandidatenrest am stärksten verkleinert. Gemessen mit derselben zufälligen
  menschlichen Eröffnung, je fünf Partien: Leicht brauchte im Mittel über zehn
  Versuche und gewann zweimal; Normal siegte fünfmal in 4,4 Versuchen; Schwer
  siegte fünfmal in 3,0 Versuchen.
- **Drei Designs, nicht nur Farben:** Normal ist grün-goldenes Kasino mit
  Goldrand und runden Perlen. Mädchen ist creme-rosa mit Herzen, weichen
  Perlsteinen und rosa Rahmen. Buben ist schwarz-rot-metallisch mit
  rautenförmigen Steinen, Stahlkanten und bedrohlicher Schrift. Jede Ansicht
  hat eigene Startfläche, Rahmen, Steine und Statuszeile; Lesbarkeit und
  Spielbarkeit bleiben vorn.
- **Connector:** `Mastermind` steht in `SPIEL_API_NAMEN`; die Brücke
  (`mmBrueckeAn`, Takt 1000 ms) schiebt den Serverstand über
  `aktion("stand")` hinein und hört auf `mastermind:rate|neu`. Ein verspäteter
  leerer Abruf setzt eine laufende Partie nicht mehr zurück. `refreshMastermind`
  hält Einladung, laufende Partie und Ergebnis in der Connector-Statuszeile.
  Der Connector hält Raum, Identität, Transport und Wiederverbindung; Brett,
  Regeln, Bots und Designs liegen im Spiel. `connector.html` ist in beiden
  Ablagen byte-gleich.
- **Geprüft (Chromium, statischer Server und echter Go-Connector):**
  Direktstart, Solo-Sieg und -Niederlage, Bot-Partie über die sichtbare
  Startseite, lokales Zweierspiel mit Zugwechsel, Pause/Weiter, Spielende,
  Neustart und Rückkehr zur Startseite. Alle drei Designs und alle drei
  Bot-Stufen angesteuert. 390 × 844: Seite genau 844 px hoch, `scrollWidth`
  390 = kein Querscrollen, Startknopf sichtbar, neun Reihen 374 × 286 px ohne
  Überlauf. 820 × 1180: zwei Tafeln à 388 px. 1100 × 800: kein Querscrollen.
  Keine Konsolen- oder Seitenfehler. `go test -run Mastermind ./...` grün.
- **Online geprüft mit zwei getrennten Browser-Kontexten:** Einladung und
  Annahme, beide sehen ihr eigenes Brett (`red`/`blue`), abwechselnde Züge,
  vollständige Partie bis „Verloren“/„Gewonnen“ (blau knackte den Code im
  vierten Versuch), „Neue Runde“ setzt beide auf 0 Züge und `active` zurück.
  Wiederverbindung: nach Neuladen des blauen Tabs sind Marke `blue`, Status
  `active` und beide Reihen wieder da. Keine Konsolenfehler.
- **Veröffentlicht:** Spiel-Hash `f4eed62a82f811adbc067b796cb6cfc373bb19432d17e045aeb439611b827adc` lokal, auf Render und auf GitHub Pages identisch; der Connector auf Render hat denselben Hash wie beide lokalen Kopien (`753b5e471143ee5c6dc1fc0fa375fe92ab115d00b97e7c226c90f91fc2c0210d`). Live-Smoke auf Render: Startseite, Solo-Partie, Code im ersten Versuch geknackt, Status `finished`, keine Konsolenfehler.
- **Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz, mehrere
  aufeinanderfolgende Online-Runden nach der Wiederverbindung.
- **Dateien:** `spiele/brettspiele/mastermind/mastermind.html`,
  `spiele/connector/connector.html` und `spiele/connector-online/connector.html`.
  Die Go-Dateien (`mastermind.go`, `bot_mastermind.go`) blieben unverändert.
- **Nächstes noch offenes Spiel:** Backgammon war zu diesem Zeitpunkt noch
  offen; inzwischen ist es migriert (Abschnitt darunter). Danach ist **Halma**
  das nächste Brettspiel ohne Schnittstelle 2.0. Mahjong bleibt ausdrücklich
  unangetastet.


## Memory – Startseite, drei Designs, lokale Bots und Schnittstelle 2.0 (29.11.2026)

Die alte Seite (eigener `/api/memory`-Aufruf, Raum und Kennung aus der
Adresse, keine Startseite) ist ersetzt. Das Spiel behält seine Regeln: ein
gemeinsames Brett, abwechselnd zwei Karten, ein Treffer bleibt offen und der
Treffernde ist noch einmal dran; am Ende gewinnt die Mehrheit der Paare.

- **Schnittstelle 2.0:** `window.Memory`, `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`, `resume()` und
  `aktion(name, daten)`. Aktionen: `flip {feld}`, `start`, `pause`, `weiter`,
  `neu`, `stand {spiel,mark,gegner,marke,hinweis}`. Ereignisse:
  `memory:bereit`, `:flip {feld}`, `:neu`, `:ende
  {grund,sieger,punkte,zuege,brett,stufe,zeit,modus}`, `:pausiert`, `:weiter`.
  Das Spiel ruft kein `/api/` auf und liest weder Raum noch Kennung aus der
  Adresse.
- **Startseite:** Gegen den Bot (Leicht/Normal/Schwer), zwei Personen am Gerät
  und Online über den Connector. Brett 4 × 3 (6 Paare), 4 × 4 (8 Paare) oder
  4 × 5 (10 Paare). Designwahl vor dem Start, großer Startknopf, keine
  zusätzlichen Erklärboxen.
- **Bots:** Die lokale KI merkt sich aufgedeckte Karten und findet bekannte
  Paare. Leicht behält nur 3 Karten und irrt zu 35 %, Normal 8 Karten und 8 %,
  Schwer 99 Karten und 0 %. Gemessen mit derselben zufälligen menschlichen
  Eröffnung, je drei Partien auf 4 × 4: Leicht fand der Bot im Mittel 5,3
  Paare (Mensch 2,7), eine Partie endete 4:4; Normal 7,0 (Mensch 1,0); Schwer
  8,0 (Mensch 0,0). Durchschnittliche Zugzahl 31,7 / 17,0 / 13,7.
- **Drei Designs, nicht nur Farben:** Normal ist grün-goldenes Kasino mit
  Goldraute, Papierkarten und Goldrand. Mädchen ist creme-rosa mit
  Herzkulisse, gepunkteten rosa Kartenrückseiten, weißen Karten und
  Herzdetails. Buben ist schwarz-rot-metallisch mit Stahlraster, roten
  Kanten, dunklen Karten und Leuchtzeichen. Jede Ansicht hat eigene Flächen,
  Karten, Statuszeile und Startseite; Lesbarkeit bleibt vorn.
- **Connector:** `Memory` steht in `SPIEL_API_NAMEN`; die Brücke
  (`memBrueckeAn`, Takt 900 ms) schiebt den Serverstand über
  `aktion("stand")` hinein und hört auf `memory:flip|neu`. `refreshMemory`
  hält Einladung, laufende Partie und Ergebnis in der Statuszeile. Ein
  verspäteter leerer Abruf setzt eine laufende Online-Partie nicht zurück.
  Der Connector hält Raum, Identität, Transport und Wiederverbindung; Brett,
  Regeln, Bots und Designs liegen im Spiel. `connector.html` ist in beiden
  Ablagen byte-gleich.
- **Geprüft (Chromium, statischer Server und echter Go-Connector):**
  Direktstart, Bot-Partie, lokales Zweierspiel mit Treffer (gleicher Spieler
  bleibt dran) und Fehlversuch (Wechsel), vollständige Partie bis zum
  Ergebnisblatt, „Noch eine Runde“ und „Zum Start“, Pause/Weiter auch direkt
  nach einem Fehlversuch. Alle drei Designs und alle drei Bot-Stufen
  angesteuert. 390 × 844: Seite genau 844 px hoch, `scrollWidth` 390, Brett
  345,9 × 456,2 px, Karte 82,7 × 110,3 px. 320 × 568: Startseite 495 px hoch
  und ohne Scrollen, Brett 210,8 × 276 px. 820 × 1180: Brett 420 × 552 px.
  1100 × 800: kein Querscrollen. Im Connector-Rahmen bei 390 px: Brett
  327,8 px breit, Karten 78,2 × 104,3 px (6 Paare), nichts abgeschnitten.
  Keine Konsolen- oder Seitenfehler.
- **Online geprüft mit zwei getrennten Browser-Kontexten:** Einladung und
  Annahme, beide sehen ihr eigenes Brett (`red`/`blue`), abwechselnde Züge,
  vollständige Partie über 6 Paare (3 : 3, 11 Züge, Unentschieden), beide
  Ergebnisblätter, „Noch eine Runde“ setzt beide auf 0 Paare/0 Züge und
  `active`, Wiederverbindung nach Neuladen des blauen Tabs liefert wieder
  Marke `blue`, Status `active` und den neuen Serverstand. Design aus dem
  Connector hat Vorrang: Blau bekam Mädchen, Rot Buben, die Designwahl im
  Spiel war ausgeblendet. Keine Konsolenfehler.
- **Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz, mehrere
  aufeinanderfolgende Online-Runden nach der Wiederverbindung.
- **Dateien:** `spiele/brettspiele/memory/memory.html`,
  `spiele/connector/connector.html` und `spiele/connector-online/connector.html`.
  Die Go-Dateien (`memory.go`, `bot_memory.go`) blieben unverändert.
- **Veröffentlicht:** Spiel-Hash `eec1370ed2142732b627c27c4be2cb3f04b82ad14e9fb2da6b76b87115ba7103` lokal, auf Render und auf GitHub Pages identisch; der Connector hat lokal, auf Render und auf GitHub Pages den Hash `a4d28e7e6f5f9e0a3d344c9b47123c33d85cb1145615f48da55f05281eb68f26`. Live-Smoke auf Render: Startseite, Bot-Brett, Kartenaufdeckung, keine Konsolenfehler; eine vollständige Online-Partie mit zwei getrennten Kontexten endete 3 : 3 (10 Züge), danach „Noch eine Runde“ auf 0 Paare/0 Züge und blaue Wiederverbindung mit Marke `blue`.
- **Nächstes noch offenes Spiel:** Halma (die bestehende Seite hat keine
  Schnittstelle 2.0). Mahjong bleibt ausdrücklich unangetastet.


## Backgammon – Startseite, drei Designs, lokale Bots und Schnittstelle 2.0 (29.11.2026)

Die alte Seite (eigener `/api/backgammon`-Aufruf, Raum und Kennung aus der
Adresse, keine Startseite) ist ersetzt. Das Spiel behält die Regeln: 24 Punkte,
Bar, Heimfeld, Auswürfeln, Pasch als vier Züge, Gammon 2 und Backgammon 3
Punkte. Die Go-Servermechanik (`backgammon.go`, `bot_backgammon.go`) blieb
unverändert die Online-Autorität; die lokale Intelligenz liegt in der Seite.

- **Schnittstelle 2.0:** `window.Backgammon`, `version:"2.0.0"`, `bereit`,
  `whenReady()`, `start()`, `einstellungen()`, `zustand()`,
  `startbildschirm()`/`stop()`, `pause()`/`resume()` und
  `aktion(name, daten)`. Aktionen: `wurf`/`roll`, `zug`/`move`, `stand`,
  `neu`, `pause`, `weiter`, `zurueck`. Ereignisse: `backgammon:bereit`,
  `:wurf`, `:zug {from,to,die}`, `:ende`, `:neu`, `:pausiert`, `:weiter`.
  `zustand()` nennt zusätzlich `points` (24 Zahlen), `bar`, `off`, `dice`,
  `player`, `rolled`, `status`, `mark`, `marke` und die Namen. Das Spiel ruft
  kein `/api/` auf und liest weder Raum noch Kennung aus der Adresse.
- **Startseite:** Gegen den Bot (Leicht/Normal/Schwer), zwei Personen am Gerät
  und Online über den Connector. Drei Designkarten, deutlich sichtbarer
  Startknopf, keine zusätzlichen Erklärboxen. `start({stil})` allein setzt nur
  die Ansicht und startet keine Partie; so kann der Connector den Stil vor dem
  Serverstand setzen. Der Connector-Stil hat Vorrang, die Stilwahl im Spiel ist
  im Online-Modus ausgeblendet.
- **Bots:** Alle drei Stufen nutzen volle legale Zugfolgen, unterscheiden sich
  aber messbar. Leicht wählt zu 55 % zufällig, Normal bewertet die Stellung,
  Schwer zusätzlich Risiko, Blockade und Heimatfeld. Auf einer festen
  Mittelfeldstellung mit 55 legalen Zugfolgen (500 Läufe je Stufe): Leicht
  erreichte im Mittel −39,6 Punkte der gemeinsamen Schwer-Bewertung (Maximum
  51,2), ließ in 8,8 % der Läufe einen ungedeckten Stein auf Feld 14 und
  spielte alle 55 Varianten; Normal und Schwer erreichten beide 51,2, ließen
  den Stein nie ungedeckt und wählten je eine Variante. Auf 80 zufälligen
  Stellungen wählten Normal und Schwer in 29 Fällen unterschiedlich; in den
  sechs ausgewerteten Fällen lag Schwer unter derselben Bewertung vorn (z. B.
  26,7 statt −37,5 und 213,3 statt 156,3, jeweils mit zwei statt vier
  ungedeckten Steinen). Zusätzlich liefen je Stufe kurze Ausschnitte mit 12,
  8 und 14 Bot-Zügen; alle aktiv, keine Fehler. Vollständige Partien pro Stufe
  wurden nicht gemessen.
- **Drei Designs, nicht nur Farben:** Normal ist grün-golden mit edlen Flächen
  und Goldrand; Mädchen ist creme-rosa/rosé mit weichen Punkten, rosa Steinen
  und Schleifen-Details, ohne riesige grelle Pinkflächen; Buben ist
  schwarz-dunkelrot-metallisch mit Stahlraster, roten Kanten und bedrohlichen
  Markierungen. Jede Ansicht hat eigene Flächen, Steine, Punkte, Knöpfe und
  Startseite; Lesbarkeit bleibt vorn.
- **Grafik und Bedienung:** SVG-Brett mit 24 Punkten, Bar, realistischen
  Steinen, Ziel- und Quellmarkierungen, Würfelanimation, Pause, Ergebnisblatt,
  Neustart und Zurück. Die Bar ist anklickbar; die Hervorhebung blockiert keine
  Klicks mehr. Bei kleinen Geräten werden „DEIN ZUG“ und „PARTIE“ ausgeblendet,
  damit das Brett ohne Scrollen passt.
- **Connector:** `Backgammon` steht in `SPIEL_API_NAMEN`; die Brücke
  (`bgBrueckeAn`, Takt 900 ms) schiebt den Serverstand über `aktion("stand")`
  hinein und hört auf `backgammon:wurf|zug|neu`. `refreshBackgammon` hält
  Einladung, laufende Partie und Ergebnis in der Statuszeile. Der Connector
  hält Raum, Identität, Transport und Wiederverbindung; Brett, Regeln, Bots
  und Designs liegen im Spiel. Ein verspäteter leerer Abruf setzt eine
  laufende Online-Partie nicht zurück. `connector.html` ist in beiden Ablagen
  und in `connector-online` byte-gleich.
- **Geprüft (Chromium, statischer Server und echter Go-Connector):**
  Direktstart bei 390 × 844 (Startseite 786 px, Spiel genau 844 px, kein
  Scrollen), 320 × 568 (Startseite 512 px), 1280 × 800; alle drei Designs je
  30 Figuren, keine Konsolenfehler. Vollständige lokale Partie automatisiert:
  178 Züge, 15 : 0 für Blau, Ergebnis „Backgammon · 3 Punkte“, Ergebnisblatt,
  „Noch eine Runde“ → 0 : 0, „Zum Start“ → Startseite. API: `whenReady`,
  ungültige Konfigurationen, Stil-only, Start/Pause/Resume, unbekannte
  Aktion, `stop`, Kopien; 0 Fehler.
- **Online geprüft mit zwei getrennten Browser-Kontexten:** Einladung und
  Annahme, Startzustand `online:true`, Marke `red`, 12 Karten/Steine,
  Connector-Brücke offen und Takt aktiv. Vollständige Partie über 117
  Aktionen bis 15 : 10 für Rot, beide Seiten `finished` und beide
  Ergebnisblätter; „Noch eine Runde“ setzt beide auf 0 : 0 und `active`;
  Wiederverbindung nach Neuladen des blauen Tabs liefert wieder Marke `blue`,
  Status `active` und dieselbe Marke `TG-80D4`. Keine Konsolen- oder
  Seitenfehler.
- **Nicht geprüft:** echtes Touch-Gerät, sehr langsames Netz, mehrere
  aufeinanderfolgende Online-Runden nach der Wiederverbindung, vollständige
  Bot-Partien je Stufe.
- **Dateien:** `spiele/brettspiele/backgammon/backgammon.html`,
  `spiele/connector/connector.html` und
  `spiele/connector-online/connector.html`. Die Go-Dateien blieben unverändert.
- **Sicherung:** `C:\Users\DarkP\Documents\arbeit\temp\ausgelagert-2026-12-09\Homepage\sicherung-aus-arbeitskopie\backgammon-2026-11-29-vor-2.0\` mit der alten
  Seite, beiden Connector-Fassungen und den beiden Go-Dateien.
- **Veröffentlicht (Commit `571980b`):** Der ausgelieferte Spielstand hat den
  Hash `2229d2ce76b448d44bbfa6b3adc122d5c7b5bcca538c688c5a105b9996423940`
  (Git-Fassung; die Windows-Arbeitskopie hat CRLF und deshalb einen anderen
  Byte-Hash), der Connector den Hash
  `1f3cc7c5076b7932f8acf42150042f98ac76a2bc29650343151ea0c0ac4a20e6`.
  Render und GitHub Pages liefern beide Spiel- und Connector-Hashes exakt so.
- **Live-Smoke auf Render (zwei Kontexte, 390 × 844 und 1280 × 900):**
  Connector geladen, `Backgammon` in `SPIEL_API_NAMEN`, Einladung und Annahme
  erfolgreich, beide Rahmen `active` mit Marke `red`/`blue` und zusammen
  30 Steinen. Wurf über `Backgammon.aktion("wurf")` kam als Pasch
  `[3,3,3,3]` an, `rolled:true`. Keine Konsolen- oder Seitenfehler.
- **Nächstes noch offenes Spiel:** Halma (die bestehende Seite hat keine
  Schnittstelle 2.0). Mahjong bleibt ausdrücklich unangetastet.

## Verbindlicher Touch-Standard
Connector und jedes Spiel laden spiele/touch.css auch beim Direktstart,
über den Import in spiele/schrift.css oder direkt bei bedingter oder fehlender Schrift.
Einzeldateien betten die Regel html:root { touch-action: manipulation; } ein.
Kein globales Abfangen von Touch- oder Doppelklickereignissen. Eigene Gesten
nur am Spielfeld einschränken. Chat, Eingaben, Menüs und bewussten Zoom
erhalten. Schnelle Tipps im Hoch- und Querformat auf Android prüfen.

## Responsive Spielflächen
Die tatsächlich verfügbare Breite und Höhe im iframe bestimmen das Layout.
schrift.css bietet --tg-dialogbreite, --tg-ziel und --tg-luft für Menüs und Dialoge.
Auf kleinen Flächen kompakte Bedienelemente, auf Touch-Tablets größere Schrift
und Ziele, bei Mausbedienung begrenzte Dialogbreite. Brett und Canvas proportional
einpassen. Keine allgemeine Zoomstufe. Start, Auswahl, Spiel, Einstellungen und
Ergebnis in beiden Ausrichtungen und im Vollbild je Stil prüfen.
