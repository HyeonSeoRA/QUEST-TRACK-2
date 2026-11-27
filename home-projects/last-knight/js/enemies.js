'use strict';
// =============================================================
//  몬스터 — 주머니쥐 < 슬라임 < 갑옷 골렘 < 바위 거인(보스) < 날개 악마(최종 보스)
//  뒤로 갈수록 강해져요.
// =============================================================

// r: 맞는 범위(반지름), cy: 발에서 몸 가운데까지 높이, kb: 밀려나는 정도(0이면 안 밀림)
const ETYPES = {
  opossum: { sprite: 'opossum', anim: 'walk', scale: 1,     r: 8,  cy: 8,  hp: 9,    speed: 43, dmg: 6,  xp: 1, kb: 1,    col: '#6d86d8' },
  slime:   { sprite: 'slime',   anim: 'walk', scale: 5 / 3, r: 8,  cy: 7,  hp: 24,   speed: 30, dmg: 9,  xp: 2, kb: 0.8,  col: '#6dffa0' },
  golem:   { sprite: 'golem',   anim: 'run',  scale: 5 / 3, r: 14, cy: 18, hp: 85,   speed: 23, dmg: 16, xp: 7, kb: 0.35, col: '#7f8fc0' },
  gollux:  { sprite: 'gollux',  anim: 'walk', scale: 4 / 3, r: 30, cy: 34, hp: 2600, speed: 27, dmg: 22, xp: 0, kb: 0,    col: '#b06a50', boss: true, name: '바위 거인' },
  demon:   { sprite: 'demon',   anim: 'idle', scale: 1,     r: 38, cy: 46, hp: 12000, speed: 36, dmg: 26, xp: 0, kb: 0,    col: '#4fe0ff', boss: true, name: '날개 악마', fly: true },
};

// ---------- 빠르게 찾기 위한 격자 ----------
const Grid = {
  cell: 40, map: new Map(), frames: 0,
  key(cx, cy) { return ((cx + 2048) & 4095) * 4096 + ((cy + 2048) & 4095); },
  build(list) {
    if (++this.frames % 600 === 0) this.map.clear();
    else for (const arr of this.map.values()) arr.length = 0;
    for (const e of list) {
      if (e.dead) continue;
      const k = this.key(Math.floor(e.x / this.cell), Math.floor(e.hy / this.cell));
      let arr = this.map.get(k);
      if (!arr) this.map.set(k, (arr = []));
      arr.push(e); e.gk = k;
    }
  },
  // (x, y) 에서 반지름 r 안에 몸이 닿는 몬스터마다 fn 을 불러요.
  query(x, y, r, fn) {
    const M = 40, c = this.cell;
    const x0 = Math.floor((x - r - M) / c), x1 = Math.floor((x + r + M) / c);
    const y0 = Math.floor((y - r - M) / c), y1 = Math.floor((y + r + M) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const arr = this.map.get(this.key(cx, cy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const e = arr[i];
          if (e.dead) continue;
          const dx = e.x - x, dy = e.hy - y, rr = r + e.r;
          if (dx * dx + dy * dy < rr * rr) fn(e);
        }
      }
    }
  },
};

