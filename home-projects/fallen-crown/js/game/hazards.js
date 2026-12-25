'use strict';
// 위험 요소 — 충격파, 탄, 땅에서 솟는 기둥, 떨어지는 것, 소리 고리, 독 웅덩이, 폭발, 번개
// owner 가 'boss' 면 플레이어를, 'player' 면 보스를 때려요.
const KIND = {
  fire: ['#c8301a', '#ff8a2a', '#ffe0a0'],
  shock: ['#6a5a4a', '#c8b89a', '#fff4e0'],
  ice: ['#3a6ac8', '#8ad0ff', '#ffffff'],
  light: ['#c8902a', '#ffe080', '#fffbe8'],
  dark: ['#3a1478', '#9a4aff', '#f0d8ff'],
  thorn: ['#24401a', '#5a8a2a', '#c0f070'],
  curse: ['#1a7a3a', '#6aff6a', '#e8ffd8'],
  bolt: ['#5a5aff', '#c0c8ff', '#ffffff'],
  poison: ['#2a5a1a', '#7ac83a', '#d0ff8a'],
  blood: ['#5a0a14', '#c02030', '#ff8080'],
  frostball: ['#3a6ac8', '#8ad0ff', '#ffffff'],
  spear: ['#3a4a2a', '#c8f0a0', '#ffffff'],
};
const GND = () => CFG.GROUND;

function circleBox(cx, cy, r, b) {
  const nx = U.clamp(cx, b.x, b.x + b.w), ny = U.clamp(cy, b.y, b.y + b.h);
  return (nx - cx) * (nx - cx) + (ny - cy) * (ny - cy) <= r * r;
}

// ───── 공격 범위 예고 그리기 (검은 서약 방식) ─────
// 노랑 = 패링할 수 있는 공격, 빨강 = 피해야 하는 공격
const WARN = { parry: '#ffd84a', danger: '#ff3a2a', ally: '#8ad0ff' };
// 상자: 옅은 바탕 + 흐르는 빗금 + 모서리 표시 + 바닥에서 차오르는 막대
function teleBox(c, g, x, y, w, h, col, prog, a, t, flash = 0, dir = 1) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 2 || h < 2 || a <= 0.01) return;
  c.save();
  c.globalAlpha = a * (0.1 + flash * 0.35);
  c.fillStyle = col; c.fillRect(x, y, w, h);
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.globalAlpha = a * 0.2;
  const off = Math.floor(t * 0.6) % 12;
  for (let i = -h - 12 + off; i < w + 12; i += 12) PX.line(c, x + i, y + h, x + i + h, y, col, 2);
  c.restore();
  c.save();
  c.fillStyle = col;
  c.globalAlpha = a * 0.5;
  c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1);
  c.globalAlpha = a;
  const L = Math.max(3, Math.min(10, w / 3, h / 3));
  c.fillRect(x, y, L, 2); c.fillRect(x, y, 2, L);
  c.fillRect(x + w - L, y, L, 2); c.fillRect(x + w - 2, y, 2, L);
  c.fillRect(x, y + h - 2, L, 2); c.fillRect(x, y + h - L, 2, L);
  c.fillRect(x + w - L, y + h - 2, L, 2); c.fillRect(x + w - 2, y + h - L, 2, L);
  const pw = Math.round(w * U.clamp(prog, 0, 1)), bx = dir < 0 ? x + w - pw : x;
  c.globalAlpha = a * 0.9;
  c.fillRect(bx, y + h - 4, pw, 3);
  c.restore();
  g.save(); g.fillStyle = col;
  g.globalAlpha = a * 0.55; g.fillRect(bx, y + h - 4, pw, 3);
  if (flash > 0) { g.globalAlpha = flash * 0.35; g.fillRect(x, y, w, h); }
  g.restore();
}
// 원: 옅은 바탕 + 빗금 + 바깥 고리 + 안에서 커지는 고리
function teleCircle(c, g, x, y, r, col, prog, a, t, flash = 0) {
  if (r < 3 || a <= 0.01) return;
  c.save();
  c.globalAlpha = a * (0.1 + flash * 0.35);
  PX.circle(c, x, y, r, col);
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.globalAlpha = a * 0.18;
  const off = Math.floor(t * 0.6) % 12;
  for (let i = -2 * r - 12 + off; i < 2 * r + 12; i += 12) PX.line(c, x - r + i, y + r, x - r + i + 2 * r, y - r, col, 2);
  c.restore();
  c.save();
  c.globalAlpha = a * 0.9; PX.ring(c, x, y, r, col, 2);
  c.globalAlpha = a * 0.7; PX.ring(c, x, y, Math.max(3, r * U.clamp(prog, 0, 1)), col, 2);
  c.restore();
  g.save(); g.globalAlpha = a * 0.5; PX.ring(g, x, y, Math.max(3, r * U.clamp(prog, 0, 1)), col, 2);
  if (flash > 0) { g.globalAlpha = flash * 0.3; PX.circle(g, x, y, r, col); }
  g.restore();
}
// 점선: 날아오거나 떨어질 길
function teleLine(c, g, x0, y0, x1, y1, col, a, t) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 4 || a <= 0.01) return;
  const n = Math.floor(d / 8), ux = (x1 - x0) / d, uy = (y1 - y0) / d, sh = Math.floor(t / 2) % 8;
  c.save(); c.globalAlpha = a * 0.75;
  for (let i = 0; i < n; i++) {
    const s0 = i * 8 + sh;
    if (s0 + 4 > d) break;
    PX.line(c, x0 + ux * s0, y0 + uy * s0, x0 + ux * (s0 + 4), y0 + uy * (s0 + 4), col, 2);
  }
  c.restore();
  g.save(); g.globalAlpha = a * 0.4; PX.circle(g, x1, y1, 3, col); g.restore();
}

