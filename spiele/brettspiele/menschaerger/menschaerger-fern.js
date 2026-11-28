/* Mensch ärgere dich nicht – Online-Brücke (Schnittstelle 2.0, 28.11.2026)
   -------------------------------------------------------------------------
   Der Server (/api/maensync) führt Würfel, Figuren, Schlagen und Bots. Diese
   Datei schickt nur Absichten (wurf, figur) und schiebt den bestätigten Stand
   über laden() in das Spiel. Sie überträgt nie einen vollständigen Spielstand
   und liest Raum/Kennung nur aus der vom Connector gesetzten Adresse. Ohne
   ?modus=online oder ohne Raum bleibt die Offline-Partie unberührt. */
(function () {
  "use strict";

  var frage = new URLSearchParams(location.search);
  var RAUM = (frage.get("room") || "").trim().toUpperCase();
  var ICH = (frage.get("id") || "").trim();
  var MODUS = (frage.get("modus") || "").trim();
  if (MODUS !== "online" || !/^TG-[A-Z0-9]{4,12}$/.test(RAUM) || !ICH) return;

  var SP = window.MenschAergereDichNicht;
  if (!SP) return;

  var spiel = null;
  var letzteVersion = -1;
  var meinPlatz = -1;
  var warteschlange = [];
  var sendet = false;
  var takt = 0;

  function melden(text) {
    var el = document.getElementById("meldung");
    if (el) el.textContent = text;
  }

  function ruf(aktion, daten) {
    var ziel = "/api/maensync?room=" + encodeURIComponent(RAUM);
    var opt = { headers: { "Content-Type": "application/json" } };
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
        if (!r.ok) throw new Error((d && d.fehler) || (d && d.error) || text || ("Fehler " + r.status));
        return d;
      });
    });
  }

  function sende(aktion, daten) {
    warteschlange.push([aktion, daten || {}]);
    sendeNaechste();
  }

  function sendeNaechste() {
    if (sendet || !warteschlange.length) return;
    sendet = true;
    var auftrag = warteschlange.shift();
    ruf(auftrag[0], auftrag[1]).then(function (d) {
      if (d && d.game) uebernehmen(d.game);
    }).catch(function (e) {
      melden("Aktion abgelehnt: " + e.message);
    }).then(function () {
      sendet = false;
      sendeNaechste();
    });
  }

  function uebernehmen(d) {
    if (!d) return;
    spiel = d;
    var stand = d.stand;
    if (!stand || !Array.isArray(stand.spieler) || !stand.spieler.length) {
      // Vor dem Start steht noch kein Brettstand. Dann bleibt der normale
      // Startbildschirm offen und zeigt die vereinbarte Tischkonfiguration.
      if (SP.lobby) SP.lobby(d, ICH);
      return;
    }
    var platz = -1;
    for (var i = 0; i < d.spieler.length; i++) {
      if (d.spieler[i].id === ICH) { platz = i; break; }
    }
    meinPlatz = platz;
    if (platz >= 0) SP.platz(platz);
    // Namen und Bot-Kennzeichen kommen aus der Sitzliste, die Züge aus dem
    // serverseitigen Stand. Nur der Server entscheidet, wer dran ist.
    stand.spieler.forEach(function (p, i) {
      var sitz = d.spieler[i];
      if (sitz) {
        p.name = sitz.name || p.name;
        p.mensch = !sitz.bot;
      }
    });
    SP.laden(stand);
    if (d.status === "finished" && d.sieger >= 0 && d.spieler[d.sieger]) {
      melden(d.spieler[d.sieger].name + " hat gewonnen.");
    }
  }

  function holen() {
    if (document.hidden) return;
    ruf(null).then(function (d) {
      var g = d && d.game;
      if (!g) return;
      if (g.version !== letzteVersion) {
        letzteVersion = g.version;
        uebernehmen(g);
      }
    }).catch(function () {});
  }

  // Vor dem ersten Stand ist das Spiel im Online-Modus; Aktionen werden erst
  // nach dem Serverstand erlaubt.
  SP.platz(0);
  window.MenschOnline = { sende: sende, stand: function () { return spiel; } };

  holen();
  takt = window.setInterval(holen, 1000);
  window.addEventListener("pagehide", function () {
    if (takt) window.clearInterval(takt);
    takt = 0;
  });
})();
