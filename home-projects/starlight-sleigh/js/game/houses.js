// 선물을 기다리는 집, 넘어야 하는 장애물, 길가 소품
(function () {
  const LIGHTS = ['#ff5a4a', '#ffd44f', '#7ade84', '#5cc8f2', '#ff58a6'];

  // kind: 'normal' 보통 집, 'gold' 금빛 집(보상이 큼), 'coal' 장난꾸러기 집(선물을 넣으면 안 됨)
  XS.House = function (game, def, x, wants, kind) {
    this.game = game; this.def = def; this.x = x;
    this.w = def.w; this.h = def.h;
    this.top = XS.GROUND + 2 - def.h;
    this.kind = kind || 'normal';
    this.total = this.kind === 'coal' ? 0 : wants; this.rem = this.total;
    this.lit = false; this.litT = 0; this.smoke = Math.random() * 2;
    this.fooled = false;
  };

  XS.House.prototype.update = function (dt, dx) {
    this.x -= dx;
    if (this.lit) this.litT += dt;
    // 굴뚝 연기
    this.smoke -= dt;
    if (this.smoke <= 0 && this.x > -20 && this.x < XS.W) {
      this.smoke = this.lit ? 0.35 : this.kind === 'coal' ? 0.25 : 1.3;
      XS.fx.smoke(this.x + this.def.chimX, this.top, this.lit ? '#fff0c8' : this.kind === 'coal' ? '#4c318c' : '#aab4cc');
    }
    if (this.kind === 'gold' && !this.lit && Math.random() < 0.25) {
      XS.fx.add({ x: this.x + Math.random() * this.w, y: this.top + Math.random() * this.h, vy: -14, life: 0.6, col: '#ffd44f', kind: 'spark' });
    }
    if (this.x + this.w < -12) this.dead = true;
  };

  XS.House.prototype.draw = function (g, t) {
    const x = Math.round(this.x), d = this.def, cx = x + d.chimX;
    g.drawImage(this.lit ? d.lit : d.cv, x, this.top);
    const bob = Math.round(Math.sin(t * 5 + x * 0.05) * 2);

    if (this.kind === 'coal') {
      // 어둡게 가라앉은 집과 가위표
      g.globalAlpha = 0.5;
      g.drawImage(XS.px.shade(d.cv), x, this.top);
      g.globalAlpha = 1;
      if (!this.fooled) XS.spr(g, 'cross', 0, cx - 3, this.top - 11 + bob);
      XS.light(cx, this.top, 14, 14, '#8c62d8', 0.3);
      return;
    }

    if (this.lit) {
      // 처마의 꼬마전구가 차례로 켜지며 반짝인다
      const shown = Math.min(d.lights.length, Math.floor(this.litT * 40));
      for (let i = 0; i < shown; i++) {
        const L = d.lights[i];
        const on = (Math.floor(t * 3) + i) % 3 !== 0;
        g.fillStyle = on ? LIGHTS[i % LIGHTS.length] : '#3a3050';
        g.fillRect(x + L.x, this.top + L.y, 2, 2);
        if (on && i % 2 === 0) XS.light(x + L.x + 1, this.top + L.y + 1, 5, 5, LIGHTS[i % LIGHTS.length], 0.45);
      }
      // 창에서 새어 나온 불빛이 눈밭에 깔린다
      const k = this.litT < 0.5 ? 1 + (0.5 - this.litT) * 3 : 1;
      XS.light(x + d.w / 2, this.top + d.h * 0.62, d.w * 0.7 * k, d.h * 0.6 * k, '#ffb84a', 0.3);
      XS.light(x + d.w / 2, XS.GROUND + 4, d.w * 0.95, 8, '#ffb84a', 0.4);
    } else if (this.rem > 0) {
      // 아직 기다리는 굴뚝: 화살표와 남은 개수
      // 아직 꺼져 있는 꼬마전구
      for (let i = 0; i < d.lights.length; i += 2) { g.fillStyle = '#4a4468'; g.fillRect(x + d.lights[i].x, this.top + d.lights[i].y + 1, 1, 1); }
      const gold = this.kind === 'gold';
      XS.light(cx, this.top + 2, gold ? 20 : 13, gold ? 20 : 13, '#ffd44f', gold ? 0.6 : 0.4);
      XS.spr(g, 'arrow', 0, cx - 3, this.top - 10 + bob);
      if (gold) XS.spr(g, 'crown', 0, cx - 3, this.top - 17 + bob);
      else if (this.total > 1) {
        const n = this.rem, sx = cx - Math.floor((n * 6 - 1) / 2);
        for (let i = 0; i < n; i++) XS.spr(g, 'pip', 0, sx + i * 6, this.top - 17 + bob);
      }
    }
  };

  // 장애물(hazard)과 소품(decor)
  XS.Prop = function (def, x, hazard) {
    this.def = def; this.x = x; this.hazard = hazard;
    this.top = XS.GROUND + 2 - def.h;
    this.w = def.w;
  };
  XS.Prop.prototype.update = function (dt, dx) {
    this.x -= dx;
    if (this.x + this.w < -12) this.dead = true;
  };
  XS.Prop.prototype.rect = function () {
    const h = this.def.hit;
    return { x: this.x + h.x, y: this.top + h.y, w: h.w, h: h.h };
  };
  XS.Prop.prototype.draw = function (g, t) {
    const x = Math.round(this.x);
    g.drawImage(this.def.cv, x, this.top);
    if (this.hazard) {
      // 높다는 걸 알리는 깜빡이
      const on = Math.floor(t * 4) % 2 === 0, lx = x + this.def.hit.x + (this.def.hit.w >> 1);
      if (on) { g.fillStyle = '#ff5a4a'; g.fillRect(lx, this.top - 3, 2, 2); }
      XS.light(lx + 1, this.top - 2, on ? 14 : 8, on ? 14 : 8, '#ff5a4a', on ? 0.6 : 0.25);
    }
  };
})();
