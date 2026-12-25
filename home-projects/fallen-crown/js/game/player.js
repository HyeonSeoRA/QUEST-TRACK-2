'use strict';
// 플레이어 기사 — 체력과 기력, 구르기 무적, 무기별 공격, 방어와 패링, 물약, 치명타
const D2R = Math.PI / 180;
const ROLL_T = 24, ROLL_IF = 13;
const PK = 1.4;   // 공격 범위 배율 (그림 크기에 맞춤)
const TK = 1.6;   // 휘두른 자국 크기 배율

class Player {
  constructor(W) {
    this.W = W;
    const S = Save.d.stats;
    this.wid = Save.d.weapon in WEAPONS ? Save.d.weapon : 'longsword';
    this.wpn = WEAPONS[this.wid];
    this.maxHp = Math.round(420 + (S.vit - 10) * 32);
    this.maxSt = Math.round(95 + (S.end - 10) * 4);
    this.hp = this.maxHp; this.hpLag = this.hp; this.st = this.maxSt; this.stDelay = 0;
    this.maxFlasks = Save.d.flasks; this.flasks = this.maxFlasks;
    this.atkMul = 1 + (S.str - 10) * 0.035 * this.wpn.sS + (S.dex - 10) * 0.035 * this.wpn.sD;
    // 직업
    this.cls = curClass(); this.C = CLASSES[this.cls]; this.spr = this.C.spr;
    this.maxHp = Math.round(this.maxHp * this.C.hp); this.maxSt = Math.round(this.maxSt * this.C.st);
    this.cskillCD = 0; this.wardT = 0;
    // 유물 효과
    this.rel = {};
    for (const id of Save.d.equip || []) if (RELICS[id]) this.rel[id] = true;
    const RL = this.rel;
    if (RL.ember_heart) this.maxHp = Math.round(this.maxHp * 1.15);
    if (RL.crown_ash) this.maxFlasks += 1;
    if (RL.whetstone) this.atkMul *= 1.12;
    this.rollMul = (this.wpn.rollMul || 1) * (RL.feather ? 0.65 : 1);
    this.rollIF = ROLL_IF + (RL.feather ? 3 : 0);
    this.parryBonus = RL.mirror ? 5 : 0;
    this.spdMul = (RL.iron_will ? 0.92 : 1) * this.C.spd;
    if (this.cls === 'huntress') this.rollMul *= 0.75;
    this.hp = this.maxHp; this.hpLag = this.hp; this.flasks = this.maxFlasks;
    // 완벽 회피, 반격 기회, 등급 계산용 기록
    this.pdCool = 0; this.counterT = 0; this.hitsTaken = 0; this.flasksUsed = 0;
    this.x = 160; this.y = CFG.GROUND; this.vx = 0; this.vy = 0; this.face = 1; this.onGround = true;
    this.state = 'move'; this.t = 0; this.iframes = 0;
    this.move = null; this.moveT = 0; this.moveTag = ''; this.combo = 0; this.chargeLv = 0; this.hitIdx = 0;
    this.hitSet = new Set(); this.trail = [];
    this.flash = 0; this.dead = false; this.healing = 0; this.healAmt = 0;
    this.guardT = 0; this.guardOff = 99; this.runT = 0; this.coyote = 0; this.hurtDur = 20;
    this.blockT = 0; this.capeV = 0;
    this.anim = new Anim(this.spr); this.ghosts = []; this.atkSheet = 'attack1';
    this.look = {
      col: { dark: '#343846', mid: '#636a80', light: '#a4acc2', boot: '#241c22', cloth: ['#5a1820', '#8a2a32'] },
      cape: true, capeCol: ['#36101a', '#561a26'], capeLen: 14, helm: 'knight', plume: '#9a2030',
      eye: '#ffb050', shield: this.wpn.shield, weapon: this.wpn.look, dual: this.wpn.dual, belt: '#c8a050',
    };
  }
  get cx() { return this.x; }
  hurtbox() {
    if (this.state === 'down' || this.state === 'dead') return { x: this.x - 16, y: this.y - 12, w: 32, h: 12 };
    if (this.state === 'roll') return { x: this.x - 9, y: this.y - 22, w: 18, h: 22 };
    return { x: this.x - 8, y: this.y - 40, w: 16, h: 40 };
  }
  box(b) {
    const x = b[0] * PK, y = b[1] * PK, w = b[2] * PK, h = b[3] * PK;
    return this.face > 0 ? { x: this.x + x, y: this.y + y, w, h } : { x: this.x - x - w, y: this.y + y, w, h };
  }
  busy() { return !['move', 'guard'].includes(this.state); }

