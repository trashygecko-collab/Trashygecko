/* Regeln für Dame – Züge, Schäden, Schlagzwang, Ketten und Umwandlung.
   Kein Spielstand, keine Anzeige. Der Server prüft eine Online-Partie selbst
   (dame.go: dameSpruenge, dameSchritte, dameKettePasst, dameZugPasst); diese
   Datei rechnet dieselben Regeln für die lokale Partie, den Bot und die
   Anzeige. Der gemeinsame Prüfvektor (dame-vektor.json) hält beide Fassungen
   gleich.

   Regelvarianten (letzter Parameter; ohne Angabe gilt "standard"):
   - "standard": Deutsche Dame. Ein normaler Stein zieht und schlägt nur
     vorwärts, erst die Dame zieht und schlägt in beide Richtungen.
   - "rueckwaertsschlagen": Ein normaler Stein zieht nur vorwärts, schlägt
     aber vorwärts und rückwärts. Die Dame bleibt wie bei "standard".
   Für beide gelten Schlagzwang, Mehrfachsprünge nach einem erfolgreichen
   Schlag und: ein gewöhnlicher Zug beendet den Spielzug sofort.

   Brett: 64 Felder, Zeile 0 ist oben. Feld = null oder {c: "red"|"blue",
   k: true|false}. Rot zieht nach oben (Zeile 0), Blau nach unten (Zeile 7). */
