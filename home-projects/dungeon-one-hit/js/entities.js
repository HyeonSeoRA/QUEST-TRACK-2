/* 영웅, 적(누더기 해골·방패 해골), 떨어지는 물건 */
'use strict';

const GRAV = 980;

// ───────────────────────── 영웅 ─────────────────────────
class Player {
  constructor(x, mods, job) {
    this.x = x; this.y = FLOOR; this.vx = 0; this.vy = 0; this.dir = 1;
    this.mods = mods || Object.assign({}, BASE_MODS); this.job = job || JOBS.warrior;
    this.maxHp = 5 + this.mods.hp; this.hp = this.maxHp;
    this.skillCd = [0, 0]; this.skillMax = [1, 1]; this.skill = null;
    this.guarding = false; this.guardT = 0; this.guardFlash = 0; this.aegisT = 0; this.stealthT = 0; this.potionCd = 0; this.lastDodge = -9;
    this.dashMax = 0.85 * this.mods.dashCd;
    this.anim = new Anim('hero-knight'); this.anim.play('idle');
    this.state = 'idle';                 // idle · attack · hit · dead
    this.grounded = true; this.coyote = 0; this.jumpBuf = 0; this.atkBuf = 0; this.dropT = 0;
    this.inv = 0; this.stun = 0; this.flashT = 0; this.deadT = 0;
    this.combo = 1; this.buffered = false; this.hitSet = null; this.slashed = false;
    this.stepT = 0;
    this.dashT = 0; this.dashCd = 0; this.dashDir = 1; this.trail = []; this.trailT = 0; this.ghost = new Anim('hero-knight');
  }
  get box() { return { x: this.x - 6, y: this.y - 38, w: 12, h: 38 }; }
  get cx() { return this.x; }
  get cy() { return this.y - 22; }

