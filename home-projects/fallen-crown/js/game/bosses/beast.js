'use strict';
// 사슬 벌레 그롬 — 얼어붙은 협곡에 사슬로 묶인 거대한 서리 벌레.
// 땅속을 파고 다니며 얼음 덩어리를 뱉어요. 사슬이 끊어지면 서리 숨을 토해요. (패링 안 통함)
// 그림: attack = 0~9 몸을 일으켜 숨 모으기, 10~15 뱉기 (11번 프레임에서 나가요)
class Beast extends Boss {
  constructor(W, def) {
    super(W, def, { x: 760 });
    def.w = 110; def.h = 90;
    this.setSprite('worm', 2.6, 'frost');
    this.walk = 1.0; this.prefer = 120; this.turnDelay = 12; this.noParry = true; this.autoFx = true;
    this.critDist = 70; this.critRange = 100; this.bs = 1.5;
    this.chains = true; this.sink = 0; this.stunAnim = 'hit';
    this.posts = [W.arena.w * 0.2, W.arena.w * 0.8];
  }
  patterns() {
    return [
      { n: 'bite', max: 150, w: 3.5 },
      { n: 'spit', min: 80, w: 3, cd: 90 },
      { n: 'slam', max: 120, w: 2.5 },
      { n: 'tail', max: 140, w: 5, cd: 100, behind: true },
      { n: 'burrow', min: 60, w: 2.2, cd: 260 },
      { n: 'chainLash', only: 1, max: 140, w: 1.5, cd: 260 },
      { n: 'breath', ph: 2, max: 220, w: 2.2, cd: 320 },
      { n: 'icicles', ph: 2, w: 1.5, cd: 400 },
      { n: 'burrow', ph: 2, w: 1.5, cd: 200 },
    ];
  }
  hurtboxes() {
    if (this.sink > 0.85) return [{ x: this.x - 4, y: this.y - 2, w: 8, h: 2 }];
    const cut = this.sink * 90;
    return [
      { x: this.x - 62, y: this.y - 56 + cut, w: 96, h: Math.max(4, 56 - cut) },
      { x: this.lx(this.face > 0 ? 14 : 66), y: this.y - 104 + cut, w: 52, h: Math.max(4, 56 - cut * 0.6) },
    ];
  }
  get cy() { return this.y - 50; }
  headPos() { return { x: this.lx(50), y: this.y - 80 + this.sink * 90 }; }
  get spd() { return this.phase >= 2 ? 1.3 : 1; }
  onIdle() { if (Math.abs(this.vx) > 0.3 && this.t % 20 === 0) FX.dust(this.x - this.face * 40, CFG.GROUND, 2, '#c8d8f0', 1); }
  tick() {
    // 사슬이 묶여 있으면 기둥에서 너무 멀리 못 가요
    if (this.chains && !this.dead) {
      const post = Math.abs(this.x - this.posts[0]) < Math.abs(this.x - this.posts[1]) ? this.posts[0] : this.posts[1];
      const max = 340;
      if (Math.abs(this.x - post) > max) this.x = post + Math.sign(this.x - post) * max;
    }
    if (this.phase >= 2 && Math.random() < 0.3 && this.sink < 0.5) { const h = this.headPos(); FX.add({ x: h.x + U.rand(-8, 8), y: h.y + U.rand(-6, 6), vy: 0.3, vx: this.face * 0.3, life: 22, col: '#c8f0ff', glow: true, ground: false }); }
  }

