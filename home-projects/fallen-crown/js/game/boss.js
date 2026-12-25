'use strict';
// 보스 공통 — 공격 패턴은 "제너레이터" 로 써요. yield 한 번이 1프레임이라 타이밍을 읽기 쉬워요.
class Boss {
  constructor(W, def, o = {}) {
    this.W = W; this.def = def;
    this.x = o.x || 560; this.y = CFG.GROUND; this.vx = 0; this.vy = 0; this.face = -1;
    this.maxHp = def.hp; this.hp = def.hp; this.hpLag = def.hp;
    this.maxPoise = def.poise; this.poise = def.poise; this.poiseT = 0;
    this.phase = 1; this.gen = null; this.cool = {}; this.last = null; this.t = 0;
    this.hitboxes = []; this.flash = 0; this.stunT = 0; this.invuln = false; this.dead = false; this.deadT = 0;
    this.P = {}; this.T = {}; this.ps = 0.2;
    this.flying = false; this.onGround = true; this.fric = 0.82;
    this.trail = []; this.trailOn = false;
    this.wantPhase2 = false; this.phase2Done = false; this.restT = 50;
    this.crittable = true; this.critLock = false; this.critRange = 50; this.critDist = 30;
    this.walk = 0.7; this.prefer = 70; this.turnDelay = 14; this.turnT = 0;
    this.dmgShown = 0; this.dmgT = 0; this.alpha = 1; this.bleeds = true;
    this.armor = false; this.noParry = false;
    // 그림
    this.spr = null; this.anim = null; this.scale = 1; this.variant = null; this.lock = 0; this.tagT = 0; this.tagS = ''; this.tagK = '';
    this.bs = 1;         // 공격 범위 배율
    this.spdK = 1.33;    // 걷기·돌진 속도 배율 (화면이 커진 만큼)
  }
  setSprite(spr, scale, variant) { this.spr = spr; this.anim = new Anim(spr, Object.keys(SPR[spr].anims)[0]); this.scale = scale; this.variant = variant || null; }
  // 공격 그림: 프레임 f0→f1 을 n 프레임 동안 보여 주고 hold 프레임 더 유지
  act(name, f0, f1, n, hold = 0) { this.anim.spanTo(name, f0, f1, n); this.lock = n + hold; }
  actPlay(name, speed = 1) { this.anim.play(name, speed, true); const d = this.anim.def; this.lock = Math.ceil(d.frames * 60 / (d.fps * speed)); }
  // 머리 위 기술 이름표 (노랑 = 패링 가능, 빨강 = 피해야 함)
  tag(text, kind = 'parry') { this.tagS = text; this.tagK = kind; this.tagT = 60; }
  autoAnim() {
    if (!this.anim) return;
    const a = this.anim;
    if (this.stunT > 0) { a.play(this.stunAnim || 'hit', 0.4); return; }
    if (this.flying) { a.play(this.flyAnim || 'fly'); return; }
    if (!this.onGround) { a.play(this.vy < 0 ? (SPR[this.spr].anims.jump ? 'jump' : 'idle') : (SPR[this.spr].anims.fall ? 'fall' : 'idle')); return; }
    const mv = Math.abs(this.vx) > 0.35;
    const run = SPR[this.spr].anims.run ? 'run' : 'walk';
    a.play(mv ? run : 'idle', mv ? U.clamp(Math.abs(this.vx * this.spdK) / 1.6, 0.6, 1.8) : 1);
  }
  drawBody(o = {}) {
    drawActor(this.spr, this.anim, this.x + (o.dx || 0), this.y + (o.dy || 0), this.scale, this.face, Object.assign({ variant: this.variant, flash: this.flash, alpha: this.alpha }, o));
  }
  // ───── 도움 함수 ─────
  get p() { return this.W.player; }
  dist() { return Math.abs(this.p.x - this.x); }
  dirTo() { return Math.sign(this.p.x - this.x) || this.face; }
  facingP() { return this.dirTo() === this.face; }
  faceP() { this.face = this.dirTo(); }
  lx(x) { return this.x + this.face * x; }
  lxs(x) { return this.x + this.face * x * this.bs; }
  pose(obj, speed) { Object.assign(this.T, obj); if (speed) this.ps = speed; }
  snap(obj) { Object.assign(this.T, obj); Object.assign(this.P, obj); }
  *wait(n) { for (let i = 0; i < n; i++) yield; }
  *track(n, follow = 0) { for (let i = 0; i < n; i++) { this.faceP(); if (follow) this.vx = this.dirTo() * follow; yield; } }
  *idle(n) {
    for (let i = 0; i < n; i++) {
      this.turnToward();
      const d = this.dist();
      if (d > this.prefer + 24) this.vx = this.dirTo() * this.walk;
      else if (d < this.prefer - 34) this.vx = -this.dirTo() * this.walk * 0.6;
      this.onIdle && this.onIdle();
      yield;
    }
  }
  *approach(dist, max, spd) {
    for (let i = 0; i < max && this.dist() > dist; i++) { this.faceP(); this.vx = this.dirTo() * (spd || this.walk); this.onIdle && this.onIdle(); yield; }
  }
  turnToward() {
    if (!this.facingP()) { if (++this.turnT > this.turnDelay) { this.face = this.dirTo(); this.turnT = 0; } } else this.turnT = 0;
  }
  worldBox(b) {
    const k = this.bs, x = b.x * k, y = b.y * k, w = b.w * k, h = b.h * k;
    return this.face > 0 ? { x: this.x + x, y: this.y + y, w, h } : { x: this.x - x - w, y: this.y + y, w, h };
  }
  // 공격 판정을 frames 동안 켜요. 판정은 보스를 따라 움직여요.
  strike(box, frames, info) {
    this.hitboxes.push({ box, life: frames, info: Object.assign({ dmg: 100, kb: 4, parry: false }, info), done: false });
    // 휘두른 자국 이펙트
    if (info && info.fx !== 'none' && (info.fx || this.autoFx !== false)) {
      const wb = this.worldBox(box), cx = this.x, cy = wb.y + wb.h * 0.55;
      const r = Math.max(24, Math.min(140, Math.abs((this.face > 0 ? wb.x + wb.w : wb.x) - cx)));
      const col = info.fxCol || (info.type && KIND[info.type] ? KIND[info.type][1] : '#f0e8ff');
      FX.slash(cx, cy, r, this.face, info.fx || 'slash', col, Math.max(12, wb.h * 0.5));
    }
  }
  glint(lx, ly, red, name) {
    const x = this.lx(lx * this.bs), y = this.y + ly * this.bs;
    if (name) this.tag(name, red ? 'danger' : 'parry');
    FX.flare(x, y, red ? '#ff5040' : '#fff6c0', red ? 7 : 6, 20);
    if (red) Snd.curse(); else Snd.glint();
  }
  spawn(h) { return this.W.spawn(h); }
  // 공격 범위 예고. box 는 strike 와 같은 모양이고, n 프레임 뒤에 맞아요 (노랑=패링, 빨강=회피)
  warn(box, n, kind = 'danger', o = {}) { return this.spawn(new Tele(Object.assign({ boss: this, rel: box, dur: Math.max(4, n), tk: kind }, o))); }
  warnAt(box, n, kind = 'danger', o = {}) { return this.spawn(new Tele(Object.assign({ box, dur: Math.max(4, n), tk: kind }, o))); }
  warnCircle(fn, r, n, kind = 'danger', o = {}) { return this.spawn(new Tele(Object.assign({ boss: this, shape: 'circle', centerFn: fn, r, dur: Math.max(4, n), tk: kind }, o))); }
  warnLine(fn, n, kind = 'danger', o = {}) { return this.spawn(new Tele(Object.assign({ boss: this, shape: 'line', lineFn: fn, dur: Math.max(4, n), tk: kind, hold: 2 }, o))); }

