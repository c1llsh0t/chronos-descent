/*
 * CHRONOS: Aethelgard's Descent – Web-Version
 * Kern: Konfiguration, Java-kompatibler Zufallsgenerator, Vektoren, Farben,
 * Lokalisierung, Event-Bus, Eingabe und Speicherstand.
 */
'use strict';

const CH = window.CH = window.CH || {};

// ---------------------------------------------------------------------------
// Konfiguration (entspricht de.chronos.core.GameConfig)
// ---------------------------------------------------------------------------
CH.Config = Object.freeze({
  GAME_TITLE: "CHRONOS: Aethelgard's Descent",
  VERSION: '2.8.4-web',
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  TARGET_FPS: 60,
  FIXED_DT: 1 / 60,
  MAX_FRAME_TIME: 0.1,
  TILE_SIZE: 44,
  MAX_FLOORS: 3,
  BASE_MAP_COLS: 72,
  BASE_MAP_ROWS: 54,
  VISION_RADIUS_TILES: 11,
  DASH_DURATION: 0.18,
  DASH_COOLDOWN: 1.35,
  DASH_SPEED_MULTIPLIER: 3.25,
  PICKUP_MAGNET_RADIUS: 135.0,
  INTERACT_RADIUS: 66.0,
  COMBO_DECAY_SECONDS: 4.5,
});

// Gegner-Leben, Tempo, Punkte-Faktor, Gegner-Schaden, Angriffstempo, Zusatzgegner pro Raum
function difficulty(name, hp, speed, score, damage, attackRate, extraEnemies) {
  return Object.freeze({
    name, enemyHealthMultiplier: hp, enemySpeedMultiplier: speed, scoreMultiplier: score,
    enemyDamageMultiplier: damage, enemyAttackRate: attackRate, extraEnemiesPerRoom: extraEnemies,
  });
}
CH.Difficulty = Object.freeze({
  NORMAL: difficulty('NORMAL', 1.9, 1.18, 1.0, 2.3, 1.55, 3),
  HARD: difficulty('HARD', 2.5, 1.32, 1.8, 3.0, 1.8, 4),
  NIGHTMARE: difficulty('NIGHTMARE', 3.3, 1.48, 2.8, 4.0, 2.1, 5),
});
CH.Balance = Object.freeze({
  FLOOR_HP_SCALING: 0.65,       // +65% Gegner-Leben pro Ebene
  FLOOR_DAMAGE_SCALING: 0.40,   // +40% Gegner-Schaden pro Ebene
  PLAYER_HIT_INVULN: 0.25,
  LEVEL_UP_HEAL: 0,
  SHIELD_REGEN: 1.5,
  SPIKE_DAMAGE: 25,
  POTION_DROP_CHANCE: 0.05,
});
CH.DIFFICULTIES = [CH.Difficulty.NORMAL, CH.Difficulty.HARD, CH.Difficulty.NIGHTMARE];

// ---------------------------------------------------------------------------
// 64-Bit-Hilfen (Java long) über BigInt
// ---------------------------------------------------------------------------
CH.Long = {
  wrap(v) { return BigInt.asIntN(64, v); },
  mul(a, b) { return BigInt.asIntN(64, BigInt(a) * BigInt(b)); },
  xor(a, b) { return BigInt.asIntN(64, BigInt(a) ^ BigInt(b)); },
};

// ---------------------------------------------------------------------------
// Exakter Nachbau von java.util.Random (48-Bit-LCG), damit gleiche Seeds
// in der Java- und der Web-Version identische Dungeons erzeugen.
// Der Zustand wird in zwei 24-Bit-Hälften gehalten (schnell, ohne BigInt).
// ---------------------------------------------------------------------------
const TWO24 = 16777216;
const MUL_HI = 0x5DE;       // 0x5DEECE66D >> 24
const MUL_LO = 0xECE66D;    // 0x5DEECE66D & 0xFFFFFF

class JavaRandom {
  constructor(seed) {
    this.setSeed(seed);
  }

  setSeed(seed) {
    const s = (BigInt.asIntN(64, BigInt(seed)) ^ 0x5DEECE66Dn) & 0xFFFFFFFFFFFFn;
    this.hi = Number(s >> 24n);
    this.lo = Number(s & 0xFFFFFFn);
  }

  next(bits) {
    const pLo = this.lo * MUL_LO + 0xB;
    const newLo = pLo % TWO24;
    const carry = Math.floor(pLo / TWO24);
    const pHi = this.hi * MUL_LO + this.lo * MUL_HI + carry;
    const newHi = pHi % TWO24;
    this.hi = newHi;
    this.lo = newLo;
    const value = newHi * TWO24 + newLo; // 48 Bit, exakt darstellbar
    const r = Math.floor(value / Math.pow(2, 48 - bits));
    return r | 0; // als vorzeichenbehafteter 32-Bit-int
  }

  nextInt(bound) {
    if (bound === undefined) return this.next(32);
    if (bound <= 0) throw new Error('bound must be positive');
    if ((bound & -bound) === bound) {
      // Zweierpotenz: (int)((bound * (long)next(31)) >> 31)
      return Math.floor((bound * this.next(31)) / 2147483648);
    }
    let bits, val;
    do {
      bits = this.next(31);
      val = bits % bound;
    } while (((bits - val + (bound - 1)) | 0) < 0);
    return val;
  }

  nextDouble() {
    return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992;
  }

  nextBoolean() {
    return this.next(1) !== 0;
  }
}
CH.JavaRandom = JavaRandom;

class SeededRandom {
  constructor(seed) {
    this.seed = BigInt.asIntN(64, BigInt(seed));
    this.random = new JavaRandom(this.seed);
  }

  static parseSeed(raw) {
    if (raw == null || raw.trim() === '') {
      // Zufälliger 64-Bit-Seed
      const a = BigInt(Math.floor(Math.random() * 0x100000000));
      const b = BigInt(Math.floor(Math.random() * 0x100000000));
      const t = BigInt(Date.now());
      return BigInt.asIntN(64, ((a << 32n) | b) ^ (t * 0x5DEECE66Dn));
    }
    const trimmed = raw.trim();
    if (/^[+-]?\d+$/.test(trimmed)) {
      const v = BigInt(trimmed);
      if (v >= -(2n ** 63n) && v < 2n ** 63n) return v; // wie Long.parseLong
    }
    let hash = 1125899906842597n;
    for (let i = 0; i < trimmed.length; i++) {
      hash = BigInt.asIntN(64, 31n * hash + BigInt(trimmed.charCodeAt(i)));
    }
    return hash;
  }

  nextInt(a, b) {
    if (b === undefined) return this.random.nextInt(a);
    if (b <= a) return a;
    return a + this.random.nextInt(b - a + 1);
  }

  nextDouble(min, max) {
    if (min === undefined) return this.random.nextDouble();
    return min + (max - min) * this.random.nextDouble();
  }

  nextBoolean() { return this.random.nextBoolean(); }

  chance(p) { return this.random.nextDouble() < p; }

  pick(items) {
    if (!items || items.length === 0) return null;
    return items[this.random.nextInt(items.length)];
  }
}
CH.SeededRandom = SeededRandom;

// ---------------------------------------------------------------------------
// Vektor
// ---------------------------------------------------------------------------
class Vec {
  constructor(x, y) { this.x = x; this.y = y; }
  static fromAngle(rad, len) { return new Vec(Math.cos(rad) * len, Math.sin(rad) * len); }
  add(o) { return new Vec(this.x + o.x, this.y + o.y); }
  sub(o) { return new Vec(this.x - o.x, this.y - o.y); }
  scale(f) { return new Vec(this.x * f, this.y * f); }
  lengthSquared() { return this.x * this.x + this.y * this.y; }
  length() { return Math.sqrt(this.x * this.x + this.y * this.y); }
  normalize() {
    const len = this.length();
    if (len < 1e-9) return Vec.ZERO;
    return new Vec(this.x / len, this.y / len);
  }
  distanceTo(o) { const dx = this.x - o.x, dy = this.y - o.y; return Math.sqrt(dx * dx + dy * dy); }
  distanceSquaredTo(o) { const dx = this.x - o.x, dy = this.y - o.y; return dx * dx + dy * dy; }
  dot(o) { return this.x * o.x + this.y * o.y; }
  angle() { return Math.atan2(this.y, this.x); }
}
Vec.ZERO = new Vec(0, 0);
CH.Vec = Vec;

