/* Gecko Reborn – Figuren und Landschaften aus WebP-Vorlagen. */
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

  var hintergrundCache = {};
  var letzteHintergrundPruefung = 0;
  var hintergrundFehler = false;
  var letzterHintergrundVersuch = 0;
  var letzteHintergrundMeldung = "";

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

  function zeichneFigur(ctx,name,stil,x,y,hoehe,opt) {
    if (Object.prototype.hasOwnProperty.call(gesichter,name)) monster(ctx,name,stil,x,y,hoehe,opt || {});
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
  /* Rittergrafik. Alle acht Vorlagen haben dieselbe Grundlinie (180,440).
     Die Figur bleibt an den logischen Fußkoordinaten, auch bei Drehung. */
  const richtungen = ["rechts", "unten", "links", "oben"];
  const vorlagen = {};
  const schrittDaten = new WeakMap();
  function ladeBild(name) {
    if (vorlagen[name]) return vorlagen[name];
    const bild = new Image();
    let versuch = 0, wartet = false;
    bild.decoding = "async";
    // Ein einzelner Netzfehler ließ das Motiv bisher für die ganze Sitzung
    // leer. Jetzt wird es nach kurzer Pause erneut angefordert.
    bild.addEventListener("error", function () {
      if (wartet || versuch >= 5) return;
      wartet = true;
      versuch++;
      setTimeout(function () {
        wartet = false;
        bild.src = name + ".webp?w=" + versuch;
      }, 1000 * versuch);
    });
    bild.src = name + ".webp";
    vorlagen[name] = bild;
    return bild;
  }
  for (const typ of ["ritter", "ritterin"]) {
    for (const seite of richtungen) ladeBild(typ + "-" + seite);
  }
  // Die aktiven Flächen landen einmalig im vorhandenen Gebietscache.
  const bodenArten = [
    { grund:"blumenwiese", pfad:"erdpfad", moos:"waldmoos", mass:.62 },
    { grund:"basalt", mass:.72, weg:"#ecb07e" },
    { grund:"wurzelgrund", mass:.81, weg:"#d7a268" },
    { grund:"mineralfels", mass:.74, weg:"#9cc6ed" },
    { grund:"tempelplatten", mass:.59, weg:"#ffedb9" },
    { grund:"kuestenfels", mass:.72, weg:"#ecc797" }
  ];
  function bereiteBoden(gebiet) {
    const b=bodenArten[gebiet];
    if (!b || b.laden || b.bereit) return;
    b.laden = true;
    ladeBild("gefahr-"+gebiet);
    const bilder=[b.grund,b.pfad,b.moos,"arena-"+gebiet,"erdpfad",gebiet===4?"tempelbecken":null].filter(Boolean).map(ladeBild);
    Promise.all(bilder.map(bild => bild.decode())).then(() => {
      b.laden = false;
      b.bereit = true;
      // Eine eventuell bereits gezeichnete Ersatzfläche nur für dieses
      // Gebiet verwerfen. Ein späterer Gebietswechsel bleibt unberührt.
      if (aktuellesGebiet === gebiet) hintergrundCache = {};
    }).catch(() => {
      // Lehnte der Browser ein Bild ab (Netzfehler, Speicherdruck), blieb das
      // Gebiet bisher dauerhaft auf der grünen Ersatzfläche stehen, weil
      // "laden" gesetzt blieb. Jetzt wird es nach kurzer Pause erneut versucht.
      b.versuche = (b.versuche || 0) + 1;
      if (b.wartet) return;
      b.wartet = true;
      setTimeout(function () {
        b.wartet = false;
        b.laden = false;
        if (!b.bereit) bereiteBoden(gebiet);
      }, Math.min(5000, 800 * b.versuche));
    });
  }
  let aktuellesGebiet = 0;
  bereiteBoden(0);

  function landschaft(g,welt,ersatz) {
    const art = bodenArten[welt.gebiet];
    const w=welt.breite,h=welt.hoehe;
    g.save();
    g.imageSmoothingEnabled=true;
    // musterFuer gibt null zurück, wenn das Bild (noch) nicht nutzbar ist.
    const grundMuster=art.bereit ? musterFuer(g,art.grund,art.mass) : null;
    g.fillStyle = grundMuster || ersatz;
    g.fillRect(0,0,w,h);
    if(art.bereit && !grundMuster){ g.restore(); return false; }
    if(grundMuster){
      // Sanft auslaufende, versetzte Ausschnitte brechen auffällige Wiederholungen.
      // Für den Wald liegen die Moosinseln vor allem unter den Baumkronen.
      const r=rngVon(welt.seed ^ 0x54f014);
      const fleck=document.createElement("canvas");
      fleck.width=fleck.height=240;
      const m=fleck.getContext("2d");
      const maske=m.createRadialGradient(120,120,20,120,120,120);
      maske.addColorStop(0,"white");
      maske.addColorStop(.52,"rgba(255,255,255,.77)");
      maske.addColorStop(1,"rgba(255,255,255,0)");
      const wald=!!art.moos;
      const orte=wald ? welt.objekte.filter(o=>o.art==="baum") : [];
      const quelle=vorlagen[art.moos] && vorlagen[art.moos].naturalWidth ? vorlagen[art.moos] : vorlagen[art.grund];
      for(let typ=0;typ<3 && quelle && quelle.naturalWidth;typ++){
        m.globalCompositeOperation="source-over";
        m.drawImage(quelle,r()*155,r()*155,350,350,0,0,240,240);
        m.globalCompositeOperation="destination-in";
        m.fillStyle=maske; m.fillRect(0,0,240,240);
        for(let i=typ;i<(wald?orte.length:Math.ceil(w*h/53000));i+=3){
          const x=wald?orte[i].x:r()*w,y=wald?orte[i].y:r()*h;
          const radius=wald?80+r()*75:115+r()*66;
          g.save();g.translate(x,y);
          g.rotate((r()-.5)*(wald?4:.48));
          g.globalAlpha=wald ? .92 : .46;
          g.drawImage(fleck,-radius,-radius*.83,radius*2,radius*1.66);
          g.restore();
        }
      }
      fleck.width=fleck.height=1;
    }
    g.restore();
    return true;
  }

  function gebietsWeg(g,welt,punkte) {
    const art=bodenArten[welt.gebiet];
    g.save();
    // Heller ausgetretene Bahnen, die die Zeichnung des Materials durchlassen.
    for(let k=0;k<9;k++){
      g.globalAlpha=.023+.006*k;
      wegZeichnen(g,punkte,111-9*k,art.weg);
    }
    g.restore();
  }

  // Bildaufbereitung nur beim Laden oder beim ersten Wechsel in eine Stilwelt.
  // Das Original bleibt für Klassisch unberührt. Die Fenster schützen Gesichter.
  const gesichter={
    schleim:[.62,.28,.97,.74],flatter:[.57,.35,.96,.8],pilz:[.48,.41,.8,.77],
    wolf:[.7,.34,1,.77],geist:[.53,.14,.95,.62],glutling:[.54,.34,.96,.75],
    aschefliege:[.61,.39,.91,.73],golem:[.42,.19,.85,.44],
    kristallkriecher:[.53,.61,.89,.92],wassergeist:[.45,.21,.94,.62],
    krabbe:[.37,0,.79,.34],sturmflatter:[.55,.37,.97,.84],
    hueter:[.5,.15,.79,.44],koloss:[.46,.1,.79,.4],boss:[.39,.18,.81,.62],
    kristallhueter:[.5,.13,.8,.39],tempelwaechter:[.39,0,.71,.29],sturmriese:[.36,.06,.81,.48]
  };
  const gegnerBilder=new Map(), vorbereitungen=new Map();
  const flieger=new Set(["flatter","sturmflatter","aschefliege"]);
  const kristalle=new Set(["kristallhueter","kristallkriecher"]);
  const gegnerNamen=Object.keys(gesichter);
  for(const name of gegnerNamen) ladeBild("gegner-"+name);

  function materialVariante(original,name,stil) {
    if(stil==="normal") return original;
    const c=document.createElement("canvas");
    const mass=Math.min(1,(original.height>400?352:160)/Math.max(original.width,original.height));
    const w=c.width=Math.round(original.width*mass),h=c.height=Math.round(original.height*mass);
    const g=c.getContext("2d",{willReadFrequently:true});
    g.drawImage(original,0,0,w,h);
    const pixel=g.getImageData(0,0,w,h), data=pixel.data;
    const [x0,y0,x1,y1]=gesichter[name], hell=stil==="maedchen";
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      if(data[i+3]<64) continue;
      const dx=(2*x/w-x0-x1)/(x1-x0),dy=(2*y/h-y0-y1)/(y1-y0);
      const maske=Math.min(1,Math.max(0,(dx*dx+dy*dy-.8)*.9));
      if(!maske) continue;
      const r=data[i],gr=data[i+1],b=data[i+2];
      const l=(r+gr*2+b)/4;
      // Erhalten bleiben Lichtreflexe, Glut, Blitzadern und blaue Kristallfacetten.
      if(l>216 || l<16 || (r>185 && r>gr*1.35) || (b>165 && b>r*1.45)) continue;
      if(kristalle.has(name) && (b-r>56 || (name==="kristallkriecher" && y<.6*h))) continue;
      const k=Math.sin(l*Math.PI/232);
      const ziel=hell?[r+39*k,gr+12*k,b+38*k]:[r*1.13-24,gr*1.13-19,b*1.12-7];
      data[i]=r+(ziel[0]-r)*maske;
      data[i+1]=gr+(ziel[1]-gr)*maske;
      data[i+2]=b+(ziel[2]-b)*maske;
    }
    g.putImageData(pixel,0,0);
    return c;
  }

  // Die Schwingen bewegen sich am Ansatz nur minimal. Kopf und Rumpf
  // bleiben fest. Acht kleine zwischengespeicherte Phasen je Flieger.
  function fluegelPhasen(bild,name) {
    const w=148,h=Math.round(w*bild.height/bild.width);
    return Array.from({length:8},(_,phase)=>{
      const c=document.createElement("canvas");
      c.width=w;c.height=h+20;
      const g=c.getContext("2d"),a=Math.sin(phase*Math.PI/4);
      const fliege=name==="aschefliege";
      g.drawImage(bild,0,10,w,h);
      const basis=h*(fliege ? .51:.43);
      for(let x=0;x<w;x++){
        const f=x/w;
        const hebel=Math.max(0,1-f/.5,fliege?0:(f-.73)/.27);
        if(!hebel) continue;
        const hub=hebel*hebel*a*9;
        // Der Flügel läuft zur Schulter aus. Die untere Körperhälfte bleibt starr.
        const ende=Math.min(h,basis+hebel*h*(fliege ? .02:.28));
        g.clearRect(x,0,1,10+ende);
        g.drawImage(bild,x*bild.width/w,0,bild.width/w,ende*bild.height/h,x,10+hub,1,ende-hub+.5);
      }
      return c;
    });
  }

  function bereiteGegner(stil) {
    if(vorbereitungen.has(stil)) return vorbereitungen.get(stil);
    const wartend=Promise.all(gegnerNamen.map(async name=>{
      const bild=vorlagen["gegner-"+name];
      await bild.decode();
      if(stil!=="normal") await new Promise(resolve=>setTimeout(resolve,gegnerNamen.indexOf(name)*9));
      const basis=materialVariante(bild,name,stil);
      const phasen=flieger.has(name)?fluegelPhasen(basis,name):null;
      gegnerBilder.set(stil+"/"+name,{basis,phasen});
    }));
    vorbereitungen.set(stil,wartend);
    return wartend;
  }
  bereiteGegner("normal").catch(()=>{});

  function glanzKreis(farbe) {
    const c=document.createElement("canvas");
    c.width=c.height=96;
    const g=c.getContext("2d"),grad=g.createRadialGradient(48,48,3,48,48,48);
    grad.addColorStop(0,farbe+"ff");grad.addColorStop(1,farbe+"00");
    g.fillStyle=grad;g.fillRect(0,0,96,96);
    return c;
  }
  const glutSchein=glanzKreis("#ff8120"),mineralSchein=glanzKreis("#78efff");

  function monster(g,name,stil,x,y,h,o) {
    const s=gegnerBilder.get(stil+"/"+name)||gegnerBilder.get("normal/"+name);
    const bild=s?.basis||vorlagen["gegner-"+name];
    if(!bild?.width) return;
    const t=o.zeit||0, richtung=o.richtung===-1?-1:1;
    const phase=t*3.1+(o.phase||0), schritt=Math.sin((o.laufFrame||0)*1.8);
    const schwebt=name==="geist"||name==="wassergeist"||flieger.has(name);
    const sprung=name==="schleim"?Math.abs(schritt)*h*.105:0;
    const hub=schwebt?h*(.155+.075*Math.sin(phase)):sprung+Math.abs(schritt)*h*.025;
    const attacke=Math.sin(Math.PI*(o.schlag||0)), treffer=o.treffer||0;
    const ende=o.ende||0;
    const w=h*bild.width/bild.height;
    g.save();
    g.imageSmoothingEnabled=true;
    g.globalAlpha*=Math.max(0,1-ende)*(name==="geist" ? .85:1);
    g.translate(x+richtung*h*(attacke*.07-treffer*.045),y-hub-treffer*h*.045+ende*h*.11);
    g.scale(richtung,1);
    g.rotate((schwebt?Math.sin(phase)*.034:schritt*.023)+attacke*.077-treffer*.063+ende*.21);
    if(ende) g.scale(1-ende*.22,1-ende*.28);
    if(name==="schleim") g.scale(1-.024*sprung/h*9,1+.027*sprung/h*9);
    const feuer=name==="glutling"||name==="koloss";
    if(feuer || kristalle.has(name) || name==="wassergeist"){
      g.save();
      g.globalAlpha*=.18+.055*Math.sin(phase);
      g.drawImage(feuer?glutSchein:mineralSchein,-w*.76,-h*1.14,w*1.52,h*1.42);
      g.restore();
    }
    const flug=s?.phasen;
    const b=flug?flug[Math.floor(Math.abs(t)*(name==="aschefliege"?46:28))%8]:bild;
    const rand=flug?10*w/148:0;
    g.drawImage(b,-w/2,-h-rand,w,h+rand*2);
    if(treffer>0) {
      g.save();g.globalCompositeOperation="lighter";g.globalAlpha*=treffer*.64;
      g.drawImage(b,-w/2,-h-rand,w,h+rand*2);g.restore();
    }
    if(feuer || name==="wassergeist" || kristalle.has(name)){
      g.save();
      for(let i=0;i<3;i++){
        const u=(t*.82+i/3)%1;
        g.globalAlpha=.68*Math.sin(u*Math.PI)*(1-ende);
        g.fillStyle=feuer?"#ffd078":"#c7fcff";
        const px=(i===1?-.44:.42)*w+Math.sin(phase+i)*3,py=-h*(u*.69+.13);
        const r=h>80?1.8:1;
        if(name==="wassergeist"){
          g.strokeStyle="#b7f5ff";g.beginPath();g.arc(px,py,1+u*1.4,0,Math.PI*2);g.stroke();
        } else {
          g.fillRect(px-r,py,r*2,r);
          g.fillRect(px-r*.45,py-r,r,r*3);
        }
      }
      g.restore();
    }
    if(name==="sturmriese" && (o.warnung || attacke>0)){
      g.save();
      g.globalAlpha*=.48+.38*attacke;
      g.strokeStyle="#b9f4ff";g.lineWidth=1.8;
      g.beginPath();g.ellipse(0,-h*.38,w*.6,h*.12,-.2,Math.PI*.72+t*7,Math.PI*2+t*7);g.stroke();
      if(attacke>.3 || Math.sin(t*23)>.58) {
        g.beginPath();g.moveTo(w*.18,-h*.73);g.lineTo(w*.37,-h*.64);
        g.lineTo(w*.31,-h*.59);g.lineTo(w*.55,-h*.48);g.stroke();
      }
      g.restore();
    }
    g.restore();
  }


  function zeichneHeld(ctx, stil, x, y, hoehe, opt) {
    const o = opt || {};
    const winkel = Number.isFinite(o.winkel) ? o.winkel : o.richtung === -1 ? Math.PI : 0;
    const seite = richtungen[(Math.round(winkel * 2 / Math.PI) + 4) % 4];
    const prefix=o.ritterin?"ritterin-":"ritter-";
    let bild=vorlagen[prefix+seite];
    if(!bild?.naturalWidth) {
      // Während des Ladens darf nur dieselbe Rolle einspringen.
      bild=richtungen.map(r=>vorlagen[prefix+r]).find(b=>b?.naturalWidth);
    }
    if (!bild || !bild.complete || !bild.naturalWidth) {
      return;
    }
    const skala = hoehe / 54;
    const t = o.zeit || 0;
    // Gastansicht: Die Schnappschüsse enthalten Positionen, keine Laufphase.
    let schritt = (o.laufFrame || 0) * 1.26;
    let lauf = o.bewegung ? 1 : 0;
    if (o.fern) {
      let a = schrittDaten.get(ctx);
      if (!a || t < a.t || t - a.t > 0.45) {
        a = {x, y, t, bis:t, phase:0};
        schrittDaten.set(ctx, a);
      }
      const dt = Math.min(0.06, Math.max(0, t-a.t));
      const dist = Math.hypot(x-a.x,y-a.y);
      if (dist > .65 && dist < 60) a.bis = t+.12;
      lauf = t < a.bis ? 1 : 0;
      a.phase += dt * lauf * 14;
      schritt = a.phase;
      a.x=x; a.y=y; a.t=t;
    }
    const hub = Math.abs(Math.sin(schritt)) * lauf;
    const schlag = Math.sin(Math.PI * (o.angriff || 0));
    const dx = Math.cos(winkel), dy = Math.sin(winkel);
    const ladung = Math.min(1, o.aufladen || 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(x,y);
    ctx.scale(skala,skala);
    ctx.save();
    ctx.translate(4.5*dx*schlag,4*dy*schlag-1.9*hub);
    ctx.rotate(.037*Math.sin(schritt)*lauf+.135*dx*schlag);
    ctx.scale(1-.015*hub,1+.019*hub-.045*ladung-.033*schlag);
    if (o.flash) ctx.filter = "brightness(1.85)";
    ctx.drawImage(bild,-24,-440/7.5,48,60);
    ctx.restore();
    if (ladung > .06) {
      ctx.strokeStyle = "rgba(255,224,132,.86)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0,-1,18,6,0,-Math.PI/2,ladung*2*Math.PI-Math.PI/2); ctx.stroke();
    }
    if(o.waffe) ladeBild(o.waffe);
    if (schlag > .02 && o.waffe) {
      ctx.save();
      ctx.translate(0,-20);
      ctx.rotate(winkel+(o.angriff-.5)*2.1+Math.PI/4);
      gegenstand(ctx,o.waffe,18,-2,32);
      ctx.restore();
    }
    if (schlag > .02) {
      ctx.translate(0,-20);
      ctx.rotate(winkel+(o.angriff-.5)*2.1);
      ctx.globalAlpha *= schlag;
      ctx.fillStyle = o.waffe === "holzschwert" ? "#ffedb9" : "#cef6ff";
      ctx.beginPath(); ctx.moveTo(12,-29);
      ctx.bezierCurveTo(41,-18,42,12,16,30);
      ctx.bezierCurveTo(33,8,33,-11,12,-29);
      ctx.fill();
    }
    ctx.restore();
  }

  const begleiterMotive={normal:"magier",maedchen:"einhorn",buben:"drache"};
  function ladeBegleiter(stil) {
    const typ=begleiterMotive[stil]||"magier";
    for(const seite of richtungen) ladeBild(typ+"-"+seite);
    return typ;
  }

  function zeichneBegleiter(g,figur,stil,zeit,variation) {
    const typ=begleiterMotive[stil]||"magier";
    const seite=richtungen[(Math.round(figur.blick*2/Math.PI)+4)%4];
    const bild=ladeBild(typ+"-"+seite);
    if(!bild.naturalWidth) return;
    const zauber=Math.sin(Math.PI*Math.min(1,figur.zauber/.55));
    const schritt=figur.lauf>0?Math.sin(zeit*15):0;
    const schlag=Math.sin(Math.PI*Math.min(1,(figur.besitzer.angriffAnim||0)/.26));
    const groesse=typ==="magier"?34:37;
    const x=figur.x, y=figur.y;
    zeichneSchatten(g,x,y+1,11,3.2,{alpha:.29});
    g.save();
    g.imageSmoothingEnabled=true;
    g.translate(x+Math.cos(figur.blick)*schlag*3,y-Math.abs(schritt)*1.6-zauber*3+Math.sin(figur.blick)*schlag*2);
    g.rotate(schritt*.05+Math.cos(figur.blick)*schlag*.13);
    if(zauber>0) {
      const farbe=figur.id==="heiler"?"#87ffbf":figur.id==="buffer"?"#ffdb78":"#90dfff";
      g.save();g.globalAlpha*=zauber;
      g.strokeStyle=farbe;g.lineWidth=1.6;
      g.beginPath();g.ellipse(0,-6,11+zauber*9,4+zauber*4,0,0,Math.PI*2);g.stroke();
      g.fillStyle=farbe;
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4+zeit*3;
        g.fillRect(17*Math.cos(a),-17+15*Math.sin(a)-zauber*6,2,2);
      }
      g.restore();
    }
    if(variation) g.filter="hue-rotate(32deg)";
    g.drawImage(bild,-groesse*.5,-groesse*376/384,groesse,groesse);
    g.restore();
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

  function musterFuer(g, name, mass) {
    const bild = vorlagen[name];
    if (!g || !bild || !bild.naturalWidth) return null;
    let muster = null;
    try { muster = g.createPattern(bild, "repeat"); } catch (e) { muster = null; }
    // createPattern liefert null, wenn das Bild nicht nutzbar ist. Ein Aufruf
    // auf null beendete bisher die ganze Zeichenschleife (grüne Fläche).
    if (!muster) return null;
    // CanvasPattern.setTransform und DOMMatrix fehlen in alten WebViews; die
    // Textur wird dann unskaliert gekachelt, statt den Aufbau abzubrechen.
    if (typeof muster.setTransform === "function" && typeof DOMMatrix === "function") {
      try { muster.setTransform(new DOMMatrix().scale(mass)); } catch (e) { /* unskaliert kacheln */ }
    }
    return muster;
  }

  // Die Kontur wird nur beim Aufbau des Gebietscanvas berechnet. Überlappende
  // Kreise im selben Pfad bilden auch in engen Kurven eine gemeinsame Maske.
  function naturPfad(g, punkte, boden, seed) {
    const pfadMuster = musterFuer(g, boden.pfad, .48);
    if (!pfadMuster) return;
    const zufall = rngVon(seed ^ 0x514f);
    const laenge = wegLaengeG(punkte);
    const proben = [];
    for (let s=0; s<laenge+4; s+=4) {
      const p = wegPunktG(punkte,Math.min(s,laenge));
      const a = wegPunktG(punkte,Math.max(0,s-24));
      const b = wegPunktG(punkte,Math.min(laenge,s+24));
      const versatz = 4*Math.sin(s/49)+2*Math.cos(s/24);
      const x = (2*p.x+a.x+b.x)/4 + p.nx*versatz;
      const y = (2*p.y+a.y+b.y)/4 + p.ny*versatz;
      const r = 30 + 4*Math.sin(s/68)+2*Math.cos(s/17)+zufall()*1.7;
      proben.push({x,y,r,nx:p.nx,ny:p.ny});
    }
    g.save();
    g.imageSmoothingEnabled = true;
    g.fillStyle = pfadMuster;
    for(let k=7;k>=0;k--){
      g.beginPath();
      for(const p of proben){
        const r = p.r + (k-3)*2;
        g.moveTo(p.x+r,p.y);
        g.arc(p.x,p.y,r,0,Math.PI*2);
      }
      g.globalAlpha = [1,.75,.52,.33,.23,.14,.08,.04][k];
      g.fill();
    }
    g.globalAlpha = .8;
    for(const p of proben){
      if(zufall()<.13){
        const d=(zufall()-.5)*p.r*1.6;
        const x=p.x+p.nx*d,y=p.y+p.ny*d;
        g.fillStyle="#67472788";
        g.beginPath();g.ellipse(x,y,2.4,1.35,.4,0,Math.PI*2);g.fill();
        g.fillStyle="#e9c891";
        g.beginPath();g.ellipse(x,y-.8,1.8,.85,.4,0,Math.PI*2);g.fill();
      }
      if(zufall()<.5){
        const d=(p.r+zufall()*9-3)*(zufall()<.5?1:-1);
        const x=p.x+p.nx*d,y=p.y+p.ny*d;
        for(let i=-1;i<2;i++){
          g.fillStyle = ["#4c681d","#8caa33","#acbf4e"][i+1];
          g.beginPath();g.moveTo(x-1,y);g.quadraticCurveTo(x,y-3,x+i*4,y-3-zufall()*5);
          g.lineTo(x+1,y);g.fill();
        }
      }
    }
    g.restore();
  }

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

  // Die Geländegrafiken sind durchlässig. Treffer- und Sperrzonen
  // werden ausschließlich von der Simulation festgelegt.
  function baeueHintergrund(welt,stil) {
    const id=welt.gebiet, key=id+"|"+stil+"|"+welt.seed;
    aktuellesGebiet=id;
    bereiteBoden(id);
    if(hintergrundCache[key]) return hintergrundCache[key];
    const jetzt = typeof performance !== "undefined" ? performance.now() : Date.now();
    // Nach einem gescheiterten Aufbau höchstens einmal je Sekunde erneut
    // versuchen, statt im Bildtakt immer neue große Flächen anzulegen.
    if (hintergrundFehler && jetzt - letzterHintergrundVersuch < 1000) return null;
    letzterHintergrundVersuch = jetzt;
    const c=document.createElement("canvas");
    c.width=welt.breite; c.height=welt.hoehe;
    const g=c.getContext("2d");
    if(!g) {
      // Speicherdruck oder erschöpfte Kontextzahl: Figuren und Gelände
      // werden weitergezeichnet; der Aufbau wird später erneut versucht.
      hintergrundFehler = true;
      return null;
    }
    try {
      const boden=bodenArten[id], r=rngVon(welt.seed^0x21ae);
      if(!landschaft(g,welt,["#538338","#443b37","#344023","#334659","#65694e","#526065"][id])) {
        hintergrundFehler = true;
        return null;
      }
      if(id) gebietsWeg(g,welt,welt.wegPunkte);
      else if(boden.bereit) naturPfad(g,welt.wegPunkte,boden,welt.seed);
      // Die Becken bremsen genau innerhalb ihrer Wasserlinie.
      for(const b of welt.water||[]) {
        const wasser=vorlagen.tempelbecken;
        if(wasser?.naturalWidth) g.drawImage(wasser,b.x-b.rx*1.13,b.y-b.ry*1.13,b.rx*2.26,b.ry*2.26);
      }
      for(const z of welt.wind||[]){
        g.save();g.strokeStyle="#d7f6ff";
        for(let i=0;i<38;i++){
          const x=z.x+(r()-.5)*z.rx*1.6,y=z.y+(r()-.5)*z.ry*1.6;
          if(Math.hypot((x-z.x)/z.rx,(y-z.y)/z.ry)>.72)continue;
          g.lineWidth=1+r();g.globalAlpha=.16+r()*.36;
          g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+12,y+z.dy*.36,x+z.dx*.76,y+z.dy*.76);g.stroke();
        }
        g.restore();
      }
      lagerBoden(g,welt);
      const a=welt.arena, bild=vorlagen["arena-"+id];
      if(bild && bild.naturalWidth) g.drawImage(bild,a.x-310,a.y-266,600,526);
      hintergrundFehler = false;
      merkeHintergrund(key,c);
      return c;
    } catch (e) {
      hintergrundFehler = true;
      const meldung = String(e && e.message || e);
      if (meldung !== letzteHintergrundMeldung) {
        letzteHintergrundMeldung = meldung;
        console.error("Gecko Reborn: Hintergrund nicht aufgebaut:", e);
      }
      return null;
    }
  }

  function gefahr(g,id,x,y,r,alpha) {
    const bild=ladeBild("gefahr-"+id);
    if(!bild.naturalWidth) return;
    g.save();g.globalAlpha*=alpha;
    g.drawImage(bild,x-r,y-r,2*r,2*r);
    g.restore();
  }

  function basaltAnteil(o) {
    return rngVon((o.x*3971 ^ o.y*13291) >>> 0)();
  }
  // Der Cache gehört zur konkreten Welt. Die Spiellogik und ihr Zufallsgenerator bleiben unabhängig.
  const pflanzenCache = new WeakMap();
  const staemme = [
    ["eiche","birke","tanne"], ["brandbaum"],
    ["wurzelbaum","baumstumpf"], [],
    ["baumstumpf"], ["kuestenstrauch","tanne","brandbaum"]
  ];
  const unterholz = [
    ["busch","bluetenstrauch","farn","fliegenpilze","pfifferlinge","wildblumen"],
    [], ["leuchtpilze","farn"], ["leuchtpilze"],
    ["busch","bluetenstrauch","farn","wildblumen"], ["kuestenstrauch"]
  ];
  const hoehen = {busch:38,bluetenstrauch:42,farn:28,schilf:42,fliegenpilze:20,
    pfifferlinge:18,leuchtpilze:26,wildblumen:22,kuestenstrauch:38};
  const torBild=["waldtor","runentor","runentor","runentor","runentor","waldtor"];
  const licht={waldaltar:"#bcff86",lavaaltar:"#ff6926",kristallschrein:"#d294ff",
    runentor:"#69faff",runenkreis:"#9fe8ff"};
  // Die Bodenmaske wird nur beim Aufbau des Gebietshintergrunds erzeugt.
  function lagerBoden(g,welt) {
    const m=document.createElement("canvas");
    m.width=600;m.height=welt.schmiede?490:440;
    const c=m.getContext("2d");
    c.translate(300,220);
    function fleck(x,y,b,h) {
      c.save();c.translate(x,y);c.scale(b,h);
      const grad=c.createRadialGradient(0,0,.24,0,0,1);
      grad.addColorStop(0,"#fff");grad.addColorStop(.64,"#ffffffb0");grad.addColorStop(1,"#ffffff00");
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    }
    fleck(0,0,275,177);
    for(const o of welt.lagerDeko) fleck(o.dx,o.dy,o.h*.65+35,o.h*.42+27);
    const erde=vorlagen.erdpfad;
    c.globalCompositeOperation="source-in";
    c.fillStyle=(erde && erde.naturalWidth ? musterFuer(c,"erdpfad",.52) : null) || "#996840";
    c.fillRect(-300,-220,m.width,m.height);
    g.save();
    g.globalAlpha=welt.gebiet===0 ? .95 : .53;
    g.drawImage(m,welt.lager.x-300,welt.lager.y-220);
    g.restore();
    m.width=m.height=1;
  }

  const beuteBilder={gold:"gold",glut:"edelstein",heilung:"heiltrank",waffe:"schwert",ruestung:"ruestung"};
  for(const name of [...Object.values(beuteBilder),"truhe-zu","truhe-offen","lagerfeuer"]) ladeBild(name);
  function gegenstand(g,name,x,y,h) {
    const bild=ladeBild(beuteBilder[name]||name);
    if(!bild.naturalWidth) return false;
    const b=h*bild.naturalWidth/bild.naturalHeight;
    g.save();
    g.imageSmoothingEnabled=true;
    g.drawImage(bild,x-b/2,y-h,b,h);
    g.restore();
    return true;
  }

  function feuer(g,p,t) {
    const flackern=.55*Math.sin(t*7)+.3*Math.sin(t*11.7)+.15*Math.sin(t*4);
    const gl=g.createRadialGradient(0,-14,7,0,-14,106+flackern*5);
    gl.addColorStop(0,"#ffb03d80");gl.addColorStop(.55,"#ff962130");gl.addColorStop(1,"#ff801000");
    g.fillStyle=gl;g.fillRect(-115,-130,230,230);
    g.drawImage(p.bild,-p.b/2,-p.h,p.b,p.h);
    // Nur die Flammenspitzen bewegen sich. Die Steine bleiben am Boden.
    g.save();
    g.beginPath();g.rect(-p.b*.28,-p.h-5,p.b*.56,p.h*.44+5);g.clip();
    g.globalAlpha*=.46;
    g.drawImage(p.bild,-p.b/2+flackern,-p.h-flackern*3,p.b,p.h+flackern*3);
    g.restore();
    for(let i=0;i<4;i++) {
      const u=(t*.24+i*.25)%1;
      const x=8*Math.sin(5*u+i)+13*u,y=-53-74*u;
      const rauch=g.createRadialGradient(x,y,0,x,y,7+14*u);
      rauch.addColorStop(0,"rgba(227,219,206,"+(.15*Math.sin(Math.PI*u))+")");
      rauch.addColorStop(1,"rgba(227,219,206,0)");
      g.fillStyle=rauch;g.fillRect(x-22,y-22,44,44);
      const v=(t*.59+i*.25)%1;
      g.fillStyle="rgba(255,208,92,"+(.86*(1-v))+")";
      g.fillRect(Math.sin(i*9+v*5)*11,-29-62*v,1.8,2.4);
    }
  }


  function bauwerke(welt,liste) {
    const id=welt.gebiet, weg=welt.wegPunkte, r=rngVon(welt.seed^0x615748);
    function bau(name,x,y,h,extra={}) {
      const e={x,y,h,bild:ladeBild(name),name,fuss:.5,spiegel:1,...extra};
      liste.push({art:"pflanze",y:e.boden?-Infinity:y,e});
      return e;
    }
    function bruecke(i,holz) {
      const a=weg[i], b=weg[i+1];
      const winkel=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const x=(a[0]+b[0])/2, y=(a[1]+b[1])/2;
      const name=holz?"holzbruecke":"steinbruecke";
      const e=bau(name,x,y,97,{boden:true,winkel,bruecke:true});
      liste.push({art:"pflanze",y:y+17,e:{...e,boden:false,vorn:true}});
    }
    for (const o of welt.lagerDeko) {
      const e=bau(o.name,o.x,o.y,o.h,{boden:o.name==="schlafdecken"});
      if(o.name==="schmied-unten" || o.name==="amboss") e.schmiede=welt.schmiede;
      if(o.name==="schmied-unten") {
        for(const seite of richtungen) ladeBild("schmied-"+seite);
      }
    }
    const t=welt.tor;
    if(id===2) bau("wurzelbogen",t.x-4,t.y+15,166);
    if(id!==5) bau(torBild[id],t.x,t.y+12,146,{tor:true});
    const lager=welt.lager;
    if (id<3 || id===5) bau("wegweiser",lager.x+249,lager.y-65,99,
      {hin:welt.abschnitte?.[1]?.name || "Klippen",zurueck:"Lager"});
    if (id===0 || id===3 || id===4 || id===5) {
      const segmente=[[8,16],[],[],[3,7],[7,11],[3,7]][id];
      for(const i of segmente) bruecke(i,id===0||id===5);
    }
    if (id===4) {
      const a=welt.arena;
      bau("tempelruine",a.x,a.y-197,157);
      bau("steintreppe",a.x,a.y+235,76,{boden:true});
    }
    for(const ort of welt.orte) {
      bau(ort.id,ort.x,ort.y,ort.h,{boden:ort.id==="runenkreis"});
    }
    for(const a of (welt.abschnitte||[]).slice(1)) {
      if(["hain","schlund","hof"].includes(a.art)) continue;
      const q=wegPunktG(weg,a.t0*wegLaengeG(weg));
      bau("wegweiser",q.x+q.nx*91,q.y+q.ny*91,93,{hin:a.name,zurueck:"Lager"});
    }
    for(const o of welt.objekte) {
      if(o.art==="saeule" && (id===4 || id===2)) {
        const name=id===4 && o.r>21?"ruinenmauer":r()<.48?"saeulenrest":"saeule";
        bau(name,o.x,o.y,o.r*(name==="saeule"?4.6:name==="ruinenmauer"?2.24:3.3));
      } else if (ruinenRest(id,o)) {
        bau(id===1?"saeulenrest":"ruinenmauer",o.x,o.y,id===1?Math.max(58,o.r*2.35):Math.max(45,o.r*1.65));
      }
    }
  }

  function ruinenRest(id,o) {
    return (id===1 || id===5) && o.art==="stein" && Math.floor(o.x+o.y)%4===0;
  }

  function zeichneBruecke(g,p) {
    g.rotate(p.winkel);
    const y=p.name==="holzbruecke"?-.51:-.32;
    if (!p.vorn) {
      g.fillStyle="rgba(21,13,6,.22)";
      g.beginPath();g.ellipse(0,20,p.b*.48,22,0,0,2*Math.PI);g.fill();
    } else {
      // Nur die vordere Kante liegt vor den Füßen der Figur.
      g.beginPath();g.rect(-p.b/2,13,p.b,p.h);g.clip();
    }
    g.drawImage(p.bild,-p.b/2,y*p.h,p.b,p.h);
  }

  function beschrifte(g,p) {
    g.textAlign="center";
    g.textBaseline="middle";
    g.font="bold 11px Atkinson Hyperlegible, sans-serif";
    g.lineWidth=2.4;
    g.strokeStyle="#392213";
    g.fillStyle="#fff6d8";
    for(const [text,x,y] of [[p.hin,.045,-.68],[p.zurueck,-.05,-.46]]) {
      g.strokeText(text,p.b*x,p.h*y,p.b*.74);
      g.fillText(text,p.b*x,p.h*y,p.b*.74);
    }
  }


  const felsarten = [
    ["moosfindling","moosfelsen","totholz"],
    ["obsidian","lavastein","vulkanfels"],
    ["moosfelsen","moosfindling","totholz"],
    ["kristall-blau","kristall-violett","bergkristall"],
    ["moosfindling","moosfelsen"],
    ["kuestenfelsen","schiefer"]
  ];

  function gelaende(welt,setze,frei,seen) {
    const id=welt.gebiet, r=rngVon(welt.seed ^ 0x75af314);
    const arten=felsarten[id];
    // Nur bereits feste Objekte tragen große Motive. Der Fußpunkt bleibt am Kollisionszentrum.
    for (const o of welt.objekte) {
      if (ruinenRest(id,o)) continue;
      let name, faktor;
      if (id===1 && o.art==="baum" && basaltAnteil(o)>.24) {
        name=r()<.5?"basaltgruppe":"obsidian";
        faktor=2.15;
      } else if (id===1 && o.art==="saeule") {
        name="basaltgruppe";
        faktor=2.45;
      } else if (id===3 && (o.art==="baum" || o.art==="kristall" || o.art==="saeule")) {
        name=arten[Math.floor(r()*arten.length)];
        faktor=o.art==="baum"?2.05:1.75;
      } else if (id===5 && o.art==="kristall") {
        name="schiefer";
        faktor=1.6;
      } else if (o.art==="stein") {
        name=id===3?"bergkristall":arten[Math.floor(r()*arten.length)];
        faktor=id<3?1.46:1.24;
      } else continue;
      setze(name,o.x,o.y,Math.min(104,o.r*faktor));
    }

    const versuche=[165,0,65,215,60,220][id];
    for (let i=0;i<versuche;i++) {
      const x=50+r()*(welt.breite-100), y=70+r()*(welt.hoehe-130);
      if (!frei(x,y) || seen.some(t=>Math.hypot((x-t.x)/(t.rx+20),(y-t.y)/(t.ry+20))<1)) continue;
      if (id===5) {
        if (r()<.32) setze("treibholz",x,y,22+r()*16);
        else setze("muscheln",x,y,12+r()*9);
      } else setze(id===3?"geroll":"steingruppe",x,y,13+r()*10);
    }
  }


  function pflanzenPlan(welt) {
    const id = welt.gebiet, r = rngVon(welt.seed ^ 0x3287cd), liste = [];
    const objekte = welt.objekte || [];
    function setze(name,x,y,h) {
      const e = {x,y,h:h*(.92+r()*.16),bild:ladeBild(name),spiegel:r()<.5?-1:1,
        fuss:name==="brandbaum" ? .40:name==="wurzelbogen" ? .32:name==="kuestenstrauch" ? .42:.5};
      liste.push({art:"pflanze",y,e});
    }
    for (const o of objekte) {
      if (o.art !== "baum" || !staemme[id].length) continue;
      const wahl = id===1 ? basaltAnteil(o) : r();
      // Ein Teil der Basaltsäulen bleibt als vulkanisches Gestein stehen.
      if (id===1 && wahl>.24) continue;
      const index = id===1 ? 0 : id===2 ? (wahl<.84?0:1) :
        id===5 ? (wahl<.68?0:wahl<.84?1:2) : Math.floor(wahl*staemme[id].length);
      const name = staemme[id][index];
      const faktor = name==="baumstumpf"?1.26:name==="wurzelbogen" || name==="kuestenstrauch"?1.7:3.35;
      setze(name,o.x,o.y,Math.min(162,o.r*faktor));
    }
    function frei(x,y) {
      return !welt.orte.some(o=>Math.hypot(o.x-x,o.y-y)<100) && abstandLinie(welt.wegPunkte,x,y)>74 &&
        Math.hypot(x-welt.lager.x,y-welt.lager.y)>290 &&
        Math.hypot(x-welt.arena.x,y-welt.arena.y)>345 &&
        Math.hypot(x-welt.tor.x,y-welt.tor.y)>95 &&
        !objekte.some(o=>Math.abs(o.x-x)<46 && Math.abs(o.y-y)<34) &&
        !(welt.chests||[]).some(o=>Math.hypot(o.x-x,o.y-y)<62);
    }
    const seen = (welt.water||[]).concat(welt.lava||[]);
    const anzahl = [640,0,395,55,360,120][id];
    for (let i=0;i<anzahl;i++) {
      const x=45+r()*(welt.breite-90),y=60+r()*(welt.hoehe-110);
      if (!frei(x,y) || seen.some(t=>Math.hypot((x-t.x)/(t.rx+12),(y-t.y)/(t.ry+12))<1)) continue;
      const arten=unterholz[id], name=arten[Math.floor(r()*arten.length)];
      setze(name,x,y,hoehen[name]);
    }
    gelaende(welt,setze,frei,seen);
    bauwerke(welt,liste);
    pflanzenCache.set(welt,liste);
    return liste;
  }

  function vegetation(welt,liste,x,y,b,h) {
    for (const d of pflanzenCache.get(welt)||pflanzenPlan(welt)) {
      const p=d.e;
      const rand=p.bruecke?104:16;
      if (!p.bild.width || p.y<y-rand || p.y-p.h>y+h) continue;
      p.b=p.h*p.bild.width/p.bild.height;
      if (p.x+p.b<x || p.x-p.b>x+b) continue;
      liste.push(d);
    }
  }

  function amAmboss(g,p) {
    const a=p.schmiede, schlag=a.phase;
    if(p.name==="amboss") {
      g.drawImage(p.bild,-p.b/2,-p.h*.94,p.b,p.h);
      if(schlag>=0 && schlag<.38) {
        const u=schlag/.38;
        g.globalAlpha*=1-u;
        g.fillStyle="#ffcf69";
        for(let i=0;i<5;i++){
          const dx=(i-2)*9*u;
          const dy=u*(u*27-28-(i%3)*7);
          g.fillRect(dx,-p.h*.87+dy,1.8,2.4);
        }
      }
      return;
    }
    const bild=vorlagen["schmied-"+a.blick];
    const b=bild.naturalWidth?bild.naturalWidth*p.h/bild.naturalHeight:p.b;
    if(schlag>=-.19 && schlag<.27){
      const hub=1-Math.abs(schlag)/(schlag<0 ? .19 : .27);
      g.translate(hub*3,0);
      g.rotate(.12*hub);
    }
    g.drawImage(bild.naturalWidth?bild:p.bild,-b/2,-p.h*.99,b,p.h);
  }

  function zeichnePflanze(g,p,ziele,zeit) {
    const links=p.x-p.b*(p.spiegel===1?p.fuss:1-p.fuss);
    const verdeckt=!p.boden && ziele.some(z=>z && (!p.tor || z.x!==p.x || z.y!==p.y-12) && z.y<=p.y+3 && z.y>p.y-p.h-12 &&
      z.x>links-12 && z.x<links+p.b+12);
    g.save();
    g.translate(p.x,p.y);
    if (p.bruecke) {
      zeichneBruecke(g,p);
      g.restore();
      return;
    }
    g.scale(p.spiegel,1);
    if (licht[p.name] && !p.tor) {
      const cy=-p.h*.62, radius=p.h*.71;
      const glanz=g.createRadialGradient(0,cy,0,0,cy,radius);
      glanz.addColorStop(0,licht[p.name]+"66");
      glanz.addColorStop(1,licht[p.name]+"00");
      g.fillStyle=glanz;
      g.fillRect(-radius,cy-radius,radius*2,radius*2);
    }
    g.fillStyle="rgba(23,16,6,.22)";
    g.beginPath();
    g.ellipse(0,0,p.b*.31,p.h*.062,0,0,Math.PI*2);
    g.fill();
    if (verdeckt) g.globalAlpha*=p.tor ? .70 : p.name ? .48 : .28;
    if(p.schmiede) amAmboss(g,p);
    else if(p.name==="lagerfeuer") feuer(g,p,zeit||0);
    else g.drawImage(p.bild,-p.b*p.fuss,-p.h*.94,p.b,p.h);
    if(p.name==="schmiedeofen"){
      g.globalCompositeOperation="lighter";
      g.globalAlpha*=.45+.08*Math.sin(zeit*6)+.05*Math.cos(zeit*13);
      g.drawImage(glutSchein,-p.b*.44,-p.h*.62,p.b*.48,p.h*.54);
    }
    if(p.hin) beschrifte(g,p);
    g.restore();
  }



  function zeichneHintergrund(ctx, welt, stil, kamera) {
    var bild = baeueHintergrund(welt, stil);
    // Selbstheilung: Ist das Bild verworfen (transparent), wird es neu
    // aufgebaut. Die Probe kostet höchstens einmal je Sekunde ein Pixel.
    var jetzt = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (bild && jetzt - letzteHintergrundPruefung > 1000) {
      letzteHintergrundPruefung = jetzt;
      if (!hintergrundGesund(bild)) {
        hintergrundCache = {};
        bild = baeueHintergrund(welt, stil);
      }
    }
    ctx.imageSmoothingEnabled = true;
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
    g.imageSmoothingEnabled = true;
    for (const [name,x,y,hoehe] of [["birke",w*.18,h*.75,83],["eiche",35,h*.78,117],["tanne",w-46,h*.84,132]]) {
      const bild=ladeBild(name);
      if (!bild.complete) bild.onload=()=>zeichneVorschau(canvas,canvas.dataset.vorschauStil);
      if (!bild.naturalWidth) continue;
      zeichnePflanze(g,{bild,x,y,h:hoehe,b:hoehe*bild.naturalWidth/bild.naturalHeight,spiegel:1,fuss:.5},[]);
    }
    if(!gegenstand(g,"lagerfeuer",w*.46,h*.87,39))
      vorlagen.lagerfeuer.onload=()=>zeichneVorschau(canvas,canvas.dataset.vorschauStil);
    // Gecko
    zeichneSchatten(g, w * 0.62, h * 0.9, 18, 5);
    zeichneHeld(g,stil,w*.62,h*.89,50,{winkel:Math.PI/2});
    const vorschauBild = vorlagen["ritter-unten"];
    canvas.dataset.vorschauStil = stil;
    if (!vorschauBild.complete) vorschauBild.onload = () => zeichneVorschau(canvas,canvas.dataset.vorschauStil);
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
    paletten: PALETTEN,
    farbe: farbe,
    weltFarben: weltFarben,
    zeichneFigur: zeichneFigur,
    monster, bereiteGegner,
    zeichneHeld: zeichneHeld, zeichneBegleiter, ladeBegleiter,
    zeichneSchatten: zeichneSchatten,
    vegetation, zeichnePflanze, gegenstand, gefahr,
    zeichneHintergrund: zeichneHintergrund,
    zeichneVorschau: zeichneVorschau,
    partikelfarbe: partikelfarbe,
    hintergrundLeeren: function () { hintergrundCache = {}; }
  };
})();
