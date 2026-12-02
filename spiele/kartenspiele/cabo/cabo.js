"use strict";

// Eigene Bot-Namen dieses Spiels (keine gemeinsame Datei, kein Connector).
const BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Busenwunder|Kurvenwunder|Schürzenjäger|Lustmolch|Fummel-Vroni|Nippel-Norbert|Betthupferl|Pralle-Resi|Sitzpinkler|Pantoffelheld|Schmuddelkind|Lustknabe".split("|");
function botNamenZiehen(anzahl, belegt) {
 const besetzt = new Set((belegt || []).map(n => String(n || "").trim()).filter(Boolean));
 const frei = BOT_NAMEN.filter(n => !besetzt.has(n));
 for (let i = frei.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  const t = frei[i]; frei[i] = frei[j]; frei[j] = t;
 }
 return frei.slice(0, Math.max(0, anzahl));
}

/* =====================================================================
   Cabo – Spiele-Schnittstelle 2.0
   Das Spiel rechnet lokal (gegen Computer oder am Gerät). Online kommt der
   Stand über aktion("stand") vom Connector; das Spiel ruft selbst kein /api/.
   ===================================================================== */

const CABO_VERSION = "2.0.0";
const CABO_STILE = ["normal", "maedchen", "buben"];
const CABO_STUFEN = ["leicht", "mittel", "schwer"];
const CABO_MODI = ["bot", "lokal"];
const CABO_BOTWERT = 6.26;
const caboKarten = 4, caboStartBlick = 2, caboZiel = 101;

const $ = id => document.getElementById(id);
let game = null;
let apiOnline = false;
let onlineId = "";
let onlineName = "";
let onlineMarke = "";
let onlineHinweis = "";
let onlinePausiert = false;
let apiBereit = false;
let bereitGemeldet = false;

let modus = null;
let swapEigen = null;
let satzWahl = [];
let wahlEigen = null;
let wahlFremd = null;
let caboBestaetigen = false;
let fehlerTimer = 0;
let halteBis = 0;

let lokal = null;
let lokalPausiert = false;
let lokalEndeGemeldet = false;
let lokalSpielerzahl = 2;
let lokalModus = "bot";
let lokalSitz = 0;
let lokalNamen = ["Du", "Spieler 2", "Spieler 3", "Spieler 4"];
let botTimer = 0;

let stufe = "mittel";
let stil = "normal";
let stilExtern = false;

function zeige(id, an) { const el = $(id); if (el) el.hidden = !an; }
function sichtbar(id) { const el = $(id); return !!el && !el.hidden; }

