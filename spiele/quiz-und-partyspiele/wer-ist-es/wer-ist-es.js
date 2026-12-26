/* ============================================================================
   Wer ist es? – Trashy Gecko
   Schnittstelle 2.0.0, ein Global: window.WerIstEs

   FIGURENPAKET (zentrale Konfiguration):
   - FIGUREN_PAKET.bildPfad ist die einzige Stelle, an der Bilddateien
     festgelegt werden: "bilder/{id}.png". Die Spiellogik kennt keine festen
     Bildpfade; sie lädt jedes Bild über bildPfad(figur.id) anhand der
     stabilen Figuren-ID (f01..f24). Für WebP später einfach
     bildPfad: "bilder/{id}.webp" setzen – Mechanik und Connector bleiben.
   - FIGUREN_PAKET.figuren enthält die 24 Figuren mit Namen und Eigenschaften.
     Ein neues Paket (andere Bilder, andere Namen) wird nur hier eingetragen.

   Aktionen (aktion(name, daten)):
     stand {game}|null        Online-Stand vom Connector (nur online)
     modus {modus}            bot | lokal – öffnet die Figurenauswahl
     stufe {stufe}            leicht | mittel | schwer (Bot)
     geheim {figur}           Figur in der Auswahl wählen (f01..f24)
     zufall                   Figur in der Auswahl zufällig wählen
     auswahl-start            gewählte Figur bestätigen / Runde beginnen
     frage {frage}            Frage stellen (eigener Zug, Phase frage)
     antwort {antwort}        ja | nein | weiss_nicht (Phase antwort)
     tipp {figur, bestaetigt:true}  ausdrücklich bestätigter Tipp (eigener Zug)
     neu                      neue Runde nach dem Ende
     pause / weiter           Partie anhalten / fortsetzen (lokal, Bot)
     uebergabe                Übergabe-Schleier (lokal) bestätigen
     menue / zum-start        zurück zum Startbildschirm (lokal, Bot)
     start                    startet eine Partie mit den aktuellen Werten

   Ereignisse: weristes:bereit|ende|pausiert|weiter sowie die Absichten
   weristes:frage|antwort|tipp|neu (nur im Online-Rahmen für den Connector).

   Regel: Ein richtiger Tipp gewinnt sofort, ein falscher Tipp verliert
   sofort. Nach jeder beantworteten Frage wird der Antwortende selbst am Zug.
   Die eigene geheime Figur ist auf dem Brett markiert und nicht auswählbar;
   sie wird nur dem jeweiligen Spieler angezeigt. Im Online-Betrieb enthält
   der Stand vor dem Rundenende nur die eigene Figur.
   ========================================================================= */
(function () {
"use strict";

var Klang = (function () {
 var bereit = false, letzte = {};
 function oeffnen() { bereit = true; }
 ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
  document.addEventListener(ev, oeffnen, { capture: true, once: true, passive: true });
 });
 return {
  spiele: function (name, abstand) {
   if (!bereit) return false;
   if (!window.TGSound || typeof TGSound.an !== "function" || !TGSound.an()) return false;
   var jetzt = Date.now(), ms = abstand || 60;
   if (letzte[name] && jetzt - letzte[name] < ms) return false;
   letzte[name] = jetzt;
   try { TGSound.spielen(name); return true; } catch (e) { return false; }
  }
 };
})();

var VERSION = "2.0.0";

var FIGUREN_PAKET = Object.freeze({
 bildPfad: "bilder/{id}.png",
 groesse: Object.freeze({ breite: 480, hoehe: 600 }),
 figuren: Object.freeze([
  Object.freeze({ id: "f01", name: "Anna", haarfarbe: "braun", frisur: "lang", brille: false, bart: false, kopfbedeckung: "filzhut", augenfarbe: "grau", gesichtsform: "herz", merkmal: "pflaster" }),
  Object.freeze({ id: "f02", name: "Bruno", haarfarbe: "blond", frisur: "lang", brille: false, bart: true, kopfbedeckung: "filzhut", augenfarbe: "gruen", gesichtsform: "eckig", merkmal: "keins" }),
  Object.freeze({ id: "f03", name: "Clara", haarfarbe: "schwarz", frisur: "kurz", brille: true, bart: false, kopfbedeckung: "kappe", augenfarbe: "gruen", gesichtsform: "oval", merkmal: "keins" }),
  Object.freeze({ id: "f04", name: "David", haarfarbe: "rot", frisur: "zopf", brille: false, bart: false, kopfbedeckung: "kappe", augenfarbe: "grau", gesichtsform: "rund", merkmal: "pflaster" }),
  Object.freeze({ id: "f05", name: "Emma", haarfarbe: "blond", frisur: "dutt", brille: true, bart: false, kopfbedeckung: "keiner", augenfarbe: "blau", gesichtsform: "oval", merkmal: "keins" }),
  Object.freeze({ id: "f06", name: "Felix", haarfarbe: "rot", frisur: "locken", brille: true, bart: false, kopfbedeckung: "keiner", augenfarbe: "braun", gesichtsform: "rund", merkmal: "sommersprossen" }),
  Object.freeze({ id: "f07", name: "Greta", haarfarbe: "schwarz", frisur: "lang", brille: true, bart: false, kopfbedeckung: "keiner", augenfarbe: "blau", gesichtsform: "rund", merkmal: "schönheitsfleck" }),
  Object.freeze({ id: "f08", name: "Hugo", haarfarbe: "braun", frisur: "locken", brille: false, bart: true, kopfbedeckung: "keiner", augenfarbe: "braun", gesichtsform: "oval", merkmal: "keins" }),
  Object.freeze({ id: "f09", name: "Ida", haarfarbe: "schwarz", frisur: "zopf", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "blau", gesichtsform: "herz", merkmal: "keins" }),
  Object.freeze({ id: "f10", name: "Jonas", haarfarbe: "schwarz", frisur: "lang", brille: false, bart: true, kopfbedeckung: "keiner", augenfarbe: "grau", gesichtsform: "herz", merkmal: "keins" }),
  Object.freeze({ id: "f11", name: "Karla", haarfarbe: "rot", frisur: "dutt", brille: true, bart: true, kopfbedeckung: "filzhut", augenfarbe: "gruen", gesichtsform: "rund", merkmal: "schönheitsfleck" }),
  Object.freeze({ id: "f12", name: "Leon", haarfarbe: "rot", frisur: "locken", brille: true, bart: true, kopfbedeckung: "kappe", augenfarbe: "braun", gesichtsform: "oval", merkmal: "keins" }),
  Object.freeze({ id: "f13", name: "Mia", haarfarbe: "blond", frisur: "dutt", brille: true, bart: true, kopfbedeckung: "muetze", augenfarbe: "grau", gesichtsform: "herz", merkmal: "pflaster" }),
  Object.freeze({ id: "f14", name: "Noah", haarfarbe: "braun", frisur: "zopf", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "braun", gesichtsform: "rund", merkmal: "schönheitsfleck" }),
  Object.freeze({ id: "f15", name: "Olga", haarfarbe: "schwarz", frisur: "locken", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "braun", gesichtsform: "oval", merkmal: "sommersprossen" }),
  Object.freeze({ id: "f16", name: "Paul", haarfarbe: "rot", frisur: "zopf", brille: false, bart: true, kopfbedeckung: "muetze", augenfarbe: "braun", gesichtsform: "eckig", merkmal: "keins" }),
  Object.freeze({ id: "f17", name: "Quirin", haarfarbe: "braun", frisur: "locken", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "grau", gesichtsform: "herz", merkmal: "sommersprossen" }),
  Object.freeze({ id: "f18", name: "Rosa", haarfarbe: "blond", frisur: "kurz", brille: true, bart: false, kopfbedeckung: "kappe", augenfarbe: "blau", gesichtsform: "eckig", merkmal: "keins" }),
  Object.freeze({ id: "f19", name: "Sam", haarfarbe: "blond", frisur: "dutt", brille: true, bart: false, kopfbedeckung: "muetze", augenfarbe: "gruen", gesichtsform: "rund", merkmal: "sommersprossen" }),
  Object.freeze({ id: "f20", name: "Tessa", haarfarbe: "blond", frisur: "dutt", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "gruen", gesichtsform: "eckig", merkmal: "schönheitsfleck" }),
  Object.freeze({ id: "f21", name: "Udo", haarfarbe: "braun", frisur: "kurz", brille: true, bart: false, kopfbedeckung: "filzhut", augenfarbe: "blau", gesichtsform: "eckig", merkmal: "keins" }),
  Object.freeze({ id: "f22", name: "Vera", haarfarbe: "braun", frisur: "kurz", brille: true, bart: true, kopfbedeckung: "keiner", augenfarbe: "gruen", gesichtsform: "herz", merkmal: "keins" }),
  Object.freeze({ id: "f23", name: "Willi", haarfarbe: "rot", frisur: "kurz", brille: false, bart: false, kopfbedeckung: "keiner", augenfarbe: "blau", gesichtsform: "oval", merkmal: "keins" }),
  Object.freeze({ id: "f24", name: "Yara", haarfarbe: "schwarz", frisur: "lang", brille: false, bart: true, kopfbedeckung: "muetze", augenfarbe: "grau", gesichtsform: "eckig", merkmal: "pflaster" })
 ])
});

var FIGUREN = FIGUREN_PAKET.figuren;
var FIGUR_NACH = {};
var ALLE_IDS = [];
(function () {
 for (var i = 0; i < FIGUREN.length; i++) { FIGUR_NACH[FIGUREN[i].id] = FIGUREN[i]; ALLE_IDS.push(FIGUREN[i].id); }
})();

var STUFEN = ["leicht", "mittel", "schwer"];
var STUFEN_TEXT = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
var MODI = ["bot", "lokal", "online"];
var ANTWORTEN = { ja: true, nein: true, weiss_nicht: true };
var ANTWORT_TEXT = { ja: "JA", nein: "NEIN", weiss_nicht: "WEISS NICHT", richtig: "RICHTIG", falsch: "FALSCH" };
var FRAGE_MAX = 240;

var HAAR_TEXT = { blond: "blonde Haare", braun: "braune Haare", schwarz: "schwarze Haare", rot: "rote Haare" };
var FRISUR_TEXT = { kurz: "kurze Haare", lang: "lange Haare", locken: "Locken", dutt: "Dutt", zopf: "Zopf" };
var AUGEN_TEXT = { blau: "blaue Augen", braun: "braune Augen", gruen: "grüne Augen", grau: "graue Augen" };
var GESICHT_TEXT = { oval: "ovales Gesicht", rund: "rundes Gesicht", eckig: "eckiges Gesicht", herz: "herzförmiges Gesicht" };
var HUT_TEXT = { keiner: "keine Kopfbedeckung", muetze: "Mütze", filzhut: "Filzhut", kappe: "Kappe" };
var MERKMAL_TEXT = { keins: "kein besonderes Merkmal", sommersprossen: "Sommersprossen", pflaster: "Pflaster", "schönheitsfleck": "Schönheitsfleck" };

function bildPfad(id) {
 return FIGUREN_PAKET.bildPfad.replace("{id}", String(id));
}

function eigenschaftenText(f) {
 if (!f) return "";
 return [
  f.haarfarbe + " " + FRISUR_TEXT[f.frisur],
  f.brille ? "Brille" : "keine Brille",
  f.bart ? "Bart" : "kein Bart",
  HUT_TEXT[f.kopfbedeckung],
  AUGEN_TEXT[f.augenfarbe],
  GESICHT_TEXT[f.gesichtsform],
  MERKMAL_TEXT[f.merkmal]
 ].join(" · ");
}

/* ------------------------------------------------------------------ Zustand */
var S = {
 version: VERSION, stil: "klassisch", stilVorgabe: false,
 online: false, onlineRahmen: false,
 modus: "", stufe: "leicht",
 ansicht: "start", // start | auswahl | warten | spiel
 spieler: [{ id: "", name: "Spieler 1" }, { id: "", name: "Spieler 2" }],
 geheim: ["", ""],
 ausgeschlossen: [[], []],
 amZug: 0, phase: "", runde: 0, tick: 0,
 laeuft: false, pausiert: false, startbildschirm: true,
 offeneFrage: null, verlauf: [],
 siegerSitz: -1, grund: "", note: "",
 tippModus: false, tippWahl: "",
 auswahlSitz: 0, auswahlWahl: "", auswahlFehler: "",
 frageEntwurf: "",
 bot: { kandidaten: [], gefragt: {}, fragen: 0, letztePredicate: null, timer: 0, denkt: false },
 uebergabe: null, dialog: "",
 // Online
 ichId: "", ichName: "", ichSitz: 0, hostId: "", status: "", amZugId: "",
 standKey: "", sendGesperrt: "", endGemeldet: false, sperreTimer: 0
};

var el = {};

function $(id) { return document.getElementById(id); }
function istObjekt(w) { return w !== null && typeof w === "object" && !Array.isArray(w); }
function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function kopie(o) { return JSON.parse(JSON.stringify(o)); }

function ereignis(name, detail) {
 try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {}
}

function zufall(n) {
 if (!(n > 0)) return 0;
 try {
  if (window.crypto && typeof window.crypto.getRandomValues === "function") {
   var g = 4294967296 - (4294967296 % n);
   var a = new Uint32Array(1), versuche = 0;
   do { window.crypto.getRandomValues(a); versuche++; } while (a[0] >= g && versuche < 20);
   return a[0] % n;
  }
 } catch (e) {}
 return Math.floor(Math.random() * n);
}

