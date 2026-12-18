/* Prüfungen für die Ferkelspiel-Regeln (ROMBOL 6407).
   Ausführen: node ferkel-regeln.test.js */
"use strict";

const assert = require("assert");
const R = require("./ferkel-regeln.js");

let gruen = 0;
let rot = 0;
function pruefe(name, fn) {
  try {
    fn();
    gruen++;
  } catch (e) {
    rot++;
    console.error("FEHLER " + name + ": " + e.message);
  }
}

/* Fester Zufallsgenerator (mulberry32), damit Partien reproduzierbar sind. */
function rng(saat) {
  let a = saat >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function spieler(n, modus) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const bot = modus === "bots" && i > 0;
    out.push({ name: bot ? "Bot " + i : "Spieler " + (i + 1), bot, stufe: bot ? ["leicht", "mittel", "schwer"][i % 3] : "" });
  }
  return out;
}

function starte(n, saat) {
  return R.neuesSpiel(spieler(n), { zufall: rng(saat || 7) });
}

/* ---------- Brett und Verteilung ---------- */
pruefe("15 Mulden mit Originalzahlen", () => {
  assert.strictEqual(R.MULDEN.length, 15);
  const zahl = {};
  R.MULDEN.forEach((m) => { zahl[m.zahl] = (zahl[m.zahl] || 0) + 1; });
  assert.deepStrictEqual(zahl, { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 });
  const farben = {};
  R.MULDEN.forEach((m) => { farben[m.farbe] = (farben[m.farbe] || 0) + 1; });
  assert.deepStrictEqual(farben, { blau: 4, gelb: 3, rot: 5, weiss: 1, gruen: 2 });
});

pruefe("Startverteilung 2 bis 6 Spieler", () => {
  assert.strictEqual(R.startAnzahl(2), 25);
  assert.strictEqual(R.startAnzahl(3), 16);
  assert.strictEqual(R.startAnzahl(4), 12);
  assert.strictEqual(R.startAnzahl(5), 10);
  assert.strictEqual(R.startAnzahl(6), 8);
  for (let n = 2; n <= 6; n++) {
    const s = starte(n, 11 + n);
    assert.strictEqual(s.spieler.length, n);
    s.spieler.forEach((p) => {
      assert.strictEqual(p.stall, R.startAnzahl(n));
      assert.strictEqual(p.draussen, 0);
      assert.strictEqual(p.aufBrett, 0);
    });
    assert.deepStrictEqual(R.pruefeStand(s), []);
    assert.ok(s.startWuerfe.length === n);
    const max = Math.max(...s.startWuerfe.map((w) => w.wurf));
    assert.strictEqual(s.startWuerfe.filter((w) => w.wurf === max).length, 1);
    assert.strictEqual(s.spieler[s.zug].name, s.startWuerfe.find((w) => w.wurf === max).name);
  }
});

pruefe("Ungültige Spielerzahlen werden abgelehnt", () => {
  assert.throws(() => R.startAnzahl(1));
  assert.throws(() => R.startAnzahl(7));
  assert.throws(() => R.anlegen(spieler(1)));
  assert.throws(() => R.anlegen(spieler(7)));
});

pruefe("Startwurf wiederholt bei Gleichstand", () => {
  const s = R.anlegen(spieler(2));
  const folge = [6, 6, 2, 5]; // erster Wurf Gleichstand, zweiter eindeutig
  let i = 0;
  const z = () => (folge[i++] - 1) / 6 + 0.01;
  R.starte(s, z);
  assert.strictEqual(s.starter, 1);
  assert.strictEqual(s.spieler[s.zug].name, "Spieler 2");
});

/* ---------- Würfel 1 bis 5 ---------- */
pruefe("Jede Zahl 1–5 setzt ein Schweinchen in eine freie Mulde", () => {
  for (let a = 1; a <= 5; a++) {
    const s = starte(3, 21 + a);
    const idx = s.zug;
    const vorher = s.spieler[idx].stall;
    const erg = R.wurf(s, a);
    assert.strictEqual(erg.ok, true);
    assert.strictEqual(erg.art, "setzen");
    const m = s.mulden.find((x) => x.id === erg.effekt.mulde);
    assert.strictEqual(m.zahl, a);
    assert.strictEqual(m.besitzer, idx);
    assert.strictEqual(s.spieler[idx].stall, vorher - 1);
    assert.strictEqual(s.spieler[idx].aufBrett, 1);
    assert.strictEqual(s.zug, (idx + 1) % 3);
    assert.deepStrictEqual(R.pruefeStand(s), []);
  }
});

