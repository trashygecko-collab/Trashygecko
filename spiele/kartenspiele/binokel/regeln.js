/* Binokel (Kreuzbinokel) – Regeln, Zustand und Wertung.
   4 Spieler, 2 Teams (Sitz 0+2 gegen 1+3), 48 Karten = 2×24 (7, 10, Unter, Ober, König, Ass).
   240 Augen im Blatt, letzter Stich +10. Reizen ab 150 in Zehnerschritten, Dabb (4 Karten)
   aufnehmen und 4 Karten drücken, Trumpf wählen, Meldungen automatisch werten, 11 Stiche. */
(function (root, factory) {
  var R = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.BinokelRegeln = R;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FARBEN = ["eichel", "gras", "herz", "schellen"];
  var FARBE_TEXT = { eichel: "Eichel", gras: "Gras", herz: "Herz", schellen: "Schellen" };
  var FARBE_KURZ = { eichel: "E", gras: "G", herz: "H", schellen: "S" };
  var FARBE_ROT = { herz: true, schellen: true };
  var WERTE = [7, 10, 11, 12, 13, 14];
  var WERT_TEXT = { 7: "7", 10: "10", 11: "U", 12: "O", 13: "K", 14: "A" };
  var WERT_NAME = { 7: "7", 10: "10", 11: "Unter", 12: "Ober", 13: "König", 14: "Ass" };
  var AUGEN = { 7: 0, 10: 10, 11: 2, 12: 3, 13: 4, 14: 11 };
  /* Stichkraft: Ass > Zehn > König > Ober > Unter > 7. */
  var RANG = { 7: 1, 11: 2, 12: 3, 13: 4, 10: 5, 14: 6 };
  function stichKraft(k) { return RANG[k.wert] || 0; }
  var SITZ_NAME = ["Süd", "West", "Nord", "Ost"];
  var TEAM_NAME = ["Nord-Süd", "Ost-West"];
  var TEAM_KURZ = ["N-S", "O-W"];
  var BOT_NAMEN = ["Du", "Klappstuhl", "Denkpause", "Toastbrot"];
  var SPIELER = 4;
  var HANDKARTEN = 11;
  var DABB = 4;
  var STICHE = 11;
  var LETZTER_STICH = 10;
  var MINDESTGEBOT = 150;
  var SCHRITT = 10;
  var ZIELE = [500, 1000, 1500];
  var START_ZIEL = 1000;

  function teamVon(sitz) { return sitz % 2; }
  function partnerVon(sitz) { return (sitz + 2) % 4; }
  function linksVon(sitz) { return (sitz + 1) % 4; }

  function kopiereKarte(k) { return { id: k.id, farbe: k.farbe, wert: k.wert }; }
  function kopiereKarten(liste) { return (liste || []).map(kopiereKarte); }
  function augen(k) { return AUGEN[k.wert] || 0; }
  function kartenName(k) { return WERT_NAME[k.wert] + " " + FARBE_TEXT[k.farbe]; }
  function kartenKurz(k) { return WERT_TEXT[k.wert] + FARBE_KURZ[k.farbe]; }
  function trumpfName(farbe) { return farbe ? FARBE_TEXT[farbe] : "kein Trumpf"; }
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function neuesDeck() {
    var deck = [];
    for (var f = 0; f < FARBEN.length; f++) {
      for (var w = 0; w < WERTE.length; w++) {
        for (var c = 0; c < 2; c++) {
          deck.push({ id: FARBEN[f] + "-" + WERTE[w] + "-" + (c === 0 ? "a" : "b"), farbe: FARBEN[f], wert: WERTE[w] });
        }
      }
    }
    return deck;
  }
  function zufall(st) {
    /* mulberry32, damit ein Seed denselben Ablauf liefert (Tests). */
    var t = (st.rng = (st.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function mischen(st, deck) {
    var a = deck.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(zufall(st) * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  function sortiereHand(hand, trumpf) {
    var rang = function (k) {
      var t = trumpf && k.farbe === trumpf ? 0 : 1;
      return t * 1000 + FARBEN.indexOf(k.farbe) * 100 + (7 - stichKraft(k)) * 4 + (k.id.slice(-1) === "b" ? 1 : 0);
    };
    return hand.slice().sort(function (a, b) { return rang(a) - rang(b); });
  }

  /* ------------------------------------------------------------ Stiche */
  /* Trumpf schlägt jede Farbe, sonst gewinnt die höchste Karte der angespielten
     Farbe; bei gleicher Karte gewinnt die zuerst gespielte. */
  function stichGewinner(stich, trumpf) {
    if (!stich || !stich.length) return -1;
    var lead = stich[0].karte.farbe;
    var pool = [];
    var i;
    if (trumpf) {
      for (i = 0; i < stich.length; i++) if (stich[i].karte.farbe === trumpf) pool.push(stich[i]);
    }
    if (!pool.length) {
      for (i = 0; i < stich.length; i++) if (stich[i].karte.farbe === lead) pool.push(stich[i]);
    }
    var best = pool[0];
    for (i = 1; i < pool.length; i++) if (stichKraft(pool[i].karte) > stichKraft(best.karte)) best = pool[i];
    return best.sitz;
  }
  function stichAugen(stich) {
    var s = 0;
    for (var i = 0; i < (stich || []).length; i++) s += augen(stich[i].karte);
    return s;
  }

  /* --------------------------------------------------------- Meldungen */
  function produkt(listen) {
    var out = [[]];
    for (var i = 0; i < listen.length; i++) {
      var neu = [];
      for (var a = 0; a < out.length; a++) {
        for (var b = 0; b < listen[i].length; b++) neu.push(out[a].concat([listen[i][b]]));
      }
      out = neu;
    }
    return out;
  }
  function besteTeilmenge(kands) {
    var sortiert = kands.slice().sort(function (a, b) { return b.punkte - a.punkte; });
    var best = { punkte: 0, teile: [] };
    var n = sortiert.length;
    function dfs(start, belegt, punkte, teile) {
      if (punkte > best.punkte) best = { punkte: punkte, teile: teile.slice() };
      for (var j = start; j < n; j++) {
        var k = sortiert[j];
        var passt = true;
        for (var i = 0; i < k.ids.length; i++) if (belegt[k.ids[i]]) { passt = false; break; }
        if (!passt) continue;
        for (var a = 0; a < k.ids.length; a++) belegt[k.ids[a]] = true;
        teile.push(k);
        dfs(j + 1, belegt, punkte + k.punkte, teile);
        teile.pop();
        for (var b = 0; b < k.ids.length; b++) belegt[k.ids[b]] = false;
      }
    }
    dfs(0, {}, 0, []);
    return best;
  }

  /* Wertet die Meldungen einer Hand. Eine Karte darf je Typ (Sequenz, Vierergruppe,
     Binokel) nur einmal verwendet werden, über Typen hinweg mehrfach. Dissle zählen
     immer. Rückgabe: {punkte, teile:[...], details:[...]} */
  function meldungenFuerHand(hand, trumpf) {
    hand = hand || [];
    var trump = trumpf || null;
    var details = [];
    var sequenz = [];
    var vier = [];
    var bino = [];
    var f, i, j, k, r;

    for (f = 0; f < FARBEN.length; f++) {
      var farbe = FARBEN[f];
      var istT = farbe === trump;
      var koenige = hand.filter(function (c) { return c.farbe === farbe && c.wert === 13; });
      var ober = hand.filter(function (c) { return c.farbe === farbe && c.wert === 12; });
      var istDoppel = koenige.length >= 2 && ober.length >= 2;
      for (i = 0; i < koenige.length; i++) {
        for (j = 0; j < ober.length; j++) {
          sequenz.push({ ids: [koenige[i].id, ober[j].id], punkte: istT ? 40 : 20, name: "Paar " + FARBE_TEXT[farbe] + (istT ? " (Trumpf)" : "") });
        }
      }
      if (istDoppel) {
        sequenz.push({
          ids: [koenige[0].id, koenige[1].id, ober[0].id, ober[1].id],
          punkte: istT ? 80 : 40, name: "Doppelpaar " + FARBE_TEXT[farbe] + (istT ? " (Trumpf)" : "")
        });
      }
      var familienListen = [14, 10, 13, 12, 11].map(function (wert) {
        return hand.filter(function (c) { return c.farbe === farbe && c.wert === wert; });
      });
      if (familienListen.every(function (l) { return l.length > 0; })) {
        var kombis = produkt(familienListen);
        for (k = 0; k < kombis.length; k++) {
          sequenz.push({
            ids: kombis[k].map(function (c) { return c.id; }),
            punkte: istT ? 150 : 100, name: "Familie " + FARBE_TEXT[farbe] + (istT ? " (Trumpf)" : "")
          });
        }
        if (familienListen.every(function (l) { return l.length >= 2; })) {
          var doppelIds = [];
          for (k = 0; k < familienListen.length; k++) doppelIds.push(familienListen[k][0].id, familienListen[k][1].id);
          sequenz.push({
            ids: doppelIds, punkte: istT ? 1500 : 1000,
            name: "Doppelte Familie " + FARBE_TEXT[farbe] + (istT ? " (Trumpf)" : "")
          });
        }
      }
    }

    var vierWerte = [14, 13, 12, 11];
    var vierPunkte = { 14: 100, 13: 80, 12: 60, 11: 40 };
    var vierName = { 14: "Vier Asse", 13: "Vier Könige", 12: "Vier Ober", 11: "Vier Unter" };
    for (r = 0; r < vierWerte.length; r++) {
      var wert = vierWerte[r];
      var listen = FARBEN.map(function (farbe) {
        return hand.filter(function (c) { return c.farbe === farbe && c.wert === wert; });
      });
      if (listen.every(function (l) { return l.length > 0; })) {
        var vk = produkt(listen);
        for (k = 0; k < vk.length; k++) {
          vier.push({ ids: vk[k].map(function (c) { return c.id; }), punkte: vierPunkte[wert], name: vierName[wert] });
        }
        if (listen.every(function (l) { return l.length >= 2; })) {
          var achtIds = [];
          for (k = 0; k < listen.length; k++) achtIds.push(listen[k][0].id, listen[k][1].id);
          vier.push({ ids: achtIds, punkte: 1000, name: "Acht Gleiche " + WERT_NAME[wert] });
        }
      }
    }

    var grasOber = hand.filter(function (c) { return c.farbe === "gras" && c.wert === 12; });
    var schellenUnter = hand.filter(function (c) { return c.farbe === "schellen" && c.wert === 11; });
    for (i = 0; i < grasOber.length; i++) {
      for (j = 0; j < schellenUnter.length; j++) {
        bino.push({ ids: [grasOber[i].id, schellenUnter[j].id], punkte: 40, name: "Binokel" });
      }
    }
    if (grasOber.length >= 2 && schellenUnter.length >= 2) {
      bino.push({ ids: [grasOber[0].id, grasOber[1].id, schellenUnter[0].id, schellenUnter[1].id], punkte: 300, name: "Doppelter Binokel" });
    }

    var gruppen = [
      { name: "Sequenzen", kands: sequenz },
      { name: "Vierergruppen", kands: vier },
      { name: "Binokel", kands: bino }
    ];
    var punkte = 0;
    for (i = 0; i < gruppen.length; i++) {
      var best = besteTeilmenge(gruppen[i].kands);
      punkte += best.punkte;
      for (j = 0; j < best.teile.length; j++) {
        var t = best.teile[j];
        details.push({ art: gruppen[i].name, name: t.name, punkte: t.punkte, ids: t.ids.slice() });
      }
    }
    if (trump) {
      var dissle = hand.filter(function (c) { return c.farbe === trump && c.wert === 7; });
      if (dissle.length) {
        punkte += dissle.length * 10;
        details.push({ art: "Dissle", name: "Dissle (" + dissle.length + "× Trumpf-7)", punkte: dissle.length * 10, ids: dissle.map(function (c) { return c.id; }) });
      }
    }
    details.sort(function (a, b) { return b.punkte - a.punkte; });
    var teile = details.map(function (d) {
      var kurz = d.name.indexOf("Dissle") === 0 ? d.name : d.name;
      return kurz + " (" + d.punkte + ")";
    });
    return { punkte: punkte, teile: teile, details: details };
  }

  /* ----------------------------------------------------------- Spiel */
  function spielerName(opts, i) {
    var namen = opts && opts.namen;
    if (Array.isArray(namen) && namen[i]) return String(namen[i]);
    return BOT_NAMEN[i];
  }
  function stufenFuer(opts, i) {
    if (opts && Array.isArray(opts.stufen) && opts.stufen[i]) return opts.stufen[i];
    if (opts && opts.stufe) return opts.stufe;
    return "mittel";
  }
  function neuesSpiel(opts) {
    opts = opts || {};
    var ziel = Number(opts.ziel || START_ZIEL);
    if (ZIELE.indexOf(ziel) < 0) ziel = START_ZIEL;
    var seed = opts.seed !== undefined ? Number(opts.seed) : (Date.now() % 2147483647);
    var botsOpt = opts.bots;
    var st = {
      spieler: [], ziel: ziel, rng: seed | 0, runde: 0, geber: -1,
      phase: "reizen", haende: [[], [], [], []], dabb: [], gedrueckt: [], trumpf: null,
      reiz: null, reizer: null, reizerTeam: null, stich: [], stichNr: 1, zug: -1,
      sticheTeam: [0, 0], sticheSitze: [0, 0, 0, 0], augenTeam: [0, 0], augenSitze: [0, 0, 0, 0],
      meldungen: null, letzterStich: null, stand: [0, 0], ergebnis: null,
      log: [], verlauf: []
    };
    for (var i = 0; i < SPIELER; i++) {
      var bot = true;
      if (Array.isArray(botsOpt)) bot = !!botsOpt[i];
      else if (botsOpt !== undefined) bot = !!botsOpt;
      st.spieler.push({
        sitz: i, name: spielerName(opts, i), bot: bot, stufe: stufenFuer(opts, i),
        team: teamVon(i), partner: partnerVon(i)
      });
    }
    var startGeber = (opts.geber !== undefined && opts.geber !== null) ? Number(opts.geber) % 4 : 3;
    st.geber = startGeber;
    var testHaende = opts.haende || null;
    neueGeben(st, { erste: true, haende: testHaende, dabb: opts.dabb });
    return st;
  }

  function neueGeben(st, opts) {
    opts = opts || {};
    st.runde = (st.runde || 0) + 1;
    st.geber = (st.geber + 1) % SPIELER;
    var vorhand = (st.geber + 1) % SPIELER;
    st.vorhand = vorhand;
    st.phase = "reizen";
    st.trumpf = null; st.reizer = null; st.reizerTeam = null;
    st.gedrueckt = []; st.stich = []; st.stichNr = 1; st.zug = vorhand;
    st.sticheTeam = [0, 0]; st.sticheSitze = [0, 0, 0, 0];
    st.augenTeam = [0, 0]; st.augenSitze = [0, 0, 0, 0];
    st.meldungen = null; st.letzterStich = null; st.ergebnis = null;
    st.stand = st.stand || [0, 0];
    var hands = opts.haende;
    var dabb = opts.dabb;
    if (Array.isArray(hands) && hands.length === 4) {
      st.haende = hands.map(function (h) { return kopiereKarten(h); });
      st.dabb = kopiereKarten(dabb || []);
    } else {
      var deck = mischen(st, neuesDeck());
      var pos = 0;
      var neu = [[], [], [], []];
      function gib(anzahl, ziel) {
        for (var i = 0; i < anzahl; i++) ziel.push(deck[pos++]);
      }
      for (var s = 0; s < SPIELER; s++) gib(4, neu[s]);
      st.dabb = [];
      gib(2, st.dabb);
      for (s = 0; s < SPIELER; s++) gib(3, neu[s]);
      gib(2, st.dabb);
      for (s = 0; s < SPIELER; s++) gib(4, neu[s]);
      st.haende = neu;
    }
    st.reiz = { hoechstes: 140, bieter: null, amZug: vorhand, aktive: [0, 1, 2, 3], gebote: [] };
    if (!opts.leise) st.log = ["Runde " + st.runde + ": Geber " + st.spieler[st.geber].name + ", Vorhand " + st.spieler[vorhand].name + "."];
    else st.log = st.log || [];
    return st;
  }

  function fehler(text) { return { ok: false, fehler: text }; }
  function erfolg(extra) {
    var o = { ok: true };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }

  function naechsterAktiver(st, nachSitz) {
    for (var i = 1; i <= SPIELER; i++) {
      var sitz = (nachSitz + i) % SPIELER;
      if (st.reiz.aktive.indexOf(sitz) >= 0) return sitz;
    }
    return -1;
  }

  function starteDabb(st) {
    st.reizer = st.reiz.bieter;
    st.reizerTeam = teamVon(st.reizer);
    st.phase = "druecken";
    st.zug = st.reizer;
    st.reiz.amZug = -1;
    st.haende[st.reizer] = st.haende[st.reizer].concat(st.dabb);
    st.log.push(st.spieler[st.reizer].name + " ersteigert das Spiel mit " + st.reiz.hoechstes + " Punkten und nimmt den Dabb auf.");
    st.log = st.log.slice(-16);
  }

  function bieten(st, seat) {
    if (!st || st.phase !== "reizen") return fehler("Jetzt wird nicht gereizt.");
    if (seat !== st.reiz.amZug) return fehler("Du bist nicht am Zug.");
    if (st.reiz.aktive.indexOf(seat) < 0) return fehler("Du hast schon gepasst.");
    st.reiz.hoechstes += SCHRITT;
    st.reiz.bieter = seat;
    st.reiz.gebote.push({ sitz: seat, wert: st.reiz.hoechstes });
    st.log.push(st.spieler[seat].name + " bietet " + st.reiz.hoechstes + ".");
    if (st.reiz.aktive.length === 1) {
      starteDabb(st);
    } else {
      st.reiz.amZug = naechsterAktiver(st, seat);
      st.zug = st.reiz.amZug;
    }
    st.log = st.log.slice(-16);
    return erfolg();
  }

  function passen(st, seat) {
    if (!st || st.phase !== "reizen") return fehler("Jetzt wird nicht gereizt.");
    if (seat !== st.reiz.amZug) return fehler("Du bist nicht am Zug.");
    if (st.reiz.aktive.indexOf(seat) < 0) return fehler("Du hast schon gepasst.");
    st.reiz.aktive = st.reiz.aktive.filter(function (s) { return s !== seat; });
    st.log.push(st.spieler[seat].name + " passt.");
    if (!st.reiz.aktive.length) {
      st.log.push("Alle passen – es wird neu gegeben.");
      neueGeben(st, { leise: true });
      st.log = ["Runde " + st.runde + ": Alle passen (eingepasst), neu gegeben. Geber " + st.spieler[st.geber].name + "."];
      return erfolg({ eingepasst: true });
    }
    if (st.reiz.aktive.length === 1 && st.reiz.bieter === st.reiz.aktive[0]) {
      starteDabb(st);
      return erfolg({ reizer: st.reizer });
    }
    st.reiz.amZug = naechsterAktiver(st, seat);
    st.zug = st.reiz.amZug;
    st.log = st.log.slice(-16);
    return erfolg();
  }

  function druecken(st, seat, kartenIds) {
    if (!st || st.phase !== "druecken") return fehler("Jetzt wird nicht gedrückt.");
    if (seat !== st.reizer) return fehler("Nur der Spielmacher drückt.");
    if (!Array.isArray(kartenIds) || kartenIds.length !== DABB) return fehler("Es müssen genau vier Karten gedrückt werden.");
    var hand = st.haende[seat].slice();
    var ids = [];
    for (var i = 0; i < kartenIds.length; i++) {
      var id = String(kartenIds[i]);
      if (ids.indexOf(id) >= 0) return fehler("Eine Karte kann nicht doppelt gedrückt werden.");
      ids.push(id);
    }
    var gewaehlt = [];
    for (var j = 0; j < ids.length; j++) {
      var k = hand.find(function (c) { return c.id === ids[j]; });
      if (!k) return fehler("Diese Karte hast du nicht auf der Hand.");
      gewaehlt.push(k);
    }
    /* Der Dabb ist bereits auf der Hand (15 Karten); die vier gedrückten gehen ab. */
    var rest = hand.filter(function (c) { return ids.indexOf(c.id) < 0; });
    if (rest.length !== HANDKARTEN) return fehler("Nach dem Drücken müssen elf Karten bleiben.");
    st.haende[seat] = rest;
    st.gedrueckt = gewaehlt;
    st.phase = "trumpf";
    st.zug = seat;
    st.log.push(st.spieler[seat].name + " drückt vier Karten und wählt den Trumpf.");
    st.log = st.log.slice(-16);
    return erfolg();
  }

  function trumpfSagen(st, seat, farbe) {
    if (!st || st.phase !== "trumpf") return fehler("Jetzt wird kein Trumpf gewählt.");
    if (seat !== st.reizer) return fehler("Nur der Spielmacher wählt den Trumpf.");
    farbe = String(farbe || "").toLowerCase();
    if (FARBEN.indexOf(farbe) < 0) return fehler("Unbekannte Trumpffarbe.");
    st.trumpf = farbe;
    st.meldungen = [];
    for (var i = 0; i < SPIELER; i++) {
      var m = meldungenFuerHand(st.haende[i], st.trumpf);
      st.meldungen.push({ sitz: i, name: st.spieler[i].name, punkte: m.punkte, teile: m.teile, details: m.details });
    }
    st.phase = "spiel";
    st.zug = st.vorhand;
    st.stich = [];
    st.stichNr = 1;
    st.log.push(st.spieler[st.reizer].name + " wählt Trumpf " + FARBE_TEXT[st.trumpf] + ". Vorhand " + st.spieler[st.vorhand].name + " spielt aus.");
    st.log = st.log.slice(-16);
    return erfolg();
  }

  function erlaubteKarten(st, seat) {
    if (!st || st.phase !== "spiel") return [];
    var hand = st.haende[seat] || [];
    if (!st.stich.length) return hand.map(function (k) { return k.id; });
    var lead = st.stich[0].karte.farbe;
    var leadIstTrumpf = lead === st.trumpf;
    function gleicheFarbe(k) { return k.farbe === lead; }
    function istTrumpf(k) { return k.farbe === st.trumpf; }
    function schlaegt(k) {
      var test = st.stich.concat([{ sitz: seat, karte: k }]);
      return stichGewinner(test, st.trumpf) === seat;
    }
    var kandidaten;
    var inFarbe = hand.filter(gleicheFarbe);
    if (inFarbe.length) {
      kandidaten = inFarbe;
    } else if (!leadIstTrumpf) {
      var trumps = hand.filter(istTrumpf);
      kandidaten = trumps.length ? trumps : hand.slice();
    } else {
      kandidaten = hand.slice();
    }
    var stecher = kandidaten.filter(schlaegt);
    if (stecher.length) return stecher.map(function (k) { return k.id; });
    return kandidaten.map(function (k) { return k.id; });
  }

  function karteSpielen(st, seat, karteId) {
    if (!st || st.phase !== "spiel") return fehler("Jetzt wird keine Karte gespielt.");
    if (seat !== st.zug) return fehler("Du bist nicht am Zug.");
    var hand = st.haende[seat] || [];
    var karte = hand.find(function (k) { return k.id === karteId; });
    if (!karte) return fehler("Diese Karte hast du nicht auf der Hand.");
    var erlaubt = erlaubteKarten(st, seat);
    if (erlaubt.indexOf(karteId) < 0) return fehler("Du musst bedienen (Farbe, Trumpf oder überbieten).");
    st.haende[seat] = hand.filter(function (k) { return k.id !== karteId; });
    st.stich.push({ sitz: seat, karte: kopiereKarte(karte) });
    if (st.stich.length < SPIELER) {
      st.zug = (seat + 1) % SPIELER;
      return erfolg();
    }
    var gewinner = stichGewinner(st.stich, st.trumpf);
    var team = teamVon(gewinner);
    var punkte = stichAugen(st.stich);
    var letzter = st.stichNr >= STICHE;
    if (letzter) punkte += LETZTER_STICH;
    st.sticheTeam[team]++;
    st.sticheSitze[gewinner]++;
    st.augenTeam[team] += punkte;
    st.augenSitze[gewinner] += punkte;
    st.letzterStich = {
      nr: st.stichNr, gewinner: gewinner, punkte: punkte,
      karten: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; })
    };
    st.log.push("Stich " + st.stichNr + ": " + st.spieler[gewinner].name + " gewinnt " + punkte + " Augen.");
    st.log = st.log.slice(-16);
    st.stich = [];
    if (letzter) {
      st.stichNr = STICHE + 1;
      beendeHand(st);
    } else {
      st.stichNr++;
      st.zug = gewinner;
    }
    return erfolg({ stichGewinner: gewinner });
  }

  function beendeHand(st) {
    var teamPunkte = [0, 0];
    var meldTeam = [0, 0];
    var meldSpieler = [];
    var i;
    for (i = 0; i < SPIELER; i++) {
      var m = st.meldungen && st.meldungen[i] ? st.meldungen[i] : { punkte: 0, teile: [], details: [] };
      var zaehlt = (st.sticheSitze[i] || 0) >= 1;
      var gutschrift = zaehlt ? m.punkte : 0;
      var t = teamVon(i);
      meldTeam[t] += gutschrift;
      teamPunkte[t] += gutschrift;
      meldSpieler.push({
        sitz: i, name: st.spieler[i].name, punkte: m.punkte, zaehlt: zaehlt,
        gutschrift: gutschrift, teile: m.teile.slice(), details: m.details.map(function (d) {
          return { art: d.art, name: d.name, punkte: d.punkte };
        })
      });
    }
    teamPunkte[0] += st.augenTeam[0];
    teamPunkte[1] += st.augenTeam[1];
    var reizerTeam = st.reizerTeam;
    var gedruecktPunkte = (st.gedrueckt || []).reduce(function (a, k) { return a + augen(k); }, 0);
    teamPunkte[reizerTeam] += gedruecktPunkte;
    var gebot = st.reiz.hoechstes;
    var gemacht = teamPunkte[reizerTeam] >= gebot;
    var standVor = st.stand.slice();
    var stand = standVor.slice();
    if (gemacht) stand[reizerTeam] += teamPunkte[reizerTeam];
    else stand[reizerTeam] -= 2 * gebot;
    stand[1 - reizerTeam] += teamPunkte[1 - reizerTeam];
    var beendet = false;
    var siegerTeam = null;
    if (stand[reizerTeam] >= st.ziel) { beendet = true; siegerTeam = reizerTeam; }
    else if (stand[1 - reizerTeam] >= st.ziel) { beendet = true; siegerTeam = 1 - reizerTeam; }
    st.stand = stand;
    st.ergebnis = {
      runde: st.runde, reizer: st.reizer, reizerName: st.spieler[st.reizer].name, reizerTeam: reizerTeam,
      gebot: gebot, gemacht: gemacht, punkteTeam: teamPunkte, augenTeam: st.augenTeam.slice(),
      meldungenTeam: meldTeam, meldungenSpieler: meldSpieler,
      sticheTeam: st.sticheTeam.slice(), sticheSitze: st.sticheSitze.slice(),
      letzterStich: st.letzterStich, trumpf: st.trumpf, trumpfName: trumpfName(st.trumpf),
      gedrueckt: kopiereKarten(st.gedrueckt), gedruecktPunkte: gedruecktPunkte,
      standVor: standVor, standNachher: stand.slice(), beendet: beendet, siegerTeam: siegerTeam,
      ziel: st.ziel, abzug: gemacht ? 0 : -2 * gebot
    };
    st.phase = beendet ? "ende" : "hand";
    st.zug = -1;
    st.log.push("Runde " + st.runde + " beendet: " + TEAM_NAME[reizerTeam] + " " + (gemacht ? "erreicht" : "verfehlt") + " das Gebot " + gebot + ".");
    st.log = st.log.slice(-16);
    if (st.verlauf) st.verlauf.push({ runde: st.runde, reizerTeam: reizerTeam, gebot: gebot, gemacht: gemacht, punkteTeam: teamPunkte.slice(), stand: stand.slice() });
    return erfolg();
  }

  function naechsteRunde(st) {
    if (!st || st.phase !== "hand") return fehler("Die Runde ist noch nicht beendet.");
    neueGeben(st);
    return erfolg();
  }

  function sicht(st, sitz) {
    if (!st) return null;
    sitz = Number(sitz);
    if (!(sitz >= 0 && sitz < SPIELER)) sitz = 0;
    var phase = st.phase;
    var spieler = st.spieler.map(function (p, i) {
      return {
        sitz: i, name: p.name, bot: !!p.bot, stufe: p.stufe, team: p.team,
        handAnzahl: (st.haende[i] || []).length,
        istGeber: i === st.geber, istVorhand: i === st.vorhand, istReizer: i === st.reizer
      };
    });
    var sichtbarDabb = st.reizer !== null && phase !== "reizen";
    var meldungen = [];
    if (st.meldungen) {
      meldungen = st.meldungen.map(function (m) {
        return {
          sitz: m.sitz, name: m.name, punkte: m.punkte, teile: m.teile.slice(),
          zaehlt: (st.sticheSitze[m.sitz] || 0) >= 1
        };
      });
    }
    var zug = -1;
    if (phase === "reizen") zug = st.reiz ? st.reiz.amZug : -1;
    else if (phase === "druecken" || phase === "trumpf") zug = st.reizer;
    else if (phase === "spiel") zug = st.zug;
    return {
      runde: st.runde, phase: phase, ziel: st.ziel, geber: st.geber, vorhand: st.vorhand,
      sitz: sitz, team: teamVon(sitz), partner: partnerVon(sitz), zug: zug,
      reizer: st.reizer, reizerTeam: st.reizerTeam,
      trumpf: st.trumpf, trumpfName: trumpfName(st.trumpf),
      reiz: st.reiz ? {
        hoechstes: st.reiz.hoechstes, bieter: st.reiz.bieter, amZug: st.reiz.amZug,
        aktive: st.reiz.aktive.slice(), gebote: st.reiz.gebote.map(function (g) { return { sitz: g.sitz, wert: g.wert }; })
      } : null,
      darfReizen: phase === "reizen" && st.reiz && st.reiz.amZug === sitz,
      darfDruecken: phase === "druecken" && st.reizer === sitz,
      darfTrumpf: phase === "trumpf" && st.reizer === sitz,
      spieler: spieler,
      hand: kopiereKarten(st.haende[sitz] || []),
      dabb: sichtbarDabb ? kopiereKarten(st.dabb) : [],
      dabbAnzahl: st.dabb.length,
      gedruecktAnzahl: phase === "spiel" || phase === "hand" || phase === "ende" ? (st.gedrueckt || []).length : 0,
      erlaubt: phase === "spiel" && st.zug === sitz ? erlaubteKarten(st, sitz) : [],
      stich: st.stich.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; }),
      stichNr: st.stichNr, sticheTeam: st.sticheTeam.slice(), sticheSitze: st.sticheSitze.slice(),
      augenTeam: st.augenTeam.slice(),
      letzterStich: st.letzterStich ? {
        nr: st.letzterStich.nr, gewinner: st.letzterStich.gewinner, punkte: st.letzterStich.punkte,
        karten: st.letzterStich.karten.map(function (x) { return { sitz: x.sitz, karte: kopiereKarte(x.karte) }; })
      } : null,
      meldungen: meldungen,
      stand: st.stand.slice(), ergebnis: st.ergebnis, verlauf: (st.verlauf || []).slice(),
      log: (st.log || []).slice(-14)
    };
  }

  return {
    FARBEN: FARBEN, FARBE_TEXT: FARBE_TEXT, FARBE_KURZ: FARBE_KURZ, FARBE_ROT: FARBE_ROT,
    WERTE: WERTE, WERT_TEXT: WERT_TEXT, WERT_NAME: WERT_NAME, AUGEN: AUGEN, RANG: RANG, stichKraft: stichKraft,
    SITZ_NAME: SITZ_NAME, TEAM_NAME: TEAM_NAME, TEAM_KURZ: TEAM_KURZ, BOT_NAMEN: BOT_NAMEN,
    SPIELER: SPIELER, HANDKARTEN: HANDKARTEN, DABB: DABB, STICHE: STICHE, LETZTER_STICH: LETZTER_STICH,
    MINDESTGEBOT: MINDESTGEBOT, SCHRITT: SCHRITT, ZIELE: ZIELE, START_ZIEL: START_ZIEL,
    teamVon: teamVon, partnerVon: partnerVon, linksVon: linksVon,
    kopiereKarte: kopiereKarte, kopiereKarten: kopiereKarten,
    augen: augen, kartenName: kartenName, kartenKurz: kartenKurz, trumpfName: trumpfName, escapeHtml: escapeHtml,
    neuesDeck: neuesDeck, mischen: mischen, sortiereHand: sortiereHand,
    stichGewinner: stichGewinner, stichAugen: stichAugen,
    meldungenFuerHand: meldungenFuerHand,
    neuesSpiel: neuesSpiel, neueGeben: neueGeben, naechsteRunde: naechsteRunde,
    bieten: bieten, passen: passen, druecken: druecken, trumpfSagen: trumpfSagen,
    erlaubteKarten: erlaubteKarten, karteSpielen: karteSpielen,
    beendeHand: beendeHand, sicht: sicht
  };
});
