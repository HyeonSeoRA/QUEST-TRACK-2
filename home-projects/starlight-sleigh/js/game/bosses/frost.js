// 보스 3 — 서리 왕자 잭: 소용돌이 탄, 얼음 광선, 순간이동 연사, 정령 부르기
(function () {
  const U = XS.U;

  XS.bosses.frost = function (game) {
    const b = new XS.Boss(game, { name: '서리 왕자 잭', hp: 150, x: 560, y: 90, homeX: 392, homeY: 100, patterns: ['spiral', 'laser', 'burst', 'summon', 'laser', 'spiral', 'burst'] });
    b.beams = [];       // 얼음 광선 { y, t } — t 가 0.7 을 넘으면 발사

    b.rects = function () { return [{ x: this.x - 9, y: this.y - 19, w: 18, h: 40 }]; };

    b.think = function (dt) {
      const g = this.game, p = g.player, hard = this.phase2();
      const hover = k => {
        this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
        this.y += (this.homeY + Math.sin(this.t * 1.3) * (k || 40) - this.y) * Math.min(1, dt * 2.5);
      };
      this.charge = false;

      // 광선 처리
      for (const bm of this.beams) {
        bm.t += dt;
        if (bm.t >= 0.75 && !bm.fired) { bm.fired = true; XS.sfx('laser'); XS.fx.shake(3, 0.2); }
        if (bm.fired && bm.t < 1.1) {
          const box = { x: 0, y: bm.y - 5, w: XS.W, h: 10 };
          for (const r of p.rects()) if (U.overlap(box, r)) { p.hit(); break; }
        }
      }
      this.beams = this.beams.filter(bm => bm.t < 1.15);

      switch (this.state) {
        case 'idle':
          hover();
          if (this.st > (hard ? 0.55 : 0.95)) this.next();
          break;

        case 'spiral':            // 돌면서 뿌리는 얼음 구슬
          hover(20);
          this.charge = true;
          this.ang = (this.ang || 0) + dt * (hard ? 3.4 : 2.6);
          this.fireT = (this.fireT || 0) - dt;
          if (this.st > 0.4 && this.fireT <= 0) {
            this.fireT = 0.11;
            const arms = hard ? 3 : 2;
            for (let i = 0; i < arms; i++) {
              const a = this.ang + (i / arms) * 6.2832;
              g.addBullet('orb', this.x - 17, this.y - 20, Math.cos(a) * 88, Math.sin(a) * 88, { life: 6 });
            }
          }
          if (this.st > (hard ? 3.4 : 2.8)) this.set('idle');
          break;

        case 'laser':             // 줄이 보이고 잠시 뒤 광선
          hover(30);
          this.charge = true;
          if (this.st > 0.2 + this.shots * (hard ? 0.5 : 0.7)) {
            this.shots++;
            this.beams.push({ y: U.clamp(p.y + (this.shots % 2 ? 0 : U.rand(-30, 30)), 34, 176), t: 0 });
            XS.sfx('charge');
            if (this.shots >= (hard ? 5 : 3)) this.set('wait');
          }
          break;

        case 'wait':
          hover(30);
          if (this.st > 1.2) this.set('idle');
          break;

        case 'burst':             // 사라졌다 나타나며 겨눠 쏜다
          if (this.st > this.shots * 0.8 && this.shots < (hard ? 4 : 3)) {
            XS.fx.burst(this.x, this.y, 14, { cols: ['#c4ecff', '#fff'], min: 30, max: 90, g: 0, life: 0.4 });
            this.x = U.rand(340, 430); this.y = U.rand(46, 166);
            XS.fx.ring(this.x, this.y, 22, '#c4ecff', 0.3);
            this.aimed('orb', this.x - 17, this.y - 10, hard ? 160 : 135, hard ? 7 : 5, hard ? 1.0 : 0.75);
            XS.sfx('shot');
            this.shots++;
          }
          if (this.st > (hard ? 3.6 : 2.8)) this.set('idle');
          break;

        case 'summon':
          hover();
          if (!this.shots) {
            this.shots = 1; XS.sfx('warn');
            g.spawnEnemy('spirit', XS.W + 20, 60);
            g.spawnEnemy('spirit', XS.W + 40, 150);
            if (hard) g.spawnEnemy('bat', XS.W + 20, 105);
          }
          if (this.st > 1.6) this.set('idle');
          break;
      }
    };

    b.draw = function (g) {
      for (const bm of this.beams) {
        const y = Math.round(bm.y);
        if (!bm.fired) {
          if (Math.floor(bm.t * 18) % 2 === 0) { g.fillStyle = 'rgba(196,236,255,.55)'; g.fillRect(0, y, XS.W, 1); }
          g.fillStyle = 'rgba(92,200,242,.12)'; g.fillRect(0, y - 5, XS.W, 10);
        } else {
          const k = 1 - (bm.t - 0.75) / 0.4, hh = Math.max(1, Math.round(6 * k));
          g.fillStyle = '#5cc8f2'; g.fillRect(0, y - hh, XS.W, hh * 2);
          g.fillStyle = '#ffffff'; g.fillRect(0, y - Math.max(1, hh - 3), XS.W, Math.max(1, hh - 3) * 2);
          XS.px.glow(g, 240, y, 14, '#5cc8f2', 0.05);
        }
      }
      const shake = this.dying > 0 ? U.rand(-2, 2) : 0;
      XS.bossArt.frost(g, this.x + shake, this.y, this.t, { flash: this.flash > 0 || (this.dying > 0 && Math.floor(this.t * 20) % 2 === 0), angry: this.enraged, charge: this.charge });
    };
    return b;
  };
})();