  update(dt) {
    const I = Input;
    this.inv = Math.max(0, this.inv - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    this.coyote = Math.max(0, this.coyote - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.atkBuf = Math.max(0, this.atkBuf - dt);
    this.dropT = Math.max(0, this.dropT - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    for (let i = 0; i < 2; i++) this.skillCd[i] = Math.max(0, this.skillCd[i] - dt);
    this.potionCd = Math.max(0, this.potionCd - dt);
    this.guardFlash = Math.max(0, this.guardFlash - dt);
    this.stealthT = Math.max(0, this.stealthT - dt);
    if (this.aegisT > 0) { this.aegisT -= dt; this.inv = Math.max(this.inv, 0.1); if (this.aegisT <= 0) Skills.aegisEnd(this); }
    for (const t of this.trail) t.life -= dt;
    while (this.trail.length && this.trail[0].life <= 0) this.trail.shift();
    if (I.pressed.jump) this.jumpBuf = 0.12;
    if (I.pressed.attack) this.atkBuf = 0.16;
    else if (I.down.attack && this.state !== 'attack') this.atkBuf = Math.max(this.atkBuf, 0.08);   // 누르고 있으면 계속 휘둘러요

    if (this.state === 'dead') {
      this.deadT += dt;
      this.vx = approach(this.vx, 0, 500 * dt);
      this.physics(dt);
      this.anim.play('death'); this.anim.update(dt);
      return;
    }
    if (this.state === 'hit') {
      this.stun -= dt;
      this.vx = approach(this.vx, 0, 420 * dt);
      this.physics(dt);
      this.anim.play('hit'); this.anim.update(dt);
      if (this.stun <= 0) this.state = 'idle';
      return;
    }
    if (I.pressed.potion) this.usePotion();
    this.guarding = this.job.skills.indexOf('guard') === 0 && I.down.skill1 && this.state === 'idle' && this.grounded;
    this.guardT = this.guarding ? this.guardT + dt : 0;
    if (I.pressed.dash && this.dashCd <= 0 && this.state !== 'dash') this.startDash();
    if (this.state === 'dash') { this.updateDash(dt); return; }
    if (this.state === 'idle' || this.state === 'attack') {
      if (I.pressed.skill1) this.trySkill(0);
      else if (I.pressed.skill2) this.trySkill(1);
    }
    if (this.state === 'skill') { this.updateSkill(dt); return; }
    if (this.state !== 'attack' && !this.guarding && this.atkBuf > 0) this.startAttack(1);
    if (this.state === 'attack') this.updateAttack(dt); else this.updateMove(dt);
  }

  // 마우스는 클릭(공격)에만 써요. 영웅은 항상 걸어가는 방향을 봐요.
  usesMouse() { return false; }

  // ── 대쉬: 짧게 빠르게 미끄러지며 무적. 적을 통과하고 공격·불꽃탄을 피해요 ──
  startDash() {
    const ax = (Input.down.right ? 1 : 0) - (Input.down.left ? 1 : 0);
    this.dashDir = ax !== 0 ? ax : this.dir; this.dir = this.dashDir;
    this.state = 'dash'; this.dashT = 0.22; this.dashCd = this.dashMax; this.trailT = 0; if (this.mods.stealth) this.stealthT = 1.0;
    this.inv = Math.max(this.inv, 0.3); this.vy = 0; this.buffered = false; this.atkBuf = 0;
    Sound.sfx('dash');
    Fx.burst(this.x - this.dashDir * 8, this.y - 4, 8, { angle: this.dashDir > 0 ? Math.PI : 0, spread: 0.5, min: 40, max: 120, grav: 20, life: 0.3, color: ['#b9b4d6', '#7f7aa6', '#fff'], size: 1 });
    this.anim.play('run', { restart: true, speed: 2.4 });
  }
  updateDash(dt) {
    this.dashT -= dt;
    const k = Math.max(0, this.dashT / 0.22);
    this.vx = this.dashDir * 430 * (0.5 + 0.5 * k);
    this.vy = 0;
    this.physics(dt);
    this.vy = 0;
    this.anim.play('run', { speed: 2.4 }); this.anim.update(dt);
    this.trailT -= dt;
    if (this.trailT <= 0) { this.trailT = 0.03; this.trail.push({ x: this.x, y: this.y, dir: this.dir, key: this.anim.key, frame: this.anim.frame, life: 0.28 }); }
    if (this.grounded && Math.random() < 0.8) Fx.burst(this.x - this.dashDir * 6, this.y, 1, { angle: this.dashDir > 0 ? Math.PI : 0, spread: 0.6, min: 20, max: 70, grav: 30, life: 0.25, color: '#8b87ad', size: 1 });
    if (this.dashT <= 0) { this.state = 'idle'; this.vx = this.dashDir * 150; }
  }

  // 마우스를 쓰는 중이면 마우스 쪽을 봐요 (공격 중에는 방향을 잠가 둬요)
  aimMouse() {
    if (!this.usesMouse() || this.state === 'attack' || this.state === 'hit' || this.state === 'dead') return;
    const d = Input.mouse.x + Math.round(Game.cam.x) - this.x;
    if (Math.abs(d) > 6) this.dir = d > 0 ? 1 : -1;
  }

  updateMove(dt) {
    const I = Input;
    const ax = (I.down.right ? 1 : 0) - (I.down.left ? 1 : 0);
    const target = ax * 108 * this.mods.spd * (this.guarding ? 0.4 : 1);
    const acc = this.grounded ? 1300 : 760;
    if (ax !== 0) { if (!this.usesMouse()) this.dir = ax; this.vx = approach(this.vx, target, acc * dt); }
    else this.vx = approach(this.vx, 0, (this.grounded ? 1500 : 380) * dt);

    // 점프 (바닥을 막 떠난 뒤에도 잠깐 허용 + 미리 눌러 둔 것도 인정)
    if (this.grounded) this.coyote = 0.09;
    if (this.jumpBuf > 0) {
      if (this.grounded && I.down.down && this.y < FLOOR - 1) {          // 아래 + 점프: 발판 통과
        this.dropT = 0.22; this.y += 2; this.grounded = false; this.vy = 60; this.jumpBuf = 0;
      } else if (this.grounded || this.coyote > 0) {
        this.vy = -365; this.grounded = false; this.coyote = 0; this.jumpBuf = 0;
        Sound.sfx('jump');
        Fx.burst(this.x, this.y, 5, { angle: -Math.PI / 2, spread: 1.2, min: 15, max: 50, grav: 120, life: 0.25, color: ['#b9b4d6', '#7f7aa6'], size: 1 });
      }
    }
    if (I.released.jump && this.vy < -140) this.vy = -140;                // 일찍 떼면 낮게 점프

    this.physics(dt);

    // 발자국 먼지
    if (this.grounded && Math.abs(this.vx) > 60) {
      this.stepT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.16; Fx.burst(this.x - this.dir * 6, this.y, 1, { angle: Math.PI * (this.dir > 0 ? 1.15 : -0.15), spread: 0.4, min: 8, max: 20, grav: 40, life: 0.25, color: '#8b87ad', size: 1 }); }
    }
    if (!this.grounded) this.anim.play(this.vy < 0 ? 'jump' : 'fall', { speed: 1 });
    else this.anim.play(Math.abs(this.vx) > 12 ? 'run' : 'idle', { speed: 1 });      // 대쉬 때 올린 재생 속도를 되돌려요
    this.anim.update(dt);
  }

  startAttack(n) {
    this.state = 'attack'; this.combo = n; this.buffered = false; this.atkBuf = 0;
    this.hitSet = new Set(); this.slashed = false;
    // 휘두르는 방향: 마우스 > 움직이는 방향 > 가까운 적
    this.aimNow = true;
    if (this.usesMouse()) {
      const d = Input.mouse.x + Math.round(Game.cam.x) - this.x;
      if (Math.abs(d) > 4) this.dir = d > 0 ? 1 : -1;
    } else {
      const ax = (Input.down.right ? 1 : 0) - (Input.down.left ? 1 : 0);
      if (ax !== 0) this.dir = ax;
      else {
        let best = 90, bd = 0;
        for (const e of Game.enemies) { const d = Math.abs(e.x - this.x); if (e.alive && d < best) { best = d; bd = e.x > this.x ? 1 : -1; } }
        if (bd) this.dir = bd;
      }
    }
    this.anim.play(n === 2 ? 'attack_2' : 'attack', { restart: true, speed: (n === 3 ? 1.35 : 1.6) * this.mods.atkSpd });
  }

  // 지금 칼이 닿는 범위 (공격 프레임 3~5 일 때만)
  attackBox() {
    const f = this.anim.frame;
    if (f < 3 || f > 5) return null;
    const reach = [0, 46, 54, 64][this.combo], top = [0, 48, 38, 56][this.combo];
    const x0 = this.dir > 0 ? this.x - 4 : this.x - reach;
    return { x: x0, y: this.y - top, w: reach + 4, h: top + 3 };
  }

  updateAttack(dt) {
    const f = this.anim.frame;
    if (Input.pressed.attack) this.buffered = true;
    // 앞으로 살짝 나아가요
    if (this.grounded) {
      // 앞에 적이 가까이 있으면 더 다가가지 않아요 (지나쳐서 등을 보이는 일을 막아요)
      if (f >= 2 && f <= 4 && this.frontGap() > 26) this.vx = this.dir * [0, 60, 80, 100][this.combo];
      else this.vx = approach(this.vx, 0, 900 * dt);
    } else this.vx = approach(this.vx, 0, 120 * dt);
    this.physics(dt);

    if (f >= 3 && !this.slashed) {
      this.slashed = true;
      Sound.sfx(this.combo === 2 ? 'swing2' : 'swing');
      Skills.comboPassive(this, this.combo);
      if (this.combo === 3) {                                       // 마무리 일격: 크게 두 번 그어요
        Fx.spawn('upward-slash', 'strike', this.x + this.dir * 34, this.y - 28, { dir: this.dir, add: false, alpha: 0.9, speed: 1.3, scale: 1.5 });
        Fx.spawn('horizontal-slash', 'strike', this.x + this.dir * 46, this.y - 20, { dir: this.dir, add: false, alpha: 0.85, speed: 1.3, scale: 1.3 });
        Fx.shake(2, 0.12);
      } else if (this.combo === 1) Fx.spawn('upward-slash', 'strike', this.x + this.dir * 30, this.y - 26, { dir: this.dir, add: false, alpha: 0.78, speed: 1.4, scale: 1.0 });
      else Fx.spawn('horizontal-slash', 'strike', this.x + this.dir * 38, this.y - 18, { dir: this.dir, add: false, alpha: 0.8, speed: 1.4, scale: 1.0 });
    }
    const box = this.attackBox();
    if (box) {
      for (const e of Game.enemies) {
        if (this.hitSet.has(e) || !overlap(box, e.box)) continue;
        this.hitSet.add(e);
        const res = strike(this, e, [0, 1, 1, 1.8][this.combo], { dir: this.dir, kb: [0, 110, 170, 270][this.combo], lift: [0, 40, 120, 180][this.combo], combo: this.combo === 2 ? 2 : (this.combo === 3 ? 2 : 1) });
        if (res === 'hit') {
          Fx.hitstop([0, 0.055, 0.08, 0.13][this.combo]);
          Fx.shake([0, 1.5, 2.5, 4.5][this.combo], 0.16);
        } else if (res === 'block') {
          this.vx = -this.dir * 130;
          Fx.hitstop(0.04);
        }
      }
    }
    if (box) {
      for (const pr of Game.projectiles) {
        if (!pr.remove && overlap(box, { x: pr.x - 8, y: pr.y - 8, w: 16, h: 16 })) { pr.pop(true); Fx.hitstop(0.03); }
      }
    }
    this.anim.update(dt);
    if (this.anim.done || (this.buffered && this.anim.frame >= 6)) {
      if (this.buffered) this.startAttack(this.combo % 3 + 1);
      else this.state = 'idle';
    }
    if (this.state === 'attack' && !this.grounded && this.anim.done) this.state = 'idle';
  }

  // 바라보는 쪽 가장 가까운 적까지의 거리 (없으면 아주 큼)
  frontGap() {
    let g = 999;
    for (const e of Game.enemies) {
      if (!e.solid || !e.alive) continue;
      const d = (e.x - this.x) * this.dir;
      if (d > -4 && Math.abs(e.y - this.y) < 40) g = Math.min(g, d - e.hitW / 2);
    }
    return g;
  }

  physics(dt) {
    const room = Game.room, prevY = this.y;
    this.vy = Math.min(this.vy + GRAV * (this.vy > 0 ? 1.25 : 1) * dt, 430);
    this.x = clamp(this.x + this.vx * dt, room.minX, room.maxX);
    this.pushOut();
    this.y += this.vy * dt;
    const was = this.grounded;
    this.grounded = false;
    if (this.y >= FLOOR) {
      this.y = FLOOR; this.land(was); this.grounded = true;
    } else if (this.vy >= 0 && this.dropT <= 0) {
      const s = room.surfaceAt(this.x, prevY, this.y);
      if (s !== null) { this.y = s; this.land(was); this.grounded = true; }
    }
  }
  // 땅 위의 적은 몸이 단단해서, 걸어서는 겹쳐 지나갈 수 없어요 (점프하면 넘어갈 수 있어요)
  pushOut() {
    if (this.state === 'dead' || this.state === 'dash') return;
    for (const e of Game.enemies) {
      if (!e.solid || !e.alive) continue;
      if (!(this.y > e.y - e.hitH * 0.55 && this.y - 30 < e.y)) continue;
      const min = 6 + e.hitW / 2 - 2, d = this.x - e.x;
      if (Math.abs(d) < min) {
        const sg = d === 0 ? -this.dir : (d > 0 ? 1 : -1);
        this.x = clamp(e.x + sg * min, Game.room.minX, Game.room.maxX);
        if (this.vx * sg < 0) this.vx = 0;
      }
    }
  }
  land(was) {
    if (!was && this.vy > 170) {
      Sound.sfx('land');
      Fx.burst(this.x, this.y, 6, { angle: -Math.PI / 2, spread: 1.5, min: 20, max: 60, grav: 140, life: 0.3, color: ['#b9b4d6', '#7f7aa6'], size: 1 });
    }
    this.vy = 0;
  }

  hurt(dmg, fromX, src) {
    if (this.state === 'dead' || Game.invincible()) return false;
    if (this.aegisT > 0) {                                           // 수호의 방벽: 맞지 않고 되돌려 줘요
      if (src && src.takeHit && !(src.reflectedT > 0)) { src.reflectedT = 0.5; src.takeHit({ dmg: 1, dir: src.x >= this.x ? 1 : -1, kb: 200, lift: 60, combo: 2, pierce: true }); }
      Fx.burst(this.x, this.y - 24, 6, { min: 40, max: 120, color: ['#ffe9a0', '#fff'], life: 0.3, add: true, grav: 0 });
      return false;
    }
    if (this.inv > 0) {
      const now = performance.now() / 1000;
      if (this.state === 'dash' && now - this.lastDodge > 0.35) { this.lastDodge = now; Quests.add('dodge', 1); Fx.text(this.x, this.y - 58, '!', '#9ec8ff'); }
      return false;
    }
    if (this.guarding && (fromX - this.x) * this.dir > -6) return this.blocked(src);
    this.hp = Math.max(0, this.hp - dmg * this.mods.taken);
    Sound.sfx('hurt');
    Fx.hitstop(0.1); Fx.shake(5, 0.3); Fx.flash('#c0202a', 0.28);
    Fx.burst(this.x, this.y - 24, 12, { min: 40, max: 130, up: 40, color: ['#c0202a', '#ff5a4a', '#7a1020'], life: 0.4, grav: 380 });
    this.flashT = 0.12;
    this.skill = null;
    const away = this.x >= fromX ? 1 : -1;
    this.vx = away * 150; this.vy = -150; this.grounded = false;
    if (this.hp <= 0) { this.die(); return true; }
    this.inv = 1.3; this.stun = 0.3; this.state = 'hit';
    return true;
  }
  // 방패로 막았어요. 막는 순간(0.2초 안)이면 완벽 방어로 적을 기절시켜요. 팔라딘은 막을 때마다 충격파로 반격해요.
  blocked(src) {
    this.inv = 0.3; this.guardFlash = 0.22;
    const parry = this.guardT < 0.2;
    Sound.sfx(parry ? 'guardbreak' : 'block');
    Fx.hitstop(parry ? 0.09 : 0.05); Fx.shake(parry ? 3 : 1.5, 0.15);
    Fx.burst(this.x + this.dir * 12, this.y - 26, parry ? 14 : 8, { angle: this.dir > 0 ? 0 : Math.PI, spread: 1, min: 80, max: 210, color: ['#fff', '#9ec8ff', '#ffd878'], life: 0.22, add: true, streak: true, grav: 0 });
    Quests.add('guard', 1);
    this.vx = -this.dir * 70;
    if (parry && src && src.stun) { src.stun(1.2); Fx.text(src.x, src.y - 60, '!', '#9ec8ff'); }
    if (this.job.id === 'paladin') {
      Fx.spawn('radiant-heal', 'appear', this.x + this.dir * 14, this.y - 24, { add: true, scale: 0.8, speed: 2 });
      areaHit(this, this.x + this.dir * 10, this.y - 24, 58, 1.0, { kb: 240, lift: 60, pierce: true, stun: parry ? 0.8 : 0 });
    }
    return true;
  }
  // ── 스킬 ──
  trySkill(i) {
    const id = this.job.skills[i], d = id && Skills.defs[id];
    if (!d || d.hold || this.skillCd[i] > 0) return false;
    if (this.state === 'attack') this.state = 'idle';
    if (d.use(this)) { this.skillCd[i] = this.skillMax[i] = d.cd * this.mods.cdr; return true; }
    return false;
  }
  beginSkill(def) {
    this.state = 'skill'; this.skill = Object.assign({ t: 0, hit: new Set() }, def);
    if (def.inv) this.inv = Math.max(this.inv, def.inv);
    this.anim.play(def.anim || 'attack', { restart: true, speed: def.speed || 1 });
  }
  updateSkill(dt) {
    const s = this.skill;
    if (!s) { this.state = 'idle'; return; }
    s.t += dt;
    if (s.move) { this.vx = this.dir * s.move * (1 - 0.4 * s.t / s.dur); this.vy = 0; } else this.vx = approach(this.vx, 0, 900 * dt);
    this.physics(dt);
    if (s.move) this.vy = 0;
    if (s.tick) s.tick(this, s, dt);
    this.anim.update(dt);
    if (s.t >= s.dur) { this.state = 'idle'; this.skill = null; this.vx *= 0.3; }
  }
  usePotion() {
    if (Save.data.potions <= 0 || this.hp >= this.maxHp || this.potionCd > 0 || this.state === 'dead') return;
    Save.data.potions--; Save.save(); this.potionCd = 1.2;
    this.heal(2);
  }
  die() {
    this.state = 'dead'; this.deadT = 0; this.inv = 0;
    Sound.sfx('over');
    Fx.flash('#fff', 0.4); Fx.shake(7, 0.5);
  }
  heal(n, quiet) {
    this.hp = Math.min(this.maxHp, this.hp + n);
    if (quiet) { Fx.text(this.x, this.y - 56, '+', '#ff9aa8'); return; }
    Fx.spawn('radiant-heal', 'appear', this.x, this.y - 28, { add: true, follow: this, oy: -28, speed: 1.1 });
    Sound.sfx('heart');
  }

  draw(ctx) {
    let alpha = 1;
    if (this.inv > 0 && this.state !== 'hit' && this.state !== 'dash' && this.inv < 1.2) alpha = Math.floor(this.inv * 18) % 2 ? 0.35 : 1;
    if (this.state === 'dash') alpha = 0.85;
    if (this.stealthT > 0) alpha = Math.min(alpha, 0.6);
    for (const t of this.trail) {                                  // 대쉬 잔상
      this.ghost.key = t.key; this.ghost.t = (t.frame + 0.01) / this.ghost.def.fps;
      this.ghost.draw(ctx, t.x, t.y, t.dir, { alpha: Math.max(0, t.life / 0.28) * 0.5, tint: '#9ec8ff', tintA: 0.85, noOutline: true });
    }
    // 발 밑 그림자
    const sy = this.grounded ? this.y : this.shadowY();
    Fx.shadow(ctx, this.x, sy, 26 - Math.min(10, (sy - this.y) * 0.1), 0.9);
    this.anim.draw(ctx, this.x, this.y, this.dir, { flash: this.flashT > 0, alpha });
    if (this.guarding || this.guardFlash > 0) this.drawShield(ctx);
    if (this.aegisT > 0) this.drawAegis(ctx);
  }
  drawShield(ctx) {                    // 방패: 외곽선 · 3단 음영 · 테두리 하이라이트 · 금 장식
    const x = Math.round(this.x + this.dir * 13), y = Math.round(this.y - 24), flash = this.guardFlash > 0;
    const body = shade(this.job.color, 0.75), hi = shade(this.job.color, 1.25), dk = shade(this.job.color, 0.5);
    for (let r = 0; r < 26; r++) {
      const hw = r < 16 ? 5 : Math.max(1, 5 - Math.round((r - 15) * 0.5)), yy = y - 14 + r;
      ctx.fillStyle = '#08050f'; ctx.fillRect(x - hw - 1, yy, hw * 2 + 2, 1);
      ctx.fillStyle = flash ? '#fff' : body; ctx.fillRect(x - hw, yy, hw * 2, 1);
      ctx.fillStyle = flash ? '#fff' : hi; ctx.fillRect(x - hw, yy, Math.max(1, Math.ceil(hw * 0.7)), 1);
      ctx.fillStyle = flash ? '#dfe8ff' : dk; ctx.fillRect(x + hw - 2, yy, Math.min(2, hw), 1);
    }
    ctx.fillStyle = '#08050f'; ctx.fillRect(x - 1, y + 12, 3, 1);
    ctx.fillStyle = flash ? '#fff' : shade(this.job.color, 1.5); ctx.fillRect(x - 5, y - 14, 10, 1);
    ctx.fillStyle = '#f2c869'; ctx.fillRect(x - 1, y - 6, 3, 4); ctx.fillRect(x, y - 8, 1, 8); ctx.fillStyle = '#fff2cf'; ctx.fillRect(x - 1, y - 6, 1, 1); ctx.fillRect(x, y - 8, 1, 1);
    ctx.fillStyle = '#a87a28'; ctx.fillRect(x + 1, y - 4, 1, 2);
    if (flash) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      Pix.drawGlow(ctx, x, y, 28, 'rgb(180,220,255)', 0.8, 0.9);
      ctx.restore();
    }
  }
  drawAegis(ctx) {                      // 빛의 방패막: 도트로 찍은 고리 + 체크무늬 속 빛
    const t = performance.now() / 1000, x = Math.round(this.x), y = Math.round(this.y - 26), r = Math.round(36 + Math.sin(t * 8) * 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    Pix.drawGlow(ctx, x, y, r, 'rgb(255,233,160)', 0.45, 0.45);
    const n = 64;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, bright = Math.sin(a - t * 2.5) > 0.55;
      ctx.fillStyle = bright ? '#ffffff' : (i % 2 ? '#ffe9a0' : '#d8b860');
      ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, bright ? 2 : 1, bright ? 2 : 1);
    }
    ctx.restore();
  }
  shadowY() {
    for (const p of Game.room.platforms) if (this.x > p.x && this.x < p.x + p.w && this.y <= p.y) return p.y;
    return FLOOR;
  }
}

