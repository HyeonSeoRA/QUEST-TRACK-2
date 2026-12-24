'use strict';
// 늪마녀 모르가 — 마법을 쓰고 순간이동해요. 2페이즈에는 분신을 만들어요.
// 그림: attack1 = 손을 뻗어 마법 (4번 프레임), attack2 = 지팡이 휘두르기 (4번 프레임)
class WitchClone {
  constructor(W, x, owner) {
    this.W = W; this.x = x; this.y = CFG.GROUND; this.face = -1; this.t = U.randi(0, 50); this.life = 620; this.dead = false;
    this.owner = owner; this.alpha = 0; this.stunT = 0; this.crittable = false;
    this.anim = new Anim('witch');
  }
  hurtboxes() { return [{ x: this.x - 16, y: this.y - 88, w: 32, h: 84 }]; }
  takeDamage() {
    if (this.dead) return false;
    this.dead = true;
    FX.burst(this.x, this.y - 50, 30, '#a0ffd0', 3.5, '#1a6a4a', 30);
    Snd.shatter();
    return true;
  }
  update() {
    this.t++;
    this.alpha = Math.min(0.75, this.alpha + 0.04);
    this.face = Math.sign(this.W.player.x - this.x) || 1;
    const ct = this.t % 120;
    if (ct === 80) this.anim.spanTo('attack1', 0, 3, 28);
    if (ct === 108) {
      this.anim.spanTo('attack1', 4, 7, 20);
      Snd.curse();
      const hx = this.x + this.face * 30, hy = this.y - 60;
      const dx = this.W.player.x - hx, dy = this.W.player.y - 22 - hy, d = Math.hypot(dx, dy) || 1;
      this.W.spawn(new Proj({ kind: 'curse', x: hx, y: hy, vx: dx / d * 4, vy: dy / d * 4, r: 5, dmg: 55, life: 140 }));
    }
    if (ct === 10) this.anim.play('idle');
    this.anim.update();
    if (--this.life <= 0 || this.owner.dead) this.takeDamage();
  }
  draw(c, g) {
    drawSprite(c, 'witch', this.anim.name, this.anim.frame, this.x, this.y, 1, this.face, { variant: 'ghost', alpha: this.alpha });
    drawSprite(g, 'witch', this.anim.name, this.anim.frame, this.x, this.y, 1, this.face, { variant: 'ghost', alpha: this.alpha * 0.25 });
  }
}

