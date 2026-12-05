// 떨어지는 선물과 루돌프의 빛탄
(function () {
  const U = XS.U;
  const GRAV = 500;

  XS.Present = function (game, x, y, vx, vy, variant) {
    this.game = game; this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.variant = variant; this.bounced = false; this.home = null; this.t = 0;
  };

  XS.Present.prototype.update = function (dt) {
    const g = this.game, prevY = this.y;
    this.t += dt;

    // 기적 중에는 굴뚝을 스스로 찾아간다
    if (this.home && (this.home.dead || this.home.rem <= 0)) this.home = null;
    if (this.home) {
      const tx = this.home.x + this.home.def.chimX, ty = this.home.top + this.home.def.chimTop;
      this.x += (tx - this.x) * Math.min(1, dt * 10);
      this.vy += GRAV * dt;
      this.y += this.vy * dt;
      if (Math.random() < 0.6) XS.fx.add({ x: this.x, y: this.y, life: 0.3, col: '#ffd44f', kind: 'spark' });
      if (this.y >= ty - 1) { g.deliver(this.home, this, true); this.dead = true; }
      return;
    }

    this.vy += GRAV * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.random() < 0.3) XS.fx.add({ x: this.x, y: this.y - 3, life: 0.3, col: '#fff0a0', kind: 'spark' });      // 반짝이 꼬리
    const box = { x: this.x - 4, y: this.y - 4, w: 8, h: 8 };

    // 방해꾼이나 보스에게 맞으면 큰 피해
    for (const e of g.enemies) {
      if (e.dead || e.noHit) continue;
      if (U.overlap(box, e.rect())) { e.hit(4, 'present'); this.pop(); return; }
    }
    if (g.boss && g.boss.canHit()) {
      for (const r of g.boss.rects()) if (U.overlap(box, r)) { g.boss.hit(4); this.pop(); return; }
    }

    // 굴뚝에 쏙 / 지붕에 튕김
    if (!this.bounced && this.vy > 0) {
      const tol = 2.5 + (g.perks.wide ? 4.5 : 0);
      for (const h of g.houses) {
        const xr = this.x - h.x;
        if (xr < -3 - tol || xr > h.w + 3 + tol) continue;
        const cx = h.x + h.def.chimX, top = h.top + h.def.chimTop;
        const dx = Math.abs(this.x - cx);
        if (prevY <= top + 2 && this.y >= top && dx <= h.def.chimW / 2 + tol) {
          if (h.kind === 'coal' && !h.fooled) { g.coalHit(h); this.dead = true; return; }
          if (h.rem > 0) { g.deliver(h, this, dx <= 2.2); this.dead = true; return; }
          this.bounce(xr < h.w / 2 ? -1 : 1); return;
        }
        if (xr >= 0 && xr <= h.w && this.y >= h.top + h.def.roofY(xr)) { this.bounce(xr < h.w / 2 ? -1 : 1); return; }
      }
    }

    if (this.y >= XS.GROUND - 2) {
      XS.fx.snowPuff(this.x, XS.GROUND - 1, 7);
      XS.sfx('poof');
      g.stats.wasted++;
      this.dead = true;
    }
  };

  XS.Present.prototype.bounce = function (dir) {
    this.bounced = true;
    this.vy = -Math.abs(this.vy) * 0.35 - 40;
    this.vx = dir * 45 - this.game.speed * 0.4;
    XS.fx.snowPuff(this.x, this.y, 5);
    XS.sfx('poof');
  };

  XS.Present.prototype.pop = function () {
    this.dead = true;
    XS.fx.burst(this.x, this.y, 8, { cols: ['#d83a48', '#ffd44f', '#35a862'], min: 30, max: 90, life: 0.5 });
  };

  XS.Present.prototype.draw = function (g) {
    const wob = this.bounced ? Math.round(Math.sin(this.t * 30)) : 0;
    XS.spr(g, 'present', this.variant, this.x - 4 + wob, this.y - 4);
    if (this.home) XS.light(this.x, this.y, 12, 12, '#ffd44f', 0.5);
  };

  // ── 빛탄 ── vy: 위아래 속도, pierce: 뚫고 지나감, soft: 동료가 쏜 약한 탄
  XS.Shot = function (game, x, y, dmg, vy, pierce, soft) {
    this.game = game; this.x = x; this.y = y; this.dmg = dmg; this.t = 0;
    this.vy = vy || 0; this.pierce = !!pierce; this.soft = !!soft;
    this.seen = pierce ? new Set() : null; this.bossHit = false;
  };
  XS.Shot.prototype.update = function (dt) {
    const g = this.game;
    this.t += dt;
    this.x += 340 * dt; this.y += this.vy * dt;
    if (this.x > XS.W + 12 || this.y < -10 || this.y > XS.GROUND) { this.dead = true; return; }
    const box = { x: this.x - 5, y: this.y - 2, w: 10, h: 4 };
    for (const e of g.enemies) {
      if (e.dead || e.noHit) continue;
      if (this.seen && this.seen.has(e)) continue;
      if (U.overlap(box, e.rect())) {
        e.hit(this.dmg, 'shot');
        if (this.seen) { this.seen.add(e); this.spark(true); } else { this.spark(); return; }
      }
    }
    if (g.boss && g.boss.canHit() && !this.bossHit) {
      for (const r of g.boss.rects()) if (U.overlap(box, r)) { g.boss.hit(this.dmg); this.bossHit = true; this.spark(); return; }
    }
  };
  XS.Shot.prototype.spark = function (keep) {
    if (!keep) this.dead = true;
    XS.fx.burst(this.x, this.y, 4, { cols: ['#fff', '#ff7c8a', '#ffd44f'], min: 20, max: 60, g: 0, life: 0.25 });
  };
  XS.Shot.prototype.draw = function (g) {
    XS.spr(g, 'shot', Math.floor(this.t * 20), this.x - 5, this.y - 1);
    XS.light(this.x, this.y, this.pierce ? 12 : 8, this.pierce ? 12 : 8, this.soft ? '#c4ecff' : '#ff6a5a', 0.5);
  };
})();
