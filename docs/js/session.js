/*
 * Kamera, Partikelsystem und GameSession (ein kompletter Run inkl. Physik,
 * Kollisionen, Beute, Raumfortschritt, Erfolgen und Statistiken).
 */
'use strict';
(function () {
  const CH = window.CH;
  const { Vec, rgb, Config, FloatingText, Pickup, InteractiveProp, Enemy, EnemyType } = CH;
  const W = Config.LOGICAL_WIDTH, H = Config.LOGICAL_HEIGHT;

  class Camera {
    constructor() { this.x = 0; this.y = 0; this.trauma = 0; this.sx = 0; this.sy = 0; this.rng = new CH.JavaRandom(42n); }
    snapTo(tx, ty) { this.x = tx - W / 2; this.y = ty - H / 2; }
    addShake(t) { this.trauma = Math.min(1, this.trauma + t); }
    update(tx, ty, mx, my, dt) {
      const dx = tx + (mx - W / 2) * 0.14 - W / 2;
      const dy = ty + (my - H / 2) * 0.14 - H / 2;
      const s = 1 - Math.exp(-9.5 * dt);
      this.x += (dx - this.x) * s;
      this.y += (dy - this.y) * s;
      if (this.trauma > 0.001) {
        const p = this.trauma * this.trauma * 14;
        this.sx = (this.rng.nextDouble() * 2 - 1) * p;
        this.sy = (this.rng.nextDouble() * 2 - 1) * p;
        this.trauma = Math.max(0, this.trauma - 2.6 * dt);
      } else {
        this.trauma = 0; this.sx = 0; this.sy = 0;
      }
    }
    getX() { return this.x + this.sx; }
    getY() { return this.y + this.sy; }
    screenToWorld(sx, sy) { return new Vec(sx + this.getX(), sy + this.getY()); }
  }
  CH.Camera = Camera;

  // -------------------------------------------------------------------------
  const MAX_PARTICLES = 700;

  class ParticleSystem {
    constructor() {
      this.particles = []; this.shockwaves = []; this.slashes = []; this.bolts = []; this.afterimages = [];
      this.rng = new CH.JavaRandom(1337n);
    }
    clear() {
      this.particles.length = 0; this.shockwaves.length = 0; this.slashes.length = 0;
      this.bolts.length = 0; this.afterimages.length = 0;
    }
    addParticle(p) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      this.particles.push(p);
    }
    spawnBurst(x, y, count, minSpeed, maxSpeed, size, life, color, glow) {
      const r = this.rng;
      for (let i = 0; i < count; i++) {
        const a = r.nextDouble() * Math.PI * 2;
        const sp = minSpeed + r.nextDouble() * (maxSpeed - minSpeed);
        const sz = size * (0.7 + r.nextDouble() * 0.6);
        const lf = life * (0.75 + r.nextDouble() * 0.5);
        this.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: sz, life: lf, maxLife: lf, drag: 3.5, color, glow });
      }
    }
    spawnDirectionalSpark(x, y, dir, spread, count, speed, color) {
      const r = this.rng;
      for (let i = 0; i < count; i++) {
        const a = dir + (r.nextDouble() * 2 - 1) * spread;
        const s = speed * (0.6 + r.nextDouble() * 0.7);
        this.addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 3.8, life: 0.28, maxLife: 0.28, drag: 4.2, color, glow: true });
      }
    }
    /** Gesteinssplitter (eckig, ohne Leuchten) – z. B. wenn ein Berserker gegen die Wand prallt. */
    spawnDebris(x, y, count, color) {
      const r = this.rng;
      for (let i = 0; i < count; i++) {
        const a = r.nextDouble() * Math.PI * 2;
        const sp = 60 + r.nextDouble() * 170;
        const lf = 0.45 + r.nextDouble() * 0.35;
        this.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 3 + r.nextDouble() * 3, life: lf, maxLife: lf, drag: 5, color, glow: false, square: true, rot: a });
      }
    }
    spawnShockwave(x, y, maxRadius, duration, color) { this.shockwaves.push({ x, y, maxRadius, color, life: duration, maxLife: duration }); }
    spawnSlash(x, y, angleRad, arcDeg, radius, color) { this.slashes.push({ x, y, angleRad, arcDeg, radius, color, life: 0.16, maxLife: 0.16 }); }
    spawnLightning(x1, y1, x2, y2, color) {
      const pts = [new Vec(x1, y1)];
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        pts.push(new Vec(x1 + (x2 - x1) * t + (this.rng.nextDouble() - 0.5) * 18, y1 + (y2 - y1) * t + (this.rng.nextDouble() - 0.5) * 18));
      }
      pts.push(new Vec(x2, y2));
      this.bolts.push({ points: pts, color, life: 0.16, maxLife: 0.16 });
    }
    spawnAfterimage(x, y, radius, color) { this.afterimages.push({ x, y, radius, color, life: 0.24, maxLife: 0.24 }); }

    update(dt) {
      const ps = this.particles;
      let w = 0;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d;
        p.life -= dt;
        if (p.life > 0) ps[w++] = p;
      }
      ps.length = w;
      for (const list of [this.shockwaves, this.slashes, this.bolts, this.afterimages]) {
        let k = 0;
        for (let i = 0; i < list.length; i++) {
          list[i].life -= dt;
          if (list[i].life > 0) list[k++] = list[i];
        }
        list.length = k;
      }
    }
  }
  CH.ParticleSystem = ParticleSystem;

  // -------------------------------------------------------------------------
  class GameSession {
    constructor(heroClass, difficulty, seed, eventBus, saveManager, worldId, mode) {
      this.waveMode = mode === 'WAVES';
      this.seed = BigInt.asIntN(64, BigInt(seed));
      this.worldId = worldId || 1;
      this.world = CH.worldById(this.worldId);
      this.difficulty = difficulty;
      this.eventBus = eventBus;
      this.saveManager = saveManager;
      this.generator = new CH.DungeonGenerator();
      this.pathfinder = new CH.AStarPathfinder();
      this.particles = new ParticleSystem();
      this.camera = new Camera();
      this.random = new CH.SeededRandom(this.seed);
      this.map = null;
      this.player = new CH.Player(0, 0, heroClass);
      this.player.worldId = this.worldId;
      this.player.waveMode = this.waveMode;
      this.currentFloor = 1;

      this.enemies = []; this.pendingEnemies = [];
      this.projectiles = []; this.pendingProjectiles = [];
      this.hazardZones = []; this.pendingHazardZones = [];
      this.lingerZones = [];
      this.pickups = []; this.props = []; this.floatingTexts = []; this.toasts = [];

      this.trapTimer = 0; this.runDurationSeconds = 0; this.totalKills = 0; this.totalDamageDealt = 0;
      this.chestsOpened = 0; this.portalUnlocked = false; this.runFinished = false; this.victory = false;
      this.pendingAltarUpgrade = false;
      this.pendingShop = false;
      // Zähler für die Gesamtstatistik (wird am Run-Ende bzw. beim Abbruch gespeichert)
      this.stats = {
        killsByType: {}, bossKills: 0, damageTaken: 0, goldCollected: 0, shrinesUsed: 0, altarsUsed: 0,
        levelUps: 0, potions: 0, shieldOrbs: 0, upgradesChosen: 0, attacks: 0, crits: 0, dashes: 0,
        skillsQ: 0, skillsE: 0, portalsUsed: 0, hitsTaken: 0,
      };
      this.statsCommitted = false;
      this.loadFloor(1);
    }

    loadFloor(n) {
      this.currentFloor = n;
      this.decals = []; // bleibende Kampfspuren (nur Darstellung)
      this.random = new CH.SeededRandom(CH.Long.xor(this.seed, CH.Long.mul(n, 0x517CC1B727220A95n)));
      // Eigener Zufallsstrom für Gegner-Varianten (Elite, neue Typen), damit der Haupt-Zufallsstrom
      // – und damit Gegner-Positionen, Truhen und Beute – unverändert bleibt.
      this.variantRandom = new CH.SeededRandom(CH.Long.xor(this.seed, CH.Long.mul(n + 101, 0x2545F4914F6CDD1Dn)));
      this.map = this.waveMode ? CH.makeArena(this.seed, this.worldId) : this.generator.generate(n, this.seed);
      this.ambushTimer = 0; this.ambushRoom = null;
      for (const l of [this.enemies, this.pendingEnemies, this.projectiles, this.pendingProjectiles,
        this.hazardZones, this.pendingHazardZones, this.lingerZones, this.pickups, this.props, this.floatingTexts]) l.length = 0;
      this.particles.clear();
      this.portalUnlocked = false;

      const spawn = this.map.startRoom.centerWorld();
      const p = this.player;
      p.x = spawn.x; p.y = spawn.y; p.knockVx = 0; p.knockVy = 0;
      p.undyingUsed = false;
      for (const m of p.minions) { m.x = spawn.x; m.y = spawn.y; m.target = null; }
      this.camera.snapTo(p.x, p.y);
      this.map.updateFogOfWar(p.x, p.y, Config.VISION_RADIUS_TILES);
      if (this.waveMode) { this.initWaves(); return; }
      this.populateFloorEntities();
      this.placeShopDoor();
      if (n >= 3) this.unlockAchievement('DEEP_DELVER');
      this.eventBus.publish('FloorChanged', { floor: n });
    }

    populateFloorEntities() {
      const d = this.difficulty, f = this.currentFloor;
      // Gegner-Level 1–3: Ebene f hat Lv.f bis Lv.3 (meist f, manchmal stärker). Das Level bestimmt Leben, Tempo und Schaden.
      const hpScale = (L) => d.enemyHealthMultiplier * (1 + (L - 1) * CH.Balance.FLOOR_HP_SCALING);
      const spdScale = (L) => d.enemySpeedMultiplier * (1 + (L - 1) * 0.06);
      const mk = (x, y, t, roomId, hpMul) => {
        const L = this.rollLevel(f);
        const e = new Enemy(x, y, t, roomId, hpScale(L) * hpMul * this.world.hpMult, spdScale(L));
        e.level = L;
        // Zombies stehen manchmal wieder auf, Grabritter immer einmal
        if (t.id === 'ZOMBIE') e.reviveLeft = this.variantRandom.nextDouble() < 0.3 ? 1 : 0;
        if (t.id === 'GRAVE_KNIGHT') e.reviveLeft = 1;
        return this.rollVariant(e, f);
      };
      this._mkEnemy = mk;
      for (const room of this.map.rooms) {
        const c = room.centerWorld();
        switch (room.type) {
          case 'TREASURE':
            this.props.push(new InteractiveProp(c.x, c.y, 'CHEST'));
            this.props.push(new InteractiveProp(c.x - 54, c.y, 'CHEST'));
            break;
          case 'SHRINE':
            this.props.push(new InteractiveProp(c.x - 42, c.y, 'HEALING_SHRINE'));
            this.props.push(new InteractiveProp(c.x + 42, c.y, 'RELIC_ALTAR'));
            break;
          case 'COMBAT': {
            // Manche Räume haben einen Hinterhalt: nach dem Sieg kommt eine zweite Gruppe
            room.ambush = this.variantRandom.nextDouble() < 0.3 + 0.05 * f;
            const count = this.random.nextInt(3 + f, 5 + f) + d.extraEnemiesPerRoom;
            for (let i = 0; i < count; i++) {
              const p = this.findFreeSpot(room, 18);
              if (!p) continue;
              const t = this.worldId === 1 ? this.applyNewTypes(this.applyVariantType(this.pickEnemyForFloor(f), f), f)
                : CH.worldPickEnemy(this.worldId, f, this.random.nextDouble());
              this.enemies.push(mk(p.x, p.y, t, room.id, 1));
              // Fledermäuse kommen im Schwarm zu dritt, Bienen zu zweit, Ratten zu viert
              const swarm = t === EnemyType.BAT ? 2 : (CH.worldSwarm && CH.worldSwarm[t.id]) || 0;
              if (swarm > 0) {
                for (const [ox, oy] of [[22, 8], [-20, 12], [4, -20]].slice(0, swarm)) {
                  if (!this.map.collidesCircleWithWalls(p.x + ox, p.y + oy, 12)) this.enemies.push(mk(p.x + ox, p.y + oy, t, room.id, 1));
                }
              }
            }
            if (this.random.chance(0.45)) {
              const cp = this.findFreeSpot(room, 18);
              if (cp) this.props.push(new InteractiveProp(cp.x, cp.y, 'CHEST'));
            }
            break;
          }
          case 'BOSS':
            this.props.push(new InteractiveProp(c.x, c.y - 46, 'EXIT_PORTAL'));
            if (f < Config.MAX_FLOORS) {
              const count = 3 + f + d.extraEnemiesPerRoom;
              for (let i = 0; i < count; i++) {
                const p = this.findFreeSpot(room, 18);
                if (p) {
                  const gd = CH.worldGuards[this.worldId];
                  const t = EnemyType[i === 0 ? gd[0] : (i % 2 === 0 ? gd[1] : gd[2])];
                  this.enemies.push(mk(p.x, p.y, t, room.id, 1.15));
                }
              }
            } else {
              const boss = new Enemy(c.x, c.y + 30, EnemyType[this.world.boss], room.id, d.enemyHealthMultiplier * this.world.hpMult, d.enemySpeedMultiplier);
              boss.level = f;
              this.enemies.push(boss);
            }
            break;
          default: break;
        }
      }
    }

    /**
     * Händler: Holztür an der oberen Wand des Startraums. Dahinter liegt der Laden (keine Gegner).
     * Angebot pro Ebene mit eigenem Zufallsstrom, damit Dungeon & Beute gleich bleiben.
     */
    placeShopDoor() {
      const map = this.map, TSZ = Config.TILE_SIZE, T = CH.Tile;
      // Eigener Zufall pro Ebene: Position der Tür und Angebote, Dungeon & Beute bleiben gleich
      const rng = new CH.SeededRandom(CH.Long.xor(this.seed, CH.Long.mul(this.currentFloor + 211, 0x9E3779B97F4A7C15n)));
      this.shopRng = rng;
      // Alle möglichen Stellen: oberste Bodenreihe eines Raums (nicht Boss-Raum), Wand darüber und links/rechts davon
      const spots = [];
      for (const room of map.rooms) {
        if (room.type === 'BOSS') continue;
        const ty = room.tileY;
        for (let tx = room.tileX + 1; tx < room.tileX + room.width - 1; tx++) {
          if (map.getTile(tx, ty) === T.FLOOR && map.getTile(tx, ty - 1) === T.WALL
            && map.getTile(tx - 1, ty - 1) === T.WALL && map.getTile(tx + 1, ty - 1) === T.WALL
            && !map.hasTorchAt(tx, ty, 1)
            && !this.props.some(p => Math.hypot(p.x - (tx + 0.5) * TSZ, p.y - (ty + 0.5) * TSZ) < TSZ * 1.5)) spots.push([tx, ty]);
        }
      }
      let tx, ty;
      if (spots.length) [tx, ty] = spots[rng.nextInt(spots.length)];
      else { const room = map.startRoom; tx = room.centerTileX(); ty = room.tileY; }
      this.props.push(new InteractiveProp((tx + 0.5) * TSZ, (ty + 0.5) * TSZ, 'SHOP_DOOR'));
      this.shop = { offers: this.rollShopOffers(), potionBuys: 0, rerolls: 0 };
    }

    rollShopOffers() {
      return CH.UpgradePool.rollChoices(this.shopRng, 4, this.player).map(u => ({ upgrade: u, price: this.shopPrice(u), sold: false }));
    }

    shopPrice(u) {
      const base = { COMMON: 60, RARE: 100, EPIC: 160, LEGENDARY: 240 }[u.rarity.id] || 100;
      const m = this.waveMode ? 1 + 0.15 * Math.max(0, this.wave - 1) : 1 + 0.25 * (this.currentFloor - 1);
      return Math.round(base * m / 5) * 5;
    }
    potionPrice() { return 40 + 20 * this.shop.potionBuys; }
    rerollPrice() { return 25; } // Neu würfeln kostet immer 25 Gold

    /** Kauf im Laden. kind: 'offer' (index), 'potion', 'reroll'. Gibt 'ok' oder 'nogold' / 'sold' / 'full' zurück. */
    shopBuy(kind, index) {
      const p = this.player, sh = this.shop;
      if (kind === 'offer') {
        const o = sh.offers[index];
        if (!o || o.sold) return 'sold';
        if (CH.UpgradePool.isMaxed(o.upgrade, p)) return 'max';
        if (p.gold < o.price) return 'nogold';
        p.gold -= o.price; o.sold = true;
        this.applyChosenUpgrade(o.upgrade);
        this.stats.shopBuys = (this.stats.shopBuys || 0) + 1;
        return 'ok';
      }
      if (kind === 'potion') {
        if (p.hp >= p.maxHp) return 'full';
        const c = this.potionPrice();
        if (p.gold < c) return 'nogold';
        p.gold -= c; sh.potionBuys++;
        p.heal(p.maxHp * 0.4);
        return 'ok';
      }
      if (kind === 'reroll') {
        const c = this.rerollPrice();
        if (p.gold < c) return 'nogold';
        p.gold -= c; sh.rerolls++;
        sh.offers = this.rollShopOffers();
        return 'ok';
      }
      return 'sold';
    }

    pickEnemyForFloor(f) {
      const r = this.random.nextDouble();
      const T = EnemyType;
      if (f === 1) {
        if (r < 0.42) return T.SLIME; if (r < 0.72) return T.SKELETON_ARCHER; if (r < 0.90) return T.ELDER_SLIME; return T.BERSERKER;
      } else if (f === 2) {
        if (r < 0.22) return T.SLIME; if (r < 0.44) return T.ELDER_SLIME; if (r < 0.68) return T.SKELETON_ARCHER; if (r < 0.88) return T.BERSERKER; return T.NECROMANCER;
      }
      if (r < 0.22) return T.ELDER_SLIME; if (r < 0.48) return T.SKELETON_ARCHER; if (r < 0.76) return T.BERSERKER; return T.NECROMANCER;
    }

    /** Tauscht einen Teil der Gegner gegen die neuen Typen (Zünderkäfer, Zeitphantom). */
    applyVariantType(t, f) {
      const v = this.variantRandom.nextDouble();
      const T = EnemyType;
      if (t === T.SLIME && v < 0.30) return T.BOMBER;
      if (t === T.ELDER_SLIME && f >= 2 && v < 0.15) return T.BOMBER;
      if (t === T.SKELETON_ARCHER && f >= 2 && v < 0.30) return T.WRAITH;
      if (t === T.BERSERKER && f >= 3 && v < 0.15) return T.WRAITH;
      return t;
    }

    /** Neue Gegner (2.0.0): ersetzen einen Teil der bisherigen Typen – mit eigenem Zufall, Haupt-Zufall bleibt gleich. */
    applyNewTypes(t, f) {
      const v = this.variantRandom.nextDouble();
      const T = EnemyType;
      if (t === T.SLIME) { if (v < 0.22) return T.SPIDER; if (v < 0.30) return T.BAT; if (v < 0.46) return T.MUSHROOM; }
      if (t === T.ELDER_SLIME) { if (v < 0.30) return T.MUSHROOM; if (f >= 2 && v < 0.55) return T.GOLEM; }
      if (t === T.SKELETON_ARCHER) { if (v < 0.18) return T.SPIDER; if (f >= 2 && v < 0.42) return T.FROST_MAGE; }
      if (t === T.BERSERKER) { if (v < 0.10) return T.BAT; if (f >= 2 && v < 0.48) return T.SHIELD_KNIGHT; if (f >= 3 && v < 0.62) return T.GOLEM; }
      if (t === T.NECROMANCER && v < 0.35) return T.FROST_MAGE;
      return t;
    }

    /** Level (1–3) für einen Gegner auf Ebene f: 60 % Lv.f, 30 % Lv.f+1, 10 % Lv.f+2 – höchstens Lv.3. */
    rollLevel(f) {
      const v = this.variantRandom.nextDouble();
      return Math.min(3, f + (v < 0.6 ? 0 : v < 0.9 ? 1 : 2));
    }

    /** Macht einen Teil der Gegner zu Elite-Champions (häufiger auf tieferen Ebenen). */
    rollVariant(e, f) {
      // mehr Eliten (mit Eigenschaften) – im Wellen-Modus steigt die Chance mit jeder Welle
      const ch = this.waveMode ? Math.min(0.45, 0.06 + 0.025 * this.wave) : 0.08 + 0.05 * f;
      if (this.variantRandom.nextDouble() < ch) e.makeElite();
      return e;
    }

    /** Hinterhalt: Ist der Raum geleert und der Spieler drin, kommt nach kurzer Warnung eine zweite Gruppe. */
    updateAmbush(dt) {
      const p = this.player, room = this.map.getRoomAt(p.x, p.y);
      if (this.ambushTimer > 0) {
        this.ambushTimer -= dt;
        if (this.ambushTimer <= 0) this.spawnAmbush(this.ambushRoom);
        return;
      }
      if (!room || !room.ambush || room.type !== 'COMBAT') return;
      if (this.enemies.some(e => e.active && e.homeRoomId === room.id)) return;
      room.ambush = false;
      this.ambushRoom = room; this.ambushTimer = 1.6;
      this.addFloatingText(new FloatingText(p.x, p.y - 50, CH.I18n.isDe() ? 'HINTERHALT!' : 'AMBUSH!', rgb(255, 110, 90), 20, 1.4));
      this.camera.addShake(0.2);
    }
    spawnAmbush(room) {
      const f = this.currentFloor, p = this.player;
      const count = 2 + f + this.difficulty.extraEnemiesPerRoom;
      for (let i = 0; i < count; i++) {
        let pos = null, best = null, bd = -1;
        for (let k = 0; k < 24 && !pos; k++) {
          const c = this.findFreeSpot(room, 18), dd = Math.hypot(c.x - p.x, c.y - p.y);
          if (dd > 170) pos = c; else if (dd > bd) { bd = dd; best = c; }
        }
        if (!pos && bd > 70) pos = best;
        if (!pos) continue;
        const t = this.worldId === 1 ? this.applyNewTypes(this.applyVariantType(this.pickEnemyForFloor(f), f), f)
          : CH.worldPickEnemy(this.worldId, f, this.random.nextDouble());
        const e = this._mkEnemy(pos.x, pos.y, t, room.id, 1);
        e.alerted = true; e.spawnFade = 0.5;
        this.enemies.push(e);
        this.particles.spawnBurst(pos.x, pos.y, 12, 40, 150, 4, 0.45, rgb(255, 110, 90), true);
        this.particles.spawnShockwave(pos.x, pos.y, 50, 0.35, rgb(255, 110, 90));
      }
      // kleine Belohnung: eine Truhe in der Raummitte
      const c = room.centerWorld();
      if (!this.map.collidesCircleWithWalls(c.x, c.y, 18)) this.props.push(new InteractiveProp(c.x, c.y, 'CHEST'));
    }

    findFreeSpot(room, radius) {
      for (let i = 0; i < 25; i++) {
        const tx = this.random.nextInt(room.tileX + 1, room.tileX + room.width - 2);
        const ty = this.random.nextInt(room.tileY + 1, room.tileY + room.height - 2);
        if (this.map.getTile(tx, ty) === CH.Tile.FLOOR && !this.map.hasTorchAt(tx, ty, 1)) {
          const pos = this.map.tileCenterWorld(tx, ty);
          if (!this.map.collidesCircleWithWalls(pos.x, pos.y, radius)) return pos;
        }
      }
      return room.centerWorld();
    }

    update(dt, moveX, moveY, mouseX, mouseY, attacking, dashPressed, qPressed, ePressed, interactPressed) {
      if (this.runFinished) return;
      const player = this.player, map = this.map;
      this.runDurationSeconds += dt;
      this.trapTimer = (this.trapTimer + dt) % 2.8;

      const aimWorld = this.camera.screenToWorld(mouseX, mouseY);
      this.aimWorld = aimWorld;
      const aimAngle = Math.atan2(aimWorld.y - player.y, aimWorld.x - player.x);
      if (dashPressed) player.tryDash(moveX, moveY, this);
      if (attacking) player.tryPrimaryAttack(this);
      if (qPressed) player.trySkillQ(this);
      if (ePressed) player.trySkillE(aimWorld, this);

      player.update(dt, moveX, moveY, aimAngle, this);
      this.camera.update(player.x, player.y, mouseX, mouseY, dt);
      this.map.updateFogOfWar(player.x, player.y, Config.VISION_RADIUS_TILES);

      if (this.trapTimer >= 2.1 && !player.isInvulnerable()) {
        if (map.getTile(map.worldToTile(player.x), map.worldToTile(player.y)) === CH.Tile.SPIKE_TRAP) this.damagePlayer(CH.Balance.SPIKE_DAMAGE, 0, 0);
      }

      for (const prop of this.props) prop.pulseTime += dt;
      if (interactPressed) this.tryInteract();

      for (const e of this.enemies) {
        e.update(dt, this);
        if (e.active && e.contactCooldown <= 0) {
          const dist = player.pos().distanceTo(e.pos());
          if (dist < player.radius + e.radius) {
            const push = player.pos().sub(e.pos()).normalize().scale(220);
            const hpBefore = player.hp + player.shield;
            this.damagePlayer(e.contactDamage, push.x, push.y, e.level);
            e.contactCooldown = 0.65;
            if (player.hp + player.shield < hpBefore) {
              // Dornenhaut (Grasland-Fähigkeit)
              const th = player.getUpgradeCount('THORNS');
              if (th > 0) this.damageEnemy(e, player.getEffectiveDamage() * 0.6 * th, false, 0, 0, rgb(150, 230, 100));
              if (e.type.id === 'ZOMBIE') player.applyStatus('SLOW', 1.5, 0.45);
              if (e.type.id === 'GHOUL') { e.hp = Math.min(e.maxHp, e.hp + 8); this.addFloatingText(new FloatingText(e.x, e.y - 18, '+8', rgb(255, 90, 120), 11, 0.6)); }
            }
            // Fledermaus-Biss heilt die Fledermaus
            if (e.type === EnemyType.BAT && player.hp + player.shield < hpBefore) {
              e.hp = Math.min(e.maxHp, e.hp + 6);
              this.addFloatingText(new FloatingText(e.x, e.y - 18, '+6', rgb(255, 90, 120), 11, 0.6));
            }
          }
        }
      }

      for (const p of this.projectiles) {
        p.update(dt, this);
        if (!p.active) continue;
        if (p.fromPlayer) {
          for (const e of this.enemies) {
            if (!e.active || p.hitEnemies.has(e)) continue;
            if (Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.radius) {
              p.hitEnemies.add(e);
              let fd = player.applyExecutioner(p.damage, e);
              // Jägerin-Spezial: Fernschüsse machen mehr Schaden
              if (p.farBonus && Math.hypot(e.x - player.x, e.y - player.y) > 260) fd *= 1.4;
              const k = new Vec(p.vx, p.vy).normalize().scale(p.knock || 140);
              this.damageEnemy(e, fd, p.crit, k.x, k.y);
              if (p.chill && e.active) player.addChill(e, p.chill, this);
              if (p.applyStatus) {
                if (p.statusStack) e.applyStackingStatus(p.applyStatus, p.statusDuration, p.statusMagnitude, p.statusStack);
                else e.applyStatus(p.applyStatus, p.statusDuration, p.statusMagnitude);
              }
              if (p.splash) player.triggerExplosion(e.x, e.y, fd * 0.3, this, 56);
              // Enthält auch die Explosion bei kritischen Treffern (Arkane Detonation)
              player.applyWeaponOnHitEffects(e, fd, p.crit, this);
              if (p.pierceLeft > 0) p.pierceLeft--;
              else { p.active = false; break; }
            }
          }
        } else {
          // Gegnerische Geschosse treffen auch Diener
          if (player.minions.length) {
            for (const m of player.minions) {
              if (m.rise > 0 || Math.hypot(p.x - m.x, p.y - m.y) > p.radius + 10 * (m.scale || 1)) continue;
              p.active = false;
              player.hurtMinion(m, p.damage, this);
              break;
            }
            if (!p.active) continue;
          }
          const vanguardDash = player.isDashing() && player.heroClass.id === 'VANGUARD';
          const rSum = p.radius + player.radius + (vanguardDash ? 12 : 0);
          if (Math.hypot(p.x - player.x, p.y - player.y) <= rSum) {
            if (vanguardDash) {
              p.active = false;
              this.particles.spawnBurst(p.x, p.y, 8, 40, 140, 3.5, 0.25, rgb(120, 210, 255), true);
              this.addFloatingText(new FloatingText(player.x, player.y - 24, 'BLOCK!', rgb(130, 220, 255), 13, 0.6));
            } else if (!player.isInvulnerable()) {
              p.active = false;
              const k = new Vec(p.vx, p.vy).normalize().scale(160);
              const hb = player.hp + player.shield;
              this.damagePlayer(p.damage, k.x, k.y, p.level);
              // Blutkugeln (Graf Varos) heilen ihren Werfer
              if (p.lifesteal && p.owner && p.owner.active && player.hp + player.shield < hb) { p.owner.hp = Math.min(p.owner.maxHp, p.owner.hp + p.lifesteal * 3); this.addFloatingText(new FloatingText(p.owner.x, p.owner.y - p.owner.radius - 10, '+' + p.lifesteal * 3, rgb(255, 80, 110), 12, 0.6)); }
              if (p.applyStatus) player.applyStatus(p.applyStatus, p.statusDuration, p.statusMagnitude);
            }
          }
        }
      }

      for (const hz of this.hazardZones) {
        hz.remainingDelay -= dt;
        if (hz.remainingDelay <= 0 && !hz.detonated) {
          hz.detonated = true;
          this.particles.spawnShockwave(hz.x, hz.y, hz.radius, 0.28, hz.color);
          this.particles.spawnBurst(hz.x, hz.y, 18, 60, 220, 5, 0.4, hz.color, true);
          this.camera.addShake(0.24);
          this.eventBus.publish('Explosion', { hostile: hz.hurtsPlayer });
          if (hz.kind !== 'spores') this.addDecal(hz.x, hz.y, hz.radius * (hz.kind === 'arrows' ? 0.35 : 0.75), hz.color, 'scorch');
          if (hz.linger) this.spawnLingerZone(hz.linger);
          if (hz.hurtsPlayer) {
            if (hz.damage > 0 && !player.isInvulnerable() && Math.hypot(player.x - hz.x, player.y - hz.y) <= hz.radius + player.radius * 0.7) {
              this.damagePlayer(hz.damage, 0, 0, hz.level);
              if (hz.playerStatus) player.applyStatus(hz.playerStatus, hz.playerStatusDuration, hz.playerStatusMagnitude);
            }
          } else {
            for (const e of this.enemies.slice()) {
              if (!e.active || Math.hypot(e.x - hz.x, e.y - hz.y) > hz.radius + e.radius) continue;
              this.damageEnemy(e, hz.damage, !!hz.crit, 0, 0);
              if (!e.active) continue;
              if (hz.applyStatus) {
                if (hz.statusStack) e.applyStackingStatus(hz.applyStatus, hz.statusDuration, hz.statusMagnitude, hz.statusStack);
                else e.applyStatus(hz.applyStatus, hz.statusDuration, hz.statusMagnitude);
              }
              if (hz.weapon) player.applyWeaponOnHitEffects(e, hz.damage, !!hz.crit, this);
            }
          }
        }
      }

      // Bleibende Zonen (Säure, Schneesturm, Sporen)
      for (const z of this.lingerZones) {
        z.life -= dt; z.tick -= dt;
        if (z.tick > 0) continue;
        z.tick += z.interval;
        if (z.hurtsPlayer) {
          if (Math.hypot(player.x - z.x, player.y - z.y) <= z.radius + player.radius * 0.5 && !player.isInvulnerable()) {
            if (z.status) player.applyStatus(z.status, z.statusDuration, z.statusMagnitude);
            if (z.damage > 0) this.damagePlayerDot(z.damage, 'POISON', z.level);
          }
        } else {
          for (const e of this.enemies.slice()) {
            if (!e.active || Math.hypot(e.x - z.x, e.y - z.y) > z.radius + e.radius) continue;
            this.damageEnemy(e, z.damage, false, 0, 0, z.kind === 'blizzard' ? rgb(180, 230, 255) : rgb(180, 255, 90));
            if (!e.active) continue;
            if (z.status) e.applyStatus(z.status, z.statusDuration, z.statusMagnitude);
            if (z.chill) player.addChill(e, z.chill, this);
          }
        }
      }
      this.lingerZones = this.lingerZones.filter(z => z.life > 0);

      for (const pk of this.pickups) {
        if (!pk.active) continue;
        pk.animTime += dt;
        const damp = Math.exp(-6 * dt);
        pk.vx *= damp; pk.vy *= damp;
        const dist = Math.hypot(player.x - pk.x, player.y - pk.y);
        if (dist < Config.PICKUP_MAGNET_RADIUS) {
          const pull = 360 * (1 - dist / Config.PICKUP_MAGNET_RADIUS) + 140;
          const dir = new Vec(player.x - pk.x, player.y - pk.y).normalize();
          pk.vx = dir.x * pull; pk.vy = dir.y * pull;
        }
        const np = map.moveWithCollision(pk.x, pk.y, pk.vx * dt, pk.vy * dt, 6);
        pk.x = np.x; pk.y = np.y;
        if (dist <= player.radius + 12) this.collectPickup(pk);
      }

      if (this.pendingEnemies.length) { this.enemies.push(...this.pendingEnemies); this.pendingEnemies.length = 0; }
      if (this.pendingProjectiles.length) { this.projectiles.push(...this.pendingProjectiles); this.pendingProjectiles.length = 0; }
      if (this.pendingHazardZones.length) { this.hazardZones.push(...this.pendingHazardZones); this.pendingHazardZones.length = 0; }

      this.enemies = this.enemies.filter(e => e.active);
      this.projectiles = this.projectiles.filter(p => p.active);
      this.hazardZones = this.hazardZones.filter(h => !h.detonated);
      this.pickups = this.pickups.filter(p => p.active);
      this.floatingTexts = this.floatingTexts.filter(ft => ft.update(dt));
      this.particles.update(dt);

      if (this.waveMode) this.updateWaves(dt); else { this.checkPortal(); this.updateAmbush(dt); }

      if (this.toasts.length) {
        this.toasts[0].timer -= dt;
        if (this.toasts[0].timer <= 0) this.toasts.shift();
      }
    }

    checkPortal() {
      const boss = this.map.bossRoom;
      if (boss && !this.portalUnlocked) {
        const alive = this.enemies.some(e => e.active && e.homeRoomId === boss.id);
        if (!alive) {
          this.portalUnlocked = true;
          boss.cleared = true;
          const c = boss.centerWorld();
          this.particles.spawnShockwave(c.x, c.y - 46, 120, 0.5, rgb(85, 240, 255));
          this.addFloatingText(new FloatingText(this.player.x, this.player.y - 36, 'PORTAL OPEN!', rgb(85, 240, 255), 16, 1.4));
        }
      }
    }

    collectPickup(pk) {
      pk.active = false;
      const p = this.player;
      switch (pk.kind) {
        case 'XP_GEM':
          if (p.addXp(pk.value)) {
            this.stats.levelUps++;
            this.particles.spawnShockwave(p.x, p.y, 130, 0.45, rgb(255, 225, 95));
            this.addFloatingText(new FloatingText(p.x, p.y - 30, 'LEVEL UP!', rgb(255, 230, 100), 18, 1.2));
            this.addFloatingText(new FloatingText(p.x, p.y - 50, '+8 Gold (Lobby)', rgb(255, 205, 70), 13, 1.3));
            this.eventBus.publish('LevelUp', { level: p.level });
            if (p.level >= 5) this.unlockAchievement('LEVEL_5');
          }
          break;
        case 'GOLD_COIN': {
          // Schatzkammer (Schloss-Fähigkeit): +40 % Gold pro Stufe
          const gv = Math.round(pk.value * (1 + 0.4 * p.getUpgradeCount('GOLD_HOARD')));
          this.stats.goldCollected += gv;
          p.gold += gv;
          p.score += gv * 2;
          this.addFloatingText(new FloatingText(pk.x, pk.y - 10, '+' + gv + 'g', rgb(255, 215, 65), 13, 0.7));
          break;
        }
          break;
        case 'HEALTH_POTION':
          this.stats.potions++;
          {
            // Alchemist-Spezial: Tränke heilen 50 % mehr
            const hv = p.heroClass.id === 'ALCHEMIST' ? Math.round(pk.value * 1.5) : pk.value;
            p.heal(hv);
            this.addFloatingText(new FloatingText(p.x, p.y - 22, '+' + hv + ' HP', rgb(95, 240, 130), 14, 0.8));
          }
          break;
        case 'SHIELD_ORB':
          this.stats.shieldOrbs++;
          p.shield = Math.min(p.maxShield + 20, p.shield + pk.value);
          this.addFloatingText(new FloatingText(p.x, p.y - 22, '+' + pk.value + ' SHD', rgb(100, 210, 255), 14, 0.8));
          break;
      }
      this.eventBus.publish('PickupCollected', { kind: pk.kind });
    }

    tryInteract() {
      const n = this.getNearestInteractableProp();
      if (!n) return;
      const p = this.player;
      switch (n.type) {
        case 'CHEST':
          if (!n.used) {
            n.used = true;
            this.chestsOpened++;
            this.particles.spawnBurst(n.x, n.y, 18, 50, 180, 4.5, 0.4, rgb(255, 215, 80), true);
            for (let i = 0; i < 5; i++) {
              const a = this.random.nextDouble(0, Math.PI * 2);
              this.pickups.push(new Pickup(n.x, n.y, 'GOLD_COIN', 8, Math.cos(a) * 110, Math.sin(a) * 110));
            }
            this.pickups.push(new Pickup(n.x, n.y, 'XP_GEM', 28, 0, -90));
            if (this.random.chance(0.55)) this.pickups.push(new Pickup(n.x, n.y, 'HEALTH_POTION', 25, 75, 45));
            this.eventBus.publish('ChestOpened', {});
            if (this.chestsOpened >= 3) this.unlockAchievement('TREASURE_HUNTER');
          }
          break;
        case 'HEALING_SHRINE':
          if (!n.used && p.gold < 25) this.showNotEnoughGold(n, 25);
          else if (!n.used) {
            n.used = true; p.gold -= 25; p.heal(45); this.stats.shrinesUsed++;
            this.particles.spawnShockwave(n.x, n.y, 90, 0.4, rgb(90, 255, 150));
            this.addFloatingText(new FloatingText(p.x, p.y - 26, '+45 HP', rgb(90, 255, 150), 16, 1.0));
            this.eventBus.publish('UiClick', {});
          }
          break;
        case 'RELIC_ALTAR':
          if (!n.used && p.gold < 40) this.showNotEnoughGold(n, 40);
          else if (!n.used) {
            n.used = true; p.gold -= 40; this.pendingAltarUpgrade = true; this.stats.altarsUsed++;
            this.eventBus.publish('UiClick', {});
          }
          break;
        case 'SHOP_DOOR':
          this.pendingShop = true;
          this.eventBus.publish('UiClick', {});
          break;
        case 'EXIT_PORTAL':
          if (this.portalUnlocked) {
            this.stats.portalsUsed++;
            if (this.currentFloor < Config.MAX_FLOORS) this.loadFloor(this.currentFloor + 1);
            else this.endRun(true);
          } else {
            this.addFloatingText(new FloatingText(n.x, n.y - 26, CH.I18n.t('hud.portal_locked'), rgb(255, 110, 95), 14, 1.2));
          }
          break;
      }
    }

    showNotEnoughGold(prop, cost) {
      this.addFloatingText(new FloatingText(prop.x, prop.y - 26, CH.I18n.fmt('hud.not_enough_gold', cost, this.player.gold), rgb(255, 110, 95), 14, 1.2));
    }

    getNearestInteractableProp() {
      let best = null, bestD = Config.INTERACT_RADIUS;
      for (const pr of this.props) {
        if (pr.used && pr.type !== 'EXIT_PORTAL' && pr.type !== 'SHOP_DOOR') continue;
        const d = Math.hypot(this.player.x - pr.x, this.player.y - pr.y);
        if (d <= bestD) { bestD = d; best = pr; }
      }
      return best;
    }

    endRun(isVictory) {
      if (this.runFinished) return;
      this.runFinished = true;
      this.victory = isVictory;
      const p = this.player;
      if (isVictory) {
        // Bonus wird unten zusammen mit dem Rest einmal mit dem Schwierigkeitsfaktor multipliziert
        p.score += 600;
        if (this.difficulty !== CH.Difficulty.NORMAL) this.unlockAchievement('SURVIVOR_HARD');
        if (this.runDurationSeconds < 360) this.unlockAchievement('SPEEDRUNNER');
      }
      const finalScore = Math.round(p.score * this.difficulty.scoreMultiplier);
      p.score = finalScore;
      this.commitStats(isVictory ? 'WIN' : 'DEATH');
      this.saveManager.recordRun(finalScore, p.heroClass.id, this.difficulty.name, this.currentFloor, this.totalKills,
        this.runDurationSeconds, isVictory, this.seed);
      this.eventBus.publish('RunEnded', { victory: isVictory, score: finalScore });
    }

    damageEnemy(e, amount, crit, kx, ky, textColor) {
      if (!e.active || amount <= 0) return;
      if (e.reviving > 0) return;
      // Wasserspeier aus Stein: unverwundbar
      if (e.stone) {
        if ((e.missTextCd || 0) <= this.runDurationSeconds) { e.missTextCd = this.runDurationSeconds + 0.6; this.addFloatingText(new FloatingText(e.x, e.y - e.radius - 12, CH.I18n.isDe() ? 'STEIN' : 'STONE', rgb(190, 190, 200), 11, 0.5)); }
        return;
      }
      e.lastHitAt = this.runDurationSeconds;
      // Elite-Eigenschaften
      if (e.affix === 'ARMORED') amount *= 0.65;
      if (e.affix === 'REGEN') e.regenWait = 3;
      // Silberklinge (Schloss-Fähigkeit): mehr Schaden gegen Elite und Bosse
      const sb = this.player.getUpgradeCount('SILVER_BLADE');
      if (sb > 0 && (e.elite || e.type.isBoss)) amount *= 1 + 0.25 * sb;
      // Irrlicht im Geistermodus: Treffer gehen durch
      if (e.phased) {
        if ((e.missTextCd || 0) <= this.runDurationSeconds) { e.missTextCd = this.runDurationSeconds + 0.6; this.addFloatingText(new FloatingText(e.x, e.y - e.radius - 12, CH.I18n.isDe() ? 'DANEBEN' : 'MISS', rgb(170, 255, 230), 11, 0.5)); }
        return;
      }
      const id = e.type.id;
      // Eismagierin-Spezial: eingefrorene Gegner nehmen 50 % mehr Schaden
      if (e.hasStatus('FREEZE') && this.player.heroClass.id === 'CRYOMANCER') amount *= 1.5;
      // Steingolem: Steinhaut halbiert den Schaden, bis er unter 50 % HP ist
      if (id === 'GOLEM' && e.hp > e.maxHp * 0.5) {
        amount *= 0.5;
        if (e.hp - amount <= e.maxHp * 0.5) {
          this.particles.spawnDebris(e.x, e.y, 16, rgb(150, 140, 128));
          this.addFloatingText(new FloatingText(e.x, e.y - e.radius - 16, CH.I18n.isDe() ? 'STEINHAUT BRICHT!' : 'STONESKIN BREAKS!', rgb(255, 200, 120), 13, 0.9));
        }
      }
      // Schildritter: Treffer von vorne werden zu 80 % geblockt (Flächenschaden und Gift kommen durch)
      if (id === 'SHIELD_KNIGHT' && (kx || ky) && !e.hasStatus('STUN') && !e.hasStatus('FREEZE')) {
        const len = Math.hypot(kx, ky);
        const front = Math.cos(e.facingAngle) * (-kx / len) + Math.sin(e.facingAngle) * (-ky / len);
        if (front > 0.42) {
          amount *= 0.2; kx *= 0.2; ky *= 0.2;
          if ((e.blockTextCd || 0) <= this.runDurationSeconds) {
            e.blockTextCd = this.runDurationSeconds + 0.5;
            this.addFloatingText(new FloatingText(e.x, e.y - e.radius - 16, 'BLOCK', rgb(190, 200, 220), 12, 0.5));
          }
          this.particles.spawnBurst(e.x + Math.cos(e.facingAngle) * e.radius, e.y + Math.sin(e.facingAngle) * e.radius, 5, 40, 130, 3, 0.2, rgb(255, 240, 190), true);
          e.blockFlash = 0.12;
        }
      }
      // Eisschild (vom Frostmagier) fängt Schaden ab
      if (e.iceShield > 0) {
        const abs = Math.min(e.iceShield, amount);
        e.iceShield -= abs; amount -= abs;
        if (e.iceShield <= 0) { e.iceShield = 0; this.particles.spawnBurst(e.x, e.y, 12, 40, 160, 4, 0.35, rgb(190, 235, 255), true); }
        if (amount <= 0) { e.hitFlashTimer = 0.06; e.alerted = true; return; }
      }
      e.hp -= amount;
      e.hitFlashTimer = 0.09;
      e.alerted = true;
      e.applyKnockback(kx, ky);
      this.totalDamageDealt += amount;
      const col = textColor || (crit ? rgb(255, 220, 75) : CH.Color.WHITE);
      const size = crit ? 16 : (textColor ? 12 : 13);
      const label = (crit ? '!' : '') + Math.max(1, Math.round(amount));
      this.floatingTexts.push(new FloatingText(e.x, e.y - e.radius - 4, label, col, size, 0.65));
      this.particles.spawnBurst(e.x, e.y, crit ? 9 : 4, 40, 150, 3.6, 0.25, e.type.color, crit);
      if (crit) this.camera.addShake(0.14);
      if (e.hp <= 0) this.killEnemy(e);
    }

    killEnemy(e) {
      const p = this.player;
      // Steht wieder auf (Zombie/Grabritter)
      if (e.reviveLeft > 0) {
        e.reviveLeft--;
        e.hp = e.maxHp * 0.5; e.reviving = 1.6; e.statusEffects.clear();
        this.addFloatingText(new FloatingText(e.x, e.y - e.radius - 16, CH.I18n.isDe() ? 'STEHT WIEDER AUF!' : 'RISES AGAIN!', rgb(160, 255, 170), 13, 1.0));
        this.particles.spawnBurst(e.x, e.y, 14, 30, 120, 4, 0.5, rgb(140, 255, 170), true);
        return;
      }
      // Elite „Explosiv“: explodiert nach kurzer Warnung
      if (e.affix === 'EXPLOSIVE') {
        const hz = new CH.HazardZone(e.x, e.y, 80, 0.9, 22, true, rgb(255, 150, 60));
        hz.kind = 'bomb'; hz.level = e.level;
        this.spawnHazardZone(hz);
      }
      if (e.type.id === 'MAGMA_GOLEM') {
        const hz = new CH.HazardZone(e.x, e.y, 88, 0.8, 26, true, rgb(255, 110, 40));
        hz.kind = 'bomb'; hz.level = e.level;
        this.spawnHazardZone(hz);
      }
      e.active = false;
      this.totalKills++;
      this.stats.killsByType[e.type.id] = (this.stats.killsByType[e.type.id] || 0) + 1;
      if (e.type.isBoss) this.stats.bossKills++;
      p.combo++;
      p.maxCombo = Math.max(p.maxCombo, p.combo);
      p.comboTimer = Config.COMBO_DECAY_SECONDS;
      const bonus = 1 + Math.min(2, p.combo * 0.05);
      const eliteMult = e.elite ? 2 : 1;
      p.score += Math.round(e.type.scoreReward * bonus * eliteMult);
      const vamp = p.getUpgradeCount('VAMPIRIC');
      if (vamp > 0) p.heal(4 * vamp);

      this.addDecal(e.x, e.y, e.radius * 1.5, e.type.color, e.type.id === 'SKELETON_ARCHER' ? 'bones' : 'splat');
      this.particles.spawnBurst(e.x, e.y, e.type.isBoss ? 48 : 16, 60, 240, 5.5, 0.45, e.type.color, true);
      this.particles.spawnShockwave(e.x, e.y, e.radius * (e.type.isBoss ? 6 : 2.6), e.type.isBoss ? 0.6 : 0.26, e.type.color);
      if (e.elite) this.particles.spawnBurst(e.x, e.y, 14, 50, 200, 4.5, 0.55, rgb(255, 215, 90), true);
      this.camera.addShake(e.type.isBoss ? 0.65 : (e.elite ? 0.3 : 0.16));

      const r = this.random;
      this.pickups.push(new Pickup(e.x, e.y, 'XP_GEM', e.type.xpReward * eliteMult, r.nextDouble(-60, 60), r.nextDouble(-60, 60)));
      if (e.elite) {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + 0.4;
          this.pickups.push(new Pickup(e.x, e.y, 'GOLD_COIN', 5, Math.cos(a) * 90, Math.sin(a) * 90));
        }
      }
      if (r.chance(0.65) || e.type.isBoss) {
        const coins = e.type.isBoss ? 8 : r.nextInt(1, 3);
        for (let i = 0; i < coins; i++) this.pickups.push(new Pickup(e.x, e.y, 'GOLD_COIN', 5, r.nextDouble(-90, 90), r.nextDouble(-90, 90)));
      }
      if (r.chance(CH.Balance.POTION_DROP_CHANCE)) {
        this.pickups.push(new Pickup(e.x, e.y, r.chance(0.65) ? 'HEALTH_POTION' : 'SHIELD_ORB', 18, r.nextDouble(-50, 50), r.nextDouble(-50, 50)));
      }
      if (e.type === EnemyType.ELDER_SLIME) {
        for (let i = 0; i < 2; i++) {
          const ox = i === 0 ? -18 : 18;
          if (!this.map.collidesCircleWithWalls(e.x + ox, e.y, 13)) {
            const child = new Enemy(e.x + ox, e.y, EnemyType.SLIME, e.homeRoomId, 0.7, this.difficulty.enemySpeedMultiplier);
            child.alerted = true;
            child.level = e.level;
            this.spawnEnemy(child);
          }
        }
      }
      if (e.type === EnemyType.MUSHROOM) this.spawnSporeCloud(e.x, e.y, e.level, e.elite);
      p.onEnemyKilled(e, this);
      if (e.type.isBoss) this.unlockAchievement('BOSS_SLAYER');
      if (this.totalKills === 1) this.unlockAchievement('FIRST_BLOOD');
      if (p.combo >= 10) this.unlockAchievement('COMBO_10');
      this.eventBus.publish('EnemyKilled', { boss: e.type.isBoss });
    }

    damagePlayer(amount, kx, ky, level) {
      const p = this.player;
      if (p.isInvulnerable() || this.runFinished) return;
      p.lastHurtAt = this.runDurationSeconds;
      // Jeder Schaden am Spieler stammt von Gegnern oder Fallen: hier zentral skalieren.
      // Gegner-Level zählt, mindestens aber die aktuelle Ebene (Fallen & Co. nutzen die Ebene).
      const L = Math.max(this.currentFloor, level || 0);
      amount *= this.difficulty.enemyDamageMultiplier * (1 + (L - 1) * CH.Balance.FLOOR_DAMAGE_SCALING) * this.world.dmgMult;
      // Wellen-Modus: Gegner treffen mit jeder Welle etwas härter
      if (this.waveMode) amount *= 1 + 0.035 * Math.max(0, (this.wave || 1) - 1);
      // Klingenwächter-Spezial: Bollwerk – 20 % weniger Schaden
      if (p.heroClass.id === 'VANGUARD') amount *= 0.8;
      // Alchemist im Riesentrank: 30 % weniger Schaden
      if (p.hasStatus('GIANT')) amount *= 0.7;
      // Nekromant: ein Diener in der Nähe wirft sich dazwischen und fängt 40 % des Treffers ab
      if (p.minions && p.minions.length) {
        let best = null, bd = 130;
        for (const m of p.minions) { if (m.rise > 0) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
        if (best) {
          const share = amount * 0.25;
          amount -= share;
          this.particles.spawnShockwave(best.x, best.y, 26, 0.25, rgb(170, 255, 200));
          p.hurtMinion(best, share / (this.world.dmgMult || 1), this);
        }
      }
      // Mönch-Spezial: weicht 20 % der Treffer aus (Hundert Fäuste: 50 %)
      if (p.heroClass.id === 'MONK' && this.random.nextDouble() < (p.hasStatus('FISTS') ? 0.5 : 0.2)) {
        p.invulnTimer = 0.35;
        this.addFloatingText(new FloatingText(p.x, p.y - 24, CH.I18n.isDe() ? 'AUSGEWICHEN!' : 'DODGED!', rgb(255, 232, 150), 13, 0.6));
        this.particles.spawnAfterimage(p.x, p.y, p.radius, p.heroClass.primaryColor);
        return;
      }
      p.invulnTimer = CH.Balance.PLAYER_HIT_INVULN;
      p.hitFlashTimer = 0.16;
      p.shieldRegenDelay = 4.0;
      p.applyKnockback(kx, ky);
      this.camera.addShake(0.32);
      let rem = amount;
      if (p.shield > 0) {
        const abs = Math.min(p.shield, rem);
        p.shield -= abs; rem -= abs;
      }
      this.stats.damageTaken += amount;
      this.stats.hitsTaken++;
      if (rem > 0) p.hp = Math.max(0, p.hp - rem);
      this.floatingTexts.push(new FloatingText(p.x, p.y - 22, '-' + Math.ceil(amount), rgb(255, 85, 85), 15, 0.75));
      this.particles.spawnBurst(p.x, p.y, 10, 50, 180, 4, 0.3, rgb(255, 80, 80), true);
      this.eventBus.publish('PlayerHurt', {});
      if (p.hp <= 0 && !this.tryUndying()) this.endRun(false);
    }

    /** Welt-Fähigkeit „Untot“: einmal pro Ebene einen tödlichen Treffer überleben. */
    tryUndying() {
      const p = this.player;
      if (p.undyingUsed || p.getUpgradeCount('UNDYING') <= 0) return false;
      p.undyingUsed = true;
      p.hp = p.maxHp * 0.3; p.invulnTimer = 2;
      this.addFloatingText(new FloatingText(p.x, p.y - 30, CH.I18n.isDe() ? 'UNTOT!' : 'UNDYING!', rgb(140, 255, 200), 18, 1.2));
      this.particles.spawnShockwave(p.x, p.y, 140, 0.5, rgb(140, 255, 200));
      this.camera.addShake(0.4);
      return true;
    }

    /** Schaden über Zeit am Spieler (Gift/Brand): skaliert wie normaler Schaden, aber ohne Rückstoß und Schutzzeit. */
    damagePlayerDot(amount, type, level) {
      const p = this.player;
      if (this.runFinished || p.isDashing()) return;
      const L = Math.max(this.currentFloor, level || 0);
      amount *= this.difficulty.enemyDamageMultiplier * (1 + (L - 1) * CH.Balance.FLOOR_DAMAGE_SCALING) * this.world.dmgMult;
      if (p.hasStatus('GIANT')) amount *= 0.7;
      let rem = amount;
      if (p.shield > 0) { const abs = Math.min(p.shield, rem); p.shield -= abs; rem -= abs; }
      p.shieldRegenDelay = Math.max(p.shieldRegenDelay, 2.0);
      this.stats.damageTaken += amount;
      if (rem > 0) p.hp = Math.max(0, p.hp - rem);
      this.floatingTexts.push(new FloatingText(p.x + 10, p.y - 18, '-' + Math.max(1, Math.round(amount)), type === 'BURN' ? rgb(255, 150, 60) : type === 'DRAIN' ? rgb(140, 255, 200) : rgb(140, 235, 90), 12, 0.6));
      if (p.hp <= 0 && !this.tryUndying()) this.endRun(false);
    }

    /** Giftpilz: Sporenwolke mit kurzer Vorwarnung, bleibt einige Sekunden und vergiftet. */
    spawnSporeCloud(x, y, level, elite) {
      const hz = new CH.HazardZone(x, y, 92, 0.55, 6, true, rgb(150, 220, 80));
      hz.kind = 'spores'; hz.level = level;
      const z = new CH.LingerZone(x, y, 92, 3.0, 0, true, rgb(150, 220, 80), 'spores');
      z.status = 'POISON'; z.statusDuration = 2.5; z.statusMagnitude = elite ? 3.5 : 2.5; z.level = level;
      hz.linger = z;
      this.spawnHazardZone(hz);
    }

    unlockAchievement(id) {
      if (this.saveManager.unlockAchievement(id)) {
        const a = CH.findAchievement(id);
        if (a) this.toasts.push({ achievement: a, timer: 3.6 });
      }
    }

    getCurrentToast() { return this.toasts[0] || null; }

    getActiveBoss() {
      for (const e of this.enemies) if (e.active && e.type.isBoss && e.alerted) return e;
      return null;
    }

    applyChosenUpgrade(u) {
      if (CH.UpgradePool.isMaxed(u, this.player)) return; // Grenze erreicht (z. B. Legendär 1/1)
      this.stats.upgradesChosen++;
      this.player.applyUpgrade(u);
      this.particles.spawnShockwave(this.player.x, this.player.y, 110, 0.38, u.rarity.color);
      this.addFloatingText(new FloatingText(this.player.x, this.player.y - 28, u.name(), u.rarity.color, 15, 1.1));
    }

    // CombatWorld-Schnittstelle
    getMap() { return this.map; }
    getPlayer() { return this.player; }
    getEnemies() { return this.enemies; }
    getPathfinder() { return this.pathfinder; }
    getParticles() { return this.particles; }
    getCamera() { return this.camera; }
    getRandom() { return this.random; }
    getDifficulty() { return this.difficulty; }
    spawnProjectile(p) { this.pendingProjectiles.push(p); }
    spawnEnemy(e) { this.pendingEnemies.push(e); }
    /** Farb-/Kachel-Thema: Welt 1 = 1–3, Lava = 11–13, Tote = 21–23. */
    get themeId() { return (this.worldId - 1) * 10 + this.currentFloor; }
    spawnHazardZone(z) { this.pendingHazardZones.push(z); }
    spawnLingerZone(z) { this.lingerZones.push(z); }
    addFloatingText(t) { this.floatingTexts.push(t); }
    addDecal(x, y, r, color, kind) {
      if (!this.decals) this.decals = [];
      this.decals.push({ x, y, r, color, kind, seed: (x * 13.7 + y * 7.3) | 0, born: this.runDurationSeconds });
      if (this.decals.length > 110) this.decals.shift();
    }
    getAimWorld() { return this.aimWorld || new CH.Vec(this.player.x, this.player.y); }
    publishEvent(type, data) {
      if (type === 'DashPerformed') this.stats.dashes++;
      else if (type === 'AttackPerformed') { this.stats.attacks++; if (data && data.critical) this.stats.crits++; }
      else if (type === 'SkillCast') { if (data && data.slot === 1) this.stats.skillsQ++; else this.stats.skillsE++; }
      this.eventBus.publish(type, data);
    }

    /** Überträgt diesen Run einmalig in die Gesamtstatistik (Sieg, Niederlage oder Abbruch). */
    commitStats(outcome) {
      if (this.statsCommitted) return;
      this.statsCommitted = true;
      this.saveManager.addRunStats(this, outcome);
    }
  }
  CH.GameSession = GameSession;
})();
