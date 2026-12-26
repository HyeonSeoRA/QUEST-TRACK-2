// 열두 번째 종 — 그림 그리기 (캔버스 2D)
(function (root) {
  'use strict';
  const E = root.Engine;

  const THEMES = {
    0: { bg0: '#1a1433', bg1: '#06050c', haze: '120,100,200', glow: '255,207,122', floorA: '#4a4466', floorB: '#453f60', grout: '#141220', wallTop: '#2e2848', wallTop2: '#28223f', wallFront: '#17132a', trim: '#e0b066', gear: '255,214,150' },
    1: { bg0: '#12304a', bg1: '#050b14', haze: '90,170,200', glow: '255,214,130', floorA: '#4a6670', floorB: '#456069', grout: '#14232c', wallTop: '#2b4656', wallTop2: '#243d4c', wallFront: '#14242f', trim: '#e9bd6b', gear: '200,235,255', leaf: '#5cc79a' },
    2: { bg0: '#38201f', bg1: '#0d0606', haze: '230,160,100', glow: '255,196,120', floorA: '#6a5546', floorB: '#635042', grout: '#22160f', wallTop: '#4a3428', wallTop2: '#412d23', wallFront: '#241712', trim: '#f4c472', gear: '255,200,140', sand: '#e8b86a' },
    3: { bg0: '#24123a', bg1: '#07040e', haze: '170,110,230', glow: '255,150,170', floorA: '#4c4466', floorB: '#473f60', grout: '#16111f', wallTop: '#2f2648', wallTop2: '#29213f', wallFront: '#160f26', trim: '#ff8fa0', gear: '230,190,255' },
  };
  const CH_COL = ['#ffb547', '#4fd8e8', '#ff6fa8'];
  const CH_RGB = ['255,181,71', '79,216,232', '255,111,168'];
  const ECHO_COL = ['#7fd6ff', '#b9a2ff', '#7dffc6'];
  const ECHO_RGB = ['127,214,255', '185,162,255', '125,255,198'];
  const CH_NAME = ['a', 'b', 'c'];

  let cv, cx, W = 0, H = 0, DPR = 1;
  let theme = THEMES[0];
  let motes = [];
  const particles = [];
  const R = { CH_COL, ECHO_COL, ECHO_RGB };

  R.init = function (canvas) {
    cv = canvas; cx = cv.getContext('2d');
    R.resize();
    window.addEventListener('resize', () => { R.resize(); if (R.onResize) R.onResize(); });
    for (let i = 0; i < 14; i++) motes.push({ x: Math.random(), y: Math.random(), r: 3 + Math.random() * 6, s: 0.004 + Math.random() * 0.01, ph: Math.random() * 6.28 });
  };
  R.resize = function () {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgCache = null;
    layoutCache = null;
  };
  R.setTheme = function (act) { const t = THEMES[act] || THEMES[0]; if (t !== theme) { theme = t; bgCache = null; layoutCache = null; } };
  R.size = () => ({ W, H });

  // ───────── 배경 (움직이지 않는 부분은 한 번만 그려 둠) ─────────
  let bgCache = null;
  function offscreen(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; }
  function gearPathOn(c, x, y, r, teeth, rot) {
    const inner = r * 0.84, n = teeth * 2;
    c.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = rot + (i / (n * 2)) * Math.PI * 2;
      const rr2 = Math.floor(i / 2) % 2 === 0 ? r : inner;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }
  function buildBg() {
    const sc = 0.5; // 흐릿한 배경이라 반 해상도로 충분
    const [c, g] = offscreen(W * sc, H * sc);
    g.scale(sc, sc);
    const lg0 = g.createLinearGradient(0, 0, 0, H);
    lg0.addColorStop(0, theme.bg0); lg0.addColorStop(1, theme.bg1);
    g.fillStyle = lg0; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W * 0.5, -H * 0.1, 10, W * 0.5, -H * 0.1, H * 1.0);
    rg.addColorStop(0, `rgba(${theme.glow},0.22)`); rg.addColorStop(0.5, `rgba(${theme.glow},0.05)`); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const x0 = W * (0.2 + i * 0.28);
      const lg = g.createLinearGradient(x0, 0, x0 + W * 0.25, H);
      lg.addColorStop(0, `rgba(${theme.glow},0.05)`); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(x0 - 40, 0); g.lineTo(x0 + 60, 0); g.lineTo(x0 + W * 0.3 + 120, H); g.lineTo(x0 + W * 0.3 - 120, H); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const fg = g.createLinearGradient(0, H * 0.6, 0, H);
    fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, `rgba(${theme.haze},0.07)`);
    g.fillStyle = fg; g.fillRect(0, H * 0.6, W, H * 0.4);
    // 톱니바퀴 그림 (돌려 그릴 수 있게 따로)
    const m = Math.max(W, H);
    const seed = [[0.08, 0.2, 0.22, 14, 1], [0.92, 0.82, 0.28, 18, -0.7], [0.85, 0.12, 0.12, 10, 1.6], [0.12, 0.88, 0.16, 12, -1.2], [0.5, 1.05, 0.3, 22, 0.4], [0.62, -0.08, 0.14, 11, -1]];
    const gears = seed.map(([x, y, r, teeth, sp]) => {
      const rad = r * m, gs = 0.5;
      const [gc, gg] = offscreen(rad * 2 * gs + 8, rad * 2 * gs + 8);
      gg.translate(gc.width / 2, gc.height / 2); gg.scale(gs, gs);
      gg.fillStyle = `rgba(${theme.gear},0.035)`;
      gearPathOn(gg, 0, 0, rad, teeth, 0); gg.fill();
      gg.strokeStyle = `rgba(${theme.gear},0.06)`; gg.lineWidth = 4; gg.stroke();
      gg.globalCompositeOperation = 'destination-out'; gg.globalAlpha = 0.6;
      gg.beginPath(); gg.arc(0, 0, rad * 0.45, 0, 6.283); gg.fill();
      gg.globalCompositeOperation = 'source-over'; gg.globalAlpha = 1;
      gg.strokeStyle = `rgba(${theme.gear},0.05)`; gg.lineWidth = rad * 0.06;
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(Math.cos(a) * rad * 0.8, Math.sin(a) * rad * 0.8); gg.stroke(); }
      return { x: x * W, y: y * H, sp, c: gc, size: rad * 2 + 8 / gs };
    });
    // 먼지 한 알 그림
    const [mc, mg] = offscreen(32, 32);
    const grd = mg.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, `rgba(${theme.glow},1)`); grd.addColorStop(1, 'rgba(0,0,0,0)');
    mg.fillStyle = grd; mg.fillRect(0, 0, 32, 32);
    // 비네트
    const [vc, vgc] = offscreen(W * 0.5, H * 0.5);
    vgc.scale(0.5, 0.5);
    const vg = vgc.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    vgc.fillStyle = vg; vgc.fillRect(0, 0, W, H);
    bgCache = { c, gears, mote: mc, vig: vc, theme };
  }
  R.drawBackground = function (time, extra) {
    if (!bgCache || bgCache.theme !== theme) buildBg();
    cx.drawImage(bgCache.c, 0, 0, W, H);
    for (const gr of bgCache.gears) {
      const rot = time * 0.00008 * gr.sp * (extra && extra.spin ? extra.spin : 1);
      cx.save(); cx.translate(gr.x, gr.y); cx.rotate(rot);
      cx.drawImage(gr.c, -gr.size / 2, -gr.size / 2, gr.size, gr.size);
      cx.restore();
    }
    for (const p of motes) {
      p.y -= p.s * 0.016; if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      const x = (p.x + Math.sin(time * 0.0004 + p.ph) * 0.01) * W, y = p.y * H;
      cx.globalAlpha = 0.08 + 0.06 * Math.sin(time * 0.002 + p.ph);
      cx.drawImage(bgCache.mote, x - p.r, y - p.r, p.r * 2, p.r * 2);
    }
    cx.globalAlpha = 1;
  };

  R.drawVignette = function () {
    if (!bgCache) buildBg();
    cx.drawImage(bgCache.vig, 0, 0, W, H);
  };

  // ───────── 판 배치 ─────────
  let layoutCache = null;
  function layout(lv, rows) {
    const key = lv.id + ':' + W + 'x' + H + ':' + rows;
    if (layoutCache && layoutCache.key === key) return layoutCache;
    const top = 118, bottom = 70 + rows * 22;
    const availW = W * 0.92, availH = H - top - bottom;
    let T = Math.min(availW / lv.w, availH / (lv.h + 0.45));
    T = Math.max(22, Math.min(T, 78));
    T = Math.floor(T);
    const wh = Math.round(T * 0.3);
    const bw = lv.w * T, bh = lv.h * T;
    const ox = Math.round((W - bw) / 2);
    const oy = Math.round(top + (availH - bh) / 2 + wh * 0.5);
    layoutCache = { key, T, wh, ox, oy, bw, bh, lv, rows };
    buildStatic(layoutCache);
    return layoutCache;
  }
  R.layout = layout;

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  const solidT = t => t === 'wall' || t === 'emitter';
  function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

  // 길과 닿지 않은 벽은 그리지 않음 (판이 길 모양대로 떠 있게)
  function visible(lv, x, y) {
    const t = E.tileAt(lv, x, y).t;
    if (t === 'void') return false;
    if (t === 'emitter') return true;
    if (!solidT(t)) return true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = E.tileAt(lv, x + dx, y + dy).t;
      if (n !== 'void' && !solidT(n)) return true;
    }
    return false;
  }
  function buildStatic(L) {
    const { lv, T, wh } = L;
    L.vis = [];
    for (let y = 0; y < lv.h; y++) { L.vis.push([]); for (let x = 0; x < lv.w; x++) L.vis[y].push(visible(lv, x, y)); }
    const pad = T * 2;
    const cw = Math.ceil((lv.w * T + pad * 2) * DPR), ch = Math.ceil((lv.h * T + pad * 2) * DPR);
    const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, pad * DPR, pad * DPR); return [c, g]; };
    L.pad = pad;
    // 바닥
    const [fc, f] = mk();
    // 판 그림자
    f.save();
    f.shadowColor = 'rgba(0,0,0,0.65)'; f.shadowBlur = T * 0.9; f.shadowOffsetY = T * 0.35;
    f.fillStyle = theme.grout;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      if (L.vis[y][x]) f.fillRect(x * T - 1, y * T - (solidT(lv.tiles[y][x].t) ? wh : 0) - 1, T + 2, T + 2 + (solidT(lv.tiles[y][x].t) ? wh : 0));
    }
    f.restore();
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const tile = lv.tiles[y][x];
      if (tile.t === 'void' || solidT(tile.t)) continue;
      const px = x * T, py = y * T;
      f.fillStyle = theme.grout; f.fillRect(px, py, T, T);
      if (tile.t === 'pit') {
        rr(f, px + T * 0.05, py + T * 0.05, T * 0.9, T * 0.9, T * 0.1);
        const pg = f.createLinearGradient(0, py, 0, py + T);
        pg.addColorStop(0, '#000'); pg.addColorStop(0.55, '#06040a'); pg.addColorStop(1, 'rgba(60,50,80,0.6)');
        f.fillStyle = pg; f.fill();
        f.strokeStyle = 'rgba(255,255,255,0.06)'; f.lineWidth = 1; f.stroke();
        continue;
      }
      const g = f.createLinearGradient(0, py, 0, py + T);
      const base = (x + y) % 2 ? theme.floorA : theme.floorB;
      g.addColorStop(0, base); g.addColorStop(1, shade(base, -0.12));
      rr(f, px + 1.5, py + 1.5, T - 3, T - 3, T * 0.12);
      f.fillStyle = g; f.fill();
      f.strokeStyle = 'rgba(255,255,255,0.05)'; f.lineWidth = 1;
      f.beginPath(); f.moveTo(px + T * 0.15, py + 2.5); f.lineTo(px + T * 0.85, py + 2.5); f.stroke();
      // 가끔 바닥 무늬
      const hv = hash(x, y);
      if (hv < 0.12) {
        f.strokeStyle = 'rgba(255,255,255,0.035)'; f.lineWidth = 1.5;
        f.beginPath(); f.arc(px + T / 2, py + T / 2, T * 0.22, 0, 6.283); f.stroke();
      }
      if (theme.leaf && hv > 0.9) {
        f.fillStyle = 'rgba(92,199,154,0.18)';
        f.beginPath(); f.ellipse(px + T * 0.2, py + T * 0.8, T * 0.12, T * 0.05, -0.5, 0, 6.283); f.fill();
        f.beginPath(); f.ellipse(px + T * 0.3, py + T * 0.86, T * 0.1, T * 0.04, 0.4, 0, 6.283); f.fill();
      }
      if (theme.sand && hv > 0.88) {
        f.fillStyle = 'rgba(232,184,106,0.1)';
        f.beginPath(); f.ellipse(px + T * 0.6, py + T * 0.75, T * 0.25, T * 0.07, 0, 0, 6.283); f.fill();
      }
    }
    L.floor = fc;
    // 벽 (줄마다 따로 — 앞에 있는 벽이 뒤의 것을 가리도록)
    L.wallRows = [];
    const rowH = T + wh + 6;
    for (let y = 0; y < lv.h; y++) {
      let any = false;
      for (let x = 0; x < lv.w; x++) if (solidT(lv.tiles[y][x].t) && L.vis[y][x]) any = true;
      if (!any) { L.wallRows.push(null); continue; }
      const wc = document.createElement('canvas');
      wc.width = Math.ceil((lv.w * T + 8) * DPR); wc.height = Math.ceil(rowH * DPR);
      const w = wc.getContext('2d');
      // 이 줄의 벽이 차지하는 띠(py-wh-3 ~ py+T+3)만 그림
      w.setTransform(DPR, 0, 0, DPR, 4 * DPR, -(y * T - wh - 3) * DPR);
      for (let x = 0; x < lv.w; x++) {
        const tile = lv.tiles[y][x];
        if (!solidT(tile.t) || !L.vis[y][x]) continue;
        drawWall(w, L, x, y);
      }
      L.wallRows.push({ c: wc, x: -4, y: y * T - wh - 3, w: lv.w * T + 8, h: rowH });
    }
  }

  function drawWall(w, L, x, y) {
    const { lv, T, wh } = L;
    const px = x * T, py = y * T;
    const vs = (xx, yy) => yy >= 0 && yy < lv.h && xx >= 0 && xx < lv.w && L.vis[yy][xx] && solidT(lv.tiles[yy][xx].t);
    const showFront = !vs(x, y + 1);
    if (showFront) {
      const fg = w.createLinearGradient(0, py + T - wh, 0, py + T);
      fg.addColorStop(0, theme.wallFront); fg.addColorStop(1, shade(theme.wallFront, -0.35));
      w.fillStyle = fg; w.fillRect(px, py + T - wh, T, wh);
      // 앞면 줄눈
      w.fillStyle = 'rgba(0,0,0,0.18)';
      w.fillRect(px + (hash(x, y * 3) > 0.5 ? T * 0.5 : T * 0.25), py + T - wh, 1.5, wh);
      // 작은 등불 창
      if (hash(x + 7, y) > 0.86) {
        const lx = px + T * 0.5, ly = py + T - wh * 0.5;
        const lg = w.createRadialGradient(lx, ly, 0, lx, ly, T * 0.35);
        lg.addColorStop(0, `rgba(${theme.glow},0.35)`); lg.addColorStop(1, 'rgba(0,0,0,0)');
        w.fillStyle = lg; w.fillRect(lx - T * 0.35, ly - T * 0.35, T * 0.7, T * 0.7);
        w.fillStyle = `rgba(${theme.glow},0.85)`;
        rr(w, lx - T * 0.07, ly - wh * 0.28, T * 0.14, wh * 0.56, T * 0.05); w.fill();
      }
    }
    const tg = w.createLinearGradient(0, py - wh, 0, py + T - wh);
    tg.addColorStop(0, shade(theme.wallTop, 0.08)); tg.addColorStop(1, theme.wallTop2);
    w.fillStyle = tg; w.fillRect(px, py - wh, T, T);
    w.strokeStyle = 'rgba(0,0,0,0.16)'; w.lineWidth = 1;
    w.strokeRect(px + 0.5, py - wh + 0.5, T - 1, T - 1);
    w.fillStyle = 'rgba(255,255,255,0.035)';
    w.fillRect(px + T * 0.12, py - wh + T * 0.12, T * 0.76, T * 0.76);
    // 윗면 테두리: 이웃이 벽이 아니면 밝은 선
    const up = vs(x, y - 1), lf = vs(x - 1, y), rt = vs(x + 1, y);
    w.fillStyle = 'rgba(255,255,255,0.16)';
    if (!up) w.fillRect(px, py - wh, T, 2);
    if (!lf) w.fillRect(px, py - wh, 2, T);
    if (!rt) w.fillStyle = 'rgba(0,0,0,0.15)', w.fillRect(px + T - 2, py - wh, 2, T);
    if (showFront) {
      w.fillStyle = theme.trim; w.globalAlpha = 0.55;
      w.fillRect(px, py + T - wh - 2, T, 2);
      w.globalAlpha = 1;
    }
    // 윗면 장식: 작은 톱니 무늬
    const hv = hash(x * 3 + 1, y * 5 + 2);
    if (hv > 0.82) {
      w.save(); w.globalAlpha = 0.14; w.fillStyle = theme.trim;
      cxGear(w, px + T / 2, py - wh + T / 2, T * 0.22, 8, hv * 6);
      w.fill(); w.globalAlpha = 1; w.fillStyle = theme.wallTop2;
      w.beginPath(); w.arc(px + T / 2, py - wh + T / 2, T * 0.08, 0, 6.283); w.fill();
      w.restore();
    }
  }
  function cxGear(c, x, y, r, teeth, rot) {
    const inner = r * 0.78, n = teeth * 2;
    c.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = rot + (i / (n * 2)) * Math.PI * 2;
      const rr2 = Math.floor(i / 2) % 2 === 0 ? r : inner;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  // ───────── 판 위의 것들 ─────────
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  // 문·발판·레버의 부드러운 상태 값
  const smooth = {};
  function sm(key, target, dt, speed = 12) {
    if (smooth[key] === undefined) smooth[key] = target;
    smooth[key] += (target - smooth[key]) * Math.min(1, dt * speed);
    return smooth[key];
  }
  R.resetSmooth = () => { for (const k in smooth) delete smooth[k]; };

  // view: { lv, def, sFrom, sTo, p, echoesN, forecast, time, dt, shake, mode, tick, L, playerHidden }
  R.drawBoard = function (view) {
    const { lv, sFrom, sTo, time, dt } = view;
    const L = layout(lv, view.rows);
    const { T, wh, ox, oy, pad } = L;
    const p = ease(Math.min(1, view.p));
    const S = view.p >= 1 ? sTo : sFrom; // 칸 상태(문 등)는 중간에 바뀌므로 진행도에 따라
    const sNow = view.p >= 0.5 ? sTo : sFrom;
    cx.save();
    cx.translate(view.shakeX || 0, view.shakeY || 0);
    cx.drawImage(L.floor, ox - pad, oy - pad, L.floor.width / DPR, L.floor.height / DPR);

    cx.save(); cx.translate(ox, oy);
    // 메워진 구덩이
    for (const pt of lv.pits) {
      if (!sNow.filled[pt.x + ',' + pt.y]) continue;
      const px = pt.x * T, py = pt.y * T;
      rr(cx, px + T * 0.06, py + T * 0.06, T * 0.88, T * 0.88, T * 0.1);
      cx.fillStyle = '#5a4030'; cx.fill();
      cx.strokeStyle = 'rgba(0,0,0,0.4)'; cx.lineWidth = 2; cx.stroke();
      cx.strokeStyle = 'rgba(255,220,170,0.15)'; cx.lineWidth = 1.5;
      for (let i = 1; i < 3; i++) { cx.beginPath(); cx.moveTo(px + T * 0.12, py + T * (0.06 + i * 0.29)); cx.lineTo(px + T * 0.88, py + T * (0.06 + i * 0.29)); cx.stroke(); }
    }
    // 발판
    for (const pl of lv.plates) {
      const pressed = sm('p' + pl.x + ',' + pl.y, isOcc(sNow, pl.x, pl.y) ? 1 : 0, dt, 16);
      drawPlate(pl.x * T, pl.y * T, T, pl.ch, pressed, time);
    }
    // 레버
    for (const lvr of lv.levers) {
      const on = sm('l' + lvr.x + ',' + lvr.y, sNow.levers[lvr.ch] ? 1 : 0, dt, 14);
      drawLeverBase(lvr.x * T, lvr.y * T, T, lvr.ch, on);
    }
    // 종(출구) 바닥 빛
    {
      const ex = (lv.exit.x + 0.5) * T, ey = (lv.exit.y + 0.6) * T;
      const pulse = 0.75 + 0.25 * Math.sin(time * 0.003);
      const eg = cx.createRadialGradient(ex, ey, 0, ex, ey, T * 0.9);
      eg.addColorStop(0, `rgba(255,214,120,${0.45 * pulse})`); eg.addColorStop(1, 'rgba(255,214,120,0)');
      cx.fillStyle = eg; cx.fillRect(ex - T, ey - T, T * 2, T * 2);
      cx.strokeStyle = `rgba(255,220,140,${0.5 * pulse})`; cx.lineWidth = 2;
      cx.beginPath(); cx.ellipse(ex, ey, T * 0.32, T * 0.14, 0, 0, 6.283); cx.stroke();
    }
    // 시작 자리 표시
    {
      const sx = (lv.start.x + 0.5) * T, sy = (lv.start.y + 0.6) * T;
      cx.strokeStyle = 'rgba(255,255,255,0.12)'; cx.lineWidth = 2; cx.setLineDash([4, 4]);
      cx.beginPath(); cx.ellipse(sx, sy, T * 0.3, T * 0.13, 0, 0, 6.283); cx.stroke(); cx.setLineDash([]);
    }
    // 메아리 앞길 미리보기 (점선)
    if (view.forecast) drawForecast(view.forecast, view.actorsFrom || sTo, T);
    cx.restore();

    // 줄마다: 벽 → 그 줄의 물건들
    const items = [];
    // 문
    for (const d of lv.doors) {
      const open = sm('d' + d.x + ',' + d.y, E.doorOpen(lv, sNow, d.x, d.y) ? 1 : 0, dt, 10);
      items.push({ row: d.y, z: 0, f: () => drawDoor(d.x * T, d.y * T, T, wh, d, open, time) });
    }
    // 눈(발사기)
    for (const em of lv.emitters) {
      const off = em.ctrl >= 0 && E.channelActive(lv, sNow, em.ctrl);
      const lid = sm('e' + em.x + ',' + em.y, off ? 0 : 1, dt, 8);
      items.push({ row: em.y, z: 2, f: () => drawEye(em, T, wh, lid, time) });
    }
    // 상자
    sTo.boxes.forEach((b, i) => {
      const a = sFrom.boxes[i];
      if (!b.alive && !a.alive) return;
      const bx = lerp(a.x, b.x, p), by = lerp(a.y, b.y, p);
      let sink = 0;
      if (!b.alive) { sink = Math.max(0, (view.p - 0.5) * 2); if (view.p >= 1) return; }
      items.push({ row: Math.ceil(by - 0.001), z: 1, f: () => drawBox(bx * T, by * T, T, wh, sink) });
    });
    // 종
    items.push({ row: lv.exit.y, z: 1, f: () => drawBell((lv.exit.x + 0.5) * T, (lv.exit.y + 0.55) * T, T, time, view.won) });
    // 사람들
    const n = sTo.actors.length;
    for (let i = 0; i < n; i++) {
      const a0 = sFrom.actors[i], a1 = sTo.actors[i];
      if (!a0 || !a1) continue;
      const isP = i === n - 1;
      if (isP && view.playerHidden) continue;
      let ax = lerp(a0.x, a1.x, p), ay = lerp(a0.y, a1.y, p);
      const moved = a0.x !== a1.x || a0.y !== a1.y;
      let hop = moved ? Math.sin(Math.PI * Math.min(1, view.p)) * T * 0.16 : 0;
      let bumpX = 0, bumpY = 0;
      if (view.bumps && view.bumps[i] && view.p < 1) {
        const d = E.DIR[a1.dir] || [0, 0];
        const k = Math.sin(Math.PI * view.p) * 0.14;
        bumpX = d[0] * k; bumpY = d[1] * k;
      }
      let alpha = 1;
      let erasing = 0;
      if (!a1.alive) {
        if (a0.alive) { erasing = Math.min(1, view.p); alpha = 1 - erasing; }
        else continue;
      }
      const col = isP ? null : i;
      items.push({
        row: Math.ceil(ay - 0.001), z: 3 + (isP ? 1 : 0), f: () => {
          drawTick((ax + 0.5 + bumpX) * T, (ay + 0.62 + bumpY) * T, T, {
            echo: col, alpha: alpha * (isP ? 1 : 0.82), dir: a1.dir, hop, time, idx: i, moved, p: view.p,
            trailFrom: moved && !isP ? [(a0.x + 0.5) * T, (a0.y + 0.62) * T] : null,
            caught: isP && view.caught, erasing,
          });
        },
      });
    }
    items.sort((a, b) => a.row - b.row || a.z - b.z);
    let ii = 0;
    for (let y = 0; y < lv.h + 1; y++) {
      const wr = y < lv.h ? L.wallRows[y] : null;
      if (wr) cx.drawImage(wr.c, ox + wr.x, oy + wr.y, wr.w, wr.h);
      cx.save(); cx.translate(ox, oy);
      while (ii < items.length && items[ii].row <= y) { items[ii].f(); ii++; }
      cx.restore();
    }
    cx.save(); cx.translate(ox, oy);
    while (ii < items.length) { items[ii].f(); ii++; }
    // 빛줄기
    drawBeams(lv, view.p >= 0.5 ? sTo : sFrom, T, wh, time);
    // 말풍선
    if (view.bubble) drawBubble(view.bubble, T, time);
    cx.restore();
    cx.restore();
  };

  function isOcc(s, x, y) {
    for (const a of s.actors) if (a.alive && a.x === x && a.y === y) return true;
    for (const b of s.boxes) if (b.alive && b.x === x && b.y === y) return true;
    return false;
  }

  function drawPlate(px, py, T, ch, pressed, time) {
    const c = CH_COL[ch];
    const inset = T * 0.17, sz = T - inset * 2;
    const sink = pressed * T * 0.03;
    // 홈
    rr(cx, px + inset - 2, py + inset - 1, sz + 4, sz + 4, T * 0.1);
    cx.fillStyle = 'rgba(0,0,0,0.35)'; cx.fill();
    rr(cx, px + inset, py + inset + sink, sz, sz, T * 0.09);
    const g = cx.createLinearGradient(0, py + inset, 0, py + inset + sz);
    g.addColorStop(0, shade('#6b6585', 0.1 - pressed * 0.1)); g.addColorStop(1, '#3a3550');
    cx.fillStyle = g; cx.fill();
    cx.strokeStyle = c; cx.globalAlpha = 0.5 + pressed * 0.5; cx.lineWidth = 2; cx.stroke(); cx.globalAlpha = 1;
    // 무늬
    const mx = px + T / 2, my = py + T / 2 + sink;
    cx.strokeStyle = c; cx.lineWidth = 1.5; cx.globalAlpha = 0.45 + pressed * 0.55;
    cx.beginPath(); cx.arc(mx, my, sz * 0.26, 0, 6.283); cx.stroke();
    cx.font = `bold ${Math.round(T * 0.22)}px "Gowun Dodum", sans-serif`;
    cx.fillStyle = c; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(CH_NAME[ch], mx, my + 1);
    cx.globalAlpha = 1;
    if (pressed > 0.02) {
      cx.save(); cx.globalCompositeOperation = 'lighter';
      const gg = cx.createRadialGradient(mx, my, 0, mx, my, T * 0.7);
      gg.addColorStop(0, `rgba(${CH_RGB[ch]},${0.4 * pressed})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gg; cx.fillRect(mx - T, my - T, T * 2, T * 2);
      cx.restore();
    }
  }

  function drawLeverBase(px, py, T, ch, on) {
    const c = CH_COL[ch];
    const mx = px + T / 2, my = py + T * 0.62;
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    cx.beginPath(); cx.ellipse(mx, my + 2, T * 0.3, T * 0.14, 0, 0, 6.283); cx.fill();
    const g = cx.createLinearGradient(0, my - T * 0.12, 0, my + T * 0.12);
    g.addColorStop(0, '#77708f'); g.addColorStop(1, '#3d3852');
    cx.fillStyle = g;
    cx.beginPath(); cx.ellipse(mx, my, T * 0.28, T * 0.12, 0, 0, 6.283); cx.fill();
    cx.strokeStyle = c; cx.globalAlpha = 0.35 + on * 0.5; cx.lineWidth = 2; cx.stroke(); cx.globalAlpha = 1;
    // 손잡이
    const ang = lerp(-0.75, 0.75, on);
    const hx = mx + Math.sin(ang) * T * 0.34, hy = my - Math.cos(ang) * T * 0.34;
    cx.strokeStyle = '#d8d0ec'; cx.lineWidth = Math.max(2, T * 0.06); cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(hx, hy); cx.stroke();
    cx.fillStyle = c;
    cx.beginPath(); cx.arc(hx, hy, T * 0.08, 0, 6.283); cx.fill();
    if (on > 0.5) {
      cx.save(); cx.globalCompositeOperation = 'lighter';
      const gg = cx.createRadialGradient(hx, hy, 0, hx, hy, T * 0.4);
      gg.addColorStop(0, `rgba(${CH_RGB[ch]},0.5)`); gg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gg; cx.fillRect(hx - T * 0.4, hy - T * 0.4, T * 0.8, T * 0.8);
      cx.restore();
    }
    cx.font = `bold ${Math.round(T * 0.18)}px "Gowun Dodum", sans-serif`;
    cx.fillStyle = c; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(on > 0.5 ? 'ON' : 'OFF', mx, py + T * 0.9);
  }

  function drawDoor(px, py, T, wh, d, open, time) {
    const c = CH_COL[d.ch];
    // 바닥 홈
    cx.fillStyle = 'rgba(0,0,0,0.45)';
    cx.fillRect(px + T * 0.06, py + T * 0.72, T * 0.88, T * 0.1);
    cx.fillStyle = c; cx.globalAlpha = 0.35 + 0.4 * open;
    cx.fillRect(px + T * 0.06, py + T * 0.72, T * 0.88, 2);
    cx.globalAlpha = 1;
    const closed = 1 - open;
    if (closed < 0.02) return;
    const full = T * 0.62 + wh;
    const hh = full * closed;
    const base = py + T * 0.77;
    const top = base - hh;
    // 유리 같은 빛막
    const g = cx.createLinearGradient(0, top, 0, base);
    g.addColorStop(0, `rgba(${CH_RGB[d.ch]},0.42)`); g.addColorStop(1, `rgba(${CH_RGB[d.ch]},0.12)`);
    cx.fillStyle = g; cx.fillRect(px + T * 0.08, top, T * 0.84, hh);
    // 창살
    cx.fillStyle = shade(c, -0.25);
    const bars = 4;
    for (let i = 0; i < bars; i++) {
      const bx = px + T * 0.1 + (i + 0.5) * (T * 0.8 / bars) - T * 0.035;
      cx.fillRect(bx, top, T * 0.07, hh);
      cx.fillStyle = c; cx.fillRect(bx, top, T * 0.025, hh); cx.fillStyle = shade(c, -0.25);
    }
    // 윗 테
    cx.fillStyle = c;
    cx.fillRect(px + T * 0.04, top - T * 0.05, T * 0.92, T * 0.1);
    if (d.inv) {
      // 반대 문: 줄무늬
      cx.save();
      cx.beginPath(); cx.rect(px + T * 0.04, top - T * 0.05, T * 0.92, T * 0.1); cx.clip();
      cx.fillStyle = 'rgba(20,10,30,0.85)';
      for (let k = -2; k < 8; k++) { cx.beginPath(); const sx = px + k * T * 0.16; cx.moveTo(sx, top + T * 0.05); cx.lineTo(sx + T * 0.08, top - T * 0.05); cx.lineTo(sx + T * 0.16, top - T * 0.05); cx.lineTo(sx + T * 0.08, top + T * 0.05); cx.closePath(); cx.fill(); }
      cx.restore();
    }
    cx.font = `bold ${Math.round(T * 0.2)}px "Gowun Dodum", sans-serif`;
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (hh > T * 0.35) {
      cx.fillStyle = 'rgba(10,8,20,0.75)';
      cx.beginPath(); cx.arc(px + T / 2, top + hh * 0.45, T * 0.15, 0, 6.283); cx.fill();
      cx.fillStyle = c;
      cx.fillText(d.inv ? '¬' + CH_NAME[d.ch] : CH_NAME[d.ch].toUpperCase(), px + T / 2, top + hh * 0.45 + 1);
    }
    // 빛
    cx.save(); cx.globalCompositeOperation = 'lighter';
    const gg = cx.createRadialGradient(px + T / 2, base, 0, px + T / 2, base, T * 0.8);
    gg.addColorStop(0, `rgba(${CH_RGB[d.ch]},${0.25 * closed})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gg; cx.fillRect(px - T * 0.3, base - T, T * 1.6, T * 1.4);
    cx.restore();
  }

  function drawBox(px, py, T, wh, sink) {
    const bh = T * 0.36 * (1 - sink);
    const x = px + T * 0.1, w = T * 0.8;
    const yTop = py + T * 0.08 - bh + sink * T * 0.3;
    // 그림자
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(cx, x + 2, py + T * 0.2, w, T * 0.74, T * 0.08); cx.fill();
    // 앞면
    const fy = yTop + T * 0.7;
    const fg = cx.createLinearGradient(0, fy, 0, fy + bh);
    fg.addColorStop(0, '#7a5132'); fg.addColorStop(1, '#4a2f1d');
    cx.fillStyle = fg; cx.fillRect(x, fy, w, bh);
    // 윗면
    const tg = cx.createLinearGradient(0, yTop, 0, yTop + T * 0.7);
    tg.addColorStop(0, '#c08a55'); tg.addColorStop(1, '#9a6a3e');
    cx.fillStyle = tg; rr(cx, x, yTop, w, T * 0.7, T * 0.05); cx.fill();
    // 판자 무늬
    cx.strokeStyle = 'rgba(70,40,20,0.45)'; cx.lineWidth = Math.max(1, T * 0.025);
    cx.beginPath(); cx.moveTo(x + w * 0.1, yTop + T * 0.1); cx.lineTo(x + w * 0.9, yTop + T * 0.6); cx.stroke();
    cx.strokeRect(x + T * 0.06, yTop + T * 0.06, w - T * 0.12, T * 0.58);
    // 놋쇠 모서리
    cx.fillStyle = theme.trim;
    const cs = T * 0.1;
    for (const [ax, ay] of [[x, yTop], [x + w - cs, yTop], [x, yTop + T * 0.7 - cs], [x + w - cs, yTop + T * 0.7 - cs]]) cx.fillRect(ax, ay, cs, cs);
    cx.fillStyle = 'rgba(255,255,255,0.15)'; cx.fillRect(x, yTop, w, 2);
  }

  function drawBell(bx, by, T, time, won) {
    const bob = Math.sin(time * 0.0025) * T * 0.04;
    const swing = won ? Math.sin(time * 0.02) * 0.4 : Math.sin(time * 0.0018) * 0.06;
    const y = by - T * 0.42 + bob;
    cx.save();
    cx.globalCompositeOperation = 'lighter';
    const hg = cx.createRadialGradient(bx, y, 0, bx, y, T * 1.0);
    hg.addColorStop(0, 'rgba(255,214,120,0.35)'); hg.addColorStop(1, 'rgba(255,214,120,0)');
    cx.fillStyle = hg; cx.fillRect(bx - T, y - T, T * 2, T * 2);
    // 빛살
    cx.strokeStyle = 'rgba(255,220,150,0.12)'; cx.lineWidth = T * 0.06;
    for (let i = 0; i < 8; i++) {
      const a = time * 0.0004 + i * Math.PI / 4;
      cx.beginPath(); cx.moveTo(bx + Math.cos(a) * T * 0.35, y + Math.sin(a) * T * 0.35); cx.lineTo(bx + Math.cos(a) * T * 0.75, y + Math.sin(a) * T * 0.75); cx.stroke();
    }
    cx.restore();
    // 그림자
    cx.fillStyle = 'rgba(0,0,0,0.3)';
    cx.beginPath(); cx.ellipse(bx, by + T * 0.06, T * 0.2, T * 0.07, 0, 0, 6.283); cx.fill();
    cx.save();
    cx.translate(bx, y - T * 0.2); cx.rotate(swing); cx.translate(0, T * 0.2);
    const s = T * 0.3;
    const g = cx.createLinearGradient(-s, 0, s, 0);
    g.addColorStop(0, '#a8742a'); g.addColorStop(0.35, '#ffe39a'); g.addColorStop(0.6, '#f0b84a'); g.addColorStop(1, '#8a5a1c');
    cx.fillStyle = g;
    cx.beginPath();
    cx.moveTo(-s * 0.35, -s * 0.75);
    cx.quadraticCurveTo(-s * 0.45, -s * 1.0, 0, -s * 1.0);
    cx.quadraticCurveTo(s * 0.45, -s * 1.0, s * 0.35, -s * 0.75);
    cx.quadraticCurveTo(s * 0.5, s * 0.1, s * 0.95, s * 0.45);
    cx.lineTo(-s * 0.95, s * 0.45);
    cx.quadraticCurveTo(-s * 0.5, s * 0.1, -s * 0.35, -s * 0.75);
    cx.closePath(); cx.fill();
    cx.fillStyle = '#7a4c16';
    cx.beginPath(); cx.ellipse(0, s * 0.45, s * 0.95, s * 0.14, 0, 0, 6.283); cx.fill();
    cx.fillStyle = '#ffe9b0';
    cx.beginPath(); cx.arc(0, s * 0.58, s * 0.13, 0, 6.283); cx.fill();
    cx.fillStyle = '#c88e34';
    cx.beginPath(); cx.arc(0, -s * 1.05, s * 0.14, 0, 6.283); cx.fill();
    cx.restore();
  }

  function drawEye(em, T, wh, lid, time) {
    const px = em.x * T, py = em.y * T;
    const cxp = px + T / 2, cyp = py - wh + T / 2;
    const col = em.blue ? '#6fb8ff' : '#ff3d5e';
    const rgb = em.blue ? '111,184,255' : '255,61,94';
    // 받침
    cx.fillStyle = 'rgba(10,6,18,0.8)';
    cx.beginPath(); cx.arc(cxp, cyp, T * 0.3, 0, 6.283); cx.fill();
    cx.strokeStyle = theme.trim; cx.globalAlpha = 0.6; cx.lineWidth = 2; cx.stroke(); cx.globalAlpha = 1;
    // 방향 표시
    cx.fillStyle = col; cx.globalAlpha = 0.6;
    cx.beginPath();
    const ax = cxp + em.dx * T * 0.36, ay = cyp + em.dy * T * 0.36;
    cx.moveTo(ax + em.dx * T * 0.1, ay + em.dy * T * 0.1);
    cx.lineTo(ax - em.dy * T * 0.08, ay + em.dx * T * 0.08);
    cx.lineTo(ax + em.dy * T * 0.08, ay - em.dx * T * 0.08);
    cx.closePath(); cx.fill(); cx.globalAlpha = 1;
    if (em.blue) {
      // 수정 렌즈
      cx.save(); cx.translate(cxp, cyp); cx.rotate(time * 0.001);
      cx.fillStyle = col;
      cx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const r = (i % 2 ? 0.13 : 0.2) * T * (0.5 + 0.5 * lid); cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      cx.closePath(); cx.fill();
      cx.restore();
    } else {
      // 눈
      const open = lid * (0.85 + 0.15 * Math.sin(time * 0.004));
      cx.fillStyle = '#ffe9ef';
      cx.beginPath(); cx.ellipse(cxp, cyp, T * 0.2, T * 0.14 * open + 0.5, 0, 0, 6.283); cx.fill();
      if (open > 0.15) {
        cx.fillStyle = col;
        cx.beginPath(); cx.arc(cxp + em.dx * T * 0.05, cyp + em.dy * T * 0.04, T * 0.08 * Math.min(1, open * 1.5), 0, 6.283); cx.fill();
        cx.fillStyle = '#200';
        cx.beginPath(); cx.arc(cxp + em.dx * T * 0.06, cyp + em.dy * T * 0.05, T * 0.035, 0, 6.283); cx.fill();
      } else {
        cx.strokeStyle = '#ffd7df'; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(cxp - T * 0.18, cyp); cx.quadraticCurveTo(cxp, cyp + T * 0.08, cxp + T * 0.18, cyp); cx.stroke();
      }
    }
    if (lid > 0.1) {
      cx.save(); cx.globalCompositeOperation = 'lighter';
      const g = cx.createRadialGradient(cxp, cyp, 0, cxp, cyp, T * 0.7);
      g.addColorStop(0, `rgba(${rgb},${0.45 * lid})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.fillRect(cxp - T, cyp - T, T * 2, T * 2);
      cx.restore();
    }
  }

  function drawBeams(lv, s, T, wh, time) {
    const bms = E.beams(lv, s);
    cx.save();
    cx.globalCompositeOperation = 'lighter';
    for (const bm of bms) {
      if (bm.off) continue;
      const em = bm.e;
      const rgb = em.blue ? '111,184,255' : '255,61,94';
      const lift = T * 0.3;
      const sx = (em.x + 0.5) * T + em.dx * T * 0.3, sy = (em.y + 0.5) * T - wh + em.dy * T * 0.3;
      let n = bm.cells.length;
      let ex, ey;
      const hitHalf = bm.hit && (bm.hit.what === 'box' || bm.hit.what === 'echo' || bm.hit.what === 'player' || bm.hit.what === 'door');
      if (bm.hit && bm.hit.what === 'player' && !em.blue) n -= 1;
      const endCell = n > 0 ? bm.cells[n - 1] : { x: em.x, y: em.y };
      ex = (endCell.x + 0.5) * T + em.dx * T * 0.5; ey = (endCell.y + 0.5) * T - lift + em.dy * T * 0.5;
      if (hitHalf) { ex += em.dx * T * 0.15; ey += em.dy * T * 0.15; }
      if (bm.hit && bm.hit.what === 'player' && !em.blue) { ex += em.dx * T * 0.35; ey += em.dy * T * 0.35; }
      const flick = 0.85 + 0.15 * Math.sin(time * 0.03 + em.x * 3);
      // 바닥에 비치는 빛
      for (const c of bm.cells) {
        const g = cx.createRadialGradient((c.x + 0.5) * T, (c.y + 0.55) * T, 0, (c.x + 0.5) * T, (c.y + 0.55) * T, T * 0.6);
        g.addColorStop(0, `rgba(${rgb},0.16)`); g.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = g; cx.fillRect(c.x * T - T * 0.1, c.y * T - T * 0.1, T * 1.2, T * 1.2);
      }
      cx.lineCap = 'round';
      cx.strokeStyle = `rgba(${rgb},${0.18 * flick})`; cx.lineWidth = T * 0.34;
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke();
      cx.strokeStyle = `rgba(${rgb},${0.45 * flick})`; cx.lineWidth = T * 0.12;
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke();
      cx.strokeStyle = `rgba(255,255,255,${0.85 * flick})`; cx.lineWidth = Math.max(1.5, T * 0.035);
      cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke();
      // 끝 불꽃
      const hg = cx.createRadialGradient(ex, ey, 0, ex, ey, T * 0.35);
      hg.addColorStop(0, `rgba(255,255,255,0.7)`); hg.addColorStop(0.3, `rgba(${rgb},0.5)`); hg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = hg; cx.fillRect(ex - T * 0.4, ey - T * 0.4, T * 0.8, T * 0.8);
      const sk = em.x + ',' + em.y;
      if (!sparkT[sk] || time - sparkT[sk] > 90) { sparkT[sk] = time; spark(ex + R.ox, ey + R.oy, em.blue ? '#a9d6ff' : '#ff8aa0', 1, 0.6, 0.35); }
    }
    cx.restore();
  }

  function drawForecast(paths, sNow, T) {
    cx.save();
    paths.forEach((path, i) => {
      const a = sNow.actors[i];
      if (!a || !a.alive || !path.length) return;
      const rgb = ECHO_RGB[i % 3];
      cx.strokeStyle = `rgba(${rgb},0.45)`; cx.lineWidth = Math.max(2, T * 0.05);
      cx.setLineDash([T * 0.08, T * 0.12]); cx.lineCap = 'round';
      cx.beginPath();
      cx.moveTo((a.x + 0.5) * T, (a.y + 0.6) * T);
      let last = null;
      for (const q of path) {
        if (!q.alive) break;
        cx.lineTo((q.x + 0.5) * T, (q.y + 0.6) * T); last = q;
      }
      cx.stroke(); cx.setLineDash([]);
      // 다음 한 걸음
      const nx = path[0];
      if (nx && nx.alive && (nx.x !== a.x || nx.y !== a.y)) {
        const mx = (nx.x + 0.5) * T, my = (nx.y + 0.6) * T;
        cx.fillStyle = `rgba(${rgb},0.55)`;
        cx.beginPath(); cx.ellipse(mx, my, T * 0.13, T * 0.07, 0, 0, 6.283); cx.fill();
      }
      if (last && path.length > 1) {
        const mx = (last.x + 0.5) * T, my = (last.y + 0.6) * T;
        cx.strokeStyle = `rgba(${rgb},0.6)`; cx.lineWidth = 2;
        cx.beginPath(); cx.ellipse(mx, my, T * 0.22, T * 0.1, 0, 0, 6.283); cx.stroke();
      }
      const dead = path.find(q => !q.alive);
      if (dead) {
        const prev = path[path.indexOf(dead) - 1] || a;
        const mx = (prev.x + 0.5) * T, my = (prev.y + 0.45) * T;
        cx.strokeStyle = 'rgba(140,200,255,0.9)'; cx.lineWidth = 3;
        const k = T * 0.12;
        cx.beginPath(); cx.moveTo(mx - k, my - k); cx.lineTo(mx + k, my + k); cx.moveTo(mx + k, my - k); cx.lineTo(mx - k, my + k); cx.stroke();
      }
    });
    cx.restore();
  }

  // ───────── 주인공 '틱' ─────────
  function drawTick(x, y, T, o) {
    const r = T * 0.27;
    const hop = o.hop || 0;
    const isEcho = o.echo !== null && o.echo !== undefined;
    const rgb = isEcho ? ECHO_RGB[o.echo % 3] : '255,200,120';
    const bodyY = y - r * 1.05 - hop;
    const squash = o.moved ? 1 + Math.sin(Math.PI * Math.min(1, o.p)) * 0.06 : 1;
    cx.save();
    cx.globalAlpha = o.alpha;
    // 그림자
    cx.fillStyle = 'rgba(0,0,0,0.35)';
    cx.beginPath(); cx.ellipse(x, y + T * 0.02, r * 0.85 * (1 - hop / T), r * 0.3, 0, 0, 6.283); cx.fill();
    // 잔상
    if (o.trailFrom && o.p < 1) {
      for (let k = 1; k <= 3; k++) {
        const t = Math.max(0, Math.min(1, ease(Math.min(1, o.p)) - k * 0.15));
        const tx = lerp(o.trailFrom[0], x, t), ty = lerp(o.trailFrom[1], y, t);
        cx.fillStyle = `rgba(${rgb},${0.12 / k})`;
        cx.beginPath(); cx.arc(tx, ty - r * 1.05, r, 0, 6.283); cx.fill();
      }
    }
    // 빛
    cx.save(); cx.globalCompositeOperation = 'lighter';
    const gg = cx.createRadialGradient(x, bodyY, 0, x, bodyY, r * 2.6);
    gg.addColorStop(0, `rgba(${rgb},${isEcho ? 0.28 : 0.32})`); gg.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gg; cx.fillRect(x - r * 3, bodyY - r * 3, r * 6, r * 6);
    cx.restore();
    // 발
    const ft = Math.sin((o.time || 0) * 0.01) * (o.moved && o.p < 1 ? r * 0.15 : 0);
    cx.fillStyle = isEcho ? `rgba(${rgb},0.9)` : '#b07a34';
    cx.beginPath(); cx.ellipse(x - r * 0.42, y - r * 0.12 - Math.max(0, ft) - hop * 0.3, r * 0.26, r * 0.16, 0, 0, 6.283); cx.fill();
    cx.beginPath(); cx.ellipse(x + r * 0.42, y - r * 0.12 - Math.max(0, -ft) - hop * 0.3, r * 0.26, r * 0.16, 0, 0, 6.283); cx.fill();
    // 태엽 손잡이(머리 위)
    cx.fillStyle = isEcho ? `rgba(${rgb},0.95)` : '#d9a24a';
    cx.fillRect(x - r * 0.12, bodyY - r * 1.28, r * 0.24, r * 0.32);
    cx.beginPath(); cx.ellipse(x, bodyY - r * 1.32, r * 0.3, r * 0.14, 0, 0, 6.283); cx.fill();
    // 몸(회중시계)
    cx.save();
    cx.translate(x, bodyY); cx.scale(1 / squash, squash);
    const bg = cx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    if (isEcho) { bg.addColorStop(0, `rgba(240,250,255,0.95)`); bg.addColorStop(1, `rgba(${rgb},0.9)`); }
    else { bg.addColorStop(0, '#fffaf0'); bg.addColorStop(0.7, '#ffe8c0'); bg.addColorStop(1, '#f2c27a'); }
    cx.fillStyle = bg;
    cx.beginPath(); cx.arc(0, 0, r, 0, 6.283); cx.fill();
    cx.lineWidth = Math.max(2, r * 0.16);
    cx.strokeStyle = isEcho ? `rgba(${rgb},1)` : '#c98d3a';
    cx.stroke();
    // 눈금
    cx.strokeStyle = isEcho ? 'rgba(40,60,90,0.35)' : 'rgba(120,80,30,0.45)'; cx.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      if (i === 4 || i === 5 || i === 7 || i === 8) continue;
      cx.beginPath(); cx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); cx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); cx.stroke();
    }
    // 눈 (바라보는 쪽으로)
    const d = E.DIR[o.dir] || [0, 1];
    const lx = d[0] * r * 0.18, ly = d[1] * r * 0.12;
    const blink = Math.sin((o.time || 0) * 0.0021 + (o.idx || 0) * 1.7) > 0.985 ? 0.15 : 1;
    cx.fillStyle = isEcho ? 'rgba(20,40,70,0.85)' : '#3a2410';
    if (o.caught) {
      cx.strokeStyle = '#3a2410'; cx.lineWidth = 2;
      for (const s of [-1, 1]) { const ex = s * r * 0.32 + lx; cx.beginPath(); cx.moveTo(ex - r * 0.1, ly - r * 0.1); cx.lineTo(ex + r * 0.1, ly + r * 0.1); cx.moveTo(ex + r * 0.1, ly - r * 0.1); cx.lineTo(ex - r * 0.1, ly + r * 0.1); cx.stroke(); }
    } else {
      cx.beginPath(); cx.ellipse(-r * 0.3 + lx, ly, r * 0.09, r * 0.15 * blink, 0, 0, 6.283); cx.fill();
      cx.beginPath(); cx.ellipse(r * 0.3 + lx, ly, r * 0.09, r * 0.15 * blink, 0, 0, 6.283); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,0.9)';
      cx.beginPath(); cx.arc(-r * 0.27 + lx, ly - r * 0.06, r * 0.035, 0, 6.283); cx.fill();
      cx.beginPath(); cx.arc(r * 0.33 + lx, ly - r * 0.06, r * 0.035, 0, 6.283); cx.fill();
    }
    // 볼
    cx.fillStyle = isEcho ? 'rgba(255,255,255,0.25)' : 'rgba(255,130,110,0.35)';
    cx.beginPath(); cx.ellipse(-r * 0.52 + lx * 0.5, r * 0.25, r * 0.13, r * 0.08, 0, 0, 6.283); cx.fill();
    cx.beginPath(); cx.ellipse(r * 0.52 + lx * 0.5, r * 0.25, r * 0.13, r * 0.08, 0, 0, 6.283); cx.fill();
    // 반짝임
    cx.fillStyle = 'rgba(255,255,255,0.55)';
    cx.beginPath(); cx.ellipse(-r * 0.45, -r * 0.55, r * 0.2, r * 0.1, -0.6, 0, 6.283); cx.fill();
    cx.restore();
    // 메아리 번호
    if (isEcho) {
      cx.font = `bold ${Math.round(T * 0.2)}px "Gowun Dodum", sans-serif`;
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      const nx = x + r * 0.95, ny = bodyY - r * 0.95;
      cx.fillStyle = 'rgba(10,14,30,0.8)';
      cx.beginPath(); cx.arc(nx, ny, T * 0.13, 0, 6.283); cx.fill();
      cx.fillStyle = `rgb(${rgb})`; cx.fillText(String(o.echo + 1), nx, ny + 1);
    }
    cx.restore();
  }
  R.drawTickAt = function (x, y, T, o) { drawTick(x, y, T, Object.assign({ alpha: 1, dir: 'D', hop: 0, time: performance.now(), p: 1 }, o)); };
  R.drawBellAt = function (x, y, T, time, won) { drawBell(x, y, T, time, won); };

  function drawBubble(b, T, time) {
    const x = (b.x + 0.5) * T, y = (b.y) * T - T * 0.75 + Math.sin(time * 0.005) * 3;
    cx.font = `bold ${Math.max(13, Math.round(T * 0.26))}px "Gowun Dodum", sans-serif`;
    const w = cx.measureText(b.text).width + 22, h = Math.max(26, T * 0.46);
    cx.fillStyle = 'rgba(255,246,225,0.96)';
    rr(cx, x - w / 2, y - h, w, h, h / 2); cx.fill();
    cx.beginPath(); cx.moveTo(x - 6, y - 1); cx.lineTo(x + 6, y - 1); cx.lineTo(x, y + 7); cx.closePath(); cx.fill();
    cx.fillStyle = '#4a2c10'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(b.text, x, y - h / 2 + 1);
  }

  // ───────── 입자 ─────────
  const sparkT = {};
  function spark(x, y, color, n, speed = 1, life = 1) {
    if (particles.length > 500) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = (0.5 + Math.random()) * 60 * speed;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20 * life, life: (0.5 + Math.random() * 0.5) * life, max: life, color, r: (2 + Math.random() * 2.5) * (life < 1 ? 0.6 : 1) });
    }
  }
  R.burst = function (cellX, cellY, color, n = 18, speed = 1.5, lift = 0.3) {
    const L = layoutCache; if (!L) return;
    spark(L.ox + (cellX + 0.5) * L.T, L.oy + (cellY + 0.6 - lift) * L.T, color, n, speed);
  };
  R.ring = function (cellX, cellY, color) {
    const L = layoutCache; if (!L) return;
    particles.push({ ring: true, x: L.ox + (cellX + 0.5) * L.T, y: L.oy + (cellY + 0.6) * L.T, life: 0.7, max: 0.7, color, r: L.T * 0.2, grow: L.T * 2.2 });
  };
  R.drawParticles = function (dt) {
    cx.save(); cx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      const k = q.life / q.max;
      if (q.ring) {
        const rr2 = q.r + (1 - k) * q.grow;
        cx.strokeStyle = q.color; cx.globalAlpha = k * 0.8; cx.lineWidth = 3 * k + 1;
        cx.beginPath(); cx.ellipse(q.x, q.y, rr2, rr2 * 0.45, 0, 0, 6.283); cx.stroke();
        continue;
      }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt; q.vx *= 0.98;
      const al = Math.min(1, k * 1.5);
      cx.fillStyle = q.color;
      cx.globalAlpha = al * 0.25; cx.beginPath(); cx.arc(q.x, q.y, q.r * 2, 0, 6.283); cx.fill();
      cx.globalAlpha = al; cx.beginPath(); cx.arc(q.x, q.y, q.r * 0.8, 0, 6.283); cx.fill();
    }
    cx.restore();
    cx.globalAlpha = 1;
  };

  // ───────── 위쪽 정보: 시계 · 촛불 ─────────
  R.drawClock = function (x, y, rad, t, L, tSmooth, time, danger) {
    cx.save();
    cx.translate(x, y);
    // 바탕
    const bg = cx.createRadialGradient(0, -rad * 0.3, rad * 0.1, 0, 0, rad * 1.2);
    bg.addColorStop(0, '#fff6e0'); bg.addColorStop(1, '#e6c98f');
    cx.fillStyle = 'rgba(0,0,0,0.35)'; cx.beginPath(); cx.arc(0, 4, rad + 6, 0, 6.283); cx.fill();
    cx.fillStyle = '#b07a30'; cx.beginPath(); cx.arc(0, 0, rad + 5, 0, 6.283); cx.fill();
    cx.fillStyle = bg; cx.beginPath(); cx.arc(0, 0, rad, 0, 6.283); cx.fill();
    // 지난 박자 부채꼴
    const a0 = -Math.PI / 2, a1 = a0 + (tSmooth / L) * Math.PI * 2;
    cx.fillStyle = danger ? `rgba(255,90,90,${0.3 + 0.15 * Math.sin(time * 0.012)})` : 'rgba(200,140,60,0.28)';
    cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, rad * 0.92, a0, a1); cx.closePath(); cx.fill();
    // 눈금
    for (let i = 0; i < L; i++) {
      const a = a0 + (i / L) * Math.PI * 2;
      const past = i < t;
      cx.strokeStyle = past ? '#8a5418' : '#b69b6c'; cx.lineWidth = i === 0 ? 3 : 2;
      cx.beginPath(); cx.moveTo(Math.cos(a) * rad * 0.78, Math.sin(a) * rad * 0.78); cx.lineTo(Math.cos(a) * rad * 0.94, Math.sin(a) * rad * 0.94); cx.stroke();
    }
    // 종 표시(12시)
    cx.fillStyle = '#c98d3a';
    cx.beginPath(); cx.arc(0, -rad - 9, 5, 0, 6.283); cx.fill();
    // 바늘
    cx.strokeStyle = '#3a2410'; cx.lineWidth = 3; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(a1) * rad * 0.72, Math.sin(a1) * rad * 0.72); cx.stroke();
    cx.fillStyle = '#3a2410'; cx.beginPath(); cx.arc(0, 0, 4, 0, 6.283); cx.fill();
    cx.restore();
  };

  R.drawCandles = function (x, y, total, left, time) {
    for (let i = 0; i < total; i++) {
      const cxp = x - i * 26, lit = i < left;
      // 몸통
      const g = cx.createLinearGradient(cxp - 6, 0, cxp + 6, 0);
      g.addColorStop(0, '#d9cfc0'); g.addColorStop(0.5, '#fffaf0'); g.addColorStop(1, '#bfb3a0');
      cx.fillStyle = g;
      rr(cx, cxp - 6, y - 4, 12, 26, 3); cx.fill();
      cx.fillStyle = '#b07a30'; cx.fillRect(cxp - 9, y + 20, 18, 4);
      cx.strokeStyle = '#333'; cx.lineWidth = 1.5;
      cx.beginPath(); cx.moveTo(cxp, y - 4); cx.lineTo(cxp, y - 9); cx.stroke();
      if (lit) {
        const fl = Math.sin(time * 0.02 + i) * 1.5;
        cx.save(); cx.globalCompositeOperation = 'lighter';
        const hg = cx.createRadialGradient(cxp, y - 14, 0, cxp, y - 14, 22);
        hg.addColorStop(0, 'rgba(255,200,100,0.5)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = hg; cx.fillRect(cxp - 22, y - 36, 44, 44);
        cx.restore();
        cx.fillStyle = '#ffcf5a';
        cx.beginPath(); cx.moveTo(cxp + fl * 0.3, y - 24 - Math.abs(fl)); cx.quadraticCurveTo(cxp + 6, y - 12, cxp, y - 8); cx.quadraticCurveTo(cxp - 6, y - 12, cxp + fl * 0.3, y - 24 - Math.abs(fl)); cx.fill();
        cx.fillStyle = '#fff6d0';
        cx.beginPath(); cx.ellipse(cxp, y - 12, 2, 4, 0, 0, 6.283); cx.fill();
      } else {
        cx.strokeStyle = 'rgba(200,200,220,0.25)'; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(cxp, y - 10);
        cx.bezierCurveTo(cxp + 5, y - 16 + Math.sin(time * 0.003 + i) * 2, cxp - 5, y - 22, cxp + 2, y - 30); cx.stroke();
      }
    }
  };

  // ───────── 아래쪽 시간표 ─────────
  const GLYPH = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  function glyph(act, x, y, s, color) {
    cx.fillStyle = color; cx.strokeStyle = color;
    if (act === 'W') { cx.beginPath(); cx.arc(x, y, s * 0.18, 0, 6.283); cx.fill(); return; }
    const d = GLYPH[act]; if (!d) return;
    cx.beginPath();
    cx.moveTo(x + d[0] * s * 0.38, y + d[1] * s * 0.38);
    cx.lineTo(x - d[0] * s * 0.22 - d[1] * s * 0.3, y - d[1] * s * 0.22 + d[0] * s * 0.3);
    cx.lineTo(x - d[0] * s * 0.22 + d[1] * s * 0.3, y - d[1] * s * 0.22 - d[0] * s * 0.3);
    cx.closePath(); cx.fill();
  }
  R.drawTimeline = function (v) {
    const { L, echoes, cur, states, tNow, time } = v;
    const rows = echoes.length + 1;
    const labelW = 46;
    const cw = Math.max(14, Math.min(30, (W * 0.7 - labelW) / L));
    const rh = 20;
    const totalW = labelW + cw * L + 24;
    const x0 = Math.round((W - totalW) / 2) + labelW;
    const y0 = H - 40 - rows * rh;
    // 판
    cx.fillStyle = 'rgba(8,6,16,0.55)';
    rr(cx, x0 - labelW - 10, y0 - 12, totalW + 20, rows * rh + 22, 10); cx.fill();
    cx.strokeStyle = 'rgba(255,220,160,0.12)'; cx.lineWidth = 1; cx.stroke();
    cx.font = 'bold 12px "Gowun Dodum", sans-serif'; cx.textBaseline = 'middle'; cx.textAlign = 'right';
    const last = states[states.length - 1];
    for (let r = 0; r < rows; r++) {
      const isP = r === rows - 1;
      const y = y0 + r * rh + rh / 2;
      const col = isP ? '#ffd890' : ECHO_COL[r % 3];
      cx.fillStyle = col;
      cx.fillText(isP ? '지금' : '메아리' + (r + 1), x0 - 8, y + 1);
      const rec = isP ? cur : echoes[r];
      // 지워진 박자
      let erasedAt = -1;
      if (!isP) for (let k = 1; k < states.length; k++) if (!states[k].actors[r].alive) { erasedAt = k; break; }
      for (let k = 0; k < L; k++) {
        const x = x0 + k * cw + cw / 2;
        const past = k < tNow;
        cx.fillStyle = past ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
        rr(cx, x - cw / 2 + 1.5, y - rh / 2 + 2, cw - 3, rh - 4, 4); cx.fill();
        const act = rec[k];
        if (!act) continue;
        if (erasedAt > 0 && k >= erasedAt) {
          if (k === erasedAt - 1 + 0) {}
          continue;
        }
        cx.globalAlpha = past ? 0.95 : 0.45;
        glyph(act, x, y, Math.min(cw, rh) * 0.9, col);
        cx.globalAlpha = 1;
      }
      if (erasedAt > 0) {
        const x = x0 + (erasedAt - 1) * cw + cw / 2;
        cx.strokeStyle = '#8fc8ff'; cx.lineWidth = 2;
        cx.beginPath(); cx.moveTo(x - 5, y - 5); cx.lineTo(x + 5, y + 5); cx.moveTo(x + 5, y - 5); cx.lineTo(x - 5, y + 5); cx.stroke();
        cx.fillStyle = 'rgba(8,6,16,0.5)';
        cx.fillRect(x + cw / 2, y - rh / 2 + 2, (L - erasedAt) * cw, rh - 4);
      }
    }
    // 지금 박자 표시
    const tx = x0 + Math.min(tNow, L) * cw;
    cx.strokeStyle = '#ffd890'; cx.lineWidth = 2;
    cx.shadowColor = 'rgba(255,200,120,0.8)'; cx.shadowBlur = 8;
    cx.beginPath(); cx.moveTo(tx, y0 - 6); cx.lineTo(tx, y0 + rows * rh + 4); cx.stroke();
    cx.shadowBlur = 0;
    cx.fillStyle = '#ffd890';
    cx.beginPath(); cx.moveTo(tx - 5, y0 - 10); cx.lineTo(tx + 5, y0 - 10); cx.lineTo(tx, y0 - 4); cx.closePath(); cx.fill();
    // 끝의 종
    const bx = x0 + L * cw + 12, by = y0 + rows * rh / 2;
    cx.fillStyle = '#e0a84a';
    cx.beginPath(); cx.moveTo(bx - 6, by + 6); cx.quadraticCurveTo(bx - 5, by - 7, bx, by - 7); cx.quadraticCurveTo(bx + 5, by - 7, bx + 6, by + 6); cx.closePath(); cx.fill();
    cx.beginPath(); cx.arc(bx, by + 8, 2, 0, 6.283); cx.fill();
    return { x0, y0, cw, rh, rows };
  };

  R.drawText = function (text, x, y, size, color, align = 'left', weight = 'bold', font = '"Gowun Dodum", sans-serif') {
    cx.font = `${weight} ${size}px ${font}`;
    cx.textAlign = align; cx.textBaseline = 'alphabetic';
    cx.fillStyle = color; cx.fillText(text, x, y);
  };
  R.wrapText = function (text, x, y, maxW, lh, size, color) {
    cx.font = `${size}px "Gowun Dodum", sans-serif`;
    cx.fillStyle = color; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (cx.measureText(test).width > maxW && line) { cx.fillText(line, x, yy); line = w; yy += lh; }
      else line = test;
    }
    if (line) cx.fillText(line, x, yy);
    return yy;
  };
  R.fill = function (color, alpha) { cx.save(); cx.globalAlpha = alpha; cx.fillStyle = color; cx.fillRect(0, 0, W, H); cx.restore(); };
  R.ctx = () => cx;
  R.cellToScreen = function (x, y) { const L = layoutCache; return L ? { x: L.ox + (x + 0.5) * L.T, y: L.oy + (y + 0.6) * L.T, T: L.T } : { x: 0, y: 0, T: 40 }; };
  Object.defineProperty(R, 'ox', { get: () => layoutCache ? layoutCache.ox : 0 });
  Object.defineProperty(R, 'oy', { get: () => layoutCache ? layoutCache.oy : 0 });

  root.Render = R;
})(this);
