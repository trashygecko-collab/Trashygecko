# Bibliotheken und Lizenzen – Gecko Visualizer

Alle Bibliotheken liegen lokal unter `spiele/werkzeuge/visualizer/lib/`.
Es werden keine externen Dienste, Schriften oder CDNs geladen.

| Datei | Paket | Version | Lizenz | Quelle |
| --- | --- | --- | --- | --- |
| `butterchurn.min.js` | [butterchurn](https://github.com/jberg/butterchurn) | 2.6.7 | MIT | npm `butterchurn@2.6.7` |
| `butterchurnPresets.min.js` | [butterchurn-presets](https://github.com/jberg/butterchurn-presets) | 2.4.7 | MIT | npm `butterchurn-presets@2.4.7` |
| `butterchurnPresetsExtra.min.js` | butterchurn-presets (Paket „Extra“) | 2.4.7 | MIT | npm `butterchurn-presets@2.4.7` |
| `butterchurnPresetsExtra2.min.js` | butterchurn-presets (Paket „Extra2“) | 2.4.7 | MIT | npm `butterchurn-presets@2.4.7` |

Lizenztexte: `LICENSE-butterchurn.txt`, `LICENSE-butterchurn-presets.txt`.

## Umfang der Vorlagen

- `butterchurnPresets.min.js`: 100 MilkDrop-Vorlagen (Grundpaket)
- `butterchurnPresetsExtra.min.js`: 146 Vorlagen
- `butterchurnPresetsExtra2.min.js`: 122 Vorlagen
- Zusammen 368 Vorlagen, davon 367 mit eindeutigem Namen (doppelte Namen werden zusammengeführt).

Die Vorlagen sind die von Butterchurn mitgelieferten, aus MilkDrop konvertierten
Presets. Butterchurn ist eine WebGL-2-Umsetzung von MilkDrop (Ryan Geiss,
Nullsoft); die Rechte an den einzelnen Preset-Erstellern bleiben unberührt.

## Eigene Effekte

Die 15 Effekte in `../effekte.js` sowie Bedienung und Audioanalyse in
`../visualizer.js`, `../visualizer.css` und `../visualizer.html` sind
Eigenentwicklungen dieses Projekts (WebGL 2 / GLSL ES 3.00, Web Audio API).
