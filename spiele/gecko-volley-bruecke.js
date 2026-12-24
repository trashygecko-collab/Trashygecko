/* Gecko Volley im Connector – Brücke zwischen servergeführter Partie und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung: Hier werden Tisch und Stand geholt, hineingeschoben und die
   Eingaben des Spielers sofort zurückgeschickt. Nur bei modus=online aktiv. */
(function () {
 "use strict";

 // Takt ab dem Absenden gerechnet (siehe abgleich): 50 ms Ziel, damit auch
 // mit Netzlaufzeit genug Zustände ankommen. Vorher lagen 70 ms *nach* der
 // Antwort – bei 80 ms Laufzeit waren das 150 ms je Bild (6,7/s).
 const TAKT_SPIEL = 50;
 const TAKT_LOBBY = 500;
 const SENDEN_MIN = 25;
 // Ein laufender Abruf darf nicht durch einen zweiten überholt werden.
 let letzterTick = 0;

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
 // Je Fenster das Dokument merken: Ein Rahmen behält beim Neuladen dasselbe
 // Fenster, bekommt aber ein neues Dokument. Eine WeakSet-Sperre hätte dann
 // die Zuhörer des alten Dokuments behalten und keinen neuen angelegt.
 let gehoert = new WeakMap();
 let ws = null;
 let wsOffen = false;
 let wsVersuche = 0;
 let wsZuletzt = 0;
 let wsDu = -1;
 let wsSeq = 0;
 let wsSendeZeit = 0;
 let wsPuffer = [];
 let wsSetzeTimer = 0;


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
   if (!/\/spiele\/arcade\/gecko-volley\/gecko-volley\.html$/.test(pfad)) return null;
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
  // Zwei Wege liefern Zustände (Abfrage und Antwort auf eine Eingabe). Kommt
  // die ältere Antwort später an, würde sie den neueren Stand überschreiben
  // und Ball und Gegner springen zurück. Der Server stempelt jede Ansicht.
  const tick = Number(game.tick) || 0;
  if (tick && letzterTick && tick < letzterTick) return;
  if (tick) letzterTick = tick;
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
   // Beim Öffnen im Connector liegt der Fokus noch im Elternfenster. Ohne
   // diesen Fokus kommen Tastendrücke nicht im Spielrahmen an, bis man
   // hineinklickt. Nur beim ersten Start je Dokument setzen, damit der
   // Chatfokus danach nicht bei jedem Abgleich gestohlen wird.
   setTimeout(() => { try { spiel.fenster.focus(); } catch (e) {} }, 0);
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
  if (wsOffen) return;
  if (taktLaeuft) return;
  const spiel = geckoVolleySpiel();
  if (!spiel) return;
  taktLaeuft = true;
  let wartezeit = TAKT_LOBBY;
  const beginn = performance.now();
  try {
   starten(spiel);
   const d = await ruf("");
   if (d && d.game) {
    uebernehmen(d.game, spiel);
    wartezeit = d.game.status === "spiel" ? (document.hidden ? 140 : TAKT_SPIEL) : TAKT_LOBBY;
    if (d.game.status === "spiel" && !wsOffen && performance.now() - wsZuletzt > 800) echtzeitVerbinden();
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
   // Während der Partie zählt der Takt ab dem Absenden: Die Laufzeit der
   // Anfrage wird abgezogen, statt sie obendrauf zu legen. Sonst wächst der
   // Abstand zwischen zwei Bildern um die volle Netzlaufzeit.
   if (wsOffen) return;
   if (wartezeit === TAKT_SPIEL) {
    naechster(Math.max(8, TAKT_SPIEL - (performance.now() - beginn)));
   } else {
    naechster(wartezeit);
   }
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
  if (wsOffen) {
   const behalten = !!wartendeEingabe.sprung;
   wartendeEingabe = null;
   wsEingabe(richtung, behalten);
   return;
  }
  if (sendeTimer || sendeLaeuft) return;
  const rest = SENDEN_MIN - (performance.now() - letzteSende);
  if (rest > 0) sendeTimer = setTimeout(eingabeSenden, rest);
  else eingabeSenden();
 }

 function zuhoeren(spiel) {
  if (!spiel || !spiel.fenster) return;
  let dokument = null;
  try { dokument = spiel.fenster.document; } catch (e) { return; }
  if (!dokument || gehoert.get(spiel.fenster) === dokument) return;
  gehoert.set(spiel.fenster, dokument);
  spiel.fenster.addEventListener("geckovolley:create", ev => erzeuge(spiel, ev && ev.detail ? ev.detail.ziel : 0));
  spiel.fenster.addEventListener("geckovolley:beitreten", () => aktion("join", {}, spiel));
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
   // Das Spiel meldet "play" bzw. "serve" – der alte Vergleich mit "spiel"
   // traf nie zu, die gehaltene Richtung wurde also nie aufgefrischt. Ging
   // eine Eingabe verloren, lief der Gecko mit alter Richtung weiter.
   if (!z.online || (z.status !== "play" && z.status !== "serve" && z.status !== "spiel")) return;
  } catch (e) { return; }
  // Eine verlorene POST-Anfrage darf den Gecko weder weiterlaufen lassen noch
  // stoppen: Auch die Ruhelage 0 wird regelmäßig bestätigt.
  eingabe(letzteRichtung, false);
 }


 /* ------------------------------------------------------------- Echtzeit */
 /* Netzwerkprofil B: Der Server simuliert mit 60 Hz und schickt 30 Zustände
    je Sekunde. Hier werden sie gepuffert und für die Anzeige um 60 ms
    verzögert zwischen zwei Zuständen interpoliert – dadurch läuft die
    Darstellung auch bei schwankender Laufzeit gleichmäßig, ohne auf eine
    Antwort zu warten. Die eigene Figur rechnet das Spiel selbst weiter
    (Vorhersage), der Server bleibt maßgeblich. */

 function wsToken() {
  // spiele/token.js hängt das Token nur an fetch-Aufrufe; der WebSocket
  // braucht es in der Adresse. Es liegt je Raum und Kennung im Speicher.
  try { return localStorage.getItem("tg-token:" + raumId() + ":" + spielerId()) || ""; } catch (e) { return ""; }
 }

 function wsUrl() {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) return "";
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return proto + "//" + location.host + "/api/echtzeit?spiel=geckovolley&room=" +
   encodeURIComponent(raum) + "&id=" + encodeURIComponent(spieler) +
   "&token=" + encodeURIComponent(wsToken());
 }

 function schnappZuView(s) {
  const st = s.st === "spiel" ? "spiel" : s.st;
  const p = Array.isArray(s.p) ? s.p : [];
  return {
   id: "echtzeit", status: st, du: wsDu, ziel: s.zi || 15,
   spieler: p.map((q, i) => ({ x: q[0], y: q[1], vx: q[2], vy: q[3], amBoden: !!q[4], punkte: (s.sc || [0, 0])[i] || 0 })),
   ball: { x: s.b[0], y: s.b[1], vx: s.b[2], vy: s.b[3] },
   punkte: s.sc || [0, 0], aufschlag: Number(s.pa) > 0 ? 1 : 0, beruehrungen: [0, 0],
   rallye: s.r || 0, pause: Number(s.pa) || 0, sieger: s.si || "", siegerSitz: Number.isInteger(s.sis) ? s.sis : -1,
   meldung: s.me || "", note: s.no || "", tick: s.k || 0
  };
 }

 // Zustand zum Zeitpunkt t (in Bildschirmzeit) aus zwei Nachbarn mischen.
 function mischen(a, b, anteil) {
  // Nur mischen, was in beiden Zuständen steht: Beim Beitritt oder nach einem
  // Punkt kann die Spielerliste kurz kürzer sein.
  if (!Array.isArray(a.p) || !Array.isArray(b.p) || a.p.length !== b.p.length) return b;
  const q = (i, j) => a.p[i][j] + (b.p[i][j] - a.p[i][j]) * anteil;
  const r = (j) => a.b[j] + (b.b[j] - a.b[j]) * anteil;
  return {
   st: b.st, k: b.k, zi: b.zi, sc: b.sc, pa: a.pa + (b.pa - a.pa) * anteil,
   r: b.r, si: b.si, sis: b.sis, me: b.me, no: b.no,
   p: a.p.map((q0, i) => [q(0), q(1), a.p[i][2] + (b.p[i][2] - a.p[i][2]) * anteil, a.p[i][3] + (b.p[i][3] - a.p[i][3]) * anteil, q(4)]),
   b: [r(0), r(1), r(2), r(3)]
  };
 }

 function anzeigen(schnapp) {
  if (!schnapp) return;
  const ziel = geckoVolleySpiel();
  if (!ziel) return;
  try {
   const z = ziel.api.zustand();
   if (!z.online) ziel.api.start({ stil: thema(), online: {} });
   ziel.api.aktion("stand", schnappZuView(schnapp));
  } catch (e) {}
 }

 function pufferAnzeigen() {
  wsSetzeTimer = 0;
  if (!wsPuffer.length) return;
  try { pufferAnzeigenInner(); } catch (e) { wsPuffer.length = 0; }
 }

 function pufferAnzeigenInner() {
  const jetzt = performance.now();
  const ziel = jetzt - 60;
  while (wsPuffer.length > 6) wsPuffer.shift();
  let a = null, b = null;
  for (let i = 0; i < wsPuffer.length; i++) {
   if (wsPuffer[i].ankunft <= ziel) a = wsPuffer[i];
   if (wsPuffer[i].ankunft >= ziel && !b) b = wsPuffer[i];
  }
  if (!a) { anzeigen(wsPuffer[0]); return; }
  if (!b) {
   // Noch kein neuerer Zustand: kurz mit der Geschwindigkeit weiterrechnen.
   const letzte = wsPuffer[wsPuffer.length - 1];
   const dt = Math.min(0.06, (ziel - letzte.ankunft) / 1000);
   if (dt <= 0) { anzeigen(letzte); return; }
   const weit = JSON.parse(JSON.stringify(letzte));
   weit.p = weit.p.map((q) => [q[0] + q[2] * dt, q[1] + q[3] * dt, q[2], q[3], q[4]]);
   weit.b = [weit.b[0] + weit.b[2] * dt, weit.b[1] + weit.b[3] * dt, weit.b[2], weit.b[3]];
   anzeigen(weit);
   return;
  }
  const spanne = b.ankunft - a.ankunft;
  const anteil = spanne > 0 ? Math.min(1, Math.max(0, (ziel - a.ankunft) / spanne)) : 1;
  anzeigen(mischen(a, b, anteil));
 }

 function wsEmpfang(ev) {
  let d = null;
  try { d = JSON.parse(ev.data); } catch (e) { return; }
  if (!d || typeof d.t !== "string") return;
  if (d.t === "h") { wsDu = Number.isInteger(d.sitz) ? d.sitz : -1; return; }
  if (d.t !== "s") return;
  // Lücke im Zustandsstrom (Paketverlust, Funkloch): sofort einen vollen
  // Stand anfordern, statt die Lücke zu überbrücken. Der Puffer wird geleert,
  // damit die Anzeige nicht zwischen altem und neuem Stand springt.
  const jetzt = performance.now();
  if (wsPuffer.length && jetzt - wsPuffer[wsPuffer.length - 1].ankunft > 250) {
   wsPuffer.length = 0;
   naechster(40);
  }
  wsPuffer.push({ ankunft: jetzt, p: d.p || [], b: d.b || [0, 0, 0, 0], st: d.st, k: d.k,
   sc: d.sc, pa: d.pa, r: d.r, zi: d.zi, si: d.si, sis: d.sis, me: d.me, no: d.no });
  if (wsPuffer.length > 12) wsPuffer.shift();
  if (!wsSetzeTimer) wsSetzeTimer = setTimeout(pufferAnzeigen, 16);
 }

 function wsSchliessenWarum() {
  wsOffen = false;
  ws = null;
  wsPuffer.length = 0;
  clearTimeout(taktTimer);
  taktTimer = 0;
  naechster(120);
 }

 function echtzeitAus() {
  // Diagnose-Schalter: "tg-echtzeit-aus" im Speicher erzwingt den alten
  // HTTP-Weg. Er dient nur dem Vergleich und ist im Betrieb nicht gesetzt.
  try { return localStorage.getItem("tg-echtzeit-aus") === "1"; } catch (e) { return false; }
 }

 function echtzeitVerbinden() {
  if (echtzeitAus()) return;
  if (ws || !raumId() || !spielerId()) return;
  const url = wsUrl();
  if (!url) return;
  let v = null;
  try { v = new WebSocket(url); } catch (e) { return; }
  ws = v;
  wsZuletzt = performance.now();
  v.addEventListener("open", () => {
   wsOffen = true;
   wsVersuche = 0;
   clearTimeout(taktTimer);
   taktTimer = 0;
  });
  v.addEventListener("message", wsEmpfang);
  v.addEventListener("close", wsSchliessenWarum);
  v.addEventListener("error", () => { try { v.close(); } catch (e) {} });
 }

 function wsEingabe(x, sprung) {
  if (!wsOffen || !ws) return false;
  const jetzt = performance.now();
  if (!sprung && jetzt - wsSendeZeit < 16) return true;
  wsSendeZeit = jetzt;
  wsSeq++;
  try { ws.send(JSON.stringify({ t: "i", s: wsSeq, x, j: !!sprung })); } catch (e) { wsOffen = false; return false; }
  return true;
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