  // ───── 공격들 ─────
  *bite() {
    const n = this.phase >= 2 ? U.randi(2, 4) : U.randi(1, 3);
    for (let k = 0; k < n; k++) {
      this.faceP();
      this.act('attack', 0, 4, Math.round((k === 0 ? 18 : 10) / this.spd), 999);
      if (k === 0) this.tag('물어뜯기', 'danger');
      const wn = Math.round((k === 0 ? 18 : 10) / this.spd) + (k === n - 1 && n > 1 ? U.randi(0, 12) : 0);
      this.warn({ x: 18, y: -66, w: 96, h: 50 }, wn, 'danger');
      yield* this.wait(wn);
      this.act('walk', 0, 8, 12, 6);
      this.vx = this.face * 6 * this.spd;
      Snd.swing(0.6);
      this.strike({ x: 18, y: -66, w: 46, h: 50 }, 7, { dmg: 85, kb: 4, type: 'ice', fx: 'thrust' });
      yield* this.wait(10);
      Snd.hit(0);
    }
    yield* this.wait(26);
  }
  *spit() {
    const n = this.phase >= 2 ? 3 : U.chance(0.5) ? 2 : 1;
    this.faceP();
    this.act('attack', 0, 9, 30, 999);
    this.tag('얼음 덩어리', 'danger');
    for (let i = 0; i < 30; i++) { this.faceP(); const h = this.headPos(); if (i % 3 === 0) FX.add({ x: h.x + U.rand(-16, 16), y: h.y - 20 + U.rand(-16, 16), life: 12, col: '#c8f0ff', glow: true, ground: false }); yield; }
    for (let k = 0; k < n; k++) {
      this.act('attack', 10, 15, 14, k === n - 1 ? 8 : 999);
      yield* this.wait(3);
      Snd.ice();
      const h = this.headPos(), p = this.p;
      const dx = p.x - h.x, flight = U.clamp(Math.abs(dx) / 5, 26, 60);
      this.spawn(new Proj({ kind: 'frostball', x: h.x + this.face * 10, y: h.y, vx: (dx + (k - 1) * 40 * (n > 1 ? 1 : 0)) / flight, vy: -4.5, grav: 0.3, r: 9, dmg: 80, life: 160, explode: { r: 30, dmg: 40 } }));
      yield* this.wait(12);
    }
    yield* this.wait(28);
  }
  *slam() {
    this.faceP();
    this.act('attack', 0, 6, Math.round(24 / this.spd), 999);
    const dl = U.randi(4, 12);
    this.warn({ x: 0, y: -76, w: 70, h: 76 }, Math.round(22 / this.spd) + dl + 3, 'danger');
    yield* this.track(Math.round(22 / this.spd));
    this.tag('몸통 내려치기', 'danger');
    yield* this.wait(dl);
    this.act('hit', 0, 2, 10, 14);
    Snd.swing(1); this.vx = this.face * 3;
    yield* this.wait(3);
    this.strike({ x: 0, y: -76, w: 70, h: 76 }, 6, { dmg: 105, kb: 6, type: 'ice', fx: 'none' });
    R.shake(6); Snd.boom(1);
    FX.dust(this.lxs(50), CFG.GROUND, 10, '#c8d8f0', 2.5); FX.debris(this.lxs(50), CFG.GROUND, 10, '#a8c8f0', 3);
    if (this.phase >= 2) for (let i = 1; i <= 3; i++) this.spawn(new Pillar({ kind: 'ice', x: this.lxs(40 + i * 26), w: 24, h: 50, delay: 6 + i * 6, dur: 26, dmg: 70 }));
    yield* this.wait(36);
  }
  *tail() {
    this.tag('꼬리 휘두르기', 'danger');
    this.warn({ x: -110, y: -40, w: 86, h: 40 }, Math.round(14 / this.spd), 'danger');
    this.act('hit', 0, 1, 14, 999);
    yield* this.wait(Math.round(14 / this.spd));
    this.act('walk', 0, 8, 10, 6);
    Snd.swing(1);
    this.strike({ x: -110, y: -40, w: 86, h: 40 }, 6, { dmg: 90, kb: 6, type: 'ice' });
    FX.slash(this.x, this.y - 20, 100, -this.face, 'slash', '#c8f0ff', 20);
    yield* this.wait(14);
    this.faceP();
    yield* this.wait(18);
  }
  // 땅속으로 들어갔다가 플레이어 밑에서 솟아올라요
  *burrow() {
    this.tag('땅 파기', 'danger');
    this.act('hit', 0, 2, 24, 999);
    Snd.boom(0.6);
    for (let i = 0; i < 26; i++) {
      this.sink = i / 26;
      if (i % 3 === 0) { FX.dust(this.x + U.rand(-50, 50), CFG.GROUND, 2, '#c8d8f0', 1.5); FX.debris(this.x + U.rand(-30, 30), CFG.GROUND, 1, '#a8c8f0', 2); }
      yield;
    }
    this.sink = 1; this.invuln = true; this.hitboxes.length = 0;
    // 땅 밑으로 따라가요 (흙이 튀는 곳이 벌레가 있는 곳)
    const follow = this.phase >= 2 ? 70 : 54;
    for (let i = 0; i < follow; i++) {
      const tx = this.p.x;
      this.x = U.approach(this.x, tx, 3.2 * this.spd);
      if (i % 2 === 0) FX.debris(this.x + U.rand(-10, 10), CFG.GROUND, 1, '#c8e0ff', 2.5);
      if (i % 6 === 0) Snd.step();
      yield;
    }
    // 솟아오르기 전 경고
    this.spawn(new Pillar({ kind: 'ice', x: this.x, w: 70, h: 90, delay: 22, dur: 26, dmg: 110, kb: 7 }));
    for (let i = 0; i < 22; i++) { if (i % 2 === 0) FX.debris(this.x + U.rand(-30, 30), CFG.GROUND, 2, '#ffffff', 3); yield; }
    this.faceP();
    this.invuln = false;
    R.shake(8); Snd.boom(1.3); Snd.shatter();
    this.act('attack', 4, 9, 20, 10);
    for (let i = 0; i < 16; i++) { this.sink = 1 - i / 16; yield; }
    this.sink = 0;
    yield* this.wait(34);
  }
  *chainLash() {
    this.tag('사슬 채찍', 'danger');
    this.warn({ x: -80, y: -90, w: 160, h: 90 }, 26, 'danger');
    this.act('hit', 0, 2, 26, 999);
    for (let i = 0; i < 26; i++) { if (i % 6 === 0) Snd.clang(); this.lash = 6; yield; }
    Snd.swing(1); Snd.clang(); R.shake(5);
    this.strike({ x: -80, y: -90, w: 160, h: 90 }, 7, { dmg: 90, kb: 6, fx: 'none' });
    FX.ring(this.x, this.y - 40, 10, 110, '#9a9aa8', 14, 2, false);
    this.lash = 16;
    yield* this.wait(40);
  }
  *breath() {
    this.faceP();
    this.act('attack', 0, 9, 30, 999);
    this.tag('서리 숨결', 'danger');
    this.warn({ x: 36, y: -60, w: 120, h: 60 }, 30, 'danger', { hold: 64 });
    for (let i = 0; i < 30; i++) {
      const h = this.headPos();
      FX.add({ x: h.x + U.rand(-40, 40), y: h.y + U.rand(-40, 40), vx: 0, vy: 0, life: 14, col: '#c8f0ff', glow: true, ground: false });
      yield;
    }
    Snd.roar(1.4); Snd.ice();
    this.act('attack', 10, 15, 64, 4);
    for (let i = 0; i < 64; i++) {
      const h = this.headPos();
      for (let k = 0; k < 3; k++) {
        const a = (this.face > 0 ? 0 : Math.PI) + (this.face > 0 ? 1 : -1) * (0.4 + U.rand(-0.3, 0.3));
        const sp = U.rand(4, 7);
        FX.add({ x: h.x, y: h.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, drag: 0.96, life: U.randi(18, 30), col: U.pick(['#e8f8ff', '#a0d8ff', '#6aa8ff']), col2: '#3a5aa0', glow: true, s: U.randi(2, 4) });
      }
      R.addLight(this.lxs(110), this.y - 30, 120, '#80c0ff', 0.6);
      if (i % 8 === 0) this.strike({ x: 36, y: -60, w: 120, h: 60 }, 8, { dmg: 32, kb: 2, type: 'ice', fx: 'none' });
      yield;
    }
    yield* this.wait(32);
  }
  *icicles() {
    this.act('attack', 0, 9, 24, 999);
    this.tag('고드름 비', 'danger');
    yield* this.wait(18);
    Snd.howl(); R.shake(4);
    for (let i = 0; i < 12; i++) {
      const x = U.clamp(this.p.x + (i < 2 ? (i ? this.p.vx * 30 : 0) : U.rand(-190, 190)), 20, this.W.arena.w - 20);
      this.spawn(new Faller({ x, delay: 26 + i * 7, kind: 'ice', dmg: 80, size: 6 }));
    }
    yield* this.wait(56);
  }
  *transition() {
    this.invuln = true;
    this.act('attack', 0, 9, 40, 999);
    yield* this.wait(30);
    Snd.roar(1.1); Snd.shatter();
    this.chains = false;
    for (const px of this.posts) FX.debris(px, CFG.GROUND - 40, 20, '#9a9aa8', 4);
    FX.debris(this.x, this.y - 60, 20, '#9a9aa8', 4);
    this.variant = 'deep';
    this.enterPhase2('#a0d8ff');
    this.spawn(new Blast({ x: this.x, y: this.y - 40, r: 110, delay: 0, dmg: 40, kind: 'ice', kb: 7 }));
    this.act('attack', 10, 15, 30, 999);
    yield* this.wait(40);
    Snd.howl();
    yield* this.wait(30);
    this.invuln = false; this.lock = 0;
  }
  *intro() {
    this.sink = 1;
    yield* this.wait(40);
    R.shake(6); Snd.boom(1.2);
    this.act('attack', 0, 9, 50, 999);
    for (let i = 0; i < 30; i++) { this.sink = 1 - i / 30; if (i % 2 === 0) FX.debris(this.x + U.rand(-40, 40), CFG.GROUND, 2, '#c8e0ff', 3); yield; }
    this.sink = 0;
    yield* this.wait(20);
    Snd.howl(); R.shake(3);
    this.act('attack', 10, 15, 30, 20);
    yield* this.wait(50);
    this.lock = 0;
  }
  onStagger() { this.sink = 0; this.invuln = false; }
  draw(c, g) {
    const p2 = this.phase >= 2;
    // 사슬 기둥과 사슬
    for (const px of this.posts) {
      PX.rect(c, px - 7, CFG.GROUND - 46, 14, 46, '#2a3048');
      PX.rect(c, px - 7, CFG.GROUND - 46, 14, 3, '#9ab0d8');
      PX.rect(c, px - 5, CFG.GROUND - 43, 2, 43, '#4a5470');
      if (!this.chains) PX.rect(c, px - 3, CFG.GROUND - 52, 6, 6, '#5a5a66');
    }
    if (this.chains && this.sink < 0.9) {
      const post = Math.abs(this.x - this.posts[0]) < Math.abs(this.x - this.posts[1]) ? this.posts[0] : this.posts[1];
      const nx = this.x - this.face * 10, ny = this.y - 50 + this.sink * 60;
      const L = Math.abs(nx - post), n = Math.max(2, Math.ceil(L / 5)), sag = Math.max(0, 60 - L * 0.15) + (this.lash > 0 ? Math.sin(this.t) * 10 : 0);
      if (this.lash > 0) this.lash--;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = U.lerp(post, nx, t), y = U.lerp(CFG.GROUND - 40, ny, t) + Math.sin(t * Math.PI) * sag;
        PX.rect(c, x - 1, y - 1, i % 2 ? 4 : 2, i % 2 ? 2 : 4, '#1a1c28');
        PX.rect(c, x, y, i % 2 ? 2 : 1, 1, i % 2 ? '#7a7a8a' : '#b0b0c0');
      }
    }
    this.shadow(c, 56 * (1 - this.sink * 0.7));
    const clip = this.sink > 0 ? (1 - this.sink) * 100 : null;
    if (this.sink < 0.99) drawActor(this.spr, this.anim, this.x, this.y + this.sink * 100, this.scale, this.face, { variant: this.variant, flash: this.flash, alpha: this.alpha, clipY: clip == null ? null : -this.sink * 100 + 0.01 });
    const h = this.headPos();
    if (this.sink < 0.6) { R.addLight(h.x, h.y, 90, p2 ? '#6ab0ff' : '#a0d0ff', 0.45); PX.rect(g, h.x - 2, h.y + 6, 3, 2, p2 ? '#8ae8ff' : '#c8f0ff'); }
  }
}
BOSS_CLASS.beast = Beast;
