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
    ]
  };

  var rasterCache = {};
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
    var richtung = o.richtung === -1 ? -1 : 1;
    var t = o.zeit || 0;
    var lauf = o.laufFrame || 0;
    var gehend = Boolean(o.bewegung);
    var phase = lauf * Math.PI * 2;
    var schritt = gehend ? Math.sin(phase) : Math.sin(t * 1.8) * 0.08;
    var huepf = gehend ? Math.abs(Math.sin(phase)) * 2.1 : Math.sin(t * 2.1) * 0.7;
    var angriff = Math.max(0, Math.min(1, o.angriff || 0));
    var laden = Math.max(0, Math.min(1, o.aufladen || 0));
    var blitz = Boolean(o.flash);
    var G = blitz ? "#fffdf4" : pal.G;
    var D = blitz ? "#ffe6cf" : pal.D;
    var L = blitz ? "#ffffff" : pal.L;
    var E = blitz ? "#ffffff" : (pal.E || "#fffdf3");
    var P = blitz ? "#ffc9a8" : (pal.P || "#18301f");
    var S = blitz ? "#ffffff" : (pal.S || "#e3a54b");
    var blick = angriff > 0 ? (angriff - 0.5) * 0.3 : 0;

    ctx.save();
    ctx.translate(x, y - huepf * s);
    ctx.scale(richtung, 1);
    ctx.imageSmoothingEnabled = false;

    // Schwanz: dick am Körper, läuft in eine Spitze aus und pendelt mit.
    var schwung = Math.sin(t * 3.2) * 2.4 + schritt * 1.6;
    ctx.fillStyle = D;
    ctx.beginPath();
    ctx.moveTo(-7 * s, -24 * s);
    ctx.quadraticCurveTo(-20 * s, -24 * s, -31 * s, (-10 + schwung) * s);
    ctx.quadraticCurveTo(-26 * s, (-4 + schwung) * s, -13 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = G;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -26 * s);
    ctx.quadraticCurveTo(-19 * s, -23 * s, -27 * s, (-11 + schwung) * s);
    ctx.quadraticCurveTo(-22 * s, (-8 + schwung) * s, -12 * s, -17 * s);
    ctx.closePath();
    ctx.fill();

    // Beine mit deutlichem Schritt und Füßen
    for (var bein = 0; bein < 2; bein++) {
      var versatz = bein === 0 ? schritt : -schritt;
      var bx = bein === 0 ? -7 : 5;
      var bh = 13 + Math.abs(versatz) * 3;
      ctx.fillStyle = D;
      ctx.fillRect((bx - 3) * s, -14 * s, 6 * s, (bh + 2) * s);
      ctx.fillStyle = G;
      ctx.fillRect((bx - 3) * s, -14 * s, 4.4 * s, bh * s);
      ctx.fillStyle = S;
      ctx.fillRect((bx - 5 + versatz * 2) * s, (bh - 14) * s, 9 * s, 4 * s);
    }

    // Umhang/Schal hinter dem Körper
    ctx.fillStyle = S;
    ctx.beginPath();
    ctx.moveTo(2 * s, -37 * s);
    ctx.lineTo(12 * s, -35 * s);
    ctx.lineTo(10 * s, -29 * s);
    ctx.quadraticCurveTo(-6 * s, (-30 + Math.sin(t * 4) * 1.5) * s, -17 * s, -24 * s);
    ctx.quadraticCurveTo(-7 * s, -28 * s, 0, -29 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = blitz ? "#ffffff" : "#00000033";
    ctx.fillRect(-2 * s, -31 * s, 9 * s, 1.4 * s);

    // Rumpf
    ctx.fillStyle = G;
    ctx.beginPath();
    ctx.moveTo(-11 * s, -35 * s);
    ctx.quadraticCurveTo(-17 * s, -25 * s, -10 * s, -13 * s);
    ctx.lineTo(11 * s, -13 * s);
    ctx.quadraticCurveTo(16 * s, -24 * s, 10 * s, -35 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.ellipse(1 * s, -23 * s, 6.4 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = D;
    ctx.fillRect(-12 * s, -18 * s, 3 * s, 5 * s);
    ctx.fillRect(9 * s, -18 * s, 3 * s, 5 * s);

    // Brustriemen
    ctx.fillStyle = S;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -34 * s);
    ctx.lineTo(-2 * s, -34 * s);
    ctx.lineTo(6 * s, -15 * s);
    ctx.lineTo(1 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = blitz ? "#ffffff" : "#00000022";
    ctx.fillRect(-8 * s, -33 * s, 2 * s, 3 * s);

    // Kopf
    var kopfN = Math.sin(t * 2.1) * 0.8 + blick * 4;
    ctx.fillStyle = D;
    ctx.beginPath();
    ctx.ellipse(2 * s, (-44 + kopfN) * s, 13.4 * s, 10.4 * s, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = G;
    ctx.beginPath();
    ctx.ellipse(2 * s, (-45 + kopfN) * s, 12 * s, 9.2 * s, -0.06, 0, Math.PI * 2);
    ctx.fill();
    // Schnauze
    ctx.fillStyle = G;
    ctx.beginPath();
    ctx.moveTo(9 * s, (-49 + kopfN) * s);
    ctx.quadraticCurveTo(21 * s, (-47 + kopfN) * s, 20 * s, (-40 + kopfN) * s);
    ctx.quadraticCurveTo(15 * s, (-36 + kopfN) * s, 8 * s, (-38 + kopfN) * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L;
    ctx.beginPath();
    ctx.ellipse(12 * s, (-39 + kopfN) * s, 5.4 * s, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Nüstern und Mund
    ctx.fillStyle = P;
    ctx.fillRect(18 * s, (-43 + kopfN) * s, 2 * s, 1.6 * s);
    ctx.fillRect(11 * s, (-38 + kopfN) * s, 7 * s, 1.5 * s);

    // Kamm: drei Stacheln, die im Lauf leicht federn
    ctx.fillStyle = L;
    for (var k = 0; k < 3; k++) {
      var kx = (-7 + k * 5) * s;
      var ky = (-52 + kopfN) * s;
      var kh = (5 + Math.sin(t * 5 + k) * 1.2 + (k === 1 ? 2 : 0)) * s;
      ctx.beginPath();
      ctx.moveTo(kx, ky + 2 * s);
      ctx.lineTo(kx + 2.6 * s, ky - kh);
      ctx.lineTo(kx + 5.2 * s, ky + 2 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = D;
    ctx.fillRect(-9 * s, (-48 + kopfN) * s, 5 * s, 2 * s);

    // Auge: groß, mit Pupille und Lichtpunkt
    var augX = (7.5 + blick * 2) * s, augY = (-47 + kopfN) * s;
    ctx.fillStyle = E;
    ctx.beginPath();
    ctx.ellipse(augX, augY, 4.6 * s, 5.1 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P;
    ctx.beginPath();
    ctx.ellipse(augX + 1.1 * s, augY + 0.4 * s, 2.3 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(augX - 1.6 * s, augY - 2.8 * s, 1.8 * s, 1.8 * s);
    // Braue
    ctx.fillStyle = D;
    ctx.fillRect((4 + blick * 2) * s, augY - 6 * s, 7 * s, 1.8 * s);

    // Arm und Schwert
    var winkel = angriff > 0 ? (-1.25 + angriff * 2.5) : (-0.45 + Math.sin(t * 2) * 0.04);
    if (laden > 0) winkel = -1.5 - laden * 0.45;
    var hx = 11 * s, hy = (-27 + kopfN * 0.4) * s;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(winkel);
    ctx.fillStyle = G;
    ctx.fillRect(-2 * s, -3.2 * s, 11 * s, 6.4 * s);
    ctx.fillStyle = S;
    ctx.fillRect(7 * s, -2.4 * s, 5 * s, 4.8 * s);
    ctx.restore();
    var handX = hx + Math.cos(winkel) * 10 * s;
    var handY = hy + Math.sin(winkel) * 10 * s;
    zeichneWaffe(ctx, o.waffe || "holzschwert", handX, handY, winkel, 30 * s, stil);
    if (laden > 0.12) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var glr = (10 + laden * 22) * s;
      var gl = ctx.createRadialGradient(handX, handY, 1, handX, handY, glr);
      gl.addColorStop(0, "rgba(255,226,154," + (0.25 + laden * 0.45) + ")");
      gl.addColorStop(1, "rgba(255,226,154,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(handX - glr, handY - glr, glr * 2, glr * 2);
      ctx.restore();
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

  function baeueWald(welt, stil) {
    var key = stil + "|" + welt.seed + "|" + (welt.gebiet || 0);
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    var f = weltFarben(stil);
    var r = rngVon(welt.seed);
    g.imageSmoothingEnabled = false;

    // Grundfläche mit groben Pixelkacheln
    g.fillStyle = f.grund[0];
    g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 24) {
      for (var x = 0; x < w; x += 24) {
        var q = r();
        if (q > 0.52) {
          g.fillStyle = f.grund[1 + Math.floor(q * 3) % 3];
          g.fillRect(x, y, 24, 24);
        }
      }
    }
    // 3px-Korn für den Pixellook
    for (var i = 0; i < 1800; i++) {
      g.fillStyle = r() > 0.5 ? f.grund[3] : f.grund[2];
      g.globalAlpha = 0.22 + r() * 0.24;
      g.fillRect(Math.floor(r() * w / 3) * 3, Math.floor(r() * h / 3) * 3, 3, 3);
    }
    g.globalAlpha = 1;

    // Lichtung im Lager
    g.fillStyle = stil === "maedchen" ? "#c4e8c6" : stil === "buben" ? "#383e36" : "#5b9560";
    g.beginPath();
    g.ellipse(welt.lager.x, welt.lager.y, 330, 260, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = stil === "maedchen" ? "#d6f2d4" : stil === "buben" ? "#41473e" : "#699f69";
    g.beginPath();
    g.ellipse(welt.lager.x, welt.lager.y, 260, 195, 0, 0, Math.PI * 2);
    g.fill();

    // breiter Weg vom Lager durch den Wald in die Arena
    function weg(punkte, breite, farbe) {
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
      g.lineTo(punkte[punkte.length - 1][0], punkte[punkte.length - 1][1]);
      g.stroke();
    }
    var wegPunkte = [[300, 790], [620, 780], [900, 840], [1180, 720], [1480, 805], [1740, 720], [1950, 720], [2080, 740]];
    weg(wegPunkte, 104, f.weg[1]);
    weg(wegPunkte, 78, f.weg[0]);
    weg(wegPunkte, 36, f.weg[2]);
    for (var w2 = 0; w2 < 70; w2++) {
      var px = 280 + r() * 1850;
      if (px > 1850) continue;
      g.fillStyle = r() > 0.5 ? f.weg[2] : f.weg[1];
      g.globalAlpha = 0.45;
      g.fillRect(px, 770 + Math.sin(px / 210) * 55 + (r() - 0.5) * 48, 6, 6);
    }
    g.globalAlpha = 1;

    // Teich im Wald
    g.fillStyle = f.wasser;
    g.beginPath();
    g.ellipse(1220, 1060, 150, 92, -0.18, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = f.wasserL;
    g.lineWidth = 5;
    g.stroke();
    g.fillStyle = f.wasserL;
    for (var w3 = 0; w3 < 8; w3++) {
      g.globalAlpha = 0.35 + r() * 0.3;
      g.fillRect(1120 + r() * 190, 1035 + r() * 50, 22 + r() * 28, 3);
    }
    g.globalAlpha = 1;

    // Arena
    g.fillStyle = stil === "maedchen" ? "#d7b4c8" : stil === "buben" ? "#24272b" : "#6d6755";
    g.beginPath();
    g.ellipse(2110, 750, 280, 420, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = stil === "maedchen" ? "#b986a4" : stil === "buben" ? "#4b4f56" : "#56513f";
    g.lineWidth = 12;
    g.stroke();
    g.strokeStyle = stil === "maedchen" ? "#efcadd" : stil === "buben" ? "#60646d" : "#8b8268";
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(2110, 750, 235, 370, 0, 0, Math.PI * 2);
    g.stroke();
    for (var a = 0; a < 14; a++) {
      var ax = 2110 + Math.cos(a / 14 * Math.PI * 2) * (225 + (a % 2) * 16);
      var ay = 750 + Math.sin(a / 14 * Math.PI * 2) * (350 + (a % 2) * 12);
      g.fillStyle = f.stein[a % f.stein.length];
      g.fillRect(ax - 8, ay - 8, 16, 16);
      g.fillStyle = f.stein[2];
      g.fillRect(ax - 8, ay + 4, 16, 3);
    }
    // Wurzelkreis und Risse im Boden der Arena
    g.strokeStyle = stil === "maedchen" ? "#8f5f7f" : stil === "buben" ? "#5e2026" : "#4d4737";
    g.lineWidth = 7;
    g.beginPath(); g.ellipse(2110, 750, 92, 82, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = stil === "buben" ? "#8e252c" : stil === "maedchen" ? "#c58dac" : "#82775b";
    g.lineWidth = 3;
    g.beginPath(); g.ellipse(2110, 750, 66, 57, 0, 0, Math.PI * 2); g.stroke();
    for (var wr = 0; wr < 9; wr++) {
      var wa = wr / 9 * Math.PI * 2;
      var wx1 = 2110 + Math.cos(wa) * 70, wy1 = 750 + Math.sin(wa) * 60;
      var wx2 = 2110 + Math.cos(wa + 0.12) * (170 + (wr % 3) * 25);
      var wy2 = 750 + Math.sin(wa + 0.12) * (135 + (wr % 4) * 35);
      g.strokeStyle = stil === "maedchen" ? "#a66f8f" : stil === "buben" ? "#48171c" : "#4b3b2b";
      g.lineWidth = 6 - (wr % 2) * 2;
      g.beginPath(); g.moveTo(wx1, wy1); g.quadraticCurveTo((wx1 + wx2) / 2 + 18, (wy1 + wy2) / 2 - 12, wx2, wy2); g.stroke();
    }
    // Gebrochene Pfeiler und Knochenreste
    for (var ps = 0; ps < 4; ps++) {
      var pa = Math.PI * 0.25 + ps * Math.PI * 0.5;
      var pxx = 2110 + Math.cos(pa) * 255, pyy = 750 + Math.sin(pa) * 345;
      g.fillStyle = f.stein[2];
      g.fillRect(Math.round(pxx - 15), Math.round(pyy - 7), 30, 14);
      g.fillStyle = f.stein[0];
      g.fillRect(Math.round(pxx - 12), Math.round(pyy - 30), 24, 25);
      g.fillStyle = f.stein[1];
      g.fillRect(Math.round(pxx - 12), Math.round(pyy - 30), 7, 25);
      g.fillStyle = f.stein[2];
      g.fillRect(Math.round(pxx + 5), Math.round(pyy - 36), 8, 7);
    }
    for (var bo = 0; bo < 12; bo++) {
      var bxx = 1920 + r() * 380, byy = 400 + r() * 700;
      g.fillStyle = stil === "buben" ? "#85766a" : "#e4d8b8";
      g.fillRect(Math.round(bxx), Math.round(byy), 13, 3);
      g.fillRect(Math.round(bxx + 4), Math.round(byy - 3), 4, 9);
      g.fillStyle = stil === "buben" ? "#61544b" : "#b9aa88";
      g.fillRect(Math.round(bxx + 2), Math.round(byy + 2), 9, 2);
    }

    // Ruinen und Feldsteine
    var steine = welt.objekte.filter(function (o) { return o.art === "stein"; });
    steine.forEach(function (o) {
      g.fillStyle = f.stein[2];
      g.fillRect(o.x - o.r * 0.72, o.y - o.r * 0.34, o.r * 1.44, o.r * 0.8);
      g.fillStyle = f.stein[0];
      g.fillRect(o.x - o.r * 0.6, o.y - o.r * 0.55, o.r * 1.16, o.r * 0.68);
      g.fillStyle = f.stein[1];
      g.fillRect(o.x - o.r * 0.34, o.y - o.r * 0.64, o.r * 0.68, o.r * 0.18);
      g.fillStyle = f.schatten;
      g.fillRect(o.x - o.r * 0.5, o.y + o.r * 0.1, o.r, o.r * 0.2);
    });

    // Zelte, Kisten, Lagerfeuer-Untergrund, Zaun
    var lager = welt.lager;
    // Feuerstelle
    g.fillStyle = "#3a2c20";
    g.beginPath(); g.ellipse(lager.x, lager.y + 24, 58, 22, 0, 0, Math.PI * 2); g.fill();
    for (var fq = 0; fq < 14; fq++) {
      var fa = fq / 14 * Math.PI * 2;
      g.fillStyle = f.stein[fq % 3];
      g.fillRect(lager.x + Math.cos(fa) * 50 - 5, lager.y + 22 + Math.sin(fa) * 18 - 5, 10, 9);
    }
    // Zelt links
    g.fillStyle = stil === "maedchen" ? "#f6c3d8" : stil === "buben" ? "#4b2529" : "#bd7a4b";
    g.beginPath();
    g.moveTo(140, 770); g.lineTo(255, 620); g.lineTo(375, 770); g.closePath(); g.fill();
    g.fillStyle = stil === "maedchen" ? "#ffe4ef" : stil === "buben" ? "#682d33" : "#db9a5f";
    g.beginPath();
    g.moveTo(255, 620); g.lineTo(375, 770); g.lineTo(255, 770); g.closePath(); g.fill();
    g.fillStyle = "#33251d";
    g.beginPath(); g.moveTo(225, 770); g.lineTo(255, 690); g.lineTo(285, 770); g.closePath(); g.fill();
    g.fillStyle = f.stamm;
    g.fillRect(250, 600, 7, 28);
    g.fillStyle = f.akzent;
    g.fillRect(257, 604, 36, 18);
    g.fillStyle = stil === "buben" ? "#1a1113" : "#6c4b32";
    g.fillRect(266, 609, 8, 8);
    // kleines Zelt rechts
    g.fillStyle = stil === "maedchen" ? "#ffe0c7" : stil === "buben" ? "#2f3337" : "#b3a06e";
    g.beginPath(); g.moveTo(395, 900); g.lineTo(475, 790); g.lineTo(555, 900); g.closePath(); g.fill();
    g.fillStyle = stil === "maedchen" ? "#fff1e2" : stil === "buben" ? "#3b4045" : "#cbb887";
    g.beginPath(); g.moveTo(475, 790); g.lineTo(555, 900); g.lineTo(475, 900); g.closePath(); g.fill();
    g.fillStyle = "#2d2119"; g.fillRect(458, 846, 36, 54);
    // Vorräte, Wiese und Trainingspuppe machen das Lager bewohnt.
    g.fillStyle = stil === "buben" ? "#2b2b29" : "#7d5a35";
    g.fillRect(112, 860, 26, 22);
    g.fillRect(145, 870, 22, 18);
    g.fillStyle = stil === "buben" ? "#3d3d39" : "#a47745";
    g.fillRect(114, 862, 22, 4);
    g.fillRect(147, 872, 18, 3);
    g.fillStyle = "#d9b56e";
    g.fillRect(114, 884, 21, 3);
    g.fillRect(147, 885, 17, 3);
    // Holzstapel
    for (var holz = 0; holz < 3; holz++) {
      g.fillStyle = f.stamm;
      g.fillRect(360 + holz * 3, 846 + holz * 6, 44 - holz * 4, 6);
      g.fillStyle = stil === "buben" ? "#2b201b" : "#4f3523";
      g.fillRect(364 + holz * 3, 847 + holz * 6, 5, 4);
    }
    // Trainingspuppe
    g.fillStyle = f.stamm;
    g.fillRect(606, 874, 7, 56);
    g.fillRect(582, 887, 54, 6);
    g.fillStyle = stil === "maedchen" ? "#f6cf9b" : stil === "buben" ? "#5d4a3b" : "#d4af73";
    g.fillRect(601, 880, 18, 18);
    g.fillStyle = "#9b3038";
    g.fillRect(604, 884, 12, 3);
    g.fillRect(608, 880, 3, 12);
    g.fillStyle = stil === "buben" ? "#6f1f24" : "#d7a447";
    g.fillRect(586, 879, 5, 12);
    g.fillRect(631, 879, 5, 12);
    // Beet mit Möhren
    g.fillStyle = stil === "buben" ? "#35352d" : "#6f5234";
    g.fillRect(74, 832, 90, 24);
    for (var m = 0; m < 6; m++) {
      g.fillStyle = "#7fae5c";
      g.fillRect(82 + m * 13, 826, 4, 10);
      g.fillStyle = "#e09a4a";
      g.fillRect(84 + m * 13, 836, 4, 8);
      g.fillStyle = "#f2c16c";
      g.fillRect(84 + m * 13, 836, 2, 2);
    }
    // Wimpelkette vom Zelt zum Lagerpfosten
    g.strokeStyle = stil === "buben" ? "#6d5250" : "#5e4229";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(258, 620); g.quadraticCurveTo(408, 640, 556, 646); g.stroke();
    var wimpel = [f.akzent, stil === "maedchen" ? "#e98bb0" : "#c9594d", f.baumL];
    for (var wi = 0; wi < 7; wi++) {
      var wx = 286 + wi * 39;
      var wy = 626 + Math.sin(wi * 0.8) * 6;
      g.fillStyle = wimpel[wi % wimpel.length];
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 18, wy); g.lineTo(wx + 9, wy + 17); g.closePath(); g.fill();
    }
    // Zaun am Lagerrand
    for (var zx = 70; zx < 560; zx += 45) {
      if (zx > 310 && zx < 430) continue;
      g.fillStyle = f.stamm;
      g.fillRect(zx, 920, 7, 40);
      g.fillStyle = stil === "buben" ? "#3b2925" : "#8c613a";
      g.fillRect(zx, 930, 40, 5);
    }
    // Schild "LAGER"
    g.fillStyle = f.stamm; g.fillRect(570, 650, 8, 95);
    g.fillStyle = stil === "maedchen" ? "#fff1f7" : stil === "buben" ? "#292c31" : "#d8b67a";
    g.fillRect(530, 650, 96, 40);
    g.fillStyle = stil === "buben" ? "#e0242f" : "#61462f";
    g.font = "bold 15px Atkinson Hyperlegible, sans-serif";
    g.textAlign = "center";
    g.fillText("LAGER", 578, 676);

    // Unterholz, Farne und am Boden liegende Stämme füllen den Wald.
    for (var u = 0; u < 105; u++) {
      var ux = 90 + r() * 1700, uy = 300 + r() * 1120;
      if (ux < 660 && uy > 560 && uy < 1000) continue;
      if (uy > 700 && uy < 910 && ux > 720 && ux < 1840 && r() < 0.6) continue;
      var busch = f.baum[1 + Math.floor(r() * 2) % 2];
      g.fillStyle = f.baum[0];
      g.beginPath(); g.ellipse(ux + 4, uy + 5, 15, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = busch;
      g.fillRect(Math.round(ux - 14), Math.round(uy - 8), 20, 12);
      g.fillRect(Math.round(ux - 5), Math.round(uy - 14), 18, 17);
      g.fillRect(Math.round(ux + 8), Math.round(uy - 6), 12, 10);
      g.fillStyle = f.baumL;
      g.globalAlpha = 0.42;
      g.fillRect(Math.round(ux - 10), Math.round(uy - 11), 8, 3);
      g.fillRect(Math.round(ux + 1), Math.round(uy - 16), 6, 3);
      g.globalAlpha = 1;
    }
    for (var lg = 0; lg < 12; lg++) {
      var lx = 760 + r() * 1000, ly = 360 + r() * 920;
      g.fillStyle = f.stamm;
      g.fillRect(Math.round(lx), Math.round(ly), 34, 10);
      g.fillStyle = stil === "buben" ? "#2c211c" : "#4c3423";
      g.fillRect(Math.round(lx + 3), Math.round(ly + 3), 28, 4);
      g.fillStyle = f.baumL;
      g.globalAlpha = 0.35; g.fillRect(Math.round(lx + 6), Math.round(ly - 3), 12, 3); g.globalAlpha = 1;
    }

    // Bäume nach y sortiert (dahinter zuerst)
    var baeume = welt.objekte.filter(function (o) { return o.art === "baum"; }).slice();
    baeume.sort(function (a, b) { return a.y - b.y; });
    baeume.forEach(function (o) {
      zeichneBaum(g, o.x, o.y, o.r, stil, f, r);
    });

    // Bodenbewuchs
    for (var d = 0; d < 420; d++) {
      var dx = r() * w, dy = r() * h;
      if (dx < 570 && dy > 600 && dy < 960) continue;
      if (dx > 1830) continue;
      var art = r();
      if (art < 0.55) {
        g.fillStyle = f.grund[2 + Math.floor(r() * 2) % 2];
        g.fillRect(dx, dy, 3, 3);
        g.fillRect(dx + 4, dy - 3, 2, 6);
      } else if (art < 0.84) {
        g.fillStyle = farbIndex(f.blume, r());
        g.fillRect(dx, dy, 3, 3);
        g.fillStyle = f.baumL;
        g.fillRect(dx, dy + 3, 1, 3);
      } else {
        g.fillStyle = f.baum[1];
        g.fillRect(dx, dy, 8, 3);
        g.fillRect(dx + 2, dy - 4, 4, 4);
      }
    }

    // Arena-Ranken und Knochen
    for (var ar = 0; ar < 24; ar++) {
      var aax = 1920 + r() * 400, aay = 380 + r() * 740;
      g.fillStyle = stil === "maedchen" ? "#a06e8f" : stil === "buben" ? "#66242a" : "#514b3d";
      g.fillRect(aax, aay, 8 + r() * 20, 4);
    }

    // Weltgrenze
    g.strokeStyle = f.schatten;
    g.lineWidth = 24;
    g.strokeRect(12, 12, w - 24, h - 24);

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

  function baeueSchlucht(welt, stil) {
    var key = "schlucht|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon(welt.seed ^ 0x51ed);
    var f = weltFarben(stil);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var boden = maedchen ? ["#c6a6ab", "#d0b2b4", "#b9949c", "#a87f89"]
      : buben ? ["#1f1818", "#271e1e", "#302423", "#191212"]
      : ["#463830", "#514138", "#5b493d", "#3a2e28"];
    var kluft = maedchen ? "#ff9ec2" : buben ? "#e0242f" : "#ff9138";
    var kluftHell = maedchen ? "#ffe0ec" : buben ? "#ff5560" : "#ffd28a";
    var stein = maedchen ? ["#b795a6", "#cbb0bd", "#9d7d8f"]
      : buben ? ["#3a3338", "#4b4249", "#2b2529"]
      : ["#6e5d52", "#847163", "#57483f"];
    g.imageSmoothingEnabled = false;
    g.fillStyle = boden[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 28) {
      for (var x = 0; x < w; x += 28) {
        var q = r();
        if (q > 0.42) { g.fillStyle = boden[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 28, 28); }
      }
    }
    for (var i = 0; i < 2400; i++) {
      g.fillStyle = r() > 0.55 ? boden[3] : boden[2];
      g.globalAlpha = 0.2 + r() * 0.3;
      g.fillRect(Math.floor(r() * w / 4) * 4, Math.floor(r() * h / 4) * 4, 4, 4);
    }
    g.globalAlpha = 1;

    // Risse mit Glut in der Tiefe
    for (var k = 0; k < 46; k++) {
      var cx = 60 + r() * (w - 120), cy = 80 + r() * (h - 160);
      var len = 40 + r() * 130;
      g.strokeStyle = kluft; g.lineWidth = 2 + r() * 2; g.globalAlpha = 0.2 + r() * 0.28;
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

    var punkte = welt.wegPunkte || [[120, 900], [w * 0.45, 860], [w * 0.72, 920], [w - 160, 850]];
    wegZeichnen(g, punkte, 96, stein[2]);
    wegZeichnen(g, punkte, 72, boden[1]);
    wegZeichnen(g, punkte, 30, stein[1]);

    // Glutlachen (dieselben Flächen wie die Schadenszonen im Spiel)
    (welt.lava || []).forEach(function (lv, index) {
      g.fillStyle = stil === "buben" ? "#3a1013" : stil === "maedchen" ? "#e3aec2" : "#4a1f12";
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx + 8, lv.ry + 6, 0, 0, Math.PI * 2); g.fill();
      var gl = g.createRadialGradient(lv.x, lv.y, 4, lv.x, lv.y, Math.max(lv.rx, lv.ry));
      gl.addColorStop(0, kluftHell); gl.addColorStop(0.55, kluft); gl.addColorStop(1, stil === "buben" ? "#6e1218" : "#8a3612");
      g.fillStyle = gl;
      g.beginPath(); g.ellipse(lv.x, lv.y, lv.rx, lv.ry, 0, 0, Math.PI * 2); g.fill();
      for (var b = 0; b < 3; b++) {
        g.fillStyle = kluftHell; g.globalAlpha = 0.35 + r() * 0.3;
        g.fillRect(lv.x - lv.rx * 0.5 + r() * lv.rx, lv.y - lv.ry * 0.5 + r() * lv.ry, 6 + r() * 14, 3);
      }
      g.globalAlpha = 1;
      if (index % 2 === 0) {
        g.fillStyle = stein[0];
        g.fillRect(lv.x - lv.rx - 16, lv.y - 6, 14, 10);
        g.fillRect(lv.x + lv.rx + 4, lv.y + 4, 12, 9);
      }
    });

    // Lager: Steinplatte, Zelt und Feuerstelle
    var lager = welt.lager;
    g.fillStyle = stein[1];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 220, 160, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = boden[1];
    g.beginPath(); g.ellipse(lager.x, lager.y + 14, 196, 138, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = stil === "maedchen" ? "#f6c3d8" : stil === "buben" ? "#4b2529" : "#a5663c";
    g.beginPath(); g.moveTo(lager.x - 120, lager.y + 60); g.lineTo(lager.x - 40, lager.y - 92); g.lineTo(lager.x + 40, lager.y + 60); g.closePath(); g.fill();
    g.fillStyle = "#2b1c18";
    g.beginPath(); g.moveTo(lager.x - 48, lager.y + 60); g.lineTo(lager.x - 40, lager.y - 26); g.lineTo(lager.x - 6, lager.y + 60); g.closePath(); g.fill();
    g.fillStyle = "#3a2c20";
    g.beginPath(); g.ellipse(lager.x + 10, lager.y + 46, 52, 18, 0, 0, Math.PI * 2); g.fill();
    for (var fs = 0; fs < 12; fs++) {
      var fa = fs / 12 * Math.PI * 2;
      g.fillStyle = stein[fs % 3];
      g.fillRect(lager.x + 10 + Math.cos(fa) * 46 - 5, lager.y + 44 + Math.sin(fa) * 16 - 5, 10, 9);
    }

    // Obsidiansäulen und Felsbrocken
    (welt.objekte || []).forEach(function (o) {
      if (o.art === "baum") {
        var hh = o.r * 3.1;
        g.fillStyle = "#00000055";
        g.beginPath(); g.ellipse(o.x + 8, o.y + 4, o.r * 0.9, o.r * 0.28, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = stein[2];
        g.beginPath();
        g.moveTo(o.x - o.r * 0.55, o.y);
        g.lineTo(o.x - o.r * 0.3, o.y - hh);
        g.lineTo(o.x + o.r * 0.16, o.y - hh * 0.82);
        g.lineTo(o.x + o.r * 0.5, o.y);
        g.closePath(); g.fill();
        g.fillStyle = stein[1];
        g.beginPath();
        g.moveTo(o.x - o.r * 0.55, o.y);
        g.lineTo(o.x - o.r * 0.3, o.y - hh);
        g.lineTo(o.x - o.r * 0.08, o.y - hh * 0.3);
        g.lineTo(o.x - o.r * 0.14, o.y);
        g.closePath(); g.fill();
        g.fillStyle = kluft; g.globalAlpha = 0.55;
        g.fillRect(o.x - o.r * 0.05, o.y - hh * 0.62, 3, hh * 0.34);
        g.globalAlpha = 1;
      } else if (o.art === "stein") {
        g.fillStyle = stein[2];
        g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.2, o.r, o.r * 0.7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = stein[0];
        g.beginPath(); g.ellipse(o.x - o.r * 0.18, o.y - o.r * 0.4, o.r * 0.62, o.r * 0.42, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = boden[3]; g.globalAlpha = 0.5;
        g.fillRect(o.x - o.r * 0.3, o.y + o.r * 0.1, o.r * 0.6, 4);
        g.globalAlpha = 1;
      }
    });

    // Bossarena
    var arena = welt.arena;
    var ar = worldRadius(welt, 0.28, 0.34);
    g.fillStyle = stil === "buben" ? "#151011" : stil === "maedchen" ? "#e2c3cb" : "#3a2a24";
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b, ar.h, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = kluft; g.globalAlpha = 0.45; g.lineWidth = 5;
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b * 0.9, ar.h * 0.88, 0, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    for (var rs = 0; rs < 16; rs++) {
      var ra = rs / 16 * Math.PI * 2;
      g.fillStyle = stein[rs % 3];
      g.fillRect(arena.x + Math.cos(ra) * ar.b - 8, arena.y + Math.sin(ra) * ar.h - 8, 16, 16);
      if (rs % 2 === 0) { g.fillStyle = kluft; g.globalAlpha = 0.6; g.fillRect(arena.x + Math.cos(ra) * ar.b - 2, arena.y + Math.sin(ra) * ar.h - 2, 4, 4); g.globalAlpha = 1; }
    }

    // Ascheflocken
    for (var a = 0; a < 320; a++) {
      g.fillStyle = r() > 0.5 ? "#d9c9b6" : "#8e7a6a";
      g.globalAlpha = 0.18 + r() * 0.25;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#00000066"; g.lineWidth = 24;
    g.strokeRect(12, 12, w - 24, h - 24);
    merkeHintergrund(key, c);
    return c;
  }

  function worldRadius(welt, pb, ph) {
    return { b: Math.min(welt.breite * 0.4, welt.breite * pb), h: Math.min(welt.hoehe * 0.4, welt.hoehe * ph) };
  }

  function baeueThron(welt, stil) {
    var key = "thron|" + stil + "|" + welt.seed;
    if (hintergrundCache[key]) return hintergrundCache[key];
    var w = welt.breite, h = welt.hoehe;
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d");
    var r = rngVon(welt.seed ^ 0x7a11);
    var f = weltFarben(stil);
    var maedchen = stil === "maedchen", buben = stil === "buben";
    var grund = maedchen ? ["#e0c2d2", "#ebd2df", "#d3aec2", "#c79db4"]
      : buben ? ["#0c0b0c", "#141215", "#1c181b", "#090809"]
      : ["#221b15", "#2c241c", "#372c22", "#191410"];
    var wurzel = maedchen ? "#a8708f" : buben ? "#3c2228" : "#4a3524";
    var wurzelHell = maedchen ? "#e5aec8" : buben ? "#7a2c33" : "#80603c";
    var glut = maedchen ? "#ff9ec2" : buben ? "#e0242f" : "#ffc46b";
    g.imageSmoothingEnabled = false;
    g.fillStyle = grund[0]; g.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 26) {
      for (var x = 0; x < w; x += 26) {
        var q = r();
        if (q > 0.55) { g.fillStyle = grund[1 + Math.floor(q * 3) % 3]; g.fillRect(x, y, 26, 26); }
      }
    }
    for (var i = 0; i < 1600; i++) {
      g.fillStyle = r() > 0.5 ? grund[3] : grund[2];
      g.globalAlpha = 0.2 + r() * 0.25;
      g.fillRect(Math.floor(r() * w / 3) * 3, Math.floor(r() * h / 3) * 3, 3, 3);
    }
    g.globalAlpha = 1;

    // Wurzeladern über den Boden, nach oben hin dünner
    for (var root = 0; root < 52; root++) {
      var rx = r() * w, ry = 60 + r() * (h - 120);
      var len = 80 + r() * 260, ang = r() * Math.PI * 2;
      g.strokeStyle = root % 3 ? wurzel : wurzelHell;
      g.globalAlpha = 0.32 + r() * 0.34;
      g.lineWidth = 3 + r() * 6;
      g.beginPath(); g.moveTo(rx, ry);
      var cx2 = rx, cy2 = ry;
      for (var s2 = 0; s2 < 5; s2++) {
        ang += (r() - 0.5) * 0.9;
        cx2 += Math.cos(ang) * len / 5; cy2 += Math.sin(ang) * len / 5;
        g.lineTo(cx2, cy2);
      }
      g.stroke();
    }
    g.globalAlpha = 1;

    var punkte = welt.wegPunkte || [[120, 780], [w * 0.5, 760], [w - 180, 760]];
    wegZeichnen(g, punkte, 90, wurzel);
    wegZeichnen(g, punkte, 62, grund[1]);

    // Arena mit Wurzelring
    var arena = welt.arena;
    var ar = worldRadius(welt, 0.3, 0.36);
    g.fillStyle = maedchen ? "#e8c8d8" : buben ? "#171317" : "#2e2419";
    g.beginPath(); g.ellipse(arena.x, arena.y, ar.b, ar.h, 0, 0, Math.PI * 2); g.fill();
    for (var ring = 0; ring < 4; ring++) {
      g.strokeStyle = ring % 2 ? wurzel : wurzelHell;
      g.globalAlpha = 0.55 - ring * 0.1;
      g.lineWidth = 10 - ring * 2;
      g.beginPath();
      g.ellipse(arena.x, arena.y, ar.b * (0.96 - ring * 0.14), ar.h * (0.96 - ring * 0.14), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (var rune = 0; rune < 8; rune++) {
      var ra2 = rune / 8 * Math.PI * 2;
      g.fillStyle = glut; g.globalAlpha = 0.55 + Math.sin(rune) * 0.2;
      g.fillRect(arena.x + Math.cos(ra2) * ar.b * 0.72 - 3, arena.y + Math.sin(ra2) * ar.h * 0.72 - 3, 6, 6);
    }
    g.globalAlpha = 1;

    // Thron aus Wurzeln am östlichen Rand
    var tx = arena.x + ar.b * 0.62, ty = arena.y - ar.h * 0.1;
    g.fillStyle = wurzel;
    g.fillRect(tx - 46, ty - 120, 16, 150);
    g.fillRect(tx + 30, ty - 120, 16, 150);
    g.fillRect(tx - 56, ty - 132, 112, 18);
    g.fillRect(tx - 66, ty - 150, 20, 28);
    g.fillRect(tx + 46, ty - 150, 20, 28);
    g.fillStyle = wurzelHell;
    g.fillRect(tx - 40, ty - 118, 5, 140);
    g.fillRect(tx + 36, ty - 118, 5, 140);
    g.fillStyle = glut; g.globalAlpha = 0.5;
    g.fillRect(tx - 4, ty - 112, 8, 8);
    g.globalAlpha = 1;

    // Steine und Wurzelstümpfe als Hindernisse
    (welt.objekte || []).forEach(function (o) {
      if (o.art === "baum") {
        g.fillStyle = "#00000066";
        g.beginPath(); g.ellipse(o.x + 6, o.y + 4, o.r, o.r * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = wurzel;
        g.fillRect(o.x - o.r * 0.28, o.y - o.r * 1.5, o.r * 0.56, o.r * 1.5);
        g.fillStyle = wurzelHell;
        g.fillRect(o.x - o.r * 0.28, o.y - o.r * 1.5, o.r * 0.16, o.r * 1.5);
        g.fillStyle = wurzel;
        g.fillRect(o.x - o.r * 0.75, o.y - 4, o.r * 1.5, 7);
      } else if (o.art === "stein") {
        g.fillStyle = maedchen ? "#b79bb2" : buben ? "#262229" : "#4a4038";
        g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.2, o.r, o.r * 0.72, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = maedchen ? "#d3b8cb" : buben ? "#3b3540" : "#6a5c4e";
        g.beginPath(); g.ellipse(o.x - o.r * 0.2, o.y - o.r * 0.4, o.r * 0.58, o.r * 0.36, 0, 0, Math.PI * 2); g.fill();
      }
    });

    // Lagerlichtung
    var lager = welt.lager;
    g.fillStyle = maedchen ? "#f3d5e3" : buben ? "#121013" : "#332a1e";
    g.beginPath(); g.ellipse(lager.x, lager.y, 210, 160, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a2c20";
    g.beginPath(); g.ellipse(lager.x, lager.y + 30, 50, 17, 0, 0, Math.PI * 2); g.fill();
    for (var f2 = 0; f2 < 12; f2++) {
      var fa2 = f2 / 12 * Math.PI * 2;
      g.fillStyle = maedchen ? "#b795a6" : buben ? "#2f2a2c" : "#5d4c3b";
      g.fillRect(lager.x + Math.cos(fa2) * 44 - 5, lager.y + 28 + Math.sin(fa2) * 15 - 5, 10, 9);
    }

    // Schwebende Glut und Dunst
    for (var p = 0; p < 180; p++) {
      g.fillStyle = glut; g.globalAlpha = 0.08 + r() * 0.3;
      g.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#00000077"; g.lineWidth = 26;
    g.strokeRect(12, 12, w - 24, h - 24);
    merkeHintergrund(key, c);
    return c;
  }

  function baeueHintergrund(welt, stil) {
    var gebiet = welt.gebiet || 0;
    if (gebiet === 1) return baeueSchlucht(welt, stil);
    if (gebiet === 2) return baeueThron(welt, stil);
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
    hintergrundLeeren: function () { hintergrundCache = {}; rasterCache = {}; }
  };
})();