function zufallsFigur(ausser) {
 var pool = ALLE_IDS.filter(function (id) { return !ausser || ausser.indexOf(id) < 0; });
 if (!pool.length) return "";
 return pool[zufall(pool.length)];
}

/* -------------------------------------------------------------------- Stil */
function stilWert(w) {
 if (w === "normal" || w === "klassisch") return "klassisch";
 if (w === "maedchen" || w === "buben") return w;
 return "";
}
function aktuellerStil() {
 if (window.TGStil && typeof TGStil.hole === "function") return stilWert(TGStil.hole()) || "klassisch";
 try { return stilWert(localStorage.getItem("tg-stil")) || "klassisch"; } catch (e) { return "klassisch"; }
}
function stilSetzen(w) {
 var n = stilWert(w) || "klassisch";
 S.stil = n;
 document.documentElement.setAttribute("data-stil", n);
 var meta = document.querySelector('meta[name="theme-color"]');
 if (meta) meta.setAttribute("content", n === "maedchen" ? "#2a0718" : n === "buben" ? "#07080b" : "#0b1a16");
}
function stilWahlZeigen() {
 var block = document.querySelector(".stil-block");
 if (block) block.hidden = !!S.stilVorgabe;
}

/* ------------------------------------------------------------- Sitz-Helfer */
function ansichtSitz() {
 if (S.online) return S.ichSitz === 1 ? 1 : 0;
 if (S.modus === "bot") return 0;
 return S.aktiverSitz === 1 ? 1 : 0;
}
function spielerName(sitz) {
 if (sitz !== 0 && sitz !== 1) return "";
 if (S.modus === "bot" && !S.online) return sitz === 0 ? "Du" : "Bot";
 var p = S.spieler[sitz];
 if (p && p.name) return p.name;
 return "Spieler " + (sitz + 1);
}
function onlineAmZugSitz() {
 for (var i = 0; i < S.spieler.length; i++) if (S.spieler[i] && S.spieler[i].id && S.spieler[i].id === S.amZugId) return i;
 return -1;
}
function anzeigeAmZugSitz() {
 return S.online ? onlineAmZugSitz() : S.amZug;
}
function endeAktiv() {
 return S.online ? S.status === "finished" : (S.phase === "ende" && S.ansicht === "spiel");
}
function darfFragen(sitz) {
 if (S.ansicht !== "spiel" || S.pausiert || endeAktiv()) return false;
 if (S.online) return S.status === "active" && S.phase === "frage" && sitz === S.ichSitz && !!S.ichId && S.amZugId === S.ichId;
 return S.phase === "frage" && sitz === S.amZug && sitz === S.aktiverSitz;
}
function darfAntworten(sitz) {
 if (S.ansicht !== "spiel" || S.pausiert || endeAktiv() || !S.offeneFrage) return false;
 if (S.online) return S.status === "active" && S.phase === "antwort" && sitz === S.ichSitz && !!S.ichId && S.amZugId !== S.ichId;
 return S.phase === "antwort" && sitz === S.aktiverSitz && sitz !== S.offeneFrage.vonSitz;
}

/* --------------------------------------------------------- Bot: Fragenpool */
var BOT_FRAGEN = (function () {
 var einfach = [];
 function P(id, phrase, bed) { einfach.push({ id: id, phrase: phrase, text: "Hat deine Person " + phrase + "?", bed: bed, gruppe: id.split("-")[0] }); }
 P("brille", "eine Brille", function (f) { return f.brille; });
 P("bart", "einen Bart", function (f) { return f.bart; });
 P("haar-blond", "blonde Haare", function (f) { return f.haarfarbe === "blond"; });
 P("haar-braun", "braune Haare", function (f) { return f.haarfarbe === "braun"; });
 P("haar-schwarz", "schwarze Haare", function (f) { return f.haarfarbe === "schwarz"; });
 P("haar-rot", "rote Haare", function (f) { return f.haarfarbe === "rot"; });
 P("frisur-kurz", "kurze Haare", function (f) { return f.frisur === "kurz"; });
 P("frisur-lang", "lange Haare", function (f) { return f.frisur === "lang"; });
 P("frisur-locken", "Locken", function (f) { return f.frisur === "locken"; });
 P("frisur-dutt", "einen Dutt", function (f) { return f.frisur === "dutt"; });
 P("frisur-zopf", "einen Zopf", function (f) { return f.frisur === "zopf"; });
 P("hut-muetze", "eine Mütze", function (f) { return f.kopfbedeckung === "muetze"; });
 P("hut-filzhut", "einen Filzhut", function (f) { return f.kopfbedeckung === "filzhut"; });
 P("hut-kappe", "eine Kappe", function (f) { return f.kopfbedeckung === "kappe"; });
 P("hut-keiner", "keine Kopfbedeckung", function (f) { return f.kopfbedeckung === "keiner"; });
 P("augen-blau", "blaue Augen", function (f) { return f.augenfarbe === "blau"; });
 P("augen-braun", "braune Augen", function (f) { return f.augenfarbe === "braun"; });
 P("augen-gruen", "grüne Augen", function (f) { return f.augenfarbe === "gruen"; });
 P("augen-grau", "graue Augen", function (f) { return f.augenfarbe === "grau"; });
 P("gesicht-oval", "ein ovales Gesicht", function (f) { return f.gesichtsform === "oval"; });
 P("gesicht-rund", "ein rundes Gesicht", function (f) { return f.gesichtsform === "rund"; });
 P("gesicht-eckig", "ein eckiges Gesicht", function (f) { return f.gesichtsform === "eckig"; });
 P("gesicht-herz", "ein herzförmiges Gesicht", function (f) { return f.gesichtsform === "herz"; });
 P("merkmal-sommersprossen", "Sommersprossen", function (f) { return f.merkmal === "sommersprossen"; });
 P("merkmal-pflaster", "ein Pflaster", function (f) { return f.merkmal === "pflaster"; });
 P("merkmal-schoenheitsfleck", "einen Schönheitsfleck", function (f) { return f.merkmal === "schönheitsfleck"; });
 // Kombinierte Fragen für die schwere Stufe: zwei Aussagen mit "und".
 var kombiniert = [];
 var nichtKombinieren = { "hut-keiner": true };
 for (var i = 0; i < einfach.length; i++) {
  for (var j = i + 1; j < einfach.length; j++) {
   var a = einfach[i], b = einfach[j];
   if (a.gruppe === b.gruppe) continue;
   if (nichtKombinieren[a.id] || nichtKombinieren[b.id]) continue;
   kombiniert.push({
    id: a.id + "+" + b.id, phrase: "", text: "Hat deine Person " + a.phrase + " und " + b.phrase + "?",
    bed: (function (x, y) { return function (f) { return x.bed(f) && y.bed(f); }; })(a, b),
    teile: 2
   });
  }
 }
 return { einfach: einfach, schwer: einfach.concat(kombiniert) };
})();

function botTrainiert(p, kandidaten) {
 var ja = 0;
 for (var i = 0; i < kandidaten.length; i++) {
  var f = FIGUR_NACH[kandidaten[i]];
  if (f && p.bed(f)) ja++;
 }
 return { ja: ja, nein: kandidaten.length - ja };
}

function botFrageWaehlen(stufe, kandidaten, gefragt) {
 var pool = stufe === "schwer" ? BOT_FRAGEN.schwer : BOT_FRAGEN.einfach;
 var offen = [];
 for (var i = 0; i < pool.length; i++) {
  var p = pool[i];
  if (gefragt[p.id]) continue;
  var s = botTrainiert(p, kandidaten);
  if (s.ja === 0 || s.nein === 0) continue;
  offen.push({ p: p, ja: s.ja, nein: s.nein });
 }
 if (!offen.length) return null;
 if (stufe === "leicht") return offen[zufall(offen.length)].p;
 var beste = -1, auswahl = [];
 for (var k = 0; k < offen.length; k++) {
  var o = offen[k], score;
  if (stufe === "schwer") {
   var n = o.ja + o.nein, pa = o.ja / n, pn = o.nein / n;
   score = -(pa * Math.log(pa) + pn * Math.log(pn));
   if (o.p.teile === 2) score += 0.015; // bei fast gleicher Trennung die genauere Frage
  } else {
   score = Math.min(o.ja, o.nein) + Math.max(o.ja, o.nein) / 1000;
  }
  if (score > beste + 1e-9) { beste = score; auswahl = [o.p]; }
  else if (Math.abs(score - beste) <= 1e-9) auswahl.push(o.p);
 }
 return auswahl[zufall(auswahl.length)];
}

