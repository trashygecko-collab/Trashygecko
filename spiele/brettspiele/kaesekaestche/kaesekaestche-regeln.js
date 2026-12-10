/* ===========================================================================
   KÄSEKÄSTCHEN – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Brett: rows × cols Kästchen. horizontal hat (rows+1) × cols Linien,
   vertical hat rows × (cols+1) Linien, boxes hat rows × cols Kästchen.
   Jeder Eintrag ist null (frei) oder eine Farbe „red“/„blue“.

   Der Server (kaesekaestche.go) ist der Schiedsrichter; die Seite nutzt
   dieselben Regeln für Anzeige, lokales Spiel und Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  /* Liegen alle vier Linien um das Kästchen? */
  function kastenFertig(horizontal, vertical, r, c) {
    return horizontal[r][c] !== null &&
      horizontal[r + 1][c] !== null &&
      vertical[r][c] !== null &&
      vertical[r][c + 1] !== null;
  }

  /* Gibt es die Linie und ist sie noch frei? */
  function linieFrei(horizontal, vertical, typ, r, c) {
    var reihe = typ === "h" ? horizontal : vertical;
    return !!(reihe && reihe[r] && reihe[r][c] === null);
  }

  /* Eine Linie setzen. Geschlossene Kästchen bekommen die Farbe des Ziehenden.
     Das Brett wird geändert; das Ergebnis nennt die Zahl der neuen Kästchen. */
  function linieSetzen(horizontal, vertical, boxes, rows, cols, typ, r, c, farbe) {
    var reihe = typ === "h" ? horizontal : vertical;
    if (!reihe || !reihe[r] || reihe[r][c] === undefined) {
      return { ok: false, fehler: "linie-nicht-erlaubt" };
    }
    if (reihe[r][c] !== null) return { ok: false, fehler: "linie-schon-gesetzt" };
    reihe[r][c] = farbe;

    var geschlossen = 0;
    function schliesse(br, bc) {
      if (br < 0 || br >= rows || bc < 0 || bc >= cols) return;
      if (boxes[br][bc] !== null) return;
      if (!kastenFertig(horizontal, vertical, br, bc)) return;
      boxes[br][bc] = farbe;
      geschlossen++;
    }
    if (typ === "h") {
      schliesse(r - 1, c);
      schliesse(r, c);
    } else {
      schliesse(r, c - 1);
      schliesse(r, c);
    }

    return { ok: true, geschlossen: geschlossen };
  }

  /* Alle noch freien Linien in Zeichenreihenfolge (waagerecht zuerst). */
  function freieLinien(horizontal, vertical, rows, cols) {
    var out = [];
    if (!horizontal || !vertical) return out;
    for (var r = 0; r <= rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (horizontal[r][c] === null) out.push({ art: "h", reihe: r, spalte: c });
      }
    }
    for (var r2 = 0; r2 < rows; r2++) {
      for (var c2 = 0; c2 <= cols; c2++) {
        if (vertical[r2][c2] === null) out.push({ art: "v", reihe: r2, spalte: c2 });
      }
    }
    return out;
  }

  /* Sind alle Kästchen vergeben? Dann ist die Partie zu Ende. */
  function brettVoll(boxes, rows, cols) {
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (boxes[r][c] === null) return false;
      }
    }
    return true;
  }

  var A = {
    kastenFertig: kastenFertig,
    linieFrei: linieFrei,
    linieSetzen: linieSetzen,
    freieLinien: freieLinien,
    brettVoll: brettVoll
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.KaeseRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
