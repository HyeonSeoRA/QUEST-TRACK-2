/* 직업 스킬과 영웅이 쏘는 탄 */
'use strict';

// ── 영웅이 쏘는 탄 (불꽃, 광선, 총알…) ──
class PBolt {
  constructor(o) {
    Object.assign(this, {
      x: 0, y: 0, vx: 0, vy: 0, dmg: 1, crit: false, pierce: 0, life: 1, id: 'fireball', key: 'shoot', scale: 1, add: true, alpha: 1,
      r: 8, explode: 0, burn: false, kb: 90, trail: null, remove: false, light: 'rgba(255,170,80,A)', flip: false
    }, o);
    this.hits = new Set();
    this.anim = new Anim(this.id); this.anim.play(this.key);
  }
  update(dt) {
    this.life -= dt; this.anim.update(dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.trail && Math.random() < 0.7) Fx.burst(this.x, this.y, 1, { min: 5, max: 25, grav: -10, life: 0.3, color: this.trail, add: true });
    const box = { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 };
    for (const e of Game.enemies) {
      if (!e.alive || this.hits.has(e) || !overlap(box, e.box)) continue;
      this.hits.add(e);
      e.rangedHit = true;
      const res = e.takeHit({ dmg: this.dmg, crit: this.crit, dir: this.vx >= 0 ? 1 : -1, kb: this.kb, lift: 30, combo: 2, ranged: true });
      if (res === 'hit' && this.burn) e.ignite(0.8, 3);
      if (res === 'hit' || res === 'block') {
        if (this.explode) { this.boom(); return; }
        if (this.pierce <= 0) { this.remove = true; this.spark(); return; }
        this.pierce--;
      }
    }
    const room = Game.room;
    if (this.life <= 0 || this.x < room.minX - 30 || this.x > room.maxX + 30 || this.y > FLOOR + 4) {
      if (this.explode && this.life > 0) this.boom(); else this.remove = true;
    }
  }
  spark() { Fx.burst(this.x, this.y, 6, { min: 40, max: 140, color: ['#fff', '#ffd070'], life: 0.2, add: true, streak: true, grav: 0 }); }
  boom() {
    this.remove = true;
    Fx.spawn('fire-bomb', 'explode', this.x, this.y, { add: true, scale: this.explode / 40, speed: 1.7 });
    Sound.sfx('hit2'); Fx.shake(2, 0.15);
    for (const e of Game.enemies) {
      if (!e.alive || this.hits.has(e)) continue;
      const b = e.box, cx = this.x, cy = this.y;
      const dx = Math.max(b.x - cx, 0, cx - (b.x + b.w)), dy = Math.max(b.y - cy, 0, cy - (b.y + b.h));
      if (dx * dx + dy * dy <= this.explode * this.explode) {
        e.rangedHit = true;
        const res = e.takeHit({ dmg: this.dmg * 0.6, dir: e.x >= this.x ? 1 : -1, kb: 160, lift: 80, combo: 2, ranged: true, pierce: true });
        if (res === 'hit' && this.burn) e.ignite(0.8, 3);
      }
    }
  }
  draw(ctx) {
    this.anim.draw(ctx, this.x, this.y, 0, { rot: Math.atan2(this.vy, this.vx), add: this.add, scale: this.scale, alpha: this.alpha });
  }
}