// ───────────────────────── 적 공통 ─────────────────────────
class Enemy {
  constructor(x) {
    this.x = x; this.y = FLOOR; this.vx = 0; this.vy = 0; this.dir = -1;
    this.t = 0; this.cd = 0; this.flashT = 0; this.alpha = 1;
    this.remove = false; this.hp = 1; this.state = 'spawn';
    this.hitW = 16; this.hitH = 40; this.solid = true; this.elite = false;
    this.burnT = 0; this.burnDps = 0; this.burnAcc = 0; this.stunT = 0; this.rangedHit = false; this.reflectedT = 0;
  }
  get box() { return { x: this.x - this.hitW / 2, y: this.y - this.hitH, w: this.hitW, h: this.hitH }; }
  get alive() { return this.state !== 'dying' && this.state !== 'spawn'; }
  faceTo(p) { this.dir = p.x >= this.x ? 1 : -1; }
  move(dt) {
    const room = Game.room;
    this.x = clamp(this.x + this.vx * dt, room.minX + 6, room.maxX - 6);
    this.vy = Math.min(this.vy + GRAV * dt, 430);
    this.y += this.vy * dt;
    if (this.y >= FLOOR) { this.y = FLOOR; this.vy = 0; }
  }
  get airborne() { return this.y < FLOOR - 0.5; }
  shadow(ctx) { Fx.shadow(ctx, this.x, FLOOR, 24, 0.9); }
  ignite(dps, t) { this.burnT = Math.max(this.burnT, t); this.burnDps = Math.max(this.burnDps, dps); }
  stun(t) {
    this.stunT = Math.max(this.stunT, this.elite ? t * 0.4 : t);
    Fx.burst(this.x, this.y - this.hitH - 4, 6, { min: 20, max: 60, color: ['#ffe9a0', '#9ec8ff'], life: 0.5, add: true, grav: 0 });
  }
  // 불에 타는 피해 (소리·멈칫 없이 조용히)
  applyDot(d) {
    if (!this.alive) return;
    this.hp -= d; this.flashT = 0.06;
    Fx.text(this.x + rand(-6, 6), this.y - this.hitH - 10, d, '#ff9a3c');
    if (this.hp <= 0) this.die({ dir: 1, dmg: d });
  }
  touch(dmg) {
    const p = Game.player;
    if (p.inv <= 0 && p.state !== 'dead' && overlap(this.box, p.box)) p.hurt(dmg, this.x, this);
  }
}

