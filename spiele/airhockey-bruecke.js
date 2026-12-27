/* Airhockey im Connector – Brücke zwischen servergeführter Partie und der
   Spiel-API 2.0. Das Spiel selbst ruft kein /api/ auf und liest keine
   Raumkennung: Hier werden Tisch und Stand geholt, hineingeschoben und die
   Schlägerpositionen des Spielers sofort zurückgeschickt. Nur bei
   modus=online aktiv.

   Der Connector führt die Physik (Host links = Sitz 0, Gast rechts = Sitz 1).
   Der Echtzeitkanal (/api/echtzeit?spiel=airhockey) liefert 30 Zustände je
   Sekunde mit Puck, beiden Schlägern und Punktestand. Die Brücke speichert sie
   mit Serverzeitstempel und zeichnet den Gegner in jedem Animationsbild
   (requestAnimationFrame) zwischen zwei Ständen interpoliert. Ein kleiner
   Puffer, der sich an Jitter und Lücken anpasst (45–110 ms), verzögert nur
   die Darstellung des Gegners; der eigene Schläger bleibt unmittelbar. Ist
   der Kanal nicht offen, holt ein HTTP-Takt den Stand und schickt den
   Schläger per POST. */
(function () {
 "use strict";

 const PFAD = /\/spiele\/arcade\/airhockey\/airhockey\.html$/;
 const TAKT_LOBBY = 400;
 const TAKT_SPIEL = 60;
 const SENDEN_MIN = 32;
 const PUFFER_MIN = 45;      // ms Grundpuffer (30 Stände/s = 33 ms Abstand)
 const PUFFER_MAX = 110;     // ms Obergrenze bei starkem Jitter
 const EXTRAP_MAX = 110;     // ms höchstens in eine Lücke fortsetzen
 const EXTRAP_FAKTOR = 1.6;  // höchstens so viele letzte Schritte weiterführen
 const SPRUNG_TEMPO = 1900;  // px/s Höchsttempo für Korrekturen (normal 1400)
 const MAX_SNAP = 16;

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
 let wsPuffer = [];          // { k: Serverzeit ms, ankunft: performance.now(), s: Rohstand }
 let wsLetzterK = 0;         // zuletzt angenommener Serverstand
 let wsSpielK = 0;           // Abspielzeit (Serverzeit ms) am Bezugspunkt
 let wsSpielLokal = 0;       // lokaler Zeitpunkt (performance.now()) dazu
 let wsPufferMs = PUFFER_MIN;
 let wsJitter = 0;           // gleitende Ankunftsabweichung in ms
 let wsLueckenBonus = 0;     // kurzfristiger Pufferzuschlag nach Lücken
 let wsLetzteAnkunft = 0;
 let wsLetzterEmpfangK = 0;
 let wsAnzeige = null;       // zuletzt gezeichnete Schlägerpositionen
 let wsLetzteEingabe = null; // zuletzt gesendete eigene Position
 let wsBildLaeuft = false;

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
  const p = Array.isArray(s.p) && s.p.length >= 2 ? s.p : [[198, 320], [802, 320]];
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

 // Zwischenstand zweier aufeinanderfolgender Serverstände (nach Serverzeit).
 // Der Puck wird wie bisher linear gemischt; bei Phasen-, Tor-, Punkte- oder
 // Statuswechsel wird nicht gemischt, sondern der alte Stand bis zum neuen
 // Zeitpunkt gehalten (der Server setzt Puck und Schläger dann neu).
 function zwischen(a, b, anteil) {
  if (!a || !b) return b || a;
  if (!Array.isArray(a.p) || !Array.isArray(b.p) || a.p.length !== b.p.length) return a;
  if (!Array.isArray(a.b) || !Array.isArray(b.b) || a.b.length < 4 || b.b.length < 4) return a;
  if (a.ph !== b.ph || a.st !== b.st) return a;
  const sa = Array.isArray(a.sc) ? a.sc : [0, 0], sb = Array.isArray(b.sc) ? b.sc : [0, 0];
  if ((sa[0] | 0) !== (sb[0] | 0) || (sa[1] | 0) !== (sb[1] | 0)) return a;
  const p = [];
  for (let i = 0; i < a.p.length; i++) {
   const qa = a.p[i], qb = b.p[i];
   p.push([qa[0] + (qb[0] - qa[0]) * anteil, qa[1] + (qb[1] - qa[1]) * anteil]);
  }
  const bb = [];
  for (let i = 0; i < 4; i++) bb.push(a.b[i] + (b.b[i] - a.b[i]) * anteil);
  return {
   t: "s", k: a.k + (b.k - a.k) * anteil, st: a.st, ph: a.ph, sc: a.sc, zi: a.zi, pa: a.pa, lt: a.lt,
   si: a.si, sis: a.sis, me: a.me, rev: a.rev, b: bb, p: p
  };
 }

 // Kurze Übertragungslücke: Schläger mit der letzten Bewegung begrenzt
 // weiterführen, damit die Bewegung nicht stehen bleibt. Der Puck bleibt am
 // letzten bekannten Stand (kein Lauf über Bande oder Tor hinaus).
 function lueckeUeberbruecken(letzte, vor, gapMs) {
  const g = Math.max(0, Math.min(EXTRAP_MAX, gapMs));
  const s = {
   t: "s", k: letzte.k + gapMs, st: letzte.st, ph: letzte.ph, sc: letzte.sc, zi: letzte.zi, pa: letzte.pa,
   lt: letzte.lt, si: letzte.si, sis: letzte.sis, me: letzte.me, rev: letzte.rev,
   b: letzte.b.slice(), p: letzte.p.map(q => q.slice())
  };
  if (g > 0 && vor && letzte.k > vor.k && vor.ph === letzte.ph && vor.st === letzte.st && Array.isArray(vor.p)) {
   const sa = Array.isArray(vor.sc) ? vor.sc : [0, 0], sb = Array.isArray(letzte.sc) ? letzte.sc : [0, 0];
   if ((sa[0] | 0) === (sb[0] | 0) && (sa[1] | 0) === (sb[1] | 0)) {
    const spanne = letzte.k - vor.k;
    const anteil = Math.min(EXTRAP_FAKTOR, g / spanne) * 0.85;
    for (let i = 0; i < s.p.length && i < vor.p.length; i++) {
     const vx = letzte.p[i][0] - vor.p[i][0], vy = letzte.p[i][1] - vor.p[i][1];
     const minX = i === 0 ? 78 : 544, maxX = i === 0 ? 456 : 922;
     s.p[i][0] = Math.max(minX, Math.min(maxX, letzte.p[i][0] + vx * anteil));
     s.p[i][1] = Math.max(78, Math.min(562, letzte.p[i][1] + vy * anteil));
    }
   }
  }
  return s;
 }

 // Keine sichtbaren Sprünge bei normaler Bewegung: Eine Korrektur nach einer
 // Lücke oder einem verspäteten Stand wird mit höchstens SPRUNG_TEMPO
 // nachgeführt. Normale Bewegungen (bis 1400 px/s) laufen ungefiltert durch.
 // Bei Phasen-, Punkte- oder Statuswechsel gilt der neue Stand sofort.
 function anzeigeGlaetten(s, jetzt) {
  const schluessel = [s.st, s.ph, Array.isArray(s.sc) ? s.sc.join(":") : "", s.rev || 0].join("|");
  if (!wsAnzeige || wsAnzeige.schluessel !== schluessel || !Array.isArray(s.p)) {
   wsAnzeige = { schluessel, p: Array.isArray(s.p) ? s.p.map(q => q.slice()) : null, zeit: jetzt };
   return s;
  }
  const dt = Math.max(0.001, Math.min(0.05, (jetzt - wsAnzeige.zeit) / 1000));
  wsAnzeige.zeit = jetzt;
  if (!wsAnzeige.p) return s;
  const maxStep = SPRUNG_TEMPO * dt;
  const p = s.p.map((q, i) => {
   const a = wsAnzeige.p[i];
   if (!a) return q.slice();
   const dx = q[0] - a[0], dy = q[1] - a[1], d = Math.hypot(dx, dy);
   if (d > maxStep && d > 0.001) { const k = maxStep / d; return [a[0] + dx * k, a[1] + dy * k]; }
   return [q[0], q[1]];
  });
  wsAnzeige.p = p.map(q => q.slice());
  return Object.assign({}, s, { p: p });
 }

 // Abspielzeit: Uhr in Serverzeit, die mit der lokalen Bildzeit läuft und
 // sanft an den Puffer gekoppelt wird. Liefert den Stand am Abspielpunkt.
 function wsBildJetzt(jetzt) {
  if (!wsPuffer.length) return null;
  const dt = wsSpielLokal ? Math.max(0, Math.min(150, jetzt - wsSpielLokal)) : 0;
  wsSpielLokal = jetzt;
  let srv = wsSpielK + dt;
  const neuester = wsPuffer[wsPuffer.length - 1];
  // Der neueste Stand soll wsPufferMs vor der Abspielzeit liegen. Die Uhr
  // wird nur leicht nachgeführt (höchstens 4 ms je Bild, nie rückwärts).
  const fehler = (neuester.k - wsPufferMs) - srv;
  srv += Math.max(-4, Math.min(4, fehler * 0.04));
  wsSpielK = srv;

  // Veraltete Stände vor der Abspielzeit verwerfen (einen Vorgänger behalten).
  while (wsPuffer.length > 2 && wsPuffer[1].k <= srv - 40) wsPuffer.shift();
  let ia = -1, ib = -1;
  for (let i = 0; i < wsPuffer.length; i++) {
   if (wsPuffer[i].k <= srv) ia = i;
   if (wsPuffer[i].k >= srv) { ib = i; break; }
  }
  let s;
  if (ia < 0 && ib >= 0) {
   s = Object.assign({}, wsPuffer[0].s, { k: Math.round(srv) });
  } else if (ib < 0) {
   const letzte = wsPuffer[wsPuffer.length - 1];
   const vor = wsPuffer.length >= 2 ? wsPuffer[wsPuffer.length - 2] : null;
   s = lueckeUeberbruecken(letzte.s, vor ? vor.s : null, Math.max(0, srv - letzte.k));
   s.k = Math.round(srv);
  } else if (ia === ib) {
   s = Object.assign({}, wsPuffer[ia].s, { k: Math.round(srv) });
  } else {
   const a = wsPuffer[ia], b = wsPuffer[ib];
   const spanne = b.k - a.k;
   const anteil = spanne > 0 ? Math.max(0, Math.min(1, (srv - a.k) / spanne)) : 0;
   const m = zwischen(a.s, b.s, anteil);
   s = Object.assign({}, m, { k: Math.round(srv) });
  }
  return anzeigeGlaetten(s, jetzt);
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

 // Zeichnet den empfangenen Stand in jedem Animationsbild weiter, unabhängig
 // von der Netzwerkfrequenz (30 Stände/s).
 function wsBildTakt() {
  try {
   if (wsOffen && wsPuffer.length) {
    const s = wsBildJetzt(performance.now());
    if (s) anzeigen(s);
   } else if (!wsOffen) {
    wsBildLaeuft = false;
    return;
   }
  } catch (e) {}
  if (wsOffen) requestAnimationFrame(wsBildTakt);
  else wsBildLaeuft = false;
 }

 function wsBildStarten() {
  if (wsBildLaeuft) return;
  wsBildLaeuft = true;
  requestAnimationFrame(wsBildTakt);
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
  const k = Number(d.k);
  if (!Number.isFinite(k) || !Array.isArray(d.p) || d.p.length < 2 || !Array.isArray(d.b)) return;
  // Veraltete oder doppelte Stände verwerfen.
  if (wsLetzterK && k <= wsLetzterK) return;
  const luecke = wsLetzterK ? k - wsLetzterK : 0;
  if (!wsLetzterK || !wsPuffer.length || luecke > 600 || jetzt - wsLetzteAnkunft > 600) {
   // Erster Stand oder lange Lücke (Neuverbindung): Uhr neu aufsetzen.
   wsPuffer = [{ k: k, ankunft: jetzt, s: d }];
   wsLetzterK = k;
   wsPufferMs = PUFFER_MIN;
   wsJitter = 0; wsLueckenBonus = 0;
   wsLetzteAnkunft = jetzt; wsLetzterEmpfangK = k;
   wsSpielK = k - wsPufferMs;
   wsSpielLokal = jetzt;
   wsAnzeige = null;
   wsBildStarten();
   return;
  }
  wsLetzterK = k;
  // Jitter und Lücken messen; der Puffer bleibt klein und passt sich an.
  const dAnk = jetzt - wsLetzteAnkunft, dK = k - wsLetzterEmpfangK;
  if (dAnk > 0 && dK > 0) {
   const abw = Math.abs(dAnk - dK);
   wsJitter = wsJitter * 0.85 + abw * 0.15;
   if (dK > 52 || dAnk > 52) wsLueckenBonus = Math.min(32, wsLueckenBonus + 12);
   else wsLueckenBonus = Math.max(0, wsLueckenBonus - 1);
   const zielP = Math.max(PUFFER_MIN, Math.min(PUFFER_MAX, PUFFER_MIN + wsJitter * 1.3 + wsLueckenBonus));
   wsPufferMs += Math.max(-2, Math.min(2, zielP - wsPufferMs));
  }
  wsLetzteAnkunft = jetzt; wsLetzterEmpfangK = k;
  // Zu spät angekommen (Abspielzeit bereits vorbei): verwerfen.
  const srvJetzt = wsSpielK + (jetzt - wsSpielLokal);
  if (k + 2 < srvJetzt) return;
  wsPuffer.push({ k: k, ankunft: jetzt, s: d });
  while (wsPuffer.length > MAX_SNAP) wsPuffer.shift();
  wsBildStarten();
 }

 function wsSchliessenWarum() {
  wsOffen = false;
  ws = null;
  wsSitz = -1;
  wsPuffer.length = 0;
  wsLetzterK = 0;
  wsLetzteAnkunft = 0;
  wsLetzterEmpfangK = 0;
  wsAnzeige = null;
  wsLetzteEingabe = null;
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
   wsPuffer.length = 0;
   wsLetzterK = 0;
   wsAnzeige = null;
   wsLetzteEingabe = null;
   wsBildLaeuft = false;
   wsBildStarten();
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
  const x = letzteEingabe.x, y = letzteEingabe.y;
  // Gleiche Position nicht wiederholt senden (spart Last im Stand).
  if (!sofort && wsLetzteEingabe && wsLetzteEingabe.x === x && wsLetzteEingabe.y === y) return true;
  wsLetzteEingabe = { x: x, y: y };
  wsSendeZeit = jetzt;
  wsSeq++;
  try {
   ws.send(JSON.stringify({ t: "i", s: wsSeq, x: x, y: y }));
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
   wsPuffer.length = 0; wsLetzterK = 0; wsAnzeige = null; wsLetzteEingabe = null; letzteEingabe = null; hatteSpiel = false; verloren = false;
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
