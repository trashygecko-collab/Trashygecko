# GECKO WARS – Spiel-API 2.0

Die API ist eigenständig. Sie kennt keinen Connector, keine Räume, keine
Serveradresse und keine Plattform-Identitäten. Alle Aufrufe antworten und
werfen nie.

## Namensraum

Nach dem Laden von `js/api.js` und dem Bootstrap in `js/main.js` gibt es
genau einen öffentlichen Namensraum:

```js
window.GeckoWars
```

`window.GeckoWarsAPI` existiert nicht mehr.

```js
GeckoWars.version          // '2.0.0'
GeckoWars.bereit           // true nach der Initialisierung
GeckoWars.whenReady()      // Promise<{ok:true, version}>
GeckoWars.start(config?)   // synchrones Ergebnis
GeckoWars.einstellungen()  // Startmöglichkeiten
GeckoWars.zustand()        // Kopie der Momentaufnahme
GeckoWars.startbildschirm()
GeckoWars.stop()
GeckoWars.pause()
GeckoWars.resume()
GeckoWars.aktion(name, daten?)
```

Die Methoden sind zusätzlich unter `GeckoWars.API` erreichbar. Die
Schnittstelle wird nach `bereit` eingefroren.

## Lebenszyklus

### `whenReady()`

Löst mit `{ok:true, version:'2.0.0'}` auf, sobald die Oberfläche bereit ist,
und sofort, wenn sie es bereits ist. Das Promise lehnt nie ab.

### `start(config?)`

Startet eine Partie. Fehlende Felder bleiben auf der aktuellen Auswahl.
`null`/`undefined` als ganzes Argument starten mit der aktuellen Auswahl.
Während einer **laufenden** Partie antwortet der Aufruf mit
`{ok:false, fehler:'spiel-laeuft'}`; nach einem Gameover oder nach `stop()`
startet er eine neue Partie.

Nur `{stil:'…'}` wechselt lediglich die Darstellung, ohne eine Partie zu
starten oder neu zu beginnen.

```js
GeckoWars.start({
  playerCount: 2,
  fightersPerPlayer: 2,
  mode: 'local',
  battle: 'ffa',
  difficulty: 'normal',
  map: 'huegel',
  arsenal: 'standard',
  stil: 'normal',
  grenadeFuse: 2.7,
  seed: 2026
});
```

Erfolgsantwort mit den tatsächlich übernommenen Werten:

```js
{
  ok: true,
  gestartet: true,
  stil: 'normal',
  playerCount: 2,
  fightersPerPlayer: 2,
  mode: 'local',
  battle: 'ffa',
  map: 'huegel',
  arsenal: 'standard',
  level: 1,
  levelAnzahl: 1
}
```

Unbekannte Felder, falsche Typen oder ungültige Werte ändern den Zustand
nicht.

### Erlaubte Startfelder

| Feld | Typ | Werte |
| --- | --- | --- |
| `playerCount` | ganze Zahl | 2–4 |
| `fightersPerPlayer` | ganze Zahl | 1–4 |
| `mode` | Text | `local`, `bots` |
| `battle` | Text | `ffa`, `team` |
| `difficulty` | Text | `easy`, `normal`, `hard` |
| `map` | Text | `zufall`, `huegel`, `canyon`, `inseln`, `festung` |
| `arsenal` | Text | `standard`, `heavy`, `chaos` |
| `stil` | Text | `normal`, `maedchen`, `buben` (Alias `klassisch` → `normal`) |
| `grenadeFuse` | Zahl | 0,8–5,0 Sekunden |
| `seed` | ganze Zahl oder `null` | Karten-Seed |
| `players` | Array oder `null` | optionale externe Spielerobjekte |

### `einstellungen()`

Liefert eine Kopie der Startmöglichkeiten und der aktuellen Auswahl:

```js
{
  ok: true,
  styles: ['normal', 'maedchen', 'buben'],
  style: 'normal',
  playerCount: { min: 2, max: 4, value: 2 },
  fightersPerPlayer: { min: 1, max: 4, value: 2 },
  modes: ['local', 'bots'],
  battles: ['ffa', 'team'],
  difficulties: ['easy', 'normal', 'hard'],
  maps: ['zufall', 'huegel', 'canyon', 'inseln', 'festung'],
  arsenals: ['standard', 'heavy', 'chaos'],
  grenadeFuse: { min: 0.8, max: 5, value: 2.7 },
  level: 1,
  levelAnzahl: 1
}
```

### `zustand()`

Liefert immer eine Kopie. Ohne Partie:

```js
{
  laeuft: false,
  pausiert: false,
  tick: 0,
  richtung: { x: 0, y: 0 },
  level: 1,
  punkte: 0,
  extras: [],
  startbildschirm: true,
  phase: 'start',
  style: 'normal'
}
```

Mit Partie kommen unter anderem `laeuft`, `pausiert`, `tick`, `phase`,
`style`, `round`, `activePlayerId`, `activeFighterId`, `winkel`, `kraft`,
`spieler` (mit Figuren, HP, Munition, Schüssen, Kills, Schaden) und
`extras` (Minen und Gefahren) hinzu. Interne Spielobjekte, Canvas, Timer
oder Terrainmasken werden nicht herausgegeben.