// ───────────────────────── 누더기 해골 ─────────────────────────
class RagSkeleton extends Enemy {
  constructor(x) {
    super(x);
    this.kind = 'rag';
    this.hp = 2; this.speed = rand(44, 58);
    this.anim = new Anim('clothed-skeleton'); this.anim.play('appear');
    this.hitW = 18; this.hitH = 42;
    this.cd = rand(0.3, 0.9);
    Sound.sfx('rise');
    for (let i = 0; i < 10; i++) Fx.burst(x + rand(-8, 8), FLOOR, 1, { angle: -Math.PI / 2, spread: 0.9, min: 20, max: 70, grav: 200, life: 0.5, color: ['#4d4668', '#2c2750', '#b9b4d6'], size: 2 });
  }
  update(dt) {
    const p = Game.player;
    this.t += dt; this.cd -= dt; this.flashT = Math.max(0, this.flashT - dt);
    switch (this.state) {
      case 'spawn':
        this.anim.play('appear'); this.anim.update(dt);
        if (this.anim.done) { this.state = 'walk'; this.t = 0; }
        break;
      case 'walk':
        this.faceTo(p);
        this.vx = this.dir * this.speed;
        this.anim.play('walk'); this.anim.update(dt);
        if (this.cd <= 0 && Math.abs(p.x - this.x) < 38 && Math.abs(p.y - this.y) < 26 && p.state !== 'dead') { this.state = 'wind'; this.t = 0; this.vx = 0; }
        this.touch(1);
        break;
      case 'wind':                             // 덮치기 전 잠깐 웅크려요 (붉게 번쩍)
        this.vx = 0; this.faceTo(p); this.anim.play('walk', { speed: 0 });
        if (this.t >= 0.4) { this.state = 'lunge'; this.t = 0; this.vx = this.dir * 200; this.vy = -90; Sound.sfx('swing'); }
        break;
      case 'lunge':
        this.anim.play('walk', { speed: 2.2 }); this.anim.update(dt);
        this.touch(1);
        if (this.t >= 0.24) { this.state = 'recover'; this.t = 0; this.cd = 1.1; }
        break;
      case 'recover':
        this.vx = approach(this.vx, 0, 700 * dt);
        this.anim.play('walk', { speed: 0 });
        if (this.t >= 0.5) { this.state = 'walk'; this.t = 0; }
        break;
      case 'hit':
        this.vx = approach(this.vx, 0, 500 * dt);
        this.anim.play('walk', { speed: 0 });
        if (this.t >= 0.28) { this.state = 'walk'; this.t = 0; this.cd = Math.max(this.cd, 0.4); }
        break;
    }
    this.move(dt);
  }
  takeHit(h) {
    if (this.state === 'spawn' || this.state === 'dying') return 'ignored';
    this.hp -= h.dmg;
    this.flashT = 0.09;
    Sound.sfx(h.combo === 2 ? 'hit2' : 'hit');
    Fx.burst(this.x, this.y - 24, 9, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.9, min: 50, max: 150, up: 30, color: ['#e9e3cf', '#bdb7a0', '#fff'], life: 0.35 });
    Fx.text(this.x, this.y - 54, h.dmg, h.crit ? '#ff8a3a' : '#ffe9a0');
    Fx.burst(this.x, this.y - 24, 7, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.55, min: 140, max: 280, color: ['#fff', '#ffe9a0'], streak: true, life: 0.16, grav: 0, add: true });
    if (this.hp <= 0) { this.die(h); return 'hit'; }
    this.state = 'hit'; this.t = 0; this.vx = h.dir * h.kb; this.vy = -h.lift;
    return 'hit';
  }
  die(h) {
    this.state = 'dying'; this.remove = true;
    Sound.sfx('die');
    Fx.spawn('enemy-death-burst', 'explode', this.x, this.y - 26, { add: true, speed: 1.2 });
    Fx.burst(this.x, this.y - 24, 18, { angle: h.dir > 0 ? 0 : Math.PI, spread: 1.3, min: 60, max: 190, up: 60, color: ['#e9e3cf', '#bdb7a0', '#fff', '#c0202a'], life: 0.55, bounce: true });
    Fx.hitstop(0.09); Fx.shake(3.5, 0.2);
    Game.onKill(this);
  }
  draw(ctx) {
    this.shadow(ctx);
    const wind = this.state === 'wind';
    this.anim.draw(ctx, this.x, this.y, this.dir, {
      flash: this.flashT > 0,
      tint: wind ? '#ff2a2a' : null, tintA: wind ? 0.25 + 0.3 * Math.abs(Math.sin(this.t * 24)) : 0
    });
  }
}

