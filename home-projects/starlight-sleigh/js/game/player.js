// 산타 썰매 — 움직임, 질주, 선물 떨어뜨리기, 빛탄, 종, 폭죽, 맞았을 때
(function () {
  const U = XS.U, I = XS.input;
  const SPEED = 132, ACCEL = 900, DASH_SPEED = 370, DASH_TIME = 0.2;

  // 그림을 가운데 기준으로 기울여 그린다 (루돌프와 썰매가 움직이는 쪽으로 기울 때 씀)
  XS.drawTilt = function (g, name, frame, cx, cy, ang, o) {
    const s = XS.sprites[name];
    let img = s.frames[Math.abs(frame | 0) % s.frames.length];
    if (o && o.white) img = XS.px.white(img);
    const alpha = o && o.alpha != null ? o.alpha : 1;
    XS.hiDraw(g, Math.round(cx), Math.round(cy), ang, c => {
      c.globalAlpha = alpha;
      c.drawImage(img, -Math.round(s.w / 2), -Math.round(s.h / 2));
      c.globalAlpha = 1;
    });
  };

  XS.Player = function (game) {
    this.game = game;
    const S = this.sleigh = XS.sleigh(), dif = XS.dif();
    this.spr = XS.sleighSpr(S);
    this.x = -50; this.y = 110; this.vx = 0; this.vy = 0;
    // 기본 하트는 1칸. 상점과 썰매로 늘린다
    this.maxHp = Math.max(1, 1 + XS.upLv('hp') + (S.hp || 0) + dif.hp);
    this.hp = this.maxHp;
    this.speedMul = S.speed || 1;
    this.reload = 0.42 - 0.07 * XS.upLv('reload');
    this.shotRate = (0.25 - 0.035 * XS.upLv('nose')) * (S.shot || 1);
    this.shotDmg = 1 + 0.5 * XS.upLv('nose');
    this.magnetR = 30 + 16 * XS.upLv('magnet');
    this.dashMax = (1.2 - 0.2 * XS.upLv('dash')) * (S.dash || 1);
    this.bellMax = 4.5 * (S.bell || 1) * (1 - 0.15 * XS.upLv('bell')); this.bellCd = 0;
    this.inv = 0; this.dashT = 0; this.dashCd = 0; this.ddx = 1; this.ddy = 0;
    this.dropCd = 0; this.shotCd = 0;
    this.shield = !!S.shield; this.magnetT = 0; this.tripleT = 0;
    this.anim = 0; this.trail = []; this.tail = []; this.gift = 0;
    this.tilt = 0;              // 루돌프가 위(-1)·아래(+1)로 기운 정도. 움직이는 쪽으로 먼저 기운다
    this.sTilt = 0;             // 썰매는 한 박자 늦게 따라 기운다
    this.control = false;       // false 면 스스로 날아간다 (등장·퇴장 장면)
    this.autoX = 90; this.autoY = 110;
    this.dead = false;
  };
  const P = XS.Player.prototype;

  P.noseX = function () { return this.x + 38; };
  P.noseY = function () { return this.y - 4 + this.tilt * 12; };
  P.rects = function () {
    return [
      { x: this.x - 10, y: this.y - 3, w: 20, h: 9 },      // 썰매 (보이는 것보다 살짝 작게)
      { x: this.x + 19, y: this.y - 3, w: 12, h: 7 }       // 루돌프
    ];
  };

  P.update = function (dt) {
    const g = this.game;
    this.anim += dt;
    const lean = this.dead || !this.control ? 0 : U.clamp(this.vy / 150, -1, 1);
    this.tilt += (lean - this.tilt) * Math.min(1, dt * 10);
    this.sTilt += (this.tilt - this.sTilt) * Math.min(1, dt * 4);
    if (this.inv > 0) this.inv -= dt;
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.dropCd > 0) this.dropCd -= dt;
    if (this.shotCd > 0) this.shotCd -= dt;
    if (this.bellCd > 0) this.bellCd -= dt;
    if (this.magnetT > 0) this.magnetT -= dt;
    if (this.tripleT > 0) this.tripleT -= dt;
    for (const t of this.trail) t.life -= dt;
    while (this.trail.length && this.trail[0].life <= 0) this.trail.shift();

    // 썰매 뒤로 길게 남는 빛 꼬리
    for (const pt of this.tail) pt[0] -= g.speed * 1.1 * dt;
    this.tail.push([this.x - 13, this.y + 7]);
    if (this.tail.length > 22) this.tail.shift();

    if (this.dead) {            // 떨어지는 중
      this.vy += 260 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
      if (Math.random() < 0.5) XS.fx.smoke(this.x, this.y, '#474c62');
      return;
    }
    if (!this.control) {
      this.x += (this.autoX - this.x) * Math.min(1, dt * 2.2) + (this.autoX > 400 ? 160 * dt : 0);
      this.y += (this.autoY - this.y) * Math.min(1, dt * 2.2);
      return;
    }

    let ax = I.axisX(), ay = I.axisY();
    if (ax && ay) { ax *= 0.7071; ay *= 0.7071; }
    const sp = SPEED * this.speedMul * (g.perks.swift ? 1.2 : 1);

    if (I.pressed('dash') && this.dashCd <= 0 && this.dashT <= 0) {
      this.dashT = DASH_TIME; this.dashCd = this.dashMax;
      this.inv = Math.max(this.inv, 0.34);
      if (ax || ay) { const m = Math.hypot(ax, ay); this.ddx = ax / m; this.ddy = ay / m; } else { this.ddx = 1; this.ddy = 0; }
      XS.sfx('dash');
      XS.fx.burst(this.x, this.y, 8, { cols: ['#fff', '#c4ecff'], min: 20, max: 60, g: 0, life: 0.35 });
      XS.fx.shock(this.x, this.y, 28, '#c4ecff', 0.3);
    }

    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.ddx * DASH_SPEED; this.vy = this.ddy * DASH_SPEED;
      this.trail.push({ x: this.x, y: this.y, life: 0.22 });
      XS.fx.add({ x: this.x + U.rand(-16, 30), y: this.y + U.rand(-10, 10), vx: -320, life: 0.16, col: '#ffffff', size: 1 });   // 속도선
    } else {
      this.vx = U.approach(this.vx, ax * sp, ACCEL * dt);
      this.vy = U.approach(this.vy, ay * sp, ACCEL * dt);
    }
    this.x += (this.vx + g.windX) * dt;
    this.y += (this.vy + g.windY) * dt;
    this.x = U.clamp(this.x, 22, 300);
    this.y = U.clamp(this.y, XS.FLY_TOP, XS.FLY_BOTTOM);

    if (g.phase === 'run' || g.phase === 'boss') {
      if (I.down('drop') && this.dropCd <= 0) {
        this.dropCd = this.reload * (g.miracleT > 0 ? 0.45 : 1) * (g.perks.quick ? 0.65 : 1);
        g.dropPresent();
      }
      if (I.down('shot') && this.shotCd <= 0) { this.shotCd = this.shotRate * (g.perks.rapid ? 0.6 : 1); g.fireShot(); }
      if (I.pressed('miracle')) g.startMiracle();
      if (I.pressed('bell') && this.bellCd <= 0) { this.bellCd = this.bellMax * (g.perks.bigbell ? 0.5 : 1); g.ringBell(); }
      if (I.pressed('bomb')) g.useBomb();
    }

    // 썰매 뒤로 흩날리는 별가루
    if (Math.random() < (g.miracleT > 0 ? 0.9 : 0.25)) {
      XS.fx.add({ x: this.x - 14, y: this.y + 8 + U.rand(-2, 2), vx: -g.speed * 0.6 - U.rand(0, 20), vy: U.rand(-6, 10), life: U.rand(0.3, 0.7), col: U.pick(g.miracleT > 0 ? ['#ffd44f', '#fff', '#ff7c8a', '#7ade84'] : ['#ffd44f', '#fff0a0', '#fff']), kind: U.chance(0.3) ? 'spark' : 'px' });
    }
  };

  // 맞았을 때. 질주 중이거나 기적 중에는 안 맞는다
  P.hit = function () {
    const g = this.game;
    if (this.inv > 0 || this.dead || g.miracleT > 0 || !this.control) return false;
    if (XS.cheat) return false;
    if (this.shield) {
      this.shield = false; this.inv = 1; g.guardT = 20;
      XS.sfx('shield'); XS.fx.ring(this.x + 8, this.y, 30, '#5cc8f2', 0.4);
      return false;
    }
    this.hp--; this.inv = 2.3;
    g.stats.hits++; g.breakCombo();
    XS.sfx('hurt'); XS.fx.shake(4, 0.3); XS.fx.flash('#d83a48', 0.18);
    XS.fx.burst(this.x, this.y, 14, { cols: ['#d83a48', '#ffd44f', '#fff'], min: 30, max: 110, life: 0.6 });
    XS.fx.shock(this.x, this.y, 44, '#ff7c8a', 0.35); XS.fx.glow(this.x, this.y, 50, '#ff5a4a', 0.3);
    g.hitstop = 0.08;
    if (this.hp <= 0 && g.revives > 0) {       // 쉬움: 한 번은 다시 일어난다
      g.revives--;
      this.hp = this.maxHp; this.inv = 3.5;
      g.bullets.length = 0;
      XS.sfx('miracle'); XS.fx.flash('#fff0a0', 0.4);
      XS.fx.shock(this.x, this.y, 120, '#ffd44f', 0.6); XS.fx.glow(this.x, this.y, 90, '#ffd44f', 0.6);
      XS.fx.text(this.x + 10, this.y - 24, '루돌프가 다시 힘을 냈다!', '#ffd44f', 12);
      return true;
    }
    if (this.hp <= 0) {
      this.dead = true; this.vx = 30; this.vy = -90;
      g.onPlayerDead();
    }
    return true;
  };

  P.heal = function (n) { this.hp = Math.min(this.maxHp, this.hp + n); };

  P.draw = function (g) {
    const t = this.anim, game = this.game;
    const bob = Math.round(Math.sin(t * 5) * 1.2);
    const deerBob = Math.round(Math.sin(t * 5 + 1.2) * 1.5);
    // 루돌프는 가는 쪽으로 먼저 올라가거나 내려가며 기울고, 썰매는 뒤에서 늦게 따라온다
    const lead = Math.round(this.tilt * 8), ang = this.tilt * 0.4, sAng = this.sTilt * 0.4, sy = Math.round(Math.sin(this.sTilt * 0.4) * 12);
    const x = Math.round(this.x), y = Math.round(this.y);

    if (!this.dead && this.tail.length > 3) XS.ribbon(this.tail, game.miracleT > 0 ? '#ffe89a' : '#ffc860', game.miracleT > 0 ? 5 : 3);

    for (const tr of this.trail) {        // 질주 잔상
      const a = (tr.life / 0.22) * 0.45;
      XS.spr(g, this.spr, 0, tr.x - 15, tr.y - 11, { alpha: a, white: true });
      XS.spr(g, 'reindeer', 0, tr.x + 15, tr.y - 10, { alpha: a, white: true });
    }
    if (this.inv > 0 && !this.dead && this.dashT <= 0 && Math.floor(t * 20) % 2 === 0 && game.miracleT <= 0) return;

    // 고삐
    XS.px.line(g, x + 12, y - 2 + bob + sy, x + 26, y - 1 + deerBob + lead, '#5a3626');
    XS.px.line(g, x + 12, y + 1 + bob + sy, x + 24, y + 1 + deerBob + lead, '#5a3626');
    const frame = Math.floor(t * 12) % 4;
    XS.drawTilt(g, 'reindeer', frame, x + 27, y - 1 + deerBob + lead, ang);
    // 썰매와 산타, 목도리, 썰매 날의 반짝임을 한 덩어리로 기울여 그린다
    const sleighImg = XS.sprites[this.spr].frames[0];
    XS.hiDraw(g, x, y - 1 + bob, sAng, c => {
      c.drawImage(sleighImg, -15, -10);
      for (let i = 0; i < 7; i++) {         // 바람에 날리는 초록 목도리
        const wy = Math.round(Math.sin(t * 10 - i * 0.8) * 1.6 * (i / 6));
        c.fillStyle = i % 2 ? '#7ade84' : '#35a862';
        c.fillRect(-5 - i, -2 + wy, 1, i < 2 ? 2 : 1);
      }
      const gl = (t * 34) % 40;             // 썰매 날을 따라 흐르는 반짝임
      if (gl < 26) { c.fillStyle = '#ffffff'; c.fillRect(-14 + Math.round(gl), 9, 2, 1); }
    });
    g.fillStyle = '#ffd44f'; g.fillRect(x + 25, y + 2 + deerBob + lead, 1, 2);
    XS.light(x + 25, y + 3 + deerBob + lead, 6, 6, '#ffd44f', 0.45);
    XS.light(x - 2, y + 9 + bob, 26, 5, '#ffd870', 0.22);

    // 루돌프의 빨간 코
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    XS.light(x + 38, y - 4 + deerBob + lead + Math.round(Math.sin(ang) * 11), 14 + pulse * 5, 14 + pulse * 5, '#ff5a4a', 0.75);
    XS.light(x + 60, y - 2, 46, 20, '#ff8a6a', 0.12);          // 코가 앞을 비춘다
    if (game.miracleT > 0) XS.light(x + 8, y, 60, 60, '#ffd44f', 0.4);

    if (this.shield) {
      XS.px.ring(g, x + 10, y - 1, 27 + Math.round(pulse), '#5cc8f2');
      XS.px.ring(g, x + 10, y - 1, 26, 'rgba(196,236,255,.5)');
      XS.light(x + 10, y - 1, 34, 34, '#5cc8f2', 0.18);
    }
  };
})();
