(()=>{
'use strict'
const $=id=>document.getElementById(id),copy=structuredClone
const names=['Gelb','Blau','Grün','Orange','Lila','Joker']
const paper=['#ffe485','#acdcff','#aff0c1','#ffbd88','#dfc4ff']
const paint=[['#ffcc2c','#332715'],'Saphir','Smaragd',['#fb7e20','#431d0f'],'Flieder',['#ffffff','#182134']]
// Gleiche Farben wie die Würfel (TGWuerfel.farben), für die Zuordnung auf den Karten.
const dieFarben=[['#ffcc2c','#332715'],['#22549b','#fffaf0'],['#13735c','#fffae5'],['#fb7e20','#431d0f'],['#bea2ed','#301748'],['#ffffff','#182134']]
const farbNom=['gelbe','blaue','grüne','orange','lila']
const farbAkk=['gelben','blauen','grünen','orangen','lila']
const farbDat=['gelben','blauen','grünen','orangen','lila']
const tips=['Paar gleich oder Summe 7','Paarsumme 6 oder 9','Treppe von 2 bis 6','Faktoren ×1 · ×1 · ×2','Gerade und ungerade im Wechsel']
const rules=['Je 2 Punkte. Jedes abgeschlossene Paar bringt zusätzlich 10 bei Gleichheit oder Summe 7.','Je 2 Punkte. Pro Paar zusätzlich 10 für Summe 6 oder 9, 4 für 7 oder 8.','Mindestens 2, 3, 4, 5, 6, dann wieder 2. Erfolg bringt Mindestzahl plus 2 Punkte. Ein Fehlversuch zählt 0 und geht eine Stufe weiter.','Augenzahl mal Faktor. Jede dritte Zahl zählt doppelt.','Erste Zahl und jeder Wechsel der Parität bringen 6 Punkte. Wiederholung zählt 0 und setzt die neue Vorgabe.']
let g,cfg,seat=0,selected=-1,paused=false,timer,ended=false,online=false,lastRating=null
const ok={ok:true},fail=(fehler='aktion-nicht-erlaubt')=>({ok:false,fehler})
const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent('geckoclever:'+name,{detail:copy(detail)}))
const record=()=>{try{return Number(localStorage.geckocleverRekord)||0}catch{return 0}}
const fresh=()=>Array(5).fill(0)
const roll=()=>1+Math.floor(Math.random()*6)
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const joinUnd=a=>a.length?a.length===1?a[0]:a.slice(0,-1).join(', ')+' und '+a.at(-1):''
const joinOder=a=>a.length?a.length===1?a[0]:a.slice(0,-1).join(', ')+' oder '+a.at(-1):''
const geradeWort=n=>n%2===0?'gerade':'ungerade'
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
function entry(p,c,v,log,auto=false){
 const n=p.anzahl[c]++,prev=p.werte[c][n-1]
 const pts=value(c,v,n,prev)
 p.score[c]+=pts
 p.werte[c][n]=v
 if(log)log.push({c,v,n,pts,prev,auto,trigger:n%3===2})
 if(n%3===2){p.extra++;entry(p,(c+1)%5,7-v,log,true)}
 p.punkte=p.score.reduce((a,b)=>a+b,2*Math.min(...p.score))
 return pts
}
function actor(){return online?seat:g.status==='ende'?0:g.passiv?g.spieler.findIndex((p,i)=>!p.fertig&&i!==g.zug):g.zug}
function ready(){return g?.status==='spiel'&&!paused&&actor()>=0&&!g.spieler[actor()].fertig&&g.passiv!==(actor()===g.zug)}
function legal(d){
 if(!ready()||g.used[d])return false
 return g.passiv||g.first<0||g.dice[d]%2!==g.first%2||!g.dice.some((v,i)=>!g.used[i]&&v%2!==g.first%2)
}
const schnapp=p=>({score:[...p.score],extra:p.extra,anzahl:[...p.anzahl],punkte:p.punkte,werte:p.werte.map(a=>[...a])})
function bewerte(p,c,d){
 const q=copy(p),log=[],vor=schnapp(p)
 entry(q,c,g.dice[d],log)
 return {d,c,q,log,vor,nach:schnapp(q),gain:q.punkte-p.punkte,direct:q.score[c]-p.score[c],extraDelta:q.extra-p.extra}
}
function kandidaten(p){
 const liste=[]
 for(let d=0;d<6;d++)if(legal(d)){
  if(d===5)for(let c=0;c<5;c++)liste.push(bewerte(p,c,d))
  else liste.push(bewerte(p,d,d))
 }
 return liste.sort((a,b)=>b.gain-a.gain||b.extraDelta-a.extraDelta||b.direct-a.direct||a.c-b.c||a.d-b.d)
}
function move(d,c,bot=false){
 if(!ready()||(!bot&&cfg.modus==='bot'&&actor()===1))return fail()
 const p=g.spieler[actor()]
 if(!Number.isInteger(d)||!Number.isInteger(c))return fail('ungueltige-daten')
 if(d===-1?(c!==-1||g.passiv||!p.extra):(d<0||d>5||!legal(d)||c<0||c>4||d!==5&&d!==c))return fail()
 selected=-1
 if(online){
  const q=copy(p),log=[],vor=schnapp(p)
  entry(q,c,g.dice[d],log)
  lastRating=ratingAus(vor,schnapp(q),log,p.name)
  render();emit('zug',{wahl:d,karte:c,revision:p.revision});return ok
 }
 if(d===-1){p.extra--;reroll()}
 else{
  const vor=schnapp(p),log=[]
  entry(p,c,g.dice[d],log)
  lastRating=ratingAus(vor,schnapp(p),log,p.name)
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

// ---------- Spieltrainer: Erklärungen aus der tatsächlichen Spiellogik ----------
function eintragErklaerung(e){
 const {c,v,n,pts,prev}=e
 if(c===0){
  if(n%2===0)return `${pts} P. Grundwert. Der erste Eintrag eines Paares bringt nur den Grundwert.`
  if(pts>2)return `${pts} P.: 2 P. Grundwert und 10 P. Paarprämie, weil ${prev} und ${v} ${prev===v?'gleich sind':'zusammen 7 ergeben'}.`
  return `${pts} P. Grundwert; keine Paarprämie, weil ${prev} und ${v} weder gleich sind noch zusammen 7 ergeben.`
 }
 if(c===1){
  const sum=prev+v
  if(n%2===0)return `${pts} P. Grundwert. Die Prämie gibt es erst beim zweiten Eintrag des Paares.`
  if(pts===12)return `12 P.: 2 P. Grundwert und 10 P. Prämie für die Summe ${sum} (6 oder 9).`
  if(pts===6)return `6 P.: 2 P. Grundwert und 4 P. Prämie für die Summe ${sum} (7 oder 8).`
  return `${pts} P. Grundwert; die Summe ${sum} bringt keine Prämie (Prämie gibt es für 6, 7, 8 oder 9).`
 }
 if(c===2){
  const need=2+n%5
  if(pts>0)return `${pts} P.: Mindestzahl ${need} erreicht, dazu 2 P.`
  return `0 P., weil ${v} unter der Mindestzahl ${need} liegt. Nächste Stufe: mindestens ${2+((n+1)%5)}.`
 }
 if(c===3)return n%3===2?`${pts} P.: ${v} mal 2, weil jeder dritte Eintrag doppelt zählt.`:`${pts} P.: ${v} mal 1. Der dritte Eintrag zählt doppelt.`
 if(n===0)return `6 P. für den ersten Eintrag.`
 if(pts>0)return `6 P. für den Wechsel der Parität von ${prev} (${geradeWort(prev)}) zu ${v} (${geradeWort(v)}).`
 return `0 P., weil ${prev} und ${v} beide ${geradeWort(v)} sind. Neue Vorgabe ist ${v}; die nächste Zahl soll ${v%2===0?'ungerade':'gerade'} sein.`
}
function eintragKurz(e){
 const {c,v,n,pts,prev}=e
 if(c===0)return n%2===0?`${pts} P. (Grundwert)`:(pts>2?`${pts} P. = 2 Grund + 10 Paarprämie (${prev} und ${v} ${prev===v?'gleich':'Summe 7'})`:`${pts} P. (nur Grundwert; ${prev} und ${v} passen nicht)`);
 if(c===1){
  const sum=prev+v
  if(n%2===0)return `${pts} P. (Grundwert)`
  if(pts===12)return `12 P. = 2 Grund + 10 Prämie (Summe ${sum})`
  if(pts===6)return `6 P. = 2 Grund + 4 Prämie (Summe ${sum})`
  return `${pts} P. (nur Grundwert; Summe ${sum} bringt keine Prämie)`
 }
 if(c===2){
  const need=2+n%5
  return pts>0?`${pts} P. (Mindestzahl ${need} erreicht + 2)`:`0 P. (${v} unter Mindestzahl ${need}; nächste Stufe ${2+((n+1)%5)})`
 }
 if(c===3)return n%3===2?`${pts} P. (${v} × 2, doppelt)`:`${pts} P. (${v} × 1)`
 if(n===0)return `6 P. (erster Eintrag)`
 return pts>0?`6 P. (Wechsel ${prev} zu ${v})`:`0 P. (${prev} und ${v} beide ${geradeWort(v)}; Vorgabe ${v})`
}
function ratingAus(vor,nach,log,name){
 const teile=[]
 for(const e of log){
  let s=(e.auto?'Automatisch ':'')+`${names[e.c]} ${e.v}: ${eintragKurz(e)}`
  if(e.trigger)s+=` → Kartenbonus ausgelöst: 1 Neuwurf + automatisch ${7-e.v} auf ${names[(e.c+1)%5]}`
  teile.push(s)
 }
 const karten=nach.score.reduce((a,b)=>a+b,0)-vor.score.reduce((a,b)=>a+b,0)
 const gesamt=nach.punkte-vor.punkte
 const balance=gesamt-karten
 const min=nach.score.indexOf(Math.min(...nach.score))
 const schluss=`Karten zusammen +${karten} P., Balancebonus ${balance>0?'+'+balance+' P. ('+names[min]+' zählt doppelt)':'0 P.'} → gesamt +${gesamt} P. (${vor.punkte} → ${nach.punkte}).`
 return {name,teile,schluss}
}
function nomW(d,v){return d===5?`der weiße Joker (${v})`:`der ${farbNom[d]} Würfel (${v})`}
function akkW(d,v){return d===5?`den weißen Joker (${v})`:`den ${farbAkk[d]} Würfel (${v})`}
function datW(d,v){return d===5?`dem weißen Joker (${v})`:`dem ${farbDat[d]} Würfel (${v})`}
function kurzW(d){return `${d===5?'Joker':names[d]} ${g.dice[d]}`}
function langListe(ds){return joinUnd(ds.map(d=>nomW(d,g.dice[d])))}
function kurzListe(ds){return joinUnd(ds.map(kurzW))}
function needInfo(p,c){
 const n=p.anzahl[c],last=p.werte[c][n-1]
 if(c===0){
  if(n%2===0)return {main:'Jetzt eine beliebige Zahl (1–6) als ersten Wert',sub:'Das bringt 2 P. Grundwert. Der zweite Eintrag bildet das Paar.'}
  const a=[...new Set([last,7-last])].sort((x,y)=>x-y)
  return {main:`Jetzt ${joinOder(a.map(String))} (gleiche Zahl oder Summe 7)`,sub:`Nur ${a.length===2?'diese beiden Zahlen bringen':'diese Zahl bringt'} die Paarprämie von 10 P.; jede andere Zahl nur 2 P.`}
 }
 if(c===1){
  if(n%2===0)return {main:'Jetzt eine beliebige Zahl (1–6) als ersten Wert',sub:'Das bringt 2 P. Grundwert. Der zweite Eintrag bildet das Paar.'}
  const prim=[...new Set([6-last,9-last])].filter(x=>x>=1&&x<=6).sort((a,b)=>a-b).map(x=>`${x} (Summe ${last+x})`)
  const sek=[...new Set([7-last,8-last])].filter(x=>x>=1&&x<=6).sort((a,b)=>a-b).map(x=>`${x} (Summe ${last+x})`)
  const sub=sek.length?`Noch +4 P. für ${joinOder(sek)}. Andere Zahl: nur 2 P.`:'Andere Zahl: nur 2 P.'
  return {main:`Jetzt ${joinOder(prim)} – +10 P.`,sub}
 }
 if(c===2){
  const need=2+n%5,rest=[]
  for(let x=need;x<=6;x++)rest.push(String(x))
  return {main:need===6?'Jetzt eine 6 (Mindestzahl 6)':`Jetzt mindestens ${need} (${joinOder(rest)})`,sub:`Mindestzahl ${need} erreicht: ${need+2} P. (Mindestzahl + 2). Darunter: 0 P., die Stufe steigt trotzdem.`}
 }
 if(c===3){
  const fac=n%3===2?2:1
  return {main:fac===2?'Jetzt eine beliebige Zahl (1–6) – zählt doppelt':'Jetzt eine beliebige Zahl (1–6) – zählt einfach',sub:fac===2?'Punkte = Augenzahl × 2. Dieser dritte Eintrag löst auch den Kartenbonus aus.':'Punkte = Augenzahl. Der dritte Eintrag zählt doppelt und löst den Kartenbonus aus.'}
 }
 if(n===0)return {main:'Jetzt eine beliebige Zahl (1–6) als erste Zahl',sub:'Der erste Eintrag bringt immer 6 P. Danach zählt jeder Wechsel zwischen gerade und ungerade.'}
 const wantEven=last%2!==0
 return {main:wantEven?'Jetzt gerade Zahl (2, 4 oder 6)':'Jetzt ungerade Zahl (1, 3 oder 5)',sub:`Wechsel von ${last} (${geradeWort(last)}) zu einer ${wantEven?'geraden':'ungeraden'} Zahl: +6 P. Gleiche Art wie ${last}: 0 P.`}
}
function card(p,c,full,pv,gain){
 const n=p.anzahl[c],alle=p.werte[c].slice(0,n),zeige=alle.slice(full?0:-5)
 const info=needInfo(p,c),bis=3-(n%3),next=names[(c+1)%5]
 const bonus=bis===1
  ?(pv!=null?`Nächster Eintrag löst Bonus aus: 1 Neuwurf und automatisch ${7-pv} auf ${next}.`:`Nächster Eintrag löst Bonus aus: 1 Neuwurf und automatisch 7 minus Zahl auf ${next}.`)
  :`Noch ${bis} Einträge bis zum Bonus: 1 Neuwurf und automatisch 7 minus Zahl auf ${next}.`
 const werte=zeige.length?zeige.map(x=>'<span>'+x+'</span>').join(''):'<span class="leer">Noch keine Werte</span>'
 return `<div class="karte-kopf" style="--die:${dieFarben[c][0]};--die-text:${dieFarben[c][1]}"><span class="karte-name">${names[c]}</span><span class="karte-punkte">${p.score[c]}<small> P.</small></span></div>
<div class="karte-inhalt"><div class="karte-zuordnung">Nur der ${farbNom[c]} Würfel oder der weiße Joker passt hier.</div>
<div class="need">${info.main}</div><div class="need-sub">${info.sub}</div>
<div class="track">${werte}</div><div class="karten-bonus">${bonus}</div>${gain!=null?`<div class="gewinn">Jetzt eintragen: +${gain} P.</div>`:''}</div>`
}
function showCard(p,c){
 const html='<div class="card" style="--paper:'+paper[c]+'">'+card(p,c,true)+'</div><p><b>'+names[c]+'</b> '+rules[c]+'</p><p>Einträge: '+p.anzahl[c]+' · Punkte auf dieser Karte: '+p.score[c]+' P.</p>'
 show(html)
}
function ersterWurf(){return g.used.findIndex((u,i)=>u&&g.dice[i]===g.first)}
function moeglichkeitenText(){
 if(selected>=0){
  const v=g.dice[selected]
  if(selected===5)return `Der weiße Joker (${v}) passt auf jede Karte; alle fünf Karten sind hervorgehoben und zeigen deinen Gewinn.`
  return `Der ${farbNom[selected]} Würfel passt nur auf die Karte ${names[selected]}; alle anderen Karten sind ausgegraut.`
 }
 const legalD=[]
 for(let d=0;d<6;d++)if(legal(d))legalD.push(d)
 const opp=g.first%2===0?'ungerade':'gerade'
 if(g.passiv){
  const usedD=[]
  for(let d=0;d<6;d++)if(g.used[d])usedD.push(d)
  return `${g.spieler[g.zug].name} hat ${kurzListe(usedD)} gewählt. Für deine Restwahl bleiben ${kurzListe(legalD)}. Wähle einen und lege ihn auf seine Farbkarte; der Joker passt auf jede Karte.`
 }
 if(g.first<0)return `1. Wahl: ${kurzListe(legalD)}. Farbwürfel nur auf ihre Karte, der weiße Joker auf jede. Danach gilt: auf gerade folgt ungerade – und umgekehrt.`
 const fd=ersterWurf()
 if(legalD.some(d=>g.dice[d]%2!==g.first%2))return `Erste Zahl: ${nomW(fd,g.first)}. Jetzt brauchst du eine ${opp} Zahl. Erlaubt: ${kurzListe(legalD)}.`
 return `Erste Zahl: ${nomW(fd,g.first)}. Es gibt keine ${opp} Zahl mehr – erlaubt: ${kurzListe(legalD)}.`
}
function nichtNutzbarZeilen(can){
 if(!can)return []
 const blocked=[]
 for(let d=0;d<6;d++)if(!legal(d))blocked.push(d)
 if(!blocked.length)return []
 if(g.passiv)return [{label:'Nicht nutzbar',text:`${kurzListe(blocked)} – ${blocked.length===1?'diesen Würfel':'diese beiden Würfel'} hat ${g.spieler[g.zug].name} schon gewählt.`}]
 if(g.first>=0){
  const zeilen=[],used=blocked.filter(d=>g.used[d]),parity=blocked.filter(d=>!g.used[d])
  if(used.length)zeilen.push({label:'Nicht nutzbar',text:`${kurzListe(used)} – schon für deine erste Zahl verbraucht.`})
  if(parity.length){
   const opp=g.first%2===0?'ungerade':'gerade'
   zeilen.push({label:'Nicht nutzbar',text:`${kurzListe(parity)} – ${parity.length===1?'dieser Würfel ist':'diese Würfel sind'} ${geradeWort(g.first)} wie deine erste Zahl ${g.first}. Du brauchst eine ${opp} Zahl.`})
  }
  return zeilen
 }
 return []
}
function bonusKette(log){
 const teile=[]
 for(const e of log){
  if(!e.trigger)continue
  const next=names[(e.c+1)%5]
  teile.push(e.auto?`Automatisch ${e.v} auf ${names[e.c]} löst wieder Bonus aus: 1 Neuwurf + automatisch ${7-e.v} auf ${next}.`:`Dabei Bonus: 1 Neuwurf + automatisch ${7-e.v} auf ${next}.`)
 }
 return teile.join(' ')
}
function bonusSatz(p){
 const bis=[0,1,2,3,4].map(c=>3-(p.anzahl[c]%3)),min=Math.min(...bis),karten=[0,1,2,3,4].filter(c=>bis[c]===min)
 let s=min===1
  ?`Nächster Eintrag auf ${joinOder(karten.map(c=>names[c]))} löst den Bonus aus: 1 Neuwurf + automatisch 7 minus Zahl auf der nächsten Karte.`
  :`Nächster Bonus auf ${names[karten[0]]} in ${min} Einträgen: 1 Neuwurf + automatisch 7 minus Zahl auf ${names[(karten[0]+1)%5]}.`
 if(g.passiv){
  s+=p.extra>0?` In der Restwahl kein Neuwurf; ${p.extra===1?'dein 1 Neuwurf gilt':'deine '+p.extra+' Neuwürfe gelten'} für deinen nächsten Zug.`:` Kein Neuwurf mehr übrig.`
 }else{
  s+=p.extra>0?` Neuwurf: ${p.extra===1?'1 übrig':'noch '+p.extra} (ersetzt freie Würfel${g.first>=0?'; die erste Zahl bleibt':''}).`:` Neuwurf: keiner mehr übrig.`
 }
 return s
}
function empfehlungText(p,alle){
 const best=alle[0]
 if(!best)return 'Gerade ist kein Zug möglich.'
 if(selected<0){
  if(best.gain<=0&&p.extra>0&&!g.passiv)return `Neu würfeln: Kein Eintrag bringt gerade Punkte, du hast noch ${p.extra===1?'1 Neuwurf':p.extra+' Neuwürfe'}. Der Neuwurf ersetzt alle freien Würfel${g.first>=0?'; deine erste Zahl bleibt liegen':''}.`
  let s=`Lege ${akkW(best.d,g.dice[best.d])} auf die Karte ${names[best.c]}: +${best.gain} P.`
  if(best.gain===0)s+=' Ein Zug mit Punkten ist gerade nicht möglich.'
  else{
   const gleich=alle.filter(k=>k!==best&&k.gain===best.gain).length
   s+=gleich?` Genauso viel bringt ein anderer Zug${best.extraDelta>0?' – hier kommt ein Neuwurf dazu':''}.`:' Das ist der höchste direkte Gewinn.'
  }
  const k=bonusKette(best.log)
  if(k)s+=' '+k
  return s
 }
 const v=g.dice[selected],gewaehlt=alle.find(k=>k.d===selected)
 if(!gewaehlt)return 'Für diesen Würfel gibt es gerade keine Karte.'
 if(selected!==5&&best.d!==selected&&best.gain>gewaehlt.gain){
  let s=`Mit ${datW(selected,v)} auf ${names[selected]}: +${gewaehlt.gain} P. Tipp: Lege ${akkW(best.d,g.dice[best.d])} auf ${names[best.c]} – das bringt +${best.gain} P.`
  const k=bonusKette(best.log)
  if(k)s+=' '+k
  return s
 }
 let s
 if(selected===5)s=`Der weiße Joker (${v}) passt auf jede Karte. Am besten auf ${names[gewaehlt.c]} legen: +${gewaehlt.gain} P.`
 else s=`Lege ${akkW(selected,v)} auf die Karte ${names[gewaehlt.c]}: +${gewaehlt.gain} P.`
 if(gewaehlt.gain===0)s+=' Ein Zug mit Punkten ist gerade nicht möglich.'
 else{
  const gleich=alle.filter(k=>k.d!==selected&&k.gain===gewaehlt.gain).length
  s+=gleich?' Genauso viel bringt der beste andere Zug.':' Das ist der höchste direkte Gewinn.'
 }
 const k=bonusKette(gewaehlt.log)
 if(k)s+=' '+k
 if(selected===5&&best.d!==5&&best.gain>gewaehlt.gain)s+=` Tipp: Lege ${akkW(best.d,g.dice[best.d])} auf ${names[best.c]} – das bringt +${best.gain} P.`
 return s
}
function hilfeZeilen(p,can){
 if(!can){
  let text
  if(paused)text='Das Spiel ist pausiert. Mit „Weiter“ geht es weiter.'
  else if(cfg.modus==='bot'&&actor()===1)text=g.passiv?`${p.name} (Bot) wählt jetzt einen der übrigen Würfel.`:`${p.name} (Bot) ist am Zug und wählt zwei Würfel.`
  else if(online){
   if(p.fertig)text='Du hast deine Wahl getroffen. Warte auf die anderen.'
   else if(g.passiv&&actor()===g.zug)text='Du hast zwei Würfel gewählt. Die anderen wählen jetzt je einen Restwürfel.'
   else text=`Warte auf ${g.spieler[g.zug]?.name||'den aktiven Spieler'}.`
  }else text='Bitte warte einen Moment.'
  return [{label:'Hinweis',text}]
 }
 const alle=kandidaten(p),zeilen=[]
 zeilen.push({label:'Empfehlung',text:empfehlungText(p,alle)})
 zeilen.push({label:'Möglichkeiten',text:moeglichkeitenText()})
 zeilen.push(...nichtNutzbarZeilen(true))
 zeilen.push({label:'Bonus',text:bonusSatz(p)})
 return zeilen
}
function renderHilfe(p,can,done){
 const hilfe=$('hilfe'),an=$('help').checked
 $('trainerToggle').textContent='Trainer: '+(an?'An':'Aus')
 $('trainerToggle').setAttribute('aria-pressed',an?'true':'false')
 if(done||!an){hilfe.hidden=true;return}
 hilfe.hidden=false
 const zeilen=hilfeZeilen(p,can)
 $('trainer').innerHTML=zeilen.map(z=>`<p><span class="tr-label">${esc(z.label)}:</span> ${esc(z.text)}</p>`).join('')
 if(lastRating){
  $('rating').hidden=false
  $('rating').innerHTML=`<span class="tr-label">Letzte Wertung${lastRating.name?' · '+esc(lastRating.name):''}</span>`+lastRating.teile.map(t=>`<p>${esc(t)}</p>`).join('')+`<p class="tr-summe">${esc(lastRating.schluss)}</p>`
 }else $('rating').hidden=true
}
function renderAbrechnung(){
 const top=Math.max(...g.spieler.map(q=>q.punkte)),win=g.spieler.filter(q=>q.punkte===top).map(q=>q.name)
 if(cfg.modus==='solo'){
  $('winner').textContent='Spiel beendet · '+top+' Punkte'
  $('endnotiz').hidden=false;$('endnotiz').textContent='Solo-Rekord: '+record()+' Punkte'
 }else{
  $('endnotiz').hidden=true
  if(win.length>1)$('winner').textContent='Gleichstand: '+win.join(' & ')+' teilen sich den Sieg · '+top+' Punkte'
  else $('winner').textContent='Sieg für '+win[0]+' · '+top+' Punkte'
 }
 const box=$('abrechnung');box.className=g.spieler.length===1?'einzelspieler':'';box.replaceChildren()
 for(const q of g.spieler){
  const sum=q.score.reduce((a,b)=>a+b,0),min=Math.min(...q.score),minC=q.score.indexOf(min),balance=2*min,trigger=q.anzahl.reduce((a,n)=>a+Math.floor(n/3),0)
  let karten=''
  for(let c=0;c<5;c++){
   const vals=q.werte[c].slice(0,q.anzahl[c])
   karten+=`<div class="ab-karte"><span class="ab-punkt" style="background:${dieFarben[c][0]}" aria-hidden="true"></span><span class="ab-karte-name">${names[c]}</span><b class="ab-karte-punkte">${q.score[c]} P.</b><span class="ab-karte-werte">${q.anzahl[c]} ${q.anzahl[c]===1?'Eintrag':'Einträge'}${vals.length?': '+vals.join(', '):''}</span></div>`
  }
  const wrap=document.createElement('section');wrap.className='ab-spieler'+(q.punkte===top?' sieger':'')
  wrap.innerHTML=`<div class="ab-kopf"><span class="ab-name">${esc(q.name)}${q.punkte===top?(g.spieler.length>1?' · Sieg':' · Bestwert'):''}</span><span class="ab-total">${q.punkte} P.</span></div>
<div class="ab-karten">${karten}</div>
<div class="ab-boni"><p><b>Karten zusammen:</b> ${sum} P.</p><p><b>Balancebonus:</b> +${balance} P. – die schwächste Karte ${names[minC]} (${min} P.) zählt doppelt.</p><p><b>Kartenboni:</b> ${trigger} ausgelöst – jeder brachte 1 Neuwurf und eine automatische Eintragung (die Punkte davon stehen schon in den Karten oben). Neuwürfe übrig: ${q.extra}.</p></div>`
  box.append(wrap)
 }
}
function render(){
 clearTimeout(timer)
 if(!g||g.status==='invited')return
 if(selected>=0&&!(ready()&&legal(selected)))selected=-1
 const i=actor(),p=g.spieler[cfg.modus==='bot'?0:i];if(!p)return
 const done=g.status==='ende',can=ready()&&!(cfg.modus==='bot'&&i===1),an=$('help').checked
 const ersteAnzeige=$('board').hidden
 $('board').hidden=false;$('home').hidden=true
 if(ersteAnzeige)window.scrollTo(0,0)
 $('turn').textContent=paused?'Pausiert':done?'Endstand':(g.passiv?(can?g.spieler[i].name+' · Restwahl':'Restwahl läuft'):g.spieler[g.zug].name+' · '+(g.first<0?'1. Wahl':'2. Wahl'))
 $('round').textContent='Runde '+g.runde+'/'+g.limit
 $('hint').textContent=done?'':selected>=0?'Markierte Karte antippen':!can?'Bitte warten …':g.passiv?'Restwahl: Würfel wählen, dann Karte.':g.first<0?'Würfel wählen, dann Karte.':`${g.first%2===0?'Ungerade':'Gerade'} Zahl wählen, dann Karte.`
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
  const spielbar=can&&[0,1,2,3,4,5].some(d=>legal(d)&&(d===5||d===c))
  const hot=can&&selected>=0&&(selected===5||selected===c)
  const preview=hot?bewerte(p,c,selected):null
  const b=document.createElement('button');b.type='button'
  b.className='card'+(selected>=0?(hot?' hot':' dim'):can?(spielbar?' spielbar':' dim'):'')
  b.style.setProperty('--paper',color)
  b.innerHTML=card(p,c,false,hot?g.dice[selected]:null,preview?preview.gain:null)
  b.onclick=()=>hot?move(selected,c):showCard(p,c)
  $('cards').append(b)
 })
 renderHilfe(p,can,done)
 $('scores').hidden=done;$('balance').hidden=done
 $('scores').replaceChildren()
 for(const q of g.spieler){const el=document.createElement('span');el.className='score';el.textContent=q.name+' · '+q.punkte+' P.';$('scores').append(el)}
 const pSum=p.score.reduce((a,b)=>a+b,0),pMin=Math.min(...p.score)
 $('balance').textContent=`${p.name}: Karten ${pSum} P. + Balancebonus ${2*pMin} P. (schwächste Karte ${names[p.score.indexOf(pMin)]} zählt doppelt) = ${p.punkte} P.`
 if(done&&!ended){
  ended=true
  const top=Math.max(...g.spieler.map(q=>q.punkte)),win=g.spieler.filter(q=>q.punkte===top).map(q=>q.name)
  if(cfg.modus==='solo')try{localStorage.geckocleverRekord=Math.max(record(),top)}catch{}
  emit('ende',{punkte:top,gewinner:win,ergebnis:copy(g.spieler)})
  renderAbrechnung()
  $('back').hidden=online||window!==parent
  $('finish').hidden=false
  const kopfH=document.querySelector('header').getBoundingClientRect().height
  window.scrollTo(0,Math.max(0,window.scrollY+$('finish').getBoundingClientRect().top-kopfH-8))
 }
 if(!can&&ready()&&cfg.modus==='bot')timer=setTimeout(robot,550)
}

function stop(){
 clearTimeout(timer);g=null;paused=ended=online=false;selected=-1;cfg=null;lastRating=null
 $('modal').close();$('home').hidden=false;$('board').hidden=$('finish').hidden=$('hilfe').hidden=true
 window.scrollTo(0,0)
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
  if(g?.id&&g.id!==s.id){selected=-1;lastRating=null}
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
$('help').onchange=()=>{if(g&&!$('board').hidden)render();else{$('trainerToggle').textContent='Trainer: '+($('help').checked?'An':'Aus');$('trainerToggle').setAttribute('aria-pressed',$('help').checked?'true':'false')}}
$('trainerToggle').onclick=()=>{$('help').checked=!$('help').checked;if(g&&!$('board').hidden)render()}
stop()
window.GeckoClever=Object.freeze({version:'2.0.0',bereit:true,whenReady:()=>Promise.resolve(window.GeckoClever),start,stop,pause:()=>pause(true),resume:()=>pause(false),aktion,zustand:()=>copy({...g,pausiert:paused,status:g?.status||'start'}),einstellungen:()=>copy(cfg||{}),startbildschirm:stop})
emit('bereit',{version:'2.0.0'})
})()
