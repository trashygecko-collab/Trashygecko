/* Canasta – Computergegner.

   Die Bots bekommen ausschließlich die öffentliche Sicht aus regeln.js (eigene
   Hand, Tisch, obere Ablage, offene Dreien, Punktestände). Gegnerische Hände
   und die Reihenfolge des Nachziehstapels sehen sie nie.

   Bot.aktionen(sicht) liefert eine oder mehrere regelkonforme Aktionen für den
   aktuellen Zug. Oberfläche und Prüfskripte führen sie über die normalen
   Regel-Aktionen aus; jede Aktion wird dort erneut geprüft.

   Stufen:
     leicht  – meldet nur klare Sätze aus drei natürlichen Karten, nimmt nie
               die Ablage, wirft die höchste unpassende Karte ab
     mittel  – öffnet geplant mit mehreren Figuren, nimmt die Ablage wenn
               erlaubt, nutzt Wild für kleine Figuren und legt passende Karten an
     schwer  – wie mittel, zieht Canastas vor und hält wilde Karten länger
               zusammen */
(function (root, factory) {
  var R = root.CanastaRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.CanastaBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    const p = sicht.spieler && sicht.spieler[sicht.sitz];
    const s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }

  /* Wie viel ist eine Karte fürs Behalten wert? Wilde Karten sind Punkte und
     Flexibilität, gleiche natürliche Ränge sind der Anfang einer Figur. */
  function kartenPotenzial(karte, hand) {
    if (R.istWild(karte)) return R.istJoker(karte) ? 32 : 24;
    if (karte.wert === 3) return 0;
    let p = 0;
    for (const a of hand) {
      if (a.id === karte.id || R.istWild(a)) continue;
      if (a.wert === karte.wert) p += 7;
    }
    if (karte.wert >= 13) p += 1;
    return p;
  }

  function waehleAbwurf(sicht, hand, verbotenId) {
    const karten = hand.filter((k) => k.id !== verbotenId);
    if (karten.length === 0) return null;
    if (karten.length === 1) return karten[0].id;
    const stufe = stufeVon(sicht);
    const nat = karten.filter((k) => !R.istWild(k));
    const wild = karten.filter(R.istWild);
    if (nat.length === 0) {
      /* Nur wilde Karten übrig: die 2 vor dem Joker abwerfen. */
      let best = wild[0];
      for (const k of wild) if (R.kartenWert(k) < R.kartenWert(best)) best = k;
      return best.id;
    }
    if (stufe === "leicht") {
      let best = nat[0];
      for (const k of nat) {
        if (R.kartenWert(k) > R.kartenWert(best) ||
            (R.kartenWert(k) === R.kartenWert(best) && k.wert === 3)) best = k;
      }
      return best.id;
    }
    const gewicht = stufe === "schwer" ? 1.6 : 1.1;
    const punktGewicht = stufe === "schwer" ? 0.7 : 0.5;
    let best = nat[0];
    let bestScore = Infinity;
    for (const k of nat) {
      const score = kartenPotenzial(k, hand) * gewicht - R.kartenWert(k) * punktGewicht;
      if (score < bestScore || (score === bestScore && R.kartenWert(k) > R.kartenWert(best))) {
        best = k; bestScore = score;
      }
    }
    return best.id;
  }

  /* Mögliche neue Figuren aus der Hand: gleiche natürliche Ränge, optional
     mit Wild (2en/Joker) aufgefüllt. */
  function meldKandidaten(hand, stufe) {
    const wilds = hand.filter(R.istWild);
    const out = [];
    for (const wert of R.MELDBARE_WERTE) {
      const nat = hand.filter((k) => !R.istWild(k) && k.wert === wert);
      if (nat.length < 2) continue;
      if (nat.length >= 3) {
        const ks = nat.slice(0, R.MELD_MAX);
        const ana = R.analysiereMeld(ks);
        if (ana) out.push({ wert, karten: ks, ids: ks.map((k) => k.id), punkte: ana.punkte, wild: 0, canasta: ana.canasta });
      }
      if (stufe === "leicht") continue;
      const wMax = Math.min(R.WILD_MAX, wilds.length);
      for (let w = 1; w <= wMax; w++) {
        const used = Math.min(nat.length, R.MELD_MAX - w);
        if (used < 2 || used + w < R.MELD_MIN) continue;
        const ks = nat.slice(0, used).concat(wilds.slice(0, w));
        const ana = R.analysiereMeld(ks);
        if (ana) out.push({ wert, karten: ks, ids: ks.map((k) => k.id), punkte: ana.punkte, wild: w, canasta: ana.canasta });
      }
    }
    return out;
  }

  function ziehAktion(sicht) {
    const stufe = stufeVon(sicht);
    if (stufe === "leicht") return { art: "ziehen", quelle: "stapel" };
    if (sicht.ablageOben && !sicht.ablageMoeglich) return { art: "ziehen", quelle: "ablage" };
    return { art: "ziehen", quelle: "stapel" };
  }

  function planeHandeln(sicht) {
    const stufe = stufeVon(sicht);
    const team = sicht.team;
    const offen = !!(sicht.offen && sicht.offen[team]);
    const bedarf = sicht.bedarf;
    const aktionen = [];
    let rest = (sicht.hand || []).slice();
    const pflichtId = (sicht.vomAblagestapel && rest.some((k) => k.id === sicht.vomAblagestapel))
      ? sicht.vomAblagestapel : null;
    function nimm(ids) {
      const s = new Set(ids);
      rest = rest.filter((k) => !s.has(k.id));
    }

    if (!offen) {
      const entwurfSumme = (sicht.entwurf || []).reduce((a, m) => a + m.punkte, 0);
      const need = Math.max(0, bedarf - entwurfSumme);
      if (need > 0) {
        const plan = R.findeEroeffnung(rest, need, pflichtId);
        if (plan && plan.length) {
          /* Die aufgenommene Ablagekarte muss zuerst ausgelegt werden. */
          const reihenfolge = plan.slice().sort((a, b) => {
            const pa = pflichtId && a.ids.includes(pflichtId) ? 1 : 0;
            const pb = pflichtId && b.ids.includes(pflichtId) ? 1 : 0;
            return pb - pa;
          });
          return reihenfolge.map((m) => ({ art: "neu", karten: m.ids.slice() }));
        }
        if ((sicht.entwurf || []).length) return [{ art: "entwurfZurueck", index: 0 }];
        const ab = waehleAbwurf(sicht, rest, pflichtId);
        return ab ? [{ art: "abwerfen", karte: ab }] : [];
      }
    }

    /* Die aufgenommene Ablagekarte zuerst in einer neuen Figur auslegen. */
    if (pflichtId) {
      const top = rest.find((k) => k.id === pflichtId);
      let ks = [top].concat(rest.filter((k) => k.id !== pflichtId && !R.istWild(k) && k.wert === top.wert));
      if (ks.length > R.MELD_MAX) ks = ks.slice(0, R.MELD_MAX);
      const maxUse = rest.length - 1;
      if (ks.length > maxUse) ks = ks.slice(0, maxUse);
      if (ks.length >= R.MELD_MIN && R.analysiereMeld(ks)) {
        aktionen.push({ art: "neu", karten: ks.map((k) => k.id) });
        nimm(ks.map((k) => k.id));
      }
    }

    /* Neue Figuren auslegen, solange eine Karte zum Ablegen bleibt. */
    let sicherung = 0;
    while (sicherung++ < 30) {
      const kands = meldKandidaten(rest, stufe).filter((c) => rest.length - c.ids.length >= 1);
      if (!kands.length) break;
      kands.sort((a, b) => {
        if (stufe === "schwer") {
          const ca = a.canasta ? 1 : 0, cb = b.canasta ? 1 : 0;
          if (ca !== cb) return cb - ca;
        }
        return (b.ids.length - a.ids.length) || (b.punkte - a.punkte);
      });
      const c = kands[0];
      aktionen.push({ art: "neu", karten: c.ids.slice() });
      nimm(c.ids);
    }

    /* Passende Karten an Figuren auf dem Tisch anlegen (eigene zuerst). */
    const laengen = new Map((sicht.tisch || []).map((m) => [m.id, m.karten.length]));
    let wieder = true;
    let runden = 0;
    while (wieder && runden++ < 40) {
      wieder = false;
      if (rest.length - 1 < 1) break;
      const sortiert = rest.slice().sort((a, b) => R.kartenWert(b) - R.kartenWert(a));
      for (const k of sortiert) {
        if (R.istWild(k) || k.wert < 4 || k.id === pflichtId) continue;
        const tisch = sicht.tisch || [];
        const eigene = tisch.filter((m) => m.wert === k.wert && m.team === team && (laengen.get(m.id) || 0) < R.MELD_MAX);
        const fremde = tisch.filter((m) => m.wert === k.wert && m.team !== team && (laengen.get(m.id) || 0) < R.MELD_MAX);
        const ziel = eigene.concat(fremde)[0];
        if (!ziel) continue;
        aktionen.push({ art: "anlegen", karte: k.id, meldId: ziel.id });
        laengen.set(ziel.id, (laengen.get(ziel.id) || 0) + 1);
        nimm([k.id]);
        wieder = true;
        break;
      }
    }

    const ab = waehleAbwurf(sicht, rest, pflichtId);
    if (ab) aktionen.push({ art: "abwerfen", karte: ab });
    return aktionen;
  }

  function aktionen(sicht) {
    if (!sicht) return [];
    if (sicht.phase === "ziehen") return [ziehAktion(sicht)];
    if (sicht.phase === "handeln") return planeHandeln(sicht);
    return [];
  }

  return {
    meldKandidaten, waehleAbwurf, ziehAktion, planeHandeln, aktionen
  };
});
