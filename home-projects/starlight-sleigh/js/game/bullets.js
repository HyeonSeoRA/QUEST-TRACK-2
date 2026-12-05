// 방해꾼이 쏘는 것들
(function () {
  const KIND = {
    snow: { spr: 'b_snow', r: 3 },
    bigsnow: { spr: 'b_bigsnow', r: 6 },
    coal: { spr: 'b_coal', r: 2.5 },
    shard: { spr: 'b_shard', r: 2.5 },
    feather: { spr: 'b_feather', r: 2.5 },
    orb: { spr: 'b_orb', r: 3 },
    spark: { spr: 'b_spark', r: 2 }
  };

  // o = { g: 중력, life: 수명, split: 땅에 닿으면 갈라짐 }
  XS.Bullet = function (kind, x, y, vx, vy, o) {
    o = o || {};
    const K = KIND[kind];
    this.kind = kind; this.spr = K.spr; this.r = K.r;
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.g = o.g || 0; this.life = o.life || 8; this.split = o.split; this.t = 0;
  };

  XS.Bullet.prototype.update = function (dt, game) {
    this.t += dt; this.life -= dt;
    this.vy += this.g * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.kind === 'orb' && Math.random() < 0.2) XS.fx.add({ x: this.x, y: this.y, life: 0.25, col: '#c4ecff' });
    if (this.y >= XS.GROUND - 2) {
      this.dead = true;
      XS.fx.snowPuff(this.x, XS.GROUND - 1, this.split ? 16 : 4);
      if (this.split) {      // 큰 눈덩이는 터져서 작은 눈덩이가 튄다
        XS.sfx('boom'); XS.fx.shake(3, 0.2);
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * (0.2 + 0.15 * i);
          game.addBullet('snow', this.x, XS.GROUND - 6, Math.cos(a) * 95, Math.sin(a) * 150, { g: 230 });
        }
      }
      return;
    }
    if (this.life <= 0 || this.x < -16 || this.x > XS.W + 30 || this.y < -40) this.dead = true;
  };

  XS.Bullet.prototype.draw = function (g) {
    const s = XS.sprites[this.spr];
    if (this.kind === 'orb' || this.kind === 'shard') XS.light(this.x, this.y, 10, 10, '#5cc8f2', 0.5);
    else if (this.kind === 'spark') XS.light(this.x, this.y, 10, 10, '#ffd44f', 0.5);
    if (this.kind !== 'snow' && this.kind !== 'bigsnow') XS.spr(g, this.spr, 0, this.x - s.w / 2 - this.vx * 0.04, this.y - s.h / 2 - this.vy * 0.04, { alpha: 0.32 });   // 잔상
    XS.spr(g, this.spr, 0, this.x - s.w / 2, this.y - s.h / 2, { flip: this.vx > 0 && (this.kind === 'shard' || this.kind === 'feather'), alpha: this.kind === 'spark' ? Math.min(1, this.life * 3) : null });
  };
})();
