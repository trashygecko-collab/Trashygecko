/*
 * GECKO WARS - zentrale Konfiguration
 *
 * Dieses Modul ist absichtlich frei von DOM- und Connector-Code. Alle
 * Gameplay-Werte stehen hier an einer Stelle, damit spaetere Integrationen
 * nur ueber die dokumentierte API gehen muessen.
 */
(function () {
  'use strict';

  var GW = window.GeckoWars = window.GeckoWars || {};

  var BOT_NAMEN = [
    'Klappstuhl', 'Denkpause', 'Toastbrot', 'BinGleichWeg', 'WarIchNicht',
    'KeinPlan', 'FastWach', 'Huch', 'Gießkanne', 'GuckNurZu',
    'Blumentopf', 'BisschenMüde', 'Büroklammer', 'SendHelp', 'Oopsie',
    'Kunibert', 'Rüdiger', 'Gottfried', 'Detlef', 'Waltraud',
    'Brunhilde', 'Kunigunde', 'Gertrud', 'Pumpernickel', 'Bimmel',
    'Schimmelpfennig', 'Krawinkel', 'Mumpitz', 'Kevin', 'Chantal',
    'Jacqueline', 'Bärbel', 'Horst', 'Karlheinz', 'Herbert',
    'Dieter', 'Willi', 'Hannelore', 'Anneliese', 'Ingeborg',
    'Brigitte', 'Hanspeter', 'Klausdieter', 'Annegret', 'Lieselotte',
    'Sepp', 'Schorsch', 'Vroni', 'Resi', 'Zensi',
    'Traudl', 'Frauke', 'Poppo', 'Busenwunder', 'Kurvenwunder',
    'Schürzenjäger', 'Lustmolch', 'Fummel-Vroni', 'Nippel-Norbert', 'Betthupferl',
    'Pralle-Resi', 'Sitzpinkler', 'Pantoffelheld', 'Schmuddelkind', 'Lustknabe'
  ];
  function botNamenZiehen(anzahl, belegt) {
    var besetzt = new Set((belegt || []).map(function (n) { return String(n || '').trim(); }).filter(Boolean));
    var frei = BOT_NAMEN.filter(function (n) { return !besetzt.has(n); });
    for (var i = frei.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = frei[i]; frei[i] = frei[j]; frei[j] = t;
    }
    return frei.slice(0, Math.max(0, anzahl));
  }

  GW.VERSION = '2.0.0';
  GW.WORLD = Object.freeze({ width: 1280, height: 720, gravity: 900 });

  GW.STYLE_IDS = Object.freeze(['normal', 'maedchen', 'buben']);

  GW.STYLES = Object.freeze({
    normal: {
      id: 'normal',
      label: 'Klassisch',
      title: 'Gecko Warfare',
      description: 'Cartoon-Militaer, gruene Huegel und explosive Sprueche.',
      accent: '#b8f35a',
      accent2: '#ffd34d',
      danger: '#ff6b35',
      sky: 'linear-gradient(180deg, #80d8ff 0%, #b9efff 48%, #e9f9d2 100%)'
    },
    maedchen: {
      id: 'maedchen',
      label: 'Mädchen',
      title: 'Sugar Chaos',
      description: 'Sahnebonbons, grosse Augen und Waffen mit Schleifchen.',
      accent: '#ff8fc7',
      accent2: '#b9a3ff',
      danger: '#ff5fa2',
      sky: 'linear-gradient(180deg, #ffe1f0 0%, #e7dcff 54%, #fff7d8 100%)'
    },
    buben: {
      id: 'buben',
      label: 'Buben',
      title: 'Bloody Warfare',
      description: 'Stahl, Asche, Blut und ein sehr lautes Schlachtfeld.',
      accent: '#d94b4b',
      accent2: '#9aa7b4',
      danger: '#ff3b2f',
      sky: 'linear-gradient(180deg, #120d13 0%, #271217 58%, #08090b 100%)'
    }
  });

  GW.STYLE_ORDER = Object.freeze(['normal', 'maedchen', 'buben']);

  /*
   * Jede Waffe hat echte, unterschiedliche Mechanikwerte. Die Stilnamen
   * aendern nur die Darstellung und die Bezeichnung, niemals Schaden,
   * Radius, Munition oder Flugverhalten.
   */
  GW.WEAPONS = Object.freeze([
    {
      id: 'bazooka',
      names: { normal: 'Bazooka', maedchen: 'Konfettikanone', buben: 'Sturmrohr' },
      glyph: '◉',
      kind: 'projectile',
      description: 'Klassisches Geschoss. Zuverlaessig, unbegrenzt und gutmuetig.',
      damage: 34,
      radius: 58,
      speed: 760,
      gravity: 420,
      wind: 1,
      ammo: { standard: 999, heavy: 999, chaos: 999 },
      defaultAngle: 45,
      defaultPower: 62
    },
    {
      id: 'grenade',
      names: { normal: 'Granate', maedchen: 'Herzbombe', buben: 'Splittergranate' },
      glyph: '♥',
      kind: 'grenade',
      description: 'Springt, kullert und explodiert nach einer sichtbaren Zuendzeit.',
      damage: 30,
      radius: 64,
      speed: 610,
      gravity: 520,
      wind: 1.25,
      fuse: 2.7,
      bounces: 3,
      ammo: { standard: 3, heavy: 2, chaos: 5 },
      defaultAngle: 42,
      defaultPower: 58
    },
    {
      id: 'cluster',
      names: { normal: 'Streubombe', maedchen: 'Bonbonregen', buben: 'Streumunition' },
      glyph: '✦',
      kind: 'cluster',
      description: 'Zerlegt sich in der Luft in fuenf kleinere Sprengsaetze.',
      damage: 18,
      radius: 44,
      speed: 690,
      gravity: 460,
      wind: 1.15,
      splitAt: 1.05,
      bomblets: 5,
      ammo: { standard: 2, heavy: 1, chaos: 4 },
      defaultAngle: 50,
      defaultPower: 68
    },
    {
      id: 'rocket',
      names: { normal: 'Rakete', maedchen: 'Plueschrakete', buben: 'Panzerfaust' },
      glyph: '➤',
      kind: 'projectile',
      description: 'Schnell, windstabil und mit besonders grossem Krater.',
      damage: 52,
      radius: 82,
      speed: 950,
      gravity: 300,
      wind: 0.35,
      ammo: { standard: 2, heavy: 4, chaos: 3 },
      defaultAngle: 38,
      defaultPower: 78
    },
    {
      id: 'dynamite',
      names: { normal: 'Dynamit', maedchen: 'Paillettenbombe', buben: 'C4' },
      glyph: '✹',
      kind: 'placed',
      description: 'Wird am Boden abgelegt. Kurze Lunte, sehr grosser Knall.',
      damage: 62,
      radius: 96,
      fuse: 2.2,
      ammo: { standard: 2, heavy: 3, chaos: 4 },
      defaultAngle: 90,
      defaultPower: 50
    },
    {
      id: 'airstrike',
      names: { normal: 'Luftangriff', maedchen: 'Regenbogenwerfer', buben: 'Teppichbombardement' },
      glyph: '☁',
      kind: 'airstrike',
      description: 'Fuenf Bomben fallen auf ein Ziel. Winkel zeigt die Richtung, Kraft die Entfernung.',
      damage: 26,
      radius: 52,
      bombs: 5,
      gravity: 300,
      wind: 0.15,
      ammo: { standard: 1, heavy: 1, chaos: 2 },
      defaultAngle: 45,
      defaultPower: 62
    },
    {
      id: 'mine',
      names: { normal: 'Mine', maedchen: 'Minenbonbon', buben: 'Tretmine' },
      glyph: '◈',
      kind: 'mine',
      description: 'Wird geworfen, schaerft sich und reagiert auf feindliche Naehe.',
      damage: 44,
      radius: 70,
      speed: 450,
      gravity: 520,
      wind: 0.8,
      trigger: 34,
      armTime: 0.8,
      ammo: { standard: 2, heavy: 3, chaos: 4 },
      defaultAngle: 28,
      defaultPower: 42
    },
    {
      id: 'boomerang',
      names: { normal: 'Bumerang', maedchen: 'Herz-Bumerang', buben: 'Klingenbumerang' },
      glyph: '↩',
      kind: 'boomerang',
      description: 'Fliegt hinaus, kehrt zurueck und kann zweimal treffen.',
      damage: 24,
      radius: 42,
      speed: 700,
      gravity: 260,
      wind: 1.4,
      returnAt: 1.5,
      maxHits: 2,
      ammo: { standard: 1, heavy: 2, chaos: 3 },
      defaultAngle: 35,
      defaultPower: 72
    }
  ]);

  GW.WEAPON_BY_ID = Object.freeze(GW.WEAPONS.reduce(function (map, weapon) {
    map[weapon.id] = weapon;
    return map;
  }, {}));

  GW.ARSENALS = Object.freeze({
    standard: { label: 'Standard', hint: 'Ausgewogen: genug fuer ein normales Gefecht.' },
    heavy: { label: 'Schwer', hint: 'Mehr Raketen und Dynamit, weniger Streuware.' },
    chaos: { label: 'Chaos', hint: 'Viel von allem. Fuer kurze, laute Partien.' }
  });
  GW.ARSENAL_IDS = Object.freeze(['standard', 'heavy', 'chaos']);

  GW.MAPS = Object.freeze({
    huegel: { label: 'Gruene Huegel', hint: 'Sanfte Wellen und viel Platz.' },
    canyon: { label: 'Roter Canyon', hint: 'Hohe Kanten, tiefe Mitte.' },
    inseln: { label: 'Inselbogen', hint: 'Ausgehoehlte Felsen und kleine Plateaus.' },
    festung: { label: 'Alte Festung', hint: 'Plateaus, Waelle und Deckung.' },
    zufall: { label: 'Zufallskarte', hint: 'Wuerfelt eine der vier Formen.' }
  });
  GW.MAP_IDS = Object.freeze(['zufall', 'huegel', 'canyon', 'inseln', 'festung']);
  GW.BASE_MAP_IDS = Object.freeze(['huegel', 'canyon', 'inseln', 'festung']);

  GW.DIFFICULTIES = Object.freeze({
    easy: { label: 'Leicht', hint: 'Bots schiessen ungenau und pruefen wenige Varianten.' },
    normal: { label: 'Normal', hint: 'Bots lesen Wind und Gelände ordentlich.' },
    hard: { label: 'Schwer', hint: 'Bots rechnen fein, treffen haeufig und schonen Munition.' }
  });
  GW.DIFFICULTY_IDS = Object.freeze(['easy', 'normal', 'hard']);

  GW.PLAYER_COLORS = Object.freeze([
    { main: '#37b6ff', light: '#9be3ff', dark: '#0b547b' },
    { main: '#ff5f7e', light: '#ffb1c0', dark: '#7b1731' },
    { main: '#ffd34d', light: '#fff0a6', dark: '#795b00' },
    { main: '#a98bff', light: '#ddd0ff', dark: '#4b2d88' }
  ]);

  GW.DEFAULT_CONFIG = Object.freeze({
    playerCount: 2,
    fightersPerPlayer: 2,
    mode: 'local',
    battle: 'ffa',
    difficulty: 'normal',
    map: 'zufall',
    arsenal: 'standard',
    stil: 'normal',
    grenadeFuse: 2.7,
    seed: null
  });

  GW.QUIPS = Object.freeze({
    normal: {
      start: ['Geckos in Position. Deckung ist ein Geruecht.', 'Heute gibt es Kroetenkekse und Krater.'],
      hit: ['Volltreffer. Der Rasen braucht einen Arzt.', 'Das hat geplatzt wie ein schlechter Witz.'],
      miss: ['Daneben. Die Erde hat es trotzdem gespuert.', 'Luftloch mit Ehrentreffer.'],
      kill: ['Ein Gecko weniger. Die Versicherung zahlt nicht.', 'Der Helm war leider nicht kugelsicher.'],
      win: ['Sieg! Die anderen Geckos schreiben Beschwerdebriefe.', 'Sauber ausgesiebt. Wo ist der Preis?'],
      lose: ['Niederlage. Die Gegenseite feiert auf unserem Krater.', 'Das war taktisch... kreativ.']
    },
    maedchen: {
      start: ['Alle Herzen in Position. Bitte recht suess zielen!', 'Heute gibt es Konfetti und kleine Explosionen.'],
      hit: ['Treffer! Das tut ein bisschen weh, aber niedlich.', 'Voll ins Herz. Voellig unabsichtlich.'],
      miss: ['Daneben! Die Wolke hat es trotzdem geliebt.', 'Ein Luftkuss mit Schweissperlen.'],
      kill: ['Auf Wiedersehen! Die Herzenwolke wartet schon.', 'Ein Platzer, ein Glitzer, ein Abschied.'],
      win: ['Sieg! Alle bekommen ein Schleifchen und ein Pflaster.', 'Suesser Sieg. Bitte weiterlaecheln.'],
      lose: ['Verloren. Aber die Schleife sitzt perfekt.', 'Kein Grund zu weinen. Nur ein bisschen.']
    },
    buben: {
      start: ['Stahl auf Stahl. Keine Gefangenen, keine Ausreden.', 'Wer zuerst blinzelt, verliert die Versicherung.'],
      hit: ['Einschlag. Das war kein Kratzer.', 'Treffer. Die Schrauben fliegen guenstig.'],
      miss: ['Daneben. Der Boden hat jetzt PTBS.', 'Naechster Versuch, weniger Kunst, mehr Treffer.'],
      kill: ['Ausgeschaltet. Naechster bitte.', 'Der Helm ist hin, der Rest auch.'],
      win: ['Sieg. Das Schlachtfeld ist offiziell abgeschrieben.', 'Alle Ziele neutralisiert. Wo ist der Kaffee?'],
      lose: ['Verloren. Wenigstens brennt es noch.', 'Das war eine teure Lackierung.']
    }
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function clampInt(value, min, max) {
    var n = Math.round(Number(value));
    if (!isFinite(n)) n = min;
    return clamp(n, min, max);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hashSeed(input) {
    var text = String(input == null ? '' : input);
    var hash = 2166136261;
    for (var i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function makeRng(seed) {
    var state = (seed >>> 0) || 0x9e3779b9;
    return function () {
      state |= 0;
      state = (state + 0x6D2B79F5) | 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomRange(rng, min, max) {
    return min + (max - min) * rng();
  }

  function randomInt(rng, min, max) {
    return Math.floor(randomRange(rng, min, max + 1));
  }

  function normalizeStyle(value) {
    var key = String(value || '').toLowerCase();
    if (key === 'klassisch') key = 'normal';
    return GW.STYLE_IDS.indexOf(key) !== -1 ? key : 'normal';
  }

  function normalizeConfig(input) {
    input = input || {};
    var config = Object.assign({}, GW.DEFAULT_CONFIG, input);
    config.playerCount = clampInt(config.playerCount, 2, 4);
    config.fightersPerPlayer = clampInt(config.fightersPerPlayer, 1, 4);
    config.mode = config.mode === 'bots' ? 'bots' : 'local';
    config.battle = config.battle === 'team' ? 'team' : 'ffa';
    config.difficulty = GW.DIFFICULTY_IDS.indexOf(String(config.difficulty)) !== -1
      ? String(config.difficulty) : 'normal';
    config.map = GW.MAP_IDS.indexOf(String(config.map)) !== -1 ? String(config.map) : 'zufall';
    config.arsenal = GW.ARSENAL_IDS.indexOf(String(config.arsenal)) !== -1
      ? String(config.arsenal) : 'standard';
    config.stil = normalizeStyle(config.stil);
    var rawFuse = Number(config.grenadeFuse);
    config.grenadeFuse = isFinite(rawFuse) ? clamp(rawFuse, 0.8, 5) : 2.7;
    var rawSeed = config.seed;
    config.seed = rawSeed === null || rawSeed === undefined || String(rawSeed).trim() === '' || !Number.isFinite(Number(rawSeed))
      ? null : Math.floor(Number(rawSeed));

    if (!Array.isArray(config.players) || config.players.length !== config.playerCount) {
      config.players = null;
    }
    return config;
  }

  function createDefaultPlayers(config) {
    var players = [];
    var humanCount = config.mode === 'local' ? config.playerCount : 1;
    var cn = (window.TGBotNamen && TGBotNamen.connectorName) ? TGBotNamen.connectorName('') : '';
    var menschName = config.mode === 'bots' ? (cn || 'Du') : (cn || 'Spieler 1');
    var botNamen = config.mode === 'bots' ? botNamenZiehen(config.playerCount - humanCount, [menschName]) : [];
    for (var i = 0; i < config.playerCount; i++) {
      var isBot = config.mode === 'bots' ? i >= humanCount : false;
      var name = config.mode === 'bots'
        ? (i === 0 ? menschName : (botNamen[i - humanCount] || ('Mitspieler ' + i)))
        : (i === 0 ? menschName : 'Spieler ' + (i + 1));
      players.push({
        id: 'player-' + (i + 1),
        name: name,
        isBot: isBot,
        colorIndex: i
      });
    }
    return players;
  }

  function weaponName(weaponId, styleId) {
    var weapon = GW.WEAPON_BY_ID[weaponId];
    if (!weapon) return 'Unbekannt';
    return weapon.names[normalizeStyle(styleId)] || weapon.names.normal;
  }

  function createAmmo(arsenalId) {
    var preset = GW.ARSENALS[arsenalId] ? arsenalId : 'standard';
    var result = {};
    GW.WEAPONS.forEach(function (weapon) {
      result[weapon.id] = weapon.ammo[preset];
    });
    return result;
  }

  GW.Util = Object.freeze({
    clamp: clamp,
    clampInt: clampInt,
    lerp: lerp,
    smoothstep: smoothstep,
    hashSeed: hashSeed,
    makeRng: makeRng,
    randomRange: randomRange,
    randomInt: randomInt,
    normalizeStyle: normalizeStyle,
    normalizeConfig: normalizeConfig,
    createDefaultPlayers: createDefaultPlayers,
    createAmmo: createAmmo,
    weaponName: weaponName
  });
})();
