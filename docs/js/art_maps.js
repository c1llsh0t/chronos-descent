/*
 * CHRONOS – Karten-Grafik pro Welt (ab 2.4.0-web).
 * Jede Welt hat einen eigenen Stil mit eigenen Böden, Wänden und eigener Deko:
 *   vault  – Chronos-Gewölbe (alter Stil aus pixelart.js)
 *   forest – Grasland: Gras, Erdwege, Baumkronen als Wände, Bäume, Büsche, Blumen, Steine
 *   lava   – Lava-Welt: Basalt mit Glutrissen, Obsidian, Knochen, Lavapfützen
 *   castle – Verlassenes Schloss: Holzdielen, Teppiche, Steinflure, (kaputte) Möbel, Fenster, Bilder
 *   dead   – Welt der Toten: dunkle Erde, Friedhofsmauern, Grabsteine, tote Bäume, Särge, Laternen
 */
'use strict';
(function () {
  const CH = window.CH;
  const A = CH.ART;
  const { R, C, mix, make } = A;
  const N = 22; // Kachelgröße in Grafik-Pixeln
  const K = C(16, 12, 22), WHITE = A.WHITE;

  const STYLE_BY_WORLD = { 0: 'vault', 1: 'forest', 2: 'lava', 3: 'castle', 4: 'dead' };
  function style(themeId) { return STYLE_BY_WORLD[Math.floor((themeId || 1) / 10)] || 'vault'; }

  // ------------------------------------------------------------------ Zufall/Rauschen
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(x, y, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }

  // Kachel-Canvas aus Pixeln
  function tile(w, h, fn) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d'); const img = x.createImageData(w, h);
    const set = (px, py, c, a = 1) => {
      px = Math.floor(px); py = Math.floor(py);
      if (px < 0 || py < 0 || px >= w || py >= h || !c) return;
      const o = (py * w + px) * 4;
      if (a >= 1) { img.data[o] = c.r; img.data[o + 1] = c.g; img.data[o + 2] = c.b; img.data[o + 3] = 255; }
      else { img.data[o] = img.data[o] * (1 - a) + c.r * a; img.data[o + 1] = img.data[o + 1] * (1 - a) + c.g * a; img.data[o + 2] = img.data[o + 2] * (1 - a) + c.b * a; img.data[o + 3] = 255; }
    };
    const get = (px, py) => { const o = (py * w + px) * 4; return C(img.data[o], img.data[o + 1], img.data[o + 2]); };
    fn(set, get);
    x.putImageData(img, 0, 0);
    return cv;
  }
  const add = (c, d) => C(Math.max(0, Math.min(255, c.r + d)), Math.max(0, Math.min(255, c.g + d)), Math.max(0, Math.min(255, c.b + d)));
  /** Runde Blätter-/Steinballen mit Licht oben links (für Baumkronen, Büsche, Felsen). */
  function blob(set, cx, cy, r, ramp, R0) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, d = dx * dx + dy * dy;
      if (d > 1) continue;
      const I = -0.45 * dx - 0.65 * dy + 0.6 * Math.sqrt(1 - d) + (R0 ? (R0() - 0.5) * 0.25 : 0);
      set(x, y, ramp[I < -0.05 ? 0 : I < 0.3 ? 1 : I < 0.68 ? 2 : I < 0.88 ? 3 : 4]);
    }
  }

  // ------------------------------------------------------------------ Kacheln je Stil
  const tileCache = {};
  function tiles(th, st) {
    const key = st + ':' + th.id;
    if (tileCache[key]) return tileCache[key];
    const T = { floors: [], wallTops: [], wallFronts: [], paths: [], style: st };
    const s0 = th.id * 7919;
    if (st === 'forest') {
      const G = R(76, 156, 62), Gd = R(52, 118, 54), F = [C(250, 246, 236), C(255, 214, 80), C(240, 120, 150), C(150, 170, 255)];
      for (let v = 0; v < 10; v++) {
        const r = rng(s0 + v * 131);
        T.floors.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = r(); set(x, y, q < 0.12 ? G[1] : q < 0.82 ? G[2] : G[3]); }
          // Grashalme: kleine helle Spitzen mit dunklem Fuß
          for (let i = 0; i < 16; i++) { const x = Math.floor(r() * N), y = 2 + Math.floor(r() * (N - 2)); set(x, y, G[4]); set(x, y + 1, G[3]); set(x - 1, y + 1, G[1]); set(x + 1, y + 1, G[1]); }
          if (v === 6 || v === 7) for (let i = 0; i < 3; i++) { const x = 3 + Math.floor(r() * 16), y = 3 + Math.floor(r() * 16), c = F[Math.floor(r() * F.length)]; set(x, y - 1, c); set(x - 1, y, c); set(x + 1, y, c); set(x, y + 1, c); set(x, y, C(255, 220, 90)); set(x, y + 2, Gd[1]); }
          if (v === 8) for (let i = 0; i < 2; i++) { const x = 4 + Math.floor(r() * 14), y = 4 + Math.floor(r() * 14); blob(set, x, y, 1.8, R(150, 150, 140)); }
          if (v === 9) for (let i = 0; i < 18; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); set(x, y, Gd[1]); }
        }));
      }
      const D = R(176, 128, 78);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 900 + v * 17);
        T.paths.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = r(); set(x, y, q < 0.15 ? D[1] : q < 0.85 ? D[2] : D[3]); }
          for (let i = 0; i < 6; i++) { const x = 1 + Math.floor(r() * 20), y = 1 + Math.floor(r() * 20); set(x, y, R(160, 150, 140)[3]); set(x + 1, y, R(160, 150, 140)[1]); set(x, y + 1, D[0]); }
          for (let x = 0; x < N; x++) if (r() < 0.25) set(x, Math.floor(r() * N), D[1]);
        }));
      }
      const L = R(64, 136, 66);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 500 + v * 29);
        T.wallTops.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, C(28, 64, 40));
          for (let i = 0; i < 16; i++) blob(set, r() * N, r() * N, 3 + r() * 3, L, r);
          for (let i = 0; i < 10; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N); set(x, y, L[4]); }
        }));
        T.wallFronts.push(tile(N, 8, (set) => {
          for (let y = 0; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, C(30, 70, 42));
          for (let i = 0; i < 8; i++) blob(set, r() * N, 2 + r() * 3, 2.5 + r() * 2, R(52, 112, 56), r);
          for (let x = 0; x < N; x++) { set(x, 7, C(22, 48, 30)); if (r() < 0.4) set(x, 6, C(26, 56, 34)); }
          for (const x of [4 + Math.floor(r() * 4), 14 + Math.floor(r() * 4)]) { set(x, 6, C(92, 62, 40)); set(x, 7, C(70, 46, 30)); set(x + 1, 6, C(70, 46, 30)); }
        }));
      }
    } else if (st === 'castle') {
      const Wd = R(150, 98, 58), Wl = R(170, 116, 70);
      for (let v = 0; v < 10; v++) {
        const r = rng(s0 + v * 71);
        T.floors.push(tile(N, N, (set) => {
          // Holzdielen: 4 Bretter à 5 px, versetzte Stöße, Maserung, Nägel
          for (let b = 0; b < 5; b++) {
            const base = r() < 0.5 ? Wd : Wl, y0 = b * 5 - 1, cut = Math.floor(r() * N);
            for (let y = y0; y < y0 + 5; y++) for (let x = 0; x < N; x++) {
              let c = y === y0 + 4 ? base[0] : y === y0 ? base[3] : base[2];
              if (x === cut && y !== y0 + 4) c = base[1];
              if (r() < 0.06 && y !== y0 + 4) c = base[1];
              set(x, y, c);
            }
            for (let x = 0; x < N; x++) if ((x + b * 3) % 9 === 0) set(x, y0 + 2, base[1]);
          }
          if (v === 9) { // kaputtes Brett (selten)
            for (let x = 6; x < 14; x++) for (let y = 9; y < 13; y++) set(x, y, C(52, 34, 26));
            for (let x = 6; x < 14; x += 2) set(x, 8, Wd[1]);
            set(7, 12, Wd[0]); set(12, 13, Wd[0]);
          }
          if (v === 7 || v === 8) for (let i = 0; i < 14; i++) set(Math.floor(r() * N), Math.floor(r() * N), C(200, 190, 180), 0.35); // Staub
          if (v === 6) { for (let i = 0; i < 4; i++) { const x = 3 + Math.floor(r() * 16), y = 3 + Math.floor(r() * 16); set(x, y, C(236, 230, 214)); set(x + 1, y, C(220, 212, 196)); set(x, y + 1, C(200, 192, 176)); } } // Papierfetzen
        }));
      }
      const St = R(124, 120, 132);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 300 + v * 13);
        T.paths.push(tile(N, N, (set) => {
          // Steinplatten im Schachbrett, Risse
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const q = ((x < 11) !== (y < 11)) ? 1 : 0, base = q ? St : R(108, 104, 118);
            let c = (x % 11 === 0 || y % 11 === 0) ? base[0] : (x % 11 === 1 || y % 11 === 1) ? base[3] : base[2];
            if (r() < 0.05) c = base[1];
            set(x, y, c);
          }
          if (v === 2) { let x = 4, y = 3; for (let i = 0; i < 10; i++) { set(x, y, St[0]); x += r() < 0.6 ? 1 : 0; y += 1; } }
        }));
      }
      const Ws = R(64, 58, 72);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 700 + v * 37);
        T.wallTops.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, Ws[1]);
          for (let row = 0; row * 5 < N; row++) { let x0 = row % 2 ? -3 : 0; while (x0 < N) { const w = 6 + Math.floor(r() * 3); for (let y = 0; y < 4; y++) for (let x = 0; x < w - 1; x++) set(x0 + x, row * 5 + y, y === 0 ? Ws[3] : y === 3 ? Ws[1] : Ws[2]); x0 += w; } }
        }));
        const Wf = R(146, 136, 140), Pn = R(110, 70, 44);
        T.wallFronts.push(tile(N, 8, (set) => {
          for (let y = 0; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, Wf[1]);
          for (let x = 0; x < N; x++) { set(x, 0, Wf[3]); }
          let x0 = v % 2 ? -3 : 0; while (x0 < N) { const w = 5 + Math.floor(r() * 3); for (let y = 1; y < 4; y++) for (let x = 0; x < w - 1; x++) set(x0 + x, y, y === 1 ? Wf[3] : Wf[2]); x0 += w; }
          for (let y = 4; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, y === 4 ? Pn[3] : y === 7 ? Pn[0] : (x % 6 === 0 ? Pn[1] : Pn[2]));
        }));
      }
      T.carpet = R(150, 34, 48);
    } else if (st === 'dead') {
      const G = R(68, 78, 64), Dt = R(74, 64, 58);
      for (let v = 0; v < 10; v++) {
        const r = rng(s0 + v * 97);
        T.floors.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = r(); set(x, y, q < 0.25 ? Dt[1] : q < 0.55 ? Dt[2] : q < 0.92 ? G[1] : G[2]); }
          for (let i = 0; i < 9; i++) { const x = Math.floor(r() * N), y = 1 + Math.floor(r() * (N - 1)); set(x, y, G[3]); set(x, y + 1, G[2]); }
          if (v === 6 || v === 7) { const cx = 4 + Math.floor(r() * 12), cy = 4 + Math.floor(r() * 12); for (let i = 0; i < 12; i++) set(cx + Math.floor((r() - 0.5) * 7), cy + Math.floor((r() - 0.5) * 4), r() < 0.5 ? C(90, 200, 140) : C(130, 255, 180), 0.7); }
          if (v === 8) { const x = 5 + Math.floor(r() * 10), y = 6 + Math.floor(r() * 10); for (let k = 0; k < 5; k++) set(x + k, y, A.BONE[3]); set(x - 1, y - 1, A.BONE[2]); set(x - 1, y + 1, A.BONE[2]); set(x + 5, y - 1, A.BONE[2]); set(x + 5, y + 1, A.BONE[2]); }
        }));
      }
      const Cb = R(96, 98, 104);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 400 + v * 19);
        T.paths.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, Dt[0]);
          for (let i = 0; i < 14; i++) blob(set, 2 + r() * 18, 2 + r() * 18, 2 + r() * 1.5, Cb, r);
        }));
      }
      const Ws = R(70, 74, 80);
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 800 + v * 23);
        T.wallTops.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, Ws[1]);
          for (let i = 0; i < 12; i++) blob(set, r() * N, r() * N, 2.5 + r() * 2.5, Ws, r);
          for (let i = 0; i < 10; i++) set(Math.floor(r() * N), Math.floor(r() * N), C(90, 120, 80));
        }));
        T.wallFronts.push(tile(N, 8, (set) => {
          for (let y = 0; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, Ws[1]);
          for (let row = 0; row < 2; row++) { let x0 = row ? -2 : 0; while (x0 < N) { const w = 4 + Math.floor(r() * 3); for (let y = 0; y < 3; y++) for (let x = 0; x < w - 1; x++) set(x0 + x, 1 + row * 4 + y, y === 0 ? Ws[3] : Ws[2]); x0 += w; } }
          for (let x = 0; x < N; x++) if (r() < 0.3) set(x, 0, C(80, 120, 70));
        }));
      }
    } else if (st === 'lava') {
      const B = R(th.floor[0] + 14, th.floor[1] + 8, th.floor[2] + 8);
      for (let v = 0; v < 10; v++) {
        const r = rng(s0 + v * 53);
        T.floors.push(tile(N, N, (set) => {
          // glatte Basaltplatten mit feinen dunklen Fugen
          const pts = [0, 1, 2, 3].map(() => [r() * N, r() * N]);
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            let d1 = 1e9, d2 = 1e9, k = 0;
            for (let i = 0; i < pts.length; i++) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const d = Math.hypot(x - pts[i][0] - ox, y - pts[i][1] - oy); if (d < d1) { d2 = d1; d1 = d; k = i; } else if (d < d2) d2 = d; }
            let c = (d2 - d1) < 1.1 ? B[0] : (k % 2 ? B[2] : add(B[2], -6));
            if ((d2 - d1) >= 1.1 && (d2 - d1) < 2) c = B[3];
            if (r() < 0.05) c = add(c, -5);
            set(x, y, c);
          }
          if (v >= 4 && v <= 7) { let x = Math.floor(r() * 6), y = 4 + Math.floor(r() * 14); for (let k = 0; k < 16; k++) { set(x, y, k % 4 ? C(255, 110, 30) : C(255, 200, 90)); set(x, y + 1, C(130, 30, 10), 0.8); x += 1; y += r() < 0.5 ? (r() < 0.5 ? 1 : -1) : 0; } }
          if (v === 8) for (let i = 0; i < 6; i++) set(Math.floor(r() * N), Math.floor(r() * N), C(255, 150, 60));
        }));
      }
      const Wr = R(Math.max(0, th.wallTop[0] - 22), Math.max(0, th.wallTop[1] - 18), Math.max(0, th.wallTop[2] - 14));
      for (let v = 0; v < 4; v++) {
        const r = rng(s0 + 600 + v * 41);
        T.wallTops.push(tile(N, N, (set) => {
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, Wr[0]);
          for (let i = 0; i < 10; i++) blob(set, r() * N, r() * N, 3 + r() * 3, Wr, r);
          let x = Math.floor(r() * N), y = 0; for (let k = 0; k < 24; k++) { set(x, y, C(230, 90, 30)); y += 1; x += r() < 0.5 ? 1 : -1; }
        }));
        T.wallFronts.push(tile(N, 8, (set) => {
          for (let y = 0; y < 8; y++) for (let x = 0; x < N; x++) set(x, y, Wr[1]);
          for (let i = 0; i < 6; i++) blob(set, r() * N, 3 + r() * 3, 2 + r() * 2, Wr, r);
          for (let x = 0; x < N; x++) if (r() < 0.2) set(x, 7, C(255, 120, 40));
        }));
      }
    }
    tileCache[key] = T;
    return T;
  }

  // ------------------------------------------------------------------ Deko-Sprites (neuer Stil)
  const S = (key, w, h, fn, o) => make('d:' + key, w, h, fn, o);
  const TRUNK = R(116, 78, 48), LEAF = R(70, 150, 64), LEAF2 = R(90, 170, 70), PINK = R(244, 160, 190), ROCK = R(150, 146, 140);
  const decorSprites = {
    // ---------------- Grasland
    tree: (v) => S('tree' + v, 30, 40, (s) => {
      s.cap(15, 39, 15, 24, 3, 2.4, TRUNK); s.cap(15, 28, 10, 22, 1.4, 1, TRUNK); s.cap(15, 30, 21, 24, 1.4, 1, TRUNK);
      const Lf = v === 2 ? PINK : v === 1 ? LEAF2 : LEAF;
      s.vol(15, 16, 13, 11, Lf);
      s.vol(8, 19, 6.5, 5.5, Lf, { bias: -0.1 }); s.vol(22, 20, 6.5, 5.5, Lf, { bias: -0.15 });
      s.vol(12, 10, 6, 5, Lf, { bias: 0.15 }); s.vol(19, 11, 5.5, 4.5, Lf, { bias: 0.1 });
      if (v === 0) for (const [x, y] of [[9, 14], [20, 16], [14, 21]]) s.vol(x, y, 1.2, 1.2, R(230, 60, 60));
    }),
    bush: (v) => S('bush' + v, 18, 13, (s) => {
      s.vol(9, 8, 8.5, 5.5, v ? LEAF2 : LEAF); s.vol(5, 8, 4.5, 4, v ? LEAF2 : LEAF, { bias: 0.1 }); s.vol(13, 7, 4, 4, v ? LEAF2 : LEAF, { bias: 0.15 });
      if (v === 1) for (const [x, y] of [[6, 6], [11, 5], [13, 9]]) { s.put(x, y, C(250, 240, 250)); s.put(x + 1, y, C(255, 210, 90)); }
    }),
    flowers: (v) => S('flw' + v, 16, 10, (s) => {
      const cols = [R(250, 244, 236), R(255, 210, 80), R(240, 120, 160), R(150, 170, 255)];
      for (let i = 0; i < 5; i++) {
        const x = 2 + i * 3, y = 3 + (i * 7 + v) % 4, c = cols[(i + v) % 4];
        s.line(x, y + 1, x, 9, R(60, 130, 56)[1]);
        s.put(x - 1, y, c[2]); s.put(x + 1, y, c[2]); s.put(x, y - 1, c[3]); s.put(x, y + 1, c[1]); s.put(x, y, C(255, 220, 80));
      }
    }, { outline: false }),
    rock: (v) => S('rock' + v, 16, 11, (s) => { s.vol(8, 7, 7, 4.5, ROCK); s.vol(5, 6, 3.5, 3, ROCK, { bias: 0.1 }); s.put(10, 4, R(90, 150, 70)[2]); s.put(11, 4, R(90, 150, 70)[3]); }),
    stump: () => S('stump', 14, 11, (s) => { s.cap(7, 10, 7, 5, 4.5, 4.5, TRUNK); s.vol(7, 4, 4.5, 2, R(196, 150, 100)); s.put(6, 4, R(150, 110, 70)[1]); s.put(8, 4, R(150, 110, 70)[1]); }),
    mushrooms: () => S('shrooms', 12, 9, (s) => { for (const [x, h] of [[3, 4], [7, 6], [10, 3]]) { s.rect(x, 8 - h + 2, 1, h - 1, R(240, 228, 204)[2]); s.vol(x + 0.5, 8 - h + 1.5, 2.2, 1.6, R(220, 70, 60)); } }),
    tallgrass: (v) => S('tg' + v, 14, 10, (s) => { for (let i = 0; i < 6; i++) { const x = 1 + i * 2.2; s.line(x, 9, x + (i % 2 ? 1 : -1), 2 + (i * 3 + v) % 4, R(86, 170, 70)[i % 2 ? 3 : 2]); } }, { outline: false }),
    // ---------------- Schloss
    bookshelf: (broken) => S('shelf' + broken, 22, 30, (s) => {
      const Wd = R(110, 70, 42);
      s.poly([[1, 0], [21, 0], [21, 30], [1, 30]], Wd, { bias: -0.1 });
      for (const y of [8, 16, 24]) s.rect(2, y, 19, 1, Wd[3]);
      const bk = [R(150, 40, 50), R(50, 80, 140), R(60, 120, 70), R(200, 160, 60), R(110, 60, 120)];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
        if (broken && (i + row) % 3 === 0) continue;
        const h = 5 + ((i * 3 + row) % 3), c = bk[(i + row * 2) % 5];
        s.rect(3 + i * 2, row * 8 + 8 - h, 2, h, c[(i % 2) + 1]);
      }
      if (broken) { s.line(4, 26, 12, 30, K); s.rect(5, 27, 4, 2, bk[0][2]); s.rect(12, 28, 3, 2, bk[1][2]); s.line(18, 2, 14, 9, K); }
    }),
    table: (broken) => S('table' + broken, 26, 18, (s) => {
      const Wd = R(150, 100, 60);
      if (broken) {
        s.poly([[1, 8], [23, 3], [25, 7], [3, 12]], Wd); s.cap(4, 12, 3, 17, 1, 1, Wd); s.cap(21, 7, 22, 12, 1, 1, Wd);
        s.cap(10, 16, 16, 15, 0.9, 0.9, Wd[1] ? Wd : Wd);
      } else {
        s.poly([[1, 4], [25, 4], [25, 9], [1, 9]], Wd); s.rect(1, 4, 24, 1, Wd[4]);
        s.cap(3, 9, 3, 17, 1, 1, Wd); s.cap(23, 9, 23, 17, 1, 1, Wd);
        s.cap(18, 4, 18, 1, 0.8, 0.8, R(236, 226, 200)); s.put(18, 0, C(255, 210, 90), undefined, true);
        s.vol(8, 3, 2, 1.4, R(200, 200, 210));
      }
    }),
    chair: (toppled) => S('chair' + toppled, 14, 16, (s) => {
      const Wd = R(130, 84, 50);
      if (toppled) { s.poly([[1, 10], [13, 10], [13, 13], [1, 13]], Wd); s.cap(2, 9, 2, 3, 0.9, 0.9, Wd); s.cap(12, 13, 13, 15, 0.8, 0.8, Wd); s.rect(1, 9, 12, 1, R(150, 40, 50)[2]); }
      else { s.cap(3, 1, 3, 15, 0.9, 0.9, Wd); s.poly([[3, 8], [12, 8], [12, 10], [3, 10]], Wd); s.cap(12, 10, 12, 15, 0.9, 0.9, Wd); s.rect(4, 7, 8, 1, R(150, 40, 50)[2]); }
    }),
    bed: () => S('bed', 26, 22, (s) => {
      const Wd = R(120, 76, 46);
      s.poly([[1, 0], [25, 0], [25, 6], [1, 6]], Wd);
      s.poly([[2, 5], [24, 5], [24, 21], [2, 21]], R(220, 210, 196));
      s.poly([[2, 10], [24, 10], [24, 21], [2, 21]], R(150, 44, 58));
      s.line(6, 12, 14, 19, K); s.line(14, 19, 12, 21, K); // Riss
      s.vol(8, 7, 4, 2, R(244, 240, 230)); s.vol(18, 7, 4, 2, R(244, 240, 230));
    }),
    barrel: (v) => S('barrel' + v, 14, 16, (s) => {
      s.cap(7, 3, 7, 13, 6, 6, R(150, 96, 56)); s.rect(1, 4, 12, 1, R(110, 110, 120)[2]); s.rect(1, 11, 12, 1, R(110, 110, 120)[2]);
      s.vol(7, 2.5, 5.5, 2, R(170, 120, 74), { bias: 0.1 });
      if (v) { s.line(4, 5, 7, 10, K); s.line(7, 10, 5, 14, K); }
    }),
    crate: (broken) => S('crate' + broken, 16, 16, (s) => {
      const Wd = R(176, 128, 74);
      s.poly([[1, 1], [15, 1], [15, 15], [1, 15]], Wd);
      s.rect(1, 1, 14, 1, Wd[4]); s.rect(1, 7, 14, 1, Wd[1]); s.line(2, 2, 14, 14, Wd[1]);
      if (broken) { s.poly([[8, 1], [15, 1], [15, 8]], [K, K, K, K, K]); s.line(9, 2, 14, 7, Wd[3]); s.cap(16, 14, 12, 15, 0.7, 0.7, Wd); }
    }),
    rubble: (v) => S('rubble' + v, 18, 10, (s) => { for (const [x, y, r] of [[4, 7, 2.6], [9, 6, 3.2], [14, 7, 2.2], [7, 3, 1.8]]) s.vol(x, y, r, r * 0.8, R(140, 132, 140)); if (v) s.cap(1, 8, 9, 2, 0.8, 0.8, R(130, 84, 50)); }),
    candelabra: () => S('candel', 12, 22, (s) => {
      s.cap(6, 21, 6, 8, 0.9, 0.9, A.GOLD); s.poly([[2, 21], [10, 21], [6, 18]], A.GOLD);
      s.cap(1, 9, 11, 9, 0.8, 0.8, A.GOLD);
      for (const x of [1, 6, 11]) { s.rect(x, 4, 1, 4, R(240, 232, 210)[2]); s.put(x, 2, C(255, 200, 80), undefined, true); s.put(x, 3, C(255, 240, 160), undefined, true); }
    }),
    armor: () => S('armor', 14, 28, (s) => {
      s.cap(7, 27, 7, 20, 0.8, 0.8, R(110, 76, 46)); s.poly([[3, 27], [11, 27], [7, 25]], R(110, 76, 46));
      s.vol(7, 15, 4.5, 5, A.STEEL); s.vol(7, 7, 3.5, 3.6, A.STEEL); s.rect(6, 6, 4, 1, K);
      s.cap(3, 12, 2, 19, 1.1, 1, A.STEEL, { bias: -0.2 }); s.cap(11, 12, 12, 19, 1.1, 1, A.STEEL);
    }),
    carpetEnd: () => null,
    // ---------------- Welt der Toten
    tomb: (v) => S('tomb' + v, 16, 20, (s) => {
      const St = R(150, 152, 160);
      if (v === 0) { s.poly([[2, 19], [14, 19], [14, 7], [8, 1], [2, 7]], St); s.vol(8, 6, 6, 5, St, { clip: (x, y) => y < 8 }); s.rect(5, 9, 6, 1, St[0]); s.rect(5, 12, 6, 1, St[0]); }
      else if (v === 1) { s.cap(8, 19, 8, 2, 1.6, 1.6, St); s.cap(3, 7, 13, 7, 1.5, 1.5, St); }
      else { s.poly([[2, 19], [14, 19], [13, 9], [9, 6], [6, 11], [3, 8]], St); s.line(6, 11, 9, 15, St[0]); }
      s.vol(8, 19, 7, 1.5, R(70, 90, 60), { bias: -0.2 });
      s.put(4, 17, C(90, 140, 80)); s.put(12, 18, C(90, 140, 80));
    }),
    deadtree: (v) => S('deadtree' + v, 26, 38, (s) => {
      const Tr = R(84, 72, 70);
      s.cap(13, 37, 13, 14, 2.6, 1.6, Tr); s.cap(13, 22, 5, 12, 1.2, 0.6, Tr); s.cap(13, 18, 22, 8, 1.2, 0.6, Tr);
      s.cap(13, 14, 10, 3, 1, 0.5, Tr); s.cap(8, 15, 4, 16, 0.7, 0.4, Tr); s.cap(19, 11, 24, 13, 0.7, 0.4, Tr);
      if (v) { s.vol(22, 8, 1.6, 1.2, R(40, 30, 40)); s.put(22, 7, C(255, 220, 80), undefined, true); }
    }),
    coffin: () => S('coffin', 14, 24, (s) => { s.poly([[4, 1], [10, 1], [13, 7], [10, 23], [4, 23], [1, 7]], R(96, 62, 46)); s.cap(7, 6, 7, 16, 0.6, 0.6, A.GOLD); s.cap(4, 9, 10, 9, 0.6, 0.6, A.GOLD); }),
    lantern: () => S('lantern', 10, 22, (s) => { s.cap(5, 21, 5, 8, 0.8, 0.8, R(60, 60, 70)); s.poly([[2, 2], [8, 2], [8, 8], [2, 8]], R(60, 60, 70)); s.rect(3, 3, 4, 4, C(170, 255, 200), undefined, true); s.put(4, 4, C(240, 255, 245), undefined, true); }),
    bones: () => S('bones', 16, 9, (s) => { s.cap(2, 6, 12, 3, 0.7, 0.7, A.BONE); s.vol(12, 6, 2.5, 2.3, A.BONE); s.put(11, 6, K); s.put(13, 6, K); s.cap(4, 3, 7, 7, 0.6, 0.6, A.BONE); }),
    // ---------------- Lava-Welt
    obsidian: (v) => S('obs' + v, 18, 22, (s) => {
      const O = R(52, 40, 60);
      s.poly([[2, 21], [6, 4], [9, 21]], O); s.poly([[7, 21], [11, 1], [15, 21]], O, { bias: 0.1 }); if (v) s.poly([[12, 21], [15, 10], [17, 21]], O);
      s.line(11, 3, 11, 12, R(160, 120, 200)[3]);
    }),
    lavapool: () => S('lpool', 22, 10, (s) => { s.vol(11, 5, 10, 4, R(80, 40, 30)); s.vol(11, 5, 8, 3, R(255, 130, 40), { glow: true }); s.vol(9, 4.5, 3, 1.2, R(255, 230, 140), { glow: true }); }),
    skullpile: () => S('skulls2', 16, 11, (s) => { for (const [x, y] of [[4, 7], [10, 7], [7, 3]]) { s.vol(x, y, 2.8, 2.6, A.BONE); s.put(x - 1, y, K); s.put(x + 1, y, K); } }),
  };
  /** Säulen-Ersatz je Welt (blockierende Kachel mitten im Raum). */
  function pillar(st, v) {
    if (st === 'forest') return v % 2 ? dec('stump') : dec('rock', 0);
    if (st === 'lava') return dec('obsidian', v % 2);
    if (st === 'dead') return dec('tomb', v % 3);
    return null; // Schloss: Steinsäule wie gehabt
  }
  function dec(kind, v) { const f = decorSprites[kind]; return f ? f(v || 0) : null; }

  /**
   * Große Deko pro Kachel (wird nach allen Kacheln gezeichnet, darf nach oben überstehen).
   * Gibt { spr, ox, oy } zurück: ox/oy = Fußpunkt relativ zur Kachel (in Spiel-Einheiten).
   */
  function bigDecor(st, map, tx, ty, seed, Tile, roomAt) {
    const t = map.getTile(tx, ty);
    const h = hash(tx, ty, seed) % 1000, v = hash(tx, ty, seed + 9);
    const floor = (x, y) => map.getTile(x, y) === Tile.FLOOR;
    const wall = (x, y) => map.getTile(x, y) === Tile.WALL;
    const inRoom = roomAt(tx, ty);
    // Keine Kisten, Fässer, Möbel usw. auf Fackel-Feldern
    if (t === Tile.FLOOR && map.hasTorchAt && map.hasTorchAt(tx, ty)) return null;
    if (st === 'forest') {
      if (t === Tile.WALL && floor(tx, ty + 1) && h < 380) return { spr: dec('tree', v % 3), ox: 22, oy: 40 };
      if (t === Tile.WALL && (floor(tx - 1, ty) || floor(tx + 1, ty)) && h < 450) return { spr: dec('tree', (v >> 2) % 3), ox: 22, oy: 44 };
      if (t === Tile.WALL && !floor(tx, ty + 1) && wall(tx, ty + 1) && h < 220) return { spr: dec('tree', (v >> 3) % 3), ox: 22, oy: 44 };
      if (t !== Tile.FLOOR) return null;
      const nearWall = wall(tx, ty - 1) || wall(tx - 1, ty) || wall(tx + 1, ty);
      if (nearWall && h < 120) return { spr: dec('bush', v % 2), ox: 22, oy: 30 };
      if (nearWall && h < 150) return { spr: dec('rock', 0), ox: 22, oy: 32 };
      if (inRoom && h < 40) return { spr: dec('flowers', v % 4), ox: 22, oy: 30 };
      if (inRoom && h < 60) return { spr: dec('tallgrass', v % 3), ox: 22, oy: 30 };
      if (nearWall && h < 170) return { spr: dec('mushrooms'), ox: 22, oy: 30 };
      if (inRoom && h < 68) return { spr: dec('stump'), ox: 22, oy: 32 };
      return null;
    }
    if (st === 'castle') {
      if (t !== Tile.FLOOR) return null;
      // keine Möbel direkt unter Wandfackeln, Fenstern oder Bildern
      const up = wall(tx, ty - 1) && !wallDecor(st, map, tx, ty - 1, seed, Tile);
      if (up && inRoom) {
        if (h < 110) return { spr: dec('bookshelf', v % 3 === 0 ? 1 : 0), ox: 22, oy: 36 };
        if (h < 170) return { spr: dec('table', v % 2), ox: 22, oy: 34 };
        if (h < 210) return { spr: dec('bed'), ox: 22, oy: 40 };
        if (h < 250) return { spr: dec('armor'), ox: 22, oy: 38 };
        if (h < 300) return { spr: dec('barrel', v % 2), ox: 22, oy: 34 };
        if (h < 330) return { spr: dec('candelabra'), ox: 22, oy: 36 };
      }
      if ((wall(tx - 1, ty) || wall(tx + 1, ty)) && h < 70) return { spr: dec('crate', v % 2), ox: 22, oy: 34 };
      if (inRoom && h < 22) return { spr: dec('chair', v % 2), ox: 22, oy: 32 };
      if (h < 36) return { spr: dec('rubble', v % 2), ox: 22, oy: 30 };
      return null;
    }
    if (st === 'dead') {
      if (t === Tile.WALL && floor(tx, ty + 1) && h < 110) return { spr: dec('deadtree', v % 2), ox: 22, oy: 42 };
      if (t !== Tile.FLOOR) return null;
      const up = wall(tx, ty - 1);
      if (up && h < 260) return { spr: dec('tomb', v % 3), ox: 22, oy: 34 };
      if (up && h < 300) return { spr: dec('lantern'), ox: 22, oy: 34 };
      if (inRoom && h < 30) return { spr: dec('tomb', v % 3), ox: 22, oy: 34 };
      if (inRoom && h < 42) return { spr: dec('coffin'), ox: 22, oy: 36 };
      if (h < 62) return { spr: dec('bones'), ox: 22, oy: 30 };
      return null;
    }
    if (st === 'lava') {
      if (t !== Tile.FLOOR) return null;
      const near = wall(tx, ty - 1) || wall(tx - 1, ty) || wall(tx + 1, ty);
      if (near && h < 120) return { spr: dec('obsidian', v % 2), ox: 22, oy: 34 };
      if (inRoom && h < 26) return { spr: dec('lavapool'), ox: 22, oy: 30, glow: [255, 130, 40] };
      if (h < 52) return { spr: dec('skullpile'), ox: 22, oy: 30 };
      return null;
    }
    return null;
  }

  /** Wand-Deko (auf der Vorderseite) im neuen Stil. */
  const wallSprites = {
    window: (v) => S('win' + v, 14, 20, (s) => {
      s.poly([[1, 20], [13, 20], [13, 6], [7, 0], [1, 6]], R(70, 64, 76));
      s.poly([[3, 19], [11, 19], [11, 7], [7, 2.5], [3, 7]], R(70, 100, 170), { glow: true });
      s.line(7, 3, 7, 19, R(70, 64, 76)[1]); s.line(3, 11, 11, 11, R(70, 64, 76)[1]);
      s.vol(9, 6, 1.6, 1.6, R(240, 240, 220), { glow: true });
      if (v) { s.line(4, 13, 10, 18, C(200, 220, 255), undefined, true); s.line(9, 13, 5, 17, C(30, 30, 50)); }
    }),
    painting: (v) => S('paint' + v, 16, 14, (s) => {
      s.poly([[0, 0], [16, 1], [15, 14], [1, 13]], A.GOLD);
      s.poly([[2, 2], [14, 3], [13.5, 12], [2.5, 11]], v ? R(70, 110, 80) : R(110, 80, 130));
      s.vol(8, 8, 3, 2.5, v ? R(220, 190, 120) : R(220, 200, 180));
      if (v === 1) { s.line(4, 3, 9, 10, K); s.line(9, 10, 6, 12, K); }
    }),
    tapestry: () => S('tapestry', 14, 22, (s) => {
      s.cap(0, 1, 14, 1, 0.8, 0.8, A.WOOD);
      s.poly([[1, 2], [13, 2], [13, 16], [10, 21], [8, 17], [5, 21], [1, 15]], R(150, 34, 48));
      s.rect(1, 3, 12, 1, A.GOLD[3]); s.vol(7, 8, 2.4, 2.4, A.GOLD);
    }),
    vines: () => S('vines', 22, 14, (s) => { for (let i = 0; i < 5; i++) { const x = 2 + i * 4, len = 5 + (i * 7) % 8; for (let y = 0; y < len; y++) s.put(x + (y % 3 === 0 ? 1 : 0), y, R(70, 150, 64)[1 + (y % 3)]); s.vol(x, len, 1.4, 1.2, LEAF); } }, { outline: false }),
    torchW: () => S('torchw', 8, 14, (s) => { s.cap(4, 13, 4, 6, 1, 1, A.WOOD); s.vol(4, 4, 2.5, 3, R(255, 150, 50), { glow: true }); s.vol(4, 4, 1.2, 1.8, R(255, 240, 160), { glow: true }); }),
    cracks: () => S('cracks', 18, 12, (s) => { s.line(2, 0, 7, 6, K); s.line(7, 6, 5, 11, K); s.line(7, 6, 14, 8, K); s.put(12, 3, C(255, 120, 40), undefined, true); }, { outline: false }),
  };
  function wallDecor(st, map, tx, ty, seed, Tile) {
    if (map.getTile(tx, ty) !== Tile.WALL || map.getTile(tx, ty + 1) !== Tile.FLOOR) return null;
    const h = hash(tx, ty, seed + 33) % 100, v = hash(tx, ty, seed + 3) % 4;
    if (st === 'castle') {
      if (h < 14) return { spr: wallSprites.window(v % 2), oy: 2 };
      if (h < 24) return { spr: wallSprites.painting(v % 2), oy: 4 };
      if (h < 32) return { spr: wallSprites.tapestry(), oy: 2 };
      if (h < 38) return { spr: wallSprites.torchW(), oy: 4, light: true };
      return null;
    }
    if (st === 'forest') return h < 20 ? { spr: wallSprites.vines(), oy: 0 } : null;
    if (st === 'lava') return h < 16 ? { spr: wallSprites.cracks(), oy: 0 } : null;
    if (st === 'dead') return h < 12 ? { spr: wallSprites.vines(), oy: 0 } : null;
    return null;
  }

  A.maps = { style, tiles, bigDecor, wallDecor, dec, hash, pillar };
})();
