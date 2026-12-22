/* ===========================================================================
   BACCARA – Schnittstelle 2.0

   Das Spiel besitzt Regeln, Karten, Bank, Einsätze, Abrechnung, Startbildschirm
   und die drei Computerstufen. Der Connector hält nur Raum, Kennung und den
   Serverstand; er schiebt ihn über aktion("stand") hinein und bekommt die
   Absichten als baccara:* zurück. Kein /api/ in dieser Datei.

   Öffentlich: window.Baccara (eingefroren)
   Aktionen: start, pause, weiter/fortsetzen, neu, stil, regeln, stand,
             bank {betrag}, setzen {betrag, spieler?}, banco, geben, karte,
             stehen, naechste, abgeben, eröffnen/create, beitreten,
             start-online, reset
   =========================================================================== */
(function () {
  "use strict";

  // Eigene Bot-Namen dieses Spiels (keine gemeinsame Datei, kein Connector).
  var BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Busenwunder|Kurvenwunder|Schürzenjäger|Lustmolch|Fummel-Vroni|Nippel-Norbert|Betthupferl|Pralle-Resi|Sitzpinkler|Pantoffelheld|Schmuddelkind|Lustknabe".split("|");
  function botNamenZiehen(anzahl, belegt) {
    var besetzt = new Set((belegt || []).map(function (n) { return String(n || "").trim(); }).filter(Boolean));
    var frei = BOT_NAMEN.filter(function (n) { return !besetzt.has(n); });
    for (var i = frei.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  var API_VERSION = "2.0.0";
  var STILE = ["normal", "maedchen", "buben"];
  var STUFEN = ["leicht", "mittel", "schwer"];
  var MODI = ["computer", "lokal"];
  var MIN = 2, MAX = 6;
  var KASSE = BaccaraRegeln.kasse, SCHRITT = BaccaraRegeln.schritt,
    BANK_MIN = BaccaraRegeln.bankMin, PAKETE = BaccaraRegeln.pakete;

  var S = {
    bereit: false,
    startbildschirm: true,
    modus: "computer",
    stufe: "mittel",
    anzahl: 2,
    namen: ["Du", "Spieler 2", "Spieler 3", "Spieler 4", "Spieler 5", "Spieler 6"],
    namenAnzahl: 0,
    stil: "normal",
    stilWahl: true,
    stilVorgegeben: false,
    online: false,
    onlineId: "",
    onlineName: "",
    marke: "",
    game: null,
    tick: 0,
    pausiert: false,
    botUhr: null,
    ablaufUhr: null,
    botSitz: -1,
    lokalSpieler: 0,
    bankBetrag: 500,
    letzterFehler: "",
    fehlerUhr: null,
    endeGemeldet: false,
    onlineEndeMarke: "",
    onlineSig: ""
  };

  var bereit = false;
  var apiWarten = [];

  function $(id) { return document.getElementById(id); }
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function istObjekt(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function kopie(v) { return JSON.parse(JSON.stringify(v)); }

  function fehler(code, extra) {
    var r = { ok: false, fehler: code };
    if (extra) Object.assign(r, extra);
    return r;
  }

  function ereignis(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    } catch (e) { /* sehr alte Browser */ }
  }

  function escapeHtml(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function euro(cent) {
    var v = Math.round(Number(cent) || 0);
    var betrag = Math.abs(v) / 100;
    return (v < 0 ? "−" : "") + betrag.toFixed(2).replace(".", ",") + " €";
  }

  function kartenName(wert) {
    if (wert === 1) return "A";
    if (wert === 11) return "B";
    if (wert === 12) return "D";
    if (wert === 13) return "K";
    return String(wert);
  }

  /* ------------------------------------------------------------ Grafikstil */
  function stilLaden() {
    try {
      var eigen = localStorage.getItem("baccara-stil");
      if (STILE.indexOf(eigen) >= 0) return eigen;
    } catch (e) { /* privater Modus */ }
    if (window.TGStil && typeof window.TGStil.lokal === "function") {
      var wert = window.TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
      if (STILE.indexOf(wert) >= 0) return wert;
    }
    return "normal";
  }

  function themeSetzen() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    meta.content = S.stil === "maedchen" ? "#eb7bc0" : (S.stil === "buben" ? "#04070b" : "#0b241d");
  }

  function stilSetzen(stil, merken) {
    if (STILE.indexOf(stil) < 0) stil = "normal";
    S.stil = stil;
    document.documentElement.dataset.stil = stil;
    document.documentElement.style.colorScheme = stil === "buben" ? "dark" : "light";
    if (merken) {
      try { localStorage.setItem("baccara-stil", stil); } catch (e) { /* privat */ }
    }
    themeSetzen();
  }

  /* --------------------------------------------------------------- Auswahl */
  function modiBauen() {
    var box = $("modi");
    box.innerHTML = "";
    [
      { id: "computer", sym: "C", titel: "Gegen Computer", text: "1 Mensch · 1 Bot" },
      { id: "lokal", sym: "👥", titel: "Am Gerät", text: "2–6 Menschen" }
    ].forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "modus";
      b.dataset.modus = m.id;
      b.innerHTML = '<span class="symbol">' + m.sym + '</span><span><b>' + m.titel + '</b><small>' + m.text + '</small></span>';
      b.addEventListener("click", function () {
        if (S.online) return;
        S.modus = m.id;
        S.lokalSpieler = 0;
        optionenAktualisieren();
        namenBauen();
        render();
      });
      box.appendChild(b);
    });
  }

  function stufenBauen() {
    var box = $("stufen");
    box.innerHTML = "";
    var texte = { leicht: "Leicht", mittel: "Mittel", schwer: "Schwer" };
    STUFEN.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pille";
      b.dataset.stufe = st;
      b.textContent = texte[st];
      b.addEventListener("click", function () {
        S.stufe = st;
        optionenAktualisieren();
      });
      box.appendChild(b);
    });
  }

  function anzahlenBauen() {
    var box = $("anzahlen");
    box.innerHTML = "";
    for (var i = MIN; i <= MAX; i++) {
      (function (n) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "pille";
        b.dataset.anzahl = String(n);
        b.textContent = String(n);
        b.addEventListener("click", function () {
          S.anzahl = n;
          if (S.lokalSpieler >= n) S.lokalSpieler = 0;
          optionenAktualisieren();
          namenBauen();
          render();
        });
        box.appendChild(b);
      })(i);
    }
  }

  function stilBauen() {
    var box = $("stilKnoepfe");
    box.innerHTML = "";
    var texte = { normal: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
    STILE.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "stil";
      b.dataset.stil = st;
      b.innerHTML = "<i aria-hidden=\"true\"></i>" + texte[st];
      b.addEventListener("click", function () {
        S.stilWahl = true;
        stilSetzen(st, true);
        optionenAktualisieren();
        render();
      });
      box.appendChild(b);
    });
  }

  function namenBauen() {
    var box = $("nameFelder");
    if (!box) return;
    var anzahl = S.modus === "computer" ? 1 : S.anzahl;
    box.innerHTML = "";
    for (var i = 0; i < anzahl; i++) {
      (function (index) {
        var label = document.createElement("label");
        label.className = "nameFeld";
        var span = document.createElement("span");
        span.textContent = S.modus === "computer" ? "Dein Name" : "Spieler " + (index + 1);
        var input = document.createElement("input");
        input.type = "text";
        input.maxLength = 18;
        input.value = S.namen[index] || "";
        input.dataset.index = String(index);
        input.addEventListener("input", function () {
          S.namen[index] = input.value;
        });
        label.appendChild(span);
        label.appendChild(input);
        box.appendChild(label);
      })(i);
    }
    S.namenAnzahl = anzahl;
  }

  function namenLesen() {
    var felder = $("nameFelder") ? $("nameFelder").querySelectorAll("input[data-index]") : [];
    for (var i = 0; i < felder.length; i++) {
      var index = Number(felder[i].dataset.index);
      if (Number.isInteger(index) && index >= 0 && index < MAX) S.namen[index] = felder[i].value;
    }
  }

  function optionenAktualisieren() {
    var modi = $("modi").querySelectorAll("button[data-modus]");
    for (var i = 0; i < modi.length; i++) {
      modi[i].classList.toggle("aktiv", modi[i].dataset.modus === S.modus);
      modi[i].setAttribute("aria-pressed", modi[i].dataset.modus === S.modus ? "true" : "false");
    }
    var stufen = $("stufen").querySelectorAll("button[data-stufe]");
    for (var j = 0; j < stufen.length; j++) {
      stufen[j].classList.toggle("aktiv", stufen[j].dataset.stufe === S.stufe);
      stufen[j].setAttribute("aria-pressed", stufen[j].dataset.stufe === S.stufe ? "true" : "false");
    }
    var anzahlen = $("anzahlen").querySelectorAll("button[data-anzahl]");
    for (var k = 0; k < anzahlen.length; k++) {
      anzahlen[k].classList.toggle("aktiv", Number(anzahlen[k].dataset.anzahl) === S.anzahl);
      anzahlen[k].setAttribute("aria-pressed", Number(anzahlen[k].dataset.anzahl) === S.anzahl ? "true" : "false");
    }
    var stile = $("stilKnoepfe").querySelectorAll("button[data-stil]");
    for (var l = 0; l < stile.length; l++) {
      stile[l].classList.toggle("aktiv", stile[l].dataset.stil === S.stil);
      stile[l].setAttribute("aria-pressed", stile[l].dataset.stil === S.stil ? "true" : "false");
    }
    $("stufenBlock").hidden = S.modus !== "computer" || S.online;
    $("anzahlBlock").hidden = S.modus !== "lokal" || S.online;
    $("stilBlock").hidden = S.online || !S.stilWahl;
    $("namenBlock").hidden = S.online;
    if (!S.online && S.namenAnzahl !== (S.modus === "computer" ? 1 : S.anzahl)) namenBauen();
  }

  /* --------------------------------------------------------------- Karten */
  function deck() {
    var d = [];
    for (var p = 0; p < PAKETE; p++) {
      for (var w = 1; w <= 13; w++) {
        for (var i = 0; i < 4; i++) d.push(w);
      }
    }
    for (var j = d.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1));
      var t = d[j]; d[j] = d[r]; d[r] = t;
    }
    return d;
  }

  function ziehen(g) {
    if (!Array.isArray(g.stapel) || g.stapel.length < 12) g.stapel = deck();
    return g.stapel.pop();
  }

  /* ---------------------------------------------------------- Tischregeln */
  function belegt(g) {
    var summe = 0;
    (g.spieler || []).forEach(function (p) { summe += Number(p.einsatz) || 0; });
    return summe;
  }

  function kannSetzen(g) {
    for (var i = 0; i < g.spieler.length; i++) {
      if (i === g.bankSitz) continue;
      if (g.spieler[i].status === "pleite") continue;
      if (g.spieler[i].kasse >= SCHRITT) return true;
    }
    return false;
  }

  function naechsterSitz(g, von) {
    var n = g.spieler.length;
    for (var i = 1; i <= n; i++) {
      var k = (von + i) % n;
      if (g.spieler[k].status !== "pleite" && g.spieler[k].kasse >= BANK_MIN) return k;
    }
    return -1;
  }

  function ponteSitz(g) {
    var best = -1;
    for (var i = 1; i <= g.spieler.length; i++) {
      var k = (g.bankSitz + i) % g.spieler.length;
      if (g.spieler[k].einsatz <= 0) continue;
      if (best < 0 || g.spieler[k].einsatz > g.spieler[best].einsatz) best = k;
    }
    return best;
  }

  function bankWeiter(g) {
    if (g.bank > 0) {
      if (g.bankSitz >= 0 && g.bankSitz < g.spieler.length) g.spieler[g.bankSitz].kasse += g.bank;
      g.bank = 0;
    }
    var naechster = naechsterSitz(g, g.bankSitz);
    if (naechster < 0) {
      g.status = "ende";
      g.note = "Niemand kann die Bank legen – die Partie ist vorbei.";
      return;
    }
    g.bankSitz = naechster;
    g.ponteKarten = [];
    g.bankKarten = [];
    g.ponteSitz = -1;
    g.zug = -1;
    g.bankWechsel = false;
    g.lokalAblauf = "";
    for (var i = 0; i < g.spieler.length; i++) {
      g.spieler[i].einsatz = 0;
      if (g.spieler[i].kasse <= 0 && i !== naechster) g.spieler[i].status = "pleite";
    }
    g.status = "bank";
    g.note = g.spieler[naechster].name + " hat die Bank – wie viel legt er auf den Tisch?";
  }

  function neueRunde(g) {
    g.runde++;
    g.ponteKarten = [];
    g.bankKarten = [];
    g.ergebnisse = [];
    g.ponteSitz = -1;
    g.zug = -1;
    g.bankWechsel = false;
    g.lokalAblauf = "";
    for (var i = 0; i < g.spieler.length; i++) {
      g.spieler[i].einsatz = 0;
      if (g.spieler[i].kasse <= 0 && i !== g.bankSitz) g.spieler[i].status = "pleite";
      else g.spieler[i].status = "wartet";
    }
    if (g.bank <= 0) { bankWeiter(g); return; }
    if (!kannSetzen(g)) {
      g.status = "ende";
      if (g.bankSitz >= 0 && g.bankSitz < g.spieler.length) {
        g.sieger = g.spieler[g.bankSitz].name;
        g.note = "Niemand kann mehr setzen – " + g.sieger + " hat die Partie gewonnen.";
      }
      return;
    }
    g.status = "setzen";
    g.note = "Runde " + g.runde + ": Setzt gegen die Bank (" + euro(g.bank) + ").";
  }

  /* Der Ablauf ist ein echter Zustandsautomat: Nach dem Geben liegen zuerst
     die zwei Karten auf dem Tisch. Erst der nächste Schritt zieht die dritte
     Ponte-Karte, danach die Bank, und erst dann wird abgerechnet. Jeder
     Zwischenschritt wird gezeichnet, damit der Spieler die Karten und den
     Verlauf sieht. Die Denkpause entspricht dem Bot-Tempo. */
  function ablaufStoppen() {
    if (S.ablaufUhr) { clearTimeout(S.ablaufUhr); S.ablaufUhr = null; }
  }

  function ablaufTempo() {
    return S.stufe === "leicht" ? 800 : (S.stufe === "schwer" ? 520 : 650);
  }

  function ablaufFortsetzen(ms) {
    var g = S.game;
    if (!g || !g.lokalAblauf || S.online || S.pausiert || S.startbildschirm) return;
    ablaufPlanen(g, g.lokalAblauf, typeof ms === "number" ? ms : ablaufTempo());
  }

  function ablaufPlanen(g, schritt, ms) {
    ablaufStoppen();
    if (S.online || S.pausiert || S.startbildschirm || S.game !== g) return;
    g.lokalAblauf = schritt;
    S.ablaufUhr = setTimeout(function () {
      S.ablaufUhr = null;
      if (S.game !== g || S.pausiert || S.online || S.startbildschirm) return;
      if (g.lokalAblauf !== schritt) return;
      g.lokalAblauf = "";
      if (schritt === "ponteZiehen") {
        if (g.status !== "spiel" || g.ponteKarten.length !== 2) return;
        g.ponteKarten.push(ziehen(g));
        g.note += " Der Ponte muss ziehen: " + BaccaraRegeln.punkte(g.ponteKarten) + " Punkte.";
        render();
        ablaufPlanen(g, "bankZug", ablaufTempo());
      } else if (schritt === "bankZug") {
        if (g.status !== "spiel") return;
        bankZugSchritt(g);
        render();
        ablaufPlanen(g, "abrechnen", ablaufTempo());
      } else if (schritt === "abrechnen") {
        if (g.status !== "spiel") return;
        abrechnen(g);
        abschluss();
      }
    }, typeof ms === "number" ? ms : ablaufTempo());
  }

  function geben(g) {
    g.ponteSitz = ponteSitz(g);
    if (g.ponteSitz < 0) return;
    g.ponteKarten = [ziehen(g)];
    g.bankKarten = [ziehen(g)];
    g.ponteKarten.push(ziehen(g));
    g.bankKarten.push(ziehen(g));
    g.zug = -1;
    var p = BaccaraRegeln.punkte(g.ponteKarten), b = BaccaraRegeln.punkte(g.bankKarten);
    g.status = "spiel";
    var note = "Ponte " + p + " – Bank " + b + ".";
    g.lokalAblauf = "";

    var zug = BaccaraRegeln.ponteZug(p, b);
    if (zug === "naturel") {
      if (p >= 8 && b >= 8) note += " Naturel auf beiden Seiten.";
      else if (p >= 8) note += " Naturel beim Ponte – die Bank zieht nicht.";
      else note += " Naturel bei der Bank – der Ponte zieht nicht.";
      g.note = note;
      g.lokalAblauf = "abrechnen";
    } else if (zug === "ziehen") {
      g.note = note + " Der Ponte muss eine dritte Karte nehmen.";
      g.lokalAblauf = "ponteZiehen";
    } else if (zug === "wahl") {
      g.status = "zug";
      g.zug = g.ponteSitz;
      g.note = note + " " + g.spieler[g.ponteSitz].name + " hat fünf – Karte oder stehen bleiben?";
    } else {
      g.note = note + " Der Ponte bleibt bei " + p + " stehen.";
      g.lokalAblauf = "bankZug";
    }
  }

  function bankZugSchritt(g) {
    var p = BaccaraRegeln.punkte(g.bankKarten);
    var dritte = g.ponteKarten.length >= 3 ? BaccaraRegeln.wert(g.ponteKarten[2]) : -1;
    if (BaccaraRegeln.bankZieht(p, dritte)) {
      g.bankKarten.push(ziehen(g));
      g.note += " Die Bank zieht auf " + BaccaraRegeln.punkte(g.bankKarten) + ".";
    } else {
      g.note += " Die Bank bleibt bei " + p + " stehen.";
    }
  }

  function abrechnen(g) {
    ablaufStoppen();
    g.lokalAblauf = "";
    var p = BaccaraRegeln.punkte(g.ponteKarten), b = BaccaraRegeln.punkte(g.bankKarten);
    var aus = BaccaraRegeln.ausgang(p, b);
    var ponteGewinnt = aus === "gewonnen";
    var gleich = aus === "gleichstand";
    var ergebnisse = [];

    for (var i = 0; i < g.spieler.length; i++) {
      var sp = g.spieler[i];
      if (sp.einsatz <= 0) continue;
      var einsatz = sp.einsatz;
      var ergebnis = { name: sp.name, einsatz: einsatz };
      if (gleich) {
        sp.kasse += einsatz;
        ergebnis.ausgang = "gleichstand";
        ergebnis.netto = 0;
      } else if (ponteGewinnt) {
        sp.kasse += einsatz * 2;
        g.bank -= einsatz;
        ergebnis.ausgang = "gewonnen";
        ergebnis.netto = einsatz;
      } else {
        g.bank += einsatz;
        ergebnis.ausgang = "verloren";
        ergebnis.netto = -einsatz;
      }
      ergebnisse.push(ergebnis);
    }

    g.ergebnisse = ergebnisse;
    g.bankWechsel = ponteGewinnt;
    g.zug = -1;
    g.status = "runde";
    var ausgang = aus === "gewonnen" ? "Der Ponte gewinnt"
      : (aus === "gleichstand" ? "Gleichstand – Einsätze zurück" : "Die Bank gewinnt");
    g.note = "Ponte " + p + " gegen Bank " + b + ": " + ausgang + ".";
    if (ponteGewinnt) g.note += " Die Bank ist geschlagen und wandert weiter.";

    var mitGeld = 0, naechster = "";
    for (var j = 0; j < g.spieler.length; j++) {
      if (g.spieler[j].kasse > 0 || j === g.bankSitz) {
        mitGeld++;
        if (g.spieler[j].kasse > 0) naechster = g.spieler[j].name;
      }
    }
    if (mitGeld < 2) {
      g.status = "ende";
      g.sieger = naechster;
      g.note += " Spiel beendet – " + g.sieger + " hat alles gewonnen.";
    }
  }

  /* ------------------------------------------------------------- Computer */
  function alleGesetzt(g) {
    if (belegt(g) <= 0) return false;
    if (g.bank - belegt(g) < SCHRITT) return true;
    for (var i = 0; i < g.spieler.length; i++) {
      if (i === g.bankSitz) continue;
      var p = g.spieler[i];
      if (p.status === "pleite" || p.kasse < SCHRITT) continue;
      if (p.einsatz <= 0) return false;
    }
    return true;
  }

  function botBank(g, sitz) {
    var kasse = Math.floor(g.spieler[sitz].kasse / SCHRITT) * SCHRITT;
    var betrag = BANK_MIN;
    if (g.botStufe === "mittel") betrag = Math.floor(kasse * 3 / 20);
    else if (g.botStufe === "schwer") betrag = Math.floor(kasse / 4);
    if (betrag < BANK_MIN) betrag = BANK_MIN;
    if (betrag > kasse) betrag = kasse;
    return Math.floor(betrag / SCHRITT) * SCHRITT;
  }

  function botEinsatz(g, sitz) {
    var kasse = g.spieler[sitz].kasse;
    var frei = g.bank - belegt(g);
    var hoechstens = Math.min(kasse, frei);
    hoechstens = Math.floor(hoechstens / SCHRITT) * SCHRITT;
    if (hoechstens < SCHRITT) return 0;
    var betrag = SCHRITT;
    if (g.botStufe === "leicht") {
      betrag = (1 + Math.floor(Math.random() * (hoechstens / SCHRITT))) * SCHRITT;
    } else if (g.botStufe === "mittel") {
      betrag = (1 + Math.floor(Math.random() * 4)) * SCHRITT;
    }
    if (betrag > hoechstens) betrag = hoechstens;
    return betrag;
  }

  function botZiehen() {
    return S.stufe === "leicht" ? Math.random() < 0.5 : true;
  }

  function botAuftrag(g) {
    var sitz = g.botSitz;
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= g.spieler.length) return null;
    if (g.status === "bank") {
      if (g.bankSitz === sitz) {
        var b = botBank(g, sitz);
        if (b > 0) return { aktion: "bank", betrag: b };
      }
      return null;
    }
    if (g.status === "setzen") {
      if (g.bankSitz === sitz) {
        if (alleGesetzt(g)) return { aktion: "geben", betrag: 0 };
        return null;
      }
      var p = g.spieler[sitz];
      if (p.status === "pleite" || p.einsatz > 0 || p.kasse < SCHRITT) return null;
      if (g.bank - belegt(g) < SCHRITT) return null;
      var betrag = botEinsatz(g, sitz);
      if (betrag > 0) return { aktion: "setzen", betrag: betrag };
      return null;
    }
    if (g.status === "zug" && g.zug === sitz) {
      return { aktion: botZiehen() ? "karte" : "stehen", betrag: 0 };
    }
    return null;
  }

  function botPlanen(verzoegerung) {
    if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
    if (S.online || S.pausiert || S.startbildschirm || !S.game) return;
    if (S.game.botSitz == null || S.game.botSitz < 0) return;
    var auftrag = botAuftrag(S.game);
    if (!auftrag) return;
    var spiel = S.game;
    var wartezeit = typeof verzoegerung === "number" ? verzoegerung : (S.stufe === "leicht" ? 800 : (S.stufe === "schwer" ? 520 : 650));
    S.botUhr = setTimeout(function () {
      S.botUhr = null;
      if (S.game !== spiel || S.pausiert || S.online || S.startbildschirm) return;
      lokalAktion(auftrag.aktion, { betrag: auftrag.betrag, vonBot: true });
    }, wartezeit);
  }

  /* ---------------------------------------------------------- Lokales Spiel */
  function lokalStarten() {
    ablaufStoppen();
    var istComputer = S.modus === "computer";
    var anzahl = istComputer ? 2 : S.anzahl;
    var menschName = String(S.namen[0] || "").trim() || "Du";
    var botName = istComputer ? botNamenZiehen(1, [menschName])[0] : "";
    var spieler = [];
    for (var i = 0; i < anzahl; i++) {
      var istBot = istComputer && i === 1;
      var name = istBot ? botName : (String(S.namen[i] || "").trim() || (i === 0 ? "Du" : "Spieler " + (i + 1)));
      spieler.push({
        id: "p" + i,
        name: name.substring(0, 18),
        kasse: KASSE,
        einsatz: 0,
        status: "wartet",
        bot: istBot
      });
    }
    var bankSitz = istComputer ? 1 : 0;
    var g = {
      id: "BA-LOKAL",
      hostId: "p0",
      status: "bank",
      runde: 0,
      bank: 0,
      bankSitz: bankSitz,
      ponteSitz: -1,
      ponteKarten: [],
      bankKarten: [],
      stapel: [],
      zug: -1,
      spieler: spieler,
      note: spieler[bankSitz].name + " hat die Bank – wie viel legt er auf den Tisch?",
      sieger: "",
      ergebnisse: [],
      bankWechsel: false,
      botSitz: istComputer ? 1 : -1,
      botStufe: istComputer ? S.stufe : "",
      online: false
    };
    S.game = g;
    g.lokalAblauf = "";
    S.startbildschirm = false;
    S.pausiert = false;
    S.tick = 0;
    S.endeGemeldet = false;
    S.lokalSpieler = 0;
    S.bankBetrag = 500;
    S.letzterFehler = "";
    render();
    if (istComputer) botPlanen(650);
  }

  function abschluss() {
    S.tick++;
    localEndeMelden();
    render();
    botPlanen(650);
    return { ok: true, status: S.game ? S.game.status : "", tick: S.tick };
  }

  function lokalAktion(name, daten) {
    var g = S.game;
    if (!g || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    var d = daten || {};

    if (name === "bank") {
      if (g.status !== "bank") return fehler("aktion-nicht-erlaubt");
      if (!Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
      var halter = g.spieler[g.bankSitz];
      var betrag = Math.floor(d.betrag / SCHRITT) * SCHRITT;
      if (betrag < BANK_MIN) return fehler("aktion-nicht-erlaubt");
      if (betrag > halter.kasse) return fehler("aktion-nicht-erlaubt");
      halter.kasse -= betrag;
      g.bank = betrag;
      neueRunde(g);
      g.note = "Bank gelegt: " + euro(g.bank) + " – jetzt setzen.";
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "setzen" || name === "banco") {
      if (g.status !== "setzen") return fehler("aktion-nicht-erlaubt");
      var sitz = -1;
      /* Bot-Aufträge kommen ohne "spieler"; sie gehören dem Bot-Sitz, nicht
         dem zuletzt aktiven Menschen (sonst blockiert der Bankhalter). */
      if (d.vonBot && Number.isInteger(g.botSitz)) sitz = g.botSitz;
      else if (Number.isInteger(d.spieler)) sitz = d.spieler;
      else if (Number.isInteger(S.lokalSpieler)) sitz = S.lokalSpieler;
      if (sitz < 0 || sitz >= g.spieler.length || sitz === g.bankSitz) return fehler("aktion-nicht-erlaubt");
      var p = g.spieler[sitz];
      if (p.status === "pleite" || p.einsatz > 0 || p.kasse < SCHRITT) return fehler("aktion-nicht-erlaubt");
      var frei = g.bank - belegt(g);
      if (frei <= 0) return fehler("aktion-nicht-erlaubt");
      var einsatz;
      if (name === "banco") {
        einsatz = Math.min(frei, p.kasse);
        einsatz = Math.floor(einsatz / SCHRITT) * SCHRITT;
        if (einsatz <= 0) return fehler("aktion-nicht-erlaubt");
      } else {
        if (!Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
        einsatz = Math.floor(d.betrag / SCHRITT) * SCHRITT;
        if (einsatz < SCHRITT || einsatz > p.kasse || einsatz > frei) return fehler("aktion-nicht-erlaubt");
      }
      p.kasse -= einsatz;
      p.einsatz = einsatz;
      p.status = "setzt";
      g.note = p.name + (name === "banco" ? " ruft BANCO – " : " setzt ") + euro(einsatz) + (name === "banco" ? " auf die ganze Bank." : ".");
      if (!d.vonBot) S.lokalSpieler = sitz;
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "geben") {
      if (g.status !== "setzen") return fehler("aktion-nicht-erlaubt");
      if (belegt(g) <= 0) return fehler("aktion-nicht-erlaubt");
      ablaufStoppen();
      geben(g);
      S.letzterFehler = "";
      var gegeben = abschluss();
      if (g.lokalAblauf) ablaufPlanen(g, g.lokalAblauf, ablaufTempo());
      return gegeben;
    }

    if (name === "karte" || name === "stehen") {
      if (g.status !== "zug") return fehler("aktion-nicht-erlaubt");
      if (Number.isInteger(d.spieler) && d.spieler !== g.zug) return fehler("aktion-nicht-erlaubt");
      if (name === "karte") {
        g.ponteKarten.push(ziehen(g));
        g.note = g.spieler[g.zug].name + " nimmt eine Karte: " + BaccaraRegeln.punkte(g.ponteKarten) + " Punkte.";
      } else {
        g.note = g.spieler[g.zug].name + " bleibt bei fünf stehen.";
      }
      g.zug = -1;
      g.status = "spiel";
      S.letzterFehler = "";
      var entschieden = abschluss();
      ablaufPlanen(g, "bankZug", ablaufTempo());
      return entschieden;
    }

    if (name === "naechste") {
      if (g.status !== "runde") return fehler("aktion-nicht-erlaubt");
      if (g.bankWechsel || g.bank <= 0) bankWeiter(g);
      else neueRunde(g);
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "abgeben") {
      if (g.status !== "runde") return fehler("aktion-nicht-erlaubt");
      bankWeiter(g);
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "neu" || name === "reset") {
      if (g.status !== "ende") return fehler("aktion-nicht-erlaubt");
      lokalStarten();
      return { ok: true, status: "bank", tick: S.tick };
    }

    return fehler("unbekannte-aktion");
  }

  function localEndeMelden() {
    var g = S.game;
    if (!g || g.status !== "ende" || S.endeGemeldet) return;
    S.endeGemeldet = true;
    var sieger = g.sieger || "";
    var ichName = g.spieler[0] ? g.spieler[0].name : "";
    var grund = sieger && sieger === ichName ? "gewonnen" : (sieger ? "verloren" : "unentschieden");
    ereignis("baccara:ende", {
      grund: grund,
      punkte: g.spieler[0] ? g.spieler[0].kasse : 0,
      runde: g.runde,
      tick: S.tick,
      gewinner: sieger,
      kasse: g.spieler[0] ? g.spieler[0].kasse : 0
    });
  }

  /* ------------------------------------------------------------- Online */
  function onlineSitz() {
    var g = S.game;
    if (!g || !Array.isArray(g.spieler)) return -1;
    for (var i = 0; i < g.spieler.length; i++) {
      if (g.spieler[i].id === S.onlineId) return i;
    }
    return -1;
  }

  function onlineIch() {
    var sitz = onlineSitz();
    return sitz < 0 ? null : S.game.spieler[sitz];
  }

  function onlineBankIch() {
    return !!(S.game && S.online && onlineSitz() >= 0 && onlineSitz() === S.game.bankSitz);
  }

  function onlineHostIch() {
    return !!(S.game && S.online && S.game.hostId === S.onlineId);
  }

  function onlineStandUebernehmen(spiel, hinweis) {
    if (spiel === null || spiel === undefined) {
      S.game = null;
      S.online = true;
      S.startbildschirm = false;
      S.modus = "online";
      S.onlineSig = "";
      S.endeGemeldet = false;
      S.onlineEndeMarke = "";
      if (S.pausiert) { S.pausiert = false; dialogSchliessen(); }
      S.letzterFehler = typeof hinweis === "string" ? hinweis : "";
      render();
      return;
    }
    if (!istObjekt(spiel)) return;
    var g = kopie(spiel);
    var sig = [
      g.id, g.status, g.runde, g.bank, g.bankSitz, g.ponteSitz, g.zug, g.belegt,
      JSON.stringify(g.ponteKarten || []), JSON.stringify(g.bankKarten || []),
      JSON.stringify((g.spieler || []).map(function (p) {
        return [p.id, p.kasse, p.einsatz, p.status];
      }))
    ].join("~");
    if (!S.game || S.game.id !== g.id) {
      S.tick = 0;
      S.onlineEndeMarke = "";
    }
    if (S.onlineSig && S.onlineSig !== sig && g.status !== "invited") S.tick++;
    S.onlineSig = sig;
    if (g.status === "invited") S.onlineEndeMarke = "";
    S.game = g;
    S.online = true;
    S.startbildschirm = false;
    S.modus = "online";
    S.letzterFehler = typeof hinweis === "string" ? hinweis : "";
    if (S.pausiert && (g.status === "ende" || g.status === "invited")) {
      S.pausiert = false;
      dialogSchliessen();
    }
    render();
    onlineEndeMelden();
  }

  function onlineEndeMelden() {
    var g = S.game;
    if (!g || g.status !== "ende") return;
    var marke = String(g.id || "") + "|" + String(g.runde || 0);
    if (S.onlineEndeMarke === marke) return;
    S.onlineEndeMarke = marke;
    var me = onlineIch();
    var eigenes = null;
    (g.ergebnisse || []).forEach(function (e) {
      if (me && e.name === me.name) eigenes = e;
    });
    var grund = "unentschieden";
    if (eigenes) grund = eigenes.netto > 0 ? "gewonnen" : (eigenes.netto < 0 ? "verloren" : "unentschieden");
    else if (me && g.sieger === me.name) grund = "gewonnen";
    ereignis("baccara:ende", {
      grund: grund,
      punkte: me ? me.kasse : 0,
      runde: g.runde,
      tick: S.tick,
      gewinner: g.sieger || "",
      kasse: me ? me.kasse : 0
    });
  }

  function onlineAktion(name, daten) {
    var g = S.game, sitz = onlineSitz(), d = daten || {};
    if (!S.online) return fehler("aktion-nicht-erlaubt");

    if (name === "eröffnen" || name === "create" || name === "eroeffnen") {
      if (g) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:create", {});
      return { ok: true, gesendet: true };
    }
    if (name === "beitreten") {
      if (!g || g.status !== "invited" || sitz >= 0) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:beitreten", {});
      return { ok: true, gesendet: true };
    }
    if (name === "start-online") {
      if (!g || g.status !== "invited" || sitz < 0 || !onlineHostIch()) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:start", {});
      return { ok: true, gesendet: true };
    }
    if (name === "bank") {
      if (!g || g.status !== "bank" || !onlineBankIch() || !Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:bank", { betrag: d.betrag });
      return { ok: true, gesendet: true };
    }
    if (name === "setzen" || name === "banco") {
      if (!g || g.status !== "setzen" || sitz < 0 || sitz === g.bankSitz) return fehler("aktion-nicht-erlaubt");
      var p = g.spieler[sitz];
      if (!p || p.status === "pleite" || p.einsatz > 0) return fehler("aktion-nicht-erlaubt");
      if (name === "setzen") {
        if (!Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
        ereignis("baccara:setzen", { betrag: d.betrag });
      } else {
        ereignis("baccara:banco", {});
      }
      return { ok: true, gesendet: true };
    }
    if (name === "geben") {
      if (!g || g.status !== "setzen" || !onlineBankIch() || belegt(g) <= 0) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:geben", {});
      return { ok: true, gesendet: true };
    }
    if (name === "karte" || name === "stehen") {
      if (!g || g.status !== "zug" || g.zug !== sitz) return fehler("aktion-nicht-erlaubt");
      ereignis(name === "karte" ? "baccara:karte" : "baccara:stehen", {});
      return { ok: true, gesendet: true };
    }
    if (name === "naechste") {
      if (!g || g.status !== "runde" || sitz < 0) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:naechste", {});
      return { ok: true, gesendet: true };
    }
    if (name === "abgeben") {
      if (!g || g.status !== "runde" || !onlineBankIch()) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:abgeben", {});
      return { ok: true, gesendet: true };
    }
    if (name === "neu" || name === "reset") {
      if (!g || g.status !== "ende" || sitz < 0) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:reset", {});
      return { ok: true, gesendet: true };
    }
    return fehler("unbekannte-aktion");
  }

  /* ---------------------------------------------------------- Schnittstelle */
  function apiStart(daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    var d = daten === undefined || daten === null ? {} : daten;
    if (!istObjekt(d)) return fehler("konfiguration-muss-objekt-sein");
    var erlaubt = ["modus", "variante", "stufe", "stil", "anzahl", "name", "namen", "online"];
    var schluessel = Object.keys(d);
    for (var i = 0; i < schluessel.length; i++) {
      if (erlaubt.indexOf(schluessel[i]) < 0) return fehler("unbekanntes-feld", { feld: schluessel[i] });
    }
    if (hat(d, "stil")) {
      if (typeof d.stil !== "string") return fehler("stil-muss-text-sein");
      if (STILE.indexOf(d.stil) < 0) return fehler("unbekannter-stil");
    }
    if (hat(d, "stufe")) {
      if (typeof d.stufe !== "string") return fehler("stufe-muss-text-sein");
      if (STUFEN.indexOf(d.stufe) < 0) return fehler("unbekannte-stufe");
    }
    var modus = null;
    if (hat(d, "modus")) {
      if (typeof d.modus !== "string") return fehler("variante-muss-text-sein");
      modus = d.modus;
    }
    if (hat(d, "variante")) {
      if (typeof d.variante !== "string") return fehler("variante-muss-text-sein");
      if (modus === null) modus = d.variante;
    }
    if (modus === "solo") modus = "computer";
    if (modus === "hotseat" || modus === "zwei") modus = "lokal";
    if (modus !== null && MODI.indexOf(modus) < 0) return fehler("unbekannte-variante");
    if (hat(d, "anzahl") && (!Number.isInteger(d.anzahl) || d.anzahl < MIN || d.anzahl > MAX)) {
      return fehler("anzahl-muss-" + MIN + "-bis-" + MAX + "-sein");
    }
    if (hat(d, "name") && typeof d.name !== "string") return fehler("name-muss-text-sein");
    if (hat(d, "namen")) {
      if (!Array.isArray(d.namen) || d.namen.length > MAX || !d.namen.every(function (n) { return typeof n === "string"; })) {
        return fehler("namen-muessen-texte-sein");
      }
    }
    if (hat(d, "online") && !istObjekt(d.online)) return fehler("online-muss-objekt-sein");

    if (hat(d, "stil")) {
      S.stilWahl = false;
      S.stilVorgegeben = true;
      stilSetzen(d.stil, false);
      $("stilBlock").hidden = true;
    }
    if (modus !== null) S.modus = modus;
    if (hat(d, "stufe")) S.stufe = d.stufe;
    if (hat(d, "anzahl")) S.anzahl = d.anzahl;
    if (hat(d, "name")) S.namen[0] = d.name;
    if (hat(d, "namen")) {
      for (var n = 0; n < d.namen.length; n++) S.namen[n] = d.namen[n];
    }

    if (hat(d, "online")) {
      if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
      ablaufStoppen();
      if (S.game) S.game.lokalAblauf = "";
      var o = d.online;
      var marke = typeof o.marke === "string" ? o.marke : "";
      var neuePartie = !S.online || marke !== S.marke;
      S.online = true;
      S.startbildschirm = false;
      S.modus = "online";
      S.onlineId = typeof o.id === "string" ? o.id : S.onlineId;
      S.onlineName = typeof o.name === "string" ? o.name : S.onlineName;
      S.marke = marke;
      if (neuePartie) {
        S.game = null;
        S.pausiert = false;
        S.tick = 0;
        S.endeGemeldet = false;
        S.onlineEndeMarke = "";
        S.onlineSig = "";
        S.letzterFehler = "";
      }
      render();
      return { ok: true, online: true, id: S.onlineId, stil: S.stil, marke: S.marke };
    }

    if (S.online) {
      return { ok: true, online: true, id: S.onlineId, stil: S.stil, marke: S.marke, ignoriert: true };
    }

    if (schluessel.length === 1 && schluessel[0] === "stil") {
      optionenAktualisieren();
      render();
      return { ok: true, stil: S.stil, stilWahl: S.stilWahl };
    }

    if (S.game && !S.startbildschirm) return fehler("spiel-laeuft");
    lokalStarten();
    return {
      ok: true,
      modus: S.modus,
      stufe: S.stufe,
      stil: S.stil,
      anzahl: S.game.spieler.length,
      spieler: S.game.spieler.length,
      runde: 0,
      status: S.game.status
    };
  }

  function apiEinstellungen() {
    return kopie({
      modi: MODI.slice(),
      modus: S.online ? "online" : S.modus,
      stufen: STUFEN.slice(),
      botStufen: STUFEN.slice(),
      stufe: S.stufe,
      anzahl: S.anzahl,
      minAnzahl: MIN,
      maxAnzahl: MAX,
      stile: STILE.slice(),
      stil: S.stil,
      stilWahl: S.stilWahl,
      online: S.online
    });
  }

  function apiZustand() {
    var g = S.game;
    var spieler = (g && Array.isArray(g.spieler) ? g.spieler : []).map(function (p) {
      var q = kopie(p);
      q.ich = S.online ? p.id === S.onlineId : p.id === "p0";
      return q;
    });
    var status = g ? g.status : (S.online ? "invited" : "");
    var belegtWert = g ? (Number.isInteger(g.belegt) ? g.belegt : belegt(g)) : 0;
    var ponteName = g ? (g.ponteName || (g.ponteSitz >= 0 && g.spieler[g.ponteSitz] ? g.spieler[g.ponteSitz].name : "")) : "";
    return kopie({
      version: API_VERSION,
      startbildschirm: S.startbildschirm,
      modus: S.startbildschirm ? "menue" : (S.online ? "online" : S.modus),
      online: S.online,
      laeuft: !!(g && !S.startbildschirm && !S.pausiert && status !== "invited" && status !== "ende"),
      pausiert: S.pausiert,
      tick: S.tick,
      runde: g ? g.runde || 0 : 0,
      status: status,
      bank: g ? g.bank || 0 : 0,
      bankSitz: g ? g.bankSitz : -1,
      ponteSitz: g ? g.ponteSitz : -1,
      ponteName: ponteName,
      ponteKarten: g ? (g.ponteKarten || []).slice() : [],
      pontePunkte: g ? BaccaraRegeln.punkte(g.ponteKarten) : 0,
      bankKarten: g ? (g.bankKarten || []).slice() : [],
      bankPunkte: g ? BaccaraRegeln.punkte(g.bankKarten) : 0,
      belegt: belegtWert,
      zug: g ? g.zug : -1,
      spieler: spieler,
      anzahl: spieler.length,
      note: g ? (g.note || "") : "",
      sieger: g ? (g.sieger || "") : "",
      ergebnisse: g ? kopie(g.ergebnisse || []) : [],
      bankWechsel: g ? !!g.bankWechsel : false,
      beendet: status === "ende",
      stufe: S.online ? (g && g.botStufe ? g.botStufe : "") : (g && g.botStufe ? g.botStufe : S.stufe),
      botStufe: g && g.botStufe ? g.botStufe : (S.modus === "computer" ? S.stufe : ""),
      stil: S.stil,
      stilWahl: S.stilWahl,
      marke: S.online ? S.marke : ""
    });
  }

  function apiPause() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!S.game || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    if (S.game.status === "invited" || S.game.status === "ende") return fehler("spiel-laeuft-nicht");
    if (S.pausiert) return { ok: true, pausiert: true };
    S.pausiert = true;
    if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
    ablaufStoppen();
    ereignis("baccara:pausiert", { tick: S.tick });
    render();
    pauseDialog();
    return { ok: true, pausiert: true };
  }

  function apiResume() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!S.game || S.startbildschirm) {
      if (S.pausiert) { S.pausiert = false; dialogSchliessen(); render(); }
      return fehler("spiel-laeuft-nicht");
    }
    if (!S.pausiert) return { ok: true, pausiert: false };
    S.pausiert = false;
    dialogSchliessen();
    ereignis("baccara:weiter", { tick: S.tick });
    render();
    botPlanen(450);
    ablaufFortsetzen(450);
    return { ok: true, pausiert: false };
  }

  function apiStop() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (S.online) return { ok: true, ignoriert: true, startbildschirm: false };
    if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
    ablaufStoppen();
    if (S.game) S.game.lokalAblauf = "";
    S.game = null;
    S.startbildschirm = true;
    S.stilWahl = !S.stilVorgegeben;
    S.pausiert = false;
    S.tick = 0;
    S.endeGemeldet = false;
    S.letzterFehler = "";
    dialogSchliessen();
    render();
    return { ok: true, startbildschirm: true };
  }

  function apiNeu() {
    if (S.online) {
      if (!S.game || S.game.status !== "ende") return fehler("spiel-laeuft-nicht");
      return onlineAktion("neu", {});
    }
    if (!S.game || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    if (S.game.status !== "ende") return fehler("spiel-laeuft");
    lokalStarten();
    return { ok: true, status: "bank", tick: S.tick };
  }

  function apiAktion(name, daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (typeof name !== "string") return fehler("unbekannte-aktion");
    var d = daten === undefined || daten === null ? {} : daten;
    if (!istObjekt(d)) return fehler("daten-muessen-objekt-sein");

    if (name === "start") return apiStart({});
    if (name === "pause") return apiPause();
    if (name === "weiter" || name === "fortsetzen") return apiResume();
    if (name === "neu") return apiNeu();
    if (name === "stil") {
      if (typeof d.stil !== "string") return fehler("stil-muss-text-sein");
      if (STILE.indexOf(d.stil) < 0) return fehler("unbekannter-stil");
      S.stilWahl = false;
      S.stilVorgegeben = true;
      stilSetzen(d.stil, false);
      optionenAktualisieren();
      render();
      return { ok: true, stil: S.stil };
    }
    if (name === "regeln") {
      regelnDialog();
      return { ok: true };
    }
    if (name === "stand") {
      if (!S.online) return fehler("unbekannte-aktion");
      if (d.spiel !== null && d.spiel !== undefined && !istObjekt(d.spiel)) return fehler("daten-muessen-objekt-sein");
      onlineStandUebernehmen(d.spiel === undefined ? null : d.spiel, typeof d.hinweis === "string" ? d.hinweis : "");
      return { ok: true, status: d.spiel ? d.spiel.status : null };
    }

    if (S.online) return onlineAktion(name, d);
    if (S.pausiert) return fehler("aktion-nicht-erlaubt");
    return lokalAktion(name, d);
  }

  function whenReady() {
    if (bereit) return Promise.resolve({ ok: true, version: API_VERSION });
    return new Promise(function (aufloesen) { apiWarten.push(aufloesen); });
  }

  /* ------------------------------------------------------------------ Render */
  function zeigeMenue() {
    $("menue").hidden = false;
    $("spiel").hidden = true;
    $("wertung").hidden = true;
    $("marke").hidden = true;
    $("pauseKnopf").hidden = true;
    $("menueKnopf").hidden = true;
    $("lage").textContent = "Menü";
    $("lage").classList.remove("lauft");
    optionenAktualisieren();
    themeSetzen();
  }

  function zeigeRahmen() {
    $("menue").hidden = true;
    $("marke").hidden = false;
    $("pauseKnopf").hidden = false;
    $("menueKnopf").hidden = !!S.online;
    $("pauseKnopf").textContent = S.pausiert ? "Weiter" : "Pause";
    themeSetzen();
  }

  function statusText(g) {
    if (!g) return "Lobby";
    if (g.status === "invited") return "Lobby";
    if (g.status === "bank") return "Bank legen";
    if (g.status === "setzen") return "Einsätze";
    if (g.status === "zug") return "Entscheidung";
    if (g.status === "spiel") return "Karten";
    if (g.status === "runde") return "Abrechnung";
    if (g.status === "ende") return "Beendet";
    return g.status || "";
  }

  function lageSetzen(g) {
    var text = statusText(g);
    if (g && g.status !== "invited" && g.status !== "ende") text = "Runde " + (g.runde || 0) + " · " + text;
    $("lage").textContent = text;
    $("lage").classList.toggle("lauft", !!(g && g.status !== "invited" && g.status !== "ende" && !S.pausiert));
  }

  // Ein Schlüssel je echtem Zug: Runde, Phase, Karten und Kassen.
  function zugSchluessel() {
    var g = S.game;
    if (!g || g.status === "invited") return "";
    function karten(liste) {
      var n = (liste || []).length;
      return n + "/" + (n ? liste[n - 1] : "-");
    }
    return "b" + (g.runde || 0) + ":" + g.status + ":" + g.bankSitz + ":" + g.ponteSitz + ":" + g.zug + ":" +
      karten(g.bankKarten) + ":" + karten(g.ponteKarten) + ":" +
      (g.spieler || []).map(function (p) { return p.kasse + "," + p.einsatz; }).join(";");
  }
  function render() {
    renderInnen();
    if (window.Kartensound) Kartensound.zug(zugSchluessel());
  }
  function renderInnen() {
    if (S.startbildschirm && !S.online) {
      zeigeMenue();
      return;
    }
    if (!S.game && !S.online) {
      zeigeMenue();
      return;
    }
    zeigeRahmen();
    var g = S.game;

    if (S.online) {
      $("onlineLeiste").hidden = false;
      $("onlineText").textContent = g
        ? "Online-Tisch · " + (g.spieler || []).length + " Plätze · Kennung " + (S.marke || "—")
        : "Online-Raum · noch kein Tisch";
      $("onlineKnoepfe").innerHTML = "";
    } else {
      $("onlineLeiste").hidden = true;
    }

    if (!g) {
      $("spiel").hidden = false;
      $("wertung").hidden = true;
      $("statusLeiste").hidden = true;
      $("lobby").hidden = false;
      $("tischbereich").hidden = true;
      $("pauseKnopf").hidden = true;
      renderLobby();
      lageSetzen(null);
      return;
    }

    if (g.status === "invited") {
      $("spiel").hidden = false;
      $("wertung").hidden = true;
      $("statusLeiste").hidden = true;
      $("lobby").hidden = false;
      $("tischbereich").hidden = true;
      $("pauseKnopf").hidden = true;
      renderLobby();
      lageSetzen(g);
      return;
    }

    if (g.status === "runde" || g.status === "ende") {
      $("spiel").hidden = true;
      $("wertung").hidden = false;
      $("pauseKnopf").hidden = true;
      renderWertung();
      lageSetzen(g);
      return;
    }

    $("spiel").hidden = false;
    $("wertung").hidden = true;
    $("lobby").hidden = true;
    $("tischbereich").hidden = false;
    $("statusLeiste").hidden = false;
    $("pauseKnopf").hidden = false;
    renderTisch();
    lageSetzen(g);
  }

  function renderLobby() {
    var g = S.game;
    var liste = $("lobbyListe"), knoepfe = $("lobbyKnoepfe");
    liste.innerHTML = "";
    knoepfe.innerHTML = "";
    if (!g) {
      liste.innerHTML = '<div class="lobbyZeile"><span>Noch kein Baccara-Tisch in diesem Raum.</span><span class="klein">Eröffne einen – die anderen steigen über die Spielkarte ein.</span></div>';
      var erst = document.createElement("button");
      erst.type = "button";
      erst.className = "haupt";
      erst.textContent = "Tisch eröffnen";
      erst.addEventListener("click", function () { tu("eröffnen"); });
      knoepfe.appendChild(erst);
      $("lobbyNote").textContent = S.letzterFehler || "";
      return;
    }

    var me = onlineSitz();
    (g.spieler || []).forEach(function (p, i) {
      var zeile = document.createElement("div");
      zeile.className = "lobbyZeile";
      var links = document.createElement("span");
      links.textContent = p.name + (i === g.bankSitz && g.status !== "invited" ? " · Bank" : "");
      var rechts = document.createElement("span");
      rechts.className = "klein";
      rechts.textContent = g.status === "invited" ? "am Tisch" : euro(p.kasse);
      zeile.appendChild(links);
      zeile.appendChild(rechts);
      liste.appendChild(zeile);
    });

    $("lobbyNote").textContent = (g.note || "") + (S.letzterFehler ? " " + S.letzterFehler : "");

    if (me < 0) {
      var mit = document.createElement("button");
      mit.type = "button";
      mit.textContent = "Mitspielen";
      mit.addEventListener("click", function () { tu("beitreten"); });
      knoepfe.appendChild(mit);
    } else {
      if (onlineHostIch()) {
        var start = document.createElement("button");
        start.type = "button";
        start.className = "haupt";
        start.textContent = "Runde starten";
        start.disabled = g.spieler.length < 2;
        start.addEventListener("click", function () { tu("start-online"); });
        knoepfe.appendChild(start);
      }
    }
  }

  function karteHtml(wert, leer) {
    if (wert == null || leer) return '<span class="karte leer">·</span>';
    return '<span class="karte' + (wert === 1 ? " rot" : "") + '">' + kartenName(wert) + "</span>";
  }

  function kartenHtml(karten, leerAnzahl) {
    var teile = (karten || []).map(function (k) { return karteHtml(k, false); });
    if (!teile.length) {
      for (var i = 0; i < (leerAnzahl || 0); i++) teile.push(karteHtml(null, true));
    }
    return teile.join("");
  }

  function renderTisch() {
    var g = S.game;
    if (!g) return;
    var bankName = g.spieler[g.bankSitz] ? g.spieler[g.bankSitz].name : "Bank";
    var ponteName = g.ponteName || (g.ponteSitz >= 0 && g.spieler[g.ponteSitz] ? g.spieler[g.ponteSitz].name : "");

    $("rundeMarke").textContent = "Runde " + (g.runde || 0);
    $("zugMarke").textContent = statusText(g);
    $("bankMarke").textContent = g.status === "bank" ? "Bank noch offen" : "Bank " + euro(g.bank);

    $("bankWer").textContent = "Bank · " + bankName;
    $("bankPunkte").textContent = (g.bankKarten || []).length ? BaccaraRegeln.punkte(g.bankKarten) + " Punkte" : "";
    $("bankKarten").innerHTML = kartenHtml(g.bankKarten, 1);
    $("bankInfo").textContent = (g.bankKarten || []).length
      ? "Einsätze: " + euro(belegt(g)) + " von " + euro(g.bank) + " gedeckt"
      : (g.status === "bank" ? "Noch keine Bank gelegt." : "Noch keine Karten.");

    $("ponteWer").textContent = "Ponte" + (ponteName ? " · " + ponteName : "");
    $("pontePunkte").textContent = (g.ponteKarten || []).length ? BaccaraRegeln.punkte(g.ponteKarten) + " Punkte" : "";
    $("ponteKarten").innerHTML = kartenHtml(g.ponteKarten, 2);
    $("ponteInfo").textContent = ponteName
      ? "Karten für " + ponteName + " – alle Pointeure spielen diese Hand."
      : "Noch keine Karten – erst setzen.";

    renderSitze(g);
    renderBankAktion(g);
    renderChips(g);
    renderZug(g);
    $("note").textContent = g.note || "";
    $("note").classList.toggle("meldung", g.status === "runde" || g.status === "ende");
    $("fehlerSpiel").textContent = S.letzterFehler || "";
  }

  function renderSitze(g) {
    var html = (g.spieler || []).map(function (p, i) {
      var istBank = i === g.bankSitz;
      var dran = g.status === "zug" && g.zug === i;
      var ich = S.online ? p.id === S.onlineId : p.id === "p0";
      var marken = [];
      if (istBank) marken.push("Bank");
      if (p.einsatz > 0) marken.push("Einsatz " + euro(p.einsatz));
      if (!istBank && i === g.ponteSitz) marken.push("bekommt Karten");
      if (p.status === "pleite") marken.push("Kasse leer");
      return '<div class="sitz' + (dran ? " aktiv" : "") + (ich ? " ich" : "") + (p.status === "pleite" ? " raus" : "") + '">' +
        '<span class="name">' + escapeHtml(p.name) + (ich ? " (du)" : "") + "</span>" +
        '<span class="zahl">Kasse ' + euro(p.kasse) + "</span>" +
        (marken.length ? '<span class="marke">' + escapeHtml(marken.join(" · ")) + "</span>" : "") +
        "</div>";
    }).join("");
    $("sitze").innerHTML = html;
  }

  function renderBankAktion(g) {
    var box = $("bankAktion");
    var menschBank = S.online ? onlineBankIch() : !!(g.spieler[g.bankSitz] && !g.spieler[g.bankSitz].bot);
    if (g.status !== "bank" || !menschBank) {
      box.hidden = true;
      return;
    }
    var kasse = g.spieler[g.bankSitz].kasse;
    var max = Math.max(BANK_MIN, Math.floor(kasse / 100) * 100);
    if (!Number.isInteger(S.bankBetrag) || S.bankBetrag < BANK_MIN) S.bankBetrag = Math.min(500, max);
    if (S.bankBetrag > max) S.bankBetrag = max;
    S.bankBetrag = Math.floor(S.bankBetrag / 100) * 100;
    if (S.bankBetrag < BANK_MIN) S.bankBetrag = BANK_MIN;
    $("bankBetrag").textContent = euro(S.bankBetrag);
    $("bankWeniger").disabled = S.bankBetrag <= BANK_MIN;
    $("bankMehr").disabled = S.bankBetrag >= max;
    $("bankLegen").disabled = S.pausiert;
    box.hidden = false;
  }

  function setzbar(g, sitz) {
    if (sitz < 0 || sitz >= g.spieler.length || sitz === g.bankSitz) return false;
    var p = g.spieler[sitz];
    return p.status !== "pleite" && p.kasse >= SCHRITT && p.einsatz <= 0 && g.bank - belegt(g) >= SCHRITT;
  }

  function ersterSetzbarer(g) {
    for (var i = 0; i < g.spieler.length; i++) if (setzbar(g, i)) return i;
    return -1;
  }

  function renderChips(g) {
    var box = $("chips");
    box.innerHTML = "";
    if (g.status !== "setzen") return;

    var bankMensch = S.online ? onlineBankIch() : !!(g.spieler[g.bankSitz] && !g.spieler[g.bankSitz].bot);
    var hotseat = !S.online && S.modus === "lokal";
    if (bankMensch && belegt(g) > 0) {
      var gebenKnopf = document.createElement("button");
      gebenKnopf.type = "button";
      gebenKnopf.className = "haupt";
      gebenKnopf.textContent = "Karten geben";
      gebenKnopf.disabled = S.pausiert;
      gebenKnopf.addEventListener("click", function () { tu("geben"); });
      box.appendChild(gebenKnopf);
    }
    if (bankMensch && !hotseat) return;

    var sitz = S.online ? onlineSitz() : ersterSetzbarer(g);
    if (S.online) {
      if (sitz < 0 || !setzbar(g, sitz)) return;
    } else if (S.modus === "lokal") {
      if (!setzbar(g, S.lokalSpieler)) {
        S.lokalSpieler = ersterSetzbarer(g);
        sitz = S.lokalSpieler;
      } else {
        sitz = S.lokalSpieler;
      }
      if (sitz < 0) return;
      var kopf = document.createElement("div");
      kopf.className = "setzKopf";
      var lab = document.createElement("label");
      lab.textContent = "Setzen für ";
      var auswahl = document.createElement("select");
      auswahl.id = "setzAuswahl";
      for (var i = 0; i < g.spieler.length; i++) {
        if (!setzbar(g, i)) continue;
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = g.spieler[i].name;
        if (i === sitz) opt.selected = true;
        auswahl.appendChild(opt);
      }
      auswahl.addEventListener("change", function () {
        S.lokalSpieler = Number(auswahl.value);
        render();
      });
      lab.appendChild(auswahl);
      kopf.appendChild(lab);
      box.appendChild(kopf);
    } else {
      sitz = ersterSetzbarer(g);
      if (sitz < 0) return;
    }

    var p = g.spieler[sitz];
    var frei = g.bank - belegt(g);
    [10, 50, 100, 200, 500].forEach(function (wert) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "still";
      b.textContent = euro(wert);
      b.disabled = S.pausiert || wert > frei || wert > p.kasse;
      b.addEventListener("click", function () {
        var daten = { betrag: wert };
        if (!S.online) daten.spieler = sitz;
        tu("setzen", daten);
      });
      box.appendChild(b);
    });
    var banco = document.createElement("button");
    banco.type = "button";
    banco.className = "banco";
    banco.textContent = "Banco " + euro(Math.min(frei, p.kasse));
    banco.disabled = S.pausiert || frei < SCHRITT || p.kasse < SCHRITT;
    banco.addEventListener("click", function () {
      var daten = {};
      if (!S.online) daten.spieler = sitz;
      tu("banco", daten);
    });
    box.appendChild(banco);
  }

  function renderZug(g) {
    var box = $("zugAktionen");
    box.innerHTML = "";
    if (g.status !== "zug") return;
    if (S.online) {
      if (onlineSitz() !== g.zug) return;
    } else if (g.spieler[g.zug] && g.spieler[g.zug].bot) {
      return;
    }
    var text = document.createElement("span");
    text.className = "setzKopf";
    text.textContent = (g.spieler[g.zug] ? g.spieler[g.zug].name : "Ponte") + " hat fünf –";
    var karte = document.createElement("button");
    karte.type = "button";
    karte.className = "haupt";
    karte.textContent = "Karte nehmen";
    karte.disabled = S.pausiert;
    karte.addEventListener("click", function () { tu("karte"); });
    var stehen = document.createElement("button");
    stehen.type = "button";
    stehen.textContent = "Bei fünf stehen";
    stehen.disabled = S.pausiert;
    stehen.addEventListener("click", function () { tu("stehen"); });
    box.appendChild(text);
    box.appendChild(karte);
    box.appendChild(stehen);
  }

  function renderWertung() {
    var g = S.game;
    var ende = g.status === "ende";
    $("wertungTitel").textContent = ende ? "Spiel beendet" : "Abrechnung – Runde " + (g.runde || 0);
    var ponteText = (g.ponteKarten || []).length
      ? (g.ponteKarten || []).map(kartenName).join(" ") + " = " + BaccaraRegeln.punkte(g.ponteKarten)
      : "–";
    var bankText = (g.bankKarten || []).length
      ? (g.bankKarten || []).map(kartenName).join(" ") + " = " + BaccaraRegeln.punkte(g.bankKarten)
      : "–";
    $("wertungSummary").textContent = "Ponte: " + ponteText + " · Bank: " + bankText + " · Bank danach " + euro(g.bank);

    var zeilen = (g.ergebnisse || []).map(function (e) {
      var ausgang = { gewonnen: "Ponte gewinnt 1:1", verloren: "Bank gewinnt", gleichstand: "Gleichstand – Einsatz zurück" }[e.ausgang] || e.ausgang;
      var klasse = e.netto > 0 ? "plus" : (e.netto < 0 ? "minus" : "");
      var netto = e.netto === 0 ? "± 0,00 €" : (e.netto > 0 ? "+" : "") + euro(e.netto);
      return '<div class="ergebnis"><div class="kopf"><span class="name">' + escapeHtml(e.name) +
        ' <span class="ausgang">' + escapeHtml(ausgang) + "</span></span>" +
        '<span class="wert ' + klasse + '">' + netto + "</span></div></div>";
    }).join("");
    if (!zeilen) zeilen = '<div class="klein">Keine Einsätze in dieser Runde.</div>';

    var kassen = '<div class="liste">' + (g.spieler || []).map(function (p) {
      return "<div><span>" + escapeHtml(p.name) + "</span><span>Kasse " + euro(p.kasse) + "</span></div>";
    }).join("") + "</div>";
    if (ende) {
      kassen += '<div class="note">' + (g.sieger ? "Gewonnen: " + escapeHtml(g.sieger) : "Kein Sieger.") + "</div>";
    }
    $("wertungInhalt").innerHTML = zeilen + kassen;
    $("wertungNote").textContent = g.note || "";
    $("fehlerWertung").textContent = S.letzterFehler || "";

    var dabei = !S.online || onlineSitz() >= 0;
    $("weiterKnopf").hidden = ende || !dabei;
    $("weiterKnopf").textContent = g.bankWechsel ? "Neue Bank" : "Nächste Runde";
    var bankMensch = S.online ? onlineBankIch() : !!(g.spieler[g.bankSitz] && !g.spieler[g.bankSitz].bot);
    $("abgebenKnopf").hidden = ende || !bankMensch || !dabei;
    $("abgebenKnopf").disabled = S.pausiert;
    $("neuKnopf").hidden = !ende || !dabei;
    $("neuKnopf").disabled = S.pausiert;
    $("weiterKnopf").disabled = S.pausiert;
  }

  function melde(text) {
    S.letzterFehler = String(text || "");
    render();
    if (S.fehlerUhr) clearTimeout(S.fehlerUhr);
    S.fehlerUhr = setTimeout(function () {
      S.fehlerUhr = null;
      S.letzterFehler = "";
      render();
    }, 7000);
  }

  function tu(name, daten) {
    var antwort = apiAktion(name, daten || {});
    if (!antwort.ok) melde(antwort.fehler || "Aktion nicht möglich.");
    return antwort;
  }

  /* --------------------------------------------------------------- Dialoge */
  function dialogZeigen(titel, inhalt, knoepfe) {
    var dialog = $("dialog");
    dialog.innerHTML = '<h2 id="dialogTitel">' + escapeHtml(titel) + "</h2>" + inhalt + '<div class="reihe" id="dialogReihe"></div>';
    var reihe = $("dialogReihe");
    (knoepfe || []).forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = k.haupt ? "haupt" : "";
      b.textContent = k.text;
      b.addEventListener("click", k.klick);
      reihe.appendChild(b);
    });
    $("schleier").hidden = false;
    var erster = reihe.querySelector("button");
    if (erster) setTimeout(function () { try { erster.focus(); } catch (e) {} }, 10);
  }

  function dialogSchliessen() {
    $("schleier").hidden = true;
    $("dialog").innerHTML = "";
  }

  function regelnDialog() {
    var text = '<p><b>Ziel:</b> Mit zwei – höchstens drei – Karten so nah wie möglich an neun Punkte kommen und dabei näher dran sein als die Bank.</p>' +
      "<ol>" +
      "<li><b>Kartenwerte:</b> Ass zählt 1, die Karten 2 bis 9 ihre Zahl, Zehn, Bube, Dame und König zählen 0. Von der Summe zählt nur die Einerstelle: 7 + 5 = 12 ergibt 2 Punkte, 6 + 4 = 10 ergibt 0 – das ist der „Baccara“.</li>" +
      "<li><b>Bank:</b> Ein Spieler legt sein Geld offen in die Tischmitte (mindestens 1 €, höchstens seine Kasse). Die anderen setzen dagegen, zusammen höchstens so viel, wie in der Bank liegt.</li>" +
      "<li><b>Banco:</b> Wer „Banco“ ruft, deckt den gesamten Rest der Bank allein ab; die anderen setzen in dieser Runde nicht mehr. Karten bekommt immer der höchste Einsatz.</li>" +
      "<li><b>Geben:</b> Der Bankhalter gibt offen – erste Karte Ponte, zweite Bank, dritte Ponte, vierte Bank. Alle Pointeure spielen gemeinsam diese eine Ponte-Hand.</li>" +
      "<li><b>Ponte:</b> Mit 0 bis 4 Punkten <b>muss</b> er eine dritte Karte nehmen, mit 5 hat er die freie Wahl (Karte oder stehen), mit 6 und 7 bleibt er stehen, mit 8 oder 9 („Naturel“) wird nicht mehr gezogen.</li>" +
      "<li><b>Bank:</b> Mit 8 oder 9 ebenfalls Naturel. Sonst zieht sie nach dem festen Tableau, abhängig von der dritten Karte des Ponte: 0–2 immer, 3 außer bei einer 8, 4 außer bei 1, 8, 9 und 0, 5 bei 5, 6 und 7, 6 bei 6 und 7, 7 nie. Hat der Ponte nicht gezogen, zieht die Bank bis 6 und bleibt bei 7 stehen.</li>" +
      "<li><b>Auszahlung:</b> Der Ponte gewinnt 1:1 aus der Bank, die Bank gewinnt den Einsatz. Bei Gleichstand („en cartes“) ist der Coup ungültig – alle Einsätze gehen zurück, die Bank behält ihr Geld. Eine Taxe wird nicht erhoben.</li>" +
      "<li><b>Bankwechsel:</b> Verliert die Bank, wandert sie im Uhrzeigersinn weiter und der bisherige Bankhalter nimmt den Rest mit in seine Kasse. Ist die Bank leer, ist sie „gesprengt“. Nach einer gewonnenen Runde kann der Bankhalter auch freiwillig abgeben.</li>" +
      "<li><b>Ende:</b> Wer keine Kasse mehr hat, setzt aus. Bleibt nur ein Spieler mit Geld übrig, ist die Partie vorbei – „Neue Partie“ startet wieder mit je 10,00 €.</li>" +
      "</ol>";
    var knoepfe = [
      { text: "Weiterspielen", haupt: true, klick: dialogSchliessen },
      { text: "Zur Sammlung", klick: function () { if (window.tgZurueck) window.tgZurueck(); } }
    ];
    dialogZeigen("Regeln", text, knoepfe);
  }

  function pauseDialog() {
    var knoepfe = [
      { text: "Weiterspielen", haupt: true, klick: function () { apiResume(); } },
      { text: "Regeln", klick: regelnDialog }
    ];
    if (!S.online) knoepfe.push({ text: "Zum Menü", klick: function () { dialogSchliessen(); apiStop(); } });
    dialogZeigen("Pause", "<p>" + (S.online
      ? "Deine Ansicht ist angehalten. Die Runde im Raum läuft weiter; mit <b>Weiterspielen</b> holst du den aktuellen Stand."
      : "Der Tisch ist gesperrt. Mit <b>Weiterspielen</b> geht es weiter.") + "</p>", knoepfe);
  }

  /* ------------------------------------------------------------- Bedienung */
  function binden() {
    $("startKnopf").addEventListener("click", function () {
      namenLesen();
      var antwort = apiStart({});
      if (!antwort.ok) {
        $("menueHinweis").textContent = "Start nicht möglich: " + antwort.fehler;
        $("menueHinweis").classList.add("fehler");
        return;
      }
      $("menueHinweis").textContent = "";
      $("menueHinweis").classList.remove("fehler");
    });

    $("regelnKnopf").addEventListener("click", function () { regelnDialog(); });
    $("pauseKnopf").addEventListener("click", function () {
      if (S.pausiert) apiResume(); else apiPause();
    });
    $("menueKnopf").addEventListener("click", function () { if (!S.online) apiStop(); });

    $("bankWeniger").addEventListener("click", function () {
      S.bankBetrag = Math.max(BANK_MIN, S.bankBetrag - 100);
      render();
    });
    $("bankMehr").addEventListener("click", function () {
      S.bankBetrag += 100;
      render();
    });
    $("bankLegen").addEventListener("click", function () { tu("bank", { betrag: S.bankBetrag }); });
    $("weiterKnopf").addEventListener("click", function () { tu("naechste"); });
    $("abgebenKnopf").addEventListener("click", function () { tu("abgeben"); });
    $("neuKnopf").addEventListener("click", function () { tu("neu"); });

    $("schleier").addEventListener("click", function (e) {
      if (e.target === $("schleier")) dialogSchliessen();
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (!$("schleier").hidden) { dialogSchliessen(); return; }
        if (S.pausiert) { apiResume(); return; }
      }
      if ((e.key === "p" || e.key === "P") && S.game && !S.startbildschirm && S.game.status !== "ende") {
        var ziel = e.target;
        if (ziel && ziel.closest && ziel.closest("button,select,input,textarea,a[href],[contenteditable]")) return;
        if (S.pausiert) apiResume(); else apiPause();
        e.preventDefault();
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && S.startbildschirm && !S.online) {
        var aktiv = document.activeElement;
        if (aktiv && aktiv.closest && aktiv.closest("button,select,input,textarea,a[href],[contenteditable]")) return;
        e.preventDefault();
        $("startKnopf").click();
      }
    });

    if (window.TGStil && typeof window.TGStil.beiWechsel === "function") {
      window.TGStil.beiWechsel(function (wert) {
        if (!S.stilWahl) return;
        var eigen = "";
        try { eigen = localStorage.getItem("baccara-stil") || ""; } catch (e) { /* privat */ }
        if (STILE.indexOf(eigen) >= 0) return;
        var ziel = wert === "maedchen" ? "maedchen" : wert === "buben" ? "buben" : "normal";
        stilSetzen(ziel, false);
        optionenAktualisieren();
        render();
      });
    }
  }

  /* -------------------------------------------------------- Initialisierung */
  function initialisieren() {
    S.stil = stilLaden();
    stilSetzen(S.stil, false);
    modiBauen();
    stufenBauen();
    anzahlenBauen();
    namenBauen();
    stilBauen();
    optionenAktualisieren();
    binden();
    render();
    bereit = true;
    window.Baccara = Object.freeze({
      version: API_VERSION,
      get bereit() { return bereit; },
      whenReady: whenReady,
      start: apiStart,
      einstellungen: apiEinstellungen,
      zustand: apiZustand,
      startbildschirm: apiStop,
      stop: apiStop,
      pause: apiPause,
      resume: apiResume,
      aktion: apiAktion
    });
    ereignis("baccara:bereit", { version: API_VERSION });
    while (apiWarten.length) apiWarten.shift()({ ok: true, version: API_VERSION });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisieren);
  } else {
    initialisieren();
  }
})();
