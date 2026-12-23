/* ===========================================================================
   BACCARA – Punto Banco – Schnittstelle 2.0

   Das Spiel besitzt Regeln, Karten, Einsätze, Auszahlung, Startbildschirm und
   die drei Computerstufen. Der Connector hält nur Raum, Kennung und den
   Serverstand; er schiebt ihn über aktion("stand") hinein und bekommt die
   Absichten als baccara:* zurück. Kein /api/ in dieser Datei.

   Öffentlich: window.Baccara (eingefroren)
   Aktionen: start, pause, weiter/fortsetzen, neu, stil, regeln, stand,
             setzen {ziel, betrag, spieler?}, geben, naechste,
             eröffnen/create, beitreten, start-online, reset
   =========================================================================== */
(function () {
  "use strict";

  var BOT_NAMEN = "Klappstuhl|Denkpause|Toastbrot|BinGleichWeg|WarIchNicht|KeinPlan|FastWach|Huch|Gießkanne|GuckNurZu|Blumentopf|BisschenMüde|Büroklammer|SendHelp|Oopsie|Kunibert|Rüdiger|Gottfried|Detlef|Waltraud|Brunhilde|Kunigunde|Gertrud|Pumpernickel|Bimmel|Schimmelpfennig|Krawinkel|Mumpitz|Kevin|Chantal|Jacqueline|Bärbel|Horst|Karlheinz|Herbert|Dieter|Willi|Hannelore|Anneliese|Ingeborg|Brigitte|Hanspeter|Klausdieter|Annegret|Lieselotte|Sepp|Schorsch|Vroni|Resi|Zensi|Traudl|Frauke|Poppo|Fritz|Frieda|Emil|Erna|Willibald|Wilma|Theo|Thea|Oskar|Olga|Paul|Paula|Max|Mia|Leo|Lea|Hugo|Hilde|Otto|Ottilie|Fritzchen|Trude|Heini|Lotte|Kalle|Karla|Seppl|Zenzi|Moppel|Flocke|Wuschel|Knödel|Kruemel|Yoshi|Pikachu".split("|");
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
  var ZIELE = ["spieler", "bank", "unentschieden"];
  var ZIEL_TEXT = { spieler: "Spieler", bank: "Bank", unentschieden: "Unentschieden" };
  var MIN = 2, MAX = 6;
  var KASSE = BaccaraRegeln.kasse, SCHRITT = BaccaraRegeln.schritt, PAKETE = BaccaraRegeln.pakete;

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
    ziel: "spieler",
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
    meta.content = S.stil === "maedchen" ? "#140611" : (S.stil === "buben" ? "#04060a" : "#071a15");
  }

  function stilSetzen(stil, merken) {
    if (STILE.indexOf(stil) < 0) stil = "normal";
    S.stil = stil;
    document.documentElement.dataset.stil = stil;
    document.documentElement.style.colorScheme = "dark";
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
      for (var farbe = 0; farbe < 4; farbe++) {
        for (var rang = 1; rang <= 13; rang++) d.push(farbe * 13 + rang - 1);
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
    return (g.spieler || []).some(function (p) {
      return p.status !== "pleite" && p.kasse >= SCHRITT;
    });
  }

  function setzbar(g, sitz) {
    if (sitz < 0 || sitz >= g.spieler.length) return false;
    var p = g.spieler[sitz];
    return p.status !== "pleite" && p.kasse >= SCHRITT && p.einsatz <= 0;
  }

  function ersterSetzbarer(g) {
    for (var i = 0; i < g.spieler.length; i++) if (setzbar(g, i)) return i;
    return -1;
  }

  function naechsterSetzbarer(g, von) {
    var n = g.spieler.length;
    for (var i = 1; i <= n; i++) {
      var k = (von + i) % n;
      if (setzbar(g, k)) return k;
    }
    return -1;
  }

  function alleGesetzt(g) {
    var wer = 0;
    for (var i = 0; i < g.spieler.length; i++) {
      var p = g.spieler[i];
      if (p.einsatz > 0) { wer++; continue; }
      if (p.status !== "pleite" && p.kasse >= SCHRITT) return false;
    }
    return wer > 0;
  }

  function neueRunde(g) {
    ablaufStoppen();
    g.runde = (g.runde || 0) + 1;
    g.spielerKarten = [];
    g.bankKarten = [];
    g.ergebnisse = [];
    g.verlauf = [];
    g.ausgang = "";
    g.lokalAblauf = "";
    for (var i = 0; i < g.spieler.length; i++) {
      var p = g.spieler[i];
      p.einsatz = 0;
      p.ziel = "";
      p.status = p.kasse >= SCHRITT ? "wartet" : "pleite";
    }
    if (!kannSetzen(g)) {
      g.status = "ende";
      g.note = "Niemand kann mehr setzen – die Partie ist beendet.";
      return;
    }
    g.status = "setzen";
    g.note = "Runde " + g.runde + ": Setzt auf Spieler, Bank oder Unentschieden.";
  }

  /* Der Ablauf ist ein echter Zustandsautomat: Nach dem Geben liegen zuerst
     die zwei Karten auf dem Tisch. Erst der nächste Schritt zieht die dritte
     Spielerkarte, danach die Bank, und erst dann wird abgerechnet. */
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
      if (schritt === "spielerZug") {
        if (g.status !== "spiel" || g.spielerKarten.length !== 2) return;
        var k = ziehen(g);
        g.spielerKarten.push(k);
        var sp = BaccaraRegeln.punkte(g.spielerKarten);
        g.verlauf.push("Spieler zieht " + BaccaraRegeln.kartenName(k) + " – nun " + sp + " Punkte.");
        g.note = "Spieler zieht " + BaccaraRegeln.kartenName(k) + " – " + sp + " Punkte.";
        var dritte = BaccaraRegeln.wert(k);
        var pb = BaccaraRegeln.punkte(g.bankKarten);
        if (BaccaraRegeln.bankZieht(pb, dritte)) {
          render();
          ablaufPlanen(g, "bankZug", ablaufTempo());
        } else {
          g.verlauf.push("Bank bleibt bei " + pb + " stehen.");
          g.note += " Die Bank bleibt stehen.";
          render();
          ablaufPlanen(g, "abrechnen", ablaufTempo());
        }
      } else if (schritt === "bankZug") {
        if (g.status !== "spiel" || g.bankKarten.length >= 3) {
          if (g.status === "spiel") ablaufPlanen(g, "abrechnen", ablaufTempo());
          return;
        }
        var kb = ziehen(g);
        g.bankKarten.push(kb);
        var nb = BaccaraRegeln.punkte(g.bankKarten);
        g.verlauf.push("Bank zieht " + BaccaraRegeln.kartenName(kb) + " – nun " + nb + " Punkte.");
        g.note = "Bank zieht " + BaccaraRegeln.kartenName(kb) + " – " + nb + " Punkte.";
        render();
        ablaufPlanen(g, "abrechnen", ablaufTempo());
      } else if (schritt === "abrechnen") {
        if (g.status !== "spiel") return;
        abrechnen(g);
        abschluss();
      }
    }, typeof ms === "number" ? ms : ablaufTempo());
  }

  function handText(karten) {
    return karten.map(BaccaraRegeln.kartenName).join(" ");
  }

  function geben(g) {
    g.spielerKarten = [ziehen(g)];
    g.bankKarten = [ziehen(g)];
    g.spielerKarten.push(ziehen(g));
    g.bankKarten.push(ziehen(g));
    g.ergebnisse = [];
    g.ausgang = "";
    g.status = "spiel";
    g.lokalAblauf = "";
    var sp = BaccaraRegeln.punkte(g.spielerKarten);
    var pb = BaccaraRegeln.punkte(g.bankKarten);
    g.verlauf = [
      "Spieler: " + handText(g.spielerKarten) + " = " + sp + " Punkte",
      "Bank: " + handText(g.bankKarten) + " = " + pb + " Punkte"
    ];
    var note = "Spieler " + sp + " – Bank " + pb + ".";
    if (sp >= 8 || pb >= 8) {
      if (sp >= 8 && pb >= 8) {
        g.verlauf.push("Naturel auf beiden Seiten – keine dritte Karte.");
        note += " Naturel auf beiden Seiten.";
      } else if (sp >= 8) {
        g.verlauf.push("Naturel beim Spieler – keine dritte Karte.");
        note += " Naturel beim Spieler – die Bank zieht nicht.";
      } else {
        g.verlauf.push("Naturel bei der Bank – keine dritte Karte.");
        note += " Naturel bei der Bank – der Spieler zieht nicht.";
      }
      g.note = note;
      g.lokalAblauf = "abrechnen";
      return;
    }
    if (BaccaraRegeln.spielerZieht(sp, pb)) {
      g.note = note + " Der Spieler zieht eine dritte Karte.";
      g.lokalAblauf = "spielerZug";
      return;
    }
    g.verlauf.push("Spieler steht bei " + sp + ".");
    if (BaccaraRegeln.bankZieht(pb, -1)) {
      g.note = note + " Der Spieler steht – die Bank zieht.";
      g.lokalAblauf = "bankZug";
    } else {
      g.note = note + " Der Spieler steht – die Bank bleibt stehen.";
      g.lokalAblauf = "abrechnen";
    }
  }

  function abrechnen(g) {
    ablaufStoppen();
    g.lokalAblauf = "";
    var sp = BaccaraRegeln.punkte(g.spielerKarten);
    var pb = BaccaraRegeln.punkte(g.bankKarten);
    var aus = BaccaraRegeln.ausgang(sp, pb);
    var ergebnisse = [];
    for (var i = 0; i < g.spieler.length; i++) {
      var p = g.spieler[i];
      if (p.einsatz <= 0) continue;
      var ziel = p.ziel || "spieler";
      var r = BaccaraRegeln.gewinn(ziel, p.einsatz, aus);
      if (r.ausgang === "gewonnen") p.kasse += p.einsatz + r.netto;
      else if (r.ausgang === "gleichstand") p.kasse += p.einsatz;
      ergebnisse.push({
        name: p.name, einsatz: p.einsatz, ziel: ziel,
        ausgang: r.ausgang, netto: r.netto, provision: r.provision
      });
    }
    g.ergebnisse = ergebnisse;
    g.ausgang = aus;
    g.status = "runde";
    var text;
    if (aus === "spieler") text = "Spieler gewinnt " + sp + ":" + pb + " – Spieler-Wetten 1:1.";
    else if (aus === "bank") text = "Bank gewinnt " + pb + ":" + sp + " – Bank-Wetten 1:1 abzüglich 5 % Provision.";
    else text = "Gleichstand " + sp + ":" + pb + " – Spieler- und Bank-Wetten gehen zurück, Unentschieden-Wetten zahlen 8:1.";
    g.verlauf.push(text);
    g.note = "Spieler " + sp + " : Bank " + pb + ". " + text;
    g.historie = Array.isArray(g.historie) ? g.historie : [];
    g.historie.push({
      runde: g.runde,
      spielerKarten: g.spielerKarten.slice(),
      bankKarten: g.bankKarten.slice(),
      spielerPunkte: sp, bankPunkte: pb, ausgang: aus
    });
    var mitGeld = g.spieler.filter(function (x) { return x.kasse >= SCHRITT; }).length;
    if (mitGeld < 2) {
      g.status = "ende";
      var best = -1;
      for (var j = 0; j < g.spieler.length; j++) {
        if (best < 0 || g.spieler[j].kasse > g.spieler[best].kasse) best = j;
      }
      if (best >= 0) {
        g.sieger = g.spieler[best].name;
        g.note += " Spiel beendet – " + g.sieger + " hat mit " + euro(g.spieler[best].kasse) + " die Partie gewonnen.";
      }
    }
  }

  /* ------------------------------------------------------------- Computer */
  function botEinsatz(g, sitz) {
    var kasse = g.spieler[sitz].kasse;
    var hoechstens = Math.floor(kasse / SCHRITT) * SCHRITT;
    if (hoechstens < SCHRITT) return 0;
    var betrag = SCHRITT;
    if (g.botStufe === "leicht") {
      var grenze = Math.max(1, Math.min(20, Math.floor(hoechstens / SCHRITT)));
      betrag = (1 + Math.floor(Math.random() * grenze)) * SCHRITT;
    } else if (g.botStufe === "mittel") {
      betrag = (1 + Math.floor(Math.random() * 4)) * SCHRITT;
    } else {
      betrag = (1 + Math.floor(Math.random() * 3)) * SCHRITT;
    }
    if (betrag > hoechstens) betrag = hoechstens;
    return betrag;
  }

  function botZiel(stufe) {
    if (stufe === "leicht") return ZIELE[Math.floor(Math.random() * 3)];
    if (stufe === "mittel") return Math.random() < 0.5 ? "spieler" : "bank";
    return Math.random() < 0.6 ? "bank" : "spieler";
  }

  function botAuftrag(g) {
    var sitz = g.botSitz;
    if (!Number.isInteger(sitz) || sitz < 0 || sitz >= g.spieler.length) return null;
    if (g.status !== "setzen") return null;
    var p = g.spieler[sitz];
    if (!p || !p.bot) return null;
    if (p.status === "pleite" || p.einsatz > 0 || p.kasse < SCHRITT) return null;
    var betrag = botEinsatz(g, sitz);
    if (betrag <= 0) return null;
    return { aktion: "setzen", ziel: botZiel(g.botStufe), betrag: betrag, spieler: sitz };
  }

  function botPlanen(verzoegerung) {
    if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
    if (S.online || S.pausiert || S.startbildschirm || !S.game) return;
    if (!Number.isInteger(S.game.botSitz) || S.game.botSitz < 0) return;
    var auftrag = botAuftrag(S.game);
    if (!auftrag) return;
    var spiel = S.game;
    var wartezeit = typeof verzoegerung === "number" ? verzoegerung : (S.stufe === "leicht" ? 800 : (S.stufe === "schwer" ? 520 : 650));
    S.botUhr = setTimeout(function () {
      S.botUhr = null;
      if (S.game !== spiel || S.pausiert || S.online || S.startbildschirm) return;
      lokalAktion("setzen", { ziel: auftrag.ziel, betrag: auftrag.betrag, spieler: auftrag.spieler, vonBot: true });
    }, wartezeit);
  }

  /* ---------------------------------------------------------- Lokales Spiel */
  function lokalStarten() {
    ablaufStoppen();
    if (S.botUhr) { clearTimeout(S.botUhr); S.botUhr = null; }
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
        ziel: "",
        status: "wartet",
        bot: istBot
      });
    }
    var g = {
      id: "BA-LOKAL",
      hostId: "p0",
      status: "setzen",
      runde: 1,
      spielerKarten: [],
      bankKarten: [],
      stapel: [],
      spieler: spieler,
      note: "Runde 1: Setzt auf Spieler, Bank oder Unentschieden.",
      sieger: "",
      ausgang: "",
      ergebnisse: [],
      verlauf: [],
      historie: [],
      botSitz: istComputer ? 1 : -1,
      botStufe: istComputer ? S.stufe : "",
      online: false,
      lokalAblauf: ""
    };
    S.game = g;
    S.startbildschirm = false;
    S.pausiert = false;
    S.tick = 0;
    S.endeGemeldet = false;
    S.lokalSpieler = 0;
    S.ziel = "spieler";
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

    if (name === "setzen") {
      if (g.status !== "setzen") return fehler("aktion-nicht-erlaubt");
      var sitz = -1;
      if (d.vonBot && Number.isInteger(g.botSitz)) sitz = g.botSitz;
      else if (Number.isInteger(d.spieler)) sitz = d.spieler;
      else if (Number.isInteger(S.lokalSpieler)) sitz = S.lokalSpieler;
      if (!setzbar(g, sitz)) return fehler("aktion-nicht-erlaubt");
      var ziel = String(d.ziel || "").toLowerCase();
      if (ZIELE.indexOf(ziel) < 0) return fehler("aktion-nicht-erlaubt");
      if (!Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
      var p = g.spieler[sitz];
      var einsatz = Math.floor(d.betrag / SCHRITT) * SCHRITT;
      if (einsatz < SCHRITT || einsatz > p.kasse) return fehler("aktion-nicht-erlaubt");
      p.kasse -= einsatz;
      p.einsatz = einsatz;
      p.ziel = ziel;
      p.status = "setzt";
      g.note = p.name + " setzt " + euro(einsatz) + " auf " + ZIEL_TEXT[ziel] + ".";
      if (!d.vonBot && S.modus === "lokal") {
        var naechster = naechsterSetzbarer(g, sitz);
        if (naechster >= 0) S.lokalSpieler = naechster;
      }
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "geben") {
      if (g.status !== "setzen") return fehler("aktion-nicht-erlaubt");
      if (!alleGesetzt(g)) return fehler("aktion-nicht-erlaubt");
      ablaufStoppen();
      geben(g);
      S.letzterFehler = "";
      var gegeben = abschluss();
      if (g.lokalAblauf) ablaufPlanen(g, g.lokalAblauf, ablaufTempo());
      return gegeben;
    }

    if (name === "naechste") {
      if (g.status !== "runde") return fehler("aktion-nicht-erlaubt");
      neueRunde(g);
      S.lokalSpieler = ersterSetzbarer(g);
      if (S.lokalSpieler < 0) S.lokalSpieler = 0;
      S.letzterFehler = "";
      return abschluss();
    }

    if (name === "neu" || name === "reset") {
      if (g.status !== "ende") return fehler("aktion-nicht-erlaubt");
      lokalStarten();
      return { ok: true, status: "setzen", tick: S.tick };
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
    if (!Array.isArray(g.verlauf)) g.verlauf = [];
    if (!Array.isArray(g.historie)) g.historie = [];
    if (!Array.isArray(g.ergebnisse)) g.ergebnisse = [];
    if (!Array.isArray(g.spielerKarten)) g.spielerKarten = [];
    if (!Array.isArray(g.bankKarten)) g.bankKarten = [];
    [].concat(g.spielerKarten, g.bankKarten).forEach(function (k) { if (typeof k !== "number") return; });
    if (!g.spielerKarten.length) g.spieler = (g.spieler || []).map(function (p) { return p; });
    var sig = [
      g.id, g.status, g.runde, g.belegt, g.ausgang,
      JSON.stringify(g.spielerKarten || []), JSON.stringify(g.bankKarten || []),
      JSON.stringify(g.verlauf || []),
      JSON.stringify((g.spieler || []).map(function (p) {
        return [p.id, p.kasse, p.einsatz, p.ziel, p.status];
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
    if (name === "setzen") {
      if (!g || g.status !== "setzen" || sitz < 0) return fehler("aktion-nicht-erlaubt");
      var p = g.spieler[sitz];
      if (!p || p.status === "pleite" || p.einsatz > 0) return fehler("aktion-nicht-erlaubt");
      var ziel = String(d.ziel || "").toLowerCase();
      if (ZIELE.indexOf(ziel) < 0 || !Number.isInteger(d.betrag)) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:setzen", { ziel: ziel, betrag: d.betrag });
      return { ok: true, gesendet: true };
    }
    if (name === "geben") {
      if (!g || g.status !== "setzen" || !onlineHostIch() || !alleGesetzt(g)) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:geben", {});
      return { ok: true, gesendet: true };
    }
    if (name === "naechste") {
      if (!g || g.status !== "runde" || sitz < 0) return fehler("aktion-nicht-erlaubt");
      ereignis("baccara:naechste", {});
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
      runde: S.game.runde,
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
      spielerKarten: g ? (g.spielerKarten || []).slice() : [],
      spielerPunkte: g ? BaccaraRegeln.punkte(g.spielerKarten) : 0,
      bankKarten: g ? (g.bankKarten || []).slice() : [],
      bankPunkte: g ? BaccaraRegeln.punkte(g.bankKarten) : 0,
      belegt: belegtWert,
      ausgang: g ? (g.ausgang || "") : "",
      spieler: spieler,
      anzahl: spieler.length,
      note: g ? (g.note || "") : "",
      sieger: g ? (g.sieger || "") : "",
      ergebnisse: g ? kopie(g.ergebnisse || []) : [],
      verlauf: g ? kopie(g.verlauf || []) : [],
      historie: g ? kopie(g.historie || []) : [],
      beendet: status === "ende",
      stufe: S.online ? (g && g.botStufe ? g.botStufe : "") : (g && g.botStufe ? g.botStufe : S.stufe),
      botStufe: g && g.botStufe ? g.botStufe : (S.modus === "computer" ? S.stufe : ""),
      ziel: S.ziel,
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
      return onlineAktion("reset", {});
    }
    if (!S.game || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    if (S.game.status !== "ende") return fehler("spiel-laeuft");
    lokalStarten();
    return { ok: true, status: "setzen", tick: S.tick };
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
    if (g.status === "setzen") return "Einsatz";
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

  function zugSchluessel() {
    var g = S.game;
    if (!g || g.status === "invited") return "";
    function karten(liste) {
      var n = (liste || []).length;
      return n + "/" + (n ? liste[n - 1] : "-");
    }
    return "b" + (g.runde || 0) + ":" + g.status + ":" +
      karten(g.spielerKarten) + ":" + karten(g.bankKarten) + ":" +
      (g.spieler || []).map(function (p) { return p.kasse + "," + p.einsatz + "," + (p.ziel || ""); }).join(";");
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

    if (!g || g.status === "invited") {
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

    $("spiel").hidden = false;
    $("lobby").hidden = true;
    $("statusLeiste").hidden = false;
    $("tischbereich").hidden = false;
    renderTisch();
    var abrechnung = g.status === "runde" || g.status === "ende";
    $("wertung").hidden = !abrechnung;
    $("pauseKnopf").hidden = abrechnung;
    if (abrechnung) renderWertung();
    else {
      $("fehlerWertung").textContent = "";
    }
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
    (g.spieler || []).forEach(function (p) {
      var zeile = document.createElement("div");
      zeile.className = "lobbyZeile";
      var links = document.createElement("span");
      links.textContent = p.name + (p.id === g.hostId ? " · Gastgeber" : "");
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
    } else if (onlineHostIch()) {
      var start = document.createElement("button");
      start.type = "button";
      start.className = "haupt";
      start.textContent = "Runde starten";
      start.disabled = g.spieler.length < 2;
      start.addEventListener("click", function () { tu("start-online"); });
      knoepfe.appendChild(start);
    }
  }

  function karteHtml(karte) {
    if (karte == null) return '<span class="karte leer">·</span>';
    var rot = BaccaraRegeln.rot(karte);
    var r = BaccaraRegeln.rangText(karte);
    var f = BaccaraRegeln.farben[BaccaraRegeln.farbe(karte)];
    return '<span class="karte' + (rot ? " rot" : "") + '" data-karte="' + karte + '" title="' + escapeHtml(r + f + " · Wert " + BaccaraRegeln.wert(karte)) + '">' +
      '<span class="ecke">' + r + "<small>" + f + "</small></span>" +
      '<span class="mitte">' + f + "</span>" +
      '<span class="ecke unten">' + r + "<small>" + f + "</small></span></span>";
  }

  function kartenHtml(karten, leerAnzahl) {
    var teile = (karten || []).map(function (k) { return karteHtml(k); });
    if (!teile.length) {
      for (var i = 0; i < (leerAnzahl || 0); i++) teile.push(karteHtml(null));
    }
    return teile.join("");
  }

  function handInfoText(karten, seite) {
    if (!karten || !karten.length) return seite === "spieler" ? "Noch keine Karten – Einsatz wählen und Karten geben." : "Noch keine Karten.";
    var p = BaccaraRegeln.punkte(karten);
    return "\u00a0";
  }

  function renderTisch() {
    var g = S.game;
    if (!g) return;
    var spK = g.spielerKarten || [], bK = g.bankKarten || [];
    var spP = BaccaraRegeln.punkte(spK), bP = BaccaraRegeln.punkte(bK);

    $("rundeMarke").textContent = "Runde " + (g.runde || 0);
    $("phaseMarke").textContent = statusText(g);
    $("schuhMarke").textContent = PAKETE + " Decks";

    $("spielerPunkte").textContent = spK.length ? spP + " Punkte" : "";
    $("bankPunkte").textContent = bK.length ? bP + " Punkte" : "";
    $("spielerKarten").innerHTML = kartenHtml(spK, 2);
    $("bankKarten").innerHTML = kartenHtml(bK, 2);

    var infoSp = "", infoB = "";
    if (spK.length) {
      infoSp = "Werte: " + BaccaraRegeln.werteText(spK) + " = " + spP + " · " + spK.map(BaccaraRegeln.kartenName).join(" ");
      if (spP >= 8) infoSp += " · Naturel";
    } else infoSp = "Noch keine Karten – Einsatz wählen und Karten geben.";
    if (bK.length) {
      infoB = "Werte: " + BaccaraRegeln.werteText(bK) + " = " + bP + " · " + bK.map(BaccaraRegeln.kartenName).join(" ");
      if (bP >= 8) infoB += " · Naturel";
    } else infoB = "Noch keine Karten.";
    $("spielerInfo").textContent = infoSp;
    $("bankInfo").textContent = infoB;

    var sHand = $("spielerKarten").closest(".hand");
    var bHand = $("bankKarten").closest(".hand");
    if (sHand && bHand) {
      var fertig = g.status === "runde" || g.status === "ende";
      sHand.classList.toggle("gewinnt", fertig && !!g.ausgang && spK.length > 0 && spP > bP);
      bHand.classList.toggle("gewinnt", fertig && !!g.ausgang && bK.length > 0 && bP > spP);
    }

    renderSitze(g);
    renderBedien(g);
    renderVerlauf(g);
    $("note").textContent = g.note || "";
    $("note").classList.toggle("meldung", g.status === "runde" || g.status === "ende");
    $("fehlerSpiel").textContent = S.letzterFehler || "";
  }

  function renderSitze(g) {
    var html = (g.spieler || []).map(function (p, i) {
      var ich = S.online ? p.id === S.onlineId : p.id === "p0";
      var dran = g.status === "setzen" && setzbar(g, i) && !p.bot;
      var marken = [];
      if (p.bot) marken.push("Bot");
      if (p.einsatz > 0) marken.push(euro(p.einsatz) + " auf " + (ZIEL_TEXT[p.ziel] || "–"));
      else if (g.status === "setzen" && p.status === "pleite") marken.push("Kasse leer");
      if (p.status === "pleite") marken.push("Pleite");
      return '<div class="sitz' + (dran ? " aktiv" : "") + (ich ? " ich" : "") + (p.status === "pleite" ? " raus" : "") + '">' +
        '<span class="name">' + escapeHtml(p.name) + (ich ? " (du)" : "") + "</span>" +
        '<span class="zahl">Kasse ' + euro(p.kasse) + "</span>" +
        (marken.length ? '<span class="marke">' + escapeHtml(marken.join(" · ")) + "</span>" : "") +
        "</div>";
    }).join("");
    $("sitze").innerHTML = html;
  }

  function aktiverSitz(g) {
    if (S.online) return onlineSitz();
    if (S.modus === "computer") return 0;
    if (!setzbar(g, S.lokalSpieler)) {
      if (S.game && S.game === g && setzbar(g, S.lokalSpieler) === false && g.spieler[S.lokalSpieler] && g.spieler[S.lokalSpieler].einsatz > 0) {
        var n = naechsterSetzbarer(g, S.lokalSpieler);
        if (n >= 0) S.lokalSpieler = n;
      } else {
        var e = ersterSetzbarer(g);
        if (e >= 0) S.lokalSpieler = e;
      }
    }
    return S.lokalSpieler;
  }

  function renderBedien(g) {
    var setzPhase = g.status === "setzen";
    var einsatzZeile = $("einsatzZeile");
    var chips = $("chips");
    var zug = $("zugAktionen");
    chips.innerHTML = "";
    zug.innerHTML = "";
    einsatzZeile.hidden = !setzPhase;

    var sitz = setzPhase ? aktiverSitz(g) : -1;
    var ichDarf = S.online ? (sitz >= 0) : true;
    var p = (sitz >= 0 && g.spieler[sitz]) ? g.spieler[sitz] : null;
    var darfSetzen = !!(setzPhase && p && ichDarf && setzbar(g, sitz) && !S.pausiert);

    var kopf = $("setzKopf");
    kopf.innerHTML = "";
    if (setzPhase && !S.online && S.modus === "lokal") {
      var lab = document.createElement("label");
      lab.appendChild(document.createTextNode("Setzen für "));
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
      kopf.appendChild(document.createTextNode(" · Wette auf"));
    } else if (setzPhase) {
      kopf.textContent = S.online && sitz < 0 ? "Zuschauer – du setzt nicht mit" : "Wette auf";
    }

    var ziele = $("ziele").querySelectorAll("button[data-ziel]");
    for (var z = 0; z < ziele.length; z++) {
      var zielAktiv = ziele[z].dataset.ziel === S.ziel;
      ziele[z].classList.toggle("aktiv", zielAktiv);
      ziele[z].setAttribute("aria-pressed", zielAktiv ? "true" : "false");
      ziele[z].disabled = !darfSetzen;
    }

    if (setzPhase && darfSetzen && p) {
      [10, 50, 100, 200, 500].forEach(function (wert) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "still";
        b.dataset.betrag = String(wert);
        b.textContent = euro(wert);
        b.disabled = S.pausiert || wert > p.kasse;
        b.addEventListener("click", function () {
          var daten = { ziel: S.ziel, betrag: wert };
          if (!S.online) daten.spieler = sitz;
          tu("setzen", daten);
        });
        chips.appendChild(b);
      });
      var alles = document.createElement("button");
      alles.type = "button";
      alles.className = "banco";
      var rest = Math.floor(p.kasse / SCHRITT) * SCHRITT;
      alles.textContent = "Alles " + euro(rest);
      alles.disabled = S.pausiert || rest < SCHRITT;
      alles.addEventListener("click", function () {
        var daten = { ziel: S.ziel, betrag: rest };
        if (!S.online) daten.spieler = sitz;
        tu("setzen", daten);
      });
      chips.appendChild(alles);
    } else if (setzPhase && p && p.einsatz > 0) {
      var gesetzt = document.createElement("span");
      gesetzt.className = "note";
      gesetzt.textContent = "Einsatz gesetzt: " + euro(p.einsatz) + " auf " + (ZIEL_TEXT[p.ziel] || "–") + ".";
      chips.appendChild(gesetzt);
    }

    if (setzPhase) {
      var ichDarfGeben = S.online ? onlineHostIch() : true;
      var bereit = alleGesetzt(g);
      if (ichDarfGeben && bereit) {
        var gebenKnopf = document.createElement("button");
        gebenKnopf.type = "button";
        gebenKnopf.id = "gebenKnopf";
        gebenKnopf.className = "haupt";
        gebenKnopf.textContent = "Karten geben";
        gebenKnopf.disabled = S.pausiert;
        gebenKnopf.addEventListener("click", function () { tu("geben"); });
        zug.appendChild(gebenKnopf);
      } else if (S.online && sitz >= 0 && bereit && !onlineHostIch()) {
        var warten = document.createElement("span");
        warten.className = "setzKopf";
        warten.textContent = "Alle Einsätze liegen – der Gastgeber gibt die Karten.";
        zug.appendChild(warten);
      } else if (!S.online && p && p.bot && p.einsatz <= 0) {
        var botWartet = document.createElement("span");
        botWartet.className = "setzKopf";
        botWartet.textContent = p.name + " setzt noch …";
        zug.appendChild(botWartet);
      } else if (!S.online && S.modus === "lokal" && !bereit) {
        var weiter = document.createElement("span");
        weiter.className = "setzKopf";
        weiter.textContent = "Alle Mitspieler setzen – danach erscheint „Karten geben“.";
        zug.appendChild(weiter);
      }
    }
  }

  function renderVerlauf(g) {
    $("verlaufTitel").textContent = g.runde ? "Runde " + g.runde : "";
    var liste = $("verlaufListe");
    var verlauf = g.verlauf || [];
    liste.innerHTML = verlauf.map(function (z) {
      return "<li>" + escapeHtml(z) + "</li>";
    }).join("");
    liste.scrollTop = liste.scrollHeight;

    var hist = g.historie || [];
    var box = $("historieBox");
    if (!hist.length) {
      box.hidden = true;
    } else {
      box.hidden = false;
      $("historieListe").innerHTML = hist.slice(-10).map(function (h) {
        var klasse = h.ausgang === "spieler" ? "siegS" : (h.ausgang === "bank" ? "siegB" : "siegU");
        return '<span class="historieChip ' + klasse + '" title="Runde ' + h.runde + '">R' + h.runde +
          ' <b>' + h.spielerPunkte + ":" + h.bankPunkte + "</b> " +
          escapeHtml(h.ausgang === "spieler" ? "Spieler" : (h.ausgang === "bank" ? "Bank" : "Unentschieden")) + "</span>";
      }).join("");
    }
  }

  function renderWertung() {
    var g = S.game;
    var ende = g.status === "ende";
    $("wertungTitel").textContent = ende ? "Spiel beendet – Runde " + (g.runde || 0) : "Abrechnung – Runde " + (g.runde || 0);
    var spK = g.spielerKarten || [], bK = g.bankKarten || [];
    var spP = BaccaraRegeln.punkte(spK), bP = BaccaraRegeln.punkte(bK);
    $("wertungSummary").innerHTML =
      "<b>Spieler:</b> " + escapeHtml(spK.map(BaccaraRegeln.kartenName).join(" ")) + " = " + spP + " Punkte" +
      " &nbsp;·&nbsp; <b>Bank:</b> " + escapeHtml(bK.map(BaccaraRegeln.kartenName).join(" ")) + " = " + bP + " Punkte" +
      " &nbsp;·&nbsp; <b>Ergebnis:</b> " +
      (g.ausgang === "spieler" ? "Spieler gewinnt" : (g.ausgang === "bank" ? "Bank gewinnt" : (g.ausgang === "unentschieden" ? "Unentschieden" : "–")));

    var zeilen = (g.ergebnisse || []).map(function (e) {
      var ziel = ZIEL_TEXT[e.ziel] || e.ziel || "";
      var ausgang;
      if (e.ausgang === "gewonnen") {
        if (e.ziel === "bank") ausgang = "Bank gewinnt 1:1 − 5 % Provision (" + euro(e.provision || 0) + ")";
        else if (e.ziel === "unentschieden") ausgang = "Unentschieden gewinnt 8:1";
        else ausgang = "Spieler gewinnt 1:1";
      } else if (e.ausgang === "gleichstand") ausgang = "Einsatz zurück (Gleichstand)";
      else ausgang = "verloren";
      var klasse = e.netto > 0 ? "plus" : (e.netto < 0 ? "minus" : "");
      var netto = e.netto === 0 ? "± 0,00 €" : (e.netto > 0 ? "+" : "") + euro(e.netto);
      return '<div class="ergebnis"><div class="kopf"><span class="name">' + escapeHtml(e.name) +
        ' <span class="ausgang">' + escapeHtml(ziel + " · " + euro(e.einsatz) + " · " + ausgang) + "</span></span>" +
        '<span class="wert ' + klasse + '">' + netto + "</span></div></div>";
    }).join("");
    if (!zeilen) zeilen = '<div class="note">Keine Einsätze in dieser Runde.</div>';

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
    $("weiterKnopf").disabled = S.pausiert;
    $("neuKnopf").hidden = !ende || !dabei;
    $("neuKnopf").disabled = S.pausiert;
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
    var text =
      "<p><b>Ziel:</b> Mit zwei – höchstens drei – Karten näher an neun Punkte kommen als die Bank. Gesetzt wird vor der Kartenausgabe auf <b>Spieler</b>, <b>Bank</b> oder <b>Unentschieden</b>.</p>" +
      "<ol>" +
      "<li><b>Kartenwerte:</b> Ass zählt 1, die Karten 2 bis 9 ihre Zahl, Zehn, Bube, Dame und König zählen 0. Von der Summe zählt nur die Einerstelle: 7 + 5 = 12 ergibt 2 Punkte, 6 + 4 = 10 ergibt 0 – das ist der „Baccara“.</li>" +
      "<li><b>Geben:</b> Der Spieler erhält die erste Karte, die Bank die zweite, der Spieler die dritte, die Bank die vierte – offen auf den Tisch.</li>" +
      "<li><b>Spieler:</b> Mit 0 bis 5 Punkten zieht der Spieler automatisch eine dritte Karte, mit 6 und 7 bleibt er stehen, mit 8 oder 9 („Naturel“) wird keine dritte Karte mehr gezogen.</li>" +
      "<li><b>Bank:</b> Mit 8 oder 9 ebenfalls Naturel. Steht der Spieler, zieht die Bank bis 5 und bleibt bei 6 und 7 stehen. Hat der Spieler gezogen, gilt das feste Tableau nach dem Wert der dritten Spielerkarte: 0–2 immer ziehen, 3 außer bei 8, 4 bei 2–7, 5 bei 4–7, 6 bei 6–7, 7 nie.</li>" +
      "<li><b>Auszahlung:</b> Spieler gewinnt 1:1. Bank gewinnt 1:1 abzüglich 5 % Provision auf den Gewinn (auf ganze Cent abgerundet). Unentschieden zahlt 8:1. Bei Gleichstand gehen Spieler- und Bank-Einsätze zurück, Unentschieden-Wetten verlieren.</li>" +
      "<li><b>Ablauf:</b> Nach dem Geben laufen die Züge sichtbar Schritt für Schritt. Das Ergebnis erscheint erst nach der letzten Karte; der Spielverlauf und die letzten Runden bleiben am Tisch sichtbar.</li>" +
      "<li><b>Kasse:</b> Jeder startet mit 10,00 €. Kleinste Einheit sind 10 Cent. Wer unter 10 Cent fällt, setzt aus; bleibt weniger als zwei Spielern Geld, endet die Partie.</li>" +
      "</ol>";
    var knoepfe = [
      { text: "Weiterspielen", haupt: true, klick: dialogSchliessen },
      { text: "Zur Sammlung", klick: function () { if (window.tgZurueck) window.tgZurueck(); } }
    ];
    dialogZeigen("Baccara – Punto Banco", text, knoepfe);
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
    $("weiterKnopf").addEventListener("click", function () { tu("naechste"); });
    $("neuKnopf").addEventListener("click", function () { tu("neu"); });

    var ziele = $("ziele").querySelectorAll("button[data-ziel]");
    for (var i = 0; i < ziele.length; i++) {
      ziele[i].addEventListener("click", function (e) {
        var z = e.currentTarget.dataset.ziel;
        if (ZIELE.indexOf(z) < 0) return;
        S.ziel = z;
        render();
      });
    }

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
        var ziel = wert === "maedchen" ? "maedchen" : (wert === "buben" ? "buben" : "normal");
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
