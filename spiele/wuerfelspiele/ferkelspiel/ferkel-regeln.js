/* ===========================================================================
   FERKELSPIEL – Regelwerk nach ROMBOL Artikel 6407

   Unabhängig von Anzeige, Netz und KI. Der Server (ferkelspiel.go) führt
   dieselben Regeln; die Seite nutzt dieses Modul für lokale Partien, Bots
   und Prüfungen.

   Originalregeln (Anleitung ROMBOL 6407):
     - 15 Mulden: 4 blaue (Zahl 4), 3 gelbe (3), 5 rote (5),
       1 weiße (1) und 2 grüne (2). In der Mitte das Loch für die 6.
     - 50 Schweinchen. Jeder Spieler bekommt floor(50 / Spielerzahl):
       2 → 25, 3 → 16, 4 → 12, 5 → 10, 6 → 8. Der Rest bleibt in der Box.
     - Die höchste Augenzahl im Startwurf beginnt (bei Gleichstand neu).
     - Reihum wird einmal gewürfelt:
         1–5: Ein eigenes Schweinchen kommt in eine freie Mulde dieser Zahl.
              Ist keine Mulde dieser Zahl mehr frei, nimmt der Spieler alle
              dort liegenden Schweinchen in seinen Stall. Der Zug endet.
         6:   Ein eigenes Schweinchen fällt durch das Loch aus dem Spiel.
              Danach ist der Nächste dran.
     - Wer keine Schweinchen mehr im Stall hat, gewinnt sofort.
   =========================================================================== */
