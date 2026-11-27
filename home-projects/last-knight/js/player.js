'use strict';
// =============================================================
//  기사 (주인공)
//  이동은 직접, 공격은 자동이에요. 구르기를 하는 동안은 무적이에요.
// =============================================================

class Player {
  constructor() {
    this.x = 0; this.y = 0;
    this.r = 5;
    this.facing = 1;
    this.anim = new Anim('knight', 'idle');
    this.scale = 4 / 3;
    this.inv = 0;          // 맞은 뒤 무적 시간
    this.rollT = 0;        // 구르는 중 남은 시간
    this.rollCd = 0;       // 구르기 다시 쓸 때까지
    this.rollDx = 1; this.rollDy = 0;
    this.atkT = 0;         // 공격 동작 남은 시간
    this.hitT = 0;
    this.swingN = 0;
    this.ghosts = [];      // 구를 때 남는 잔상
    this.ghostAcc = 0;
    this.dead = false;
    this.moving = false;
    this.stats = {};
    this.recalc();
    this.hp = this.stats.maxHp;
  }

  // 패시브 레벨로 능력치를 다시 계산해요.
  recalc() {
    const L = (id) => Game.levels[id] || 0;
    const oldMax = this.stats.maxHp || 0;
    this.stats = {
      maxHp: 100 + 25 * L('heart'),
      speed: 58 * (1 + 0.08 * L('boots')),
      might: 1 + 0.12 * L('might'),
      cd: Math.pow(0.92, L('haste')),
      area: 1 + 0.1 * L('area'),
      magnet: 34 * (1 + 0.4 * L('magnet')),
      regen: 0.6 * L('regen'),
      armor: 1 - 0.08 * L('armor'),
    };
    if (oldMax && this.stats.maxHp > oldMax) this.hp += this.stats.maxHp - oldMax;
  }

  heal(n) {
    this.hp = Math.min(this.stats.maxHp, this.hp + n);
    floatText(this.x, this.y - 26, '+' + n, '#7dff9a', 7);
  }

  hurt(dmg) {
    if (this.inv > 0 || this.rollT > 0 || this.dead || Game.attract) return;
    dmg = Math.max(1, Math.round(dmg * this.stats.armor));
    this.hp -= dmg;
    this.inv = 0.7; this.hitT = 0.25;
    // 맞으면 주변 몬스터를 밀어내서 빠져나갈 틈을 만들어 줘요.
    Grid.query(this.x, this.y - 9, 44, (e) => {
      const a = Math.atan2(e.y - this.y, e.x - this.x);
      e.kx += Math.cos(a) * 150 * e.def.kb; e.ky += Math.sin(a) * 150 * e.def.kb;
    });
    part('ring', this.x, this.y - 9, { s0: 6, s1: 46, w: 3, col: '#ff8a98', life: 0.3 });
    Game.run.hurt += dmg;
    floatText(this.x, this.y - 26, '-' + dmg, '#ff5a6a', 8);
    Shake.add(4); Shake.flashNow(0.35, '255,40,60');
    Sfx.hurt();
    burst('px', this.x, this.y - 10, 8, 20, 60, { col: '#ff5a6a', s0: 1.4, s1: 1, life: 0.35, layer: 'norm' });
    if (this.hp <= 0) { this.hp = 0; this.dead = true; Game.onPlayerDead(); }
  }

  // 검기를 쓸 때 칼 휘두르는 동작
  swing(dir) {
    if (this.rollT > 0) return;
    this.swingN = this.swingN % 3 + 1;
    this.facing = dir >= 0 ? 1 : -1;
    this.anim.play('attack' + this.swingN, 1.7, true);
    this.atkT = this.anim.def.frames / this.anim.def.fps / 1.7;
  }

  update(dt) {
    if (this.dead) { this.anim.play('hit2', 0.5); this.anim.update(dt); return; }
    const mv = Input.move();
    this.moving = (mv.x !== 0 || mv.y !== 0);
    this.inv -= dt; this.rollCd -= dt; this.atkT -= dt; this.hitT -= dt;

    // 구르기 시작
    if (this.rollT <= 0 && this.rollCd <= 0 && Input.rollPressed()) {
      this.rollT = 0.42; this.rollCd = 2.2;
      if (this.moving) { this.rollDx = mv.x; this.rollDy = mv.y; }
      else { this.rollDx = this.facing; this.rollDy = 0; }
      if (this.rollDx !== 0) this.facing = this.rollDx > 0 ? 1 : -1;
      this.anim.play('roll', 2.6, true);
      this.atkT = 0;
      Sfx.roll();
      burst('smoke', this.x, this.y - 2, 5, 5, 25, { col: '150,160,170', s0: 3, s1: 9, life: 0.4, a: 0.35, layer: 'norm' });
    }

    if (this.rollT > 0) {
      this.rollT -= dt;
      this.x += this.rollDx * 185 * dt; this.y += this.rollDy * 185 * dt;
      this.ghostAcc += dt;
      if (this.ghostAcc > 0.045) {
        this.ghostAcc = 0;
        this.ghosts.push({ x: this.x, y: this.y, f: this.anim.frame, face: this.facing, t: 0 });
      }
    } else {
      const sp = this.stats.speed;
      this.x += mv.x * sp * dt; this.y += mv.y * sp * dt;
      if (this.atkT <= 0 && mv.x !== 0) this.facing = mv.x > 0 ? 1 : -1;
      if (this.atkT > 0) { /* 공격 동작 유지 */ }
      else if (this.hitT > 0) this.anim.play('hit', 1.5);
      else if (this.moving) this.anim.play('run', sp / 58);
      else this.anim.play('idle');
    }
    this.anim.update(dt);

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].t += dt;
      if (this.ghosts[i].t > 0.25) this.ghosts.splice(i, 1);
    }

    if (this.stats.regen > 0 && this.hp < this.stats.maxHp) this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.regen * dt);
  }

  draw(ctx) {
    const roll = SPRITES.knight.anims.roll;
    for (const g of this.ghosts) {
      ctx.globalAlpha = 0.45 * (1 - g.t / 0.25);
      drawSprite(ctx, roll, g.f, g.x, g.y, this.scale, g.face < 0, roll.ice);
    }
    ctx.globalAlpha = 1;
    if (this.inv > 0 && !this.dead && Math.floor(this.inv * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    const d = this.anim.def;
    drawSprite(ctx, d, this.anim.frame, this.x, this.y, this.scale, this.facing < 0, this.hitT > 0.17 ? d.white : null);
    ctx.globalAlpha = 1;
  }
}
