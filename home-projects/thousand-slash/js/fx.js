/* 시각 효과 — 베기 궤적, 불꽃, 먼지, 피(먹물), 영혼, 불길, 충격파. 숫자·글자는 화면 위에 선명하게 그리도록 hud 목록으로 넘겨요 */
const FX = (function () {
  'use strict';
  const list = [];
  const CAP = 2400;
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const D2R = Math.PI / 180;

  const ICE = ['#ffffff', '#d8f4ff', '#8fd8ff', '#4aa8ff'];
  const FIRE = ['#fff6c0', '#ffd24a', '#ff9a2a', '#ff5a1a'];
  const INK = ['#2a0a2e', '#4a1040', '#6a1a3a', '#1a0620'];
  const BLOOD = ['#5a0a22', '#8a1030', '#3a0818'];
  const FLAME = ['#fff6c0', '#ffd24a', '#ff8a1c', '#e0361a', '#6a1020'];

  function add(p) { if (list.length < CAP) list.push(p); return p; }

  const api = {
    list, ICE, FIRE, INK, BLOOD, FLAME,
    hud: [],            // 이번 프레임에 화면 위에 그릴 글자들 (데미지 숫자, 표시 문구)
    target: null,       // () => {x,y}  영혼이 날아갈 곳
    onSoul: null,       // (value) => void
    onLand: null,       // (x,y,color) => void

    clear() { list.length = 0; },

    // 칼 부딪힐 때 튀는 불꽃 줄
    spark(x, y, dir, n, pw, cols) {
      cols = cols || ICE; pw = pw || 1;
      for (let i = 0; i < n; i++) {
        const a = (dir > 0 ? 0 : Math.PI) + R(-1.15, 1.15), sp = R(90, 250) * pw, life = R(0.12, 0.28);
        add({ t: 'line', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 20, len: R(4, 10), life, max: life, col: pick(cols), add: true });
      }
      for (let i = 0; i < n >> 1; i++) {
        const a = R(0, Math.PI * 2), sp = R(40, 140) * pw, life = R(0.2, 0.4);
        add({ t: 'px', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 300, size: 1, life, max: life, col: pick(cols), add: true });
      }
    },
    star(x, y, size, col, life) { add({ t: 'star', x, y, size, life: life || 0.15, max: life || 0.15, col: col || '#fff', add: true }); },
    puff(x, y, r, col, life) { add({ t: 'glow', x, y, r, life: life || 0.25, max: life || 0.25, col, add: true }); },
    ring(x, y, rx, ry, grow, life, col, thick) { add({ t: 'ring', x, y, rx, ry, grow, life, max: life, col, thick: thick || 2, add: true }); },
    slash(o) {
      add({
        t: 'slash', x: o.x, y: o.y, dir: o.dir, a0: o.a0 * D2R, a1: o.a1 * D2R, rx: o.rx, ry: o.ry,
        th: o.th, tail: o.tail || 0.06, sweep: o.sweep || 0.1, age: 0, life: o.life || 0.24, max: o.life || 0.24,
        cols: o.cols || ['#ffffff', '#bfe9ff', '#5fb3ff'], glow: o.glow || '#6ab8ff', add: false, tilt: (o.tilt || 0) * D2R
      });
    },
    dust(x, y, n, vx) {
      for (let i = 0; i < n; i++) {
        const life = R(0.25, 0.5);
        add({ t: 'px', x: x + R(-5, 5), y: y + R(-1, 1), vx: (vx || 0) * 0.3 + R(-30, 30), vy: R(-30, -8), g: -10, size: 2, shrink: true, life, max: life, col: pick(['#8a7a86', '#6a5a68', '#a09098']), add: false });
      }
    },
    blood(x, y, dir, n, fy, cols) {
      cols = cols || INK;
      for (let i = 0; i < n; i++) {
        const a = (dir > 0 ? 0 : Math.PI) + R(-1.0, 1.0), sp = R(60, 230), life = R(0.4, 0.9);
        add({ t: 'px', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - R(30, 120), g: 560, size: Math.random() < 0.3 ? 2 : 1, life, max: life, col: pick(cols), add: false, fy: fy, land: true });
      }
    },
    // 데미지 숫자
    num(x, y, val, scale, col) { add({ t: 'num', x: x + R(-6, 6), y, vy: -R(55, 80), text: String(val), s: scale || 1, col: col || '#fff', life: 0.8, max: 0.8, add: false }); },
    // 회복량
    heal(x, y, n) { add({ t: 'num', x, y, vy: -40, text: '+' + n, s: 1, col: '#8affb0', life: 0.9, max: 0.9, add: false, heal: true }); },
    // 떠오르는 글자 (막힘, 가드 브레이크 같은 표시)
    label(x, y, text, col, s) { add({ t: 'lab', x, y, vy: -26, text, s: s || 1, col: col || '#fff', life: 1.0, max: 1.0, add: false }); },
    flame(x, y, spread) {
      const life = R(0.35, 0.7);
      add({ t: 'flame', x: x + R(-spread, spread), y, vx: R(-14, 14), vy: -R(30, 90), life, max: life, size: Math.random() < 0.35 ? 2 : 1, add: true });
    },
    soul(x, y, n, val) {
      for (let i = 0; i < n; i++) {
        const a = R(0, Math.PI * 2), sp = R(50, 130);
        add({ t: 'soul', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, age: 0, wait: R(0.22, 0.4), val, life: 3, max: 3, trail: 0, add: true });
      }
    },

    update(dt) {
      let w = 0;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        p.life -= dt;
        if (p.life <= 0 && p.t !== 'slash') continue;
        switch (p.t) {
          case 'px': case 'line': case 'flame':
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.g) p.vy += p.g * dt;
            if (p.t === 'line') { p.vx *= 0.9; p.vy *= 0.9; }
            if (p.t === 'flame') p.vx += Math.sin(p.life * 18 + p.x) * 20 * dt;
            if (p.land && p.fy !== undefined && p.y >= p.fy && p.vy > 0) { if (api.onLand) api.onLand(p.x, p.fy, p.col); continue; }
            break;
          case 'ring': p.rx += p.grow * dt; p.ry += p.grow * 0.35 * dt; break;
          case 'num': p.y += p.vy * dt; p.vy *= 0.9; break;
          case 'lab': p.y += p.vy * dt; p.vy *= 0.94; break;
          case 'slash': p.age += dt; if (p.age >= p.life) continue; break;
          case 'soul': {
            p.age += dt;
            const tg = api.target ? api.target() : null;
            if (p.age < p.wait || !tg) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
            else {
              const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy) || 1, sp = 140 + (p.age - p.wait) * 520;
              p.vx += (dx / d * sp - p.vx) * Math.min(1, dt * 9); p.vy += (dy / d * sp - p.vy) * Math.min(1, dt * 9);
              p.x += p.vx * dt; p.y += p.vy * dt;
              if (d < 9) { if (api.onSoul) api.onSoul(p.val); continue; }
            }
            p.trail -= dt;
            if (p.trail <= 0) { p.trail = 0.025; add({ t: 'px', x: p.x, y: p.y, vx: 0, vy: 0, size: 1, life: 0.22, max: 0.22, col: '#7af0ff', add: true }); }
            p.life = 3;
            break;
          }
        }
        list[w++] = p;
      }
      list.length = w;
    },

    draw(c) {
      api.hud.length = 0;
      let mode = 'source-over';
      for (let i = 0; i < list.length; i++) {
        const p = list[i], m = p.add ? 'lighter' : 'source-over';
        if (m !== mode) { c.globalCompositeOperation = m; mode = m; }
        const k = p.life / p.max;
        switch (p.t) {
          case 'px': {
            c.globalAlpha = Math.min(1, k * 2); c.fillStyle = p.col;
            const s = p.shrink ? Math.max(1, Math.round(p.size * k + 0.5)) : p.size;
            c.fillRect(Math.round(p.x), Math.round(p.y), s, s);
            break;
          }
          case 'flame': {
            c.globalAlpha = Math.min(1, k * 1.6);
            c.fillStyle = FLAME[Math.min(FLAME.length - 1, Math.floor((1 - k) * FLAME.length))];
            c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
            break;
          }
          case 'line': {
            c.globalAlpha = Math.min(1, k * 2.2);
            const sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp, L = Math.max(2, Math.round(p.len * k + 1));
            c.fillStyle = p.col;
            for (let j = 0; j < L; j++) c.fillRect(Math.round(p.x - ux * j), Math.round(p.y - uy * j), 1, 1);
            break;
          }
          case 'star': {
            // 부드러운 번쩍임: 중심은 밝고 십자 빛줄기가 길게 뻗어요
            const t = 1 - k, s = Math.max(1, p.size * (t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7));
            Assets.glowAt(c, p.col, p.x - s * 1.1, p.y - s * 1.1, s * 2.2, s * 2.2);
            c.globalAlpha = 0.9; c.fillStyle = p.col;
            c.fillRect(Math.round(p.x - s), Math.round(p.y), Math.round(s * 2) + 1, 1);
            c.fillRect(Math.round(p.x), Math.round(p.y - s), 1, Math.round(s * 2) + 1);
            c.fillStyle = '#fff'; c.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
            c.globalAlpha = 1;
            break;
          }
          case 'glow': {
            const r = p.r * (0.6 + 0.4 * (1 - k));
            c.globalAlpha = Math.min(1, k * 1.5) * 0.9;
            Assets.glowAt(c, p.col, Math.round(p.x - r), Math.round(p.y - r), Math.round(r * 2), Math.round(r * 2));
            break;
          }
          case 'ring': {
            const a = Math.min(1, k * 1.6);
            c.beginPath(); c.ellipse(p.x, p.y, Math.max(1, p.rx), Math.max(0.5, p.ry), 0, 0, Math.PI * 2);
            c.strokeStyle = p.col; c.lineWidth = Math.max(1, p.thick * k * 2.4 + 1); c.globalAlpha = a * 0.22; c.stroke();
            c.lineWidth = Math.max(0.8, p.thick * k + 0.6); c.globalAlpha = a * 0.85; c.stroke();
            c.globalAlpha = 1;
            break;
          }
          case 'num': api.hud.push({ k: 'num', x: p.x, y: p.y, text: p.text, s: p.s, col: p.col, a: Math.min(1, k * 3), pop: k > 0.85, heal: !!p.heal }); break;
          case 'lab': api.hud.push({ k: 'lab', x: p.x, y: p.y, text: p.text, s: p.s, col: p.col, a: Math.min(1, k * 3), pop: k > 0.9 }); break;
          case 'soul': {
            c.globalAlpha = 1; c.fillStyle = '#7af0ff';
            c.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
            c.fillStyle = '#ffffff'; c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
            c.globalAlpha = 0.5; Assets.glowAt(c, '#5ae0ff', Math.round(p.x - 8), Math.round(p.y - 8), 16, 16);
            break;
          }
          case 'slash': drawSlash(c, p); break;
        }
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  };

  // 초승달 베기 궤적: 부드러운 곡선 + 번지는 빛. 꼬리는 투명하게 사라지고 머리 쪽이 가장 밝아요.
  function ease(u) { return 1 - (1 - u) * (1 - u); }
  function drawSlash(c, p) {
    const sw = p.sweep;
    const head = p.a0 + (p.a1 - p.a0) * ease(Math.min(1, p.age / sw));
    const tailU = Math.min(1, Math.max(0, (p.age - p.tail) / sw));
    const tail = p.a0 + (p.a1 - p.a0) * ease(tailU);
    const span = Math.abs(head - tail);
    if (span < 0.02) return;
    // 사라지는 정도: 처음 수명(max)을 기준으로 계산해요. (남은 수명으로 나누면 0÷0 이 되어 NaN 이 날 수 있어요)
    let fade = 1 - Math.max(0, p.age - sw) / Math.max(0.001, p.max - sw);
    fade = fade > 0 ? Math.min(1, fade) : 0;
    const n = Math.max(8, Math.ceil(p.rx * span * 0.45));
    const cosT = Math.cos(p.tilt), sinT = Math.sin(p.tilt), d = p.dir;
    const pt = (a, r) => {
      const ex = Math.cos(a) * r * d, ey = Math.sin(a) * (p.ry * r / p.rx);
      return [p.x + ex * cosT - ey * sinT, p.y + ex * sinT + ey * cosT];
    };
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.45 * fade;
    Assets.glowAt(c, p.glow, p.x - p.rx * 1.1, p.y - p.rx * 0.8, p.rx * 2.2, p.rx * 1.6);
    const tp = pt(tail, p.rx), hp = pt(head, p.rx);
    const passes = [[1.7, 0.2, p.cols[2], 0.35], [1.0, 0.0, p.cols[1], 0.85], [0.42, 0.0, p.cols[0], 1.0]];
    for (const [tk, off, col, al] of passes) {
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = i / n, a = tail + (head - tail) * u, q = pt(a, p.rx + p.th * off);
        if (i === 0) c.moveTo(q[0], q[1]); else c.lineTo(q[0], q[1]);
      }
      for (let i = n; i >= 0; i--) {
        const u = i / n, a = tail + (head - tail) * u;
        const w = p.th * tk * Math.pow(u, 0.75) * (1 - Math.pow(u, 8) * 0.35);
        const q = pt(a, p.rx + p.th * off - w);
        c.lineTo(q[0], q[1]);
      }
      c.closePath();
      const g = c.createLinearGradient(tp[0], tp[1], hp[0], hp[1]);
      const a1 = al * fade; if (!(a1 >= 0)) continue;
      g.addColorStop(0, Assets.rgbaOf(col, 0)); g.addColorStop(0.55, Assets.rgbaOf(col, a1 * 0.7)); g.addColorStop(1, Assets.rgbaOf(col, a1));
      c.fillStyle = g; c.fill();
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  return api;
})();
