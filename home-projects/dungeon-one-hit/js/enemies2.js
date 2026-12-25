/* 2단계 적: 묘지 유령(날아다님), 불꽃탄, 타락한 천사(정예) */
'use strict';

// ───────────────────────── 묘지 유령 ─────────────────────────
class Ghost extends Enemy {
  constructor(x) {
    super(x);
    this.kind = 'ghost'; this.solid = false;
    this.hp = 2; this.hitW = 18; this.hitH = 34;
    this.anim = new Anim('graveyard-ghost'); this.anim.play('fly');
    this.hover = FLOOR - rand(34, 72); this.y = this.hover; this.alpha = 0;
    this.cd = rand(1.2, 2.2); this.ph = rand(0, 6); this.tx = 0; this.ty = 0;
    for (let i = 0; i < 12; i++) Fx.burst(x + rand(-8, 8), this.y - 20 + rand(-14, 14), 1, { min: 10, max: 40, grav: -20, life: 0.7, color: ['#9a7aff', '#d8c8ff'], add: true });
    Sound.sfx('rise');
  }
  update(dt) {
    const p = Game.player;
    this.t += dt; this.cd -= dt; this.flashT = Math.max(0, this.flashT - dt);
    this.anim.update(dt);
    switch (this.state) {
      case 'spawn':
        this.alpha = Math.min(1, this.t / 0.7);
        if (this.t >= 0.7) { this.state = 'drift'; this.t = 0; }
        break;
      case 'drift': {
        this.faceTo(p);
        const dx = p.x - this.x;
        this.vx = approach(this.vx, Math.sign(dx) * (Math.abs(dx) > 90 ? 50 : 0), 200 * dt);
        const target = this.hover + Math.sin(this.t * 2 + this.ph) * 8;
        this.y += (target - this.y) * Math.min(1, 3 * dt);
        if (this.cd <= 0 && Math.abs(dx) < 220 && p.state !== 'dead') { this.state = 'wind'; this.t = 0; this.vx = 0; Sound.sfx('swing2'); }
        this.touch(1);
        break;
      }
      case 'wind':                                        // 뒤로 물러나며 붉게 빛나요
        this.faceTo(p);
        this.vx = -this.dir * 40;
        this.y += (this.hover - 6 - this.y) * Math.min(1, 4 * dt);
        if (this.t >= 0.5) {
          this.state = 'dash'; this.t = 0;
          const dx = p.x - this.x, dy = (p.y - 22) - (this.y - 17), d = Math.hypot(dx, dy) || 1;
          this.tx = dx / d; this.ty = dy / d;
          Sound.sfx('bolt');
        }
        break;
      case 'dash':
        this.vx = this.tx * 250; this.y += this.ty * 250 * dt;
        this.y = clamp(this.y, FLOOR - 120, FLOOR - 12);
        if (Math.random() < 0.7) Fx.burst(this.x, this.y - 18, 1, { min: 5, max: 20, grav: 0, life: 0.4, color: ['#9a7aff', '#d8c8ff'], add: true });
        this.touch(1);
        if (this.t >= 0.55) { this.state = 'drift'; this.t = 0; this.cd = rand(1.6, 2.8); this.hover = FLOOR - rand(34, 72); }
        break;
      case 'hit':
        this.vx = approach(this.vx, 0, 500 * dt);
        if (this.t >= 0.28) { this.state = 'drift'; this.t = 0; this.cd = Math.max(this.cd, 0.6); }
        break;
    }
    this.x = clamp(this.x + this.vx * dt, Game.room.minX, Game.room.maxX);
  }
  takeHit(h) {
    if (this.state === 'spawn' || this.state === 'dying') return 'ignored';
    this.hp -= h.dmg; this.flashT = 0.09;
    Sound.sfx(h.combo === 2 ? 'hit2' : 'hit');
    Fx.text(this.x, this.y - 44, h.dmg, h.crit ? '#ff8a3a' : '#ffe9a0');
    Fx.burst(this.x, this.y - 18, 8, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.7, min: 120, max: 260, color: ['#d8c8ff', '#fff'], streak: true, life: 0.18, grav: 0, add: true });
    if (this.hp <= 0) { this.die(h); return 'hit'; }
    this.state = 'hit'; this.t = 0; this.vx = h.dir * h.kb * 0.9;
    return 'hit';
  }
  die() {
    this.state = 'dying'; this.remove = true;
    Sound.sfx('die');
    Fx.spawn('enemy-death-burst', 'explode', this.x, this.y - 18, { add: true, speed: 1.2 });
    Fx.burst(this.x, this.y - 18, 22, { min: 40, max: 170, color: ['#9a7aff', '#d8c8ff', '#fff'], life: 0.6, grav: -20, add: true });
    Fx.hitstop(0.09); Fx.shake(3, 0.2);
    Game.onKill(this);
  }
  draw(ctx) {
    if (this.alpha <= 0) return;
    Fx.shadow(ctx, this.x, FLOOR, 16 - Math.min(6, (FLOOR - this.y) * 0.06), 0.55);
    const wind = this.state === 'wind' || this.state === 'dash';
    const bob = this.state === 'dash' ? 0 : Math.round(Math.sin(this.t * 5 + this.ph));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';               // 은은한 보랏빛 후광
    Pix.drawGlow(ctx, this.x, this.y - 20, 30, 'rgb(150,110,255)', 0.4 * this.alpha, 0.7);
    ctx.restore();
    this.anim.draw(ctx, this.x, this.y + bob, this.dir, {
      cx: 14, fy: 48, flash: this.flashT > 0, alpha: this.alpha * 0.92,
      tint: wind ? '#ff3a3a' : null, tintA: wind ? 0.3 + 0.3 * Math.abs(Math.sin(this.t * 26)) : 0
    });
  }
}

