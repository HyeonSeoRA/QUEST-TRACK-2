/* 코드로 그리는 도트 그림 도구 모음 (외부 그림 파일 없이, 캐릭터와 같은 도트 느낌으로)
   - 흐릿한 그라데이션 대신 "띠 + 체크무늬 섞기(디더링)" 로 빛과 안개를 표현해요.
   - 모두 imageSmoothing 없이 딱딱한 도트로만 그려요.
   - 한 번 그려서 저장해 두고(캐시) 재사용해요. */
'use strict';

const Pix = {
  // 4x4 베이어 디더 기준표 (0 ~ 15)
  B4: [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  bayer(x, y) { return (this.B4[((y & 3) << 2) | (x & 3)] + 0.5) / 16; },

  cv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return c; },
  ctx(c) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g; },
  rgb(col) {                                   // '#rrggbb' · 'rgb(..)' · 'rgba(..)' → [r,g,b]
    if (col[0] === '#') { const n = parseInt(col.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    const m = col.match(/[\d.]+/g); return [+m[0], +m[1], +m[2]];
  },
  rect(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  dot(g, col, x, y) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); },
  // 문자 그림 찍기: rows 의 글자 → pal 색 (' ' 와 '.' 은 비움)
  sprite(rows, pal) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length)), c = this.cv(w, h), g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x]; if (ch === ' ' || ch === '.' || !pal[ch]) continue;
      g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1);
    }
    return c;
  },
  // 가장자리에 어두운 한 줄 테두리
  outline(src, col) {
    const w = src.width + 2, h = src.height + 2, o = this.cv(w, h), g = o.getContext('2d');
    const sil = this.cv(src.width, src.height), s = sil.getContext('2d');
    s.drawImage(src, 0, 0); s.globalCompositeOperation = 'source-atop'; s.fillStyle = col || '#08050f'; s.fillRect(0, 0, src.width, src.height);
    for (const d of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(sil, d[0], d[1]);
    g.drawImage(src, 1, 1);
    return o;
  },
  // 체크무늬 반투명 (그림자 · 이끼 질감용). lv 0~1
  dither(g, col, x, y, w, h, lv) {
    g.fillStyle = col;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (lv > this.bayer(x + i, y + j)) g.fillRect(x + i, y + j, 1, 1);
  },
  // 꽉 찬 도트 원 (딱딱한 가장자리)
  disc(g, col, cx, cy, r) {
    g.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) { const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy) + 0.25)); g.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1); }
  },
  // 모양 있는 덩어리(잎·구름): 어두운 바탕 → 밝은 면(왼쪽 위) → 하이라이트
  blob(g, cx, cy, r, tones) {
    this.disc(g, tones[0], cx, cy, r);
    if (r >= 3) this.disc(g, tones[1], cx - Math.max(1, r * 0.18), cy - Math.max(1, r * 0.22), Math.round(r * 0.82));
    if (r >= 5 && tones[2]) this.disc(g, tones[2], cx - r * 0.3, cy - r * 0.38, Math.round(r * 0.46));
  },

  // ── 빛 덩어리: 띠 + 디더 (부드러운 번짐 대신) ──
  _glow: {},
  // 가운데가 가장 진하고 가장자리로 갈수록 옅어지는 색 덩어리. peak = 가운데 진하기(0~1)
  glow(r, col, peak, levels) {
    r = Math.max(2, Math.round(r)); levels = levels || 5; peak = peak === undefined ? 1 : peak;
    const key = r + col + peak + levels;
    if (this._glow[key]) return this._glow[key];
    const s = r * 2 + 1, c = this.cv(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), [R, G, B] = this.rgb(col);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - r, y - r) / r; if (d >= 1) continue;
      const a = Math.pow(1 - d, 1.7) * peak * levels, lo = Math.floor(a), lv = lo + (a - lo > this.bayer(x, y) ? 1 : 0);
      if (lv <= 0) continue;
      const i = (y * s + x) * 4; im.data[i] = R; im.data[i + 1] = G; im.data[i + 2] = B; im.data[i + 3] = Math.round(255 * Math.min(1, lv / levels));
    }
    g.putImageData(im, 0, 0);
    return (this._glow[key] = c);
  },
  // 어둠을 뚫는 구멍(빛 영역): 원래 부드러운 빛과 같은 세기(0.95 → 0.5 → 0)를 띠로 나눠요
  _mask: {},
  mask(r) {
    r = Math.max(6, Math.round(r / 6) * 6);
    if (this._mask[r]) return this._mask[r];
    const s = r * 2 + 1, c = this.cv(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), L = 7;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - r, y - r) / r; if (d >= 1) continue;
      const a = (d < 0.5 ? 0.95 - 0.9 * d : 0.5 - (d - 0.5)) * L, lo = Math.floor(a), lv = lo + (a - lo > this.bayer(x, y) ? 1 : 0);
      if (lv <= 0) continue;
      const i = (y * s + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 0; im.data[i + 3] = Math.round(255 * lv / L);
    }
    g.putImageData(im, 0, 0);
    return (this._mask[r] = c);
  },
  // 가운데 정렬로 번짐 그리기
  drawGlow(ctx, x, y, r, col, a, peak) {
    ctx.globalAlpha = a; ctx.drawImage(this.glow(r, col, peak), Math.round(x - r), Math.round(y - r)); ctx.globalAlpha = 1;
  },

  // ── 불꽃: 여러 장의 도트 프레임 (겉불 · 중간 · 속불 · 심지) ──
  _fl: {},
  flames(key, cols, w, h, n) {
    if (this._fl[key]) return this._fl[key];
    const out = [], r = seeded(w * 31 + h * 7 + n);
    for (let f = 0; f < n; f++) {
      const c = this.cv(w + 6, h + 6), g = c.getContext('2d'), ph = f / n * Math.PI * 2, cx = (w + 6) / 2;
      const hh = h * (0.86 + 0.14 * Math.sin(ph * 2 + 0.7) + (r() - 0.5) * 0.1);
      const layers = [[1, 1, cols[0]], [0.68, 0.74, cols[1]], [0.42, 0.52, cols[2]], [0.2, 0.28, cols[3]]];
      for (const [wk, hk, col] of layers) {
        const H = Math.round(hh * hk);
        for (let y = 0; y < H; y++) {
          const t = y / Math.max(1, H - 1);
          const prof = Math.pow(1 - t, 0.75) * (0.5 + 0.5 * Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI));
          const half = Math.max(0.5, (w / 2) * wk * prof);
          const sway = Math.sin(ph + t * 2.6) * t * 2.2 * (1.2 - wk * 0.5);
          const x0 = Math.round(cx + sway - half), x1 = Math.round(cx + sway + half);
          g.fillStyle = col; g.fillRect(x0, h + 5 - y - 1, Math.max(1, x1 - x0), 1);
        }
      }
      // 튀는 불똥 한두 개
      g.fillStyle = cols[1];
      const sx = Math.round(cx + Math.sin(ph * 1.3) * 3), sy = Math.round(h + 5 - hh - 2 - (f % 3));
      if (f % 2 === 0) g.fillRect(sx, sy, 1, 1);
      out.push(c);
    }
    return (this._fl[key] = out);
  },
  // 불꽃 그리기 (x = 가운데, y = 아래쪽 바닥)
  drawFlame(ctx, key, cols, w, h, n, x, y, t, ph) {
    const fr = this.flames(key, cols, w, h, n), c = fr[Math.floor(t * 11 + (ph || 0) * 3) % n];
    ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height + 5));
  },


  // 위아래로 이어지는 색 띠 (부드러운 그라데이션 대신 N 단계 + 띠 사이 체크무늬). stops: [[0~1, [r,g,b,a]], ...]
  bandGrad(w, h, stops, bands) {
    const c = this.cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    const at = (t) => {
      for (let i = 1; i < stops.length; i++) if (t <= stops[i][0] || i === stops.length - 1) {
        const a = stops[i - 1], b = stops[i], k = clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
        return a[1].map((v, j) => v + (b[1][j] - v) * k);
      }
    };
    const cols = []; for (let i = 0; i < bands; i++) cols.push(at(i / (bands - 1)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = clamp(Math.floor(y / h * bands + this.bayer(x, y) - 0.5 + 0.5), 0, bands - 1), col = cols[idx], i = (y * w + x) * 4;
      im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = Math.round((col[3] === undefined ? 1 : col[3]) * 255);
    }
    g.putImageData(im, 0, 0);
    return c;
  },

  // 일반 모양 도우미: 위 가운데에서부터 둥근 지붕·아치
  arch(g, col, cx, springY, r) {
    g.fillStyle = col;
    for (let dy = 0; dy <= r; dy++) { const half = Math.round(Math.sqrt(r * r - (r - dy) * (r - dy)) + 0.01); g.fillRect(Math.round(cx - half), springY - r + dy, half * 2, 1); }
  }
};

