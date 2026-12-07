/*
 * Pixel-Art (Web-Version 1.9.0): alle Figuren, Gegner, Objekte und Beute als echte Pixel-Grafiken.
 * Ein Grafik-Pixel = PS Spiel-Einheiten. Sprites werden einmal erzeugt (mit automatischer
 * dunkler Kontur sowie Licht oben / Schatten unten) und dann aus dem Cache gezeichnet.
 */
'use strict';
(function () {
  const CH = window.CH;
  const PS = 2; // Spiel-Einheiten pro Grafik-Pixel
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------------ Farben
  function col(r, g, b, opt) { return { r: r | 0, g: g | 0, b: b | 0, k: ((r | 0) << 16) | ((g | 0) << 8) | (b | 0), ns: !!(opt && opt.ns) }; }
  const fromC = (c, opt) => col(c.r, c.g, c.b, opt);
  function lit(c, f) { return col(c.r + (255 - c.r) * f, c.g + (255 - c.g) * f, c.b + (255 - c.b) * f, { ns: c.ns }); }
  function drk(c, f) { return col(c.r * (1 - f), c.g * (1 - f), c.b * (1 - f), { ns: c.ns }); }
  const GLOW = (c) => col(c.r, c.g, c.b, { ns: true });

  // ------------------------------------------------------------------ Sprite-Baukasten
  const cache = new Map();
  /**
   * Baut ein Sprite der Größe w×h (plus 1 px Rand für die Kontur).
   * opt.shade=false: keine automatische Schattierung, opt.outline=false: keine Kontur.
   */
  function build(key, w, h, fn, opt) {
    let s = cache.get(key);
    if (s) return s;
    opt = opt || {};
    const W2 = w + 2, H2 = h + 2;
    const g = new Array(W2 * H2).fill(null);
    const idx = (x, y) => (y + 1) * W2 + (x + 1);
    const api = {
      w, h,
      set(x, y, c) { x = Math.round(x); y = Math.round(y); if (!c || x < 0 || y < 0 || x >= w || y >= h) return; g[idx(x, y)] = c; },
      get(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return null; return g[idx(x, y)]; },
      clear(x, y) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; g[idx(x, y)] = null; },
      rect(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) api.set(x + i, y + j, c); },
      ell(cx, cy, rx, ry, c) {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x - cx) / (rx + 0.35), dy = (y - cy) / (ry + 0.35);
          if (dx * dx + dy * dy <= 1) api.set(x, y, c);
        }
      },
      disc(cx, cy, r, c) { api.ell(cx, cy, r, r, c); },
      line(x0, y0, x1, y1, c) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let e = dx + dy;
        for (;;) { api.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      },
      poly(pts, c) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
        for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if (((yi > y + 0.5) !== (yj > y + 0.5)) && (x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi)) inside = !inside;
          }
          if (inside) api.set(x, y, c);
        }
      },
    };
    fn(api);
    const out = g.slice();
    const same = (a, b) => a && b && a.k === b.k;
    if (opt.shade !== false) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = idx(x, y), c = g[i];
        if (!c || c.ns) continue;
        const up = g[i - W2], dn = g[i + W2], lf = g[i - 1], rt = g[i + 1];
        if (!same(up, c)) out[i] = lit(c, up ? 0.14 : 0.28);
        else if (!same(dn, c)) out[i] = drk(c, dn ? 0.16 : 0.3);
        else if (!same(lf, c)) out[i] = lit(c, 0.07);
        else if (!same(rt, c)) out[i] = drk(c, 0.12);
      }
    }
    if (opt.outline !== false) {
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
        const i = (y + 1) * W2 + (x + 1);
        if (g[i]) continue;
        let n = null;
        for (const j of [i - W2, i + W2, i - 1, i + 1]) {
          if (j >= 0 && j < g.length && g[j] && Math.abs((j % W2) - (i % W2)) <= 1) { n = g[j]; break; }
        }
        if (n) out[i] = opt.outlineColor || col(n.r * 0.22 + 10, n.g * 0.2 + 8, n.b * 0.24 + 14);
      }
    }
    const cv = document.createElement('canvas');
    cv.width = W2; cv.height = H2;
    const cx = cv.getContext('2d');
    const img = cx.createImageData(W2, H2);
    const flash = document.createElement('canvas');
    flash.width = W2; flash.height = H2;
    const fx = flash.getContext('2d');
    const fimg = fx.createImageData(W2, H2);
    for (let i = 0; i < out.length; i++) {
      const c = out[i];
      if (!c) continue;
      const o = i * 4;
      img.data[o] = Math.max(0, Math.min(255, c.r)); img.data[o + 1] = Math.max(0, Math.min(255, c.g)); img.data[o + 2] = Math.max(0, Math.min(255, c.b)); img.data[o + 3] = 255;
      fimg.data[o] = 255; fimg.data[o + 1] = 255; fimg.data[o + 2] = 255; fimg.data[o + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    fx.putImageData(fimg, 0, 0);
    s = { cv, flash, w: W2, h: H2 };
    cache.set(key, s);
    return s;
  }

  /** Zeichnet ein Sprite mit Mittelpunkt unten (ax, ay = Anker in Sprite-Pixeln) an Weltposition x, y. */
  function blit(ctx, spr, x, y, ax, ay, flip, flash, scale) {
    const sc = PS * (scale || 1);
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(flash ? spr.flash : spr.cv, -(ax + 1) * sc, -(ay + 1) * sc, spr.w * sc, spr.h * sc);
    ctx.restore();
    ctx.imageSmoothingEnabled = prev;
  }

  // ------------------------------------------------------------------ Grundfarben
  const SKIN = col(238, 190, 150), BOOT = col(62, 42, 32), STEEL = col(184, 194, 212), GOLD = col(232, 186, 70);
  const WOOD = col(128, 82, 44), DARK = col(36, 28, 40), WHITE = col(240, 238, 230), BLACK = col(22, 18, 26);
  const EYE_W = col(250, 250, 250, { ns: true }), EYE_B = col(20, 16, 24, { ns: true });

  // ------------------------------------------------------------------ Kämpfer (Blick nach rechts, 18×24)
  function heroSprite(hc, frame) {
    const id = hc.id;
    const P = fromC(hc.primaryColor), A = fromC(hc.accentColor);
    const skin = hc.skinId && hc.skinId !== 'default';
    const metal = skin ? lit(A, 0.25) : STEEL;
    const key = `hero:${id}:${P.k}:${A.k}:${hc.skinId || ''}:${frame}`;
    return build(key, 18, 24, (s) => {
      const lift = frame === 1 ? [1, 0] : frame === 3 ? [0, 1] : [0, 0];
      const legs = (c) => { s.rect(6, 20 - lift[0], 2, 4, c); s.rect(10, 20 - lift[1], 2, 4, c); s.rect(6, 23 - lift[0], 3, 1, BOOT); s.rect(10, 23 - lift[1], 3, 1, BOOT); };
      const capeC = { VANGUARD: col(170, 40, 50), ARCANIST: drk(P, 0.45), SHADOWBLADE: col(24, 56, 50), BARBARIAN: col(110, 70, 40), RANGER: drk(P, 0.4), PALADIN: col(236, 230, 214),
        MONK: col(150, 60, 30), ALCHEMIST: col(90, 60, 40), CRYOMANCER: drk(P, 0.35), SUMMONER: col(30, 24, 40) }[id];
      const cape = skin ? drk(P, 0.45) : capeC;
      if (id === 'VANGUARD') {
        s.rect(3, 12, 4, 9, cape); s.rect(2, 18, 2, 3, cape);
        legs(col(70, 80, 100));
        s.rect(5, 12, 8, 8, P); s.rect(5, 17, 8, 1, drk(A, 0.3)); s.set(9, 17, GOLD);
        s.rect(4, 12, 2, 2, metal); s.rect(12, 12, 2, 2, metal);
        s.rect(13, 14, 2, 4, metal); s.rect(3, 14, 2, 4, metal);
        s.disc(9, 8, 4, metal);
        s.rect(10, 8, 4, 1, BLACK); s.rect(11, 7, 1, 3, BLACK);
        s.rect(8, 2, 3, 2, col(200, 40, 50)); s.set(7, 3, col(200, 40, 50));
      } else if (id === 'ARCANIST') {
        s.poly([[5, 12], [13, 12], [15, 23], [3, 23]], P);
        s.rect(5, 17, 9, 1, A);
        s.rect(13, 13, 2, 5, P); s.set(14, 18, SKIN);
        s.disc(9, 9, 4, drk(P, 0.6));
        s.set(10, 9, GLOW(A)); s.set(12, 9, GLOW(A));
        s.rect(3, 6, 13, 2, drk(P, 0.15));
        s.poly([[5, 6], [13, 6], [12, 0], [10, 0]], P);
        s.rect(6, 5, 7, 1, A);
        s.rect(8, 12, 3, 2, WHITE);
      } else if (id === 'SHADOWBLADE') {
        s.rect(3, 13, 3, 2, A); s.rect(1, 14, 3, 1, A); s.set(0, 15, A);
        legs(drk(P, 0.5));
        s.rect(6, 12, 6, 8, drk(P, 0.35)); s.rect(6, 16, 6, 1, A);
        s.rect(4, 13, 2, 5, drk(P, 0.45)); s.rect(12, 13, 2, 5, drk(P, 0.45));
        s.disc(9, 8, 4, drk(P, 0.45));
        s.rect(9, 7, 4, 3, SKIN);
        s.rect(9, 9, 5, 2, A);
        s.set(11, 8, BLACK); s.set(12, 8, BLACK);
      } else if (id === 'BARBARIAN') {
        legs(drk(P, 0.3));
        s.rect(5, 12, 8, 8, SKIN); s.line(5, 12, 12, 18, col(110, 70, 40)); s.rect(5, 18, 8, 2, drk(P, 0.2)); s.set(9, 18, GOLD);
        s.ell(5, 13, 3, 2, skin ? drk(P, 0.25) : col(120, 82, 50)); s.ell(13, 13, 3, 2, skin ? drk(P, 0.25) : col(120, 82, 50));
        s.rect(2, 14, 2, 5, SKIN); s.rect(14, 14, 2, 5, SKIN);
        s.disc(9, 8, 4, SKIN);
        s.ell(8, 5, 4, 2, col(200, 80, 30)); s.rect(5, 6, 2, 5, col(200, 80, 30));
        s.rect(9, 10, 4, 3, col(200, 80, 30)); s.set(11, 10, SKIN);
        s.set(11, 8, BLACK); s.set(13, 8, BLACK); s.rect(10, 7, 4, 1, drk(SKIN, 0.3));
        s.rect(5, 4, 1, 1, A);
      } else if (id === 'RANGER') {
        s.rect(3, 12, 3, 9, cape);
        s.rect(2, 10, 2, 6, WOOD); s.set(1, 9, WHITE); s.set(2, 9, WHITE); s.set(3, 9, WHITE);
        legs(col(90, 70, 50));
        s.rect(5, 12, 8, 8, lit(P, 0.1)); s.rect(5, 17, 8, 1, WOOD); s.set(9, 17, GOLD);
        s.rect(13, 13, 2, 5, P); s.rect(4, 13, 2, 5, P);
        s.disc(9, 8, 4, P);
        s.ell(11, 9, 3, 3, SKIN); s.rect(8, 5, 2, 7, P);
        s.set(12, 8, BLACK); s.set(10, 8, BLACK);
        s.set(8, 3, A); s.set(7, 4, A);
      } else if (id === 'MONK') {
        // kahler Kopf, Robe über eine Schulter, Schärpe, Gebetskette
        legs(drk(P, 0.25));
        s.poly([[5, 12], [13, 12], [14, 20], [4, 20]], P);
        s.rect(5, 12, 3, 5, SKIN); s.line(8, 12, 12, 17, drk(P, 0.3));
        s.rect(4, 16, 10, 2, A); s.set(4, 18, A); s.set(4, 19, A);
        s.rect(2, 13, 2, 5, SKIN); s.rect(14, 13, 2, 5, SKIN);
        s.rect(2, 17, 2, 2, col(240, 236, 220)); s.rect(14, 17, 2, 2, col(240, 236, 220));
        s.disc(9, 8, 4, SKIN);
        s.set(11, 8, BLACK); s.set(13, 8, BLACK); s.rect(11, 7, 3, 1, drk(SKIN, 0.35));
        s.set(12, 10, drk(SKIN, 0.3));
        s.set(9, 4, lit(SKIN, 0.4)); s.set(8, 5, lit(SKIN, 0.3));
        for (const [x, y] of [[6, 12], [7, 13], [8, 14], [9, 14], [10, 13]]) s.set(x, y, col(90, 50, 30));
        s.set(9, 15, GOLD);
      } else if (id === 'ALCHEMIST') {
        // Mantel, Lederschürze, Hut mit Schutzbrille, Fläschchen am Gürtel
        s.rect(3, 12, 3, 9, cape);
        legs(col(70, 60, 50));
        s.rect(5, 12, 8, 9, P); s.rect(7, 13, 5, 8, col(140, 96, 56));
        s.rect(5, 17, 8, 1, col(70, 44, 26));
        s.rect(5, 18, 2, 2, GLOW(col(255, 120, 60))); s.rect(11, 18, 2, 2, GLOW(col(120, 235, 90)));
        s.rect(13, 13, 2, 5, P); s.rect(3, 13, 2, 5, P); s.set(14, 18, SKIN);
        s.disc(9, 8, 4, SKIN);
        s.rect(9, 10, 5, 2, col(120, 110, 100)); s.set(12, 8, BLACK);
        s.rect(4, 5, 11, 1, col(60, 44, 36)); s.rect(6, 1, 7, 4, col(60, 44, 36)); s.rect(6, 4, 7, 1, A);
        s.rect(10, 5, 4, 2, col(90, 80, 70)); s.set(11, 5, GLOW(A)); s.set(13, 5, GLOW(A));
      } else if (id === 'CRYOMANCER') {
        // Kapuzenrobe, weißes Haar, Eiskristall-Krone
        s.poly([[3, 12], [6, 12], [4, 23], [1, 22]], cape);
        s.poly([[5, 12], [13, 12], [15, 23], [3, 23]], P);
        s.rect(8, 12, 2, 11, lit(P, 0.45)); s.rect(4, 22, 11, 1, A);
        s.rect(13, 13, 2, 5, P); s.set(14, 18, col(230, 220, 230));
        s.disc(9, 8, 4, lit(P, 0.2));
        s.ell(10, 9, 3, 3, col(240, 222, 214));
        s.rect(7, 6, 3, 7, col(236, 244, 255));
        s.set(11, 9, GLOW(col(120, 220, 255))); s.set(13, 9, GLOW(col(120, 220, 255)));
        s.set(8, 2, GLOW(A)); s.set(10, 1, GLOW(A)); s.set(12, 2, GLOW(A)); s.rect(8, 3, 5, 1, GLOW(col(160, 225, 255)));
      } else if (id === 'SUMMONER') {
        // dunkle Robe, Totenkopf-Maske, grüne Seelenflammen
        s.poly([[5, 12], [13, 12], [16, 23], [2, 23]], P);
        s.rect(5, 16, 9, 1, A); s.set(9, 17, GLOW(A));
        for (const x of [4, 8, 12]) s.set(x, 23, drk(P, 0.4));
        s.rect(13, 13, 2, 5, P); s.set(14, 18, col(220, 214, 196));
        s.disc(9, 8, 5, drk(P, 0.3));
        s.ell(10, 9, 3, 3, col(226, 220, 200));
        s.set(9, 9, GLOW(A)); s.set(12, 9, GLOW(A)); s.rect(10, 11, 3, 1, BLACK); s.set(11, 11, col(226, 220, 200));
        s.set(5, 4, GLOW(A)); s.set(6, 3, GLOW(lit(A, 0.4)));
      } else {
        s.rect(3, 12, 4, 9, cape);
        legs(col(110, 100, 80));
        s.rect(5, 12, 8, 8, col(236, 232, 220)); s.rect(8, 12, 2, 8, P); s.rect(6, 14, 6, 2, P);
        s.rect(4, 12, 2, 3, metal === STEEL ? GOLD : metal); s.rect(12, 12, 2, 3, metal === STEEL ? GOLD : metal);
        s.rect(13, 15, 2, 4, metal === STEEL ? GOLD : metal); s.rect(3, 15, 2, 4, metal === STEEL ? GOLD : metal);
        s.rect(5, 4, 9, 8, metal === STEEL ? GOLD : metal);
        s.rect(5, 3, 9, 1, metal === STEEL ? lit(GOLD, 0.2) : metal);
        s.rect(10, 7, 4, 1, BLACK); s.rect(12, 5, 1, 5, BLACK);
      }
      // Skin-Extra: Hörner
      if (hc.skinExtra === 'horns') {
        const Hn = col(236, 226, 204), Ht = col(70, 50, 40);
        for (const [x, y] of [[5, 4], [4, 3], [4, 2]]) s.set(x, y, Hn); s.set(5, 1, Ht);
        for (const [x, y] of [[13, 4], [14, 3], [14, 2]]) s.set(x, y, Hn); s.set(13, 1, Ht);
      }
    });
  }

  // Waffen: Griff links (Drehpunkt), Spitze rechts
  function weaponSprite(id, A) {
    const key = `wpn:${id}:${A.k}`;
    switch (id) {
      case 'VANGUARD': return { s: build(key, 15, 5, (s) => { s.rect(0, 2, 2, 1, WOOD); s.rect(2, 0, 1, 5, GOLD); s.rect(3, 1, 11, 3, STEEL); s.set(14, 2, STEEL); s.rect(3, 1, 10, 1, WHITE); }), px: 1, py: 2 };
      case 'ARCANIST': return { s: build(key, 17, 5, (s) => { s.rect(0, 2, 13, 1, WOOD); s.set(12, 1, WOOD); s.set(12, 3, WOOD); s.poly([[13, 2], [15, 0], [17, 2], [15, 4]], GLOW(A)); s.set(15, 1, GLOW(WHITE)); }), px: 4, py: 2 };
      case 'SHADOWBLADE': return { s: build(key, 9, 3, (s) => { s.rect(0, 1, 2, 1, BLACK); s.rect(2, 0, 1, 3, A); s.rect(3, 1, 5, 1, STEEL); s.set(8, 1, WHITE); }), px: 1, py: 1 };
      case 'BARBARIAN': return { s: build(key, 15, 9, (s) => { s.rect(0, 4, 13, 1, WOOD); s.poly([[10, 4], [11, 0], [14, 1], [15, 4], [14, 7], [11, 8]], STEEL); s.line(14, 1, 14, 7, WHITE); }), px: 1, py: 4 };
      case 'RANGER': return { s: build(key, 6, 15, (s) => { s.line(1, 0, 3, 3, WOOD); s.line(3, 3, 4, 7, WOOD); s.line(4, 7, 3, 11, WOOD); s.line(3, 11, 1, 14, WOOD); s.line(1, 0, 1, 14, col(230, 230, 210)); s.set(4, 7, A); }, { shade: false }), px: 3, py: 7 };
      case 'MONK': return { s: build(key, 5, 5, (s) => { s.rect(0, 1, 4, 3, SKIN); s.rect(0, 1, 2, 3, col(240, 236, 220)); s.set(4, 2, SKIN); s.set(3, 1, drk(SKIN, 0.2)); }), px: -3, py: 2 };
      case 'ALCHEMIST': return { s: build(key, 7, 9, (s) => { s.rect(2, 0, 3, 1, WOOD); s.rect(2, 1, 3, 2, col(200, 220, 235)); s.disc(3, 5.5, 3, col(200, 220, 235)); s.ell(3, 6.5, 2.4, 1.6, GLOW(A)); s.set(2, 4, GLOW(WHITE)); }), px: -2, py: 5 };
      case 'CRYOMANCER': return { s: build(key, 18, 7, (s) => { s.rect(0, 3, 13, 1, col(200, 220, 240)); s.set(4, 2, A); s.set(8, 4, A); s.poly([[12, 3], [15, 0], [18, 3], [15, 6]], GLOW(col(150, 225, 255))); s.set(15, 2, GLOW(WHITE)); s.set(14, 3, GLOW(A)); }), px: 4, py: 3 };
      case 'SUMMONER': return { s: build(key, 18, 9, (s) => { s.rect(0, 4, 12, 1, col(220, 214, 196)); s.set(3, 3, col(220, 214, 196)); s.set(7, 5, col(220, 214, 196)); s.disc(14, 4, 3.4, col(226, 220, 200)); s.set(13, 3, GLOW(A)); s.set(15, 3, GLOW(A)); s.rect(13, 6, 3, 1, BLACK); s.set(17, 0, GLOW(A)); s.set(16, 0, GLOW(lit(A, 0.5))); }), px: 4, py: 4 };
      default: return { s: build(key, 15, 8, (s) => { s.rect(0, 3, 10, 2, WOOD); s.rect(10, 0, 5, 8, GOLD); s.rect(10, 0, 5, 1, lit(GOLD, 0.3)); s.rect(11, 3, 3, 2, A); }), px: 1, py: 4 };
    }
  }

  /** Zeichnet den Kämpfer (Pixel-Art). */
  function drawHero(ctx, p, sx, sy, t, opts) {
    const hc = p.heroClass;
    const moving = Math.hypot(p.vx, p.vy) > 10;
    const frame = moving ? Math.floor(t * 9) % 4 : 0;
    const flip = Math.cos(p.facingAngle) < 0;
    const ART = CH.ART;
    const spr = ART ? ART.hero(hc, frame) : heroSprite(hc, frame);
    const flash = p.hitFlashTimer > 0;
    const bob = moving && (frame === 1 || frame === 3) ? -1 : 0;
    const baseY = sy + p.radius * 0.75 + bob;
    // Riesentrank (Alchemist): größer
    const gs = p.hasStatus && p.hasStatus('GIANT') ? 1.3 : 1;
    if (gs !== 1) { ctx.save(); ctx.translate(sx, baseY); ctx.scale(gs, gs); ctx.translate(-sx, -baseY); }
    // Waffe
    const W = ART ? ART.weapon(hc.id, hc.accentColor) : weaponSprite(hc.id, fromC(hc.accentColor));
    let ang = p.facingAngle;
    if (p.attackTimer > 0 && ['VANGUARD', 'BARBARIAN', 'PALADIN'].includes(hc.id)) {
      const since = p.getEffectiveAttackCooldown() - p.attackTimer;
      if (since < 0.18) { const k = since / 0.18; ang += (flip ? 1 : -1) * (-1.4 + 2.8 * (1 - (1 - k) * (1 - k))); }
    }
    const handX = sx + (flip ? -1 : 1) * (ART ? ART.HERO_ANCHOR.handX : 5) * PS, handY = baseY - (ART ? ART.HERO_ANCHOR.handY : 8) * PS;
    // Mönch: Faust stößt beim Schlag nach vorne
    let jab = 0;
    if (hc.id === 'MONK' && p.attackTimer > 0) {
      const since = p.getEffectiveAttackCooldown() - p.attackTimer;
      jab = since < 0.1 ? Math.sin(since / 0.1 * Math.PI) * 9 : 0;
    }
    if (hc.id === 'MONK' && p.kickTimer > 0) jab = 8;
    const drawW = () => {
      ctx.save(); ctx.translate(handX, handY); ctx.rotate(ang); ctx.translate(jab, 0);
      if (flip) ctx.scale(1, -1);
      const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(flash ? W.s.flash : W.s.cv, -(W.px + 1) * PS, -(W.py + 1) * PS, W.s.w * PS, W.s.h * PS);
      ctx.imageSmoothingEnabled = prev;
      ctx.restore();
    };
    const behind = Math.sin(ang) < -0.35;
    if (behind) drawW();
    if (ART) blit(ctx, spr, sx, baseY, ART.HERO_ANCHOR.ax, ART.HERO_ANCHOR.ay, flip, flash);
    else blit(ctx, spr, sx, baseY, 9, 23, flip, flash);
    if (!behind) drawW();
    if (gs !== 1) ctx.restore();
  }

  /** Skelett-Diener des Totenbeschwörers (12×17). */
  function minionSprite(f, A) {
    return build(`minion:${f}:${A.k}`, 13, 17, (s) => {
      const B = col(226, 220, 200), Bd = col(168, 160, 140);
      s.rect(4, 13 - (f ? 1 : 0), 1, 4, Bd); s.rect(7, 13 - (f ? 0 : 1), 1, 4, Bd);
      s.rect(4, 11, 4, 2, Bd);
      s.rect(5, 6, 2, 5, B); for (const y of [7, 9]) s.rect(3, y, 6, 1, B);
      s.rect(2, 7, 1, 4, Bd); s.rect(9, 7, 1, 3, Bd);
      s.disc(6, 3, 3, B);
      s.set(5, 3, GLOW(A)); s.set(7, 3, GLOW(A)); s.rect(5, 5, 3, 1, BLACK);
      s.rect(10, 2, 1, 7, STEEL); s.set(10, 1, WHITE); s.rect(9, 8, 3, 1, WOOD);
    });
  }
  function drawMinion(ctx, m, sx, sy, t, A) {
    // Pose: Ausholen/Zuschlagen beim Angriff, sonst 4-Bild-Laufzyklus
    const f = m.swing > 0 ? (m.swing > 0.17 ? 4 : 5) : m.moving ? Math.floor(m.anim * 9) % 4 : 0;
    const rise = m.rise > 0 ? 1 - m.rise / 0.45 : 1;
    const fade = m.life < 1.5 ? 0.4 + 0.6 * (m.life / 1.5) : 1;
    ctx.save();
    ctx.globalAlpha *= fade;
    const sc = m.scale || 1;
    ctx.beginPath(); ctx.rect(sx - 30 * sc, sy - 60 * sc, 60 * sc, 60 * sc + 10); ctx.clip();
    if (CH.ART && CH.ART.minion) blit(ctx, CH.ART.minion(f, A, m.king, m.lvl), sx, sy + 9 + (1 - rise) * 30, 10, 24, Math.cos(m.facing) < 0, false, sc);
    else blit(ctx, minionSprite(f, A), sx, sy + 9 + (1 - rise) * 30, 6, 16, Math.cos(m.facing) < 0, false);
    ctx.restore();
  }

  // ------------------------------------------------------------------ Gegner
  function slimeSprite(elder, sq, color, angry) {
    const C = fromC(color);
    const w = elder ? 24 : 17, h = elder ? 20 : 14;
    const key = `slime:${elder}:${sq}:${C.k}:${angry}`;
    return build(key, w, h, (s) => {
      const rx = (w / 2 - 1) * (sq === 0 ? 1 : sq === 1 ? 0.88 : 0.76);
      const ry = (h - 1) * (sq === 0 ? 0.72 : sq === 1 ? 0.86 : 1);
      const cx = (w - 1) / 2, by = h - 1;
      s.ell(cx, by, rx, ry, C);
      for (let x = 0; x < w; x++) s.clear(x, by + 1);
      // flachere Unterkante
      s.rect(Math.round(cx - rx + 1), by - 1, Math.round(rx * 2 - 1), 2, drk(C, 0.18));
      // Glanz
      const top = by - ry;
      s.set(cx - rx * 0.45, top + ry * 0.35, GLOW(WHITE)); s.set(cx - rx * 0.45 + 1, top + ry * 0.3, GLOW(WHITE));
      s.set(cx - rx * 0.55, top + ry * 0.45, GLOW(lit(C, 0.6)));
      // Gesicht
      const ey = Math.round(by - ry * 0.55), ex1 = Math.round(cx - rx * 0.35), ex2 = Math.round(cx + rx * 0.35);
      const es = elder ? 4 : 3;
      for (const ex of [ex1, ex2]) {
        const x0 = ex - Math.floor(es / 2), y0 = ey - Math.floor(es / 2);
        s.rect(x0, y0, es, es, EYE_W);
        const ps = elder ? 2 : 1;
        s.rect(x0 + es - ps, y0 + 1, ps, ps + (elder ? 0 : 1), EYE_B);
        if (angry) {
          // böse Augenbrauen: außen hoch, innen tief
          const inner = ex === ex1 ? x0 + es - 1 : x0, outer = ex === ex1 ? x0 : x0 + es - 1;
          s.set(outer, y0 - 2, EYE_B); s.set((outer + inner) / 2, y0 - 2 + 1, EYE_B); s.set(inner, y0 - 1, EYE_B);
        }
      }
      if (angry) { s.rect(cx - 2, ey + es, 5, 1, EYE_B); s.set(cx - 1, ey + es + 1, EYE_W); s.set(cx + 2, ey + es + 1, EYE_W); }
      else { s.set(cx - 1, ey + es + 1, EYE_B); s.set(cx, ey + es + 2, EYE_B); s.set(cx + 1, ey + es + 1, EYE_B); s.set(ex1 - 2, ey + es, GLOW(col(255, 140, 160))); s.set(ex2 + es, ey + es, GLOW(col(255, 140, 160))); }
      if (elder) { s.rect(cx + 2, by - 4, 5, 1, col(230, 225, 205)); s.set(cx + 2, by - 5, col(230, 225, 205)); s.set(cx + 6, by - 3, col(230, 225, 205)); }
    });
  }

  function enemySprite(e, t) {
    // Neue Pixel-Art (art_monsters.js) zuerst, alte Sprites nur als Rückfall
    if (CH.ART && CH.ART.enemy) { const d = CH.ART.enemy(e, t); if (d) return d; }
    const id = e.type.id, C = fromC(e.type.color);
    switch (id) {
      case 'SLIME': case 'ELDER_SLIME': {
        const hop = e.hop || 0;
        const sq = hop < 0.3 ? 0 : hop < 0.7 ? 1 : 2;
        return { s: slimeSprite(id === 'ELDER_SLIME', sq, e.type.color, id === 'ELDER_SLIME' || e.elite), ax: id === 'ELDER_SLIME' ? 12 : 8.5, ay: id === 'ELDER_SLIME' ? 19 : 13, lift: hop * e.radius * 0.45 };
      }
      case 'BOMBER': {
        const f = e.armed ? 0 : Math.floor(t * 14 + e.animOffset) % 2;
        const hot = e.armed && Math.sin(t * (18 + 40 * (e.fuseProgress || 0))) > 0;
        return { s: build(`bomb:${f}:${hot}`, 16, 12, (s) => {
          for (let i = 0; i < 3; i++) { const lx = 4 + i * 4, o = (i + f) % 2; s.set(lx - o, 10, BLACK); s.set(lx + o, 11, BLACK); s.set(lx - o, 1, BLACK); s.set(lx + o, 0, BLACK); }
          s.ell(7, 6, 6, 4, hot ? col(255, 90, 50) : col(70, 44, 30));
          s.rect(7, 2, 1, 8, drk(col(70, 44, 30), 0.4));
          s.ell(13, 6, 2, 2, col(36, 24, 18));
          const sp = GLOW(hot ? WHITE : col(255, 150, 50));
          s.set(4, 4, sp); s.set(10, 4, sp); s.set(4, 8, sp); s.set(10, 8, sp); s.set(7, 6, sp);
          s.line(1, 5, 0, 3, col(150, 130, 100)); s.set(0, 2, GLOW(col(255, 240, 150)));
        }), ax: 8, ay: 11 };
      }
      case 'SKELETON_ARCHER': {
        const aim = e.telegraphing ? 1 : 0;
        return { s: build(`skel:${aim}`, 16, 22, (s) => {
          const B = col(228, 222, 200), Bd = col(170, 162, 140);
          s.rect(6, 19, 1, 3, Bd); s.rect(9, 19, 1, 3, Bd); s.rect(5, 21, 2, 1, Bd); s.rect(9, 21, 2, 1, Bd);
          s.rect(6, 17, 4, 2, Bd);
          s.rect(7, 10, 2, 7, B);
          for (const y of [11, 13, 15]) s.rect(5, y, 6, 1, B);
          s.rect(4, 11, 1, 5, Bd); s.rect(11, 11, 1, 4, Bd);
          s.disc(8, 5, 4, B); s.rect(6, 8, 5, 2, B);
          s.rect(6, 4, 2, 2, BLACK); s.rect(9, 4, 2, 2, BLACK);
          s.set(7, 5, GLOW(col(255, aim ? 50 : 110, 60))); s.set(10, 5, GLOW(col(255, aim ? 50 : 110, 60)));
          s.set(8, 7, BLACK); s.rect(7, 9, 3, 1, BLACK); s.set(8, 9, B);
          s.line(13, 6, 14, 10, WOOD); s.line(14, 10, 14, 14, WOOD); s.line(14, 14, 13, 18, WOOD);
          s.line(13, 6, 13 - aim * 2, 12, col(230, 230, 210)); s.line(13 - aim * 2, 12, 13, 18, col(230, 230, 210));
          s.set(12, 12, B);
        }), ax: 8, ay: 21 };
      }
      case 'BERSERKER': {
        const wind = e.telegraphing ? 1 : 0;
        const f = Math.floor(t * 8 + e.animOffset) % 2;
        return { s: build(`orc:${wind}:${f}:${C.k}`, 22, 24, (s) => {
          const G = col(110, 160, 70), Gd = col(80, 122, 52);
          s.rect(7, 19 - f, 3, 4, col(70, 50, 40)); s.rect(12, 19 - (1 - f), 3, 4, col(70, 50, 40));
          s.rect(6, 22, 4, 2, BOOT); s.rect(12, 22, 4, 2, BOOT);
          s.rect(5, 11, 12, 9, C); s.rect(5, 17, 12, 2, col(90, 60, 40)); s.set(11, 17, GOLD);
          s.ell(5, 12, 3, 2, STEEL); s.ell(17, 12, 3, 2, STEEL);
          s.rect(2, 13, 3, 6, G); s.rect(17, 13, 3, 6, G);
          s.disc(11, 7, 5, G);
          s.rect(6, 2, 11, 3, STEEL); s.rect(10, 1, 2, 5, drk(STEEL, 0.35));
          s.line(5, 4, 3, 0, WHITE); s.line(17, 4, 19, 0, WHITE); s.set(3, 1, WHITE); s.set(19, 1, WHITE);
          const ec = GLOW(wind ? col(255, 60, 30) : col(255, 210, 60));
          s.rect(8, 6, 2, 1, ec); s.rect(13, 6, 2, 1, ec);
          s.rect(8, 5, 2, 1, Gd); s.rect(13, 5, 2, 1, Gd);
          s.rect(9, 10, 5, 1, col(50, 30, 20));
          s.set(9, 9, WHITE); s.set(13, 9, WHITE); s.set(9, 8, WHITE); s.set(13, 8, WHITE);
        }), ax: 11, ay: 23 };
      }
      case 'NECROMANCER': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: build(`witch:${cast}:${C.k}`, 20, 28, (s) => {
          const R = C, Rd = drk(C, 0.45);
          s.poly([[5, 13], [13, 13], [16, 27], [2, 27]], R);
          s.rect(3, 26, 13, 1, Rd);
          s.rect(8, 14, 2, 12, drk(C, 0.25));
          s.disc(9, 11, 4, col(20, 12, 28));
          s.set(8, 11, GLOW(cast ? col(220, 255, 170) : col(230, 180, 255))); s.set(11, 11, GLOW(cast ? col(220, 255, 170) : col(230, 180, 255)));
          s.rect(2, 7, 15, 2, Rd);
          s.poly([[5, 7], [13, 7], [13, 2], [15, 0], [10, 3]], Rd);
          s.rect(5, 6, 9, 1, lit(C, 0.3));
          s.rect(17, 6, 1, 21, WOOD);
          s.disc(17, 4, 2, GLOW(cast ? col(240, 200, 255) : col(190, 100, 255)));
          s.set(16, 3, GLOW(WHITE));
          s.rect(15, 16, 2, 2, col(200, 190, 210));
        }), ax: 9, ay: 27 };
      }
      case 'WRAITH': {
        const f = Math.floor(t * 6 + e.animOffset) % 2;
        return { s: build(`ghost:${f}:${C.k}`, 18, 22, (s) => {
          s.disc(9, 8, 7, C);
          s.rect(2, 8, 15, 8, C);
          for (let x = 2; x < 17; x++) { const wv = ((x + f * 2) % 4) < 2 ? 2 : 0; for (let y = 16; y < 18 + wv; y++) s.set(x, y, C); }
          s.rect(5, 6, 3, 4, BLACK); s.rect(10, 6, 3, 4, BLACK);
          s.set(6, 7, GLOW(col(200, 255, 250))); s.set(11, 7, GLOW(col(200, 255, 250)));
          s.rect(7, 12, 4, 2, BLACK);
          s.set(0, 11, C); s.set(1, 10, C); s.set(17, 11, C); s.set(16, 10, C);
        }), ax: 9, ay: 21, alpha: true };
      }
      case 'SPIDER': {
        const f = Math.floor(t * 12 + e.animOffset) % 2;
        return { s: build(`spider:${f}:${C.k}`, 22, 14, (s) => {
          const L = drk(C, 0.45);
          for (let i = 0; i < 4; i++) {
            const lx = 6 + i * 3, o = (i + f) % 2;
            s.line(lx, 6, lx - 3 - o, 2, L); s.line(lx - 3 - o, 2, lx - 5, 9 - o, L);
            s.line(lx + 2, 8, lx + 4 + o, 4, L); s.line(lx + 4 + o, 4, lx + 6, 13 - o, L);
          }
          s.ell(7, 8, 5, 4, C);
          s.set(5, 6, col(230, 60, 70)); s.set(6, 7, col(230, 60, 70)); s.set(7, 6, col(230, 60, 70));
          s.ell(14, 8, 3.4, 3, drk(C, 0.2));
          for (const [x, y] of [[15, 6], [17, 7], [15, 8], [17, 9]]) s.set(x, y, GLOW(col(255, 60, 60)));
          s.set(18, 10, WHITE); s.set(17, 11, WHITE);
        }), ax: 11, ay: 13 };
      }
      case 'GOLEM': {
        const f = Math.floor(t * 4 + e.animOffset) % 2;
        const broken = e.hp <= e.maxHp * 0.5 ? 1 : 0;
        const stomp = (e.windup || 0) > 0 ? 1 : 0;
        return { s: build(`golem:${f}:${broken}:${stomp}`, 28, 28, (s) => {
          const S = col(140, 132, 122), Sd = col(104, 98, 92), M = col(90, 140, 70);
          s.rect(7, 22 - f, 5, 6, Sd); s.rect(16, 22 - (1 - f), 5, 6, Sd);
          s.ell(14, 15, 10, 8, S);
          s.ell(14, 8, 6, 5, S);
          const ay = stomp ? 2 : 0;
          s.ell(3, 13 - ay * 3, 3, 6, Sd); s.ell(25, 13 - ay * 3, 3, 6, Sd);
          s.rect(1, 18 - ay * 6, 5, 4, S); s.rect(22, 18 - ay * 6, 5, 4, S);
          s.rect(10, 7, 3, 2, GLOW(col(255, stomp ? 90 : 170, 60))); s.rect(15, 7, 3, 2, GLOW(col(255, stomp ? 90 : 170, 60)));
          s.rect(11, 11, 6, 1, Sd);
          for (const [x, y] of [[8, 14], [19, 17], [12, 19], [17, 3], [6, 11]]) s.set(x, y, M);
          s.set(9, 14, M); s.set(20, 17, M);
          if (broken) { s.line(10, 12, 13, 18, col(40, 32, 30)); s.line(13, 18, 11, 22, col(40, 32, 30)); s.line(19, 9, 17, 14, col(40, 32, 30)); s.set(14, 16, GLOW(col(255, 140, 60))); }
          else { s.rect(9, 13, 10, 1, lit(S, 0.25)); }
        }), ax: 14, ay: 27 };
      }
      case 'MUSHROOM': {
        const f = Math.floor(t * 5 + e.animOffset) % 2;
        const puff = (e.casting || 0) > 0 ? 1 : 0;
        return { s: build(`shroom:${f}:${puff}:${C.k}`, 20, 22, (s) => {
          const St = col(236, 226, 200);
          s.rect(6, 19 - f, 3, 3, drk(St, 0.3)); s.rect(11, 19 - (1 - f), 3, 3, drk(St, 0.3));
          s.ell(10, 15, 5, 5, St);
          s.set(8, 15, BLACK); s.set(12, 15, BLACK); s.rect(9, 17, 3, 1, drk(St, 0.5));
          s.set(7, 13, BLACK); s.set(13, 13, BLACK);
          const capY = puff ? 6 : 7;
          s.ell(10, capY, 9.5, 5.5, puff ? lit(C, 0.15) : C);
          s.rect(1, capY + 2, 19, 2, drk(C, 0.35));
          for (const [x, y] of [[5, capY - 2], [10, capY - 4], [14, capY - 1], [8, capY + 1], [16, capY + 2], [3, capY + 1]]) s.disc(x, y, 1, col(250, 244, 230));
        }), ax: 10, ay: 21 };
      }
      case 'BAT': {
        const f = Math.floor(t * 14 + e.animOffset * 3) % 3;
        return { s: build(`bat:${f}:${C.k}`, 22, 12, (s) => {
          const Wn = drk(C, 0.3);
          const wy = [0, 4, 7][f];
          s.poly([[9, 5], [1, wy], [0, wy + 4], [3, wy + 3], [5, wy + 5], [9, 8]], Wn);
          s.poly([[13, 5], [21, wy], [22, wy + 4], [19, wy + 3], [17, wy + 5], [13, 8]], Wn);
          s.ell(11, 6, 3, 3.6, C);
          s.set(9, 2, C); s.set(13, 2, C); s.set(9, 1, C); s.set(13, 1, C);
          s.set(10, 5, GLOW(col(255, 70, 70))); s.set(12, 5, GLOW(col(255, 70, 70)));
          s.set(10, 8, WHITE); s.set(12, 8, WHITE);
        }), ax: 11, ay: 11, fly: true };
      }
      case 'FROST_MAGE': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: build(`fmage:${cast}:${C.k}`, 20, 27, (s) => {
          const R = col(70, 110, 190), Rl = col(200, 230, 255);
          s.poly([[5, 12], [13, 12], [16, 26], [2, 26]], R);
          s.rect(8, 12, 2, 14, Rl); s.rect(3, 25, 13, 1, Rl);
          s.disc(9, 9, 4, R);
          s.ell(10, 10, 2.6, 2.6, col(214, 226, 240));
          s.rect(8, 12, 5, 3, col(240, 246, 255)); s.set(10, 15, col(240, 246, 255));
          s.set(9, 9, GLOW(col(120, 220, 255))); s.set(11, 9, GLOW(col(120, 220, 255)));
          s.poly([[5, 6], [13, 6], [10, 0]], R); s.rect(5, 6, 9, 1, Rl);
          s.rect(17, 7, 1, 19, col(200, 220, 240));
          s.poly([[17, 0], [19, 3], [17, 7], [15, 3]], GLOW(cast ? col(230, 250, 255) : col(130, 210, 255)));
          s.set(17, 2, GLOW(WHITE));
        }), ax: 9, ay: 26 };
      }
      case 'SHIELD_KNIGHT': {
        const f = Math.floor(t * 7 + e.animOffset) % 2;
        const bash = e.knightPhase === 'BASH' || e.knightPhase === 'WIND' ? 1 : 0;
        return { s: build(`knight:${f}:${bash}`, 24, 25, (s) => {
          const A = col(176, 182, 198), Ad = col(120, 126, 146), Cl = col(60, 70, 120);
          s.rect(7, 20 - f, 3, 4, Ad); s.rect(12, 20 - (1 - f), 3, 4, Ad);
          s.rect(6, 23, 4, 2, BOOT); s.rect(12, 23, 4, 2, BOOT);
          s.rect(6, 11, 10, 10, A); s.rect(7, 13, 8, 5, Cl); s.set(11, 15, GOLD);
          s.rect(4, 12, 3, 6, Ad);
          s.disc(11, 7, 4.5, A);
          s.rect(11, 6, 5, 1, BLACK); s.rect(13, 5, 1, 4, BLACK);
          s.rect(9, 1, 3, 2, col(200, 50, 60)); s.set(8, 2, col(200, 50, 60));
          const sx0 = bash ? 18 : 16;
          s.rect(sx0, 8, 5, 14, col(150, 110, 60));
          s.rect(sx0, 8, 5, 1, GOLD); s.rect(sx0, 21, 5, 1, GOLD); s.rect(sx0 + 4, 8, 1, 14, GOLD);
          s.rect(sx0 + 1, 13, 3, 3, Cl); s.set(sx0 + 2, 14, GOLD);
        }), ax: 11, ay: 24 };
      }

      // ================================================================ Lava-Welt
      case 'LAVA_SLIME': {
        const hop = e.hop || 0, sq = Math.round(hop * 2);
        return { s: build(`lslime:${sq}`, 22, 18, (s) => {
          const L = col(255, 120, 40), D = col(150, 40, 20), Y = col(255, 210, 90);
          s.ell(11, 11 + sq, 10, 7 - sq, D);
          s.ell(11, 10 + sq, 9, 6 - sq, L);
          for (const [x, y] of [[6, 9], [14, 12], [10, 14], [16, 8]]) s.set(x, y + sq, GLOW(Y));
          s.rect(4, 15, 3, 2, D); s.rect(15, 15, 2, 2, D);
          s.rect(7, 8 + sq, 2, 3, BLACK); s.rect(13, 8 + sq, 2, 3, BLACK); s.set(8, 8 + sq, GLOW(Y)); s.set(14, 8 + sq, GLOW(Y));
          s.line(6, 7 + sq, 9, 8 + sq, BLACK); s.line(16, 7 + sq, 13, 8 + sq, BLACK);
        }), ax: 11, ay: 17 };
      }
      case 'SALAMANDER': {
        const f = Math.floor(t * 12 + e.animOffset) % 2, open = (e.windup || 0) > 0 ? 1 : 0;
        return { s: build(`sala:${f}:${open}`, 28, 14, (s) => {
          const B = col(230, 80, 40), D = col(150, 40, 20), Y = col(255, 200, 80);
          s.poly([[0, 8], [7, 6], [8, 9]], D); // Schwanz
          s.ell(12, 8, 7, 3.4, B);
          for (let x = 7; x < 18; x += 3) s.set(x, 5, Y);
          s.rect(8, 10 + f, 2, 3, D); s.rect(15, 10 + (1 - f), 2, 3, D);
          s.ell(21, 7, 5, 3, B);
          s.set(23, 5, GLOW(Y)); s.set(22, 5, BLACK);
          if (open) { s.rect(24, 8, 4, 1, BLACK); s.set(27, 7, GLOW(Y)); s.set(27, 9, GLOW(col(255, 120, 40))); }
          else s.rect(23, 8, 3, 1, D);
        }), ax: 13, ay: 13 };
      }
      case 'FIRE_SKULL': {
        const f = Math.floor(t * 10 + e.animOffset) % 3;
        return { s: build(`fskull:${f}`, 18, 22, (s) => {
          const B = col(236, 228, 206), Fl = col(255, 150, 50), Y = col(255, 230, 120);
          for (let i = 0; i < 6; i++) { const h = 4 + ((i + f) % 3) * 2; s.rect(3 + i * 2, 8 - h, 2, h, GLOW(i % 2 ? Fl : Y)); }
          s.disc(9, 12, 6.5, B);
          s.rect(6, 17, 7, 3, B);
          s.rect(5, 10, 3, 3, BLACK); s.rect(11, 10, 3, 3, BLACK);
          s.set(6, 11, GLOW(Fl)); s.set(12, 11, GLOW(Fl));
          s.set(9, 14, BLACK); s.rect(7, 18, 1, 2, BLACK); s.rect(9, 18, 1, 2, BLACK); s.rect(11, 18, 1, 2, BLACK);
        }), ax: 9, ay: 21, fly: true };
      }
      case 'IMP': {
        const f = Math.floor(t * 10 + e.animOffset) % 2;
        return { s: build(`imp:${f}`, 20, 22, (s) => {
          const R = col(200, 50, 60), D = col(120, 24, 36), Y = col(255, 210, 90);
          s.poly([[2, 6 + f * 2], [7, 9], [6, 13]], D); s.poly([[18, 6 + f * 2], [13, 9], [14, 13]], D); // Flügel
          s.rect(7, 13, 6, 6, R); s.rect(7, 19, 2, 3, D); s.rect(11, 19, 2, 3, D);
          s.disc(10, 9, 4, R);
          s.set(7, 4, D); s.set(6, 3, D); s.set(13, 4, D); s.set(14, 3, D); // Hörner
          s.set(9, 9, GLOW(Y)); s.set(11, 9, GLOW(Y)); s.rect(9, 11, 3, 1, BLACK);
          s.line(13, 18, 17, 20, D); s.set(18, 19, D);
          s.disc(4, 15, 2, GLOW(col(255, 140, 50))); s.set(4, 14, GLOW(Y));
        }), ax: 10, ay: 21, fly: true };
      }
      case 'MAGMA_GOLEM': {
        const f = Math.floor(t * 4 + e.animOffset) % 2, stomp = (e.windup || 0) > 0 ? 1 : 0;
        return { s: build(`mgolem:${f}:${stomp}`, 28, 28, (s) => {
          const S = col(70, 44, 40), Sd = col(48, 30, 28), L = col(255, 120, 40), Y = col(255, 210, 90);
          s.rect(7, 22 - f, 5, 6, Sd); s.rect(16, 22 - (1 - f), 5, 6, Sd);
          s.ell(14, 15, 10, 8, S);
          s.ell(14, 8, 6, 5, S);
          const ay = stomp ? 6 : 0;
          s.ell(3, 13 - ay / 2, 3, 6, Sd); s.ell(25, 13 - ay / 2, 3, 6, Sd);
          s.rect(1, 18 - ay, 5, 4, S); s.rect(22, 18 - ay, 5, 4, S);
          for (const [a, b, c2, d] of [[8, 12, 12, 19], [18, 10, 15, 17], [13, 4, 15, 9], [20, 16, 22, 20]]) s.line(a, b, c2, d, GLOW(L));
          s.set(14, 15, GLOW(Y)); s.set(10, 16, GLOW(Y));
          s.rect(10, 7, 3, 2, GLOW(Y)); s.rect(15, 7, 3, 2, GLOW(Y));
        }), ax: 14, ay: 27 };
      }
      case 'ASH_PRIEST': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: build(`ash:${cast}`, 20, 27, (s) => {
          const Rb = col(70, 64, 66), Rl = col(150, 140, 140), O = col(255, 140, 50);
          s.poly([[5, 11], [13, 11], [16, 26], [2, 26]], Rb);
          s.rect(8, 11, 2, 15, O); s.rect(3, 25, 13, 1, Rl);
          s.disc(9, 7, 5, Rb); s.ell(10, 8, 3, 3, BLACK);
          s.set(9, 8, GLOW(O)); s.set(11, 8, GLOW(O));
          s.rect(17, 5, 1, 21, col(90, 70, 60));
          s.disc(17, 4, 2.5, GLOW(cast ? col(255, 220, 120) : O));
          for (const [x, y] of [[2, 4], [4, 1], [15, 0]]) s.set(x, y, col(120, 110, 110));
        }), ax: 9, ay: 26 };
      }
      case 'BOSS_IGNAR': {
        const f = Math.floor(t * 5) % 2, open = (e.windup || 0) > 0 || (e.breathing) ? 1 : 0;
        return { s: build(`ignar:${f}:${open}:${e.bossPhase}`, 40, 36, (s) => {
          const B = e.bossPhase === 2 ? col(200, 50, 30) : col(170, 60, 36), D = col(100, 30, 20), Y = col(255, 210, 90), L = col(255, 130, 40);
          // Flügel
          s.poly([[14, 12], [2, 2 + f * 2], [0, 14], [4, 12], [6, 18], [14, 20]], D);
          s.poly([[26, 12], [38, 2 + f * 2], [40, 14], [36, 12], [34, 18], [26, 20]], D);
          s.ell(20, 22, 10, 9, B);
          s.ell(20, 24, 6, 6, col(240, 170, 90));
          s.rect(12, 29, 5, 6, D); s.rect(23, 29, 5, 6, D);
          s.disc(20, 10, 7, B);
          // Hörner
          s.line(14, 6, 11, 0, col(230, 220, 200)); s.line(26, 6, 29, 0, col(230, 220, 200));
          s.rect(16, 9, 3, 2, GLOW(Y)); s.rect(22, 9, 3, 2, GLOW(Y));
          if (open) { s.rect(16, 14, 9, 3, BLACK); s.rect(17, 15, 7, 1, GLOW(L)); }
          else s.rect(17, 14, 7, 1, D);
          for (const [x, y] of [[14, 20], [26, 23], [20, 30]]) s.set(x, y, GLOW(L));
        }), ax: 20, ay: 35, scale: 1.55 };
      }
      // ================================================================ Welt der Toten
      case 'ZOMBIE': {
        const f = Math.floor(t * 4 + e.animOffset) % 2;
        return { s: build(`zombie:${f}`, 20, 25, (s) => {
          const Sk = col(120, 150, 100), Cl = col(80, 70, 90), D = col(60, 50, 50);
          s.rect(6, 19 - f, 3, 6, D); s.rect(11, 19 - (1 - f), 3, 6, D);
          s.rect(5, 11, 10, 9, Cl); s.rect(6, 16, 3, 2, col(110, 40, 40)); s.set(12, 13, Sk);
          s.rect(10, 12, 9, 3, Sk); s.rect(12, 9, 2, 3, Sk); // Arme nach vorne
          s.disc(10, 7, 4.5, Sk);
          s.set(9, 6, BLACK); s.set(12, 6, GLOW(col(255, 230, 120))); s.rect(10, 9, 3, 1, col(60, 30, 30));
          s.set(7, 3, D); s.set(8, 2, D);
        }), ax: 10, ay: 24 };
      }
      case 'GHOUL': {
        const f = Math.floor(t * 10 + e.animOffset) % 2, crouch = (e.windup || 0) > 0 ? 2 : 0;
        return { s: build(`ghoul:${f}:${crouch}`, 22, 20, (s) => {
          const Sk = col(160, 150, 130), D = col(100, 90, 80);
          s.rect(4, 15 - f, 3, 5, D); s.rect(13, 15 - (1 - f), 3, 5, D);
          s.ell(10, 11 + crouch / 2, 7, 4, Sk);
          for (let x = 5; x < 15; x += 2) s.set(x, 9 + crouch / 2, D);
          s.disc(17, 9 + crouch, 3.5, Sk);
          s.set(18, 8 + crouch, GLOW(col(255, 60, 60))); s.rect(17, 11 + crouch, 4, 1, BLACK); s.set(19, 12 + crouch, WHITE);
          s.line(14, 13, 20, 16, D); s.set(21, 16, WHITE);
        }), ax: 10, ay: 19 };
      }
      case 'WISP': {
        const f = Math.floor(t * 8 + e.animOffset) % 3;
        return { s: build(`wisp:${f}`, 16, 20, (s) => {
          const G = col(140, 255, 220), L = col(220, 255, 245);
          s.disc(8, 8, 5.5, GLOW(G));
          s.disc(8, 8, 3, GLOW(L));
          for (let i = 0; i < 3; i++) s.rect(5 + i * 2, 13, 2, 3 + ((i + f) % 3) * 2, GLOW(G));
          s.set(7, 7, BLACK); s.set(9, 7, BLACK);
        }, { outline: false }), ax: 8, ay: 19, fly: true, wisp: true };
      }
      case 'BONE_MAGE': {
        const aim = e.telegraphing ? 1 : 0;
        return { s: build(`bmage:${aim}`, 20, 27, (s) => {
          const R = col(60, 50, 70), B = col(226, 220, 200), G = col(140, 255, 170);
          s.poly([[5, 12], [13, 12], [16, 26], [2, 26]], R);
          for (let y = 14; y < 24; y += 3) s.rect(7, y, 4, 1, B);
          s.disc(9, 8, 5, R); s.ell(10, 9, 3, 3, B);
          s.set(9, 9, GLOW(G)); s.set(11, 9, GLOW(G)); s.rect(9, 11, 3, 1, BLACK);
          s.rect(17, 4, 1, 22, B); s.disc(17, 3, 2.5, B); s.set(17, 3, GLOW(aim ? WHITE : G));
        }), ax: 9, ay: 26 };
      }
      case 'BANSHEE': {
        const f = Math.floor(t * 6 + e.animOffset) % 2, scream = (e.casting || 0) > 0 ? 1 : 0;
        return { s: build(`banshee:${f}:${scream}`, 20, 26, (s) => {
          const W2 = col(200, 225, 255), D = col(120, 150, 200), Hr = col(240, 240, 250);
          s.poly([[4, 10], [16, 10], [18, 24], [2, 24]], W2);
          for (let x = 2; x < 18; x++) if ((x + f) % 3 === 0) s.set(x, 25, W2);
          s.disc(10, 8, 5, W2);
          s.rect(4, 5, 2, 12, Hr); s.rect(14, 5, 2, 12, Hr); s.rect(5, 3, 10, 2, Hr);
          s.rect(8, 7, 2, 2, BLACK); s.rect(11, 7, 2, 2, BLACK);
          if (scream) s.ell(10, 12, 2, 2, BLACK); else s.rect(9, 11, 3, 1, D);
        }), ax: 10, ay: 25, alpha: true };
      }
      case 'GRAVE_KNIGHT': {
        const f = Math.floor(t * 6 + e.animOffset) % 2, sw = (e.windup || 0) > 0 ? 1 : 0;
        return { s: build(`gknight:${f}:${sw}`, 26, 26, (s) => {
          const A = col(90, 100, 120), Ad = col(60, 66, 84), G = col(140, 255, 170), Cl = col(60, 40, 70);
          s.rect(7, 20 - f, 3, 5, Ad); s.rect(12, 20 - (1 - f), 3, 5, Ad);
          s.poly([[4, 11], [18, 11], [19, 22], [3, 22]], Cl);
          s.rect(6, 11, 10, 8, A); s.rect(6, 11, 10, 1, col(140, 150, 170));
          s.disc(11, 7, 4.5, A);
          s.rect(10, 6, 5, 1, BLACK); s.set(11, 6, GLOW(G)); s.set(13, 6, GLOW(G));
          s.rect(9, 1, 1, 3, Ad); s.rect(13, 1, 1, 3, Ad);
          // großes Schwert
          if (sw) { s.rect(14, 0, 2, 14, col(170, 180, 200)); s.rect(12, 13, 6, 1, Ad); }
          else { s.line(16, 18, 25, 4, col(170, 180, 200)); s.rect(15, 17, 4, 1, Ad); }
        }), ax: 11, ay: 25 };
      }
      case 'BOSS_MORWEN': {
        const f = Math.floor(t * 4) % 2, dr = e.draining ? 1 : 0;
        return { s: build(`morwen:${f}:${dr}:${e.bossPhase}`, 36, 40, (s) => {
          const R = col(40, 36, 60), Rl = col(90, 70, 120), G = col(140, 255, 200), B = col(226, 220, 205);
          s.poly([[10, 14], [26, 14], [33, 38], [3, 38]], R);
          for (let x = 3; x < 33; x += 2) if ((x / 2 + f) % 2) s.set(x, 39, R);
          s.rect(16, 14, 4, 24, Rl); s.rect(4, 37, 28, 1, G);
          s.rect(6, 15, 4, 12, R); s.rect(26, 15, 4, 12, R);
          s.disc(18, 9, 6, B);
          s.rect(15, 8, 2, 2, GLOW(G)); s.rect(20, 8, 2, 2, GLOW(G)); s.rect(16, 12, 4, 1, BLACK);
          // Krone
          for (const x of [12, 15, 18, 21, 24]) s.rect(x, 1 + (x % 2), 2, 3, GOLD);
          s.rect(12, 3, 14, 1, GOLD); s.set(18, 2, GLOW(G));
          // Hände mit Seelenfeuer
          s.disc(5, 27, 2.5, GLOW(dr ? WHITE : G)); s.disc(31, 27, 2.5, GLOW(dr ? WHITE : G));
        }), ax: 18, ay: 39, scale: 1.5, alphaBoss: e.bossPhase === 2 };
      }
      default: { // Malakor
        const p2 = e.bossPhase === 2 ? 1 : 0;
        return { s: build(`boss:${p2}:${C.k}`, 36, 36, (s) => {
          s.disc(17.5, 17.5, 17, p2 ? col(150, 30, 40) : C);
          s.disc(17.5, 17.5, 15, drk(C, 0.3));
          s.disc(17.5, 17.5, 11, col(58, 16, 34));
          for (let i = 0; i < 12; i++) { const a = i * TAU / 12; s.set(17.5 + Math.cos(a) * 9.5, 17.5 + Math.sin(a) * 9.5, GLOW(GOLD)); }
          for (let i = 0; i < 36; i += 1) { const a = i * TAU / 36; s.set(17.5 + Math.cos(a) * 16.4, 17.5 + Math.sin(a) * 16.4, GOLD); }
          const ec = GLOW(p2 ? col(255, 70, 40) : col(255, 100, 140));
          s.rect(9, 5, 5, 1, ec); s.rect(22, 5, 5, 1, ec);
          if (p2) { s.line(3, 14, 7, 18, GLOW(col(255, 120, 40))); s.line(31, 20, 28, 25, GLOW(col(255, 120, 40))); }
        }), ax: 17.5, ay: 17.5, center: true };
      }
    }
  }

  function drawEnemy(ctx, e, sx, sy, t, flash) {
    const d = enemySprite(e, t);
    const flip = Math.cos(e.facingAngle) < 0;
    if (d.center) { blit(ctx, d.s, sx, sy, d.ax, d.ay, false, flash); return d; }
    const baseY = sy + e.radius * 0.7 - (d.lift || 0);
    const sc = (e.elite ? 1.15 : 1) * (d.scale || 1);
    // Steht gerade wieder auf: liegt am Boden
    if (e.reviving > 0) {
      ctx.save(); ctx.translate(sx, baseY - 4); ctx.rotate(-Math.PI / 2 * Math.min(1, e.reviving / 0.4));
      ctx.globalAlpha *= 0.85;
      blit(ctx, d.s, 0, 0, d.ax, d.ay, flip, flash, sc);
      ctx.restore(); ctx.globalAlpha = 1;
      return d;
    }
    if (d.wisp) {
      ctx.globalAlpha *= e.phased ? 0.18 : 0.95;
      blit(ctx, d.s, sx, baseY - 10 + Math.sin(t * 5 + e.animOffset) * 3, d.ax, d.ay, flip, flash, sc);
      ctx.globalAlpha = 1;
      return d;
    }
    if (d.alphaBoss) {
      ctx.globalAlpha *= 0.8 + 0.15 * Math.sin(t * 6);
      blit(ctx, d.s, sx, baseY, d.ax, d.ay, flip, flash, sc);
      ctx.globalAlpha = 1;
      return d;
    }
    if (d.fly) {
      blit(ctx, d.s, sx, baseY - 10 + Math.sin(t * 9 + e.animOffset) * 3, d.ax, d.ay, flip, flash, sc);
      return d;
    }
    if (d.alpha) {
      const st = e.wraithState || 'STALK';
      const a = flash ? 1 : st === 'MARK' ? 0.55 - 0.4 * (e.markProgress || 0) : st === 'LUNGE' ? 1 : 0.75 + 0.12 * Math.sin(t * 7 + e.animOffset);
      ctx.globalAlpha *= a;
      blit(ctx, d.s, sx, baseY - 6 + Math.sin(t * 3 + e.animOffset) * 3, d.ax, d.ay, flip, flash, sc);
      ctx.globalAlpha = 1;
    } else blit(ctx, d.s, sx, baseY, d.ax, d.ay, flip, flash, sc);
    return d;
  }

  // ------------------------------------------------------------------ Beute
  function pickupSprite(kind, t, seed) {
    switch (kind) {
      case 'XP_GEM': return build('gem', 7, 9, (s) => {
        const C = col(90, 220, 255);
        s.poly([[3.5, 0], [7, 3], [3.5, 9], [0, 3]], C);
        s.line(1, 3, 5, 3, lit(C, 0.5)); s.set(2, 1, GLOW(WHITE)); s.set(5, 4, drk(C, 0.3)); s.set(4, 6, drk(C, 0.35));
      });
      case 'GOLD_COIN': {
        const f = Math.floor(t * 8 + seed) % 4;
        const w = [7, 5, 2, 5][f];
        return build('coin' + w, 7, 7, (s) => {
          const C = col(255, 200, 50);
          s.ell(3, 3, (w - 1) / 2, 3, C);
          if (w > 3) { s.set(3, 2, drk(C, 0.35)); s.set(3, 3, drk(C, 0.35)); s.set(3, 4, drk(C, 0.35)); s.set(3 - (w > 5 ? 2 : 1), 1, GLOW(WHITE)); }
        });
      }
      case 'HEALTH_POTION': return build('potion', 8, 10, (s) => {
        s.rect(3, 0, 2, 1, WOOD); s.rect(3, 1, 2, 2, col(200, 220, 235));
        s.disc(3.5, 6, 3.4, col(200, 220, 235)); s.ell(3.5, 7, 3, 2, col(230, 50, 70));
        s.set(2, 5, GLOW(WHITE)); s.set(2, 6, GLOW(WHITE));
      });
      default: return build('orb', 8, 8, (s) => {
        const C = col(90, 170, 255);
        s.disc(3.5, 3.5, 3.5, C); s.set(2, 2, GLOW(WHITE)); s.set(3, 2, GLOW(lit(C, 0.6)));
      });
    }
  }
  function drawPickup(ctx, pk, sx, sy, t) {
    const spr = pickupSprite(pk.kind, pk.animTime, pk.x * 0.01);
    blit(ctx, spr, sx, sy + 6, (spr.w - 2) / 2, spr.h - 2, false, false);
  }

  // ------------------------------------------------------------------ Objekte
  function propSprite(prop, unlocked, t) {
    switch (prop.type) {
      case 'CHEST': return build('chest:' + prop.used, 18, 15, (s) => {
        const Wd = col(150, 92, 44), Wl = col(176, 112, 56);
        if (prop.used) {
          s.rect(1, 7, 16, 8, Wd); s.rect(2, 2, 14, 4, Wl); s.rect(2, 6, 14, 2, col(30, 18, 10));
          s.rect(4, 6, 2, 1, GOLD); s.rect(9, 6, 2, 1, GOLD);
          s.rect(1, 7, 16, 1, GOLD);
        } else {
          s.ell(9, 6, 8, 4, Wl); s.rect(1, 6, 16, 9, Wd);
          s.rect(1, 6, 16, 1, GOLD); s.rect(4, 2, 2, 13, GOLD); s.rect(12, 2, 2, 13, GOLD);
          s.rect(8, 7, 3, 3, col(255, 230, 140)); s.set(9, 8, BLACK);
        }
      });
      case 'HEALING_SHRINE': case 'RELIC_ALTAR': {
        const shrine = prop.type === 'HEALING_SHRINE';
        return build(`ped:${shrine}:${prop.used}`, 16, 12, (s) => {
          const St = col(130, 136, 150);
          s.rect(3, 2, 10, 9, St); s.rect(1, 0, 14, 3, lit(St, 0.15)); s.rect(2, 10, 12, 2, drk(St, 0.2));
          s.rect(5, 5, 6, 2, prop.used ? drk(St, 0.3) : GLOW(shrine ? col(90, 240, 150) : col(190, 110, 255)));
        });
      }
      case 'SHOP_DOOR': {
        const st = CH.PX.style || 'vault';
        if (st === 'forest') return build('door:forest', 22, 28, (s) => {
          const Wd = col(150, 100, 56), St = col(214, 180, 96);
          s.rect(2, 10, 18, 18, Wd); for (let y = 12; y < 28; y += 3) s.rect(2, y, 18, 1, drk(Wd, 0.25));
          s.poly([[0, 12], [11, 0], [22, 12]], St); for (let x = 2; x < 21; x += 2) s.line(x, 12, 11, 1, drk(St, 0.2));
          s.rect(7, 16, 8, 12, col(96, 60, 34)); s.disc(11, 17, 4, col(96, 60, 34)); s.set(13, 22, GLOW(GOLD));
          s.rect(3, 15, 3, 3, GLOW(col(255, 220, 140)));
        });
        if (st === 'lava') return build('door:lava', 18, 26, (s) => {
          const Fr = col(60, 44, 44), Ir = col(80, 76, 84);
          s.rect(0, 6, 18, 20, Fr); s.disc(9, 7, 8, Fr);
          s.rect(2, 8, 14, 18, Ir); s.disc(9, 9, 6, Ir);
          for (const [x, y] of [[4, 11], [14, 11], [4, 22], [14, 22], [9, 6]]) s.set(x, y, GLOW(col(255, 140, 50)));
          s.rect(2, 16, 14, 1, drk(Ir, 0.4)); s.set(12, 17, GLOW(col(255, 200, 90)));
        });
        if (st === 'castle') return build('door:castle', 22, 28, (s) => {
          const Fr = col(120, 112, 124), Wd = col(110, 50, 60);
          s.rect(0, 8, 22, 20, Fr); s.disc(11, 9, 10, Fr);
          s.rect(2, 10, 18, 18, Wd); s.disc(11, 11, 8, Wd);
          s.rect(10, 4, 2, 24, drk(Wd, 0.4));
          for (const x of [6, 15]) { s.rect(x, 12, 2, 12, lit(Wd, 0.15)); s.set(x === 6 ? 9 : 12, 18, GLOW(GOLD)); }
          s.rect(2, 10, 18, 1, GOLD);
        });
        if (st === 'dead') return build('door:dead', 18, 26, (s) => {
          const Fr = col(90, 94, 100);
          s.rect(0, 6, 18, 20, Fr); s.disc(9, 7, 8, Fr);
          s.rect(2, 8, 14, 18, col(20, 30, 28)); s.disc(9, 9, 6, col(20, 30, 28));
          s.rect(4, 12, 10, 12, GLOW(col(60, 140, 100)));
          for (const x of [4, 7, 10, 13]) s.rect(x, 4, 1, 22, col(50, 50, 56));
          s.disc(9, 2, 2, col(220, 214, 196)); s.set(8, 2, BLACK); s.set(10, 2, BLACK);
        });
        return build('door', 18, 26, (s) => {
        const Fr = col(90, 84, 92);
        s.rect(0, 6, 18, 20, Fr); s.disc(9, 7, 8, Fr);
        const Wd = col(150, 92, 46);
        s.rect(2, 8, 14, 18, Wd); s.disc(9, 9, 6, Wd);
        for (const x of [5, 9, 13]) s.rect(x, 5, 1, 21, drk(Wd, 0.35));
        s.rect(2, 11, 14, 1, col(60, 60, 70)); s.rect(2, 21, 14, 1, col(60, 60, 70));
        s.set(13, 16, GLOW(GOLD));
      });
      }
      default: return null;
    }
  }
  function drawProp(ctx, prop, sx, sy, unlocked, t) {
    if (prop.type === 'SHOP_DOOR') {
      const spr = propSprite(prop, unlocked, t);
      blit(ctx, spr, sx, sy - 22 + 4, (spr.w - 2) / 2, spr.h - 3, false, false);
      return true;
    }
    if (prop.type === 'EXIT_PORTAL') return false;
    const spr = propSprite(prop, unlocked, t);
    if (!spr) return false;
    blit(ctx, spr, sx, sy + 12, (spr.w - 2) / 2, spr.h - 2, false, false);
    if (prop.type === 'HEALING_SHRINE' || prop.type === 'RELIC_ALTAR') {
      const shrine = prop.type === 'HEALING_SHRINE';
      const c = prop.used ? col(110, 116, 126) : shrine ? col(90, 245, 155) : col(188, 108, 255);
      const cr = build(`crys:${shrine}:${c.k}`, 8, 11, (s) => {
        if (shrine) s.poly([[4, 0], [8, 4], [4, 11], [0, 4]], c); else s.disc(3.5, 5, 3.5, c);
        s.set(3, 2, GLOW(WHITE)); s.set(2, 4, GLOW(lit(c, 0.6)));
      });
      blit(ctx, cr, sx, sy - 14 + Math.sin(prop.pulseTime * 3.2) * 3, 3.5, 5, false, false);
    }
    return true;
  }

  // Feuerschale + Flamme
  function drawBrazier(ctx, sx, sy) {
    const spr = build('brazier', 12, 12, (s) => {
      const M = col(110, 88, 70);
      s.line(2, 11, 4, 6, col(50, 40, 34)); s.line(9, 11, 7, 6, col(50, 40, 34)); s.rect(5, 6, 2, 6, col(50, 40, 34));
      s.ell(5.5, 3, 5.5, 3, M); for (let x = 0; x < 12; x++) for (let y = 0; y < 2; y++) s.clear(x, y);
      s.rect(1, 1, 10, 1, GLOW(col(255, 130, 40)));
    });
    blit(ctx, spr, sx, sy + 9, 5.5, 11, false, false);
  }
  function drawFlame(ctx, sx, sy, t, seed, scale) {
    const f = Math.floor(t * 10 + seed) % 3;
    const spr = build('flame' + f, 8, 12, (s) => {
      const h = [11, 10, 12][f], sw = [0, 1, -1][f];
      s.poly([[0, 12], [8, 12], [4 + sw, 12 - h]], GLOW(col(255, 100, 20)));
      s.poly([[2, 12], [6, 12], [4 + sw, 12 - h * 0.65]], GLOW(col(255, 190, 50)));
      s.rect(3, 9, 2, 3, GLOW(col(255, 245, 200)));
    }, { shade: false, outline: false });
    blit(ctx, spr, sx, sy, 3.5, 11, false, false, scale);
  }


  // ------------------------------------------------------------------ Pixel-Kacheln (22×22 pro Kachel)
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasPx(w, h, fn) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d'); const img = x.createImageData(w, h);
    const set = (px, py, c, a) => {
      if (px < 0 || py < 0 || px >= w || py >= h || !c) return;
      const o = (py * w + px) * 4; const al = a === undefined ? 1 : a;
      img.data[o] = Math.round(img.data[o] * (1 - al) + c[0] * al); img.data[o + 1] = Math.round(img.data[o + 1] * (1 - al) + c[1] * al);
      img.data[o + 2] = Math.round(img.data[o + 2] * (1 - al) + c[2] * al); img.data[o + 3] = 255;
    };
    fn(set);
    x.putImageData(img, 0, 0);
    return cv;
  }
  const add = (c, d) => [Math.max(0, Math.min(255, c[0] + d)), Math.max(0, Math.min(255, c[1] + d)), Math.max(0, Math.min(255, c[2] + d))];
  const N = 22;

  function tiles(th) {
    const T = { floors: [], wallTops: [], wallFronts: [] };
    for (let v = 0; v < 10; v++) {
      const R = rng(1000 + v * 97 + th.id * 7919);
      T.floors.push(canvasPx(N, N, (set) => {
        const grout = add(th.floor, -18);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, grout);
        const lay = v % 3, H = N / 2;
        const slabs = lay === 0 ? [[1, 1, N - 2, N - 2]] : lay === 1 ? [[1, 1, N - 2, H - 2], [1, H, N - 2, H - 1]]
          : [[1, 1, H - 2, H - 2], [H, 1, H - 1, H - 2], [1, H, H - 2, H - 1], [H, H, H - 1, H - 1]];
        for (const [sx, sy, w, h] of slabs) {
          const base = add(th.floor, Math.round((R() - 0.5) * 10));
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            let c = base;
            if (y === 0 || x === 0) c = add(base, 10);
            else if (y === h - 1 || x === w - 1) c = add(base, -9);
            else if (R() < 0.12) c = add(base, R() < 0.5 ? 5 : -6);
            set(sx + x, sy + y, c);
          }
        }
        if (v === 4 || v === 5) { let x = 4 + Math.floor(R() * 12), y = 4 + Math.floor(R() * 12); for (let i = 0; i < 9; i++) { set(x, y, th.decal === 'lava' ? (i % 2 ? [220, 80, 20] : [160, 50, 20]) : add(th.floor, -30)); x += R() < 0.5 ? 1 : 0; y += R() < 0.6 ? 1 : -1; } }
        if (v === 6 || v === 7) {
          const cx = 5 + Math.floor(R() * 12), cy = 5 + Math.floor(R() * 12);
          if (th.decal === 'moss') { for (let i = 0; i < 14; i++) set(cx + Math.floor((R() - 0.5) * 7), cy + Math.floor((R() - 0.5) * 5), R() < 0.5 ? [96, 150, 70] : [120, 176, 84]); }
          else if (th.decal === 'lava') {
            // glühende Risse
            let x = cx - 4, y = cy;
            for (let i = 0; i < 9; i++) { set(x, y, i % 3 ? [255, 120, 40] : [255, 200, 90]); set(x, y + 1, [120, 30, 10], 0.7); x += 1; y += R() < 0.5 ? 1 : -1; }
            set(cx, cy - 2, [255, 160, 60], 0.8);
          }
          else if (th.decal === 'ecto') {
            // grüne Seelenpfütze und Knochensplitter
            for (let i = 0; i < 12; i++) set(cx + Math.floor((R() - 0.5) * 7), cy + Math.floor((R() - 0.5) * 4), R() < 0.5 ? [90, 200, 140] : [130, 255, 180], 0.75);
            set(cx + 4, cy - 3, [210, 204, 186]); set(cx + 5, cy - 3, [210, 204, 186]);
          }
          else if (th.decal === 'crystal') { for (let i = 0; i < 3; i++) { const bx = cx + i * 3 - 3, h = 3 + Math.floor(R() * 3); for (let k = 0; k < h; k++) set(bx, cy - k, k === h - 1 ? [220, 250, 255] : [100, 220, 255]); set(bx + 1, cy, [60, 150, 200]); } }
          else { const c = [200, 90, 230]; for (let k = -3; k <= 3; k++) { set(cx + k, cy, c, 0.7); set(cx, cy + k, c, 0.7); } set(cx - 2, cy - 2, c, 0.6); set(cx + 2, cy + 2, c, 0.6); }
        }
        if (v === 8) for (let i = 0; i < 5; i++) { const x = 3 + Math.floor(R() * 15), y = 3 + Math.floor(R() * 15); const c = add(th.wallTop, 20); set(x, y, add(c, 20)); set(x + 1, y, c); set(x, y + 1, c); set(x + 1, y + 1, add(c, -25)); }
        if (v === 9) { const x = 5 + Math.floor(R() * 10), y = 6 + Math.floor(R() * 10); const b = [212, 204, 182]; for (let k = 0; k < 6; k++) set(x + k, y + (k > 2 ? 1 : 0), b); set(x - 1, y - 1, b); set(x - 1, y + 1, b); set(x + 6, y, b); set(x + 6, y + 2, b); }
      }));
    }
    for (let v = 0; v < 4; v++) {
      const R = rng(5000 + v * 31 + th.id * 104729);
      T.wallTops.push(canvasPx(N, N, (set) => {
        const mortar = add(th.wallTop, -20);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, mortar);
        const rh = 5;
        for (let r = 0; r * rh < N; r++) {
          let x0 = r % 2 ? -4 : 0;
          while (x0 < N) {
            const w = 6 + Math.floor(R() * 4), base = add(th.wallTop, Math.round((R() - 0.5) * 12));
            for (let y = 0; y < rh - 1; y++) for (let x = 0; x < w - 1; x++) {
              const px = x0 + x, py = r * rh + y;
              let c = base; if (y === 0) c = add(base, 12); else if (y === rh - 2) c = add(base, -10);
              if (R() < 0.08) c = add(c, -8);
              set(px, py, c);
            }
            x0 += w;
          }
        }
      }));
      T.wallFronts.push(canvasPx(N, 8, (set) => {
        const mortar = add(th.wallFront, -24);
        for (let y = 0; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, mortar);
        for (let r = 0; r < 2; r++) {
          let x0 = r % 2 ? -3 : 0;
          while (x0 < N) {
            const w = 5 + Math.floor(R() * 3), base = add(th.wallFront, Math.round((R() - 0.5) * 12) - r * 8);
            for (let y = 0; y < 3; y++) for (let x = 0; x < w - 1; x++) set(x0 + x, 1 + r * 4 + y, y === 0 ? add(base, 8) : base);
            x0 += w;
          }
        }
        for (let x = 0; x < N; x++) { set(x, 0, add(th.wallTop, 22)); set(x, 7, add(th.wallFront, -40)); }
        if (v === 3) {
          if (th.decal === 'moss') for (let i = 0; i < 6; i++) { const x = 2 + Math.floor(R() * 18); for (let k = 1; k < 2 + Math.floor(R() * 5); k++) set(x, k, [96, 150, 70]); }
          else { const c = th.decal === 'crystal' ? [110, 230, 255] : [235, 110, 255]; let x = 6 + Math.floor(R() * 10); for (let y = 1; y < 7; y++) { set(x, y, c); x += R() < 0.5 ? 1 : -1; } }
        }
      }));
    }
    T.pillar = canvasPx(N, N, (set) => {
      for (let y = 15; y < 21; y++) for (let x = 3; x < 19; x++) set(x, y, [0, 0, 0], 0.3);
      for (let y = 15; y < 19; y++) for (let x = 4; x < 18; x++) set(x, y, add(th.wallFront, y === 15 ? 14 : -6));
      for (let y = 4; y < 15; y++) for (let x = 6; x < 16; x++) { const d = x - 6; set(x, y, add(th.wallFront, d < 2 ? -14 : d < 5 ? 26 : d < 8 ? 6 : -18)); }
      for (let x = 6; x < 16; x++) { set(x, 7, add(th.wallFront, -22)); set(x, 12, add(th.wallFront, -22)); }
      for (let y = 1; y < 5; y++) for (let x = 5; x < 17; x++) set(x, y, add(th.wallTop, y === 1 ? 30 : y === 4 ? -6 : 14));
    });
    return T;
  }

  // ------------------------------------------------------------------ Pixel-Deko (Wände & Boden)
  function decorSprite(kind, floorN) {
    const thc = CH.themeColors ? CH.themeColors(floorN) : null;
    const accent = thc && floorN > 3 ? col(thc.accent[0], thc.accent[1], thc.accent[2]) : floorN === 2 ? col(110, 230, 255) : col(230, 110, 255);
    switch (kind) {
      case 'webL': case 'webR': return build('web:' + kind, 12, 12, (s) => {
        const c = col(220, 224, 232);
        const L = kind === 'webL';
        for (let i = 0; i < 12; i++) { s.set(L ? i : 11 - i, 0, c); s.set(L ? 0 : 11, i, c); s.set(L ? i : 11 - i, i, c); }
        for (const r of [4, 8]) for (let i = 0; i <= r; i++) s.set(L ? i : 11 - i, r - i, c);
      }, { shade: false, outline: false });
      case 'skulls': return build('skulls', 14, 8, (s) => {
        const B = col(214, 206, 184);
        for (const [x, y] of [[1, 2], [6, 0], [9, 3]]) { s.disc(x + 2, y + 2, 2, B); s.set(x + 1, y + 2, BLACK); s.set(x + 3, y + 2, BLACK); }
      });
      case 'candles': return build('candles', 14, 10, (s) => {
        const W = col(236, 226, 200);
        for (const [x, h] of [[2, 5], [6, 8], [10, 4]]) s.rect(x, 10 - h, 2, h, W);
      });
      case 'banner0': case 'banner1': case 'banner2': case 'banner3': case 'banner': {
        const v = kind === 'banner' ? 0 : +kind[6];
        // Farben je Ebene, jedes Muster etwas anders getönt
        const base = floorN > 20 ? [col(40, 70, 60), col(60, 60, 70), col(30, 50, 60), col(90, 30, 60)]
          : floorN > 10 ? [col(40, 26, 24), col(170, 50, 20), col(120, 30, 20), col(60, 40, 36)]
          : floorN === 1 ? [col(160, 36, 46), col(140, 30, 40), col(170, 60, 30), col(120, 28, 60)]
          : floorN === 2 ? [col(36, 74, 160), col(30, 100, 130), col(56, 60, 150), col(160, 36, 46)]
          : [col(118, 32, 128), col(150, 30, 60), col(70, 30, 110), col(36, 74, 160)];
        const c = base[v];
        const long = v === 2;
        return build('banner:' + floorN + ':' + v, 14, long ? 22 : 16, (s) => {
          const H = long ? 20 : 13;
          s.rect(0, 0, 14, 1, WOOD); s.set(0, 1, WOOD); s.set(13, 1, WOOD);
          s.rect(1, 1, 12, H, c);
          // Schwalbenschwanz / Spitze unten
          if (v === 1) { for (let i = 0; i < 4; i++) { s.rect(1 + i, H + 1 + i, 6 - i * 1.5, 1, c); s.rect(13 - 6 + i * 1.5, H + 1 + i, 6 - i * 1.5, 1, c); } }
          else { s.set(1, H + 1, c); s.set(12, H + 1, c); s.rect(2, H + 1, 2, 1, c); s.rect(10, H + 1, 2, 1, c); }
          s.rect(1, 1, 1, H, GOLD); s.rect(12, 1, 1, H, GOLD);
          if (v === 0) { s.disc(6.5, 6, 2.5, GOLD); s.disc(6.5, 6, 1, c); }
          else if (v === 1) { // Wappenschild mit Streifen
            s.rect(4, 3, 6, 5, lit(c, 0.25)); s.rect(5, 8, 4, 1, lit(c, 0.25)); s.rect(6, 9, 2, 1, lit(c, 0.25));
            s.rect(6, 3, 2, 6, GOLD);
          } else if (v === 2) { // langes Banner mit Krone und Streifen
            s.rect(4, 4, 6, 2, GOLD); s.set(4, 3, GOLD); s.set(7, 2, GOLD); s.set(6, 3, GOLD); s.set(9, 3, GOLD); s.set(7, 3, GOLD);
            s.set(5, 4, col(230, 50, 70)); s.set(8, 4, col(80, 160, 255));
            s.rect(2, 10, 10, 1, GOLD); s.rect(2, 14, 10, 1, GOLD);
            s.rect(5, 16, 4, 2, lit(c, 0.3));
          } else { // gekreuzte Schwerter
            s.line(3, 3, 10, 10, STEEL); s.line(10, 3, 3, 10, STEEL);
            s.rect(2, 9, 3, 1, GOLD); s.rect(9, 9, 3, 1, GOLD); s.set(3, 11, WOOD); s.set(10, 11, WOOD);
          }
        });
      }
      case 'chains': return build('chains', 14, 10, (s) => {
        const c = col(150, 150, 166);
        for (let y = 0; y < 8; y += 2) { s.set(3, y, c); s.set(3, y + 1, drk(c, 0.3)); }
        for (let y = 0; y < 10; y += 2) { s.set(10, y, c); s.set(10, y + 1, drk(c, 0.3)); }
      }, { shade: false });
      case 'crystal': return build('crys:' + floorN, 14, 9, (s) => {
        for (const [x, h] of [[3, 5], [7, 8], [11, 4]]) { s.poly([[x - 1.5, 9], [x, 9 - h], [x + 1.5, 9]], GLOW(accent)); s.set(x, 10 - h, GLOW(WHITE)); }
      });
      case 'moss': return build('moss', 16, 6, (s) => {
        for (let i = 0; i < 7; i++) s.rect(1 + i * 2, 0, 2, 1 + ((i * 7) % 5), i % 2 ? col(96, 150, 70) : col(120, 176, 84));
      }, { outline: false });
      case 'niche': return build('niche', 12, 8, (s) => {
        s.rect(1, 2, 10, 6, col(14, 12, 18)); s.disc(6, 3, 4.5, col(14, 12, 18));
        s.disc(6, 5, 2, col(214, 206, 184)); s.set(5, 5, BLACK); s.set(7, 5, BLACK);
      }, { outline: false });
      case 'puddle': return build('puddle:' + floorN, 18, 10, (s) => {
        const c = floorN === 1 ? col(60, 92, 124) : floorN === 2 ? col(70, 170, 210) : col(124, 54, 144);
        s.ell(9, 5, 8, 4, c); s.ell(11, 6, 4, 2, lit(c, 0.15)); s.set(6, 3, GLOW(lit(c, 0.6))); s.set(7, 3, GLOW(lit(c, 0.6)));
      }, { outline: false });
      default: return null;
    }
  }


  // ------------------------------------------------------------------ Pixel-Szenen (320×180, 4-fach vergrößert)
  const sceneCache = new Map();
  function brickWall(set, w, y0, y1, base, R) {
    const mortar = add(base, -26);
    for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) set(x, y, mortar);
    for (let r = 0; y0 + r * 8 < y1; r++) {
      let x0 = r % 2 ? -8 : 0;
      while (x0 < w) {
        const bw = 14 + Math.floor(R() * 6), b = add(base, Math.round((R() - 0.5) * 16));
        for (let y = 0; y < 7; y++) for (let x = 0; x < bw - 1; x++) {
          const py = y0 + r * 8 + y; if (py >= y1) continue;
          let c = b; if (y === 0) c = add(b, 14); else if (y === 6) c = add(b, -14); else if (R() < 0.06) c = add(b, -10);
          set(x0 + x, py, c);
        }
        x0 += bw;
      }
    }
  }
  /** Hintergrund für Menüs: Pixel-Ziegelwand, eingefärbt mit den Farben des Bildschirms. */
  function menuBackground(c0, c1) {
    const key = `bg:${c0.r},${c0.g},${c0.b}:${c1.r},${c1.g},${c1.b}`;
    let cv = sceneCache.get(key);
    if (cv) return cv;
    const R = rng(4242);
    const mix = [(c0.r + c1.r) / 2 + 22, (c0.g + c1.g) / 2 + 20, (c0.b + c1.b) / 2 + 24];
    cv = canvasPx(320, 180, (set) => {
      brickWall(set, 320, 0, 180, mix, R);
      for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
        const dx = (x - 160) / 160, dy = (y - 90) / 90, v = Math.min(1, Math.hypot(dx, dy) * 0.75);
        const t = y / 180;
        const tc = [c0.r * (1 - t) + c1.r * t, c0.g * (1 - t) + c1.g * t, c0.b * (1 - t) + c1.b * t];
        set(x, y, tc, 0.55 + 0.35 * v);
        if (((x + y) & 1) === 0 && v > 0.8) set(x, y, [0, 0, 0], 0.25);
      }
    });
    sceneCache.set(key, cv);
    return cv;
  }

  /** Händler-Laden: statische Pixel-Szene. */
  /** Händler-Laden je Welt: Gewölbe (Stein/Holz), Grasland (Holzhütte), Lava (Schmiede), Schloss (Bibliothek), Tote (Gruft). */
  const SHOP_STYLE = {
    vault: { wall: [72, 56, 46], floor: 'planks', items: [0, 1, 2] },
    forest: { wall: [150, 104, 60], floor: 'straw', items: [0, 3, 4], logs: true },
    lava: { wall: [58, 40, 38], floor: 'stone', items: [5, 6, 0], veins: true },
    castle: { wall: [92, 86, 104], floor: 'carpet', items: [1, 1, 7] },
    dead: { wall: [72, 76, 82], floor: 'cobble', items: [2, 7, 0] },
  };
  function merchantScene(style) {
    style = SHOP_STYLE[style] ? style : 'vault';
    const ST = SHOP_STYLE[style];
    let cv = sceneCache.get('merchant:' + style);
    if (cv) return cv;
    const R = rng(777);
    cv = canvasPx(320, 180, (set) => {
      if (ST.logs) {
        for (let y = 0; y < 86; y++) for (let x = 0; x < 320; x++) {
          const r = y % 10, b = ST.wall;
          let c = r === 0 ? add(b, -40) : r === 1 ? add(b, 18) : r === 9 ? add(b, -24) : add(b, Math.round(Math.sin(x * 0.3 + y) * 4));
          if (R() < 0.04) c = add(c, -12);
          set(x, y, c);
        }
        for (let y = 8; y < 44; y++) for (let x = 140; x < 180; x++) {
          const dx = (x - 160) / 20, dy = (y - 26) / 18; if (dx * dx + dy * dy > 1) continue;
          set(x, y, y < 34 ? [140, 200, 255] : [90, 170, 70]);
          if (dx * dx + dy * dy > 0.82) set(x, y, [90, 60, 34]);
        }
        for (let x = 141; x < 179; x++) set(x, 26, [90, 60, 34]);
        for (let y = 9; y < 43; y++) set(160, y, [90, 60, 34]);
      } else brickWall(set, 320, 0, 86, ST.wall, R);
      if (ST.veins) { for (let k = 0; k < 6; k++) { let x = 20 + k * 52, y = 0; for (let i = 0; i < 40; i++) { set(x, y, i % 4 ? [255, 110, 30] : [255, 200, 90]); y += 2; x += R() < 0.5 ? 1 : -1; if (y > 84) break; } } }
      for (let y = 86; y < 180; y++) {
        const row = Math.floor((y - 86) / 9);
        for (let x = 0; x < 320; x++) {
          let c;
          if (ST.floor === 'planks' || ST.floor === 'carpet') {
            const seam = (x + (row % 2) * 22) % 44 === 0;
            c = [92 - row * 3, 62 - row * 2, 38 - row];
            if ((y - 86) % 9 === 0 || seam) c = add(c, -26); else if ((y - 86) % 9 === 1) c = add(c, 10); else if (R() < 0.05) c = add(c, -8);
            if (ST.floor === 'carpet' && x > 40 && x < 280 && y > 96 && y < 172) {
              const edge = x < 48 || x > 272 || y < 104 || y > 164;
              c = edge ? [222, 176, 70] : (((x >> 3) + (y >> 3)) % 4 === 0 ? [120, 26, 38] : [150, 34, 48]);
            }
          } else if (ST.floor === 'straw') {
            c = R() < 0.5 ? [190, 156, 90] : [170, 136, 76]; if (R() < 0.08) c = [140, 110, 60]; if ((x + y * 3) % 17 === 0) c = [214, 182, 110];
          } else if (ST.floor === 'stone') {
            const gx = x % 24, gy = (y - 86) % 16; c = (gx === 0 || gy === 0) ? [40, 34, 36] : add([82, 74, 78], Math.round((R() - 0.5) * 10));
          } else {
            c = add([60, 64, 70], Math.round((R() - 0.5) * 16)); if ((x * 7 + y * 13) % 29 === 0) c = [40, 44, 48];
          }
          set(x, y, c);
        }
      }
      // Regale
      const potionCols = [[232, 56, 79], [75, 212, 255], [125, 255, 106], [194, 123, 255], [255, 207, 64]];
      for (const sx of [12, 226]) {
        for (const sy of [30, 54]) {
          for (let x = 0; x < 82; x++) { set(sx + x, sy, [124, 82, 44]); set(sx + x, sy + 1, [90, 58, 30]); set(sx + x, sy + 2, [40, 26, 14]); }
          for (let i = 0; i < 9; i++) {
            const x = sx + 4 + i * 9, kind = ST.items[(i + sy + sx) % 3];
            if (kind === 3) {
              for (let yy = -7; yy < 0; yy++) for (let xx = -3; xx <= 3; xx++) set(x + xx, sy + yy, yy < -5 ? [200, 210, 220] : [230, 170, 50]);
              set(x - 2, sy - 4, [255, 230, 140]);
            } else if (kind === 4) {
              for (let yy = -9; yy < 0; yy++) { set(x, sy + yy, [70, 140, 60]); set(x + (yy % 3) - 1, sy + yy, [100, 180, 80]); }
              set(x, sy - 9, [240, 200, 220]);
            } else if (kind === 5) {
              for (let yy = -3; yy < 0; yy++) for (let xx = -4; xx <= 4; xx++) set(x + xx, sy + yy, yy === -3 ? [255, 230, 140] : [220, 170, 60]);
            } else if (kind === 6) {
              for (let yy = -11; yy < -2; yy++) set(x, sy + yy, [200, 210, 225]);
              for (let xx = -2; xx <= 2; xx++) set(x + xx, sy - 2, [150, 100, 50]);
              set(x, sy - 1, [110, 70, 40]);
            } else if (kind === 7) {
              for (let yy = -6; yy < 0; yy++) { set(x, sy + yy, [236, 228, 210]); set(x + 1, sy + yy, [200, 192, 176]); }
              set(x, sy - 7, [255, 220, 100]); set(x, sy - 8, [255, 160, 60]);
            } else if (kind === 0) {
              const c = potionCols[(i * 3 + sy) % potionCols.length];
              for (let yy = -6; yy < 0; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + (yy + 3) * (yy + 3) <= 10) set(x + xx, sy + yy, yy > -3 ? c : [200, 220, 235]);
              set(x, sy - 7, [200, 220, 235]); set(x, sy - 8, [124, 82, 44]); set(x - 2, sy - 5, [255, 255, 255]);
              for (let xx = -3; xx <= 3; xx++) set(x + xx, sy - 7 + 7, [30, 20, 12], 0);
            } else if (kind === 1) {
              const bc = [[150, 40, 40], [40, 70, 150], [40, 130, 70], [150, 120, 40]];
              for (let k = 0; k < 3; k++) for (let yy = 1; yy < 9 - (k % 2) * 2; yy++) for (let xx = 0; xx < 2; xx++) set(x - 3 + k * 2 + xx, sy - yy, add(bc[(i + k) % 4], xx === 0 ? 14 : 0));
            } else {
              for (let yy = -6; yy < 0; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + (yy + 3) * (yy + 3) <= 9) set(x + xx, sy + yy, [222, 214, 190]);
              set(x - 1, sy - 4, [20, 16, 20]); set(x + 1, sy - 4, [20, 16, 20]);
            }
          }
        }
      }
      // Fackelhalter
      for (const fx of [96, 222]) { for (let y = 34; y < 46; y++) { set(fx, y, [74, 48, 32]); set(fx + 1, y, [60, 38, 24]); } for (let x = -2; x < 4; x++) { set(fx + x, 33, [110, 110, 116]); set(fx + x, 34, [80, 80, 86]); } }
      // Theke
      for (let y = 72; y < 90; y++) for (let x = 26; x < 294; x++) {
        let c = y < 75 ? [176, 116, 62] : [124, 80, 42];
        if (y === 72) c = [204, 146, 84];
        if (y >= 75 && (x - 26) % 24 === 0) c = [86, 54, 28];
        if (y === 89) c = [50, 30, 16];
        set(x, y, c);
      }
      for (let x = 26; x < 294; x++) set(x, 90, [0, 0, 0], 0.4);
      // Münzstapel & Laterne
      for (let i = 0; i < 4; i++) for (let xx = -3; xx <= 3; xx++) { set(56 + xx, 71 - i * 2, [255, 204, 51]); set(56 + xx, 70 - i * 2, [255, 232, 140]); }
      for (let y = 60; y < 72; y++) for (let x = 254; x < 262; x++) set(x, y, (x === 254 || x === 261 || y === 60 || y === 71) ? [50, 50, 56] : [255, 220, 140]);
      // Schild-Kette
      for (let y = 0; y < 8; y++) set(160, y, [80, 80, 86]);
    });
    sceneCache.set('merchant:' + style, cv);
    return cv;
  }

  const MERCHANT_COL = { vault: [30, 64, 62], forest: [70, 110, 52], lava: [96, 46, 34], castle: [76, 44, 104], dead: [58, 66, 74] };
  function merchantSprite(blink, style) {
    const mc = MERCHANT_COL[style] || MERCHANT_COL.vault;
    return build('merchant:' + blink + ':' + (style || 'vault'), 34, 34, (s) => {
      const R = col(mc[0], mc[1], mc[2]), H = lit(R, 0.18), Hd = col(10, 16, 18);
      s.poly([[3, 34], [31, 34], [26, 14], [8, 14]], R);
      s.disc(17, 12, 11, H);
      s.ell(17, 14, 7, 7, Hd);
      const eye = GLOW(col(255, 210, 90));
      if (blink) { s.rect(13, 12, 3, 1, eye); s.rect(19, 12, 3, 1, eye); }
      else { s.rect(13, 11, 2, 3, eye); s.rect(20, 11, 2, 3, eye); }
      s.set(15, 17, eye); s.rect(16, 18, 3, 1, eye); s.set(19, 17, eye);
      s.disc(17, 25, 3, GOLD); s.set(16, 24, GLOW(WHITE));
      s.line(17, 19, 17, 22, col(180, 150, 60));
      s.rect(9, 30, 4, 3, SKIN); s.rect(22, 30, 4, 3, SKIN);
      if (style === 'forest') {
        // Strohhut mit Blume, Kräuterschal
        const ST = col(226, 190, 100), SD = col(176, 136, 64);
        s.ell(17, 6, 15, 3, SD); s.ell(17, 5, 14, 2.4, ST);
        s.ell(17, 2, 7, 3, ST); s.rect(10, 4, 15, 1, col(170, 60, 50));
        s.disc(23, 3, 1.5, col(255, 140, 180)); s.set(23, 3, col(255, 230, 120));
        s.rect(9, 20, 16, 2, col(110, 170, 80)); s.set(12, 21, col(150, 210, 110));
      } else if (style === 'lava') {
        // Schmied: Hörnerhelm, Lederschürze, Glutaugen
        const IR = col(84, 84, 94);
        s.ell(17, 5, 10, 5, IR); s.rect(7, 7, 21, 2, lit(IR, 0.25));
        s.poly([[7, 6], [2, 0], [5, 7]], col(226, 214, 190)); s.poly([[27, 6], [32, 0], [29, 7]], col(226, 214, 190));
        s.poly([[11, 20], [23, 20], [25, 34], [9, 34]], col(110, 70, 40)); s.rect(11, 20, 12, 1, col(140, 96, 56));
        const EM = GLOW(col(255, 130, 40));
        if (!blink) { s.rect(13, 11, 2, 3, EM); s.rect(20, 11, 2, 3, EM); }
      } else if (style === 'castle') {
        // Verwalter: weißer Kragen, Monokel, Krawatte
        s.poly([[9, 18], [17, 23], [25, 18], [24, 21], [17, 26], [10, 21]], col(236, 232, 222));
        s.poly([[16, 23], [18, 23], [19, 28], [17, 30], [15, 28]], col(150, 30, 44));
        s.line(19, 10, 23, 10, GOLD); s.line(19, 14, 23, 14, GOLD); s.line(19, 10, 19, 14, GOLD); s.line(23, 10, 23, 14, GOLD); s.line(23, 14, 24, 19, GOLD);
      } else if (style === 'dead') {
        // Totengräber: Schädelgesicht, grüne Augen, zerrissene Kutte
        const BN = col(224, 216, 194), EY = GLOW(col(110, 255, 170));
        s.ell(17, 14, 6, 6, BN); s.rect(14, 18, 7, 3, lit(BN, 0.1));
        for (let x = 14; x < 21; x += 2) s.set(x, 19, col(60, 56, 50));
        if (blink) { s.rect(13, 12, 3, 1, EY); s.rect(19, 12, 3, 1, EY); } else { s.disc(14.5, 13, 1.6, col(20, 16, 20)); s.disc(19.5, 13, 1.6, col(20, 16, 20)); s.set(14, 13, EY); s.set(20, 13, EY); }
        s.set(17, 16, col(40, 36, 34));
        for (const x of [5, 10, 24, 29]) s.rect(x, 32, 2, 2, col(0, 0, 0));
      }
    });
  }

  // ------------------------------------------------------------------ Geschosse & Portal
  function projectileSprite(p) {
    const C = fromC(p.color);
    switch (p.kind) {
      case 'arrow': return build('pj:arrow:' + C.k + p.fromPlayer, 11, 3, (s) => { s.rect(0, 1, 8, 1, WOOD); s.set(0, 0, C); s.set(0, 2, C); s.set(1, 0, C); s.set(1, 2, C); s.rect(8, 0, 2, 3, STEEL); s.set(10, 1, WHITE); });
      case 'dagger': return build('pj:dag:' + C.k, 9, 3, (s) => { s.rect(0, 1, 2, 1, BLACK); s.rect(2, 0, 1, 3, C); s.rect(3, 1, 5, 1, STEEL); s.set(8, 1, WHITE); });
      case 'axe': return weaponSprite('BARBARIAN', C).s;
      case 'hammer': return weaponSprite('PALADIN', col(255, 235, 150)).s;
      case 'skull': return build('pj:skull', 7, 7, (s) => { s.disc(3, 3, 3, GLOW(col(200, 130, 255))); s.set(2, 3, BLACK); s.set(4, 3, BLACK); s.rect(2, 5, 3, 1, col(90, 30, 140)); s.set(2, 1, GLOW(WHITE)); });
      case 'spear': return build('pj:spear', 18, 3, (s) => { s.rect(0, 1, 13, 1, WOOD); s.rect(13, 0, 4, 3, STEEL); s.set(17, 1, WHITE); s.set(0, 0, col(200, 60, 60)); s.set(0, 2, col(200, 60, 60)); });
      case 'leaf': return build('pj:leaf:' + C.k, 9, 6, (s) => { s.ell(4.5, 3, 4, 2.2, C); s.line(1, 3, 8, 3, drk(C, 0.35)); s.set(3, 2, lit(C, 0.4)); });
      case 'thorn': return build('pj:thorn', 10, 5, (s) => { s.poly([[0, 1], [10, 2.5], [0, 4]], col(120, 170, 80)); s.set(2, 2, col(180, 220, 120)); });
      case 'page': return build('pj:page', 8, 8, (s) => { s.rect(0, 0, 8, 8, col(240, 232, 210)); for (let y = 2; y < 7; y += 2) s.rect(1, y, 6, 1, col(150, 140, 130)); });
      case 'sword': return build('pj:sword', 18, 7, (s) => { s.rect(0, 3, 3, 1, WOOD); s.rect(3, 1, 1, 5, GOLD); s.poly([[4, 2], [15, 2], [18, 3.5], [15, 5], [4, 5]], col(200, 210, 230)); s.line(5, 3, 14, 3, WHITE); });
      case 'blood': return build('pj:blood', 9, 9, (s) => { s.disc(4.5, 4.5, 3.6, GLOW(col(200, 20, 50))); s.disc(4, 4, 1.6, GLOW(col(255, 120, 140))); }, { outline: false });
      case 'fireball': return build('pj:fb', 11, 9, (s) => { s.disc(6, 4.5, 3.6, GLOW(col(255, 130, 40))); s.disc(6.5, 4.5, 2, GLOW(col(255, 220, 110))); s.line(0, 4, 3, 4, GLOW(col(255, 100, 30))); s.set(1, 2, GLOW(col(255, 140, 50))); s.set(1, 6, GLOW(col(255, 140, 50))); }, { outline: false });
      case 'flame': return build('pj:flame', 7, 7, (s) => { s.disc(3, 3, 3, GLOW(col(255, 120, 40))); s.disc(3.5, 3, 1.5, GLOW(col(255, 230, 120))); }, { outline: false });
      case 'bone': return build('pj:bone', 16, 5, (s) => { const B = col(232, 226, 206); s.rect(2, 2, 11, 1, B); s.rect(0, 1, 2, 3, B); s.poly([[12, 0], [16, 2], [12, 4]], B); s.set(1, 0, B); s.set(1, 4, B); }, { outlineColor: col(50, 40, 40) });
      case 'soulE': return build('pj:soulE:' + C.k, 9, 9, (s) => { s.disc(4.5, 4.5, 3.6, GLOW(C)); s.disc(4.5, 4.5, 1.8, GLOW(WHITE)); s.set(3, 3, BLACK); s.set(6, 3, BLACK); }, { outline: false });
      case 'chi': return build('pj:chi:' + C.k, 9, 13, (s) => {
        for (let y = 0; y < 13; y++) { const x = Math.round(5 - Math.abs(y - 6) * 0.7); s.set(x, y, GLOW(C)); s.set(x + 1, y, GLOW(lit(C, 0.5))); s.set(x + 2, y, GLOW(WHITE)); s.set(x - 1, y, GLOW(drk(C, 0.2))); }
      }, { outline: false });
      case 'ice': return build('pj:ice:' + C.k + p.fromPlayer, 11, 5, (s) => { s.poly([[0, 2], [4, 0], [11, 2], [4, 4]], GLOW(col(160, 220, 255))); s.line(2, 2, 9, 2, GLOW(WHITE)); s.set(4, 1, GLOW(lit(C, 0.4))); }, { outlineColor: col(20, 50, 90) });
      case 'soul': return build('pj:soul:' + C.k, 11, 7, (s) => { s.disc(7, 3, 3, GLOW(C)); s.set(6, 2, GLOW(WHITE)); s.set(8, 2, GLOW(WHITE)); s.rect(6, 4, 3, 1, GLOW(drk(C, 0.5))); s.line(0, 3, 4, 3, GLOW(drk(C, 0.3))); s.line(1, 1, 4, 2, GLOW(drk(C, 0.45))); s.line(1, 5, 4, 4, GLOW(drk(C, 0.45))); }, { outline: false });
      case 'web': return build('pj:web', 9, 9, (s) => {
        const Wc = col(236, 236, 244);
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; s.line(4 - Math.cos(a) * 4, 4 - Math.sin(a) * 4, 4 + Math.cos(a) * 4, 4 + Math.sin(a) * 4, Wc); }
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; s.set(4 + Math.cos(a) * 2.6, 4 + Math.sin(a) * 2.6, Wc); }
      }, { outlineColor: col(60, 50, 70) });
      case 'arcane': return build('pj:arc:' + C.k, 9, 9, (s) => { s.disc(4, 4, 4, GLOW(C)); s.disc(4, 4, 2, GLOW(lit(C, 0.6))); s.set(3, 3, GLOW(WHITE)); s.set(4, 3, GLOW(WHITE)); }, { outline: false });
      default:
        if (p.fromPlayer) return build('pj:bolt:' + C.k, 7, 5, (s) => { s.ell(3, 2, 3, 2, GLOW(C)); s.rect(3, 2, 2, 1, GLOW(WHITE)); }, { outline: false });
        return build('pj:orb:' + C.k, 7, 7, (s) => { s.disc(3, 3, 3, GLOW(C)); s.set(3, 3, GLOW(WHITE)); s.set(2, 3, GLOW(lit(C, 0.6))); s.set(3, 2, GLOW(lit(C, 0.6))); }, { outlineColor: col(30, 0, 10) });
    }
  }
  function drawProjectile(ctx, p, sx, sy, t) {
    const spr = projectileSprite(p);
    const big = p.kind === 'axe' || p.kind === 'hammer';
    const scale = Math.max(1, (p.radius * 2) / ((spr.w - 2) * PS) * (big ? 1.4 : 1.1));
    ctx.save(); ctx.translate(sx, sy);
    ctx.rotate(big ? t * 20 : p.kind === 'web' ? t * 6 : p.kind === 'sword' ? t * 18 : p.kind === 'page' || p.kind === 'leaf' ? t * 8 : (p.kind === 'skull' || p.kind === 'arcane' || (!p.fromPlayer && !p.kind) || p.kind === 'orb' || p.kind === 'ring') ? 0 : Math.atan2(p.vy, p.vx));
    blit(ctx, spr, 0, 0, (spr.w - 2) / 2, (spr.h - 2) / 2, false, false, scale);
    ctx.restore();
  }
  function portalSprite(unlocked, f) {
    return build(`portal:${unlocked}:${f}`, 30, 30, (s) => {
      const ring = unlocked ? col(72, 238, 255) : col(220, 68, 86), st = col(110, 104, 120);
      s.disc(14.5, 14.5, 14.5, st);
      s.disc(14.5, 14.5, 12, GLOW(drk(ring, 0.55)));
      for (let i = 0; i < 3; i++) {
        for (let k = 0; k < 14; k++) {
          const a = f * 0.7 + i * TAU / 3 + k * 0.14, rr = 2 + k * 0.7;
          s.set(14.5 + Math.cos(a) * rr, 14.5 + Math.sin(a) * rr, GLOW(lit(ring, 0.2 + k * 0.03)));
        }
      }
      s.disc(14.5, 14.5, 2, GLOW(unlocked ? WHITE : col(60, 10, 20)));
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; s.rect(14 + Math.cos(a) * 13.2, 14 + Math.sin(a) * 13.2, 2, 2, GLOW(ring)); }
      if (!unlocked) { s.line(7, 7, 22, 22, col(255, 140, 150)); s.line(22, 7, 7, 22, col(255, 140, 150)); }
    });
  }
  function drawPortal(ctx, unlocked, sx, sy, t) {
    const f = Math.floor(t * (unlocked ? 10 : 3)) % 9;
    blit(ctx, portalSprite(unlocked, f), sx, sy, 14.5, 14.5, false, false);
  }

  /** Geworfener Trank des Alchemisten (fliegt im Bogen). */
  function flaskSprite(type) {
    const L = { fire: col(255, 120, 50), poison: col(120, 235, 90), frost: col(130, 210, 255), acid: col(190, 255, 60) }[type] || col(255, 128, 220);
    return build('flask:' + type, 7, 9, (s) => { s.rect(2, 0, 3, 1, WOOD); s.rect(2, 1, 3, 2, col(200, 220, 235)); s.disc(3, 5.5, 3, col(200, 220, 235)); s.ell(3, 6.5, 2.4, 1.6, GLOW(L)); s.set(2, 4, GLOW(WHITE)); });
  }

  CH.PX = { PS, flaskSprite, drawMinion, minionSprite, col, lit, drk, build, blit, tiles, decorSprite, menuBackground, merchantScene, merchantSprite, drawProjectile, drawPortal, drawHero, drawEnemy, drawPickup, drawProp, drawBrazier, drawFlame, heroSprite, enemySprite };
})();