const DameRegeln = (() => {
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const VORWAERTS = { red: [[-1, -1], [-1, 1]], blue: [[1, -1], [1, 1]] };
  const VARIANTEN = ["standard", "rueckwaertsschlagen"];

  function normVariante(v) { return v === "rueckwaertsschlagen" ? "rueckwaertsschlagen" : "standard"; }
  function varianteOk(v) { return VARIANTEN.indexOf(v) >= 0; }

  function reihe(i) { return (i / 8) | 0; }
  function spalte(i) { return i % 8; }
  function imFeld(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function ix(r, c) { return r * 8 + c; }
  function letzteReihe(f) { return f === "red" ? 0 : 7; }

  // Grundstellung: Blau in den Zeilen 0–2, Rot in den Zeilen 5–7.
  function neuesBrett() {
    const b = new Array(64).fill(null);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 !== 1) continue;
        if (r < 3) b[ix(r, c)] = { c: "blue", k: false };
        else if (r > 4) b[ix(r, c)] = { c: "red", k: false };
      }
    }
    return b;
  }

  // Schlagrichtungen: die Dame schlägt in alle vier Diagonalen. Ein Mann
  // schlägt in der Standardvariante nur vorwärts, mit Rückwärtsschlagen in
  // alle vier Diagonalen – ziehen darf er immer nur vorwärts.
  function springRichtungen(p, variante) {
    if (p.k || normVariante(variante) === "rueckwaertsschlagen") return DIAG;
    return VORWAERTS[p.c];
  }

  // Alle Einzelsprünge der Figur auf Feld i: [{i: Zielfeld, schlag: Feld}].
  function springeVon(b, i, variante) {
    const p = b[i];
    if (!p) return [];
    const out = [];
    const r0 = reihe(i), c0 = spalte(i);
    const richtungen = springRichtungen(p, variante);
    for (let d = 0; d < richtungen.length; d++) {
      const dr = richtungen[d][0], dc = richtungen[d][1];
      if (p.k) {
        let r = r0 + dr, c = c0 + dc;
        while (imFeld(r, c) && !b[ix(r, c)]) { r += dr; c += dc; }
        if (!imFeld(r, c)) continue;
        const ziel = b[ix(r, c)];
        if (!ziel || ziel.c === p.c) continue;
        const lr = r + dr, lc = c + dc;
        if (imFeld(lr, lc) && !b[ix(lr, lc)]) out.push({ i: ix(lr, lc), schlag: ix(r, c) });
      } else {
        const mr = r0 + dr, mc = c0 + dc;
        if (!imFeld(mr, mc)) continue;
        const m = b[ix(mr, mc)];
        if (!m || m.c === p.c) continue;
        const tr = r0 + 2 * dr, tc = c0 + 2 * dc;
        if (imFeld(tr, tc) && !b[ix(tr, tc)]) out.push({ i: ix(tr, tc), schlag: ix(mr, mc) });
      }
    }
    return out;
  }

  // Alle freien Nachbarfelder: der Mann geht nur vorwärts, die Dame die ganze
  // Diagonale.
  function schritteVon(b, i) {
    const p = b[i];
    if (!p) return [];
    const out = [];
    const r0 = reihe(i), c0 = spalte(i);
    const richtungen = p.k ? DIAG : VORWAERTS[p.c];
    for (let d = 0; d < richtungen.length; d++) {
      const dr = richtungen[d][0], dc = richtungen[d][1];
      let r = r0 + dr, c = c0 + dc;
      while (imFeld(r, c) && !b[ix(r, c)]) {
        out.push({ i: ix(r, c) });
        if (!p.k) break;
        r += dr; c += dc;
      }
    }
    return out;
  }

  // Schlagzwang: eine Seite mit mindestens einem möglichen Sprung muss schlagen.
  function hatSchlag(b, f, variante) {
    for (let i = 0; i < 64; i++) {
      if (b[i] && b[i].c === f && springeVon(b, i, variante).length) return true;
    }
    return false;
  }

  function hatZug(b, f, variante) {
    if (hatSchlag(b, f, variante)) return true;
    for (let i = 0; i < 64; i++) {
      if (b[i] && b[i].c === f && schritteVon(b, i).length) return true;
    }
    return false;
  }

  // Ein einzelner Schritt auf einer Brettkopie. dame = Umwandlung in diesem Schritt.
  function schrittBrett(b, von, nach, schlag) {
    const nb = b.slice();
    const p = nb[von];
    if (!p) return null;
    nb[von] = null;
    if (schlag !== null && schlag !== undefined && schlag >= 0) nb[schlag] = null;
    const neu = { c: p.c, k: !!p.k };
    let wurdeDame = false;
    if (!neu.k && reihe(nach) === letzteReihe(p.c)) { neu.k = true; wurdeDame = true; }
    nb[nach] = neu;
    return { brett: nb, dame: wurdeDame };
  }

  // Weitere Sprünge nach einem Schritt auf Feld nach. Ein normaler Zug
  // beendet den Spielzug sofort; nur nach einem Schlag und ohne Umwandlung
  // darf dieselbe Figur weiterspringen.
  function folgeSpringe(b, nach, schlag, wurdeDame, variante) {
    if (wurdeDame || schlag === null || schlag === undefined || schlag < 0) return [];
    return springeVon(b, nach, variante);
  }

  // Ziele einer gewählten Figur: bei Schlagzwang nur Sprünge, sonst Schritte.
  function zieleVon(b, i, variante) {
    const p = b[i];
    if (!p) return [];
    if (hatSchlag(b, p.c, variante)) return springeVon(b, i, variante);
    return schritteVon(b, i).map((s) => ({ i: s.i, schlag: null }));
  }

  // Wählbar ist eine Figur nur, wenn sie bei Schlagzwang auch schlagen kann.
  function waehlbar(b, i, variante) {
    const p = b[i];
    return !!p && (!hatSchlag(b, p.c, variante) || springeVon(b, i, variante).length > 0);
  }

  // Alle vollständigen Züge einer Seite – für Bots, Bewertung und Prüfungen.
  function alleZuege(b, f, variante) {
    const zuege = [];
    const pflicht = hatSchlag(b, f, variante);
    for (let i = 0; i < 64; i++) {
      if (!b[i] || b[i].c !== f) continue;
      if (pflicht) {
        const springe = springeVon(b, i, variante);
        for (let s = 0; s < springe.length; s++) {
          ketteSammeln(b, [{ von: i, nach: springe[s].i, schlag: springe[s].schlag }], zuege, variante);
        }
      } else {
        const schritte = schritteVon(b, i);
        for (let t = 0; t < schritte.length; t++) {
          const erg = schrittBrett(b, i, schritte[t].i, null);
          if (erg) zuege.push({ weg: [{ von: i, nach: schritte[t].i, schlag: null }], brett: erg.brett, schlaege: 0 });
        }
      }
    }
    return zuege;
  }

  // Eine Schlagkette bis zum Ende sammeln; wer auf der letzten Reihe zur Dame
  // wird, beendet den Zug dort.
  function ketteSammeln(b, weg, out, variante) {
    const letzter = weg[weg.length - 1];
    const erg = schrittBrett(b, letzter.von, letzter.nach, letzter.schlag);
    if (!erg) return;
    const weiter = folgeSpringe(erg.brett, letzter.nach, letzter.schlag, erg.dame, variante);
    if (!weiter.length) {
      out.push({ weg: weg.slice(), brett: erg.brett, schlaege: weg.length });
      return;
    }
    for (let s = 0; s < weiter.length; s++) {
      ketteSammeln(erg.brett, weg.concat([{ von: letzter.nach, nach: weiter[s].i, schlag: weiter[s].schlag }]), out, variante);
    }
  }

  return { neuesBrett, springeVon, schritteVon, hatSchlag, hatZug, zieleVon, waehlbar, schrittBrett, folgeSpringe, alleZuege, VARIANTEN, normVariante, varianteOk };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DameRegeln;
