'use strict';
// 무너진 왕 아우렐 — 빠르고 정확한 검사. 공격을 일부러 늦게 휘둘러요. 2페이즈에는 어둠에 삼켜져요.
// 그림: attack1 = 옆베기, attack2 = 크게 내려베기, attack3 = 낮게 찌르며 돌진 (모두 2번 프레임이 맞는 순간)
class King extends Boss {
  constructor(W, def) {
    super(W, def, { x: 760 });
    def.w = 40; def.h = 104;
    this.setSprite('king', 2, null);
    this.bs = 1.85; this.autoFx = false;
    this.walk = 1.05; this.prefer = 100; this.turnDelay = 8; this.critDist = 52; this.critRange = 84;
    this.countering = false; this.countered = false; this.fade = 1;
  }
  patterns() {
    return [
      { n: 'combo', max: 105, w: 4 },
      { n: 'delayed', max: 100, w: 2 },
      { n: 'lunge', min: 90, max: 250, w: 2.5, cd: 120 },
      { n: 'crescent', min: 60, w: 2, cd: 140 },
      { n: 'pillars', w: 1.4, cd: 340 },
      { n: 'counter', max: 120, w: 1.2, cd: 460 },
      { n: 'jumpSlam', min: 100, w: 1.6, cd: 220 },
      { n: 'shadowDash', ph: 2, w: 2, cd: 260 },
      { n: 'darkRain', ph: 2, w: 1.4, cd: 400 },
      { n: 'eclipse', ph: 2, w: 1.2, cd: 700, cond() { return this.hp < this.maxHp * 0.35; } },
    ];
  }
  hurtboxes() { const cr = this.stunT > 0 ? 27 : 0; return [{ x: this.x - 20, y: this.y - 104 + cr, w: 40, h: 104 - cr }]; }
  get cy() { return this.y - 58; }
  // 한 번 휘두르기 (준비 → 베기)
  *swing(kind, wind, opt = {}) {
    const S = {
      slash: { sheet: 'attack1', box: { x: -4, y: -78, w: 74, h: 80 }, dmg: 110, name: '베기' },
      upslash: { sheet: 'attack2', box: { x: -4, y: -96, w: 70, h: 96 }, dmg: 105, name: '내려베기' },
      thrust: { sheet: 'attack3', box: { x: 10, y: -50, w: 84, h: 30 }, dmg: 120, name: '찌르기' },
      overhead: { sheet: 'attack2', box: { x: 0, y: -84, w: 76, h: 86 }, dmg: 150, name: '왕의 일격' },
    }[kind];
    this.faceP();
    this.act(S.sheet, 0, 1, wind, 999);
    if (!opt.noWarn) { const wb = Object.assign({}, S.box); if (kind === 'thrust') wb.w += 50; this.warn(wb, wind + (opt.delay || 0) + 5, opt.parry === false ? 'danger' : 'parry'); }
    yield* this.track(wind);
    if (opt.delay) { this.act(S.sheet, 1, 1, opt.delay, 999); for (let i = 0; i < opt.delay; i++) { this.faceP(); yield; } }
    if (opt.glint !== false) this.glint(kind === 'thrust' ? 30 : -10, -60, opt.parry === false, opt.name || S.name);
    yield* this.wait(4);
    this.act(S.sheet, 2, 3, 12, 8);
    Snd.swing(1);
    this.vx = this.face * (opt.lunge != null ? opt.lunge : kind === 'thrust' ? 7 : 3.5);
    yield* this.wait(1);
    this.strike(S.box, 6, { dmg: Math.round(S.dmg * (this.phase >= 2 ? 1.1 : 1)), kb: kind === 'overhead' ? 6 : 5, parry: opt.parry !== false, type: this.phase >= 2 ? 'dark' : null });
    if (kind === 'thrust') for (let i = 0; i < 6; i++) { this.vx = this.face * 6; yield; }
    yield* this.wait(7);
  }
  *combo() {
    const seqs = [['slash', 'upslash'], ['slash', 'upslash', 'thrust'], ['upslash', 'slash', 'slash'], ['thrust', 'slash'], ['slash', 'slash', 'upslash', 'thrust']];
    const seq = U.pick(seqs).slice();
    if (this.phase >= 2) seq.push(U.pick(['slash', 'upslash']));
    for (let i = 0; i < seq.length; i++) {
      yield* this.swing(seq[i], i === 0 ? 18 : U.randi(6, 12), { delay: U.chance(0.25) ? U.randi(10, 26) : 0, glint: i === 0 || U.chance(0.4) });
    }
    if (this.phase >= 2 && U.chance(0.5)) yield* this.fireCrescent(true);
    yield* this.wait(30);
  }
  *delayed() {
    this.faceP();
    this.act('attack2', 0, 1, 20, 999);
    const hold = U.randi(36, 64);
    this.warn({ x: 0, y: -84, w: 76, h: 86 }, hold + 6, 'parry');
    for (let i = 0; i < hold; i++) { this.faceP(); this.vx = this.dirTo() * 0.3; if (i % 10 === 0) FX.add({ x: this.lxs(-6), y: this.y - 100, vy: -0.5, life: 14, col: this.phase >= 2 ? '#c080ff' : '#fff0c0', glow: true, ground: false }); yield; }
    yield* this.swing('overhead', 1, { lunge: 4, noWarn: true });
    R.shake(5); Snd.boom(0.8);
    const ix = this.lxs(60);
    FX.burst(ix, CFG.GROUND - 2, 16, this.phase >= 2 ? '#d0a0ff' : '#fff0c0', 3.5, this.phase >= 2 ? '#4a1a8a' : '#c8902a');
    if (this.phase >= 2) this.spawn(new Wave({ x: ix, dir: this.face, kind: 'dark', spd: 5.5, h: 24, life: 60, dmg: 85 }));
    yield* this.wait(40);
  }
  *lunge() {
    this.faceP();
    this.act('attack3', 0, 1, 20, 999);
    const dl = U.randi(2, 10);
    this.warn({ x: 6, y: -54, w: 175, h: 34 }, 20 + dl, 'parry');
    yield* this.track(20);
    this.glint(30, -50, false, '돌진');
    yield* this.wait(dl);
    this.act('attack3', 2, 3, 14, 10);
    Snd.whoosh();
    this.strike({ x: 6, y: -54, w: 90, h: 34 }, 12, { dmg: 125, kb: 5, parry: true });
    for (let i = 0; i < 14; i++) { this.vx = this.face * 8.5; if (i % 2 === 0) FX.add({ x: this.x, y: this.y - 40, life: 12, s: 4, col: this.phase >= 2 ? '#6a3aaa' : '#c8b070', col2: '#1a1020', glow: true, ground: false }); yield; }
    if (U.chance(0.45)) yield* this.swing('upslash', 4, { lunge: 2, glint: false });
    yield* this.wait(28);
  }
  *fireCrescent(high) {
    this.faceP();
    this.act('attack1', 0, 1, 14, 999);
    { const yy = high ? CFG.GROUND - 58 : CFG.GROUND - 20; this.warnAt({ x: this.face > 0 ? this.x + 20 : this.x - 620, y: yy - 16, w: 600, h: 32 }, 18, 'danger'); }
    yield* this.track(14);
    this.tag(high ? '높은 검기 — 구르기' : '낮은 검기 — 점프', 'danger');
    yield* this.wait(4);
    this.act('attack1', 2, 3, 10, 8);
    Snd.swing(1); Snd.magic();
    const p2 = this.phase >= 2;
    const y = high ? CFG.GROUND - 58 : CFG.GROUND - 20;
    const pr = this.spawn(new Proj({ kind: p2 ? 'dark' : 'light', x: this.lxs(24), y, vx: this.face * 5.8, vy: 0, r: 16, dmg: 90, life: 140, noGround: true, pierce: true }));
    pr.kind = 'crescent'; pr.pal = KIND[p2 ? 'dark' : 'light'];
    yield* this.wait(10);
  }
  *crescent() {
    yield* this.fireCrescent(false);
    if (this.phase >= 2 || U.chance(0.4)) { yield* this.wait(16); yield* this.fireCrescent(this.phase >= 2); }
    yield* this.wait(30);
  }
  *pillars() {
    this.act('attack2', 2, 3, 20, 999);
    this.tag('빛의 기둥', 'danger');
    yield* this.wait(22);
    Snd.magic(); R.shake(3);
    const k = this.phase >= 2 ? 'dark' : 'light';
    for (let i = 0; i < (this.phase >= 2 ? 4 : 3); i++) {
      this.spawn(new Pillar({ kind: k, x: U.clamp(this.p.x + this.p.vx * 12, 20, this.W.arena.w - 20), w: 30, h: 320, delay: 34, dur: 22, dmg: 110, kb: 6 }));
      yield* this.wait(26);
    }
    yield* this.wait(30);
  }
  *counter() {
    this.faceP();
    this.act('attack3', 0, 0, 10, 999);
    yield* this.wait(10);
    this.countering = true; this.countered = false;
    this.tag('반격 자세 — 때리지 마세요', 'danger');
    FX.flare(this.lxs(10), this.y - 60, '#ffffff', 9, 30); Snd.glint();
    for (let i = 0; i < 80 && !this.countered; i++) { this.faceP(); if (i % 20 === 0) FX.flare(this.lxs(14), this.y - 56, '#fff6c0', 5, 14); yield; }
    this.countering = false;
    if (this.countered) {
      Snd.parry(); R.flash('#ffffff', 0.3);
      this.x = U.clamp(this.p.x - this.dirTo() * 40, 30, this.W.arena.w - 30);
      this.faceP();
      yield* this.wait(4);
      yield* this.swing('slash', 2, { parry: false, glint: false, lunge: 3 });
      this.strike({ x: -4, y: -78, w: 74, h: 80 }, 4, { dmg: 160, kb: 7, down: true, unblockable: true });
      yield* this.wait(20);
    } else yield* this.swing('thrust', 4);
    yield* this.wait(26);
  }
  takeDamage(dmg, poiseDmg, src, o = {}) {
    if (this.countering && !o.crit) { this.countered = true; FX.spark(this.lxs(10), this.y - 50, 0, 14, '#ffffff'); Snd.clang(); return false; }
    return super.takeDamage(dmg, poiseDmg, src, o);
  }
  *jumpSlam() {
    this.faceP();
    this.act('attack2', 0, 0, 16, 999);
    this.tag('뛰어 내려찍기', 'danger');
    yield* this.wait(16);
    this.vy = -9; this.onGround = false;
    this.vx = U.clamp((this.p.x - this.x) / (2 * 9 / CFG.GRAV), -7, 7);
    { const air = 2 * 9 / CFG.GRAV, lx = this.x + this.vx * air + this.face * 28; this.warnCircle(() => ({ x: lx, y: CFG.GROUND - 10 }), 56, Math.round(air), 'danger'); }
    Snd.whoosh();
    this.act('jump', 0, 1, 10, 999);
    yield;
    let i = 0;
    while (!this.onGround && i++ < 100) { if (this.vy > 1 && this.anim.name === 'jump') this.act('attack2', 1, 2, 12, 999); yield; }
    this.vx = 0;
    this.act('attack2', 2, 3, 10, 30);
    R.shake(7);
    this.spawn(new Blast({ x: this.lxs(20), y: CFG.GROUND - 10, r: 56, delay: 0, dmg: 120, kind: this.phase >= 2 ? 'dark' : 'light', kb: 7 }));
    yield* this.wait(50);
  }
  *shadowDash() {
    for (let n = 0; n < 3; n++) {
      Snd.whoosh();
      for (let i = 0; i < 8; i++) { this.fade = 1 - i / 8; FX.add({ x: this.x + U.rand(-18, 18), y: this.y - U.rand(0, 105), vy: -1, life: 20, col: '#9a4aff', col2: '#1a0828', glow: true, ground: false, s: 2 }); yield; }
      this.invuln = true;
      yield* this.wait(10);
      const side = U.chance(0.6) ? -this.p.face : this.p.face;
      this.x = U.clamp(this.p.x + side * 60, 30, this.W.arena.w - 30);
      this.faceP();
      for (let i = 0; i < 8; i++) { this.fade = i / 8; yield; }
      this.invuln = false;
      yield* this.swing('slash', n === 0 ? 10 : 8, { lunge: 3, name: '그림자 베기' });
      yield* this.wait(8);
    }
    this.fade = 1;
    yield* this.wait(30);
  }
  *darkRain() {
    this.act('attack2', 0, 0, 26, 999);
    this.tag('어둠의 칼비', 'danger');
    yield* this.wait(26);
    Snd.magic(); Snd.roar(1.6);
    for (let w = 0; w < 2; w++) for (let i = 0; i < 9; i++) {
      const x = U.clamp(this.p.x + (i - 4) * 46 + (w ? 23 : 0), 16, this.W.arena.w - 16);
      const f = this.spawn(new Faller({ x, delay: 30 + w * 34 + U.randi(0, 6), kind: 'dark', dmg: 85, size: 6, y: -20 }));
      f.kind = 'blade';
    }
    yield* this.wait(70);
  }
  *eclipse() {
    this.invuln = true;
    this.act('attack2', 0, 0, 110, 999);
    this.tag('일식 — 멀리 도망치세요', 'danger');
    this.flying = true;
    for (let i = 0; i < 30; i++) { this.vy = -1.8; yield; }
    this.vy = 0;
    this.spawn(new Blast({ x: this.x, y: this.y - 40, r: 175, delay: 80, dmg: 170, kind: 'dark', kb: 8 }));
    for (let i = 0; i < 80; i++) {
      const a = U.rand(0, Math.PI * 2), r = U.rand(80, 160);
      FX.add({ x: this.x + Math.cos(a) * r, y: this.y - 40 + Math.sin(a) * r, vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4, drag: 0.98, life: 30, col: '#c080ff', col2: '#2a0a4a', glow: true, ground: false });
      R.addLight(this.x, this.y - 40, 50 + i, '#9a4aff', 0.6);
      yield;
    }
    this.flying = false; this.invuln = false;
    yield* this.wait(60);
  }
  *transition() {
    this.invuln = true;
    this.act('hit', 0, 3, 30, 999);
    yield* this.wait(50);
    Snd.shatter(); Snd.roar(1.3);
    FX.debris(this.x, this.y - 90, 20, '#d8b050', 3.5);
    this.variant = 'dark';
    this.enterPhase2('#9a4aff');
    this.spawn(new Blast({ x: this.x, y: this.y - 40, r: 110, delay: 0, dmg: 40, kind: 'dark', kb: 7 }));
    this.act('attack2', 0, 0, 50, 999);
    yield* this.wait(50);
    this.invuln = false; this.lock = 0;
  }
  *intro() {
    this.act('idle', 0, 0, 60, 999);
    yield* this.wait(60);
    this.act('attack1', 0, 1, 30, 999);
    Snd.glint();
    yield* this.wait(40);
    this.act('attack1', 2, 3, 10, 20);
    Snd.swing(1);
    yield* this.wait(30);
    this.lock = 0;
  }
  draw(c, g) {
    this.shadow(c, 26);
    const p2 = this.phase >= 2;
    this.drawBody({ alpha: this.alpha * this.fade, glow: p2 ? 0.15 : 0 });
    if (this.countering) { PX.circle(g, this.lxs(12), this.y - 75, 3, '#ffffff'); R.addLight(this.lxs(12), this.y - 75, 70, '#ffffff', 0.6); }
    R.addLight(this.x, this.y - 80, 120, p2 ? '#9a4aff' : '#ffd890', 0.4);
    if (p2 && Math.random() < 0.3) FX.add({ x: this.x + U.rand(-16, 16), y: this.y - U.rand(10, 80), vy: -0.6, life: 30, col: '#a060ff', col2: '#1a0828', glow: true, ground: false });
  }
}
BOSS_CLASS.king = King;
