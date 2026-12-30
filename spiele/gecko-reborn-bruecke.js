/* Gecko Reborn im Connector – Brücke zwischen servergeführtem Tisch und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung. Nur bei modus=online aktiv.

   Der Host rechnet die Welt und schickt seinen Stand; der Gast schickt nur
   seine Eingabe. Beide behalten ihre eigenen dauerhaften Werte: Der Host
   bekommt die Werte des Gasts beim Start, der Gast bekommt die Werte des
   Hosts für die Anzeige.

   2.2.0 – Netzwerk entkoppelt: Eingaben warten nie auf eine Antwort, jede
   Anfrage hat eine Frist, der Gast lebt von den Antworten seiner Eingaben
   (kein zweiter Abrufstrom), und der Host liest den Stand ohne JSON-Kopie.
   Der Host wartet nie auf seinen Snapshot-POST: hängt er, laufen Takt und
   Eingabeabholung weiter. */
(function () {
 "use strict";

 const TAKT_SPIEL = 90;        // Host: so oft werden Eingaben abgeholt
 const TAKT_GAST = 170;        // Gast: Takt der Brücke (Eingaben kommen eigenständig)
 const TAKT_LOBBY = 450;
 const TAKT_ERGEBNIS = 350;
 const TAKT_STILL = 700;
 const TAKT_EINGABE = 45;      // Mindestabstand zwischen zwei Eingaben
 const EINGABE_HERZ = 240;     // ohne Änderung: Lebenszeichen mit letzter Eingabe
 const GAST_ABFRAGE = 600;     // Gast fragt höchstens alle 600 ms selbst
 const NETZ_FRIST = 2500;      // danach gilt eine Anfrage als verschollen
 const SNAPSHOT_FRIST = 1200;  // Host-Snapshot: kürzer, damit der Takt flott bleibt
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
 let gastProfil = null;
 let letzteEingabe = null;
 let eingabeTimer = 0;
 let gesendet = 0;
 let letzteGastAbfrage = 0;
 let letzteHostAbfrage = 0;
 let hostAbfrageLaeuft = false;
 let standLaeuft = false;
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

 /* Jede Anfrage hat eine Frist. Ohne sie konnte ein hängender Abruf den
    gesamten Takt blockieren – die Steuerung stand dann still. */
 async function ruf(aktion, daten, frist) {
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
  const steuerung = typeof AbortController !== "undefined" ? new AbortController() : null;
  let uhr = 0;
  if (steuerung) {
   opt.signal = steuerung.signal;
   uhr = setTimeout(function () { try { steuerung.abort(); } catch (e) {} }, frist || NETZ_FRIST);
  }
  try {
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
  // Derselbe Lauf läuft schon: nichts doppelt starten. Eine neue Runde
  // setzt startVersucht vorher zurück (neueRundeStarten).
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
  gastProfil = rolle === "guest" ? {stil: e.begleiterStil || e.stil, begleiter: e.begleiter || ""} : null;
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
  letzteEingabe = null;
  gesendet = 0;
  letzteGastAbfrage = 0;
  letzteHostAbfrage = 0;
  hostAbfrageLaeuft = false;
  standLaeuft = false;
  fehlerSerie = 0;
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
  // Gleiche Richtung ohne neue Aktion nicht erneut schicken; das Lebenszeichen
  // im Takt hält die Verbindung offen.
  const gleich = letzteEingabe &&
   eingabeWartend.x === letzteEingabe.x && eingabeWartend.y === letzteEingabe.y &&
   eingabeWartend.winkel === letzteEingabe.winkel &&
   !eingabeWartend.angriff && !eingabeWartend.spezial && !eingabeWartend.ausweichen;
  if (!gleich) eingabeSenden(false);
  else eingabeWartend = null;
 }

 /* Eingaben werden nicht mehr abgewartet: Es liegt immer nur die neueste
    Eingabe in der Leitung. Eine langsame Antwort darf die lokale Steuerung
    nicht anhalten. */
 function eingabeSenden(sofort) {
  if (!aktuell || aktuell.du !== "guest" || !aktuell.game || aktuell.game.status !== "spiel") return;
  if (!eingabeWartend) return;
  const jetzt = Date.now();
  if (!sofort && jetzt - gesendet < TAKT_EINGABE) {
   if (!eingabeTimer) {
    eingabeTimer = setTimeout(function () { eingabeTimer = 0; eingabeSenden(true); },
     Math.max(16, TAKT_EINGABE - (jetzt - gesendet)));
   }
   return;
  }
  const d = eingabeWartend;
  eingabeWartend = null;
  letzteEingabe = d;
  gesendet = jetzt;
  const sp = spielJetzt();
  const profil = gastProfil;
  ruf("input", profil ? Object.assign({},d,profil) : d).then(function (antwort) {
   if (gastProfil === profil) gastProfil = null;
   fehlerSerie = 0;
   if (antwort && sp) wendeAn(antwort, sp);
  }).catch(function (e) {
   if (e && e.status === 404) { verlasseSpiel(); return; }
   if (fehlerSerie++ === 0) melden("Verbindung wackelt – die Steuerung läuft lokal weiter.");
  });
 }

 function verlasseSpiel() {
  const sp = spielJetzt();
  if (!sp) return;
  if (aktuell && aktuell.du === "host") {
   try { sp.api.aktion("onlinePartnerWeg", {}); } catch (e) { /* egal */ }
   melden("Mitspieler ist gegangen – du kämpfst allein weiter.");
  } else {
   try { sp.api.stop(); } catch (e) { /* egal */ }
   melden("Verbindung zum Host beendet.");
  }
  hatteSpiel = false;
  aktuell = null;
 }

 function standSenden(sp) {
  if (!sp || !aktuell || aktuell.du !== "host") return;
  if (aktuell.game.status !== "spiel" && aktuell.game.status !== "ergebnis") return;
  if (standLaeuft) return;
  const jetzt = Date.now();
  if (jetzt - letzterStand < TAKT_SPIEL) return;
  let stand = null;
  try {
   // api.stand() liefert den Stand ohne JSON-Kopie; ältere Stände gehen über
   // zustand(), damit ein alter Spielstand nicht bricht.
   stand = (typeof sp.api.stand === "function") ? sp.api.stand() : (sp.api.zustand() || {}).stand;
  } catch (e) { return; }
  if (!stand) return;
  letzterStand = jetzt;
  // Die Antwort auf den Snapshot enthält die neueste Gasteingabe. Damit
  // braucht der Host keinen zweiten Abrufstrom und kein Selbst-Echo.
  // Bewusst ohne await: Ein hängender POST hält weder Takt noch
  // Eingabeabholung an. Eigene, kürzere Frist, damit es zügig weitergeht.
  standLaeuft = true;
  ruf("snapshot", { stand: stand }, SNAPSHOT_FRIST).then(function (antwort) {
   standLaeuft = false;
   if (antwort && sp) wendeAn(antwort, sp);
  }, function (e) {
   standLaeuft = false;
   if (e && e.status === 404) verlasseSpiel();
  });
 }

 function wendeAn(antwort, sp) {
  if (!antwort || !antwort.game) return;
  // GET und Snapshot laufen parallel; eine verspätete ältere Antwort darf
  // den neueren Stand (Status, Runde) nicht überschreiben.
  const rev = Number(antwort.game.rev);
  if (aktuell && aktuell.game && isFinite(rev) && rev < Number(aktuell.game.rev)) return;
  hatteSpiel = true;
  aktuell = antwort;
  const g = antwort.game;
  const rolle = antwort.du;
  if (g.status === "spiel") {
   if (rolle === "host") {
    if (g.input) {
     const seq = Number(g.input.seq) || 0;
     // Neue Runde: Der Server setzt InputSeq auf 0 zurück. Ohne diese Zeile
     // bliebe jede Gasteingabe ungehört, bis die alte Nummer erreicht ist.
     if (seq < letzterSeq) letzterSeq = 0;
     if (seq > letzterSeq) {
      letzterSeq = seq;
      try { sp.api.aktion("onlineEingabe", g.input); } catch (e) { /* Host läuft weiter */ }
     }
    }
    starteSpiel(sp, g, "host");
   } else if (rolle === "guest") {
    starteSpiel(sp, g, "guest");
   }
  }
  if ((g.status === "spiel" || g.status === "ergebnis") && rolle === "guest" &&
      g.snapshot && Number(g.rev) > letzterRev) {
   letzterRev = Number(g.rev) || 0;
   try { sp.api.aktion("onlineStand", { stand: g.snapshot }); } catch (e) { /* nächste Antwort */ }
  }
  if (g.status === "invited" && rolle === "host" && g.guestId) profilSenden(sp);
  if (g.status === "invited" && rolle === "guest") profilSenden(sp);
  melden("");
 }

 async function tick() {
  if (tickLaeuft) return;
  tickLaeuft = true;
  let naechster = TAKT_STILL;
  try {
   const sp = spielJetzt();
   if (!sp) {
    spielFenster = null;
    naechster = 650;
    return;
   }
   merkeFenster(sp);
   const spielLaeuft = Boolean(aktuell && aktuell.game && aktuell.game.status === "spiel");
   const binGast = Boolean(aktuell && aktuell.du === "guest");
   if (spielLaeuft && binGast) {
    naechster = TAKT_GAST;
    const jetzt = Date.now();
    // Lebenszeichen: Ohne Änderung wird die letzte Eingabe wiederholt. Damit
    // kommt auch ein Stand zurück, wenn niemand etwas tut.
    if (letzteEingabe && !eingabeWartend && jetzt - gesendet > EINGABE_HERZ) {
     eingabeWartend = {
      x: letzteEingabe.x, y: letzteEingabe.y, winkel: letzteEingabe.winkel,
      angriff: false, spezial: false, ausweichen: false
     };
     eingabeSenden(true);
    }
    // Zusätzlich selten selbst fragen: fängt Ergebnis, Rundenwechsel und das
    // Verlassen des Hosts auch ohne eigene Eingabe ab.
    if (jetzt - letzteGastAbfrage > GAST_ABFRAGE) {
     letzteGastAbfrage = jetzt;
     const antwort = await ruf();
     if (antwort) wendeAn(antwort, sp);
    }
    return;
   }

   if (spielLaeuft && !binGast) {
    // Host: Eingaben kommen mit der Antwort auf den eigenen Snapshot. Nur
    // selten zusätzlich fragen (Gast verlässt, Statuswechsel, Notfall).
    naechster = TAKT_SPIEL;
    const jetzt = Date.now();
    if (jetzt - letzteHostAbfrage > 500 && !hostAbfrageLaeuft) {
     letzteHostAbfrage = jetzt;
     hostAbfrageLaeuft = true;
     ruf().then(function (zwischen) {
      hostAbfrageLaeuft = false;
      if (zwischen) wendeAn(zwischen, sp);
     }, function (e) {
      hostAbfrageLaeuft = false;
      if (e && e.status === 404) { verlasseSpiel(); return; }
      if (fehlerSerie++ === 0) melden("Verbindung wackelt – der Spielstand bleibt stehen.");
     });
    }
    // Nicht abwarten: Der Takt läuft weiter, auch wenn der Snapshot hängt.
    standSenden(sp);
    return;
   }

   naechster = spielLaeuft ? TAKT_SPIEL : (aktuell && aktuell.game && aktuell.game.status === "ergebnis" ? TAKT_ERGEBNIS : TAKT_LOBBY);
   let antwort = null;
   try {
    antwort = await ruf();
   } catch (e) {
    if (e && e.status === 404) {
     if (hatteSpiel) verlasseSpiel();
    } else if (fehlerSerie++ === 0) {
     melden("Verbindung wackelt – der Spielstand bleibt stehen.");
    }
    naechster = Math.min(900, naechster + 200);
    return;
   }
   if (!antwort || !antwort.game) return;
   wendeAn(antwort, sp);
   const rolle = antwort.du;
   const status = antwort.game.status;
   if (status === "invited") {
    naechster = TAKT_LOBBY;
    if (rolle === "host" && antwort.game.guestId) await profilSenden(sp);
    if (rolle === "host" && !antwort.game.guestId) melden("Warte auf einen Mitspieler …");
    if (rolle === "guest") melden("Warte auf den Start des Hosts …");
    return;
   }
   if (status === "spiel") {
    if (rolle === "host") {
     starteSpiel(sp, antwort.game, "host");
     standSenden(sp);
     naechster = TAKT_SPIEL;
    } else if (rolle === "guest") {
     starteSpiel(sp, antwort.game, "guest");
     naechster = TAKT_GAST;
    }
    return;
   }
   if (status === "ergebnis") {
    if (rolle === "host") standSenden(sp);
    naechster = TAKT_ERGEBNIS;
    return;
   }
  } catch (e) {
   naechster = Math.min(900, TAKT_STILL);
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
