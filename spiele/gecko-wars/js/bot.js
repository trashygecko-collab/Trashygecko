/*
 * GECKO WARS - Bot-Zielsuche
 *
 * Bots wuerfeln nicht. Sie probieren begehbare Positionen, Waffen, Winkel und
 * Kraefte durch und lassen dieselbe Simulation laufen, die auch die
 * Flugbahnvorschau benutzt. Wind und Gelände sind dadurch echte Kriterien.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};
  var Bot = {};

  var SETTINGS = {
    easy: { positions: 3, angleStep: 22, powers: [35, 55, 75, 95], errorAngle: 9, errorPower: 12, targets: 1 },
    normal: { positions: 5, angleStep: 14, powers: [30, 45, 60, 75, 90, 100], errorAngle: 4, errorPower: 6, targets: 2 },
    hard: { positions: 7, angleStep: 9, powers: [25, 38, 50, 62, 74, 86, 96, 100], errorAngle: 1.4, errorPower: 2, targets: 2 }
  };

  function startupCandidates(game, fighter) {
    var terrain = game.terrain;
    var range = Math.max(0, game.turn.moveLeft || 0);
    var offsets = [0, -32, 32, -64, 64, -96, 96, -range, range];
    var seen = {};
    var positions = [];
    offsets.forEach(function (offset) {
      if (Math.abs(offset) > range) return;
      var x = GW.Util.clamp(fighter.x + offset, 24, terrain.width - 24);
      if (seen[x]) return;
      var y = terrain.surfaceY(x);
      if (y >= terrain.height - 2) return;
      if (Math.abs(y - fighter.y) > 44) return;
      // Keine Position hinter einer hohen Wand.
      var mid = terrain.surfaceY((x + fighter.x) / 2);
      if (mid < Math.min(y, fighter.y) - 18) return;
      seen[x] = true;
      positions.push({ x: x, y: y });
    });
    if (!positions.length) positions.push({ x: fighter.x, y: fighter.y });
    return positions;
  }

  function enemiesFor(game, player) {
    return game.fighters().filter(function (f) {
      return f.alive && game.isEnemy(player, game.playerOf(f.playerId));
    });
  }

  function scoreResult(result, target, game, player, weapon) {
    if (!result) return -Infinity;
    var tx = target.x;
    var ty = target.y - 18;
    var dist = Math.hypot(result.impactX - tx, result.impactY - ty);
    var score = 1000 - dist * 2.8;
    if (result.hitFighter) {
      var hitPlayer = game.playerOf(result.hitFighter.playerId);
      if (result.hitFighter.id === target.id) score += 420;
      else if (hitPlayer && game.isEnemy(player, hitPlayer)) score += 120;
      else score -= 520;
    }
    // Grosser Radius entschaedigt kleine Fehler, aber nicht riesige.
    score += Math.min(120, (weapon.radius || 40) * 0.55);
    score -= Math.min(80, (result.time || 0) * 7);
    if (result.terrainHit) score += 12;
    return score;
  }

  function evaluateAirstrike(game, fighter, player, target, weapon, position, angle) {
    var distance = Math.abs(target.x - position.x);
    // airstrikeTargetX rechnet mit 80 + power * 5.2. Die Umkehrung ist
    // wichtig, damit der Bot nicht an der tatsaechlichen Flugweite vorbeizielt.
    var power = GW.Util.clamp((distance - 80) / 5.2, 10, 100);
    var targetX = game.airstrikeTargetX(position.x, angle, power);
    var dist = Math.abs(targetX - target.x);
    return {
      score: 1000 - dist * 3 + (weapon.radius || 50) * 0.4,
      angle: angle,
      power: power,
      weaponId: weapon.id
    };
  }

  Bot.plan = function (game, player) {
    var fighter = game.activeFighter;
    if (!fighter || !fighter.alive) return null;
    var settings = SETTINGS[game.config.difficulty] || SETTINGS.normal;
    var targets = enemiesFor(game, player)
      .sort(function (a, b) {
        return (a.hp - b.hp) || (Math.abs(a.x - fighter.x) - Math.abs(b.x - fighter.x));
      })
      .slice(0, settings.targets);
    if (!targets.length) return null;

    var positions = startupCandidates(game, fighter).slice(0, settings.positions);
    var weaponIds = game.availableWeapons(player).filter(function (id) {
      return ['dynamite', 'mine'].indexOf(id) === -1;
    });
    if (!weaponIds.length) weaponIds = ['bazooka'];

    var best = null;
    positions.forEach(function (position) {
      weaponIds.forEach(function (weaponId) {
        var weapon = GW.WEAPON_BY_ID[weaponId];
        if (!weapon) return;
        targets.forEach(function (target) {
          if (weapon.kind === 'airstrike') {
            var direction = target.x >= position.x ? 45 : 135;
            var asResult = evaluateAirstrike(game, fighter, player, target, weapon, position, direction);
            if (!best || asResult.score > best.score) {
              best = {
                score: asResult.score,
                angle: asResult.angle,
                power: asResult.power,
                weaponId: asResult.weaponId,
                moveTo: position.x,
                targetId: target.id
              };
            }
            return;
          }
          for (var angle = 18; angle <= 162; angle += settings.angleStep) {
            settings.powers.forEach(function (power) {
              var result = game.simulateShot(
                position.x,
                position.y,
                angle,
                power,
                weaponId,
                player.id,
                { maxTime: 4.2, includePath: false }
              );
              var score = scoreResult(result, target, game, player, weapon);
              if (!best || score > best.score) {
                best = {
                  score: score,
                  angle: angle,
                  power: power,
                  weaponId: weaponId,
                  moveTo: position.x,
                  targetId: target.id
                };
              }
            });
          }
        });
      });
    });

    if (!best) {
      // Deterministischer, aber immer noch physikalischer Notfallplan.
      var nearest = targets[0];
      var fallbackAngle = nearest.x >= fighter.x ? 45 : 135;
      best = {
        score: 0,
        angle: fallbackAngle,
        power: 65,
        weaponId: 'bazooka',
        moveTo: fighter.x,
        targetId: nearest.id
      };
    }

    var errorAngle = settings.errorAngle;
    var errorPower = settings.errorPower;
    // Die Fehler sind relativ zur Schwierigkeit, nicht reiner Zufall.
    best.angle = GW.Util.clamp(best.angle + (Math.random() * 2 - 1) * errorAngle, 8, 172);
    best.power = GW.Util.clamp(best.power + (Math.random() * 2 - 1) * errorPower, 8, 100);
    best.moveTo = best.moveTo == null ? fighter.x : best.moveTo;
    return best;
  };

  GW.Bot = Bot;
})();