function escapeHtml(t) {
 return String(t || "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
}

function meinSitz() {
 if (!game) return -1;
 if (apiOnline) return game.spieler.findIndex(p => p.id === onlineId);
 if (lokal) return lokalModus === "lokal" ? lokalSitz : 0;
 return -1;
}
function ich() {
 const s = meinSitz();
 return s < 0 ? null : game.spieler[s];
}
function ichDran() {
 return !!game && game.status === "active" && meinSitz() === game.zug;
}
function istMensch(p) { return !!p && !p.bot; }

function lokalEreignis(was, detail) {
 try { window.dispatchEvent(new CustomEvent("cabo:" + was, { detail: detail })); } catch (e) {}
}
function meldeBereit() {
 if (bereitGemeldet) return;
 bereitGemeldet = true;
 lokalEreignis("bereit", { version: CABO_VERSION });
}
function apiFehler(fehler) { return { ok: false, fehler: fehler }; }

// Die Aktionskarten des Spiels: Nummer, Name und Farbe stehen zusammen.
const AKTIONEN={
 7:{name:"ANSCHAUEN",art:"blick",text:"Anschauen – eine eigene Karte ansehen."},
 8:{name:"ANSCHAUEN",art:"blick",text:"Anschauen – eine eigene Karte ansehen."},
 9:{name:"SPÄHEN",art:"spaeh",text:"Spähen – eine verdeckte Karte bei einem Mitspieler ansehen."},
 10:{name:"SPÄHEN",art:"spaeh",text:"Spähen – eine verdeckte Karte bei einem Mitspieler ansehen."},
 11:{name:"TAUSCHEN",art:"swap",text:"Tauschen – eine eigene Karte gegen eine Karte eines Mitspielers tauschen."},
 12:{name:"TAUSCHEN",art:"swap",text:"Tauschen – eine eigene Karte gegen eine Karte eines Mitspielers tauschen."}
};

function karteHtml(wert, opts){
 const o=opts||{};
 const klassen=["karte"];
 if(o.groesse)klassen.push(o.groesse);
 if(wert==null)klassen.push("zu");
 if(o.waehlbar)klassen.push("waehlbar");
 if(o.gewaehlt)klassen.push("gewaehlt");
 if(o.eigen)klassen.push("eigen");
 if(o.leer)klassen.push("leer");
 const akt=(o.ohneAktion||wert==null)?null:(o.aktionName?{name:o.aktionName,art:o.aktionArt||"blick"}:AKTIONEN[wert]);
 if(akt)klassen.push("aktion","aktion-"+akt.art);
 let inhalt="";
 if(wert==null){
  inhalt=o.gemerkt!=null
   ? '<span class="gemerkt">'+o.gemerkt+'</span><span class="gemerkt-label">gemerkt</span>'
   : '<span class="frage">?</span>';
 }else{
  inhalt='<span class="karten-wert">'+wert+'</span>';
  if(o.bekannt)inhalt+='<span class="bekannt-marke">bekannt</span>';
 }
 const fuss=o.fuss?'<span class="karten-fuss">'+escapeHtml(o.fuss)+'</span>':"";
 const label=o.label?'<span class="karten-label">'+escapeHtml(o.label)+'</span>':"";
 const aria=o.aria||o.waehlbar?' aria-label="'+escapeHtml(o.aria||o.fuss||"Karte")+'" role="button" tabindex="0"':"";
 return '<div class="'+klassen.join(" ")+'"'+(o.daten||"")+aria+'>'+inhalt+label+fuss+
  (akt?'<span class="aktion-name">'+akt.name+'</span>':"")+'</div>';
}

function sitzName(i){
 const p=game&&game.spieler?game.spieler[i]:null;
 return p?p.name:"Spieler";
}

function fehlerText(code){
 const texte={
  "aktion-nicht-erlaubt":"Das ist gerade nicht möglich. Folge dem Hinweis oben – dort steht, was jetzt erlaubt ist.",
  "spiel-laeuft-nicht":"Es läuft gerade keine Partie.",
  "spiel-nicht-bereit":"Das Spiel ist noch nicht bereit. Bitte kurz warten.",
  "unbekannte-aktion":"Diese Aktion kennt das Spiel nicht.",
  "nur-lokal":"Das geht nur in einer Partie gegen den Computer."
 };
 return texte[code]||String(code||"Das hat nicht geklappt.");
}

function auswahlLeeren(){
 modus=null; swapEigen=null; satzWahl=[]; wahlEigen=null; wahlFremd=null; caboBestaetigen=false;
}

function fehler(text){
 const box=sichtbar("fehlerSpiel")?$("fehlerSpiel"):(sichtbar("fehlerWertung")?$("fehlerWertung"):(sichtbar("fehlerLobby")?$("fehlerLobby"):$("fehlerStart")));
 box.textContent=text;
 clearTimeout(fehlerTimer);
 fehlerTimer=setTimeout(()=>{box.textContent="";},7000);
}


function meldungWert(note){ return /behauptet einen Satz . falsch/.test(note||""); }

function uebernehmen(neu){
 const vorher=game;
 if(!neu){game=null;auswahlLeeren();onlineHinweis="";zeichne();return;}
 if(vorher&&(vorher.status!==neu.status||vorher.zug!==neu.zug||(vorher.gezogenVorhanden||false)!==(neu.gezogenVorhanden||false)))auswahlLeeren();
 game=neu;
 zeichne();
}
function phaseDaten(){
 const meiner=ich(), dran=ichDran();
 if(!game)return {nr:1,titel:"CABO",text:"Wähle einen Tisch.",schritte:[]};
 if(game.status==="anschauen"){
  const gesehen=meiner?meiner.geschaut:0;
  return {
   nr:gesehen>=2?2:1,
   titel:gesehen>=2?"Startphase abgeschlossen":"Schau dir zwei Karten an",
   text:gesehen>=2
    ?"Du kennst deine zwei Karten. Warte kurz, bis alle am Tisch so weit sind – danach beginnt der erste Zug."
    :"Klicke unten eine deiner verdeckten Karten an. Du siehst ihren Wert nur selbst; danach noch eine zweite Karte.",
   schritte:["Karten ansehen","Spielen"]
  };
 }
 if(game.status==="active"&&!dran){
  const wer=game.spieler[game.zug];
  return {
   nr:2,
   titel:wer?(wer.bot?wer.name+" überlegt …":wer.name+" ist am Zug"):"Jemand ist am Zug",
   text:"Dein Zug ist beendet. Du kannst die Karten der anderen beobachten; deine eigenen bleiben sichtbar, gegnerische Karten bleiben verdeckt.",
   schritte:["Ziehen / Ablage","Entscheiden","Zug beenden"]
  };
 }
 if(game.gezogen!=null){
  if(game.quelle==="ablage"){
   return {
    nr:2,
    titel:"Ablagekarte eintauschen",
    text:"Du hast die <b>"+game.gezogen+"</b> von der Ablage genommen. Diese Karte muss jetzt gegen eine deiner vier Karten getauscht werden. Wähle unten die Karte, die weichen soll.",
    schritte:["Karte genommen","Eigene Karte wählen","Zug beenden"]
   };
  }
  const akt=AKTIONEN[game.gezogen];
  return {
   nr:2,
   titel:"Gezogene Karte entscheiden",
   text:"Du hast die <b>"+game.gezogen+"</b> gezogen. Tausche sie gegen eine eigene Karte, wirf sie ab"+
    (akt?" oder nutze ihre Aktion „"+akt.name+"“":"")+".",
   schritte:["Gezogen","Entscheiden","Zug beenden"]
  };
 }
 if(game.status==="active"&&dran){
  return {
   nr:1,
   titel:"Du bist am Zug",
   text:"Ziehe eine Karte vom Nachziehstapel oder nimm die oberste Ablagekarte. Danach entscheidest du, was mit ihr passiert.",
   schritte:["Ziehen / Ablage","Entscheiden","Zug beenden"]
  };
 }
 return {nr:1,titel:"CABO",text:"",schritte:[]};
}

function schrittLeiste(d){return (d.schritte||[]).map((s,i)=>'<span class="schritt'+(i===d.nr-1?' aktiv':'')+(i<d.nr-1?' fertig':'')+'">'+(i+1)+'. '+escapeHtml(s)+'</span>').join("");}

function zeichneStart(){
 const bot = lokalModus === "bot";
 $("modusWahl").querySelectorAll("button[data-modus]").forEach(b => {
  b.setAttribute("aria-pressed", b.dataset.modus === lokalModus ? "true" : "false");
 });
 $("botWahl").hidden = !bot;
 $("lokalAuswahl").hidden = bot;
 $("namenWahl").hidden = bot;
 $("stilWahl").hidden = !!stilExtern;
 $("startText").textContent = bot
  ? "Du gegen " + (lokalSpielerzahl - 1) + " Computer. Wähle Modus und Schwierigkeit, dann startest du sofort."
  : lokalSpielerzahl + " Menschen spielen nacheinander am selben Gerät. Das Gerät wird nach jedem Zug weitergegeben.";
 $("btnSolo").textContent = bot ? "Partie gegen Computer starten" : "Partie am Gerät starten";
 zeichneNamen();
}
function zeichneNamen(){
 const box = $("namenFelder");
 if (!box) return;
 box.innerHTML = "";
 for (let i = 0; i < lokalSpielerzahl; i++) {
  const label = document.createElement("label");
  label.className = "name-feld";
  label.innerHTML = '<span>Spieler ' + (i + 1) + '</span>';
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 18;
  input.value = lokalNamen[i] || ("Spieler " + (i + 1));
  input.dataset.name = String(i);
  input.oninput = () => { lokalNamen[i] = input.value.trim() || ("Spieler " + (i + 1)); };
  label.appendChild(input);
  box.appendChild(label);
 }
}
function zeichne(){
 if(!apiOnline && !game){
  zeige("start",true); zeige("lobby",false); zeige("spiel",false); zeige("wertung",false);
  $("wahl").hidden=false;
  $("btnSolo").disabled=false;
  zeichneStart();
  return;
 }
 if(!game){
  zeige("start",false); zeige("lobby",true); zeige("spiel",false); zeige("wertung",false);
  $("lobbyListe").innerHTML="";
  $("btnBereit").textContent="Tisch eröffnen";
  $("btnBereit").onclick=()=>tu("create");
  $("btnStart").hidden=true;
  $("lobbyNote").textContent=onlineHinweis||"Noch kein Tisch in diesem Raum. Eröffne einen Tisch und lade Mitspieler ein.";
  $("fehlerLobby").textContent="";
  return;
 }
 if(game.status==="invited"){
  zeige("start",false); zeige("lobby",true); zeige("spiel",false); zeige("wertung",false);
  const ichSitze=meinSitz()>=0;
  $("lobbyListe").innerHTML=game.spieler.map(p=>
   '<div><span>'+escapeHtml(p.name)+(p.id===game.hostId?' <small>· gibt</small>':"")+'</span>'+
   '<span class="bereit">'+(p.ready?"bereit":p.punkte+" Punkte")+'</span></div>').join("");
  $("btnBereit").textContent=!ichSitze?"Mitspielen":(ich().ready?"Doch nicht bereit":"Bereit");
  $("btnBereit").onclick=()=>tu(ichSitze?"ready":"join");
  $("btnStart").onclick=()=>tu("start");
  $("btnStart").hidden=!(ichSitze&&game.spieler[meinSitz()].id===game.hostId);
  $("btnStart").disabled=game.spieler.length<2||!game.spieler.every(p=>p.ready);
  $("lobbyNote").textContent=onlineHinweis||game.note||"";
  $("fehlerLobby").textContent="";
  return;
 }
if(game.status==="invited"){
  zeige("start",false); zeige("lobby",true); zeige("spiel",false); zeige("wertung",false);
  const ichSitze=meinSitz()>=0;
  $("lobbyListe").innerHTML=game.spieler.map(p=>
   '<div><span>'+escapeHtml(p.name)+(p.id===game.hostId?' <small>· gibt</small>':"")+'</span>'+
   '<span class="bereit">'+(p.ready?"bereit":p.punkte+" Punkte")+'</span></div>').join("");
  $("btnBereit").textContent=!ichSitze?"Mitspielen":(ich().ready?"Doch nicht bereit":"Bereit");
  $("btnBereit").onclick=()=>tu(ichSitze?"ready":"join");
  $("btnStart").onclick=()=>tu("start");
  $("btnStart").hidden=!(ichSitze&&game.spieler[meinSitz()].id===game.hostId);
  $("btnStart").disabled=game.spieler.length<2||!game.spieler.every(p=>p.ready);
  $("lobbyNote").textContent=game.note||"";
  return;
 }

 $("fehlerLobby").textContent="";
 const offen=game.status==="wertung"||game.status==="ende";
 zeige("start",false); zeige("lobby",false); zeige("spiel",!offen); zeige("wertung",offen);
 $("note").textContent=onlineHinweis||game.note||"";
 $("note").classList.toggle("meldung",Date.now()<halteBis);

 const info=phaseDaten();
 $("rundenChip").textContent="Runde "+(game.runde||1);
 $("zugChip").textContent=game.status==="anschauen"?"Startphase":(ichDran()?"Du bist am Zug":sitzName(game.zug)+" ist am Zug");
 $("phaseNr").textContent=info.nr;
 $("phaseTitel").textContent=info.titel;
 $("phaseText").innerHTML=info.text;
 $("phaseSchritte").innerHTML=schrittLeiste(info);
 const caboAktiv=game.caboVon>=0;
 $("caboChip").hidden=!caboAktiv;
 const pKnopf=$("btnPause");
 if(pKnopf){pKnopf.hidden=false;pKnopf.textContent=(apiOnline?onlinePausiert:lokalPausiert)?"Fortsetzen":"Pause";}
 if(caboAktiv){
  const wer=game.caboVon===meinSitz()?"Dein CABO":"CABO von "+sitzName(game.caboVon);
  const rest=game.restZuege===1?"noch 1 Zug":(game.restZuege>1?"noch "+game.restZuege+" Züge":"Wertung folgt");
  $("caboChip").textContent=wer+" · "+rest;
 }

 const ablageWert=game.ablageOben;
 const dran=ichDran();
 const bereit=Date.now()>=halteBis;
 const darfZiehen=game.status==="active"&&dran&&game.gezogen==null&&bereit;
 const darfNehmen=darfZiehen&&ablageWert!=null;
 // Vom Ablagestapel genommene Karten müssen eingetauscht werden: Der
 // Auswahlschritt ist Pflicht, der Tausch wird erst danach bestätigt.
 if(game.status==="active"&&dran&&game.gezogen!=null&&game.quelle==="ablage"&&!modus){modus="legen";wahlEigen=null;}
 $("ablage").innerHTML=ablageWert==null?karteHtml(null,{fuss:"leer"}):karteHtml(ablageWert,{fuss:"oberste Karte",ohneAktion:true});
 $("stapelZahl").textContent=game.stapel;
 $("stapelKnopf").disabled=!darfZiehen;
 $("ablageKnopf").disabled=!darfNehmen;
 $("stapelKnopf").onclick=()=>{if(darfZiehen)tu("ziehen");};
 $("ablageKnopf").onclick=()=>{if(darfNehmen)tu("nehmen");};

 const meinePosition=meinSitz();
 const notizen=(ich()&&ich().bekannt)||{};
 const andere=game.spieler.map((p,i)=>({p,i})).filter(x=>x.i!==meinePosition);
 $("gegner").innerHTML=andere.map(({p,i})=>{
  const hand=[];
  for(let k=0;k<p.anzahl;k++){
   const waehlbar=dran&&(modus==="spy"||modus==="swap2");
   const gemerkt=notizen[i+":"+k]!=null?notizen[i+":"+k]:null;
   hand.push(karteHtml(null,{waehlbar:waehlbar,gemerkt:gemerkt,daten:' data-ziel="'+i+'" data-pos="'+k+'"',fuss:gemerkt!=null?"gemerkt · nur du":"verdeckt"}));
  }
  return '<div class="sitz'+(game.zug===i&&game.status==="active"?" dran":"")+'">'+
   '<div class="name">'+escapeHtml(p.name)+(game.zug===i&&game.status==="active"?'<span class="dran-marke">am Zug</span>':"")+(p.bot?'<span class="bot">'+stufeName(p.stufe)+'</span>':"")+'</div>'+
   '<div class="punkte">'+p.punkte+' Punkte'+(p.runden?' · Runde '+p.runden:"")+'</div>'+
   '<div class="hand">'+hand.join("")+'</div></div>';
 }).join("");

 const meiner=ich();
 if(meiner){
  $("meinName").textContent=meiner.name+" · "+meiner.punkte+" Punkte";
  const anschauen=game.status==="anschauen"&&meiner.geschaut<2;
  const karten=[];
  for(let k=0;k<meiner.anzahl;k++){
   const bekannt=meiner.bekannt?meiner.bekannt[meinSitz()+":"+k]:null;
   const wert=bekannt==null?null:bekannt;
   const waehlbar=anschauen?wert==null:(dran&&(modus==="legen"||modus==="peek"||modus==="swap1"||modus==="swap2"||modus==="satz"));
   karten.push(karteHtml(wert,{
    eigen:true,waehlbar:waehlbar,gewaehlt:(wahlEigen===k||satzWahl.indexOf(k)>=0),
    bekannt:wert!=null,fuss:"Karte "+(k+1)+(wert!=null?" · bekannt":" · unbekannt"),
    daten:' data-eigen="'+k+'"'
   }));
  }
  $("meine").innerHTML=karten.join("");
  $("meineInfo").textContent=game.status==="anschauen"&&meiner.geschaut<2?("Noch "+(2-meiner.geschaut)+" von 2 Karten anschauen – nur du siehst die Werte."):(dran?"Klicke eine Karte nur dann an, wenn der Hinweis oben es verlangt.":"Warte auf deinen nächsten Zug.");
 }

 const gz=game.gezogen;
 const zeigeGezogen=gz!=null&&game.status==="active";
 zeige("gezogen",zeigeGezogen);
 if(zeigeGezogen){
  $("gezogenKarte").innerHTML=karteHtml(gz,{groesse:"gross",fuss:"deine Karte"});
  $("gezogenQuelle").textContent=game.quelle==="ablage"?"von der Ablage":"vom Nachziehstapel";
  $("gezogenText").innerHTML="<b>"+gz+"</b>"+(AKTIONEN[gz]?" · "+AKTIONEN[gz].text:" · Zahlenkarte ohne Sonderaktion")+".";
  $("gezogenAktionen").innerHTML="";
 }

 const zug=$("zug"); zug.innerHTML="";
 const add=(text,fn,cls,disabled,tip)=>{
  const b=document.createElement("button"); b.type="button"; b.textContent=text;
  if(cls)b.className=cls; if(disabled)b.disabled=true; if(tip)b.title=tip;
  b.onclick=fn; zug.appendChild(b); return b;
 };
 if(game.status==="active"&&dran){
  if(modus){
   if(modus==="legen"&&wahlEigen!=null)add("Karte "+(wahlEigen+1)+" ersetzen",()=>tu("legen",{pos:wahlEigen}),"haupt");
   else if(modus==="legen")add("Wähle unten eine eigene Karte",()=>{}, "haupt",true);
   if(modus==="peek"&&wahlEigen!=null)add("Karte "+(wahlEigen+1)+" aufdecken",()=>tu("peek",{pos:wahlEigen}),"haupt");
   else if(modus==="peek")add("Wähle eine eigene Karte",()=>{}, "haupt",true);
   if(modus==="spy"&&wahlFremd)add("Karte von "+sitzName(wahlFremd.ziel)+" ansehen",()=>tu("spy",wahlFremd),"haupt");
   else if(modus==="spy")add("Wähle eine gegnerische Karte",()=>{}, "haupt",true);
   if(modus==="swap1")add("Wähle zuerst deine eigene Karte",()=>{}, "haupt",true);
   if(modus==="swap2"&&wahlEigen!=null&&wahlFremd)add("Tausch bestätigen",()=>tu("swap",{ziel:wahlFremd.ziel,pos:wahlEigen,pos2:wahlFremd.pos}),"haupt");
   else if(modus==="swap2"&&wahlEigen==null)add("Wähle zuerst deine eigene Karte",()=>{}, "haupt",true);
   else if(modus==="swap2")add("Wähle jetzt eine gegnerische Karte",()=>{}, "haupt",true);
   if(modus==="satz")add("Satz mit "+satzWahl.length+" Karten abwerfen",()=>{
    if(satzWahl.length<2){fehler("Wähle mindestens zwei gleiche Karten.");return;}
    tu("satz",{ziele:satzWahl});
   },"haupt",satzWahl.length<2,"Nur gleiche Werte. Stimmt der Satz nicht, endet der Zug ohne Kartenänderung.");
   add("Abbrechen",()=>{auswahlLeeren();zeichne();},"still");
  }else if(game.gezogen==null){
   add("Karte vom Nachziehstapel ziehen",()=>tu("ziehen"),"haupt",!bereit,"Eine neue Karte; danach tauschen, abwerfen oder ihre Aktion nutzen.");
   add("Oberste Ablagekarte nehmen",()=>tu("nehmen"),"still",!bereit||ablageWert==null,"Die genommene Karte muss sofort gegen eine eigene getauscht werden.");
   add(caboBestaetigen?"CABO wirklich ansagen?":"CABO ansagen",()=>{
    if(!caboBestaetigen){caboBestaetigen=true;zeichne();return;}
    tu("cabo");
   },"still",game.caboVon>=0||!bereit,"CABO ruft nur, wer vor dem Ziehen die wenigsten Punkte vermutet. Alle anderen sind danach noch einmal dran.");
   if(caboBestaetigen)add("CABO abbrechen",()=>{caboBestaetigen=false;zeichne();},"klein still");
  }else if(game.quelle==="ablage"){
   add("Eigene Karte auswählen",()=>{modus="legen";wahlEigen=null;zeichne();},"haupt");
  }else{
   add("Mit eigener Karte tauschen",()=>{modus="legen";wahlEigen=null;zeichne();},"haupt");
   add("Karte abwerfen",()=>tu("abwerfen"),"still",!bereit,"Die gezogene Karte kommt offen auf die Ablage; dein Zug endet.");
   if(gz===7||gz===8)add("Anschauen (7/8)",()=>{modus="peek";wahlEigen=null;zeichne();},"still",!bereit,"Eine eigene Karte geheim ansehen; die gezogene Karte kommt danach auf die Ablage.");
   if(gz===9||gz===10)add("Spähen (9/10)",()=>{modus="spy";wahlFremd=null;zeichne();},"still",!bereit,"Eine verdeckte Karte eines Mitspielers ansehen; die gezogene Karte kommt danach auf die Ablage.");
   if(gz===11||gz===12)add("Tauschen (11/12)",()=>{modus="swap1";wahlEigen=null;swapEigen=null;satzWahl=[];zeichne();},"still",!bereit,"Erst eigene, dann gegnerische Karte wählen; bestätigt wird der Tausch danach.");
   add("Satz behaupten",()=>{modus="satz";satzWahl=[];wahlEigen=null;zeichne();},"still",!bereit,"Zwei bis vier gleiche eigene Karten abwerfen; die gezogene Karte ersetzt sie.");
  }
 }

 const auswahl=$("auswahl"); auswahl.innerHTML="";
 if(modus==="legen"&&wahlEigen!=null)auswahl.innerHTML="Du hast <b>Karte "+(wahlEigen+1)+"</b> gewählt. Erst „Karte "+(wahlEigen+1)+" ersetzen“ führt den Tausch aus.";
 else if(modus==="peek"&&wahlEigen!=null)auswahl.innerHTML="<b>Karte "+(wahlEigen+1)+"</b> wird aufgedeckt. Ihr Wert bleibt nur für dich sichtbar.";
 else if(modus==="swap2"&&wahlEigen!=null&&!wahlFremd)auswahl.innerHTML="Deine <b>Karte "+(wahlEigen+1)+"</b> ist für den Tausch markiert. Wähle jetzt eine Karte eines Mitspielers.";
 else if(modus==="swap2"&&wahlEigen!=null&&wahlFremd)auswahl.innerHTML="Tausch: deine <b>Karte "+(wahlEigen+1)+"</b> gegen <b>"+sitzName(wahlFremd.ziel)+" · Karte "+(wahlFremd.pos+1)+"</b>. Bestätige erst mit „Tausch bestätigen“.";
 else if(modus==="satz")auswahl.innerHTML="Satz: <b>"+satzWahl.length+" Karten</b> gewählt. Es müssen gleiche Werte sein; die gezogene Karte ersetzt die erste gewählte Karte.";
 else if(game.status==="anschauen")auswahl.innerHTML="Tipp: Merke dir die zwei Karten gut – sie bleiben als „bekannt“ sichtbar.";
 else if(dran&&!game.gezogen)auswahl.innerHTML="Der Nachziehstapel ist verdeckt; die Ablage zeigt die oberste Karte offen.";
 else if(dran&&game.gezogen)auswahl.innerHTML="Nichts passiert automatisch: Du wählst zuerst eine Aktion und bestätigst den Tausch.";

 $("hinweis").textContent="";
 document.querySelectorAll("#meine .karte.waehlbar").forEach(el=>{
  const fn=()=>eigenKlick(parseInt(el.dataset.eigen,10)); el.onclick=fn;
  el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fn();}};
 });
 document.querySelectorAll("#gegner .karte.waehlbar").forEach(el=>{
  const fn=()=>fremdKlick(parseInt(el.dataset.ziel,10),parseInt(el.dataset.pos,10)); el.onclick=fn;
  el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fn();}};
 });
 if(offen)zeichneWertung();
}

