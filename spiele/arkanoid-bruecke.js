/* Arkanoid im Connector – Brücke zwischen servergeführtem Tisch und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung. Nur bei modus=online aktiv.

   Der Gastgeber führt die gemeinsame Simulation für beide Schläger, Bälle,
   Steine, Extras, Punkte und Leben. Über den Echtzeitkanal
   (/api/arkanoid/kanal) schickt er kompakte Zustände (30 Hz) und seltene
   Schlüsselbilder (1 Hz); der Gast schickt nur Zielposition und Aktionen.
   Ein HTTP-Takt führt Lobby, Start, Ergebnis und Wiederverbindung. Ist der
   Tisch weg (404), zeigt das Spiel das Hinweis-Overlay; Solos bleiben
   unberührt. */
(function () {
 "use strict";

 const PFAD = /\/spiele\/arcade\/arkanoid\/arkanoid\.html$/;
 const TAKT_STILL = 800;
 const TAKT_ERSTE = 450;
 const TAKT_LOBBY = 420;
 const TAKT_SPIEL = 650;
 const TAKT_SPIEL_WS = 1500;
 const TAKT_ERGEBNIS = 400;
 const NETZ_FRIST = 2500;

 let taktTimer = 0;
 let tickLaeuft = false;
 let spielFenster = null;
 let gehoert = new WeakMap();
 let aktuell = null;       // letzte Serverantwort {game, du, jetzt}
 let hatteSpiel = false;
 let verloren = false;     // Tisch ist weg – nicht neu anlegen
 let letzteMeldung = "";
 let fehlerSerie = 0;

 let ws = null;
 let wsOffen = false;
 let wsLetzteNachricht = 0;
 let wsVersuche = 0;
 let wsZuletzt = 0;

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
  try {
   pfad = w.location.pathname || "";
   suche = w.location.search || "";
  } catch (e) { return null; }
  if (!PFAD.test(pfad)) return null;
  const p = new URLSearchParams(suche);
  if ((p.get("modus") || "").toLowerCase() !== "online") return null;
  let api = null;
  try { api = w.Arkanoid; } catch (e) { return null; }
  if (!api || !api.bereit || typeof api.start !== "function") return null;
  return { api: api, fenster: w };
 }

 function melden(text) {
  const t = String(text || "");
  if (!t || t === letzteMeldung) return;
  letzteMeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Arkanoid: " + t);
   else console.warn("Arkanoid: " + t);
  } catch (e) { /* Meldung ist Beiwerk */ }
 }

 function thema() {
  try {
   if (window.TGStil && typeof TGStil.lokal === "function") {
    const s = TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
    if (["normal", "maedchen", "buben"].indexOf(s) >= 0) return s;
   }
   if (typeof stilFuerSpiel === "function") return stilFuerSpiel();
  } catch (e) { /* Stil ist Beiwerk */ }
  return "normal";
 }

 function uhrJetzt() {
  return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
 }

 function serverJetzt(antwort) {
  const roh = Number(antwort && antwort.jetzt);
  if (isFinite(roh) && roh > 0) {
   return roh + Math.max(0, Number(antwort && antwort._rttMs) || 0) / 2;
  }
  return Date.now();
 }

 async function ruf(aktion, daten, frist) {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) throw new Error("Kein Raum");
  const url = "/api/arkanoid?room=" + encodeURIComponent(raum) +
   "&id=" + encodeURIComponent(spieler) +
   (aktion ? "&action=" + encodeURIComponent(aktion) : "");
  const opt = { method: aktion ? "POST" : "GET", cache: "no-store" };
  if (aktion) {
   opt.headers = { "Content-Type": "application/json" };
   opt.body = JSON.stringify(Object.assign({ id: spieler }, daten || {}));
  }
  const steuerung = typeof AbortController !== "undefined" ? new AbortController() : null;
  let uhr = 0;
  if (steuerung) {
   opt.signal = steuerung.signal;
   uhr = setTimeout(function () { try { steuerung.abort(); } catch (e) {} }, frist || NETZ_FRIST);
  }
  const start = uhrJetzt();
  try {
   const r = await fetch(url, opt);
   const text = await r.text();
   const rtt = Math.max(0, uhrJetzt() - start);
   let d = null;
   try { d = text ? JSON.parse(text) : null; } catch (e) { /* unten */ }
   if (!r.ok) {
    const fehler = new Error(String((d && (d.fehler || d.error)) || text || "Fehler " + r.status).trim());
    fehler.status = r.status;
    throw fehler;
   }
   if (d && typeof d === "object" && !Array.isArray(d)) d._rttMs = rtt;
   return d;
  } catch (e) {
   if (e && e.name === "AbortError") {
    const f = new Error("Zeitüberschreitung");
    f.status = 0;
    throw f;
   }
   throw e;
  } finally {
   if (uhr) clearTimeout(uhr);
  }
 }

 function sitzNachRolle(g, rolle) {
  if (!g || !Array.isArray(g.spieler)) return null;
  for (let i = 0; i < g.spieler.length; i++) {
   if (g.spieler[i] && g.spieler[i].rolle === rolle) return g.spieler[i];
  }
  return null;
 }

 function partnerSitz(g, du) {
  if (!g || !Array.isArray(g.spieler)) return null;
  for (let i = 0; i < g.spieler.length; i++) {
   const s = g.spieler[i];
   if (s && s.rolle !== du) return s;
  }
  return null;
 }

 function spielStarten(sp, antwort) {
  const g = antwort.game;
  const du = antwort.du;
  if (!g || (du !== "host" && du !== "guest")) return;
  let z = null;
  try { z = sp.api.zustand(); } catch (e) { z = null; }
  if (!z || !z.online || !z.online.aktiv || z.online.rolle !== du) {
   const ich = sitzNachRolle(g, du);
   const partner = partnerSitz(g, du);
   const online = {
    rolle: du,
    eigeneName: ich ? ich.name : "",
    partnerName: partner ? partner.name : "",
    partnerId: partner ? partner.id : ""
   };
   try {
    const a = sp.api.start({ stil: thema(), online: online });
    if (!a || !a.ok) melden("Start: " + ((a && a.fehler) || "fehlgeschlagen"));
   } catch (e) { /* nächste Antwort versucht es erneut */ }
  }
 }

 function spielWeg(sp, text) {
  if (verloren) return;
  verloren = true;
  aktuell = null;
  hatteSpiel = false;
  kanalSchliessen();
  try {
   if (sp && sp.api) sp.api.aktion("onlineWeg", { text: text || "Die Partie ist im Raum nicht mehr erreichbar." });
  } catch (e) { /* Overlay ist Beiwerk */ }
  melden("Die Partie wurde beendet.");
 }

 function wendeAn(antwort, sp) {
  if (!antwort || !antwort.game) return;
  const g = antwort.game;
  const du = antwort.du;
  if (du !== "host" && du !== "guest") {
   // Im Raum, aber nicht am Tisch: offenen Platz nehmen, sonst hinweisen.
   if (g.status === "invited" && !g.guestId) {
    ruf("join", {}, NETZ_FRIST).then(function (a) {
     if (a && a.game) wendeAn(a, sp);
    }).catch(function () { /* nächster Takt */ });
   } else {
    spielWeg(sp, "Du sitzt nicht an diesem Tisch.");
   }
   return;
  }
  const rev = Number(g.rev) || 0;
  if (aktuell && aktuell.game && aktuell.game.id === g.id) {
   const altRev = Number(aktuell.game.rev) || 0;
   if (rev && altRev && rev < altRev) return;
  }
  hatteSpiel = true;
  verloren = false;
  aktuell = antwort;
  spielStarten(sp, antwort);
  try {
   sp.api.aktion("onlineStand", { game: g, du: du, jetzt: serverJetzt(antwort) });
  } catch (e) { /* nächste Antwort */ }
  if (g.status === "ergebnis") melden("Ergebnis steht bereit.");
  else if (g.status === "spiel") melden("");
  if (!ws && !verloren) kanalVerbinden();
 }

 /* ------------------------------------------------------ Echtzeitkanal (WS) */
 function wsToken() {
  try { return localStorage.getItem("tg-token:" + raumId() + ":" + spielerId()) || ""; } catch (e) { return ""; }
 }

 function wsUrl() {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) return "";
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return proto + "//" + location.host + "/api/arkanoid/kanal?room=" +
   encodeURIComponent(raum) + "&id=" + encodeURIComponent(spieler) +
   "&token=" + encodeURIComponent(wsToken());
 }

 function wsSendeText(text) {
  if (!wsOffen || !ws) return false;
  if (!aktuell || !aktuell.game) return false;
  try { ws.send(text); return true; } catch (e) { return false; }
 }

 function wsSendeObjekt(obj) {
  if (!obj) return false;
  let text = "";
  try { text = JSON.stringify(obj); } catch (e) { return false; }
  return wsSendeText(text);
 }

 function kanalSchliessen() {
  wsOffen = false;
  const alt = ws;
  ws = null;
  if (alt) { try { alt.close(); } catch (e) {} }
 }

 function kanalVerbinden() {
  if (ws || verloren) return;
  if (!raumId() || !spielerId()) return;
  const url = wsUrl();
  if (!url) return;
  let v = null;
  try { v = new WebSocket(url); } catch (e) { return; }
  ws = v;
  wsZuletzt = uhrJetzt();
  v.addEventListener("open", function () {
   if (ws !== v) return;
   wsOffen = true;
   wsLetzteNachricht = uhrJetzt();
   wsVersuche = 0;
  });
  v.addEventListener("message", function (ev) {
   if (ws !== v) return;
   wsLetzteNachricht = uhrJetzt();
   let d = null;
   try { d = JSON.parse(ev.data); } catch (e) { return; }
   if (!d || typeof d !== "object") return;
   const sp = spielJetzt();
   if (!sp) {
    // Rahmen noch nicht bereit: Kanal neu öffnen, sobald das Spiel da ist,
    // damit der Handschlag (Schlüsselbild/Stand) sicher ankommt.
    kanalSchliessen();
    wsVersuche = 0;
    wsZuletzt = 0;
    return;
   }
   if (d.t === "hb") {
    try { sp.api.aktion("onlineKanal", { nachricht: d }); } catch (e) {}
    return;
   }
   try { sp.api.aktion("onlineKanal", { nachricht: d }); } catch (e) {
    melden("Kanal: " + (e && e.message ? e.message : "Fehler"));
   }
   if (d.t === "h" && (d.st === "spiel" || d.st === "ergebnis")) {
    // Der HTTP-Takt liest den Tischstand; der Kanal liefert Zustand und Eingaben.
    if (!aktuell || !aktuell.game) naechster(30);
   }
  });
  v.addEventListener("close", function () {
   if (ws !== v) return;
   wsOffen = false;
   ws = null;
   wsVersuche++;
   wsZuletzt = uhrJetzt();
   if (!verloren) naechster(Math.min(3000, 220 * wsVersuche));
  });
  v.addEventListener("error", function () {
   if (ws === v) { try { v.close(); } catch (e) {} }
  });
 }

 // Wachhund: bleibt der Heartbeat aus, Kanal schließen und neu verbinden.
 setInterval(function () {
  if (!wsOffen || !ws) return;
  if (uhrJetzt() - wsLetzteNachricht <= 3800) return;
  const alt = ws;
  wsOffen = false;
  ws = null;
  wsVersuche++;
  wsZuletzt = uhrJetzt();
  try { alt.close(); } catch (e) {}
  if (!verloren && !taktLaeuft) naechster(Math.min(2500, 220 * wsVersuche));
 }, 600);

 /* ------------------------------------------------------- Ereignisse aus dem Spiel */
 function bindeFenster(sp) {
  let doc = null;
  try { doc = sp.fenster.document; } catch (e) { doc = null; }
  if (spielFenster === sp.fenster && doc && gehoert.get(sp.fenster) === doc) return;
  spielFenster = sp.fenster;
  if (taktTimer) { clearTimeout(taktTimer); taktTimer = 0; }
  aktuell = null; hatteSpiel = false; verloren = false;
  letzteMeldung = ""; fehlerSerie = 0;
  kanalSchliessen();
  if (!doc) return;
  gehoert.set(sp.fenster, doc);
  const fenster = sp.fenster;
  fenster.addEventListener("arkanoid:onlineSync", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (d) wsSendeObjekt(d);
  });
  fenster.addEventListener("arkanoid:onlineKeyframe", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (d) wsSendeObjekt({ t: "k", d: d });
  });
  fenster.addEventListener("arkanoid:onlineEingabe", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (!d) return;
   wsSendeObjekt({
    t: "i",
    x: typeof d.x === "number" && isFinite(d.x) ? d.x : undefined,
    a: typeof d.a === "string" ? d.a : undefined
   });
  });
  fenster.addEventListener("arkanoid:onlineStarten", function () {
   const s = spielJetzt();
   if (!s) return;
   ruf("start", {}, NETZ_FRIST).then(function (antwort) {
    if (antwort) wendeAn(antwort, s);
   }, function (e) {
    if (e && e.status === 409) {
     ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, s); }).catch(function () {});
    } else melden("Start: " + (e && e.message ? e.message : "Verbindung"));
   });
  });
  fenster.addEventListener("arkanoid:onlineNochmal", function () {
   const s = spielJetzt();
   if (!s) return;
   ruf("start", {}, NETZ_FRIST).then(function (antwort) {
    if (antwort) wendeAn(antwort, s);
   }, function (e) {
    if (e && e.status === 409) {
     ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, s); }).catch(function () {});
    } else melden("Neue Partie: " + (e && e.message ? e.message : "Verbindung"));
   });
  });
  fenster.addEventListener("arkanoid:onlineVerlassen", function () {
   verloren = true;
   aktuell = null; hatteSpiel = false;
   kanalSchliessen();
   ruf("leave", {}, 1200).catch(function () { /* Tisch darf schon weg sein */ });
   try {
    if (window.parent && window.parent !== window) {
     window.parent.postMessage(
      { tg: "spiel", art: "verlassen", hinweis: "Arkanoid verlassen." },
      location.origin === "null" ? "*" : location.origin
     );
    }
   } catch (e) { /* egal */ }
   melden("Arkanoid verlassen.");
  });
 }

 function ersteVerbindung(sp) {
  return ruf("", null, NETZ_FRIST).then(function (antwort) {
   if (antwort) { wendeAn(antwort, sp); return; }
  }, function (e) {
   if (!(e && e.status === 404)) {
    if (fehlerSerie++ === 0) melden("Verbindung wackelt – warte auf den Tisch.");
    return;
   }
   return ruf("create", {}, NETZ_FRIST).then(function (a) {
    if (a && a.game) { wendeAn(a, sp); melden("Tisch eröffnet – warte auf einen Mitspieler …"); }
   }, function (e2) {
    if (e2 && e2.status === 409) {
     return ruf("join", {}, NETZ_FRIST).then(function (a) {
      if (a && a.game) wendeAn(a, sp);
     }, function (e3) {
      if (e3 && e3.status === 404) return;
      return ruf("", null, NETZ_FRIST).then(function (a) {
       if (a) wendeAn(a, sp);
      }, function () {
       if (fehlerSerie++ === 0) melden("Tisch nicht erreichbar – versuche es weiter.");
      });
     });
    }
    if (e2 && e2.status !== 404 && fehlerSerie++ === 0) melden("Tisch konnte nicht eröffnet werden.");
   });
  });
 }

 function naechster(ms) {
  if (taktTimer) clearTimeout(taktTimer);
  taktTimer = setTimeout(tick, ms);
 }

 async function tick() {
  if (tickLaeuft) return;
  tickLaeuft = true;
  let naechsterTakt = TAKT_STILL;
  try {
   const sp = spielJetzt();
   if (!sp) {
    if (spielFenster) {
     spielFenster = null;
     kanalSchliessen();
     aktuell = null; hatteSpiel = false; verloren = false;
    }
    naechsterTakt = 600;
    return;
   }
   bindeFenster(sp);
   if (verloren) { naechsterTakt = 1500; return; }
   if (!aktuell || !aktuell.game) {
    naechsterTakt = TAKT_ERSTE;
    await ersteVerbindung(sp);
    return;
   }
   // Erst nach dem HTTP-Stand verbinden: so ist das Spiel im Rahmen bereits
   // auf online gestartet, bevor der Handschlag eintrifft.
   if (!ws && uhrJetzt() - wsZuletzt > Math.min(3000, 220 * Math.max(1, wsVersuche))) kanalVerbinden();
   const g = aktuell.game;
   if (g.status === "invited") naechsterTakt = TAKT_LOBBY;
   else if (g.status === "spiel") naechsterTakt = wsOffen ? TAKT_SPIEL_WS : TAKT_SPIEL;
   else if (g.status === "ergebnis") naechsterTakt = TAKT_ERGEBNIS;
   else naechsterTakt = TAKT_LOBBY;
   try {
    const antwort = await ruf("", null, NETZ_FRIST);
    if (antwort) wendeAn(antwort, sp);
   } catch (e) {
    if (e && e.status === 404) {
     if (hatteSpiel) spielWeg(sp, "Die Partie ist im Raum nicht mehr erreichbar.");
     else { aktuell = null; naechsterTakt = TAKT_ERSTE; }
    } else if (e && e.status === 403) {
     spielWeg(sp, "Du sitzt nicht mehr an diesem Tisch.");
    } else {
     if (fehlerSerie++ === 0) melden("Verbindung wackelt – der Stand bleibt stehen.");
     naechsterTakt = Math.min(1200, naechsterTakt + 250);
    }
   }
  } catch (e) {
   naechsterTakt = Math.min(1200, TAKT_STILL);
  } finally {
   tickLaeuft = false;
   naechster(naechsterTakt);
  }
 }

 function start() {
  if (taktTimer) clearTimeout(taktTimer);
  naechster(220);
 }

 if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
 else start();
})();
