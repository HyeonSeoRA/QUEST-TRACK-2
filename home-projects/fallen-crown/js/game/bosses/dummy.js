'use strict';
// 수련용 허수아비 — 공격하지 않아요. 체력이 다 닳으면 다시 채워져요.
class Dummy extends Boss {
  constructor(W, def) {
    super(W, def, { x: 520 });
    this.prefer = 0; this.walk = 0; this.wob = 0; this.wobV = 0; this.bleeds = false; this.critRange = 50;
    this.armorMul = 1;
  }
  patterns() { return [{ n: 'stand', w: 1, rest: 0 }]; }
  *stand() { yield* this.wait(30); }
  *idle(n) { yield* this.wait(n); }
  takeDamage(dmg, poiseDmg, src, o) {
    this.wobV += (src && src.x < this.x ? 1 : -1) * Math.min(0.4, 0.06 + dmg / 300);
    this.W.dps.push({ t: this.W.t, d: dmg });
    const r = super.takeDamage(dmg, poiseDmg, src, o);
    if (this.hp <= 0 || this.dead) { this.dead = false; this.hp = this.maxHp; }
    return r;
  }
  die() { this.dead = false; this.hp = this.maxHp; }
  tick() { this.wobV += -this.wob * 0.08; this.wobV *= 0.9; this.wob += this.wobV; this.face = -1; }
  hurtboxes() { return [{ x: this.x - 12, y: this.y - 51, w: 24, h: 51 }]; }
  get cy() { return this.y - 27; }
  draw(c, g) {
    this.shadow(c, 14);
    const s = Spr.begin();
    const a = this.wob + (this.stunT > 0 ? Math.sin(this.t * 0.5) * 0.08 : 0);
    const top = { x: Math.sin(a) * 30, y: -Math.cos(a) * 30 };
    PX.line(s, 0, 0, top.x, top.y, '#5a4028', 2);
    PX.limb(s, top.x * 0.5, top.y * 0.5 - 4, top.x * 0.85, top.y * 0.85, 6, 5, '#b89a50');
    for (let i = -3; i <= 3; i += 2) PX.line(s, top.x * 0.5 + i, top.y * 0.5 - 2, top.x * 0.5 + i * 1.3, top.y * 0.5 + 3, '#8a7038');
    PX.line(s, top.x * 0.75 - 12, top.y * 0.75, top.x * 0.75 + 12, top.y * 0.75, '#5a4028', 2);
    PX.circle(s, top.x * 0.75 - 13, top.y * 0.75, 2, '#c8a860'); PX.circle(s, top.x * 0.75 + 13, top.y * 0.75, 2, '#c8a860');
    PX.circle(s, top.x, top.y - 2, 5, '#d8c890');
    PX.rect(s, top.x - 3, top.y - 3, 2, 1, '#3a2a1a'); PX.rect(s, top.x + 1, top.y - 3, 2, 1, '#3a2a1a');
    PX.line(s, top.x - 2, top.y, top.x + 2, top.y + 1, '#3a2a1a');
    PX.poly(s, [top.x - 7, top.y - 5, top.x + 7, top.y - 5, top.x, top.y - 13], '#6a4a2a');
    // 과녁
    PX.circle(s, top.x * 0.62, top.y * 0.62 - 2, 3, '#a02020'); PX.circle(s, top.x * 0.62, top.y * 0.62 - 2, 1.5, '#e0d0b0');
    c.save(); c.translate(this.x, this.y); c.scale(1.5, 1.5);
    Spr.end(c, 0, 0, false, { flash: this.flash });
    c.restore();
  }
}
BOSS_CLASS.dummy = Dummy;
