// 줍는 것 — 별, 쿠키, 도움 상자
(function () {
  const U = XS.U;

  XS.Pickup = function (game, kind, x, y, o) {
    o = o || {};
    this.game = game; this.kind = kind; this.x = x; this.y = y; this.baseY = y;
    this.vx = o.vx || 0; this.vy = o.vy || 0; this.pop = !!o.pop;
    this.t = Math.random() * 3; this.pull = false;
  };

  XS.Pickup.prototype.update = function (dt) {
    const g = this.game, p = g.player;
    this.t += dt;
    if (this.pop) {                 // 방해꾼이 떨어뜨린 별은 톡 튀었다가 흐른다
      this.vy += 200 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      this.vx *= 1 - 2 * dt;
      if (this.vy > 30) { this.pop = false; this.baseY = this.y; }
    } else if (!this.pull) {
      this.x -= g.speed * 0.9 * dt;
      this.y = this.baseY + Math.sin(this.t * 3) * 2;
    }
    if (this.y > XS.GROUND - 8) this.y = XS.GROUND - 8;

    const dx = p.x + 8 - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
    const reach = this.kind === 'star' ? (p.magnetT > 0 || g.miracleT > 0 ? 260 : p.magnetR * (g.perks.magnet ? 2 : 1)) : 22;
    if (!p.dead && d < reach) this.pull = true;
    if (this.pull && !p.dead) {
      const sp = 260 + (reach > 100 ? 160 : 0);
      this.x += (dx / (d || 1)) * sp * dt; this.y += (dy / (d || 1)) * sp * dt;
      this.baseY = this.y;
    }
    if (!p.dead && d < 13) { this.collect(); return; }
    if (this.x < -14) this.dead = true;
  };

  XS.Pickup.prototype.collect = function () {
    const g = this.game, p = g.player;
    this.dead = true;
    if (this.kind === 'star') {
      g.addStars(1); g.addScore(10); g.addGauge(1.2);
      XS.sfx('star');
      XS.fx.add({ x: this.x, y: this.y, kind: 'ring', r0: 2, r1: 8, col: '#ffd44f', life: 0.2 });
    } else if (this.kind === 'cookie') {
      p.heal(1); XS.sfx('heal');
      XS.fx.text(this.x, this.y - 10, '체력 +1', '#ff7c8a');
      XS.fx.burst(this.x, this.y, 8, { cols: ['#ff7c8a', '#fff'], kind: 'heart', min: 15, max: 45, g: -20, life: 0.8 });
    } else {
      XS.sfx('power');
      XS.fx.ring(this.x, this.y, 24, '#fff', 0.35);
      if (this.kind === 'pw_magnet') { p.magnetT = 12; XS.fx.text(this.x, this.y - 10, '별 자석!', '#5cc8f2'); }
      if (this.kind === 'pw_shield') { p.shield = true; XS.fx.text(this.x, this.y - 10, '얼음 방패!', '#c4ecff'); }
      if (this.kind === 'pw_triple') { p.tripleT = 12; XS.fx.text(this.x, this.y - 10, '세 갈래 선물!', '#7ade84'); }
      if (this.kind === 'pw_bomb') { g.bombs = Math.min(5, g.bombs + 1); XS.fx.text(this.x, this.y - 10, '폭죽 폭탄 +1 (Q)', '#ff7c8a'); }
    }
  };

  XS.Pickup.prototype.draw = function (g) {
    const s = XS.sprites[this.kind];
    if (this.kind === 'star') {
      XS.spr(g, 'star', Math.floor(this.t * 6), this.x - 4, this.y - 4);
      XS.light(this.x, this.y, 9, 9, '#ffd44f', 0.35);
      if (Math.sin(this.t * 5) > 0.86) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(this.x) - 4, Math.round(this.y), 9, 1); g.fillRect(Math.round(this.x), Math.round(this.y) - 4, 1, 9); }   // 가끔 십자로 번쩍
    } else {
      XS.px.glow(g, this.x, this.y, 10, this.kind === 'cookie' ? '#ff7c8a' : '#ffffff', 0.12);
      XS.spr(g, this.kind, 0, this.x - s.w / 2, this.y - s.h / 2);
    }
  };
})();
