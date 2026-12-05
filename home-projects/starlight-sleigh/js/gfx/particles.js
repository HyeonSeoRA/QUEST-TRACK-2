// 반짝이·눈가루·연기 같은 작은 효과와 화면 흔들림
(function () {
  const U = XS.U;
  const list = [];
  const texts = [];
  const fx = XS.fx = { list, texts, shakeT: 0, shakeMag: 0, flashT: 0, flashCol: '#fff' };

  fx.clear = function () { list.length = 0; texts.length = 0; fx.shakeT = 0; fx.flashT = 0; };

  // kind: 'px' 네모, 'spark' 십자 반짝이, 'ring' 퍼지는 고리, 'smoke' 연기, 'heart' 하트, 'note' 음표
  fx.add = function (p) {
    if (list.length > 700) return;
    p.life = p.life || 0.6; p.max = p.life;
    p.vx = p.vx || 0; p.vy = p.vy || 0; p.g = p.g || 0;
    p.kind = p.kind || 'px'; p.size = p.size || 1; p.col = p.col || '#fff';
    list.push(p);
  };

  fx.burst = function (x, y, n, o) {
    o = o || {};
    const cols = o.cols || ['#fff'];
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, Math.PI * 2), sp = U.rand(o.min || 20, o.max || 90);
      fx.add({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        g: o.g == null ? 120 : o.g, life: U.rand(o.lifeMin || 0.3, o.life || 0.7),
        col: U.pick(cols), size: o.size || (U.chance(0.3) ? 2 : 1), kind: o.kind || 'px', drag: o.drag
      });
    }
  };
  fx.ring = function (x, y, r, col, life) { fx.add({ x, y, kind: 'ring', r0: 2, r1: r, col, life: life || 0.35 }); };
  fx.snowPuff = function (x, y, n) {
    fx.burst(x, y, n || 8, { cols: ['#fff', '#e4ecf7', '#b4c4de'], min: 10, max: 55, up: 30, g: 160, life: 0.55 });
  };
  fx.sparkle = function (x, y, n, cols) {
    fx.burst(x, y, n || 8, { cols: cols || ['#ffd44f', '#fff', '#ff7c8a'], kind: 'spark', min: 15, max: 70, g: 30, life: 0.8 });
  };
  fx.smoke = function (x, y, col) {
    fx.add({ x, y, vx: U.rand(-6, 2), vy: U.rand(-14, -8), kind: 'smoke', col: col || '#c8ced8', life: U.rand(0.9, 1.5), size: 1 });
  };

  // ── 빛을 쓰는 이펙트 (빛 효과가 꺼져 있으면 저절로 안 보인다) ──
  fx.glow = function (x, y, r, col, life, a) { fx.add({ x, y, kind: 'glow', r1: r, col: col || '#fff', life: life || 0.3, a }); };
  fx.beam = function (x, y, h, col, life) { fx.add({ x, y, kind: 'beam', h, w: 9, col: col || '#fff', life: life || 0.45 }); };
  fx.shock = function (x, y, r, col, life) { fx.add({ x, y, kind: 'shock', r0: 3, r1: r, col: col || '#fff', life: life || 0.35 }); };
  fx.confetti = function (x, y, n) {
    const cols = ['#ff5a4a', '#ffd44f', '#7ade84', '#5cc8f2', '#ff58a6', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + U.rand(-1.1, 1.1), sp = U.rand(40, 130);
      fx.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 170, drag: 1.6, life: U.rand(0.7, 1.3), col: U.pick(cols), kind: 'confetti' });
    }
  };

  // 떠오르는 글자 (UI 층에 그림)
  fx.text = function (x, y, str, col, size) {
    texts.push({ x, y, str, col: col || '#fff', size: size || 10, t: 0, life: 0.9 });
  };

  fx.shake = function (mag, time) {
    if (!XS.save.data.settings.shake) return;
    if (mag >= fx.shakeMag || fx.shakeT <= 0) { fx.shakeMag = mag; fx.shakeT = time || 0.25; }
  };
  fx.flash = function (col, time) { fx.flashCol = col || '#fff'; fx.flashT = time || 0.15; fx.flashMax = fx.flashT; };

  fx.update = function (dt, scroll) {
    for (const p of list) {
      p.life -= dt;
      if (p.life <= 0) { p.dead = true; continue; }
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += (p.vx - (p.world ? scroll : 0)) * dt;
      p.y += p.vy * dt;
    }
    U.sweep(list);
    for (const t of texts) { t.t += dt; t.y -= 22 * dt; if (t.t > t.life) t.dead = true; }
    U.sweep(texts);
    if (fx.shakeT > 0) fx.shakeT -= dt;
    if (fx.flashT > 0) fx.flashT -= dt;
  };

  fx.offset = function () {
    if (fx.shakeT <= 0) return [0, 0];
    const m = fx.shakeMag * Math.min(1, fx.shakeT * 6);
    return [Math.round(U.rand(-m, m)), Math.round(U.rand(-m, m))];
  };

  fx.draw = function (g) {
    for (const p of list) {
      const k = p.life / p.max;
      const x = Math.round(p.x), y = Math.round(p.y);
      g.fillStyle = p.col;
      if (p.kind === 'px') {
        g.globalAlpha = k < 0.3 ? k / 0.3 : 1;
        g.fillRect(x, y, p.size, p.size);
      } else if (p.kind === 'spark') {
        g.globalAlpha = Math.min(1, k * 2);
        if (k > 0.5) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
        else g.fillRect(x, y, 1, 1);
      } else if (p.kind === 'ring') {
        g.globalAlpha = k;
        XS.px.ring(g, x, y, p.r0 + (p.r1 - p.r0) * U.easeOut(1 - k), p.col);
      } else if (p.kind === 'smoke') {
        g.globalAlpha = k * 0.5;
        const r = 1 + (1 - k) * 3;
        XS.px.ell(g, x, y, r, r, p.col);
      } else if (p.kind === 'heart') {
        g.globalAlpha = Math.min(1, k * 2);
        g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2);
        g.fillRect(x - 2, y, 5, 2); g.fillRect(x - 1, y + 2, 3, 1); g.fillRect(x, y + 3, 1, 1);
      } else if (p.kind === 'glow') {           // 번쩍 퍼졌다 사라지는 빛
        const r = p.r1 * (0.45 + 0.55 * (1 - k));
        XS.light(p.x, p.y, r, r, p.col, k * (p.a || 0.8));
      } else if (p.kind === 'beam') {           // 위로 솟는 빛기둥
        XS.light(p.x, p.y - p.h * 0.45, p.w * (0.5 + k * 0.6), p.h * (1.1 - k * 0.3), p.col, k * 0.85);
      } else if (p.kind === 'shock') {          // 매끈하게 퍼지는 충격파 고리
        XS.shock(p.x, p.y, p.r0 + (p.r1 - p.r0) * U.easeOut(1 - k), p.col, k * 0.8, 0.8 + k * 2.2);
      } else if (p.kind === 'confetti') {       // 팔랑거리는 색종이
        g.globalAlpha = Math.min(1, k * 3);
        const wide = Math.sin(p.life * 16 + p.x) > 0;
        g.fillRect(x, y, wide ? 2 : 1, wide ? 1 : 2);
      } else if (p.kind === 'note') {
        g.globalAlpha = Math.min(1, k * 2);
        g.fillRect(x, y - 4, 1, 5); g.fillRect(x - 2, y, 3, 2); g.fillRect(x + 1, y - 4, 2, 1);
      }
    }
    g.globalAlpha = 1;
  };

  fx.drawTexts = function (c) {
    for (const t of texts) {
      const k = t.t / t.life;
      const pop = t.t < 0.12 ? 1 + (0.12 - t.t) * 3 : 1;
      XS.text(c, t.str, t.x, t.y, { size: Math.round(t.size * pop), align: 'center', color: t.col, outline: '#1a1423', alpha: k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1 });
    }
  };

  fx.drawFlash = function (c) {
    if (fx.flashT <= 0) return;
    c.globalAlpha = Math.min(0.7, (fx.flashT / fx.flashMax) * 0.7);
    c.fillStyle = fx.flashCol;
    c.fillRect(0, 0, XS.W, XS.H);
    c.globalAlpha = 1;
  };
})();