// ── 공통 도구 ──
// 영웅이 입힐 피해를 계산해요 (직업·강화·치명타·은신)
function rollDmg(p, base) {
  let d = base * p.mods.dmg, crit = false;
  if (p.mods.crit && Math.random() < p.mods.crit) { d *= p.mods.critMul; crit = true; }
  if (p.stealthT > 0) { d *= 1.8; p.stealthT = 0; crit = true; }
  return { dmg: d, crit };
}
function strike(p, e, base, o) {
  o = o || {};
  const r = rollDmg(p, base);
  if (o.ranged) e.rangedHit = true;
  const res = e.takeHit({
    dmg: r.dmg, crit: r.crit, dir: o.dir || (e.x >= p.x ? 1 : -1), kb: o.kb === undefined ? 120 : o.kb, lift: o.lift === undefined ? 40 : o.lift,
    combo: o.combo === undefined ? 2 : o.combo, pierce: !!o.pierce, ranged: !!o.ranged
  });
  if (res === 'hit') {
    if (o.burn || p.mods.burn) e.ignite(0.8, 3);
    if (o.stun) e.stun(o.stun);
  }
  return res;
}
function boxHit(p, box, base, o) {
  let n = 0;
  for (const e of Game.enemies) if (e.alive && overlap(box, e.box)) { if (strike(p, e, base, o) === 'hit') n++; }
  return n;
}
function areaHit(p, cx, cy, r, base, o) {
  let n = 0;
  for (const e of Game.enemies) {
    if (!e.alive) continue;
    const b = e.box, dx = Math.max(b.x - cx, 0, cx - (b.x + b.w)), dy = Math.max(b.y - cy, 0, cy - (b.y + b.h));
    if (dx * dx + dy * dy <= r * r && strike(p, e, base, Object.assign({ dir: e.x >= p.x ? 1 : -1 }, o)) === 'hit') n++;
  }
  return n;
}
function nearestFoes(p, range, count) {
  return Game.enemies.filter((e) => e.alive && Math.abs(e.x - p.x) < range).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x)).slice(0, count);
}
function shoot(p, o) {
  const r = rollDmg(p, o.base);
  const a = o.angle || 0, sp = o.speed || 500;
  Game.pbolts.push(new PBolt(Object.assign({
    x: p.x + p.dir * 22, y: p.y - 26, vx: Math.cos(a) * sp * p.dir, vy: Math.sin(a) * sp, dmg: r.dmg, crit: r.crit
  }, o.bolt)));
}
// 어둠의 번개를 한 자리에 떨어뜨려요
function darkBoltAt(p, x, base, delay) {
  Game.after(delay || 0, () => {
    Fx.spawn('dark-bolt', 'strike', x, FLOOR, { anchor: 'feet', cx: 32, fy: 83, speed: 1.6, add: true });
    Sound.sfx('bolt');
    Game.after(0.25, () => {
      Fx.shake(2.5, 0.15);
      const box = { x: x - 34, y: FLOOR - 140, w: 68, h: 140 };
      if (boxHit(p, box, base, { ranged: true, kb: 140, lift: 130, pierce: true })) Fx.hitstop(0.05);
    });
  });
}

const Skills = { defs: {} };
function defSkill(id, o) { o.id = id; Skills.defs[id] = o; }

// ───────── 전사 ─────────
defSkill('whirl', {
  name: '회전 베기', cd: 5, desc: '주변을 크게 한 바퀴 베어 적을 밀어내요.', icon: { asset: 'horizontal-slash', key: 'strike', frame: 2, col: '#cfd8ee' },
  use(p) {
    p.beginSkill({ dur: 0.42, anim: 'attack_2', speed: 2.4, inv: 0.12, tick(p, s) {
      if (s.t >= 0.12 && !s.done) {
        s.done = true;
        Sound.sfx('swing2'); Fx.shake(2.5, 0.15);
        Fx.spawn('horizontal-slash', 'strike', p.x + 34, p.y - 22, { dir: 1, alpha: 0.85, speed: 1.5, scale: 1.3 });
        Fx.spawn('horizontal-slash', 'strike', p.x - 34, p.y - 22, { dir: -1, alpha: 0.85, speed: 1.5, scale: 1.3 });
        if (areaHit(p, p.x, p.y - 24, 78, 1.6, { kb: 240, lift: 90 })) Fx.hitstop(0.07);
      }
    } });
    return true;
  }
});