// ───────────────────────── 방패 해골 ─────────────────────────
class ShieldSkeleton extends Enemy {
  constructor(x) {
    super(x);
    this.kind = 'shield';
    this.hp = 5; this.speed = 30; this.guard = 0; this.guardDownT = 0; this.stunT = 0;
    this.anim = new Anim('shield-skeleton'); this.anim.play('idle');
    this.hitW = 22; this.hitH = 48;
    this.dealt = false; this.cd = rand(0.4, 1);
    this.alpha = 0;
    // 어둠의 화살이 떨어지고, 맞은 자리에서 해골이 솟아나요
    Fx.spawn('dark-bolt', 'strike', x, FLOOR, { anchor: 'feet', cx: 32, fy: 83, speed: 1.5, add: true });
    Sound.sfx('bolt');
    this.waitT = 0.3;
  }
  get guardUp() { return (this.state === 'walk' || this.state === 'idle' || this.state === 'recover') && this.guardDownT <= 0; }
  update(dt) {
    const p = Game.player;
    this.t += dt; this.cd -= dt; this.flashT = Math.max(0, this.flashT - dt);
    this.guardDownT = Math.max(0, this.guardDownT - dt);
    switch (this.state) {
      case 'spawn':
        this.waitT -= dt;
        if (this.waitT <= 0) {
          this.state = 'walk'; this.t = 0; this.alpha = 1; this.flashT = 0.2;
          Fx.shake(3, 0.2); Fx.flash('#a070ff', 0.18);
          Fx.burst(this.x, this.y - 20, 16, { min: 30, max: 120, up: 40, color: ['#c9a0ff', '#7a3cff', '#fff'], life: 0.5, add: true });
        }
        return;
      case 'walk': {
        this.faceTo(p);
        const dx = Math.abs(p.x - this.x);
        this.vx = dx > 40 ? this.dir * this.speed : 0;
        this.anim.play(dx > 40 ? 'walk' : 'idle'); this.anim.update(dt);
        if (dx < 52 && Math.abs(p.y - this.y) < 30 && this.cd <= 0 && p.state !== 'dead') {
          this.state = 'attack'; this.t = 0; this.dealt = false; this.vx = 0; this.anim.play('attack', { restart: true });
        }
        this.touch(1);
        break;
      }
      case 'attack': {
        this.anim.update(dt);
        const f = this.anim.frame;
        this.vx = f >= 4 && f <= 6 ? this.dir * 60 : 0;
        if (f >= 5 && f <= 7 && !this.dealt) {
          const b = { x: this.dir > 0 ? this.x : this.x - 52, y: this.y - 46, w: 52, h: 46 };
          if (overlap(b, p.box) && p.inv <= 0) { this.dealt = true; p.hurt(1, this.x, this); }
        }
        if (this.anim.done) { this.state = 'recover'; this.t = 0; this.cd = rand(0.8, 1.5); this.guardDownT = 0.4; this.anim.play('idle'); }
        break;
      }
      case 'recover':
        this.vx = approach(this.vx, 0, 400 * dt);
        this.faceTo(p);
        this.anim.play('idle'); this.anim.update(dt);
        if (this.t >= 0.55) { this.state = 'walk'; this.t = 0; }
        break;
      case 'hit':
        this.vx = approach(this.vx, 0, 500 * dt);
        this.anim.update(dt);
        if (this.t >= 0.3) { this.state = 'walk'; this.t = 0; }
        break;
      case 'stun':                             // 방패가 깨져서 틈이 생겨요
        this.vx = approach(this.vx, 0, 500 * dt);
        this.stunT -= dt;
        this.anim.update(dt);
        if (this.stunT <= 0) { this.state = 'walk'; this.t = 0; this.guard = 0; this.cd = 0.3; }
        break;
      case 'dying':
        this.vx = approach(this.vx, 0, 400 * dt);
        this.anim.update(dt);
        if (this.anim.done && !this.puff) {
          this.puff = true;
          Fx.spawn('enemy-death-burst', 'explode', this.x, this.y - 22, { add: true, speed: 1.2 });
          Sound.sfx('die');
          Fx.shake(2.5, 0.15);
        }
        if (this.puff) { this.alpha -= dt * 3; if (this.alpha <= 0) this.remove = true; }
        break;
    }
    this.move(dt);
  }
  takeHit(h) {
    if (this.state === 'spawn' || this.state === 'dying') return 'ignored';
    const frontal = this.dir === -h.dir;                   // 방패가 맞은 쪽을 보고 있나
    if (frontal && this.guardUp && !h.pierce) {
      this.guard++;
      this.vx = h.dir * 45;
      Sound.sfx('block');
      Fx.burst(this.x + this.dir * 14, this.y - 26, 10, { angle: h.dir > 0 ? Math.PI : 0, spread: 1.1, min: 80, max: 220, color: ['#fff', '#ffd878', '#9ec8ff'], life: 0.22, add: true, streak: true, grav: 0 });
      Fx.text(this.x + this.dir * 10, this.y - 56, 0, '#9ec8ff');
      if (this.guard >= 3) {
        this.state = 'stun'; this.stunT = 1.5; this.t = 0;
        this.anim.play('hit', { restart: true, speed: 0.4 });
        Sound.sfx('guardbreak'); Fx.hitstop(0.12); Fx.shake(4, 0.25); Fx.flash('#fff', 0.15);
        Fx.burst(this.x + this.dir * 12, this.y - 26, 18, { min: 60, max: 180, color: ['#9ec8ff', '#fff', '#6f8fe0'], life: 0.45, add: true });
        Fx.text(this.x, this.y - 66, '!', '#9ec8ff');
      }
      return 'block';
    }
    // 틈이 있을 때(뒤, 공격 중, 방패 깨짐)는 그대로 들어가요
    this.hp -= h.dmg * (this.state === 'stun' ? 2 : 1);
    this.flashT = 0.09;
    Sound.sfx(h.combo === 2 ? 'hit2' : 'hit');
    Fx.burst(this.x, this.y - 26, 10, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.9, min: 50, max: 150, up: 30, color: ['#e9e3cf', '#bdb7a0', '#fff'], life: 0.35 });
    Fx.text(this.x, this.y - 58, h.dmg * (this.state === 'stun' ? 2 : 1), h.crit ? '#ff8a3a' : '#ffe9a0');
    Fx.burst(this.x, this.y - 26, 7, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.55, min: 140, max: 280, color: ['#fff', '#ffe9a0'], streak: true, life: 0.16, grav: 0, add: true });
    if (this.hp <= 0) { this.die(h); return 'hit'; }
    if (this.state !== 'stun') { this.state = 'hit'; this.t = 0; this.vx = h.dir * h.kb * 0.5; this.anim.play('hit', { restart: true }); }
    return 'hit';
  }
  die(h) {
    this.state = 'dying'; this.vx = h.dir * 90; this.vy = -90;
    this.anim.play('death', { restart: true });
    Fx.burst(this.x, this.y - 26, 18, { angle: h.dir > 0 ? 0 : Math.PI, spread: 1.3, min: 60, max: 190, up: 60, color: ['#e9e3cf', '#bdb7a0', '#fff', '#c0202a'], life: 0.55, bounce: true });
    Fx.hitstop(0.1); Fx.shake(4, 0.22);
    Game.onKill(this);
  }
  draw(ctx) {
    if (this.alpha <= 0) return;
    if (this.state !== 'spawn') this.shadow(ctx);
    if (this.state === 'spawn') return;
    const tintA = this.state === 'stun' ? 0.25 + 0.2 * Math.sin(this.t * 20) : (this.state === 'attack' && this.anim.frame < 4 ? 0.2 : 0);
    this.anim.draw(ctx, this.x, this.y, this.dir, { flash: this.flashT > 0, alpha: this.alpha, tint: tintA ? (this.state === 'stun' ? '#9ec8ff' : '#ff2a2a') : null, tintA });
  }
}