class Hz {
  constructor(o) {
    this.t = 0; this.dead = false; this.owner = 'boss'; this.hitDone = false; this.hitSet = new Set();
    this.kind = 'fire'; this.dmg = 60; this.kb = 4;
    Object.assign(this, o);
    this.pal = KIND[this.kind] || KIND.fire;
  }
  info(extra) { return Object.assign({ x: this.x, dmg: this.dmg, kb: this.kb, type: this.kind, poise: this.poise || 10 }, extra || {}); }
  hit(W, box, extra) {
    if (this.owner === 'none') return false;
    if (this.owner === 'boss') {
      if (this.hitDone) return false;
      if (W.hitPlayer(box, this.info(extra), this)) { this.hitDone = true; return true; }
      return false;
    }
    return W.hitTargets(box, this.info(extra), this, this.hitSet);
  }
  hitCircle(W, cx, cy, r, extra) {
    if (this.owner === 'none') return false;
    if (this.owner === 'boss') {
      if (this.hitDone) return false;
      const p = W.player;
      if (!circleBox(cx, cy, r, p.hurtbox())) return false;
      if (W.hitPlayer(p.hurtbox(), this.info(extra), this)) { this.hitDone = true; return true; }
      return false;
    }
    let any = false;
    for (const tg of W.targets()) {
      if (this.hitSet.has(tg)) continue;
      for (const hb of tg.hurtboxes()) if (circleBox(cx, cy, r, hb)) { any = W.hitTargets(hb, this.info(extra), this, this.hitSet) || any; break; }
    }
    return any;
  }
  update() {}
  draw() {}
}