// ───────────────────────── 불꽃탄 (천사가 쏘고, 칼로 쳐낼 수 있어요) ─────────────────────────
class Fireball {
  constructor(x, y, vx, vy) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.life = 6; this.remove = false;
    this.anim = new Anim('fireball'); this.anim.play('shoot');
  }
  update(dt) {
    this.life -= dt; this.anim.update(dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.random() < 0.6) Fx.burst(this.x - this.vx * 0.02, this.y, 1, { min: 5, max: 20, grav: -10, life: 0.35, color: ['#ff9a3c', '#ffd070'], add: true });
    const p = Game.player;
    if (p.state !== 'dead' && overlap({ x: this.x - 6, y: this.y - 6, w: 12, h: 12 }, p.box)) {
      if (p.hurt(1, this.x, null)) this.pop(false);
    }
    if (this.y > FLOOR + 2 || this.life <= 0 || this.x < Game.room.minX - 20 || this.x > Game.room.maxX + 20) this.pop(false);
  }
  pop(parried) {
    if (this.remove) return;
    this.remove = true;
    Fx.burst(this.x, this.y, parried ? 14 : 8, { min: 60, max: 200, color: parried ? ['#fff', '#9ec8ff', '#ffd070'] : ['#ff9a3c', '#ffd070'], life: 0.3, add: true, streak: parried, grav: 0 });
    if (parried) { Sound.sfx('block'); Quests.add('deflect', 1); }
  }
  draw(ctx) {
    this.anim.draw(ctx, this.x, this.y, 0, { rot: Math.atan2(this.vy, this.vx), add: true });
  }
}

