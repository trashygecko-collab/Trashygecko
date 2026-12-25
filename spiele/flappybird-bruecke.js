/* Flappy Bird im Connector – Brücke zwischen servergeführtem Tisch und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung. Nur bei modus=online aktiv.

   Der Server führt Tisch, gemeinsamen Seed, Startzeit, Flugstand und
   Ergebnis. Beide Geräte rechnen ihren Flug lokal und schicken ihren
   Stand etwa alle 100 ms (sync); die Antwort enthält den neuesten
   Gesamtstand, der sofort ins Spiel wandert. Ein GET-Takt holt den Stand,
   wenn gerade nicht gesendet wird (Lobby, tot, Ergebnis, Wiederverbindung).
   Ist der Tisch weg (404), zeigt das Spiel die Verbindungs-Overlays; Solos
   bleiben davon unberührt. */
(function () {
 "use strict";

 const PFAD = /\/spiele\/arcade\/flappybird\/flappybird\.html$/;
 const TAKT_STILL = 700;
 const TAKT_ERSTE = 450;
 const TAKT_LOBBY = 420;
 const TAKT_SPIEL = 650;
 const TAKT_TOT = 350;
 const TAKT_ERGEBNIS = 350;
 const NETZ_FRIST = 2500;

 let taktTimer = 0;
 let tickLaeuft = false;
 let spielFenster = null;
 let gehoert = new WeakMap();
 let aktuell = null;       // letzte Serverantwort {game, du, jetzt}
 let hatteSpiel = false;
 let verloren = false;     // Tisch ist weg – nicht neu anlegen
 let letzteMeldung = "";
 let letzteRunde = "";
 let eigeneTot = false;
 let syncLaeuft = false;
 let syncWartend = null;
 let fehlerSerie = 0;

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
  try { api = w.FlappyBird; } catch (e) { return null; }
  if (!api || !api.bereit || typeof api.start !== "function") return null;
  return { api: api, fenster: w };
 }

 function melden(text) {
  const t = String(text || "");
  if (!t || t === letzteMeldung) return;
  letzteMeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Flappy Bird: " + t);
   else console.warn("Flappy Bird: " + t);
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

 /* Jede Anfrage hat eine Frist, damit ein hängender Ruf den Takt nicht
    dauerhaft blockiert. */
 function uhrJetzt() {
  return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
 }

 /* Serverzeit beim Empfang schätzen: Die Antwort trägt den Serverzeitpunkt
    kurz vor dem Absenden. Die halbe Laufzeit (RTT/2) gleicht die Leitung
    aus, damit beide Clients denselben Countdown und dieselbe Rennzeit-Basis
    verwenden. Die Rohwerte des Servers bleiben unverändert. */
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
  const url = "/api/flappybird?room=" + encodeURIComponent(raum) +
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

 function sitzVon(g, id) {
  if (!g || !Array.isArray(g.spieler)) return null;
  for (let i = 0; i < g.spieler.length; i++) {
   if (g.spieler[i] && g.spieler[i].id === id) return g.spieler[i];
  }
  return null;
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

 function startNoetig(sp, g, du) {
  let z = null;
  try { z = sp.api.zustand(); } catch (e) { return true; }
  if (!z || !z.online || !z.online.aktiv || z.online.rolle !== du) return true;
  if (g.status === "invited") {
   return !(z.phase === "lobby" && z.online.status === "invited");
  }
  if (g.status === "spiel") {
   if (z.online.status === "spiel" && z.online.seed === g.seed &&
       (z.phase === "spiel" || z.phase === "countdown" || z.phase === "tot" || z.phase === "pause")) return false;
   if (z.online.seed === g.seed && z.phase === "ergebnis") return false;
   return true;
  }
  if (g.status === "ergebnis") {
   if (z.online.seed === g.seed &&
       (z.phase === "ergebnis" || z.phase === "spiel" || z.phase === "countdown" || z.phase === "tot" || z.phase === "pause")) return false;
   return true;
  }
  return true;
 }

 function spielStarten(sp, antwort) {
  const g = antwort.game;
  const du = antwort.du;
  if (!g || (du !== "host" && du !== "guest")) return;
  if (!startNoetig(sp, g, du)) return;
  const ich = sitzVon(g, spielerId()) || sitzNachRolle(g, du);
  const partner = partnerSitz(g, du);
  const online = {
   status: g.status,
   seed: g.seed || 1,
   startAt: g.startAt || 0,
   eigeneId: ich ? ich.id : spielerId(),
   eigeneName: ich ? ich.name : "",
   partnerId: partner ? partner.id : "",
   partnerName: partner ? partner.name : "",
   partnerStil: partner && partner.stil ? partner.stil : "normal",
   rolle: du,
   jetzt: serverJetzt(antwort)
  };
  if (g.status === "spiel" && ich) {
   online.resume = {
    y: Number(ich.y) || 0,
    vy: Number(ich.vy) || 0,
    drall: Number(ich.drall) || 0,
    fluegel: Number(ich.fluegel) || 0,
    punkte: Number(ich.punkte) || 0,
    lebt: ich.lebt !== false,
    zeit: Number(ich.zeit) || 0
   };
  }
  try {
   const a = sp.api.start({ stil: thema(), online: online });
   if (!a || !a.ok) melden("Start: " + ((a && a.fehler) || "fehlgeschlagen"));
  } catch (e) { /* nächste Antwort versucht es erneut */ }
 }

 function spielWeg(sp, text) {
  if (verloren) return;
  verloren = true;
  aktuell = null;
  hatteSpiel = false;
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
   // Im Raum, aber nicht am Tisch: offenen Platz nehmen, sonst Hinweis.
   if (g.status === "invited" && !g.guestId) {
    ruf("join", {}, NETZ_FRIST).then(function (a) {
     if (a && a.game) wendeAn(a, sp);
    }).catch(function () { /* nächster Takt */ });
   } else {
    spielWeg(sp, "Du sitzt nicht an diesem Tisch.");
   }
   return;
  }
  if (aktuell && aktuell.game && aktuell.game.id === g.id && aktuell.game.status === "ergebnis" &&
      g.status !== "ergebnis" && g.seed === aktuell.game.seed && g.startAt === aktuell.game.startAt) {
   // Verspätete Antwort aus der gerade beendeten Runde.
   return;
  }
  hatteSpiel = true;
  verloren = false;
  aktuell = antwort;
  const runde = g.id + "|" + g.seed + "|" + g.startAt;
  if (runde !== letzteRunde) {
   letzteRunde = runde;
   eigeneTot = false;
   syncWartend = null;
  }
  spielStarten(sp, antwort);
  try {
   sp.api.aktion("onlineStand", { game: g, du: du, jetzt: serverJetzt(antwort) });
  } catch (e) { /* nächste Antwort */ }
  if (g.status === "ergebnis") melden("Ergebnis steht bereit.");
  else if (g.status === "spiel") melden("");
 }

 function syncSenden(daten) {
  if (!aktuell || !aktuell.game || aktuell.game.status !== "spiel") { console.log("BRIDGE syncSenden verworfen", daten && daten.lebt, aktuell && aktuell.game && aktuell.game.status, aktuell && aktuell.du); return; }
  const du = aktuell.du;
  if (du !== "host" && du !== "guest") { console.log("BRIDGE syncSenden kein Sitz", du); return; }
  syncWartend = Object.assign({}, daten, { id: spielerId() });
  if (syncLaeuft) return;
  syncSpuelen();
 }

 function syncSpuelen() {
  if (syncLaeuft || !syncWartend) return;
  if (!aktuell || !aktuell.game || aktuell.game.status !== "spiel") { syncWartend = null; return; }
  const sp = spielJetzt();
  if (!sp) { syncWartend = null; return; }
  const d = syncWartend;
  syncWartend = null;
  syncLaeuft = true;
  ruf("sync", d, NETZ_FRIST).then(function (antwort) {
   syncLaeuft = false;
   fehlerSerie = 0;
   if (antwort) wendeAn(antwort, sp);
   if (syncWartend) syncSpuelen();
  }, function (e) {
   syncLaeuft = false;
   if (e && e.status === 404) {
    if (hatteSpiel) spielWeg(sp, "Die Partie ist im Raum nicht mehr erreichbar.");
    return;
   }
   if (e && e.status === 403) { spielWeg(sp, "Du sitzt nicht mehr an diesem Tisch."); return; }
   if (e && e.status === 409) {
    // Runde ist vorbei oder der Server hat den Stand schon beendet –
    // Ergebnis sofort holen, statt bis zum nächsten GET-Takt zu warten.
    syncWartend = null;
    ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, sp); }).catch(function () {});
    return;
   }
   if (fehlerSerie++ === 0) melden("Verbindung wackelt – der Lauf geht lokal weiter.");
   if (syncWartend) syncSpuelen();
  });
 }

 function bindeFenster(sp) {
  let doc = null;
  try { doc = sp.fenster.document; } catch (e) { doc = null; }
  if (spielFenster === sp.fenster && doc && gehoert.get(sp.fenster) === doc) return;
  spielFenster = sp.fenster;
  if (taktTimer) { clearTimeout(taktTimer); taktTimer = 0; }
  aktuell = null; hatteSpiel = false; verloren = false;
  letzteMeldung = ""; letzteRunde = ""; eigeneTot = false;
  syncLaeuft = false; syncWartend = null; fehlerSerie = 0;
  if (!doc) return;
  gehoert.set(sp.fenster, doc);
  sp.fenster.addEventListener("flappybird:onlineSync", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (!d) return;
   if (d.lebt === false) eigeneTot = true;
   syncSenden(d);
  });
  sp.fenster.addEventListener("flappybird:onlineTot", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   eigeneTot = true;
   if (!d) return;
   syncSenden(Object.assign({}, d, { lebt: false, fertig: false }));
  });
  sp.fenster.addEventListener("flappybird:onlineStil", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (!d || !d.stil) return;
   const s = spielJetzt();
   if (!s) return;
   ruf("stil", { stil: d.stil }, NETZ_FRIST).then(function (antwort) {
    if (antwort) wendeAn(antwort, s);
   }, function (e) {
    if (e && (e.status === 409 || e.status === 404)) {
     ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, s); }).catch(function () {});
    } else if (fehlerSerie++ === 0) melden("Figur: " + (e && e.message ? e.message : "Verbindung"));
   });
  });
  sp.fenster.addEventListener("flappybird:onlineAufgeben", function () {
   const s = spielJetzt();
   if (!s) return;
   ruf("aufgeben", {}, NETZ_FRIST).then(function (antwort) {
    if (antwort) wendeAn(antwort, s);
   }, function (e) {
    if (e && (e.status === 409 || e.status === 404)) {
     ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, s); }).catch(function () {});
    } else melden("Aufgeben: " + (e && e.message ? e.message : "Verbindung"));
   });
  });
  sp.fenster.addEventListener("flappybird:onlineStarten", function () {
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
  sp.fenster.addEventListener("flappybird:onlineNochmal", function () {
   const s = spielJetzt();
   if (!s) return;
   ruf("start", {}, NETZ_FRIST).then(function (antwort) {
    if (antwort) wendeAn(antwort, s);
   }, function (e) {
    if (e && e.status === 409) {
     ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, s); }).catch(function () {});
    } else melden("Revanche: " + (e && e.message ? e.message : "Verbindung"));
   });
  });
  sp.fenster.addEventListener("flappybird:onlineVerlassen", function () {
   const s = spielJetzt();
   verloren = true;
   aktuell = null; hatteSpiel = false; syncWartend = null;
   ruf("leave", {}, 1200).catch(function () { /* Tisch darf schon weg sein */ });
   try {
    if (window.parent && window.parent !== window) {
     window.parent.postMessage(
      { tg: "spiel", art: "verlassen", hinweis: "Flappy Bird verlassen." },
      location.origin === "null" ? "*" : location.origin
     );
    }
   } catch (e) { /* egal */ }
   melden("Flappy Bird verlassen.");
   void s;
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
   // Keine Partie im Raum: einmal eröffnen; ist schon ein Tisch da, beitreten.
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

 async function tick() {
  if (tickLaeuft) return;
  tickLaeuft = true;
  let naechster = TAKT_STILL;
  try {
   const sp = spielJetzt();
   if (!sp) {
    spielFenster = null;
    naechster = 600;
    return;
   }
   bindeFenster(sp);
   if (verloren) { naechster = 1500; return; }
   if (!aktuell || !aktuell.game) {
    naechster = TAKT_ERSTE;
    await ersteVerbindung(sp);
    return;
   }
   const g = aktuell.game;
   const du = aktuell.du;
   const ich = sitzNachRolle(g, du);
   const tot = eigeneTot || (ich && ich.lebt === false);
   if (g.status === "invited") naechster = TAKT_LOBBY;
   else if (g.status === "spiel") naechster = tot ? TAKT_TOT : TAKT_SPIEL;
   else if (g.status === "ergebnis") naechster = TAKT_ERGEBNIS;
   else naechster = TAKT_LOBBY;
   try {
    const antwort = await ruf("", null, NETZ_FRIST);
    if (antwort) wendeAn(antwort, sp);
   } catch (e) {
    if (e && e.status === 404) {
     if (hatteSpiel) spielWeg(sp, "Die Partie ist im Raum nicht mehr erreichbar.");
     else { aktuell = null; naechster = TAKT_ERSTE; }
    } else {
     if (fehlerSerie++ === 0) melden("Verbindung wackelt – der Stand bleibt stehen.");
     naechster = Math.min(950, naechster + 200);
    }
   }
  } catch (e) {
   naechster = Math.min(950, TAKT_STILL);
  } finally {
   tickLaeuft = false;
   if (taktTimer) clearTimeout(taktTimer);
   taktTimer = setTimeout(tick, naechster);
  }
 }

 function start() {
  if (taktTimer) clearTimeout(taktTimer);
  taktTimer = setTimeout(tick, 250);
 }

 if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
 else start();
})();
