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

  // Standard-Skin (für alle gleich): Originalfarben des Kämpfers
  const SKIN_DEFAULT = { id: 'default', price: 0, rarity: 'COMMON', de: 'Standard', en: 'Default' };
  // Seltenheit eines Skins bestimmt den Preis
  const SKIN_PRICE = { RARE: 150, EPIC: 250, LEGENDARY: 400 };
  /** sk(id, Seltenheit, de, en, Hauptfarbe, Akzent, Effekt, Extra) – Effekt: Partikel/Leuchten, Extra: Hörner o. Ä. am Sprite */
  function sk(id, rarity, de, en, p, a, fx, extra) {
    return { id, rarity, price: SKIN_PRICE[rarity], de, en, primary: rgb(p[0], p[1], p[2]), accent: rgb(a[0], a[1], a[2]), fx, extra: extra || null };
  }
  /** Jeder Kämpfer hat seine eigenen fünf Skins. */
  const HERO_SKINS = {
    VANGUARD: [
      sk('v_gold', 'RARE', 'Goldritter', 'Gold Knight', [222, 172, 52], [255, 240, 160], 'gold'),
      sk('v_frost', 'RARE', 'Frostwächter', 'Frost Warden', [92, 176, 255], [225, 250, 255], 'frost'),
      sk('v_templar', 'EPIC', 'Templer', 'Templar', [236, 232, 220], [230, 50, 60], 'holy'),
      sk('v_dark', 'EPIC', 'Dunkelritter', 'Dark Knight', [48, 44, 60], [230, 60, 70], 'shadow', 'horns'),
      sk('v_dragon', 'LEGENDARY', 'Drachenritter', 'Dragon Knight', [52, 140, 80], [255, 200, 80], 'flame', 'horns'),
    ],
    ARCANIST: [
      sk('a_fire', 'RARE', 'Feuermagier', 'Fire Mage', [200, 60, 40], [255, 205, 90], 'flame'),
      sk('a_venom', 'RARE', 'Giftmagier', 'Venom Mage', [60, 140, 60], [190, 255, 110], 'toxic'),
      sk('a_star', 'EPIC', 'Sternenmagier', 'Star Mage', [36, 40, 110], [255, 220, 120], 'void'),
      sk('a_light', 'EPIC', 'Lichtmagier', 'Light Mage', [240, 236, 220], [255, 215, 100], 'holy'),
      sk('a_blood', 'LEGENDARY', 'Blutmagier', 'Blood Mage', [120, 20, 36], [255, 90, 100], 'blood', 'horns'),
    ],
    SHADOWBLADE: [
      sk('s_night', 'RARE', 'Nachtklinge', 'Night Blade', [40, 36, 70], [170, 130, 255], 'shadow'),
      sk('s_sand', 'RARE', 'Wüstenwind', 'Desert Wind', [200, 160, 90], [255, 235, 170], 'gold'),
      sk('s_snake', 'EPIC', 'Giftschlange', 'Viper', [40, 110, 50], [200, 255, 80], 'toxic'),
      sk('s_ghost', 'EPIC', 'Geisterklinge', 'Ghost Blade', [150, 200, 220], [235, 255, 255], 'frost'),
      sk('s_blood', 'LEGENDARY', 'Blutjäger', 'Blood Hunter', [110, 16, 30], [255, 70, 80], 'blood'),
    ],
    BARBARIAN: [
      sk('b_wood', 'RARE', 'Waldmensch', 'Wildling', [80, 120, 50], [200, 240, 120], 'nature'),
      sk('b_bear', 'RARE', 'Eisbär', 'Ice Bear', [180, 210, 235], [240, 250, 255], 'frost'),
      sk('b_fury', 'EPIC', 'Feuerwut', 'Fire Fury', [210, 70, 30], [255, 200, 80], 'flame', 'horns'),
      sk('b_king', 'EPIC', 'Bergkönig', 'Mountain King', [110, 100, 120], [255, 215, 100], 'royal'),
      sk('b_blood', 'LEGENDARY', 'Blutberserker', 'Blood Berserker', [130, 24, 30], [255, 80, 70], 'blood', 'horns'),
    ],
    RANGER: [
      sk('r_autumn', 'RARE', 'Herbstjägerin', 'Autumn Huntress', [190, 100, 40], [255, 200, 90], 'nature'),
      sk('r_snow', 'RARE', 'Schneejägerin', 'Snow Huntress', [200, 225, 245], [120, 200, 255], 'frost'),
      sk('r_shadow', 'EPIC', 'Schattenpfeil', 'Shadow Arrow', [44, 40, 70], [190, 120, 255], 'shadow'),
      sk('r_venom', 'EPIC', 'Giftpfeil', 'Venom Arrow', [60, 100, 50], [190, 255, 90], 'toxic'),
      sk('r_elf', 'LEGENDARY', 'Sonnenelfe', 'Sun Elf', [230, 210, 140], [255, 250, 200], 'holy'),
    ],
    PALADIN: [
      sk('p_ember', 'RARE', 'Glutpaladin', 'Ember Paladin', [200, 80, 40], [255, 210, 120], 'flame'),
      sk('p_ice', 'RARE', 'Eispaladin', 'Ice Paladin', [120, 180, 240], [230, 250, 255], 'frost'),
      sk('p_sun', 'EPIC', 'Sonnenritter', 'Sun Knight', [250, 220, 120], [255, 255, 220], 'holy'),
      sk('p_black', 'EPIC', 'Schwarzer Paladin', 'Black Paladin', [40, 36, 46], [200, 60, 70], 'shadow', 'horns'),
      sk('p_king', 'LEGENDARY', 'Königspaladin', 'King Paladin', [150, 38, 72], [255, 215, 100], 'royal'),
    ],
    MONK: [
      sk('m_earth', 'RARE', 'Erdmönch', 'Earth Monk', [130, 100, 60], [200, 240, 120], 'nature'),
      sk('m_fire', 'RARE', 'Feuerfaust', 'Fire Fist', [220, 70, 30], [255, 210, 80], 'flame'),
      sk('m_storm', 'EPIC', 'Sturmmönch', 'Storm Monk', [60, 90, 160], [180, 240, 255], 'storm'),
      sk('m_shadow', 'EPIC', 'Schattenmönch', 'Shadow Monk', [40, 36, 60], [170, 120, 255], 'shadow'),
      sk('m_gold', 'LEGENDARY', 'Goldener Mönch', 'Golden Monk', [240, 190, 60], [255, 250, 200], 'holy'),
    ],
    ALCHEMIST: [
      sk('al_fire', 'RARE', 'Feuerkoch', 'Fire Cook', [180, 70, 40], [255, 200, 80], 'flame'),
      sk('al_ice', 'RARE', 'Eislabor', 'Ice Lab', [110, 170, 220], [210, 245, 255], 'frost'),
      sk('al_plague', 'EPIC', 'Pestdoktor', 'Plague Doctor', [40, 40, 44], [160, 255, 90], 'toxic'),
      sk('al_gold', 'EPIC', 'Goldmacher', 'Goldmaker', [200, 160, 50], [255, 240, 150], 'gold'),
      sk('al_blood', 'LEGENDARY', 'Blutalchemist', 'Blood Alchemist', [110, 20, 40], [255, 80, 120], 'blood', 'horns'),
    ],
    CRYOMANCER: [
      sk('c_crystal', 'RARE', 'Kristall', 'Crystal', [150, 220, 240], [240, 255, 255], 'frost'),
      sk('c_night', 'RARE', 'Mitternacht', 'Midnight', [30, 34, 80], [140, 180, 255], 'shadow'),
      sk('c_aurora', 'EPIC', 'Nordlicht', 'Aurora', [40, 110, 100], [170, 255, 200], 'storm'),
      sk('c_sun', 'EPIC', 'Sonnenwende', 'Solstice', [240, 200, 120], [255, 250, 220], 'holy'),
      sk('c_queen', 'LEGENDARY', 'Schneekönigin', 'Snow Queen', [210, 230, 255], [130, 200, 255], 'royal'),
    ],
    SUMMONER: [
      sk('su_ghost', 'RARE', 'Geisterfürst', 'Ghost Lord', [90, 120, 150], [190, 240, 255], 'frost'),
      sk('su_plague', 'RARE', 'Seuchenherr', 'Plague Lord', [60, 80, 40], [190, 255, 80], 'toxic'),
      sk('su_blood', 'EPIC', 'Blutbeschwörer', 'Blood Caller', [100, 20, 34], [255, 80, 90], 'blood'),
      sk('su_void', 'EPIC', 'Leerenrufer', 'Void Caller', [30, 20, 50], [200, 110, 255], 'void', 'horns'),
      sk('su_lich', 'LEGENDARY', 'Lichkönig', 'Lich King', [60, 70, 110], [120, 230, 255], 'royal'),
    ],
  };
  // Alte, für alle gleiche Skins (bis 2.0.2) – gekaufte werden beim ersten Laden erstattet
  const OLD_SKIN_PRICE = { gold: 150, shadow: 150, flame: 200, frost: 200, royal: 300 };
  function skinsFor(id) { return [SKIN_DEFAULT].concat(HERO_SKINS[id] || []); }
  const SKINS = [SKIN_DEFAULT]; // nur noch für alten Code

  function emptyMeta() {
    return {
      coins: 0,
      unlocked: [],
      levels: {}, gear: {}, skinsOwned: {}, skin: {}, worlds: [1], lastWorld: 1,
      starterPicked: false,
      lastHero: 'VANGUARD',
      coinsEarnedTotal: 0,
    };
  }

  const Meta = {
    MAX_HERO_LEVEL, MAX_GEAR_LEVEL, GEAR, SKINS, HERO_SKINS, skinsFor, HERO_RARITY, RARITY_COLOR, LEVEL_COST, GEAR_COST,
    emptyMeta,

    sanitize(m) {
      const d = Object.assign(emptyMeta(), m || {});
      for (const k of ['levels', 'gear', 'skinsOwned', 'skin']) if (typeof d[k] !== 'object' || !d[k]) d[k] = {};
      if (!Array.isArray(d.unlocked)) d.unlocked = [];
      d.unlocked = d.unlocked.filter((id, i, a) => CH.HeroClass[id] && a.indexOf(id) === i);
      if (d.unlocked.length === 0) d.starterPicked = false; // ohne Kämpfer: Startauswahl zeigen
      d.coins = Math.max(0, Math.floor(Number(d.coins) || 0));
      // Umstellung auf eigene Skins pro Kämpfer: alte Skins erstatten, unbekannte entfernen
      for (const hid of Object.keys(d.skinsOwned)) {
        const list = Array.isArray(d.skinsOwned[hid]) ? d.skinsOwned[hid] : [];
        const valid = skinsFor(hid).map(x => x.id);
        if (!d.skinsMigrated) for (const sid of list) if (OLD_SKIN_PRICE[sid] && !valid.includes(sid)) d.coins += OLD_SKIN_PRICE[sid];
        d.skinsOwned[hid] = list.filter((sid, i, a2) => valid.includes(sid) && a2.indexOf(sid) === i);
      }
      for (const hid of Object.keys(d.skin)) if (!skinsFor(hid).some(x => x.id === d.skin[hid])) d.skin[hid] = 'default';
      d.skinsMigrated = true;
      // Welten: 1 ist immer offen
      if (!Array.isArray(d.worlds)) d.worlds = [1];
      d.worlds = [...new Set([1].concat(d.worlds.filter(w => w >= 2 && w <= 5)))].sort();
      if (!d.worlds.includes(d.lastWorld)) d.lastWorld = 1;
      if (!CH.HeroClass[d.lastHero] || !d.unlocked.includes(d.lastHero)) d.lastHero = d.unlocked[0] || 'VANGUARD';
      return d;
    },

    rarity(id) { return HERO_RARITY[id] || 'COMMON'; },
    // Der Nekromant ist wegen seiner starken Diener teurer
    heroPrice(id) { return id === 'SUMMONER' ? 3000 : HERO_PRICE[this.rarity(id)]; },
    isUnlocked(meta, id) { return meta.unlocked.includes(id); },
    firstUnlocked(meta) { return meta.unlocked[0] || 'VANGUARD'; },
    heroLevel(meta, id) { return CH.clamp(meta.levels[id] || 1, 1, MAX_HERO_LEVEL); },
    gearLevel(meta, id, gearId) { return CH.clamp(((meta.gear[id] || {})[gearId]) || 0, 0, MAX_GEAR_LEVEL); },
    levelCost(meta, id) { const l = this.heroLevel(meta, id); return l >= MAX_HERO_LEVEL ? null : LEVEL_COST[l]; },
    gearCost(meta, id, gearId) { const l = this.gearLevel(meta, id, gearId); return l >= MAX_GEAR_LEVEL ? null : GEAR_COST[l]; },
    skinOwned(meta, id, skinId) { return skinId === 'default' || (meta.skinsOwned[id] || []).includes(skinId); },
    skinName(skin) { return CH.I18n.isDe() ? skin.de : skin.en; },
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
      const skin = skinsFor(base.id).find(s => s.id === this.selectedSkin(meta, base.id));
      if (skin && skin.primary) { hc.primaryColor = skin.primary; hc.accentColor = skin.accent; }
      hc.skinId = skin ? skin.id : 'default';
      hc.skinFx = skin && skin.fx || null; hc.skinExtra = skin && skin.extra || null;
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
        // Wellen-Modus: 12 Gold pro geschaffter Welle statt Ebenen
        floors: session.waveMode ? 12 * (session.wavesCleared || 0) : 30 * floorsCleared,
        victory: outcome === 'WIN' ? 120 : 0,
      };
      const mult = session.difficulty.name === 'NIGHTMARE' ? 2 : session.difficulty.name === 'HARD' ? 1.5 : 1;
      // Spätere Welten geben mehr Gold (Lava ×1,5, Tote ×2)
      const wm = session.world ? session.world.reward : 1;
      let total = (parts.gold + parts.levels + parts.floors + parts.victory) * mult * wm;
      if (outcome === 'ABANDON') total *= 0.5;
      return { parts, mult, total: Math.round(total) };
    },

    isWorldUnlocked(meta, id) { return (meta.worlds || [1]).includes(id); },
    /** Welt mit Lobby-Gold kaufen (geht nur der Reihe nach). */
    buyWorld(save, id) {
      const m = save.meta, w = CH.worldById(id);
      if (this.isWorldUnlocked(m, id)) return 'owned';
      if (!this.isWorldUnlocked(m, id - 1)) return 'locked';
      if (!this.tryBuy(save, w.price)) return 'nogold';
      m.worlds.push(id); m.worlds.sort(); save.save(); return 'ok';
    },
    /** Sieg in Welt n schaltet Welt n+1 frei. Gibt die neue Welt zurück oder 0. */
    onWin(meta, worldId) {
      const next = (worldId || 1) + 1;
      if (next <= 5 && !meta.worlds.includes(next)) { meta.worlds.push(next); meta.worlds.sort(); return next; }
      return 0;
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
      const skin = skinsFor(id).find(s => s.id === skinId);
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
