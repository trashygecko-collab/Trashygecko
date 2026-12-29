(()=>{
'use strict'
const $=id=>document.getElementById(id),copy=structuredClone
const names=['Gelb','Blau','Grün','Orange','Lila','Joker']
const paper=['#ffe485','#acdcff','#aff0c1','#ffbd88','#dfc4ff']
const paint=[['#ffcc2c','#332715'],'Saphir','Smaragd',['#fb7e20','#431d0f'],'Flieder',['#ffffff','#182134']]
const tips=['Paar gleich oder Summe 7','Paarsumme 6 oder 9','Treppe von 2 bis 6','Faktoren ×1 · ×1 · ×2','Gerade und ungerade im Wechsel']
const rules=['Je 2 Punkte. Jedes abgeschlossene Paar bringt zusätzlich 10 bei Gleichheit oder Summe 7.','Je 2 Punkte. Pro Paar zusätzlich 10 für Summe 6 oder 9, 4 für 7 oder 8.','Mindestens 2, 3, 4, 5, 6, dann wieder 2. Erfolg bringt Mindestzahl plus 2 Punkte. Ein Fehlversuch zählt 0 und geht eine Stufe weiter.','Augenzahl mal Faktor. Jede dritte Zahl zählt doppelt.','Erste Zahl und jeder Wechsel der Parität bringen 6 Punkte. Wiederholung zählt 0 und setzt die neue Vorgabe.']
let g,cfg,seat=0,selected=-1,paused=false,timer,ended=false,online=false
const ok={ok:true},fail=(fehler='aktion-nicht-erlaubt')=>({ok:false,fehler})
const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent('geckoclever:'+name,{detail:copy(detail)}))
const record=()=>{try{return Number(localStorage.geckocleverRekord)||0}catch{return 0}}
const fresh=()=>Array(5).fill(0)
const roll=()=>1+Math.floor(Math.random()*6)
function reroll(){g.dice=g.dice.map((x,i)=>g.used[i]?x:roll());try{window.TGSound?.wuerfel(6)}catch{}}
function next(){
 g.used=Array(6).fill(false);g.first=-1;g.passiv=false
 for(const p of g.spieler)p.fertig=false
 reroll()
}
function value(c,v,n,prev){
 const sum=v+prev
 return [2+(n%2&&(sum===7||prev===v)?10:0),2+(n%2?([6,9].includes(sum)?10:[7,8].includes(sum)?4:0):0),v>=2+n%5?4+n%5:0,v*(n%3===2?2:1),!n||prev%2!==v%2?6:0][c]
}
function entry(p,c,v){
 const n=p.anzahl[c]++
 p.score[c]+=value(c,v,n,p.werte[c][n-1])
 p.werte[c][n]=v
 if(n%3===2){p.extra++;entry(p,(c+1)%5,7-v)}
 p.punkte=p.score.reduce((a,b)=>a+b,2*Math.min(...p.score))
}
function actor(){return online?seat:g.status==='ende'?0:g.passiv?g.spieler.findIndex((p,i)=>!p.fertig&&i!==g.zug):g.zug}
function ready(){return g?.status==='spiel'&&!paused&&actor()>=0&&!g.spieler[actor()].fertig&&g.passiv!==(actor()===g.zug)}
function legal(d){
 if(!ready()||g.used[d])return false
 return g.passiv||g.first<0||g.dice[d]%2!==g.first%2||!g.dice.some((v,i)=>!g.used[i]&&v%2!==g.first%2)
}
function move(d,c,bot=false){
 if(!ready()||(!bot&&cfg.modus==='bot'&&actor()===1))return fail()
 const p=g.spieler[actor()]
 if(!Number.isInteger(d)||!Number.isInteger(c))return fail('ungueltige-daten')
 if(d===-1?(c!==-1||g.passiv||!p.extra):(d<0||d>5||!legal(d)||c<0||c>4||d!==5&&d!==c))return fail()
 selected=-1
 if(online){render();emit('zug',{wahl:d,karte:c,revision:p.revision});return ok}
 if(d===-1){p.extra--;reroll()}
 else{
 entry(p,c,g.dice[d])
 if(g.passiv)p.fertig=true
 else{g.used[d]=true;if(g.first<0)g.first=g.dice[d];else g.passiv=true}
 if(g.passiv&&g.spieler.every((q,i)=>i===g.zug||q.fertig)){
 if(++g.zug===g.spieler.length){g.zug=0;g.runde++}
 if(g.runde>g.limit){g.runde--;g.status='ende'}else next()
 }
 }
 render();return ok
}
function robot(){
 const p=g.spieler[1],list=[]
 for(let d=0;d<6;d++)if(legal(d))for(let c=0;c<5;c++)if(d===5||d===c){
 const q=copy(p);entry(q,c,g.dice[d])
 const gain=q.punkte-p.punkte
 const merit=cfg.stufe==='Leicht'?Math.random():cfg.stufe==='Mittel'?q.score[c]-p.score[c]:gain+2*(q.extra-p.extra)+(p.score[c]===Math.min(...p.score)?2:0)
 list.push({d,c,merit})
 }
 const best=list.sort((a,b)=>b.merit-a.merit)[0]
 if(!g.passiv&&p.extra&&cfg.stufe==='Schwer'&&best.merit<5)move(-1,-1,true)
 else move(best.d,best.c,true)
}
function show(html){$('content').innerHTML=html;$('modal').showModal()}
$('close').onclick=()=>$('modal').close()
$('info').onclick=$('rules').onclick=()=>show(`<h2>Gecko Clever</h2>
<p>Wähle zwei Würfel nacheinander. Nach einer geraden Zahl brauchst du eine ungerade und umgekehrt, sofern möglich. Weiß passt auf jede Karte. Tippe auf den Würfel und dann auf die markierte Karte.</p>
<p>Danach darf jeder andere einen der vier übrigen Würfel nutzen, auch denselben wie andere. Online geht das gleichzeitig. Am Gerät wechselt die Anzeige zum nächsten Namen.</p>
<p>Jeder dritte Eintrag einer Farbe schenkt einen Neuwurf und trägt automatisch 7 minus Augenzahl auf der nächsten Farbe ein. Nach Lila folgt Gelb. Das kann weitere Boni auslösen. Ein Neuwurf ersetzt alle freien Würfel im eigenen aktiven Zug.</p>
${rules.map((r,c)=>'<p><b>'+names[c]+'</b> '+r+'</p>').join('')}
<p>Solo spielst du 10 Runden, zu zweit 8, zu dritt 6, zu viert 5. Alle sind pro Runde einmal aktiv. Die schwächste Karte zählt zusätzlich zweimal. Höchste Summe gewinnt, Gleichstand teilt den Sieg.</p>`)
function card(p,c,full){
 const n=p.anzahl[c],v=p.werte[c].slice(0,n),last=v.at(-1)
 const need=[n%2?last+' oder '+(7-last):'Paar beginnen',n%2?[6-last,9-last].filter(x=>x>0&&x<7).join(' oder ')||'Zwischenziel':'Paar beginnen','ab '+(2+n%5),'×'+(n%3===2?2:1),n?last%2?'gerade':'ungerade':'freie Wahl'][c]
 const hot=selected>=0&&(selected===5||selected===c)
 let preview=''
 if(hot){const q=copy(p);entry(q,c,g.dice[selected]);preview=' · +'+(q.punkte-p.punkte)+' P.'}
 return `<div class="row"><strong>${names[c]} · ${need}</strong><span>${p.score[c]} P.</span></div>
 <small>${tips[c]}</small><div class="track">${v.slice(full?0:-5).map(x=>'<span>'+x+'</span>').join('')}<span>${n%3===2?'Bonus → '+names[(c+1)%5]:'Bonus in '+(3-n%3)}${preview}</span></div>`
}
function render(){
 clearTimeout(timer)
 if(!g||g.status==='invited')return
 const i=actor(),p=g.spieler[cfg.modus==='bot'?0:i];if(!p)return
 const done=g.status==='ende',can=ready()&&!(cfg.modus==='bot'&&i===1)
 $('board').hidden=false;$('home').hidden=true
 $('turn').textContent=paused?'Pausiert':done?'Endstand':(g.passiv?(can?g.spieler[i].name+' · Restwahl':'Restwahl läuft'):g.spieler[g.zug].name+' · '+(g.first<0?'1. Wahl':'2. Wahl'))
 $('round').textContent='Runde '+g.runde+'/'+g.limit
 $('hint').textContent=done?'':selected>=0?'Markierte Karte antippen':!can?'Bitte warten …':!$('help').checked?'':g.passiv?'Wähle einen freien Würfel.':g.first<0?'Würfel wählen · Weiß ist Joker':'Wenn möglich '+(g.first%2?'gerade':'ungerade')+' wählen.'
 $('extra').textContent='Neu würfeln · '+p.extra;$('extra').disabled=!can||g.passiv||!p.extra
 $('dice').replaceChildren()
 g.dice.forEach((v,d)=>{
 const b=document.createElement('button'),a=document.createElement('canvas')
 TGWuerfel.aktualisieren(a,v,paint[d],d);b.append(a);b.disabled=!can||!legal(d)
 b.setAttribute('aria-label',names[d]+' '+v);b.setAttribute('aria-pressed',selected===d)
 b.onclick=()=>{selected=d===selected?-1:d;render()};$('dice').append(b)
 })
 $('cards').replaceChildren()
 paper.forEach((color,c)=>{
 const hot=can&&selected>=0&&(selected===5||selected===c)
 const b=document.createElement('button');b.className='card'+(hot?' hot':'');b.style.setProperty('--paper',color);b.innerHTML=card(p,c,false)
 b.onclick=()=>hot?move(selected,c):show('<div class="card" style="--paper:'+color+'">'+card(p,c,true)+'</div>'+rules[c]+'<p>Einträge: '+p.anzahl[c]+'</p>')
 $('cards').append(b)
 })
 $('scores').replaceChildren()
 for(const q of g.spieler){const el=document.createElement('span');el.className='score';el.textContent=q.name+' · '+q.punkte;$('scores').append(el)}
 $('balance').textContent=p.name+' · Balancebonus +'+2*Math.min(...p.score)
 if(done&&!ended){
 ended=true
 const top=Math.max(...g.spieler.map(q=>q.punkte)),win=g.spieler.filter(q=>q.punkte===top).map(q=>q.name)
 if(cfg.modus==='solo')try{localStorage.geckocleverRekord=Math.max(record(),top)}catch{}
 emit('ende',{punkte:top,gewinner:win,ergebnis:copy(g.spieler)})
 $('winner').textContent=cfg.modus==='solo'?top+' Punkte · Rekord '+record():'Sieg für '+win.join(' & ')+' · '+top
 $('back').hidden=online||window!==parent
 $('finish').hidden=false;$('finish').scrollIntoView({block:'nearest'})
 }
 if(!can&&ready()&&cfg.modus==='bot')timer=setTimeout(robot,550)
}

function stop(){
 clearTimeout(timer);g=null;paused=ended=online=false;selected=-1;cfg=null
 $('modal').close();$('home').hidden=false;$('board').hidden=$('finish').hidden=true
 $('record').textContent='Solo-Rekord · '+record()
 return ok
}
function start(opt={}){
 if(!opt||typeof opt!=='object'||Array.isArray(opt))return fail('ungueltige-daten')
 if(Object.keys(opt).some(k=>!['modus','stil','stufe','online','namen'].includes(k)))return fail('unbekanntes-feld')
 const o={stil:'normal',modus:'solo',stufe:'Mittel',...opt}
 if(!['normal','klassisch','maedchen','buben'].includes(o.stil)||!['solo','bot','2','3','4'].includes(o.modus)||!['Leicht','Mittel','Schwer'].includes(o.stufe))return fail('ungueltige-daten')
 if('online' in o&&(!o.online||typeof o.online.id!=='string'||!o.online.id||Object.keys(o.online).some(k=>!['id','name'].includes(k))||('name'in o.online&&typeof o.online.name!=='string')))return fail('ungueltige-daten')
 const n=Number(o.modus)||(o.modus==='bot'?2:1)
 if('namen'in o&&(!Array.isArray(o.namen)||o.namen.length!==n||o.namen.some(x=>typeof x!=='string'||!x.trim())))return fail('ungueltige-daten')
 stop();cfg=copy(o);document.body.className=o.stil;online=!!o.online
 $('home').hidden=true
 if(online){cfg.modus='online';return ok}
 const bot=TGBotNamen.ziehen(1,[])[0]||'Gecko'
 g={status:'spiel',zug:0,runde:1,limit:[0,10,8,6,5][n],dice:Array(6).fill(1),spieler:Array.from({length:n},(_,i)=>({name:o.namen?.[i]||(o.modus==='bot'&&i?bot:n===1?'Du':'Spieler '+(i+1)),anzahl:fresh(),score:fresh(),punkte:0,werte:fresh().map(()=>[]),extra:1}))}
 next();render();return ok
}
function aktion(name,d={}){
 if(!d||typeof d!=='object'||Array.isArray(d))return fail('ungueltige-daten')
 if(name==='stand'){
 if(Object.keys(d).some(k=>!['spiel','ich'].includes(k)))return fail('unbekanntes-feld')
 const s=d.spiel
 if(!online||!s||!Array.isArray(s.spieler)||!['invited','spiel','ende'].includes(s.status)||!Array.isArray(s.dice)||s.dice.length!==6||!s.spieler[s.zug])return fail()
 if(!Array.isArray(s.used)||s.used.length!==6||s.spieler.some(p=>!p||!Array.isArray(p.werte)||p.werte.length!==5||!p.werte.every(Array.isArray)||!Array.isArray(p.score)||!Array.isArray(p.anzahl)))return fail()
 const i=s.spieler.findIndex(p=>p.id===cfg.online.id);if(i<0)return fail()
 if(g?.id===s.id&&g.spieler[seat]?.revision>s.spieler[i].revision)return fail()
 if(g?.id===s.id&&g.spieler.length===s.spieler.length&&g.spieler[seat]?.revision===s.spieler[i].revision&&g.status===s.status&&g.passiv===s.passiv&&g.spieler.every((p,j)=>p.name===s.spieler[j]?.name&&p.revision===s.spieler[j]?.revision))return ok
 if(s.status!=='ende'){ended=false;$('finish').hidden=true}
 if(g?.spieler[seat]?.revision!==s.spieler[i].revision)selected=-1
 seat=i;g=copy(s);render();return ok
 }
 if(name==='zug')return Object.keys(d).some(k=>!['wahl','karte'].includes(k))?fail('unbekanntes-feld'):move(d.wahl,d.karte)
 if(name==='neu'&&Object.keys(d).length)return fail('unbekanntes-feld')
 if(name==='neu'&&g?.status==='ende'){if(online){emit('neu');return ok}return start(cfg)}
 return fail('unbekannte-aktion')
}
function pause(flag){
 if(!g||online||g.status!=='spiel')return fail()
 if(paused!==flag){paused=flag;selected=-1;render();emit(flag?'pausiert':'weiter')}
 return ok
}
$('start').onclick=()=>start({modus:$('mode').value,stufe:$('bot').value,stil:$('style').value})
$('mode').onchange=()=>$('level').hidden=$('mode').value!=='bot'
$('style').onchange=()=>document.body.className=$('style').value
$('extra').onclick=()=>move(-1,-1)
$('again').onclick=()=>aktion('neu')
$('back').onclick=stop
stop()
window.GeckoClever=Object.freeze({version:'2.0.0',bereit:true,whenReady:()=>Promise.resolve(window.GeckoClever),start,stop,pause:()=>pause(true),resume:()=>pause(false),aktion,zustand:()=>copy({...g,pausiert:paused,status:g?.status||'start'}),einstellungen:()=>copy(cfg||{}),startbildschirm:stop})
emit('bereit',{version:'2.0.0'})
})()
