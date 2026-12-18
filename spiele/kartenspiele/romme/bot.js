/* Rommé – Computergegner.

   Die Bots bekommen ausschließlich die öffentliche Sicht aus regeln.js
   (eigene Hand, Tisch, obere Ablage, Stapelanzahl, Punktestände). Gegnerische
   Hände und die Reihenfolge des Nachziehstapels sehen sie nie.

   Bot.aktionen(sicht) liefert eine oder mehrere regelkonforme Aktionen für
   den aktuellen Zug. Die Oberfläche und die Prüfskripte führen sie über die
   normalen Regel-Aktionen aus; jede Aktion wird dort erneut geprüft.

   Stufen:
     leicht  – öffnet nur mit einer einzelnen klaren Figur, nimmt nie die
               Ablage, wirft die höchste unpassende Karte ab
     mittel  – plant die Erstauslage über mehrere Figuren, nutzt die Ablage,
               wenn sie sofort verwendet werden kann, behält zusammenhängende Karten
     schwer  – wie mittel, bewertet Karten fürs Behalten genauer und legt
               möglichst viele Karten auf einmal aus */
(function (root, factory) {
  var R = root.RommeRegeln || (typeof require === "function" ? require("./regeln.js") : null);
  var B = factory(R);
  if (typeof module !== "undefined" && module.exports) module.exports = B;
  root.RommeBot = B;
})(typeof globalThis !== "undefined" ? globalThis : this, function (R) {
  "use strict";

  function stufeVon(sicht) {
    const p = sicht.spieler && sicht.spieler[sicht.sitz];
    const s = p && p.stufe;
    return s === "leicht" || s === "schwer" ? s : "mittel";
  }

  function kandidaten(hand) {
    const joker = hand.filter(R.istJoker);
    const nat = hand.filter((k) => !R.istJoker(k));
    const map = new Map();

    function nimm(analyse, cards) {
      if (!analyse) return;
      const ids = cards.map((k) => k.id).slice().sort();
      const key = analyse.art + "|" + ids.join(",");
      const alt = map.get(key);
      const neu = {
        art: analyse.art, karten: cards.slice(), ids: cards.map((k) => k.id),
        augen: analyse.augen, schluessel: key
      };
      if (!alt || neu.augen > alt.augen) map.set(key, neu);
    }

    /* Folgen: alle Fenster 1..14 (Ass tief = 1, Ass hoch = 14). */
    for (const farbe of R.FARBEN) {
      for (let len = 3; len <= 13; len++) {
        for (let start = 1; start <= 15 - len; start++) {
          const ende = start + len - 1;
          if (ende > 14) continue;
          const cards = [];
          const belegt = new Set();
          let fehlend = 0;
          let ok = true;
          for (let slot = start; slot <= ende; slot++) {
            const wert = (slot === 1 || slot === 14) ? 14 : slot;
            const k = nat.find((x) => x.farbe === farbe && x.wert === wert);
            if (k) {
              if (belegt.has(k.id)) { ok = false; break; }
              belegt.add(k.id);
              cards.push(k);
            } else {
              fehlend++;
            }
          }
          if (!ok || fehlend > 2 || fehlend > joker.length) continue;
          if (cards.length < 2 || (len === 3 && fehlend > 1)) continue;
          if (fehlend > 0) {
            for (let i = 0; i < fehlend; i++) cards.push(joker[i]);
          }
          if (cards.length !== len) continue;
          const analyse = R.analysiereMeld(cards, "folge");
          if (!analyse || analyse.farbe !== farbe) continue;
          nimm(analyse, cards);
        }
      }
    }

    /* Sätze: gleicher Wert, verschiedene Farben; Joker füllen fehlende Farben. */
    for (const wert of R.WERTE) {
      const proFarbe = {};
      for (const f of R.FARBEN) {
        const k = nat.find((x) => x.farbe === f && x.wert === wert);
        if (k) proFarbe[f] = k;
      }
      const farben = R.FARBEN.filter((f) => proFarbe[f]);
      if (farben.length < 2) continue;
      const subsets = [];
      for (let mask = 1; mask < (1 << farben.length); mask++) {
        const auswahl = farben.filter((_, i) => mask & (1 << i));
        if (auswahl.length >= 2) subsets.push(auswahl.map((f) => proFarbe[f]));
      }
      for (const basis of subsets) {
        const s = basis.length;
        if (s >= 3) {
          const a = R.analysiereMeld(basis, "satz");
          if (a) nimm(a, basis);
        }
        if (joker.length >= 1 && s + 1 >= 3 && s + 1 <= 4) {
          const cards = basis.concat([joker[0]]);
          const a = R.analysiereMeld(cards, "satz");
          if (a) nimm(a, cards);
        }
        if (joker.length >= 2 && s + 2 >= 3 && s + 2 <= 4) {
          const cards = basis.concat([joker[0], joker[1]]);
          const a = R.analysiereMeld(cards, "satz");
          if (a) nimm(a, cards);
        }
      }
    }
    return Array.from(map.values());
  }

  /* Sucht eine Erstauslage aus einer oder mehreren Figuren. maxUse lässt
     immer mindestens eine Karte zum Ablegen übrig. */
  function findeErstauslage(hand, need, mussId, stufe) {
    if (need <= 0) return [];
    const maxUse = hand.length - 1;
    if (maxUse < 3) return null;
    let cands = kandidaten(hand).filter((c) => c.ids.length <= maxUse);
    if (mussId && !hand.some((k) => k.id === mussId)) mussId = null;
    if (mussId) {
      cands = cands.slice().sort((a, b) => {
        const ma = a.ids.includes(mussId) ? 1 : 0;
        const mb = b.ids.includes(mussId) ? 1 : 0;
        if (ma !== mb) return mb - ma;
        return b.augen - a.augen || b.ids.length - a.ids.length;
      });
    } else {
      cands = cands.slice().sort((a, b) => b.augen - a.augen || b.ids.length - a.ids.length);
    }
    if (stufe === "leicht") {
      /* Leicht: bevorzugt eine einzelne klare Figur; reicht sie nicht,
         darf es ausnahmsweise auch eine Kombination sein. */
      for (const c of cands) {
        if (c.augen >= need && (!mussId || c.ids.includes(mussId))) return [c];
      }
    }
    let nodes = 0;
    const maxNodes = 30000;
    function suche(start, used, chosen, summe, anzahl) {
      if (++nodes > maxNodes) return null;
      const hatMuss = !mussId || (chosen.some((c) => c.ids.includes(mussId)));
      if (summe >= need && hatMuss) return chosen.slice();
      if (chosen.length >= 4) return null;
      for (let i = start; i < cands.length; i++) {
        const c = cands[i];
        if (anzahl + c.ids.length > maxUse) continue;
        let kollision = false;
        for (const id of c.ids) if (used.has(id)) { kollision = true; break; }
        if (kollision) continue;
        for (const id of c.ids) used.add(id);
        chosen.push(c);
        const r = suche(i + 1, used, chosen, summe + c.augen, anzahl + c.ids.length);
        chosen.pop();
        for (const id of c.ids) used.delete(id);
        if (r) return r;
      }
      return null;
    }
    return suche(0, new Set(), [], 0, 0);
  }

  function kartenPotenzial(karte, hand) {
    if (R.istJoker(karte)) return 14;
    let p = 0;
    for (const a of hand) {
      if (a.id === karte.id || R.istJoker(a)) continue;
      if (a.wert === karte.wert && a.farbe !== karte.farbe) p += 5;
      if (a.farbe === karte.farbe) {
        const d = Math.abs(a.wert - karte.wert);
        if (d === 1) p += 4;
        else if (d === 2) p += 1.5;
        if (karte.wert === 14 && a.wert === 2) p += 3;
        if (karte.wert === 2 && a.wert === 14) p += 3;
      }
    }
    return p;
  }

  function waehleAbwurf(hand, verbotenId, stufe) {
    const karten = hand.filter((k) => k.id !== verbotenId);
    if (karten.length === 0) return null;
    if (stufe === "leicht") {
      const ohneJoker = karten.filter((k) => !R.istJoker(k));
      const pool = ohneJoker.length ? ohneJoker : karten;
      let best = pool[0];
      for (const k of pool) {
        if (R.kartenWert(k) > R.kartenWert(best)) best = k;
      }
      return best.id;
    }
    const gewicht = stufe === "schwer" ? 1.7 : 1.2;
    const punktGewicht = stufe === "schwer" ? 0.8 : 0.45;
    let best = karten[0];
    let bestScore = Infinity;
    for (const k of karten) {
      const pot = kartenPotenzial(k, hand);
      const score = pot * gewicht - R.kartenWert(k) * punktGewicht;
      if (score < bestScore || (score === bestScore && R.kartenWert(k) > R.kartenWert(best))) {
        best = k; bestScore = score;
      }
    }
    return best.id;
  }

  function entwurfSumme(sicht) {
    return (sicht.entwurf || []).reduce((s, m) => s + m.augen, 0);
  }

  function anlegbar(sicht, karte) {
    if (!sicht.ausgelegt) return null;
    for (const m of sicht.tisch) {
      if (R.analysiereMeld(m.karten.concat([karte]), m.art)) return m;
    }
    return null;
  }

  function kannKarteNutzen(sicht, karte) {
    const handPlus = sicht.hand.concat([karte]);
    if (!sicht.ausgelegt) {
      const need = Math.max(0, R.START_AUGEN - entwurfSumme(sicht));
      const plan = findeErstauslage(handPlus, need, karte.id, stufeVon(sicht));
      return !!plan && plan.length > 0;
    }
    if (handPlus.length - 1 < 1) return false;
    if (anlegbar(sicht, karte)) return true;
    const cands = kandidaten(handPlus);
    if (cands.some((c) => c.ids.includes(karte.id) && c.ids.length <= handPlus.length - 1)) return true;
    return false;
  }

  function ziehAktion(sicht) {
    const stufe = stufeVon(sicht);
    if (stufe === "leicht") return { art: "ziehen", quelle: "stapel" };
    const oben = sicht.ablageOben;
    if (oben && sicht.ausgelegt) {
      if (kannKarteNutzen(sicht, oben)) return { art: "ziehen", quelle: "ablage" };
    } else if (oben && !sicht.ausgelegt) {
      if (kannKarteNutzen(sicht, oben)) return { art: "ziehen", quelle: "ablage" };
    }
    return { art: "ziehen", quelle: "stapel" };
  }

  function waehleNeueFiguren(hand, stufe) {
    let cands = kandidaten(hand).filter((c) => c.ids.length <= hand.length - 1);
    if (stufe === "leicht") {
      cands = cands.slice().sort((a, b) => b.augen - a.augen || b.ids.length - a.ids.length);
    } else if (stufe === "schwer") {
      cands = cands.slice().sort((a, b) => (b.ids.length - a.ids.length) || (b.augen - a.augen));
    } else {
      cands = cands.slice().sort((a, b) => b.augen - a.augen || b.ids.length - a.ids.length);
    }
    const used = new Set();
    const chosen = [];
    let anzahl = 0;
    for (const c of cands) {
      if (anzahl + c.ids.length > hand.length - 1) continue;
      if (c.ids.some((id) => used.has(id))) continue;
      for (const id of c.ids) used.add(id);
      chosen.push(c);
      anzahl += c.ids.length;
    }
    return chosen;
  }

  function planeHandeln(sicht) {
    const hand = sicht.hand;
    const stufe = stufeVon(sicht);
    const mussId = (sicht.vomAblagestapel && hand.some((k) => k.id === sicht.vomAblagestapel))
      ? sicht.vomAblagestapel : null;

    if (!sicht.ausgelegt) {
      const vorhanden = entwurfSumme(sicht);
      const need = Math.max(0, R.START_AUGEN - vorhanden);
      if (need > 0) {
        const plan = findeErstauslage(hand, need, mussId, stufe);
        if (plan && plan.length) {
          return plan.map((c) => ({ art: "neu", karten: c.ids.slice() }));
        }
        if ((sicht.entwurf || []).length > 0) {
          return [{ art: "entwurfZurueck", index: 0 }];
        }
        if (mussId) {
          /* Sollte durch die Ablage-Prüfung nicht vorkommen. */
          return [];
        }
        const ab = waehleAbwurf(hand, null, stufe);
        return ab ? [{ art: "abwerfen", karte: ab }] : [];
      }
    }

    /* Ab hier: bereits ausgelegt (oder fälschlich need<=0, dann nie hier). */
    if (mussId) {
      const mitMuss = kandidaten(hand)
        .filter((c) => c.ids.includes(mussId) && c.ids.length <= hand.length - 1)
        .sort((a, b) => b.augen - a.augen || b.ids.length - a.ids.length);
      if (mitMuss.length) return [{ art: "neu", karten: mitMuss[0].ids.slice() }];
      const meld = anlegbar(sicht, hand.find((k) => k.id === mussId));
      if (meld && hand.length - 1 >= 1) {
        return [{ art: "anlegen", karte: mussId, meldId: meld.id }];
      }
      return [];
    }

    const figuren = waehleNeueFiguren(hand, stufe);
    if (figuren.length) {
      return figuren.map((c) => ({ art: "neu", karten: c.ids.slice() }));
    }

    /* Einzelne Karten an bestehende Tischfiguren anlegen. */
    if (hand.length - 1 >= 1) {
      const sortiert = hand.slice().sort((a, b) => {
        if (R.istJoker(a) !== R.istJoker(b)) return R.istJoker(a) ? 1 : -1;
        return R.kartenWert(b) - R.kartenWert(a);
      });
      for (const karte of sortiert) {
        const meld = anlegbar(sicht, karte);
        if (meld) return [{ art: "anlegen", karte: karte.id, meldId: meld.id }];
      }
    }

    const ab = waehleAbwurf(hand, null, stufe);
    return ab ? [{ art: "abwerfen", karte: ab }] : [];
  }

  function aktionen(sicht) {
    if (!sicht) return [];
    if (sicht.phase === "ziehen") return [ziehAktion(sicht)];
    if (sicht.phase === "handeln") return planeHandeln(sicht);
    return [];
  }

  return {
    kandidaten, findeErstauslage, waehleAbwurf, kannKarteNutzen,
    ziehAktion, planeHandeln, aktionen
  };
});