class Witch extends Boss {
  constructor(W, def) {
    super(W, def, { x: 760 });
    def.w = 32; def.h = 88;
    this.setSprite('witch', 1, 'mire');
    this.flying = true; this.fric = 0.9; this.walk = 0.9; this.prefer = 170; this.turnDelay = 6;
    this.critDist = 40; this.critRange = 60; this.hover = 4; this.fade = 1; this.bs = 1.8;
    this.flyAnim = 'idle'; this.stunAnim = 'hit';
  }
  autoAnim() {
    if (this.stunT > 0) { this.anim.hold('hit', 2); return; }
    this.anim.play(Math.abs(this.vx) > 0.4 ? 'run' : 'idle');
  }
  patterns() {
    return [
      { n: 'bolt', w: 3 },
      { n: 'orbs', w: 2, cd: 320 },
      { n: 'thorns', min: 40, w: 2.5, cd: 120 },
      { n: 'vials', min: 60, w: 1.6, cd: 360 },
      { n: 'swipe', max: 80, w: 4 },
      { n: 'teleport', max: 100, w: 3, cd: 90 },
      { n: 'teleport', min: 320, w: 1, cd: 200 },
      { n: 'clones', ph: 2, w: 3, cd: 700, cond() { return this.W.extras.filter(e => !e.dead).length === 0; } },
      { n: 'rootWave', ph: 2, w: 1.8, cd: 400 },
      { n: 'skull', ph: 2, min: 70, w: 1.6, cd: 380 },
    ];
  }
  hurtboxes() { return [{ x: this.x - 16, y: this.y - 88, w: 32, h: 84 }]; }
  get cy() { return this.y - 50; }
  tick() {
    const target = this.stunT > 0 || this.dead ? CFG.GROUND : CFG.GROUND - this.hover + Math.sin(this.t * 0.05) * 3;
    this.y = U.lerp(this.y, target, 0.12);
    if (Math.random() < 0.35 && this.fade > 0.5) FX.add({ x: this.x + U.rand(-14, 14), y: this.y, vy: U.rand(0.1, 0.4), vx: U.rand(-0.2, 0.2), life: 30, col: '#4a8a5a', col2: '#0a1a10', type: 'smoke', s: 3, ground: false, a: 0.6 });
  }
  handPos() { return { x: this.lx(34), y: this.y - 62 }; }
  *charge(n) {
    this.act('attack1', 0, 3, n, 999);
    this.warnLine(() => { const h = this.handPos(); return [h.x, h.y, this.p.x, this.p.y - 22]; }, n, 'danger');
    for (let i = 0; i < n; i++) {
      this.faceP();
      const h = this.handPos();
      if (i % 2 === 0) FX.add({ x: h.x + U.rand(-10, 10), y: h.y + U.rand(-10, 10), life: 12, col: '#c0ff80', glow: true, ground: false });
      yield;
    }
  }
  *bolt() {
    const n = this.phase >= 2 ? 1 : U.chance(0.5) ? 3 : 1;
    yield* this.charge(20);
    for (let k = 0; k < n; k++) {
      const h = this.handPos(), p = this.p;
      this.act('attack1', 4, 6, 10, 6);
      Snd.curse();
      const base = Math.atan2(p.y - 22 - h.y, p.x - h.x);
      const spread = this.phase >= 2 ? [-2, -1, 0, 1, 2] : [0];
      for (const i of spread) {
        const a = base + i * 0.2;
        this.spawn(new Proj({ kind: 'curse', x: h.x, y: h.y, vx: Math.cos(a) * 4.6, vy: Math.sin(a) * 4.6, r: 5, dmg: this.phase >= 2 ? 65 : 70, life: 160 }));
      }
      yield* this.wait(n > 1 ? 16 : 10);
      if (k < n - 1) { this.act('attack1', 2, 3, 6, 999); yield* this.wait(6); }
    }
    yield* this.wait(24);
  }
  *orbs() {
    this.act('attack1', 0, 3, 26, 999);
    this.tag('저주 구슬', 'danger');
    yield* this.wait(26);
    this.act('attack1', 4, 7, 20, 6);
    Snd.magic();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i - 1) * 0.9;
      this.spawn(new Proj({ kind: 'orb', x: this.x + Math.cos(a) * 44, y: this.y - 80 + Math.sin(a) * 36, r: 7, dmg: 80, life: 280 + i * 20, homing: 0.035, maxSpd: 2.8, homeDelay: 30 + i * 18, explode: { r: 30, dmg: 60 } }));
    }
    yield* this.wait(40);
  }
  *thorns() {
    this.faceP();
    this.act('attack2', 0, 3, 22, 999);
    this.tag('가시 덩굴', 'danger');
    yield* this.wait(22);
    this.act('attack2', 4, 7, 20, 6);
    Snd.curse(); R.shake(2);
    for (let i = 0; i < 8; i++) {
      const x = this.x + this.face * (46 + i * 40);
      if (x < 10 || x > this.W.arena.w - 10) break;
      this.spawn(new Pillar({ kind: 'thorn', x, w: 28, h: 60, delay: 22 + i * 8, dur: 30, dmg: 85, kb: 5 }));
    }
    yield* this.wait(56);
  }
  *vials() {
    this.faceP();
    for (let k = 0; k < 2; k++) {
      this.act('attack1', 0, 3, 14, 999);
      yield* this.wait(14);
      this.act('attack1', 4, 5, 8, 4);
      const h = this.handPos();
      const tx = this.p.x + (k === 0 ? 0 : this.p.vx * 26 + U.rand(-50, 50)), flight = 46;
      Snd.whoosh();
      this.spawn(new Proj({ kind: 'vial', x: h.x, y: h.y - 4, vx: (tx - h.x) / flight, vy: -5, grav: 0.22, r: 4, dmg: 40, life: 200 }));
      yield* this.wait(10);
    }
    yield* this.wait(26);
  }
  *swipe() {
    this.faceP();
    this.act('attack2', 0, 3, 16, 999);
    const dl = U.randi(2, 8);
    this.warn({ x: -2, y: -56, w: 54, h: 56 }, 14 + dl, 'parry');
    yield* this.track(14);
    this.glint(4, -44, false, '지팡이 휘두르기');
    yield* this.wait(dl);
    this.act('attack2', 4, 7, 14, 6);
    Snd.swing(0.5); this.vx = this.face * 3;
    this.strike({ x: -2, y: -56, w: 54, h: 56 }, 6, { dmg: 90, kb: 5, parry: true, type: 'curse', fx: 'none' });
    yield* this.wait(16);
    if (Math.random() < 0.6) { yield* this.teleport(); return; }
    yield* this.wait(24);
  }
  *vanish(n = 16) {
    this.invuln = true;
    Snd.whoosh();
    for (let i = 0; i < n; i++) {
      this.fade = 1 - i / n;
      if (i % 2 === 0) FX.add({ x: this.x + U.rand(-14, 14), y: this.y - U.rand(0, 80), vy: -0.8, life: 24, col: '#6aff7a', col2: '#0a2a1a', glow: true, ground: false, s: 2 });
      yield;
    }
    this.fade = 0;
  }
  *appear(n = 16) {
    for (let i = 0; i < n; i++) {
      this.fade = i / n;
      if (i % 2 === 0) FX.add({ x: this.x + U.rand(-14, 14), y: this.y - U.rand(0, 80), vy: -0.8, life: 24, col: '#6aff7a', col2: '#0a2a1a', glow: true, ground: false, s: 2 });
      yield;
    }
    this.fade = 1; this.invuln = false;
  }
  pickSpot(minD = 200, maxD = 300) {
    const W = this.W, px = this.p.x;
    const opts = [px - U.rand(minD, maxD), px + U.rand(minD, maxD)].filter(x => x > 50 && x < W.arena.w - 50);
    return opts.length ? U.pick(opts) : (px < W.arena.w / 2 ? W.arena.w - 100 : 100);
  }
  *teleport() {
    yield* this.vanish();
    this.x = this.pickSpot();
    this.faceP();
    yield* this.wait(14);
    yield* this.appear();
    if (Math.random() < 0.5) yield* this.bolt(); else yield* this.wait(10);
  }
  *clones() {
    yield* this.vanish();
    const spots = [110, this.W.arena.w / 2, this.W.arena.w - 110].sort(() => Math.random() - 0.5);
    this.x = spots[0];
    for (let i = 1; i < 3; i++) this.W.extras.push(new WitchClone(this.W, spots[i], this));
    this.tag('분신', 'danger');
    yield* this.wait(10);
    yield* this.appear();
    Snd.magic();
    this.restT = 30;
  }
  *rootWave() {
    this.act('attack2', 0, 3, 30, 999);
    this.tag('뿌리 물결 — 점프!', 'danger');
    yield* this.wait(30);
    this.act('attack2', 4, 7, 20, 10);
    Snd.roar(1.8); R.shake(4);
    const Wd = this.W.arena.w, px = this.p.x;
    for (const side of [-1, 1]) {
      const start = side < 0 ? 20 : Wd - 20;
      const n = Math.ceil(Math.abs(px - start) / 44) + 2;
      for (let i = 0; i < n; i++) this.spawn(new Pillar({ kind: 'thorn', x: start - side * i * 44, w: 30, h: 36, delay: 20 + i * 6, dur: 24, dmg: 80, kb: 5 }));
    }
    yield* this.wait(70);
  }
  *skull() {
    this.act('attack1', 0, 3, 44, 999);
    this.tag('해골 저주', 'danger');
    for (let i = 0; i < 44; i++) {
      FX.add({ x: this.x + U.rand(-30, 30), y: this.y - 130 + U.rand(-30, 30), life: 14, col: '#7aff6a', glow: true, ground: false });
      if (i === 0) Snd.curse();
      yield;
    }
    this.act('attack1', 4, 7, 20, 6);
    this.spawn(new Proj({ kind: 'skull', x: this.x, y: this.y - 130, vx: this.face * 1.2, vy: 0, r: 13, dmg: 110, life: 320, homing: 0.04, maxSpd: 2.4, explode: { r: 52, dmg: 90 } }));
    Snd.roar(1.6);
    yield* this.wait(40);
  }
  *transition() {
    this.invuln = true;
    this.act('attack1', 0, 3, 40, 999);
    yield* this.wait(40);
    Snd.roar(1.5);
    this.act('attack1', 4, 7, 24, 999);
    this.enterPhase2('#7aff6a');
    this.spawn(new Blast({ x: this.x, y: this.y - 50, r: 90, delay: 0, dmg: 40, kind: 'curse', kb: 7 }));
    yield* this.wait(40);
    this.invuln = false; this.lock = 0;
    yield* this.clones();
  }
  *intro() {
    this.fade = 0;
    yield* this.wait(30);
    yield* this.appear(40);
    this.act('attack1', 0, 3, 40, 999);
    Snd.curse();
    yield* this.wait(60);
    this.lock = 0;
  }
  onStagger() { this.fade = 1; this.invuln = false; }
  draw(c, g) {
    if (this.fade > 0.05) this.shadow(c, 16);
    this.drawBody({ alpha: this.alpha * this.fade });
    if (this.fade > 0.3) {
      const h = this.handPos();
      R.addLight(h.x, h.y, 70, '#7aff6a', 0.5 * this.fade);
      R.addLight(this.x, this.y - 60, 90, this.phase >= 2 ? '#5aff9a' : '#8aff7a', 0.25 * this.fade);
    }
  }
}
BOSS_CLASS.witch = Witch;
