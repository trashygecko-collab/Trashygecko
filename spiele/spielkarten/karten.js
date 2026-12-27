/* Gemeinsame Anzeige. Spielwerte und Ereignisse bleiben beim aufrufenden Spiel. */
(() => {
  "use strict";
  const basis = new URL("bilder/", document.currentScript.src);
  const farben = {"♥":"herz","♦":"karo","♠":"pik","♣":"kreuz"};
  const hof = {B:"bube",J:"bube",D:"dame",Q:"dame",K:"koenig"};
  const stile = ["normal","maedchen","buben"];
  const root = document.documentElement;
  function auswahl(stil, nr) {
    if (!stile.includes(stil)) throw new RangeError("Stil");
    const key = "tg.karten.ruecken." + stil;
    try {
      if (nr === undefined) nr = Number(localStorage.getItem(key)) || 1;
      else if ([1,2,3,4].includes(nr)) localStorage.setItem(key, nr);
    } catch { /* Auch ohne Speicher spielbar. */ }
    if (![1,2,3,4].includes(nr)) nr = 1;
    root.style.setProperty("--tg-back-" + stil, 'url("' + basis + stil + "-" + nr + '.webp")');
    return nr;
  }
  stile.forEach(s => auswahl(s));
  function bild(name, klasse, pos = "") {
    return '<img draggable="false" alt="" class="tg-' + klasse + '" style="' + pos +
      '" src="' + basis + name + '.webp">';
  }
  function augen(n, f) {
    const punkte = [];
    if (n <= 3) punkte.push([50,22],[50,78]);
    else {
      const reihen = n >= 9 ? [21,40,60,79] : n >= 6 ? [21,50,79] : [21,79];
      for (const y of reihen) punkte.push([35,y],[65,y]);
    }
    if ([3,5,9].includes(n)) punkte.push([50,50]);
    if (n === 7 || n === 8) punkte.push([50,34]);
    if (n === 8) punkte.push([50,66]);
    if (n === 10) punkte.push([50,30],[50,70]);
    return punkte.map(([x,y]) => bild("symbol-"+f,"auge","left:"+x+"%;top:"+y+"%;transform:translate(-50%,-50%) rotate("+(y>50?180:0)+"deg)")).join("");
  }
  function html(rang, farbe, variante = 0) {
    const f = farben[farbe] || farbe;
    const r = String(rang).toUpperCase();
    const joker = r === "JOKER";
    const rot = joker ? !(variante % 2) : f === "herz" || f === "karo" || (!f && r === "A");
    if (!joker && (!/^(?:[2-9]|10|[ABDJQK])$/.test(r) || (f && !Object.values(farben).includes(f)))) throw new RangeError("Karte");
    const ton = rot ? "rot" : "schwarz";
    const symbol = f && !joker ? bild("kompakt-"+f,"zeichen") : "";
    const glyphe = joker ? "" : bild(ton+"-"+r.toLowerCase(),"rang");
    const ecke = glyphe + symbol;
    const mitte = joker ? bild("joker-"+ton,"hof") :
      !f ? bild(ton+"-"+r.toLowerCase(),"ass") :
      hof[r] ? bild(hof[r]+"-"+f,"hof") :
      r === "A" ? bild("ecke","zier")+bild("ecke","zier2")+bild("symbol-"+f,"ass") : augen(+r,f);
    const label = joker ? "Joker" : r + " " + (f || "");
    return '<tg-blatt role="img" aria-label="'+label+'" class="tg-'+ton+(joker?" tg-joker":!f?" tg-ohne":"")+'">'+
      '<tg-voll>'+bild("rahmen-1","rahmen")+'<tg-index>'+ecke+'</tg-index>'+mitte+
      '<tg-index>'+ecke+'</tg-index></tg-voll><tg-klein><tg-wert>'+(joker?"★":r)+'</tg-wert>'+
      symbol+(joker ? bild("joker-"+ton,"mini") : f ? bild("kompakt-"+f,"mini") : "")+
      '</tg-klein></tg-blatt>';
  }
  window.TGKarten = Object.freeze({html, auswahl});
})();