// ---------------------------------------------------------------------------
// Farbe (wie java.awt.Color, mit gecachtem CSS-String)
// ---------------------------------------------------------------------------
class Color {
  constructor(r, g, b, a = 255) {
    this.r = r; this.g = g; this.b = b; this.a = a;
    this.css = a >= 255 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`;
  }
  withAlpha(alpha) {
    const a = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    return new Color(this.r, this.g, this.b, a);
  }
}
Color.WHITE = new Color(255, 255, 255);
Color.BLACK = new Color(0, 0, 0);
CH.Color = Color;
CH.rgb = (r, g, b, a) => new Color(r, g, b, a === undefined ? 255 : a);

CH.clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
CH.pad2 = (n) => String(Math.trunc(n)).padStart(2, '0');
CH.formatTime = (sec) => `${CH.pad2(sec / 60)}:${CH.pad2(sec % 60)}`;

// ---------------------------------------------------------------------------
// Lokalisierung DE / EN
// ---------------------------------------------------------------------------
const I18N_DE = {}, I18N_EN = {};
function reg(k, de, en) { I18N_DE[k] = de; I18N_EN[k] = en; }

reg('subtitle', 'Prozeduraler Action-Roguelite Dungeon Crawler', 'Procedural Action-Roguelite Dungeon Crawler');
reg('menu.start', 'Abenteuer starten', 'Start Descent');
reg('menu.highscores', 'Bestenliste & Erfolge', 'Highscores & Achievements');
reg('menu.help', 'Steuerung & Technik', 'Controls & Tech Info');
reg('menu.fullscreen', 'Vollbild', 'Fullscreen');
reg('menu.stats', 'Statistik', 'Statistics');
reg('stats.title', 'DEINE STATISTIK', 'YOUR STATISTICS');
reg('stats.overview', 'Überblick', 'Overview');
reg('stats.combat', 'Kampf', 'Combat');
reg('stats.loot', 'Beute & Fortschritt', 'Loot & Progress');
reg('stats.enemies', 'Besiegte Gegner', 'Enemies Defeated');
reg('stats.classes', 'Heldenklassen', 'Hero Classes');
reg('stats.difficulties', 'Schwierigkeitsgrade', 'Difficulties');
reg('stats.records', 'Rekorde', 'Records');
reg('stats.runs', 'Runs gespielt', 'Runs played');
reg('stats.wins', 'Siege', 'Victories');
reg('stats.deaths', 'Niederlagen', 'Defeats');
reg('stats.abandoned', 'Abgebrochen', 'Abandoned');
reg('stats.winrate', 'Siegquote', 'Win rate');
reg('stats.playtime', 'Spielzeit', 'Play time');
reg('stats.kills', 'Gegner besiegt', 'Enemies slain');
reg('stats.bosskills', 'Malakor besiegt', 'Malakor defeated');
reg('stats.dmg_dealt', 'Schaden verursacht', 'Damage dealt');
reg('stats.dmg_taken', 'Schaden erlitten', 'Damage taken');
reg('stats.hits_taken', 'Treffer kassiert', 'Hits taken');
reg('stats.attacks', 'Angriffe', 'Attacks');
reg('stats.crits', 'Kritische Treffer', 'Critical hits');
reg('stats.dashes', 'Dashes', 'Dashes');
reg('stats.skills', 'Fähigkeiten [Q] / [E]', 'Skills [Q] / [E]');
reg('stats.gold', 'Gold gesammelt', 'Gold collected');
reg('stats.chests', 'Truhen geöffnet', 'Chests opened');
reg('stats.shrines', 'Schreine / Altäre', 'Shrines / Altars');
reg('stats.levelups', 'Stufenaufstiege', 'Level-ups');
reg('stats.upgrades', 'Relikte gewählt', 'Relics chosen');
reg('stats.potions', 'Tränke / Schild-Orbs', 'Potions / Shield orbs');
reg('stats.portals', 'Portale betreten', 'Portals entered');
reg('stats.best_score', 'Höchste Punktzahl', 'Best score');
reg('stats.best_level', 'Höchste Stufe', 'Highest level');
reg('stats.best_floor', 'Tiefste Ebene', 'Deepest floor');
reg('stats.best_combo', 'Höchste Kombo', 'Best combo');
reg('stats.fastest', 'Schnellster Sieg', 'Fastest win');
reg('stats.achievements', 'Erfolge', 'Achievements');
reg('stats.col_class', 'Klasse', 'Class');
reg('stats.col_diff', 'Stufe', 'Difficulty');
reg('stats.col_enemy', 'Gegner', 'Enemy');
reg('stats.col_runs', 'Runs', 'Runs');
reg('stats.col_wins', 'Siege', 'Wins');
reg('stats.col_best', 'Bestwert', 'Best');
reg('stats.col_floor', 'Ebene', 'Floor');
reg('stats.col_kills', 'Kills', 'Kills');
reg('stats.empty', 'Spiele deinen ersten Run – hier erscheint dann alles, was du geschafft hast.', 'Play your first run – everything you achieve will show up here.');
reg('enemy.SLIME', 'Schleim', 'Slime');
reg('enemy.ELDER_SLIME', 'Großer Schleim', 'Big Slime');
reg('enemy.SKELETON_ARCHER', 'Skelett', 'Skeleton');
reg('enemy.BERSERKER', 'Ork', 'Orc');
reg('enemy.NECROMANCER', 'Hexe', 'Witch');
reg('enemy.BOSS_MALAKOR', 'Malakor', 'Malakor');
reg('enemy.BOMBER', 'Käfer', 'Beetle');
reg('enemy.WRAITH', 'Geist', 'Ghost');
reg('menu.select_class', 'Heldenklasse wählen', 'Choose Hero Class');
reg('menu.difficulty', 'Schwierigkeit', 'Difficulty');
reg('menu.seed', 'Dungeon-Seed (leer = zufällig)', 'Dungeon Seed (blank = random)');
reg('menu.seed_hint', 'Tippen für eigenen Seed...', 'Type custom seed...');
reg('menu.language', 'Sprache [L]: DE', 'Language [L]: EN');
reg('menu.hint', 'ENTER / Klick: Starten   |   1-0: Klasse   |   L: Sprache   |   M: Ton', 'ENTER / Click: Start   |   1-0: Class   |   L: Language   |   M: Audio');

reg('diff.NORMAL', 'Normal', 'Normal');
reg('diff.HARD', 'Schwer', 'Hard');
reg('diff.NIGHTMARE', 'Alptraum', 'Nightmare');

reg('class.VANGUARD.name', 'Klingenwächter', 'Vanguard');
reg('class.VANGUARD.role', 'Tank & Rückstoß', 'Tank & Knockback');
reg('class.VANGUARD.desc', 'Breiter Schwertbogen, Schild-Dash blockt Geschosse, Wirbelnova [Q], Unbezwingbare Ägis [E].',
  'Wide blade cleave, shield dash blocks projectiles, Whirlwind Nova [Q], Immortal Aegis [E].');
reg('class.ARCANIST.name', 'Arkanmagier', 'Arcanist');
reg('class.ARCANIST.role', 'Langsam & Feuer-Einzelschuss', 'Slow & Fire Single Shot');
reg('class.ARCANIST.desc', 'Große, langsame Feuerkugel (sucht Ziel, explodiert), Frostnova [Q], Meteorsturm [E].',
  'Big slow fire orb (homing, explodes), Frost Nova [Q], Meteor Storm [E].');
reg('class.SHADOWBLADE.name', 'Schattenjäger', 'Shadowblade');
reg('class.SHADOWBLADE.role', 'Sehr schnell & Gift', 'Very Fast & Poison');
reg('class.SHADOWBLADE.desc', 'Giftige Wurfdolche, explosiver Schatten-Dash, Klingenfächer [Q], Schattenrausch [E].',
  'Poisoned throwing daggers, exploding shadow dash, Fan of Knives [Q], Shadow Frenzy [E].');

reg('class.BARBARIAN.name', 'Barbar', 'Barbarian');
reg('class.BARBARIAN.role', 'Rundum-Nahkampf & Lebensraub', 'Spin Melee & Lifesteal');
reg('class.BARBARIAN.desc', 'Rundum-Axthieb, Axtwurf [Q], Blutrausch mit Lebensraub [E].', 'Spinning axe strike, Axe Throw [Q], Blood Rage with lifesteal [E].');
reg('class.RANGER.name', 'Jägerin', 'Huntress');
reg('class.RANGER.role', 'Fernkampf & Beweglichkeit', 'Long Range & Mobility');
reg('class.RANGER.desc', 'Durchschlagende Pfeile, Pfeilregen [Q], Salto mit Pfeilfächer [E].', 'Piercing arrows, Arrow Rain [Q], Backflip with arrow fan [E].');
reg('class.PALADIN.name', 'Paladin', 'Paladin');
reg('class.PALADIN.role', 'Heilung & Betäubung', 'Healing & Stuns');
reg('class.PALADIN.desc', 'Hammerschlag, Heiliger Hammer [Q], Heilige Weihe heilt & brennt [E].', 'Hammer smash, Holy Hammer [Q], Consecration heals & burns [E].');
reg('rarity.COMMON', 'Gewöhnlich', 'Common');
reg('rarity.RARE', 'Selten', 'Rare');
reg('menu.shop', 'Shop', 'Shop');
reg('menu.locked', 'Gesperrt – im Shop kaufen', 'Locked – buy in the shop');
reg('shop.title', 'SHOP', 'SHOP');
reg('shop.fighters', 'Kämpfer', 'Fighters');
reg('shop.level', 'Stufe', 'Level');
reg('shop.buy', 'Kaufen', 'Buy');
reg('shop.upgrade', 'Verbessern auf Stufe %d', 'Upgrade to level %d');
reg('shop.max', 'Höchste Stufe erreicht', 'Max level reached');
reg('shop.gear', 'Ausrüstung', 'Gear');
reg('shop.colors', 'Skins (nur für diesen Kämpfer)', 'Skins (this fighter only)');
reg('shop.owned', 'Besitzt du', 'Owned');
reg('shop.equipped', 'Aktiv', 'Active');
reg('shop.no_gold', 'Nicht genug Gold!', 'Not enough gold!');
reg('shop.bought', 'Gekauft!', 'Purchased!');
reg('shop.upgraded', 'Verbessert!', 'Upgraded!');
reg('shop.locked_first', 'Kaufe zuerst den Kämpfer.', 'Buy the fighter first.');
reg('shop.play', 'Mit diesem Kämpfer spielen', 'Play this fighter');
reg('shop.reset', 'Fortschritt zurücksetzen', 'Reset progress');
reg('shop.reset_q', 'Wirklich ALLES zurücksetzen?', 'Really reset EVERYTHING?');
reg('shop.reset_info', 'Gold, Kämpfer, Stufen, Ausrüstung, Farben, Statistik, Bestenliste und Erfolge werden gelöscht.', 'Gold, fighters, levels, gear, colors, stats, highscores and achievements will be deleted.');
reg('shop.reset_yes', 'Ja, alles löschen', 'Yes, delete everything');
reg('shop.reset_no', 'Abbrechen', 'Cancel');
reg('shop.reset_done', 'Fortschritt zurückgesetzt.', 'Progress reset.');
reg('shop.earn', 'Lobby-Gold nach jedem Run: 60% vom übrigen Gold + 8 pro Stufe + 30 pro Ebene (+120 bei Sieg).', 'Lobby gold after each run: 60% of leftover gold + 8 per level + 30 per floor (+120 on victory).');
reg('gear.WEAPON', 'Waffe', 'Weapon');
reg('gear.ARMOR', 'Rüstung', 'Armor');
reg('gear.BOOTS', 'Stiefel', 'Boots');
reg('gear.AMULET', 'Amulett', 'Amulet');
reg('gear.RING', 'Zeitring', 'Time Ring');
reg('gear.WEAPON.desc', '+5% Schaden pro Stufe', '+5% damage per level');
reg('gear.ARMOR.desc', '+6% Leben pro Stufe', '+6% HP per level');
reg('gear.BOOTS.desc', '+4% Tempo pro Stufe', '+4% speed per level');
reg('gear.AMULET.desc', '+3% Krit-Chance pro Stufe', '+3% crit chance per level');
reg('gear.RING.desc', '-5% Abklingzeit pro Stufe', '-5% cooldowns per level');
reg('gear.HASTE', 'Tempo', 'Haste');
reg('gear.HASTE.desc', 'Schneller schießen/schlagen: -7% Angriffszeit pro Stufe', 'Attack faster: -7% attack time per level');
reg('gear.REACH', 'Schwung', 'Reach');
reg('gear.REACH.desc', '+12% größerer Schwung bzw. größere Geschosse pro Stufe', '+12% bigger swing or bigger projectiles per level');
reg('skin.default', 'Standard', 'Default');
reg('skin.gold', 'Gold', 'Gold');
reg('skin.shadow', 'Schatten', 'Shadow');
reg('skin.flame', 'Feuer', 'Flame');
reg('skin.frost', 'Eis', 'Frost');
reg('skin.royal', 'König', 'Royal');
reg('starter.title', 'Wähle deinen ersten Kämpfer!', 'Choose your first fighter!');
reg('starter.sub', 'Einen gewöhnlichen Kämpfer bekommst du gratis. Alle anderen musst du zuerst im Shop kaufen.', 'You get one common fighter for free. You have to buy all others in the shop first.');
reg('starter.pick', 'Diesen nehmen', 'Take this one');
reg('end.coins', 'Gold für den Shop', 'Gold for the shop');
reg('end.coins_detail', 'Gold %d + Stufen %d + Ebenen %d + Sieg %d  ×%s', 'Gold %d + levels %d + floors %d + win %d  ×%s');
reg('menu.lexicon', 'Lexikon', 'Codex');
reg('lex.title', 'LEXIKON', 'CODEX');
reg('lex.tab_enemies', 'Gegner', 'Enemies');
reg('lex.tab_fighters', 'Kämpfer & Fähigkeiten', 'Fighters & Abilities');
reg('lex.col_enemy', 'Gegner', 'Enemy');
reg('lex.col_hp', 'Leben  Lv.1 / 2 / 3', 'HP  Lv.1 / 2 / 3');
reg('lex.col_dmg', 'Schaden  Lv.1 / 2 / 3', 'Damage  Lv.1 / 2 / 3');
reg('lex.col_ability', 'Fähigkeit', 'Ability');
reg('lex.col_where', 'Ab Ebene', 'From floor');
reg('lex.elite', 'Elite (goldene Krone): +70% Leben, +25% Kontaktschaden, schneller – doppelte Belohnung. Ebene 1: Lv.1–3, Ebene 2: Lv.2–3, Ebene 3: Lv.3.', 'Elite (golden crown): +70% HP, +25% contact damage, faster – double reward. Floor 1: Lv.1–3, floor 2: Lv.2–3, floor 3: Lv.3.');
reg('lex.col_attack', 'Angriff [Maus]', 'Attack [Mouse]');
reg('lex.col_dash', 'Dash [Leertaste]', 'Dash [Space]');
reg('lex.col_q', 'Fähigkeit [Q]', 'Skill [Q]');
reg('lex.col_e', 'Fähigkeit [E]', 'Skill [E]');
reg('lex.cd', 'Abklingzeit', 'Cooldown');
reg('ability.SLIME', 'Hüpft auf dich zu und verletzt bei Berührung.', 'Hops towards you and hurts on touch.');
reg('ability.ELDER_SLIME', 'Zäher Schleim – teilt sich beim Tod in zwei kleine Schleime.', 'Tough slime – splits into two small slimes on death.');
reg('ability.BOMBER', 'Rennt zu dir, zündet eine Lunte und explodiert (roter Kreis = weg da!).', 'Runs at you, lights a fuse and explodes (red circle = move!).');
reg('ability.SKELETON_ARCHER', 'Hält Abstand, zielt mit roter Linie und schießt dorthin, wo du gleich bist.', 'Keeps distance, aims with a red line and shoots where you will be.');
reg('ability.BERSERKER', 'Lädt einen Sturmangriff auf (rote Bahn), lenkt nach; prallt er an die Wand, ist er betäubt.', 'Winds up a charge (red lane) and steers; hitting a wall stuns it.');
reg('ability.NECROMANCER', 'Beschwört Schleime, schießt 3 Schattenkugeln und springt weg, wenn du nah kommst.', 'Summons slimes, fires 3 shadow orbs and blinks away when you get close.');
reg('ability.WRAITH', 'Kreist um dich, markiert einen Punkt hinter dir, teleportiert sich hin und stößt zu.', 'Circles you, marks a spot behind you, teleports there and lunges.');
reg('ability.BOSS_MALAKOR', 'Geschoss-Spirale, Boden-Slams, Zeitring mit Lücke; ab 50% Phase II mit Verstärkung.', 'Bullet spiral, ground slams, time ring with a gap; phase II below 50% with reinforcements.');
reg('ab.VANGUARD.atk', 'Breiter Schwerthieb, starker Rückstoß', 'Wide sword slash, strong knockback');
reg('ab.VANGUARD.dash', 'Schild-Dash blockt Geschosse', 'Shield dash blocks projectiles');
reg('ab.VANGUARD.q', 'Wirbelnova: Rundumschlag, betäubt', 'Whirl Nova: spin hit, stuns');
reg('ab.VANGUARD.e', 'Ägis: 1,6 s unverwundbar + Schild + Stoß', 'Aegis: 1.6 s invulnerable + shield + blast');
reg('ab.ARCANIST.atk', 'Langsame Feuerkugel: sucht Ziel, explodiert, Brand', 'Slow fire orb: homing, explodes, burn');
reg('ab.ARCANIST.dash', 'Arkan-Dash mit Druckwelle', 'Arcane dash with shockwave');
reg('ab.ARCANIST.q', 'Frostnova: Schaden + stark verlangsamt', 'Frost Nova: damage + heavy slow');
reg('ab.ARCANIST.e', 'Meteorsturm auf die Mausposition', 'Meteor storm at the cursor');
reg('ab.SHADOWBLADE.atk', 'Sehr schnelle Dolche, Gift stapelt sich', 'Very fast daggers, stacking poison');
reg('ab.SHADOWBLADE.dash', 'Schatten-Dash explodiert', 'Shadow dash explodes');
reg('ab.SHADOWBLADE.q', 'Klingenfächer: 9 Giftdolche', 'Blade Fan: 9 poison daggers');
reg('ab.SHADOWBLADE.e', 'Schattenrausch: schneller, Abklingzeiten zurück', 'Shadow Frenzy: faster, cooldowns reset');
reg('ab.BARBARIAN.atk', 'Rundum-Axthieb, heilt dich etwas', 'Spinning axe strike, heals a bit');
reg('ab.BARBARIAN.dash', 'Normaler Dash', 'Normal dash');
reg('ab.BARBARIAN.q', 'Axtwurf: durchschlägt alles', 'Axe Throw: pierces everything');
reg('ab.BARBARIAN.e', 'Blutrausch: +35% Schaden, schneller, Lebensraub', 'Blood Rage: +35% damage, faster, lifesteal');
reg('ab.RANGER.atk', 'Durchschlagender Pfeil, verlangsamt', 'Piercing arrow, slows');
reg('ab.RANGER.dash', 'Normaler Dash', 'Normal dash');
reg('ab.RANGER.q', 'Pfeilregen auf die Mausposition', 'Arrow Rain at the cursor');
reg('ab.RANGER.e', 'Salto rückwärts + 5 bremsende Pfeile', 'Backflip + 5 slowing arrows');
reg('ab.PALADIN.atk', 'Hammerschlag, jeder 3. betäubt', 'Hammer smash, every 3rd stuns');
reg('ab.PALADIN.dash', 'Normaler Dash', 'Normal dash');
reg('ab.PALADIN.q', 'Heiliger Hammer: fliegt, durchschlägt, betäubt', 'Holy Hammer: flies, pierces, stuns');
reg('ab.PALADIN.e', 'Weihe: heilt 15% + Schadenszone 5 s', 'Consecration: heals 15% + damage zone 5 s');
reg('pixel.mode', 'Pixel-Look [G]', 'Pixel look [G]');
reg('pixel.0', 'Aus', 'Off');
reg('pixel.1', 'Leicht', 'Light');
reg('pixel.2', 'Mittel', 'Medium');
reg('special', 'Spezial', 'Special');
reg('class.VANGUARD.special', 'Bollwerk: 20% weniger Schaden, Schild-Dash blockt Geschosse', 'Bulwark: 20% less damage taken, shield dash blocks shots');
reg('class.ARCANIST.special', 'Feuerkugel explodiert und verbrennt Gegner (Brand)', 'Fire orb explodes and burns enemies');
reg('class.SHADOWBLADE.special', 'Gift stapelt sich bis 5-fach – je mehr Treffer, desto stärker', 'Poison stacks up to 5x – more hits, more damage');
reg('class.BARBARIAN.special', 'Je weniger Leben, desto mehr Schaden (bis +50%), heilt sich bei Treffern', 'Less HP = more damage (up to +50%), heals on hit');
reg('class.RANGER.special', 'Pfeile verlangsamen, Fernschüsse (weit weg) +40% Schaden', 'Arrows slow, long-range shots +40% damage');
reg('class.PALADIN.special', 'Jeder 3. Hammerschlag betäubt, regeneriert langsam Leben', 'Every 3rd hammer hit stuns, slowly regenerates HP');
// ---- 2.0.0: neue Kämpfer
reg('class.MONK.name', 'Mönch', 'Monk');
reg('class.MONK.role', 'Faust-Kombo & Ausweichen', 'Fist Combo & Dodge');
reg('class.MONK.desc', 'Blitzschnelle Faustschläge, jeder 4. schickt eine Chi-Welle. Flugtritt [Q], Hundert Fäuste [E].', 'Lightning-fast punches, every 4th sends a chi wave. Flying Kick [Q], Hundred Fists [E].');
reg('class.MONK.special', 'Weicht 20% aller Treffer aus; jeder 4. Schlag ist eine Chi-Welle', 'Dodges 20% of all hits; every 4th punch is a chi wave');
reg('ab.MONK.atk', 'Sehr kurze, sehr schnelle Fäuste; 4. Schlag: Chi-Welle', 'Very short, very fast punches; 4th hit: chi wave');
reg('ab.MONK.dash', 'Normaler Dash', 'Normal dash');
reg('ab.MONK.q', 'Flugtritt: fliegt nach vorne, trifft und betäubt alles', 'Flying Kick: flies forward, hits and stuns everything');
reg('ab.MONK.e', 'Hundert Fäuste: 4 s viel schneller, 50% Ausweichen', 'Hundred Fists: 4 s much faster, 50% dodge');
reg('class.ALCHEMIST.name', 'Alchemist', 'Alchemist');
reg('class.ALCHEMIST.role', 'Tränke werfen (über Wände)', 'Lobbed Potions (over walls)');
reg('class.ALCHEMIST.desc', 'Wirft Tränke im Bogen zum Mauszeiger: Feuer, Gift, Frost im Wechsel. Säurepfütze [Q], Riesentrank [E].', 'Lobs potions at the cursor: fire, poison, frost in turn. Acid Pool [Q], Giant Potion [E].');
reg('class.ALCHEMIST.special', 'Tränke fliegen über Wände; jeder 5. ist groß; Heiltränke +50%', 'Potions fly over walls; every 5th is big; health potions +50%');
reg('ab.ALCHEMIST.atk', 'Trank zum Zeiger: Feuer → Gift → Frost', 'Potion at cursor: fire → poison → frost');
reg('ab.ALCHEMIST.dash', 'Normaler Dash', 'Normal dash');
reg('ab.ALCHEMIST.q', 'Säurepfütze: 5 s Schaden + Gift', 'Acid Pool: 5 s damage + poison');
reg('ab.ALCHEMIST.e', 'Riesentrank: 6 s +40% Schaden, −30% erlittener Schaden', 'Giant Potion: 6 s +40% damage, −30% damage taken');
reg('class.CRYOMANCER.name', 'Eismagierin', 'Cryomancer');
reg('class.CRYOMANCER.role', 'Einfrieren & Kontrolle', 'Freeze & Control');
reg('class.CRYOMANCER.desc', 'Eissplitter stapeln Kälte – bei 4 Stapeln friert der Gegner ein. Frostnova [Q], Schneesturm [E].', 'Ice shards stack chill – at 4 stacks the enemy freezes. Frost Nova [Q], Blizzard [E].');
reg('class.CRYOMANCER.special', 'Eingefrorene Gegner nehmen 50% mehr Schaden', 'Frozen enemies take 50% more damage');
reg('ab.CRYOMANCER.atk', 'Eissplitter: +1 Kälte, bei 4 einfrieren', 'Ice shard: +1 chill, freeze at 4');
reg('ab.CRYOMANCER.dash', 'Normaler Dash', 'Normal dash');
reg('ab.CRYOMANCER.q', 'Frostnova: friert alle in der Nähe ein', 'Frost Nova: freezes everything nearby');
reg('ab.CRYOMANCER.e', 'Schneesturm: 5 s Zone, Schaden + Kälte', 'Blizzard: 5 s zone, damage + chill');
reg('class.SUMMONER.name', 'Totenbeschwörer', 'Necromancer');
reg('class.SUMMONER.role', 'Schießt nicht – beschwört und verschmilzt Diener', 'Never shoots – summons and merges minions');
reg('class.SUMMONER.desc', 'Linksklick beschwört Skelett-Diener. [Q] verschmilzt je 2 gleiche zu einem stärkeren (Level +1). Seelenexplosion [E].', 'Left click summons skeleton minions. [Q] merges every 2 equal ones into a stronger one (level +1). Soul Blast [E].');
reg('class.SUMMONER.special', 'Diener stehen nach dem Tod wieder auf, besiegte Gegner werden manchmal zu Dienern', 'Minions rise again after dying, slain foes sometimes become minions');
reg('ab.SUMMONER.atk', 'Beschwören: alle 10 s ein Diener an der Maus-Stelle (Wellen-Modus: dauernd)', 'Summon: a minion at the cursor every 10 s (Wave Mode: rapid)');
reg('ab.SUMMONER.dash', 'Normaler Dash', 'Normal dash');
reg('ab.SUMMONER.q', 'Verschmelzen: je 2 gleiche Diener → 1 mit Level +1', 'Merge: every 2 equal minions → 1 with level +1');
reg('ab.SUMMONER.e', 'Seelenexplosion: Diener explodieren und heilen dich', 'Soul Blast: minions explode and heal you');
// ---- 2.0.0: neue Gegner
reg('enemy.SPIDER', 'Spinne', 'Spider');
reg('enemy.GOLEM', 'Steingolem', 'Stone Golem');
reg('enemy.MUSHROOM', 'Giftpilz', 'Toadstool');
reg('enemy.BAT', 'Fledermaus', 'Bat');
reg('enemy.FROST_MAGE', 'Frostmagier', 'Frost Mage');
reg('enemy.SHIELD_KNIGHT', 'Schildritter', 'Shield Knight');
reg('ability.SPIDER', 'Läuft im Zickzack und spuckt Netze (Ziel-Linie) – getroffen bist du langsamer.', 'Zigzags and spits webs (aim line) – getting hit slows you.');
reg('ability.GOLEM', 'Steinhaut: halber Schaden bis 50% HP. Kaum zu schubsen. Stampft – brauner Kreis = weg da!', 'Stoneskin: half damage until 50% HP. Hard to push. Stomps – brown circle = move!');
reg('ability.MUSHROOM', 'Stößt Sporenwolken aus, die vergiften, und platzt beim Tod in eine Wolke.', 'Puffs poisonous spore clouds and bursts into one when it dies.');
reg('ability.BAT', 'Kommt zu dritt, flattert, stürzt zu und fliegt weg. Ihr Biss heilt sie.', 'Comes in threes, flutters, dives in and flies off. Its bite heals it.');
reg('ability.FROST_MAGE', 'Hält Abstand, 3 Eissplitter (verlangsamen), gibt Verbündeten einen Eisschild.', 'Keeps distance, 3 ice shards (slow), gives allies an ice shield.');
reg('ability.SHIELD_KNIGHT', 'Schild vorne blockt 80% – dreht sich langsam, also lauf hinter ihn! Schildstoß.', 'Front shield blocks 80% – turns slowly, so get behind him! Shield bash.');
reg('draft.all_maxed', 'Alles ausgebaut!', 'Everything maxed!');
reg('merchant.maxed', 'Schon voll ausgebaut', 'Already maxed');
// ---- 2.3.0: Welten
reg('world.label', 'Welt', 'World');
reg('world.title', 'Welt wählen', 'Choose a world');
reg('world.sub', 'Jede Welt hat eigene Monster, einen eigenen Boss und eigene Fähigkeiten. Gewinne eine Welt, um die nächste freizuschalten.', 'Every world has its own monsters, boss and abilities. Win a world to unlock the next one.');
reg('world.VAULT', 'Chronos-Gewölbe', 'Chronos Vault');
reg('world.LAVA', 'Lava-Welt', 'Lava World');
reg('world.DEAD', 'Welt der Toten', 'World of the Dead');
reg('world.VAULT.desc', 'Das alte Gewölbe: Schleime, Skelette, Orks, Golems und der Zeitwächter Malakor.', 'The old vault: slimes, skeletons, orcs, golems and the time warden Malakor.');
reg('world.LAVA.desc', 'Glühende Höhlen voller Feuer: brennende Pfützen, Feuerteufel, Meteore und der Glutfürst Ignar.', 'Glowing caves full of fire: burning pools, imps, meteors and Ignar the Ember Lord.');
reg('world.DEAD.desc', 'Gräber und Nebel: Zombies, die wieder aufstehen, unsichtbare Irrlichter und Morwen, die Königin der Toten.', 'Graves and mist: zombies that rise again, invisible wisps and Morwen, Queen of the Dead.');
reg('world.boss', 'Boss', 'Boss');
reg('world.normal', 'Normale Stärke', 'Normal strength');
reg('world.harder', 'Stärker', 'Stronger');
reg('world.dmg', 'Schaden', 'damage');
reg('world.gold', 'Lobby-Gold', 'Lobby gold');
reg('world.chosen', '✔ Ausgewählt', '✔ Selected');
reg('world.choose', 'Klicken zum Auswählen', 'Click to select');
reg('world.unlock_win', 'Gewinne in %s', 'Win in %s');
reg('world.or_buy', 'oder kaufen:', 'or buy:');
reg('world.need_prev', 'Zuerst die vorherige Welt freischalten', 'Unlock the previous world first');
reg('world.unlocked', 'Neue Welt freigeschaltet: %s!', 'New world unlocked: %s!');
reg('world.FOREST', 'Grasland', 'Grasslands');
reg('world.CASTLE', 'Verlassenes Schloss', 'Abandoned Castle');
reg('world.FOREST.desc', 'Draußen im Grünen: Wiesen, Bäume und Blumen – mit Wildschweinen, Bienen, Goblins und dem Uralten Baum Eldoran.', 'Out in the green: meadows, trees and flowers – with boars, bees, goblins and the Ancient Tree Eldoran.');
reg('world.CASTLE.desc', 'Staubige Säle voller kaputter Möbel: lebende Rüstungen, Spukbücher, falsche Truhen und Graf Varos.', 'Dusty halls full of broken furniture: living armour, haunted books, fake chests and Count Varos.');
reg('enemy.BOAR', 'Wildschwein', 'Boar');
reg('enemy.BEE', 'Riesenbiene', 'Giant Bee');
reg('enemy.GOBLIN', 'Goblin', 'Goblin');
reg('enemy.PIXIE', 'Waldfee', 'Pixie');
reg('enemy.TREANT', 'Baumwächter', 'Treant');
reg('enemy.MOSS_TROLL', 'Moostroll', 'Moss Troll');
reg('enemy.BOSS_ELDORAN', 'Eldoran, der Uralte Baum', 'Eldoran, the Ancient Tree');
reg('enemy.RAT', 'Ratte', 'Rat');
reg('enemy.BOOK', 'Spukbuch', 'Haunted Book');
reg('enemy.POLTERGEIST', 'Poltergeist', 'Poltergeist');
reg('enemy.MIMIC', 'Mimik', 'Mimic');
reg('enemy.GARGOYLE', 'Wasserspeier', 'Gargoyle');
reg('enemy.ARMOR', 'Lebende Rüstung', 'Living Armour');
reg('enemy.BOSS_VAROS', 'Graf Varos, der Vampirfürst', 'Count Varos, the Vampire Lord');
reg('ability.BOAR', 'Scharrt (breite Linie) und stürmt geradeaus los. Prallt er gegen eine Wand, ist er kurz betäubt.', 'Paws the ground (wide line) and charges straight. Hitting a wall stuns it.');
reg('ability.BEE', 'Kommt zu zweit, schwirrt um dich und sticht im Vorbeiflug – Gift.', 'Comes in pairs, buzzes around you and stings in passing – poison.');
reg('ability.GOBLIN', 'Zielt (Linie) und wirft Speere. Verletzt rennt er weg.', 'Aims (line) and throws spears. Runs away when hurt.');
reg('ability.PIXIE', 'Heilt verletzte Monster (grüner Strahl) und flieht – zuerst besiegen!', 'Heals hurt monsters (green beam) and flees – defeat it first!');
reg('ability.TREANT', 'Langsam. Wurzeln brechen unter dir hervor und halten dich fest.', 'Slow. Roots burst from the ground beneath you and hold you.');
reg('ability.MOSS_TROLL', 'Heilt sich ständig (grünes Plus) – außer er brennt oder wird dauernd getroffen. Keulenschlag.', 'Keeps healing (green plus) – unless burning or hit constantly. Club slam.');
reg('ability.BOSS_ELDORAN', 'Wurzelreihen, Blattspirale, ruft Bienen; ab 50% heilt er sich und schießt Dornenringe.', 'Root lines, leaf spiral, summons bees; below 50% heals itself and fires thorn rings.');
reg('ability.RAT', 'Kommt zu viert, schnell und flink.', 'Comes in fours, fast and nimble.');
reg('ability.BOOK', 'Flattert auf Abstand und schießt einen Fächer aus Seiten.', 'Flutters at a distance and fires a fan of pages.');
reg('ability.POLTERGEIST', 'Wirft Stühle, Fässer und Kisten auf deine Position (Kreis).', 'Throws chairs, barrels and crates at your position (circle).');
reg('ability.MIMIC', 'Sieht aus wie eine Truhe – bis du nah kommst. Dann beißt sie zu!', 'Looks like a chest – until you get close. Then it bites!');
reg('ability.GARGOYLE', 'Aus Stein unverwundbar. Erwacht, wenn du nah bist, jagt dich 4 s und versteinert wieder.', 'Invulnerable as stone. Wakes when you are close, hunts you for 4 s, then turns to stone again.');
reg('ability.ARMOR', 'Zielt (Linie) und wirft ihr Schwert wie einen Bumerang – es kommt zurück!', 'Aims (line) and throws its sword like a boomerang – it comes back!');
reg('ability.BOSS_VAROS', 'Blutkugeln (heilen ihn), Fledermaus-Sturzflug (breite Linie), Ratten; ab 50% Blutregen.', 'Blood orbs (heal him), bat dive (wide line), rats; below 50% blood rain.');
reg('enemy.LAVA_SLIME', 'Magmaschleim', 'Magma Slime');
reg('enemy.SALAMANDER', 'Salamander', 'Salamander');
reg('enemy.FIRE_SKULL', 'Flammenschädel', 'Flame Skull');
reg('enemy.IMP', 'Feuerteufel', 'Imp');
reg('enemy.MAGMA_GOLEM', 'Lavagolem', 'Magma Golem');
reg('enemy.ASH_PRIEST', 'Aschepriester', 'Ash Priest');
reg('enemy.BOSS_IGNAR', 'Ignar, der Glutfürst', 'Ignar, the Ember Lord');
reg('enemy.ZOMBIE', 'Zombie', 'Zombie');
reg('enemy.GHOUL', 'Ghul', 'Ghoul');
reg('enemy.WISP', 'Irrlicht', 'Wisp');
reg('enemy.BONE_MAGE', 'Knochenmagier', 'Bone Mage');
reg('enemy.BANSHEE', 'Banshee', 'Banshee');
reg('enemy.GRAVE_KNIGHT', 'Grabritter', 'Grave Knight');
reg('enemy.BOSS_MORWEN', 'Morwen, Königin der Toten', 'Morwen, Queen of the Dead');
reg('ability.LAVA_SLIME', 'Hüpft heran und lässt brennende Pfützen zurück – nicht hineintreten!', 'Hops towards you and leaves burning pools – don’t step in!');
reg('ability.SALAMANDER', 'Sehr schnell. Bleibt stehen und speit einen Feuerkegel (Breite Linie).', 'Very fast. Stops and breathes a cone of fire (wide line).');
reg('ability.FIRE_SKULL', 'Kreist um dich, zielt kurz und stürzt sich durch dich hindurch – Feuerspur.', 'Circles you, aims briefly and dives through you – fire trail.');
reg('ability.IMP', 'Hält Abstand, wirft Feuerbälle (Brennen) und teleportiert sich weg.', 'Keeps distance, throws fireballs (burn) and teleports away.');
reg('ability.MAGMA_GOLEM', 'Stampft dorthin, wo du stehst, und hinterlässt Lava. Explodiert beim Tod!', 'Stomps where you stand and leaves lava. Explodes on death!');
reg('ability.ASH_PRIEST', 'Hält Abstand und ruft 3 Meteore auf dich herab.', 'Keeps distance and calls 3 meteors down on you.');
reg('ability.BOSS_IGNAR', 'Feueratem (folgt dir langsam), Meteorregen, Feuerring mit Lücke; ab 50% Lava-Ausbrüche und Feuerteufel.', 'Fire breath (slowly follows you), meteor rain, fire ring with a gap; below 50% lava eruptions and imps.');
reg('ability.ZOMBIE', 'Langsam und zäh. Sein Griff verlangsamt dich. Steht manchmal wieder auf!', 'Slow and tough. Its grab slows you. Sometimes rises again!');
reg('ability.GHOUL', 'Schnell, springt dich an (Linie) und heilt sich beim Biss.', 'Fast, leaps at you (line) and heals when it bites.');
reg('ability.WISP', 'Wird abwechselnd unsichtbar – dann treffen Angriffe nicht. Seelenkugeln folgen dir.', 'Turns invisible now and then – attacks miss. Its soul orbs follow you.');
reg('ability.BONE_MAGE', 'Zielt (Linie) und schießt einen Knochenspeer durch alles. Erweckt Zombies.', 'Aims (line) and fires a bone spear through everything. Raises zombies.');
reg('ability.BANSHEE', 'Schwebt heran und schreit: großer Kreis, verlangsamt dich stark.', 'Floats in and screams: big circle, slows you a lot.');
reg('ability.GRAVE_KNIGHT', 'Schwerer Schwerthieb nach vorne. Steht nach dem ersten Tod immer wieder auf!', 'Heavy sword slash ahead. Always rises again after its first death!');
reg('ability.BOSS_MORWEN', 'Seelenspirale, Lebensentzug (Sichtlinie brechen!), ruft Zombies; ab 50% Teleport und Seelenringe.', 'Soul spiral, life drain (break line of sight!), summons zombies; below 50% teleports and soul rings.');
reg('lex.page', 'Seite', 'Page');
reg('hud.interact_shop', '[F] Händler betreten', '[F] Enter merchant');
reg('merchant.title', 'HÄNDLER', 'MERCHANT');
reg('merchant.safe', 'Hier drin bist du sicher – Gegner kommen nicht durch die Tür.', 'You are safe in here – enemies can\'t get through the door.');
reg('merchant.have', 'Hast du', 'You have');
reg('merchant.sold', 'GEKAUFT', 'SOLD');
reg('merchant.potion', 'Heiltrank +40%', 'Potion +40%');
reg('merchant.reroll', 'Neu würfeln', 'Reroll');
reg('merchant.leave', 'Verlassen [F / ESC]', 'Leave [F / ESC]');
reg('merchant.rerolled', 'Neues Angebot!', 'New offers!');
reg('merchant.full_hp', 'Leben ist schon voll!', 'HP is already full!');
reg('hud.floor', 'Ebene', 'Floor');
reg('hud.level', 'Stufe', 'Lv.');
reg('hud.gold', 'Gold', 'Gold');
reg('hud.score', 'Punkte', 'Score');
reg('hud.combo', 'Kombo', 'Combo');
reg('hud.boss_name', 'Malakor, der Chronos-Wächter', 'Malakor, Warden of Chronos');
reg('hud.boss_phase2', 'PHASE II: CHRONOS-ÜBERLADUNG', 'PHASE II: CHRONOS OVERLOAD');
reg('hud.interact_chest', '[F] Schatztruhe öffnen', '[F] Open Treasure Chest');
reg('hud.interact_shrine', '[F] Heilschrein nutzen (25 Gold -> +45 HP)', '[F] Use Healing Shrine (25 Gold -> +45 HP)');
reg('hud.interact_altar', '[F] Relikt-Altar aktivieren (40 Gold -> Upgrade)', '[F] Activate Relic Altar (40 Gold -> Upgrade)');
reg('hud.interact_portal', '[F] Portal zur nächsten Ebene betreten', '[F] Enter Portal to Next Floor');
reg('hud.not_enough_gold', 'Nicht genug Gold (%d benötigt, %d vorhanden)', 'Not enough gold (%d needed, you have %d)');
reg('hud.portal_locked', 'Besiege den Wächter/alle Gegner im Zielraum!', 'Defeat the Guardian / Room enemies first!');
reg('hud.muted', 'TON AUS [M]', 'MUTED [M]');
reg('hud.seed', 'Seed', 'Seed');
reg('hud.upgrades', 'Relikte', 'Relics');
reg('hud.achievement', 'ERFOLG FREIGESCHALTET', 'ACHIEVEMENT UNLOCKED');
reg('hud.map_legend', 'Blau: Start  |  Gold: Schatz  |  Grün: Schrein  |  Rot: Boss / Portal  |  Holztür: Händler',
  'Blue: Start  |  Gold: Treasure  |  Green: Shrine  |  Red: Boss / Portal  |  Wooden door: Merchant');
reg('hud.map_shop', 'Händler', 'Merchant');
reg('wave.wave', 'Welle', 'Wave');
reg('elite.swift', 'FLINK', 'SWIFT');
reg('elite.armored', 'GEPANZERT', 'ARMORED');
reg('elite.explosive', 'EXPLOSIV', 'EXPLOSIVE');
reg('elite.regen', 'HEILEND', 'REGENERATING');
reg('elite.champion', 'ANFÜHRER', 'CHAMPION');
reg('wave.boss_wave', 'BOSS-WELLE', 'BOSS WAVE');
reg('wave.cleared', 'Welle %d geschafft!', 'Wave %d cleared!');
reg('wave.next', 'Nächste Welle in', 'Next wave in');
reg('wave.first', 'Die Gegner kommen in', 'Enemies arrive in');
reg('wave.left', 'Gegner übrig', 'Enemies left');
reg('wave.to_shop', 'Gleich geht es zum Händler …', 'Off to the merchant …');
reg('wave.mode', 'Wellen-Modus', 'Wave Mode');
reg('wave.best', 'Rekord', 'Best');
reg('wave.reached', 'Erreichte Welle', 'Wave Reached');
reg('wave.new_best', 'Neuer Rekord!', 'New record!');
reg('wave.shop_hint', 'Wenn du den Laden verlässt, startet Welle %d.', 'When you leave the shop, wave %d starts.');

reg('intro.developed_by', 'Entwickelt durch', 'Developed by');
reg('intro.published_by', 'Veröffentlicht durch', 'Published by');
reg('intro.skip', 'Beliebige Taste oder Klick zum Überspringen', 'Press any key or click to skip');

reg('draft.title', 'STUFENAUFSTIEG! WÄHLE EINE VERBESSERUNG', 'LEVEL UP! CHOOSE AN UPGRADE');
reg('draft.altar_title', 'URALTER ALTAR: WÄHLE EIN RELIKT', 'ANCIENT ALTAR: CHOOSE A RELIC');
reg('draft.hint', 'Klicke auf eine Karte oder drücke [1], [2], [3]', 'Click a card or press [1], [2], [3]');

reg('pause.title', 'SPIEL PAUSIERT', 'GAME PAUSED');
reg('pause.resume', 'Fortsetzen [ESC]', 'Resume [ESC]');
reg('pause.restart', 'Neuer Run (gleiche Klasse)', 'New Run (Same Class)');
reg('pause.menu', 'Zurück zum Hauptmenü', 'Return to Main Menu');

reg('end.victory', 'SIEG! DER CHRONOS-WÄCHTER IST GEFALLEN!', 'VICTORY! THE WARDEN OF CHRONOS FELL!');
reg('end.gameover', 'NIEDERLAGE IM LABYRINTH', 'FALLEN IN THE LABYRINTH');
reg('end.play_again', 'Erneut spielen', 'Play Again');
reg('end.menu', 'Hauptmenü', 'Main Menu');
reg('end.duration', 'Zeit', 'Duration');
reg('end.kills', 'Besiegte Gegner', 'Enemies Slain');
reg('end.damage', 'Verursachter Schaden', 'Damage Dealt');
reg('end.max_combo', 'Höchste Kombo', 'Peak Combo');
reg('end.floor_reached', 'Erreichte Ebene', 'Floor Reached');

reg('hs.title', 'BESTENLISTE & ERFOLGE', 'HALL OF FAME & ACHIEVEMENTS');
reg('hs.empty', 'Noch keine abgeschlossenen Runs gespeichert.', 'No completed runs recorded yet.');
reg('hs.achievements', 'Erfolge', 'Achievements');
reg('hs.back', 'Zurück [ESC]', 'Back [ESC]');

reg('help.title', 'STEUERUNG, KAMPFSYSTEM & INFORMATIK-ARCHITEKTUR', 'CONTROLS, COMBAT & CS ARCHITECTURE');
reg('help.back', 'Zurück [ESC]', 'Back [ESC]');

reg('rarity.COMMON', 'Gewöhnlich', 'Common');
reg('rarity.RARE', 'Selten', 'Rare');
reg('rarity.EPIC', 'Episch', 'Epic');
reg('rarity.LEGENDARY', 'Legendär', 'Legendary');

CH.I18n = {
  lang: 'DE',
  t(key) {
    const map = this.lang === 'DE' ? I18N_DE : I18N_EN;
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : key;
  },
  fmt(key, ...args) {
    let i = 0;
    return this.t(key).replace(/%d/g, () => String(args[i++]));
  },
  toggle() { this.lang = this.lang === 'DE' ? 'EN' : 'DE'; },
  isDe() { return this.lang === 'DE'; },
};

// ---------------------------------------------------------------------------
// Event-Bus (Observer)
// ---------------------------------------------------------------------------
class EventBus {
  constructor() { this.listeners = []; }
  subscribe(fn) { this.listeners.push(fn); }
  publish(type, data) {
    const ev = Object.assign({ type }, data || {});
    for (const l of this.listeners) l(ev);
  }
}
CH.EventBus = EventBus;

// ---------------------------------------------------------------------------
// Eingabe: Tastatur & Maus (Taste = KeyboardEvent.code)
// ---------------------------------------------------------------------------
class Input {
  constructor() {
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysPressedBuffer = new Set();
    this.mouseDown = new Set();
    this.mousePressed = new Set();
    this.mousePressedBuffer = new Set();
    this.typedChars = [];
    this.mouseX = CH.Config.LOGICAL_WIDTH / 2;
    this.mouseY = CH.Config.LOGICAL_HEIGHT / 2;
    this.offsetX = 0; this.offsetY = 0; this.scale = 1;
  }

  static normalize(code) {
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
    if (code === 'Numpad1') return 'Digit1';
    if (code === 'Numpad2') return 'Digit2';
    if (code === 'Numpad3') return 'Digit3';
    if (code === 'NumpadEnter') return 'Enter';
    return code;
  }

  beginFrame() {
    this.keysPressed = this.keysPressedBuffer;
    this.keysPressedBuffer = new Set();
    this.mousePressed = this.mousePressedBuffer;
    this.mousePressedBuffer = new Set();
  }

  isKeyDown(c) { return this.keysDown.has(c); }
  wasKeyPressed(c) { return this.keysPressed.has(c); }
  isMouseDown(b) { return this.mouseDown.has(b); }
  wasMousePressed(b) { return this.mousePressed.has(b); }
  wasAnyInputPressed() { return this.keysPressed.size > 0 || this.mousePressed.size > 0; }
  pollTypedChar() { return this.typedChars.length ? this.typedChars.shift() : null; }
  clearTypedChars() { this.typedChars.length = 0; }

  clearAllInputs() {
    this.keysDown.clear(); this.keysPressed.clear(); this.keysPressedBuffer.clear();
    this.mouseDown.clear(); this.mousePressed.clear(); this.mousePressedBuffer.clear();
    this.typedChars.length = 0;
  }

  setRenderTransform(ox, oy, s) { this.offsetX = ox; this.offsetY = oy; this.scale = Math.max(0.01, s); }

  updateMouse(clientX, clientY, rect) {
    const lx = (clientX - rect.left - this.offsetX) / this.scale;
    const ly = (clientY - rect.top - this.offsetY) / this.scale;
    this.mouseX = CH.clamp(lx, 0, CH.Config.LOGICAL_WIDTH);
    this.mouseY = CH.clamp(ly, 0, CH.Config.LOGICAL_HEIGHT);
  }

  onKeyDown(e) {
    const code = Input.normalize(e.code);
    if (!this.keysDown.has(code)) this.keysPressedBuffer.add(code);
    this.keysDown.add(code);
    let ch = null;
    if (e.key === 'Backspace') ch = '\b';
    else if (e.key === 'Enter') ch = '\n';
    else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) ch = e.key;
    if (ch !== null && this.typedChars.length < 32) this.typedChars.push(ch);
  }

  onKeyUp(e) { this.keysDown.delete(Input.normalize(e.code)); }

  onMouseDown(btn) {
    if (!this.mouseDown.has(btn)) this.mousePressedBuffer.add(btn);
    this.mouseDown.add(btn);
  }

  onMouseUp(btn) { this.mouseDown.delete(btn); }
}
Input.BUTTON1 = 1;
Input.BUTTON3 = 3;
CH.Input = Input;

// ---------------------------------------------------------------------------
// Speicherstand im Browser (localStorage)
// ---------------------------------------------------------------------------
class SaveManager {
  constructor(storageKey = 'chronos-descent-save-v1') {
    this.key = storageKey;
    this.highscores = [];
    this.achievements = new Set();
    this.language = 'DE';
    this.muted = false;
    this.stats = SaveManager.emptyStats();
    this.meta = CH.Meta ? CH.Meta.emptyMeta() : {};
    this.lastReward = null;
    this.pixelMode = 0;
    this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) {
        // Standardsprache aus dem Browser ableiten
        const nav = (navigator.language || 'de').toLowerCase();
        this.language = nav.startsWith('de') ? 'DE' : 'EN';
        return;
      }
      const d = JSON.parse(raw);
      this.language = d.language === 'EN' ? 'EN' : 'DE';
      this.muted = !!d.muted;
      this.achievements = new Set(Array.isArray(d.achievements) ? d.achievements : []);
      this.stats = Object.assign(SaveManager.emptyStats(), d.stats || {});
      this.highscores = Array.isArray(d.highscores) ? d.highscores.filter(h => h && typeof h.score === 'number') : [];
      if (CH.Meta) this.meta = CH.Meta.sanitize(d.meta);
      this.pixelMode = [0, 1, 2].includes(d.pixelMode) ? d.pixelMode : 0;
      this.sortAndTrim();
    } catch (e) {
      // Beschädigter Speicher oder privater Modus – Spiel läuft trotzdem
    }
  }

  save() {
    try {
      window.localStorage.setItem(this.key, JSON.stringify({
        language: this.language,
        muted: this.muted,
        achievements: [...this.achievements],
        highscores: this.highscores,
        stats: this.stats,
        meta: this.meta,
        pixelMode: this.pixelMode,
      }));
    } catch (e) { /* ignorieren */ }
  }

  static emptyStats() {
    return {
      runs: 0, wins: 0, deaths: 0, abandoned: 0, playTime: 0, kills: 0, killsByType: {}, bossKills: 0,
      damageDealt: 0, damageTaken: 0, hitsTaken: 0, goldCollected: 0, chestsOpened: 0, shrinesUsed: 0, altarsUsed: 0,
      levelUps: 0, upgradesChosen: 0, potions: 0, shieldOrbs: 0, attacks: 0, crits: 0, dashes: 0, skillsQ: 0, skillsE: 0,
      portalsUsed: 0, bestScore: 0, highestLevel: 0, highestFloor: 0, maxCombo: 0, fastestWin: 0,
      perClass: {}, perDifficulty: {},
    };
  }

  /** Fügt einen beendeten oder abgebrochenen Run zur Gesamtstatistik hinzu. */
  addRunStats(session, outcome) {
    const st = this.stats, rs = session.stats, p = session.player;
    const win = outcome === 'WIN';
    st.runs++;
    if (win) st.wins++; else if (outcome === 'DEATH') st.deaths++; else st.abandoned++;
    st.playTime += session.runDurationSeconds;
    st.kills += session.totalKills;
    for (const [k, v] of Object.entries(rs.killsByType)) st.killsByType[k] = (st.killsByType[k] || 0) + v;
    st.bossKills += rs.bossKills;
    st.damageDealt += session.totalDamageDealt;
    for (const k of ['damageTaken', 'hitsTaken', 'goldCollected', 'shrinesUsed', 'altarsUsed', 'levelUps', 'upgradesChosen',
      'potions', 'shieldOrbs', 'attacks', 'crits', 'dashes', 'skillsQ', 'skillsE', 'portalsUsed']) st[k] += rs[k];
    st.chestsOpened += session.chestsOpened;
    const score = win || outcome === 'DEATH' ? p.score : 0;
    st.bestScore = Math.max(st.bestScore, score);
    st.highestLevel = Math.max(st.highestLevel, p.level);
    st.highestFloor = Math.max(st.highestFloor, session.currentFloor);
    st.maxCombo = Math.max(st.maxCombo, p.maxCombo);
    if (win && (st.fastestWin === 0 || session.runDurationSeconds < st.fastestWin)) st.fastestWin = session.runDurationSeconds;
    const pc = st.perClass[p.heroClass.id] || (st.perClass[p.heroClass.id] = { runs: 0, wins: 0, bestScore: 0, bestFloor: 0, kills: 0 });
    pc.runs++; if (win) pc.wins++;
    pc.bestScore = Math.max(pc.bestScore, score);
    pc.bestFloor = Math.max(pc.bestFloor, session.currentFloor);
    pc.kills += session.totalKills;
    const pd = st.perDifficulty[session.difficulty.name] || (st.perDifficulty[session.difficulty.name] = { runs: 0, wins: 0, bestScore: 0 });
    pd.runs++; if (win) pd.wins++;
    pd.bestScore = Math.max(pd.bestScore, score);
    // Gold für den Shop gutschreiben
    if (CH.Meta) {
      const r = CH.Meta.runReward(session, outcome);
      if (outcome === 'WIN') session.unlockedWorld = CH.Meta.onWin(this.meta, session.worldId);
      this.meta.coins += r.total;
      this.meta.coinsEarnedTotal = (this.meta.coinsEarnedTotal || 0) + r.total;
      session.reward = r;
      this.lastReward = r;
      if (session.waveMode) {
        const bw = (typeof this.meta.bestWave === 'object' && this.meta.bestWave) || (this.meta.bestWave = {});
        session.prevBestWave = bw[session.worldId] || 0;
        bw[session.worldId] = Math.max(session.prevBestWave, session.wavesCleared || 0);
      }
    }
    this.save();
  }

  /** Setzt den gesamten Fortschritt zurück (Gold, Kämpfer, Statistik, Bestenliste, Erfolge). Sprache und Ton bleiben. */
  resetProgress() {
    this.highscores = [];
    this.achievements = new Set();
    this.stats = SaveManager.emptyStats();
    this.meta = CH.Meta.emptyMeta();
    this.save();
  }

  recordRun(score, heroClass, difficulty, floorReached, kills, durationSeconds, victory, seed) {
    const d = new Date();
    const ts = `${d.getFullYear()}-${CH.pad2(d.getMonth() + 1)}-${CH.pad2(d.getDate())} ${CH.pad2(d.getHours())}:${CH.pad2(d.getMinutes())}`;
    this.highscores.push({ score, heroClass, difficulty, floorReached, kills, durationSeconds, victory, seed: String(seed), timestamp: ts });
    this.sortAndTrim();
    this.save();
  }

  unlockAchievement(id) {
    if (!id || this.achievements.has(id)) return false;
    this.achievements.add(id);
    this.save();
    return true;
  }

  isAchievementUnlocked(id) { return this.achievements.has(id); }
  setLanguage(l) { this.language = l; this.save(); }
  setMuted(m) { this.muted = m; this.save(); }

  sortAndTrim() {
    this.highscores.sort((a, b) => b.score - a.score);
    if (this.highscores.length > 10) this.highscores.length = 10;
  }
}
CH.SaveManager = SaveManager;