function eigenKlick(pos){
 if(!game)return;
 if(game.status==="anschauen"){
  const meiner=ich();
  if(!meiner||meiner.geschaut>=2){fehler("Du hast deine zwei Karten schon gesehen. Warte auf die anderen.");return;}
  if(meiner.bekannt&&meiner.bekannt[meinSitz()+":"+pos]!=null){fehler("Diese Karte kennst du schon – wähle eine andere.");return;}
  tu("anschauen",{pos:pos}); return;
 }
 if(!ichDran()){fehler("Du bist nicht am Zug. "+sitzName(game.zug)+" ist dran.");return;}
 if(modus==="legen"){wahlEigen=pos;zeichne();return;}
 if(modus==="peek"){wahlEigen=pos;zeichne();return;}
 if(modus==="swap1"||modus==="swap2"){wahlEigen=pos;swapEigen=pos;modus="swap2";zeichne();return;}
 if(modus==="satz"){
  const i=satzWahl.indexOf(pos); if(i>=0)satzWahl.splice(i,1); else satzWahl.push(pos);
  zeichne();return;
 }
 fehler("Klicke zuerst oben auf eine Aktion – zum Beispiel „Karte vom Nachziehstapel ziehen“.");
}

function fremdKlick(ziel,pos){
 if(!ichDran()){fehler("Du bist nicht am Zug.");return;}
 if(modus==="spy"){wahlFremd={ziel:ziel,pos:pos};zeichne();return;}
 if(modus==="swap2"&&wahlEigen!=null){wahlFremd={ziel:ziel,pos:pos};zeichne();return;}
 if(modus==="swap2")fehler("Wähle zuerst eine deiner eigenen Karten für den Tausch.");
 else fehler("Gegnerische Karten sind verdeckt. Zum Ansehen brauchst du eine 9 oder 10, zum Tauschen eine 11 oder 12.");
}

