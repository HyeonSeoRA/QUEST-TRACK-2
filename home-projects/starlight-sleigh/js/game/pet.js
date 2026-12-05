// 동료 — 썰매 뒤를 따라다니며 저마다 다른 일을 돕는다
(function () {
  const U = XS.U;

  XS.Pet = function (game, def) {
    this.game = game; this.def = def; this.id = def.id;
    this.x = -70; this.y = 100; this.t = 0; this.cd = 1.5;
  };

  XS.Pet.prototype.update = function (dt) {
    const g = this.game, p = g.player;
    this.t += dt;
    const tx = p.x - 30, ty = p.y - 17 + Math.sin(this.t * 3) * 3;
    this.x += (tx - this.x) * Math.min(1, dt * 5);
    this.y += (ty - this.y) * Math.min(1, dt * 5);
    if (!p.control || p.dead || (g.phase !== 'run' && g.phase !== 'boss')) return;
    this.cd -= dt;

    if (this.id === 'snowbud' && this.cd <= 0) {
      // 앞쪽에서 가장 가까운 방해꾼(없으면 보스)을 겨눈다
      let tgt = null, bd = 1e9;
      for (const e of g.enemies) {
        if (e.dead || e.noHit || e.x < this.x + 10 || e.x > XS.W) continue;
        const d = U.dist(e.x, e.y, this.x, this.y);
        if (d < bd) { bd = d; tgt = e; }
      }
      if (!tgt && g.boss && g.boss.canHit()) { const r = g.boss.rects()[0]; tgt = { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
      if (tgt) {
        this.cd = 0.75;
        const vy = U.clamp((tgt.y - this.y) / Math.max(20, tgt.x - this.x) * 340, -200, 200);
        g.shots.push(new XS.Shot(g, this.x + 6, this.y, 1, vy, false, true));
      }
    } else if (this.id === 'penguin') {
      for (const o of g.pickups) if (o.kind === 'star' && !o.pull && U.dist(o.x, o.y, this.x, this.y) < 95) o.pull = true;
    } else if (this.id === 'owlet' && this.cd <= 0) {
      // 탄이 가까이 오면 대신 작은 종을 울려 지운다
      for (const b of g.bullets) {
        if (U.dist(b.x, b.y, p.x + 8, p.y) < 34) {
          this.cd = 9;
          XS.sfx('deliver'); XS.fx.ring(p.x + 8, p.y, 46, '#ffd44f', 0.35);
          for (const o of g.bullets) if (U.dist(o.x, o.y, p.x + 8, p.y) < 48) o.dead = true;
          XS.fx.text(this.x, this.y - 12, '부엉!', '#ffd44f');
          break;
        }
      }
    } else if (this.id === 'fox') {
      if (this.cd <= 0) { this.cd = 1; g.addGauge(1.4); }
    } else if (this.id === 'robo' && this.cd <= 0) {
      // 굴뚝에 들어갈 때를 계산해서 선물을 대신 떨어뜨린다
      for (const h of g.houses) {
        if (h.rem <= 0 || h.kind === 'coal' || p.y > h.top - 24) continue;
        const fall = Math.sqrt(2 * (h.top - p.y - 11) / 500);
        if (Math.abs(h.x + h.def.chimX - g.speed * fall - (p.x + 2)) < 4) {
          this.cd = 2.5;
          g.presents.push(new XS.Present(g, p.x + 2, p.y + 11, 0, 0, 2));
          XS.sfx('drop');
          break;
        }
      }
    } else if (this.id === 'fairy' && this.cd <= 0) {
      for (const h of g.houses) {
        if (h.rem <= 0 || h.kind === 'coal') continue;
        const cx = h.x + h.def.chimX;
        if (cx < p.x - 26 && cx > 4) {
          this.cd = 7;
          for (let i = 0; i < 10; i++) XS.fx.add({ x: U.lerp(this.x, cx, i / 10), y: U.lerp(this.y, h.top, i / 10), life: 0.3 + i * 0.03, col: '#7ade84', kind: 'spark' });
          XS.fx.text(this.x, this.y - 12, '요정의 도움!', '#7ade84');
          g.deliver(h, null, false);
          break;
        }
      }
    }
  };

  XS.Pet.prototype.draw = function (g) {
    XS.px.glow(g, this.x, this.y, 7, this.id === 'fairy' ? '#7ade84' : '#c4ecff', 0.12);
    XS.spr(g, 'pet_' + this.id, Math.floor(this.t * 8), this.x - 5, this.y - 5);
  };
})();
