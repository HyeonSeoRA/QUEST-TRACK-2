'use strict';
// 종지기 — 거대한 박쥐가 발톱에 매단 쇠사슬 끝의 큰 종을 휘둘러요. 종소리는 칼날이 돼요.
const BELL_REST = { bellA: 0.35, chainL: 24, tilt: 0.1, armB: 0.4, wingSpread: 0 };
class Bellkeeper extends Boss {
  constructor(W, def) {
    super(W, def, { x: 760 });
    def.w = 48; def.h = 70;
    this.setSprite('bat', 2, null);
    this.flyAnim = 'fly'; this.stunAnim = 'fall'; this.autoFx = false; this.bs = 1.4;
    this.flying = true; this.fric = 0.9; this.walk = 1.1; this.prefer = 100; this.turnDelay = 10;
    this.hover = 20; this.y = CFG.GROUND - this.hover; this.critDist = 40; this.critRange = 70;
    this.hasBell = true; this.bellHit = null; this.bellGlow = 0; this.flapK = 1; this.targetY = null;
    this.snap(BELL_REST);
  }
  patterns() {
    return [
      { n: 'bellSwing', max: 120, w: 3 },
      { n: 'dive', min: 50, w: 2.2, cd: 160 },
      { n: 'toll', w: 2, cd: 260 },
      { n: 'feathers', min: 60, w: 2, cd: 140 },
      { n: 'bellDrop', w: 1.2, cd: 480 },
      { n: 'lightning', ph: 2, w: 2, cd: 320 },
      { n: 'bellSpin', ph: 2, max: 150, w: 2, cd: 260 },
    ];
  }
  hurtboxes() { return [{ x: this.x - 24, y: this.y - 90, w: 48, h: 76 }]; }
  get cy() { return this.y - 54; }
  hand() { return { x: this.lx(8), y: this.y - 14 }; }
  bellPos() {
    const h = this.hand(), a = this.P.bellA, L = this.P.chainL * 1.4;
    return { x: h.x + this.face * Math.sin(a) * L, y: Math.min(CFG.GROUND - 26, h.y + Math.cos(a) * L) };
  }
  tick() {
    // 떠 있는 높이 맞추기
    let ty = this.targetY != null ? this.targetY : CFG.GROUND - this.hover + Math.sin(this.t * 0.06) * 3;
    if (this.stunT > 0) ty = CFG.GROUND - 2;
    if (!this.diving) this.y = U.lerp(this.y, ty, 0.08);
    if (this.t % Math.round(26 / this.flapK) === 0 && this.stunT <= 0) Snd.flap();
    if (this.bellGlow > 0) this.bellGlow -= 0.02;
    // 종 판정
    if (this.bellHit && this.hasBell) {
      const b = this.bellPos();
      const box = { x: b.x - 15, y: b.y - 4, w: 30, h: 28 };
      if (!this.bellHit.done && this.W.hitPlayer(box, Object.assign({ x: this.x }, this.bellHit), this)) this.bellHit.done = true;
    }
    if (this.phase >= 2 && Math.random() < 0.2 && this.hasBell) { const b = this.bellPos(); FX.add({ x: b.x + U.rand(-6, 6), y: b.y + U.rand(0, 14), vx: U.rand(-1, 1), vy: U.rand(-1, 1), life: 8, col: '#c0c8ff', type: 'streak', glow: true, ground: false }); }
  }
  onIdle() {
    this.pose({ bellA: 0.3 + Math.sin(this.t * 0.05) * 0.15 + this.vx * this.face * -0.15, chainL: 24, tilt: 0.1 + this.vx * this.face * 0.05 }, 0.1);
  }
  tipSample() {
    const b = this.bellPos(), h = this.hand();
    return { ax: U.lerp(h.x, b.x, 0.5), ay: U.lerp(h.y, b.y, 0.5) + 6, bx: b.x, by: b.y + 14 };
  }
  // ───── 공격들 ─────
  *bellSwing() {
    this.faceP();
    this.pose({ bellA: -2.1, chainL: 34, tilt: -0.2, armB: -0.6 }, 0.1);
    const dl = U.randi(4, 14);
    this.warnCircle(() => this.hand(), 86, 26 + dl, 'danger', { hold: 12 });
    yield* this.track(26);
    this.glint(-14, -14, true, '종 휘두르기');
    yield* this.wait(dl);
    this.actPlay('attack', 1.4);
    Snd.whoosh(); Snd.swing(1);
    this.bellHit = { dmg: 120, kb: 6, done: false };
    this.trailOn = true;
    for (let i = 0; i <= 12; i++) {
      this.P.bellA = this.T.bellA = -2.1 + (3.8 * U.easeOut(i / 12));
      this.P.chainL = this.T.chainL = 34 + Math.sin(i / 12 * Math.PI) * 14;
      this.vx = this.face * 1.6;
      yield;
    }
    this.bellHit = null; this.trailOn = false;
    Snd.bell(196, 0.25);
    if (Math.random() < 0.5 && this.dist() < 120) {
      // 되돌려 치기
      yield* this.wait(8);
      this.faceP();
      this.bellHit = { dmg: 110, kb: 6, done: false }; this.trailOn = true;
      Snd.swing(1);
      for (let i = 0; i <= 12; i++) { this.P.bellA = this.T.bellA = 1.7 - 3.9 * U.easeOut(i / 12); this.vx = -this.face * 1; yield; }
      this.bellHit = null; this.trailOn = false;
    }
    this.pose(BELL_REST, 0.06);
    yield* this.wait(30);
  }
  *dive() {
    this.faceP();
    this.flapK = 2;
    this.targetY = CFG.GROUND - 170;
    this.pose({ bellA: -0.8, chainL: 18, tilt: -0.3, wingSpread: 1 }, 0.1);
    for (let i = 0; i < 34; i++) { this.vx = -this.dirTo() * 0.8; this.faceP(); yield; }
    this.glint(0, -40, true, '급강하');
    this.warnLine(() => [this.x, this.y - 40, this.p.x, CFG.GROUND - 10], 10, 'danger');
    this.actPlay('attack', 0.8);
    yield* this.wait(10);
    const tx = this.p.x, ty = CFG.GROUND - 10;
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
    this.diving = true; this.targetY = null;
    Snd.whoosh();
    this.pose({ tilt: 0.7, wingSpread: -0.6 }, 0.3);
    for (let i = 0; i < 60; i++) {
      this.x += dx / d * 9.5; this.y += dy / d * 9.5;
      if (i % 6 === 0) this.strike({ x: -16, y: -50, w: 32, h: 54 }, 6, { dmg: 110, kb: 6 });
      FX.add({ x: this.x, y: this.y - 26, life: 10, s: 2, col: '#6a5a8a', col2: '#1a1020', ground: false });
      if (this.y >= ty) break;
      yield;
    }
    this.diving = false; this.hitboxes.length = 0;
    this.y = ty;
    R.shake(7); Snd.boom(1); Snd.bell(160, 0.3);
    FX.dust(this.x, CFG.GROUND, 10); FX.debris(this.x, CFG.GROUND, 8, '#4a4458', 3);
    this.strike({ x: -36, y: -40, w: 72, h: 40 }, 5, { dmg: 80, kb: 7, down: true });
    this.flapK = 1;
    this.pose({ tilt: 0.3, wingSpread: 0.5 }, 0.1);
    yield* this.wait(40);
    this.pose(BELL_REST, 0.06);
    yield* this.wait(12);
  }
  *toll() {
    this.vx = 0;
    const n = this.phase >= 2 ? 3 : 2;
    this.tag('종소리 — 고리에 맞춰 구르기', 'danger');
    this.pose({ bellA: -0.3, chainL: 22, tilt: -0.15, wingSpread: 0.6 }, 0.1);
    this.warnCircle(() => this.bellPos(), 70, 26, 'danger');
    yield* this.wait(26);
    for (let k = 0; k < n; k++) {
      this.pose({ bellA: 0.6 }, 0.5);
      yield* this.wait(5);
      const b = this.bellPos();
      Snd.bell(this.phase >= 2 ? 233 : 196, 0.55);
      R.shake(4); this.bellGlow = 1;
      this.spawn(new Ring({ x: b.x, y: b.y + 8, r: 6, spd: this.phase >= 2 ? 3.6 : 3.1, th: 8, maxR: 300, dmg: 80, kind: this.phase >= 2 ? 'bolt' : 'light', kb: 5 }));
      FX.ring(b.x, b.y + 8, 4, 20, '#fff0c0', 12, 2);
      this.pose({ bellA: -0.3 }, 0.3);
      yield* this.wait(this.phase >= 2 ? 26 : 34);
    }
    this.pose(BELL_REST, 0.06);
    yield* this.wait(24);
  }
  *feathers() {
    this.faceP();
    const volleys = this.phase >= 2 ? 2 : 1;
    for (let v = 0; v < volleys; v++) {
      this.pose({ wingSpread: 1.2, tilt: -0.25 }, 0.12);
      yield* this.track(20);
      Snd.flap(); Snd.whoosh(); this.actPlay('attack', 1.6);
      this.pose({ wingSpread: -0.5, tilt: 0.3 }, 0.5);
      const n = this.phase >= 2 ? 7 : 5;
      const ox = this.x, oy = this.y - 60;
      const base = Math.atan2(this.p.y - 14 - oy, this.p.x - ox);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.16;
        this.spawn(new Proj({ kind: 'feather', x: ox, y: oy, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, r: 4, dmg: 55, life: 120, kb: 3 }));
      }
      yield* this.wait(20);
    }
    this.pose(BELL_REST, 0.08);
    yield* this.wait(26);
  }
  *bellDrop() {
    this.targetY = CFG.GROUND - 200; this.flapK = 2;
    this.pose({ bellA: 0, chainL: 20, wingSpread: 1 }, 0.08);
    for (let i = 0; i < 36; i++) { this.vx = this.dirTo() * 1.2; yield; }
    this.glint(6, 0, true, '종 떨어뜨리기');
    yield* this.wait(10);
    this.hasBell = false;
    Snd.clang();
    this.spawn(new Faller({ x: this.p.x, delay: 36, kind: 'bell', dmg: 140, size: 13, y: this.y - 10 }));
    for (let i = 0; i < 50; i++) { this.vx = -this.dirTo() * 0.6; yield; }
    // 종이 다시 날아와요
    yield* this.wait(40);
    this.targetY = null; this.flapK = 1;
    this.hasBell = true; this.bellGlow = 1;
    Snd.bell(260, 0.3);
    const b = this.bellPos();
    FX.burst(b.x, b.y, 16, '#ffe0a0', 3, '#a07a30');
    this.pose(BELL_REST, 0.08);
    yield* this.wait(20);
  }
  *lightning() {
    this.vx = 0;
    this.pose({ bellA: -1.2, chainL: 24, tilt: -0.4, wingSpread: 1.3, armB: -1.4 }, 0.08);
    yield* this.wait(24);
    Snd.bell(110, 0.4); this.tag('번개 부르기', 'danger');
    const px = this.p.x;
    const sets = [[-120, 0, 120], [-60, 60, -180, 180]];
    sets.forEach((set, si) => set.forEach((o, i) => {
      const x = U.clamp(px + o, 20, this.W.arena.w - 20);
      this.spawn(new Bolt({ x, delay: 34 + si * 34 + i * 3, dmg: 100 }));
    }));
    yield* this.wait(50);
    this.spawn(new Bolt({ x: U.clamp(this.p.x, 20, this.W.arena.w - 20), delay: 30, dmg: 100 }));
    yield* this.wait(30);
    this.pose(BELL_REST, 0.06);
    yield* this.wait(20);
  }
  *bellSpin() {
    this.faceP();
    this.pose({ bellA: -1, chainL: 40, tilt: 0 }, 0.1);
    this.warnCircle(() => this.hand(), 92, 28, 'danger', { hold: 48 });
    yield* this.wait(20);
    this.glint(0, -20, true, '종 회전');
    yield* this.wait(8);
    this.trailOn = true;
    for (let k = 0; k < 2; k++) {
      Snd.whoosh();
      this.bellHit = { dmg: 100, kb: 6, done: false };
      for (let i = 0; i < 24; i++) {
        this.P.bellA = this.T.bellA = -1 + i / 24 * Math.PI * 2;
        this.P.chainL = this.T.chainL = 46;
        this.vx = this.dirTo() * 1.4;
        yield;
      }
    }
    this.bellHit = null; this.trailOn = false;
    this.P.bellA = this.T.bellA = -1;
    this.pose(BELL_REST, 0.06);
    yield* this.wait(34);
  }
  *transition() {
    this.invuln = true; this.bellHit = null;
    this.targetY = CFG.GROUND - 140;
    this.pose({ bellA: -1.6, chainL: 22, wingSpread: 1.4, tilt: -0.4 }, 0.06);
    yield* this.wait(40);
    this.spawn(new Bolt({ x: this.x, delay: 1, dmg: 0, owner: 'none' }));
    yield* this.wait(4);
    Snd.bell(98, 0.7);
    this.enterPhase2('#c0c8ff');
    this.bellGlow = 1;
    const b = this.bellPos();
    this.spawn(new Ring({ x: b.x, y: b.y, r: 6, spd: 4, th: 8, maxR: 280, dmg: 50, kind: 'bolt' }));
    yield* this.wait(40);
    this.targetY = null; this.invuln = false;
    this.pose(BELL_REST, 0.06);
  }
  *intro() {
    this.y = -80; this.targetY = CFG.GROUND - 80;
    this.pose({ wingSpread: 1.2, bellA: 0 }, 0.05);
    yield* this.wait(70);
    Snd.bell(196, 0.6); this.bellGlow = 1;
    yield* this.wait(60);
    this.targetY = null;
    this.pose(BELL_REST, 0.05);
  }
  onStagger() { this.bellHit = null; this.diving = false; this.targetY = null; this.hasBell = true; }
  stunPose() { this.pose({ tilt: 0.6, wingSpread: -1, bellA: 0.9, chainL: 18 }, 0.1); }

  // ───── 모습 ─────
  autoAnim() {
    if (this.stunT > 0) { this.anim.play('fall'); return; }
    this.anim.play('fly', this.flapK);
  }
  draw(c, g) {
    const p2 = this.phase >= 2;
    const hgt = CFG.GROUND - this.y;
    PX.ellipse(c, this.x, CFG.GROUND + 1, Math.max(8, 26 - hgt * 0.08), 2.5, 'rgba(0,0,0,0.4)');
    if (this.hasBell && !this.dead) this.drawBell(c, g, p2);
    this.drawBody({ variant: p2 ? 'storm' : null });
    const ey = this.y - 56;
    PX.rect(g, this.lx(14), ey, 2, 1, p2 ? '#c8d0ff' : '#ff6a4a');
    R.addLight(this.x, this.y - 50, 80, p2 ? '#a0a8ff' : '#c08070', 0.3);
  }
  drawBell(c, g, p2) {
    const h = this.hand(), b = this.bellPos();
    // 쇠사슬
    const n = Math.ceil(Math.hypot(b.x - h.x, b.y - h.y) / 4);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = U.lerp(h.x, b.x, t), y = U.lerp(h.y, b.y, t);
      PX.rect(c, x - (i % 2 ? 1 : 0), y - 1, i % 2 ? 3 : 2, i % 2 ? 2 : 3, '#1a1820');
      PX.rect(c, x, y, i % 2 ? 2 : 1, 1, i % 2 ? '#7a7a86' : '#a8a8b8');
    }
    // 종 (사슬 방향으로 기울어요)
    const a = Math.atan2(b.x - h.x, b.y - h.y);
    const dx = Math.sin(a), dy = Math.cos(a), nx = -dy, ny = dx;
    const S = 1.4;
    const bp = (u, v) => [b.x + (dx * u + nx * v) * S, b.y + (dy * u + ny * v) * S];
    const body = [...bp(0, -4), ...bp(0, 4), ...bp(5, 6), ...bp(12, 7), ...bp(16, 10), ...bp(17, 10), ...bp(17, -10), ...bp(16, -10), ...bp(12, -7), ...bp(5, -6)];
    const out = [...bp(-1, -5), ...bp(-1, 5), ...bp(5, 7), ...bp(12, 8), ...bp(16, 11), ...bp(18, 11), ...bp(18, -11), ...bp(16, -11), ...bp(12, -8), ...bp(5, -7)];
    PX.poly(c, out, '#120c08');
    PX.poly(c, body, '#7a5418');
    PX.poly(c, [...bp(1, -3), ...bp(5, -5), ...bp(12, -6), ...bp(15, -8), ...bp(15, -5), ...bp(6, -2)], '#c8962e');
    PX.line(c, ...bp(2, -2), ...bp(14, -6), '#ffe8a0');
    PX.line(c, ...bp(16, -10), ...bp(16, 10), '#4a3008');
    PX.circle(c, ...bp(18, 0), 2.5, '#3a2a10');
    PX.rect(c, ...bp(-1, -1), 3, 3, '#9a9aa8');
    const gl = Math.max(this.bellGlow, p2 ? 0.4 : 0);
    if (gl > 0) {
      if (p2) { PX.line(c, ...bp(4, 1), ...bp(10, -2), '#c0c8ff'); PX.line(c, ...bp(10, -2), ...bp(14, 2), '#c0c8ff'); }
      const cp = bp(10, 0);
      PX.circle(g, cp[0], cp[1], 5 * gl + 2, p2 ? '#a0a8ff' : '#ffe0a0');
      R.addLight(cp[0], cp[1], 80 * gl + 20, p2 ? '#a0a8ff' : '#ffe0a0', 0.6);
    }
  }
}
BOSS_CLASS.bell = Bellkeeper;
