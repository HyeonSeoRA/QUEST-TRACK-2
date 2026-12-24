'use strict';
// 이펙트 — 불똥, 피, 먼지, 충격 고리, 떠오르는 글자
const FX = (() => {
  const P = [], T = [], D = [];
  const G = () => CFG.GROUND;
  function add(o) {
    if (P.length > 1400) P.splice(0, 200);
    const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0.97, life: 30, s: 1, col: '#ffffff', col2: null,
      glow: false, type: 'dot', ground: true, bounce: 0.3, shrink: true, light: 0, wob: 0, a: 1 }, o);
    p.max = p.life;
    P.push(p);
    return p;
  }
  function update() {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.vx *= p.drag; p.vy *= p.drag; p.vy += p.g;
      if (p.wob) p.vx += Math.sin((p.life + p.x) * 0.15) * p.wob;
      p.x += p.vx; p.y += p.vy;
      if (p.ground && p.y > G()) {
        if (p.type === 'blood') {
          if (D.length > 80) D.shift();
          D.push({ x: Math.round(p.x), w: U.randi(1, 3), col: p.col, life: 900, max: 900 });
          P.splice(i, 1); continue;
        }
        p.y = G(); p.vy *= -p.bounce; p.vx *= 0.6;
      }
      if (--p.life <= 0) P.splice(i, 1);
    }
    for (let i = T.length - 1; i >= 0; i--) { const t = T[i]; t.y += t.vy; t.vy *= 0.92; if (--t.life <= 0) T.splice(i, 1); }
    for (let i = D.length - 1; i >= 0; i--) if (--D[i].life <= 0) D.splice(i, 1);
  }
  function drawDecals(c) {
    for (const d of D) {
      c.globalAlpha = Math.min(1, d.life / 200) * 0.85;
      PX.rect(c, d.x, G(), d.w, 1, d.col);
    }
    c.globalAlpha = 1;
  }
  function draw(c, g) {
    for (const p of P) {
      const t = p.life / p.max;
      const col = p.col2 ? U.mix(p.col2, p.col, t) : p.col;
      const s = p.shrink ? Math.max(1, Math.round(p.s * (0.35 + t * 0.65))) : p.s;
      c.globalAlpha = p.a * (p.type === 'smoke' ? t * 0.55 : 1);
      switch (p.type) {
        case 'streak': {
          const L = p.len || 2;
          PX.line(c, p.x, p.y, p.x - p.vx * L, p.y - p.vy * L, col);
          if (p.glow) PX.line(g, p.x, p.y, p.x - p.vx * L, p.y - p.vy * L, col);
          break;
        }
        case 'smoke':
          PX.circle(c, p.x, p.y, p.s * (1 + (1 - t) * (p.grow || 1.5)), col);
          break;
        case 'ring': {
          const r = p.r0 + (p.r1 - p.r0) * U.easeOut(1 - t);
          PX.ring(c, p.x, p.y, r, col, p.th || 1);
          if (p.glow) { g.globalAlpha = t; PX.ring(g, p.x, p.y, r, col, p.th || 1); g.globalAlpha = 1; }
          break;
        }
        case 'slash': {
          // 휘두른 자국: 초승달 모양이 빠르게 사라져요
          const k = 1 - t, f = p.face;
          if (p.kind === 'thrust') {
            const len = p.r * (0.6 + k * 0.6), th = Math.max(1, Math.round(p.th * 0.25 * t + 1));
            PX.rect(c, f > 0 ? p.x : p.x - len, p.y - th / 2, len, th, t > 0.6 ? '#ffffff' : col);
            PX.rect(g, f > 0 ? p.x : p.x - len, p.y - th / 2, len, th, col);
          } else {
            const a0 = f > 0 ? -1.3 : Math.PI - 1.3 + 0.0, span = 2.6 * Math.min(1, 0.4 + k * 1.5);
            const aa = f > 0 ? a0 : Math.PI + 1.3 - span;
            const th = Math.max(2, p.th * 0.35 * t);
            PX.arc(c, p.x, p.y, p.r - th, p.r, aa, aa + span, t > 0.6 ? '#ffffff' : col);
            PX.arc(g, p.x, p.y, p.r - th, p.r, aa, aa + span, col);
          }
          break;
        }
        case 'flare':
          PX.star(c, p.x, p.y, Math.max(1, Math.round(p.s * (t < 0.5 ? t * 2 : 1))), col);
          PX.star(g, p.x, p.y, Math.max(1, Math.round(p.s * (t < 0.5 ? t * 2 : 1))), col);
          break;
        default:
          if (p.glow) {
            const gs = Math.max(2, s);
            PX.rect(c, p.x - gs / 2, p.y - gs / 2, gs, gs, col);
            PX.circle(g, p.x, p.y, gs * 0.9 + 0.5, col);
          } else PX.rect(c, p.x - s / 2, p.y - s / 2, s, s, col);
      }
      if (p.light) R.addLight(p.x, p.y, p.light * t, p.lightCol || col, 0.5);
    }
    c.globalAlpha = 1;
  }
  function drawTexts(u) {
    for (const t of T) {
      const a = Math.min(1, t.life / 20);
      Txt.draw(u, t.s, Math.round(R.toScreenX(t.x)), Math.round(R.toScreenY(t.y)), { size: t.size, color: t.col, align: 'center', outline: '#0a0608', alpha: a });
    }
  }
  return {
    add, update, draw, drawDecals, drawTexts,
    clear() { P.length = 0; T.length = 0; D.length = 0; },
    text(x, y, s, col = '#fff', size = 10, life = 50) { T.push({ x, y, s, col, size, life, vy: -1.2 }); },
    spark(x, y, dir = 0, n = 8, col = '#ffe0a0', spread = 0.9, spd = 4) {
      for (let i = 0; i < n; i++) {
        const a = dir + U.rand(-spread, spread), v = U.rand(spd * 0.4, spd);
        add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.12, drag: 0.9, life: U.randi(8, 18), type: 'streak', col, col2: '#ff6a20', glow: true, len: 1.5 });
      }
    },
    blood(x, y, dir = 1, n = 10) {
      for (let i = 0; i < n; i++) {
        add({ x, y, vx: dir * U.rand(0.5, 3.5), vy: U.rand(-3, 0.5), g: 0.2, drag: 0.98, life: 60, s: U.randi(1, 2), col: U.pick(['#6a0a10', '#8c1018', '#4a0408']), type: 'blood', shrink: false });
      }
    },
    dust(x, y, n = 6, col = '#6a5a52', spd = 1.5) {
      for (let i = 0; i < n; i++) {
        add({ x: x + U.rand(-4, 4), y: y - U.rand(0, 3), vx: U.rand(-spd, spd), vy: U.rand(-0.8, -0.1), g: -0.01, drag: 0.94, life: U.randi(20, 40), s: U.rand(1.5, 3.5), col, type: 'smoke', ground: false });
      }
    },
    ring(x, y, r0, r1, col, life = 20, th = 2, glow = true) { add({ x, y, r0, r1, col, life, th, type: 'ring', glow, ground: false }); },
    embers(x, y, n = 6, col = '#ffb040', col2 = '#ff3a10', spread = 6) {
      for (let i = 0; i < n; i++) {
        add({ x: x + U.rand(-spread, spread), y: y + U.rand(-spread, spread), vx: U.rand(-0.4, 0.4), vy: U.rand(-1.2, -0.2), g: -0.005, drag: 0.985, life: U.randi(40, 100), s: 2, col, col2, glow: true, wob: 0.03, ground: false });
      }
    },
    burst(x, y, n = 12, col = '#fff', spd = 3, col2 = null, life = 24) {
      for (let i = 0; i < n; i++) {
        const a = U.rand(0, Math.PI * 2), v = U.rand(spd * 0.3, spd);
        add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.9, life: U.randi(life * 0.5, life), col, col2, glow: true, s: U.randi(2, 3), ground: false });
      }
    },
    debris(x, y, n = 6, col = '#4a3e3a', spd = 3) {
      for (let i = 0; i < n; i++) {
        add({ x, y, vx: U.rand(-spd, spd), vy: U.rand(-spd * 1.4, -1), g: 0.28, drag: 0.99, life: U.randi(40, 70), s: U.randi(1, 3), col, bounce: 0.4, shrink: false });
      }
    },
    slash(x, y, r, face, kind, col, th) { add({ x, y, r, face, kind, col, th, life: 9, type: 'slash', ground: false, light: 0 }); },
    flare(x, y, col = '#fff6c0', s = 6, life = 18) { add({ x, y, s, col, life, type: 'flare', ground: false, light: 40 }); },
  };
})();