  hurtboxes() { const w = this.def.w || 30, h = this.def.h || 60; return [{ x: this.x - w / 2, y: this.y - h, w, h }]; }
  get cy() { return this.y - (this.def.h || 60) / 2; }

  // ───── 매 프레임 ─────
  update() {
    const W = this.W;
    this.t++;
    for (const k in this.T) { const v = this.P[k]; this.P[k] = v === undefined ? this.T[k] : v + (this.T[k] - v) * this.ps; }
    if (this.flash > 0) this.flash -= 0.14;
    if (this.tagT > 0) this.tagT--;
    if (this.anim) { this.anim.update(); if (this.lock > 0) this.lock--; else if (!this.dead) this.autoAnim(); }
    if (this.dmgT > 0 && --this.dmgT === 0) this.dmgShown = 0;
    this.hpLag = this.hpLag > this.hp ? (this.dmgT > 30 ? this.hpLag : Math.max(this.hp, this.hpLag - this.maxHp * 0.006)) : this.hp;
    if (this.dead) { this.updateDead(); return; }
    if (this.stunT > 0) {
      if (!this.critLock) this.stunT--;
      this.stunPose();
      if (this.stunT <= 0) { this.gen = this.recover(); }
    } else {
      if (!this.gen) this.choose();
      if (this.gen) { const r = this.gen.next(); if (r.done) { this.gen = null; this.lock = Math.min(this.lock, 6); } }
    }
    // 물리
    this.x += this.vx * (this.onGround || this.flying ? this.spdK : 1);
    if (!this.flying) {
      this.vy += CFG.GRAV; this.y += this.vy;
      if (this.y >= CFG.GROUND) {
        if (!this.onGround && this.vy > 2.5 && this.onLand) this.onLand(this.vy);
        this.y = CFG.GROUND; this.vy = 0; this.onGround = true;
      } else this.onGround = false;
      if (this.onGround) this.vx *= this.fric;
    } else { this.y += this.vy; this.vx *= this.fric; this.vy *= this.fric; }
    const m = this.margin || 24;
    this.x = U.clamp(this.x, m, W.arena.w - m);
    // 공격 판정
    for (const hb of this.hitboxes) {
      hb.life--;
      if (!hb.done && W.hitPlayer(this.worldBox(hb.box), Object.assign({ x: this.x }, hb.info), this)) hb.done = true;
    }
    this.hitboxes = this.hitboxes.filter(h => h.life > 0);
    // 무기 궤적
    for (const tr of this.trail) tr.age++;
    while (this.trail.length && this.trail[0].age > 7) this.trail.shift();
    if (this.trailOn && this.tipSample) this.trail.push(Object.assign(this.tipSample(), { age: 0 }));
    // 자세(강인도) 회복
    if (this.poiseT > 0) this.poiseT--; else this.poise = Math.min(this.maxPoise, this.poise + this.maxPoise * 0.006);
    this.tick && this.tick();
  }
  choose() {
    if (this.wantPhase2 && !this.phase2Done) { this.phase2Done = true; this.gen = this.transition(); return; }
    if (this.restT > 0) { const n = this.restT; this.restT = 0; this.gen = this.idle(n); return; }
    const d = this.dist(), behind = !this.facingP();
    const opts = this.patterns().filter(o =>
      (o.ph || 1) <= this.phase && (!o.only || o.only === this.phase) && d >= (o.min || 0) && d <= (o.max || 9999) &&
      !(this.cool[o.n] > this.t) && (!o.behind || behind) && (!o.cond || o.cond.call(this)));
    if (!opts.length) { this.gen = this.idle(16); return; }
    let tot = 0;
    for (const o of opts) { o._w = (o.w || 1) * (o.n === this.last ? 0.25 : 1); tot += o._w; }
    let r = Math.random() * tot, sel = opts[opts.length - 1];
    for (const o of opts) { r -= o._w; if (r <= 0) { sel = o; break; } }
    this.last = sel.n;
    if (sel.cd) this.cool[sel.n] = this.t + sel.cd;
    this.gen = this[sel.n]();
    const rest = sel.rest != null ? sel.rest : U.randi(18, 42);
    this.restT = Math.round(rest * (this.phase >= 2 ? 0.65 : 1));
  }
  *recover() { this.restT = 20; yield* this.wait(24); }
  *transition() { yield* this.wait(10); this.phase = 2; }
  stunPose() {}
  enterPhase2(col = '#ffffff') {
    this.phase = 2; Music.setPhase(2); this.W.arena.phase = 2;
    R.flash(col, 0.45); R.shake(10);
    R.zoom(1.12, this.x, this.cy, 40);
    this.W.banner2 = 160;
  }

