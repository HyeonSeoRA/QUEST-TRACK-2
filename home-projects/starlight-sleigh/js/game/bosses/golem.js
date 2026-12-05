// 보스 2 — 눈거인 블리자: 터지는 큰 눈덩이, 얼음 고리, 썰매를 밀어내는 눈보라 숨
(function () {
  const U = XS.U;

  XS.bosses.golem = function (game) {
    const G = XS.GROUND + 2;
    const b = new XS.Boss(game, { name: '눈거인 블리자', hp: 105, x: 560, y: G, homeX: 404, homeY: G, patterns: ['lob', 'ring', 'breath'] });

    b.rects = function () {
      return [
        { x: this.x - 19, y: G - 112, w: 34, h: 30 },    // 머리
        { x: this.x - 24, y: G - 84, w: 46, h: 84 }      // 몸
      ];
    };

    b.think = function (dt) {
      const g = this.game, p = g.player, hard = this.phase2();
      this.raise = false; this.mouth = false;

      switch (this.state) {
        case 'idle':
          if (this.st > (hard ? 0.7 : 1.1)) this.next();
          break;

        case 'lob':               // 큰 눈덩이를 포물선으로
          this.raise = true;
          if (this.st > 0.5 + this.shots * 0.6) {
            this.shots++;
            const T = 1.15, grav = 260, sx = this.x - 40, sy = G - 86;
            const tx = p.x + 8 + U.rand(-24, 24), ty = XS.GROUND;
            g.addBullet('bigsnow', sx, sy, (tx - sx) / T, (ty - sy) / T - 0.5 * grav * T, { g: grav, split: true });
            XS.sfx('throwSnow');
            if (this.shots >= (hard ? 5 : 3)) this.set('idle');
          }
          break;

        case 'ring':              // 얼음 심장에서 고리 모양 얼음 조각
          if (this.st > 0.5 + this.shots * 0.65) {
            this.shots++;
            this.ring('shard', this.x - 2, G - 60, hard ? 115 : 95, hard ? 14 : 11, this.shots * 0.28);
            XS.sfx('laser');
            XS.fx.ring(this.x - 2, G - 60, 30, '#5cc8f2', 0.4);
            if (this.shots >= (hard ? 4 : 3)) this.set('idle');
          }
          break;

        case 'breath':            // 눈보라 숨: 썰매가 뒤로 밀리고 눈덩이가 날아온다
          this.mouth = true;
          if (!this.shots) { this.shots = 1; XS.sfx('wind'); this.fireT = 0.5; }
          g.windX = -105;
          g.weather.wind = 160;
          this.fireT -= dt;
          if (this.fireT <= 0) {
            this.fireT = hard ? 0.17 : 0.24;
            g.addBullet('snow', this.x - 30, U.rand(40, 176), -(hard ? 215 : 185), U.rand(-8, 8));
          }
          for (let i = 0; i < 2; i++) XS.fx.add({ x: this.x - 24, y: G - 92 + U.rand(-4, 6), vx: -U.rand(160, 300), vy: U.rand(-60, 60), life: 0.7, col: '#fff', size: U.chance(0.3) ? 2 : 1 });
          if (this.st > 3.0) { g.windX = 0; g.weather.wind = 0; this.set('idle'); }
          break;
      }
    };

    b.draw = function (g) {
      const shake = this.dying > 0 ? U.rand(-2, 2) : 0;
      XS.bossArt.golem(g, this.x + shake, G, this.t, { flash: this.flash > 0 || (this.dying > 0 && Math.floor(this.t * 20) % 2 === 0), raise: this.raise, mouth: this.mouth });
    };
    return b;
  };
})();