function stufeName(stufe){
 return {leicht:"leicht",mittel:"mittel",schwer:"schwer"}[stufe]||"";
}

function zeichneWertung(){
 const ende=game.status==="ende";
 $("wertungTitel").textContent=ende?"Spiel beendet":"Wertung – Runde "+game.runde;
  /* Ergebnis-Spruch aus den zentralen Connector-Listen, einmal je Partie. */
  if (ende && window.TGErgebnis && !$("wertungTitel").dataset.endeGemeldet) {
    $("wertungTitel").dataset.endeGemeldet = "1";
    const ichGewinne = meinSitz() >= 0 && game.spieler[meinSitz()] && game.spieler[meinSitz()].name === game.sieger;
    if (ichGewinne) TGErgebnis.gewonnen(); else TGErgebnis.verloren();
  } else if (!ende) {
    $("wertungTitel").dataset.endeGemeldet = "";
  }
 const sieg=$("siegZeile");
 if(ende&&game.sieger){
  const gegner=game.spieler.filter(p=>p.bot);
  const ichGewinne=meinSitz()>=0&&game.spieler[meinSitz()].name===game.sieger;
  sieg.hidden=false;
  if(gegner.length&&ichGewinne)sieg.textContent="Du gewinnst gegen " + gegner.map(p=>p.name).join(", ") + ".";
  else if(gegner.length)sieg.textContent=gegner[0].name + " gewinnt – "+(game.spieler[meinSitz()]?game.spieler[meinSitz()].punkte:0)+" zu "+gegner[0].punkte+" Punkte.";
  else sieg.textContent=game.sieger+" gewinnt die Partie.";
 }else{
  sieg.hidden=true;
 }
 const zeilen=game.spieler.map(p=>{
  const karten=(p.werte||[]).map(w=>karteHtml(w,{groesse:"klein"})).join("");
  const summe=(p.werte||[]).reduce((a,b)=>a+b,0);
  const runde=p.runden!=null?p.runden:"–";
  return '<div class="wzeile"><div class="wkopf"><span class="wname">'+escapeHtml(p.name)+'</span>'+
   '<span class="wzahlen">Karten <b>'+summe+'</b> · Runde <b>'+runde+'</b> · Gesamt <b>'+p.punkte+'</b></span></div>'+
   '<div class="wkarten">'+karten+'</div></div>';
 }).join("");
 $("wertungInhalt").innerHTML=zeilen+'<div class="note'+(Date.now()<halteBis?" meldung":"")+'">'+escapeHtml(game.note||"")+'</div>';
 $("btnWeiter").hidden=ende;
 $("btnWeiter").disabled=Date.now()<halteBis;
 $("btnNeu").hidden=!ende;
}



function lokalSchluessel(sitz, pos) { return sitz + ":" + pos; }

function lokalDeck() {
 const deck = [0, 0];
 for (let wert = 1; wert <= 12; wert++) {
  for (let i = 0; i < 4; i++) deck.push(wert);
 }
 deck.push(13, 13);
 for (let i = deck.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
 }
 return deck;
}

function lokalNeueRunde() {
 const deck = lokalDeck();
 for (let i = 0; i < lokal.spieler.length; i++) {
  const p = lokal.spieler[i];
  p.karten = deck.splice(0, caboKarten);
  p.bekannt = {};
  p.geschaut = 0;
  p.zuege = 0;
  p.werte = [];
  if (p.bot) {
   const stellen = [0, 1, 2, 3];
   for (let k = 0; k < 2; k++) {
    const pos = stellen.splice(Math.floor(Math.random() * stellen.length), 1)[0];
    p.bekannt[lokalSchluessel(i, pos)] = p.karten[pos];
    p.geschaut++;
   }
  }
 }
 lokal.stapel = deck;
 lokal.ablage = [lokal.stapel.pop()];
 lokal.gezogen = null;
 lokal.quelle = "";
 lokal.caboVon = -1;
 lokal.restZuege = 0;
 lokal.rundenPunkte = [];
 lokal.status = "anschauen";
 lokal.zug = lokal.start;
 lokalSitz = 0;
 lokal.runde++;
 lokal.note = lokalModus === "lokal"
  ? "Runde " + lokal.runde + ": " + lokal.spieler[0].name + " schaut zuerst zwei eigene Karten an."
  : "Runde " + lokal.runde + ": Jeder schaut sich zwei eigene Karten an.";
 lokal.tick = lokal.tick || 0;
 lokalPausiert = false;
 lokalEndeGemeldet = false;
}

function lokalNeuePartie(gewaehlteStufe) {
 clearTimeout(botTimer);
 const s = CABO_STUFEN.indexOf(gewaehlteStufe) >= 0 ? gewaehlteStufe : stufe;
 stufe = s;
 setzeStufe(s);
 lokalPausiert = false;
 lokalEndeGemeldet = false;
 lokalSitz = 0;
 const namen = [];
 if (lokalModus === "bot") {
  namen.push("Du");
  namen.push(...botNamenZiehen(lokalSpielerzahl - 1, ["Du"]));
 } else {
  for (let i = 0; i < lokalSpielerzahl; i++) namen.push((lokalNamen[i] || ("Spieler " + (i + 1))).trim() || ("Spieler " + (i + 1)));
 }
 lokal = {
  runde: 0, zug: 0, start: 0, status: "anschauen", tick: 0,
  stapel: [], ablage: [], gezogen: null, quelle: "",
  caboVon: -1, restZuege: 0, note: "", sieger: "", rundenPunkte: [],
  spieler: []
 };
 for (let i = 0; i < lokalSpielerzahl; i++) {
  const bot = lokalModus === "bot" && i > 0;
  lokal.spieler.push({
   id: lokalModus === "bot" ? (i === 0 ? "ich" : "bot" + i) : "mensch" + i,
   name: namen[i], karten: [], bekannt: {}, punkte: 0, runden: 0,
   geschaut: 0, zuege: 0, bot: bot, stufe: s
  });
 }
 lokalNeueRunde();
 darstellen();
 planen();
 return { ok: true, gestartet: true, stufe: s, stil: stil, spielerzahl: lokalSpielerzahl, modus: lokalModus };
}

