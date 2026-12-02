/* Gecko Volley im Connector – Brücke zwischen servergeführter Partie und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung: Hier werden Tisch und Stand geholt, hineingeschoben und die
   Eingaben des Spielers sofort zurückgeschickt. Nur bei modus=online aktiv. */
(function () {
 "use strict";

 const TAKT_SPIEL = 70;
 const TAKT_LOBBY = 500;
 const SENDEN_MIN = 25;

 let api = null;
 let fenster = null;
 let taktTimer = 0;
 let taktLaeuft = false;
 let letzteSende = 0;
 let sendeTimer = 0;
 let sendeLaeuft = false;
 let wartendeEingabe = null;
 let letzteFehlermeldung = "";
 let letzteRichtung = 0;
 let gehoert = new WeakSet();

 function raumId() {
  try { return activeRoom || ""; } catch (e) { return window.activeRoom || ""; }
 }

 function spielerId() {
  try { return sessionID || ""; } catch (e) { return window.sessionID || ""; }
 }

 function rahmen() {
  return document.getElementById("spielRahmen");
 }

 function geckoVolleySpiel() {
  const r = rahmen();
  if (!r) return null;
  try {
   const w = r.contentWindow;
   if (!w) return null;
   const pfad = w.location.pathname || "";
   const suche = w.location.search || "";
   if (!/\/spiele\/gecko-volley\/gecko-volley\.html$/.test(pfad)) return null;
   const p = new URLSearchParams(suche);
   if ((p.get("modus") || "").toLowerCase() !== "online") return null;
   const inhalt = w.GeckoVolley;
   if (!inhalt || !inhalt.bereit || typeof inhalt.start !== "function") return null;
   return { api: inhalt, fenster: w };
  } catch (e) {
   return null;
  }
 }

 function thema() {
  try {
   /* Die zentrale Connector-Wahl (TGStil, localStorage "tg-stil") gilt auch
      für Gecko Volley. Das Spiel liest sie beim direkten Start; im Connector
      wird sie ausdrücklich übergeben, damit sie Vorrang hat. */
   if (window.TGStil && typeof TGStil.lokal === "function") {
    const s = TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
    if (["normal", "maedchen", "buben"].indexOf(s) >= 0) return s;
   }
   if (typeof stilFuerSpiel === "function") return stilFuerSpiel();
  } catch (e) {}
  return "normal";
 }

 async function ruf(aktion, daten) {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) throw new Error("Kein Raum");
  const url = "/api/geckovolley?room=" + encodeURIComponent(raum) +
   "&id=" + encodeURIComponent(spieler) +
   (aktion ? "&action=" + encodeURIComponent(aktion) : "");
  const opt = { method: aktion ? "POST" : "GET", cache: "no-store" };
  if (aktion) {
   opt.headers = { "Content-Type": "application/json" };
   opt.body = JSON.stringify(Object.assign({ id: spieler }, daten || {}));
  }
  const r = await fetch(url, opt);
  const text = await r.text();
  let d = null;
  try { d = text ? JSON.parse(text) : null; } catch (e) {}
  if (!r.ok) {
   const meldung = (d && (d.fehler || d.error)) || text || ("Fehler " + r.status);
   const fehler = new Error(String(meldung).trim());
   fehler.status = r.status;
   throw fehler;
  }
  return d;
 }

 function melden(text) {
  const t = String(text || "");
  if (!t || t === letzteFehlermeldung) return;
  letzteFehlermeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Gecko Volley: " + t);
   else console.warn("Gecko Volley: " + t);
  } catch (e) {}
 }

 function uebernehmen(game, spiel) {
  if (!game) return;
  const ziel = spiel || geckoVolleySpiel();
  if (!ziel) return;
  try {
   const z = ziel.api.zustand();
   if (!z.online) ziel.api.start({ stil: thema(), online: {} });
   if (game.status !== "spiel" && game.status !== "serve") letzteRichtung = 0;
   ziel.api.aktion("stand", game);
   letzteFehlermeldung = "";
  } catch (e) {
   melden("Verbindung sucht …");
  }
 }

 function starten(spiel) {
  if (!spiel) return false;
  if (api !== spiel.api) {
   api = spiel.api;
   fenster = spiel.fenster;
   try { spiel.api.start({ stil: thema(), online: {} }); } catch (e) {}
  }
  zuhoeren(spiel);
  return true;
 }

 function zielWahl(spiel, gewuenscht) {
  const gewaehlt = Number(gewuenscht);
  if (gewaehlt === 10 || gewaehlt === 15 || gewaehlt === 21) return gewaehlt;
  try {
   const e = spiel && spiel.api && typeof spiel.api.einstellungen === "function" ? spiel.api.einstellungen() : null;
   const gespeichert = e ? Number(e.ziel) : 0;
   if (gespeichert === 10 || gespeichert === 15 || gespeichert === 21) return gespeichert;
  } catch (e) {}
  return 15;
 }

 function erzeuge(spiel, gewuenscht) {
  if (!spiel) return;
  const ziel = zielWahl(spiel, gewuenscht);
  ruf("create", { ziel }).then(d => {
   if (d && d.game) uebernehmen(d.game, spiel);
   else naechster(TAKT_LOBBY);
  }).catch(e => {
   // Ein zweiter Spieler kann den Tisch im selben Moment eröffnet haben.
   if (e.status === 409 || e.status === 403) naechster(TAKT_LOBBY);
   else { melden(e.message); naechster(1200); }
  });
 }

 function naechster(ms) {
  clearTimeout(taktTimer);
  taktTimer = setTimeout(abgleich, ms);
 }

 async function abgleich() {
  if (taktLaeuft) return;
  const spiel = geckoVolleySpiel();
  if (!spiel) return;
  taktLaeuft = true;
  let wartezeit = TAKT_LOBBY;
  try {
   starten(spiel);
   const d = await ruf("");
   if (d && d.game) {
    uebernehmen(d.game, spiel);
    wartezeit = d.game.status === "spiel" ? (document.hidden ? 140 : TAKT_SPIEL) : TAKT_LOBBY;
   } else {
    erzeuge(spiel);
    wartezeit = TAKT_LOBBY;
   }
  } catch (e) {
   if (e.status === 404) {
    erzeuge(spiel);
    wartezeit = TAKT_LOBBY;
   } else if (e.status === 403) {
    melden("Du bist nicht mehr im Raum – bitte im Connector neu einsteigen.");
    wartezeit = 1800;
   } else {
    melden("Verbindung sucht …");
    wartezeit = 900;
   }
  } finally {
   taktLaeuft = false;
   naechster(wartezeit);
  }
 }

 function aktion(name, daten, spiel) {
  const ziel = spiel || geckoVolleySpiel();
  if (!ziel) return;
  ruf(name, daten).then(d => {
   if (d && d.game) uebernehmen(d.game, ziel);
   else naechster(TAKT_LOBBY);
  }).catch(e => {
   melden(e.message);
   naechster(900);
  });
 }

 function eingabeSenden() {
  sendeTimer = 0;
  if (sendeLaeuft || !wartendeEingabe) return;
  const ziel = geckoVolleySpiel();
  if (!ziel) { wartendeEingabe = null; return; }
  const d = wartendeEingabe;
  wartendeEingabe = null;
  sendeLaeuft = true;
  letzteSende = performance.now();
  ruf("input", { x: d.x, sprung: d.sprung }).then(antwort => {
   if (antwort && antwort.game) uebernehmen(antwort.game, ziel);
  }).catch(() => {
   // Die nächste Runde holt den Serverstand; eine verlorene Eingabe wird
   // nicht mit alten Daten nachgeschoben.
  }).finally(() => {
   sendeLaeuft = false;
   if (wartendeEingabe) {
    const rest = SENDEN_MIN - (performance.now() - letzteSende);
    if (rest > 0) sendeTimer = setTimeout(eingabeSenden, rest);
    else eingabeSenden();
   }
  });
 }

 function eingabe(x, sprung) {
  const richtung = x === -1 || x === 1 ? x : 0;
  letzteRichtung = richtung;
  // Die letzte Richtung gewinnt; eine Sprungflanke bleibt erhalten, bis sie
  // tatsächlich gesendet wurde.
  wartendeEingabe = {
   x: richtung,
   sprung: !!sprung || !!(wartendeEingabe && wartendeEingabe.sprung)
  };
  if (sendeTimer || sendeLaeuft) return;
  const rest = SENDEN_MIN - (performance.now() - letzteSende);
  if (rest > 0) sendeTimer = setTimeout(eingabeSenden, rest);
  else eingabeSenden();
 }

 function zuhoeren(spiel) {
  if (!spiel || gehoert.has(spiel.fenster)) return;
  gehoert.add(spiel.fenster);
  spiel.fenster.addEventListener("geckovolley:create", ev => erzeuge(spiel, ev && ev.detail ? ev.detail.ziel : 0));
  spiel.fenster.addEventListener("geckovolley:beitreten", () => aktion("join", {}, spiel));
  spiel.fenster.addEventListener("geckovolley:bereit", () => aktion("ready", {}, spiel));
  spiel.fenster.addEventListener("geckovolley:start", () => aktion("start", {}, spiel));
  spiel.fenster.addEventListener("geckovolley:neu", () => aktion("reset", {}, spiel));
  spiel.fenster.addEventListener("geckovolley:eingabe", ev => {
   const d = ev && ev.detail ? ev.detail : {};
   const x = Number(d.x);
   if (x === -1 || x === 0 || x === 1) eingabe(x, !!d.sprung);
  });
 }

 function richtungHalten() {
  if (wartendeEingabe || sendeTimer || sendeLaeuft) return;
  const spiel = geckoVolleySpiel();
  if (!spiel) return;
  try {
   const z = spiel.api.zustand();
   if (!z.online || z.status !== "spiel" && z.status !== "serve") return;
  } catch (e) { return; }
  // Eine verlorene POST-Anfrage darf den Gecko weder weiterlaufen lassen noch
  // stoppen: Auch die Ruhelage 0 wird regelmäßig bestätigt.
  eingabe(letzteRichtung, false);
 }

 function brueckeAn() {
  const spiel = geckoVolleySpiel();
  if (!spiel) return;
  starten(spiel);
  clearTimeout(taktTimer);
  taktTimer = setTimeout(abgleich, 80);
 }

 const r = rahmen();
 if (r) r.addEventListener("load", () => setTimeout(brueckeAn, 80));
 document.addEventListener("visibilitychange", () => {
  if (document.hidden) { letzteRichtung = 0; eingabe(0, false); }
 });
 setInterval(richtungHalten, 300);
 setTimeout(brueckeAn, 250);
})();
