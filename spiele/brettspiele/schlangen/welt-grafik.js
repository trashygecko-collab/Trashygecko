/* Grafische Welt von Schlangen und Leitern. Die Nummern und Verbindungen
   sind Darstellung; die Zugregeln und Serverstände bleiben beim Spiel. */
(() => {
  "use strict";
  const W = 1000, H = 1060;
  // Aus den gelieferten Bildern bei 1024 px abgelesene Oberkanten der
  // neun Ablagen sowie des Bodens. Die Figuren stehen dicht darüber.
  const welten = {
    normal: { reihen: [940,850,764,679,590,499,409,319,228,141], links: 111, rechts: 912 },
    maedchen: { reihen: [978,909,803,700,600,506,410,320,226,140], links: 95, rechts: 932 },
    buben: { reihen: [986,922,806,699,603,508,414,323,231,144], links: 62, rechts: 962 }
  };
  function feld(n, stil) {
    const w = welten[stil] || welten.normal;
    const r = Math.floor((n - 1) / 10);
    const c = (r % 2) ? 9 - (n - 1) % 10 : (n - 1) % 10;
    return {
      x: (w.links + (c + .5) * (w.rechts - w.links) / 10) * W / 1024,
      y: w.reihen[r] * W / 1024 - 20
    };
  }
  const cache = new Map();
  function bild(name) {
    if (!cache.has(name)) {
      cache.set(name, new Promise((resolve,reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error("Grafik fehlt: "+name));
        im.src = name+".webp";
      }));
    }
    return cache.get(name);
  }
  function linear(a,b,n=64){
    return Array.from({length:n+1},(_,i)=>({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n}));
  }
  function kurve(a,b,idx) {
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
    const nx=-dy/L,ny=dx/L,amp=Math.min(48,L*.16);
    const wellen=L>400?2:L>180?1.5:1;
    const p=[];
    for(let i=0;i<=100;i++){
      const t=i/100,phase=(idx%2?Math.PI:0);
      const q=amp*Math.sin(Math.PI*t)*Math.sin(2*Math.PI*wellen*t+phase);
      p.push({x:Math.max(32,Math.min(968,a.x+dx*t+nx*q)),
              y:Math.max(35,Math.min(970,a.y+dy*t+ny*q))});
    }
    p[0]=a;p[p.length-1]=b;return p;
  }
  function strecke(p){
    const l=[0];
    for(let i=1;i<p.length;i++) l.push(l[i-1]+Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y));
    return l;
  }
  function punkt(p,l,d){
    d=Math.max(0,Math.min(l.at(-1),d));let i=1;
    while(i<l.length-1&&l[i]<d)i++;
    const a=p[i-1],b=p[i],f=(d-l[i-1])/(l[i]-l[i-1]||1);
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
  }
  // Gleichmäßige Abstände für die bestehende Figurenanimation.
  function gleichmaessig(p,n=80){
    const l=strecke(p);return Array.from({length:n+1},(_,i)=>punkt(p,l,l.at(-1)*i/n));
  }
  function verbindungen(sp,stil){
    const leitern=(sp.leitern||[]).map(([start,ziel],i)=>{
      const a=feld(start,stil),b=feld(ziel,stil),key="leiter-"+stil+"-"+(i%3+1);
      const L=Math.hypot(a.x-b.x,a.y-b.y);
      return {art:"leiter",start,ziel,key,a,b,punkte:linear(a,b),rungCount:Math.max(2,Math.round(L/26))};
    });
    const schlangen=(sp.schlangen||[]).map(([start,ziel],i)=>{
      const a=feld(start,stil),b=feld(ziel,stil),key="schlange-"+stil+"-"+(i%4+1);
      return {art:"schlange",start,ziel,key,a,b,punkte:gleichmaessig(kurve(a,b,i))};
    });
    return {leitern,schlangen};
  }
  async function leiter(ctx,v) {
    const [oben,mitte,unten]=await Promise.all(["oben","mitte","unten"].map(t=>bild(v.key+"-"+t)));
    const dx=v.a.x-v.b.x,dy=v.a.y-v.b.y,L=Math.hypot(dx,dy)||1;
    // Endstücke behalten ihre Proportionen. Ein Mittelstück enthält eine
    // ganze Sprosse; die Anzahl richtet sich nach der realen Verbindungslänge.
    const bw=Math.min(44,L*.62);
    const s=bw/oben.width,oh=oben.height*s,uh=unten.height*s,mh=mitte.height*s;
    const rest=Math.max(1,L-oh-uh),n=Math.max(1,Math.round(rest/mh));
    const teil=rest/n;
    ctx.save();ctx.translate(v.b.x,v.b.y);ctx.rotate(Math.atan2(-dx,dy));
    ctx.drawImage(oben,-bw/2,0,bw,oh);
    for(let j=0;j<n;j++)ctx.drawImage(mitte,-bw/2,oh+j*teil-.35,bw,teil+.7);
    ctx.drawImage(unten,-bw/2,L-uh-.3,bw,uh+.3);
    ctx.restore();
    v.rungCount=n+2;
  }
  async function schlange(ctx,v) {
    const [kopf,body,tail]=await Promise.all(["kopf","koerper","schwanz"].map(t=>bild(v.key+"-"+t)));
    const meta=SCHLANGEN_MODULE[v.key],p=v.punkte,l=strecke(p),L=l.at(-1);
    const width=Math.min(81,Math.max(48,L*.58)),ks=width/kopf.width;
    const offset={x:(meta.neck[0]-meta.head[0])*ks,y:(meta.neck[1]-meta.head[1])*ks};
    const hals=Math.min(L*.3,Math.hypot(offset.x,offset.y));
    const next=punkt(p,l,Math.min(L,hals+6));
    const angle=Math.atan2(next.y-v.a.y,next.x-v.a.x)-Math.atan2(offset.y,offset.x);
    const neck={x:v.a.x+Math.cos(angle)*offset.x-Math.sin(angle)*offset.y,
                y:v.a.y+Math.sin(angle)*offset.x+Math.cos(angle)*offset.y};
    const path=[neck,...p.filter((_,i)=>l[i]>hals+4)];
    if(path.length<2)path.push(v.b);
    const arc=strecke(path),len=arc.at(-1);
    const bw=Math.min(28,width*.43);
    const tailLen=Math.min(70,Math.max(16,len*.22));
    // Kleine überlappende, tangential ausgerichtete Texturstreifen bilden
    // das tatsächlich ausgeschnittene Schuppenmaterial entlang der Kurve ab.
    const step=1.5;
    for(let d=0;d<len;d+=step){
      const pt=punkt(path,arc,d),q=punkt(path,arc,Math.min(len,d+step+1));
      const t=Math.max(0,(d-(len-tailLen))/tailLen),isTail=t>0;
      const tex=isTail?tail:body;
      const w=bw*(isTail?Math.max(.06,Math.pow(1-t,.72)):1);
      const speed=body.width/bw;
      const sy=isTail?Math.min(tex.height-2,t*(tex.height-2)):(d*speed)%(tex.height-3);
      ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(Math.atan2(-(q.x-pt.x),q.y-pt.y));
      ctx.drawImage(tex,0,sy,tex.width,Math.min(3,tex.height-sy),-w/2,-.55,w,step+1.1);ctx.restore();
    }
    // Kopf bleibt in Originalproportion; der zugeschnittene Hals liegt
    // genau auf dem ersten Punkt des gerenderten Körpers.
    return () => {
      ctx.save();ctx.translate(v.a.x,v.a.y);ctx.rotate(angle);
      ctx.shadowColor="#140d08";ctx.shadowBlur=3;
      ctx.drawImage(kopf,-meta.head[0]*ks,-meta.head[1]*ks,kopf.width*ks,kopf.height*ks);ctx.restore();
    };
  }
  async function zeichnen(daten) {
    const canvas=document.createElement("canvas");
    canvas.width=W*2;canvas.height=H*2;
    const ctx=canvas.getContext("2d");ctx.scale(2,2);
    // Sequential drawing gives deterministic overlap order. Asset loading
    // is cached per URL, so repeated rounds do not request the sprites anew.
    await Promise.all([...daten.leitern.flatMap(v=>["oben","mitte","unten"].map(t=>bild(v.key+"-"+t))),
      ...daten.schlangen.flatMap(v=>["kopf","koerper","schwanz"].map(t=>bild(v.key+"-"+t)))]);
    for(const v of daten.leitern)await leiter(ctx,v);
    const koepfe=[];
    for(const v of daten.schlangen)koepfe.push(await schlange(ctx,v));
    for(const kopf of koepfe)kopf();
    return canvas;
  }
  window.SchlangenWelten=Object.freeze({welten,feld,verbindungen,zeichnen});
})();