function lokalSicht() {
 if (!lokal) return null;
 const offen = lokal.status === "wertung" || lokal.status === "ende";
 return {
  id: "lokal", hostId: "ich", status: lokal.status, runde: lokal.runde,
  zug: lokal.zug, start: lokal.start,
  spieler: lokal.spieler.map((p, i) => {
   const sichtSitz = lokalModus === "lokal" ? lokalSitz : 0;
   const sicht = {
    id: p.id, name: p.name, anzahl: p.karten.length,
    bekannt: i === sichtSitz ? Object.assign({}, p.bekannt) : {},
    punkte: p.punkte, runden: p.runden, ready: true,
    geschaut: p.geschaut, bot: p.bot, stufe: p.stufe
   };
   if (offen) sicht.werte = p.karten.slice();
   return sicht;
  }),
  ablageOben: lokal.ablage.length ? lokal.ablage[lokal.ablage.length - 1] : null,
  ablageAnzahl: lokal.ablage.length, stapel: lokal.stapel.length,
	  gezogen: lokal.gezogen, gezogenVorhanden: lokal.gezogen != null, quelle: lokal.quelle, caboVon: lokal.caboVon,
  restZuege: lokal.restZuege, note: lokal.note, sieger: lokal.sieger || "",
  rundenPunkte: lokal.rundenPunkte ? lokal.rundenPunkte.slice() : []
 };
}

function darstellen() {
 game = lokalSicht();
 zeichne();
}

function lokalPruefeAnschauen() {
 if (!lokal || lokal.status !== "anschauen") return;
 if (lokalModus === "lokal") {
  for (let i = 0; i < lokal.spieler.length; i++) {
   const p = lokal.spieler[i];
   if (p.geschaut < caboStartBlick) {
    lokalSitz = i;
    lokal.zug = i;
    lokal.note = p.name + " ist dran: Bitte das Gerät weitergeben und zwei eigene Karten anschauen.";
    return;
   }
  }
  lokal.status = "active";
  lokal.zug = lokal.start;
  lokalSitz = lokal.zug;
  lokal.note = "Alle haben ihre Karten gesehen. " + lokal.spieler[lokal.zug].name + " beginnt.";
  planen();
  return;
 }
 for (let i = 0; i < lokal.spieler.length; i++) {
  if (lokal.spieler[i].geschaut < caboStartBlick) return;
 }
 lokal.status = "active";
 lokal.zug = lokal.start;
 lokalSitz = 0;
 lokal.note = "Los geht es – " + lokal.spieler[lokal.zug].name + " beginnt.";
 planen();
}

function lokalNachziehen() {
 if (lokal.stapel.length) return;
 const oben = lokal.ablage.pop();
 const rest = lokal.ablage.slice();
 for (let i = rest.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  const t = rest[i]; rest[i] = rest[j]; rest[j] = t;
 }
 lokal.ablage = [oben];
 lokal.stapel = rest;
}

function lokalZugWeiter() {
 if (lokal.gezogen != null) lokal.ablage.push(lokal.gezogen);
 lokal.gezogen = null;
 lokal.quelle = "";
 if (lokal.status !== "active") return;
 if (lokal.caboVon >= 0) {
  lokal.restZuege--;
  if (lokal.restZuege <= 0) { lokalWertung(); return; }
 }
 lokal.zug = (lokal.zug + 1) % lokal.spieler.length;
 if (lokalModus === "lokal") lokalSitz = lokal.zug;
}

function lokalSatz(sitz, ziele) {
 if (!Array.isArray(ziele) || ziele.length < 2) return false;
 const p = lokal.spieler[sitz];
 if (!p || ziele.length > p.karten.length) return false;
 const gesehen = {};
 for (const pos of ziele) {
  if (!Number.isInteger(pos) || pos < 0 || pos >= p.karten.length || gesehen[pos]) return false;
  gesehen[pos] = true;
 }
 const wert = p.karten[ziele[0]];
 for (const pos of ziele) if (p.karten[pos] !== wert) return false;
 ziele = ziele.slice().sort((a, b) => a - b);
 for (const pos of ziele) lokal.ablage.push(p.karten[pos]);
 const neu = [], neuBekannt = {};
 let zielIt = 0, eingesetzt = false;
 for (let pos = 0; pos < p.karten.length; pos++) {
  if (zielIt < ziele.length && ziele[zielIt] === pos) {
   if (!eingesetzt) {
    neu.push(lokal.gezogen);
    neuBekannt[lokalSchluessel(sitz, neu.length - 1)] = lokal.gezogen;
    eingesetzt = true;
   }
   zielIt++;
   continue;
  }
  neu.push(p.karten[pos]);
  const alt = p.bekannt[lokalSchluessel(sitz, pos)];
  if (alt != null) neuBekannt[lokalSchluessel(sitz, neu.length - 1)] = alt;
 }
 p.karten = neu;
 p.bekannt = neuBekannt;
 return true;
}

function lokalWertung() {
 if (!lokal) return;
 const summen = lokal.spieler.map(p => p.karten.reduce((a, b) => a + b, 0));
 let kamikaze = -1;
 lokal.spieler.forEach((p, i) => {
  const hat = w => p.karten.filter(k => k === w).length;
  if (hat(12) >= 2 && hat(13) >= 2) kamikaze = i;
 });
 const rundenPunkte = lokal.spieler.map(() => 0);
 let sieger = -1;
 if (kamikaze >= 0) {
  lokal.spieler.forEach((p, i) => { rundenPunkte[i] = i === kamikaze ? 0 : 50; });
  sieger = kamikaze;
  lokal.note = "Kamikaze von " + lokal.spieler[kamikaze].name + "! Beide 12 und beide 13 – 0 Punkte, alle anderen 50.";
 } else {
  let minimum = summen[0];
  for (const s of summen) if (s < minimum) minimum = s;
  let gewinner = [];
  summen.forEach((s, i) => { if (s === minimum) gewinner.push(i); });
  if (lokal.caboVon >= 0 && summen[lokal.caboVon] === minimum) gewinner = [lokal.caboVon];
  const istGewinner = i => gewinner.indexOf(i) >= 0;
  lokal.spieler.forEach((p, i) => { if (!istGewinner(i)) rundenPunkte[i] = summen[i]; });
  if (lokal.caboVon >= 0 && summen[lokal.caboVon] !== minimum) rundenPunkte[lokal.caboVon] += 5;
  sieger = gewinner[0];
  const namen = gewinner.map(i => lokal.spieler[i].name);
  lokal.note = "Wertung – am wenigsten Punkte: " + namen.join(", ") + ".";
  if (lokal.caboVon >= 0 && summen[lokal.caboVon] !== minimum) {
   lokal.note += lokal.caboVon === 0 ? " Du hast Cabo gerufen und bekommst 5 Punkte extra." : " " + lokal.spieler[lokal.caboVon].name + " hat Cabo gerufen und bekommt 5 Punkte extra.";
  }
 }
 lokal.spieler.forEach((p, i) => {
  p.runden = rundenPunkte[i];
  p.punkte += rundenPunkte[i];
  if (p.punkte === 100) p.punkte = 50;
 });
 lokal.rundenPunkte = rundenPunkte;
 lokal.status = "wertung";
 lokal.start = sieger;
 let best = -1;
 lokal.spieler.forEach((p, i) => {
  if (p.runden !== 0) return;
  if (best < 0 || p.punkte < lokal.spieler[best].punkte) best = i;
 });
 if (best >= 0) lokal.start = best;
 let ende = false;
 lokal.spieler.forEach(p => { if (p.punkte >= caboZiel) ende = true; });
 if (ende) {
  let gewinner = 0, bestPunkte = lokal.spieler[0].punkte;
  lokal.spieler.forEach((p, i) => { if (p.punkte < bestPunkte) { bestPunkte = p.punkte; gewinner = i; } });
  lokal.status = "ende";
  lokal.sieger = lokal.spieler[gewinner].name;
  lokal.note += " Spiel beendet – " + lokal.sieger + " gewinnt mit " + bestPunkte + " Punkten.";
 }
 if (lokal.status === "ende" && !lokalEndeGemeldet) {
  lokalEndeGemeldet = true;
  lokalEreignis("ende", {
   grund: (lokal.spieler.find(p => p.name === lokal.sieger && p.bot) ? "verloren" : "gewonnen"),
   punkte: lokal.spieler[0].punkte, tick: lokal.tick, sieger: lokal.sieger
  });
 }
}

