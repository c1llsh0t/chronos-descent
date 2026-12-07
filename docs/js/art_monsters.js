/*
 * CHRONOS – Pixel-Art 2: alle Monster und die Bosse Ignar und Morwen (ab 2.4.0-web).
 * Gleicher Stil wie die Kämpfer: runde, beleuchtete Formen, Farbrampen, farbige Umrisse.
 * Liefert dieselbe Struktur wie das alte enemySprite: { s, ax, ay, fly?, alpha?, wisp?, scale?, lift? }.
 */
'use strict';
(function () {
  const CH = window.CH;
  const A = CH.ART;
  const { R, C, mix, make } = A;
  const BONE = A.BONE, STEEL = A.STEEL, GOLD = A.GOLD, LEATHER = A.LEATHER, WOOD = A.WOOD, BOOT = A.BOOT, WHITE = A.WHITE;
  const K = C(20, 14, 26);
  const fromCol = (c) => R(c.r, c.g, c.b);
  const glowEye = (s, x, y, col, w = 1, h = 1) => s.rect(x, y, w, h, col, undefined, true);

  // Augenpaar: Weiß, Pupille, Glanz
  function eyePair(s, x1, x2, y, big) {
    for (const x of [x1, x2]) {
      s.rect(x, y, 2, big ? 3 : 2, WHITE);
      s.rect(x + 1, y + 1, 1, big ? 2 : 1, K);
    }
  }

  function enemy(e, t) {
    const id = e.type.id, Cc = e.type.color, P = fromCol(Cc);
    switch (id) {
      // ============================================================ Welt 1
      case 'SLIME': case 'ELDER_SLIME': {
        const big = id === 'ELDER_SLIME', hop = e.hop || 0, sq = hop < 0.3 ? 0 : hop < 0.7 ? 1 : 2;
        const W = big ? 28 : 20, H = big ? 22 : 16;
        return { s: make(`m:slime:${big}:${sq}:${Cc.r}`, W, H, (s) => {
          const cx = W / 2, rx = W / 2 - 1 - (sq === 2 ? -1 : 0), ry = H / 2 - 1 - sq;
          s.vol(cx, H - ry - 1, rx, ry, P, { bias: 0.05 });
          s.vol(cx - rx * 0.15, H - ry * 1.05 - 1, rx * 0.55, ry * 0.5, R(Math.min(255, Cc.r + 50), Math.min(255, Cc.g + 40), Math.min(255, Cc.b + 40)), { bias: 0.1 });
          s.vol(cx - rx * 0.45, H - ry * 1.55 - 1, 1.5, 1.1, [WHITE, WHITE, WHITE, WHITE, WHITE], { glow: true });
          const ey = Math.round(H - ry - 2);
          eyePair(s, Math.round(cx - 1), Math.round(cx + 3), ey - 1, big);
          s.rect(Math.round(cx + 1), ey + (big ? 3 : 2), 3, 1, mix(P[0], K, 0.4));
          if (big) { for (const [x, y] of [[cx - 6, H - 5], [cx + 7, H - 7], [cx - 2, H - 3]]) s.vol(x, y, 1.2, 1.2, R(Math.min(255, Cc.r + 60), Math.min(255, Cc.g + 60), Math.min(255, Cc.b + 60)), { glow: true }); }
          if (big) { for (const [x, h] of [[cx - 3, 3], [cx, 4], [cx + 3, 3]]) s.poly([[x - 1.5, H - 2 * ry], [x + 1.5, H - 2 * ry], [x, H - 2 * ry - h]], GOLD); }
        }), ax: W / 2, ay: H - 1, lift: hop * e.radius * 0.45 };
      }
      case 'BOMBER': {
        const f = e.armed ? 0 : Math.floor(t * 14 + e.animOffset) % 2;
        const hot = e.armed && Math.sin(t * (18 + 40 * (e.fuseProgress || 0))) > 0 ? 1 : 0;
        return { s: make(`m:bomb:${f}:${hot}`, 20, 15, (s) => {
          for (let i = 0; i < 3; i++) { const x = 6 + i * 4, o = (i + f) % 2; s.line(x, 11, x - 2 + o, 14, R(60, 40, 30)[1]); s.line(x + 1, 11, x + 3 - o, 14, R(60, 40, 30)[1]); }
          s.vol(10, 9, 8, 5, hot ? R(255, 220, 120) : P);
          s.line(4, 8, 16, 8, mix(P[0], K, 0.3));
          s.vol(17, 9, 3, 3, R(70, 50, 44));
          s.put(18, 8, C(255, 230, 120), undefined, true);
          s.cap(8, 4, 6, 1, 0.6, 0.5, R(90, 80, 70)); s.put(6, 0, C(255, 220, 90), undefined, true); s.put(5, 0, C(255, 140, 50), undefined, true);
        }), ax: 10, ay: 14 };
      }
      case 'BAT': {
        const f = Math.floor(t * 14 + e.animOffset * 3) % 3;
        return { s: make(`m:bat:${f}:${Cc.r}`, 26, 14, (s) => {
          const Wn = R(Math.round(Cc.r * 0.6), Math.round(Cc.g * 0.5), Math.round(Cc.b * 0.7));
          const wy = [0, 4, 8][f];
          s.poly([[11, 6], [2, wy], [0, wy + 5], [3, wy + 4], [5, wy + 6], [8, wy + 5], [11, 9]], Wn);
          s.poly([[15, 6], [24, wy], [26, wy + 5], [23, wy + 4], [21, wy + 6], [18, wy + 5], [15, 9]], Wn);
          s.line(11, 6, 3, wy + 1, Wn[0]); s.line(15, 6, 23, wy + 1, Wn[0]);
          s.vol(13, 7, 3.6, 4, P);
          s.poly([[10, 4], [11, 0], [12, 4]], P); s.poly([[14, 4], [15, 0], [16, 4]], P);
          s.put(11, 6, C(255, 70, 70), undefined, true); s.put(15, 6, C(255, 70, 70), undefined, true);
          s.put(12, 9, WHITE); s.put(14, 9, WHITE);
        }), ax: 13, ay: 13, fly: true };
      }
      case 'SPIDER': {
        const f = Math.floor(t * 12 + e.animOffset) % 2;
        return { s: make(`m:spider:${f}:${Cc.r}`, 26, 16, (s) => {
          const L = R(Math.round(Cc.r * 0.45), Math.round(Cc.g * 0.4), Math.round(Cc.b * 0.5));
          for (let i = 0; i < 4; i++) {
            const lx = 8 + i * 3, o = (i + f) % 2;
            s.cap(lx, 8, lx - 4 - o, 3, 0.7, 0.6, L); s.cap(lx - 4 - o, 3, lx - 6, 14 - o, 0.6, 0.5, L);
            s.cap(lx + 2, 9, lx + 6 + o, 4, 0.7, 0.6, L); s.cap(lx + 6 + o, 4, lx + 8, 15 - o, 0.6, 0.5, L);
          }
          s.vol(8, 9, 6, 5, P);
          for (const [x, y] of [[6, 7], [8, 9], [6, 11]]) s.put(x, y, C(220, 60, 70));
          s.vol(16.5, 9.5, 4, 3.6, R(Math.round(Cc.r * 0.75), Math.round(Cc.g * 0.7), Math.round(Cc.b * 0.8)));
          for (const [x, y] of [[17, 8], [19, 8], [18, 9.5], [20, 9.5]]) s.put(x, y, C(255, 70, 70), undefined, true);
          s.put(20, 12, WHITE); s.put(18, 12, WHITE);
        }), ax: 13, ay: 15 };
      }
      case 'MUSHROOM': {
        const f = Math.floor(t * 5 + e.animOffset) % 2, puff = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:shroom:${f}:${puff}:${Cc.r}`, 22, 24, (s) => {
          const St = R(240, 228, 204);
          s.vol(8, 21 - f, 2, 2, R(200, 180, 150)); s.vol(14, 21 - (1 - f), 2, 2, R(200, 180, 150));
          s.vol(11, 16, 5.5, 5.5, St);
          eyePair(s, 9, 12, 14, false); s.rect(10, 18, 3, 1, R(120, 90, 80)[1]);
          s.put(8, 17, C(240, 150, 150)); s.put(15, 17, C(240, 150, 150));
          const cy = puff ? 7 : 8;
          s.vol(11, cy, 10.5, 6.5, P, { clip: (x, y) => y <= cy + 3 });
          s.rect(1, cy + 3, 21, 1, mix(P[0], K, 0.3));
          for (const [x, y, r] of [[6, cy - 3, 1.6], [12, cy - 4, 1.4], [16, cy - 1, 1.5], [9, cy + 1, 1.2], [3, cy + 1, 1], [19, cy + 2, 1]]) s.vol(x, y, r, r, R(250, 244, 230));
        }), ax: 11, ay: 23 };
      }
      case 'SKELETON_ARCHER': {
        const aim = e.telegraphing ? 1 : 0, f = Math.floor(t * 6 + e.animOffset) % 2;
        return { s: make(`m:skel:${aim}:${f}`, 20, 26, (s) => {
          s.cap(8, 18, 7, 25, 1, 0.9, BONE, { bias: -0.2 }); s.cap(11, 18, 12, 25, 1, 0.9, BONE);
          s.vol(9.5, 18, 3, 1.5, BONE);
          s.cap(9.5, 11, 9.5, 18, 0.8, 0.8, BONE);
          for (const y of [12, 14, 16]) s.cap(6.5, y, 12.5, y, 0.6, 0.6, BONE);
          s.cap(8, 12, 6, 17, 0.8, 0.7, BONE, { bias: -0.3 });
          s.vol(10, 6.5, 5.2, 5, BONE);
          s.vol(11, 10.5, 3, 1.6, BONE, { bias: -0.15 });
          s.rect(10, 5, 2, 3, K); s.rect(13, 5, 2, 3, K);
          s.put(11, 6, C(255, 90, 80), undefined, true); s.put(14, 6, C(255, 90, 80), undefined, true);
          s.rect(11, 10, 4, 1, K); s.put(12, 10, BONE[3]); s.put(14, 10, BONE[3]);
          // Bogen
          s.cap(17, 3 + aim, 18.5, 12, 0.8, 0.8, WOOD); s.cap(18.5, 12, 17, 21 - aim, 0.8, 0.8, WOOD);
          s.line(16, 4 + aim, 16, 20 - aim, C(230, 226, 214));
          s.cap(12, 12, 16, 12, 0.8, 0.8, BONE);
        }), ax: 10, ay: 25 };
      }
      case 'BERSERKER': {
        const wind = e.telegraphing ? 1 : 0, f = Math.floor(t * 8 + e.animOffset) % 2;
        return { s: make(`m:orc:${wind}:${f}:${Cc.r}`, 26, 28, (s) => {
          const Sk = R(110, 168, 80);
          s.cap(9, 20, 8 - f, 26, 2, 1.8, R(90, 70, 50), { bias: -0.2 }); s.cap(15, 20, 16 + f, 26, 2, 1.8, R(90, 70, 50));
          s.vol(8 - f, 26.5, 2, 1.3, BOOT); s.vol(16 + f, 26.5, 2, 1.3, BOOT);
          s.cap(7, 13, 4, 19, 2.3, 2, Sk, { bias: -0.3 });
          s.vol(12, 16, 7, 6, Sk);
          s.poly([[6, 17], [18, 17], [19, 22], [5, 22]], R(120, 80, 50));
          s.rect(5, 18, 14, 1, R(80, 50, 34)[2]); s.put(12, 18, GOLD[4]);
          s.vol(12, 15, 7.5, 2, R(170, 140, 110), { bias: 0.1 }); // Fell
          s.vol(13, 8, 5.6, 5.2, Sk);
          s.rect(12, 6, 2, 1, K); s.rect(16, 6, 2, 1, K);
          s.put(13, 7, C(255, 220, 60), undefined, true); s.put(17, 7, C(255, 220, 60), undefined, true);
          s.rect(13, 11, 5, 1, mix(Sk[0], K, 0.3));
          s.poly([[13, 11], [14, 9], [14.5, 11]], R(240, 236, 220)); s.poly([[17, 11], [18, 9], [18.5, 11]], R(240, 236, 220));
          s.rect(9, 3, 8, 2, P[1]);
          // Axt (über dem Kopf beim Ausholen)
          if (wind) { s.cap(19, 18, 21, 4, 1, 1, WOOD); s.poly([[18, 1], [25, 2], [25, 8], [18, 7]], STEEL); }
          else { s.cap(18, 17, 23, 22, 1, 1, WOOD); s.poly([[21, 15], [26, 17], [25, 24], [20, 22]], STEEL); }
          s.cap(17, 13, 19, 18, 2.3, 2, Sk);
        }), ax: 12, ay: 27 };
      }
      case 'SHIELD_KNIGHT': {
        const f = Math.floor(t * 7 + e.animOffset) % 2, bash = e.knightPhase === 'BASH' || e.knightPhase === 'WIND' ? 1 : 0;
        return { s: make(`m:knight:${f}:${bash}`, 26, 28, (s) => {
          const Ar = R(176, 182, 198), Cl = R(60, 72, 130);
          s.cap(9, 20, 8 - f, 26, 1.8, 1.6, Ar, { bias: -0.2 }); s.cap(13, 20, 14 + f, 26, 1.8, 1.6, Ar);
          s.vol(8 - f, 26.5, 2, 1.2, BOOT); s.vol(14 + f, 26.5, 2, 1.2, BOOT);
          s.poly([[4, 13], [9, 12], [7, 24], [3, 24]], R(170, 40, 52), { bias: -0.2 });
          s.vol(11, 16.5, 5.6, 5.4, Ar);
          s.poly([[8, 14], [14, 14], [15, 22], [7, 22]], Cl); s.put(11, 17, GOLD[4]);
          s.vol(11, 7.5, 5.4, 5.6, Ar);
          s.rect(11, 7, 6, 1, K); s.rect(14, 6, 1, 4, K);
          s.put(12, 7, C(255, 220, 150), undefined, true);
          s.cap(10, 2, 6, 0.5, 1.4, 0.8, R(200, 50, 60));
          // großer Schild vorne
          const sx = bash ? 18 : 16;
          s.poly([[sx, 8], [sx + 7, 8], [sx + 7, 19], [sx + 3.5, 24], [sx, 19]], R(150, 110, 62));
          s.rect(sx, 8, 7, 1, GOLD[3]); s.line(sx + 6, 9, sx + 6, 19, GOLD[1]);
          s.vol(sx + 3.5, 14, 2, 2.2, Cl); s.put(sx + 3, 13, GOLD[4]);
        }), ax: 11, ay: 27 };
      }
      case 'GOLEM': {
        const f = Math.floor(t * 4 + e.animOffset) % 2, broken = e.hp <= e.maxHp * 0.5 ? 1 : 0, stomp = (e.windup || 0) > 0 ? 1 : 0;
        return { s: make(`m:golem:${f}:${broken}:${stomp}`, 32, 32, (s) => {
          const S = R(150, 140, 128), M = R(96, 150, 72);
          s.vol(10, 28 - f, 3.5, 3.5, S, { bias: -0.2 }); s.vol(21, 28 - (1 - f), 3.5, 3.5, S);
          s.vol(16, 18, 11, 9, S);
          s.vol(16, 9, 6.5, 5.5, S, { bias: 0.1 });
          const ay = stomp ? 6 : 0;
          s.vol(3.5, 16 - ay, 3.5, 6, S, { bias: -0.2 }); s.vol(28.5, 16 - ay, 3.5, 6, S);
          s.vol(3.5, 22 - ay * 1.5, 3, 3, S); s.vol(28.5, 22 - ay * 1.5, 3, 3, S);
          const ec = stomp ? C(255, 90, 60) : C(255, 190, 80);
          s.rect(12, 8, 3, 2, ec, undefined, true); s.rect(18, 8, 3, 2, ec, undefined, true);
          for (const [x, y, r] of [[9, 14, 2], [22, 20, 1.6], [14, 24, 1.4], [19, 4, 1.4], [5, 11, 1.2]]) s.vol(x, y, r, r * 0.8, M);
          if (broken) { s.line(11, 13, 15, 20, K); s.line(15, 20, 12, 25, K); s.line(22, 10, 19, 16, K); s.put(16, 18, C(255, 140, 60), undefined, true); }
        }), ax: 16, ay: 31 };
      }
      case 'NECROMANCER': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:witch:${cast}:${Cc.r}`, 24, 32, (s) => {
          s.poly([[6, 15], [16, 15], [20, 31], [3, 31]], P);
          s.poly([[10, 16], [12, 16], [13, 31], [9, 31]], R(Math.min(255, Cc.r + 40), Math.min(255, Cc.g + 30), Math.min(255, Cc.b + 40)));
          s.cap(5, 17, 3, 23, 1.4, 1.2, P, { bias: -0.3 });
          s.vol(11.5, 12, 5, 4.6, R(170, 210, 150));
          s.cap(6, 10, 5, 19, 2, 1.2, R(60, 40, 70)); // Haar
          s.rect(12, 11, 2, 1, K); s.rect(15, 11, 2, 1, K);
          s.put(12, 11, C(255, 230, 90), undefined, true); s.put(15, 11, C(255, 230, 90), undefined, true);
          s.cap(14, 13, 18, 15, 0.9, 0.5, R(150, 190, 130)); // Nase
          s.rect(13, 15, 3, 1, R(80, 50, 60)[2]);
          s.poly([[2, 9], [21, 8], [19, 6], [4, 7]], P, { bias: -0.1 });
          s.poly([[6, 7], [16, 6.5], [13, 0], [8, 1]], P);
          s.rect(6, 6, 11, 1, R(220, 180, 60)[2]);
          s.cap(20, 6, 20, 31, 0.8, 0.8, WOOD);
          s.vol(20, 4.5, 2.4, 2.4, R(200, 110, 255), { glow: true });
          if (cast) s.vol(20, 4.5, 1.2, 1.2, [WHITE, WHITE, WHITE, WHITE, WHITE], { glow: true });
          s.cap(17, 17, 19.5, 20, 1.3, 1.1, P);
        }), ax: 11, ay: 31 };
      }
      case 'FROST_MAGE': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:fmage:${cast}`, 24, 31, (s) => {
          const Rb = R(70, 110, 190), Rl = R(206, 230, 255);
          s.poly([[6, 14], [16, 14], [20, 30], [3, 30]], Rb);
          s.poly([[10, 15], [12, 15], [13, 30], [9, 30]], Rl);
          s.rect(4, 29, 15, 1, Rl[3]);
          s.vol(11, 10, 6.2, 6, Rb);
          s.vol(12.5, 11, 3.8, 3.8, R(214, 226, 240));
          s.poly([[10, 13], [16, 13], [15, 18], [11, 18]], R(240, 246, 255)); // Bart
          s.rect(11, 10, 2, 1, C(80, 170, 255), undefined, true); s.rect(14, 10, 2, 1, C(80, 170, 255), undefined, true);
          s.poly([[5, 6], [17, 6], [12, -0.5]], Rb, { bias: 0.1 });
          s.cap(20, 6, 20, 30, 0.8, 0.8, R(200, 220, 240));
          s.poly([[20, -0.5], [22.5, 3.5], [20, 7.5], [17.5, 3.5]], cast ? R(240, 252, 255) : R(130, 210, 255), { glow: true });
          s.cap(16, 16, 19, 19, 1.4, 1.2, Rb);
        }), ax: 11, ay: 30 };
      }
      case 'WRAITH': {
        const f = Math.floor(t * 6 + e.animOffset) % 2;
        return { s: make(`m:ghost:${f}:${Cc.r}`, 22, 26, (s) => {
          s.vol(11, 10, 8.5, 8.5, P, { bias: 0.15 });
          s.poly([[2.5, 10], [19.5, 10], [20, 20], [2, 20]], P, { bias: 0.1 });
          for (let x = 2; x < 20; x++) { const wv = ((x + f * 2) % 5) < 2 ? 3 : 0; for (let y = 20; y < 22 + wv; y++) s.put(x, y, P[x < 11 ? 2 : 1]); }
          s.cap(3, 12, 0, 16 + f, 1.6, 1, P); s.cap(19, 12, 22, 15 - f, 1.6, 1, P);
          s.vol(8, 9, 2, 2.6, [K, K, K, K, K]); s.vol(14, 9, 2, 2.6, [K, K, K, K, K]);
          s.put(8, 8, C(200, 255, 250), undefined, true); s.put(14, 8, C(200, 255, 250), undefined, true);
          s.vol(11, 14.5, 2, 1.4, [K, K, K, K, K]);
        }), ax: 11, ay: 25, alpha: true };
      }
      // ============================================================ Lava-Welt
      case 'LAVA_SLIME': {
        const hop = e.hop || 0, sq = Math.round(hop * 2);
        return { s: make(`m:lslime:${sq}:${Math.floor(t * 3) % 2}`, 24, 19, (s) => {
          const L = R(255, 120, 40), D = R(150, 40, 24);
          s.vol(12, 11 + sq, 11, 7.5 - sq, D);
          s.vol(12, 10 + sq, 9.5, 6 - sq, L, { bias: 0.1 });
          const ph = Math.floor(t * 3) % 2;
          for (const [x, y] of [[6, 9], [15, 12], [10, 14], [17, 8 + ph]]) s.vol(x, y + sq, 1, 1, R(255, 220, 110), { glow: true });
          s.rect(4, 16, 3, 2, D[1]); s.rect(17, 16, 2, 2, D[1]);
          s.rect(8, 8 + sq, 2, 3, K); s.rect(14, 8 + sq, 2, 3, K);
          s.put(9, 9 + sq, C(255, 230, 120), undefined, true); s.put(15, 9 + sq, C(255, 230, 120), undefined, true);
          s.line(6, 6 + sq, 10, 8 + sq, K); s.line(18, 6 + sq, 14, 8 + sq, K);
        }), ax: 12, ay: 18 };
      }
      case 'SALAMANDER': {
        const f = Math.floor(t * 12 + e.animOffset) % 2, open = (e.windup || 0) > 0 ? 1 : 0;
        return { s: make(`m:sala:${f}:${open}`, 32, 16, (s) => {
          const B = R(230, 84, 40), D = R(150, 44, 24), Y = R(255, 204, 80);
          s.cap(0, 10, 8, 9, 0.6, 2.2, B, { bias: -0.2 });
          s.cap(9, 12, 7 + f * 2, 15, 1.2, 1, D); s.cap(18, 12, 20 - f * 2, 15, 1.2, 1, D);
          s.vol(14, 9, 8, 3.8, B);
          for (let x = 8; x < 20; x += 3) s.vol(x, 6, 1.2, 1, Y);
          s.vol(14, 11, 6, 1.6, Y, { bias: -0.1 });
          s.cap(11, 12, 9 - f * 2, 15, 1.2, 1, B); s.cap(20, 12, 22 + f * 2, 15, 1.2, 1, B);
          s.vol(25, 8, 5.5, 3.5, B);
          s.rect(26, 5, 2, 2, WHITE); s.put(27, 6, K);
          if (open) { s.rect(27, 9, 5, 2, K); s.put(31, 8, C(255, 230, 120), undefined, true); s.put(30, 10, C(255, 140, 50), undefined, true); }
          else s.rect(26, 10, 4, 1, D[0]);
        }), ax: 15, ay: 15 };
      }
      case 'FIRE_SKULL': {
        const f = Math.floor(t * 10 + e.animOffset) % 3;
        return { s: make(`m:fskull:${f}`, 20, 26, (s) => {
          const Fl = R(255, 140, 40), Y = R(255, 230, 120);
          for (let i = 0; i < 7; i++) { const h = 5 + ((i + f) % 3) * 3; s.poly([[3 + i * 2, 10], [5 + i * 2, 10], [4 + i * 2, 10 - h]], i % 2 ? Fl : Y, { glow: true }); }
          s.vol(10, 14, 7.5, 7, BONE, { bias: 0.1 });
          s.vol(10, 20.5, 4.5, 2.5, BONE, { bias: -0.1 });
          s.vol(7, 13, 2.2, 2.4, [K, K, K, K, K]); s.vol(13, 13, 2.2, 2.4, [K, K, K, K, K]);
          s.put(7, 13, C(255, 150, 50), undefined, true); s.put(13, 13, C(255, 150, 50), undefined, true);
          s.rect(9, 16, 2, 2, K);
          for (const x of [7, 9, 11, 13]) s.rect(x, 20, 1, 2, K);
        }), ax: 10, ay: 25, fly: true };
      }
      case 'IMP': {
        const f = Math.floor(t * 10 + e.animOffset) % 2;
        return { s: make(`m:imp:${f}`, 24, 26, (s) => {
          const Rr = R(206, 52, 60), D = R(120, 26, 40);
          s.poly([[9, 10], [1, 4 + f * 3], [0, 13], [3, 11], [5, 15], [9, 14]], D);
          s.poly([[15, 10], [23, 4 + f * 3], [24, 13], [21, 11], [19, 15], [15, 14]], D);
          s.cap(14, 20, 20, 23, 0.8, 0.6, D); s.poly([[20, 22], [23, 21], [21, 25]], D);
          s.cap(10, 19, 9, 25, 1.3, 1.1, Rr, { bias: -0.2 }); s.cap(14, 19, 15, 25, 1.3, 1.1, Rr);
          s.vol(12, 17, 4.5, 4.5, Rr);
          s.vol(12, 10, 5, 4.8, Rr, { bias: 0.1 });
          s.cap(8.5, 7, 6, 2, 1.1, 0.5, R(240, 220, 190)); s.cap(15.5, 7, 18, 2, 1.1, 0.5, R(240, 220, 190));
          s.rect(10, 9, 2, 2, C(255, 220, 90), undefined, true); s.rect(14, 9, 2, 2, C(255, 220, 90), undefined, true);
          s.rect(11, 13, 4, 1, K); s.put(12, 14, WHITE); s.put(14, 14, WHITE);
          s.vol(5, 17, 2.6, 2.6, R(255, 140, 50), { glow: true }); s.put(5, 16, C(255, 240, 160), undefined, true);
          s.cap(9, 15, 5.5, 17, 1.2, 1, Rr);
        }), ax: 12, ay: 25, fly: true };
      }
      case 'MAGMA_GOLEM': {
        const f = Math.floor(t * 4 + e.animOffset) % 2, stomp = (e.windup || 0) > 0 ? 1 : 0, ph = Math.floor(t * 3) % 2;
        return { s: make(`m:mgolem:${f}:${stomp}:${ph}`, 32, 32, (s) => {
          const S = R(76, 48, 44), L = C(255, 130, 40), Y = C(255, 220, 100);
          s.vol(10, 28 - f, 3.5, 3.5, S, { bias: -0.2 }); s.vol(21, 28 - (1 - f), 3.5, 3.5, S);
          s.vol(16, 18, 11, 9, S);
          s.vol(16, 9, 6.5, 5.5, S, { bias: 0.1 });
          const ay = stomp ? 6 : 0;
          s.vol(3.5, 16 - ay, 3.5, 6, S, { bias: -0.2 }); s.vol(28.5, 16 - ay, 3.5, 6, S);
          s.vol(3.5, 22 - ay * 1.5, 3, 3, S); s.vol(28.5, 22 - ay * 1.5, 3, 3, S);
          for (const [a, b, c2, d] of [[9, 13, 13, 20], [13, 20, 11, 25], [21, 11, 18, 17], [14, 4, 16, 8], [21, 17, 24, 21]]) s.line(a, b, c2, d, ph ? Y : L, undefined, true);
          s.vol(16, 18, 2, 2, [Y, Y, Y, Y, Y], { glow: true });
          s.rect(12, 8, 3, 2, Y, undefined, true); s.rect(18, 8, 3, 2, Y, undefined, true);
        }), ax: 16, ay: 31 };
      }
      case 'ASH_PRIEST': {
        const cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:ash:${cast}`, 24, 31, (s) => {
          const Rb = R(74, 66, 70), O = R(255, 140, 50);
          s.poly([[6, 13], [16, 13], [20, 30], [3, 30]], Rb);
          s.poly([[10, 14], [12, 14], [13, 30], [9, 30]], O, { bias: -0.1 });
          s.rect(4, 29, 15, 1, R(150, 140, 140)[2]);
          s.vol(11, 9, 6, 6, Rb);
          s.vol(12.5, 10, 3.8, 3.8, [K, K, K, K, K]);
          s.rect(11, 9, 2, 1, O[4], undefined, true); s.rect(14, 9, 2, 1, O[4], undefined, true);
          s.cap(20, 5, 20, 30, 0.8, 0.8, R(100, 76, 60));
          s.vol(20, 3.5, 2.6, 2.6, cast ? R(255, 230, 140) : O, { glow: true });
          for (const [x, y] of [[3, 4], [5, 1], [15, 0], [8, 2]]) s.put(x, y, R(140, 130, 130)[2]);
          s.cap(16, 15, 19, 18, 1.4, 1.2, Rb);
        }), ax: 11, ay: 30 };
      }
      case 'BOSS_IGNAR': {
        const f = Math.floor(t * 5) % 2, open = (e.windup || 0) > 0 || e.telegraphing ? 1 : 0;
        return { s: make(`m:ignar:${f}:${open}:${e.bossPhase}`, 44, 40, (s) => {
          const B = e.bossPhase === 2 ? R(206, 56, 34) : R(176, 64, 38), D = R(110, 34, 24), Y = R(255, 214, 100), Bel = R(244, 180, 100);
          s.poly([[16, 14], [3, 3 + f * 3], [0, 17], [5, 14], [7, 21], [16, 22]], D);
          s.poly([[28, 14], [41, 3 + f * 3], [44, 17], [39, 14], [37, 21], [28, 22]], D);
          s.line(16, 15, 4, 5 + f * 3, D[0]); s.line(28, 15, 40, 5 + f * 3, D[0]);
          s.cap(6, 34, 13, 30, 1, 2.5, B, { bias: -0.2 }); // Schwanz
          s.vol(15, 35, 3.5, 3, B, { bias: -0.2 }); s.vol(29, 35, 3.5, 3, B);
          s.vol(22, 25, 11, 10, B);
          s.vol(22, 27, 6.5, 7, Bel);
          for (let y = 23; y < 34; y += 3) s.line(17, y, 27, y, Bel[1]);
          s.vol(22, 11, 8, 7, B, { bias: 0.1 });
          s.cap(16, 7, 12, 0, 1.6, 0.7, BONE); s.cap(28, 7, 32, 0, 1.6, 0.7, BONE);
          s.rect(17, 10, 3, 2, Y[4], undefined, true); s.rect(25, 10, 3, 2, Y[4], undefined, true);
          if (open) { s.vol(22, 16, 4.5, 2.4, [K, K, K, K, K]); s.rect(19, 16, 7, 1, C(255, 160, 60), undefined, true); }
          else s.rect(18, 16, 8, 1, D[0]);
          s.cap(13, 22, 9, 28, 2.4, 2, B, { bias: -0.2 }); s.cap(31, 22, 35, 28, 2.4, 2, B);
        }), ax: 22, ay: 39, scale: 1.45 };
      }
      // ============================================================ Welt der Toten
      case 'ZOMBIE': {
        const f = Math.floor(t * 4 + e.animOffset) % 2;
        return { s: make(`m:zombie:${f}`, 24, 28, (s) => {
          const Sk = R(124, 156, 104), Cl = R(84, 74, 96), D = R(64, 52, 50);
          s.cap(9, 20, 8 - f, 27, 1.8, 1.6, D, { bias: -0.2 }); s.cap(13, 20, 14 + f, 27, 1.8, 1.6, D);
          s.cap(9, 13, 18, 15 - f, 1.5, 1.3, Sk, { bias: -0.3 });
          s.vol(11, 17, 5.4, 5.6, Cl);
          s.rect(8, 18, 3, 2, R(130, 44, 44)[2]); s.rect(12, 21, 2, 1, Sk[2]);
          s.vol(12, 8, 5.4, 5.4, Sk);
          s.rect(12, 7, 2, 2, K); s.rect(15, 7, 2, 2, C(255, 236, 120), undefined, true);
          s.rect(13, 11, 4, 1, R(80, 30, 30)[2]); s.put(14, 12, WHITE);
          s.put(8, 4, D[2]); s.put(9, 3, D[2]); s.put(11, 3, D[2]);
          s.cap(13, 14, 22, 15 + f, 1.6, 1.3, Sk);
          s.vol(22, 15 + f, 1.4, 1.4, Sk);
        }), ax: 11, ay: 27 };
      }
      case 'GHOUL': {
        const f = Math.floor(t * 10 + e.animOffset) % 2, cr = (e.windup || 0) > 0 ? 2 : 0;
        return { s: make(`m:ghoul:${f}:${cr}`, 26, 22, (s) => {
          const Sk = R(164, 154, 134), D = R(104, 94, 84);
          s.cap(6, 15, 4 - f, 21, 1.4, 1.2, D, { bias: -0.2 }); s.cap(15, 15, 17 + f, 21, 1.4, 1.2, D);
          s.vol(11, 13 + cr / 2, 8, 5, Sk);
          for (let x = 6; x < 17; x += 2) s.put(x, 9 + cr / 2, D[1]);
          s.vol(20, 11 + cr, 4.4, 4, Sk, { bias: 0.1 });
          s.put(21, 9 + cr, C(255, 60, 60), undefined, true); s.put(22, 10 + cr, C(255, 60, 60), undefined, true);
          s.rect(19, 13 + cr, 6, 1, K); s.put(21, 14 + cr, WHITE); s.put(23, 14 + cr, WHITE);
          s.cap(16, 16, 23, 20, 1.3, 1, Sk); s.put(24, 20, WHITE); s.put(24, 21, WHITE);
        }), ax: 12, ay: 21 };
      }
      case 'WISP': {
        const f = Math.floor(t * 8 + e.animOffset) % 3;
        return { s: make(`m:wisp:${f}`, 18, 22, (s) => {
          const G = R(140, 255, 220), L = R(230, 255, 248);
          for (let i = 0; i < 3; i++) s.cap(6 + i * 3, 13, 6 + i * 3 + ((i + f) % 3) - 1, 18 + ((i + f) % 3) * 1.5, 1.4, 0.4, G, { glow: true });
          s.vol(9, 9, 6.5, 6.5, G, { glow: true });
          s.vol(9, 9, 3.6, 3.6, L, { glow: true });
          s.rect(7, 8, 1, 2, K); s.rect(11, 8, 1, 2, K);
        }, { outline: false }), ax: 9, ay: 21, fly: true, wisp: true };
      }
      case 'BONE_MAGE': {
        const aim = e.telegraphing ? 1 : 0;
        return { s: make(`m:bmage:${aim}`, 24, 31, (s) => {
          const Rb = R(62, 52, 74), G = C(140, 255, 170);
          s.poly([[6, 14], [16, 14], [20, 30], [3, 30]], Rb);
          for (let y = 16; y < 27; y += 3) s.cap(9, y, 14, y, 0.6, 0.6, BONE);
          s.vol(11, 9, 6.3, 6.2, Rb);
          s.vol(12.5, 10, 3.8, 3.6, BONE);
          s.rect(11, 9, 2, 2, K); s.rect(14, 9, 2, 2, K);
          s.put(11, 9, G, undefined, true); s.put(14, 9, G, undefined, true);
          s.rect(12, 12, 3, 1, K);
          s.cap(20, 4, 20, 30, 0.8, 0.8, BONE);
          s.vol(20, 3, 2.8, 2.6, BONE); s.put(19, 3, aim ? WHITE : G, undefined, true); s.put(21, 3, aim ? WHITE : G, undefined, true);
          s.cap(16, 15, 19, 18, 1.4, 1.2, Rb);
        }), ax: 11, ay: 30 };
      }
      case 'BANSHEE': {
        const f = Math.floor(t * 6 + e.animOffset) % 2, scream = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:banshee:${f}:${scream}`, 24, 30, (s) => {
          const Wh = R(204, 226, 255), Hr = R(240, 242, 252);
          s.poly([[5, 11], [19, 11], [22, 26], [2, 26]], Wh, { bias: 0.1 });
          for (let x = 2; x < 22; x++) { const wv = ((x + f * 2) % 4) < 2 ? 2 : 0; for (let y = 26; y < 27 + wv; y++) s.put(x, y, Wh[x < 12 ? 2 : 1]); }
          s.cap(5, 13, 1, 18 - f, 1.4, 0.8, Wh); s.cap(19, 13, 23, 18 - f, 1.4, 0.8, Wh);
          s.vol(12, 8, 5.4, 5.6, Wh, { bias: 0.15 });
          s.cap(6, 4, 4, 18, 1.8, 1, Hr); s.cap(18, 4, 20, 18, 1.8, 1, Hr); s.vol(12, 4, 6, 2.6, Hr);
          s.rect(9, 7, 2, 3, K); s.rect(13, 7, 2, 3, K);
          if (scream) s.vol(12, 12.5, 2, 2.2, [K, K, K, K, K]); else s.rect(11, 12, 3, 1, Wh[0]);
        }), ax: 12, ay: 29, alpha: true };
      }
      case 'GRAVE_KNIGHT': {
        const f = Math.floor(t * 6 + e.animOffset) % 2, sw = (e.windup || 0) > 0 ? 1 : 0;
        return { s: make(`m:gknight:${f}:${sw}`, 30, 30, (s) => {
          const Ar = R(92, 102, 124), Cl = R(64, 42, 76), G = C(140, 255, 170);
          s.poly([[5, 12], [19, 12], [21, 26], [3, 26]], Cl, { bias: -0.15 });
          s.cap(9, 21, 8 - f, 28, 1.8, 1.6, Ar, { bias: -0.2 }); s.cap(14, 21, 15 + f, 28, 1.8, 1.6, Ar);
          s.vol(12, 17, 6, 5.6, Ar);
          s.rect(8, 15, 8, 1, Ar[4]);
          s.vol(12, 8, 5.4, 5.6, Ar);
          s.rect(11, 7, 6, 1, K); s.put(12, 7, G, undefined, true); s.put(15, 7, G, undefined, true);
          s.cap(9, 2, 9, 4, 0.7, 0.7, Ar); s.cap(15, 2, 15, 4, 0.7, 0.7, Ar);
          if (sw) { s.cap(17, 15, 18, 1, 1.1, 0.8, STEEL); s.rect(15, 15, 6, 1, Ar[1]); }
          else { s.cap(18, 21, 28, 5, 1.1, 0.7, STEEL); s.rect(16, 20, 5, 1, Ar[1]); }
          s.cap(16, 13, 18, 19, 1.8, 1.5, Ar);
        }), ax: 12, ay: 29 };
      }
      case 'BOSS_MORWEN': {
        const f = Math.floor(t * 4) % 2, dr = e.draining ? 1 : 0;
        return { s: make(`m:morwen:${f}:${dr}:${e.bossPhase}`, 40, 44, (s) => {
          const Rb = R(44, 38, 66), Rl = R(96, 74, 128), G = C(140, 255, 200);
          s.poly([[12, 15], [28, 15], [36, 42], [4, 42]], Rb);
          for (let x = 4; x < 36; x++) if ((x + f) % 3 === 0) s.put(x, 43, Rb[1]);
          s.poly([[18, 16], [22, 16], [23, 42], [17, 42]], Rl);
          s.rect(5, 41, 30, 1, R(140, 255, 200)[2], undefined, true);
          s.cap(12, 17, 6, 29, 2.2, 1.6, Rb, { bias: -0.2 }); s.cap(28, 17, 34, 29, 2.2, 1.6, Rb);
          s.vol(20, 10, 6.5, 6.5, BONE, { bias: 0.1 });
          s.rect(16, 9, 3, 2, K); s.rect(21, 9, 3, 2, K);
          s.put(17, 9, G, undefined, true); s.put(22, 9, G, undefined, true);
          s.rect(18, 14, 4, 1, K);
          for (const x of [13, 16, 19, 22, 25]) s.poly([[x, 4], [x + 2, 4], [x + 1, 0 + (x % 2)]], GOLD);
          s.rect(13, 3, 14, 2, GOLD[2]); s.put(20, 3, G, undefined, true);
          s.vol(5, 30, 3, 3, dr ? R(240, 255, 250) : R(140, 255, 200), { glow: true });
          s.vol(35, 30, 3, 3, dr ? R(240, 255, 250) : R(140, 255, 200), { glow: true });
        }), ax: 20, ay: 43, scale: 1.4, alphaBoss: e.bossPhase === 2 };
      }
      // ============================================================ Grasland
      case 'BOAR': {
        const f = Math.floor(t * (e.telegraphing ? 20 : 10) + e.animOffset) % 2, wind = e.telegraphing ? 1 : 0;
        return { s: make(`m:boar:${f}:${wind}`, 30, 20, (s) => {
          const Br = R(132, 92, 68), D = R(90, 60, 44);
          s.cap(8, 13, 6 - f, 19, 1.5, 1.3, D, { bias: -0.2 }); s.cap(20, 13, 22 + f, 19, 1.5, 1.3, D, { bias: -0.2 });
          s.vol(15, 11, 11, 7, Br);
          for (let x = 8; x < 22; x += 2) s.put(x, 4 + (x % 4 === 0 ? 0 : 1), D[0]);
          s.cap(11, 14, 10 + f, 19, 1.6, 1.4, Br); s.cap(19, 14, 20 - f, 19, 1.6, 1.4, Br);
          s.vol(24, 11 + wind, 5.5, 5, Br, { bias: 0.1 });
          s.vol(28, 13 + wind, 2.4, 2, R(210, 150, 140));
          s.put(28, 13 + wind, K); s.put(29, 13 + wind, K);
          s.poly([[25, 15 + wind], [27, 15 + wind], [26, 11 + wind]], R(246, 240, 220));
          s.rect(24, 9 + wind, 2, 2, K); s.put(25, 9 + wind, C(255, 90, 60), undefined, true);
          s.poly([[21, 7], [23, 3], [24, 7]], D);
          s.cap(4, 9, 1, 7, 0.6, 0.4, D);
        }), ax: 15, ay: 19 };
      }
      case 'BEE': {
        const f = Math.floor(t * 24 + e.animOffset * 5) % 2;
        return { s: make(`m:bee:${f}`, 18, 16, (s) => {
          const Y = R(255, 204, 60);
          s.vol(6, 5 - f, 4, 3, R(220, 240, 255), { glow: true, bias: 0.2 }); s.vol(11, 4 - f, 3.5, 2.6, R(220, 240, 255), { glow: true, bias: 0.2 });
          s.vol(7, 10, 5.5, 4, Y);
          for (const x of [5, 8]) s.rect(x, 7, 1, 7, K);
          s.vol(13, 9, 3.5, 3.5, R(60, 50, 40));
          s.rect(13, 8, 2, 2, WHITE); s.put(14, 9, K);
          s.poly([[1, 10], [2, 9], [-1, 11]], R(60, 50, 40));
        }), ax: 9, ay: 15, fly: true };
      }
      case 'GOBLIN': {
        const aim = e.telegraphing ? 1 : 0, f = Math.floor(t * 9 + e.animOffset) % 2;
        return { s: make(`m:goblin:${aim}:${f}`, 22, 24, (s) => {
          const Sk = R(124, 176, 76);
          s.cap(8, 17, 7 - f, 23, 1.3, 1.1, R(90, 70, 50), { bias: -0.2 }); s.cap(12, 17, 13 + f, 23, 1.3, 1.1, R(90, 70, 50));
          s.vol(10, 15, 4.4, 4, R(130, 90, 56));
          s.vol(11, 8, 5.4, 5, Sk);
          s.poly([[5, 7], [0, 4], [6, 9]], Sk); s.poly([[16, 7], [21, 4], [15, 9]], Sk);
          s.rect(10, 7, 2, 2, C(255, 230, 80), undefined, true); s.rect(13, 7, 2, 2, C(255, 230, 80), undefined, true);
          s.put(11, 8, K); s.put(14, 8, K);
          s.rect(11, 11, 4, 1, K); s.put(12, 12, WHITE);
          if (aim) s.cap(4, 2, 20, 4, 0.6, 0.6, WOOD); else s.cap(14, 20, 20, 6, 0.6, 0.6, WOOD);
          s.poly(aim ? [[20, 2.5], [22, 4], [20, 5.5]] : [[19, 4], [21, 5], [20, 7]], A.STEEL);
          s.cap(13, 14, 16, 17, 1.2, 1, Sk);
        }), ax: 10, ay: 23 };
      }
      case 'PIXIE': {
        const f = Math.floor(t * 20 + e.animOffset) % 2;
        return { s: make(`m:pixie:${f}`, 18, 20, (s) => {
          s.vol(4, 8 - f, 4, 5, R(200, 240, 255), { glow: true, bias: 0.2 }); s.vol(14, 8 - f, 4, 5, R(200, 240, 255), { glow: true, bias: 0.2 });
          s.poly([[6, 11], [12, 11], [13, 17], [5, 17]], R(255, 170, 220));
          s.vol(9, 7, 3.6, 3.6, R(255, 224, 200), { bias: 0.1 });
          s.vol(9, 4.5, 4, 2.4, R(255, 210, 90));
          s.put(9, 7, K); s.put(11, 7, K);
          s.put(10, 0, C(255, 255, 200), undefined, true);
          s.cap(13, 12, 16, 9, 0.5, 0.5, WOOD); s.put(17, 8, C(180, 255, 180), undefined, true);
        }), ax: 9, ay: 19, fly: true };
      }
      case 'TREANT': {
        const f = Math.floor(t * 3 + e.animOffset) % 2, cast = (e.casting || 0) > 0 ? 1 : 0;
        return { s: make(`m:treant:${f}:${cast}`, 32, 38, (s) => {
          const Tr = R(116, 88, 58), L = R(80, 150, 66);
          s.cap(11, 30, 7 - f, 37, 2.4, 2, Tr, { bias: -0.2 }); s.cap(20, 30, 24 + f, 37, 2.4, 2, Tr);
          s.vol(16, 25, 8, 9, Tr);
          for (let y = 18; y < 33; y += 3) s.line(12, y, 14, y + 2, Tr[0]);
          s.cap(9, 20, 2, 12 - cast * 5, 2, 1.2, Tr, { bias: -0.2 }); s.cap(23, 20, 30, 12 - cast * 5, 2, 1.2, Tr);
          s.vol(16, 10, 12, 9, L);
          s.vol(9, 12, 6, 5, L, { bias: -0.1 }); s.vol(23, 12, 6, 5, L, { bias: -0.1 }); s.vol(16, 5, 6, 4.5, L, { bias: 0.15 });
          s.rect(12, 21, 3, 2, C(255, 230, 100), undefined, true); s.rect(18, 21, 3, 2, C(255, 230, 100), undefined, true);
          s.rect(13, 26, 6, 1, K);
          for (const [x, y] of [[8, 9], [22, 7], [15, 14]]) s.vol(x, y, 1.1, 1.1, R(230, 80, 80));
        }), ax: 16, ay: 37 };
      }
      case 'MOSS_TROLL': {
        const f = Math.floor(t * 4 + e.animOffset) % 2, sw = (e.windup || 0) > 0 ? 1 : 0;
        return { s: make(`m:troll:${f}:${sw}`, 32, 32, (s) => {
          const Sk = R(110, 140, 100), M = R(80, 150, 70);
          s.cap(11, 24, 9 - f, 31, 2.4, 2.2, Sk, { bias: -0.2 }); s.cap(19, 24, 21 + f, 31, 2.4, 2.2, Sk);
          s.cap(8, 13, 3, 24, 2.6, 2.4, Sk, { bias: -0.3 });
          s.vol(15, 18, 9, 8, Sk);
          s.vol(15, 11, 9, 4, M, { bias: 0.15 });
          s.poly([[9, 21], [21, 21], [22, 26], [8, 26]], R(110, 80, 56));
          s.vol(17, 9, 5, 4.6, Sk, { bias: 0.1 });
          s.rect(16, 8, 2, 1, C(255, 220, 90), undefined, true); s.rect(19, 8, 2, 1, C(255, 220, 90), undefined, true);
          s.poly([[16, 11], [17, 13], [18, 11]], WHITE); s.poly([[19, 11], [20, 13], [21, 11]], WHITE);
          if (sw) { s.cap(23, 14, 27, 1, 1.2, 1, WOOD); s.vol(28, 2, 3.5, 3, R(120, 96, 70)); }
          else { s.cap(23, 18, 29, 27, 1.2, 1, WOOD); s.vol(30, 28, 3.2, 3, R(120, 96, 70)); }
          s.cap(22, 14, 24, 21, 2.6, 2.4, Sk);
        }), ax: 15, ay: 31 };
      }
      case 'BOSS_ELDORAN': {
        const f = Math.floor(t * 3) % 2;
        return { s: make(`m:eldoran:${f}:${e.bossPhase}`, 46, 48, (s) => {
          const Tr = R(110, 82, 54), L = e.bossPhase === 2 ? R(200, 130, 80) : R(80, 160, 66);
          for (const [x0, x1] of [[16, 8], [22, 22], [30, 38]]) s.cap(x0, 40, x1 + (f ? 1 : -1), 47, 2.4, 1.2, Tr, { bias: -0.2 });
          s.vol(23, 32, 10, 11, Tr);
          for (let y = 24; y < 42; y += 3) { s.line(17, y, 19, y + 2, Tr[0]); s.line(28, y + 1, 30, y + 3, Tr[0]); }
          s.cap(13, 28, 3, 18, 2.6, 1.2, Tr, { bias: -0.2 }); s.cap(33, 28, 43, 18, 2.6, 1.2, Tr);
          s.vol(23, 14, 18, 12, L);
          s.vol(11, 16, 8, 7, L, { bias: -0.1 }); s.vol(35, 16, 8, 7, L, { bias: -0.1 }); s.vol(23, 6, 9, 6, L, { bias: 0.15 });
          for (const [x, y] of [[12, 12], [30, 9], [20, 18], [36, 18]]) s.vol(x, y, 1.4, 1.4, e.bossPhase === 2 ? R(255, 200, 80) : R(240, 160, 200));
          s.rect(18, 28, 4, 3, C(255, 230, 100), undefined, true); s.rect(25, 28, 4, 3, C(255, 230, 100), undefined, true);
          s.vol(23, 36, 4, 2, [K, K, K, K, K]);
        }), ax: 23, ay: 47, scale: 1.35 };
      }
      // ============================================================ Verlassenes Schloss
      case 'RAT': {
        const f = Math.floor(t * 16 + e.animOffset * 3) % 2;
        return { s: make(`m:rat:${f}`, 18, 10, (s) => {
          const Fur = R(130, 120, 122);
          s.cap(0, 7, 5, 6, 0.4, 0.6, R(220, 170, 170));
          s.vol(8, 6, 5, 3.4, Fur);
          s.vol(13.5, 6, 3, 2.6, Fur, { bias: 0.1 });
          s.vol(11, 3, 1.4, 1.4, R(220, 170, 170)); s.put(15, 5, K); s.put(17, 7, R(220, 150, 150)[2]);
          s.rect(5 + f, 9, 1, 1, Fur[0]); s.rect(10 - f, 9, 1, 1, Fur[0]);
        }), ax: 9, ay: 9 };
      }
      case 'BOOK': {
        const f = Math.floor(t * 10 + e.animOffset) % 2;
        return { s: make(`m:book:${f}`, 22, 16, (s) => {
          const Cv = R(150, 70, 60), Pg = R(240, 232, 210);
          const o = f ? 3 : 0;
          s.poly([[0, 4 + o], [10, 7], [10, 15], [0, 12 + o]], Cv); s.poly([[22, 4 + o], [12, 7], [12, 15], [22, 12 + o]], Cv);
          s.poly([[2, 4 + o], [10, 6], [10, 13], [2, 11 + o]], Pg, { bias: 0.1 }); s.poly([[20, 4 + o], [12, 6], [12, 13], [20, 11 + o]], Pg, { bias: 0.1 });
          for (let y = 7; y < 12; y += 2) { s.line(3, y + o * 0.5, 8, y + 1, Pg[0]); s.line(14, y + 1, 19, y + o * 0.5, Pg[0]); }
          s.rect(10, 6, 2, 9, Cv[0]);
          s.rect(4, 8, 2, 2, C(255, 80, 80), undefined, true); s.rect(16, 8, 2, 2, C(255, 80, 80), undefined, true);
        }), ax: 11, ay: 15, fly: true };
      }
      case 'POLTERGEIST': {
        const f = Math.floor(t * 6 + e.animOffset) % 2;
        return { s: make(`m:polter:${f}`, 22, 24, (s) => {
          const Pp = R(200, 190, 255);
          s.vol(11, 9, 8, 8, Pp, { bias: 0.15 });
          for (let x = 3; x < 19; x++) { const wv = ((x + f * 2) % 4) < 2 ? 3 : 1; for (let y = 14; y < 16 + wv; y++) s.put(x, y, Pp[x < 11 ? 2 : 1]); }
          s.cap(3, 11, 0, 6 - f, 1.4, 0.8, Pp); s.cap(19, 11, 22, 6 + f, 1.4, 0.8, Pp);
          s.vol(8, 8, 1.6, 2.4, [K, K, K, K, K]); s.vol(14, 8, 1.6, 2.4, [K, K, K, K, K]);
          s.vol(11, 13, 2.6, 1.8, [K, K, K, K, K]);
          s.put(8, 7, C(255, 120, 200), undefined, true); s.put(14, 7, C(255, 120, 200), undefined, true);
        }), ax: 11, ay: 22, alpha: true };
      }
      case 'MIMIC': {
        const open = e.disguised ? 0 : (Math.floor(t * 8 + e.animOffset) % 2) + 1;
        return { s: make(`m:mimic:${open}`, 26, 22, (s) => {
          const Wd = R(176, 128, 74), Gd = A.GOLD;
          s.poly([[2, 11], [24, 11], [24, 21], [2, 21]], Wd);
          s.rect(2, 11, 22, 1, Wd[4]); s.rect(2, 16, 22, 1, Gd[1]);
          const lid = open === 0 ? 0 : open === 1 ? 5 : 8;
          s.poly([[2, 11 - lid], [24, 11 - lid * 1.3], [24, 5 - lid * 1.3], [13, 2 - lid], [2, 5 - lid]], Wd, { bias: 0.1 });
          s.rect(11, 9 - lid, 4, 4, Gd[2]);
          if (open) {
            s.poly([[3, 11], [23, 11], [23, 11 - lid], [3, 11 - lid * 0.8]], R(120, 20, 30));
            for (let x = 4; x < 23; x += 3) { s.poly([[x, 11], [x + 2, 11], [x + 1, 8]], WHITE); s.poly([[x, 11 - lid], [x + 2, 11 - lid], [x + 1, 14 - lid]], WHITE); }
            s.cap(13, 10, 19, 13, 1.2, 0.8, R(220, 80, 100));
            s.rect(6, 4 - lid, 2, 2, C(255, 220, 60), undefined, true); s.rect(18, 4 - lid, 2, 2, C(255, 220, 60), undefined, true);
          }
        }), ax: 13, ay: 21 };
      }
      case 'GARGOYLE': {
        const stone = e.stone ? 1 : 0, f = stone ? 0 : Math.floor(t * 12 + e.animOffset) % 2;
        return { s: make(`m:garg:${stone}:${f}`, 28, 26, (s) => {
          const St = stone ? R(140, 140, 150) : R(110, 110, 124);
          s.poly([[11, 10], [1, 2 + f * 4], [0, 14], [4, 12], [7, 17], [11, 16]], St, { bias: -0.15 });
          s.poly([[17, 10], [27, 2 + f * 4], [28, 14], [24, 12], [21, 17], [17, 16]], St, { bias: -0.15 });
          s.cap(11, 19, 9, 25, 1.6, 1.4, St); s.cap(17, 19, 19, 25, 1.6, 1.4, St);
          s.vol(14, 16, 5.5, 6, St);
          s.vol(14, 8, 5, 4.6, St, { bias: 0.1 });
          s.poly([[10, 5], [9, 0], [12, 4]], St); s.poly([[18, 5], [19, 0], [16, 4]], St);
          const ec = stone ? St[0] : C(255, 80, 60);
          s.rect(12, 7, 2, 1, ec, undefined, !stone); s.rect(16, 7, 2, 1, ec, undefined, !stone);
          s.rect(12, 11, 5, 1, K);
          if (stone) for (const [a, b, c2, d] of [[9, 12, 12, 17], [17, 6, 15, 10]]) s.line(a, b, c2, d, St[0]);
        }), ax: 14, ay: 25, fly: !stone };
      }
      case 'ARMOR': {
        const f = Math.floor(t * 5 + e.animOffset) % 2, out = e.swordOut ? 1 : 0, wind = e.telegraphing ? 1 : 0;
        return { s: make(`m:armor:${f}:${out}:${wind}`, 26, 30, (s) => {
          const Ar = R(170, 176, 196), G = C(170, 120, 255);
          s.cap(9, 21, 8 - f, 29, 1.9, 1.7, Ar, { bias: -0.2 }); s.cap(14, 21, 15 + f, 29, 1.9, 1.7, Ar);
          s.vol(11.5, 17, 6, 6, Ar);
          s.rect(8, 15, 7, 1, Ar[4]); s.rect(10, 18, 3, 3, A.GOLD[2]);
          s.vol(11.5, 8, 5.2, 5.4, Ar);
          s.rect(11, 7, 6, 2, K); s.put(13, 7, G, undefined, true); s.put(15, 7, G, undefined, true);
          s.cap(11, 2, 8, 0, 1, 0.6, R(140, 60, 160));
          s.cap(6, 13, 4, 21, 1.6, 1.4, Ar, { bias: -0.3 });
          if (!out) { if (wind) s.cap(18, 14, 24, 1, 1, 0.7, A.STEEL); else s.cap(18, 21, 25, 8, 1, 0.7, A.STEEL); }
          s.cap(17, 13, 19, 20, 1.7, 1.5, Ar);
        }), ax: 12, ay: 29 };
      }
      case 'BOSS_VAROS': {
        const f = Math.floor(t * 4) % 2, bat = e.batForm ? 1 : 0;
        if (bat) return { s: make(`m:varosbat:${Math.floor(t * 16) % 2}`, 40, 22, (s) => {
          const W2 = R(60, 20, 40), wy = Math.floor(t * 16) % 2 ? 2 : 10;
          s.poly([[17, 10], [2, wy], [0, wy + 8], [6, wy + 6], [10, wy + 9], [17, 15]], W2);
          s.poly([[23, 10], [38, wy], [40, wy + 8], [34, wy + 6], [30, wy + 9], [23, 15]], W2);
          s.vol(20, 12, 5, 5.5, R(80, 26, 46)); s.put(18, 11, C(255, 60, 80), undefined, true); s.put(22, 11, C(255, 60, 80), undefined, true);
        }), ax: 20, ay: 21, scale: 1.3, fly: true };
        return { s: make(`m:varos:${f}:${e.bossPhase}:${e.telegraphing ? 1 : 0}`, 36, 44, (s) => {
          const Cp = R(40, 20, 34), Cr = R(170, 30, 50), Sk = R(230, 222, 230);
          s.poly([[4, 16], [32, 16], [36, 43], [0, 43]], Cp);
          s.poly([[7, 18], [29, 18], [31, 42], [5, 42]], Cr, { bias: -0.1 });
          s.poly([[11, 16], [25, 16], [24, 40], [12, 40]], R(40, 36, 50));
          s.rect(15, 18, 6, 10, R(240, 236, 230)[2]); s.vol(18, 21, 1.2, 1.2, A.GOLD);
          s.cap(14, 40, 13, 43, 1.6, 1.6, R(40, 30, 40)); s.cap(22, 40, 23, 43, 1.6, 1.6, R(40, 30, 40));
          s.poly([[4, 16], [1, 6], [11, 14]], Cp, { bias: 0.1 }); s.poly([[32, 16], [35, 6], [25, 14]], Cp, { bias: 0.1 });
          s.vol(18, 10, 6, 6.4, Sk, { bias: 0.1 });
          s.poly([[12, 7], [18, 3], [24, 7], [24, 4], [18, 1], [12, 4]], R(30, 26, 40));
          s.rect(15, 10, 2, 1, C(255, 40, 60), undefined, true); s.rect(20, 10, 2, 1, C(255, 40, 60), undefined, true);
          s.rect(16, 14, 5, 1, R(120, 20, 40)[2]); s.put(17, 15, WHITE); s.put(20, 15, WHITE);
          if (e.bossPhase === 2) for (const [x, y] of [[5, 30], [30, 26], [9, 38]]) s.vol(x, y, 1.2, 1.6, R(220, 30, 60), { glow: true });
        }), ax: 18, ay: 43, scale: 1.4 };
      }
      default: return null; // Malakor
    }
  }
  A.enemy = enemy;
  /**
   * Skelett-Krieger des Nekromanten (22×26, Blick nach rechts).
   * pose: 0–3 Laufen, 4 = Ausholen, 5 = Zuschlagen. king: Krone und goldene Rüstung.
   */
  // Rüstungsfarbe je Diener-Level: Stahl, Bronze, Smaragd, Saphir, Rubin, Amethyst, Gold
  const LVL_ARM = [null, null, R(206, 140, 80), R(80, 200, 130), R(90, 140, 240), R(230, 70, 80), R(180, 100, 240)];
  A.minion = function (pose, accent, king, lvl) {
    lvl = lvl || 1;
    return make(`m:minion2:${pose}:${accent.r},${accent.g},${accent.b}:${king ? 1 : 0}:${Math.min(lvl, 7)}`, 22, 26, (s) => {
      const AC = R(accent.r, accent.g, accent.b);
      const CL = R(Math.round(accent.r * 0.45 + 30), Math.round(accent.g * 0.45 + 24), Math.round(accent.b * 0.45 + 40));
      const B = BONE, ARM = king || lvl >= 7 ? GOLD : (LVL_ARM[lvl] || STEEL);
      const walk = pose <= 3 ? pose : 0;
      const bob = walk === 1 || walk === 3 ? 1 : 0;
      const y0 = bob; // Körper wippt beim Laufen
      // Beine: [hinten Fuß-x, vorne Fuß-x, hinten Fuß-y, vorne Fuß-y]
      const L = [[8, 12, 24, 24], [5, 14, 23, 24], [9, 11, 24, 24], [11, 8, 24, 23]][walk];
      if (pose === 5) { L[0] = 6; L[1] = 14; }
      // Umhang (hinten, flattert beim Laufen)
      const flap = walk === 1 || walk === 3 ? 1 : 0;
      s.poly([[8, 9 + y0], [12, 9 + y0], [11, 19 + y0], [8, 21 + y0 - flap], [5 - flap, 20 + y0], [6, 13 + y0]], CL, { bias: -0.15 });
      for (const [x, y] of [[5 - flap, 20 + y0], [7, 21 + y0 - flap]]) s.put(x, y + 1, CL[1]);
      // hinteres Bein
      s.cap(8.5, 17 + y0, L[0], L[2] - 1, 1, 0.9, B, { bias: -0.25 });
      s.vol(L[0] - 0.5, L[2] - 0.5, 1.6, 1, B, { bias: -0.3 });
      // Schildarm + Schild (hinten)
      const shY = 14 + y0 + (pose === 4 ? -1 : 0);
      s.cap(8, 11 + y0, 6.5, shY, 0.8, 0.7, B, { bias: -0.3 });
      s.vol(5.5, shY, 3.6, 4.2, AC, { bias: -0.05 });
      s.vol(5.5, shY, 2.4, 3, ARM, { bias: 0.05 });
      s.put(5, shY - 1, ARM[4]);
      // Becken, Wirbelsäule, Rippen
      s.vol(10, 17 + y0, 3.2, 1.5, B);
      s.cap(10, 15 + y0, 10, 17 + y0, 0.8, 0.8, B, { bias: -0.1 });
      // Brustkorb als ein Stück, Rippen nur als feine Schattenlinien
      s.vol(10.3, 12.6 + y0, 3.3, 3, B);
      for (const y of [12, 14]) for (let x = 8; x <= 12; x++) if (x !== 10) s.put(x, y + y0, B[1]);
      s.put(10, 13 + y0, B[1]); s.put(10, 15 + y0, B[1]);
      // Schärpe in Begleiterfarbe
      s.line(8, 16 + y0, 12, 16 + y0, AC[2]); s.put(12, 17 + y0, AC[1]); s.put(12, 18 + y0, AC[1]);
      // vorderes Bein
      s.cap(11, 17 + y0, L[1], L[3] - 1, 1, 0.9, B);
      s.vol(L[1] + 0.5, L[3] - 0.5, 1.7, 1, B);
      // Schädel mit Helm
      const hx = pose === 5 ? 11.5 : 10.5, hy = 6 + y0;
      const skull = s.vol(hx, hy, 4.8, 4.6, B, { bias: 0.25 });
      s.vol(hx + 1.2, hy + 3.4, 2.6, 1.3, B, { id: skull });
      if (king) {
        s.vol(hx, hy - 3.2, 4.4, 1.6, GOLD);
        for (const ox of [-3, 0, 3]) s.poly([[hx + ox - 1.2, hy - 4], [hx + ox, hy - 8], [hx + ox + 1.2, hy - 4]], GOLD);
        s.put(hx, hy - 4, C(255, 80, 90), undefined, true);
      } else {
        // zerfetzte Kapuze in Begleiterfarbe, Gesicht bleibt frei
        s.vol(hx - 1.2, hy - 1, 5, 5.2, CL, { clip: (x, y) => !(x >= hx - 0.5 && y >= hy - 1.5) });
        s.poly([[hx - 6, hy + 1], [hx - 4, hy + 6], [hx - 2, hy + 3]], CL, { bias: -0.2 });
        s.put(hx - 1, hy - 6, CL[3]);
      }
      // Augenhöhlen mit Glut
      const EC = C(accent.r, accent.g, accent.b);
      s.put(hx + 0.5, hy, EC, undefined, true); s.put(hx + 0.5, hy + 1, B[0]);
      s.put(hx + 3, hy, EC, undefined, true); s.put(hx + 3, hy + 1, B[0]);
      s.put(hx + 2, hy + 2, B[1]);
      for (let x = 0; x < 4; x++) s.put(hx + 0.5 + x, hy + 3.5, x % 2 ? B[3] : B[1]);
      // Schwertarm + Schwert
      let hand, tip;
      if (pose === 4) { hand = [9, 6 + y0]; tip = [4, 0]; }            // ausholen: Schwert hinter dem Kopf
      else if (pose === 5) { hand = [15, 12 + y0]; tip = [21, 18]; }    // zuschlagen: nach vorn unten
      else { const sw = [0, 1, 0, -1][walk]; hand = [13 + sw, 15 + y0]; tip = [20 + sw, 11 + y0]; }
      s.cap(12, 11 + y0, hand[0], hand[1], 0.8, 0.7, B);
      s.cap(hand[0], hand[1], tip[0], tip[1], 0.85, 0.5, ARM, { bias: 0.2 });
      const gx = (tip[1] - hand[1]), gy = -(tip[0] - hand[0]), gl = Math.hypot(gx, gy) || 1;
      s.line(hand[0] - gx / gl * 1.6, hand[1] - gy / gl * 1.6, hand[0] + gx / gl * 1.6, hand[1] + gy / gl * 1.6, king ? GOLD[3] : WOOD[2]);
      s.vol(hand[0], hand[1], 1, 1, B);
    });
  };
})();