// ───────── 기사 계열 ─────────
defSkill('guard', {
  name: '방패 막기', cd: 0, hold: true, desc: '누르고 있으면 앞에서 오는 공격을 막아요. 막는 순간 맞추면 적을 기절시켜요.', icon: { shape: 'shield', col: '#8ab4ff' },
  use() { return false; }
});
defSkill('bash', {
  name: '방패 돌진', cd: 6, desc: '방패를 앞세워 돌진해 적을 기절시켜요.', icon: { shape: 'bash', col: '#8ab4ff' },
  use(p) {
    Sound.sfx('swing');
    p.beginSkill({ dur: 0.3, anim: 'attack_2', speed: 2, move: 340, inv: 0.32, tick(p, s) {
      const box = { x: p.dir > 0 ? p.x - 4 : p.x - 42, y: p.y - 44, w: 46, h: 46 };
      for (const e of Game.enemies) {
        if (!e.alive || s.hit.has(e) || !overlap(box, e.box)) continue;
        s.hit.add(e);
        if (strike(p, e, 1.2, { kb: 300, lift: 60, pierce: true, stun: 1.2 }) === 'hit') { Fx.hitstop(0.07); Fx.shake(3, 0.15); Fx.text(e.x, e.y - 60, '!', '#9ec8ff'); }
      }
      if (Math.random() < 0.8) Fx.burst(p.x - p.dir * 8, p.y - 4, 1, { angle: p.dir > 0 ? Math.PI : 0, spread: 0.6, min: 30, max: 90, color: '#b9b4d6', life: 0.25, grav: 20 });
    } });
    return true;
  }
});
defSkill('aegis', {
  name: '수호의 방벽', cd: 14, desc: '2.6초 동안 무적이 되고, 건드린 적에게 피해를 돌려줘요. 끝날 때 충격파가 퍼져요.', icon: { shape: 'aegis', col: '#ffe9a0' },
  use(p) {
    p.aegisT = 2.6; Sound.sfx('guardbreak'); Fx.flash('#ffe9a0', 0.15);
    p.beginSkill({ dur: 0.2, anim: 'idle', speed: 1 });
    Fx.burst(p.x, p.y - 24, 20, { min: 40, max: 130, color: ['#ffe9a0', '#fff', '#9ec8ff'], life: 0.5, add: true, grav: 0 });
    return true;
  }
});
Skills.aegisEnd = function (p) {
  Sound.sfx('hit2'); Fx.shake(4, 0.3); Fx.flash('#fff', 0.2);
  Fx.spawn('radiant-heal', 'appear', p.x, p.y - 28, { add: true, scale: 1.6, speed: 1.6 });
  if (areaHit(p, p.x, p.y - 24, 110, 2.0, { kb: 320, lift: 120, pierce: true, stun: 0.7 })) Fx.hitstop(0.08);
};
defSkill('smite', {
  name: '빛의 강타', cd: 5, desc: '앞쪽에 빛의 기둥을 내리꽂아요. 방패도 뚫고, 맞추면 몸이 조금 회복돼요.', icon: { asset: 'radiant-heal', key: 'appear', frame: 6, col: '#ffe9a0' },
  use(p) {
    const x = p.x + p.dir * 82;
    p.beginSkill({ dur: 0.36, anim: 'attack', speed: 2.2 });
    Sound.sfx('clear');
    Fx.spawn('radiant-heal', 'appear', x, FLOOR - 32, { add: true, scale: 2.3, speed: 1.5 });
    Fx.burst(x, FLOOR - 10, 16, { angle: -Math.PI / 2, spread: 0.7, min: 60, max: 200, color: ['#ffe9a0', '#fff'], life: 0.5, add: true, grav: 80 });
    Game.after(0.3, () => {
      Fx.shake(3, 0.2); Fx.flash('#fff2cf', 0.12);
      const n = boxHit(p, { x: x - 58, y: FLOOR - 130, w: 116, h: 132 }, 2.6, { kb: 200, lift: 150, pierce: true });
      if (n) { p.heal(0.5, true); Fx.hitstop(0.08); }
    });
    return true;
  }
});
defSkill('mend', {
  name: '치유의 빛', cd: 20, desc: '체력을 하트 1.5칸 회복해요.', icon: { asset: 'small-heart', key: 'idle', frame: 0, col: '#ff7a8a' },
  use(p) {
    if (p.hp >= p.maxHp) { Fx.text(p.x, p.y - 56, '!', '#ffd0d0'); return false; }
    p.heal(1.5);
    p.beginSkill({ dur: 0.3, anim: 'idle', speed: 1 });
    return true;
  }
});

