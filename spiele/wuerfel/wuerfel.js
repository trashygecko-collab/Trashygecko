// Anzeige für W6. Keine Spielregeln, keine Zufallswürfe.
window.TGWuerfel=(()=>{
 const farben={Elfenbein:['#f5e8ca','#231e1a'],Rose:['#f29ab5','#48132e'],Graphit:['#353940','#fffaf0'],Rubin:['#b21e35','#fff5dc'],Saphir:['#22549b','#fffaf0'],Smaragd:['#13735c','#fffae5'],Flieder:['#bea2ed','#301748']}
 const muster=['','4','08','048','0268','02468','023568']
 const cache=new Map(), N=288
 const rgb=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16))
 function flaeche(farbe,augen){
  const [basis,punkt]=[farbe,augen].map(rgb)
  const c=document.createElement('canvas');c.width=c.height=N
  const g=c.getContext('2d'),im=g.createImageData(N,N),d=im.data
  let seed=812
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bell=x=>Math.exp(-x*x)
  for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++,k+=4){
   let x=(i+.5)*2/N-1,y=(j+.5)*2/N-1
   const a=Math.abs(x)-.705,b=Math.abs(y)-.705,u=Math.max(0,a),v=Math.max(0,b),h=Math.sqrt(u*u+v*v)
   const edge=.275-h-Math.min(0,Math.max(a,b))
   if(edge<0)continue
   const dir=h?(-.58*Math.sign(x)*u-.81*Math.sign(y)*v)/h:0
   let bevel=Math.max(0,1-edge/.169)
   let light=.996-.058*x-.084*y+bevel*(dir*.46-.27)
   let spec=bell((edge-.086)/.027)*Math.max(0,dir)*116+bell((edge-.023)/.012)*38
   spec+=bell((x+.54)/.44)*bell((y+.76)/.29)*38+bell((x-.59)/.34)*bell((y-.82)/.12)*13
   spec+=(rand()-.5)*8+2*Math.sin(16*x+3*y)*Math.sin(13*y)
   for(let l=0;l<3;l++)d[k+l]=basis[l]*light+spec
   d[k+3]=255*Math.min(1,edge*N/2)
  }
  g.putImageData(im,0,0)
  g.globalCompositeOperation='source-atop'
  for(let i=0;i<130;i++){
   let x=rand()*N,y=rand()*N,t=rand()*6.28,len=rand()**3*44+3
   g.beginPath();g.moveTo(x,y);g.lineTo(x+len*Math.cos(t),y+len*Math.sin(t))
   g.lineWidth=.35+rand()*.65;g.strokeStyle=rand()<.6?'#ffffff49':'#150d0419';g.stroke()
  }
  g.globalCompositeOperation='source-over'
  const p=document.createElement('canvas');p.width=p.height=64
  const z=p.getContext('2d'),m=z.createImageData(64,64)
  for(let j=0,k=0;j<64;j++)for(let i=0;i<64;i++,k+=4){
   const x=(i-31.5)/28,y=(j-31.5)/28,r=Math.hypot(x,y),t=(.55*x+.84*y)/(r||1)
   const wall=r>.91
   let light=wall?.79+.4*t:.87+.38*t*r-.57*r**5
   let shine=wall?Math.max(0,t)*124:bell((r-.7)/.16)*Math.max(0,t)*54+bell((x-.24)/.28)*bell((y-.57)/.12)*39
   for(let l=0;l<3;l++)m.data[k+l]=(wall?basis:punkt)[l]*light+shine
   m.data[k+3]=255*Math.min(1,(1.075-r)*28)
  }
  z.putImageData(m,0,0)
  return [c,p]
 }
 function grund(canvas,farbe){
  let paar=Array.isArray(farbe)?farbe:farben[farbe]
  if(!paar||paar.length!==2||!paar.every(s=>/^#[0-9a-f]{6}$/i.test(s)))throw TypeError('Farbpaar fehlt')
  const key=paar.join('')
  if(!cache.has(key)){
   if(cache.size>=12)cache.delete(cache.keys().next().value)
   cache.set(key,flaeche(...paar))
  }
  const [c,p]=cache.get(key)
  canvas.width=canvas.height=N
  const g=canvas.getContext('2d');g.drawImage(c,0,0)
  return [g,p]
 }
 function zeichne(canvas,wert,farbe='Elfenbein',variante=0){
  if(!Number.isInteger(wert)||wert<1||wert>6)throw RangeError('W6 braucht 1 bis 6')
  delete canvas.dataset.w6;
  const [g,p]=grund(canvas,farbe)
  for(let n of muster[wert]){
   let x=n%3,y=Math.floor(n/3)
   if(variante%2&&[2,3].includes(wert))x=2-x
   g.drawImage(p,112+(x-1)*76,112+(y-1)*76)
  }
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Würfel '+wert)
 }
  // Leere Plätze zeigen nur das Material. zeichnen() bleibt strikt bei 1–6.
  function aktualisieren(canvas, wert, farbe, index = 0) {
    const key = [wert, farbe, index % 2].join(":");
    if (canvas.dataset.w6 === key) return;
    if (wert === 0) {
      grund(canvas, farbe);
      canvas.removeAttribute("aria-label");
    } else {
      zeichne(canvas, wert, farbe, index);
    }
    canvas.dataset.w6 = key;
    canvas.dataset.augen = String(wert);
  }

  const vorgaben = {normal:"Elfenbein", klassisch:"Elfenbein", maedchen:"Rose", buben:"Graphit"};
  const auswahl = new Map();
  function farbwahl(stil, name) {
    const key = "tg-wuerfel-" + (stil === "klassisch" ? "normal" : stil);
    if (name !== undefined) {
      if (!Object.hasOwn(farben, name)) throw new TypeError("Unbekannte Würfelfarbe");
      auswahl.set(key, name);
      try { localStorage.setItem(key, name); } catch { /* lokal im Speicher */ }
    }
    if (!auswahl.has(key)) {
      try { auswahl.set(key, localStorage.getItem(key)); } catch { /* Standard */ }
    }
    const wahl = auswahl.get(key);
    return Object.hasOwn(farben, wahl) ? wahl : vorgaben[stil] || "Elfenbein";
  }
  function stilFarbe(stil) {
    return farbwahl(stil || "klassisch");
  }
  function alleFaerben(wurzel, stil, name) {
    const farbe = name || stilFarbe(stil);
    const ziel = wurzel && typeof wurzel.querySelectorAll === "function" ? wurzel : document;
    const liste = ziel.querySelectorAll("canvas.tg-w6[data-augen]");
    for (let i = 0; i < liste.length; i++) {
      const c = liste[i];
      const wert = Number(c.dataset.augen);
      aktualisieren(c, Number.isInteger(wert) ? wert : 0, farbe, i);
    }
  }
  return Object.freeze({zeichnen:zeichne, aktualisieren, farben, farbwahl, stilFarbe, alleFaerben});
})();