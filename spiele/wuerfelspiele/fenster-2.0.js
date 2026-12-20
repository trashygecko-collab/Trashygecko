/* Fenster würfeln – Schnittstelle 2.0
   Aktionen: wurf, halten, neu, zurueck
   Ereignisse: fenster:bereit|ende|pausiert|weiter
*/
(function () {
  "use strict";

  var VERSION = "2.0.0";
  var NAME = "Fenster";
  var haken = window.TGW && TGW.schnittstelle;
  var bereit = false;
  var bereitLoeser = null;
  var bereitVersprechen = new Promise(function (aufloesen) { bereitLoeser = aufloesen; });

  function ok(zusatz) { return Object.assign({ ok: true }, zusatz || {}); }
  function fehler(code, zusatz) { return Object.assign({ ok: false, fehler: code }, zusatz || {}); }
  function hat(objekt, feld) { return Object.prototype.hasOwnProperty.call(objekt, feld); }
  function text(wert) { return typeof wert === "string"; }
  function aktuelleVariante() {
    var def = window.TGW && TGW.spiele && TGW.spiele.fenster;
    return def && typeof def.aktuelleVariante === "function" ? def.aktuelleVariante() : "original";
  }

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
      window.dispatchEvent(new CustomEvent("fenster:bereit", { detail: { version: VERSION } }));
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

    var erlaubt = ["modus", "spielerzahl", "namen", "stil", "variante"];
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
    if (k.variante !== undefined && (typeof k.variante !== "string" || ["original", "haus"].indexOf(k.variante) < 0)) {
      return fehler("unbekannte-variante");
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
    if (k.variante !== undefined) {
      var def = window.TGW && TGW.spiele && TGW.spiele.fenster;
      if (def && typeof def.varianteSetzen === "function") def.varianteSetzen(k.variante);
    }
    if (!haken.start(namen)) return fehler("spiel-laeuft");
    return ok({
      modus: "lokal",
      spielerzahl: anzahl,
      stil: window.TGStil ? TGStil.hole() : "klassisch",
      variante: aktuelleVariante()
    });
  }

  function einstellungen() {
    if (!haken) return {};
    return haken.einstellungen();
  }

  function zustand() {
    if (!haken) return { laeuft: false, pausiert: false, tick: 0, startbildschirm: true, variante: aktuelleVariante() };
    var stand = haken.zustand();
    stand.variante = aktuelleVariante();
    return stand;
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
    if (name === "wurf") {
      var vorWurf = zustand();
      if (!vorWurf.laeuft) return fehler("spiel-laeuft-nicht");
      if (vorWurf.pausiert) return fehler("aktion-nicht-erlaubt");
      var spieler = vorWurf.spieler[vorWurf.dran];
      if (spieler && spieler.wuerfe >= 3) return fehler("aktion-nicht-erlaubt");
      if (!haken.aktion("wurf", d)) return fehler("aktion-nicht-erlaubt");
      var nachWurf = zustand();
      return ok({
        wurf: nachWurf.wuerfel,
        wert: nachWurf.wert,
        wuerfe: nachWurf.spieler[nachWurf.dran] ? nachWurf.spieler[nachWurf.dran].wuerfe : 0
      });
    }
    if (name === "halten") {
      var vorHalten = zustand();
      if (!vorHalten.laeuft) return fehler("spiel-laeuft-nicht");
      if (vorHalten.pausiert || !vorHalten.wuerfel || !vorHalten.wuerfel.length) {
        return fehler("aktion-nicht-erlaubt");
      }
      if (!haken.aktion("halten", d)) return fehler("aktion-nicht-erlaubt");
      return ok({ halten: true });
    }
    return fehler("unbekannte-aktion");
  }

  var api = {
    name: "Fenster würfeln",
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
