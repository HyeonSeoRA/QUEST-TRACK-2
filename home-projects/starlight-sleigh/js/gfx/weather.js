// 내리는 눈 — 먼 눈(작고 느림)과 가까운 눈(크고 빠름) 두 겹
(function () {
  const U = XS.U;

  XS.Weather = function (amount) {
    this.amount = amount == null ? 1 : amount;
    this.wind = 0;          // 바람이 세면 눈이 옆으로 눕는다
    this.flakes = [];
    const n = Math.round(90 * this.amount);
    for (let i = 0; i < n; i++) this.flakes.push(this.make(true));
  };

  XS.Weather.prototype.make = function (anywhere) {
    const near = U.chance(0.35);
    return {
      x: U.rand(0, XS.W + 60),
      y: anywhere ? U.rand(0, XS.H) : -4,
      near,
      vy: near ? U.rand(34, 56) : U.rand(14, 28),
      sway: U.rand(0, 6.28),
      size: near && U.chance(0.4) ? 2 : 1
    };
  };

  XS.Weather.prototype.update = function (dt, scroll) {
    for (const f of this.flakes) {
      f.sway += dt * 2;
      const drift = (f.near ? 0.9 : 0.4) * scroll + this.wind * (f.near ? 1 : 0.6);
      f.x -= (drift - Math.sin(f.sway) * 6) * dt;
      f.y += f.vy * dt * (1 + Math.abs(this.wind) / 200);
      if (f.y > XS.H + 2 || f.x < -6) {
        const n = this.make(false);
        // 옆으로 많이 흐를 때는 오른쪽에서도 들어오게
        if (f.x < -6 && U.chance(0.7)) { n.x = XS.W + U.rand(0, 20); n.y = U.rand(0, XS.H); }
        Object.assign(f, n);
      }
    }
  };

  // layer: 'far' 는 건물 뒤, 'near' 는 맨 앞에 그린다
  XS.Weather.prototype.draw = function (g, layer) {
    const near = layer === 'near';
    g.fillStyle = near ? '#ffffff' : '#c4d2ee';
    g.globalAlpha = near ? 0.95 : 0.7;
    for (const f of this.flakes) {
      if (f.near !== near) continue;
      g.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
    g.globalAlpha = 1;
  };
})();
