/* ===========================================================================
   Risiko online (Phase 2, 22.11.2026)
   ---------------------------------------------------------------------------
   Geladen von spiele/brettspiele/risiko/risiko.html, wenn die Adresse
   ?room=…&id=…&name=… trägt. Der Server (/api/risiko) führt den Stand und
   prüft jede Aktion; diese Datei baut nur die Lobby und schickt Absichten.
   Ohne Raumangabe bleibt das Spiel wie vorher im Einzelbetrieb.
   ========================================================================= */
(function () {
  "use strict";

  var frage = new URLSearchParams(location.search);
  var RAUM = (frage.get("room") || "").toUpperCase();
  /* Raum und Kennung allein starten keine Online-Runde. Die Brücke wird nur
     über den ausdrücklichen Online-Weg geöffnet; sonst bleibt der lokale
     Startbildschirm stehen. */
  var MODUS = (frage.get("modus") || "").trim();
  if (!RAUM || MODUS !== "online") return;
  document.body.classList.add("onlineLobby");

  /* Ein Einladungslink trägt nur den Raum. Wer ihn öffnet, bekommt hier eine
     eigene Kennung und einen eigenen Namen – nie die des Einladenden. */
  function gespeichert(schluessel) {
    try { return localStorage.getItem(schluessel) || ""; } catch (e) { return ""; }
  }
  function merken(schluessel, wert) {
    try { localStorage.setItem(schluessel, wert); } catch (e) {}
  }
  var ICH = frage.get("id") || gespeichert("tg-risiko-id:" + RAUM);
  if (!ICH) {
    ICH = "r" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    merken("tg-risiko-id:" + RAUM, ICH);
  }
  var MEIN_NAME = (frage.get("name") || gespeichert("tg-risiko-name") || "").trim() || "Spieler";
  merken("tg-risiko-name", MEIN_NAME);

  // Adresse mit eigener Kennung: token.js hängt das Token an jeden Ruf.
  function adresseAuffrischen() {
    try {
      var u = new URL(location.href);
      u.searchParams.set("room", RAUM);
      u.searchParams.set("id", ICH);
      u.searchParams.set("name", MEIN_NAME);
      u.searchParams.set("modus", "online");
      history.replaceState(null, "", u.toString());
    } catch (e) {}
  }
  adresseAuffrischen();

  var SP = window.Risiko;
  if (!SP) return;

  var API = "/api/risiko?room=" + encodeURIComponent(RAUM);
  var spiel = null;          // letzter Serverstand
  var meinPlatz = -1;
  var laeuft = false;        // eine Anfrage ist unterwegs
  var gestartet = false;     // Spielfeld schon aufgebaut
  var letzterFehler = "";
  var takt = 0;
  var abrufLaeuft = false;
  var laeuftSeit = 0;
  var aufgebenBereit = false;
  var letzteZeichnung = "";
  // Der Server nummeriert jeden Stand. Ein verspäteter Abruf darf einen
  // bereits bestätigten Zug nicht wieder auf den alten Stand zurückdrehen.
  var standId = "";
  var standVersion = -1;
  var letztesLebenszeichen = 0;
  var verlasse = false;      // Lobby-Abbruch läuft: keine Lebenszeichen mehr
  var lebensTakt = 0;

  /* ------------------------------------------------------------------ Leiste */
  var leiste = document.createElement("div");
  leiste.id = "fernLeiste";
  leiste.style.cssText = [
    "position:sticky", "top:0", "z-index:60", "display:flex", "flex-wrap:wrap",
    "gap:8px", "align-items:center", "padding:10px 12px", "margin:0 0 10px",
    "background:#0b1a22f2", "color:#e6eef2", "border:1px solid #ffffff26",
    "border-radius:12px", "font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif"
  ].join(";");
  var standText = document.createElement("span");
  standText.style.cssText = "flex:1 1 240px;min-width:0";
  leiste.appendChild(standText);
  var steuerung = document.createElement("span");
  steuerung.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";
  leiste.appendChild(steuerung);

  function knopf(text, aktion, art, breit) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    var stil = [
      "font:inherit", "padding:7px 13px", "border-radius:9px", "cursor:pointer",
      "border:1px solid #ffffff33"
    ];
    if (art === "haupt") {
      stil.push("background:linear-gradient(180deg,#f1dca8,#c9a95f)", "color:#221a0b",
        "font-weight:700", "border-color:#f1dca8");
    } else if (art === "gefahr") {
      stil.push("background:#5a2020", "color:#ffe9e3", "border-color:#e39a8b",
        "font-weight:700");
    } else {
      stil.push("background:#17362b", "color:#e6eef2");
    }
    if (breit) stil.push("flex:1 1 100%", "min-height:44px", "font-size:15px");
    b.style.cssText = stil.join(";");
    b.addEventListener("click", function () { aktion(); });
    steuerung.appendChild(b);
    return b;
  }

  function auswahl(werte, beschriftung) {
    var s = document.createElement("select");
    s.setAttribute("aria-label", beschriftung);
    s.style.cssText = "font:inherit;padding:6px 8px;border-radius:8px;background:#0b1a22;color:#e6eef2;border:1px solid #ffffff33";
    werte.forEach(function (w) {
      var o = document.createElement("option");
      o.value = w[0];
      o.textContent = w[1];
      s.appendChild(o);
    });
    steuerung.appendChild(s);
    return s;
  }

  /* ------------------------------------------------------------------ Server */
  function ruf(aktion, daten) {
    var ziel = API;
    var opt = { headers: { "Content-Type": "application/json" } };
    var abbruch = typeof AbortController === "function" ? new AbortController() : null;
    var frist = 0;
    if (abbruch) {
      opt.signal = abbruch.signal;
      frist = window.setTimeout(function () { abbruch.abort(); }, 8000);
    }
    if (aktion) {
      ziel += "&action=" + encodeURIComponent(aktion);
      opt.method = "POST";
      opt.body = JSON.stringify(Object.assign({ id: ICH }, daten || {}));
    } else {
      ziel += "&id=" + encodeURIComponent(ICH);
      opt.method = "GET";
    }
    return fetch(ziel, opt).then(function (r) {
      return r.text().then(function (text) {
        var d = null;
        try { d = JSON.parse(text); } catch (e) {}
        if (!r.ok) throw new Error((d && d.fehler) || text || ("Fehler " + r.status));
        return d;
      });
    }).finally(function () {
      if (frist) window.clearTimeout(frist);
    });
  }

  // Aktionen werden nie verworfen: sie warten in einer Schlange, bis der
  // laufende Ruf fertig ist. Der Abgleich hat dafür einen eigenen Haken.
  var warteschlange = [];
  var sendetGerade = false;

  function sende(aktion, daten, danach) {
    warteschlange.push([aktion, daten || {}, danach]);
    sendeNaechste();
  }

  function sendeNaechste() {
    if (sendetGerade || !warteschlange.length) return;
    sendetGerade = true;
    var auftrag = warteschlange.shift();
    var danach = auftrag[2];
    ruf(auftrag[0], auftrag[1]).then(function (d) {
      letzterFehler = "";
      if (d && d.game) uebernehmen(d.game);
      if (danach) danach(true, d);
    }).catch(function (e) {
      letzterFehler = e.message;
      if (danach) danach(false, e);
    }).then(function () {
      sendetGerade = false;
      if (!verlasse) {
        zeichneLeiste();
        sendeNaechste();
      }
    });
  }

  /* ------------------------------------------------------- Name und Einladung */
  function nameFeld() {
    var f = document.createElement("input");
    f.type = "text";
    f.value = MEIN_NAME;
    f.maxLength = 14;
    f.setAttribute("aria-label", "Dein Name");
    f.title = "Dein Name";
    f.style.cssText = "font:inherit;padding:6px 8px;width:110px;border-radius:8px;" +
      "background:#0b1a22;color:#e6eef2;border:1px solid #ffffff33";
    f.addEventListener("change", function () {
      var neu = (f.value || "").trim().slice(0, 14) || "Spieler";
      MEIN_NAME = neu;
      merken("tg-risiko-name", neu);
      adresseAuffrischen();
      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: RAUM, id: ICH, name: neu, umbenennen: true, active: true })
      }).then(function () { abholen(); }).catch(function () {});
      zeichneLeiste();
    });
    steuerung.appendChild(f);
  }

  function einladungsLink() {
    return location.origin + location.pathname + "?room=" + encodeURIComponent(RAUM) + "&modus=online";
  }

  function linkKnopf() {
    knopf("Link kopieren", function () {
      var adresse = einladungsLink();
      var fertig = function () {
        letzterFehler = "";
        standText.textContent = "Einladungslink kopiert: " + adresse;
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(adresse).then(fertig, function () {
          window.prompt("Einladungslink:", adresse);
        });
      } else {
        window.prompt("Einladungslink:", adresse);
      }
    });
  }

  /* ------------------------------------------------------- Lobby verlassen */
  function raumVerlassen() {
    if (verlasse) return;
    // Ab jetzt keine Lebenszeichen und keine Abrufe mehr: Sonst könnte der
    // 20-Sekunden-Takt den gerade entfernten Platz wieder anlegen, bevor die
    // Seite zum Startbildschirm wechselt.
    verlasse = true;
    letzterFehler = "";
    standText.textContent = "Lobby wird verlassen …";
    sende("leave", {}, function (ok, d) {
      if (ok) {
        window.clearInterval(takt);
        window.clearInterval(lebensTakt);
        // Ohne Raumangabe startet dieselbe Seite wieder im Einzelbetrieb.
        window.location.replace(location.pathname);
        return;
      }
      // Der Server hat nicht aufgeräumt (etwa weil die Partie schon läuft):
      // Der Platz bleibt, die Leiste erklärt warum und nimmt weiter teil.
      verlasse = false;
      letzterFehler = (d && d.message) || "Lobby verlassen fehlgeschlagen.";
      zeichneLeiste();
    });
  }

  /* ---------------------------------------------------------------- Anzeigen */
  function namen() {
    return (spiel.spieler || []).map(function (p) {
      return p.name + (p.bot ? " (KI)" : "") + (p.bereit ? " ✓" : "");
    }).join(" · ");
  }

  function zeichneLeiste() {
    steuerung.innerHTML = "";
    if (!spiel) {
      knopf("Raum verlassen", raumVerlassen, "gefahr");
      nameFeld();
      standText.textContent = "Raum " + RAUM + " – noch keine Partie." + (letzterFehler ? " " + letzterFehler : "");
      var zahl = auswahl([[2, "2 Spieler"], [3, "3 Spieler"], [4, "4 Spieler"],
        [5, "5 Spieler"], [6, "6 Spieler"]], "Spielerzahl");
      zahl.value = "4";
      knopf("Partie eröffnen", function () {
        sende("create", { anzahl: parseInt(zahl.value, 10), modus: "welt" });
      }, "haupt");
      return;
    }
    if (spiel.status === "invited") {
      knopf("Lobby verlassen", raumVerlassen, "gefahr");
      nameFeld();
      linkKnopf();
      standText.textContent = "Lobby " + spiel.spieler.length + "/" + spiel.anzahl + ": " + namen() +
        (meinPlatz < 0 ? " – du sitzt noch nicht" : "") + (letzterFehler ? " · " + letzterFehler : "");
      if (meinPlatz < 0) {
        knopf("Platz nehmen", function () { sende("join"); }, "haupt");
        return;
      }
      if (meinPlatz !== 0) {
        // Der Knopf schickt den gewünschten Zustand, nicht „schalte um“: Ein
        // zweiter Druck (Doppelklick, langsamer Ruf) hebt die Bereitschaft
        // damit nicht wieder auf.
        var ichBereit = !!spiel.spieler[meinPlatz].bereit;
        knopf(ichBereit ? "Doch nicht bereit" : "Bereit", function () { sende("ready", { bereit: !ichBereit }); });
        return;
      }
      // Gastgeber: Modus, Tempo, Start.
      var modus = auswahl([["welt", "Weltherrschaft"], ["schnell", "Schnellspiel"],
        ["kontinent", "Kontinentkrieg"], ["mission", "Geheime Mission"],
        ["hauptstadt", "Hauptstadtkrieg"], ["team", "Teamkrieg"]], "Spielmodus");
      modus.value = spiel.modus || "welt";
      modus.addEventListener("change", function () { sende("modus", { modus: modus.value }); });
      var tempo = auswahl([["schnell", "Tempo schnell"], ["normal", "Tempo normal"], ["langsam", "Tempo langsam"]], "Tempo");
      tempo.value = spiel.pause || "normal";
      tempo.addEventListener("change", function () { sende("pause", { pause: tempo.value }); });
      knopf("Partie starten", function () { sende("start"); }, "haupt", true);
      return;
    }

    if (spiel.status === "finished") {
      var sieger = spiel.sieger >= 0 && spiel.spieler[spiel.sieger] ? spiel.spieler[spiel.sieger].name : "–";
      standText.textContent = "Beendet – " + sieger + " gewinnt. " + (spiel.siegGrund || "") +
        (letzterFehler ? " · " + letzterFehler : "");
      knopf("Neue Runde", function () { sende("neu"); }, "haupt");
      return;
    }

    var dran = spiel.spieler[spiel.current] || spiel.spieler[spiel.amZug] || {};
    var ichDran = meinPlatz === spiel.amZug;
    standText.textContent = (ichDran ? "Du bist am Zug" : (dran.name || "?") + " ist am Zug") +
      " · Runde " + spiel.runde + " · " + (spiel.phase || "") +
      (letzterFehler ? " · " + letzterFehler : "");
    if (meinPlatz >= 0) {
      // Zwei Klicks statt Dialog: der erste fragt nach, der zweite gibt auf.
      knopf(aufgebenBereit ? "Wirklich aufgeben?" : "Aufgeben", function () {
        if (!aufgebenBereit) {
          aufgebenBereit = true;
          letzteZeichnung = "";
          zeichneLeiste();
          window.setTimeout(function () {
            if (aufgebenBereit) { aufgebenBereit = false; letzteZeichnung = ""; zeichneLeiste(); }
          }, 4000);
          return;
        }
        aufgebenBereit = false;
        sende("aufgeben");
      });
    }
  }

  function uebernehmen(d) {
    if (!d) return;
    if (String(d.id || "") !== standId) {
      standId = String(d.id || "");
      standVersion = -1;
    }
    if (typeof d.version === "number") {
      if (standVersion >= 0 && d.version < standVersion) return;
      standVersion = d.version;
    }
    spiel = d;
    meinPlatz = -1;
    (spiel.spieler || []).forEach(function (p, i) { if (p.id === ICH) meinPlatz = i; });
    if (spiel.status === "active" || spiel.status === "finished") {
      if (!gestartet) {
        gestartet = true;
        try {
          SP.fern(schnittstelle);
        } catch (e) {
          // Das Feld wird auch ohne Schmuck aufgebaut; der Stand kommt gleich.
          console.error("Spielfeld:", e);
        }
        /* Kein erzwungenes Zoomen: Die Karte startet in Normalgröße, ihre
           Trefferflächen sind auch auf dem Handy groß genug. */
      }
      SP.fernStand(spiel);
    } else {
      /* Solange der Server keine laufende Partie meldet, bleibt die
         Einrichtung als Startbildschirm sichtbar. */
      document.getElementById("spiel").hidden = true;
      document.getElementById("einrichtung").hidden = false;
      document.getElementById("btnStart").hidden = true;
    }
    // Nur neu bauen, wenn sich wirklich etwas gezeigt hat: sonst verliert das
    // Namensfeld bei jedem Abgleich den Fokus und Knopfklicks gehen ins Leere.
    var zeichen = JSON.stringify([spiel.status, spiel.phase, spiel.runde, spiel.amZug,
      spiel.pool, spiel.anzahl, meinPlatz, spiel.sieger, spiel.grund, letzterFehler,
      (spiel.spieler || []).map(function (p) {
        return [p.id, p.name, p.land, p.armeen, p.bereit];
      })]);
    if (zeichen === letzteZeichnung) return;
    letzteZeichnung = zeichen;
    zeichneLeiste();
  }

  var schnittstelle = {
    sende: function (aktion, daten) { sende(aktion, daten); },
    dran: function () { return !!spiel && spiel.status === "active" && meinPlatz === spiel.amZug; },
    platz: function () { return meinPlatz; },
    bereit: function () {}
  };

  /* --------------------------------------------------------------- Abgleich */
  function abholen() {
    if (verlasse) return;
    // Ein hängender Ruf darf den Takt nicht für immer blockieren.
    if (abrufLaeuft) {
      if (Date.now() - laeuftSeit < 6000) return;
      abrufLaeuft = false;
    }
    abrufLaeuft = true;
    laeuftSeit = Date.now();
    ruf().then(function (d) {
      if (d && d.game) uebernehmen(d.game);
    }).catch(function (e) {
      letzterFehler = e.message;
      zeichneLeiste();
    }).then(function () { abrufLaeuft = false; },
      function () { abrufLaeuft = false; });
  }

  /* ------------------------------------------------------------------- Start */
  document.body.insertBefore(leiste, document.body.firstChild);
  // Im Online-Betrieb führt immer der Server. Die Einrichtung bleibt als
  // Startbildschirm stehen; erst eine laufende Partie zeigt das Spielfeld.
  document.getElementById("btnStart").hidden = true;
  document.getElementById("spiel").hidden = true;
  zeichneLeiste();

  fetch("/api/presence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ room: RAUM, id: ICH, name: MEIN_NAME, neu: true, active: true })
  }).then(function () { return ruf("rejoin"); }).then(function (d) {
    if (d && d.game) uebernehmen(d.game);
  }).catch(function () {
    // Noch keine Partie im Raum: Lobby zeigen, der Gastgeber eröffnet.
    spiel = null;
    zeichneLeiste();
  });

  /* Lebenszeichen: Wer nur den Stand abruft, bleibt sonst nach 150 s nicht
     als Spieler erkannt, und der Raum räumt seinen Platz weg. Der Takt ist
     bewusst kurz: Ein Handy drosselt Hintergrund-Timer, aber ein sichtbarer
     Tab darf nie als „keine Spielseite“ gelten. */
  lebensTakt = window.setInterval(function () {
    if (verlasse) return;
    fetch("/api/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room: RAUM, id: ICH, name: MEIN_NAME, active: true })
    }).catch(function () {});
    if (document.visibilityState === "hidden") verstecktMelden();
    else wiederSichtbar();
  }, 20000);

  /* Ein Hintergrund-Tab meldet sich als versteckt: Der Server hält Sitz und
     Partie dann bis zu fünf Minuten stehen, statt sie nach 90 s zu beenden.
     Das Signal muss vor dem Einfrieren raus – ein eingefrorener Tab sendet
     später nichts mehr. Beim Zurückkommen wird die Marke gelöscht. */
  function verstecktMelden() {
    fetch("/api/imspiel?room=" + encodeURIComponent(RAUM) + "&id=" + encodeURIComponent(ICH) +
      "&seite=versteckt", { keepalive: true }).catch(function () {});
  }
  /* Ein geschlossener Tab meldet sich ab; der Server gibt dem Platz zehn
     Sekunden Schonfrist (Neuladen) und räumt ihn danach über denselben
     Lobby-Weg wie „Lobby verlassen“ auf. Bei bfcache-Rückkehr bleibt der
     Platz stehen. */
  function wegMelden() {
    if (verlasse) return;
    fetch("/api/raum/verlassen?room=" + encodeURIComponent(RAUM) + "&id=" + encodeURIComponent(ICH), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ICH }),
      keepalive: true
    }).catch(function () {});
  }
  function wiederSichtbar() {
    if (document.visibilityState === "hidden") return;
    fetch("/api/imspiel?room=" + encodeURIComponent(RAUM) + "&id=" + encodeURIComponent(ICH),
      { cache: "no-store" }).catch(function () {});
  }
  /* Jede echte Spielaktion – Tippen, Klicken, Taste – ist ein Lebenszeichen.
     Der Takt verhindert nur, dass ein Finger-Scroll viele Rufe auslöst. */
  function lebenszeichen() {
    var jetzt = Date.now();
    if (jetzt - letztesLebenszeichen < 4000) return;
    letztesLebenszeichen = jetzt;
    wiederSichtbar();
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      verstecktMelden();
    } else {
      wiederSichtbar();
      abrufLaeuft = false;
      abholen();
    }
  });
  /* „freeze“ kommt auf modernen Handys kurz vor dem Einfrieren; „resume“
     danach. So bleibt die Partie auch dann stehen, wenn der Bildschirm
     gesperrt wird, ohne dass noch ein Timer laufen kann. */
  document.addEventListener("freeze", verstecktMelden);
  document.addEventListener("resume", function () {
    wiederSichtbar();
    abrufLaeuft = false;
    abholen();
  });
  window.addEventListener("pagehide", function (ev) {
    // Eine laufende Partie behält die lange Schonfrist: Ein versehentlich
    // geschlossener Tab darf sie nicht nach zehn Sekunden beenden. In der
    // Lobby zählt das Schließen dagegen als Gehen; dort bleibt der Platz nur
    // die Neulade-Frist stehen.
    if (ev.persisted || (spiel && spiel.status === "active")) {
      verstecktMelden();
      return;
    }
    // Kein zweites Lebenszeichen neben dem Abmelden: /api/imspiel setzt Last
    // auf jetzt, /api/raum/verlassen setzt WegSeit. Kamen beide gleichzeitig
    // an, sah der geschlossene Tab wie ein Neuladen aus und blieb stehen.
    wegMelden();
  });
  window.addEventListener("pageshow", function () {
    wiederSichtbar();
    abrufLaeuft = false;
    abholen();
  });
  ["pointerdown", "touchstart", "keydown"].forEach(function (ereignis) {
    document.addEventListener(ereignis, lebenszeichen, { passive: true });
  });
  window.addEventListener("risiko:aktivitaet", lebenszeichen);
  if (document.visibilityState === "hidden") {
    verstecktMelden();
  } else {
    wiederSichtbar();
  }

  takt = window.setInterval(abholen, 600);
  // Ein Hintergrund-Tab darf seinen Takt drosseln: beim Zurückkommen sofort
  // nachsehen und sich neu anmelden, statt auf den nächsten Schlag zu warten.
  ["visibilitychange", "focus", "pageshow", "online"].forEach(function (ereignis) {
    window.addEventListener(ereignis, function () {
      if (document.hidden) return;
      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: RAUM, id: ICH, name: MEIN_NAME, active: true })
      }).catch(function () {});
      abrufLaeuft = false;
      abholen();
    });
  });
  window.addEventListener("beforeunload", function () { window.clearInterval(takt); });
})();
