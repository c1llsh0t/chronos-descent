/*
 * Spielobjekte: Heldenklassen, Gegnertypen, Upgrades, Erfolge, Statuseffekte,
 * Spieler, Gegner, Projektile, Beute, interaktive Objekte und Gegner-KI.
 */
'use strict';
(function () {
  const CH = window.CH;
  const { Vec, rgb, Config } = CH;

  // -------------------------------------------------------------------------
  // Statische Daten
  // -------------------------------------------------------------------------
  const HeroClass = {};
  function hero(id, baseHp, baseSpeed, baseDamage, attackCooldown, baseCritChance, baseMaxShield, skillQCooldown, skillECooldown, primary, accent) {
    // Q und E brauchen bei allen Kämpfern 50% länger, bis man sie wieder drücken kann (2.8.2)
    skillQCooldown = Math.round(skillQCooldown * 1.5 * 10) / 10;
    skillECooldown = Math.round(skillECooldown * 1.5 * 10) / 10;
    HeroClass[id] = {
      id, baseHp, baseSpeed, baseDamage, attackCooldown, baseCritChance, baseMaxShield, skillQCooldown, skillECooldown,
      primaryColor: primary, accentColor: accent,
      displayName() { return CH.I18n.t('class.' + id + '.name'); },
      role() { return CH.I18n.t('class.' + id + '.role'); },
      description() { return CH.I18n.t('class.' + id + '.desc'); },
    };
  }
  hero('VANGUARD', 100, 205, 19, 0.34, 0.14, 30, 4.5, 11.0, rgb(72, 168, 255), rgb(190, 232, 255));
  hero('ARCANIST', 88, 198, 26, 0.72, 0.16, 10, 4.0, 12.0, rgb(174, 96, 255), rgb(102, 240, 255));
  hero('SHADOWBLADE', 95, 252, 6.5, 0.19, 0.28, 0, 3.5, 10.0, rgb(58, 228, 168), rgb(210, 255, 120));
  // Seltene Kämpfer (Web-Version 1.5.0): im Shop kaufbar, einer ist am Anfang gratis
  hero('BARBARIAN', 135, 205, 30, 0.50, 0.12, 0, 6.0, 13.0, rgb(196, 92, 52), rgb(255, 192, 112));
  hero('RANGER', 95, 238, 20, 0.33, 0.22, 0, 6.5, 9.0, rgb(86, 166, 72), rgb(222, 255, 150));
  hero('PALADIN', 120, 196, 28, 0.4, 0.10, 25, 6.0, 15.0, rgb(226, 194, 104), rgb(255, 250, 210));
  // Neu in 2.0.0-web: vier Kämpfer mit ganz eigenen Mechaniken
  hero('MONK', 102, 228, 6.5, 0.16, 0.18, 0, 5.0, 12.0, rgb(232, 140, 48), rgb(255, 232, 150));
  hero('ALCHEMIST', 105, 210, 26, 0.62, 0.12, 10, 7.0, 14.0, rgb(96, 186, 84), rgb(255, 128, 220));
  hero('CRYOMANCER', 110, 202, 27, 0.36, 0.14, 20, 8.0, 16.0, rgb(78, 160, 245), rgb(214, 246, 255));
  hero('SUMMONER', 115, 204, 26, 0.42, 0.10, 15, 3.0, 16.0, rgb(84, 70, 108), rgb(140, 255, 170));
  CH.HeroClass = HeroClass;
  CH.HERO_CLASSES = ['VANGUARD', 'ARCANIST', 'SHADOWBLADE', 'BARBARIAN', 'RANGER', 'PALADIN', 'MONK', 'ALCHEMIST', 'CRYOMANCER', 'SUMMONER'].map(id => HeroClass[id]);

  const EnemyType = {};
  function etype(id, baseHp, baseSpeed, contactDamage, radius, xpReward, scoreReward, color, isBoss) {
    EnemyType[id] = { id, baseHp, baseSpeed, contactDamage, radius, xpReward, scoreReward, color, isBoss };
  }
  etype('SLIME', 36, 108, 12, 14, 14, 15, rgb(86, 224, 118), false);
  etype('ELDER_SLIME', 76, 86, 17, 20, 24, 35, rgb(46, 185, 140), false);
  etype('SKELETON_ARCHER', 44, 105, 14, 14, 22, 28, rgb(224, 218, 195), false);
  etype('BERSERKER', 88, 96, 22, 18, 30, 42, rgb(235, 88, 68), false);
  etype('NECROMANCER', 68, 84, 16, 16, 36, 55, rgb(178, 84, 255), false);
  etype('BOSS_MALAKOR', 1400, 102, 24, 28, 150, 500, rgb(255, 58, 98), true);
  // Neu in 1.4.0-web: kamikaze-artiger Zünderkäfer und teleportierendes Zeitphantom
  etype('BOMBER', 34, 150, 10, 12, 18, 26, rgb(255, 150, 60), false);
  etype('WRAITH', 60, 118, 18, 15, 32, 46, rgb(110, 232, 220), false);
  // Neu in 2.0.0-web
  etype('SPIDER', 40, 150, 12, 13, 20, 26, rgb(132, 74, 170), false);
  etype('GOLEM', 170, 68, 26, 22, 44, 66, rgb(150, 140, 128), false);
  etype('MUSHROOM', 52, 78, 10, 15, 22, 30, rgb(214, 64, 70), false);
  etype('BAT', 20, 175, 9, 11, 10, 12, rgb(118, 88, 140), false);
  etype('FROST_MAGE', 58, 92, 12, 15, 32, 46, rgb(120, 200, 255), false);
  etype('SHIELD_KNIGHT', 112, 90, 18, 17, 36, 52, rgb(176, 180, 196), false);
  CH.EnemyType = EnemyType;

  const Rarity = {
    COMMON: { id: 'COMMON', color: rgb(176, 196, 222), weight: 55 },
    RARE: { id: 'RARE', color: rgb(86, 180, 255), weight: 30 },
    EPIC: { id: 'EPIC', color: rgb(188, 108, 255), weight: 12 },
    LEGENDARY: { id: 'LEGENDARY', color: rgb(255, 196, 62), weight: 5 },
  };
  CH.Rarity = Rarity;

  function upg(id, rarity, nameDe, nameEn, descDe, descEn) {
    return {
      id, rarity,
      name() { return CH.I18n.isDe() ? nameDe : nameEn; },
      description() { return CH.I18n.isDe() ? descDe : descEn; },
    };
  }
  const ALL_UPGRADES = [
    upg('POWER_STRIKE', Rarity.COMMON, 'Klingenstärke', 'Sharpened Edge', '+20% Grundschaden auf alle Angriffe.', '+20% base damage on all attacks.'),
    upg('SWIFT_STEP', Rarity.COMMON, 'Windstiefel', 'Zephyr Boots', '+12% Bewegungstempo & -15% Dash-Abklingzeit.', '+12% move speed & -15% dash cooldown.'),
    upg('VITAL_HEART', Rarity.COMMON, 'Titanenherz', 'Titanic Heart', '+30 Maximale HP und sofort +30 HP Heilung.', '+30 Max HP and heal +30 HP immediately.'),
    upg('RAPID_HANDS', Rarity.COMMON, 'Flinke Reflexe', 'Rapid Reflexes', '+18% Angriffsgeschwindigkeit.', '+18% attack speed.'),
    upg('AEGIS_WARD', Rarity.COMMON, 'Ägis-Barriere', 'Aegis Barrier', '+25 Maximaler Schild & schnellere Regeneration.', '+25 Max Shield & faster shield recharge.'),
    upg('CRIT_FOCUS', Rarity.RARE, 'Scharfer Fokus', 'Keen Precision', '+12% Kritische Trefferchance & +25% Krit-Schaden.', '+12% Crit Chance & +25% Crit Damage.'),
    upg('VAMPIRIC', Rarity.RARE, 'Blutpakt', 'Vampiric Pact', 'Heilt +4 HP bei jedem besiegten Gegner.', 'Heal +4 HP on every enemy kill.'),
    upg('CHRONOS_HASTE', Rarity.RARE, 'Chronos-Echo', 'Chronos Echo', '-22% Abklingzeit für [Q] und [E] Fähigkeiten.', '-22% cooldown for [Q] and [E] skills.'),
    upg('MULTISHOT', Rarity.EPIC, 'Doppelschlag', 'Twin Echo', '+1 zusätzliches Projektil bzw. +25% Nahkampf-Reichweite.', '+1 extra projectile or +25% melee reach.'),
    upg('CHAIN_LIGHTNING', Rarity.EPIC, 'Kettenblitz', 'Chain Lightning', 'Treffer springen mit Blitzschaden auf nahe Gegner über.', 'Hits arc lightning damage to nearby foes.'),
    upg('FROST_AURA', Rarity.RARE, 'Frostkranz', 'Frostbite Aura', 'Verlangsamt und verletzt Gegner in unmittelbarer Nähe.', 'Slows and damages enemies close to you.'),
    upg('RICOCHET', Rarity.RARE, 'Querschläger', 'Ricochet Rune', 'Projektile prallen von Wänden ab und durchschlagen +1 Ziel.', 'Projectiles bounce off walls and pierce +1 foe.'),
    upg('EXPLOSIVE_IMPACT', Rarity.EPIC, 'Arkane Detonation', 'Arcane Detonation', 'Kritische Treffer erzeugen eine Explosionswelle.', 'Critical hits trigger an AoE blast wave.'),
    upg('EXECUTIONER', Rarity.RARE, 'Henkersmal', "Executioner's Mark", '+40% Schaden gegen Gegner unter 40% HP.', '+40% damage against enemies below 40% HP.'),
    upg('CHRONO_OVERDRIVE', Rarity.LEGENDARY, 'Zeitüberladung', 'Chrono Overdrive', '+30% Schaden, +20% Tempo und +15% Krit-Chance!', '+30% damage, +20% speed and +15% crit chance!'),
    upg('PHOENIX_SOUL', Rarity.LEGENDARY, 'Phönixfunke', 'Phoenix Spark', 'Entzündet alle Angriffe, +40 Max HP & volle Heilung.', 'Ignites all attacks, +40 Max HP & full heal.'),
  ];
  // Nur für den Nekromanten: Verbesserungen für seine Diener
  const minionUpg = (id, r, nd, ne, dd, de) => { const u = upg(id, r, nd, ne, dd, de); u.hero = 'SUMMONER'; u.minion = true; return u; };
  ALL_UPGRADES.push(
    minionUpg('MINION_STRENGTH', Rarity.COMMON, 'Knochenkraft', 'Bone Might', 'Deine Diener machen +50% Schaden.', 'Your minions deal +50% damage.'),
    minionUpg('MINION_LIFE', Rarity.COMMON, 'Dunkle Bindung', 'Dark Binding', 'Deine Diener haben +60% Leben.', 'Your minions have +60% health.'),
    minionUpg('MINION_SPEED', Rarity.COMMON, 'Rasende Knochen', 'Frenzied Bones', 'Diener laufen und schlagen 25% schneller.', 'Minions move and attack 25% faster.'),
    minionUpg('MINION_HORDE', Rarity.RARE, 'Gruftlegion', 'Crypt Legion', '+10% Chance, aus besiegten Gegnern Diener zu erwecken.', '+10% chance to raise minions from slain enemies.'),
    minionUpg('MINION_VAMP', Rarity.RARE, 'Blutknochen', 'Blood Bones', 'Jeder Treffer deiner Diener heilt dich um 2 HP.', 'Every minion hit heals you for 2 HP.'),
    minionUpg('MINION_FIRE', Rarity.RARE, 'Höllenknochen', 'Hellbones', 'Treffer deiner Diener setzen Gegner stark in Brand (stapelt sich).', 'Minion hits set enemies ablaze (stacks).'),
    minionUpg('MINION_EXPLODE', Rarity.EPIC, 'Leichenexplosion', 'Corpse Blast', 'Wenn ein Diener stirbt, explodiert er heftig – und steht danach wieder auf.', 'When a minion dies, it explodes violently – then rises again.'),
    minionUpg('MINION_GIANT', Rarity.EPIC, 'Knochenkoloss', 'Bone Colossus', 'Diener werden größer: +60% Schaden und Treffer erwischen auch Gegner daneben.', 'Minions grow: +60% damage and hits also strike nearby enemies.'),
    minionUpg('MINION_CRIT', Rarity.COMMON, 'Knochensplitter', 'Bone Shards', 'Diener-Treffer sind zu 20% kritisch (doppelter Schaden).', 'Minion hits have a 20% chance to crit (double damage).'),
    minionUpg('MINION_ARMY', Rarity.RARE, 'Totenruf', 'Call of the Dead', 'Jedes Mal, wenn ein Diener erweckt wird, kommt ein weiterer dazu.', 'Every time a minion is raised, another one joins.'),
    minionUpg('MINION_SOUL', Rarity.RARE, 'Seelenschützen', 'Soul Archers', 'Diener schießen zusätzlich Seelengeschosse auf Gegner.', 'Minions also fire soul bolts at enemies.'),
    minionUpg('MINION_INFERNO', Rarity.EPIC, 'Flammenleib', 'Burning Bodies', 'Diener brennen: Eine Feueraura verbrennt alle Gegner um sie herum.', 'Minions burn: a fire aura scorches all enemies around them.'),
    minionUpg('MINION_PULSE', Rarity.EPIC, 'Totenbeschwörung', 'Necromantic Pulse', 'Alle paar Sekunden erhebt sich von selbst ein Diener neben dir.', 'Every few seconds a minion rises next to you on its own.'),
    minionUpg('MINION_KING', Rarity.LEGENDARY, 'Knochenkönig', 'Bone King', 'Ein riesiger Knochenkönig kämpft für immer an deiner Seite (dreifacher Schaden).', 'A giant Bone King fights at your side forever (triple damage).'),
    minionUpg('MINION_RANGE', Rarity.RARE, 'Lange Leine', 'Long Leash', 'Deine Diener gehen 150 weiter von dir weg, um Gegner zu jagen.', 'Your minions roam 150 further from you to hunt enemies.'),
    minionUpg('MINION_LORD', Rarity.LEGENDARY, 'Fürst der Untoten', 'Lord of the Undead', 'Jeder besiegte Gegner wird zum Diener, Diener machen doppelten Schaden.', 'Every slain enemy rises as a minion, minions deal double damage.'),
  );
  // Wie oft man eine Fähigkeit pro Run haben kann (Händler + Stufenaufstieg zusammen)
  const MAX_STACKS = { COMMON: 5, RARE: 4, EPIC: 3, LEGENDARY: 1 };
  CH.UpgradePool = {
    all: ALL_UPGRADES,
    MAX_STACKS,
    find(id) { return ALL_UPGRADES.find(u => u.id === id) || null; },
    // Im Wellen-Modus gibt es keine Grenze: jede Fähigkeit kann beliebig oft genommen werden
    maxStacks(u, player) { return player && player.waveMode ? Infinity : (MAX_STACKS[u.rarity.id] || 1); },
    isMaxed(u, player) { return !!player && player.getUpgradeCount(u.id) >= this.maxStacks(u, player); },
    maxLabel(u, player) { const m = this.maxStacks(u, player); return m === Infinity ? '∞' : String(m); },
    /** Zieht `count` verschiedene Fähigkeiten; volle (z. B. 5/5) werden ausgelassen. */
    rollChoices(rng, count, player) {
      // volle Fähigkeiten und Fähigkeiten anderer Welten fallen weg
      const wid = (player && player.worldId) || 1;
      const hid = player && player.heroClass ? player.heroClass.id : null;
      const ok = u => !this.isMaxed(u, player) && (!u.world || u.world === wid) && (!u.hero || u.hero === hid);
      const general = this.all.filter(u => ok(u) && !u.hero);
      const heroPool = this.all.filter(u => ok(u) && u.hero);
      const take = (pool) => {
        let total = 0;
        for (const u of pool) total += u.rarity.weight;
        const roll = rng.nextInt(total);
        let acc = 0, idx = 0;
        for (let i = 0; i < pool.length; i++) {
          acc += pool[i].rarity.weight;
          if (roll < acc) { idx = i; break; }
        }
        return pool.splice(idx, 1)[0];
      };
      const picked = [];
      while (picked.length < count && (general.length || heroPool.length)) {
        // Nekromant: 75% Diener-Verbesserungen, 25% für ihn selbst
        let pool = general;
        if (heroPool.length && (!general.length || rng.nextDouble() < 0.75)) pool = heroPool;
        picked.push(take(pool));
      }
      return picked;
    },
  };

  function ach(id, tDe, tEn, dDe, dEn) {
    return { id, title() { return CH.I18n.isDe() ? tDe : tEn; }, description() { return CH.I18n.isDe() ? dDe : dEn; } };
  }
  CH.ACHIEVEMENTS = [
    ach('FIRST_BLOOD', 'Erstes Blut', 'First Blood', 'Besiege deinen ersten Gegner im Labyrinth.', 'Defeat your first enemy in the labyrinth.'),
    ach('COMBO_10', 'Kampfrausch', 'Battle Flow', 'Erreiche eine 10er-Kombo.', 'Reach a 10x kill combo.'),
    ach('LEVEL_5', 'Meisteranwärter', 'Rising Master', 'Erreiche Heldenstufe 5 in einem Run.', 'Reach hero level 5 in a single run.'),
    ach('TREASURE_HUNTER', 'Schatzsucher', 'Treasure Hunter', 'Öffne 3 Schatztruhen in einem Run.', 'Open 3 treasure chests in one run.'),
    ach('DEEP_DELVER', 'Tiefengänger', 'Deep Delver', 'Erreiche Ebene 3 des Chronos-Gewölbes.', 'Reach Floor 3 of the Chronos Vault.'),
    ach('BOSS_SLAYER', 'Chronos-Bezwinger', 'Warden Slayer', 'Besiege Malakor, den Chronos-Wächter.', 'Defeat Malakor, Warden of Chronos.'),
    ach('SURVIVOR_HARD', 'Eiserner Wille', 'Iron Will', 'Gewinne einen Run auf Schwer oder Alptraum.', 'Win a run on Hard or Nightmare difficulty.'),
    ach('SPEEDRUNNER', 'Blitzlauf', 'Chrono Blitz', 'Gewinne einen Run in unter 6 Minuten.', 'Win a run in under 6 minutes.'),
  ];
  CH.findAchievement = (id) => CH.ACHIEVEMENTS.find(a => a.id === id) || null;

  // -------------------------------------------------------------------------
  // Kleine Objekte
  // -------------------------------------------------------------------------
  class FloatingText {
    constructor(x, y, text, color, fontSize, maxLife) {
      this.x = x; this.y = y; this.vy = -38; this.text = text; this.color = color;
      this.fontSize = fontSize; this.life = maxLife; this.maxLife = maxLife;
    }
    update(dt) { this.y += this.vy * dt; this.vy *= Math.pow(0.25, dt); this.life -= dt; return this.life > 0; }
    alpha() { return CH.clamp(this.life / this.maxLife, 0, 1); }
  }
  CH.FloatingText = FloatingText;

  class HazardZone {
    constructor(x, y, radius, delay, damage, hurtsPlayer, color) {
      this.x = x; this.y = y; this.radius = radius; this.totalDelay = delay; this.remainingDelay = delay;
      this.damage = damage; this.hurtsPlayer = hurtsPlayer; this.color = color; this.detonated = false;
      this.kind = 'zone'; // nur für die Darstellung
    }
    progress() { return 1 - CH.clamp(this.remainingDelay / this.totalDelay, 0, 1); }
  }
  CH.HazardZone = HazardZone;

  class Pickup {
    constructor(x, y, kind, value, vx, vy) {
      this.x = x; this.y = y; this.kind = kind; this.value = value; this.vx = vx; this.vy = vy;
      this.animTime = 0; this.active = true;
    }
  }
  CH.Pickup = Pickup;

  class InteractiveProp {
    constructor(x, y, type) { this.x = x; this.y = y; this.type = type; this.used = false; this.pulseTime = 0; }
  }
  CH.InteractiveProp = InteractiveProp;

  class StatusEffect {
    constructor(type, duration, magnitude) {
      this.type = type; this.remainingSeconds = duration; this.magnitude = magnitude; this.tickAccumulator = 0;
    }
    refresh(duration, magnitude) {
      this.remainingSeconds = Math.max(this.remainingSeconds, duration);
      this.magnitude = Math.max(this.magnitude, magnitude);
    }
  }
  // Alle zeitlich begrenzten Effekte müssen hier stehen, sonst laufen sie nie ab (RAGE/CONSECRATE fehlten bis 1.9.1)
  const STATUS_ORDER = ['BURN', 'POISON', 'SLOW', 'STUN', 'FRENZY', 'RAGE', 'CONSECRATE', 'FREEZE', 'FISTS', 'GIANT'];

  /** Bleibende Zone (Säurepfütze, Schneesturm, Sporenwolke): wirkt alle `interval` Sekunden. */
  class LingerZone {
    constructor(x, y, radius, life, damage, hurtsPlayer, color, kind) {
      this.x = x; this.y = y; this.radius = radius; this.life = life; this.maxLife = life;
      this.damage = damage; this.hurtsPlayer = hurtsPlayer; this.color = color; this.kind = kind;
      this.interval = 0.5; this.tick = 0.15; this.status = null; this.statusDuration = 0; this.statusMagnitude = 0;
      this.chill = 0; this.level = 1;
    }
  }
  CH.LingerZone = LingerZone;

  // -------------------------------------------------------------------------
  // Basisklasse
  // -------------------------------------------------------------------------
  class Entity {
    constructor(x, y, radius, maxHp) {
      this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.knockVx = 0; this.knockVy = 0;
      this.radius = radius; this.hp = maxHp; this.maxHp = maxHp; this.active = true;
      this.facingAngle = 0; this.hitFlashTimer = 0; this.animTime = 0;
      this.statusEffects = new Map();
    }
    pos() { return new Vec(this.x, this.y); }
    applyKnockback(kx, ky) { this.knockVx += kx; this.knockVy += ky; }
    applyStatus(type, duration, magnitude) {
      const ex = this.statusEffects.get(type);
      if (ex) ex.refresh(duration, magnitude);
      else this.statusEffects.set(type, new StatusEffect(type, duration, magnitude));
    }
    /** Stapelbarer Effekt (z. B. Gift des Schattenjägers): jede Anwendung erhöht die Stärke bis zum Maximum. */
    applyStackingStatus(type, duration, addMagnitude, maxMagnitude) {
      const ex = this.statusEffects.get(type);
      if (ex) ex.refresh(duration, Math.min(maxMagnitude, ex.magnitude + addMagnitude));
      else this.statusEffects.set(type, new StatusEffect(type, duration, addMagnitude));
    }
    statusMagnitude(type) { const e = this.statusEffects.get(type); return e ? e.magnitude : 0; }
    hasStatus(type) { return this.statusEffects.has(type); }
    getSpeedMultiplierFromStatus() {
      if (this.statusEffects.has('STUN') || this.statusEffects.has('FREEZE')) return 0;
      let m = 1;
      const slow = this.statusEffects.get('SLOW');
      if (slow) m *= Math.max(0.35, 1 - slow.magnitude);
      const fr = this.statusEffects.get('FRENZY');
      if (fr) m *= (1 + fr.magnitude);
      return m;
    }
    updateBaseTimers(dt, world) {
      this.animTime += dt;
      if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      const decay = Math.exp(-9 * dt);
      this.knockVx *= decay; this.knockVy *= decay;
      for (const type of STATUS_ORDER) {
        const eff = this.statusEffects.get(type);
        if (!eff) continue;
        eff.remainingSeconds -= dt;
        if (type === 'BURN' || type === 'POISON') {
          eff.tickAccumulator += dt;
          if (eff.tickAccumulator >= 0.5) {
            eff.tickAccumulator -= 0.5;
            this.onStatusDotTick(type, eff.magnitude, world);
          }
        }
        if (eff.remainingSeconds <= 0) this.statusEffects.delete(type);
      }
    }
    onStatusDotTick() {}
  }
  CH.Entity = Entity;

  // -------------------------------------------------------------------------
  // Spieler
  // -------------------------------------------------------------------------

  class Player extends Entity {
    constructor(x, y, heroClass) {
      super(x, y, 15, heroClass.baseHp);
      this.heroClass = heroClass;
      this.maxShield = heroClass.baseMaxShield;
      this.shield = this.maxShield;
      this.level = 1; this.xp = 0; this.xpToNext = 55; this.gold = 0; this.score = 0;
      this.combo = 0; this.maxCombo = 0; this.comboTimer = 0; this.pendingLevelUps = 0;
      this.attackTimer = 0; this.dashTimer = 0; this.dashCooldownTimer = 0;
      this.skillQTimer = 0; this.skillETimer = 0; this.invulnTimer = 0; this.shieldRegenDelay = 0;
      this.frostAuraTick = 0; this.dashDirX = 0; this.dashDirY = 0; this.afterimageTick = 0;
      this.upgradeStacks = new Map(); // Einfügereihenfolge wie LinkedHashMap
      // Neue Kämpfer (2.0.0): Mönch-Kombo, Flugtritt, Alchemist-Würfe, Diener des Totenbeschwörers
      this.fistCount = 0; this.kickTimer = 0; this.kickHit = null; this.kickDamage = 0;
      this.flaskCount = 0; this.minions = [];
    }

    getUpgradeCount(id) { return this.upgradeStacks.get(id) || 0; }

    applyUpgrade(u) {
      this.upgradeStacks.set(u.id, this.getUpgradeCount(u.id) + 1);
      if (u.id === 'VITAL_HEART') { this.maxHp += 30; this.heal(30); }
      else if (u.id === 'AEGIS_WARD') { this.maxShield += 25; this.shield = Math.min(this.maxShield, this.shield + 25); }
      else if (u.id === 'PHOENIX_SOUL') { this.maxHp += 40; this.hp = this.maxHp; }
    }

    heal(a) { this.hp = Math.min(this.maxHp, this.hp + a); }

    addXp(amount) {
      this.xp += amount;
      let leveled = false;
      while (this.xp >= this.xpToNext) {
        this.xp -= this.xpToNext;
        this.level++;
        this.xpToNext = Math.round(this.xpToNext * 1.32 + 25);
        this.maxHp += 8; this.heal(CH.Balance.LEVEL_UP_HEAL);
        this.pendingLevelUps++;
        leveled = true;
      }
      return leveled;
    }

    getEffectiveSpeed() {
      const mult = 1 + 0.12 * this.getUpgradeCount('SWIFT_STEP') + 0.20 * this.getUpgradeCount('CHRONO_OVERDRIVE');
      // FRENZY-Tempobonus steckt bereits in getSpeedMultiplierFromStatus()
      return this.heroClass.baseSpeed * mult * this.getSpeedMultiplierFromStatus();
    }
    getEffectiveDamage() {
      let rage = this.hasStatus('RAGE') ? 0.35 : 0;
      // Barbar-Spezial: je weniger Leben, desto mehr Schaden (bis +50 %)
      if (this.heroClass.id === 'BARBARIAN') rage += 0.5 * CH.clamp(1 - this.hp / Math.max(1, this.maxHp), 0, 1);
      if (this.hasStatus('GIANT')) rage += 0.4;
      return this.heroClass.baseDamage * (1 + 0.20 * this.getUpgradeCount('POWER_STRIKE') + 0.30 * this.getUpgradeCount('CHRONO_OVERDRIVE') + rage);
    }
    getEffectiveAttackCooldown() {
      let bonus = 1 + 0.18 * this.getUpgradeCount('RAPID_HANDS');
      if (this.hasStatus('FRENZY')) bonus += 0.45;
      if (this.hasStatus('RAGE')) bonus += 0.25;
      if (this.hasStatus('FISTS')) bonus += 1.5;
      return Math.max(0.08, this.heroClass.attackCooldown / bonus);
    }
    getEffectiveCritChance() {
      return Math.min(0.85, this.heroClass.baseCritChance + 0.12 * this.getUpgradeCount('CRIT_FOCUS') + 0.15 * this.getUpgradeCount('CHRONO_OVERDRIVE'));
    }
    getCritMultiplier() { return 1.75 + 0.25 * this.getUpgradeCount('CRIT_FOCUS'); }
    getCooldownScale() { return Math.pow(0.78, this.getUpgradeCount('CHRONOS_HASTE')); }
    getDashCooldownMax() { return Config.DASH_COOLDOWN * Math.pow(0.85, this.getUpgradeCount('SWIFT_STEP')); }
    isDashing() { return this.dashTimer > 0; }
    isInvulnerable() { return this.invulnTimer > 0 || this.isDashing(); }

    update(dt, moveX, moveY, aimAngle, world) {
      this.updateBaseTimers(dt, world);
      this.facingAngle = aimAngle;
      if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.dashCooldownTimer > 0) this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
      if (this.skillQTimer > 0) this.skillQTimer = Math.max(0, this.skillQTimer - dt);
      if (this.skillETimer > 0) this.skillETimer = Math.max(0, this.skillETimer - dt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      if (this.combo > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      if (this.shieldRegenDelay > 0) this.shieldRegenDelay -= dt;
      else if (this.shield < this.maxShield) {
        const rate = CH.Balance.SHIELD_REGEN + 3.0 * this.getUpgradeCount('AEGIS_WARD');
        this.shield = Math.min(this.maxShield, this.shield + rate * dt);
      }

      const frost = this.getUpgradeCount('FROST_AURA');
      if (frost > 0) {
        this.frostAuraTick += dt;
        if (this.frostAuraTick >= 0.5) {
          this.frostAuraTick = 0;
          for (const e of world.getEnemies().slice()) {
            if (!e.active) continue;
            if (this.pos().distanceTo(e.pos()) <= 115) {
              e.applyStatus('SLOW', 1.2, 0.35);
              world.damageEnemy(e, 4 * frost, false, 0, 0);
            }
          }
        }
      }

      // Paladin-Spezial: langsame Regeneration
      if (this.heroClass.id === 'PALADIN' && this.hp > 0 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 0.8 * dt);
      // Paladin: Heilige Weihe verletzt Gegner in der Nähe
      if (this.hasStatus('CONSECRATE')) {
        this.consecrateTick = (this.consecrateTick || 0) + dt;
        if (this.consecrateTick >= 0.5) {
          this.consecrateTick = 0;
          for (const e of world.getEnemies().slice()) {
            if (e.active && this.pos().distanceTo(e.pos()) <= 125 + e.radius) {
              e.applyStatus('SLOW', 0.8, 0.3);
              world.damageEnemy(e, this.getEffectiveDamage() * 0.45, false, 0, 0, rgb(255, 230, 140));
            }
          }
        }
      }

      // Mönch: Flugtritt trifft alles auf dem Weg
      if (this.kickTimer > 0) {
        this.kickTimer -= dt;
        for (const e of world.getEnemies().slice()) {
          if (!e.active || this.kickHit.has(e)) continue;
          if (Math.hypot(e.x - this.x, e.y - this.y) <= this.radius + e.radius + 16) {
            this.kickHit.add(e);
            const d = new Vec(e.x - this.x, e.y - this.y).normalize();
            world.damageEnemy(e, this.kickDamage, true, d.x * 420, d.y * 420);
            e.applyStatus('STUN', 0.6, 1);
            world.getParticles().spawnShockwave(e.x, e.y, 34, 0.2, this.heroClass.accentColor);
          }
        }
      }
      if (this.minions.length || this.heroClass.id === 'SUMMONER') this.updateMinions(dt, world);

      let stepX, stepY;
      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        const ds = this.getEffectiveSpeed() * Config.DASH_SPEED_MULTIPLIER;
        stepX = this.dashDirX * ds * dt;
        stepY = this.dashDirY * ds * dt;
        this.afterimageTick -= dt;
        if (this.afterimageTick <= 0) {
          this.afterimageTick = 0.032;
          world.getParticles().spawnAfterimage(this.x, this.y, this.radius, this.heroClass.primaryColor);
        }
      } else {
        let mv = new Vec(moveX, moveY);
        if (mv.lengthSquared() > 1e-6) mv = mv.normalize();
        const sp = this.getEffectiveSpeed();
        this.vx = mv.x * sp; this.vy = mv.y * sp;
        stepX = (this.vx + this.knockVx) * dt;
        stepY = (this.vy + this.knockVy) * dt;
      }
      const np = world.getMap().moveWithCollision(this.x, this.y, stepX, stepY, this.radius);
      this.x = np.x; this.y = np.y;
    }

    tryDash(moveX, moveY, world) {
      if (this.dashCooldownTimer > 0 || this.dashTimer > 0) return false;
      const dir = (Math.abs(moveX) > 0.01 || Math.abs(moveY) > 0.01) ? new Vec(moveX, moveY).normalize() : Vec.fromAngle(this.facingAngle, 1);
      this.dashDirX = dir.x; this.dashDirY = dir.y;
      this.dashTimer = Config.DASH_DURATION;
      this.dashCooldownTimer = this.getDashCooldownMax();
      this.afterimageTick = 0;
      if (this.heroClass.id === 'SHADOWBLADE') {
        const hz = new HazardZone(this.x, this.y, 68, 0.28, this.getEffectiveDamage() * 1.4, false, this.heroClass.primaryColor);
        hz.kind = 'shadow';
        world.spawnHazardZone(hz);
      } else if (this.heroClass.id === 'ARCANIST') {
        world.getParticles().spawnShockwave(this.x, this.y, 52, 0.22, this.heroClass.accentColor);
      }
      world.getParticles().spawnBurst(this.x, this.y, 10, 40, 140, 4, 0.25, this.heroClass.accentColor, true);
      world.publishEvent('DashPerformed', { x: this.x, y: this.y });
      return true;
    }

    tryPrimaryAttack(world) {
      if (this.attackTimer > 0) return false;
      this.attackTimer = this.getEffectiveAttackCooldown();
      const crit = world.getRandom().nextDouble() < this.getEffectiveCritChance();
      const dmg = this.getEffectiveDamage() * (crit ? this.getCritMultiplier() : 1);
      const extra = this.getUpgradeCount('MULTISHOT');
      switch (this.heroClass.id) {
        case 'VANGUARD': this.vanguardSlash(dmg, crit, extra, world); break;
        case 'ARCANIST': this.arcanistBolts(dmg, crit, extra, world); break;
        case 'BARBARIAN': this.barbarianWhirl(dmg, crit, extra, world); break;
        case 'RANGER': this.rangerArrows(dmg, crit, extra, world); break;
        case 'PALADIN': this.paladinSmash(dmg, crit, extra, world); break;
        case 'MONK': this.monkFists(dmg, crit, extra, world); break;
        case 'ALCHEMIST': this.alchemistFlask(dmg, crit, extra, world); break;
        case 'CRYOMANCER': this.cryoShards(dmg, crit, extra, world); break;
        case 'SUMMONER': this.summonAtCursor(world); break;
        default: this.shadowDaggers(dmg, crit, extra, world);
      }
      world.publishEvent('AttackPerformed', { classId: this.heroClass.id, critical: crit });
      return true;
    }

    vanguardSlash(dmg, crit, extra, world) {
      const rm = this.heroClass.reachMult || 1;
      const reach = 82 * (1 + 0.22 * extra) * rm;
      const halfArc = 68 * Math.PI / 180 * Math.min(1.35, rm);
      world.getParticles().spawnSlash(this.x, this.y, this.facingAngle, 136 * Math.min(1.35, rm), reach * 0.88, crit ? rgb(255, 224, 96) : this.heroClass.accentColor);
      const facing = Vec.fromAngle(this.facingAngle, 1);
      for (const e of world.getEnemies().slice()) {
        if (!e.active) continue;
        const to = new Vec(e.x - this.x, e.y - this.y);
        const dist = to.length();
        if (dist <= reach + e.radius) {
          const dir = to.normalize();
          const angleDiff = Math.acos(CH.clamp(facing.dot(dir), -1, 1));
          if (dist < this.radius + e.radius + 12 || angleDiff <= halfArc) {
            if (world.getMap().hasLineOfSight(this.x, this.y, e.x, e.y)) {
              const fd = this.applyExecutioner(dmg, e);
              world.damageEnemy(e, fd, crit, dir.x * 260, dir.y * 260);
              this.applyWeaponOnHitEffects(e, fd, crit, world);
            }
          }
        }
      }
    }

    /** Barbar: Rundum-Axthieb um den Helden. */
    barbarianWhirl(dmg, crit, extra, world) {
      const reach = 80 * (1 + 0.2 * extra) * (this.heroClass.reachMult || 1);
      world.getParticles().spawnSlash(this.x, this.y, this.facingAngle, 355, reach * 0.85, crit ? rgb(255, 224, 96) : this.heroClass.accentColor);
      for (const e of world.getEnemies().slice()) {
        if (!e.active) continue;
        const to = new Vec(e.x - this.x, e.y - this.y);
        if (to.length() <= reach + e.radius && world.getMap().hasLineOfSight(this.x, this.y, e.x, e.y)) {
          const dir = to.normalize();
          const fd = this.applyExecutioner(dmg, e);
          world.damageEnemy(e, fd, crit, dir.x * 300, dir.y * 300);
          this.applyWeaponOnHitEffects(e, fd, crit, world);
          this.heal(fd * (this.hasStatus('RAGE') ? 0.12 : 0.02));
        }
      }
    }

    /** Jägerin: schneller, durchschlagender Pfeil auf große Distanz. */
    rangerArrows(dmg, crit, extra, world) {
      const count = 1 + extra;
      const spread = 6 * Math.PI / 180;
      const start = this.facingAngle - spread * (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const a = start + i * spread;
        const v = Vec.fromAngle(a, 860);
        const rm = this.heroClass.reachMult || 1;
        const p = new Projectile(this.x + Math.cos(a) * 16, this.y + Math.sin(a) * 16, v.x, v.y, 5 * rm, dmg, true, 1.2 * rm, this.heroClass.accentColor);
        p.crit = crit;
        p.kind = 'arrow';
        p.applyStatus = 'SLOW'; p.statusDuration = 1.2; p.statusMagnitude = 0.3;
        p.farBonus = true;
        p.bouncesLeft = this.getUpgradeCount('RICOCHET');
        p.pierceLeft = 1 + this.getUpgradeCount('RICOCHET');
        p.explosive = crit && this.getUpgradeCount('EXPLOSIVE_IMPACT') > 0;
        world.spawnProjectile(p);
      }
    }

    /** Paladin: wuchtiger Hammerschlag nach vorne, kritische Treffer betäuben kurz. */
    paladinSmash(dmg, crit, extra, world) {
      const rm = this.heroClass.reachMult || 1;
      const reach = 76 * (1 + 0.2 * extra) * rm;
      const halfArc = 55 * Math.PI / 180 * Math.min(1.35, rm);
      world.getParticles().spawnSlash(this.x, this.y, this.facingAngle, 110 * Math.min(1.35, rm), reach * 0.85, crit ? rgb(255, 240, 150) : this.heroClass.accentColor);
      const facing = Vec.fromAngle(this.facingAngle, 1);
      // Paladin-Spezial: jeder 3. Schlag betäubt
      this.smashCount = (this.smashCount || 0) + 1;
      const heavy = this.smashCount % 3 === 0;
      if (heavy) world.getParticles().spawnShockwave(this.x + Math.cos(this.facingAngle) * 40, this.y + Math.sin(this.facingAngle) * 40, 60, 0.25, rgb(255, 235, 150));
      for (const e of world.getEnemies().slice()) {
        if (!e.active) continue;
        const to = new Vec(e.x - this.x, e.y - this.y);
        const dist = to.length();
        if (dist > reach + e.radius) continue;
        const dir = to.normalize();
        const angleDiff = Math.acos(CH.clamp(facing.dot(dir), -1, 1));
        if ((dist < this.radius + e.radius + 12 || angleDiff <= halfArc) && world.getMap().hasLineOfSight(this.x, this.y, e.x, e.y)) {
          const fd = this.applyExecutioner(dmg, e);
          world.damageEnemy(e, fd, crit, dir.x * 280, dir.y * 280);
          if (heavy) e.applyStatus('STUN', 0.6, 1);
          else if (crit) e.applyStatus('STUN', 0.4, 1);
          this.applyWeaponOnHitEffects(e, fd, crit, world);
        }
      }
    }

    arcanistBolts(dmg, crit, extra, world) {
      const count = 1 + extra;
      const spread = 11 * Math.PI / 180;
      const start = this.facingAngle - spread * (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const a = start + i * spread;
        // Arkanmagier-Spezial: langsame, große Einzelkugel, explodiert beim Treffer und verbrennt
        const v = Vec.fromAngle(a, 380);
        const rm = this.heroClass.reachMult || 1;
        const p = new Projectile(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 18, v.x, v.y, 10 * rm, dmg, true, 1.9 * rm, this.heroClass.accentColor);
        p.crit = crit;
        p.kind = 'arcane';
        p.homing = true;
        p.splash = true;
        p.applyStatus = 'BURN'; p.statusDuration = 3; p.statusMagnitude = 3.5;
        p.bouncesLeft = this.getUpgradeCount('RICOCHET');
        p.pierceLeft = this.getUpgradeCount('RICOCHET');
        p.explosive = crit && this.getUpgradeCount('EXPLOSIVE_IMPACT') > 0;
        if (this.getUpgradeCount('PHOENIX_SOUL') > 0) p.statusMagnitude = 8;
        world.spawnProjectile(p);
      }
    }

    shadowDaggers(dmg, crit, extra, world) {
      const count = 1 + extra;
      const spread = 8 * Math.PI / 180;
      const start = this.facingAngle - spread * (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const a = start + i * spread;
        const v = Vec.fromAngle(a, 690);
        const rm = this.heroClass.reachMult || 1;
        const p = new Projectile(this.x + Math.cos(a) * 16, this.y + Math.sin(a) * 16, v.x, v.y, 5.5 * rm, dmg, true, 1.05 * rm, this.heroClass.accentColor);
        p.crit = crit;
        p.kind = 'dagger';
        p.bouncesLeft = this.getUpgradeCount('RICOCHET');
        p.pierceLeft = 1 + this.getUpgradeCount('RICOCHET');
        p.explosive = crit && this.getUpgradeCount('EXPLOSIVE_IMPACT') > 0;
        // Schattenjäger-Spezial: Gift stapelt sich (bis 5-fach)
        p.applyStatus = 'POISON'; p.statusDuration = 3; p.statusMagnitude = 3; p.statusStack = 15;
        world.spawnProjectile(p);
      }
    }


    // ------------------------------------------------------------------ Mönch
    /** Mönch: sehr schnelle, kurze Faustschläge; jeder 4. Schlag schickt eine Chi-Welle los. */
    monkFists(dmg, crit, extra, world) {
      const rm = this.heroClass.reachMult || 1;
      const reach = 58 * (1 + 0.2 * extra) * rm;
      const halfArc = 48 * Math.PI / 180;
      this.fistCount++;
      const side = this.fistCount % 2 ? 1 : -1;
      world.getParticles().spawnSlash(this.x, this.y, this.facingAngle + side * 0.12, 70, reach * 0.8, crit ? rgb(255, 224, 96) : this.heroClass.accentColor);
      const facing = Vec.fromAngle(this.facingAngle, 1);
      for (const e of world.getEnemies().slice()) {
        if (!e.active) continue;
        const to = new Vec(e.x - this.x, e.y - this.y), dist = to.length();
        if (dist > reach + e.radius) continue;
        const dir = to.normalize();
        if ((dist < this.radius + e.radius + 10 || Math.acos(CH.clamp(facing.dot(dir), -1, 1)) <= halfArc) && world.getMap().hasLineOfSight(this.x, this.y, e.x, e.y)) {
          const fd = this.applyExecutioner(dmg, e);
          world.damageEnemy(e, fd, crit, dir.x * 120, dir.y * 120);
          this.applyWeaponOnHitEffects(e, fd, crit, world);
        }
      }
      if (this.fistCount % 4 === 0) {
        const a = this.facingAngle, v = Vec.fromAngle(a, 560);
        const p = new Projectile(this.x + Math.cos(a) * 18, this.y + Math.sin(a) * 18, v.x, v.y, 12 * rm, dmg * 2.2, true, 0.55 * rm, this.heroClass.accentColor);
        p.kind = 'chi'; p.crit = crit; p.pierceLeft = 3; p.knock = 340;
        world.spawnProjectile(p);
        world.getParticles().spawnShockwave(this.x + Math.cos(a) * 22, this.y + Math.sin(a) * 22, 30, 0.18, this.heroClass.accentColor);
      }
    }

    // ------------------------------------------------------------------ Alchemist
    aimPoint(world, maxDist, minDist) {
      const aim = world.getAimWorld ? world.getAimWorld() : new Vec(this.x + Math.cos(this.facingAngle) * 200, this.y + Math.sin(this.facingAngle) * 200);
      let dx = aim.x - this.x, dy = aim.y - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = CH.clamp(d, minDist || 0, maxDist) / d;
      return new Vec(this.x + dx * k, this.y + dy * k);
    }

    /** Wirft einen Trank im Bogen (fliegt über Wände) – abwechselnd Feuer, Gift und Frost. */
    throwFlask(tx, ty, dmg, crit, type, big, world) {
      const rm = this.heroClass.reachMult || 1;
      const COL = { fire: rgb(255, 120, 50), poison: rgb(120, 235, 90), frost: rgb(130, 210, 255), acid: rgb(170, 255, 60) };
      const r = (big ? 88 : 58) * rm;
      const hz = new HazardZone(tx, ty, r, 0.42, dmg * (big ? 1.6 : 1), false, COL[type]);
      hz.kind = 'flask'; hz.flaskType = type; hz.fromX = this.x; hz.fromY = this.y - 10; hz.crit = crit; hz.weapon = true;
      if (type === 'fire') { hz.applyStatus = 'BURN'; hz.statusDuration = 3; hz.statusMagnitude = 4; }
      else if (type === 'poison') { hz.applyStatus = 'POISON'; hz.statusDuration = 3; hz.statusMagnitude = 3; hz.statusStack = 12; }
      else if (type === 'frost') { hz.applyStatus = 'SLOW'; hz.statusDuration = 2; hz.statusMagnitude = 0.5; }
      world.spawnHazardZone(hz);
      return hz;
    }
    alchemistFlask(dmg, crit, extra, world) {
      const t = this.aimPoint(world, 330, 50);
      this.flaskCount++;
      const types = ['fire', 'poison', 'frost'];
      const type = types[(this.flaskCount - 1) % 3];
      const big = this.flaskCount % 5 === 0;
      this.throwFlask(t.x, t.y, dmg, crit, type, big, world);
      const perp = new Vec(-Math.sin(this.facingAngle), Math.cos(this.facingAngle));
      for (let i = 1; i <= extra; i++) {
        const s = (i % 2 ? 1 : -1) * 46 * Math.ceil(i / 2);
        this.throwFlask(t.x + perp.x * s, t.y + perp.y * s, dmg * 0.8, crit, types[(this.flaskCount + i - 1) % 3], false, world);
      }
    }

    // ------------------------------------------------------------------ Eismagierin
    /** Kälte stapeln: bei 4 Stapeln friert der Gegner ein. */
    addChill(e, n, world) {
      if (!e.active || e.hasStatus('FREEZE')) return;
      e.chill = (e.chill || 0) + n;
      e.chillTimer = 3;
      e.applyStatus('SLOW', 1.5, Math.min(0.6, 0.13 * e.chill));
      if (e.chill >= 4) this.freezeEnemy(e, 1.4, world);
    }
    freezeEnemy(e, dur, world) {
      e.chill = 0;
      const d = e.type.isBoss ? dur * 0.35 : dur;
      e.applyStatus('FREEZE', d, 1);
      e.telegraphing = false; e.marking = false;
      world.getParticles().spawnBurst(e.x, e.y, 10, 30, 120, 4, 0.35, rgb(200, 240, 255), true);
      world.addFloatingText(new FloatingText(e.x, e.y - e.radius - 14, CH.I18n.isDe() ? 'EIS!' : 'FROZEN!', rgb(170, 230, 255), 13, 0.7));
    }
    cryoShards(dmg, crit, extra, world) {
      const count = 1 + extra, spread = 7 * Math.PI / 180;
      const start = this.facingAngle - spread * (count - 1) / 2;
      const rm = this.heroClass.reachMult || 1;
      for (let i = 0; i < count; i++) {
        const a = start + i * spread, v = Vec.fromAngle(a, 640);
        const p = new Projectile(this.x + Math.cos(a) * 16, this.y + Math.sin(a) * 16, v.x, v.y, 6 * rm, dmg, true, 0.95 * rm, this.heroClass.accentColor);
        p.kind = 'ice'; p.crit = crit; p.chill = 1;
        p.bouncesLeft = this.getUpgradeCount('RICOCHET');
        p.pierceLeft = 1 + this.getUpgradeCount('RICOCHET');
        world.spawnProjectile(p);
      }
    }

    // ------------------------------------------------------------------ Totenbeschwörer
    /** Nekromant schießt nicht: Linksklick ruft einen Diener an der Maus-Stelle. */
    summonCooldown() {
      // Wellen-Modus: Beschwören so schnell wie Angreifen (Maus gedrückt halten), unbegrenzt viele
      if (this.waveMode) return Math.max(0.12, this.getEffectiveAttackCooldown() * 0.5);
      return Math.max(4, 10 * this.getEffectiveAttackCooldown() / this.heroClass.attackCooldown);
    }
    summonAtCursor(world) {
      // etwa 1 Diener pro Sekunde (Angriffstempo-Verbesserungen machen es schneller)
      // nur alle 10 Sekunden ein Diener (Angriffstempo-Verbesserungen verkürzen es etwas)
      this.attackTimer = this.summonCooldown();
      const t = this.aimPoint(world, 230, 30);
      let x = t.x, y = t.y;
      if (world.getMap().collidesCircleWithWalls(x, y, 11)) { x = this.x + Math.cos(this.facingAngle) * 30; y = this.y + Math.sin(this.facingAngle) * 30; }
      this.raiseMinion(x, y, world);
    }
    /** Q: je 2 Diener gleichen Levels verschmelzen zu 1 Diener mit Level +1 (4× Lv1 → 2× Lv2). */
    mergeMinions(world) {
      const parts = world.getParticles();
      const byLvl = new Map();
      for (const m of this.minions) {
        if (m.king || m.rise > 0) continue;
        const l = m.lvl || 1;
        if (!byLvl.has(l)) byLvl.set(l, []);
        byLvl.get(l).push(m);
      }
      const remove = new Set(), born = [];
      for (const [l, list] of byLvl) {
        for (let i = 0; i + 1 < list.length; i += 2) {
          const a = list[i], b = list[i + 1];
          remove.add(a); remove.add(b);
          born.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, lvl: l + 1, ax: a.x, ay: a.y, bx: b.x, by: b.y });
        }
      }
      if (!born.length) {
        world.addFloatingText(new FloatingText(this.x, this.y - 30, CH.I18n.isDe() ? 'Zu wenige Diener' : 'Not enough minions', rgb(200, 200, 220), 12, 0.8));
        return false;
      }
      this.minions = this.minions.filter(m => !remove.has(m));
      for (const n of born) {
        this.raiseMinion(n.x, n.y, world, true, false, n.lvl);
        const nm = this.minions[this.minions.length - 1];
        nm.rise = 0.25;
        parts.spawnBurst(n.ax, n.ay, 6, 30, 120, 3, 0.3, this.heroClass.accentColor, true);
        parts.spawnBurst(n.bx, n.by, 6, 30, 120, 3, 0.3, this.heroClass.accentColor, true);
        parts.spawnShockwave(n.x, n.y, 30 + n.lvl * 6, 0.35, this.heroClass.accentColor);
        world.addFloatingText(new FloatingText(n.x, n.y - 30, 'Lv ' + n.lvl, rgb(170, 255, 200), 13, 0.9));
      }
      world.getCamera().addShake(0.12);
      return true;
    }
    soulBolts(dmg, crit, extra, world) {
      const count = 1 + extra, spread = 9 * Math.PI / 180;
      const start = this.facingAngle - spread * (count - 1) / 2;
      const rm = this.heroClass.reachMult || 1;
      for (let i = 0; i < count; i++) {
        const a = start + i * spread, v = Vec.fromAngle(a, 560);
        const p = new Projectile(this.x + Math.cos(a) * 16, this.y + Math.sin(a) * 16, v.x, v.y, 6.5 * rm, dmg, true, 1.1 * rm, this.heroClass.accentColor);
        p.kind = 'soul'; p.crit = crit; p.pierceLeft = 1 + this.getUpgradeCount('RICOCHET');
        p.bouncesLeft = this.getUpgradeCount('RICOCHET');
        world.spawnProjectile(p);
      }
    }
    // Die Anzahl der Diener ist unbegrenzt (nur ihre Lebenszeit begrenzt sie)
    maxMinions() { return Infinity; }
    minionDamage() {
      const c = n => this.getUpgradeCount(n);
      return this.getEffectiveDamage() * 0.75 * (1 + 0.5 * c('MINION_STRENGTH')) * (1 + 0.6 * c('MINION_GIANT')) * Math.pow(2, c('MINION_LORD'))
        * (1 + 0.15 * c('MULTISHOT'));
    }
    raiseMinion(x, y, world, noExtra, king, lvl) {
      lvl = lvl || 1;
      const map = world.getMap();
      if (map.collidesCircleWithWalls(x, y, 11)) { x = this.x; y = this.y; }
      // Diener haben Leben statt Zeit: stirbt einer, steht er sofort wieder auf
      const mhp = Math.round((30 + 0.25 * this.maxHp) * (1 + 0.6 * this.getUpgradeCount('MINION_LIFE')) * (king ? 4 : 1) * Math.pow(2.2, lvl - 1));
      const giant = this.getUpgradeCount('MINION_GIANT');
      this.minions.push({ x, y, life: Infinity, maxLife: Infinity, hp: mhp, maxHp: mhp, hurtCd: 0, flash: 0, atk: 0.4, target: null, facing: 0, rise: 0.45, moving: false, anim: Math.random() * 3,
        scale: Math.min(2.6, (king ? 2.1 : 1) * (giant ? Math.min(1.8, 1 + 0.25 * giant) : 1) * (1 + 0.14 * (lvl - 1))), king: !!king, lvl, shot: 1 + Math.random() });
      // Totenruf: weitere Diener kommen mit
      if (!noExtra && !king) {
        const army = this.getUpgradeCount('MINION_ARMY');
        for (let i = 0; i < army; i++) { const a = Math.random() * Math.PI * 2; this.raiseMinion(x + Math.cos(a) * 20, y + Math.sin(a) * 20, world, true); }
      }
      world.getParticles().spawnBurst(x, y, 12, 30, 120, 4, 0.4, this.heroClass.accentColor, true);
      world.getParticles().spawnShockwave(x, y, 34, 0.3, this.heroClass.accentColor);
    }
    /** Diener nimmt Schaden. Bei 0 Leben: (Explosion) und sofort wieder aufstehen. */
    hurtMinion(m, amount, world) {
      if (m.rise > 0) return;
      const mult = (world.world && world.world.dmgMult) || 1;
      m.hp -= amount * mult; m.flash = 0.12;
      if (m.hp > 0) return;
      const parts = world.getParticles();
      parts.spawnBurst(m.x, m.y, 10, 30, 120, 3.5, 0.4, rgb(220, 214, 190), true);
      const boom = this.getUpgradeCount('MINION_EXPLODE');
      if (boom) {
        this.triggerExplosion(m.x, m.y, this.minionDamage() * (2 + 1.2 * boom), world, 80 + 14 * boom);
        parts.spawnShockwave(m.x, m.y, 80 + 14 * boom, 0.3, this.heroClass.accentColor);
      }
      // gleich wieder aufstehen
      m.maxHp = Math.round((30 + 0.25 * this.maxHp) * (1 + 0.6 * this.getUpgradeCount('MINION_LIFE')) * (m.king ? 4 : 1) * Math.pow(2.2, (m.lvl || 1) - 1));
      m.hp = m.maxHp; m.rise = 0.6; m.target = null;
      parts.spawnShockwave(m.x, m.y, 30, 0.3, this.heroClass.accentColor);
    }
    updateMinions(dt, world) {
      const map = world.getMap();
      const dmg = this.minionDamage();
      const spd = 1 + 0.25 * this.getUpgradeCount('MINION_SPEED');
      const vamp = this.getUpgradeCount('MINION_VAMP'), fire = this.getUpgradeCount('MINION_FIRE');
      const giant = this.getUpgradeCount('MINION_GIANT'), boom = this.getUpgradeCount('MINION_EXPLODE');
      const crit = this.getUpgradeCount('MINION_CRIT'), soul = this.getUpgradeCount('MINION_SOUL'), inferno = this.getUpgradeCount('MINION_INFERNO');
      // Knochenkönig: dauerhafter Begleiter (einer pro Stufe)
      const kings = this.getUpgradeCount('MINION_KING');
      if (kings > 0 && this.minions.filter(m => m.king).length < kings) this.raiseMinion(this.x + 30, this.y, world, true, true);
      // Totenbeschwörung: Diener erheben sich von selbst
      const pulse = this.getUpgradeCount('MINION_PULSE');
      if (pulse > 0) {
        this.minionPulse = (this.minionPulse === undefined ? 2 : this.minionPulse) - dt;
        if (this.minionPulse <= 0) {
          this.minionPulse = Math.max(1, 6 / pulse);
          const a = Math.random() * Math.PI * 2;
          this.raiseMinion(this.x + Math.cos(a) * 40, this.y + Math.sin(a) * 40, world);
        }
      }
      // Flammenleib: Feueraura
      if (inferno) {
        this.infernoTick = (this.infernoTick || 0) - dt;
        if (this.infernoTick <= 0) {
          this.infernoTick = 0.5;
          const rad = 54 + 8 * inferno;
          for (const m of this.minions) {
            if (m.rise > 0) continue;
            for (const e of world.getEnemies()) {
              if (!e.active || Math.hypot(e.x - m.x, e.y - m.y) > rad + e.radius) continue;
              world.damageEnemy(e, dmg * 0.25 * inferno * (m.king ? 3 : 1) * Math.pow(2.2, (m.lvl || 1) - 1), false, 0, 0, rgb(255, 150, 60));
              if (e.applyStatus) e.applyStatus('BURN', 3, Math.max(3, dmg * 0.2 * inferno));
            }
          }
        }
      }
      const enemiesNow = world.getEnemies();
      const attackers = new Map();
      const range = 150 * this.getUpgradeCount('MINION_RANGE');
      for (const m of this.minions) if (m.target && m.target.active) attackers.set(m.target, (attackers.get(m.target) || 0) + 1);
      let idleIdx = 0;
      const grid = new Map();
      for (const o of this.minions) {
        const k = Math.floor(o.x / 32) * 73856093 ^ Math.floor(o.y / 32) * 19349663;
        let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(o);
      }
      for (const m of this.minions) {
        m.anim += dt;
        if (m.flash > 0) m.flash -= dt;
        if (m.rise > 0) { m.rise -= dt; continue; }
        // Gegner in Berührung verletzen den Diener
        m.hurtCd -= dt;
        if (m.hurtCd <= 0) {
          for (const e of enemiesNow) {
            if (!e.active || e.reviving || e.disguised || e.stone) continue;
            if (Math.hypot(e.x - m.x, e.y - m.y) <= e.radius + 11 * (m.scale || 1)) {
              m.hurtCd = 0.8;
              this.hurtMinion(m, e.contactDamage, world);
              break;
            }
          }
          if (m.rise > 0) continue;
        }
        m.atk -= dt;
        if (m.swing > 0) m.swing -= dt;
        if (m.slot === undefined) m.slot = Math.random() * Math.PI * 2;
        // Ziel wählen: nahe Gegner, aber lieber solche, die noch wenige Diener haben
        if (!m.target || !m.target.active || m.retarget <= 0) {
          if (m.target && attackers.has(m.target)) attackers.set(m.target, attackers.get(m.target) - 1);
          let best = null, bs = Infinity;
          for (const e of enemiesNow) {
            if (!e.active || e.disguised) continue;
            const dd = Math.hypot(e.x - m.x, e.y - m.y);
            // Beschützen: nur Gegner in der Nähe des Spielers, die nächsten zuerst
            const dp = Math.hypot(e.x - this.x, e.y - this.y);
            if (dd > 460 + range || dp > 440 + range) continue;
            const sc = dp * 1.2 + dd * 0.4 + 70 * (attackers.get(e) || 0) / (e.type.isBoss ? 3 : 1) - (dp < 110 ? 200 : 0);
            if (sc < bs && map.hasLineOfSight(m.x, m.y, e.x, e.y)) { bs = sc; best = e; }
          }
          m.target = best; m.retarget = 0.6 + Math.random() * 0.4;
          if (best) attackers.set(best, (attackers.get(best) || 0) + 1);
        }
        m.retarget = (m.retarget || 0) - dt;
        const sc = m.scale || 1;
        let gx, gy, near;
        // nicht zu weit vom Spieler weglaufen
        const tooFar = Math.hypot(this.x - m.x, this.y - m.y) > 480 + range || (m.target && Math.hypot(m.target.x - this.x, m.target.y - this.y) > 480 + range);
        if (m.target && !tooFar) {
          // Platz rund um den Gegner (jeder Diener hat seine eigene Seite)
          const rr = m.target.radius + 10 * sc;
          gx = m.target.x + Math.cos(m.slot) * rr; gy = m.target.y + Math.sin(m.slot) * rr;
          near = 6;
        } else {
          // Ohne Gegner: im Kreis um den Spieler stehen, nicht auf einem Haufen
          // Ringe: 8, 12, 16 … Plätze, mit Abstand zueinander
          let i = idleIdx++, ring = 0, per = 8;
          while (i >= per) { i -= per; ring++; per = 8 + ring * 4; }
          const a = i / per * Math.PI * 2 + ring * 0.4 + Math.sin(m.anim * 0.7 + m.slot) * 0.05;
          const rr = 52 + ring * 26;
          gx = this.x + Math.cos(a) * rr; gy = this.y + Math.sin(a) * rr * 0.8;
          near = 10;
          if (map.collidesCircleWithWalls(gx, gy, 8)) { gx = this.x; gy = this.y; near = 40 + ring * 10; }
        }
        const dx0 = gx - m.x, dy0 = gy - m.y, d0 = Math.hypot(dx0, dy0);
        // gewünschte Geschwindigkeit (abbremsen kurz vor dem Ziel)
        const maxSp = 225 * spd;
        let wx = 0, wy = 0;
        if (d0 > near) { const f = Math.min(1, (d0 - near) / 40); wx = dx0 / d0 * maxSp * f; wy = dy0 / d0 * maxSp * f; }
        // Abstand zu anderen Dienern halten
        // nur Nachbarn aus dem Raster prüfen (schnell auch bei Hunderten Dienern)
        const gcx = Math.floor(m.x / 32), gcy = Math.floor(m.y / 32);
        for (let cy = gcy - 1; cy <= gcy + 1; cy++) for (let cx = gcx - 1; cx <= gcx + 1; cx++) {
          const cell = grid.get(cx * 73856093 ^ cy * 19349663); if (!cell) continue;
          for (const o of cell) {
          if (o === m || o.rise > 0) continue;
          const ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy), min = 15 * Math.max(sc, o.scale || 1);
          if (od > 0.01 && od < min) { const push = (min - od) / min * 160; wx += ox / od * push; wy += oy / od * push; }
          }
        }
        m.vx = m.vx || 0; m.vy = m.vy || 0;
        const k8 = Math.min(1, dt * 10);
        m.vx += (wx - m.vx) * k8; m.vy += (wy - m.vy) * k8;
        const sp = Math.hypot(m.vx, m.vy);
        m.moving = sp > 30;
        if (sp > 1) {
          const np = map.moveWithCollision(m.x, m.y, m.vx * dt, m.vy * dt, 10);
          if (Math.hypot(np.x - m.x, np.y - m.y) < sp * dt * 0.2 && d0 > 60 && !map.hasLineOfSight(m.x, m.y, gx, gy)) {
            // hängt fest: zum Spieler zurückspringen
            if (Math.hypot(this.x - m.x, this.y - m.y) > 160) { m.x = this.x; m.y = this.y; m.target = null; m.vx = m.vy = 0; }
          } else { m.x = np.x; m.y = np.y; }
        }
        // Diener sind eine Mauer: Gegner kommen nicht durch sie hindurch
        if (m.rise <= 0) for (const e of enemiesNow) {
          if (!e.active || e.type.isBoss || e.fly) continue;
          const ex = e.x - m.x, ey = e.y - m.y, ed = Math.hypot(ex, ey), mn = e.radius + 9 * sc;
          if (ed > 0.01 && ed < mn) {
            const push = (mn - ed) * 0.6;
            const np2 = map.moveWithCollision(e.x, e.y, ex / ed * push, ey / ed * push, e.radius);
            e.x = np2.x; e.y = np2.y;
          }
        }
        // Blickrichtung: zum Gegner, sonst in Laufrichtung (kein Zappeln)
        if (m.target && m.target.active && !tooFar) m.facing = Math.atan2(m.target.y - m.y, m.target.x - m.x);
        else if (Math.abs(m.vx) > 25) m.facing = m.vx < 0 ? Math.PI : 0;
        const dx = (m.target ? m.target.x : gx) - m.x, dy = (m.target ? m.target.y : gy) - m.y, d = Math.hypot(dx, dy);
        if (m.target && m.target.active && d <= m.target.radius + 18 * (m.scale || 1) && m.atk <= 0) {
          m.atk = (0.7 + Math.random() * 0.15) / spd;
          m.swing = 0.28;
          const k = new Vec(dx, dy).normalize();
          const tgt = m.target;
          const isCrit = crit > 0 && Math.random() < Math.min(0.9, 0.2 * crit);
          const hd = dmg * (m.king ? 3 : 1) * Math.pow(2.2, (m.lvl || 1) - 1) * (isCrit ? 2 : 1);
          world.damageEnemy(tgt, hd, isCrit, k.x * 90 * (giant || m.king ? 1.6 : 1), k.y * 90 * (giant || m.king ? 1.6 : 1), rgb(170, 255, 190));
          if (vamp) this.heal(2 * vamp);
          if (fire && tgt.applyStatus) {
            // Höllenfeuer: Brand stapelt sich und wird immer stärker
            const ex = tgt.statusEffects && tgt.statusEffects.get('BURN');
            const mag = Math.max(4, hd * 0.35 * fire) + (ex ? Math.min(ex.magnitude * 0.5, hd * fire) : 0);
            tgt.applyStatus('BURN', 3.5, mag);
            world.getParticles().spawnBurst(tgt.x, tgt.y, 5, 30, 120, 3, 0.3, rgb(255, 140, 40), true);
          }
          if (giant || m.king) {
            // Koloss: trifft auch Gegner daneben
            for (const e of world.getEnemies()) {
              if (e === tgt || !e.active || Math.hypot(e.x - tgt.x, e.y - tgt.y) > 46 + 8 * giant + (m.king ? 30 : 0)) continue;
              world.damageEnemy(e, hd * 0.5, false, k.x * 60, k.y * 60, rgb(170, 255, 190));
            }
          }
        }
        // Seelenschützen: Fernschuss
        if (soul && m.rise <= 0 && m.target && m.target.active) {
          m.shot -= dt;
          if (m.shot <= 0) {
            m.shot = Math.max(0.5, 1.6 / (1 + 0.3 * (soul - 1))) / spd;
            const ang = Math.atan2(m.target.y - m.y, m.target.x - m.x), v = Vec.fromAngle(ang, 520);
            const pr = new Projectile(m.x, m.y - 10, v.x, v.y, 5, dmg * 0.6 * (m.king ? 3 : 1) * Math.pow(2.2, (m.lvl || 1) - 1), true, 0.9, this.heroClass.accentColor);
            pr.kind = 'soul';
            world.spawnProjectile(pr);
          }
          world.getParticles().spawnBurst(m.target.x, m.target.y, 4, 30, 110, 3, 0.2, this.heroClass.accentColor, true);
        }
      }
    }
    onEnemyKilled(e, world) {
      if (this.heroClass.id !== 'SUMMONER') return;
      const chance = e.elite || e.type.isBoss || this.getUpgradeCount('MINION_LORD') > 0 ? 1 : 0.2 + 0.1 * this.getUpgradeCount('MINION_HORDE');
      if (world.getRandom().nextDouble() < chance) this.raiseMinion(e.x, e.y, world);
    }

    trySkillQ(world) {
      if (this.skillQTimer > 0) return false;
      this.skillQTimer = this.heroClass.skillQCooldown * this.getCooldownScale();
      const base = this.getEffectiveDamage();
      const parts = world.getParticles();
      if (this.heroClass.id === 'VANGUARD') {
        const radius = 128;
        parts.spawnShockwave(this.x, this.y, radius, 0.28, this.heroClass.primaryColor);
        parts.spawnSlash(this.x, this.y, 0, 355, radius * 0.85, this.heroClass.accentColor);
        world.getCamera().addShake(0.32);
        for (const e of world.getEnemies().slice()) {
          if (!e.active) continue;
          if (this.pos().distanceTo(e.pos()) <= radius + e.radius) {
            const dir = new Vec(e.x - this.x, e.y - this.y).normalize();
            world.damageEnemy(e, base * 1.9, true, dir.x * 360, dir.y * 360);
            e.applyStatus('STUN', 0.85, 1);
          }
        }
      } else if (this.heroClass.id === 'ARCANIST') {
        const radius = 155;
        parts.spawnShockwave(this.x, this.y, radius, 0.35, rgb(110, 235, 255));
        parts.spawnBurst(this.x, this.y, 26, 70, 240, 5, 0.45, rgb(150, 245, 255), true);
        world.getCamera().addShake(0.28);
        for (const e of world.getEnemies().slice()) {
          if (!e.active) continue;
          if (this.pos().distanceTo(e.pos()) <= radius + e.radius) {
            const dir = new Vec(e.x - this.x, e.y - this.y).normalize();
            world.damageEnemy(e, base * 1.65, false, dir.x * 220, dir.y * 220);
            e.applyStatus('SLOW', 3.2, 0.55);
          }
        }
      } else if (this.heroClass.id === 'BARBARIAN') {
        // Axtwurf: große, sich drehende Axt, die alles durchschlägt
        const v = Vec.fromAngle(this.facingAngle, 520);
        const p = new Projectile(this.x, this.y, v.x, v.y, 13, base * 2.0, true, 0.9, this.heroClass.accentColor);
        p.kind = 'axe'; p.pierceLeft = 99;
        world.spawnProjectile(p);
        world.getCamera().addShake(0.12);
      } else if (this.heroClass.id === 'RANGER') {
        // Pfeilregen auf die Zielposition
        const aim = world.getAimWorld ? world.getAimWorld() : new Vec(this.x + Math.cos(this.facingAngle) * 220, this.y + Math.sin(this.facingAngle) * 220);
        for (let i = 0; i < 8; i++) {
          const ox = i === 0 ? 0 : world.getRandom().nextDouble(-70, 70);
          const oy = i === 0 ? 0 : world.getRandom().nextDouble(-70, 70);
          const hz = new HazardZone(aim.x + ox, aim.y + oy, 42, 0.3 + i * 0.06, base * 1.15, false, rgb(200, 255, 140));
          hz.kind = 'arrows';
          world.spawnHazardZone(hz);
        }
      } else if (this.heroClass.id === 'PALADIN') {
        // Heiliger Hammer: fliegt geradeaus, durchschlägt und betäubt
        const v = Vec.fromAngle(this.facingAngle, 480);
        const p = new Projectile(this.x, this.y, v.x, v.y, 12, base * 1.7, true, 1.0, rgb(255, 235, 150));
        p.kind = 'hammer'; p.pierceLeft = 99;
        p.applyStatus = 'STUN'; p.statusDuration = 0.6; p.statusMagnitude = 1;
        world.spawnProjectile(p);
      } else if (this.heroClass.id === 'MONK') {
        // Flugtritt: schießt nach vorne, trifft und betäubt alles auf dem Weg
        const dir = Vec.fromAngle(this.facingAngle, 1);
        this.dashDirX = dir.x; this.dashDirY = dir.y;
        this.dashTimer = 0.3; this.afterimageTick = 0;
        this.invulnTimer = Math.max(this.invulnTimer, 0.36);
        this.kickTimer = 0.34; this.kickHit = new Set(); this.kickDamage = base * 2.4;
        parts.spawnShockwave(this.x, this.y, 46, 0.2, this.heroClass.accentColor);
        world.getCamera().addShake(0.12);
      } else if (this.heroClass.id === 'ALCHEMIST') {
        // Säuretrank: landet und hinterlässt 5 s eine ätzende Pfütze
        const t = this.aimPoint(world, 340, 40);
        const hz = this.throwFlask(t.x, t.y, base * 1.0, false, 'acid', true, world);
        const z = new LingerZone(t.x, t.y, 92, 5, base * 0.45, false, rgb(170, 255, 60), 'acid');
        z.status = 'POISON'; z.statusDuration = 2.5; z.statusMagnitude = 4;
        hz.linger = z;
      } else if (this.heroClass.id === 'CRYOMANCER') {
        // Frostnova: alles in der Nähe friert ein
        const radius = 145;
        parts.spawnShockwave(this.x, this.y, radius, 0.35, rgb(170, 230, 255));
        parts.spawnBurst(this.x, this.y, 30, 70, 260, 4.5, 0.5, rgb(210, 245, 255), true);
        world.getCamera().addShake(0.25);
        for (const e of world.getEnemies().slice()) {
          if (!e.active || this.pos().distanceTo(e.pos()) > radius + e.radius) continue;
          const dir = new Vec(e.x - this.x, e.y - this.y).normalize();
          world.damageEnemy(e, base * 1.2, false, dir.x * 160, dir.y * 160);
          if (e.active) this.freezeEnemy(e, 1.6, world);
        }
      } else if (this.heroClass.id === 'SUMMONER') {
        // Verschmelzen: je 2 gleiche Diener → 1 stärkerer
        if (!this.mergeMinions(world)) this.skillQTimer = 0.3;
      } else {
        const blades = 9, cone = 135 * Math.PI / 180;
        const start = this.facingAngle - cone / 2;
        for (let i = 0; i < blades; i++) {
          const a = start + cone * i / (blades - 1);
          const v = Vec.fromAngle(a, 660);
          const p = new Projectile(this.x, this.y, v.x, v.y, 5.5, base * 1.25, true, 0.9, this.heroClass.accentColor);
          p.kind = 'dagger';
          p.pierceLeft = 2;
          p.applyStatus = 'POISON'; p.statusDuration = 3; p.statusMagnitude = 5;
          world.spawnProjectile(p);
        }
        parts.spawnDirectionalSpark(this.x, this.y, this.facingAngle, cone * 0.5, 14, 220, this.heroClass.accentColor);
      }
      world.publishEvent('SkillCast', { slot: 1 });
      return true;
    }

    trySkillE(aimWorld, world) {
      if (this.skillETimer > 0) return false;
      this.skillETimer = this.heroClass.skillECooldown * this.getCooldownScale();
      const base = this.getEffectiveDamage();
      const parts = world.getParticles();
      if (this.heroClass.id === 'VANGUARD') {
        this.invulnTimer = Math.max(this.invulnTimer, 1.6);
        this.shield = Math.min(this.maxShield + 40, this.shield + 40);
        parts.spawnShockwave(this.x, this.y, 145, 0.4, rgb(255, 220, 100));
        world.addFloatingText(new FloatingText(this.x, this.y - 28, 'AEGIS!', rgb(255, 225, 110), 16, 0.9));
        for (const e of world.getEnemies().slice()) {
          if (e.active && this.pos().distanceTo(e.pos()) <= 145) {
            const dir = new Vec(e.x - this.x, e.y - this.y).normalize();
            world.damageEnemy(e, base * 2.1, true, dir.x * 420, dir.y * 420);
          }
        }
      } else if (this.heroClass.id === 'ARCANIST') {
        for (let i = 0; i < 5; i++) {
          const ox = i === 0 ? 0 : world.getRandom().nextDouble(-78, 78);
          const oy = i === 0 ? 0 : world.getRandom().nextDouble(-78, 78);
          const hz = new HazardZone(aimWorld.x + ox, aimWorld.y + oy, 68, 0.32 + i * 0.10, base * 2.2, false, rgb(255, 118, 66));
          hz.kind = 'meteor';
          world.spawnHazardZone(hz);
        }
        world.getCamera().addShake(0.35);
      } else if (this.heroClass.id === 'BARBARIAN') {
        this.applyStatus('RAGE', 6, 1);
        parts.spawnShockwave(this.x, this.y, 110, 0.3, rgb(255, 70, 40));
        world.getCamera().addShake(0.25);
        world.addFloatingText(new FloatingText(this.x, this.y - 28, 'RAGE!', rgb(255, 90, 60), 16, 0.9));
      } else if (this.heroClass.id === 'RANGER') {
        // Salto rückwärts + Fächer aus durchschlagenden Pfeilen
        const back = Vec.fromAngle(this.facingAngle + Math.PI, 1);
        this.dashDirX = back.x; this.dashDirY = back.y;
        this.dashTimer = Config.DASH_DURATION * 1.3;
        this.invulnTimer = Math.max(this.invulnTimer, 0.35);
        for (let i = -2; i <= 2; i++) {
          const a = this.facingAngle + i * 0.17;
          const v = Vec.fromAngle(a, 880);
          const p = new Projectile(this.x, this.y, v.x, v.y, 5, base * 1.3, true, 1.0, this.heroClass.accentColor);
          p.kind = 'arrow'; p.pierceLeft = 3;
          p.applyStatus = 'SLOW'; p.statusDuration = 2; p.statusMagnitude = 0.4;
          world.spawnProjectile(p);
        }
      } else if (this.heroClass.id === 'PALADIN') {
        this.heal(this.maxHp * 0.15);
        this.applyStatus('CONSECRATE', 5, 1);
        this.consecrateTick = 0.5;
        parts.spawnShockwave(this.x, this.y, 125, 0.4, rgb(255, 230, 140));
        world.addFloatingText(new FloatingText(this.x, this.y - 28, '+' + Math.round(this.maxHp * 0.15) + ' HP', rgb(140, 255, 160), 16, 0.9));
      } else if (this.heroClass.id === 'MONK') {
        // Hundert Fäuste: viel schneller schlagen und öfter ausweichen
        this.applyStatus('FISTS', 4, 1);
        parts.spawnShockwave(this.x, this.y, 100, 0.3, this.heroClass.accentColor);
        world.addFloatingText(new FloatingText(this.x, this.y - 28, CH.I18n.isDe() ? 'HUNDERT FÄUSTE!' : 'HUNDRED FISTS!', this.heroClass.accentColor, 15, 0.9));
      } else if (this.heroClass.id === 'ALCHEMIST') {
        // Riesentrank: größer, stärker, zäher
        this.applyStatus('GIANT', 6, 1);
        this.heal(this.maxHp * 0.12);
        parts.spawnShockwave(this.x, this.y, 110, 0.35, rgb(255, 128, 220));
        world.getCamera().addShake(0.2);
        world.addFloatingText(new FloatingText(this.x, this.y - 30, CH.I18n.isDe() ? 'RIESE!' : 'GIANT!', rgb(255, 150, 225), 16, 0.9));
      } else if (this.heroClass.id === 'CRYOMANCER') {
        // Schneesturm am Zielpunkt: Schaden und Kälte, friert nach und nach ein
        const t = this.aimPoint(world, 360, 0);
        const z = new LingerZone(t.x, t.y, 125, 5, base * 0.35, false, rgb(190, 235, 255), 'blizzard');
        z.chill = 1;
        world.spawnLingerZone(z);
        parts.spawnShockwave(t.x, t.y, 125, 0.4, rgb(200, 240, 255));
      } else if (this.heroClass.id === 'SUMMONER') {
        // Seelenexplosion: alle Diener explodieren und heilen – ohne Diener werden drei erweckt
        if (this.minions.some(m => !m.king)) {
          for (const m of this.minions) {
            if (m.king) continue;
            this.triggerExplosion(m.x, m.y, base * 2.2, world, 85);
            parts.spawnShockwave(m.x, m.y, 85, 0.3, this.heroClass.accentColor);
          }
          this.heal(this.maxHp * 0.04 * this.minions.length);
          world.addFloatingText(new FloatingText(this.x, this.y - 28, '+' + Math.round(this.maxHp * 0.04 * this.minions.length) + ' HP', rgb(140, 255, 160), 15, 0.9));
          this.minions = this.minions.filter(m => m.king);
          world.getCamera().addShake(0.3);
        } else {
          for (let i = 0; i < 3; i++) { const a = this.facingAngle + (i - 1) * 2.1; this.raiseMinion(this.x + Math.cos(a) * 34, this.y + Math.sin(a) * 34, world); }
        }
      } else {
        this.applyStatus('FRENZY', 5, 0.45);
        this.dashCooldownTimer = 0;
        this.skillQTimer = 0;
        parts.spawnShockwave(this.x, this.y, 90, 0.25, this.heroClass.primaryColor);
        world.addFloatingText(new FloatingText(this.x, this.y - 28, 'FRENZY!', this.heroClass.accentColor, 16, 0.9));
      }
      world.publishEvent('SkillCast', { slot: 2 });
      return true;
    }

    applyWeaponOnHitEffects(hit, dealt, crit, world) {
      if (this.getUpgradeCount('PHOENIX_SOUL') > 0) hit.applyStatus('BURN', 3, 7);
      const chain = this.getUpgradeCount('CHAIN_LIGHTNING');
      if (chain > 0) {
        let closest = null, best = 185 * 185;
        for (const o of world.getEnemies()) {
          if (!o.active || o === hit) continue;
          const d2 = hit.pos().distanceSquaredTo(o.pos());
          if (d2 < best) { best = d2; closest = o; }
        }
        if (closest) {
          world.getParticles().spawnLightning(hit.x, hit.y, closest.x, closest.y, rgb(115, 225, 255));
          world.damageEnemy(closest, dealt * (0.45 + 0.15 * chain), false, 0, 0);
        }
      }
      if (crit && this.getUpgradeCount('EXPLOSIVE_IMPACT') > 0) this.triggerExplosion(hit.x, hit.y, dealt * 0.55, world);
    }

    triggerExplosion(ex, ey, dmg, world, radius = 78) {
      world.getParticles().spawnShockwave(ex, ey, radius, 0.24, rgb(255, 145, 70));
      world.getParticles().spawnBurst(ex, ey, radius > 60 ? 14 : 8, 50, 180, 4.5, 0.35, rgb(255, 180, 75), true);
      for (const e of world.getEnemies().slice()) {
        if (!e.active) continue;
        if (Math.hypot(e.x - ex, e.y - ey) <= radius + e.radius) world.damageEnemy(e, dmg, false, 0, 0);
      }
    }

    applyExecutioner(dmg, e) {
      const s = this.getUpgradeCount('EXECUTIONER');
      return (s > 0 && e.hp < e.maxHp * 0.40) ? dmg * (1 + 0.40 * s) : dmg;
    }

    onStatusDotTick(type, dmg, world) {
      // Gift/Brand am Spieler (z. B. Giftpilz): eigener Weg ohne Unverwundbarkeit nach dem Treffer
      if (world.damagePlayerDot) world.damagePlayerDot(dmg, type);
      else if (!this.isInvulnerable()) world.damagePlayer(dmg, 0, 0);
    }
  }
  CH.Player = Player;

  // -------------------------------------------------------------------------
  // Projektil
  // -------------------------------------------------------------------------
  class Projectile {
    constructor(x, y, vx, vy, radius, damage, fromPlayer, life, color) {
      this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.radius = radius; this.damage = damage;
      this.fromPlayer = fromPlayer; this.life = life; this.color = color;
      this.crit = false; this.pierceLeft = 0; this.bouncesLeft = 0; this.homing = false; this.explosive = false;
      this.applyStatus = null; this.statusDuration = 0; this.statusMagnitude = 0;
      this.active = true; this.hitEnemies = new Set();
      this.kind = fromPlayer ? 'bolt' : 'orb'; // nur für die Darstellung
      this.trail = [];
    }

    update(dt, world) {
      if (!this.active) return;
      this.life -= dt;
      if (this.life <= 0) { this.active = false; return; }
      this.trail.push(this.x, this.y);
      if (this.trail.length > 16) this.trail.splice(0, 2);
      // Bumerang-Schwert (Lebende Rüstung): fliegt raus und kehrt zum Besitzer zurück (dann auch durch Wände)
      if (this.returnAfter !== undefined) {
        this.age = (this.age || 0) + dt;
        if (this.age > this.returnAfter) {
          const o = this.owner;
          if (!o || !o.active) { this.active = false; return; }
          const sp = Math.hypot(this.vx, this.vy), dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy) || 1;
          this.vx = dx / d * sp; this.vy = dy / d * sp; this.life = Math.max(this.life, 0.5);
          if (d < o.radius + 6) { this.active = false; return; }
          this.x += this.vx * dt; this.y += this.vy * dt;
          return;
        }
      }
      // Seelenkugeln (Irrlicht) folgen dem Spieler ein wenig
      if (this.enemyHoming && !this.fromPlayer) {
        const pl = world.getPlayer(), speed = Math.hypot(this.vx, this.vy);
        const des = new Vec(pl.x - this.x, pl.y - this.y).normalize().scale(speed), turn = Math.min(1, dt * this.enemyHoming);
        this.vx += (des.x - this.vx) * turn; this.vy += (des.y - this.vy) * turn;
        const ns = Math.hypot(this.vx, this.vy); if (ns > 1e-4) { this.vx = this.vx / ns * speed; this.vy = this.vy / ns * speed; }
      }
      if (this.homing && this.fromPlayer) {
        let nearest = null, best = 280 * 280;
        for (const e of world.getEnemies()) {
          if (!e.active) continue;
          const d2 = (e.x - this.x) ** 2 + (e.y - this.y) ** 2;
          if (d2 < best) { best = d2; nearest = e; }
        }
        if (nearest) {
          const speed = Math.hypot(this.vx, this.vy);
          const des = new Vec(nearest.x - this.x, nearest.y - this.y).normalize().scale(speed);
          const turn = Math.min(1, dt * 4.5);
          this.vx += (des.x - this.vx) * turn;
          this.vy += (des.y - this.vy) * turn;
          const ns = Math.hypot(this.vx, this.vy);
          if (ns > 1e-4) { this.vx = this.vx / ns * speed; this.vy = this.vy / ns * speed; }
        }
      }
      const map = world.getMap();
      const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
      const hitX = map.collidesCircleWithWalls(nx, this.y, this.radius);
      const hitY = map.collidesCircleWithWalls(this.x, ny, this.radius);
      if (hitX || hitY) {
        if (this.bouncesLeft > 0) {
          this.bouncesLeft--;
          if (hitX) this.vx = -this.vx;
          if (hitY) this.vy = -this.vy;
          this.x += this.vx * dt * 0.5;
          this.y += this.vy * dt * 0.5;
        } else {
          this.active = false;
          world.getParticles().spawnBurst(this.x, this.y, 5, 30, 90, 3.5, 0.22, this.color, true);
        }
      } else {
        this.x = nx; this.y = ny;
      }
    }
  }
  CH.Projectile = Projectile;

  // -------------------------------------------------------------------------
  // Gegner-KI (Strategy Pattern)
  // -------------------------------------------------------------------------
  /** Sichtlinie für einen ganzen Körper: Mittellinie plus zwei seitlich versetzte Linien (Radius). */
  function clearPathFor(map, x0, y0, x1, y1, r) {
    if (!map.hasLineOfSight(x0, y0, x1, y1)) return false;
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 1) return true;
    const nx = -dy / len * (r + 2), ny = dx / len * (r + 2);
    return map.hasLineOfSight(x0 + nx, y0 + ny, x1 + nx, y1 + ny) && map.hasLineOfSight(x0 - nx, y0 - ny, x1 - nx, y1 - ny);
  }

  function moveTargetAlongPath(enemy, goal, world) {
    const map = world.getMap();
    // Direkt nur dann, wenn der ganze Körper frei durchpasst – sonst bleibt er an Ecken hängen
    if (clearPathFor(map, enemy.x, enemy.y, goal.x, goal.y, enemy.radius)) { enemy.currentPath = []; return goal; }
    if (enemy.pathRecalcTimer <= 0 || !enemy.currentPath.length) {
      enemy.pathRecalcTimer = 0.40;
      enemy.currentPath = world.getPathfinder().findPath(map, enemy.pos(), goal).slice();
    }
    const reach = Math.max(16, enemy.radius * 0.9);
    while (enemy.currentPath.length) {
      const wp = enemy.currentPath[0];
      // Abkürzen: nächsten Wegpunkt nehmen, wenn er schon frei erreichbar ist
      if (enemy.currentPath.length > 1) {
        const nx = enemy.currentPath[1];
        if (enemy.pos().distanceTo(wp) < reach || clearPathFor(map, enemy.x, enemy.y, nx.x, nx.y, enemy.radius)) { enemy.currentPath.shift(); continue; }
      }
      return wp;
    }
    return goal;
  }

  function moveEnemy(enemy, world, dirX, dirY, speed, knockFactor, dt) {
    const map = world.getMap();
    const wantX = dirX * speed * dt, wantY = dirY * speed * dt;
    const kx = enemy.knockVx * knockFactor * dt, ky = enemy.knockVy * knockFactor * dt;
    let np = map.moveWithCollision(enemy.x, enemy.y, wantX + kx, wantY + ky, enemy.radius);
    const want = Math.hypot(wantX, wantY);
    if (want > 0.05) {
      const got = Math.hypot(np.x - enemy.x - kx, np.y - enemy.y - ky);
      // Hängt an einer Wand/Ecke: seitlich ausweichen (Richtung leicht drehen) und Weg neu berechnen
      if (got < want * 0.4) {
        const base = Math.atan2(dirY, dirX);
        let best = np, bestGain = Math.hypot(np.x - enemy.x, np.y - enemy.y);
        const side = enemy.slideSide || 1;
        for (const rot of [0.7 * side, -0.7 * side, 1.3 * side, -1.3 * side]) {
          const a = base + rot;
          const t = map.moveWithCollision(enemy.x, enemy.y, Math.cos(a) * speed * dt + kx, Math.sin(a) * speed * dt + ky, enemy.radius);
          // nur Ausweichrichtungen, die noch grob zum Ziel führen
          const prog = (t.x - enemy.x) * dirX + (t.y - enemy.y) * dirY;
          const gain = Math.hypot(t.x - enemy.x, t.y - enemy.y);
          if (prog > -0.2 * gain && gain > bestGain + 0.05) { best = t; bestGain = gain; enemy.slideSide = Math.sign(rot) || 1; }
        }
        np = best;
        enemy.stuckTime = (enemy.stuckTime || 0) + dt;
        if (enemy.stuckTime > 0.25) { enemy.pathRecalcTimer = 0; enemy.stuckTime = 0; }
      } else enemy.stuckTime = 0;
    }
    enemy.x = np.x; enemy.y = np.y;
  }

  class ChaseBehavior {
    constructor(speedScale) { this.speedScale = speedScale; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      // Schleime hüpfen: schnelle Sprünge und kurze Landephasen, im Mittel gleich schnell wie zuvor
      enemy.hop = Math.abs(Math.sin((enemy.animTime + enemy.animOffset) * Math.PI * 1.6));
      speed *= 0.6 + 0.63 * enemy.hop;
      const target = moveTargetAlongPath(enemy, player.pos(), world);
      const dir = target.sub(enemy.pos()).normalize();
      enemy.facingAngle = dir.angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);
    }
  }

  class RangedKiteBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.aimTimer = 0; this.lockedAngle = 0; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      const dist = enemy.pos().distanceTo(player.pos());
      const hasLos = world.getMap().hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();

      if (this.aimTimer > 0) {
        this.aimTimer -= dt;
        enemy.telegraphing = true;
        enemy.aimProgress = 1 - this.aimTimer / 0.45;
        enemy.telegraphX1 = enemy.x; enemy.telegraphY1 = enemy.y;
        enemy.telegraphX2 = enemy.x + Math.cos(this.lockedAngle) * 320;
        enemy.telegraphY2 = enemy.y + Math.sin(this.lockedAngle) * 320;
        enemy.telegraphColor = rgb(255, 78, 78);
        enemy.facingAngle = this.lockedAngle;
        if (this.aimTimer <= 0) {
          enemy.telegraphing = false;
          enemy.aimProgress = 0;
          const v = Vec.fromAngle(this.lockedAngle, 345);
          const arrow = new Projectile(enemy.x + Math.cos(this.lockedAngle) * 14, enemy.y + Math.sin(this.lockedAngle) * 14,
            v.x, v.y, 5.5, 14, false, 2.0, rgb(255, 95, 75));
          arrow.kind = 'arrow';
          arrow.level = enemy.level;
          world.spawnProjectile(arrow);
          enemy.attackCooldownTimer = 1.65;
        } else {
          moveEnemy(enemy, world, 0, 0, 0, 1, dt);
          return;
        }
      }

      enemy.telegraphing = false;
      let md;
      if (!hasLos || dist > 330) {
        md = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      } else if (dist < 170) {
        md = enemy.pos().sub(player.pos()).normalize();
      } else {
        const toP = player.pos().sub(enemy.pos()).normalize();
        md = new Vec(-toP.y, toP.x);
        speed *= 0.55;
      }
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, md.x, md.y, speed, 1, dt);

      if (hasLos && dist < 390 && enemy.attackCooldownTimer <= 0) {
        this.aimTimer = 0.45;
        // Vorhalt: Der Schütze zielt dorthin, wo der Spieler gleich sein wird (teilweise Vorhersage)
        const t = 0.45 + dist / 345;
        const px = player.x + player.vx * t * 0.5, py = player.y + player.vy * t * 0.5;
        const leadOk = world.getMap().hasLineOfSight(enemy.x, enemy.y, px, py);
        this.lockedAngle = leadOk ? Math.atan2(py - enemy.y, px - enemy.x) : player.pos().sub(enemy.pos()).angle();
      }
    }
  }

  class ChargeBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.phase = 'CHASE'; this.phaseTimer = 0; this.cdx = 0; this.cdy = 0; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      const dist = enemy.pos().distanceTo(player.pos());
      const hasLos = world.getMap().hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      enemy.chargePhase = this.phase;
      if (this.phase === 'CHASE') {
        enemy.telegraphing = false;
        const speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
        const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
        enemy.facingAngle = dir.angle();
        moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);
        if (hasLos && dist < 245 && enemy.attackCooldownTimer <= 0) {
          this.phase = 'WINDUP';
          this.phaseTimer = 0.55;
          const c = player.pos().sub(enemy.pos()).normalize();
          this.cdx = c.x; this.cdy = c.y;
          enemy.facingAngle = c.angle();
        }
      } else if (this.phase === 'WINDUP') {
        this.phaseTimer -= dt;
        enemy.windup = 1 - this.phaseTimer / 0.55;
        enemy.telegraphing = true;
        enemy.telegraphWidth = enemy.radius * 2;
        enemy.telegraphX1 = enemy.x; enemy.telegraphY1 = enemy.y;
        enemy.telegraphX2 = enemy.x + this.cdx * 260; enemy.telegraphY2 = enemy.y + this.cdy * 260;
        enemy.telegraphColor = rgb(255, 60, 40);
        if (this.phaseTimer <= 0) {
          enemy.telegraphing = false;
          enemy.windup = 0;
          this.phase = 'CHARGING';
          this.phaseTimer = 0.52;
        }
      } else {
        this.phaseTimer -= dt;
        // In der ersten Hälfte des Sturmangriffs lenkt der Berserker leicht nach
        if (this.phaseTimer > 0.26) {
          const want = Math.atan2(player.y - enemy.y, player.x - enemy.x);
          const cur = Math.atan2(this.cdy, this.cdx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 1.5 * dt;
          const na = cur + CH.clamp(diff, -maxTurn, maxTurn);
          this.cdx = Math.cos(na); this.cdy = Math.sin(na);
          enemy.facingAngle = na;
        }
        const cs = 440 * this.speedScale;
        const dx = this.cdx * cs * dt, dy = this.cdy * cs * dt;
        if (world.getMap().collidesCircleWithWalls(enemy.x + dx, enemy.y + dy, enemy.radius)) {
          this.phase = 'CHASE';
          enemy.attackCooldownTimer = 2.1;
          enemy.applyStatus('STUN', 1.15, 1);
          world.getCamera().addShake(0.22);
          world.getParticles().spawnBurst(enemy.x, enemy.y, 12, 40, 160, 4.5, 0.3, rgb(255, 200, 90), true);
          world.getParticles().spawnDebris(enemy.x + this.cdx * enemy.radius, enemy.y + this.cdy * enemy.radius, 10, rgb(120, 112, 130));
          world.addFloatingText(new FloatingText(enemy.x, enemy.y - 22, 'STUN!', rgb(255, 220, 80), 14, 0.75));
        } else {
          enemy.x += dx; enemy.y += dy;
          world.getParticles().spawnAfterimage(enemy.x, enemy.y, enemy.radius * 0.85, rgb(235, 88, 68));
          if (this.phaseTimer <= 0) { this.phase = 'CHASE'; enemy.attackCooldownTimer = 2.0; }
        }
      }
    }
  }

  class NecromancerBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.summonCooldown = 3.2; this.blinkCooldown = 2.5; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      const map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      const speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      const rate = world.getDifficulty().enemyAttackRate;
      this.summonCooldown = Math.max(0, this.summonCooldown - dt * rate);
      this.blinkCooldown = Math.max(0, this.blinkCooldown - dt * rate);

      // Schattensprung: Kommt der Spieler zu nah, teleportiert sich der Nekromant weg
      if (dist < 125 && this.blinkCooldown <= 0) {
        const away = enemy.pos().sub(player.pos()).normalize();
        const base = away.lengthSquared() > 0 ? away.angle() : 0;
        for (const rot of [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65]) {
          const a = base + rot;
          const tx = enemy.x + Math.cos(a) * 175, ty = enemy.y + Math.sin(a) * 175;
          if (!map.collidesCircleWithWalls(tx, ty, enemy.radius + 2) && map.hasLineOfSight(enemy.x, enemy.y, tx, ty)) {
            world.getParticles().spawnBurst(enemy.x, enemy.y, 16, 40, 160, 5, 0.45, rgb(150, 70, 230), true);
            world.getParticles().spawnShockwave(enemy.x, enemy.y, 46, 0.25, rgb(185, 95, 255));
            enemy.x = tx; enemy.y = ty;
            enemy.currentPath = [];
            world.getParticles().spawnBurst(tx, ty, 16, 40, 160, 5, 0.45, rgb(150, 70, 230), true);
            world.publishEvent('Blink', {});
            break;
          }
        }
        this.blinkCooldown = 6.5;
      }

      let dir = Vec.ZERO;
      if (dist < 200) dir = enemy.pos().sub(player.pos()).normalize();
      else if (dist > 360 || !map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      }
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);

      const canSummon = world.getEnemies().length < 26;
      enemy.casting = canSummon && this.summonCooldown < 0.8 ? 1 - this.summonCooldown / 0.8 : 0;
      if (this.summonCooldown <= 0 && canSummon) {
        this.summonCooldown = 5.5;
        const a = world.getRandom().nextDouble(0, Math.PI * 2);
        const sx = enemy.x + Math.cos(a) * 44, sy = enemy.y + Math.sin(a) * 44;
        if (!map.collidesCircleWithWalls(sx, sy, 14)) {
          const m = new Enemy(sx, sy, EnemyType.SLIME, enemy.homeRoomId, 0.75, this.speedScale);
          m.alerted = true;
          m.spawnFade = 0.5;
          m.level = enemy.level;
          world.spawnEnemy(m);
          world.getParticles().spawnBurst(sx, sy, 12, 30, 120, 4, 0.35, rgb(185, 85, 255), true);
          world.getParticles().spawnShockwave(sx, sy, 40, 0.3, rgb(185, 85, 255));
          world.addFloatingText(new FloatingText(enemy.x, enemy.y - 24, 'SUMMON!', rgb(205, 130, 255), 13, 0.7));
        }
      }
      if (enemy.attackCooldownTimer <= 0 && map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        enemy.attackCooldownTimer = 2.2;
        for (let i = -1; i <= 1; i++) {
          const a = enemy.facingAngle + i * 0.22;
          const v = Vec.fromAngle(a, 270);
          const pr = new Projectile(enemy.x, enemy.y, v.x, v.y, 6, 12, false, 2.3, rgb(196, 92, 255));
          pr.kind = 'skull';
          pr.level = enemy.level;
          world.spawnProjectile(pr);
        }
      }
    }
  }

  /** Zünderkäfer: rennt auf den Spieler zu, zündet in der Nähe und explodiert nach kurzer Lunte. */
  class BomberBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.armed = false; this.fuse = 0; this.total = 1; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      if (this.armed) {
        this.fuse -= dt;
        enemy.fuseProgress = CH.clamp(1 - this.fuse / this.total, 0, 1);
        moveEnemy(enemy, world, 0, 0, 0, 1, dt);
        if (this.fuse <= 0) enemy.active = false; // die Explosion übernimmt die HazardZone
        return;
      }
      const dist = enemy.pos().distanceTo(player.pos());
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      speed *= 0.85 + 0.3 * Math.abs(Math.sin((enemy.animTime + enemy.animOffset) * 14));
      const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      enemy.facingAngle = dir.angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);
      if (dist < 74 && world.getMap().hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        this.armed = true;
        enemy.armed = true;
        this.total = this.fuse = 0.95 / Math.sqrt(world.getDifficulty().enemyAttackRate);
        const dmg = enemy.elite ? 28 : 22;
        const hz = new HazardZone(enemy.x, enemy.y, 80, this.total, dmg, true, rgb(255, 128, 40));
        hz.kind = 'bomb';
        hz.level = enemy.level;
        world.spawnHazardZone(hz);
        world.addFloatingText(new FloatingText(enemy.x, enemy.y - 20, '!!', rgb(255, 170, 60), 16, 0.6));
      }
    }
  }

  /** Zeitphantom: umkreist den Spieler, markiert einen Punkt hinter ihm, teleportiert sich und stößt zu. */
  class WraithBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.state = 'STALK'; this.timer = 1.8; this.orbit = 1; this.ldx = 0; this.ldy = 0; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      const map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      const los = map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      enemy.wraithState = this.state;
      if (this.state === 'STALK') {
        enemy.marking = false;
        let md;
        if (!los || dist > 250) md = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
        else if (dist < 135) md = enemy.pos().sub(player.pos()).normalize();
        else {
          const toP = player.pos().sub(enemy.pos()).normalize();
          md = new Vec(-toP.y * this.orbit, toP.x * this.orbit);
          speed *= 0.75;
        }
        enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
        moveEnemy(enemy, world, md.x, md.y, speed, 1, dt);
        this.timer -= dt * world.getDifficulty().enemyAttackRate;
        if (this.timer <= 0 && los && dist < 340) {
          const base = Math.atan2(player.y - enemy.y, player.x - enemy.x); // Richtung Spieler -> dahinter
          let found = false;
          for (const rot of [0, 0.6, -0.6, 1.2, -1.2]) {
            const a = base + rot;
            const tx = player.x + Math.cos(a) * 92, ty = player.y + Math.sin(a) * 92;
            if (!map.collidesCircleWithWalls(tx, ty, enemy.radius + 2) && map.hasLineOfSight(player.x, player.y, tx, ty)) {
              enemy.blinkX = tx; enemy.blinkY = ty; found = true; break;
            }
          }
          if (found) { this.state = 'MARK'; this.timer = 0.5; enemy.marking = true; }
          else this.timer = 0.6;
        }
      } else if (this.state === 'MARK') {
        this.timer -= dt;
        enemy.markProgress = CH.clamp(1 - this.timer / 0.5, 0, 1);
        moveEnemy(enemy, world, 0, 0, 0, 1, dt);
        if (this.timer <= 0) {
          const parts = world.getParticles();
          parts.spawnBurst(enemy.x, enemy.y, 14, 40, 150, 5, 0.4, enemy.type.color, true);
          enemy.x = enemy.blinkX; enemy.y = enemy.blinkY;
          enemy.currentPath = [];
          enemy.marking = false;
          parts.spawnShockwave(enemy.x, enemy.y, 42, 0.22, enemy.type.color);
          const d = player.pos().sub(enemy.pos()).normalize();
          this.ldx = d.x; this.ldy = d.y;
          enemy.facingAngle = d.angle();
          this.state = 'LUNGE'; this.timer = 0.24;
          world.publishEvent('Blink', {});
        }
      } else if (this.state === 'LUNGE') {
        this.timer -= dt;
        moveEnemy(enemy, world, this.ldx, this.ldy, 540 * this.speedScale, 0.3, dt);
        world.getParticles().spawnAfterimage(enemy.x, enemy.y, enemy.radius * 0.9, enemy.type.color);
        if (this.timer <= 0) { this.state = 'RECOVER'; this.timer = 0.55; }
      } else {
        this.timer -= dt;
        const d = player.pos().sub(enemy.pos()).normalize();
        moveEnemy(enemy, world, d.x, d.y, speed * 0.3, 1, dt);
        if (this.timer <= 0) { this.state = 'STALK'; this.timer = 2.5; this.orbit = -this.orbit; }
      }
    }
  }

  // ------------------------------------------------------------------ Neue Gegner (2.0.0)
  /** Höhlenspinne: läuft im Zickzack, spuckt klebrige Netze, die dich verlangsamen. */
  class SpiderBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.spit = 1.6; this.wind = 0; this.angle = 0; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      const los = map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      const rate = world.getDifficulty().enemyAttackRate;
      this.spit -= dt * rate;
      if (this.wind > 0) {
        this.wind -= dt;
        enemy.telegraphing = true; enemy.telegraphWidth = 0;
        enemy.aimProgress = 1 - this.wind / 0.4;
        enemy.telegraphX1 = enemy.x; enemy.telegraphY1 = enemy.y;
        enemy.telegraphX2 = enemy.x + Math.cos(this.angle) * 240; enemy.telegraphY2 = enemy.y + Math.sin(this.angle) * 240;
        enemy.facingAngle = this.angle;
        moveEnemy(enemy, world, 0, 0, 0, 1, dt);
        if (this.wind <= 0) {
          enemy.telegraphing = false;
          const v = Vec.fromAngle(this.angle, 330);
          const pr = new Projectile(enemy.x + v.x * 0.04, enemy.y + v.y * 0.04, v.x, v.y, 8, 8, false, 1.5, rgb(235, 235, 245));
          pr.kind = 'web'; pr.level = enemy.level;
          pr.applyStatus = 'SLOW'; pr.statusDuration = 2.4; pr.statusMagnitude = 0.45;
          world.spawnProjectile(pr);
          this.spit = 2.8;
        }
        return;
      }
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      let dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      if (los && dist < 280 && dist > 50) {
        const w = Math.sin((enemy.animTime + enemy.animOffset) * 7) * 0.9;
        dir = dir.add(new Vec(-dir.y, dir.x).scale(w)).normalize();
      }
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);
      if (this.spit <= 0 && los && dist > 100 && dist < 330) {
        this.wind = 0.4;
        this.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      }
    }
  }

  /** Steingolem: langsam, schwer zu schubsen, Steinhaut halbiert Schaden bis 50 % HP, stampft den Boden. */
  class GolemBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.wind = 0; this.total = 1; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      if (this.wind > 0) {
        this.wind -= dt;
        enemy.windup = CH.clamp(1 - this.wind / this.total, 0, 1);
        moveEnemy(enemy, world, 0, 0, 0, 0.1, dt);
        if (this.wind <= 0) {
          enemy.windup = 0;
          enemy.attackCooldownTimer = 2.8;
          world.getParticles().spawnDebris(enemy.x, enemy.y + enemy.radius * 0.6, 14, rgb(130, 120, 110));
        }
        return;
      }
      const dist = enemy.pos().distanceTo(player.pos());
      const speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 0.15, dt);
      if (dist < 130 && enemy.attackCooldownTimer <= 0 && map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        this.total = this.wind = 0.9 / Math.sqrt(world.getDifficulty().enemyAttackRate);
        const hz = new HazardZone(enemy.x, enemy.y, 128, this.total, enemy.elite ? 36 : 30, true, rgb(200, 160, 110));
        hz.kind = 'quake'; hz.level = enemy.level;
        world.spawnHazardZone(hz);
      }
    }
  }

  /** Giftpilz: watschelt heran und stößt Sporenwolken aus, die vergiften. Platzt beim Tod. */
  class MushroomBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.puff = 1.2; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      this.puff -= dt * world.getDifficulty().enemyAttackRate;
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      speed *= 0.7 + 0.5 * Math.abs(Math.sin((enemy.animTime + enemy.animOffset) * 5));
      const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      enemy.casting = this.puff < 0.6 && dist < 140 ? 1 - Math.max(0, this.puff) / 0.6 : 0;
      moveEnemy(enemy, world, dir.x, dir.y, dist < 60 ? speed * 0.3 : speed, 1, dt);
      if (this.puff <= 0 && dist < 120 && map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        this.puff = 3.4;
        enemy.casting = 0;
        world.spawnSporeCloud(enemy.x, enemy.y, enemy.level, enemy.elite);
      }
    }
  }

  /** Fledermaus: kommt im Schwarm, flattert unruhig, stürzt zu und fliegt wieder weg. Biss heilt sie. */
  class BatBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.state = 'FLIT'; this.timer = 0.8; this.dx = 0; this.dy = 0; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      const los = map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      let speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      this.timer -= dt * (this.state === 'FLIT' ? world.getDifficulty().enemyAttackRate : 1);
      enemy.batState = this.state;
      if (this.state === 'DIVE') {
        moveEnemy(enemy, world, this.dx, this.dy, 400 * this.speedScale, 0.5, dt);
        if (this.timer <= 0 || dist < enemy.radius + player.radius) { this.state = 'BACK'; this.timer = 0.55; }
        return;
      }
      if (this.state === 'BACK') {
        const away = enemy.pos().sub(player.pos()).normalize();
        const side = new Vec(-away.y, away.x).scale(Math.sin(enemy.animOffset * 3) > 0 ? 0.6 : -0.6);
        const d = away.add(side).normalize();
        moveEnemy(enemy, world, d.x, d.y, speed * 0.9, 1, dt);
        if (this.timer <= 0) { this.state = 'FLIT'; this.timer = 1.1 + (enemy.animOffset % 1) * 0.6; }
        return;
      }
      let dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      const w = Math.sin((enemy.animTime + enemy.animOffset) * 9) * 1.1;
      dir = dir.add(new Vec(-dir.y, dir.x).scale(w)).normalize();
      if (los && dist < 120) speed *= 0.5;
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 1, dt);
      if (this.timer <= 0 && los && dist < 190) {
        const d = player.pos().sub(enemy.pos()).normalize();
        this.dx = d.x; this.dy = d.y; this.state = 'DIVE'; this.timer = 0.4;
      }
    }
  }

  /** Frostmagier: hält Abstand, schießt Eissplitter (verlangsamen) und legt Eisschilde auf Verbündete. */
  class FrostMageBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.cast = 0; this.shieldCd = 3.5; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      const dist = enemy.pos().distanceTo(player.pos());
      const los = map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y);
      const rate = world.getDifficulty().enemyAttackRate;
      this.shieldCd -= dt * rate;
      const speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      if (this.cast > 0) {
        this.cast -= dt;
        enemy.casting = 1 - this.cast / 0.55;
        moveEnemy(enemy, world, 0, 0, 0, 1, dt);
        if (this.cast <= 0) {
          enemy.casting = 0;
          const base = Math.atan2(player.y - enemy.y, player.x - enemy.x);
          for (let i = -1; i <= 1; i++) {
            const a = base + i * 0.2, v = Vec.fromAngle(a, 310);
            const pr = new Projectile(enemy.x + Math.cos(a) * 14, enemy.y + Math.sin(a) * 14, v.x, v.y, 6, 11, false, 2.0, rgb(160, 220, 255));
            pr.kind = 'ice'; pr.level = enemy.level;
            pr.applyStatus = 'SLOW'; pr.statusDuration = 1.6; pr.statusMagnitude = 0.35;
            world.spawnProjectile(pr);
          }
          enemy.attackCooldownTimer = 2.4;
        }
        return;
      }
      let md = Vec.ZERO;
      if (!los || dist > 330) md = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      else if (dist < 200) md = enemy.pos().sub(player.pos()).normalize();
      moveEnemy(enemy, world, md.x, md.y, speed, 1, dt);
      if (this.shieldCd <= 0) {
        this.shieldCd = 7.5;
        let n = 0;
        for (const o of world.getEnemies()) {
          if (!o.active || o.type.isBoss || Math.hypot(o.x - enemy.x, o.y - enemy.y) > 230) continue;
          o.iceShield = Math.max(o.iceShield || 0, o.maxHp * 0.3); o.iceShieldMax = o.iceShield;
          world.getParticles().spawnShockwave(o.x, o.y, o.radius * 1.8, 0.3, rgb(170, 225, 255));
          n++;
        }
        if (n) world.addFloatingText(new FloatingText(enemy.x, enemy.y - 26, CH.I18n.isDe() ? 'EISSCHILD!' : 'ICE SHIELD!', rgb(170, 225, 255), 12, 0.7));
      }
      if (los && dist < 380 && enemy.attackCooldownTimer <= 0) this.cast = 0.55;
    }
  }

  /** Schildritter: Schild vorne blockt 80 % – er dreht sich nur langsam, also umlaufen! Schildstoß nach vorne. */
  class ShieldKnightBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.phase = 'WALK'; this.timer = 0; this.dx = 0; this.dy = 0; this.init = false; }
    update(enemy, dt, world) {
      const player = world.getPlayer(), map = world.getMap();
      if (!this.init) { this.init = true; enemy.facingAngle = Math.atan2(player.y - enemy.y, player.x - enemy.x); }
      const want = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      const turn = (maxTurn) => {
        let diff = want - enemy.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        enemy.facingAngle += CH.clamp(diff, -maxTurn, maxTurn);
        return Math.abs(diff);
      };
      enemy.knightPhase = this.phase;
      if (this.phase === 'WIND') {
        this.timer -= dt;
        enemy.windup = 1 - this.timer / 0.5;
        enemy.telegraphing = true; enemy.telegraphWidth = enemy.radius * 2;
        enemy.telegraphX1 = enemy.x; enemy.telegraphY1 = enemy.y;
        enemy.telegraphX2 = enemy.x + this.dx * 150; enemy.telegraphY2 = enemy.y + this.dy * 150;
        moveEnemy(enemy, world, 0, 0, 0, 0.3, dt);
        if (this.timer <= 0) { enemy.telegraphing = false; enemy.windup = 0; this.phase = 'BASH'; this.timer = 0.26; }
        return;
      }
      if (this.phase === 'BASH') {
        this.timer -= dt;
        moveEnemy(enemy, world, this.dx, this.dy, 520 * this.speedScale, 0.2, dt);
        world.getParticles().spawnAfterimage(enemy.x, enemy.y, enemy.radius * 0.85, enemy.type.color);
        if (this.timer <= 0) { this.phase = 'WALK'; enemy.attackCooldownTimer = 2.6; }
        return;
      }
      const diff = turn(1.9 * dt * this.speedScale);
      const dist = enemy.pos().distanceTo(player.pos());
      const speed = enemy.type.baseSpeed * this.speedScale * enemy.getSpeedMultiplierFromStatus();
      const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      moveEnemy(enemy, world, dir.x, dir.y, speed * (diff > 1.2 ? 0.55 : 1), 0.4, dt);
      if (dist < 160 && diff < 0.45 && enemy.attackCooldownTimer <= 0 && map.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        this.phase = 'WIND'; this.timer = 0.5;
        this.dx = Math.cos(enemy.facingAngle); this.dy = Math.sin(enemy.facingAngle);
      }
    }
  }

  class BossBehavior {
    constructor(speedScale) { this.speedScale = speedScale; this.spiralAngle = 0; this.spiralTimer = 1.0; this.slamTimer = 3.2; this.ringTimer = 6.0; }
    update(enemy, dt, world) {
      const player = world.getPlayer();
      if (enemy.bossPhase === 1 && enemy.hp <= enemy.maxHp * 0.5) {
        enemy.bossPhase = 2;
        world.getCamera().addShake(0.6);
        world.getParticles().spawnShockwave(enemy.x, enemy.y, 200, 0.45, rgb(255, 65, 110));
        world.publishEvent('BossPhaseChanged', { phase: 2 });
        // Zwei Skelett-Schützen zur Unterstützung rufen
        for (let i = 0; i < 2; i++) {
          const a = i * Math.PI;
          const sx = enemy.x + Math.cos(a) * 56, sy = enemy.y + Math.sin(a) * 56;
          if (!world.getMap().collidesCircleWithWalls(sx, sy, 14)) {
            const m = new Enemy(sx, sy, EnemyType.SKELETON_ARCHER, enemy.homeRoomId, 0.85, this.speedScale);
            m.alerted = true;
            m.spawnFade = 0.5;
            world.spawnEnemy(m);
          }
        }
      }
      const phaseMult = enemy.bossPhase === 2 ? 1.24 : 1.0;
      const speed = enemy.type.baseSpeed * this.speedScale * phaseMult * enemy.getSpeedMultiplierFromStatus();
      const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
      enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
      moveEnemy(enemy, world, dir.x, dir.y, speed, 0.35, dt);

      const rate = world.getDifficulty().enemyAttackRate;
      this.spiralTimer -= dt * rate;
      if (this.spiralTimer <= 0) {
        this.spiralTimer = enemy.bossPhase === 2 ? 0.24 : 0.38;
        const arms = enemy.bossPhase === 2 ? 6 : 4;
        this.spiralAngle += 0.38;
        for (let i = 0; i < arms; i++) {
          const a = this.spiralAngle + 2 * Math.PI * i / arms;
          const v = Vec.fromAngle(a, 245);
          world.spawnProjectile(new Projectile(enemy.x, enemy.y, v.x, v.y, 7, 15, false, 2.8, rgb(255, 72, 118)));
        }
      }
      this.slamTimer -= dt * rate;
      if (this.slamTimer <= 0) {
        this.slamTimer = enemy.bossPhase === 2 ? 2.6 : 3.8;
        const zones = enemy.bossPhase === 2 ? 3 : 1;
        for (let i = 0; i < zones; i++) {
          const ox = i === 0 ? 0 : world.getRandom().nextDouble(-95, 95);
          const oy = i === 0 ? 0 : world.getRandom().nextDouble(-95, 95);
          const hz = new HazardZone(player.x + ox, player.y + oy, 66, 0.85, 24, true, rgb(255, 52, 88));
          hz.kind = 'slam';
          world.spawnHazardZone(hz);
        }
      }
      // Neu: Zeitring – ein Ring aus Geschossen mit einer Lücke, durch die man ausweichen muss
      this.ringTimer -= dt * rate;
      enemy.ringCharge = this.ringTimer < 0.9 ? CH.clamp(1 - this.ringTimer / 0.9, 0, 1) : 0;
      if (this.ringTimer <= 0) {
        this.ringTimer = enemy.bossPhase === 2 ? 5.2 : 7.0;
        enemy.ringCharge = 0;
        const n = enemy.bossPhase === 2 ? 28 : 22, gap = 3;
        const gapStart = world.getRandom().nextInt(n);
        const offset = Math.atan2(player.y - enemy.y, player.x - enemy.x) + 0.5;
        for (let i = 0; i < n; i++) {
          if ((i - gapStart + n) % n < gap) continue;
          const a = offset + 2 * Math.PI * i / n;
          const v = Vec.fromAngle(a, enemy.bossPhase === 2 ? 215 : 190);
          const pr = new Projectile(enemy.x + Math.cos(a) * 30, enemy.y + Math.sin(a) * 30, v.x, v.y, 7, 14, false, 3.4, rgb(255, 190, 80));
          pr.kind = 'ring';
          world.spawnProjectile(pr);
        }
        world.getParticles().spawnShockwave(enemy.x, enemy.y, 90, 0.35, rgb(255, 200, 90));
        world.getCamera().addShake(0.2);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Gegner
  // -------------------------------------------------------------------------
  class Enemy extends Entity {
    constructor(x, y, type, homeRoomId, hpScale, speedScale) {
      super(x, y, type.radius, type.baseHp * hpScale);
      this.type = type;
      this.homeRoomId = homeRoomId;
      this.alerted = false;
      this.attackCooldownTimer = 0.6;
      this.contactCooldown = 0;
      this.contactDamage = type.contactDamage;
      this.elite = false;
      this.bossPhase = 1;
      this.currentPath = [];
      this.pathRecalcTimer = 0;
      this.telegraphing = false;
      this.telegraphX1 = 0; this.telegraphY1 = 0; this.telegraphX2 = 0; this.telegraphY2 = 0;
      this.telegraphColor = rgb(255, 70, 70);
      this.telegraphWidth = 0;
      // Nur für Animation/Darstellung
      this.animOffset = ((x * 7.13 + y * 3.71) % 628) / 100;
      this.hop = 0; this.spawnFade = 0;
      switch (type.id) {
        case 'SLIME': case 'ELDER_SLIME': this.behavior = new ChaseBehavior(speedScale); break;
        case 'SKELETON_ARCHER': this.behavior = new RangedKiteBehavior(speedScale); break;
        case 'BERSERKER': this.behavior = new ChargeBehavior(speedScale); break;
        case 'NECROMANCER': this.behavior = new NecromancerBehavior(speedScale); break;
        case 'BOMBER': this.behavior = new BomberBehavior(speedScale); break;
        case 'WRAITH': this.behavior = new WraithBehavior(speedScale); break;
        case 'SPIDER': this.behavior = new SpiderBehavior(speedScale); break;
        case 'GOLEM': this.behavior = new GolemBehavior(speedScale); break;
        case 'MUSHROOM': this.behavior = new MushroomBehavior(speedScale); break;
        case 'BAT': this.behavior = new BatBehavior(speedScale); break;
        case 'FROST_MAGE': this.behavior = new FrostMageBehavior(speedScale); break;
        case 'SHIELD_KNIGHT': this.behavior = new ShieldKnightBehavior(speedScale); break;
        default: {
          // Monster und Bosse der anderen Welten kommen aus worlds.js
          const B = CH.WORLD_BEHAVIORS && CH.WORLD_BEHAVIORS[type.id];
          this.behavior = B ? new B(speedScale) : new BossBehavior(speedScale);
        }
      }
    }

    /** Elite-Champion: deutlich zäher, etwas schneller und größer, mehr Kontaktschaden – dafür doppelte Belohnung. */
    makeElite() {
      if (this.elite || this.type.isBoss) return this;
      this.elite = true;
      this.maxHp *= 1.7; this.hp = this.maxHp;
      this.radius *= 1.18;
      this.contactDamage *= 1.25;
      this.behavior.speedScale *= 1.1;
      // Jede Elite hat eine Eigenschaft, die man sieht und auf die man reagieren kann
      const AFF = ['SWIFT', 'ARMORED', 'EXPLOSIVE', 'REGEN'];
      this.affix = AFF[Math.floor(Math.random() * AFF.length)];
      if (this.affix === 'SWIFT') this.behavior.speedScale *= 1.35;
      return this;
    }

    update(dt, world) {
      if (!this.active) return;
      this.updateBaseTimers(dt, world);
      if (this.spawnFade > 0) this.spawnFade = Math.max(0, this.spawnFade - dt);
      // Elite „Heilend“: heilt sich, wenn sie 3 s nicht getroffen wurde
      if (this.affix === 'REGEN' && this.hp < this.maxHp) {
        this.regenWait = (this.regenWait || 0) - dt;
        if (this.regenWait <= 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.04 * dt);
      }
      if (this.attackCooldownTimer > 0) this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt * world.getDifficulty().enemyAttackRate);
      if (this.contactCooldown > 0) this.contactCooldown = Math.max(0, this.contactCooldown - dt);
      if (this.pathRecalcTimer > 0) this.pathRecalcTimer = Math.max(0, this.pathRecalcTimer - dt);
      if (this.chillTimer > 0) { this.chillTimer -= dt; if (this.chillTimer <= 0) this.chill = 0; }
      // Steht gerade wieder auf (Zombie, Grabritter): liegt still und ist unverwundbar
      if (this.reviving > 0) {
        this.reviving -= dt;
        if (this.reviving <= 0) world.getParticles().spawnShockwave(this.x, this.y, this.radius * 2.4, 0.3, this.type.color);
        return;
      }

      const player = world.getPlayer();
      if (!this.alerted) {
        const dist = this.pos().distanceTo(player.pos());
        const room = world.getMap().getRoomAt(player.x, player.y);
        const sameRoom = room !== null && room.id === this.homeRoomId;
        if (sameRoom || (dist < 380 && world.getMap().hasLineOfSight(this.x, this.y, player.x, player.y))) this.alerted = true;
        else return;
      }
      // Eine gezündete Lunte lässt sich nicht durch Betäubung aufhalten
      if ((this.hasStatus('STUN') || this.hasStatus('FREEZE')) && !this.armed) {
        this.telegraphing = false;
        this.marking = false;
        moveEnemy(this, world, 0, 0, 0, 1, dt);
        return;
      }
      this.behavior.update(this, dt, world);
    }

    onStatusDotTick(type, dmg, world) {
      const col = type === 'BURN' ? rgb(255, 140, 50) : rgb(110, 235, 95);
      world.damageEnemy(this, dmg, false, 0, 0, col);
    }
  }
  CH.Enemy = Enemy;
  CH.AI = { moveEnemy, moveTargetAlongPath };
})();