function lokalAktionRoh(name, daten, sitz) {
 if (!Number.isInteger(sitz)) sitz = 0;
 if (!lokal || sitz < 0 || sitz >= lokal.spieler.length) return apiFehler("spiel-laeuft-nicht");
 const d = daten || {};
 const ich = lokal.spieler[sitz];
 if (lokalModus === "lokal" && sitz !== lokalSitz) return apiFehler("nicht-am-zug");
 const du = !ich.bot && sitz === lokalSitz;
 if (lokalPausiert && name !== "weiter" && name !== "pause" && name !== "startseite" && name !== "stop") {
  return apiFehler("aktion-nicht-erlaubt");
 }
 if (name === "anschauen") {
  if (lokal.status !== "anschauen") return apiFehler("aktion-nicht-erlaubt");
  if (ich.geschaut >= caboStartBlick) return apiFehler("aktion-nicht-erlaubt");
  if (!Number.isInteger(d.pos) || d.pos < 0 || d.pos >= ich.karten.length) return apiFehler("aktion-nicht-erlaubt");
  const key = lokalSchluessel(sitz, d.pos);
  if (ich.bekannt[key] != null) return apiFehler("aktion-nicht-erlaubt");
  ich.bekannt[key] = ich.karten[d.pos];
  ich.geschaut++;
  lokal.note = du ? "Du schaust dir Karten an." : ich.name + " schaut sich Karten an.";
  lokalPruefeAnschauen();
  return { ok: true };
 }
 if (name === "nehmen" || name === "ziehen") {
  if (lokal.status !== "active" || lokal.zug !== sitz || lokal.gezogen != null) return apiFehler("aktion-nicht-erlaubt");
  if (name === "nehmen") {
   if (!lokal.ablage.length) return apiFehler("aktion-nicht-erlaubt");
   lokal.gezogen = lokal.ablage.pop();
   lokal.quelle = "ablage";
   lokal.note = (du ? "Du nimmst die " : ich.name + " nimmt die ") + lokal.gezogen + " vom Ablagestapel und tauscht sie ein.";
  } else {
   lokalNachziehen();
   lokal.gezogen = lokal.stapel.pop();
   lokal.quelle = "stapel";
   lokal.note = du ? "Du ziehst eine Karte vom Stapel." : ich.name + " zieht eine Karte vom Stapel.";
  }
  return { ok: true };
 }
 if (name === "legen") {
  if (lokal.gezogen == null || lokal.zug !== sitz) return apiFehler("aktion-nicht-erlaubt");
  if (!Number.isInteger(d.pos) || d.pos < 0 || d.pos >= ich.karten.length) return apiFehler("aktion-nicht-erlaubt");
  const alt = ich.karten[d.pos];
  ich.karten[d.pos] = lokal.gezogen;
  ich.bekannt[lokalSchluessel(sitz, d.pos)] = lokal.gezogen;
  lokal.ablage.push(alt);
  lokal.note = (du ? "Du legst " : ich.name + " legt ") + lokal.gezogen + " ab und wirft " + alt + " weg.";
  lokalZugWeiter();
  return { ok: true };
 }
 if (name === "abwerfen") {
  if (lokal.gezogen == null || lokal.zug !== sitz) return apiFehler("aktion-nicht-erlaubt");
  lokal.note = (du ? "Du wirfst " : ich.name + " wirft ") + lokal.gezogen + " ab.";
  lokalZugWeiter();
  return { ok: true };
 }
 if (name === "peek" || name === "spy" || name === "swap") {
  if (lokal.gezogen == null || lokal.quelle !== "stapel" || lokal.zug !== sitz) return apiFehler("aktion-nicht-erlaubt");
  const wert = lokal.gezogen;
  const moeglich = name === "peek" ? (wert === 7 || wert === 8) : name === "spy" ? (wert === 9 || wert === 10) : (wert === 11 || wert === 12);
  if (!moeglich) return apiFehler("aktion-nicht-erlaubt");
  if (name === "peek") {
   if (!Number.isInteger(d.pos) || d.pos < 0 || d.pos >= ich.karten.length) return apiFehler("aktion-nicht-erlaubt");
   ich.bekannt[lokalSchluessel(sitz, d.pos)] = ich.karten[d.pos];
   lokal.note = du ? "Du nutzt die Aktion " + wert + " und schaust dir eine eigene Karte an." : ich.name + " nutzt die Aktion " + wert + " und schaut sich eine eigene Karte an.";
  } else {
   if (!Number.isInteger(d.ziel) || d.ziel < 0 || d.ziel >= lokal.spieler.length || d.ziel === sitz) return apiFehler("aktion-nicht-erlaubt");
   const z = lokal.spieler[d.ziel];
   if (name === "spy") {
    if (!Number.isInteger(d.pos) || d.pos < 0 || d.pos >= z.karten.length) return apiFehler("aktion-nicht-erlaubt");
    ich.bekannt[lokalSchluessel(d.ziel, d.pos)] = z.karten[d.pos];
    lokal.note = (du ? "Du spähst bei " : ich.name + " späht bei ") + z.name + ".";
   } else {
    if (!Number.isInteger(d.pos) || d.pos < 0 || d.pos >= ich.karten.length || !Number.isInteger(d.pos2) || d.pos2 < 0 || d.pos2 >= z.karten.length) return apiFehler("aktion-nicht-erlaubt");
    const t = ich.karten[d.pos]; ich.karten[d.pos] = z.karten[d.pos2]; z.karten[d.pos2] = t;
    delete ich.bekannt[lokalSchluessel(sitz, d.pos)];
    delete ich.bekannt[lokalSchluessel(d.ziel, d.pos2)];
    delete z.bekannt[lokalSchluessel(d.ziel, d.pos2)];
    delete z.bekannt[lokalSchluessel(sitz, d.pos)];
    lokal.note = (du ? "Du tauschst eine Karte mit " : ich.name + " tauscht eine Karte mit ") + z.name + ".";
   }
  }
  lokalZugWeiter();
  return { ok: true };
 }
 if (name === "satz") {
  if (lokal.gezogen == null || lokal.zug !== sitz) return apiFehler("aktion-nicht-erlaubt");
  if (!lokalSatz(sitz, d.ziele)) {
   lokal.note = (du ? "Du behauptest" : ich.name + " behauptet") + " einen Satz – falsch, der Zug ist vorbei.";
   lokalZugWeiter();
   return { ok: true };
  }
  lokal.note = (du ? "Du wirfst einen Satz ab und legst " : ich.name + " wirft einen Satz ab und legt ") + lokal.gezogen + " hinein.";
  lokal.gezogen = null;
  lokalZugWeiter();
  return { ok: true };
 }
 if (name === "cabo") {
  if (lokal.status !== "active" || lokal.zug !== sitz || lokal.caboVon >= 0 || lokal.gezogen != null) return apiFehler("aktion-nicht-erlaubt");
  lokal.caboVon = sitz;
  lokal.restZuege = lokal.spieler.length;
  lokal.note = du ? "Du rufst CABO! Alle anderen sind noch einmal dran." : ich.name + " ruft CABO! Alle anderen sind noch einmal dran.";
  lokalZugWeiter();
  return { ok: true };
 }
 if (name === "naechste") {
  if (lokal.status !== "wertung") return apiFehler("aktion-nicht-erlaubt");
  lokalNeueRunde();
  return { ok: true };
 }
 if (name === "reset") return lokalNeuePartie(stufe);
 if (name === "start") return apiStart({});
 return apiFehler("unbekannte-aktion");
}

function lokalAktion(name, daten, sitz) {
 const r = lokalAktionRoh(name, daten, sitz);
 if (r.ok && ["anschauen", "nehmen", "ziehen", "legen", "abwerfen", "peek", "spy", "swap", "satz", "cabo"].indexOf(name) >= 0) lokal.tick++;
 return r;
}

function lokalBotWert(p, sitz) {
 let summe = 0;
 for (let pos = 0; pos < p.karten.length; pos++) {
  const w = p.bekannt[lokalSchluessel(sitz, pos)];
  summe += w == null ? CABO_BOTWERT : w;
 }
 return summe;
}
function lokalBotHoechste(p, sitz) {
 let beste = null;
 for (let pos = 0; pos < p.karten.length; pos++) {
  const w = p.bekannt[lokalSchluessel(sitz, pos)];
  if (w != null && (!beste || w > beste.wert)) beste = { pos: pos, wert: w };
 }
 return beste;
}
function lokalBotUnbekannt(p, sitz) {
 for (let pos = 0; pos < p.karten.length; pos++) if (p.bekannt[lokalSchluessel(sitz, pos)] == null) return pos;
 return -1;
}
function lokalBotFremdUnbekannt(p, sitz) {
 for (let i = 0; i < lokal.spieler.length; i++) {
  if (i === sitz) continue;
  const q = lokal.spieler[i];
  for (let pos = 0; pos < q.karten.length; pos++) if (p.bekannt[lokalSchluessel(i, pos)] == null) return { ziel: i, pos: pos };
 }
 return null;
}

