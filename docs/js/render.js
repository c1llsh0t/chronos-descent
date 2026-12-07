/*
 * Rendering: kleine Java2D-ähnliche Grafik-Schicht über Canvas 2D,
 * UI-Hilfen, Welt-Renderer und HUD.
 */
'use strict';
(function () {
  const CH = window.CH;
  const { rgb, Config, Color, Vis, Tile } = CH;
  const W = Config.LOGICAL_WIDTH, H = Config.LOGICAL_HEIGHT;
  const SANS = '"Segoe UI", Inter, Roboto, "Helvetica Neue", Arial, sans-serif';
  const MONO = 'Consolas, "SF Mono", Menlo, "DejaVu Sans Mono", monospace';

  /**
   * Java2D-artige Zeichenfläche. Farbe, Strichstärke und Schrift bleiben – wie in
   * Java – auch nach dem Zurücksetzen der Transformation erhalten.
   */
  class G {
    constructor(ctx) {
      this.ctx = ctx;
      this.style = '#000';
      this.lineWidth = 1;
      this.lineCap = 'butt';
      this.lineJoin = 'miter';
      this.dash = null;
      this.font = `12px ${SANS}`;
      this._appliedFont = null;
    }
    setColor(c) { this.style = c.css; }
    setPaint(p) { this.style = p; }
    setStroke(width, cap, join, dash) {
      this.lineWidth = width;
      this.lineCap = cap || 'butt';
      this.lineJoin = join || 'miter';
      this.dash = dash || null;
    }
    setFont(size, bold, mono) { this.font = `${bold ? 'bold ' : ''}${size}px ${mono ? MONO : SANS}`; }
    applyFill() { this.ctx.fillStyle = this.style; }
    applyStroke() {
      const c = this.ctx;
      c.strokeStyle = this.style;
      c.lineWidth = this.lineWidth;
      c.lineCap = this.lineCap;
      c.lineJoin = this.lineJoin;
      c.setLineDash(this.dash || []);
    }
    applyFont() {
      if (this._appliedFont !== this.font || this.ctx.font !== this.font) {
        this.ctx.font = this.font;
        this._appliedFont = this.font;
      }
    }
    stringWidth(s) { this.applyFont(); return this.ctx.measureText(s).width; }
    ascent() { this.applyFont(); const m = this.ctx.measureText('Hg'); return m.actualBoundingBoxAscent || 10; }

    fillRect(x, y, w, h) { this.applyFill(); this.ctx.fillRect(x, y, w, h); }
    drawRect(x, y, w, h) { this.applyStroke(); this.ctx.strokeRect(x + 0.5, y + 0.5, w, h); }
    ellipsePath(x, y, w, h) {
      const c = this.ctx;
      c.beginPath();
      c.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
    }
    fillOval(x, y, w, h) { if (w <= 0 || h <= 0) return; this.applyFill(); this.ellipsePath(x, y, w, h); this.ctx.fill(); }
    drawOval(x, y, w, h) { if (w <= 0 || h <= 0) return; this.applyStroke(); this.ellipsePath(x, y, w, h); this.ctx.stroke(); }
    roundRectPath(x, y, w, h, arc) {
      if (CH.pixelRect) { CH.pixelRect(this.ctx, x, y, w, h, arc / 2); return; }
      const r = Math.max(0, Math.min(arc / 2, w / 2, h / 2));
      const c = this.ctx;
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.arcTo(x + w, y, x + w, y + r, r);
      c.lineTo(x + w, y + h - r);
      c.arcTo(x + w, y + h, x + w - r, y + h, r);
      c.lineTo(x + r, y + h);
      c.arcTo(x, y + h, x, y + h - r, r);
      c.lineTo(x, y + r);
      c.arcTo(x, y, x + r, y, r);
      c.closePath();
    }
    fillRoundRect(x, y, w, h, arc) { if (w <= 0 || h <= 0) return; this.applyFill(); this.roundRectPath(x, y, w, h, arc); this.ctx.fill(); }
    drawRoundRect(x, y, w, h, arc) { this.applyStroke(); this.roundRectPath(x + 0.5, y + 0.5, w, h, arc); this.ctx.stroke(); }
    polyPath(xs, ys) {
      const c = this.ctx;
      c.beginPath();
      c.moveTo(xs[0], ys[0]);
      for (let i = 1; i < xs.length; i++) c.lineTo(xs[i], ys[i]);
      c.closePath();
    }
    fillPolygon(xs, ys) { this.applyFill(); this.polyPath(xs, ys); this.ctx.fill(); }
    drawPolygon(xs, ys) { this.applyStroke(); this.polyPath(xs, ys); this.ctx.stroke(); }
    drawLine(x1, y1, x2, y2) {
      this.applyStroke();
      const c = this.ctx;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    /** Wie Graphics.drawArc: Winkel in Grad, gegen den Uhrzeigersinn ab 3 Uhr. */
    drawArc(x, y, w, h, startDeg, extentDeg) {
      this.applyStroke();
      const c = this.ctx;
      const a0 = -startDeg * Math.PI / 180;
      const a1 = -(startDeg + extentDeg) * Math.PI / 180;
      c.beginPath();
      c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, a0, a1, extentDeg > 0);
      c.stroke();
    }
    drawString(s, x, y) { this.applyFont(); this.applyFill(); this.ctx.fillText(s, x, y); }
    rotate(theta, cx, cy) {
      const c = this.ctx;
      c.translate(cx, cy); c.rotate(theta); c.translate(-cx, -cy);
    }
    getTransform() { return this.ctx.getTransform(); }
    setTransform(m) { this.ctx.setTransform(m); }
    setAlpha(a) { this.ctx.globalAlpha = a; }
    linearGradient(x0, y0, c0, x1, y1, c1) {
      const gr = this.ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, c0.css); gr.addColorStop(1, c1.css);
      return gr;
    }
    radialGradient(cx, cy, r, stops) {
      const gr = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      for (const [o, col] of stops) gr.addColorStop(o, col.css);
      return gr;
    }
  }
  CH.G = G;

  // -------------------------------------------------------------------------
  const UiHelper = {
    isHovered(r, input) { return input.mouseX >= r.x && input.mouseX < r.x + r.w && input.mouseY >= r.y && input.mouseY < r.y + r.h; },
    isClicked(r, input) { return this.isHovered(r, input) && input.wasMousePressed(CH.Input.BUTTON1); },
    drawButton(g, r, text, hovered, accent) {
      g.setColor(hovered ? rgb(36, 44, 72) : rgb(20, 24, 40));
      g.fillRoundRect(r.x, r.y, r.w, r.h, 10);
      g.setColor(hovered ? accent : rgb(75, 92, 130));
      g.setStroke(hovered ? 2.2 : 1.5);
      g.drawRoundRect(r.x, r.y, r.w, r.h, 10);
      g.setFont(15, true);
      const tw = g.stringWidth(text);
      g.setColor(hovered ? Color.WHITE : rgb(218, 226, 245));
      g.drawString(text, r.x + (r.w - tw) / 2, r.y + r.h / 2 + 5);
    },
    drawCentered(g, text, cx, y, size, bold, color, mono) {
      g.setFont(size, bold, mono);
      g.setColor(color);
      g.drawString(text, cx - g.stringWidth(text) / 2, y);
    },
    wrapText(g, text, maxWidth) {
      const lines = [];
      if (!text) return lines;
      let cur = '';
      for (const w of text.split(/\s+/)) {
        if (!cur) cur = w;
        else if (g.stringWidth(cur + ' ' + w) <= maxWidth) cur += ' ' + w;
        else { lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      return lines;
    },
  };
  CH.UiHelper = UiHelper;
  CH.rect = (x, y, w, h) => ({ x, y, w, h });


  /** Pixel-Art-Ecken: statt runder Ecken zwei Pixelstufen (überall in Menüs, HUD und Karten). */
  CH.pixelRect = function (c, x, y, w, h, r) {
    const s = r >= 3 ? Math.min(3, Math.floor(Math.min(w, h) / 6)) : (r > 0 ? 1.5 : 0);
    c.beginPath();
    if (s <= 0 || w < 8 || h < 8) { c.rect(x, y, w, h); return c; }
    const t = 2 * s;
    c.moveTo(x + t, y); c.lineTo(x + w - t, y); c.lineTo(x + w - t, y + s); c.lineTo(x + w - s, y + s); c.lineTo(x + w - s, y + t);
    c.lineTo(x + w, y + t); c.lineTo(x + w, y + h - t); c.lineTo(x + w - s, y + h - t); c.lineTo(x + w - s, y + h - s);
    c.lineTo(x + w - t, y + h - s); c.lineTo(x + w - t, y + h); c.lineTo(x + t, y + h); c.lineTo(x + t, y + h - s);
    c.lineTo(x + s, y + h - s); c.lineTo(x + s, y + h - t); c.lineTo(x, y + h - t); c.lineTo(x, y + t); c.lineTo(x + s, y + t);
    c.lineTo(x + s, y + s); c.lineTo(x + t, y + s); c.closePath();
    return c;
  };

  // Kleine Absicherung für ältere Browser ohne CanvasRenderingContext2D.roundRect
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rr = Math.max(0, Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2));
      this.moveTo(x + rr, y); this.arcTo(x + w, y, x + w, y + h, rr); this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr); this.arcTo(x, y, x + w, y, rr); this.closePath();
      return this;
    };
  }
  // Alle abgerundeten Rechtecke als Pixel-Stufen (fügt keinen neuen Pfad an, wie roundRect: beginPath bleibt beim Aufrufer)
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rr = typeof r === 'number' ? r : 0;
    const s = rr >= 3 ? Math.min(3, Math.floor(Math.min(w, h) / 6)) : (rr > 0 ? 1.5 : 0);
    if (s <= 0 || w < 8 || h < 8) { this.rect(x, y, w, h); return this; }
    const t = 2 * s;
    this.moveTo(x + t, y); this.lineTo(x + w - t, y); this.lineTo(x + w - t, y + s); this.lineTo(x + w - s, y + s); this.lineTo(x + w - s, y + t);
    this.lineTo(x + w, y + t); this.lineTo(x + w, y + h - t); this.lineTo(x + w - s, y + h - t); this.lineTo(x + w - s, y + h - s);
    this.lineTo(x + w - t, y + h - s); this.lineTo(x + w - t, y + h); this.lineTo(x + t, y + h); this.lineTo(x + t, y + h - s);
    this.lineTo(x + s, y + h - s); this.lineTo(x + s, y + h - t); this.lineTo(x, y + h - t); this.lineTo(x, y + t); this.lineTo(x + s, y + t);
    this.lineTo(x + s, y + s); this.lineTo(x + t, y + s); this.closePath();
    return this;
  };

  // -------------------------------------------------------------------------
  // Welt-Renderer (1.4.0-web): prozedurale Texturen, weiche Lichtkarte,
  // additive Leuchteffekte, detaillierte Vektor-Sprites und Bildschirmeffekte.
  // Alles hier ist reine Darstellung – Zufall in diesem Abschnitt beeinflusst
  // das Spielgeschehen nicht.
  // -------------------------------------------------------------------------
  const BG = rgb(8, 9, 16);
  const TS = Config.TILE_SIZE;
  const TAU = Math.PI * 2;
  const TEX = 2; // Texturen in doppelter Auflösung für scharfe Darstellung
  const FRONT_H = 16; // Höhe der sichtbaren Wand-Vorderseite

  const THEMES = {
    1: { id: 1, floor: [38, 37, 48], wallTop: [58, 57, 74], wallFront: [46, 44, 60], decal: 'moss', accent: [110, 170, 90], dust: [255, 190, 120] },
    2: { id: 2, floor: [34, 40, 55], wallTop: [52, 63, 88], wallFront: [38, 47, 67], decal: 'crystal', accent: [100, 225, 255], dust: [140, 225, 255] },
    3: { id: 3, floor: [44, 28, 46], wallTop: [74, 42, 72], wallFront: [52, 28, 52], decal: 'rune', accent: [225, 95, 255], dust: [235, 130, 255] },
    // Lava-Welt: dunkler Basalt mit glühenden Rissen
    21: { id: 21, floor: [44, 32, 30], wallTop: [72, 46, 40], wallFront: [56, 34, 30], decal: 'lava', accent: [255, 130, 50], dust: [255, 150, 70], fog: [255, 110, 50] },
    22: { id: 22, floor: [40, 28, 28], wallTop: [78, 40, 34], wallFront: [58, 30, 26], decal: 'lava', accent: [255, 110, 40], dust: [255, 130, 60], fog: [255, 90, 40] },
    23: { id: 23, floor: [36, 24, 26], wallTop: [70, 34, 34], wallFront: [52, 24, 26], decal: 'lava', accent: [255, 90, 40], dust: [255, 110, 60], fog: [255, 70, 50] },
    // Welt der Toten: kalter grauer Stein mit grünem Seelenleuchten
    41: { id: 41, floor: [36, 40, 40], wallTop: [60, 66, 66], wallFront: [44, 48, 50], decal: 'ecto', accent: [130, 255, 180], dust: [160, 255, 200], fog: [120, 220, 170] },
    42: { id: 42, floor: [32, 36, 40], wallTop: [56, 62, 70], wallFront: [40, 44, 52], decal: 'ecto', accent: [140, 240, 220], dust: [170, 255, 230], fog: [120, 200, 200] },
    43: { id: 43, floor: [30, 30, 38], wallTop: [56, 54, 70], wallFront: [40, 38, 52], decal: 'ecto', accent: [150, 255, 200], dust: [190, 255, 220], fog: [130, 210, 190] },
  };
  // Grasland (hell, Tag) und Verlassenes Schloss
  for (const f of [1, 2, 3]) {
    THEMES[10 + f] = { id: 10 + f, floor: [76 - f * 4, 156 - f * 8, 62], wallTop: [28, 64, 40], wallFront: [30, 70, 42], decal: 'leaf', accent: [190, 255, 150], dust: [255, 250, 210], fog: [210, 240, 200], light: 0.32 };
    THEMES[30 + f] = { id: 30 + f, floor: [150, 98, 58], wallTop: [64, 58, 72], wallFront: [146, 136, 140], decal: 'dust', accent: [255, 200, 120], dust: [230, 220, 200], fog: [150, 150, 200], light: 0.95 };
  }
  CH.themeColors = (id) => THEMES[id] || THEMES[1];

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, y, s) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const cl255 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const ca = (c, a = 1) => `rgba(${cl255(c[0])},${cl255(c[1])},${cl255(c[2])},${a})`;
  const cadd = (c, d) => [c[0] + d, c[1] + d, c[2] + d];
  /** Farbe aufhellen (f > 0) oder abdunkeln (f < 0) und als CSS-String liefern. */
  function sh(c, f, a = 1) {
    let r = c.r, g = c.g, b = c.b;
    if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  }
  function mkCanvas(w, h, scale = TEX) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    return [c, x];
  }
  function circlePath(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); }

  // ------------------------------------------------------------ Sprites (Cache)
  const glowCache = new Map();
  function glowSprite(c) {
    const key = c.r * 65536 + c.g * 256 + c.b;
    let s = glowCache.get(key);
    if (!s) {
      const [cv, x] = mkCanvas(64, 64, 1);
      const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${c.r},${c.g},${c.b},1)`);
      gr.addColorStop(0.25, `rgba(${c.r},${c.g},${c.b},0.55)`);
      gr.addColorStop(0.6, `rgba(${c.r},${c.g},${c.b},0.14)`);
      gr.addColorStop(1, `rgba(${c.r},${c.g},${c.b},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      s = cv; glowCache.set(key, s);
    }
    return s;
  }
  let shadowSpr = null;
  function shadowSprite() {
    if (!shadowSpr) {
      const [cv, x] = mkCanvas(64, 32, 1);
      const gr = x.createRadialGradient(32, 16, 0, 32, 16, 32);
      gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.setTransform(1, 0, 0, 0.5, 0, 0); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      shadowSpr = cv;
    }
    return shadowSpr;
  }
  function glow(ctx, c, x, y, rad, alpha) {
    if (alpha <= 0.003 || rad <= 0.5) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glowSprite(c), x - rad, y - rad, rad * 2, rad * 2);
  }
  function shadow(ctx, x, y, w, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(shadowSprite(), x - w, y - w * 0.3, w * 2, w * 0.6);
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ Kachel-Texturen
  const themeTex = {};
  function buildTheme(th) {
    const T = { floors: [], wallTops: [], wallFronts: [] };
    const grout = cadd(th.floor, -16);
    for (let v = 0; v < 10; v++) {
      const R = mulberry(1000 + v * 97 + th.id * 7919);
      const [c, x] = mkCanvas(TS, TS);
      x.fillStyle = ca(grout); x.fillRect(0, 0, TS, TS);
      const hTS = TS / 2;
      const layout = v % 3;
      const slabs = layout === 0 ? [[1, 1, TS - 2, TS - 2]]
        : layout === 1 ? [[1, 1, TS - 2, hTS - 1.5], [1, hTS + 0.5, TS - 2, hTS - 1.5]]
          : [[1, 1, hTS - 1.5, hTS - 1.5], [hTS + 0.5, 1, hTS - 1.5, hTS - 1.5], [1, hTS + 0.5, hTS - 1.5, hTS - 1.5], [hTS + 0.5, hTS + 0.5, hTS - 1.5, hTS - 1.5]];
      for (const [sx, sy, w, h] of slabs) {
        x.fillStyle = ca(cadd(th.floor, (R() - 0.5) * 9)); x.fillRect(sx, sy, w, h);
        const lg = x.createLinearGradient(sx, sy, sx + w, sy + h);
        lg.addColorStop(0, 'rgba(255,255,255,0.045)'); lg.addColorStop(1, 'rgba(0,0,0,0.08)');
        x.fillStyle = lg; x.fillRect(sx, sy, w, h);
        x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(sx, sy, w, 0.75); x.fillRect(sx, sy, 0.75, h);
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(sx, sy + h - 0.75, w, 0.75); x.fillRect(sx + w - 0.75, sy, 0.75, h);
      }
      for (let i = 0; i < 80; i++) {
        const light = R() < 0.45;
        x.fillStyle = light ? `rgba(255,255,255,${0.025 + R() * 0.05})` : `rgba(0,0,0,${0.05 + R() * 0.1})`;
        const s = R() < 0.8 ? 0.5 : 1;
        x.fillRect(R() * TS, R() * TS, s, s);
      }
      if (v === 4 || v === 5) { // Riss
        let px = 6 + R() * (TS - 12), py = 6 + R() * (TS - 12);
        const pts = [[px, py]];
        for (let i = 0; i < 4; i++) { px += (R() - 0.5) * 16; py += (R() - 0.5) * 16; pts.push([px, py]); }
        for (const [col, off, lw] of [['rgba(0,0,0,0.45)', 0, 0.9], ['rgba(255,255,255,0.06)', 0.6, 0.6]]) {
          x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
          pts.forEach(([a, b], i) => (i ? x.lineTo(a + off, b + off) : x.moveTo(a + off, b + off)));
          x.stroke();
        }
      }
      if (v === 6 || v === 7) { // Ebenen-typische Verzierung
        const cx = 8 + R() * (TS - 16), cy = 8 + R() * (TS - 16);
        if (th.decal === 'moss') {
          for (let i = 0; i < 9; i++) {
            x.fillStyle = `rgba(${90 + R() * 40},${140 + R() * 50},${70 + R() * 30},${0.12 + R() * 0.16})`;
            circlePath(x, cx + (R() - 0.5) * 14, cy + (R() - 0.5) * 10, 1.5 + R() * 4); x.fill();
          }
        } else if (th.decal === 'crystal') {
          const gr = x.createRadialGradient(cx, cy, 0, cx, cy, 12);
          gr.addColorStop(0, 'rgba(100,225,255,0.18)'); gr.addColorStop(1, 'rgba(100,225,255,0)');
          x.fillStyle = gr; x.fillRect(cx - 12, cy - 12, 24, 24);
          for (let i = 0; i < 3; i++) {
            const a = -Math.PI / 2 + (R() - 0.5) * 1.6, l = 4 + R() * 6, bx = cx + (R() - 0.5) * 8, by = cy + (R() - 0.5) * 6;
            const tx = bx + Math.cos(a) * l, ty = by + Math.sin(a) * l, nx = -Math.sin(a) * 1.6, ny = Math.cos(a) * 1.6;
            x.fillStyle = `rgba(120,230,255,${0.55 + R() * 0.3})`;
            x.beginPath(); x.moveTo(bx + nx, by + ny); x.lineTo(tx, ty); x.lineTo(bx - nx, by - ny); x.closePath(); x.fill();
            x.strokeStyle = 'rgba(220,250,255,0.6)'; x.lineWidth = 0.5; x.beginPath(); x.moveTo(bx, by); x.lineTo(tx, ty); x.stroke();
          }
        } else {
          x.strokeStyle = 'rgba(225,95,255,0.22)'; x.lineWidth = 0.9;
          circlePath(x, cx, cy, 7); x.stroke();
          x.beginPath();
          for (let i = 0; i < 3; i++) { const a = R() * TAU; x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7); }
          x.stroke();
        }
      }
      if (v === 8) { // Geröll
        for (let i = 0; i < 6; i++) {
          const px = 6 + R() * (TS - 12), py = 6 + R() * (TS - 12), r = 1 + R() * 2.4;
          x.fillStyle = ca(cadd(th.wallTop, 10 + R() * 20)); x.beginPath(); x.ellipse(px, py, r * 1.3, r, R() * 3, 0, TAU); x.fill();
          x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(px + 0.6, py + 0.8, r * 1.3, r * 0.6, 0, 0, Math.PI); x.fill();
        }
      }
      if (v === 9) { // Knochen
        const cx = 12 + R() * (TS - 24), cy = 12 + R() * (TS - 24);
        for (let k = 0; k < 2; k++) {
          const a = R() * Math.PI, l = 6 + R() * 3;
          const x1 = cx - Math.cos(a) * l, y1 = cy - Math.sin(a) * l, x2 = cx + Math.cos(a) * l, y2 = cy + Math.sin(a) * l;
          x.strokeStyle = 'rgba(205,198,178,0.55)'; x.lineWidth = 1.6; x.lineCap = 'round';
          x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
          x.fillStyle = 'rgba(215,208,188,0.6)';
          for (const [ex, ey] of [[x1, y1], [x2, y2]]) { circlePath(x, ex, ey, 1.5); x.fill(); }
        }
      }
      T.floors.push(c);
    }
    for (let v = 0; v < 4; v++) {
      const R = mulberry(5000 + v * 31 + th.id * 104729);
      const [c, x] = mkCanvas(TS, TS);
      x.fillStyle = ca(cadd(th.wallTop, -14)); x.fillRect(0, 0, TS, TS);
      const rows = 4, rh = TS / rows;
      for (let r = 0; r < rows; r++) {
        let px = r % 2 ? -7 : 0;
        while (px < TS) {
          const w = 13 + R() * 11;
          const bx = px + 0.6, by = r * rh + 0.6, bw = w - 1.2, bh = rh - 1.2;
          x.fillStyle = ca(cadd(th.wallTop, (R() - 0.5) * 12)); x.fillRect(bx, by, bw, bh);
          x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(bx, by, bw, 0.8);
          x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(bx, by + bh - 0.8, bw, 0.8);
          px += w;
        }
      }
      for (let i = 0; i < 60; i++) {
        x.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.03 + R() * 0.04})` : `rgba(0,0,0,${0.06 + R() * 0.08})`;
        x.fillRect(R() * TS, R() * TS, 0.6, 0.6);
      }
      T.wallTops.push(c);

      const [fc, fx] = mkCanvas(TS, FRONT_H);
      fx.fillStyle = ca(cadd(th.wallFront, -18)); fx.fillRect(0, 0, TS, FRONT_H);
      const brh = (FRONT_H - 1) / 3;
      for (let r = 0; r < 3; r++) {
        let px = r % 2 ? -6 : 0;
        while (px < TS) {
          const w = 10 + R() * 6;
          fx.fillStyle = ca(cadd(th.wallFront, (R() - 0.5) * 12)); fx.fillRect(px + 0.5, 1 + r * brh + 0.5, w - 1, brh - 1);
          fx.fillStyle = 'rgba(255,255,255,0.06)'; fx.fillRect(px + 0.5, 1 + r * brh + 0.5, w - 1, 0.6);
          px += w;
        }
      }
      const lg = fx.createLinearGradient(0, 0, 0, FRONT_H);
      lg.addColorStop(0, 'rgba(255,255,255,0.05)'); lg.addColorStop(1, 'rgba(0,0,0,0.42)');
      fx.fillStyle = lg; fx.fillRect(0, 0, TS, FRONT_H);
      fx.fillStyle = 'rgba(255,255,255,0.16)'; fx.fillRect(0, 0, TS, 1);
      if (v === 3) { // Moos, Kristallader oder glühender Riss
        if (th.decal === 'moss') {
          for (let i = 0; i < 5; i++) { fx.fillStyle = `rgba(95,150,80,${0.3 + R() * 0.3})`; fx.fillRect(4 + R() * (TS - 8), 1, 1.2, 2 + R() * 7); }
        } else {
          fx.strokeStyle = th.decal === 'crystal' ? 'rgba(110,230,255,0.55)' : 'rgba(235,110,255,0.5)'; fx.lineWidth = 0.8;
          fx.beginPath(); let px = 8 + R() * 20, py = 2; fx.moveTo(px, py);
          for (let i = 0; i < 4; i++) { px += (R() - 0.3) * 6; py += 3; fx.lineTo(px, py); }
          fx.stroke();
        }
      }
      T.wallFronts.push(fc);
    }
    // Säule
    const [pc, px] = mkCanvas(TS, TS);
    const pg = px.createRadialGradient(TS / 2, TS - 9, 0, TS / 2, TS - 9, TS / 2);
    pg.addColorStop(0, 'rgba(0,0,0,0.55)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
    px.fillStyle = pg; px.fillRect(0, TS - 22, TS, 22);
    px.fillStyle = ca(cadd(th.wallFront, -10)); px.fillRect(8, TS - 14, TS - 16, 8);
    px.fillStyle = 'rgba(255,255,255,0.1)'; px.fillRect(8, TS - 14, TS - 16, 1);
    const sg = px.createLinearGradient(11, 0, TS - 11, 0);
    sg.addColorStop(0, ca(cadd(th.wallFront, -14))); sg.addColorStop(0.35, ca(cadd(th.wallTop, 22)));
    sg.addColorStop(0.7, ca(th.wallFront)); sg.addColorStop(1, ca(cadd(th.wallFront, -22)));
    px.fillStyle = sg; px.fillRect(12, 9, TS - 24, TS - 22);
    px.fillStyle = 'rgba(0,0,0,0.25)'; px.fillRect(12, 15, TS - 24, 1); px.fillRect(12, TS - 18, TS - 24, 1);
    px.fillStyle = ca(cadd(th.wallTop, 6)); px.beginPath(); px.ellipse(TS / 2, 9, (TS - 18) / 2, 5, 0, 0, TAU); px.fill();
    px.fillStyle = ca(cadd(th.wallTop, 26)); px.beginPath(); px.ellipse(TS / 2, 8, (TS - 22) / 2, 3.4, 0, 0, TAU); px.fill();
    T.pillar = pc;
    // Umgebungsverdeckung (Ambient Occlusion) entlang der Wände
    const [ao1, a1] = mkCanvas(TS, 18, 1);
    let ag = a1.createLinearGradient(0, 0, 0, 18); ag.addColorStop(0, 'rgba(0,0,0,0.5)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
    a1.fillStyle = ag; a1.fillRect(0, 0, TS, 18);
    const [ao2, a2] = mkCanvas(11, TS, 1);
    ag = a2.createLinearGradient(0, 0, 11, 0); ag.addColorStop(0, 'rgba(0,0,0,0.32)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
    a2.fillStyle = ag; a2.fillRect(0, 0, 11, TS);
    const [ao3, a3] = mkCanvas(11, TS, 1);
    ag = a3.createLinearGradient(11, 0, 0, 0); ag.addColorStop(0, 'rgba(0,0,0,0.32)'); ag.addColorStop(1, 'rgba(0,0,0,0)');
    a3.fillStyle = ag; a3.fillRect(0, 0, 11, TS);
    T.aoTop = ao1; T.aoLeft = ao2; T.aoRight = ao3;
    return T;
  }
  function texFor(floor) {
    const th = THEMES[floor] || THEMES[1];
    if (!themeTex[th.id]) {
      const T = buildTheme(th);
      // Pixel-Art-Kacheln ersetzen die weichen Texturen (Schatten an Wänden bleiben)
      const st = CH.ART && CH.ART.maps ? CH.ART.maps.style(th.id) : 'vault';
      if (st !== 'vault') Object.assign(T, CH.ART.maps.tiles(th, st));
      else if (CH.PX) Object.assign(T, CH.PX.tiles(th));
      T.style = st;
      themeTex[th.id] = T;
    }
    return themeTex[th.id];
  }

  let vignetteCv = null, hurtCv = null;
  function screenOverlays() {
    if (!vignetteCv) {
      let [c, x] = mkCanvas(W, H, 0.5);
      let gr = x.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.95);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      vignetteCv = c;
      [c, x] = mkCanvas(W, H, 0.5);
      gr = x.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.9);
      gr.addColorStop(0, 'rgba(200,0,20,0)'); gr.addColorStop(1, 'rgba(200,0,20,0.6)');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      hurtCv = c;
    }
  }

  const C_WHITE = rgb(255, 255, 255);
  const C_GOLD = rgb(255, 210, 90);
  const C_TORCH = rgb(255, 140, 50);

  // ------------------------------------------------------------ Deko (rein optisch, deterministisch)
  const isOpen = (t) => t !== Tile.WALL && t !== Tile.VOID;
  /** Boden-Deko für Raumkacheln: Spinnweben, Kerzen, Pfützen, Totenköpfe. */
  function floorDecor(map, tx, ty, floorN) {
    if (map.getTile(tx, ty) !== Tile.FLOOR) return null;
    const h = hash2(tx, ty, floorN + 77) % 1000;
    const up = map.getTile(tx, ty - 1) === Tile.WALL, lf = map.getTile(tx - 1, ty) === Tile.WALL, rt = map.getTile(tx + 1, ty) === Tile.WALL;
    if (up && lf && h < 650) return 'webL';
    if (up && rt && h < 650) return 'webR';
    if (up && h < 70) return 'candles';
    if ((up || lf || rt) && h >= 70 && h < 110) return 'skulls';
    if (!up && !lf && !rt && h < 18) return 'puddle';
    if (!up && !lf && !rt && h >= 18 && h < 30) return 'stain';
    return null;
  }
  /** Wand-Deko auf sichtbaren Wand-Vorderseiten: Banner, Ketten, Kristalle/Runen/Moos, Nischen. */
  function wallDecor(map, tx, ty, floorN) {
    if (map.getTile(tx, ty) !== Tile.WALL || map.getTile(tx, ty + 1) !== Tile.FLOOR) return null;
    const h = hash2(tx, ty, floorN + 33) % 100;
    const sideWalls = map.getTile(tx - 1, ty) === Tile.WALL && map.getTile(tx + 1, ty) === Tile.WALL
      && map.getTile(tx - 1, ty + 1) === Tile.FLOOR && map.getTile(tx + 1, ty + 1) === Tile.FLOOR;
    // Banner (4 Muster) jetzt viel häufiger; nie zwei direkt nebeneinander
    const leftBanner = (hash2(tx - 1, ty, floorN + 33) % 100) < 24;
    if (h < 24 && (sideWalls || h < 14) && !leftBanner) return 'banner' + (hash2(tx, ty, floorN + 5) % 4);
    if (h >= 24 && h < 31) return 'chains';
    if (h >= 31 && h < 40) return 'theme';
    if (h >= 40 && h < 44) return 'niche';
    return null;
  }
  // Leichtes Rauschen mit niedriger Frequenz gegen das „Kachel-Muster“
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const r = (a, b) => (hash2(a, b, s) % 1000) / 1000;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (r(xi, yi) * (1 - u) + r(xi + 1, yi) * u) * (1 - v) + (r(xi, yi + 1) * (1 - u) + r(xi + 1, yi + 1) * u) * v;
  }

  class WorldRenderer {
    constructor() {
      this.lm = null; this.lmCtx = null; this.lmImg = null;
      this.lastTime = null; this.dt = 0;
      this.embers = []; this.motes = [];
      for (let i = 0; i < 46; i++) {
        this.motes.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.8, ph: Math.random() * TAU, vx: (Math.random() - 0.5) * 8, vy: -2 - Math.random() * 6 });
      }
    }

    /** deferOverlay: im Pixel-Modus wird die scharfe Ebene danach separat mit renderOverlay() gezeichnet. */
    render(g, session, mouseX, mouseY, time, deferOverlay) {
      const ctx = g.ctx;
      this.dt = this.lastTime === null ? 0 : CH.clamp(time - this.lastTime, 0, 0.05);
      this.lastTime = time;
      g.setColor(BG);
      g.fillRect(0, 0, W, H);
      const map = session.map, cam = session.camera;
      const camX = cam.getX(), camY = cam.getY();
      const floorN = session.themeId || session.currentFloor;
      const theme = THEMES[floorN] || THEMES[1];
      const T = texFor(floorN);
      if (CH.PX) CH.PX.style = T.style || 'vault';
      const minTx = Math.max(0, Math.floor(camX / TS) - 1);
      const maxTx = Math.min(map.cols - 1, Math.ceil((camX + W) / TS) + 1);
      const minTy = Math.max(0, Math.floor(camY / TS) - 1);
      const maxTy = Math.min(map.rows - 1, Math.ceil((camY + H) / TS) + 1);
      const visible = (wx, wy) => map.getVisibility(map.worldToTile(wx), map.worldToTile(wy)) === Vis.VISIBLE;

      this.decorLights = [];
      // 1) Kacheln (statische Ebene wird zwischengespeichert, Fallen werden live gezeichnet)
      this.tileLayer(ctx, map, T, floorN, minTx, minTy, maxTx, maxTy, camX, camY);
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const ttype = map.getTile(tx, ty);
          if (ttype === Tile.FLOOR || ttype === Tile.WALL) {
            if (map.getVisibility(tx, ty) !== Vis.VISIBLE) continue;
            if (ttype === Tile.FLOOR && !map.hasTorchAt(tx, ty)) { if (floorDecor(map, tx, ty, floorN) === 'candles') this.decorLights.push([tx * TS, ty * TS, 'candles']); }
            else { const wd = wallDecor(map, tx, ty, floorN); if (wd === 'theme' && theme.decal !== 'moss') this.decorLights.push([tx * TS, ty * TS, 'crystal']); }
            continue;
          }
          if (ttype !== Tile.SPIKE_TRAP || map.getVisibility(tx, ty) === Vis.UNSEEN) continue;
          this.spikeTrap(ctx, Math.round(tx * TS - camX), Math.round(ty * TS - camY), session.trapTimer, time);
        }
      }

      // 1b) Bleibende Kampfspuren
      if (session.decals) for (const d of session.decals) this.decal(ctx, d, d.x - camX, d.y - camY, session.runDurationSeconds);

      // 2) Raum-Verzierungen am Boden
      for (const r of map.rooms) {
        if (!r.discovered) continue;
        const rc = r.centerWorld();
        const rx = rc.x - camX, ry = rc.y - camY;
        if (rx < -260 || rx > W + 260 || ry < -260 || ry > H + 260) continue;
        this.roomDecor(ctx, r, rx, ry, time);
      }

      // 3) Feuerschalen (Sockel)
      for (const t of map.torches) {
        if (map.getVisibility(map.worldToTile(t.x), map.worldToTile(t.y)) === Vis.UNSEEN) continue;
        const sx = t.x - camX, sy = t.y - camY;
        if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
        this.brazierBase(ctx, sx, sy);
      }

      // 4) Objekte & Figuren, nach Tiefe (y) sortiert
      const draws = [];
      for (const prop of session.props) {
        if (map.getVisibility(map.worldToTile(prop.x), map.worldToTile(prop.y)) === Vis.UNSEEN) continue;
        draws.push({ y: prop.type === 'SHOP_DOOR' ? prop.y - 60 : prop.y, k: 0, o: prop });
      }
      for (const e of session.enemies) {
        if (!e.active || !visible(e.x, e.y)) continue;
        draws.push({ y: e.y, k: 1, o: e });
      }
      draws.push({ y: session.player.y, k: 2, o: session.player });
      // Nekromant: leuchtender Ring unter dem Spieler, damit man ihn im Gewühl findet
      if (false) {
        const pl = session.player, ac = pl.heroClass.accentColor, px0 = pl.x - camX, py0 = pl.y - camY + 12;
        ctx.save();
        ctx.strokeStyle = `rgba(${ac.r},${ac.g},${ac.b},${0.55 + 0.2 * Math.sin(time * 4)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(px0, py0, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      for (const m of session.player.minions || []) if (visible(m.x, m.y)) draws.push({ y: m.y, k: 3, o: m });
      draws.sort((a, b) => a.y - b.y);
      for (const d of draws) {
        if (d.k === 0) this.prop(ctx, d.o, d.o.x - camX, d.o.y - camY, session.portalUnlocked, time);
        else if (d.k === 1) this.enemy(ctx, d.o, d.o.x - camX, d.o.y - camY, time, session.player);
        else if (d.k === 3) {
          // Diener vor dem Spieler werden durchsichtig, damit man sich immer sieht
          const pl = session.player, m = d.o, sc = m.scale || 1;
          const over = m.y > pl.y - 4 && m.y - pl.y < 54 * sc && Math.abs(m.x - pl.x) < 30 * sc;
          if (over) { ctx.save(); ctx.globalAlpha *= 0.35; }
          this.minion(ctx, m, m.x - camX, m.y - camY, time, pl);
          if (over) ctx.restore();
        }
        else this.player(ctx, d.o, d.o.x - camX, d.o.y - camY, time);
      }
      ctx.globalAlpha = 1;
      // Nekromant: Spieler immer sichtbar – Ring und Figur noch einmal leicht über den Dienern
      if (session.player.minions && session.player.minions.length) {
        const pl = session.player, ac = pl.heroClass.accentColor, px0 = pl.x - camX, py0 = pl.y - camY;
        ctx.save();
        ctx.strokeStyle = `rgba(${ac.r},${ac.g},${ac.b},${0.7 + 0.2 * Math.sin(time * 4)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(px0, py0 + 12, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.6;
        this.player(ctx, pl, px0, py0, time);
        ctx.restore();
      }

      // 4b) Treibender Nebel
      this.fog(ctx, camX, camY, time, theme);

      // 5) Weiche Lichtkarte (Sichtfeld, erkundete Bereiche, Dunkelheit)
      this.lightScale = theme.light !== undefined ? theme.light : 1;
      this.lightmap(ctx, map, minTx, minTy, maxTx, maxTy, camX, camY);

      // 6) Additive Lichter: Feuerschalen, Heldenlicht, leuchtende Objekte
      ctx.globalCompositeOperation = 'lighter';
      const pl = session.player;
      glow(ctx, pl.heroClass.accentColor, pl.x - camX, pl.y - camY, 150, 0.07);
      for (const t of map.torches) {
        if (map.getVisibility(map.worldToTile(t.x), map.worldToTile(t.y)) !== Vis.VISIBLE) continue;
        const sx = t.x - camX, sy = t.y - camY;
        if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) continue;
        const fl = 1 + 0.07 * Math.sin(time * 11 + t.x) + 0.04 * Math.sin(time * 23 + t.y);
        glow(ctx, C_TORCH, sx, sy - 10, 135 * fl, 0.2);
        glow(ctx, rgb(255, 190, 90), sx, sy - 12, 40 * fl, 0.35);
      }
      for (const prop of session.props) {
        if (!visible(prop.x, prop.y)) continue;
        this.propGlow(ctx, prop, prop.x - camX, prop.y - camY, session.portalUnlocked, time);
      }
      for (const e of session.enemies) {
        if (!e.active || !visible(e.x, e.y)) continue;
        this.enemyGlow(ctx, e, e.x - camX, e.y - camY, time);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      for (const t of map.torches) {
        if (map.getVisibility(map.worldToTile(t.x), map.worldToTile(t.y)) !== Vis.VISIBLE) continue;
        const sx = t.x - camX, sy = t.y - camY;
        if (sx < -40 || sx > W + 40 || sy < -60 || sy > H + 40) continue;
        this.flame(ctx, sx, sy - 9, time, t.x);
        if (Math.random() < this.dt * 7) this.embers.push({ x: t.x + (Math.random() - 0.5) * 8, y: t.y - 16, vx: (Math.random() - 0.5) * 14, vy: -25 - Math.random() * 30, life: 0.8 + Math.random() * 0.8, max: 1.6 });
      }

      // 6b) Kerzen und leuchtende Kristalle/Runen
      for (const [wx, wy, kind] of this.decorLights) {
        const sx = wx - camX, sy = wy - camY;
        if (kind === 'candles' && CH.PX) {
          for (const [ox, oy] of [[11, 12], [19, 6], [27, 14]]) {
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, C_TORCH, sx + ox + 2, sy + oy, 16, 0.4);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            CH.PX.drawFlame(ctx, sx + ox + 3, sy + oy + 2, time, ox + wx, 0.5);
          }
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, C_TORCH, sx + 20, sy + 8, 70, 0.12);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        } else if (kind === 'candles') {
          for (const [ox, oy, hh] of [[12, 10, 9], [19, 7, 13], [27, 11, 7]]) {
            const fx = sx + ox, fy = sy + oy - 1, fl = Math.sin(time * 13 + ox + wx) * 0.6;
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, C_TORCH, fx, fy - 2, 16, 0.4);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.ellipse(fx + fl * 0.3, fy - 2.5, 1.8, 3.4, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.ellipse(fx + fl * 0.3, fy - 2, 0.9, 1.8, 0, 0, TAU); ctx.fill();
          }
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, C_TORCH, sx + 20, sy + 8, 70, 0.12);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        } else {
          const c = rgb(theme.accent[0], theme.accent[1], theme.accent[2]);
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, c, sx + TS / 2, sy + TS - 8, 34, 0.25 + 0.1 * Math.sin(time * 2 + wx));
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
      }

      // 7) Beute (über der Dunkelheit, damit sie gut lesbar bleibt)
      for (const pk of session.pickups) {
        if (!visible(pk.x, pk.y)) continue;
        this.pickup(ctx, pk, pk.x - camX, pk.y - camY, time);
      }

      // 8) Gefahrenzonen & Telegraphen
      for (const z of session.lingerZones || []) if (visible(z.x, z.y)) this.lingerZone(ctx, z, z.x - camX, z.y - camY, time);
      for (const hz of session.hazardZones) this.hazard(ctx, hz, hz.x - camX, hz.y - camY, time);
      for (const e of session.enemies) {
        if (!e.active) continue;
        this.telegraph(ctx, e, camX, camY, time, session.player);
      }

      // 9) Effekte & Geschosse
      this.effects(ctx, session.particles, camX, camY, time);
      for (const p of session.projectiles) {
        if (!p.active) continue;
        if (!p.fromPlayer && !visible(p.x, p.y)) continue;
        this.projectile(ctx, p, camX, camY, time);
      }
      this.particles(ctx, session.particles, camX, camY);

      if (!deferOverlay) this.renderOverlay(g, session, mouseX, mouseY, time);
    }

    /** Scharfe Ebene: Lebensbalken, Namen, Staub, Schadenszahlen, Bildschirmeffekte, Fadenkreuz. */
    renderOverlay(g, session, mouseX, mouseY, time) {
      const ctx = g.ctx;
      const map = session.map, cam = session.camera;
      const camX = cam.getX(), camY = cam.getY();
      const theme = THEMES[session.themeId || session.currentFloor] || THEMES[1];
      const pl = session.player;
      const visible = (wx, wy) => map.getVisibility(map.worldToTile(wx), map.worldToTile(wy)) === Vis.VISIBLE;
      // 10) Lebensbalken, Statussymbole, Elite-Kronen
      for (const e of session.enemies) {
        if (!e.active || !visible(e.x, e.y)) continue;
        if (!e.disguised) this.enemyOverlay(ctx, e, e.x - camX, e.y - camY, time, session.currentFloor);
        if (e.healFx > 0 && e.healX !== undefined) {
          ctx.save(); ctx.strokeStyle = `rgba(160,255,160,${0.9 * e.healFx / 0.4})`; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(e.x - camX, e.y - camY - 12); ctx.lineTo(e.healX - camX, e.healY - camY - 8); ctx.stroke(); ctx.restore();
        }
        if (e.regenerating) { ctx.fillStyle = 'rgba(140,255,140,0.9)'; const px = Math.round(e.x - camX + e.radius), py = Math.round(e.y - camY - e.radius - 6); ctx.fillRect(px - 1, py - 4, 2, 8); ctx.fillRect(px - 4, py - 1, 8, 2); }
        if (e.draining) {
          // Lebensentzug: grüner Strahl vom Boss zum Spieler
          const P = session.player, x1 = e.x - camX, y1 = e.y - camY - 20, x2 = P.x - camX, y2 = P.y - camY - 6;
          ctx.save();
          ctx.strokeStyle = 'rgba(140,255,200,0.35)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = 'rgba(230,255,240,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -time * 60;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
          ctx.restore();
        }
      }

      // 11) Glut & Staub
      this.ambient(ctx, camX, camY, time, theme);

      // 12) Schadenszahlen
      for (const ft of session.floatingTexts) {
        const sx = ft.x - camX, sy = ft.y - camY;
        const age = ft.maxLife - ft.life;
        const pop = 1 + 0.4 * Math.max(0, 1 - age / 0.12);
        const size = Math.round(ft.fontSize * pop);
        ctx.font = `bold ${size}px ${SANS}`;
        const tw = ctx.measureText(ft.text).width;
        const a = ft.alpha();
        ctx.globalAlpha = a;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(ft.text, sx - tw / 2, sy);
        ctx.fillStyle = ft.color.css;
        ctx.fillText(ft.text, sx - tw / 2, sy);
      }
      ctx.globalAlpha = 1;
      g._appliedFont = null;

      // 13) Bildschirmeffekte
      screenOverlays();
      const hpRatio = pl.hp / Math.max(1, pl.maxHp);
      if (hpRatio < 0.35 && !session.runFinished) {
        ctx.globalAlpha = (0.35 - hpRatio) / 0.35 * (0.55 + 0.45 * Math.sin(time * 6));
        ctx.drawImage(hurtCv, 0, 0, W, H);
      }
      if (pl.hitFlashTimer > 0) {
        ctx.globalAlpha = 0.5 * pl.hitFlashTimer / 0.16;
        ctx.drawImage(hurtCv, 0, 0, W, H);
        ctx.globalAlpha = 0.08 * pl.hitFlashTimer / 0.16;
        ctx.fillStyle = 'rgb(255,40,40)'; ctx.fillRect(0, 0, W, H);
      }
      ctx.globalAlpha = 1;

      this.crosshair(ctx, mouseX, mouseY, pl.heroClass.accentColor, time);
    }

    /** Zeichnet die statischen Kacheln in eine Puffer-Leinwand und blendet diese ein. */
    tileLayer(ctx, map, T, floorN, minTx, minTy, maxTx, maxTy, camX, camY) {
      const m = ctx.getTransform();
      const res = Math.max(0.3, Math.min(3, Math.hypot(m.a, m.b)));
      let seenHash = 0;
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (map.getVisibility(tx, ty) !== Vis.UNSEEN) seenHash = (Math.imul(seenHash, 31) + ty * 977 + tx) | 0;
        }
      }
      const L = this.layer;
      const valid = L && L.map === map && L.res === res && L.floor === floorN && L.hash === seenHash
        && minTx >= L.x0 && minTy >= L.y0 && maxTx <= L.x1 && maxTy <= L.y1;
      if (!valid) {
        const PAD = 3;
        const x0 = Math.max(0, minTx - PAD), y0 = Math.max(0, minTy - PAD);
        const x1 = Math.min(map.cols - 1, maxTx + PAD), y1 = Math.min(map.rows - 1, maxTy + PAD);
        const wpx = (x1 - x0 + 1) * TS, hpx = (y1 - y0 + 1) * TS;
        let cv = L && L.cv;
        if (!cv) cv = document.createElement('canvas');
        const cw = Math.ceil(wpx * res), chh = Math.ceil(hpx * res);
        if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
        const x = cv.getContext('2d');
        x.setTransform(res, 0, 0, res, 0, 0);
        x.clearRect(0, 0, wpx, hpx);
        x.imageSmoothingEnabled = !CH.PX; x.imageSmoothingQuality = 'low';
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            if (map.getVisibility(tx, ty) === Vis.UNSEEN) continue;
            const tile = map.getTile(tx, ty);
            if (tile === Tile.VOID) continue;
            this.staticTile(x, map, T, floorN, tx, ty, tile, (tx - x0) * TS, (ty - y0) * TS);
          }
        }
        // Große Deko (Bäume, Möbel, Grabsteine …) in einem zweiten Durchgang, damit sie über Nachbarkacheln ragen darf
        if (T.style && T.style !== 'vault') {
          const roomAt = (ax, ay) => !!map.getRoomAt((ax + 0.5) * TS, (ay + 0.5) * TS);
          for (let ty = y0; ty <= y1 + 1; ty++) for (let tx = x0; tx <= x1; tx++) {
            if (ty > map.rows - 1 || map.getVisibility(tx, ty) === Vis.UNSEEN) continue;
            const d = CH.ART.maps.bigDecor(T.style, map, tx, ty, floorN, Tile, roomAt);
            if (!d || !d.spr) continue;
            const bx = (tx - x0) * TS + d.ox, byy = (ty - y0) * TS + d.oy;
            CH.PX.blit(x, d.spr, bx, byy, (d.spr.w - 2) / 2, d.spr.h - 2, (CH.ART.maps.hash(tx, ty, 5) & 1) === 1, false);
          }
        }
        // Hash über den gesamten Puffer-Bereich ist nicht nötig: neu gezeichnet wird, sobald sich der sichtbare Bereich ändert
        this.layer = { cv, map, res, floor: floorN, hash: 0, x0, y0, x1, y1 };
      }
      this.layer.hash = seenHash;
      const Ly = this.layer;
      ctx.drawImage(Ly.cv, Math.round(Ly.x0 * TS - camX), Math.round(Ly.y0 * TS - camY), (Ly.x1 - Ly.x0 + 1) * TS, (Ly.y1 - Ly.y0 + 1) * TS);
    }

    staticTile(ctx, map, T, floorN, tx, ty, tile, sx, sy) {
      const h = hash2(tx, ty, floorN);
      if (tile === Tile.WALL) {
        const below = map.getTile(tx, ty + 1);
        const showFront = below !== Tile.WALL && below !== Tile.VOID;
        const top = T.wallTops[h & 3];
        if (showFront) {
          ctx.drawImage(top, 0, 0, top.width, (TS - FRONT_H) * top.width / TS, sx, sy, TS, TS - FRONT_H);
          ctx.drawImage(T.wallFronts[(h >>> 3) & 3], sx, sy + TS - FRONT_H, TS, FRONT_H);
        } else {
          ctx.drawImage(top, sx, sy, TS, TS);
        }
        const up = map.getTile(tx, ty - 1), lf = map.getTile(tx - 1, ty), rt = map.getTile(tx + 1, ty);
        ctx.fillStyle = 'rgba(255,255,255,0.11)';
        if (up !== Tile.WALL && up !== Tile.VOID) ctx.fillRect(sx, sy, TS, 1.5);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        if (lf !== Tile.WALL && lf !== Tile.VOID) ctx.fillRect(sx, sy, 1.2, TS - (showFront ? FRONT_H : 0));
        if (rt !== Tile.WALL && rt !== Tile.VOID) ctx.fillRect(sx + TS - 1.2, sy, 1.2, TS - (showFront ? FRONT_H : 0));
        if (showFront) {
          if (T.style && T.style !== 'vault') {
            const wd2 = CH.ART.maps.wallDecor(T.style, map, tx, ty, floorN, Tile);
            if (wd2) CH.PX.blit(ctx, wd2.spr, sx + TS / 2, sy + TS - FRONT_H - 12 + wd2.oy * 2, (wd2.spr.w - 2) / 2, 0, false, false);
          } else {
            const wd = wallDecor(map, tx, ty, floorN);
            if (wd) this.bakeWallDecor(ctx, wd, sx, sy, floorN, h);
          }
        }
      } else {
        const r = h % 100;
        const v = r < 60 ? (h >>> 8) % 4 : r < 76 ? 4 + ((h >>> 8) & 1) : r < 88 ? 6 + ((h >>> 8) & 1) : 8 + ((h >>> 8) & 1);
        const room = T.paths && T.paths.length ? map.getRoomAt((tx + 0.5) * TS, (ty + 0.5) * TS) : null;
        if (T.paths && T.paths.length && !room) ctx.drawImage(T.paths[(h >>> 4) & 3], sx, sy, TS, TS); // Gänge: Weg / Steinflur
        else ctx.drawImage(T.floors[v], sx, sy, TS, TS);
        // Schloss: Teppich in der Mitte großer Räume
        if (T.carpet && room && room.width >= 7 && room.height >= 6 && room.id % 3 !== 1) {
          const ix = tx - room.tileX, iy = ty - room.tileY;
          if (ix >= 2 && iy >= 2 && ix <= room.width - 3 && iy <= room.height - 3) this.carpetTile(ctx, T.carpet, sx, sy, ix === 2, iy === 2, ix === room.width - 3, iy === room.height - 3, h);
        }
        if (map.getTile(tx, ty - 1) === Tile.WALL) ctx.drawImage(T.aoTop, sx, sy, TS, 18);
        if (map.getTile(tx - 1, ty) === Tile.WALL) ctx.drawImage(T.aoLeft, sx, sy, 11, TS);
        if (map.getTile(tx + 1, ty) === Tile.WALL) ctx.drawImage(T.aoRight, sx + TS - 11, sy, 11, TS);
        // großflächige Helligkeitsflecken
        const n = vnoise(tx / 5, ty / 5, floorN * 7 + 3);
        ctx.fillStyle = n > 0.5 ? `rgba(255,255,255,${(n - 0.5) * 0.07})` : `rgba(0,0,0,${(0.5 - n) * 0.32})`;
        ctx.fillRect(sx, sy, TS, TS);
        if (tile === Tile.PILLAR) {
          const ps = T.style && T.style !== 'vault' ? CH.ART.maps.pillar(T.style, h) : null;
          if (ps) CH.PX.blit(ctx, ps, sx + TS / 2, sy + TS - 2, (ps.w - 2) / 2, ps.h - 2, false, false, 1.6);
          else ctx.drawImage(T.pillar, sx, sy, TS, TS);
        }
        const fd = (T.style && T.style !== 'vault') || map.hasTorchAt(tx, ty) ? null : floorDecor(map, tx, ty, floorN);
        if (fd) this.bakeFloorDecor(ctx, fd, sx, sy, floorN, h);
      }
    }

    /** Teppich-Kachel (Schloss): rot mit goldener Borte an den Rändern. */
    carpetTile(ctx, Rm, sx, sy, L, T0, Rr, B, h) {
      const c = (k) => `rgb(${Rm[k].r | 0},${Rm[k].g | 0},${Rm[k].b | 0})`;
      ctx.fillStyle = c(2); ctx.fillRect(sx, sy, TS, TS);
      ctx.fillStyle = c(1);
      for (let i = 0; i < TS; i += 8) { ctx.fillRect(sx + i, sy + ((i / 8) % 2 ? 10 : 30), 4, 4); }
      ctx.fillStyle = 'rgba(232,186,70,0.9)';
      if (L) ctx.fillRect(sx + 4, sy, 4, TS); if (Rr) ctx.fillRect(sx + TS - 8, sy, 4, TS);
      if (T0) ctx.fillRect(sx, sy + 4, TS, 4); if (B) ctx.fillRect(sx, sy + TS - 8, TS, 4);
      if ((h & 15) === 3) { ctx.fillStyle = 'rgba(20,14,16,0.75)'; ctx.fillRect(sx + 14, sy + 16, 12, 6); ctx.fillRect(sx + 18, sy + 22, 6, 4); } // Loch
    }

    bakeWallDecor(ctx, kind, sx, sy, floorN, h) {
      const th = THEMES[floorN] || THEMES[1];
      const fy = sy + TS - FRONT_H;
      if (CH.PX) {
        const k = kind === 'theme' ? (th.decal === 'moss' ? 'moss' : 'crystal') : kind;
        const spr = CH.PX.decorSprite(k, floorN);
        if (spr) {
          const ay = kind.startsWith('banner') ? fy - 8 : kind === 'chains' ? fy - 2 : kind === 'theme' && th.decal === 'moss' ? fy : fy - 4;
          CH.PX.blit(ctx, spr, sx + TS / 2, ay, (spr.w - 2) / 2, 0, false, false);
          return;
        }
      }
      if (kind.startsWith('banner')) {
        const col = floorN === 1 ? [150, 34, 44] : floorN === 2 ? [34, 70, 150] : [110, 30, 120];
        ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx + 6, fy - 4, TS - 12, 3);
        const bg = ctx.createLinearGradient(sx + 10, 0, sx + TS - 10, 0);
        bg.addColorStop(0, ca(cadd(col, -40))); bg.addColorStop(0.5, ca(col)); bg.addColorStop(1, ca(cadd(col, -50)));
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.moveTo(sx + 10, fy - 2); ctx.lineTo(sx + TS - 10, fy - 2); ctx.lineTo(sx + TS - 10, fy + 26);
        ctx.lineTo(sx + TS / 2, fy + 20); ctx.lineTo(sx + 10, fy + 26); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,90,0.75)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = 'rgba(255,210,90,0.85)';
        ctx.beginPath(); ctx.arc(sx + TS / 2, fy + 9, 4.2, 0, TAU); ctx.fill();
        ctx.fillStyle = ca(col); ctx.beginPath(); ctx.arc(sx + TS / 2, fy + 9, 2.2, 0, TAU); ctx.fill();
      } else if (kind === 'chains') {
        ctx.strokeStyle = 'rgba(150,150,165,0.8)'; ctx.lineWidth = 1.2;
        for (const ox of [12, 30]) {
          const len = 8 + (h % 3) * 3 + (ox === 30 ? 4 : 0);
          for (let i = 0; i < len; i += 3) { ctx.beginPath(); ctx.ellipse(sx + ox, fy + i, 1.3, 1.9, 0, 0, TAU); ctx.stroke(); }
        }
        ctx.strokeStyle = 'rgba(150,150,165,0.6)';
        ctx.beginPath(); ctx.arc(sx + 21, fy + 15, 9, 0.2, Math.PI - 0.2); ctx.stroke();
      } else if (kind === 'theme') {
        if (th.decal === 'moss') {
          for (let i = 0; i < 6; i++) {
            ctx.fillStyle = `rgba(${90 + i * 8},${150 + i * 6},80,0.55)`;
            ctx.beginPath(); ctx.ellipse(sx + 6 + i * 6, fy + 1, 3.5, 2 + (i % 3) * 2.5, 0, 0, TAU); ctx.fill();
          }
        } else {
          const c = th.decal === 'crystal' ? [110, 230, 255] : [230, 110, 255];
          for (let i = 0; i < 3; i++) {
            const bx = sx + 10 + i * 11, by = fy + 14, hh = 8 + ((h >> i) % 3) * 4;
            ctx.fillStyle = ca(c, 0.85);
            ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(bx, by - hh); ctx.lineTo(bx + 3, by); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(bx - 0.5, by - hh + 3, 1, hh - 4);
          }
        }
      } else if (kind === 'niche') {
        ctx.fillStyle = '#0c0b12';
        ctx.beginPath(); ctx.moveTo(sx + 12, fy + FRONT_H); ctx.lineTo(sx + 12, fy + 5); ctx.arc(sx + TS / 2, fy + 5, TS / 2 - 12, Math.PI, 0); ctx.lineTo(sx + TS - 12, fy + FRONT_H); ctx.fill();
        ctx.fillStyle = '#d8d0b8'; ctx.beginPath(); ctx.arc(sx + TS / 2, fy + 9, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0c0b12'; ctx.fillRect(sx + TS / 2 - 2.5, fy + 8, 1.6, 1.6); ctx.fillRect(sx + TS / 2 + 1, fy + 8, 1.6, 1.6);
      }
    }

    bakeFloorDecor(ctx, kind, sx, sy, floorN, h) {
      const th = THEMES[floorN] || THEMES[1];
      if (CH.PX && kind !== 'stain') {
        const spr = CH.PX.decorSprite(kind, floorN);
        if (spr) {
          if (kind === 'webL') CH.PX.blit(ctx, spr, sx, sy, -1, -1, false, false);
          else if (kind === 'webR') CH.PX.blit(ctx, spr, sx + TS, sy, spr.w - 1, -1, false, false);
          else if (kind === 'candles') CH.PX.blit(ctx, spr, sx + 20, sy + 22, (spr.w - 2) / 2, spr.h - 2, false, false);
          else CH.PX.blit(ctx, spr, sx + TS / 2, sy + TS / 2, (spr.w - 2) / 2, (spr.h - 2) / 2, false, false);
          return;
        }
      }
      if (kind === 'webL' || kind === 'webR') {
        const ox = kind === 'webL' ? sx : sx + TS, dir = kind === 'webL' ? 1 : -1;
        ctx.strokeStyle = 'rgba(220,225,235,0.28)'; ctx.lineWidth = 0.7;
        for (let i = 0; i <= 4; i++) {
          const a = i / 4 * Math.PI / 2;
          ctx.beginPath(); ctx.moveTo(ox, sy); ctx.lineTo(ox + dir * Math.cos(a) * 26, sy + Math.sin(a) * 26); ctx.stroke();
        }
        for (const rr of [8, 15, 22]) {
          ctx.beginPath();
          for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; const px = ox + dir * Math.cos(a) * rr, py = sy + Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
          ctx.stroke();
        }
      } else if (kind === 'skulls') {
        const R = mulberry(h);
        for (let i = 0; i < 3; i++) {
          const x = sx + 10 + R() * 24, y = sy + 10 + R() * 22;
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 4, 5, 2, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#cfc7ae'; ctx.beginPath(); ctx.arc(x, y, 4.2, 0, TAU); ctx.fill(); ctx.fillRect(x - 2.5, y + 2, 5, 3);
          ctx.fillStyle = '#1a1712'; ctx.fillRect(x - 2.4, y - 1, 1.8, 1.8); ctx.fillRect(x + 0.6, y - 1, 1.8, 1.8);
        }
      } else if (kind === 'puddle') {
        const c = th.decal === 'moss' ? [60, 90, 120] : th.decal === 'crystal' ? [70, 170, 210] : [120, 50, 140];
        const g2 = ctx.createRadialGradient(sx + TS / 2, sy + TS / 2, 2, sx + TS / 2, sy + TS / 2, 20);
        g2.addColorStop(0, ca(c, 0.55)); g2.addColorStop(1, ca(c, 0));
        ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(sx + TS / 2, sy + TS / 2, 20, 13, (h % 10) / 3, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(sx + TS / 2 - 4, sy + TS / 2 - 3, 6, 2, 0.3, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
      } else if (kind === 'stain') {
        const g2 = ctx.createRadialGradient(sx + TS / 2, sy + TS / 2, 2, sx + TS / 2, sy + TS / 2, 22);
        g2.addColorStop(0, 'rgba(0,0,0,0.3)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2; ctx.fillRect(sx - 4, sy - 4, TS + 8, TS + 8);
      } else if (kind === 'candles') {
        for (const [ox, oy, hh] of [[12, 10, 9], [19, 7, 13], [27, 11, 7]]) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx + ox + 1, sy + oy + hh + 1, 3.5, 1.5, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#e8dcc0'; ctx.fillRect(sx + ox - 2, sy + oy, 4, hh);
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(sx + ox - 2, sy + oy, 1.2, hh);
          ctx.fillStyle = '#d8ccb0'; ctx.beginPath(); ctx.ellipse(sx + ox, sy + oy + hh, 3.2, 1.4, 0, 0, TAU); ctx.fill();
        }
      }
    }

    decal(ctx, d, sx, sy, now) {
      if (sx < -80 || sy < -80 || sx > W + 80 || sy > H + 80) return;
      const age = now - d.born;
      const a = Math.max(0, 1 - age / 90);
      if (a <= 0) return;
      const R = mulberry(d.seed >>> 0);
      if (d.kind === 'scorch') {
        const g2 = ctx.createRadialGradient(sx, sy, 0, sx, sy, d.r);
        g2.addColorStop(0, `rgba(10,6,4,${0.55 * a})`); g2.addColorStop(0.7, `rgba(20,10,6,${0.3 * a})`); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(sx, sy, d.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = sh(d.color, -0.3, 0.25 * a); ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) { const ang = R() * TAU; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ang) * d.r * 0.9, sy + Math.sin(ang) * d.r * 0.9); ctx.stroke(); }
      } else if (d.kind === 'bones') {
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = '#d4ccb2'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const ang = R() * Math.PI, ox = (R() - 0.5) * 16, oy = (R() - 0.5) * 12;
          ctx.beginPath(); ctx.moveTo(sx + ox - Math.cos(ang) * 6, sy + oy - Math.sin(ang) * 6); ctx.lineTo(sx + ox + Math.cos(ang) * 6, sy + oy + Math.sin(ang) * 6); ctx.stroke();
        }
        ctx.fillStyle = '#d4ccb2'; ctx.beginPath(); ctx.arc(sx + 4, sy - 3, 4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = sh(d.color, -0.45, 0.42 * a);
        ctx.beginPath(); ctx.ellipse(sx, sy, d.r, d.r * 0.7, R() * 3, 0, TAU); ctx.fill();
        for (let i = 0; i < 6; i++) {
          const ang = R() * TAU, dist = d.r * (0.8 + R() * 0.7);
          ctx.beginPath(); ctx.arc(sx + Math.cos(ang) * dist, sy + Math.sin(ang) * dist * 0.7, 1.5 + R() * 3, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = `rgba(255,255,255,${0.12 * a})`;
        ctx.beginPath(); ctx.ellipse(sx - d.r * 0.3, sy - d.r * 0.25, d.r * 0.3, d.r * 0.12, -0.4, 0, TAU); ctx.fill();
      }
    }

    fog(ctx, camX, camY, t, theme) {
      const c = theme.fog ? rgb(theme.fog[0], theme.fog[1], theme.fog[2]) : theme.id === 1 ? rgb(150, 160, 190) : theme.id === 2 ? rgb(110, 190, 230) : rgb(170, 100, 200);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const px = ((i * 337 + t * (6 + i % 3 * 3) - camX * 0.6) % (W + 400) + (W + 400)) % (W + 400) - 200;
        const py = ((i * 191 + Math.sin(t * 0.2 + i) * 40 - camY * 0.6) % (H + 300) + (H + 300)) % (H + 300) - 150;
        glow(ctx, c, px, py, 140 + (i % 3) * 30, 0.06);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }

    lightmap(ctx, map, minTx, minTy, maxTx, maxTy, camX, camY) {
      const w = maxTx - minTx + 1, h = maxTy - minTy + 1;
      if (w <= 0 || h <= 0) return;
      if (!this.lm || this.lm.width !== w || this.lm.height !== h) {
        this.lm = document.createElement('canvas');
        this.lm.width = w; this.lm.height = h;
        this.lmCtx = this.lm.getContext('2d');
        this.lmImg = this.lmCtx.createImageData(w, h);
      }
      const d = this.lmImg.data;
      let i = 0;
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const vis = map.getVisibility(tx, ty);
          let a;
          if (vis === Vis.UNSEEN) a = 255;
          else if (vis === Vis.EXPLORED) a = this.lightScale < 0.6 ? 120 : 168;
          else {
            const light = map.getLightLevel(tx, ty);
            a = light >= 0.97 ? 0 : Math.round((1 - light) * 130 * (this.lightScale === undefined ? 1 : this.lightScale));
          }
          // Vignette direkt eingerechnet (spart einen Vollbild-Durchgang)
          const vx = ((tx + 0.5) * TS - camX - W / 2) / (W * 0.62), vy = ((ty + 0.5) * TS - camY - H / 2) / (H * 0.62);
          const vg = Math.max(0, Math.hypot(vx, vy) - 0.42) * 1.35;
          a = Math.min(255, a + (255 - a) * Math.min(0.62, vg * vg * 1.6));
          d[i] = 8; d[i + 1] = 9; d[i + 2] = 16; d[i + 3] = a;
          i += 4;
        }
      }
      this.lmCtx.putImageData(this.lmImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.lm, minTx * TS - camX, minTy * TS - camY, w * TS, h * TS);
    }

    spikeTrap(ctx, sx, sy, timer, time) {
      const cx = sx + TS / 2, cy = sy + TS / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(sx + 6, sy + 7, TS - 12, TS - 12);
      const pg = ctx.createLinearGradient(sx, sy, sx + TS, sy + TS);
      pg.addColorStop(0, '#4a4c5a'); pg.addColorStop(1, '#262833');
      ctx.fillStyle = pg; ctx.fillRect(sx + 6, sy + 6, TS - 12, TS - 12);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.strokeRect(sx + 6.5, sy + 6.5, TS - 13, TS - 13);
      ctx.fillStyle = 'rgba(160,165,180,0.6)';
      for (const [ox, oy] of [[9, 9], [TS - 9, 9], [9, TS - 9], [TS - 9, TS - 9]]) { circlePath(ctx, sx + ox, sy + oy, 1.2); ctx.fill(); }
      const holes = [[-8, -7], [8, -7], [-8, 7], [8, 7], [0, 0]];
      if (timer >= 2.1) {
        const up = Math.min(1, (timer - 2.1) / 0.06);
        for (const [ox, oy] of holes) {
          const bx = cx + ox, by = cy + oy + 4;
          const hgt = 12 * up;
          const sg = ctx.createLinearGradient(bx, by - hgt, bx, by);
          sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.4, '#c9ccd8'); sg.addColorStop(1, '#5d2830');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.moveTo(bx - 3.6, by); ctx.lineTo(bx, by - hgt); ctx.lineTo(bx + 3.6, by); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath(); ctx.moveTo(bx, by - hgt); ctx.lineTo(bx + 3.6, by); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
        }
      } else {
        const warn = timer >= 1.7 ? (timer - 1.7) / 0.4 : 0;
        if (warn > 0) {
          ctx.fillStyle = `rgba(255,150,40,${0.18 + 0.32 * warn * (0.6 + 0.4 * Math.sin(time * 40))})`;
          ctx.fillRect(sx + 7, sy + 7, TS - 14, TS - 14);
        }
        for (const [ox, oy] of holes) {
          ctx.fillStyle = warn > 0 ? `rgba(255,${170 - 80 * warn},60,${0.5 + 0.5 * warn})` : '#121319';
          ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, 3, 2.2, 0, 0, TAU); ctx.fill();
        }
      }
    }

    roomDecor(ctx, r, rx, ry, time) {
      if (r.type === 'BOSS') {
        const rot = time * 0.25;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.strokeStyle = 'rgba(230,55,95,0.28)'; ctx.lineWidth = 2.5;
        circlePath(ctx, 0, 0, 120); ctx.stroke();
        ctx.lineWidth = 1.2; circlePath(ctx, 0, 0, 104); ctx.stroke();
        circlePath(ctx, 0, 0, 62); ctx.stroke();
        ctx.rotate(rot);
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12;
          ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); ctx.lineTo(Math.cos(a) * (i % 3 === 0 ? 86 : 94), Math.sin(a) * (i % 3 === 0 ? 86 : 94)); ctx.stroke();
        }
        ctx.rotate(-rot * 2.6);
        ctx.setLineDash([10, 14]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,90,130,0.22)';
        circlePath(ctx, 0, 0, 80); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (r.type === 'TREASURE') {
        ctx.fillStyle = 'rgba(120,24,34,0.55)'; ctx.fillRect(rx - 88, ry - 34, 150, 68);
        ctx.strokeStyle = 'rgba(255,200,80,0.55)'; ctx.lineWidth = 2; ctx.strokeRect(rx - 84, ry - 30, 142, 60);
        ctx.strokeStyle = 'rgba(255,200,80,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(rx - 79, ry - 25, 132, 50);
      } else if (r.type === 'SHRINE') {
        ctx.strokeStyle = 'rgba(80,235,165,0.25)'; ctx.lineWidth = 2;
        circlePath(ctx, rx, ry, 74); ctx.stroke();
        ctx.lineWidth = 1; circlePath(ctx, rx, ry, 66); ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8 + time * 0.2;
          ctx.fillStyle = 'rgba(80,235,165,0.3)'; circlePath(ctx, rx + Math.cos(a) * 70, ry + Math.sin(a) * 70, 2.5); ctx.fill();
        }
      } else if (r.type === 'START') {
        ctx.strokeStyle = 'rgba(90,170,255,0.18)'; ctx.lineWidth = 1.5;
        circlePath(ctx, rx, ry, 46); ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(a) * 46, ry + Math.sin(a) * 46); }
        ctx.stroke();
      }
    }

    brazierBase(ctx, sx, sy) {
      if (CH.PX) { shadow(ctx, sx, sy + 9, 13, 0.9); CH.PX.drawBrazier(ctx, sx, sy); return; }
      shadow(ctx, sx, sy + 9, 13, 0.9);
      ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx - 7, sy + 9); ctx.lineTo(sx - 3, sy - 3); ctx.moveTo(sx + 7, sy + 9); ctx.lineTo(sx + 3, sy - 3); ctx.moveTo(sx, sy + 10); ctx.lineTo(sx, sy - 3); ctx.stroke();
      const bg = ctx.createLinearGradient(sx - 9, 0, sx + 9, 0);
      bg.addColorStop(0, '#3b3029'); bg.addColorStop(0.4, '#7a6250'); bg.addColorStop(1, '#2b221d');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.moveTo(sx - 10, sy - 9); ctx.quadraticCurveTo(sx, sy + 4, sx + 10, sy - 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1b1411'; ctx.beginPath(); ctx.ellipse(sx, sy - 9, 10, 2.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,40,0.9)'; ctx.beginPath(); ctx.ellipse(sx, sy - 9, 7, 1.8, 0, 0, TAU); ctx.fill();
    }

    flame(ctx, sx, sy, time, seed) {
      if (CH.PX) { CH.PX.drawFlame(ctx, sx, sy + 2, time, seed); return; }
      const f = (k) => Math.sin(time * k + seed * 0.37);
      const hgt = 18 + 3 * f(13) + 2 * f(29);
      const sway = 2 * f(7);
      for (const [col, w, hh] of [['rgba(255,90,20,0.85)', 6.5, 1], ['rgba(255,170,40,0.95)', 4.6, 0.75], ['rgba(255,245,200,0.95)', 2.6, 0.45]]) {
        const top = hgt * hh;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(sx - w, sy);
        ctx.quadraticCurveTo(sx - w * 0.9, sy - top * 0.55, sx + sway, sy - top);
        ctx.quadraticCurveTo(sx + w * 0.9, sy - top * 0.55, sx + w, sy);
        ctx.quadraticCurveTo(sx, sy + w * 0.5, sx - w, sy);
        ctx.fill();
      }
    }

    // ------------------------------------------------------------ Objekte
    prop(ctx, prop, sx, sy, unlocked, time) {
      const pulse = 0.5 + 0.5 * Math.sin(prop.pulseTime * 4);
      if (CH.PX && prop.type === 'EXIT_PORTAL') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(sx, sy + 6, 32, 28, 0, 0, TAU); ctx.fill();
        CH.PX.drawPortal(ctx, unlocked, sx, sy, prop.pulseTime);
        return;
      }
      if (CH.PX && prop.type !== 'EXIT_PORTAL') {
        if (prop.type !== 'SHOP_DOOR') shadow(ctx, sx, sy + 12, 18);
        else { ctx.fillStyle = '#7a3a28'; ctx.fillRect(sx - 18, sy - TS / 2 + 3, 36, 10); ctx.strokeStyle = '#d8a060'; ctx.lineWidth = 1; ctx.strokeRect(sx - 15, sy - TS / 2 + 5, 30, 6); }
        if (CH.PX.drawProp(ctx, prop, sx, sy, unlocked, time)) {
          if (prop.type === 'SHOP_DOOR') {
            const top = sy - TS / 2 + 3 - 42;
            ctx.fillStyle = '#2a2a30'; ctx.fillRect(sx + 21, top + 8, 8, 11);
            ctx.fillStyle = `rgba(255,${200 + 30 * Math.sin(time * 6)},110,0.95)`; ctx.fillRect(sx + 22.5, top + 10, 5, 7);
          }
          return;
        }
      }
      switch (prop.type) {
        case 'CHEST': {
          shadow(ctx, sx, sy + 11, 19);
          const used = prop.used;
          const wood = used ? ['#4e3a2c', '#33261d'] : ['#9a5f2c', '#5e3517'];
          const wg = ctx.createLinearGradient(sx, sy - 6, sx, sy + 12);
          wg.addColorStop(0, wood[0]); wg.addColorStop(1, wood[1]);
          ctx.fillStyle = wg; ctx.fillRect(sx - 15, sy - 4, 30, 15);
          if (used) {
            ctx.fillStyle = '#140d09'; ctx.fillRect(sx - 13, sy - 6, 26, 5);
            ctx.fillStyle = wood[0]; ctx.beginPath(); ctx.moveTo(sx - 15, sy - 6); ctx.lineTo(sx + 15, sy - 6); ctx.lineTo(sx + 13, sy - 17); ctx.lineTo(sx - 13, sy - 17); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#6d6252'; ctx.lineWidth = 1.5; ctx.strokeRect(sx - 15, sy - 4, 30, 15);
          } else {
            const lg = ctx.createLinearGradient(sx, sy - 15, sx, sy - 4);
            lg.addColorStop(0, '#c07a3a'); lg.addColorStop(1, '#7a4620');
            ctx.fillStyle = lg;
            ctx.beginPath(); ctx.moveTo(sx - 15, sy - 4); ctx.lineTo(sx - 15, sy - 10); ctx.quadraticCurveTo(sx, sy - 19, sx + 15, sy - 10); ctx.lineTo(sx + 15, sy - 4); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffcc44'; ctx.lineWidth = 1.6;
            ctx.strokeRect(sx - 15, sy - 4, 30, 15);
            ctx.beginPath(); ctx.moveTo(sx - 15, sy - 10); ctx.quadraticCurveTo(sx, sy - 19, sx + 15, sy - 10); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx - 8, sy - 15); ctx.lineTo(sx - 8, sy + 11); ctx.moveTo(sx + 8, sy - 15); ctx.lineTo(sx + 8, sy + 11); ctx.stroke();
            ctx.fillStyle = '#ffe08a'; ctx.fillRect(sx - 3, sy - 6, 6, 7);
            ctx.fillStyle = '#5a3a10'; ctx.fillRect(sx - 0.8, sy - 4, 1.6, 3);
            ctx.fillStyle = `rgba(255,240,170,${0.25 + 0.35 * pulse})`; ctx.fillRect(sx - 14, sy - 12, 4, 1.4);
          }
          break;
        }
        case 'HEALING_SHRINE':
        case 'RELIC_ALTAR': {
          const shrine = prop.type === 'HEALING_SHRINE';
          const c = prop.used ? (shrine ? rgb(80, 95, 90) : rgb(90, 82, 105)) : (shrine ? rgb(80, 245, 155) : rgb(188, 108, 255));
          shadow(ctx, sx, sy + 12, 18);
          const sg = ctx.createLinearGradient(sx - 14, 0, sx + 14, 0);
          sg.addColorStop(0, '#3a3f4a'); sg.addColorStop(0.45, '#7a8090'); sg.addColorStop(1, '#2b2f38');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.moveTo(sx - 14, sy + 12); ctx.lineTo(sx - 10, sy - 4); ctx.lineTo(sx + 10, sy - 4); ctx.lineTo(sx + 14, sy + 12); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#9aa1b0'; ctx.beginPath(); ctx.ellipse(sx, sy - 4, 11, 3.4, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = sh(c, -0.3, 0.9); ctx.fillRect(sx - 6, sy + 2, 12, 2);
          const fy = sy - 20 + Math.sin(prop.pulseTime * 3.2) * 3;
          ctx.save(); ctx.translate(sx, fy);
          if (!prop.used) ctx.rotate(Math.sin(prop.pulseTime * 1.5) * 0.2);
          const cg = ctx.createLinearGradient(-7, -10, 7, 10);
          cg.addColorStop(0, sh(c, 0.6)); cg.addColorStop(0.5, sh(c, 0)); cg.addColorStop(1, sh(c, -0.45));
          ctx.fillStyle = cg;
          if (shrine) { ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, -2); ctx.lineTo(0, 10); ctx.lineTo(-7, -2); ctx.closePath(); ctx.fill(); }
          else { circlePath(ctx, 0, 0, 7.5); ctx.fill(); ctx.strokeStyle = sh(c, 0.5, 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, 11, 3.5, 0.4, 0, TAU); ctx.stroke(); }
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-2, -4, 1.6, 3, 0.4, 0, TAU); ctx.fill();
          ctx.restore();
          break;
        }
        case 'SHOP_DOOR': {
          const bottom = sy - TS / 2 + 3, top = bottom - 42, dw = 30;
          // Fußmatte
          ctx.fillStyle = '#7a3a28'; ctx.fillRect(sx - 18, bottom, 36, 12);
          ctx.strokeStyle = '#d8a060'; ctx.lineWidth = 1; ctx.strokeRect(sx - 15, bottom + 2, 30, 8);
          // Rahmen
          ctx.fillStyle = '#3a2a1e';
          ctx.beginPath(); ctx.moveTo(sx - dw / 2 - 4, bottom); ctx.lineTo(sx - dw / 2 - 4, top + 12);
          ctx.arc(sx, top + 12, dw / 2 + 4, Math.PI, 0); ctx.lineTo(sx + dw / 2 + 4, bottom); ctx.closePath(); ctx.fill();
          // Holzbretter
          const wg = ctx.createLinearGradient(sx - dw / 2, 0, sx + dw / 2, 0);
          wg.addColorStop(0, '#7a4a26'); wg.addColorStop(0.5, '#a8683a'); wg.addColorStop(1, '#6a3e1e');
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.moveTo(sx - dw / 2, bottom); ctx.lineTo(sx - dw / 2, top + 12);
          ctx.arc(sx, top + 12, dw / 2, Math.PI, 0); ctx.lineTo(sx + dw / 2, bottom); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(40,20,8,0.7)'; ctx.lineWidth = 1;
          for (const ox of [-7.5, 0, 7.5]) { ctx.beginPath(); ctx.moveTo(sx + ox, bottom); ctx.lineTo(sx + ox, top + 4); ctx.stroke(); }
          ctx.fillStyle = '#3c3c44';
          ctx.fillRect(sx - dw / 2, top + 16, dw, 3); ctx.fillRect(sx - dw / 2, bottom - 10, dw, 3);
          ctx.fillStyle = '#ffd25a'; ctx.beginPath(); ctx.arc(sx + 9, bottom - 18, 2.2, 0, TAU); ctx.fill();
          // Schild mit Münze
          ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(sx - 8, top - 10); ctx.lineTo(sx - 8, top - 4); ctx.moveTo(sx + 8, top - 10); ctx.lineTo(sx + 8, top - 4); ctx.stroke();
          ctx.fillStyle = '#8a5a32'; ctx.fillRect(sx - 13, top - 4, 26, 12);
          ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(sx, top + 2, 4, 0, TAU); ctx.fill();
          ctx.strokeStyle = '#8a5a10'; ctx.stroke();
          // Laterne
          ctx.fillStyle = '#2a2a30'; ctx.fillRect(sx + dw / 2 + 6, top + 8, 8, 11);
          ctx.fillStyle = `rgba(255,${200 + 30 * Math.sin(time * 6)},110,0.95)`; ctx.fillRect(sx + dw / 2 + 7.5, top + 10, 5, 7);
          break;
        }
        case 'EXIT_PORTAL': {
          const ring = unlocked ? rgb(72, 238, 255) : rgb(220, 68, 86);
          ctx.save(); ctx.translate(sx, sy);
          ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(0, 4, 32, 30, 0, 0, TAU); ctx.fill();
          const vg = ctx.createRadialGradient(0, 0, 2, 0, 0, 27);
          vg.addColorStop(0, unlocked ? 'rgba(220,255,255,0.95)' : 'rgba(40,10,20,0.95)');
          vg.addColorStop(0.5, sh(ring, -0.3, unlocked ? 0.8 : 0.6));
          vg.addColorStop(1, sh(ring, -0.7, 0.4));
          ctx.fillStyle = vg; circlePath(ctx, 0, 0, 26); ctx.fill();
          const spin = prop.pulseTime * (unlocked ? 2.4 : 0.6);
          ctx.lineCap = 'round';
          for (let i = 0; i < 5; i++) {
            const a = spin + i * TAU / 5;
            ctx.strokeStyle = sh(ring, 0.4, 0.7); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, 8 + i * 3.4, a, a + 1.6); ctx.stroke();
          }
          ctx.strokeStyle = ring.css; ctx.lineWidth = 3.4; circlePath(ctx, 0, 0, 26); ctx.stroke();
          ctx.strokeStyle = sh(ring, 0.6, 0.6); ctx.lineWidth = 1; circlePath(ctx, 0, 0, 30 + pulse * 2); ctx.stroke();
          for (let i = 0; i < 8; i++) {
            const a = -spin * 0.5 + i * TAU / 8;
            ctx.fillStyle = sh(ring, 0.3); circlePath(ctx, Math.cos(a) * 30, Math.sin(a) * 30, 2); ctx.fill();
          }
          if (!unlocked) {
            ctx.strokeStyle = 'rgba(255,120,130,0.85)'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(-15, -15); ctx.lineTo(15, 15); ctx.moveTo(15, -15); ctx.lineTo(-15, 15); ctx.stroke();
          }
          ctx.restore();
          break;
        }
      }
    }

    propGlow(ctx, prop, sx, sy, unlocked, time) {
      const pulse = 0.5 + 0.5 * Math.sin(prop.pulseTime * 4);
      if (prop.type === 'EXIT_PORTAL') glow(ctx, unlocked ? rgb(72, 238, 255) : rgb(220, 68, 86), sx, sy, 80, 0.32 + 0.12 * pulse);
      else if (prop.type === 'SHOP_DOOR') { glow(ctx, rgb(255, 200, 110), sx + 25, sy - TS / 2 - 27, 40, 0.45 + 0.08 * Math.sin(time * 6)); glow(ctx, rgb(255, 180, 90), sx, sy - TS / 2 - 15, 60, 0.12); }
      else if (prop.used) return;
      else if (prop.type === 'HEALING_SHRINE') glow(ctx, rgb(80, 245, 155), sx, sy - 18, 46, 0.35 + 0.15 * pulse);
      else if (prop.type === 'RELIC_ALTAR') glow(ctx, rgb(188, 108, 255), sx, sy - 18, 46, 0.35 + 0.15 * pulse);
      else if (prop.type === 'CHEST') glow(ctx, rgb(255, 200, 80), sx, sy - 4, 30, 0.1 + 0.1 * pulse);
    }

    pickup(ctx, pk, sx, sy0, time) {
      const bob = Math.sin(pk.animTime * 5) * 2.5;
      const sy = sy0 + bob - 3;
      shadow(ctx, sx, sy0 + 6, 7, 0.6);
      ctx.globalCompositeOperation = 'lighter';
      switch (pk.kind) {
        case 'XP_GEM': glow(ctx, rgb(90, 230, 255), sx, sy, 20, 0.5); break;
        case 'GOLD_COIN': glow(ctx, rgb(255, 200, 60), sx, sy, 15, 0.35); break;
        case 'HEALTH_POTION': glow(ctx, rgb(255, 70, 90), sx, sy, 18, 0.4); break;
        default: glow(ctx, rgb(88, 178, 255), sx, sy, 20, 0.5);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (CH.PX) { CH.PX.drawPickup(ctx, pk, sx, sy, time); return; }
      switch (pk.kind) {
        case 'XP_GEM': {
          const facets = [['#c8f6ff', 0, -8, 6, -1, 0, 0], ['#6fe0ff', 0, -8, 0, 0, -6, -1], ['#2ea7d6', 6, -1, 0, 8, 0, 0], ['#45c4ee', -6, -1, 0, 0, 0, 8]];
          for (const [col, ax, ay, bx, by, cx, cy] of facets) {
            ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(sx + ax, sy + ay); ctx.lineTo(sx + bx, sy + by); ctx.lineTo(sx + cx, sy + cy); ctx.closePath(); ctx.fill();
          }
          ctx.strokeStyle = 'rgba(230,250,255,0.8)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 6, sy - 1); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 6, sy - 1); ctx.closePath(); ctx.stroke();
          const tw = Math.max(0, Math.sin(pk.animTime * 3 + pk.x));
          if (tw > 0.8) { ctx.fillStyle = `rgba(255,255,255,${(tw - 0.8) * 5})`; ctx.fillRect(sx + 2, sy - 7, 1.2, 4); ctx.fillRect(sx + 0.6, sy - 5.6, 4, 1.2); }
          break;
        }
        case 'GOLD_COIN': {
          const spin = Math.abs(Math.cos(pk.animTime * 5 + pk.x * 0.1));
          const w = Math.max(1.2, 6 * spin);
          ctx.fillStyle = '#a8741a'; ctx.beginPath(); ctx.ellipse(sx + 0.8, sy, w, 6, 0, 0, TAU); ctx.fill();
          const cg = ctx.createLinearGradient(sx - w, sy - 6, sx + w, sy + 6);
          cg.addColorStop(0, '#fff3a8'); cg.addColorStop(0.5, '#ffcc33'); cg.addColorStop(1, '#c98a15');
          ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(sx, sy, w, 6, 0, 0, TAU); ctx.fill();
          if (spin > 0.4) { ctx.strokeStyle = 'rgba(150,95,10,0.8)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.6, 3.6, 0, 0, TAU); ctx.stroke(); }
          break;
        }
        case 'HEALTH_POTION': {
          ctx.fillStyle = 'rgba(220,235,255,0.35)'; circlePath(ctx, sx, sy + 2, 7); ctx.fill();
          ctx.fillStyle = '#e8384f'; ctx.beginPath(); ctx.arc(sx, sy + 2, 6, -0.2, Math.PI + 0.2); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(sx - 2.5, sy, 1.4, 2.6, 0.3, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(220,235,255,0.55)'; ctx.fillRect(sx - 2.2, sy - 9, 4.4, 5);
          ctx.fillStyle = '#8a5a35'; ctx.fillRect(sx - 2.8, sy - 11, 5.6, 3);
          ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; circlePath(ctx, sx, sy + 2, 7); ctx.stroke();
          break;
        }
        default: {
          const og = ctx.createRadialGradient(sx - 2, sy - 2, 0, sx, sy, 7);
          og.addColorStop(0, '#e8f6ff'); og.addColorStop(0.5, '#58b2ff'); og.addColorStop(1, '#1f5aa8');
          ctx.fillStyle = og; circlePath(ctx, sx, sy, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(205,238,255,0.85)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(sx, sy, 10, 3.5, pk.animTime * 2, 0, TAU); ctx.stroke();
        }
      }
    }

    // ------------------------------------------------------------ Gegner
    enemy(ctx, e, sx, sy, t, player) {
      const flash = e.hitFlashTimer > 0;
      const fade = e.spawnFade > 0 ? 1 - e.spawnFade / 0.5 : 1;
      const r = e.radius;
      ctx.save();
      if (fade < 1) {
        ctx.globalAlpha = fade;
        ctx.translate(sx, sy); ctx.scale(0.4 + 0.6 * fade, 0.4 + 0.6 * fade); ctx.translate(-sx, -sy);
      }
      if (e.elite) {
        ctx.strokeStyle = `rgba(255,210,90,${0.55 + 0.25 * Math.sin(t * 5)})`; ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20;
        ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.55, r * 1.35, r * 0.55, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      const col = flash ? C_WHITE : e.type.color;
      if (flash) { ctx.translate(sx, sy); ctx.scale(1.14, 0.88); ctx.translate(-sx, -sy); }
      if (CH.PX && (!e.type.isBoss || e.type.id !== 'BOSS_MALAKOR')) {
        const airy = ['WRAITH', 'BAT', 'FIRE_SKULL', 'IMP', 'WISP', 'BANSHEE', 'BEE', 'PIXIE', 'BOOK', 'POLTERGEIST'].includes(e.type.id) || (e.type.id === 'GARGOYLE' && !e.stone);
        if (e.type.isBoss) shadow(ctx, sx, sy + r * 0.8, r * 1.6, 0.9);
        shadow(ctx, sx, sy + r * 0.7, r * (airy ? 0.9 : 1.15), airy ? 0.45 : 0.95);
        if (e.type.id === 'NECROMANCER') {
          const cast = e.casting || 0;
          ctx.save(); ctx.translate(sx, sy + r * 0.6); ctx.scale(1, 0.45); ctx.rotate(t * 0.8);
          ctx.strokeStyle = `rgba(190,100,255,${0.35 + 0.5 * cast})`; ctx.lineWidth = 2;
          circlePath(ctx, 0, 0, r * (1.5 + cast * 0.5)); ctx.stroke();
          ctx.setLineDash([4, 6]); circlePath(ctx, 0, 0, r * (1.15 + cast * 0.4)); ctx.stroke(); ctx.setLineDash([]);
          ctx.restore();
        }
        CH.PX.drawEnemy(ctx, e, sx, sy, t, flash);
        this.enemyStatusFx(ctx, e, sx, sy, t);
        ctx.restore(); ctx.globalAlpha = 1;
        return;
      }
      switch (e.type.id) {
        case 'SLIME': case 'ELDER_SLIME': this.slime(ctx, e, sx, sy, r, col, flash, t); break;
        case 'SKELETON_ARCHER': this.skeleton(ctx, e, sx, sy, r, flash, t); break;
        case 'BERSERKER': this.berserker(ctx, e, sx, sy, r, col, flash, t); break;
        case 'NECROMANCER': this.necromancer(ctx, e, sx, sy, r, col, flash, t); break;
        case 'BOMBER': this.bomber(ctx, e, sx, sy, r, col, flash, t); break;
        case 'WRAITH': this.wraith(ctx, e, sx, sy, r, col, flash, t); break;
        default: this.boss(ctx, e, sx, sy, r, col, flash, t);
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    slime(ctx, e, sx, sy, r, col, flash, t) {
      const elder = e.type.id === 'ELDER_SLIME';
      const hop = e.hop || 0;
      const lift = hop * r * 0.45;
      const wob = Math.sin(t * 9 + e.animOffset * 3) * 0.06 * (1 - hop);
      const w = r * (1.12 - 0.24 * hop + wob), h = r * (0.9 + 0.3 * hop - wob);
      const by = sy + r * 0.55 - lift; // Unterkante
      shadow(ctx, sx, sy + r * 0.6, r * (1.15 - 0.35 * hop), 0.95);
      const body = () => {
        ctx.beginPath();
        ctx.moveTo(sx - w, by);
        ctx.bezierCurveTo(sx - w * 1.06, by - h * 0.95, sx - w * 0.58, by - h * 1.78, sx, by - h * 1.8);
        ctx.bezierCurveTo(sx + w * 0.58, by - h * 1.78, sx + w * 1.06, by - h * 0.95, sx + w, by);
        ctx.quadraticCurveTo(sx, by + h * 0.24, sx - w, by);
        ctx.closePath();
      };
      // Körper
      body();
      const gr = ctx.createRadialGradient(sx - w * 0.35, by - h * 1.35, r * 0.1, sx, by - h * 0.7, r * 1.6);
      gr.addColorStop(0, sh(col, 0.55)); gr.addColorStop(0.45, sh(col, 0.05)); gr.addColorStop(1, sh(col, -0.45));
      ctx.fillStyle = gr; ctx.fill();
      ctx.save(); body(); ctx.clip();
      // dunklere Unterseite + innerer Rand (Gelee-Effekt)
      const lg = ctx.createLinearGradient(0, by - h * 0.7, 0, by + 2);
      lg.addColorStop(0, sh(col, -0.3, 0)); lg.addColorStop(1, sh(col, -0.55, 0.75));
      ctx.fillStyle = lg; ctx.fillRect(sx - w * 1.2, by - h * 0.7, w * 2.4, h);
      if (!flash) {
        if (elder) {
          // verschluckter Knochen im Inneren
          ctx.save(); ctx.translate(sx + w * 0.25, by - h * 0.55); ctx.rotate(0.6 + Math.sin(t * 1.5) * 0.1);
          ctx.strokeStyle = 'rgba(235,230,210,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.lineTo(r * 0.28, 0); ctx.stroke();
          ctx.fillStyle = 'rgba(235,230,210,0.55)';
          for (const x of [-r * 0.3, r * 0.3]) for (const y of [-2, 2]) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let i = 0; i < 4; i++) {
          const bt = (t * 0.5 + i * 0.27 + e.animOffset) % 1;
          ctx.beginPath(); ctx.arc(sx + Math.sin(i * 2.1 + e.animOffset) * w * 0.55, by - bt * h * 1.5, 0.9 + (i % 2) * 0.9, 0, TAU); ctx.fill();
        }
      }
      // großer Glanz oben links + Lichtkante oben
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(sx - w * 0.45, by - h * 1.3, w * 0.22, h * 0.15, -0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(sx - w * 0.2, by - h * 1.55, r * 0.07, 0, TAU); ctx.fill();
      ctx.restore();
      body();
      ctx.lineJoin = 'round'; ctx.strokeStyle = sh(col, -0.72, 0.95); ctx.lineWidth = 2.2; ctx.stroke();
      // Tropfen am Rand
      if (!flash) {
        ctx.fillStyle = sh(col, -0.1, 0.9);
        const d = (Math.sin(t * 3 + e.animOffset) + 1) * 0.5;
        ctx.beginPath(); ctx.ellipse(sx + w * 0.9, by - 1 + d * 2, 2.2, 2.8 + d, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx - w * 0.75, by + 1, 1.8, 2.2, 0, 0, TAU); ctx.fill();
      }
      // Gesicht
      const lx = Math.cos(e.facingAngle) * r * 0.1, ly = Math.sin(e.facingAngle) * r * 0.06;
      const ey = by - h * 1.02, er = r * (elder ? 0.22 : 0.26);
      const angry = elder || e.elite;
      for (const sd of [-1, 1]) {
        const ex = sx + sd * w * 0.36 + lx * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 1.2, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = sh(col, -0.72, 0.9); ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#16121c';
        ctx.beginPath(); ctx.ellipse(ex + lx, ey + ly + er * 0.15, er * 0.62, er * 0.75, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex + lx - er * 0.25, ey + ly - er * 0.2, er * 0.24, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + lx + er * 0.22, ey + ly + er * 0.35, er * 0.1, 0, TAU); ctx.fill();
        if (angry) {
          ctx.strokeStyle = '#16121c'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(ex - sd * er * 0.9, ey - er * 0.95); ctx.lineTo(ex + sd * er * 1.1, ey - er * 1.6); ctx.stroke();
        }
      }
      const my = ey + er * 1.55;
      ctx.strokeStyle = '#16121c'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      if (angry) {
        ctx.fillStyle = '#3a0f18';
        ctx.beginPath(); ctx.ellipse(sx + lx * 0.5, my + 1, r * 0.22, r * 0.12, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(sx - r * 0.14 + lx * 0.5, my + 1); ctx.lineTo(sx - r * 0.09 + lx * 0.5, my + 4); ctx.lineTo(sx - r * 0.04 + lx * 0.5, my + 1); ctx.fill();
        ctx.beginPath(); ctx.moveTo(sx + r * 0.04 + lx * 0.5, my + 1); ctx.lineTo(sx + r * 0.09 + lx * 0.5, my + 4); ctx.lineTo(sx + r * 0.14 + lx * 0.5, my + 1); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(sx + lx * 0.5, my - r * 0.05, r * 0.14, 0.25, Math.PI - 0.25); ctx.stroke();
        if (!flash) {
          ctx.fillStyle = 'rgba(255,120,150,0.35)';
          for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx + sd * w * 0.62, my - 2, r * 0.13, r * 0.08, 0, 0, TAU); ctx.fill(); }
        }
      }
    }

    skeleton(ctx, e, sx, sy, r, flash, t) {
      shadow(ctx, sx, sy + r * 0.65, r * 1.05);
      const bone = flash ? '#ffffff' : '#e2dcc4';
      const boneDark = flash ? '#ffffff' : '#8f8873';
      const fa = e.facingAngle;
      const aim = e.telegraphing ? (e.aimProgress || 0) : 0;
      // zerlumpter Umhang
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(fa);
      ctx.fillStyle = flash ? '#ffffff' : '#3e3648';
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * 0.45 + i * (Math.PI * 1.1 / 12);
        const rr = r * (i % 2 ? 0.95 : 0.78) * (1 + 0.04 * Math.sin(t * 6 + i));
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.lineTo(r * 0.3, -r * 0.55); ctx.lineTo(r * 0.3, r * 0.55); ctx.closePath(); ctx.fill();
      // Bogen
      const tipX = r * 0.62, tipY = r * 1.05;
      const pull = r * 0.62 - aim * r * 0.7;
      ctx.strokeStyle = flash ? '#ffffff' : '#6b4424'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tipX, -tipY); ctx.quadraticCurveTo(r * 1.55, 0, tipX, tipY); ctx.stroke();
      ctx.strokeStyle = flash ? '#ffffff' : '#b07a44'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tipX, -tipY); ctx.quadraticCurveTo(r * 1.55, 0, tipX, tipY); ctx.stroke();
      ctx.strokeStyle = 'rgba(235,235,220,0.8)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(tipX, -tipY); ctx.lineTo(pull, 0); ctx.lineTo(tipX, tipY); ctx.stroke();
      if (aim > 0) {
        ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(pull, 0); ctx.lineTo(r * 1.7, 0); ctx.stroke();
        ctx.fillStyle = aim > 0.6 ? '#ff6a5a' : '#c8ccd6';
        ctx.beginPath(); ctx.moveTo(r * 1.95, 0); ctx.lineTo(r * 1.65, -2.6); ctx.lineTo(r * 1.65, 2.6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = bone;
      circlePath(ctx, r * 1.1, 0, 2.4); ctx.fill();
      circlePath(ctx, pull, 0, 2.4); ctx.fill();
      ctx.fillStyle = boneDark;
      circlePath(ctx, r * 0.05, -r * 0.62, r * 0.24); ctx.fill();
      circlePath(ctx, r * 0.05, r * 0.62, r * 0.24); ctx.fill();
      ctx.restore();
      // Schädel (immer zur Kamera gerichtet)
      const hx = sx + Math.cos(fa) * 1.5, hy = sy - r * 0.22;
      const sg = ctx.createRadialGradient(hx - 3, hy - 4, 1, hx, hy, r * 0.65);
      sg.addColorStop(0, flash ? '#ffffff' : '#fbf6e4'); sg.addColorStop(1, bone);
      ctx.fillStyle = sg; circlePath(ctx, hx, hy, r * 0.56); ctx.fill();
      ctx.fillRect(hx - r * 0.3, hy + r * 0.2, r * 0.6, r * 0.38);
      ctx.strokeStyle = boneDark; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#17121a';
      const lx = Math.cos(fa) * 1.6;
      ctx.beginPath(); ctx.ellipse(hx - r * 0.22 + lx, hy - 0.5, r * 0.15, r * 0.18, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + r * 0.22 + lx, hy - 0.5, r * 0.15, r * 0.18, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + lx, hy + r * 0.12); ctx.lineTo(hx - 1.5 + lx, hy + r * 0.28); ctx.lineTo(hx + 1.5 + lx, hy + r * 0.28); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#17121a'; ctx.lineWidth = 0.7;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i * 2, hy + r * 0.38); ctx.lineTo(hx + i * 2, hy + r * 0.55); ctx.stroke(); }
      ctx.fillStyle = aim > 0 ? '#ff4a3a' : '#ff8a5a';
      circlePath(ctx, hx - r * 0.22 + lx, hy - 0.5, 1.4 + aim); ctx.fill();
      circlePath(ctx, hx + r * 0.22 + lx, hy - 0.5, 1.4 + aim); ctx.fill();
    }

    berserker(ctx, e, sx, sy, r, col, flash, t) {
      const wind = e.telegraphing ? (e.windup || 0) : 0;
      const jit = wind > 0 ? (Math.sin(t * 80) * 1.4 * wind) : 0;
      sx += jit;
      shadow(ctx, sx, sy + r * 0.6, r * 1.25);
      const fa = e.facingAngle;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(fa);
      const metal = (a) => flash ? '#ffffff' : a;
      // Axt
      ctx.strokeStyle = metal('#4a3020'); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      const swing = wind * -0.6;
      ctx.save(); ctx.rotate(swing);
      ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.85); ctx.lineTo(r * 1.45, r * 0.45); ctx.stroke();
      const ag = ctx.createLinearGradient(r * 1.1, r * 0.1, r * 1.7, r * 1.0);
      ag.addColorStop(0, metal('#e9edf5')); ag.addColorStop(1, metal('#6b707c'));
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.moveTo(r * 1.25, r * 0.5); ctx.quadraticCurveTo(r * 1.5, -r * 0.15, r * 1.85, r * 0.05);
      ctx.quadraticCurveTo(r * 1.75, r * 0.6, r * 1.95, r * 1.05); ctx.quadraticCurveTo(r * 1.55, r * 0.95, r * 1.35, r * 0.62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = metal('#3b3e46'); ctx.lineWidth = 0.9; ctx.stroke();
      ctx.restore();
      // Körper
      const bg = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
      bg.addColorStop(0, sh(col, 0.3)); bg.addColorStop(0.6, sh(col, -0.15)); bg.addColorStop(1, sh(col, -0.55));
      ctx.fillStyle = bg; circlePath(ctx, 0, 0, r * 0.95); ctx.fill();
      ctx.strokeStyle = sh(col, -0.65); ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = metal('#5a3a26'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.55); ctx.lineTo(r * 0.55, r * 0.7); ctx.stroke();
      // Schulterpanzer
      for (const s of [-1, 1]) {
        const pg = ctx.createRadialGradient(-r * 0.1, s * r * 0.72 - 2, 1, -r * 0.1, s * r * 0.72, r * 0.45);
        pg.addColorStop(0, metal('#d5d9e2')); pg.addColorStop(1, metal('#555a66'));
        ctx.fillStyle = pg; circlePath(ctx, -r * 0.1, s * r * 0.75, r * 0.42); ctx.fill();
        ctx.fillStyle = metal('#2c2f36'); circlePath(ctx, -r * 0.1, s * r * 0.75, 1.6); ctx.fill();
      }
      // Fäuste
      ctx.fillStyle = flash ? '#ffffff' : '#7fae5a';
      circlePath(ctx, r * 0.72, -r * 0.5, r * 0.22); ctx.fill();
      circlePath(ctx, r * 0.6, r * 0.62, r * 0.22); ctx.fill();
      ctx.restore();
      // Ork-Kopf (zur Kamera gerichtet): grüne Haut, Hörnerhelm, Hauer
      const hx = sx + Math.cos(fa) * r * 0.15, hy = sy - r * 0.25;
      const skin = flash ? '#ffffff' : '#6fa04a';
      ctx.strokeStyle = flash ? '#ffffff' : '#efe3c6'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      for (const sd of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(hx + sd * r * 0.42, hy - r * 0.25);
        ctx.quadraticCurveTo(hx + sd * r * 0.95, hy - r * 0.45, hx + sd * r * 0.85, hy - r * 1.05); ctx.stroke();
      }
      const fg = ctx.createRadialGradient(hx - r * 0.15, hy - r * 0.1, 1, hx, hy, r * 0.6);
      fg.addColorStop(0, flash ? '#ffffff' : '#8cc35e'); fg.addColorStop(1, skin);
      ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(hx, hy + r * 0.05, r * 0.5, r * 0.46, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(30,40,20,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();
      const hg = ctx.createLinearGradient(0, hy - r * 0.5, 0, hy - r * 0.05);
      hg.addColorStop(0, flash ? '#ffffff' : '#c9ced8'); hg.addColorStop(1, flash ? '#ffffff' : '#5c616c');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy - r * 0.02, r * 0.52, Math.PI * 1.08, Math.PI * 1.92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#3b3f48'; ctx.fillRect(hx - r * 0.06, hy - r * 0.5, r * 0.12, r * 0.42);
      ctx.strokeStyle = '#1c1810'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - r * 0.34, hy - r * 0.02); ctx.lineTo(hx - r * 0.1, hy + r * 0.06);
      ctx.moveTo(hx + r * 0.34, hy - r * 0.02); ctx.lineTo(hx + r * 0.1, hy + r * 0.06); ctx.stroke();
      ctx.fillStyle = wind > 0 ? '#ff3a20' : '#ffcc40';
      ctx.beginPath(); ctx.arc(hx - r * 0.2, hy + r * 0.12, 1.8 + wind, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + r * 0.2, hy + r * 0.12, 1.8 + wind, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.ellipse(hx, hy + r * 0.32, r * 0.2, r * 0.07, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f4efe0';
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sd * r * 0.16, hy + r * 0.34); ctx.lineTo(hx + sd * r * 0.22, hy + r * 0.12); ctx.lineTo(hx + sd * r * 0.08, hy + r * 0.32); ctx.closePath(); ctx.fill(); }
    }

    necromancer(ctx, e, sx, sy, r, col, flash, t) {
      const cast = e.casting || 0;
      const bob = Math.sin(t * 2.2 + e.animOffset) * 2.2;
      ctx.save(); ctx.translate(sx, sy + r * 0.6); ctx.scale(1, 0.45); ctx.rotate(t * 0.8);
      ctx.strokeStyle = `rgba(190,100,255,${0.35 + 0.5 * cast})`; ctx.lineWidth = 2;
      circlePath(ctx, 0, 0, r * (1.5 + cast * 0.5)); ctx.stroke();
      ctx.setLineDash([4, 6]); circlePath(ctx, 0, 0, r * (1.15 + cast * 0.4)); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); ctx.lineTo(Math.cos(a + 2.51) * r * 1.5, Math.sin(a + 2.51) * r * 1.5); ctx.stroke();
      }
      ctx.restore();
      shadow(ctx, sx, sy + r * 0.75, r * 1.0, 0.7);
      const y = sy + bob - 3;
      const side = Math.cos(e.facingAngle) >= 0 ? 1 : -1;
      // Stab
      ctx.strokeStyle = flash ? '#ffffff' : '#4b3424'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + side * r * 0.95, y + r * 0.95); ctx.lineTo(sx + side * r * 1.05, y - r * 1.25); ctx.stroke();
      // Robe
      const rg = ctx.createLinearGradient(sx, y - r * 1.2, sx, y + r);
      rg.addColorStop(0, sh(col, -0.1)); rg.addColorStop(0.6, sh(col, -0.55)); rg.addColorStop(1, sh(col, -0.8));
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(sx, y - r * 1.25);
      ctx.quadraticCurveTo(sx + r * 0.75, y - r * 0.9, sx + r * 0.7, y - r * 0.2);
      ctx.lineTo(sx + r * 1.0, y + r * 0.9);
      for (let i = 0; i <= 6; i++) ctx.lineTo(sx + r * 1.0 - i * r * 2 / 6, y + r * (i % 2 ? 0.72 : 0.92) + Math.sin(t * 5 + i) * 1.2);
      ctx.lineTo(sx - r * 0.7, y - r * 0.2);
      ctx.quadraticCurveTo(sx - r * 0.75, y - r * 0.9, sx, y - r * 1.25);
      ctx.fill();
      ctx.strokeStyle = sh(col, 0.25, 0.6); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sx, y - r * 0.2); ctx.lineTo(sx, y + r * 0.85); ctx.stroke();
      // Kapuze
      ctx.fillStyle = '#0b0610'; ctx.beginPath(); ctx.ellipse(sx, y - r * 0.55, r * 0.4, r * 0.36, 0, 0, TAU); ctx.fill();
      // Spitzer Hexenhut
      const hatC = flash ? '#ffffff' : sh(col, -0.6);
      ctx.fillStyle = hatC;
      ctx.beginPath(); ctx.ellipse(sx, y - r * 0.92, r * 0.95, r * 0.22, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - r * 0.55, y - r * 0.95);
      ctx.quadraticCurveTo(sx - r * 0.2, y - r * 1.7, sx + r * 0.5 + Math.sin(t * 2) * 1.5, y - r * 2.05);
      ctx.quadraticCurveTo(sx + r * 0.15, y - r * 1.45, sx + r * 0.55, y - r * 0.95); ctx.closePath(); ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : sh(col, 0.2); ctx.fillRect(sx - r * 0.5, y - r * 1.12, r * 1.0, r * 0.14);
      const ec = cast > 0 ? '#e8ffb0' : '#e4b8ff';
      ctx.fillStyle = flash ? '#ffffff' : ec;
      circlePath(ctx, sx - r * 0.15, y - r * 0.55, 1.6 + cast); ctx.fill();
      circlePath(ctx, sx + r * 0.15, y - r * 0.55, 1.6 + cast); ctx.fill();
      // Hand & Kugel
      ctx.fillStyle = flash ? '#ffffff' : '#bdb3c8'; circlePath(ctx, sx + side * r * 0.98, y + r * 0.05, 2.6); ctx.fill();
      const oy = y - r * 1.35;
      const og = ctx.createRadialGradient(sx + side * r * 1.05 - 1, oy - 1, 0.5, sx + side * r * 1.05, oy, 5 + cast * 2);
      og.addColorStop(0, '#ffffff'); og.addColorStop(0.5, '#c070ff'); og.addColorStop(1, '#5a1a9a');
      ctx.fillStyle = og; circlePath(ctx, sx + side * r * 1.05, oy, 4.5 + cast * 2); ctx.fill();
    }

    bomber(ctx, e, sx, sy, r, col, flash, t) {
      const fuse = e.armed ? (e.fuseProgress || 0) : 0;
      const swell = 1 + 0.2 * fuse;
      shadow(ctx, sx, sy + r * 0.55, r * 1.1 * swell);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(e.facingAngle); ctx.scale(swell, swell);
      // Beine
      ctx.strokeStyle = flash ? '#ffffff' : '#1d1410'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      const leg = e.armed ? 0 : Math.sin(t * 32 + e.animOffset);
      for (let i = 0; i < 3; i++) {
        const lx = -r * 0.5 + i * r * 0.5;
        for (const s of [-1, 1]) {
          const w = leg * (i % 2 ? 1 : -1) * s * 3;
          ctx.beginPath(); ctx.moveTo(lx, s * r * 0.5); ctx.lineTo(lx + w + 2, s * r * 1.05); ctx.lineTo(lx + w + 4, s * r * 1.15); ctx.stroke();
        }
      }
      // Kopf
      ctx.fillStyle = flash ? '#ffffff' : '#241812'; circlePath(ctx, r * 0.8, 0, r * 0.38); ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#3a2a20'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(r * 1.05, -r * 0.15); ctx.lineTo(r * 1.45, -r * 0.45); ctx.moveTo(r * 1.05, r * 0.15); ctx.lineTo(r * 1.45, r * 0.45); ctx.stroke();
      // Panzer
      const blink = e.armed && Math.sin(t * (18 + 40 * fuse)) > 0;
      const sg = ctx.createRadialGradient(-r * 0.2, -r * 0.3, 1, 0, 0, r * 1.1);
      if (flash || blink) { sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, blink && !flash ? '#ff5030' : '#ffffff'); }
      else { sg.addColorStop(0, '#6a4630'); sg.addColorStop(0.7, '#2e1d14'); sg.addColorStop(1, '#170e09'); }
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.0, r * 0.82, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(r * 0.45, 0); ctx.stroke();
      // glühende Flecken / Lunte
      const pulse = 0.6 + 0.4 * Math.sin(t * 8 + e.animOffset);
      ctx.fillStyle = `rgba(255,${150 - 80 * fuse},40,${0.7 + 0.3 * pulse})`;
      for (const [px, py, pr] of [[-r * 0.45, -r * 0.4, 2.4], [-r * 0.45, r * 0.4, 2.4], [0.0, -r * 0.45, 1.8], [0.0, r * 0.45, 1.8], [-r * 0.8, 0, 2]]) { circlePath(ctx, px, py, pr); ctx.fill(); }
      ctx.strokeStyle = '#8a7a60'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.quadraticCurveTo(-r * 1.3, -r * 0.3, -r * 1.45, -r * 0.1); ctx.stroke();
      ctx.fillStyle = '#fff2b0'; circlePath(ctx, -r * 1.45, -r * 0.1, 1.6 + pulse); ctx.fill();
      ctx.restore();
    }

    wraith(ctx, e, sx, sy, r, col, flash, t) {
      const st = e.wraithState || 'STALK';
      let a = st === 'MARK' ? 0.55 - 0.4 * (e.markProgress || 0) : st === 'LUNGE' ? 1 : 0.72 + 0.12 * Math.sin(t * 7 + e.animOffset);
      if (flash) a = 1;
      const base = ctx.globalAlpha;
      ctx.globalAlpha = base * a;
      const fa = e.facingAngle;
      const hover = Math.sin(t * 3 + e.animOffset) * 3;
      shadow(ctx, sx, sy + r * 0.8, r * 0.9, 0.5);
      ctx.save(); ctx.translate(sx, sy - 4 + hover); ctx.rotate(fa);
      const tg = ctx.createLinearGradient(r * 0.6, 0, -r * 2.4, 0);
      tg.addColorStop(0, sh(col, flash ? 1 : 0.15, 0.95)); tg.addColorStop(0.5, sh(col, -0.3, 0.6)); tg.addColorStop(1, sh(col, -0.5, 0));
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(r * 0.2, -r * 0.8);
      for (let i = 1; i <= 8; i++) {
        const k = i / 8;
        ctx.lineTo(-k * r * 2.4, -r * 0.8 * (1 - k) + Math.sin(t * 9 - k * 6 + e.animOffset) * r * 0.35 * k);
      }
      for (let i = 8; i >= 1; i--) {
        const k = i / 8;
        ctx.lineTo(-k * r * 2.4, r * 0.8 * (1 - k) + Math.sin(t * 9 - k * 6 + e.animOffset + 1.3) * r * 0.35 * k);
      }
      ctx.lineTo(r * 0.2, r * 0.8);
      ctx.closePath(); ctx.fill();
      const hg = ctx.createRadialGradient(r * 0.2, -r * 0.2, 1, r * 0.3, 0, r * 0.9);
      hg.addColorStop(0, flash ? '#ffffff' : '#e8fffb'); hg.addColorStop(0.6, sh(col, flash ? 1 : 0)); hg.addColorStop(1, sh(col, -0.4, 0.8));
      ctx.fillStyle = hg; circlePath(ctx, r * 0.3, 0, r * 0.82); ctx.fill();
      ctx.strokeStyle = sh(col, 0.4, 0.8); ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(r * 0.7, s * r * 0.55); ctx.quadraticCurveTo(r * 1.35, s * r * 0.75, r * 1.45, s * r * 0.25); ctx.stroke();
      }
      ctx.fillStyle = '#04131a';
      ctx.beginPath(); ctx.ellipse(r * 0.55, -r * 0.3, r * 0.17, r * 0.24, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.55, r * 0.3, r * 0.17, r * 0.24, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b8fff6';
      circlePath(ctx, r * 0.6, -r * 0.3, 1.5); ctx.fill(); circlePath(ctx, r * 0.6, r * 0.3, 1.5); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = base;
    }

    boss(ctx, e, sx, sy, r, col, flash, t) {
      const p2 = e.bossPhase === 2;
      const charge = e.ringCharge || 0;
      shadow(ctx, sx, sy + r * 0.9, r * 1.7);
      // Zahnrad
      ctx.save(); ctx.translate(sx, sy);
      ctx.rotate(t * (p2 ? 1.6 : 0.9));
      const teeth = 16, ro = r * 1.42, ri = r * 1.18;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a0 = i * Math.PI / teeth, rr = i % 2 ? ri : ro;
        ctx.lineTo(Math.cos(a0 - 0.08) * rr, Math.sin(a0 - 0.08) * rr);
        ctx.lineTo(Math.cos(a0 + 0.08) * rr, Math.sin(a0 + 0.08) * rr);
      }
      ctx.closePath();
      const gg = ctx.createRadialGradient(0, 0, ri * 0.8, 0, 0, ro);
      gg.addColorStop(0, flash ? '#ffffff' : (p2 ? '#7a1f22' : '#5a2440')); gg.addColorStop(1, flash ? '#ffffff' : '#24101c');
      ctx.fillStyle = gg; ctx.fill();
      ctx.strokeStyle = p2 ? 'rgba(255,120,80,0.9)' : 'rgba(255,215,120,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
      if (CH.PX) {
        CH.PX.drawEnemy(ctx, e, sx, sy, t, flash);
        const fr0 = r * 0.7;
        if (charge > 0) { ctx.fillStyle = `rgba(255,${200 + 40 * charge},120,${0.6 * charge})`; circlePath(ctx, sx, sy, fr0); ctx.fill(); }
        const ha0 = t * (p2 ? 1.4 : 0.5), ma0 = t * (p2 ? 8 : 3.5);
        ctx.strokeStyle = '#ffe9a0'; ctx.lineCap = 'butt'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ha0) * fr0 * 0.5, sy + Math.sin(ha0) * fr0 * 0.5); ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ma0) * fr0 * 0.8, sy + Math.sin(ma0) * fr0 * 0.8); ctx.stroke();
        ctx.fillStyle = '#ffd25a'; ctx.fillRect(sx - 2, sy - 2, 4, 4);
        return;
      }
      // Körper
      const bg = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r * 1.1);
      bg.addColorStop(0, sh(col, 0.35)); bg.addColorStop(0.6, sh(col, -0.25)); bg.addColorStop(1, sh(col, -0.7));
      ctx.fillStyle = bg; circlePath(ctx, sx, sy, r); ctx.fill();
      ctx.strokeStyle = '#ffe178'; ctx.lineWidth = 2.6; ctx.stroke();
      // Zifferblatt
      const fr = r * 0.7;
      const fg = ctx.createRadialGradient(sx, sy, 0, sx, sy, fr);
      fg.addColorStop(0, charge > 0 ? `rgba(255,${200 + 40 * charge},120,1)` : '#3a0f22');
      fg.addColorStop(1, charge > 0 ? '#5a2010' : '#1a0510');
      ctx.fillStyle = flash ? '#ffffff' : fg; circlePath(ctx, sx, sy, fr); ctx.fill();
      ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 1.4; ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, l = i % 3 === 0 ? 5 : 2.5;
        ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * fr * 0.92, sy + Math.sin(a) * fr * 0.92);
        ctx.lineTo(sx + Math.cos(a) * (fr * 0.92 - l), sy + Math.sin(a) * (fr * 0.92 - l)); ctx.stroke();
      }
      const ha = t * (p2 ? 1.4 : 0.5), ma = t * (p2 ? 8 : 3.5);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ha) * fr * 0.5, sy + Math.sin(ha) * fr * 0.5); ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(ma) * fr * 0.8, sy + Math.sin(ma) * fr * 0.8); ctx.stroke();
      ctx.fillStyle = '#ffd25a'; circlePath(ctx, sx, sy, 2.6); ctx.fill();
      // Augen
      ctx.fillStyle = p2 ? '#ff3a2a' : '#ff5a8a';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(sx + s * r * 0.5, sy - r * 0.72, r * 0.16, r * 0.07, s * 0.35, 0, TAU); ctx.fill();
      }
      if (p2 && !flash) {
        ctx.strokeStyle = `rgba(255,${90 + 60 * Math.sin(t * 8)},40,0.9)`; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.95, sy - r * 0.1); ctx.lineTo(sx - r * 0.75, sy + r * 0.05); ctx.lineTo(sx - r * 0.82, sy + r * 0.35);
        ctx.moveTo(sx + r * 0.9, sy + r * 0.3); ctx.lineTo(sx + r * 0.72, sy + r * 0.42); ctx.lineTo(sx + r * 0.78, sy + r * 0.7);
        ctx.moveTo(sx - r * 0.2, sy + r * 0.98); ctx.lineTo(sx - r * 0.1, sy + r * 0.78);
        ctx.stroke();
      }
    }

    enemyGlow(ctx, e, sx, sy, t) {
      switch (e.type.id) {
        case 'NECROMANCER': {
          const side = Math.cos(e.facingAngle) >= 0 ? 1 : -1;
          const cast = e.casting || 0;
          glow(ctx, rgb(185, 95, 255), sx + side * e.radius * 1.05, sy - e.radius * 1.35 - 3 + Math.sin(t * 2.2 + e.animOffset) * 2.2, 18 + cast * 22, 0.45 + 0.4 * cast);
          break;
        }
        case 'SKELETON_ARCHER':
          if (e.telegraphing) glow(ctx, rgb(255, 60, 40), sx, sy - e.radius * 0.22, 14 + 10 * (e.aimProgress || 0), 0.5);
          break;
        case 'BERSERKER':
          if (e.telegraphing) glow(ctx, rgb(255, 50, 20), sx, sy, e.radius * (2.2 + (e.windup || 0)), 0.1 + 0.18 * (e.windup || 0));
          else if (e.chargePhase === 'CHARGING') glow(ctx, rgb(255, 90, 40), sx, sy, e.radius * 2.4, 0.18);
          break;
        case 'BOMBER': {
          const f = e.armed ? (e.fuseProgress || 0) : 0;
          glow(ctx, rgb(255, 130, 40), sx, sy, e.radius * (1.8 + f * 2.5), 0.25 + 0.45 * f);
          break;
        }
        case 'WRAITH': glow(ctx, e.type.color, sx, sy - 4, e.radius * 2.6, e.wraithState === 'LUNGE' ? 0.45 : 0.2); break;
        case 'FROST_MAGE': glow(ctx, rgb(130, 210, 255), sx + 14, sy - 30, 14 + 18 * (e.casting || 0), 0.3 + 0.4 * (e.casting || 0)); break;
        case 'GOLEM': if (e.windup > 0) glow(ctx, rgb(255, 170, 80), sx, sy, e.radius * (1.5 + 2 * e.windup), 0.15 + 0.3 * e.windup); break;
        case 'MUSHROOM': if (e.casting > 0) glow(ctx, rgb(150, 230, 80), sx, sy - 6, e.radius * (1.5 + 1.5 * e.casting), 0.2 + 0.3 * e.casting); break;
        case 'SPIDER': glow(ctx, rgb(255, 60, 60), sx + Math.cos(e.facingAngle) * 8, sy - 6, 10, e.telegraphing ? 0.5 : 0.18); break;
        case 'LAVA_SLIME': glow(ctx, rgb(255, 120, 40), sx, sy, e.radius * 2.2, 0.22 + 0.06 * Math.sin(t * 5 + e.animOffset)); break;
        case 'FIRE_SKULL': glow(ctx, rgb(255, 150, 50), sx, sy - 14, e.radius * 2.6, e.skullState === 'DIVE' ? 0.55 : 0.3); break;
        case 'IMP': glow(ctx, rgb(255, 120, 50), sx - 10, sy - 6, 14, 0.4); break;
        case 'MAGMA_GOLEM': glow(ctx, rgb(255, 110, 40), sx, sy - 6, e.radius * (1.8 + 1.5 * (e.windup || 0)), 0.2 + 0.3 * (e.windup || 0)); break;
        case 'SALAMANDER': if (e.windup > 0) glow(ctx, rgb(255, 150, 50), sx + Math.cos(e.facingAngle) * 18, sy - 4, 20 + 20 * e.windup, 0.5 * e.windup); break;
        case 'ASH_PRIEST': glow(ctx, rgb(255, 140, 50), sx + 14, sy - 30, 12 + 16 * (e.casting || 0), 0.3 + 0.4 * (e.casting || 0)); break;
        case 'WISP': glow(ctx, rgb(140, 255, 220), sx, sy - 12, e.radius * 2.8, e.phased ? 0.08 : 0.4); break;
        case 'BANSHEE': if (e.casting > 0) glow(ctx, rgb(200, 230, 255), sx, sy - 8, e.radius * (2 + 4 * e.casting), 0.2 + 0.3 * e.casting); break;
        case 'BONE_MAGE': glow(ctx, rgb(140, 255, 170), sx + 14, sy - 30, 10, e.telegraphing ? 0.6 : 0.25); break;
        case 'GRAVE_KNIGHT': glow(ctx, rgb(140, 255, 170), sx + 2, sy - 22, 10, 0.3); break;
        case 'PIXIE': glow(ctx, rgb(255, 190, 240), sx, sy - 14, e.radius * 2.6, 0.35); break;
        case 'BEE': glow(ctx, rgb(255, 220, 100), sx, sy - 10, e.radius * 1.8, 0.15); break;
        case 'BOOK': glow(ctx, rgb(255, 80, 80), sx, sy - 10, e.radius * 1.8, 0.2); break;
        case 'POLTERGEIST': glow(ctx, rgb(210, 190, 255), sx, sy - 10, e.radius * 2.6, 0.3); break;
        case 'ARMOR': glow(ctx, rgb(170, 120, 255), sx + 2, sy - 22, 9, 0.35); break;
        case 'TREANT': if (e.casting > 0) glow(ctx, rgb(160, 230, 90), sx, sy - 10, e.radius * (1.5 + 2 * e.casting), 0.35 * e.casting); break;
        case 'BOSS_ELDORAN': {
          glow(ctx, rgb(150, 230, 100), sx, sy - 20, e.radius * 3.2, 0.22 + 0.06 * Math.sin(t * 3));
          if (e.ringCharge > 0) glow(ctx, rgb(170, 255, 120), sx, sy, e.radius * (1.5 + 2.5 * e.ringCharge), 0.6 * e.ringCharge);
          break;
        }
        case 'BOSS_VAROS': glow(ctx, rgb(220, 30, 60), sx, sy - 16, e.radius * 3.2, 0.25 + 0.08 * Math.sin(t * 4)); break;
        case 'BOSS_IGNAR': {
          glow(ctx, rgb(255, 110, 40), sx, sy - 10, e.radius * 3.4, 0.3 + 0.08 * Math.sin(t * 4));
          if (e.ringCharge > 0) glow(ctx, rgb(255, 170, 70), sx, sy, e.radius * (1.5 + 2.5 * e.ringCharge), 0.6 * e.ringCharge);
          break;
        }
        case 'BOSS_MORWEN': {
          glow(ctx, rgb(140, 255, 200), sx, sy - 14, e.radius * 3.4, 0.26 + 0.08 * Math.sin(t * 4));
          if (e.ringCharge > 0) glow(ctx, rgb(170, 255, 210), sx, sy, e.radius * (1.5 + 2.5 * e.ringCharge), 0.6 * e.ringCharge);
          break;
        }
        case 'BOSS_MALAKOR': {
          const p2 = e.bossPhase === 2;
          glow(ctx, p2 ? rgb(255, 70, 40) : rgb(255, 58, 98), sx, sy, e.radius * 3.4, 0.28 + 0.08 * Math.sin(t * 4));
          if (e.ringCharge > 0) glow(ctx, rgb(255, 200, 90), sx, sy, e.radius * (1.5 + 2.5 * e.ringCharge), 0.6 * e.ringCharge);
          break;
        }
        default: break;
      }
      if (e.elite) glow(ctx, C_GOLD, sx, sy, e.radius * 2.4, 0.16 + 0.06 * Math.sin(t * 5));
    }

    enemyOverlay(ctx, e, sx, sy, t, floor) {
      const r = e.radius;
      const top = sy - r - (e.type.id === 'NECROMANCER' ? 22 : 0);
      if (e.hasStatus('SLOW')) {
        ctx.strokeStyle = 'rgba(140,235,255,0.55)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(sx, sy + r * 0.55, r * 1.2, r * 0.45, 0, 0, TAU); ctx.stroke();
      }
      if (e.hasStatus('STUN')) {
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + i * TAU / 3;
          const x = sx + Math.cos(a) * r * 0.8, y = sy - r * 0.4 + Math.sin(a) * 3;
          ctx.fillStyle = '#ffe650';
          ctx.beginPath();
          for (let k = 0; k < 10; k++) { const ang = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? 1.4 : 3.4; ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
          ctx.closePath(); ctx.fill();
        }
      }
      // Lebensbalken (nur wenn verletzt)
      if (!e.type.isBoss && e.hp < e.maxHp) {
        const bw = Math.max(28, r * 2.2), bx = sx - bw / 2, by = top - 9;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
        const hg = ctx.createLinearGradient(0, by, 0, by + 4);
        if (e.elite) { hg.addColorStop(0, '#ffe58a'); hg.addColorStop(1, '#d99a1a'); } else { hg.addColorStop(0, '#ff6a72'); hg.addColorStop(1, '#c42a3a'); }
        ctx.fillStyle = hg; ctx.fillRect(bx, by, bw * ratio, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(bx, by, bw * ratio, 1);
      }
      // Name + Level (Level = Ebene 1–3)
      let labelTop = top - 12;
      if (!e.type.isBoss) {
        const lv = CH.clamp(e.level || floor || 1, 1, 3);
        const name = CH.I18n.t('enemy.' + e.type.id);
        const lvTxt = ' Lv.' + lv;
        ctx.font = `bold 10px ${SANS}`;
        const w1 = ctx.measureText(name).width, w2 = ctx.measureText(lvTxt).width;
        const lx = sx - (w1 + w2) / 2, ly = top - 13;
        ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.strokeText(name + lvTxt, lx, ly);
        ctx.fillStyle = e.elite ? '#ffe08a' : 'rgba(235,240,250,0.92)'; ctx.fillText(name, lx, ly);
        ctx.fillStyle = ['#9be37a', '#6fb8ff', '#d58bff', '#ffb347', '#ff5a5a'][lv - 1]; ctx.fillText(lvTxt, lx + w1, ly);
        labelTop = ly - 11;
      }
      let iy = labelTop - 4;
      if (e.affix) {
        // Elite-Eigenschaft als farbiges Schild über dem Namen
        const AFX = { SWIFT: ['#7ee8ff', 'elite.swift', rgb(126, 232, 255)], ARMORED: ['#9fb4ff', 'elite.armored', rgb(159, 180, 255)], EXPLOSIVE: ['#ff9a4a', 'elite.explosive', rgb(255, 154, 74)], REGEN: ['#8cff9a', 'elite.regen', rgb(140, 255, 154)] }[e.affix];
        if (AFX) {
          const tx = (e.champion ? CH.I18n.t('elite.champion') + ' · ' : '') + CH.I18n.t(AFX[1]);
          ctx.font = `bold 9px ${SANS}`;
          const tw = ctx.measureText(tx).width;
          ctx.fillStyle = 'rgba(8,10,16,0.8)'; ctx.fillRect(Math.round(sx - tw / 2 - 4), Math.round(iy - 9), Math.round(tw + 8), 12);
          ctx.fillStyle = AFX[0]; ctx.fillText(tx, sx - tw / 2, iy);
          iy -= 14;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const pulse = 0.12 + 0.08 * Math.sin(t * (e.affix === 'EXPLOSIVE' ? 9 : 4));
          glow(ctx, AFX[2], sx, sy, e.radius * 2, pulse);
          ctx.restore(); ctx.globalAlpha = 1;
        }
      }
      if (e.elite) {
        const cx = sx, cy = iy;
        ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#7a5310'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx - 6, cy + 3); ctx.lineTo(cx - 6, cy - 2); ctx.lineTo(cx - 3, cy + 0.5); ctx.lineTo(cx, cy - 4); ctx.lineTo(cx + 3, cy + 0.5); ctx.lineTo(cx + 6, cy - 2); ctx.lineTo(cx + 6, cy + 3); ctx.closePath();
        ctx.fill(); ctx.stroke();
        iy -= 12;
      }
      const icons = [];
      if (e.hasStatus('BURN')) icons.push(['#ff9128', 'fire']);
      if (e.hasStatus('POISON')) icons.push(['#6eeb5f', 'drop']);
      if (e.hasStatus('SLOW')) icons.push(['#78ebff', 'snow']);
      icons.forEach(([c, kind], i) => {
        const ix = sx - (icons.length - 1) * 5 + i * 10;
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; circlePath(ctx, ix, iy, 4.6); ctx.fill();
        ctx.fillStyle = c;
        if (kind === 'fire') { ctx.beginPath(); ctx.moveTo(ix, iy - 3.6); ctx.quadraticCurveTo(ix + 3.4, iy + 1, ix, iy + 3); ctx.quadraticCurveTo(ix - 3.4, iy + 1, ix, iy - 3.6); ctx.fill(); }
        else if (kind === 'drop') { ctx.beginPath(); ctx.moveTo(ix, iy - 3.6); ctx.quadraticCurveTo(ix + 3.2, iy + 0.5, ix, iy + 3); ctx.quadraticCurveTo(ix - 3.2, iy + 0.5, ix, iy - 3.6); ctx.fill(); }
        else { ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.moveTo(ix - Math.cos(a) * 3.4, iy - Math.sin(a) * 3.4); ctx.lineTo(ix + Math.cos(a) * 3.4, iy + Math.sin(a) * 3.4); } ctx.stroke(); }
      });
      // Giftstapel anzeigen (Schattenjäger)
      const pst = Math.round(e.statusMagnitude ? e.statusMagnitude('POISON') / 3 : 0);
      if (pst >= 2) {
        const pi = icons.findIndex(ic => ic[1] === 'drop');
        const ix = sx - (icons.length - 1) * 5 + pi * 10;
        ctx.font = `bold 9px ${SANS}`; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText('x' + pst, ix + 4, iy - 3); ctx.fillStyle = '#9dff8a'; ctx.fillText('x' + pst, ix + 4, iy - 3);
      }
    }

    // ------------------------------------------------------------ Held
    player(ctx, p, sx, sy, t) {
      const r = p.radius;
      const hc = p.heroClass;
      const flash = p.hitFlashTimer > 0;
      shadow(ctx, sx, sy + r * 0.7, r * 1.2);
      if (p.getUpgradeCount('FROST_AURA') > 0) {
        const pr = 108 + Math.sin(t * 4) * 5;
        ctx.strokeStyle = 'rgba(120,225,255,0.22)'; ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 9]); ctx.lineDashOffset = t * 14;
        circlePath(ctx, sx, sy, pr); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = 'rgba(120,225,255,0.04)'; circlePath(ctx, sx, sy, pr); ctx.fill();
      }
      if (p.hasStatus && p.hasStatus('CONSECRATE')) {
        ctx.fillStyle = `rgba(255,225,130,${0.07 + 0.03 * Math.sin(t * 6)})`; circlePath(ctx, sx, sy, 125); ctx.fill();
        ctx.strokeStyle = 'rgba(255,225,130,0.55)'; ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]); ctx.lineDashOffset = -t * 30;
        circlePath(ctx, sx, sy, 125); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        for (let i = 0; i < 4; i++) {
          const a = t * 0.8 + i * Math.PI / 2, cx = sx + Math.cos(a) * 112, cy = sy + Math.sin(a) * 112;
          ctx.strokeStyle = 'rgba(255,240,170,0.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 4, cy); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 4); ctx.stroke();
        }
      }
      let fa = p.facingAngle;
      if (hc.id === 'BARBARIAN' && p.attackTimer > 0) {
        const since = p.getEffectiveAttackCooldown() - p.attackTimer;
        if (since < 0.22) fa += TAU * (1 - (1 - since / 0.22) * (1 - since / 0.22));
      }
      const moving = Math.hypot(p.vx, p.vy) > 10;
      const bob = moving ? Math.sin(t * 14) * 1.1 : 0;
      const prim = flash ? C_WHITE : hc.primaryColor;
      const acc = hc.accentColor;
      const sk = !!(hc.skinId && hc.skinId !== 'default');
      const metal = (hi, lo) => sk ? [sh(acc, 0.55), sh(hc.primaryColor, -0.35)] : [hi, lo];
      if (CH.PX) {
        CH.PX.drawHero(ctx, p, sx, sy, t);
        if (p.hasStatus) this.playerStatusFx(ctx, p, sx, sy, t);
      } else {
      ctx.save(); ctx.translate(sx, sy + bob); ctx.rotate(fa);
      // Füße (laufen mit)
      {
        const step = moving ? Math.sin(t * 14) * r * 0.42 : 0;
        ctx.fillStyle = flash ? '#ffffff' : '#2a2018';
        ctx.beginPath(); ctx.ellipse(step, -r * 0.42, r * 0.3, r * 0.18, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-step, r * 0.42, r * 0.3, r * 0.18, 0, 0, TAU); ctx.fill();
      }
      // Umhang
      const flap = Math.sin(t * (moving ? 12 : 3)) * (moving ? 3 : 1);
      const CAPES = { VANGUARD: rgb(170, 40, 50), ARCANIST: rgb(70, 30, 120), SHADOWBLADE: rgb(20, 50, 45), BARBARIAN: rgb(98, 62, 36), RANGER: rgb(46, 84, 40), PALADIN: rgb(236, 230, 214) };
      const capeCol = hc.skinId && hc.skinId !== 'default' ? rgb(hc.primaryColor.r * 0.55 | 0, hc.primaryColor.g * 0.55 | 0, hc.primaryColor.b * 0.55 | 0) : (CAPES[hc.id] || rgb(60, 60, 70));
      ctx.fillStyle = flash ? '#ffffff' : sh(capeCol, 0);
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r * 0.75);
      ctx.quadraticCurveTo(-r * 1.0, -r * 0.95 - flap * 0.3, -r * 1.5, -r * 0.7 + flap);
      ctx.lineTo(-r * 1.6, r * 0.7 + flap); ctx.quadraticCurveTo(-r * 1.0, r * 0.95 - flap * 0.3, -r * 0.1, r * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.2); ctx.lineTo(-r * 1.5, -r * 0.1 + flap); ctx.lineTo(-r * 1.5, r * 0.2 + flap); ctx.closePath(); ctx.fill();
      if (hc.id === 'SHADOWBLADE') {
        ctx.strokeStyle = flash ? '#ffffff' : acc.css; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(-r * 0.4, s * r * 0.2);
          ctx.quadraticCurveTo(-r * 1.4, s * r * 0.3 + Math.sin(t * 10 + s) * 4, -r * 2.1, s * r * 0.5 + Math.sin(t * 10 + s + 1) * 6); ctx.stroke();
        }
      }
      // Körper
      const bgd = ctx.createRadialGradient(r * 0.2, -r * 0.35, 1, 0, 0, r * 1.1);
      bgd.addColorStop(0, sh(prim, 0.45)); bgd.addColorStop(0.6, sh(prim, -0.05)); bgd.addColorStop(1, sh(prim, -0.55));
      ctx.fillStyle = bgd; circlePath(ctx, 0, 0, r * 0.92); ctx.fill();
      ctx.strokeStyle = sh(acc, 0, 0.9); ctx.lineWidth = 1.6; ctx.stroke();

      if (hc.id === 'VANGUARD') {
        // Schild
        ctx.save(); ctx.translate(r * 0.35, -r * 0.92); ctx.rotate(-0.25);
        const sg = ctx.createLinearGradient(-6, 0, 6, 0);
        if (sk) { sg.addColorStop(0, sh(hc.primaryColor, -0.45)); sg.addColorStop(0.5, sh(hc.primaryColor, 0.1)); sg.addColorStop(1, sh(hc.primaryColor, -0.55)); }
        else { sg.addColorStop(0, '#1d4f9a'); sg.addColorStop(0.5, '#3f8ae6'); sg.addColorStop(1, '#173f7c'); }
        ctx.fillStyle = flash ? '#ffffff' : sg;
        ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(8, 2); ctx.quadraticCurveTo(0, 7, -8, 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.fillStyle = '#ffd25a'; ctx.fillRect(-1, -3, 2, 6);
        ctx.restore();
        // Schwert mit Schwung
        const cd = p.getEffectiveAttackCooldown();
        const since = p.attackTimer > 0 ? cd - p.attackTimer : 99;
        let sa = 0.45;
        if (since < 0.16) { const s = since / 0.16; sa = -1.25 + 2.5 * (1 - (1 - s) * (1 - s)); }
        ctx.save(); ctx.translate(r * 0.45, r * 0.55); ctx.rotate(sa);
        const bl = ctx.createLinearGradient(0, -2, 0, 2);
        bl.addColorStop(0, '#ffffff'); bl.addColorStop(0.5, '#c9d4e6'); bl.addColorStop(1, '#7d889c');
        ctx.fillStyle = bl;
        ctx.beginPath(); ctx.moveTo(4, -2.3); ctx.lineTo(r * 1.75, -1.6); ctx.lineTo(r * 2.05, 0); ctx.lineTo(r * 1.75, 1.6); ctx.lineTo(4, 2.3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd25a'; ctx.fillRect(2, -5, 2.6, 10);
        ctx.fillStyle = '#6b4424'; ctx.fillRect(-4, -1.5, 6, 3);
        ctx.restore();
        // Schulterplatten & Helm
        for (const s of [-1, 1]) {
          const pg = ctx.createRadialGradient(-2, s * r * 0.7 - 2, 1, 0, s * r * 0.7, r * 0.42);
          const mc = metal('#f2f6ff', '#6f86a8'); pg.addColorStop(0, mc[0]); pg.addColorStop(1, mc[1]);
          ctx.fillStyle = flash ? '#ffffff' : pg; circlePath(ctx, -r * 0.05, s * r * 0.68, r * 0.36); ctx.fill();
        }
        const hg = ctx.createRadialGradient(r * 0.1, -3, 1, 0, 0, r * 0.55);
        { const mc = metal('#f6f9ff', '#7c8aa2'); hg.addColorStop(0, mc[0]); hg.addColorStop(1, mc[1]); }
        ctx.fillStyle = flash ? '#ffffff' : hg; circlePath(ctx, r * 0.05, 0, r * 0.5); ctx.fill();
        ctx.strokeStyle = '#c83040'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r * 0.3, 0); ctx.lineTo(-r * 0.6, 0); ctx.stroke();
        ctx.fillStyle = '#1a2233'; ctx.fillRect(r * 0.32, -r * 0.25, 2, r * 0.5);
      } else if (hc.id === 'ARCANIST') {
        // Stab mit Kristall
        ctx.strokeStyle = flash ? '#ffffff' : '#7a5232'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.75); ctx.lineTo(r * 1.55, r * 0.5); ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#9fdcff';
        ctx.save(); ctx.translate(r * 1.7, r * 0.48); ctx.rotate(t * 2);
        ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3.6, 0); ctx.lineTo(0, 5); ctx.lineTo(-3.6, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-0.8, -3, 1.6, 2.4);
        ctx.restore();
        ctx.fillStyle = flash ? '#ffffff' : '#d8c4ff'; circlePath(ctx, r * 0.7, r * 0.58, 2.6); ctx.fill();
        // freie Hand mit Arkanfunken
        ctx.fillStyle = flash ? '#ffffff' : '#d8c4ff'; circlePath(ctx, r * 0.65, -r * 0.6, 2.6); ctx.fill();
        // Kapuze mit Spitze
        const hg = ctx.createRadialGradient(r * 0.1, -2, 1, 0, 0, r * 0.6);
        hg.addColorStop(0, sh(prim, 0.2)); hg.addColorStop(1, sh(prim, -0.6));
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.52, -Math.PI * 0.55, Math.PI * 0.55); ctx.lineTo(-r * 0.95, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#100820'; ctx.beginPath(); ctx.ellipse(r * 0.3, 0, r * 0.18, r * 0.28, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = acc.css; circlePath(ctx, r * 0.36, -r * 0.1, 1.1); ctx.fill(); circlePath(ctx, r * 0.36, r * 0.1, 1.1); ctx.fill();
      } else if (hc.id === 'BARBARIAN') {
        // Doppelaxt
        ctx.save(); ctx.translate(r * 0.55, r * 0.6); ctx.rotate(0.35);
        ctx.strokeStyle = flash ? '#ffffff' : '#4a3020'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-r * 0.2, 0); ctx.lineTo(r * 1.5, 0); ctx.stroke();
        const ag = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.6);
        ag.addColorStop(0, '#f2f5fb'); ag.addColorStop(1, '#6b707c');
        ctx.fillStyle = flash ? '#ffffff' : ag;
        for (const sgn of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(r * 1.15, 0); ctx.quadraticCurveTo(r * 1.0, sgn * r * 0.55, r * 1.25, sgn * r * 0.75);
          ctx.quadraticCurveTo(r * 1.55, sgn * r * 0.35, r * 1.45, 0); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        // Fell-Schultern
        for (const sgn of [-1, 1]) {
          ctx.fillStyle = flash ? '#ffffff' : (sk ? sh(hc.primaryColor, -0.3) : '#7a5232'); circlePath(ctx, -r * 0.05, sgn * r * 0.7, r * 0.42); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.15)'; circlePath(ctx, -r * 0.12, sgn * r * 0.62, r * 0.18); ctx.fill();
        }
        ctx.fillStyle = flash ? '#ffffff' : '#e0a37a'; circlePath(ctx, r * 0.6, -r * 0.55, r * 0.2); ctx.fill();
        // Kopf mit Haaren und Bart
        ctx.fillStyle = flash ? '#ffffff' : '#e3a67c'; circlePath(ctx, r * 0.08, 0, r * 0.46); ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#b5401e';
        ctx.beginPath(); ctx.arc(r * 0.02, 0, r * 0.47, Math.PI * 0.55, Math.PI * 1.45); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(r * 0.38, -r * 0.25); ctx.quadraticCurveTo(r * 0.75, 0, r * 0.38, r * 0.25); ctx.closePath(); ctx.fill();
        ctx.fillStyle = acc.css; ctx.fillRect(-r * 0.1, -r * 0.48, r * 0.16, r * 0.96);
      } else if (hc.id === 'RANGER') {
        // Köcher auf dem Rücken
        ctx.fillStyle = flash ? '#ffffff' : '#6b4424'; ctx.fillRect(-r * 0.95, -r * 0.2, r * 0.6, r * 0.42);
        ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 0.12 + i * r * 0.14); ctx.lineTo(-r * 1.25, -r * 0.18 + i * r * 0.14); ctx.stroke(); }
        // Bogen
        const cd = p.getEffectiveAttackCooldown();
        const since = p.attackTimer > 0 ? cd - p.attackTimer : 99;
        const pull = since < 0.12 ? r * 0.2 : r * 0.55;
        ctx.strokeStyle = flash ? '#ffffff' : '#7a4a22'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 1.05); ctx.quadraticCurveTo(r * 1.65, 0, r * 0.7, r * 1.05); ctx.stroke();
        ctx.strokeStyle = acc.css; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 1.05); ctx.quadraticCurveTo(r * 1.65, 0, r * 0.7, r * 1.05); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,240,225,0.85)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 1.05); ctx.lineTo(pull, 0); ctx.lineTo(r * 0.7, r * 1.05); ctx.stroke();
        ctx.fillStyle = '#f0d0a8'; circlePath(ctx, r * 1.15, 0, 2.4); ctx.fill(); circlePath(ctx, pull, 0, 2.4); ctx.fill();
        // Kapuze
        const hg = ctx.createRadialGradient(r * 0.1, -2, 1, 0, 0, r * 0.55);
        hg.addColorStop(0, sh(prim, 0.25)); hg.addColorStop(1, sh(prim, -0.55));
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.5, -Math.PI * 0.6, Math.PI * 0.6); ctx.lineTo(-r * 0.8, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#f0c7a0'; ctx.beginPath(); ctx.ellipse(r * 0.32, 0, r * 0.16, r * 0.25, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = acc.css; ctx.fillRect(-r * 0.3, -r * 0.5, r * 0.14, r * 0.14);
      } else if (hc.id === 'PALADIN') {
        // Kriegshammer
        const cd = p.getEffectiveAttackCooldown();
        const since = p.attackTimer > 0 ? cd - p.attackTimer : 99;
        let ha = 0.5;
        if (since < 0.18) { const k = since / 0.18; ha = -1.0 + 1.5 * (1 - (1 - k) * (1 - k)); }
        ctx.save(); ctx.translate(r * 0.45, r * 0.6); ctx.rotate(ha);
        ctx.strokeStyle = flash ? '#ffffff' : '#6b4a2a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-r * 0.1, 0); ctx.lineTo(r * 1.35, 0); ctx.stroke();
        const hg2 = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
        hg2.addColorStop(0, '#fff6c8'); hg2.addColorStop(1, '#b08a2a');
        ctx.fillStyle = flash ? '#ffffff' : hg2; ctx.fillRect(r * 1.25, -r * 0.42, r * 0.5, r * 0.84);
        ctx.strokeStyle = '#6a4a10'; ctx.lineWidth = 1; ctx.strokeRect(r * 1.25, -r * 0.42, r * 0.5, r * 0.84);
        ctx.restore();
        // Wappenrock mit Kreuz
        ctx.fillStyle = flash ? '#ffffff' : acc.css;
        ctx.fillRect(-r * 0.55, -r * 0.1, r * 0.9, r * 0.2); ctx.fillRect(-r * 0.2, -r * 0.45, r * 0.2, r * 0.9);
        for (const sgn of [-1, 1]) {
          const pg = ctx.createRadialGradient(-2, sgn * r * 0.7 - 2, 1, 0, sgn * r * 0.7, r * 0.4);
          const mc = metal('#fff7d6', '#a88a3a'); pg.addColorStop(0, mc[0]); pg.addColorStop(1, mc[1]);
          ctx.fillStyle = flash ? '#ffffff' : pg; circlePath(ctx, -r * 0.05, sgn * r * 0.68, r * 0.34); ctx.fill();
        }
        // Topfhelm
        const hg = ctx.createRadialGradient(r * 0.1, -3, 1, 0, 0, r * 0.55);
        { const mc = metal('#fffbe8', '#9c8648'); hg.addColorStop(0, mc[0]); hg.addColorStop(1, mc[1]); }
        ctx.fillStyle = flash ? '#ffffff' : hg; circlePath(ctx, r * 0.08, 0, r * 0.48); ctx.fill();
        ctx.fillStyle = '#2a2414'; ctx.fillRect(r * 0.36, -r * 0.28, 2, r * 0.56); ctx.fillRect(r * 0.2, -r * 0.03, r * 0.3, 1.6);
      } else {
        // Zwei Dolche
        for (const s of [-1, 1]) {
          ctx.save(); ctx.translate(r * 0.7, s * r * 0.55); ctx.rotate(s * 0.15);
          const dg = ctx.createLinearGradient(0, -1.5, 0, 1.5);
          dg.addColorStop(0, '#ffffff'); dg.addColorStop(1, '#8ccf8a');
          ctx.fillStyle = flash ? '#ffffff' : dg;
          ctx.beginPath(); ctx.moveTo(1, -1.8); ctx.lineTo(r * 0.95, 0); ctx.lineTo(1, 1.8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-3, -1.2, 4, 2.4);
          ctx.fillStyle = acc.css; ctx.fillRect(0, -3, 1.6, 6);
          ctx.restore();
        }
        // Kapuze mit Maske
        const hg = ctx.createRadialGradient(r * 0.1, -2, 1, 0, 0, r * 0.55);
        if (sk) { hg.addColorStop(0, sh(hc.primaryColor, -0.25)); hg.addColorStop(1, sh(hc.primaryColor, -0.75)); }
        else { hg.addColorStop(0, '#2b3d3a'); hg.addColorStop(1, '#0c1513'); }
        ctx.fillStyle = flash ? '#ffffff' : hg; circlePath(ctx, r * 0.05, 0, r * 0.5); ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : sh(prim, -0.1); ctx.fillRect(r * 0.18, -r * 0.32, r * 0.3, r * 0.64);
        ctx.fillStyle = acc.css; ctx.fillRect(r * 0.42, -r * 0.24, 1.6, r * 0.14); ctx.fillRect(r * 0.42, r * 0.1, 1.6, r * 0.14);
      }
      ctx.restore();
      }
      if (sk) this.skinFx(ctx, hc, sx, sy + bob, r, t);

      ctx.globalCompositeOperation = 'lighter';
      if (hc.id === 'ARCANIST' && CH.PX) {
        const dir = Math.cos(fa) < 0 ? -1 : 1, PS = CH.PX.PS;
        const hx = sx + dir * 5 * PS, hy = sy + r * 0.75 - 8 * PS;
        glow(ctx, acc, hx + Math.cos(fa) * 11 * PS, hy + Math.sin(fa) * 11 * PS, 14 + 3 * Math.sin(t * 6), 0.7);
      } else if (hc.id === 'ARCANIST') {
        const cx = sx + Math.cos(fa) * r * 1.7 - Math.sin(fa) * r * 0.48, cy = sy + bob + Math.sin(fa) * r * 1.7 + Math.cos(fa) * r * 0.48;
        glow(ctx, acc, cx, cy, 16 + 3 * Math.sin(t * 6), 0.7);
        const hx = sx + Math.cos(fa) * r * 0.65 + Math.sin(fa) * r * 0.6, hy = sy + bob + Math.sin(fa) * r * 0.65 - Math.cos(fa) * r * 0.6;
        glow(ctx, prim, hx, hy, 10, 0.6);
      } else if (hc.id === 'SHADOWBLADE' && p.hasStatus('FRENZY')) {
        glow(ctx, acc, sx, sy, r * 3, 0.3 + 0.1 * Math.sin(t * 12));
      } else if (p.hasStatus && p.hasStatus('RAGE')) {
        glow(ctx, rgb(255, 50, 30), sx, sy, r * 3.2, 0.35 + 0.12 * Math.sin(t * 14));
      } else if (p.hasStatus && p.hasStatus('CONSECRATE')) {
        glow(ctx, rgb(255, 225, 130), sx, sy, r * 3, 0.3);
      }
      if (p.shield > 0.5) {
        const sr = r + 6;
        glow(ctx, rgb(95, 200, 255), sx, sy, sr * 1.5, 0.08 + 0.06 * Math.min(1, p.shield / Math.max(1, p.maxShield)));
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      if (p.shield > 0.5) {
        ctx.strokeStyle = `rgba(120,210,255,${0.25 + 0.15 * Math.sin(t * 3)})`; ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const a = i * TAU / 6 + t * 0.4; ctx.lineTo(sx + Math.cos(a) * (r + 7), sy + Math.sin(a) * (r + 7)); }
        ctx.stroke();
      }
      if (p.isInvulnerable() && !p.isDashing()) {
        ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.sin(t * 30)})`; ctx.lineWidth = 1.5;
        circlePath(ctx, sx, sy + bob, r + 3); ctx.stroke();
      }
    }

    /** Eigene Effekte je Skin (Farbe aus dem Shop). */
    skinFx(ctx, hc, sx, sy, r, t) {
      const id = hc.skinFx || hc.skinId;
      const PX = !!CH.PX, headY = PX ? sy + r * 0.75 - 22 * CH.PX.PS : sy - r * 0.95;
      if (id === 'toxic') {
        // grüne Giftblasen steigen auf
        for (let i = 0; i < 5; i++) {
          const ph = (t * 0.9 + i / 5) % 1;
          ctx.fillStyle = `rgba(150,255,90,${0.85 * (1 - ph)})`;
          const sz = 2 + (i % 2) * 2;
          ctx.fillRect(Math.round(sx + Math.sin(i * 2.1 + t) * r * 0.9 - sz / 2), Math.round(sy + r * 0.4 - ph * r * 2.2), sz, sz);
        }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, rgb(130, 255, 80), sx, sy, r * 2.2, 0.1);
      } else if (id === 'holy') {
        // Heiligenschein und Lichtstrahlen
        ctx.strokeStyle = `rgba(255,240,160,${0.75 + 0.2 * Math.sin(t * 4)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, headY - 4, 8, 3, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(255, 235, 150), sx, headY - 4, 14, 0.35);
        glow(ctx, rgb(255, 240, 180), sx, sy, r * 2.4, 0.1);
      } else if (id === 'blood') {
        // rote Tropfen fallen
        for (let i = 0; i < 4; i++) {
          const ph = (t * 1.1 + i / 4) % 1;
          ctx.fillStyle = `rgba(220,30,50,${0.9 * (1 - ph * 0.6)})`;
          ctx.fillRect(Math.round(sx - r * 0.8 + i * r * 0.55), Math.round(sy - r * 0.6 + ph * r * 1.6), 2, 3);
        }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, rgb(255, 40, 60), sx, sy, r * 2.2, 0.12);
      } else if (id === 'nature') {
        // Blätter wirbeln herum
        for (let i = 0; i < 4; i++) {
          const a = t * 1.3 + i * TAU / 4, x = sx + Math.cos(a) * r * 1.4, y = sy - r * 0.3 + Math.sin(a) * r * 0.8;
          ctx.fillStyle = i % 2 ? '#7ec850' : '#c8a040';
          ctx.fillRect(Math.round(x), Math.round(y), 3, 2); ctx.fillRect(Math.round(x) + 1, Math.round(y) - 1, 1, 1);
        }
      } else if (id === 'storm') {
        // kleine Blitze knistern
        ctx.strokeStyle = 'rgba(190,240,255,0.9)'; ctx.lineWidth = 1.5;
        const k = Math.floor(t * 8);
        for (let i = 0; i < 2; i++) {
          if ((k + i) % 3 === 0) continue;
          const a = (k * 1.7 + i * 3.1), x = sx + Math.cos(a) * r * 1.1, y = sy - r * 0.4 + Math.sin(a) * r * 0.9;
          ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x - 2, y + 1); ctx.lineTo(x + 1, y + 6); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, rgb(140, 210, 255), sx, sy, r * 2.3, 0.12);
      } else if (id === 'void') {
        // dunkle Pixel kreisen, lila Kern
        for (let i = 0; i < 6; i++) {
          const a = -t * 1.8 + i * TAU / 6, x = sx + Math.cos(a) * r * 1.5, y = sy - r * 0.2 + Math.sin(a) * r * 0.7;
          ctx.fillStyle = i % 2 ? 'rgba(200,120,255,0.9)' : 'rgba(30,10,50,0.9)';
          ctx.fillRect(Math.round(x - 1.5), Math.round(y - 1.5), 3, 3);
        }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, rgb(170, 80, 255), sx, sy, r * 2.4, 0.14);
      }
      if (id === 'gold') {
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(255, 210, 90), sx, sy, r * 2.4, 0.14);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        for (let i = 0; i < 4; i++) {
          const ph = (t * 0.9 + i * 0.25) % 1;
          const a = i * 1.7 + Math.floor(t * 0.9 + i * 0.25) * 2.3;
          const x = sx + Math.cos(a) * r * 1.3, y = sy + Math.sin(a) * r * 1.1 - ph * 6;
          const k = Math.sin(ph * Math.PI);
          ctx.fillStyle = `rgba(255,240,160,${k})`;
          ctx.beginPath(); ctx.moveTo(x, y - 4 * k); ctx.lineTo(x + 1.2, y - 1.2); ctx.lineTo(x + 4 * k, y); ctx.lineTo(x + 1.2, y + 1.2);
          ctx.lineTo(x, y + 4 * k); ctx.lineTo(x - 1.2, y + 1.2); ctx.lineTo(x - 4 * k, y); ctx.lineTo(x - 1.2, y - 1.2); ctx.closePath(); ctx.fill();
        }
      } else if (id === 'shadow') {
        for (let i = 0; i < 6; i++) {
          const ph = (t * 0.7 + i / 6) % 1;
          const a = i * 1.05 + t * 0.3;
          ctx.fillStyle = `rgba(20,10,35,${0.4 * (1 - ph)})`;
          ctx.beginPath(); ctx.arc(sx + Math.cos(a) * r * (0.6 + ph), sy + Math.sin(a) * r * 0.5 - ph * r * 1.4, r * (0.25 + ph * 0.35), 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(170, 80, 255), sx, sy, r * 2.2, 0.12);
      } else if (id === 'flame') {
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(255, 110, 40), sx, sy, r * 2.6, 0.2);
        for (let i = 0; i < 5; i++) {
          const ph = (t * 1.6 + i / 5) % 1;
          const x = sx + Math.sin(i * 2.4 + t * 2) * r * 0.9, y = sy - r * 0.2 - ph * r * 1.6;
          glow(ctx, rgb(255, 150, 50), x, y, 5 * (1 - ph) + 2, 0.7 * (1 - ph));
        }
      } else if (id === 'frost') {
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(120, 210, 255), sx, sy, r * 2.4, 0.14);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) {
          const a = t * 1.6 + i * TAU / 3;
          const x = sx + Math.cos(a) * r * 1.55, y = sy + Math.sin(a) * r * 1.1;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          ctx.fillStyle = 'rgba(200,245,255,0.9)';
          ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(2.2, 0); ctx.lineTo(0, 4.5); ctx.lineTo(-2.2, 0); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(90,170,230,0.9)'; ctx.lineWidth = 0.8; ctx.stroke();
          ctx.restore();
        }
      }
      if (id === 'royal') {
        const cx = sx + (CH.PX ? 0 : 0), cy = CH.PX ? sy + r * 0.75 - 22 * CH.PX.PS : sy - r * 0.95;
        ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#7a5310'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx - 7, cy + 4); ctx.lineTo(cx - 7, cy - 2); ctx.lineTo(cx - 3.5, cy + 1); ctx.lineTo(cx, cy - 5);
        ctx.lineTo(cx + 3.5, cy + 1); ctx.lineTo(cx + 7, cy - 2); ctx.lineTo(cx + 7, cy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e0304a'; ctx.beginPath(); ctx.arc(cx, cy + 1.5, 1.5, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(255, 215, 100), sx, sy, r * 2.2, 0.1);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }

    /** Eis, Eisschild, Kälte-Stapel, Schild-Block (neue Effekte 2.0.0). */
    enemyStatusFx(ctx, e, sx, sy, t) {
      const r = e.radius;
      if (e.iceShield > 0) {
        const k = e.iceShield / Math.max(1, e.iceShieldMax || e.iceShield);
        ctx.save();
        ctx.fillStyle = `rgba(170,225,255,${0.12 + 0.1 * k})`;
        ctx.strokeStyle = `rgba(200,240,255,${0.5 + 0.3 * k})`; ctx.lineWidth = 2;
        circlePath(ctx, sx, sy - r * 0.3, r * 1.45); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(Math.round(sx - r * 0.7), Math.round(sy - r * 1.3), 4, 2);
        ctx.restore();
      }
      if (e.hasStatus('FREEZE')) {
        ctx.save();
        const w = r * 2.3, h = r * 2.6, x = Math.round(sx - w / 2), y = Math.round(sy + r * 0.7 - h);
        ctx.fillStyle = 'rgba(150,215,255,0.38)'; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(225,248,255,0.85)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(x + 4, y + 4, 4, 2); ctx.fillRect(x + 4, y + 6, 2, 6); ctx.fillRect(x + w - 8, y + h - 10, 2, 6);
        ctx.restore();
      } else if (e.chill > 0) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i < e.chill ? 'rgba(170,230,255,0.95)' : 'rgba(40,60,90,0.6)';
          ctx.fillRect(Math.round(sx - 13 + i * 7), Math.round(sy + r * 0.9 + 4), 5, 3);
        }
      }
      if (e.blockFlash > 0) {
        e.blockFlash -= 1 / 60;
        const a = e.facingAngle;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, rgb(255, 240, 190), sx + Math.cos(a) * r, sy - 6 + Math.sin(a) * r * 0.5, r * 1.2, 0.6);
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }

    /** Gift, Netz/Verlangsamung, Hundert Fäuste, Riesentrank am Spieler. */
    playerStatusFx(ctx, p, sx, sy, t) {
      // Geisterbegleiter (Welt der Toten)
      const gh = p.getUpgradeCount ? p.getUpgradeCount('GHOST_ALLY') : 0;
      for (let i = 0; i < gh; i++) {
        const a = (p.ghostAng || 0) + i * Math.PI * 2 / gh, gx = sx + Math.cos(a) * 34, gy = sy - 12 + Math.sin(a) * 22;
        ctx.save(); ctx.globalAlpha = 0.85;
        CH.PX.blit(ctx, CH.PX.enemySprite({ type: CH.EnemyType.WISP, animOffset: i, phased: false }, t).s, gx, gy + 8, 8, 19, false, false, 0.8);
        ctx.restore();
      }
      if (p.souls > 0) {
        for (let i = 0; i < Math.min(10, p.souls); i++) { ctx.fillStyle = 'rgba(140,255,200,0.9)'; ctx.fillRect(Math.round(sx - 14 + (i % 5) * 6), Math.round(sy - 34 - Math.floor(i / 5) * 5), 3, 3); }
      }
      if (p.hasStatus('POISON')) {
        for (let i = 0; i < 4; i++) {
          const ph = (t * 1.2 + i * 0.25) % 1;
          ctx.fillStyle = `rgba(140,235,90,${0.85 * (1 - ph)})`;
          ctx.fillRect(Math.round(sx - 10 + i * 6 + Math.sin(t * 3 + i) * 2), Math.round(sy - 10 - ph * 26), 3, 3);
        }
      }
      if (p.hasStatus('SLOW')) {
        ctx.strokeStyle = 'rgba(235,235,245,0.75)'; ctx.lineWidth = 1;
        const fy = sy + p.radius * 0.75;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx - 14 + i * 4, fy - 2); ctx.lineTo(sx + 6 + i * 4, fy + 2 - i * 3); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(sx - 10, fy + 2); ctx.lineTo(sx + 2, fy - 10); ctx.lineTo(sx + 12, fy + 1); ctx.stroke();
      }
      if (p.hasStatus('FISTS')) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, p.heroClass.accentColor, sx, sy - 8, 34 + 4 * Math.sin(t * 20), 0.28);
        ctx.restore(); ctx.globalAlpha = 1;
      }
      if (p.hasStatus('GIANT')) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, p.heroClass.accentColor, sx, sy - 14, 46, 0.18 + 0.06 * Math.sin(t * 6));
        ctx.restore(); ctx.globalAlpha = 1;
      }
    }

    /** Skelett-Diener des Totenbeschwörers. */
    minion(ctx, m, sx, sy, t, player) {
      shadow(ctx, sx, sy + 9, 9 * (m.scale || 1), 0.8);
      CH.PX.drawMinion(ctx, m, sx, sy, t, CH.PX.col(player.heroClass.accentColor.r, player.heroClass.accentColor.g, player.heroClass.accentColor.b));
      if (m.flash > 0 && m.rise <= 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,80,80,0.35)'; ctx.beginPath(); ctx.arc(sx, sy - 8 * (m.scale || 1), 12 * (m.scale || 1), 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      if ((m.lvl || 1) > 1 && m.rise <= 0 && Math.hypot(m.x - player.x, m.y - player.y) > 34) {
        const ly = sy - 40 * (m.scale || 1) - 4;
        ctx.font = 'bold 11px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10,10,16,0.8)'; ctx.fillText('Lv' + m.lvl, sx + 1, ly + 1);
        ctx.fillStyle = ['#ffffff', '#ffffff', '#e8a868', '#7ee08a', '#7aa8ff', '#ff6a7a', '#c890ff'][Math.min(6, m.lvl - 1)] || '#ffd25a';
        if (m.lvl >= 8) ctx.fillStyle = '#ffd25a';
        ctx.fillText('Lv' + m.lvl, sx, ly); ctx.textAlign = 'left';
      }
      if (m.hp < m.maxHp && m.rise <= 0) {
        const w = 22 * Math.min(1.6, m.scale || 1), y = sy - 34 * (m.scale || 1);
        ctx.fillStyle = 'rgba(10,10,16,0.8)'; ctx.fillRect(Math.round(sx - w / 2) - 1, Math.round(y) - 1, w + 2, 5);
        ctx.fillStyle = '#7ee08a'; ctx.fillRect(Math.round(sx - w / 2), Math.round(y), Math.round(w * Math.max(0, m.hp / m.maxHp)), 3);
      }
    }

    /** Bleibende Zonen: Säurepfütze, Schneesturm, Sporenwolke. */
    lingerZone(ctx, z, sx, sy, t) {
      const fadeIn = Math.min(1, (z.maxLife - z.life) * 4), fadeOut = Math.min(1, z.life * 2);
      const a = fadeIn * fadeOut, R = z.radius, c = z.color;
      ctx.save(); ctx.globalAlpha = a;
      if (z.kind === 'acid') {
        ctx.fillStyle = sh(c, -0.55, 0.22); circlePath(ctx, sx, sy, R); ctx.fill();
        ctx.fillStyle = sh(c, -0.3, 0.14); circlePath(ctx, sx, sy, R * 0.72); ctx.fill();
        ctx.strokeStyle = sh(c, 0, 0.5); ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 12;
        circlePath(ctx, sx, sy, R); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        for (let i = 0; i < 7; i++) {
          const ph = (t * 1.4 + i * 0.37) % 1, ang = i * 2.4 + z.x;
          const bx = sx + Math.cos(ang) * R * 0.6 * ((i * 0.53) % 1), by = sy + Math.sin(ang) * R * 0.45 * ((i * 0.71) % 1);
          ctx.fillStyle = `rgba(220,255,140,${0.8 * (1 - ph)})`;
          const sz = 2 + Math.round(ph * 4);
          ctx.fillRect(Math.round(bx - sz / 2), Math.round(by - sz / 2 - ph * 6), sz, sz);
        }
      } else if (z.kind === 'fire' || z.kind === 'lava' || z.kind === 'firetrail') {
        // brennender Boden: dunkle Glut mit flackernden Pixel-Flammen
        const lava = z.kind === 'lava';
        ctx.fillStyle = lava ? 'rgba(200,60,20,0.38)' : z.kind === 'firetrail' ? 'rgba(255,140,40,0.16)' : 'rgba(220,80,20,0.24)';
        circlePath(ctx, sx, sy, R); ctx.fill();
        if (lava) { ctx.fillStyle = 'rgba(255,170,60,0.3)'; circlePath(ctx, sx, sy, R * 0.6); ctx.fill(); }
        const n = Math.max(3, Math.round(R / 7));
        for (let i = 0; i < n; i++) {
          const ang = i * 2.39996 + z.x * 0.1, rr = R * 0.75 * ((i * 0.618 + 0.2) % 1);
          const fx = sx + Math.cos(ang) * rr, fy = sy + Math.sin(ang) * rr * 0.7;
          const h = 4 + ((Math.floor(t * 10) + i) % 3) * 3;
          ctx.fillStyle = 'rgba(255,120,40,0.85)'; ctx.fillRect(Math.round(fx - 2), Math.round(fy - h), 4, h);
          ctx.fillStyle = 'rgba(255,220,110,0.9)'; ctx.fillRect(Math.round(fx - 1), Math.round(fy - h + 2), 2, Math.max(2, h - 3));
        }
        if (z.hurtsPlayer) { ctx.strokeStyle = 'rgba(255,140,60,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); circlePath(ctx, sx, sy, R); ctx.stroke(); ctx.setLineDash([]); }
      } else if (z.kind === 'blizzard') {
        ctx.fillStyle = 'rgba(170,220,255,0.14)'; circlePath(ctx, sx, sy, R); ctx.fill();
        ctx.strokeStyle = 'rgba(210,240,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.lineDashOffset = t * 40;
        circlePath(ctx, sx, sy, R); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = 'rgba(245,252,255,0.9)';
        for (let i = 0; i < 26; i++) {
          const ang = i * 2.39996 + t * (1.2 + (i % 3) * 0.4), rr = R * ((i * 0.618) % 1);
          ctx.fillRect(Math.round(sx + Math.cos(ang) * rr), Math.round(sy + Math.sin(ang) * rr * 0.8), i % 4 ? 2 : 3, i % 4 ? 2 : 3);
        }
      } else {
        // Sporen: grünliche Wolke aus Pixelklumpen
        for (let i = 0; i < 16; i++) {
          const ang = i * 2.39996 + t * 0.5, rr = R * 0.8 * ((i * 0.618) % 1);
          const bx = sx + Math.cos(ang) * rr, by = sy + Math.sin(ang) * rr * 0.75 - ((t * 10 + i * 7) % 14);
          const sz = 8 + (i % 4) * 4;
          ctx.fillStyle = `rgba(${140 + (i % 3) * 20},${200 + (i % 2) * 30},80,0.22)`;
          ctx.fillRect(Math.round(bx - sz / 2), Math.round(by - sz / 2), sz, sz);
        }
        ctx.strokeStyle = 'rgba(160,230,90,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
        circlePath(ctx, sx, sy, R); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore(); ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------ Gefahren & Telegraphen
    hazard(ctx, hz, sx, sy, t) {
      const p = hz.progress(), R = hz.radius, c = hz.color;
      if (hz.kind === 'flask') {
        // Trank fliegt im Bogen vom Werfer zum Ziel; am Boden nur ein dezenter Zielring
        ctx.save();
        ctx.strokeStyle = sh(c, 0.2, 0.25 + 0.4 * p); ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        circlePath(ctx, sx, sy, R * (0.5 + 0.5 * p)); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        const fx = hz.fromX + (hz.x - hz.fromX) * p, fy = hz.fromY + (hz.y - hz.fromY) * p - Math.sin(p * Math.PI) * 70;
        const ox = sx - hz.x, oy = sy - hz.y;
        ctx.save(); ctx.translate(fx + ox, fy + oy); ctx.rotate(p * 9);
        CH.PX.blit(ctx, CH.PX.flaskSprite(hz.flaskType), 0, 0, 3, 4, false, false, R > 70 ? 1.5 : 1);
        ctx.restore();
        return;
      }
      ctx.save(); ctx.translate(sx, sy);
      const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      fg.addColorStop(0, sh(c, 0, 0.05 + 0.15 * p)); fg.addColorStop(1, sh(c, 0, 0.18 + 0.2 * p));
      ctx.fillStyle = fg; circlePath(ctx, 0, 0, R); ctx.fill();
      ctx.fillStyle = sh(c, 0.1, 0.32); circlePath(ctx, 0, 0, R * p); ctx.fill();
      const late = p > 0.75 ? 0.5 + 0.5 * Math.sin(t * 50) : 0;
      ctx.strokeStyle = late > 0 ? `rgba(255,255,255,${0.6 + 0.4 * late})` : sh(c, 0.2, 0.9); ctx.lineWidth = 2.4;
      circlePath(ctx, 0, 0, R); ctx.stroke();
      ctx.rotate(t * 2.4 * (hz.hurtsPlayer ? 1 : -1));
      ctx.strokeStyle = sh(c, 0.3, 0.55); ctx.lineWidth = 1.5; ctx.setLineDash([7, 9]);
      circlePath(ctx, 0, 0, R * 0.78); ctx.stroke(); ctx.setLineDash([]);
      if (hz.hurtsPlayer) {
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.25, Math.sin(a) * R * 0.25); ctx.lineTo(Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62); ctx.stroke();
        }
      }
      ctx.restore();
      if (hz.kind === 'arrows') {
        const fall = (1 - p) * 140;
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const [ox, oy] of [[-10, -4], [8, 2], [0, 10]]) {
          const ax = sx + ox, ay = sy + oy - fall;
          ctx.beginPath(); ctx.moveTo(ax, ay - 16); ctx.lineTo(ax, ay); ctx.stroke();
          ctx.fillStyle = '#dfffaa'; ctx.beginPath(); ctx.moveTo(ax, ay + 4); ctx.lineTo(ax - 3, ay - 1); ctx.lineTo(ax + 3, ay - 1); ctx.closePath(); ctx.fill();
        }
      }
      if (hz.kind === 'roots') {
        // Wurzeln brechen aus dem Boden
        const n = 6;
        for (let k = 0; k < n; k++) {
          const a = k * TAU / n + hz.x, rr = R * 0.55, hgt = 4 + 14 * p * p;
          const bx = sx + Math.cos(a) * rr, by = sy + Math.sin(a) * rr * 0.6;
          ctx.fillStyle = 'rgba(90,64,40,0.95)'; ctx.fillRect(Math.round(bx - 2), Math.round(by - hgt), 4, Math.round(hgt));
          ctx.fillStyle = 'rgba(140,104,66,0.95)'; ctx.fillRect(Math.round(bx - 2), Math.round(by - hgt), 2, Math.round(hgt));
        }
      }
      if (hz.kind === 'thrown' && CH.ART) {
        // Poltergeist: Möbelstück fliegt im Bogen heran
        const fx = hz.fromX + (hz.x - hz.fromX) * p, fy = hz.fromY + (hz.y - hz.fromY) * p - Math.sin(p * Math.PI) * 80;
        const kinds = ['chair', 'barrel', 'crate'];
        const spr = CH.ART.maps.dec(kinds[hz.thing || 0], 0);
        if (spr) { ctx.save(); ctx.translate(fx + sx - hz.x, fy + sy - hz.y); ctx.rotate(p * 7); CH.PX.blit(ctx, spr, 0, 0, (spr.w - 2) / 2, (spr.h - 2) / 2, false, false, 0.9); ctx.restore(); }
      }
      if (hz.kind === 'scream') {
        ctx.strokeStyle = `rgba(210,230,255,${0.3 + 0.5 * p})`; ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) { const rr = R * ((p + k / 3) % 1); circlePath(ctx, sx, sy, rr); ctx.stroke(); }
      }
      if (hz.kind === 'slash' && hz.angle !== undefined) {
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(hz.angle);
        ctx.strokeStyle = `rgba(200,220,255,${0.4 + 0.5 * p})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(-R * 0.6, 0, R * 1.1, -0.9, 0.9); ctx.stroke();
        ctx.restore();
      }
      if (hz.kind === 'quake') {
        ctx.fillStyle = 'rgba(70,50,30,0.5)';
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + 0.3, l = R * (0.3 + 0.6 * p);
          for (let k = 0; k < l; k += 6) ctx.fillRect(Math.round(sx + Math.cos(a + Math.sin(k) * 0.1) * k), Math.round(sy + Math.sin(a + Math.sin(k) * 0.1) * k), 3, 3);
        }
      }
      if (hz.kind === 'meteor') {
        const h = (1 - p) * 300;
        const mx = sx + (1 - p) * 70, my = sy - h;
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,140,60,0.45)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 26, my - 60); ctx.stroke();
        glow(ctx, rgb(255, 150, 60), mx, my, 26, 0.8);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffe2a0'; circlePath(ctx, mx, my, 6.5); ctx.fill();
        ctx.fillStyle = '#7a3a1a'; circlePath(ctx, mx + 1.5, my + 1.5, 3); ctx.fill();
      }
    }

    telegraph(ctx, e, camX, camY, t, player) {
      if (e.telegraphing) {
        const x1 = e.telegraphX1 - camX, y1 = e.telegraphY1 - camY, x2 = e.telegraphX2 - camX, y2 = e.telegraphY2 - camY;
        const ang = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
        ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang);
        if (e.telegraphWidth > 0) {
          const hw = e.telegraphWidth / 2, k = e.windup || 0;
          const lg = ctx.createLinearGradient(0, 0, len, 0);
          lg.addColorStop(0, `rgba(255,60,40,${0.32 + 0.25 * k})`); lg.addColorStop(1, 'rgba(255,60,40,0.05)');
          ctx.fillStyle = lg; ctx.fillRect(0, -hw, len, hw * 2);
          ctx.strokeStyle = `rgba(255,90,60,${0.6 + 0.3 * k})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(0, -hw); ctx.lineTo(len, -hw); ctx.moveTo(0, hw); ctx.lineTo(len, hw); ctx.stroke();
          ctx.strokeStyle = `rgba(255,170,120,${0.5 + 0.4 * k})`; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          const off = (t * 220) % 34;
          for (let d = off; d < len - 8; d += 34) {
            ctx.beginPath(); ctx.moveTo(d, -hw * 0.6); ctx.lineTo(d + 9, 0); ctx.lineTo(d, hw * 0.6); ctx.stroke();
          }
        } else {
          const k = e.aimProgress || 0;
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255,50,40,${0.18 + 0.2 * k})`; ctx.lineWidth = 6 + 4 * k;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(255,90,80,${0.6 + 0.35 * k})`; ctx.lineWidth = 1.4 + k;
          ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 60;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
          ctx.setLineDash([]); ctx.lineDashOffset = 0;
          ctx.fillStyle = `rgba(255,110,90,${0.6 + 0.4 * k})`;
          ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(len - 9, -5); ctx.lineTo(len - 9, 5); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (e.marking) {
        const mx = e.blinkX - camX, my = e.blinkY - camY, k = e.markProgress || 0;
        const c = e.type.color;
        ctx.strokeStyle = sh(c, 0.2, 0.5 + 0.5 * k); ctx.lineWidth = 2;
        circlePath(ctx, mx, my, e.radius * (2.6 - 1.4 * k)); ctx.stroke();
        ctx.lineWidth = 2.4;
        const s = 7 + 3 * (1 - k);
        ctx.beginPath(); ctx.moveTo(mx - s, my - s); ctx.lineTo(mx + s, my + s); ctx.moveTo(mx + s, my - s); ctx.lineTo(mx - s, my + s); ctx.stroke();
        ctx.setLineDash([4, 6]); ctx.lineWidth = 1.2; ctx.strokeStyle = sh(c, 0.2, 0.35 + 0.3 * k);
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(player.x - camX, player.y - camY); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, c, mx, my, 26 + 10 * k, 0.25 + 0.3 * k);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      if (e.ringCharge > 0) {
        const k = e.ringCharge, sx = e.x - camX, sy = e.y - camY;
        ctx.strokeStyle = `rgba(255,205,100,${0.3 + 0.6 * k})`; ctx.lineWidth = 2 + 3 * k;
        circlePath(ctx, sx, sy, e.radius * (3.2 - 1.6 * k)); ctx.stroke();
        ctx.setLineDash([3, 7]); ctx.lineWidth = 1.5;
        circlePath(ctx, sx, sy, e.radius * (4.2 - 1.4 * k)); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // ------------------------------------------------------------ Effekte
    effects(ctx, ps, camX, camY, t) {
      for (const ai of ps.afterimages) {
        const a = Math.max(0, ai.life / ai.maxLife);
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = ai.color.css;
        circlePath(ctx, ai.x - camX, ai.y - camY, ai.radius); ctx.fill();
        ctx.globalAlpha = a * 0.35;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      for (const sw of ps.shockwaves) {
        const prog = 1 - sw.life / sw.maxLife;
        const r = sw.maxRadius * (0.2 + 0.8 * (1 - (1 - prog) * (1 - prog)));
        const x = sw.x - camX, y = sw.y - camY;
        ctx.globalAlpha = (1 - prog) * 0.9;
        ctx.strokeStyle = sw.color.css; ctx.lineWidth = 5 * (1 - prog) + 1;
        circlePath(ctx, x, y, r); ctx.stroke();
        ctx.globalAlpha = (1 - prog) * 0.5;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
        circlePath(ctx, x, y, r * 0.96); ctx.stroke();
        ctx.globalAlpha = (1 - prog) * 0.12;
        ctx.fillStyle = sw.color.css; circlePath(ctx, x, y, r); ctx.fill();
      }
      for (const sl of ps.slashes) {
        const a = Math.max(0, sl.life / sl.maxLife), r = sl.radius;
        const x = sl.x - camX, y = sl.y - camY;
        const half = sl.arcDeg * Math.PI / 360;
        const prog = 1 - a;
        const a0 = sl.angleRad - half, a1 = sl.angleRad - half + 2 * half * Math.min(1, prog * 2.5 + 0.35);
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = sl.color.css;
        ctx.beginPath(); ctx.arc(x, y, r + 8, a0, a1); ctx.arc(x, y, r - 10, a1, a0, true); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(x, y, r + 2, a0, a1); ctx.stroke();
        ctx.globalAlpha = a * 0.5; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, r - 6, a0 + 0.1, a1 - 0.05); ctx.stroke();
      }
      for (const lb of ps.bolts) {
        const a = Math.max(0, lb.life / lb.maxLife);
        for (const [col, w, al] of [[lb.color.css, 7, 0.3], [lb.color.css, 3.2, 0.9], ['#ffffff', 1.3, 1]]) {
          ctx.globalAlpha = a * al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round';
          ctx.beginPath();
          lb.points.forEach((p0, i) => (i ? ctx.lineTo(p0.x - camX, p0.y - camY) : ctx.moveTo(p0.x - camX, p0.y - camY)));
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    projectile(ctx, p, camX, camY, t) {
      const sx = p.x - camX, sy = p.y - camY, c = p.color, R = p.radius;
      const ang = Math.atan2(p.vy, p.vx);
      const tr = p.trail;
      ctx.globalCompositeOperation = 'lighter';
      if (tr.length >= 4) {
        ctx.lineCap = 'round';
        const n = tr.length / 2;
        for (let i = 0; i < n - 1; i++) {
          const k = (i + 1) / n;
          ctx.globalAlpha = k * (p.fromPlayer ? 0.55 : 0.4);
          ctx.strokeStyle = c.css; ctx.lineWidth = R * 1.5 * k;
          ctx.beginPath(); ctx.moveTo(tr[i * 2] - camX, tr[i * 2 + 1] - camY);
          const nx = i + 1 < n ? tr[(i + 1) * 2] - camX : sx, ny = i + 1 < n ? tr[(i + 1) * 2 + 1] - camY : sy;
          ctx.lineTo(nx, ny); ctx.stroke();
        }
        ctx.globalAlpha = 0.6; ctx.strokeStyle = c.css; ctx.lineWidth = R * 1.5;
        ctx.beginPath(); ctx.moveTo(tr[tr.length - 2] - camX, tr[tr.length - 1] - camY); ctx.lineTo(sx, sy); ctx.stroke();
      }
      glow(ctx, c, sx, sy, R * (p.crit ? 4.4 : 3.4), p.fromPlayer ? 0.65 : 0.75);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (CH.PX) { CH.PX.drawProjectile(ctx, p, sx, sy, t); return; }
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
      switch (p.kind) {
        case 'dagger': {
          ctx.fillStyle = '#e9fff0';
          ctx.beginPath(); ctx.moveTo(R * 2.2, 0); ctx.lineTo(-R * 0.4, -R * 0.55); ctx.lineTo(-R * 0.4, R * 0.55); ctx.closePath(); ctx.fill();
          ctx.fillStyle = c.css; ctx.fillRect(-R * 1.3, -R * 0.35, R * 0.9, R * 0.7);
          ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-R * 0.55, -R * 0.75, R * 0.3, R * 1.5);
          break;
        }
        case 'arrow': {
          ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 1.8; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(-R * 2.6, 0); ctx.lineTo(R * 1.2, 0); ctx.stroke();
          ctx.fillStyle = '#e8ecf4';
          ctx.beginPath(); ctx.moveTo(R * 2.1, 0); ctx.lineTo(R * 0.9, -R * 0.65); ctx.lineTo(R * 0.9, R * 0.65); ctx.closePath(); ctx.fill();
          ctx.fillStyle = p.fromPlayer ? c.css : '#ff6a5a';
          ctx.beginPath(); ctx.moveTo(-R * 2.6, 0); ctx.lineTo(-R * 3.2, -R * 0.7); ctx.lineTo(-R * 2.0, 0); ctx.lineTo(-R * 3.2, R * 0.7); ctx.closePath(); ctx.fill();
          break;
        }
        case 'axe': {
          ctx.rotate(t * 22);
          ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-R * 1.1, 0); ctx.lineTo(R * 1.1, 0); ctx.stroke();
          const ag = ctx.createLinearGradient(0, -R, 0, R);
          ag.addColorStop(0, '#ffffff'); ag.addColorStop(1, '#7d8494');
          ctx.fillStyle = ag;
          for (const sgn of [-1, 1]) {
            ctx.beginPath(); ctx.moveTo(sgn * R * 0.6, 0); ctx.quadraticCurveTo(sgn * R * 0.5, -R * 0.9, sgn * R * 1.2, -R * 1.0);
            ctx.quadraticCurveTo(sgn * R * 1.5, 0, sgn * R * 1.2, R * 1.0); ctx.quadraticCurveTo(sgn * R * 0.5, R * 0.9, sgn * R * 0.6, 0); ctx.fill();
          }
          break;
        }
        case 'hammer': {
          ctx.rotate(t * 16);
          ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-R * 1.2, 0); ctx.lineTo(R * 0.6, 0); ctx.stroke();
          const hg = ctx.createLinearGradient(0, -R, 0, R);
          hg.addColorStop(0, '#fffbe0'); hg.addColorStop(1, '#c9a23a');
          ctx.fillStyle = hg; ctx.fillRect(R * 0.4, -R * 0.75, R * 0.8, R * 1.5);
          ctx.strokeStyle = '#7a5a14'; ctx.lineWidth = 1; ctx.strokeRect(R * 0.4, -R * 0.75, R * 0.8, R * 1.5);
          break;
        }
        case 'skull': {
          ctx.rotate(-ang);
          const g2 = ctx.createRadialGradient(-1, -1, 0.5, 0, 0, R * 1.3);
          g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.5, '#d49aff'); g2.addColorStop(1, '#6a20b0');
          ctx.fillStyle = g2; circlePath(ctx, 0, 0, R * 1.15); ctx.fill();
          ctx.fillStyle = '#2a0a40';
          circlePath(ctx, -R * 0.4, -R * 0.1, R * 0.28); ctx.fill(); circlePath(ctx, R * 0.4, -R * 0.1, R * 0.28); ctx.fill();
          ctx.fillRect(-R * 0.3, R * 0.4, R * 0.6, R * 0.15);
          break;
        }
        case 'arcane': {
          ctx.fillStyle = c.css; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.5, R * 0.85, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(R * 0.2, 0, R * 0.8, R * 0.45, 0, 0, TAU); ctx.fill();
          ctx.rotate(t * 12);
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          circlePath(ctx, R * 1.5, 0, 1.4); ctx.fill(); circlePath(ctx, -R * 1.5, 0, 1.4); ctx.fill();
          break;
        }
        default: {
          if (p.fromPlayer) {
            ctx.fillStyle = c.css; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.4, R * 0.75, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.6, R * 0.4, 0, 0, TAU); ctx.fill();
          } else {
            // Feindliche Kugeln: dunkler Rand + heller Kern = gut lesbar
            ctx.fillStyle = 'rgba(20,0,8,0.85)'; circlePath(ctx, 0, 0, R * 1.2); ctx.fill();
            ctx.fillStyle = c.css; circlePath(ctx, 0, 0, R * 0.95); ctx.fill();
            ctx.fillStyle = '#ffffff'; circlePath(ctx, 0, 0, R * 0.45); ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    particles(ctx, ps, camX, camY) {
      for (const p of ps.particles) {
        const prog = 1 - CH.clamp(p.life / p.maxLife, 0, 1);
        const alpha = 1 - prog;
        const s = p.size * (1 - prog * 0.5);
        const sx = p.x - camX, sy = p.y - camY;
        if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) continue;
        if (p.square) {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color.css;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.rot + prog * 6);
          ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-s / 2, -s / 2, s, 1);
          ctx.restore();
          continue;
        }
        // Pixel-Partikel: kleine Quadrate auf dem 2er-Raster
        const q = Math.max(2, Math.round(s * 0.5) * 2);
        const px = Math.round(sx / 2) * 2, py = Math.round(sy / 2) * 2;
        if (p.glow) {
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, p.color, sx, sy, s * 2.2, alpha * 0.55);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color.css; ctx.fillRect(px - q / 2, py - q / 2, q, q);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 1, 2, 2);
          ctx.globalCompositeOperation = 'source-over';
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color.css; ctx.fillRect(px - q / 2, py - q / 2, q, q);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    ambient(ctx, camX, camY, t, theme) {
      const dt = this.dt;
      ctx.globalCompositeOperation = 'lighter';
      let k = 0;
      for (const em of this.embers) {
        em.life -= dt;
        if (em.life <= 0) continue;
        em.x += em.vx * dt; em.y += em.vy * dt; em.vx += Math.sin(t * 3 + em.y * 0.05) * 20 * dt;
        this.embers[k++] = em;
        const a = Math.min(1, em.life / em.max * 1.5);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffb050';
        ctx.fillRect(em.x - camX - 0.8, em.y - camY - 0.8, 1.6, 1.6);
      }
      this.embers.length = Math.min(k, 160);
      const dc = theme.dust;
      ctx.fillStyle = `rgb(${dc[0]},${dc[1]},${dc[2]})`;
      for (const m of this.motes) {
        m.x += m.vx * dt; m.y += m.vy * dt;
        const px = ((m.x - camX * m.z * 0.35) % W + W) % W;
        const py = ((m.y - camY * m.z * 0.35) % H + H) % H;
        ctx.globalAlpha = (0.05 + 0.08 * m.z) * (0.6 + 0.4 * Math.sin(t * 1.5 + m.ph));
        const s = 1 + m.z * 1.4;
        ctx.fillRect(px, py, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    crosshair(ctx, mx, my, accent, t) {
      ctx.save(); ctx.translate(mx, my);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3.2;
      circlePath(ctx, 0, 0, 9); ctx.stroke();
      ctx.strokeStyle = accent.withAlpha(0.95).css; ctx.lineWidth = 1.6;
      ctx.rotate(t * 1.2);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        ctx.beginPath(); ctx.arc(0, 0, 9, a + 0.25, a + Math.PI / 2 - 0.25); ctx.stroke();
      }
      ctx.rotate(-t * 1.2);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-15, 0); ctx.lineTo(-11, 0); ctx.moveTo(11, 0); ctx.lineTo(15, 0);
      ctx.moveTo(0, -15); ctx.lineTo(0, -11); ctx.moveTo(0, 11); ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.fillStyle = '#ffffff'; circlePath(ctx, 0, 0, 1.6); ctx.fill();
      ctx.restore();
    }
  }
  CH.WorldRenderer = WorldRenderer;

  /** Zeichnet einen Gegner als Vorschau (Lexikon). */
  const previewEnemies = {};
  CH.drawEnemyPreview = function (ctx, typeId, x, y, scale, t) {
    if (!previewRenderer) previewRenderer = new WorldRenderer();
    let e = previewEnemies[typeId];
    if (!e) { e = previewEnemies[typeId] = new CH.Enemy(0, 0, CH.EnemyType[typeId], 0, 1, 1); e.facingAngle = Math.PI / 2 - 0.3; }
    e.animTime = t; e.hop = Math.abs(Math.sin(t * Math.PI * 1.6));
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    previewRenderer.enemy(ctx, e, 0, 0, t, null);
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };

  /** Zeichnet einen Kämpfer als Vorschau (Menü, Shop). */
  let previewRenderer = null;
  CH.drawHeroPreview = function (ctx, hc, x, y, scale, t, angle) {
    if (!previewRenderer) previewRenderer = new WorldRenderer();
    const p = new CH.Player(0, 0, hc);
    p.facingAngle = angle === undefined ? 0.5 : angle;
    p.shield = 0;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;
    previewRenderer.player(ctx, p, 0, 0, t);
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  const PANEL_BG = rgb(12, 14, 24, 210), PANEL_BORDER = rgb(75, 92, 130, 180);
  const I = () => CH.I18n;

  function panel(ctx, x, y, w, h, r, border) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.roundRect(x + 1, y + 3, w, h, r); ctx.fill();
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(22,26,44,0.92)'); gr.addColorStop(1, 'rgba(9,11,20,0.92)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = border || 'rgba(90,110,155,0.65)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + r, y + 2); ctx.lineTo(x + w - r, y + 2); ctx.stroke();
  }

  class HudRenderer {
    constructor() { this.trails = {}; }

    render(g, session, showFullMap, muted) {
      const p = session.player;
      this.time = (this.time || 0) + 1 / 60;
      this.topLeft(g, p);
      this.topCenter(g, session);
      this.minimap(g, session);
      this.skillDock(g, p, muted);
      this.relics(g, p);
      this.interactPrompt(g, session);
      this.toast(g, session);
      if (showFullMap) this.fullMap(g, session);
      g._appliedFont = null;
    }

    /** Balken mit Verlauf, Glanzkante und nachlaufender Schadensspur. */
    bar(g, x, y, w, h, ratio, bg, fg, text, key) {
      const ctx = g.ctx;
      const c = CH.clamp(ratio, 0, 1);
      let trail = c;
      if (key) {
        const prev = this.trails[key];
        trail = prev === undefined || prev < c ? c : prev + (c - prev) * 0.06;
        this.trails[key] = trail;
      }
      const rr = Math.min(6, h / 2);
      ctx.fillStyle = bg.css; ctx.beginPath(); ctx.roundRect(x, y, w, h, rr); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, rr); ctx.clip();
      if (trail > c + 0.002) { ctx.fillStyle = 'rgba(255,240,200,0.75)'; ctx.fillRect(x + w * c, y, w * (trail - c), h); }
      if (c > 0) {
        const gr = ctx.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, sh(fg, 0.35)); gr.addColorStop(0.5, fg.css); gr.addColorStop(1, sh(fg, -0.35));
        ctx.fillStyle = gr; ctx.fillRect(x, y, w * c, h);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y + 1, w * c, Math.max(1, h * 0.22));
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, rr); ctx.stroke();
      if (h >= 10 && text != null) {
        g.setFont(h >= 16 ? 11 : 10, true);
        g.applyFont();
        ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineJoin = 'round';
        ctx.strokeText(text, x + 8, y + h - (h >= 16 ? 4 : 2));
        ctx.fillStyle = '#ffffff'; ctx.fillText(text, x + 8, y + h - (h >= 16 ? 4 : 2));
      }
    }

    topLeft(g, p) {
      const ctx = g.ctx;
      panel(ctx, 16, 16, 286, 128, 12);
      // Klassen-Emblem
      const ac = p.heroClass.accentColor, pc = p.heroClass.primaryColor;
      const eg = ctx.createRadialGradient(36, 32, 1, 38, 34, 13);
      eg.addColorStop(0, sh(pc, 0.4)); eg.addColorStop(1, sh(pc, -0.5));
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(38, 33, 11, 0, TAU); ctx.fill();
      ctx.strokeStyle = ac.css; ctx.lineWidth = 1.6; ctx.stroke();
      g.setFont(15, true); g.setColor(ac); g.drawString(p.heroClass.displayName(), 56, 39);
      const lv = I().t('hud.level') + ' ' + p.level;
      g.setFont(14, true); g.setColor(rgb(255, 218, 92)); g.drawString(lv, 290 - g.stringWidth(lv), 39);
      const lowHp = p.hp / Math.max(1, p.maxHp) < 0.35;
      const hpCol = lowHp ? rgb(255, 70 + Math.round(40 * Math.sin(this.time * 8)), 80) : rgb(228, 62, 78);
      this.bar(g, 28, 50, 260, 18, p.hp / Math.max(1, p.maxHp), rgb(55, 22, 28), hpCol,
        `HP  ${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)}`, 'hp');
      const hasShield = p.maxShield > 0 || p.shield > 0;
      if (hasShield) {
        this.bar(g, 28, 72, 260, 12, p.shield / Math.max(1, Math.max(p.maxShield, p.shield)), rgb(20, 35, 56), rgb(78, 185, 255),
          `SHD ${Math.ceil(p.shield)}`, 'shd');
      }
      this.bar(g, 28, hasShield ? 89 : 76, 260, 10, p.xp / Math.max(1, p.xpToNext), rgb(22, 28, 42), rgb(92, 232, 255),
        `XP ${p.xp} / ${p.xpToNext}`);
      g.setFont(13, true);
      ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(34, 124, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#a8741a'; ctx.lineWidth = 1; ctx.stroke();
      g.setColor(rgb(255, 212, 70)); g.drawString('' + p.gold, 44, 129);
      g.setColor(rgb(215, 225, 245)); g.drawString(I().t('hud.score') + ': ' + p.score, 110, 129);
      if (p.combo >= 2) {
        const pulse = 1 + 0.15 * Math.max(0, Math.sin(this.time * 10));
        g.setFont(Math.round(15 * pulse), true); g.setColor(rgb(255, 135, 72));
        const ct = p.combo + 'x';
        g.drawString(ct, 290 - g.stringWidth(ct), 130);
      }
    }

    topCenter(g, s) {
      const ctx = g.ctx;
      const label = s.waveMode
        ? `${I().t('wave.mode')}  •  ${I().t('world.' + s.world.key)}  •  ${I().t('wave.wave')} ${Math.max(1, s.wave)}  •  ${I().t('wave.left')}: ${s.wavePhase === 'fight' ? s.enemies.filter(e => e.active).length + s.waveQueue.length : 0}  •  ${CH.formatTime(s.runDurationSeconds)}`
        : `${s.world ? I().t('world.' + s.world.key) + '  •  ' : ''}${I().t('hud.floor')} ${s.currentFloor} / ${Config.MAX_FLOORS}  •  ${I().t('hud.seed')}: ${s.seed}  •  ${CH.formatTime(s.runDurationSeconds)}`;
      g.setFont(13, true);
      const bw = g.stringWidth(label) + 32, bx = (W - bw) / 2;
      panel(ctx, bx, 14, bw, 30, 10);
      g.setColor(rgb(225, 232, 248)); g.drawString(label, bx + 16, 34);

      if (s.waveMode) this.waveOverlay(g, s);
      const boss = s.getActiveBoss();
      if (boss) {
        const w = 460, x = (W - w) / 2, y = 54;
        panel(ctx, x - 14, y - 6, w + 28, 50, 10, 'rgba(255,72,105,0.8)');
        const title = (boss.type.id === 'BOSS_MALAKOR' ? I().t('hud.boss_name') : I().t('enemy.' + boss.type.id)) + (boss.bossPhase === 2 ? '  [' + I().t('hud.boss_phase2') + ']' : '');
        g.setFont(13, true); g.setColor(boss.bossPhase === 2 ? rgb(255, 150, 120) : rgb(255, 190, 200));
        g.drawString(title, x + (w - g.stringWidth(title)) / 2, y + 12);
        this.bar(g, x, y + 19, w, 16, boss.hp / boss.maxHp, rgb(45, 14, 22), boss.bossPhase === 2 ? rgb(255, 80, 50) : rgb(238, 48, 86),
          `${Math.ceil(boss.hp)} / ${Math.ceil(boss.maxHp)}`, 'boss');
        ctx.strokeStyle = 'rgba(255,230,160,0.7)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + w / 2, y + 17); ctx.lineTo(x + w / 2, y + 37); ctx.stroke();
        for (const ex of [x - 8, x + w + 8]) {
          ctx.fillStyle = '#ffd25a';
          ctx.beginPath(); ctx.moveTo(ex, y + 21); ctx.lineTo(ex + 5, y + 27); ctx.lineTo(ex, y + 33); ctx.lineTo(ex - 5, y + 27); ctx.closePath(); ctx.fill();
        }
      }
    }

    waveOverlay(g, s) {
      const ctx = g.ctx;
      // Fortschrittsbalken der Welle
      if (s.wavePhase === 'fight' && s.waveTotal) {
        const left = s.enemies.filter(e => e.active).length + s.waveQueue.length;
        const fr = Math.max(0, Math.min(1, 1 - left / Math.max(1, s.waveTotal + 2)));
        const w = 300, x = (W - w) / 2, y = 48;
        ctx.fillStyle = 'rgba(14,16,28,0.85)'; ctx.fillRect(x - 2, y - 2, w + 4, 10);
        ctx.fillStyle = s.isBossWave() ? '#ff5a6e' : '#ffd25a'; ctx.fillRect(x, y, w * fr, 6);
      }
      let big = null, small = null, col = rgb(255, 220, 110);
      if (s.wavePhase === 'countdown') {
        big = String(Math.ceil(s.waveTimer));
        small = (s.wave === 0 ? I().t('wave.first') : I().t('wave.next')) + ' …  ' + I().t('wave.wave') + ' ' + (s.wave + 1) + ((s.wave + 1) % 5 === 0 ? '  (' + I().t('wave.boss_wave') + ')' : '');
        if ((s.wave + 1) % 5 === 0) col = rgb(255, 100, 120);
      } else if (s.wavePhase === 'cleared') {
        big = I().t('wave.cleared').replace('%d', s.wave); small = I().t('wave.to_shop'); col = rgb(120, 255, 170);
      }
      if (big) {
        const pulse = s.wavePhase === 'countdown' ? 1 + 0.12 * (s.waveTimer % 1) : 1;
        g.setFont(14, true);
        const sw = g.stringWidth(small) + 40;
        panel(ctx, (W - sw) / 2, 196, sw, 30, 10);
        UiHelper.drawCentered(g, small, W / 2, 216, 14, true, rgb(225, 232, 248));
        UiHelper.drawCentered(g, big, W / 2, 180, Math.round((s.wavePhase === 'countdown' ? 56 : 34) * pulse), true, col);
      }
    }

    minimap(g, s) {
      const mw = 196, mh = 140, mx = W - mw - 16, my = 16;
      panel(g.ctx, mx, my, mw, mh, 12);
      this.mapCells(g, s, mx + 10, my + 10, mw - 20, mh - 28, false);
      g.setFont(11, false); g.setColor(rgb(165, 178, 204));
      g.setFont(10, false); g.drawString('[TAB] Map  [ESC] Pause  [G] Pixel', mx + 12, my + mh - 7);
    }

    fullMap(g, s) {
      const mw = 740, mh = 520, mx = (W - mw) / 2, my = (H - mh) / 2;
      panel(g.ctx, mx, my, mw, mh, 16, 'rgba(110,145,210,0.9)');
      this.mapCells(g, s, mx + 24, my + 24, mw - 48, mh - 64, true);
      g.setFont(13, true); g.setColor(rgb(200, 212, 235));
      g.drawString(I().t('hud.map_legend'), mx + 30, my + mh - 16);
    }

    mapCells(g, s, x, y, w, h, detailed) {
      const map = s.map;
      const scale = Math.min(w / map.cols, h / map.rows);
      const ox = x + Math.trunc((w - map.cols * scale) / 2), oy = y + Math.trunc((h - map.rows * scale) / 2);
      const cell = Math.max(2, Math.ceil(scale));
      const visC = rgb(112, 132, 175), expC = rgb(62, 72, 98);
      for (let r = 0; r < map.rows; r++) {
        for (let c = 0; c < map.cols; c++) {
          const v = map.getVisibility(c, r);
          if (v === Vis.UNSEEN || map.isSolid(c, r)) continue;
          g.setColor(v === Vis.VISIBLE ? visC : expC);
          g.fillRect(ox + Math.trunc(c * scale), oy + Math.trunc(r * scale), cell, cell);
        }
      }
      const MARK = { START: rgb(80, 170, 255), TREASURE: rgb(255, 204, 65), SHRINE: rgb(85, 235, 145), BOSS: rgb(255, 72, 96) };
      for (const room of map.rooms) {
        if (!room.discovered || !MARK[room.type]) continue;
        const sz = detailed ? 9 : 5;
        g.setColor(MARK[room.type]);
        g.fillOval(ox + Math.trunc(room.centerTileX() * scale) - Math.trunc(sz / 2), oy + Math.trunc(room.centerTileY() * scale) - Math.trunc(sz / 2), sz, sz);
      }
      // Wellen-Modus: Gegner als rote Punkte
      if (s.waveMode) {
        const ctx = g.ctx, es = detailed ? 5 : 3;
        for (const e of s.enemies) {
          if (!e.active) continue;
          ctx.fillStyle = e.type.isBoss ? '#ff3050' : '#ff6a5a';
          const r = e.type.isBoss ? es * 1.8 : es;
          ctx.fillRect(Math.round(ox + e.x / Config.TILE_SIZE * scale - r / 2), Math.round(oy + e.y / Config.TILE_SIZE * scale - r / 2), r, r);
        }
      }
      // Händler-Tür: erst sichtbar, wenn man sie gesehen hat – dann immer
      const door = s.props.find(pr => pr.type === 'SHOP_DOOR');
      if (door) {
        const dtx = Math.floor(door.x / Config.TILE_SIZE), dty = Math.floor(door.y / Config.TILE_SIZE);
        if (!door.found && (map.getVisibility(dtx, dty) === Vis.VISIBLE || map.getVisibility(dtx, dty + 1) === Vis.VISIBLE)) door.found = true;
        if (door.found) {
          const ctx = g.ctx, dx = ox + door.x / Config.TILE_SIZE * scale, dy = oy + door.y / Config.TILE_SIZE * scale;
          const sz = detailed ? 8 : 5;
          ctx.fillStyle = 'rgba(255,200,80,' + (0.25 + 0.15 * Math.sin(this.time * 3)) + ')';
          ctx.beginPath(); ctx.arc(dx, dy, sz * 1.6, 0, TAU); ctx.fill();
          ctx.fillStyle = '#8a5a2e'; ctx.fillRect(Math.round(dx - sz / 2), Math.round(dy - sz / 2), sz, sz + 1);
          ctx.strokeStyle = '#ffd25a'; ctx.lineWidth = detailed ? 2 : 1.2; ctx.strokeRect(Math.round(dx - sz / 2), Math.round(dy - sz / 2), sz, sz + 1);
          if (detailed) { g.setFont(12, true); g.setColor(rgb(255, 214, 110)); g.drawString(I().t('hud.map_shop'), Math.round(dx + 9), Math.round(dy + 4)); }
        }
      }
      const p = s.player, ps = detailed ? 9 : 5;
      const px = ox + p.x / Config.TILE_SIZE * scale, py = oy + p.y / Config.TILE_SIZE * scale;
      const ctx = g.ctx;
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(px, py, ps * (0.9 + 0.3 * Math.sin(this.time * 5)), 0, TAU); ctx.fill();
      g.setColor(Color.WHITE);
      g.fillOval(Math.trunc(px) - Math.trunc(ps / 2), Math.trunc(py) - Math.trunc(ps / 2), ps, ps);
    }

    skillDock(g, p, muted) {
      const size = 56, gap = 12, total = size * 4 + gap * 3, sx = (W - total) / 2, y = H - size - 18;
      const cds = p.getCooldownScale();
      const id = p.heroClass.id;
      this.slot(g, sx, y, size, 'LMB', 'atk_' + id, p.attackTimer, id === 'SUMMONER' ? p.summonCooldown() : p.getEffectiveAttackCooldown(), p.heroClass.accentColor);
      this.slot(g, sx + (size + gap), y, size, 'SPC', 'dash', p.dashCooldownTimer, p.getDashCooldownMax(), rgb(110, 225, 255));
      this.slot(g, sx + (size + gap) * 2, y, size, 'Q', 'q_' + id, p.skillQTimer, p.heroClass.skillQCooldown * cds, p.heroClass.primaryColor);
      this.slot(g, sx + (size + gap) * 3, y, size, 'E', 'e_' + id, p.skillETimer, p.heroClass.skillECooldown * cds, rgb(255, 195, 75));
      if (muted) { g.setFont(12, true); g.setColor(rgb(255, 120, 120)); g.drawString(I().t('hud.muted'), W - 120, H - 22); }
    }

    slot(g, x, y, size, key, icon, cd, maxCd, accent) {
      const ctx = g.ctx;
      const ready = !(cd > 0.01 && maxCd > 0.01);
      panel(ctx, x, y, size, size, 11, ready ? accent.withAlpha(0.95).css : 'rgba(90,100,125,0.8)');
      if (ready) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(x + size / 2, y + size / 2, 2, x + size / 2, y + size / 2, size * 0.6);
        gr.addColorStop(0, accent.withAlpha(0.22).css); gr.addColorStop(1, accent.withAlpha(0).css);
        ctx.fillStyle = gr; ctx.fillRect(x, y, size, size);
        ctx.restore();
      }
      this.icon(ctx, icon, x + size / 2, y + size / 2 + 3, ready ? accent : rgb(120, 130, 150));
      if (!ready) {
        const f = Math.min(1, cd / maxCd);
        ctx.save();
        ctx.beginPath(); ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 9); ctx.clip();
        ctx.fillStyle = 'rgba(8,10,18,0.68)';
        ctx.beginPath(); ctx.moveTo(x + size / 2, y + size / 2);
        ctx.arc(x + size / 2, y + size / 2, size, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.closePath(); ctx.fill();
        ctx.restore();
        const t = cd.toFixed(1);
        g.setFont(14, true); g.applyFont();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineJoin = 'round';
        const tw = ctx.measureText(t).width;
        ctx.strokeText(t, x + (size - tw) / 2, y + size / 2 + 8);
        ctx.fillStyle = '#ffb46e'; ctx.fillText(t, x + (size - tw) / 2, y + size / 2 + 8);
      }
      g.setFont(10, true); g.setColor(rgb(195, 208, 232)); g.drawString(key, x + 6, y + 13);
    }

    icon(ctx, kind, cx, cy, c) {
      ctx.save(); ctx.translate(cx, cy);
      ctx.strokeStyle = c.css; ctx.fillStyle = c.css; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      switch (kind) {
        case 'atk_VANGUARD':
          ctx.beginPath(); ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-2, 9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(9, -9); ctx.lineTo(5, -9); ctx.moveTo(9, -9); ctx.lineTo(9, -5); ctx.stroke();
          break;
        case 'atk_ARCANIST':
          ctx.beginPath(); ctx.arc(2, -2, 5, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-1, 1); ctx.stroke();
          break;
        case 'atk_SHADOWBLADE':
          ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(8, -8); ctx.lineTo(3, -2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-4, 4); ctx.stroke();
          break;
        case 'dash':
          for (const o of [-6, 2]) { ctx.beginPath(); ctx.moveTo(o, -7); ctx.lineTo(o + 6, 0); ctx.lineTo(o, 7); ctx.stroke(); }
          break;
        case 'q_VANGUARD':
          ctx.beginPath(); ctx.arc(0, 0, 9, 0.3, TAU - 0.3); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
          break;
        case 'q_ARCANIST':
          for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 10, -Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.stroke(); }
          break;
        case 'q_SHADOWBLADE':
          for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.35; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(Math.cos(a) * 11, 8 + Math.sin(a) * 14); ctx.stroke(); }
          break;
        case 'e_VANGUARD':
          ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(9, -6); ctx.lineTo(8, 3); ctx.quadraticCurveTo(0, 11, -8, 3); ctx.lineTo(-9, -6); ctx.closePath(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.moveTo(-4, -1); ctx.lineTo(4, -1); ctx.stroke();
          break;
        case 'atk_BARBARIAN': case 'q_BARBARIAN':
          if (kind === 'q_BARBARIAN') { ctx.beginPath(); ctx.arc(0, 0, 11, -0.4, 1.4); ctx.stroke(); }
          ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(6, -6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(2, -10); ctx.quadraticCurveTo(10, -9, 10, -2); ctx.lineTo(4, -4); ctx.closePath(); ctx.fill();
          break;
        case 'e_BARBARIAN':
          ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(8, 0, 0, 9); ctx.quadraticCurveTo(-8, 0, 0, -10); ctx.fill();
          break;
        case 'atk_RANGER':
          ctx.beginPath(); ctx.arc(-4, 0, 10, -1.2, 1.2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(10, 0); ctx.moveTo(10, 0); ctx.lineTo(6, -3); ctx.moveTo(10, 0); ctx.lineTo(6, 3); ctx.stroke();
          break;
        case 'q_RANGER':
          for (const ox of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(ox, -10); ctx.lineTo(ox, 6); ctx.moveTo(ox - 3, 3); ctx.lineTo(ox, 7); ctx.lineTo(ox + 3, 3); ctx.stroke(); }
          break;
        case 'e_RANGER':
          ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI * 0.2, Math.PI * 1.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, -11); ctx.moveTo(0, -8); ctx.lineTo(4, -4); ctx.stroke();
          break;
        case 'atk_PALADIN': case 'q_PALADIN':
          ctx.beginPath(); ctx.moveTo(-8, 9); ctx.lineTo(3, -2); ctx.stroke();
          ctx.save(); ctx.translate(5, -5); ctx.rotate(-Math.PI / 4); ctx.fillRect(-7, -4, 14, 8); ctx.restore();
          if (kind === 'q_PALADIN') { ctx.lineWidth = 1.4; for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; ctx.beginPath(); ctx.moveTo(8 + Math.cos(a) * 5, -8 + Math.sin(a) * 5); ctx.lineTo(8 + Math.cos(a) * 9, -8 + Math.sin(a) * 9); ctx.stroke(); } }
          break;
        case 'e_PALADIN':
          ctx.fillRect(-2.5, -10, 5, 20); ctx.fillRect(-8, -4, 16, 5);
          break;
        case 'atk_MONK':
          ctx.fillRect(-7, -5, 10, 10); ctx.fillRect(3, -3, 5, 7);
          ctx.globalAlpha = 0.6; for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(-12, o * 0.6); ctx.lineTo(-9, o * 0.6); ctx.stroke(); }
          break;
        case 'q_MONK':
          ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(0, -2); ctx.lineTo(10, -2); ctx.stroke();
          ctx.fillRect(6, -6, 6, 7);
          ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-4, -6); ctx.stroke();
          break;
        case 'e_MONK':
          for (const [x, y] of [[-6, -6], [4, -6], [-6, 4], [4, 4]]) ctx.fillRect(x, y, 6, 6);
          break;
        case 'atk_ALCHEMIST': case 'q_ALCHEMIST':
          ctx.fillRect(-2, -10, 4, 4);
          ctx.beginPath(); ctx.arc(0, 2, 7, 0, TAU); ctx.stroke();
          ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(0, 3, 5, 0.1, Math.PI - 0.1); ctx.fill();
          if (kind === 'q_ALCHEMIST') { ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.ellipse(0, 11, 11, 2.5, 0, 0, TAU); ctx.fill(); }
          break;
        case 'e_ALCHEMIST':
          ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 11); ctx.moveTo(-6, -5); ctx.lineTo(0, -11); ctx.lineTo(6, -5); ctx.stroke();
          ctx.fillRect(-9, 6, 18, 4);
          break;
        case 'atk_CRYOMANCER':
          ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(8, -6); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
          break;
        case 'q_CRYOMANCER': case 'e_CRYOMANCER':
          for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 10, -Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.stroke(); }
          if (kind === 'e_CRYOMANCER') { ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 12, 0.2, 2.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 12, 3.3, 5.8); ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill(); }
          break;
        case 'atk_SUMMONER':
          ctx.beginPath(); ctx.arc(3, -1, 5, 0, TAU); ctx.fill();
          ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(-4, -4, -1, 1); ctx.stroke();
          break;
        case 'q_SUMMONER':
          ctx.beginPath(); ctx.arc(0, -4, 6, 0, TAU); ctx.fill();
          ctx.fillRect(-4, 2, 8, 4);
          ctx.fillStyle = '#10141e'; ctx.fillRect(-4, -5, 3, 3); ctx.fillRect(1, -5, 3, 3);
          ctx.fillStyle = c.css; ctx.fillRect(-1, 8, 2, 4); ctx.fillRect(-6, 10, 12, 2);
          break;
        case 'e_SUMMONER':
          for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke(); }
          ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
          break;
        case 'e_ARCANIST':
          ctx.beginPath(); ctx.arc(3, 3, 5, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-1, -1); ctx.lineTo(-9, -9); ctx.moveTo(1, -4); ctx.lineTo(-4, -11); ctx.moveTo(-4, 1); ctx.lineTo(-11, -4); ctx.stroke();
          break;
        default:
          ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(9, -2, 5, 6); ctx.quadraticCurveTo(0, 11, -5, 6); ctx.quadraticCurveTo(-9, -2, 0, -11); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(4, 3, 0, 7); ctx.quadraticCurveTo(-4, 3, 0, -2); ctx.fill();
      }
      ctx.restore();
    }

    relics(g, p) {
      if (p.upgradeStacks.size === 0) return;
      const x = 16, y = 160;
      g.setFont(11, true); g.setColor(rgb(175, 192, 220)); g.drawString(I().t('hud.upgrades') + ':', x + 2, y - 4);
      let row = 0;
      const ctx = g.ctx;
      for (const [id, n] of p.upgradeStacks) {
        if (row >= 9) break;
        const u = CH.UpgradePool.find(id);
        if (!u) continue;
        const iy = y + row * 26;
        panel(ctx, x, iy, 170, 22, 6, u.rarity.color.withAlpha(0.85).css);
        ctx.fillStyle = u.rarity.color.css;
        ctx.beginPath(); ctx.moveTo(x + 11, iy + 5); ctx.lineTo(x + 16, iy + 11); ctx.lineTo(x + 11, iy + 17); ctx.lineTo(x + 6, iy + 11); ctx.closePath(); ctx.fill();
        g.setFont(11, true); g.setColor(u.rarity.color);
        g.drawString(u.name() + ' ' + n + '/' + CH.UpgradePool.maxLabel(u, p), x + 22, iy + 15);
        row++;
      }
    }

    interactPrompt(g, s) {
      const prop = s.getNearestInteractableProp();
      if (!prop) return;
      let msg = null;
      switch (prop.type) {
        case 'CHEST': msg = prop.used ? null : I().t('hud.interact_chest'); break;
        case 'HEALING_SHRINE': msg = prop.used ? null : I().t('hud.interact_shrine'); break;
        case 'RELIC_ALTAR': msg = prop.used ? null : I().t('hud.interact_altar'); break;
        case 'EXIT_PORTAL': msg = s.portalUnlocked ? I().t('hud.interact_portal') : I().t('hud.portal_locked'); break;
        case 'SHOP_DOOR': msg = I().t('hud.interact_shop'); break;
      }
      if (!msg) return;
      g.setFont(14, true);
      const w = g.stringWidth(msg) + 28, x = (W - w) / 2, y = H - 112;
      panel(g.ctx, x, y, w, 30, 10, 'rgba(100,235,255,0.9)');
      g.setColor(Color.WHITE); g.drawString(msg, x + 14, y + 20);
    }

    toast(g, s) {
      const t = s.getCurrentToast();
      if (!t) return;
      const w = 310, h = 56, x = (W - w) / 2, y = 108;
      panel(g.ctx, x, y, w, h, 12, 'rgba(255,205,65,0.95)');
      g.setFont(11, true); g.setColor(rgb(255, 205, 65)); g.drawString(I().t('hud.achievement'), x + 14, y + 18);
      g.setFont(14, true); g.setColor(Color.WHITE); g.drawString(t.achievement.title(), x + 14, y + 36);
      g.setFont(11, false); g.setColor(rgb(190, 200, 220)); g.drawString(t.achievement.description(), x + 14, y + 50);
    }
  }
  CH.HudRenderer = HudRenderer;
})();
