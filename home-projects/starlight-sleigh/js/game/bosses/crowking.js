// 보스 1 — 까악 대왕: 깃털 부채, 까마귀 부르기, 화면을 가로지르는 돌진
(function () {
  const U = XS.U;

  XS.bosses.crowking = function (game) {
    const b = new XS.Boss(game, { name: '까악 대왕', hp: 70, x: 560, y: 90, homeX: 398, homeY: 96, patterns: ['fan', 'summon', 'dive'] });

    b.rects = function () {
      return [{ x: this.x - 26, y: this.y - 18, w: 46, h: 32 }];
    };

    b.think = function (dt) {
      const g = this.game, p = g.player, hard = this.phase2();
      const hover = () => {
        this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
        this.y += (this.homeY + Math.sin(this.t * 1.6) * 34 - this.y) * Math.min(1, dt * 2.5);
      };

      switch (this.state) {
        case 'idle':
          hover();
          if (this.st > (hard ? 0.6 : 1.0)) this.next();
          break;

        case 'fan':               // 깃털을 부채꼴로 세 번
          hover();
          if (this.st > 0.35 + this.shots * (hard ? 0.42 : 0.55)) {
            this.shots++;
            this.aimed('feather', this.x - 30, this.y - 4, hard ? 150 : 125, hard ? 7 : 5, hard ? 1.1 : 0.8);
            XS.sfx('shot');
            if (this.shots >= (hard ? 4 : 3)) this.set('idle');
          }
          break;

        case 'summon':            // 부하 까마귀
          hover();
          if (this.st > 0.3 && !this.shots) {
            this.shots = 1;
            XS.sfx('warn');
            const n = hard ? 5 : 3;
            for (let i = 0; i < n; i++) g.spawnEnemy('crow', XS.W + 20, U.clamp(p.y + (i - (n - 1) / 2) * 26, 40, 170), { delay: i * 0.22, dive: true });
          }
          if (this.st > 1.6) this.set('idle');
          break;

        case 'dive':              // 썰매 높이로 맞춘 뒤 가로질러 돌진
          if (this.st < 0.9) {
            this.x += (430 - this.x) * Math.min(1, dt * 4);
            this.y += (p.y - this.y) * Math.min(1, dt * 5);
            this.diveY = this.y;
          } else if (!this.returning) {
            if (!this.shots) { this.shots = 1; XS.sfx('dash'); }
            this.x -= (hard ? 520 : 430) * dt;
            if (Math.random() < 0.6) XS.fx.add({ x: this.x + 30, y: this.y + U.rand(-10, 10), vx: 60, life: 0.4, col: '#474c62', size: 2 });
            if (this.x < -70) { this.returning = true; this.x = 560; this.y = this.homeY; }
          } else {
            this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
            if (this.x < this.homeX + 6) { this.returning = false; this.set('idle'); }
          }
          break;
      }
    };

    b.draw = function (g) {
      if (this.state === 'dive' && this.st < 0.9 && Math.floor(this.t * 14) % 2 === 0) {   // 돌진 예고선
        g.fillStyle = 'rgba(255,90,74,.4)';
        g.fillRect(0, Math.round(this.y) - 10, XS.W, 20);
        g.fillStyle = 'rgba(255,212,79,.7)';
        g.fillRect(0, Math.round(this.y) - 10, XS.W, 1); g.fillRect(0, Math.round(this.y) + 9, XS.W, 1);
      }
      const shake = this.dying > 0 ? U.rand(-2, 2) : 0;
      XS.bossArt.crowking(g, this.x + shake, this.y, this.t, { flash: this.flash > 0 || (this.dying > 0 && Math.floor(this.t * 20) % 2 === 0), angry: this.enraged, fast: this.state === 'dive' });
    };
    return b;
  };
})();
