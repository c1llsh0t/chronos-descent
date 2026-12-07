/*
 * CHRONOS – Welten (ab 2.3.0-web)
 * Drei Welten mit eigenen Monstern, eigenem Boss und eigenen Fähigkeiten:
 *   1 Chronos-Gewölbe (bisheriges Spiel), 2 Lava-Welt, 3 Welt der Toten.
 * Die Lava-Welt wird durch einen Sieg im Gewölbe freigeschaltet, die Welt der Toten durch einen Sieg in der Lava-Welt
 * (oder beide vorher mit Lobby-Gold kaufen).
 */
(() => {
  'use strict';
  const CH = window.CH;
  const { rgb, Vec } = CH;
  const { Projectile, HazardZone, Enemy, FloatingText, LingerZone, EnemyType } = CH;
  const { moveEnemy, moveTargetAlongPath } = CH.AI;

  // ------------------------------------------------------------------ Welten
  const WORLDS = [
    // Alle Welten: Gegner +15% Leben und +10% Schaden (Version 2.8.1), Welt 1 ist die Basis
    { id: 1, key: 'VAULT', color: rgb(126, 204, 255), boss: 'BOSS_MALAKOR', hpMult: 1.15, dmgMult: 1.1, reward: 1, price: 0,
      enemies: ['SLIME', 'ELDER_SLIME', 'BOMBER', 'BAT', 'SPIDER', 'MUSHROOM', 'SKELETON_ARCHER', 'BERSERKER', 'SHIELD_KNIGHT', 'GOLEM', 'NECROMANCER', 'FROST_MAGE', 'WRAITH'] },
    { id: 2, key: 'FOREST', color: rgb(130, 220, 100), boss: 'BOSS_ELDORAN', hpMult: 1.32, dmgMult: 1.19, reward: 1.3, price: 600,
      enemies: ['BOAR', 'BEE', 'GOBLIN', 'PIXIE', 'TREANT', 'MOSS_TROLL'] },
    { id: 3, key: 'LAVA', color: rgb(255, 128, 50), boss: 'BOSS_IGNAR', hpMult: 1.5, dmgMult: 1.27, reward: 1.6, price: 1000,
      enemies: ['LAVA_SLIME', 'SALAMANDER', 'FIRE_SKULL', 'IMP', 'MAGMA_GOLEM', 'ASH_PRIEST'] },
    { id: 4, key: 'CASTLE', color: rgb(220, 160, 255), boss: 'BOSS_VAROS', hpMult: 1.67, dmgMult: 1.34, reward: 1.9, price: 1400,
      enemies: ['RAT', 'BOOK', 'POLTERGEIST', 'MIMIC', 'GARGOYLE', 'ARMOR'] },
    { id: 5, key: 'DEAD', color: rgb(130, 255, 180), boss: 'BOSS_MORWEN', hpMult: 1.84, dmgMult: 1.43, reward: 2.2, price: 1800,
      enemies: ['ZOMBIE', 'GHOUL', 'WISP', 'BONE_MAGE', 'BANSHEE', 'GRAVE_KNIGHT'] },
  ];
  CH.WORLDS = WORLDS;
  CH.worldById = (id) => WORLDS[(id || 1) - 1] || WORLDS[0];

  // Gegnertypen (id, HP, Tempo, Kontaktschaden, Radius, XP, Punkte, Farbe, Boss)
  const T = EnemyType;
  const et = (id, hp, sp, cd, r, xp, sc, color, boss) => { T[id] = { id, baseHp: hp, baseSpeed: sp, contactDamage: cd, radius: r, xpReward: xp, scoreReward: sc, color, isBoss: !!boss, world: 0 }; };
  // Lava-Welt
  et('LAVA_SLIME', 44, 100, 13, 15, 16, 18, rgb(255, 120, 40));
  et('SALAMANDER', 60, 165, 15, 15, 24, 32, rgb(230, 80, 40));
  et('FIRE_SKULL', 28, 170, 16, 11, 16, 22, rgb(255, 190, 70));
  et('IMP', 36, 150, 10, 12, 22, 28, rgb(210, 50, 60));
  et('MAGMA_GOLEM', 180, 66, 26, 22, 46, 70, rgb(120, 60, 50));
  et('ASH_PRIEST', 72, 86, 12, 15, 34, 50, rgb(150, 140, 140));
  et('BOSS_IGNAR', 1750, 96, 26, 30, 170, 650, rgb(255, 110, 40), true);
  // Grasland
  et('BOAR', 70, 120, 16, 16, 20, 26, rgb(140, 96, 70));
  et('BEE', 22, 190, 8, 10, 12, 14, rgb(255, 200, 60));
  et('GOBLIN', 40, 150, 10, 12, 18, 24, rgb(120, 170, 70));
  et('PIXIE', 30, 140, 6, 10, 22, 30, rgb(255, 170, 230));
  et('TREANT', 150, 60, 22, 20, 40, 60, rgb(110, 90, 60));
  et('MOSS_TROLL', 140, 82, 22, 20, 40, 60, rgb(90, 130, 80));
  et('BOSS_ELDORAN', 1600, 62, 24, 32, 160, 600, rgb(120, 200, 90), true);
  // Verlassenes Schloss
  et('RAT', 16, 175, 7, 9, 8, 10, rgb(130, 120, 120));
  et('BOOK', 34, 130, 8, 11, 20, 28, rgb(150, 70, 60));
  et('POLTERGEIST', 50, 110, 10, 13, 26, 36, rgb(200, 190, 255));
  et('MIMIC', 80, 160, 24, 15, 34, 50, rgb(176, 128, 74));
  et('GARGOYLE', 90, 140, 16, 15, 32, 46, rgb(130, 130, 140));
  et('ARMOR', 110, 85, 20, 17, 36, 52, rgb(170, 176, 196));
  et('BOSS_VAROS', 1700, 108, 22, 26, 170, 650, rgb(200, 40, 70), true);
  // Welt der Toten
  et('ZOMBIE', 82, 70, 16, 16, 18, 22, rgb(120, 150, 100));
  et('GHOUL', 52, 185, 14, 13, 22, 30, rgb(160, 150, 130));
  et('WISP', 32, 140, 8, 10, 18, 24, rgb(140, 255, 220));
  et('BONE_MAGE', 62, 90, 11, 15, 32, 46, rgb(220, 214, 196));
  et('BANSHEE', 56, 112, 10, 14, 30, 44, rgb(190, 220, 255));
  et('GRAVE_KNIGHT', 130, 92, 20, 18, 40, 60, rgb(90, 100, 120));
  et('BOSS_MORWEN', 1650, 100, 22, 26, 170, 650, rgb(140, 255, 200), true);
  for (const w of WORLDS) for (const id of w.enemies.concat([w.boss])) if (T[id]) T[id].world = w.id;

  /** Gegner-Auswahl pro Ebene (Welt 2 und 3). Nutzt den Haupt-Zufall wie die Welt 1. */
  const TABLES = {
    2: {
      1: [['BOAR', 0.3], ['BEE', 0.25], ['GOBLIN', 0.3], ['PIXIE', 0.15]],
      2: [['BOAR', 0.2], ['BEE', 0.2], ['GOBLIN', 0.2], ['PIXIE', 0.12], ['TREANT', 0.14], ['MOSS_TROLL', 0.14]],
      3: [['BOAR', 0.18], ['BEE', 0.14], ['GOBLIN', 0.18], ['PIXIE', 0.14], ['TREANT', 0.18], ['MOSS_TROLL', 0.18]],
    },
    3: {
      1: [['LAVA_SLIME', 0.35], ['SALAMANDER', 0.25], ['FIRE_SKULL', 0.2], ['IMP', 0.2]],
      2: [['LAVA_SLIME', 0.2], ['SALAMANDER', 0.2], ['IMP', 0.2], ['FIRE_SKULL', 0.15], ['MAGMA_GOLEM', 0.15], ['ASH_PRIEST', 0.1]],
      3: [['SALAMANDER', 0.2], ['IMP', 0.2], ['MAGMA_GOLEM', 0.2], ['ASH_PRIEST', 0.2], ['FIRE_SKULL', 0.2]],
    },
    4: {
      1: [['RAT', 0.25], ['BOOK', 0.3], ['POLTERGEIST', 0.25], ['MIMIC', 0.2]],
      2: [['RAT', 0.15], ['BOOK', 0.2], ['POLTERGEIST', 0.2], ['MIMIC', 0.15], ['GARGOYLE', 0.15], ['ARMOR', 0.15]],
      3: [['RAT', 0.12], ['BOOK', 0.16], ['POLTERGEIST', 0.18], ['MIMIC', 0.14], ['GARGOYLE', 0.2], ['ARMOR', 0.2]],
    },
    5: {
      1: [['ZOMBIE', 0.35], ['GHOUL', 0.25], ['WISP', 0.2], ['BONE_MAGE', 0.2]],
      2: [['ZOMBIE', 0.2], ['GHOUL', 0.2], ['WISP', 0.15], ['BONE_MAGE', 0.2], ['BANSHEE', 0.15], ['GRAVE_KNIGHT', 0.1]],
      3: [['GHOUL', 0.2], ['BONE_MAGE', 0.2], ['BANSHEE', 0.2], ['GRAVE_KNIGHT', 0.25], ['WISP', 0.15]],
    },
  };
  CH.worldPickEnemy = (worldId, floor, r) => {
    const tab = TABLES[worldId][Math.min(3, floor)];
    let acc = 0;
    for (const [id, w] of tab) { acc += w; if (r < acc) return T[id]; }
    return T[tab[tab.length - 1][0]];
  };
  /** Wachen im Boss-Raum der Ebenen 1 und 2. */
  CH.worldGuards = { 1: ['NECROMANCER', 'BERSERKER', 'SKELETON_ARCHER'], 2: ['PIXIE', 'MOSS_TROLL', 'GOBLIN'], 3: ['ASH_PRIEST', 'SALAMANDER', 'IMP'], 4: ['POLTERGEIST', 'ARMOR', 'BOOK'], 5: ['BONE_MAGE', 'GRAVE_KNIGHT', 'GHOUL'] };
  /** Schwärme: dieser Typ kommt mit n Begleitern. */
  CH.worldSwarm = { BEE: 1, RAT: 2 };

  // ------------------------------------------------------------------ Hilfen
  const speedOf = (enemy, scale) => enemy.type.baseSpeed * scale * enemy.getSpeedMultiplierFromStatus();
  const rate = (world) => world.getDifficulty().enemyAttackRate;
  const losTo = (world, e, p) => world.getMap().hasLineOfSight(e.x, e.y, p.x, p.y);
  function chase(enemy, world, scale, mult = 1, knock = 1, dt) {
    const player = world.getPlayer();
    const dir = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
    enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
    moveEnemy(enemy, world, dir.x, dir.y, speedOf(enemy, scale) * mult, knock, dt);
  }
  function kite(enemy, world, scale, near, far, dt) {
    const player = world.getPlayer();
    const dist = enemy.pos().distanceTo(player.pos());
    const los = losTo(world, enemy, player);
    let md = Vec.ZERO;
    if (!los || dist > far) md = moveTargetAlongPath(enemy, player.pos(), world).sub(enemy.pos()).normalize();
    else if (dist < near) md = enemy.pos().sub(player.pos()).normalize();
    enemy.facingAngle = player.pos().sub(enemy.pos()).angle();
    moveEnemy(enemy, world, md.x, md.y, speedOf(enemy, scale), 1, dt);
    return { dist, los };
  }
  function shoot(world, enemy, angle, speed, radius, dmg, life, color, kind) {
    const v = Vec.fromAngle(angle, speed);
    const p = new Projectile(enemy.x + Math.cos(angle) * (enemy.radius + 2), enemy.y + Math.sin(angle) * (enemy.radius + 2), v.x, v.y, radius, dmg, false, life, color);
    p.kind = kind; p.level = enemy.level;
    world.spawnProjectile(p);
    return p;
  }
  const burn = (p, dur = 2, mag = 3) => { p.applyStatus = 'BURN'; p.statusDuration = dur; p.statusMagnitude = mag; return p; };
  /** Kleine brennende Pfütze, die nur dem Spieler schadet. */
  function firePool(world, x, y, r, life, level) {
    const z = new LingerZone(x, y, r, life, 0, true, rgb(255, 120, 40), 'fire');
    z.status = 'BURN'; z.statusDuration = 2; z.statusMagnitude = 3; z.level = level || 1;
    world.spawnLingerZone(z);
  }
  function blinkNear(enemy, world, cx, cy, minD, maxD) {
    const map = world.getMap(), rnd = world.getRandom();
    for (let i = 0; i < 10; i++) {
      const a = rnd.nextDouble() * Math.PI * 2, d = minD + rnd.nextDouble() * (maxD - minD);
      const tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
      if (!map.collidesCircleWithWalls(tx, ty, enemy.radius + 2) && map.getRoomAt(tx, ty) && map.getRoomAt(tx, ty).id === enemy.homeRoomId) {
        world.getParticles().spawnBurst(enemy.x, enemy.y, 12, 40, 150, 4, 0.35, enemy.type.color, true);
        enemy.x = tx; enemy.y = ty; enemy.currentPath = [];
        world.getParticles().spawnShockwave(tx, ty, 40, 0.22, enemy.type.color);
        return true;
      }
    }
    return false;
  }

  // ------------------------------------------------------------------ Lava-Welt
  /** Magmaschleim: hüpft heran und hinterlässt brennende Pfützen. */
  class LavaSlimeB {
    constructor(s) { this.s = s; this.drop = 0.8; }
    update(e, dt, world) {
      const hop = 0.55 + 0.6 * Math.abs(Math.sin((e.animTime + e.animOffset) * 4));
      chase(e, world, this.s, hop, 1, dt);
      this.drop -= dt;
      if (this.drop <= 0) { this.drop = 1.3; firePool(world, e.x, e.y + 4, 24, 2.6, e.level); }
    }
  }
  /** Salamander: schnell, bleibt kurz stehen und speit einen Feuerkegel. */
  class SalamanderB {
    constructor(s) { this.s = s; this.cd = 1.5; this.wind = 0; this.breath = 0; this.angle = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      if (this.wind > 0) {
        this.wind -= dt; e.windup = 1 - this.wind / 0.45; e.facingAngle = this.angle;
        e.telegraphing = true; e.telegraphWidth = 60;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + Math.cos(this.angle) * 130; e.telegraphY2 = e.y + Math.sin(this.angle) * 130;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.wind <= 0) { e.telegraphing = false; e.windup = 0; this.breath = 0.5; this.tick = 0; }
        return;
      }
      if (this.breath > 0) {
        this.breath -= dt; this.tick -= dt;
        moveEnemy(e, world, 0, 0, 0, 0.5, dt);
        if (this.tick <= 0) {
          this.tick = 0.07;
          const a = this.angle + (world.getRandom().nextDouble() - 0.5) * 0.7;
          burn(shoot(world, e, a, 280, 7, 6, 0.45, rgb(255, 150, 50), 'flame'), 2, 3);
        }
        if (this.breath <= 0) this.cd = 2.6;
        return;
      }
      this.cd -= dt * rate(world);
      chase(e, world, this.s, dist < 90 ? 0.4 : 1, 1, dt);
      if (this.cd <= 0 && dist < 150 && losTo(world, e, player)) { this.wind = 0.45; this.angle = Math.atan2(player.y - e.y, player.x - e.x); }
    }
  }
  /** Flammenschädel: kreist um dich und stürzt sich hindurch – hinterlässt eine Feuerspur. */
  class FireSkullB {
    constructor(s) { this.s = s; this.state = 'ORBIT'; this.t = 1.4; this.dir = 1; this.dx = 0; this.dy = 0; this.trail = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      e.skullState = this.state;
      if (this.state === 'DIVE') {
        this.t -= dt; this.trail -= dt;
        moveEnemy(e, world, this.dx, this.dy, 430 * this.s, 0.3, dt);
        if (this.trail <= 0) { this.trail = 0.09; firePool(world, e.x, e.y, 18, 1.8, e.level); }
        if (this.t <= 0) { this.state = 'ORBIT'; this.t = 1.6; this.dir = -this.dir; }
        return;
      }
      if (this.state === 'AIM') {
        this.t -= dt; e.windup = 1 - this.t / 0.4;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.t <= 0) { e.windup = 0; const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; this.state = 'DIVE'; this.t = 0.5; }
        return;
      }
      const los = losTo(world, e, player);
      let md;
      if (!los || dist > 220) md = moveTargetAlongPath(e, player.pos(), world).sub(e.pos()).normalize();
      else {
        const to = player.pos().sub(e.pos()).normalize();
        md = new Vec(-to.y * this.dir, to.x * this.dir).add(to.scale(dist > 130 ? 0.5 : -0.4)).normalize();
      }
      e.facingAngle = player.pos().sub(e.pos()).angle();
      moveEnemy(e, world, md.x, md.y, speedOf(e, this.s), 1, dt);
      this.t -= dt * rate(world);
      if (this.t <= 0 && los && dist < 230) { this.state = 'AIM'; this.t = 0.4; }
    }
  }
  /** Feuerteufel: hält Abstand, wirft Feuerbälle und teleportiert sich weg. */
  class ImpB {
    constructor(s) { this.s = s; this.blink = 3.5; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const { dist, los } = kite(e, world, this.s, 170, 300, dt);
      this.blink -= dt * rate(world);
      if (los && dist < 380 && e.attackCooldownTimer <= 0) {
        e.attackCooldownTimer = 1.8;
        burn(shoot(world, e, Math.atan2(player.y - e.y, player.x - e.x), 300, 7, 12, 2.2, rgb(255, 120, 50), 'fireball'));
      }
      if (this.blink <= 0) { this.blink = 4.2; blinkNear(e, world, player.x, player.y, 180, 280); }
    }
  }
  /** Lavagolem: stampft und hinterlässt Lava, explodiert beim Tod. */
  class MagmaGolemB {
    constructor(s) { this.s = s; this.wind = 0; this.total = 1; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.wind > 0) {
        this.wind -= dt; e.windup = CH.clamp(1 - this.wind / this.total, 0, 1);
        moveEnemy(e, world, 0, 0, 0, 0.1, dt);
        if (this.wind <= 0) { e.windup = 0; e.attackCooldownTimer = 3.0; }
        return;
      }
      chase(e, world, this.s, 1, 0.15, dt);
      const dist = e.pos().distanceTo(player.pos());
      if (dist < 140 && e.attackCooldownTimer <= 0 && losTo(world, e, player)) {
        this.total = this.wind = 0.95 / Math.sqrt(rate(world));
        const hz = new HazardZone(player.x, player.y, 70, this.total, 24, true, rgb(255, 110, 40));
        hz.kind = 'slam'; hz.level = e.level;
        const z = new LingerZone(player.x, player.y, 60, 4, 0, true, rgb(255, 100, 30), 'lava');
        z.status = 'BURN'; z.statusDuration = 2.5; z.statusMagnitude = 4; z.level = e.level;
        hz.linger = z;
        world.spawnHazardZone(hz);
      }
    }
  }
  /** Aschepriester: hält Abstand und ruft Meteore auf dich herab. */
  class AshPriestB {
    constructor(s) { this.s = s; this.cast = 0; this.cd = 2.2; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.cast > 0) {
        this.cast -= dt; e.casting = 1 - this.cast / 0.6;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.cast <= 0) {
          e.casting = 0;
          const rnd = world.getRandom();
          for (let i = 0; i < 3; i++) {
            const ox = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 170, oy = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 170;
            const hz = new HazardZone(player.x + ox, player.y + oy, 52, 1.1 + i * 0.15, 20, true, rgb(255, 140, 60));
            hz.kind = 'meteor'; hz.level = e.level;
            world.spawnHazardZone(hz);
          }
          this.cd = 4.2;
        }
        return;
      }
      const { dist, los } = kite(e, world, this.s, 210, 340, dt);
      this.cd -= dt * rate(world);
      if (this.cd <= 0 && los && dist < 420) this.cast = 0.6;
    }
  }
  /** Ignar, der Glutfürst: Feueratem, Meteorregen, Feuerring – ab 50 % Lava-Ausbrüche und Feuerteufel. */
  class IgnarB {
    constructor(s) { this.s = s; this.breathCd = 2.5; this.meteorCd = 5; this.ringCd = 8; this.eruptCd = 3; this.wind = 0; this.breath = 0; this.angle = 0; }
    update(e, dt, world) {
      const player = world.getPlayer(), parts = world.getParticles();
      if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
        e.bossPhase = 2;
        world.getCamera().addShake(0.6);
        parts.spawnShockwave(e.x, e.y, 220, 0.5, rgb(255, 120, 40));
        world.publishEvent('BossPhaseChanged', { phase: 2 });
        for (let i = 0; i < 2; i++) {
          const a = i * Math.PI, sx = e.x + Math.cos(a) * 60, sy = e.y + Math.sin(a) * 60;
          if (!world.getMap().collidesCircleWithWalls(sx, sy, 14)) { const m = new Enemy(sx, sy, T.IMP, e.homeRoomId, 0.9, this.s); m.alerted = true; m.spawnFade = 0.5; m.level = e.level; world.spawnEnemy(m); }
        }
      }
      const p2 = e.bossPhase === 2, R = rate(world);
      if (this.wind > 0) {
        this.wind -= dt; e.windup = 1 - this.wind / 0.75;
        // dreht sich langsam mit
        const want = Math.atan2(player.y - e.y, player.x - e.x);
        let d = want - this.angle; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        this.angle += CH.clamp(d, -dt * 0.8, dt * 0.8);
        e.facingAngle = this.angle;
        e.telegraphing = true; e.telegraphWidth = 110;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + Math.cos(this.angle) * 240; e.telegraphY2 = e.y + Math.sin(this.angle) * 240;
        moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        if (this.wind <= 0) { e.telegraphing = false; e.windup = 0; this.breath = p2 ? 1.4 : 1.1; this.tick = 0; }
        return;
      }
      if (this.breath > 0) {
        this.breath -= dt; this.tick -= dt;
        const want = Math.atan2(player.y - e.y, player.x - e.x);
        let d = want - this.angle; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        this.angle += CH.clamp(d, -dt * 0.6, dt * 0.6);
        e.facingAngle = this.angle;
        moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        if (this.tick <= 0) {
          this.tick = 0.05;
          const a = this.angle + (world.getRandom().nextDouble() - 0.5) * 0.55;
          burn(shoot(world, e, a, 330, 9, 10, 0.8, rgb(255, 150, 50), 'flame'), 2.5, 4);
        }
        if (this.breath <= 0) this.breathCd = p2 ? 4.2 : 5.5;
        return;
      }
      chase(e, world, this.s, p2 ? 1.2 : 1, 0.3, dt);
      this.breathCd -= dt * R; this.meteorCd -= dt * R; this.ringCd -= dt * R;
      const dist = e.pos().distanceTo(player.pos());
      if (this.breathCd <= 0 && dist < 260 && losTo(world, e, player)) { this.wind = 0.75; this.angle = Math.atan2(player.y - e.y, player.x - e.x); return; }
      if (this.meteorCd <= 0) {
        this.meteorCd = p2 ? 4.5 : 6;
        const rnd = world.getRandom(), n = p2 ? 6 : 4;
        for (let i = 0; i < n; i++) {
          const ox = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 240, oy = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 240;
          const hz = new HazardZone(player.x + ox, player.y + oy, 60, 1.0 + i * 0.12, 24, true, rgb(255, 120, 40));
          hz.kind = 'meteor'; hz.level = e.level; world.spawnHazardZone(hz);
        }
      }
      e.ringCharge = this.ringCd < 0.9 ? CH.clamp(1 - this.ringCd / 0.9, 0, 1) : 0;
      if (this.ringCd <= 0) {
        this.ringCd = p2 ? 6 : 8; e.ringCharge = 0;
        const n = p2 ? 26 : 20, gap = 3, gs = world.getRandom().nextInt(n), off = Math.atan2(player.y - e.y, player.x - e.x) + 0.5;
        for (let i = 0; i < n; i++) {
          if ((i - gs + n) % n < gap) continue;
          burn(shoot(world, e, off + 2 * Math.PI * i / n, p2 ? 210 : 185, 8, 14, 3.4, rgb(255, 130, 50), 'fireball'));
        }
        parts.spawnShockwave(e.x, e.y, 100, 0.35, rgb(255, 150, 60));
        world.getCamera().addShake(0.25);
      }
      if (p2) {
        this.eruptCd -= dt * R;
        if (this.eruptCd <= 0) {
          this.eruptCd = 3;
          const rnd = world.getRandom();
          for (let i = 0; i < 2; i++) {
            const x = player.x + (rnd.nextDouble() - 0.5) * 300, y = player.y + (rnd.nextDouble() - 0.5) * 300;
            if (world.getMap().collidesCircleWithWalls(x, y, 10)) continue;
            const hz = new HazardZone(x, y, 58, 1.0, 16, true, rgb(255, 100, 30)); hz.kind = 'slam'; hz.level = e.level;
            const z = new LingerZone(x, y, 52, 5, 0, true, rgb(255, 100, 30), 'lava'); z.status = 'BURN'; z.statusDuration = 2.5; z.statusMagnitude = 4; z.level = e.level;
            hz.linger = z; world.spawnHazardZone(hz);
          }
        }
      }
    }
  }

  // ------------------------------------------------------------------ Welt der Toten
  /** Zombie: langsam, zäh, packt zu (verlangsamt) und steht manchmal wieder auf. */
  class ZombieB {
    constructor(s) { this.s = s; }
    update(e, dt, world) { chase(e, world, this.s, 0.8 + 0.3 * Math.abs(Math.sin((e.animTime + e.animOffset) * 2.5)), 0.6, dt); }
  }
  /** Ghul: schnell, springt dich an, heilt sich beim Biss. */
  class GhoulB {
    constructor(s) { this.s = s; this.state = 'RUN'; this.t = 1.2; this.dx = 0; this.dy = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      if (this.state === 'CROUCH') {
        this.t -= dt; e.windup = 1 - this.t / 0.35;
        e.telegraphing = true; e.telegraphWidth = e.radius * 2;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + this.dx * 170; e.telegraphY2 = e.y + this.dy * 170;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.t <= 0) { e.telegraphing = false; e.windup = 0; this.state = 'LEAP'; this.t = 0.32; }
        return;
      }
      if (this.state === 'LEAP') {
        this.t -= dt;
        moveEnemy(e, world, this.dx, this.dy, 520 * this.s, 0.3, dt);
        world.getParticles().spawnAfterimage(e.x, e.y, e.radius * 0.9, e.type.color);
        if (this.t <= 0) { this.state = 'RUN'; this.t = 2.2; }
        return;
      }
      chase(e, world, this.s, 1, 1, dt);
      this.t -= dt * rate(world);
      if (this.t <= 0 && dist < 190 && dist > 60 && losTo(world, e, player)) {
        const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; this.state = 'CROUCH'; this.t = 0.35;
      }
    }
  }
  /** Irrlicht: wird abwechselnd sichtbar und unsichtbar – unsichtbar kann man es nicht treffen. Schießt Seelenkugeln. */
  class WispB {
    constructor(s) { this.s = s; this.t = 1.2; this.vis = true; }
    update(e, dt, world) {
      const player = world.getPlayer();
      this.t -= dt;
      if (this.t <= 0) {
        this.vis = !this.vis; this.t = this.vis ? 1.6 : 1.3;
        e.phased = !this.vis;
        world.getParticles().spawnBurst(e.x, e.y, 8, 30, 110, 3, 0.3, e.type.color, true);
        if (this.vis) e.attackCooldownTimer = Math.min(e.attackCooldownTimer, 0.4);
      }
      const { dist, los } = kite(e, world, this.s * (this.vis ? 0.8 : 1.3), 120, 240, dt);
      if (this.vis && los && dist < 330 && e.attackCooldownTimer <= 0) {
        e.attackCooldownTimer = 1.4;
        const p = shoot(world, e, Math.atan2(player.y - e.y, player.x - e.x), 230, 7, 10, 2.4, rgb(140, 255, 220), 'soulE');
        p.enemyHoming = 1.6;
      }
    }
  }
  /** Knochenmagier: zielt (Linie) und schießt einen schnellen Knochenspeer, erweckt Zombies. */
  class BoneMageB {
    constructor(s) { this.s = s; this.aim = 0; this.angle = 0; this.summon = 5; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.aim > 0) {
        this.aim -= dt;
        this.angle = Math.atan2(player.y - e.y, player.x - e.x);
        e.telegraphing = true; e.telegraphWidth = 0; e.aimProgress = 1 - this.aim / 0.6;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + Math.cos(this.angle) * 420; e.telegraphY2 = e.y + Math.sin(this.angle) * 420;
        e.facingAngle = this.angle;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.aim <= 0) {
          e.telegraphing = false;
          const p = shoot(world, e, this.angle, 520, 7, 16, 1.4, rgb(230, 224, 200), 'bone');
          p.pierceLeft = 9;
          e.attackCooldownTimer = 2.4;
        }
        return;
      }
      const { dist, los } = kite(e, world, this.s, 200, 330, dt);
      this.summon -= dt * rate(world);
      if (this.summon <= 0) {
        this.summon = 9;
        const mine = world.getEnemies().filter(o => o.active && o.summoner === e).length;
        if (mine < 2) {
          const a = world.getRandom().nextDouble() * Math.PI * 2, sx = e.x + Math.cos(a) * 40, sy = e.y + Math.sin(a) * 40;
          if (!world.getMap().collidesCircleWithWalls(sx, sy, 14)) {
            const m = new Enemy(sx, sy, T.ZOMBIE, e.homeRoomId, 0.7, this.s); m.alerted = true; m.spawnFade = 0.5; m.summoner = e; m.level = e.level; m.reviveLeft = 0;
            world.spawnEnemy(m);
            world.getParticles().spawnShockwave(sx, sy, 34, 0.3, rgb(230, 224, 200));
          }
        }
      }
      if (los && dist < 420 && e.attackCooldownTimer <= 0) this.aim = 0.6;
    }
  }
  /** Banshee: schwebt heran und schreit – großer Kreis, verlangsamt stark. */
  class BansheeB {
    constructor(s) { this.s = s; this.cd = 2.5; this.cast = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.cast > 0) {
        this.cast -= dt; e.casting = 1 - this.cast / 0.85;
        moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.cast <= 0) { e.casting = 0; this.cd = 4.5; }
        return;
      }
      const dist = e.pos().distanceTo(player.pos());
      chase(e, world, this.s, dist < 110 ? 0.3 : 1, 1, dt);
      this.cd -= dt * rate(world);
      if (this.cd <= 0 && dist < 150) {
        this.cast = 0.85;
        const hz = new HazardZone(e.x, e.y, 155, 0.85, 12, true, rgb(190, 220, 255));
        hz.kind = 'scream'; hz.level = e.level; hz.playerStatus = 'SLOW'; hz.playerStatusDuration = 2; hz.playerStatusMagnitude = 0.6;
        hz.followEnemy = e;
        world.spawnHazardZone(hz);
      }
    }
  }
  /** Grabritter: schwerer Schwertschlag nach vorne – und steht nach dem ersten Tod einmal wieder auf. */
  class GraveKnightB {
    constructor(s) { this.s = s; this.wind = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.wind > 0) {
        this.wind -= dt; e.windup = 1 - this.wind / 0.6;
        moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        if (this.wind <= 0) { e.windup = 0; e.attackCooldownTimer = 2.2; }
        return;
      }
      chase(e, world, this.s, 1, 0.4, dt);
      const dist = e.pos().distanceTo(player.pos());
      if (dist < 95 && e.attackCooldownTimer <= 0 && losTo(world, e, player)) {
        this.wind = 0.6;
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        const hz = new HazardZone(e.x + Math.cos(a) * 46, e.y + Math.sin(a) * 46, 62, 0.6, 22, true, rgb(150, 170, 210));
        hz.kind = 'slash'; hz.level = e.level; hz.angle = a;
        world.spawnHazardZone(hz);
      }
    }
  }
  /** Morwen, Königin der Toten: Seelenspirale, Lebensentzug, ruft Zombies – ab 50 % teleportiert sie sich und schickt Seelenringe. */
  class MorwenB {
    constructor(s) { this.s = s; this.spiral = 1.2; this.ang = 0; this.drainCd = 4; this.drain = 0; this.summonCd = 6; this.tpCd = 4; this.ringCd = 6; }
    update(e, dt, world) {
      const player = world.getPlayer(), parts = world.getParticles(), R = rate(world);
      if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) {
        e.bossPhase = 2;
        world.getCamera().addShake(0.6);
        parts.spawnShockwave(e.x, e.y, 220, 0.5, rgb(140, 255, 200));
        world.publishEvent('BossPhaseChanged', { phase: 2 });
      }
      const p2 = e.bossPhase === 2;
      e.draining = false;
      if (this.drain > 0) {
        this.drain -= dt; this.tick -= dt;
        moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        const d = e.pos().distanceTo(player.pos());
        if (d < 300 && losTo(world, e, player)) {
          e.draining = true;
          if (this.tick <= 0) {
            this.tick = 0.3;
            if (!player.isInvulnerable()) { world.damagePlayerDot(5, 'DRAIN', e.level); e.hp = Math.min(e.maxHp, e.hp + 10); }
          }
        }
        if (this.drain <= 0) this.drainCd = p2 ? 6 : 7.5;
        return;
      }
      chase(e, world, this.s, p2 ? 0.8 : 0.65, 0.35, dt);
      this.spiral -= dt * R; this.drainCd -= dt * R; this.summonCd -= dt * R;
      if (this.spiral <= 0) {
        this.spiral = p2 ? 0.3 : 0.42;
        this.ang += 0.45;
        const arms = p2 ? 5 : 3;
        for (let i = 0; i < arms; i++) shoot(world, e, this.ang + 2 * Math.PI * i / arms, 200, 7, 13, 3, rgb(140, 255, 200), 'soulE');
      }
      if (this.drainCd <= 0 && losTo(world, e, player) && e.pos().distanceTo(player.pos()) < 280) { this.drain = 1.6; this.tick = 0.3; return; }
      if (this.summonCd <= 0) {
        this.summonCd = 10;
        const alive = world.getEnemies().filter(o => o.active && o.summoner === e).length;
        for (let i = 0; i < Math.min(3, 6 - alive); i++) {
          const a = i * 2.1 + this.ang, sx = e.x + Math.cos(a) * 70, sy = e.y + Math.sin(a) * 70;
          if (world.getMap().collidesCircleWithWalls(sx, sy, 16)) continue;
          const m = new Enemy(sx, sy, T.ZOMBIE, e.homeRoomId, 0.8, this.s); m.alerted = true; m.spawnFade = 0.6; m.summoner = e; m.level = e.level; m.reviveLeft = 0;
          world.spawnEnemy(m);
          parts.spawnShockwave(sx, sy, 36, 0.3, rgb(140, 255, 200));
        }
      }
      if (p2) {
        this.tpCd -= dt * R; this.ringCd -= dt * R;
        if (this.tpCd <= 0) { this.tpCd = 4.5; blinkNear(e, world, player.x, player.y, 170, 260); }
        e.ringCharge = this.ringCd < 0.9 ? CH.clamp(1 - this.ringCd / 0.9, 0, 1) : 0;
        if (this.ringCd <= 0) {
          this.ringCd = 6; e.ringCharge = 0;
          const n = 24, gap = 3, gs = world.getRandom().nextInt(n), off = Math.atan2(player.y - e.y, player.x - e.x) + 0.5;
          for (let i = 0; i < n; i++) if ((i - gs + n) % n >= gap) shoot(world, e, off + 2 * Math.PI * i / n, 200, 7, 14, 3.4, rgb(170, 255, 210), 'soulE');
        }
      }
    }
  }


  // ------------------------------------------------------------------ Grasland
  /** Wildschwein: scharrt (breite Linie) und stürmt geradeaus los. */
  class BoarB {
    constructor(s) { this.s = s; this.st = 'RUN'; this.t = 1.5; this.dx = 0; this.dy = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.st === 'WIND') {
        this.t -= dt; e.windup = 1 - this.t / 0.55;
        e.telegraphing = true; e.telegraphWidth = e.radius * 2;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + this.dx * 230; e.telegraphY2 = e.y + this.dy * 230;
        moveEnemy(e, world, 0, 0, 0, 0.5, dt);
        if (this.t <= 0) { e.telegraphing = false; e.windup = 0; this.st = 'CHARGE'; this.t = 0.5; }
        return;
      }
      if (this.st === 'CHARGE') {
        this.t -= dt;
        const bx = e.x, by = e.y;
        moveEnemy(e, world, this.dx, this.dy, 470 * this.s, 0.2, dt);
        world.getParticles().spawnAfterimage(e.x, e.y, e.radius * 0.8, e.type.color);
        if (this.t <= 0 || Math.hypot(e.x - bx, e.y - by) < 1) { this.st = 'RUN'; this.t = 2.2; if (this.t > 0 && Math.hypot(e.x - bx, e.y - by) < 1) e.applyStatus('STUN', 0.7, 1); }
        return;
      }
      chase(e, world, this.s, 0.8, 0.6, dt);
      this.t -= dt * rate(world);
      const dist = e.pos().distanceTo(player.pos());
      if (this.t <= 0 && dist < 260 && losTo(world, e, player)) { const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; this.st = 'WIND'; this.t = 0.55; }
    }
  }
  /** Riesenbiene: schwirrt um dich herum und sticht im Vorbeiflug (Gift). */
  class BeeB {
    constructor(s) { this.s = s; this.st = 'BUZZ'; this.t = 1; this.dir = 1; this.dx = 0; this.dy = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      if (this.st === 'DART') {
        this.t -= dt;
        moveEnemy(e, world, this.dx, this.dy, 430 * this.s, 0.4, dt);
        if (dist < e.radius + player.radius + 4 && !player.isInvulnerable()) { player.applyStatus('POISON', 2.5, 2.2); }
        if (this.t <= 0) { this.st = 'BUZZ'; this.t = 1.4; this.dir = -this.dir; }
        return;
      }
      const to = player.pos().sub(e.pos()).normalize();
      const w = Math.sin((e.animTime + e.animOffset) * 11) * 0.7;
      let md = dist > 140 ? moveTargetAlongPath(e, player.pos(), world).sub(e.pos()).normalize() : new Vec(-to.y * this.dir, to.x * this.dir).add(to.scale(dist > 90 ? 0.4 : -0.5));
      md = md.add(new Vec(-md.y, md.x).scale(w)).normalize();
      e.facingAngle = to.angle();
      moveEnemy(e, world, md.x, md.y, speedOf(e, this.s), 1, dt);
      this.t -= dt * rate(world);
      if (this.t <= 0 && dist < 170 && losTo(world, e, player)) { this.dx = to.x; this.dy = to.y; this.st = 'DART'; this.t = 0.35; }
    }
  }
  /** Goblin: wirft Speere aus der Distanz und rennt weg, wenn er verletzt ist. */
  class GoblinB {
    constructor(s) { this.s = s; this.aim = 0; this.angle = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.aim > 0) {
        this.aim -= dt; this.angle = Math.atan2(player.y - e.y, player.x - e.x);
        e.telegraphing = true; e.telegraphWidth = 0; e.aimProgress = 1 - this.aim / 0.45;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + Math.cos(this.angle) * 320; e.telegraphY2 = e.y + Math.sin(this.angle) * 320;
        e.facingAngle = this.angle; moveEnemy(e, world, 0, 0, 0, 1, dt);
        if (this.aim <= 0) { e.telegraphing = false; shoot(world, e, this.angle, 420, 6, 14, 1.3, rgb(170, 140, 100), 'spear'); e.attackCooldownTimer = 1.9; }
        return;
      }
      const hurt = e.hp < e.maxHp * 0.5;
      const { dist, los } = kite(e, world, this.s * (hurt ? 1.25 : 1), hurt ? 260 : 170, 320, dt);
      if (los && dist < 360 && e.attackCooldownTimer <= 0) this.aim = 0.45;
    }
  }
  /** Waldfee: heilt verletzte Verbündete (grüner Strahl) und flieht vor dir. */
  class PixieB {
    constructor(s) { this.s = s; this.heal = 2; }
    update(e, dt, world) {
      const player = world.getPlayer();
      kite(e, world, this.s, 200, 300, dt);
      this.heal -= dt * rate(world);
      e.healTarget = null;
      if (this.heal <= 0) {
        let best = null, worst = 0.98;
        for (const o of world.getEnemies()) {
          if (!o.active || o === e || Math.hypot(o.x - e.x, o.y - e.y) > 260) continue;
          const f = o.hp / o.maxHp; if (f < worst) { worst = f; best = o; }
        }
        if (best) {
          this.heal = 3.2;
          const amt = best.maxHp * (best.type.isBoss ? 0.04 : 0.25);
          best.hp = Math.min(best.maxHp, best.hp + amt);
          e.healTarget = best; e.healFx = 0.4; e.healX = best.x; e.healY = best.y;
          world.addFloatingText(new FloatingText(best.x, best.y - best.radius - 14, '+' + Math.round(amt), rgb(140, 255, 140), 12, 0.7));
          world.getParticles().spawnBurst(best.x, best.y, 10, 30, 120, 3.5, 0.4, rgb(160, 255, 160), true);
        } else this.heal = 0.8;
      }
      if (e.healFx > 0) e.healFx -= dt;
    }
  }
  /** Baumwächter: langsam, lässt Wurzeln unter dir aus dem Boden brechen (halten dich fest). */
  class TreantB {
    constructor(s) { this.s = s; this.cd = 2; this.cast = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.cast > 0) { this.cast -= dt; e.casting = 1 - this.cast / 0.5; moveEnemy(e, world, 0, 0, 0, 0.1, dt); if (this.cast <= 0) e.casting = 0; return; }
      chase(e, world, this.s, 1, 0.15, dt);
      this.cd -= dt * rate(world);
      if (this.cd <= 0 && e.pos().distanceTo(player.pos()) < 360 && losTo(world, e, player)) {
        this.cd = 3.6; this.cast = 0.5;
        const rnd = world.getRandom();
        for (let i = 0; i < 3; i++) {
          const ox = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 120, oy = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 120;
          const hz = new HazardZone(player.x + ox, player.y + oy, 46, 1.0 + i * 0.1, 14, true, rgb(140, 110, 70));
          hz.kind = 'roots'; hz.level = e.level; hz.playerStatus = 'SLOW'; hz.playerStatusDuration = 1.3; hz.playerStatusMagnitude = 0.85;
          world.spawnHazardZone(hz);
        }
      }
    }
  }
  /** Moostroll: zäh, heilt sich ständig – außer er brennt oder wurde gerade getroffen. Keulenschlag. */
  class MossTrollB {
    constructor(s) { this.s = s; this.wind = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const fresh = world.runDurationSeconds - (e.lastHitAt || -99) > 2;
      e.regenerating = fresh && !e.hasStatus('BURN') && e.hp < e.maxHp;
      if (e.regenerating) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.03 * dt);
      if (this.wind > 0) {
        this.wind -= dt; e.windup = 1 - this.wind / 0.65; moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        if (this.wind <= 0) { e.windup = 0; e.attackCooldownTimer = 2.4; }
        return;
      }
      chase(e, world, this.s, 1, 0.3, dt);
      if (e.pos().distanceTo(player.pos()) < 100 && e.attackCooldownTimer <= 0 && losTo(world, e, player)) {
        this.wind = 0.65;
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        const hz = new HazardZone(e.x + Math.cos(a) * 48, e.y + Math.sin(a) * 48, 58, 0.65, 24, true, rgb(120, 160, 90));
        hz.kind = 'slam'; hz.level = e.level; world.spawnHazardZone(hz);
      }
    }
  }
  /** Eldoran, der Uralte Baum: Wurzelreihen, Blattspirale, Bienen – ab 50 % heilt er sich und schießt Dornenringe. */
  class EldoranB {
    constructor(s) { this.s = s; this.rootCd = 2.5; this.leafCd = 1.2; this.ang = 0; this.beeCd = 7; this.ringCd = 6; }
    update(e, dt, world) {
      const player = world.getPlayer(), parts = world.getParticles(), Rr = rate(world);
      if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) { e.bossPhase = 2; world.getCamera().addShake(0.6); parts.spawnShockwave(e.x, e.y, 220, 0.5, rgb(140, 230, 100)); world.publishEvent('BossPhaseChanged', { phase: 2 }); }
      const p2 = e.bossPhase === 2;
      if (p2 && world.runDurationSeconds - (e.lastHitAt || -99) > 1.5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.008 * dt);
      chase(e, world, this.s, p2 ? 1.2 : 1, 0.05, dt);
      this.rootCd -= dt * Rr; this.leafCd -= dt * Rr; this.beeCd -= dt * Rr;
      if (this.rootCd <= 0) {
        this.rootCd = p2 ? 2.8 : 3.6;
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        for (let i = 1; i <= 7; i++) {
          const x = e.x + Math.cos(a) * i * 52, y = e.y + Math.sin(a) * i * 52;
          if (world.getMap().collidesCircleWithWalls(x, y, 4)) break;
          const hz = new HazardZone(x, y, 40, 0.7 + i * 0.09, 18, true, rgb(140, 110, 70));
          hz.kind = 'roots'; hz.level = e.level; hz.playerStatus = 'SLOW'; hz.playerStatusDuration = 1.2; hz.playerStatusMagnitude = 0.8;
          world.spawnHazardZone(hz);
        }
      }
      if (this.leafCd <= 0) {
        this.leafCd = p2 ? 0.28 : 0.4; this.ang += 0.5;
        const arms = p2 ? 5 : 3;
        for (let i = 0; i < arms; i++) shoot(world, e, this.ang + 2 * Math.PI * i / arms, 210, 7, 13, 3, rgb(150, 230, 90), 'leaf');
      }
      if (this.beeCd <= 0) {
        this.beeCd = 9;
        for (let i = 0; i < 2; i++) { const a = i * Math.PI + this.ang, sx = e.x + Math.cos(a) * 60, sy = e.y + Math.sin(a) * 60; if (!world.getMap().collidesCircleWithWalls(sx, sy, 12)) { const m = new Enemy(sx, sy, T.BEE, e.homeRoomId, 0.9, this.s); m.alerted = true; m.spawnFade = 0.5; m.level = e.level; world.spawnEnemy(m); } }
      }
      if (p2) {
        this.ringCd -= dt * Rr;
        e.ringCharge = this.ringCd < 0.9 ? CH.clamp(1 - this.ringCd / 0.9, 0, 1) : 0;
        if (this.ringCd <= 0) {
          this.ringCd = 6; e.ringCharge = 0;
          const n = 24, gap = 3, gs = world.getRandom().nextInt(n), off = Math.atan2(player.y - e.y, player.x - e.x) + 0.5;
          for (let i = 0; i < n; i++) if ((i - gs + n) % n >= gap) shoot(world, e, off + 2 * Math.PI * i / n, 200, 7, 14, 3.4, rgb(120, 200, 80), 'thorn');
        }
      }
    }
  }

  // ------------------------------------------------------------------ Verlassenes Schloss
  /** Ratte: kommt zu viert, schnell, beißt. */
  class RatB {
    constructor(s) { this.s = s; }
    update(e, dt, world) { const w = Math.sin((e.animTime + e.animOffset) * 13) * 0.5; chase(e, world, this.s, 1 + w * 0.3, 1, dt); }
  }
  /** Spukbuch: flattert auf Abstand und schießt einen Fächer aus Seiten. */
  class BookB {
    constructor(s) { this.s = s; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const { dist, los } = kite(e, world, this.s, 160, 280, dt);
      if (los && dist < 340 && e.attackCooldownTimer <= 0) {
        e.attackCooldownTimer = 2.6;
        const base = Math.atan2(player.y - e.y, player.x - e.x);
        for (let i = -2; i <= 2; i++) shoot(world, e, base + i * 0.17, 260, 6, 9, 1.8, rgb(240, 230, 210), 'page');
      }
    }
  }
  /** Poltergeist: unsichtbar halb durchsichtig, wirft Möbel auf deine Position (Kreis!). */
  class PoltergeistB {
    constructor(s) { this.s = s; this.cd = 1.8; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const { dist, los } = kite(e, world, this.s, 150, 300, dt);
      this.cd -= dt * rate(world);
      if (this.cd <= 0 && dist < 380) {
        this.cd = 2.6;
        const hz = new HazardZone(player.x, player.y, 46, 0.9, 18, true, rgb(200, 190, 255));
        hz.kind = 'thrown'; hz.level = e.level; hz.fromX = e.x; hz.fromY = e.y - 10; hz.thing = world.getRandom().nextInt(3);
        world.spawnHazardZone(hz);
      }
    }
  }
  /** Mimik: sieht aus wie eine Truhe – bis du nah kommst. Dann beißt sie zu. */
  class MimicB {
    constructor(s) { this.s = s; this.st = 'HIDE'; this.t = 0; this.dx = 0; this.dy = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      e.disguised = this.st === 'HIDE';
      if (this.st === 'HIDE') {
        moveEnemy(e, world, 0, 0, 0, 0, dt);
        if (dist < 75 || e.hp < e.maxHp) { this.st = 'LUNGE'; this.t = 0.3; const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; world.addFloatingText(new FloatingText(e.x, e.y - 26, CH.I18n.isDe() ? 'MIMIK!' : 'MIMIC!', rgb(255, 120, 120), 14, 0.8)); world.getCamera().addShake(0.2); }
        return;
      }
      if (this.st === 'LUNGE') {
        this.t -= dt; moveEnemy(e, world, this.dx, this.dy, 480 * this.s, 0.3, dt);
        if (this.t <= 0) { this.st = 'CHASE'; this.t = 1.4; }
        return;
      }
      chase(e, world, this.s, 0.9, 0.6, dt);
      this.t -= dt * rate(world);
      if (this.t <= 0 && dist < 160 && losTo(world, e, player)) { const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; this.st = 'LUNGE'; this.t = 0.3; }
    }
  }
  /** Wasserspeier: ist aus Stein (unverwundbar), bis du nah kommst – dann jagt er dich 4 s und versteinert wieder. */
  class GargoyleB {
    constructor(s) { this.s = s; this.st = 'STONE'; this.t = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      const dist = e.pos().distanceTo(player.pos());
      e.stone = this.st === 'STONE';
      if (this.st === 'STONE') {
        moveEnemy(e, world, 0, 0, 0, 0, dt);
        this.t -= dt;
        if (this.t <= 0 && dist < 150 && losTo(world, e, player)) { this.st = 'AWAKE'; this.t = 4; world.getParticles().spawnDebris(e.x, e.y, 10, rgb(130, 130, 140)); }
        return;
      }
      this.t -= dt;
      const to = player.pos().sub(e.pos()).normalize();
      const sw = Math.sin((e.animTime + e.animOffset) * 6) * 0.6;
      const md = to.add(new Vec(-to.y, to.x).scale(sw)).normalize();
      e.facingAngle = to.angle();
      moveEnemy(e, world, md.x, md.y, speedOf(e, this.s), 1, dt);
      if (this.t <= 0) { this.st = 'STONE'; this.t = 2.2; world.getParticles().spawnShockwave(e.x, e.y, 36, 0.3, rgb(160, 160, 170)); }
    }
  }
  /** Lebende Rüstung: langsam, wirft ihr Schwert wie einen Bumerang. */
  class ArmorB {
    constructor(s) { this.s = s; this.thrown = null; this.wind = 0; this.angle = 0; }
    update(e, dt, world) {
      const player = world.getPlayer();
      if (this.thrown && !this.thrown.active) this.thrown = null;
      e.swordOut = !!this.thrown;
      if (this.wind > 0) {
        this.wind -= dt; e.windup = 1 - this.wind / 0.5;
        e.telegraphing = true; e.telegraphWidth = 0; e.aimProgress = e.windup;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + Math.cos(this.angle) * 230; e.telegraphY2 = e.y + Math.sin(this.angle) * 230;
        moveEnemy(e, world, 0, 0, 0, 0.3, dt);
        if (this.wind <= 0) {
          e.telegraphing = false; e.windup = 0;
          const p = shoot(world, e, this.angle, 330, 9, 18, 3, rgb(200, 210, 230), 'sword');
          p.returnAfter = 0.65; p.owner = e; p.pierceLeft = 99;
          this.thrown = p; e.attackCooldownTimer = 2.4;
        }
        return;
      }
      chase(e, world, this.s, 1, 0.3, dt);
      const dist = e.pos().distanceTo(player.pos());
      if (!this.thrown && e.attackCooldownTimer <= 0 && dist < 260 && dist > 70 && losTo(world, e, player)) { this.wind = 0.5; this.angle = Math.atan2(player.y - e.y, player.x - e.x); }
    }
  }
  /** Graf Varos, der Vampirfürst: Blutkugeln, Fledermaus-Sturzflug, Ratten – heilt sich, wenn er trifft. Ab 50 %: Blutregen. */
  class VarosB {
    constructor(s) { this.s = s; this.orbCd = 1.5; this.dashCd = 4; this.ratCd = 8; this.rainCd = 5; this.st = 'WALK'; this.t = 0; this.dx = 0; this.dy = 0; }
    update(e, dt, world) {
      const player = world.getPlayer(), parts = world.getParticles(), Rr = rate(world);
      if (e.bossPhase === 1 && e.hp <= e.maxHp * 0.5) { e.bossPhase = 2; world.getCamera().addShake(0.6); parts.spawnShockwave(e.x, e.y, 220, 0.5, rgb(220, 40, 70)); world.publishEvent('BossPhaseChanged', { phase: 2 }); }
      const p2 = e.bossPhase === 2;
      e.batForm = this.st === 'DASH';
      if (this.st === 'WIND') {
        this.t -= dt; e.windup = 1 - this.t / 0.6;
        e.telegraphing = true; e.telegraphWidth = e.radius * 2;
        e.telegraphX1 = e.x; e.telegraphY1 = e.y; e.telegraphX2 = e.x + this.dx * 300; e.telegraphY2 = e.y + this.dy * 300;
        moveEnemy(e, world, 0, 0, 0, 0.2, dt);
        if (this.t <= 0) { e.telegraphing = false; e.windup = 0; this.st = 'DASH'; this.t = 0.45; }
        return;
      }
      if (this.st === 'DASH') {
        this.t -= dt; moveEnemy(e, world, this.dx, this.dy, 660 * this.s, 0.1, dt);
        parts.spawnBurst(e.x, e.y, 2, 20, 80, 3, 0.4, rgb(90, 30, 50), false);
        if (this.t <= 0) { this.st = 'WALK'; this.dashCd = p2 ? 3.2 : 4.5; }
        return;
      }
      chase(e, world, this.s, 0.8, 0.3, dt);
      this.orbCd -= dt * Rr; this.dashCd -= dt * Rr; this.ratCd -= dt * Rr;
      if (this.orbCd <= 0) {
        this.orbCd = p2 ? 1.1 : 1.6;
        const base = Math.atan2(player.y - e.y, player.x - e.x);
        for (let i = -1; i <= 1; i++) { const pr = shoot(world, e, base + i * 0.3, 210, 8, 13, 3, rgb(220, 30, 60), 'blood'); pr.enemyHoming = 0.9; pr.lifesteal = 10; pr.owner = e; }
      }
      if (this.dashCd <= 0 && losTo(world, e, player)) { const d = player.pos().sub(e.pos()).normalize(); this.dx = d.x; this.dy = d.y; this.st = 'WIND'; this.t = 0.6; return; }
      if (this.ratCd <= 0) {
        this.ratCd = 10;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, sx = e.x + Math.cos(a) * 50, sy = e.y + Math.sin(a) * 50; if (!world.getMap().collidesCircleWithWalls(sx, sy, 10)) { const m = new Enemy(sx, sy, T.RAT, e.homeRoomId, 1, this.s); m.alerted = true; m.spawnFade = 0.4; m.level = e.level; world.spawnEnemy(m); } }
      }
      if (p2) {
        this.rainCd -= dt * Rr;
        if (this.rainCd <= 0) {
          this.rainCd = 4.5;
          const rnd = world.getRandom();
          for (let i = 0; i < 5; i++) {
            const ox = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 260, oy = i === 0 ? 0 : (rnd.nextDouble() - 0.5) * 260;
            const hz = new HazardZone(player.x + ox, player.y + oy, 50, 1.0 + i * 0.1, 18, true, rgb(200, 30, 60)); hz.kind = 'meteor'; hz.level = e.level; world.spawnHazardZone(hz);
          }
        }
      }
    }
  }
  Object.assign(CH.WORLD_BEHAVIORS_EXTRA = {}, {
    BOAR: BoarB, BEE: BeeB, GOBLIN: GoblinB, PIXIE: PixieB, TREANT: TreantB, MOSS_TROLL: MossTrollB, BOSS_ELDORAN: EldoranB,
    RAT: RatB, BOOK: BookB, POLTERGEIST: PoltergeistB, MIMIC: MimicB, GARGOYLE: GargoyleB, ARMOR: ArmorB, BOSS_VAROS: VarosB,
  });
  CH.WORLD_BEHAVIORS = {
    LAVA_SLIME: LavaSlimeB, SALAMANDER: SalamanderB, FIRE_SKULL: FireSkullB, IMP: ImpB, MAGMA_GOLEM: MagmaGolemB, ASH_PRIEST: AshPriestB, BOSS_IGNAR: IgnarB,
    ZOMBIE: ZombieB, GHOUL: GhoulB, WISP: WispB, BONE_MAGE: BoneMageB, BANSHEE: BansheeB, GRAVE_KNIGHT: GraveKnightB, BOSS_MORWEN: MorwenB,
  };
  Object.assign(CH.WORLD_BEHAVIORS, CH.WORLD_BEHAVIORS_EXTRA);

  // ------------------------------------------------------------------ Welt-Fähigkeiten (nur in ihrer Welt im Angebot)
  const R = CH.Rarity;
  function wupg(id, world, rarity, nameDe, nameEn, descDe, descEn) {
    const u = { id, rarity, world, name() { return CH.I18n.isDe() ? nameDe : nameEn; }, description() { return CH.I18n.isDe() ? descDe : descEn; } };
    CH.UpgradePool.all.push(u);
  }
  wupg('EMBER_HEART', 3, R.RARE, 'Glutherz', 'Ember Heart', 'Immun gegen Brennen. Treffer setzen Gegner mit 15% Chance in Brand.', 'Immune to burning. Hits have a 15% chance to ignite foes.');
  wupg('LAVA_STEPS', 3, R.EPIC, 'Lavaspur', 'Lava Steps', 'Dein Dash hinterlässt eine brennende Spur, die Gegner verletzt.', 'Your dash leaves a burning trail that hurts foes.');
  wupg('VOLCANO_CORE', 3, R.LEGENDARY, 'Vulkankern', 'Volcano Core', 'Alle 6 s bricht um dich ein Vulkan aus: großer Feuerschaden ringsum.', 'Every 6 s a volcano erupts around you: big fire damage nearby.');
  wupg('SOUL_HARVEST', 5, R.RARE, 'Seelenernte', 'Soul Harvest', 'Jeder Sieg gibt eine Seele: +2% Schaden pro Seele (bis 10) und +1 HP.', 'Every kill grants a soul: +2% damage per soul (up to 10) and +1 HP.');
  wupg('GHOST_ALLY', 5, R.EPIC, 'Geisterbegleiter', 'Ghost Companion', 'Ein Geist kreist um dich und schießt auf Gegner.', 'A ghost circles you and shoots at foes.');
  wupg('UNDYING', 5, R.LEGENDARY, 'Untot', 'Undying', 'Einmal pro Ebene: tödlicher Treffer lässt dich mit 30% HP weiterleben.', 'Once per floor: a lethal hit leaves you alive with 30% HP.');

  wupg('THORNS', 2, R.RARE, 'Dornenhaut', 'Thorn Skin', 'Wer dich berührt, nimmt 60% deines Schadens zurück.', 'Whoever touches you takes 60% of your damage back.');
  wupg('NATURE_REGEN', 2, R.EPIC, 'Waldsegen', 'Forest Blessing', '+1 HP pro Sekunde, wenn du 3 s nicht getroffen wurdest.', '+1 HP per second when not hit for 3 s.');
  wupg('ANCIENT_ROOTS', 2, R.LEGENDARY, 'Wurzelgriff', 'Ancient Roots', 'Alle 7 s halten Wurzeln Gegner ringsum fest und verletzen sie.', 'Every 7 s roots hold and hurt foes around you.');
  wupg('GOLD_HOARD', 4, R.RARE, 'Schatzkammer', 'Treasure Hoard', '+40% Gold von Münzen.', '+40% gold from coins.');
  wupg('SILVER_BLADE', 4, R.EPIC, 'Silberklinge', 'Silver Blade', '+25% Schaden gegen Elite-Gegner und Bosse.', '+25% damage against elites and bosses.');
  wupg('CURSED_CROWN', 4, R.LEGENDARY, 'Fluchkrone', 'Cursed Crown', '+45% Schaden – aber 25% weniger maximale HP.', '+45% damage – but 25% less max HP.');
  // (Die Auswahl in CH.UpgradePool.rollChoices filtert Fähigkeiten anderer Welten heraus.)

  // ------------------------------------------------------------------ Spieler-Erweiterungen für Welt-Fähigkeiten
  const P = CH.Player.prototype;
  const applyStatus0 = P.applyStatus;
  P.applyStatus = function (type, d, m) {
    if (type === 'BURN' && this.getUpgradeCount && this.getUpgradeCount('EMBER_HEART') > 0) return;
    return applyStatus0.call(this, type, d, m);
  };
  const onHit0 = P.applyWeaponOnHitEffects;
  P.applyWeaponOnHitEffects = function (hit, dealt, crit, world) {
    onHit0.call(this, hit, dealt, crit, world);
    const n = this.getUpgradeCount('EMBER_HEART');
    if (n > 0 && hit.active && world.getRandom().nextDouble() < 0.15 * n) hit.applyStatus('BURN', 3, 4);
  };
  const dmg0 = P.getEffectiveDamage;
  P.getEffectiveDamage = function () {
    const base = dmg0.call(this);
    let d = this.souls > 0 ? base * (1 + 0.02 * this.souls) : base;
    if (this.getUpgradeCount('CURSED_CROWN') > 0) d *= Math.pow(1.45, this.getUpgradeCount('CURSED_CROWN'));
    return d;
  };
  const kill0 = P.onEnemyKilled;
  P.onEnemyKilled = function (e, world) {
    kill0.call(this, e, world);
    const n = this.getUpgradeCount('SOUL_HARVEST');
    if (n > 0) { this.souls = Math.min(10 * n, (this.souls || 0) + 1); this.soulTimer = 8; this.heal(1); }
  };
  const applyUp0 = P.applyUpgrade;
  P.applyUpgrade = function (u) {
    applyUp0.call(this, u);
    if (u.id === 'CURSED_CROWN') { this.maxHp = Math.max(20, Math.round(this.maxHp * 0.75)); this.hp = Math.min(this.hp, this.maxHp); }
  };
  const upd0 = P.update;
  P.update = function (dt, mx, my, aim, world) {
    upd0.call(this, dt, mx, my, aim, world);
    if (this.soulTimer > 0) { this.soulTimer -= dt; if (this.soulTimer <= 0) this.souls = 0; }
    const base = this.getEffectiveDamage();
    // Lavaspur
    const ls = this.getUpgradeCount('LAVA_STEPS');
    if (ls > 0 && this.isDashing()) {
      this.lavaTick = (this.lavaTick || 0) - dt;
      if (this.lavaTick <= 0) {
        this.lavaTick = 0.05;
        const z = new LingerZone(this.x, this.y, 26, 2, base * 0.4 * ls, false, rgb(255, 120, 40), 'firetrail');
        z.status = 'BURN'; z.statusDuration = 2; z.statusMagnitude = 3;
        world.spawnLingerZone(z);
      }
    }
    // Vulkankern
    if (this.getUpgradeCount('VOLCANO_CORE') > 0) {
      this.volcano = (this.volcano === undefined ? 3 : this.volcano) - dt;
      if (this.volcano <= 0) {
        this.volcano = 6;
        this.triggerExplosion(this.x, this.y, base * 1.5, world, 115);
        for (const en of world.getEnemies()) if (en.active && Math.hypot(en.x - this.x, en.y - this.y) < 115 + en.radius) en.applyStatus('BURN', 3, 5);
        world.getParticles().spawnShockwave(this.x, this.y, 115, 0.4, rgb(255, 120, 40));
        world.getParticles().spawnBurst(this.x, this.y, 26, 80, 280, 5, 0.55, rgb(255, 150, 60), true);
        world.getCamera().addShake(0.25);
      }
    }
    // Waldsegen
    const nr = this.getUpgradeCount('NATURE_REGEN');
    if (nr > 0 && world.runDurationSeconds - (this.lastHurtAt || -99) > 3 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + nr * dt);
    // Wurzelgriff
    if (this.getUpgradeCount('ANCIENT_ROOTS') > 0) {
      this.rootsT = (this.rootsT === undefined ? 3 : this.rootsT) - dt;
      if (this.rootsT <= 0) {
        this.rootsT = 7;
        for (const en of world.getEnemies()) {
          if (!en.active || Math.hypot(en.x - this.x, en.y - this.y) > 170 + en.radius) continue;
          world.damageEnemy(en, base * 0.8, false, 0, 0, rgb(170, 230, 120));
          if (en.active) en.applyStatus('SLOW', 2, 0.8);
          world.getParticles().spawnBurst(en.x, en.y, 6, 20, 90, 3, 0.4, rgb(140, 110, 70), false);
        }
        world.getParticles().spawnShockwave(this.x, this.y, 170, 0.45, rgb(150, 200, 90));
      }
    }
    // Geisterbegleiter
    const gh = this.getUpgradeCount('GHOST_ALLY');
    if (gh > 0) {
      this.ghostAng = (this.ghostAng || 0) + dt * 2.2;
      this.ghostCd = (this.ghostCd === undefined ? 0.8 : this.ghostCd) - dt;
      if (this.ghostCd <= 0) {
        this.ghostCd = 1.2;
        for (let i = 0; i < gh; i++) {
          const a = this.ghostAng + i * Math.PI * 2 / gh, gx = this.x + Math.cos(a) * 34, gy = this.y - 12 + Math.sin(a) * 22;
          let best = null, bd = 360;
          for (const en of world.getEnemies()) {
            if (!en.active || en.phased) continue;
            const d = Math.hypot(en.x - gx, en.y - gy);
            if (d < bd && world.getMap().hasLineOfSight(gx, gy, en.x, en.y)) { bd = d; best = en; }
          }
          if (!best) continue;
          const ang = Math.atan2(best.y - gy, best.x - gx), v = Vec.fromAngle(ang, 520);
          const p = new Projectile(gx, gy, v.x, v.y, 6, base * 0.5, true, 0.9, rgb(170, 255, 220));
          p.kind = 'soul';
          world.spawnProjectile(p);
        }
      }
    }
  };
})();

