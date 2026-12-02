/* Gecko Reborn im Connector – Brücke zwischen servergeführtem Tisch und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung. Nur bei modus=online aktiv.

   Der Host rechnet die Welt und schickt seinen Stand; der Gast schickt nur
   seine Eingabe. Beide behalten ihre eigenen dauerhaften Werte: Der Host
   bekommt die Werte des Gasts beim Start, der Gast bekommt die Werte des
   Hosts für die Anzeige. */
(function () {
 "use strict";

 const TAKT_SPIEL = 70;
 const TAKT_LOBBY = 500;
 const PFAD = /\/spiele\/arcade\/gecko-reborn\/gecko-reborn\.html$/;

 let taktTimer = 0;
 let tickLaeuft = false;
 let spielFenster = null;
 let gehoert = new WeakSet();
 let aktuell = null; // letzte Serverantwort {game, du}
 let letzteMeldung = "";
 let letzterRev = -1;
 let letzterSeq = 0;
 let letzterStand = 0;
 let startVersucht = false;
 let profilFuer = "";
 let hatteSpiel = false;
 let eingabeWartend = null;
 let eingabeLaeuft = false;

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
  } catch (e) {
   return null;
  }
  if (!PFAD.test(pfad)) return null;
  const p = new URLSearchParams(suche);
  if ((p.get("modus") || "").toLowerCase() !== "online") return null;
  const api = w.GeckoReborn;
  if (!api || !api.bereit || typeof api.start !== "function") return null;
  return { api: api, fenster: w };
 }

 function melden(text) {
  const t = String(text || "");
  if (!t || t === letzteMeldung) return;
  letzteMeldung = t;
  try {
   if (typeof tttStatus === "function") tttStatus("Gecko Reborn: " + t);
   else console.warn("Gecko Reborn: " + t);
  } catch (e) { /* Meldung ist Beiwerk */ }
 }

 async function ruf(aktion, daten) {
  const raum = raumId(), spieler = spielerId();
  if (!raum || !spieler) throw new Error("Kein Raum");
  const url = "/api/geckoreborn?room=" + encodeURIComponent(raum) +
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
  try { d = text ? JSON.parse(text) : null; } catch (e) { /* unten */ }
  if (!r.ok) {
   const fehler = new Error(String((d && (d.fehler || d.error)) || text || "Fehler " + r.status).trim());
   fehler.status = r.status;
   throw fehler;
  }
  return d;
 }

 function profilSenden(sp) {
  if (!aktuell || !aktuell.game) return Promise.resolve(false);
  const g = aktuell.game;
  const rolle = aktuell.du;
  if (rolle !== "host" && rolle !== "guest") return Promise.resolve(false);
  const schluessel = raumId() + "|" + spielerId() + "|" + (g.id || "") + "|" + rolle;
  if (profilFuer === schluessel) return Promise.resolve(true);
  let e;
  try { e = sp.api.einstellungen(); } catch (err) { return Promise.resolve(false); }
  const z = sp.api.zustand();
  const skills = z && z.meta && z.meta.skills ? z.meta.skills : {};
  profilFuer = schluessel;
  return ruf("settings", { begleiter: e.begleiter || "", skills: skills, stufe: e.stufe, stil: e.stil })
   .then(function () { return true; })
   .catch(function () { profilFuer = ""; return false; });
 }

 function starteSpiel(sp, g, rolle) {
  if (!sp || !g || (rolle !== "host" && rolle !== "guest")) return false;
  if (startVersucht) return true;
  let z;
  try { z = sp.api.zustand(); } catch (e) { return false; }
  if (z && z.online && z.online.seed && z.online.seed !== g.seed) startVersucht = false;
  // Derselbe Lauf läuft schon: nichts doppelt starten. Ein neuer Seed nach
  // "Nochmal" darf dagegen auch aus dem Ergebnisbildschirm starten.
  if (z && z.phase === "spiel" && z.online && z.online.aktiv && z.online.seed === g.seed) return true;
  let e;
  try { e = sp.api.einstellungen(); } catch (err) { return false; }
  const online = {
   rolle: rolle,
   partnerName: rolle === "host" ? g.guestName : g.hostName,
   partnerBegleiter: rolle === "host" ? g.guestBegleiter : g.hostBegleiter,
   partnerSkills: rolle === "host" ? g.guestSkills : g.hostSkills,
   seed: g.seed || 1
  };
  const konfig = {
   stufe: g.stufe || e.stufe || "normal",
   stil: g.stil || e.stil || "normal",
   begleiter: e.begleiter || "",
   online: online
  };
  startVersucht = true;
  try {
   const a = sp.api.start(konfig);
   if (a && a.ok) {
    melden(rolle === "host" ? "Koop gestartet – viel Glück!" : "Mit " + (g.hostName || "dem Host") + " verbunden.");
    return true;
   }
  } catch (err) { /* erneut im nächsten Takt */ }
  startVersucht = false;
  return false;
 }

 async function neueRundeStarten() {
  const sp = spielJetzt();
  if (!sp) return;
  try {
   let antwort = await ruf();
   if (!antwort || !antwort.game || antwort.du !== "host") return;
   aktuell = antwort;
   if (antwort.game.status === "ergebnis") {
    const neu = await ruf("reset", {});
    if (!neu || !neu.game) return;
    aktuell = neu;
    startVersucht = false;
    profilFuer = "";
   }
   await starten();
  } catch (e) {
   melden("Neue Runde: " + (e && e.message ? e.message : "Verbindung"));
  }
 }

 async function starten() {
  const sp = spielJetzt();
  if (!sp) return;
  let antwort;
  try { antwort = await ruf(); } catch (e) { return; }
  if (!antwort || !antwort.game) return;
  aktuell = antwort;
  const g = antwort.game;
  const rolle = antwort.du;
  if (rolle !== "host") {
   if (rolle === "guest") {
    await profilSenden(sp);
    melden("Warte auf den Start des Hosts …");
   } else {
    melden("Du sitzt noch nicht an diesem Tisch – im Connector mitspielen.");
   }
   return;
  }
  if (g.status === "invited" && !g.guestId) {
   melden("Warte auf einen Mitspieler …");
   return;
  }
  if (g.status === "invited") {
   const e = sp.api.einstellungen();
   const z = sp.api.zustand();
   try {
    await ruf("settings", { begleiter: e.begleiter || "", skills: z.meta.skills || {}, stufe: e.stufe, stil: e.stil });
    const a = await ruf("start", { stufe: e.stufe, stil: e.stil });
    if (a && a.game) aktuell = a;
   } catch (err) {
    melden("Start: " + (err && err.message ? err.message : "Verbindung"));
    return;
   }
  }
  if (aktuell && aktuell.game) starteSpiel(sp, aktuell.game, "host");
 }

 function merkeFenster(sp) {
  if (!sp || spielFenster === sp.fenster) return;
  spielFenster = sp.fenster;
  letzterRev = -1;
  letzterSeq = 0;
  letzterStand = 0;
  startVersucht = false;
  profilFuer = "";
  hatteSpiel = false;
  eingabeWartend = null;
  eingabeLaeuft = false;
  melden("");
  if (gehoert.has(sp.fenster)) return;
  gehoert.add(sp.fenster);
  sp.fenster.addEventListener("geckoreborn:onlineStarten", function () {
   startVersucht = false;
   neueRundeStarten();
  });
  sp.fenster.addEventListener("geckoreborn:onlineEingabe", function (ev) {
   const d = ev && ev.detail ? ev.detail : null;
   if (d) eingabeMerken(d);
  });
 }

 function eingabeMerken(d) {
  if (!d) return;
  if (!eingabeWartend) {
   eingabeWartend = { x: d.x, y: d.y, winkel: d.winkel, angriff: false, spezial: false, ausweichen: false };
  }
  eingabeWartend.x = Number(d.x) || 0;
  eingabeWartend.y = Number(d.y) || 0;
  eingabeWartend.winkel = Number(d.winkel) || 0;
  eingabeWartend.angriff = Boolean(eingabeWartend.angriff || d.angriff);
  eingabeWartend.spezial = Boolean(eingabeWartend.spezial || d.spezial);
  eingabeWartend.ausweichen = Boolean(eingabeWartend.ausweichen || d.ausweichen);
  eingabeSenden();
 }

 async function eingabeSenden() {
  if (eingabeLaeuft || !eingabeWartend) return;
  if (!aktuell || aktuell.du !== "guest" || !aktuell.game || aktuell.game.status !== "spiel") return;
  const d = eingabeWartend;
  eingabeWartend = null;
  eingabeLaeuft = true;
  try {
   await ruf("input", d);
  } catch (e) { /* nächste Eingabe kommt bestimmt */ }
  eingabeLaeuft = false;
  if (eingabeWartend) setTimeout(eingabeSenden, 16);
 }

 function standSenden(sp) {
  if (!sp || !aktuell || aktuell.du !== "host") return Promise.resolve();
  if (aktuell.game.status !== "spiel" && aktuell.game.status !== "ergebnis") return Promise.resolve();
  const jetzt = Date.now();
  if (jetzt - letzterStand < TAKT_SPIEL) return Promise.resolve();
  let z;
  try { z = sp.api.zustand(); } catch (e) { return Promise.resolve(); }
  if (!z || !z.stand) return Promise.resolve();
  letzterStand = jetzt;
  return ruf("snapshot", { stand: z.stand }).catch(function () { /* Takt holt es nach */ });
 }

 async function tick() {
  if (tickLaeuft) return;
  tickLaeuft = true;
  let naechster = TAKT_LOBBY;
  try {
   const sp = spielJetzt();
   if (!sp) {
    spielFenster = null;
    naechster = 650;
    return;
   }
   merkeFenster(sp);
   naechster = TAKT_SPIEL;
   let antwort;
   try {
    antwort = await ruf();
   } catch (e) {
    if (e && e.status === 404) {
     if (hatteSpiel) {
      if (aktuell && aktuell.du === "host") {
       try { sp.api.aktion("onlinePartnerWeg", {}); } catch (err) { /* egal */ }
       melden("Mitspieler ist gegangen – du kämpfst allein weiter.");
      } else {
       try { sp.api.stop(); } catch (err) { /* egal */ }
       melden("Verbindung zum Host beendet.");
      }
      hatteSpiel = false;
      aktuell = null;
     }
    }
    return;
   }
   if (!antwort || !antwort.game) return;
   hatteSpiel = true;
   aktuell = antwort;
   const g = antwort.game;
   const rolle = antwort.du;
   if (g.status === "invited") {
    naechster = TAKT_LOBBY;
    if (rolle === "host") {
     if (g.guestId) await profilSenden(sp);
     if (!g.guestId) melden("Warte auf einen Mitspieler …");
    } else if (rolle === "guest") {
     await profilSenden(sp);
     melden("Warte auf den Start des Hosts …");
    }
    return;
   }
   if (g.status === "spiel") {
    if (rolle === "host") {
     starteSpiel(sp, g, "host");
    } else if (rolle === "guest") {
     starteSpiel(sp, g, "guest");
    }
    if (g.input && Number(g.input.seq) > letzterSeq) {
     letzterSeq = Number(g.input.seq) || 0;
     if (rolle === "host") {
      try { sp.api.aktion("onlineEingabe", g.input); } catch (e) { /* Host läuft weiter */ }
     }
    }
    if (rolle === "host") await standSenden(sp);
    if (rolle === "guest" && g.snapshot && Number(g.rev) > letzterRev) {
     letzterRev = Number(g.rev) || 0;
     try { sp.api.aktion("onlineStand", { stand: g.snapshot }); } catch (e) { /* nächster Takt */ }
    }
    melden("");
    return;
   }
   if (g.status === "ergebnis") {
    if (rolle === "host") await standSenden(sp);
    if (rolle === "guest" && g.snapshot && Number(g.rev) > letzterRev) {
     letzterRev = Number(g.rev) || 0;
     try { sp.api.aktion("onlineStand", { stand: g.snapshot }); } catch (e) { /* egal */ }
    }
    naechster = 450;
    return;
   }
  } catch (e) {
   naechster = 700;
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
