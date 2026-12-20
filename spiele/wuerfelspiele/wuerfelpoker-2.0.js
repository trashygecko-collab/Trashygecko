/* Würfelpoker – Schnittstelle 2.0
   Aktionen: wurf, halten (mit {index}), nochmal, werten, neu, zurueck
   Ereignisse: wuerfelpoker:bereit|ende|pausiert|weiter
*/
(function () {
  "use strict";

  var VERSION = "2.0.0";
  var NAME = "Wuerfelpoker";
  var haken = window.TGW && TGW.schnittstelle;
  var bereit = false;
  var bereitLoeser = null;
  var bereitVersprechen = new Promise(function (aufloesen) { bereitLoeser = aufloesen; });

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }
  function hat(objekt, feld) { return Object.prototype.hasOwnProperty.call(objekt, feld); }
  function text(wert) { return typeof wert === "string"; }

  /* Im Connector steht der Spieltitel schon über dem Rahmen. Dort entfällt
     die eigene dreizeilige Überschrift des Rahmens; eigenständig bleibt sie. */
  function entferneDoppelteUeberschrift() {
    var eingebettet = false;
    try { eingebettet = window.self !== window.top; } catch (e) { eingebettet = true; }
    if (!eingebettet) return;
    var kopf = document.querySelector(".kopf .rahmen-kopf");
    if (kopf) kopf.remove();
  }

  function meldeBereit() {
    if (bereit) return;
    bereit = true;
    try {
      window.dispatchEvent(new CustomEvent("wuerfelpoker:bereit", { detail: { version: VERSION } }));
    } catch (e) { /* ohne CustomEvent bleibt das Spiel bedienbar */ }
    if (bereitLoeser) {
      bereitLoeser(ok({ version: VERSION }));
      bereitLoeser = null;
    }
  }

  function start(konfiguration) {
    if (!bereit || !haken) return fehler("spiel-nicht-bereit");
    var k = konfiguration;
    if (k === undefined || k === null) k = {};
    if (typeof k !== "object" || Array.isArray(k)) return fehler("konfiguration-muss-objekt-sein");

    var erlaubt = ["modus", "spielerzahl", "namen", "stil"];
    for (var feld in k) {
      if (hat(k, feld) && erlaubt.indexOf(feld) < 0) return fehler("unbekanntes-feld", { feld: feld });
    }
    if (k.modus !== undefined && k.modus !== "lokal") return fehler("unbekannter-modus");
    if (k.spielerzahl !== undefined &&
        (!Number.isInteger(k.spielerzahl) || k.spielerzahl < 1 || k.spielerzahl > 6)) {
      return fehler("spielerzahl-muss-1-bis-6-sein");
    }
    if (k.namen !== undefined) {
      if (!Array.isArray(k.namen)) return fehler("namen-muessen-liste-sein");
      for (var i = 0; i < k.namen.length; i++) {
        if (!text(k.namen[i])) return fehler("namen-muessen-text-sein");
      }
    }
    if (k.stil !== undefined && !text(k.stil)) return fehler("stil-muss-text-sein");
    if (k.stil !== undefined && ["klassisch", "maedchen", "buben"].indexOf(k.stil) < 0) {
      return fehler("unbekannter-stil");
    }

    if (haken.zustand().laeuft) return fehler("spiel-laeuft");

    var anzahl = k.spielerzahl || (k.namen ? k.namen.length : 2);
    if (anzahl < 1 || anzahl > 6) return fehler("spielerzahl-muss-1-bis-6-sein");
    var namen = [];
    for (var n = 0; n < anzahl; n++) {
      var wert = k.namen && k.namen[n] ? String(k.namen[n]).trim() : "";
      namen.push((wert || "Spieler " + (n + 1)).slice(0, 14));
    }

    if (k.stil !== undefined && window.TGStil) TGStil.setze(k.stil);
    if (!haken.start(namen)) return fehler("spiel-laeuft");
    return ok({
      modus: "lokal",
      spielerzahl: anzahl,
      stil: window.TGStil ? TGStil.hole() : "klassisch"
    });
  }

  function einstellungen() {
    if (!haken) return {};
    return haken.einstellungen();
  }

  function zustand() {
    if (!haken) return { laeuft: false, pausiert: false, tick: 0, startbildschirm: true };
    return haken.zustand();
  }

  function startbildschirm() {
    if (!bereit || !haken) return fehler("spiel-nicht-bereit");
    haken.startbildschirm();
    return ok({ startbildschirm: true });
  }

  function stop() {
    return startbildschirm();
  }

  function pause() {
    if (!bereit || !haken) return fehler("spiel-nicht-bereit");
    if (!zustand().laeuft) return fehler("spiel-laeuft-nicht");
    haken.pause();
    return ok({ pausiert: true });
  }

  function resume() {
    if (!bereit || !haken) return fehler("spiel-nicht-bereit");
    if (!zustand().laeuft) return fehler("spiel-laeuft-nicht");
    haken.resume();
    return ok({ pausiert: false });
  }

  function rahmenpruefung(vorher) {
    if (!vorher.laeuft) return "spiel-laeuft-nicht";
    if (vorher.pausiert) return "aktion-nicht-erlaubt";
    return "";
  }

  function aktion(name, daten) {
    if (!bereit || !haken) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string" || !name) return fehler("unbekannte-aktion");
    var d = daten;
    if (d === undefined) d = {};
    if (d === null || typeof d !== "object" || Array.isArray(d)) return fehler("daten-muessen-objekt-sein");

    if (name === "zurueck") return startbildschirm();
    if (name === "neu") {
      if (zustand().pausiert) return fehler("aktion-nicht-erlaubt");
      if (!haken.aktion("neu", d)) return fehler("aktion-nicht-erlaubt");
      return ok({ neu: true });
    }

    var vor = zustand();
    var fehlercode = rahmenpruefung(vor);
    if (fehlercode) return fehler(fehlercode);
    var spieler = vor.spieler[vor.dran] || {};
    var hand = spieler.hand || [];

    if (name === "wurf") {
      if (spieler.fertig) return fehler("aktion-nicht-erlaubt");
      if (hand.length) return fehler("aktion-nicht-erlaubt");
      if (!haken.aktion("wurf", d)) return fehler("aktion-nicht-erlaubt");
      return ok({ wurf: zustand().wuerfel, blatt: spieler.blatt });
    }
    if (name === "halten") {
      if (spieler.fertig || !hand.length) return fehler("aktion-nicht-erlaubt");
      if (!Number.isInteger(d.index)) return fehler("index-muss-ganzzahl-sein");
      if (d.index < 0 || d.index > 4) return fehler("index-nicht-erlaubt");
      if (!haken.aktion("wuerfel", { index: d.index })) return fehler("aktion-nicht-erlaubt");
      return ok({ index: d.index, halten: zustand().spieler[vor.dran].halten });
    }
    if (name === "nochmal") {
      if (spieler.fertig || !hand.length) return fehler("aktion-nicht-erlaubt");
      if (spieler.nachwuerfe >= 2) return fehler("aktion-nicht-erlaubt");
      if (!haken.aktion("nochmal", d)) return fehler("aktion-nicht-erlaubt");
      return ok({ wurf: zustand().wuerfel, nachwuerfe: spieler.nachwuerfe + 1 });
    }
    if (name === "werten") {
      if (spieler.fertig || !hand.length) return fehler("aktion-nicht-erlaubt");
      var vorPunkte = spieler.punkte || 0;
      if (!haken.aktion("fertig", d)) return fehler("aktion-nicht-erlaubt");
      var nach = zustand();
      var danach = nach.spieler[vor.dran] || {};
      var wertung = (danach.haende || []).length ? danach.haende[danach.haende.length - 1] : null;
      return ok({
        wertung: wertung,
        punkte: danach.punkte,
        dazu: (danach.punkte || 0) - vorPunkte,
        blatt: danach.blatt,
        fertig: !!danach.fertig
      });
    }
    return fehler("unbekannte-aktion");
  }

  var api = {
    name: "Würfelpoker",
    version: VERSION,
    get bereit() { return bereit; },
    whenReady: function () {
      return bereit ? Promise.resolve(ok({ version: VERSION })) : bereitVersprechen;
    },
    start: start,
    einstellungen: einstellungen,
    zustand: zustand,
    startbildschirm: startbildschirm,
    stop: stop,
    pause: pause,
    resume: resume,
    aktion: aktion
  };
  Object.freeze(api);
  window[NAME] = api;

  if (!haken) {
    meldeBereit();
    return;
  }
  haken.whenReady().then(function () {
    entferneDoppelteUeberschrift();
    meldeBereit();
  }, function () {
    meldeBereit();
  });
})();
