/* --- Zentrale Chat-Bedienung für den Connector -----------------------------
   Gehört zur Oberfläche (connector.html), zu keinem Spiel: Sie liest den Chat
   und das Spielfenster, die dort ohnehin stehen, und legt einen kleinen
   schwebenden Knopf darüber.

     · Chat als Overlay über dem Spiel: Knopf öffnet, Knopf schließt wieder
     · Zähler für ungelesene Nachrichten
     · Position frei verschiebbar, je Spiel gemerkt
     · im PC-Layout und am Handy dieselbe Bedienung; nur im Vollbild des
       Spielfelds unsichtbar

   Der Knopf ist 46 px groß und fängt nur seine eigenen Berührungen ab – kein
   Schleier über dem Spielfeld, die Seite bleibt normal scrollbar.

   Das Overlay selbst gehört zur Seite: body.chat-offen zeigt #chatbox über
   dem Spiel (Regeln in connector.html). Diese Datei schaltet nur die Klasse
   und führt den Zähler. */
(function () {
  "use strict";
  if (window.TGMobil) return;

  var GROESSE = 46;   // px, zugleich Mindestabstand zum Bildschirmrand
  var RAND = 8;
  var ZIEH_WEG = 6;   // ab so vielen px gilt eine Berührung als Ziehen

  var knopf = null, zeichen = null, zaehler = null;
  var holeChat = null, holeSpiel = null;
  var spiel = "";                        // Kennung des offenen Spiels
  var ungelesen = 0;
  var position = { x: 0, y: 0 };
  var griff = null;                      // laufende Zeigerbewegung

  function breite() { return window.innerWidth || document.documentElement.clientWidth; }
  function hoehe() { return window.innerHeight || document.documentElement.clientHeight; }

  function begrenzen(x, y) {
    return {
      x: Math.max(RAND, Math.min(breite() - GROESSE - RAND, Math.round(x))),
      y: Math.max(RAND, Math.min(hoehe() - GROESSE - RAND, Math.round(y)))
    };
  }

  function setzePosition(x, y, merken) {
    position = begrenzen(x, y);
    if (knopf) {
      knopf.style.left = position.x + "px";
      knopf.style.top = position.y + "px";
    }
    if (!merken || knopf && knopf.parentNode !== document.body) return;
    try { localStorage.setItem("tg-chat-knopf:" + spiel, JSON.stringify(position)); } catch (e) {}
  }

  // Gemerkter Platz dieses Spiels, sonst rechter Rand auf Höhe der Mitte.
  function lade() {
    try {
      var p = JSON.parse(localStorage.getItem("tg-chat-knopf:" + spiel) || "null");
      if (p && typeof p.x === "number" && typeof p.y === "number") return begrenzen(p.x, p.y);
    } catch (e) { /* gesperrter Speicher: dann der Standardplatz */ }
    return begrenzen(breite() - GROESSE - RAND, hoehe() * 0.42);
  }

  function chatOffen() {
    return document.body.classList.contains("chat-offen");
  }

  function chatZeigen(an) {
    document.body.classList.toggle("chat-offen", !!an);
    if (an) {
      ungelesen = 0;
      var box = holeChat && holeChat();
      // Der Verlauf startet unten – die neueste Nachricht steht im Bild.
      if (box) {
        var liste = box.querySelector("#chat");
        if (liste) liste.scrollTop = liste.scrollHeight;
      }
    }
    aktualisiere();
  }

  function setzeUngelesen(n) {
    ungelesen = Math.max(0, n || 0);
    aktualisiere();
  }

  function aktualisiere() {
    if (!knopf) return;
    var voll = document.fullscreenElement || document.webkitFullscreenElement;
    // Nur das Vollbild des Spielfelds nimmt die ganze Seite ein; im Vollbild
    // der Seite (html) sind Chat und Spiel weiter zu sehen – dort gehört der
    // Knopf hin.
    var sichtbar = !!spiel && !(voll && voll !== document.documentElement);
    var offen = chatOffen();
    if (offen) ungelesen = 0;   // was offen liegt, ist gelesen
    // Solange der Chat offen liegt, trägt sein eigener Kopf das Minimieren.
    // Der Knopf schwebt sonst über dem Kopf und verdeckt den Knopf dort.
    knopf.style.display = sichtbar && !offen ? "flex" : "none";
    if (!sichtbar) return;
    var text = offen ? "Chat schließen" : "Chat öffnen";
    zeichen.textContent = offen ? "▾" : "💬";
    knopf.title = text;
    knopf.setAttribute("aria-label", text);
    zaehler.style.display = ungelesen > 0 ? "block" : "none";
    zaehler.textContent = ungelesen > 99 ? "99+" : String(ungelesen);
  }

  function umschalten() {
    chatZeigen(!chatOffen());
  }

  function baue() {
    // Aussehen in einem eigenen Stilblock – so bleibt das Aufbauen kurz und die
    // Seite muss nichts über den Knopf wissen.
    var stil = document.createElement("style");
    stil.textContent =
      "#tg-mobil-knopf{position:fixed;left:0;top:0;z-index:2147483000;display:none;" +
      "width:" + GROESSE + "px;height:" + GROESSE + "px;align-items:center;justify-content:center;" +
      "padding:0;margin:0;border-radius:50%;border:1px solid var(--c-aktiv-rand,#ffd0e4);" +
      "background:var(--c-aktiv,#b02c72);" +
      "color:#fff;box-shadow:0 4px 14px rgba(90,20,60,.35);cursor:pointer;touch-action:none;" +
      "-webkit-tap-highlight-color:transparent;user-select:none}" +
      "#rechtsKopf #tg-mobil-knopf{position:relative;inset:auto!important;flex:0 0 42px;width:42px;height:42px}" +
      "#tg-mobil-knopf>span{pointer-events:none;font-size:21px;line-height:1}" +
      "#tg-mobil-knopf>b{position:absolute;top:-5px;right:-3px;min-width:20px;height:20px;" +
      "border-radius:10px;background:#d24a4a;color:#fff;font:bold 12px/20px system-ui,sans-serif;" +
      "text-align:center;padding:0 5px;box-sizing:border-box;display:none;pointer-events:none;" +
      "box-shadow:0 1px 4px rgba(0,0,0,.5)}";
    document.head.appendChild(stil);

    knopf = document.createElement("button");
    knopf.type = "button";
    knopf.id = "tg-mobil-knopf";
    zeichen = document.createElement("span");
    zeichen.textContent = "💬";
    zaehler = document.createElement("b");
    knopf.append(zeichen, zaehler);

    // Angedockt erst beim nativen Klick öffnen. Ein Ausblenden bei
    // pointerup würde den folgenden Touch-Klick auf das Spiel-X lenken.
    knopf.addEventListener("click", function () {
      if (knopf.parentNode !== document.body) umschalten();
    });

    // Tipp und Ziehen trennen: unter ZIEH_WEG Bewegung ist es ein Tipp.
    knopf.addEventListener("pointerdown", function (e) {
      if (knopf.parentNode !== document.body) return;
      var r = knopf.getBoundingClientRect();
      griff = { mx: e.clientX, my: e.clientY, x: r.left, y: r.top, weg: 0 };
      try { knopf.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    knopf.addEventListener("pointermove", function (e) {
      if (!griff) return;
      var dx = e.clientX - griff.mx, dy = e.clientY - griff.my;
      griff.weg = Math.max(griff.weg, Math.abs(dx) + Math.abs(dy));
      if (griff.weg >= ZIEH_WEG) setzePosition(griff.x + dx, griff.y + dy, false);
    });
    knopf.addEventListener("pointerup", function (e) {
      if (!griff) return;
      var getippt = griff.weg < ZIEH_WEG;
      griff = null;
      try { knopf.releasePointerCapture(e.pointerId); } catch (err) {}
      if (getippt) umschalten();
      else setzePosition(position.x, position.y, true);
    });
    knopf.addEventListener("pointercancel", function () {
      if (!griff) return;
      griff = null;
      setzePosition(position.x, position.y, true);
    });
    // Tastatur: Enter und Leertaste lösen den Tipp aus.
    knopf.addEventListener("keydown", function (e) {
      if (knopf.parentNode !== document.body) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); umschalten(); }
    });

    document.body.appendChild(knopf);
  }

  window.TGMobil = {
    // Einmal von der Oberfläche aufrufen; chat und spiel liefern die Elemente.
    einrichten: function (opts) {
      holeChat = (opts && opts.chat) || null;
      holeSpiel = (opts && opts.spiel) || null;
      if (!knopf) baue();
      ["fullscreenchange", "webkitfullscreenchange"].forEach(function (name) {
        document.addEventListener(name, aktualisiere);
      });
      window.addEventListener("resize", function () {
        setzePosition(position.x, position.y, false);
        aktualisiere();
      });
    },
    // Eine Partie ist offen: Knopf setzen. Am PC bleibt der Chat wie bisher
    // offen – er steht in seiner linken Spalte, das Spielfeld daneben bleibt
    // frei. Am Handy liegt er über dem Spiel und bleibt darum zugeklappt;
    // erreichbar ist er dort über den schwebenden Knopf. Die Erkennung kommt
    // aus der Seite (istPc), sonst gilt die Layout-Grenze 1024 px.
    spielGeoeffnet: function (seite) {
      // Nur der Pfad ohne Abfragerest: derselbe Spielplatz gilt für Chat- und
      // Kachelstart, und ein neuer v=-Zusatz erzeugt keinen neuen Platz.
      spiel = String(seite || "").replace(/^https?:\/\/[^/]+/, "").split("?")[0] || "spiel";
      // Bei diesen Spielen bleibt der Chat außerhalb der Spiel- und Würfelfläche.
      var kopf = /(?:^|\/)(?:bingo\/bingo|kniffel\/kniffel|zehntausend\/zehntausend|menschaerger\/menschaerger|schlangen\/schlangen|gaensespiel\/gaensespiel)\.html$/.test(spiel) && document.getElementById("rechtsKopf");
      if (knopf) (kopf || document.body).appendChild(knopf);
      var platz = lade();
      setzePosition(platz.x, platz.y, false);
      var pc = typeof window.istPc === "function" ? window.istPc()
        : window.matchMedia("(min-width: 1024px)").matches;
      chatZeigen(pc);
    },
    spielZu: function () {
      if (knopf && knopf.parentNode !== document.body) document.body.appendChild(knopf);
      spiel = "";
      ungelesen = 0;
      chatZeigen(false);
    },
    spielOffen: function () { return !!spiel; },
    chatOffen: chatOffen,
    chatZeigen: chatZeigen,
    chatSchliessen: function () { chatZeigen(false); },
    // Eine neue Nachricht kam an, während der Chat nicht zu sehen war.
    // Anzahl neu eingetroffener Nachrichten; ohne Angabe eine.
    ungesehen: function (n) {
      if (chatOffen()) return;
      setzeUngelesen(ungelesen + (n > 0 ? n : 1));
    }
  };
})();