// 땅을 타고 가는 충격파 / 불길
class Wave extends Hz {
  constructor(o) { super(Object.assign({ dir: 1, spd: 3.5, life: 60, h: 12 }, o)); }
  update(W) {
    this.t++;
    this.x += this.dir * this.spd;
    if (this.t > this.life || this.x < 4 || this.x > W.arena.w - 4) this.dead = true;
    const h = this.curH();
    this.hit(W, { x: this.x - 6, y: GND() - h, w: 12, h });
    if (Math.random() < 0.6) FX.add({ x: this.x + U.rand(-5, 5), y: GND() - U.rand(0, h), vx: U.rand(-0.3, 0.3) - this.dir * 0.4, vy: -U.rand(0.3, 1.2), life: U.randi(12, 24), col: this.pal[2], col2: this.pal[0], glow: true, ground: false });
    R.addLight(this.x, GND() - h / 2, 40 + h, this.pal[1], 0.6);
  }
  curH() { return this.h * (this.t < 6 ? this.t / 6 : this.t > this.life - 8 ? Math.max(0, (this.life - this.t) / 8) : 1); }
  draw(c, g) {
    const h = this.curH(), y = GND();
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * 3 - this.dir * i * 1.2, hh = h * (1 - Math.abs(i - 2) * 0.22) * (0.8 + Math.random() * 0.3);
      const col = i === 2 ? this.pal[2] : i % 2 ? this.pal[1] : this.pal[0];
      const tip = this.x + ox - this.dir * 2;
      PX.poly(c, [this.x + ox - 3, y, this.x + ox + 3, y, tip, y - hh], col);
      PX.poly(g, [this.x + ox - 3, y, this.x + ox + 3, y, tip, y - hh], col);
    }
  }
}

