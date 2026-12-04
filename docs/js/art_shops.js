/* CHRONOS – Händler-Läden je Welt (320×180 Pixel-Szenen, 4× skaliert).
   Grasland: Marktstand im Freien · Lava: Schmiede · Schloss: verlassene Bibliothek · Tote: Gruft.
   Die Theke liegt überall bei y 72–90 (x 26–294), damit der Händler dahinter stehen kann. */
(function () {
  'use strict';
  const CH = window.CH;
  CH.ART = CH.ART || {};
  const W = 320, H = 180;
  const cache = new Map();

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const add = (c, d) => [Math.max(0, Math.min(255, c[0] + d)), Math.max(0, Math.min(255, c[1] + d)), Math.max(0, Math.min(255, c[2] + d))];
  const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];

  function painter(fn) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); const img = x.createImageData(W, H);
    const P = {
      set(px, py, c, a) {
        px = Math.round(px); py = Math.round(py);
        if (px < 0 || py < 0 || px >= W || py >= H || !c) return;
        const o = (py * W + px) * 4, al = a === undefined ? 1 : a;
        img.data[o] = Math.round(img.data[o] * (1 - al) + c[0] * al);
        img.data[o + 1] = Math.round(img.data[o + 1] * (1 - al) + c[1] * al);
        img.data[o + 2] = Math.round(img.data[o + 2] * (1 - al) + c[2] * al);
        img.data[o + 3] = 255;
      },
      rect(x0, y0, w, h, c, a) { for (let y = y0; y < y0 + h; y++) for (let xx = x0; xx < x0 + w; xx++) P.set(xx, y, c, a); },
      disc(cx, cy, r, c, a) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) if ((xx - cx) ** 2 + (y - cy) ** 2 <= r * r) P.set(xx, y, c, a); },
      ell(cx, cy, rx, ry, c, a) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) if (((xx - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) P.set(xx, y, c, a); },
      line(x0, y0, x1, y1, c, a) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) P.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, a); },
      // Rechteck mit Licht oben/links und Schatten unten/rechts
      block(x0, y0, w, h, c) {
        P.rect(x0, y0, w, h, c);
        P.rect(x0, y0, w, 1, add(c, 22)); P.rect(x0, y0, 1, h, add(c, 12));
        P.rect(x0, y0 + h - 1, w, 1, add(c, -30)); P.rect(x0 + w - 1, y0, 1, h, add(c, -20));
      },
    };
    fn(P);
    x.putImageData(img, 0, 0);
    return cv;
  }

  // ------------------------------------------------------------ gemeinsame Teile
  function potion(P, x, y, c) {
    const glass = [200, 220, 235];
    for (let yy = -6; yy < 0; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + (yy + 3) * (yy + 3) <= 10) P.set(x + xx, y + yy, yy > -3 ? c : glass);
    P.set(x, y - 7, glass); P.set(x, y - 8, [124, 82, 44]); P.set(x - 2, y - 5, [255, 255, 255]);
  }
  function books(P, x0, y, w, R, palette, lean) {
    let x = x0;
    while (x < x0 + w - 2) {
      const bw = 2 + (R() < 0.3 ? 1 : 0), bh = 7 + Math.floor(R() * 4), c = palette[Math.floor(R() * palette.length)];
      if (R() < 0.08) { x += 3; continue; }
      for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) P.set(x + xx + (lean && yy > bh / 2 ? 1 : 0), y - yy, xx === 0 ? add(c, 18) : c);
      if (bh > 8) P.set(x, y - bh + 2, [230, 200, 120]);
      x += bw + (R() < 0.15 ? 1 : 0);
    }
  }
  function cobweb(P, x, y, dir, s) {
    const c = [220, 220, 230];
    for (let i = 0; i < s; i++) { P.set(x + dir * i, y, c, 0.5); P.set(x, y + i, c, 0.5); P.set(x + dir * i * 0.7, y + i * 0.7, c, 0.45); }
    for (let k = 3; k < s; k += 3) P.line(x + dir * k, y, x, y + k, c, 0.35);
  }
  function floorBand(P, y0, fn) { for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) P.set(x, y, fn(x, y)); }

  // ------------------------------------------------------------ GRASLAND: Marktstand im Freien
  function forest(P) {
    const R = rng(311);
    // Himmel
    for (let y = 0; y < 60; y++) for (let x = 0; x < W; x++) P.set(x, y, mix([110, 178, 250], [196, 232, 255], y / 60));
    // Wolken
    for (const [cx, cy, s] of [[60, 26, 1], [250, 18, 1.3], [170, 34, 0.8]]) {
      for (let i = 0; i < 5; i++) P.ell(cx + (i - 2) * 7 * s, cy - (i % 2) * 3 * s, 7 * s, 4 * s, [255, 255, 255]);
      P.ell(cx, cy + 3 * s, 16 * s, 2.5 * s, [222, 236, 250]);
    }
    // Hügel und Waldrand
    for (let x = 0; x < W; x++) {
      const h1 = 46 + Math.round(Math.sin(x * 0.03) * 4 + Math.sin(x * 0.011) * 5);
      for (let y = h1; y < 70; y++) P.set(x, y, mix([120, 170, 110], [90, 150, 80], (y - h1) / 20));
    }
    for (let i = 0; i < 26; i++) {
      const cx = i * 13 + R() * 6, cy = 54 + R() * 6, r = 7 + R() * 5;
      P.rect(Math.round(cx) - 1, Math.round(cy), 2, 10, [86, 58, 36]);
      P.disc(cx, cy, r, [52, 112, 58]); P.disc(cx - r * 0.3, cy - r * 0.35, r * 0.6, [78, 146, 70]); P.disc(cx - r * 0.45, cy - r * 0.5, r * 0.25, [120, 186, 96]);
    }
    // Wiese hinter dem Stand
    for (let y = 64; y < 90; y++) for (let x = 0; x < W; x++) {
      let c = mix([108, 178, 74], [90, 160, 62], (y - 64) / 26);
      if (R() < 0.08) c = add(c, -14); if (R() < 0.04) c = add(c, 16);
      P.set(x, y, c);
    }
    for (let i = 0; i < 40; i++) { const x = R() * W, y = 66 + R() * 10; P.set(x, y, [[255, 240, 120], [255, 160, 200], [255, 255, 255], [180, 140, 255]][i % 4]); }
    // Pfosten
    for (const px of [18, 296]) { P.block(px, 10, 7, 80, [124, 82, 46]); for (let y = 14; y < 88; y += 9) P.rect(px + 2, y, 3, 1, [96, 62, 34]); }
    // Markise (Streifen + Bogenkante)
    for (let y = 0; y < 18; y++) for (let x = 6; x < 314; x++) {
      const stripe = Math.floor((x - 6) / 16) % 2;
      let c = stripe ? [246, 238, 214] : [72, 150, 78];
      if (y < 2) c = add(c, 18); if (y > 14) c = add(c, -18);
      P.set(x, y, c);
    }
    for (let k = 0; k < 20; k++) {
      const cx = 14 + k * 16, stripe = k % 2;
      P.ell(cx, 18, 8, 5, stripe ? [230, 220, 196] : [60, 132, 66]);
      for (let x = -7; x <= 7; x++) P.set(cx + x, 18 + Math.round(Math.sqrt(Math.max(0, 1 - (x / 8) ** 2)) * 5), [0, 0, 0], 0.25);
    }
    for (let x = 6; x < 314; x++) P.set(x, 24, [0, 0, 0], 0.12);
    // Kräuterbündel an der Markise
    for (const hx of [70, 108, 212, 250]) {
      P.line(hx, 22, hx, 28, [110, 90, 60]);
      for (let i = 0; i < 7; i++) P.line(hx, 28, hx - 3 + i, 36 + (i % 3), i % 2 ? [92, 160, 70] : [126, 190, 90]);
      P.rect(hx - 2, 27, 5, 2, [180, 60, 60]);
    }
    // links: gestapelte Kisten mit Äpfeln und Kürbissen
    for (const [bx, by, bw] of [[30, 52, 34], [66, 56, 30], [40, 34, 26]]) {
      P.block(bx, by, bw, 18, [156, 108, 60]);
      for (let y = by + 5; y < by + 18; y += 6) P.rect(bx + 1, y, bw - 2, 1, [118, 78, 42]);
      for (let i = 0; i < bw / 6; i++) { P.disc(bx + 4 + i * 6, by - 1, 2.8, [210, 46, 46]); P.set(bx + 3 + i * 6, by - 3, [255, 140, 130]); P.set(bx + 4 + i * 6, by - 4, [90, 60, 30]); }
    }
    P.ell(112, 66, 8, 6, [232, 128, 40]); P.ell(112, 66, 3, 6, [250, 160, 70]); P.rect(111, 58, 2, 3, [80, 120, 50]);
    // rechts: Fass und Regal mit Tränken
    P.ell(220, 58, 12, 15, [140, 92, 50]); for (const yy of [48, 58, 68]) P.rect(208, yy, 25, 2, [90, 90, 96]);
    P.ell(220, 44, 11, 3, [170, 120, 70]);
    for (let i = 0; i < 4; i++) { P.line(214 + i * 4, 44, 212 + i * 5, 34, [70, 140, 60]); P.set(212 + i * 5, 34, [255, 230, 120]); }
    P.block(238, 30, 50, 4, [134, 90, 50]); P.block(238, 50, 50, 4, [134, 90, 50]);
    const pc = [[232, 56, 79], [75, 212, 255], [125, 255, 106], [255, 207, 64], [194, 123, 255]];
    for (let i = 0; i < 5; i++) { potion(P, 244 + i * 10, 30, pc[i]); potion(P, 244 + i * 10, 50, pc[(i + 2) % 5]); }
    // Theke: Holzplanken
    for (let y = 72; y < 90; y++) for (let x = 26; x < 294; x++) {
      let c = y < 76 ? [196, 140, 80] : [150, 100, 56];
      if (y === 72) c = [222, 170, 104];
      if (y >= 76 && (x - 26) % 12 === 0) c = [104, 66, 34];
      if (y === 89) c = [70, 44, 22];
      if (y >= 76 && R() < 0.05) c = add(c, -10);
      P.set(x, y, c);
    }
    // Korb mit Brot, Pflanztopf
    P.ell(58, 70, 12, 5, [170, 126, 70]); P.ell(54, 66, 5, 3, [226, 170, 90]); P.ell(62, 66, 5, 3, [210, 150, 74]);
    P.rect(250, 62, 10, 10, [180, 92, 60]); P.rect(249, 62, 12, 2, [200, 110, 74]);
    for (let i = 0; i < 6; i++) P.line(255, 62, 250 + i * 2, 54 + (i % 2) * 2, [80, 160, 70]);
    P.disc(253, 54, 1.5, [255, 120, 160]); P.disc(258, 55, 1.5, [255, 230, 120]);
    // Boden: Wiese mit Weg
    floorBand(P, 90, (x, y) => {
      const path = Math.abs(x - 160 - Math.sin(y * 0.08) * 10) < 34 + (y - 90) * 0.5;
      let c = path ? [176, 140, 92] : [98, 168, 66];
      const n = Math.sin(x * 1.7 + y * 2.3) + Math.sin(x * 0.7 - y * 1.1);
      if (n > 1.2) c = add(c, path ? -16 : 18); if (n < -1.3) c = add(c, -14);
      return c;
    });
  }

  // ------------------------------------------------------------ LAVA: Schmiede
  function lava(P) {
    const R = rng(612);
    // Basaltwand mit großen Blöcken
    for (let y = 0; y < 86; y++) for (let x = 0; x < W; x++) P.set(x, y, [30, 22, 24]);
    for (let r = 0; r * 12 < 86; r++) {
      let x0 = r % 2 ? -12 : 0;
      while (x0 < W) {
        const bw = 22 + Math.floor(R() * 10), b = add([58, 44, 46], Math.round((R() - 0.5) * 12));
        for (let y = 1; y < 12; y++) for (let x = 1; x < bw; x++) {
          let c = b; if (y === 1) c = add(b, 14); if (y === 11) c = add(b, -16); if (R() < 0.04) c = add(c, -10);
          P.set(x0 + x, r * 12 + y, c);
        }
        x0 += bw;
      }
    }
    // glühende Risse
    for (let k = 0; k < 7; k++) {
      let x = 10 + k * 46 + R() * 10, y = 0;
      for (let i = 0; i < 60 && y < 84; i++) { P.set(x, y, i % 5 ? [255, 110, 30] : [255, 210, 110]); P.set(x + 1, y, [140, 40, 10], 0.5); y += 1.5; x += R() < 0.5 ? 1 : -1; }
    }
    // Esse (links): Steinofen mit glühender Öffnung
    P.block(24, 6, 78, 70, [74, 62, 62]);
    for (let y = 8; y < 76; y += 8) for (let x = 26; x < 100; x++) P.set(x, y, [52, 42, 42]);
    P.block(42, 0, 42, 8, [66, 56, 56]);
    for (let y = 36; y < 72; y++) for (let x = 40; x < 86; x++) {
      const dx = (x - 63) / 23, dy = (y - 72) / 36; if (dx * dx + dy * dy > 1) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      P.set(x, y, mix([255, 236, 150], [220, 70, 20], d));
    }
    for (let x = 42; x < 85; x++) { const dx = (x - 63) / 23; const yy = Math.round(72 - Math.sqrt(Math.max(0, 1 - dx * dx)) * 36); P.set(x, yy, [40, 30, 30]); P.set(x, yy - 1, [96, 84, 84]); }
    for (let i = 0; i < 12; i++) P.disc(48 + i * 3.5, 70 - (i % 3), 2, [[255, 200, 80], [255, 120, 40], [180, 60, 20]][i % 3]);
    // Waffenwand (rechts)
    P.block(212, 10, 92, 50, [72, 48, 34]);
    for (let y = 12; y < 58; y += 6) P.rect(214, y, 88, 1, [56, 36, 24]);
    const steel = [196, 204, 218], dark = [120, 126, 140];
    for (let i = 0; i < 3; i++) { const sx = 224 + i * 12; P.line(sx, 16, sx, 46, steel); P.line(sx + 1, 16, sx + 1, 46, dark); P.rect(sx - 3, 46, 8, 2, [200, 160, 60]); P.rect(sx, 48, 2, 6, [90, 56, 30]); }
    // Axt
    P.line(266, 14, 266, 54, [110, 70, 36]); P.ell(272, 20, 6, 7, steel); P.ell(273, 20, 3, 5, dark);
    // Schild
    P.disc(288, 34, 10, [150, 40, 30]); P.disc(288, 34, 7, [190, 60, 40]); P.disc(288, 34, 2.5, [220, 190, 90]);
    for (let a = 0; a < 12; a++) P.set(288 + Math.cos(a * 0.52) * 9, 34 + Math.sin(a * 0.52) * 9, [200, 170, 80]);
    // Ketten
    for (const cx of [128, 192]) for (let y = 0; y < 40; y += 3) { P.rect(cx - 1, y, 3, 2, [90, 90, 96]); P.set(cx, y, [30, 30, 34]); }
    P.ell(128, 42, 4, 3, [120, 120, 126]); P.ell(192, 42, 4, 3, [120, 120, 126]);
    // Lavarinne unten an der Wand
    for (let y = 80; y < 86; y++) for (let x = 0; x < W; x++) P.set(x, y, mix([255, 220, 120], [200, 60, 20], (y - 80) / 6 + Math.sin(x * 0.2) * 0.15));
    // Theke: Stein mit Eisenbändern
    for (let y = 72; y < 90; y++) for (let x = 26; x < 294; x++) {
      let c = y < 76 ? [104, 94, 96] : [70, 62, 64];
      if (y === 72) c = [132, 122, 124];
      if (y >= 76 && R() < 0.06) c = add(c, -10);
      if ((x - 26) % 44 < 3 && y >= 75) c = [46, 46, 52];
      if ((x - 26) % 44 === 1 && (y === 78 || y === 86)) c = [170, 170, 180];
      if (y === 76) c = [255, 120, 40];
      if (y === 89) c = [24, 18, 18];
      P.set(x, y, c);
    }
    // Amboss + Hammer auf der Theke (rechts), Barren (links)
    P.block(240, 64, 26, 4, [72, 72, 80]); P.block(236, 60, 34, 5, [104, 104, 114]); P.rect(266, 61, 8, 2, [104, 104, 114]);
    P.rect(246, 68, 14, 4, [58, 58, 66]);
    P.line(244, 58, 254, 52, [120, 80, 40]); P.block(252, 49, 6, 5, [150, 150, 160]);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) P.block(46 + k * 9 + i * 4, 68 - i * 3, 8, 3, [230, 180, 60]);
    // Boden: Steinplatten mit Glut
    floorBand(P, 90, (x, y) => {
      const gx = (x + Math.floor((y - 90) / 14) * 9) % 26, gy = (y - 90) % 14;
      let c = add([70, 60, 62], Math.round(Math.sin(x * 3.1 + y * 1.7) * 5));
      if (gx === 0 || gy === 0) c = (x * 7 + y * 3) % 11 === 0 ? [255, 110, 30] : [34, 26, 26];
      return c;
    });
  }

  // ------------------------------------------------------------ SCHLOSS: verlassene Bibliothek
  function castle(P) {
    const R = rng(907);
    // Steinwand oben, Holzvertäfelung unten
    for (let y = 0; y < 62; y++) for (let x = 0; x < W; x++) P.set(x, y, [62, 58, 72]);
    for (let r = 0; r * 8 < 62; r++) {
      let x0 = r % 2 ? -8 : 0;
      while (x0 < W) {
        const bw = 14 + Math.floor(R() * 6), b = add([98, 92, 110], Math.round((R() - 0.5) * 14));
        for (let y = 1; y < 8; y++) for (let x = 1; x < bw; x++) P.set(x0 + x, r * 8 + y, y === 1 ? add(b, 12) : y === 7 ? add(b, -12) : b);
        x0 += bw;
      }
    }
    for (let y = 62; y < 86; y++) for (let x = 0; x < W; x++) {
      let c = [84, 52, 36];
      const px = x % 40;
      if (y === 62 || y === 63) c = [120, 80, 50];
      else if (px < 3 || px > 37 || y === 66 || y === 82) c = [64, 38, 26];
      else if (px === 3 || y === 67) c = [106, 70, 46];
      P.set(x, y, c);
    }
    // Spitzbogenfenster mit Mondlicht (Mitte)
    for (let y = 4; y < 58; y++) for (let x = 132; x < 188; x++) {
      const dx = Math.abs(x - 160); let top = 4 + Math.max(0, 26 - Math.sqrt(Math.max(0, 28 * 28 - dx * dx)) ) ; if (y < top + 2) continue;
      let c = mix([40, 60, 120], [90, 120, 190], (y - 4) / 54);
      if (x === 160 || y === 30) c = [40, 34, 46];
      if (dx > 26 || y > 56) c = [120, 110, 130];
      P.set(x, y, c);
    }
    P.disc(172, 18, 5, [236, 240, 255]); P.disc(170, 17, 4, [70, 92, 156], 0.0);
    for (let i = 0; i < 8; i++) P.set(140 + R() * 40, 10 + R() * 40, [255, 255, 255]);
    P.rect(128, 56, 64, 3, [130, 120, 140]);
    // Zerbrochene Scheibe
    P.line(176, 40, 184, 48, [20, 20, 30]); P.line(180, 38, 178, 50, [20, 20, 30]);
    // Rote Banner
    for (const bx of [108, 198]) {
      P.rect(bx - 2, 4, 18, 2, [120, 90, 50]);
      for (let y = 6; y < 46; y++) for (let x = 0; x < 14; x++) {
        const cut = y > 40 && Math.abs(x - 6.5) < (y - 40) * 1.2;
        if (cut) continue;
        let c = x < 2 || x > 11 ? [200, 160, 60] : [150, 28, 40];
        if (x === 2) c = [180, 44, 56];
        P.set(bx + x, y, c);
      }
      P.disc(bx + 7, 20, 3.5, [220, 180, 70]); P.disc(bx + 7, 20, 1.5, [150, 28, 40]);
    }
    // Hohe Bücherregale links und rechts
    const pal = [[140, 40, 44], [44, 70, 140], [50, 120, 70], [150, 120, 44], [100, 60, 120], [120, 80, 50]];
    for (const [sx, broken] of [[6, false], [214, true]]) {
      P.block(sx, 2, 100, 84, [74, 46, 30]);
      P.rect(sx + 3, 4, 94, 80, [36, 22, 16]);
      for (let k = 0; k < 4; k++) {
        const sy = 22 + k * 20;
        if (broken && k === 1) {
          // eingebrochenes Brett: schief, Bücher gekippt
          P.line(sx + 3, sy - 1, sx + 50, sy + 3, [118, 78, 46]); P.line(sx + 3, sy, sx + 50, sy + 4, [90, 58, 34]);
          books(P, sx + 54, sy, 40, R, pal);
          for (let i = 0; i < 5; i++) P.rect(sx + 8 + i * 8, sy + 6 + (i % 2), 6, 2, pal[i % pal.length]);
        } else {
          books(P, sx + 4, sy - 1, 92, R, pal, broken && k === 3);
          P.rect(sx + 3, sy, 94, 2, [118, 78, 46]); P.rect(sx + 3, sy + 2, 94, 1, [56, 34, 20]);
        }
      }
      cobweb(P, sx + 4, 4, 1, 10); cobweb(P, sx + 96, 4, -1, 8);
    }
    // Kerzenleuchter-Halter (die Flammen kommen live dazu)
    for (const cx of [113, 207]) {
      P.rect(cx - 1, 34, 3, 12, [200, 160, 60]); P.rect(cx - 7, 34, 15, 2, [200, 160, 60]);
      for (const ox of [-6, 0, 6]) { P.rect(cx + ox - 1, 28, 3, 6, [240, 232, 210]); P.set(cx + ox - 1, 28, [255, 255, 240]); }
      P.rect(cx - 3, 46, 7, 2, [170, 130, 50]);
    }
    // Theke: dunkles Holz mit Goldkante
    for (let y = 72; y < 90; y++) for (let x = 26; x < 294; x++) {
      let c = y < 76 ? [110, 60, 44] : [76, 40, 30];
      if (y === 72) c = [140, 84, 60];
      if (y === 76 || y === 87) c = [210, 170, 70];
      if (y > 77 && y < 86 && ((x - 26) % 38 === 0 || (x - 26) % 38 === 34)) c = [54, 28, 20];
      if (y === 89) c = [30, 16, 12];
      P.set(x, y, c);
    }
    // Bücherstapel + Kerze + Pergament
    for (let i = 0; i < 4; i++) P.block(46 + (i % 2) * 2, 68 - i * 3, 20, 3, pal[i]);
    P.rect(250, 62, 4, 10, [240, 232, 210]); P.rect(248, 71, 8, 1, [200, 160, 60]);
    P.rect(84, 69, 18, 3, [236, 222, 190]); P.line(90, 69, 100, 66, [60, 40, 30]);
    // Boden: Teppich + Dielen
    floorBand(P, 90, (x, y) => {
      const row = Math.floor((y - 90) / 9);
      let c = [92 - row * 2, 62 - row, 40];
      if ((y - 90) % 9 === 0 || (x + (row % 2) * 22) % 44 === 0) c = add(c, -24);
      if (x > 40 && x < 280 && y > 96) {
        const edge = x < 48 || x > 272 || y < 104;
        c = edge ? [214, 170, 70] : (((x >> 3) + (y >> 3)) % 4 === 0 ? [120, 26, 38] : [150, 34, 48]);
        if (((x * 3 + y * 5) % 23) === 0) c = add(c, -30);
      }
      return c;
    });
  }

  // ------------------------------------------------------------ TOTE: Gruft
  function dead(P) {
    const R = rng(1303);
    for (let y = 0; y < 86; y++) for (let x = 0; x < W; x++) P.set(x, y, [30, 32, 38]);
    for (let r = 0; r * 14 < 86; r++) {
      let x0 = r % 2 ? -14 : 0;
      while (x0 < W) {
        const bw = 26 + Math.floor(R() * 8), b = add([66, 70, 78], Math.round((R() - 0.5) * 12));
        for (let y = 1; y < 14; y++) for (let x = 1; x < bw; x++) {
          let c = y === 1 ? add(b, 12) : y === 13 ? add(b, -14) : b;
          if (R() < 0.03) c = [70, 100, 70];
          P.set(x0 + x, r * 14 + y, c);
        }
        x0 += bw;
      }
    }
    // Grabnischen links/rechts (2 Reihen × 3)
    for (const sx of [10, 216]) for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
      const nx = sx + i * 32, ny = 8 + row * 34;
      for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) {
        const dx = (x - 13) / 13, top = y < 8 ? (dx * dx + ((y - 8) / 8) ** 2 > 1) : false; if (top) continue;
        P.set(nx + x, ny + y, y < 2 && false ? [0, 0, 0] : mix([14, 14, 18], [26, 28, 34], y / 24));
      }
      P.rect(nx - 1, ny + 24, 28, 2, [96, 100, 108]);
      const k = (i + row + (sx > 100 ? 1 : 0)) % 3;
      if (k === 0) { P.ell(nx + 13, ny + 18, 6, 5, [222, 214, 190]); P.rect(nx + 10, ny + 21, 7, 3, [210, 200, 176]); P.disc(nx + 10.5, ny + 18, 1.6, [20, 16, 20]); P.disc(nx + 15.5, ny + 18, 1.6, [20, 16, 20]); }
      else if (k === 1) { P.ell(nx + 13, ny + 17, 6, 7, [110, 90, 120]); P.rect(nx + 10, ny + 9, 7, 2, [140, 120, 150]); P.line(nx + 9, ny + 17, nx + 17, ny + 17, [200, 180, 90]); }
      else { for (let b = 0; b < 3; b++) P.line(nx + 5 + b * 2, ny + 22 - b, nx + 21 - b, ny + 18 + b, [214, 206, 184]); P.ell(nx + 8, ny + 18, 3.5, 3, [222, 214, 190]); }
      cobweb(P, nx, ny + 2, 1, 5);
    }
    // Großes Torbogen-Portal in der Mitte (grüner Nebel)
    for (let y = 2; y < 86; y++) for (let x = 120; x < 200; x++) {
      const dx = (x - 160) / 40, inArch = y > 32 || dx * dx + ((y - 32) / 30) ** 2 <= 1;
      const dx2 = (x - 160) / 32, inner = y > 34 || dx2 * dx2 + ((y - 34) / 24) ** 2 <= 1;
      if (!inArch) continue;
      if (!inner) { P.set(x, y, add([96, 100, 110], (x + y) % 9 === 0 ? -20 : 0)); continue; }
      P.set(x, y, mix([12, 16, 20], [40, 90, 70], Math.max(0, (y - 30) / 56)));
    }
    for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; P.line(160 + Math.cos(a) * 32, 34 + Math.sin(a) * 24, 160 + Math.cos(a) * 40, 32 + Math.sin(a) * 30, [52, 54, 62]); }
    P.ell(160, 6, 6, 5, [210, 204, 186]); P.disc(158, 6, 1.4, [20, 16, 20]); P.disc(162, 6, 1.4, [20, 16, 20]);
    for (let i = 0; i < 30; i++) P.set(128 + R() * 64, 50 + R() * 34, [130, 230, 170], 0.25 + R() * 0.3);
    // Säulen mit Feuerschalen (die grünen Flammen kommen live dazu)
    for (const cx of [104, 216]) {
      P.block(cx - 6, 38, 13, 48, [90, 94, 104]);
      for (let y = 42; y < 84; y += 6) P.rect(cx - 5, y, 11, 1, [70, 74, 82]);
      P.block(cx - 9, 32, 19, 6, [110, 114, 124]);
      P.ell(cx + 0.5, 32, 9, 3, [40, 44, 48]);
    }
    // Ketten mit Käfig
    for (let y = 0; y < 20; y += 3) { P.rect(203, y, 3, 2, [90, 92, 100]); }
    // Theke: Steinaltar mit Runen
    for (let y = 72; y < 90; y++) for (let x = 26; x < 294; x++) {
      let c = y < 76 ? [118, 122, 130] : [84, 88, 96];
      if (y === 72) c = [150, 154, 162];
      if (y >= 76 && R() < 0.06) c = add(c, -12);
      if ((x - 26) % 67 === 0 && y >= 76) c = [56, 58, 66];
      if (y === 89) c = [24, 24, 30];
      P.set(x, y, c);
    }
    for (let i = 0; i < 12; i++) { const rx = 40 + i * 21; if (Math.abs(rx - 160) < 30) continue; P.line(rx, 80, rx + 3, 84, [120, 230, 170]); P.line(rx + 3, 80, rx, 84, [120, 230, 170]); }
    // Kerzengruppe links, Totenschädel-Laterne rechts
    for (const [cx, h] of [[48, 9], [54, 6], [60, 11], [66, 5]]) { P.rect(cx, 72 - h, 3, h, [226, 220, 200]); P.set(cx + 1, 71 - h, [140, 255, 190]); P.set(cx + 1, 70 - h, [200, 255, 220]); }
    P.ell(52, 72, 12, 1.5, [210, 204, 186], 0.6);
    P.ell(256, 66, 7, 6, [222, 214, 190]); P.disc(253, 66, 1.8, [120, 255, 170]); P.disc(259, 66, 1.8, [120, 255, 170]); P.rect(253, 70, 7, 2, [200, 192, 170]);
    // Boden: Kopfsteinpflaster, Knochen
    floorBand(P, 90, (x, y) => {
      const cx = Math.floor((x + (Math.floor((y - 90) / 8) % 2) * 5) / 10), cy = Math.floor((y - 90) / 8);
      const lx = (x + (cy % 2) * 5) % 10, ly = (y - 90) % 8;
      let c = add([62, 66, 74], ((cx * 31 + cy * 17) % 7) * 3 - 9);
      if (lx === 0 || ly === 0) c = [30, 32, 38];
      return c;
    });
  }

  const SCENES = { forest, lava, castle, dead };
  function scene(style) {
    if (!SCENES[style]) return null;
    let cv = cache.get(style);
    if (!cv) { cv = painter(SCENES[style]); cache.set(style, cv); }
    return cv;
  }

  /** Lebende Lichter je Laden (Bildschirmkoordinaten). */
  const LIGHTS = {
    forest: { flames: [], glows: [{ x: 120, y: 40, r: 420, c: [255, 240, 190], a: 0.18 }], sparks: null, leaves: true },
    lava: { flames: [{ x: 220, y: 286, s: 2.6 }, { x: 252, y: 282, s: 3.2 }, { x: 284, y: 286, s: 2.4 }],
      glows: [{ x: 252, y: 240, r: 260, c: [255, 120, 40], a: 0.45, pulse: true }, { x: 640, y: 340, r: 700, c: [255, 90, 30], a: 0.12 }], sparks: [255, 170, 60] },
    castle: { flames: [{ x: 428, y: 112, s: 1.1 }, { x: 452, y: 112, s: 1.1 }, { x: 476, y: 112, s: 1.1 }, { x: 804, y: 112, s: 1.1 }, { x: 828, y: 112, s: 1.1 }, { x: 852, y: 112, s: 1.1 }, { x: 1008, y: 250, s: 1 }],
      glows: [{ x: 452, y: 112, r: 170, c: [255, 190, 100], a: 0.32 }, { x: 828, y: 112, r: 170, c: [255, 190, 100], a: 0.32 }, { x: 640, y: 120, r: 240, c: [140, 170, 255], a: 0.16 }, { x: 1008, y: 244, r: 90, c: [255, 200, 120], a: 0.35 }], dust: true },
    dead: { green: [{ x: 418, y: 126, s: 2.4 }, { x: 866, y: 126, s: 2.4 }],
      glows: [{ x: 418, y: 110, r: 200, c: [90, 255, 160], a: 0.3 }, { x: 866, y: 110, r: 200, c: [90, 255, 160], a: 0.3 }, { x: 640, y: 260, r: 200, c: [80, 220, 150], a: 0.18, pulse: true }, { x: 1024, y: 264, r: 80, c: [120, 255, 170], a: 0.4 }], wisps: true },
  };

  function greenFlame(ctx, x, y, t, seed, s) {
    const f = Math.sin(t * 9 + seed) * 1.5, h = (18 + Math.sin(t * 13 + seed * 2) * 3) * s / 2.4;
    const p = (c, w, hh, ox) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.6, y - hh * 0.5, x + ox, y - hh); ctx.quadraticCurveTo(x + w * 0.6, y - hh * 0.5, x + w, y); ctx.closePath(); ctx.fill(); };
    p('#1f9a5c', 10 * s / 2.4, h, f); p('#5cf0a0', 6 * s / 2.4, h * 0.7, f * 0.6); p('#d8ffe8', 3 * s / 2.4, h * 0.35, 0);
  }

  function lights(ctx, style, t) {
    const L = LIGHTS[style]; if (!L) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const g of L.glows) {
      const a = g.a * (g.pulse ? 0.8 + Math.sin(t * 3) * 0.2 : 0.92 + Math.sin(t * 11 + g.x) * 0.08);
      const gr = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, g.r);
      gr.addColorStop(0, `rgba(${g.c[0]},${g.c[1]},${g.c[2]},${a})`); gr.addColorStop(1, `rgba(${g.c[0]},${g.c[1]},${g.c[2]},0)`);
      ctx.fillStyle = gr; ctx.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
    }
    ctx.restore();
    for (const f of L.flames || []) CH.PX.drawFlame(ctx, f.x, f.y, t, f.x, f.s);
    for (const f of L.green || []) greenFlame(ctx, f.x, f.y, t, f.x, f.s);
    // kleine Animationen
    if (L.sparks) {
      for (let i = 0; i < 18; i++) {
        const ph = (t * 0.45 + i * 0.137) % 1, x = 200 + ((i * 53) % 110) + Math.sin(t * 2 + i) * 8, y = 280 - ph * 280;
        ctx.fillStyle = `rgba(${L.sparks[0]},${L.sparks[1] - ph * 80},${L.sparks[2]},${1 - ph})`; ctx.fillRect(Math.round(x), Math.round(y), 4, 4);
      }
    }
    if (L.leaves) {
      for (let i = 0; i < 7; i++) {
        const ph = (t * 0.08 + i * 0.143) % 1, x = (i * 197 + t * 30) % 1280, y = 100 + ph * 260 + Math.sin(t * 2 + i) * 10;
        ctx.fillStyle = i % 2 ? '#7cc45a' : '#e8b048'; ctx.fillRect(Math.round(x), Math.round(y), 6, 4); ctx.fillRect(Math.round(x) + 2, Math.round(y) - 2, 2, 2);
      }
    }
    if (L.dust) {
      for (let i = 0; i < 22; i++) {
        const x = 540 + ((i * 37) % 200) + Math.sin(t * 0.6 + i) * 14, y = 30 + ((i * 61 + t * 12) % 240);
        ctx.fillStyle = `rgba(220,230,255,${0.25 + 0.2 * Math.sin(t * 2 + i)})`; ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
      }
    }
    if (L.wisps) {
      for (let i = 0; i < 6; i++) {
        const a = t * 0.7 + i * 1.05, x = 640 + Math.cos(a) * (70 + i * 8), y = 230 + Math.sin(a * 1.3) * 40 - i * 6;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(120,255,180,0.18)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(200,255,225,0.7)'; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
        ctx.restore();
      }
    }
  }

  CH.ART.shop = { scene, lights };
})();
