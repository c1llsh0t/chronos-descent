/*
 * Wellen-Modus: eine große Arena, Gegner kommen in Wellen (endlos).
 * Nach jeder geschafften Welle öffnet sich der Händler, danach startet die nächste Welle.
 * Jede 5. Welle ist eine Boss-Welle mit dem Boss der gewählten Welt.
 */
'use strict';
(function () {
  const CH = window.CH;
  const { Tile, Room, DungeonMap, Config, FloatingText, rgb } = CH;
  const TS = Config.TILE_SIZE;

  const ARENA_COLS = 66, ARENA_ROWS = 48;
  const MAX_ALIVE = 22;

  /** Große offene Arena mit Säulen, kleinen Mauerblöcken und ein paar Fallen. */
  function makeArena(seed, worldId) {
    const rng = new CH.SeededRandom(CH.Long.xor(seed, CH.Long.mul(worldId + 7001, 0x9E3779B97F4A7C15n)));
    const cols = ARENA_COLS, rows = ARENA_ROWS;
    const grid = new Uint8Array(rows * cols);
    const G = { cols, rows, get: (x, y) => grid[y * cols + x], set: (x, y, t) => { grid[y * cols + x] = t; } };
    const x0 = 3, y0 = 3, w = cols - 6, h = rows - 6;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) G.set(x, y, Tile.FLOOR);
    // abgerundete Ecken, damit es nicht wie ein Kasten aussieht
    for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x0 + w - 1, y0, -1, 1], [x0, y0 + h - 1, 1, -1], [x0 + w - 1, y0 + h - 1, -1, -1]]) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - i; j++) G.set(cx + dx * i, cy + dy * j, Tile.VOID);
    }
    const cxm = Math.floor(cols / 2), cym = Math.floor(rows / 2);
    const free = (x, y, r) => Math.abs(x - cxm) > r || Math.abs(y - cym) > r;
    // Säulenring um die Mitte
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + Math.PI / 8;
      const px = Math.round(cxm + Math.cos(a) * 9), py = Math.round(cym + Math.sin(a) * 7);
      G.set(px, py, Tile.PILLAR);
    }
    // Mauerblöcke in den vier Vierteln (gespiegelt, mit kleinem Zufall)
    const blocks = [];
    for (let k = 0; k < 3; k++) {
      const bx = 8 + rng.nextInt(0, 14), by = 7 + rng.nextInt(0, 9);
      const bw = 2 + rng.nextInt(0, 3), bh = 2 + rng.nextInt(0, 2);
      blocks.push([bx, by, bw, bh]);
    }
    for (const [bx, by, bw, bh] of blocks) {
      for (const [mx, my] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const sx = mx ? cols - bx - bw : bx, sy = my ? rows - by - bh : by;
        for (let y = sy; y < sy + bh; y++) for (let x = sx; x < sx + bw; x++) if (free(x, y, 5) && G.get(x, y) === Tile.FLOOR) G.set(x, y, Tile.WALL);
      }
    }
    // einzelne Säulen
    for (let i = 0; i < 14; i++) {
      const x = rng.nextInt(x0 + 3, x0 + w - 4), y = rng.nextInt(y0 + 3, y0 + h - 4);
      if (!free(x, y, 4)) continue;
      let ok = true;
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (G.get(x + dx, y + dy) !== Tile.FLOOR) { ok = false; break; }
      if (ok) G.set(x, y, Tile.PILLAR);
    }
    // Stachelfallen
    for (let i = 0; i < 10; i++) {
      const x = rng.nextInt(x0 + 2, x0 + w - 3), y = rng.nextInt(y0 + 2, y0 + h - 3);
      if (free(x, y, 3) && G.get(x, y) === Tile.FLOOR) G.set(x, y, Tile.SPIKE_TRAP);
    }
    const gen = new CH.DungeonGenerator();
    gen.buildWalls(G);
    // Raum-ID 1: kein Teppich-Rahmen über die ganze Arena
    const room = new Room(1, x0, y0, w, h, 'ARENA');
    room.discovered = true; room.cleared = true;
    const map = new DungeonMap(cols, rows, 1, seed, grid, [room]);
    map.startRoom = room;
    map.bossRoom = null;
    // Fackeln rundherum an den Wänden
    for (let x = x0 + 4; x < x0 + w - 4; x += 7) { map.torches.push(map.tileCenterWorld(x, y0)); map.torches.push(map.tileCenterWorld(x, y0 + h - 1)); }
    for (let y = y0 + 4; y < y0 + h - 4; y += 7) { map.torches.push(map.tileCenterWorld(x0, y)); map.torches.push(map.tileCenterWorld(x0 + w - 1, y)); }
    return map;
  }
  CH.makeArena = makeArena;

  const GS = CH.GameSession.prototype;

  GS.initWaves = function () {
    // Die ganze Arena ist von Anfang an auf der Karte zu sehen
    const map = this.map;
    for (let i = 0; i < map.visibility.length; i++) if (map.tiles[i] !== Tile.VOID && map.visibility[i] === 0) map.visibility[i] = CH.Vis.EXPLORED;
    this.wave = 0;
    this.wavePhase = 'countdown';
    this.waveTimer = 3.5;
    this.waveQueue = [];
    this.waveTrickle = 0;
    this.bestWave = 0;
    this.wavesCleared = 0;
    // Laden: Angebote werden nach jeder Welle neu gewürfelt
    this.shopRng = new CH.SeededRandom(CH.Long.xor(this.seed, 0x5DEECE66Dn));
    this.shop = { offers: [], potionBuys: 0, rerolls: 0 };
  };

  /** Gegnerstufe 1–3 und Leben-Bonus je Welle. */
  GS.waveTier = function () { return Math.min(3, 1 + Math.floor((this.wave - 1) / 4)); };
  GS.waveHpMul = function () { return 1 + 0.1 * (this.wave - 1); };
  GS.isBossWave = function () { return this.wave > 0 && this.wave % 5 === 0; };

  GS.startWave = function () {
    this.wave++;
    this.bestWave = this.wave;
    this.wavePhase = 'fight';
    const d = this.difficulty, tier = this.waveTier();
    const q = [];
    if (this.isBossWave()) {
      q.push({ boss: true });
      const guards = 2 + (this.wave / 5) * 2 + d.extraEnemiesPerRoom;
      const gd = CH.worldGuards[this.worldId];
      for (let i = 0; i < guards; i++) q.push({ type: CH.EnemyType[i === 0 ? gd[0] : (i % 2 === 0 ? gd[1] : gd[2])], hpMul: 1.15 });
    } else {
      // jede 3. Welle: ein Anführer (starke Elite mit 4-fachem Leben)
      if (this.wave % 3 === 0) {
        const gd = CH.worldGuards[this.worldId];
        q.push({ type: CH.EnemyType[gd[1]], hpMul: 4, champion: true });
      }
      const count = 6 + this.wave * 2 + d.extraEnemiesPerRoom * 2;
      for (let i = 0; i < count; i++) {
        const t = this.worldId === 1 ? this.applyNewTypes(this.applyVariantType(this.pickEnemyForFloor(tier), tier), tier)
          : CH.worldPickEnemy(this.worldId, tier, this.random.nextDouble());
        q.push({ type: t, hpMul: 1 });
      }
    }
    this.waveQueue = q;
    this.waveTotal = q.length;
    this.waveTrickle = 0;
    // Erste Gruppe sofort
    for (let i = 0; i < Math.min(5 + this.wave, 12, q.length); i++) this.spawnFromQueue();
    this.eventBus.publish('FloorChanged', { floor: this.wave });
    this.addFloatingText(new FloatingText(this.player.x, this.player.y - 60,
      (this.isBossWave() ? CH.I18n.t('wave.boss_wave') : CH.I18n.t('wave.wave')) + ' ' + this.wave, this.isBossWave() ? rgb(255, 90, 110) : rgb(255, 220, 110), 22, 1.6));
  };

  /** Freier Platz am Rand des Sichtfelds (nicht direkt neben dem Spieler). */
  GS.waveSpawnPos = function (radius) {
    const map = this.map, p = this.player, room = map.startRoom;
    for (let i = 0; i < 40; i++) {
      const tx = this.random.nextInt(room.tileX + 1, room.tileX + room.width - 2);
      const ty = this.random.nextInt(room.tileY + 1, room.tileY + room.height - 2);
      if (map.getTile(tx, ty) !== Tile.FLOOR) continue;
      const pos = map.tileCenterWorld(tx, ty);
      const d = Math.hypot(pos.x - p.x, pos.y - p.y);
      if (d < 380 || (i < 30 && d > 950)) continue;
      if (!map.collidesCircleWithWalls(pos.x, pos.y, radius)) return pos;
    }
    return null;
  };

  GS.spawnFromQueue = function () {
    const it = this.waveQueue.shift();
    if (!it) return;
    const d = this.difficulty, tier = this.waveTier(), hpMul = this.waveHpMul();
    if (it.boss) {
      const pos = this.waveSpawnPos(40) || this.map.startRoom.centerWorld();
      const bossMul = 1 + 0.3 * (this.wave / 5 - 1);
      const boss = new CH.Enemy(pos.x, pos.y, CH.EnemyType[this.world.boss], 1, d.enemyHealthMultiplier * this.world.hpMult * bossMul, d.enemySpeedMultiplier);
      boss.level = Math.min(3, tier);
      boss.alerted = true; boss.spawnFade = 0.5;
      this.enemies.push(boss);
      this.particles.spawnShockwave(pos.x, pos.y, 160, 0.6, rgb(255, 72, 96));
      this.camera.addShake(0.3);
      return;
    }
    const pos = this.waveSpawnPos(18);
    if (!pos) { this.waveQueue.push(it); return; }
    const L = this.rollLevel(tier);
    const hpScale = d.enemyHealthMultiplier * (1 + (L - 1) * CH.Balance.FLOOR_HP_SCALING) * it.hpMul * this.world.hpMult * hpMul;
    const mk = (x, y) => {
      const e = new CH.Enemy(x, y, it.type, 1, hpScale, d.enemySpeedMultiplier * (1 + (L - 1) * 0.06));
      e.level = L; e.alerted = true; e.spawnFade = 0.5;
      if (it.type.id === 'ZOMBIE') e.reviveLeft = this.variantRandom.nextDouble() < 0.3 ? 1 : 0;
      if (it.type.id === 'GRAVE_KNIGHT') e.reviveLeft = 1;
      this.rollVariant(e, tier);
      if (it.champion) { e.makeElite(); e.champion = true; e.radius *= 1.15; }
      this.enemies.push(e);
      this.particles.spawnBurst(x, y, 10, 40, 140, 4, 0.4, it.type.color || rgb(200, 120, 255), true);
    };
    mk(pos.x, pos.y);
    const swarm = it.type === CH.EnemyType.BAT ? 2 : (CH.worldSwarm && CH.worldSwarm[it.type.id]) || 0;
    for (const [ox, oy] of [[22, 8], [-20, 12], [4, -20]].slice(0, swarm)) {
      if (!this.map.collidesCircleWithWalls(pos.x + ox, pos.y + oy, 12)) mk(pos.x + ox, pos.y + oy);
    }
  };

  GS.updateWaves = function (dt) {
    if (this.runFinished) return;
    switch (this.wavePhase) {
      case 'countdown':
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) this.startWave();
        break;
      case 'fight': {
        const alive = this.enemies.filter(e => e.active).length;
        if (this.waveQueue.length) {
          this.waveTrickle -= dt;
          if (this.waveTrickle <= 0 && alive < MAX_ALIVE) { this.spawnFromQueue(); this.waveTrickle = Math.max(0.25, 0.7 - this.wave * 0.02); }
        } else if (alive === 0 && !this.pendingEnemies.length) {
          this.wavePhase = 'cleared';
          this.waveTimer = 2.2;
          this.wavesCleared = this.wave;
          const bonus = 15 + 5 * this.wave + (this.wave % 5 === 0 ? 40 : 0);
          this.player.gold += bonus;
          this.player.score += 50 * this.wave;
          this.stats.goldCollected += bonus;
          this.addFloatingText(new FloatingText(this.player.x, this.player.y - 40, CH.I18n.t('wave.cleared').replace('%d', this.wave), rgb(120, 255, 170), 20, 2.0));
          this.addFloatingText(new FloatingText(this.player.x, this.player.y - 64, '+' + bonus + 'g', rgb(255, 215, 65), 16, 2.0));
          this.particles.spawnShockwave(this.player.x, this.player.y, 200, 0.6, rgb(120, 255, 170));
          if (this.wave >= 10) this.unlockAchievement('DEEP_DELVER');
        }
        break;
      }
      case 'cleared':
        // Beute fliegt zum Spieler
        for (const pk of this.pickups) {
          if (!pk.active) continue;
          const dx = this.player.x - pk.x, dy = this.player.y - pk.y, dd = Math.hypot(dx, dy) || 1;
          pk.x += dx / dd * Math.min(dd, 900 * dt); pk.y += dy / dd * Math.min(dd, 900 * dt);
        }
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          for (const pk of this.pickups) if (pk.active) this.collectPickup(pk);
          this.pickups = this.pickups.filter(p => p.active);
          this.shop.offers = this.rollShopOffers();
          this.shop.potionBuys = 0;
          this.pendingShop = true;
          this.wavePhase = 'shop';
        }
        break;
      case 'shop':
        // Der Händler wurde geöffnet und wieder verlassen → kurze Pause, dann nächste Welle
        if (!this.pendingShop) { this.wavePhase = 'countdown'; this.waveTimer = 3; }
        break;
    }
  };
})();