// 날아가는 탄
class Proj extends Hz {
  constructor(o) { super(Object.assign({ vx: 0, vy: 0, r: 4, life: 120, homing: 0, maxSpd: 4, grav: 0, pierce: false, kb: 3 }, o)); this.spin = 0; }
  update(W) {
    this.t++;
    if (this.homing && this.t > (this.homeDelay || 0)) {
      let tx, ty;
      if (this.owner === 'boss') { tx = W.player.x; ty = W.player.y - 14; }
      else { const tg = W.nearestTarget(this.x); if (tg) { const hb = tg.hurtboxes()[0]; tx = hb.x + hb.w / 2; ty = hb.y + hb.h / 2; } }
      if (tx !== undefined) {
        const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
        this.vx += (dx / d * this.maxSpd - this.vx) * this.homing;
        this.vy += (dy / d * this.maxSpd - this.vy) * this.homing;
      }
    }
    this.vy += this.grav;
    this.x += this.vx; this.y += this.vy;
    this.spin += 0.3;
    if (this.y >= GND() - 1 && !this.noGround) { this.y = GND() - 1; this.die(W); return; }
    if (this.t > this.life || this.x < -20 || this.x > W.arena.w + 20) { this.die(W); return; }
    const r = this.r;
    if (this.hit(W, { x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 })) { if (!this.pierce) { this.die(W); return; } }
    if (this.kind !== 'feather' && Math.random() < 0.8) FX.add({ x: this.x + U.rand(-r / 2, r / 2), y: this.y + U.rand(-r / 2, r / 2), vx: -this.vx * 0.1, vy: -this.vy * 0.1 - 0.1, life: U.randi(10, 20), col: this.pal[1], col2: this.pal[0], glow: true, ground: false });
    R.addLight(this.x, this.y, 30 + r * 4, this.pal[1], 0.6);
  }
  die(W) {
    if (this.dead) return;
    this.dead = true;
    FX.burst(this.x, this.y, 10, this.pal[2], 2.5, this.pal[0]);
    if (this.kind === 'vial') { W.spawn(new Pool({ x: this.x, w: 56, life: 260, dmg: 18, kind: 'poison' })); Snd.curse(); }
    if (this.explode) W.spawn(new Blast({ x: this.x, y: this.y, r: this.explode.r, delay: 0, dmg: this.explode.dmg, kind: this.kind === 'skull' ? 'curse' : this.kind, owner: this.owner, poise: this.poise }));
  }
  draw(c, g) {
    const x = this.x, y = this.y, r = this.r, P = this.pal;
    switch (this.kind) {
      case 'feather': {
        const a = Math.atan2(this.vy, this.vx), dx = Math.cos(a), dy = Math.sin(a);
        PX.blade(c, x - dx * 7, y - dy * 7, x + dx * 4, y + dy * 4, 0.5, 1.8, '#2a1e3a');
        PX.line(c, x - dx * 6, y - dy * 6, x + dx * 4, y + dy * 4, '#c8b8ff');
        PX.line(g, x - dx * 2, y - dy * 2, x + dx * 4, y + dy * 4, '#a090ff');
        break;
      }
      case 'crescent': {
        const d = Math.sign(this.vx) || 1, a0 = d > 0 ? -1.2 : Math.PI - 1.2, a1 = a0 + 2.4;
        PX.arc(c, x - d * r * 0.6, y, r * 0.55, r, a0, a1, P[1]);
        PX.arc(c, x - d * r * 0.6, y, r * 0.8, r, a0 + 0.2, a1 - 0.2, P[2]);
        PX.arc(g, x - d * r * 0.6, y, r * 0.55, r, a0, a1, P[1]);
        break;
      }
      case 'spear':
        drawSprite(c, 'spear', 'fly', Math.floor(this.t / 3) % 4, x, y, 1, this.vx >= 0 ? 1 : -1);
        PX.rect(g, x - 6, y - 1, 12, 2, '#c8f0a0');
        break;
      case 'frostball': {
        drawSprite(c, 'frostball', 'move', Math.floor(this.t / 4) % 6, x, y, 1.6, this.vx >= 0 ? 1 : -1, { variant: 'frost', rot: Math.atan2(this.vy, Math.abs(this.vx)) * (this.vx >= 0 ? 1 : -1) });
        PX.circle(g, x, y, r * 0.8, P[1]);
        break;
      }
      case 'vial':
        PX.rect(c, x - 2, y - 2, 4, 5, '#5a8a3a'); PX.rect(c, x - 1, y - 4, 2, 2, '#c8c0a0');
        PX.rect(g, x - 1, y - 1, 2, 3, P[1]);
        break;
      case 'skull': {
        const pulse = Math.sin(this.t * 0.3) * 1.5;
        PX.circle(g, x, y, r + 4 + pulse, P[0]);
        PX.circle(c, x, y, r, '#d8e8c8');
        PX.rect(c, x - r * 0.6, y + r * 0.3, r * 1.2, r * 0.7, '#d8e8c8');
        PX.circle(c, x - r * 0.4, y - r * 0.1, r * 0.3, '#0a1a10'); PX.circle(c, x + r * 0.4, y - r * 0.1, r * 0.3, '#0a1a10');
        PX.circle(g, x - r * 0.4, y - r * 0.1, 1.5, P[1]); PX.circle(g, x + r * 0.4, y - r * 0.1, 1.5, P[1]);
        for (let i = -2; i <= 2; i++) PX.rect(c, x + i * 2, y + r * 0.7, 1, 2, '#0a1a10');
        break;
      }
      case 'ice': {
        const a = Math.atan2(this.vy, this.vx), dx = Math.cos(a), dy = Math.sin(a);
        PX.blade(c, x - dx * 6, y - dy * 6, x + dx * 5, y + dy * 5, 2, 0.4, P[1]);
        PX.line(c, x - dx * 4, y - dy * 4, x + dx * 4, y + dy * 4, P[2]);
        PX.line(g, x - dx * 4, y - dy * 4, x + dx * 4, y + dy * 4, P[1]);
        break;
      }
      default: {
        const pr = r + Math.sin(this.t * 0.5) * 0.6;
        PX.circle(c, x, y, pr + 1, P[0]);
        PX.circle(c, x, y, pr, P[1]);
        PX.circle(c, x, y, pr * 0.5, P[2]);
        PX.circle(g, x, y, pr + 1, P[1]);
        if (this.kind === 'orb') PX.ring(g, x, y, pr + 3 + Math.sin(this.t * 0.2) * 1.5, P[1], 1);
      }
    }
  }
}

