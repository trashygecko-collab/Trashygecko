/* Gecko Shooter im Connector – Brücke zwischen servergeführtem Tisch und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung. Nur bei modus=online aktiv.

   Der Server führt Tisch, Status, Punkte, Teamwertung und Schüsse.
   Der Gastgeber führt das gemeinsame Feld mit Zielen und beiden Spielern und
   schickt den Stand (sync); das Gastgerät schickt Zielposition und Schüsse.
   Die Antwort enthält den neuesten Stand, der sofort ins Spiel wandert. Ein
   GET-Takt holt den Stand, wenn gerade nicht gesendet wird (Lobby, Ergebnis,
   Wiederverbindung). Ist der Tisch weg (404), zeigt das Spiel die
   Verbindungs-Overlays; Solos bleiben davon unberührt. */
(function () {
 "use strict";

 const PFAD = /\/spiele\/arcade\/gecko-shooter\/gecko-shooter\.html$/;
 const TAKT_STILL = 700;
 const TAKT_ERSTE = 450;
 const TAKT_LOBBY = 420;
 const TAKT_SPIEL = 450;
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
 let syncLaeuft = false;
 let syncWartend = null;
 let syncAktionen = [];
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
  try { api = w.GeckoShooter; } catch (e) { return null; }
  if (!api || !api.bereit || typeof api.start !== "function") return null;
  return { api: api, fenster: w };
 }

 function melden(text) {
  const t = String(text || "");
  if (!t || t === letzteMeldung) return;
  letzteMeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Gecko Shooter: " + t);
   else console.warn("Gecko Shooter: " + t);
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
  const url = "/api/geckoshooter?room=" + encodeURIComponent(raum) +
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
    eigeneId: ich ? ich.id : spielerId(),
    eigeneName: ich ? ich.name : "",
    partnerId: partner ? partner.id : "",
    partnerName: partner ? partner.name : "",
    jetzt: serverJetzt(antwort)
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
 }

 function syncSenden(daten) {
  if (!aktuell || !aktuell.game || aktuell.game.status !== "spiel") return;
  const du = aktuell.du;
  if (du !== "host" && du !== "guest") return;
  const neu = Object.assign({}, daten, { id: spielerId() });
  /* Schuss-, Nachlade- und Waffenaktionen kommen in eine Warteschlange, damit
     keine Aktion verloren geht, während ein Sync noch unterwegs ist. Zielmeldungen
     werden dagegen auf den neuesten Stand zusammengefasst. */
  if (neu.schussSeq !== undefined || neu.schussArt !== undefined) {
   syncAktionen.push(neu);
   if (syncAktionen.length > 24) syncAktionen.splice(0, syncAktionen.length - 24);
   if (!syncLaeuft) syncSpuelen();
   return;
  }
  if (syncLaeuft && syncWartend) {
   syncWartend = Object.assign({}, syncWartend, neu);
   return;
  }
  syncWartend = neu;
  if (syncLaeuft) return;
  syncSpuelen();
 }

 function syncSpuelen() {
  if (syncLaeuft) return;
  if (!aktuell || !aktuell.game || aktuell.game.status !== "spiel") { syncWartend = null; syncAktionen = []; return; }
  const sp = spielJetzt();
  if (!sp) { syncWartend = null; syncAktionen = []; return; }
  let d = null;
  if (syncAktionen.length) d = syncAktionen.shift();
  else if (syncWartend) { d = syncWartend; syncWartend = null; }
  else return;
  syncLaeuft = true;
  ruf("sync", d, NETZ_FRIST).then(function (antwort) {
   syncLaeuft = false;
   fehlerSerie = 0;
   if (antwort) wendeAn(antwort, sp);
   if (syncAktionen.length || syncWartend) syncSpuelen();
  }, function (e) {
   syncLaeuft = false;
   if (e && e.status === 404) {
    if (hatteSpiel) spielWeg(sp, "Die Partie ist im Raum nicht mehr erreichbar.");
    return;
   }
   if (e && e.status === 403) { spielWeg(sp, "Du sitzt nicht mehr an diesem Tisch."); return; }
   if (e && e.status === 409) {
    syncWartend = null;
    syncAktionen = [];
    ruf("", null, NETZ_FRIST).then(function (a) { if (a) wendeAn(a, sp); }).catch(function () {});
    return;
   }
   if (fehlerSerie++ === 0) melden("Verbindung wackelt – der Stand bleibt stehen.");
   if (syncAktionen.length || syncWartend) setTimeout(syncSpuelen, 300);
  });
 }

 function bindeFenster(sp) {
  let doc = null;
  try { doc = sp.fenster.document; } catch (e) { doc = null; }
  if (spielFenster === sp.fenster && doc && gehoert.get(sp.fenster) === doc) return;
  spielFenster = sp.fenster;
  if (taktTimer) { clearTimeout(taktTimer); taktTimer = 0; }
  aktuell = null; hatteSpiel = false; verloren = false;
  letzteMeldung = ""; syncLaeuft = false; syncWartend = null; fehlerSerie = 0;
  if (!doc) return;
  gehoert.set(sp.fenster, doc);
  sp.fenster.addEventListener("geckoshooter:onlineSync", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (d) syncSenden(d);
  });
  sp.fenster.addEventListener("geckoshooter:onlineStarten", function () {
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
  sp.fenster.addEventListener("geckoshooter:onlineNochmal", function () {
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
  sp.fenster.addEventListener("geckoshooter:onlineVerlassen", function () {
   verloren = true;
   aktuell = null; hatteSpiel = false; syncWartend = null; syncAktionen = [];
   ruf("leave", {}, 1200).catch(function () { /* Tisch darf schon weg sein */ });
   try {
    if (window.parent && window.parent !== window) {
     window.parent.postMessage(
      { tg: "spiel", art: "verlassen", hinweis: "Gecko Shooter verlassen." },
      location.origin === "null" ? "*" : location.origin
     );
    }
   } catch (e) { /* egal */ }
   melden("Gecko Shooter verlassen.");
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
   if (g.status === "invited") naechster = TAKT_LOBBY;
   else if (g.status === "spiel") naechster = TAKT_SPIEL;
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
