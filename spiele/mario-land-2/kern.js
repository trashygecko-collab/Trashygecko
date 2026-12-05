/* Super Mario Land 2 – Spiellogik ohne DOM.
   Grundlage: Phase-7-Engine (unveränderte Physik) + belegte Kollisionen aus
   Phase 8 ($1E3E-Gatter, Röhrenfahrt $10EF) und Phase 9 ($1E7F/$1E90,
   Freistoß $144E, $A218).
   Wird im Browser von spiel.js und in Node von pruefung.js benutzt. */
(function (root) {
  'use strict';

  const W = 256, H = 48;          // Level: 256x48 Blöcke à 16 px

  /* Art-Zuordnung aus Phase 6 (bilder/arten/levelNN.png + PHASE6.md §4):
     15 und 21 zeigen dasselbe Herz (Sprite $1D) = Extraleben, 20 ist der Stern
     (Sprite $1C). Alles andere läuft, schwebt oder fällt und schadet Mario. */
  const ITEM_ART = { 15: 'herz', 21: 'herz', 20: 'stern' };
  const HINDERNIS_ART = { 12: 1, 23: 1 };   // Pflanze (stationär), Stachelblock

  const K = {};
  let daten = null, raster = null, physik = null, modus = 0;
  let mario = null, objekte = [], cam = { x: 80, y: 448 };
  let muenzen = 0, leben = 3, zeit = 400, zeitZaehler = 0, sieg = null;
  let frame = 0, sprungGedrueckt = false;
  let a218 = 0;                   // $A218: gegen Wand gedrückt
  let a221 = 0;                   // $A221: 0 keine Röhre, 1 Mündung, 16 Fahrt abwärts
  let a28a = 0;                   // $A28A: Steigungsrichtung (-1/0/+1)
  let rohrScroll = 0;             // Restbilder der Bildschirm-Rollphase
  let rohrScrollI = 0;
  let rohrGescrollt = false;
  let seiteWarte = 0;
  let fallAktiv = false;
  let rohrAusfahrt = false;      // Ausfahrt aus der Röhre (eigener Abstieg)         // laufender Fall (Index 24 -> 0)
  /* Trainer-Optionen, standardmaessig aus. unendlichLeben: kein Leben abziehen,
     unverwundbar: Gegnerkontakt schadet nicht (Gruben weiterhin toedlich),
     unendlichZeit: der Zeitzaehler bleibt stehen. */
  let optionen = { unendlichLeben: false, unverwundbar: false, unendlichZeit: false };
  let letzteMeldung = [];
  let unverwundbar = 0;           // Stern: Bilder, in denen Gegner nicht schaden

  /* Gemessene Laufgeschwindigkeit je Art (Phase 16, PyBoy L01/L11/L15/L12/L25):
     Art 1 und 9 legen 1 px je 4 Bilder zurueck (0,25), Art 78 und 105 1 px je
     Bild (1,0); die uebrigen Laeufer 0,5 px je Bild. Alle gemessenen Laeufer
     starten nach links (Art 1, 5, 6, 9, 31, 61, 78 - Richtung je Bild geprueft). */
  const OBJEKT_TEMPO = { 1: 0.25, 9: 0.25, 78: 1, 105: 1 };
  const OBJEKT_TEMPO_STD = 0.5;
  const OBJEKT_SPAWN_VOR = 248;   // Messung L1: Objekt erscheint bei Kamera+248
  const OBJEKT_WECK = 224;        // Läufer starten kurz danach (Messung: 20-30 Bilder)

  /* ---------- Karte ---------- */
  function blockId(px, py) {
    const col = (px - 8) >> 4, row = (py - 16) >> 4;
    if (col < 0 || col >= W || row < 0 || row >= H) return 0x60;
    return raster[row * W + col];
  }
  function setBlock(col, row, id) {
    if (col >= 0 && col < W && row >= 0 && row < H) raster[row * W + col] = id;
  }
  const fest = id => id < 0x48;                       // Boden
  // Wand/Decke; Steigungen ($04/$05) sind begehbar (Phase 8: Mario laeuft
  // ueber den Streifen, dx +0,5 px/Bild, kein Blockieren)
  const wand = id => id < 0x38 && id !== 0x04 && id !== 0x05;
  const einweg = id => id >= 0x38 && id <= 0x46;

  /* ---------- Kollision nach Phase 8/9 ---------- */

  // $1E3E: Bodentest nur, wenn ((y-4) & $0F) < 5 (Phase 8, gemessen)
  function bodenTest(x, y) {
    if (((y - 4) & 0x0F) >= 5) return false;
    return fest(blockId(x + 12, y + 44)) || fest(blockId(x + 20, y + 44));
  }

  // $1E7F (kante=0, x+11) / $1E90 (kante=1, x+20), je y+20/32/40
  function wandProbe(x, y, kante) {
    const px = kante ? x + 20 : x + 11;
    for (const yy of [y + 20, y + 32, y + 40]) {
      if (wand(blockId(px, yy))) return blockId(px, yy);
    }
    return 0;
  }

  // $1E01: Kopf/Decke
  function deckenTest(x, y) {
    const i = blockId(x + 16, y + 28);
    return i === 0x7E || wand(i);
  }

  /* ---------- Laden ---------- */
  K.init = function (levelDaten, physikDaten, rasterBytes) {
    daten = levelDaten;
    physik = physikDaten;
    raster = new Uint8Array(rasterBytes);
    K._rasterStart = new Uint8Array(rasterBytes);
    modus = daten.modus | 0;
    objekte = daten.objekte.map(o => {
      const klasse = ITEM_ART[o.kind] ? 'item' : (HINDERNIS_ART[o.kind] ? 'hindernis' : 'gegner');
      const laeuft = klasse === 'gegner' && String(o.muster || '').indexOf('Läufer') >= 0;
      return {
        ...o, x0: o.x, y0: o.y,
        vx: laeuft ? -(OBJEKT_TEMPO[o.kind] || OBJEKT_TEMPO_STD) : 0,
        kante: 0,                       // Sperre nach einer Kantenumkehr (Bilder)
        /* Im Original sind nur Objekte im Speicher, die der Bildschirm
           erreicht: Spawn bei Kamera+248, Entfernen links der Kamera
           (Messung L1: Einsprünge bei Kamera+248, Abgänge bei Kamera-16). */
        aktiv: false,
        /* Läufer stehen nach dem Erscheinen noch still und laufen erst am
           Bildrand los (Messung L1: 20-30 Bilder Verzögerung bei ~1,1 px/Bild
           Kameratempo = rund 24 px vor Kamera+224). */
        weckt: false,
        tot: false, box: boxAusTeile(o.teile), klasse,
        art: ITEM_ART[o.kind] || null, richtung: 1,
      };
    });
    neustart(true);
    return K.state();
  };

  function boxAusTeile(teile) {
    let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
    for (const [dy, dx] of teile) {
      const sy = dy > 127 ? dy - 256 : dy, sx = dx > 127 ? dx - 256 : dx;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy);
      x1 = Math.max(x1, sx + 8); y1 = Math.max(y1, sy + 8);
    }
    if (x1 < 0) return { x: 0, y: 0, w: 16, h: 16 };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  function neustart(alles) {
    mario = {
      x: daten.start[0], y: daten.start[1],
      vx: 0, vy: 0, vIdx: 0, boden: false, blick: 1, lauf: 0, tot: 0,
      reihen: [0x40, 0x50, 0x60],
    };
    cam.x = Math.max(80, Math.min(daten.start[0], 4096 - 80));
    cam.y = Math.max(72, Math.min(daten.start[1] - 20, 768 - 64));
    sieg = null; a221 = 0; a218 = 0; unverwundbar = 0;
    if (alles) {
      muenzen = 0; leben = 3; zeit = daten.zeit; frame = 0;
      for (const o of objekte) { o.x = o.x0; o.y = o.y0; o.tot = false; }
      raster = new Uint8Array(K._rasterStart || raster);
    } else {
      raster = new Uint8Array(K._rasterStart || raster);
    }
    zeitZaehler = 0;
  }

  /* ---------- Objektproben (Phase 16) ---------- */
  const festOderEinweg = id => fest(id) || einweg(id);
  function objektFussY(o) { return o.y + o.box.y + o.box.h; }
  /* Steht das Objekt auf festem Grund? Zwei Punkte an den Fußecken. */
  function objektBoden(o) {
    const fy = objektFussY(o) + 2;
    const x0 = o.x + o.box.x + 3, x1 = o.x + o.box.x + o.box.w - 3;
    return festOderEinweg(blockId(x0, fy)) || festOderEinweg(blockId(x1, fy));
  }
  /* Ist vor dem Objekt eine Wand? Zwei Punkte in halber Hoehe. */
  function objektWand(o, vx) {
    const px = vx > 0 ? o.x + o.box.x + o.box.w + 1 : o.x + o.box.x - 1;
    const py = o.y + o.box.y + 4;
    return wand(blockId(px, py)) || wand(blockId(px, py + 8));
  }
  /* Bodenprobe: liegt 6 px vor dem Objekt noch Grund? */
  function objektBodenVorn(o) {
    /* direkt vor dem vorderen Fuß: flippt einmal an der Kante, danach steht
       der Fuß wieder auf Grund (kein Dauerpendeln) */
    const fy = objektFussY(o) + 2;
    const px = o.vx > 0 ? o.x + o.box.x + o.box.w + 1 : o.x + o.box.x - 1;
    return festOderEinweg(blockId(px, fy));
  }

  /* ---------- Physik ---------- */
  function marioReihen() {
    const laufframes = [[0x40, 0x54, 0x64], [0x40, 0x56, 0x66]];
    if (!mario.boden) return [0x40, 0x54, 0x64];
    if (Math.abs(mario.vx) < 0.05) return [0x40, 0x50, 0x60];
    return laufframes[Math.floor(mario.lauf / 8) % 2];
  }

  K.schritt = function (tasten) {
    tasten = tasten || {};
    frame++;
    letzteMeldung = [];
    if (mario.tot > 0) {
      mario.tot--;
      if (mario.tot === 0) {
        if (leben <= 0) { leben = 3; neustart(true); } else neustart(false);
      }
      return K.state();
    }
    if (sieg) return K.state();

    /* Röhrenfahrt $10EF: 2 px/Bild, Ende wenn Kopf frei UND Boden frei */
    /* Rollphase der Röhre (Phase 11 §2): 34 Bilder, y +2/+1 im Wechsel,
       Kamera +4, keine Proben – gemessen L01 (71,28) y 514 -> 565, cam 448 -> 584 */
    if (rohrScroll > 0) {
      mario.y += (rohrScrollI % 2 === 0) ? 2 : 1;
      rohrScrollI++;
      rohrScroll--;
      cam.y += 4;
      mario.reihen = marioReihen();
      return K.state();
    }

    if (a221 === 16) {
      mario.y += 2;
      const kopf = blockId(mario.x + 16, mario.y + 28);
      const bodenA = blockId(mario.x + 12, mario.y + 44);
      const bodenB = blockId(mario.x + 20, mario.y + 44);
      const kopfFest = kopf === 0x7E || kopf < 0x38;
      const bodenFest = fest(bodenA) || fest(bodenB);   // $1E39: x+12, dann x+20
      if (!kopfFest && !bodenFest) { a221 = 0; rohrGescrollt = false; rohrAusfahrt = true; }
      else if (!rohrGescrollt && mario.y >= 514) {
        // Das Original rollt das Bild weiter, statt zu prüfen (Bildschirmgrenze).
        // Kommt die Fahrt beim nächsten Schritt ohnehin frei, wird nicht gerollt.
        const y2 = mario.y + 2;
        const k2 = blockId(mario.x + 16, y2 + 28);
        const b2a = blockId(mario.x + 12, y2 + 44), b2b = blockId(mario.x + 20, y2 + 44);
        const frei2 = !(k2 === 0x7E || k2 < 0x38) && !(fest(b2a) || fest(b2b));
        if (!frei2) { rohrScroll = 34; rohrScrollI = 0; rohrGescrollt = true; }
      }
      mario.reihen = marioReihen();
      return K.state();
    }

    /* $1139/$1163: Seitenfahrt x +/- 2, Ende wenn beide Wandproben frei */
    if (a221 === 0x30 || a221 === 0x40) {
      mario.x += a221 === 0x30 ? 2 : -2;
      // Hypothese (Phase 11 §4): bei der Seitenfahrt ist $A291 != 0, damit
      // entfaellt die obere Probe (y+20); geprueft werden y+32 und y+40.
      const wandSeite = kante => [mario.y + 32, mario.y + 40]
        .some(yy => wand(blockId(mario.x + (kante ? 20 : 11), yy)));
      if (wandSeite(1) || wandSeite(0)) {
        mario.reihen = marioReihen();
        return K.state();
      }
      a221 = 0;
      seiteWarte = 0;
      mario.reihen = marioReihen();
      return K.state();
    }

    /* $118C: Seitenrohr erkannt und Richtung gedrueckt -> Zustand $30/$40 */
    // Seitenrohr: Ausrichtung über y (8-Bit: (y & $0F) - 5 < 7 -> 5..11),
    // gemessen L08: Zustand 3 ab y=257, Fahrt erst bei y=261 (4 Bilder später)
    if ((a221 === 3 || a221 === 4) && seiteWarte > 0) {
      seiteWarte--;
      return K.state();
    }
    if (a221 === 3 && tasten.right) { a221 = 0x30; return K.state(); }
    if (a221 === 4 && tasten.left) { a221 = 0x40; return K.state(); }

    /* $1189: auf der Mündung ($A221 == 1) und Unten -> Fahrt */
    if (a221 === 1 && tasten.down && (mario.x & 0x0F) >= 5 && (mario.x & 0x0F) <= 11) {
      const b = blockId(mario.x + 12, mario.y + 44);
      if ((b & 0xFE) === 0x08) { a221 = 16; rohrScroll = 0; rohrScrollI = 0; rohrGescrollt = false; return K.state(); }
    }

    /* $1413/$144E: Freistoß – linke Kante in einer Wand -> x += 1 */
    const linksWand = wandProbe(mario.x, mario.y, 0);
    if (linksWand) {
      if ((linksWand & 0xFC) === 0x0C) a221 = 3;    // Seitenröhre (Phase 8)
      mario.x += 1;
      a218 = 255;
    } else {
      a218 = 0;
    }

    // waagerecht (Phase 7, unverändert)
    const tempo = tasten.run ? physik.rennen : physik.gehen;
    let ziel = 0;
    if (tasten.left) ziel -= tempo;
    if (tasten.right) ziel += tempo;
    if (ziel !== 0) { mario.blick = ziel > 0 ? 1 : -1; mario.lauf++; }
    else mario.lauf = 0;
    mario.vx = mario.vx * 0.6 + ziel * 0.4;
    if (Math.abs(mario.vx) < 0.05) mario.vx = 0;

    // Sprung
    if (tasten.jump && mario.boden && !sprungGedrueckt) {
      mario.vIdx = physik.springen;
      mario.boden = false;
      fallAktiv = false;
    }
    sprungGedrueckt = tasten.jump;

    /* senkrecht: V-Index-System $18B2.
       Phase 11 gemessen: im Fall zaehlt $A201 von 24 auf 0 herunter, und
       dy = v[$A201] (0,0,1,0,0,1,2,2,2,3,2,2,3,3 ... dann 3). Vorher stand hier
       konstant v[0] = 3, deshalb fiel der Nachbau zu schnell. */
    if (rohrAusfahrt && !mario.boden) {
      /* Ausfahrt aus der Roehre: im Original ein eigener, langsamer Abstieg
         (gemessen L08: ~1,5 px/Bild, dann ausklingend; 203 Bilder bis y=724).
         Hier weiter 3 px/Bild wie in Phase 10, damit die gemessenen Endpunkte
         (724 / 612) erhalten bleiben - siehe PHASE11.md, offener Punkt O6. */
      mario.vy = physik.v[0];
    } else if (mario.boden && mario.vIdx === 0) {
      mario.vy = 0;
      fallAktiv = false;
    } else if (!mario.boden && !fallAktiv && mario.vIdx === 0) {
      fallAktiv = true;                   // Fallbeginn: $A201 = 24
      mario.vIdx = 24;
      mario.vy = physik.v[24] || 0;
    } else if (mario.vIdx > 0) {
      mario.vIdx--;
      if (mario.vIdx === 48) mario.vIdx = 24;
      mario.vy = physik.v[mario.vIdx] || 0;
    } else {
      mario.vy = physik.v[0];             // Endgeschwindigkeit 3 px/Bild
    }

    // Wasser/Mond $1F94 (Phase 7, unverändert)
    if (modus & 8) {
      mario.vy = tasten.jump ? -1 : (mario.boden && !sprungGedrueckt ? 0 : physik.vWater[0]);
    } else if (modus & 1) {
      mario.vy = mario.boden && !tasten.jump ? 0 : -1;
    }

    // Bewegung + rechte Kante ($188B: x zurücksetzen)
    const altY = mario.y, altX = mario.x;
    mario.x += mario.vx;
    if (wandProbe(mario.x, mario.y, 1)) { mario.x = altX; mario.vx = 0; }
    mario.y += mario.vy;

    const unten = bodenTest(mario.x, mario.y);
    const einwegTreffer = (() => {
      if (mario.vy <= 0) return false;
      const row = Math.floor((mario.y + 44 - 16) / 16);
      const a = blockId(mario.x + 12, mario.y + 44);
      const b = blockId(mario.x + 20, mario.y + 44);
      const drueber = Math.floor((altY + 44 - 16) / 16) < row;
      return drueber && (einweg(a) || einweg(b));
    })();

    if (mario.vy >= 0 && (unten || einwegTreffer)) {
      const row = Math.floor((mario.y + 44 - 16) / 16);
      mario.y = row * 16 - 28;
      mario.vIdx = 0; mario.vy = 0; mario.boden = true; fallAktiv = false; rohrAusfahrt = false;
    } else {
      mario.boden = false;
    }
    if (mario.vIdx > 24 && deckenTest(mario.x, mario.y)) {
      mario.vIdx = 24; mario.vy = 0;
    }

    /* $1352 / $18A6 / $1258: Mündung oder Seitenrohr erkennen */
    const unterFuss = blockId(mario.x + 12, mario.y + 44);
    // $18A6/$1258: Seitenrohr an der mittleren Probe (y+32) erkennen
    const rechtsId = blockId(mario.x + 20, mario.y + 32);
    const linksId = blockId(mario.x + 11, mario.y + 32);
    const mitteId = blockId(mario.x + 12, mario.y + 32);
    const warSeite = a221 === 3 || a221 === 4;
    if (mario.boden && (unterFuss & 0xFE) === 0x08) a221 = 1;
    else if ((rechtsId & 0xFC) === 0x0C || ((mitteId & 0xFC) === 0x0C && mario.blick > 0)) a221 = 3;
    else if ((linksId & 0xFC) === 0x0C && (mitteId & 0xFC) !== 0x0C) a221 = 4;
    else a221 = 0;
    if (!warSeite && (a221 === 3 || a221 === 4)) seiteWarte = 4;   // gemessen L08

    /* $12D1: Steigungsdrift, 1 px an ungeraden Bildern, kein Y-Code */
    a28a = 0;
    if (mario.boden && (frame & 1)) {
      const fussA = blockId(mario.x + 12, mario.y + 44);
      const fussB = blockId(mario.x + 20, mario.y + 44);
      const steig = [fussA, fussB].find(i => (i & 0xFE) === 0x04);
      if (steig === 0x05) { mario.x -= 1; a28a = 255; }
      else if (steig === 0x04) { mario.x += 1; a28a = 1; }
    }

    pruefeBloecke();
    if (unverwundbar > 0) unverwundbar--;
    for (const o of objekte) {
      if (o.tot) continue;
      if (!o.aktiv) {
        if (o.x < cam.x + OBJEKT_SPAWN_VOR && o.x > cam.x - 24) o.aktiv = true;
        else continue;
      }
      /* Animationszeit in Bildern: die Framesaetze aus anim.js rechnen damit
         (Originalaufnahme: Slot+11 = $FFDB je Bild). */
      o.animT = (o.animT | 0) + 1;
      if (o.klasse === 'item') {
        /* Herz und Stern schweben an ihrem Platz (Phase 6: Art 15/21 Herz,
           20 Stern) – kein Lauffenster, keine Bodenprobe. */
        o.y = o.y0 + Math.sin((frame + o.kind * 7) / 26) * 2;
      } else if (String(o.muster || '').indexOf('Läufer') >= 0) {
        if (!o.weckt && o.x < cam.x + OBJEKT_WECK) o.weckt = true;
        if (o.weckt) {
        o.x += o.vx;
        o.richtung = o.vx < 0 ? -1 : 1;
        if (objektWand(o, o.vx)) {
          /* aus der Wand schieben und umdrehen (ROM $3B04-Proben); sitzt das
             Objekt in einer engen Nische, bleibt es stehen statt zu pendeln */
          if (!objektWand(o, -o.vx)) {
            o.vx = -o.vx;
            o.x += o.vx;
          }
        } else if (objektBoden(o)) {
          /* Läufer mit Bodenprobe kehren an der Kante um ($3B40). Die Sperre
             verhindert das Pendeln direkt an der Kante. */
          if (o.kante > 0) o.kante--;
          else if (String(o.muster || '').indexOf('Bodenprobe') >= 0 && !objektBodenVorn(o)) {
            o.vx = -o.vx;
            o.kante = 8;
          }
        }
        }
        /* Läufer halten ihre Höhe aus den Leveldaten (Messung L1: Art 9
           bleibt auf y=496, Art 1 auf y=448, Art 17 auf y=440 – kein Fallen). */
      } else if (String(o.muster || '').indexOf('Vertikal') >= 0) {
        /* Phase 17, Messung im Original:
           Art 17 und 19 stehen voellig still (x- und y-Spanne 0 ueber 257 bzw.
           355 Bilder), Art 58 senkt sich in 8-Bild-Schritten um 2 px bis
           24 px unter den Startpunkt und bleibt dann stehen (L12: y 400 -> 424
           in 96 Bildern, danach Ruhe). Die frueher pauschale Sinusbewegung
           bleibt nur fuer die nicht gemessenen Arten. */
        if (o.kind === 58) {
          /* Messung L6 (x = 2944): y pendelt zwischen 698 und 736, also
             +-19 px um die Levelhoehe, eine Richtung in 180 Bildern
             (0,21 px/Bild), in 2-px-Schritten. */
          const t = (o.animT | 0) % 360;
          const roh = 19 * Math.sin(2 * Math.PI * t / 360);
          o.y = o.y0 + Math.round(roh / 2) * 2;
        } else if (o.kind !== 17 && o.kind !== 19) {
          o.y += (Math.sin(frame / 30 + o.kind) > 0 ? 0.4 : -0.4);
        }
      } else if (String(o.muster || '').indexOf('Fällt') >= 0) {
        o.y += 1;
      }
      /* Aus dem Level gefallen oder links heraus: Objekt entfernen (ROM $72D7).
         Maß ist die Levelgrenze, nicht die Kamera – sonst verschwinden Gegner,
         die nur unterhalb des sichtbaren Ausschnitts stehen. */
      if (o.y > 800 || o.x < cam.x - 16) o.tot = true;
      if (mario.tot === 0 && kollision(o)) {
        if (o.klasse === 'item') {
          o.tot = true;
          if (o.art === 'herz') { leben++; letzteMeldung.push('herz'); }
          else { unverwundbar = 300; letzteMeldung.push('stern'); }
          continue;
        }
        if (optionen.unverwundbar) continue;   // Trainer: Kontakt schadet nicht
        if (unverwundbar > 0) {
          if (o.klasse !== 'hindernis') { o.tot = true; letzteMeldung.push('gegner'); }
          continue;
        }
        const marioUnten = mario.y + 30;
        if (o.klasse !== 'hindernis' && mario.vy > 0 && marioUnten < o.y + o.box.y + 8) {
          o.tot = true; letzteMeldung.push('gegner');
          mario.vIdx = 33; mario.vy = -2;
        } else {
          stirb();
        }
      }
    }

    cam.x = Math.max(80, Math.min(mario.x, 4096 - 80));
    cam.y = Math.max(72, Math.min(mario.y - 20, 768 - 64));

    zeitZaehler++;
    if (zeitZaehler >= 40) { zeitZaehler = 0; if (!optionen.unendlichZeit && zeit > 0) zeit--; }
    if (mario.y > 780) stirb();
    mario.reihen = marioReihen();
    return K.state();
  };

  function kollision(o) {
    const ax0 = mario.x + 4, ax1 = mario.x + 20;
    const ay0 = mario.y + 4, ay1 = mario.y + 26;
    const bx0 = o.x + o.box.x + 2, bx1 = o.x + o.box.x + o.box.w - 2;
    const by0 = o.y + o.box.y + 2, by1 = o.y + o.box.y + o.box.h - 2;
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
  }

  function stirb() {
    if (mario.tot > 0) return;
    if (!optionen.unendlichLeben) leben--;      // Trainer: Leben bleibt
    mario.tot = 40;
    letzteMeldung.push('tot');
  }

  function pruefeBloecke() {
    const x0 = Math.floor((mario.x + 8 - 8) / 16), x1 = Math.floor((mario.x + 20 - 8) / 16);
    /* bis zu den Füßen prüfen (y+44, wie bodenTest) – sonst wird der Zielblock
       $4A/$4B am Boden nie berührt und ein Level ist nicht abschließbar. */
    const y0 = Math.floor((mario.y + 4 - 16) / 16), y1 = Math.floor((mario.y + 44 - 16) / 16);
    for (let r = Math.max(0, y0); r <= Math.min(H - 1, y1); r++) {
      for (let c = Math.max(0, x0); c <= Math.min(W - 1, x1); c++) {
        const id = raster[r * W + c];
        if (id === 0x48 || id === 0x49) {
          setBlock(c, r, 0x60); muenzen++; letzteMeldung.push('muenze');
        } else if (id === 0x4A || id === 0x4B) {
          sieg = id === 0x4A ? 'normal' : 'geheim';
          letzteMeldung.push('ziel');
        }
      }
    }
  }

  /* ---------- Zustand für Anzeige und Prüfung ---------- */
  K.state = function () {
    return {
      frame, x: mario.x, y: mario.y, vx: mario.vx, vy: mario.vy,
      vIdx: mario.vIdx, boden: mario.boden, blick: mario.blick,
      reihen: mario.reihen.slice(), tot: mario.tot, sieg,
      modus, a218, a221, a28a, muenzen, leben, zeit, optionen: { ...optionen },
      unverwundbar,
      cam: { x: cam.x, y: cam.y }, level: daten ? daten.level : 0,
      objekte: objekte.map(o => ({
        x: o.x, y: o.y, tot: o.tot, aktiv: o.aktiv, teile: o.teile, kind: o.kind,
        klasse: o.klasse, art: o.art, richtung: o.richtung,
        animT: o.animT | 0,
      })),
      meldungen: letzteMeldung.slice(),
      ziel: daten ? daten.ziele : [],
    };
  };

  K.setze = function (x, y) {
    mario.x = x; mario.y = y; mario.vx = 0; mario.vy = 0; mario.vIdx = 0;
    mario.boden = false; a221 = 0; a218 = 0; a28a = 0; fallAktiv = false; rohrAusfahrt = false;
    rohrScroll = 0; rohrScrollI = 0; rohrGescrollt = false; seiteWarte = 0;
    cam.x = Math.max(80, Math.min(x, 4096 - 80));
    cam.y = Math.max(72, Math.min(y - 20, 768 - 64));
    return K.state();
  };

  K.ohneObjekte = function () { objekte = []; };   // nur fuer Pruefungen
  K.setOptionen = function (o) { optionen = Object.assign({}, optionen, o || {}); };
  K.optionen = function () { return { ...optionen }; };
  K.blockId = (x, y) => blockId(x, y);
  K.wandProbe = (x, y, kante) => wandProbe(x, y, kante);
  K.bodenTest = (x, y) => bodenTest(x, y);
  K.setStartRaster = bytes => { K._rasterStart = new Uint8Array(bytes); };

  root.TGKern = K;
})(typeof globalThis !== 'undefined' ? globalThis : this);