// 땅에서 솟구치는 기둥 (가시, 얼음, 불, 빛)
class Pillar extends Hz {
  constructor(o) { super(Object.assign({ w: 18, delay: 30, dur: 30, h: 50, kb: 5 }, o)); }
  update(W) {
    this.t++;
    const d = this.delay;
    if (this.t === d) {
      R.shake(this.kind === 'light' || this.kind === 'dark' ? 4 : 2.5);
      if (this.kind === 'ice') Snd.ice(); else if (this.kind === 'light' || this.kind === 'dark') Snd.magic(); else if (this.kind === 'fire') Snd.fire(); else Snd.curse();
      FX.burst(this.x, GND() - 4, 14, this.pal[2], 3, this.pal[0]);
      if (this.kind === 'ice' || this.kind === 'thorn') FX.debris(this.x, GND(), 5, this.pal[0], 2.5);
    }
    if (this.t >= d && this.t < d + 9) this.hit(W, { x: this.x - this.w / 2, y: GND() - this.h, w: this.w, h: this.h }, { kb: this.kb, down: this.kb >= 6 });
    if (this.t < d) R.addLight(this.x, GND() - 2, 26, this.pal[1], 0.35 + 0.2 * Math.sin(this.t * 0.5));
    else if (this.t < d + this.dur) R.addLight(this.x, GND() - this.h / 2, this.h * 1.1, this.pal[1], 0.7);
    if (this.t > d + this.dur) this.dead = true;
  }
  draw(c, g) {
    const d = this.delay, x = this.x, y = GND(), P = this.pal;
    if (this.t < d) {
      // 예고: 솟아오를 범위 전체를 보여 줘요
      const k = this.t / d, mine = this.owner === 'player';
      const top = (this.kind === 'light' || this.kind === 'dark') ? 0 : y - this.h;
      teleBox(c, g, x - this.w / 2, top, this.w, y - top, mine ? WARN.ally : WARN.danger, k, Math.min(1, this.t / 6) * (mine ? 0.45 : 1), this.t);
      if (Math.random() < 0.3) FX.add({ x: x + U.rand(-this.w / 2, this.w / 2), y: y - 1, vy: -U.rand(0.4, 1.4), life: 14, s: 2, col: P[2], col2: P[0], glow: true, ground: false });
      return;
    }
    const e = this.t - d, grow = Math.min(1, e / 4), shrink = e > this.dur - 10 ? Math.max(0, (this.dur - e) / 10) : 1;
    const hh = this.h * grow * shrink;
    if (this.kind === 'light' || this.kind === 'dark') {
      const ww = this.w * (e < 6 ? 1.3 : 1) * shrink;
      PX.rect(c, x - ww / 2, 0, ww, y, P[1]); PX.rect(c, x - ww / 4, 0, ww / 2, y, P[2]);
      PX.rect(g, x - ww / 2, 0, ww, y, P[1]);
      PX.ellipse(g, x, y, ww, 3, P[2]);
      return;
    }
    if (this.kind === 'fire') {
      for (let i = 0; i < 6; i++) {
        const ox = (i - 2.5) * this.w / 6, h2 = hh * (0.6 + Math.random() * 0.5);
        PX.poly(c, [x + ox - 3, y, x + ox + 3, y, x + ox + U.rand(-2, 2), y - h2], i % 2 ? P[1] : P[2]);
        PX.poly(g, [x + ox - 3, y, x + ox + 3, y, x + ox + U.rand(-2, 2), y - h2], P[1]);
      }
      return;
    }
    // 가시 / 얼음: 뾰족한 결정 여러 개
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5, ox = t * this.w, sh = hh * (1 - Math.abs(t) * 1.1), lean = t * 6;
      PX.poly(c, [x + ox - 3, y, x + ox + 3, y, x + ox + lean, y - sh], i % 2 ? P[0] : P[1]);
      PX.line(c, x + ox, y, x + ox + lean, y - sh, P[2]);
      if (this.kind === 'ice') PX.line(g, x + ox, y, x + ox + lean, y - sh, P[1]);
    }
  }
}