// ───────── 배틀메이지 계열 ─────────
defSkill('fireball', {
  name: '화염구', cd: 2.2, desc: '불덩이를 던져 맞은 곳에서 터뜨려요.', icon: { asset: 'fireball', key: 'shoot', frame: 1, col: '#ff9a3c' },
  use(p) {
    p.beginSkill({ dur: 0.25, anim: 'attack_2', speed: 2.6 });
    Sound.sfx('swing');
    shoot(p, { base: 1.8, speed: 360, bolt: { id: 'fireball', key: 'shoot', explode: 46, life: 1.1, trail: ['#ff9a3c', '#ffd070'], burn: p.mods.burn, scale: 1.1 } });
    return true;
  }
});
function beamSkill(id, name, desc, base, scale, col) {
  defSkill(id, {
    name, cd: id === 'stormBeam' ? 8 : 7, desc, icon: { asset: 'charged-shot', key: 'fly', frame: 2, col },
    use(p) {
      p.beginSkill({ dur: 0.3, anim: 'attack_2', speed: 2.2 });
      Sound.sfx('bolt');
      shoot(p, { base, speed: 620, bolt: { id: 'charged-shot', key: 'fly', pierce: 99, life: 0.6, scale, r: 14, kb: 130, trail: [col, '#fff'] } });
      Fx.shake(2, 0.15);
      return true;
    }
  });
}
beamSkill('arcaneBeam', '마력 광선', '모은 마력을 일직선으로 쏘아 줄지은 적을 꿰뚫어요.', 3.0, 1.2, '#ffb070');
beamSkill('stormBeam', '뇌광포', '어둠의 뇌광을 길게 쏘아 보내요. 줄지은 적을 모두 꿰뚫어요.', 4.4, 1.5, '#c9a8ff');
beamSkill('pierceShot', '관통탄', '모든 걸 꿰뚫는 큰 탄을 쏴요.', 3.4, 1.1, '#ffe08a');
defSkill('flameSlash', {
  name: '불꽃 돌진 베기', cd: 4, desc: '불꽃을 휘감고 앞으로 돌진하며 베어요. 맞은 적은 불이 붙어요.', icon: { asset: 'fire-bomb', key: 'explode', frame: 3, col: '#ff6a3a' },
  use(p) {
    Sound.sfx('swing2');
    p.beginSkill({ dur: 0.26, anim: 'attack', speed: 3, move: 520, inv: 0.3, tick(p, s) {
      const box = { x: p.dir > 0 ? p.x - 4 : p.x - 52, y: p.y - 46, w: 56, h: 48 };
      for (const e of Game.enemies) {
        if (!e.alive || s.hit.has(e) || !overlap(box, e.box)) continue;
        s.hit.add(e);
        if (strike(p, e, 2.4, { kb: 220, lift: 90, burn: true }) === 'hit') { Fx.hitstop(0.06); Fx.shake(2.5, 0.12); }
      }
      Fx.burst(p.x - p.dir * 10, p.y - 24, 2, { angle: p.dir > 0 ? Math.PI : 0, spread: 0.5, min: 40, max: 120, color: ['#ff6a3a', '#ffd070', '#fff'], life: 0.35, add: true, grav: -20 });
    } });
    Fx.spawn('horizontal-slash', 'strike', p.x + p.dir * 40, p.y - 22, { dir: p.dir, alpha: 0.9, speed: 1.6, scale: 1.2 });
    return true;
  }
});
defSkill('inferno', {
  name: '폭염', cd: 12, desc: '내 주변에서 불길이 터져 모든 적을 날리고 태워요.', icon: { asset: 'fire-bomb', key: 'explode', frame: 7, col: '#ff8a3a' },
  use(p) {
    p.beginSkill({ dur: 0.4, anim: 'attack', speed: 2 });
    Sound.sfx('hit2'); Sound.sfx('bolt');
    Fx.spawn('fire-bomb', 'explode', p.x, p.y - 30, { add: true, scale: 2.4, speed: 1.3 });
    Fx.shake(6, 0.4); Fx.flash('#ff7a3a', 0.25);
    Fx.burst(p.x, p.y - 24, 30, { min: 60, max: 240, color: ['#ff6a3a', '#ffd070', '#fff'], life: 0.7, add: true, grav: 40 });
    if (areaHit(p, p.x, p.y - 26, 104, 3.2, { kb: 300, lift: 130, burn: true, pierce: true })) Fx.hitstop(0.1);
    return true;
  }
});
defSkill('darkStorm', {
  name: '암흑 폭풍', cd: 5.5, desc: '가까운 적 셋의 머리 위에 어둠의 번개를 내리꽂아요.', icon: { asset: 'dark-bolt', key: 'strike', frame: 3, col: '#b08cff' },
  use(p) {
    p.beginSkill({ dur: 0.36, anim: 'attack_2', speed: 2.2 });
    const foes = nearestFoes(p, 440, 3);
    if (!foes.length) darkBoltAt(p, p.x + p.dir * 120, 2.2, 0);
    foes.forEach((e, i) => darkBoltAt(p, e.x, 2.2, i * 0.18));
    return true;
  }
});

