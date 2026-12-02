/* GECKO SHOOTER – Ton. Nur eigene WAV-Dateien aus assets/sounds.
   Kein Server, kein CDN, keine Autoplay-Umgehung: Musik startet erst nach
   einer echten Spieleraktion (Startknopf). */
(function () {
  "use strict";
  var i = window.GeckoShooter.__intern;
  var vorrat = {};
  var musik = null;
  var musikWelt = null;
  var soundAn = true;
  var letzte = {};
  var gleichzeitig = 0;

  function quelle(name) {
    if (i.sounds[name]) return i.sounds[name];
    for (var k in i.welten) {
      if (i.welten[k] && i.welten[k].musik && name === "musik-" + k) return i.welten[k].musik;
    }
    return null;
  }

  function hole(name) {
    var src = quelle(name);
    if (!src) return null;
    if (!vorrat[name]) {
      try {
        var a = new Audio(src);
        a.preload = "auto";
        a.volume = 0.55;
        vorrat[name] = a;
      } catch (e) { return null; }
    }
    return vorrat[name];
  }

  function spiele(name, lautstaerke) {
    if (!soundAn) return false;
    var basis = hole(name);
    if (!basis) return false;
    var jetzt = Date.now();
    if (letzte[name] && jetzt - letzte[name] < 32) return false;
    letzte[name] = jetzt;
    var a = basis.cloneNode();
    a.volume = Math.max(0, Math.min(1, lautstaerke === undefined ? 0.55 : lautstaerke));
    try {
      var p = a.play();
      if (p && p.catch) p.catch(function () { /* stumm geschalteter Browser */ });
    } catch (e) { return false; }
    gleichzeitig++;
    if (gleichzeitig > 10) gleichzeitig = 0;
    return true;
  }

  function starteMusik(weltId) {
    if (!soundAn) return;
    var w = i.welten[weltId];
    if (!w || !w.musik) return;
    if (musikWelt === weltId && musik && !musik.paused) return;
    stoppeMusik();
    try {
      musik = new Audio(w.musik);
      musik.loop = true;
      musik.volume = 0.24;
      musik.preload = "auto";
      musikWelt = weltId;
      var p = musik.play();
      if (p && p.catch) p.catch(function () { /* Startgeste fehlt noch */ });
    } catch (e) { musik = null; }
  }

  function stoppeMusik() {
    if (musik) {
      try { musik.pause(); musik.currentTime = 0; } catch (e) {}
    }
    musik = null;
    musikWelt = null;
  }

  function setzeSound(an) {
    soundAn = Boolean(an);
    if (!soundAn) stoppeMusik();
  }

  function vorladen() {
    Object.keys(i.sounds).forEach(function (name) { hole(name); });
    Object.keys(i.welten).forEach(function (id) {
      var w = i.welten[id];
      if (w && w.musik) {
        try {
          var a = new Audio(w.musik);
          a.preload = "auto";
          a.volume = 0.24;
          a.loop = true;
          vorrat["musik-" + id] = a;
        } catch (e) {}
      }
    });
  }

  i.ton = {
    spiele: spiele,
    starteMusik: starteMusik,
    stoppeMusik: stoppeMusik,
    setzeSound: setzeSound,
    istAn: function () { return soundAn; },
    vorladen: vorladen
  };
})();
