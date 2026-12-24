# GECKO WARS – Einbindung in die TrashyGecko-Homepage

GECKO WARS ist eine normale, eigenständige Spielseite. Es gibt **keine**
Connector-Einbettung, keinen Raumcode und keine Serverabhängigkeit.

## Ordner und Adressen

```text
Homepage/
  spiele/
    gecko-wars/
      index.html
      css/
      js/
      assets/
      docs/
    bilder/highlights/gecko-wars.jpg
    spieldaten.js
    spiele.html
```

- Direkter Einstieg: `spiele/gecko-wars/index.html`
- Eintrag in der Spielhalle: `spiele/spiele.html` (Highlight und Arcade-Karte)
- Vorschaugrafik: `spiele/bilder/highlights/gecko-wars.jpg`
- Katalogdaten: `spiele/spieldaten.js`, Eintrag `Gecko Wars`

Der Link in der Spielhalle führt direkt auf `gecko-wars/index.html` und
damit **nicht** in den Connector. Das Spiel selbst liest weder `room` noch
`name` noch `id` aus der Adresse und öffnet keine WebSockets.

## Gestaltung der Homepage

- Die gemeinsame Stilwahl läuft über `spiele/stil.js` (`TGStil`).
  Die internen IDs `normal`, `maedchen`, `buben` werden auf der Homepage
  als `klassisch`, `maedchen`, `buben` angezeigt.
- Der Rückweg läuft über `spiele/zurueck.js`; auf der Seite steht dafür
  `data-tg-zurueck` und im Spielbildschirm ein `data-ziel=".game-actions"`-
  Einstieg.
- Die Spielseite lädt `../stil.js` vor den Spielskripten und
  `../zurueck.js` nach der Spieloberfläche. Alle übrigen Pfade sind relativ,
  damit die Seite unter `/spiele/`, unter einem Unterpfad und über
  `file://` funktioniert.
- Das Design des Spiels bleibt eigenständig; die Homepage liefert nur
  Rahmen, Stilwahl und Rückweg.

## Start und API

Die Spielseite lädt ihre Skripte in dieser Reihenfolge:

```html
<script src="../stil.js"></script>
<script src="js/config.js" defer></script>
<script src="js/terrain.js" defer></script>
<script src="js/entities.js" defer></script>
<script src="js/art.js" defer></script>
<script src="js/styles.js" defer></script>
<script src="js/renderer.js" defer></script>
<script src="js/bot.js" defer></script>
<script src="js/game.js" defer></script>
<script src="js/ui.js" defer></script>
<script src="js/api.js" defer></script>
<script src="js/main.js" defer></script>
<script src="../zurueck.js" data-ziel=".game-actions" data-vor="#helpButton"></script>
```

Danach ist `window.GeckoWars` bereit:

```js
await GeckoWars.whenReady();

GeckoWars.start({
  playerCount: 2,
  fightersPerPlayer: 1,
  mode: 'local',
  battle: 'ffa',
  map: 'huegel',
  arsenal: 'standard',
  stil: 'normal'
});

GeckoWars.aktion('waffe', { weaponId: 'bazooka' });
GeckoWars.aktion('zielen', { angle: 55, power: 80 });
GeckoWars.aktion('feuer');
```

Der Startbildschirm selbst nutzt denselben Weg (`UI.start` wird von der
API mit derselben Konfiguration aufgerufen). Es gibt keinen zweiten
Startpfad für eine Plattform.

## Ablauf in der Spielhalle

1. `spiele.html` öffnen.
2. Auf die GECKO-WARS-Karte oder das Highlight klicken.
3. Die Spielseite öffnet sich direkt.
4. Startbildschirm ausfüllen und **SPIEL STARTEN** drücken.
5. Über den Rückweg oder den Footer-Link zur Spieleübersicht zurückkehren.

## Prüfliste

1. `spiele/spiele.html` lädt ohne Konsolenfehler.
2. Die GECKO-WARS-Karte und das Highlight führen direkt auf die Spielseite.
3. Die direkte Adresse `spiele/gecko-wars/index.html` funktioniert ohne
   vorherigen Klick.
4. `GeckoWars.whenReady()` löst mit `{ok:true, version:'2.0.0'}` auf.
5. Eine vollständige Partie läuft bis zum Gameover.
6. `geckowars:ende` kommt genau einmal, `stop()` löst es nicht aus.
7. `zustand()` und `einstellungen()` liefern Kopien.
8. Alle drei Stile lassen sich über `TGStil` und die Spiel-API wechseln.
9. Das Feld bleibt bei ruhiger Maus/Tastatur stabil; bei einer echten
   Fensteränderung passt es sich einmal an und behält 16:9.
10. Bei 390×844, 844×390 und 1280×800 gibt es kein horizontales Scrollen
    und keine abgeschnittenen Bedienelemente.

## Hosting

Das Spiel ist statisch. Render und GitHub Pages liefern die Dateien aus;
der Render-Docker-Build kopiert die gesamte Homepage und nimmt den Ordner
`spiele/gecko-wars` automatisch mit. Es gibt keine Datenbank, keine
Geheimnisse und keine API-Routen für das Spiel.
