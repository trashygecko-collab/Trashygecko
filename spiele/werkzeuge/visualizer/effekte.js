/* Gecko Visualizer – eigene GPU-Effekte (WebGL 2 / GLSL ES 3.00).
   Jeder Effekt liefert eine Funktion vec3 szene(vec2 p); p liegt zentriert bei
   etwa -1..1 (kurze Bildseite = 1). Die gemeinsame Huelle in visualizer.js
   setzt uniforms und Tonwerte. Alle Effekte reagieren auf Bass, Mitten, Hoehen,
   Pegel, Beat und die Spektrumstextur (spek). */
(function () {
  'use strict';

  window.TGEffekte = [
    {
      id: 'kaleido',
      name: 'Kaleidoskop-Fraktal',
      kat: 'Fraktale',
      glsl: `
vec3 szene(vec2 p){
  float r=length(p)+0.0001;
  float t=uTime*(0.14+0.1*uBass);
  float seite=PI/5.0;
  float winkel=atan(p.y,p.x);
  winkel=abs(mod(winkel+seite*0.5,seite)-seite*0.5);
  vec2 q=vec2(cos(winkel),sin(winkel))*r;
  q*=1.02+0.14*sin(t*0.6)+0.1*uBass;
  q+=vec2(-0.18,-0.08);
  q*=mat2(cos(t*0.28),-sin(t*0.28),sin(t*0.28),cos(t*0.28));
  vec2 c=vec2(-0.745+0.085*sin(uTime*0.09+uMid*0.9),0.186+0.085*cos(uTime*0.11+uBass*1.2));
  vec2 z=q*1.7;
  vec3 col=vec3(0.008,0.007,0.024);
  float trap=10.0, ringTrap=10.0;
  for(int i=0;i<9;i++){
    float fi=float(i);
    z=vec2(z.x*z.x-z.y*z.y,2.0*z.x*z.y)+c;
    z*=1.0+0.035*uBeat*sin(fi*1.3+uTime*1.5);
    trap=min(trap,abs(z.x*z.y)+0.06*abs(z.x));
    ringTrap=min(ringTrap,abs(length(z)-0.95));
    float d2=dot(z,z);
    float glanz=1.0/(1.0+d2*d2*0.07);
    col+=palette(fi*0.105+uTime*0.04+uHoehen*0.3+r*0.55+uMid*0.16+ringTrap*1.3+trap*1.1)*glanz*0.075*(0.6+0.4*uIntens);
  }
  float linien=exp(-trap*9.0)*2.4+exp(-ringTrap*13.0)*1.7;
  col+=palette(trap*2.2+ringTrap*2.0+uTime*0.05+uBass*0.2+uHoehen*0.2)*linien*(0.3+0.5*uIntens)*0.35;
  // Aussenraum: dunkles Leuchten
  col+=vec3(0.16,0.05,0.3)*(0.18+0.75*uBass*uIntens)*smoothstep(0.55,1.45,r)*0.5;
  // Spektrum als feine Ringe und Strahlen
  float ring=abs(r-(0.52+0.22*spek(0.45)));
  col+=palette(r+uTime*0.08+uBass*0.2)*(1.0-smoothstep(0.0,0.035,ring))*(0.18+0.55*spek(0.45)+0.45*uHoehen);
  float sp=spek(abs(sin(winkel*8.0))*0.85);
  col+=palette(winkel*3.0+uTime*0.1)*sp*smoothstep(0.95,0.25,r)*(0.15+0.45*uIntens);
  col*=min(1.5,0.62+0.65*uBass+0.4*uBeat);
  col*=1.0-0.22*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'traum',
      name: 'Traumfraktal',
      kat: 'Fraktale',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*(0.07+0.07*uBass);
  vec2 q=p*(1.15+0.22*uBass)+vec2(t*0.3,0.0);
  q*=mat2(cos(t*0.25),-sin(t*0.25),sin(t*0.25),cos(t*0.25));
  vec2 w=vec2(fbm(q+vec2(0.0,uTime*0.11)),fbm(q+vec2(5.2,1.3-uTime*0.09)));
  vec2 w2=vec2(fbm(q+2.1*w+vec2(1.7,9.2)+uBeat*0.25),fbm(q+2.1*w+vec2(8.3,2.8)-uMid*0.35));
  float f=fbm(q+2.3*w2+0.35*uMid*uIntens);
  float kante=fbm(q*2.2+3.0*w2+uHoehen*0.4);
  vec3 col=palette(f*2.1+w.x*1.2+uTime*0.035+uHoehen*0.35+uMid*0.15);
  col=mix(col,palette(kante*3.0+0.42+uTime*0.02),smoothstep(0.42,0.78,kante));
  col*=0.42+1.15*f*f+0.55*uBass+0.35*uBeat;
  // feine Energieadern
  float ader=abs(sin((f*7.0+w2.x*3.0)*PI+uTime*0.6));
  col+=palette(kante+0.55)*pow(1.0-ader,14.0)*(0.2+0.9*uHoehen+0.4*uIntens);
  // Spektrumwolke am Rand
  float r=length(p);
  col+=palette(r+uTime*0.06)*spek(fract(r*0.7+uTime*0.02))*smoothstep(0.35,1.3,r)*(0.5+0.5*uBass);
  col*=1.0-0.22*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'tunnel',
      name: 'Neon-Tunnel',
      kat: 'Räume',
      glsl: `
vec3 szene(vec2 p){
  float r=length(p)+0.0001;
  float a=atan(p.y,p.x);
  float tempo=1.0+uBass*1.2+uPegel*0.35;
  float z=uTime*tempo*1.15+0.42/r;
  float sx=a/PI*10.0;
  float ix=floor(sx), fx=fract(sx);
  float iz=floor(z), fz=fract(z);
  float rnd=hash21(vec2(ix,iz));
  vec3 col=vec3(0.008,0.012,0.032);
  vec3 tint=palette(rnd*0.9+uTime*0.03+r*0.22+uMid*0.15);
  float randx=min(fx,1.0-fx), randz=min(fz,1.0-fz);
  float rahmen=1.0-smoothstep(0.0,0.075,min(randx*0.55,randz));
  float mitte=(1.0-smoothstep(0.2,0.5,abs(fx-0.5)))*(1.0-smoothstep(0.15,0.5,abs(fz-0.5)));
  float sp=spek(fract(rnd*0.83+0.07));
  float nah=1.0/(0.35+0.35*r);
  col+=tint*mitte*step(0.45,rnd)*(0.12+0.95*sp)*(0.5+1.0*uIntens+0.9*uBeat)*nah*0.7;
  col+=tint*rahmen*(0.25+0.85*uHoehen+0.55*uBass)*nah*0.85;
  // Lichtringe laufen auf die Kamera zu
  float ring=sin(z*6.28318-uTime*0.9);
  col+=palette(z*0.11+uTime*0.04)*smoothstep(0.86,1.0,ring)*(0.3+1.0*uBass+0.5*uBeat)*(0.35+0.5/r);
  // Fernes Licht
  col+=vec3(0.55,0.8,1.0)*(0.03+0.42*uBass*uIntens)/(0.035+r*r*10.0);
  // Partikel im Tunnel
  vec2 sq=vec2(a*3.0,z*0.7);
  vec2 sid=floor(sq), sf=fract(sq)-0.5;
  float sr=hash21(sid+7.0);
  sf-=(hash22(sid)-0.5)*0.4*vec2(sin(uTime*1.3+sr*6.0),cos(uTime*1.1+sr*9.0));
  float st=(1.0-smoothstep(0.0,0.06,length(sf)))*step(0.8,sr);
  col+=palette(sr+uTime*0.05)*st*(0.45+1.5*uHoehen+0.5*uBeat)*(0.35+0.5/r);
  col*=1.0-0.24*min(1.4,r*r);
  return col;
}`
    },
    {
      id: 'warp',
      name: 'Weltraumflug',
      kat: 'Räume',
      glsl: `
vec3 szene(vec2 p){
  float speed=0.14+uBass*0.9+uBeat*0.45;
  float r=length(p);
  vec3 col=vec3(0.004,0.006,0.018);
  vec2 q=p*1.35+vec2(uTime*0.015,0.0);
  vec2 w=vec2(fbm(q*1.4+uTime*0.045),fbm(q*1.4+vec2(7.7,1.3-uTime*0.04)));
  float f=fbm(q+1.9*w+0.35*uBass*uIntens);
  col+=palette(0.56+f*0.85+uMid*0.35+uTime*0.01)*pow(f,2.3)*(0.35+0.85*uIntens+0.3*uBass);
  // Sternenschichten
  for(int i=0;i<3;i++){
    float fi=float(i);
    float z=fract(fi*0.31+uTime*speed*(0.32+fi*0.14));
    float sc=(0.45+fi*0.18)/max(0.09,1.0-z+0.04);
    vec2 sp=p*sc+vec2(fi*13.7,fi*7.1);
    vec2 id=floor(sp*7.0);
    vec2 g=fract(sp*7.0)-0.5;
    vec2 rnd=hash22(id+fi*9.0);
    float d=length(g-(rnd-0.5)*0.55);
    float gr=0.05+0.03*rnd.x+0.035*uHoehen;
    float stern=1.0-smoothstep(0.0,gr,d);
    stern*=step(0.68,hash21(id+fi*3.0))*(0.25+0.75*(1.0-z));
    float funkeln=0.65+0.35*sin(uTime*4.0+rnd.y*30.0);
    vec3 tint=palette(rnd.x*0.6+fi*0.17+0.1);
    col+=tint*stern*funkeln*(0.8+1.4*uHoehen+0.9*uBeat)*(0.5+0.8*uIntens);
    // Warp-Schweif bei Bass
    col+=tint*stern*uBass*0.6/(0.02+d*6.0)*step(0.8,1.0-z);
  }
  // Hyperraum-Streifen bei Hoehen/Beat
  float ang=atan(p.y,p.x);
  float streifen=pow(abs(sin(ang*14.0+uTime*1.5)),60.0);
  col+=palette(ang*0.25+uTime*0.08)*streifen*r*(0.12+0.55*uHoehen+0.4*uBeat)*0.5;
  // Antriebsglühen
  col+=vec3(0.3,0.55,1.0)*(0.035+0.32*uBass*uIntens)/(0.08+dot(p,p)*6.0);
  col*=1.0-0.18*min(1.2,r*r);
  return col;
}`
    },
    {
      id: 'plasma',
      name: 'Flüssigplasma',
      kat: 'Flüssig',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*(0.14+0.2*uBass);
  vec2 q=p*1.3;
  q*=mat2(cos(t*0.12),-sin(t*0.12),sin(t*0.12),cos(t*0.12));
  vec2 w=vec2(fbm(q+vec2(t*0.5,0.0)),fbm(q+vec2(0.0,-t*0.45)+4.1));
  vec2 w2=vec2(fbm(q+2.4*w+vec2(1.7,9.2)+uMid*0.45),fbm(q+2.4*w+vec2(8.3,2.8)+uHoehen*0.3));
  float v=fbm(q+2.0*w2+vec2(t*0.35,-t*0.25));
  float wirbel=sin((w2.x*3.0+w.y*2.0)*PI+uTime*0.35+uBass*1.5);
  vec3 col=palette(v*2.0+wirbel*0.24+uTime*0.04+uHoehen*0.3+uMid*0.12);
  col*=0.24+0.66*v+0.6*uBass+0.25*uBeat;
  // Glanzlichter wie Fluessigkeit
  float gl=pow(max(0.0,1.0-abs(v-0.55)*3.2),6.0);
  col+=vec3(1.0,0.95,0.85)*gl*(0.22+0.75*uMid+0.55*uBeat)*(0.45+0.6*uIntens);
  // Kaustiklinien
  float lin=1.0-smoothstep(0.0,0.085,abs(fract(v*6.0+uTime*0.12+w.x*2.0)-0.5));
  col+=palette(v+0.4+uTime*0.03)*lin*0.35*(0.35+0.9*uHoehen);
  // Spektrum als Schwerewellen
  float welle=sin(dot(p,vec2(8.0,0.0))+uTime*1.4)+sin(dot(p,vec2(0.0,9.0))-uTime*1.1);
  col+=palette(v+welle*0.2)*max(0.0,welle)*spek(fract(v+uTime*0.03))*0.3*(0.4+uBass);
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'lava',
      name: 'Lavalampe',
      kat: 'Flüssig',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*(0.3+0.2*uBass);
  vec3 col=vec3(0.035,0.012,0.07);
  float feld=0.0;
  for(int i=0;i<6;i++){
    float fi=float(i);
    vec2 c=vec2(sin(t*(0.48+fi*0.09)+fi*2.1)*0.6,cos(t*(0.41+fi*0.11)+fi*1.3)*0.68);
    float r=0.2+0.06*sin(t*0.8+fi)+0.075*uBass+0.05*spek(fi/6.0+0.05);
    feld+=r*r/(dot(p-c,p-c)+0.0012);
  }
  float ff=fbm(p*2.0+vec2(0.0,t*0.2)+uMid*0.2)*0.32;
  float m=feld+ff;
  float a=smoothstep(0.35,1.5,m);
  float b=smoothstep(1.5,3.0,m);
  vec3 kalt=palette(0.62+0.12*uMid+uTime*0.015+0.05*sin(uTime*0.07));
  vec3 warm=palette(0.06+0.1*uHoehen+0.06*uBass+0.04*sin(uTime*0.05+1.0));
  col+=kalt*a*0.5*(0.55+0.45*smoothstep(0.4,2.6,m))*(0.7+0.4*uIntens);
  float b2=smoothstep(1.4,3.4,m)*0.55;
  col=mix(col,warm*(0.65+0.35*b2),b2);
  col+=palette(0.02+0.08*uBass+uTime*0.02)*smoothstep(2.4,4.4,m)*(0.3+0.4*uBeat+0.25*uIntens);
  // Glutbläschen
  vec2 bg=p*5.0+vec2(uTime*0.05,uTime*0.08);
  vec2 bid=floor(bg), bf=fract(bg)-0.5;
  float brnd=hash21(bid);
  float blase=(1.0-smoothstep(0.0,0.09,length(bf-(hash22(bid)-0.5)*0.5)))*step(0.83,brnd);
  col+=palette(0.15+brnd*0.2)*blase*(0.4+1.2*uHoehen)*(0.5+0.5*sin(uTime*1.5+brnd*20.0));
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'partikel',
      name: 'Partikelnebel',
      kat: 'Flüssig',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*0.24;
  vec3 col=vec3(0.008,0.01,0.026);
  col+=palette(0.55+uMid*0.3+uTime*0.02+uBass*0.12)*0.14*fbm3(p*1.2+t*0.08)*(0.5+uIntens);
  for(int i=0;i<3;i++){
    float fi=float(i);
    float z=0.62+fi*0.42;
    vec2 q=p*z*3.0;
    q.y+=t*(0.42+fi*0.24);
    q.x+=sin(t*0.6+q.y*0.5+fi)*0.6;
    vec2 id=floor(q), f=fract(q)-0.5;
    vec2 rnd=hash22(id+fi*17.0);
    f-=(rnd-0.5)*0.55*vec2(sin(t*1.1+rnd.x*6.28),cos(t*0.8+rnd.y*6.28));
    float d=length(f);
    float funkeln=0.55+0.45*sin(t*3.2+rnd.x*20.0);
    float groesse=0.035+0.07*uHoehen*funkeln+0.03*uBeat;
    float pkt=1.0-smoothstep(0.0,groesse,d);
    vec3 tint=palette(rnd.x*0.8+uMid*0.3+fi*0.17+0.05);
    col+=tint*pkt*(0.45+1.6*funkeln)*(0.5+0.9*uHoehen+0.5*uIntens);
    col+=tint*0.045/(0.12+d*d*26.0)*(0.35+0.9*uBass);
  }
  // Spektrumkranz
  float r=length(p)+0.0001;
  float a=atan(p.y,p.x)/PI;
  float sp=spek(clamp(abs(a)*0.92,0.0,1.0));
  float kranz=abs(r-(0.28+0.42*sp*(0.55+0.6*uBass)));
  col+=palette(abs(a)+uTime*0.05+uMid*0.15)*(1.0-smoothstep(0.0,0.03,kranz))*(0.22+0.6*uHoehen+0.3*uIntens);
  col+=vec3(0.5,0.7,1.0)*(0.03+0.25*uBeat*uIntens)/(0.06+dot(p,p)*8.0);
  col*=1.0-0.18*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'galaxie',
      name: 'Spiralgalaxie',
      kat: 'Kosmos',
      glsl: `
vec3 szene(vec2 p){
  vec2 uv=p;
  uv*=mat2(cos(uTime*0.04),-sin(uTime*0.04),sin(uTime*0.04),cos(uTime*0.04));
  float r=length(uv);
  float a=atan(uv.y,uv.x);
  float rot=uTime*0.07+0.55/(r+0.22)+uMid*0.25;
  vec3 col=vec3(0.004,0.005,0.016);
  float spin=2.2*log(r+0.05)+rot;
  float arm=fbm(vec2(cos(a*2.0+spin),sin(a*2.0+spin))*(2.0+r*2.0)+r*3.0+vec2(uTime*0.015,0.0)+uBass*0.2);
  float dichte=(1.0-smoothstep(0.0,1.15,r))*pow(arm,1.5)*2.1;
  col+=palette(0.6+arm*0.5+r*0.4+uHoehen*0.22+uTime*0.01)*dichte*(0.45+1.0*uIntens+0.35*uBass);
  // Spiralarme als Staublinien
  float wirbel=abs(sin(a*2.0+spin+1.2));
  col+=palette(0.75+r*0.3+uTime*0.02)*(1.0-wirbel)*(1.0-smoothstep(0.15,1.0,r))*0.28*(0.5+0.9*uBeat+0.5*uIntens);
  // Sterne
  for(int i=0;i<3;i++){
    float fi=float(i);
    vec2 g=uv*(4.0+fi*2.3);
    g+=vec2(sin(g.y*0.6+rot*2.2),cos(g.x*0.5-rot*2.2))*0.45;
    vec2 id=floor(g), f=fract(g)-0.5;
    float rnd=hash21(id+fi*31.0);
    float funkeln=0.55+0.45*sin(uTime*3.5+rnd*40.0);
    float stern=(1.0-smoothstep(0.0,0.075+0.05*uHoehen,length(f-(hash22(id)-0.5)*0.4)))*step(0.6,rnd);
    col+=palette(rnd+fi*0.23+0.05)*stern*funkeln*(0.55+1.15*uHoehen+0.5*uBeat);
  }
  // Kern
  col+=vec3(1.0,0.86,0.64)*(0.22+0.75*uBass*uIntens+0.4*uBeat)/(1.0+dot(uv,uv)*38.0);
  // Spektrumringe
  float ring=abs(r-(0.62+0.2*spek(0.5)));
  col+=palette(0.6+uTime*0.04)*(1.0-smoothstep(0.0,0.035,ring))*0.2*(0.3+uHoehen);
  col*=1.0-0.24*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'nebel',
      name: 'Sternennebel',
      kat: 'Kosmos',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*(0.05+0.08*uBass);
  vec2 q=p*1.4+vec2(t*0.35,0.0);
  q*=mat2(cos(uTime*0.015),-sin(uTime*0.015),sin(uTime*0.015),cos(uTime*0.015));
  vec2 w=vec2(fbm(q*1.2+vec2(0.0,t)),fbm(q*1.2+vec2(5.2,-t+3.0)));
  float f=fbm(q+1.5*w+0.4*uMid*uIntens);
  float f2=fbm(q*2.1-1.2*w+vec2(f*2.0)+uHoehen*0.25);
  vec3 basis=palette(0.56+f*0.72+uHoehen*0.25+uTime*0.008+uMid*0.15);
  vec3 col=basis*pow(f,1.9)*(0.45+1.05*uIntens+0.4*uBass);
  col+=palette(0.86+f2*0.42+uMid*0.2+uTime*0.01)*pow(f2,2.6)*0.95*(0.45+0.8*uBass+0.5*uBeat);
  col*=0.5+0.65*smoothstep(0.22,0.72,f2+0.15*uBass);
  // Sterne in zwei Tiefen
  for(int i=0;i<2;i++){
    float fi=float(i);
    vec2 g=p*(6.0+fi*3.5);
    vec2 id=floor(g), fr=fract(g)-0.5;
    float rnd=hash21(id+fi*11.0);
    float s=(1.0-smoothstep(0.0,0.025+0.035*uHoehen,length(fr-(hash22(id)-0.5)*0.5)))*step(0.78,rnd);
    float gl=0.5+0.5*sin(uTime*2.5+rnd*50.0);
    col+=palette(rnd+fi*0.2+0.1)*s*gl*(0.7+1.2*uHoehen+0.6*uBeat);
  }
  // dunkle Staubbaender
  float staub=fbm(q*1.7+7.0*w+vec2(f2*1.5));
  col*=0.62+0.5*smoothstep(0.35,0.7,staub);
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'polarlicht',
      name: 'Polarlicht',
      kat: 'Kosmos',
      glsl: `
vec3 szene(vec2 p){
  vec2 uv=vec2(p.x,p.y+0.22);
  float t=uTime*0.1;
  vec3 col=mix(vec3(0.004,0.008,0.035),vec3(0.02,0.035,0.11),smoothstep(-0.6,0.9,uv.y));
  // Sterne
  vec2 sg=p*6.5;
  vec2 id=floor(sg), f=fract(sg)-0.5;
  float rnd=hash21(id);
  col+=vec3(0.82,0.9,1.0)*(1.0-smoothstep(0.0,0.055,length(f-(hash22(id)-0.5)*0.5)))*step(0.84,rnd)*(0.4+0.35*sin(uTime*1.4+rnd*40.0)+0.3*uHoehen);
  // Vorhaenge
  for(int i=0;i<3;i++){
    float fi=float(i);
    float x=uv.x*(1.05+fi*0.25)+fi*3.7;
    float b=fbm(vec2(x*0.85+t*(1.0+fi*0.25),fi*2.0+uTime*0.04))+0.22*sin(x*2.0+uTime*0.35+fi);
    b+=0.14*uMid*sin(x*3.1+uTime*0.5+fi*1.7)*(0.6+0.6*uIntens);
    float y=uv.y+0.3;
    float versatz=y-(b-0.2);
    float band=exp(-pow(versatz*(3.0+fi*1.0),2.0));
    float strahl=0.55+0.45*sin(x*24.0+uTime*0.7+fi*2.0+4.0*fbm3(vec2(x*6.0,uTime*0.18+fi)));
    strahl*=0.65+0.35*fbm3(vec2(x*2.0+uTime*0.1,fi+uTime*0.06));
    vec3 gruen=mix(vec3(0.08,1.0,0.52),vec3(0.28,0.52,1.0),clamp(fi*0.36+0.3*uHoehen+0.3*b,0.0,1.0));
    col+=gruen*band*strahl*(0.35+0.6*uIntens+0.45*spek(0.28+fi*0.17)+0.25*uBeat)*(1.0-0.22*fi);
  }
  // Spiegelung auf ruhigem Wasser
  float boden=1.0-smoothstep(-0.82,-0.72,uv.y);
  if(boden>0.0){
    float dz=-0.82-uv.y;
    vec3 wasser=vec3(0.004,0.008,0.02)+vec3(0.03,0.12,0.1)*fbm(vec2(uv.x*4.0+uTime*0.1,dz*22.0-uTime*0.3))*(0.4+0.6*uIntens);
    col=mix(col,wasser,boden);
  }
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'laser',
      name: 'Lasershow',
      kat: 'Show',
      glsl: `
vec3 szene(vec2 p){
  vec3 col=vec3(0.006,0.004,0.018);
  col+=palette(0.8+uMid*0.25+uTime*0.02)*0.07*fbm3(p*1.6+vec2(uTime*0.04,0.0))*(0.5+uIntens);
  float t=uTime;
  // Bodenlinie und Nebel
  col+=vec3(0.35,0.2,0.5)*0.22*(1.0-smoothstep(0.0,0.02,abs(p.y+0.78)))*(0.3+uBass);
  col+=palette(0.6+uTime*0.03)*0.05*exp(-abs(p.y+0.76)*7.0)*(0.4+1.2*uBass+0.6*uBeat);
  for(int e=0;e<2;e++){
    float fe=float(e);
    vec2 q=p-vec2(fe<0.5?-0.72:0.72,0.5);
    col+=palette(0.05+fe*0.15+uBass*0.1)*exp(-dot(q,q)*110.0)*(0.6+1.5*uBeat+0.8*uBass);
    for(int i=0;i<6;i++){
      float fi=float(i);
      float seite=(e==0)?1.0:-1.0;
      float winkel=seite*(-0.55+fi*0.22)+0.5*sin(t*(0.5+fi*0.11)+fi*1.6+fe*2.4)+0.25*uBeat*sin(fi*2.1+t*1.3+fe);
      vec2 dir=vec2(sin(winkel),-cos(winkel));
      float tp=dot(-q,dir);
      float d=(tp>0.0)?abs(q.x*dir.y-q.y*dir.x):length(q);
      float b=(0.004+0.01*uHoehen+0.004*uBeat)/(d+0.003);
      float fade=smoothstep(0.0,0.25,tp)*exp(-max(tp,0.0)*0.3);
      col+=palette(fi*0.16+fe*0.08+uTime*0.05+uMid*0.15)*b*fade*(0.4+0.7*uIntens+0.5*uHoehen);
    }
  }
  // Faecher aus der Buehnenmitte
  float a=atan(p.y+0.55,p.x);
  float fa=a*9.0+uTime*0.9;
  float strahl=pow(abs(sin(fa)),26.0);
  float sp=spek(abs(fract(a*0.9))*0.9);
  col+=palette(a*0.2+uTime*0.07)*(0.15+1.4*sp)*strahl*(0.4+0.9*uIntens)*(0.35+0.65*smoothstep(-0.78,0.2,p.y));
  // Spiegelung
  col+=palette(0.1+uTime*0.05)*0.12*(1.0-smoothstep(0.0,0.05,abs(p.y+0.78)))*uHoehen*exp(-abs(p.x)*0.6);
  col*=1.0-0.18*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'rave',
      name: 'Neon-Horizont',
      kat: 'Show',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*(0.35+0.6*uBass);
  float hy=-0.12;
  vec3 col=vec3(0.0);
  if(p.y<hy){
    float d=hy-p.y;
    float z=1.0/(d+0.015);
    vec2 gp=vec2(p.x*z*0.55,z*0.85-t*1.5);
    vec2 g=abs(fract(gp)-0.5);
    float lin=1.0-smoothstep(0.012,0.075,min(g.x,g.y));
    float glanz=exp(-d*2.2);
    vec3 nc=palette(0.78+0.12*sin(gp.y*0.35+uTime*0.1)+uMid*0.18+uHoehen*0.1);
    col=nc*lin*(0.45+1.2*uHoehen+0.5*uBass)*glanz;
    col+=nc*0.25*exp(-d*7.0)*(0.4+0.8*uBeat);
    col+=vec3(0.5,0.1,0.4)*0.15*(1.0-smoothstep(0.0,0.07,min(g.x,g.y)))*(0.3+uIntens);
  } else {
    float h=p.y-hy;
    col=mix(vec3(0.2,0.02,0.2),vec3(0.015,0.0,0.06),smoothstep(0.0,0.85,h));
    vec2 sp=p-vec2(0.0,0.18);
    float sonne=1.0-smoothstep(0.34,0.37,length(sp));
    float streifen=step(0.35,fract((sp.y+uTime*0.05)*11.0))+step(0.08,sp.y);
    col+=vec3(1.0,0.32,0.42)*sonne*clamp(streifen,0.0,1.0)*(0.55+0.6*uBass)*(0.4+0.6*exp(-h*1.2));
    // Lichtbuendel
    float a=atan(p.x,h+0.02);
    float idx=floor(a*5.0/PI+0.5);
    float lr=abs(fract(a*5.0/PI+0.5)-0.5);
    float sp2=spek(fract(abs(idx)*0.17+0.1+uTime*0.02));
    float strahl=(1.0-smoothstep(0.0,0.22,lr))*step(0.0,h)*(1.0-smoothstep(0.8,0.95,h))*(0.3+1.5*sp2)*(0.5+0.9*uBeat+0.6*uIntens);
    col+=palette(abs(idx)*0.13+0.1+uTime*0.05)*strahl*0.55;
    // Sterne
    vec2 sg=p*6.0;
    vec2 id=floor(sg), f=fract(sg)-0.5;
    float rnd=hash21(id);
    col+=vec3(0.9,0.9,1.0)*(1.0-smoothstep(0.0,0.04,length(f)))*step(0.88,rnd)*(0.5+0.5*sin(uTime*2.0+rnd*40.0)+0.4*uHoehen);
  }
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'nacht',
      name: 'Sternennacht',
      kat: 'Ruhig',
      glsl: `
vec3 szene(vec2 p){
  float hy=-0.18;
  vec3 col=mix(vec3(0.01,0.018,0.055),vec3(0.035,0.06,0.14),smoothstep(hy,0.95,p.y));
  vec2 sg=p*6.0;
  vec2 id=floor(sg), f=fract(sg)-0.5;
  float rnd=hash21(id);
  float s=(1.0-smoothstep(0.0,0.055,length(f-(hash22(id)-0.5)*0.5)))*step(0.8,rnd)*smoothstep(hy,hy+0.15,p.y);
  col+=vec3(0.85,0.9,1.0)*s*(0.45+0.3*sin(uTime*1.1+rnd*40.0)+0.3*uHoehen*sin(uTime*5.0+rnd*17.0));
  // sanftes Leuchten ueber dem Horizont
  float schimmer=exp(-pow((p.y-(0.06+0.035*sin(p.x*2.2+uTime*0.3)))*5.0,2.0));
  col+=palette(0.36+0.12*sin(p.x*1.3+uTime*0.1)+uMid*0.22+uHoehen*0.1)*schimmer*(0.03+0.26*uMid*uIntens+0.14*uHoehen)*(0.55+0.45*sin(p.x*5.5+uTime*0.6));
  // Mond
  vec2 m=p-vec2(0.46,0.5);
  col+=vec3(0.93,0.9,0.78)*(1.0-smoothstep(0.115,0.13,length(m)))*(0.82+0.3*uBass*uIntens);
  col+=vec3(0.93,0.9,0.78)*0.1/(0.03+dot(m,m)*16.0);
  if(p.y<hy){
    float dz=hy-p.y;
    vec3 wasser=mix(vec3(0.012,0.022,0.055),vec3(0.035,0.075,0.15),smoothstep(0.0,0.55,dz));
    float w1=sin(p.x*(14.0/(dz*5.0+0.35))+uTime*0.9+dz*34.0);
    float w2=sin(p.x*(26.0/(dz*7.0+0.4))-uTime*1.3-dz*52.0+uMid*1.5);
    float gleis=exp(-abs(p.x-0.46)*(2.2+dz*9.0));
    float funkel=pow(max(0.0,w1*0.55+w2*0.45),3.0);
    wasser+=vec3(0.95,0.88,0.72)*funkel*gleis*(0.35+1.0*uMid*uIntens+1.2*uBass+0.4*uIntens);
    wasser+=vec3(0.15,0.3,0.5)*(1.0-smoothstep(0.0,0.03,abs(w2)))*0.3*(0.25+uHoehen);
    col=wasser;
  }
  col*=1.0-0.22*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'bokeh',
      name: 'Lichtbokeh',
      kat: 'Ruhig',
      glsl: `
vec3 szene(vec2 p){
  vec3 col=mix(vec3(0.018,0.014,0.04),vec3(0.05,0.032,0.08),0.5+0.5*p.y);
  col+=palette(0.1+uMid*0.25+uTime*0.015+uHoehen*0.12)*0.13*fbm3(p*1.2+vec2(uTime*0.025,0.0))*(0.6+0.6*uIntens);
  for(int i=0;i<4;i++){
    float fi=float(i);
    float z=0.5+fi*0.35;
    vec2 q=p*z*2.6;
    q.x+=uTime*(0.045+fi*0.03)*(1.0+fi*0.25)*(0.6+0.8*uBass);
    q.y+=sin(uTime*0.18+fi*1.7+q.x*0.6)*0.4;
    vec2 id=floor(q), f=fract(q)-0.5;
    vec2 rnd=hash22(id+fi*23.0);
    float radius=0.085+0.105*rnd.x+0.05*uBass*rnd.y;
    float d=length(f-(rnd-0.5)*0.4);
    float disc=1.0-smoothstep(radius*0.7,radius,d);
    float rand=smoothstep(radius*0.9,radius,d)*(1.0-smoothstep(radius,radius*1.08,d));
    float flimmer=0.62+0.38*sin(uTime*0.7+rnd.x*30.0);
    vec3 tint=palette(0.05+rnd.y*0.35+uHoehen*0.15+uMid*0.08);
    col+=tint*(disc*0.3+rand*0.5)*flimmer*(0.35+0.6*uIntens)*(0.55+0.7*spek(rnd.x))*step(0.45,hash21(id+fi*7.0));
  }
  // weiches Gegenlicht
  col+=palette(0.12+uMid*0.2+uTime*0.015)*(0.05+0.14*uBass*uIntens)/(0.35+dot(p-vec2(0.1,0.05),p-vec2(0.1,0.05))*4.0);
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    },
    {
      id: 'truchet',
      name: 'Truchet-Labyrinth',
      kat: 'Geometrie',
      glsl: `
vec3 szene(vec2 p){
  float t=uTime*0.18;
  vec2 uv=p*(2.15+0.45*uBass);
  uv+=vec2(t*0.18,sin(t*0.3)*0.4);
  uv*=mat2(cos(t*0.14),-sin(t*0.14),sin(t*0.14),cos(t*0.14));
  vec2 id=floor(uv), f=fract(uv)-0.5;
  float rnd=hash21(id);
  if(rnd>0.5){ f.x=-f.x; }
  vec2 r=vec2(f.x+f.y,f.x-f.y)*0.5;
  float d=abs(length(r)-0.35);
  float linie=1.0-smoothstep(0.015,0.085,d);
  float sp=spek(fract(rnd*1.7+0.2*uTime));
  vec3 col=vec3(0.01,0.013,0.028);
  vec3 tint=palette(rnd*0.8+uTime*0.04+uMid*0.25+length(p)*0.2+uHoehen*0.12);
  col+=tint*linie*(0.35+1.0*sp)*(0.5+0.9*uIntens)*(0.6+0.9*uBeat);
  // feines zweites Gitter
  vec2 uv2=uv*2.0+vec2(-t*0.3,t*0.12);
  vec2 id2=floor(uv2), f2=fract(uv2)-0.5;
  float rnd2=hash21(id2+3.0);
  if(rnd2>0.5){ f2.x=-f2.x; }
  vec2 r2=vec2(f2.x+f2.y,f2.x-f2.y)*0.5;
  float linie2=1.0-smoothstep(0.015,0.06,abs(length(r2)-0.35));
  col+=palette(rnd2+0.3+uTime*0.03+uHoehen*0.15)*linie2*0.35*(0.4+0.8*uHoehen+0.5*uBass);
  // Knoten leuchten im Takt
  col+=palette(rnd+0.5+uTime*0.05)*exp(-dot(f,f)*18.0)*(0.15+1.1*uBeat+0.3*uIntens);
  col*=1.0-0.2*min(1.2,dot(p,p));
  return col;
}`
    }
  ];
})();