// 하늘에서 떨어지는 것 (불똥, 고드름, 칼날, 종)
class Faller extends Hz {
  constructor(o) { super(Object.assign({ delay: 40, y: -30, vy: 0, size: 6, kb: 4 }, o)); }
  update(W) {
    this.t++;
    if (this.t < this.delay) return;
    this.vy = Math.min(this.vy + 0.45, 9);
    this.y += this.vy;
    const s = this.size;
    this.hit(W, { x: this.x - s, y: this.y - s * 2, w: s * 2, h: s * 2 });
    R.addLight(this.x, this.y - s, 30 + s * 3, this.pal[1], 0.5);
    if (this.y >= GND()) {
      this.dead = true;
      R.shake(this.kind === 'bell' ? 8 : 2);
      FX.burst(this.x, GND() - 2, 12, this.pal[2], 3, this.pal[0]);
      FX.dust(this.x, GND(), 5);
      if (this.kind === 'ice') { Snd.shatter(); FX.debris(this.x, GND() - 2, 8, '#c8e0ff', 2.5); }
      else if (this.kind === 'bell') { Snd.bell(130, 0.6); Snd.boom(1.4); }
      else Snd.boom(0.6);
      if (this.kind === 'bell') {
        W.spawn(new Blast({ x: this.x, y: GND() - 10, r: 44, delay: 0, dmg: this.dmg, kind: 'shock', kb: 7 }));
        W.spawn(new Wave({ x: this.x, dir: 1, kind: 'shock', dmg: 60, h: 10, spd: 3.5, life: 55 }));
        W.spawn(new Wave({ x: this.x, dir: -1, kind: 'shock', dmg: 60, h: 10, spd: 3.5, life: 55 }));
      } else if (!this.hitDone) {
        const hb = { x: this.x - s * 1.6, y: GND() - 10, w: s * 3.2, h: 10 };
        this.hit(W, hb);
      }
    }
  }
  draw(c, g) {
    const x = this.x, y = this.y, s = this.size, P = this.pal;
    // 떨어질 자리와 길
    const k = Math.min(1, this.t / this.delay), fa = Math.min(1, this.t / 6);
    if (this.y < GND() - 30) {
      const zw = s * 3.2 + 8;
      const wc = this.owner === 'player' ? WARN.ally : WARN.danger;
      teleBox(c, g, x - zw / 2, GND() - 16, zw, 16, wc, k, fa * (this.owner === 'player' ? 0.5 : 1), this.t);
      teleLine(c, g, x, Math.max(0, this.y), x, GND() - 16, wc, 0.45 * fa, this.t);
    }
    if (this.t < this.delay) return;
    switch (this.kind) {
      case 'ice':
        PX.poly(c, [x - s * 0.6, y - s * 3, x + s * 0.6, y - s * 3, x, y], P[1]);
        PX.line(c, x - 1, y - s * 3, x, y - 1, P[2]);
        PX.line(g, x, y - s * 2.5, x, y - 1, P[1]);
        break;
      case 'blade':
        PX.blade(c, x, y - s * 3, x, y, 1.6, 0.4, P[1]);
        PX.line(c, x, y - s * 3, x, y, P[2]);
        PX.rect(c, x - 3, y - s * 3 - 1, 7, 2, '#2a1a3a');
        PX.line(g, x, y - s * 3, x, y, P[1]);
        break;
      case 'bell': {
        const bw = s * 1.6;
        PX.poly(c, [x - bw * 0.5, y - bw * 1.6, x + bw * 0.5, y - bw * 1.6, x + bw * 0.7, y - bw * 0.6, x + bw, y, x - bw, y, x - bw * 0.7, y - bw * 0.6], '#8a6020');
        PX.line(c, x - bw * 0.4, y - bw * 1.5, x - bw * 0.8, y - 2, '#e0b050');
        PX.rect(c, x - bw, y - 2, bw * 2, 2, '#5a3a10');
        PX.ellipse(g, x, y - bw * 0.6, bw * 0.8, bw * 0.6, '#c89030');
        break;
      }
      default:
        PX.circle(c, x, y - s, s, P[1]); PX.circle(c, x, y - s, s * 0.5, P[2]);
        PX.circle(g, x, y - s, s + 1, P[1]);
        if (Math.random() < 0.7) FX.add({ x: x + U.rand(-2, 2), y: y - s * 2, vy: -0.5, life: 16, col: P[2], col2: P[0], glow: true, ground: false });
    }
  }
}