  update() {
    const W = this.W;
    this.t++;
    if (this.flash > 0) this.flash -= 0.15;
    if (this.iframes > 0) this.iframes--;
    if (this.blockT > 0) this.blockT--;
    if (this.pdCool > 0) this.pdCool--;
    if (this.cskillCD > 0) this.cskillCD--;
    if (this.wardT > 0) this.wardT--;
    if (this.counterT > 0) { this.counterT--; if (this.counterT % 4 === 0) FX.add({ x: this.x + U.rand(-8, 8), y: this.y - U.rand(4, 40), vy: -0.8, life: 18, s: 2, col: '#c8e8ff', col2: '#4a6aff', glow: true, ground: false }); }
    if (this.state !== 'guard') this.guardOff++;
    // 기력 회복
    if (this.stDelay > 0) this.stDelay--;
    else if (!['roll', 'attack', 'charge'].includes(this.state)) {
      const rate = (this.state === 'guard' ? 0.4 : this.state === 'heal' ? 0.5 : 1.2) * (this.rel.frost_fang ? 1.25 : 1);
      this.st = Math.min(this.maxSt, this.st + rate);
    }
    this.hpLag = this.hpLag > this.hp ? Math.max(this.hp, this.hpLag - 1.2) : this.hp;
    if (this.healing > 0) { this.hp = Math.min(this.maxHp, this.hp + this.healAmt / 20); this.healing--; }

    if (W.inputLocked && this.state === 'move') this.idleLocked();
    else this['st_' + this.state]();

    // 물리
    if (!this.onGround || this.vy < 0) {
      this.vy += CFG.GRAV;
      if (this.state === 'attack' && this.moveTag === 'air') this.vy = Math.min(this.vy, 5);
    }
    this.x += this.vx; this.y += this.vy;
    if (this.y >= CFG.GROUND) {
      if (!this.onGround) {
        this.onGround = true;
        if (this.vy > 2) { Snd.land(); FX.dust(this.x, CFG.GROUND, 4); }
        if (this.state === 'attack' && this.moveTag === 'air' && this.moveT > this.move.s) this.endMove(6);
      }
      this.y = CFG.GROUND; this.vy = 0;
    } else this.onGround = false;
    this.x = U.clamp(this.x, 12, W.arena.w - 12);
    for (const tr of this.trail) tr.age++;
    while (this.trail.length && this.trail[0].age > 6) this.trail.shift();
    this.capeV = U.lerp(this.capeV, U.clamp(Math.abs(this.vx) / 3 + (this.vy < 0 ? 0.3 : 0), 0, 1), 0.15);
    this.updateAnim();
  }
  idleLocked() { this.vx = U.approach(this.vx, 0, 0.3); }

