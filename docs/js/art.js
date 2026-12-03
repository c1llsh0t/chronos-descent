/*
 * CHRONOS – Pixel-Art 2 (ab 2.4.0-web)
 * Neuer Zeichen-Baukasten für Figuren: runde Körper mit Licht von links oben,
 * Farbrampen mit Farbverschiebung (Schatten bläulich-lila, Licht warm), farbige Umrisse
 * und dunkle Trennlinien zwischen Teilen (z. B. Arm vor Körper).
 * Ausgabe ist kompatibel zu CH.PX.blit (Sprite mit 1 px Rand, normale und weiße Version).
 */
'use strict';
(function () {
  const CH = window.CH;
  const cache = new Map();

  // ------------------------------------------------------------------ Farben
  const C = (r, g, b) => ({ r, g, b });
  const mix = (a, b, t) => C(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
  const SH = C(54, 34, 96), HI = C(255, 246, 214), K = C(14, 10, 22);
  /** 5 Töne: tief, Schatten, Grund, Licht, Glanz. Schatten wandern ins Lila, Licht ins Warme. */
  function ramp(c, o) {
    const s = (o && o.soft) || 1;
    return [mix(mix(c, SH, 0.5), K, 0.38 * s), mix(c, SH, 0.34 * s), c, mix(c, HI, 0.26 * s), mix(c, HI, 0.58 * s)];
  }
  const rampCache = new Map();
  function R(r, g, b, o) {
    const k = r * 65536 + g * 256 + b + (o && o.soft ? 0.5 : 0);
    let v = rampCache.get(k);
    if (!v) { v = ramp(C(r, g, b), o); rampCache.set(k, v); }
    return v;
  }
  const fromCol = (c) => R(c.r, c.g, c.b);
  // Licht von links oben vorne
  const LX = -0.32, LY = -0.6, LZ = 0.73;
  function tone(I) { return I < -0.05 ? 0 : I < 0.3 ? 1 : I < 0.7 ? 2 : I < 0.9 ? 3 : 4; }

  // ------------------------------------------------------------------ Leinwand
  class Spr {
    constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); this.id = new Int32Array(w * h).fill(-1); this.n = 0; this.glow = new Uint8Array(w * h); }
    layer() { return ++this.n; }
    put(x, y, col, id, glow) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
      const i = y * this.w + x;
      this.c[i] = col; this.id[i] = id === undefined ? this.n : id; this.glow[i] = glow ? 1 : 0;
    }
    get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.c[y * this.w + x]; }
    erase(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.c[i] = null; this.id[i] = -1; }
    /** Kugel/Ellipsoid mit Licht. o.bias hellt auf/dunkelt ab, o.clip(x,y) schneidet weg. */
    vol(cx, cy, rx, ry, Rm, o = {}) {
      const id = o.id || this.layer();
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        if (d > 1 || (o.clip && !o.clip(x, y))) continue;
        const nz = Math.sqrt(1 - d);
        const I = LX * dx + LY * dy + LZ * nz + (o.bias || 0);
        this.put(x, y, Rm[o.flat !== undefined ? o.flat : tone(I)], id, o.glow);
      }
      return id;
    }
    /** Kapsel (Arm, Bein, Stab) von (x0,y0) nach (x1,y1), Radius r0 → r1. */
    cap(x0, y0, x1, y1, r0, r1, Rm, o = {}) {
      const id = o.id || this.layer();
      const vx = x1 - x0, vy = y1 - y0, L2 = vx * vx + vy * vy || 1e-6;
      const len = Math.sqrt(L2), px = -vy / len, py = vx / len;
      const rr = Math.max(r0, r1);
      for (let y = Math.floor(Math.min(y0, y1) - rr - 1); y <= Math.ceil(Math.max(y0, y1) + rr + 1); y++)
        for (let x = Math.floor(Math.min(x0, x1) - rr - 1); x <= Math.ceil(Math.max(x0, x1) + rr + 1); x++) {
          const qx = x + 0.5 - x0, qy = y + 0.5 - y0;
          const t = Math.max(0, Math.min(1, (qx * vx + qy * vy) / L2));
          const r = r0 + (r1 - r0) * t;
          const ex = qx - vx * t, ey = qy - vy * t, dist = Math.hypot(ex, ey);
          if (dist > r || (o.clip && !o.clip(x, y))) continue;
          const a = (ex * px + ey * py) / Math.max(0.01, r); // -1..1 quer zur Achse
          const nx = px * a, ny = py * a, nz = Math.sqrt(Math.max(0, 1 - a * a));
          const I = LX * nx + LY * ny + LZ * nz + (o.bias || 0);
          this.put(x, y, Rm[tone(I)], id, o.glow);
        }
      return id;
    }
    /** Fläche (Polygon) mit weichem Licht: oben/links heller, unten/rechts dunkler. */
    poly(pts, Rm, o = {}) {
      const id = o.id || this.layer();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if (((yi > y + 0.5) !== (yj > y + 0.5)) && (x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi)) inside = !inside;
        }
        if (!inside || (o.clip && !o.clip(x, y))) continue;
        const fx = (x + 0.5 - (x0 + x1) / 2) / Math.max(1, (x1 - x0) / 2), fy = (y + 0.5 - y0) / Math.max(1, y1 - y0);
        const I = 0.62 - fx * 0.32 - (fy - 0.35) * 0.55 + (o.bias || 0);
        this.put(x, y, Rm[o.flat !== undefined ? o.flat : tone(I)], id, o.glow);
      }
      return id;
    }
    rect(x, y, w, h, col, id, glow) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, col, id === undefined ? this.n : id, glow); }
    line(x0, y0, x1, y1, col, id, glow) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) { this.put(x0, y0, col, id === undefined ? this.n : id, glow); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    }
    /** Fertigstellen: Trennlinien, farbige Umrisse, Canvas + weiße Blitz-Version. */
    finish(o = {}) {
      const w = this.w, h = this.h, W2 = w + 2, H2 = h + 2;
      const out = new Array(W2 * H2).fill(null);
      const dk = (c, f) => mix(c, K, f);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, c = this.c[i];
        if (!c) continue;
        let col = c;
        if (!this.glow[i] && o.inner !== false) {
          // Teil dahinter: an der Kante zu einem vorderen Teil eine dunkle Linie
          const me = this.id[i];
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + ax, ny = y + ay;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (this.c[j] && this.id[j] > me && !this.glow[j]) { col = dk(c, 0.42); break; }
          }
        }
        out[(y + 1) * W2 + x + 1] = col;
      }
      if (o.outline !== false) {
        for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
          const oi = (y + 1) * W2 + x + 1;
          if (out[oi]) continue;
          let best = null;
          for (const [ax, ay] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
            const nx = x + ax, ny = y + ay;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (this.c[j] && !(this.glow[j] && o.glowOutline === false)) { best = this.c[j]; break; }
          }
          if (best) out[oi] = dk(mix(best, SH, 0.3), 0.72);
        }
      }
      const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
      const fl = document.createElement('canvas'); fl.width = W2; fl.height = H2;
      const a = cv.getContext('2d'), b = fl.getContext('2d');
      const ia = a.createImageData(W2, H2), ib = b.createImageData(W2, H2);
      for (let i = 0; i < out.length; i++) {
        const c = out[i]; if (!c) continue;
        const k = i * 4;
        ia.data[k] = Math.max(0, Math.min(255, Math.round(c.r))); ia.data[k + 1] = Math.max(0, Math.min(255, Math.round(c.g))); ia.data[k + 2] = Math.max(0, Math.min(255, Math.round(c.b))); ia.data[k + 3] = 255;
        ib.data[k] = 255; ib.data[k + 1] = 255; ib.data[k + 2] = 255; ib.data[k + 3] = 255;
      }
      a.putImageData(ia, 0, 0); b.putImageData(ib, 0, 0);
      return { cv, flash: fl, w: W2, h: H2 };
    }
  }
  function make(key, w, h, fn, o) {
    let s = cache.get(key);
    if (s) return s;
    const sp = new Spr(w, h);
    fn(sp);
    s = sp.finish(o);
    cache.set(key, s);
    return s;
  }

  // ------------------------------------------------------------------ Grundmaterialien
  const SKIN = R(240, 192, 150), SKIN2 = R(196, 140, 100), STEEL = R(170, 184, 206), GOLD = R(236, 184, 64);
  const LEATHER = R(132, 86, 52), BOOT = R(78, 54, 44), WOOD = R(146, 98, 56), BONE = R(232, 224, 204), DARKC = R(52, 44, 62);
  const WHITE = C(250, 248, 240), EYE = C(30, 22, 40);
  const glowC = (c) => c;

  // ------------------------------------------------------------------ Kämpfer (22×30, Blick nach rechts)
  /**
   * Gemeinsames Gerüst: Beine, Rumpf, Arme, Kopf. Jeder Kämpfer ändert Teile über Optionen.
   * frame 0–3: Laufen (0 = Stand).
   */
  function hero(hc, frame) {
    const id = hc.id, P = fromCol(hc.primaryColor), A = fromCol(hc.accentColor);
    const key = `h2:${id}:${hc.primaryColor.r},${hc.primaryColor.g},${hc.primaryColor.b}:${hc.accentColor.r},${hc.accentColor.g},${hc.accentColor.b}:${hc.skinExtra || ''}:${frame}`;
    return make(key, 24, 31, (s) => {
      const ph = [0, 1, 0, -1][frame], bob = frame % 2 ? -1 : 0;
      const by = 0 + bob; // Rumpf hebt sich beim Laufen
      const legs = (Rl, Rb, short) => {
        const top = 22 + by;
        // hinteres Bein dunkler
        s.cap(10, top, 10 - ph * 2, 28 - (ph < 0 ? 1 : 0), 1.7, 1.5, Rl, { bias: -0.25 });
        s.cap(10 - ph * 2, 28 - (ph < 0 ? 1 : 0), 11 - ph * 2, 29 - (ph < 0 ? 1 : 0), 1.6, 1.6, Rb, { bias: -0.2 });
        s.cap(13, top, 13 + ph * 2, 28 - (ph > 0 ? 1 : 0), 1.8, 1.6, Rl);
        s.cap(13 + ph * 2, 28 - (ph > 0 ? 1 : 0), 14.5 + ph * 2, 29 - (ph > 0 ? 1 : 0), 1.7, 1.7, Rb);
      };
      const backArm = (Rm, hand = SKIN) => { s.cap(9, 16 + by, 8 + ph, 21 + by, 1.6, 1.4, Rm, { bias: -0.3 }); s.vol(8 + ph, 21.5 + by, 1.5, 1.5, hand, { bias: -0.2 }); };
      const frontArm = (Rm, hand = SKIN) => { s.cap(15, 16 + by, 16 - ph, 21 + by, 1.7, 1.5, Rm); s.vol(16 - ph, 21.8 + by, 1.6, 1.6, hand); };
      const head = (Rs = SKIN, cy = 9) => s.vol(12, cy + by, 6.5, 6.1, Rs, { bias: 0.12 });
      const eyes = (col = EYE, y = 9, glow = false) => {
        // große Augen (2×3) mit Glanzpunkt, das vordere etwas größer
        for (const ex of [13, 16]) {
          s.rect(ex, y + by, 2, 3, col, undefined, glow);
          if (!glow) { s.put(ex, y + by, WHITE); s.put(ex + 1, y + 2 + by, mix(col, WHITE, 0.35)); }
        }
      };
      const brows = (col = C(90, 60, 50), y = 8) => { s.rect(13, y + by, 2, 1, col); s.rect(16, y + by, 2, 1, col); };
      const blush = () => { s.put(12, 12 + by, C(240, 150, 140)); s.put(18, 12 + by, C(240, 150, 140)); };
      const mouth = (c = C(150, 80, 70)) => { s.put(15, 13 + by, c); s.put(16, 13 + by, c); };
      const cape = (Rm, len = 27) => s.poly([[7, 15 + by], [12, 14 + by], [10, len + (frame ? 0 : 0)], [4 - Math.abs(ph), len - 1 + ph]], Rm, { bias: -0.25 });
      const belt = (Rm, y = 21) => { const bid = s.layer(); for (let x = 7; x <= 16; x++) s.put(x, y + by, Rm[x < 10 ? 3 : 1], bid); s.put(13, y + by, GOLD[4], bid); };

      switch (id) {
        case 'VANGUARD': {
          // Ritter: Helm mit Federbusch, blauer Waffenrock über Rüstung, roter Umhang
          cape(R(176, 40, 52));
          legs(STEEL, BOOT);
          backArm(STEEL, STEEL);
          s.vol(12, 18.5 + by, 5.4, 4.8, STEEL);
          s.poly([[8, 16 + by], [16, 16 + by], [16.5, 24 + by], [7.5, 24 + by]], P);
          s.rect(11, 17 + by, 2, 6, A[3]); s.rect(9, 19 + by, 6, 1, A[3]);
          belt(LEATHER, 22);
          head();
          eyes(EYE, 9); blush(); mouth();
          // offener Helm mit Wangenschutz und Nasenschiene
          s.vol(12, 7 + by, 7, 5.4, STEEL, { clip: (x, y) => y <= 7 + by || x <= 10 });
          s.rect(6, 7 + by, 13, 1, STEEL[1]);
          s.rect(15, 7 + by, 1, 4, STEEL[3]);
          s.put(9, 4 + by, STEEL[4]); s.put(10, 3 + by, STEEL[4]);
          s.cap(12, 2 + by, 7, 0 + by, 1.6, 1.2, A); s.cap(8, 1 + by, 5, 3 + by, 1.3, 0.9, A);
          s.vol(19, 9 + by, 1, 2, STEEL, { bias: 0.2 });
          frontArm(STEEL, STEEL);
          s.vol(16, 16 + by, 2.2, 2, STEEL, { bias: 0.15 });
          break;
        }
        case 'ARCANIST': {
          // Magier: lange Robe, großer Spitzhut mit Stern, brauner Bart
          s.poly([[7, 15 + by], [17, 15 + by], [20, 29], [4, 29]], P);
          s.poly([[10, 16 + by], [14, 16 + by], [15, 29], [9, 29]], R(Math.min(255, hc.primaryColor.r + 30), Math.min(255, hc.primaryColor.g + 30), Math.min(255, hc.primaryColor.b + 40)), { bias: 0.1 });
          s.rect(5, 28, 14, 1, A[3]);
          s.vol(8 - ph, 29, 1.6, 1, BOOT); s.vol(15 + ph, 29, 1.7, 1, BOOT);
          backArm(P, SKIN);
          belt(R(220, 190, 90), 21);
          head();
          eyes(EYE, 9);
          // Bart
          s.poly([[12, 12 + by], [18.5, 11.5 + by], [17, 17 + by], [13.5, 16 + by]], R(190, 186, 196));
          // Hut
          s.poly([[4, 7 + by], [21, 6 + by], [19, 4 + by], [6, 5 + by]], P, { bias: -0.05 });
          s.poly([[7, 5.5 + by], [17, 5 + by], [13, -1], [9, -1]], P, { bias: 0.05 });
          s.poly([[9, 0], [13, 0], [6, -4 + by], [4, -3]], P, { clip: (x, y) => y >= 0 });
          s.rect(7, 4 + by, 10, 1, A[2]);
          s.put(12, 2 + by, A[4], undefined, true); s.put(11, 2 + by, A[3], undefined, true); s.put(12, 1 + by, A[3], undefined, true);
          frontArm(P, SKIN);
          break;
        }
        case 'SHADOWBLADE': {
          // Assassine: Kapuze, Maske, flatternder Schal, leuchtende Augen
          legs(R(40, 52, 50), BOOT);
          backArm(P, R(40, 52, 50));
          s.vol(12, 18.5 + by, 5, 4.6, P);
          s.poly([[8, 17 + by], [16, 17 + by], [15, 24 + by], [9, 24 + by]], R(48, 60, 58));
          belt(LEATHER, 21);
          s.cap(7, 15 + by, 2 - Math.abs(ph), 19 + by + ph, 1.8, 1, A, { bias: -0.1 }); // Schal
          // Kapuze mit Gesicht im Schatten, Maske über Mund und Nase
          s.vol(12, 9 + by, 7, 6.6, R(Math.round(hc.primaryColor.r * 0.55), Math.round(hc.primaryColor.g * 0.55), Math.round(hc.primaryColor.b * 0.6)));
          s.vol(14, 10 + by, 4.6, 4.3, SKIN2, { bias: -0.15 });
          s.poly([[10, 11 + by], [19, 11 + by], [18.5, 15 + by], [10.5, 15 + by]], R(40, 46, 50));
          s.rect(13, 9 + by, 2, 1, A[4], undefined, true); s.rect(16, 9 + by, 2, 1, A[4], undefined, true);
          s.rect(12, 8 + by, 3, 1, C(30, 26, 30)); s.rect(16, 8 + by, 2, 1, C(30, 26, 30));
          s.poly([[6, 6 + by], [12, 2 + by], [17, 4 + by], [12, 4 + by]], R(Math.round(hc.primaryColor.r * 0.7), Math.round(hc.primaryColor.g * 0.7), Math.round(hc.primaryColor.b * 0.75)), { bias: 0.1 });
          frontArm(P, R(40, 52, 50));
          break;
        }
        case 'BARBARIAN': {
          // Barbar: kräftig, nackte Arme, Hörnerhelm, roter Bart, Fell
          legs(R(110, 80, 60), BOOT);
          s.cap(8, 16 + by, 6 + ph, 22 + by, 2.3, 2, SKIN, { bias: -0.3 });
          s.vol(12, 18.5 + by, 6, 5.2, SKIN);
          s.poly([[7, 19 + by], [17, 19 + by], [17, 25 + by], [7, 25 + by]], R(110, 80, 60));
          s.vol(12, 15 + by, 6.5, 2.3, R(150, 120, 90), { bias: 0.1 }); // Fellkragen
          belt(LEATHER, 21);
          head();
          eyes(EYE, 9);
          brows(C(160, 60, 30), 8);
          s.poly([[10.5, 12 + by], [19.5, 12 + by], [18, 18 + by], [12, 17.5 + by]], R(206, 96, 44)); // Bart
          s.rect(14, 13 + by, 3, 1, C(120, 50, 40));
          s.vol(12, 6.5 + by, 6.5, 4, STEEL, { clip: (x, y) => y <= 7 + by });
          s.cap(6, 6 + by, 3, 0 + by, 1.5, 0.8, BONE); s.cap(17, 5 + by, 20, -1, 1.5, 0.8, BONE, { clip: (x, y) => y >= 0 });
          s.cap(16, 16 + by, 17 - ph, 22 + by, 2.4, 2, SKIN);
          s.vol(17 - ph, 22.5 + by, 1.8, 1.7, SKIN);
          s.rect(15, 19 + by, 3, 1, LEATHER[2]);
          break;
        }
        case 'RANGER': {
          // Jägerin: grüne Kapuze, Lederweste, Köcher, Zopf
          s.poly([[4, 13 + by], [8, 12 + by], [8, 22 + by], [5, 23 + by]], LEATHER); // Köcher
          for (const x of [4, 5, 7]) s.line(x, 13 + by, x - 1, 10 + by, R(230, 220, 200)[3]);
          s.put(3, 10 + by, A[3]); s.put(6, 9 + by, A[3]);
          legs(R(90, 70, 50), BOOT);
          backArm(P, SKIN);
          s.vol(12, 18.5 + by, 5, 4.6, LEATHER);
          s.poly([[9, 16 + by], [15, 16 + by], [16, 24 + by], [8, 24 + by]], P, { bias: -0.05 });
          s.rect(11, 16 + by, 2, 8, LEATHER[2]);
          belt(LEATHER, 21);
          head();
          s.cap(7, 9 + by, 5, 16 + by + ph, 1.6, 1, R(214, 170, 90)); // Zopf
          s.vol(11.5, 7.5 + by, 6.8, 5.6, P, { clip: (x, y) => y <= 8 + by || x <= 8 });
          s.poly([[12, 4.5 + by], [19, 6 + by], [19, 7.6 + by], [12, 7.6 + by]], R(214, 170, 90)); // Pony
          eyes(C(50, 90, 60), 9); blush(); mouth();
          frontArm(P, SKIN);
          break;
        }
        case 'PALADIN': {
          // Paladin: goldene Rüstung, weißer Waffenrock mit Kreuz, weißer Umhang, Helm mit Sehschlitz
          cape(R(236, 232, 220));
          legs(P, R(120, 90, 50));
          backArm(P, P);
          s.vol(12, 18.5 + by, 5.6, 5, P);
          s.poly([[9, 17 + by], [15, 17 + by], [16, 25 + by], [8, 25 + by]], R(240, 236, 226));
          s.rect(11, 18 + by, 2, 6, R(200, 50, 60)[2]); s.rect(9, 20 + by, 6, 2, R(200, 50, 60)[2]);
          belt(LEATHER, 22);
          s.vol(12, 8.8 + by, 6.4, 6, P);
          s.rect(13, 9 + by, 6, 1, C(30, 24, 30)); s.rect(15, 8 + by, 1, 5, C(30, 24, 30));
          s.put(14, 9 + by, A[4], undefined, true); s.put(17, 9 + by, A[4], undefined, true);
          s.cap(12, 2 + by, 12, 0, 1.2, 1.2, A);
          frontArm(P, P);
          s.vol(16, 16 + by, 2.4, 2.1, P, { bias: 0.15 });
          break;
        }
        case 'MONK': {
          // Mönch: Glatze, orange Robe über eine Schulter, Schärpe, Gebetskette
          legs(R(Math.max(0, hc.primaryColor.r - 60), Math.max(0, hc.primaryColor.g - 50), Math.max(0, hc.primaryColor.b - 30)), R(200, 170, 130));
          backArm(SKIN, SKIN);
          s.vol(12, 18.5 + by, 5.4, 4.8, SKIN);
          s.poly([[8, 16 + by], [14, 15 + by], [17, 25 + by], [7, 25 + by]], P);
          s.poly([[7, 21 + by], [17, 20 + by], [17, 22 + by], [7, 23 + by]], A);
          head();
          eyes(EYE, 9); mouth(); brows(C(120, 80, 60), 7);
          s.put(10, 4 + by, SKIN[4]); s.put(9, 5 + by, SKIN[4]);
          for (const [x, y] of [[9, 15], [10, 16], [11, 17], [12, 17], [13, 16], [14, 15]]) s.put(x, y + by, C(110, 60, 40));
          s.put(12, 18 + by, GOLD[4]);
          frontArm(SKIN, SKIN);
          s.rect(15 - ph, 20 + by, 3, 1, C(244, 240, 228));
          break;
        }
        case 'ALCHEMIST': {
          // Alchemist: Mantel, Lederschürze, Zylinder mit Schutzbrille, Fläschchen am Gürtel
          s.poly([[6, 15 + by], [9, 15 + by], [8, 27], [4, 27]], P, { bias: -0.25 });
          legs(R(70, 60, 54), BOOT);
          backArm(P, SKIN);
          s.vol(12, 18.5 + by, 5.4, 4.8, P);
          s.poly([[10, 16 + by], [15, 16 + by], [16, 26 + by], [10, 26 + by]], LEATHER);
          belt(R(80, 54, 40), 21);
          s.vol(8, 22.5 + by, 1.3, 1.6, A, { glow: true }); s.vol(16.5, 23 + by, 1.2, 1.5, R(120, 235, 90), { glow: true });
          head();
          eyes(EYE, 9); mouth();
          s.poly([[12, 12 + by], [18, 12 + by], [17, 14 + by], [13, 14 + by]], R(120, 110, 100)); // Bart/Schal
          // Zylinder
          s.poly([[4, 6 + by], [20, 6 + by], [20, 7.5 + by], [4, 7.5 + by]], R(64, 48, 40));
          s.poly([[7, 0 + by], [17, 0 + by], [17, 6 + by], [7, 6 + by]], R(64, 48, 40));
          s.rect(7, 4 + by, 10, 1, A[2]);
          s.vol(12, 5 + by, 1.6, 1.4, A, { glow: true }); s.vol(16, 5 + by, 1.6, 1.4, A, { glow: true });
          frontArm(P, SKIN);
          break;
        }
        case 'CRYOMANCER': {
          // Eismagierin: Kapuzenrobe, langes weißes Haar, Eiskrone
          s.poly([[5, 14 + by], [9, 14 + by], [7, 28], [2, 28]], R(Math.max(0, hc.primaryColor.r - 40), Math.max(0, hc.primaryColor.g - 40), Math.max(0, hc.primaryColor.b - 30)), { bias: -0.2 });
          s.poly([[7, 15 + by], [17, 15 + by], [20, 29], [4, 29]], P);
          s.poly([[11, 16 + by], [13, 16 + by], [14, 29], [10, 29]], A, { bias: 0.1 });
          s.rect(5, 28, 14, 1, A[4]);
          backArm(P, SKIN);
          s.cap(7, 9 + by, 6, 19 + by, 2.4, 1.6, R(232, 240, 250)); // Haar hinten
          head(R(244, 214, 200));
          s.vol(12, 7.5 + by, 6.8, 4.8, R(236, 244, 255), { clip: (x, y) => y <= 8 + by || x <= 9 });
          eyes(C(70, 150, 230), 9); blush(); mouth(C(180, 100, 110));
          for (const [x, h] of [[8, 3], [11, 5], [14, 4], [17, 2]]) s.poly([[x - 1, 4 + by], [x + 1, 4 + by], [x, 4 - h + by]], A, { glow: true });
          frontArm(P, SKIN);
          break;
        }
        case 'SUMMONER': {
          // Totenbeschwörer: dunkle Robe, Totenkopf-Maske, grüne Seelenflammen
          s.poly([[6, 14 + by], [18, 14 + by], [21, 29], [3, 29]], P);
          s.poly([[10, 16 + by], [14, 16 + by], [15, 29], [9, 29]], R(Math.min(255, hc.primaryColor.r + 25), Math.min(255, hc.primaryColor.g + 20), Math.min(255, hc.primaryColor.b + 30)), { bias: 0.05 });
          s.rect(4, 28, 16, 1, A[2]);
          backArm(P, BONE);
          s.rect(7, 21 + by, 10, 1, A[1]); s.put(12, 22 + by, A[4], undefined, true);
          s.vol(12, 9 + by, 7, 6.6, P, { bias: -0.15 });
          s.vol(14, 10.5 + by, 3.8, 3.8, BONE);
          s.rect(13, 10 + by, 2, 2, C(20, 16, 24)); s.rect(16, 10 + by, 2, 2, C(20, 16, 24));
          s.put(13, 10 + by, A[4], undefined, true); s.put(16, 10 + by, A[4], undefined, true);
          s.rect(14, 13 + by, 3, 1, C(20, 16, 24));
          s.vol(5, 4 + by, 1.5, 2, A, { glow: true }); s.put(6, 1 + by, A[4], undefined, true);
          frontArm(P, BONE);
          break;
        }
        default: {
          legs(R(90, 80, 70), BOOT); backArm(P); s.vol(12, 18.5 + by, 5, 4.6, P); head(); eyes(); frontArm(P);
        }
      }
      // Skin-Extra: Hörner
      if (hc.skinExtra === 'horns') {
        s.cap(7, 5 + by, 4, 0, 1.3, 0.6, BONE, { clip: (x, y) => y >= 0 }); s.cap(17, 5 + by, 20, 0, 1.3, 0.6, BONE, { clip: (x, y) => y >= 0 });
      }
    });
  }
  /** Anker (Füße in der Mitte unten) und Hand-Position für Waffen. */
  const HERO_ANCHOR = { ax: 12, ay: 30, handX: 4.5, handY: 9.5 };

  // ------------------------------------------------------------------ Waffen (Griff bei px,py; zeigen nach rechts)
  function weapon(id, accent) {
    const A = fromCol(accent);
    const key = `w2:${id}:${accent.r},${accent.g},${accent.b}`;
    const mk = (w, h, px, py, fn) => ({ s: make(key, w, h, fn), px, py });
    switch (id) {
      case 'VANGUARD': return mk(19, 7, 2, 3, (s) => {
        s.cap(0, 3.5, 3, 3.5, 1, 1, LEATHER); s.cap(3.5, 0.5, 3.5, 6.5, 0.9, 0.9, GOLD);
        s.poly([[4, 2], [16, 2], [18.5, 3.5], [16, 5], [4, 5]], STEEL); s.line(5, 3, 15, 3, STEEL[4]);
      });
      case 'ARCANIST': return mk(20, 9, 3, 4, (s) => {
        s.cap(0, 4.5, 15, 4.5, 0.9, 0.9, WOOD); s.cap(14, 2, 16, 4.5, 0.9, 0.9, WOOD); s.cap(14, 7, 16, 4.5, 0.9, 0.9, WOOD);
        s.vol(17, 4.5, 2.6, 2.6, A, { glow: true }); s.put(16, 3, WHITE, undefined, true);
      });
      case 'SHADOWBLADE': return mk(13, 5, 2, 2, (s) => {
        s.cap(0, 2.5, 3, 2.5, 0.9, 0.9, DARKC); s.rect(3, 0, 1, 5, A[2]);
        s.poly([[4, 1.2], [11, 1.8], [12.5, 2.5], [11, 3.2], [4, 3.8]], STEEL); s.line(5, 2, 10, 2, STEEL[4]);
      });
      case 'BARBARIAN': return mk(18, 13, 2, 6, (s) => {
        s.cap(0, 6.5, 13, 6.5, 1, 1, WOOD);
        s.poly([[10, 0], [16, 1], [17.5, 6.5], [16, 12], [10, 13], [12, 6.5]], STEEL); s.line(15, 2, 16.5, 6.5, STEEL[4]);
        s.rect(9, 5, 2, 3, LEATHER[1]);
      });
      case 'RANGER': return mk(9, 22, 2, 11, (s) => {
        s.cap(2, 0.5, 7, 6, 0.9, 0.7, WOOD); s.cap(7, 6, 7, 16, 0.9, 0.9, WOOD); s.cap(7, 16, 2, 21.5, 0.7, 0.9, WOOD);
        s.line(2, 1, 2, 21, C(236, 232, 220)); s.rect(6, 9, 3, 4, LEATHER[2]);
      });
      case 'PALADIN': return mk(19, 11, 2, 5, (s) => {
        s.cap(0, 5.5, 13, 5.5, 0.9, 0.9, WOOD);
        s.poly([[12, 0.5], [18.5, 0.5], [18.5, 10.5], [12, 10.5]], GOLD); s.rect(13, 1, 5, 1, GOLD[4]);
        s.rect(15, 3, 1, 5, A[4], undefined, true); s.rect(14, 5, 3, 1, A[4], undefined, true);
      });
      case 'MONK': return mk(6, 6, -3, 3, (s) => { s.vol(3, 3, 2.6, 2.4, SKIN); s.rect(0, 2, 2, 3, R(244, 240, 228)[2]); });
      case 'ALCHEMIST': return mk(8, 10, -2, 6, (s) => {
        s.rect(3, 0, 2, 1, WOOD[2]); s.rect(3, 1, 2, 2, R(200, 220, 235)[3]);
        s.vol(4, 6, 3.4, 3.4, R(200, 220, 235), { bias: 0.15 }); s.vol(4, 7, 2.6, 1.8, A, { glow: true }); s.put(3, 4, WHITE, undefined, true);
      });
      case 'CRYOMANCER': return mk(21, 9, 3, 4, (s) => {
        s.cap(0, 4.5, 15, 4.5, 0.8, 0.8, R(206, 222, 240));
        s.poly([[14, 4.5], [17, 0], [20.5, 4.5], [17, 9]], A, { glow: true }); s.put(17, 2, WHITE, undefined, true);
      });
      case 'SUMMONER': return mk(21, 11, 3, 5, (s) => {
        s.cap(0, 5.5, 15, 5.5, 0.8, 0.8, BONE); s.put(5, 4, BONE[3]); s.put(9, 7, BONE[3]);
        s.vol(17, 5, 3.4, 3.2, BONE); s.rect(15, 4, 2, 2, C(20, 16, 24)); s.rect(18, 4, 2, 2, C(20, 16, 24));
        s.put(15, 4, A[4], undefined, true); s.put(18, 4, A[4], undefined, true); s.vol(19, 0.8, 1, 1.2, A, { glow: true });
      });
      default: return mk(15, 5, 1, 2, (s) => { s.cap(0, 2.5, 14, 2.5, 1, 1, STEEL); });
    }
  }

  CH.ART = { R, C, mix, ramp, Spr, make, hero, HERO_ANCHOR, weapon, SKIN, SKIN2, STEEL, GOLD, LEATHER, BOOT, WOOD, BONE, DARKC, WHITE, EYE };
})();