/* ------------------------------------------------- Bot: Antwortverstehen */
function normText(s) {
 return String(s == null ? "" : s).toLowerCase()
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
  .replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function istVerneint(t, pos) {
 var vor = t.slice(Math.max(0, pos - 26), pos);
 return /(^|\s)(kein|keine|keinen|keiner|keines|keinem|ohne)(\s+[a-z0-9]+){0,1}\s*$/.test(vor);
}
function botAntwort(geheimId, frage) {
 var fig = FIGUR_NACH[geheimId];
 if (!fig) return "weiss_nicht";
 var t = normText(frage);
 if (!t) return "weiss_nicht";
 var treffer = []; // {wahr:boolean}

 function sammle(re, bed) {
  var r = new RegExp(re, "g"), m;
  while ((m = r.exec(t)) !== null) {
   var w = !!bed(fig, m[1] || "", m.index);
   if (istVerneint(t, m.index)) w = !w;
   treffer.push(w);
   if (r.lastIndex === m.index) r.lastIndex++;
  }
 }

 // Brille und Bart
 sammle("\\b(brille|brillen|brillentraeger|brillentraegerin)\\b", function (f) { return f.brille; });
 sammle("\\b(bart|barthaare|bartwuchs)\\b", function (f) { return f.bart; });

 // Besondere Merkmale
 sammle("\\bsommersprossen\\b", function (f) { return f.merkmal === "sommersprossen"; });
 sammle("\\bpflaster\\b", function (f) { return f.merkmal === "pflaster"; });
 sammle("\\bschoenheitsfleck(en)?\\b", function (f) { return f.merkmal === "schoenheitsfleck"; });

 // Frisur
 sammle("\\b(locken|lockig|lockige|lockiger|lockiges)\\b", function (f) { return f.frisur === "locken"; });
 sammle("\\bdutt\\b", function (f) { return f.frisur === "dutt"; });
 sammle("\\bzopf\\b", function (f) { return f.frisur === "zopf"; });
 var haarKontext = /\b(haar|haare|haaren|frisur|schnitt)\b/.test(t);
 if (haarKontext) {
  sammle("\\b(kurz|kurze|kurzer|kurzes|kurzen)\\b", function (f) { return f.frisur === "kurz"; });
  sammle("\\b(lang|lange|langer|langes|langen)\\b", function (f) { return f.frisur === "lang"; });
 }

 // Kopfbedeckung
 sammle("\\b(filzhut|hut|muetze|kappe|cap|kopfbedeckung)\\b", function (f, wort) {
  if (wort === "filzhut") return f.kopfbedeckung === "filzhut";
  if (wort === "muetze") return f.kopfbedeckung === "muetze";
  if (wort === "kappe" || wort === "cap") return f.kopfbedeckung === "kappe";
  return f.kopfbedeckung !== "keiner"; // hut / kopfbedeckung allgemein
 });

 // Gesichtsform
 sammle("\\b(oval|ovale|ovales|ovaler|ovalen)\\b", function (f) { return f.gesichtsform === "oval"; });
 sammle("\\b(rund|runde|rundes|runder|runden)\\b", function (f) {
  if (/\b(gesicht|form|kopf)\b/.test(t)) return f.gesichtsform === "rund";
  return null;
 });
 sammle("\\b(eckig|eckige|eckiges|eckiger|eckigen)\\b", function (f) {
  if (/\b(gesicht|form|kopf)\b/.test(t)) return f.gesichtsform === "eckig";
  return null;
 });
 sammle("\\b(herzfoermig|herzfoermige|herzfoermiges|herzfoermiger|herzfoermigen)\\b", function (f) { return f.gesichtsform === "herz"; });
 sammle("\\b(herz|herzgesicht)\\b", function (f) {
  if (/\b(gesicht|form)\b/.test(t)) return f.gesichtsform === "herz";
  return null;
 });

 // Farben: Haarfarbe oder Augenfarbe – je nach Zusammenhang.
 var farbRe = /\b(blond\w*|braun\w*|schwarz\w*|rot\w*|blau\w*|gruen\w*|grau\w*)\b/g;
 var m;
 while ((m = farbRe.exec(t)) !== null) {
  var wort = m[1];
  var stamm = wort.indexOf("blond") === 0 ? "blond" : wort.indexOf("braun") === 0 ? "braun" :
   wort.indexOf("schwarz") === 0 ? "schwarz" : wort.indexOf("rot") === 0 ? "rot" :
   wort.indexOf("blau") === 0 ? "blau" : wort.indexOf("gruen") === 0 ? "gruen" : "grau";
  var pos = m.index, umgebung = t.slice(Math.max(0, pos - 28), pos + 34);
  var dHair = /\b(haar|haare|haaren|frisur)\b/.test(umgebung);
  var dEye = /\b(augen|augenfarbe|augenpartie)\b/.test(umgebung);
  var ziel = "";
  if (dEye && !dHair) ziel = "augen";
  else if (dHair && !dEye) ziel = "haar";
  else if (dHair && dEye) {
   // Welches Nomen steht näher an der Farbe?
   var iA = t.indexOf("aug", Math.max(0, pos - 28));
   var iH = t.indexOf("haar", Math.max(0, pos - 28));
   var naeherA = iA >= 0 ? Math.abs(iA - pos) : 999;
   var naeherH = iH >= 0 ? Math.abs(iH - pos) : 999;
   ziel = naeherA < naeherH ? "augen" : "haar";
  } else {
   if (stamm === "blau" || stamm === "grau" || stamm === "gruen") ziel = "augen";
   else ziel = "haar";
  }
  var w = ziel === "augen" ? (fig.augenfarbe === stamm) : (fig.haarfarbe === stamm);
  if (istVerneint(t, pos)) w = !w;
  treffer.push(w);
 }
 // null-Bedingungen (Wort erkannt, aber Zusammenhang fehlt) zählen nicht.
 treffer = treffer.filter(function (w) { return w !== null && w !== undefined; });
 if (!treffer.length) return "weiss_nicht";
 var oder = /\boder\b/.test(t);
 var ergebnis;
 if (oder) { ergebnis = false; for (var i = 0; i < treffer.length; i++) if (treffer[i]) ergebnis = true; }
 else { ergebnis = true; for (var j = 0; j < treffer.length; j++) if (!treffer[j]) ergebnis = false; }
 return ergebnis ? "ja" : "nein";
}

/* ------------------------------------------------------------------ Timer */
function botTimerWeg() {
 if (S.bot.timer) { try { window.clearTimeout(S.bot.timer); } catch (e) {} S.bot.timer = 0; }
}
function sperreTimerWeg() {
 if (S.sperreTimer) { try { window.clearTimeout(S.sperreTimer); } catch (e) {} S.sperreTimer = 0; }
}
function alleTimerWeg() { botTimerWeg(); sperreTimerWeg(); }

function sendeSperreSetzen(art) {
 S.sendGesperrt = art;
 sperreTimerWeg();
 S.sperreTimer = window.setTimeout(function () {
  S.sperreTimer = 0; S.sendGesperrt = ""; zeichneAlles();
 }, 4000);
}
function sendeSperreFrei() {
 if (!S.sendGesperrt) return;
 S.sendGesperrt = ""; sperreTimerWeg();
}

/* -------------------------------------------------------- Rundenverwaltung */
function rundeZuruecksetzen() {
 botTimerWeg();
 S.verlauf = [];
 S.offeneFrage = null;
 S.ausgeschlossen = [[], []];
 S.tippModus = false; S.tippWahl = ""; S.dialog = "";
 S.siegerSitz = -1; S.grund = ""; S.note = "";
 S.tick = 0; S.pausiert = false;
 S.frageEntwurf = "";
 S.auswahlWahl = ""; S.auswahlFehler = "";
 S.bot.kandidaten = []; S.bot.gefragt = {}; S.bot.fragen = 0; S.bot.letztePredicate = null; S.bot.denkt = false;
 S.endGemeldet = false;
 S.sendGesperrt = ""; sperreTimerWeg();
 S.startbildschirm = false; S.ansicht = "spiel";
}
function starteBotRunde(menschGeheim) {
 var botGeheim = zufallsFigur([menschGeheim]);
 rundeZuruecksetzen();
 S.online = false; S.modus = "bot";
 S.runde = 1;
 S.spieler = [{ id: "", name: "Du" }, { id: "", name: "Bot" }];
 S.geheim = [menschGeheim, botGeheim];
 S.phase = "frage"; S.amZug = 0; S.aktiverSitz = 0;
 S.laeuft = true;
 S.bot.kandidaten = ALLE_IDS.filter(function (id) { return id !== botGeheim; });
 S.bot.denkt = false;
 zeichneAlles();
}
function starteLokalRunde(g0, g1) {
 rundeZuruecksetzen();
 S.online = false; S.modus = "lokal";
 S.runde = 1;
 S.geheim = [g0, g1];
 S.phase = "frage"; S.amZug = 0; S.aktiverSitz = 0;
 S.laeuft = true;
 zeichneAlles();
}
function starteSofortRunde(modus) {
 if (modus === "bot") {
  starteBotRunde(zufallsFigur(null));
  return;
 }
 var a = zufallsFigur(null);
 var b = zufallsFigur([a]);
 if (!S.spieler[0].name || S.spieler[0].name === "Du" || S.spieler[0].name === "Bot") S.spieler[0].name = "Spieler 1";
 if (!S.spieler[1].name || S.spieler[1].name === "Du" || S.spieler[1].name === "Bot") S.spieler[1].name = "Spieler 2";
 starteLokalRunde(a, b);
}

/* ------------------------------------------------------------- Start/Setup */
function starteAuswahl(modus) {
 alleTimerWeg();
 S.modus = modus;
 S.online = false; S.status = ""; S.ichId = ""; S.ichName = ""; S.hostId = ""; S.amZugId = "";
 S.standKey = ""; S.note = "";
 S.runde = 0; S.tick = 0; S.laeuft = false; S.pausiert = false;
 S.phase = ""; S.amZug = 0; S.aktiverSitz = 0;
 S.geheim = ["", ""];
 S.ausgeschlossen = [[], []];
 S.verlauf = []; S.offeneFrage = null; S.siegerSitz = -1; S.grund = "";
 S.tippModus = false; S.tippWahl = ""; S.dialog = ""; S.uebergabe = null;
 S.auswahlSitz = 0; S.auswahlWahl = ""; S.auswahlFehler = ""; S.frageEntwurf = "";
 S.bot.kandidaten = []; S.bot.gefragt = {}; S.bot.fragen = 0; S.bot.letztePredicate = null; S.bot.denkt = false;
 S.endGemeldet = false; S.sendGesperrt = ""; sperreTimerWeg();
 if (modus === "bot") S.spieler = [{ id: "", name: "Du" }, { id: "", name: "Bot" }];
 else {
  if (!S.spieler[0] || !S.spieler[0].name || S.spieler[0].name === "Du" || S.spieler[0].name === "Bot") S.spieler[0] = { id: "", name: "Spieler 1" };
  if (!S.spieler[1] || !S.spieler[1].name || S.spieler[1].name === "Du" || S.spieler[1].name === "Bot") S.spieler[1] = { id: "", name: "Spieler 2" };
 }
 S.ansicht = "auswahl"; S.startbildschirm = false;
 zeichneAlles();
}
function modusWaehlen(modus) {
 if (S.online || S.laeuft) return;
 if (modus === "online") {
  if (el.startOnline) {
   el.startOnline.textContent = "Online zu zweit läuft über den Connector: Öffne dort einen Raum, eröffne den Tisch „Wer ist es?“ und tritt bei – oder starte als Gastgeber mit „Los“.";
   el.startOnline.hidden = false;
  }
  return;
 }
 if (modus !== "bot" && modus !== "lokal") return;
 starteAuswahl(modus);
}
function waehleGeheim(id) {
 if (S.ansicht !== "auswahl" || S.online) return false;
 if (!FIGUR_NACH[id]) return false;
 S.auswahlWahl = S.auswahlWahl === id ? "" : id;
 S.auswahlFehler = "";
 zeichneAlles();
 if (S.auswahlWahl) Klang.spiele("bejeweled-select", 80);
 return true;
}
function zufallGeheim() {
 if (S.ansicht !== "auswahl" || S.online) return "";
 var ausser = (S.modus === "lokal" && S.auswahlSitz === 1 && S.geheim[0]) ? [S.geheim[0]] : null;
 S.auswahlWahl = zufallsFigur(ausser);
 S.auswahlFehler = "";
 zeichneAlles();
 if (S.auswahlWahl) Klang.spiele("bejeweled-select", 80);
 return S.auswahlWahl;
}
function auswahlBestaetigen() {
 if (S.ansicht !== "auswahl" || S.online) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (!FIGUR_NACH[S.auswahlWahl]) { S.auswahlFehler = "Bitte zuerst eine Figur wählen."; zeichneAlles(); return { ok: false, fehler: "aktion-nicht-erlaubt" }; }
 if (S.modus === "bot") {
  Klang.spiele("bejeweled-select", 80);
  starteBotRunde(S.auswahlWahl);
  return { ok: true };
 }
 if (S.modus === "lokal") {
  if (S.auswahlSitz === 0) {
   Klang.spiele("bejeweled-select", 80);
   S.geheim[0] = S.auswahlWahl;
   S.auswahlWahl = ""; S.auswahlFehler = "";
   var n1 = spielerName(1);
   zeichneAlles();
   zeigeUebergabe("Gerät weitergeben", "Spieler 2 ist dran", spielerName(0) + " hat eine Figur gewählt. Gib das Gerät an " + n1 + " weiter, damit " + n1 + " eine eigene geheime Figur wählen kann.", "Weiter an " + n1, function () {
    S.auswahlSitz = 1; S.geheim[1] = ""; S.auswahlWahl = ""; S.auswahlFehler = "";
    zeichneAlles();
   });
   return { ok: true };
  }
  if (S.auswahlWahl === S.geheim[0]) {
   S.auswahlFehler = "Diese Figur ist nicht verfügbar. Bitte wähle eine andere.";
   S.auswahlWahl = "";
   zeichneAlles();
   return { ok: false, fehler: "aktion-nicht-erlaubt" };
  }
  var g0 = S.geheim[0], g1 = S.auswahlWahl;
  Klang.spiele("bejeweled-select", 80);
  starteLokalRunde(g0, g1);
  zeigeUebergabe("Runde beginnt", spielerName(0) + " beginnt", "Beide Figuren sind gewählt. Gib das Gerät an " + spielerName(0) + ". Dort erscheint gleich das Brett.", spielerName(0) + " ist dran", function () {
   S.aktiverSitz = S.amZug;
   zeichneAlles();
  });
  return { ok: true };
 }
 return { ok: false, fehler: "aktion-nicht-erlaubt" };
}

/* -------------------------------------------------------------- Übergeben */
function zeigeUebergabe(marke, titel, text, knopf, danach) {
 S.uebergabe = { marke: marke, titel: titel, text: text, knopf: knopf, danach: danach };
 S.dialog = "";
 schleierAktualisieren();
}
function uebergabeBestaetigen() {
 if (!S.uebergabe) return false;
 var cb = S.uebergabe.danach;
 S.uebergabe = null;
 schleierAktualisieren();
 if (typeof cb === "function") { try { cb(); } catch (e) {} }
 return true;
}

/* -------------------------------------------------------- Fragen/Antworten */
function zeigeEndeEvent() {
 var sitz = ansichtSitz();
 ereignis("weristes:ende", { grund: S.siegerSitz === sitz ? "gewonnen" : "verloren", punkte: 0, level: 1, tick: S.tick });
}

function frageStellen(text) {
 if (S.ansicht !== "spiel" || S.online && S.status !== "active") return { ok: false, fehler: "aktion-nicht-erlaubt" };
 var sitz = ansichtSitz();
 if (!darfFragen(sitz)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 var frage = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
 if (!frage) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (frage.length > FRAGE_MAX) frage = frage.slice(0, FRAGE_MAX);

 if (S.online) {
  if (S.sendGesperrt) return { ok: false, fehler: "aktion-nicht-erlaubt" };
  Klang.spiele("denk-schieben", 80);
  S.frageEntwurf = "";
  if (el.frageFeld) el.frageFeld.value = "";
  S.tippModus = false; S.tippWahl = "";
  sendeSperreSetzen("frage");
  ereignis("weristes:frage", { frage: frage });
  zeichneAlles();
  return { ok: true, online: true };
 }

 Klang.spiele("denk-schieben", 80);
 S.frageEntwurf = "";
 if (el.frageFeld) el.frageFeld.value = "";
 S.tippModus = false; S.tippWahl = "";
 S.offeneFrage = { nr: S.verlauf.length + 1, vonSitz: sitz, vonName: spielerName(sitz), text: frage };
 S.phase = "antwort";
 S.tick++;
 if (S.modus === "bot") {
  S.bot.denkt = true;
  zeichneAlles();
  planeBotAntwort(700);
  return { ok: true };
 }
 // Lokal: Gerät an den Antwortenden weitergeben.
 var antwSitz = 1 - sitz;
 zeichneAlles();
 zeigeUebergabe("Frage beantworten", spielerName(antwSitz) + ", bitte antworten", spielerName(sitz) + " hat eine Frage gestellt. Gib das Gerät an " + spielerName(antwSitz) + " weiter. Die Frage erscheint dort.", "Weiter an " + spielerName(antwSitz), function () {
  S.aktiverSitz = antwSitz;
  zeichneAlles();
 });
 return { ok: true };
}

function antwortGeben(antwort) {
 if (S.ansicht !== "spiel") return { ok: false, fehler: "aktion-nicht-erlaubt" };
 antwort = String(antwort == null ? "" : antwort).trim().toLowerCase();
 if (!ANTWORTEN[antwort]) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 var sitz = ansichtSitz();
 if (!darfAntworten(sitz)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (S.online) {
  if (S.sendGesperrt) return { ok: false, fehler: "aktion-nicht-erlaubt" };
  Klang.spiele("denk-aufdecken", 80);
  sendeSperreSetzen("antwort");
  ereignis("weristes:antwort", { antwort: antwort });
  zeichneAlles();
  return { ok: true, online: true };
 }
 if (S.modus === "bot") {
  if (!S.offeneFrage || S.offeneFrage.vonSitz !== 1) return { ok: false, fehler: "aktion-nicht-erlaubt" };
  Klang.spiele("denk-aufdecken", 80);
  beendeFrage(1, antwort, S.bot.letztePredicate);
  return { ok: true };
 }
 if (!S.offeneFrage) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 Klang.spiele("denk-aufdecken", 80);
 beendeFrage(S.offeneFrage.vonSitz, antwort, null);
 return { ok: true };
}

function beendeFrage(vonSitz, antwort, pred) {
 if (!S.offeneFrage) return;
 var antwSitz = 1 - vonSitz;
 S.verlauf.push({
  nr: S.verlauf.length + 1, runde: S.runde, art: "frage",
  vonSitz: vonSitz, vonId: "", vonName: spielerName(vonSitz), frage: S.offeneFrage.text,
  antwort: antwort, antwortSitz: antwSitz, antwortName: spielerName(antwSitz)
 });
 S.offeneFrage = null;
 S.amZug = antwSitz;
 S.phase = "frage";
 S.tick++;
 S.tippModus = false; S.tippWahl = "";
 if (S.modus === "bot" && pred && ANTWORTEN[antwort]) {
  if (antwort !== "weiss_nicht") {
   var neu = S.bot.kandidaten.filter(function (id) {
    var f = FIGUR_NACH[id];
    if (!f) return false;
    return pred.bed(f) === (antwort === "ja");
   });
   if (neu.length) S.bot.kandidaten = neu;
  }
  S.bot.letztePredicate = null;
 }
 S.dialog = "";
 S.bot.denkt = false;
 zeichneAlles();
 if (S.modus === "bot" && S.amZug === 1 && S.phase === "frage") {
  S.bot.denkt = true;
  planeBotZug(800);
  zeichneAlles();
 } else if (S.modus === "bot") {
  zeichneAlles();
 }
}

/* --------------------------------------------------------------------- Bot */
function planeBotAntwort(ms) {
 if (S.modus !== "bot" || S.online) return;
 botTimerWeg();
 S.bot.timer = window.setTimeout(function () {
  S.bot.timer = 0;
  if (S.pausiert || S.ansicht !== "spiel" || S.online || S.modus !== "bot") return;
  if (S.phase !== "antwort" || !S.offeneFrage || S.offeneFrage.vonSitz !== 0) return;
  var antw = botAntwort(S.geheim[1], S.offeneFrage.text);
  S.bot.denkt = false;
  beendeFrage(0, antw, null);
 }, ms || 650);
}
function planeBotZug(ms) {
 if (S.modus !== "bot" || S.online) return;
 botTimerWeg();
 S.bot.timer = window.setTimeout(function () {
  S.bot.timer = 0;
  if (S.pausiert || S.ansicht !== "spiel" || S.online || S.modus !== "bot") return;
  if (S.phase !== "frage" || S.amZug !== 1) { S.bot.denkt = false; zeichneAlles(); return; }
  botZugAusfuehren();
 }, ms || 800);
}
function botEntscheidung() {
 var kands = S.bot.kandidaten.slice();
 if (!kands.length) kands = ALLE_IDS.filter(function (id) { return id !== S.geheim[1]; });
 var grenze = { leicht: 9, mittel: 7, schwer: 5 }[S.stufe] || 7;
 if (kands.length === 1) return { tipp: kands[0] };
 if (S.bot.fragen >= grenze) return { tipp: kands[zufall(kands.length)] };
 var p = botFrageWaehlen(S.stufe, kands, S.bot.gefragt);
 if (!p) return { tipp: kands[zufall(kands.length)] };
 return { frage: p };
}
function botZugAusfuehren() {
 if (S.modus !== "bot" || S.online || S.phase !== "frage" || S.amZug !== 1) return;
 var entscheidung = botEntscheidung();
 if (entscheidung.tipp) {
  S.bot.denkt = false;
  botTippAbgeben(entscheidung.tipp);
  return;
 }
 var p = entscheidung.frage;
 S.bot.gefragt[p.id] = true;
 S.bot.fragen++;
 S.bot.letztePredicate = p;
 S.bot.denkt = false;
 S.offeneFrage = { nr: S.verlauf.length + 1, vonSitz: 1, vonName: "Bot", text: p.text };
 S.phase = "antwort";
 S.amZug = 1;
 S.tick++;
 zeichneAlles();
}
function botTippAbgeben(figur) {
 if (!FIGUR_NACH[figur] || S.phase !== "frage" || S.amZug !== 1 || S.modus !== "bot" || S.online) return;
 var richtig = figur === S.geheim[0];
 S.tick++;
 S.verlauf.push({
  nr: S.verlauf.length + 1, runde: S.runde, art: "tipp",
  vonSitz: 1, vonId: "", vonName: "Bot", figur: figur,
  antwort: richtig ? "richtig" : "falsch", antwortSitz: -1
 });
 beendeRunde(richtig ? 1 : 0, richtig ? "richtig" : "falsch", 1);
}

/* -------------------------------------------------------- Tipp und Ende */
function tippBestaetigen(figur) {
 if (S.ansicht !== "spiel" || S.pausiert || endeAktiv()) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 var sitz = ansichtSitz();
 if (!darfFragen(sitz)) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (!FIGUR_NACH[figur]) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (figur === S.geheim[sitz]) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 if (S.ausgeschlossen[sitz].indexOf(figur) >= 0) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 S.tippModus = false; S.tippWahl = ""; S.dialog = "";
 if (S.online) {
  if (S.sendGesperrt) return { ok: false, fehler: "aktion-nicht-erlaubt" };
  sendeSperreSetzen("tipp");
  ereignis("weristes:tipp", { figur: figur, bestaetigt: true });
  zeichneAlles();
  return { ok: true, online: true };
 }
 var tipper = S.amZug;
 var richtig = figur === S.geheim[1 - tipper];
 S.tick++;
 S.verlauf.push({
  nr: S.verlauf.length + 1, runde: S.runde, art: "tipp",
  vonSitz: tipper, vonId: "", vonName: spielerName(tipper), figur: figur,
  antwort: richtig ? "richtig" : "falsch", antwortSitz: -1
 });
 beendeRunde(richtig ? tipper : 1 - tipper, richtig ? "richtig" : "falsch", tipper);
 return { ok: true };
}

function beendeRunde(siegerSitz, grund, tippSitz) {
 botTimerWeg();
 S.phase = "ende";
 S.laeuft = false;
 S.siegerSitz = siegerSitz;
 S.grund = grund;
 S.offeneFrage = null;
 S.amZug = -1;
 S.tippModus = false; S.tippWahl = ""; S.dialog = "";
 S.bot.denkt = false;
 S.endGemeldet = true;
 var ergebnisTon = (S.siegerSitz === 0 || S.siegerSitz === 1)
  ? (S.siegerSitz === ansichtSitz() ? "arcade-sieg" : "arcade-niederlage")
  : "arcade-ereignis";
 Klang.spiele(ergebnisTon, 200);
 zeichneAlles();
 zeigeEndeEvent();
}

/* ------------------------------------------------------- Online / Stand */
function resetOnlineFelder() {
 alleTimerWeg();
 S.status = "invited"; S.phase = ""; S.amZugId = ""; S.ichSitz = 0; S.hostId = ""; S.note = "";
 S.standKey = ""; S.sendGesperrt = "";
 S.spieler = [{ id: "", name: "Spieler 1" }, { id: "", name: "Wartet auf Mitspieler …" }];
 S.geheim = ["", ""]; S.ausgeschlossen = [[], []];
 S.verlauf = []; S.offeneFrage = null; S.siegerSitz = -1; S.grund = "";
 S.runde = 0; S.tick = 0; S.laeuft = false; S.pausiert = false;
 S.tippModus = false; S.tippWahl = ""; S.dialog = ""; S.uebergabe = null;
 S.auswahlWahl = ""; S.auswahlFehler = ""; S.frageEntwurf = "";
 S.endGemeldet = false;
}
function starteOnline(info) {
 alleTimerWeg();
 if (!S.online) {
  S.online = true;
  S.modus = "online";
  S.startbildschirm = false;
  resetOnlineFelder();
  S.ansicht = "warten";
 } else if (S.ansicht === "start") {
  S.ansicht = "warten";
 }
 if (istObjekt(info)) {
  if (typeof info.id === "string" && info.id) S.ichId = info.id;
  if (typeof info.name === "string" && info.name) S.ichName = info.name;
 }
 zeichneAlles();
 return { ok: true, gestartet: S.status === "active", online: true, status: S.status, name: S.ichName };
}

function verlaufBereinigen(liste) {
 var out = [];
 if (!Array.isArray(liste)) return out;
 for (var i = 0; i < liste.length && i < 300; i++) {
  var e = liste[i];
  if (!istObjekt(e)) continue;
  if (e.art !== "frage" && e.art !== "tipp") continue;
  var x = {
   nr: Number(e.nr) || (i + 1), runde: Number(e.runde) || 0, art: e.art,
   vonSitz: e.vonSitz === 1 ? 1 : 0, vonId: String(e.vonId || ""), vonName: String(e.vonName || ""),
   antwortSitz: e.antwortSitz === 1 ? 1 : (e.antwortSitz === 0 ? 0 : -1)
  };
  if (e.art === "frage") {
   x.frage = String(e.frage || ""); x.antwort = ANTWORTEN[e.antwort] ? e.antwort : "";
   x.antwortName = String(e.antwortName || "");
  } else {
   x.figur = FIGUR_NACH[e.figur] ? e.figur : ""; x.antwort = e.antwort === "richtig" ? "richtig" : "falsch";
   x.antwortName = "";
  }
  out.push(x);
 }
 return out;
}

function standUebernehmen(game) {
 var g = game;
 if (istObjekt(g)) {
  if (g.game !== undefined && g.spieler === undefined) g = g.game;
  else if (g.spiel !== undefined && g.spieler === undefined) g = g.spiel;
 }
 if (g !== null && g !== undefined && !istObjekt(g)) g = null;
 if (!S.online && !S.onlineRahmen && !(g && istObjekt(g) && typeof g.status === "string")) {
  // Ohne Online-Rahmen wird kein fremder Stand angenommen.
  return { ok: false, fehler: "nicht-online" };
 }
 if (g === null || g === undefined) {
  alleTimerWeg();
  S.online = true; S.modus = "online"; S.startbildschirm = false;
  if (S.uebergabe) S.uebergabe = null;
  resetOnlineFelder();
  S.ansicht = "warten";
  zeichneAlles();
  return { ok: true };
 }
 if (!S.online) {
  if (!S.onlineRahmen) return { ok: false, fehler: "nicht-online" };
  alleTimerWeg();
  S.online = true; S.modus = "online"; S.startbildschirm = false;
  resetOnlineFelder();
  S.ansicht = "warten";
 }

 var status = (g.status === "invited" || g.status === "active" || g.status === "finished") ? g.status : "invited";
 var runde = Number(g.runde) || 0;
 var phase = status === "finished" ? "ende" : (status === "active" && (g.phase === "frage" || g.phase === "antwort") ? g.phase : "");
 var amZugId = (status === "active" && typeof g.amZug === "string") ? g.amZug : "";
 var ichSitz = (g.sitz === 1) ? 1 : 0;
 var hostId = typeof g.hostId === "string" ? g.hostId : "";
 var note = typeof g.note === "string" ? g.note : "";
 var spieler = [{ id: "", name: "Spieler 1" }, { id: "", name: "Wartet auf Mitspieler …" }];
 if (Array.isArray(g.spieler)) {
  for (var i = 0; i < 2 && i < g.spieler.length; i++) {
   var p = g.spieler[i];
   if (istObjekt(p)) spieler[i] = { id: String(p.id || ""), name: String(p.name || ("Spieler " + (i + 1))) };
  }
 }
 var geheimEigen = (status === "active" || status === "finished") ? String(g.geheim || "") : "";
 if (geheimEigen && !FIGUR_NACH[geheimEigen]) geheimEigen = "";
 var gegnerGeheim = (status === "finished") ? String(g.gegnerGeheim || "") : "";
 if (gegnerGeheim && !FIGUR_NACH[gegnerGeheim]) gegnerGeheim = "";
 var offeneFrage = null;
 if (status === "active" && phase === "antwort" && istObjekt(g.offeneFrage) && typeof g.offeneFrage.text === "string") {
  offeneFrage = {
   nr: Number(g.offeneFrage.nr) || 0, vonSitz: g.offeneFrage.vonSitz === 1 ? 1 : 0,
   vonId: String(g.offeneFrage.vonId || ""), vonName: String(g.offeneFrage.vonName || ""), text: String(g.offeneFrage.text)
  };
 }
 var verlauf = verlaufBereinigen(g.verlauf);
 var siegerSitz = -1, siegerId = "";
 if (status === "finished") {
  siegerId = String(g.siegerId || "");
  siegerSitz = (g.siegerSitz === 0 || g.siegerSitz === 1) ? g.siegerSitz : -1;
  if (siegerSitz < 0 && siegerId) {
   if (spieler[0].id === siegerId) siegerSitz = 0;
   else if (spieler[1].id === siegerId) siegerSitz = 1;
  }
 }
 var grund = (status === "finished" && (g.grund === "richtig" || g.grund === "falsch")) ? g.grund : "";

 var key = JSON.stringify([status, runde, phase, amZugId, ichSitz, hostId, spieler, note, geheimEigen, gegnerGeheim, offeneFrage, verlauf, siegerSitz, grund]);
 if (key === S.standKey) return { ok: true, unveraendert: true };

 var altRunde = S.runde, altStatus = S.status;
 S.standKey = key;
 sendeSperreFrei();
 S.status = status; S.runde = runde; S.phase = phase; S.amZugId = amZugId; S.ichSitz = ichSitz;
 S.hostId = hostId; S.note = note; S.spieler = spieler;
 S.offeneFrage = offeneFrage; S.verlauf = verlauf;
 S.geheim[ichSitz] = geheimEigen;
 S.geheim[1 - ichSitz] = (status === "finished") ? gegnerGeheim : "";
 S.siegerSitz = siegerSitz; S.grund = grund;
 S.tippModus = false; S.tippWahl = ""; S.dialog = "";
 S.sendGesperrt = "";

 if (status === "invited") {
  S.ansicht = "warten"; S.phase = ""; S.laeuft = false; S.endGemeldet = false;
  S.uebergabe = null;
 } else if (status === "active") {
  S.ansicht = "spiel"; S.startbildschirm = false; S.laeuft = true; S.pausiert = false;
  S.dialog = "";
  if (runde !== altRunde || altStatus !== "active") {
   S.ausgeschlossen = [[], []];
   S.tick = 0; S.endGemeldet = false; S.frageEntwurf = "";
   if (el.frageFeld) el.frageFeld.value = "";
  }
  S.tick = verlauf.length + (offeneFrage ? 1 : 0);
 } else {
  S.ansicht = "spiel"; S.startbildschirm = false; S.phase = "ende"; S.laeuft = false; S.pausiert = false;
  S.tick = Math.max(S.tick, verlauf.length);
  if (!S.endGemeldet) {
   S.endGemeldet = true;
   var ergebnisOnline = S.siegerSitz === ichSitz ? "arcade-sieg"
    : (S.siegerSitz === 0 || S.siegerSitz === 1) ? "arcade-niederlage" : "arcade-ereignis";
   Klang.spiele(ergebnisOnline, 200);
   zeichneAlles();
   ereignis("weristes:ende", { grund: S.siegerSitz === ichSitz ? "gewonnen" : "verloren", punkte: 0, level: 1, tick: S.tick });
   return { ok: true };
  }
 }
 zeichneAlles();
 return { ok: true };
}

/* ------------------------------------------------------------------ Zeichnen */
function karteBauen(fig) {
 var btn = document.createElement("button");
 btn.type = "button";
 btn.className = "figur-karte";
 btn.setAttribute("data-id", fig.id);
 btn.setAttribute("aria-pressed", "false");
 btn.setAttribute("aria-label", fig.name + " – " + eigenschaftenText(fig));
 btn.title = fig.name + " – " + eigenschaftenText(fig);
 var bild = document.createElement("span");
 bild.className = "karte-bild";
 var img = document.createElement("img");
 img.src = bildPfad(fig.id);
 img.alt = "";
 img.width = FIGUREN_PAKET.groesse.breite;
 img.height = FIGUREN_PAKET.groesse.hoehe;
 img.loading = "lazy";
 img.decoding = "async";
 img.draggable = false;
 img.addEventListener("error", function () { bild.classList.add("bild-fehlt"); img.style.visibility = "hidden"; });
 bild.appendChild(img);
 var x = document.createElement("span"); x.className = "karte-x"; x.setAttribute("aria-hidden", "true"); x.textContent = "✕"; bild.appendChild(x);
 var marke = document.createElement("span"); marke.className = "karte-marke"; marke.textContent = "Deine Figur"; bild.appendChild(marke);
 var tipp = document.createElement("span"); tipp.className = "karte-tipp"; tipp.textContent = "Tipp"; bild.appendChild(tipp);
 var name = document.createElement("span"); name.className = "karte-name"; name.textContent = fig.name;
 btn.appendChild(bild); btn.appendChild(name);
 return btn;
}
function baueBoards() {
 if (!el.auswahlBoard || !el.spielBoard) return;
 var fragA = document.createDocumentFragment(), fragS = document.createDocumentFragment();
 for (var i = 0; i < FIGUREN.length; i++) {
  fragA.appendChild(karteBauen(FIGUREN[i]));
  fragS.appendChild(karteBauen(FIGUREN[i]));
 }
 el.auswahlBoard.appendChild(fragA);
 el.spielBoard.appendChild(fragS);
}

function bildElement(fig, klasse) {
 var box = document.createElement("span");
 box.className = klasse || "bild-box";
 var img = document.createElement("img");
 img.src = bildPfad(fig.id); img.alt = ""; img.width = FIGUREN_PAKET.groesse.breite; img.height = FIGUREN_PAKET.groesse.hoehe; img.draggable = false;
 img.addEventListener("error", function () { img.style.visibility = "hidden"; box.classList.add("bild-fehlt"); });
 box.appendChild(img);
 return box;
}

function aktualisiereBoard() {
 if (S.ansicht === "auswahl") {
  var karten = el.auswahlBoard.querySelectorAll(".figur-karte");
  for (var i = 0; i < karten.length; i++) {
   var k = karten[i], gewaehlt = k.getAttribute("data-id") === S.auswahlWahl;
   k.classList.toggle("gewaehlt", gewaehlt);
   k.classList.remove("ausgeschlossen", "eigene", "tipp-wahl");
   k.setAttribute("aria-pressed", gewaehlt ? "true" : "false");
  }
  return;
 }
 var sitz = ansichtSitz();
 var gid = S.geheim[sitz] || "";
 var aus = S.ausgeschlossen[sitz] || [];
 var tippbar = S.ansicht === "spiel" && S.tippModus && darfFragen(sitz) && !S.pausiert;
 var kartenS = el.spielBoard.querySelectorAll(".figur-karte");
 for (var j = 0; j < kartenS.length; j++) {
  var b = kartenS[j], id = b.getAttribute("data-id");
  var eigene = id === gid;
  var weg = !eigene && aus.indexOf(id) >= 0;
  var tip = !eigene && !weg && tippbar && S.tippWahl === id;
  b.classList.toggle("eigene", eigene);
  b.classList.toggle("ausgeschlossen", weg);
  b.classList.toggle("tipp-wahl", tip);
  b.classList.remove("gewaehlt");
  b.setAttribute("aria-pressed", (weg || tip) ? "true" : "false");
  if (eigene) b.setAttribute("aria-label", FIGUR_NACH[id].name + " – deine geheime Figur. " + eigenschaftenText(FIGUR_NACH[id]));
  else b.setAttribute("aria-label", FIGUR_NACH[id].name + " – " + eigenschaftenText(FIGUR_NACH[id]) + (weg ? " (ausgeschlossen)" : ""));
 }
}

function zeichneAuswahl() {
 var bot = S.modus === "bot";
 var sitz = S.auswahlSitz === 1 ? 1 : 0;
 el.auswahlMarke.textContent = bot ? "Gegen den Bot" : "Zwei Spieler am Gerät";
 el.auswahlTitel.textContent = bot ? "Wähle deine geheime Figur" : spielerName(sitz) + ", wähle deine geheime Figur";
 el.auswahlText.textContent = bot
  ? "Der Bot wählt heimlich eine andere Figur. Nach dem Start bleibt deine Wahl geheim und lässt sich nicht mehr ändern."
  : (sitz === 0 ? "Wähle deine Figur. Danach bekommt der zweite Spieler das Gerät und wählt ebenfalls – ohne deine Figur zu sehen." : "Wähle deine eigene Figur. Nach dem Start bleibt sie geheim und lässt sich nicht mehr ändern.");
 el.stufenBlock.hidden = !bot;
 var stufenKnoepfe = el.stufenWahl.querySelectorAll("[data-stufe]");
 for (var i = 0; i < stufenKnoepfe.length; i++) {
  var sb = stufenKnoepfe[i], aktiv = sb.getAttribute("data-stufe") === S.stufe;
  sb.classList.toggle("gewaehlt", aktiv);
  sb.setAttribute("aria-pressed", aktiv ? "true" : "false");
 }
 el.namenBlock.hidden = bot;
 if (el.nameSpieler1 && document.activeElement !== el.nameSpieler1) el.nameSpieler1.value = spielerName(0);
 if (el.nameSpieler2 && document.activeElement !== el.nameSpieler2) el.nameSpieler2.value = spielerName(1);
 var wahl = FIGUR_NACH[S.auswahlWahl];
 el.geheimBild.textContent = "";
 el.geheimBild.className = "mini-bild" + (wahl ? "" : " leer");
 if (wahl) el.geheimBild.appendChild(bildElement(wahl, "mini-bild-inner"));
 el.geheimName.textContent = wahl ? wahl.name : "Noch keine Figur gewählt";
 el.geheimEig.textContent = wahl ? eigenschaftenText(wahl) : "Tippe unten auf eine Karte oder wähle zufällig.";
 var hinweisStandard = bot
  ? "Tippe auf eine Figur. Deine Wahl bleibt geheim und kann nach dem Start nicht geändert werden."
  : "Nach der Bestätigung wird das Gerät weitergegeben. Die geheime Figur kann nach dem Start nicht geändert werden.";
 el.auswahlHinweis.textContent = S.auswahlFehler || hinweisStandard;
 el.auswahlHinweis.classList.toggle("fehler", !!S.auswahlFehler);
 el.btnAuswahlStart.disabled = !wahl;
 el.btnAuswahlStart.textContent = bot ? "Gegen den Bot spielen" : (sitz === 0 ? "Figur wählen und weitergeben" : "Figur wählen und Runde starten");
 el.btnAuswahlZurueck.textContent = sitz === 1 ? "‹ Andere Figur für Spieler 1" : "‹ Zum Startbildschirm";
 el.btnAuswahlZurueck.hidden = bot || sitz === 1;
}

function zeichneWarten() {
 var host = !!(S.ichId && S.hostId && S.ichId === S.hostId);
 var beide = !!(S.spieler[0].id && S.spieler[1] && S.spieler[1].id);
 if (!S.hostId) {
  el.warteTitel.textContent = "Verbinde …";
  el.warteText.textContent = "Warte auf den Tisch …";
 } else if (S.status === "invited") {
  el.warteTitel.textContent = "Warte auf Mitspieler …";
  if (host) {
   el.warteText.textContent = beide
    ? "Beide sitzen am Tisch. Starte oben im Connector mit „Los“."
    : "Du sitzt am Tisch. Sobald der zweite Spieler beitritt, starte oben im Connector mit „Los“.";
  } else {
   el.warteText.textContent = "Du sitzt am Tisch. Der Gastgeber startet die Partie, sobald beide Plätze belegt sind.";
  }
 } else {
  el.warteTitel.textContent = "Warte auf Mitspieler …";
  el.warteText.textContent = "Du sitzt am Tisch. Sobald der zweite Spieler beitritt, geht es los.";
 }
}

function zeichneGeheimChip() {
 if (!el.geheimChip) return;
 var sitz = ansichtSitz();
 var gid = S.geheim[sitz];
 var fig = FIGUR_NACH[gid];
 if (!fig) { el.geheimChip.hidden = true; el.geheimChip.textContent = ""; return; }
 el.geheimChip.hidden = false;
 el.geheimChip.textContent = "";
 el.geheimChip.appendChild(bildElement(fig, "geheim-bild"));
 var txt = document.createElement("span");
 txt.className = "geheim-text";
 var klein = document.createElement("span"); klein.className = "geheim-klein"; klein.textContent = "Deine geheime Figur";
 var gross = document.createElement("strong"); gross.className = "geheim-name"; gross.textContent = fig.name;
 txt.appendChild(klein); txt.appendChild(gross);
 el.geheimChip.appendChild(txt);
}

function zeichneRollen() {
 el.rollenChips.textContent = "";
 var zugSitz = anzeigeAmZugSitz();
 var sitzA = ansichtSitz();
 for (var i = 0; i < 2; i++) {
  var chip = document.createElement("span");
  chip.className = "rolle" + (i === sitzA ? " ich" : "") + (i === zugSitz && !endeAktiv() ? " dran" : "");
  var name = document.createElement("span"); name.className = "r-name";
  name.textContent = spielerName(i) + (i === sitzA ? " (Du)" : "");
  chip.appendChild(name);
  if (i === zugSitz && !endeAktiv()) {
   var w = document.createElement("span"); w.className = "r-wert"; w.textContent = "am Zug";
   chip.appendChild(w);
  }
  el.rollenChips.appendChild(chip);
 }
}

function zugTextBestimmen() {
 var sitz = ansichtSitz();
 if (S.pausiert) return "Pausiert – das Spiel steht still.";
 if (S.online) {
  if (S.status !== "active") return "";
  var gs = 1 - sitz;
  if (S.phase === "frage") {
   if (S.amZugId === S.ichId) { return S.tippModus ? "Tipp-Modus: Tippe auf eine Figur auf dem Brett." : "Du bist am Zug: Stelle eine Frage oder gib einen Tipp ab."; }
   return spielerName(gs) + " ist am Zug. Du kannst solange Figuren ausschließen.";
  }
  if (S.phase === "antwort") {
   if (S.amZugId === S.ichId) return "Deine Frage ist unterwegs: Warte auf die Antwort von " + spielerName(gs) + ".";
   return "Beantworte die Frage von " + spielerName(gs) + " mit JA, NEIN oder WEISS NICHT.";
  }
  return "";
 }
 if (S.modus === "bot") {
  if (S.phase === "frage") {
   if (S.amZug === 0) return S.tippModus ? "Tipp-Modus: Tippe auf eine Figur auf dem Brett." : "Du bist am Zug: Stelle eine Frage oder gib einen Tipp ab.";
   return "Der Bot ist am Zug …";
  }
  if (S.phase === "antwort") {
   if (S.offeneFrage && S.offeneFrage.vonSitz === 0) return "Der Bot überlegt und beantwortet deine Frage …";
   return "Beantworte die Frage des Bots mit JA, NEIN oder WEISS NICHT.";
  }
  return "";
 }
 if (S.phase === "frage") {
  if (S.tippModus) return "Tipp-Modus: Tippe auf eine Figur auf dem Brett.";
  return spielerName(sitz) + " ist am Zug: Stelle eine Frage oder gib einen Tipp ab.";
 }
 if (S.phase === "antwort" && S.offeneFrage) return "Beantworte die Frage von " + spielerName(S.offeneFrage.vonSitz) + ".";
 return "";
}

function antwortKlasse(a) {
 if (a === "ja" || a === "richtig") return "ja";
 if (a === "nein" || a === "falsch") return "nein";
 return "weiss";
}

function eintragBauen(e) {
 var box = document.createElement("div");
 box.className = "verlauf-eintrag " + (e.art === "tipp" ? "ist-tipp" : "ist-frage");
 if (e.art === "tipp") {
  box.classList.add(e.antwort === "richtig" ? "tipp-richtig" : "tipp-falsch");
  var kopfT = document.createElement("div"); kopfT.className = "v-kopf";
  var vonT = document.createElement("span"); vonT.className = "v-name sitz-" + (e.vonSitz === 0 ? "a" : "b");
  vonT.textContent = e.vonName || spielerName(e.vonSitz);
  var txtT = document.createElement("span"); txtT.className = "v-text";
  var fT = FIGUR_NACH[e.figur];
  txtT.textContent = " tippt auf " + (fT ? fT.name : e.figur);
  var bT = document.createElement("span"); bT.className = "antwort-badge " + antwortKlasse(e.antwort);
  bT.textContent = ANTWORT_TEXT[e.antwort] || "";
  kopfT.appendChild(vonT); kopfT.appendChild(txtT); kopfT.appendChild(bT);
  box.appendChild(kopfT);
  return box;
 }
 var kopf = document.createElement("div"); kopf.className = "v-kopf";
 var von = document.createElement("span"); von.className = "v-name sitz-" + (e.vonSitz === 0 ? "a" : "b");
 von.textContent = e.vonName || spielerName(e.vonSitz);
 var txt = document.createElement("span"); txt.className = "v-text"; txt.textContent = " fragt";
 kopf.appendChild(von); kopf.appendChild(txt);
 box.appendChild(kopf);
 var frage = document.createElement("div"); frage.className = "v-frage"; frage.textContent = "„" + (e.frage || "") + "“";
 box.appendChild(frage);
 var ant = document.createElement("div"); ant.className = "v-antwort";
 var wer = document.createElement("span"); wer.className = "v-name sitz-" + (e.antwortSitz === 0 ? "a" : "b");
 wer.textContent = e.antwortName || spielerName(e.antwortSitz);
 var sagt = document.createElement("span"); sagt.className = "v-text"; sagt.textContent = " antwortet";
 var b = document.createElement("span"); b.className = "antwort-badge " + antwortKlasse(e.antwort); b.textContent = ANTWORT_TEXT[e.antwort] || "";
 ant.appendChild(wer); ant.appendChild(sagt); ant.appendChild(b);
 box.appendChild(ant);
 return box;
}

function zeichneChat() {
 var ziel = el.chatVerlauf;
 if (!ziel) return;
 ziel.textContent = "";
 for (var i = 0; i < S.verlauf.length; i++) ziel.appendChild(eintragBauen(S.verlauf[i]));
 if (S.offeneFrage && !endeAktiv() && (S.phase === "antwort" || S.online && S.status === "active" && S.phase === "antwort")) {
  var sitz = ansichtSitz();
  var vonSitz = S.offeneFrage.vonSitz;
  var box = document.createElement("div");
  box.className = "verlauf-eintrag ist-frage ist-offen";
  var kopf = document.createElement("div"); kopf.className = "v-kopf";
  var von = document.createElement("span"); von.className = "v-name sitz-" + (vonSitz === 0 ? "a" : "b");
  von.textContent = S.offeneFrage.vonName || spielerName(vonSitz);
  var txt = document.createElement("span"); txt.className = "v-text"; txt.textContent = " fragt";
  kopf.appendChild(von); kopf.appendChild(txt);
  box.appendChild(kopf);
  var frage = document.createElement("div"); frage.className = "v-frage"; frage.textContent = "„" + S.offeneFrage.text + "“";
  box.appendChild(frage);
  var status = document.createElement("div"); status.className = "v-offen";
  if (darfAntworten(sitz)) status.textContent = "Du antwortest unten mit JA, NEIN oder WEISS NICHT.";
  else status.textContent = "Wartet auf Antwort von " + spielerName(1 - vonSitz) + " …";
  box.appendChild(status);
  ziel.appendChild(box);
 }
 if (!ziel.children.length) {
  var leer = document.createElement("p"); leer.className = "chat-leer";
  leer.textContent = "Noch keine Fragen. Stelle die erste Frage oder gib einen Tipp ab.";
  ziel.appendChild(leer);
 }
 try { ziel.scrollTop = ziel.scrollHeight; } catch (e) {}
}

function zeichneFrageBereich() {
 var sitz = ansichtSitz();
 var aktiv = S.ansicht === "spiel" && !endeAktiv();
 // Antwortbox: große drei Knöpfe für den Gefragten.
 var mussAntworten = aktiv && darfAntworten(sitz);
 el.offeneFrage.hidden = !mussAntworten;
 if (mussAntworten) {
  el.offeneFrageVon.textContent = "Frage von " + (S.offeneFrage.vonName || spielerName(S.offeneFrage.vonSitz));
  el.offeneFrageText.textContent = "„" + S.offeneFrage.text + "“";
  var knoepfe = el.antwortKnoepfe.querySelectorAll("[data-antwort]");
  for (var i = 0; i < knoepfe.length; i++) knoepfe[i].disabled = !!S.sendGesperrt || S.pausiert;
 }
 // Frageeingabe: nur am eigenen Zug.
 var darf = aktiv && darfFragen(sitz) && !S.pausiert;
 el.frageEingabe.hidden = !darf;
 if (darf) {
  if (el.frageFeld.value !== S.frageEntwurf) el.frageFeld.value = S.frageEntwurf;
  el.frageFeld.disabled = !!S.sendGesperrt;
  el.btnFrage.disabled = !!S.sendGesperrt || S.frageEntwurf.trim().length === 0;
  var tippMoeglich = darfFragen(sitz) && !S.pausiert && !S.sendGesperrt;
  el.btnTippModus.disabled = !tippMoeglich;
  el.btnTippModus.textContent = S.tippModus ? "Tipp-Modus beenden" : "Tipp abgeben …";
  el.btnTippModus.setAttribute("aria-pressed", S.tippModus ? "true" : "false");
 } else {
  el.btnTippModus.disabled = true;
 }
 // Wartehinweis
 var wartenZeigen = false, wartenText = "";
 if (aktiv) {
  if (S.pausiert) { wartenZeigen = true; wartenText = "Pausiert – das Spiel steht still."; }
  else if (S.online) {
   if (S.status === "active" && S.phase === "antwort" && S.amZugId === S.ichId) {
    wartenZeigen = true; wartenText = "Warte auf Antwort von " + spielerName(1 - sitz) + " …";
   } else if (S.status === "active" && S.phase === "frage" && S.amZugId !== S.ichId) {
    wartenZeigen = true; wartenText = spielerName(1 - sitz) + " ist am Zug. Du kannst solange Figuren ausschließen.";
   } else if (S.status === "active" && (S.phase === "frage" || S.phase === "antwort") && !darf && !mussAntworten) {
    wartenZeigen = true; wartenText = "Warte auf den anderen Spieler …";
   }
  } else if (S.modus === "bot") {
   if (S.phase === "antwort" && S.offeneFrage && S.offeneFrage.vonSitz === 0) { wartenZeigen = true; wartenText = "Der Bot überlegt und antwortet …"; }
   else if (S.phase === "frage" && S.amZug === 1) { wartenZeigen = true; wartenText = "Der Bot ist am Zug …"; }
   else if (S.phase === "antwort" && S.offeneFrage && S.offeneFrage.vonSitz === 1 && !mussAntworten) { wartenZeigen = true; wartenText = "Warte auf Antwort …"; }
  } else {
   if (S.phase === "antwort" && !mussAntworten) { wartenZeigen = true; wartenText = "Warte auf Antwort …"; }
  }
 }
 el.antwortWarten.hidden = !wartenZeigen;
 el.antwortWarten.textContent = wartenText;
}

function zeichneTippLeiste() {
 var sitz = ansichtSitz();
 if (S.tippModus && !(darfFragen(sitz) && !S.pausiert && !endeAktiv())) { S.tippModus = false; S.tippWahl = ""; }
 var zeigen = S.ansicht === "spiel" && S.tippModus && darfFragen(sitz) && !S.pausiert && !endeAktiv();
 el.tippLeiste.hidden = !zeigen;
 if (!zeigen) return;
 var f = FIGUR_NACH[S.tippWahl];
 el.tippText.textContent = f
  ? "Ausgewählt: " + f.name + ". Als Tipp bestätigen?"
  : "Tipp-Modus: Tippe auf die Figur, die du für die geheime Figur des anderen hältst.";
 el.btnTippBestaetigen.disabled = !f || !!S.sendGesperrt;
}

function zeichneSpiel() {
 zeichneGeheimChip();
 var sitz = ansichtSitz();
 var aus = S.ausgeschlossen[sitz] || [];
 var uebrig = FIGUREN.length - 1 - aus.length;
 if (uebrig < 0) uebrig = 0;
 el.boardInfo.textContent = uebrig + " von " + (FIGUREN.length - 1) + " möglichen Figuren übrig";
 zeichneRollen();
 el.zugText.textContent = zugTextBestimmen();
 zeichneChat();
 zeichneFrageBereich();
 zeichneTippLeiste();
 aktualisiereBoard();
 if (el.knopfPause) {
  var pZeigen = !S.online && S.laeuft && S.phase !== "ende";
  el.knopfPause.hidden = !pZeigen;
  el.knopfPause.textContent = S.pausiert ? "Weiter" : "Pause";
  el.knopfPause.setAttribute("aria-pressed", S.pausiert ? "true" : "false");
 }
}

function zeichneEndeDialog() {
 var sitz = ansichtSitz();
 var sieger = S.siegerSitz;
 var titel = "";
 if (S.online) titel = sieger === sitz ? "Du hast gewonnen!" : (spielerName(sieger) || "Jemand") + " gewinnt.";
 else if (S.modus === "bot") titel = sieger === 0 ? "Du hast gewonnen!" : "Der Bot gewinnt.";
 else titel = (spielerName(sieger) || "Jemand") + " gewinnt!";
 el.endeTitel.textContent = titel;
 var letzter = S.verlauf.length ? S.verlauf[S.verlauf.length - 1] : null;
 if (letzter && letzter.art === "tipp") {
  var tf = FIGUR_NACH[letzter.figur];
  var nameFig = tf ? tf.name : letzter.figur;
  if (letzter.antwort === "richtig") el.endeGrund.textContent = "Richtiger Tipp von " + (letzter.vonName || spielerName(letzter.vonSitz)) + " auf " + nameFig + " – sofort gewonnen.";
  else el.endeGrund.textContent = "Falscher Tipp von " + (letzter.vonName || spielerName(letzter.vonSitz)) + " auf " + nameFig + " – wer falsch tippt, verliert sofort.";
 } else {
  el.endeGrund.textContent = S.grund === "richtig" ? "Richtiger Tipp – sofort gewonnen." : "Falscher Tipp – sofort verloren.";
 }
 el.endeFiguren.textContent = "";
 for (var i = 0; i < 2; i++) {
  var f = FIGUR_NACH[S.geheim[i]];
  if (!f) continue;
  var karte = document.createElement("div");
  karte.className = "ende-karte" + (i === sieger ? " sieger" : "");
  karte.appendChild(bildElement(f, "ende-bild"));
  var lab = document.createElement("span"); lab.className = "ende-rolle";
  if (S.online) lab.textContent = i === sitz ? "Deine Figur" : "Figur von " + spielerName(i);
  else if (S.modus === "bot") lab.textContent = i === 0 ? "Deine Figur" : "Figur des Bots";
  else lab.textContent = "Figur von " + spielerName(i);
  var nm = document.createElement("strong"); nm.className = "ende-name"; nm.textContent = f.name;
  var eig = document.createElement("span"); eig.className = "ende-eig"; eig.textContent = eigenschaftenText(f);
  karte.appendChild(lab); karte.appendChild(nm); karte.appendChild(eig);
  el.endeFiguren.appendChild(karte);
 }
 el.btnNeueRunde.textContent = S.online ? "Neue Runde" : "Neue Runde";
 el.btnNeueRunde.disabled = S.online && S.sendGesperrt === "neu";
 el.btnEndeStart.hidden = S.online;
}

function schleierAktualisieren() {
 if (!el.uebergabeSchleier) return;
 var ue = !!S.uebergabe;
 el.uebergabeSchleier.hidden = !ue;
 if (ue) {
  el.uebergabeMarke.textContent = S.uebergabe.marke || "";
  el.uebergabeTitel.textContent = S.uebergabe.titel || "";
  el.uebergabeText.textContent = S.uebergabe.text || "";
  el.btnUebergabe.textContent = S.uebergabe.knopf || "Weiter";
 }
 if (!ue) {
  var zeigeTipp = S.dialog === "tipp" && !!FIGUR_NACH[S.tippWahl];
  el.tippDialog.hidden = !zeigeTipp;
  if (zeigeTipp) {
   var f = FIGUR_NACH[S.tippWahl];
   el.tippDialogTitel.textContent = "„" + f.name + "“ als Tipp abgeben?";
   el.tippDialogBild.textContent = "";
   el.tippDialogBild.appendChild(bildElement(f, "bild-box"));
   var gegnerSitz = 1 - ansichtSitz();
   var gegnerName = (S.modus === "bot" && !S.online) ? "des Bots" : "von " + spielerName(gegnerSitz);
   el.tippDialogText.textContent = "Du behauptest: " + f.name + " ist die geheime Figur " + gegnerName + ".";
   el.btnTippJa.disabled = !!S.sendGesperrt || S.pausiert;
  }
 }
 var ende = endeAktiv() && !ue && S.dialog !== "tipp";
 el.endeDialog.hidden = !ende;
 if (ende) zeichneEndeDialog();
}

function zeichneAlles() {
 if (S.uebergabe) { /* Schleier bleibt oben */ }
 var onlineWarten = S.online && (S.ansicht === "warten" || S.status === "invited" || S.ansicht === "start");
 var ansicht = S.online ? (onlineWarten ? "warten" : "spiel") : S.ansicht;
 if (!S.online && ansicht !== "start" && ansicht !== "auswahl" && ansicht !== "spiel") ansicht = "start";
 el.start.hidden = ansicht !== "start";
 el.auswahl.hidden = ansicht !== "auswahl";
 el.warten.hidden = ansicht !== "warten";
 el.spielScreen.hidden = ansicht !== "spiel";
 document.body.dataset.ansicht = ansicht;
 if (el.btnMenue) el.btnMenue.hidden = S.online || ansicht === "start" || ansicht === "warten";
 if (el.modusChip) {
  var chip = "";
  if (ansicht === "spiel" || ansicht === "auswahl") {
   if (S.online) chip = "Online";
   else if (S.modus === "bot") chip = "Bot · " + STUFEN_TEXT[S.stufe];
   else if (S.modus === "lokal") chip = "Zwei Spieler";
  }
  el.modusChip.textContent = chip; el.modusChip.hidden = !chip;
 }
 if (el.knopfPause) {
  var pZeigen = ansicht === "spiel" && !S.online && S.laeuft && S.phase !== "ende";
  el.knopfPause.hidden = !pZeigen;
  el.knopfPause.textContent = S.pausiert ? "Weiter" : "Pause";
  el.knopfPause.setAttribute("aria-pressed", S.pausiert ? "true" : "false");
 }
 stilWahlZeigen();
 if (ansicht === "start") {
  if (el.startOnline && S.online) el.startOnline.hidden = true;
 } else if (ansicht === "auswahl") {
  zeichneAuswahl();
 } else if (ansicht === "warten") {
  zeichneWarten();
 } else if (ansicht === "spiel") {
  zeichneSpiel();
 }
 schleierAktualisieren();
}

/* ------------------------------------------------------------ Öffentliche API */
function starteOhneModus() {
 if (S.online) return { ok: true, gestartet: S.status === "active", online: true, status: S.status };
 if (S.laeuft) return { ok: false, fehler: "spiel-laeuft" };
 return { ok: true, gestartet: false, online: false, startbildschirm: true, ansicht: S.ansicht };
}

function start(optionen) {
 if (optionen !== undefined && optionen !== null && !istObjekt(optionen)) return { ok: false, fehler: "konfiguration-muss-objekt-sein" };
 var o = optionen || {};
 var erlaubt = ["stil", "online", "modus", "stufe"];
 var schluessel = Object.keys(o);
 for (var i = 0; i < schluessel.length; i++) {
  if (erlaubt.indexOf(schluessel[i]) < 0) return { ok: false, fehler: "unbekanntes-feld", feld: schluessel[i] };
 }
 if (hat(o, "stil") && o.stil !== undefined && o.stil !== null) {
  if (typeof o.stil !== "string") return { ok: false, fehler: "unbekannter-stil" };
  if (!stilWert(o.stil)) return { ok: false, fehler: "unbekannter-stil" };
 }
 if (hat(o, "modus") && o.modus !== undefined && o.modus !== null) {
  if (typeof o.modus !== "string" || (o.modus !== "bot" && o.modus !== "lokal")) return { ok: false, fehler: "unbekannter-modus" };
 }
 if (hat(o, "stufe") && o.stufe !== undefined && o.stufe !== null) {
  if (typeof o.stufe !== "string") return { ok: false, fehler: "stufe-muss-text-sein" };
  if (STUFEN.indexOf(o.stufe) < 0) return { ok: false, fehler: "unbekannte-stufe" };
 }
 if (schluessel.length === 1 && schluessel[0] === "stil") {
  S.stilVorgabe = true;
  stilSetzen(o.stil);
  if (el.btnMenue) { /* Ansicht bleibt */ }
  zeichneAlles();
  return { ok: true, gestartet: false, stil: S.stil, online: S.online };
 }
 if (hat(o, "stil") && o.stil !== undefined && o.stil !== null) {
  S.stilVorgabe = true; stilSetzen(o.stil);
 }
 if (istObjekt(o.online)) return starteOnline(o.online);
 if (S.online) {
  zeichneAlles();
  return { ok: true, gestartet: S.status === "active", online: true, status: S.status };
 }
 if (S.laeuft) return { ok: false, fehler: "spiel-laeuft" };
 if (hat(o, "modus") && o.modus !== undefined && o.modus !== null) S.modus = o.modus;
 if (hat(o, "stufe") && o.stufe !== undefined && o.stufe !== null) S.stufe = o.stufe;
 if (!schluessel.length) return starteOhneModus();
 if (!S.modus || S.modus === "online") S.modus = "bot";
 if (!hat(o, "modus") && S.ansicht === "start" && !hat(o, "stufe")) return starteOhneModus();
 starteSofortRunde(S.modus);
 return { ok: true, gestartet: true, modus: S.modus, stufe: S.modus === "bot" ? S.stufe : "", runde: S.runde, stil: S.stil, online: false };
}

var AKTIONEN = {
 stand: true, modus: true, stufe: true, geheim: true, zufall: true, "auswahl-start": true,
 frage: true, antwort: true, tipp: true, neu: true, pause: true, weiter: true, resume: true,
 uebergabe: true, menue: true, "zum-start": true, start: true
};

function neueRundeAktion() {
 if (S.online) {
  if (S.status !== "finished") return { ok: false, fehler: "aktion-nicht-erlaubt" };
  if (S.sendGesperrt) return { ok: false, fehler: "aktion-nicht-erlaubt" };
  Klang.spiele("minensuche-neustart", 200);
  sendeSperreSetzen("neu");
  ereignis("weristes:neu", {});
  zeichneAlles();
  return { ok: true, online: true };
 }
 if (!endeAktiv()) return { ok: false, fehler: "aktion-nicht-erlaubt" };
 Klang.spiele("minensuche-neustart", 200);
 var modus = S.modus === "lokal" ? "lokal" : "bot";
 starteAuswahl(modus);
 return { ok: true };
}

function pauseAktion() {
 if (S.online || !S.laeuft || S.phase === "ende") return { ok: false, fehler: "spiel-laeuft-nicht" };
 if (S.pausiert) return { ok: true, pausiert: true };
 S.pausiert = true;
 botTimerWeg();
 zeichneAlles();
 ereignis("weristes:pausiert", { tick: S.tick });
 return { ok: true, pausiert: true };
}
function resumeAktion() {
 if (S.online || !S.laeuft || S.phase === "ende") return { ok: false, fehler: "spiel-laeuft-nicht" };
 if (!S.pausiert) return { ok: true, pausiert: false };
 S.pausiert = false;
 if (S.modus === "bot") {
  if (S.phase === "antwort" && S.offeneFrage && S.offeneFrage.vonSitz === 0) { S.bot.denkt = true; planeBotAntwort(500); }
  else if (S.phase === "frage" && S.amZug === 1) { S.bot.denkt = true; planeBotZug(500); }
 }
 zeichneAlles();
 ereignis("weristes:weiter", { tick: S.tick });
 return { ok: true, pausiert: false };
}

function zumStart() {
 if (S.online) return { ok: true, ignoriert: true };
 alleTimerWeg();
 S.online = false; S.status = ""; S.ichId = ""; S.ichName = ""; S.hostId = ""; S.amZugId = ""; S.standKey = "";
 S.modus = ""; S.ansicht = "start"; S.startbildschirm = true;
 S.phase = ""; S.runde = 0; S.tick = 0; S.laeuft = false; S.pausiert = false;
 S.geheim = ["", ""]; S.ausgeschlossen = [[], []];
 S.verlauf = []; S.offeneFrage = null; S.siegerSitz = -1; S.grund = ""; S.note = "";
 S.tippModus = false; S.tippWahl = ""; S.dialog = ""; S.uebergabe = null;
 S.auswahlSitz = 0; S.auswahlWahl = ""; S.auswahlFehler = ""; S.frageEntwurf = "";
 S.bot.kandidaten = []; S.bot.gefragt = {}; S.bot.fragen = 0; S.bot.letztePredicate = null; S.bot.denkt = false;
 S.endGemeldet = false; S.sendGesperrt = ""; sperreTimerWeg();
 S.spieler = [{ id: "", name: "Spieler 1" }, { id: "", name: "Spieler 2" }];
 zeichneAlles();
 return { ok: true };
}

function aktion(name, daten) {
 if (typeof name !== "string" || !hat(AKTIONEN, name)) return { ok: false, fehler: "unbekannte-aktion" };
 if (daten !== undefined && daten !== null && !istObjekt(daten)) return { ok: false, fehler: "daten-muessen-objekt-sein" };
 var d = daten || {};
 switch (name) {
  case "stand": {
   var roh = (daten === null || daten === undefined) ? null : (d.game !== undefined ? d.game : (d.spiel !== undefined ? d.spiel : d));
   return standUebernehmen(roh);
  }
  case "modus": {
   if (S.online) return { ok: false, fehler: "aktion-nicht-erlaubt" };
   if (S.laeuft) return { ok: false, fehler: "aktion-nicht-erlaubt" };
   if (d.modus !== "bot" && d.modus !== "lokal") return { ok: false, fehler: "unbekannter-modus" };
   starteAuswahl(d.modus);
   return { ok: true, modus: S.modus, ansicht: S.ansicht };
  }
  case "stufe": {
   if (typeof d.stufe !== "string") return { ok: false, fehler: "stufe-muss-text-sein" };
   if (STUFEN.indexOf(d.stufe) < 0) return { ok: false, fehler: "unbekannte-stufe" };
   if (S.online || S.laeuft) return { ok: false, fehler: "aktion-nicht-erlaubt" };
   S.stufe = d.stufe;
   zeichneAlles();
   return { ok: true, stufe: S.stufe };
  }
  case "geheim": {
   if (S.online || S.ansicht !== "auswahl") return { ok: false, fehler: "aktion-nicht-erlaubt" };
   if (typeof d.figur !== "string" || !FIGUR_NACH[d.figur]) return { ok: false, fehler: "unbekannte-figur" };
   if (S.auswahlWahl === d.figur) return { ok: true, figur: d.figur };
   waehleGeheim(d.figur);
   return { ok: true, figur: S.auswahlWahl };
  }
  case "zufall": {
   if (S.online || S.ansicht !== "auswahl") return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return { ok: true, figur: zufallGeheim() };
  }
  case "auswahl-start": {
   if (S.online || S.ansicht !== "auswahl") return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return auswahlBestaetigen();
  }
  case "frage": {
   if (typeof d.frage !== "string") return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return frageStellen(d.frage);
  }
  case "antwort": {
   if (typeof d.antwort !== "string") return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return antwortGeben(d.antwort);
  }
  case "tipp": {
   if (typeof d.figur !== "string" || d.bestaetigt !== true) return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return tippBestaetigen(d.figur);
  }
  case "neu":
   return neueRundeAktion();
  case "pause":
   return pauseAktion();
  case "weiter":
  case "resume":
   return resumeAktion();
  case "uebergabe": {
   if (!uebergabeBestaetigen()) return { ok: false, fehler: "aktion-nicht-erlaubt" };
   return { ok: true };
  }
  case "menue":
  case "zum-start":
   return zumStart();
  case "start":
   return start({});
  default:
   return { ok: false, fehler: "unbekannte-aktion" };
 }
}

function einstellungen() {
 return {
  version: VERSION, stil: S.stil, stile: ["klassisch", "maedchen", "buben"], stilWahl: !S.stilVorgabe,
  modi: MODI.slice(), modus: S.online ? "online" : (S.modus || "bot"),
  stufen: STUFEN.slice(), stufe: S.stufe, spieler: 2, online: S.online, hostId: S.hostId || ""
 };
}

function zustand() {
 var sitz = ansichtSitz();
 var laeuft = S.online ? S.status === "active" : !!(S.laeuft && S.phase !== "ende");
 var ende = endeAktiv();
 var verlaufKopie = [];
 for (var i = 0; i < S.verlauf.length; i++) {
  var e = S.verlauf[i];
  var x = { nr: e.nr, runde: e.runde, art: e.art, vonSitz: e.vonSitz, vonName: e.vonName };
  if (e.art === "frage") { x.frage = e.frage; x.antwort = e.antwort; x.antwortSitz = e.antwortSitz; x.antwortName = e.antwortName; }
  else { x.figur = e.figur; x.antwort = e.antwort; }
  verlaufKopie.push(x);
 }
 var z = {
  version: VERSION,
  laeuft: laeuft, pausiert: !!S.pausiert, tick: S.tick,
  richtung: { x: 0, y: 0 }, level: 1, punkte: 0, extras: [],
  startbildschirm: S.ansicht === "start",
  modus: S.online ? "online" : S.modus,
  stufe: (!S.online && S.modus === "bot") ? S.stufe : "",
  stil: S.stil,
  phase: S.online ? (S.status === "finished" ? "ende" : S.phase) : S.phase,
  runde: S.runde,
  amZug: S.online ? S.amZugId : (S.amZug >= 0 ? S.amZug : ""),
  eigenerSitz: sitz,
  geheim: S.geheim[sitz] || "",
  spieler: [
   { sitz: 0, name: spielerName(0) },
   { sitz: 1, name: spielerName(1) }
  ],
  offeneFrage: S.offeneFrage ? { vonSitz: S.offeneFrage.vonSitz, vonName: S.offeneFrage.vonName || spielerName(S.offeneFrage.vonSitz), text: S.offeneFrage.text } : null,
  verlauf: verlaufKopie,
  siegerSitz: S.siegerSitz,
  siegerName: S.siegerSitz === 0 || S.siegerSitz === 1 ? spielerName(S.siegerSitz) : "",
  online: S.online, status: S.online ? S.status : S.ansicht,
  botDenkt: !S.online && S.modus === "bot" && !!S.bot.denkt,
  tippModus: !!S.tippModus, tippWahl: S.tippWahl || ""
 };
 if (ende) {
  z.aufgedeckt = {
   eigene: S.geheim[sitz] || "",
   gegner: S.geheim[1 - sitz] || "",
   spieler: [
    { sitz: 0, name: spielerName(0), geheim: S.geheim[0] || "" },
    { sitz: 1, name: spielerName(1), geheim: S.geheim[1] || "" }
   ]
  };
 }
 return z;
}

/* ------------------------------------------------------------------- Events */
function boardKlick(id) {
 if (S.ansicht === "auswahl") { waehleGeheim(id); return; }
 if (S.ansicht !== "spiel" || S.uebergabe || endeAktiv() || S.pausiert || S.dialog) return;
 var sitz = ansichtSitz();
 if (id === S.geheim[sitz]) return; // eigene geheime Figur: nicht ausschließen, nicht als Tipp
 if (S.tippModus && darfFragen(sitz)) {
  if (S.ausgeschlossen[sitz].indexOf(id) < 0) { S.tippWahl = S.tippWahl === id ? "" : id; zeichneAlles(); }
  return;
 }
 var liste = S.ausgeschlossen[sitz];
 var i = liste.indexOf(id);
 if (i >= 0) liste.splice(i, 1); else liste.push(id);
 zeichneAlles();
}

function tippModusUmschalten() {
 var sitz = ansichtSitz();
 if (!darfFragen(sitz) || S.pausiert || endeAktiv()) return;
 S.tippModus = !S.tippModus; S.tippWahl = "";
 zeichneAlles();
}

function dialogOeffnen() {
 if (!S.tippModus || !S.tippWahl || !darfFragen(ansichtSitz()) || S.sendGesperrt) return;
 S.dialog = "tipp";
 schleierAktualisieren();
}

function sendeFrageAusFeld() {
 if (S.ansicht !== "spiel") return;
 var text = el.frageFeld ? el.frageFeld.value : S.frageEntwurf;
 var r = frageStellen(text);
 if (r && r.ok) { S.frageEntwurf = ""; if (el.frageFeld) el.frageFeld.value = ""; zeichneAlles(); }
}

function bindeEvents() {
 el.modiGrid.addEventListener("click", function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest("[data-modus]") : null;
  if (b) modusWaehlen(b.getAttribute("data-modus"));
 });
 if (el.btnOnline) el.btnOnline.addEventListener("click", function () { modusWaehlen("online"); });
 el.btnAuswahlZurueck.addEventListener("click", function () { zumStart(); });
 el.auswahlBoard.addEventListener("click", function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest(".figur-karte") : null;
  if (b) boardKlick(b.getAttribute("data-id"));
 });
 el.spielBoard.addEventListener("click", function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest(".figur-karte") : null;
  if (b) boardKlick(b.getAttribute("data-id"));
 });
 el.stufenWahl.addEventListener("click", function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest("[data-stufe]") : null;
  if (!b) return;
  var s = b.getAttribute("data-stufe");
  if (STUFEN.indexOf(s) >= 0) { S.stufe = s; zeichneAlles(); }
 });
 el.btnZufall.addEventListener("click", function () { zufallGeheim(); });
 el.btnAuswahlStart.addEventListener("click", function () { auswahlBestaetigen(); });
 if (el.nameSpieler1) el.nameSpieler1.addEventListener("input", function () {
  S.spieler[0].name = String(el.nameSpieler1.value || "").slice(0, 18) || "Spieler 1";
  if (S.ansicht === "auswahl" && S.auswahlSitz === 0) { el.auswahlTitel.textContent = spielerName(0) + ", wähle deine geheime Figur"; }
 });
 if (el.nameSpieler2) el.nameSpieler2.addEventListener("input", function () {
  S.spieler[1].name = String(el.nameSpieler2.value || "").slice(0, 18) || "Spieler 2";
 });
 el.frageFeld.addEventListener("input", function () {
  S.frageEntwurf = el.frageFeld.value;
  if (el.btnFrage) el.btnFrage.disabled = !!S.sendGesperrt || S.frageEntwurf.trim().length === 0;
 });
 el.frageFeld.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && !ev.shiftKey) {
   ev.preventDefault();
   sendeFrageAusFeld();
  }
 });
 el.btnFrage.addEventListener("click", function () { sendeFrageAusFeld(); });
 el.btnTippModus.addEventListener("click", function () { tippModusUmschalten(); });
 el.antwortKnoepfe.addEventListener("click", function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest("[data-antwort]") : null;
  if (!b || b.disabled) return;
  var r = antwortGeben(b.getAttribute("data-antwort"));
  if (r && r.ok) zeichneAlles();
 });
 el.btnTippBestaetigen.addEventListener("click", function () { dialogOeffnen(); });
 el.btnTippAbbrechen.addEventListener("click", function () { S.tippModus = false; S.tippWahl = ""; zeichneAlles(); });
 el.btnTippNein.addEventListener("click", function () { S.dialog = ""; schleierAktualisieren(); });
 el.btnTippJa.addEventListener("click", function () {
  var wahl = S.tippWahl;
  S.dialog = "";
  var r = tippBestaetigen(wahl);
  if (!r || !r.ok) zeichneAlles(); else zeichneAlles();
 });
 el.btnUebergabe.addEventListener("click", function () { uebergabeBestaetigen(); zeichneAlles(); });
 el.btnNeueRunde.addEventListener("click", function () { neueRundeAktion(); });
 el.btnEndeStart.addEventListener("click", function () { zumStart(); });
 el.btnMenue.addEventListener("click", function () { zumStart(); });
 if (el.knopfPause) el.knopfPause.addEventListener("click", function () {
  if (S.pausiert) resumeAktion(); else pauseAktion();
  zeichneAlles();
 });
 if (window.TGSpiel && TGSpiel.vollbild && el.knopfVollbild) {
  try { TGSpiel.vollbild.knopf(el.knopfVollbild, { textAn: "Vollbild aus", textAus: "Vollbild" }); } catch (e) {}
 }
 if (window.TGStil && typeof TGStil.beiWechsel === "function") {
  TGStil.beiWechsel(function (wert) {
   stilSetzen(wert || aktuellerStil());
   zeichneAlles();
  });
 }
 document.addEventListener("keydown", function (ev) {
  if (ev.key !== "Escape") return;
  if (window.TGSpiel && TGSpiel.vollbild && TGSpiel.vollbild.ist && TGSpiel.vollbild.ist()) return;
  if (S.dialog === "tipp") { S.dialog = ""; schleierAktualisieren(); }
  else if (S.tippModus) { S.tippModus = false; S.tippWahl = ""; zeichneAlles(); }
 });
}

