'use strict';
// 녹슨 파수꾼 — 거대한 녹슨 검의 기사. 2페이즈에는 검과 갑옷에 불이 붙어요.
// 그림: attack1 = 위에서 내려베기, attack2 = 옆으로 휩쓸기, attack3 = 올려베기 (모두 2번 프레임이 맞는 순간)
class Warden extends Boss {
  constructor(W, def) {
    super(W, def, { x: 760 });
    def.w = 52; def.h = 160;
    this.setSprite('warden', 2, 'rust');
    this.bs = 2.1; this.autoFx = false;
    this.walk = 0.7; this.prefer = 110; this.turnDelay = 18; this.critDist = 62; this.critRange = 95;
    this.stunAnim = 'crouch';
  }
  patterns() {
    return [
      { n: 'sweep', max: 100, w: 3 },
      { n: 'overhead', max: 95, w: 3 },
      { n: 'thrust', min: 50, max: 190, w: 2 },
      { n: 'combo', max: 90, w: 2.2, cd: 160 },
      { n: 'stomp', max: 60, w: 4, cd: 140, behind: true },
      { n: 'stomp', max: 26, w: 1, cd: 200 },
      { n: 'leap', min: 120, w: 3, cd: 200 },
      { n: 'flameSpin', ph: 2, max: 110, w: 2.4, cd: 240 },
      { n: 'emberRain', ph: 2, w: 1.6, cd: 420 },
      { n: 'fireWave', ph: 2, min: 70, w: 2, cd: 220 },
    ];
  }
  hurtboxes() {
    const cr = this.stunT > 0 ? 42 : 0;
    return [{ x: this.x - 26, y: this.y - 160 + cr, w: 52, h: 160 - cr }];
  }
  get cy() { return this.y - 90; }
  onIdle() { if (Math.abs(this.vx) > 0.2 && this.anim.name === 'run' && this.t % 24 === 0) { Snd.heavyStep(); FX.dust(this.x, CFG.GROUND, 2); } }
  fire() { return this.phase >= 2 ? 'fire' : null; }

