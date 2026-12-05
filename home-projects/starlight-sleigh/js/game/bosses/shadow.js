// 보스 5 — 그림자 썰매: 산타를 흉내 낸 검은 썰매. 석탄 비, 돌진, 겨눠 쏘기, 유령 부르기
(function () {
  const U = XS.U;

  // 썰매와 순록 그림을 뒤집어 검게 칠해 그린다
  function art(g, x, y, t, o) {
    const pick = cv => (o.flash ? XS.px.white(cv) : XS.px.shade(cv));
    const sl = XS.sprites.sleigh.frames[0], dr = XS.sprites.reindeer.frames[Math.floor(t * 12) % 4];
    const bob = Math.round(Math.sin(t * 5) * 1.5);
    x = Math.round(x); y = Math.round(y);
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);                      // 왼쪽(산타 쪽)을 보게
    g.drawImage(pick(dr), 15, -10 + bob);
    g.drawImage(pick(sl), -15, -11);
    g.restore();
    if (!o.flash) {
      g.fillStyle = '#ff3c3c';
      g.fillRect(x - 36, y - 5 + bob, 2, 2);           // 붉은 눈
      g.fillRect(x + 2, y - 6, 2, 1);
      XS.light(x - 37, y - 4 + bob, o.angry ? 20 : 13, o.angry ? 20 : 13, '#ff3c3c', 0.7);
      XS.light(x, y, 44, 26, '#8c62d8', 0.22);
      if (Math.random() < 0.6) XS.fx.add({ x: x + 16 + Math.random() * 6, y: y + 6 + Math.random() * 6, vx: 50, vy: -6, life: 0.6, col: Math.random() < 0.5 ? '#4c318c' : '#2a2438', size: 2 });
    }
  }

  XS.bosses.shadow = function (game) {
    const b = new XS.Boss(game, { name: '그림자 썰매', hp: 170, x: 570, y: 90, homeX: 396, homeY: 100, patterns: ['coal', 'burst', 'dive', 'ghosts', 'burst', 'coal', 'dive'] });

    b.rects = function () { return [{ x: this.x - 36, y: this.y - 9, w: 50, h: 18 }]; };

    b.think = function (dt) {
      const g = this.game, p = g.player, hard = this.phase2();
      const hover = () => {
        this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
        this.y += (this.homeY + Math.sin(this.t * 1.5) * 40 - this.y) * Math.min(1, dt * 2.5);
      };

      switch (this.state) {
        case 'idle':
          hover();
          if (this.st > (hard ? 0.6 : 1.0)) this.next();
          break;

        case 'coal':              // 석탄을 포물선으로 뿌린다
          hover();
          if (this.st > 0.3 + this.shots * 0.28) {
            this.shots++;
            const T = 1.05, grav = 220, sx = this.x - 6, sy = this.y + 8;
            const tx = p.x + 8 + U.rand(-30, 30), ty = p.y + U.rand(-16, 16);
            g.addBullet('coal', sx, sy, (tx - sx) / T, (ty - sy) / T - 0.5 * grav * T, { g: grav });
            XS.sfx('throwSnow');
            if (this.shots >= (hard ? 10 : 7)) this.set('idle');
          }
          break;

        case 'burst':             // 검은 구슬을 겨눠 쏜다
          hover();
          if (this.st > 0.4 + this.shots * (hard ? 0.45 : 0.6)) {
            this.shots++;
            this.aimed('orb', this.x - 38, this.y - 4, hard ? 150 : 128, hard ? 7 : 5, hard ? 1.0 : 0.75);
            XS.sfx('shot');
            if (this.shots >= (hard ? 4 : 3)) this.set('idle');
          }
          break;

        case 'dive':              // 썰매 높이로 맞춘 뒤 가로질러 돌진
          if (this.st < 0.9) {
            this.x += (430 - this.x) * Math.min(1, dt * 4);
            this.y += (p.y - this.y) * Math.min(1, dt * 5);
          } else if (!this.returning) {
            if (!this.shots) { this.shots = 1; XS.sfx('dash'); }
            this.x -= (hard ? 540 : 440) * dt;
            if (this.x < -80) { this.returning = true; this.x = 570; this.y = this.homeY; }
          } else {
            this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
            if (this.x < this.homeX + 6) { this.returning = false; this.set('idle'); }
          }
          break;

        case 'ghosts':
          hover();
          if (this.st > 0.3 && !this.shots) {
            this.shots = 1; XS.sfx('warn');
            g.spawnEnemy('ghost', XS.W + 20, 60); g.spawnEnemy('ghost', XS.W + 40, 150);
            if (hard) g.spawnEnemy('ghost', XS.W + 60, 105);
          }
          if (this.st > 1.6) this.set('idle');
          break;
      }
    };

    b.draw = function (g) {
      if (this.state === 'dive' && this.st < 0.9 && Math.floor(this.t * 14) % 2 === 0) {   // 돌진 예고선
        g.fillStyle = 'rgba(140,98,216,.4)';
        g.fillRect(0, Math.round(this.y) - 10, XS.W, 20);
        g.fillStyle = 'rgba(255,90,74,.7)';
        g.fillRect(0, Math.round(this.y) - 10, XS.W, 1); g.fillRect(0, Math.round(this.y) + 9, XS.W, 1);
      }
      const shake = this.dying > 0 ? U.rand(-2, 2) : 0;
      art(g, this.x + shake, this.y, this.t, { flash: this.flash > 0 || (this.dying > 0 && Math.floor(this.t * 20) % 2 === 0), angry: this.enraged });
    };
    return b;
  };
})();