function cacheEls() {
 el.start = $("startBildschirm");
 el.auswahl = $("auswahlBildschirm");
 el.warten = $("wartenBildschirm");
 el.spielScreen = $("spielBildschirm");
 el.modiGrid = $("modiGrid");
 el.btnOnline = $("btnOnline");
 el.btnMenue = $("btnMenue");
 el.knopfVollbild = $("knopfVollbild");
 el.knopfPause = $("knopfPause");
 el.modusChip = $("modusChip");
 el.startOnline = $("startOnlineHinweis");
 el.warteTitel = $("warteTitel");
 el.warteText = $("warteText");
 el.auswahlMarke = $("auswahlMarke");
 el.auswahlTitel = $("auswahlTitel");
 el.auswahlText = $("auswahlText");
 el.stufenBlock = $("stufenBlock");
 el.stufenWahl = $("stufenWahl");
 el.namenBlock = $("namenBlock");
 el.nameSpieler1 = $("nameSpieler1");
 el.nameSpieler2 = $("nameSpieler2");
 el.geheimVorschau = $("geheimVorschau");
 el.geheimBild = $("geheimBild");
 el.geheimName = $("geheimName");
 el.geheimEig = $("geheimEig");
 el.btnZufall = $("btnZufall");
 el.btnAuswahlStart = $("btnAuswahlStart");
 el.btnAuswahlZurueck = $("btnAuswahlZurueck");
 el.auswahlBoard = $("auswahlBoard");
 el.auswahlHinweis = $("auswahlHinweis");
 el.geheimChip = $("geheimChip");
 el.boardInfo = $("boardInfo");
 el.spielBoard = $("spielBoard");
 el.rollenChips = $("rollenChips");
 el.zugText = $("zugText");
 el.chatVerlauf = $("chatVerlauf");
 el.frageBereich = $("frageBereich");
 el.offeneFrage = $("offeneFrage");
 el.offeneFrageVon = $("offeneFrageVon");
 el.offeneFrageText = $("offeneFrageText");
 el.antwortKnoepfe = $("antwortKnoepfe");
 el.frageEingabe = $("frageEingabe");
 el.frageFeld = $("frageFeld");
 el.btnFrage = $("btnFrage");
 el.btnTippModus = $("btnTippModus");
 el.antwortWarten = $("antwortWarten");
 el.tippLeiste = $("tippLeiste");
 el.tippText = $("tippText");
 el.btnTippBestaetigen = $("btnTippBestaetigen");
 el.btnTippAbbrechen = $("btnTippAbbrechen");
 el.uebergabeSchleier = $("uebergabeSchleier");
 el.uebergabeMarke = $("uebergabeMarke");
 el.uebergabeTitel = $("uebergabeTitel");
 el.uebergabeText = $("uebergabeText");
 el.btnUebergabe = $("btnUebergabe");
 el.tippDialog = $("tippDialog");
 el.tippDialogTitel = $("tippDialogTitel");
 el.tippDialogBild = $("tippDialogBild");
 el.tippDialogText = $("tippDialogText");
 el.btnTippJa = $("btnTippJa");
 el.btnTippNein = $("btnTippNein");
 el.endeDialog = $("endeDialog");
 el.endeTitel = $("endeTitel");
 el.endeGrund = $("endeGrund");
 el.endeFiguren = $("endeFiguren");
 el.btnNeueRunde = $("btnNeueRunde");
 el.btnEndeStart = $("btnEndeStart");
}