// 퍼져 나가는 소리/충격 고리 — 점프로는 못 피하고, 구르기 무적으로 통과해야 해요
class Ring extends Hz {
  constructor(o) { super(Object.assign({ r: 4, spd: 3, th: 7, maxR: 260, kind: 'light', kb: 5 }, o)); }
  update(W) {
    this.t++;
    this.r += this.spd;
    if (this.r > this.maxR) { this.dead = true; return; }
    if (this.owner === 'boss') {
      const p = W.player, px = p.x, py = p.y - 13;
      const d = Math.hypot(px - this.x, py - this.y);
      if (Math.abs(d - this.r) < this.th) this.hit(W, p.hurtbox());
    } else {
      for (const tg of W.targets()) {
        if (this.hitSet.has(tg)) continue;
        const hb = tg.hurtboxes()[0];
        const d = Math.hypot(hb.x + hb.w / 2 - this.x, hb.y + hb.h / 2 - this.y);
        if (Math.abs(d - this.r) < this.th + hb.w / 2) W.hitTargets(hb, this.info(), this, this.hitSet);
      }
    }
  }
  draw(c, g) {
    const a = 1 - this.r / this.maxR, P = this.pal;
    c.globalAlpha = Math.min(1, a * 1.6);
    PX.ring(c, this.x, this.y, this.r, P[1], 3);
    PX.ring(c, this.x, this.y, this.r - 4, P[0], 1);
    g.globalAlpha = Math.min(1, a * 1.6);
    PX.ring(g, this.x, this.y, this.r, P[2], 2);
    c.globalAlpha = 1; g.globalAlpha = 1;
  }
}

// 독 웅덩이 — 위에 서 있으면 조금씩 아파요
class Pool extends Hz {
  constructor(o) { super(Object.assign({ w: 50, life: 240, kind: 'poison', dmg: 16 }, o)); }
  update(W) {
    this.t++;
    if (this.t > this.life) this.dead = true;
    if (this.t % 20 === 0) {
      const box = { x: this.x - this.w / 2, y: GND() - 6, w: this.w, h: 8 };
      if (this.owner === 'boss') W.hitPlayer(box, this.info({ noStagger: true, unblockable: true, tick: true }), this);
    }
    if (Math.random() < 0.15) FX.add({ x: this.x + U.rand(-this.w / 2, this.w / 2), y: GND() - 1, vy: -U.rand(0.2, 0.6), life: 30, col: this.pal[2], col2: this.pal[0], glow: true, ground: false });
    R.addLight(this.x, GND() - 2, this.w * 0.8, this.pal[1], 0.35);
  }
  draw(c, g) {
    const k = Math.min(1, this.t / 10) * Math.min(1, (this.life - this.t) / 30);
    const w = this.w * k;
    PX.ellipse(c, this.x, GND() + 1, w / 2, 2.5, this.pal[0]);
    PX.ellipse(c, this.x, GND(), w / 2 - 2, 1.5, this.pal[1]);
    PX.ellipse(g, this.x, GND(), w / 2 - 2, 1.5, this.pal[1]);
  }
}

// 예고 후 터지는 폭발
class Blast extends Hz {
  constructor(o) { super(Object.assign({ r: 40, delay: 40, kb: 6 }, o)); }
  update(W) {
    this.t++;
    if (this.t === this.delay || (this.delay === 0 && this.t === 1)) {
      R.shake(Math.min(10, this.r / 8));
      Snd.boom(this.r / 50);
      FX.burst(this.x, this.y, Math.round(this.r / 2), this.pal[2], this.r / 10, this.pal[0], 30);
      FX.ring(this.x, this.y, 2, this.r, this.pal[1], 18, 3);
      if (this.r > 60) R.flash(this.pal[2], 0.25);
    }
    const st = Math.max(1, this.delay);
    if (this.t >= st && this.t < st + 5) this.hitCircle(W, this.x, this.y, this.r, { down: this.kb >= 6 });
    if (this.t < st) R.addLight(this.x, this.y, this.r * 0.8, this.pal[1], 0.3);
    else R.addLight(this.x, this.y, this.r * 2.2, this.pal[1], Math.max(0, 1 - (this.t - st) / 14));
    if (this.t > st + 14) this.dead = true;
  }
  draw(c, g) {
    const st = Math.max(1, this.delay), P = this.pal;
    if (this.t < st) {
      teleCircle(c, g, this.x, this.y, this.r, this.owner === 'player' ? WARN.ally : WARN.danger, this.t / st, Math.min(1, this.t / 6), this.t);
      PX.circle(g, this.x, this.y, 2 + (this.t / st) * 4, P[2]);
      return;
    }
    const e = (this.t - st) / 14;
    c.globalAlpha = 1 - e;
    PX.circle(c, this.x, this.y, this.r * (0.6 + e * 0.4), P[1]);
    PX.circle(c, this.x, this.y, this.r * (0.4 + e * 0.3), P[2]);
    g.globalAlpha = 1 - e;
    PX.circle(g, this.x, this.y, this.r * (0.6 + e * 0.4), P[1]);
    c.globalAlpha = 1; g.globalAlpha = 1;
  }
}

