/* ===========================================================================
   ARSCHLOCH – Spielsteuerung (Schnittstelle 2.0.0)

   Regeln: 3–9 Plätze, 3–4 Spieler mit einem Blatt, ab 5 mit zwei Blättern.
   Gleiche Kartenwerte werden zusammen gelegt; auf einen Stich muss genau die
   gleiche Anzahl mit höherem Wert gelegt werden, sonst wird gepasst. Wer leer
   ist, bekommt einen Rang. Nach der Runde tauschen Präsident und Arschloch
   (bei 3 Spielern eine Karte, sonst zwei), Vizepräsident und Vize-Arschloch
   eine Karte.

   Das Spiel kennt weder Raum noch Server. Online kommt der Stand über
   aktion("stand", { spiel, hinweis }) herein; eigene Absichten gehen als
   Ereignisse arschloch:spielen/passen/next/create/beitreten/bereit/start
   hinaus. Lokal rechnet das Spiel Regeln und Bots selbst.

   Öffentlich: window.Arschloch (eingefroren)
   Aktionen: start, pause, weiter, neu, karte {index}, spielen {karten},
             passen, stil {stil}, regeln, stand {spiel,hinweis},
             eröffnen/eroeffnen, beitreten, bereit, start-online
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
  var MIN = 3, MAX = 9;
  var STUFEN = ["leicht", "mittel", "schwer"];
  var STILE = ["normal", "maedchen", "buben"];
  var MODI = ["computer", "lokal"];
  var VALUES = [["2", 2], ["3", 3], ["4", 4], ["5", 5], ["6", 6], ["7", 7],
    ["8", 8], ["9", 9], ["10", 10], ["B", 11], ["D", 12], ["K", 13], ["A", 14]];
  var SUITS = [{ s: "♣", c: "black" }, { s: "♠", c: "black" },
    { s: "♥", c: "red" }, { s: "♦", c: "red" }];

  var $ = function (id) { return document.getElementById(id); };
  var bereit = false;
  var apiWarten = [];

  var S = {
    modus: "computer",            // computer | lokal | online
    stufe: "mittel",
    anzahl: 4,
    namen: ["Du"],
    stil: "normal",
    stilWahl: true,
    sp: null,                     // lokaler Stand
    online: false,
    onlineId: "",
    onlineName: "",
    marke: "",
    game: null,
    onlineRunde: 0,
    onlineEndeRunde: -1,
    onlineStand: -1,
    onlineSig: "",
    onlineScore: -1,
    startbildschirm: true,
    pausiert: false,
    tick: 0,
    endeGemeldet: false,
    wahl: [],
    handOffen: true,
    botUhr: null,
    letzterFehler: ""
  };

  /* ------------------------------------------------------------- Helfer -- */
  function fehler(code, extra) {
    var o = { ok: false, fehler: code };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
      }
    }
    return o;
  }
  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  function ereignis(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    } catch (e) { /* sehr alte Browser */ }
  }
  function hat(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function istObjekt(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function stilText(stil) {
    return stil === "maedchen" ? "Mädchen" : stil === "buben" ? "Buben" : "Klassisch";
  }
  function stilLaden() {
    var eigen = "";
    try { eigen = localStorage.getItem("arschloch-stil") || ""; } catch (e) { /* privat */ }
    if (STILE.indexOf(eigen) >= 0) return eigen;
    if (window.TGStil && typeof window.TGStil.lokal === "function") {
      var tg = window.TGStil.lokal({ klassisch: "normal", maedchen: "maedchen", buben: "buben" });
      if (STILE.indexOf(tg) >= 0) return tg;
    }
    return "normal";
  }
  function stilSetzen(stil, merken) {
    S.stil = STILE.indexOf(stil) >= 0 ? stil : "normal";
    document.documentElement.dataset.stil = S.stil;
    try { document.documentElement.style.colorScheme = S.stil === "buben" ? "dark" : "light"; } catch (e) { /* alt */ }
    if (merken) {
      try { localStorage.setItem("arschloch-stil", S.stil); } catch (e) { /* privat */ }
    }
    stilKnoepfeBauen();
  }
  function namenLesen() {
    var felder = document.querySelectorAll("#nameFelder input");
    for (var i = 0; i < felder.length; i++) {
      S.namen[i] = String(felder[i].value || "").trim();
    }
  }
  function namensListe(anzahl) {
    var liste = [];
    for (var i = 0; i < anzahl; i++) {
      var name = String(S.namen[i] || "").trim();
      liste.push(name || (i === 0 ? "Du" : "Spieler " + (i + 1)));
    }
    return liste;
  }

  /* ------------------------------------------------------------ Auswahl -- */
  function modiBauen() {
    var box = $("modi");
    box.innerHTML = "";
    [["computer", "Gegen Computer", "Du + zwei Bots", "C"],
      ["lokal", "Am Gerät", "3–9 Menschen", "2"]].forEach(function (m) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "modus" + (S.modus === m[0] ? " aktiv" : "");
      b.dataset.modus = m[0];
      b.setAttribute("aria-pressed", S.modus === m[0] ? "true" : "false");
      b.innerHTML = '<span class="symbol" aria-hidden="true">' + m[3] + "</span>" +
        "<span><b>" + m[1] + "</b><small>" + m[2] + "</small></span>";
      b.addEventListener("click", function () {
        namenLesen();
        S.modus = m[0];
        modiBauen();
        optionenAktualisieren();
        namenBauen();
      });
      box.appendChild(b);
    });
  }

  function stufenBauen() {
    var box = $("stufen");
    box.innerHTML = "";
    STUFEN.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pille" + (S.stufe === st ? " aktiv" : "");
      b.textContent = st.charAt(0).toUpperCase() + st.slice(1);
      b.setAttribute("aria-pressed", S.stufe === st ? "true" : "false");
      b.addEventListener("click", function () {
        S.stufe = st;
        stufenBauen();
        optionenAktualisieren();
      });
      box.appendChild(b);
    });
  }

  function anzahlenBauen() {
    var box = $("anzahlen");
    box.innerHTML = "";
    for (var n = MIN; n <= MAX; n++) {
      (function (zahl) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "pille" + (S.anzahl === zahl ? " aktiv" : "");
        b.textContent = String(zahl);
        b.setAttribute("aria-pressed", S.anzahl === zahl ? "true" : "false");
        b.addEventListener("click", function () {
          namenLesen();
          S.anzahl = zahl;
          anzahlenBauen();
          optionenAktualisieren();
          namenBauen();
        });
        box.appendChild(b);
      })(n);
    }
  }

  function stilKnoepfeBauen() {
    var box = $("stilKnoepfe");
    if (!box) return;
    box.innerHTML = "";
    STILE.forEach(function (st) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "stil" + (S.stil === st ? " aktiv" : "");
      b.dataset.stil = st;
      b.setAttribute("aria-pressed", S.stil === st ? "true" : "false");
      b.innerHTML = "<i aria-hidden=\"true\"></i>" + stilText(st);
      b.addEventListener("click", function () {
        S.stilWahl = true;
        stilSetzen(st, true);
        optionenAktualisieren();
      });
      box.appendChild(b);
    });
  }

  function namenBauen() {
    var box = $("nameFelder");
    if (!box) return;
    box.innerHTML = "";
    var anzahl = S.modus === "computer" ? 1 : S.anzahl;
    for (var i = 0; i < anzahl; i++) {
      var label = document.createElement("label");
      label.className = "nameFeld";
      label.textContent = S.modus === "computer" ? "Dein Name" : "Spieler " + (i + 1);
      var input = document.createElement("input");
      input.type = "text";
      input.maxLength = 18;
      input.value = S.namen[i] || (i === 0 ? "Du" : "Spieler " + (i + 1));
      input.addEventListener("input", function (index, feld) {
        return function () { S.namen[index] = feld.value; };
      }(i, input));
      label.appendChild(input);
      box.appendChild(label);
    }
  }

  function optionenAktualisieren() {
    $("stufenBlock").hidden = S.modus !== "computer";
    $("anzahlBlock").hidden = S.modus !== "lokal";
    $("stilBlock").hidden = !S.stilWahl;
    $("startKnopf").textContent = S.modus === "computer" ? "Gegen Computer spielen" : "Am Gerät spielen";
    $("menueHinweis").textContent = S.modus === "computer"
      ? "Du spielst mit zwei Bots. Die Stufe ändert nur, wie aufmerksam sie ihre Karten auswählen."
      : "Alle " + S.anzahl + " Spieler sehen nacheinander ihre Karten. Das Gerät wird nach jedem Zug weitergegeben.";
  }

  function zeigeMenue() {
    $("menue").hidden = false;
    $("spiel").hidden = true;
    $("marke").hidden = true;
    $("pauseKnopf").hidden = true;
    $("menueKnopf").hidden = true;
    $("lage").textContent = "Bereit";
    $("lage").className = "lage";
  }
  function zeigeSpiel() {
    $("menue").hidden = true;
    $("spiel").hidden = false;
    $("marke").hidden = false;
    $("menueKnopf").hidden = !S.online;
    $("pauseKnopf").hidden = true;
  }

  /* ------------------------------------------------------------- Karten -- */
  function mischen(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function neuesBlatt(anzahl) {
    var deck = [];
    var packs = anzahl >= 5 ? 2 : 1;
    for (var p = 0; p < packs; p++) {
      for (var v = 0; v < VALUES.length; v++) {
        for (var s = 0; s < SUITS.length; s++) {
          deck.push({ v: VALUES[v][0], r: VALUES[v][1], s: SUITS[s].s, c: SUITS[s].c });
        }
      }
    }
    return mischen(deck);
  }
  function handSortieren(p) {
    p.hand.sort(function (a, b) {
      return a.r - b.r || SUITS.map(function (x) { return x.s; }).indexOf(a.s) -
        SUITS.map(function (x) { return x.s; }).indexOf(b.s);
    });
  }
  function wertKarte(c) {
    return { v: c.v !== undefined ? c.v : c.value, r: c.r !== undefined ? c.r : c.rank,
      s: c.s !== undefined ? c.s : c.suit, c: c.c || ((c.suit === "♥" || c.suit === "♦") ? "red" : "") };
  }
  function karteElement(card, extra) {
    var c = wertKarte(card || {});
    var el = document.createElement("div");
    el.className = "karte " + (c.c === "red" || c.s === "♥" || c.s === "♦" ? "rot" : "") +
      (extra ? " " + extra : "");
    var rang = document.createElement("span");
    rang.className = "rang";
    rang.textContent = c.v;
    var mitte = document.createElement("span");
    mitte.className = "mitte";
    mitte.textContent = c.s;
    var farbe = document.createElement("span");
    farbe.className = "farbe";
    farbe.textContent = c.s;
    el.append(rang, mitte, farbe);
    return el;
  }

  /* ------------------------------------------------------------- Regeln -- */
  function aktuelleSpieler() { return S.sp ? S.sp.players : []; }
  function aktuellerSpieler() {
    return S.sp && S.sp.players[S.sp.current] ? S.sp.players[S.sp.current] : null;
  }
  function anzahlAktiv() {
    return S.sp ? S.sp.players.filter(function (p) { return p.active; }).length : 0;
  }
  function naechsterAktiver(ab) {
    var n = S.sp.players.length;
    for (var step = 1; step <= n; step++) {
      var i = (ab + step) % n;
      if (S.sp.players[i].active && !S.sp.players[i].passed) return i;
    }
    return -1;
  }
  function naechsterOffener(ab) {
    var n = S.sp.players.length;
    for (var step = 1; step <= n; step++) {
      var i = (ab + step) % n;
      if (S.sp.players[i].active) return i;
    }
    return -1;
  }
  function spielbareIndizes(p) {
    var out = [];
    if (!S.sp || S.sp.status !== "playing" || !p || p !== aktuellerSpieler() || !p.active) return out;
    if (!S.sp.trick) {
      for (var i = 0; i < p.hand.length; i++) out.push(i);
      return out;
    }
    var need = S.sp.trick.cards.length;
    var gruppen = {};
    for (var k = 0; k < p.hand.length; k++) {
      var r = p.hand[k].r;
      if (!gruppen[r]) gruppen[r] = [];
      gruppen[r].push(k);
    }
    Object.keys(gruppen).forEach(function (r) {
      if (Number(r) > S.sp.trick.rank && gruppen[r].length >= need) {
        out = out.concat(gruppen[r]);
      }
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  function auswahlGueltig() {
    if (!S.sp || !S.wahl.length) return false;
    var p = aktuellerSpieler();
    if (!p) return false;
    var karten = S.wahl.map(function (i) { return p.hand[i]; });
    if (karten.some(function (k) { return !k; })) return false;
    if (!karten.every(function (k) { return k.r === karten[0].r; })) return false;
    if (S.sp.trick) {
      return karten.length === S.sp.trick.cards.length && karten[0].r > S.sp.trick.rank;
    }
    return karten.length <= 4;
  }
  function darflokalSpielen() {
    if (!S.sp || S.sp.status !== "playing" || S.pausiert || S.startbildschirm) return false;
    var p = aktuellerSpieler();
    if (!p || p.bot) return false;
    if (S.modus === "lokal" && !S.handOffen) return false;
    return true;
  }
  function darfbotsSpielen() {
    if (!S.sp || S.sp.status !== "playing" || S.pausiert || S.startbildschirm) return false;
    var p = aktuellerSpieler();
    return !!(p && p.bot);
  }

  function raengeZaehlen() {
    return S.sp.players.filter(function (p) { return p.rank > 0; }).length;
  }
  function rangName(rang, n) {
    if (rang === 1) return "Präsident";
    if (rang === 2) return "Vizepräsident";
    if (rang === n) return "Arschloch";
    if (rang === n - 1) return "Vize-Arschloch";
    return "Bürger";
  }

  function kartenTauschen(hoch, tief, anzahl) {
    var a = S.sp.players[hoch], b = S.sp.players[tief];
    for (var k = 0; k < anzahl; k++) {
      handSortieren(a); handSortieren(b);
      if (!a.hand.length || !b.hand.length) break;
      var niedrig = a.hand.shift();
      var hochKarte = b.hand.pop();
      a.hand.push(hochKarte);
      b.hand.push(niedrig);
    }
    handSortieren(a); handSortieren(b);
  }
  function kartenTauschenRunde(alteRaenge) {
    var n = S.sp.players.length;
    if (alteRaenge.length !== n) return;
    var finden = function (rang) { return alteRaenge.indexOf(rang); };
    var president = finden(1), arsch = finden(n);
    if (president >= 0 && arsch >= 0) {
      kartenTauschen(president, arsch, n === 3 ? 1 : 2);
    }
    if (n >= 4) {
      var vize = finden(2), vizeArsch = finden(n - 1);
      if (vize >= 0 && vizeArsch >= 0) kartenTauschen(vize, vizeArsch, 1);
    }
  }

  function geben() {
    var sp = S.sp;
    var alteRaenge = sp.players.map(function (p) { return p.rank; });
    var deck = neuesBlatt(sp.players.length);
    sp.players.forEach(function (p) {
      p.hand = [];
      p.active = true;
      p.passed = false;
      p.rank = 0;
    });
    var i = 0;
    while (deck.length) {
      sp.players[i % sp.players.length].hand.push(deck.pop());
      i++;
    }
    sp.players.forEach(handSortieren);
    sp.trick = null;
    sp.result = [];
    sp.winner = -1;
    if (sp.round > 1) kartenTauschenRunde(alteRaenge);

    var start = alteRaenge.indexOf(sp.players.length);
    sp.current = start >= 0 ? start : Math.floor(Math.random() * sp.players.length);
    sp.players.forEach(function (p) { p.rank = 0; p.passed = false; });
    if (!sp.players[sp.current].active) {
      var offen = naechsterOffener(sp.current);
      if (offen >= 0) sp.current = offen;
    }
    sp.status = "playing";
    sp.note = sp.players[sp.current].name + " eröffnet die Runde.";
    S.handOffen = S.modus !== "lokal";
    S.wahl = [];
    S.endeGemeldet = false;
    planBot(650);
  }

  function naechsteRunde() {
    if (!S.sp || S.sp.status !== "between") return false;
    S.sp.round++;
    S.sp.status = "playing";
    geben();
    render();
    return true;
  }

  function rundeBeenden() {
    var sp = S.sp;
    if (!sp) return;
    var naechsterRang = raengeZaehlen() + 1;
    sp.players.forEach(function (p) {
      if (!p.rank) p.rank = naechsterRang++;
      p.active = false;
      p.passed = false;
    });
    sp.trick = null;
    sp.status = "between";
    sp.result = [];
    var sortiert = sp.players.slice().sort(function (a, b) { return a.rank - b.rank; });
    sortiert.forEach(function (p) {
      sp.result.push(p.rank + ". " + rangName(p.rank, sp.players.length) + " – " + p.name);
    });
    sp.winner = sortiert.length ? sortiert[0].name : "";
    var letzter = sortiert.length ? sortiert[sortiert.length - 1].name : "";
    sp.note = sortiert.length
      ? (letzter === "Du"
        ? "Du bist Arschloch und gibst in der nächsten Runde die besten Karten ab."
        : letzter + " ist Arschloch und gibt in der nächsten Runde die besten Karten ab.")
      : "Die Runde ist zu Ende.";
    S.handOffen = false;
    S.wahl = [];
    endeMelden();
  }

  function stichBeenden() {
    var sp = S.sp;
    if (!sp || !sp.trick) return;
    var gewinner = sp.trick.player;
    sp.trick = null;
    sp.players.forEach(function (p) { if (p.active) p.passed = false; });
    if (gewinner >= 0 && sp.players[gewinner].active) {
      sp.current = gewinner;
      sp.note = sp.players[gewinner].name + " gewinnt den Stich und eröffnet neu.";
      return;
    }
    var naechster = naechsterAktiver(gewinner);
    if (naechster < 0) {
      rundeBeenden();
      return;
    }
    sp.current = naechster;
    if (gewinner >= 0 && sp.players[gewinner]) {
      sp.note = sp.players[gewinner].name + " ist raus – " + sp.players[naechster].name + " eröffnet.";
    }
  }
  function stichPruefen() {
    if (!S.sp || !S.sp.trick) return;
    var offen = S.sp.players.some(function (p, i) {
      return p.active && !p.passed && i !== S.sp.trick.player;
    });
    if (!offen) stichBeenden();
  }
  function weiterNach(sitz) {
    if (!S.sp) return;
    if (anzahlAktiv() === 1) {
      rundeBeenden();
      return;
    }
    var naechster = naechsterAktiver(sitz);
    if (naechster < 0) {
      stichBeenden();
      return;
    }
    S.sp.current = naechster;
    stichPruefen();
  }
  function nachLokalAktion(vorherSitz) {
    if (!S.sp) return;
    S.wahl = [];
    S.handOffen = S.modus !== "lokal" ? true : false;
    render();
    if (S.sp.status === "playing" && aktuellerSpieler() && aktuellerSpieler().bot) {
      planBot(650);
    } else {
      clearTimeout(S.botUhr);
      S.botUhr = null;
    }
  }

  function lokalSpielen(indizes, vonBot) {
    if (!S.sp || S.sp.status !== "playing") return false;
    if (vonBot ? !darfbotsSpielen() : !darflokalSpielen()) return false;
    if (!Array.isArray(indizes) || !indizes.length) return false;
    var p = aktuellerSpieler();
    var einmalig = {};
    var karten = [];
    for (var i = 0; i < indizes.length; i++) {
      var index = indizes[i];
      if (!Number.isInteger(index) || index < 0 || index >= p.hand.length || einmalig[index]) return false;
      einmalig[index] = true;
      karten.push(p.hand[index]);
    }
    var rang = karten[0].r;
    if (!karten.every(function (k) { return k.r === rang; })) return false;
    if (S.sp.trick) {
      if (karten.length !== S.sp.trick.cards.length || rang <= S.sp.trick.rank) return false;
    } else if (karten.length > 4) {
      return false;
    }
    karten.sort(function (a, b) { return a.r - b.r; });
    var absteigend = indizes.slice().sort(function (a, b) { return b - a; });
    absteigend.forEach(function (index) { p.hand.splice(index, 1); });
    S.sp.trick = { cards: karten, rank: rang, player: S.sp.current };
    p.passed = true;
    S.tick++;
    S.sp.note = p.name + " legt " + karten.length + "× " + karten[0].v + ".";
    if (p.hand.length === 0) {
      p.active = false;
      p.rank = raengeZaehlen() + 1;
      S.sp.note = p.name + " ist fertig und wird " + rangName(p.rank, S.sp.players.length) + ".";
    }
    S.wahl = [];
    if (anzahlAktiv() === 1) {
      rundeBeenden();
    } else {
      weiterNach(S.sp.current);
    }
    nachLokalAktion(S.sp.current);
    return true;
  }

  function lokalPassen(vonBot) {
    if (!S.sp || S.sp.status !== "playing") return false;
    if (vonBot ? !darfbotsSpielen() : !darflokalSpielen()) return false;
    if (!S.sp.trick) {
      S.letzterFehler = "Beim Eröffnen kannst du nicht passen.";
      render();
      return false;
    }
    var p = aktuellerSpieler();
    p.passed = true;
    S.tick++;
    S.sp.note = p.name + " passt.";
    weiterNach(S.sp.current);
    nachLokalAktion(S.sp.current);
    return true;
  }

  /* --------------------------------------------------------------- Bots -- */
  function botWahl() {
    var p = aktuellerSpieler();
    if (!p || !p.bot || !S.sp || S.sp.status !== "playing") return null;
    var erlaubt = spielbareIndizes(p);
    if (!erlaubt.length) return null;
    var gruppen = {};
    erlaubt.forEach(function (index) {
      var r = p.hand[index].r;
      if (!gruppen[r]) gruppen[r] = [];
      gruppen[r].push(index);
    });
    var raenge = Object.keys(gruppen).map(Number).sort(function (a, b) { return a - b; });
    var need = S.sp.trick ? S.sp.trick.cards.length : 0;
    if (need > 0) {
      raenge.forEach(function (r) {
        if (gruppen[r].length > need) gruppen[r] = gruppen[r].slice(0, need);
      });
    }
    if (S.stufe === "leicht") {
      if (need > 0 && Math.random() < 0.45) return null;
      var zufall = raenge[Math.floor(Math.random() * raenge.length)];
      return gruppen[zufall].slice();
    }
    var wahl = raenge[0];
    if (need === 0) {
      if (S.stufe === "schwer") {
        for (var i = 0; i < raenge.length; i++) {
          if (raenge[i] > raenge[0] + 2) break;
          if (gruppen[raenge[i]].length > gruppen[wahl].length) wahl = raenge[i];
        }
      } else {
        return [gruppen[wahl][0]];
      }
      return gruppen[wahl].slice();
    }
    if (S.stufe === "schwer" && wahl >= 14 && need > 1 && p.hand.length > 2 * need) return null;
    return gruppen[wahl].slice();
  }
  function botSchritt() {
    if (!darfbotsSpielen()) return;
    var wahl = botWahl();
    if (!wahl || !wahl.length) {
      if (S.sp.trick) lokalPassen(true);
      else lokalSpielen([0], true);
      return;
    }
    lokalSpielen(wahl, true);
  }
  function planBot(ms) {
    clearTimeout(S.botUhr);
    S.botUhr = null;
    if (!S.sp || S.online || S.pausiert || S.startbildschirm) return;
    if (S.sp.status !== "playing") return;
    var p = aktuellerSpieler();
    if (!p || !p.bot) return;
    S.botUhr = setTimeout(function () {
      S.botUhr = null;
      botSchritt();
    }, ms || 650);
  }

  /* ------------------------------------------------------------- lokale -- */
  function namenFuerLokal() {
    if (S.modus === "computer") {
      var mensch = String(S.namen[0] || "").trim() || "Du";
      return [mensch].concat(botNamenZiehen(2, [mensch]));
    }
    var anzahl = Math.max(MIN, Math.min(MAX, S.anzahl));
    var liste = namensListe(anzahl);
    for (var i = 0; i < liste.length; i++) {
      if (!String(S.namen[i] || "").trim()) liste[i] = i === 0 ? "Du" : "Spieler " + (i + 1);
    }
    return liste;
  }
  function lokalStarten() {
    clearTimeout(S.botUhr);
    S.botUhr = null;
    var anzahl = S.modus === "computer" ? 3 : Math.max(MIN, Math.min(MAX, S.anzahl));
    var namen = namenFuerLokal();
    S.sp = {
      players: namen.map(function (name, i) {
        return { name: name, bot: S.modus === "computer" && i > 0, hand: [], active: true, passed: false, rank: 0 };
      }),
      round: 1, current: 0, trick: null, status: "playing", result: [], winner: -1, note: ""
    };
    S.startbildschirm = false;
    S.online = false;
    S.pausiert = false;
    S.tick = 0;
    S.endeGemeldet = false;
    S.wahl = [];
    S.handOffen = S.modus !== "lokal";
    S.letzterFehler = "";
    zeigeSpiel();
    geben();
    render();
  }
  function endeMelden() {
    if (!S.sp || S.sp.status !== "between" || S.endeGemeldet) return;
    S.endeGemeldet = true;
    var p = S.sp.players[0];
    var sieger = S.sp.players.filter(function (x) { return x.rank === 1; })[0] || null;
    var grund = S.modus === "computer" ? (sieger && !sieger.bot ? "gewonnen" : "verloren") : "gewonnen";
    ereignis("arschloch:ende", {
      grund: grund,
      punkte: p && p.rank ? Math.max(0, S.sp.players.length - p.rank + 1) : 0,
      rang: p ? p.rank : 0,
      runde: S.sp.round,
      tick: S.tick,
      gewinner: sieger ? sieger.name : "",
      spieler: S.sp.players.length
    });
  }

  /* ------------------------------------------------------------ Anzeige -- */
  function sitzName(p) { return p.name; }
  function renderSeatsLokal() {
    var box = $("seats");
    box.innerHTML = "";
    S.sp.players.forEach(function (p, i) {
      var d = document.createElement("div");
      d.className = "sitz" + (i === S.sp.current && S.sp.status === "playing" ? " aktiv" : "") +
        (i === 0 && !p.bot ? " ich" : "") + (!p.active ? " raus" : "");
      var n = document.createElement("span");
      n.className = "name";
      n.textContent = p.name;
      var z = document.createElement("span");
      z.className = "zahl";
      z.textContent = p.hand.length + " Karten";
      var r = document.createElement("span");
      r.className = "rang";
      r.textContent = p.rank ? p.rank + ". " + rangName(p.rank, S.sp.players.length) : (p.passed ? "passt" : "im Spiel");
      d.append(n, z, r);
      box.appendChild(d);
    });
  }
  function renderSeatsOnline() {
    var box = $("seats");
    box.innerHTML = "";
    var g = S.game;
    if (!g || !g.seats) return;
    g.seats.forEach(function (p, i) {
      var d = document.createElement("div");
      d.className = "sitz" + (i === g.current && g.phase === "playing" ? " aktiv" : "") +
        (p.id === S.onlineId ? " ich" : "") + (!p.active && g.phase === "playing" ? " raus" : "");
      var n = document.createElement("span");
      n.className = "name";
      n.textContent = p.name + (p.id === S.onlineId ? " (du)" : "");
      var z = document.createElement("span");
      z.className = "zahl";
      z.textContent = p.count + " Karten";
      var r = document.createElement("span");
      r.className = "rang";
      r.textContent = p.rank ? p.rank + ". " + rangName(p.rank, g.seats.length) : (p.passed ? "passt" : (p.ready ? "bereit" : "im Spiel"));
      d.append(n, z, r);
      box.appendChild(d);
    });
  }
  function renderTisch(karten, label) {
    var box = $("tableCards");
    box.innerHTML = "";
    if (!karten || !karten.length) {
      var l = document.createElement("div");
      l.className = "tischLeer";
      l.textContent = "Der Stich ist frei. Wer dran ist, darf eröffnen.";
      box.appendChild(l);
      return;
    }
    if (label) {
      var kopf = document.createElement("div");
      kopf.className = "tischLabel";
      kopf.textContent = label;
      box.appendChild(kopf);
    }
    karten.forEach(function (k) { box.appendChild(karteElement(k, "gespielt")); });
  }
  function renderRangListe(zeilen) {
    var box = $("rankList");
    box.innerHTML = "";
    (zeilen || []).forEach(function (text) {
      var d = document.createElement("div");
      d.className = "rangZeile";
      d.textContent = text;
      box.appendChild(d);
    });
  }
  function renderHandLokal() {
    var box = $("hand");
    box.innerHTML = "";
    var sp = S.sp;
    if (!sp) return;
    // Am Gerät zeigt die Hand dem Spieler, der gerade an der Reihe ist – erst
    // nach „Karten anzeigen“. Gegen Computer bleibt es immer die eigene Hand.
    var p = S.modus === "lokal" && S.handOffen ? aktuellerSpieler() : sp.players[0];
    if (!p) p = sp.players[0];
    var sichtbar = S.modus === "computer" || S.handOffen;
    var karten = sichtbar && p ? p.hand : [];
    if (!sichtbar) {
      var verdeckt = document.createElement("div");
      verdeckt.className = "handLeer";
      verdeckt.textContent = "Karten verdeckt – erst „Karten anzeigen“ drücken.";
      box.appendChild(verdeckt);
      $("handTitle").textContent = "Karten von " + (aktuellerSpieler() ? aktuellerSpieler().name : "–");
      $("handCount").textContent = "verdeckt";
      return;
    }
    var spielbar = new Set();
    if (darflokalSpielen() && aktuellerSpieler() === p) spielbar = new Set(spielbareIndizes(p));
    karten.forEach(function (k, i) {
      var extra = (spielbar.has(i) ? "spielbar" : "gesperrt") + (S.wahl.indexOf(i) >= 0 ? " gewaehlt" : "");
      var el = karteElement(k, extra);
      if (spielbar.has(i)) {
        el.title = "Karte auswählen";
        el.addEventListener("click", function () { karteUmschalten(i); });
      } else {
        el.title = S.letzterFehler || "Diese Karte passt gerade nicht.";
      }
      box.appendChild(el);
    });
    $("handCount").textContent = karten.length + " Karten";
    $("handTitle").textContent = S.modus === "computer" ? "Deine Karten" : "Karten von " + p.name;
  }
  function renderLokal() {
    var sp = S.sp;
    if (!sp) return;
    renderSeatsLokal();
    var p = aktuellerSpieler();
    $("rundeMarke").textContent = "Runde " + sp.round;
    $("deckMarke").textContent = sp.players.length >= 5 ? "2 Blätter" : "1 Blatt";
    $("lage").textContent = S.pausiert ? "Pause" : (sp.status === "playing" ? "Läuft" : "Runde vorbei");
    $("lage").className = "lage" + (sp.status === "playing" && !S.pausiert ? " lauft" : "");
    if (sp.status === "between") {
      $("zugMarke").textContent = "Runde beendet";
    } else if (S.pausiert) {
      $("zugMarke").textContent = "Pausiert";
    } else if (p) {
      $("zugMarke").textContent = S.modus === "lokal" ? p.name + " ist am Zug" : (p.bot ? p.name + " überlegt" : "Du bist am Zug");
    }
    if (sp.trick) {
      $("tableTitle").textContent = "Aktueller Stich";
      $("needInfo").textContent = sp.trick.cards.length + " Karten · Wert " + sp.trick.cards[0].v;
      renderTisch(sp.trick.cards, sp.players[sp.trick.player].name + " hat gelegt");
    } else {
      $("tableTitle").textContent = "Neuer Stich";
      $("needInfo").textContent = "";
      renderTisch([], "");
    }
    var hilfe = $("ruleHelp");
    hilfe.className = "regelHilfe";
    if (S.letzterFehler) {
      hilfe.textContent = S.letzterFehler;
      hilfe.className = "regelHilfe fehler";
    } else if (sp.status === "between") {
      hilfe.textContent = sp.note;
    } else if (S.pausiert) {
      hilfe.textContent = "Das Spiel ist angehalten. Mit „Weiterspielen“ geht es weiter.";
    } else if (p && p.bot) {
      hilfe.textContent = p.name + " überlegt …";
    } else if (sp.trick) {
      hilfe.textContent = "Lege genau " + sp.trick.cards.length + " Karte(n) mit höherem Wert als " +
        sp.trick.cards[0].v + " – oder passe.";
    } else {
      hilfe.textContent = "Du eröffnest: eine Karte oder 2, 3 oder 4 Karten gleichen Werts.";
    }
    renderHandLokal();
    var sichtbar = S.modus === "computer" || S.handOffen;
    var darf = darflokalSpielen() && sichtbar;
    $("playButton").disabled = !darf || !auswahlGueltig();
    $("passButton").disabled = !darf || !sp.trick;
    $("playButton").hidden = false;
    $("passButton").hidden = false;
    $("readyButton").hidden = !(S.modus === "lokal" && sp.status === "playing" && !S.handOffen);
    $("readyButton").textContent = "Karten von " + (p ? p.name : "Spieler") + " anzeigen";
    $("newRoundButton").hidden = sp.status !== "between";
    $("pauseKnopf").hidden = sp.status !== "playing";
    $("pauseKnopf").textContent = S.pausiert ? "Weiter" : "Pause";
    $("menueKnopf").hidden = false;
    $("privacyHint").textContent = S.modus === "lokal"
      ? (sichtbar ? "Bitte das Gerät nach dem Zug weitergeben." : "Nur der aktuelle Spieler sollte die Karten sehen.")
      : "Deine Karten bleiben sichtbar; die Bots spielen mit derselben Prüfung wie du.";
    $("rangPanel").hidden = sp.status !== "between";
    if (sp.status === "between") renderRangListe(sp.result);
    $("handPanel").hidden = false;
  }

  /* ------------------------------------------------------------- online -- */
  function meinSitz() {
    var g = S.game;
    if (!g || !g.seats || g.you < 0) return null;
    return g.seats[g.you] || null;
  }
  function onlineKarten() {
    return S.game && Array.isArray(S.game.hand) ? S.game.hand : [];
  }
  function onlineSpielbar() {
    return new Set(S.game && Array.isArray(S.game.playable) ? S.game.playable : []);
  }
  function onlineAuswahlGueltig() {
    var g = S.game;
    if (!g || g.phase !== "playing" || !g.myTurn || S.pausiert || !S.wahl.length) return false;
    var hand = onlineKarten();
    var karten = S.wahl.map(function (i) { return hand[i]; });
    if (karten.some(function (k) { return !k; })) return false;
    if (!karten.every(function (k) { return k.rank === karten[0].rank; })) return false;
    var erlaubt = onlineSpielbar();
    for (var i = 0; i < S.wahl.length; i++) if (!erlaubt.has(S.wahl[i])) return false;
    if (g.need) return karten.length === g.need && karten[0].rank > g.trick[0].rank;
    return karten.length <= 4;
  }
  function onlineKarteUmschalten(index) {
    var g = S.game;
    if (!g || g.phase !== "playing" || !g.myTurn || S.pausiert) return;
    var erlaubt = onlineSpielbar();
    if (!erlaubt.has(index)) {
      S.letzterFehler = "Diese Karte passt gerade nicht.";
      render();
      return;
    }
    S.letzterFehler = "";
    if (S.wahl.indexOf(index) >= 0) {
      S.wahl = S.wahl.filter(function (x) { return x !== index; });
    } else {
      var hand = onlineKarten();
      if (S.wahl.length && hand[S.wahl[0]].rank !== hand[index].rank) {
        S.letzterFehler = "Es gehen nur Karten mit gleichem Wert zusammen.";
        renderOnline();
        return;
      }
      var max = g.need || 4;
      if (S.wahl.length >= max) return;
      S.wahl.push(index);
    }
    renderOnline();
  }
  function renderHandOnline() {
    var box = $("hand");
    box.innerHTML = "";
    var g = S.game;
    if (!g) return;
    var hand = onlineKarten();
    if (g.you < 0) {
      var n = document.createElement("div");
      n.className = "handLeer";
      n.textContent = "Du sitzt nicht an diesem Tisch.";
      box.appendChild(n);
      $("handCount").textContent = "";
      return;
    }
    var erlaubt = onlineSpielbar();
    var darf = g.phase === "playing" && g.myTurn && !S.pausiert;
    hand.forEach(function (k, i) {
      var extra = (darf && erlaubt.has(i) ? "spielbar" : "gesperrt") + (S.wahl.indexOf(i) >= 0 ? " gewaehlt" : "");
      var el = karteElement(k, extra);
      if (darf && erlaubt.has(i)) {
        el.title = "Karte auswählen";
        el.addEventListener("click", function () { onlineKarteUmschalten(i); });
      } else {
        el.title = "Diese Karte passt gerade nicht.";
      }
      box.appendChild(el);
    });
    $("handCount").textContent = hand.length + " Karten";
    $("handTitle").textContent = "Deine Karten";
  }
  function renderOnline() {
    var g = S.game;
    var plaetze = g && Array.isArray(g.seats) ? g.seats : [];
    $("onlineLeiste").hidden = false;
    $("onlineText").textContent = "";
    ["erstellenKnopf", "beitretenKnopf", "bereitKnopf", "startOnlineKnopf"].forEach(function (id) { $(id).hidden = true; });
    if (!g) {
      $("lage").textContent = "Warte auf Runde";
      $("lage").className = "lage";
      $("rundeMarke").textContent = "Online";
      $("zugMarke").textContent = "Keine Runde im Raum";
      $("deckMarke").textContent = "";
      $("seats").innerHTML = "";
      $("tableTitle").textContent = "Noch keine Runde";
      $("needInfo").textContent = "";
      renderTisch([], "");
      $("ruleHelp").textContent = "Eröffne im Connector eine Arschloch-Runde. Mitspieler treten über die Spielkarte bei.";
      $("handPanel").hidden = true;
      $("rangPanel").hidden = true;
      $("onlineText").textContent = "Noch keine Arschloch-Runde im Raum.";
      $("erstellenKnopf").hidden = false;
      $("pauseKnopf").hidden = true;
      $("menueKnopf").hidden = true;
      return;
    }
    renderSeatsOnline();
    $("rundeMarke").textContent = "Runde " + (g.round || 1);
    $("deckMarke").textContent = (plaetze.length >= 5 ? "2 Blätter" : "1 Blatt") +
      (typeof g.deck === "number" ? " · " + g.deck + " im Stock" : "");
    var dran = plaetze[g.current];
    if (g.status === "invited") {
      $("lage").textContent = "Lobby";
      $("lage").className = "lage";
      $("zugMarke").textContent = "Warte auf Spieler";
      $("tableTitle").textContent = "Online-Lobby";
      $("needInfo").textContent = "";
      renderTisch([], "");
      $("onlineText").textContent = plaetze.length + " von " + (g.maxPlayers || MAX) + " Plätzen · " +
        plaetze.filter(function (s) { return s.ready; }).length + " bereit";
      $("ruleHelp").textContent = g.note || "Mindestens drei Spieler; alle müssen bereit sein.";
      $("handPanel").hidden = true;
      $("rangPanel").hidden = true;
      $("pauseKnopf").hidden = true;
      $("menueKnopf").hidden = true;
      var ich = meinSitz();
      if (!ich && plaetze.length < (g.maxPlayers || MAX)) $("beitretenKnopf").hidden = false;
      if (ich) {
        $("bereitKnopf").hidden = false;
        $("bereitKnopf").textContent = ich.ready ? "Doch nicht bereit" : "Bereit";
      }
      if (ich && g.isHost) {
        $("startOnlineKnopf").hidden = false;
        $("startOnlineKnopf").disabled = plaetze.length < (g.minPlayers || MIN) ||
          !plaetze.every(function (s) { return s.ready; });
      }
      return;
    }
    $("handPanel").hidden = false;
    $("rangPanel").hidden = g.phase !== "between";
    $("menueKnopf").hidden = true;
    $("pauseKnopf").hidden = g.phase !== "playing";
    $("pauseKnopf").textContent = S.pausiert ? "Weiter" : "Pause";
    $("onlineText").textContent = "Online-Runde · " + plaetze.length + " Spieler" +
      (S.pausiert ? " · nur bei dir pausiert" : "");
    if (g.phase === "between") {
      $("lage").textContent = "Runde vorbei";
      $("lage").className = "lage";
      $("zugMarke").textContent = "Runde " + (g.round || 1) + " beendet";
    } else if (S.pausiert) {
      $("lage").textContent = "Pause";
      $("lage").className = "lage";
      $("zugMarke").textContent = "Pausiert";
    } else {
      $("lage").textContent = "Läuft";
      $("lage").className = "lage lauft";
      $("zugMarke").textContent = g.myTurn ? "Du bist am Zug" : (dran ? dran.name + " ist am Zug" : "Warte");
    }
    if (g.trick && g.trick.length) {
      $("tableTitle").textContent = "Aktueller Stich";
      $("needInfo").textContent = g.trick.length + " Karten · Wert " + g.trick[0].value;
      var wer = plaetze[g.trickSeat] ? plaetze[g.trickSeat].name : "Jemand";
      renderTisch(g.trick, wer + " hat gelegt");
    } else {
      $("tableTitle").textContent = "Neuer Stich";
      $("needInfo").textContent = "";
      renderTisch([], "");
    }
    var hilfe = $("ruleHelp");
    hilfe.className = "regelHilfe";
    if (S.letzterFehler) {
      hilfe.textContent = S.letzterFehler;
      hilfe.className = "regelHilfe fehler";
    } else if (g.phase === "between") {
      hilfe.textContent = g.note || "Die Runde ist beendet.";
    } else if (S.pausiert) {
      hilfe.textContent = "Nur deine Ansicht ist pausiert. Die Runde im Raum läuft weiter.";
    } else if (g.myTurn && !g.need) {
      hilfe.textContent = "Du eröffnest: eine Karte oder 2, 3 oder 4 Karten gleichen Werts.";
    } else if (g.myTurn) {
      hilfe.textContent = "Lege genau " + g.need + " Karte(n) mit höherem Wert als " + g.trick[0].value + " – oder passe.";
    } else if (g.need) {
      hilfe.textContent = "Warte auf " + (dran ? dran.name : "den nächsten Spieler") + ". Am Tisch liegen " +
        g.need + " Karten mit " + g.trick[0].value + ".";
    } else {
      hilfe.textContent = "Warte auf " + (dran ? dran.name : "den nächsten Spieler") + ".";
    }
    renderHandOnline();
    $("playButton").hidden = g.phase !== "playing";
    $("passButton").hidden = g.phase !== "playing";
    $("readyButton").hidden = true;
    $("newRoundButton").hidden = g.phase !== "between";
    $("playButton").disabled = !onlineAuswahlGueltig();
    $("passButton").disabled = !(g.phase === "playing" && g.myTurn && !S.pausiert && g.need);
    $("privacyHint").textContent = "Online: Der Server führt den Stand; deine Karten bleiben in deinem Rahmen.";
    $("rangPanel").hidden = g.phase !== "between";
    if (g.phase === "between") {
      var zeilen = Array.isArray(g.result) && g.result.length ? g.result : plaetze.slice().sort(function (a, b) {
        return (a.rank || 999) - (b.rank || 999);
      }).map(function (p) {
        return p.rank ? p.rank + ". " + rangName(p.rank, plaetze.length) + " – " + p.name : "Noch offen – " + p.name;
      });
      renderRangListe(zeilen);
    }
  }
  function render() {
    if (S.online) {
      zeigeSpiel();
      renderOnline();
      return;
    }
    if (S.sp && !S.startbildschirm) {
      zeigeSpiel();
      renderLokal();
      return;
    }
    zeigeMenue();
    renderLokalLeer();
  }
  function renderLokalLeer() {
    $("seats").innerHTML = "";
    $("tableTitle").textContent = "Auf dem Tisch";
    $("needInfo").textContent = "";
    renderTisch([], "");
    $("ruleHelp").textContent = "";
    $("hand").innerHTML = "";
    $("rangPanel").hidden = true;
  }

  /* --------------------------------------------------------------- Tipp -- */
  function karteUmschalten(index) {
    if (!darflokalSpielen()) return;
    var p = aktuellerSpieler();
    var erlaubt = new Set(spielbareIndizes(p));
    if (!erlaubt.has(index)) {
      S.letzterFehler = "Diese Karte passt gerade nicht.";
      render();
      return;
    }
    S.letzterFehler = "";
    if (S.wahl.indexOf(index) >= 0) {
      S.wahl = S.wahl.filter(function (x) { return x !== index; });
    } else {
      if (S.wahl.length && p.hand[S.wahl[0]].r !== p.hand[index].r) return;
      var max = S.sp.trick ? S.sp.trick.cards.length : 4;
      if (S.wahl.length >= max) return;
      S.wahl.push(index);
    }
    render();
  }
  function ausspielenKlick() {
    if (!auswahlGueltig()) {
      S.letzterFehler = "Wähle zuerst eine gültige Kartenkombination.";
      render();
      return;
    }
    lokalSpielen(S.wahl.slice(), false);
  }
  function passenKlick() {
    if (!lokalPassen(false)) {
      if (!S.letzterFehler) S.letzterFehler = "Passen ist gerade nicht möglich.";
      render();
    }
  }

  /* ------------------------------------------------------------ Dialoge -- */
  function schleierZu() {
    $("schleier").hidden = true;
  }
  function dialog(titel, html, knoepfe) {
    var d = $("dialog");
    d.innerHTML = "";
    var h = document.createElement("h2");
    h.id = "dialogTitel";
    h.textContent = titel;
    var inhalt = document.createElement("div");
    inhalt.innerHTML = html || "";
    var reihe = document.createElement("div");
    reihe.className = "reihe";
    (knoepfe || [["Schließen", schleierZu, true]]).forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = k[0];
      if (k[2]) b.className = "haupt";
      b.addEventListener("click", k[1]);
      reihe.appendChild(b);
    });
    d.append(h, inhalt, reihe);
    $("schleier").hidden = false;
  }
  function regelnZeigen() {
    dialog("Regeln – Arschloch",
      "<p><b>Ziel:</b> Wer zuerst alle Karten los ist, wird Präsident. Danach folgen Vizepräsident und die weiteren Plätze; der Letzte ist Arschloch.</p>" +
      "<p><b>Kartenwerte:</b> 2 ist die niedrigste Karte, danach 3 bis 10, Bube, Dame, König und Ass als höchste Karte.</p>" +
      "<p><b>Ausspielen:</b> Eine einzelne Karte, ein Paar, ein Drilling oder vier gleiche Karten. Auf dem Tisch musst du genau gleich viele Karten mit höherem Wert legen. Auf zwei 8er darfst du also zwei 9er oder höher legen, nicht eine einzelne hohe Karte.</p>" +
      "<p><b>Passen:</b> Du darfst passen und bist für diesen Stich raus. Wenn alle anderen aktiven Spieler gepasst haben, gewinnt der letzte Spieler, der Karten gelegt hat, den Stich und eröffnet neu.</p>" +
      "<p><b>Kartentausch:</b> Ab 4 Spielern tauschen Präsident und Arschloch je zwei Karten; Vizepräsident und Vize-Arschloch je eine. Bei 3 Spielern wird eine Karte zwischen Präsident und Arschloch getauscht. Die unteren Plätze geben ihre höchsten Karten ab und erhalten die niedrigsten zurück.</p>" +
      "<p><b>Blatt:</b> 3–4 Spieler spielen mit einem Kartenspiel, 5–9 mit zwei Kartenspielen. Es wird ohne Joker gespielt.</p>" +
      "<p><b>Hinweis:</b> Diese Version nutzt die oben erklärte Rangfolge und Tauschtabelle; Revolution, Bomben und Joker sind ausgeschaltet.</p>",
      [["Schließen", schleierZu, true]]);
  }
  function pauseDialog() {
    var knoepfe = [["Weiterspielen", function () { schleierZu(); apiResume(); }, true]];
    if (!S.online) knoepfe.push(["Zum Menü", function () { schleierZu(); apiStop(); }]);
    dialog("Pause",
      "<p>" + (S.online
        ? "Deine Ansicht ist angehalten. Die Runde im Raum läuft weiter; mit <b>Weiterspielen</b> holst du den aktuellen Stand."
        : "Der Tisch ist gesperrt. Mit <b>Weiterspielen</b> geht es weiter.") + "</p>", knoepfe);
  }

  /* ---------------------------------------------------------- Schnittstelle */
  function laeuftJetzt() {
    if (S.online) return !!(S.game && S.game.status === "active" && S.game.phase === "playing");
    return !!(S.sp && S.sp.status === "playing" && !S.startbildschirm);
  }
  function aktivStatus() {
    if (S.online) return S.game ? S.game.status : "";
    return S.sp ? S.sp.status : "";
  }
  function apiStart(daten) {
    if (!bereit) return fehler("spiel-nicht-bereit");
    var d = daten;
    if (d === undefined || d === null) d = {};
    if (!istObjekt(d)) return fehler("konfiguration-muss-objekt-sein");
    var erlaubt = ["modus", "variante", "stufe", "stil", "anzahl", "online", "name"];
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
    if (hat(d, "anzahl")) {
      if (!Number.isInteger(d.anzahl) || d.anzahl < MIN || d.anzahl > MAX) {
        return fehler("anzahl-muss-" + MIN + "-bis-" + MAX + "-sein");
      }
    }
    if (hat(d, "name") && typeof d.name !== "string") return fehler("name-muss-text-sein");
    if (hat(d, "online") && !istObjekt(d.online)) return fehler("online-muss-objekt-sein");

    if (hat(d, "stil")) {
      S.stilWahl = false;
      stilSetzen(d.stil, false);
      $("stilBlock").hidden = true;
    }
    if (modus !== null) S.modus = modus;
    if (hat(d, "stufe")) S.stufe = d.stufe;
    if (hat(d, "anzahl")) S.anzahl = d.anzahl;
    if (hat(d, "name")) S.namen[0] = d.name;

    if (hat(d, "online")) {
      clearTimeout(S.botUhr);
      S.botUhr = null;
      S.sp = null;
      var o = d.online;
      S.onlineId = typeof o.id === "string" ? o.id : S.onlineId;
      S.onlineName = typeof o.name === "string" ? o.name : S.onlineName;
      var marke = typeof o.marke === "string" ? o.marke : "";
      var neuePartie = !S.online || marke !== S.marke;
      S.online = true;
      S.startbildschirm = false;
      S.modus = "online";
      if (neuePartie) {
        S.pausiert = false;
        S.marke = marke;
        S.game = null;
        S.onlineRunde = 0;
        S.onlineEndeRunde = -1;
        S.onlineStand = -1;
        S.onlineSig = "";
        S.onlineScore = -1;
        S.tick = 0;
        S.wahl = [];
      }
      zeigeSpiel();
      renderOnline();
      return { ok: true, online: true, id: S.onlineId, stil: S.stil, marke: S.marke };
    }
    if (S.online) {
      return { ok: true, online: true, id: S.onlineId, stil: S.stil, marke: S.marke, ignoriert: true };
    }
    if (schluessel.length === 1 && schluessel[0] === "stil") {
      render();
      return { ok: true, stil: S.stil, stilWahl: S.stilWahl };
    }
    if (laeuftJetzt()) return fehler("spiel-laeuft");
    if (S.sp && S.sp.status === "between" && !S.startbildschirm) return fehler("spiel-laeuft");
    lokalStarten();
    return {
      ok: true, modus: S.modus, stufe: S.stufe, stil: S.stil,
      anzahl: S.sp.players.length, spieler: S.sp.players.length, runde: 1
    };
  }

  function apiEinstellungen() {
    return kopie({
      modi: MODI.slice(),
      modus: S.online ? "online" : S.modus,
      stufen: STUFEN.slice(),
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
    var sp = S.sp, g = S.game;
    var spieler = [];
    if (S.online) {
      spieler = ((g && g.seats) || []).map(function (p, i) {
        return {
          name: p.name, bot: false, karten: p.count || 0, aktiv: !!p.active,
          gepasst: !!p.passed, rang: p.rank || 0,
          imZug: !!(g && g.phase === "playing" && g.current === i),
          bereit: !!p.ready, ich: p.id === S.onlineId
        };
      });
    } else if (sp) {
      spieler = sp.players.map(function (p, i) {
        return {
          name: p.name, bot: !!p.bot, karten: p.hand.length, aktiv: !!p.active,
          gepasst: !!p.passed, rang: p.rank || 0,
          imZug: sp.status === "playing" && sp.current === i,
          bereit: true, ich: i === 0 && !p.bot
        };
      });
    }
    var hand = [];
    if (S.online) {
      hand = ((g && g.hand) || []).map(kopie);
    } else if (sp && !S.startbildschirm) {
      if (S.modus === "computer") {
        hand = sp.players[0].hand.map(kopie);
      } else if (S.handOffen && aktuellerSpieler()) {
        hand = aktuellerSpieler().hand.map(kopie);
      }
    }
    var sieger = -1, ichRang = 0;
    if (S.online && g) {
      var plaetze = Array.isArray(g.seats) ? g.seats : [];
      var me = g.you >= 0 ? plaetze[g.you] : null;
      ichRang = me && me.rank ? me.rank : 0;
      for (var i = 0; i < plaetze.length; i++) if (plaetze[i].rank === 1) sieger = i;
    } else if (sp) {
      ichRang = sp.players[0].rank || 0;
      for (var j = 0; j < sp.players.length; j++) if (sp.players[j].rank === 1) sieger = j;
    }
    return kopie({
      version: API_VERSION,
      startbildschirm: S.startbildschirm,
      modus: S.online ? "online" : (S.startbildschirm ? "menue" : S.modus),
      online: S.online,
      laeuft: laeuftJetzt() && !S.pausiert,
      pausiert: S.pausiert,
      tick: S.tick,
      runde: S.online ? ((g && g.round) || 0) : (sp ? sp.round : 0),
      spieler: spieler,
      hand: hand,
      trick: S.online ? ((g && g.trick) || []).map(kopie) : (sp && sp.trick ? sp.trick.cards.map(kopie) : []),
      zug: S.online ? ((g && g.current) || 0) : (sp ? sp.current : 0),
      need: S.online ? ((g && g.trick) ? g.trick.length : 0) : (sp && sp.trick ? sp.trick.cards.length : 0),
      sieger: sieger,
      beendet: S.online ? !!(g && g.phase === "between") : !!(sp && sp.status === "between"),
      rang: ichRang,
      note: S.online ? ((g && g.note) || "") : (sp ? sp.note : ""),
      stil: S.stil,
      stufe: S.stufe,
      stilWahl: S.stilWahl,
      marke: S.online ? S.marke : "",
      wahl: S.wahl.slice()
    });
  }

  function apiPause() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!laeuftJetzt() || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    if (S.pausiert) return { ok: true, pausiert: true };
    S.pausiert = true;
    clearTimeout(S.botUhr);
    S.botUhr = null;
    ereignis("arschloch:pausiert", { tick: S.tick });
    render();
    pauseDialog();
    return { ok: true, pausiert: true };
  }
  function apiResume() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (!laeuftJetzt() || S.startbildschirm) {
      if (S.pausiert) { S.pausiert = false; schleierZu(); render(); }
      return fehler("spiel-laeuft-nicht");
    }
    if (!S.pausiert) return { ok: true, pausiert: false };
    S.pausiert = false;
    schleierZu();
    ereignis("arschloch:weiter", { tick: S.tick });
    render();
    planBot(500);
    return { ok: true, pausiert: false };
  }
  function apiStop() {
    if (!bereit) return fehler("spiel-nicht-bereit");
    if (S.online) return { ok: true, ignoriert: true, startbildschirm: false };
    clearTimeout(S.botUhr);
    S.botUhr = null;
    S.sp = null;
    S.startbildschirm = true;
    S.pausiert = false;
    S.tick = 0;
    S.wahl = [];
    S.endeGemeldet = false;
    S.letzterFehler = "";
    schleierZu();
    render();
    return { ok: true, startbildschirm: true };
  }
  function apiNeu() {
    if (S.online) {
      if (!S.game || S.game.phase !== "between") return fehler("spiel-laeuft-nicht");
      ereignis("arschloch:next", {});
      return { ok: true, gesendet: true };
    }
    if (!S.sp || S.startbildschirm) return fehler("spiel-laeuft-nicht");
    if (S.sp.status !== "between") return fehler("spiel-laeuft");
    naechsteRunde();
    return { ok: true, runde: S.sp.round };
  }

  function onlineStandUebernehmen(spiel, hinweis) {
    if (spiel === null) {
      S.game = null;
      S.onlineRunde = 0;
      S.onlineEndeRunde = -1;
      S.onlineStand = -1;
      S.onlineSig = "";
      S.onlineScore = -1;
      S.wahl = [];
      if (S.pausiert) { S.pausiert = false; schleierZu(); }
      S.startbildschirm = false;
      render();
      if (hinweis) { S.letzterFehler = hinweis; $("ruleHelp").textContent = hinweis; }
      return;
    }
    var g = spiel;
    var kartenSumme = 0;
    (g.seats || []).forEach(function (p) { kartenSumme += Number(p.count) || 0; });
    var deck = (g.seats && g.seats.length >= 5) ? 104 : 52;
    var score = (Number(g.round) || 0) * 10000 + Math.max(0, deck - kartenSumme) * 10 +
      (g.phase === "between" ? 5000 : 0) + (g.status === "active" ? 1000 : 0) +
      (g.trick ? g.trick.length : 0);
    // Kein Vergleich der Kartenzahl als Stale-Schutz: Beim Abschluss eines
    // Stichs fällt der offene Stich weg, obwohl der Stand neuer ist. Der
    // Connector ruft nacheinander ab; der jeweils letzte Stand gewinnt.
    if (!S.game || S.game.id !== g.id) {
      S.tick = 0;
      S.onlineSig = "";
      S.onlineEndeRunde = -1;
    }
    var sig = [g.round, g.status, g.phase, g.current, g.trickSeat, g.need,
      (g.trick || []).length, (g.seats || []).map(function (p) {
        return [p.count, p.rank, p.passed ? 1 : 0, p.active ? 1 : 0, p.ready ? 1 : 0].join(":");
      }).join("|"), (g.result || []).join("§")].join("~");
    if (sig !== S.onlineSig) {
      if (S.onlineSig && g.status === "active") S.tick++;
      S.onlineSig = sig;
    }
    S.game = g;
    S.onlineRunde = Number(g.round) || 1;
    S.onlineScore = score;
    S.onlineStand = kartenSumme;
    S.online = true;
    S.startbildschirm = false;
    S.modus = "online";
    if (g.status !== "active" || g.phase !== "playing") {
      if (S.pausiert && g.status !== "active") { S.pausiert = false; schleierZu(); }
    }
    S.wahl = S.wahl.filter(function (i) { return i >= 0 && i < ((g.hand || []).length); });
    S.letzterFehler = typeof hinweis === "string" ? hinweis : "";
    render();
    onlineEndeMelden();
  }
  function onlineEndeMelden() {
    var g = S.game;
    if (!g || g.phase !== "between") return;
    if (S.onlineEndeRunde === S.onlineRunde) return;
    S.onlineEndeRunde = S.onlineRunde;
    var me = g.you >= 0 ? g.seats[g.you] : null;
    var rang = me ? me.rank || 0 : 0;
    var sieger = g.seats.filter(function (p) { return p.rank === 1; })[0] || null;
    ereignis("arschloch:ende", {
      grund: rang === 1 ? "gewonnen" : "verloren",
      punkte: rang ? Math.max(0, g.seats.length - rang + 1) : 0,
      rang: rang,
      runde: g.round,
      tick: S.tick,
      gewinner: sieger ? sieger.name : "",
      spieler: g.seats.length
    });
  }

  function onlineSpielen(daten) {
    var g = S.game;
    if (!g || g.phase !== "playing" || !g.myTurn || S.pausiert) return fehler("spiel-laeuft-nicht");
    if (!Array.isArray(daten.karten) || !daten.karten.length) return fehler("aktion-nicht-erlaubt");
    var hand = g.hand || [], erlaubt = onlineSpielbar(), einmalig = {};
    for (var i = 0; i < daten.karten.length; i++) {
      var index = daten.karten[i];
      if (!Number.isInteger(index) || index < 0 || index >= hand.length || einmalig[index]) {
        return fehler("aktion-nicht-erlaubt");
      }
      einmalig[index] = true;
      if (!erlaubt.has(index)) return fehler("aktion-nicht-erlaubt");
    }
    var rang = hand[daten.karten[0]].rank;
    if (!daten.karten.every(function (i) { return hand[i].rank === rang; })) return fehler("aktion-nicht-erlaubt");
    if (g.need) {
      if (daten.karten.length !== g.need || rang <= g.trick[0].rank) return fehler("aktion-nicht-erlaubt");
    } else if (daten.karten.length > 4) {
      return fehler("aktion-nicht-erlaubt");
    }
    S.wahl = [];
    ereignis("arschloch:spielen", { karten: daten.karten.slice() });
    render();
    return { ok: true, gesendet: true };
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
      stilSetzen(d.stil, false);
      optionenAktualisieren();
      render();
      return { ok: true, stil: S.stil };
    }
    if (name === "regeln") {
      regelnZeigen();
      return { ok: true };
    }
    if (name === "stand") {
      if (!S.online) return fehler("unbekannte-aktion");
      if (d.spiel !== null && !istObjekt(d.spiel)) return fehler("daten-muessen-objekt-sein");
      onlineStandUebernehmen(d.spiel, typeof d.hinweis === "string" ? d.hinweis : "");
      return { ok: true, status: d.spiel ? d.spiel.status : null };
    }
    if (name === "karte") {
      if (S.online) return fehler("aktion-nicht-erlaubt");
      if (!Number.isInteger(d.index)) return fehler("aktion-nicht-erlaubt");
      if (!darflokalSpielen()) return fehler("spiel-laeuft-nicht");
      var p = aktuellerSpieler();
      if (d.index < 0 || d.index >= p.hand.length) return fehler("aktion-nicht-erlaubt");
      var vorher = S.wahl.length;
      karteUmschalten(d.index);
      return S.wahl.length === vorher && S.wahl.indexOf(d.index) < 0
        ? fehler("aktion-nicht-erlaubt") : { ok: true, gewaehlt: S.wahl.slice() };
    }
    if (name === "spielen") {
      if (S.online) return onlineSpielen(d);
      if (!darflokalSpielen()) return fehler("spiel-laeuft-nicht");
      if (!Array.isArray(d.karten) || !d.karten.length) return fehler("aktion-nicht-erlaubt");
      return lokalSpielen(d.karten, false) ? { ok: true } : fehler("aktion-nicht-erlaubt");
    }
    if (name === "passen") {
      if (S.online) {
        var g = S.game;
        if (!g || g.phase !== "playing" || !g.myTurn || S.pausiert) return fehler("spiel-laeuft-nicht");
        if (!g.need) return fehler("aktion-nicht-erlaubt");
        ereignis("arschloch:passen", {});
        render();
        return { ok: true, gesendet: true };
      }
      if (!darflokalSpielen()) return fehler("spiel-laeuft-nicht");
      if (!S.sp.trick) return fehler("aktion-nicht-erlaubt");
      lokalPassen(false);
      return { ok: true };
    }
    if (name === "eröffnen" || name === "eroeffnen") {
      if (!S.online || S.game) return fehler("aktion-nicht-erlaubt");
      ereignis("arschloch:create", {});
      return { ok: true, gesendet: true };
    }
    if (name === "beitreten") {
      if (!S.online || !S.game || S.game.status !== "invited" || meinSitz()) return fehler("aktion-nicht-erlaubt");
      ereignis("arschloch:beitreten", {});
      return { ok: true, gesendet: true };
    }
    if (name === "bereit") {
      if (!S.online || !S.game || S.game.status !== "invited" || !meinSitz()) return fehler("aktion-nicht-erlaubt");
      ereignis("arschloch:bereit", {});
      return { ok: true, gesendet: true };
    }
    if (name === "start-online") {
      if (!S.online || !S.game || S.game.status !== "invited" || !S.game.isHost) return fehler("aktion-nicht-erlaubt");
      ereignis("arschloch:start", {});
      return { ok: true, gesendet: true };
    }
    return fehler("unbekannte-aktion");
  }

  function whenReady() {
    if (bereit) return Promise.resolve({ ok: true, version: API_VERSION });
    return new Promise(function (aufloesen) { apiWarten.push(aufloesen); });
  }

  /* --------------------------------------------------------- Bedienung -- */
  $("startKnopf").addEventListener("click", function () {
    namenLesen();
    var antwort = apiStart({});
    if (!antwort.ok) {
      $("menueHinweis").textContent = "Start nicht möglich: " + antwort.fehler;
    }
  });
  $("playButton").addEventListener("click", function () {
    if (S.online) {
      if (!onlineAuswahlGueltig()) return;
      onlineSpielen({ karten: S.wahl.slice() });
      return;
    }
    ausspielenKlick();
  });
  $("passButton").addEventListener("click", function () {
    if (S.online) {
      if (S.game && S.game.myTurn && S.game.need && !S.pausiert) {
        ereignis("arschloch:passen", {});
        render();
      }
      return;
    }
    passenKlick();
  });
  $("readyButton").addEventListener("click", function () {
    if (S.online) return;
    S.handOffen = true;
    S.letzterFehler = "";
    render();
  });
  $("newRoundButton").addEventListener("click", function () {
    if (S.online) {
      if (S.game && S.game.phase === "between") {
        ereignis("arschloch:next", {});
        render();
      }
      return;
    }
    apiNeu();
  });
  $("pauseKnopf").addEventListener("click", function () {
    if (S.pausiert) apiResume(); else apiPause();
  });
  $("menueKnopf").addEventListener("click", function () {
    if (S.online) return;
    apiStop();
  });
  $("regelnKnopf").addEventListener("click", regelnZeigen);
  $("erstellenKnopf").addEventListener("click", function () {
    if (!S.online || S.game) return;
    ereignis("arschloch:create", {});
  });
  $("beitretenKnopf").addEventListener("click", function () {
    if (S.online && S.game && S.game.status === "invited" && !meinSitz()) {
      ereignis("arschloch:beitreten", {});
    }
  });
  $("bereitKnopf").addEventListener("click", function () {
    if (S.online && S.game && S.game.status === "invited" && meinSitz()) {
      ereignis("arschloch:bereit", {});
    }
  });
  $("startOnlineKnopf").addEventListener("click", function () {
    if (S.online && S.game && S.game.status === "invited" && S.game.isHost && !this.disabled) {
      ereignis("arschloch:start", {});
    }
  });
  $("schleier").addEventListener("click", function (e) {
    if (e.target !== $("schleier")) return;
    if (S.pausiert) apiResume(); else schleierZu();
  });
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!$("schleier").hidden) {
        if (S.pausiert) apiResume(); else schleierZu();
        return;
      }
      if (S.wahl.length) { S.wahl = []; render(); }
      return;
    }
    if (!$("schleier").hidden) return;
    var tag = (e.target && e.target.tagName || "").toLowerCase();
    if (["button", "select", "input", "textarea", "a"].indexOf(tag) >= 0) return;
    if (e.key === "p" || e.key === "P") {
      if (laeuftJetzt()) { if (S.pausiert) apiResume(); else apiPause(); }
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      if (S.startbildschirm) { $("startKnopf").click(); return; }
      if (S.sp && S.sp.status === "between") { $("newRoundButton").click(); return; }
    }
    if (e.key === "r" || e.key === "R") {
      if (S.online && S.game && S.game.myTurn && S.game.need && !S.pausiert) {
        ereignis("arschloch:passen", {});
        render();
      } else if (S.sp && S.sp.status === "playing") {
        passenKlick();
      }
    }
  });

  /* -------------------------------------------------------- Initialisierung */
  function initialisieren() {
    S.stil = stilLaden();
    S.namen[0] = S.namen[0] || "Du";
    stilSetzen(S.stil, false);
    modiBauen();
    stufenBauen();
    anzahlenBauen();
    namenBauen();
    optionenAktualisieren();
    zeigeMenue();
    render();
    if (window.TGStil && typeof window.TGStil.beiWechsel === "function") {
      window.TGStil.beiWechsel(function (wert) {
        if (!S.stilWahl) return;
        var eigen = "";
        try { eigen = localStorage.getItem("arschloch-stil") || ""; } catch (e) { /* privat */ }
        if (STILE.indexOf(eigen) >= 0) return;
        var ziel = wert === "maedchen" ? "maedchen" : wert === "buben" ? "buben" : "normal";
        stilSetzen(ziel, false);
        optionenAktualisieren();
        if (!S.startbildschirm) render();
      });
    }
    bereit = true;
    /* Connector 2.0: Wer mit Raum und Kennung in der Adresse kommt (Einladung
       oder automatischer Eintritt), sitzt sofort am Online-Tisch. Bislang
       schaltete nur ein Aufruf von außen auf online; ohne Raum bleibt der
       lokale Start unverändert. */
    try {
      var frage = new URLSearchParams(location.search);
      var raum = (frage.get("room") || "").trim().toUpperCase();
      var kennung = (frage.get("id") || "").trim();
      if (raum && kennung) {
        apiStart({ online: { id: kennung, name: (frage.get("name") || "").trim() } });
      }
    } catch (e) { /* ohne URLSearchParams bleibt der lokale Start */ }
    window.Arschloch = Object.freeze({
      version: API_VERSION,
      get bereit() { return bereit; },
      whenReady: whenReady,
      start: apiStart,
      einstellungen: apiEinstellungen,
      zustand: apiZustand,
      startbildschirm: function () { return apiStop(); },
      stop: apiStop,
      pause: apiPause,
      resume: apiResume,
      aktion: apiAktion
    });
    ereignis("arschloch:bereit", { version: API_VERSION });
    while (apiWarten.length) apiWarten.shift()({ ok: true, version: API_VERSION });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialisieren);
  } else {
    initialisieren();
  }
})();