// 가장 가까운 몬스터 (없으면 null)
function nearestEnemy(x, y, maxD, skip) {
  let best = null, bd = maxD * maxD;
  for (const e of Game.enemies) {
    if (e.dead || e === skip || (skip && skip.has && skip.has(e))) continue;
    const dx = e.x - x, dy = e.hy - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// 화면 안에 있는 몬스터 중 아무나
function randomEnemyOnScreen() {
  const p = Game.player, list = Game.enemies;
  for (let i = 0; i < 12; i++) {
    const e = list[randInt(0, list.length - 1)];
    if (e && !e.dead && Math.abs(e.x - p.x) < VW / 2 - 45 && Math.abs(e.y - p.y) < VH / 2 - 30) return e;
  }
  return nearestEnemy(p.x, p.y, 200);
}

// ---------- 만들기 ----------
function hpScale(t) { const m = t / 60; return 1 + m * 0.26 + m * m * 0.058; }

function spawnEnemy(type, x, y, hpMul) {
  const def = ETYPES[type];
  const e = {
    type, def, x, y, hy: y - def.cy, r: def.r,
    hp: 0, maxHp: Math.round(def.hp * (hpMul || 1)),
    speed: def.speed * rand(0.9, 1.1), dmg: def.dmg,
    anim: new Anim(def.sprite, def.anim), face: 1,
    flash: 0, kx: 0, ky: 0, slowT: 0, freezeT: 0,
    bladeT: -9, frostId: 0,
    dead: false, boss: !!def.boss, state: 'walk', st: 0, t1: 3, t2: 5, t3: 9, done: false, age: 0,
  };
  e.hp = e.maxHp;
  e.anim.t = rand(0, 1);
  Game.enemies.push(e);
  return e;
}

function ringPos(dist) {
  const p = Game.player, a = rand(0, TAU);
  return [p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist * 0.72];
}

// ---------- 맞기 · 죽기 ----------
function hitEnemy(e, dmg, src, kx, ky) {
  if (e.dead) return;
  const crit = Math.random() < 0.1;
  dmg = Math.max(1, Math.round(dmg * Game.player.stats.might * (crit ? 2 : 1) * rand(0.9, 1.1)));
  e.hp -= dmg; e.flash = 0.09;
  Game.run.dmg[src] = (Game.run.dmg[src] || 0) + Math.min(dmg, e.hp + dmg);
  floatText(e.x, e.hy - e.r - 3, String(dmg), crit ? '#ffe14d' : '#ffffff', crit ? 9 : 6.5);
  if (kx || ky) { e.kx += kx * e.def.kb; e.ky += ky * e.def.kb; }
  Sfx.hit();
  if (e.hp <= 0) killEnemy(e);
}

const Corpses = [];   // 쓰러지는 모습 (잠깐 보였다 사라져요)

function killEnemy(e) {
  e.dead = true;
  Game.run.kills++;
  const def = e.def;
  if (def.xp) dropGem(e.x, e.y - 2, Math.round(def.xp * (Game.time > 300 ? 1.5 : 1)));
  const roll = Math.random();
  if (roll < 0.016) Pickups.push({ x: e.x, y: e.y, type: 'heart', t: 0 });
  else if (roll < 0.02) Pickups.push({ x: e.x, y: e.y, type: 'magnet', t: 0 });
  Sfx.kill();
  if (e.type === 'slime') {
    Corpses.push({ d: SPRITES.slime.anims.death, x: e.x, y: e.y, scale: def.scale, flip: e.face < 0, t: 0, dur: 0.7, play: true });
  } else if (!e.boss) {
    Corpses.push({ d: e.anim.def, f: e.anim.frame, x: e.x, y: e.y, scale: def.scale, flip: e.flip, t: 0, dur: 0.16 });
  }
  burst('px', e.x, e.hy, e.boss ? 60 : 5, 15, e.boss ? 160 : 55, { col: def.col, s0: 1.7, s1: 1, life: 0.45, layer: 'norm', vz: 30, g: 160 });
  part('glow', e.x, e.hy, { col: '255,255,255', s0: e.r * 1.6, s1: e.r * 0.5, life: 0.14, a: 0.7 });
  if (e.boss) bossDeath(e);
}

function bossDeath(e) {
  Shake.add(9); Shake.flashNow(0.8);
  Sfx.boom(); Sfx.slam();
  for (let i = 0; i < 10; i++) dropGem(e.x + rand(-30, 30), e.y + rand(-20, 20), e.type === 'demon' ? 30 : 8);
  Pickups.push({ x: e.x, y: e.y + 6, type: 'heart', t: 0 });
  Pickups.push({ x: e.x + 14, y: e.y + 10, type: 'magnet', t: 0 });
  const col = e.type === 'demon' ? '90,220,255' : '255,150,80';
  for (let i = 0; i < 5; i++) part('ring', e.x, e.hy, { s0: 10, s1: 90 + i * 45, w: 5, col: `rgb(${col})`, life: 0.5 + i * 0.14 });
  burst('glow', e.x, e.hy, 40, 20, 170, { col, s0: 9, s1: 1, life: 0.9, drag: 2 });
  burst('spark', e.x, e.hy, 40, 80, 260, { col: '#fff', s0: 1.2, s1: 0.2, life: 0.5, w: 2 });
  part('glow', e.x, e.hy, { col: '255,255,255', s0: 30, s1: 190, life: 0.5, a: 0.9 });
  Corpses.push({ d: e.anim.def, f: e.anim.frame, x: e.x, y: e.y, scale: e.def.scale, flip: e.flip, t: 0, dur: 0.9, boss: true });
  if (Game.boss === e) Game.boss = null;
  if (e.type === 'demon' && e.final) Game.onWin();
}

// ---------- 몬스터가 쏘는 것 (바위, 영혼불) ----------
const EShots = [];
function enemyShot(kind, x, y, ang, speed, dmg, life) {
  EShots.push({ kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: kind === 'rock' ? 5 : 4.5, dmg, life, t: 0, rot: rand(0, TAU), acc: 0 });
}

function updateEShots(dt) {
  const p = Game.player;
  for (let i = EShots.length - 1; i >= 0; i--) {
    const s = EShots[i];
    s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * 9;
    s.acc += dt;
    if (s.acc > 0.04) {
      s.acc = 0;
      if (s.kind === 'soul') part('glow', s.x, s.y, { col: '60,200,255', s0: 5, s1: 1, life: 0.3, a: 0.6, vx: rand(-6, 6), vy: rand(-6, 6) });
      else part('px', s.x, s.y + 3, { col: '#3a2a2a', s0: 1.4, s1: 1, life: 0.25, layer: 'norm' });
    }
    const dx = p.x - s.x, dy = p.y - 9 - s.y;
    if (dx * dx + dy * dy < (s.r + 5) * (s.r + 5) && p.inv <= 0 && p.rollT <= 0) {
      p.hurt(s.dmg);
      s.t = s.life;
      burst('px', s.x, s.y, 6, 20, 60, { col: s.kind === 'soul' ? '#7fe6ff' : '#a8674e', s0: 1.5, s1: 1, life: 0.3, layer: 'norm' });
    }
    if (s.t >= s.life) { EShots[i] = EShots[EShots.length - 1]; EShots.pop(); }
  }
}

function drawEShots(ctx) {      // 도트 바위 (스프라이트 층)
  ctx.imageSmoothingEnabled = false;
  for (const s of EShots) {
    if (s.kind !== 'rock') continue;
    ctx.setTransform(Z, 0, 0, Z, Math.round(s.x * Z) + View.ox, Math.round((s.y - 4) * Z) + View.oy);
    ctx.rotate(Math.floor(s.rot / (Math.PI / 2)) * (Math.PI / 2));
    ctx.drawImage(PIX.rock, -4, -4);
  }
}

function drawEShotsGlow(ctx) {  // 영혼불 (빛 더하기 층)
  for (const s of EShots) {
    if (s.kind !== 'soul') continue;
    const f = 1 + Math.sin(s.t * 30) * 0.15;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glowSprite('40,170,255'), s.x - 11 * f, s.y - 11 * f, 22 * f, 22 * f);
    ctx.drawImage(glowSprite('200,250,255'), s.x - 5, s.y - 5, 10, 10);
  }
  ctx.globalAlpha = 1;
}

// ---------- 바닥 경고 표시 ----------
function warnCircle(x, y, R, dur) {
  addFx({
    layer: 'ground', dur,
    draw(ctx, u) {
      ctx.fillStyle = `rgba(255,40,50,${0.10 + 0.16 * u})`;
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,70,60,${0.25 + 0.2 * u})`;
      ctx.beginPath(); ctx.arc(x, y, R * u, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      drawMagicCircle(ctx, '255,70,60', x, y, R, u * 2, 0.5 + 0.5 * u);
      ctx.globalCompositeOperation = 'source-over';
    },
  });
}

// ---------- 보통 몬스터 움직임 ----------
function updateEnemies(dt) {
  const p = Game.player, list = Game.enemies;
  for (const e of list) e.hy = e.y - e.def.cy;
  Grid.build(list);

  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead) continue;
    e.age += dt;
    e.flash -= dt;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;

    let mul = 1;
    if (e.freezeT > 0) { e.freezeT -= dt; mul = 0; }
    else if (e.slowT > 0) { e.slowT -= dt; mul = 0.45; }

    if (e.boss) {
      (e.type === 'gollux' ? updateGollux : updateDemon)(e, dt, dx, dy, d, mul);
    } else {
      e.x += dx / d * e.speed * mul * dt;
      e.y += dy / d * e.speed * mul * dt;
      if (Math.abs(dx) > 3) e.face = dx > 0 ? 1 : -1;
      // 골렘은 가까이 오면 팔을 휘둘러요.
      if (e.type === 'golem') {
        if (e.state === 'atk') { if (e.anim.done) { e.state = 'walk'; e.anim.play('run'); } }
        else if (d < 30 && mul > 0) { e.state = 'atk'; e.anim.play('attack', 1.4, true); }
      }
      // 너무 멀어지면 화면 밖 가까운 곳으로 다시 데려와요.
      if (d > 470) { const q = ringPos(rand(320, 350)); e.x = q[0]; e.y = q[1]; }
    }

    // 밀려나기
    if (e.kx || e.ky) {
      e.x += e.kx * dt; e.y += e.ky * dt;
      const k = Math.exp(-9 * dt); e.kx *= k; e.ky *= k;
      if (Math.abs(e.kx) + Math.abs(e.ky) < 1) e.kx = e.ky = 0;
    }

    // 서로 겹치지 않게 살짝 밀어내기 (같은 칸에 있는 몬스터끼리만)
    if (!e.boss) {
      const arr = Grid.map.get(e.gk);
      if (arr && arr.length > 1) {
        for (let j = 0; j < arr.length; j++) {
          const o = arr[j];
          if (o === e || o.dead) continue;
          const ox = e.x - o.x, oy = e.y - o.y, rr = (e.r + o.r) * 0.85;
          const od = ox * ox + oy * oy;
          if (od < rr * rr && od > 0.01) {
            const l = Math.sqrt(od), push = (rr - l) * 4 * dt * (o.boss ? 3 : 1);
            e.x += ox / l * push; e.y += oy / l * push;
          }
        }
      }
    }

    // 기사와 닿으면 피해
    const cx = p.x - e.x, cy = p.y - 9 - e.hy, rr = e.r + p.r - 1;
    if (cx * cx + cy * cy < rr * rr) p.hurt(e.dmg);

    e.flip = (e.face > 0) !== SPRITES[e.def.sprite].faceRight;
    e.anim.update(dt * (mul === 0 ? 0 : mul < 1 ? 0.6 : 1));
  }

  // 죽은 몬스터 치우기
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].dead) { list[i] = list[list.length - 1]; list.pop(); }
  }
  for (let i = Corpses.length - 1; i >= 0; i--) {
    Corpses[i].t += dt;
    if (Corpses[i].t >= Corpses[i].dur) Corpses.splice(i, 1);
  }
}

// ---------- 바위 거인: 내려찍기 + 바위 던지기 ----------
function updateGollux(e, dt, dx, dy, d, mul) {
  const p = Game.player;
  const rage = e.hp < e.maxHp * 0.5;
  e.t1 -= dt; e.t2 -= dt;
  if (e.state === 'walk') {
    e.x += dx / d * e.speed * (rage ? 1.3 : 1) * mul * dt;
    e.y += dy / d * e.speed * (rage ? 1.3 : 1) * mul * dt;
    if (Math.abs(dx) > 4) e.face = dx > 0 ? 1 : -1;
    e.anim.play('walk');
    if (d < 74 && e.t1 <= 0) {            // 내려찍기 준비
      e.state = 'slam'; e.done = false;
      e.anim.play('attack', 0.85, true);
      e.sx = e.x + e.face * 50; e.sy = e.y - 4;
      warnCircle(e.sx, e.sy, 54, 0.5);
    } else if (d > 90 && e.t2 <= 0) {     // 바위 던지기 준비
      e.state = 'throw'; e.st = 0.5; e.done = false;
      e.anim.play('hit', 0.7, true);
      part('ring', e.x, e.hy, { s0: 50, s1: 8, w: 2, col: '#ff8a5a', life: 0.5 });
    }
  } else if (e.state === 'slam') {
    if (!e.done && e.anim.frame >= 5) {
      e.done = true;
      Sfx.slam(); Shake.add(7);
      if (Math.hypot(p.x - e.sx, p.y - e.sy) < 54 + p.r) p.hurt(e.dmg * 1.4);
      part('ring', e.sx, e.sy, { s0: 10, s1: 80, w: 5, col: '#ffd0a0', life: 0.45, layer: 'ground' });
      part('ring', e.sx, e.sy, { s0: 6, s1: 60, w: 3, col: '#fff', life: 0.3 });
      burst('smoke', e.sx, e.sy, 14, 20, 80, { col: '120,100,90', s0: 5, s1: 16, life: 0.7, a: 0.5, layer: 'norm', drag: 3 });
      burst('px', e.sx, e.sy, 24, 30, 120, { col: '#7b3f35', s0: 2, s1: 1, life: 0.6, layer: 'norm', vz: 70, g: 260 });
      decal('scorch', e.sx, e.sy, 50, 5);
      const n = rage ? 12 : 8;
      for (let i = 0; i < n; i++) enemyShot('rock', e.sx, e.sy, i / n * TAU + rand(-0.1, 0.1), 62, 12, 2.2);
    }
    if (e.anim.done) { e.state = 'walk'; e.t1 = rage ? 2.4 : 3.4; }
  } else if (e.state === 'throw') {
    e.st -= dt;
    if (!e.done && e.st <= 0) {
      e.done = true;
      const a = Math.atan2(p.y - 9 - e.hy, p.x - e.x), n = rage ? 5 : 3;
      for (let i = 0; i < n; i++) enemyShot('rock', e.x, e.hy, a + (i - (n - 1) / 2) * 0.22, 105, 14, 3.2);
      Sfx.roll();
    }
    if (e.st <= -0.3) { e.state = 'walk'; e.t2 = rage ? 3.5 : 5.5; }
  }
}

// ---------- 날개 악마: 푸른 숨결 + 영혼불 고리 + 조준 사격 ----------
function demonBreathZone(e) {
  return { x0: e.x + e.face * 28, x1: e.x + e.face * 136, y: e.y - 10, r: 25 };
}

function updateDemon(e, dt, dx, dy, d, mul) {
  const p = Game.player;
  const rage = e.hp < e.maxHp * 0.5;
  e.t1 -= dt; e.t2 -= dt; e.t3 -= dt;
  if (e.state === 'walk') {
    // 기사 옆 100칸쯤에 자리를 잡으려고 해요 (숨결이 닿는 거리).
    const side = e.x >= p.x ? 1 : -1;
    const tx = p.x + side * 96 - e.x, ty = p.y + 6 - e.y, td = Math.hypot(tx, ty) || 1;
    const sp = e.speed * (rage ? 1.35 : 1) * mul;
    if (td > 4) { e.x += tx / td * sp * dt; e.y += ty / td * sp * dt; }
    e.face = dx > 0 ? 1 : -1;
    e.anim.play('idle');
    if (e.t1 <= 0 && Math.abs(dy) < 34 && Math.abs(dx) > 40 && Math.abs(dx) < 150) {
      e.state = 'breath'; e.done = false;
      e.anim.play('attack', 0.62, true);
      const z = demonBreathZone(e);
      addFx({                               // 숨결이 닿을 자리를 미리 붉게 보여 줘요.
        layer: 'ground', dur: 0.66,
        draw(ctx, u) {
          ctx.strokeStyle = `rgba(255,50,60,${0.14 + 0.2 * u})`;
          ctx.lineCap = 'round'; ctx.lineWidth = z.r * 2;
          ctx.beginPath(); ctx.moveTo(z.x0, z.y); ctx.lineTo(z.x1, z.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,90,80,${0.3 + 0.3 * u})`;
          ctx.lineWidth = z.r * 2 * u;
          ctx.beginPath(); ctx.moveTo(z.x0, z.y); ctx.lineTo(lerp(z.x0, z.x1, u), z.y); ctx.stroke();
          ctx.lineCap = 'butt';
        },
      });
      Sfx.warn();
    } else if (e.t2 <= 0) {                 // 영혼불 고리
      e.t2 = rage ? 3.4 : 5;
      const n = rage ? 18 : 12, off = rand(0, TAU);
      for (let i = 0; i < n; i++) enemyShot('soul', e.x, e.hy, off + i / n * TAU, 74, 12, 4);
      if (rage) for (let i = 0; i < n; i++) enemyShot('soul', e.x, e.hy, off + (i + 0.5) / n * TAU, 50, 12, 5);
      part('ring', e.x, e.hy, { s0: 8, s1: 70, w: 4, col: '#7fe6ff', life: 0.4 });
      part('glow', e.x, e.hy, { col: '60,200,255', s0: 20, s1: 70, life: 0.35, a: 0.8 });
      Sfx.bolt();
    } else if (e.t3 <= 0) {                 // 조준 사격
      e.t3 = rage ? 1.8 : 2.8;
      const a = Math.atan2(p.y - 9 - e.hy, p.x - e.x);
      for (let i = -1; i <= 1; i++) enemyShot('soul', e.x, e.hy, a + i * 0.2, 112, 12, 3.5);
      Sfx.bolt();
      if (rage && Math.random() < 0.3) {    // 화가 나면 주머니쥐 떼를 불러요.
        for (let i = 0; i < 12; i++) {
          const an = i / 12 * TAU;
          spawnEnemy('opossum', p.x + Math.cos(an) * 300, p.y + Math.sin(an) * 210, hpScale(Game.time));
        }
      }
    }
  } else if (e.state === 'breath') {
    const f = e.anim.frame;
    if (f >= 6 && f <= 9) {
      const z = demonBreathZone(e);
      if (!e.done) { e.done = true; Sfx.breath(); Shake.add(4); }
      // 숨결에 닿았는지: 선분까지의 거리로 계산해요.
      const lo = Math.min(z.x0, z.x1), hi = Math.max(z.x0, z.x1);
      const qx = clamp(p.x, lo, hi);
      if (Math.hypot(p.x - qx, p.y - 6 - z.y) < z.r + p.r) p.hurt(e.dmg);
      for (let i = 0; i < 3; i++) {
        const u = Math.random();
        part('glow', lerp(z.x0, z.x1, u), z.y + rand(-z.r, z.r) * 0.8, { col: pick(['40,190,255', '120,230,255', '30,120,255']), s0: rand(6, 12), s1: 2, life: 0.4, vx: e.face * rand(30, 90), vy: rand(-25, 5), a: 0.7 });
      }
      if (Math.random() < 0.5) part('px', lerp(z.x0, z.x1, Math.random()), z.y + rand(-z.r, z.r), { col: '#c8f6ff', s0: 1.5, s1: 1, life: 0.4, vy: -30, vx: e.face * 40 });
    }
    if (e.anim.done) { e.state = 'walk'; e.t1 = rage ? 3.2 : 5; decal('ice', e.x + e.face * 82, e.y - 8, 56, 3); }
  }
}

