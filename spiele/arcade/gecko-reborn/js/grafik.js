/* ===========================================================================
   GECKO REBORN – Grafikschicht
   ---------------------------------------------------------------------------
   Hier liegen ALLE Farben, Figuren, Umgebungsbilder und Effektfarben. Die
   Spielmechanik (js/spiel.js) fragt nur noch nach Namen ("gecko", "schleim",
   "baum") und kennt keine Palette und keinen Bildpfad.

   Austauschen:
   - Palette ändern: Eintrag in PALETTEN.
   - Figur ändern: Zeichenraster in FIGUREN (ein Zeichen = ein Pixel).
   - Neue Figur: Raster + Palette eintragen; Größe und Namen stehen im Spiel.
   - Ganz eigene Bilder: zeichneFigur() in dieser Datei auf drawImage
     umstellen; die Aufrufer bleiben unverändert.

   Die Raster sind bewusst kleine, klar erkennbare Platzhalter im Pixelstil.
   Sie lassen sich Stück für Stück durch größere Bilder ersetzen.
   ========================================================================= */
(function () {
  "use strict";

  var VERSION = 1;

  var PALETTEN = {
    normal: {
      gecko:  { G: "#73c67a", D: "#37784a", L: "#b9e99d", E: "#fffdf3", P: "#18301f", S: "#e3a54b", C: "#ef9b8f", M: "#d7d2c1" },
      schleim:{ G: "#70c8a0", D: "#347b5c", L: "#bdf3d8", E: "#fffdf3", P: "#18362a", C: "#f2a0ac" },
      flatter:{ G: "#8473b0", D: "#4a3d70", L: "#c8b8ec", E: "#ffe7a0", P: "#291f3d", C: "#e87d8d" },
      pilz:   { G: "#c96565", D: "#793838", L: "#f2cbab", E: "#fffdf3", P: "#311817", S: "#e8d4ad", M: "#a84c4c" },
      wolf:   { G: "#8e806b", D: "#4f4538", L: "#cbbca5", E: "#ffdb75", P: "#2b2119", C: "#d67e76" },
      geist:  { G: "#9dc5cf", D: "#5c8793", L: "#dcf0f4", E: "#fffdf3", P: "#1b3037", C: "#8ac8da" },
      boss:   { G: "#628d55", D: "#314d32", L: "#9dc177", E: "#ffd873", P: "#1a2414", S: "#8d5d3e", M: "#d5a05c", C: "#c46b63" },
      halter: { G: "#b98855", D: "#67482e", L: "#e7c191", E: "#fffdf3", P: "#2c1e13", S: "#5b82a3", C: "#e39c78" },
      buffer: { G: "#e8b953", D: "#9b7125", L: "#ffe5a0", E: "#fffdf3", P: "#33240e", C: "#f7d988" },
      heiler: { G: "#ef8fa7", D: "#a84663", L: "#ffd0dc", E: "#fffdf3", P: "#3c1420", C: "#ffb6c8" },
      schuetzer:{ G: "#78a9cf", D: "#3f6384", L: "#c9e4f6", E: "#fffdf3", P: "#152736", C: "#8cc8e6" },
      truhe:  { G: "#b47a43", D: "#624021", L: "#e6bd76", E: "#9b6a32", P: "#3a2411", S: "#e0b75f", M: "#8c5b2e" },
      waffe:  { G: "#c99754", D: "#765128", L: "#f3d797", M: "#d9e2e5", S: "#8ea3b0" },
      hueter: { G: "#6f9a52", D: "#3b5a30", L: "#a9cf7b", E: "#ffe08a", P: "#1d2a15", S: "#8c5a35", M: "#c9a05e", C: "#b8604f" },
      koloss: { G: "#7a4a3a", D: "#3f241d", L: "#c0714c", E: "#ffca6a", P: "#1b0e0b", S: "#e0782f", M: "#5c5f63", C: "#ffb347" },
      glutling:{ G: "#e0762f", D: "#963f16", L: "#ffcb6b", E: "#fff3cf", P: "#3a1405", C: "#ffd166" },
      aschefliege:{ G: "#5b4b58", D: "#2e242c", L: "#9c8597", E: "#ffb347", P: "#180f16", C: "#c25a3c" },
      golem:  { G: "#6b6455", D: "#3a352c", L: "#9c927c", E: "#ffd977", P: "#211d16", S: "#8a5a3a", C: "#a8b08a", M: "#7c8a7a" },
      kristallkriecher: { G: "#6f9ad6", D: "#3a5580", L: "#cfe6ff", E: "#f6fdff", P: "#10203a", S: "#8fbfe8", M: "#8ce8ff" },
      wassergeist:     { G: "#58b0cf", D: "#2d6b87", L: "#c9f2ff", E: "#fffdf3", P: "#123039", S: "#3f8fa8", M: "#8feaff" },
      krabbe:          { G: "#d07a52", D: "#7f4128", L: "#f5b48d", E: "#fffdf3", P: "#2a100a", S: "#b85f3d", M: "#ffd08a" },
      sturmflatter:    { G: "#7c8a99", D: "#3f4954", L: "#c6d3de", E: "#ffe066", P: "#10161d", S: "#5c6874", M: "#a7dcff" },
      kristallhueter:  { G: "#5a7fa8", D: "#2d4260", L: "#a9d6f2", E: "#f6fdff", P: "#0c1725", S: "#3f5b7a", M: "#bfe9ff", C: "#8ce8ff" },
      tempelwaechter:  { G: "#82906c", D: "#48513a", L: "#c0cba2", E: "#ffe9a8", P: "#1d221a", S: "#5f6b4c", M: "#9aa886", C: "#8fd08a" },
      sturmriese:      { G: "#6d7b8a", D: "#38434f", L: "#b0bec9", E: "#ffd166", P: "#121a22", S: "#4d5a68", M: "#8fd8ff", C: "#9fe4ff" },
      welt: {
        grund:["#3b754b","#417f51","#478857","#356c45"], weg:["#a98457","#967247","#b89361"],
        wasser:"#3f8193", wasserL:"#78b8be", baum:["#2c5a3b","#3b7048","#4a8355"], baumL:"#6fa563",
        stamm:"#6b4a32", stein:["#6d776e","#889188","#525b54"], himmel:"#0a2019",
        blume:["#f0d47a","#f2f2e2","#d97d91","#9ecf88"], akzent:"#e8cd8e", schatten:"#19342388"
      }
    },
    maedchen: {
      gecko:  { G: "#f1a7bd", D: "#b55e7e", L: "#ffd5e1", E: "#fffdf8", P: "#4a1c2e", S: "#b986e0", C: "#ff9fb8", M: "#f8e2ea" },
      schleim:{ G: "#c9a4ef", D: "#8560b4", L: "#ead8ff", E: "#fffdf8", P: "#33204d", C: "#ff9fc3" },
      flatter:{ G: "#f3a6d1", D: "#b75c8c", L: "#ffd8ed", E: "#fff5b8", P: "#4a1833", C: "#ffd0e4" },
      pilz:   { G: "#ee8fae", D: "#a63f66", L: "#ffe4c7", E: "#fffdf8", P: "#431324", S: "#ffe7d2", M: "#f6b5cb" },
      wolf:   { G: "#e7c3a1", D: "#a77b5b", L: "#ffead5", E: "#ffbc5e", P: "#4b2b1a", C: "#ff9fb2" },
      geist:  { G: "#a9d6ed", D: "#679bba", L: "#e6f7ff", E: "#fffdf8", P: "#274456", C: "#ffb9d5" },
      boss:   { G: "#dc9ac1", D: "#9a577d", L: "#ffd4e7", E: "#fff0a8", P: "#41182c", S: "#b96f91", M: "#ffe0a3", C: "#ffb8cf" },
      halter: { G: "#dda7c1", D: "#955677", L: "#ffe0ee", E: "#fffdf8", P: "#3e1e2e", S: "#9167c4", C: "#ffb0c9" },
      buffer: { G: "#ffd476", D: "#b98a2d", L: "#fff1b9", E: "#fffdf8", P: "#4a3510", C: "#ffe8a0" },
      heiler: { G: "#ff9bbc", D: "#bf537a", L: "#ffdce7", E: "#fffdf8", P: "#4b1628", C: "#ffc2d4" },
      schuetzer:{ G: "#9bbfe9", D: "#5979b1", L: "#dcecff", E: "#fffdf8", P: "#1f2d4d", C: "#b2d5f5" },
      truhe:  { G: "#df9ab9", D: "#965171", L: "#ffd9e8", E: "#c6789a", P: "#4b1d2e", S: "#ffd36c", M: "#b56d8e" },
      waffe:  { G: "#d8a3e6", D: "#8c579e", L: "#f4d2ff", M: "#ffe9f4", S: "#c68cda" },
      hueter: { G: "#d9a7c6", D: "#8f5a80", L: "#ffdcee", E: "#ffe9a8", P: "#3c1c2f", S: "#b47ac0", M: "#f6d0e8", C: "#ff9cb8" },
      koloss: { G: "#c07f9c", D: "#74415a", L: "#f0b7cf", E: "#ffd76e", P: "#331221", S: "#e08cb4", M: "#9c8fb0", C: "#ffb6d2" },
      glutling:{ G: "#ff9ec2", D: "#bd5a86", L: "#ffd7e7", E: "#fff6d6", P: "#4a1730", C: "#ffd0e0" },
      aschefliege:{ G: "#8f7394", D: "#523c58", L: "#c7a9cc", E: "#ffcf7a", P: "#281630", C: "#e08ca4" },
      golem:  { G: "#a995a8", D: "#675568", L: "#d9c6d9", E: "#ffe6a0", P: "#2e2032", S: "#c98aa8", C: "#e8c0d8", M: "#c0a8c8" },
      kristallkriecher: { G: "#d69ad8", D: "#8a5a9a", L: "#f4d2f6", E: "#fff8ff", P: "#401a4a", S: "#c48ad8", M: "#ffc4f0" },
      wassergeist:     { G: "#9fd0f0", D: "#5f8fb8", L: "#e2f6ff", E: "#fffdf8", P: "#2a3a52", S: "#7fb8dc", M: "#d6f4ff" },
      krabbe:          { G: "#f0a0b8", D: "#a85a74", L: "#ffd4e0", E: "#fffdf8", P: "#451228", S: "#e08aa8", M: "#ffe0a8" },
      sturmflatter:    { G: "#c9a6e0", D: "#7a5a94", L: "#eed6ff", E: "#fff0a8", P: "#2c1a3a", S: "#a988c8", M: "#ffe0f4" },
      kristallhueter:  { G: "#b48ad6", D: "#6d4a90", L: "#e6ccff", E: "#fff8ff", P: "#2a1440", S: "#a06ec8", M: "#f0d8ff", C: "#ffc4f0" },
      tempelwaechter:  { G: "#cfae9a", D: "#8a6a58", L: "#f2ddc8", E: "#fff0b8", P: "#3a2418", S: "#c09a7c", M: "#e8d2ba", C: "#b8e8a0" },
      sturmriese:      { G: "#b8a0c0", D: "#6d5878", L: "#e8d8f0", E: "#ffe0a0", P: "#2a1e33", S: "#9c84a8", M: "#ffd6e8", C: "#ffd0f0" },
      welt: {
        grund:["#7fbd8a","#8cc995","#9ad3a2","#73b17f"], weg:["#e6b9c8","#d7a2b6","#f0cad7"],
        wasser:"#82c7dc", wasserL:"#c5f0f5", baum:["#5a9e70","#70b07e","#86c390"], baumL:"#a9dda8",
        stamm:"#a77583", stein:["#c7b6c9","#ded1df","#a492a8"], himmel:"#3a2338",
        blume:["#fff0a8","#ffd0e2","#ffffff","#d4b3ff"], akzent:"#b0476d", schatten:"#6a385044"
      }
    },
    buben: {
      gecko:  { G: "#3d7a4c", D: "#1b3826", L: "#79ab5f", E: "#ffe9e0", P: "#0b120d", S: "#cf202c", C: "#9e5d54", M: "#343b34" },
      schleim:{ G: "#7f9c32", D: "#3f5513", L: "#b7d45c", E: "#fff0d0", P: "#131a07", C: "#c33932" },
      flatter:{ G: "#78333f", D: "#3c171e", L: "#b85b69", E: "#ff4b55", P: "#16070a", C: "#d13944" },
      pilz:   { G: "#9f2529", D: "#4e1013", L: "#6d5651", E: "#ffe7d2", P: "#100607", S: "#8a7b69", M: "#c73a3c" },
      wolf:   { G: "#565b60", D: "#25292d", L: "#888f95", E: "#ff3946", P: "#0b0c0e", C: "#b04848" },
      geist:  { G: "#76818a", D: "#3b444c", L: "#aeb8c0", E: "#ff3946", P: "#0c0e10", C: "#c84b52" },
      boss:   { G: "#4e3738", D: "#241719", L: "#7b5250", E: "#ff3946", P: "#0e0808", S: "#503c38", M: "#b1844d", C: "#b32936" },
      halter: { G: "#6f4f42", D: "#34241e", L: "#a77a62", E: "#ffe7d2", P: "#160d09", S: "#495b6b", C: "#b06655" },
      buffer: { G: "#a87c31", D: "#5a3f12", L: "#d9ad55", E: "#fff0d0", P: "#241707", C: "#d2a049" },
      heiler: { G: "#a83d47", D: "#51181e", L: "#dc7580", E: "#fff0d0", P: "#260a0c", C: "#cf5b65" },
      schuetzer:{ G: "#5c6d7e", D: "#2b3541", L: "#8d9faf", E: "#fff0d0", P: "#10151b", C: "#768ba0" },
      truhe:  { G: "#69473a", D: "#2e1d17", L: "#9c7154", E: "#4e3328", P: "#140b08", S: "#c29a4f", M: "#4a2e23" },
      waffe:  { G: "#8a8e93", D: "#41454a", L: "#c7cbce", M: "#d9dde0", S: "#5b6067" },
      hueter: { G: "#4c5f35", D: "#232f18", L: "#7d9450", E: "#ff4b55", P: "#0d1208", S: "#5a3a2a", M: "#8a7a4a", C: "#b33a2f" },
      koloss: { G: "#5a2f28", D: "#2a1310", L: "#8f4a38", E: "#ff5560", P: "#100504", S: "#c2451f", M: "#454a50", C: "#ff6a3d" },
      glutling:{ G: "#b0431d", D: "#65210c", L: "#e8803a", E: "#ffe6c0", P: "#1e0703", C: "#ff7a2f" },
      aschefliege:{ G: "#494049", D: "#221c24", L: "#756a78", E: "#ff5560", P: "#100b12", C: "#a8332f" },
      golem:  { G: "#4b4a44", D: "#23231f", L: "#726f63", E: "#ff5560", P: "#121210", S: "#5a3c2c", C: "#7d8570", M: "#5f6a5f" },
      kristallkriecher: { G: "#2a4a66", D: "#122334", L: "#4f88b0", E: "#b8ffff", P: "#04101a", S: "#356082", M: "#63f0ff" },
      wassergeist:     { G: "#1f4a5a", D: "#0d2630", L: "#3f7f92", E: "#b8ffff", P: "#04141a", S: "#2a5f70", M: "#6dfcff" },
      krabbe:          { G: "#7a3a2a", D: "#3a1710", L: "#b05a3c", E: "#ffd0a0", P: "#1a0602", S: "#8f4a32", M: "#ff6a3d" },
      sturmflatter:    { G: "#47525c", D: "#1f262d", L: "#79858f", E: "#ff4b55", P: "#060b10", S: "#333c44", M: "#9fe4ff" },
      kristallhueter:  { G: "#33475e", D: "#16212e", L: "#5f86a8", E: "#d8ffff", P: "#060e16", S: "#26384a", M: "#7fd8f0", C: "#63f0ff" },
      tempelwaechter:  { G: "#46503a", D: "#20261a", L: "#6d7a58", E: "#ffdb70", P: "#0c1008", S: "#333c28", M: "#7a8a64", C: "#8fd08a" },
      sturmriese:      { G: "#3a444f", D: "#181f26", L: "#62717d", E: "#ff4b55", P: "#070b10", S: "#2a333c", M: "#9fe4ff", C: "#6dfcff" },
      welt: {
        grund:["#2e3430","#353c37","#3d443d","#282e2a"], weg:["#4e4840","#5d564b","#403b35"],
        wasser:"#334a52", wasserL:"#5f7e86", baum:["#242b25","#30392e","#3b4537"], baumL:"#55624a",
        stamm:"#46352c", stein:["#444b51","#596167","#33383d"], himmel:"#080a0c",
        blume:["#c83c43","#a8a29a","#7e2a2e","#59635a"], akzent:"#e0242f", schatten:"#05070799"
      }
    }
  };

  /* ------------------------------------------------------------------ Figuren
     Ein Zeichen ist ein Pixel. Leerzeichen und "." bleiben durchsichtig.
     Zwei Bilder je Laufrichtung; das Spiel wechselt sie im Takt. */
  var FIGUREN = {
    gecko: [
      [
        "................",
        ".....GGGGGG.....",
        "....GLLLLLLG....",
        "...GLLEEEELLG...",
        "...GLEEPPEELGG..",
        "...GLLEEEELLG...",
        "....GLLLLLLG....",
        ".....GSSSSSG....",
        "..GGGGGGGGGGG...",
        "..G.GGGGGGG.G...",
        "...GGGGGGGGG....",
        "...GG.GGG.GG....",
        "...GG..GG..GG...",
        "..GGG..GG..GGG..",
        "..GG...GG...GG..",
        "................"
      ],
      [
        "................",
        ".....GGGGGG.....",
        "....GLLLLLLG....",
        "...GLLEEEELLG...",
        "...GLEEPPEELGG..",
        "...GLLEEEELLG...",
        "....GLLLLLLG....",
        ".....GSSSSSG....",
        "..GGGGGGGGGGG...",
        "..G.GGGGGGG.G...",
        "...GGGGGGGGG....",
        "..GGG.GGG.GGG...",
        "..GG...GG..GG...",
        ".GGG...GG...GGG.",
        ".GG....GG....GG.",
        "................"
      ]
    ],
    schleim: [
      [
        "..............",
        ".....GGGG.....",
        "...GGLLLLGG...",
        "..GLLGGGGLLG..",
        ".GGEEGGGGEEGG.",
        ".GGEPGGGGEPGG.",
        ".GGGGGGGGGGGG.",
        "GGGGGGGGGGGGGG",
        "GG.GGGGGGGG.GG",
        ".............."
      ],
      [
        "..............",
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGEEGGGGEEGG.",
        "GGGEPGGGGEPGGG",
        "GGGGGGGGGGGGGG",
        "GGGGGGGGGGGGGG",
        "GG.GGGGGGGG.GG",
        ".............."
      ]
    ],
    flatter: [
      [
        "...G........G...",
        "..GGG......GGG..",
        ".GGGGG.GG.GGGGG.",
        "GGGDDGGGGGGDDGGG",
        "GG..GGGEEGGG..GG",
        "....GGGPPGGG....",
        ".....GGGGGG.....",
        "......G..G......"
      ],
      [
        "................",
        "....G......G....",
        "..GGGG.GG.GGGG..",
        ".GGDGGGGGGGGDGG.",
        "GGG.GGGEEGGG.GGG",
        "....GGGPPGGG....",
        ".....GGGGGG.....",
        "......G..G......"
      ]
    ],
    pilz: [
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGLLGGGGLLGG.",
        "GGLLGGGGGGLLGG",
        "GGGGGGGGGGGGGG",
        ".GGGGGGGGGGGG.",
        "..GGGGGGGGGG..",
        "....SSSSSS....",
        "....SEESSS....",
        "....SEPSSS....",
        "....SSSSSS....",
        "....SSSSSS....",
        ".............."
      ],
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGLLGGGGLLGG.",
        "GGLLGGGGGGLLGG",
        "GGGGGGGGGGGGGG",
        ".GGGGGGGGGGGG.",
        "..GGGGGGGGGG..",
        "....SSSSSS....",
        "....SEESSS....",
        "....SEPSSS....",
        "....SSSSSS....",
        "...SSSSSSSS...",
        ".............."
      ]
    ],
    wolf: [
      [
        "..................",
        "..GG..........GG..",
        ".GGGG........GGGG.",
        "GGGGGG......GGGGGG",
        "GGDGGGGGGGGGGGDGGG",
        "GGGEEGGGGGGGEEGGGG",
        "GGGEPGGGGGGGEPGGGG",
        ".GGGGGGGGGGGGGGGG.",
        "..GGGGGGGGGGGGGG..",
        "..GG..GGGG..GG....",
        ".GGG..GGGG..GGG...",
        ".GG...GG.G..GG...."
      ],
      [
        "..................",
        "..GG..........GG..",
        ".GGGG........GGGG.",
        "GGGGGG......GGGGGG",
        "GGDGGGGGGGGGGGDGGG",
        "GGGEEGGGGGGGEEGGGG",
        "GGGEPGGGGGGGEPGGGG",
        ".GGGGGGGGGGGGGGGG.",
        "..GGGGGGGGGGGGGG..",
        ".GGG..GGGG..GGG...",
        "GGG...GGGG...GG...",
        ".G....GG.G....G..."
      ]
    ],
    geist: [
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGGGGGGGGGGG.",
        ".GGEEGGGGEEGG.",
        ".GGEPGGGGEPGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        "..GGGGGGGGGG..",
        "..GG.GGGG.GG..",
        "..G..GGGG..G..",
        ".....GGGG.....",
        "....GG..GG....",
        "..............",
        ".............."
      ],
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGGGGGGGGGGG.",
        ".GGEEGGGGEEGG.",
        ".GGEPGGGGEPGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        "..GGGGGGGGGG..",
        "..GG.GGGG.GG..",
        "..G..GGGG..G..",
        "....GGGG......",
        "...GG..GG.....",
        "..............",
        ".............."
      ]
    ],
    boss: [
      [
        "........................",
        ".........GGGGGG.........",
        ".......GGLLLLLLGG.......",
        ".....GGLLLLLLLLLLGG.....",
        "...GGLLLLGGGGLLLLLLGG...",
        "..GLLLLGGGGGGGGLLLLLLG..",
        ".GGLLGGGGGGGGGGGGGGLLGG.",
        ".GGGGGGGGGGGGGGGGGGGGGG.",
        "..GGGGSSSSSSSSSSGGGGGG..",
        "...GGSSSSSSSSSSSSGGGG...",
        ".....SSSSSSSSSSSSSS.....",
        ".....SSEEESSSSEESSS.....",
        ".....SSEPESSSSEPESS.....",
        ".....SSEEESSSSEESSS.....",
        "......SSSSSSSSSSSS......",
        "......SSSSSMMSSSSS......",
        "......SSSSMMMMSSSS......",
        ".......SSSSSSSSSS.......",
        "......GGGGGGGGGGGG......",
        ".....GGGGGGGGGGGGGG.....",
        "....GGG..GGGGGG..GGG....",
        "...GGG....GGGG....GGG...",
        "..GGG.....GGGG.....GGG..",
        "........................"
      ],
      [
        "........................",
        ".........GGGGGG.........",
        ".......GGLLLLLLGG.......",
        ".....GGLLLLLLLLLLGG.....",
        "...GGLLLLGGGGLLLLLLGG...",
        "..GLLLLGGGGGGGGLLLLLLG..",
        ".GGLLGGGGGGGGGGGGGGLLGG.",
        ".GGGGGGGGGGGGGGGGGGGGGG.",
        "..GGGGSSSSSSSSSSGGGGGG..",
        "...GGSSSSSSSSSSSSGGGG...",
        ".....SSSSSSSSSSSSSS.....",
        ".....SSEEESSSSEESSS.....",
        ".....SSEPESSSSEPESS.....",
        ".....SSEEESSSSEESSS.....",
        "......SSSSSSSSSSSS......",
        "......SSSSSMMSSSSS......",
        "......SSSSMMMMSSSS......",
        ".......SSSSSSSSSS.......",
        ".....GGGGGGGGGGGGGG.....",
        "....GGGGGGGGGGGGGGGG....",
        "...GGG...GGGGGG...GGG...",
        "..GGG.....GGGG.....GGG..",
        ".GGG......GGGG......GGG.",
        "........................"
      ]
    ],
    halter: [
      [
        "..............",
        "....GGGGGG....",
        "...GLLLLLLG...",
        "..GLEEEEEELG..",
        "..GLEEPPEELG..",
        "..GLEEEEEELG..",
        "...GLLLLLLG...",
        "....GSSSSG....",
        "...GGGGGGGG...",
        "..GGGGGGGGGG..",
        "..GG.GGGG.GG..",
        "..GG..GG..GG..",
        ".GGG..GG..GGG.",
        ".GG...GG...GG.",
        "......GG......",
        ".............."
      ],
      [
        "..............",
        "....GGGGGG....",
        "...GLLLLLLG...",
        "..GLEEEEEELG..",
        "..GLEEPPEELG..",
        "..GLEEEEEELG..",
        "...GLLLLLLG...",
        "....GSSSSG....",
        "...GGGGGGGG...",
        "..GGGGGGGGGG..",
        "..GG.GGGG.GG..",
        "..GG..GG..GG..",
        ".GGG..GG...GG.",
        "GGG...GG....G.",
        "......GG......",
        ".............."
      ]
    ],
    buffer: [
      [
        "............",
        "...GGGGGG...",
        "..GLLLLLLG..",
        ".GLLEEEELLG.",
        ".GLEEPPEELG.",
        ".GLLEEEELLG.",
        "..GLLLLLLG..",
        "...GGGGGG...",
        "..G.GGGG.G..",
        ".GGG.GG.GGG.",
        "..G..GG..G..",
        ".....GG....."
      ],
      [
        "............",
        "...GGGGGG...",
        "..GLLLLLLG..",
        ".GLLEEEELLG.",
        ".GLEEPPEELG.",
        ".GLLEEEELLG.",
        "..GLLLLLLG..",
        "...GGGGGG...",
        ".GG..GGGG..G",
        "GGG..GGGG.GG",
        ".....GG.....",
        "............"
      ]
    ],
    heiler: [
      [
        "............",
        "...GG..GG...",
        "..GLLGGLLG..",
        ".GLLLLLLLLG.",
        ".GLLEEEELLG.",
        "..GLEEPPELG.",
        "..GLLEELLLG.",
        "...GLLLLG...",
        "....GGGG....",
        "...G.GG.G...",
        "..GG.GG.GG..",
        ".....GG....."
      ],
      [
        "............",
        "...GG..GG...",
        "..GLLGGLLG..",
        ".GLLLLLLLLG.",
        ".GLLEEEELLG.",
        "..GLEEPPELG.",
        "..GLLEELLLG.",
        "...GLLLLG...",
        "....GGGG....",
        "..GG.GG.GG..",
        ".GG..GG..GG.",
        ".....GG....."
      ]
    ],
    schuetzer: [
      [
        "............",
        "....GGGG....",
        "...GLLLLG...",
        "..GLEEEELG..",
        "..GLEPPELG..",
        "..GLEEEELG..",
        "..G.GGGG.G..",
        ".GGGGGGGGGG.",
        "G.GGGGGGGG.G",
        "G.G.GGGG.G.G",
        ".G..GGGG..G.",
        "....GGGG...."
      ],
      [
        "............",
        "....GGGG....",
        "...GLLLLG...",
        "..GLEEEELG..",
        "..GLEPPELG..",
        "..GLEEEELG..",
        "..G.GGGG.G..",
        ".GGGGGGGGGG.",
        "G.GGGGGGGG.G",
        ".G.GGGGGG.G.",
        "..G.GGGG.G..",
        "....GGGG...."
      ]
    ],
    hueter: [
      [
        "..D..............D..",
        "..DD....GGGG....DD..",
        "...DD..GLLLLG..DD...",
        "....DGGLLLLLLGGD....",
        "...GGLLLLLLLLLLGG...",
        "..GGLLGGGGGGGGLLGG..",
        ".GGLLGGEEEEEEGGLLGG.",
        ".GGLGGEEPEEEEEPGGLLG",
        ".GGGGGGEEEEEEGGGGGG.",
        "..GGGGGGGGGGGGGGGG..",
        "...GGGGSSSSSSGGGG...",
        "...GGGSSSSSSSSGGG...",
        "....GGSSSSSSSSGG....",
        "....GGGGGGGGGGGG....",
        "...GGGGGGGGGGGGGG...",
        "..GGGG..GGGG..GGGG..",
        "..GGG....GG....GGG..",
        "...G.....GG.....G..."
      ],
      [
        "..D..............D..",
        "..DD....GGGG....DD..",
        "...DD..GLLLLG..DD...",
        "....DGGLLLLLLGGD....",
        "...GGLLLLLLLLLLGG...",
        "..GGLLGGGGGGGGLLGG..",
        ".GGLLGGEEEEEEGGLLGG.",
        ".GGLGGEEPEEEEEPGGLLG",
        ".GGGGGGEEEEEEGGGGGG.",
        "..GGGGGGGGGGGGGGGG..",
        "...GGGGSSSSSSGGGG...",
        "...GGGSSSSSSSSGGG...",
        "....GGSSSSSSSSGG....",
        "...GGGGGGGGGGGGGG...",
        "..GGGGGGGGGGGGGGGG..",
        ".GGGG...GGGG...GGGG.",
        ".GG.....GGGG.....GG.",
        "........GGGG........"
      ]
    ],
    koloss: [
      [
        "......................",
        ".......GGGGGGGG.......",
        ".....GGLLLLLLLLGG.....",
        "...GGLLLLGGGGLLLLGG...",
        "..GGLLGGGGGGGGGGLLGG..",
        ".GGLLGGEEEEEEEEGGLLGG.",
        ".GGLGGEEPPEEPPEEGGLGG.",
        ".GGGGGEEEEEEEEEEGGGGG.",
        "..GGGGGGGGGGGGGGGGGG..",
        "...GGGGSSSSSSSSGGGG...",
        "...GGGSSSSSSSSSSGGG...",
        "..GGGGSSSSSSSSSSGGGG..",
        "..GGGGGGGGGGGGGGGGGG..",
        ".GGGGGGGGGGGGGGGGGGGG.",
        ".GGDGGGGGGGGGGGGGGDGG.",
        ".GGDGGGGGGGGGGGGGGDGG.",
        ".GGGGGGDDDDDDDDGGGGGG.",
        ".GGGGGGGGGGGGGGGGGGGG.",
        "..GGGGG.GGGGGG.GGGGG..",
        "..GGG...GGGGGG...GGG.."
      ],
      [
        "......................",
        ".......GGGGGGGG.......",
        ".....GGLLLLLLLLGG.....",
        "...GGLLLLGGGGLLLLGG...",
        "..GGLLGGGGGGGGGGLLGG..",
        ".GGLLGGEEEEEEEEGGLLGG.",
        ".GGLGGEEPPEEPPEEGGLGG.",
        ".GGGGGEEEEEEEEEEGGGGG.",
        "..GGGGGGGGGGGGGGGGGG..",
        "...GGGGSSSSSSSSGGGG...",
        "...GGGSSSSSSSSSSGGG...",
        "..GGGGSSSSSSSSSSGGGG..",
        "..GGGGGGGGGGGGGGGGGG..",
        ".GGGGGGGGGGGGGGGGGGGG.",
        ".GGDGGGGGGGGGGGGGGDGG.",
        ".GGDGGGGGGGGGGGGGGDGG.",
        ".GGGGGGDDDDDDDDGGGGGG.",
        ".GGGGGGGGGGGGGGGGGGGG.",
        "...GGGG.GGGGGG.GGGG...",
        "...GG....GGGG....GG..."
      ]
    ],
    glutling: [
      [
        "..............",
        "....GG..GG....",
        "...GLLGGLLG...",
        "..GLLGGGGLLG..",
        ".GGLLGGGGLLGG.",
        ".GGEEGGGGEEGG.",
        ".GGEPGGGGEPGG.",
        ".GGGGGGGGGGGG.",
        "GGGGGGGGGGGGGG",
        "GG.GGGGGGGG.GG",
        "..GG.LLLL.GG..",
        "....GGGGGG...."
      ],
      [
        "..............",
        "....GG..GG....",
        "...GLLGGLLG...",
        "..GLLGGGGLLG..",
        ".GGLLGGGGLLGG.",
        ".GGEEGGGGEEGG.",
        ".GGEPGGGGEPGG.",
        ".GGGGGGGGGGGG.",
        "GGGGGGGGGGGGGG",
        ".GGGGGGGGGGGG.",
        "..GG.LLLL.GG..",
        "...GGGGGGGG..."
      ]
    ],
    aschefliege: [
      [
        "................",
        "...G........G...",
        "..GGG......GGG..",
        ".GGDGG.GG.GGDGG.",
        "GGD.GGGGGGGG.DGG",
        "GG..GGGEEGGG..GG",
        "....GGGPPGGG....",
        ".....GGGGGG.....",
        "......G..G......",
        "................",
        "................",
        "................"
      ],
      [
        "................",
        "....G......G....",
        "..GGGG.GG.GGGG..",
        ".GGDGGGGGGGGDGG.",
        "GGG.GGGGGGGG.GGG",
        "....GGGEEGGG....",
        "....GGGPPGGG....",
        ".....GGGGGG.....",
        "......G..G......",
        "................",
        "................",
        "................"
      ]
    ],
    golem: [
      [
        "..................",
        "....GGGGGGGGGG....",
        "...GLLLLLLLLLLG...",
        "..GLLGGGGGGGGLLG..",
        "..GLGGEEGGEEGGLG..",
        "..GLGGEPGGEPGGLG..",
        "..GLLGGGGGGGGLLG..",
        "...GGGGSSSSGGGG...",
        "..GGGGSSSSSSGGGG..",
        ".GGGGGGGGGGGGGGGG.",
        ".GGDGGGGGGGGGGDGG.",
        ".GGDGGGGGGGGGGDGG.",
        ".GGGGGDDDDDDGGGGG.",
        ".GGGGGGGGGGGGGGGG.",
        "..GGGG.GGGG.GGGG..",
        "..GGG..GGGG..GGG..",
        "..GG...GGGG...GG..",
        ".......GGGG......."
      ],
      [
        "..................",
        "....GGGGGGGGGG....",
        "...GLLLLLLLLLLG...",
        "..GLLGGGGGGGGLLG..",
        "..GLGGEEGGEEGGLG..",
        "..GLGGEPGGEPGGLG..",
        "..GLLGGGGGGGGLLG..",
        "...GGGGSSSSGGGG...",
        "..GGGGSSSSSSGGGG..",
        ".GGGGGGGGGGGGGGGG.",
        ".GGDGGGGGGGGGGDGG.",
        ".GGDGGGGGGGGGGDGG.",
        ".GGGGGDDDDDDGGGGG.",
        ".GGGGGGGGGGGGGGGG.",
        "..GGGG.GGGG.GGGG..",
        "..GGG..GGGG..GGG..",
        "..GG...GGGG...GG..",
        ".......GGGG......."
      ]
    ],
    truhe: [
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGLLSSSSLLGG.",
        ".GGGGGGGGGGGG.",
        ".GGSSSSSSSSGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GG.DD..DD.GG.",
        ".............."
      ],
      [
        "..............",
        "....GGGGGG....",
        "..GGLLLLLLGG..",
        ".GGLLSSSSLLGG.",
        ".GGGGGGGGGGGG.",
        ".GGSSSSSSSSGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GGGGGGGGGGGG.",
        ".GG.DD..DD.GG.",
        ".............."
      ]
    ],
    kristallkriecher: [
      [
        "................",
        "................",
        ".....L...CL.....",
        "....C.C...C.....",
        "....LD....DL....",
        ".....GGGGGGG....",
        "....EPEGGEPEG...",
        "...GEESSSSEEGG..",
        "...GGGSSSSGGGG..",
        "..D.DGDGGDGDGD..",
        "..D..GDGGGGD....",
        "....D....D...D.."
      ],
      [
        "................",
        "................",
        ".....L...CL.....",
        "....C.C...C.....",
        "....LD....DL....",
        ".....GGGGGGG....",
        "....EPEGGEPEG...",
        "...GEESSSSEEGG..",
        "...GGGSSSSGGGG..",
        "..D.DGDGGDGDGD..",
        "....DGGGGDGG.D..",
        "..D...D....D...."
      ]
    ],
    wassergeist: [
      [
        "..............",
        "..............",
        ".....GGGGG....",
        "....GLLGGGG...",
        "....LLLLGGG...",
        "...GLLLLGGGG..",
        "...GGPGGGPGG..",
        "....GGGGGGG...",
        "....GGGGGGG...",
        "...DDLLLLDDD..",
        "....GGGCGGG...",
        ".....DDCDD....",
        "......GGG.....",
        "..C.........G.",
        "....G.....C...",
        "......C.G....."
      ],
      [
        "..............",
        "..............",
        ".....GGGGG....",
        "....GLLGGGG...",
        "....LLLLGGG...",
        "...GLLLLGGGG..",
        "...GGPGGGPGG..",
        "....GGGGGGG...",
        "....GGGGGGG...",
        "...DDLLLLDDD..",
        "....GGGCGGG...",
        ".....DDCDD....",
        "......GGG.....",
        "..G.........C.",
        "....C.....G...",
        "......G.C....."
      ]
    ],
    krabbe: [
      [
        "................",
        "....D......D....",
        "DC.PE......EP.CD",
        "GGG...GGGGG..GGG",
        "GGG.GLLLLLLGGGGG",
        "GGG.DGGGGGGDGGGG",
        "..D.GGSSSSGGGD..",
        "...D.DGDDGD.D...",
        "...D.G.DG.D.G...",
        "................"
      ],
      [
        "................",
        "....D......D....",
        "DC.PE......EP.CD",
        "GGG...GGGGG..GGG",
        "GGG.GLLLLLLGGGGG",
        "GGG.DGGGGGGDGGGG",
        "..D.GGSSSSGGGD..",
        "...D.DGDDGD.D...",
        "...G.D.GD.G.D...",
        "................"
      ]
    ],
    sturmflatter: [
      [
        "..................",
        "..................",
        ".L...............L",
        "..LLL.........LLL.",
        "..LDLLLLGLGLLLLDL.",
        "...LDDDGEGEGDDDL..",
        "...LD..GGPGG..DL..",
        "........GGG.......",
        "........CCC.......",
        ".........C........"
      ],
      [
        "..................",
        ".LL............LL.",
        ".L...............L",
        "..LLL.........LLL.",
        "..LDLLLLGLGLLLLDL.",
        "...LDDDGEGEGDDDL..",
        "...LD..GGPGG..DL..",
        "........GGG.......",
        "........CCC.......",
        ".........C........"
      ]
    ],
    kristallhueter: [
      [
        "........................",
        "...........CLC..........",
        "..........CLCCC.........",
        ".........CCCCCCC........",
        ".........CCCCCCC........",
        "........LCCCCCCCL.......",
        ".....L..CDCCCCCDC..L....",
        ".....C.....CCC.....C....",
        "....GGGGGGGGGGGGGGGG....",
        "....GGGGGGGGGGGGGGGG....",
        "....GGGGGGGGGGGGGGGG....",
        "...LGGGGLLGGGGGGGGGGL...",
        "...GGGGGLLGCCCGGGGGGG...",
        "...GGGGGLLCCLCCGGGGGG...",
        "...GGGGGLLCCCCCGGGGGG...",
        "...GGGGGLLCLCCCGGGGGG...",
        "...GGGGGLLGCCCGGGGGGG...",
        "...GDGGGLLGGGGGGGGGDG...",
        ".......GGGGGGGGGG.......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        "........................"
      ],
      [
        "........................",
        "...........CLC..........",
        "..........CLCCC.........",
        ".........CCCCCCC........",
        ".........CCCCCCC........",
        "........LCCCCCCCL.......",
        ".....L..CDCCCCCDC..L....",
        ".....C.....CCC.....C....",
        "....GGGGGGGGGGGGGGGG....",
        "....GGGGGGGGGGGGGGGG....",
        "....GGGGGGGGGGGGGGGG....",
        "...LLLLGLLGGGGGGGLLLL...",
        "...GLLLGLLGCCCGGGLLLG...",
        "...GGGGGLLCCLCCGGGGGG...",
        "...GGGGGLLCCCCCGGGGGG...",
        "...GGGGGLLCLCCCGGGGGG...",
        "...GGGGGLLGCCCGGGGGGG...",
        "...GDGGGLLGGGGGGGGGDG...",
        ".......GGGGGGGGGG.......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        "........................"
      ]
    ],
    tempelwaechter: [
      [
        "........................",
        "......L..L..L..L..L.....",
        "......M..M..M..M..M.....",
        ".....MMMMMMMMMMMMMM.....",
        ".....MMMMMMMMMMMMMM.....",
        ".....MMMMMMMMMMMMMM.....",
        "........GGGGGGGG........",
        "........GGGGGGGG........",
        "........GEPGGPEG........",
        "........GGGGGGGG........",
        "........GDDDDDDG........",
        "...GLLGGGGGGGGGGGGLLG...",
        "...GLLGGGGGGGGGGGGLLG...",
        "..DDDLGGGGGGGGGGGGLDDD..",
        "..DDDGGGGGGGGGGGGGGDDD..",
        "..DDDSSSSSSSSSSSSSSDDD..",
        "..DDDGGGGGGGGGGGGGGDDD..",
        "..DDDLLLLLLLLLLLLLLDDD..",
        "..DDDGGGGGGGGGGGGGGDDD..",
        "..DDDLLLLLLLLLLLLLLDDD..",
        "..DMDGGGGGGGGGGGGGGDMD..",
        "...LLLLLLLLLLLLLLLLLL...",
        "......GGGGGGGGGGGG......",
        "....DDDDDDDDDDDDDDDD....",
        "....DDDDDDDDDDDDDDDD....",
        "........................"
      ],
      [
        "........................",
        "......L..L..L..L..L.....",
        "......M..M..M..M..M.....",
        ".....MMMMMMMMMMMMMM.....",
        ".....MMMMMMMMMMMMMM.....",
        ".....MMMMMMMMMMMMMM.....",
        "........GGGGGGGG........",
        "........GGGGGGGG........",
        "........GEPGGPEG........",
        "........GGGGGGGG........",
        "........GDDDDDDG........",
        "...GLLGGGGGGGGGGGGLLG...",
        "...GLLGGGGGGGGGGGGLLG...",
        "..DDDLGGGGGGGGGGGGLDDD..",
        "..DGGGGGGGGGGGGGGGGGGD..",
        "..DGGSSSSSSSSSSSSSSGGD..",
        "..DGGGGGGGGGGGGGGGGGGD..",
        "..DGGLLLLLLLLLLLLLLGGD..",
        "..DGGGGGGGGGGGGGGGGGGD..",
        "..DGGLLLLLLLLLLLLLLGGD..",
        "..DGGGGGGGGGGGGGGGGGGD..",
        "...LLLLLLLLLLLLLLLLLL...",
        "......GGGGGGGGGGGG......",
        "....GGGGGGGGGGGGGGGG....",
        "....GGGGGGGGGGGGGGGG....",
        "........................"
      ]
    ],
    sturmriese: [
      [
        "........................",
        "........................",
        "......D..........D......",
        ".....D.D..GGGGG.D.D.....",
        ".........GGGGGGG........",
        "........GGGGGGGGG.......",
        "........GEPGGGPEG.......",
        "........GGGGGGGGG.......",
        ".........GDDDDGG........",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GGGGGGGGGGGGGGGGGG...",
        "...GGGGGLLGGGGGGGGGGG...",
        "..C....GLLGGGGGGG....L..",
        ".......GLLGGGGGGG.......",
        ".L.....GLLGGGGGGG.....C.",
        ".......GLLMMMMGGG.......",
        "..C....GLLGGGGGGG....L..",
        ".......GLLGGGGGGG.......",
        ".......GGGGGGGGGG.......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        ".......DDDD...DDDD......",
        "...C..L.....C.....L..C.."
      ],
      [
        "........................",
        "........................",
        "......D..........D......",
        ".....D.D..GGGGG.D.D.....",
        ".........GGGGGGG........",
        "........GGGGGGGGG.......",
        "........GEPGGGPEG.......",
        "........GGGGGGGGG.......",
        ".........GDDDDGG........",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GLLLGGGGGGGGGGLLLG...",
        "...GGGGGGGGGGGGGGGGGG...",
        "...GGGGGLLGGGGGGGGGGG...",
        "..L....GLLGGGGGGG....C..",
        ".......GLLGGGGGGG.......",
        ".C.....GLLGGGGGGG.....L.",
        ".......GLLMMMMGGG.......",
        "..L....GLLGGGGGGG....C..",
        ".......GLLGGGGGGG.......",
        ".......GGGGGGGGGG.......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        ".......DGGD...DGGD......",
        "...C..L.....C.....L..C.."
      ]
    ]
  };

  var rasterCache = {};
  var rasterKonturCache = {};
  var hintergrundCache = {};
  var letzteHintergrundPruefung = 0;

  /* Nur das aktuelle Gebiet halten. Drei weltgroße Bilder gleichzeitig waren
     rund 41 MB; auf schwachen Handys verwirft der Browser solche Flächen, und
     danach blieben Hintergrund und Bäume (beides steckt in diesem Bild) leer,
     während Figuren und Boss weiter gezeichnet wurden. */
  function merkeHintergrund(key, c) {
    hintergrundCache = {};
    hintergrundCache[key] = c;
  }

  /* Ein verworfener Canvas ist transparent, bleibt aber im Cache. Die Prüfung
     kopiert einen Punkt aus der Mitte in ein 1x1-Bild und liest nur dieses aus:
     ein getImageData auf der großen Fläche würde sie dauerhaft auf den
     Software-Weg zwingen und jedes Bild teuer machen. Alle drei Gebiete
     füllen ihre Fläche vollständig deckend. */
  var probeFeld = null;
  function hintergrundGesund(bild) {
    if (!bild || !bild.width || !bild.height) return false;
    try {
      if (!probeFeld) { probeFeld = document.createElement("canvas"); probeFeld.width = 1; probeFeld.height = 1; }
      var pg = probeFeld.getContext("2d", { willReadFrequently: true });
      if (!pg) return true;
      pg.clearRect(0, 0, 1, 1);
      pg.drawImage(bild, bild.width >> 1, bild.height >> 1, 1, 1, 0, 0, 1, 1);
      return pg.getImageData(0, 0, 1, 1).data[3] > 0;
    } catch (e) { return true; }
  }

  function farbe(stil, name) {
    var p = PALETTEN[stil] || PALETTEN.normal;
    return p[name] || PALETTEN.normal[name] || {};
  }

  function weltFarben(stil) {
    return (PALETTEN[stil] || PALETTEN.normal).welt;
  }

  function rasterCanvas(name, stil, frame, flash) {
    var key = stil + "|" + name + "|" + frame + "|" + (flash ? 1 : 0);
    if (rasterCache[key]) return rasterCache[key];
    var bilder = FIGUREN[name] || FIGUREN.gecko;
    var raster = bilder[frame % bilder.length];
    var palette = farbe(stil, name);
    var w = 0;
    for (var z = 0; z < raster.length; z++) w = Math.max(w, raster[z].length);
    var c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = Math.max(1, raster.length);
    var g = c.getContext("2d");
    for (var y = 0; y < raster.length; y++) {
      for (var x = 0; x < raster[y].length; x++) {
        var zeichen = raster[y][x];
        if (zeichen === "." || zeichen === " ") continue;
        var f = flash ? "#fffdf4" : palette[zeichen];
        if (!f) continue;
        g.fillStyle = f;
        g.fillRect(x, y, 1, 1);
      }
    }
    rasterCache[key] = c;
    return c;
  }

  /* Einfarbige Silhouette eines Rasters für Kontur und Lichtsaum. */
  function rasterKontur(name, stil, frame, farbe) {
    var key = stil + "|" + name + "|" + frame + "|" + farbe;
    if (rasterKonturCache[key]) return rasterKonturCache[key];
    var bilder = FIGUREN[name] || FIGUREN.gecko;
    var raster = bilder[frame % bilder.length];
    var w = 0;
    for (var z = 0; z < raster.length; z++) w = Math.max(w, raster[z].length);
    var c = document.createElement("canvas");
    c.width = Math.max(1, w); c.height = Math.max(1, raster.length);
    var g = c.getContext("2d");
    g.fillStyle = farbe;
    for (var y = 0; y < raster.length; y++) {
      for (var x = 0; x < raster[y].length; x++) {
        var zeichen = raster[y][x];
        if (zeichen === "." || zeichen === " ") continue;
        g.fillRect(x, y, 1, 1);
      }
    }
    rasterKonturCache[key] = c;
    return c;
  }

  function zeichneFigur(ctx, name, stil, x, y, hoehe, opt) {
    var o = opt || {};
    var frame = Math.abs(o.frame || 0) | 0;
    var bild = rasterCanvas(name, stil, frame, !!o.flash);
    var breite = hoehe * bild.width / Math.max(1, bild.height);
    ctx.save();
    ctx.translate(x, y);
    if (o.drehen) ctx.rotate(o.drehen);
    if (o.richtung === -1) ctx.scale(-1, 1);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.imageSmoothingEnabled = false;
    // Kontur: dunkler Rand plus heller Lichtsaum hebt Figuren vom Hintergrund.
    if (o.kontur) {
      var licht = rasterKontur(name, stil, frame, stil === "maedchen" ? "#fff2fa" : stil === "buben" ? "#f2d9ce" : "#f6e8c2");
      var dunkel = rasterKontur(name, stil, frame, "#0b120e");
      ctx.save();
      ctx.globalAlpha *= 0.4;
      for (var k = 0; k < 8; k++) {
        var ka = k * Math.PI / 4;
        ctx.drawImage(licht, -breite / 2 + Math.cos(ka) * 2.1, -hoehe + Math.sin(ka) * 2.1, breite, hoehe);
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha *= 0.9;
      ctx.drawImage(dunkel, -breite / 2 - 1.1, -hoehe, breite, hoehe);
      ctx.drawImage(dunkel, -breite / 2 + 1.1, -hoehe, breite, hoehe);
      ctx.drawImage(dunkel, -breite / 2, -hoehe - 1.1, breite, hoehe);
      ctx.drawImage(dunkel, -breite / 2, -hoehe + 1.1, breite, hoehe);
      ctx.restore();
    }
    ctx.drawImage(bild, -breite / 2, -hoehe, breite, hoehe);
    ctx.restore();
    if (!o.ohneSchmuck) schmuck(ctx, name, stil, x, y, hoehe, o);
  }

  /* Kleine Stilmerkmale, die nicht im Raster stecken: Herzen, Hörner, Glühen. */
  function schmuck(ctx, name, stil, x, y, hoehe, o) {
    if (stil === "maedchen") {
      if (name === "gecko" || name === "halter") {
        ctx.save();
        ctx.globalAlpha = o.alpha == null ? 0.95 : o.alpha;
        ctx.fillStyle = "#ffe8f1";
        ctx.fillRect(x - hoehe * 0.33, y - hoehe * 0.94, 3, 3);
        ctx.fillRect(x - hoehe * 0.26, y - hoehe * 0.96, 3, 3);
        ctx.restore();
      } else if (name === "boss") {
        ctx.save();
        ctx.globalAlpha = 0.8;
        var t = (o.zeit || 0);
        for (var i = 0; i < 5; i++) {
          var a = t * 0.35 + i * 1.25;
          var hx = x + Math.cos(a) * hoehe * 0.55;
          var hy = y - hoehe * 0.8 + Math.sin(a) * hoehe * 0.16;
          ctx.fillStyle = i % 2 ? "#ffd9e7" : "#f7a8c6";
          ctx.fillRect(hx - 2, hy - 2, 4, 4);
        }
        ctx.restore();
      }
    } else if (stil === "buben") {
      if (name === "gecko" || name === "boss") {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#d92a36";
        ctx.fillRect(x - hoehe * 0.09, y - hoehe * 0.55, 4, 3);
        ctx.fillRect(x + hoehe * 0.06, y - hoehe * 0.55, 4, 3);
        ctx.restore();
      }
      if (name === "boss") {
        ctx.save();
        ctx.globalAlpha = 0.7 + 0.15 * Math.sin((o.zeit || 0) * 3);
        ctx.fillStyle = "#ff3946";
        ctx.fillRect(x - 2, y - hoehe * 0.76, 4, 4);
        ctx.restore();
      }
    }
  }

  function zeichneSchatten(ctx, x, y, breite, hoehe, opt) {
    ctx.save();
    ctx.globalAlpha = (opt && opt.alpha) || 0.28;
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.ellipse(x, y, breite, Math.max(2, hoehe), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------------------------------------------------------- Waffen */
  function zeichneWaffe(ctx, art, x, y, winkel, groesse, stil) {
    var p = farbe(stil, "waffe");
    var s = groesse || 18;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(winkel || 0);
    ctx.imageSmoothingEnabled = false;
    if (art === "knueppel" || art === "holzschwert") {
      ctx.fillStyle = "#7b5330";
      ctx.fillRect(0, -2, s * 0.72, 4);
      ctx.fillStyle = art === "holzschwert" ? "#d8b077" : "#a87b49";
      ctx.fillRect(s * 0.38, -3, s * 0.62, 6);
      ctx.fillStyle = "#f3d797";
      ctx.fillRect(s * 0.38, -3, s * 0.4, 2);
      ctx.fillStyle = "#4f3420";
      ctx.fillRect(-2, -6, 4, 12);
    } else if (art === "dornenklinge") {
      ctx.fillStyle = "#4a5e3a";
      ctx.fillRect(0, -2, s * 0.5, 5);
      ctx.fillStyle = stil === "maedchen" ? "#c98cff" : stil === "buben" ? "#9e2529" : "#7ccb78";
      ctx.beginPath();
      ctx.moveTo(s * 0.45, -5);
      ctx.lineTo(s * 1.12, 0);
      ctx.lineTo(s * 0.45, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e8ffe0";
      ctx.fillRect(s * 0.55, -3, s * 0.35, 2);
      ctx.fillStyle = "#c49f62";
      ctx.fillRect(0, -5, 4, 11);
    } else if (art === "kristallaxt") {
      ctx.fillStyle = "#6e563a";
      ctx.fillRect(0, -2, s * 0.92, 4);
      ctx.fillStyle = p.M;
      ctx.beginPath();
      ctx.moveTo(s * 0.7, -8);
      ctx.lineTo(s * 1.15, 0);
      ctx.lineTo(s * 0.7, 8);
      ctx.lineTo(s * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = stil === "buben" ? "#b6d8ff" : "#b9f4ff";
      ctx.beginPath();
      ctx.moveTo(s * 0.62, -8);
      ctx.lineTo(s * 1.15, 0);
      ctx.lineTo(s * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#465a53";
      ctx.fillRect(-1, -7, 5, 14);
    } else {
      ctx.fillStyle = p.G;
      ctx.fillRect(0, -2, s, 4);
      ctx.fillStyle = p.L;
      ctx.fillRect(s * 0.5, -3, s * 0.5, 2);
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------- Held
     Die Spielfigur wird nicht aus einem Raster skaliert, sondern aus Blöcken
     zusammengesetzt. Dadurch bleiben Silhouette, Schwertführung und Laufzyklus
     auch bei größerer Darstellung scharf, und Angriff wie Aufladen sind direkt
     an der Figur ablesbar. */
  function zeichneHeld(ctx, stil, x, y, hoehe, opt) {
    var o = opt || {};
    var pal = farbe(stil, "gecko");
    var s = (hoehe || 54) / 54;
    var t = o.zeit || 0;
    var lauf = o.laufFrame || 0;
    var winkel = o.winkel;
    if (winkel == null || !isFinite(winkel)) winkel = o.richtung === -1 ? Math.PI : 0;
    while (winkel > Math.PI) winkel -= Math.PI * 2;
    while (winkel < -Math.PI) winkel += Math.PI * 2;
    // Lokale Achsen des Geckos: v = Blickrichtung, u = seine rechte Seite.
    // Die schräge Aufsicht staucht die Tiefe (KY), daraus ergeben sich alle
    // acht Laufrichtungen mit echter Perspektive statt bloßem Spiegeln.
    var fx = Math.cos(winkel), fy = Math.sin(winkel);
    var rx = -fy, ry = fx;
    var KY = 0.58;
    var bewegung = o.bewegung;
    var gb = o.laufBlend != null && isFinite(o.laufBlend) ? Math.max(0, Math.min(1, o.laufBlend)) : (bewegung ? 1 : 0);
    if (bewegung && gb <= 0) gb = 1;
    var ausweichen = bewegung === 2;
    var phase = lauf * 0.92;
    var p = Math.max(0, Math.min(1, o.angriff || 0));
    var laden = Math.max(0, Math.min(1, o.aufladen || 0));
    var blitz = Boolean(o.flash);
    var G = blitz ? "#fffdf4" : pal.G;
    var D = blitz ? "#ffe6cf" : pal.D;
    var L = blitz ? "#ffffff" : pal.L;
    var E = blitz ? "#ffffff" : (pal.E || "#fffdf3");
    var P = blitz ? "#ffc9a8" : (pal.P || "#18301f");
    var S = blitz ? "#ffffff" : (pal.S || "#e3a54b");
    var C = blitz ? "#ffe0d0" : (pal.C || "#ef9b8f");
    var kontur = blitz ? "#ffe6cf" : "rgba(8,26,18,0.58)";

    // Angriffs-Timeline: Ausholen (0–0.18), Schlag (0.16–0.44), Nachschwung,
    // Zurückziehen (0.58–1.0).
    var windup = 0, strike = 0;
    if (p > 0) {
      if (p < 0.18) windup = p / 0.18;
      else if (p < 0.34) windup = 1 - (p - 0.18) / 0.16;
      if (p > 0.16) {
        if (p < 0.34) strike = Math.pow((p - 0.16) / 0.18, 0.8);
        else if (p < 0.58) strike = 1;
        else strike = Math.max(0, 1 - (p - 0.58) / 0.42);
      }
    }
    windup = Math.max(windup, laden * 0.9);

    var bob = (Math.cos(2 * phase) * 0.5 + 0.5) * 1.8 * gb + Math.sin(t * 2.0) * 0.55 * (1 - gb);
    var atem = Math.sin(t * 1.7) * 0.45 * (1 - gb);
    var hipU = Math.sin(phase) * 1.5 * gb;
    var duck = windup * 2.0 + (ausweichen ? 3.2 : 0);
    var torsoBaseV = 0.7 + 2.0 * gb + 3.0 * strike - 1.4 * windup;
    var torsoZ = 26.5 + bob - duck * 0.35 + atem * 0.4;
    var hipZ = 16.5 + bob - duck;
    var bodyRot = fx * (0.10 * strike - 0.06 * windup - (ausweichen ? 0.16 : 0));

    ctx.save();
    ctx.translate(x, y);
    ctx.imageSmoothingEnabled = false;
    if (bodyRot) {
      ctx.translate(0, -18 * s);
      ctx.rotate(bodyRot);
      ctx.translate(0, 18 * s);
    }
    if (ausweichen) ctx.translate(fx * 3 * s, 0);

    function mix(a, b, k) { return a + (b - a) * k; }
    // Projektion: u quer, v vorwärts, z hoch (Weltkoordinaten um die Füße).
    function proj(u, v, z) {
      return {
        x: (u * rx + v * fx) * s,
        y: (-z + (u * ry + v * fy) * KY) * s,
        d: u * ry + v * fy
      };
    }
    function strich(a, b, breite, farbe, kante) {
      ctx.lineCap = "round";
      if (kante) {
        ctx.strokeStyle = kante;
        ctx.lineWidth = breite * s + 2.2 * s;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.strokeStyle = farbe;
      ctx.lineWidth = Math.max(1, breite * s);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    function flaeche(cx, cy, rxx, ryy, farbe, kante, rot) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(0.5, rxx), Math.max(0.5, ryy), rot || 0, 0, Math.PI * 2);
      ctx.fillStyle = farbe;
      ctx.fill();
      if (kante) { ctx.strokeStyle = kante; ctx.lineWidth = 1.2 * s; ctx.stroke(); }
    }

    // Arme: der Schwertarm (rechts) schwingt gegenläufig zum rechten Bein,
    // holt beim Angriff weit aus und führt den Hieb quer vor den Körper.
    var armSwing = Math.sin(phase) * gb;
    var atk = Math.max(windup, strike);
    var schR = proj(8.6, torsoBaseV + 0.4, 32.0 + bob - duck * 0.35);
    var hRl = {
      u: mix(10.4, 8.6, atk),
      v: mix(0.6 + armSwing * 4.8, 4.2 + strike * 9.0 - windup * 4.4, atk),
      z: mix(22.4 + bob * 0.5 + atem, 29.4 + windup * 7.6 - strike * 4.0, atk)
    };
    var handR = proj(hRl.u, hRl.v, hRl.z);
    var ellR = proj(mix(11.6, 10.2, atk), torsoBaseV + mix(0.2 + armSwing * 1.8, 1.6, atk), 27.0 + bob * 0.5);
    var schL = proj(-8.6, torsoBaseV + 0.4, 32.0 + bob - duck * 0.35);
    var hLl = {
      u: mix(-10.4, -10.6, atk),
      v: mix(0.6 - armSwing * 4.8, -2.8 - strike * 4.2 + windup * 2.4, atk),
      z: mix(22.4 + bob * 0.5 + atem, 28.2 + windup * 2.0, atk)
    };
    var handL = proj(hLl.u, hLl.v, hLl.z);
    var ellL = proj(mix(-11.6, -10.8, atk), torsoBaseV + mix(0.2 - armSwing * 1.8, 0.4, atk), 27.0 + bob * 0.5);

    // Schwertführung im Bildschirmraum. Ruhend zeigt die Klinge schräg nach
    // vorn und leicht nach außen (nie über den Rücken), beim Ausholen über
    // Kopf/Schulter zurück und beim Schlag quer nach vorn unten.
    function winkelZu(x, y) { return Math.atan2(y, x); }
    function winkelAbstand(von, bis) {
      var d = bis - von;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }
    var fwdL = Math.hypot(fx, fy * KY) || 1;
    var fwdX = fx / fwdL, fwdY = (fy * KY) / fwdL;
    var idleWinkel = winkelZu(fx * 20 + rx * 10, fy * KY * 20 - 9);
    var windWinkel = winkelZu(-fwdX * 0.35 - rx * 0.85, -0.85 - fwdY * 0.2);
    var strikeWinkel = winkelZu(fwdX * 0.85 + rx * 0.65, fwdY * 0.85 + 0.4);
    var schwertWinkel = idleWinkel;
    if (p > 0) {
      if (p <= 0.17) schwertWinkel = idleWinkel + winkelAbstand(idleWinkel, windWinkel) * windup;
      else if (p < 0.58) schwertWinkel = windWinkel + winkelAbstand(windWinkel, strikeWinkel) * strike;
      else schwertWinkel = strikeWinkel + winkelAbstand(strikeWinkel, idleWinkel) * (1 - strike);
    } else if (laden > 0.02) {
      schwertWinkel = idleWinkel + winkelAbstand(idleWinkel, windWinkel) * laden * 0.85;
    }
    if (p <= 0) schwertWinkel += Math.sin(phase) * 0.07 * gb * (1 - Math.min(0.8, laden));

    // Rumpf- und Kopfmaße (perspektivische Ellipsen).
    var cT = proj(hipU * 0.45, torsoBaseV, torsoZ);
    var Rtor = Math.hypot(fx * 8.0, rx * 10.8) * s;
    var horT = Math.hypot(fx * 10.8, fy * 8.0);
    var Vtor = Math.sqrt(10.4 * 10.4 + KY * KY * horT * horT) * s * 1.03;
    var Rhead = Math.hypot(fx * 8.6, rx * 9.6) * s;
    var horH = Math.hypot(fx * 9.6, fy * 8.6);
    var Vhead = Math.sqrt(9.8 * 9.8 + KY * KY * horH * horH) * s;

    // Schwanz: sechs Glieder, die schwingen und im Profil wie im Rückenbild
    // hinter dem Körper liegen.
    var tail = [];
    for (var ti = 0; ti < 6; ti++) {
      var tw = Math.sin(t * 3.1 - ti * 0.75 + phase * 0.4) * (0.8 + ti * 0.65);
      var tv = -5.6 - ti * 4.5 + tw * 0.4;
      var tu = Math.sin(phase + ti * 0.4) * 1.5 * gb * (ti / 5) + tw * 0.5;
      var tz = 18.6 + bob * 0.5 - ti * 2.55 + Math.sin(t * 2.4 - ti * 0.9) * (0.35 + ti * 0.22) + (ti === 5 ? 1.6 : 0) - duck * 0.2;
      tail.push(proj(tu, tv, tz));
    }
    function zeichneSchwanz() {
      for (var i = 0; i < tail.length - 1; i++) {
        strich(tail[i], tail[i + 1], 7.6 - i * 1.05, i >= 4 ? L : G, kontur);
      }
      for (var k = 1; k < 4; k++) flaeche(tail[k].x, tail[k].y, 1.5 * s, 1.2 * s, D);
    }

    // Schal: flatterndes Band und geschlossener Ring um den Hals.
    var schal = [];
    for (var si = 0; si < 5; si++) {
      var sv = -4.0 - si * 4.0 - (torsoBaseV - 0.7) * 0.6;
      var su = Math.sin(t * 4.3 + si * 0.95) * (0.4 + si * 0.95) + hipU * 0.5 + si * 0.25 * (fx >= 0 ? -1 : 1);
      var sz = 34.5 + bob * 0.9 - si * 1.75 + Math.sin(t * 3.5 + si * 0.8) * (0.35 + si * 0.28);
      schal.push(proj(su, sv, sz));
    }
    function zeichneSchalBand() {
      for (var i = 0; i < schal.length - 1; i++) {
        strich(schal[i], schal[i + 1], 5.6 - i * 0.85, i > 1 ? S : C, kontur);
      }
    }
    function zeichneSchalRing() {
      var pts = [];
      for (var i = 0; i < 10; i++) {
        var a = i / 10 * Math.PI * 2;
        pts.push(proj(hipU * 0.3 + Math.cos(a) * 8.4, torsoBaseV * 0.4 + Math.sin(a) * 6.0, 35.2 + bob - duck * 0.3));
      }
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.strokeStyle = kontur; ctx.lineWidth = 5.8 * s;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = S; ctx.lineWidth = 3.8 * s; ctx.stroke();
      var kn = proj(hipU * 0.3 + 4.2, torsoBaseV * 0.4 + 5.4, 34.4 + bob - duck * 0.3);
      flaeche(kn.x, kn.y, 2.6 * s, 2.4 * s, C, kontur);
    }

    // Beine: Hüfte, Knie, Fuß und Stiefelspitze als Gelenkkette.
    function beinDaten(seite) {
      var th = phase + (seite < 0 ? 0 : Math.PI);
      var sw = Math.sin(th) * gb;
      var hub = Math.max(0, Math.cos(th)) * 3.6 * gb + (ausweichen ? 1.5 : 0);
      var vFoot = sw * 6.3;
      var zFoot = 1.3 + hub;
      var uHip = seite * 5.4 + hipU;
      var uFoot = seite * 5.6 + hipU * 0.35;
      var vKnee = vFoot * 0.42 + 2.5 + hub * 0.55 + (ausweichen ? 1.0 : 0);
      var zKnee = (hipZ + zFoot) * 0.5 + 1.0 + hub * 0.25;
      var hip = proj(uHip, 0.4, hipZ);
      var knee = proj((uHip + uFoot) * 0.5, vKnee, zKnee);
      var fuss = proj(uFoot, vFoot, zFoot);
      var zeh = proj(uFoot + seite * 0.2, vFoot + 3.4, zFoot - 0.2);
      return { hip: hip, knee: knee, fuss: fuss, zeh: zeh, d: fuss.d };
    }
    function zeichneBein(b) {
      strich(b.hip, b.knee, 5.6, G, kontur);
      strich(b.knee, b.fuss, 4.8, D, kontur);
      strich(b.fuss, b.zeh, 5.2, S, kontur);
      flaeche(b.zeh.x, b.zeh.y, 2.7 * s, 2.5 * s, S, kontur);
    }
    function zeichneArm(sch, ell, hand, farbe) {
      strich(sch, ell, 5.0, farbe, kontur);
      strich(ell, hand, 4.4, farbe, kontur);
      flaeche(hand.x, hand.y, 3.5 * s, 3.2 * s, S, kontur);
    }

    function zeichneRumpf() {
      flaeche(cT.x, cT.y, Rtor + 1.3 * s, Vtor + 1.3 * s, kontur);
      flaeche(cT.x, cT.y, Rtor, Vtor, G);
      flaeche(cT.x - Rtor * 0.24, cT.y - Vtor * 0.3, Rtor * 0.55, Vtor * 0.48, L, null, -0.25);
      var vorn = Math.max(0, Math.min(1, (fy + 0.25) / 1.1));
      if (vorn > 0.04) {
        var cB = proj(hipU * 0.45, torsoBaseV + 2.4, torsoZ - 1.6);
        var rxB = (2.8 + 4.4 * Math.abs(rx)) * s;
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.4 * vorn;
        flaeche(cB.x, cB.y, rxB, 7.6 * s, L);
        ctx.restore();
      }
      if (fy < -0.08) {
        for (var k = 0; k < 3; k++) {
          var sc = proj(hipU * 0.45, torsoBaseV - 5.6, torsoZ + 4.4 - k * 4.0);
          flaeche(sc.x, sc.y, (3.6 - k * 0.5) * s, (2.4 - k * 0.3) * s, D);
          flaeche(sc.x, sc.y - 0.5 * s, (2.2 - k * 0.3) * s, 1.1 * s, L);
        }
      }
      if (Math.abs(rx) > 0.35) {
        for (var sp = 0; sp < 3; sp++) {
          var q = proj(hipU * 0.45 + rx * 6.2, torsoBaseV - 1.2 + sp * 2.6, torsoZ + 5.0 - sp * 4.4);
          flaeche(q.x, q.y, 1.6 * s, 1.9 * s, C);
        }
      }
    }

    function zeichneKopf() {
      var headV = torsoBaseV + 1.8 + 1.6 * strike - 0.9 * windup;
      var headU = hipU * 0.25 + Math.sin(t * 1.8) * 0.25 * (1 - gb);
      var headZ = 43.4 + bob - duck * 0.45 + atem + Math.sin(t * 2.1) * 0.35 * (1 - gb);
      var cH = proj(headU, headV, headZ);
      var sichtVorn = fy > -0.22;
      var kopfNeigung = fx * (0.06 * Math.sin(phase) * gb + 0.10 * windup - 0.07 * strike);

      var halsA = proj(headU * 0.3, torsoBaseV * 0.7, 34.0 + bob - duck * 0.3);
      var halsB = proj(headU, headV - 1.5, headZ - 5.5);
      strich(halsA, halsB, 8.6, G, kontur);
      if (sichtVorn) strich(proj(headU * 0.8, torsoBaseV * 0.8 + 4.4, 33.4 + bob), proj(headU, headV + 3.0, headZ - 7.2), 4.4, L);

      function zeichneSchnauze(mitDetails) {
        var s0 = proj(headU, headV + 4.4, headZ - 1.8);
        var s1 = proj(headU, headV + 16.8, headZ - 3.4);
        strich(s0, s1, 9.2, G, kontur);
        if (!mitDetails) return;
        strich(proj(headU, headV + 6.0, headZ - 4.4), proj(headU, headV + 15.2, headZ - 5.2), 3.8, L);
        strich(proj(headU, headV + 10.6, headZ - 6.2), proj(headU, headV + 15.4, headZ - 6.1), 1.3, P);
        var n1 = proj(headU - 1.6, headV + 15.4, headZ - 1.6);
        var n2 = proj(headU + 1.6, headV + 15.4, headZ - 1.6);
        flaeche(n1.x, n1.y, 1.0 * s, 0.8 * s, P);
        flaeche(n2.x, n2.y, 1.0 * s, 0.8 * s, P);
      }

      ctx.save();
      ctx.translate(cH.x, cH.y);
      ctx.rotate(kopfNeigung);
      ctx.translate(-cH.x, -cH.y);
      if (!sichtVorn) zeichneSchnauze(false);
      flaeche(cH.x, cH.y, Rhead + 1.3 * s, Vhead + 1.3 * s, kontur);
      flaeche(cH.x, cH.y, Rhead, Vhead, G);
      flaeche(cH.x - Rhead * 0.22, cH.y - Vhead * 0.3, Rhead * 0.55, Vhead * 0.46, L, null, -0.2);

      for (var k = 0; k < 3; k++) {
        var bu = k === 1 ? -0.4 : 0.4;
        var b0 = proj(headU + bu - 2.0, headV + 2.4 - k * 3.1, headZ + 7.6 - k * 0.3);
        var b1 = proj(headU + bu + 2.0, headV + 2.4 - k * 3.1, headZ + 7.6 - k * 0.3);
        var bt = proj(headU + bu, headV + 0.9 - k * 3.8, headZ + 13.0 - k * 0.9 + Math.sin(t * 5 + k) * 0.3);
        ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(bt.x, bt.y); ctx.lineTo(b1.x, b1.y); ctx.closePath();
        ctx.fillStyle = blitz ? "#ffffff" : L; ctx.fill();
        ctx.strokeStyle = kontur; ctx.lineWidth = 1.1 * s; ctx.stroke();
      }

      var augen = [];
      for (var es = -1; es <= 1; es += 2) {
        var ny = fy * 0.78 + ry * es * 0.62;
        if (ny <= 0.05) continue;
        var sz = Math.max(0.12, Math.min(1, ny));
        augen.push({ p: proj(headU + es * 5.4, headV + 8.4, headZ + 2.6), sz: sz, seite: es, ny: ny });
      }
      augen.sort(function (a, b) { return a.ny - b.ny; });
      augen.forEach(function (a) {
        var R = 3.9 * s * (0.36 + 0.64 * a.sz);
        var V = 4.7 * s * (0.55 + 0.45 * a.sz);
        flaeche(a.p.x, a.p.y, R, V, E, kontur);
        var lx = fx * 1.25 * s, ly = fy * KY * 1.25 * s;
        flaeche(a.p.x + lx, a.p.y + ly, 1.75 * s * (0.45 + 0.55 * a.sz), 2.75 * s, P);
        flaeche(a.p.x + lx - 0.8 * s, a.p.y + ly - 1.3 * s, 1.05 * s, 1.05 * s, "#ffffff");
        var wut = Math.max(windup, strike);
        if (wut > 0.1) {
          ctx.strokeStyle = D; ctx.lineWidth = 1.5 * s; ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(a.p.x - R * 1.1, a.p.y - V * 1.15 + a.seite * 0.6 * s);
          ctx.lineTo(a.p.x + R * 1.1, a.p.y - V * 1.15 - a.seite * (0.4 + 0.8 * wut) * s);
          ctx.stroke();
        }
      });
      if (sichtVorn) zeichneSchnauze(true);
      ctx.restore();
    }

    var beine = [beinDaten(-1), beinDaten(1)];
    var rumpfD = torsoBaseV * fy;
    var hintenR = handR.d < rumpfD - 0.4;
    var hintenL = handL.d < rumpfD - 0.4;

    if (fy >= -0.05) zeichneSchwanz();
    if (fy < -0.05) zeichneSchalBand();
    zeichneBein(beine[0].d <= beine[1].d ? beine[0] : beine[1]);
    zeichneBein(beine[0].d <= beine[1].d ? beine[1] : beine[0]);
    if (hintenL) zeichneArm(schL, ellL, handL, D);
    if (hintenR) zeichneArm(schR, ellR, handR, D);
    zeichneRumpf();
    if (!hintenL) zeichneArm(schL, ellL, handL, G);
    if (!hintenR) zeichneArm(schR, ellR, handR, G);
    zeichneSchalRing();
    zeichneKopf();
    if (fy < -0.05) zeichneSchwanz(); else zeichneSchalBand();

    zeichneWaffe(ctx, o.waffe || "holzschwert", handR.x, handR.y, schwertWinkel, 29 * s, stil);

    if (laden > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var glr = (8 + laden * 20) * s;
      var gl = ctx.createRadialGradient(handR.x, handR.y, 1, handR.x, handR.y, glr);
      gl.addColorStop(0, "rgba(255,226,154," + (0.2 + laden * 0.45) + ")");
      gl.addColorStop(1, "rgba(255,226,154,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(handR.x - glr, handR.y - glr, glr * 2, glr * 2);
      ctx.restore();
    }

    if (p > 0 && strike > 0.04 && p < 0.76) {
      var staerke = Math.min(1, strike * 1.4) * (p > 0.58 ? Math.max(0, 1 - (p - 0.58) / 0.18) : 1);
      if (staerke > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.55 * staerke;
        ctx.strokeStyle = stil === "buben" ? "#ff8a92" : stil === "maedchen" ? "#ffd0e2" : "#fff0b8";
        ctx.lineWidth = (laden > 0.5 ? 6.5 : 4.8) * s;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cT.x, cT.y - 6 * s, (30 + strike * 3) * s, schwertWinkel - 1.15, schwertWinkel + 0.08);
        ctx.stroke();
        ctx.globalAlpha *= 0.6;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8 * s;
        ctx.beginPath();
        ctx.arc(cT.x, cT.y - 6 * s, (25 + strike * 2) * s, schwertWinkel - 0.95, schwertWinkel + 0.02);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------- Umgebung */
  function rngVon(seed) {
    var s = (seed || 1) >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function farbIndex(liste, r) {
    return liste[Math.min(liste.length - 1, Math.max(0, Math.floor(r * liste.length)))];
  }

  /* ----------------------------------------------- Gemeinsame Weltzeichner */
  function abstandLinie(punkte, x, y) {
    if (!punkte || punkte.length < 2) return 9999;
    var best = 9999;
    for (var i = 1; i < punkte.length; i++) {
      var a = punkte[i - 1], b = punkte[i];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var l2 = dx * dx + dy * dy || 1;
      var t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
      var d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (d < best) best = d;
    }
    return best;
  }

  function wegLaengeG(punkte) {
    var s = 0;
    for (var i = 1; i < punkte.length; i++) s += Math.hypot(punkte[i][0] - punkte[i - 1][0], punkte[i][1] - punkte[i - 1][1]);
    return s;
  }

  function wegPunktG(punkte, s) {
    var rest = Math.max(0, s);
    for (var i = 1; i < punkte.length; i++) {
      var a = punkte[i - 1], b = punkte[i];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var l = Math.hypot(dx, dy) || 1;
      if (rest <= l) {
        var t = rest / l;
        return {
          x: a[0] + dx * t, y: a[1] + dy * t,
          nx: -dy / l, ny: dx / l, tx: dx / l, ty: dy / l
        };
      }
      rest -= l;
    }
    var e = punkte[punkte.length - 1];
    return { x: e[0], y: e[1], nx: 0, ny: 1, tx: 1, ty: 0 };
  }

  function streueAufWeg(punkte, r, anzahl, fn) {
    var gesamt = wegLaengeG(punkte);
    if (gesamt <= 0) return;
    for (var k = 0; k < anzahl; k++) {
      var rest = r() * gesamt;
      for (var i = 1; i < punkte.length; i++) {
        var a = punkte[i - 1], b = punkte[i];
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var l = Math.hypot(dx, dy) || 1;
        if (rest <= l) {
          var t = rest / l;
          fn(a[0] + dx * t, a[1] + dy * t, -dy / l, dx / l, dx / l, dy / l, (rest + (k * 0)) / gesamt, i);
          break;
        }
        rest -= l;
      }
    }
  }

  function schattiere(g, x, y, r) {
    g.fillStyle = "rgba(0,0,0,.22)";
    g.beginPath();
    g.ellipse(x + r * 0.16, y + r * 0.1, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
    g.fill();
  }

  /* ------------------------------------------------ Flüsterwald (Gebiet 1) */
  function zeichneBusch(g, x, y, rr, f, r) {
    g.fillStyle = "rgba(8,20,12,.24)";
    g.beginPath(); g.ellipse(x + rr * 0.2, y + rr * 0.12, rr, rr * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.baum[0];
    g.beginPath(); g.ellipse(x, y - rr * 0.12, rr, rr * 0.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.baum[1];
    g.beginPath(); g.ellipse(x - rr * 0.25, y - rr * 0.38, rr * 0.7, rr * 0.42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.baum[2];
    g.beginPath(); g.ellipse(x + rr * 0.3, y - rr * 0.3, rr * 0.55, rr * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.baumL;
    g.globalAlpha = 0.5;
    g.fillRect(Math.round(x - rr * 0.55), Math.round(y - rr * 0.66), Math.max(4, Math.round(rr * 0.4)), 3);
    g.fillRect(Math.round(x + rr * 0.05), Math.round(y - rr * 0.82), Math.max(3, Math.round(rr * 0.28)), 3);
    g.globalAlpha = 1;
    if (r() < 0.4) {
      g.fillStyle = f.blume[Math.floor(r() * f.blume.length)];
      g.fillRect(Math.round(x - rr * 0.3), Math.round(y - rr * 0.7), 3, 3);
      g.fillRect(Math.round(x + rr * 0.35), Math.round(y - rr * 0.5), 3, 3);
    }
  }

  function zeichneFarn(g, x, y, rr, f) {
    g.fillStyle = f.baum[0];
    for (var i = -2; i <= 2; i++) {
      g.save();
      g.translate(x, y);
      g.rotate(i * 0.42);
      g.fillRect(-1, -rr, 3, rr);
      g.fillRect(-1, -rr * 0.7, 6, 3);
      g.fillRect(-1, -rr * 0.45, 5, 3);
      g.restore();
    }
    g.fillStyle = f.baumL;
    g.globalAlpha = 0.45;
    g.fillRect(Math.round(x - 1), Math.round(y - rr), 2, Math.max(4, Math.round(rr * 0.7)));
    g.globalAlpha = 1;
  }

  function zeichneWaldPosten(g, x, y, art, stil, f) {
    var h = art === "hain" ? 76 : art === "moor" ? 64 : art === "eng" ? 58 : 66;
    g.fillStyle = "rgba(8,20,12,.3)";
    g.beginPath(); g.ellipse(x + 5, y + 3, 17, 5, 0, 0, Math.PI * 2); g.fill();
    if (art === "eng") {
      g.fillStyle = f.stein[2]; g.fillRect(Math.round(x - 12), Math.round(y - 9), 24, 13);
      g.fillStyle = f.stein[0]; g.fillRect(Math.round(x - 9), Math.round(y - h), 18, h - 7);
      g.fillStyle = f.stein[1]; g.fillRect(Math.round(x - 9), Math.round(y - h), 6, h - 7);
      g.fillStyle = f.baumL; g.globalAlpha = 0.7;
      g.fillRect(Math.round(x - 8), Math.round(y - h + 3), 16, 5);
      g.fillRect(Math.round(x + 2), Math.round(y - 22), 5, 8);
      g.globalAlpha = 1;
      g.fillStyle = f.akzent;
      g.fillRect(Math.round(x - 1), Math.round(y - h + 18), 3, 13);
      g.fillRect(Math.round(x - 5), Math.round(y - h + 23), 11, 3);
    } else {
      g.fillStyle = stil === "buben" ? "#1b1411" : "#3a2718";
      g.fillRect(Math.round(x - 5), Math.round(y - h), 10, h);
      g.fillStyle = f.stamm; g.fillRect(Math.round(x - 4), Math.round(y - h + 2), 7, h - 3);
      g.fillStyle = f.baumL; g.globalAlpha = 0.35;
      g.fillRect(Math.round(x + 1), Math.round(y - h + 5), 2, h - 10);
      g.globalAlpha = 1;
      g.fillStyle = f.stamm; g.fillRect(Math.round(x - 18), Math.round(y - h + 12), 36, 5);
      g.fillStyle = stil === "buben" ? "#2a1d18" : "#4b3321";
      g.fillRect(Math.round(x - 16), Math.round(y - h + 16), 32, 2);
      var lx = x, ly = y - h;
      if (art === "moor") {
        g.fillStyle = f.baum[2]; g.fillRect(Math.round(lx - 11), Math.round(ly - 14), 22, 5);
        g.fillStyle = f.wasser; g.fillRect(Math.round(lx - 7), Math.round(ly - 9), 14, 14);
        g.fillStyle = f.wasserL; g.fillRect(Math.round(lx - 4), Math.round(ly - 6), 8, 8);
        g.fillStyle = "#ffffff"; g.globalAlpha = 0.7; g.fillRect(Math.round(lx - 2), Math.round(ly - 4), 3, 3); g.globalAlpha = 1;
      } else if (art === "hain" || art === "lichtung") {
        g.fillStyle = f.baum[1]; g.fillRect(Math.round(lx - 13), Math.round(ly - 2), 26, 5);
        g.fillStyle = f.blume[0]; g.fillRect(Math.round(lx - 12), Math.round(ly - 10), 24, 9);
        g.fillStyle = f.blume[1]; g.fillRect(Math.round(lx - 8), Math.round(ly - 13), 8, 5); g.fillRect(Math.round(lx + 3), Math.round(ly - 13), 7, 5);
        g.fillStyle = f.blume[2]; g.fillRect(Math.round(lx - 2), Math.round(ly - 8), 4, 4);
      } else {
        g.fillStyle = f.akzent; g.fillRect(Math.round(lx - 6), Math.round(ly - 9), 12, 12);
        g.fillStyle = "#fff3cf"; g.fillRect(Math.round(lx - 3), Math.round(ly - 6), 6, 6);
        g.fillStyle = stil === "buben" ? "#3a2520" : "#5a3d27";
        g.fillRect(Math.round(lx - 8), Math.round(ly - 11), 16, 3);
      }
    }
    g.fillStyle = f.baum[1]; g.fillRect(Math.round(x - 14), Math.round(y - 3), 8, 4); g.fillRect(Math.round(x + 6), Math.round(y - 4), 9, 4);
    g.fillStyle = f.baumL; g.fillRect(Math.round(x - 11), Math.round(y - 6), 5, 3); g.fillRect(Math.round(x + 8), Math.round(y - 7), 5, 3);
  }

  function waldMarke(g, welt, stil, f, r, a) {
    var punkte = welt.wegPunkte;
    if (!punkte || !punkte.length) return;
    var len = wegLaengeG(punkte);
    var q = wegPunktG(punkte, Math.max(0, Math.min(1, a.t0)) * len);
    g.save();
    g.translate(q.x, q.y);
    g.rotate(Math.atan2(q.ty, q.tx));
    g.globalAlpha = 0.26; g.fillStyle = f.akzent; g.fillRect(-4, -44, 8, 88);
    g.globalAlpha = 0.55; g.fillStyle = f.blume[1];
    for (var k = -2; k <= 2; k++) g.fillRect(-1, k * 17 - 2, 3, 4);
    g.restore();
    g.globalAlpha = 1;
    [-1, 1].forEach(function (s) {
      zeichneWaldPosten(g, q.x + q.nx * 88 * s, q.y + q.ny * 88 * s, a.art || "hain", stil, f);
    });
    // Zwei Blumeninseln neben dem Übergang
    for (var b = 0; b < 2; b++) {
      var s2 = b ? 1 : -1;
      var bx = q.x + q.nx * 122 * s2 + q.tx * (b ? 34 : -34);
      var by = q.y + q.ny * 122 * s2 + q.ty * (b ? 34 : -34);
      if (abstandLinie(punkte, bx, by) < 76) continue;
      for (var fl = 0; fl < 5; fl++) {
        var fx = bx + (r() - 0.5) * 34, fy = by + (r() - 0.5) * 22;
        g.fillStyle = f.baumL; g.fillRect(Math.round(fx), Math.round(fy + 3), 1, 4);
        g.fillStyle = f.blume[fl % f.blume.length]; g.fillRect(Math.round(fx - 1), Math.round(fy), 3, 3);
      }
    }
  }

  function baeueWald(welt, stil) {
    var key = stil + "|" + welt.seed + "|" + (welt.gebiet || 0);
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    var f = weltFarben(stil);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var r = rngVon((welt.seed ^ 0x1111) >>> 0);
    var punkte = welt.wegPunkte || [[300, 790], [500, 760], [700, 400], [920, 340], [1000, 1180], [1180, 1320], [1400, 1300], [1560, 820], [1700, 400], [1860, 520], [2000, 1050], [2110, 750]];
    var lager = welt.lager, arena = welt.arena;
    g.imageSmoothingEnabled = false;

    // 1. Grundfläche: Moosteppich mit weichen Licht- und Schatteninseln
    g.fillStyle = f.grund[0];
    g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 28) {
      for (var x = 0; x < w; x += 28) {
        var q = r();
        if (q > 0.48) { g.fillStyle = f.grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 28, 28); }
      }
    }
    var lichtInsel = maedchen ? "rgba(255,246,252,.15)" : buben ? "rgba(200,220,190,.05)" : "rgba(226,248,160,.11)";
    var moosInsel = maedchen ? "rgba(90,150,120,.15)" : buben ? "rgba(12,26,16,.36)" : "rgba(16,62,36,.24)";
    for (var p = 0; p < 46; p++) {
      g.fillStyle = r() > 0.48 ? lichtInsel : moosInsel;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 70 + r() * 150, 44 + r() * 88, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    for (var i = 0; i < 2800; i++) {
      g.fillStyle = r() > 0.5 ? f.grund[3] : f.grund[2];
      g.globalAlpha = 0.18 + r() * 0.24;
      g.fillRect(Math.floor(r() * w / 3) * 3, Math.floor(r() * h / 3) * 3, 3, 3);
    }
    g.globalAlpha = 1;
    // Blattstreu
    for (var ls = 0; ls < 520; ls++) {
      var lx = r() * w, ly = r() * h;
      g.fillStyle = r() > 0.55 ? f.blume[Math.floor(r() * f.blume.length)] : f.baum[1];
      g.globalAlpha = 0.36 + r() * 0.3;
      g.fillRect(Math.round(lx), Math.round(ly), 3 + (r() > 0.8 ? 2 : 0), 2);
    }
    g.globalAlpha = 1;

    // 2. Große Bäume zuerst, damit der Weg später klar darüber liegt
    var baeume = (welt.objekte || []).filter(function (o) { return o.art === "baum"; }).slice();
    baeume.sort(function (a, b) { return a.y - b.y; });
    // Lichtung im Lager als helle Grasfläche
    g.fillStyle = maedchen ? "#c9ecd0" : buben ? "#353d35" : "#5f9a63";
    g.beginPath(); g.ellipse(lager.x, lager.y + 6, 330, 250, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#dbf4da" : buben ? "#3f473d" : "#70a76d";
    g.beginPath(); g.ellipse(lager.x, lager.y + 6, 262, 192, 0, 0, Math.PI * 2); g.fill();

    // 3. Teiche (nur Gestaltung) mit Schilf und Seerosen
    (welt.teiche || []).forEach(function (t, ti) {
      g.fillStyle = maedchen ? "#8fbcab" : buben ? "#22352f" : "#3a6b4a";
      g.beginPath(); g.ellipse(t.x, t.y, t.rx + 22, t.ry + 15, t.rot || 0, 0, Math.PI * 2); g.fill();
      var wg = g.createRadialGradient(t.x - t.rx * 0.25, t.y - t.ry * 0.3, 4, t.x, t.y, Math.max(t.rx, t.ry));
      wg.addColorStop(0, f.wasserL);
      wg.addColorStop(0.55, f.wasser);
      wg.addColorStop(1, maedchen ? "#6fa6b8" : buben ? "#263c42" : "#346f7e");
      g.fillStyle = wg;
      g.beginPath(); g.ellipse(t.x, t.y, t.rx, t.ry, t.rot || 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = f.wasserL; g.globalAlpha = 0.55; g.lineWidth = 3;
      g.beginPath(); g.ellipse(t.x, t.y, t.rx - 5, t.ry - 4, t.rot || 0, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      for (var rip = 0; rip < 7; rip++) {
        g.fillStyle = f.wasserL; g.globalAlpha = 0.32 + r() * 0.3;
        g.fillRect(Math.round(t.x - t.rx * 0.55 + r() * t.rx * 1.1), Math.round(t.y - t.ry * 0.4 + r() * t.ry * 0.8), 18 + r() * 28, 3);
      }
      g.globalAlpha = 1;
      for (var lp = 0; lp < 5; lp++) {
        var ax = t.x + (r() - 0.5) * t.rx * 1.4, ay = t.y + (r() - 0.5) * t.ry * 1.4;
        if (Math.hypot((ax - t.x) / t.rx, (ay - t.y) / t.ry) > 0.8) continue;
        g.fillStyle = f.baum[1]; g.beginPath(); g.ellipse(ax, ay, 13, 7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = f.baumL; g.fillRect(Math.round(ax - 4), Math.round(ay - 2), 4, 2);
        if (lp % 2 === 0) { g.fillStyle = f.blume[1]; g.fillRect(Math.round(ax + 1), Math.round(ay - 4), 4, 4); }
      }
      // Schilf am Ufer
      for (var rd = 0; rd < 14; rd++) {
        var ra = rd / 14 * Math.PI * 2 + ti * 0.4;
        var rx2 = t.x + Math.cos(ra) * (t.rx + 6), ry2 = t.y + Math.sin(ra) * (t.ry + 5);
        g.fillStyle = f.baum[0]; g.fillRect(Math.round(rx2), Math.round(ry2 - 16 - (rd % 3) * 4), 2, 18 + (rd % 3) * 4);
        if (rd % 3 === 0) { g.fillStyle = f.stamm; g.fillRect(Math.round(rx2 - 1), Math.round(ry2 - 24), 4, 8); }
      }
    });

    // 4. Großes Grün: Bäume und Büsche im Hintergrund
    baeume.forEach(function (o) { zeichneBaum(g, o.x, o.y, o.r, stil, f, r); });
    for (var bu = 0; bu < 240; bu++) {
      var bx = 50 + r() * (w - 100), by = 80 + r() * (h - 130);
      if (abstandLinie(punkte, bx, by) < 100) continue;
      if (Math.hypot((bx - lager.x) / 330, (by - lager.y) / 250) < 1) continue;
      if (Math.hypot((bx - arena.x) / 280, (by - arena.y) / 360) < 1) continue;
      if ((welt.teiche || []).some(function (t) { return Math.hypot((bx - t.x) / (t.rx + 20), (by - t.y) / (t.ry + 16)) < 1; })) continue;
      zeichneBusch(g, bx, by, 16 + r() * 20, f, r);
    }

    // 5. Weg: klare Kontur, helle Mitte, Trampelspuren und Steine
    var wegSchatten = maedchen ? "rgba(110,70,95,.32)" : buben ? "rgba(6,9,8,.55)" : "rgba(16,48,30,.42)";
    wegZeichnen(g, punkte, 120, wegSchatten);
    wegZeichnen(g, punkte, 104, f.weg[1]);
    wegZeichnen(g, punkte, 86, f.weg[0]);
    wegZeichnen(g, punkte, 40, f.weg[2]);
    // Grasnarben an den Wegrändern
    streueAufWeg(punkte, r, 320, function (px, py, nx, ny, tx, ty) {
      var seite = r() < 0.5 ? -1 : 1, off = 50 + r() * 16;
      var ox = px + nx * off * seite, oy = py + ny * off * seite;
      g.fillStyle = f.grund[1 + Math.floor(r() * 2)];
      g.fillRect(Math.round(ox - 5), Math.round(oy - 3), 10, 5);
      g.fillStyle = f.grund[3]; g.globalAlpha = 0.7;
      g.fillRect(Math.round(ox - 3), Math.round(oy + 1), 8, 3);
      g.globalAlpha = 1;
      g.fillStyle = f.baumL; g.globalAlpha = 0.55;
      g.fillRect(Math.round(ox - 2), Math.round(oy - 8), 2, 6);
      g.fillRect(Math.round(ox + 3), Math.round(oy - 6), 2, 4);
      g.globalAlpha = 1;
    });
    // Wagenspuren und Kies auf dem Weg
    streueAufWeg(punkte, r, 150, function (px, py, nx, ny, tx, ty) {
      var seite = r() < 0.5 ? -1 : 1;
      var mx = px + nx * 19 * seite, my = py + ny * 19 * seite;
      g.strokeStyle = f.weg[1]; g.globalAlpha = 0.28; g.lineWidth = 3;
      g.beginPath(); g.moveTo(mx - tx * 14, my - ty * 14); g.lineTo(mx + tx * 14, my + ty * 14); g.stroke();
      g.globalAlpha = 1;
    });
    streueAufWeg(punkte, r, 120, function (px, py, nx, ny, tx, ty) {
      var ox = px + nx * (r() - 0.5) * 66, oy = py + ny * (r() - 0.5) * 66;
      g.fillStyle = r() > 0.5 ? f.stein[1] : f.weg[1];
      g.globalAlpha = 0.45 + r() * 0.25;
      g.fillRect(Math.round(ox), Math.round(oy), 3 + Math.floor(r() * 3), 2 + Math.floor(r() * 2));
      g.globalAlpha = 1;
    });
    // Trittsteine in der Wegmitte
    for (var st = 0; st < 18; st++) {
      var qs = wegPunktG(punkte, (st + 0.5) / 18 * wegLaengeG(punkte));
      g.save(); g.translate(qs.x + qs.nx * ((st % 3) - 1) * 8, qs.y + qs.ny * ((st % 3) - 1) * 8);
      g.rotate(Math.atan2(qs.ty, qs.tx));
      g.fillStyle = f.weg[2]; g.globalAlpha = 0.6;
      g.beginPath(); g.ellipse(0, 0, 17, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = f.stein[1]; g.globalAlpha = 0.35;
      g.fillRect(-10, -5, 12, 3);
      g.restore();
    }
    g.globalAlpha = 1;
    // Laub auf dem Weg
    streueAufWeg(punkte, r, 170, function (px, py, nx, ny) {
      var ox = px + nx * (r() - 0.5) * 78, oy = py + ny * (r() - 0.5) * 78;
      g.fillStyle = r() > 0.5 ? f.blume[Math.floor(r() * f.blume.length)] : f.baumL;
      g.globalAlpha = 0.5;
      g.fillRect(Math.round(ox), Math.round(oy), 3, 2);
      g.globalAlpha = 1;
    });

    // 6. Steine und Felsbrocken (Hindernisse)
    (welt.objekte || []).filter(function (o) { return o.art === "stein"; }).sort(function (a, b) { return a.y - b.y; }).forEach(function (o) {
      schattiere(g, o.x, o.y, o.r);
      g.fillStyle = f.stein[2];
      g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.15, o.r * 1.02, o.r * 0.72, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = f.stein[0];
      g.beginPath(); g.ellipse(o.x - o.r * 0.14, o.y - o.r * 0.34, o.r * 0.8, o.r * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = f.stein[1];
      g.beginPath(); g.ellipse(o.x - o.r * 0.28, o.y - o.r * 0.48, o.r * 0.42, o.r * 0.26, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = f.baumL; g.globalAlpha = 0.55;
      g.fillRect(Math.round(o.x - o.r * 0.55), Math.round(o.y - o.r * 0.62), Math.round(o.r * 0.5), 4);
      g.fillRect(Math.round(o.x + o.r * 0.1), Math.round(o.y - o.r * 0.25), Math.round(o.r * 0.26), 5);
      g.globalAlpha = 1;
    });

    // 7. Unterholz, Farne, Blumen, Pilze und liegende Stämme
    for (var u = 0; u < 420; u++) {
      var ux = 40 + r() * (w - 80), uy = 60 + r() * (h - 100);
      var abw = abstandLinie(punkte, ux, uy);
      if (abw < 62) continue;
      if (Math.hypot((ux - lager.x) / 300, (uy - lager.y) / 220) < 1) continue;
      if (Math.hypot((ux - arena.x) / 240, (uy - arena.y) / 320) < 1) continue;
      var art = r();
      if (art < 0.26) {
        g.fillStyle = f.grund[2 + Math.floor(r() * 2) % 2];
        g.fillRect(Math.round(ux), Math.round(uy), 3, 3);
        g.fillRect(Math.round(ux + 4), Math.round(uy - 4), 2, 6);
      } else if (art < 0.48) {
        g.fillStyle = f.baumL; g.fillRect(Math.round(ux), Math.round(uy + 4), 1, 4);
        g.fillStyle = f.blume[Math.floor(r() * f.blume.length)]; g.fillRect(Math.round(ux - 1), Math.round(uy), 3, 3);
      } else if (art < 0.64) {
        zeichneFarn(g, ux, uy, 12 + r() * 10, f);
      } else if (art < 0.78) {
        // Pilzgruppe
        var cap = maedchen ? (r() > 0.5 ? "#ef9fbe" : "#f7c3d4") : buben ? "#a63a3f" : (r() > 0.5 ? "#d4675c" : "#e3b06a");
        g.fillStyle = "#f2e3c8"; g.fillRect(Math.round(ux), Math.round(uy - 5), 3, 8); g.fillRect(Math.round(ux + 8), Math.round(uy - 2), 2, 6);
        g.fillStyle = cap; g.fillRect(Math.round(ux - 4), Math.round(uy - 9), 11, 5); g.fillRect(Math.round(ux + 6), Math.round(uy - 6), 7, 4);
        g.fillStyle = "#fff4e2"; g.fillRect(Math.round(ux - 1), Math.round(uy - 8), 2, 2); g.fillRect(Math.round(ux + 9), Math.round(uy - 5), 2, 2);
      } else if (art < 0.9) {
        zeichneBusch(g, ux, uy, 10 + r() * 11, f, r);
      } else if (abw > 130) {
        // liegender Stamm
        g.fillStyle = f.stamm; g.fillRect(Math.round(ux - 22), Math.round(uy - 6), 44, 9);
        g.fillStyle = stil === "buben" ? "#221814" : "#4a3220"; g.fillRect(Math.round(ux - 18), Math.round(uy - 2), 36, 4);
        g.fillStyle = f.baum[1]; g.fillRect(Math.round(ux - 12), Math.round(uy - 9), 16, 4); g.fillRect(Math.round(ux + 8), Math.round(uy - 9), 7, 4);
        g.fillStyle = f.baumL; g.globalAlpha = 0.45; g.fillRect(Math.round(ux - 10), Math.round(uy - 9), 8, 2); g.globalAlpha = 1;
      }
    }

    // 8. Abschnittsmarken und Nebel im Moor
    (welt.abschnitte || []).forEach(function (a, ai) {
      if (ai > 0) waldMarke(g, welt, stil, f, r, a);
      if (a.art === "moor") {
        for (var mi = 0; mi < 18; mi++) {
          var mt = a.t0 + (a.t1 - a.t0) * r();
          var mq = wegPunktG(punkte, mt * wegLaengeG(punkte));
          var seite = r() < 0.5 ? -1 : 1, off = 40 + r() * 150;
          var mx2 = mq.x + mq.nx * off * seite, my2 = mq.y + mq.ny * off * seite;
          g.fillStyle = maedchen ? "rgba(255,240,250,.18)" : buben ? "rgba(150,175,190,.08)" : "rgba(200,235,230,.14)";
          g.beginPath(); g.ellipse(mx2, my2, 70 + r() * 90, 26 + r() * 30, 0, 0, Math.PI * 2); g.fill();
        }
      }
    });

    // 9. Arena: Wurzelkreis mit Steinring und Knochenresten
    g.fillStyle = "rgba(0,0,0,.22)";
    g.beginPath(); g.ellipse(arena.x + 8, arena.y + 10, 248, 342, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#d7b4c8" : buben ? "#24272b" : "#6d6755";
    g.beginPath(); g.ellipse(arena.x, arena.y, 242, 334, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = maedchen ? "#b986a4" : buben ? "#4b4f56" : "#56513f";
    g.lineWidth = 12;
    g.beginPath(); g.ellipse(arena.x, arena.y, 242, 334, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = maedchen ? "#efcadd" : buben ? "#60646d" : "#8b8268";
    g.lineWidth = 3;
    g.beginPath(); g.ellipse(arena.x, arena.y, 204, 290, 0, 0, Math.PI * 2); g.stroke();
    for (var a2 = 0; a2 < 16; a2++) {
      var ax = arena.x + Math.cos(a2 / 16 * Math.PI * 2) * (224 + (a2 % 2) * 14);
      var ay = arena.y + Math.sin(a2 / 16 * Math.PI * 2) * (308 + (a2 % 2) * 10);
      g.fillStyle = f.stein[a2 % f.stein.length];
      g.fillRect(Math.round(ax - 8), Math.round(ay - 8), 16, 16);
      g.fillStyle = f.stein[2];
      g.fillRect(Math.round(ax - 8), Math.round(ay + 4), 16, 3);
    }
    g.strokeStyle = maedchen ? "#8f5f7f" : buben ? "#5e2026" : "#4d4737";
    g.lineWidth = 7;
    g.beginPath(); g.ellipse(arena.x, arena.y, 84, 72, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = buben ? "#8e252c" : maedchen ? "#c58dac" : "#82775b";
    g.lineWidth = 3;
    g.beginPath(); g.ellipse(arena.x, arena.y, 58, 48, 0, 0, Math.PI * 2); g.stroke();
    for (var wr = 0; wr < 11; wr++) {
      var wa = wr / 11 * Math.PI * 2;
      var wx1 = arena.x + Math.cos(wa) * 62, wy1 = arena.y + Math.sin(wa) * 52;
      var wx2 = arena.x + Math.cos(wa + 0.12) * (150 + (wr % 3) * 22);
      var wy2 = arena.y + Math.sin(wa + 0.12) * (118 + (wr % 4) * 30);
      g.strokeStyle = maedchen ? "#a66f8f" : buben ? "#48171c" : "#4b3b2b";
      g.lineWidth = 6 - (wr % 2) * 2;
      g.beginPath(); g.moveTo(wx1, wy1); g.quadraticCurveTo((wx1 + wx2) / 2 + 16, (wy1 + wy2) / 2 - 10, wx2, wy2); g.stroke();
    }
    for (var ps = 0; ps < 5; ps++) {
      var pa = Math.PI * 0.2 + ps * Math.PI * 0.4;
      var pxx = arena.x + Math.cos(pa) * 224, pyy = arena.y + Math.sin(pa) * 306;
      g.fillStyle = f.stein[2]; g.fillRect(Math.round(pxx - 15), Math.round(pyy - 7), 30, 14);
      g.fillStyle = f.stein[0]; g.fillRect(Math.round(pxx - 12), Math.round(pyy - 32), 24, 27);
      g.fillStyle = f.stein[1]; g.fillRect(Math.round(pxx - 12), Math.round(pyy - 32), 7, 27);
      g.fillStyle = f.stein[2]; g.fillRect(Math.round(pxx + 5), Math.round(pyy - 38), 8, 7);
      g.fillStyle = f.baumL; g.globalAlpha = 0.6; g.fillRect(Math.round(pxx - 9), Math.round(pyy - 28), 12, 4); g.globalAlpha = 1;
    }
    for (var bo = 0; bo < 14; bo++) {
      var bxx = arena.x - 190 + r() * 370, byy = arena.y - 280 + r() * 560;
      g.fillStyle = buben ? "#85766a" : "#e4d8b8";
      g.fillRect(Math.round(bxx), Math.round(byy), 13, 3);
      g.fillRect(Math.round(bxx + 4), Math.round(byy - 3), 4, 9);
      g.fillStyle = buben ? "#61544b" : "#b9aa88";
      g.fillRect(Math.round(bxx + 2), Math.round(byy + 2), 9, 2);
    }

    // 10. Lager: Zelt, Feuerstelle, Vorräte, Beet, Wimpelkette, Zaun und Schild
    g.fillStyle = "#3a2c20";
    g.beginPath(); g.ellipse(lager.x, lager.y + 24, 58, 22, 0, 0, Math.PI * 2); g.fill();
    for (var fq = 0; fq < 14; fq++) {
      var fa = fq / 14 * Math.PI * 2;
      g.fillStyle = f.stein[fq % 3];
      g.fillRect(Math.round(lager.x + Math.cos(fa) * 50 - 5), Math.round(lager.y + 23 + Math.sin(fa) * 18 - 5), 10, 9);
      g.fillStyle = f.stein[1];
      g.fillRect(Math.round(lager.x + Math.cos(fa) * 50 - 3), Math.round(lager.y + 21 + Math.sin(fa) * 18 - 4), 5, 3);
    }
    // Hauptzelt links
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#4b2529" : "#bd7a4b";
    g.beginPath(); g.moveTo(lager.x - 160, lager.y - 20); g.lineTo(lager.x - 45, lager.y - 170); g.lineTo(lager.x + 75, lager.y - 20); g.closePath(); g.fill();
    g.fillStyle = maedchen ? "#ffe4ef" : buben ? "#682d33" : "#db9a5f";
    g.beginPath(); g.moveTo(lager.x - 45, lager.y - 170); g.lineTo(lager.x + 75, lager.y - 20); g.lineTo(lager.x - 45, lager.y - 20); g.closePath(); g.fill();
    g.fillStyle = "#33251d";
    g.beginPath(); g.moveTo(lager.x - 75, lager.y - 20); g.lineTo(lager.x - 45, lager.y - 100); g.lineTo(lager.x - 15, lager.y - 20); g.closePath(); g.fill();
    g.fillStyle = f.stamm; g.fillRect(lager.x - 50, lager.y - 190, 7, 28);
    g.fillStyle = f.akzent; g.fillRect(lager.x - 43, lager.y - 186, 36, 18);
    g.fillStyle = buben ? "#1a1113" : "#6c4b32"; g.fillRect(lager.x - 34, lager.y - 181, 8, 8);
    // kleines Zelt rechts
    g.fillStyle = maedchen ? "#ffe0c7" : buben ? "#2f3337" : "#b3a06e";
    g.beginPath(); g.moveTo(lager.x + 95, lager.y + 110); g.lineTo(lager.x + 175, lager.y); g.lineTo(lager.x + 255, lager.y + 110); g.closePath(); g.fill();
    g.fillStyle = maedchen ? "#fff1e2" : buben ? "#3b4045" : "#cbb887";
    g.beginPath(); g.moveTo(lager.x + 175, lager.y); g.lineTo(lager.x + 255, lager.y + 110); g.lineTo(lager.x + 175, lager.y + 110); g.closePath(); g.fill();
    g.fillStyle = "#2d2119"; g.fillRect(lager.x + 158, lager.y + 56, 36, 54);
    // Vorräte
    g.fillStyle = buben ? "#2b2b29" : "#7d5a35";
    g.fillRect(lager.x - 190, lager.y + 68, 26, 22); g.fillRect(lager.x - 157, lager.y + 80, 22, 18);
    g.fillStyle = buben ? "#3d3d39" : "#a47745";
    g.fillRect(lager.x - 188, lager.y + 70, 22, 4); g.fillRect(lager.x - 155, lager.y + 82, 18, 3);
    g.fillStyle = "#d9b56e"; g.fillRect(lager.x - 188, lager.y + 92, 21, 3); g.fillRect(lager.x - 155, lager.y + 95, 17, 3);
    // Holzstapel
    for (var holz = 0; holz < 3; holz++) {
      g.fillStyle = f.stamm; g.fillRect(lager.x + 58 + holz * 3, lager.y + 56 + holz * 6, 44 - holz * 4, 6);
      g.fillStyle = buben ? "#2b201b" : "#4f3523"; g.fillRect(lager.x + 62 + holz * 3, lager.y + 57 + holz * 6, 5, 4);
    }
    // Trainingspuppe und Beet
    g.fillStyle = f.stamm; g.fillRect(lager.x + 306, lager.y + 84, 7, 56); g.fillRect(lager.x + 282, lager.y + 97, 54, 6);
    g.fillStyle = maedchen ? "#f6cf9b" : buben ? "#5d4a3b" : "#d4af73"; g.fillRect(lager.x + 301, lager.y + 90, 18, 18);
    g.fillStyle = "#9b3038"; g.fillRect(lager.x + 304, lager.y + 94, 12, 3); g.fillRect(lager.x + 308, lager.y + 90, 3, 12);
    g.fillStyle = buben ? "#6f1f24" : "#d7a447"; g.fillRect(lager.x + 286, lager.y + 89, 5, 12); g.fillRect(lager.x + 331, lager.y + 89, 5, 12);
    g.fillStyle = buben ? "#35352d" : "#6f5234"; g.fillRect(lager.x - 226, lager.y + 42, 90, 24);
    for (var m = 0; m < 6; m++) {
      g.fillStyle = "#7fae5c"; g.fillRect(lager.x - 218 + m * 13, lager.y + 36, 4, 10);
      g.fillStyle = "#e09a4a"; g.fillRect(lager.x - 216 + m * 13, lager.y + 46, 4, 8);
      g.fillStyle = "#f2c16c"; g.fillRect(lager.x - 216 + m * 13, lager.y + 46, 2, 2);
    }
    // Wimpelkette
    g.strokeStyle = buben ? "#6d5250" : "#5e4229"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(lager.x - 42, lager.y - 170); g.quadraticCurveTo(lager.x + 108, lager.y - 150, lager.x + 256, lager.y - 144); g.stroke();
    var wimpel = [f.akzent, maedchen ? "#e98bb0" : "#c9594d", f.baumL];
    for (var wi = 0; wi < 7; wi++) {
      var wx = lager.x - 14 + wi * 39, wy = lager.y - 164 + Math.sin(wi * 0.8) * 6;
      g.fillStyle = wimpel[wi % wimpel.length];
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 18, wy); g.lineTo(wx + 9, wy + 17); g.closePath(); g.fill();
    }
    // Zaun
    for (var zx = lager.x - 230; zx < lager.x + 260; zx += 45) {
      if (zx > lager.x + 10 && zx < lager.x + 130) continue;
      g.fillStyle = f.stamm; g.fillRect(Math.round(zx), Math.round(lager.y + 130), 7, 40);
      g.fillStyle = buben ? "#3b2925" : "#8c613a"; g.fillRect(Math.round(zx), Math.round(lager.y + 140), 40, 5);
    }
    // Schild "LAGER"
    g.fillStyle = f.stamm; g.fillRect(lager.x + 270, lager.y - 150, 8, 95);
    g.fillStyle = maedchen ? "#fff1f7" : buben ? "#292c31" : "#d8b67a"; g.fillRect(lager.x + 230, lager.y - 150, 96, 40);
    g.fillStyle = buben ? "#e0242f" : "#61462f";
    g.font = "bold 15px Atkinson Hyperlegible, sans-serif"; g.textAlign = "center";
    g.fillText("LAGER", lager.x + 278, lager.y - 124);

    // 11. Sonnenflecken und Weltgrenze
    for (var sd = 0; sd < 46; sd++) {
      g.fillStyle = maedchen ? "rgba(255,248,252,.09)" : buben ? "rgba(210,230,200,.035)" : "rgba(255,244,176,.08)";
      g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 70, 18 + r() * 34, r() * 0.8, 0, Math.PI * 2); g.fill();
    }
    // Blattrahmen am Weltrand (bleibt außerhalb der Wege)
    for (var fr = 0; fr < 130; fr++) {
      var seite2 = fr % 4;
      var fx2, fy2;
      if (seite2 === 0) { fx2 = r() * w; fy2 = 14 + r() * 22; }
      else if (seite2 === 1) { fx2 = r() * w; fy2 = h - 16 - r() * 22; }
      else if (seite2 === 2) { fx2 = 14 + r() * 22; fy2 = r() * h; }
      else { fx2 = w - 16 - r() * 22; fy2 = r() * h; }
      g.fillStyle = f.baum[Math.floor(r() * 3)];
      g.beginPath(); g.ellipse(fx2, fy2, 22 + r() * 16, 12 + r() * 8, r() * Math.PI, 0, Math.PI * 2); g.fill();
      g.fillStyle = f.baumL; g.globalAlpha = 0.25;
      g.fillRect(Math.round(fx2 - 8), Math.round(fy2 - 4), 10, 3); g.globalAlpha = 1;
    }
    g.strokeStyle = f.schatten; g.lineWidth = 24; g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = maedchen ? "rgba(255,235,246,.22)" : "rgba(220,245,170,.10)"; g.lineWidth = 2; g.strokeRect(25, 25, w - 50, h - 50);

    merkeHintergrund(key, c);
    return c;
  }

  /* ------------------------------------------------------- Gebiet 2 + 3 */
  function wegZeichnen(g, punkte, breite, farbe) {
    if (!punkte || !punkte.length) return;
    g.strokeStyle = farbe;
    g.lineWidth = breite;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(punkte[0][0], punkte[0][1]);
    for (var k = 1; k < punkte.length - 1; k++) {
      var mx = (punkte[k][0] + punkte[k + 1][0]) / 2;
      var my = (punkte[k][1] + punkte[k + 1][1]) / 2;
      g.quadraticCurveTo(punkte[k][0], punkte[k][1], mx, my);
    }
    var last = punkte[punkte.length - 1];
    g.lineTo(last[0], last[1]);
    g.stroke();
  }

  function mitAlphaG(farbe, a) {
    if (typeof farbe === "string" && /^#[0-9a-fA-F]{6}$/.test(farbe)) {
      var n = parseInt(farbe.slice(1), 16);
      return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
    }
    return farbe || "rgba(255,255,255,1)";
  }

  /* ------------------------------------------------ Glutschlucht (Gebiet 2) */
  function zeichneObsidian(g, o, stil, stein, kluft) {
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var hh = o.r * 3.4;
    g.fillStyle = "rgba(0,0,0,.34)";
    g.beginPath(); g.ellipse(o.x + 7, o.y + 4, o.r * 1.04, o.r * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(o.x, o.y, o.r * 0.84, o.r * 0.27, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[2];
    g.beginPath();
    g.moveTo(o.x - o.r * 0.56, o.y);
    g.lineTo(o.x - o.r * 0.4, o.y - hh * 0.6);
    g.lineTo(o.x - o.r * 0.22, o.y - hh);
    g.lineTo(o.x + o.r * 0.12, o.y - hh * 0.86);
    g.lineTo(o.x + o.r * 0.35, o.y - hh * 0.3);
    g.lineTo(o.x + o.r * 0.58, o.y);
    g.closePath(); g.fill();
    g.fillStyle = stein[1];
    g.beginPath();
    g.moveTo(o.x - o.r * 0.56, o.y);
    g.lineTo(o.x - o.r * 0.4, o.y - hh * 0.6);
    g.lineTo(o.x - o.r * 0.22, o.y - hh);
    g.lineTo(o.x - o.r * 0.02, o.y - hh * 0.38);
    g.lineTo(o.x - o.r * 0.16, o.y);
    g.closePath(); g.fill();
    g.fillStyle = maedchen ? "#ffe4f0" : buben ? "#8b7f88" : "#c7b29a";
    g.globalAlpha = 0.45;
    g.fillRect(Math.round(o.x - o.r * 0.36), Math.round(o.y - hh * 0.6), 3, Math.round(hh * 0.44));
    g.globalAlpha = 1;
    g.strokeStyle = kluft; g.lineWidth = 2; g.globalAlpha = 0.75;
    g.beginPath();
    g.moveTo(o.x - o.r * 0.06, o.y - 8);
    g.lineTo(o.x + o.r * 0.05, o.y - hh * 0.28);
    g.lineTo(o.x - o.r * 0.05, o.y - hh * 0.48);
    g.lineTo(o.x + o.r * 0.08, o.y - hh * 0.66);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = stein[0]; g.fillRect(Math.round(o.x - o.r * 0.24), Math.round(o.y - hh - 2), Math.round(o.r * 0.34), 6);
  }

  function zeichneBasaltsaeule(g, o, stil, stein, kluft) {
    var hh = o.r * 3.7;
    g.fillStyle = "rgba(0,0,0,.32)";
    g.beginPath(); g.ellipse(o.x + 6, o.y + 3, o.r * 1.02, o.r * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[2]; g.fillRect(Math.round(o.x - o.r * 0.45), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.9), Math.round(hh * 0.92));
    g.fillStyle = stein[0]; g.fillRect(Math.round(o.x - o.r * 0.45), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.46), Math.round(hh * 0.92));
    g.fillStyle = stein[1]; g.fillRect(Math.round(o.x + o.r * 0.06), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.3), Math.round(hh * 0.88));
    g.fillStyle = stein[2]; g.fillRect(Math.round(o.x - o.r * 0.62), Math.round(o.y - hh * 0.98), Math.round(o.r * 1.24), Math.round(o.r * 0.34));
    g.fillStyle = stein[1]; g.fillRect(Math.round(o.x - o.r * 0.62), Math.round(o.y - hh * 0.98), Math.round(o.r * 0.62), Math.round(o.r * 0.16));
    g.fillStyle = kluft; g.globalAlpha = 0.65;
    g.fillRect(Math.round(o.x - 1), Math.round(o.y - hh * 0.66), 3, Math.round(hh * 0.34));
    g.globalAlpha = 1;
  }

  function zeichneSchluchtStein(g, o, stil, stein) {
    schattiere(g, o.x, o.y, o.r);
    g.fillStyle = stein[2]; g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.16, o.r, o.r * 0.7, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[0]; g.beginPath(); g.ellipse(o.x - o.r * 0.16, o.y - o.r * 0.4, o.r * 0.66, o.r * 0.44, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[1]; g.beginPath(); g.ellipse(o.x + o.r * 0.18, o.y - o.r * 0.52, o.r * 0.34, o.r * 0.22, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stil === "maedchen" ? "#f3dce3" : stil === "buben" ? "#777074" : "#d0bca6";
    g.globalAlpha = 0.3; g.fillRect(Math.round(o.x - o.r * 0.5), Math.round(o.y - o.r * 0.2), Math.round(o.r * 0.7), 4); g.globalAlpha = 1;
  }

  function schluchtMarke(g, welt, stil, stein, kluft, kluftHell, a) {
    var punkte = welt.wegPunkte;
    if (!punkte || !punkte.length) return;
    var q = wegPunktG(punkte, Math.max(0, Math.min(1, a.t0)) * wegLaengeG(punkte));
    g.save();
    g.translate(q.x, q.y);
    g.rotate(Math.atan2(q.ty, q.tx));
    g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(-5, -48, 10, 96);
    g.fillStyle = kluft; g.globalAlpha = 0.55; g.fillRect(-2, -44, 4, 88);
    g.globalAlpha = 0.95; g.fillStyle = kluftHell;
    for (var k = -2; k <= 2; k++) g.fillRect(-2, k * 17 - 1, 4, 3);
    g.restore();
    g.globalAlpha = 1;
    [-1, 1].forEach(function (s) {
      var px = q.x + q.nx * 88 * s, py = q.y + q.ny * 88 * s;
      g.fillStyle = "rgba(0,0,0,.36)";
      g.beginPath(); g.ellipse(px + 5, py + 3, 18, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = stein[2]; g.fillRect(Math.round(px - 12), Math.round(py - 78), 24, 82);
      g.fillStyle = stein[0]; g.fillRect(Math.round(px - 12), Math.round(py - 78), 11, 82);
      g.fillStyle = stein[1]; g.fillRect(Math.round(px + 3), Math.round(py - 78), 7, 82);
      g.fillStyle = stein[2]; g.fillRect(Math.round(px - 16), Math.round(py - 92), 32, 16);
      g.fillStyle = stein[1]; g.fillRect(Math.round(px - 16), Math.round(py - 92), 14, 6);
      g.fillStyle = kluft; g.globalAlpha = 0.8;
      g.fillRect(Math.round(px - 2), Math.round(py - 64), 4, 14);
      g.fillRect(Math.round(px - 6), Math.round(py - 58), 12, 3);
      g.globalAlpha = 1;
      var fx = px, fy = py - 98;
      var fg = g.createRadialGradient(fx, fy, 2, fx, fy, 46);
      fg.addColorStop(0, mitAlphaG(kluftHell, 0.8));
      fg.addColorStop(0.45, mitAlphaG(kluft, 0.35));
      fg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = stein[2]; g.fillRect(Math.round(fx - 13), Math.round(fy - 2), 26, 8);
      g.fillStyle = kluft; g.fillRect(Math.round(fx - 8), Math.round(fy - 10), 16, 10);
      g.fillStyle = kluftHell; g.fillRect(Math.round(fx - 4), Math.round(fy - 6), 8, 7);
      g.fillStyle = kluft; g.globalAlpha = 0.55;
      g.fillRect(Math.round(px - 18), Math.round(py + 2), 5, 3);
      g.fillRect(Math.round(px + 12), Math.round(py + 3), 4, 3);
      g.globalAlpha = 1;
    });
  }

  function baeueSchlucht(welt, stil) {
    var key = "schlucht|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon((welt.seed ^ 0x51ed) >>> 0);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var boden = maedchen ? ["#c6a6ab", "#d0b2b4", "#b9949c", "#a87f89"]
      : buben ? ["#1f1818", "#271e1e", "#302423", "#191212"]
      : ["#463830", "#514138", "#5b493d", "#3a2e28"];
    var stein = maedchen ? ["#b795a6", "#cbb0bd", "#9d7d8f"]
      : buben ? ["#3a3338", "#4b4249", "#2b2529"]
      : ["#6e5d52", "#847163", "#57483f"];
    var kluft = maedchen ? "#ff8fbc" : buben ? "#e0242f" : "#ff9138";
    var kluftHell = maedchen ? "#ffe0ec" : buben ? "#ff5560" : "#ffd28a";
    var wegHell = maedchen ? "#e8ccd4" : buben ? "#51484f" : "#8b7868";
    var wegMitte = maedchen ? "#f2dde3" : buben ? "#635861" : "#a58f7c";
    var punkte = welt.wegPunkte || [[250, 980], [w * 0.45, 940], [w * 0.72, 900], [w - 260, 860]];
    var lager = welt.lager, arena = welt.arena;
    g.imageSmoothingEnabled = false;

    // 1. Vulkanboden mit Aschewolken und dunklen Basaltflecken
    g.fillStyle = boden[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 28) {
      for (var x = 0; x < w; x += 28) {
        var q = r();
        if (q > 0.44) { g.fillStyle = boden[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 28, 28); }
      }
    }
    var ascheWolke = maedchen ? "rgba(255,236,240,.16)" : buben ? "rgba(80,70,70,.10)" : "rgba(215,195,170,.10)";
    var basaltFleck = maedchen ? "rgba(110,76,96,.20)" : buben ? "rgba(5,4,5,.45)" : "rgba(20,14,12,.32)";
    for (var p = 0; p < 44; p++) {
      g.fillStyle = r() > 0.45 ? ascheWolke : basaltFleck;
      g.beginPath(); g.ellipse(r() * w, r() * h, 70 + r() * 150, 34 + r() * 70, r() * Math.PI, 0, Math.PI * 2); g.fill();
    }
    for (var gr = 0; gr < 3200; gr++) {
      g.fillStyle = r() > 0.55 ? boden[3] : boden[2];
      g.globalAlpha = 0.16 + r() * 0.26;
      g.fillRect(Math.floor(r() * w / 4) * 4, Math.floor(r() * h / 4) * 4, 4, 4);
    }
    g.globalAlpha = 1;

    // 2. Glutrisse in der Tiefe
    for (var k = 0; k < 72; k++) {
      var cx = 50 + r() * (w - 100), cy = 70 + r() * (h - 140);
      var len = 40 + r() * 130;
      g.strokeStyle = kluft; g.lineWidth = 2 + r() * 2.2; g.globalAlpha = 0.18 + r() * 0.26;
      g.beginPath(); g.moveTo(cx, cy);
      var px = cx, py = cy;
      for (var seg = 0; seg < 4; seg++) {
        px += (r() - 0.5) * len; py += (r() - 0.5) * len * 0.7;
        g.lineTo(px, py);
      }
      g.stroke();
      g.strokeStyle = kluftHell; g.lineWidth = 1; g.globalAlpha = 0.3;
      g.stroke();
    }
    g.globalAlpha = 1;

    // 3. Abgesetzte Basaltbänke als Geländestufen (rein gestalterisch)
    for (var bank = 0; bank < 22; bank++) {
      var bx = 60 + r() * (w - 120), by = 80 + r() * (h - 160);
      var bw = 54 + r() * 86, bh = 26 + r() * 44;
      if (abstandLinie(punkte, bx, by) < 200) continue;
      if (Math.hypot(bx - lager.x, by - lager.y) < 300) continue;
      if (Math.hypot(bx - arena.x, by - arena.y) < 360) continue;
      if (inLavaG(welt, bx, by, 50)) continue;
      g.fillStyle = "rgba(0,0,0,.28)";
      g.beginPath(); g.ellipse(bx + 8, by + 8, bw + 6, bh + 4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = stein[2];
      g.beginPath(); g.ellipse(bx, by, bw, bh, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = boden[3];
      g.beginPath(); g.ellipse(bx - 3, by - bh * 0.3, bw * 0.86, bh * 0.58, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = stein[1]; g.globalAlpha = 0.55;
      g.beginPath(); g.ellipse(bx - bw * 0.2, by - bh * 0.52, bw * 0.5, bh * 0.2, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = kluft; g.globalAlpha = 0.36; g.lineWidth = 2;
      g.beginPath(); g.moveTo(bx - bw * 0.5, by + bh * 0.1); g.lineTo(bx - bw * 0.1, by + bh * 0.34); g.lineTo(bx + bw * 0.42, by + bh * 0.22); g.stroke();
      g.globalAlpha = 1;
    }

    // 4. Glutlachen (dieselben Flächen wie die Schadenszonen im Spiel)
    (welt.lava || []).forEach(function (lv, index) {
      var rr = Math.max(lv.rx, lv.ry);
      var glow = g.createRadialGradient(lv.x, lv.y, 4, lv.x, lv.y, rr + 78);
      glow.addColorStop(0, mitAlphaG(kluft, 0.26));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx + 78, lv.ry + 64, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = maedchen ? "#7a5364" : buben ? "#120b0d" : "#2a1812";
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx + 12, lv.ry + 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = kluft; g.globalAlpha = 0.6;
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx + 4, lv.ry + 3, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
      // auskühlende Krustenzungen am Rand
      for (var kz = 0; kz < 6; kz++) {
        var kzA = kz / 6 * Math.PI * 2 + index * 0.7;
        g.fillStyle = maedchen ? "#7a5364" : buben ? "#120b0d" : "#2a1812";
        g.globalAlpha = 0.85;
        g.beginPath();
        g.moveTo(lv.x + Math.cos(kzA - 0.18) * lv.rx, lv.y + Math.sin(kzA - 0.18) * lv.ry);
        g.lineTo(lv.x + Math.cos(kzA) * lv.rx * 0.62, lv.y + Math.sin(kzA) * lv.ry * 0.62);
        g.lineTo(lv.x + Math.cos(kzA + 0.18) * lv.rx, lv.y + Math.sin(kzA + 0.18) * lv.ry);
        g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
      var gl = g.createRadialGradient(lv.x - lv.rx * 0.2, lv.y - lv.ry * 0.22, 3, lv.x, lv.y, rr);
      gl.addColorStop(0, kluftHell); gl.addColorStop(0.52, kluft);
      gl.addColorStop(1, maedchen ? "#b05a82" : buben ? "#6e1218" : "#8a3612");
      g.fillStyle = gl;
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx, lv.ry, 0, 0, Math.PI * 2); g.fill();
      for (var cp = 0; cp < 4; cp++) {
        var ca = cp * 1.7 + index;
        var ccx = lv.x + Math.cos(ca) * lv.rx * (0.34 + (cp % 2) * 0.28);
        var ccy = lv.y + Math.sin(ca) * lv.ry * (0.28 + (cp % 3) * 0.16);
        g.fillStyle = maedchen ? "#8f6477" : buben ? "#1c1114" : "#3a241a";
        g.globalAlpha = 0.72;
        g.beginPath(); g.ellipse(ccx, ccy, 13 + (cp % 2) * 8, 5 + (cp % 3) * 3, ca, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      for (var bb = 0; bb < 5; bb++) {
        g.fillStyle = kluftHell; g.globalAlpha = 0.5 + r() * 0.3;
        g.fillRect(Math.round(lv.x - lv.rx * 0.45 + r() * lv.rx * 0.85), Math.round(lv.y - lv.ry * 0.4 + r() * lv.ry * 0.75), 4 + r() * 8, 2);
      }
      g.globalAlpha = 0.7; g.strokeStyle = kluftHell; g.lineWidth = 2; g.lineCap = "round";
      for (var sw = 0; sw < 2; sw++) {
        var swY = lv.y + (sw ? 0.22 : -0.18) * lv.ry;
        g.beginPath();
        g.moveTo(lv.x - lv.rx * 0.42, swY);
        g.quadraticCurveTo(lv.x - lv.rx * 0.05, swY - lv.ry * 0.22, lv.x + lv.rx * 0.1, swY + lv.ry * 0.05);
        g.quadraticCurveTo(lv.x + lv.rx * 0.25, swY + lv.ry * 0.24, lv.x + lv.rx * 0.46, swY - lv.ry * 0.04);
        g.stroke();
      }
      g.globalAlpha = 1;
      for (var rs = 0; rs < 10; rs++) {
        var ra = rs / 10 * Math.PI * 2 + index;
        var sx = lv.x + Math.cos(ra) * (lv.rx + 10), sy = lv.y + Math.sin(ra) * (lv.ry + 9);
        g.fillStyle = stein[rs % 3]; g.fillRect(Math.round(sx - 6), Math.round(sy - 4), 12, 8);
        g.fillStyle = kluft; g.globalAlpha = 0.35;
        g.fillRect(Math.round(sx - 2), Math.round(sy + 3), 4, 2); g.globalAlpha = 1;
      }
    });

    // 5. Hohe Felsen und Basaltsäulen vor dem Weg
    var hohe = (welt.objekte || []).filter(function (o) { return o.art === "baum" || o.art === "saeule"; }).slice();
    hohe.sort(function (a, b) { return a.y - b.y; });
    hohe.forEach(function (o) {
      if (o.art === "baum") zeichneObsidian(g, o, stil, stein, kluft);
      else zeichneBasaltsaeule(g, o, stil, stein, kluft);
    });

    // 6. Weg: dunkle Fassung, helle Platten, Glutnähte
    g.fillStyle = "rgba(0,0,0,.36)";
    wegZeichnen(g, punkte, 116, "rgba(0,0,0,.36)");
    wegZeichnen(g, punkte, 98, stein[2]);
    wegZeichnen(g, punkte, 82, wegHell);
    wegZeichnen(g, punkte, 40, wegMitte);
    // Plattenfugen quer zum Weg
    streueAufWeg(punkte, r, 150, function (px, py, nx, ny, tx, ty) {
      if (r() < 0.5) {
        g.strokeStyle = stein[2]; g.globalAlpha = 0.4; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px - nx * 36, py - ny * 36); g.lineTo(px + nx * 36, py + ny * 36); g.stroke();
        g.globalAlpha = 1;
      } else {
        var seite = r() < 0.5 ? -1 : 1, off = 46 + r() * 12;
        g.fillStyle = stein[2]; g.globalAlpha = 0.55;
        g.fillRect(Math.round(px + nx * off * seite - 4), Math.round(py + ny * off * seite - 3), 8, 5);
        g.fillStyle = kluft; g.globalAlpha = 0.38;
        g.fillRect(Math.round(px + nx * (off - 8) * seite), Math.round(py + ny * (off - 8) * seite), 4, 3);
        g.globalAlpha = 1;
      }
    });
    streueAufWeg(punkte, r, 150, function (px, py, nx, ny) {
      var off = (r() - 0.5) * 68;
      g.fillStyle = r() > 0.55 ? stein[1] : boden[3];
      g.globalAlpha = 0.4 + r() * 0.25;
      g.fillRect(Math.round(px + nx * off), Math.round(py + ny * off), 3 + Math.floor(r() * 4), 2);
      g.globalAlpha = 1;
    });
    // Glutpunkte am Wegrand
    streueAufWeg(punkte, r, 70, function (px, py, nx, ny) {
      var seite = r() < 0.5 ? -1 : 1, off = 50 + r() * 14;
      g.fillStyle = kluft; g.globalAlpha = 0.55 + r() * 0.25;
      g.fillRect(Math.round(px + nx * off * seite - 3), Math.round(py + ny * off * seite - 2), 5, 3);
      g.fillStyle = kluftHell; g.globalAlpha = 0.6;
      g.fillRect(Math.round(px + nx * off * seite - 1), Math.round(py + ny * off * seite - 1), 2, 2);
      g.globalAlpha = 1;
    });

    // 7. Felsbrocken (Hindernisse)
    (welt.objekte || []).filter(function (o) { return o.art === "stein"; }).sort(function (a, b) { return a.y - b.y; }).forEach(function (o) {
      zeichneSchluchtStein(g, o, stil, stein);
    });

    // 8. Kleine Details: Aschehügel, Knochen, Obsidiansplitter, Glutpflanzen
    for (var u = 0; u < 380; u++) {
      var ux = 44 + r() * (w - 88), uy = 60 + r() * (h - 110);
      var abw = abstandLinie(punkte, ux, uy);
      if (abw < 62) continue;
      if (Math.hypot((ux - lager.x) / 290, (uy - lager.y) / 210) < 1) continue;
      if (Math.hypot((ux - arena.x) / 240, (uy - arena.y) / 320) < 1) continue;
      if (inLavaG(welt, ux, uy, 14)) continue;
      var art = r();
      if (art < 0.28) {
        g.fillStyle = maedchen ? "rgba(255,238,240,.35)" : buben ? "rgba(120,108,108,.25)" : "rgba(224,205,180,.3)";
        g.beginPath(); g.ellipse(ux, uy, 14 + r() * 18, 5 + r() * 5, 0, 0, Math.PI * 2); g.fill();
      } else if (art < 0.46) {
        g.fillStyle = stein[r() > 0.5 ? 0 : 2];
        g.beginPath(); g.moveTo(ux, uy); g.lineTo(ux + 5, uy - 11 - r() * 6); g.lineTo(ux + 10, uy + 1); g.closePath(); g.fill();
        g.fillStyle = kluft; g.globalAlpha = 0.45; g.fillRect(Math.round(ux + 4), Math.round(uy - 5), 2, 4); g.globalAlpha = 1;
      } else if (art < 0.62) {
        g.fillStyle = buben ? "#8f8680" : "#e6d8bf";
        g.fillRect(Math.round(ux), Math.round(uy), 12, 3);
        g.fillRect(Math.round(ux + 3), Math.round(uy - 3), 3, 9);
        g.fillStyle = buben ? "#625b58" : "#b7a58d";
        g.fillRect(Math.round(ux + 2), Math.round(uy + 2), 8, 2);
      } else if (art < 0.8) {
        g.strokeStyle = kluft; g.globalAlpha = 0.4; g.lineWidth = 2;
        g.beginPath(); g.moveTo(ux, uy); g.lineTo(ux + (r() - 0.5) * 26, uy + (r() - 0.5) * 18); g.lineTo(ux + (r() - 0.5) * 40, uy + (r() - 0.5) * 24); g.stroke();
        g.globalAlpha = 1;
      } else {
        // kleine Glutpflanze
        g.fillStyle = stein[2]; g.fillRect(Math.round(ux - 4), Math.round(uy - 4), 8, 6);
        g.fillStyle = kluft; g.fillRect(Math.round(ux - 3), Math.round(uy - 12), 2, 9); g.fillRect(Math.round(ux + 1), Math.round(uy - 10), 2, 7);
        g.fillStyle = kluftHell; g.fillRect(Math.round(ux - 3), Math.round(uy - 14), 3, 3);
      }
    }

    // 9. Abschnittsmarken mit Feuerschalen
    (welt.abschnitte || []).forEach(function (a, ai) {
      if (ai > 0) schluchtMarke(g, welt, stil, stein, kluft, kluftHell, a);
    });

    // 10. Lager: Steinplatte, Zelt, Feuerstelle, Vorräte und Banner
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 224, 166, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = boden[1];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 198, 140, 0, 0, Math.PI * 2); g.fill();
    for (var lr = 0; lr < 18; lr++) {
      var la = lr / 18 * Math.PI * 2;
      g.fillStyle = stein[lr % 3];
      g.fillRect(Math.round(lager.x + Math.cos(la) * 208 - 7), Math.round(lager.y + 14 + Math.sin(la) * 152 - 6), 14, 11);
    }
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#4b2529" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 122, lager.y + 60); g.lineTo(lager.x - 42, lager.y - 96); g.lineTo(lager.x + 48, lager.y + 60); g.closePath(); g.fill();
    g.fillStyle = maedchen ? "#ffe0ee" : buben ? "#6b3036" : "#c98252";
    g.beginPath(); g.moveTo(lager.x - 42, lager.y - 96); g.lineTo(lager.x + 48, lager.y + 60); g.lineTo(lager.x - 42, lager.y + 60); g.closePath(); g.fill();
    g.fillStyle = "#2b1c18";
    g.beginPath(); g.moveTo(lager.x - 54, lager.y + 60); g.lineTo(lager.x - 42, lager.y - 24); g.lineTo(lager.x - 8, lager.y + 60); g.closePath(); g.fill();
    g.fillStyle = stein[0]; g.fillRect(lager.x - 46, lager.y - 116, 6, 24);
    g.fillStyle = maedchen ? "#e88fb4" : buben ? "#b62a32" : "#e08a3f";
    g.beginPath(); g.moveTo(lager.x - 40, lager.y - 114); g.lineTo(lager.x - 4, lager.y - 106); g.lineTo(lager.x - 40, lager.y - 90); g.closePath(); g.fill();
    // Feuerstelle
    g.fillStyle = "rgba(0,0,0,.25)";
    g.beginPath(); g.ellipse(lager.x, lager.y + 24, 58, 22, 0, 0, Math.PI * 2); g.fill();
    for (var fq = 0; fq < 14; fq++) {
      var fa = fq / 14 * Math.PI * 2;
      g.fillStyle = stein[fq % 3];
      g.fillRect(Math.round(lager.x + Math.cos(fa) * 50 - 5), Math.round(lager.y + 23 + Math.sin(fa) * 18 - 5), 10, 9);
      g.fillStyle = kluft; g.globalAlpha = 0.4;
      g.fillRect(Math.round(lager.x + Math.cos(fa) * 50 - 2), Math.round(lager.y + 24 + Math.sin(fa) * 18), 4, 2);
      g.globalAlpha = 1;
    }
    // Kisten, Amboss, Waffenständer
    g.fillStyle = buben ? "#252321" : "#6b4a2e"; g.fillRect(lager.x + 84, lager.y + 54, 34, 28); g.fillRect(lager.x + 126, lager.y + 66, 26, 20);
    g.fillStyle = buben ? "#3a3632" : "#a47745"; g.fillRect(lager.x + 86, lager.y + 57, 30, 5); g.fillRect(lager.x + 128, lager.y + 68, 22, 4);
    g.fillStyle = "#c9b27a"; g.fillRect(lager.x + 86, lager.y + 76, 30, 3);
    g.fillStyle = buben ? "#3f4348" : "#7d868d"; g.fillRect(lager.x + 176, lager.y + 44, 34, 10); g.fillRect(lager.x + 188, lager.y + 54, 10, 16); g.fillRect(lager.x + 180, lager.y + 70, 26, 8);
    g.fillStyle = kluft; g.globalAlpha = 0.5; g.fillRect(lager.x + 194, lager.y + 48, 10, 3); g.globalAlpha = 1;
    g.fillStyle = stein[2]; g.fillRect(lager.x + 232, lager.y - 50, 7, 112);
    g.fillStyle = maedchen ? "#f7d5e2" : buben ? "#5b252b" : "#c98a4a";
    g.beginPath(); g.moveTo(lager.x + 239, lager.y - 46); g.lineTo(lager.x + 286, lager.y - 34); g.lineTo(lager.x + 239, lager.y - 10); g.closePath(); g.fill();
    g.fillStyle = kluft; g.fillRect(lager.x + 248, lager.y - 34, 12, 12);
    // Schild
    g.fillStyle = maedchen ? "#fff1f7" : buben ? "#292c31" : "#d8b67a";
    g.fillRect(lager.x + 218, lager.y - 160, 92, 36);
    g.fillStyle = buben ? "#e0242f" : "#61462f";
    g.font = "bold 15px Atkinson Hyperlegible, sans-serif"; g.textAlign = "center";
    g.fillText("LAGER", lager.x + 264, lager.y - 136);

    // 11. Arenen-Plattform aus Obsidian mit Glutkreis
    var arx = 228, ary = 318;
    g.fillStyle = "rgba(0,0,0,.35)";
    g.beginPath(); g.ellipse(arena.x + 10, arena.y + 12, arx + 10, ary + 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = buben ? "#151011" : maedchen ? "#e2c3cb" : "#3a2a24";
    g.beginPath(); g.ellipse(arena.x, arena.y, arx + 8, ary + 8, 0, 0, Math.PI * 2); g.fill();
    var afg = g.createRadialGradient(arena.x - 30, arena.y - 40, 20, arena.x, arena.y, ary);
    afg.addColorStop(0, buben ? "#3a2a2c" : maedchen ? "#f7dfe6" : "#6a5146");
    afg.addColorStop(0.65, buben ? "#221a1c" : maedchen ? "#dcbcc6" : "#4c372f");
    afg.addColorStop(1, buben ? "#100c0d" : maedchen ? "#c9a5b2" : "#33241f");
    g.fillStyle = afg;
    g.beginPath(); g.ellipse(arena.x, arena.y, arx, ary, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = kluft; g.globalAlpha = 0.55; g.lineWidth = 5;
    g.beginPath(); g.ellipse(arena.x, arena.y, arx * 0.9, ary * 0.88, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 0.32; g.lineWidth = 3;
    g.beginPath(); g.ellipse(arena.x, arena.y, arx * 0.58, ary * 0.56, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    for (var rs2 = 0; rs2 < 18; rs2++) {
      var ra2 = rs2 / 18 * Math.PI * 2;
      g.fillStyle = stein[rs2 % 3];
      g.fillRect(Math.round(arena.x + Math.cos(ra2) * (arx + 8) - 8), Math.round(arena.y + Math.sin(ra2) * (ary + 8) - 8), 16, 16);
      if (rs2 % 2 === 0) {
        g.fillStyle = kluft; g.globalAlpha = 0.7;
        g.fillRect(Math.round(arena.x + Math.cos(ra2) * arx * 0.9 - 2), Math.round(arena.y + Math.sin(ra2) * ary * 0.9 - 2), 4, 4);
        g.globalAlpha = 1;
      }
    }
    for (var wr = 0; wr < 10; wr++) {
      var wa = wr / 10 * Math.PI * 2 + 0.2;
      g.strokeStyle = kluft; g.globalAlpha = 0.35; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(arena.x + Math.cos(wa) * 42, arena.y + Math.sin(wa) * 38);
      g.lineTo(arena.x + Math.cos(wa + 0.12) * (arx * 0.8), arena.y + Math.sin(wa + 0.12) * (ary * 0.78));
      g.stroke();
      g.globalAlpha = 1;
    }

    // 12. Ascheflocken, Glutstäube und Rahmen
    for (var a = 0; a < 560; a++) {
      g.fillStyle = r() > 0.5 ? "#e6d6c4" : "#8e7a6a";
      g.globalAlpha = 0.14 + r() * 0.24;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2, 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 24; g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = mitAlphaG(kluft, 0.22); g.lineWidth = 2; g.strokeRect(25, 25, w - 50, h - 50);
    merkeHintergrund(key, c);
    return c;
  }

  function inLavaG(welt, x, y, pad) {
    return (welt.lava || []).some(function (l) {
      return Math.hypot(x - l.x, y - l.y) < Math.max(l.rx, l.ry) + (pad || 0);
    });
  }

  function worldRadius(welt, pb, ph) {
    return { b: Math.min(welt.breite * 0.4, welt.breite * pb), h: Math.min(welt.hoehe * 0.4, welt.hoehe * ph) };
  }

  /* -------------------------------------------------- Wurzelthron (Gebiet 3) */
  function zeichneWurzelSaeule(g, o, stil, wurzel, wurzelHell, glut) {
    var hh = o.r * 2.5;
    g.fillStyle = "rgba(0,0,0,.34)";
    g.beginPath(); g.ellipse(o.x + 6, o.y + 4, o.r * 1.02, o.r * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = wurzel; g.lineCap = "round"; g.lineWidth = Math.max(5, o.r * 0.24);
    for (var k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(o.x, o.y - 2);
      g.quadraticCurveTo(o.x + k * o.r * 0.5, o.y + o.r * 0.1, o.x + k * o.r * 0.92, o.y + o.r * 0.3);
      g.stroke();
    }
    g.fillStyle = wurzel;
    g.fillRect(Math.round(o.x - o.r * 0.42), Math.round(o.y - hh), Math.round(o.r * 0.84), Math.round(hh));
    g.fillStyle = wurzelHell;
    g.fillRect(Math.round(o.x - o.r * 0.42), Math.round(o.y - hh), Math.round(o.r * 0.27), Math.round(hh));
    g.fillStyle = "rgba(0,0,0,.26)";
    g.fillRect(Math.round(o.x + o.r * 0.14), Math.round(o.y - hh), Math.round(o.r * 0.28), Math.round(hh));
    g.strokeStyle = wurzelHell; g.globalAlpha = 0.5; g.lineWidth = 3;
    g.beginPath();
    g.moveTo(o.x - o.r * 0.18, o.y - hh * 0.9);
    g.quadraticCurveTo(o.x + o.r * 0.32, o.y - hh * 0.55, o.x - o.r * 0.1, o.y - hh * 0.14);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = glut; g.globalAlpha = 0.85;
    g.fillRect(Math.round(o.x - o.r * 0.42), Math.round(o.y - hh * 0.62), 6, 6);
    g.fillRect(Math.round(o.x + o.r * 0.18), Math.round(o.y - hh * 0.38), 5, 5);
    g.fillStyle = "#fff3cf"; g.globalAlpha = 0.8;
    g.fillRect(Math.round(o.x - o.r * 0.4), Math.round(o.y - hh * 0.62), 2, 2);
    g.globalAlpha = 1;
  }

  function zeichneThronSaeule(g, o, stil, stein, wurzel, glut) {
    var hh = o.r * 3.8;
    g.fillStyle = "rgba(0,0,0,.32)";
    g.beginPath(); g.ellipse(o.x + 6, o.y + 3, o.r * 1.04, o.r * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[2];
    g.fillRect(Math.round(o.x - o.r * 0.46), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.92), Math.round(hh * 0.9));
    g.fillStyle = stein[0];
    g.fillRect(Math.round(o.x - o.r * 0.46), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.48), Math.round(hh * 0.9));
    g.fillStyle = stein[1];
    g.fillRect(Math.round(o.x + o.r * 0.06), Math.round(o.y - hh * 0.86), Math.round(o.r * 0.3), Math.round(hh * 0.86));
    g.fillStyle = stein[2]; g.fillRect(Math.round(o.x - o.r * 0.62), Math.round(o.y - hh * 0.98), Math.round(o.r * 1.24), Math.round(o.r * 0.32));
    g.fillStyle = stein[1]; g.fillRect(Math.round(o.x - o.r * 0.62), Math.round(o.y - hh * 0.98), Math.round(o.r * 0.62), Math.round(o.r * 0.15));
    // Efeu und Wurzelranken
    g.strokeStyle = wurzel; g.lineWidth = 3; g.globalAlpha = 0.8;
    g.beginPath(); g.moveTo(o.x - o.r * 0.4, o.y - hh * 0.2); g.quadraticCurveTo(o.x - o.r * 0.1, o.y - hh * 0.4, o.x + o.r * 0.3, o.y - hh * 0.3); g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = glut; g.globalAlpha = 0.8;
    g.fillRect(Math.round(o.x - 2), Math.round(o.y - hh * 0.64), 4, 12);
    g.fillRect(Math.round(o.x - 6), Math.round(o.y - hh * 0.58), 12, 3);
    g.globalAlpha = 1;
  }

  function zeichneThronStein(g, o, stil, stein, wurzel) {
    var maedchen = stil === "maedchen", buben = stil === "buben";
    schattiere(g, o.x, o.y, o.r);
    g.fillStyle = stein[2]; g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.18, o.r, o.r * 0.72, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[0]; g.beginPath(); g.ellipse(o.x - o.r * 0.16, o.y - o.r * 0.42, o.r * 0.68, o.r * 0.44, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[1]; g.beginPath(); g.ellipse(o.x + o.r * 0.16, o.y - o.r * 0.56, o.r * 0.36, o.r * 0.22, 0, 0, Math.PI * 2); g.fill();
    // Moos und Wurzelranke
    g.fillStyle = maedchen ? "#f3c6dc" : buben ? "#3d5a45" : "#6f9a5b";
    g.globalAlpha = 0.65;
    g.fillRect(Math.round(o.x - o.r * 0.5), Math.round(o.y - o.r * 0.72), Math.round(o.r * 0.7), 5);
    g.fillRect(Math.round(o.x + o.r * 0.05), Math.round(o.y - o.r * 0.36), Math.round(o.r * 0.4), 4);
    g.globalAlpha = 1;
    g.strokeStyle = wurzel; g.lineWidth = 3; g.globalAlpha = 0.7;
    g.beginPath();
    g.moveTo(o.x - o.r * 0.7, o.y + o.r * 0.1);
    g.quadraticCurveTo(o.x - o.r * 0.2, o.y - o.r * 0.1, o.x + o.r * 0.5, o.y + o.r * 0.2);
    g.stroke();
    g.globalAlpha = 1;
  }

  function thronMarke(g, welt, stil, wurzel, wurzelHell, glut, pilzHell, a, idx) {
    var punkte = welt.wegPunkte;
    if (!punkte || !punkte.length) return;
    var q = wegPunktG(punkte, Math.max(0, Math.min(1, a.t0)) * wegLaengeG(punkte));
    g.save();
    g.translate(q.x, q.y);
    g.rotate(Math.atan2(q.ty, q.tx));
    g.fillStyle = "rgba(0,0,0,.32)"; g.fillRect(-5, -46, 10, 92);
    g.fillStyle = glut; g.globalAlpha = 0.45; g.fillRect(-3, -42, 6, 84);
    g.fillStyle = "#fff3cf"; g.globalAlpha = 0.85;
    for (var k = -2; k <= 2; k++) g.fillRect(-1, k * 17 - 1, 3, 3);
    g.restore();
    g.globalAlpha = 1;
    [-1, 1].forEach(function (s) {
      var px = q.x + q.nx * 88 * s, py = q.y + q.ny * 88 * s;
      g.fillStyle = "rgba(0,0,0,.36)";
      g.beginPath(); g.ellipse(px + 5, py + 3, 19, 6, 0, 0, Math.PI * 2); g.fill();
      // Wurzelpfosten mit geschwungenem Kopf
      g.strokeStyle = wurzel; g.lineCap = "round"; g.lineWidth = 11;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px - 6 * s, py - 42, px + 2 * s, py - 84); g.stroke();
      g.strokeStyle = wurzelHell; g.lineWidth = 4;
      g.beginPath(); g.moveTo(px - 2, py - 6); g.quadraticCurveTo(px - 8 * s, py - 42, px, py - 80); g.stroke();
      // Wurzelarme
      g.strokeStyle = wurzel; g.lineWidth = 6;
      g.beginPath(); g.moveTo(px, py - 62); g.quadraticCurveTo(px + 16 * s, py - 76, px + 22 * s, py - 92); g.stroke();
      g.beginPath(); g.moveTo(px, py - 44); g.quadraticCurveTo(px - 16 * s, py - 50, px - 20 * s, py - 64); g.stroke();
      // Laternenpilz / Rune
      var lx = px + 2 * s, ly = py - 78;
      var lg = g.createRadialGradient(lx, ly, 2, lx, ly, 34);
      lg.addColorStop(0, mitAlphaG(pilzHell, 0.75));
      lg.addColorStop(0.5, mitAlphaG(glut, 0.3));
      lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg; g.beginPath(); g.arc(lx, ly, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = glut; g.fillRect(Math.round(lx - 8), Math.round(ly - 6), 16, 9);
      g.fillStyle = pilzHell; g.fillRect(Math.round(lx - 5), Math.round(ly - 8), 10, 5);
      g.fillStyle = "#fff8e2"; g.fillRect(Math.round(lx - 2), Math.round(ly), 4, 4);
      // Steinsockel
      g.fillStyle = stil === "maedchen" ? "#c7a5ba" : stil === "buben" ? "#302b32" : "#4d4239";
      g.fillRect(Math.round(px - 14), Math.round(py - 8), 28, 11);
      // kleine Pilze am Fuß
      g.fillStyle = glut; g.fillRect(Math.round(px - 17), Math.round(py + 2), 5, 4); g.fillRect(Math.round(px + 12), Math.round(py + 1), 4, 4);
      g.fillStyle = pilzHell; g.fillRect(Math.round(px - 16), Math.round(py + 2), 2, 2); g.fillRect(Math.round(px + 13), Math.round(py + 1), 2, 2);
    });
    // Pilzinseln neben der Marke
    for (var b = 0; b < 2; b++) {
      var s2 = b ? 1 : -1;
      var bx = q.x + q.nx * 124 * s2 + q.tx * (b ? 38 : -32);
      var by = q.y + q.ny * 124 * s2 + q.ty * (b ? 38 : -32);
      if (abstandLinie(punkte, bx, by) < 76) continue;
      for (var m = 0; m < 3; m++) {
        var mx = bx + (m - 1) * 14, my = by + (m % 2) * 7;
        g.fillStyle = "#f0e3ca"; g.fillRect(Math.round(mx), Math.round(my - 6), 3, 8);
        g.fillStyle = m === 1 ? pilzHell : glut; g.fillRect(Math.round(mx - 4), Math.round(my - 10), 11, 5);
        g.fillStyle = "#fff8e2"; g.fillRect(Math.round(mx - 1), Math.round(my - 9), 2, 2);
      }
    }
  }

  function baeueThron(welt, stil) {
    var key = "thron|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon((welt.seed ^ 0x7a11) >>> 0);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var grund = maedchen ? ["#e0c2d2", "#ebd2df", "#d3aec2", "#c79db4"]
      : buben ? ["#0c0b0c", "#141215", "#1c181b", "#090809"]
      : ["#221b15", "#2c241c", "#372c22", "#191410"];
    var wurzel = maedchen ? "#a8708f" : buben ? "#3c2228" : "#4a3524";
    var wurzelHell = maedchen ? "#e5aec8" : buben ? "#7a2c33" : "#80603c";
    var glut = maedchen ? "#ff9ec2" : buben ? "#e0242f" : "#ffc46b";
    var stein = maedchen ? ["#c0a2b8", "#d3b8cb", "#a98ba3"]
      : buben ? ["#2b262d", "#3b3540", "#201c23"]
      : ["#4a4038", "#6a5c4e", "#372f29"];
    var pilz = maedchen ? "#f7b3d2" : buben ? "#8fd8ff" : "#8fe6c8";
    var pilzHell = maedchen ? "#ffe4f1" : buben ? "#d2f7ff" : "#ddfff4";
    var wegFlaeche = maedchen ? "#ecd0de" : buben ? "#2a2429" : "#4f3d2e";
    var wegKern = maedchen ? "#fbe6ef" : buben ? "#3d333b" : "#6d5440";
    var punkte = welt.wegPunkte || [[260, 930], [w * 0.45, 900], [w * 0.72, 860], [w - 290, 840]];
    var lager = welt.lager, arena = welt.arena;
    g.imageSmoothingEnabled = false;

    // 1. Dunkler Waldboden mit Moos- und Lichtnestern
    g.fillStyle = grund[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 26) {
      for (var x = 0; x < w; x += 26) {
        var q = r();
        if (q > 0.5) { g.fillStyle = grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 26, 26); }
      }
    }
    var lichtNest = maedchen ? "rgba(255,240,248,.16)" : buben ? "rgba(120,140,150,.06)" : "rgba(255,206,130,.08)";
    var moosNest = maedchen ? "rgba(130,110,160,.13)" : buben ? "rgba(4,6,7,.4)" : "rgba(10,24,20,.32)";
    for (var p = 0; p < 46; p++) {
      g.fillStyle = r() > 0.5 ? lichtNest : moosNest;
      g.beginPath(); g.ellipse(r() * w, r() * h, 70 + r() * 140, 42 + r() * 82, r() * Math.PI, 0, Math.PI * 2); g.fill();
    }
    for (var gr = 0; gr < 2400; gr++) {
      g.fillStyle = r() > 0.5 ? grund[3] : grund[2];
      g.globalAlpha = 0.18 + r() * 0.24;
      g.fillRect(Math.floor(r() * w / 3) * 3, Math.floor(r() * h / 3) * 3, 3, 3);
    }
    g.globalAlpha = 1;

    // 2. Weit verzweigte Wurzeladern über den ganzen Boden
    for (var root = 0; root < 72; root++) {
      var rx = r() * w, ry = 60 + r() * (h - 120);
      var len = 90 + r() * 280, ang = r() * Math.PI * 2;
      g.strokeStyle = root % 3 ? wurzel : wurzelHell;
      g.globalAlpha = 0.28 + r() * 0.32;
      g.lineWidth = 3 + r() * 7;
      g.lineCap = "round";
      g.beginPath(); g.moveTo(rx, ry);
      var cx2 = rx, cy2 = ry;
      for (var s2 = 0; s2 < 5; s2++) {
        ang += (r() - 0.5) * 0.9;
        cx2 += Math.cos(ang) * len / 5; cy2 += Math.sin(ang) * len / 5;
        g.lineTo(cx2, cy2);
        if (s2 === 2) {
          g.stroke();
          g.lineWidth = Math.max(2, g.lineWidth * 0.5);
          g.beginPath();
          g.moveTo(cx2, cy2);
          g.lineTo(cx2 + Math.cos(ang + 1.1) * 34, cy2 + Math.sin(ang + 1.1) * 34);
          g.stroke();
          g.beginPath(); g.moveTo(cx2, cy2);
          g.lineWidth = 3 + r() * 3;
        }
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    // Leuchtende Flechtennester
    for (var fl = 0; fl < 34; fl++) {
      var fx = 50 + r() * (w - 100), fy = 70 + r() * (h - 140);
      if (abstandLinie(punkte, fx, fy) < 80) continue;
      var fgl = g.createRadialGradient(fx, fy, 2, fx, fy, 46);
      fgl.addColorStop(0, mitAlphaG(pilz, 0.2));
      fgl.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = fgl; g.beginPath(); g.arc(fx, fy, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = pilz; g.globalAlpha = 0.5;
      g.fillRect(Math.round(fx - 8), Math.round(fy - 2), 6, 3); g.fillRect(Math.round(fx + 3), Math.round(fy + 2), 5, 3); g.fillRect(Math.round(fx - 1), Math.round(fy - 6), 3, 3);
      g.globalAlpha = 1;
    }

    // 3. Wurzelstämme und Steinsäulen vor dem Weg
    var hohe = (welt.objekte || []).filter(function (o) { return o.art === "baum" || o.art === "saeule"; }).slice();
    hohe.sort(function (a, b) { return a.y - b.y; });
    hohe.forEach(function (o) {
      if (o.art === "baum") zeichneWurzelSaeule(g, o, stil, wurzel, wurzelHell, glut);
      else zeichneThronSaeule(g, o, stil, stein, wurzel, glut);
    });

    // 4. Weg: Wurzelkanten, helle Fläche, Steinplatten, glühende Runen
    wegZeichnen(g, punkte, 120, maedchen ? "rgba(120,80,105,.3)" : buben ? "rgba(3,3,4,.75)" : "rgba(8,6,5,.55)");
    wegZeichnen(g, punkte, 100, wurzel);
    wegZeichnen(g, punkte, 86, wegFlaeche);
    wegZeichnen(g, punkte, 44, wegKern);
    // Steinplatten quer zum Weg
    streueAufWeg(punkte, r, 150, function (px, py, nx, ny, tx, ty) {
      if (r() < 0.55) {
        g.strokeStyle = wurzel; g.globalAlpha = 0.42; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px - nx * 36, py - ny * 36); g.lineTo(px + nx * 36, py + ny * 36); g.stroke();
        g.strokeStyle = stein[1]; g.globalAlpha = 0.3;
        g.beginPath(); g.moveTo(px - nx * 30 - 3, py - ny * 30 - 2); g.lineTo(px + nx * 30 - 3, py + ny * 30 - 2); g.stroke();
        g.globalAlpha = 1;
      }
    });
    streueAufWeg(punkte, r, 110, function (px, py, nx, ny) {
      var off = (r() - 0.5) * 66;
      g.fillStyle = r() > 0.5 ? stein[1] : grund[3];
      g.globalAlpha = 0.4 + r() * 0.25;
      g.fillRect(Math.round(px + nx * off), Math.round(py + ny * off), 3 + Math.floor(r() * 4), 2);
      g.globalAlpha = 1;
    });
    // Glühende Runenstriche in der Wegmitte
    for (var lr = 0; lr < 78; lr++) {
      var qr = wegPunktG(punkte, (lr + 0.5) / 78 * wegLaengeG(punkte));
      g.save();
      g.translate(qr.x, qr.y);
      g.rotate(Math.atan2(qr.ty, qr.tx));
      g.fillStyle = glut; g.globalAlpha = 0.55 + (lr % 3) * 0.12;
      g.fillRect(-8, -2, 16, 4);
      g.fillStyle = "#fff3cf"; g.globalAlpha = 0.6;
      g.fillRect(-3, -1, 6, 2);
      g.restore();
    }
    g.globalAlpha = 1;
    // Wurzelranken greifen an den Wegrand
    streueAufWeg(punkte, r, 95, function (px, py, nx, ny, tx, ty) {
      var seite = r() < 0.5 ? -1 : 1;
      var ox = px + nx * 60 * seite, oy = py + ny * 60 * seite;
      g.strokeStyle = r() > 0.5 ? wurzel : wurzelHell; g.globalAlpha = 0.55; g.lineWidth = 3; g.lineCap = "round";
      g.beginPath();
      g.moveTo(ox + nx * 20 * seite, oy + ny * 20 * seite);
      g.quadraticCurveTo(ox - tx * 8, oy - ty * 8, ox - nx * 12 * seite, oy - ny * 12 * seite);
      g.stroke();
      g.globalAlpha = 1;
    });

    // 5. Moosige Steine (Hindernisse)
    (welt.objekte || []).filter(function (o) { return o.art === "stein"; }).sort(function (a, b) { return a.y - b.y; }).forEach(function (o) {
      zeichneThronStein(g, o, stil, stein, wurzel);
    });

    // 6. Leuchtpilze, Farne, Wurzelknoten und Sporenpflanzen
    for (var u = 0; u < 380; u++) {
      var ux = 44 + r() * (w - 88), uy = 60 + r() * (h - 110);
      var abw = abstandLinie(punkte, ux, uy);
      if (abw < 62) continue;
      if (Math.hypot((ux - lager.x) / 290, (uy - lager.y) / 210) < 1) continue;
      if (Math.hypot((ux - arena.x) / 250, (uy - arena.y) / 330) < 1) continue;
      var art = r();
      if (art < 0.34) {
        // Leuchtpilzgruppe
        var mx = ux + (r() - 0.5) * 18, my = uy + (r() - 0.5) * 12;
        var gg2 = g.createRadialGradient(mx, my - 8, 1, mx, my - 8, 28);
        gg2.addColorStop(0, mitAlphaG(pilz, 0.36)); gg2.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gg2; g.beginPath(); g.arc(mx, my - 8, 28, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#f0e3ca"; g.fillRect(Math.round(mx - 1), Math.round(my - 9), 3, 11);
        g.fillStyle = r() > 0.4 ? pilz : glut; g.fillRect(Math.round(mx - 6), Math.round(my - 14), 13, 6);
        g.fillStyle = pilzHell; g.fillRect(Math.round(mx - 3), Math.round(my - 13), 4, 2);
        g.fillStyle = "#f0e3ca"; g.fillRect(Math.round(mx + 8), Math.round(my - 4), 2, 6);
        g.fillStyle = pilz; g.fillRect(Math.round(mx + 5), Math.round(my - 7), 8, 4);
      } else if (art < 0.5) {
        zeichneFarn(g, ux, uy, 11 + r() * 10, weltFarben(stil));
      } else if (art < 0.66) {
        g.strokeStyle = r() > 0.5 ? wurzel : wurzelHell; g.globalAlpha = 0.5; g.lineWidth = 2 + r() * 2;
        g.beginPath(); g.moveTo(ux - 16, uy); g.quadraticCurveTo(ux, uy - 8 - r() * 8, ux + 16, uy + 2); g.stroke();
        g.globalAlpha = 1;
      } else if (art < 0.82) {
        g.fillStyle = stein[r() > 0.5 ? 0 : 2];
        g.beginPath(); g.ellipse(ux, uy, 6 + r() * 6, 4 + r() * 4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = pilz; g.globalAlpha = 0.5; g.fillRect(Math.round(ux - 3), Math.round(uy - 3), 5, 2); g.globalAlpha = 1;
      } else {
        g.fillStyle = glut; g.globalAlpha = 0.26 + r() * 0.2;
        g.fillRect(Math.round(ux), Math.round(uy), 2, 2); g.fillRect(Math.round(ux + 11), Math.round(uy - 7), 2, 2);
        g.globalAlpha = 1;
      }
    }

    // 7. Abschnittsmarken
    (welt.abschnitte || []).forEach(function (a, ai) {
      if (ai > 0) thronMarke(g, welt, stil, wurzel, wurzelHell, glut, pilzHell, a, ai);
    });

    // 8. Arena mit Wurzelring und Thron
    var arx = 228, ary = 318;
    g.fillStyle = "rgba(0,0,0,.36)";
    g.beginPath(); g.ellipse(arena.x + 10, arena.y + 12, arx + 10, ary + 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#e8c8d8" : buben ? "#171317" : "#2e2419";
    g.beginPath(); g.ellipse(arena.x, arena.y, arx, ary, 0, 0, Math.PI * 2); g.fill();
    var ag = g.createRadialGradient(arena.x - 30, arena.y - 40, 20, arena.x, arena.y, ary);
    ag.addColorStop(0, maedchen ? "#fff0f6" : buben ? "#33262c" : "#5a4630");
    ag.addColorStop(0.62, maedchen ? "#efd2e0" : buben ? "#221a1e" : "#3d2f21");
    ag.addColorStop(1, maedchen ? "#d9b4c8" : buben ? "#120e11" : "#281f16");
    g.fillStyle = ag;
    g.beginPath(); g.ellipse(arena.x, arena.y, arx, ary, 0, 0, Math.PI * 2); g.fill();
    for (var ring = 0; ring < 5; ring++) {
      g.strokeStyle = ring % 2 ? wurzel : wurzelHell;
      g.globalAlpha = 0.56 - ring * 0.08;
      g.lineWidth = 11 - ring * 2;
      g.beginPath();
      g.ellipse(arena.x, arena.y, arx * (0.97 - ring * 0.13), ary * (0.97 - ring * 0.13), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (var rune = 0; rune < 12; rune++) {
      var ra2 = rune / 12 * Math.PI * 2;
      g.save();
      g.translate(arena.x + Math.cos(ra2) * arx * 0.72, arena.y + Math.sin(ra2) * ary * 0.72);
      g.rotate(ra2 + Math.PI / 2);
      g.fillStyle = glut; g.globalAlpha = 0.65 + Math.sin(rune) * 0.2;
      g.fillRect(-3, -9, 6, 18);
      g.fillStyle = "#fff3cf"; g.globalAlpha = 0.7;
      g.fillRect(-1, -5, 2, 10);
      g.restore();
    }
    g.globalAlpha = 1;
    // Wurzelthron am östlichen Arenarand (frei vom Tor)
    var tx = arena.x + 86, ty = arena.y - 16;
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath(); g.ellipse(tx + 6, ty + 8, 58, 18, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = wurzel; g.lineWidth = 12; g.lineCap = "round";
    g.beginPath(); g.moveTo(tx - 44, ty); g.quadraticCurveTo(tx - 58, ty - 80, tx - 30, ty - 132); g.stroke();
    g.beginPath(); g.moveTo(tx + 44, ty); g.quadraticCurveTo(tx + 58, ty - 80, tx + 30, ty - 132); g.stroke();
    g.beginPath(); g.moveTo(tx - 44, ty - 128); g.quadraticCurveTo(tx, ty - 170, tx + 44, ty - 128); g.stroke();
    g.strokeStyle = wurzelHell; g.lineWidth = 4;
    g.beginPath(); g.moveTo(tx - 40, ty - 8); g.quadraticCurveTo(tx - 52, ty - 80, tx - 28, ty - 126); g.stroke();
    g.beginPath(); g.moveTo(tx + 40, ty - 8); g.quadraticCurveTo(tx + 52, ty - 80, tx + 28, ty - 126); g.stroke();
    g.fillStyle = wurzel; g.fillRect(Math.round(tx - 46), Math.round(ty - 42), 92, 30);
    g.fillStyle = wurzelHell; g.fillRect(Math.round(tx - 44), Math.round(ty - 40), 14, 26);
    g.fillStyle = glut; g.globalAlpha = 0.9; g.fillRect(Math.round(tx - 5), Math.round(ty - 100), 10, 10);
    g.fillStyle = "#fff3cf"; g.fillRect(Math.round(tx - 3), Math.round(ty - 98), 4, 4);
    g.globalAlpha = 1;
    // leuchtende Pilze an den Thronstützen
    g.fillStyle = pilz; g.fillRect(Math.round(tx - 52), Math.round(ty - 82), 10, 6); g.fillRect(Math.round(tx + 44), Math.round(ty - 70), 10, 6);
    g.fillStyle = pilzHell; g.fillRect(Math.round(tx - 49), Math.round(ty - 81), 4, 2); g.fillRect(Math.round(tx + 47), Math.round(ty - 69), 4, 2);

    // 9. Lagerlichtung
    g.fillStyle = maedchen ? "#f3d5e3" : buben ? "#121013" : "#332a1e";
    g.beginPath(); g.ellipse(lager.x, lager.y, 214, 164, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#fbe9f1" : buben ? "#191619" : "#413526";
    g.beginPath(); g.ellipse(lager.x, lager.y, 168, 122, 0, 0, Math.PI * 2); g.fill();
    // Zelt
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#452329" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 122, lager.y + 52); g.lineTo(lager.x - 48, lager.y - 90); g.lineTo(lager.x + 30, lager.y + 52); g.closePath(); g.fill();
    g.fillStyle = maedchen ? "#ffe0ee" : buben ? "#632d34" : "#c98252";
    g.beginPath(); g.moveTo(lager.x - 48, lager.y - 90); g.lineTo(lager.x + 30, lager.y + 52); g.lineTo(lager.x - 48, lager.y + 52); g.closePath(); g.fill();
    g.fillStyle = "#241812";
    g.beginPath(); g.moveTo(lager.x - 62, lager.y + 52); g.lineTo(lager.x - 48, lager.y - 24); g.lineTo(lager.x - 16, lager.y + 52); g.closePath(); g.fill();
    g.fillStyle = wurzel; g.fillRect(lager.x - 52, lager.y - 112, 6, 28);
    g.fillStyle = glut; g.beginPath(); g.moveTo(lager.x - 46, lager.y - 110); g.lineTo(lager.x - 12, lager.y - 102); g.lineTo(lager.x - 46, lager.y - 86); g.closePath(); g.fill();
    // Feuerstelle
    g.fillStyle = "rgba(0,0,0,.25)";
    g.beginPath(); g.ellipse(lager.x, lager.y + 26, 56, 21, 0, 0, Math.PI * 2); g.fill();
    for (var f2 = 0; f2 < 14; f2++) {
      var fa2 = f2 / 14 * Math.PI * 2;
      g.fillStyle = maedchen ? "#b795a6" : buben ? "#2f2a2c" : "#5d4c3b";
      g.fillRect(Math.round(lager.x + Math.cos(fa2) * 48 - 5), Math.round(lager.y + 25 + Math.sin(fa2) * 17 - 5), 10, 9);
      g.fillStyle = wurzelHell; g.globalAlpha = 0.35;
      g.fillRect(Math.round(lager.x + Math.cos(fa2) * 48 - 3), Math.round(lager.y + 25 + Math.sin(fa2) * 17 - 4), 5, 3);
      g.globalAlpha = 1;
    }
    // Kisten, Pilzvorrat und Laternenpfosten
    g.fillStyle = buben ? "#252321" : "#6b4a2e"; g.fillRect(lager.x + 78, lager.y + 50, 32, 26); g.fillRect(lager.x + 118, lager.y + 62, 24, 18);
    g.fillStyle = buben ? "#3a3632" : "#a47745"; g.fillRect(lager.x + 80, lager.y + 53, 28, 4); g.fillRect(lager.x + 120, lager.y + 64, 20, 3);
    g.fillStyle = pilz; g.fillRect(lager.x + 80, lager.y + 69, 8, 5); g.fillRect(lager.x + 92, lager.y + 69, 7, 5);
    g.fillStyle = wurzel; g.fillRect(lager.x + 186, lager.y - 56, 7, 110);
    g.fillStyle = stein[2]; g.fillRect(lager.x + 180, lager.y - 66, 19, 12);
    g.fillStyle = glut; g.fillRect(lager.x + 183, lager.y - 70, 13, 8);
    g.fillStyle = pilzHell; g.fillRect(lager.x + 186, lager.y - 69, 5, 3);
    // Schild
    g.fillStyle = maedchen ? "#fff1f7" : buben ? "#292c31" : "#d8b67a";
    g.fillRect(lager.x + 222, lager.y - 152, 92, 36);
    g.fillStyle = buben ? "#e0242f" : "#61462f";
    g.font = "bold 15px Atkinson Hyperlegible, sans-serif"; g.textAlign = "center";
    g.fillText("LAGER", lager.x + 268, lager.y - 128);

    // 10. Schwebende Glut, Sporen und Rahmen
    for (var sp = 0; sp < 240; sp++) {
      g.fillStyle = sp % 3 === 0 ? pilz : glut;
      g.globalAlpha = 0.1 + r() * 0.3;
      g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2 + Math.floor(r() * 2), 2 + Math.floor(r() * 2));
    }
    g.globalAlpha = 1;
    // Wurzelrahmen am Weltrand
    for (var fr = 0; fr < 80; fr++) {
      var seite2 = fr % 4, fx2, fy2;
      if (seite2 === 0) { fx2 = r() * w; fy2 = 12 + r() * 16; }
      else if (seite2 === 1) { fx2 = r() * w; fy2 = h - 14 - r() * 16; }
      else if (seite2 === 2) { fx2 = 12 + r() * 16; fy2 = r() * h; }
      else { fx2 = w - 14 - r() * 16; fy2 = r() * h; }
      g.strokeStyle = fr % 3 ? wurzel : wurzelHell; g.globalAlpha = 0.55 + r() * 0.25; g.lineWidth = 3 + r() * 4; g.lineCap = "round";
      g.beginPath(); g.moveTo(fx2, fy2); g.quadraticCurveTo(fx2 + (r() - 0.5) * 36, fy2 + (r() - 0.5) * 30, fx2 + (r() - 0.5) * 60, fy2 + (r() - 0.5) * 44); g.stroke();
      g.globalAlpha = 1;
    }
    g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 26; g.strokeRect(13, 13, w - 26, h - 26);
    g.strokeStyle = mitAlphaG(glut, 0.16); g.lineWidth = 2; g.strokeRect(27, 27, w - 54, h - 54);
    merkeHintergrund(key, c);
    return c;
  }

  /* ------------------------------------------------------- Gebiete 3 bis 5 */

  /* Höhle: dunkler Fels, leuchtende Adern und Kristallgruppen. */
  function baeueKristall(welt, stil) {
    var key = "kristall|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon(welt.seed ^ 0x2b7e);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var grund = maedchen ? ["#2a1b33", "#33213d", "#3c2747", "#241730"]
      : buben ? ["#070c12", "#0a1119", "#0d1620", "#05090e"]
      : ["#141b26", "#182130", "#1d2839", "#101620"];
    var stein = maedchen ? ["#4a3357", "#5d4269", "#3a2745"]
      : buben ? ["#1b2733", "#243444", "#121b24"]
      : ["#2c3a4c", "#38495e", "#202b39"];
    var glanz = maedchen ? "#ff9ed8" : buben ? "#6dfcff" : "#7fe3ff";
    var glanzHell = maedchen ? "#ffd6f0" : buben ? "#c8ff5a" : "#c8f6ff";
    g.imageSmoothingEnabled = false;
    g.fillStyle = grund[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 30) {
      for (var x = 0; x < w; x += 30) {
        var q = r();
        if (q > 0.45) { g.fillStyle = grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 30, 30); }
      }
    }
    for (var i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? grund[3] : grund[2];
      g.globalAlpha = 0.2 + r() * 0.3;
      g.fillRect(Math.floor(r() * w / 4) * 4, Math.floor(r() * h / 4) * 4, 4, 4);
    }
    g.globalAlpha = 1;

    // Leuchtende Adern: Orientierung in der Dunkelheit.
    for (var ad = 0; ad < 54; ad++) {
      var ax = 60 + r() * (w - 120), ay = 80 + r() * (h - 160);
      var len = 60 + r() * 180, ang = r() * Math.PI * 2;
      g.strokeStyle = ad % 3 ? glanz : glanzHell;
      g.globalAlpha = 0.28 + r() * 0.32;
      g.lineWidth = 2 + r() * 2;
      g.beginPath(); g.moveTo(ax, ay);
      var px = ax, py = ay;
      for (var s2 = 0; s2 < 4; s2++) {
        ang += (r() - 0.5) * 1.1;
        px += Math.cos(ang) * len / 4; py += Math.sin(ang) * len / 4;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    var punkte = welt.wegPunkte || [[120, 900], [w * 0.45, 860], [w - 160, 850]];
    wegZeichnen(g, punkte, 96, stein[1]);
    wegZeichnen(g, punkte, 70, stein[0]);
    wegZeichnen(g, punkte, 26, stein[2]);
    g.globalAlpha = 0.35;
    wegZeichnen(g, punkte, 6, glanz);
    g.globalAlpha = 1;

    // Splitter am Wegrand
    for (var sp = 0; sp < 120; sp++) {
      var si = 1 + Math.floor(r() * (punkte.length - 1));
      var sx = punkte[si - 1][0] + r() * (punkte[si][0] - punkte[si - 1][0]);
      var sy = punkte[si - 1][1] + r() * (punkte[si][1] - punkte[si - 1][1]);
      g.fillStyle = r() > 0.55 ? glanz : stein[0];
      g.globalAlpha = 0.5 + r() * 0.4;
      g.fillRect(sx + (r() - 0.5) * 110, sy + (r() - 0.5) * 110, 3 + r() * 3, 4 + r() * 5);
      g.globalAlpha = 1;
    }

    // Lager: Felssockel mit Feuerstelle.
    var lager = welt.lager;
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 225, 165, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = grund[1];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 198, 140, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#3b2b33" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 118, lager.y + 62); g.lineTo(lager.x - 38, lager.y - 92); g.lineTo(lager.x + 42, lager.y + 62); g.closePath(); g.fill();
    g.fillStyle = "#241a22";
    g.beginPath(); g.moveTo(lager.x - 46, lager.y + 62); g.lineTo(lager.x - 38, lager.y - 24); g.lineTo(lager.x - 4, lager.y + 62); g.closePath(); g.fill();
    g.fillStyle = stein[0];
    g.beginPath(); g.ellipse(lager.x + 12, lager.y + 48, 54, 18, 0, 0, Math.PI * 2); g.fill();
    for (var fs = 0; fs < 12; fs++) {
      var fa = fs / 12 * Math.PI * 2;
      g.fillStyle = stein[fs % 3];
      g.fillRect(lager.x + 12 + Math.cos(fa) * 48 - 5, lager.y + 46 + Math.sin(fa) * 16 - 5, 10, 9);
    }

    // Hindernisse: Felsnadeln, Kristallgruppen, Findlinge.
    (welt.objekte || []).forEach(function (o) {
      if (o.art === "baum") {
        var hh = o.r * 3.4;
        g.fillStyle = "#00000077";
        g.beginPath(); g.ellipse(o.x + 7, o.y + 4, o.r * 0.9, o.r * 0.26, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = stein[2];
        g.beginPath();
        g.moveTo(o.x - o.r * 0.62, o.y);
        g.lineTo(o.x - o.r * 0.14, o.y - hh);
        g.lineTo(o.x + o.r * 0.2, o.y - hh * 0.72);
        g.lineTo(o.x + o.r * 0.58, o.y);
        g.closePath(); g.fill();
        g.fillStyle = stein[1];
        g.beginPath();
        g.moveTo(o.x - o.r * 0.62, o.y);
        g.lineTo(o.x - o.r * 0.14, o.y - hh);
        g.lineTo(o.x - o.r * 0.02, o.y - hh * 0.28);
        g.lineTo(o.x - o.r * 0.2, o.y);
        g.closePath(); g.fill();
        g.fillStyle = glanz; g.globalAlpha = 0.5;
        g.fillRect(o.x + o.r * 0.02, o.y - hh * 0.6, 3, hh * 0.34);
        g.globalAlpha = 1;
      } else if (o.art === "kristall") {
        var gl = g.createRadialGradient(o.x, o.y - o.r * 0.8, 2, o.x, o.y - o.r * 0.8, o.r * 2.4);
        gl.addColorStop(0, glanzHell); gl.addColorStop(0.5, glanz); gl.addColorStop(1, "rgba(0,0,0,0)");
        g.globalAlpha = 0.28; g.fillStyle = gl;
        g.beginPath(); g.arc(o.x, o.y - o.r * 0.8, o.r * 2.4, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        var shards = [[-0.55, 1.5, 0.26], [0, 2.2, 0.34], [0.55, 1.7, 0.26]];
        shards.forEach(function (sh) {
          g.fillStyle = stein[2];
          g.beginPath();
          g.moveTo(o.x + sh[0] * o.r - o.r * sh[2], o.y);
          g.lineTo(o.x + sh[0] * o.r, o.y - o.r * sh[1]);
          g.lineTo(o.x + sh[0] * o.r + o.r * sh[2], o.y);
          g.closePath(); g.fill();
          g.fillStyle = glanz;
          g.beginPath();
          g.moveTo(o.x + sh[0] * o.r - o.r * sh[2] * 0.5, o.y - 2);
          g.lineTo(o.x + sh[0] * o.r, o.y - o.r * sh[1] * 0.94);
          g.lineTo(o.x + sh[0] * o.r + o.r * sh[2] * 0.1, o.y - 2);
          g.closePath(); g.fill();
          g.fillStyle = glanzHell;
          g.fillRect(o.x + sh[0] * o.r - 1, o.y - o.r * sh[1] * 0.7, 2, o.r * sh[1] * 0.5);
        });
      } else {
        g.fillStyle = stein[2];
        g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.2, o.r, o.r * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = stein[0];
        g.beginPath(); g.ellipse(o.x - o.r * 0.18, o.y - o.r * 0.42, o.r * 0.62, o.r * 0.42, 0, 0, Math.PI * 2); g.fill();
      }
    });

    // Arena: große Halle mit Kristallkreis.
    var arena = welt.arena;
    var ar = { b: 360, h: 240 };
    g.fillStyle = maedchen ? "#3a2444" : buben ? "#0b141c" : "#1b2635";
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b, ar.h, 0, 0, Math.PI * 2); g.fill();
    // Weiches Licht aus der Mitte, damit die Halle nicht flach wirkt.
    var halle = g.createRadialGradient(arena.x, arena.y, 24, arena.x, arena.y, ar.b);
    halle.addColorStop(0, maedchen ? "#5a3a68" : buben ? "#122430" : "#2b3c52");
    halle.addColorStop(0.68, maedchen ? "#412a4c" : buben ? "#0d1822" : "#1f2c3d");
    halle.addColorStop(1, maedchen ? "#2c1a34" : buben ? "#070d13" : "#141d29");
    g.fillStyle = halle;
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b - 4, ar.h - 4, 0, 0, Math.PI * 2); g.fill();

    // Bodenplatten: Fugen als Ringe und Speichen.
    g.strokeStyle = stein[2]; g.globalAlpha = 0.4; g.lineWidth = 2;
    for (var fuge = 1; fuge <= 3; fuge++) {
      g.beginPath(); g.ellipse(arena.x, arena.y, ar.b * fuge / 4, ar.h * fuge / 4, 0, 0, Math.PI * 2); g.stroke();
    }
    for (var speiche = 0; speiche < 12; speiche++) {
      var spw = speiche / 12 * Math.PI * 2 + 0.13;
      g.beginPath();
      g.moveTo(arena.x + Math.cos(spw) * ar.b * 0.18, arena.y + Math.sin(spw) * ar.h * 0.18);
      g.lineTo(arena.x + Math.cos(spw) * ar.b * 0.96, arena.y + Math.sin(spw) * ar.h * 0.96);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Risse mit Glanz, vom Rand zur Mitte.
    for (var riss = 0; riss < 9; riss++) {
      var rw = riss / 9 * Math.PI * 2 + r() * 0.3;
      var rr0 = ar.b * (0.35 + r() * 0.2);
      g.strokeStyle = glanz; g.globalAlpha = 0.22 + r() * 0.2; g.lineWidth = 1 + r() * 2;
      g.beginPath();
      var cx3 = arena.x + Math.cos(rw) * rr0, cy3 = arena.y + Math.sin(rw) * rr0 * 0.66;
      g.moveTo(cx3, cy3);
      for (var rs2 = 0; rs2 < 3; rs2++) {
        cx3 += Math.cos(rw + (r() - 0.5) * 0.5) * 34;
        cy3 += Math.sin(rw + (r() - 0.5) * 0.5) * 22;
        g.lineTo(cx3, cy3);
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    // Ringe aus poliertem Kristall.
    for (var ring = 0; ring < 3; ring++) {
      g.strokeStyle = ring % 2 ? glanz : glanzHell;
      g.globalAlpha = 0.5 - ring * 0.12;
      g.lineWidth = 8 - ring * 2;
      g.beginPath();
      g.ellipse(arena.x, arena.y, ar.b * (0.94 - ring * 0.16), ar.h * (0.94 - ring * 0.16), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Kristallstelen am Rand: unterschiedlich hoch, teils gebrochen.
    for (var ru = 0; ru < 14; ru++) {
      var ra = ru / 14 * Math.PI * 2 + 0.1;
      var rx2 = arena.x + Math.cos(ra) * ar.b * 0.86;
      var ry2 = arena.y + Math.sin(ra) * ar.h * 0.86;
      var hoch = 26 + (ru % 4) * 12 + (ru === 3 || ru === 9 ? -14 : 0);
      g.fillStyle = stein[2];
      g.beginPath();
      g.moveTo(rx2 - 9, ry2); g.lineTo(rx2 - 3, ry2 - hoch); g.lineTo(rx2 + 4, ry2 - hoch * 0.82); g.lineTo(rx2 + 9, ry2);
      g.closePath(); g.fill();
      g.fillStyle = glanz; g.globalAlpha = 0.75;
      g.fillRect(rx2 - 2, ry2 - hoch + 4, 3, hoch * 0.6);
      g.globalAlpha = 1;
      if (ru % 3 === 0) {
        var lh = g.createRadialGradient(rx2, ry2 - hoch * 0.5, 2, rx2, ry2 - hoch * 0.5, 34);
        lh.addColorStop(0, glanzHell); lh.addColorStop(1, "rgba(0,0,0,0)");
        g.globalAlpha = 0.22; g.fillStyle = lh;
        g.beginPath(); g.arc(rx2, ry2 - hoch * 0.5, 34, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
      }
    }

    // Zwei gebrochene Kristallpfeiler am Westrand (nur Optik).
    [-1, 1].forEach(function (seite) {
      var bx = arena.x - ar.b * 0.92, by = arena.y + seite * 54;
      g.fillStyle = stein[2];
      g.fillRect(bx - 12, by - 96, 24, 96);
      g.fillStyle = stein[1];
      g.fillRect(bx - 12, by - 96, 8, 96);
      g.fillStyle = glanz; g.globalAlpha = 0.5;
      g.fillRect(bx - 2, by - 88, 3, 70);
      g.globalAlpha = 1;
      g.fillStyle = stein[2];
      g.beginPath(); g.moveTo(bx - 12, by - 96); g.lineTo(bx + 6, by - 128); g.lineTo(bx + 12, by - 96); g.closePath(); g.fill();
    });

    // Geröll außen, Splitter innen.
    for (var ge = 0; ge < 26; ge++) {
      var ga = r() * Math.PI * 2, gd = 1 + r() * 0.12;
      var gx2 = arena.x + Math.cos(ga) * ar.b * gd, gy2 = arena.y + Math.sin(ga) * ar.h * gd;
      g.fillStyle = ge % 3 ? stein[2] : stein[0];
      g.beginPath(); g.ellipse(gx2, gy2, 4 + r() * 7, 3 + r() * 4, 0, 0, Math.PI * 2); g.fill();
    }
    for (var spl = 0; spl < 18; spl++) {
      var sa3 = r() * Math.PI * 2, sd = r() * 0.8;
      var sx3 = arena.x + Math.cos(sa3) * ar.b * sd, sy3 = arena.y + Math.sin(sa3) * ar.h * sd;
      g.fillStyle = glanz; g.globalAlpha = 0.5 + r() * 0.3;
      g.fillRect(sx3, sy3, 2 + r() * 3, 2);
    }
    g.globalAlpha = 1;

    // Kristallstaub
    for (var st = 0; st < 260; st++) {
      g.fillStyle = r() > 0.7 ? glanzHell : glanz;
      g.globalAlpha = 0.1 + r() * 0.3;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#00000088"; g.lineWidth = 24;
    g.strokeRect(12, 12, w - 24, h - 24);
    merkeHintergrund(key, c);
    return c;
  }

  /* Ruinen: Moosstein, Wasserbecken mit Spiegelung, Säulen und Plattenwege. */
  function baeueRuinen(welt, stil) {
    var key = "ruinen|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon(welt.seed ^ 0x3d91);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var grund = maedchen ? ["#b9a68f", "#c9b8a0", "#a8957e", "#8f7c68"]
      : buben ? ["#1f2a22", "#26332a", "#2e3d32", "#18211b"]
      : ["#5d6b4e", "#6a7959", "#77875f", "#4b5840"];
    var stein = maedchen ? ["#d9cbb4", "#efe3cd", "#b8a68d"]
      : buben ? ["#3d4a3f", "#51614f", "#2c362d"]
      : ["#8f8f78", "#a9a890", "#6f7060"];
    var wasser = maedchen ? ["#8fd6e8", "#c8f2f8", "#5fb0c8"]
      : buben ? ["#123a3a", "#1f5a55", "#0a2426"]
      : ["#3f8f96", "#78c6c2", "#2b6a70"];
    var moos = maedchen ? "#9ec78a" : buben ? "#3f6a3a" : "#6c9a52";
    g.imageSmoothingEnabled = false;
    g.fillStyle = grund[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 34) {
      for (var x = 0; x < w; x += 34) {
        var q = r();
        if (q > 0.4) { g.fillStyle = grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 34, 34); }
      }
    }
    // Bodenplatten mit Fugen
    g.strokeStyle = grund[3]; g.globalAlpha = 0.35; g.lineWidth = 2;
    for (var gy = 0; gy < h; gy += 96) {
      g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke();
    }
    for (var gx = 0; gx < w; gx += 96) {
      g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, h); g.stroke();
    }
    g.globalAlpha = 1;
    // Moos und Unebenheiten
    for (var i = 0; i < 2200; i++) {
      g.fillStyle = r() > 0.6 ? moos : grund[3];
      g.globalAlpha = 0.16 + r() * 0.3;
      g.fillRect(Math.floor(r() * w / 4) * 4, Math.floor(r() * h / 4) * 4, 4, 4);
    }
    g.globalAlpha = 1;

    var punkte = welt.wegPunkte || [[120, 900], [w * 0.45, 860], [w - 160, 850]];
    wegZeichnen(g, punkte, 96, stein[2]);
    wegZeichnen(g, punkte, 70, stein[0]);
    wegZeichnen(g, punkte, 28, stein[1]);
    // Fugen quer über den Plattenweg
    for (var seg = 1; seg < punkte.length; seg++) {
      var dx = punkte[seg][0] - punkte[seg - 1][0], dy = punkte[seg][1] - punkte[seg - 1][1];
      var l = Math.hypot(dx, dy) || 1;
      var nx = -dy / l, ny = dx / l;
      for (var t = 0; t < 1; t += 0.18) {
        var fx = punkte[seg - 1][0] + dx * t, fy = punkte[seg - 1][1] + dy * t;
        g.strokeStyle = stein[2]; g.globalAlpha = 0.5; g.lineWidth = 2;
        g.beginPath(); g.moveTo(fx - nx * 34, fy - ny * 34); g.lineTo(fx + nx * 34, fy + ny * 34); g.stroke();
      }
    }
    g.globalAlpha = 1;

    // Wasserbecken: Rand, Fläche, Spiegelung. Sie bremsen im Spiel.
    (welt.water || []).forEach(function (b) {
      g.fillStyle = stein[2];
      g.beginPath(); g.ellipse(b.x, b.y, b.rx + 10, b.ry + 8, 0, 0, Math.PI * 2); g.fill();
      var wg = g.createRadialGradient(b.x - b.rx * 0.2, b.y - b.ry * 0.3, 4, b.x, b.y, Math.max(b.rx, b.ry));
      wg.addColorStop(0, wasser[1]); wg.addColorStop(0.6, wasser[0]); wg.addColorStop(1, wasser[2]);
      g.fillStyle = wg;
      g.beginPath(); g.ellipse(b.x, b.y, b.rx, b.ry, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = wasser[1]; g.globalAlpha = 0.55; g.lineWidth = 2;
      g.beginPath(); g.ellipse(b.x, b.y, b.rx * 0.72, b.ry * 0.68, 0, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
      for (var sp2 = 0; sp2 < 5; sp2++) {
        g.fillStyle = "#ffffff"; g.globalAlpha = 0.16 + r() * 0.14;
        g.fillRect(b.x - b.rx * 0.5 + r() * b.rx * 0.7, b.y - b.ry * 0.4 + r() * b.ry * 0.6, 10 + r() * 22, 2);
      }
      g.globalAlpha = 1;
      for (var pl = 0; pl < 4; pl++) {
        var pa = r() * Math.PI * 2;
        var px2 = b.x + Math.cos(pa) * b.rx * 0.9, py2 = b.y + Math.sin(pa) * b.ry * 0.9;
        g.strokeStyle = moos; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px2, py2); g.lineTo(px2 + (r() - 0.5) * 8, py2 - 12 - r() * 12); g.stroke();
      }
    });

    // Lager: Tempelvorplatz
    var lager = welt.lager;
    g.fillStyle = stein[2];
    g.fillRect(lager.x - 210, lager.y - 150, 420, 300);
    g.fillStyle = stein[0];
    g.fillRect(lager.x - 190, lager.y - 132, 380, 268);
    g.strokeStyle = stein[2]; g.globalAlpha = 0.6; g.lineWidth = 3;
    for (var lx = lager.x - 190; lx < lager.x + 190; lx += 76) {
      g.beginPath(); g.moveTo(lx, lager.y - 132); g.lineTo(lx, lager.y + 136); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#3b2b33" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 110, lager.y + 66); g.lineTo(lager.x - 34, lager.y - 84); g.lineTo(lager.x + 44, lager.y + 66); g.closePath(); g.fill();
    g.fillStyle = "#241a22";
    g.beginPath(); g.moveTo(lager.x - 42, lager.y + 66); g.lineTo(lager.x - 34, lager.y - 20); g.lineTo(lager.x - 2, lager.y + 66); g.closePath(); g.fill();
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(lager.x + 16, lager.y + 52, 52, 18, 0, 0, Math.PI * 2); g.fill();

    // Hindernisse: Bäume, Säulen, Steinblöcke.
    (welt.objekte || []).forEach(function (o) {
      if (o.art === "baum") {
        g.fillStyle = "#00000055";
        g.beginPath(); g.ellipse(o.x + 6, o.y + 4, o.r * 0.95, o.r * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = maedchen ? "#6d5c4a" : buben ? "#2a2118" : "#4a3b2a";
        g.fillRect(o.x - o.r * 0.22, o.y - o.r * 1.9, o.r * 0.44, o.r * 1.9);
        g.fillStyle = maedchen ? "#8a7461" : buben ? "#3a2f22" : "#65513a";
        g.fillRect(o.x - o.r * 0.22, o.y - o.r * 1.9, o.r * 0.14, o.r * 1.9);
        g.fillStyle = moos;
        g.beginPath(); g.arc(o.x, o.y - o.r * 2.0, o.r * 0.62, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(o.x - o.r * 0.5, o.y - o.r * 2.2, o.r * 0.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(o.x + o.r * 0.52, o.y - o.r * 2.15, o.r * 0.36, 0, Math.PI * 2); g.fill();
      } else if (o.art === "saeule") {
        var sh2 = o.r * 3.2;
        g.fillStyle = "#00000055";
        g.beginPath(); g.ellipse(o.x + 5, o.y + 3, o.r * 0.9, o.r * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = stein[2];
        g.fillRect(o.x - o.r * 0.7, o.y - 8, o.r * 1.4, 8);
        g.fillRect(o.x - o.r * 0.5, o.y - sh2, o.r, sh2);
        g.fillStyle = stein[0];
        g.fillRect(o.x - o.r * 0.5, o.y - sh2, o.r * 0.36, sh2);
        g.fillStyle = stein[1];
        g.fillRect(o.x - o.r * 0.72, o.y - sh2 - 10, o.r * 1.44, 10);
        g.fillRect(o.x - o.r * 0.72, o.y - sh2 - 14, o.r * 1.44, 4);
        g.strokeStyle = stein[2]; g.lineWidth = 2;
        g.beginPath(); g.moveTo(o.x - o.r * 0.2, o.y - sh2 * 0.7); g.lineTo(o.x + o.r * 0.1, o.y - sh2 * 0.4); g.stroke();
        if (o.r > 20) {
          g.fillStyle = moos; g.globalAlpha = 0.7;
          g.fillRect(o.x - o.r * 0.5, o.y - sh2 * 0.25, o.r * 0.4, 5);
          g.globalAlpha = 1;
        }
      } else {
        g.fillStyle = stein[2];
        g.fillRect(o.x - o.r, o.y - o.r * 0.9, o.r * 2, o.r * 0.9);
        g.fillStyle = stein[0];
        g.fillRect(o.x - o.r, o.y - o.r * 0.9, o.r * 2, o.r * 0.36);
        g.fillStyle = moos; g.globalAlpha = 0.55;
        g.fillRect(o.x - o.r * 0.7, o.y - o.r * 0.95, o.r * 0.6, 4);
        g.globalAlpha = 1;
      }
    });

    // Arena: Tempelplattform mit Stufen und Säulenring.
    var arena = welt.arena;
    var ar = { b: 360, h: 240 };
    // Zwei Stufen außen herum.
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b + 34, ar.h + 26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[0];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b + 18, ar.h + 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[2];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b + 16, ar.h + 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[0];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b, ar.h, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stein[1];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b * 0.74, ar.h * 0.72, 0, 0, Math.PI * 2); g.fill();

    // Plattenfugen: Ringe und Speichen wie ein alter Tempelboden.
    g.strokeStyle = stein[2]; g.globalAlpha = 0.4; g.lineWidth = 2;
    for (var sr = 0; sr < 3; sr++) {
      g.beginPath();
      g.ellipse(arena.x, arena.y, ar.b * (0.9 - sr * 0.1), ar.h * (0.88 - sr * 0.1), 0, 0, Math.PI * 2);
      g.stroke();
    }
    for (var sf = 0; sf < 12; sf++) {
      var fw = sf / 12 * Math.PI * 2 + 0.2;
      g.beginPath();
      g.moveTo(arena.x + Math.cos(fw) * ar.b * 0.2, arena.y + Math.sin(fw) * ar.h * 0.2);
      g.lineTo(arena.x + Math.cos(fw) * ar.b * 0.98, arena.y + Math.sin(fw) * ar.h * 0.98);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Moos in den Fugen und an den Rändern. Eigener Ton, weil das dunkle
    // Gebietsmoos auf der hellen Platte (Buben) kaum zu sehen war.
    var moosHell = maedchen ? "#b6d8a0" : buben ? "#6fae52" : "#8fbf6a";
    for (var mf = 0; mf < 26; mf++) {
      var mw = r() * Math.PI * 2, md = 0.25 + r() * 0.7;
      var mx2 = arena.x + Math.cos(mw) * ar.b * md, my2 = arena.y + Math.sin(mw) * ar.h * md;
      g.fillStyle = moosHell; g.globalAlpha = 0.18 + r() * 0.22;
      g.beginPath(); g.ellipse(mx2, my2, 6 + r() * 12, 3 + r() * 5, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;

    // Säulenring: unterschiedlich hoch, zwei umgestürzt.
    for (var sae = 0; sae < 10; sae++) {
      var aa = sae / 10 * Math.PI * 2;
      var ax2 = arena.x + Math.cos(aa) * ar.b * 0.94;
      var ay2 = arena.y + Math.sin(aa) * ar.h * 0.94;
      var sh = sae === 2 || sae === 7 ? 26 : 48 + (sae % 3) * 12;
      g.fillStyle = stein[2];
      g.fillRect(ax2 - 9, ay2 - sh, 18, sh);
      g.fillStyle = stein[0];
      g.fillRect(ax2 - 9, ay2 - sh, 6, sh);
      g.fillStyle = stein[1];
      g.fillRect(ax2 - 12, ay2 - sh - 6, 24, 8);
      g.fillStyle = moosHell; g.globalAlpha = 0.5;
      g.fillRect(ax2 - 8, ay2 - sh + 4, 7, 5);
      g.globalAlpha = 1;
    }
    // Umgestürzte Säulentrommeln auf der Plattform.
    [[-0.55, 0.42, 0.2], [0.5, -0.35, -0.3], [0.18, 0.62, 0.9]].forEach(function (t) {
      var dx2 = arena.x + ar.b * t[0], dy2 = arena.y + ar.h * t[1];
      g.save(); g.translate(dx2, dy2); g.rotate(t[2]);
      g.fillStyle = stein[2]; g.fillRect(-26, -8, 52, 16);
      g.fillStyle = stein[0]; g.fillRect(-26, -8, 52, 5);
      g.fillStyle = stein[1]; g.fillRect(-26, 3, 52, 5);
      g.fillStyle = moosHell; g.globalAlpha = 0.55; g.fillRect(-18, -7, 16, 4); g.globalAlpha = 1;
      g.restore();
    });

    // Altar mit Stufe und Ranken.
    g.fillStyle = stein[2];
    g.fillRect(arena.x - 44, arena.y - 20, 88, 34);
    g.fillStyle = stein[0];
    g.fillRect(arena.x - 44, arena.y - 20, 88, 8);
    g.fillStyle = stein[1];
    g.fillRect(arena.x - 34, arena.y - 26, 68, 8);
    g.fillStyle = moosHell; g.globalAlpha = 0.7;
    g.fillRect(arena.x - 40, arena.y - 22, 22, 4);
    g.fillRect(arena.x + 8, arena.y + 8, 26, 3);
    g.globalAlpha = 1;
    for (var ranke = 0; ranke < 3; ranke++) {
      g.strokeStyle = moosHell; g.globalAlpha = 0.5; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(arena.x - 40 + ranke * 30, arena.y - 24);
      g.lineTo(arena.x - 34 + ranke * 30, arena.y - 8);
      g.lineTo(arena.x - 38 + ranke * 30, arena.y + 6);
      g.stroke();
    }
    g.globalAlpha = 1;

    // Pfützen in den Fugen und Grasbüschel am Rand.
    for (var pfu = 0; pfu < 5; pfu++) {
      var pw = r() * Math.PI * 2, pd = 0.3 + r() * 0.55;
      var px2 = arena.x + Math.cos(pw) * ar.b * pd, py2 = arena.y + Math.sin(pw) * ar.h * pd;
      g.fillStyle = maedchen ? "#b9d6dc" : buben ? "#2c4a4a" : "#6f9a92";
      g.globalAlpha = 0.45;
      g.beginPath(); g.ellipse(px2, py2, 10 + r() * 14, 5 + r() * 7, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.7; g.fillStyle = "#e8f6ee";
      g.fillRect(px2 - 4, py2 - 1, 6, 1);
      g.globalAlpha = 1;
    }
    for (var gb2 = 0; gb2 < 22; gb2++) {
      var gw = r() * Math.PI * 2, gdd = 0.9 + r() * 0.14;
      var gx3 = arena.x + Math.cos(gw) * ar.b * gdd, gy3 = arena.y + Math.sin(gw) * ar.h * gdd;
      g.strokeStyle = moosHell; g.globalAlpha = 0.6; g.lineWidth = 1;
      g.beginPath(); g.moveTo(gx3, gy3); g.lineTo(gx3 - 2 + r() * 4, gy3 - 5 - r() * 5); g.stroke();
      g.globalAlpha = 1;
    }

    for (var po = 0; po < 200; po++) {
      g.fillStyle = r() > 0.5 ? "#f4e6b8" : moos;
      g.globalAlpha = 0.12 + r() * 0.22;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#00000077"; g.lineWidth = 26;
    g.strokeRect(12, 12, w - 24, h - 24);
    merkeHintergrund(key, c);
    return c;
  }

  /* Klippen: rauer Fels, Gischt, Windstreifen und schmale Grate. */
  function baeueKlippen(welt, stil) {
    var key = "klippen|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon(welt.seed ^ 0x6c2f);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var grund = maedchen ? ["#c9bcc8", "#d7ccd4", "#b7a9b6", "#9c8f9e"]
      : buben ? ["#2b3038", "#333a43", "#3c444e", "#21262c"]
      : ["#6d7360", "#7b816c", "#878e77", "#5a6050"];
    var fels = maedchen ? ["#a89aa8", "#c4b6c2", "#8a7d8c"]
      : buben ? ["#4a525c", "#5f6873", "#343b44"]
      : ["#8a887a", "#a3a08e", "#6d6b5f"];
    var gras = maedchen ? "#a8cf9a" : buben ? "#3f5a3a" : "#7fa85c";
    var gischt = maedchen ? "#fff4fa" : buben ? "#c8e8ff" : "#e8f4f4";
    var sturm = maedchen ? "#ffb8d8" : buben ? "#ff5560" : "#c8d8e0";
    g.imageSmoothingEnabled = false;
    g.fillStyle = grund[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 28) {
      for (var x = 0; x < w; x += 28) {
        var q = r();
        if (q > 0.44) { g.fillStyle = grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 28, 28); }
      }
    }
    for (var i = 0; i < 2400; i++) {
      g.fillStyle = r() > 0.55 ? gras : grund[3];
      g.globalAlpha = 0.14 + r() * 0.26;
      g.fillRect(Math.floor(r() * w / 4) * 4, Math.floor(r() * h / 4) * 4, 4, 4);
    }
    g.globalAlpha = 1;

    // Klippenkanten: dunkle Risse mit Gischt.
    for (var k = 0; k < 22; k++) {
      var kx = 60 + r() * (w - 120), ky = 60 + r() * (h - 120);
      var kl = 120 + r() * 260, ka = r() * Math.PI * 2;
      g.strokeStyle = fels[2]; g.globalAlpha = 0.5; g.lineWidth = 6 + r() * 6;
      g.beginPath(); g.moveTo(kx, ky);
      var qx = kx, qy = ky;
      for (var ks = 0; ks < 4; ks++) {
        ka += (r() - 0.5) * 0.9;
        qx += Math.cos(ka) * kl / 4; qy += Math.sin(ka) * kl / 4;
        g.lineTo(qx, qy);
      }
      g.stroke();
      g.strokeStyle = gischt; g.globalAlpha = 0.22; g.lineWidth = 2;
      g.stroke();
    }
    g.globalAlpha = 1;

    var punkte = welt.wegPunkte || [[120, 820], [w * 0.45, 780], [w - 160, 800]];
    wegZeichnen(g, punkte, 96, fels[2]);
    wegZeichnen(g, punkte, 70, fels[0]);
    wegZeichnen(g, punkte, 28, grund[2]);

    // Grasnarben an den Wegkanten
    for (var gr = 0; gr < 240; gr++) {
      var gi = 1 + Math.floor(r() * (punkte.length - 1));
      var gx2 = punkte[gi - 1][0] + r() * (punkte[gi][0] - punkte[gi - 1][0]);
      var gy2 = punkte[gi - 1][1] + r() * (punkte[gi][1] - punkte[gi - 1][1]);
      var off = 56 + r() * 60;
      g.fillStyle = gras; g.globalAlpha = 0.5 + r() * 0.4;
      g.fillRect(gx2 + (r() - 0.5) * off, gy2 + (r() - 0.5) * off, 3, 5 + r() * 5);
      g.globalAlpha = 1;
    }

    // Windfelder: Streifen in Richtung des Windes.
    (welt.wind || []).forEach(function (bz) {
      for (var st = 0; st < 26; st++) {
        var sx = bz.x + (r() - 0.5) * bz.rx * 2;
        var sy = bz.y + (r() - 0.5) * bz.ry * 2;
        var ln = 26 + r() * 60;
        g.strokeStyle = sturm; g.globalAlpha = 0.1 + r() * 0.16; g.lineWidth = 1 + r();
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + bz.dx * ln / 60, sy + bz.dy * ln / 60); g.stroke();
      }
      g.globalAlpha = 1;
    });

    // Gischt am Weltrand
    for (var ed = 0; ed < 5; ed++) {
      g.strokeStyle = gischt; g.globalAlpha = 0.18 + r() * 0.1; g.lineWidth = 3 + r() * 4;
      g.beginPath();
      for (var ex = 0; ex <= w; ex += 40) {
        var ey = 20 + ed * 12 + Math.sin(ex / 90 + ed) * 6;
        if (ex === 0) g.moveTo(ex, ey); else g.lineTo(ex, ey);
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    // Lager: windgeschützte Mulde
    var lager = welt.lager;
    g.fillStyle = fels[2];
    g.beginPath(); g.ellipse(lager.x, lager.y + 12, 230, 168, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = grund[1];
    g.beginPath(); g.ellipse(lager.x, lager.y + 12, 204, 144, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = maedchen ? "#f6c3d8" : buben ? "#3b2b33" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 116, lager.y + 62); g.lineTo(lager.x - 36, lager.y - 92); g.lineTo(lager.x + 42, lager.y + 62); g.closePath(); g.fill();
    g.fillStyle = "#241a22";
    g.beginPath(); g.moveTo(lager.x - 44, lager.y + 62); g.lineTo(lager.x - 36, lager.y - 24); g.lineTo(lager.x - 2, lager.y + 62); g.closePath(); g.fill();
    g.fillStyle = fels[0];
    g.beginPath(); g.ellipse(lager.x + 14, lager.y + 48, 52, 18, 0, 0, Math.PI * 2); g.fill();

    // Hindernisse: windgebeugte Bäume, Findlinge, Salzkristalle.
    (welt.objekte || []).forEach(function (o) {
      if (o.art === "baum") {
        g.fillStyle = "#00000066";
        g.beginPath(); g.ellipse(o.x + 6, o.y + 4, o.r * 0.95, o.r * 0.28, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = maedchen ? "#6d5c66" : buben ? "#2a2218" : "#4a3b2a";
        g.fillRect(o.x - o.r * 0.2, o.y - o.r * 1.8, o.r * 0.4, o.r * 1.8);
        g.fillStyle = maedchen ? "#8a7480" : buben ? "#3a2f22" : "#65513a";
        g.fillRect(o.x - o.r * 0.2, o.y - o.r * 1.8, o.r * 0.14, o.r * 1.8);
        for (var cb = 0; cb < 4; cb++) {
          g.fillStyle = gras;
          g.beginPath();
          g.ellipse(o.x + o.r * (0.5 + cb * 0.32), o.y - o.r * (1.9 + cb * 0.12), o.r * (0.52 - cb * 0.07), o.r * 0.3, 0.2, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = maedchen ? "#d6b8cc" : buben ? "#4a5a3a" : "#8fb86a";
        g.fillRect(o.x + o.r * 0.3, o.y - o.r * 2.1, o.r * 0.9, 3);
      } else if (o.art === "kristall") {
        g.fillStyle = fels[2];
        g.beginPath(); g.ellipse(o.x, o.y, o.r * 0.9, o.r * 0.5, 0, 0, Math.PI * 2); g.fill();
        for (var cs = 0; cs < 3; cs++) {
          var cx2 = o.x + (cs - 1) * o.r * 0.5;
          g.fillStyle = sturm; g.globalAlpha = 0.85;
          g.beginPath();
          g.moveTo(cx2 - o.r * 0.22, o.y);
          g.lineTo(cx2, o.y - o.r * (1.1 + (cs % 2) * 0.5));
          g.lineTo(cx2 + o.r * 0.22, o.y);
          g.closePath(); g.fill();
          g.globalAlpha = 1;
        }
      } else {
        g.fillStyle = fels[2];
        g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.2, o.r, o.r * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = fels[0];
        g.beginPath(); g.ellipse(o.x - o.r * 0.18, o.y - o.r * 0.42, o.r * 0.6, o.r * 0.4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = gras; g.globalAlpha = 0.5;
        g.fillRect(o.x - o.r * 0.5, o.y - o.r * 0.86, o.r * 0.5, 4);
        g.globalAlpha = 1;
      }
    });

    // Arena: Felsplateau mit Steinkreis.
    var arena = welt.arena;
    var ar = { b: 360, h: 240 };
    g.fillStyle = fels[2];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b + 14, ar.h + 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = fels[0];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b, ar.h, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = grund[1];
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b * 0.76, ar.h * 0.74, 0, 0, Math.PI * 2); g.fill();

    // Felsrisse und Grasnarben auf dem Plateau.
    for (var fr = 0; fr < 10; fr++) {
      var fw2 = r() * Math.PI * 2, fd = r() * 0.8;
      var fx2 = arena.x + Math.cos(fw2) * ar.b * fd, fy2 = arena.y + Math.sin(fw2) * ar.h * fd;
      g.strokeStyle = fels[2]; g.globalAlpha = 0.55; g.lineWidth = 1 + r() * 2;
      g.beginPath(); g.moveTo(fx2, fy2);
      var nx2 = fx2, ny2 = fy2;
      for (var fs2 = 0; fs2 < 3; fs2++) {
        nx2 += (r() - 0.5) * 46; ny2 += (r() - 0.5) * 26;
        g.lineTo(nx2, ny2);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (var gn = 0; gn < 16; gn++) {
      var gw2 = r() * Math.PI * 2, gd2 = 0.2 + r() * 0.7;
      var gx4 = arena.x + Math.cos(gw2) * ar.b * gd2, gy4 = arena.y + Math.sin(gw2) * ar.h * gd2;
      g.fillStyle = gras; g.globalAlpha = 0.22 + r() * 0.2;
      g.beginPath(); g.ellipse(gx4, gy4, 8 + r() * 14, 4 + r() * 6, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;

    // Steinkreis: hohe und niedrige Steine, zwei geneigt.
    for (var st2 = 0; st2 < 14; st2++) {
      var sa2 = st2 / 14 * Math.PI * 2;
      var sx2 = arena.x + Math.cos(sa2) * ar.b * 0.92;
      var sy2 = arena.y + Math.sin(sa2) * ar.h * 0.92;
      var sh2 = 20 + (st2 % 4) * 9;
      g.save(); g.translate(sx2, sy2); g.rotate(st2 === 4 ? 0.18 : st2 === 11 ? -0.14 : 0);
      g.fillStyle = st2 % 2 ? fels[1] : fels[2];
      g.fillRect(-8, -sh2, 16, sh2);
      g.fillStyle = fels[0];
      g.fillRect(-8, -sh2, 5, sh2);
      g.fillStyle = gras; g.globalAlpha = 0.45;
      g.fillRect(-6, -sh2 + 3, 6, 4);
      g.globalAlpha = 1;
      g.restore();
    }

    // Findlinge, Treibholz und Pfützen.
    [[-0.62, 0.3, 16], [0.55, 0.5, 12], [0.3, -0.55, 14], [-0.25, -0.62, 10]].forEach(function (b3) {
      var bx2 = arena.x + ar.b * b3[0], by2 = arena.y + ar.h * b3[1], br2 = b3[2];
      g.fillStyle = fels[2];
      g.beginPath(); g.ellipse(bx2, by2, br2, br2 * 0.66, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = fels[0];
      g.beginPath(); g.ellipse(bx2 - br2 * 0.2, by2 - br2 * 0.3, br2 * 0.6, br2 * 0.36, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = gras; g.globalAlpha = 0.4;
      g.fillRect(bx2 - br2 * 0.5, by2 - br2 * 0.5, br2 * 0.5, 3);
      g.globalAlpha = 1;
    });
    g.save();
    g.translate(arena.x + ar.b * 0.12, arena.y + ar.h * 0.58);
    g.rotate(-0.22);
    g.fillStyle = maedchen ? "#a98f7c" : buben ? "#2a2420" : "#6b5540";
    g.fillRect(-30, -4, 60, 8);
    g.fillStyle = maedchen ? "#c8ab95" : buben ? "#3a322b" : "#8a7052";
    g.fillRect(-30, -4, 60, 3);
    g.restore();
    for (var pf2 = 0; pf2 < 4; pf2++) {
      var pw2 = r() * Math.PI * 2, pd2 = 0.25 + r() * 0.5;
      var px3 = arena.x + Math.cos(pw2) * ar.b * pd2, py3 = arena.y + Math.sin(pw2) * ar.h * pd2;
      g.fillStyle = maedchen ? "#bcd6da" : buben ? "#27403f" : "#6d938c";
      g.globalAlpha = 0.4;
      g.beginPath(); g.ellipse(px3, py3, 9 + r() * 12, 4 + r() * 6, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.65; g.fillStyle = "#e6f4ee";
      g.fillRect(px3 - 3, py3 - 1, 5, 1);
      g.globalAlpha = 1;
    }

    // Windböen über das Plateau. Eigener Ton: das rote Gebietsrot (Buben)
    // wirkte wie eine Gefahrenlinie, nicht wie Wind.
    var wind = maedchen ? "#ffb8d8" : buben ? "#9fe8ff" : "#c8d8e0";
    for (var wb = 0; wb < 7; wb++) {
      var wy2 = arena.y - ar.h * 0.7 + r() * ar.h * 1.4;
      var wx2 = arena.x - ar.b * 0.8 + r() * ar.b * 0.5;
      g.strokeStyle = wind; g.globalAlpha = 0.18 + r() * 0.18; g.lineWidth = 1 + r();
      g.beginPath();
      g.moveTo(wx2, wy2);
      g.quadraticCurveTo(wx2 + 60, wy2 - 8, wx2 + 120 + r() * 60, wy2 + 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.strokeStyle = wind; g.globalAlpha = 0.34; g.lineWidth = 4;
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b * 0.66, ar.h * 0.64, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;

    // Staub und Böen
    for (var du = 0; du < 240; du++) {
      g.fillStyle = r() > 0.5 ? gischt : sturm;
      g.globalAlpha = 0.1 + r() * 0.24;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#00000088"; g.lineWidth = 26;
    g.strokeRect(12, 12, w - 24, h - 24);
    merkeHintergrund(key, c);
    return c;
  }

  function baeueHintergrund(welt, stil) {
    var gebiet = welt.gebiet || 0;
    if (gebiet === 1) return baeueSchlucht(welt, stil);
    if (gebiet === 2) return baeueThron(welt, stil);
    if (gebiet === 3) return baeueKristall(welt, stil);
    if (gebiet === 4) return baeueRuinen(welt, stil);
    if (gebiet === 5) return baeueKlippen(welt, stil);
    return baeueWald(welt, stil);
  }

  function zeichneBaum(g, x, y, r, stil, f, rnd) {
    var rr = rnd || Math.random;
    // Schatten und Wurzelwerk
    g.fillStyle = f.schatten;
    g.beginPath(); g.ellipse(x + 8, y + 4, r * 0.98, r * 0.3, 0, 0, Math.PI * 2); g.fill();
    // Stamm: dunkle Kontur, Holzfläche, Schattenseite und Lichtkante. Er ist
    // 0,48 * r breit gezeichnet – genau so breit wie die Kollisionsfläche
    // (halbe Breite 0,24 * r). Sichtbarer Stamm und Hindernis sind damit eins.
    g.fillStyle = stil === "buben" ? "#1c1512" : "#3d2a1a";
    g.fillRect(Math.round(x - r * 0.26), Math.round(y - r * 0.99), Math.round(r * 0.52), Math.round(r * 1.05));
    g.fillStyle = f.stamm;
    g.fillRect(Math.round(x - r * 0.24), Math.round(y - r * 0.95), Math.round(r * 0.48), Math.round(r * 1.0));
    // Wurzelansatz in Daumenbreite des Stamms
    g.fillRect(Math.round(x - r * 0.3), Math.round(y - 3), Math.round(r * 0.6), 4);
    g.fillStyle = stil === "buben" ? "#2b201b" : "#553923";
    g.fillRect(Math.round(x - r * 0.24), Math.round(y - r * 0.95), Math.round(r * 0.14), Math.round(r * 1.0));
    g.fillStyle = f.baumL;
    g.globalAlpha = 0.3;
    g.fillRect(Math.round(x + r * 0.12), Math.round(y - r * 0.92), Math.max(1, Math.round(r * 0.07)), Math.round(r * 0.84));
    g.globalAlpha = 1;
    if (stil === "buben") {
      for (var b = 0; b < 3; b++) {
        g.fillStyle = f.stamm;
        g.fillRect(Math.round(x - r * 0.86 + b * r * 0.56), Math.round(y - r * (1.3 + b * 0.13)), Math.round(r * 0.16), Math.round(r * 0.62));
      }
    }
    // Krone aus versetzten Pixelklötzen statt breiter Balken
    var kronen = [
      [-0.78, -1.34, 0.92, 0.58, 0], [-0.05, -1.42, 1.02, 0.66, 1], [0.68, -1.28, 0.84, 0.52, 2],
      [-0.58, -1.82, 0.82, 0.56, 1], [0.18, -1.88, 0.86, 0.58, 0],
      [-0.3, -2.28, 0.78, 0.5, 2], [0.34, -2.2, 0.62, 0.46, 1],
      [-0.02, -2.58, 0.58, 0.38, 0]
    ];
    for (var s2 = 0; s2 < kronen.length; s2++) {
      var k = kronen[s2];
      var bx = Math.round(x + k[0] * r);
      var by = Math.round(y + k[1] * r);
      var bw = Math.round(k[2] * r), bh = Math.round(k[3] * r);
      g.fillStyle = f.baum[2];
      g.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      g.fillStyle = f.baum[k[4]];
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = f.baumL;
      g.globalAlpha = 0.5;
      g.fillRect(bx + 3, by + 3, Math.max(4, bw * 0.42), 4);
      g.fillRect(bx + 3, by + 3, 4, Math.max(4, bh * 0.45));
      g.globalAlpha = 1;
      // einzelne dunkle Blattkanten
      g.fillStyle = f.baum[0];
      g.fillRect(bx + bw - 4, by + bh - 4, 4, 4);
    }
    // kleine Lichtpunkte / Blüten / dürre Zweige
    if (stil === "maedchen") {
      for (var hh2 = 0; hh2 < 7; hh2++) {
        g.fillStyle = hh2 % 2 ? "#ffd4e5" : "#fff0f6";
        var hx = x - r * 0.9 + rr() * r * 1.8;
        var hy = y - r * 1.1 - rr() * r * 1.5;
        g.fillRect(Math.round(hx - 3), Math.round(hy - 2), 3, 3);
        g.fillRect(Math.round(hx + 1), Math.round(hy - 2), 3, 3);
        g.fillRect(Math.round(hx - 2), Math.round(hy + 1), 5, 3);
        g.fillRect(Math.round(hx), Math.round(hy + 4), 2, 2);
      }
    } else if (stil === "buben") {
      for (var sp = 0; sp < 5; sp++) {
        g.fillStyle = "#3a2a27";
        var sx = x - r * 0.75 + rr() * r * 1.4;
        var sy = y - r * 1.2 - rr() * r * 1.05;
        g.fillRect(Math.round(sx), Math.round(sy), 3, 9 + Math.round(rr() * 9));
      }
    } else {
      for (var gl = 0; gl < 3; gl++) {
        g.fillStyle = gl % 2 ? "#a8cf75" : "#d9c477";
        g.fillRect(Math.round(x - r * 0.9 + rr() * r * 1.8), Math.round(y - r * 1.2 - rr() * r * 1.3), 3, 3);
      }
    }
  }

  function zeichneHintergrund(ctx, welt, stil, kamera) {
    var bild = baeueHintergrund(welt, stil);
    // Selbstheilung: Ist das Bild verworfen (transparent), wird es neu
    // aufgebaut. Die Probe kostet höchstens einmal je Sekunde ein Pixel.
    var jetzt = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (!bild || jetzt - letzteHintergrundPruefung > 1000) {
      letzteHintergrundPruefung = jetzt;
      if (!hintergrundGesund(bild)) {
        hintergrundCache = {};
        bild = baeueHintergrund(welt, stil);
      }
    }
    ctx.imageSmoothingEnabled = false;
    // Wird im bereits verschobenen Weltkoordinatensystem gezeichnet. Der
    // Ausschnitt wird an den Weltgrenzen beschnitten; außerhalb bleibt die
    // Hintergrundfarbe der Bühne stehen. Negative Kamerawerte sind damit
    // erlaubt und halten die Spielfigur auch im schmalen Hochformat mittig.
    var sx = Math.max(0, Math.floor(kamera.x));
    var sy = Math.max(0, Math.floor(kamera.y));
    var ex = Math.min(welt.breite, Math.ceil(kamera.x + kamera.b));
    var ey = Math.min(welt.hoehe, Math.ceil(kamera.y + kamera.h));
    if (bild && ex > sx && ey > sy) {
      ctx.drawImage(bild, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
    }
  }

  /* -------------------------------------------------------------- Vorschau */
  function zeichneVorschau(canvas, stil) {
    if (!canvas) return;
    var g = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    var f = weltFarben(stil);
    g.imageSmoothingEnabled = false;
    var r = rngVon(1977);
    var himmel = g.createLinearGradient(0, 0, 0, h);
    himmel.addColorStop(0, stil === "maedchen" ? "#ffe8f2" : stil === "buben" ? "#0a0c0f" : "#173a2b");
    himmel.addColorStop(0.65, stil === "maedchen" ? "#f8cfe0" : stil === "buben" ? "#1c2026" : "#2a5b3f");
    himmel.addColorStop(1, f.grund[0]);
    g.fillStyle = himmel; g.fillRect(0, 0, w, h);
    // Mond/Sonne
    g.fillStyle = stil === "buben" ? "#b52a34" : stil === "maedchen" ? "#fff3c9" : "#f0d795";
    g.beginPath(); g.arc(w - 65, 42, 21, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.22; g.beginPath(); g.arc(w - 65, 42, 39, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // ferne Hügel
    g.fillStyle = stil === "maedchen" ? "#c9a1ce" : stil === "buben" ? "#171b1e" : "#24513c";
    g.beginPath(); g.moveTo(0, h * 0.62); g.quadraticCurveTo(w * 0.3, h * 0.35, w * 0.55, h * 0.65); g.quadraticCurveTo(w * 0.8, h * 0.4, w, h * 0.6); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = f.grund[0]; g.beginPath(); g.moveTo(0, h * 0.72); g.quadraticCurveTo(w * 0.5, h * 0.58, w, h * 0.76); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // Bodenpixel
    for (var i = 0; i < 150; i++) {
      g.fillStyle = f.grund[1 + Math.floor(r() * 3)];
      g.fillRect(Math.floor(r() * w / 4) * 4, h * 0.7 + Math.floor(r() * h * 0.3 / 4) * 4, 4, 4);
    }
    // Pfad
    g.fillStyle = f.weg[1];
    g.beginPath(); g.moveTo(0, h * 0.9); g.quadraticCurveTo(w * 0.5, h * 0.68, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // Bäume
    zeichneBaum(g, 35, h * 0.78, 35, stil, f, r);
    zeichneBaum(g, w - 46, h * 0.84, 42, stil, f, r);
    zeichneBaum(g, w * 0.18, h * 0.75, 24, stil, f, r);
    // Lagerfeuer
    var fx = w * 0.46, fy = h * 0.83;
    g.fillStyle = "#3b2b20"; g.beginPath(); g.ellipse(fx, fy + 5, 18, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f0a04b"; g.beginPath(); g.moveTo(fx - 8, fy); g.quadraticCurveTo(fx - 2, fy - 25, fx + 2, fy - 6); g.quadraticCurveTo(fx + 8, fy - 21, fx + 10, fy); g.closePath(); g.fill();
    g.fillStyle = "#ffe29a"; g.beginPath(); g.moveTo(fx - 3, fy); g.quadraticCurveTo(fx + 1, fy - 14, fx + 5, fy); g.closePath(); g.fill();
    // Gecko
    zeichneSchatten(g, w * 0.62, h * 0.9, 18, 5);
    zeichneFigur(g, "gecko", stil, w * 0.62, h * 0.89, 50, { frame: 0, zeit: 1.2 });
    zeichneWaffe(g, "holzschwert", w * 0.62 + 26, h * 0.79, -0.5, 17, stil);
    // Schleim und Flatterer
    zeichneFigur(g, "schleim", stil, w * 0.78, h * 0.84, 26, { frame: 0 });
    zeichneFigur(g, "flatter", stil, w * 0.29, h * 0.45, 24, { frame: 1, zeit: 2 });
    // Boss-Silhouette angedeutet
    g.globalAlpha = 0.22;
    zeichneFigur(g, "boss", stil, w * 0.9, h * 0.88, 90, { frame: 0, zeit: 1 });
    g.globalAlpha = 1;
    // Vignette
    var vg = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.68);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.38)");
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }

  /* -------------------------------------------------------------- Effekte */
  function partikelfarbe(stil, art) {
    var f = weltFarben(stil);
    if (art === "heilung") return stil === "maedchen" ? "#ff9fc3" : stil === "buben" ? "#e05762" : "#9fe08e";
    if (art === "gold") return stil === "buben" ? "#d8b05d" : "#f4d478";
    if (art === "magie") return stil === "maedchen" ? "#cfa5ff" : stil === "buben" ? "#e13b45" : "#9fe6df";
    if (art === "schaden") return stil === "maedchen" ? "#fff0f5" : "#ffe1c7";
    return f.blume[Math.floor(Math.random() * f.blume.length)];
  }

  window.TGGeckoRebornGrafik = {
    version: VERSION,
    platzhalter: true,
    paletten: PALETTEN,
    figuren: FIGUREN,
    farbe: farbe,
    weltFarben: weltFarben,
    zeichneFigur: zeichneFigur,
    zeichneHeld: zeichneHeld,
    zeichneWaffe: zeichneWaffe,
    zeichneSchatten: zeichneSchatten,
    zeichneHintergrund: zeichneHintergrund,
    zeichneVorschau: zeichneVorschau,
    partikelfarbe: partikelfarbe,
    hintergrundLeeren: function () { hintergrundCache = {}; rasterCache = {}; rasterKonturCache = {}; }
  };
})();