### `pause()` / `resume()`

Antworten mit dem neuen Pausenzustand, auch wenn er sich nicht geändert hat:

```js
GeckoWars.pause();   // {ok:true, pausiert:true}
GeckoWars.resume();  // {ok:true, pausiert:false}
```

Ohne Partie: `{ok:false, fehler:'spiel-laeuft-nicht'}`.

### `stop()` / `startbildschirm()`

Brechen die Partie ab und kehren zur Auswahl zurück. Sie sind wiederholbar
und antworten immer `{ok:true}`. Ein Abbruch löst **kein** `geckowars:ende`
aus.

## Aktionen

`aktion(name, daten)` löst genau eine Aktion aus. `daten` ist standardmäßig
`{}`; ein Nicht-Objekt ergibt `{ok:false, fehler:'daten-muessen-objekt-sein'}`.

| Name | Daten | Wirkung |
| --- | --- | --- |
| `waehlen` | `fighterId` | eigene Figur des aktiven Spielers wählen |
| `bewegen` | `x` | Bewegungsziel auf der Welt-X-Achse setzen |
| `zielen` | `angle`, `power` | Winkel 0–180 und Kraft 10–100 setzen |
| `waffe` | `weaponId` | Waffe wählen, sofern Munition vorhanden ist |
| `zuenden` | `seconds` oder `fuse` | Zündzeit der Granate setzen (0,8–5,0) |
| `feuer` | – | aktuellen Schuss auslösen |
| `pause` | – | pausieren |
| `weiter` | – | fortsetzen |
| `stil` | `stil` oder `style` | Darstellung wechseln, ohne den Zug zu verändern |
| `neu` | – | mit der letzten Auswahl und neuem Seed neu starten |
| `stopp` | – | zum Startbildschirm zurückkehren |

Beispiel:

```js
GeckoWars.aktion('waehlen', { fighterId: 'player-1:f1' });
GeckoWars.aktion('waffe', { weaponId: 'grenade' });
GeckoWars.aktion('zuenden', { seconds: 2.7 });
GeckoWars.aktion('zielen', { angle: 58, power: 78 });
GeckoWars.aktion('feuer');
```

Erfolg:

```js
{ ok: true, aktion: 'feuer', tick: 12, phase: 'resolving' }
```

## Fehler

| Fehler | Bedeutung |
| --- | --- |
| `spiel-nicht-bereit` | Aufruf vor der Initialisierung |
| `konfiguration-muss-objekt-sein` | Startkonfiguration ist kein Objekt |
| `unbekanntes-feld` | Feld außerhalb der erlaubten Startfelder; `feld` nennt es |
| `stil-muss-text-sein` | `stil` ist kein Text |
| `unbekannter-stil` | Stil-ID ist unbekannt |
| `ungueltiger-wert` | Zahl, Modus, Karte usw. liegt außerhalb des Bereichs; `feld` nennt es |
| `spiel-laeuft` | `start()` während einer laufenden Partie |
| `spiel-laeuft-nicht` | `pause()`, `resume()` oder `aktion()` ohne Partie |
| `daten-muessen-objekt-sein` | Aktionsdaten sind kein Objekt |
| `unbekannte-aktion` | Aktionsname ist unbekannt |
| `aktion-nicht-erlaubt` | Aktion ist im aktuellen Zustand nicht möglich |
| `start-fehlgeschlagen` | interne Startroutine konnte die Partie nicht anlegen |

## Ereignisse

Alle Ereignisse sind `CustomEvent`s auf `window`:

| Ereignis | Detail | Wann |
| --- | --- | --- |
| `geckowars:bereit` | `{version}` | genau einmal nach der Initialisierung |
| `geckowars:ende` | `{grund, punkte, level, levelAnzahl, tick}` | genau einmal je ausgespielter Partie |
| `geckowars:pausiert` | `{tick}` | wenn eine laufende Partie angehalten wird |
| `geckowars:weiter` | `{tick}` | wenn eine angehaltene Partie fortgesetzt wird |

`geckowars:ende` wird vor dem Gameover-Dialog ausgelöst. `pause()` in der
Pause und `resume()` im Lauf lösen kein Ereignis aus. `stop()` löst kein
Ergebnis aus.

## Komplettes Beispiel

```js
async function demo() {
  await GeckoWars.whenReady();
  GeckoWars.start({
    playerCount: 2,
    fightersPerPlayer: 2,
    mode: 'local',
    battle: 'ffa',
    map: 'huegel',
    stil: 'normal'
  });

  GeckoWars.aktion('waffe', { weaponId: 'grenade' });
  GeckoWars.aktion('zielen', { angle: 58, power: 78 });
  GeckoWars.aktion('feuer');

  GeckoWars.start({ stil: 'maedchen' });
  GeckoWars.pause();
  GeckoWars.resume();
  GeckoWars.stop();
}
```

Die API ist vollständig eigenständig und ruft keine Connector-Funktionen
auf.