// ---------- 그리기 ----------
function drawShadow(ctx, x, y, r) {
  ctx.drawImage(glowSprite('0,0,0'), x - r * 1.5, y - r * 0.55, r * 3, r * 1.1);
}

function drawEnemy(ctx, e) {
  const d = e.anim.def, f = e.anim.frame;
  const y = e.def.fly ? e.y - 8 + Math.round(Math.sin(e.age * 2.4) * 3) : e.y;
  const src = e.flash > 0 ? d.white : null;
  drawSprite(ctx, d, f, e.x, y, e.def.scale, e.flip, src);
  if (!src && (e.slowT > 0 || e.freezeT > 0)) {
    ctx.globalAlpha = e.freezeT > 0 ? 0.75 : 0.45;
    drawSprite(ctx, d, f, e.x, y, e.def.scale, e.flip, d.ice);
    ctx.globalAlpha = 1;
  }
}

function drawCorpses(ctx) {
  for (const c of Corpses) {
    const u = c.t / c.dur;
    if (c.play) {
      ctx.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
      drawSprite(ctx, c.d, Math.min(c.d.frames - 1, Math.floor(c.t * 16)), c.x, c.y, c.scale, c.flip);
    } else {
      ctx.globalAlpha = (1 - u) * (c.boss ? 1 : 0.55);
      drawSprite(ctx, c.d, c.f, c.x + (c.boss ? rand(-2, 2) : 0), c.y, c.scale, c.flip, c.d.white);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- 등장 연출가: 시간에 따라 몬스터를 내보내요 ----------
const FINAL_TIME = 480;   // 8분에 최종 보스

const Director = {
  acc: 0, next: 0, events: [],

  reset() {
    this.acc = 0; this.next = 0;
    this.events = [
      { t: 75,  fn: () => this.swarm('opossum', 22, '주머니쥐 떼가 몰려온다!') },
      { t: 150, fn: () => this.swarm('slime', 20, '슬라임이 사방에서 튀어나온다!') },
      { t: 205, fn: () => this.swarm('opossum', 34, '주머니쥐 떼가 몰려온다!') },
      { t: 236, fn: () => UI.banner('⚠ 땅이 흔들린다…', '바위 거인이 다가온다') },
      { t: 240, fn: () => this.boss('gollux', 1, true) },
      { t: 320, fn: () => this.swarm('golem', 9, '갑옷 골렘 부대!') },
      { t: 375, fn: () => { UI.banner('⚠ 바위 거인 둘!', '도망칠 곳을 찾아라'); this.boss('gollux', 0.7, false); this.boss('gollux', 0.7, false); } },
      { t: 430, fn: () => this.swarm('slime', 44, '슬라임 대군!') },
      { t: FINAL_TIME - 5, fn: () => UI.banner('⚠ 하늘이 갈라진다…', '날개 악마 강림') },
      { t: FINAL_TIME, fn: () => { const b = this.boss('demon', 1, true); b.final = true; } },
    ];
  },

  swarm(type, n, msg) {
    const p = Game.player, off = rand(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = off + i / n * TAU;
      spawnEnemy(type, p.x + Math.cos(a) * 310, p.y + Math.sin(a) * 215, hpScale(Game.time));
    }
    UI.banner(msg, '');
    Sfx.warn();
  },

  boss(type, hpMul, bar) {
    const q = ringPos(300);
    // 보스 체력은 기사의 레벨이 아니라 시간에 맞춰져 있어요.
    const e = spawnEnemy(type, q[0], q[1], hpMul * (type === 'gollux' ? hpScale(Game.time) / hpScale(240) : 1));
    if (bar) { Game.boss = e; Sfx.warn(); }
    return e;
  },

  pickType(t) {
    const r = Math.random();
    if (t < 45) return 'opossum';
    if (t < 130) return r < 0.6 ? 'opossum' : 'slime';
    if (t < 240) return r < 0.45 ? 'opossum' : r < 0.92 ? 'slime' : 'golem';
    if (t < 360) return r < 0.34 ? 'opossum' : r < 0.74 ? 'slime' : 'golem';
    return r < 0.3 ? 'opossum' : r < 0.66 ? 'slime' : 'golem';
  },

  update(dt) {
    const t = Game.time;
    while (this.next < this.events.length && t >= this.events[this.next].t) this.events[this.next++].fn();
    let cap = Math.min(210, 12 + t * 0.44);
    let rate = 1.3 + t * 0.024;
    if (Game.boss && Game.boss.type === 'demon') { cap *= 0.45; rate *= 0.5; }
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      if (Game.enemies.length >= cap) { this.acc = 0; break; }
      const q = ringPos(rand(320, 350));
      spawnEnemy(this.pickType(t), q[0], q[1], hpScale(t));
    }
  },
};
