/*
 * Zustandsmaschine (State Pattern) mit allen Bildschirmen:
 * Intro, Hauptmenü, Spiel, Pause, Upgrade-Auswahl, Run-Ende, Bestenliste, Hilfe.
 */
'use strict';
(function () {
  const CH = window.CH;
  const { rgb, Color, Config, UiHelper: U, rect } = CH;
  const W = Config.LOGICAL_WIDTH, H = Config.LOGICAL_HEIGHT;
  const I = () => CH.I18n;
  const B1 = CH.Input.BUTTON1, B3 = CH.Input.BUTTON3;
  /** Pixel-Look: 0 = Aus (Standard), 1 = Leicht, 2 = Mittel (Anteil der Auflösung der Spielwelt) */
  const PIXEL_FACTORS = [1, 0.95, 0.8];

  class StateManager {
    constructor() { this.stack = []; }
    push(s) { this.stack.push(s); if (s.onEnter) s.onEnter(); }
    pop() { const s = this.stack.pop(); if (s && s.onExit) s.onExit(); }
    replaceAll(s) { while (this.stack.length) this.pop(); this.push(s); }
    peek() { return this.stack[this.stack.length - 1] || null; }
    belowTop() { return this.stack.length >= 2 ? this.stack[this.stack.length - 2] : null; }
    update(dt, input) { const t = this.peek(); if (t) t.update(dt, input); }
    render(g, input) { const t = this.peek(); if (t) t.render(g, input); }
  }
  CH.StateManager = StateManager;

  function bgGradient(g, c0, c1) {
    if (CH.PX) {
      // Pixel-Art-Hintergrund: Ziegelwand, eingefärbt mit den Farben des Bildschirms
      const ctx = g.ctx, prev = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(CH.PX.menuBackground(c0, c1), 0, 0, W, H);
      ctx.imageSmoothingEnabled = prev;
      return;
    }
    g.setPaint(g.linearGradient(0, 0, c0, 0, H, c1));
    g.fillRect(0, 0, W, H);
  }

  // -------------------------------------------------------------------------
  // Intro mit Credits
  // -------------------------------------------------------------------------
  class IntroState {
    constructor(sm) { this.sm = sm; this.time = 0; this.finished = false; }
    static get DEVELOPER() { return 'K Mujkanovic'; }
    static get PUBLISHER() { return 'c1llsh0t'; }
    update(dt, input) {
      if (this.finished) return;
      this.time += dt;
      const FADE_IN = 0.8, HOLD = 2.6, FADE_OUT = 0.7;
      if (this.time > 0.25 && input.wasAnyInputPressed() && this.time < FADE_IN + HOLD) this.time = FADE_IN + HOLD;
      if (this.time >= FADE_IN + HOLD + FADE_OUT) {
        this.finished = true;
        input.clearAllInputs();
        this.sm.pop();
      }
    }
    alpha() {
      const FADE_IN = 0.8, HOLD = 2.6, FADE_OUT = 0.7;
      const sm = (t) => { t = CH.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      if (this.time < FADE_IN) return sm(this.time / FADE_IN);
      if (this.time < FADE_IN + HOLD) return 1;
      return sm(1 - (this.time - FADE_IN - HOLD) / FADE_OUT);
    }
    render(g) {
      const cx = W / 2;
      bgGradient(g, rgb(6, 7, 14), rgb(14, 9, 24));
      g.setAlpha(this.alpha());
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.4), rr = 64;
      g.setColor(rgb(85, 200, 255, 40 + Math.trunc(40 * pulse)));
      g.fillOval(cx - rr - 18, 190 - rr - 18, (rr + 18) * 2, (rr + 18) * 2);
      g.setStroke(3); g.setColor(rgb(120, 220, 255));
      g.drawOval(cx - rr, 190 - rr, rr * 2, rr * 2);
      const hand = this.time * 1.6 - Math.PI / 2;
      g.drawLine(cx, 190, cx + Math.cos(hand) * rr * 0.75, 190 + Math.sin(hand) * rr * 0.75);
      g.fillOval(cx - 5, 185, 10, 10);
      U.drawCentered(g, 'CHRONOS', cx, 330, 56, true, rgb(235, 242, 255));
      U.drawCentered(g, "AETHELGARD'S DESCENT", cx, 366, 18, true, rgb(126, 204, 255));
      g.setColor(rgb(90, 110, 150)); g.setStroke(1); g.drawLine(cx - 160, 410, cx + 160, 410);
      U.drawCentered(g, I().t('intro.developed_by'), cx, 455, 16, false, rgb(160, 175, 205));
      U.drawCentered(g, IntroState.DEVELOPER, cx, 487, 26, true, Color.WHITE);
      U.drawCentered(g, I().t('intro.published_by'), cx, 540, 16, false, rgb(160, 175, 205));
      U.drawCentered(g, IntroState.PUBLISHER, cx, 572, 26, true, rgb(255, 214, 92));
      U.drawCentered(g, I().t('intro.skip'), cx, 670, 12, false, rgb(110, 122, 150));
      g.setAlpha(1);
    }
  }
  CH.IntroState = IntroState;

  // -------------------------------------------------------------------------
  // Hauptmenü
  // -------------------------------------------------------------------------
  // -------------------------------------------------------------------------
  // Gemeinsame Zeichen-Helfer für Menü, Shop und Startauswahl
  // -------------------------------------------------------------------------
  const M = () => CH.Meta;
  const TAU = Math.PI * 2;

  function box(ctx, x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
  }
  function txt(g, s, x, y, size, bold, color, align) {
    g.setFont(size, bold);
    g.setColor(color);
    const w = g.stringWidth(s);
    g.drawString(s, align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y);
    return w;
  }
  function coinIcon(ctx, x, y, r) {
    const gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    gr.addColorStop(0, '#fff3a8'); gr.addColorStop(0.5, '#ffcc33'); gr.addColorStop(1, '#c98a15');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(138,90,16,0.7)'; ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, TAU); ctx.stroke();
  }
  function coinsBadge(g, x, y, coins) {
    const ctx = g.ctx;
    g.setFont(18, true);
    const s = String(coins);
    const w = g.stringWidth(s) + 52;
    box(ctx, x - w, y, w, 38, 10, 'rgba(18,20,34,0.92)', 'rgba(255,205,70,0.85)', 1.6);
    coinIcon(ctx, x - w + 20, y + 19, 10);
    g.setColor(rgb(255, 222, 110)); g.drawString(s, x - w + 38, y + 26);
  }
  function lockIcon(ctx, x, y, s) {
    ctx.fillStyle = '#d8dde8'; ctx.strokeStyle = '#d8dde8'; ctx.lineWidth = s * 0.22;
    ctx.beginPath(); ctx.arc(x, y - s * 0.35, s * 0.42, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - s * 0.62, y - s * 0.35, s * 1.24, s * 0.95, s * 0.15); ctx.fill();
    ctx.fillStyle = '#2a2f3c'; ctx.fillRect(x - s * 0.08, y - s * 0.05, s * 0.16, s * 0.35);
  }
  function pips(ctx, x, y, n, max, color, size) {
    const s = size || 7;
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < n ? color : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      const cx = x + i * (s * 1.6) + s / 2;
      ctx.moveTo(cx, y - s / 2); ctx.lineTo(cx + s / 2, y); ctx.lineTo(cx, y + s / 2); ctx.lineTo(cx - s / 2, y); ctx.closePath(); ctx.fill();
    }
  }
  /** Taste für Kämpfer Nr. i (0-basiert): 1–9, dann 0. */
  const heroKey = (i) => 'Digit' + ((i + 1) % 10);
  const heroKeyLabel = (i) => String((i + 1) % 10);
  // Nach Welten sortiert: Gewölbe (2 Seiten), Lava-Welt (1), Welt der Toten (1) – je 7 pro Seite
  const ENEMY_IDS = ['SLIME', 'ELDER_SLIME', 'BOMBER', 'BAT', 'SPIDER', 'MUSHROOM', 'SKELETON_ARCHER', 'BERSERKER', 'SHIELD_KNIGHT',
    'GOLEM', 'NECROMANCER', 'FROST_MAGE', 'WRAITH', 'BOSS_MALAKOR',
    'BOAR', 'BEE', 'GOBLIN', 'PIXIE', 'TREANT', 'MOSS_TROLL', 'BOSS_ELDORAN',
    'LAVA_SLIME', 'SALAMANDER', 'FIRE_SKULL', 'IMP', 'MAGMA_GOLEM', 'ASH_PRIEST', 'BOSS_IGNAR',
    'RAT', 'BOOK', 'POLTERGEIST', 'MIMIC', 'GARGOYLE', 'ARMOR', 'BOSS_VAROS',
    'ZOMBIE', 'GHOUL', 'WISP', 'BONE_MAGE', 'BANSHEE', 'GRAVE_KNIGHT', 'BOSS_MORWEN'];
  CH.ENEMY_IDS = ENEMY_IDS;
  /** Rahmen je nach Seltenheit: Farbe, bei Episch ein Leuchten, bei Legendär zusätzlich ein wandernder Glanz. */
  function rarityFrame(ctx, r, id, t, selected) {
    const rr = M().rarity(id), c = M().RARITY_COLOR[rr];
    const lvl = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 }[rr] || 0;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.clip();
    if (lvl >= 1) {
      const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      gr.addColorStop(0, c.withAlpha(0.05 + 0.06 * lvl).css); gr.addColorStop(1, c.withAlpha(0).css);
      ctx.fillStyle = gr; ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    if (lvl >= 3) {
      // wandernder Glanzstreifen in Pixel-Stufen
      const ph = ((t * 0.45) % 1.6) - 0.3, x = r.x + ph * (r.w + r.h);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = c.withAlpha(0.10 - i * 0.03).css;
        ctx.beginPath(); ctx.moveTo(x + i * 8, r.y); ctx.lineTo(x + i * 8 + 10, r.y); ctx.lineTo(x + i * 8 + 10 - r.h, r.y + r.h); ctx.lineTo(x + i * 8 - r.h, r.y + r.h); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    if (!selected && lvl >= 1) {
      ctx.strokeStyle = c.withAlpha(0.35 + 0.15 * lvl + (lvl >= 3 ? 0.15 * Math.sin(t * 3) : 0)).css; ctx.lineWidth = lvl >= 2 ? 2 : 1.4;
      ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 10); ctx.stroke();
    }
    if (lvl >= 2) {
      // kleine Edelsteine in den Ecken
      ctx.fillStyle = c.css;
      for (const [x, y] of [[r.x + 3, r.y + r.h - 7], [r.x + r.w - 7, r.y + r.h - 7]]) ctx.fillRect(x, y, 4, 4);
      if (lvl >= 3) { ctx.fillStyle = '#fff6d0'; for (const [x, y] of [[r.x + 4, r.y + r.h - 6], [r.x + r.w - 6, r.y + r.h - 6]]) ctx.fillRect(x, y, 1, 1); }
    }
  }
  function rarityTag(g, x, y, id, align) {
    const r = M().rarity(id);
    const c = M().RARITY_COLOR[r];
    const label = I().t('rarity.' + r);
    g.setFont(10, true);
    const w = g.stringWidth(label) + 12;
    const bx = align === 'right' ? x - w : x;
    box(g.ctx, bx, y, w, 16, 5, c.withAlpha(0.18).css, c.css, 1);
    g.setColor(c); g.drawString(label, bx + 6, y + 12);
  }
  /** Gebaute Heldenklasse mit anderer Farbe (für Farb-Vorschau). */
  function withSkin(hc, skin) {
    const o = Object.create(hc);
    if (skin.primary) { o.primaryColor = skin.primary; o.accentColor = skin.accent; } else {
      o.primaryColor = hc.baseClass.primaryColor; o.accentColor = hc.baseClass.accentColor;
    }
    o.skinId = skin.id; o.skinFx = skin.fx || null; o.skinExtra = skin.extra || null;
    return o;
  }
  function gearIcon(ctx, kind, x, y, c) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (kind) {
      case 'sword':
        ctx.beginPath(); ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-2, 9); ctx.stroke(); break;
      case 'shield':
        ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, -7); ctx.lineTo(8, 3); ctx.quadraticCurveTo(0, 12, -8, 3); ctx.lineTo(-9, -7); ctx.closePath(); ctx.stroke(); break;
      case 'boot':
        ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(-5, 6); ctx.lineTo(9, 6); ctx.lineTo(9, 2); ctx.lineTo(2, 0); ctx.lineTo(2, -10); ctx.stroke(); break;
      case 'gem':
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, -2); ctx.lineTo(0, 10); ctx.lineTo(-8, -2); ctx.closePath(); ctx.fill(); break;
      case 'haste':
        for (const o of [-5, 2]) { ctx.beginPath(); ctx.moveTo(o, -8); ctx.lineTo(o + 6, 0); ctx.lineTo(o, 8); ctx.stroke(); }
        break;
      case 'reach':
        ctx.beginPath(); ctx.arc(-4, 6, 13, -1.4, -0.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(-4, 6, 7, -1.4, -0.1); ctx.stroke();
        break;
      default:
        ctx.beginPath(); ctx.arc(0, 2, 8, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, -11); ctx.lineTo(-4, -11); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Hauptmenü
  // -------------------------------------------------------------------------
  class MenuState {
    constructor(sm, ctx) {
      this.sm = sm; this.ctx = ctx;
      const meta = ctx.saveManager.meta;
      this.selectedId = meta.lastHero || 'VANGUARD';
      if (!M().isUnlocked(meta, this.selectedId)) this.selectedId = M().firstUnlocked(meta);
      this.selectedDifficulty = CH.Difficulty.NORMAL;
      this.seedText = '';
      this.seedFocused = false;
      this.animTime = 0;
      this.classCards = CH.HERO_CLASSES.map((_, i) => rect(28 + i * 123, 196, 116, 168));
      this.diffButtons = [rect(120, 425, 160, 40), rect(292, 425, 160, 40), rect(464, 425, 160, 40)];
      this.seedBox = rect(690, 425, 470, 40);
      this.shopBtn = rect(64, 505, 170, 50);
      this.worldBtn = rect(246, 505, 250, 50);
      this.startBtn = rect(508, 505, 270, 50);
      this.waveBtn = rect(790, 505, 250, 50);
      this.lexBtn = rect(1052, 505, 164, 50);
      this.highscoreBtn = rect(130, 575, 240, 42);
      this.statsBtn = rect(382, 575, 170, 42);
      this.helpBtn = rect(564, 575, 230, 42);
      this.langBtn = rect(806, 575, 170, 42);
      this.fullscreenBtn = rect(988, 575, 162, 42);
      this.starterChecked = false;
    }
    get meta() { return this.ctx.saveManager.meta; }
    get selectedClass() { return CH.HeroClass[this.selectedId]; }
    click() { this.ctx.eventBus.publish('UiClick'); }

    selectHero(id) {
      if (M().isUnlocked(this.meta, id)) { this.selectedId = id; this.click(); }
      else { this.click(); this.sm.push(new ShopState(this.sm, this.ctx, id)); }
    }

    update(dt, input) {
      this.animTime += dt;
      if (!this.starterChecked) {
        this.starterChecked = true;
        if (!this.meta.starterPicked) { this.sm.push(new StarterState(this.sm, this.ctx, this)); return; }
      }
      if (!M().isUnlocked(this.meta, this.selectedId)) this.selectedId = M().firstUnlocked(this.meta);
      if (input.wasMousePressed(B1)) this.seedFocused = U.isHovered(this.seedBox, input);
      if (this.seedFocused) {
        let ch;
        while ((ch = input.pollTypedChar()) !== null) {
          if (ch === '\b') this.seedText = this.seedText.slice(0, -1);
          else if (ch === '\n' || ch === '\r') this.seedFocused = false;
          else if (/^[\p{L}\p{N}_-]$/u.test(ch) && this.seedText.length < 20) this.seedText += ch;
        }
        if (input.wasKeyPressed('Escape')) this.seedFocused = false;
        return;
      }
      input.clearTypedChars();

      CH.HERO_CLASSES.forEach((hc, i) => { if (input.wasKeyPressed(heroKey(i))) this.selectHero(hc.id); });
      if (input.wasKeyPressed('KeyL')) this.toggleLanguage();
      if (input.wasKeyPressed('KeyM')) this.toggleMute();
      if (input.wasKeyPressed('KeyB')) { this.click(); this.sm.push(new ShopState(this.sm, this.ctx, this.selectedId)); return; }
      if (input.wasKeyPressed('KeyW') || U.isClicked(this.worldBtn, input)) { this.click(); this.sm.push(new WorldSelectState(this.sm, this.ctx)); return; }
      if (input.wasKeyPressed('F11')) this.ctx.toggleFullscreen();

      CH.HERO_CLASSES.forEach((hc, i) => { if (U.isClicked(this.classCards[i], input)) this.selectHero(hc.id); });
      CH.DIFFICULTIES.forEach((d, i) => { if (U.isClicked(this.diffButtons[i], input)) { this.selectedDifficulty = d; this.click(); } });

      if (U.isClicked(this.startBtn, input) || input.wasKeyPressed('Enter')) this.startNewRun();
      else if (U.isClicked(this.waveBtn, input) || input.wasKeyPressed('KeyV')) this.startNewRun('WAVES');
      else if (U.isClicked(this.lexBtn, input) || input.wasKeyPressed('KeyX')) { this.click(); this.sm.push(new LexiconState(this.sm, this.ctx)); }
      else if (U.isClicked(this.shopBtn, input)) { this.click(); this.sm.push(new ShopState(this.sm, this.ctx, this.selectedId)); }
      else if (U.isClicked(this.highscoreBtn, input)) { this.click(); this.sm.push(new HighscoreState(this.sm, this.ctx)); }
      else if (U.isClicked(this.statsBtn, input)) { this.click(); this.sm.push(new StatsState(this.sm, this.ctx)); }
      else if (U.isClicked(this.helpBtn, input)) { this.click(); this.sm.push(new HelpState(this.sm, this.ctx)); }
      else if (U.isClicked(this.langBtn, input)) this.toggleLanguage();
      else if (U.isClicked(this.fullscreenBtn, input)) { this.click(); this.ctx.toggleFullscreen(); }
    }

    toggleLanguage() { I().toggle(); this.ctx.saveManager.setLanguage(I().lang); this.click(); }
    toggleMute() { this.ctx.sound.toggleMute(); this.ctx.saveManager.setMuted(this.ctx.sound.isMuted()); }

    startNewRun(mode) {
      if (!M().isUnlocked(this.meta, this.selectedId)) return;
      const seed = CH.SeededRandom.parseSeed(this.seedText);
      this.click();
      const save = this.ctx.saveManager;
      save.meta.lastHero = this.selectedId; save.save();
      const hero = M().buildHero(save, this.selectedId);
      const wid = M().isWorldUnlocked(save.meta, save.meta.lastWorld) ? save.meta.lastWorld : 1;
      const s = new CH.GameSession(hero, this.selectedDifficulty, seed, this.ctx.eventBus, save, wid, mode);
      this.sm.push(new PlayingState(this.sm, this.ctx, s));
    }

    render(g, input) {
      bgGradient(g, rgb(11, 13, 24), rgb(20, 14, 34));
      for (let i = 0; i < 36; i++) {
        const px = ((i * 197.3 + this.animTime * (12 + (i % 5) * 6)) % (W + 40)) - 20;
        const py = (((i * 113.7 - this.animTime * (16 + (i % 4) * 5)) % H) + H) % H;
        g.setColor(rgb(120, 175, 255, 35 + (i % 4) * 20));
        g.fillOval(px, py, 4, 4);
      }
      U.drawCentered(g, 'CHRONOS', W / 2, 78, 54, true, rgb(235, 242, 255));
      U.drawCentered(g, "AETHELGARD'S DESCENT  •  " + I().t('subtitle'), W / 2, 112, 16, true, rgb(126, 204, 255));
      coinsBadge(g, W - 40, 24, this.meta.coins);

      g.setFont(15, true); g.setColor(rgb(195, 208, 232)); g.drawString(I().t('menu.select_class'), 30, 186);
      CH.HERO_CLASSES.forEach((hc, i) => this.classCard(g, this.classCards[i], hc, heroKeyLabel(i), hc.id === this.selectedId, U.isHovered(this.classCards[i], input)));
      const sel = this.selectedClass;
      U.drawCentered(g, sel.description(), W / 2, 380, 13, false, rgb(190, 202, 226));
      U.drawCentered(g, I().t('special') + ': ' + I().t('class.' + sel.id + '.special'), W / 2, 397, 12, true, rgb(255, 210, 100));

      g.setFont(14, true); g.setColor(rgb(195, 208, 232)); g.drawString(I().t('menu.difficulty'), 120, 419);
      CH.DIFFICULTIES.forEach((d, i) => {
        const r = this.diffButtons[i], active = d === this.selectedDifficulty, hov = U.isHovered(r, input);
        g.setColor(active ? rgb(48, 72, 118) : (hov ? rgb(32, 38, 60) : rgb(20, 24, 38)));
        g.fillRoundRect(r.x, r.y, r.w, r.h, 8);
        g.setColor(active ? rgb(110, 215, 255) : rgb(75, 92, 128)); g.setStroke(active ? 2.2 : 1.3);
        g.drawRoundRect(r.x, r.y, r.w, r.h, 8);
        U.drawCentered(g, I().t('diff.' + d.name), r.x + r.w / 2, r.y + 25, 14, true, active ? Color.WHITE : rgb(188, 200, 224));
      });

      const sb = this.seedBox;
      g.setFont(14, true); g.setColor(rgb(195, 208, 232)); g.drawString(I().t('menu.seed'), sb.x, 419);
      g.setColor(this.seedFocused ? rgb(32, 42, 68) : rgb(20, 24, 38)); g.fillRoundRect(sb.x, sb.y, sb.w, sb.h, 8);
      g.setColor(this.seedFocused ? rgb(110, 225, 255) : rgb(75, 92, 128)); g.setStroke(this.seedFocused ? 2.2 : 1.3);
      g.drawRoundRect(sb.x, sb.y, sb.w, sb.h, 8);
      g.setFont(15, true, true);
      const cursor = (this.seedFocused && Math.trunc(this.animTime * 2) % 2 === 0) ? '_' : '';
      if (!this.seedText) {
        g.setColor(rgb(118, 130, 158)); g.drawString(this.seedFocused ? cursor : I().t('menu.seed_hint'), sb.x + 14, sb.y + 25);
      } else {
        g.setColor(Color.WHITE); g.drawString(this.seedText + cursor, sb.x + 14, sb.y + 25);
      }

      U.drawButton(g, this.shopBtn, I().t('menu.shop') + ' [B]', U.isHovered(this.shopBtn, input), rgb(255, 205, 70));
      coinIcon(g.ctx, this.shopBtn.x + 26, this.shopBtn.y + 25, 8);
      U.drawButton(g, this.startBtn, I().t('menu.start'), U.isHovered(this.startBtn, input), sel.accentColor);
      {
        const w = CH.worldById(this.meta.lastWorld || 1);
        U.drawButton(g, this.worldBtn, `${I().t('world.' + w.key)} [W]`, U.isHovered(this.worldBtn, input), w.color);
        txt(g, I().t('world.label'), this.worldBtn.x + this.worldBtn.w / 2, this.worldBtn.y - 6, 11, true, rgb(160, 175, 205), 'center');
      }
      {
        const bw = (this.meta.bestWave || {})[this.meta.lastWorld || 1] || 0;
        U.drawButton(g, this.waveBtn, I().t('wave.mode') + ' [V]', U.isHovered(this.waveBtn, input), rgb(255, 120, 90));
        txt(g, I().t('wave.best') + ': ' + I().t('wave.wave') + ' ' + bw, this.waveBtn.x + this.waveBtn.w / 2, this.waveBtn.y - 6, 11, true, rgb(255, 170, 140), 'center');
      }
      U.drawButton(g, this.lexBtn, I().t('menu.lexicon') + ' [X]', U.isHovered(this.lexBtn, input), rgb(140, 205, 255));
      U.drawButton(g, this.highscoreBtn, I().t('menu.highscores'), U.isHovered(this.highscoreBtn, input), rgb(255, 206, 78));
      U.drawButton(g, this.statsBtn, I().t('menu.stats'), U.isHovered(this.statsBtn, input), rgb(255, 150, 90));
      U.drawButton(g, this.helpBtn, I().t('menu.help'), U.isHovered(this.helpBtn, input), rgb(120, 210, 255));
      U.drawButton(g, this.langBtn, I().t('menu.language'), U.isHovered(this.langBtn, input), rgb(145, 235, 180));
      U.drawButton(g, this.fullscreenBtn, I().t('menu.fullscreen'), U.isHovered(this.fullscreenBtn, input), rgb(255, 105, 115));
      U.drawCentered(g, I().t('menu.hint') + '   |   B: Shop   |   W: ' + I().t('world.label') + '   |   V: ' + I().t('wave.mode') + '   |   X: ' + I().t('menu.lexicon'), W / 2, 665, 13, false, rgb(148, 162, 192));
      U.drawCentered(g, `v${Config.VERSION}  •  K Mujkanovic  •  c1llsh0t`, W / 2, 700, 11, false, rgb(90, 100, 128));
    }

    classCard(g, r, hc, num, selected, hovered) {
      const ctx = g.ctx, meta = this.meta;
      const unlocked = M().isUnlocked(meta, hc.id);
      const built = M().buildHero(this.ctx.saveManager, hc.id);
      box(ctx, r.x, r.y, r.w, r.h, 10, selected ? 'rgb(28,36,62)' : (hovered ? 'rgb(24,28,48)' : 'rgb(16,20,34)'),
        selected ? built.accentColor.css : 'rgb(68,84,120)', selected ? 2.6 : 1.4);
      rarityFrame(ctx, r, hc.id, this.animTime, selected);
      const cx = r.x + r.w / 2;
      ctx.save(); ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.clip();
      CH.drawHeroPreview(ctx, built, cx, r.y + 72, 1.25, this.animTime, selected ? this.animTime * 1.5 : 0.3);
      ctx.restore();
      rarityTag(g, r.x + 6, r.y + 6, hc.id);
      txt(g, num, r.x + r.w - 8, r.y + 18, 12, true, rgb(140, 155, 185), 'right');
      g.setFont(13, true);
      const nm = hc.displayName();
      const ns = g.stringWidth(nm) > r.w - 8 ? 11 : 13;
      txt(g, nm, cx, r.y + 102, ns, true, unlocked ? Color.WHITE : rgb(150, 158, 175), 'center');
      if (unlocked) {
        const lv = M().heroLevel(meta, hc.id);
        const lw = txt(g, `${I().t('shop.level')} ${lv}`, cx - 46, r.y + 120, 10, true, rgb(255, 215, 110));
        pips(ctx, cx - 42 + lw, r.y + 116, lv, M().MAX_HERO_LEVEL, '#ffd25a', 5);
        g.setFont(10, true);
        U.wrapText(g, hc.role(), r.w - 10).slice(0, 2).forEach((line, k) => txt(g, line, cx, r.y + 137 + k * 12, 10, true, built.accentColor, 'center'));
        txt(g, `HP ${Math.trunc(built.baseHp)}  ATK ${Math.round(built.baseDamage)}`, cx, r.y + r.h - 8, 9, true, rgb(165, 220, 255), 'center');
      } else {
        box(ctx, r.x, r.y, r.w, r.h, 10, 'rgba(6,8,14,0.55)');
        lockIcon(ctx, cx, r.y + 56, 18);
        coinIcon(ctx, cx - 22, r.y + 126, 8);
        txt(g, String(M().heroPrice(hc.id)), cx - 10, r.y + 131, 15, true, rgb(255, 222, 110));
        g.setFont(9, true);
        const ll = U.wrapText(g, I().t('menu.locked'), r.w - 10).slice(0, 2);
        ll.forEach((line, k) => txt(g, line, cx, r.y + r.h - 8 - (ll.length - 1 - k) * 11, 9, true, rgb(200, 208, 225), 'center'));
      }
    }
  }
  CH.MenuState = MenuState;

  // -------------------------------------------------------------------------
  // Weltauswahl: Chronos-Gewölbe, Lava-Welt, Welt der Toten
  // -------------------------------------------------------------------------
  class WorldSelectState {
    constructor(sm, ctx) {
      this.sm = sm; this.ctx = ctx; this.t = 0; this.age = 0;
      this.cards = CH.WORLDS.map((_, i) => rect(22 + i * 248, 120, 238, 478));
      this.backBtn = rect(36, 640, 200, 48);
      this.msg = null; this.msgT = 0;
    }
    get save() { return this.ctx.saveManager; }
    pick(w) {
      const meta = this.save.meta;
      if (!M().isWorldUnlocked(meta, w.id)) {
        const r = M().buyWorld(this.save, w.id);
        this.ctx.eventBus.publish('UiClick');
        if (r === 'nogold') { this.msg = I().t('shop.no_gold'); this.msgT = 1.6; return; }
        if (r === 'locked') { this.msg = I().t('world.need_prev'); this.msgT = 1.8; return; }
        if (r !== 'ok') return;
        this.ctx.eventBus.publish('LevelUp', {});
      }
      meta.lastWorld = w.id; this.save.save();
      this.ctx.eventBus.publish('UiClick');
      this.sm.pop();
    }
    update(dt, input) {
      this.t += dt; this.age += dt;
      if (this.msgT > 0) this.msgT -= dt;
      if (this.age < 0.15) return;
      if (input.wasKeyPressed('Escape') || U.isClicked(this.backBtn, input)) { this.ctx.eventBus.publish('UiClick'); this.sm.pop(); return; }
      CH.WORLDS.forEach((w, i) => { if (U.isClicked(this.cards[i], input) || input.wasKeyPressed('Digit' + (i + 1))) this.pick(w); });
    }
    render(g, input) {
      const ctx = g.ctx, meta = this.save.meta;
      bgGradient(g, rgb(11, 13, 24), rgb(20, 14, 34));
      U.drawCentered(g, I().t('world.title'), W / 2, 64, 34, true, rgb(255, 220, 120));
      U.drawCentered(g, I().t('world.sub'), W / 2, 94, 14, false, rgb(190, 202, 226));
      coinsBadge(g, W - 40, 24, meta.coins);
      CH.WORLDS.forEach((w, i) => {
        const r = this.cards[i], hov = U.isHovered(r, input);
        const open = M().isWorldUnlocked(meta, w.id), active = (meta.lastWorld || 1) === w.id;
        const c = w.color;
        box(ctx, r.x, r.y, r.w, r.h, 12, hov ? 'rgb(26,30,50)' : 'rgb(16,20,34)', active ? 'rgb(120,235,140)' : c.withAlpha(open ? 0.85 : 0.4).css, active ? 3 : 2);
        // Szene: Boden im Welt-Farbton, Boss in der Mitte, Monster drumherum
        const sx = r.x + 10, sy = r.y + 60, sw = r.w - 20, shh = 210;
        ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, shh); ctx.clip();
        const th = CH.themeColors ? CH.themeColors((w.id - 1) * 10 + 1) : null;
        ctx.fillStyle = th ? `rgb(${th.floor.join(',')})` : '#202030'; ctx.fillRect(sx, sy, sw, shh);
        for (let yy = 0; yy < shh; yy += 22) for (let xx = (yy / 22) % 2 ? -11 : 0; xx < sw; xx += 22) {
          ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(sx + xx, sy + yy, 22, 1); ctx.fillRect(sx + xx, sy + yy, 1, 22);
        }
        ctx.fillStyle = th ? `rgb(${th.wallTop.join(',')})` : '#303040'; ctx.fillRect(sx, sy, sw, 26);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(sx, sy + 26, sw, 4);
        const g2 = ctx.createRadialGradient(sx + sw / 2, sy + shh * 0.6, 10, sx + sw / 2, sy + shh * 0.6, sw * 0.6);
        g2.addColorStop(0, c.withAlpha(0.22).css); g2.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = g2; ctx.fillRect(sx, sy, sw, shh);
        const mons = w.enemies.slice(0, 4);
        mons.forEach((id, k) => CH.drawEnemyPreview(ctx, id, sx + 30 + k * ((sw - 60) / 3), sy + (k % 2 ? 186 : 166), 0.85, this.t + k));
        CH.drawEnemyPreview(ctx, w.boss, sx + sw / 2, sy + 116, 0.85, this.t);
        ctx.restore();
        if (!open) { ctx.fillStyle = 'rgba(6,8,14,0.55)'; ctx.fillRect(sx, sy, sw, shh); lockIcon(ctx, sx + sw / 2, sy + shh / 2, 22); }
        txt(g, `[${i + 1}] ${I().t('world.' + w.key)}`, r.x + r.w / 2, r.y + 40, 17, true, c, 'center');
        g.setFont(12, false);
        let ly = r.y + 292;
        for (const line of U.wrapText(g, I().t('world.' + w.key + '.desc'), r.w - 24).slice(0, 4)) { txt(g, line, r.x + r.w / 2, ly, 12, false, rgb(205, 216, 238), 'center'); ly += 16; }
        g.setFont(13, true);
        const bn = I().t('enemy.' + w.boss).split(',')[0];
        txt(g, `${I().t('world.boss')}: ${bn}`, r.x + r.w / 2, r.y + 366, 13, true, rgb(255, 120, 120), 'center');
        const w1 = CH.worldById(1), diffTxt = w.id === 1 ? I().t('world.normal') : `${I().t('world.harder')}: HP ×${(w.hpMult / w1.hpMult).toFixed(2)}, ${I().t('world.dmg')} ×${(w.dmgMult / w1.dmgMult).toFixed(2)}`;
        txt(g, diffTxt, r.x + r.w / 2, r.y + 390, 12, true, rgb(255, 190, 120), 'center');
        txt(g, `${I().t('world.gold')} ×${w.reward}`, r.x + r.w / 2, r.y + 410, 12, true, rgb(255, 222, 110), 'center');
        if (active) txt(g, I().t('world.chosen'), r.x + r.w / 2, r.y + r.h - 18, 16, true, rgb(120, 235, 140), 'center');
        else if (open) txt(g, I().t('world.choose'), r.x + r.w / 2, r.y + r.h - 18, 15, true, rgb(200, 212, 235), 'center');
        else {
          txt(g, I().t('world.unlock_win').replace('%s', I().t('world.' + CH.worldById(w.id - 1).key)), r.x + r.w / 2, r.y + r.h - 34, 12, true, rgb(200, 208, 225), 'center');
          g.setFont(14, true);
          const bt = `${I().t('world.or_buy')} ${w.price}`, bw = g.stringWidth(bt);
          txt(g, bt, r.x + r.w / 2 + 10, r.y + r.h - 11, 14, true, meta.coins >= w.price ? rgb(255, 222, 110) : rgb(255, 120, 120), 'center');
          coinIcon(ctx, r.x + r.w / 2 + 10 - bw / 2 - 14, r.y + r.h - 16, 8);
        }
      });
      U.drawButton(g, this.backBtn, I().t('hs.back'), U.isHovered(this.backBtn, input), rgb(200, 212, 235));
      if (this.msgT > 0 && this.msg) U.drawCentered(g, this.msg, W / 2, 620, 16, true, rgb(255, 120, 120));
    }
  }
  CH.WorldSelectState = WorldSelectState;

  // -------------------------------------------------------------------------
  // Startauswahl: einen gewöhnlichen Kämpfer gratis wählen
  // -------------------------------------------------------------------------
  class StarterState {
    constructor(sm, ctx, menu) {
      this.sm = sm; this.ctx = ctx; this.menu = menu; this.t = 0;
      this.ids = CH.HERO_CLASSES.filter(h => M().rarity(h.id) === 'COMMON').map(h => h.id);
      this.cards = this.ids.map((_, i) => rect(130 + i * 350, 200, 320, 380));
      this.btns = this.cards.map(c => rect(c.x + 30, c.y + c.h - 62, c.w - 60, 44));
    }
    update(dt, input) {
      this.t += dt;
      this.ids.forEach((id, i) => {
        if (U.isClicked(this.btns[i], input) || U.isClicked(this.cards[i], input) || input.wasKeyPressed('Digit' + (i + 1))) {
          if (M().pickStarter(this.ctx.saveManager, id)) {
            this.ctx.eventBus.publish('UiClick');
            this.menu.selectedId = id;
            this.sm.pop();
          }
        }
      });
    }
    render(g, input) {
      const ctx = g.ctx;
      bgGradient(g, rgb(10, 14, 30), rgb(22, 12, 36));
      U.drawCentered(g, I().t('starter.title'), W / 2, 110, 32, true, rgb(120, 195, 255));
      U.drawCentered(g, I().t('starter.sub'), W / 2, 148, 15, false, rgb(195, 205, 228));
      this.ids.forEach((id, i) => {
        const r = this.cards[i], hov = U.isHovered(r, input);
        const hc = CH.HeroClass[id];
        box(ctx, r.x, r.y, r.w, r.h, 16, hov ? 'rgb(28,36,64)' : 'rgb(18,22,40)', hov ? hc.accentColor.css : 'rgba(90,170,255,0.6)', hov ? 2.6 : 1.6);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(r.x + r.w / 2, r.y + 110, 4, r.x + r.w / 2, r.y + 110, 110);
        gr.addColorStop(0, hc.accentColor.withAlpha(0.25).css); gr.addColorStop(1, hc.accentColor.withAlpha(0).css);
        ctx.fillStyle = gr; ctx.fillRect(r.x, r.y, r.w, 230);
        ctx.restore();
        CH.drawHeroPreview(ctx, hc, r.x + r.w / 2, r.y + 150, 2.4, this.t, this.t * (hov ? 2 : 0.6));
        rarityTag(g, r.x + 14, r.y + 14, id);
        txt(g, hc.displayName(), r.x + r.w / 2, r.y + 210, 24, true, Color.WHITE, 'center');
        txt(g, hc.role(), r.x + r.w / 2, r.y + 234, 13, true, hc.accentColor, 'center');
        g.setFont(13, false); g.setColor(rgb(195, 206, 228));
        let ly = r.y + 262;
        for (const line of U.wrapText(g, hc.description(), r.w - 40)) { g.drawString(line, r.x + 20, ly); ly += 18; }
        U.drawButton(g, this.btns[i], `[${i + 1}] ${I().t('starter.pick')}`, U.isHovered(this.btns[i], input) || hov, hc.accentColor);
      });
    }
  }
  CH.StarterState = StarterState;

  // -------------------------------------------------------------------------
  // Shop: Kämpfer kaufen, verbessern, Ausrüstung, Farben, Zurücksetzen
  // -------------------------------------------------------------------------
  class ShopState {
    constructor(sm, ctx, heroId) {
      this.sm = sm; this.ctx = ctx; this.t = 0;
      this.sel = heroId && CH.HeroClass[heroId] ? heroId : 'VANGUARD';
      this.rows = CH.HERO_CLASSES.map((_, i) => rect(36, 88 + i * 55, 350, 50));
      this.mainBtn = rect(720, 266, 300, 44);
      this.playBtn = rect(1032, 266, 196, 44);
      this.gearBoxes = M().GEAR.map((_, i) => rect(412 + i * 118, 352, 110, 136));
      this.skinBoxes = [0, 1, 2, 3, 4, 5].map(i => rect(412 + i * 138, 520, 128, 112));
      this.backBtn = rect(36, 652, 200, 46);
      this.resetBtn = rect(1000, 652, 240, 46);
      this.confirmYes = rect(420, 400, 210, 48);
      this.confirmNo = rect(650, 400, 210, 48);
      this.confirm = false;
      this.msg = null; this.msgT = 0; this.msgGood = true;
    }
    get save() { return this.ctx.saveManager; }
    get meta() { return this.ctx.saveManager.meta; }
    note(text, good) { this.msg = text; this.msgT = 2.2; this.msgGood = good; }
    click() { this.ctx.eventBus.publish('UiClick'); }

    update(dt, input) {
      this.t += dt;
      if (this.msgT > 0) this.msgT -= dt;
      if (this.confirm) {
        if (U.isClicked(this.confirmYes, input)) {
          this.save.resetProgress(); this.confirm = false; this.click();
          this.sel = 'VANGUARD';
          this.sm.replaceAll(new MenuState(this.sm, this.ctx));
        } else if (U.isClicked(this.confirmNo, input) || input.wasKeyPressed('Escape')) { this.confirm = false; this.click(); }
        return;
      }
      if (U.isClicked(this.backBtn, input) || input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyB')) {
        this.click(); this.sm.pop(); return;
      }
      if (U.isClicked(this.resetBtn, input)) { this.confirm = true; this.click(); return; }
      CH.HERO_CLASSES.forEach((hc, i) => {
        if (U.isClicked(this.rows[i], input) || input.wasKeyPressed(heroKey(i))) { this.sel = hc.id; this.click(); }
      });
      const id = this.sel, meta = this.meta;
      const unlocked = M().isUnlocked(meta, id);
      if (U.isClicked(this.mainBtn, input)) {
        if (!unlocked) {
          if (M().buyHero(this.save, id)) { this.note(I().t('shop.bought'), true); this.ctx.eventBus.publish('LevelUp', {}); }
          else this.note(I().t('shop.no_gold'), false);
        } else if (M().levelCost(meta, id) != null) {
          if (M().upgradeHero(this.save, id)) { this.note(I().t('shop.upgraded'), true); this.ctx.eventBus.publish('LevelUp', {}); }
          else this.note(I().t('shop.no_gold'), false);
        }
        this.click();
      }
      if (unlocked && U.isClicked(this.playBtn, input)) {
        this.click();
        const menu = this.sm.belowTop();
        if (menu && menu instanceof MenuState) menu.selectedId = id;
        this.meta.lastHero = id; this.save.save();
        this.sm.pop();
        return;
      }
      M().GEAR.forEach((gear, i) => {
        if (!U.isClicked(this.gearBoxes[i], input)) return;
        this.click();
        if (!unlocked) { this.note(I().t('shop.locked_first'), false); return; }
        if (M().gearCost(meta, id, gear.id) == null) return;
        if (M().upgradeGear(this.save, id, gear.id)) this.note(I().t('shop.upgraded'), true);
        else this.note(I().t('shop.no_gold'), false);
      });
      M().skinsFor(id).forEach((skin, i) => {
        if (!U.isClicked(this.skinBoxes[i], input)) return;
        this.click();
        const r = M().buyOrSelectSkin(this.save, id, skin.id);
        if (r === 'locked') this.note(I().t('shop.locked_first'), false);
        else if (r === 'nogold') this.note(I().t('shop.no_gold'), false);
      });
    }

    render(g, input) {
      const ctx = g.ctx, meta = this.meta, id = this.sel;
      const base = CH.HeroClass[id];
      const unlocked = M().isUnlocked(meta, id);
      const built = M().buildHero(this.save, id);
      bgGradient(g, rgb(12, 14, 26), rgb(24, 16, 30));
      txt(g, I().t('shop.title'), W / 2, 58, 34, true, rgb(255, 210, 90), 'center');
      coinsBadge(g, W - 40, 26, meta.coins);
      txt(g, I().t('shop.fighters'), 40, 78, 13, true, rgb(175, 190, 220));

      // Kämpferliste
      CH.HERO_CLASSES.forEach((hc, i) => {
        const r = this.rows[i], s = hc.id === id, hov = U.isHovered(r, input);
        const owned = M().isUnlocked(meta, hc.id);
        const b = M().buildHero(this.save, hc.id);
        box(ctx, r.x, r.y, r.w, r.h, 9, s ? 'rgb(30,38,66)' : hov ? 'rgb(24,28,48)' : 'rgb(16,20,34)', s ? b.accentColor.css : 'rgb(60,74,108)', s ? 2.4 : 1.2);
        rarityFrame(ctx, r, hc.id, this.t + i * 0.3, s);
        ctx.save(); ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 9); ctx.clip();
        CH.drawHeroPreview(ctx, b, r.x + 30, r.y + 40, 0.82, this.t, s ? this.t * 1.5 : 0.3);
        ctx.restore();
        txt(g, `[${heroKeyLabel(i)}] ${hc.displayName()}`, r.x + 60, r.y + 21, 14, true, owned ? Color.WHITE : rgb(150, 158, 175));
        rarityTag(g, r.x + r.w - 8, r.y + 7, hc.id, 'right');
        if (owned) {
          const lw = txt(g, `${I().t('shop.level')} ${M().heroLevel(meta, hc.id)} / ${M().MAX_HERO_LEVEL}`, r.x + 60, r.y + 40, 11, true, rgb(255, 215, 110));
          pips(ctx, r.x + 68 + lw, r.y + 36, M().heroLevel(meta, hc.id), M().MAX_HERO_LEVEL, '#ffd25a', 6);
        } else {
          lockIcon(ctx, r.x + 66, r.y + 38, 10);
          coinIcon(ctx, r.x + 86, r.y + 36, 6);
          txt(g, String(M().heroPrice(hc.id)), r.x + 96, r.y + 41, 12, true, rgb(255, 222, 110));
        }
      });

      // Detail-Bereich
      box(ctx, 400, 88, 840, 552, 14, 'rgba(16,20,36,0.9)', 'rgba(90,110,155,0.6)', 1.4);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(500, 190, 4, 500, 190, 110);
      gr.addColorStop(0, built.accentColor.withAlpha(0.22).css); gr.addColorStop(1, built.accentColor.withAlpha(0).css);
      ctx.fillStyle = gr; ctx.fillRect(390, 80, 220, 220);
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(404, 92, 208, 180); ctx.clip();
      CH.drawHeroPreview(ctx, built, 505, 214, 2.5, this.t, this.t * 0.9);
      ctx.restore();
      txt(g, base.displayName(), 620, 132, 28, true, Color.WHITE);
      rarityTag(g, 620, 142, id);
      txt(g, base.role(), 700, 155, 13, true, built.accentColor);
      g.setFont(12, false); g.setColor(rgb(190, 200, 222));
      let dy = 180;
      for (const line of U.wrapText(g, base.description(), 600)) { g.drawString(line, 620, dy); dy += 16; }
      g.setFont(12, true); g.setColor(rgb(255, 210, 100));
      for (const line of U.wrapText(g, I().t('special') + ': ' + I().t('class.' + id + '.special'), 600)) { g.drawString(line, 620, dy); dy += 16; }

      // Werte: jetzt -> nächste Stufe
      const lvl = M().heroLevel(meta, id);
      const cur = M().stats(meta, id);
      let next = null;
      if (unlocked && lvl < M().MAX_HERO_LEVEL) {
        const fake = { levels: Object.assign({}, meta.levels, { [id]: lvl + 1 }), gear: meta.gear };
        next = M().stats(fake, id);
      }
      const statRows = [['HP', cur.hp, next && next.hp], ['ATK', cur.dmg, next && next.dmg], ['SPD', cur.speed, next && next.speed],
        ['CRIT', Math.round(cur.crit * 100) + '%', next && Math.round(next.crit * 100) + '%']];
      if (cur.shield > 0) statRows.push(['SHD', cur.shield, next && next.shield]);
      statRows.forEach(([k, v, n], i) => {
        const x = 620 + i * 112, y = 232;
        txt(g, k, x, y - 4, 10, true, rgb(140, 160, 195));
        const w = txt(g, String(v), x, y + 14, 15, true, Color.WHITE);
        if (n != null && String(n) !== String(v)) txt(g, '→ ' + n, x + w + 4, y + 14, 12, true, rgb(120, 235, 140));
      });

      // Hauptknopf
      let label, can = true;
      if (!unlocked) label = `${I().t('shop.buy')}  ${M().heroPrice(id)}`;
      else if (M().levelCost(meta, id) != null) label = `${I().fmt('shop.upgrade', lvl + 1)}  ${M().levelCost(meta, id)}`;
      else { label = I().t('shop.max'); can = false; }
      U.drawButton(g, this.mainBtn, label, can && U.isHovered(this.mainBtn, input), rgb(255, 205, 70));
      if (can) coinIcon(ctx, this.mainBtn.x + this.mainBtn.w - 22, this.mainBtn.y + 22, 8);
      if (unlocked) U.drawButton(g, this.playBtn, I().t('shop.play'), U.isHovered(this.playBtn, input), built.accentColor);
      txt(g, `${I().t('shop.level')} ${lvl} / ${M().MAX_HERO_LEVEL}`, 440, 288, 13, true, rgb(255, 215, 110));
      pips(ctx, 440, 304, unlocked ? lvl : 0, M().MAX_HERO_LEVEL, '#ffd25a', 9);

      // Ausrüstung
      txt(g, I().t('shop.gear'), 414, 340, 15, true, rgb(205, 215, 238));
      M().GEAR.forEach((gear, i) => {
        const r = this.gearBoxes[i], hov = U.isHovered(r, input);
        const gl = M().gearLevel(meta, id, gear.id), cost = M().gearCost(meta, id, gear.id);
        box(ctx, r.x, r.y, r.w, r.h, 10, hov && unlocked ? 'rgb(30,36,60)' : 'rgb(20,24,40)', gl > 0 ? gear.color.css : 'rgb(60,72,100)', gl > 0 ? 2 : 1.2);
        gearIcon(ctx, gear.icon, r.x + 20, r.y + 24, gl > 0 ? gear.color.css : 'rgb(120,130,150)');
        txt(g, I().t('gear.' + gear.id), r.x + 36, r.y + 29, 12, true, Color.WHITE);
        pips(ctx, r.x + 12, r.y + 48, gl, M().MAX_GEAR_LEVEL, gear.color.css, 8);
        g.setFont(10, false); g.setColor(rgb(170, 182, 208));
        let ly = r.y + 68;
        for (const line of U.wrapText(g, I().t('gear.' + gear.id + '.desc'), r.w - 16).slice(0, 4)) { g.drawString(line, r.x + 8, ly); ly += 12; }
        if (cost != null) {
          coinIcon(ctx, r.x + 20, r.y + r.h - 14, 7);
          txt(g, String(cost), r.x + 32, r.y + r.h - 9, 13, true, unlocked && meta.coins >= cost ? rgb(255, 222, 110) : rgb(150, 130, 100));
        } else txt(g, 'MAX', r.x + 12, r.y + r.h - 9, 12, true, gear.color);
      });

      // Farben
      txt(g, I().t('shop.colors'), 414, 510, 15, true, rgb(205, 215, 238));
      const activeSkin = M().selectedSkin(meta, id);
      M().skinsFor(id).forEach((skin, i) => {
        const r = this.skinBoxes[i], hov = U.isHovered(r, input);
        const owned = M().skinOwned(meta, id, skin.id), active = activeSkin === skin.id;
        const rc = M().RARITY_COLOR[skin.rarity] || M().RARITY_COLOR.COMMON;
        box(ctx, r.x, r.y, r.w, r.h, 10, hov && unlocked ? 'rgb(30,36,60)' : 'rgb(20,24,40)', active ? 'rgb(120,235,140)' : rc.withAlpha(skin.rarity === 'COMMON' ? 0.4 : 0.8).css, active ? 2.2 : 1.4);
        if (skin.rarity !== 'COMMON') { ctx.fillStyle = rc.withAlpha(0.12).css; ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 18); txt(g, I().t('rarity.' + skin.rarity), r.x + 6, r.y + 14, 9, true, rc); }
        ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y + 2, r.w, r.h - 4); ctx.clip();
        CH.drawHeroPreview(ctx, withSkin(built, skin), r.x + r.w / 2, r.y + 42, 1.5, this.t, 0.5);
        ctx.restore();
        g.setFont(12, true);
        const nm = M().skinName(skin);
        txt(g, nm, r.x + r.w / 2, r.y + 80, g.stringWidth(nm) > r.w - 8 ? 10 : 12, true, Color.WHITE, 'center');
        if (active) txt(g, I().t('shop.equipped'), r.x + r.w / 2, r.y + 98, 11, true, rgb(120, 235, 140), 'center');
        else if (owned) txt(g, I().t('shop.owned'), r.x + r.w / 2, r.y + 98, 11, true, rgb(170, 185, 210), 'center');
        else {
          coinIcon(ctx, r.x + r.w / 2 - 18, r.y + 94, 7);
          txt(g, String(skin.price), r.x + r.w / 2 - 6, r.y + 99, 12, true, rgb(255, 222, 110));
        }
      });

      U.drawButton(g, this.backBtn, I().t('hs.back'), U.isHovered(this.backBtn, input), rgb(200, 212, 235));
      U.drawButton(g, this.resetBtn, I().t('shop.reset'), U.isHovered(this.resetBtn, input), rgb(255, 80, 90));
      g.setFont(11, false); g.setColor(rgb(150, 162, 190));
      const info = U.wrapText(g, I().t('shop.earn'), 720);
      info.forEach((line, i) => U.drawCentered(g, line, W / 2 + 18, 668 + i * 15, 11, false, rgb(150, 162, 190)));

      if (this.msgT > 0 && this.msg) {
        const a = Math.min(1, this.msgT * 2);
        g.setFont(16, true);
        const w = g.stringWidth(this.msg) + 40;
        ctx.globalAlpha = a;
        box(ctx, W / 2 - w / 2 + 210, 92, w, 36, 10, 'rgba(14,16,28,0.95)', this.msgGood ? 'rgb(120,235,140)' : 'rgb(255,90,100)', 2);
        txt(g, this.msg, W / 2 + 210, 116, 16, true, this.msgGood ? rgb(150, 245, 165) : rgb(255, 130, 135), 'center');
        ctx.globalAlpha = 1;
      }

      if (this.confirm) {
        ctx.fillStyle = 'rgba(4,5,10,0.78)'; ctx.fillRect(0, 0, W, H);
        box(ctx, 360, 230, 560, 250, 16, 'rgb(22,18,30)', 'rgb(255,80,90)', 2.4);
        txt(g, I().t('shop.reset_q'), W / 2, 290, 24, true, rgb(255, 120, 125), 'center');
        g.setFont(14, false); g.setColor(rgb(210, 214, 230));
        U.wrapText(g, I().t('shop.reset_info'), 480).forEach((line, i) => U.drawCentered(g, line, W / 2, 330 + i * 20, 14, false, rgb(210, 214, 230)));
        U.drawButton(g, this.confirmYes, I().t('shop.reset_yes'), U.isHovered(this.confirmYes, input), rgb(255, 80, 90));
        U.drawButton(g, this.confirmNo, I().t('shop.reset_no'), U.isHovered(this.confirmNo, input), rgb(200, 212, 235));
      }
    }
  }
  CH.ShopState = ShopState;

  // -------------------------------------------------------------------------
  // Lexikon: Tabelle aller Gegner und aller Kämpfer-Fähigkeiten
  // -------------------------------------------------------------------------
  class LexiconState {
    constructor(sm, ctx) {
      this.sm = sm; this.ctx = ctx; this.t = 0; this.tab = 0;
      this.diff = CH.Difficulty.NORMAL;
      this.tabBtns = [rect(36, 74, 200, 38), rect(246, 74, 270, 38)];
      this.page = [0, 0];
      this.prevBtn = rect(560, 74, 46, 38); this.nextBtn = rect(780, 74, 46, 38);
      this.diffBtns = CH.DIFFICULTIES.map((_, i) => rect(860 + i * 128, 74, 118, 38));
      this.backBtn = rect(36, 656, 200, 44);
    }
    update(dt, input) {
      this.t += dt;
      if (U.isClicked(this.backBtn, input) || input.wasKeyPressed('Escape')) { this.ctx.eventBus.publish('UiClick'); this.sm.pop(); return; }
      this.tabBtns.forEach((b, i) => { if (U.isClicked(b, input)) { this.tab = i; this.ctx.eventBus.publish('UiClick'); } });
      if (input.wasKeyPressed('Tab') || input.wasKeyPressed('ArrowRight') || input.wasKeyPressed('ArrowLeft')) this.tab = 1 - this.tab;
      const pages = this.pageCount(this.tab);
      if (U.isClicked(this.prevBtn, input) || input.wasKeyPressed('ArrowUp') || input.wasKeyPressed('PageUp')) { this.page[this.tab] = (this.page[this.tab] + pages - 1) % pages; this.ctx.eventBus.publish('UiClick'); }
      if (U.isClicked(this.nextBtn, input) || input.wasKeyPressed('ArrowDown') || input.wasKeyPressed('PageDown')) { this.page[this.tab] = (this.page[this.tab] + 1) % pages; this.ctx.eventBus.publish('UiClick'); }
      if (this.tab === 0) CH.DIFFICULTIES.forEach((d, i) => { if (U.isClicked(this.diffBtns[i], input)) { this.diff = d; this.ctx.eventBus.publish('UiClick'); } });
    }
    pageCount(tab) { return tab === 0 ? Math.ceil(ENEMY_IDS.length / 7) : Math.ceil(CH.HERO_CLASSES.length / 5); }
    tabButton(g, r, label, active, hov) {
      box(g.ctx, r.x, r.y, r.w, r.h, 9, active ? 'rgb(40,56,96)' : hov ? 'rgb(28,34,56)' : 'rgb(18,22,36)', active ? 'rgb(120,205,255)' : 'rgb(70,86,120)', active ? 2 : 1.2);
      txt(g, label, r.x + r.w / 2, r.y + 25, 14, true, active ? Color.WHITE : rgb(185, 198, 222), 'center');
    }
    render(g, input) {
      const ctx = g.ctx;
      bgGradient(g, rgb(12, 14, 26), rgb(20, 14, 30));
      txt(g, I().t('lex.title'), W / 2, 52, 32, true, rgb(140, 205, 255), 'center');
      this.tabButton(g, this.tabBtns[0], I().t('lex.tab_enemies'), this.tab === 0, U.isHovered(this.tabBtns[0], input));
      this.tabButton(g, this.tabBtns[1], I().t('lex.tab_fighters'), this.tab === 1, U.isHovered(this.tabBtns[1], input));
      if (this.tab === 0) this.enemies(g, input); else this.fighters(g, input);
      const pages = this.pageCount(this.tab);
      this.tabButton(g, this.prevBtn, '▲', false, U.isHovered(this.prevBtn, input));
      this.tabButton(g, this.nextBtn, '▼', false, U.isHovered(this.nextBtn, input));
      txt(g, `${I().t('lex.page')} ${this.page[this.tab] + 1} / ${pages}`, 693, 99, 14, true, rgb(200, 212, 235), 'center');
      U.drawButton(g, this.backBtn, I().t('hs.back'), U.isHovered(this.backBtn, input), rgb(200, 212, 235));
    }
    enemies(g, input) {
      const ctx = g.ctx, d = this.diff;
      CH.DIFFICULTIES.forEach((dd, i) => this.tabButton(g, this.diffBtns[i], I().t('diff.' + dd.name), dd === d, U.isHovered(this.diffBtns[i], input)));
      const per = 7;
      const ids = ENEMY_IDS.slice(this.page[0] * per, this.page[0] * per + per);
      const mainDmg = { BOMBER: 22, SKELETON_ARCHER: 14, NECROMANCER: 12, BOSS_MALAKOR: 24, GOLEM: 30, FROST_MAGE: 11, SPIDER: 8,
        IMP: 12, MAGMA_GOLEM: 24, ASH_PRIEST: 20, BOSS_IGNAR: 24, GOBLIN: 14, TREANT: 14, MOSS_TROLL: 24, BOSS_ELDORAN: 18,
        BOOK: 9, POLTERGEIST: 18, ARMOR: 18, BOSS_VAROS: 18, WISP: 10, BONE_MAGE: 16, BANSHEE: 12, GRAVE_KNIGHT: 22, BOSS_MORWEN: 14 };
      const x0 = 36, y0 = 124, rowH = 68, w = W - 72;
      box(ctx, x0, y0, w, 30 + ids.length * rowH, 12, 'rgba(16,20,36,0.92)', 'rgba(90,110,155,0.6)', 1.3);
      const cols = [x0 + 90, x0 + 270, x0 + 500, x0 + 730];
      [I().t('lex.col_enemy'), I().t('lex.col_hp'), I().t('lex.col_dmg'), I().t('lex.col_ability')].forEach((h, i) => txt(g, h, cols[i], y0 + 20, 12, true, rgb(130, 190, 255)));
      // Welt dieser Seite
      const pw = CH.worldById(CH.EnemyType[ids[0]].world || 1);
      txt(g, I().t('world.' + pw.key), W - 50, y0 + 20, 14, true, pw.color, 'right');
      ids.forEach((id, i) => {
        const T = CH.EnemyType[id], y = y0 + 30 + i * rowH;
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(x0 + 2, y, w - 4, rowH); }
        ctx.save(); ctx.beginPath(); ctx.rect(x0 + 4, y, 80, rowH); ctx.clip();
        CH.drawEnemyPreview(ctx, id, x0 + 46, y + rowH / 2 + 4, T.isBoss ? 0.75 : 1.25, this.t + i);
        ctx.restore();
        txt(g, I().t('enemy.' + id), cols[0], y + 28, 16, true, T.color);
        txt(g, T.isBoss ? 'Boss' : 'Lv.1 – 3', cols[0], y + 46, 11, true, rgb(160, 170, 195));
        const lv = T.isBoss ? [3] : [1, 2, 3];
        const ww = CH.worldById(T.world || 1);
        const hp = lv.map(L => Math.round(T.baseHp * d.enemyHealthMultiplier * ww.hpMult * (T.isBoss ? 1 : 1 + (L - 1) * CH.Balance.FLOOR_HP_SCALING)));
        const dmgBase = mainDmg[id] || T.contactDamage;
        const dm = lv.map(L => Math.round(dmgBase * d.enemyDamageMultiplier * ww.dmgMult * (1 + (L - 1) * CH.Balance.FLOOR_DAMAGE_SCALING)));
        const lvCol = [rgb(155, 227, 122), rgb(111, 184, 255), rgb(213, 139, 255), rgb(255, 179, 71), rgb(255, 90, 90)];
        let x = cols[1];
        hp.forEach((v, k) => { x += txt(g, String(v), x, y + 36, 14, true, T.isBoss ? rgb(255, 120, 140) : lvCol[k]) + 4; if (k < hp.length - 1) x += txt(g, '/', x, y + 36, 13, false, rgb(110, 120, 145)) + 4; });
        x = cols[2];
        dm.forEach((v, k) => { x += txt(g, String(v), x, y + 36, 14, true, T.isBoss ? rgb(255, 120, 140) : lvCol[k]) + 4; if (k < dm.length - 1) x += txt(g, '/', x, y + 36, 13, false, rgb(110, 120, 145)) + 4; });
        g.setFont(12, false); g.setColor(rgb(205, 212, 230));
        U.wrapText(g, I().t('ability.' + id), w - (cols[3] - x0) - 16).slice(0, 2).forEach((line, k) => g.drawString(line, cols[3], y + 28 + k * 16));
      });
      g.setFont(12, false);
      U.drawCentered(g, I().t('lex.elite'), W / 2 + 100, y0 + 30 + ids.length * rowH + 26, 12, false, rgb(255, 215, 110));
    }
    fighters(g, input) {
      const ctx = g.ctx, save = this.ctx.saveManager;
      const x0 = 36, y0 = 124, rowH = 96, w = W - 72;
      const per = 5;
      const list = CH.HERO_CLASSES.slice(this.page[1] * per, this.page[1] * per + per);
      box(ctx, x0, y0, w, 30 + list.length * rowH, 12, 'rgba(16,20,36,0.92)', 'rgba(90,110,155,0.6)', 1.3);
      const cols = [x0 + 96, x0 + 300, x0 + 530, x0 + 760, x0 + 990];
      const colW = 220;
      [I().t('lex.col_class') || '', I().t('lex.col_attack'), I().t('lex.col_dash'), I().t('lex.col_q'), I().t('lex.col_e')].forEach((h, i) => { if (i > 0) txt(g, h, cols[i], y0 + 20, 12, true, rgb(130, 190, 255)); });
      list.forEach((hc, i) => {
        const y = y0 + 30 + i * rowH;
        const built = CH.Meta.buildHero(save, hc.id);
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(x0 + 2, y, w - 4, rowH); }
        ctx.save(); ctx.beginPath(); ctx.rect(x0 + 4, y, 84, rowH); ctx.clip();
        CH.drawHeroPreview(ctx, built, x0 + 46, y + rowH / 2 + 18, 1.3, this.t + i, 0.3);
        ctx.restore();
        txt(g, hc.displayName(), cols[0], y + 30, 16, true, built.accentColor);
        rarityTag(g, cols[0], y + 36, hc.id);
        g.setFont(10, true); g.setColor(rgb(255, 210, 100));
        U.wrapText(g, I().t('class.' + hc.id + '.special'), cols[1] - cols[0] - 10).slice(0, 2).forEach((line, n) => g.drawString(line, cols[0], y + 64 + n * 12));
        const keys = ['atk', 'dash', 'q', 'e'];
        keys.forEach((k, j) => {
          g.setFont(12, false); g.setColor(rgb(210, 216, 232));
          const lines = U.wrapText(g, I().t('ab.' + hc.id + '.' + k), colW).slice(0, 3);
          lines.forEach((line, n) => g.drawString(line, cols[j + 1], y + 26 + n * 16));
          let cd = null;
          if (k === 'atk') cd = hc.id === 'SUMMONER' ? 10 : hc.attackCooldown; else if (k === 'dash') cd = Config.DASH_COOLDOWN; else if (k === 'q') cd = built.skillQCooldown; else cd = built.skillECooldown;
          txt(g, `${I().t('lex.cd')}: ${cd.toFixed(cd < 1 ? 2 : 1)} s`, cols[j + 1], y + rowH - 10, 10, true, rgb(140, 150, 175));
        });
      });
    }
  }
  CH.LexiconState = LexiconState;


  // -------------------------------------------------------------------------
  // Spielzustand
  // -------------------------------------------------------------------------
  class PlayingState {
    constructor(sm, ctx, session) {
      this.sm = sm; this.ctx = ctx; this.session = session;
      this.world = new CH.WorldRenderer();
      this.hud = new CH.HudRenderer();
      this.time = 0;
      this.showFullMap = false;
    }
    update(dt, input) {
      this.time += dt;
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP')) { this.sm.push(new PauseState(this.sm, this.ctx, this.session)); return; }
      if (input.wasKeyPressed('KeyM')) { this.ctx.sound.toggleMute(); this.ctx.saveManager.setMuted(this.ctx.sound.isMuted()); }
      if (input.wasKeyPressed('F11')) this.ctx.toggleFullscreen();
      if (input.wasKeyPressed('Tab')) this.showFullMap = !this.showFullMap;
      if (this.pixelToastT > 0) this.pixelToastT -= dt;
      if (input.wasKeyPressed('KeyG')) {
        const sm = this.ctx.saveManager;
        sm.pixelMode = ((sm.pixelMode || 0) + 1) % PIXEL_FACTORS.length;
        sm.save();
        this.pixelToastT = 1.6;
      }

      let mx = 0, my = 0;
      if (input.isKeyDown('KeyW') || input.isKeyDown('ArrowUp')) my -= 1;
      if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown')) my += 1;
      if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft')) mx -= 1;
      if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) mx += 1;

      const s = this.session;
      s.update(dt, mx, my, input.mouseX, input.mouseY,
        input.isMouseDown(B1) || input.isKeyDown('KeyJ'),
        input.wasKeyPressed('Space') || input.wasKeyPressed('Shift'),
        input.wasKeyPressed('KeyQ') || input.wasMousePressed(B3),
        input.wasKeyPressed('KeyE'),
        input.wasKeyPressed('KeyF'));

      if (s.runFinished) { this.sm.replaceAll(new RunEndState(this.sm, this.ctx, s)); return; }
      if (s.player.pendingLevelUps > 0) {
        s.player.pendingLevelUps--;
        this.sm.push(new UpgradeDraftState(this.sm, this.ctx, s, false));
      } else if (s.pendingAltarUpgrade) {
        s.pendingAltarUpgrade = false;
        this.sm.push(new UpgradeDraftState(this.sm, this.ctx, s, true));
      } else if (s.pendingShop) {
        s.pendingShop = false;
        this.sm.push(new MerchantState(this.sm, this.ctx, s));
      }
    }
    render(g, input) {
      const mode = this.ctx.saveManager.pixelMode || 0;
      const f = PIXEL_FACTORS[mode];
      if (f >= 1) {
        this.world.render(g, this.session, input.mouseX, input.mouseY, this.time);
      } else {
        // Pixel-Look: Welt mit geringerer Auflösung zeichnen und scharfkantig hochskalieren
        const main = g.ctx, m = main.getTransform();
        const ow = Math.max(1, Math.round(W * f)), oh = Math.max(1, Math.round(H * f));
        if (!this.pixCv) { this.pixCv = document.createElement('canvas'); this.pixG = new CH.G(this.pixCv.getContext('2d')); }
        if (this.pixCv.width !== ow || this.pixCv.height !== oh) { this.pixCv.width = ow; this.pixCv.height = oh; }
        const pctx = this.pixG.ctx;
        pctx.setTransform(f, 0, 0, f, 0, 0);
        pctx.imageSmoothingEnabled = true;
        this.pixG._appliedFont = null;
        this.world.render(this.pixG, this.session, input.mouseX, input.mouseY, this.time, true);
        main.save();
        main.imageSmoothingEnabled = false;
        main.drawImage(this.pixCv, 0, 0, W, H);
        main.restore();
        main.imageSmoothingEnabled = true;
        this.world.renderOverlay(g, this.session, input.mouseX, input.mouseY, this.time);
      }
      this.hud.render(g, this.session, this.showFullMap, this.ctx.sound.isMuted());
      if (this.pixelToastT > 0) {
        const label = I().t('pixel.mode') + ': ' + I().t('pixel.' + mode);
        g.setFont(14, true);
        const w = g.stringWidth(label) + 30;
        g.ctx.globalAlpha = Math.min(1, this.pixelToastT * 2);
        g.ctx.fillStyle = 'rgba(14,16,28,0.92)'; g.ctx.beginPath(); g.ctx.roundRect(W / 2 - w / 2, 150, w, 34, 9); g.ctx.fill();
        g.setColor(rgb(140, 205, 255)); g.drawString(label, W / 2 - w / 2 + 15, 172);
        g.ctx.globalAlpha = 1;
      }
    }
  }
  CH.PlayingState = PlayingState;

  function freshRun(sm, ctx, old) {
    old.commitStats(old.runFinished ? (old.victory ? 'WIN' : 'DEATH') : 'ABANDON');
    const heroId = old.player.heroClass.id;
    const s = new CH.GameSession(CH.Meta.buildHero(ctx.saveManager, heroId), old.difficulty, CH.SeededRandom.parseSeed(''), ctx.eventBus, ctx.saveManager, old.worldId, old.waveMode ? 'WAVES' : undefined);
    sm.replaceAll(new MenuState(sm, ctx));
    sm.push(new PlayingState(sm, ctx, s));
  }

  // -------------------------------------------------------------------------
  class PauseState {
    constructor(sm, ctx, session) {
      this.sm = sm; this.ctx = ctx; this.session = session;
      this.resumeBtn = rect(470, 320, 340, 46);
      this.restartBtn = rect(470, 382, 340, 46);
      this.menuBtn = rect(470, 444, 340, 46);
    }
    update(dt, input) {
      if (input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyP') || U.isClicked(this.resumeBtn, input)) {
        this.ctx.eventBus.publish('UiClick'); this.sm.pop();
      } else if (U.isClicked(this.restartBtn, input)) {
        this.ctx.eventBus.publish('UiClick'); freshRun(this.sm, this.ctx, this.session);
      } else if (U.isClicked(this.menuBtn, input)) {
        this.ctx.eventBus.publish('UiClick');
        this.session.commitStats('ABANDON');
        this.sm.replaceAll(new MenuState(this.sm, this.ctx));
      }
    }
    render(g, input) {
      const below = this.sm.belowTop();
      if (below) below.render(g, input);
      g.setColor(rgb(8, 10, 18, 195)); g.fillRect(0, 0, W, H);
      g.setColor(rgb(18, 22, 36, 245)); g.fillRoundRect(390, 140, 500, 390, 16);
      g.setColor(rgb(95, 130, 195)); g.setStroke(1); g.drawRoundRect(390, 140, 500, 390, 16);
      U.drawCentered(g, I().t('pause.title'), W / 2, 195, 30, true, Color.WHITE);
      const s = this.session, p = s.player;
      U.drawCentered(g, `${I().t('hud.floor')} ${s.currentFloor}  |  ${I().t('hud.level')} ${p.level}  |  Kills: ${s.totalKills}  |  DMG: ${Math.round(s.totalDamageDealt)}`,
        W / 2, 245, 13, false, rgb(175, 200, 235));
      U.drawCentered(g, `Seed: ${s.seed}`, W / 2, 268, 13, false, rgb(135, 215, 255));
      U.drawButton(g, this.resumeBtn, I().t('pause.resume'), U.isHovered(this.resumeBtn, input), rgb(100, 225, 255));
      U.drawButton(g, this.restartBtn, I().t('pause.restart'), U.isHovered(this.restartBtn, input), rgb(255, 205, 80));
      U.drawButton(g, this.menuBtn, I().t('pause.menu'), U.isHovered(this.menuBtn, input), rgb(255, 105, 115));
    }
  }

  // -------------------------------------------------------------------------
  class UpgradeDraftState {
    constructor(sm, ctx, session, fromAltar) {
      this.sm = sm; this.ctx = ctx; this.session = session; this.fromAltar = fromAltar;
      this.choices = CH.UpgradePool.rollChoices(session.getRandom(), 3, session.player);
      // Alles voll? Dann gibt es stattdessen Heilung und Gold, damit das Spiel nicht hängen bleibt
      this.allMaxed = this.choices.length === 0;
      this.cards = [rect(170, 210, 280, 320), rect(500, 210, 280, 320), rect(830, 210, 280, 320)];
      this.age = 0;
    }
    update(dt, input) {
      this.age += dt;
      if (this.age < 0.2) return; // verhindert versehentliche Wahl durch gehaltene Angriffs-Klicks
      if (input.wasKeyPressed('Digit1')) return this.choose(0);
      if (input.wasKeyPressed('Digit2')) return this.choose(1);
      if (input.wasKeyPressed('Digit3')) return this.choose(2);
      for (let i = 0; i < Math.max(this.choices.length, this.allMaxed ? 3 : 0); i++) if (U.isClicked(this.cards[i], input)) return this.choose(i);
    }
    choose(i) {
      if (this.allMaxed) {
        const p = this.session.player;
        p.heal(p.maxHp * 0.3); p.gold += 30;
        this.session.addFloatingText(new CH.FloatingText(p.x, p.y - 28, '+30% HP  +30 Gold', rgb(255, 222, 110), 15, 1.1));
        this.ctx.eventBus.publish('UiClick'); this.sm.pop(); return;
      }
      if (i < 0 || i >= this.choices.length) return;
      this.session.applyChosenUpgrade(this.choices[i]);
      this.ctx.eventBus.publish('UiClick');
      this.sm.pop();
    }
    render(g, input) {
      const below = this.sm.belowTop();
      if (below) below.render(g, input);
      g.setColor(rgb(6, 8, 16, 185)); g.fillRect(0, 0, W, H);
      U.drawCentered(g, this.fromAltar ? I().t('draft.altar_title') : I().t('draft.title'), W / 2, 130, 28, true, rgb(255, 224, 110));
      U.drawCentered(g, I().t('draft.hint'), W / 2, 165, 15, false, rgb(195, 210, 235));
      if (this.allMaxed) {
        const r = this.cards[1];
        g.setColor(rgb(20, 24, 40)); g.fillRoundRect(r.x, r.y, r.w, r.h, 16);
        g.setColor(rgb(255, 222, 110)); g.setStroke(2.4); g.drawRoundRect(r.x, r.y, r.w, r.h, 16);
        U.drawCentered(g, I().t('draft.all_maxed'), r.x + r.w / 2, r.y + 92, 18, true, Color.WHITE);
        U.drawCentered(g, '+30% HP  +30 Gold', r.x + r.w / 2, r.y + 150, 17, true, rgb(255, 222, 110));
        U.drawCentered(g, '[1] [2] [3]', r.x + r.w / 2, r.y + r.h - 20, 16, true, rgb(255, 222, 110));
        return;
      }
      this.choices.forEach((u, i) => {
        const r = this.cards[i], hov = U.isHovered(r, input), col = u.rarity.color;
        g.setColor(hov ? rgb(34, 42, 68) : rgb(20, 24, 40)); g.fillRoundRect(r.x, r.y, r.w, r.h, 16);
        g.setColor(col); g.setStroke(hov ? 3.2 : 2); g.drawRoundRect(r.x, r.y, r.w, r.h, 16);
        g.setColor(rgb(col.r, col.g, col.b, 40)); g.fillRoundRect(r.x + 16, r.y + 18, r.w - 32, 28, 8);
        U.drawCentered(g, I().t('rarity.' + u.rarity.id).toUpperCase(), r.x + r.w / 2, r.y + 37, 12, true, col);
        U.drawCentered(g, u.name(), r.x + r.w / 2, r.y + 92, 20, true, Color.WHITE);
        g.setFont(14, false);
        let ly = r.y + 145;
        for (const line of U.wrapText(g, u.description(), r.w - 40)) {
          U.drawCentered(g, line, r.x + r.w / 2, ly, 14, false, rgb(205, 216, 238));
          ly += 22;
        }
        const cur = this.session.player.getUpgradeCount(u.id), mx = CH.UpgradePool.maxStacks(u, this.session.player), ml = CH.UpgradePool.maxLabel(u, this.session.player);
        U.drawCentered(g, `${cur}/${ml}  →  ${cur + 1}/${ml}`, r.x + r.w / 2, r.y + r.h - 52, 14, true, cur + 1 >= mx ? rgb(255, 200, 90) : rgb(120, 230, 175));
        U.drawCentered(g, `[${i + 1}]`, r.x + r.w / 2, r.y + r.h - 20, 16, true, col);
      });
    }
  }

  // -------------------------------------------------------------------------
  // Händler-Laden hinter der Holztür (pro Ebene). Spiel ist hier pausiert – keine Gegner.
  // -------------------------------------------------------------------------
  class MerchantState {
    constructor(sm, ctx, session) {
      this.sm = sm; this.ctx = ctx; this.session = session; this.t = 0; this.age = 0;
      const cw = 228, gap = 22, x0 = (W - (4 * cw + 3 * gap)) / 2;
      this.cards = [0, 1, 2, 3].map(i => rect(x0 + i * (cw + gap), 372, cw, 236));
      this.potionBtn = rect(x0, 628, 300, 52);
      this.rerollBtn = rect(W / 2 - 150, 628, 300, 52);
      this.leaveBtn = rect(x0 + 4 * cw + 3 * gap - 300, 628, 300, 52);
      this.msg = null; this.msgT = 0; this.msgGood = true;
      this.flash = [0, 0, 0, 0];
    }
    note(t, good) { this.msg = t; this.msgT = 1.8; this.msgGood = good; }
    result(r) {
      if (r === 'ok') { this.note(I().t('shop.bought'), true); this.ctx.eventBus.publish('LevelUp', {}); }
      else if (r === 'nogold') { this.note(I().t('shop.no_gold'), false); this.ctx.eventBus.publish('UiClick'); }
      else if (r === 'full') { this.note(I().t('merchant.full_hp'), false); this.ctx.eventBus.publish('UiClick'); }
      else if (r === 'max') { this.note(I().t('merchant.maxed'), false); this.ctx.eventBus.publish('UiClick'); }
    }
    update(dt, input) {
      this.t += dt; this.age += dt;
      if (this.msgT > 0) this.msgT -= dt;
      this.flash = this.flash.map(f => Math.max(0, f - dt));
      if (this.age < 0.25) return;
      const s = this.session;
      if (U.isClicked(this.leaveBtn, input) || input.wasKeyPressed('Escape') || input.wasKeyPressed('KeyF')) {
        this.ctx.eventBus.publish('UiClick'); this.sm.pop(); return;
      }
      for (let i = 0; i < 4; i++) {
        if (U.isClicked(this.cards[i], input) || input.wasKeyPressed('Digit' + (i + 1))) {
          const r = s.shopBuy('offer', i);
          if (r === 'ok') this.flash[i] = 0.5;
          this.result(r);
        }
      }
      if (U.isClicked(this.potionBtn, input) || input.wasKeyPressed('KeyH')) this.result(s.shopBuy('potion'));
      if (U.isClicked(this.rerollBtn, input) || input.wasKeyPressed('KeyR')) {
        const r = s.shopBuy('reroll');
        if (r === 'ok') { this.note(I().t('merchant.rerolled'), true); this.ctx.eventBus.publish('UiClick'); } else this.result(r);
      }
    }

    scene(g) {
      const ctx = g.ctx, t = this.t;
      if (CH.PX) return this.pixelScene(g);
      // Rückwand aus Stein
      let gr = ctx.createLinearGradient(0, 0, 0, 340);
      gr.addColorStop(0, '#2a211c'); gr.addColorStop(1, '#3b2e25');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 340);
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
      for (let row = 0; row < 12; row++) {
        const y = row * 30;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        for (let x = (row % 2) * 40; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 30); ctx.stroke(); }
      }
      // Regale mit Tränken und Büchern
      for (const sxs of [60, W - 330]) {
        for (const sy of [120, 210]) {
          ctx.fillStyle = '#5a3b22'; ctx.fillRect(sxs, sy, 270, 10);
          ctx.fillStyle = '#3a2614'; ctx.fillRect(sxs, sy + 10, 270, 4);
          for (let i = 0; i < 9; i++) {
            const x = sxs + 14 + i * 29, kind = (i + sy + sxs) % 3;
            if (kind === 0) {
              const cols = ['#e8384f', '#4bd4ff', '#7dff6a', '#c27bff', '#ffcf40'];
              const c = cols[(i * 3 + sy) % cols.length];
              ctx.fillStyle = 'rgba(220,235,255,0.35)'; ctx.beginPath(); ctx.arc(x, sy - 11, 10, 0, TAU); ctx.fill();
              ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, sy - 9, 8, 0, Math.PI); ctx.fill();
              ctx.fillStyle = 'rgba(220,235,255,0.5)'; ctx.fillRect(x - 3, sy - 30, 6, 10);
              ctx.fillStyle = '#7a5232'; ctx.fillRect(x - 4, sy - 33, 8, 4);
              ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - 6, sy - 15, 2, 5);
            } else if (kind === 1) {
              const cols = ['#8a2a2a', '#2a4a8a', '#2a7a4a', '#7a6a2a'];
              for (let k = 0; k < 3; k++) { ctx.fillStyle = cols[(i + k) % 4]; ctx.fillRect(x - 10 + k * 7, sy - 26 + (k % 2) * 4, 6, 26 - (k % 2) * 4); }
            } else {
              ctx.fillStyle = '#d8d0b8'; ctx.beginPath(); ctx.arc(x, sy - 10, 9, 0, TAU); ctx.fill();
              ctx.fillStyle = '#1a1712'; ctx.fillRect(x - 5, sy - 13, 3, 3); ctx.fillRect(x + 2, sy - 13, 3, 3);
            }
          }
        }
      }
      // Fackeln
      for (const fx of [370, W - 370]) {
        ctx.fillStyle = '#4a3020'; ctx.fillRect(fx - 4, 140, 8, 40);
        ctx.fillStyle = '#6b6b6b'; ctx.fillRect(fx - 9, 136, 18, 8);
        const f = Math.sin(t * 12 + fx) * 2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(fx, 120, 2, fx, 120, 170);
        lg.addColorStop(0, 'rgba(255,170,70,0.35)'); lg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = lg; ctx.fillRect(fx - 170, -50, 340, 340);
        ctx.restore();
        ctx.fillStyle = '#ff7a20'; ctx.beginPath(); ctx.ellipse(fx + f * 0.3, 122, 9, 18 + f, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe090'; ctx.beginPath(); ctx.ellipse(fx + f * 0.3, 128, 4, 9, 0, 0, TAU); ctx.fill();
      }
      // Holzboden
      gr = ctx.createLinearGradient(0, 340, 0, H);
      gr.addColorStop(0, '#4a3220'); gr.addColorStop(1, '#2a1c12');
      ctx.fillStyle = gr; ctx.fillRect(0, 340, W, H - 340);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
      for (let y = 340; y < H; y += 34) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        for (let x = ((y / 34) % 2) * 90; x < W; x += 180) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke(); }
      }
      // Schild
      ctx.fillStyle = '#6b4424'; ctx.fillRect(W / 2 - 3, 0, 6, 30);
      ctx.fillStyle = '#7a5232'; ctx.beginPath(); ctx.roundRect(W / 2 - 160, 26, 320, 56, 10); ctx.fill();
      ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 3; ctx.stroke();
      txt(g, I().t('merchant.title'), W / 2, 64, 26, true, rgb(255, 214, 120), 'center');
      // Händler
      const mx = W / 2, my = 230 + Math.sin(t * 1.6) * 2;
      ctx.fillStyle = '#1d3b3a';
      ctx.beginPath(); ctx.moveTo(mx - 70, 310); ctx.quadraticCurveTo(mx - 64, my - 10, mx, my - 70); ctx.quadraticCurveTo(mx + 64, my - 10, mx + 70, 310); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a5452';
      ctx.beginPath(); ctx.arc(mx, my - 40, 40, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(mx + 30, my - 5); ctx.lineTo(mx - 30, my - 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0a0f12'; ctx.beginPath(); ctx.ellipse(mx, my - 30, 26, 24, 0, 0, TAU); ctx.fill();
      const blink = Math.sin(t * 0.9) > 0.97 ? 0.2 : 1;
      ctx.fillStyle = '#ffd25a';
      ctx.beginPath(); ctx.ellipse(mx - 10, my - 33, 4, 4 * blink, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(mx + 10, my - 33, 4, 4 * blink, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my - 22, 8, 0.3, Math.PI - 0.3); ctx.stroke();
      coinIcon(ctx, mx, my + 20, 11);
      // Theke
      gr = ctx.createLinearGradient(0, 296, 0, 356);
      gr.addColorStop(0, '#8a5a32'); gr.addColorStop(1, '#4a2e18');
      ctx.fillStyle = gr; ctx.fillRect(110, 300, W - 220, 50);
      ctx.fillStyle = '#a8703e'; ctx.fillRect(100, 292, W - 200, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(110, 350, W - 220, 8);
      // Hände + Laterne + Münzstapel
      ctx.fillStyle = '#c9a07a'; ctx.beginPath(); ctx.arc(mx - 44, 296, 9, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(mx + 44, 296, 9, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) coinIcon(ctx, 220 + (i % 2) * 6, 286 - i * 5, 9);
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(W - 250, 254, 30, 38);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ll = ctx.createRadialGradient(W - 235, 272, 2, W - 235, 272, 70);
      ll.addColorStop(0, 'rgba(255,210,120,0.6)'); ll.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = ll; ctx.fillRect(W - 305, 202, 140, 140);
      ctx.restore();
      ctx.fillStyle = '#ffdc90'; ctx.fillRect(W - 244, 262, 18, 24);
    }

    pixelScene(g) {
      const ctx = g.ctx, t = this.t, PX = CH.PX;
      const prev = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      const mst = CH.ART && CH.ART.maps ? CH.ART.maps.style(this.session.themeId) : 'vault';
      const custom = CH.ART.shop && CH.ART.shop.scene(mst);
      const bg = custom || PX.merchantScene(mst);
      ctx.drawImage(bg, 0, 0, W, H);
      ctx.imageSmoothingEnabled = prev;
      if (custom) CH.ART.shop.lights(ctx, mst, t);
      else for (const fx of [386, 890]) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(fx, 120, 4, fx, 120, 190);
        lg.addColorStop(0, 'rgba(255,170,70,0.32)'); lg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = lg; ctx.fillRect(fx - 190, -70, 380, 380);
        ctx.restore();
        PX.drawFlame(ctx, fx, 134, t, fx, 2.2);
      }
      if (!custom) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ll = ctx.createRadialGradient(1032, 264, 2, 1032, 264, 80);
      ll.addColorStop(0, 'rgba(255,210,120,0.55)'); ll.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = ll; ctx.fillRect(952, 184, 160, 160);
      ctx.restore();
      }
      const blink = Math.sin(t * 0.9) > 0.97;
      PX.blit(ctx, PX.merchantSprite(blink, mst), W / 2, 292 + Math.round(Math.sin(t * 1.6)) * 2, 16.5, 33, false, false, 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bg, 26, 72, 268, 19, 104, 288, 1072, 76);
      ctx.imageSmoothingEnabled = prev;
      ctx.fillStyle = '#3a2614'; ctx.fillRect(W / 2 - 164, 22, 328, 64);
      ctx.fillStyle = '#7a5232'; ctx.fillRect(W / 2 - 160, 26, 320, 56);
      ctx.fillStyle = '#946640'; ctx.fillRect(W / 2 - 160, 26, 320, 6);
      ctx.fillStyle = '#5a3a20'; ctx.fillRect(W / 2 - 160, 76, 320, 6);
      for (const nx of [W / 2 - 150, W / 2 + 144]) { ctx.fillStyle = '#c8c8d0'; ctx.fillRect(nx, 32, 6, 6); }
      txt(g, I().t('merchant.title'), W / 2, 66, 26, true, rgb(255, 214, 120), 'center');
    }

    render(g, input) {
      const ctx = g.ctx, s = this.session, p = s.player;
      this.scene(g);
      // Gold + Leben
      g.setFont(18, true);
      const gs = String(p.gold), gw = g.stringWidth(gs) + 52;
      box(ctx, W - 30 - gw, 20, gw, 40, 10, 'rgba(18,20,34,0.92)', 'rgba(255,205,70,0.9)', 1.6);
      coinIcon(ctx, W - 30 - gw + 20, 40, 10);
      g.setColor(rgb(255, 222, 110)); g.drawString(gs, W - 30 - gw + 38, 47);
      box(ctx, 30, 20, 220, 40, 10, 'rgba(18,20,34,0.92)', 'rgba(228,62,78,0.9)', 1.6);
      txt(g, `HP ${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)}`, 48, 46, 15, true, rgb(255, 150, 160));
      g.setFont(13, true);
      { const sw = g.stringWidth(I().t('merchant.safe')) + 28; box(ctx, W / 2 - sw / 2, 90, sw, 22, 8, 'rgba(10,14,20,0.78)', 'rgba(140,230,170,0.5)', 1); }
      txt(g, I().t('merchant.safe'), W / 2, 105, 13, true, rgb(140, 230, 170), 'center');
      if (s.waveMode) {
        const ht = I().t('wave.shop_hint').replace('%d', s.wave + 1);
        g.setFont(13, true); const hw = g.stringWidth(ht) + 28;
        box(ctx, W / 2 - hw / 2, 694, hw, 22, 8, 'rgba(10,14,20,0.85)', 'rgba(255,150,120,0.6)', 1);
        txt(g, ht, W / 2, 709, 13, true, rgb(255, 180, 150), 'center');
      }

      s.shop.offers.forEach((o, i) => {
        const r = this.cards[i], u = o.upgrade, col = u.rarity.color;
        const hov = U.isHovered(r, input) && !o.sold;
        const afford = p.gold >= o.price;
        box(ctx, r.x, r.y, r.w, r.h, 14, hov ? 'rgba(74,50,30,0.98)' : 'rgba(48,32,20,0.97)', col.css, hov ? 3 : 2);
        ctx.fillStyle = 'rgba(255,220,160,0.08)'; ctx.fillRect(r.x + 6, r.y + 4, r.w - 12, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(r.x + 6, r.y + r.h - 7, r.w - 12, 3);
        if (this.flash[i] > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash[i] * 0.5})`; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill(); }
        ctx.fillStyle = col.withAlpha(0.18).css; ctx.beginPath(); ctx.roundRect(r.x + 12, r.y + 12, r.w - 24, 24, 7); ctx.fill();
        txt(g, I().t('rarity.' + u.rarity.id).toUpperCase(), r.x + r.w / 2, r.y + 29, 11, true, col, 'center');
        txt(g, u.name(), r.x + r.w / 2, r.y + 66, 17, true, Color.WHITE, 'center');
        g.setFont(12, false);
        let ly = r.y + 96;
        for (const line of U.wrapText(g, u.description(), r.w - 28).slice(0, 4)) { U.drawCentered(g, line, r.x + r.w / 2, ly, 12, false, rgb(205, 216, 238)); ly += 17; }
        const cur = p.getUpgradeCount(u.id), mx = CH.UpgradePool.maxStacks(u, p), maxed = cur >= mx;
        txt(g, `${I().t('merchant.have')}: ${cur}/${CH.UpgradePool.maxLabel(u, p)}`, r.x + r.w / 2, r.y + r.h - 52, 12, true, maxed ? rgb(255, 200, 90) : rgb(120, 230, 175), 'center');
        if (maxed && !o.sold) {
          ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill();
          ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(-0.25);
          ctx.strokeStyle = 'rgb(255,200,90)'; ctx.lineWidth = 3; ctx.strokeRect(-70, -22, 140, 44);
          txt(g, 'MAX', 0, 8, 20, true, rgb(255, 200, 90), 'center');
          ctx.restore();
        } else if (o.sold) {
          ctx.fillStyle = 'rgba(8,10,18,0.6)'; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 14); ctx.fill();
          ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(-0.25);
          ctx.strokeStyle = 'rgb(120,235,140)'; ctx.lineWidth = 3; ctx.strokeRect(-70, -22, 140, 44);
          txt(g, I().t('merchant.sold'), 0, 8, 20, true, rgb(120, 235, 140), 'center');
          ctx.restore();
        } else {
          coinIcon(ctx, r.x + r.w / 2 - 34, r.y + r.h - 22, 9);
          txt(g, String(o.price), r.x + r.w / 2 - 20, r.y + r.h - 16, 17, true, afford ? rgb(255, 222, 110) : rgb(255, 110, 110));
          txt(g, `[${i + 1}]`, r.x + r.w / 2 + 44, r.y + r.h - 16, 13, true, rgb(160, 175, 205));
        }
      });

      const pp = s.potionPrice(), rp = s.rerollPrice();
      U.drawButton(g, this.potionBtn, `${I().t('merchant.potion')} [H]  ${pp}`, U.isHovered(this.potionBtn, input), rgb(255, 90, 110));
      coinIcon(ctx, this.potionBtn.x + this.potionBtn.w - 22, this.potionBtn.y + 26, 8);
      U.drawButton(g, this.rerollBtn, `${I().t('merchant.reroll')} [R]  ${rp}`, U.isHovered(this.rerollBtn, input), rgb(140, 205, 255));
      coinIcon(ctx, this.rerollBtn.x + this.rerollBtn.w - 22, this.rerollBtn.y + 26, 8);
      U.drawButton(g, this.leaveBtn, I().t('merchant.leave'), U.isHovered(this.leaveBtn, input), rgb(200, 212, 235));

      if (this.msgT > 0 && this.msg) {
        ctx.globalAlpha = Math.min(1, this.msgT * 2);
        g.setFont(16, true);
        const w = g.stringWidth(this.msg) + 40;
        box(ctx, W / 2 - w / 2, 324, w, 38, 10, 'rgba(14,16,28,0.96)', this.msgGood ? 'rgb(120,235,140)' : 'rgb(255,90,100)', 2);
        txt(g, this.msg, W / 2, 349, 16, true, this.msgGood ? rgb(150, 245, 165) : rgb(255, 130, 135), 'center');
        ctx.globalAlpha = 1;
      }
    }
  }
  CH.MerchantState = MerchantState;
  CH.UpgradeDraftState = UpgradeDraftState;

  // -------------------------------------------------------------------------
  class RunEndState {
    constructor(sm, ctx, session) {
      this.sm = sm; this.ctx = ctx; this.session = session;
      this.retryBtn = rect(380, 540, 240, 48);
      this.menuBtn = rect(660, 540, 240, 48);
      this.age = 0;
    }
    update(dt, input) {
      this.age += dt;
      if (this.age < 0.4) return;
      if (U.isClicked(this.retryBtn, input) || input.wasKeyPressed('Enter')) {
        this.ctx.eventBus.publish('UiClick'); freshRun(this.sm, this.ctx, this.session);
      } else if (U.isClicked(this.menuBtn, input) || input.wasKeyPressed('Escape')) {
        this.ctx.eventBus.publish('UiClick'); this.sm.replaceAll(new MenuState(this.sm, this.ctx));
      }
    }
    render(g, input) {
      const s = this.session, v = s.victory;
      bgGradient(g, v ? rgb(14, 28, 42) : rgb(32, 12, 20), rgb(10, 11, 18));
      U.drawCentered(g, v ? I().t('end.victory') : I().t('end.gameover'), W / 2, 120, 34, true, v ? rgb(255, 218, 88) : rgb(255, 92, 102));
      if (s.unlockedWorld) {
        const nw = CH.worldById(s.unlockedWorld);
        U.drawCentered(g, I().t('world.unlocked').replace('%s', I().t('world.' + nw.key)), W / 2, 150, 17, true, nw.color);
      }
      const bx = 340, by = 160, bw = 600, bh = 360;
      g.setColor(rgb(18, 22, 36, 235)); g.fillRoundRect(bx, by, bw, bh, 16);
      g.setColor(v ? rgb(255, 208, 82) : rgb(220, 75, 90)); g.setStroke(1); g.drawRoundRect(bx, by, bw, bh, 16);
      const rows = [
        [I().t('hud.score'), String(s.player.score), rgb(255, 220, 95)],
        s.waveMode
          ? [I().t('wave.reached'), `${I().t('world.' + s.world.key)} – ${I().t('wave.wave')} ${Math.max(1, s.wave)}` + ((s.wavesCleared || 0) > (s.prevBestWave || 0) ? '  ★ ' + I().t('wave.new_best') : ''), rgb(255, 170, 140)]
          : [I().t('end.floor_reached'), `${I().t('world.' + s.world.key)} – ${s.currentFloor} / ${Config.MAX_FLOORS}`, Color.WHITE],
        [I().t('end.kills'), String(s.totalKills), Color.WHITE],
        [I().t('end.damage'), String(Math.round(s.totalDamageDealt)), Color.WHITE],
        [I().t('end.max_combo'), s.player.maxCombo + 'x', rgb(255, 155, 80)],
        [I().t('end.duration'), CH.formatTime(s.runDurationSeconds), Color.WHITE],
        [I().t('hud.seed'), String(s.seed), rgb(135, 215, 255)],
      ];
      if (s.reward) rows.push([I().t('end.coins'), '+' + s.reward.total, rgb(255, 210, 80)]);
      rows.forEach(([label, value, col], i) => {
        const x = bx + 42, y = by + 44 + i * 38, w = bw - 84;
        g.setFont(16, false); g.setColor(rgb(180, 195, 220)); g.drawString(label, x, y);
        g.setFont(17, true); g.setColor(col); g.drawString(value, x + w - g.stringWidth(value), y);
      });
      if (s.reward) {
        const r = s.reward.parts;
        const det = I().fmt('end.coins_detail', r.gold, r.levels, r.floors, r.victory).replace('%s', String(s.reward.mult));
        U.drawCentered(g, det, W / 2, by + bh - 14, 12, false, rgb(190, 175, 120));
        g.setFont(12, false);
      }
      U.drawButton(g, this.retryBtn, I().t('end.play_again'), U.isHovered(this.retryBtn, input), rgb(100, 225, 255));
      U.drawButton(g, this.menuBtn, I().t('end.menu'), U.isHovered(this.menuBtn, input), rgb(200, 212, 235));
    }
  }

  // -------------------------------------------------------------------------
  class HighscoreState {
    constructor(sm, ctx) { this.sm = sm; this.ctx = ctx; this.backBtn = rect(510, 642, 260, 44); }
    update(dt, input) {
      if (input.wasKeyPressed('Escape') || U.isClicked(this.backBtn, input)) { this.ctx.eventBus.publish('UiClick'); this.sm.pop(); }
    }
    render(g, input) {
      bgGradient(g, rgb(11, 13, 24), rgb(18, 16, 32));
      U.drawCentered(g, I().t('hs.title'), W / 2, 62, 30, true, rgb(255, 214, 92));
      const lx = 48, ly = 96, lw = 720, lh = 515;
      g.setColor(rgb(18, 22, 36, 230)); g.fillRoundRect(lx, ly, lw, lh, 14);
      g.setColor(rgb(80, 102, 148)); g.setStroke(1); g.drawRoundRect(lx, ly, lw, lh, 14);
      const pad = (v, n) => String(v).padEnd(n, ' ');
      g.setFont(13, true, true); g.setColor(rgb(145, 200, 255));
      g.drawString(`${pad('#', 3)} ${pad('SCORE', 7)} ${pad('CLASS', 12)} ${pad('DIFF', 10)} ${pad('FLR', 5)} ${pad('KILLS', 6)} ${pad('TIME', 6)} ${pad('RES', 6)}`, lx + 20, ly + 34);
      const scores = this.ctx.saveManager.highscores;
      if (!scores.length) {
        U.drawCentered(g, I().t('hs.empty'), lx + lw / 2, ly + 250, 16, false, rgb(155, 168, 195));
      } else {
        g.setFont(13, false, true);
        scores.forEach((e, i) => {
          g.setColor(i === 0 ? rgb(255, 220, 105) : Color.WHITE);
          g.drawString(`${pad(i + 1, 3)} ${pad(e.score, 7)} ${pad(e.heroClass, 12)} ${pad(e.difficulty, 10)} ${pad(e.floorReached, 5)} ${pad(e.kills, 6)} ${pad(CH.formatTime(e.durationSeconds), 6)} ${pad(e.victory ? 'WIN' : 'RIP', 6)}`,
            lx + 20, ly + 68 + i * 42);
        });
      }
      const rx = 796, ry = 96, rw = 436, rh = 515;
      g.setColor(rgb(18, 22, 36, 230)); g.fillRoundRect(rx, ry, rw, rh, 14);
      g.setColor(rgb(80, 102, 148)); g.drawRoundRect(rx, ry, rw, rh, 14);
      g.setFont(16, true); g.setColor(rgb(255, 214, 92));
      g.drawString(`${I().t('hs.achievements')} (${this.ctx.saveManager.achievements.size}/${CH.ACHIEVEMENTS.length})`, rx + 20, ry + 32);
      let ay = ry + 52;
      for (const a of CH.ACHIEVEMENTS) {
        const un = this.ctx.saveManager.isAchievementUnlocked(a.id);
        g.setColor(un ? rgb(36, 46, 70) : rgb(18, 20, 30)); g.fillRoundRect(rx + 16, ay, rw - 32, 48, 8);
        g.setColor(un ? rgb(255, 205, 72) : rgb(56, 64, 88)); g.drawRoundRect(rx + 16, ay, rw - 32, 48, 8);
        g.setFont(13, true); g.setColor(un ? rgb(255, 225, 115) : rgb(120, 130, 155));
        g.drawString((un ? '[✓] ' : '[ ] ') + a.title(), rx + 28, ay + 20);
        g.setFont(11, false); g.setColor(un ? rgb(205, 216, 236) : rgb(95, 104, 126));
        g.drawString(a.description(), rx + 28, ay + 38);
        ay += 56;
      }
      U.drawButton(g, this.backBtn, I().t('hs.back'), U.isHovered(this.backBtn, input), rgb(115, 215, 255));
    }
  }

  // -------------------------------------------------------------------------
  // Gesamtstatistik: alles, was man über alle Runs gemacht und geschafft hat
  // -------------------------------------------------------------------------
  class StatsState {
    constructor(sm, ctx) { this.sm = sm; this.ctx = ctx; this.backBtn = rect(510, 652, 260, 44); }
    update(dt, input) {
      if (input.wasKeyPressed('Escape') || U.isClicked(this.backBtn, input)) { this.ctx.eventBus.publish('UiClick'); this.sm.pop(); }
    }
    num(v) { return Math.round(v).toLocaleString(I().isDe() ? 'de-CH' : 'en-US'); }
    duration(sec) {
      sec = Math.round(sec);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h > 0 ? `${h} h ${CH.pad2(m)} min` : `${CH.pad2(m)}:${CH.pad2(s)}`;
    }
    panelFrame(g, x, y, w, h, title) {
      g.setColor(rgb(18, 22, 36, 230)); g.fillRoundRect(x, y, w, h, 12);
      g.setColor(rgb(80, 102, 148)); g.setStroke(1); g.drawRoundRect(x, y, w, h, 12);
      g.setFont(15, true); g.setColor(rgb(255, 214, 92)); g.drawString(title, x + 16, y + 25);
    }
    /** Zweispaltige Tabelle: Bezeichnung | Wert */
    keyValues(g, x, y, w, title, rows) {
      const h = 40 + rows.length * 22;
      this.panelFrame(g, x, y, w, h, title);
      rows.forEach(([label, value, col], i) => {
        const ry = y + 50 + i * 22;
        if (i % 2 === 0) { g.setColor(rgb(255, 255, 255, 8)); g.fillRect(x + 8, ry - 15, w - 16, 22); }
        g.setFont(13, false); g.setColor(rgb(180, 195, 220)); g.drawString(label, x + 16, ry);
        g.setFont(13, true); g.setColor(col || Color.WHITE); g.drawString(value, x + w - 16 - g.stringWidth(value), ry);
      });
      return y + h;
    }
    /** Tabelle mit Kopfzeile und rechtsbündigen Zahlenspalten */
    table(g, x, y, w, title, headers, colRight, rows, rowH, leftCols, fontSize) {
      const RH = rowH || 22;
      const isLeft = (j) => j === 0 || (leftCols && leftCols.includes(j));
      const h = 40 + 22 + rows.length * RH;
      this.panelFrame(g, x, y, w, h, title);
      const col = (j) => (j === 0 ? x + 16 : x + colRight[j - 1]);
      g.setFont(12, true); g.setColor(rgb(145, 200, 255));
      headers.forEach((t, j) => g.drawString(t, j === 0 ? col(0) : isLeft(j) ? col(j) : col(j) - g.stringWidth(t), y + 50));
      g.setColor(rgb(80, 102, 148)); g.drawLine(x + 12, y + 56, x + w - 12, y + 56);
      rows.forEach((r, i) => {
        const ry = y + 74 + i * RH;
        if (i % 2 === 0) { g.setColor(rgb(255, 255, 255, 8)); g.fillRect(x + 8, ry - 14, w - 16, RH); }
        r.cells.forEach((t, j) => {
          const L = isLeft(j);
          g.setFont(fontSize || (RH < 22 ? 12 : 13), L); g.setColor(j === 0 ? (r.color || Color.WHITE) : L ? ((j === 4 ? r.color3 : r.color2) || Color.WHITE) : rgb(220, 228, 245));
          g.drawString(t, j === 0 ? col(0) : L ? col(j) : col(j) - g.stringWidth(t), ry);
        });
      });
      return y + h;
    }
    render(g, input) {
      bgGradient(g, rgb(11, 13, 24), rgb(18, 16, 32));
      U.drawCentered(g, I().t('stats.title'), W / 2, 48, 28, true, rgb(255, 150, 90));
      const st = this.ctx.saveManager.stats, save = this.ctx.saveManager;
      const pct = (a, b) => (b > 0 ? Math.round(a / b * 100) + ' %' : '–');
      const dash = (v, f) => (v > 0 ? f(v) : '–');
      if (st.runs === 0) U.drawCentered(g, I().t('stats.empty'), W / 2, 74, 13, false, rgb(155, 168, 195));

      const top = 84, colW = 390;
      const x1 = 40, x2 = 445, x3 = 850;

      // Spalte 1: Überblick & Rekorde
      let y = this.keyValues(g, x1, top, colW, I().t('stats.overview'), [
        [I().t('stats.runs'), this.num(st.runs)],
        [I().t('stats.wins'), this.num(st.wins), rgb(255, 218, 88)],
        [I().t('stats.deaths'), this.num(st.deaths), rgb(255, 110, 120)],
        [I().t('stats.abandoned'), this.num(st.abandoned)],
        [I().t('stats.winrate'), pct(st.wins, st.wins + st.deaths)],
        [I().t('stats.playtime'), this.duration(st.playTime)],
        [I().t('stats.achievements'), `${save.achievements.size} / ${CH.ACHIEVEMENTS.length}`, rgb(255, 205, 72)],
      ]);
      const yRec = this.keyValues(g, x1, y + 14, colW, I().t('stats.records'), [
        [I().t('stats.best_score'), dash(st.bestScore, v => this.num(v)), rgb(255, 220, 95)],
        [I().t('stats.best_level'), dash(st.highestLevel, String)],
        [I().t('stats.best_floor'), dash(st.highestFloor, v => `${v} / ${Config.MAX_FLOORS}`)],
        [I().t('stats.best_combo'), dash(st.maxCombo, v => v + 'x'), rgb(255, 155, 80)],
        [I().t('stats.fastest'), dash(st.fastestWin, v => CH.formatTime(v)), rgb(135, 215, 255)],
      ]);

      // Spalte 2: Kampf & Beute
      y = this.keyValues(g, x2, top, colW, I().t('stats.combat'), [
        [I().t('stats.kills'), this.num(st.kills)],
        [I().t('stats.bosskills'), this.num(st.bossKills), rgb(255, 90, 120)],
        [I().t('stats.dmg_dealt'), this.num(st.damageDealt)],
        [I().t('stats.dmg_taken'), this.num(st.damageTaken), rgb(255, 120, 120)],
        [I().t('stats.hits_taken'), this.num(st.hitsTaken)],
        [I().t('stats.attacks'), this.num(st.attacks)],
        [I().t('stats.crits'), `${this.num(st.crits)} (${pct(st.crits, st.attacks)})`, rgb(255, 224, 96)],
        [I().t('stats.dashes'), this.num(st.dashes)],
        [I().t('stats.skills'), `${this.num(st.skillsQ)} / ${this.num(st.skillsE)}`],
      ]);
      this.keyValues(g, x2, y + 14, colW, I().t('stats.loot'), [
        [I().t('stats.gold'), this.num(st.goldCollected), rgb(255, 212, 70)],
        [I().t('stats.chests'), this.num(st.chestsOpened)],
        [I().t('stats.shrines'), `${this.num(st.shrinesUsed)} / ${this.num(st.altarsUsed)}`],
        [I().t('stats.levelups'), this.num(st.levelUps)],
        [I().t('stats.upgrades'), this.num(st.upgradesChosen)],
        [I().t('stats.potions'), `${this.num(st.potions)} / ${this.num(st.shieldOrbs)}`],
        [I().t('stats.portals'), this.num(st.portalsUsed)],
      ]);

      // Spalte 3: Gegner, Klassen, Schwierigkeit
      const enemyIds = ENEMY_IDS;
      // Zwei Gegner pro Zeile, damit alle 28 aus allen Welten passen
      const erows = [];
      const short = (id) => { const n = I().t('enemy.' + id); return n.split(',')[0]; };
      for (let i = 0; i < enemyIds.length; i += 3) {
        const [a, b, c3] = [enemyIds[i], enemyIds[i + 1], enemyIds[i + 2]];
        const n = (id) => (id ? this.num(st.killsByType[id] || 0) : '');
        erows.push({ cells: [short(a), n(a), b ? short(b) : '', n(b), c3 ? short(c3) : '', n(c3)], color: CH.EnemyType[a].color, color2: b ? CH.EnemyType[b].color : null, color3: c3 ? CH.EnemyType[c3].color : null });
      }
      y = this.table(g, x3, top, colW, I().t('stats.enemies'), ['', '', '', '', '', ''], [122, 132, 246, 256, colW - 16],
        erows, 18, [2, 4], 11);
      y = this.table(g, x3, y + 14, colW, I().t('stats.classes'),
        [I().t('stats.col_class'), I().t('stats.col_runs'), I().t('stats.col_wins'), I().t('stats.col_best'), I().t('stats.col_floor')], [190, 245, 320, colW - 16],
        CH.HERO_CLASSES.map(hc => {
          const c = st.perClass[hc.id] || { runs: 0, wins: 0, bestScore: 0, bestFloor: 0 };
          return { cells: [hc.displayName(), this.num(c.runs), this.num(c.wins), dash(c.bestScore, v => this.num(v)), dash(c.bestFloor, String)], color: hc.accentColor };
        }), 18);
      this.table(g, x1, yRec + 14, colW, I().t('stats.difficulties'),
        [I().t('stats.col_diff'), I().t('stats.col_runs'), I().t('stats.col_wins'), I().t('stats.col_best')], [190, 260, colW - 16],
        CH.DIFFICULTIES.map(d => {
          const c = st.perDifficulty[d.name] || { runs: 0, wins: 0, bestScore: 0 };
          return { cells: [I().t('diff.' + d.name), this.num(c.runs), this.num(c.wins), dash(c.bestScore, v => this.num(v))] };
        }));

      U.drawButton(g, this.backBtn, I().t('hs.back'), U.isHovered(this.backBtn, input), rgb(255, 150, 90));
    }
  }
  CH.StatsState = StatsState;

  // -------------------------------------------------------------------------
  const HELP = {
    DE: {
      left: ['Steuerung & Spielablauf', [
        'W / A / S / D oder Pfeiltasten : Bewegung',
        'Maus bewegen                    : Zielen',
        'Linksklick oder [J]             : Primärangriff (gedrückt halten)',
        'Leertaste oder Shift            : Dash (Unverwundbarkeit & Trail)',
        '[Q] oder Rechtsklick            : Klassen-Fähigkeit 1',
        '[E]                             : Klassen-Ultimate',
        '[F]                             : Interagieren (Truhe, Schrein, Portal)',
        '[TAB]                           : Große Dungeon-Karte umschalten',
        '[ESC] / [P]                     : Pause-Menü',
        '[M]                             : Audio stummschalten / aktivieren',
        '[L]                             : Sprache Deutsch / Englisch (Menü)',
        '[F11]                           : Vollbild umschalten',
        '',
        'Ziel: Kämpfe dich durch 3 prozedurale Ebenen,',
        'sammle XP für Roguelite-Upgrades und besiege',
        'auf Ebene 3 den Chronos-Wächter Malakor!']],
      right: ['Informatik-Konzepte & Architektur', [
        '1. BSP-Tree & Prims MST:',
        '   Rekursive Raumteilung + Minimaler Spannbaum + Rundwege.',
        '2. Doppel-BFS Graphdurchmesser:',
        '   Start- und Bossraum stets am maximalen Abstand.',
        '3. A*-Pfadfindung (Binär-Heap + Oktil-Heuristik):',
        '   Intelligente Gegnernavigation ohne Corner-Cutting.',
        '4. Recursive Shadowcasting & Bresenham LoS:',
        '   Echtzeit-Fog-of-War über 8 Oktanten & Sichtprüfung.',
        '5. Entwurfsmuster (Design Patterns):',
        '   • State Pattern (Stack-basierte Zustandsmaschine)',
        '   • Strategy Pattern (Klassen- & Gegner-KI-Verhalten)',
        '   • Observer Pattern (GameEventBus)',
        '6. Prozeduraler Audio-Synthesizer (Web Audio API):',
        '   Alle Effekte werden berechnet, keine Audiodateien.',
        '7. Java-kompatibler Zufall: gleicher Seed = gleicher',
        '   Dungeon wie in der Java-Desktop-Version.']],
    },
    EN: {
      left: ['Controls & Gameplay Loop', [
        'W / A / S / D or Arrow Keys     : Move',
        'Mouse Move                      : Aim',
        'Left Click or [J]               : Primary Attack (hold to repeat)',
        'Space or Shift                  : Dash (Invulnerability frames)',
        '[Q] or Right Click              : Class Skill 1',
        '[E]                             : Class Ultimate',
        '[F]                             : Interact (Chest, Shrine, Portal)',
        '[TAB]                           : Toggle Full Map Overlay',
        '[ESC] / [P]                     : Pause Menu',
        '[M]                             : Mute / Unmute Audio',
        '[L]                             : Toggle German / English (menu)',
        '[F11]                           : Toggle Fullscreen',
        '',
        'Goal: Descend through 3 procedural floors,',
        'draft Roguelite upgrades on level-up, and defeat',
        'Malakor, Warden of Chronos on Floor 3!']],
      right: ['CS Algorithms & Architecture', [
        "1. BSP-Tree & Prim's MST:",
        '   Recursive space partitioning + MST + tactical loops.',
        '2. Double-BFS Graph Diameter:',
        '   Places Start and Boss rooms at maximum graph distance.',
        '3. A* Pathfinding (Binary Heap + Octile Heuristic):',
        '   Smart obstacle navigation with corner-cut prevention.',
        '4. Recursive Shadowcasting & Bresenham LoS:',
        '   Real-time 8-octant Fog-of-War & line-of-sight.',
        '5. Software Design Patterns:',
        '   • State Pattern (Stack-based game state machine)',
        '   • Strategy Pattern (Modular AI & hero classes)',
        '   • Observer Pattern (GameEventBus)',
        '6. Procedural Audio Synthesizer (Web Audio API):',
        '   Every effect is computed, zero audio files.',
        '7. Java-compatible RNG: same seed = same dungeon',
        '   as the Java desktop edition.']],
    },
  };

  class HelpState {
    constructor(sm, ctx) { this.sm = sm; this.ctx = ctx; this.backBtn = rect(510, 642, 260, 44); }
    update(dt, input) {
      if (input.wasKeyPressed('Escape') || U.isClicked(this.backBtn, input)) { this.ctx.eventBus.publish('UiClick'); this.sm.pop(); }
    }
    panel(g, x, y, w, h, title, lines) {
      g.setColor(rgb(18, 22, 36, 230)); g.fillRoundRect(x, y, w, h, 14);
      g.setColor(rgb(80, 102, 148)); g.setStroke(1); g.drawRoundRect(x, y, w, h, 14);
      g.setFont(17, true); g.setColor(rgb(255, 214, 92)); g.drawString(title, x + 22, y + 34);
      g.setFont(12, false, true); g.setColor(rgb(208, 218, 240));
      lines.forEach((l, i) => g.drawString(l, x + 22, y + 66 + i * 26));
    }
    render(g, input) {
      bgGradient(g, rgb(11, 13, 24), rgb(18, 16, 32));
      U.drawCentered(g, I().t('help.title'), W / 2, 58, 26, true, rgb(120, 218, 255));
      const t = HELP[I().lang];
      this.panel(g, 60, 95, 560, 520, t.left[0], t.left[1]);
      this.panel(g, 660, 95, 560, 520, t.right[0], t.right[1]);
      U.drawButton(g, this.backBtn, I().t('help.back'), U.isHovered(this.backBtn, input), rgb(115, 215, 255));
    }
  }
})();
