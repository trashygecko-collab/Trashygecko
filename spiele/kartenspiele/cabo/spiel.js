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
    hilfe: $("hilfeBlatt"), start: $("start")
  };
  let g = null, timer = 0, modus = null, auswahl = [], swapA = null, swapZ = null;
  let fehlerText = "", ergebnisOffen = false;
  let spielerZahl = 3, stufe = "mittel";
  const MAX_SPIELER = R.MAX_SPIELER || 4;

  // ------------------------------------------------------------ Zeichnen
  function zeichne() {
    if (!g) return;
    const s = R.sicht(g, ICH);
    const dran = s.spieler[s.zug];
    el.kopfName.textContent = s.phase === "ende" ? "Partie beendet" : (s.zug === ICH ? "Du bist dran" : dran.name + " ist dran");
    el.kopfStatus.textContent = s.phase === "anschauen" ? "Runde " + s.runde + " · zwei Karten ansehen"
      : s.phase === "wertung" ? "Runde " + s.runde + " gewertet"
      : s.phase === "ende" ? "Endstand" : "Runde " + s.runde + " · " + s.spieler[ICH].punkte + " Punkte"
        + (s.caboVon >= 0 ? " · Cabo: noch " + s.rest + (s.rest === 1 ? " Zug" : " Züge") : "");
    el.runde.textContent = String(s.runde || 1);

    // Gegner
    el.gegner.innerHTML = "";
    for (const p of s.spieler) {
      if (p.sitz === ICH) continue;
      const box = document.createElement("div");
      box.className = "gegner" + (p.zug && s.phase === "aktiv" ? " dran" : "");
      const n = document.createElement("span");
      n.className = "gegnerName";
      n.textContent = p.name + (s.caboVon === p.sitz ? " ★" : "");
      const pu = document.createElement("span");
      pu.className = "gegnerPunkte";
      pu.textContent = p.punkte + " P";
      const re = document.createElement("div");
      re.className = "gegnerKarten";
      for (const k of p.karten) {
        const b = document.createElement("button");
        if (k.leer) b.className = "mini leer";
        else if (k.offen) {
          b.className = "mini";
          b.textContent = String(k.wert);
        } else {
          b.className = "mini verdeckt";
          if (k.wert !== null) b.classList.add("bekannt");
        }
        const waehlbar = (modus === "spy" || modus === "swap") && k.leer === false && (s.gezogen && s.meinZug);
        if (waehlbar) b.classList.add("waehlbar");
        if (swapZ && swapZ.sitz === p.sitz && swapZ.pos === k.pos) b.classList.add("gewaehlt");
        b.setAttribute("aria-label", "Karte von " + p.name + ", Platz " + (k.pos + 1) + (k.leer ? ", leer" : k.offen ? ", offen " + k.wert : ", verdeckt") + (!k.offen && k.wert !== null ? ", gemerkt" : ""));
        b.onclick = () => gegnerKlick(p.sitz, k.pos);
        re.appendChild(b);
      }
      box.append(n, pu, re);
      el.gegner.appendChild(box);
    }

    // Stapel
    el.stapelZahl.textContent = String(s.stapel);
    el.stapelBild.className = "stapelFlaeche" + (s.stapel === 0 ? " leer" : " zurueck");
    el.stapelBild.textContent = s.stapel === 0 ? "leer" : "CABO";
    el.ablageBild.className = "stapelFlaeche" + (s.ablageOben === null ? " leer" : "");
    el.ablageBild.textContent = s.ablageOben === null ? "–" : String(s.ablageOben);
    const chipAktiv = !!(s.gezogen && s.gezogen.wert !== undefined && s.meinZug);
    el.chip.innerHTML = chipAktiv
      ? "Gezogen: <b>" + s.gezogen.wert + "</b> " + (s.gezogen.quelle === "ablage" ? "von der Ablage" : "vom Stapel") : "";
    el.chip.draggable = chipAktiv;
    el.chip.ondragstart = (e) => { if (!chipAktiv) return; e.dataTransfer.setData("text/plain", "karte"); e.dataTransfer.effectAllowed = "move"; };
    el.chip.title = chipAktiv ? "Karte auf eine deiner Karten ziehen" : "";
    el.notiz.textContent = fehlerText || s.note || "";

    // Eigene Karten
    el.ichName.textContent = s.spieler[ICH].name + (s.meinZug && s.phase === "aktiv" ? " · am Zug" : "");
    el.ichPunkte.textContent = s.spieler[ICH].punkte + " Punkte";
    el.meine.innerHTML = "";
    const offen = s.phase === "wertung" || s.phase === "ende";
    for (const h of s.hand) {
      const b = document.createElement("button");
      const sichtbar = (offen || h.offen) && h.wert !== null;
      let cls = "platz";
      if (h.leer) cls += " leer";
      else if (sichtbar) cls += h.wert <= 4 ? " niedrig" : h.wert <= 8 ? " mittel" : " hoch";
      else cls += " verdeckt";
      if (modus === "tauschen" || modus === "peek" || modus === "satz" || modus === "swap") cls += " waehlbar";
      if (auswahl.indexOf(h.pos) >= 0 || swapA === h.pos) cls += " gewaehlt";
      b.className = cls;
      if (!h.leer) {
        if (sichtbar) {
          const w = document.createElement("span"); w.className = "wert";
          w.textContent = String(h.wert);
          b.appendChild(w);
        } else if (h.wert !== null) {
          const m = document.createElement("span"); m.className = "marke"; m.textContent = "gemerkt"; b.appendChild(m);
        }
      }
      const nr = document.createElement("span"); nr.className = "nr"; nr.textContent = String(h.pos + 1); b.appendChild(nr);
      b.setAttribute("aria-label", "Platz " + (h.pos + 1) + (h.leer ? ", leer" : sichtbar ? ", offen " + h.wert : ", verdeckt") + (!h.leer && h.wert !== null && !sichtbar ? ", gemerkt" : ""));
      b.onclick = () => meineKlick(h.pos);
      if (!h.leer) {
        b.draggable = true;
        b.ondragstart = (e) => { e.dataTransfer.setData("text/plain", "k" + h.pos); e.dataTransfer.effectAllowed = "move"; };
        /* Ohne preventDefault nimmt der Browser den Abwurf nicht an. Das galt
           bisher nur im Satzmodus, deshalb kam die gezogene Karte ausserhalb
           des Satzes nie auf einer eigenen Karte an (Mauspruefung 10.12.2026).
           Was der Abwurf tun darf, entscheidet weiter `ablegen`. */
        b.ondragover = (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move"; };
        b.ondrop = (e) => ablegen(e, h.pos);
      }
      el.meine.appendChild(b);
    }

    leiste(s);
  }

  // ------------------------------------------------------------ Leiste
  function knopf(text, fn, klasse, gesperrt) {
    const b = document.createElement("button");
    b.className = "knopf" + (klasse ? " " + klasse : "");
    b.textContent = text;
    if (gesperrt) b.disabled = true;
    b.onclick = fn;
    el.knoepfe.appendChild(b);
    return b;
  }
  function leiste(s) {
    el.hinweis.textContent = "";
    el.knoepfe.innerHTML = "";
    if (s.phase === "anschauen") {
      el.hinweis.textContent = "Schau dir zwei deiner Karten an (" + g.spieler[ICH].anschauen + "/2).";
      return;
    }
    if (s.phase !== "aktiv") { el.hinweis.textContent = "Runde beendet."; return; }
    if (!s.meinZug) {
      el.hinweis.textContent = s.spieler[s.zug].name + " überlegt …";
      knopf("Bitte warten", () => {}, "leise", true);
      return;
    }
    if (!s.gezogen) {
      el.hinweis.textContent = "Du bist dran: ziehen, Ablage nehmen oder Cabo ansagen.";
      knopf("Ziehen", () => reagiere(R.ziehen(g, ICH)), "gold");
      knopf("Ablage nehmen", () => reagiere(R.vonAblage(g, ICH)), "", s.ablageOben === null);
      knopf("CABO", () => reagiere(R.cabo(g, ICH)), "", !s.darfCabo);
      return;
    }
    const w = s.gezogen.wert;
    if (modus === "satz") {
      el.hinweis.textContent = "Wähle zwei oder mehr Karten mit gleichem Wert. Stimmt es nicht, kommen die Karten offen zurück und die gezogene Karte kommt dazu.";
      knopf("Ablegen (" + auswahl.length + ")", () => {
        const r = R.satz(g, ICH, auswahl.slice());
        reagiere(r);
      }, "gold", auswahl.length < 2);
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (s.gezogen.quelle === "ablage") {
      el.hinweis.textContent = "Wähle die eigene Karte für die " + w + " – die kommt offen hin – oder lege einen Satz gleicher Karten ab.";
      knopf("Satz", () => { modus = "satz"; auswahl = []; zeichne(); });
      knopf("Zurücklegen", () => reagiere(R.zurueck(g, ICH)), "leise");
      return;
    }
    if (modus === "tauschen") {
      el.hinweis.textContent = "Wähle die Karte, die du ersetzen möchtest.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "peek") {
      el.hinweis.textContent = "Welche deiner Karten möchtest du ansehen?";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "spy") {
      el.hinweis.textContent = "Wähle eine Karte eines Gegners.";
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    if (modus === "swap") {
      if (swapZ) {
        el.hinweis.textContent = "Beide Karten sind gewählt. Tausch bestätigen?";
        knopf("Tauschen", () => {
          const r = R.aktion(g, ICH, "swap", swapZ.sitz, swapA, swapZ.pos);
          reagiere(r);
        }, "gold");
      } else if (swapA !== null) {
        el.hinweis.textContent = "Jetzt eine Karte eines Gegners wählen.";
      } else {
        el.hinweis.textContent = "Wähle zuerst deine Karte, danach eine gegnerische.";
      }
      knopf("Abbrechen", abbrechen, "leise");
      return;
    }
    el.hinweis.textContent = "Gezogen: " + w + ". Was möchtest du tun?";
    knopf("Tauschen", () => { modus = "tauschen"; zeichne(); });
    knopf("Satz", () => { modus = "satz"; auswahl = []; zeichne(); });
    if (w === 7 || w === 8) knopf("Peek", () => { modus = "peek"; zeichne(); });
    if (w === 9 || w === 10) knopf("Spy", () => { modus = "spy"; zeichne(); });
    if (w === 11 || w === 12) knopf("Swap", () => { modus = "swap"; swapA = null; swapZ = null; zeichne(); });
    knopf("Abwerfen", () => reagiere(R.abwerfen(g, ICH)), "leise");
  }
  function abbrechen() {
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; zeichne();
  }

  // ------------------------------------------------------------ Eingaben
  // Mausziehen: die gezogene Karte auf eine eigene Karte ziehen ersetzt sie,
  // im Satzmodus wählt Ziehen von Karte zu Karte beide Karten aus.
  function ablegen(e, ziel) {
    if (!g) return;
    e.preventDefault();
    const daten = e.dataTransfer.getData("text/plain") || "";
    const s = R.sicht(g, ICH);
    if (s.phase !== "aktiv" || !s.meinZug) return;
    /* Im Satzmodus sammelt der Abwurf nur Karten fuer den Satz; die gezogene
       Karte ersetzt dort nichts (`R.tauschen` wuerde den Satz verlassen). */
    if (modus === "satz") {
      if (daten.charAt(0) !== "k") return;
      const von = Number(daten.slice(1));
      for (const p of [von, ziel]) if (!auswahl.includes(p)) auswahl.push(p);
      zeichne();
      return;
    }
    if (daten === "karte") { reagiere(R.tauschen(g, ICH, ziel)); return; }
  }

  function meineKlick(pos) {
    if (!g) return;
    const s = R.sicht(g, ICH);
    if (s.phase === "anschauen") {
      const r = R.anschauen(g, ICH, pos);
      reagiere(r);
      return;
    }
    if (s.phase !== "aktiv" || !s.meinZug) return;
    if (s.hand[pos].leer) return;
    if (!s.gezogen && !modus) return;
    if (modus === "satz") {
      const i = auswahl.indexOf(pos);
      if (i >= 0) auswahl.splice(i, 1); else auswahl.push(pos);
      zeichne();
      return;
    }
    if (modus === "peek") { reagiere(R.aktion(g, ICH, "peek", -1, pos, -1)); return; }
    if (modus === "swap") { swapA = pos; swapZ = null; zeichne(); return; }
    if (s.mussTauschen || modus === "tauschen") { reagiere(R.tauschen(g, ICH, pos)); }
  }
  function gegnerKlick(sitz, pos) {
    if (!g) return;
    const s = R.sicht(g, ICH);
    if (s.phase !== "aktiv" || !s.meinZug || !s.gezogen) return;
    if (!s.spieler[sitz] || s.spieler[sitz].karten[pos].leer) return;
    if (modus === "spy") { reagiere(R.aktion(g, ICH, "spy", sitz, pos, -1)); return; }
    if (modus === "swap" && swapA !== null) { swapZ = { sitz, pos }; zeichne(); }
  }

  // ------------------------------------------------------------ Reaktionen
  function reagiere(r) {
    if (!r) return;
    if (!r.ok) { fehlerText = r.fehler; zeichne(); return; }
    fehlerText = "";
    modus = null; auswahl = []; swapA = null; swapZ = null;
    zeichne();
    if (r.zeigen) zeigeKarten(r.zeigen);
    planen();
  }
  function zeigeKarten(z) {
    let kopf = "Deine Karte", text = "Platz " + (z.pos + 1) + " · gut merken.";
    if (z.art === "peek") { kopf = "Peek"; text = "Deine Karte auf Platz " + (z.pos + 1) + " · nur du siehst sie."; }
    if (z.art === "spy") { kopf = "Spy"; text = "Bei " + g.spieler[z.ziel].name + ", Platz " + (z.pos + 1) + " · nur du siehst sie."; }
    if (z.art === "satzFalsch") {
      const werte = z.karten.map(k => k.wert).join(" und ");
      blattInhalt("<h2>Kein Satz</h2><p>" + werte + " sind nicht gleich. Die Karten bleiben offen an ihrem Platz. Die " + z.neu + " kommt zusätzlich in deine Reihe"
        + (z.extra ? ", dazu eine verdeckte Karte vom Stapel" : "")
        + ". Dein Zug ist vorbei.</p><div class=\"blattKnoepfe\"><button class=\"knopf gold\" id=\"blattZu\">Weiter</button></div>");
      return;
    }
    blattInhalt("<h2>" + kopf + "</h2><div class=\"zeigeWert\">" + z.wert + "</div><div class=\"zeigeText\">" + text + "</div><div class=\"blattKnoepfe\"><button class=\"knopf gold\" id=\"blattZu\">Gemerkt</button></div>");
  }
  function blattInhalt(html) {
    el.blattInhalt.innerHTML = html;
    el.blatt.hidden = false;
    const zu = $("blattZu");
    if (zu) zu.onclick = () => { el.blatt.hidden = true; zeichne(); planen(); };
  }

  // ------------------------------------------------------------ Bots
  function planen() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!g) return;
    if (g.phase === "wertung" || g.phase === "ende") { zeigeErgebnis(); return; }
    if (!el.blatt.hidden) return;
    if (g.phase === "anschauen") {
      const b = g.spieler.findIndex(p => p.bot && p.anschauen < 2);
      if (b >= 0) timer = setTimeout(() => {
        timer = 0;
        if (!g || g.phase !== "anschauen") return;
        const a = B.entscheide(g, b);
        if (a && a.art === "anschauen") R.anschauen(g, b, a.pos);
        zeichne(); planen();
      }, 260);
      return;
    }
    if (g.phase === "aktiv" && g.spieler[g.zug].bot) {
      timer = setTimeout(botZug, 640);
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
      } else {
        r = R.ziehen(g, sitz);
      }
      if (!r || !r.ok) fehlerText = "Der Computer kommt nicht weiter: " + (r && r.fehler ? r.fehler : "unbekannt");
    }
    zeichne(); planen();
  }

  // ------------------------------------------------------------ Wertung
  function zeigeErgebnis() {
    if (ergebnisOffen) return;
    ergebnisOffen = true;
    const fertig = g.phase === "ende";
    let html = "<h2>" + (fertig ? "Partie beendet" : "Runde " + g.runde + " gewertet") + "</h2>";
    html += "<p>" + (g.note || "") + "</p><table id=\"ergebnisTabelle\"><tr><th>Spieler</th><th>Karten</th><th class=\"zahl\">Summe</th><th class=\"zahl\">Runde</th><th class=\"zahl\">Gesamt</th></tr>";
    g.spieler.forEach((p, i) => {
      const karten = p.hand.map(w => w === null ? "<span class=\"kleineKarte leerKarte\">–</span>" : "<span class=\"kleineKarte\">" + w + "</span>").join("");
      html += "<tr class=\"" + (i === ICH ? "ich" : "") + "\"><td>" + p.name + (g.caboVon === i ? " ★" : "") + "</td><td><span class=\"kartenZeile\">" + karten + "</span></td><td class=\"zahl\">" + R.summe(p.hand) + "</td><td class=\"zahl\">" + (g.rundenPunkte[i] === undefined ? 0 : g.rundenPunkte[i]) + "</td><td class=\"zahl\">" + p.punkte + "</td></tr>";
    });
    html += "</table>";
    if (fertig) {
      html += "<p><b>Sieger: " + g.sieger + ".</b></p><div class=\"blattKnoepfe\"><button class=\"knopf gold\" id=\"neuePartie\">Neue Partie</button></div>";
    } else {
      html += "<div class=\"blattKnoepfe\"><button class=\"knopf gold\" id=\"naechsteRunde\">Nächste Runde</button></div>";
    }
    blattInhalt(html);
    const weiter = $("naechsteRunde");
    if (weiter) weiter.onclick = () => {
      el.blatt.hidden = true; ergebnisOffen = false;
      R.weiter(g); zeichne(); planen();
    };
    const neu = $("neuePartie");
    if (neu) neu.onclick = () => { el.blatt.hidden = true; ergebnisOffen = false; g = null; el.start.hidden = false; };
  }

  // ------------------------------------------------------------ Start
  function starte() {
    if (timer) { clearTimeout(timer); timer = 0; }
    const name = ($("name").value || "Du").trim().slice(0, 14) || "Du";
    const namen = [name];
    for (let i = 0; i < spielerZahl - 1; i++) namen.push(BOT_NAMEN[i]);
    g = R.neuesSpiel({ namen, bots: namen.map((_, i) => i > 0), stufe });
    modus = null; auswahl = []; swapA = null; swapZ = null; fehlerText = ""; ergebnisOffen = false;
    el.start.hidden = true;
    zeichne(); planen();
  }
  function wahl(box, attr, wert) {
    for (const b of box.querySelectorAll("button")) b.classList.toggle("an", b.dataset[attr] === String(wert));
  }
  $("wahlSpieler").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    spielerZahl = Math.min(MAX_SPIELER, Math.max(2, Number(b.dataset.n) || 3));
    wahl($("wahlSpieler"), "n", spielerZahl);
  };
  $("wahlStufe").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    stufe = b.dataset.s; wahl($("wahlStufe"), "s", stufe);
  };
  $("los").onclick = starte;
  $("hilfe").onclick = () => { el.hilfe.hidden = false; };
  $("startHilfe").onclick = () => { el.hilfe.hidden = false; };
  $("hilfeZu").onclick = () => { el.hilfe.hidden = true; };

  zeichne();
})();
