/* TrashyGecko Würfelspiele – gemeinsamer Rahmen.
   ---------------------------------------------------------------------------
   Hier steckt die Oberfläche: Spieler, Zugwechsel, Würfelbild, Tasten, Punkte,
   Verlauf, Neustart. Die Regeln jedes Spiels liegen in einer eigenen Datei
   unter spiele/ und melden sich mit TGW.anmelden({...}) an.

   Ein Regelmodul liefert:
     id, titel, unter, regeln:[...], spieler:{min,max,standard}, varianten:[{id,text}]
     start(z)                 – Anfangszustand füllen (Spieler sind schon da)
     sicht(z)                 – was angezeigt wird (siehe zeichne)
     aktion(z, art, daten)    – "wurf" | "weiter" | "waehlen" | eigener Artname

   Für wiederkehrende Abläufe gibt es zwei Spiel-Bausteine weiter unten im
   selben Skript: TGW.plusMinusRunden (vier Würfel, einige davon rot) und
   TGW.wurfDannWahl (würfeln, dann eine Möglichkeit wählen). Sie stehen hier,
   weil rahmen.js das einzige Skript ist, das jede Seite vor ihrem Regelmodul
   lädt.

   Der Rahmen stellt im Zustand bereit:
     z.spieler[]  {name, punkte, …eigene Felder}
     z.dran       Index des Spielers am Zug
     z.wuerfel    zuletzt gewürfelte Zahlen
     z.ende       null oder {sieger:[…], text}
     z.wurf(n)    würfelt n Zahlen, liefert sie und schreibt sie nach z.wuerfel
     z.log        Verlaufszeilen (max. 8)
   --------------------------------------------------------------------------- */
