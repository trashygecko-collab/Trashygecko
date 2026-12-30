(()=>{
'use strict'
const $=id=>document.getElementById(id),copy=structuredClone
const names=['Gelb','Blau','Grün','Orange','Lila','Joker']
const paper=['#ffe485','#acdcff','#aff0c1','#ffbd88','#dfc4ff']
const paint=[['#ffcc2c','#332715'],'Saphir','Smaragd',['#fb7e20','#431d0f'],'Flieder',['#ffffff','#182134']]
let g,cfg,seat=0,selected=null,paused=false,timer,ended=false,online=false
const ok={ok:true},fail=(fehler='aktion-nicht-erlaubt')=>({ok:false,fehler})
const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent('geckoclever:'+name,{detail:copy(detail)}))
const record=()=>{try{return +localStorage.geckocleverBruecken||0}catch{return 0}}
const yellow=[3,6,5,2,1,5,1,2,4,3,4,6],yellowGrid=[3,6,5,0,2,1,0,5,1,0,2,4,0,3,4,6],yRow=[0,0,0,1,1,1,2,2,2,3,3,3],yCol=[0,1,2,0,1,3,0,2,3,1,2,3],rowGift=[0,1,2,16],blue=[2,7,12,3,8,11,4,6,10,5,9],green=[1,3,2,4,3,5,4,5,6],factor=[1,2,1,1,3,1,2,1,1]
const gift=[1,2,4,-1,-2,-3,-1,2,3,0,-2,3,-1,4,0,-3,-3]
const size=[12,11,9,9,9],fresh=()=>Array(5).fill(0)
const token=(p,k)=>gift.findIndex((v,i)=>v===k&&p.gifts[i]===1)
function entry(p,c,j,v){
 const a=p.werte[c],n=p.anzahl[c]
 let pts=0
 function award(k){if(p.gifts[k])return;p.gifts[k]=1;if(gift[k]===-3){p.gifts[k]=2;p.special+=6}}
 if(c===0){
 pts=3
 const r=yRow[j],col=yCol[j]
 if(!a.some((x,i)=>i!==j&&!x&&yRow[i]===r)){pts+=9;award(rowGift[r])}
 if(!a.some((x,i)=>i!==j&&!x&&yCol[i]===col)){pts+=6;award(3+col)}
 }else if(c===1){
 pts=5
 if(!blue.some((_,i)=>i!==j&&!a[i]&&Math.floor(i/3)===Math.floor(j/3))){pts+=7;award(7+Math.floor(j/3))}
 }else if(c===2){
 pts=3+j;if(j===2)award(11);if(j===5)award(12)
 }else if(c===3){pts=v*factor[j];if(n===2)award(13)}
 else{
 pts=3
 if(j&&a[j-1]+v===7){pts+=5;award(14)}
 if(j>=2&&v-a[j-1]===a[j-1]-a[j-2]&&v!==a[j-1]){pts+=9;award(15)}
 }
 a[j]=v;p.anzahl[c]++;p.score[c]+=pts
 p.gecko=2*Math.min(...p.score);p.punkte=p.score.reduce((x,y)=>x+y,p.gecko+p.special)
}
const botTurn=()=>cfg.modus==='bot'&&actor()>0
function actor(){return online?seat:g.status==='ende'?0:g.passiv?g.spieler.findIndex((p,i)=>i!==g.zug&&!p.fertig):g.zug}
function ready(){const i=actor();return !paused&&g.status==='spiel'&&i>=0&&!g.spieler[i].fertig&&g.passiv!==(i===g.zug)}
function options(){
 if(!ready()||g.throws<0)return []
 const p=g.spieler[actor()],list=[]
 function offer(d,c,v){
 const a=p.werte[c]
 for(let j=0;j<size[c];j++){
 const x=v||(c===0?yellow[j]:c===1?blue[j]:c===2?6:5)
 if(a[j]||c===0&&x!==yellow[j]||c===1&&x!==blue[j]||c===2&&(x<green[j]||j!==p.anzahl[c])||c===4&&j!==p.anzahl[c])continue
 const q=copy(p);entry(q,c,j,x)
 const gains=gift.flatMap((_,i)=>!p.gifts[i]&&q.gifts[i]?[i]:[])
 list.push({d,c,j,x,k:j*5+c,points:q.punkte-p.punkte,gains,q})
 }
 }
 g.dice.forEach((v,i)=>{
 if(g.used[i]||p.taken[i])return
 const extra=g.silver[i]&&(!g.passiv||p.picked)
 if(extra&&token(p,-2)<0||!extra&&g.silver[i]!==g.passiv)return
 for(let c=0;c<5;c++)if(i===5||i===c)offer(i+(extra?6:0),c,c===1?g.dice[1]+g.dice[5]:v)
 })
 gift.forEach((c,i)=>{if(c>=0&&p.gifts[i]===1)offer(-10-i,c,0)})
 return list
}
function roll(){
 g.dice=g.dice.map((v,i)=>g.used[i]||g.silver[i]?v:1+Math.floor(Math.random()*6))
}
function beginRoll(){
 roll()
 if(cfg.modus==='lernen')g.dice=[4,2,1,5,6,3]
 g.throws=0
}
function next(){
 g.used=Array(6).fill(false);g.silver=g.used.slice();g.throws=-1;g.passiv=false;g.dice=Array(6).fill(0)
 for(const p of g.spieler){p.taken=g.used.slice();p.picked=p.fertig=false}
}
function closeRoll(){g.throws=3;g.silver=g.used.map(x=>!x)}
function move(d,k,robot=false){
 if(!g||!ready()||botTurn()&&!robot)return fail()
 const i=actor(),p=g.spieler[i],unrolled=g.throws<0,rollOnly=unrolled&&d===-4&&k===-1&&!g.passiv
 if(unrolled&&!rollOnly||!unrolled&&d===-4)return fail()
 const a=options().find(x=>x.d===d&&x.k===k)
 if(!rollOnly&&!a&&!(d===-3&&k===-1)&&!(d===-1&&k===-1&&!g.passiv&&g.throws<3&&(p.extra||token(p,-1)>=0)))return fail()
 if(cfg.modus==='lernen'&&g.throws===0&&(!a||d!==0||k!==40))return fail()
 selected=null
 if(online){emit('zug',{wahl:d,karte:k,revision:p.revision});return ok}
 const before=copy(g)
 if(rollOnly){
 beginRoll()
 }else if(d===-3){
 if(g.passiv)p.fertig=true
 else{closeRoll();g.passiv=true}
 if(g.spieler.every((q,j)=>j===g.zug||q.fertig)){
 if(++g.zug===g.spieler.length){g.zug=0;g.runde++}
 if(g.runde>g.limit){g.runde--;g.status='ende'}else next()
 }
 }else if(d===-1){
 const idx=token(p,-1);if(idx>=0)p.gifts[idx]=2;else p.extra--;roll()
 }else{
 const q=g.spieler[i]=a.q
 if(d<0)q.gifts[-10-d]=2
 else if(d>=6||g.passiv){q.taken[d%6]=true;if(d>=6)q.gifts[token(p,-2)]=2;else q.picked=true}
 else{
 g.used[d]=true;g.throws++
 g.silver=g.silver.map((v,j)=>v||!g.used[j]&&g.dice[j]<g.dice[d])
 if(g.throws===3||g.used.every((v,j)=>v||g.silver[j]))closeRoll();else roll()
 }
 }
 render(before);return ok
}
function lost(d){return d<0||d>=6||g.passiv?0:g.dice.filter((v,j)=>!g.used[j]&&!g.silver[j]&&v<g.dice[d]).length}
function merit(a,level){
 const p=g.spieler[actor()]
 let gain=a.points+a.gains.length*6
 if(level==='Leicht')return gain*.4+Math.random()*9
 if(level==='Mittel')return gain
 const q=a.q
 const chain=a.gains.filter(i=>gift[i]>=0).reduce((s,i)=>s+q.anzahl[gift[i]]%3*2,0)
 const open=yellow.filter((_,i)=>!q.werte[0][i]&&yellow[i]===a.x).length
 return gain+chain+Math.min(...q.score)*1.5+(a.c===0?3-open:0)-lost(a.d)*(3-g.throws)*1.5-(a.d>=6?3:0)
}
function robot(){
 if(g.throws<0)return move(-4,-1,true)
 const p=g.spieler[actor()]
 const list=options().map(a=>[a,merit(a,cfg.stufe)]).sort((a,b)=>b[1]-a[1])
 if(cfg.stufe!=='Leicht'&&!g.passiv&&g.throws<3&&(p.extra||token(p,-1)>=0)&&(!list.length||list[0][0].points<4))return move(-1,-1,true)
 const a=list[0]?.[0];return a?move(a.d,a.k,true):move(-3,-1,true)
}
const rules=[
 'Je Treffer 3 Punkte. Eine volle Zeile gibt 9 weitere Punkte, eine volle Spalte 6. Die vier vorgedruckten Felder zählen als angekreuzt. Die Zeichen rechts und unten zeigen die jeweiligen Boni.',
 'Blau plus Weiß, auch wenn einer schon abgelegt ist. Jede Summe zählt einmal 5 Punkte. Jede volle Gruppe bringt weitere 7 und den Bonus rechts.',
 'Von links nach rechts. Erreiche das angezeigte Minimum. Die neun Schritte zählen 3 bis 11 Punkte.',
 'Freie Platzwahl. Der aufgedruckte Faktor multipliziert deinen Wert. Der dritte Eintrag schenkt eine lila Fünf.',
 'Je Zahl 3 Punkte. Zwei Nachbarn mit Summe 7 geben 5 extra. Drei Zahlen mit gleichem Abstand auf- oder abwärts geben 9 extra, auch überlappend. Der erste Siebener und die erste Treppe lösen Boni aus.'
]
const gifts=['Blau frei','Grün frei','Lila 5','Neuwurf','Zusatz','+6','Neuwurf','Grün frei','Orange 5','Gelb frei','Zusatz','Orange 5','Neuwurf','Lila 5','Gelb frei','+6','+6']
const source=['Reihe 1','Reihe 2','Reihe 3','Spalte 1','Spalte 2','Spalte 3','Spalte 4','Gruppe 1','Gruppe 2','Gruppe 3','Gruppe 4','Schritt 3','Schritt 6','3 Einträge','Summe 7','Treppe','Reihe 4']
const desc=k=>k===-1?'Alle freien Würfel im eigenen Zug erneut werfen.':k===-2?'Einen anderen Würfel vom Silbertablett zusätzlich werten.':k===-3?'Sofort sechs Sonderpunkte.':'Ein freies Feld in '+names[k]+' ohne Würfel belegen.'+(k===2?' Du erhältst eine Sechs.':k>2?' Du erhältst eine Fünf.':'')
function show(html){$('content').innerHTML=html;$('modal').showModal()}
$('close').onclick=()=>$('modal').close()
$('info').onclick=$('rules').onclick=()=>show(`<h2>Farbbrücken</h2>
<p>Wähle einen Würfel und tippe ein leuchtendes Feld an. Weiß passt überall. Niedrigere freie Würfel gleiten aufs Silbertablett. Die übrigen werden automatisch neu geworfen. Nach spätestens drei Wahlen liegen alle übrigen auf Silber.</p>
<p>Mit „Weiter“ schließt du deine Phase ab, auch vorzeitig. Jeder andere darf einmal vom selben Tablett wählen. Online geht das gleichzeitig. Am Gerät wechselt der angezeigte Name. Ein Neuwurf ist zu Beginn frei.</p>
<p>Tippe ein Bonuszeichen für Details. Farbgeschenke und Zusatzwürfel kannst du bis zu deiner letzten Phase aufheben. Nutze sie vor „Weiter“. Jede Quelle zählt einmal, auch wenn ein Geschenk die nächste auslöst.</p>
${rules.map((r,c)=>'<p><b>'+names[c]+'</b> '+r+'</p>').join('')}
<p>Solo 10 Runden, zu zweit 8, zu dritt 6, zu viert 5. Alle sind pro Runde einmal aktiv. Gecko-Bonus: doppelte Punktzahl der schwächsten Farbe zusätzlich. Höchste Gesamtzahl gewinnt, Gleichstand teilt den Sieg.</p>`)
function sound(name){try{if(name==='roll')TGSound.wuerfel(3);else TGSound.spielen('arcade-'+name,.38)}catch{}}
function button(label,fn,cls=''){
 const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=fn;return b
}
function pick(d){
 selected=selected===d?null:d;render()
 if(selected!==null){
 const el=document.querySelector('.hot')
 if(el){const rect=el.getBoundingClientRect(),top=document.querySelector('header').getBoundingClientRect().bottom;if(rect.top<top||rect.bottom>innerHeight)window.scrollBy({top:rect.top-top-32,behavior:'smooth'})}
 }
}
function bonus(p,i,list,can){
 const k=gift[i],state=p.gifts[i],code=-10-i
 const btn=button((state===2?'✓ ':state?'★ ':'')+(k===-1?'↻':k===-2?'＋1':gifts[i]),()=>{
 let txt='<h3>'+source[i]+' · '+gifts[i]+'</h3><p>'+desc(k)+'</p><p>'+['Noch gesperrt','Verfügbar','Eingelöst'][state]+'</p>'
 show(txt)
 if(state===1&&can&&k>=0){
 const use=button('Feld auswählen',()=>{$('modal').close();pick(code)},'primary')
 use.disabled=!list.some(a=>a.d===code);$('content').append(use)
 }
 },'gift state'+state)
 btn.title=source[i]+' · '+gifts[i];btn.setAttribute('aria-label',btn.title);return btn
}
function board(p,list,can){
 $('cards').replaceChildren()
 paper.forEach((color,c)=>{
 const box=document.createElement('section')
 box.className='card';box.style.background=color
 const title=button(names[c]+' · '+p.score[c]+' P.  ⓘ',()=>show('<h2>'+names[c]+'</h2>'+rules[c]),'title')
 box.append(title)
 const row=(n)=>{const div=document.createElement('div');div.className='line';div.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))';box.append(div);return div}
 let r
 if(c===0){
 let j=0
 for(let pos=0;pos<16;pos++){
 if(pos%4===0)r=row(5)
 const fixed=!yellowGrid[pos]
 if(fixed){
 const el=button('',()=>{},'cell filled vorgedruckt')
 el.disabled=true;el.textContent='✕';el.setAttribute('aria-label','Vorgedrucktes Feld')
 r.append(el)
 }else{
 const x=p.werte[c][j],a=list.find(o=>o.c===c&&o.j===j&&o.d===selected)
 const el=button('',()=>move(a.d,a.k),'cell'+(a?' hot':x?' filled':''))
 el.disabled=!a
 el.innerHTML=x?'✓ '+x:a?a.x+'<small>+'+a.points+' P.'+(a.gains.length?' ★':'')+'</small>':yellow[j]
 r.append(el);j++
 }
 if(pos%4===3)r.append(bonus(p,rowGift[pos>>2],list,can))
 }
 r=row(5);for(let i=3;i<7;i++)r.append(bonus(p,i,list,can))
 }else{
 for(let j=0;j<size[c];j++){
 if(c===1&&j%3===0)r=row(4)
 if(c>=2&&j%3===0)r=row(3)
 const x=p.werte[c][j],a=list.find(o=>o.c===c&&o.j===j&&o.d===selected)
 const label=[yellow[j],blue[j],'≥'+green[j],'×'+factor[j],j+1][c]
 const el=button('',()=>move(a.d,a.k),'cell'+(a?' hot':x?' filled':''))
 el.disabled=!a
 el.innerHTML=x?'✓ '+x+(c===3?'×'+factor[j]:''):a?a.x+'<small>+'+a.points+' P.'+(a.gains.length?' ★':'')+'</small>':label
 if(!x&&c===2&&!a)el.innerHTML+='<small>+'+(j+3)+' P.</small>'
 r.append(el)
 if(c===1&&(j%3===2||j===10)){if(j===10)r.append(document.createElement('span'));r.append(bonus(p,7+Math.floor(j/3),list,can))}
 if(c===2&&(j===2||j===5)){
 const b=bonus(p,j===2?11:12,list,can);b.style.gridColumn='3';r.append(b)
 }
 }
 }
 if(c>=3){
 r=row(c===3?1:2)
 for(const i of c===3?[13]:[14,15]){
 const b=bonus(p,i,list,can);b.prepend(source[i]+' → ');r.append(b)
 }
 }
 $('cards').append(box)
 })
}
function render(before){
 clearTimeout(timer)
 if(!g||g.status==='invited')return
 const i=actor(),p=g.spieler[i];if(!p)return
 const done=g.status==='ende',unrolled=g.throws<0,can=ready()&&!botTurn(),list=options()
 const learning=cfg.modus==='lernen',first=learning&&!done&&g.throws===0
 if(first)for(const a of list.slice())if(a.d!==0||a.k!==40)list.splice(list.indexOf(a),1)
 $('board').hidden=false;$('home').hidden=true
 $('trainerToggle').textContent=$('help').checked?'Hilfe an':'Hilfe aus'
 $('trainerToggle').setAttribute('aria-pressed',String($('help').checked))
 $('cards').classList.toggle('choosing',selected!==null)
 const phase=g.passiv?'Silber':unrolled?'Würfeln':g.throws===3?'Bonusphase':'Wurf '+(g.throws+1)+'/3'
 $('turn').textContent=paused?'Pause':done?'Endstand':(g.passiv?p:g.spieler[g.zug]).name+' · '+phase
 $('round').textContent=g.runde+'/'+g.limit+' · '+p.punkte+' P.'
 const prev=before?.spieler[i]
 const old=Array.from(document.querySelectorAll('.die')).map(b=>[b.dataset.i,b.getBoundingClientRect()])
 for(const id of ['dice','used','tray','free'])$(id).replaceChildren()
 g.dice.forEach((v,j)=>{
 const choice=list.find(o=>o.d===j||o.d===j+6)
 const b=button('',()=>choice&&pick(choice.d),'die')
 b.dataset.i=j;b.disabled=!can||!choice;b.setAttribute('aria-label',unrolled?names[j]+' ungewürfelt':names[j]+' '+v)
 b.setAttribute('aria-pressed',!!choice&&choice.d===selected)
 const a=document.createElement('canvas');TGWuerfel.aktualisieren(a,unrolled?0:v,paint[j],j);b.append(a)
 $(g.used[j]?'used':g.silver[j]?'tray':'dice').append(b)
 if(before&&g.silver[j]&&!before.silver[j]){
 const rect=old.find(t=>+t[0]===j)?.[1]
 if(rect)requestAnimationFrame(()=>{const end=b.getBoundingClientRect();b.animate([{transform:'translate('+(rect.x-end.x)+'px,'+(rect.y-end.y)+'px)'},{transform:'none'}],{duration:320,easing:'ease-out'})})
 }
 })
 const count=k=>gift.filter((x,j)=>x===k&&p.gifts[j]===1).length
 $('extra').textContent=unrolled?'Würfeln':'↻ '+(p.extra+count(-1))
 $('extra').setAttribute('aria-label',unrolled?'Würfeln':'Neuwurf')
 $('extra').disabled=unrolled?(!can||g.passiv):(!can||first||g.passiv||g.throws===3||!(p.extra+count(-1)))
 $('plus').textContent='＋1 · '+count(-2)
 $('weiter').disabled=!can||unrolled||first
 for(const a of list.filter((a,j)=>a.d<=-10&&list.findIndex(x=>x.d===a.d)===j)){
 const b=button(gifts[-10-a.d],()=>pick(a.d),'primary');b.disabled=!can;$('free').append(b)
 }
 const choices=list.filter(a=>a.d===selected).sort((a,b)=>b.points-a.points)
 const best=choices[0]
 let hint=can?g.passiv&&!p.picked?'Wähle vom Silbertablett.':'Würfel oder Bonus wählen.':'Warte auf die anderen …'
 if(!list.length&&can)hint='Weiter oder verfügbare Neuwürfe nutzen.'
 if(can&&list.some(a=>a.d>=6))hint+=' Silber kostet jetzt ＋1.'
 if(best){
 hint=selected>=6?'Zusatzwahl · kostet ＋1.':'Leuchtendes Feld wählen.'
 if($('help').checked)hint+=' '+(selected>=0&&selected<6&&!g.passiv?lost(selected)+' auf Silber. ':'')+'Bis +'+best.points+' P. '+best.gains.map(j=>source[j]+' → '+gifts[j]).join(' · ')
 }else if(can&&$('help').checked&&list.length){
 const a=list.reduce((x,y)=>x.points>y.points?x:y)
 hint+=' '+names[a.c]+' bringt +'+a.points+' P.'+(a.gains.length?' Bonus: '+gifts[a.gains[0]]:'')
 }
 if(!learning&&can&&selected===null&&g.throws===3&&!list.length)hint='Tippe Weiter, um die Phase abzuschließen.'
 if(learning)hint=first?(selected===0?'Tippe die 4 in Reihe 3 an.':'Tippe Gelb 4 an. Drei kleinere Würfel gehen auf Silber.'):g.throws===3?'Alle übrigen liegen auf Silber. Tippe Weiter.':'Noch freie Würfel wurden neu geworfen. Wähle einen und tippe ein helles Feld an.'
 if(unrolled)hint=can?'Tippe Würfeln an, um zu beginnen.':learning?'Warte …':'Warte auf die anderen …'
 $('hint').textContent=done?'':hint
 board(p,list,can)
 if(before){
 const gained=p.gifts.some((v,j)=>v&&!prev?.gifts[j])
 const chain=gained&&prev?.gifts.some((v,j)=>v===1&&p.gifts[j]===2&&gift[j]>=0)
 if(g.dice.join()!==before.dice.join())sound('roll')
 if(g.silver.some((x,j)=>x&&!before.silver[j]))sound('landen')
 if(gained)document.querySelectorAll('.gift').forEach((el,j)=>{if(!prev?.gifts[j]&&p.gifts[j])el.classList.add('flash')})
 if(gained)sound(chain?'level':'muenze');else if(p.punkte!==prev?.punkte)sound('kauf')
 }else sound('roll')
 $('scores').textContent=g.spieler.map(q=>q.name+' '+q.punkte).join(' · ')
 $('balance').textContent='Gecko +'+p.gecko+' · Sonderpunkte +'+p.special
 if(done&&!ended){
 ended=true
 const ranks=[...g.spieler].sort((a,b)=>b.punkte-a.punkte),top=ranks[0].punkte,win=ranks.filter(q=>q.punkte===top).map(q=>q.name)
 if(cfg.modus==='solo')try{localStorage.geckocleverBruecken=Math.max(record(),top)}catch{}
 emit('ende',{punkte:top,gewinner:win,ergebnis:copy(ranks)})
 $('winner').textContent=learning?'Beispiel beendet':cfg.modus==='solo'?top+' Punkte · Rekord '+record():'Sieg für '+win.join(' & ')+' · '+top
 $('abrechnung').replaceChildren()
 for(const q of ranks){
 const line=document.createElement('p');line.textContent=(1+ranks.findIndex(r=>r.punkte===q.punkte))+'. '+q.name+' · '+q.punkte+' Punkte\n'+q.score.map((x,j)=>names[j]+' '+x).join(' · ')+'\nSonderpunkte '+q.special+' · Gecko '+q.gecko;$('abrechnung').append(line)
 }
 sound(p.punkte===top?'sieg':'niederlage')
 $('back').hidden=online;$('finish').hidden=false;$('finish').scrollIntoView()
 }
 if(ready()&&botTurn())timer=setTimeout(robot,430)
}
function stop(){
 clearTimeout(timer);g=null;paused=ended=online=false;selected=null;cfg=null
 $('modal').close();$('home').hidden=false;$('board').hidden=$('finish').hidden=true
 window.scrollTo(0,0)
 $('record').textContent='Solo-Rekord · '+record()
 return ok
}
function start(opt={}){
 if(!opt||typeof opt!=='object'||Array.isArray(opt))return fail('ungueltige-daten')
 if(Object.keys(opt).some(k=>!['modus','stil','stufe','online','namen','bots'].includes(k)))return fail('unbekanntes-feld')
 const o={stil:'normal',modus:'solo',stufe:'Mittel',...opt}
 if(!['normal','klassisch','maedchen','buben'].includes(o.stil)||!['lernen','solo','bot','2','3','4'].includes(o.modus)||!['Leicht','Mittel','Schwer'].includes(o.stufe))return fail('ungueltige-daten')
 if('online' in o&&(!o.online||typeof o.online.id!=='string'||!o.online.id||Object.keys(o.online).some(k=>!['id','name'].includes(k))||('name'in o.online&&typeof o.online.name!=='string')))return fail('ungueltige-daten')
 if('bots'in o&&![1,2,3].includes(o.bots))return fail('ungueltige-daten')
 const n=Number(o.modus)||(o.modus==='bot'?1+(o.bots||1):1)
 if('namen'in o&&(!Array.isArray(o.namen)||o.namen.length!==n||o.namen.some(x=>typeof x!=='string'||!x.trim())))return fail('ungueltige-daten')
 stop();cfg=copy(o);document.body.className=o.stil;online=!!o.online
 $('home').hidden=true
 if(online){cfg.modus='online';return ok}
 const bots=TGBotNamen.ziehen(n-1,[])
 g={status:'spiel',zug:0,runde:1,limit:o.modus==='lernen'?1:[0,10,8,6,5][n],dice:Array(6).fill(0),spieler:Array.from({length:n},(_,i)=>({name:o.namen?.[i]||(o.modus==='bot'&&i?bots[i-1]:n===1?'Du':'Spieler '+(i+1)),anzahl:fresh(),score:fresh(),punkte:0,werte:fresh().map(()=>Array(12).fill(0)),extra:1,gifts:Array(17).fill(0),special:0,gecko:0}))}
 next();render();return ok
}
function aktion(name,d={}){
 if(!d||typeof d!=='object'||Array.isArray(d))return fail('ungueltige-daten')
 if(name==='stand'){
  if(Object.keys(d).some(k=>!['spiel','ich'].includes(k)))return fail('unbekanntes-feld')
  const s=d.spiel
  if(!online||!s||!Array.isArray(s.spieler)||!['invited','spiel','ende'].includes(s.status)||!Array.isArray(s.dice)||s.dice.length!==6||!s.spieler[s.zug])return fail()
  if(!Array.isArray(s.silver)||!Array.isArray(s.used)||s.used.length!==6||s.spieler.some(p=>!p||!Array.isArray(p.gifts)||!Array.isArray(p.werte)||p.werte.length!==5||!p.werte.every(Array.isArray)||!Array.isArray(p.score)||!Array.isArray(p.anzahl)))return fail()
  const i=s.spieler.findIndex(p=>p.id===cfg.online.id);if(i<0)return fail()
  if(g?.id===s.id&&g.spieler[seat]?.revision>s.spieler[i].revision)return fail()
  if(g?.id===s.id&&g.spieler.length===s.spieler.length&&g.spieler[seat]?.revision===s.spieler[i].revision&&g.status===s.status&&g.passiv===s.passiv&&g.spieler.every((p,j)=>p.name===s.spieler[j]?.name&&p.revision===s.spieler[j]?.revision))return ok
  if(s.status!=='ende'){ended=false;$('finish').hidden=true}
  if(g?.id&&g.id!==s.id){selected=null}
  if(g?.spieler[seat]?.revision!==s.spieler[i].revision)selected=null
  const prev=g;seat=i;g=copy(s);render(prev);return ok
 }
 if(name==='zug')return Object.keys(d).some(k=>!['wahl','karte'].includes(k))?fail('unbekanntes-feld'):move(d.wahl,d.karte)
 if(name==='neu'&&Object.keys(d).length)return fail('unbekanntes-feld')
 if(name==='neu'&&g?.status==='ende'){if(online){emit('neu');return ok}return start(cfg)}
 return fail('unbekannte-aktion')
}
function pause(flag){
 if(!g||online||g.status!=='spiel')return fail()
 if(paused!==flag){paused=flag;selected=null;render();emit(flag?'pausiert':'weiter')}
 return ok
}
$('start').onclick=()=>start({modus:$('mode').value,bots:+$('bots').value,stufe:$('bot').value,stil:$('style').value})
$('mode').onchange=()=>$('level').hidden=$('mode').value!=='bot'
$('style').onchange=()=>document.body.className=$('style').value
$('extra').onclick=()=>move(g?.throws<0?-4:-1,-1)
$('again').onclick=()=>aktion('neu')
$('back').onclick=stop
$('weiter').onclick=()=>move(-3,-1)
$('trainerToggle').onclick=()=>{$('help').checked=!$('help').checked;$('trainerToggle').textContent=$('help').checked?'Hilfe an':'Hilfe aus';render()}
$('plus').onclick=()=>show(desc(-2)+' Tippe dafür einen leuchtenden Würfel auf Silber an. Die normale Restwahl wird zuerst verbraucht.')
stop()
window.GeckoClever=Object.freeze({version:'2.0.0',bereit:true,whenReady:()=>Promise.resolve(window.GeckoClever),start,stop,pause:()=>pause(true),resume:()=>pause(false),aktion,zustand:()=>copy({...g,pausiert:paused,status:g?.status||'start'}),einstellungen:()=>copy(cfg||{}),startbildschirm:stop})
emit('bereit',{version:'2.0.0'})
})()
