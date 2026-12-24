/*
 * GECKO WARS - Online-Partie über den Connector
 *
 * Nur aktiv mit ?modus=online&room=…&id=…&name=… (so öffnet der Connector die
 * Seite). Der Host rechnet die Partie und schickt seinen Stand; der Gast
 * schickt nur seine Züge und zeichnet den Stand des Hosts. Der Server führt
 * den Tisch (/api/geckowars) und kennt keine Spielregeln.
 *
 * Ohne modus=online passiert hier nichts: Das Spiel bleibt eigenständig.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var PARAMS = new URLSearchParams(window.location.search || '');
  if (PARAMS.get('modus') !== 'online') return;

  var RAUM = (PARAMS.get('room') || '').trim();
  var KENNUNG = (PARAMS.get('id') || '').trim();
  var NAME = (PARAMS.get('name') || '').trim() || 'Gast';
  var API = '/api/geckowars';
  var TAKT = 120;

  var du = '';
  var spiel = null;
  var erstellt = false;
  var spielGesehen = false;
  var beendetGemeldet = false;
  var gestartet = false;
  var hostStartLaeuft = false;
  var letzterStand = -1;
  var letzterInput = 0;
  var laeuft = false;
  var fehler = '';
  var overlay = null;
  var overlayText = null;
  var overlayKnopf = null;
  var hostSpiel = null;
  var gastSpiel = null;
  var intern = false;
  var sendeEingabe = null;

  function stilWert() {
    var s = document.documentElement.getAttribute('data-stil');
    return s === 'maedchen' || s === 'buben' ? s : 'normal';
  }

  function anfrage(pfad, koerper) {
    var optionen = { method: koerper ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' } };
    if (koerper) optionen.body = JSON.stringify(koerper);
    return fetch(pfad, optionen).then(function (antwort) {
      if (!antwort.ok) {
        return antwort.text().then(function (text) {
          throw new Error((text || '').trim() || ('HTTP ' + antwort.status));
        });
      }
      return antwort.json();
    });
  }

  function hole() {
    return anfrage(API + '?room=' + encodeURIComponent(RAUM) + '&id=' + encodeURIComponent(KENNUNG));
  }

  function aktion(name, daten) {
    var rumpf = { id: KENNUNG, stil: stilWert() };
    if (daten) Object.keys(daten).forEach(function (k) { rumpf[k] = daten[k]; });
    return anfrage(API + '?room=' + encodeURIComponent(RAUM) + '&action=' + encodeURIComponent(name), rumpf);
  }

  /* ------------------------------------------------------------- Anzeige */
  function baueOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.id = 'gwOnline';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-live', 'polite');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(4,16,12,.82);backdrop-filter:blur(3px);font-family:inherit;color:#f7e8bd;text-align:center;padding:24px;';
    var kasten = document.createElement('div');
    kasten.style.cssText = 'max-width:420px;width:100%;background:#0d2a22;border:1px solid #2f6b57;border-radius:18px;' +
      'padding:26px 22px;box-shadow:0 18px 50px rgba(0,0,0,.45);';
    var titel = document.createElement('div');
    titel.textContent = 'GECKO WARS · ONLINE';
    titel.style.cssText = 'font-size:13px;letter-spacing:.18em;color:#8fd0a8;margin-bottom:10px;';
    overlayText = document.createElement('p');
    overlayText.style.cssText = 'margin:0 0 18px;font-size:16px;line-height:1.45;';
    overlayKnopf = document.createElement('button');
    overlayKnopf.type = 'button';
    overlayKnopf.style.cssText = 'display:none;width:100%;padding:14px 18px;border:0;border-radius:12px;cursor:pointer;' +
      'font:inherit;font-weight:700;font-size:16px;color:#08211b;background:linear-gradient(#ffe9a8,#e8cd8e);';
    kasten.appendChild(titel);
    kasten.appendChild(overlayText);
    kasten.appendChild(overlayKnopf);
    overlay.appendChild(kasten);
    document.body.appendChild(overlay);
  }

  function zeige(text, knopfText, knopfAktion) {
    baueOverlay();
    overlay.hidden = false;
    overlayText.textContent = text;
    if (knopfText && knopfAktion) {
      overlayKnopf.style.display = 'block';
      overlayKnopf.textContent = knopfText;
      overlayKnopf.onclick = knopfAktion;
    } else {
      overlayKnopf.style.display = 'none';
      overlayKnopf.onclick = null;
    }
  }

  function verstecke() {
    if (overlay) overlay.hidden = true;
  }

  /* --------------------------------------------------------------- Stand */
  function stand(g) {
    return {
      seed: g.seed,
      phase: g.gameOver ? 'ergebnis' : 'spiel',
      rev: g.revision,
      config: {
        map: g.config.map,
        arsenal: g.config.arsenal,
        stil: g.style,
        fightersPerPlayer: g.config.fightersPerPlayer,
        battle: g.config.battle
      },
      state: g.state,
      wind: g.wind,
      gameOver: !!g.gameOver,
      winner: g.winner ? g.winner.id : null,
      winText: g.winText || '',
      turn: {
        index: g.turn.index,
        round: g.turn.round,
        activeId: g.turn.activeId,
        weaponId: g.turn.weaponId,
        moveLeft: g.turn.moveLeft,
        shotFired: !!g.turn.shotFired,
        locked: !!g.turn.locked
      },
      players: g.players.map(function (p) {
        return {
          id: p.id, name: p.name, ammo: p.ammo, shots: p.shots,
          kills: p.kills, damage: p.damage, lastWeapon: p.lastWeapon
        };
      }),
      fighters: g.players.reduce(function (liste, p) {
        p.fighters.forEach(function (f) {
          liste.push({
            id: f.id, playerId: f.playerId, playerIndex: f.playerIndex,
            x: f.x, y: f.y, hp: f.hp, maxHp: f.maxHp, alive: !!f.alive,
            angle: f.angle, power: f.power, weaponId: f.weaponId
          });
        });
        return liste;
      }, []),
      projectiles: g.projectiles.map(function (p) {
        return {
          id: p.id, weaponId: p.weaponId, playerId: p.playerId, ownerId: p.ownerId,
          x: p.x, y: p.y, vx: p.vx, vy: p.vy, radius: p.radius, age: p.age,
          active: !!p.active, delay: p.delay, gravity: p.gravity,
          windFactor: p.windFactor, fuse: p.fuse, kind: p.kind, spin: p.spin
        };
      }),
      mines: g.mines.filter(function (m) { return m.alive; }).map(function (m) {
        return { x: m.x, y: m.y, radius: m.radius, ownerId: m.ownerId, playerId: m.playerId };
      }),
      hazards: g.hazards.filter(function (h) { return h.alive; }).map(function (h) {
        return {
          x: h.x, y: h.y, radius: h.radius, fuse: h.fuse, damage: h.damage,
          type: h.type, ownerId: h.ownerId, playerId: h.playerId
        };
      }),
      craters: (g.craters || []).slice()
    };
  }

  function fighter(g, id) {
    for (var i = 0; i < g.players.length; i++) {
      var f = g.players[i].fighters.find(function (x) { return x.id === id; });
      if (f) return f;
    }
    return null;
  }

  function anwenden(g, s) {
    if (!s || !g) return;
    g.wind = s.wind;
    g.state = s.state;
    g.gameOver = !!s.gameOver;
    g.winText = s.winText || '';
    g.winner = s.winner ? (g.players.find(function (p) { return p.id === s.winner; }) || null) : null;
    g.turn.index = s.turn.index;
    g.turn.round = s.turn.round;
    g.turn.activeId = s.turn.activeId;
    g.turn.weaponId = s.turn.weaponId;
    g.turn.moveLeft = s.turn.moveLeft;
    g.turn.shotFired = !!s.turn.shotFired;
    g.turn.locked = !!s.turn.locked;
    g.activePlayer = g.players[s.turn.index] || null;
    g.activeFighter = g.activePlayer
      ? (g.activePlayer.fighters.find(function (f) { return f.id === s.turn.activeId; }) || g.activePlayer.fighters[0])
      : null;
    s.players.forEach(function (sp) {
      var p = g.players.find(function (x) { return x.id === sp.id; });
      if (!p) return;
      p.ammo = sp.ammo;
      p.shots = sp.shots;
      p.kills = sp.kills;
      p.damage = sp.damage;
      p.lastWeapon = sp.lastWeapon;
    });
    s.fighters.forEach(function (sf) {
      var f = fighter(g, sf.id);
      if (!f) return;
      f.x = sf.x;
      f.y = sf.y;
      f.hp = sf.hp;
      f.alive = !!sf.alive;
      f.angle = sf.angle;
      f.power = sf.power;
      f.weaponId = sf.weaponId;
    });
    g.projectiles = s.projectiles.map(function (sp) {
      var p = new GW.Entities.Projectile(sp);
      p.age = sp.age;
      p.spin = sp.spin;
      p.active = !!sp.active;
      p.delay = sp.delay;
      return p;
    });
    g.mines = s.mines.map(function (m) {
      return { x: m.x, y: m.y, radius: m.radius, ownerId: m.ownerId, playerId: m.playerId, alive: true };
    });
    g.hazards = s.hazards.map(function (h) {
      return {
        x: h.x, y: h.y, radius: h.radius, fuse: h.fuse, damage: h.damage,
        type: h.type, ownerId: h.ownerId, playerId: h.playerId, alive: true
      };
    });
    var krater = s.craters || [];
    while ((g.craters || []).length < krater.length) {
      var k = krater[g.craters.length];
      g.terrain.carve(k[0], k[1], k[2], g.style);
      g.craters.push(k);
    }
    g.revision = s.rev;
    if (typeof g.emitSync === 'function') g.emitSync();
  }

  /* ------------------------------------------------------------- Eingaben */
  function meinZug(g) {
    return !!g && !g.gameOver && g.turn.index === (du === 'host' ? 0 : 1);
  }

  function sperreHost(g) {
    ['setAim', 'fire', 'selectWeapon', 'setMoveTarget', 'setGrenadeFuse', 'selectFighter'].forEach(function (name) {
      var original = g[name].bind(g);
      g[name] = function () {
        if (!intern && g.turn.index !== 0) return { ok: false, reason: 'Der Gast ist am Zug.' };
        return original.apply(null, arguments);
      };
    });
  }

  function gastEingabe(g) {
    var senden = function (name, daten) {
      if (sendeEingabe) sendeEingabe(name, daten);
    };
    var zielen = g.setAim.bind(g);
    g.setAim = function (winkel, kraft) {
      if (!meinZug(g)) return false;
      var r = zielen(winkel, kraft);
      senden('zielen', { angle: winkel, power: kraft });
      return r;
    };
    var waffe = g.selectWeapon.bind(g);
    g.selectWeapon = function (id) {
      if (!meinZug(g)) return false;
      var r = waffe(id);
      if (r) senden('waffe', { weaponId: id });
      return r;
    };
    var bewegen = g.setMoveTarget.bind(g);
    g.setMoveTarget = function (x) {
      if (!meinZug(g)) return false;
      var r = bewegen(x);
      if (r) senden('bewegen', { x: x });
      return r;
    };
    var zuenden = g.setGrenadeFuse.bind(g);
    g.setGrenadeFuse = function (s) {
      if (!meinZug(g)) return false;
      var r = zuenden(s);
      senden('zuenden', { seconds: s });
      return r;
    };
    var waehlen = g.selectFighter.bind(g);
    g.selectFighter = function (id) {
      if (!meinZug(g)) return false;
      var r = waehlen(id);
      if (r && r.ok) senden('waehlen', { fighterId: id });
      return r;
    };
    g.fire = function () {
      if (!meinZug(g)) return { ok: false, reason: 'Nicht dein Zug.' };
      senden('feuer', {});
      return { ok: true };
    };
    // Der Gast zeichnet nur: Geschosse werden zwischen zwei Ständen
    // weiterbewegt, alles andere kommt vom Host.
    g.update = function (dt) {
      this.time += dt;
      for (var i = 0; i < this.projectiles.length; i++) {
        var p = this.projectiles[i];
        if (!p.active) {
          p.delay -= dt;
          if (p.delay <= 0) p.active = true;
          continue;
        }
        p.age += dt;
        p.vy += p.gravity * dt;
        p.vx += this.wind * 0.9 * p.windFactor * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.spin += dt * 8;
        if (p.trail) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 14) p.trail.shift();
        }
      }
      if (typeof this.updateVisuals === 'function') this.updateVisuals(dt);
    };
  }

  function eingabeAnwenden(g, e) {
    if (!e || !e.aktion || g.turn.index !== 1) return;
    var d = e.daten || {};
    intern = true;
    try {
      switch (e.aktion) {
        case 'zielen': g.setAim(Number(d.angle), Number(d.power)); break;
        case 'feuer': g.fire(); break;
        case 'bewegen': g.setMoveTarget(Number(d.x)); break;
        case 'waffe': g.selectWeapon(String(d.weaponId)); break;
        case 'zuenden': g.setGrenadeFuse(Number(d.seconds)); break;
        case 'waehlen': g.selectFighter(String(d.fighterId)); break;
        default: break;
      }
    } finally {
      intern = false;
    }
  }

  /* --------------------------------------------------------------- Ablauf */
  function serverKonfig(config, quelle) {
    if (!quelle) return config;
    if (GW.MAP_IDS && GW.MAP_IDS.indexOf(String(quelle.map)) !== -1) config.map = quelle.map;
    if (GW.ARSENAL_IDS && GW.ARSENAL_IDS.indexOf(String(quelle.arsenal)) !== -1) config.arsenal = quelle.arsenal;
    if (quelle.stil === 'normal' || quelle.stil === 'maedchen' || quelle.stil === 'buben') config.stil = quelle.stil;
    var fpp = Number(quelle.fightersPerPlayer);
    if (isFinite(fpp) && fpp >= 1 && fpp <= 4) config.fightersPerPlayer = Math.floor(fpp);
    if (quelle.battle === 'team' || quelle.battle === 'ffa') config.battle = quelle.battle;
    return config;
  }

  function konfiguration(seed, hostName, gastName) {
    return {
      playerCount: 2,
      fightersPerPlayer: 1,
      mode: 'local',
      battle: 'ffa',
      difficulty: 'normal',
      map: 'zufall',
      arsenal: 'standard',
      stil: stilWert(),
      grenadeFuse: 2.7,
      seed: seed,
      players: [
        { id: 'host', name: hostName || 'Host', isBot: false, colorIndex: 0 },
        { id: 'guest', name: gastName || 'Gast', isBot: false, colorIndex: 1 }
      ]
    };
  }

  function hostStarten() {
    var seed = spiel && spiel.seed ? spiel.seed >>> 0 : ((Math.floor(Math.random() * 0x7FFFFFFE) + 1) >>> 0);
    var config = konfiguration(seed, spiel.hostName, spiel.guestName);
    serverKonfig(config, spiel && spiel.config);
    hostStartLaeuft = true;
    aktion('start', { seed: seed, config: config, stil: config.stil }).then(function () {
      window.GeckoWarsLokal = 0;
      hostSpiel = GW.UI.start(config);
      if (!hostSpiel) { hostStartLaeuft = false; return; }
      sperreHost(hostSpiel);
      gestartet = true;
      verstecke();
      taktStarten();
    }).catch(function (e) { hostStartLaeuft = false; zeige('Start fehlgeschlagen: ' + e.message); });
  }

  function gastStarten(s) {
    var config = konfiguration(s.seed, s.players[0] ? s.players[0].name : 'Host', s.players[1] ? s.players[1].name : NAME);
    serverKonfig(config, s.config);
    window.GeckoWarsLokal = 1;
    gastSpiel = GW.UI.start(config);
    if (!gastSpiel) return;
    gastSpiel.craters = [];
    gastEingabe(gastSpiel);
    gestartet = true;
    verstecke();
    anwenden(gastSpiel, s);
  }

  function taktStarten() {
    if (laeuft) return;
    laeuft = true;
    setInterval(takt, TAKT);
  }

  function takt() {
    if (!RAUM || !KENNUNG) return;
    hole().then(function (antwort) {
      spiel = antwort.game;
      du = antwort.du || '';
      if (!spiel) {
        // War schon eine Partie da, wurde sie vom Connector beendet: nicht
        // neu erstellen, sondern Rahmen und Raum informieren.
        if (spielGesehen) {
          if (!beendetGemeldet) {
            beendetGemeldet = true;
            gestartet = false;
            hostSpiel = null;
            gastSpiel = null;
            zeige('Die Partie wurde beendet.');
            try {
              window.parent.postMessage({ tg: 'spiel', art: 'ende', hinweis: 'Gecko Wars beendet.' }, location.origin);
            } catch (ignore) {}
          }
          return;
        }
        if (!erstellt) {
          erstellt = true;
          aktion('create').catch(function () { erstellt = false; });
        }
        zeige('Tisch wird geöffnet …');
        return;
      }
      spielGesehen = true;
      if (!du) {
        aktion('join').catch(function (e) {
          zeige('Beitritt nicht möglich: ' + e.message);
        });
        return;
      }
      if (du === 'host') hostTakt();
      else gastTakt();
    }).catch(function (e) {
      fehler = e.message;
      if (!gestartet) zeige('Verbindung zum Tisch fehlgeschlagen: ' + fehler);
    });
  }

  function hostTakt() {
    if (!gestartet) {
      if (spiel.status === 'invited') {
        if (!spiel.guestId) {
          zeige('Raum ' + RAUM + ' · warte auf den zweiten Spieler …');
        } else {
          zeige('Raum ' + RAUM + ' · ' + spiel.guestName + ' ist da.', 'Partie starten', hostStarten);
        }
        return;
      }
      if (spiel.status === 'spiel' && !spiel.snapshot) {
        if (!hostStartLaeuft) hostStarten();
        return;
      }
      if ((spiel.status === 'spiel' || spiel.status === 'ergebnis') && spiel.snapshot) {
        // Nach einem Neuladen oder „Zum Spiel“: gemeldeten Stand übernehmen,
        // statt neu zu starten, und die letzte Gast-Eingabe nicht wiederholen.
        var s = spiel.snapshot;
        var config = konfiguration(s.seed, spiel.hostName, spiel.guestName);
        serverKonfig(config, s.config);
        hostSpiel = GW.UI.start(config);
        if (!hostSpiel) return;
        anwenden(hostSpiel, s);
        letzterInput = spiel.input && spiel.input.seq ? spiel.input.seq : 0;
        sperreHost(hostSpiel);
        gestartet = true;
        verstecke();
        if (spiel.status === 'spiel') taktStarten();
      }
      return;
    }
    if (spiel.status === 'spiel' && hostSpiel) {
      if (spiel.input && spiel.input.seq > letzterInput) {
        letzterInput = spiel.input.seq;
        eingabeAnwenden(hostSpiel, spiel.input);
      }
      var s = stand(hostSpiel);
      aktion('snapshot', { stand: s }).catch(function () { /* nächster Takt */ });
    }
  }

  function gastTakt() {
    if (!spiel.snapshot) {
      zeige('Raum ' + RAUM + ' · warte auf den Start durch den Host …');
      return;
    }
    var s = spiel.snapshot;
    if (!gestartet) {
      gastStarten(s);
      letzterStand = s.rev;
      return;
    }
    if (s.rev !== letzterStand) {
      letzterStand = s.rev;
      anwenden(gastSpiel, s);
    }
  }

  function sende(name, daten) {
    aktion('input', { eingabe: { aktion: name, daten: daten } }).catch(function () { /* nächster Takt */ });
  }

  /* --------------------------------------------------------------- Start */
  if (!RAUM || !KENNUNG) {
    zeige('Online-Partie ohne Raumkennung. Bitte über den Connector starten.');
    return;
  }
  sendeEingabe = sende;
  zeige('Verbinde mit Raum ' + RAUM + ' …');
  taktStarten();

  // GW selbst ist nach der Initialisierung eingefroren; die Online-Steuerung
  // liegt deshalb in einem eigenen Namensraum.
  window.GeckoWarsOnline = {
    raum: RAUM,
    kennung: KENNUNG,
    name: NAME,
    stand: function () { return hostSpiel ? stand(hostSpiel) : null; },
    zustand: function () {
      var g = hostSpiel || gastSpiel;
      return {
        du: du, status: spiel ? spiel.status : '', gestartet: gestartet, fehler: fehler,
        zug: g ? g.turn.index : -1,
        krater: g ? (g.craters || []).length : 0,
        projektile: g ? g.projectiles.length : 0
      };
    }
  };
})();