// 손으로 그린 도트 소품 (방 분위기 색에 맞춰 칠해요)
Pix.props = {
  _c: {},
  // 통: 휘어진 나무판, 쇠 테, 윗면
  barrel(P) {
    const k = 'barrel' + P.pilHi; if (this._c[k]) return this._c[k];
    const c = Pix.cv(20, 24), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    const half = [5, 7, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 8, 8, 7, 6];     // 둥글게 부푼 폭
    for (let y = 0; y < 21; y++) { const w = half[y] || 6; R('#3a2616', 10 - w, 2 + y, w * 2, 1); }
    for (let y = 0; y < 21; y++) { const w = (half[y] || 6) - 1; R('#5a3a22', 10 - w, 2 + y, w * 2, 1); }
    for (let y = 1; y < 20; y++) { const w = (half[y] || 6) - 1; R('#7a5232', 10 - w + 1, 2 + y, 3, 1); R('#8e6440', 10 - w + 1, 2 + y, 1, 1); R('#3e2a18', 10 + w - 3, 2 + y, 2, 1); }
    for (let x = 4; x < 17; x += 3) R('#3e2a18', x, 4, 1, 17);                         // 나무판 사이 줄
    for (const y of [5, 16]) { R('#14141c', 1, y, 18, 3); R('#5a5a70', 2, y, 16, 1); R('#8e8ea6', 3, y, 3, 1); R('#2a2a38', 2, y + 2, 16, 1); }
    R('#3a2616', 3, 1, 14, 2); R('#6a4a2c', 4, 1, 12, 1); R('#2a1a0e', 4, 2, 12, 1);
    R('#8e8ea6', 5, 6, 1, 1); R('#8e8ea6', 14, 17, 1, 1);
    return (this._c[k] = Pix.outline(c));
  },
  crate(P) {
    const k = 'crate'; if (this._c[k]) return this._c[k];
    const c = Pix.cv(22, 20), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    R('#53391f', 0, 0, 22, 20); R('#7a5530', 1, 1, 20, 18);
    for (let y = 3; y < 19; y += 5) R('#6a4626', 1, y, 20, 1);
    R('#9a703f', 1, 1, 20, 2); R('#3a2614', 1, 17, 20, 2);
    R('#3a2614', 0, 0, 22, 2); R('#3a2614', 0, 18, 22, 2); R('#3a2614', 0, 0, 2, 20); R('#3a2614', 20, 0, 2, 20);
    for (let i = 0; i < 18; i++) { R('#4a3018', 2 + i, 2 + i, 1, 1); R('#4a3018', 19 - i, 2 + i, 1, 1); }      // 가새
    R('#5a3e20', 3, 2, 1, 1); R('#b0864e', 3, 1, 4, 1); R('#8e8ea6', 2, 2, 2, 2); R('#8e8ea6', 18, 16, 2, 2); R('#cfcfe0', 2, 2, 1, 1);
    return (this._c[k] = Pix.outline(c));
  },
  urn(P) {
    const k = 'urn' + P.pilHi; if (this._c[k]) return this._c[k];
    const c = Pix.cv(16, 20), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    const w = [3, 3, 2, 4, 5, 6, 7, 7, 7, 7, 6, 6, 5, 4, 4, 5, 6];
    for (let y = 0; y < w.length; y++) { R('#5a3a30', 8 - w[y], 1 + y, w[y] * 2, 1); R('#8a5a46', 8 - w[y] + 1, 1 + y, Math.max(1, w[y] * 2 - 3), 1); R('#a8735a', 8 - w[y] + 1, 1 + y, 2, 1); R('#3a2420', 8 + w[y] - 2, 1 + y, 2, 1); }
    R('#3a2420', 5, 6, 6, 1); R('#d8b070', 4, 9, 8, 1); R('#3a2420', 4, 10, 8, 1); R('#d8b070', 6, 12, 1, 1); R('#d8b070', 9, 12, 1, 1);
    R('#2a1a14', 5, 0, 6, 2); R('#6a463a', 5, 0, 6, 1);
    return (this._c[k] = Pix.outline(c));
  },
  skulls(P) {
    const k = 'skulls'; if (this._c[k]) return this._c[k];
    const c = Pix.cv(32, 18), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    for (let i = 0; i < 7; i++) { const bx = 2 + i * 4, by = 15 - (i % 2); R('#8b8573', bx, by, 5, 2); R('#e0dac4', bx, by, 4, 1); R('#fff6dc', bx, by, 1, 1); }          // 뼈
    R('#8b8573', 10, 5, 12, 3); R('#cfc9b4', 9, 6, 14, 7); R('#e8e2cc', 10, 4, 12, 4); R('#fff6dc', 11, 4, 4, 1);                 // 해골 머리
    R('#e8e2cc', 9, 8, 14, 4); R('#8b8573', 9, 12, 14, 1); R('#8b8573', 21, 5, 2, 7);
    R('#14101a', 12, 8, 3, 3); R('#14101a', 17, 8, 3, 3); R('#14101a', 15, 11, 2, 2); R('#e0b060', 13, 9, 1, 1); R('#e0b060', 18, 9, 1, 1);
    R('#e8e2cc', 11, 13, 10, 3); for (let x = 12; x < 21; x += 2) R('#14101a', x, 13, 1, 3);
    R('#cfc9b4', 25, 12, 5, 3); R('#8b8573', 25, 14, 5, 1); R('#e8e2cc', 26, 11, 3, 1);                                        // 옆 뼈
    return (this._c[k] = Pix.outline(c));
  },
  sack(P) {                                                                    // 곡식 자루: 묶은 목, 주름, 기운 천
    const k = 'sack'; if (this._c[k]) return this._c[k];
    const c = Pix.cv(20, 22), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    const w = [2, 3, 3, 4, 6, 7, 8, 8, 9, 9, 9, 9, 9, 9, 9, 8, 8];
    for (let y = 0; y < w.length; y++) { R('#8a7440', 10 - w[y], 3 + y, w[y] * 2, 1); R('#c9a96a', 10 - w[y] + 1, 3 + y, Math.max(1, w[y] * 2 - 3), 1); R('#e0c88a', 10 - w[y] + 1, 3 + y, 2, 1); R('#8a7440', 10 + w[y] - 3, 3 + y, 3, 1); }
    R('#6a4a20', 6, 6, 8, 2); R('#a07a40', 6, 6, 8, 1); R('#6a4a20', 7, 4, 6, 1);                             // 끈
    R('#c9a96a', 5, 1, 4, 3); R('#c9a96a', 11, 1, 4, 3); R('#e0c88a', 5, 1, 2, 2); R('#8a7440', 7, 3, 6, 1);   // 주름진 입구
    for (let y = 9; y < 17; y += 3) R('#a8884a', 5, y, 10, 1);
    R('#8a2a2a', 8, 11, 5, 4); R('#b03a3a', 8, 11, 5, 1); for (let i = 0; i < 5; i++) R('#e8cc8a', 8 + i, 15, 1, 1);
    return (this._c[k] = Pix.outline(c));
  },
  rubble(P) {                                                                  // 부서진 기둥 조각과 돌
    const k = 'rubble' + P.pil; if (this._c[k]) return this._c[k];
    const c = Pix.cv(30, 28), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    R(P.pilSh, 4, 14, 20, 12); R(P.pil, 4, 14, 16, 12); R(P.pilHi, 4, 14, 3, 12); R(P.pilHi, 3, 12, 20, 2);
    for (let y = 16; y < 26; y += 4) R(P.pilSh, 7, y, 14, 1);
    R(P.pil, 8, 4, 10, 8); R(P.pilHi, 8, 4, 2, 8); R(P.pilSh, 15, 4, 3, 8); R(P.pilHi, 7, 3, 12, 2);
    R(P.pilSh, 12, 12, 4, 2);
    R(P.pil, 22, 21, 6, 5); R(P.pilHi, 22, 21, 6, 1); R(P.pilSh, 25, 22, 3, 4);
    R(P.pil, 0, 22, 5, 4); R(P.pilHi, 0, 22, 4, 1);
    R('#3f7a46', 5, 12, 4, 1); R('#5aa860', 6, 12, 2, 1); R('#3f7a46', 21, 20, 3, 1);                                         // 이끼
    return (this._c[k] = Pix.outline(c, '#050309'));
  },
  candles(P) {                                                                 // 촛농 흐른 양초 무리 (불꽃은 따로 그려요)
    const k = 'candles'; if (this._c[k]) return this._c[k];
    const c = Pix.cv(22, 14), g = c.getContext('2d'), R = Pix.rect.bind(Pix, g);
    R('#d8d0b8', 2, 2, 3, 12); R('#fff6dc', 2, 2, 1, 12); R('#9a927a', 4, 4, 1, 10);
    R('#d8d0b8', 9, 6, 4, 8); R('#fff6dc', 9, 6, 1, 8); R('#9a927a', 12, 7, 1, 7);
    R('#d8d0b8', 16, 4, 3, 10); R('#fff6dc', 16, 4, 1, 10); R('#9a927a', 18, 5, 1, 9);
    R('#e8e0c8', 0, 12, 22, 2); R('#b0a88c', 0, 13, 22, 1);                                                  // 흘러내린 촛농
    R('#14101a', 3, 0, 1, 2); R('#14101a', 10, 4, 1, 2); R('#14101a', 17, 2, 1, 2);
    return (this._c[k] = Pix.outline(c));
  },
  cobweb(col) {                                                                // 구석 거미줄 (오른쪽 위 구석 기준)
    const k = 'web' + col; if (this._c[k]) return this._c[k];
    const c = Pix.cv(28, 28), g = c.getContext('2d');
    g.fillStyle = col;
    for (let i = 0; i < 28; i++) { g.fillRect(27 - i, 0 + Math.floor(i * 0.0), 1, 1); g.fillRect(27, i, 1, 1); g.fillRect(27 - Math.round(i * 0.95), Math.round(i * 0.95), 1, 1); g.fillRect(27 - Math.round(i * 0.5), Math.round(i), 1, 1); g.fillRect(27 - Math.round(i), Math.round(i * 0.5), 1, 1); }
    for (const rr of [8, 15, 22]) for (let a = 0; a <= 16; a++) { const t = a / 16 * Math.PI / 2; g.fillRect(27 - Math.round(Math.cos(t) * rr) + (a % 2 ? 0 : 0), Math.round(Math.sin(t) * rr) + (a % 2 ? 1 : 0) - 0, 1, 1); }
    return (this._c[k] = c);
  }
};
