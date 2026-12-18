/* Cabo – Bedienung. Eine menschliche Hand (Platz 0), Bots auf den übrigen
   Plätzen. Alle Regeln liegen in regeln.js; hier nur Anzeige und Eingabe. */
(() => {
  "use strict";
  const R = window.CaboRegeln || CaboRegeln, B = window.CaboBot || CaboBot;
  const ICH = 0, BOT_NAMEN = ["Mia", "Ben", "Lea", "Tom"];
  const $ = (id) => document.getElementById(id);
  const el = {
    kopfName: $("kopfName"), kopfStatus: $("kopfStatus"), runde: $("rundNr"),
    gegner: $("gegner"), stapelZahl: $("stapelZahl"), stapelBild: $("stapelBild"),
    ablageBild: $("ablageBild"), chip: $("gezogenChip"), notiz: $("notiz"),
    meine: $("meine"), ichName: $("ichName"), ichPunkte: $("ichPunkte"),
    hinweis: $("hinweis"), knoepfe: $("knoepfe"), blatt: $("blatt"), blattInhalt: $("blattInhalt"),
    hilfe: $("hilfeBlatt"), start: $("start"), regelnBtn: $("hilfe")
  };
  let g = null, timer = 0, modus = null, auswahl = [], swapA = null, swapZ = null;
  let fehlerText = "", ergebnisOffen = false;
  let spielerZahl = 3, stufe = "mittel";
  const MAX_SPIELER = R.MAX_SPIELER || 4;

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const aktionFuer = (w) => (R.aktionFuer ? R.aktionFuer(w) : null);
  const wertKlasse = (w) => w <= 4 ? "wert-niedrig" : w <= 8 ? "wert-mittel" : "wert-hoch";

  // ------------------------------------------------------------ Karten
  function beschreibeKarte(wer, pos, k, offen, sichtbarWert) {
    let s = wer + ", Platz " + (pos + 1);
    if (k.leer) return s + ", leer";
    if (offen) {
      const a = aktionFuer(sichtbarWert);
      return s + ", offen " + sichtbarWert + (a ? ", " + a.name + " – " + a.text : "");
    }
    return s + ", verdeckt" + (k.wert !== null ? ", gemerkt" : "");
  }

  function baueKarte(o) {
    const k = document.createElement(o.tag === "div" ? "div" : "button");
    if (k.tagName === "BUTTON") k.type = "button";
    const klassen = ["karte"];
    if (o.extra) klassen.push(o.extra);
    const akt = o.offen && o.wert !== null ? aktionFuer(o.wert) : null;
    if (akt) klassen.push("akt-" + akt.art);
    if (o.leer) klassen.push("leer");
    else if (o.offen) klassen.push("offen", wertKlasse(o.wert));
    else {
      klassen.push("verdeckt");
      if (o.bekannt) klassen.push("bekannt");
    }
    if (o.waehlbar) klassen.push("waehlbar");
    if (o.gewaehlt) klassen.push("gewaehlt");
    k.className = klassen.join(" ");
    if (o.pos !== undefined && o.pos !== null) k.dataset.pos = String(o.pos);
    if (o.aria) k.setAttribute("aria-label", o.aria);
    if (o.title) k.title = o.title;
    if (o.pos !== undefined && o.pos !== null) {
      const nr = document.createElement("span");
      nr.className = "karteNr";
      nr.textContent = String(o.pos + 1);
      k.appendChild(nr);
    }
    if (o.leer) {
      const t = document.createElement("span");
      t.className = "karteLeerText";
      t.textContent = "leer";
      k.appendChild(t);
    } else if (!o.offen) {
      const r = document.createElement("span");
      r.className = "karteRueck";
      r.textContent = o.rueckText || "CABO";
      k.appendChild(r);
      if (o.bekannt) {
        const m = document.createElement("span");
        m.className = "karteMarke";
        m.textContent = "gemerkt";
        k.appendChild(m);
      }
    } else {
      const h = document.createElement("div");
      h.className = "karteHaupt";
      const w = document.createElement("span");
      w.className = "karteWert";
      w.textContent = String(o.wert);
      h.appendChild(w);
      if (akt) {
        const a = document.createElement("span");
        a.className = "karteAktion";
        const n = document.createElement("span");
        n.className = "karteAktionName";
        n.textContent = akt.name;
        const t = document.createElement("span");
        t.className = "karteAktionText";
        t.textContent = akt.text;
        a.append(n, t);
        h.appendChild(a);
      }
      k.appendChild(h);
    }
    if (o.onClick) k.addEventListener("click", o.onClick);
    return k;
  }

  function badge(text, klasse) {
    const b = document.createElement("span");
    b.className = "badge" + (klasse ? " " + klasse : "");
    b.textContent = text;
    return b;
  }

  // ------------------------------------------------------------ Zeichnen
  function zeichne() {
    if (!g) return;
    const s = R.sicht(g, ICH);
    const dran = s.spieler[s.zug];
    const ichS = s.spieler[ICH];
    const offen = s.phase === "wertung" || s.phase === "ende";
    el.kopfName.textContent = s.phase === "ende" ? "Partie beendet"
      : s.phase === "wertung" ? "Runde gewertet"
      : s.phase === "anschauen" ? "Karten ansehen"
      : s.zug === ICH ? "Du bist dran" : dran.name + " ist dran";
    el.kopfStatus.textContent = s.phase === "anschauen" ? "Runde " + s.runde + " · zwei Karten ansehen"
      : s.phase === "wertung" ? "Runde " + s.runde + " · gewertet"
      : s.phase === "ende" ? "Endstand"
      : "Runde " + s.runde + " · " + ichS.punkte + " Punkte"
        + (s.caboVon >= 0 ? " · Cabo: noch " + s.rest + (s.rest === 1 ? " Zug" : " Züge") : " · Stapel " + s.stapel);
    el.runde.textContent = String(s.runde || 1);

    // Mitspieler
    el.gegner.innerHTML = "";
    el.gegner.dataset.anzahl = String(Math.max(0, s.spieler.length - 1));
    for (const p of s.spieler) {
      if (p.sitz === ICH) continue;
      const box = document.createElement("div");
      box.className = "gegner" + (p.zug && s.phase === "aktiv" ? " dran" : "") + (s.caboVon === p.sitz ? " cabo" : "");
      const kopf = document.createElement("div");
      kopf.className = "gegnerKopf";
      const nm = document.createElement("span");
      nm.className = "gegnerName";
      nm.textContent = p.name;
      kopf.appendChild(nm);
      if (p.zug && s.phase === "aktiv") kopf.appendChild(badge("am Zug"));
      if (s.caboVon === p.sitz) kopf.appendChild(badge("CABO", "cabo"));
      const pt = document.createElement("span");
      pt.className = "gegnerPunkte";
      pt.textContent = p.punkte + " P";
      kopf.appendChild(pt);
      const re = document.createElement("div");
      re.className = "gegnerKarten";
      for (const k of p.karten) {
        const waehlbar = s.phase === "aktiv" && s.meinZug && !!s.gezogen && (
          (modus === "spy" && !k.leer && !k.offen) ||
          (modus === "swap" && swapA !== null && !k.leer)
        );
        const gewaehlt = !!(swapZ && swapZ.sitz === p.sitz && swapZ.pos === k.pos);
        const aria = k.leer ? "Karte von " + p.name + ", Platz " + (k.pos + 1) + ", leer"
          : beschreibeKarte("Karte von " + p.name, k.pos, k, k.offen, k.offen ? k.wert : null);
        if (k.leer) {
          re.appendChild(baueKarte({ tag: "div", leer: true, pos: k.pos, extra: "mini", aria }));
        } else {
          re.appendChild(baueKarte({
            tag: "button", wert: k.offen ? k.wert : null, offen: k.offen,
            bekannt: !k.offen && k.wert !== null, pos: k.pos, extra: "mini",
            waehlbar, gewaehlt, aria,
            title: k.offen ? null : (k.wert !== null ? "Gemerkte Karte – Wert nur im Kopf" : "Verdeckte Karte"),
            onClick: () => gegnerKlick(p.sitz, k.pos)
          }));
        }
      }
      box.append(kopf, re);
      el.gegner.appendChild(box);
    }

    // Stapel
    el.stapelZahl.textContent = String(s.stapel);
    el.stapelBild.className = "stapelFlaeche" + (s.stapel === 0 ? " leer" : "");
    el.stapelBild.innerHTML = "";
    const st = document.createElement("span");
    st.textContent = s.stapel === 0 ? "Leer" : "CABO";
    el.stapelBild.appendChild(st);
    el.stapelBild.setAttribute("aria-label", s.stapel === 0 ? "Nachziehstapel leer" : "Nachziehstapel, " + s.stapel + " Karten");
    el.ablageBild.innerHTML = "";
    if (s.ablageOben === null) {
      el.ablageBild.appendChild(baueKarte({ tag: "div", leer: true, extra: "stapelLeer", aria: "Ablagestapel leer" }));
    } else {
      const a = aktionFuer(s.ablageOben);
      const card = baueKarte({
        tag: "div", wert: s.ablageOben, offen: true, aria: "Ablage oben: " + s.ablageOben + (a ? ", " + a.name + " – " + a.text : "")
      });
      el.ablageBild.appendChild(card);
    }
    el.chip.innerHTML = "";
    const chipAktiv = !!(s.gezogen && s.gezogen.wert !== undefined && s.meinZug);
    if (chipAktiv) {
      const lab = document.createElement("span");
      lab.className = "gezogenLabel";
      lab.textContent = s.gezogen.quelle === "ablage" ? "Von der Ablage" : "Gezogen";
      const card = baueKarte({ tag: "div", wert: s.gezogen.wert, offen: true, aria: "Gezogene Karte: " + s.gezogen.wert });
      card.draggable = true;
      card.title = "Karte auf eine eigene Karte ziehen oder unten eine Aktion wählen.";
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", "karte");
        e.dataTransfer.effectAllowed = "move";
      });
      el.chip.append(lab, card);
    }
    el.notiz.textContent = fehlerText || s.note || "";

    // Eigene Auslage
    el.ichName.textContent = ichS.name + (s.meinZug && s.phase === "aktiv" ? " · am Zug" : "");
    el.ichPunkte.textContent = ichS.punkte + " Punkte";
    el.meine.innerHTML = "";
    for (const h of s.hand) {
      const sichtbar = (offen || h.offen) && h.wert !== null;
      const verdecktBekannt = !h.leer && !sichtbar && h.wert !== null;
      let waehlbar = false;
      if (s.phase === "anschauen") waehlbar = !h.leer && h.wert === null && g.spieler[ICH].anschauen < (R.BLICK || 2);
      else if (s.phase === "aktiv" && s.meinZug) {
        if (modus === "peek") waehlbar = !h.leer && !h.offen;
        else if (modus === "swap" || modus === "satz" || modus === "tauschen") waehlbar = !h.leer;
        else if (!modus && s.mussTauschen) waehlbar = !h.leer;
      }
      const gewaehlt = (modus === "satz" && auswahl.includes(h.pos)) || (modus === "swap" && swapA === h.pos);
      let aria = "Dein Platz " + (h.pos + 1);
      if (h.leer) aria += ", leer";
      else if (sichtbar) {
        const a = aktionFuer(h.wert);
        aria += ", offen " + h.wert + (a ? ", " + a.name + " – " + a.text : "");
      } else {
        aria += ", verdeckt" + (verdecktBekannt ? ", gemerkt" : "");
        if (s.phase === "anschauen" && h.wert === null) aria += " – antippen zum Ansehen";
      }
      let k;
      if (h.leer) {
        k = baueKarte({ tag: "div", leer: true, pos: h.pos, extra: "platz", aria });
      } else {
        k = baueKarte({
          tag: "button", wert: sichtbar ? h.wert : null, offen: sichtbar,
          bekannt: verdecktBekannt, pos: h.pos, extra: "platz", waehlbar, gewaehlt, aria,
          title: sichtbar ? null : (verdecktBekannt ? "Gemerkte Karte – Wert nur im Kopf" : "Noch unbekannt"),
          onClick: () => meineKlick(h.pos)
        });
        k.draggable = s.phase === "aktiv" && s.meinZug && modus === "satz";
        k.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", "k" + h.pos);
          e.dataTransfer.effectAllowed = "move";
        });
        k.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        });
        k.addEventListener("drop", (e) => ablegen(e, h.pos));
      }
      el.meine.appendChild(k);
    }
    leiste(s);
  }

  // ------------------------------------------------------------ Leiste
  function knopf(text, fn, klasse, gesperrt, titel) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    if (gesperrt) b.disabled = true;
    if (titel) b.title = titel;
    if (fn) b.addEventListener("click", fn);
    el.knoepfe.appendChild(b);
    return b;
  }

  function zielMoeglich(s, art) {
    if (art === "peek") return s.hand.some(h => !h.leer && !h.offen);
    if (art === "spy") return s.spieler.some(p => p.sitz !== ICH && p.karten.some(k => !k.leer && !k.offen));
    if (art === "swap") return s.hand.some(h => !h.leer) && s.spieler.some(p => p.sitz !== ICH && p.karten.some(k => !k.leer));
    return false;
  }

  function leiste(s) {
    el.hinweis.textContent = "";
    el.knoepfe.innerHTML = "";
    if (s.phase === "anschauen") {
      const gesehen = g.spieler[ICH].anschauen;
      el.hinweis.textContent = gesehen >= 2
        ? "Du hast deine zwei Karten gesehen. Warte auf die anderen …"
        : "Schau dir zwei deiner Karten an (" + gesehen + "/2). Tippe eine verdeckte Karte an.";
      return;
    }
    if (s.phase !== "aktiv") {
      el.hinweis.textContent = "Runde beendet.";
      return;
    }
    if (!s.meinZug) {
      el.hinweis.textContent = s.spieler[s.zug].name + " überlegt …";
      knopf("Bitte warten", null, "leise", true);
      return;
    }
    if (!s.gezogen) {
      el.hinweis.textContent = "Du bist dran: Karte ziehen, offene Ablage nehmen oder Cabo ansagen.";
      knopf("Karte ziehen", () => reagiere(R.ziehen(g, ICH)), "gold");
      knopf("Ablage nehmen" + (s.ablageOben !== null ? " (" + s.ablageOben + ")" : ""),
        () => reagiere(R.vonAblage(g, ICH)), "", s.ablageOben === null,
        s.ablageOben === null ? "Der Ablagestapel ist leer." : "Oberste Ablagekarte nehmen und gegen eine eigene Karte tauschen.");
      knopf("CABO ansagen", () => reagiere(R.cabo(g, ICH)), "cabo", !s.darfCabo);
      return;
    }
    const w = s.gezogen.wert;
    const akt = aktionFuer(w);
    if (modus === "satz") {
      el.hinweis.textContent = "Wähle zwei oder mehr eigene Karten mit gleichem Wert. Stimmen sie nicht überein, bleiben sie offen liegen und die gezogene Karte kommt dazu.";
      knopf("Satz tauschen (" + auswahl.length + ")", () => reagiere(R.satz(g, ICH, auswahl.slice())), "gold", auswahl.length < 2);
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (s.gezogen.quelle === "ablage") {
      el.hinweis.textContent = "Wähle eine eigene Karte für die " + w + ". Sie bleibt offen liegen. Oder tausche einen Satz gleicher Karten.";
      knopf("Satz tauschen", () => { modus = "satz"; auswahl = []; swapA = null; swapZ = null; zeichne(); });
      knopf("Zurücklegen", () => reagiere(R.zurueck(g, ICH)), "leise");
      return;
    }
    if (modus === "tauschen") {
      el.hinweis.textContent = "Wähle die eigene Karte, die du mit der gezogenen " + w + " ersetzen möchtest.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "peek") {
      el.hinweis.textContent = "PEEK: Wähle eine eigene verdeckte Karte zum Ansehen.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "spy") {
      el.hinweis.textContent = "SPY: Wähle eine verdeckte Karte eines Gegners.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "swap") {
      if (swapZ) {
        el.hinweis.textContent = "Beide Karten sind gewählt. Der Tausch ist blind – keine Karte wird aufgedeckt.";
        knopf("Tauschen", () => {
          reagiere(R.aktion(g, ICH, "swap", swapZ.sitz, swapA, swapZ.pos));
        }, "gold");
      } else if (swapA !== null) {
        el.hinweis.textContent = "Jetzt eine Karte eines Gegners wählen. Getauscht wird blind.";
      } else {
        el.hinweis.textContent = "Wähle zuerst eine eigene Karte, danach eine gegnerische.";
      }
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    el.hinweis.textContent = "Gezogen: " + w + (akt ? " · " + akt.name + ": " + akt.text : "")
      + ". Behalten, Satz nutzen" + (akt ? ", Aktion nutzen" : "") + " oder ablegen?";
    knopf("Karte behalten", () => { modus = "tauschen"; auswahl = []; swapA = null; swapZ = null; zeichne(); }, "gold");
    knopf("Satz", () => { modus = "satz"; auswahl = []; swapA = null; swapZ = null; zeichne(); });
    if (akt) {
      const moeglich = zielMoeglich(s, akt.art);
      const titel = moeglich ? akt.name + ": " + akt.text
        : akt.art === "peek" ? "Keine verdeckte eigene Karte vorhanden."
        : akt.art === "spy" ? "Keine verdeckte gegnerische Karte vorhanden."
        : "Kein gültiges Tauschziel vorhanden.";
      knopf(akt.name + " nutzen", () => {
        if (akt.art === "peek") { modus = "peek"; swapA = null; swapZ = null; }
        else if (akt.art === "spy") { modus = "spy"; swapA = null; swapZ = null; }
        else { modus = "swap"; swapA = null; swapZ = null; }
        zeichne();
      }, "aktion", !moeglich, titel);
      if (!moeglich) el.hinweis.textContent += " (" + akt.name + " nicht möglich: keine verdeckte Zielkarte.)";
    }
    knopf("Abwerfen", () => reagiere(R.abwerfen(g, ICH)), "leise");
  }

  function abbrechen() {
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; zeichne();
  }

  // ------------------------------------------------------------ Eingaben
  function ablegen(e, ziel) {
    if (!g) return;
    e.preventDefault();
    const daten = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || "";
    const s = R.sicht(g, ICH);
    if (s.phase !== "aktiv" || !s.meinZug) return;
    if (modus === "satz") {
      if (daten.charAt(0) !== "k") return;
      const von = Number(daten.slice(1));
      if (!s.hand[von] || s.hand[von].leer) return;
      if (!auswahl.includes(von)) auswahl.push(von);
      if (!auswahl.includes(ziel)) auswahl.push(ziel);
      zeichne();
      return;
    }
    if (daten === "karte" && s.hand[ziel] && !s.hand[ziel].leer) {
      reagiere(R.tauschen(g, ICH, ziel));
    }
  }

  function meineKlick(pos) {
    if (!g) return;
    const s = R.sicht(g, ICH);
    const h = s.hand[pos];
    if (!h || h.leer) return;
    if (s.phase === "anschauen") {
      if (h.wert !== null) return;       // diese Karte wurde schon angesehen
      reagiere(R.anschauen(g, ICH, pos));
      return;
    }
    if (s.phase !== "aktiv" || !s.meinZug) return;
    if (modus === "satz") {
      const i = auswahl.indexOf(pos);
      if (i >= 0) auswahl.splice(i, 1); else auswahl.push(pos);
      zeichne();
      return;
    }
    if (modus === "peek") {
      if (h.offen) return;
      reagiere(R.aktion(g, ICH, "peek", -1, pos, -1));
      return;
    }
    if (modus === "swap") {
      swapA = pos; swapZ = null; zeichne();
      return;
    }
    if (modus === "tauschen" || s.mussTauschen) {
      reagiere(R.tauschen(g, ICH, pos));
    }
  }

  function gegnerKlick(sitz, pos) {
    if (!g) return;
    const s = R.sicht(g, ICH);
    if (s.phase !== "aktiv" || !s.meinZug || !s.gezogen) return;
    const p = s.spieler[sitz];
    if (!p) return;
    const k = p.karten[pos];
    if (!k || k.leer) return;
    if (modus === "spy") {
      if (k.offen) return;
      reagiere(R.aktion(g, ICH, "spy", sitz, pos, -1));
      return;
    }
    if (modus === "swap" && swapA !== null) {
      swapZ = { sitz, pos };
      zeichne();
    }
  }

  // ------------------------------------------------------------ Reaktionen / Blätter
  function reagiere(r) {
    if (!r) return;
    if (!r.ok) { fehlerText = r.fehler; zeichne(); return; }
    fehlerText = "";
    modus = null; auswahl = []; swapA = null; swapZ = null;
    zeichne();
    if (r.zeigen) zeigeKarten(r.zeigen);
    planen();
  }

  function kartenBlattSchliessen() {
    el.blatt.hidden = true;
    zeichne();
    planen();
  }

  function zeigeKarten(z) {
    el.blattInhalt.innerHTML = "";
    if (z.art === "satzFalsch") {
      const h2 = document.createElement("h2");
      h2.textContent = "Kein Satz";
      el.blattInhalt.appendChild(h2);
      const p = document.createElement("p");
      p.textContent = "Die aufgedeckten Karten " + z.karten.map(k => k.wert).join(", ") + " sind nicht gleich. Sie bleiben offen an ihrem Platz.";
      el.blattInhalt.appendChild(p);
      const zeile = document.createElement("div");
      zeile.className = "kartenZeile";
      for (const k of z.karten) {
        const s = document.createElement("span");
        s.className = "kleineKarte " + wertKlasse(k.wert);
        s.textContent = String(k.wert);
        zeile.appendChild(s);
      }
      const plus = document.createElement("span");
      plus.className = "kleineKarte wert-hoch";
      plus.textContent = String(z.neu);
      zeile.appendChild(plus);
      if (z.extra) {
        const verdeckt = document.createElement("span");
        verdeckt.className = "kleineKarte leerKarte";
        verdeckt.textContent = "?";
        zeile.appendChild(verdeckt);
      }
      el.blattInhalt.appendChild(zeile);
      const p2 = document.createElement("p");
      p2.textContent = "Die " + z.neu + " kommt ans Ende deiner Reihe"
        + (z.quelle === "ablage" ? " (offen)" : " (verdeckt)")
        + (z.extra ? ", dazu eine verdeckte Karte vom Stapel." : ".");
      el.blattInhalt.appendChild(p2);
      const p3 = document.createElement("p");
      p3.className = "blattHinweis";
      p3.textContent = "Dein Zug ist vorbei.";
      el.blattInhalt.appendChild(p3);
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const b = document.createElement("button");
      b.type = "button"; b.id = "blattZu"; b.className = "knopf gold"; b.textContent = "Weiter";
      b.addEventListener("click", kartenBlattSchliessen);
      knoepfe.appendChild(b);
      el.blattInhalt.appendChild(knoepfe);
      el.blatt.hidden = false;
      return;
    }
    let kopf = "Deine Karte", text = "Platz " + (z.pos + 1) + " · merken und verdeckt liegen lassen.";
    if (z.art === "peek") {
      kopf = "PEEK";
      text = "Deine Karte auf Platz " + (z.pos + 1) + " · nur du siehst sie.";
    } else if (z.art === "spy") {
      kopf = "SPY";
      text = "Bei " + g.spieler[z.ziel].name + ", Platz " + (z.pos + 1) + " · nur du siehst sie.";
    }
    const h2 = document.createElement("h2");
    h2.textContent = kopf;
    el.blattInhalt.appendChild(h2);
    const rahmen = document.createElement("div");
    rahmen.className = "zeigeRahmen";
    const wrap = document.createElement("div");
    wrap.className = "modalKarte";
    wrap.appendChild(baueKarte({ tag: "div", wert: z.wert, offen: true, aria: "Aufgedeckte Karte: " + z.wert }));
    rahmen.appendChild(wrap);
    el.blattInhalt.appendChild(rahmen);
    const p = document.createElement("p");
    p.className = "zeigeText";
    p.textContent = text;
    el.blattInhalt.appendChild(p);
    const hin = document.createElement("p");
    hin.className = "blattHinweis";
    hin.textContent = "Diese Karte bleibt verdeckt. Nach dem Schließen nur noch als „gemerkt“ markiert.";
    el.blattInhalt.appendChild(hin);
    const knoepfe = document.createElement("div");
    knoepfe.className = "blattKnoepfe";
    const b = document.createElement("button");
    b.type = "button"; b.id = "blattZu"; b.className = "knopf gold"; b.textContent = "Gemerkt";
    b.addEventListener("click", kartenBlattSchliessen);
    knoepfe.appendChild(b);
    el.blattInhalt.appendChild(knoepfe);
    el.blatt.hidden = false;
  }

  // ------------------------------------------------------------ Bots
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!g) return;
    if (!el.blatt.hidden) return;
    if (g.phase === "wertung" || g.phase === "ende") { zeigeErgebnis(); return; }
    if (g.phase === "anschauen") {
      const b = g.spieler.findIndex(p => p.bot && p.anschauen < 2);
      if (b >= 0) timer = setTimeout(() => {
        timer = 0;
        if (!g || g.phase !== "anschauen") return;
        const a = B.entscheide(g, b);
        if (a && a.art === "anschauen") R.anschauen(g, b, a.pos);
        zeichne();
        planen();
      }, 300);
      return;
    }
    if (g.phase === "aktiv" && g.spieler[g.zug].bot) {
      timer = setTimeout(botZug, 620);
    }
  }

  function botZug() {
    timer = 0;
    if (!g || g.phase !== "aktiv" || !g.spieler[g.zug].bot) return;
    const sitz = g.zug;
    const a = B.entscheide(g, sitz);
    let r = B.ausfuehren(g, sitz, a);
    if (!r || !r.ok) {
      // Notfall: eine einfache, immer erlaubte Aktion, damit der Takt nicht stehen bleibt.
      const s = R.sicht(g, sitz);
      if (g.gezogen) {
        if (g.gezogen.quelle === "ablage") {
          const ziel = s.hand.find(h => !h.leer);
          if (ziel) r = R.tauschen(g, sitz, ziel.pos);
        } else {
          r = R.abwerfen(g, sitz);
        }
      } else if (s.darfCabo) {
        r = R.cabo(g, sitz);
      } else if (g.deck.length > 0) {
        r = R.ziehen(g, sitz);
      } else {
        r = R.werten(g, "stapel");
      }
      if (!r || !r.ok) fehlerText = "Der Computer kommt nicht weiter: " + (r && r.fehler ? r.fehler : "unbekannt");
    }
    zeichne();
    planen();
  }

  // ------------------------------------------------------------ Wertung
  function regelnKnopf() {
    const b = document.createElement("button");
    b.type = "button"; b.className = "knopf leise"; b.textContent = "? Regeln";
    b.addEventListener("click", () => { el.hilfe.hidden = false; });
    return b;
  }

  function zeigeErgebnis() {
    if (ergebnisOffen) return;
    ergebnisOffen = true;
    const fertig = g.phase === "ende";
    el.blattInhalt.innerHTML = "";
    const h2 = document.createElement("h2");
    h2.textContent = fertig ? "Partie beendet" : "Runde " + g.runde + " gewertet";
    el.blattInhalt.appendChild(h2);
    const note = document.createElement("p");
    note.textContent = g.note || "";
    el.blattInhalt.appendChild(note);
    const tabelle = document.createElement("table");
    tabelle.id = "ergebnisTabelle";
    const kopf = document.createElement("tr");
    for (const [text, klasse] of [["Spieler", ""], ["Karten", ""], ["Summe", "zahl"], ["Runde", "zahl"], ["Gesamt", "zahl"]]) {
      const th = document.createElement("th");
      th.textContent = text;
      if (klasse) th.className = klasse;
      kopf.appendChild(th);
    }
    tabelle.appendChild(kopf);
    g.spieler.forEach((p, i) => {
      const tr = document.createElement("tr");
      if (i === ICH) tr.className = "ich";
      if (g.rundenSieger.indexOf(i) >= 0) tr.classList.add("sieger");
      const name = document.createElement("td");
      name.textContent = p.name + (g.caboVon === i ? " ★" : "") + (g.rundenSieger.indexOf(i) >= 0 ? " · Runde" : "");
      const karten = document.createElement("td");
      const zeile = document.createElement("span");
      zeile.className = "kartenZeile";
      for (const w of p.hand) {
        const k = document.createElement("span");
        k.className = "kleineKarte" + (w === null ? " leerKarte" : " " + wertKlasse(w));
        k.textContent = w === null ? "–" : String(w);
        const akt = w === null ? null : aktionFuer(w);
        if (akt) k.title = akt.name + " – " + akt.text;
        zeile.appendChild(k);
      }
      karten.appendChild(zeile);
      const summe = document.createElement("td"); summe.className = "zahl"; summe.textContent = String(R.summe(p.hand));
      const runde = document.createElement("td"); runde.className = "zahl"; runde.textContent = String(g.rundenPunkte[i] == null ? 0 : g.rundenPunkte[i]);
      const gesamt = document.createElement("td"); gesamt.className = "zahl"; gesamt.textContent = String(p.punkte);
      tr.append(name, karten, summe, runde, gesamt);
      tabelle.appendChild(tr);
    });
    el.blattInhalt.appendChild(tabelle);
    if (fertig) {
      const sieg = document.createElement("p");
      const b = document.createElement("b");
      b.textContent = "Sieger: " + g.sieger + ".";
      sieg.appendChild(b);
      el.blattInhalt.appendChild(sieg);
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const neu = document.createElement("button");
      neu.type = "button"; neu.id = "neuePartie"; neu.className = "knopf gold"; neu.textContent = "Neue Partie starten";
      neu.addEventListener("click", () => {
        el.blatt.hidden = true; ergebnisOffen = false;
        starte();
      });
      const zuStart = document.createElement("button");
      zuStart.type = "button"; zuStart.id = "zuStart"; zuStart.className = "knopf leise"; zuStart.textContent = "Einstellungen ändern";
      zuStart.addEventListener("click", () => {
        el.blatt.hidden = true; ergebnisOffen = false; g = null; el.start.hidden = false;
      });
      knoepfe.append(neu, regelnKnopf(), zuStart);
      el.blattInhalt.appendChild(knoepfe);
    } else {
      const knoepfe = document.createElement("div");
      knoepfe.className = "blattKnoepfe";
      const weiter = document.createElement("button");
      weiter.type = "button"; weiter.id = "naechsteRunde"; weiter.className = "knopf gold"; weiter.textContent = "Nächste Runde";
      weiter.addEventListener("click", () => {
        el.blatt.hidden = true; ergebnisOffen = false;
        const r = R.weiter(g);
        if (!r.ok) fehlerText = r.fehler;
        zeichne();
        planen();
      });
      knoepfe.append(weiter, regelnKnopf());
      el.blattInhalt.appendChild(knoepfe);
    }
    el.blatt.hidden = false;
  }

  // ------------------------------------------------------------ Start
  function starte() {
    if (timer) { clearTimeout(timer); timer = 0; }
    const name = ($("name").value || "Du").trim().slice(0, 14) || "Du";
    const namen = [name];
    for (let i = 0; i < spielerZahl - 1; i++) namen.push(BOT_NAMEN[i]);
    g = R.neuesSpiel({ namen, bots: namen.map((_, i) => i > 0), stufe });
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; ergebnisOffen = false;
    el.blatt.hidden = true;
    el.start.hidden = true;
    zeichne();
    planen();
  }

  function wahl(box, attr, wert) {
    for (const b of box.querySelectorAll("button")) b.classList.toggle("an", b.dataset[attr] === String(wert));
  }
  $("wahlSpieler").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    spielerZahl = Math.min(MAX_SPIELER, Math.max(2, Number(b.dataset.n) || 3));
    wahl($("wahlSpieler"), "n", spielerZahl);
  });
  $("wahlStufe").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    stufe = b.dataset.s; wahl($("wahlStufe"), "s", stufe);
  });
  $("los").addEventListener("click", starte);
  $("hilfe").addEventListener("click", () => { el.hilfe.hidden = false; });
  $("startHilfe").addEventListener("click", () => { el.hilfe.hidden = false; });
  $("hilfeZu").addEventListener("click", () => { el.hilfe.hidden = true; });
  el.hilfe.addEventListener("click", (e) => { if (e.target === el.hilfe) el.hilfe.hidden = true; });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !el.hilfe.hidden) el.hilfe.hidden = true;
  });

  zeichne();
})();
