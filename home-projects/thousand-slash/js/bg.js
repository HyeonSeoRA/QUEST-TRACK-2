/* 배경 — 스테이지 6곳의 테마. 현대 도트 게임처럼: 도트 소품 + 부드러운 그라데이션 하늘/안개/빛, 먼 풍경은 흐릿하게(공기 원근) */
const BG = (function () {
  'use strict';
  const DW = 320, DH = 180, PAD = 8;                       // 하늘·먼 풍경은 이 해상도로 그린 뒤 키워서 써요
  const W = VIEW.W, H = VIEW.H, HORIZON = VIEW.HORIZON, SC = VIEW.S;   // 땅·앞 풍경·안개·비네트는 실제 화면 해상도로 그려요
  let world = 1120;
  let sky, layers, ground, fgLayer, fog, vigDark, vigRed, theme = null, gradeC = null;
  const lights = [], fires = [];
  let stars = [];
  const FILTER_OK = Assets.FILTER_OK;

  // ── 도구 ──
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  const rgb = Assets.rgb;
  const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
  function mixHex(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + [0, 1, 2].map(i => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0')).join(''); }
  const layerW = f => Math.round(DW + (world - DW) * f) + PAD * 2;          // 먼 풍경 층(설계 해상도)
  const layerWF = f => Math.round(W + (world - W) * f) + PAD * 2;         // 앞 풍경 층(화면 해상도)
  const spread = (n, Lw, r, jit) => Array.from({ length: n }, (_, i) => PAD + ((i + 0.5) / n) * (Lw - PAD * 2) + (r() - 0.5) * (jit === undefined ? 50 : jit));
  function disc(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
  function trap(x, cx, y, wTop, wBot, h, col) {
    x.fillStyle = col;
    for (let r = 0; r < h; r++) { const w = wTop + (wBot - wTop) * (r / Math.max(1, h - 1)); x.fillRect(Math.round(cx - w / 2), y + r, Math.max(1, Math.round(w)), 1); }
  }
  // 흐림(원근감): 캔버스를 한 번 번지게 다시 그려요
  function blur(canvas, px) {
    if (!FILTER_OK || px <= 0) return canvas;
    const [c, x] = mk(canvas.width, canvas.height);
    x.filter = 'blur(' + px + 'px)'; x.drawImage(canvas, 0, 0); x.filter = 'none';
    return c;
  }
  // 위쪽은 맑게 아래쪽은 안개색으로 (공기 원근) + 흐림
  function finish(L, hz, a0, a1, bl) {
    const x = L.c.getContext('2d');
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, 40, 0, DH + PAD);
    g.addColorStop(0, rgba(hz, a0)); g.addColorStop(1, rgba(hz, a1));
    x.fillStyle = g; x.fillRect(0, 0, L.c.width, L.c.height);
    x.globalCompositeOperation = 'source-over';
    L.c = blur(L.c, bl);
    return L;
  }

  // ── 하늘: 부드러운 그라데이션 + 지평선 빛 + 구름 + 달 ──
  function buildSky(pal, o) {
    o = o || {};
    const w = DW + PAD * 2, h = DH + PAD * 2, [c, x] = mk(w, h);
    const g = x.createLinearGradient(0, PAD, 0, PAD + (o.span || 122));
    pal.forEach((col, i) => g.addColorStop(i / (pal.length - 1), col));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = rng(o.seed || 7);
    if (o.horizon) { // 지평선에 번지는 빛
      x.globalCompositeOperation = 'lighter';
      x.save(); x.translate(w * (o.horizon.x === undefined ? 0.5 : o.horizon.x), PAD + 118); x.scale(1, 0.32);
      const hg = x.createRadialGradient(0, 0, 0, 0, 0, 190); hg.addColorStop(0, rgba(o.horizon.c, o.horizon.a || 0.4)); hg.addColorStop(1, rgba(o.horizon.c, 0));
      x.fillStyle = hg; x.fillRect(-200, -200, 400, 400); x.restore();
      x.globalCompositeOperation = 'source-over';
    }
    stars = [];
    for (let i = 0; i < (o.stars === undefined ? 70 : o.stars); i++) stars.push({ x: (r() * w) | 0, y: ((r() * 70) | 0) + PAD, p: r() * 6.28, b: r() });
    if (o.moon) {
      const m = o.moon, mx = m.x + PAD, my = m.y + PAD;
      // 달무리
      x.globalCompositeOperation = 'lighter';
      const hg = x.createRadialGradient(mx, my, m.r * 0.8, mx, my, m.r * 3.2);
      hg.addColorStop(0, rgba(m.halo, 0.42)); hg.addColorStop(0.4, rgba(m.halo, 0.14)); hg.addColorStop(1, rgba(m.halo, 0));
      x.fillStyle = hg; x.fillRect(mx - m.r * 4, my - m.r * 4, m.r * 8, m.r * 8);
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = m.c; disc(x, mx, my, m.r);
      const sg = x.createRadialGradient(mx - m.r * 0.35, my - m.r * 0.35, m.r * 0.2, mx, my, m.r);
      sg.addColorStop(0, rgba(m.c, 0)); sg.addColorStop(1, rgba(m.sh, 0.75));
      x.fillStyle = sg; disc(x, mx, my, m.r);
      x.fillStyle = rgba(m.cr, 0.5);
      disc(x, mx - m.r * 0.4, my - m.r * 0.3, Math.max(2, m.r * 0.19)); disc(x, mx + m.r * 0.28, my + m.r * 0.4, Math.max(2, m.r * 0.14)); disc(x, mx + m.r * 0.5, my - m.r * 0.42, Math.max(1.5, m.r * 0.1));
    }
    if (o.clouds) { // 길게 흘러가는 구름
      const cr = rng(31);
      for (let n = 0; n < o.clouds.n; n++) {
        const cx = cr() * w, cy = 14 + cr() * 84, rx = 40 + cr() * 80, ry = 4 + cr() * 8;
        for (let k = 0; k < 3; k++) {
          x.save(); x.translate(cx + (k - 1) * rx * 0.45, cy + (cr() - 0.5) * ry); x.scale(1, ry / rx);
          const cg = x.createRadialGradient(0, 0, 0, 0, 0, rx * (0.6 + cr() * 0.4));
          cg.addColorStop(0, rgba(o.clouds.col, o.clouds.a || 0.5)); cg.addColorStop(1, rgba(o.clouds.col, 0));
          x.fillStyle = cg; x.fillRect(-rx * 1.3, -rx * 1.3, rx * 2.6, rx * 2.6); x.restore();
        }
      }
    }
    sky = c;
  }

  // ── 산줄기: 위는 선명 → 아래는 안개에 녹아요 ──
  function ridge(f, topCol, botCol, baseY, amp, seed, snow) {
    const Lw = layerW(f), [c, x] = mk(Lw, DH + PAD), r = rng(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6];
    const hs = [];
    for (let px = 0; px < Lw; px++) {
      const v = Math.sin(px * 0.011 + ph[0]) * 0.5 + Math.sin(px * 0.027 + ph[1]) * 0.28 + Math.sin(px * 0.061 + ph[2]) * 0.14 + Math.sin(px * 0.13 + ph[3]) * 0.06;
      hs.push(baseY - amp * (0.55 + v * 0.5));
    }
    const g = x.createLinearGradient(0, baseY - amp, 0, baseY + 30);
    g.addColorStop(0, topCol); g.addColorStop(1, botCol);
    x.fillStyle = g; x.beginPath(); x.moveTo(0, DH + PAD);
    for (let px = 0; px < Lw; px++) x.lineTo(px, hs[px]);
    x.lineTo(Lw, DH + PAD); x.closePath(); x.fill();
    if (snow) { // 눈 쌓인 능선
      x.fillStyle = snow; x.beginPath(); x.moveTo(0, DH + PAD);
      for (let px = 0; px < Lw; px++) x.lineTo(px, hs[px]);
      x.lineTo(Lw, DH + PAD); x.closePath();
      x.save(); x.clip(); const sg = x.createLinearGradient(0, baseY - amp, 0, baseY - amp * 0.2); sg.addColorStop(0, snow); sg.addColorStop(1, rgba(snow, 0)); x.fillStyle = sg; x.fillRect(0, 0, Lw, DH + PAD); x.restore();
    }
    return { c, f, x };
  }

  // ── 먼 풍경 소품 (평평한 실루엣으로 그리고, 층 전체에 안개와 흐림을 입혀요) ──
  function winGlow(x, cx, cy, col) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5; Assets.glowAt(x, col, cx - 8, cy - 8, 16, 16); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
  function pagoda(x, bx, by, s, tiers, col, lit) {
    let w = 22 * s, h = 12 * s, y = by;
    for (let t = 0; t < tiers; t++) {
      x.fillStyle = col; x.fillRect(Math.round(bx - w * 0.36), Math.round(y - h), Math.round(w * 0.72), Math.round(h));
      if (lit) { x.fillStyle = lit; x.fillRect(Math.round(bx - 2), Math.round(y - h * 0.65), 2, Math.max(2, Math.round(h * 0.35))); winGlow(x, bx - 1, y - h * 0.5, lit); }
      const ry = Math.round(y - h - 3 * s);
      trap(x, bx, ry, w * 0.85, w * 1.45, Math.max(3, Math.round(4 * s)), col);
      x.fillStyle = col;
      x.fillRect(Math.round(bx - w * 0.73) - 2, ry + Math.round(3 * s), 3, 2); x.fillRect(Math.round(bx + w * 0.73) - 1, ry + Math.round(3 * s), 3, 2);
      x.fillRect(Math.round(bx - w * 0.73) - 3, ry + Math.round(3 * s) - 1, 2, 1); x.fillRect(Math.round(bx + w * 0.73) + 1, ry + Math.round(3 * s) - 1, 2, 1);
      y = ry + 1; w *= 0.78; h *= 0.92;
    }
    x.fillStyle = col; x.fillRect(Math.round(bx), Math.round(y - 10 * s), 1, Math.round(10 * s));
  }
  function pine(x, bx, by, s, col, snow) {
    x.fillStyle = col;
    x.fillRect(Math.round(bx - s), Math.round(by - 10 * s), Math.max(1, Math.round(2 * s)), Math.round(10 * s));
    for (let t = 0; t < 4; t++) {
      const ty = by - 8 * s - t * 7 * s, w = (16 - t * 3.3) * s;
      trap(x, bx, Math.round(ty - 6 * s), 1, w, Math.round(8 * s), col);
      if (snow) { x.fillStyle = snow; x.fillRect(Math.round(bx - w * 0.18), Math.round(ty - 6 * s), Math.max(1, Math.round(w * 0.36)), 1); x.fillRect(Math.round(bx - w * 0.34), Math.round(ty - 3 * s), Math.max(1, Math.round(w * 0.2)), 1); }
    }
  }
  function ruinWall(x, bx, by, w, h, col, r) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    for (let i = 0; i < w; i += 3) { if (r() < 0.45) x.clearRect(bx + i, by - h - 1, 3, 1 + ((r() * 4) | 0)); }
    for (let i = 0; i < w; i += 3) if (r() < 0.5) { x.fillStyle = col; x.fillRect(bx + i, by - h - 2, 3, 2); }
  }
  function torii(x, tx, by, col, rim) {
    x.fillStyle = col; x.fillRect(tx, by - 56, 4, 56); x.fillRect(tx + 40, by - 56, 4, 56);
    x.fillRect(tx - 6, by - 60, 56, 4); x.fillRect(tx - 2, by - 64, 48, 3); x.fillRect(tx + 2, by - 50, 40, 3);
    x.fillStyle = rim; x.fillRect(tx - 6, by - 60, 56, 1); x.fillRect(tx - 2, by - 64, 48, 1);
  }
  function bamboo(x, bx, by, h, col, hi, r) {
    const w = 2 + ((r() * 2) | 0);
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    x.fillStyle = hi; x.fillRect(bx, by - h, 1, h);
    for (let y = by - 6; y > by - h; y -= 7 + ((r() * 4) | 0)) { x.fillStyle = hi; x.fillRect(bx - 1, y, w + 2, 1); }
    for (let k = 0; k < 4; k++) {
      const ly = by - h + k * 4 + ((r() * 6) | 0), dir = r() < 0.5 ? -1 : 1;
      x.fillStyle = col;
      for (let i = 0; i < 7; i++) x.fillRect(bx + dir * (i + 1), ly + (i >> 1), 2, 1);
    }
  }
  function house(x, bx, by, w, h, col, roofCol, lit, r) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    trap(x, bx + w / 2, by - h - 9, w * 0.7, w * 1.3, 10, roofCol);
    x.fillStyle = roofCol; x.fillRect(bx - 3, by - h + 1, w + 6, 2);
    if (lit) for (let i = 0; i < 2; i++) if (r() < 0.8) { const wx = bx + 4 + i * ((w - 12) | 0); x.fillStyle = lit; x.fillRect(wx, by - h + 5, 3, 4); winGlow(x, wx + 1, by - h + 7, lit); }
    x.fillStyle = col; x.fillRect(bx + (w >> 1) - 2, by - 8, 4, 8);
  }
  function burntHouse(x, bx, by, w, h, col, r) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    x.fillRect(bx - 2, by - h - 3, (w >> 1) + 2, 3);
    for (let i = 0; i < 5; i++) x.fillRect(bx + ((r() * w) | 0), by - h - 6 - ((r() * 8) | 0), 2, 8);
    x.clearRect(bx + (w >> 2), by - h, w >> 1, 2 + ((r() * 4) | 0));
  }
  function column(x, bx, by, h, w, col, cap) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    x.fillStyle = cap; x.fillRect(bx - 2, by - h - 3, w + 4, 3); x.fillRect(bx - 2, by - 2, w + 4, 2);
    x.fillStyle = cap; x.fillRect(bx + 1, by - h, 1, h);
  }
  function stalactite(x, bx, top, h, w, col) { trap(x, bx, top, w, 1, h, col); }
  function spire(x, bx, by, w, h, col, lit, flagCol, r) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    for (let i = 0; i < w; i += 4) x.fillRect(bx + i, by - h - 3, 3, 3);
    trap(x, bx + w / 2, by - h - 22, 1, w + 6, 19, col);
    x.fillRect(bx + (w >> 1), by - h - 30, 1, 8);
    x.fillStyle = flagCol; x.fillRect(bx + (w >> 1) + 1, by - h - 30, 6, 3);
    if (lit) for (let k = 0; k < 3; k++) { const wx = bx + 3 + ((k * (w - 8) / 2) | 0), wy = by - h + 6 + ((r() * 14) | 0); x.fillStyle = lit; x.fillRect(wx, wy, 2, 4); winGlow(x, wx + 1, wy + 2, lit); }
  }
  function castleWall(x, bx, by, w, h, col, lit, r) {
    x.fillStyle = col; x.fillRect(bx, by - h, w, h);
    for (let i = 0; i < w; i += 5) x.fillRect(bx + i, by - h - 4, 3, 4);
    for (let i = 6; i < w - 6; i += 14) if (r() < 0.7) { x.fillStyle = lit; x.fillRect(bx + i, by - h + 7, 2, 4); winGlow(x, bx + i + 1, by - h + 9, lit); x.fillStyle = col; }
  }
  function icespire(x, bx, by, h, col, hi) {
    trap(x, bx, by - h, 1, h * 0.28, h, col);
    x.fillStyle = hi; for (let i = 0; i < h; i += 2) x.fillRect(bx - ((i * 0.12) | 0), by - h + i, 1, 1);
  }
  function propLayer(f, draw, hz, a0, a1, bl) {
    const Lw = layerW(f), [c, x] = mk(Lw, DH + PAD);
    draw(x, Lw);
    return finish({ c, f }, hz, a0, a1, bl);
  }

  // 불꽃 (도트 불꽃 + 은은한 번짐)
  function flame(c, x, y, w, h, time, seed) {
    for (let i = 0; i < w; i++) {
      const k = 1 - Math.abs(i - (w - 1) / 2) / (w / 2) * 0.55;
      const hh = h * k * (0.6 + 0.4 * Math.sin(time * 13 + i * 1.7 + seed) * Math.sin(time * 7.3 + i * 0.9 + seed * 2));
      const px = Math.round(x - w / 2 + i);
      if (hh < 1) continue;
      c.fillStyle = '#d83a1c'; c.fillRect(px, Math.round(y - hh), 1, Math.round(hh));
      c.fillStyle = '#ff8a1c'; c.fillRect(px, Math.round(y - hh * 0.72), 1, Math.round(hh * 0.72));
      c.fillStyle = '#ffd24a'; c.fillRect(px, Math.round(y - hh * 0.45), 1, Math.round(hh * 0.45));
      if (hh > 4) { c.fillStyle = '#fff6c0'; c.fillRect(px, Math.round(y - hh * 0.2), 1, Math.round(hh * 0.2)); }
    }
  }

  // ── 땅: 그림 같은 질감. 선은 흐리게, 색은 부드럽게 ──
  function buildGround(o) {
    const top = HORIZON - 46, h = H - top + PAD, gw = world + PAD * 2;
    const [c, x] = mk(gw, h), r = rng(o.seed || 3), y0 = HORIZON - top;
    const g = x.createLinearGradient(0, y0, 0, h);
    g.addColorStop(0, o.far); g.addColorStop(1, o.near);
    x.fillStyle = g; x.fillRect(0, y0, gw, h - y0);
    // 큰 얼룩(빛 반사와 그늘) — 부드러운 원형 그라데이션
    for (let i = 0; i < gw / 40; i++) {
      const px = r() * gw, py = y0 + 4 + r() * (h - y0 - 4), rr = 14 + r() * 40, dark = r() < 0.5;
      x.save(); x.translate(px, py); x.scale(1, 0.32);
      const bg = x.createRadialGradient(0, 0, 0, 0, 0, rr);
      bg.addColorStop(0, dark ? 'rgba(0,0,0,0.16)' : rgba(o.hi, 0.12)); bg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = bg; x.fillRect(-rr, -rr, rr * 2, rr * 2); x.restore();
    }
    const style = o.style;
    if (style === 'cobble' || style === 'tiles' || style === 'planks' || style === 'carpet') {
      let y = y0, rowH = 4, ri = 0;
      while (y < h) {
        let px = -((r() * 20) | 0) - (ri & 1) * 8;
        const fade = Math.min(1, 0.4 + (y - y0) / 40);
        while (px < gw) {
          let w = Math.round(rowH * (2 + r() * 1.6));
          if (style === 'tiles' || style === 'carpet') w = rowH * 3;
          if (style === 'planks') w = Math.round(rowH * (6 + r() * 5));
          // 석판마다 살짝 다른 밝기
          const lv = (r() - 0.5) * 0.14;
          x.fillStyle = lv > 0 ? 'rgba(255,255,255,' + lv * 0.7 + ')' : 'rgba(0,0,0,' + (-lv * 1.1) + ')';
          x.fillRect(px, y, w, rowH);
          if (style === 'tiles' && (((px / w) | 0) + ri) % 2) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(px, y, w, rowH); }
          // 이음매: 아주 옅게
          x.fillStyle = rgba(o.seam, 0.2 * fade); x.fillRect(px, y + rowH - 1, w, 1); x.fillRect(px + w - 1, y, 1, rowH);
          x.fillStyle = rgba(o.hi, 0.07 * fade); x.fillRect(px, y, w - 1, 1);
          px += w;
        }
        y += rowH; rowH = Math.min(13, rowH + (ri % 2 === 0 ? 1 : 0)); ri++;
      }
    }
    if (style === 'dirt') { // 흙길: 자갈과 낙엽
      for (let i = 0; i < world * 0.8; i++) { x.fillStyle = o.spot[(r() * o.spot.length) | 0]; x.globalAlpha = 0.18 + r() * 0.3; x.fillRect((r() * gw) | 0, y0 + 3 + ((r() * (h - y0 - 3)) | 0), 1 + ((r() * 3) | 0), 1); }
      x.globalAlpha = 1;
    }
    if (style === 'snow') { // 눈: 푸른 그늘과 반짝임
      for (let i = 0; i < gw / 22; i++) {
        const px = r() * gw, py = y0 + 6 + r() * (h - y0 - 6), rr = 10 + r() * 30;
        x.save(); x.translate(px, py); x.scale(1, 0.28);
        const sg = x.createRadialGradient(0, 0, 0, 0, 0, rr); sg.addColorStop(0, 'rgba(120,150,200,0.28)'); sg.addColorStop(1, 'rgba(120,150,200,0)');
        x.fillStyle = sg; x.fillRect(-rr, -rr, rr * 2, rr * 2); x.restore();
      }
      for (let i = 0; i < world * 0.25; i++) { x.fillStyle = '#ffffff'; x.globalAlpha = 0.4 + r() * 0.5; x.fillRect((r() * gw) | 0, y0 + 6 + ((r() * (h - y0 - 6)) | 0), 1, 1); }
      x.globalAlpha = 1;
    }
    if (style === 'carpet') { // 붉은 카펫과 금실 테두리
      const cy0 = y0 + 12, cy1 = h - 4;
      const cg = x.createLinearGradient(0, cy0, 0, cy1); cg.addColorStop(0, '#5a0a1e'); cg.addColorStop(0.5, '#7a1028'); cg.addColorStop(1, '#6a0c22');
      x.fillStyle = cg; x.fillRect(0, cy0, gw, cy1 - cy0);
      for (let px = 0; px < gw; px += 18) for (let py = cy0 + 6; py < cy1 - 4; py += 12) { x.fillStyle = 'rgba(232,192,112,0.13)'; x.fillRect(px + 8, py, 2, 2); x.fillRect(px + 7, py + 1, 4, 0.5); }
      x.fillStyle = 'rgba(232,192,112,0.8)'; x.fillRect(0, cy0, gw, 1); x.fillRect(0, cy1 - 1, gw, 1);
      x.fillStyle = 'rgba(232,192,112,0.35)'; x.fillRect(0, cy0 + 3, gw, 1); x.fillRect(0, cy1 - 4, gw, 1);
    }
    // 멀리는 안개에 묻혀요 + 지평선과 부드럽게 이어져요
    const hz = x.createLinearGradient(0, y0, 0, y0 + 38);
    hz.addColorStop(0, rgba(o.haze, 0.4)); hz.addColorStop(1, rgba(o.haze, 0));
    x.fillStyle = hz; x.fillRect(0, y0, gw, 38);
    x.globalCompositeOperation = 'destination-out';
    const fg = x.createLinearGradient(0, y0 - 1, 0, y0 + 9); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fg; x.fillRect(0, y0 - 1, gw, 10);
    x.globalCompositeOperation = 'source-over';
    if (o.edge) { // 지평선의 풀·눈 가장자리를 은은하게
      for (let px = 0; px < gw; px++) { const gh = 1 + ((r() * 3) | 0); x.fillStyle = o.edge[(r() * o.edge.length) | 0]; x.globalAlpha = 0.45; x.fillRect(px, y0 - gh + 1, 1, gh); }
      x.globalAlpha = 1;
    }
    return { c, x, top, y0 };
  }

  function stoneLantern(gx, lx, by, col, flameCol) {
    gx.fillStyle = col;
    gx.fillRect(lx - 5, by - 5, 11, 5); gx.fillRect(lx - 2, by - 17, 5, 12); gx.fillRect(lx - 7, by - 21, 15, 5);
    gx.fillStyle = flameCol; gx.fillRect(lx - 3, by - 20, 7, 3);
    gx.fillStyle = '#fff1b0'; gx.fillRect(lx - 1, by - 20, 3, 2);
    trap(gx, lx, by - 27, 3, 17, 6, col);
  }
  function brazier(gx, bx, by, col) {
    gx.fillStyle = col; gx.fillRect(bx - 6, by - 4, 13, 3); gx.fillRect(bx - 1, by - 14, 3, 11); gx.fillRect(bx - 8, by - 18, 17, 4);
    gx.fillStyle = '#10051a'; gx.fillRect(bx - 7, by - 19, 15, 2);
  }
  function banner(gx, bx, by, poleCol, flag, mark, r) {
    gx.fillStyle = poleCol; gx.fillRect(bx, by - 52, 2, 52); gx.fillRect(bx - 2, by - 54, 6, 2);
    for (let i = 0; i < 18; i++) {
      const wy = Math.round(Math.sin(i * 0.7) * 1.2), hh = 22 - (i > 11 ? (i - 11) * 2 : 0) + ((r() * 3) | 0);
      gx.fillStyle = flag; gx.fillRect(bx + 2 + i, by - 50 + wy, 1, hh);
      if (i > 4 && i < 12) { gx.fillStyle = mark; gx.fillRect(bx + 2 + i, by - 42 + wy, 1, 4); }
    }
  }
  function placeGroundProps(g, spec, r) {
    const gx = g.x, y0 = g.y0, bY = y0 + 8, wx = cx => cx - PAD;
    (spec.lanterns || []).forEach(p => {
      const lx = Math.round(p * world) + PAD;
      stoneLantern(gx, lx, bY, spec.lanternCol || '#1e1228', spec.lanternFlame || '#ffb347');
      lights.push({ x: wx(lx), y: g.top + bY - 19, c: spec.lightCol || '#ff8a2a', r: 42, ph: r() * 6 });
    });
    (spec.braziers || []).forEach(p => {
      const bx = Math.round(p * world) + PAD;
      brazier(gx, bx, bY + 2, spec.brazierCol || '#2a1a30');
      fires.push({ x: wx(bx), y: g.top + bY - 18, w: 11, h: 15, seed: r() * 9 });
      lights.push({ x: wx(bx), y: g.top + bY - 24, c: '#ff7a1a', r: 54, ph: r() * 6 });
    });
    (spec.banners || []).forEach(p => banner(gx, Math.round(p * world) + PAD, y0 + 10, spec.bannerPole || '#1a0f22', spec.bannerCol || '#7a1230', spec.bannerMark || '#e8c070', r));
    for (let i = 0; i < (spec.spears || 0); i++) {
      const sx = 30 + (i + 0.5) * (world / spec.spears) + ((r() * 30) | 0), sy = y0 + 14 + ((r() * 46) | 0);
      const tilt = r() < 0.5 ? -1 : 1, len = 9 + ((r() * 8) | 0);
      for (let k = 0; k < len; k++) { gx.fillStyle = k > len - 3 ? '#8a8aa0' : (spec.shaft || '#2a1c30'); gx.fillRect(sx + Math.round(k * 0.18 * tilt), sy - k, 1, 1); }
    }
    for (let i = 0; i < (spec.tufts || 0); i++) {
      const gxp = (r() * world) | 0, gy = y0 + 6 + ((r() * 62) | 0);
      gx.fillStyle = spec.tuftCol || '#26364a'; gx.globalAlpha = 0.7; gx.fillRect(gxp, gy, 1, 3); gx.fillRect(gxp + 2, gy + 1, 1, 2); gx.fillRect(gxp - 2, gy + 1, 1, 2); gx.globalAlpha = 1;
    }
    (spec.mounds || []).forEach(p => { const mx = Math.round(p * world) + PAD; trap(gx, mx, y0 - 2, 4, 26, 7, '#e8f2fa'); trap(gx, mx + 3, y0 + 3, 2, 16, 3, '#b8d0e8'); });
    (spec.pillars || []).forEach(p => { const px = Math.round(p * world) + PAD; column(gx, px, y0 + 10, 40, 8, spec.pillarCol || '#2a1a3a', spec.pillarCap || '#5a4070'); });
    for (let i = 0; i < (spec.rubble || 0); i++) {
      const rx = (r() * world) | 0, ry = y0 + 8 + ((r() * 60) | 0);
      gx.fillStyle = spec.rubbleCol || '#1c1426'; gx.globalAlpha = 0.8; gx.fillRect(rx, ry, 3 + ((r() * 4) | 0), 2); gx.fillRect(rx + 1, ry - 1, 2, 1); gx.globalAlpha = 1;
    }
  }

  // ── 앞 풍경: 카메라보다 가까워서 초점이 나간 것처럼 흐려요 ──
  function buildFg(kind, cols) {
    const f = 1.3, Lw = layerWF(f), [c, x] = mk(Lw, H + PAD), r = rng(77);
    if (kind === 'grass' || kind === 'snow' || kind === 'rock') {
      for (let px = 0; px < Lw; px += 2) {
        const hgt = 3 + ((r() * (kind === 'rock' ? 5 : 9)) | 0) + (Math.sin(px * 0.05) > 0.4 ? 5 : 0);
        x.fillStyle = cols[(r() * cols.length) | 0]; x.fillRect(px, H + PAD - hgt, 2, hgt);
        if (kind === 'grass' && r() < 0.2) x.fillRect(px + 1, H + PAD - hgt - 3, 1, 3);
        if (kind === 'snow') { x.fillStyle = '#eaf4fc'; x.fillRect(px, H + PAD - hgt, 2, 1); }
      }
    }
    if (kind === 'bamboo') { for (let k = 0; k < Lw / 700; k++) bamboo(x, 20 + ((r() * (Lw - 40)) | 0), H + PAD + 4, 190, cols[0], cols[1], r); }
    if (kind === 'beams') {
      for (let k = 0; k < Lw / 160; k++) { const bx = 20 + ((r() * (Lw - 40)) | 0); x.fillStyle = cols[0]; x.fillRect(bx, 0, 3 + ((r() * 3) | 0), 20 + ((r() * 50) | 0)); }
      for (let px = 0; px < Lw; px += 2) { const hgt = 2 + ((r() * 7) | 0); x.fillStyle = cols[0]; x.fillRect(px, H + PAD - hgt, 2, hgt); }
    }
    if (kind === 'rock') { for (let k = 0; k < Lw / 90; k++) stalactite(x, 10 + ((r() * (Lw - 20)) | 0), 0, 14 + ((r() * 30) | 0), 6 + ((r() * 8) | 0), cols[0]); }
    if (kind === 'banners') {
      for (let k = 0; k < Lw / 220; k++) {
        const bx = 30 + ((r() * (Lw - 60)) | 0), bh = 40 + ((r() * 18) | 0);
        x.fillStyle = cols[0]; x.fillRect(bx, 0, 14, bh); x.fillStyle = cols[1]; x.fillRect(bx + 2, 4, 10, 1); x.fillRect(bx + 6, 6, 2, 12); trap(x, bx + 7, bh, 14, 1, 5, cols[0]);
      }
      for (let px = 0; px < Lw; px += 2) { const hgt = 2 + ((r() * 5) | 0); x.fillStyle = cols[0]; x.fillRect(px, H + PAD - hgt, 2, hgt); }
    }
    fgLayer = { c: blur(c, 0.9), f };
  }

  // ── 안개: 부드러운 덩어리 ──
  function buildFog(c0, c1) {
    fog = [];
    [c0, c1].forEach((col, n) => {
      const w = 640, h = 56, [c, x] = mk(w, h), r = rng(100 + n);
      for (let i = 0; i < 16; i++) {
        const bx = r() * w, by = 16 + r() * 26, rx = 50 + r() * 80, ry = 6 + r() * 11, a = 0.14 + r() * 0.14;
        for (const off of [-w, 0, w]) {
          x.save(); x.translate(bx + off, by); x.scale(1, ry / rx);
          const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
          x.fillStyle = g; x.fillRect(-rx, -rx, rx * 2, rx * 2); x.restore();
        }
      }
      fog.push(c);
    });
  }

  function vignette(color, a) {
    const [c, x] = mk(W, H);
    x.save(); x.translate(W / 2, H / 2); x.scale(1.45, 1);
    const g = x.createRadialGradient(0, 0, H * 0.3, 0, 0, H * 0.78);
    g.addColorStop(0, rgba(color, 0)); g.addColorStop(1, rgba(color, a));
    x.fillStyle = g; x.fillRect(-W, -H, W * 2, H * 2); x.restore();
    return c;
  }
  // 색감 보정: 위는 차갑고 어둡게, 아래는 따뜻하게
  function buildGrade(topCol, botCol) {
    const [c, x] = mk(8, H); const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, topCol); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, botCol);
    x.fillStyle = g; x.fillRect(0, 0, 8, H); gradeC = c;
  }

  // ═══════ 테마 ═══════
  const THEMES = {
    // 1. 황혼의 폐허
    ruins() {
      buildSky(['#150a30', '#2a1250', '#4a1a66', '#7a2470', '#b0326a', '#dc5a5c', '#f58f5a'],
        { horizon: { c: '#ff9a5a', a: 0.45 }, moon: { x: 238, y: 48, r: 21, c: '#fbeedd', sh: '#d6bfb0', cr: '#c4aa9e', halo: '#ffc8a8' }, clouds: { n: 5, col: '#c0507a', a: 0.22 } });
      const r = rng(5);
      layers = [];
      layers.push(finish(ridge(0.05, '#6a3a8a', '#b0507a', 96, 38, 11), '#e07a7a', 0.0, 0.4, 1.4));
      layers.push(finish(ridge(0.12, '#4a2468', '#8a3a72', 104, 30, 23), '#c0607a', 0.0, 0.4, 1.0));
      layers.push(propLayer(0.24, (x, Lw) => {
        for (let i = 0; i < 4; i++) pagoda(x, 90 + i * 250 + r() * 60, 114, 1.2 + r() * 0.5, 3 + ((r() * 3) | 0), '#2e1042', '#ffb04a');
        for (let i = 0; i < 12; i++) pine(x, 20 + i * 88 + r() * 50, 118 + r() * 6, 0.9 + r() * 0.5, '#281040');
      }, '#9a4a7a', 0.15, 0.55, 0.8));
      layers.push(propLayer(0.45, (x, Lw) => {
        const rr = rng(9);
        for (let i = 0; i < 9; i++) ruinWall(x, 10 + i * 100 + ((rr() * 40) | 0), 122, 40 + ((rr() * 40) | 0), 10 + ((rr() * 8) | 0), '#1c0a2c', rr);
        for (let i = 0; i < 16; i++) pine(x, 10 + i * 52 + rr() * 40, 124 + rr() * 3, 1.3 + rr() * 0.8, '#180828');
        torii(x, Math.round(Lw * 0.32), 126, '#240c30', '#7a2040');
      }, '#6a2a5a', 0.05, 0.4, 0.5));
      ground = buildGround({ style: 'cobble', far: '#5a3a6a', near: '#2c1a3a', hi: '#a080c0', seam: '#140a1e', haze: '#a05a8a', edge: ['#3a4a5a', '#2a3848'] });
      placeGroundProps(ground, { lanterns: [0.08, 0.38, 0.68, 0.92], banners: [0.19, 0.5, 0.8], spears: Math.round(world / 50), tufts: Math.round(world / 12), tuftCol: '#3a4a60' }, rng(3));
      buildFog('#c07aa8', '#e08aa0'); buildFg('grass', ['#0c0416', '#160a24']);
      buildGrade('rgba(20,10,80,0.28)', 'rgba(255,120,60,0.14)');
      theme = { amb: ['ember', 'petal'], vig: ['#080214', 0.75], rageTint: 1, rays: { x: 238, y: 48, c: '#ffc8a8' }, tone: { amb: '#8a3a9a', lit: '#ff9a5a' } };
    },
    // 2. 달빛 대나무 숲
    bamboo() {
      buildSky(['#04101c', '#07202e', '#0c3340', '#124a52', '#1c6460', '#3a8a78', '#7ab89a'],
        { seed: 3, horizon: { c: '#8affc0', a: 0.3 }, moon: { x: 86, y: 44, r: 19, c: '#eefff4', sh: '#bfe0cc', cr: '#a6ccb8', halo: '#b8ffe0' }, clouds: { n: 4, col: '#4aa898', a: 0.18 } });
      layers = [];
      layers.push(finish(ridge(0.05, '#1e5a60', '#3a8a82', 98, 34, 41), '#5ab8a0', 0.0, 0.4, 1.4));
      layers.push(finish(ridge(0.12, '#144650', '#2a7068', 106, 26, 43), '#3a9888', 0.0, 0.4, 1.0));
      layers.push(propLayer(0.22, (x, Lw) => {
        const r = rng(14);
        spread(Math.round(Lw / 28), Lw, r, 20).forEach(bx => bamboo(x, bx | 0, 122, 60 + ((r() * 50) | 0), '#0c3038', '#18505a', r));
        pagoda(x, Lw * 0.4, 116, 1.0, 3, '#0a2830', '#ffd860'); pagoda(x, Lw * 0.85, 116, 0.9, 2, '#0a2830', '#ffd860');
      }, '#2a8a78', 0.1, 0.5, 0.9));
      layers.push(propLayer(0.45, (x, Lw) => {
        const r = rng(15);
        spread(Math.round(Lw / 22), Lw, r, 16).forEach(bx => bamboo(x, bx | 0, 128, 70 + ((r() * 70) | 0), '#06202a', '#0e3a40', r));
      }, '#1a6a5a', 0.0, 0.35, 0.6));
      ground = buildGround({ style: 'dirt', far: '#2c6a56', near: '#16382c', hi: '#8ad8a8', seam: '#08201a', haze: '#58b098', spot: ['#0e2018', '#4a9a70', '#7a6a3a', '#3a5a3a'], edge: ['#1a5a44', '#2a7a5a'] });
      placeGroundProps(ground, { lanterns: [0.1, 0.4, 0.7, 0.95], lanternCol: '#10241e', lightCol: '#aaff7a', lanternFlame: '#d0ff8a', tufts: Math.round(world / 9), tuftCol: '#3a9a6a', rubble: 10, rubbleCol: '#10241e', spears: 8, shaft: '#2a3a28' }, rng(4));
      buildFog('#5ab8a0', '#9ae8c0'); buildFg('bamboo', ['#020c10', '#07181c']);
      buildGrade('rgba(0,40,70,0.3)', 'rgba(120,255,160,0.1)');
      theme = { amb: ['firefly', 'leaf'], vig: ['#02100e', 0.78], rageTint: 1, rays: { x: 86, y: 44, c: '#b8ffe0' }, tone: { amb: '#1a7a78', lit: '#8affc0' } };
    },
    // 3. 불타는 마을
    village() {
      buildSky(['#240808', '#4a1208', '#7a200a', '#b0360e', '#e0561a', '#ff8a2a', '#ffc060'],
        { seed: 9, stars: 0, span: 126, horizon: { c: '#ffb040', a: 0.5 }, clouds: { n: 12, col: '#3a0e08', a: 0.55 } });
      layers = [];
      layers.push(finish(ridge(0.05, '#5a1c0c', '#c05018', 100, 30, 51), '#ff9a3a', 0.0, 0.45, 1.4));
      layers.push(finish(ridge(0.12, '#3c1208', '#8a3010', 106, 24, 53), '#e07a28', 0.0, 0.45, 1.0));
      let fx1 = [], fx2 = [];
      const hl = propLayer(0.25, (x, Lw) => {
        const r = rng(21), hs = spread(8, Lw, r, 20);
        hs.forEach((bx, i) => { if (i % 3 === 1) burntHouse(x, bx | 0, 124, 34 + ((r() * 14) | 0), 20 + ((r() * 10) | 0), '#2a0e08', r); else house(x, bx | 0, 124, 34 + ((r() * 14) | 0), 20 + ((r() * 10) | 0), '#2e140a', '#1c0804', '#ffc050', r); });
        fx1 = hs.filter((_, i) => i % 3 === 1).map(b => ({ x: b + 16, y: 106, w: 14, h: 22 }));
      }, '#c0501a', 0.1, 0.5, 0.8);
      hl.fx = fx1; layers.push(hl);
      const hl2 = propLayer(0.45, (x, Lw) => {
        const r = rng(22), hs = spread(6, Lw, r, 30);
        hs.forEach((bx, i) => { if (i % 2) burntHouse(x, bx | 0, 130, 44, 34, '#1c0804', r); else house(x, bx | 0, 130, 44 + ((r() * 14) | 0), 34, '#220c06', '#120402', '#ffb040', r); });
        for (let i = 0; i < 8; i++) pine(x, 20 + i * (Lw / 8), 132, 1.5, '#120402');
        fx2 = hs.filter((_, i) => i % 2).map(b => ({ x: b + 22, y: 104, w: 18, h: 30 }));
      }, '#8a3010', 0.0, 0.35, 0.5);
      hl2.fx = fx2; layers.push(hl2);
      ground = buildGround({ style: 'planks', far: '#7a3a1c', near: '#3a1e12', hi: '#ffb070', seam: '#180a06', haze: '#e0701c', edge: ['#2a1208', '#3a1c0a'] });
      placeGroundProps(ground, { braziers: [0.12, 0.42, 0.72, 0.95], banners: [0.27, 0.58, 0.85], bannerCol: '#7a1c0a', spears: 14, rubble: 26, rubbleCol: '#1a0c06', tufts: 40, tuftCol: '#4a2c14' }, rng(5));
      buildFog('#c0501c', '#ff9a30'); buildFg('beams', ['#0a0402', '#100604']);
      buildGrade('rgba(60,0,0,0.3)', 'rgba(255,140,40,0.16)');
      theme = { amb: ['ash', 'ember'], vig: ['#180200', 0.72], rageTint: 0.6, tone: { amb: '#b04a10', lit: '#ffa040' } };
    },
    // 4. 눈보라 고개
    snow() {
      buildSky(['#0c1a3c', '#173060', '#264a84', '#3a6ea8', '#5a96c4', '#92bedc', '#cfe4f2'],
        { seed: 12, stars: 40, horizon: { c: '#e8f4ff', a: 0.35 }, moon: { x: 232, y: 40, r: 24, c: '#f8fcff', sh: '#d8e8f4', cr: '#bcd0e4', halo: '#d8ecff' }, clouds: { n: 6, col: '#a8c4e0', a: 0.3 } });
      layers = [];
      layers.push(finish(ridge(0.05, '#a8c4e0', '#cfe0f0', 92, 44, 61, '#ffffff'), '#e0eefa', 0.0, 0.5, 1.4));
      layers.push(finish(ridge(0.12, '#7898c0', '#a8c4e0', 102, 34, 63, '#f4faff'), '#d0e2f4', 0.0, 0.45, 1.0));
      layers.push(propLayer(0.24, (x, Lw) => {
        const r = rng(24); spread(Math.round(Lw / 70), Lw, r, 30).forEach(bx => icespire(x, bx | 0, 122, 30 + ((r() * 40) | 0), '#4a6a98', '#cfe8fa'));
        spread(Math.round(Lw / 40), Lw, r, 20).forEach(bx => pine(x, bx | 0, 120 + ((r() * 4) | 0), 0.8 + r() * 0.5, '#2c4468', '#eaf6ff'));
      }, '#b8d4ec', 0.2, 0.6, 0.8));
      layers.push(propLayer(0.45, (x, Lw) => {
        const r = rng(25); spread(Math.round(Lw / 34), Lw, r, 16).forEach(bx => pine(x, bx | 0, 126 + ((r() * 4) | 0), 1.3 + r() * 0.8, '#1c3252', '#f0f8ff'));
        pagoda(x, Lw * 0.55, 124, 1.5, 3, '#1c3050', '#ffc060');
      }, '#98b8d8', 0.05, 0.4, 0.5));
      ground = buildGround({ style: 'snow', far: '#8aa2c8', near: '#5a76a4', hi: '#ffffff', seam: '#4a6490', haze: '#b8cce8', edge: ['#f6fbff', '#e4f0fa'] });
      placeGroundProps(ground, { lanterns: [0.15, 0.55, 0.9], lanternCol: '#34466a', lightCol: '#ffd890', lanternFlame: '#ffd890', mounds: [0.07, 0.3, 0.5, 0.78], rubble: 22, rubbleCol: '#8aa4c4', spears: 8, shaft: '#5a6a88', tufts: 30, tuftCol: '#a0b8d4' }, rng(6));
      buildFog('#b8d0ec', '#e0eefa'); buildFg('snow', ['#d0e2f2', '#b8d0e8']);
      buildGrade('rgba(10,30,100,0.26)', 'rgba(255,230,200,0.1)');
      theme = { amb: ['snow', 'snow', 'wind'], vig: ['#081428', 0.66], rageTint: 1, rays: { x: 232, y: 40, c: '#d8ecff' }, tone: { amb: '#4a6ab8', lit: '#ffe0a0' } };
    },
    // 5. 지하 사원
    temple() {
      buildSky(['#0a0414', '#140a26', '#201040', '#341a5c', '#4c2678', '#6a3490', '#8a4aa0'],
        { seed: 5, stars: 0, span: 140, horizon: { c: '#c07aff', a: 0.28 } });
      layers = [];
      layers.push(finish(ridge(0.05, '#3a1c60', '#6a3a8a', 108, 30, 71), '#8a4ab0', 0.0, 0.4, 1.4));
      layers.push(propLayer(0.15, (x, Lw) => { const r = rng(31); spread(Math.round(Lw / 24), Lw, r, 10).forEach(bx => stalactite(x, bx | 0, 0, 20 + ((r() * 40) | 0), 8 + ((r() * 8) | 0), '#1a0c2c')); }, '#5a2a80', 0.1, 0.4, 1.0));
      layers.push(propLayer(0.28, (x, Lw) => {
        const r = rng(32); spread(Math.round(Lw / 90), Lw, r, 20).forEach(bx => column(x, bx | 0, 124, 70 + ((r() * 14) | 0), 12, '#26143e', '#5a3888'));
        pagoda(x, Lw * 0.5, 118, 1.6, 4, '#1c0e30', '#ffd860');
        spread(Math.round(Lw / 70), Lw, r, 30).forEach(bx => {
          const ly = 22 + ((r() * 40) | 0), px = bx | 0;
          x.fillStyle = '#3a2a50'; x.fillRect(px, 0, 1, ly);
          x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.6; Assets.glowAt(x, '#ff8a2a', px - 18, ly - 14, 36, 36); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
          x.fillStyle = '#8a2038'; x.fillRect(px - 3, ly, 7, 9); x.fillStyle = '#ffb040'; x.fillRect(px - 2, ly + 2, 5, 5); x.fillStyle = '#fff1b0'; x.fillRect(px - 1, ly + 3, 3, 3);
          x.fillStyle = '#3a2a50'; x.fillRect(px - 4, ly - 1, 9, 2); x.fillRect(px - 4, ly + 9, 9, 2);
        });
      }, '#6a3a90', 0.08, 0.4, 0.8));
      layers.push(propLayer(0.5, (x, Lw) => {
        const r = rng(33); spread(Math.round(Lw / 120), Lw, r, 30).forEach(bx => column(x, bx | 0, 132, 100, 16, '#16092a', '#3a2262'));
        spread(Math.round(Lw / 60), Lw, r, 20).forEach(bx => stalactite(x, bx | 0, 0, 16 + ((r() * 26) | 0), 7, '#0e0620'));
      }, '#3a1e5a', 0.0, 0.3, 0.5));
      ground = buildGround({ style: 'tiles', far: '#5a3a80', near: '#2a1844', hi: '#b890f0', seam: '#10081e', haze: '#8a5ab8', edge: ['#2c1648', '#38205a'] });
      placeGroundProps(ground, { braziers: [0.1, 0.3, 0.5, 0.7, 0.9], pillars: [0.2, 0.6], banners: [0.4, 0.8], bannerCol: '#5a2080', bannerMark: '#ffd860', rubble: 20, rubbleCol: '#160a2a' }, rng(7));
      buildFog('#8a5ab8', '#c08af0'); buildFg('rock', ['#060210', '#0c0618']);
      buildGrade('rgba(40,0,80,0.3)', 'rgba(255,160,80,0.1)');
      theme = { amb: ['spark', 'dust'], vig: ['#080214', 0.78], rageTint: 1, tone: { amb: '#6a2ab0', lit: '#ffb060' } };
    },
    // 6. 혈월의 성
    castle() {
      buildSky(['#14040c', '#2c0818', '#4c0c26', '#78143a', '#a41e44', '#cc3a48', '#f06a4a'],
        { seed: 8, stars: 20, horizon: { c: '#ff8a50', a: 0.45 }, moon: { x: 160, y: 62, r: 34, c: '#e8402e', sh: '#b82418', cr: '#9a1810', halo: '#ff6a4a' }, clouds: { n: 6, col: '#3a0a18', a: 0.5 } });
      layers = [];
      layers.push(finish(ridge(0.05, '#4a1226', '#8a2a40', 100, 36, 81), '#d04a50', 0.0, 0.45, 1.4));
      layers.push(finish(ridge(0.12, '#32081a', '#661a30', 108, 26, 83), '#b03a48', 0.0, 0.4, 1.0));
      layers.push(propLayer(0.24, (x, Lw) => {
        const r = rng(41); spread(Math.round(Lw / 120), Lw, r, 30).forEach(bx => spire(x, bx | 0, 124, 26 + ((r() * 12) | 0), 40 + ((r() * 30) | 0), '#220612', '#ffc050', '#c01c34', r));
        castleWall(x, 0, 126, Lw, 14, '#220612', '#ffc050', r);
      }, '#8a2a40', 0.1, 0.5, 0.8));
      layers.push(propLayer(0.45, (x, Lw) => {
        const r = rng(42); spread(Math.round(Lw / 160), Lw, r, 40).forEach(bx => spire(x, bx | 0, 134, 38, 66 + ((r() * 20) | 0), '#14040c', '#ffb040', '#d41c3a', r));
        castleWall(x, 0, 134, Lw, 22, '#14040c', '#ff9a38', r);
      }, '#5a1428', 0.0, 0.35, 0.5));
      ground = buildGround({ style: 'carpet', far: '#4a2434', near: '#26101c', hi: '#d08a9a', seam: '#0e0408', haze: '#b0304a', edge: ['#2a1220', '#3a1a2c'] });
      placeGroundProps(ground, { braziers: [0.08, 0.28, 0.48, 0.68, 0.88], pillars: [0.18, 0.58], pillarCol: '#38182a', pillarCap: '#8a3a50', banners: [0.38, 0.78], bannerCol: '#b01430', rubble: 14, rubbleCol: '#1a0810' }, rng(8));
      buildFog('#b0304a', '#e0506a'); buildFg('banners', ['#0c0208', '#c81c3a']);
      buildGrade('rgba(60,0,30,0.3)', 'rgba(255,100,60,0.14)');
      theme = { amb: ['ember', 'spark'], vig: ['#140004', 0.76], rageTint: 0.5, rays: { x: 160, y: 62, c: '#ff6a4a' }, tone: { amb: '#9a1a3a', lit: '#ff7a4a' } };
    }
  };

  function build(id, worldW) {
    world = worldW || 1120;
    lights.length = 0; fires.length = 0;
    THEMES[id]();
    if (theme.tone) Assets.setLighting(theme.tone.amb, theme.tone.lit);
    vigDark = vignette(theme.vig[0], theme.vig[1]); vigRed = vignette('#dc140a', 0.85);
  }

  // ── 그리기 ──
  function drawBack(c, cam, time) {
    const prog = world > W ? Math.max(0, Math.min(1, cam / (world - W))) : 0;
    const smooth = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    // 하늘 (아주 조금만 움직여요)
    c.drawImage(sky, Math.round(-PAD * SC - prog * 8), Math.round(-PAD * SC), Math.round(sky.width * SC), Math.round(sky.height * SC));
    c.fillStyle = '#fff';
    for (const st of stars) {
      const tw = Math.sin(time * 2 + st.p);
      c.globalAlpha = Math.max(0, 0.3 + 0.55 * (tw * 0.5 + 0.5) * (0.4 + st.b));
      c.fillRect(Math.round((st.x - PAD) * SC - prog * 8), Math.round((st.y - PAD) * SC), 1, 1);
    }
    c.globalAlpha = 1;
    // 먼 풍경 층: 멀수록 천천히 움직여요
    for (const L of layers) {
      const contentW = (L.c.width - PAD * 2) * SC, travel = Math.max(0, contentW - W);
      const ox = -(PAD * SC + prog * travel), oy = (-PAD + 4) * SC;
      c.drawImage(L.c, Math.round(ox), Math.round(oy), Math.round(L.c.width * SC), Math.round(L.c.height * SC));
      if (L.fx) { c.imageSmoothingEnabled = false; for (const f of L.fx) flame(c, f.x * SC + ox, (f.y - PAD + 4 + 6) * SC, Math.round(f.w * SC * 0.8), Math.round(f.h * SC * 0.8), time, f.x); c.imageSmoothingEnabled = true; }
    }
    c.imageSmoothingEnabled = smooth;
    // 달빛 줄기
    if (theme && theme.rays) {
      const r = theme.rays;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const ang = -0.42 + i * 0.26 + Math.sin(time * 0.35 + i * 1.7) * 0.025, len = H * 1.25;
        const x0 = r.x * SC - prog * 8, y0 = r.y * SC, dx = Math.sin(ang) * len, dy = Math.cos(ang) * len, w0 = 5 * SC, w1 = (34 + i * 12) * SC;
        const g = c.createLinearGradient(x0, y0, x0 + dx, y0 + dy);
        g.addColorStop(0, rgba(r.c, 0.09)); g.addColorStop(0.6, rgba(r.c, 0.035)); g.addColorStop(1, rgba(r.c, 0));
        c.fillStyle = g; c.beginPath(); c.moveTo(x0 - w0, y0); c.lineTo(x0 + w0, y0); c.lineTo(x0 + dx + w1, y0 + dy); c.lineTo(x0 + dx - w1, y0 + dy); c.closePath(); c.fill();
      }
      // 달에서 가로로 번지는 렌즈 빛줄기
      const mx = r.x * SC - prog * 8, my = r.y * SC, lg = c.createLinearGradient(mx - 150 * SC, my, mx + 150 * SC, my);
      lg.addColorStop(0, rgba(r.c, 0)); lg.addColorStop(0.5, rgba(r.c, 0.2)); lg.addColorStop(1, rgba(r.c, 0));
      c.fillStyle = lg; c.fillRect(mx - 150 * SC, my - 1.3 * SC, 300 * SC, 2.6 * SC);
      c.restore();
    }
    drawFog(c, cam, time, 0, HORIZON - 24, 0.5, 5);
    c.drawImage(ground.c, Math.round(-PAD - cam), ground.top);
  }
  function drawFog(c, cam, time, idx, y, a, speed) {
    const f = fog[idx]; c.globalAlpha = a;
    const off = Math.round((time * speed + cam * 0.35) % 640);
    for (let x = -off; x < W + 8; x += 640) c.drawImage(f, x, y);
    c.globalAlpha = 1;
  }
  function drawLights(c, cam, time) {
    for (const f of fires) { c.globalAlpha = 1; flame(c, f.x, f.y + 2, f.w, f.h, time, f.seed); }
    c.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const fl = 0.75 + 0.25 * Math.sin(time * 9 + l.ph) * Math.sin(time * 5.3 + l.ph * 2), r = l.r + fl * 6;
      c.globalAlpha = 0.55 * fl; Assets.glowAt(c, l.c, Math.round(l.x - r), Math.round(l.y - r), Math.round(r * 2), Math.round(r * 2));
      c.globalAlpha = 0.28 * fl; Assets.glowAt(c, l.c, Math.round(l.x - 46), Math.round(l.y + 10), 92, 34);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function drawFront(c, cam, time) {
    drawFog(c, cam, time, 1, H - 34, 0.4, 14);
    c.drawImage(fgLayer.c, Math.round(-PAD - cam * fgLayer.f), -PAD + 3);
  }
  function drawVig(c, red, dark) {
    if (dark > 0) { c.globalAlpha = dark; c.drawImage(vigDark, 0, 0); }
    if (red > 0) { c.globalAlpha = Math.min(1, red); c.drawImage(vigRed, 0, 0); }
    c.globalAlpha = 1;
  }
  function drawGrade(c) {
    if (!gradeC) return;
    c.globalAlpha = 1; c.drawImage(gradeC, 0, 0, W, H);
  }

  // 이 자리에 불빛이 얼마나 닿는지(0~1): 캐릭터를 따뜻하게 물들일 때 써요
  function lightAt(x, y) {
    let v = 0;
    for (const l of lights) { const d = Math.hypot(l.x - x, (l.y - y) * 1.3); if (d < l.r * 1.3) v += 1 - d / (l.r * 1.3); }
    for (const f of fires) { const d = Math.hypot(f.x - x, (f.y - y) * 1.3); if (d < 70) v += 1 - d / 70; }
    return Math.min(1, v);
  }
  return { build, drawBack, drawFront, drawLights, drawVig, drawGrade, flame, lightAt, theme: () => theme, HORIZON, PAD };
})();