function lokalBotSchritt() {
 if (!lokal || lokalPausiert || lokal.status !== "active") return;
 const sitz = lokal.zug, p = lokal.spieler[sitz];
 if (!p || !p.bot) return;
 const botAktion = (name, daten) => {
  const r = lokalAktion(name, daten, sitz);
  if (!r.ok) {
   // Ein einzelner unerwarteter Bot-Schritt darf die Partie nicht anhalten.
   if (lokal.gezogen != null) lokalAktion("abwerfen", {}, sitz);
   else lokalAktion("ziehen", {}, sitz);
  }
  return r;
 };
 if (lokal.gezogen == null) {
  p.zuege = (p.zuege || 0) + 1;
  const schwelle = { leicht: 12, mittel: 9.5, schwer: 7 }[p.stufe] || 9.5;
  const geduld = { leicht: 6, mittel: 9, schwer: 12 }[p.stufe] || 9;
  const summe = lokalBotWert(p, sitz);
  if (lokal.caboVon < 0 && (summe <= schwelle || (p.zuege >= geduld && summe <= 18))) {
   botAktion("cabo");
  } else {
   const oben = lokal.ablage.length ? lokal.ablage[lokal.ablage.length - 1] : null;
   const hi = lokalBotHoechste(p, sitz);
   const nehmen = oben != null && (oben <= 1 || (hi && oben < hi.wert && (p.stufe !== "leicht" || Math.random() < 0.3)));
   botAktion(nehmen ? "nehmen" : "ziehen");
  }
 } else {
  const wert = lokal.gezogen;
  const eigen = lokalBotUnbekannt(p, sitz);
  const fremd = lokalBotFremdUnbekannt(p, sitz);
  if (lokal.quelle === "stapel" && (wert === 7 || wert === 8) && eigen >= 0 && p.stufe !== "leicht") botAktion("peek", { pos: eigen });
  else if (lokal.quelle === "stapel" && (wert === 9 || wert === 10) && fremd && p.stufe !== "leicht") botAktion("spy", fremd);
  else if (lokal.quelle === "stapel" && (wert === 11 || wert === 12) && fremd && p.stufe !== "leicht") {
   const hi = lokalBotHoechste(p, sitz);
   if (hi) botAktion("swap", { pos: hi.pos, ziel: fremd.ziel, pos2: fremd.pos });
   else botAktion("abwerfen");
  } else {
   const hi = lokalBotHoechste(p, sitz);
   if (hi && wert < hi.wert) botAktion("legen", { pos: hi.pos });
   else botAktion("abwerfen");
  }
 }
 darstellen();
 planen();
}

function planen() {
 clearTimeout(botTimer);
 if (!lokal || lokalPausiert || lokal.status !== "active") return;
 const p = lokal.spieler[lokal.zug];
 if (p && p.bot) botTimer = setTimeout(lokalBotSchritt, 420);
}

function lokalStil(wert, extern) {
 if (CABO_STILE.indexOf(wert) < 0) return false;
 stil = wert;
 if (extern) stilExtern = true;
 if (!extern && window.TGStil && TGStil.setze) TGStil.setze(wert === "normal" ? "klassisch" : wert);
 document.documentElement.dataset.stil = wert;
 const m = document.querySelector('meta[name="theme-color"]');
 if (m) m.content = {normal:"#0b241d", maedchen:"#eb7bc0", buben:"#04070b"}[wert] || "#0b241d";
 return true;
}

function apiEinstellungen() {
 return {
  version: CABO_VERSION,
  stufen: CABO_STUFEN.slice(), stile: CABO_STILE.slice(), modi: CABO_MODI.slice(),
  spielerzahlen: [2, 3, 4], stufe: stufe, stil: stil,
  spielerzahl: lokalSpielerzahl, modus: lokalModus,
  stilWahl: !stilExtern, namen: lokalNamen.slice(0, lokalSpielerzahl)
 };
}

function apiZustand() {
 if (apiOnline) {
  const sicht = game ? {
   spieler: game.spieler.map(p => Object.assign({}, p, { bekannt: Object.assign({}, p.bekannt || {}) })),
   zug: game.zug, runde: game.runde, start: game.start, status: game.status,
   note: onlineHinweis || game.note || "", sieger: game.sieger || "",
   ablageOben: game.ablageOben, stapel: game.stapel, gezogen: game.gezogen,
   quelle: game.quelle, caboVon: game.caboVon, restZuege: game.restZuege
  } : { spieler: [], zug: 0, runde: 0, start: 0, status: "lobby", note: onlineHinweis || "", sieger: "" };
  return {
   startbildschirm: false, laeuft: !!game && (game.status === "anschauen" || game.status === "active"),
   pausiert: onlinePausiert, tick: game ? (game.tick || 0) : 0,
   phase: game ? game.status : "lobby", modus: "online", stufe: "mittel", stil: stil,
   stilWahl: false, spielerzahl: sicht.spieler.length, spieler: sicht.spieler,
   zug: sicht.zug, runde: sicht.runde, start: sicht.start, status: sicht.status,
   note: sicht.note, sieger: sicht.sieger, ablageOben: sicht.ablageOben,
   stapel: sicht.stapel, gezogen: sicht.gezogen, quelle: sicht.quelle,
   caboVon: sicht.caboVon, restZuege: sicht.restZuege
  };
 }
 if (!lokal) return {
  startbildschirm: true, laeuft: false, pausiert: false, tick: 0,
  phase: "start", modus: lokalModus, stufe: stufe, stil: stil,
  stilWahl: !stilExtern, spielerzahl: lokalSpielerzahl, spieler: [],
  zug: 0, runde: 0, note: "", sieger: ""
 };
 const sicht = lokalSicht();
 return {
  startbildschirm: false,
  laeuft: lokal.status === "anschauen" || lokal.status === "active",
  pausiert: lokalPausiert, tick: lokal.tick, phase: lokal.status,
  modus: lokalModus, stufe: stufe, stil: stil, stilWahl: !stilExtern,
  spielerzahl: lokalSpielerzahl,
  spieler: sicht.spieler.map(p => Object.assign({}, p, { bekannt: Object.assign({}, p.bekannt || {}) })),
  zug: sicht.zug, runde: sicht.runde, start: sicht.start, status: sicht.status,
  note: sicht.note, sieger: sicht.sieger, ablageOben: sicht.ablageOben,
  stapel: sicht.stapel, gezogen: sicht.gezogen, quelle: sicht.quelle,
  caboVon: sicht.caboVon, restZuege: sicht.restZuege
 };
}

function apiStart(konfig) {
 if (!apiBereit) return apiFehler("spiel-nicht-bereit");
 if (konfig === null || konfig === undefined) konfig = {};
 if (typeof konfig !== "object" || Array.isArray(konfig)) return apiFehler("konfiguration-muss-objekt-sein");
 const erlaubt = ["stufe", "stil", "spielerzahl", "modus", "namen", "online"];
 for (const f of Object.keys(konfig)) if (erlaubt.indexOf(f) < 0) return { ok: false, fehler: "unbekanntes-feld", feld: f };

 let online = null;
 if (konfig.online !== undefined) {
  if (konfig.online === true) online = {};
  else if (konfig.online && typeof konfig.online === "object" && !Array.isArray(konfig.online)) online = konfig.online;
  else return apiFehler("online-muss-objekt-sein");
  if (online.id != null && (typeof online.id !== "string" || !online.id.trim())) return apiFehler("online-id-fehlt");
 }

 let neuerStil = null, neueStufe = null, neueSpielerzahl = null, neuerModus = null;
 if (konfig.stil != null) {
  if (typeof konfig.stil !== "string" || CABO_STILE.indexOf(konfig.stil) < 0) return apiFehler("unbekannter-stil");
  neuerStil = konfig.stil;
 }
 if (konfig.stufe != null) {
  if (typeof konfig.stufe !== "string") return apiFehler("stufe-muss-text-sein");
  if (CABO_STUFEN.indexOf(konfig.stufe) < 0) return apiFehler("unbekannte-stufe");
  neueStufe = konfig.stufe;
 }
 if (konfig.spielerzahl != null) {
  if (!Number.isInteger(konfig.spielerzahl) || konfig.spielerzahl < 2 || konfig.spielerzahl > 4) return apiFehler("spielerzahl-muss-2-bis-4-sein");
  neueSpielerzahl = konfig.spielerzahl;
 }
 if (konfig.modus != null) {
  if (typeof konfig.modus !== "string" || CABO_MODI.indexOf(konfig.modus) < 0) return apiFehler("unbekannter-modus");
  neuerModus = konfig.modus;
 }
 let neueNamen = null;
 if (konfig.namen != null) {
  if (!Array.isArray(konfig.namen) || konfig.namen.some(n => typeof n !== "string")) return apiFehler("namen-muessen-texte-sein");
  neueNamen = konfig.namen.slice(0, 4).map(n => n.trim()).filter(Boolean);
 }
 const nurStil = Object.keys(konfig).length === 1 && Object.prototype.hasOwnProperty.call(konfig, "stil");
 if (nurStil) {
  lokalStil(neuerStil, true);
  $("stilWahl").hidden = true;
  return { ok: true, gestartet: false, stufe: stufe, stil: stil };
 }

 if (online) {
  apiOnline = true;
  onlineId = String(online.id || "");
  onlineName = String(online.name || "Spieler");
  onlineMarke = String(online.marke || "");
  onlinePausiert = false;
  lokal = null;
  game = null;
  auswahlLeeren();
  stilExtern = true;
  if (neuerStil != null) lokalStil(neuerStil, true);
  onlineHinweis = "";
  zeichne();
  return { ok: true, gestartet: true, online: true, stil: stil };
 }
 if (apiOnline) {
  if (game) return apiFehler("spiel-laeuft");
  apiOnline = false; onlineId = ""; onlineName = ""; onlineMarke = ""; onlinePausiert = false;
 }

 if (lokal && (lokal.status === "anschauen" || lokal.status === "active")) return apiFehler("spiel-laeuft");
 if (neueStufe != null) { stufe = neueStufe; setzeStufe(stufe); }
 if (neueSpielerzahl != null) lokalSpielerzahl = neueSpielerzahl;
 if (neuerModus != null) lokalModus = neuerModus;
 if (neueNamen && neueNamen.length) {
  for (let i = 0; i < 4; i++) lokalNamen[i] = neueNamen[i] || ("Spieler " + (i + 1));
 }
 if (neuerStil != null) lokalStil(neuerStil, false);
 return lokalNeuePartie(stufe);
}