// ───────────────────────── 떨어지는 물건 ─────────────────────────
class Pickup {
  constructor(kind, x, y) {
    this.kind = kind; this.x = x; this.y = y;
    this.vx = rand(-70, 70); this.vy = rand(-190, -120);
    const id = kind === 'coin' ? 'dungeon-coin' : kind === 'gem' ? 'forest-gem' : 'small-heart';
    this.anim = new Anim(id); this.anim.play(kind === 'heart' ? 'idle' : 'spin');
    this.anim.t = Math.random();
    this.t = 0; this.life = kind === 'heart' ? 22 : 14; this.remove = false;
  }
  update(dt) {
    const room = Game.room, p = Game.player;
    this.t += dt; this.life -= dt;
    if (this.life <= 0) { this.remove = true; return; }
    this.anim.update(dt);
    const dx = p.x - this.x, dy = p.cy - this.y, d = Math.hypot(dx, dy);
    const magnet = p.state !== 'dead' && this.t > 0.45 && d < 64;
    if (magnet) {
      const k = (1 - d / 64) * 900 + 260;
      this.vx += (dx / d) * k * dt; this.vy += (dy / d) * k * dt;
      this.vx *= 0.92; this.vy *= 0.92;
    } else this.vy += 700 * dt;
    const prev = this.y;
    this.x = clamp(this.x + this.vx * dt, room.minX, room.maxX);
    this.y += this.vy * dt;
    if (!magnet && this.vy >= 0) {
      const s = room.surfaceAt(this.x, prev, this.y);
      if (s !== null) {
        this.y = s;
        if (this.vy > 90) this.vy = -this.vy * 0.45; else this.vy = 0;
        this.vx *= 0.7;
      }
    }
    if (d < 12 && this.t > 0.2 && p.state !== 'dead') this.collect();
  }
  collect() {
    this.remove = true;
    const p = Game.player;
    if (this.kind === 'heart') {
      if (p.hp >= p.maxHp) { Game.addCoins(3); Fx.text(this.x, this.y - 14, '+3', '#ffe27a'); Sound.sfx('coin'); }
      else p.heal(1);
    } else if (this.kind === 'coin') { Game.addCoins(1); Sound.sfx('coin'); }
    else { Game.stats.gems += 1; Game.addCoins(5); Sound.sfx('gem'); Fx.text(this.x, this.y - 14, '+5', '#ff8ad8'); }
    Fx.spawn('item-collected', 'collect', this.x, this.y, { add: true, scale: 1 });
    Game.onPickup(this);
  }
  glow() {
    return this.kind === 'coin' ? 'rgba(255,210,90,A)' : this.kind === 'gem' ? 'rgba(255,100,210,A)' : 'rgba(255,90,110,A)';
  }
  draw(ctx) {
    if (this.life < 3 && Math.floor(this.life * 8) % 2) return;
    const d = this.anim.def;
    const bob = this.kind === 'heart' ? Math.round(Math.sin(this.t * 4) * 1.5) : 0;
    let sy = FLOOR;
    for (const p of Game.room.platforms) if (this.x > p.x && this.x < p.x + p.w && this.y <= p.y + 1) sy = Math.min(sy, p.y);
    Fx.shadow(ctx, this.x, sy, 8, 0.8);
    this.anim.draw(ctx, this.x, this.y + bob, 0, { cx: d.fw / 2, fy: d.fh });
  }
}
