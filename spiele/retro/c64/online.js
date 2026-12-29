/* C64 zu zweit über den Connector (Prüffassung).
   Jedes Gerät führt seinen eigenen Emulator aus; übertragen werden nur
   Joystick-Eingaben, kleine Abgleichs-Hashes und bei Bedarf ein komprimierter
   Emulator-Schnappschuss zur Korrektur. Kein Bild, kein Video. */
(function () {
  "use strict";

  var frage = new URLSearchParams(location.search);
  if (frage.get("modus") !== "online" || !frage.get("room") || !frage.get("id")) return;

  var ROOM = String(frage.get("room") || "").toUpperCase();
  var ID = String(frage.get("id") || "");
  var NAME = String(frage.get("name") || "Spieler");
  var $ = function (id) { return document.getElementById(id); };
  var bruecke = window.TGC64Steuerung;
  if (!bruecke) return;

  var overlay = $("c64Online");
  var titelEl = $("c64OnlineTitel");
  var statusEl = $("c64OnlineStatus");
  var fehlerEl = $("c64OnlineFehler");
  var spielFeld = $("c64OnlineSpielFeld");
  var spielWahl = $("c64OnlineSpiel");
  var btnCreate = $("c64OnlineCreate");
  var btnJoin = $("c64OnlineJoin");
  var btnStart = $("c64OnlineStart");
  var btnReset = $("c64OnlineReset");
  var btnEnde = $("c64OnlineEnde");
  var infoEl = $("c64OnlineInfo");

  var ws = null, wsOffen = false, wsVersuch = 0, wsTimer = 0, geschlossen = false;
  var holeLaeuft = false, lobbyTimer = 0;
  var zustand = null;
  var rundeAktiv = 0, spielAktiv = "", startLaeuft = false;
  var meinRunde = 0;
  var spielGesehen = false, beendetGemeldet = false, lobbyPruefZaehler = 0;
  var lokalBereit = false, laufend = false;
  var peerBereit = false, peerDa = false;
  var eigeneBits = 0, fremdBits = 0;
  var eigeneHash = "", peerHash = "";
  var syncAbw = 0, syncOk = 0, resyncs = 0;
  var snapLaeuft = false, snapEmpfangLaeuft = false;
  var syncText = "Abgleich ok";
  var ABW_GRENZE = 40;
  var enc = new TextEncoder();
  var dec = new TextDecoder();
  var POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  var metrik = { senden: 0, empfangen: 0, start: Date.now(), snapshots: 0, abgleich: 0 };

  function token() {
    try { return localStorage.getItem("tg-token:" + ROOM + ":" + ID) || ""; } catch (e) { return ""; }
  }

  // Damit der Gastgeber seine laufende Partie beim Wiederöffnen fortsetzen
  // kann, wird sein Emulatorstand beim Schließen kurz im Tab gemerkt.
  function snapSchluessel(g) {
    if (!g || !g.id) return "";
    return "tg-c64-snap:" + ROOM + ":" + ID + ":" + String(g.id) + ":" + String(g.runde || 0) + ":" + String(g.spiel || "");
  }
  function merkeSchnappschuss() {
    if (!zustand || zustand.status !== "spiel" || zustand.hostId !== ID) return;
    if (!bruecke.bereit()) return;
    try {
      var snap = bruecke.schnappschuss();
      var key = snapSchluessel(zustand);
      if (snap && key) sessionStorage.setItem(key, snap);
    } catch (e) {}
  }
  function vergissSchnappschuss(g) {
    var key = snapSchluessel(g);
    if (!key) return;
    try { sessionStorage.removeItem(key); } catch (e) {}
  }
  function holeSchnappschuss(g) {
    var key = snapSchluessel(g);
    if (!key) return "";
    try { return sessionStorage.getItem(key) || ""; } catch (e) { return ""; }
  }

  function zaehleSenden(text) {
    var n = enc.encode(text).length;
    metrik.senden += n + (n < 126 ? 6 : (n < 65536 ? 8 : 14));
  }
  function zaehleEmpfang(text) {
    var n = enc.encode(text).length;
    metrik.empfangen += n + (n < 126 ? 2 : (n < 65536 ? 4 : 10));
  }

  function wsSenden(obj) {
    if (!ws || ws.readyState !== 1) return false;
    var text = JSON.stringify(obj);
    try { ws.send(text); zaehleSenden(text); return true; } catch (e) { return false; }
  }

  function zeigeOverlay(an) {
    if (overlay) overlay.hidden = !an;
    if (infoEl) infoEl.hidden = an || !zustand || zustand.status !== "spiel";
  }

  function melde(text) { if (statusEl) statusEl.textContent = text || ""; }
  function fehler(text) { if (fehlerEl) fehlerEl.textContent = text || ""; }
  function setzeSync(text) {
    if (typeof text === "string") syncText = text;
    aktualisiereInfo();
  }

  function aktualisiereInfo() {
    if (!infoEl) return;
    if (!zustand || zustand.status !== "spiel") { infoEl.hidden = true; return; }
    var du = zustand.du || 0;
    var text = "Spieler " + du + " · Port " + du;
    if (!wsOffen) text += " · Verbindung sucht …";
    else if (!laufend) text += " · " + (syncText === "Abgleich ok" ? "Abgleich läuft …" : syncText);
    else text += " · " + (peerDa ? "Gegner da" : "Gegner getrennt") + " · " + syncText;
    infoEl.textContent = text;
    infoEl.hidden = !overlay || overlay.hidden === false;
  }

  function fuelleSpielWahl() {
    if (!spielWahl || spielWahl.options.length) return;
    var liste = (window.TGC64 && window.TGC64.spiele) || [];
    if (!liste.length) {
      var o = document.createElement("option");
      o.value = "mehrspieler-test";
      o.textContent = "Mehrspieler-Test (frei)";
      spielWahl.appendChild(o);
      return;
    }
    liste.slice().sort(function (a, b) {
      return String(a.name || "").localeCompare(String(b.name || ""), "de", { sensitivity: "base", numeric: true });
    }).forEach(function (s, i) {
      var o = document.createElement("option");
      var nummer = Number(s.nummer) > 0 ? Number(s.nummer) : (i + 1);
      o.value = String(s.id);
      o.textContent = nummer + " · " + String(s.name || s.id) + (s.getestet === false ? " (nicht getestet)" : "");
      spielWahl.appendChild(o);
    });
    if (spielWahl.querySelector('option[value="mehrspieler-test"]')) spielWahl.value = "mehrspieler-test";
  }

  function zeigeKnoepfe(create, join, start, reset, ende) {
    btnCreate.hidden = !create;
    btnJoin.hidden = !join;
    btnStart.hidden = !start;
    btnReset.hidden = !reset;
    btnEnde.hidden = !ende;
  }

  function zustandUebernehmen(g) {
    zustand = g || null;
    if (zustand && (zustand.du || 0) > 0 && !wsOffen) wsVerbinden();
    if (!g) {
      if (spielGesehen || rundeAktiv > 0) {
        // Die Partie wurde im Connector beendet: nicht neu erstellen, sondern
        // Rahmen und Raum informieren.
        rundeAktiv = 0;
        laufend = false;
        zustand = null;
        if (!beendetGemeldet) {
          beendetGemeldet = true;
          aufraeumen();
          if (window.parent && window.parent !== window) {
            try { window.parent.postMessage({ tg: "spiel", art: "ende", hinweis: "C64 beendet." }, location.origin); } catch (e) {}
          } else {
            titelEl.textContent = "Partie beendet";
            melde("Die Partie wurde beendet.");
            spielFeld.hidden = true;
            zeigeKnoepfe(false, false, false, false, false);
            zeigeOverlay(true);
          }
        }
        return;
      }
      titelEl.textContent = "C64-Tisch";
      melde("Noch kein Tisch in diesem Raum. Eröffne einen C64-Tisch oder tritt bei.");
      spielFeld.hidden = false;
      spielWahl.disabled = false;
      fuelleSpielWahl();
      zeigeKnoepfe(true, false, false, false, false);
      zeigeOverlay(true);
      return;
    }
    spielGesehen = true;
    var ich = g.du || 0;
    var host = g.hostId === ID;
    var anzahl = g.anzahl || (g.spieler ? g.spieler.length : 0);
    var spielName = "";
    ((g.spieler || [])).forEach(function (p) {
      if (p.id === ID) spielName = p.name || NAME;
    });
    if (g.status === "invited") {
      titelEl.textContent = "C64-Tisch";
      spielFeld.hidden = false;
      spielWahl.disabled = !host;
      if (spielWahl.querySelector('option[value="' + String(g.spiel).replace(/"/g, '') + '"]')) spielWahl.value = g.spiel;
      if (!ich) {
        melde(anzahl >= 2 ? "Der Tisch ist schon voll." : "Tritt dem C64-Tisch bei (Spieler 2 an Joystick-Port 2).");
        zeigeKnoepfe(false, anzahl < 2, false, false, false);
      } else if (host) {
        melde(anzahl >= 2
          ? (spielName || "Du") + " ist Gastgeber. Wähle das Spielabbild und starte, sobald beide bereit sind."
          : "Warte auf Spieler 2 – er kann dem Tisch beitreten. Du steuerst Joystick-Port 1.");
        zeigeKnoepfe(false, false, anzahl >= 2, false, false);
      } else {
        melde("Du sitzt an Joystick-Port 2. " + (g.hostName || "Der Gastgeber") + " startet die Partie.");
        zeigeKnoepfe(false, false, false, false, false);
      }
      zeigeOverlay(true);
      aktualisiereInfo();
      return;
    }
    if (g.status === "spiel") {
      if (!ich) {
        titelEl.textContent = "C64 läuft";
        melde("Andere Spieler spielen gerade C64. Sobald die Partie beendet ist, kannst du einen neuen Tisch eröffnen.");
        spielFeld.hidden = true;
        zeigeKnoepfe(false, false, false, false, false);
        zeigeOverlay(true);
        aktualisiereInfo();
        return;
      }
      if (rundeAktiv !== g.runde || spielAktiv !== g.spiel) {
        spielStarten(g);
      } else {
        aktualisiereInfo();
      }
      return;
    }
    if (g.status === "ende") {
      rundeAktiv = 0;
      laufend = false;
      vergissSchnappschuss(g);
      titelEl.textContent = "Partie beendet";
      melde(g.meldung || "Die Partie ist vorbei.");
      spielFeld.hidden = true;
      zeigeKnoepfe(false, false, false, host, false);
      zeigeOverlay(true);
      aktualisiereInfo();
    }
  }

  async function hole() {
    if (holeLaeuft) return;
    holeLaeuft = true;
    try {
      var r = await fetch("/api/c64?room=" + encodeURIComponent(ROOM) + "&id=" + encodeURIComponent(ID), { cache: "no-store" });
      if (r.status === 403) { fehler("Du bist nicht mehr im Raum – bitte über den Connector neu einsteigen."); zeigeOverlay(true); return; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      var d = await r.json();
      zustandUebernehmen(d.game || null);
    } catch (e) {
      fehler("Verbindung zum Connector fehlt (" + (e && e.message ? e.message : "Netz") + ").");
    } finally {
      holeLaeuft = false;
    }
  }

  async function api(aktion, felder) {
    fehler("");
    try {
      var r = await fetch("/api/c64?room=" + encodeURIComponent(ROOM) + "&action=" + encodeURIComponent(aktion), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ id: ID }, felder || {}))
      });
      var text = await r.text();
      if (!r.ok) { fehler(text.trim() || ("Fehler " + r.status)); return null; }
      var d = JSON.parse(text);
      if (d && d.game) zustandUebernehmen(d.game);
      return d ? d.game : null;
    } catch (e) {
      fehler("Verbindung fehlgeschlagen.");
      return null;
    }
  }

  function toBase64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 32768) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + 32768)));
    }
    return btoa(s);
  }
  function fromBase64(text) {
    var bin = atob(text);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function packe(text) {
    var roh = enc.encode(text);
    if (typeof CompressionStream === "function") {
      var strom = new Blob([roh]).stream().pipeThrough(new CompressionStream("gzip"));
      var buf = await new Response(strom).arrayBuffer();
      return { z: 1, d: toBase64(new Uint8Array(buf)) };
    }
    return { z: 0, d: toBase64(roh) };
  }
  async function entpacke(m) {
    var bytes = fromBase64(m.d || "");
    if (m.z) {
      var strom = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      var buf = await new Response(strom).arrayBuffer();
      return dec.decode(buf);
    }
    return dec.decode(bytes);
  }

  async function sendeSchnappschuss() {
    if (snapLaeuft || !zustand || zustand.hostId !== ID || zustand.status !== "spiel") return;
    snapLaeuft = true;
    setzeSync("Abgleich wird gesendet …");
    try {
      bruecke.pausiere();
      var snap = bruecke.schnappschuss();
      if (!snap) throw new Error("kein Emulatorzustand");
      var gepackt = await packe(snap);
      if (gepackt.d.length > 850000) throw new Error("Schnappschuss zu groß");
      metrik.snapshots++;
      if (!wsSenden({ t: "snap", r: meinRunde, z: gepackt.z, d: gepackt.d })) throw new Error("Kanal geschlossen");
    } catch (e) {
      snapLaeuft = false;
      setzeSync("Abgleich fehlgeschlagen");
      fehler("Abgleich fehlgeschlagen: " + (e && e.message ? e.message : String(e)));
    }
  }

  async function empfangeSchnappschuss(m) {
    if (!m || m.r !== meinRunde || snapEmpfangLaeuft) return;
    snapEmpfangLaeuft = true;
    try {
      bruecke.pausiere();
      laufend = false;
      var text = await entpacke(m);
      var ok = bruecke.ladeSchnappschuss(text);
      if (ok) {
        if (m.z !== undefined) metrik.snapshots++;
        wsSenden({ t: "snapok", r: meinRunde });
        setzeSync("Abgleich erhalten – wartet auf Start");
      } else {
        setzeSync("Abgleich konnte nicht geladen werden");
      }
    } catch (e) {
      setzeSync("Abgleich fehlerhaft");
    } finally {
      snapEmpfangLaeuft = false;
    }
  }

  function resyncAnstoss() {
    if (!zustand || zustand.status !== "spiel") return;
    if (resyncs >= 5) {
      setzeSync("Abweichung erkannt – bitte Partie neu starten");
      return;
    }
    resyncs++;
    setzeSync("Abweichung erkannt – Abgleich läuft …");
    if (zustand.hostId === ID) {
      sendeSchnappschuss();
    } else {
      bruecke.pausiere();
      laufend = false;
      wsSenden({ t: "sx", r: meinRunde });
    }
  }

  function hamming(a, b) {
    if (!a || !b || a.length !== b.length) return 999;
    var s = 0;
    for (var i = 0; i < a.length; i++) {
      var x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      if (isNaN(x)) return 999;
      s += POP[x & 15];
    }
    return s;
  }

  // PAL: zwei Bilder pro Paket. Nur die empfangene Reihenfolge bestimmt
  // den Fortschritt, unabhängig von der Bildrate des zweiten Browsers.
  var takt = 0, taste = 0, bilder = 0;
  // Auch eine Berührung zwischen zwei Takten muss ein Bildpaar erreichen.
  var kurzEigene = 0, kurzFremd = 0, kurzTaste = 0;
  function bildpaar(bits) {
    if (zustand.hostId !== ID) fremdBits = bits & 31;
    bruecke.bildpaar(bits);
    bilder += 2;
  }
  function hostTakt() {
    if (!laufend || !wsOffen || !zustand || zustand.hostId !== ID || geschlossen) return;
    if (snapLaeuft || ws.bufferedAmount > 8192) return;
    var bits = (eigeneBits || kurzEigene) | ((fremdBits || kurzFremd) << 5) | ((taste || kurzTaste) << 10);
    if (!wsSenden({t:"frame", r:meinRunde, b:bits})) return;
    kurzEigene = kurzFremd = kurzTaste = 0;
    bildpaar(bits);
    // Der geordnete Kanal transportiert die Signatur direkt nach dem
    // zugehörigen Bildpaar. Der Gast prüft vor seinem nächsten Schritt.
    if (bilder % 100 === 0) {
      eigeneHash = bruecke.signatur();
      if (eigeneHash) wsSenden({t:"h", r:meinRunde, h:eigeneHash});
    }
  }
  function resumeSpiel() {
    if (!zustand || zustand.status !== "spiel" || meinRunde === 0) return;
    clearInterval(takt);
    if (zustand.hostId === ID) takt = setInterval(hostTakt, 40);
    laufend = true;
    setzeSync("Abgleich ok");
    if (zustand.hostId !== ID) wsSenden({ t: "i", b: eigeneBits });
    peerDa = true;
    kurzEigene = kurzFremd = kurzTaste = 0;
    bilder = 0;
  }

  function starteEingabeMelder() {
    bruecke.setzeEingabeMelder(function (bits) {
      eigeneBits = bits & 31;
      if (eigeneBits) kurzEigene = eigeneBits;
      if (laufend && wsOffen && zustand && zustand.hostId !== ID && zustand.status === "spiel" && zustand.runde === meinRunde) {
        if (zustand.hostId !== ID) wsSenden({ t: "i", b: eigeneBits });
      }
    });
  }

  async function spielStarten(g) {
    if (startLaeuft) return;
    startLaeuft = true;
    rundeAktiv = g.runde;
    spielAktiv = g.spiel;
    meinRunde = g.runde;
    lokalBereit = false;
    laufend = false;
    peerBereit = false;
    peerDa = false;
    eigeneBits = 0;
    fremdBits = 0;
    eigeneHash = "";
    peerHash = "";
    syncAbw = 0;
    syncOk = 0;
    resyncs = 0;
    snapLaeuft = false;
    snapEmpfangLaeuft = false;
    zeigeOverlay(false);
    zeigeKnoepfe(false, false, false, false, false);
    fehler("");
    bruecke.setzeOnlineRolle(g.du || 0);
    bruecke.setzeGegnerBits(0);
    setzeSync("Spielabbild wird geladen …");
    aktualisiereInfo();
    var ok = false;
    try {
      ok = await bruecke.starteOnlineSpiel(g.spiel);
    } catch (e) {
      ok = false;
      fehler("Spielabbild konnte nicht geladen werden: " + (e && e.message ? e.message : String(e)));
    }
    startLaeuft = false;
    if (!zustand || zustand.status !== "spiel" || zustand.runde !== meinRunde) return;
    if (!ok) {
      titelEl.textContent = "Spielabbild fehlt";
      melde("Das gewählte Spielabbild konnte nicht geladen werden. Der Gastgeber kann die Partie beenden und ein anderes Abbild wählen.");
      spielFeld.hidden = true;
      zeigeKnoepfe(false, false, false, false, zustand.hostId === ID);
      zeigeOverlay(true);
      return;
    }
    if (g.hostId === ID) {
      var gespeichert = holeSchnappschuss(g);
      if (gespeichert) {
        try { bruecke.ladeSchnappschuss(gespeichert); } catch (e) {}
      }
    }
    lokalBereit = true;
    wsSenden({ t: "r", r: meinRunde });
    if (zustand.hostId === ID && peerBereit) sendeSchnappschuss();
    setzeSync("Bereit – warte auf Abgleich");
    aktualisiereInfo();
  }

  function wsVerbinden() {
    if (geschlossen) return;
    if (!zustand || !(zustand.du > 0)) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    var proto = location.protocol === "https:" ? "wss://" : "ws://";
    var adresse = proto + location.host + "/api/c64/kanal?room=" + encodeURIComponent(ROOM) +
      "&id=" + encodeURIComponent(ID) + "&token=" + encodeURIComponent(token());
    try { ws = new WebSocket(adresse); } catch (e) { wsZeitplan(); return; }
    ws.onopen = function () {
      wsOffen = true;
      wsVersuch = 0;
      fehler("");
      if (!zustand) hole();
      if (zustand && zustand.status === "spiel" && meinRunde > 0 && !startLaeuft && bruecke.bereit()) {
        lokalBereit = true;
        wsSenden({ t: "r", r: meinRunde });
        if (zustand.hostId === ID && peerBereit) sendeSchnappschuss();
      }
      aktualisiereInfo();
    };
    ws.onmessage = function (ev) {
      if (typeof ev.data !== "string") return;
      zaehleEmpfang(ev.data);
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || !m.t) return;
      if (m.t === "hallo") {
        peerBereit = !!m.gegnerBereit;
        if (peerBereit && lokalBereit && zustand && zustand.hostId === ID && !laufend) sendeSchnappschuss();
        peerDa = !!m.gegnerDa;
        if (typeof m.gegnerBits === "number") {
          fremdBits = m.gegnerBits & 31;
          bruecke.setzeGegnerBits(fremdBits);
        }
        aktualisiereInfo();
        return;
      }
      if (m.t === "zustand") { zustandUebernehmen(m); return; }
      if (m.t === "frame") {
        if (laufend && m.r === meinRunde && zustand && zustand.hostId !== ID) bildpaar(m.b);
        return;
      }
      if (m.t === "i") {
        fremdBits = Number(m.b) & 31;
        if (fremdBits) kurzFremd = fremdBits;
        bruecke.setzeGegnerBits(fremdBits);
        return;
      }
      if (m.t === "r") {
        if (m.r === meinRunde) {
          peerBereit = true;
          if (zustand && zustand.hostId === ID && lokalBereit && !snapLaeuft) sendeSchnappschuss();
          aktualisiereInfo();
        }
        return;
      }
      if (m.t === "snap") { empfangeSchnappschuss(m); return; }
      if (m.t === "snapok") {
        if (m.r === meinRunde && zustand && zustand.hostId === ID) {
          snapLaeuft = false;
          wsSenden({ t: "go", r: meinRunde });
          resumeSpiel();
        }
        return;
      }
      if (m.t === "go") {
        if (m.r === meinRunde) { snapLaeuft = false; resumeSpiel(); }
        return;
      }
      if (m.t === "sx") {
        if (m.r === meinRunde && zustand && zustand.hostId === ID) sendeSchnappschuss();
        return;
      }
      if (m.t === "h") {
        if (m.r !== meinRunde || !m.h || !laufend || !zustand || zustand.hostId === ID) return;
        eigeneHash = bruecke.signatur();
        if (!eigeneHash) return;
        metrik.abgleich++;
        peerHash = m.h;
        var abstand = hamming(eigeneHash, peerHash);
        if (abstand <= ABW_GRENZE) {
          syncAbw = 0;
          syncOk++;
          setzeSync("Abgleich ok");
        } else {
          syncAbw++;
          setzeSync("Abgleich weicht ab (" + syncAbw + "/4)");
          if (syncAbw >= 4) { syncAbw = 0; resyncAnstoss(); }
        }
        return;
      }
      if (m.t === "weg") {
        snapLaeuft = false;
        peerBereit = false;
        peerDa = false;
        if (laufend) { bruecke.pausiere(); laufend = false; setzeSync("Gegner getrennt – warte auf Abgleich"); }
        aktualisiereInfo();
        return;
      }
      if (m.t === "da") {
        peerDa = true;
        if (lokalBereit && !laufend) wsSenden({t:"r", r:meinRunde});
        aktualisiereInfo();
      }
    };
    ws.onclose = function () {
      snapLaeuft = false;
      wsOffen = false;
      if (laufend) { laufend = false; bruecke.pausiere(); setzeSync("Verbindung sucht …"); }
      aktualisiereInfo();
      wsZeitplan();
    };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }

  function wsZeitplan() {
    if (geschlossen) return;
    if (wsTimer) clearTimeout(wsTimer);
    if (!zustand || !(zustand.du > 0)) { wsTimer = 0; return; }
    var warte = Math.min(5000, 1000 * Math.pow(2, Math.min(3, wsVersuch++)));
    wsTimer = setTimeout(function () { wsTimer = 0; wsVerbinden(); }, warte);
  }

  btnCreate.addEventListener("click", function () {
    fuelleSpielWahl();
    api("create", { abbild: spielWahl.value || "mehrspieler-test" });
  });
  btnJoin.addEventListener("click", function () { api("join", {}); });
  btnStart.addEventListener("click", function () { api("start", {}); });
  btnReset.addEventListener("click", function () { api("reset", {}); });
  btnEnde.addEventListener("click", function () { api("ende", { text: "Partie beendet." }); });
  if (spielWahl) spielWahl.addEventListener("change", function () {
    if (zustand && zustand.status === "invited" && zustand.hostId === ID) api("spiel", { abbild: spielWahl.value });
  });
  function lobbyTakt() {
    lobbyTimer = 0;
    if (geschlossen) return;
    // Auch während einer laufenden Partie gelegentlich nachfragen: Wird der
    // Tisch im Connector geschlossen, muss die offene Emulatorseite das merken
    // und darf nicht weiterlaufen.
    if (lokalBereit && peerDa && !peerBereit && !laufend && wsOffen && !snapLaeuft && !snapEmpfangLaeuft && zustand && zustand.status === "spiel") wsSenden({t:"r", r:meinRunde});
    var pruefen = !zustand || !(zustand.du > 0) || zustand.status !== "spiel" || !wsOffen;
    if (!pruefen) {
      lobbyPruefZaehler++;
      if (lobbyPruefZaehler >= 8) { lobbyPruefZaehler = 0; pruefen = true; }
    } else {
      lobbyPruefZaehler = 0;
    }
    if (pruefen) hole();
    lobbyTimer = setTimeout(lobbyTakt, 1000);
  }
  function aufraeumen() {
    clearInterval(takt);
    geschlossen = true;
    if (lobbyTimer) { clearTimeout(lobbyTimer); lobbyTimer = 0; }
    if (wsTimer) { clearTimeout(wsTimer); wsTimer = 0; }
    try { if (ws) ws.close(); } catch (e) {}
  }
  function verlassen() {
    if (geschlossen) return;
    var warSpiel = !!(zustand && zustand.status === "spiel");
    var warHost = !!(zustand && zustand.hostId === ID);
    vergissSchnappschuss(zustand);
    aufraeumen();
    if (warSpiel && warHost) {
      try {
        fetch("/api/c64?room=" + encodeURIComponent(ROOM) + "&action=ende", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: ID, text: "Gastgeber hat den Tisch verlassen." }),
          keepalive: true
        }).catch(function () {});
      } catch (e) {}
    }
    try { bruecke.beendeSpiel(); } catch (e) {}
    try { bruecke.setzeOnlineRolle(0); bruecke.setzeEingabeMelder(null); } catch (e) {}
    laufend = false;
    zustand = null;
    if (overlay) overlay.hidden = true;
    if (infoEl) infoEl.hidden = true;
  }
  window.addEventListener("pagehide", function () { merkeSchnappschuss(); aufraeumen(); });

  starteEingabeMelder();
  fuelleSpielWahl();
  zeigeOverlay(true);
  melde("Verbinde mit dem C64-Tisch …");
  zustandUebernehmen(null);
  hole();
  lobbyTimer = setTimeout(lobbyTakt, 1000);

  window.TGC64Online = {
    startTaste: function (wert) { if (zustand && zustand.hostId === ID) { taste = wert; if (wert) kurzTaste = wert; } },
    verlassen: verlassen,
    zustand: function () {
      return {
        room: ROOM, id: ID, zustand: zustand, runde: meinRunde, laufend: laufend, bilder: bilder,
        eigeneBits: eigeneBits, fremdBits: fremdBits, eigeneHash: eigeneHash, peerHash: peerHash,
        syncAbw: syncAbw, syncOk: syncOk, resyncs: resyncs, peerBereit: peerBereit, peerDa: peerDa,
        wsOffen: wsOffen, snapLaeuft: snapLaeuft, daten: {
          senden: metrik.senden, empfangen: metrik.empfangen,
          gesamt: metrik.senden + metrik.empfangen,
          dauerMs: Date.now() - metrik.start, snapshots: metrik.snapshots, abgleich: metrik.abgleich
        }
      };
    }
  };
})();
