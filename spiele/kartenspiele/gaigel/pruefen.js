/* Gaigel – Regelprüfung (node pruefen.js).
   Prüft Kartenblatt, Geben, Trumpfkarte/Talon, ersten Stich, Nachziehen,
   Farb-/Trumpf-/Überbietpflicht, Stichgewinner, Meldungen, Aus/Gigackel,
   Matchwertung, Sicht (fremde Hände verborgen) und spielt 24 komplette
   Bot-Partien (8 je Stufe). Ausgabe am Ende: GRÜN: N bestanden, 0 fehlgeschlagen. */
(function () {
  "use strict";
  const R = require("./regeln.js");
  const B = require("./bot.js");
  let bestanden = 0, fehlgeschlagen = 0;
  const fehlerListe = [];
  function ok(name, bedingung, detail) {
    if (bedingung) { bestanden++; return; }
    fehlgeschlagen++;
    fehlerListe.push(name + (detail !== undefined ? " — " + detail : ""));
    console.log("ROT: " + name + (detail !== undefined ? " — " + detail : ""));
  }
  function gleich(name, a, b) {
    ok(name, JSON.stringify(a) === JSON.stringify(b), "erwartet " + JSON.stringify(b) + ", bekommen " + JSON.stringify(a));
  }
  function K(farbe, wert, kopie) { return { id: farbe + "-" + wert + "-" + (kopie || "a"), farbe: farbe, wert: wert }; }

  /* ---------------------------------------------------------------- Deck */
  const deck = R.neuesDeck();
  ok("Deck: 48 Karten", deck.length === 48, deck.length);
  ok("Deck: 48 eindeutige Kennungen", new Set(deck.map(function (k) { return k.id; })).size === 48);
  ok("Deck: jede der 24 Karten zweimal", R.FARBEN.every(function (f) {
    return R.WERTE.every(function (w) { return deck.filter(function (k) { return k.farbe === f && k.wert === w; }).length === 2; });
  }));
  gleich("Deck: 240 Augen", deck.reduce(function (s, k) { return s + R.kartenWert(k); }, 0), 240);
  gleich("Werte: Ass 11, 10 10, König 4, Ober 3, Unter 2, 7 0",
    [14, 10, 13, 12, 11, 7].map(function (w) { return R.AUGEN[w]; }), [11, 10, 4, 3, 2, 0]);
  gleich("Stichkraft: Ass > 10 > König > Ober > Unter > 7",
    [14, 10, 13, 12, 11, 7].map(function (w) { return R.RANG[w]; }), [6, 5, 4, 3, 2, 1]);
  ok("Ziele: 3, 5, 10 (Standard 5)", R.ZIELE.join(",") === "3,5,10" && R.START_ZIEL === 5);
  ok("Team/Partner: 0+2 gegen 1+3", [0, 1, 2, 3].every(function (s) { return R.teamVon(s) === s % 2 && R.partnerVon(s) === (s + 2) % 4; }));

  /* --------------------------------------------------------- Geben/Zufall */
  for (let i = 0; i < 30; i++) {
    const st = R.neuesSpiel({ bots: [false, false, false, false], seed: 100 + i, ziel: 5 });
    const ids = [];
    let augenTalon = 0;
    for (let s = 0; s < 4; s++) {
      ok("Zufall " + i + ": Hand " + s + " hat 5 Karten", st.haende[s].length === 5);
      st.haende[s].forEach(function (k) { ids.push(k.id); });
    }
    ok("Zufall " + i + ": 20 verschiedene Karten auf den Händen", new Set(ids).size === 20);
    ok("Zufall " + i + ": Trumpfkarte nicht auf der Hand", ids.indexOf(st.trumpfKarte.id) < 0);
    ok("Zufall " + i + ": Talon 27 + Trumpfkarte = 28", st.talon.length === 27 && R.talonAnzahl(st) === 28);
    ok("Zufall " + i + ": Trumpf = Farbe der offenen Karte", st.trumpf === st.trumpfKarte.farbe);
    const alle = ids.concat([st.trumpfKarte.id], st.talon.map(function (k) { return k.id; }));
    ok("Zufall " + i + ": alle 48 Karten verteilt", new Set(alle).size === 48);
    ok("Zufall " + i + ": Vorhand = (Geber+1)%4", st.vorhand === (st.geber + 1) % 4 && st.zug === st.vorhand);
    ok("Zufall " + i + ": Talon noch nicht leer", st.talonLeer === false && R.talonAnzahl(st) === 28);
    void augenTalon;
  }

  function mkDeal(haende, opts) {
    opts = opts || {};
    const used = new Set();
    const H = haende.map(function (h) {
      return h.map(function (k) {
        if (used.has(k.id)) throw new Error("doppelte Karte im Testdeal: " + k.id);
        used.add(k.id);
        return R.kopiereKarte(k);
      });
    });
    const d = R.neuesDeck();
    let tk = opts.trumpfKarte ? R.kopiereKarte(opts.trumpfKarte) : d.find(function (k) { return k.farbe === opts.trumpf && !used.has(k.id); });
    if (!tk) throw new Error("keine Trumpfkarte für " + opts.trumpf);
    if (used.has(tk.id)) throw new Error("Trumpfkarte schon verwendet: " + tk.id);
    used.add(tk.id);
    let talon;
    if (opts.talon) {
      talon = opts.talon.map(R.kopiereKarte);
    } else {
      talon = d.filter(function (k) { return !used.has(k.id); }).map(R.kopiereKarte);
    }
    if (talon.length !== 27) throw new Error("Talon muss 27 Karten haben, hat " + talon.length);
    talon.forEach(function (k) { if (used.has(k.id)) throw new Error("Talonkarte doppelt: " + k.id); used.add(k.id); });
    if (used.size !== 48) throw new Error("Testdeal deckt nicht alle 48 Karten ab: " + used.size);
    return { haende: H, trumpfKarte: tk, talon: talon };
  }
  function startMit(deal, opts) {
    return R.neuesSpiel(Object.assign({ bots: [false, false, false, false], seed: 1, ziel: 5, _testGeben: deal }, opts || {}));
  }
  function ersteErlaubte(st) {
    const erl = R.erlaubteKarten(st, st.zug);
    return erl[0];
  }
  function spieleStich(st) {
    let schutz = 0;
    while (st.stich.length > 0 || schutz === 0) {
      if (st.phase !== "spiel") return;
      const id = ersteErlaubte(st);
      ok("Stichkarte erlaubt", !!id, "stichNr " + st.stichNr);
      const r = R.karteSpielen(st, st.zug, id);
      ok("Karte gespielt", r.ok, r.fehler);
      if (++schutz > 8) throw new Error("Stich endet nicht");
      if (st.phase !== "spiel") return;
      if (st.stich.length === 0) break;
    }
  }

  /* --------------------------------------------------------- Fünf Siebener */
  {
    const deal = mkDeal([
      [K("eichel", 7, "a"), K("eichel", 7, "b"), K("gras", 7, "a"), K("gras", 7, "b"), K("herz", 7, "a")],
      [K("eichel", 14, "a"), K("eichel", 14, "b"), K("eichel", 10, "a"), K("eichel", 10, "b"), K("eichel", 13, "a")],
      [K("gras", 14, "a"), K("gras", 14, "b"), K("gras", 10, "a"), K("gras", 10, "b"), K("gras", 13, "a")],
      [K("herz", 14, "a"), K("herz", 14, "b"), K("herz", 10, "a"), K("herz", 10, "b"), K("herz", 13, "a")]
    ], { trumpf: "eichel" });
    const st = startMit(deal);
    ok("Fünf Siebener: Runde sofort beendet", st.phase === "hand" || st.phase === "ende");
    ok("Fünf Siebener: Team Süd-Nord gewinnt", st.ergebnis && st.ergebnis.fuenfSiebener && st.ergebnis.partie === 0 && st.ergebnis.punkte === 1);
    gleich("Fünf Siebener: Stand 1:0", st.stand, [1, 0]);
    ok("Fünf Siebener: kein Aus/Gigackel", st.ergebnis.aus === false && st.ergebnis.gigackel === false);
  }

  /* ---------------------------------------------------------- Erster Stich */
  {
    const deal = mkDeal([
      [K("eichel", 14, "a"), K("eichel", 10, "a"), K("gras", 14, "a"), K("schellen", 14, "a"), K("herz", 14, "a")],
      [K("eichel", 7, "a"), K("gras", 7, "a"), K("schellen", 7, "a"), K("herz", 13, "a"), K("herz", 12, "a")],
      [K("eichel", 13, "a"), K("gras", 10, "a"), K("schellen", 10, "a"), K("eichel", 12, "a"), K("herz", 7, "a")],
      [K("schellen", 14, "b"), K("gras", 13, "a"), K("herz", 11, "a"), K("eichel", 11, "a"), K("gras", 12, "a")]
    ], { trumpf: "herz" });
    const st = startMit(deal, { geber: 3 }); /* Vorhand = Sitz 0 */
    ok("Erster Stich: Vorhand 0 ist am Zug", st.vorhand === 0 && st.zug === 0);
    const erl0 = R.erlaubteKarten(st, 0);
    ok("Erster Stich: Vorhand darf Trumpf nicht spielen (hat Nicht-Trümpfe)", erl0.length === 4 && erl0.indexOf("herz-14-a") < 0, erl0.join(","));
    ok("Erster Stich: Trumpf-Verbot wird abgelehnt", R.karteSpielen(st, 0, "herz-14-a").ok === false);
    let r = R.karteSpielen(st, 0, "eichel-14-a");
    ok("Erster Stich: Vorhand spielt Eichel-Ass", r.ok);
    const erl1 = R.erlaubteKarten(st, 1);
    ok("Erster Stich: Sitz 1 darf keine Trümpfe spielen", erl1.every(function (id) { return id.indexOf("herz-") !== 0; }) && erl1.length === 3, erl1.join(","));
    r = R.karteSpielen(st, 1, "eichel-7-a"); ok("Erster Stich: Sitz 1 wirft Eichel-7", r.ok);
    const erl2 = R.erlaubteKarten(st, 2);
    ok("Erster Stich: auch Sitz 2 darf Herz-7 (Trumpf) nicht spielen", erl2.indexOf("herz-7-a") < 0 && erl2.indexOf("eichel-13-a") >= 0, erl2.join(","));
    r = R.karteSpielen(st, 2, "eichel-13-a"); ok("Erster Stich: Sitz 2 spielt Eichel-König", r.ok);
    r = R.karteSpielen(st, 3, "schellen-14-b"); ok("Erster Stich: Sitz 3 wirft Schellen-Ass", r.ok);
    ok("Erster Stich: höchste Karte der angespielten Farbe gewinnt (Sitz 0)", st.letzterStich && st.letzterStich.gewinner === 0 && st.letzterStich.nr === 1, st.letzterStich && st.letzterStich.gewinner);
    ok("Erster Stich: Trumpf zählte nicht (Herz-Karten blieben auf der Hand)", st.haende[1].some(function (k) { return k.id === "herz-13-a"; }) && st.haende[2].some(function (k) { return k.id === "herz-7-a"; }));
    gleich("Erster Stich: 4 Talonkarten nachgezogen", [0, 1, 2, 3].map(function (s) { return st.haende[s].length; }), [5, 5, 5, 5]);
  }
  {
    /* Reine Trumpfhand darf im ersten Stich Trumpf spielen. */
    const deal = mkDeal([
      [K("herz", 14, "b"), K("herz", 13, "b"), K("herz", 12, "b"), K("herz", 11, "b"), K("herz", 10, "b")],
      [K("eichel", 14, "a"), K("eichel", 10, "a"), K("eichel", 13, "a"), K("eichel", 12, "a"), K("eichel", 11, "a")],
      [K("gras", 14, "a"), K("gras", 10, "a"), K("gras", 13, "a"), K("gras", 12, "a"), K("gras", 11, "a")],
      [K("schellen", 14, "a"), K("schellen", 10, "a"), K("schellen", 13, "a"), K("schellen", 12, "a"), K("schellen", 11, "a")]
    ], { trumpf: "herz" });
    const st = startMit(deal, { geber: 3 });
    const erl = R.erlaubteKarten(st, 0);
    ok("Reine Trumpfhand: alle 5 Trümpfe im ersten Stich erlaubt", erl.length === 5, erl.join(","));
    ok("Reine Trumpfhand: Trumpf darf angespielt werden", R.karteSpielen(st, 0, "herz-14-b").ok);
  }

  /* -------------------------------------------------------- Stichgewinner */
  function stich(list) { return list.map(function (x, i) { return { sitz: i, karte: x }; }); }
  gleich("Stich: Trumpf 7 schlägt Farb-Ass", R.stichGewinner(stich([K("eichel", 14), K("herz", 7), K("gras", 14), K("schellen", 14)]), "herz", false), 1);
  gleich("Stich: höchster Trumpf gewinnt", R.stichGewinner(stich([K("herz", 10), K("herz", 14), K("herz", 12), K("herz", 7)]), "herz", false), 1);
  gleich("Stich: höchste angespielte Farbe gewinnt", R.stichGewinner(stich([K("gras", 10), K("gras", 14), K("eichel", 14), K("schellen", 14)]), "herz", false), 1);
  gleich("Stich: andere Farbe ohne Trumpf sticht nicht", R.stichGewinner(stich([K("eichel", 10), K("gras", 14), K("herz", 14), K("gras", 13)]), "schellen", false), 0);
  gleich("Stich: gleiche Karte – zuerst gespielte gewinnt", R.stichGewinner(stich([K("gras", 14, "b"), K("gras", 14, "a"), K("gras", 7), K("gras", 10)]), "herz", false), 0);
  gleich("Erster Stich: Trumpf sticht nicht (Farbe ass gewinnt)", R.stichGewinner(stich([K("gras", 10), K("herz", 14), K("gras", 7), K("schellen", 14)]), "herz", true), 0);
  gleich("Erster Stich: höchste angespielte Farbe gewinnt", R.stichGewinner(stich([K("gras", 7), K("herz", 14), K("gras", 10), K("gras", 14)]), "herz", true), 3);
  gleich("Erster Stich: Doppelkarte – zuerst gespielte gewinnt", R.stichGewinner(stich([K("gras", 10, "b"), K("gras", 10, "a"), K("gras", 7), K("eichel", 14)]), "herz", true), 0);

  /* ------------------------------------------------------------- Meldungen */
  gleich("Meldung: König+Ober Nicht-Trumpf = 20", R.meldeWert([K("eichel", 13), K("eichel", 12)].concat([K("gras", 7), K("herz", 7), K("schellen", 7)]), "herz"), 20);
  gleich("Meldung: König+Ober Trumpf = 40", R.meldeWert([K("herz", 13, "a"), K("herz", 12, "a"), K("gras", 7), K("eichel", 7), K("schellen", 7)], "herz"), 40);
  gleich("Meldung: Doppelpaar Trumpf = 80", R.meldeWert([K("herz", 13, "a"), K("herz", 13, "b"), K("herz", 12, "a"), K("herz", 12, "b"), K("gras", 7)], "herz"), 80);
  gleich("Meldung: zwei Farben = 20 + 40", R.meldeWert([K("eichel", 13), K("eichel", 12), K("herz", 13), K("herz", 12), K("gras", 7)], "herz"), 60);
  gleich("Meldung: König+Ober ohne Ober = 0", R.meldeWert([K("eichel", 13, "a"), K("eichel", 13, "b"), K("gras", 7), K("herz", 7), K("schellen", 7)], "herz"), 0);
  gleich("Meldung: König allein zählt nicht", R.meldeWert([K("eichel", 13), K("gras", 14), K("herz", 7), K("schellen", 7), K("herz", 10)], "gras"), 0);

  /* ------------------------------------------- Talon, Nachziehen, Zwang */
  {
    /* 20 Karten mit nur wenigen Augen (7er, Unter, Ober) auf die Hände,
       damit die ersten 7 Stiche sicher keine 101 Augen erreichen. */
    const low = R.neuesDeck().filter(function (k) { return k.wert === 7 || k.wert === 11 || k.wert === 12; });
    const sieben = low.filter(function (k) { return k.wert === 7; });
    const unter = low.filter(function (k) { return k.wert === 11; });
    const ober = low.filter(function (k) { return k.wert === 12; });
    ok("Testblatt: 8 Siebener, 8 Unter, 8 Ober", sieben.length === 8 && unter.length === 8 && ober.length === 8);
    const haende = [];
    for (let s = 0; s < 4; s++) {
      haende.push([sieben[s * 2], sieben[s * 2 + 1], unter[s * 2], unter[s * 2 + 1], ober[s]]);
    }
    const trumpfKarte = ober[4];
    const used = new Set();
    haende.forEach(function (h) { h.forEach(function (k) { used.add(k.id); }); });
    used.add(trumpfKarte.id);
    const rest = R.neuesDeck().filter(function (k) { return !used.has(k.id); });
    /* Talon-Reihenfolge: zuerst die restlichen 3 Ober, dann 4 Könige, dann Rest. */
    const erste = rest.filter(function (k) { return k.wert === 12; });
    const koenige = rest.filter(function (k) { return k.wert === 13; });
    const uebrige = rest.filter(function (k) { return k.wert !== 12 && k.wert !== 13; });
    const talon = erste.concat(koenige.slice(0, 4)).concat(koenige.slice(4)).concat(uebrige);
    ok("Testblatt: Talon 27 Karten", talon.length === 27 && erste.length === 3);
    const deal = mkDeal(haende, { trumpfKarte: trumpfKarte, talon: talon });
    const st = startMit(deal, { geber: 3 }); /* Vorhand = 0 */
    const talonVorher = st.talon.map(function (k) { return k.id; });
    /* Stich 1: Sitz 0 gewinnt mit Eichel-7? Nein: erst Test 1 nur Nachziehreihenfolge. */
    /* Wir spielen 7 Stiche mit der jeweils ersten erlaubten Karte. */
    let letzterGewinner = -1;
    for (let n = 1; n <= 7; n++) {
      ok("Talon: Runde läuft vor Stich " + n, st.phase === "spiel" && st.stichNr === n);
      const talonVorStich = st.talon.map(function (k) { return k.id; });
      const tkImTalon = st.trumpfKarteImTalon;
      spieleStich(st);
      if (st.phase !== "spiel") break;
      letzterGewinner = st.letzterStich.gewinner;
      ok("Talon: nach Stich " + n + " ziehen alle 4 eine Karte", [0, 1, 2, 3].every(function (s) { return st.haende[s].length === 5; }));
      if (n < 7) {
        const reihe = [letzterGewinner, (letzterGewinner + 1) % 4, (letzterGewinner + 2) % 4, (letzterGewinner + 3) % 4];
        if (talonVorStich.length >= 4) {
          for (let z = 0; z < 4; z++) {
            const karte = talonVorStich[z];
            ok("Talon: Stich " + n + " Zieher " + z + " (" + R.SITZ_NAME[reihe[z]] + ") bekommt " + karte,
              st.haende[reihe[z]].some(function (k) { return k.id === karte; }));
          }
          ok("Talon: Stich " + n + " 4 Karten verbraucht", st.talon.length === talonVorStich.length - 4);
        }
      } else {
        /* 7. Runde: Resttalon 1 versteckte Karte + offene Trumpfkarte. */
        ok("Talon: vor Stich 7 lagen noch 4 Karten im Talon", tkImTalon && talonVorStich.length === 3, talonVorStich.length);
      }
    }
    void talonVorher;
    ok("Talon: nach 7 Stichen ist der Talon leer", st.talonLeer === true && R.talonAnzahl(st) === 0 && st.talon.length === 0 && st.trumpfKarteImTalon === false);
    ok("Talon: offene Trumpfkarte beim letzten Zieher (Gewinner+3)", letzterGewinner >= 0 && st.haende[(letzterGewinner + 3) % 4].some(function (k) { return k.id === trumpfKarte.id; }),
      "Gewinner " + letzterGewinner + ", Trumpfkarte " + trumpfKarte.id);
    ok("Talon: Stichnummer 8 beginnt", st.stichNr === 8 && st.phase === "spiel");
    ok("Talon: beide Teams haben Stiche, keine 101 erreicht", st.sticheTeam[0] + st.sticheTeam[1] === 7 && st.augenTeam[0] < 101 && st.augenTeam[1] < 101 && st.sticheTeam[0] > 0 && st.sticheTeam[1] > 0,
      JSON.stringify({ stiche: st.sticheTeam, augen: st.augenTeam }));
    ok("Talon: erste 7 Stiche bleiben unter 101 Augen", st.augenTeam[0] + st.augenTeam[1] > 0 && st.augenTeam[0] + st.augenTeam[1] < 101,
      st.augenTeam.join(":"));
    ok("Talon: Log meldet Talon leer", st.log.some(function (z) { return /Talon leer/.test(z); }));
    /* Kartenbilanz nach 7 Stichen: 20 Hände + 0 Talon + 28 gespielte Karten. */
    const imSpiel = st.haende.reduce(function (s, h) { return s + h.length; }, 0) + st.stich.length;
    ok("Talon: 20 Karten auf den Händen", imSpiel === 20, imSpiel);

    /* Jetzt gelten Farbzwang, Trumpfzwang und Überbietpflicht. */
    const trumpf = st.trumpf;
    const lead = K("eichel", 10, "a");
    st.zug = 0;
    st.stich = [{ sitz: 3, karte: lead }];
    st.haende[0] = [K("eichel", 7, "a"), K("eichel", 14, "a"), K("herz", 14, "a"), K("gras", 14, "a"), K("schellen", 14, "a")]
      .filter(function (k) { return k.farbe === "eichel" || k.farbe === trumpf || k.farbe === "gras" || k.farbe === "schellen"; });
    let erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Farbe bedienen und überbieten (Eichel-Ass statt Eichel-7)",
      erl.length === 1 && erl[0] === "eichel-14-a", erl.join(","));
    st.haende[0] = [K("eichel", 7, "a"), K("eichel", 12, "a"), K("herz", 14, "a"), K("gras", 14, "a"), K("schellen", 14, "a")];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Farbe bedienen, kein Überbieten möglich → beide Eichel erlaubt",
      erl.sort().join(",") === "eichel-12-a,eichel-7-a", erl.join(","));
    st.haende[0] = [K("herz", 7, "a"), K("gras", 14, "a"), K("schellen", 14, "a"), K("herz", 14, "a"), K("gras", 7, "a")];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: keine Eichel → Trumpf spielen (Herz 7 und Herz Ass)", erl.sort().join(",") === "herz-14-a,herz-7-a", erl.join(","));
    st.stich = [{ sitz: 3, karte: K("gras", 10, "a") }, { sitz: 2, karte: K("herz", 10, "a") }];
    st.haende[0] = [K("herz", 7, "a"), K("herz", 14, "a"), K("eichel", 14, "a"), K("eichel", 12, "a"), K("schellen", 14, "a")];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Trumpfzwang mit Überbieten (nur Herz-Ass über Herz-10)", erl.length === 1 && erl[0] === "herz-14-a", erl.join(","));
    st.haende[0] = [K("herz", 7, "a"), K("herz", 12, "a"), K("eichel", 14, "a"), K("eichel", 12, "a"), K("schellen", 14, "a")];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Trumpfzwang ohne Überbieten (Herz-7 und Herz-Ober erlaubt)", erl.sort().join(",") === "herz-12-a,herz-7-a", erl.join(","));
    st.haende[0] = [K("eichel", 12, "a"), K("herz", 14, "a"), K("gras", 14, "a"), K("schellen", 14, "a"), K("gras", 7, "a")];
    st.stich = [{ sitz: 3, karte: K("eichel", 10, "a") }, { sitz: 2, karte: K("schellen", 14, "a") }];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Farbe bedienen trotz Trumpf im Stich (nur Eichel-Ober)", erl.length === 1 && erl[0] === "eichel-12-a", erl.join(","));
    st.haende[0] = [K("herz", 7, "x"), K("herz", 14, "x"), K("gras", 14, "a"), K("schellen", 14, "a"), K("eichel", 12, "a")];
    st.stich = [{ sitz: 3, karte: K("herz", 14, "a") }];
    erl = R.erlaubteKarten(st, 0);
    ok("Zwang: Trumpf angespielt → Trumpf bedienen (Herz 7 und Herz Ass)",
      erl.length === 2 && erl.every(function (id) { return id.indexOf("herz-") === 0; }), erl.join(","));
    ok("Zwang: Test auf Herz-Trumpf angepasst", trumpf === "herz");
  }
  {
    /* Solange Talon nicht leer: kein Zwang. */
    const deal = mkDeal([
      [K("eichel", 14, "a"), K("gras", 14, "a"), K("herz", 14, "a"), K("schellen", 14, "a"), K("eichel", 10, "a")],
      [K("eichel", 7, "a"), K("gras", 7, "a"), K("herz", 7, "a"), K("schellen", 7, "a"), K("eichel", 11, "a")],
      [K("gras", 10, "a"), K("gras", 11, "a"), K("gras", 12, "a"), K("gras", 13, "a"), K("herz", 10, "a")],
      [K("schellen", 10, "a"), K("schellen", 11, "a"), K("schellen", 12, "a"), K("schellen", 13, "a"), K("herz", 11, "a")]
    ], { trumpf: "herz" });
    const st = startMit(deal, { geber: 3 });
    st.stichNr = 5; st.talonLeer = false;
    st.stich = [{ sitz: 3, karte: K("eichel", 14, "b") }];
    st.zug = 0;
    const erl = R.erlaubteKarten(st, 0);
    ok("Talon offen: kein Farb-/Trumpfzwang (alle 5 Karten erlaubt)", erl.length === 5, erl.join(","));
  }

  /* ------------------------------------------------ Wertung, Aus, Gigackel */
  {
    const st = R.neuesSpiel({ bots: [false, false, false, false], seed: 7, ziel: 5 });
    st.augenTeam = [101, 30];
    st.sticheTeam = [2, 0];
    st.sticheSitze = [1, 0, 1, 0];
    const e = R.beendeHand(st, 0, { aus: true, gigackel: true });
    ok("Wertung: Gigackel = 2 Punkte", e.punkte === 2 && e.gigackel === true && e.aus === true && st.stand[0] === 2 && st.stand[1] === 0);
    ok("Wertung: Runde beendet, Partie läuft weiter (Ziel 5)", st.phase === "hand" && e.beendet === false && e.siegerPartie === -1);
    ok("Wertung: Posten und Text vorhanden", e.posten.length === 1 && /Gigackel/.test(e.text) && /Aus!/.test(e.text));
    const st2 = R.neuesSpiel({ bots: [false, false, false, false], seed: 8, ziel: 3 });
    st2.augenTeam = [102, 60];
    st2.sticheTeam = [1, 1];
    const e2 = R.beendeHand(st2, 0, { aus: true, gigackel: false });
    ok("Wertung: einfacher Sieg = 1 Punkt", e2.punkte === 1 && e2.gigackel === false && st2.stand[0] === 1);
    st2.stand = [2, 1];
    st2.augenTeam = [110, 20]; st2.sticheTeam = [2, 1];
    const e3 = R.beendeHand(st2, 0, { aus: true, gigackel: false });
    ok("Wertung: Ziel erreicht → Partie beendet, Sieger steht", e3.beendet === true && e3.siegerPartie === 0 && st2.phase === "ende" && st2.stand[0] === 3 && st2.ergebnis.siegerTeam === 0);
    ok("Wertung: naechsteRunde nach Partieende abgelehnt", R.naechsteRunde(st2).ok === false);
    const e4 = (function () {
      const st3 = R.neuesSpiel({ bots: [false, false, false, false], seed: 9, ziel: 5 });
      st3.augenTeam = [40, 30]; st3.sticheTeam = [1, 0];
      st3.meldStart = [20, 0, 40, 0];
      const w = R.rundenWerte(st3);
      return { w: w };
    })();
    ok("Meldungen zählen nur mit eigenem Stich: Team 1 ohne Stich bekommt 0", e4.w.melden[0] === 60 && e4.w.melden[1] === 0 && JSON.stringify(e4.w.gesamt) === "[100,30]", JSON.stringify(e4.w));
    ok("Meldungen: Team mit Stich addiert seine Meldungen", e4.w.gesamt[0] === 40 + 20 + 40);
  }

  /* ---------------------------------------------------------- Neues Geben */
  {
    const st = R.neuesSpiel({ bots: [false, false, false, false], seed: 55, ziel: 5, geber: 1 });
    ok("Geber 1: Vorhand 2", st.geber === 1 && st.vorhand === 2 && st.zug === 2);
    st.augenTeam = [60, 0];
    const alt = st.stand.slice();
    const r = R.naechsteRunde(st);
    ok("naechsteRunde vor Rundenende abgelehnt", r.ok === false);
    st.augenTeam = [120, 40]; st.sticheTeam = [2, 1];
    R.beendeHand(st, 0, { aus: true });
    ok("Runde beendet → naechsteRunde klappt", st.phase === "hand" && R.naechsteRunde(st).ok === true);
    ok("Geber wechselt im Uhrzeigersinn (1 → 2), Vorhand = 3, Runde 2", st.geber === 2 && st.vorhand === 3 && st.runde === 2 && st.stand[0] === alt[0] + 1);
    ok("Neue Runde: 5 Karten, Trompffarbe gesetzt, Talon 27", st.haende.every(function (h) { return h.length === 5; }) && st.talon.length === 27 && !!st.trumpf);
    ok("Neue Runde: Zufallsziel 7 fällt auf Standard 5 zurück", R.neuesSpiel({ ziel: 7, bots: [false, false, false, false] }).ziel === 5);
    ok("Ziele 3, 5, 10 werden übernommen", [3, 5, 10].every(function (z) { return R.neuesSpiel({ ziel: z, bots: [false, false, false, false] }).ziel === z; }));
  }

  /* --------------------------------------------------------------- Sicht */
  {
    const st = R.neuesSpiel({ bots: [false, true, true, true], seed: 77, ziel: 5, stufe: "schwer" });
    const me = st.zug;
    const s = R.sicht(st, me);
    ok("Sicht: eigene Hand 5 Karten", s.hand.length === 5 && s.sitz === me && s.team === R.teamVon(me) && s.partner === R.partnerVon(me));
    ok("Sicht: fremde Hände fehlen (kein hand-Feld bei Spielern)", s.spieler.every(function (p) { return !("hand" in p); }) && s.spieler.every(function (p) { return p.handAnzahl === 5; }));
    ok("Sicht: Talon nur als Anzahl, nicht als Liste", s.talonAnzahl === 28 && !("talon" in s));
    ok("Sicht: Trumpf und offene Trumpfkarte öffentlich", s.trumpf === st.trumpf && s.trumpfKarte && s.trumpfKarte.id === st.trumpfKarte.id && s.trumpfKarteImTalon === true);
    ok("Sicht: erlaubte Karten und Zug vorhanden", s.erlaubt.length > 0 && s.zug === st.zug && s.zwang === false && s.ersterStich === true);
    ok("Sicht: Bot-Stufen der Mitspieler", s.spieler[1].bot === true && s.spieler[1].stufe === "schwer" && s.spieler[0].bot === false);
    ok("Sicht: niemand bekommt Zufallsgenerator oder versteckte Hände", !JSON.stringify(s).includes("_rng") && s.spieler.every(function (p) { return p.hand === undefined; }));
    const anderer = (me + 1) % 4;
    const sAndere = R.sicht(st, anderer);
    ok("Sicht: anderer Sitz sieht seine eigene Hand, nicht die fremde",
      sAndere.hand.every(function (k) { return !s.hand.some(function (x) { return x.id === k.id; }); }) && sAndere.sitz === anderer);
    ok("Sicht: öffentliche Werte gleich (Stich, Stand, Trumpf)", JSON.stringify(s.stand) === JSON.stringify(sAndere.stand) && s.trumpf === sAndere.trumpf && s.stich.length === sAndere.stich.length);
  }

  /* --------------------------------------------------------- Bot-Partien */
  const stats = { partien: 0, runden: 0, zuege: 0, aus: 0, gigackel: 0, fuenfSiebener: 0, talonLeerRunden: 0, proStufe: {} };
  function spieleBotPartie(stufe, seed, ziel) {
    const st = R.neuesSpiel({ bots: [true, true, true, true], stufen: [stufe, stufe, stufe, stufe], ziel: ziel || 3, seed: seed });
    let zuege = 0, schutz = 0, letzteRundeErfasst = 0, fehler = 0, meldung = "";
    const ps = stats.proStufe[stufe] || (stats.proStufe[stufe] = { partien: 0, runden: 0, zuege: 0, aus: 0, gigackel: 0, talonLeer: 0 });
    function erfasse() {
      if (!st.ergebnis || st.ergebnis.runde === letzteRundeErfasst) return;
      letzteRundeErfasst = st.ergebnis.runde;
      const e = st.ergebnis;
      stats.runden++; ps.runden++;
      if (e.aus) { stats.aus++; ps.aus++; }
      if (e.gigackel) { stats.gigackel++; ps.gigackel++; }
      if (e.fuenfSiebener) stats.fuenfSiebener++;
      ok("Bot " + stufe + "/" + seed + ": Sieger hat mindestens 101 Augen oder Fünf Siebener",
        e.fuenfSiebener || e.gesamtTeam[e.partie] >= 101, JSON.stringify(e.gesamtTeam));
      ok("Bot " + stufe + "/" + seed + ": Punkte stimmen (Gigackel 2, sonst 1)",
        e.punkte === (e.gigackel ? 2 : 1), e.punkte + "/" + e.gigackel);
      ok("Bot " + stufe + "/" + seed + ": Stand = alter Stand + Punkte",
        e.standNachher[0] + e.standNachher[1] === st.stand[0] + st.stand[1] && e.standNachher[e.partie] >= e.punkte);
      ok("Bot " + stufe + "/" + seed + ": Gigackel nur bei 0 Stichen des Verlierers",
        !e.gigackel || e.sticheTeam[1 - e.partie] === 0);
    }
    while (st.phase !== "ende" && schutz++ < 30000) {
      if (st.phase === "hand") {
        erfasse();
        const r = R.naechsteRunde(st);
        if (!r.ok) { fehler++; meldung = "naechsteRunde: " + r.fehler; break; }
        continue;
      }
      if (st.phase === "ende") break;
      const sicht = R.sicht(st, st.zug);
      ok("Bot " + stufe + "/" + seed + ": Sicht am Zug", !!sicht && sicht.zug === st.zug);
      const a = B.aktion(sicht);
      if (!a || a.art !== "karte") { fehler++; meldung = "Bot liefert keine Karte"; break; }
      ok("Bot " + stufe + "/" + seed + ": eigene Karte gewählt", sicht.hand.some(function (k) { return k.id === a.karte; }));
      const r = R.karteSpielen(st, st.zug, a.karte);
      if (!r.ok) { fehler++; meldung = "karteSpielen: " + r.fehler; break; }
      zuege++; stats.zuege++; ps.zuege++;
      if (st.talonLeer && !st.ergebnis) {
        if (!ps.talonLeerGesehen) {
          ps.talonLeerGesehen = true;
          ok("Bot " + stufe + "/" + seed + ": Talon leer ab Stich 8 mit 5 Karten je Hand",
            st.stichNr === 8 && st.haende.every(function (h) { return h.length === 5; }) && st.talon.length === 0 && st.trumpfKarteImTalon === false,
            JSON.stringify({ stichNr: st.stichNr, groessen: st.haende.map(function (h) { return h.length; }) }));
          stats.talonLeerRunden++; ps.talonLeer++;
        }
      }
      if (st.phase === "spiel") {
        /* Kartenbilanz der laufenden Runde: 20 Hände + 28 Talon + 4 je Stich = 48. */
        const imSpiel = st.haende.reduce(function (s, h) { return s + h.length; }, 0) + st.stich.length;
        const talon = R.talonAnzahl(st);
        const fertig = st.stichNr - 1;
        ok("Bot " + stufe + "/" + seed + ": 48 Karten in der Bilanz", imSpiel + talon + fertig * 4 === 48, imSpiel + "+" + talon + "+" + fertig * 4);
        const augen = st.haende.reduce(function (s, h) { return s + h.reduce(function (a, k) { return a + R.kartenWert(k); }, 0); }, 0)
          + st.talon.reduce(function (s, k) { return s + R.kartenWert(k); }, 0)
          + (st.trumpfKarteImTalon ? R.kartenWert(st.trumpfKarte) : 0)
          + st.stich.reduce(function (s, x) { return s + R.kartenWert(x.karte); }, 0)
          + st.augenTeam[0] + st.augenTeam[1];
        ok("Bot " + stufe + "/" + seed + ": 240 Augen in der Bilanz", augen === 240, augen);
      } else {
        erfasse();
      }
    }
    ok("Bot " + stufe + "/" + seed + ": Partie beendet", st.phase === "ende" && fehler === 0, meldung || st.phase);
    ok("Bot " + stufe + "/" + seed + ": Ziel erreicht", Math.max(st.stand[0], st.stand[1]) >= st.ziel && Math.min(st.stand[0], st.stand[1]) < st.ziel, st.stand.join(":") + " Ziel " + st.ziel);
    stats.partien++; ps.partien++;
    return { st: st, zuege: zuege };
  }
  ["leicht", "mittel", "schwer"].forEach(function (stufe) {
    for (let i = 0; i < 8; i++) spieleBotPartie(stufe, 1000 + i * 17, 3);
  });
  ok("Bot-Partien: 24 komplette Partien (8 je Stufe)", stats.partien === 24 && stats.proStufe.leicht.partien === 8 && stats.proStufe.mittel.partien === 8 && stats.proStufe.schwer.partien === 8);
  ok("Bot-Partien: Viele Runden und Züge gespielt", stats.runden >= 40 && stats.zuege > 2000, stats.runden + " Runden, " + stats.zuege + " Züge");
  ok("Bot-Partien: Aus-Wertung kam vor und Gigackel wurde gesehen", stats.aus >= 10 && stats.gigackel >= 1, stats.aus + " Aus, " + stats.gigackel + " Gigackel, " + stats.talonLeerRunden + " Runden mit leerem Talon");

  if (fehlgeschlagen === 0) {
    console.log("GRÜN: " + bestanden + " Prüfungen bestanden, 0 fehlgeschlagen.");
    console.log("Bot-Statistik: " + JSON.stringify(stats));
    process.exit(0);
  } else {
    console.log("ROT: " + bestanden + " bestanden, " + fehlgeschlagen + " fehlgeschlagen.");
    fehlerListe.slice(0, 20).forEach(function (f) { console.log(" - " + f); });
    process.exit(1);
  }
})();