(function () {
  "use strict";

  var TGW = (window.TGW = window.TGW || { spiele: {}, reihenfolge: [] });
  TGW.anmelden = function (def) {
    TGW.spiele[def.id] = def;
    TGW.reihenfolge.push(def.id);
  };

  /* --- Zufall --------------------------------------------------------- */
  function rngAus(saat) {
    var a = saat >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  TGW.rngAus = rngAus;

  TGW.wurf = function (z, n) {
    var werte = [];
    for (var i = 0; i < n; i++) werte.push(1 + Math.floor(z.rng() * 6));
    z.wuerfel = werte;
    /* Ein Wurf, ein Klang: Die Anzahl der geworfenen Würfel bestimmt die
       Variante. Ohne geladene Soundbibliothek bleibt alles wie vorher. */
    if (typeof window.TGSound !== "undefined") {
      try { window.TGSound.wuerfel(n); } catch (e) { /* Ton ist Beiwerk */ }
    }
    return werte;
  };
  TGW.naechster = function (z) {
    z.dran = (z.dran + 1) % z.spieler.length;
  };
  TGW.sieger = function (z, indizes, text) {
    z.ende = { sieger: indizes.slice(), text: text || "" };
  };
  TGW.hoechste = function (werte) {
    var max = -Infinity;
    werte.forEach(function (w) { if (w > max) max = w; });
    var siege = [];
    werte.forEach(function (w, i) { if (w === max) siege.push(i); });
    return { max: max, siege: siege };
  };
  TGW.note = function (z, text) {
    z.log.unshift(text);
    if (z.log.length > 8) z.log.length = 8;
  };
  /* Ergebniszeile für die kurze Anzeige (Vorbild: Zehntausend). Sie gehört in
     den vorhandenen Verlauf und nennt den Nächsten ("Jetzt ist … dran.").
     Daran erkennt der Rahmen sie; ein eigenes Feld im Spielstand braucht es
     nicht – auch online kommt die Zeile mit dem normalen Stand mit. */
  TGW.meldung = function (z, text) {
    TGW.note(z, text);
  };
  /* Höchster Wert gewinnt, sobald alle fertig sind. Liefert true, wenn das
     Spiel damit entschieden ist. */
  TGW.endeNachHoechstem = function (z, feld, was) {
    if (!z.spieler.every(function (p) { return p.fertig === true; })) return false;
    var r = TGW.hoechste(z.spieler.map(feld));
    TGW.sieger(z, r.siege, (was || "Höchste Summe") + ": " + r.max);
    return true;
  };

  /* --- Spiel-Bausteine --------------------------------------------------
     Die zwei Vorlagen unten bauen ein ganzes Regelmodul; sie gehören zur
     Regel-Seite, nicht zur Oberfläche. */

  /* Vier Würfel, `minus` davon rot, über fünf Runden – die Spiele
     unterscheiden sich nur in der Zahl der Minuswürfel. */
  TGW.plusMinusRunden = function (def) {
    var RUNDEN = 5;
    var plus = 4 - def.minus;

    function wert(w) {
      var s = 0;
      for (var i = 0; i < w.length; i++) s += i < plus ? w[i] : -w[i];
      return s;
    }
    function rechnung(w) {
      return w.map(function (x, i) {
        return (i === 0 ? "" : i < plus ? " + " : " − ") + x;
      }).join("");
    }

    return {
      id: def.id,
      titel: def.titel,
      unter: def.unter,
      regeln: def.regeln,
      kurz: def.kurz,
      erklaerung: def.erklaerung,
      spieler: { min: 1, max: 6, standard: 2 },
      start: function (z) {
        z.spieler.forEach(function (p) { p.punkte = 0; p.runde = 0; p.fertig = false; p.letzte = null; });
      },
      sicht: function (z) {
        var p = z.spieler[z.dran];
        var roh = z.wuerfel || [];
        return {
          wuerfel: roh.map(function (w, i) { return { wert: w, negativ: i >= plus }; }),
          summe: roh.length === 4 ? wert(roh) : null,
          summeText: "Runde",
          hinweis: "Runde " + (p.runde + 1) + " von " + RUNDEN,
          klein: def.klein,
          knopf: { text: "Würfeln", art: "wurf" },
          spieler: z.spieler.map(function (q) {
            return {
              name: q.name,
              wert: q.punkte,
              neben: q.fertig ? "fertig" : "Runde " + (q.runde + 1) + "/" + RUNDEN
            };
          }),
          tabelle: {
            titel: "Runden",
            spalten: ["Spieler", "Letzte Runde", "Gesamt"],
            zeilen: z.spieler.map(function (q) {
              return [q.name, q.letzte === null ? "—" : (q.letzte > 0 ? "+" : "") + q.letzte, q.punkte];
            })
          }
        };
      },
      aktion: function (z, art) {
        if (art !== "wurf") return false;
        var p = z.spieler[z.dran];
        var w = z.wurf(4);
        var runde = wert(w);
        p.letzte = runde;
        p.punkte += runde;
        p.runde += 1;
        TGW.note(z, p.name + ": " + rechnung(w) + " = " + runde + " (" + p.punkte + ")");
        if (p.runde >= RUNDEN) p.fertig = true;
        if (TGW.endeNachHoechstem(z, function (q) { return q.punkte; }, "Höchste Gesamtsumme")) return;
        if (p.fertig) TGW.naechster(z);
      }
    };
  };

  /* Ein Zug in zwei Schritten: erst würfeln, dann genau eine Möglichkeit aus
     der Auswahl nehmen (Rentmeister). Das Modul liefert
     start, sicht, wahl, wurf und setze; die Aktionen heißen „wurf“ und
     „waehlen“. Die Bot-Felder des Moduls werden unverändert durchgereicht. */
  TGW.wurfDannWahl = function (def) {
    return {
      id: def.id,
      titel: def.titel,
      unter: def.unter,
      regeln: def.regeln,
      kurz: def.kurz,
      erklaerung: def.erklaerung,
      botNamen: def.botNamen,
      botNamenZiehen: def.botNamenZiehen,
      bot: def.bot,
      spieler: { min: 1, max: 6, standard: 2 },
      start: function (z) {
        def.start(z);
        z.phase = "wurf";
      },
      sicht: function (z) {
        var s = def.sicht(z);
        if (z.phase === "wurf") s.knopf = { text: "Würfeln", art: "wurf" };
        else s.auswahl = def.wahl(z);
        return s;
      },
      aktion: function (z, art, daten) {
        if (art === "wurf") {
          if (z.phase !== "wurf") return false;
          def.wurf(z);
          z.phase = "waehlen";
          return;
        }
        if (art === "waehlen") {
          if (z.phase !== "waehlen" || def.setze(z, daten) === false) return false;
          z.phase = "wurf";
          return;
        }
        return false;
      }
    };
  };

  /* --- Würfelbild ------------------------------------------------------ */
  function stilName() {
    try {
      if (window.TGStil && typeof TGStil.hole === "function") return TGStil.hole();
    } catch (e) { /* ohne Stil */ }
    return document.documentElement.getAttribute("data-stil") || "klassisch";
  }

  function wuerfelFarbe(negativ) {
    if (negativ) return "Rubin";
    return window.TGWuerfel ? TGWuerfel.stilFarbe(stilName()) : "Elfenbein";
  }

  function zeichneWuerfel(d, wert, index) {
    var c = d.querySelector("canvas.tg-w6");
    if (!c || !window.TGWuerfel) return;
    TGWuerfel.aktualisieren(c, Number(wert) || 0, wuerfelFarbe(d.classList.contains("negativ")), index || 0);
  }

  function farbenAktualisieren(wurzel) {
    if (!window.TGWuerfel) return;
    var liste = (wurzel || document).querySelectorAll(".wuerfel canvas.tg-w6");
    for (var i = 0; i < liste.length; i++) {
      var c = liste[i];
      var d = c.closest(".wuerfel");
      if (!d) continue;
      TGWuerfel.aktualisieren(c, Number(c.dataset.augen || d.dataset.wert || 0), wuerfelFarbe(d.classList.contains("negativ")), i);
    }
  }

  function wuerfelEl(wert, negativ) {
    var d = document.createElement("div");
    d.className = "wuerfel" + (negativ ? " negativ" : "");
    d.dataset.wert = String(wert || 0);
    d.setAttribute("role", "img");
    d.setAttribute("aria-label", (negativ ? "Minuswürfel " : "Würfel ") + wert);
    var c = document.createElement("canvas");
    c.className = "tg-w6";
    d.appendChild(c);
    zeichneWuerfel(d, Number(wert) || 0, 0);
    return d;
  }
  TGW.wuerfelEl = wuerfelEl;

  /* --- Zustand --------------------------------------------------------- */
  var spiel = null;      // Regelmodul
  var z = null;          // Partiezustand
  var ruhig = false;     // prefers-reduced-motion
  var el = {};           // DOM-Verweise
  var ergebnisText = null; // zuletzt gesehener oberster Verlaufseintrag
  var ergebnisTimer = null;
  var gesperrt = false;   // Tasten während der Ergebnisanzeige
  var ERGEBNIS_DAUER = 2000;
  // Letzten Würfelwurf sichtbar halten (nur Spiele mit wurfAnzeigeMs).
  var wurfHaltTimer = null;
  var wurfHaltBis = 0;
  var wurfHaltHinweis = null;
  var wurfWarteschlange = null;
  var ausstehenderStand = null;
  // Sieg-/Trostspruch aus den zentralen Connector-Listen nur einmal je Partie.
  var endeGemeldet = false;
  // Zustand der 2.0-Schnittstelle (gilt für die Spiele, die sie einbinden).
  var pausiert = false;
  var startOffen = true;
  var botModus = true;
  var botStufe = "mittel";
  var spielerAnzahl = 2;
  var botTimer = null;
  var endeAusgeloest = false;
  var seiteBereit = false;
  var seiteLoeser = null;
  var seiteVersprechen = new Promise(function (aufloesen) { seiteLoeser = aufloesen; });

  function ereignis(name, detail) {
    if (!spiel) return;
    try {
      window.dispatchEvent(new CustomEvent(spiel.id + ":" + name, { detail: detail || {} }));
    } catch (e) { /* ein älterer Browser ohne CustomEvent stoppt das Spiel nicht */ }
  }
  function kopie(wert) { return JSON.parse(JSON.stringify(wert)); }

  function neuerZustand(namen, varianten, saat) {
    var zustand = {
      spieler: namen.map(function (n) { return { name: n, punkte: 0, bot: false, stufe: "" }; }),
      dran: 0,
      wuerfel: [],
      ende: null,
      log: [],
      tick: 0,
      botModus: false,
      botStufe: "",
      varianten: varianten || {},
      rng: rngAus(saat)
    };
    zustand.wurf = function (n) { return TGW.wurf(zustand, n); };
    return zustand;
  }

  /* --- Start der Partie ------------------------------------------------ */
  function variantenAusFeld() {
    var werte = {};
    var felder = el.varianten.querySelectorAll("input[type=checkbox]");
    for (var i = 0; i < felder.length; i++) werte[felder[i].value] = felder[i].checked;
    return werte;
  }

  function spielerGrenzen() {
    var s = (spiel && spiel.spieler) || {};
    return { min: s.min || 1, max: s.max || 6 };
  }

  /* Automatische Namen: Der Mensch kommt aus dem Connector (URL-Parameter
     oder gespeicherte Spieleridentität), Bots aus der Bot-Bibliothek des
     Spiels, am Gerät heißen alle Spieler 1, 2, 3 … */
  function istPlatzhalterName(wert) {
    return /^(Bot|Computer|Spieler|Gegner)\s*\d*$/i.test(String(wert || "").trim());
  }

  function connectorName(fallback) {
    var name = "";
    if (window.TGBotNamen && TGBotNamen.connectorName) {
      name = TGBotNamen.connectorName("");
    } else {
      try {
        var q = new URLSearchParams(window.location.search).get("name");
        if (q) name = q;
      } catch (e) { /* ohne URLSearchParams bleibt der Speicher */ }
      if (!name) { try { name = sessionStorage.getItem("tg-player-name") || ""; } catch (e) { /* egal */ } }
      if (!name) { try { name = localStorage.getItem("tg-player-name") || ""; } catch (e) { /* egal */ } }
      name = String(name || "").trim();
    }
    if (name) return name;
    return fallback === undefined ? "Du" : fallback;
  }

  /* Bots bekommen ihre Namen ausschließlich aus der gemeinsamen
     Namensbibliothek (spiel.botNamenZiehen bzw. window.TGBotNamen), nie
     Platzhalter wie „Bot 1“. Namen sind je Partie eindeutig und nie der
     Name des Menschen. */
  function botNamenFuer(anzahl, mensch) {
    var namen = [];
    var belegt = [String(mensch || "").trim().toLowerCase()];
    if (spiel && spiel.botNamenZiehen) {
      try { namen = spiel.botNamenZiehen(anzahl, [mensch]) || []; } catch (e) { namen = []; }
    }
    var sauber = [];
    for (var i = 0; i < namen.length; i++) {
      var n = String(namen[i] || "").trim();
      var k = n.toLowerCase();
      if (!n || istPlatzhalterName(n) || belegt.indexOf(k) >= 0) continue;
      belegt.push(k);
      sauber.push(n);
    }
    if (sauber.length < anzahl && window.TGBotNamen && TGBotNamen.ziehen) {
      var rest = TGBotNamen.ziehen(anzahl - sauber.length, belegt) || [];
      for (var j = 0; j < rest.length; j++) {
        var r = String(rest[j] || "").trim();
        if (!r || istPlatzhalterName(r) || belegt.indexOf(r.toLowerCase()) >= 0) continue;
        belegt.push(r.toLowerCase());
        sauber.push(r);
      }
    }
    return sauber.slice(0, Math.max(0, anzahl));
  }

  function anzahlBegrenzen(wert) {
    var g = spielerGrenzen();
    var minimum = botModus ? Math.max(2, g.min) : g.min;
    var n = parseInt(wert, 10);
    if (!n || n < minimum) n = minimum;
    if (n > g.max) n = g.max;
    return n;
  }

  function startAnzeigeAktualisieren() {
    var g = spielerGrenzen();
    var minimum = botModus ? Math.max(2, g.min) : g.min;
    spielerAnzahl = anzahlBegrenzen(spielerAnzahl);
    if (el.anzahlWert) el.anzahlWert.textContent = String(spielerAnzahl);
    if (el.anzahlMinus) el.anzahlMinus.disabled = spielerAnzahl <= minimum;
    if (el.anzahlPlus) el.anzahlPlus.disabled = spielerAnzahl >= g.max;
  }

  function setzeBotModus(an) {
    botModus = !!an;
    if (el.stufe) el.stufe.hidden = !botModus;
    if (el.botKnopf) el.botKnopf.setAttribute("aria-pressed", botModus ? "true" : "false");
    if (el.lokalKnopf) el.lokalKnopf.setAttribute("aria-pressed", botModus ? "false" : "true");
    startAnzeigeAktualisieren();
  }

  function spielerNamenFuerStart() {
    spielerAnzahl = anzahlBegrenzen(spielerAnzahl);
    if (botModus) {
      var mensch = connectorName();
      return [mensch].concat(botNamenFuer(spielerAnzahl - 1, mensch));
    }
    var namen = [];
    var conn = connectorName("");
    for (var i = 0; i < spielerAnzahl; i++) {
      namen.push(i === 0 && conn && !istPlatzhalterName(conn) ? conn : "Spieler " + (i + 1));
    }
    return namen;
  }

  function starteNeuePartie() {
    if (!z || !z.spieler || !z.spieler.length) {
      starteMit(spielerNamenFuerStart(), variantenAusFeld(), botModus ? { stufe: botStufe, anzahl: Math.max(1, spielerAnzahl - 1) } : null);
      return;
    }
    var namen = z.spieler.map(function (p) { return p.name; });
    var botDaten = null;
    if (z.botModus) {
      var mensch = namen[0] || connectorName();
      var vorhandeneBots = namen.slice(1).filter(function (n) {
        return n && !istPlatzhalterName(n);
      });
      var bots = vorhandeneBots.length === Math.max(0, namen.length - 1)
        ? vorhandeneBots : botNamenFuer(Math.max(0, namen.length - 1), mensch);
      namen = [mensch].concat(bots);
      botDaten = { stufe: z.botStufe || botStufe, anzahl: bots.length };
    }
    starteMit(namen, z.varianten || {}, botDaten);
  }

  function starteMit(namen, varianten, botDaten) {
    clearTimeout(botTimer);
    botTimer = null;
    if (Array.isArray(namen)) {
      namen = namen.map(function (n) { return String(n == null ? "" : n).trim(); });
      var connName = connectorName("");
      for (var si = 0; si < namen.length; si++) {
        if (si === 0 && connName && (!namen[si] || istPlatzhalterName(namen[si]))) namen[si] = connName;
        else if (!namen[si]) namen[si] = "Spieler " + (si + 1);
      }
    }
    var grenzen = spielerGrenzen();
    if (Array.isArray(namen) && namen.length >= grenzen.min && namen.length <= grenzen.max) {
      spielerAnzahl = namen.length;
    }
    ergebnisText = null;
    endeGemeldet = false;
    endeAusgeloest = false;
    pausiert = false;
    gesperrt = false;
    startOffen = false;
    clearTimeout(wurfHaltTimer);
    wurfHaltTimer = null;
    wurfHaltBis = 0;
    wurfHaltHinweis = null;
    wurfWarteschlange = null;
    ausstehenderStand = null;
    if (ergebnisTimer) { clearTimeout(ergebnisTimer); ergebnisTimer = null; }
    var altBand = document.getElementById("tg-ergebnis");
    if (altBand) altBand.hidden = true;
    z = neuerZustand(namen, varianten || {}, (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
    if (botDaten) {
      z.botModus = true;
      z.botStufe = botDaten.stufe || "mittel";
      var belegtBots = [String(z.spieler[0] ? z.spieler[0].name : "").trim().toLowerCase()];
      z.spieler.forEach(function (p, i) {
        p.bot = i > 0;
        p.stufe = p.bot ? z.botStufe : "";
        if (p.bot) {
          var k = String(p.name || "").trim().toLowerCase();
          if (!p.name || istPlatzhalterName(p.name) || belegtBots.indexOf(k) >= 0) {
            var ersatz = (window.TGBotNamen && TGBotNamen.ziehen) ? TGBotNamen.ziehen(1, belegtBots)[0] : "";
            if (ersatz) p.name = ersatz;
          }
          belegtBots.push(String(p.name || "").trim().toLowerCase());
        }
      });
    }
    spiel.start(z);
    el.einrichten.hidden = true;
    el.tafel.hidden = false;
    if (el.fussNeu) el.fussNeu.hidden = false;
    zeichne();
  }

  function startePartie() {
    var namen = spielerNamenFuerStart();
    var botDaten = null;
    if (botModus) {
      botDaten = { stufe: botStufe, anzahl: Math.max(1, namen.length - 1) };
    }
    starteMit(namen, variantenAusFeld(), botDaten);
  }

  /* --- Letzten Würfelwurf halten ---------------------------------------
     Spiele mit `wurfAnzeigeMs` (Fenster würfeln: 1500 ms) zeigen die
     tatsächlich gewürfelten Augen mindestens so lange. Solange die Anzeige
     läuft, wird keine Aktion ausgeführt und kein neuer Stand gezeichnet;
     Klicks und Bot-Züge werden gemerkt und danach nachgeholt. Andere Spiele
     setzen das Feld nicht und bleiben unverändert. */
  function wurfAnzeigeMs() {
    return spiel && typeof spiel.wurfAnzeigeMs === "number" ? spiel.wurfAnzeigeMs : 0;
  }
  function wurfHaltAktiv() {
    return wurfAnzeigeMs() > 0 && wurfHaltBis > Date.now();
  }
  function wurfHaltStarten(hinweis) {
    var dauer = wurfAnzeigeMs();
    if (!dauer) return;
    clearTimeout(wurfHaltTimer);
    wurfHaltHinweis = hinweis || null;
    wurfHaltBis = Date.now() + dauer;
    wurfHaltTimer = setTimeout(wurfHaltBeenden, dauer);
  }
  function wurfWarteschlangeLeeren() {
    if (gesperrt || pausiert || wurfHaltAktiv()) return;
    var auftrag = wurfWarteschlange;
    if (!auftrag) return;
    wurfWarteschlange = null;
    druecken(auftrag.art, auftrag.daten);
  }
  function wurfHaltBeenden() {
    wurfHaltTimer = null;
    if (!z) {
      wurfHaltBis = 0;
      wurfHaltHinweis = null;
      return;
    }
    if (wurfHaltBis > Date.now()) {
      wurfHaltTimer = setTimeout(wurfHaltBeenden, wurfHaltBis - Date.now());
      return;
    }
    var stand = ausstehenderStand;
    ausstehenderStand = null;
    wurfHaltBis = 0;
    wurfHaltHinweis = null;
    if (stand && standKennung(stand) !== standKennung(z)) {
      setzeStandAnwenden(stand);
      if (wurfHaltAktiv()) return;   // der nachgeholte Stand war ein neuer Wurf
    } else if (el.tafel && !el.tafel.hidden) {
      zeichne();
    }
    wurfWarteschlangeLeeren();
  }
  function standKennung(wert) {
    if (!wert) return "";
    return JSON.stringify([
      wert.dran,
      wert.wuerfel || [],
      (wert.spieler || []).map(function (q) {
        return [q.name, q.punkte, q.wuerfe === undefined ? null : q.wuerfe];
      }),
      (wert.log || []).slice(0, 1),
      wert.ende || null,
      wert.fensterVariante || ""
    ]);
  }
  function istNeuerWurf(alt, neu) {
    if (!alt || !neu) return false;
    var w = neu.wuerfel || [];
    if (w.length !== 3) return false;
    var aw = alt.wuerfel || [];
    if (aw.join(",") !== w.join(",")) return true;
    if (alt.dran !== neu.dran) return true;
    var ap = (alt.spieler || [])[neu.dran] || {};
    var np = (neu.spieler || [])[neu.dran] || {};
    if (ap.wuerfe !== np.wuerfe) return true;
    if (((alt.log && alt.log[0]) || "") !== ((neu.log && neu.log[0]) || "")) return true;
    return false;
  }
  function setzeStandAnwenden(zustand) {
    if (!zustand) return;
    var alt = z;
    /* Online kommt der Wurf mit dem Serverstand: neue Zahlen bedeuten einen
       neuen Wurf. Die Bibliothek schluckt doppelte Rufe derselben Anzahl, ein
       eigener Wurf klingt deshalb trotzdem nur einmal. */
    var vorher = z && z.wuerfel ? z.wuerfel.join(",") : "";
    z = zustand;
    var nachher = z.wuerfel ? z.wuerfel.join(",") : "";
    if (nachher && nachher !== vorher && typeof window.TGSound !== "undefined") {
      try { window.TGSound.wuerfel(z.wuerfel.length); } catch (e) { /* Ton ist Beiwerk */ }
    }
    if (el.einrichten) el.einrichten.hidden = true;
    if (el.tafel) el.tafel.hidden = false;
    if (wurfAnzeigeMs() > 0 && istNeuerWurf(alt, z)) {
      var werfer = alt.dran;
      var pw = z.spieler && z.spieler[werfer];
      var zugEndete = z.dran !== werfer || !pw || pw.wuerfe === 0;
      wurfHaltStarten(zugEndete && pw ? "Wurf 3 von 3 · " + pw.punkte + " Punkte" : null);
    }
    zeichne();
  }

  /* --- Zeichnen -------------------------------------------------------- */
  function zeichne() {
    if (!z) return;   // eine laufende Würfelanimation darf nach Startbildschirm/Neu nicht zeichnen
    var s = spiel.sicht(z) || {};
    if (wurfHaltAktiv() && wurfHaltHinweis) s.hinweis = wurfHaltHinweis;

    /* Spielerleiste */
    el.spieler.innerHTML = "";
    var anzeige = s.spieler || z.spieler.map(function (p) {
      return { name: p.name, wert: p.punkte, neben: "" };
    });
    anzeige.forEach(function (eintrag, i) {
      var d = document.createElement("div");
      d.className = "spieler" + (i === z.dran && !z.ende ? " aktiv" : "");
      var kopf = document.createElement("div");
      kopf.className = "name";
      var n = document.createElement("span");
      n.textContent = eintrag.name != null ? eintrag.name : (z.spieler[i] ? z.spieler[i].name : "");
      var jetzt = document.createElement("span");
      jetzt.className = "jetzt";
      jetzt.textContent = i === z.dran && !z.ende ? "am Zug" : "";
      kopf.append(n, jetzt);
      var wert = document.createElement("div");
      wert.className = "wert";
      wert.textContent = eintrag.wert != null ? eintrag.wert : "";
      var neben = document.createElement("div");
      neben.className = "neben";
      neben.textContent = eintrag.neben || "";
      d.append(kopf, wert, neben);
      el.spieler.appendChild(d);
    });

    /* Würfel */
    el.wuerfel.innerHTML = "";
    (s.wuerfel || []).forEach(function (w, i) {
      var ding = typeof w === "object" && w !== null;
      var d = wuerfelEl(ding ? w.wert : w, ding && w.negativ);
      if (ding && w.waehlbar) {
        d.classList.add("waehlbar");
        if (w.gewaehlt) d.classList.add("gewaehlt");
        d.setAttribute("role", "button");
        d.tabIndex = 0;
        d.setAttribute("aria-pressed", w.gewaehlt ? "true" : "false");
        d.addEventListener("click", function () { druecken("wuerfel", { index: i }); });
        d.addEventListener("keydown", function (ereignis) {
          if (ereignis.code === "Enter" || ereignis.code === "Space") {
            ereignis.preventDefault();
            druecken("wuerfel", { index: i });
          }
        });
      }
      el.wuerfel.appendChild(d);
    });
    if (s.summe != null) {
      var summe = document.createElement("div");
      summe.className = "wurf-summe";
      summe.innerHTML = "<b></b><span></span>";
      summe.querySelector("b").textContent = s.summe;
      summe.querySelector("span").textContent = s.summeText || "Summe";
      el.wuerfel.appendChild(summe);
    }

    /* Hinweis */
    el.hinweis.innerHTML = "";
    var gross = document.createElement("div");
    gross.className = "gross";
    gross.textContent = s.hinweis || "";
    el.hinweis.appendChild(gross);
    if (s.klein) {
      var klein = document.createElement("div");
      klein.className = "klein";
      klein.textContent = s.klein;
      el.hinweis.appendChild(klein);
    }

    /* Tasten */
    /* Online darf nur handeln, wer am Zug ist. Die Knöpfe bleiben sichtbar,
       sind aber gesperrt – der Server lehnt fremde Züge ohnehin ab. */
    var nichtDran = !!(z && !z.ende && TGW.online && TGW.online.binDran &&
      !TGW.online.binDran());
    el.tasten.innerHTML = "";
    function taste(knopf, klasse) {
      if (!knopf) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "knopf " + (klasse || "");
      b.textContent = knopf.text;
      b.disabled = knopf.an === false || nichtDran;
      if (nichtDran) b.title = "Du bist nicht am Zug.";
      b.addEventListener("click", function () { druecken(knopf.art, knopf.daten); });
      el.tasten.appendChild(b);
    }
    if (z.ende) {
      var neu = { text: "Neues Spiel", art: "neu" };
      taste(neu, "haupt");
    } else {
      taste(s.knopf, "haupt");
      taste(s.knopf2, "");
      (s.auswahl || []).forEach(function (wahl) { taste(wahl, "wahl"); });
    }

    /* Leisten (Zahlen zum Abstreichen) */
    el.leisten.innerHTML = "";
    (s.leisten || []).forEach(function (leiste) {
      var box = document.createElement("div");
      box.className = "leiste";
      var t = document.createElement("div");
      t.className = "titel";
      t.textContent = leiste.titel;
      var reihe = document.createElement("div");
      reihe.className = "zahlen";
      (leiste.zahlen || []).forEach(function (zahl) {
        var w = document.createElement("span");
        w.className = "zahl" + (zahl.aus ? " aus" : "") + (zahl.frisch ? " frisch" : "");
        w.textContent = zahl.wert;
        reihe.appendChild(w);
      });
      box.append(t, reihe);
      el.leisten.appendChild(box);
    });

    /* Tabelle */
    el.tabelle.innerHTML = "";
    if (s.tabelle) {
      var tabelle = document.createElement("table");
      tabelle.className = "tabelle";
      if (s.tabelle.titel) {
        var cap = document.createElement("caption");
        cap.textContent = s.tabelle.titel;
        tabelle.appendChild(cap);
      }
      var thead = document.createElement("thead");
      var trh = document.createElement("tr");
      (s.tabelle.spalten || []).forEach(function (spalte, i) {
        var th = document.createElement("th");
        th.textContent = spalte;
        if (i > 0) th.className = "zahl-spalte";
        trh.appendChild(th);
      });
      thead.appendChild(trh);
      tabelle.appendChild(thead);
      var tbody = document.createElement("tbody");
      (s.tabelle.zeilen || []).forEach(function (zeile, i) {
        var tr = document.createElement("tr");
        if (i === z.dran && !z.ende) tr.className = "dran";
        zeile.forEach(function (wert, j) {
          var td = document.createElement(j === 0 ? "th" : "td");
          td.textContent = wert;
          if (j > 0) td.className = "zahl-spalte";
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      tabelle.appendChild(tbody);
      el.tabelle.appendChild(tabelle);
    }

    /* Sieg */
    el.sieg.innerHTML = "";
    if (z.ende) {
      var kasten = document.createElement("div");
      kasten.className = "sieg";
      var b = document.createElement("b");
      b.textContent = z.ende.sieger.length === 1
        ? z.spieler[z.ende.sieger[0]].name + " gewinnt"
        : "Gleichstand: " + z.ende.sieger.map(function (i) { return z.spieler[i].name; }).join(", ");
      var p = document.createElement("p");
      p.textContent = z.ende.text || "";
      kasten.append(b, p);
      el.sieg.appendChild(kasten);
      if (!endeGemeldet && window.TGErgebnis) {
        endeGemeldet = true;
        TGErgebnis.gewonnen();
      }
    } else if (endeGemeldet) {
      endeGemeldet = false;
    }

    /* Verlauf */
    el.verlauf.innerHTML = "";
    (s.verlauf || z.log).forEach(function (zeile) {
      var li = document.createElement("li");
      li.textContent = zeile;
      el.verlauf.appendChild(li);
    });

    /* Ergebnis des letzten Zuges, wenn es eines zu erklären gibt. */
    zeigeErgebnis(s);

    /* Genau ein Ende je Partie – auch ohne Connector. */
    if (z && z.ende && !endeAusgeloest) {
      endeAusgeloest = true;
      ereignis("ende", {
        grund: "gewonnen",
        punkte: 0,
        level: 1,
        levelAnzahl: 1,
        tick: z.tick || 0,
        sieger: z.ende.sieger.map(function (i) { return z.spieler[i] ? z.spieler[i].name : ""; })
      });
    }
    planeBot();
  }

  /* --- Ergebnisanzeige -------------------------------------------------
     Ein Band unter den Würfeln; die gewürfelten Augen bleiben stehen. Nach
     ERGEBNIS_DAUER verschwindet es von selbst, die Tasten werden wieder frei.
     Es gibt genau einen Timer: eine neue Meldung ersetzt die alte. */
  /* Die Spiele schreiben erst das Ergebnis und hängen dann „Jetzt ist … dran.“
     an. Die Ankündigung darf deshalb im Satz stehen – sie muss aber am Ende
     stehen und mit einem Satzzeichen davor beginnen, damit ein Name wie
     „Jetzt ist“ keinen Fehlalarm auslöst. */
  var ZUGANKUENDIGUNG = /(^|[.!?]\s)Jetzt ist [^.!?]+ dran\.\s*$/;

  function zeigeErgebnis(s) {
    var log = (z && z.log) || [];
    var oben = log.length ? String(log[0] || "") : "";
    /* Der erste Stand nach dem Öffnen ist alt – nicht nachträglich zeigen. */
    if (ergebnisText === null) { ergebnisText = oben; return; }
    if (oben === ergebnisText) return;
    var alt = ergebnisText;
    ergebnisText = oben;
    /* Auch wenn danach noch eine Rundennachricht kam: die neueste
       Ergebniszeile der neuen Einträge zählt. */
    var text = "";
    for (var i = 0; i < log.length; i++) {
      if (log[i] === alt) break;
      if (ZUGANKUENDIGUNG.test(String(log[i] || ""))) {
        text = String(log[i]);
        break;
      }
    }
    if (!text) return;
    /* Ein leerer Verlauf (Spiel ohne Verlauf) bleibt verborgen. */
    if (s && Array.isArray(s.verlauf) && !s.verlauf.length) return;
    var band = document.getElementById("tg-ergebnis");
    if (!band) {
      band = document.createElement("div");
      band.id = "tg-ergebnis";
      band.setAttribute("role", "status");
      band.setAttribute("aria-live", "polite");
      band.style.cssText = "position:absolute;left:0;right:0;top:0;bottom:0;margin:0 auto;max-width:520px;" +
        "padding:6px 14px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:auto;" +
        "border-radius:12px;background:#2b1d08;color:#ffe6b8;border:1px solid #c9a24a;" +
        "font:600 16px/1.35 system-ui,-apple-system,sans-serif;text-align:center;" +
        "box-shadow:0 6px 18px rgba(0,0,0,.35)";
      el.hinweisZone.appendChild(band);
    }
    band.textContent = text;
    band.hidden = false;
    gesperrt = true;
    clearTimeout(ergebnisTimer);
    ergebnisTimer = setTimeout(function () {
      ergebnisTimer = null;
      gesperrt = false;
      var b = document.getElementById("tg-ergebnis");
      if (b) b.hidden = true;
      planeBot();
      wurfWarteschlangeLeeren();
    }, ERGEBNIS_DAUER);
  }

  /* --- Aktionen -------------------------------------------------------- */
  function druecken(art, daten) {
    /* Während der Ergebnisanzeige ruht die Bedienung – sonst würde der
       Nächste den Grund des Wechsels überspringen. */
    if (gesperrt || pausiert) return false;
    /* Solange der letzte Wurf sichtbar bleibt, wird eine Aktion nur gemerkt
       und danach ausgeführt. Die Anzeige wechselt erst nach der Haltedauer. */
    if (wurfHaltAktiv()) {
      if (!wurfWarteschlange) wurfWarteschlange = { art: art, daten: daten };
      return true;
    }
    /* Online zählt allein der Server: online.js schickt den Zug dorthin und
       zeichnet danach den Stand, den er zurückgibt. */
    if (TGW.online) { TGW.online.aktion(art, daten); return true; }
    if (art === "neu") { starteNeuePartie(); return true; }
    if (!z || z.ende) return false;
    var werfer = z.dran;
    var ergebnis = spiel.aktion(z, art, daten);
    if (ergebnis === false) return false;
    z.tick = (z.tick || 0) + 1;
    if (art === "wurf" && wurfAnzeigeMs() > 0) {
      var pw = z.spieler[werfer];
      var zugEndete = z.dran !== werfer || !pw || pw.wuerfe === 0;
      wurfHaltStarten(zugEndete && pw ? "Wurf 3 von 3 · " + pw.punkte + " Punkte" : null);
      zeichne();
      return true;
    }
    if (art === "wurf" && !ruhig) {
      animiere();          // kurz rollen lassen, dann den echten Stand zeigen
      return true;
    }
    zeichne();
    return true;
  }

  function planeBot() {
    clearTimeout(botTimer);
    botTimer = null;
    if (!z || z.ende || startOffen || pausiert || gesperrt || !z.botModus) return;
    var p = z.spieler[z.dran];
    if (!p || !p.bot) return;
    botTimer = setTimeout(function () {
      botTimer = null;
      if (!z || z.ende || startOffen || pausiert || gesperrt || !z.botModus) return;
      var s = spiel.sicht(z) || {};
      var zug = null;
      try { zug = spiel.bot ? spiel.bot(z, s) : null; } catch (e) { zug = null; }
      if (!zug) {
        if (s.knopf && s.knopf.an !== false) zug = { art: s.knopf.art, daten: s.knopf.daten };
        else if (s.auswahl && s.auswahl.length) zug = { art: s.auswahl[0].art, daten: s.auswahl[0].daten };
      }
      if (!zug) return;
      druecken(zug.art, zug.daten);
    }, 650);
  }

  function animiere() {
    var dauer = 340;
    var start = Date.now();
    var tick = setInterval(function () {
      var wuerfel = el.wuerfel.querySelectorAll(".wuerfel");
      if (!wuerfel.length || Date.now() - start > dauer) {
        clearInterval(tick);
        zeichne();
        return;
      }
      for (var i = 0; i < wuerfel.length; i++) {
        var neu = wuerfelEl(1 + Math.floor(Math.random() * 6), wuerfel[i].classList.contains("negativ"));
        neu.classList.add("rollend");
        wuerfel[i].replaceWith(neu);
        wuerfel = el.wuerfel.querySelectorAll(".wuerfel");
      }
    }, 55);
  }

  /* --- Regelblatt -------------------------------------------------------
     Ein reines Anzeigefenster: es liest nur den Spielnamen und den Text aus
     dem Regelmodul und fasst den Spielstand nicht an. */
  var ABSCHNITTE = [
    ["ziel", "Ziel"],
    ["zug", "Ein Zug"],
    ["wuerfel", "Die Würfel"],
    ["kombis", "Kombinationen"],
    ["vorrang", "Vorrang und Gleichstand"],
    ["fehlwurf", "Ungültige oder nicht wertbare Würfe"],
    ["nochmal", "Nochmal würfeln?"],
    ["sieg", "Gewinnen"],
    ["besonders", "Besonderes"]
  ];
  var regelBlatt = null;
  var regelAusloeser = null;

  function regelnOffen() { return !!(regelBlatt && !regelBlatt.hidden); }

  function regelnOeffnen(ausloeser) {
    if (!regelBlatt) return;
    regelAusloeser = ausloeser || null;
    regelBlatt.hidden = false;
    var zu = regelBlatt.querySelector(".regeln-zu");
    if (zu) zu.focus();
  }

  function regelnSchliessen() {
    if (!regelnOffen()) return;
    regelBlatt.hidden = true;
    if (regelAusloeser && regelAusloeser.focus) regelAusloeser.focus();
  }

  /* Kombinationen im Regelblatt: eine Karte je Kombination mit Würfelbild,
     kurzer Erklärung, Punkten und einem Hinweis. Die Liste kommt aus dem
     Regelmodul (erklaerung.kombis); ohne sie bleibt das Regelblatt wie bisher. */
  function regelnKombis(box, liste) {
    var karten = document.createElement("div");
    karten.className = "kombi-liste";
    liste.forEach(function (k) {
      if (!k || !k.name) return;
      var art = document.createElement("article");
      art.className = "kombi";
      var kopf = document.createElement("div");
      kopf.className = "kombi-kopf";
      var name = document.createElement("h4");
      name.textContent = k.name;
      kopf.appendChild(name);
      if (typeof k.rang === "number") {
        var rang = document.createElement("span");
        rang.className = "kombi-rang";
        rang.textContent = "Rang " + k.rang;
        kopf.appendChild(rang);
      }
      art.appendChild(kopf);
      var reihen = [];
      if (Array.isArray(k.wuerfel) && k.wuerfel.length) {
        reihen = Array.isArray(k.wuerfel[0]) ? k.wuerfel : [k.wuerfel];
      }
      reihen.forEach(function (werte) {
        var reihe = document.createElement("div");
        reihe.className = "kombi-wuerfel";
        werte.forEach(function (augen) { reihe.appendChild(wuerfelEl(augen, false)); });
        art.appendChild(reihe);
      });
      if (k.text) {
        var txt = document.createElement("p");
        txt.className = "kombi-text";
        txt.textContent = k.text;
        art.appendChild(txt);
      }
      if (k.punkte) {
        var pkt = document.createElement("p");
        pkt.className = "kombi-punkte";
        var marke = document.createElement("b");
        marke.textContent = "Punkte:";
        pkt.append(marke, document.createTextNode(" " + k.punkte));
        art.appendChild(pkt);
      }
      if (k.hinweis) {
        var hin = document.createElement("p");
        hin.className = "kombi-hinweis";
        hin.textContent = k.hinweis;
        art.appendChild(hin);
      }
      karten.appendChild(art);
    });
    box.appendChild(karten);
  }

  function baueRegeln() {
    var e = spiel.erklaerung || {};
    var schleier = document.createElement("div");
    schleier.className = "regeln-schleier";
    schleier.hidden = true;
    schleier.addEventListener("click", function (ereignis) {
      if (ereignis.target === schleier) regelnSchliessen();
    });

    var blatt = document.createElement("div");
    blatt.className = "regeln-blatt";
    blatt.setAttribute("role", "dialog");
    blatt.setAttribute("aria-modal", "true");
    blatt.setAttribute("aria-labelledby", "regeln-titel");

    var kopf = document.createElement("div");
    kopf.className = "regeln-kopf";
    var texte = document.createElement("div");
    var marke = document.createElement("marke");
    marke.textContent = "Spielregeln";
    var titel = document.createElement("h2");
    titel.id = "regeln-titel";
    titel.textContent = spiel.titel;
    texte.append(marke, titel);
    var zu = document.createElement("button");
    zu.type = "button";
    zu.className = "regeln-zu";
    zu.textContent = "Schließen";
    zu.addEventListener("click", regelnSchliessen);
    kopf.append(texte, zu);

    var inhalt = document.createElement("div");
    inhalt.className = "regeln-inhalt";
    if (spiel.kurz) {
      var intro = document.createElement("p");
      intro.className = "regeln-intro";
      intro.textContent = spiel.kurz;
      inhalt.appendChild(intro);
    }
    ABSCHNITTE.forEach(function (abschnitt) {
      var wert = e[abschnitt[0]];
      if (!wert || (Array.isArray(wert) && !wert.length)) return;
      var box = document.createElement("section");
      box.className = "regeln-abschnitt";
      var ueberschrift = document.createElement("h3");
      ueberschrift.textContent = abschnitt[1];
      box.appendChild(ueberschrift);
      if (abschnitt[0] === "kombis") {
        regelnKombis(box, Array.isArray(wert) ? wert : [wert]);
      } else {
        (Array.isArray(wert) ? wert : [wert]).forEach(function (zeile) {
          var p = document.createElement("p");
          p.textContent = zeile;
          box.appendChild(p);
        });
      }
      inhalt.appendChild(box);
    });

    var fuss = document.createElement("div");
    fuss.className = "regeln-fuss";
    var weiter = document.createElement("button");
    weiter.type = "button";
    weiter.className = "knopf";
    weiter.textContent = "Weiterspielen";
    weiter.addEventListener("click", regelnSchliessen);
    fuss.appendChild(weiter);

    blatt.append(kopf, inhalt, fuss);
    schleier.appendChild(blatt);
    document.body.appendChild(schleier);
    regelBlatt = schleier;
  }

  /* Welche Bot-Stufen das Spiel wirklich unterscheidet, steht im Regelmodul
     (`botStufen`). Ohne Angabe gelten alle drei; eine leere Liste heißt: Das
     Spiel hat keine Wahl, dann gibt es auch keinen Schalter. */
  function botStufen() {
    if (spiel && Array.isArray(spiel.botStufen)) return spiel.botStufen.slice();
    return ["leicht", "mittel", "schwer"];
  }

  /* --- Aufbau der Seite ------------------------------------------------ */
  function baueSeite() {
    var kopf = document.createElement("header");
    kopf.className = "kopf";
    kopf.innerHTML = '<div class="rahmen-kopf"><marke>TrashyGecko Würfelspiele</marke>' +
      '<h1 class="rahmen-titel"></h1><p></p></div>' +
      '<div class="zurueck"><a href="../spiele.html" data-tg-zurueck>← alle Spiele</a></div>';
    kopf.querySelector(".rahmen-titel").textContent = spiel.titel || "Würfelspiel";
    kopf.querySelector("p").textContent = spiel.unter || "";

    /* Grafikstil: keine eigene Auswahl im Spiel. Die Wahl trifft allein der
       Connector; hier wird nur die Farbe der Browserleiste mitgeführt. Die
       Ansicht selbst hängt an html[data-stil] in stil.css und rührt keinen
       Spielstand an. */
    if (window.TGStil) {
      var stilFarbe = function () {
        var meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) return;
        var farben = { klassisch: "#07140f", maedchen: "#eb7bc0", buben: "#04070b" };
        meta.setAttribute("content", farben[TGStil.hole()] || "#07140f");
      };
      TGStil.beiWechsel(stilFarbe);
      stilFarbe();
    }

    var rahmen = document.createElement("div");
    rahmen.className = "rahmen";
    rahmen.appendChild(kopf);

    /* Einrichten: nur Spielart (Gegen Bots / Am Gerät), ggf. Bot-Stufe und
       Spieleranzahl. Namen werden automatisch vergeben. */
    el.einrichten = document.createElement("section");
    el.einrichten.className = "tafel einrichten";
    el.einrichten.setAttribute("aria-label", (spiel.titel || "Würfelspiel") + " – Start");
    var titel = document.createElement("div");
    titel.className = "mini-titel";
    titel.textContent = "Spielart";
    el.einrichten.appendChild(titel);

    var modusBox = document.createElement("div");
    modusBox.className = "modus-wahl";
    modusBox.setAttribute("role", "group");
    modusBox.setAttribute("aria-label", "Spielart");
    el.botKnopf = document.createElement("button");
    el.botKnopf.type = "button";
    el.botKnopf.className = "knopf";
    el.botKnopf.textContent = "Gegen Bots";
    el.botKnopf.addEventListener("click", function () { setzeBotModus(true); });
    el.lokalKnopf = document.createElement("button");
    el.lokalKnopf.type = "button";
    el.lokalKnopf.className = "knopf";
    el.lokalKnopf.textContent = "Am Gerät";
    el.lokalKnopf.addEventListener("click", function () { setzeBotModus(false); });
    modusBox.append(el.botKnopf, el.lokalKnopf);
    el.einrichten.appendChild(modusBox);

    /* Grafikstil: die drei Ansichten Klassisch, Mädchen, Buben. Sie sind reine
       Farben und Formen aus stil.css und hängen an html[data-stil]; die Wahl
       liegt in der zentralen TGStil-Einstellung, gilt sofort für Startseite
       und Spiel und bleibt bei Neustart und erneutem Öffnen erhalten. */
    var stilWerte = ["klassisch", "maedchen", "buben"];
    var stilTexte = { klassisch: "Klassisch", maedchen: "Mädchen", buben: "Buben" };
    el.stilWahl = document.createElement("div");
    el.stilWahl.className = "rundenzahl stil-wahl";
    el.stilWahl.setAttribute("role", "group");
    el.stilWahl.setAttribute("aria-label", "Grafikstil");
    var stilLabel = document.createElement("span");
    stilLabel.textContent = "Grafikstil:";
    el.stilWahl.appendChild(stilLabel);
    el.stilKnoepfe = {};
    var zeigeStil = function (wert) {
      if (stilWerte.indexOf(wert) < 0) wert = "klassisch";
      stilWerte.forEach(function (w) {
        if (el.stilKnoepfe[w]) el.stilKnoepfe[w].setAttribute("aria-pressed", w === wert ? "true" : "false");
      });
      farbenAktualisieren(document);
    };
    stilWerte.forEach(function (wert) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "knopf";
      b.setAttribute("data-stil", wert);
      b.textContent = stilTexte[wert];
      b.addEventListener("click", function () {
        if (window.TGStil && typeof TGStil.setze === "function") {
          TGStil.setze(wert);
        } else {
          document.documentElement.dataset.stil = wert;
          zeigeStil(wert);
        }
      });
      el.stilKnoepfe[wert] = b;
      el.stilWahl.appendChild(b);
    });
    el.einrichten.appendChild(el.stilWahl);
    zeigeStil(window.TGStil ? TGStil.hole() : (document.documentElement.dataset.stil || "klassisch"));
    if (window.TGStil && typeof TGStil.beiWechsel === "function") TGStil.beiWechsel(zeigeStil);

    spielerAnzahl = spiel.spieler && spiel.spieler.standard ? spiel.spieler.standard : 2;

    /* Bot-Stufe nur, wenn das Spiel sie wirklich unterscheidet. Sonst gäbe es
       einen Schalter ohne Wirkung. */
    var stufen = botStufen();
    if (stufen.indexOf(botStufe) < 0) botStufe = stufen[0] || "";
    if (stufen.length > 1) {
      el.stufe = document.createElement("div");
      el.stufe.className = "rundenzahl stufe-wahl";
      var stufeTitel = document.createElement("span");
      stufeTitel.textContent = "Bot-Stufe:";
      stufeTitel.style.color = "var(--matt)";
      el.stufe.appendChild(stufeTitel);
      stufen.forEach(function (stufe) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "knopf";
        b.textContent = stufe.charAt(0).toUpperCase() + stufe.slice(1);
        b.setAttribute("data-stufe", stufe);
        b.addEventListener("click", function () {
          botStufe = stufe;
          el.stufe.querySelectorAll("button").forEach(function (x) {
            x.setAttribute("aria-pressed", x === b ? "true" : "false");
          });
        });
        el.stufe.appendChild(b);
      });
      el.einrichten.appendChild(el.stufe);
      el.stufe.querySelectorAll("button").forEach(function (x) {
        x.setAttribute("aria-pressed", x.getAttribute("data-stufe") === botStufe ? "true" : "false");
      });
    }

    var anzahlBox = document.createElement("div");
    anzahlBox.className = "anzahl-wahl";
    anzahlBox.setAttribute("role", "group");
    anzahlBox.setAttribute("aria-label", "Spieleranzahl");
    var anzahlLabel = document.createElement("span");
    anzahlLabel.textContent = "Spieler:";
    el.anzahlMinus = document.createElement("button");
    el.anzahlMinus.type = "button";
    el.anzahlMinus.className = "knopf zahl-knopf";
    el.anzahlMinus.textContent = "−";
    el.anzahlMinus.setAttribute("aria-label", "Einen Spieler weniger");
    el.anzahlMinus.addEventListener("click", function () {
      var g = spielerGrenzen();
      var minimum = botModus ? Math.max(2, g.min) : g.min;
      if (spielerAnzahl > minimum) {
        spielerAnzahl -= 1;
        startAnzeigeAktualisieren();
      }
    });
    el.anzahlWert = document.createElement("b");
    el.anzahlWert.className = "anzahl-wert";
    el.anzahlPlus = document.createElement("button");
    el.anzahlPlus.type = "button";
    el.anzahlPlus.className = "knopf zahl-knopf";
    el.anzahlPlus.textContent = "+";
    el.anzahlPlus.setAttribute("aria-label", "Einen Spieler mehr");
    el.anzahlPlus.addEventListener("click", function () {
      var g = spielerGrenzen();
      if (spielerAnzahl < g.max) {
        spielerAnzahl += 1;
        startAnzeigeAktualisieren();
      }
    });
    anzahlBox.append(anzahlLabel, el.anzahlMinus, el.anzahlWert, el.anzahlPlus);
    el.einrichten.appendChild(anzahlBox);

    var steuerung = document.createElement("div");
    steuerung.className = "tasten";
    steuerung.style.justifyContent = "flex-start";
    var los = document.createElement("button");
    los.type = "button";
    los.className = "knopf haupt";
    los.textContent = "Partie starten";
    los.addEventListener("click", startePartie);
    steuerung.append(los);
    el.einrichten.appendChild(steuerung);

    setzeBotModus(botModus);

    el.varianten = document.createElement("div");
    el.varianten.className = "rundenzahl";
    (spiel.varianten || []).forEach(function (variante) {
      var label = document.createElement("label");
      label.style.display = "flex";
      label.style.gap = "6px";
      label.style.alignItems = "center";
      var box = document.createElement("input");
      box.type = "checkbox";
      box.value = variante.id;
      var text = document.createElement("span");
      text.textContent = variante.text;
      label.append(box, text);
      el.varianten.appendChild(label);
    });
    if ((spiel.varianten || []).length) el.einrichten.appendChild(el.varianten);

    var regelnBox = document.createElement("details");
    regelnBox.className = "regeln";
    var summary = document.createElement("summary");
    summary.textContent = "Regeln";
    var liste = document.createElement("ol");
    (spiel.regeln || []).forEach(function (zeile) {
      var li = document.createElement("li");
      li.textContent = zeile;
      liste.appendChild(li);
    });
    regelnBox.append(summary, liste);
    el.einrichten.appendChild(regelnBox);
    rahmen.appendChild(el.einrichten);
    /* Online gibt es keine lokalen Mitspieler – online.js zeigt dort seinen
       eigenen Bereich (beitreten, starten, warten). */
    if (TGW.online) el.einrichten.hidden = true;

    /* Spieltafel */
    el.tafel = document.createElement("section");
    el.tafel.className = "tafel aufbau";
    el.tafel.hidden = true;
    el.spieler = document.createElement("div");
    el.spieler.className = "spieler-liste";
    el.wuerfel = document.createElement("div");
    el.wuerfel.className = "wurf-flaeche";
    el.hinweisZone = document.createElement("div");
    el.hinweisZone.className = "hinweis-zone";
    el.hinweis = document.createElement("div");
    el.hinweis.className = "hinweis";
    el.hinweisZone.appendChild(el.hinweis);
    el.tasten = document.createElement("div");
    el.tasten.className = "tasten";
    el.leisten = document.createElement("div");
    el.leisten.className = "leisten";
    el.tabelle = document.createElement("div");
    el.sieg = document.createElement("div");

    /* Kurzerklärung direkt unter dem Spielfeld – eine Zeile, mehr nicht. */
    el.hilfe = document.createElement("p");
    el.hilfe.className = "so-gehts";
    var soMarke = document.createElement("b");
    soMarke.textContent = "So geht's";
    var soText = document.createElement("span");
    soText.className = "so-text";
    soText.textContent = spiel.kurz || "";
    el.hilfe.append(soMarke, soText);
    if (spiel.erklaerung) {
      var soMehr = document.createElement("button");
      soMehr.type = "button";
      soMehr.className = "so-mehr";
      soMehr.textContent = "Spielregeln";
      soMehr.setAttribute("aria-label", "Spielregeln ausführlich anzeigen");
      soMehr.addEventListener("click", function () { regelnOeffnen(soMehr); });
      el.hilfe.appendChild(soMehr);
    }

    el.verlauf = document.createElement("ul");
    el.verlauf.className = "verlauf";
    el.tafel.append(el.spieler, el.wuerfel, el.hinweisZone, el.tasten, el.hilfe, el.leisten, el.tabelle, el.sieg);
    var verlaufKasten = document.createElement("details");
    verlaufKasten.className = "regeln";
    var verlaufTitel = document.createElement("summary");
    verlaufTitel.textContent = "Verlauf";
    verlaufKasten.append(verlaufTitel, el.verlauf);
    el.tafel.appendChild(verlaufKasten);
    rahmen.appendChild(el.tafel);

    /* Fußzeile: Neustart. Online gibt es kein lokales Aufstellen – dort
       startet der Gastgeber die nächste Runde über online.js. */
    if (!TGW.online) {
      var fuss = document.createElement("div");
      fuss.className = "tasten fuss-neu";
      fuss.hidden = true;
      fuss.style.marginTop = "12px";
      el.fussNeu = fuss;
      var neu = document.createElement("button");
      neu.type = "button";
      neu.className = "knopf";
      neu.textContent = "Neu aufstellen";
      neu.addEventListener("click", function () {
        if (TGW.schnittstelle) TGW.schnittstelle.startbildschirm();
        else {
          el.tafel.hidden = true;
          el.einrichten.hidden = false;
        }
      });
      fuss.appendChild(neu);
      rahmen.appendChild(fuss);
    }

    document.body.appendChild(rahmen);
    baueRegeln();

    /* Tastatur: Leertaste = Haupttaste, 1–9 = Auswahl */
    document.addEventListener("keydown", function (ereignis) {
      /* Das Regelblatt fängt die Tasten ab, sonst würde Leertaste würfeln. */
      if (regelnOffen()) {
        if (ereignis.key === "Escape" || ereignis.code === "Escape") {
          ereignis.preventDefault();
          regelnSchliessen();
        }
        return;
      }
      if (!z || z.ende || el.tafel.hidden) return;
      if (ereignis.target && /input|textarea/i.test(ereignis.target.tagName)) return;
      var s = spiel.sicht(z) || {};
      if (ereignis.code === "Space" || ereignis.code === "Enter") {
        if (s.knopf) { ereignis.preventDefault(); druecken(s.knopf.art, s.knopf.daten); }
      } else if (/^Digit[1-9]$/.test(ereignis.code) && s.auswahl) {
        var wahl = s.auswahl[Number(ereignis.code.slice(5)) - 1];
        if (wahl) { ereignis.preventDefault(); druecken(wahl.art, wahl.daten); }
      }
    });
  }

  /* --- Los ------------------------------------------------------------- */
  function los() {
    ruhig = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var id = window.TGW_SPIEL || "";
    spiel = TGW.spiele[id];
    if (!spiel) {
      document.body.textContent = "Dieses Würfelspiel konnte nicht geladen werden.";
      return;
    }
    document.title = spiel.titel + " – TrashyGecko";
    baueSeite();
    seiteBereit = true;
    if (seiteLoeser) {
      seiteLoeser({ ok: true });
      seiteLoeser = null;
    }
  }

  /* --- Für die Online-Runde (online.js) --------------------------------
     Der Rahmen selbst spielt hier nicht: setzeStand zeigt den Stand des
     Servers, neuePartie baut den Anfangszustand auch außerhalb des Browsers
     (der Connector führt dieselben Regelmodule in Go aus). */
  TGW.neuePartie = neuerZustand;
  TGW.setzeStand = function (zustand) {
    if (!zustand) return;
    /* Während der letzte Wurf sichtbar bleibt, wartet ein neuer Serverstand;
       erst danach wird er gezeichnet (und dann selbst wieder gehalten, wenn
       er einen neuen Wurf enthält). */
    if (wurfAnzeigeMs() > 0 && z && wurfHaltAktiv()) {
      if (standKennung(zustand) !== standKennung(z)) ausstehenderStand = zustand;
      return;
    }
    setzeStandAnwenden(zustand);
  };

  /* --- Haken für die 2.0-Schnittstelle der einzelnen Spiele ------------ */
  TGW.schnittstelle = {
    istBereit: function () { return seiteBereit; },
    whenReady: function () {
      return seiteBereit ? Promise.resolve({ ok: true }) : seiteVersprechen;
    },
    start: function (namen) {
      if (!seiteBereit || !spiel || !el.einrichten) return false;
      if (z && !z.ende && !startOffen) return false;
      starteMit(namen, variantenAusFeld());
      return true;
    },
    pause: function () {
      if (!z || z.ende || pausiert || startOffen) return false;
      pausiert = true;
      clearTimeout(botTimer);
      botTimer = null;
      ereignis("pausiert", { tick: z.tick || 0 });
      zeichne();
      return true;
    },
    resume: function () {
      if (!z || z.ende || !pausiert || startOffen) return false;
      pausiert = false;
      ereignis("weiter", { tick: z.tick || 0 });
      zeichne();
      planeBot();
      wurfWarteschlangeLeeren();
      return true;
    },
    startbildschirm: function () {
      if (!seiteBereit) return false;
      clearTimeout(botTimer);
      botTimer = null;
      clearTimeout(ergebnisTimer);
      ergebnisTimer = null;
      clearTimeout(wurfHaltTimer);
      wurfHaltTimer = null;
      wurfHaltBis = 0;
      wurfHaltHinweis = null;
      wurfWarteschlange = null;
      ausstehenderStand = null;
      var altBand = document.getElementById("tg-ergebnis");
      if (altBand) altBand.hidden = true;
      z = null;
      pausiert = false;
      startOffen = true;
      endeAusgeloest = false;
      endeGemeldet = false;
      ergebnisText = null;
      if (el.tafel) el.tafel.hidden = true;
      if (el.fussNeu) el.fussNeu.hidden = true;
      if (el.einrichten) el.einrichten.hidden = false;
      if (el.sieg) el.sieg.innerHTML = "";
      setzeBotModus(botModus);
      return true;
    },
    zustand: function () {
      var basis = {
        laeuft: !!(z && !startOffen && !z.ende),
        pausiert: pausiert,
        tick: z ? (z.tick || 0) : 0,
        richtung: { x: 0, y: 0 },
        level: 1,
        punkte: 0,
        extras: [],
        startbildschirm: startOffen
      };
      if (z) {
        basis.dran = z.dran;
        basis.spieler = z.spieler.map(function (p) {
          var eintrag = { name: p.name, punkte: p.punkte, steine: p.steine, stich: p.stich };
          if (p.feld) eintrag.feld = p.feld.slice();
          if (typeof p.rueck === "boolean") eintrag.rueck = p.rueck;
          if (typeof p.wuerfe === "number") eintrag.wuerfe = p.wuerfe;
          if (typeof p.hoelzer === "number") eintrag.hoelzer = p.hoelzer;
          if (typeof p.raus === "boolean") eintrag.raus = p.raus;
          if (p.aus && typeof p.aus === "object") eintrag.aus = kopie(p.aus);
          if (typeof p.wahl === "number") eintrag.wahl = p.wahl;
          if (typeof p.zuege === "number") eintrag.zuege = p.zuege;
          if (typeof p.tipp === "string" || p.tipp === null) eintrag.tipp = p.tipp;
          if (typeof p.fertig === "boolean") eintrag.fertig = p.fertig;
          if (typeof p.blatt === "number") eintrag.blatt = p.blatt;
          if (typeof p.nachwuerfe === "number") eintrag.nachwuerfe = p.nachwuerfe;
          if (Array.isArray(p.hand)) eintrag.hand = p.hand.slice();
          if (Array.isArray(p.halten)) eintrag.halten = p.halten.slice();
          if (Array.isArray(p.haende)) eintrag.haende = kopie(p.haende);
          return eintrag;
        });
        basis.wuerfel = (z.wuerfel || []).slice();
        basis.ende = z.ende ? kopie(z.ende) : null;
        basis.log = (z.log || []).slice();
        basis.phase = z.phase || "";
        if (typeof z.mitte === "number") basis.mitte = z.mitte;
        basis.turm = z.turm;
        basis.formeln = z.formeln ? kopie(z.formeln) : [];
        if (typeof spiel.ziel === "function" && z.spieler[z.dran]) {
          basis.gesucht = spiel.ziel(z.spieler[z.dran]);
        }
        if (typeof spiel.wert === "function" && z.wuerfel && z.wuerfel.length) {
          basis.wert = spiel.wert(z.wuerfel);
        }
      }
      return kopie(basis);
    },
    einstellungen: function () {
      var min = spiel && spiel.spieler ? (spiel.spieler.min || 2) : 2;
      var max = spiel && spiel.spieler ? (spiel.spieler.max || 6) : 6;
      var zahl = spielerAnzahl || min;
      if (zahl < min) zahl = min;
      if (zahl > max) zahl = max;
      var zahlen = [];
      for (var i = min; i <= max; i++) zahlen.push(i);
      return {
        modi: ["bot", "lokal"],
        modus: botModus ? "bot" : "lokal",
        botStufen: botStufen(),
        botStufe: botStufen().length ? botStufe : "",
        spielerzahlen: zahlen,
        spielerzahl: zahl,
        stil: window.TGStil ? TGStil.hole() : "klassisch",
        stile: ["klassisch", "maedchen", "buben"],
        stilWahl: true
      };
    },
    aktion: function (art, daten) {
      if (art === "zurueck") return TGW.schnittstelle.startbildschirm();
      if (art === "neu") {
        if (!z || startOffen) return false;
        if (wurfHaltAktiv()) {
          if (!wurfWarteschlange) wurfWarteschlange = { art: "neu", daten: daten };
          return true;
        }
        starteNeuePartie();
        return true;
      }
      if (!z || z.ende || pausiert || startOffen) return false;
      return druecken(art, daten) !== false;
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", los);
  else los();
})();

/* Rückweg: die zentrale Navigation (zurueck.js) versorgt den Link oben.
   Sie kennt die Herkunft (Übersicht, Connector, Rahmen) und schließt im
   Connector nur den Rahmen, statt die Seite zu wechseln. */
(function () {
  "​use strict";
  if (document.querySelector("script[data-tg-nav]")) return;
  var s = document.createElement("script");
  s.src = "../zurueck.js";
  s.dataset.keinKnopf = "1";
  s.dataset.tgNav = "1";
  document.body.appendChild(s);
})();
