'use strict';
// 보스방 배경 — 코드로 그린 도트 풍경 (여러 겹이 다른 속도로 움직여 깊이감을 줘요)
const Arenas = (() => {
  // 배경 그림은 세로 270칸 크기로 그리고, 화면 아래쪽에 맞춰 OFF 만큼 내려서 붙여요
  const W = CFG.W, H = 270, SH = CFG.H, OFF = CFG.H - 270;
  const GY = () => CFG.GROUND;
  const TOP = 24; // 땅 그림은 땅보다 24칸 위부터 시작 (난간 같은 장식용)

  // ───── 그림 도구 ─────
  // 하늘: 점 없이 매끄러운 그라데이션
  function sky(w, h, stops) {
    // 위쪽에 OFF 만큼 여유를 두고, 그 위로 빛무리가 번져도 잘리지 않게 해요 (그리기 좌표는 그대로)
    const cv = PX.canvas(w, h + OFF), c = cv.getContext('2d');
    const g = c.createLinearGradient(0, OFF, 0, OFF + h);
    for (const st of stops) g.addColorStop(st[0], st[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, h + OFF);
    c.translate(0, OFF);
    return cv;
  }
  // 부드럽게 퍼지는 빛무리
  function halo(c, x, y, r0, r1, col, maxA = 0.8) {
    const g = c.createRadialGradient(x, y, r0 * 0.5, x, y, r1);
    g.addColorStop(0, U.rgba(col, maxA));
    g.addColorStop(0.3, U.rgba(col, maxA * 0.5));
    g.addColorStop(0.65, U.rgba(col, maxA * 0.16));
    g.addColorStop(1, U.rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
  }
  // 멀리 있는 풍경일수록 아래쪽을 안개 색으로 흐리게 (깊이감)
  function haze(cv, col, aTop, aBot, y0 = 0, y1 = cv.height) {
    const c = cv.getContext('2d');
    c.save(); c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, U.rgba(col, aTop)); g.addColorStop(1, U.rgba(col, aBot));
    c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    c.restore();
  }
  // 달: 둥근 입체감 + 큼직한 분화구 몇 개 (잔점 없음)
  function moon(c, x, y, r, col, shade, rng) {
    PX.circle(c, x, y, r, col);
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.25, x, y, r * 1.05);
    g.addColorStop(0, U.rgba(shade, 0)); g.addColorStop(1, U.rgba(shade, 0.8));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    const n = 3 + Math.floor(r / 14);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, d = rng() * r * 0.6;
      PX.circle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, rng.range(r * 0.1, r * 0.2), U.rgba(shade, 0.45));
    }
    c.restore();
  }
  // 별: 개수를 줄이고 조금 더 또렷하게
  function stars(c, w, h, n, rng, cols = ['#ffffff', '#c8d0ff', '#ffe8c0']) {
    n = Math.ceil(n * 0.3);
    for (let i = 0; i < n; i++) {
      const x = rng.int(0, w), y = Math.floor(Math.pow(rng(), 1.6) * h);
      const big = rng() < 0.18;
      c.fillStyle = cols[rng.int(0, cols.length - 1)];
      c.globalAlpha = big ? 0.95 : rng.range(0.45, 0.85);
      c.fillRect(x, y, big ? 2 : 1, big ? 2 : 1);
      if (rng() < 0.06) { c.fillRect(x - 2, y, 5, 1); c.fillRect(x, y - 2, 1, 5); }
    }
    c.globalAlpha = 1;
  }
  // 뾰족한 산 높이 배열
  function heights(w, base, amp, rng, oct) {
    const ph = oct.map(() => rng() * 100), hs = new Array(w);
    for (let x = 0; x < w; x++) {
      let v = 0;
      oct.forEach(([f, a], i) => { v += (1 - Math.abs(Math.sin(x * f + ph[i]))) * a; });
      hs[x] = Math.round(base - v * amp);
    }
    return hs;
  }
  function fillCols(c, hs, h, col, rim, snow) {
    for (let x = 0; x < hs.length; x++) {
      c.fillStyle = col; c.fillRect(x, hs[x], 1, h - hs[x]);
      if (rim) {
        c.fillStyle = rim;
        const lit = x > 0 && hs[x] <= hs[x - 1];
        c.fillRect(x, hs[x], 1, lit ? 3 : 2);
      }
      if (snow && hs[x] < snow.line) {
        c.fillStyle = snow.col;
        const depth = Math.min(14, Math.round((snow.line - hs[x]) * 0.45));
        c.fillRect(x, hs[x], 1, depth);
        const d1 = Math.round(depth * 0.55);
        c.fillStyle = snow.shade; c.fillRect(x, hs[x] + d1, 1, depth - d1);
      }
    }
  }
  function clouds(c, w, y0, y1, n, rng, dark, lit) {
    n = Math.max(2, Math.round(n * 0.6));
    for (let i = 0; i < n; i++) {
      const cx = rng.int(-40, w + 40), cy = rng.int(y0, y1), len = rng.int(70, 190), th = rng.int(3, 7);
      const blobs = [];
      for (let k = 0; k < 5; k++) blobs.push({ x: cx + rng.int(-len / 2, len / 2), y: cy + rng.int(-th, 0), r: rng.range(th, th * 2.2) });
      c.globalAlpha = 0.55;
      for (const b of blobs) PX.ellipse(c, b.x, b.y + 3, b.r * 3.2, b.r, lit);
      c.globalAlpha = 1;
      for (const b of blobs) PX.ellipse(c, b.x, b.y, b.r * 3.2, b.r, dark);
    }
  }
  function arch(c, x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y + w / 2, w, h - w / 2);
    PX.circle(c, x + w / 2, y + w / 2, w / 2, col);
  }
  // 성벽 실루엣
  function castle(c, w, baseY, rng, pal, opt = {}) {
    const top = new Array(w).fill(baseY);
    let x = 0;
    const towers = [];
    while (x < w) {
      const seg = rng.int(50, 110), wt = baseY + rng.int(-8, 8);
      for (let i = x; i < Math.min(w, x + seg); i++) {
        top[i] = wt + (((i - x) % 8) < 4 ? -4 : 0);
      }
      // 무너진 틈
      if (rng() < 0.45) {
        const gx = x + rng.int(10, seg - 20), gw = rng.int(8, 22), gd = rng.int(8, 26);
        for (let i = gx; i < Math.min(w, gx + gw); i++) top[i] = wt + Math.round(gd * Math.sin((i - gx) / gw * Math.PI)) + rng.int(0, 3);
      }
      if (rng() < 0.6) towers.push({ x: x + seg - rng.int(6, 14), w: rng.int(16, 28), h: rng.int(28, 70), roof: rng() < 0.5 });
      x += seg;
    }
    for (const t of towers) for (let i = t.x; i < Math.min(w, t.x + t.w); i++) {
      if (i < 0) continue;
      let ty = baseY - t.h;
      if (!t.roof && ((i - t.x) % 6) < 3) ty -= 4;
      top[i] = Math.min(top[i], ty);
    }
    fillCols(c, top, H, pal.wall, pal.rim);
    for (const t of towers) {
      if (t.roof) {
        const cx = t.x + t.w / 2, ty = baseY - t.h;
        PX.poly(c, [t.x - 3, ty + 1, cx, ty - t.w * 1.1, t.x + t.w + 3, ty + 1], pal.roof || pal.wall);
        PX.line(c, cx, ty - t.w * 1.1, t.x + t.w + 3, ty + 1, pal.rim);
      }
      // 창문
      for (let k = 0; k < 2; k++) {
        const wy = baseY - t.h + 12 + k * 24;
        if (wy > baseY + 10) break;
        if (rng() < 0.6) {
          const isLit = rng() < (opt.lit || 0.4);
          arch(c, t.x + t.w / 2 - 3, wy, 6, 10, isLit ? pal.win : '#000000');
          if (isLit) halo(c, t.x + t.w / 2, wy + 6, 3, 18, pal.win, 0.3);
        }
      }
    }
    // 성벽 창
    for (let i = 0; i < w; i += rng.int(40, 90)) {
      if (top[i] < baseY + 4 && rng() < 0.6) {
        const isLit = rng() < (opt.lit || 0.4);
        arch(c, i, top[i] + 10, 5, 9, isLit ? pal.win : pal.dark || '#000');
        if (isLit) halo(c, i + 2, top[i] + 15, 2, 16, pal.win, 0.28);
      }
    }
    return top;
  }
  function deadTree(c, x, y, h, col, rng, spread = 1) {
    const branch = (bx, by, ang, len, th) => {
      if (len < 6 || th < 1) return;
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      PX.line(c, bx, by, ex, ey, col, Math.max(1, Math.round(th)));
      const n = rng() < 0.6 ? 2 : 1;
      for (let i = 0; i < n; i++) branch(ex, ey, ang + rng.range(-0.8, 0.8) * spread, len * rng.range(0.55, 0.8), th * 0.7);
    };
    branch(x, y, -Math.PI / 2 + rng.range(-0.15, 0.15), h * 0.45, Math.max(1, h / 14));
    PX.poly(c, [x - h / 12, y, x + h / 12, y, x + h / 6, y + 3, x - h / 6, y + 3], col);
  }
  function ground(w, style, pal, rng) {
    const gh = SH - GY() + TOP;
    const cv = PX.canvas(w, gh), c = cv.getContext('2d');
    const y0 = TOP;
    c.fillStyle = pal.base; c.fillRect(0, y0, w, gh - y0);
    if (style === 'cobble' || style === 'slab' || style === 'tile') {
      const rowsH = style === 'tile' ? [10, 10, 10, 10, 10] : [9, 11, 13, 14, 14];
      let y = y0 + 2, row = 0;
      while (y < gh) {
        const rh = rowsH[Math.min(row, rowsH.length - 1)];
        let x = -rng.int(0, 16);
        while (x < w) {
          const sw = style === 'tile' ? 24 : style === 'slab' ? rng.int(28, 46) : rng.int(18, 32);
          let col = pal.stones[rng.int(0, pal.stones.length - 1)];
          if (style === 'tile') col = ((Math.floor((x + 48) / 24) + row) % 2) ? pal.stones[0] : pal.stones[1];
          c.fillStyle = col; c.fillRect(x + 1, y + 1, sw - 1, rh - 1);
          c.fillStyle = pal.hi; c.fillRect(x + 1, y + 1, sw - 2, 1);
          c.fillStyle = pal.mortar; c.fillRect(x, y, 1, rh); c.fillRect(x, y + rh, sw, 1);
          x += sw;
        }
        y += rh; row++;
      }
      if (style === 'tile') {
        // 매끈한 바닥에 비친 부드러운 빛
        const sg = c.createLinearGradient(0, y0, 0, y0 + 26);
        sg.addColorStop(0, U.rgba(pal.shine, 0.16)); sg.addColorStop(1, U.rgba(pal.shine, 0));
        c.fillStyle = sg; c.fillRect(0, y0, w, 26);
      }
      c.fillStyle = pal.top; c.fillRect(0, y0, w, 2);
      c.fillStyle = pal.hi; c.fillRect(0, y0, w, 1);
    } else if (style === 'snow') {
      for (let x = 0; x < w; x++) {
        const sd = 5 + Math.round(Math.sin(x * 0.05) * 1.5 + Math.sin(x * 0.13) * 1.2);
        c.fillStyle = pal.snow; c.fillRect(x, y0, 1, sd);
        c.fillStyle = pal.snowShade; c.fillRect(x, y0 + sd, 1, 3);
      }
      for (let i = 0; i < w / 45; i++) { c.fillStyle = pal.stones[rng.int(0, pal.stones.length - 1)]; c.fillRect(rng.int(0, w), rng.int(y0 + 12, gh - 4), rng.int(8, 18), rng.int(2, 4)); }
    } else if (style === 'mud') {
      for (let i = 0; i < w / 28; i++) { c.fillStyle = pal.stones[rng.int(0, pal.stones.length - 1)]; c.fillRect(rng.int(0, w), rng.int(y0 + 4, gh - 4), rng.int(10, 24), rng.int(2, 4)); }
      // 물웅덩이
      for (let i = 0; i < 7; i++) {
        const px = rng.int(0, w), pw = rng.int(34, 80), py = y0 + rng.int(6, 22);
        PX.ellipse(c, px, py, pw / 2, rng.int(3, 4), pal.water);
        c.fillStyle = pal.waterHi; c.fillRect(px - pw / 4, py - 1, pw / 2, 1);
      }
      c.fillStyle = pal.top; c.fillRect(0, y0, w, 2);
      for (let x = 0; x < w; x += rng.int(12, 26)) PX.poly(c, [x - 3, y0, x, y0 - rng.int(3, 6), x + 3, y0], pal.moss);
    }
    // 아래로 갈수록 매끄럽게 어두워짐 (점 없이)
    const dg = c.createLinearGradient(0, y0 + 4, 0, gh);
    dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,0.78)');
    c.fillStyle = dg; c.fillRect(0, y0 + 4, w, gh - y0 - 4);
    return cv;
  }
  function layerW(par, w) { return Math.ceil(W + (w - W) * par) + 8; }

  // 가장 앞쪽 전경: 화면 아래 가장자리에 흐릿한 실루엣 (카메라보다 빨리 움직여 깊이감을 줘요)
  const canBlur = (() => { try { const c = PX.canvas(2, 2).getContext('2d'); c.filter = 'blur(1px)'; return c.filter === 'blur(1px)'; } catch (e) { return false; } })();
  function fgLayer(w, pal, seed) {
    const rng = U.rng(seed), cv = PX.canvas(Math.ceil(W + (w - W) * 1.4) + 60, SH), c = cv.getContext('2d');
    for (let x = rng.int(-20, 80); x < cv.width; x += rng.int(170, 340)) {
      if (rng() < 0.5) {
        // 바위 덩어리
        const rw = rng.int(26, 48), rh = rng.int(18, 34);
        PX.ellipse(c, x, SH + 4, rw, rh, pal.rock);
        PX.ellipse(c, x + rw * 0.6, SH + 8, rw * 0.6, rh * 0.7, pal.rock);
        if (pal.cap) { PX.ellipse(c, x - 4, SH + 4 - rh + 4, rw * 0.7, 4, pal.cap); }
      }
      // 풀 덤불
      const n = rng.int(4, 8);
      for (let k = 0; k < n; k++) {
        const bx = x + rng.int(-30, 40), bh = rng.int(18, 46), lean = rng.int(-8, 8);
        PX.poly(c, [bx - 3, SH, bx + 3, SH, bx + lean, SH - bh], pal.grass);
      }
    }
    return cv;
  }

  // ───── 공용 동작 ─────
  function make(o) {
    const a = Object.assign({ phase: 1, t: 0, weather: [], extraLights: [] }, o);
    a.drawBack = function (ctx, t) {
      R.screen();
      const sx = Math.round(R.cam.sx), sy = Math.round(R.cam.sy * 0.5);
      if (!this.topCol) { const d = this.layers[0].cv.getContext('2d').getImageData(0, 0, 1, 1).data; this.topCol = `rgb(${d[0]},${d[1]},${d[2]})`; }
      ctx.fillStyle = this.topCol; ctx.fillRect(0, 0, W, OFF + 2);
      for (const L of this.layers) ctx.drawImage(L.cv, Math.round(-R.cam.x * L.par) + sx, (L.y == null ? OFF : L.y) + sy);
      if (this.back) this.back(ctx, R.gctx, t);
      R.world();
      ctx.drawImage(this.ground, 0, GY() - TOP);
      if (this.backWorld) this.backWorld(ctx, R.gctx, t);
    };
    a.drawFront = function (ctx, g, t) {
      if (this.front) this.front(ctx, g, t);
      if (this.fg) {
        R.screen();
        ctx.save();
        if (canBlur) ctx.filter = 'blur(1.6px)';
        ctx.drawImage(this.fg, Math.round(-R.cam.x * 1.4) - 30, 0);
        ctx.restore();
        R.world();
      }
    };
    a.addLights = function (t) {
      for (const L of this.lights || []) {
        const f = L.flick ? 0.85 + Math.sin(t * 0.3 + L.x) * 0.06 + Math.random() * 0.09 : 1;
        R.addLight(L.x, L.y, L.r * f, L.col, L.a == null ? 0.9 : L.a);
      }
    };
    a.ambientNow = function () { return this.phase >= 2 && this.ambient2 ? this.ambient2 : this.ambient; };
    return a;
  }
  // 불붙은 화로
  function brazier(ctx, g, x, t, col = '#ff9a3a') {
    const y = GY();
    PX.rect(ctx, x - 2, y - 14, 4, 14, '#2a1e1e');
    PX.rect(ctx, x - 1, y - 14, 1, 14, '#4a3632');
    PX.poly(ctx, [x - 8, y - 20, x + 8, y - 20, x + 5, y - 13, x - 5, y - 13], '#3a2a26');
    PX.rect(ctx, x - 8, y - 20, 16, 1, '#6a4a3a');
    // 겹친 물방울 모양 불꽃 (바깥 주황 → 노랑 → 하얀 속)
    const fl = Math.sin(t * 0.37) * 1.2 + Math.sin(t * 0.91) * 0.8, sway = Math.sin(t * 0.13) * 1.5;
    const flame = (c2, s, colr) => PX.poly(c2, [x - 7 * s, y - 20, x - 5 * s, y - 24 - 4 * s, x + sway * s, y - 22 - (14 + fl) * s, x + 5 * s, y - 24 - 4 * s, x + 7 * s, y - 20], colr);
    flame(ctx, 1, '#e0501a'); flame(ctx, 0.72, col); flame(ctx, 0.45, '#ffe080'); flame(ctx, 0.22, '#fffbe8');
    flame(g, 0.9, col); PX.circle(g, x, y - 26, 9, '#ff9a3a');
    if (Math.random() < 0.25) FX.embers(x, y - 26, 1, '#ffc060', '#ff4010', 4);
  }
  function fog(ctx, t, col, a, y, spd, amp = 6) {
    const g = ctx.createLinearGradient(0, y - amp * 2.4, 0, y + 30);
    g.addColorStop(0, U.rgba(col, 0)); g.addColorStop(0.5, U.rgba(col, a)); g.addColorStop(1, U.rgba(col, a));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, y + 40);
    for (let x = 0; x <= W; x += 8) {
      const wx = x + R.cam.x * 0.9;
      const hh = amp + Math.sin(wx * 0.02 + t * spd) * amp * 0.6 + Math.sin(wx * 0.053 - t * spd * 1.7) * amp * 0.4;
      ctx.lineTo(x, y - hh);
    }
    ctx.lineTo(W, y + 40); ctx.closePath(); ctx.fill();
  }
  // 날씨 입자 (화면 기준)
  function weather(arr, n, kind) {
    if (arr.length === 0) for (let i = 0; i < n; i++) arr.push({ x: Math.random() * W, y: Math.random() * SH, z: Math.random(), p: Math.random() * 6 });
    return arr;
  }

  // ───── 1. 무너진 성문 (녹슨 파수꾼) ─────
  function buildGate(variant) {
    const yard = variant === 'yard';
    const w = CFG.ARENA_W, rng = U.rng(yard ? 77 : 11);
    const skyStops = yard
      ? [[0, '#1a2234'], [0.3, '#2e3a50'], [0.55, '#5a6276'], [0.72, '#9a8e8a'], [0.85, '#c8b098'], [1, '#c8b098']]
      : [[0, '#120a20'], [0.22, '#2a1434'], [0.42, '#5a1f3a'], [0.57, '#9a3a32'], [0.68, '#d06a34'], [0.76, '#f0a050'], [1, '#f6c070']];
    const l0 = sky(layerW(0.05, w), H, skyStops);
    const c0 = l0.getContext('2d');
    const sunX = l0.width * 0.52, sunY = 168;
    if (!yard) {
      halo(c0, sunX, sunY, 26, 170, '#f8a050', 0.85);
      PX.circle(c0, sunX, sunY, 26, '#ffe0a0');
      PX.circle(c0, sunX, sunY, 22, '#fff0c8');
    }
    clouds(c0, l0.width, 30, 140, 16, rng, yard ? '#3a4458' : '#3a1838', yard ? '#8a8a96' : '#c0583a');
    const l1 = PX.canvas(layerW(0.15, w), H), c1 = l1.getContext('2d');
    fillCols(c1, heights(l1.width, 186, 40, rng, [[0.012, 1], [0.031, 0.5], [0.08, 0.18]]), H, yard ? '#3a4254' : '#3a1a32', yard ? '#6a7084' : '#7a3a3a');
    const l2 = PX.canvas(layerW(0.35, w), H), c2 = l2.getContext('2d');
    castle(c2, l2.width, 168, rng, yard
      ? { wall: '#262a36', rim: '#4a5062', win: '#c8a060', roof: '#2a2e3c' }
      : { wall: '#26121e', rim: '#5a2a32', win: '#e07030', roof: '#2e141e' });
    haze(l1, yard ? '#8a8a98' : '#c0583a', 0, 0.5, 130, 230);
    haze(l2, yard ? '#6a6a7e' : '#8a3a3a', 0, 0.42, 90, 240);
    const l3 = PX.canvas(layerW(0.7, w), H), c3 = l3.getContext('2d');
    // 가까운 무너진 기둥과 아치
    for (let x = 30; x < l3.width; x += rng.int(120, 200)) {
      const pw = rng.int(14, 20), ph = rng.int(60, 120), col = yard ? '#161a22' : '#170a12';
      c3.fillStyle = col; c3.fillRect(x, (GY() - OFF) - ph, pw, ph + 40);
      for (let k = 0; k < ph; k += 22) { c3.fillStyle = yard ? '#20242e' : '#22101a'; c3.fillRect(x, (GY() - OFF) - ph + k, pw, 1); }
      // 부서진 꼭대기
      for (let i = 0; i < pw; i++) { c3.clearRect(x + i, (GY() - OFF) - ph, 1, rng.int(0, 6)); }
      // 깃발
      if (rng() < 0.7) {
        const bx = x + pw / 2, by = (GY() - OFF) - ph + 10, bl = rng.int(26, 44);
        const bc = yard ? '#3a4a6a' : '#5a1018';
        PX.poly(c3, [bx - 6, by, bx + 6, by, bx + 6, by + bl, bx + 2, by + bl - 6, bx - 1, by + bl - 2, bx - 6, by + bl - 7], bc);
        PX.rect(c3, bx - 7, by - 1, 14, 2, '#3a2a20');
        PX.circle(c3, bx, by + 14, 3, yard ? '#8a8a60' : '#a07a30');
      }
    }
    const gr = ground(w, 'cobble', yard
      ? { base: '#2e2e34', stones: ['#4a4a52', '#44444c', '#52525a', '#3e3e46'], mortar: '#1a1a20', hi: '#6a6a72', top: '#5a5a62', shine: '#fff' }
      : { base: '#2e2226', stones: ['#4a3a3a', '#443436', '#54403e', '#3e3032'], mortar: '#1c1216', hi: '#6e5450', top: '#5e4a46', shine: '#fff' }, rng);
    // 바닥 풀
    const gc = gr.getContext('2d');
    for (let x = 6; x < w; x += rng.int(10, 24)) PX.poly(gc, [x - 3, TOP, x, TOP - rng.int(3, 6), x + 3, TOP], yard ? '#5a6a3a' : '#5a4a2a');
    const torches = yard ? [260, w - 260] : [110, w - 110];
    return make({
      id: variant || 'gate', w, ground: gr, fg: fgLayer(w, { rock: yard ? '#0e1014' : '#0c0608', grass: yard ? '#10140c' : '#100806' }, 3),
      ambient: yard ? '#c8c8d4' : '#b89098', ambient2: '#c07a6a',
      layers: [{ cv: l0, par: 0.05, y: 0 }, { cv: l1, par: 0.15 }, { cv: l2, par: 0.35 }, { cv: l3, par: 0.7 }],
      lights: torches.map(x => ({ x, y: GY() - 28, r: 120, col: '#ff9040', flick: true })),
      back(ctx, g, t) {
        if (!yard) { R.addScreenLight(Math.round(sunX - R.cam.x * 0.05), sunY + OFF, 260, '#ff9050', 0.5); }
        else R.addScreenLight(W / 2, 140 + OFF, 300, '#c0b8b0', 0.4);
      },
      backWorld(ctx, g, t) { torches.forEach(x => brazier(ctx, g, x, t)); },
      front(ctx, g, t) {
        // 재가 흩날려요
        if (!yard && Math.random() < 0.15) {
          FX.add({ x: R.cam.x + Math.random() * W, y: GY() + 4, vx: U.rand(-0.3, 0.3), vy: U.rand(-0.9, -0.3), g: -0.002, drag: 0.995, life: 160, s: 2, col: '#ff9a50', col2: '#5a2020', glow: true, wob: 0.02, ground: false });
        }
        R.screen();
        fog(ctx, t, yard ? '#8a8a98' : '#3a1a2a', 0.18, SH - 30, 0.01, 5);
        R.world();
      },
    });
  }

  // ───── 2. 썩은 늪 (늪의 마녀) ─────
  function buildSwamp() {
    const w = CFG.ARENA_W, rng = U.rng(23);
    const l0 = sky(layerW(0.04, w), H, [[0, '#040a0a'], [0.28, '#0a1a18'], [0.5, '#12302a'], [0.66, '#24463a'], [0.78, '#3e6248'], [1, '#4a6e50']]);
    const c0 = l0.getContext('2d');
    stars(c0, l0.width, 120, 140, rng, ['#d0ffd8', '#a0e0c0']);
    const mx = l0.width * 0.32;
    halo(c0, mx, 62, 18, 130, '#9ad8a0', 0.6);
    moon(c0, mx, 62, 18, '#e0f4c8', '#a8c8a0', rng);
    clouds(c0, l0.width, 70, 150, 10, rng, '#16302a', '#4a7a5a');
    const l1 = PX.canvas(layerW(0.15, w), H), c1 = l1.getContext('2d');
    for (let x = 0; x < l1.width; x += rng.int(18, 40)) deadTree(c1, x, rng.int(176, 192), rng.int(30, 70), '#102824', rng, 0.8);
    c1.fillStyle = '#102824'; c1.fillRect(0, 190, l1.width, H);
    const l2 = PX.canvas(layerW(0.4, w), H), c2 = l2.getContext('2d');
    for (let x = 20; x < l2.width; x += rng.int(90, 170)) {
      deadTree(c2, x, 214, rng.int(90, 150), '#0a1c18', rng, 1.1);
      // 늘어진 이끼
      for (let k = 0; k < 2; k++) {
        const mx2 = x + rng.int(-40, 40), my = rng.int(70, 130), ml = rng.int(12, 30);
        PX.line(c2, mx2, my, mx2 + rng.int(-2, 2), my + ml, '#1e3a2c', 2);
      }
    }
    // 무너진 사당
    const sx = l2.width * 0.55;
    c2.fillStyle = '#0e201c';
    c2.fillRect(sx - 30, 150, 8, 70); c2.fillRect(sx + 22, 160, 8, 60);
    PX.poly(c2, [sx - 36, 150, sx + 10, 140, sx + 34, 160, sx - 36, 156], '#0e201c');
    c2.fillStyle = '#0a1a16'; c2.fillRect(0, 210, l2.width, H);
    haze(l1, '#3e6248', 0, 0.55, 90, 200);
    haze(l2, '#24463a', 0, 0.4, 90, 230);
    const l3 = PX.canvas(layerW(0.8, w), H), c3 = l3.getContext('2d');
    for (let x = 0; x < l3.width; x += rng.int(26, 56)) {
      const h = rng.int(12, 26), bw = rng.int(9, 15);
      PX.poly(c3, [x - bw, H, x - bw * 0.6, H - h * 0.7, x - bw * 0.25, H - h * 0.35, x, H - h, x + bw * 0.3, H - h * 0.4, x + bw * 0.65, H - h * 0.8, x + bw, H], '#06100e');
    }
    const gr = ground(w, 'mud', { base: '#1e2018', stones: ['#2a2a1e', '#24261a', '#32301e'], top: '#3a3a26', water: '#1e3a34', waterHi: '#5a8a70', moss: '#3a5a2a' }, rng);
    const flies = [];
    for (let i = 0; i < 16; i++) flies.push({ x: Math.random() * w, y: GY() - Math.random() * 160, p: Math.random() * 6 });
    return make({
      id: 'swamp', w, ground: gr, fg: fgLayer(w, { rock: '#030806', grass: '#050c08' }, 4), ambient: '#a0c8b4', ambient2: '#8ab8a4',
      layers: [{ cv: l0, par: 0.04, y: 0 }, { cv: l1, par: 0.15 }, { cv: l2, par: 0.4 }],
      lights: [{ x: 140, y: GY() - 40, r: 110, col: '#6aff7a', a: 0.35, flick: true }, { x: w - 140, y: GY() - 50, r: 110, col: '#6aff7a', a: 0.35, flick: true }],
      back(ctx, g, t) { R.addScreenLight(Math.round(mx - R.cam.x * 0.04), 62 + OFF, 220, '#a0e0b0', 0.35); },
      front(ctx, g, t) {
        for (const f of flies) {
          f.p += 0.02;
          f.x += Math.sin(f.p * 1.3) * 0.3; f.y += Math.cos(f.p) * 0.2;
          const on = Math.sin(f.p * 3 + f.x) > -0.3;
          if (on) { PX.rect(ctx, f.x, f.y, 2, 2, '#d0ff80'); PX.circle(g, f.x + 1, f.y + 1, 2.5, '#a0ff60'); R.addLight(f.x, f.y, 28, '#b0ff60', 0.45); }
        }
        R.screen();
        fog(ctx, t, '#4a8a5a', 0.16, SH - 34, 0.012, 10);
        fog(ctx, t + 300, '#2a5a3a', 0.2, SH - 14, -0.008, 6);
        ctx.drawImage(l3, Math.round(-R.cam.x * 0.8), OFF);
        R.world();
      },
    });
  }

  // ───── 3. 얼어붙은 사슬 협곡 (사슬 짐승) ─────
  function buildCanyon() {
    const w = CFG.ARENA_W, rng = U.rng(37);
    const l0 = sky(layerW(0.04, w), H, [[0, '#02040c'], [0.3, '#081026'], [0.55, '#14244a'], [0.75, '#26406c'], [1, '#34548a']]);
    const c0 = l0.getContext('2d');
    stars(c0, l0.width, 170, 260, rng);
    const mx = l0.width * 0.62;
    halo(c0, mx, 66, 28, 190, '#a0c0ff', 0.65);
    moon(c0, mx, 66, 28, '#eef4ff', '#b8c8e8', rng);
    const l1 = PX.canvas(layerW(0.12, w), H), c1 = l1.getContext('2d');
    fillCols(c1, heights(l1.width, 196, 80, rng, [[0.011, 1], [0.027, 0.6], [0.07, 0.2]]), H, '#1a2a4a', '#4a6a9a', { line: 150, col: '#a8c0e8', shade: '#7088b8' });
    const l2 = PX.canvas(layerW(0.35, w), H), c2 = l2.getContext('2d');
    // 양쪽 절벽과 바위 기둥
    const hs = heights(l2.width, 206, 30, rng, [[0.02, 1], [0.06, 0.4]]);
    for (let x = 0; x < l2.width; x++) {
      const edge = Math.min(x, l2.width - x);
      if (edge < 70) hs[x] = Math.min(hs[x], 20 + edge * 1.2 + rng.int(0, 4));
    }
    fillCols(c2, hs, H, '#121c34', '#3a5480', { line: 200, col: '#c8d8f4', shade: '#8aa0c8' });
    // 거대한 사슬
    const chain = (x0, y0, x1, y1, sag) => {
      const n = Math.ceil(Math.abs(x1 - x0) / 4);
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = U.lerp(x0, x1, t), y = U.lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag;
        if (i % 2) PX.rect(c2, x - 1, y - 2, 3, 4, '#2a3450'), PX.rect(c2, x, y - 2, 1, 1, '#6a7aa0');
        else PX.rect(c2, x - 2, y - 1, 4, 2, '#3a4668'), PX.rect(c2, x - 1, y - 1, 2, 1, '#8a9ac0');
      }
    };
    chain(20, 50, l2.width - 30, 70, 70);
    chain(40, 110, l2.width - 60, 90, 40);
    // 부러진 사슬 늘어짐
    for (let k = 0; k < 4; k++) { const x = rng.int(80, l2.width - 80); for (let y = 0; y < rng.int(20, 60); y += 4) PX.rect(c2, x, 60 + y, 2, 3, '#2a3450'); }
    haze(l1, '#3a5a90', 0, 0.55, 110, 215);
    haze(l2, '#26406c', 0, 0.4, 120, 230);
    const l3 = PX.canvas(layerW(0.85, w), 60), c3 = l3.getContext('2d');
    // 위쪽 고드름 바위
    for (let x = 0; x < l3.width; x++) {
      const h = 6 + Math.round(Math.abs(Math.sin(x * 0.05)) * 10 + Math.sin(x * 0.17) * 3);
      c3.fillStyle = '#0a1224'; c3.fillRect(x, 0, 1, h);
      if (x % 29 === 0 || x % 47 === 0) { const il = rng.int(8, 26); PX.poly(c3, [x - 4, h, x + 4, h, x, h + il], '#9ab8e0'); PX.poly(c3, [x - 4, h, x - 1, h, x - 1, h + il * 0.7], '#e0f0ff'); }
    }
    const gr = ground(w, 'snow', { base: '#2a3654', stones: ['#3a4868', '#22304c', '#46547a'], snow: '#dce8fc', snowShade: '#9ab0d8' }, rng);
    const snowF = [], snowB = [];
    return make({
      id: 'canyon', w, ground: gr, fg: fgLayer(w, { rock: '#0a1224', grass: '#0c1428', cap: '#3a4e74' }, 5), ambient: '#a8b8e0', ambient2: '#90a8e0',
      layers: [{ cv: l0, par: 0.04, y: 0 }, { cv: l1, par: 0.12 }, { cv: l2, par: 0.35 }],
      lights: [],
      back(ctx, g, t) {
        R.addScreenLight(Math.round(mx - R.cam.x * 0.04), 66 + OFF, 280, '#b0c8ff', 0.4);
        weather(snowB, 50);
        for (const s of snowB) {
          s.y += 0.3 + s.z * 0.3; s.x += Math.sin(t * 0.01 + s.p) * 0.2 - 0.15; s.p += 0.01;
          if (s.y > SH) { s.y = -2; s.x = Math.random() * W; } if (s.x < 0) s.x += W;
          PX.rect(ctx, s.x, s.y, 2, 2, '#a8b8d8');
        }
      },
      front(ctx, g, t) {
        R.screen();
        ctx.drawImage(l3, Math.round(-R.cam.x * 0.85), 0);
        weather(snowF, 34);
        const wind = this.phase >= 2 ? -1.2 : -0.4;
        for (const s of snowF) {
          s.y += 0.8 + s.z * 0.8; s.x += wind + Math.sin(t * 0.02 + s.p) * 0.4;
          if (s.y > SH) { s.y = -2; s.x = Math.random() * W; } if (s.x < -2) s.x += W + 4;
          PX.rect(ctx, s.x, s.y, s.z > 0.7 ? 3 : 2, s.z > 0.7 ? 3 : 2, '#f0f6ff');
        }
        fog(ctx, t, '#c8d8f8', 0.12, SH - 26, 0.01, 6);
        R.world();
      },
    });
  }

  // ───── 4. 종탑 꼭대기 (종지기) ─────
  function buildTower() {
    const w = CFG.ARENA_W, rng = U.rng(51);
    const l0 = sky(layerW(0.03, w), H, [[0, '#05050a'], [0.35, '#101222'], [0.6, '#1e2034'], [0.8, '#34324a'], [1, '#423e58']]);
    const c0 = l0.getContext('2d');
    halo(c0, l0.width * 0.5, 110, 20, 280, '#7a7ab4', 0.4);
    clouds(c0, l0.width, 20, 200, 26, rng, '#181a2a', '#4a4a66');
    const l1 = PX.canvas(layerW(0.1, w), H), c1 = l1.getContext('2d');
    // 아득히 아래의 도시
    for (let x = 0; x < l1.width; x += rng.int(10, 20)) {
      const bh = rng.int(14, 40), bw = rng.int(10, 20);
      c1.fillStyle = '#14141e'; c1.fillRect(x, 236 - bh, bw, 40);
      if (rng() < 0.35) PX.poly(c1, [x - 1, 236 - bh, x + bw / 2, 236 - bh - rng.int(8, 20), x + bw + 1, 236 - bh], '#14141e');
      for (let k = 0; k < 2; k++) if (rng() < 0.3) { c1.fillStyle = '#ffc070'; c1.fillRect(x + rng.int(2, bw - 4), 236 - bh + rng.int(3, bh - 3), 2, 3); }
    }
    clouds(c1, l1.width, 190, 230, 14, rng, '#1e2032', '#3a3a52');
    const l2 = PX.canvas(layerW(0.3, w), H), c2 = l2.getContext('2d');
    for (let x = 30; x < l2.width; x += rng.int(110, 190)) {
      const tw = rng.int(18, 30), th = rng.int(90, 170), ty = H - th;
      c2.fillStyle = '#0e0e18'; c2.fillRect(x, ty, tw, th);
      PX.poly(c2, [x - 4, ty + 1, x + tw / 2, ty - tw * 1.6, x + tw + 4, ty + 1], '#0e0e18');
      arch(c2, x + tw / 2 - 3, ty + 10, 6, 12, '#1a1a26');
      PX.rect(c2, x + tw / 2 - 2, ty + 14, 4, 4, '#3a2e1a');
      for (let k = 0; k < 3; k++) if (rng() < 0.5) PX.rect(c2, x + rng.int(3, tw - 4), ty + 30 + k * 18, 2, 3, '#c89050');
    }
    haze(l1, '#4a4668', 0, 0.5, 190, 245);
    haze(l2, '#34324a', 0, 0.45, 120, 260);
    const gr = ground(w, 'slab', { base: '#26222e', stones: ['#3a3444', '#342e3e', '#423c4c'], mortar: '#16121c', hi: '#5a5468', top: '#4a4458', shine: '#fff' }, rng);
    // 난간
    const gc = gr.getContext('2d');
    gc.fillStyle = '#2a2632'; gc.fillRect(0, TOP - 18, w, 3);
    gc.fillStyle = '#4a4458'; gc.fillRect(0, TOP - 18, w, 1);
    for (let x = 4; x < w; x += 10) { gc.fillStyle = '#221e2a'; gc.fillRect(x, TOP - 15, 4, 15); gc.fillStyle = '#3a3444'; gc.fillRect(x, TOP - 15, 1, 15); PX.rect(gc, x - 1, TOP - 9, 6, 2, '#2a2632'); }
    const l3 = PX.canvas(layerW(0.9, w), H), c3 = l3.getContext('2d');
    // 앞쪽 종탑 기둥과 작은 종들
    for (let x = 0; x < l3.width; x += 240) {
      c3.fillStyle = '#08080e'; c3.fillRect(x, 0, 22, H);
      c3.fillStyle = '#14141e'; c3.fillRect(x + 20, 0, 2, H);
    }
    c3.fillStyle = '#08080e'; c3.fillRect(0, 0, l3.width, 10);
    for (let x = 60; x < l3.width; x += 120) {
      PX.line(c3, x, 10, x, 22, '#2a2a30');
      PX.poly(c3, [x - 5, 30, x - 4, 23, x, 21, x + 4, 23, x + 5, 30], '#5a4220');
      PX.line(c3, x - 3, 24, x - 4, 29, '#a07a30');
    }
    const rain = [];
    const st = { flashT: 0, nextFlash: 300 };
    return make({
      id: 'tower', w, ground: gr, ambient: '#8c8cb0', ambient2: '#7a7aa8',
      layers: [{ cv: l0, par: 0.03, y: 0 }, { cv: l1, par: 0.1 }, { cv: l2, par: 0.3 }],
      lights: [{ x: 190, y: GY() - 60, r: 100, col: '#ffb060', a: 0.5, flick: true }, { x: w - 190, y: GY() - 60, r: 100, col: '#ffb060', a: 0.5, flick: true }],
      back(ctx, g, t) {
        if (--st.nextFlash <= 0) {
          st.flashT = 10; st.nextFlash = this.phase >= 2 ? U.randi(120, 260) : U.randi(300, 600);
          setTimeout(() => Snd.thunder(), 300);
        }
        if (st.flashT > 0) {
          st.flashT--;
          if (st.flashT % 4 < 2) { ctx.globalAlpha = 0.25; ctx.fillStyle = '#c8c8ff'; ctx.fillRect(0, 0, W, SH); ctx.globalAlpha = 1; R.addScreenLight(W / 2, 60, 500, '#c0c0ff', 0.7); }
        }
      },
      backWorld(ctx, g, t) {
        // 난간 위 등불
        for (const x of [190, w - 190]) {
          PX.rect(ctx, x - 1, GY() - 44, 2, 20, '#1a1820');
          PX.rect(ctx, x - 3, GY() - 52, 6, 8, '#2a2632');
          PX.rect(ctx, x - 2, GY() - 51, 4, 6, '#ffb050'); PX.rect(g, x - 2, GY() - 51, 4, 6, '#ffb050');
        }
      },
      front(ctx, g, t) {
        R.screen();
        ctx.drawImage(l3, Math.round(-R.cam.x * 0.9), 0, l3.width, SH);
        weather(rain, 60);
        const heavy = this.phase >= 2;
        ctx.fillStyle = '#8a8ab0';
        ctx.globalAlpha = 0.55;
        for (const r of rain) {
          r.y += 7 + r.z * 4; r.x -= 2 + r.z;
          if (r.y > SH) { r.y = -10; r.x = Math.random() * (W + 60); }
          const L = 6 + Math.round(r.z * 6);
          for (let k = 0; k < L; k++) ctx.fillRect(Math.round(r.x + k * 0.4), Math.round(r.y - k), 1, 1);
          if (!heavy && r.z < 0.5) continue;
        }
        ctx.globalAlpha = 1;
        R.world();
      },
    });
  }

  // ───── 5. 왕좌의 방 (무너진 왕) ─────
  function buildThrone() {
    const w = CFG.ARENA_W, rng = U.rng(71);
    const l0 = PX.canvas(layerW(0.2, w), H), c0 = l0.getContext('2d');
    c0.fillStyle = '#171119'; c0.fillRect(0, 0, l0.width, H);
    // 큼직한 석재 벽 (줄눈만 가늘게)
    for (let y = 0; y < H; y += 18) {
      c0.fillStyle = '#1f1823'; c0.fillRect(0, y, l0.width, 1);
      const off = (y / 18) % 2 ? 0 : 20;
      for (let x = -off; x < l0.width; x += 40) { c0.fillStyle = '#100b13'; c0.fillRect(x, y, 1, 18); }
    }
    const wallShade = c0.createLinearGradient(0, 0, 0, H);
    wallShade.addColorStop(0, 'rgba(0,0,0,0.6)'); wallShade.addColorStop(0.45, 'rgba(0,0,0,0.1)'); wallShade.addColorStop(1, 'rgba(0,0,0,0.35)');
    c0.fillStyle = wallShade; c0.fillRect(0, 0, l0.width, H);
    // 장미창
    const rx = l0.width / 2, ry = 82;
    PX.circle(c0, rx, ry, 44, '#0a080c');
    const glass = ['#3a2a7a', '#7a1a3a', '#a07a20', '#2a5a8a', '#5a2a7a'];
    for (let i = 0; i < 12; i++) {
      const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2;
      PX.arc(c0, rx, ry, 16, 40, a0 + 0.04, a1 - 0.04, glass[i % glass.length]);
      PX.arc(c0, rx, ry, 30, 32, a0 + 0.1, a1 - 0.1, '#0a080c');
    }
    PX.circle(c0, rx, ry, 13, '#c09030'); PX.circle(c0, rx, ry, 9, '#7a1a3a'); PX.circle(c0, rx, ry, 4, '#f0d080');
    PX.ring(c0, rx, ry, 44, '#3a3040', 3);
    // 긴 창문
    const wins = [];
    for (let x = 60; x < l0.width; x += 110) {
      if (Math.abs(x - rx) < 70) continue;
      wins.push(x);
      arch(c0, x - 9, 40, 18, 110, '#08060a');
      arch(c0, x - 7, 42, 14, 106, '#2a3a6a');
      for (let y = 56; y < 148; y += 26) { c0.fillStyle = '#08060a'; c0.fillRect(x - 7, y, 14, 2); }
      c0.fillStyle = '#08060a'; c0.fillRect(x, 46, 1, 102);
      const gg = c0.createLinearGradient(0, 46, 0, 148);
      gg.addColorStop(0, 'rgba(140,180,255,0.5)'); gg.addColorStop(1, 'rgba(40,70,140,0)');
      c0.fillStyle = gg; c0.fillRect(x - 7, 46, 14, 102);
    }
    const l1 = PX.canvas(layerW(0.5, w), H), c1 = l1.getContext('2d');
    // 왕좌
    const tx = l1.width / 2;
    PX.poly(c1, [tx - 18, 210, tx - 14, 140, tx, 120, tx + 14, 140, tx + 18, 210], '#1a1220');
    PX.poly(c1, [tx - 12, 205, tx - 10, 148, tx, 134, tx + 10, 148, tx + 12, 205], '#3a1a2a');
    PX.line(c1, tx, 134, tx, 205, '#5a2a3a');
    PX.rect(c1, tx - 22, 196, 44, 16, '#1a1220'); PX.rect(c1, tx - 22, 196, 44, 1, '#8a6a30');
    PX.circle(c1, tx, 126, 3, '#c8a040');
    for (let s = 0; s < 3; s++) PX.rect(c1, tx - 30 - s * 6, 212 + s * 4, 60 + s * 12, 4, s % 2 ? '#1e1624' : '#241a2a');
    // 기둥들
    for (let x = 20; x < l1.width; x += 90) {
      if (Math.abs(x - tx) < 50) continue;
      c1.fillStyle = '#100c14'; c1.fillRect(x, 0, 16, H);
      c1.fillStyle = '#1c1620'; c1.fillRect(x + 2, 0, 3, H);
      c1.fillStyle = '#0a080c'; c1.fillRect(x + 13, 0, 3, H);
      PX.rect(c1, x - 3, 30, 22, 5, '#6a5028'); PX.rect(c1, x - 3, 30, 22, 1, '#c8a050');
      PX.rect(c1, x - 3, 200, 22, 6, '#2a2030');
      // 깃발
      const bx = x + 8;
      PX.poly(c1, [bx - 9, 40, bx + 9, 40, bx + 9, 110, bx, 102, bx - 9, 110], '#3a1650');
      PX.rect(c1, bx - 9, 40, 18, 2, '#8a6a30'); PX.line(c1, bx - 8, 104, bx - 8, 42, '#4a2060');
      PX.rect(c1, bx - 4, 58, 8, 3, '#c8a040');
      for (let i = 0; i < 3; i++) PX.rect(c1, bx - 4 + i * 3, 55, 1, 3, '#c8a040');
    }
    const l3 = PX.canvas(layerW(1.25, w), H), c3 = l3.getContext('2d');
    for (let x = 40; x < l3.width; x += 300) {
      c3.fillStyle = '#060408'; c3.fillRect(x, 0, 28, H);
      c3.fillStyle = '#100c12'; c3.fillRect(x + 2, 0, 2, H);
    }
    const gr = ground(w, 'tile', { base: '#1a141e', stones: ['#2a2230', '#1e1824'], mortar: '#100c12', hi: '#3a3040', top: '#3a2e3e', shine: '#5a4a6a' }, rng);
    const gc = gr.getContext('2d');
    // 붉은 양탄자
    gc.fillStyle = '#4a1020'; gc.fillRect(0, TOP + 2, w, 5);
    gc.fillStyle = '#a07a30'; gc.fillRect(0, TOP + 2, w, 1); gc.fillRect(0, TOP + 7, w, 1);
    gc.fillStyle = '#5e1828'; gc.fillRect(0, TOP + 4, w, 1);
    const candles = [];
    for (let x = 70; x < w; x += 125) candles.push(x);
    return make({
      id: 'throne', w, ground: gr, fg: fgLayer(w, { rock: '#060408', grass: '#080510' }, 6), ambient: '#9a88a0', ambient2: '#6a5480',
      layers: [{ cv: l0, par: 0.2 }, { cv: l1, par: 0.5 }],
      lights: [],
      back(ctx, g, t) {
        const p2 = this.phase >= 2;
        const ox = -R.cam.x * 0.2;
        const beam = p2 ? '#8a3aff' : '#ffd890';
        // 창문에서 들어오는 빛줄기
        for (const x of wins.concat([rx])) {
          const sx = x + ox;
          if (sx < -120 || sx > W + 120) continue;
          const bg = g.createLinearGradient(0, 44 + OFF, 0, GY());
          bg.addColorStop(0, U.rgba(beam, p2 ? 0.34 : 0.26)); bg.addColorStop(1, U.rgba(beam, 0));
          g.fillStyle = bg;
          g.beginPath(); g.moveTo(sx - 8, 44 + OFF); g.lineTo(sx + 8, 44 + OFF); g.lineTo(sx + 90, GY()); g.lineTo(sx + 50, GY()); g.closePath(); g.fill();
        }
        R.addScreenLight(Math.round(rx + ox), ry + OFF, 200, p2 ? '#9a4aff' : '#ffc870', 0.45);
        PX.circle(g, rx + ox, ry + OFF, 10, p2 ? '#7a2aff' : '#f0c060');
      },
      backWorld(ctx, g, t) {
        const p2 = this.phase >= 2;
        for (const x of candles) {
          PX.rect(ctx, x - 1, GY() - 18, 2, 18, '#2a2030');
          PX.rect(ctx, x - 4, GY() - 20, 8, 2, '#6a5028');
          PX.rect(ctx, x - 3, GY() - 24, 2, 4, '#d8c8a8'); PX.rect(ctx, x + 1, GY() - 23, 2, 3, '#d8c8a8');
          const fc = p2 ? '#b070ff' : '#ffc060', f = Math.random() < 0.5 ? 1 : 0;
          PX.rect(ctx, x - 3, GY() - 26 - f, 1, 2, fc); PX.rect(ctx, x + 1, GY() - 25, 1, 2, fc);
          PX.rect(g, x - 3, GY() - 26 - f, 1, 2, fc); PX.rect(g, x + 1, GY() - 25, 1, 2, fc);
          R.addLight(x, GY() - 26, 46 + f * 4, fc, 0.6);
        }
      },
      front(ctx, g, t) {
        if (Math.random() < 0.06) FX.add({ x: R.cam.x + Math.random() * W, y: Math.random() * 240, vx: 0.1, vy: 0.15, life: 200, col: this.phase >= 2 ? '#6a3a9a' : '#a08a60', ground: false, s: 2 });
        R.screen();
        ctx.drawImage(l3, Math.round(-R.cam.x * 1.25), 0, l3.width, SH);
        R.world();
      },
    });
  }

  const cache = {};
  const DEF = { gate: () => buildGate(), yard: () => buildGate('yard'), swamp: buildSwamp, canyon: buildCanyon, tower: buildTower, throne: buildThrone };

  // ───── 제목 화면, 제단 그림 ─────
  function paintTitle() {
    const rng = U.rng(5);
    const cv = sky(W, H, [[0, '#06040c'], [0.3, '#140a1e'], [0.5, '#3a1230'], [0.65, '#8a2a2c'], [0.76, '#d0502a'], [0.85, '#f08a3a'], [1, '#f8b060']]);
    const c = cv.getContext('2d');
    stars(c, W, 140, 160, rng);
    halo(c, 330, 112, 40, 220, '#ff9a6a', 0.7);
    moon(c, 330, 112, 40, '#ffe0c8', '#d0a090', rng);
    clouds(c, W, 120, 190, 8, rng, '#2a0e1e', '#8a3030');
    const mt = PX.canvas(W, H);
    fillCols(mt.getContext('2d'), heights(W, 222, 40, rng, [[0.02, 1], [0.05, 0.4]]), H, '#1e0a16', '#5a1e26');
    haze(mt, '#d0502a', 0, 0.3, 170, 250); c.drawImage(mt, 0, 0);
    const ct = PX.canvas(W, H);
    castle(ct.getContext('2d'), W, 214, rng, { wall: '#14060e', rim: '#3a121a', win: '#e06a30', roof: '#14060e' }, { lit: 0.6 });
    haze(ct, '#7a2a2a', 0, 0.16, 130, 250); c.drawImage(ct, 0, 0);
    // 언덕
    const hill = [];
    for (let x = 0; x < W; x++) hill.push(Math.round(236 - Math.max(0, 30 - Math.abs(x - 150) * 0.22) + Math.sin(x * 0.05) * 2));
    fillCols(c, hill, H, '#08040a', '#2a0e16');
    return cv;
  }
  function paintHub() {
    const rng = U.rng(9);
    const cv = PX.canvas(W, H), c = cv.getContext('2d');
    c.fillStyle = '#0e0a13'; c.fillRect(0, 0, W, H);
    // 무너진 성당 안쪽
    for (let y = 0; y < H; y += 18) {
      c.fillStyle = '#1f1925'; c.fillRect(0, y, W, 1);
      const off = (y / 18) % 2 ? 0 : 20;
      for (let x = -off; x < W; x += 40) { c.fillStyle = '#09060b'; c.fillRect(x, y, 1, 18); }
    }
    for (let x = 10; x < W; x += 74) {
      arch(c, x, 30, 40, 200, '#050307');
      arch(c, x + 3, 33, 34, 194, '#0c0a14');
      const wg = c.createLinearGradient(0, 36, 0, 150);
      wg.addColorStop(0, 'rgba(90,110,190,0.38)'); wg.addColorStop(1, 'rgba(40,50,110,0)');
      c.fillStyle = wg; c.fillRect(x + 3, 36, 34, 114);
    }
    // 바닥
    c.fillStyle = '#0c0a0e'; c.fillRect(0, 214, W, H);
    const fg = c.createLinearGradient(0, 214, 0, H);
    fg.addColorStop(0, 'rgba(60,48,70,0.45)'); fg.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = fg; c.fillRect(0, 214, W, H - 214);
    c.fillStyle = '#2a2230'; c.fillRect(0, 214, W, 1);
    // 제단
    const ax = 130;
    PX.rect(c, ax - 34, 196, 68, 18, '#1e1822'); PX.rect(c, ax - 34, 196, 68, 1, '#4a3e48');
    PX.rect(c, ax - 26, 186, 52, 10, '#241e28'); PX.rect(c, ax - 26, 186, 52, 1, '#5a4c56');
    for (let i = 0; i < 5; i++) PX.rect(c, ax - 30 + i * 14, 200, 6, 10, '#151017');
    // 부러진 검들
    for (const [sx, a] of [[ax - 50, -0.3], [ax + 52, 0.25], [ax - 64, 0.15], [ax + 70, -0.2]]) {
      PX.line(c, sx, 214, sx + Math.sin(a) * 26, 214 - Math.cos(a) * 26, '#4a4a56');
      PX.line(c, sx - 3, 208, sx + 3, 208, '#3a2e20');
    }
    return cv;
  }

  return {
    get(id) { return cache[id] || (cache[id] = DEF[id]()); },
    paintTitle, paintHub, brazier, fog, TOP,
  };
})();
