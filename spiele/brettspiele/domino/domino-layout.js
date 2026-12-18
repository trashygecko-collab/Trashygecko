/* Domino: Kettenlayout für die Anzeige.
   Die Kette wird aus der tatsächlichen Spielreihenfolge (kette, startIndex)
   aufgebaut: Der Eröffnungsstein liegt in der Mitte, die Steine wachsen an
   beiden offenen Enden heraus. Normale Steine sind 2×1, Doppelsteine werden
   quer (1×2) angelegt. Wird eine Bahn zu lang, biegt die Kette automatisch in
   die nächste Bahn um. Das Modul rechnet nur Geometrie, ohne DOM. */
(function (global) {
  "use strict";

  const S = 3.2;          // Abstand der Bahnen (Platz für quer liegende Doppel)
  const EPS = 0.02;       // Toleranz für Berührungskanten
  const MARKER_R = 0.56;  // Radius der Endmarke
  const MARKER_ABSTAND = 0.74;

  const DIRS = {
    0: { x: 1, y: 0 },    // Osten
    90: { x: 0, y: 1 },   // Süden (SVG-y)
    180: { x: -1, y: 0 }, // Westen
    270: { x: 0, y: -1 }  // Norden
  };

  function istDoppel(stein) { return stein[0] === stein[1]; }
  function masse(stein) { return istDoppel(stein) ? { len: 1, wid: 2 } : { len: 2, wid: 1 }; }

  function rectAus(cx, cy, angle, len, wid) {
    if (angle === 0 || angle === 180) {
      return { x0: cx - len / 2, y0: cy - wid / 2, x1: cx + len / 2, y1: cy + wid / 2 };
    }
    return { x0: cx - wid / 2, y0: cy - len / 2, x1: cx + wid / 2, y1: cy + len / 2 };
  }

  function ueberlappt(a, b) {
    return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > EPS &&
           Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > EPS;
  }

  function kollidiert(rect, tiles) {
    for (const t of tiles) if (ueberlappt(rect, t.rect)) return true;
    return false;
  }

  function inXBounds(rect, L) {
    return rect.x0 >= -L / 2 - EPS && rect.x1 <= L / 2 + EPS;
  }

  function neuesTile(index, stein, startValue, endValue, Q, angle, len, wid, L, tiles) {
    const d = DIRS[angle];
    const cx = Q.x + d.x * len / 2;
    const cy = Q.y + d.y * len / 2;
    const rect = rectAus(cx, cy, angle, len, wid);
    if (!inXBounds(rect, L) || kollidiert(rect, tiles)) return null;
    return {
      index, stein: [stein[0], stein[1]], double: len === 1,
      startValue, endValue, cx, cy, angle, len, wid, rect,
      startPoint: { x: Q.x, y: Q.y },
      endPoint: { x: Q.x + d.x * len, y: Q.y + d.y * len }
    };
  }

  function zweig(kette, startIndex, startP, startAngle, startW, step, verticalAngle, laneSign, L, tiles) {
    let P = { x: startP.x, y: startP.y };
    let angle = startAngle;
    let W_prev = startW;
    let lane = 0;
    let nextHorizontal = (startAngle + 180) % 360;

    for (let i = startIndex + step; i >= 0 && i < kette.length; i += step) {
      const stein = kette[i];
      const m = masse(stein);
      const startValue = step > 0 ? stein[0] : stein[1];
      const endValue = step > 0 ? stein[1] : stein[0];
      const horizontal = angle === 0 || angle === 180;
      let neu = null;

      if (horizontal) {
        // Erst geradeaus; passt der Stein nicht mehr in die Bahn, um die Ecke.
        neu = neuesTile(i, stein, startValue, endValue, P, angle, m.len, m.wid, L, tiles);
        if (!neu) {
          const d = DIRS[angle], d2 = DIRS[verticalAngle];
          const Q = {
            x: P.x - d.x * (m.wid / 2) + d2.x * (W_prev / 2),
            y: P.y - d.y * (m.wid / 2) + d2.y * (W_prev / 2)
          };
          neu = neuesTile(i, stein, startValue, endValue, Q, verticalAngle, m.len, m.wid, L, tiles);
          if (!neu) return false;
          angle = verticalAngle;
        }
      } else {
        // Senkrecht: so lange weiter, bis die nächste Bahn weit genug entfernt ist.
        const d = DIRS[angle], d2 = DIRS[nextHorizontal];
        const Q = {
          x: P.x - d.x * (m.wid / 2) + d2.x * (W_prev / 2),
          y: P.y - d.y * (m.wid / 2) + d2.y * (W_prev / 2)
        };
        const ziel = laneSign * S * (lane + 1);
        const weitGenug = laneSign < 0 ? Q.y <= ziel : Q.y >= ziel;
        if (weitGenug) {
          neu = neuesTile(i, stein, startValue, endValue, Q, nextHorizontal, m.len, m.wid, L, tiles);
          if (neu) {
            angle = nextHorizontal;
            lane++;
            nextHorizontal = (nextHorizontal + 180) % 360;
          }
        }
        if (!neu) {
          neu = neuesTile(i, stein, startValue, endValue, P, angle, m.len, m.wid, L, tiles);
          if (!neu) return false;
        }
      }

      tiles.push(neu);
      P = neu.endPoint;
      W_prev = m.wid;
    }
    return true;
  }

  function boundsAus(tiles, ends) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const nimm = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const t of tiles) {
      nimm(t.rect.x0, t.rect.y0);
      nimm(t.rect.x1, t.rect.y1);
    }
    if (ends) {
      for (const e of [ends.links, ends.rechts]) {
        const r = MARKER_R + 0.55;
        nimm(e.x - r, e.y - r);
        nimm(e.x + r, e.y + r);
      }
    }
    if (!isFinite(x0)) { x0 = -2; y0 = -2; x1 = 2; y1 = 2; }
    const pad = 0.55;
    return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
  }

  function endenAus(kette, startIndex, tiles) {
    const n = kette.length;
    if (!n) return null;
    const byIndex = new Map(tiles.map((t) => [t.index, t]));
    const opening = byIndex.get(startIndex);
    const linksTile = byIndex.get(0);
    const rechtsTile = byIndex.get(n - 1);
    const linksFace = startIndex === 0 ? opening.startPoint : linksTile.endPoint;
    const linksOut = startIndex === 0
      ? { x: -DIRS[opening.angle].x, y: -DIRS[opening.angle].y }
      : { x: DIRS[linksTile.angle].x, y: DIRS[linksTile.angle].y };
    const rechtsFace = startIndex === n - 1 ? opening.endPoint : rechtsTile.endPoint;
    const rechtsOut = startIndex === n - 1
      ? { x: DIRS[opening.angle].x, y: DIRS[opening.angle].y }
      : { x: DIRS[rechtsTile.angle].x, y: DIRS[rechtsTile.angle].y };
    return {
      links: {
        x: linksFace.x + linksOut.x * MARKER_ABSTAND,
        y: linksFace.y + linksOut.y * MARKER_ABSTAND,
        wert: kette[0][0], outward: linksOut, face: linksFace
      },
      rechts: {
        x: rechtsFace.x + rechtsOut.x * MARKER_ABSTAND,
        y: rechtsFace.y + rechtsOut.y * MARKER_ABSTAND,
        wert: kette[n - 1][1], outward: rechtsOut, face: rechtsFace
      }
    };
  }

  function layoutKette(kette, startIndex, optionen) {
    const opt = optionen || {};
    const L = opt.L || 16;
    const orient = opt.orient === 90 ? 90 : 0;
    if (!Array.isArray(kette) || !kette.length) {
      return { ok: true, tiles: [], ends: null, bounds: { x0: -2, y0: -2, x1: 2, y1: 2, w: 4, h: 4 }, L, orient };
    }
    let si = Number.isInteger(startIndex) ? startIndex : 0;
    if (si < 0 || si >= kette.length) si = 0;
    const tiles = [];
    const openingStein = kette[si];
    const om = masse(openingStein);
    const opening = {
      index: si, stein: [openingStein[0], openingStein[1]], double: om.len === 1,
      startValue: openingStein[0], endValue: openingStein[1],
      cx: 0, cy: 0, angle: 0, len: om.len, wid: om.wid,
      rect: rectAus(0, 0, 0, om.len, om.wid),
      startPoint: { x: -om.len / 2, y: 0 },
      endPoint: { x: om.len / 2, y: 0 }
    };
    tiles.push(opening);

    const rechtsOk = zweig(kette, si, opening.endPoint, 0, om.wid, 1, 270, -1, L, tiles);
    const linksOk = zweig(kette, si, opening.startPoint, 180, om.wid, -1, 90, 1, L, tiles);
    if (!rechtsOk || !linksOk) return { ok: false, tiles: [], ends: null, bounds: null, L, orient };

    tiles.sort((a, b) => a.index - b.index);
    let ends = endenAus(kette, si, tiles);
    let bounds = boundsAus(tiles, ends);

    if (orient === 90) {
      const rot = (p) => ({ x: -p.y, y: p.x });
      for (const t of tiles) {
        const c = rot({ x: t.cx, y: t.cy });
        t.cx = c.x; t.cy = c.y;
        t.angle = (t.angle + 90) % 360;
        t.startPoint = rot(t.startPoint);
        t.endPoint = rot(t.endPoint);
        t.rect = rectAus(t.cx, t.cy, t.angle, t.len, t.wid);
      }
      if (ends) {
        for (const seite of ["links", "rechts"]) {
          const e = ends[seite];
          const p = rot({ x: e.x, y: e.y });
          e.x = p.x; e.y = p.y;
          e.outward = rot(e.outward);
          e.face = rot(e.face);
        }
      }
      bounds = boundsAus(tiles, ends);
    }
    return { ok: true, tiles, ends, bounds, L, orient };
  }

  function waehleLayout(kette, startIndex, breite, hoehe) {
    const B = Math.max(1, Number(breite) || 800);
    const H = Math.max(1, Number(hoehe) || 500);
    if (!Array.isArray(kette) || !kette.length) {
      const vw = 8, vh = vw * H / B;
      return { ok: true, tiles: [], ends: null, bounds: null, viewBox: [-vw / 2, -vh / 2, vw, vh], scale: B / vw, L: 0, orient: 0 };
    }
    let best = null;
    for (const orient of [0, 90]) {
      for (let L = 8; L <= 24; L += 1) {
        const lay = layoutKette(kette, startIndex, { L, orient });
        if (!lay.ok) continue;
        const b = lay.bounds;
        const scale = Math.min(B / b.w, H / b.h);
        if (!best || scale > best.scale + 1e-9) {
          best = { lay, scale };
        }
      }
    }
    if (!best) {
      const lay = layoutKette(kette, startIndex, { L: 16, orient: 0 });
      if (!lay.ok) return { ok: false, tiles: [], ends: null, bounds: null, viewBox: [-4, -3, 8, 6], scale: 1, L: 16, orient: 0 };
      best = { lay, scale: Math.min(B / lay.bounds.w, H / lay.bounds.h) };
    }
    const b = best.lay.bounds;
    const viewW = B / best.scale;
    const viewH = H / best.scale;
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    return Object.assign({}, best.lay, {
      viewBox: [cx - viewW / 2, cy - viewH / 2, viewW, viewH],
      scale: best.scale
    });
  }

  const api = { S, MARKER_R, DIRS, masse, rectAus, ueberlappt, layoutKette, waehleLayout };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.DominoLayout = Object.freeze(api);
})(typeof window !== "undefined" ? window : globalThis);
