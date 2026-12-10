/* ===========================================================================
   VIER GEWINNT – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Brett: 6 Zeilen × 7 Spalten, flach als 42 Felder (Zeile * 7 + Spalte).
   Zeile 0 ist die oberste. Jedes Feld ist "" (frei), „red“ oder „blue“.

   Der Server (viergewinnt.go) ist der Schiedsrichter; die Seite nutzt
   dieselben Regeln für Anzeige, lokale Partie und Bot.
   =========================================================================== */
(function (root) {
  "use strict";

  var SPALTEN = 7;
  var ZEILEN = 6;
  var FELDER = SPALTEN * ZEILEN;

  function index(r, c) { return r * SPALTEN + c; }

  /* Unterste freie Zeile einer Spalte, -1 wenn die Spalte voll ist. */
  function fallZeile(brett, spalte) {
    for (var r = ZEILEN - 1; r >= 0; r--) if (!brett[index(r, spalte)]) return r;
    return -1;
  }

  /* Zahl der Steine auf dem Brett. */
  function anzahl(brett) {
    var n = 0;
    for (var i = 0; i < FELDER; i++) if (brett[i]) n++;
    return n;
  }

  /* Vier in einer Reihe durch den Stein bei (r, c)? Gibt die vier Felder
     zurück (erst waagerecht, dann senkrecht, dann beide Schrägen), sonst null. */
  function sieger(brett, r, c, farbe) {
    var richtungen = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (var d = 0; d < 4; d++) {
      var dr = richtungen[d][0], dc = richtungen[d][1], zellen = [[r, c]];
      for (var s = -1; s <= 1; s += 2) {
        var nr = r + dr * s, nc = c + dc * s;
        while (nr >= 0 && nr < ZEILEN && nc >= 0 && nc < SPALTEN && brett[index(nr, nc)] === farbe) {
          zellen.push([nr, nc]);
          nr += dr * s;
          nc += dc * s;
        }
      }
      if (zellen.length >= 4) return zellen.slice(0, 4);
    }
    return null;
  }

  /* Gibt es die Spalte und ist noch Platz? */
  function zugMoeglich(brett, spalte) {
    return Number.isInteger(spalte) && spalte >= 0 && spalte < SPALTEN && fallZeile(brett, spalte) >= 0;
  }

  /* Ist das Brett voll? Dann ist die Partie remis. */
  function voll(brett) {
    return anzahl(brett) === FELDER;
  }

  /* Ein Zug: Stein in die Spalte fallen lassen, dann Reihe und volles Brett
     prüfen. Das Brett wird geändert. */
  function setzen(brett, spalte, farbe) {
    if (!zugMoeglich(brett, spalte)) return { ok: false, fehler: "spalte-voll" };
    var r = fallZeile(brett, spalte);
    brett[index(r, spalte)] = farbe;
    return { ok: true, zeile: r, gewinn: sieger(brett, r, spalte, farbe), voll: voll(brett) };
  }

  var A = {
    fallZeile: fallZeile,
    anzahl: anzahl,
    sieger: sieger,
    zugMoeglich: zugMoeglich,
    voll: voll,
    setzen: setzen
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.VierRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
