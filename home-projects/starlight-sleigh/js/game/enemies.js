// 방해꾼 — 종류마다 움직임과 공격이 다르다
(function () {
  const U = XS.U;

  const TYPE = {
    crow: { hp: 1, w: 13, h: 8, score: 50, spr: 'crow' },
    bat: { hp: 1, w: 12, h: 7, score: 70, spr: 'bat' },
    snowman: { hp: 2, w: 13, h: 18, score: 80, spr: 'snowman', ground: true },
    cloud: { hp: 5, w: 28, h: 12, score: 150, spr: 'cloud' },
    thief: { hp: 2, w: 13, h: 22, score: 120, spr: 'thief' },
    spirit: { hp: 3, w: 12, h: 14, score: 130, spr: 'spirit' },
    rocket: { hp: 1, w: 6, h: 12, score: 60, spr: 'rocket' },
    owl: { hp: 2, w: 12, h: 10, score: 110, spr: 'owl' },
    mine: { hp: 1, w: 9, h: 9, score: 90, spr: 'mine' },
    ghost: { hp: 2, w: 10, h: 11, score: 120, spr: 'ghost' },
    drone: { hp: 2, w: 12, h: 8, score: 130, spr: 'drone' }
  };

  XS.Enemy = function (game, type, x, y, o) {
    o = o || {};
    const T = TYPE[type];
    this.game = game; this.type = type; this.T = T;
    this.x = x; this.y = y; this.baseY = y;
    this.hp = T.hp; this.w = T.w; this.h = T.h;
    this.t = 0; this.flash = 0; this.ph = Math.random() * 6.28;
    this.state = 0; this.timer = o.delay || 0; this.o = o;
    if (type === 'bat') { this.tx = U.rand(390, 440); }
    if (type === 'spirit') { this.tx = U.rand(370, 430); this.timer = 1.2; }
    if (type === 'thief') { this.timer = 1.5; }
    if (type === 'owl') { this.timer = 1.4; }
    if (type === 'drone') { this.tx = U.rand(380, 430); this.timer = 1.2; }
    if (type === 'mine') { this.fuse = 0; }
    if (type === 'cloud') { this.timer = 1.6; }
    if (type === 'snowman') { this.y = XS.GROUND - 8; this.timer = U.rand(0.6, 1.4); }
    if (type === 'rocket') { this.y = XS.GROUND - 5; this.noHit = true; this.timer = 0.9; }
  };
  const E = XS.Enemy.prototype;

  E.rect = function () { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; };

  E.hit = function (dmg, src) {
    this.hp -= dmg; this.flash = 0.09;
    if (this.hp <= 0) this.die(src); else XS.sfx('hit');
  };

  E.die = function (src) {
    const g = this.game;
    this.dead = true;
    XS.sfx('kill');
    g.addScore(this.T.score);
    XS.fx.text(this.x, this.y - 10, '+' + this.T.score, '#ffe89a', 10);
    g.stats.kills++;
    const seen = XS.save.data.seen;
    seen[this.type] = (seen[this.type] || 0) + 1;       // 도감에 기록
    g.addGauge(2);
    const cols = { crow: ['#2a2438', '#474c62', '#fff'], bat: ['#8c62d8', '#4c318c', '#c4ecff'], snowman: ['#fff', '#e4ecf7', '#b4c4de'], cloud: ['#7c8498', '#c8ced8', '#ffd44f'], thief: ['#ff58a6', '#35a862', '#fff'], spirit: ['#c4ecff', '#84c8f0', '#fff'], rocket: ['#d83a48', '#ffd44f'], owl: ['#8c5c3c', '#cc9060', '#fff'], mine: ['#c4ecff', '#84c8f0', '#fff'] }[this.type];
    XS.fx.burst(this.x, this.y, this.type === 'cloud' ? 22 : 12, { cols, min: 30, max: 110, life: 0.6 });
    XS.fx.ring(this.x, this.y, 14, '#fff', 0.25);
    XS.fx.glow(this.x, this.y, this.type === 'cloud' ? 40 : 26, '#ffffff', 0.22, 0.6); XS.fx.shock(this.x, this.y, 22, '#ffffff', 0.25);
    if (this.type === 'snowman' && src === 'present') {
      XS.save.data.stats.snowmen++;
      XS.fx.text(this.x, this.y - 18, '눈사람 볼링!', '#c4ecff');
      g.addScore(100);
    }
    // 얼음 기뢰는 터지면서 얼음 조각을 사방으로 뿌린다 (멀리서 터뜨리면 안전)
    if (this.type === 'mine' && src !== 'bomb' && src !== 'miracle' && src !== 'bell') this.blast();
    const stars = this.type === 'thief' ? 3 : this.type === 'cloud' ? 2 : U.chance(0.5) ? 1 : 0;
    g.spawnStars(this.x, this.y, stars);
  };

  E.blast = function () {
    const g = this.game;
    XS.sfx('boom'); XS.fx.shake(2, 0.15);
    XS.fx.ring(this.x, this.y, 26, '#c4ecff', 0.35);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.2832 + 0.39;
      g.addBullet('shard', this.x, this.y, Math.cos(a) * 96, Math.sin(a) * 96, { life: 2.2 });
    }
  };

  E.update = function (dt, dx) {
    const g = this.game, p = g.player;
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;

    switch (this.type) {
      case 'crow':
        if (this.timer > 0) { this.timer -= dt; break; }
        this.x -= (g.speed * 0.6 + 78) * dt;
        if (this.o.dive) this.baseY += U.clamp(p.y - this.baseY, -1, 1) * 26 * dt;
        this.y = this.baseY + Math.sin(this.t * 3 + this.ph) * 9;
        break;

      case 'bat':
        if (this.state === 0) {              // 날아 들어와 잠깐 머문다
          this.x -= 130 * dt;
          this.y = this.baseY + Math.sin(this.t * 6) * 5;
          if (this.x <= this.tx) { this.state = 1; this.timer = 0.55; }
        } else if (this.state === 1) {
          this.y = this.baseY + Math.sin(this.t * 6) * 5;
          this.timer -= dt;
          if (this.timer <= 0) {             // 썰매를 향해 내리꽂는다
            const a = Math.atan2(p.y - this.y, p.x - this.x);
            this.vx = Math.cos(a) * 195; this.vy = Math.sin(a) * 195;
            this.state = 2;
          }
        } else { this.x += this.vx * dt; this.y += this.vy * dt; }
        break;

      case 'snowman':
        this.x -= dx;
        this.timer -= dt;
        if (this.timer <= 0 && this.x > 120 && this.x < 452 && p.control && !p.dead) {
          this.timer = 1.9; this.squash = 0.25;
          const T = 0.95, grav = 260;
          const vx = U.clamp((p.x + 8 - this.x) / T - g.speed * 0.2, -330, 60);
          const vy = (p.y - (this.y - 10)) / T - 0.5 * grav * T;
          g.addBullet('snow', this.x - 2, this.y - 10, vx, vy, { g: grav });
          XS.sfx('throwSnow');
        }
        if (this.squash > 0) this.squash -= dt;
        break;

      case 'cloud':
        this.x -= dx * 0.55 + 10 * dt;
        this.y = this.baseY + Math.sin(this.t * 1.2 + this.ph) * 3;
        this.timer -= dt;
        if (this.state === 0 && this.timer <= 0 && this.x > 40 && this.x < 430) { this.state = 1; this.timer = 0.75; XS.sfx('charge'); }
        else if (this.state === 1 && this.timer <= 0) {      // 번개!
          this.state = 2; this.timer = 0.22;
          XS.sfx('thunder'); XS.fx.flash('#fff', 0.1); XS.fx.shake(3, 0.2);
          XS.fx.snowPuff(this.x, XS.GROUND - 1, 12);
        } else if (this.state === 2) {
          const col = { x: this.x - 7, y: this.y + 6, w: 14, h: XS.GROUND - this.y };
          for (const r of p.rects()) if (U.overlap(col, r)) { p.hit(); break; }
          if (this.timer <= 0) { this.state = 0; this.timer = 2.4; }
        }
        break;

      case 'thief':
        this.x -= dx * 0.35 + 20 * dt;
        this.y = this.baseY + Math.sin(this.t * 1.5 + this.ph) * 18;
        this.timer -= dt;
        if (this.timer <= 0 && this.x < 450 && this.x > p.x + 30) {
          this.timer = 2.3;
          const a = Math.atan2(p.y - this.y, p.x - this.x);
          g.addBullet('coal', this.x - 4, this.y + 6, Math.cos(a) * 100, Math.sin(a) * 100);
          XS.sfx('throwSnow');
        }
        break;

      case 'spirit':
        if (this.state === 0) {
          this.x -= 110 * dt;
          if (this.x <= this.tx) this.state = 1;
        } else if (this.state === 1) {
          this.y = this.baseY + Math.sin(this.t * 1.8 + this.ph) * 26;
          this.y = U.clamp(this.y, 30, 180);
          this.timer -= dt;
          if (this.timer <= 0) {
            this.timer = 2.0;
            const a = Math.atan2(p.y - this.y, p.x - this.x);
            for (const d of [-0.26, 0, 0.26]) g.addBullet('shard', this.x - 6, this.y, Math.cos(a + d) * 125, Math.sin(a + d) * 125);
            XS.sfx('shot');
          }
          if (this.t > 9) this.state = 2;
        } else { this.x -= 190 * dt; }
        break;

      case 'owl':                  // 크게 위아래로 흔들리며 다가와 깃털을 쏜다
        this.x -= (g.speed * 0.4 + 62) * dt;
        this.y = U.clamp(this.baseY + Math.sin(this.t * 3.2 + this.ph) * 42, 36, 176);
        this.timer -= dt;
        if (this.timer <= 0 && this.x < 450 && this.x > p.x + 40) {
          this.timer = 2.1;
          const a = Math.atan2(p.y - this.y, p.x - this.x);
          g.addBullet('feather', this.x - 6, this.y, Math.cos(a) * 115, Math.sin(a) * 115);
          XS.sfx('throwSnow');
        }
        break;

      case 'ghost':                // 보였다 사라졌다 하며 다가온다. 흐릿할 땐 닿지 않는다
        this.x -= (g.speed * 0.4 + 46) * dt;
        this.y = this.baseY + Math.sin(this.t * 2 + this.ph) * 16;
        this.fade = Math.sin(this.t * 2.4 + this.ph) < -0.2;
        this.noHit = this.fade;
        break;

      case 'drone':                // 썰매 높이를 따라오며 두 줄로 쏜다
        if (this.state === 0) { this.x -= 120 * dt; if (this.x <= this.tx) this.state = 1; }
        else if (this.state === 1) {
          this.y += U.clamp(p.y - this.y, -1, 1) * 38 * dt;
          this.timer -= dt;
          if (this.timer <= 0) {
            this.timer = 1.9;
            g.addBullet('spark', this.x - 8, this.y - 5, -130, 0, { life: 4 });
            g.addBullet('spark', this.x - 8, this.y + 5, -130, 0, { life: 4 });
            XS.sfx('shot');
          }
          if (this.t > 8) this.state = 2;
        } else this.x -= 180 * dt;
        break;

      case 'mine':
        this.x -= dx * 0.55;
        this.y = this.baseY + Math.sin(this.t * 2 + this.ph) * 5;
        if (this.fuse > 0) {
          this.fuse -= dt;
          if (this.fuse <= 0) { this.dead = true; this.blast(); }
        } else if (p.control && U.dist(this.x, this.y, p.x + 8, p.y) < 42) { this.fuse = 0.6; XS.sfx('charge'); }
        break;

      case 'rocket':
        if (this.state === 0) {              // 땅에서 불이 붙는 중
          this.x -= dx;
          this.timer -= dt;
          if (Math.random() < 0.5) XS.fx.add({ x: this.x + U.rand(-2, 2), y: XS.GROUND - 2, vy: -30, life: 0.3, col: U.pick(['#ffd44f', '#f28b3c']) });
          if (this.timer <= 0) { this.state = 1; this.noHit = false; this.targetY = U.clamp(p.y, 50, 150); XS.sfx('whistle'); }
        } else {
          this.x -= dx * 0.4;
          this.y -= 235 * dt;
          XS.fx.add({ x: this.x, y: this.y + 7, vy: 40, life: 0.3, col: U.pick(['#ffd44f', '#f28b3c', '#fff']) });
          if (this.y <= this.targetY) {       // 펑!
            this.dead = true;
            XS.sfx('firework');
            const cols = U.pick([['#ff58a6', '#ffd44f'], ['#5cc8f2', '#fff'], ['#7ade84', '#ffd44f']]);
            XS.fx.burst(this.x, this.y, 30, { cols, kind: 'spark', min: 30, max: 120, g: 40, life: 0.9 });
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * 6.283 + 0.2;
              g.addBullet('spark', this.x, this.y, Math.cos(a) * 92, Math.sin(a) * 92, { life: 0.75 });
            }
          }
        }
        break;
    }

    if (this.x < -30 || this.y > XS.H + 20 || this.y < -40 || this.x > XS.W + 120) this.dead = true;
  };

  E.draw = function (g, t) {
    const s = XS.sprites[this.T.spr];
    let frame = 0, ox = 0, oy = 0;
    if (this.type === 'crow' || this.type === 'bat') frame = Math.floor(this.t * 10);
    if (this.type === 'owl') frame = Math.floor(this.t * 7);
    if (this.type === 'drone') frame = Math.floor(this.t * 14);
    if (this.type === 'mine') XS.light(this.x, this.y, this.fuse > 0 ? 22 : 12, this.fuse > 0 ? 22 : 12, this.fuse > 0 ? '#ff5a4a' : '#84c8f0', 0.45);
    if (this.type === 'spirit') frame = Math.floor(this.t * 4);
    if (this.type === 'crow' && this.timer > 0) return;
    if (this.type === 'snowman' && this.squash > 0) oy = 2;

    if (this.type === 'cloud') {
      if (this.state === 1) {                 // 번개가 떨어질 자리 예고
        if (Math.floor(this.t * 16) % 2 === 0) {
          g.fillStyle = 'rgba(255,212,79,.35)';
          g.fillRect(Math.round(this.x) - 7, Math.round(this.y) + 6, 14, XS.GROUND - this.y - 6);
        }
        g.fillStyle = '#ffd44f';
        g.fillRect(Math.round(this.x) - 1, XS.GROUND - 4, 3, 3);
      } else if (this.state === 2) {
        let lx = this.x, ly = this.y + 6;
        while (ly < XS.GROUND) {
          const nx = this.x + U.rand(-5, 5), ny = ly + U.rand(8, 16);
          XS.px.line(g, lx, ly, nx, ny, '#fff', 2);
          XS.px.line(g, lx + 2, ly, nx + 2, ny, '#ffd44f');
          lx = nx; ly = ny;
        }
        XS.px.glow(g, this.x, (this.y + XS.GROUND) / 2, 20, '#ffd44f', 0.14);
      }
    }
    if (this.type === 'rocket' && this.state === 0) {
      if (Math.floor(this.t * 12) % 2 === 0) { g.fillStyle = 'rgba(255,90,74,.5)'; g.fillRect(Math.round(this.x) - 1, 40, 2, XS.GROUND - 46); }
    }
    if (this.type === 'spirit') XS.px.glow(g, this.x, this.y, 10, '#84c8f0', 0.12);

    const ty = this.type, ex = this.x, ey = this.y;
    if (ty === 'crow') XS.light(ex - 5, ey - 1, 6, 6, '#ff5a4a', 0.55);
    else if (ty === 'bat') XS.light(ex, ey, 9, 7, '#5cc8f2', 0.4);
    else if (ty === 'thief') { XS.light(ex, ey - 8, 13, 13, '#ff58a6', 0.28); XS.light(ex, ey + 5, 7, 5, '#ffd44f', 0.35); }
    else if (ty === 'owl') XS.light(ex - 3, ey - 2, 9, 6, '#ffd44f', 0.4);
    else if (ty === 'drone') XS.light(ex - 2, ey, 7, 7, '#ff5a4a', 0.45);
    else if (ty === 'ghost') XS.light(ex, ey, 16, 16, '#dfe8ff', this.fade ? 0.05 : 0.22);
    else if (ty === 'cloud' && this.state === 1) XS.light(ex, ey + 4, 30, 16, '#ffd44f', 0.5);
    else if (ty === 'snowman') XS.light(ex - 6, ey - 3, 5, 4, '#f28b3c', 0.3);
    XS.spr(g, this.T.spr, frame, this.x - s.w / 2 + ox, this.y - s.h / 2 + oy, { white: this.flash > 0 || (this.fuse > 0 && Math.floor(this.t * 16) % 2 === 0), alpha: this.fade ? 0.22 : null });
  };
})();