  takeDamage(dmg, poiseDmg, src, o = {}) {
    if (this.dead || this.invuln) return false;
    if (this.armorMul) dmg = Math.round(dmg * this.armorMul);
    this.hp -= dmg; this.flash = 1;
    this.dmgShown += dmg; this.dmgT = 100;
    if (!o.crit && this.stunT <= 0 && !this.armor) {
      this.poise -= poiseDmg; this.poiseT = 200;
      if (this.poise <= 0) { this.stagger(150); FX.text(this.x, this.y - (this.def.h || 60) - 10, '자세 무너짐!', '#ffe080', 10, 60); }
    }
    if (this.phase === 1 && this.hp <= this.maxHp * 0.5 && this.def.id !== 'dummy') this.wantPhase2 = true;
    if (this.hp <= 0) { this.hp = 0; this.die(); }
    return true;
  }
  stagger(frames) {
    this.lock = 0; this.tagT = 0;
    this.stunT = frames; this.gen = null; this.hitboxes.length = 0; this.trailOn = false; this.poise = this.maxPoise;
    this.vx *= 0.3; this.restT = 0;
    Snd.hit(1);
    this.onStagger && this.onStagger();
  }
  onParried() {
    if (this.noParry) return false;
    this.stagger(140);
    FX.text(this.x, this.y - (this.def.h || 60) - 10, '패링!', '#fff6c0', 12, 60);
    return true;
  }
  critStart(pl) { this.critLock = true; this.stunT = Math.max(this.stunT, 60); }
  critEnd() { this.critLock = false; this.stunT = 40; }
  die() {
    if (this.dead) return;
    this.dead = true; this.deadT = 0; this.gen = null; this.hitboxes.length = 0; this.trailOn = false; this.tagT = 0;
    if (this.anim && SPR[this.spr].anims.death) this.anim.spanTo('death', 0, SPR[this.spr].anims.death.frames - 1, 50);
    this.W.onBossDeath(this);
  }
  updateDead() {
    this.deadT++;
    this.vx *= 0.9;
    if (!this.flying || this.deadT > 30) { this.vy += CFG.GRAV; this.y = Math.min(CFG.GROUND, this.y + this.vy); if (this.y >= CFG.GROUND) this.vy = 0; }
    if (this.deadT > 50) this.alpha = Math.max(0, 1 - (this.deadT - 50) / 110);
    if (this.deadT < 170 && this.deadT % 2 === 0) {
      const hb = this.hurtboxes()[0];
      FX.embers(hb.x + Math.random() * hb.w, hb.y + Math.random() * hb.h, 3, '#ffd070', '#ff5020', 2);
    }
    this.deathPose && this.deathPose();
  }
  // 무기 궤적 그리기 (보스용) — 샘플 { ax, ay, bx, by } 두 점 사이를 이어요
  drawTrail(c, g, col) {
    const T = this.trail;
    for (let i = 0; i < T.length - 1; i++) {
      const A = T[i], B = T[i + 1];
      if (B.age > 6) continue;
      const a = 1 - B.age / 7;
      const quad = [A.ax, A.ay, A.bx, A.by, B.bx, B.by, B.ax, B.ay];
      c.globalAlpha = a * 0.8; PX.poly(c, quad, B.age < 2 ? '#ffffff' : col);
      g.globalAlpha = a * 0.7; PX.poly(g, quad, col);
    }
    c.globalAlpha = 1; g.globalAlpha = 1;
  }
  shadow(c, w) { PX.softShadow(c, this.x, CFG.GROUND + 1, w * 1.35, 0.55 * this.alpha); }
  drawTag(u) {
    if (this.tagT <= 0 || this.dead) return;
    const hb = this.hurtboxes()[0];
    const x = Math.round(R.toScreenX(hb.x + hb.w / 2)), y = Math.round(R.toScreenY(hb.y)) - 18;
    const col = this.tagK === 'danger' ? '#ff4a3a' : '#ffd84a';
    const a = Math.min(1, this.tagT / 10);
    const label = this.tagS + (this.tagK === 'danger' ? '  [회피]' : '  [패링]');
    Txt.draw(u, label, x, y, { size: 10, color: col, align: 'center', outline: '#0a0406', alpha: a });
    if (this.tagK === 'danger') Txt.draw(u, '!', x, y - 14, { size: 15, color: col, align: 'center', outline: '#0a0406', alpha: a });
  }
}
