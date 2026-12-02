/*
 * Dauerhafter Fortschritt (nur Web-Version): Gold über Runs hinweg, Shop,
 * Kämpfer freischalten, Kämpfer-Stufen, Ausrüstung und Farben.
 */
'use strict';
(function () {
  const CH = window.CH;
  const { rgb } = CH;

  const MAX_HERO_LEVEL = 5;
  const MAX_GEAR_LEVEL = 3;

  /** Seltenheit der Kämpfer. Am Anfang wählt man einen gewöhnlichen gratis, alle anderen kauft man im Shop. */
  const HERO_RARITY = {
    VANGUARD: 'COMMON', ARCANIST: 'COMMON', SHADOWBLADE: 'COMMON',
    BARBARIAN: 'RARE', RANGER: 'RARE', MONK: 'RARE',
    PALADIN: 'EPIC', ALCHEMIST: 'EPIC',
    CRYOMANCER: 'LEGENDARY', SUMMONER: 'LEGENDARY',
  };
  const RARITY_COLOR = { COMMON: rgb(190, 200, 215), RARE: rgb(90, 170, 255), EPIC: rgb(196, 112, 255), LEGENDARY: rgb(255, 196, 62) };
  const HERO_PRICE = { COMMON: 300, RARE: 600, EPIC: 1000, LEGENDARY: 1600 };
  /** Kosten für Stufe n -> n+1 */
  const LEVEL_COST = [0, 200, 400, 700, 1100];
  /** Kosten für Ausrüstungsstufe n -> n+1 (Stufe 0 = nicht gekauft) */
  const GEAR_COST = [120, 260, 480];

  const GEAR = [
    { id: 'WEAPON', icon: 'sword', color: rgb(255, 120, 90) },
    { id: 'ARMOR', icon: 'shield', color: rgb(120, 180, 255) },
    { id: 'BOOTS', icon: 'boot', color: rgb(120, 230, 160) },
    { id: 'AMULET', icon: 'gem', color: rgb(255, 210, 90) },
    { id: 'RING', icon: 'ring', color: rgb(200, 140, 255) },
    { id: 'HASTE', icon: 'haste', color: rgb(255, 160, 60) },
    { id: 'REACH', icon: 'reach', color: rgb(120, 220, 255) },
  ];

  const SKINS = [
    { id: 'default', price: 0 },
    { id: 'gold', price: 150, primary: rgb(222, 172, 52), accent: rgb(255, 240, 160) },
    { id: 'shadow', price: 150, primary: rgb(62, 58, 84), accent: rgb(205, 110, 255) },
    { id: 'flame', price: 200, primary: rgb(232, 82, 42), accent: rgb(255, 205, 90) },
    { id: 'frost', price: 200, primary: rgb(92, 176, 255), accent: rgb(225, 250, 255) },
    { id: 'royal', price: 300, primary: rgb(150, 38, 72), accent: rgb(255, 215, 100) },
  ];

  function emptyMeta() {
    return {
      coins: 0,
      unlocked: [],
      levels: {}, gear: {}, skinsOwned: {}, skin: {},
      starterPicked: false,
      lastHero: 'VANGUARD',
      coinsEarnedTotal: 0,
    };
  }

  const Meta = {
    MAX_HERO_LEVEL, MAX_GEAR_LEVEL, GEAR, SKINS, HERO_RARITY, RARITY_COLOR, LEVEL_COST, GEAR_COST,
    emptyMeta,

    sanitize(m) {
      const d = Object.assign(emptyMeta(), m || {});
      for (const k of ['levels', 'gear', 'skinsOwned', 'skin']) if (typeof d[k] !== 'object' || !d[k]) d[k] = {};
      if (!Array.isArray(d.unlocked)) d.unlocked = [];
      d.unlocked = d.unlocked.filter((id, i, a) => CH.HeroClass[id] && a.indexOf(id) === i);
      if (d.unlocked.length === 0) d.starterPicked = false; // ohne Kämpfer: Startauswahl zeigen
      d.coins = Math.max(0, Math.floor(Number(d.coins) || 0));
      if (!CH.HeroClass[d.lastHero] || !d.unlocked.includes(d.lastHero)) d.lastHero = d.unlocked[0] || 'VANGUARD';
      return d;
    },

    rarity(id) { return HERO_RARITY[id] || 'COMMON'; },
    heroPrice(id) { return HERO_PRICE[this.rarity(id)]; },
    isUnlocked(meta, id) { return meta.unlocked.includes(id); },
    firstUnlocked(meta) { return meta.unlocked[0] || 'VANGUARD'; },
    heroLevel(meta, id) { return CH.clamp(meta.levels[id] || 1, 1, MAX_HERO_LEVEL); },
    gearLevel(meta, id, gearId) { return CH.clamp(((meta.gear[id] || {})[gearId]) || 0, 0, MAX_GEAR_LEVEL); },
    levelCost(meta, id) { const l = this.heroLevel(meta, id); return l >= MAX_HERO_LEVEL ? null : LEVEL_COST[l]; },
    gearCost(meta, id, gearId) { const l = this.gearLevel(meta, id, gearId); return l >= MAX_GEAR_LEVEL ? null : GEAR_COST[l]; },
    skinOwned(meta, id, skinId) { return skinId === 'default' || (meta.skinsOwned[id] || []).includes(skinId); },
    selectedSkin(meta, id) { const s = meta.skin[id] || 'default'; return this.skinOwned(meta, id, s) ? s : 'default'; },

    /** Werte eines Kämpfers mit Stufe und Ausrüstung (ohne Run-Relikte). */
    stats(meta, id) {
      const base = CH.HeroClass[id];
      const L = this.heroLevel(meta, id) - 1;
      const g = (k) => this.gearLevel(meta, id, k);
      return {
        hp: Math.round(base.baseHp * (1 + 0.08 * L + 0.06 * g('ARMOR'))),
        dmg: +(base.baseDamage * (1 + 0.06 * L + 0.05 * g('WEAPON'))).toFixed(1),
        speed: Math.round(base.baseSpeed * (1 + 0.04 * g('BOOTS'))),
        crit: Math.min(0.6, base.baseCritChance + 0.015 * L + 0.03 * g('AMULET')),
        shield: base.baseMaxShield > 0 ? base.baseMaxShield + 5 * L : 0,
        cdScale: Math.pow(0.95, g('RING')),
        atkCd: +(base.attackCooldown * Math.pow(0.93, g('HASTE'))).toFixed(3),
        reach: 1 + 0.12 * g('REACH'),
      };
    },

    /** Baut die Heldenklasse für einen Run: Stufe, Ausrüstung und Farbe eingerechnet. */
    buildHero(save, id) {
      const meta = save && save.meta ? save.meta : emptyMeta();
      const base = CH.HeroClass[id] || CH.HeroClass.VANGUARD;
      const st = this.stats(meta, base.id);
      const hc = Object.create(base);
      hc.baseHp = st.hp; hc.baseDamage = st.dmg; hc.baseSpeed = st.speed;
      hc.baseCritChance = st.crit; hc.baseMaxShield = st.shield;
      hc.skillQCooldown = base.skillQCooldown * st.cdScale;
      hc.skillECooldown = base.skillECooldown * st.cdScale;
      hc.attackCooldown = st.atkCd;
      hc.reachMult = st.reach;
      hc.heroLevel = this.heroLevel(meta, base.id);
      const skin = SKINS.find(s => s.id === this.selectedSkin(meta, base.id));
      if (skin && skin.primary) { hc.primaryColor = skin.primary; hc.accentColor = skin.accent; }
      hc.skinId = skin ? skin.id : 'default';
      hc.baseClass = base;
      return hc;
    },

    /** Gold für den Shop am Ende eines Runs. */
    runReward(session, outcome) {
      const p = session.player;
      const floorsCleared = session.currentFloor - 1 + (outcome === 'WIN' ? 1 : 0);
      // Etwas weniger Gold für die Lobby: 60 % des übrigen Run-Golds, 8 pro Stufe, 30 pro Ebene, 120 bei Sieg
      const parts = {
        gold: Math.round(p.gold * 0.6),
        levels: 8 * (p.level - 1),
        floors: 30 * floorsCleared,
        victory: outcome === 'WIN' ? 120 : 0,
      };
      const mult = session.difficulty.name === 'NIGHTMARE' ? 2 : session.difficulty.name === 'HARD' ? 1.5 : 1;
      let total = (parts.gold + parts.levels + parts.floors + parts.victory) * mult;
      if (outcome === 'ABANDON') total *= 0.5;
      return { parts, mult, total: Math.round(total) };
    },

    tryBuy(save, cost) {
      if (cost == null || save.meta.coins < cost) return false;
      save.meta.coins -= cost;
      return true;
    },
    buyHero(save, id) {
      const m = save.meta;
      if (this.isUnlocked(m, id) || !this.tryBuy(save, this.heroPrice(id))) return false;
      m.unlocked.push(id); save.save(); return true;
    },
    pickStarter(save, id) {
      const m = save.meta;
      if (m.starterPicked || this.rarity(id) !== 'COMMON') return false;
      if (!m.unlocked.includes(id)) m.unlocked.push(id);
      m.starterPicked = true; m.lastHero = id; save.save(); return true;
    },
    upgradeHero(save, id) {
      const m = save.meta;
      if (!this.isUnlocked(m, id) || !this.tryBuy(save, this.levelCost(m, id))) return false;
      m.levels[id] = this.heroLevel(m, id) + 1; save.save(); return true;
    },
    upgradeGear(save, id, gearId) {
      const m = save.meta;
      if (!this.isUnlocked(m, id) || !this.tryBuy(save, this.gearCost(m, id, gearId))) return false;
      const g = m.gear[id] || (m.gear[id] = {});
      g[gearId] = this.gearLevel(m, id, gearId) + 1; save.save(); return true;
    },
    buyOrSelectSkin(save, id, skinId) {
      const m = save.meta;
      const skin = SKINS.find(s => s.id === skinId);
      if (!skin || !this.isUnlocked(m, id)) return 'locked';
      if (!this.skinOwned(m, id, skinId)) {
        if (!this.tryBuy(save, skin.price)) return 'nogold';
        (m.skinsOwned[id] || (m.skinsOwned[id] = [])).push(skinId);
      }
      m.skin[id] = skinId; save.save(); return 'ok';
    },
  };
  CH.Meta = Meta;
})();