// ───────── 도적 계열 ─────────
defSkill('daggers', {
  name: '단검 투척', cd: 2.4, desc: '단검 세 자루를 부채꼴로 던져요.', icon: { asset: 'hunter-shot', key: 'shoot', frame: 0, col: '#9be08a' },
  use(p) {
    p.beginSkill({ dur: 0.2, anim: 'attack_2', speed: 3 });
    Sound.sfx('swing');
    for (const a of [-0.14, 0, 0.14]) shoot(p, { base: 0.9, speed: 580, angle: a, bolt: { id: 'hunter-shot', key: 'shoot', life: 0.55, r: 6, kb: 70 } });
    return true;
  }
});
defSkill('flurry', {
  name: '연속 찌르기', cd: 8, desc: '0.6초 동안 무적으로 앞의 적을 연달아 베어요.', icon: { asset: 'upward-slash', key: 'strike', frame: 2, col: '#9be08a' },
  use(p) {
    p.beginSkill({ dur: 0.6, anim: 'attack_2', speed: 3.4, move: 70, inv: 0.6, tick(p, s) {
      s.n = s.n || 0;
      if (s.t >= s.n * 0.11) {
        s.n++;
        Sound.sfx('swing');
        Fx.spawn('horizontal-slash', 'strike', p.x + p.dir * 38, p.y - 14 - Math.random() * 18, { dir: p.dir, alpha: 0.85, speed: 2.2, scale: 1.0 });
        const box = { x: p.dir > 0 ? p.x - 4 : p.x - 60, y: p.y - 46, w: 64, h: 48 };
        if (boxHit(p, box, 0.7, { kb: 60, lift: 20, pierce: false })) Fx.shake(1.2, 0.08);
      }
    } });
    return true;
  }
});
defSkill('shadowStep', {
  name: '그림자 걸음', cd: 6, desc: '가장 가까운 적의 뒤로 순간이동해 베어요.', icon: { asset: 'dark-bolt', key: 'strike', frame: 1, col: '#d58cff' },
  use(p) {
    const t = nearestFoes(p, 340, 1)[0];
    const puff = (x) => Fx.burst(x, p.y - 22, 16, { min: 30, max: 140, color: ['#b070ff', '#fff', '#2a1050'], life: 0.5, add: true, grav: 0 });
    puff(p.x);
    Sound.sfx('swing2');
    if (t) {
      const side = p.x < t.x ? 1 : -1;
      p.x = clamp(t.x + side * 28, Game.room.minX, Game.room.maxX); p.dir = -side;
      p.y = t.y > FLOOR - 30 ? p.y : p.y;
      puff(p.x);
      p.beginSkill({ dur: 0.3, anim: 'attack_2', speed: 2.4, inv: 0.45 });
      Fx.spawn('upward-slash', 'strike', t.x, t.y - 24, { dir: p.dir, alpha: 0.9, speed: 1.4, scale: 1.2 });
      if (strike(p, t, 3.0, { kb: 140, lift: 80, pierce: false }) === 'hit') { Fx.hitstop(0.09); Fx.shake(3, 0.18); }
    } else {
      p.x = clamp(p.x + p.dir * 120, Game.room.minX, Game.room.maxX); puff(p.x);
      p.beginSkill({ dur: 0.2, anim: 'run', speed: 2, inv: 0.3 });
    }
    return true;
  }
});
defSkill('bloodDance', {
  name: '칼날 춤', cd: 12, desc: '1초 동안 무적으로 회전하며 주변을 난도질해요.', icon: { asset: 'horizontal-slash', key: 'strike', frame: 3, col: '#d58cff' },
  use(p) {
    p.beginSkill({ dur: 1.0, anim: 'attack_2', speed: 3.4, inv: 1.0, tick(p, s) {
      s.n = s.n || 0;
      if (s.t >= s.n * 0.12) {
        s.n++;
        Sound.sfx('swing');
        Fx.spawn('horizontal-slash', 'strike', p.x + (s.n % 2 ? 30 : -30), p.y - 20 - (s.n % 3) * 6, { dir: s.n % 2 ? 1 : -1, alpha: 0.85, speed: 2.4, scale: 1.1 });
        if (areaHit(p, p.x, p.y - 24, 66, 0.65, { kb: 110, lift: 70 })) Fx.shake(1.5, 0.08);
      }
    } });
    return true;
  }
});
defSkill('rapid', {
  name: '속사', cd: 5, desc: '앞으로 총알 여섯 발을 쏟아부어요.', icon: { asset: 'hunter-shot', key: 'shoot', frame: 1, col: '#e0c060' },
  use(p) {
    p.beginSkill({ dur: 0.3, anim: 'attack_2', speed: 3 });
    const dir = p.dir;
    for (let i = 0; i < 6; i++) Game.after(i * 0.09, () => {
      Sound.sfx('swing');
      const save = p.dir; p.dir = dir;
      shoot(p, { base: 0.8, speed: 640, angle: (Math.random() - 0.5) * 0.06, bolt: { id: 'hunter-shot', key: 'shoot', life: 0.55, r: 6, kb: 60 } });
      p.dir = save;
      Fx.burst(p.x + dir * 26, p.y - 26, 3, { min: 30, max: 100, color: ['#ffd070', '#fff'], life: 0.15, add: true, grav: 0 });
    });
    return true;
  }
});

// ───────── 평타(3연타)에 붙는 직업 효과 ─────────
Skills.comboPassive = function (p, combo) {
  const m = p.mods;
  if (m.bullets) {
    const n = combo === 3 ? [-0.12, 0, 0.12] : [0];
    for (const a of n) shoot(p, { base: 0.6, speed: 580, angle: a, bolt: { id: 'hunter-shot', key: 'shoot', life: 0.5, r: 6, kb: 50 } });
  }
  if (combo !== 3) return;
  if (m.fireWave) shoot(p, { base: 1.2, speed: 330, bolt: { id: 'pixel-fire-ball', key: 'shoot', pierce: 99, life: 0.45, r: 10, scale: 1.2, burn: m.burn, trail: ['#ff9a3c', '#ffd070'] } });
  if (m.holyWave) shoot(p, { base: 1.5, speed: 340, bolt: { id: 'charged-shot', key: 'fly', pierce: 99, life: 0.5, r: 12, scale: 0.9, trail: ['#ffe9a0', '#fff'] } });
  if (m.darkStrike) { const t = nearestFoes(p, 260, 1)[0]; if (t) darkBoltAt(p, t.x, 1.8, 0); }
};