function init() {
 cacheEls();
 var startStil = document.querySelector("[data-tg-start-stil]");
 if (startStil && window.TGStil && typeof TGStil.startSteuerung === "function") {
  try { TGStil.startSteuerung(startStil); } catch (e) {}
 }
 S.onlineRahmen = /[?&]modus=online(?:&|$)/.test(window.location.search);
 stilSetzen(aktuellerStil());
 baueBoards();
 if (S.onlineRahmen) {
  S.online = true; S.modus = "online"; S.startbildschirm = false; S.ansicht = "warten";
  resetOnlineFelder();
 }
 bindeEvents();
 zeichneAlles();
 window.setTimeout(function () { ereignis("weristes:bereit", { version: VERSION }); }, 0);
}

window.WerIstEs = Object.freeze({
 version: VERSION, bereit: true,
 whenReady: function () { return Promise.resolve({ ok: true, version: VERSION }); },
 start: start, aktion: aktion, einstellungen: einstellungen, zustand: zustand,
 sicht: zustand,
 konfig: function () { return { version: VERSION, stil: S.stil, modus: S.online ? "online" : S.modus, stufe: S.stufe, online: S.online, status: S.status, figurAnzahl: FIGUREN.length, bildPfad: FIGUREN_PAKET.bildPfad, groesse: { breite: FIGUREN_PAKET.groesse.breite, hoehe: FIGUREN_PAKET.groesse.hoehe } }; },
 startbildschirm: function () { return zumStart(); },
 stop: function () { return zumStart(); },
 pause: function () { return pauseAktion(); },
 resume: function () { return resumeAktion(); },
 weiter: function () { return resumeAktion(); },
 stand: function (game) { return standUebernehmen(game); },
 neu: function () { return neueRundeAktion(); }
});

init();
})();