// 번개
class Bolt extends Hz {
  constructor(o) { super(Object.assign({ delay: 40, kind: 'bolt', kb: 5, w: 14 }, o)); this.path = []; }
  update(W) {
    this.t++;
    if (this.t === this.delay) {
      Snd.thunder(); R.shake(5); R.flash('#c8d0ff', 0.25);
      FX.burst(this.x, GND() - 2, 16, '#ffffff', 4, '#6a6aff');
    }
    if (this.t >= this.delay && this.t < this.delay + 6) this.hit(W, { x: this.x - this.w / 2, y: 0, w: this.w, h: GND() });
    if (this.t >= this.delay) {
      this.path = [];
      let x = this.x;
      for (let y = -10; y < GND(); y += 10) { this.path.push(x, y); x = this.x + U.rand(-7, 7); }
      this.path.push(this.x, GND());
      R.addLight(this.x, GND() - 60, 160, '#a0a8ff', 0.9);
    } else R.addLight(this.x, GND() - 2, 24, '#a0a8ff', 0.4);
    if (this.t > this.delay + 12) this.dead = true;
  }
  draw(c, g) {
    if (this.t < this.delay) {
      teleBox(c, g, this.x - this.w / 2 - 4, 0, this.w + 8, GND(), WARN.danger, this.t / this.delay, Math.min(1, this.t / 6) * 0.85, this.t);
      return;
    }
    const p = this.path;
    for (let i = 0; i + 3 < p.length; i += 2) {
      PX.line(c, p[i], p[i + 1], p[i + 2], p[i + 3], '#ffffff', 2);
      PX.line(g, p[i], p[i + 1], p[i + 2], p[i + 3], '#a0a8ff', 3);
    }
  }
}

// 공격 범위 예고 — 그림만 그리고 아무도 때리지 않아요
// box(상자) / circle(원) / line(점선). boss + rel 을 주면 보스를 따라 움직여요
class Tele extends Hz {
  constructor(o) {
    super(Object.assign({ owner: 'none', shape: 'box', dur: 30, hold: 8, tk: 'danger', dir: 1, x: 0 }, o));
    this.col = WARN[this.tk] || WARN.danger;
  }
  update(W) {
    this.t++;
    const b = this.boss;
    if (b && (b.dead || b.stunT > 0)) { this.dead = true; return; }
    if (this.t <= this.dur) {
      if (b && this.rel) { this.box = b.worldBox(this.rel); this.dir = b.face; }
      if (this.lineFn) this.line = this.lineFn();
      if (this.centerFn) { const p = this.centerFn(); this.cx = p.x; this.cy = p.y; }
    }
    if (this.box) this.x = this.box.x + this.box.w / 2; else if (this.cx != null) this.x = this.cx;
    if (this.t > this.dur + this.hold) this.dead = true;
  }
  draw(c, g) {
    const fadeIn = Math.min(1, this.t / 6), prog = Math.min(1, this.t / this.dur);
    const after = this.t - this.dur;
    const flash = after > 0 ? Math.max(0, 1 - after / Math.max(4, this.hold)) : 0;
    const a = fadeIn * (after > 0 ? Math.max(0.12, 1 - after / (this.hold + 1)) : 1);
    if (this.shape === 'box' && this.box) teleBox(c, g, this.box.x, this.box.y, this.box.w, this.box.h, this.col, prog, a, this.t, flash, this.dir);
    else if (this.shape === 'circle' && this.cx != null) teleCircle(c, g, this.cx, this.cy, this.r, this.col, prog, a, this.t, flash);
    else if (this.shape === 'line' && this.line) teleLine(c, g, this.line[0], this.line[1], this.line[2], this.line[3], this.col, a, this.t);
  }
}