  // ───── 상태별 행동 ─────
  tryActions(dir) {
    const W = this.W;
    if (Input.buffered('roll', 6) && this.st > 0 && this.onGround) { Input.consume('roll'); return this.startRoll(dir || this.face); }
    if (Input.buffered('jump', 6) && this.coyote > 0 && this.st > 0) {
      Input.consume('jump');
      this.vy = -7.9; this.onGround = false; this.coyote = 0; this.st -= 8; this.stDelay = 30;
      Snd.jump(); FX.dust(this.x, CFG.GROUND, 3);
      return true;
    }
    if (Input.buffered('light', 8) && this.st > 0) {
      Input.consume('light');
      if (!this.onGround) return this.startMove(this.wpn.air, 'air');
      const tg = this.critTarget();
      if (tg) return this.startCrit(tg);
      this.combo = 0;
      return this.startMove(this.wpn.light[0], 'light');
    }
    if (Input.pressed('heavy') && this.st > 0 && this.onGround) {
      Input.consume('heavy');
      if (this.wpn.heavy.charge) { this.state = 'charge'; this.t = 0; this.chargeLv = 0; return true; }
      return this.startMove(this.wpn.heavy, 'heavy');
    }
    if (Input.buffered('skill', 8) && this.st > 0 && this.onGround) { Input.consume('skill'); return this.startMove(this.wpn.skill, 'skill'); }
    if (Input.buffered('cls', 8) && this.onGround) {
      Input.consume('cls');
      if (this.cskillCD > 0) { Snd.no(); FX.text(this.x, this.y - 50, '아직 준비 안 됨', '#a8a0a0', 9, 30); }
      else return this.useClassSkill();
    }
    if (Input.buffered('heal', 8) && this.onGround) {
      Input.consume('heal');
      if (this.flasks > 0) return this.startHeal();
      Snd.no(); FX.text(this.x, this.y - 34, '물약이 없어요', '#c8a0a0', 9, 40);
    }
    if (Input.down('guard') && this.onGround) return this.startGuard();
    return false;
  }
  st_move() {
    let dir = 0;
    if (Input.down('left')) dir -= 1;
    if (Input.down('right')) dir += 1;
    const spd = 2.15 * this.spdMul, acc = this.onGround ? 0.5 : 0.28;
    if (dir) { this.vx = U.approach(this.vx, dir * spd, acc); this.face = dir; } else this.vx = U.approach(this.vx, 0, acc);
    this.coyote = this.onGround ? 6 : this.coyote - 1;
    if (Math.abs(this.vx) > 0.4 && this.onGround) { this.runT++; if (this.runT % 14 === 0) Snd.step(); } else this.runT = 0;
    this.tryActions(dir);
  }
  // 직업 기술 (Q)
  useClassSkill() {
    const sk = this.C.skill;
    this.cskillCD = sk.cd;
    FX.text(this.x, this.y - 58, sk.name, this.C.col, 12, 50);
    if (sk.kind === 'ward') {
      this.wardT = 240;
      Snd.block(); Snd.glint();
      FX.ring(this.x, this.y - 22, 6, 44, '#c8d8ff', 20, 2);
      return true;
    }
    return this.startMove(sk.move, 'cls');
  }
  startRoll(dir) {
    this.state = 'roll'; this.t = 0; this.face = dir;
    this.st -= 22 * this.rollMul; this.stDelay = 36;
    this.iframes = this.rollIF;
    Snd.roll(); FX.dust(this.x, CFG.GROUND, 4);
    return true;
  }
  st_roll() {
    const t = this.t;
    this.vx = this.face * (t < 15 ? 4.4 : t < 20 ? 2.1 : 0.8);
    if (t % 3 === 0) this.ghosts.push({ x: this.x, y: this.y, f: this.anim.frame, face: this.face, a: 0.45 });
    if (t % 6 === 0) FX.dust(this.x - this.face * 4, CFG.GROUND, 1, '#5a4a4a', 0.6);
    if (t >= 17 && Input.buffered('light', 6) && this.st > 0) { Input.consume('light'); this.combo = 0; return this.startMove(this.wpn.light[0], 'light'); }
    if (t >= ROLL_T) { this.state = 'move'; this.t = 0; }
  }
  startMove(m, tag) {
    const W = this.W;
    this.state = 'attack'; this.move = m; this.moveT = 0; this.moveTag = tag;
    this.hitSet.clear(); this.hitIdx = 0; this.trail.length = 0;
    this.st -= m.stam; this.stDelay = 40;
    const tg = W.nearestTarget(this.x);
    if (tg && Math.abs(tg.x - this.x) < 220 && tag !== 'air') this.face = Math.sign(tg.x - this.x) || this.face;
    if (tag !== 'air') this.vx *= 0.3;
    if (tag !== 'heavy') this.chargeLv = 0;
    this.atkSheet = this.sheetFor(m, tag);
    const hit = this.hitFrame(this.atkSheet);
    this.anim.spanTo(this.atkSheet, 0, hit - 1, m.s);
    return true;
  }
  endMove(rec) { this.state = 'move'; this.t = 0; this.move = null; }
  // 반격 기회(완벽 회피 뒤) 와 피의 약병 효과
  dmgBuff() { return (this.counterT > 0 ? 1.3 : 1) * (this.rel.blood_vial && this.hp < this.maxHp * 0.3 ? 1.35 : 1); }
  dmgOf(m) { return Math.round(this.wpn.atk * m.dmg * this.atkMul * this.dmgBuff() * (this.cls === 'wizard' && this.wid === 'staff' ? 1.25 : 1) * (1 + this.chargeLv * 0.6) * U.rand(0.95, 1.05)); }
  hitInfo(m, mul = 1) {
    return { dmg: Math.round(this.dmgOf(m) * mul), poise: m.poise * (1 + this.chargeLv * 0.5), heavy: m.heavy || 0, leech: (this.wpn.leech || 0) + (this.rel.frost_fang ? 2 : 0), fire: m.fire };
  }
  st_attack() {
    const W = this.W, m = this.move;
    this.moveT++;
    const t = this.moveT, s = m.s, a = m.a, r = m.r;
    if (t === s) {
      Snd.swing(m.heavy || 0);
      if (m.lunge) this.vx = this.face * m.lunge * 1.35;
      this.release(m);
      const sh = this.atkSheet, hf = this.hitFrame(sh), last = SPR[this.spr].anims[sh].frames - 1;
      if (m.anim === 'spin' || m.anim === 'frenzy') this.anim.spanTo(sh, hf, last, m.a);
      else this.anim.spanTo(sh, hf, last, m.a + Math.round(m.r * 0.7));
    }
    if ((m.anim === 'dash') && t >= s && t < s + a) {
      this.vx = this.face * m.lunge * 1.35;
      if (t % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, f: this.anim.frame, face: this.face, a: 0.5, sheet: this.atkSheet });
      if (t % 2 === 0) FX.add({ x: this.x, y: this.y - 20, life: 10, s: 3, col: '#8a8aff', col2: '#2a2a4a', glow: true, ground: false });
    }
    if (m.iframes && t >= s && t < s + a) this.iframes = Math.max(this.iframes, 2);
    if (this.onGround && !(m.anim === 'dash' && t >= s && t < s + a)) this.vx *= 0.84;
    if (t < s && this.onGround && m.anim !== 'dash') this.vx *= 0.8;
    // 공격 판정
    if (t >= s && t < s + a && m.box) {
      const hits = m.hits || 1;
      if (hits > 1) {
        const idx = Math.min(hits - 1, Math.floor((t - s) / (a / hits)));
        if (idx !== this.hitIdx) {
          this.hitIdx = idx; this.hitSet.clear();
          if (m.anim === 'spin' || m.anim === 'frenzy') { const sh = idx % 2 ? 'attack2' : 'attack1'; this.atkSheet = sh; this.anim.spanTo(sh, 1, SPR[this.spr].anims[sh].frames - 2, Math.ceil(a / hits)); Snd.swing(m.heavy || 0); }
        }
      }
      W.hitTargets(this.box(m.box), this.hitInfo(m), this, this.hitSet);
      if (m.fire && t % 2 === 0) FX.embers(this.x + U.rand(-30, 30), this.y - U.rand(4, 30), 2, '#ffc060', '#ff3010', 3);
    }
    // 휘두른 자국 기록
    if (t >= s - 1 && t <= s + a && m.anim !== 'cast') {
      const p = this.computePose();
      this.trail.push({ hx: p.hand.x, hy: p.hand.y, ang: p.wAng, face: this.face, x: this.x, y: this.y, age: 0 });
    }
    // 연계 (다음 공격, 구르기 취소)
    const total = s + a + r;
    if (t >= s + a - 1 && this.onGround && this.st > 0) {
      if (this.moveTag === 'light' && Input.buffered('light', 10)) {
        Input.consume('light');
        this.combo = (this.combo + 1) % this.wpn.light.length;
        return this.startMove(this.wpn.light[this.combo], 'light');
      }
      if ((this.moveTag === 'light') && Input.buffered('heavy', 8) && t >= s + a + 2) {
        Input.consume('heavy');
        if (this.wpn.heavy.charge) { this.state = 'charge'; this.t = 0; this.chargeLv = 0; return; }
        return this.startMove(this.wpn.heavy, 'heavy');
      }
    }
    if (t >= s + a + 2 && Input.buffered('roll', 8) && this.st > 0 && this.onGround) { Input.consume('roll'); return this.startRoll(Input.down('left') ? -1 : Input.down('right') ? 1 : this.face); }
    if (t >= total) this.endMove();
  }
  // 무기를 휘두르는 순간 나오는 것들 (탄, 불꽃, 기둥, 고리)
  release(m) {
    const W = this.W, f = this.face;
    const info = this.hitInfo(m);
    if (m.anim === 'cast') { Snd.magic(); FX.burst(this.x + f * 14, this.y - 26, 8, this.wpn.trail, 2); }
    if (m.proj) {
      const pr = m.proj, mul = pr.dmgMul || 1;
      W.spawn(new Proj({
        owner: 'player', kind: pr.kind, x: this.x + f * 22, y: this.y - 26, vx: f * pr.spd * 1.3, vy: pr.vy || 0,
        r: pr.r * 1.3, life: pr.life, homing: pr.homing || 0, maxSpd: pr.spd, dmg: Math.round(info.dmg * mul), poise: info.poise,
        noGround: pr.kind === 'crescent', pierce: pr.kind === 'crescent',
      }));
      if (pr.kind === 'crescent') Snd.magic();
    }
    if (m.wave) {
      Snd.fire();
      W.spawn(new Wave({ owner: 'player', kind: m.wave.kind, x: this.x + f * 40, dir: f, spd: m.wave.spd * 1.3, h: m.wave.h * 1.4, life: m.wave.life, dmg: Math.round(info.dmg * m.wave.dmg), poise: 10 }));
    }
    if (m.ring) {
      R.shake(5); Snd.boom(0.8);
      W.spawn(new Blast({ owner: 'player', kind: 'shock', x: this.x + f * 36, y: this.y - 6, r: m.ring.r * 1.4, delay: 0, dmg: Math.round(info.dmg * m.ring.dmg), poise: 20 }));
      FX.debris(this.x + f * 26, this.y, 8, '#5a4a40', 3);
    }
    if (m.soundRing) {
      Snd.bell(220, 0.4); R.shake(6);
      W.spawn(new Ring({ owner: 'player', kind: 'light', x: this.x + f * 28, y: this.y - 14, r: 6, spd: 4.5, th: 10, maxR: 150, dmg: info.dmg, poise: 40 }));
    }
    if (m.pillars) {
      const P = m.pillars;
      for (let i = 0; i < P.n; i++) {
        let px = this.x + f * (40 + i * P.gap * 1.35);
        if (P.atTarget) { const tg = W.nearestTarget(this.x); px = tg ? tg.x + U.rand(-10, 10) : px; }
        W.spawn(new Pillar({ owner: 'player', kind: P.kind, x: px, w: P.kind === 'light' ? 22 : 24, h: P.kind === 'light' ? 300 : 54, delay: 10 + i * P.delay, dur: 24, dmg: info.dmg, poise: info.poise, atTargetLive: P.atTarget }));
      }
    }
    if (m.holy) {
      Snd.magic(); Snd.heal(); R.flash('#fff0c0', 0.25);
      W.spawn(new Blast({ owner: 'player', kind: 'light', x: this.x, y: this.y - 20, r: 74, delay: 0, dmg: info.dmg, poise: info.poise }));
      this.healing = 20; this.healAmt = this.maxHp * 0.12;
      FX.embers(this.x, this.y - 20, 20, '#fff0b0', '#ffb040', 20);
    }
    if (m.spears) {
      Snd.whoosh();
      for (let i = -1; i <= 1; i++) W.spawn(new Proj({ owner: 'player', kind: 'spear', x: this.x + f * 18, y: this.y - 24 + i * 7, vx: f * 8, vy: i * 0.35, r: 6, life: 70, dmg: info.dmg, poise: info.poise, pierce: true, noGround: true }));
    }
    if (m.meteors) {
      Snd.magic(); Snd.roar(2);
      const tg = W.nearestTarget(this.x), tx = tg ? tg.x : this.x + f * 120;
      for (let i = 0; i < 3; i++) W.spawn(new Faller({ owner: 'player', kind: 'fire', x: tx + (i - 1) * 46, delay: 12 + i * 12, dmg: info.dmg, poise: info.poise, size: 9 }));
    }
    if (m.shake) R.shake(m.shake);
  }
  st_charge() {
    const W = this.W;
    this.vx *= 0.8;
    this.chargeLv = Math.min(1, this.t / 40);
    if (this.t === 40) { Snd.glint(); FX.flare(this.x - this.face * 4, this.y - 34, '#fff6c0', 5); }
    if (this.t > 10 && this.t % 3 === 0) FX.add({ x: this.x + U.rand(-8, 8), y: this.y - U.rand(0, 30), vy: -1, life: 14, col: this.wpn.trail, glow: true, ground: false });
    if (Input.buffered('roll', 4) && this.st > 0) { Input.consume('roll'); this.chargeLv = 0; return this.startRoll(Input.down('left') ? -1 : Input.down('right') ? 1 : this.face); }
    if (!Input.down('heavy') || this.t >= 60) {
      const lv = this.t >= 14 ? this.chargeLv : 0;
      this.startMove(this.wpn.heavy, 'heavy');
      this.chargeLv = lv;
      this.moveT = Math.floor(this.wpn.heavy.s * 0.6);
    }
  }
  startGuard() {
    if (this.wpn.guard.parryOnly) {
      this.state = 'parry'; this.t = 0; this.st -= 6; this.stDelay = 30;
      Snd.swing(0);
      return true;
    }
    this.state = 'guard'; this.guardT = 0;
    this.parryOk = this.guardOff > 24;
    return true;
  }
  st_guard() {
    this.guardT++;
    this.guardOff = 0;
    let dir = 0;
    if (Input.down('left')) dir -= 1;
    if (Input.down('right')) dir += 1;
    this.vx = U.approach(this.vx, dir * 0.6, 0.3);
    const tg = this.W.nearestTarget(this.x);
    if (tg) this.face = Math.sign(tg.x - this.x) || this.face;
    if (!Input.down('guard')) { this.state = 'move'; this.t = 0; return; }
    if (Input.buffered('roll', 6) && this.st > 0) { Input.consume('roll'); return this.startRoll(dir || this.face); }
    if (Input.buffered('light', 8) && this.st > 0) {
      Input.consume('light');
      const c = this.critTarget();
      if (c) return this.startCrit(c);
      this.combo = 0; return this.startMove(this.wpn.light[0], 'light');
    }
    if (Input.buffered('heal', 8) && this.flasks > 0) { Input.consume('heal'); return this.startHeal(); }
  }
  st_parry() {
    this.vx *= 0.8;
    if (this.t >= 24) { this.state = 'move'; this.t = 0; }
  }
  startHeal() {
    this.state = 'heal'; this.t = 0; this.flasks--; this.flasksUsed++;
    Snd.drink();
    return true;
  }
  st_heal() {
    let dir = 0;
    if (Input.down('left')) dir -= 1;
    if (Input.down('right')) dir += 1;
    this.vx = U.approach(this.vx, dir * 0.45, 0.3);
    if (this.t === 22) {
      this.healing = 20; this.healAmt = this.maxHp * (this.rel.crown_ash ? 0.5 : 0.42) * (this.cls === 'paladin' ? 1.15 : 1);
      Snd.heal();
      FX.embers(this.x, this.y - 14, 12, '#ffd080', '#ff8030', 8);
      FX.ring(this.x, this.y - 14, 4, 22, '#ffc060', 18, 1);
    }
    if (this.t >= 46) { this.state = 'move'; this.t = 0; }
  }
  st_hurt() {
    this.vx *= 0.86;
    if (this.t >= this.hurtDur) { this.state = 'move'; this.t = 0; }
  }
  st_down() {
    this.vx *= this.onGround ? 0.85 : 0.98;
    if (this.t > 30 && this.t < 52) this.iframes = Math.max(this.iframes, 2);
    if (this.t >= 26 && Input.buffered('roll', 6) && this.st > 0) { Input.consume('roll'); this.iframes = 0; return this.startRoll(Input.down('left') ? -1 : Input.down('right') ? 1 : this.face); }
    if (this.t >= 54) { this.state = 'move'; this.t = 0; this.iframes = 6; }
  }
  st_crit() {
    const tg = this.critT;
    this.vx = 0;
    if (this.t === 16 && tg) {
      const dmg = Math.round(this.wpn.atk * this.atkMul * this.dmgBuff() * 5 * (this.wpn.critMul || 1) * (this.rel.witch_eye ? 1.5 : 1) * (this.cls === 'samurai' ? 1.3 : 1));
      this.W.critHit(tg, dmg, this);
    }
    if (this.t >= 52) { this.state = 'move'; this.t = 0; this.critT = null; }
  }
  st_dead() { this.vx *= 0.9; }

  critTarget() {
    for (const tg of this.W.targets()) {
      if (tg.stunT > 0 && tg.crittable && !tg.critLock && Math.abs(tg.x - this.x) < (tg.critRange || 60)) return tg;
    }
    return null;
  }
  startCrit(tg) {
    this.state = 'crit'; this.t = 0; this.critT = tg;
    this.face = Math.sign(tg.x - this.x) || this.face;
    this.x = tg.x - this.face * (tg.critDist || 34);
    tg.critStart(this);
    Snd.whoosh();
    return true;
  }

  // ───── 맞았을 때 ─────
  receive(info, src) {
    const W = this.W;
    if (this.dead) return false;
    if (this.iframes > 0 || this.state === 'crit') {
      // 구르기 시작 직후에 피하면 "완벽 회피"
      if (this.state === 'roll' && this.t <= (this.cls === 'duelist' ? 15 : 10) && this.pdCool <= 0 && !info.tick) { this.pdCool = 40; W.onPerfectDodge(this, src); }
      return false;
    }
    const fx = info.x != null ? info.x : src.x;
    const fromRight = fx > this.x;
    const facingSrc = fromRight ? this.face > 0 : this.face < 0;
    const kdir = fromRight ? -1 : 1;
    const g = this.wpn.guard;
    const pw = g.parry + this.parryBonus;
    const inParry = (this.state === 'guard' && this.parryOk && this.guardT <= pw) || (this.state === 'parry' && this.t <= pw);
    if (inParry && facingSrc && info.parry && !info.tick) {
      W.onParry(src, this);
      return true;
    }
    if (this.state === 'guard' && facingSrc && !info.unblockable && g.absorb > 0) {
      const kp = this.cls === 'knight' ? 0.75 : 1;
      this.hp -= info.dmg * (1 - g.absorb) * (W.dmgTaken == null ? 1 : W.dmgTaken) * (this.rel.iron_will ? 0.88 : 1) * kp * (this.wardT > 0 ? 0.5 : 1);
      this.st -= (info.dmg * 0.4 * (1 - g.stab) + 12) * kp; this.stDelay = 50;
      const hx = this.x + this.face * 6, hy = this.y - 16;
      FX.spark(hx, hy, fromRight ? 0 : Math.PI, 10, '#fff0c0');
      if (this.st < 0) {
        this.st = 0; this.state = 'hurt'; this.t = 0; this.hurtDur = 55; this.vx = kdir * 2.5;
        Snd.block(); Snd.hurt();
        FX.text(this.x, this.y - 36, '방어 무너짐', '#ff8a6a', 10);
      } else {
        this.vx = kdir * (1.4 + info.kb * 0.35); this.blockT = 10;
        Snd.block();
      }
      W.hitstop(4); R.shake(2);
      if (this.hp <= 0) this.die();
      return true;
    }
    const dmg = info.dmg * (W.dmgTaken == null ? 1 : W.dmgTaken) * (this.rel.iron_will ? 0.88 : 1) * (this.wardT > 0 ? 0.5 : 1);
    this.hp -= dmg; this.flash = 1;
    if (!info.tick) this.hitsTaken++;
    Snd.hurt();
    FX.blood(this.x, this.y - 16, kdir, info.tick ? 2 : 10);
    if (info.type && KIND[info.type] && !info.tick) FX.burst(this.x, this.y - 14, 8, KIND[info.type][2], 2, KIND[info.type][0]);
    if (info.tick) { this.flash = 0.6; if (this.hp <= 0) this.die(); return true; }
    const hyper = this.state === 'attack' && this.move && this.move.hyper && this.moveT < this.move.s + this.move.a;
    if ((hyper && info.kb < 7 && !info.down) || this.wardT > 0) {
      FX.text(this.x, this.y - 34, '버팀', '#c8c8d8', 9, 30);
    } else if (info.down || info.kb >= 7) {
      this.state = 'down'; this.t = 0; this.vx = kdir * (2.6 + info.kb * 0.3); this.vy = -3.2; this.onGround = false;
      this.move = null;
    } else {
      this.state = 'hurt'; this.t = 0; this.hurtDur = 16 + info.kb * 2.5; this.vx = kdir * (1.4 + info.kb * 0.45);
      this.move = null;
    }
    this.iframes = 8;
    this.healing = this.state === 'heal' ? 0 : this.healing;
    W.hitstop(7); R.shake(3 + info.kb * 0.6); R.flash('#ff2020', 0.12);
    if (this.hp <= 0) this.die();
    return true;
  }
  die() {
    if (this.dead) return;
    this.hp = 0; this.dead = true; this.state = 'dead'; this.t = 0;
    this.vy = -2.5; this.onGround = false;
    this.W.onPlayerDeath();
  }

  // ───── 모습 계산 ─────
  computePose() {
    const p = { crouch: 0, lean: 0.06, fx: 3, fy: 0, bx: -3, by: 0, hand: { x: 5, y: -14 }, wAng: -50 * D2R, back: { x: -1, y: -14 }, guardUp: false, rot: 0, cape: this.capeV, t: this.W.t, yOff: 0 };
    const shX = 1, shY = -21.5;
    const armAt = (ang, d, cr = 0) => ({ x: shX + Math.cos(ang) * d + Math.sin(p.lean) * 8, y: shY + cr + Math.sin(ang) * d });
    const breathe = Math.sin(this.W.t * 0.06) * 0.6;
    switch (this.state) {
      case 'move': {
        if (!this.onGround) {
          const up = this.vy < 0;
          p.fx = 4; p.fy = up ? -5 : -2; p.bx = -3; p.by = up ? -2 : -1; p.crouch = up ? 0 : -1;
          p.lean = 0.15; p.hand = { x: 6, y: -17 }; p.wAng = -70 * D2R; p.back = { x: -4, y: -18 };
        } else if (this.runT > 0) {
          const ph = this.runT * 0.26;
          p.fx = Math.sin(ph) * 5.5; p.fy = -Math.max(0, Math.cos(ph)) * 3;
          p.bx = -Math.sin(ph) * 5.5; p.by = -Math.max(0, -Math.cos(ph)) * 3;
          p.crouch = Math.abs(Math.sin(ph)) * 1.2; p.lean = 0.22;
          p.hand = { x: 5 + Math.sin(ph) * 1.5, y: -14 + Math.abs(Math.cos(ph)) }; p.wAng = -40 * D2R;
          p.back = { x: -2 - Math.sin(ph) * 2, y: -14 };
        } else {
          p.crouch = breathe * 0.5 + 0.5;
          p.hand.y += breathe * 0.5;
        }
        break;
      }
      case 'roll': {
        const k = this.t / ROLL_T;
        p.rot = Math.min(1, this.t / 18) * Math.PI * 2;
        p.crouch = 6; p.lean = 0.7; p.fx = 3; p.fy = -4; p.bx = -2; p.by = -3;
        p.hand = { x: 5, y: -12 }; p.wAng = 10 * D2R; p.back = { x: 3, y: -11 };
        p.yOff = this.t < 18 ? 2 : 0;
        if (k > 0.75) { p.rot = 0; p.crouch = 3 - (k - 0.75) * 8; p.lean = 0.3; }
        break;
      }
      case 'attack': case 'crit': case 'charge': {
        let m = this.move, t = this.moveT;
        if (this.state === 'charge') { m = this.wpn.heavy; t = Math.min(m.s - 1, Math.floor(m.s * 0.85)); }
        if (this.state === 'crit') { m = { anim: 'thrust', a0: -10, a1: -10, s: 14, a: 6, r: 30 }; t = this.t; }
        const s = m.s, a = m.a;
        const a0 = m.a0 * D2R, a1 = m.a1 * D2R, rest = -40 * D2R;
        let ang, prog = 0;
        if (t < s) { const k = U.easeOut(t / s); ang = U.lerp(rest, a0, k); }
        else if (t < s + a) { prog = U.easeOut((t - s + 1) / a); ang = U.lerp(a0, a1, prog); }
        else { const k = U.easeInOut(Math.min(1, (t - s - a) / Math.max(1, m.r))); ang = U.lerp(a1, U.lerp(a1, rest, 0.5), k); prog = 1; }
        const winding = t < s, active = t >= s && t < s + a;
        p.lean = winding ? -0.08 : active ? 0.32 : 0.18;
        p.crouch = winding ? 2 : 1.5;
        p.fx = winding ? 2 : 6; p.bx = -4;
        p.back = { x: -4, y: -17 };
        let d = 8;
        switch (m.anim) {
          case 'thrust': case 'dash':
            d = winding ? 3 : 11; ang = a0; p.lean = winding ? -0.15 : 0.4;
            if (m.anim === 'dash') { p.lean = 0.55; p.crouch = 3; d = 10; }
            break;
          case 'overhead': d = 8; p.crouch = winding ? 1 : active ? 4 : 3; break;
          case 'spin': d = 7; p.lean = 0.1; p.crouch = 3; break;
          case 'bash': d = 4; p.guardUp = true; p.back = { x: 8, y: -17 }; p.lean = winding ? 0 : 0.4; ang = 40 * D2R; break;
          case 'cast': d = 10; p.lean = winding ? 0 : 0.15; p.back = { x: -5, y: -16 }; break;
          case 'frenzy': {
            if (active) { ang = (Math.sin((t - s) * 1.1) * 70) * D2R; p.back = { x: 6 - Math.sin((t - s) * 1.1) * 4, y: -18 }; p.wAng2 = -ang; }
            break;
          }
        }
        if (this.state === 'charge') {
          d = 7; p.crouch = 2.5;
          const tr = this.t > 10 ? (Math.random() - 0.5) * 0.06 : 0;
          ang += tr;
        }
        if (this.state === 'crit') {
          if (t < 14) { d = 2; p.lean = -0.2; } else { d = 12; p.lean = 0.45; p.crouch = 3; p.fx = 8; }
        }
        if (this.wpn.dual && m.anim !== 'frenzy') { p.wAng2 = ang + (active ? -0.9 : 0.6); p.back = { x: active ? 2 : -3, y: -15 }; }
        p.hand = armAt(ang, d, p.crouch);
        p.wAng = ang;
        if (m.anim === 'spin' && active) p.back = { x: -Math.cos(ang) * 5, y: -16 };
        break;
      }
      case 'guard': {
        p.crouch = 1.5; p.lean = 0.05; p.fx = 4; p.bx = -4;
        if (this.wpn.shield) {
          p.guardUp = true; p.back = { x: 7, y: -17 + (this.blockT > 0 ? 1 : 0) }; p.hand = { x: 2, y: -13 }; p.wAng = 30 * D2R;
        } else {
          p.hand = { x: 6, y: -18 }; p.wAng = -95 * D2R; p.back = { x: 6, y: -15 };
        }
        break;
      }
      case 'parry': {
        const k = Math.min(1, this.t / 5);
        p.hand = { x: 4 + k * 4, y: -17 - k * 2 }; p.wAng = (-20 - k * 60) * D2R; p.lean = 0.12; p.crouch = 1.5;
        p.back = { x: 5, y: -15 }; p.wAng2 = -100 * D2R;
        break;
      }
      case 'heal': {
        const k = Math.min(1, this.t / 14);
        p.flask = this.t < 34; p.noWeapon = true;
        p.hand = { x: U.lerp(5, 4, k), y: U.lerp(-14, -24, k) };
        p.lean = -0.05 * k; p.crouch = 0.5;
        break;
      }
      case 'hurt': p.lean = -0.3; p.crouch = 2; p.hand = { x: 2, y: -15 }; p.wAng = 20 * D2R; p.fx = 4; p.bx = -5; break;
      case 'down': case 'dead': {
        const k = this.state === 'dead' ? 1 : this.t < 34 ? 1 : Math.max(0, 1 - (this.t - 34) / 20);
        p.rot = -1.5 * k; p.yOff = 6 * k; p.crouch = 1 + (1 - k) * 4; p.lean = -0.2;
        p.hand = { x: 4, y: -12 }; p.wAng = 80 * D2R; p.fx = 5; p.fy = -1;
        break;
      }
    }
    return p;
  }

  // 어떤 공격 그림을 쓸지
  sheetFor(m, tag) {
    if (tag === 'heavy' || m.anim === 'overhead') return 'attack3';
    if (tag === 'light') return ['attack1', 'attack2', 'attack1', 'attack3', 'attack2'][this.combo % 5];
    if (m.anim === 'upslash' || m.anim === 'thrust' || m.anim === 'dash') return 'attack2';
    return 'attack1';
  }
  hitFrame(sheet) { return this.C.hit[sheet] || 3; }
  updateAnim() {
    const A = this.anim;
    for (const gh of this.ghosts) gh.a -= 0.05;
    this.ghosts = this.ghosts.filter(gh => gh.a > 0);
    switch (this.state) {
      case 'attack': break;
      case 'charge': if (A.name !== 'attack3' || !A.span || A.span.f1 !== 2) A.spanTo('attack3', 0, 2, 16); break;
      case 'move':
        if (!this.onGround) A.play(this.vy < 0 ? 'jump' : 'fall');
        else A.play(this.runT > 0 ? 'run' : 'idle', this.runT > 0 ? Math.abs(this.vx) / 2.15 : 1);
        break;
      case 'roll': A.play('run', 2); break;
      case 'guard': case 'heal': A.play('idle', 0.5); break;
      case 'parry': A.hold('attack2', this.t < 5 ? 1 : 2); break;
      case 'hurt': A.play('hit'); break;
      case 'crit': if (this.t === 1) A.spanTo('attack2', 0, 2, 15); if (this.t === 16) A.spanTo('attack2', 3, 6, 20); break;
      case 'down':
        if (this.t < 30) { if (A.name !== 'death' || this.t === 1) A.spanTo('death', 0, 4, 14); }
        else if (this.t === 34) A.spanTo('death', 4, 0, 18);
        break;
      case 'dead': if (A.name !== 'death' || (A.span && A.span.f1 !== 6)) A.spanTo('death', 0, 6, 40); break;
    }
    A.update();
  }

  draw(c, g) {
    const A = this.anim;
    PX.softShadow(c, this.x, CFG.GROUND + 1, 18, 0.5);
    // 구르기·돌진 잔상
    for (const gh of this.ghosts) drawSprite(c, this.spr, gh.sheet || 'run', gh.f, gh.x, gh.y, 1, gh.face, { white: true, alpha: gh.a * 0.5, comp: 'lighter' });
    let alpha = 1;
    if (this.state === 'dead' && this.t > 80) alpha = Math.max(0, 1 - (this.t - 80) / 90);
    if (this.iframes > 0 && this.state !== 'roll' && this.state !== 'down' && this.state !== 'attack' && this.iframes % 4 < 2) alpha *= 0.55;
    let sy = 1, sx = 1;
    if (this.state === 'roll') { const k = Math.sin(Math.min(1, this.t / 16) * Math.PI); sy = 1 - k * 0.28; sx = 1 + k * 0.12; }
    if (this.state === 'charge') sx = 1 + Math.sin(this.t * 0.9) * 0.015 * this.chargeLv;
    drawActor(this.spr, A, this.x, this.y, 1, this.face, { alpha, sx, sy, flash: this.flash, glow: this.counterT > 0 ? 0.3 : this.wardT > 0 ? 0.22 : 0 });
    if (this.wardT > 0) { c.globalAlpha = Math.min(1, this.wardT / 30) * 0.5; PX.ring(c, this.x, this.y - 22, 26 + Math.sin(this.t * 0.2) * 1.5, '#c8d8ff', 1); PX.ring(g, this.x, this.y - 22, 26, '#a0b8ff', 2); c.globalAlpha = 1; }
    if (this.state === 'dead' && this.t > 40 && this.t < 160 && this.t % 2 === 0) FX.embers(this.x, this.y - 10, 1, '#ffb050', '#5a1010', 12);
    // 방어: 앞쪽에 빛나는 방패 막
    if (this.state === 'guard' || this.state === 'parry') {
      const par = (this.state === 'guard' && this.parryOk && this.guardT <= this.wpn.guard.parry + this.parryBonus) || (this.state === 'parry' && this.t <= this.wpn.guard.parry + this.parryBonus);
      const gx = this.x + this.face * 14, gy = this.y - 22;
      const col = par ? '#fff6c0' : this.wpn.guard.absorb > 0 ? '#a8c0ff' : '#c8c0d0';
      const a0 = this.face > 0 ? -1.1 : Math.PI - 1.1;
      c.globalAlpha = par ? 0.9 : 0.45 + (this.blockT > 0 ? 0.4 : 0);
      PX.arc(c, this.x, gy, 15, 17, a0, a0 + 2.2, col);
      g.globalAlpha = c.globalAlpha;
      PX.arc(g, this.x, gy, 15, 17, a0, a0 + 2.2, col);
      c.globalAlpha = 1; g.globalAlpha = 1;
      if (this.wpn.shield && this.state === 'guard') {
        const sc = this.wpn.shield.col;
        PX.poly(c, [gx - 4, gy - 7, gx + 4, gy - 7, gx + 4, gy + 3, gx, gy + 8, gx - 4, gy + 3], sc[0]);
        PX.poly(c, [gx - 3, gy - 6, gx + 3, gy - 6, gx + 3, gy + 2, gx, gy + 6, gx - 3, gy + 2], sc[1]);
        PX.line(c, gx, gy - 5, gx, gy + 5, sc[2]); PX.line(c, gx - 2, gy - 3, gx + 2, gy - 3, sc[2]);
      }
      if (par) R.addLight(gx, gy, 40, '#fff0c0', 0.5);
    }
    if (this.state === 'heal' && this.t < 36) {
      const hx = this.x + this.face * 6, hy = this.y - 30;
      PX.rect(c, hx - 2, hy - 3, 4, 6, '#ff9a30'); PX.rect(c, hx - 1, hy - 5, 2, 2, '#c8b090');
      PX.circle(g, hx, hy, 3, '#ffb050'); R.addLight(hx, hy, 50, '#ffb050', 0.7);
    }
    this.drawTrail(c, g);
    R.addLight(this.x, this.y - 24, 90, '#ffd0a0', 0.3);
    if (this.state === 'charge' && this.chargeLv > 0.3) {
      R.addLight(this.x, this.y - 30, 40 + this.chargeLv * 40, this.wpn.trail, 0.6);
      if (this.chargeLv >= 1) PX.circle(g, this.x - this.face * 8, this.y - 44, 2 + Math.sin(this.t * 0.5), this.wpn.trail);
    }
  }
  drawTrail(c, g) {
    const T = this.trail;
    if (T.length < 2) return;
    const L = this.wpn.look.len * TK;
    const col = this.wpn.trail;
    const pts = (s, ang) => {
      const wa = s.face > 0 ? ang : Math.PI - ang;
      const hx = s.x + s.face * s.hx * TK, hy = s.y + s.hy * TK;
      return [hx + Math.cos(wa) * L * 0.35, hy + Math.sin(wa) * L * 0.35, hx + Math.cos(wa) * (L + 2), hy + Math.sin(wa) * (L + 2)];
    };
    for (let i = 0; i < T.length - 1; i++) {
      const A = T[i], B = T[i + 1];
      const age = B.age;
      if (age > 5) continue;
      const steps = 3;
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps, t1 = (k + 1) / steps;
        const s0 = { x: U.lerp(A.x, B.x, t0), y: U.lerp(A.y, B.y, t0), hx: U.lerp(A.hx, B.hx, t0), hy: U.lerp(A.hy, B.hy, t0), face: B.face };
        const s1 = { x: U.lerp(A.x, B.x, t1), y: U.lerp(A.y, B.y, t1), hx: U.lerp(A.hx, B.hx, t1), hy: U.lerp(A.hy, B.hy, t1), face: B.face };
        const p0 = pts(s0, U.lerp(A.ang, B.ang, t0)), p1 = pts(s1, U.lerp(A.ang, B.ang, t1));
        const quad = [p0[0], p0[1], p0[2], p0[3], p1[2], p1[3], p1[0], p1[1]];
        const a = 1 - age / 6;
        c.globalAlpha = a * 0.45;
        PX.poly(c, quad, age < 2 ? '#ffffff' : col);
        g.globalAlpha = a * 0.55;
        PX.poly(g, quad, col);
      }
    }
    c.globalAlpha = 1; g.globalAlpha = 1;
  }
}
