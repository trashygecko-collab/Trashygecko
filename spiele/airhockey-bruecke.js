/* Airhockey im Connector – Brücke zwischen servergeführter Partie und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung: Hier werden Tisch und Stand geholt, hineingeschoben und die
   Schlägerpositionen des Spielers sofort zurückgeschickt. Nur bei
   modus=online aktiv.

   Der Connector führt die Physik (Host links = Sitz 0, Gast rechts = Sitz 1).
   Der Echtzeitkanal (/api/echtzeit?spiel=airhockey) liefert 30 Zustände je
   Sekunde mit Puck, beiden Schlägern und Punktestand; sie werden um 60 ms
   verzögert zwischen zwei Zuständen gemischt. Ist der Kanal nicht offen,
   holt ein HTTP-Takt den Stand und schickt den Schläger per POST. */
(function () {
 "use strict";

 const PFAD = /\/spiele\/arcade\/airhockey\/airhockey\.html$/;
 const TAKT_LOBBY = 400;
 const TAKT_SPIEL = 60;
 const SENDEN_MIN = 32;
 const PUFFER_MS = 60;

 let api = null;
 let fenster = null;
 let gehoert = new WeakMap();
 let taktTimer = 0;
 let taktLaeuft = false;
 let hatteSpiel = false;
 let verloren = false;
 let letzteMeldung = "";
 let letzterHttpDu = "";
 let letzteNamen = ["", ""];

 let sendeTimer = 0;
 let sendeLaeuft = false;
 let letzteSende = 0;
 let letzteEingabe = null;

 let ws = null;
 let wsOffen = false;
 let wsLetzteNachricht = 0;
 let wsSitz = -1;
 let wsSeq = 0;
 let wsSendeZeit = 0;
 let wsVersuche = 0;
 let wsZuletzt = 0;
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

 function spielJetzt() {
  const r = rahmen();
  if (!r) return null;
  let w = null;
  try { w = r.contentWindow; } catch (e) { return null; }
  if (!w) return null;
  let pfad = "", suche = "";
  try { pfad = w.location.pathname || ""; suche = w.location.search || ""; } catch (e) { return null; }
  if (!PFAD.test(pfad)) return null;
  const p = new URLSearchParams(suche);
  if ((p.get("modus") || "").toLowerCase() !== "online") return null;
  let inhalt = null;
  try { inhalt = w.AirHockey; } catch (e) { return null; }
  if (!inhalt || !inhalt.bereit || typeof inhalt.start !== "function") return null;
  return { api: inhalt, fenster: w };
 }

 function thema() {
  try {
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
  const url = "/api/airhockey?room=" + encodeURIComponent(raum) +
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
  if (!t || t === letzteMeldung) return;
  letzteMeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Airhockey: " + t);
   else console.warn("Airhockey: " + t);
  } catch (e) {}
 }

 function namenMerken(game) {
  if (!game || !Array.isArray(game.spieler)) return;
  for (let i = 0; i < 2; i++) {
   if (game.spieler[i] && game.spieler[i].name) letzteNamen[i] = game.spieler[i].name;
  }
  if (game.du === "host" || game.du === "guest") letzterHttpDu = game.du;
 }

 function uebernehmen(game) {
  if (!game) return;
  const spiel = spielJetzt();
  if (!spiel) return;
  starten(spiel);
  namenMerken(game);
  try {
   const z = spiel.api.zustand();
   if (!z.online) spiel.api.start({ stil: thema(), online: {} });
   spiel.api.aktion("stand", game);
   hatteSpiel = true; verloren = false; letzteMeldung = "";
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
   setTimeout(() => { try { spiel.fenster.focus(); } catch (e) {} }, 0);
  }
  zuhoeren(spiel);
  return true;
 }

 function zielWahl(spiel, gewuenscht) {
  const gewaehlt = Number(gewuenscht);
  if (gewaehlt === 3 || gewaehlt === 5 || gewaehlt === 7 || gewaehlt === 10) return gewaehlt;
  try {
   const e = spiel && spiel.api && typeof spiel.api.einstellungen === "function" ? spiel.api.einstellungen() : null;
   const gespeichert = e ? Number(e.ziel) : 0;
   if (gespeichert === 3 || gespeichert === 5 || gespeichert === 7 || gespeichert === 10) return gespeichert;
  } catch (e) {}
  return 7;
 }

 function naechster(ms) {
  clearTimeout(taktTimer);
  taktTimer = setTimeout(abgleich, ms);
 }

 function erzeuge(spiel) {
  if (!spiel) return;
  const ziel = zielWahl(spiel, 0);
  ruf("create", { ziel }).then(d => {
   if (d && d.game) uebernehmen(d.game);
   else naechster(TAKT_LOBBY);
  }).catch(e => {
   if (e.status === 409) {
    // Ein anderer Spieler hat den Tisch im selben Moment geöffnet.
    ruf("join", {}).then(d => {
     if (d && d.game) uebernehmen(d.game);
     else naechster(TAKT_LOBBY);
    }).catch(() => naechster(TAKT_LOBBY));
   } else if (e.status === 403) {
    naechster(TAKT_LOBBY);
   } else {
    melden(e.message);
    naechster(1200);
   }
  });
 }

 async function abgleich() {
  if (wsOffen || taktLaeuft) return;
  const spiel = spielJetzt();
  if (!spiel) return;
  taktLaeuft = true;
  let wartezeit = TAKT_LOBBY;
  const beginn = performance.now();
  try {
   starten(spiel);
   const d = await ruf("");
   if (d && d.game) {
    uebernehmen(d.game);
    if (d.game.status === "spiel" || d.game.status === "ende") {
     wartezeit = TAKT_SPIEL;
     if (!wsOffen && performance.now() - wsZuletzt > 700) echtzeitVerbinden();
    } else {
     wartezeit = TAKT_LOBBY;
    }
   } else if (!verloren) {
    erzeuge(spiel);
    wartezeit = TAKT_LOBBY;
   }
  } catch (e) {
   if (e.status === 404) {
    if (hatteSpiel) {
     hatteSpiel = false; verloren = true; letzterHttpDu = "";
     melden("Der Online-Tisch wurde geschlossen.");
     try { spiel.api.aktion("onlineWeg", { hinweis: "Der Online-Tisch wurde geschlossen." }); } catch (err) {}
     wartezeit = 1500;
    } else {
     erzeuge(spiel);
     wartezeit = TAKT_LOBBY;
    }
   } else if (e.status === 403) {
    melden("Du bist nicht mehr im Raum – bitte im Connector neu einsteigen.");
    wartezeit = 1800;
   } else {
    melden("Verbindung sucht …");
    wartezeit = 900;
   }
  } finally {
   taktLaeuft = false;
   if (wsOffen) return;
   if (wartezeit === TAKT_SPIEL) {
    naechster(Math.max(8, TAKT_SPIEL - (performance.now() - beginn)));
   } else {
    naechster(wartezeit);
   }
  }
 }

 /* --------------------------------------------------------- HTTP-Eingaben */
 function eingabeSenden() {
  sendeTimer = 0;
  if (sendeLaeuft || !letzteEingabe) return;
  const spiel = spielJetzt();
  if (!spiel) { letzteEingabe = null; return; }
  const d = letzteEingabe;
  sendeLaeuft = true;
  letzteSende = performance.now();
  ruf("schlaeger", { x: d.x, y: d.y }).then(antwort => {
   if (antwort && antwort.game) uebernehmen(antwort.game);
  }).catch(() => {
   // Die nächste Runde holt den Serverstand; die aktuelle Position bleibt gespeichert.
  }).finally(() => {
   sendeLaeuft = false;
   if (letzteEingabe && letzteEingabe !== d && !wsOffen) {
    const rest = SENDEN_MIN - (performance.now() - letzteSende);
    if (rest > 0) sendeTimer = setTimeout(eingabeSenden, rest);
    else eingabeSenden();
   }
  });
 }

 function eingabe(x, y) {
  letzteEingabe = { x, y };
  if (wsOffen) {
   wsEingabeSenden(false);
   return;
  }
  if (sendeTimer || sendeLaeuft) return;
  const rest = SENDEN_MIN - (performance.now() - letzteSende);
  if (rest > 0) sendeTimer = setTimeout(eingabeSenden, rest);
  else eingabeSenden();
 }

 /* ------------------------------------------------------------- Echtzeit */
 function wsToken() {
  try { return localStorage.getItem("tg-token:" + raumId() + ":" + spielerId()) || ""; } catch (e) { return ""; }
 }

 function wsUrl() {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) return "";
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return proto + "//" + location.host + "/api/echtzeit?spiel=airhockey&room=" +
   encodeURIComponent(raum) + "&id=" + encodeURIComponent(spieler) +
   "&token=" + encodeURIComponent(wsToken());
 }

 function echtzeitAus() {
  try { return localStorage.getItem("tg-echtzeit-aus") === "1"; } catch (e) { return false; }
 }

 function schnappZuView(s) {
  const p = Array.isArray(s.p) && s.p.length >= 2 ? s.p : [[s.p && s.p[0] ? s.p[0][0] : 198, s.p && s.p[0] ? s.p[0][1] : 320], [802, 320]];
  const sc = Array.isArray(s.sc) ? s.sc : [0, 0];
  const sitz = wsSitz >= 0 ? wsSitz : (letzterHttpDu === "guest" ? 1 : 0);
  const b = Array.isArray(s.b) && s.b.length >= 4 ? s.b : [500, 320, 0, 0];
  return {
   id: "echtzeit", status: s.st, phase: s.ph, ziel: s.zi || 7,
   puck: { x: b[0], y: b[1], vx: b[2], vy: b[3] },
   spieler: p.map((q, i) => ({
    x: q[0], y: q[1], name: letzteNamen[i] || (i === 0 ? "Spieler 1" : "Spieler 2"), punkte: sc[i] || 0
   })),
   punkte: [sc[0] || 0, sc[1] || 0],
   pause: Number(s.pa) || 0, letzterTaeter: Number.isInteger(s.lt) ? s.lt : -1,
   sieger: s.si || "", siegerSitz: Number.isInteger(s.sis) ? s.sis : -1, meldung: s.me || "",
   du: sitz === 1 ? "guest" : "host", sitz, rev: s.rev || 0, tick: s.k || 0
  };
 }

 function mischen(a, b, anteil) {
  if (!a || !b || !Array.isArray(a.p) || !Array.isArray(b.p) || a.p.length !== b.p.length) return b;
  if (!a.b || !b.b || a.b.length < 4 || b.b.length < 4) return b;
  // Bei Phasen-, Tor- oder Statuswechsel nicht mischen: der Puck wird neu gesetzt.
  if (a.ph !== b.ph || a.st !== b.st) return b;
  const sa = Array.isArray(a.sc) ? a.sc : [0, 0], sb = Array.isArray(b.sc) ? b.sc : [0, 0];
  if ((sa[0] | 0) !== (sb[0] | 0) || (sa[1] | 0) !== (sb[1] | 0)) return b;
  return {
   t: "s", k: b.k, st: b.st, ph: b.ph, sc: b.sc, zi: b.zi, pa: b.pa, lt: b.lt, si: b.si, sis: b.sis, me: b.me, rev: b.rev,
   b: a.b.map((v, i) => v + (b.b[i] - v) * anteil),
   p: a.p.map((q, i) => q.map((v, j) => v + (b.p[i][j] - v) * anteil))
  };
 }

 function anzeigen(schnapp) {
  if (!schnapp) return;
  const spiel = spielJetzt();
  if (!spiel) return;
  try {
   const z = spiel.api.zustand();
   if (!z.online) spiel.api.start({ stil: thema(), online: {} });
   spiel.api.aktion("stand", schnappZuView(schnapp));
  } catch (e) {}
 }

 function pufferAnzeigen() {
  wsSetzeTimer = 0;
  if (!wsPuffer.length) return;
  try { pufferAnzeigenInner(); } catch (e) { wsPuffer.length = 0; }
 }

 function pufferAnzeigenInner() {
  const jetzt = performance.now();
  const ziel = jetzt - PUFFER_MS;
  while (wsPuffer.length > 8) wsPuffer.shift();
  let a = null, b = null;
  for (let i = 0; i < wsPuffer.length; i++) {
   if (wsPuffer[i].ankunft <= ziel) a = wsPuffer[i];
   if (wsPuffer[i].ankunft >= ziel && !b) b = wsPuffer[i];
  }
  if (!a) { anzeigen(wsPuffer[0].s); return; }
  if (!b) {
   // Noch kein neuerer Zustand: den letzten nehmen (kein Extrapolieren, damit
   // der Puck nicht über Tore oder Banden hinausläuft).
   anzeigen(wsPuffer[wsPuffer.length - 1].s);
   return;
  }
  const spanne = b.ankunft - a.ankunft;
  const anteil = spanne > 0 ? Math.min(1, Math.max(0, (ziel - a.ankunft) / spanne)) : 1;
  anzeigen(mischen(a.s, b.s, anteil));
 }

 function wsEmpfang(ev) {
  let d = null;
  try { d = JSON.parse(ev.data); } catch (e) { return; }
  if (!d || typeof d.t !== "string") return;
  if (d.t === "h") {
   if (Number.isInteger(d.sitz)) wsSitz = d.sitz;
   if (wsOffen && letzteEingabe) wsEingabeSenden(true);
   return;
  }
  if (d.t !== "s") return;
  const jetzt = performance.now();
  wsLetzteNachricht = jetzt;
  if (wsPuffer.length && jetzt - wsPuffer[wsPuffer.length - 1].ankunft > 250) {
   wsPuffer.length = 0;
   naechster(60);
  }
  wsPuffer.push({ ankunft: jetzt, s: d });
  if (wsPuffer.length > 12) wsPuffer.shift();
  if (!wsSetzeTimer) wsSetzeTimer = setTimeout(pufferAnzeigen, 16);
 }

 function wsSchliessenWarum() {
  wsOffen = false;
  ws = null;
  wsSitz = -1;
  wsPuffer.length = 0;
  clearTimeout(wsSetzeTimer); wsSetzeTimer = 0;
  clearTimeout(taktTimer); taktTimer = 0;
  wsVersuche++;
  wsZuletzt = performance.now();
  naechster(Math.min(4000, 250 * wsVersuche));
  if (letzteEingabe) naechster(Math.min(300, 80 * wsVersuche));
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
   wsLetzteNachricht = performance.now();
   wsVersuche = 0;
   clearTimeout(taktTimer);
   taktTimer = 0;
  });
  v.addEventListener("message", wsEmpfang);
  v.addEventListener("close", () => { if (ws === v) wsSchliessenWarum(); });
  v.addEventListener("error", () => { try { v.close(); } catch (e) {} });
 }

 // Wachhund: Bleiben die Zustände aus (Tisch geschlossen, Kanal tot), den
 // Echtzeitkanal schließen. Danach holt der HTTP-Takt den Stand und erkennt
 // auch ein Ende des Tisches (404) oder verbindet neu.
 function wsWaechter() {
  if (!wsOffen || !ws) return;
  if (performance.now() - wsLetzteNachricht <= 900) return;
  const alt = ws;
  wsSchliessenWarum();
  try { alt.close(); } catch (e) {}
 }
 setInterval(wsWaechter, 300);

 function wsEingabeSenden(sofort) {
  if (!wsOffen || !ws || !letzteEingabe) return false;
  const jetzt = performance.now();
  if (!sofort && jetzt - wsSendeZeit < 16) return true;
  wsSendeZeit = jetzt;
  wsSeq++;
  try {
   ws.send(JSON.stringify({ t: "i", s: wsSeq, x: letzteEingabe.x, y: letzteEingabe.y }));
  } catch (e) {
   wsOffen = false;
   return false;
  }
  return true;
 }

 /* -------------------------------------------------- Ereignisse aus dem Spiel */
 function zuhoeren(spiel) {
  if (!spiel || !spiel.fenster) return;
  let dokument = null;
  try { dokument = spiel.fenster.document; } catch (e) { return; }
  if (!dokument || gehoert.get(spiel.fenster) === dokument) return;
  gehoert.set(spiel.fenster, dokument);
  spiel.fenster.addEventListener("airhockey:onlineEingabe", ev => {
   const d = ev && ev.detail ? ev.detail : {};
   const x = Number(d.x), y = Number(d.y);
   if (!Number.isFinite(x) || !Number.isFinite(y)) return;
   eingabe(x, y);
  });
  spiel.fenster.addEventListener("airhockey:onlineStart", () => {
   ruf("start", {}).then(d => {
    if (d && d.game) uebernehmen(d.game);
   }).catch(e => { melden(e.message); naechster(120); });
  });
  spiel.fenster.addEventListener("airhockey:onlineNochmal", () => {
   ruf("reset", { ziel: zielWahl(spiel, 0) }).then(d => {
    if (d && d.game) uebernehmen(d.game);
   }).catch(() => { naechster(80); });
  });
  spiel.fenster.addEventListener("airhockey:onlineVerlassen", () => {
   ruf("leave", {}).catch(() => {});
   wsPuffer.length = 0; letzteEingabe = null; hatteSpiel = false; verloren = false;
   try { if (ws) ws.close(); } catch (e) {}
  });
 }

 function brueckeAn() {
  const spiel = spielJetzt();
  if (!spiel) return;
  starten(spiel);
  if (!wsOffen && !taktLaeuft) naechster(60);
 }

 const r = rahmen();
 if (r) r.addEventListener("load", () => setTimeout(brueckeAn, 80));
 setInterval(brueckeAn, 250);
 setTimeout(brueckeAn, 200);
})();