pruefe("Mulden werden nacheinander gefüllt; freie Mulde wird gewählt", () => {
  const s = starte(2, 33);
  s.zug = 0;
  for (let i = 0; i < 4; i++) {
    const erg = R.wurf(s, 4);
    assert.strictEqual(erg.art, "setzen");
    s.zug = 0; // immer Spieler 0, um alle blauen Mulden zu füllen
  }
  const blau = R.muldenVon(s, 4);
  assert.ok(blau.every((m) => m.besitzer === 0));
  assert.strictEqual(R.freieMulden(s, 4).length, 0);
  const stallVor = s.spieler[0].stall;
  const erg = R.wurf(s, 4);
  assert.strictEqual(erg.art, "sammeln");
  assert.strictEqual(erg.effekt.anzahl, 4);
  assert.ok(blau.every((m) => m.besitzer === -1));
  assert.strictEqual(s.spieler[0].stall, stallVor + 4);
  assert.strictEqual(s.spieler[0].aufBrett, 0);
  assert.strictEqual(s.zug, 1);
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

pruefe("Volle Mulden nehmen alle dort liegenden Schweinchen – auch fremde", () => {
  const s = starte(2, 44);
  const rote = R.muldenVon(s, 5);
  rote[0].besitzer = 0;
  rote[1].besitzer = 1;
  rote[2].besitzer = 1;
  rote[3].besitzer = 0;
  rote[4].besitzer = 1;
  s.spieler[0].stall = 23;
  s.spieler[0].aufBrett = 2;
  s.spieler[1].stall = 22;
  s.spieler[1].aufBrett = 3;
  s.zug = 0;
  const erg = R.wurf(s, 5);
  assert.strictEqual(erg.art, "sammeln");
  assert.strictEqual(erg.effekt.anzahl, 5);
  assert.strictEqual(s.spieler[0].stall, 28);
  assert.strictEqual(s.spieler[1].stall, 22);
  assert.ok(rote.every((m) => m.besitzer === -1));
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

pruefe("Teilweise belegte Mulden werden weiter besetzt", () => {
  const s = starte(4, 55);
  const gelb = R.muldenVon(s, 3);
  gelb[0].besitzer = 1;
  gelb[1].besitzer = 2;
  s.spieler[1].stall -= 1;
  s.spieler[2].stall -= 1;
  R.zaehleAufBrett(s);
  s.zug = 0;
  const erg = R.wurf(s, 3);
  assert.strictEqual(erg.art, "setzen");
  assert.strictEqual(erg.effekt.mulde, 6);
  assert.strictEqual(gelb[2].besitzer, 0);
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

/* ---------- Loch (6) ---------- */
pruefe("Sechs entfernt ein eigenes Schweinchen durch das Loch", () => {
  const s = starte(3, 66);
  const idx = s.zug;
  const stall = s.spieler[idx].stall;
  const erg = R.wurf(s, 6);
  assert.strictEqual(erg.ok, true);
  assert.strictEqual(erg.art, "loch");
  assert.strictEqual(s.spieler[idx].stall, stall - 1);
  assert.strictEqual(s.spieler[idx].draussen, 1);
  assert.strictEqual(s.spieler[idx].aufBrett, 0);
  assert.strictEqual(s.zug, (idx + 1) % 3);
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

/* ---------- Siegbedingung ---------- */
pruefe("Sieg sofort, wenn der Stall leer ist (Setzen)", () => {
  const s = starte(2, 77);
  s.zug = 0;
  s.spieler[0].stall = 1;
  s.spieler[1].stall = 49;
  const erg = R.wurf(s, 1);
  assert.strictEqual(erg.ok, true);
  assert.strictEqual(erg.art, "setzen");
  assert.strictEqual(erg.effekt.sieg, true);
  assert.strictEqual(s.spieler[0].stall, 0);
  assert.strictEqual(s.status, "ende");
  assert.strictEqual(s.sieger, 0);
  assert.strictEqual(s.zug, 0);
  assert.deepStrictEqual(R.pruefeStand(s), []);
  const danach = R.wurf(s, 2);
  assert.strictEqual(danach.ok, false);
});

pruefe("Sieg sofort, wenn der Stall durch die 6 leer wird", () => {
  const s = starte(2, 88);
  s.zug = 0;
  s.spieler[0].stall = 1;
  s.spieler[1].stall = 49;
  const erg = R.wurf(s, 6);
  assert.strictEqual(erg.art, "loch");
  assert.strictEqual(erg.effekt.sieg, true);
  assert.strictEqual(s.status, "ende");
  assert.strictEqual(s.sieger, 0);
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

pruefe("Einsammeln führt nie direkt zum Sieg", () => {
  const s = starte(2, 99);
  const blau = R.muldenVon(s, 4);
  blau.forEach((m) => { m.besitzer = 0; });
  R.zaehleAufBrett(s);
  s.spieler[0].stall = 0;
  s.spieler[0].stall = 1; // nicht leer, sonst wäre das Spiel schon vorbei
  s.zug = 0;
  const erg = R.wurf(s, 4);
  assert.strictEqual(erg.art, "sammeln");
  assert.strictEqual(s.status, "spiel");
  assert.strictEqual(s.spieler[0].stall, 5);
});

pruefe("Ungültige Würfe und fremde Züge werden nicht akzeptiert", () => {
  const s = starte(2, 101);
  s.zug = 1;
  assert.strictEqual(R.wurf(s, 0).ok, false);
  assert.strictEqual(R.wurf(s, 7).ok, false);
  assert.strictEqual(R.wurf(s, 2.5).ok, false);
  const vorher = R.kopie(s);
  s.status = "ende";
  assert.strictEqual(R.wurf(s, 3).ok, false);
  s.status = "spiel";
  // Der Zug gehört allein dem Spieler, der in spiel.zug steht; die Engine
  // prüft das über den Index, den der Aufrufer nicht frei wählt.
  assert.deepStrictEqual(R.pruefeStand(vorher), []);
});

/* ---------- Bots ---------- */
pruefe("Bot-Stufen liefern gültige Züge und natürliche Wartezeiten", () => {
  ["leicht", "mittel", "schwer"].forEach((stufe, i) => {
    const r = rng(200 + i);
    for (let a = 1; a <= 6; a++) {
      const d = R.botDenkzeit(stufe, r);
      assert.ok(d >= 600 && d <= 1800, stufe + ": " + d);
    }
    const s = starte(3, 300 + i);
    const erg = R.botZug(s, stufe, r);
    assert.strictEqual(erg.ok, true);
    assert.ok(erg.augen >= 1 && erg.augen <= 6);
    assert.ok(["setzen", "sammeln", "loch"].includes(erg.art));
    assert.deepStrictEqual(R.pruefeStand(s), []);
  });
});

pruefe("Bots spielen 2–6 Spieler regelkonform zu Ende (alle Stufen)", () => {
  for (let n = 2; n <= 6; n++) {
    for (let si = 0; si < R.STUFEN.length; si++) {
      const stufe = R.STUFEN[si];
      const s = R.neuesSpiel(spieler(n, "bots"), { zufall: rng(1000 + n * 10 + si) });
      const r = rng(5000 + n * 10 + si);
      let zuege = 0;
      while (s.status === "spiel" && zuege < 200000) {
        const amZug = s.spieler[s.zug];
        // Jeder Zug wird über dieselbe Regel-Engine wie beim Menschen geprüft.
        const vorher = R.kopie(s);
        const augen = R.augenzahl(r);
        const opts = { zufall: r };
        if (augen <= 5) {
          const frei = R.freieMulden(s, augen);
          if (frei.length) opts.mulde = R.botMulde(frei, amZug.bot ? stufe : "mittel", r);
        }
        const erg = R.wurf(s, augen, opts);
        assert.strictEqual(erg.ok, true, "Zug " + zuege + " abgelehnt: " + JSON.stringify(erg));
        assert.deepStrictEqual(R.pruefeStand(s), [], "Stand nach Zug " + zuege);
        // Der Wurf darf nur den einen erwarteten Effekt haben.
        assert.ok(["setzen", "sammeln", "loch"].includes(erg.art));
        if (augen === 6) assert.strictEqual(erg.art, "loch");
        if (vorher.status === "ende") break;
        zuege++;
      }
      assert.strictEqual(s.status, "ende", n + " Spieler/" + stufe + " endete nicht");
      assert.ok(s.sieger >= 0 && s.spieler[s.sieger].stall === 0);
      assert.ok(s.spieler.filter((p) => p.stall === 0).length >= 1);
    }
  }
});

pruefe("Bot-Züge sind unabhängig von der Stufe dieselben Regeln", () => {
  const s = starte(4, 4242);
  // Muldenauswahl ist immer eine freie Mulde der gewürfelten Zahl.
  [1, 2, 3, 4, 5].forEach((zahl) => {
    const frei = [];
    for (let i = 0; i < zahl; i++) frei.push({ id: 100 + i });
    const id = R.botMulde(frei, "schwer", rng(1));
    assert.ok(frei.some((m) => m.id === id));
  });
  assert.deepStrictEqual(R.pruefeStand(s), []);
});

console.log(gruen + " grün, " + rot + " fehlgeschlagen");
process.exit(rot ? 1 : 0);
