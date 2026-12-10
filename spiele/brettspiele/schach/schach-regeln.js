/* ===========================================================================
   SCHACH – Regelwerk (unabhängig von Anzeige, Netz und KI)

   Stellung: { board, turn, castling, ep, fullmove } mit
   board[r][c] = { color:"w"|"b", type:"K"|"Q"|"R"|"B"|"N"|"P" } oder null,
   r = 0 ist die achte Reihe, c = 0 die a-Linie.
   Zug: { from:{r,c}, to:{r,c}, promotion?, double?, enPassant?, castle? }.

   Der Server (schach.go) ist der Schiedsrichter; die Seite nutzt dieselben
   Regeln für Anzeige, Bot und den lokalen Zweierspiel-Modus.
   =========================================================================== */
(function (root) {
  "use strict";

  var SPRINGER = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];

  function drin(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function gegner(color) {
    return color === "w" ? "b" : "w";
  }

  function start() {
    var board = [];
    for (var r = 0; r < 8; r++) {
      board.push([null, null, null, null, null, null, null, null]);
    }
    var back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
    for (var c = 0; c < 8; c++) {
      board[0][c] = { color: "b", type: back[c] };
      board[1][c] = { color: "b", type: "P" };
      board[6][c] = { color: "w", type: "P" };
      board[7][c] = { color: "w", type: back[c] };
    }
    return {
      board: board,
      turn: "w",
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      ep: null,
      fullmove: 1
    };
  }

  function clone(s) {
    return {
      board: s.board.map(function (row) {
        return row.map(function (p) { return p ? { color: p.color, type: p.type } : null; });
      }),
      turn: s.turn,
      castling: { wK: s.castling.wK, wQ: s.castling.wQ, bK: s.castling.bK, bQ: s.castling.bQ },
      ep: s.ep ? { r: s.ep.r, c: s.ep.c } : null,
      fullmove: s.fullmove
    };
  }

  function koenig(s, color) {
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (p && p.color === color && p.type === "K") return { r: r, c: c };
    }
    return null;
  }

  /* Steht das Feld (r,c) unter Angriff von byColor? */
  function angegriffen(s, r, c, byColor) {
    var b = s.board;
    var pawnRow = r + (byColor === "w" ? 1 : -1);
    for (var dc = -1; dc <= 1; dc += 2) {
      var pc = c + dc;
      if (drin(pawnRow, pc)) {
        var bauer = b[pawnRow][pc];
        if (bauer && bauer.color === byColor && bauer.type === "P") return true;
      }
    }

    for (var i = 0; i < SPRINGER.length; i++) {
      var nr = r + SPRINGER[i][0], nc = c + SPRINGER[i][1];
      if (drin(nr, nc)) {
        var p = b[nr][nc];
        if (p && p.color === byColor && p.type === "N") return true;
      }
    }

    for (var dr = -1; dr <= 1; dr++) for (var dk = -1; dk <= 1; dk++) {
      if (!dr && !dk) continue;
      var kr = r + dr, kc = c + dk;
      if (drin(kr, kc)) {
        var k = b[kr][kc];
        if (k && k.color === byColor && k.type === "K") return true;
      }
    }

    var richtungen = [
      [-1, -1], [-1, 1], [1, -1], [1, 1],
      [-1, 0], [1, 0], [0, -1], [0, 1]
    ];
    for (var d = 0; d < richtungen.length; d++) {
      var sr = richtungen[d][0], sc = richtungen[d][1];
      var zr = r + sr, zc = c + sc, step = 1;
      while (drin(zr, zc)) {
        var t = b[zr][zc];
        if (t) {
          if (t.color === byColor) {
            if (t.type === "Q" ||
              (d < 4 && t.type === "B") ||
              (d >= 4 && t.type === "R") ||
              (step === 1 && t.type === "K")) return true;
          }
          break;
        }
        zr += sr; zc += sc; step++;
      }
    }
    return false;
  }

  function imSchach(s, color) {
    var k = koenig(s, color);
    return k ? angegriffen(s, k.r, k.c, gegner(color)) : false;
  }

  /* Alle Züge der Figur ohne Prüfung des eigenen Königs. */
  function kandidaten(s, r, c) {
    var p = s.board[r][c];
    if (!p) return [];
    var moves = [];
    var color = p.color;
    var enemy = gegner(color);
    var b = s.board;

    function add(nr, nc, extra) {
      if (!drin(nr, nc)) return;
      var target = b[nr][nc];
      if (target && (target.color === color || target.type === "K")) return;
      var m = { from: { r: r, c: c }, to: { r: nr, c: nc } };
      if (extra) for (var k in extra) m[k] = extra[k];
      moves.push(m);
    }

    if (p.type === "P") {
      var dir = color === "w" ? -1 : 1;
      var startRow = color === "w" ? 6 : 1;
      var promotionRow = color === "w" ? 0 : 7;

      if (drin(r + dir, c) && !b[r + dir][c]) {
        add(r + dir, c, { promotion: r + dir === promotionRow });
        if (r === startRow && !b[r + 2 * dir][c]) {
          add(r + 2 * dir, c, { double: true });
        }
      }

      for (var dc = -1; dc <= 1; dc += 2) {
        var nr2 = r + dir, nc2 = c + dc;
        if (!drin(nr2, nc2)) continue;
        var ziel = b[nr2][nc2];
        if (ziel && ziel.color === enemy && ziel.type !== "K") {
          add(nr2, nc2, { promotion: nr2 === promotionRow });
        } else if (s.ep && s.ep.r === nr2 && s.ep.c === nc2) {
          moves.push({ from: { r: r, c: c }, to: { r: nr2, c: nc2 }, enPassant: true });
        }
      }
    }

    if (p.type === "N") {
      for (var n = 0; n < SPRINGER.length; n++) add(r + SPRINGER[n][0], c + SPRINGER[n][1]);
    }

    if (p.type === "B" || p.type === "R" || p.type === "Q") {
      var dirs = [];
      if (p.type !== "R") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (p.type !== "B") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);

      for (var q = 0; q < dirs.length; q++) {
        var lr = r + dirs[q][0], lc = c + dirs[q][1];
        while (drin(lr, lc)) {
          var feld = b[lr][lc];
          if (!feld) {
            moves.push({ from: { r: r, c: c }, to: { r: lr, c: lc } });
          } else {
            if (feld.color === enemy && feld.type !== "K") {
              moves.push({ from: { r: r, c: c }, to: { r: lr, c: lc } });
            }
            break;
          }
          lr += dirs[q][0]; lc += dirs[q][1];
        }
      }
    }

    if (p.type === "K") {
      for (var ddr = -1; ddr <= 1; ddr++) for (var ddc = -1; ddc <= 1; ddc++) {
        if (ddr || ddc) add(r + ddr, c + ddc);
      }

      var home = color === "w" ? 7 : 0;
      var rights = s.castling;

      if (r === home && c === 4 && !imSchach(s, color)) {
        if (rights[color + "K"] &&
          b[home][5] === null && b[home][6] === null &&
          b[home][7] && b[home][7].type === "R" && b[home][7].color === color &&
          !angegriffen(s, home, 5, enemy) && !angegriffen(s, home, 6, enemy)) {
          moves.push({ from: { r: r, c: c }, to: { r: home, c: 6 }, castle: "K" });
        }
        if (rights[color + "Q"] &&
          b[home][1] === null && b[home][2] === null && b[home][3] === null &&
          b[home][0] && b[home][0].type === "R" && b[home][0].color === color &&
          !angegriffen(s, home, 3, enemy) && !angegriffen(s, home, 2, enemy)) {
          moves.push({ from: { r: r, c: c }, to: { r: home, c: 2 }, castle: "Q" });
        }
      }
    }

    return moves;
  }

  function ziehen(s, move, promotionChoice) {
    var wahl = promotionChoice || "Q";
    var n = clone(s);
    var from = move.from, to = move.to;
    var piece = n.board[from.r][from.c];
    var target = n.board[to.r][to.c];

    n.board[from.r][from.c] = null;
    if (move.enPassant) n.board[from.r][to.c] = null;

    n.board[to.r][to.c] = { color: piece.color, type: move.promotion ? wahl : piece.type };

    if (move.castle) {
      var row = from.r;
      if (move.castle === "K") {
        n.board[row][5] = n.board[row][7];
        n.board[row][7] = null;
      } else {
        n.board[row][3] = n.board[row][0];
        n.board[row][0] = null;
      }
    }

    if (piece.type === "K") {
      n.castling[piece.color + "K"] = false;
      n.castling[piece.color + "Q"] = false;
    }
    if (piece.type === "R") {
      if (from.r === 7 && from.c === 0) n.castling.wQ = false;
      if (from.r === 7 && from.c === 7) n.castling.wK = false;
      if (from.r === 0 && from.c === 0) n.castling.bQ = false;
      if (from.r === 0 && from.c === 7) n.castling.bK = false;
    }
    if (target && target.type === "R") {
      if (to.r === 7 && to.c === 0) n.castling.wQ = false;
      if (to.r === 7 && to.c === 7) n.castling.wK = false;
      if (to.r === 0 && to.c === 0) n.castling.bQ = false;
      if (to.r === 0 && to.c === 7) n.castling.bK = false;
    }

    n.ep = null;
    if (piece.type === "P" && Math.abs(to.r - from.r) === 2) {
      n.ep = { r: (from.r + to.r) / 2, c: from.c };
    }

    if (piece.color === "b") n.fullmove++;
    n.turn = gegner(piece.color);
    return n;
  }

  /* Züge der Figur, die den eigenen König nicht im Schach lassen. */
  function zuegeVon(s, r, c) {
    var p = s.board[r][c];
    if (!p) return [];
    return kandidaten(s, r, c).filter(function (move) {
      return !imSchach(ziehen(s, move), p.color);
    });
  }

  function alleZuege(s, color) {
    var farbe = color || s.turn;
    var out = [];
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var p = s.board[r][c];
      if (p && p.color === farbe) out.push.apply(out, zuegeVon(s, r, c));
    }
    return out;
  }

  function feldName(pos) {
    return "abcdefgh"[pos.c] + (8 - pos.r);
  }

  var A = {
    start: start,
    clone: clone,
    drin: drin,
    gegner: gegner,
    koenig: koenig,
    angegriffen: angegriffen,
    imSchach: imSchach,
    kandidaten: kandidaten,
    ziehen: ziehen,
    zuegeVon: zuegeVon,
    alleZuege: alleZuege,
    feldName: feldName
  };

  if (typeof module !== "undefined" && module.exports) module.exports = A;
  root.SchachRegeln = A;
})(typeof window !== "undefined" ? window : globalThis);
