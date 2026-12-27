/* =========================================================================
   SPIDER – 104 Karten, zehn Spalten, ein bis vier Farben, fünf Nachlegen,
   acht Folgen König bis Ass. Regeln aus dem bisherigen Spider-Solitär.
   ========================================================================= */
(function () {
  "use strict";
  var TG = window.TG, K = TG.Karten, Sp = TG.Spalte;
  var MODI = TG.MODI = TG.MODI || {};

  var z = null;
  var ziele = [];
  var kartenEl = new Map();
  var endSchluessel = null;
  var endPlan = null;

  var MOD = MODI.spider = {
    id: "spider",
    name: "Spider",
    /* Spider bewegt eine Reihe per einfachem Klick, wenn genau ein Ziel passt. */
    einfachklick: true,
    kurz: "Zwei Blätter, zehn Spalten. Absteigend anlegen, vollständige Folgen " +
      "König bis Ass in einer Farbe verschwinden. Mit fünf Nachlege-Runden.",
    vorschau: '<svg viewBox="0 0 120 84" aria-hidden="true">' +
      '<g style="fill:var(--vv-karte);stroke:var(--vv-rand)" stroke-width="1.2">' +
      '<rect x="4" y="6" width="22" height="31" rx="3"/><rect x="29" y="6" width="22" height="31" rx="3"/>' +
      '<rect x="54" y="6" width="22" height="31" rx="3"/><rect x="79" y="6" width="22" height="31" rx="3"/>' +
      '<rect x="4" y="44" width="22" height="31" rx="3"/><rect x="29" y="44" width="22" height="31" rx="3"/>' +
      '<rect x="54" y="44" width="22" height="31" rx="3"/><rect x="79" y="44" width="22" height="31" rx="3"/>' +
      '<rect x="100" y="44" width="16" height="22" rx="3"/></g>' +
      '<text x="8" y="20" style="fill:var(--vv-hell)" font-size="11" font-family="Georgia,serif">K</text>' +
      '<text x="33" y="20" style="fill:var(--vv-rot)" font-size="11" font-family="Georgia,serif">D</text>' +
      '<text x="58" y="20" style="fill:var(--vv-hell)" font-size="11" font-family="Georgia,serif">B</text>' +
      '<text x="8" y="58" style="fill:var(--vv-hell)" font-size="11" font-family="Georgia,serif">A</text>' +
      '<text x="103" y="58" style="fill:var(--vv-leise)" font-size="10" font-family="Georgia,serif">8</text>' +
      "</svg>",
    optionen: [{ key: "farben", label: "Farben", werte: [
      { wert: 1, text: "eine (leicht)" }, { wert: 2, text: "zwei" }, { wert: 4, text: "vier (schwer)" }
    ] }],
    standard: { farben: 1 },
    regeln: [
      "<b>Ziel:</b> acht vollständige Folgen König bis Ass in einer Farbe bilden – sie verschwinden nach unten links.",
      "<b>Blatt:</b> 104 Karten in zehn Spalten, die ersten vier mit sechs, die übrigen sechs mit fünf Karten.",
      "<b>Anlegen:</b> absteigend auf eine Karte, die einen Rang höher liegt – die Farbe ist dabei egal. Bewegt werden nur absteigende Reihen gleicher Farbe.",
      "<b>Leere Spalte:</b> darf mit jeder Karte belegt werden.",
      "<b>Nachlegen:</b> unten rechts fünf Runden zu je zehn Karten – nur wenn keine Spalte leer ist.",
      "<b>Punkte:</b> Start 500, jeder Zug kostet einen Punkt, jede fertige Folge bringt 100."
    ],

    neu: function (opt) {
      var farbenAnzahl = opt && Number(opt.farben) ? Number(opt.farben) : 1;
      var farbenListe = [];
      var i;
      if (farbenAnzahl === 1) {
        for (i = 0; i < 8; i++) farbenListe.push(0);
      } else if (farbenAnzahl === 2) {
        for (i = 0; i < 4; i++) { farbenListe.push(0); farbenListe.push(1); }
      } else {
        for (i = 0; i < 2; i++) farbenListe.push(0, 1, 2, 3);
      }
      var karten = K.mischen(K.deck(farbenListe));
      z = { t: [], ablage: [], stock: [], farben: farbenAnzahl, punkte: 500, zuege: 0, sieg: false };
      for (i = 0; i < 10; i++) z.t.push([]);
      var pos = 0, s, n;
      for (s = 0; s < 10; s++) {
        n = s < 4 ? 6 : 5;
        for (i = 0; i < n; i++) z.t[s].push(karten[pos++]);
        z.t[s][z.t[s].length - 1].offen = true;
      }
      z.stock = karten.slice(pos);
      ziele = [];
      endSchluessel = null;
      endPlan = null;
      MOD.zeichne();
    },

    snap: function () {
      return JSON.parse(JSON.stringify({
        t: z.t, ablage: z.ablage, stock: z.stock, farben: z.farben,
        punkte: z.punkte, zuege: z.zuege
      }));
    },

    restore: function (s) {
      z = s;
      z.sieg = false;
      ziele = [];
      endSchluessel = null;
      endPlan = null;
      MOD.zeichne();
    },

    info: function () {
      return {
        punkte: z ? z.punkte : 500, zuege: z ? z.zuege : 0,
        extra: z ? "Folgen " + z.ablage.length + "/8 · Vorrat " + Math.floor(z.stock.length / 10) : ""
      };
    },

    zeichne: function () {
      if (!z) return;
      var brett = document.getElementById("brett");
      var wrap = brett.querySelector(":scope > .spider");
      if (!wrap) {
        brett.innerHTML = "";
        kartenEl.clear();
        wrap = document.createElement("div");
        wrap.className = "spider";

        var tab = document.createElement("div");
        tab.className = "tableau zehn";
        var felder = [];
        for (var n = 0; n < 10; n++) {
          var feld = document.createElement("div");
          feld.className = "spalte";
          feld.dataset.zone = "t:" + n;
          felder.push(feld);
          tab.appendChild(feld);
        }

        var fuss = document.createElement("div");
        fuss.className = "spider-fuss";

        var fertigZone = document.createElement("div");
        fertigZone.className = "spider-zone spider-zone--ablagen";
        var fertigTitel = document.createElement("div");
        fertigTitel.className = "spider-zone-titel";
        var fertigLabel = document.createElement("span");
        fertigLabel.textContent = "Ablagen";
        var fertigZahl = document.createElement("b");
        fertigTitel.append(fertigLabel, fertigZahl);
        var fertig = document.createElement("div");
        fertig.className = "fertige";

        var vorratZone = document.createElement("div");
        vorratZone.className = "spider-zone spider-zone--vorrat";
        var vorratTitel = document.createElement("div");
        vorratTitel.className = "spider-zone-titel";
        var vorratLabel = document.createElement("span");
        vorratLabel.textContent = "Vorrat";
        var vorratZahl = document.createElement("b");
        vorratTitel.append(vorratLabel, vorratZahl);
        var vorrat = document.createElement("div");
        vorrat.className = "vorrat";
        vorrat.dataset.zone = "stock";

        fertigZone.append(fertigTitel, fertig);
        vorratZone.append(vorratTitel, vorrat);
        fuss.append(fertigZone, vorratZone);
        wrap.append(tab, fuss);
        brett.appendChild(wrap);
        wrap._tg = {
          felder: felder, fertigZone: fertigZone, fertigZahl: fertigZahl, fertig: fertig,
          vorrat: vorrat, vorratZahl: vorratZahl, ablageAnzahl: -1, stockAnzahl: -1
        };
      }

      var teile = wrap._tg;
      var schmal = window.matchMedia("(max-width:520px)").matches;
      var offenAb = schmal ? 0.22 : 0.30;
      var zuAb = schmal ? 0.10 : 0.13;
      var w = teile.felder[0].clientWidth || Sp.breite(teile.felder[0]);
      var h = w * 1.4;
      var aus = TG.Shell.auswahl;
      var gesehen = {};

      /* Karten werden wiederverwendet: Ein Zug ändert nur Reihenfolge, Höhe
         und Auswahlklassen. Nur neue oder frisch aufgedeckte Karten entstehen. */
      z.t.forEach(function (spalte, i) {
        var feld = teile.felder[i];
        var vorhanden = {};
        feld.classList.toggle("leer", !spalte.length);
        feld.classList.toggle("moeglich", ziele.indexOf("t:" + i) >= 0);
        var leerAlt = feld.querySelector(":scope > .leerfeld");
        if (spalte.length && leerAlt) leerAlt.remove();
        var y = 0;
        spalte.forEach(function (k, index) {
          vorhanden[k.id] = 1;
          gesehen[k.id] = 1;
          var el = kartenEl.get(k.id);
          var offen = k.offen ? "1" : "0";
          if (!el || el.dataset.offen !== offen) {
            var frisch = K.el(k, { art: "t", i: i, index: index });
            if (el && el.parentNode) el.parentNode.replaceChild(frisch, el);
            el = frisch;
            kartenEl.set(k.id, el);
          }
          if (el.dataset.art !== "t") el.dataset.art = "t";
          if (el.dataset.i !== String(i)) el.dataset.i = String(i);
          if (el.dataset.index !== String(index)) el.dataset.index = String(index);
          if (el.dataset.offen !== offen) el.dataset.offen = offen;
          if (el.style.position !== "absolute") el.style.position = "absolute";
          if (el.style.left !== "0px") el.style.left = "0";
          if (el.style.right !== "0px") el.style.right = "0";
          var oben = y + "px";
          if (el.style.top !== oben) el.style.top = oben;
          var gewaehlt = !!(aus && aus.art === "t" && aus.i === i && index >= aus.index);
          if (el.classList.contains("gewaehlt") !== gewaehlt) el.classList.toggle("gewaehlt", gewaehlt);
          if (el.classList.contains("tipp")) el.classList.remove("tipp");
          /* Nur verschieben, wenn die Karte an dieser Stelle noch nicht liegt. */
          if (feld.children[index] !== el) feld.insertBefore(el, feld.children[index] || null);
          y += (k.offen ? offenAb : zuAb) * w;
        });

        var kind = feld.firstChild;
        while (kind) {
          var naechstes = kind.nextSibling;
          if (kind.classList && kind.classList.contains("karte") && !vorhanden[kind.dataset.id]) feld.removeChild(kind);
          kind = naechstes;
        }
        var leer = feld.querySelector(":scope > .leerfeld");
        if (!spalte.length) {
          if (!leer) {
            leer = document.createElement("div");
            leer.className = "leerfeld";
            feld.appendChild(leer);
          }
        } else if (leer) {
          leer.remove();
        }
        feld.style.height = (spalte.length
          ? y - (spalte[spalte.length - 1].offen ? offenAb : zuAb) * w + h
          : h) + "px";
      });

      kartenEl.forEach(function (el, id) {
        if (gesehen[id]) return;
        if (el.parentNode) el.parentNode.removeChild(el);
        kartenEl.delete(id);
      });

      if (teile.ablageAnzahl !== z.ablage.length) {
        teile.ablageAnzahl = z.ablage.length;
        teile.fertig.textContent = "";
        for (var a = 0; a < 8; a++) {
          var platz = document.createElement("div");
          platz.className = "fertigplatz";
          var farbe = z.ablage[a];
          if (farbe === undefined) {
            platz.innerHTML = '<span class="leerzeichen">K</span>';
            platz.title = "Hierhin wandert eine fertige Folge König bis Ass";
          } else {
            platz.className += " voll";
            platz.appendChild(K.el({ r: 13, f: farbe }, { klasse: "ohne-klick" }));
            platz.title = "Fertige Folge " + K.farbText(farbe);
          }
          teile.fertig.appendChild(platz);
        }
        teile.fertigZahl.textContent = z.ablage.length + " / 8";
        teile.fertigZone.setAttribute("aria-label", "Ablagen: " + z.ablage.length + " von 8 fertigen Folgen");
      }

      if (teile.stockAnzahl !== z.stock.length) {
        teile.stockAnzahl = z.stock.length;
        teile.vorrat.textContent = "";
        teile.vorrat.classList.toggle("leer", !z.stock.length);
        if (z.stock.length) {
          teile.vorrat.appendChild(K.el(z.stock[z.stock.length - 1], { hinten: true, klasse: "stapelkarte" }));
          var zahl = document.createElement("span");
          zahl.className = "stapelzahl";
          zahl.textContent = Math.floor(z.stock.length / 10) + "×";
          teile.vorrat.appendChild(zahl);
          teile.vorrat.title = "Zehn Karten nachlegen";
          teile.vorrat.setAttribute("aria-label", "Vorrat: " + z.stock.length + " Karten");
        } else {
          teile.vorrat.innerHTML = '<span class="leerzeichen">leer</span>';
          teile.vorrat.removeAttribute("title");
          teile.vorrat.setAttribute("aria-label", "Vorrat leer");
        }
        teile.vorratZahl.textContent = Math.floor(z.stock.length / 10) + " × 10";
      }
    },

    /* Auswahl und Ziele nur umschalten, statt das ganze Brett neu zu bauen.
       Das spart bei jedem Antippen 55 Karten samt Innenleben und Layout. */
    markiere: function () {
      var brett = document.getElementById("brett");
      if (!brett) return;
      brett.querySelectorAll(".karte.gewaehlt").forEach(function (c) { c.classList.remove("gewaehlt"); });
      brett.querySelectorAll(".spalte.moeglich").forEach(function (s) { s.classList.remove("moeglich"); });
      var aus = TG.Shell.auswahl;
      if (aus && aus.art === "t") {
        var feld = brett.querySelector('.spalte[data-zone="t:' + aus.i + '"]');
        if (feld) {
          feld.querySelectorAll(".karte").forEach(function (c) {
            if (Number(c.dataset.index) >= aus.index) c.classList.add("gewaehlt");
          });
        }
      }
      ziele.forEach(function (zone) {
        var ziel = brett.querySelector('.spalte[data-zone="' + zone + '"]');
        if (ziel) ziel.classList.add("moeglich");
      });
    },

    waehlen: function (was) {
      if (!z || !was) return;
      var folge = quelle(was);
      if (!folge) {
        ziele = []; MOD.markiere();
        TG.Shell.hinweis("Nur offene, absteigende Reihen gleicher Farbe lassen sich bewegen – die Auswahl bleibt.", true);
        return;
      }
      TG.Shell.auswahl = was;
      ziele = MOD.zieleFuer(was);
      MOD.markiere();
      TG.Shell.hinweis(ziele.length
        ? "Ziel wählen – markierte Spalten sind möglich."
        : "Für diese Reihe ist keine Spalte frei.", !ziele.length);
    },

    zieleFuer: function (was) {
      var folge = quelle(was);
      if (!folge) return [];
      var out = [];
      for (var i = 0; i < 10; i++) {
        if (was.art === "t" && was.i === i) continue;
        if (passtAuf(folge[0], i)) out.push("t:" + i);
      }
      return out;
    },

    ablegen: function (was, zone) {
      if (!z || !was || zone.indexOf("t:") !== 0) return false;
      var folge = quelle(was);
      var ti = Number(zone.slice(2));
      if (!folge) { TG.Shell.hinweis("Diese Reihe lässt sich nicht bewegen.", true); return false; }
      if (!passtAuf(folge[0], ti)) {
        TG.Shell.hinweis("Dort passt die Karte nicht – sie muss einen Rang niedriger sein.", true);
        return false;
      }
      TG.Shell.merken();
      z.t[was.i].length = was.index;
      z.t[ti].push.apply(z.t[ti], folge);
      var rest = z.t[was.i];
      if (rest.length && !rest[rest.length - 1].offen) rest[rest.length - 1].offen = true;
      z.punkte = Math.max(0, z.punkte - 1);
      z.zuege++;
      TG.Shell.auswahl = null;
      ziele = [];
      var vorAblage = z.ablage.length;
      folgenPruefen();
      /* Nur die bewegte Reihe messen – nicht alle 55 Karten. */
      var bewegt = {};
      folge.forEach(function (k) { bewegt[String(k.id)] = 1; });
      var vorher = K.positionen(bewegt);
      MOD.zeichne();
      K.bewege(vorher);
      TG.Shell.zugFertig("", z.ablage.length > vorAblage ? "abraeumen" : undefined);
      pruefeSieg();
      return true;
    },

    zoneKlick: function (zone) {
      if (!z) return;
      if (zone === "stock") { MOD.nachlegen(); return; }
      TG.Shell.auswahl = null; ziele = []; MOD.markiere();
    },

    nachlegen: function () {
      if (!z.stock.length) { TG.Shell.hinweis("Der Vorrat ist leer.", true); pruefeSieg(); return; }
      if (z.t.some(function (s) { return s.length === 0; })) {
        TG.Shell.hinweis("Nachlegen geht nur, wenn keine Spalte leer ist.", true);
        return;
      }
      TG.Shell.merken();
      for (var s = 0; s < 10; s++) {
        if (!z.stock.length) break;
        var k = z.stock.pop();
        k.offen = true;
        z.t[s].push(k);
      }
      z.zuege++;
      TG.Shell.auswahl = null;
      ziele = [];
      var vorAblage = z.ablage.length;
      folgenPruefen();
      /* Die zehn neuen Karten haben keine alte Position; nichts gleitet. */
      MOD.zeichne();
      TG.Shell.zugFertig("Zehn neue Karten liegen auf dem Tisch.",
        z.ablage.length > vorAblage ? "abraeumen" : "ablegen");
      pruefeSieg();
    },

    /* Früher Doppelklick, jetzt ein einfacher Klick/Tipp: Hat die gegriffene
       Reihe genau ein regelgerechtes Ziel, wird sie dorthin bewegt. Bei mehr
       als einem Ziel bleibt der Klick die normale Auswahl. */
    klickAblegen: function (was) {
      var folge = quelle(was);
      if (!folge || folge[0].id !== was.id) return false;
      var moegliche = MOD.zieleFuer(was);
      if (moegliche.length !== 1) return false;
      return MOD.ablegen(was, moegliche[0]);
    },

    doppelklick: function (was) { return MOD.klickAblegen(was); },

    tipp: function () {
      if (!z) return "";
      var bester = null, von, i, nach;
      for (von = 0; von < 10; von++) {
        for (i = 0; i < z.t[von].length; i++) {
          var folge = quelle({ art: "t", i: von, index: i });
          if (!folge) continue;
          for (nach = 0; nach < 10; nach++) {
            if (nach === von || !passtAuf(folge[0], nach)) continue;
            var ziel = z.t[nach];
            var gleicheFarbe = ziel.length > 0 && ziel[ziel.length - 1].f === folge[0].f;
            var aufLeer = ziel.length === 0;
            if (aufLeer && z.t[von].length === folge.length) continue;
            var wert = (gleicheFarbe ? 3 : 0) + (aufLeer ? 0 : 1);
            if (!bester || wert > bester.wert) bester = { von: von, index: i, nach: nach, wert: wert };
          }
        }
      }
      if (!bester) {
        if (z.stock.length && !z.t.some(function (s) { return !s.length; })) {
          return "Tipp: zehn neue Karten nachlegen.";
        }
        return "Kein Zug möglich – nimm einen Zug zurück.";
      }
      TG.Shell.auswahl = { art: "t", i: bester.von, index: bester.index };
      ziele = ["t:" + bester.nach];
      MOD.markiere();
      return "Tipp: die markierte Reihe in die hervorgehobene Spalte legen.";
    },

    /* Endspiel: Nur wenn der Vorrat leer, alle Karten offen sind und eine
       vollständige Suche einen regelgerechten Weg bis zum Sieg findet, wird
       der Rest automatisch nacheinander abgeräumt. Ohne nachweisbare Lösung
       bleibt alles beim Spieler. */
    autoMoeglich: function () { return !!holeEndplan(); },

    autoSchritt: function () {
      var plan = holeEndplan();
      if (!plan || !plan.zuege.length) return false;
      var m = plan.zuege[0];
      var erwartet = plan.schluessel[0];
      var ok = MOD.ablegen({ art: "t", i: m.von, index: m.index }, "t:" + m.nach);
      if (!ok) { endSchluessel = null; endPlan = null; return false; }
      var jetzt = autoSchluessel();
      if (erwartet && jetzt === erwartet && plan.zuege.length > 1) {
        endPlan = { zuege: plan.zuege.slice(1), schluessel: plan.schluessel.slice(1) };
        endSchluessel = jetzt;
      } else {
        endPlan = null;
        endSchluessel = null;
      }
      return true;
    },

    autoVollenden: function () {
      var schutz = 0;
      while (holeEndplan() && schutz++ < 200) {
        if (!MOD.autoSchritt()) break;
        if (!z || z.sieg || z.ende) break;
      }
    }
  };

  /* Anlegen: eine Karte darf auf jede Karte einen Rang höher – Farbe egal. */
  function passtAuf(karte, zielSpalte) {
    var ziel = z.t[zielSpalte];
    if (!ziel.length) return true;
    var oben = ziel[ziel.length - 1];
    return oben.offen && oben.r === karte.r + 1;
  }

  function quelle(was) {
    if (!z || !was || was.art !== "t") return null;
    var s = z.t[was.i];
    if (!s || was.index < 0 || was.index >= s.length) return null;
    for (var i = was.index; i < s.length; i++) {
      if (!s[i].offen) return null;
      if (i > was.index) {
        if (s[i].f !== s[i - 1].f) return null;
        if (s[i].r !== s[i - 1].r - 1) return null;
      }
    }
    return s.slice(was.index);
  }

  function folgePasst(karten, start) {
    var f = karten[start].f;
    for (var i = 0; i < 13; i++) {
      var k = karten[start + i];
      if (k.offen === false) return false;
      if (k.f !== f || k.r !== 13 - i) return false;
    }
    return true;
  }

  /* Vollständige Folgen König bis Ass verschwinden sofort – auch mehrere
     hintereinander, falls eine abgeräumte Folge eine weitere freilegt. */
  function folgenPruefen() {
    for (var s = 0; s < 10; s++) {
      var karten = z.t[s];
      while (karten.length >= 13 && folgePasst(karten, karten.length - 13)) {
        var start = karten.length - 13;
        var folge = karten.splice(start, 13);
        z.ablage.push(folge[0].f);
        z.punkte += 100;
        if (karten.length && !karten[karten.length - 1].offen) karten[karten.length - 1].offen = true;
      }
    }
  }

  /* ---------------------------------------------------- Endspiel-Löser */
  /* Der Schlüssel beschreibt den Zustand, für den ein gefundener Plan gilt. */
  function autoSchluessel() {
    if (!z) return "";
    var s = "a" + z.ablage.length + "s" + z.stock.length;
    for (var i = 0; i < z.t.length; i++) {
      s += "|" + z.t[i].map(function (k) {
        return (k.offen ? "o" : "v") + ((k.r - 1) * 4 + k.f);
      }).join(",");
    }
    return s;
  }

  function spaltenSchluessel(spalten, ablage) {
    var s = "a" + ablage + "s0";
    for (var i = 0; i < spalten.length; i++) {
      s += "|" + spalten[i].map(function (k) {
        return "o" + ((k.r - 1) * 4 + k.f);
      }).join(",");
    }
    return s;
  }

  function folgenEntfernen(spalten) {
    var anzahl = 0;
    for (var i = 0; i < spalten.length; i++) {
      var c = spalten[i];
      while (c.length >= 13 && folgePasst(c, c.length - 13)) {
        c.splice(c.length - 13, 13);
        anzahl++;
      }
    }
    return anzahl;
  }

  function holeEndplan() {
    if (!z) return null;
    var schluessel = autoSchluessel();
    if (schluessel === endSchluessel) return endPlan;
    endSchluessel = schluessel;
    endPlan = sucheEndplan();
    return endPlan;
  }

  function sucheEndplan() {
    if (!z || z.sieg || z.ende || z.stock.length) return null;
    var anzahl = 0;
    for (var i = 0; i < 10; i++) {
      for (var j = 0; j < z.t[i].length; j++) {
        if (!z.t[i][j].offen) return null;
        anzahl++;
      }
    }
    if (!anzahl) return null;
    var zielFolgen = 8 - z.ablage.length;
    if (zielFolgen <= 0 || anzahl !== zielFolgen * 13 || anzahl > 26) return null;

    var start = z.t.map(function (spalte) {
      return spalte.map(function (k) { return { r: k.r, f: k.f }; });
    });
    var startAblage = z.ablage.length;
    var besucht = new Set();
    var knoten = 0, grenze = 40000, ende = Date.now() + 120;
    var zugStapel = [];

    function wirdVoll(ziel, teil) {
      var n = ziel.length + teil.length;
      if (n < 13) return false;
      var ab = n - 13;
      var erste = ab < ziel.length ? ziel[ab] : teil[ab - ziel.length];
      var f = erste.f;
      for (var q = 0; q < 13; q++) {
        var pos = ab + q;
        var c = pos < ziel.length ? ziel[pos] : teil[pos - ziel.length];
        if (c.f !== f || c.r !== 13 - q) return false;
      }
      return true;
    }

    function dfs(cols, gewonnen) {
      knoten++;
      if (knoten > grenze) return false;
      if ((knoten & 255) === 0 && Date.now() > ende) return false;
      var leer = true;
      for (var ci = 0; ci < 10; ci++) if (cols[ci].length) { leer = false; break; }
      if (leer) return gewonnen === zielFolgen;
      var schluessel = gewonnen + ":" + cols.map(function (c) {
        return c.map(function (k) {
          return String.fromCharCode(65 + (k.r - 1) * 4 + k.f);
        }).join("");
      }).join("/");
      if (besucht.has(schluessel)) return false;
      besucht.add(schluessel);

      var zuege = [];
      for (var si = 0; si < 10; si++) {
        var src = cols[si];
        if (!src.length) continue;
        for (var sj = src.length - 1; sj >= 0; sj--) {
          if (sj < src.length - 1 &&
              !(src[sj].f === src[sj + 1].f && src[sj].r === src[sj + 1].r + 1)) break;
          var erste = src[sj];
          var teilLaenge = src.length - sj;
          for (var k = 0; k < 10; k++) {
            if (k === si) continue;
            var dst = cols[k];
            if (!dst.length) {
              if (sj === 0) continue;
            } else if (dst[dst.length - 1].r !== erste.r + 1) {
              continue;
            }
            var wert = 0;
            if (dst.length) {
              if (dst[dst.length - 1].f === erste.f) wert += 6;
              wert += 2;
            }
            if (dst.length + teilLaenge >= 13 && wirdVoll(dst, src.slice(sj))) wert += 200;
            zuege.push({ i: si, j: sj, k: k, wert: wert });
          }
        }
      }
      zuege.sort(function (a, b) { return b.wert - a.wert; });
      for (var z1 = 0; z1 < zuege.length; z1++) {
        var m = zuege[z1];
        var neu = cols.map(function (c) { return c.slice(); });
        var teil = neu[m.i].splice(m.j);
        neu[m.k].push.apply(neu[m.k], teil);
        var plus = folgenEntfernen(neu);
        zugStapel.push({ von: m.i, index: m.j, nach: m.k });
        if (dfs(neu, gewonnen + plus)) return true;
        zugStapel.pop();
        if (knoten > grenze) return false;
        if ((knoten & 255) === 0 && Date.now() > ende) return false;
      }
      return false;
    }

    if (!dfs(start, 0)) return null;
    var zuege = zugStapel.slice();
    var schluessel = [];
    var sim = start.map(function (s) { return s.slice(); });
    var ablage = startAblage;
    zuege.forEach(function (m) {
      var teil = sim[m.von].splice(m.index);
      sim[m.nach].push.apply(sim[m.nach], teil);
      ablage += folgenEntfernen(sim);
      schluessel.push(spaltenSchluessel(sim, ablage));
    });
    return { zuege: zuege, schluessel: schluessel };
  }

  function pruefeSieg() {
    if (z.sieg) return;
    if (z.ablage.length === 8 && z.t.every(function (s) { return s.length === 0; })) {
      z.sieg = true;
      TG.Shell.sieg("Acht Folgen – " + z.punkte + " Punkte.");
      return;
    }
    if (z.stock.length) return;
    if (hatZug()) return;
    z.ende = true;
    TG.Shell.verloren("Der Vorrat ist leer, und es lässt sich keine Reihe mehr umlegen.");
  }

  function hatZug() {
    for (var i = 0; i < 10; i++) {
      for (var j = 0; j < z.t[i].length; j++) {
        var folge = quelle({ art: "t", i: i, index: j });
        if (!folge) continue;
        for (var t = 0; t < 10; t++) {
          if (t === i || !passtAuf(folge[0], t)) continue;
          if (!z.t[t].length && z.t[i].length === folge.length) continue;
          return true;
        }
      }
    }
    return false;
  }
})();