(function (root) {
  "use strict";

  var START_GESAMT = 50;
  var STUFEN = ["leicht", "mittel", "schwer"];
  var SPIELER_MIN = 2;
  var SPIELER_MAX = 6;
  var FARBEN = ["#d84a3f", "#2f83c7", "#d9a326", "#3f9950", "#8b5cc7", "#d76a2c"];
  var FARBNAMEN = ["Rot", "Blau", "Gelb", "Grün", "Lila", "Orange"];

  /* 15 Mulden in Originalanordnung (Prozent der quadratischen Spielfläche).
     Oben links 4 blaue im Quadrat, oben rechts 3 gelbe auf der Diagonale,
     unten links 5 rote im Quincunx, rechts unten 1 weiße und 2 grüne auf
     einer Diagonale. Die Mitte ist das Loch für die 6. */
  var MULDEN = [
    { id: 0, zahl: 4, farbe: "blau", x: 14, y: 14 },
    { id: 1, zahl: 4, farbe: "blau", x: 31, y: 14 },
    { id: 2, zahl: 4, farbe: "blau", x: 14, y: 31 },
    { id: 3, zahl: 4, farbe: "blau", x: 31, y: 31 },
    { id: 4, zahl: 3, farbe: "gelb", x: 84, y: 11 },
    { id: 5, zahl: 3, farbe: "gelb", x: 72, y: 22 },
    { id: 6, zahl: 3, farbe: "gelb", x: 60, y: 33 },
    { id: 7, zahl: 5, farbe: "rot", x: 14, y: 63 },
    { id: 8, zahl: 5, farbe: "rot", x: 35, y: 63 },
    { id: 9, zahl: 5, farbe: "rot", x: 24.5, y: 75 },
    { id: 10, zahl: 5, farbe: "rot", x: 13, y: 87 },
    { id: 11, zahl: 5, farbe: "rot", x: 35, y: 87 },
    { id: 12, zahl: 1, farbe: "weiss", x: 63, y: 63 },
    { id: 13, zahl: 2, farbe: "gruen", x: 76, y: 76 },
    { id: 14, zahl: 2, farbe: "gruen", x: 89, y: 88 }
  ];
  var LOCH = { x: 50, y: 50 };
  var MULDEN_JE_ZAHL = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };

  function kopie(o) { return JSON.parse(JSON.stringify(o)); }

  /* Startverteilung: möglichst gleichmäßig, der Rest bleibt in der Box. */
  function startAnzahl(spielerzahl) {
    var n = Number(spielerzahl);
    if (!Number.isInteger(n) || n < SPIELER_MIN || n > SPIELER_MAX) {
      throw new Error("Ferkelspiel braucht 2 bis 6 Spieler.");
    }
    return Math.floor(START_GESAMT / n);
  }

  function augenzahl(zufall) {
    var r = zufall || Math.random;
    return 1 + Math.floor(r() * 6);
  }

  function neueMulden() {
    return MULDEN.map(function (m) {
      return { id: m.id, zahl: m.zahl, farbe: m.farbe, besitzer: -1 };
    });
  }

  /* Neues, noch nicht gestartetes Spiel (für die lokale Partie). */
  function anlegen(spieler, optionen) {
    if (!Array.isArray(spieler) || spieler.length < SPIELER_MIN || spieler.length > SPIELER_MAX) {
      throw new Error("Ferkelspiel braucht 2 bis 6 Spieler.");
    }
    var opts = optionen || {};
    var liste = spieler.map(function (s, i) {
      return {
        id: s.id || ("lokal-" + i),
        name: s.name || ("Spieler " + (i + 1)),
        farbe: i,
        stall: 0,
        draussen: 0,
        aufBrett: 0,
        bot: !!s.bot,
        stufe: s.bot ? (STUFEN.indexOf(s.stufe) >= 0 ? s.stufe : "mittel") : ""
      };
    });
    return {
      id: opts.id || "lokal",
      hostId: liste[0].id,
      status: "spiel",
      runde: Number(opts.runde) > 0 ? Number(opts.runde) : 1,
      zug: 0,
      spieler: liste,
      mulden: neueMulden(),
      wurf: 0,
      wurfSeq: 0,
      letzte: "",
      verlauf: [],
      sieger: -1,
      siegerId: "",
      note: "",
      effekt: null,
      startWuerfe: [],
      starter: 0
    };
  }

  function zaehleAufBrett(spiel) {
    var z = spiel.spieler.map(function () { return 0; });
    spiel.mulden.forEach(function (m) {
      if (m.besitzer >= 0 && m.besitzer < z.length) z[m.besitzer]++;
    });
    spiel.spieler.forEach(function (s, i) { s.aufBrett = z[i]; });
    return z;
  }

  function eintrag(spiel, text) {
    spiel.letzte = text;
    spiel.verlauf.push(text);
    if (spiel.verlauf.length > 14) spiel.verlauf = spiel.verlauf.slice(-14);
  }

  /* Startwurf: Jeder würfelt einmal, die höchste Zahl beginnt. Bei
     Gleichstand an der Spitze wird die Runde wiederholt. */
  function startWurf(spiel, zufall) {
    var r = zufall || Math.random;
    var letzte = [];
    for (var versuch = 0; versuch < 64; versuch++) {
      letzte = spiel.spieler.map(function () { return augenzahl(r); });
      var max = Math.max.apply(null, letzte);
      var beste = [];
      letzte.forEach(function (a, i) { if (a === max) beste.push(i); });
      if (beste.length === 1) {
        spiel.starter = beste[0];
        spiel.startWuerfe = spiel.spieler.map(function (s, i) {
          return { id: s.id, name: s.name, wurf: letzte[i] };
        });
        return spiel.starter;
      }
    }
    var hoechste = Math.max.apply(null, letzte);
    var erste = letzte.indexOf(hoechste);
    spiel.starter = erste;
    spiel.startWuerfe = spiel.spieler.map(function (s, i) {
      return { id: s.id, name: s.name, wurf: letzte[i] };
    });
    return erste;
  }

  /* Verteilt die Schweinchen und startet die Runde. */
  function starte(spiel, zufall) {
    var n = spiel.spieler.length;
    var pro = startAnzahl(n);
    spiel.rundenProSpieler = pro;
    spiel.mulden = neueMulden();
    spiel.spieler.forEach(function (s) {
      s.stall = pro;
      s.draussen = 0;
      s.aufBrett = 0;
    });
    spiel.wurf = 0;
    spiel.wurfSeq = 0;
    spiel.sieger = -1;
    spiel.siegerId = "";
    spiel.effekt = null;
    spiel.verlauf = [];
    spiel.status = "spiel";
    var r = zufall || Math.random;
    startWurf(spiel, r);
    spiel.zug = spiel.starter;
    var starter = spiel.spieler[spiel.starter];
    spiel.note = "Jeder hat " + pro + " Schweinchen. Startwurf: " +
      spiel.startWuerfe.map(function (w) { return w.name + " " + w.wurf; }).join(", ") +
      ". " + starter.name + " beginnt.";
    eintrag(spiel, spiel.note);
    zaehleAufBrett(spiel);
    return spiel;
  }

  function neuesSpiel(spieler, optionen) {
    var spiel = anlegen(spieler, optionen);
    return starte(spiel, optionen && optionen.zufall);
  }

  function muldenVon(spiel, zahl) {
    return spiel.mulden.filter(function (m) { return m.zahl === zahl; });
  }

  function freieMulden(spiel, zahl) {
    return muldenVon(spiel, zahl).filter(function (m) { return m.besitzer < 0; });
  }

  function aktiverSpieler(spiel) {
    return spiel && spiel.spieler[spiel.zug] ? spiel.spieler[spiel.zug] : null;
  }

  /* Ein Wurf mit vorgegebener Augenzahl. Mutiert den Stand und liefert den
     Effekt für Anzeige und Animation. */
  function wurf(spiel, augen, optionen) {
    var opts = optionen || {};
    if (!spiel || spiel.status !== "spiel") return { ok: false, fehler: "kein-spiel" };
    var a = Number(augen);
    if (!Number.isInteger(a) || a < 1 || a > 6) return { ok: false, fehler: "ungueltige-augenzahl" };
    var n = spiel.spieler.length;
    var idx = spiel.zug;
    var sp = spiel.spieler[idx];
    if (!sp) return { ok: false, fehler: "kein-spieler" };
    if (sp.stall <= 0) return { ok: false, fehler: "kein-schweinchen" };
    var effekt;
    var text;

    if (a === 6) {
      sp.stall -= 1;
      sp.draussen += 1;
      effekt = { art: "loch", spieler: idx, anzahl: 1 };
      text = sp.name + " würfelt eine 6 – ein Schweinchen fällt durch das Loch.";
    } else {
      var gruppe = muldenVon(spiel, a);
      var frei = gruppe.filter(function (m) { return m.besitzer < 0; });
      if (frei.length === 0) {
        var ids = gruppe.map(function (m) { return m.id; });
        var anzahl = 0;
        gruppe.forEach(function (m) {
          if (m.besitzer >= 0) {
            anzahl++;
            m.besitzer = -1;
          }
        });
        sp.stall += anzahl;
        effekt = { art: "sammeln", spieler: idx, zahl: a, mulden: ids, anzahl: anzahl };
        text = sp.name + " würfelt " + a + " – alle " + a + "er-Mulden sind voll, " +
          anzahl + " Schweinchen wandern in den Stall.";
      } else {
        var ziel = null;
        if (opts.mulde != null) {
          ziel = frei.find(function (m) { return m.id === Number(opts.mulde); }) || null;
        }
        if (!ziel) {
          var r = opts.zufall || Math.random;
          ziel = frei[Math.floor(r() * frei.length)];
        }
        ziel.besitzer = idx;
        sp.stall -= 1;
        effekt = { art: "setzen", spieler: idx, zahl: a, mulde: ziel.id, anzahl: 1 };
        text = sp.name + " würfelt " + a + " und setzt ein Schweinchen in die " +
          ziel.farbe + "e Mulde.";
      }
    }

    spiel.wurf = a;
    spiel.wurfSeq = (Number(spiel.wurfSeq) || 0) + 1;

    if (sp.stall === 0) {
      effekt.sieg = true;
      spiel.status = "ende";
      spiel.sieger = idx;
      spiel.siegerId = sp.id;
      spiel.note = sp.name + " hat keine Schweinchen mehr im Stall und gewinnt!";
      eintrag(spiel, text);
      eintrag(spiel, spiel.note);
    } else {
      effekt.sieg = false;
      eintrag(spiel, text);
      spiel.zug = (idx + 1) % n;
    }
    spiel.effekt = effekt;
    zaehleAufBrett(spiel);
    return { ok: true, augen: a, art: effekt.art, effekt: kopie(effekt), zug: spiel.zug, status: spiel.status };
  }

  /* --- Bots ----------------------------------------------------------------
     Das Spiel kennt keinen strategischen Entscheidungsspielraum: Wer würfelt,
     muss die einzige regelkonforme Aktion ausführen. Die Stufen unterscheiden
     therefore das Tempo und die Auswahl unter gleichwertigen freien Mulden –
     alle Stufen spielen zu 100 % regelkonform. */
  function botDenkzeit(stufe, zufall) {
    var r = zufall || Math.random;
    var basis = { leicht: 1100, mittel: 850, schwer: 640 }[stufe] || 850;
    var spanne = { leicht: 650, mittel: 450, schwer: 320 }[stufe] || 450;
    return Math.round(basis + r() * spanne);
  }

  function botMulde(freie, stufe, zufall) {
    if (!freie.length) return null;
    var r = zufall || Math.random;
    if (stufe === "schwer") return freie[0].id;
    if (stufe === "mittel") {
      /* Mittlere freie Mulde, sonst zufällig – bleibt immer eine freie Mulde. */
      return freie[Math.floor(freie.length / 2)].id;
    }
    return freie[Math.floor(r() * freie.length)].id;
  }

  /* Führt einen kompletten Bot-Zug aus (Wurf + Zug) und meldet die geplante
     Wartezeit zurück. */
  function botZug(spiel, stufe, zufall) {
    var r = zufall || Math.random;
    var a = augenzahl(r);
    var opts = { zufall: r };
    if (a >= 1 && a <= 5) {
      var frei = freieMulden(spiel, a);
      if (frei.length) opts.mulde = botMulde(frei, stufe, r);
    }
    var ergebnis = wurf(spiel, a, opts);
    ergebnis.denkzeit = botDenkzeit(stufe, r);
    return ergebnis;
  }

  /* Prüft einen Stand auf Regelverstöße (für Tests und Debugging). */
  function pruefeStand(spiel) {
    var fehler = [];
    if (!spiel || !Array.isArray(spiel.spieler)) return ["kein Stand"];
    if (spiel.spieler.length < SPIELER_MIN || spiel.spieler.length > SPIELER_MAX) {
      fehler.push("Spielerzahl " + spiel.spieler.length);
    }
    if (!Array.isArray(spiel.mulden) || spiel.mulden.length !== 15) {
      fehler.push("nicht 15 Mulden");
      return fehler;
    }
    var proZahl = {};
    spiel.mulden.forEach(function (m) {
      proZahl[m.zahl] = (proZahl[m.zahl] || 0) + 1;
      if (m.besitzer !== -1 && (m.besitzer < 0 || m.besitzer >= spiel.spieler.length)) {
        fehler.push("Mulde " + m.id + " mit ungültigem Besitzer " + m.besitzer);
      }
    });
    Object.keys(MULDEN_JE_ZAHL).forEach(function (z) {
      if (proZahl[z] !== MULDEN_JE_ZAHL[z]) {
        fehler.push("Zahl " + z + ": " + (proZahl[z] || 0) + " Mulden statt " + MULDEN_JE_ZAHL[z]);
      }
    });
    var z = zaehleAufBrett(spiel);
    spiel.spieler.forEach(function (s, i) {
      if (!Number.isInteger(s.stall) || s.stall < 0) fehler.push(s.name + ": Stall " + s.stall);
      if (!Number.isInteger(s.draussen) || s.draussen < 0) fehler.push(s.name + ": draussen " + s.draussen);
      if (s.aufBrett !== z[i]) fehler.push(s.name + ": aufBrett " + s.aufBrett + " statt " + z[i]);
    });
    if (spiel.status === "ende") {
      if (spiel.sieger < 0 || spiel.sieger >= spiel.spieler.length) fehler.push("Sieger fehlt");
      else if (spiel.spieler[spiel.sieger].stall !== 0) fehler.push("Sieger hat noch Schweinchen im Stall");
    } else if (spiel.status === "spiel") {
      if (spiel.zug < 0 || spiel.zug >= spiel.spieler.length) fehler.push("Zug ungültig");
      if (spiel.spieler[spiel.zug] && spiel.spieler[spiel.zug].stall === 0) {
        fehler.push("Spieler am Zug hat keine Schweinchen mehr");
      }
    }
    var gesamt = 0;
    spiel.spieler.forEach(function (s) { gesamt += s.stall + s.aufBrett + s.draussen; });
    if (spiel.status === "spiel" || spiel.status === "ende") {
      var erwartet = spiel.spieler.length * (spiel.rundenProSpieler || startAnzahl(spiel.spieler.length));
      if (gesamt !== erwartet) fehler.push("Gesamtzahl " + gesamt + " statt " + erwartet);
    }
    return fehler;
  }

  var A = {
    START_GESAMT: START_GESAMT,
    STUFEN: STUFEN,
    SPIELER_MIN: SPIELER_MIN,
    SPIELER_MAX: SPIELER_MAX,
    FARBEN: FARBEN,
    FARBNAMEN: FARBNAMEN,
    MULDEN: MULDEN,
    LOCH: LOCH,
    MULDEN_JE_ZAHL: MULDEN_JE_ZAHL,
    startAnzahl: startAnzahl,
    augenzahl: augenzahl,
    anlegen: anlegen,
    starte: starte,
    neuesSpiel: neuesSpiel,
    wurf: wurf,
    startWurf: startWurf,
    startwurf: startWurf,
    botDenkzeit: botDenkzeit,
    botMulde: botMulde,
    botZug: botZug,
    zaehleAufBrett: zaehleAufBrett,
    muldenVon: muldenVon,
    freieMulden: freieMulden,
    aktiverSpieler: aktiverSpieler,
    pruefeStand: pruefeStand,
    kopie: kopie
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.FerkelRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
