// 보스 공통 뼈대 — 등장, 체력, 맞음, 쓰러짐, 탄환 쏘는 도우미
(function () {
  const U = XS.U;

  XS.Boss = function (game, cfg) {
    this.game = game;
    this.name = cfg.name; this.maxHp = Math.round(cfg.hp * XS.dif().boss); this.hp = this.maxHp;
    this.x = cfg.x; this.y = cfg.y; this.homeX = cfg.homeX; this.homeY = cfg.homeY;
    this.t = 0; this.flash = 0;
    this.state = 'enter'; this.st = 0;      // st: 지금 상태에 들어온 뒤 흐른 시간
    this.pattern = -1; this.patterns = cfg.patterns;
    this.dying = 0; this.dead = false;
    this.enraged = false;
  };
  const B = XS.Boss.prototype;

  B.canHit = function () { return this.state !== 'enter' && this.dying <= 0 && !this.dead && !this.hidden; };
  B.phase2 = function () { return this.hp <= this.maxHp * 0.5; };

  B.hit = function (dmg) {
    if (!this.canHit()) return;
    this.hp -= dmg; this.flash = 0.08;
    this.game.addScore(5 * dmg);
    XS.sfx('hit');
    if (!this.enraged && this.phase2()) {
      this.enraged = true;
      XS.fx.flash('#fff', 0.2); XS.fx.shake(5, 0.4); XS.sfx('warn');
      XS.fx.text(this.x, this.y - 40, '화났다!', '#ff5a4a', 14);
    }
    if (this.hp <= 0) { this.hp = 0; this.die(); }
  };

  B.die = function () {
    this.dying = 2.4;
    const seen = XS.save.data.seen;
    seen[this.name] = (seen[this.name] || 0) + 1;        // 도감에 기록
    this.game.bullets.length = 0;
    this.game.windX = 0;
    this.game.weather.wind = 0;
    if (this.beams) this.beams.length = 0;
    XS.sfx('bossDie');
    XS.fx.shake(6, 1.2);
    this.game.hitstop = 0.15;
  };

  B.set = function (state) { this.state = state; this.st = 0; this.shots = 0; };

  B.next = function () {
    this.pattern = (this.pattern + 1) % this.patterns.length;
    this.set(this.patterns[this.pattern]);
  };

  B.update = function (dt) {
    const g = this.game;
    this.t += dt; this.st += dt;
    if (this.flash > 0) this.flash -= dt;

    if (this.dying > 0) {
      this.dying -= dt;
      if (Math.random() < 0.35) {
        const r = U.pick(this.rects());
        const ex = r.x + U.rand(0, r.w), ey = r.y + U.rand(0, r.h);
        XS.fx.burst(ex, ey, 12, { cols: ['#fff', '#ffd44f', '#c4ecff'], min: 40, max: 130, life: 0.7 });
        XS.fx.ring(ex, ey, 20, '#fff', 0.3);
        XS.fx.glow(ex, ey, 54, '#ffd44f', 0.35); XS.fx.shock(ex, ey, 40, '#ffffff', 0.4);
        g.spawnStars(ex, ey, 1);
      }
      if (this.dying <= 0) {
        this.dead = true;
        XS.fx.flash('#fff', 0.5);
        const bx = this.x, by = Math.min(this.y, 150);
        XS.fx.shock(bx, by, 260, '#ffffff', 0.9); XS.fx.shock(bx, by, 160, '#ffd44f', 0.7); XS.fx.glow(bx, by, 200, '#ffd44f', 0.8);
        XS.fx.confetti(bx, by, 50);
        for (let i = 0; i < 5; i++) XS.fx.beam(bx - 60 + i * 30, by + 40, 180, i % 2 ? '#ffd44f' : '#ffffff', 0.7 + i * 0.08);
        g.spawnStars(this.x, Math.min(this.y, 150), 14);
        g.onBossDead();
      }
      return;
    }

    if (this.state === 'enter') {
      this.x += (this.homeX - this.x) * Math.min(1, dt * 1.8);
      this.y += (this.homeY - this.y) * Math.min(1, dt * 1.8);
      if (this.st > 1.8) this.set('idle');
      return;
    }

    this.think(dt);

    // 몸에 닿아도 다친다
    if (!this.hidden) {
      for (const br of this.rects()) for (const pr of g.player.rects()) if (U.overlap(br, pr)) { g.player.hit(); return; }
    }
  };

  // 썰매를 겨눠 부채꼴로 쏘기
  B.aimed = function (kind, x, y, speed, n, spread) {
    const p = this.game.player;
    const a = Math.atan2(p.y - y, p.x + 8 - x);
    for (let i = 0; i < n; i++) {
      const d = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread;
      this.game.addBullet(kind, x, y, Math.cos(a + d) * speed, Math.sin(a + d) * speed);
    }
  };
  // 사방으로 둥글게 쏘기
  B.ring = function (kind, x, y, speed, n, off) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + (off || 0);
      this.game.addBullet(kind, x, y, Math.cos(a) * speed, Math.sin(a) * speed);
    }
  };
})();