  // ───── 공격들 ─────
  *wind(sheet, n, name, red, box, extra = 0) {
    this.faceP();
    this.act(sheet, 0, 1, n, 999);
    if (box) this.warn(box, n + extra, red ? 'danger' : 'parry');
    yield* this.track(Math.max(4, n - 8));
    this.glint(-10, -66, red, name);
    yield* this.wait(8);
  }
  *swing(sheet, box, info, lunge = 3) {
    this.act(sheet, 2, 3, 12, 14);
    this.vx = this.face * lunge; Snd.swing(1);
    this.strike(box, 6, Object.assign({ type: this.fire() }, info));
    yield* this.wait(10);
  }
  *sweep() {
    const dl = U.randi(0, 12);
    yield* this.wind('attack2', 28, '휩쓸기', false, { x: -6, y: -66, w: 98, h: 66 }, dl);
    yield* this.wait(dl);
    yield* this.swing('attack2', { x: -6, y: -66, w: 98, h: 66 }, { dmg: 115, kb: 5, parry: true });
    if (this.phase >= 2) { Snd.fire(); this.spawn(new Wave({ x: this.lxs(50), dir: this.face, kind: 'fire', spd: 4.2, h: 16, life: 46, dmg: 60 })); }
    yield* this.wait(28);
  }
  *slam(delayMax) {
    this.faceP();
    this.act('attack1', 0, 1, 26, 999);
    const dl = Math.random() < 0.5 ? U.randi(12, delayMax) : 0;
    this.warn({ x: 4, y: -84, w: 74, h: 84 }, 24 + dl + 4, 'danger');
    yield* this.track(24, 0.3);
    for (let i = 0; i < dl; i++) { this.faceP(); yield; }
    this.glint(-8, -70, true, '내려찍기');
    yield* this.wait(4);
    yield* this.swing('attack1', { x: 4, y: -84, w: 74, h: 84 }, { dmg: 150, kb: 6 }, 2);
    const ix = this.lxs(62);
    R.shake(7); Snd.boom(1.1);
    FX.debris(ix, CFG.GROUND, 12, '#4a3a36', 4); FX.dust(ix, CFG.GROUND, 10);
    if (this.phase >= 2) { Snd.fire(); this.spawn(new Wave({ x: ix, dir: this.face, kind: 'fire', spd: 5.5, h: 26, life: 70, dmg: 90 })); }
    else this.spawn(new Wave({ x: ix, dir: this.face, kind: 'shock', spd: 4.5, h: 10, life: 28, dmg: 50 }));
  }
  *overhead() {
    yield* this.slam(30);
    this.act('crouch', 0, 3, 30, 10);
    yield* this.wait(40);
  }
  *thrust() {
    this.faceP();
    this.act('attack2', 0, 0, 24, 999);
    const dl = U.randi(6, 16);
    this.warn({ x: 8, y: -58, w: 160, h: 40 }, 20 + dl, 'parry');
    yield* this.track(20);
    this.glint(30, -42, false, '돌진 찌르기');
    yield* this.wait(dl);
    this.act('attack2', 1, 3, 16, 10);
    Snd.swing(1);
    this.strike({ x: 8, y: -58, w: 84, h: 40 }, 10, { dmg: 120, kb: 5, parry: true, fx: 'thrust', fxCol: '#ffe0c0' });
    for (let i = 0; i < 11; i++) { this.vx = this.face * 7.5; if (i % 2 === 0) FX.dust(this.x, CFG.GROUND, 1); yield; }
    yield* this.wait(36);
  }
  *combo() {
    yield* this.wind('attack2', 18, '3연격', false, { x: -6, y: -66, w: 98, h: 66 });
    yield* this.swing('attack2', { x: -6, y: -66, w: 98, h: 66 }, { dmg: 115, kb: 5, parry: true });
    this.faceP();
    this.act('attack3', 0, 1, 8, 999);
    this.warn({ x: 0, y: -92, w: 82, h: 92 }, 8, 'parry');
    yield* this.wait(8);
    yield* this.swing('attack3', { x: 0, y: -92, w: 82, h: 92 }, { dmg: 100, kb: 4, parry: true }, 2);
    yield* this.slam(24);
    this.act('crouch', 0, 3, 30, 10);
    yield* this.wait(42);
  }
  *stomp() {
    this.act('jump', 0, 1, 18, 999);
    this.tag('발 구르기', 'danger');
    this.warn({ x: -64, y: -24, w: 128, h: 24 }, 18, 'danger');
    yield* this.wait(18);
    this.act('crouch', 0, 1, 6, 20);
    this.strike({ x: -64, y: -24, w: 128, h: 24 }, 5, { dmg: 85, kb: 7, down: true, fx: 'none' });
    R.shake(6); Snd.boom(0.9);
    FX.dust(this.x - 30, CFG.GROUND, 8); FX.dust(this.x + 30, CFG.GROUND, 8);
    FX.ring(this.x, CFG.GROUND, 4, 90, '#c8b090', 16, 1, false);
    yield* this.wait(26);
    this.faceP();
    yield* this.wait(14);
  }
  *leap() {
    this.faceP();
    this.act('crouch', 0, 2, 22, 999);
    this.tag('도약 내려찍기', 'danger');
    yield* this.wait(24);
    this.vy = -9; this.onGround = false;
    const air = 2 * 9 / CFG.GRAV;
    this.vx = U.clamp((this.p.x - this.x) / air, -8, 8);
    { const lx = this.x + this.vx * air; this.warnAt({ x: lx - 110, y: CFG.GROUND - 140, w: 220, h: 140 }, Math.round(air), 'danger'); }
    Snd.whoosh();
    this.act('jump', 0, 1, 10, 999);
    let i = 0;
    yield;
    while (!this.onGround && i++ < 120) { if (this.vy > 0 && this.anim.name !== 'attack1') this.act('attack1', 1, 2, 12, 999); yield; }
    this.vx = 0;
    this.act('attack1', 2, 3, 8, 30);
    this.strike({ x: -24, y: -64, w: 96, h: 64 }, 5, { dmg: 140, kb: 7, down: true });
    R.shake(9); Snd.boom(1.4);
    FX.dust(this.x, CFG.GROUND, 14, '#6a5a52', 3); FX.debris(this.x, CFG.GROUND, 14, '#4a3a36', 4);
    const k = this.phase >= 2 ? 'fire' : 'shock';
    for (const d of [-1, 1]) this.spawn(new Wave({ x: this.x + d * 30, dir: d, kind: k, spd: 4.6, h: k === 'fire' ? 22 : 13, life: 64, dmg: 75 }));
    yield* this.wait(48);
  }
  *flameSpin() {
    this.faceP();
    this.act('attack3', 0, 1, 26, 999);
    this.warn({ x: -84, y: -68, w: 168, h: 68 }, 30, 'danger', { hold: 30 });
    yield* this.track(22);
    this.glint(-20, -60, true, '불꽃 회전');
    yield* this.wait(8);
    for (let k = 0; k < 2; k++) {
      Snd.swing(1); Snd.fire();
      this.act(k ? 'attack3' : 'attack2', 1, 3, 14, 999);
      this.strike({ x: -84, y: -68, w: 168, h: 68 }, 9, { dmg: 100, kb: 5, type: 'fire', fx: 'slash' });
      FX.slash(this.x, this.y - 50, 110, -this.face, 'slash', '#ff9a40', 40);
      for (let i = 0; i < 15; i++) { this.vx = this.face * 2.2; FX.embers(this.x + U.rand(-80, 80), this.y - U.rand(10, 90), 2, '#ffc060', '#ff3010', 4); yield; }
    }
    this.act('crouch', 0, 3, 30, 10);
    yield* this.wait(40);
  }
  *emberRain() {
    this.act('attack3', 0, 0, 30, 999);
    this.tag('불똥 비', 'danger');
    yield* this.wait(24);
    Snd.roar(1.2); R.shake(5);
    for (let i = 0; i < 10; i++) {
      const x = U.clamp(this.p.x + (i === 0 ? 0 : U.rand(-150, 150)), 20, this.W.arena.w - 20);
      this.spawn(new Faller({ x, delay: 26 + i * 9, kind: 'fire', dmg: 75, size: 7 }));
    }
    for (let i = 0; i < 30; i++) { FX.embers(this.lxs(4), this.y - 240, 2, '#ffd070', '#ff3010', 10); yield; }
    yield* this.wait(40);
  }
  *fireWave() {
    this.faceP();
    this.act('crouch', 0, 2, 22, 999);
    this.warn({ x: 0, y: -26, w: 360, h: 26 }, 30, 'danger');
    yield* this.track(20);
    this.glint(40, -6, true, '불길 긋기');
    yield* this.wait(10);
    Snd.fire(); R.shake(5);
    this.act('attack3', 1, 3, 12, 10);
    for (const sp of [4.2, 6]) this.spawn(new Wave({ x: this.lxs(40), dir: this.face, kind: 'fire', spd: sp, h: 28, life: 80, dmg: 90 }));
    this.strike({ x: 0, y: -80, w: 70, h: 80 }, 6, { dmg: 100, kb: 5, type: 'fire' });
    yield* this.wait(14);
    if (Math.random() < 0.55 && this.dist() < 200) { yield* this.wait(8); yield* this.thrust(); return; }
    yield* this.wait(30);
  }
  *transition() {
    this.invuln = true; this.hitboxes.length = 0;
    this.act('crouch', 0, 3, 30, 999);
    yield* this.wait(36);
    Snd.roar(0.9);
    this.act('attack3', 0, 0, 10, 999);
    yield* this.wait(24);
    this.enterPhase2('#ff9040');
    this.variant = 'fire';
    this.spawn(new Blast({ x: this.x, y: this.y - 40, r: 100, delay: 0, dmg: 40, kind: 'fire', kb: 7 }));
    FX.embers(this.x, this.y - 50, 50, '#ffd070', '#ff3010', 40);
    yield* this.wait(50);
    this.invuln = false; this.lock = 0;
  }
  *intro() {
    this.act('crouch', 3, 3, 60, 999);
    yield* this.wait(60);
    this.act('idle', 0, 5, 40, 999);
    yield* this.wait(40);
    Snd.heavyStep();
    this.act('attack1', 0, 1, 24, 999);
    yield* this.wait(26);
    this.act('attack1', 2, 3, 10, 20);
    yield* this.wait(4);
    R.shake(6); Snd.boom(1.1); FX.dust(this.lxs(60), CFG.GROUND, 10);
    yield* this.wait(30);
    this.lock = 0;
  }
  tick() { if (this.phase >= 2 && !this.dead && Math.random() < 0.5) FX.embers(this.x + U.rand(-24, 24), this.y - U.rand(30, 160), 1, '#ffc060', '#ff3010', 3); }
  draw(c, g) {
    this.shadow(c, 44);
    this.drawBody();
    // 투구 틈의 눈빛
    if (!this.dead || this.deadT < 60) {
      const ex = this.lx(this.stunT > 0 ? 13 : 10), ey = this.y - (this.stunT > 0 ? 110 : 154);
      PX.rect(g, ex - 1, ey, 2, 1, this.phase >= 2 ? '#ffd060' : '#ff8a30');
      R.addLight(this.x, this.y - 95, 150, this.phase >= 2 ? '#ff8a40' : '#ffb070', this.phase >= 2 ? 0.55 : 0.25);
    }
  }
}
BOSS_CLASS.warden = Warden;