// ───────────────────────── 타락한 천사 (정예) ─────────────────────────
class Angel extends Enemy {
  constructor(x, level) {
    super(x);
    this.kind = 'angel'; this.solid = false; this.elite = true; this.name = '타락한 천사';
    this.maxHp = 16 + (level || 0) * 3; this.hp = this.maxHp;
    this.hitW = 46; this.hitH = 66;
    this.anim = new Anim('angel'); this.anim.play('fly');
    this.hoverY = FLOOR - 70; this.y = this.hoverY - 120; this.alpha = 0;
    this.side = Math.random() < 0.5 ? -1 : 1; this.cycle = 0; this.casted = false;
    this.ph = 0; this.tx = 0;
    Sound.sfx('bolt');
  }
  update(dt) {
    const p = Game.player;
    this.t += dt; this.flashT = Math.max(0, this.flashT - dt); this.ph += dt;
    switch (this.state) {
      case 'spawn':
        this.anim.update(dt);
        this.alpha = Math.min(1, this.t / 0.9);
        this.y += (this.hoverY - this.y) * Math.min(1, 2.5 * dt);
        if (this.t >= 1.1) { this.state = 'hover'; this.t = 0; }
        break;
      case 'hover': {
        this.anim.play('fly'); this.anim.update(dt);
        this.faceTo(p);
        const tx = clamp(p.x + this.side * 170, Game.room.minX + 40, Game.room.maxX - 40);
        this.vx = clamp((tx - this.x) * 2, -120, 120);
        this.y += ((this.hoverY + Math.sin(this.ph * 2.2) * 8) - this.y) * Math.min(1, 4 * dt);
        if (this.t >= 1.7) {
          this.cycle++;
          this.state = this.cycle % 3 === 0 ? 'wind' : 'cast'; this.t = 0; this.casted = false; this.vx = 0;
          if (this.state === 'cast') this.anim.play('attack', { restart: true, speed: 0.55 });
          else Sound.sfx('swing2');
        }
        break;
      }
      case 'cast': {
        this.anim.update(dt); this.faceTo(p);
        if (this.anim.frame >= 2 && !this.casted) {
          this.casted = true;
          Sound.sfx('swing');
          const ox = this.x + this.dir * 14, oy = this.y - 36;
          const base = Math.atan2((p.y - 24) - oy, p.x - ox);
          for (const da of [-0.32, 0, 0.32]) Game.projectiles.push(new Fireball(ox, oy, Math.cos(base + da) * 175, Math.sin(base + da) * 175));
          Fx.burst(ox, oy, 12, { min: 40, max: 140, color: ['#ff9a3c', '#ffd070', '#fff'], life: 0.3, add: true, grav: 0 });
        }
        if (this.anim.done) { this.state = 'hover'; this.t = 0; this.side = -this.side; this.anim.play('fly', { restart: true }); }
        break;
      }
      case 'wind':                                         // 급강하 준비: 몸이 붉게 빛나요
        this.anim.play('fly'); this.anim.update(dt); this.faceTo(p);
        this.y += (this.hoverY - 14 - this.y) * Math.min(1, 5 * dt);
        if (this.t >= 0.7) { this.state = 'dive'; this.t = 0; this.tx = Math.sign(p.x - this.x) || 1; Sound.sfx('bolt'); Fx.shake(2, 0.2); }
        break;
      case 'dive':
        this.anim.play('fly'); this.anim.update(dt);
        this.vx = this.tx * 330; this.dir = this.tx;
        this.y += (FLOOR - 4 - this.y) * Math.min(1, 9 * dt);
        if (Math.random() < 0.8) Fx.burst(this.x, this.y - 30, 1, { min: 10, max: 40, grav: 0, life: 0.4, color: ['#ffd070', '#fff'], add: true });
        this.touch(1);
        if (this.t >= 0.9 || this.x <= Game.room.minX + 41 || this.x >= Game.room.maxX - 41) { this.state = 'tired'; this.t = 0; this.vx = 0; Fx.shake(3, 0.2); }
        break;
      case 'tired':                                        // 힘이 빠져 바닥 가까이 내려와요 — 공격 기회
        this.anim.play('fly'); this.anim.update(dt);
        this.vx = approach(this.vx, 0, 600 * dt);
        this.y += (FLOOR - 4 - this.y) * Math.min(1, 6 * dt);
        if (this.t >= 2.0) { this.state = 'hover'; this.t = 0; this.side = Math.random() < 0.5 ? -1 : 1; }
        break;
    }
    this.x = clamp(this.x + this.vx * dt, Game.room.minX + 40, Game.room.maxX - 40);
  }
  takeHit(h) {
    if (this.state === 'spawn' || this.state === 'dying') return 'ignored';
    const mult = this.state === 'tired' ? 1.5 : 1;
    const dmg = h.dmg * mult;
    this.hp -= dmg; this.flashT = 0.09;
    Sound.sfx(h.combo === 2 ? 'hit2' : 'hit');
    Fx.text(this.x, this.y - 78, Math.round(dmg * 10) / 10, mult > 1 ? '#ff9a6a' : '#ffe9a0');
    Fx.burst(this.x, this.y - 34, 8, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.7, min: 140, max: 280, color: ['#fff', '#ffe9a0'], streak: true, life: 0.18, grav: 0, add: true });
    if (this.hp <= 0) { this.die(h); return 'hit'; }
    return 'hit';
  }
  die() {
    this.state = 'dying'; this.remove = true;
    Sound.sfx('die'); Sound.sfx('bolt');
    for (let i = 0; i < 3; i++) Fx.spawn('enemy-death-burst', 'explode', this.x + rand(-24, 24), this.y - 34 + rand(-24, 24), { add: true, speed: rand(0.9, 1.3), scale: 1.5 });
    Fx.spawn('fire-bomb', 'explode', this.x, this.y - 30, { add: true, scale: 2.2, speed: 1.1 });
    Fx.burst(this.x, this.y - 34, 50, { min: 60, max: 260, color: ['#ffd070', '#fff', '#ff9a3c', '#cfe0ff'], life: 0.9, add: true, grav: 60 });
    Fx.hitstop(0.2); Fx.shake(8, 0.6); Fx.flash('#fff', 0.5);
    for (const pr of Game.projectiles) pr.pop(false);
    Game.onKill(this);
  }
  draw(ctx) {
    if (this.alpha <= 0) return;
    Fx.shadow(ctx, this.x, FLOOR, 44 - Math.min(16, (FLOOR - this.y) * 0.1), 0.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';              // 날개 후광
    Pix.drawGlow(ctx, this.x, this.y - 40, 84, 'rgb(255,190,150)', 0.36 * this.alpha, 0.7);
    ctx.restore();
    const warn = this.state === 'wind' || this.state === 'dive';
    const tired = this.state === 'tired';
    this.anim.draw(ctx, this.x, this.y, this.dir, {
      cx: 61, fy: 112, flash: this.flashT > 0, alpha: this.alpha,
      tint: warn ? '#ff3a3a' : tired ? '#9ec8ff' : null, tintA: warn ? 0.3 + 0.3 * Math.abs(Math.sin(this.t * 26)) : tired ? 0.18 : 0
    });
  }
}