function apiStop() {
 clearTimeout(botTimer);
 lokal = null;
 game = null;
 apiOnline = false;
 onlineId = ""; onlineName = ""; onlineMarke = ""; onlineHinweis = "";
 onlinePausiert = false;
 lokalPausiert = false;
 lokalEndeGemeldet = false;
 auswahlLeeren();
 zeichne();
 return { ok: true };
}

function apiPause() {
 if (apiOnline) {
  if (!game || (game.status !== "anschauen" && game.status !== "active")) return apiFehler("spiel-laeuft-nicht");
  if (onlinePausiert) return { ok: true, pausiert: true };
  onlinePausiert = true;
  lokalEreignis("pausiert", { tick: game.tick || 0 });
  zeichne();
  return { ok: true, pausiert: true };
 }
 if (!lokal || (lokal.status !== "anschauen" && lokal.status !== "active")) return apiFehler("spiel-laeuft-nicht");
 if (lokalPausiert) return { ok: true, pausiert: true };
 lokalPausiert = true;
 clearTimeout(botTimer);
 lokalEreignis("pausiert", { tick: lokal.tick });
 zeichne();
 return { ok: true, pausiert: true };
}

function apiResume() {
 if (apiOnline) {
  if (!game || (game.status !== "anschauen" && game.status !== "active")) return apiFehler("spiel-laeuft-nicht");
  if (!onlinePausiert) return { ok: true, pausiert: false };
  onlinePausiert = false;
  lokalEreignis("weiter", { tick: game.tick || 0 });
  zeichne();
  return { ok: true, pausiert: false };
 }
 if (!lokal || (lokal.status !== "anschauen" && lokal.status !== "active")) return apiFehler("spiel-laeuft-nicht");
 if (!lokalPausiert) return { ok: true, pausiert: false };
 lokalPausiert = false;
 lokalEreignis("weiter", { tick: lokal.tick });
  planen();
 zeichne();
 return { ok: true, pausiert: false };
}

const CABO_ONLINE_AKTIONEN = ["create", "beitreten", "bereit", "start", "anschauen", "nehmen", "ziehen", "legen", "abwerfen", "peek", "spy", "swap", "satz", "cabo", "naechste", "reset"];
const CABO_API_AKTIONEN = ["stand", "startseite", "stop", "pause", "weiter", "resume"].concat(CABO_ONLINE_AKTIONEN);

function apiAktion(name, daten) {
 if (!apiBereit) return apiFehler("spiel-nicht-bereit");
 if (typeof name !== "string" || CABO_API_AKTIONEN.indexOf(name) < 0) return apiFehler("unbekannte-aktion");
 if (daten === undefined || daten === null) daten = {};
 if (typeof daten !== "object" || Array.isArray(daten)) return apiFehler("daten-muessen-objekt-sein");
 if (name === "stand") {
  if (!apiOnline) return apiFehler("nur-online");
  if (daten.spiel != null && (typeof daten.spiel !== "object" || Array.isArray(daten.spiel))) return apiFehler("stand-muss-objekt-sein");
  onlineHinweis = typeof daten.hinweis === "string" ? daten.hinweis : "";
  uebernehmen(daten.spiel || null);
  return { ok: true };
 }
 if (name === "start") return apiStart(daten);
 if (name === "startseite" || name === "stop") return apiStop();
 if (name === "pause") return apiPause();
 if (name === "weiter" || name === "resume") return apiResume();
 if (apiOnline) {
  if (CABO_ONLINE_AKTIONEN.indexOf(name) < 0) return apiFehler("unbekannte-aktion");
  tu(name, daten);
  return { ok: true, gesendet: true };
 }
 if (name === "reset") { lokalNeuePartie(stufe); return { ok: true }; }
 const r = lokalAktion(name, daten, lokalSitz);
 if (r.ok) { darstellen(); planen(); }
 return r;
}


const CABO_EREIGNIS_NAMEN = { join: "beitreten", ready: "bereit" };
function tu(aktion, daten) {
 if (apiOnline) {
  if (!apiBereit) { fehler(fehlerText("spiel-nicht-bereit")); return apiFehler("spiel-nicht-bereit"); }
  const name = CABO_EREIGNIS_NAMEN[aktion] || aktion;
  try {
   window.dispatchEvent(new CustomEvent("cabo:" + name, { detail: daten && typeof daten === "object" ? daten : {} }));
  } catch (e) {}
  return { ok: true, gesendet: true };
 }
 if (!lokal) return apiFehler("spiel-laeuft-nicht");
 const r = lokalAktion(aktion, daten, lokalSitz);
 if (!r.ok) fehler(fehlerText(r.fehler));
 else if (aktion !== "anschauen") auswahlLeeren();
 darstellen();
 planen();
 return r;
}


function setzeStufe(neu) {
 stufe = CABO_STUFEN.indexOf(neu) >= 0 ? neu : "mittel";
 document.querySelectorAll("#stufen .stufe").forEach(b => {
  b.setAttribute("aria-pressed", b.dataset.stufe === stufe ? "true" : "false");
 });
 const t = $("stufeText");
 if (t) t.textContent = {
  leicht: "Spielt eher einfach und trifft auch mal eine zufällige Entscheidung.",
  mittel: "Achtet auf die eigene Auslage und nutzt Aktionen, wenn sie etwas bringen.",
  schwer: "Spielt strategisch, merkt sich Karten und tauscht gezielt gegen kleine Karten."
 }[stufe] || "";
}
function setzeSpielerzahl(neu) {
 lokalSpielerzahl = Math.min(4, Math.max(2, Number(neu) || 2));
 document.querySelectorAll("#spielerzahl .stufe").forEach(b => {
  b.setAttribute("aria-pressed", Number(b.dataset.anzahl) === lokalSpielerzahl ? "true" : "false");
 });
 const t = $("spielerzahlText");
 if (t) t.textContent = lokalModus === "bot"
  ? "Du gegen " + (lokalSpielerzahl - 1) + " Computer."
  : lokalSpielerzahl + " Menschen am selben Gerät.";
 zeichneNamen();
 if (!game && !apiOnline) zeichneStart();
}
function setzeModus(neu) {
 lokalModus = CABO_MODI.indexOf(neu) >= 0 ? neu : "bot";
 const t = $("spielerzahlText");
 if (t) setzeSpielerzahl(lokalSpielerzahl);
 zeichneStart();
}
function starteLokal() {
 const cfg = { modus: lokalModus, stufe: stufe, spielerzahl: lokalSpielerzahl, stil: stil };
 if (lokalModus === "lokal") cfg.namen = lokalNamen.slice(0, lokalSpielerzahl);
 const r = apiStart(cfg);
 if (!r.ok) fehler(fehlerText(r.fehler));
}
function pauseUmschalten() {
 if (apiOnline) {
  if (onlinePausiert) apiResume(); else apiPause();
 } else if (lokalPausiert) apiResume(); else apiPause();
}

document.querySelectorAll("#modusWahl button[data-modus]").forEach(b => {
 b.onclick = () => setzeModus(b.dataset.modus);
});
document.querySelectorAll("#stufen .stufe").forEach(b => {
 b.onclick = () => setzeStufe(b.dataset.stufe);
});
document.querySelectorAll("#spielerzahl .stufe").forEach(b => {
 b.onclick = () => setzeSpielerzahl(b.dataset.anzahl);
});
$("btnSolo").onclick = starteLokal;
$("btnWeiter").onclick = () => tu("naechste");
$("btnNeu").onclick = () => tu("reset");
$("btnPause").onclick = pauseUmschalten;

if (window.TGStil && TGStil.hole) {
 const gespeichert = TGStil.hole();
 stil = gespeichert === "klassisch" ? "normal" : (CABO_STILE.indexOf(gespeichert) >= 0 ? gespeichert : "normal");
}
document.documentElement.dataset.stil = stil;
if (window.TGStil && TGStil.beiWechsel) {
 TGStil.beiWechsel(wert => {
  if (!stilExtern) stil = wert === "klassisch" ? "normal" : wert;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = {normal:"#0b241d", maedchen:"#eb7bc0", buben:"#04070b"}[stil] || "#0b241d";
 });
}
setzeStufe("mittel");
setzeSpielerzahl(2);
setzeModus("bot");
zeige("start", true);
apiBereit = true;
meldeBereit();

window.Cabo = Object.freeze({
 version: CABO_VERSION,
 get bereit() { return apiBereit; },
 whenReady: function () { return Promise.resolve({ ok: true, version: CABO_VERSION }); },
 start: apiStart,
 einstellungen: apiEinstellungen,
 zustand: apiZustand,
 startbildschirm: apiStop,
 stop: apiStop,
 pause: apiPause,
 resume: apiResume,
 aktion: apiAktion
});
