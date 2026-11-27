'use strict';
// =============================================================
//  스킬(무기) 7가지와 패시브 8가지
//  스킬 이펙트는 그림 파일 없이 전부 여기서 직접 그려요.
// =============================================================

// ---------- 레벨별 숫자 (1~6레벨) ----------
const WSTAT = {
  slash:     { dmg: [14, 19, 19, 25, 25, 34], n: [1, 1, 2, 2, 2, 3], R: [48, 48, 52, 58, 58, 66], cd: [1.15, 1.1, 1.1, 1.0, 0.9, 0.8] },
  blades:    { dmg: [8, 9, 12, 14, 18, 24], n: [2, 3, 3, 4, 4, 6], R: [40, 40, 44, 44, 50, 54], sp: [2.6, 2.6, 3.0, 3.0, 3.4, 3.8] },
  lightning: { dmg: [26, 26, 34, 34, 44, 54], n: [1, 2, 2, 3, 3, 4], chain: [0, 0, 1, 2, 2, 3], cd: [2.4, 2.4, 2.2, 2.2, 2.0, 1.7] },
  meteor:    { dmg: [42, 56, 56, 72, 72, 96], n: [1, 1, 2, 2, 3, 3], R: [40, 40, 44, 48, 48, 56], cd: [4, 3.8, 3.8, 3.6, 3.4, 3.0] },
  frost:     { dmg: [12, 16, 16, 22, 22, 30], R: [80, 80, 95, 95, 110, 125], slow: [2, 2.5, 2.5, 3, 3, 3.5], cd: [5, 5, 4.6, 4.6, 4.2, 3.6] },
  bolt:      { dmg: [15, 15, 20, 20, 26, 30], n: [1, 2, 2, 3, 3, 5], pierce: [0, 0, 1, 1, 2, 2], cd: [1.1, 1.1, 1.05, 1.0, 0.95, 0.8] },
  sanctum:   { dmg: [5, 6, 9, 10, 13, 18], R: [46, 52, 52, 60, 60, 72] },
};

// ---------- 고를 수 있는 강화 목록 ----------
const UPGRADES = {
  slash:     { kind: 'weapon', max: 6, name: '달빛 검기', col: '#9fd0ff',
    desc: ['가까운 적을 향해 초승달 검기로 벤다', '피해 증가', '반대쪽도 한 번 더 벤다', '날아가는 검기를 쏜다', '더 빨리 벤다', '세 번 베고 피해 대폭 증가'] },
  blades:    { kind: 'weapon', max: 6, name: '수호 성검', col: '#ffd76a',
    desc: ['성검 2자루가 주위를 돌며 벤다', '성검 3자루', '피해·속도 증가', '성검 4자루', '더 넓게, 더 세게', '성검 6자루'] },
  lightning: { kind: 'weapon', max: 6, name: '천벌 번개', col: '#b7c8ff',
    desc: ['하늘에서 번개가 적에게 내리친다', '번개 2줄기', '옆의 적에게 번개가 옮겨 간다', '번개 3줄기, 2번 옮겨 감', '피해 증가', '번개 4줄기, 3번 옮겨 감'] },
  meteor:    { kind: 'weapon', max: 6, name: '유성 낙하', col: '#ff9a50',
    desc: ['유성이 떨어져 크게 폭발한다', '피해 증가', '유성 2개', '폭발 자리에 불길이 남는다', '유성 3개', '더 크고 강한 폭발'] },
  frost:     { kind: 'weapon', max: 6, name: '서리 파동', col: '#9fe8ff',
    desc: ['얼음 고리가 퍼지며 적을 느리게 한다', '피해 증가', '더 넓게 퍼진다', '피해 증가, 더 오래 느려짐', '더 넓게, 더 자주', '적을 잠깐 완전히 얼린다'] },
  bolt:      { kind: 'weapon', max: 6, name: '비전 화살', col: '#c0a0ff',
    desc: ['적을 쫓아가는 마법 화살을 쏜다', '화살 2발', '적 하나를 꿰뚫는다', '화살 3발', '적 둘을 꿰뚫는다', '화살 5발'] },
  sanctum:   { kind: 'weapon', max: 6, name: '빛의 성역', col: '#ffe9a0',
    desc: ['발밑 마법진이 닿은 적을 계속 태운다', '더 넓게', '피해 증가', '더 넓게', '피해 증가', '훨씬 넓게, 적을 밀어낸다'] },

  might:  { kind: 'passive', max: 5, name: '힘의 문장',   col: '#ff7a6a', desc: '모든 피해 +12%' },
  haste:  { kind: 'passive', max: 5, name: '시간의 모래', col: '#ffd76a', desc: '스킬 대기 시간 -8%' },
  area:   { kind: 'passive', max: 5, name: '확장의 룬',   col: '#b0a0ff', desc: '스킬 범위 +10%' },
  boots:  { kind: 'passive', max: 5, name: '바람 장화',   col: '#8fe0b0', desc: '이동 속도 +8%' },
  heart:  { kind: 'passive', max: 5, name: '생명의 그릇', col: '#ff5a7a', desc: '최대 체력 +25' },
  magnet: { kind: 'passive', max: 5, name: '자석 부적',   col: '#ff8a98', desc: '보석을 줍는 범위 +40%' },
  regen:  { kind: 'passive', max: 5, name: '회복의 반지', col: '#7dff9a', desc: '1초마다 체력 +0.6' },
  armor:  { kind: 'passive', max: 5, name: '강철 갑옷',   col: '#b8c4d8', desc: '받는 피해 -8%' },
};
const WEAPON_IDS = Object.keys(UPGRADES).filter((k) => UPGRADES[k].kind === 'weapon');

function upgradeDesc(id, lv) {
  const u = UPGRADES[id];
  return u.kind === 'weapon' ? u.desc[lv - 1] : u.desc;
}

// ---------- 공통 작은 이펙트 ----------
function hitSpark(x, y, rgb) {
  part('star', x, y, { col: rgb, s0: 10, s1: 3, life: 0.13 });
  for (let i = 0; i < 2; i++) {
    const a = rand(0, TAU);
    part('px', x, y, { col: `rgb(${rgb})`, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, s0: 1.4, s1: 1, life: 0.2 });
  }
}

// 번개 모양 만들기: 선분의 가운데를 계속 옆으로 밀어서 꺾어요.
function makeBolt(x0, y0, x1, y1, jag) {
  let pts = [[x0, y0], [x1, y1]];
  for (let k = 0; k < 4; k++) {
    const n = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, off = rand(-1, 1) * jag;
      n.push([(a[0] + b[0]) / 2 - dy / l * off, (a[1] + b[1]) / 2 + dx / l * off], b);
    }
    pts = n; jag *= 0.52;
  }
  return pts;
}
function strokePts(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}
// 번개 한 줄기: 넓은 빛 → 색 선 → 하얀 심
function drawBolt(ctx, pts, a, w) {
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  ctx.globalAlpha = a * 0.22; ctx.strokeStyle = 'rgb(90,130,255)'; ctx.lineWidth = 7 * w; strokePts(ctx, pts);
  ctx.globalAlpha = a * 0.6;  ctx.strokeStyle = 'rgb(150,180,255)'; ctx.lineWidth = 2.6 * w; strokePts(ctx, pts);
  ctx.globalAlpha = a;        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1 * w; strokePts(ctx, pts);
}

// 초승달 검기: u 가 0→1 로 가는 동안 칼끝이 먼저 돌고 꼬리가 따라와요.
function drawCrescent(ctx, x, y, ang, R, arc, u, dir, rgb, alphaMul) {
  const hu = easeOut(Math.min(1, u / 0.42)), tu = u < 0.28 ? 0 : easeIn((u - 0.28) / 0.72);
  const head = lerp(-arc / 2, arc / 2, hu), tail = lerp(-arc / 2, arc / 2, tu);
  if (head - tail < 0.04) return;
  const N = 18;
  const alpha = (u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5) * (alphaMul || 1);
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = ang + dir * lerp(tail, head, i / N);
    ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  for (let i = N; i >= 0; i--) {
    const f = i / N, a = ang + dir * lerp(tail, head, f);
    const w = R * 0.44 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 0.96 + 0.02)), 0.7) * (0.25 + 0.75 * f);
    ctx.lineTo(x + Math.cos(a) * (R - w), y + Math.sin(a) * (R - w));
  }
  ctx.closePath();
  const gr = ctx.createRadialGradient(x, y, R * 0.5, x, y, R);
  gr.addColorStop(0, `rgba(${rgb},0)`);
  gr.addColorStop(0.5, `rgba(${rgb},0.45)`);
  gr.addColorStop(0.86, 'rgba(255,255,255,0.95)');
  gr.addColorStop(1, '#ffffff');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gr; ctx.fill();
  // 바깥 날: 번지는 빛 + 하얀 선
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = ang + dir * lerp(tail, head, i / N);
    ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * 0.3; ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = 6; ctx.stroke();
  ctx.globalAlpha = alpha; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.globalAlpha = 1;
}

// 날아가는 검기 (좌우가 같은 초승달)
function drawWave(ctx, x, y, ang, R, alpha) {
  const cx = x - Math.cos(ang) * R * 0.75, cy = y - Math.sin(ang) * R * 0.75, N = 12, span = 1.05;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const a = ang + lerp(-span, span, i / N); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); }
  for (let i = N; i >= 0; i--) {
    const f = lerp(-1, 1, i / N), a = ang + f * span, r = R - R * 0.4 * Math.cos(f * Math.PI / 2);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  const gr = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
  gr.addColorStop(0, 'rgba(120,180,255,0)'); gr.addColorStop(0.6, 'rgba(150,200,255,0.6)'); gr.addColorStop(1, '#fff');
  ctx.globalAlpha = alpha; ctx.fillStyle = gr; ctx.fill();
  ctx.globalAlpha = alpha * 0.5;
  ctx.drawImage(glowSprite('120,180,255'), x - R, y - R, R * 2, R * 2);
  ctx.globalAlpha = 1;
}

// ---------- 기사가 쏘는 것 (비전 화살, 날아가는 검기) ----------
const Shots = [];

function updateShots(dt) {
  for (let i = Shots.length - 1; i >= 0; i--) {
    const s = Shots[i];
    s.t += dt;
    if (s.kind === 'bolt') {
      // 목표를 향해 조금씩 방향을 틀어요.
      if (!s.target || s.target.dead) s.target = nearestEnemy(s.x, s.y, 220, s.hit);
      if (s.target) {
        const want = Math.atan2(s.target.hy - s.y, s.target.x - s.x);
        let diff = want - s.ang;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        const turn = (6 + s.t * 14) * dt;
        s.ang += clamp(diff, -turn, turn);
      }
      s.sp = Math.min(260, s.sp + 320 * dt);
      s.trail.push(s.x, s.y);
      if (s.trail.length > 22) s.trail.splice(0, 2);
      if (Math.random() < 0.5) part('px', s.x, s.y, { col: pick(['#d8c4ff', '#9a7bff', '#ffffff']), s0: 1.2, s1: 1, life: 0.3, vx: rand(-12, 12), vy: rand(-12, 12) });
    }
    s.x += Math.cos(s.ang) * s.sp * dt; s.y += Math.sin(s.ang) * s.sp * dt;
    let dead = s.t >= s.life;
    Grid.query(s.x, s.y, s.r, (e) => {
      if (dead || s.hit.has(e)) return;
      s.hit.add(e);
      if (s.kind === 'bolt') {
        hitEnemy(e, s.dmg, 'bolt', Math.cos(s.ang) * 50, Math.sin(s.ang) * 50);
        part('ring', s.x, s.y, { s0: 3, s1: 20, w: 2.5, col: '#c0a0ff', life: 0.25 });
        part('glow', s.x, s.y, { col: '150,100,255', s0: 16, s1: 4, life: 0.2 });
        burst('spark', s.x, s.y, 6, 60, 170, { col: '#e6dcff', s0: 1, s1: 0.2, life: 0.25 });
        hitSpark(s.x, s.y, '200,170,255');
        if (--s.pierce < 0) dead = true; else s.target = null;
      } else {
        hitEnemy(e, s.dmg, 'slash', Math.cos(s.ang) * 70, Math.sin(s.ang) * 70);
        hitSpark(e.x, e.hy, '170,210,255');
      }
    });
    if (dead) { Shots[i] = Shots[Shots.length - 1]; Shots.pop(); }
  }
}

function drawShots(ctx) {
  for (const s of Shots) {
    if (s.kind === 'wave') {
      const a = s.t < 0.08 ? s.t / 0.08 : s.t > s.life - 0.15 ? (s.life - s.t) / 0.15 : 1;
      drawWave(ctx, s.x, s.y, s.ang, s.R, a);
      continue;
    }
    // 화살 꼬리: 뒤로 갈수록 가늘고 흐려지는 리본
    const tr = s.trail, n = tr.length / 2;
    ctx.lineCap = 'round';
    for (let i = 1; i < n; i++) {
      const f = i / n;
      ctx.globalAlpha = f * 0.75;
      ctx.strokeStyle = f > 0.7 ? '#e9e0ff' : f > 0.35 ? '#a98bff' : '#6a4fe0';
      ctx.lineWidth = 0.6 + f * 2.6;
      ctx.beginPath(); ctx.moveTo(tr[i * 2 - 2], tr[i * 2 - 1]); ctx.lineTo(tr[i * 2], tr[i * 2 + 1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(glowSprite('140,100,255'), s.x - 10, s.y - 10, 20, 20);
    const st = 7 + Math.sin(s.t * 40) * 1.5;
    ctx.drawImage(starSprite('200,170,255'), s.x - st, s.y - st, st * 2, st * 2);
    ctx.drawImage(glowSprite('255,255,255'), s.x - 3.5, s.y - 3.5, 7, 7);
  }
}

// ---------- 스킬 ----------
const Weapons = {
  timers: {}, bladeAng: 0, sancT: 0, novaId: 1, sparkAcc: 0,

  reset() {
    this.timers = { slash: 0.5, lightning: 1, meteor: 1.5, frost: 1, bolt: 0.6 };
    this.bladeAng = 0; this.sancT = 0; this.sparkAcc = 0;
    Shots.length = 0;
  },

  update(dt) {
    const L = Game.levels, st = Game.player.stats;
    for (const id of ['slash', 'lightning', 'meteor', 'frost', 'bolt']) {
      if (!L[id]) continue;
      this.timers[id] -= dt;
      if (this.timers[id] <= 0) {
        this.timers[id] = WSTAT[id].cd[L[id] - 1] * st.cd;
        this[id](L[id] - 1, st);
      }
    }
    if (L.blades) this.blades(dt, L.blades - 1, st);
    if (L.sanctum) this.sanctum(dt, L.sanctum - 1, st);
    updateShots(dt);
  },

  // ===== 1. 달빛 검기 =====
  slash(i, st) {
    const p = Game.player, S = WSTAT.slash;
    const tgt = nearestEnemy(p.x, p.y - 9, 130);
    const ang = tgt ? Math.atan2(tgt.hy - (p.y - 9), tgt.x - p.x) : (p.facing > 0 ? 0 : Math.PI);
    p.swing(Math.cos(ang));
    const R = S.R[i] * st.area, n = S.n[i];
    this.doSlash(ang, R, S.dmg[i], 1, i >= 3);
    if (n >= 2) Game.after(0.16, () => this.doSlash(ang + Math.PI, R, S.dmg[i], -1, false));
    if (n >= 3) Game.after(0.32, () => this.doSlash(ang, R * 1.25, S.dmg[i] * 1.3, -1, true));
  },

  doSlash(ang, R, dmg, dir, wave) {
    const p = Game.player;
    if (p.dead) return;
    const x = p.x, y = p.y - 9, arc = 2.7;
    Grid.query(x, y, R, (e) => {
      let diff = Math.atan2(e.hy - y, e.x - x) - ang;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      const d = Math.hypot(e.x - x, e.hy - y);
      if (Math.abs(diff) < arc / 2 + 0.15 || d < e.r + 12) {
        hitEnemy(e, dmg, 'slash', Math.cos(ang) * 95, Math.sin(ang) * 95);
        hitSpark(e.x, e.hy, '190,220,255');
      }
    });
    addFx({
      dur: 0.3,
      draw(ctx, u) {
        const cx = p.x, cy = p.y - 9;
        drawCrescent(ctx, cx, cy, ang, R, arc, u, dir, '120,180,255');
        drawCrescent(ctx, cx, cy, ang, R * 0.7, arc * 0.8, Math.max(0, u - 0.08), dir, '170,150,255', 0.45);
      },
    });
    // 칼끝에서 튀는 빛 조각
    for (let k = 0; k < 10; k++) {
      const a = ang + dir * rand(-arc / 2, arc / 2), rr = R * rand(0.75, 1), s = rand(30, 110);
      part(k < 3 ? 'star' : 'px', x + Math.cos(a) * rr, y + Math.sin(a) * rr, {
        col: k < 3 ? '170,210,255' : pick(['#ffffff', '#bfe0ff', '#8fb8ff']),
        vx: Math.cos(a) * s, vy: Math.sin(a) * s, s0: k < 3 ? 6 : 1.5, s1: 1, life: rand(0.2, 0.45), drag: 3,
      });
    }
    part('glow', x + Math.cos(ang) * R * 0.6, y + Math.sin(ang) * R * 0.6, { col: '120,170,255', s0: R * 0.8, s1: R * 0.4, life: 0.2, a: 0.35 });
    Sfx.slash();
    if (wave) {
      Shots.push({ kind: 'wave', x: x + Math.cos(ang) * R * 0.5, y: y + Math.sin(ang) * R * 0.5, ang, sp: 250, R: R * 0.5, r: R * 0.42, dmg: dmg * 0.45, life: 0.6, t: 0, hit: new Set() });
    }
  },

  // ===== 2. 수호 성검 =====
  bladeList(i, st) {
    const p = Game.player, S = WSTAT.blades, n = S.n[i], R = S.R[i] * st.area, out = [];
    for (let k = 0; k < n; k++) {
      const a = this.bladeAng + k / n * TAU;
      out.push({ a, x: p.x + Math.cos(a) * R, y: p.y - 9 + Math.sin(a) * R, R });
    }
    return out;
  },

  blades(dt, i, st) {
    const S = WSTAT.blades;
    this.bladeAng += S.sp[i] * dt;
    this.sparkAcc += dt;
    const emit = this.sparkAcc > 0.05;
    if (emit) this.sparkAcc = 0;
    for (const b of this.bladeList(i, st)) {
      Grid.query(b.x, b.y, 9, (e) => {
        if (Game.time - e.bladeT < 0.42) return;
        e.bladeT = Game.time;
        hitEnemy(e, S.dmg[i], 'blades', Math.cos(b.a) * 70, Math.sin(b.a) * 70);
        hitSpark(e.x, e.hy, '255,225,140');
        burst('spark', b.x, b.y, 4, 50, 140, { col: '#fff0b8', s0: 1, s1: 0.2, life: 0.22 });
        Sfx.blade();
      });
      if (emit) part('px', b.x + rand(-3, 3), b.y + rand(-3, 3), { col: pick(['#fff3b0', '#ffd76a', '#ffffff']), s0: 1.3, s1: 1, life: 0.35, vy: -8 });
    }
  },

  // ===== 3. 천벌 번개 =====
  lightning(i) {
    const S = WSTAT.lightning;
    const used = new Set();
    for (let k = 0; k < S.n[i]; k++) {
      Game.after(k * 0.09, () => {
        const e = randomEnemyOnScreen();
        if (!e || e.dead) return;
        this.strike(e.x, e.hy, S.dmg[i]);
        // 옆의 적에게 옮겨 가기
        let from = e, left = S.chain[i];
        used.add(e);
        while (left-- > 0) {
          const nx = nearestEnemy(from.x, from.hy, 95, used);
          if (!nx) break;
          used.add(nx);
          this.arc(from.x, from.hy, nx.x, nx.hy);
          hitEnemy(nx, S.dmg[i] * 0.6, 'lightning', 0, 0);
          hitSpark(nx.x, nx.hy, '190,210,255');
          from = nx;
        }
      });
    }
  },

  strike(x, y, dmg) {
    Grid.query(x, y, 18, (e) => hitEnemy(e, dmg, 'lightning', 0, 0));
    const top = [x + rand(-50, 50), y - 290];
    const build = () => {
      const main = makeBolt(top[0], top[1], x, y, 26);
      const br = [];
      for (let k = 0; k < 3; k++) {
        const s = main[randInt(3, main.length - 5)], a = Math.PI / 2 + rand(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1), l = rand(30, 70);
        br.push(makeBolt(s[0], s[1], s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l, 9));
      }
      return { main, br };
    };
    let shape = build(), again = false;
    addFx({
      dur: 0.24,
      draw(ctx, u) {
        if (u > 0.35 && !again) { again = true; shape = build(); }   // 한 번 더 번쩍
        const a = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65;
        drawBolt(ctx, shape.main, a, 1);
        for (const b of shape.br) drawBolt(ctx, b, a * 0.7, 0.55);
        ctx.globalAlpha = a;
        ctx.drawImage(glowSprite('170,200,255'), x - 26, y - 26, 52, 52);
        ctx.drawImage(glowSprite('255,255,255'), x - 10, y - 10, 20, 20);
      },
    });
    part('ring', x, y, { s0: 4, s1: 36, w: 3, col: '#cfe2ff', life: 0.3 });
    part('ring', x, y, { s0: 2, s1: 22, w: 2, col: '#8fb0ff', life: 0.45, layer: 'ground' });
    burst('spark', x, y, 12, 90, 260, { col: '#e8f2ff', s0: 1.1, s1: 0.2, life: 0.3, w: 1.4 });
    burst('px', x, y, 8, 30, 100, { col: '#bcd4ff', s0: 1.5, s1: 1, life: 0.4, vz: 50, g: 220 });
    decal('scorch', x, y + 2, 15, 2.5);
    Shake.add(2); Shake.flashNow(0.07, '170,200,255');
    Sfx.zap();
  },

  arc(x0, y0, x1, y1) {
    let pts = makeBolt(x0, y0, x1, y1, 10);
    addFx({ dur: 0.2, draw(ctx, u) { drawBolt(ctx, pts, 1 - u, 0.7); } });
  },

  // ===== 4. 유성 낙하 =====
  meteor(i, st) {
    const S = WSTAT.meteor, p = Game.player;
    for (let k = 0; k < S.n[i]; k++) {
      Game.after(k * 0.28, () => {
        const e = randomEnemyOnScreen();
        const tx = e ? e.x : p.x + rand(-90, 90), ty = e ? e.y : p.y + rand(-60, 60);
        this.dropMeteor(tx, ty, S.R[i] * st.area, S.dmg[i], i >= 3);
      });
    }
  },

  dropMeteor(tx, ty, R, dmg, burn) {
    const FALL = 0.55, sx = tx + 150, sy = ty - 270;
    Sfx.meteorFall();
    // 떨어질 자리의 마법진
    addFx({
      layer: 'ground', dur: FALL,
      draw(ctx, u) {
        ctx.globalCompositeOperation = 'lighter';
        drawMagicCircle(ctx, '255,140,60', tx, ty, R * (1.25 - 0.3 * u), u * 3, 0.25 + 0.6 * u);
        ctx.globalCompositeOperation = 'source-over';
      },
    });
    // 떨어지는 유성
    let acc = 0;
    addFx({
      dur: FALL,
      update(dt) {
        const u = easeIn(Math.min(1, this.t / FALL)), x = lerp(sx, tx, u), y = lerp(sy, ty, u);
        acc += dt;
        while (acc > 0.012) {
          acc -= 0.012;
          part('glow', x + rand(-3, 3), y + rand(-3, 3), { col: pick(['255,120,30', '255,190,70', '255,70,20']), s0: rand(5, 9), s1: 1, life: rand(0.25, 0.5), vx: rand(-10, 25), vy: rand(-25, 5) });
          if (Math.random() < 0.4) part('smoke', x, y, { col: '50,40,48', s0: 4, s1: 11, life: 0.7, a: 0.4, layer: 'norm', vx: rand(5, 20), vy: rand(-22, -6) });
          if (Math.random() < 0.5) part('px', x, y, { col: pick(['#ffd08a', '#ff8a3a']), s0: 1.4, s1: 1, life: 0.4, vx: rand(-30, 40), vy: rand(-40, 10) });
        }
        if (this.t >= FALL && !this.hit) { this.hit = true; Weapons.explode(tx, ty, R, dmg, burn); }
      },
      draw(ctx, uu) {
        const u = easeIn(uu), x = lerp(sx, tx, u), y = lerp(sy, ty, u);
        const dx = sx - tx, dy = sy - ty, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, len = 46 + 30 * u;
        ctx.lineCap = 'round';
        const g = ctx.createLinearGradient(x, y, x + ux * len, y + uy * len);
        g.addColorStop(0, 'rgba(255,235,190,1)'); g.addColorStop(0.3, 'rgba(255,140,40,0.7)'); g.addColorStop(1, 'rgba(255,40,10,0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 9; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ux * len, y + uy * len); ctx.stroke();
        ctx.lineWidth = 4; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ux * len * 0.8, y + uy * len * 0.8); ctx.stroke();
        ctx.drawImage(glowSprite('255,130,40'), x - 17, y - 17, 34, 34);
        ctx.drawImage(glowSprite('255,240,210'), x - 8, y - 8, 16, 16);
      },
    });
  },

  explode(x, y, R, dmg, burn) {
    Grid.query(x, y, R, (e) => {
      const a = Math.atan2(e.y - y, e.x - x);
      hitEnemy(e, dmg, 'meteor', Math.cos(a) * 130, Math.sin(a) * 130);
    });
    Shake.add(5.5); Shake.flashNow(0.12, '255,170,90');
    Sfx.boom();
    part('glow', x, y, { col: '255,255,240', s0: R * 0.7, s1: R * 1.5, life: 0.16, a: 1 });
    part('glow', x, y, { col: '255,130,40', s0: R * 1.1, s1: R * 2, life: 0.4, a: 0.85 });
    for (const col of ['255,110,30', '255,200,80', '255,60,20']) {
      burst('glow', x, y, 6, 20, 100, { col, s0: 11, s1: 2, life: 0.55, drag: 3 });
    }
    part('ring', x, y, { s0: 6, s1: R * 1.2, w: 5, col: '#ffe6b8', life: 0.35 });
    part('ring', x, y, { s0: 4, s1: R * 1.5, w: 2.5, col: '#ff7a30', life: 0.55, layer: 'ground' });
    burst('spark', x, y, 18, 120, 320, { col: '#ffdfae', s0: 1.3, s1: 0.2, life: 0.4, w: 1.6 });
    burst('px', x, y, 12, 30, 115, { col: '#2e1c1c', s0: 2, s1: 1, life: 0.75, layer: 'norm', vz: 100, g: 320 });
    burst('px', x, y, 10, 30, 115, { col: '#ff9a40', s0: 1.5, s1: 1, life: 0.7, vz: 110, g: 300 });
    for (let k = 0; k < 7; k++) {
      part('smoke', x + rand(-R, R) * 0.5, y + rand(-R, R) * 0.4, { col: '48,40,46', s0: 7, s1: rand(16, 24), life: rand(0.8, 1.3), a: 0.42, layer: 'norm', vx: rand(-12, 12), vy: rand(-26, -10) });
    }
    decal('scorch', x, y, R * 1.15, 5);
    if (burn) this.burnZone(x, y, R * 0.8, dmg * 0.22);
  },

  // 폭발 자리에 남는 불길
  burnZone(x, y, R, dmg) {
    let tick = 0, acc = 0;
    addFx({
      dur: 3,
      update(dt) {
        tick -= dt; acc += dt;
        if (tick <= 0) { tick = 0.5; Grid.query(x, y, R, (e) => hitEnemy(e, dmg, 'meteor', 0, 0)); }
        while (acc > 0.035) {
          acc -= 0.035;
          const a = rand(0, TAU), d = Math.sqrt(Math.random()) * R;
          part('glow', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, { col: pick(['255,120,30', '255,180,60', '255,70,20']), s0: rand(4, 8), s1: 1, life: rand(0.35, 0.6), vy: rand(-38, -16), a: 0.75 });
        }
      },
      draw(ctx, u) {
        ctx.globalAlpha = 0.28 * (u > 0.8 ? (1 - u) / 0.2 : 1) * (0.85 + 0.15 * Math.sin(u * 90));
        ctx.drawImage(glowSprite('255,90,20'), x - R * 1.4, y - R * 1.2, R * 2.8, R * 2.4);
      },
    });
  },

  // ===== 5. 서리 파동 =====
  frost(i, st) {
    const S = WSTAT.frost, p = Game.player;
    const x = p.x, y = p.y - 6, R = S.R[i] * st.area, id = ++this.novaId, dmg = S.dmg[i], slow = S.slow[i], freeze = i >= 5;
    const crystals = [];
    for (let k = 0; k < 26; k++) crystals.push({ a: k / 26 * TAU + rand(-0.08, 0.08), len: rand(9, 22), w: rand(2.2, 4.2), lag: rand(0, 0.15) });
    Sfx.frost();
    burst('px', x, y, 30, 40, 150, { col: '#e8fbff', s0: 1.5, s1: 1, life: 0.8, drag: 1.5 });
    burst('star', x, y, 7, 30, 110, { col: '150,220,255', s0: 7, s1: 1, life: 0.6, drag: 2 });
    decal('ice', x, y, R * 0.55, 3.5);
    addFx({
      dur: 0.75,
      update() {
        const r = R * easeOut(Math.min(1, this.t / 0.5));
        Grid.query(x, y, r, (e) => {
          if (e.frostId === id) return;
          e.frostId = id;
          const a = Math.atan2(e.y - y, e.x - x);
          hitEnemy(e, dmg, 'frost', Math.cos(a) * 45, Math.sin(a) * 45);
          e.slowT = slow;
          if (freeze && !e.boss) e.freezeT = 1.2;
          for (let k = 0; k < 3; k++) {
            part('shard', e.x + rand(-5, 5), e.y, { col: pick(['#e8fbff', '#9fe0ff']), s0: rand(3, 6), s1: 2, life: 0.5, rot: -Math.PI / 2 + rand(-0.5, 0.5), vz: rand(30, 70), g: 200, layer: 'norm' });
          }
        });
      },
      draw(ctx, u) {
        const t = u * 0.75, r = R * easeOut(Math.min(1, t / 0.5));
        const fade = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.3;
        // 차가운 안개
        ctx.globalAlpha = 0.3 * fade;
        ctx.drawImage(glowSprite('110,200,255'), x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
        // 얼음 고리
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 1 + 3 * fade;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.globalAlpha = fade * 0.4;
        ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 6 * fade + 1;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, TAU); ctx.stroke();
        // 고리를 따라 솟는 얼음 결정 (두 면의 밝기가 달라 입체로 보여요)
        for (const c of crystals) {
          const grow = clamp((t - c.lag) / 0.22, 0, 1);
          const L = c.len * Math.sin(Math.PI * Math.min(1, grow * 0.65)) * (0.4 + 0.6 * fade) * 1.3;
          if (L < 1) continue;
          const cs = Math.cos(c.a), sn = Math.sin(c.a);
          const bx = x + cs * r, by = y + sn * r;
          const tx = bx + cs * L, ty = by + sn * L, qx = bx - cs * L * 0.35, qy = by - sn * L * 0.35;
          ctx.globalAlpha = fade * 0.95; ctx.fillStyle = '#f2fdff';
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx - sn * c.w, by + cs * c.w); ctx.lineTo(qx, qy); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = fade * 0.8; ctx.fillStyle = '#58b8f0';
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx + sn * c.w, by - cs * c.w); ctx.lineTo(qx, qy); ctx.closePath(); ctx.fill();
        }
      },
    });
  },

  // ===== 6. 비전 화살 =====
  bolt(i) {
    const S = WSTAT.bolt, p = Game.player;
    const taken = new Set();
    let fired = 0;
    for (let k = 0; k < S.n[i]; k++) {
      const e = nearestEnemy(p.x, p.y - 9, 240, taken) || nearestEnemy(p.x, p.y - 9, 240);
      if (!e) break;
      taken.add(e);
      const base = Math.atan2(e.hy - (p.y - 9), e.x - p.x);
      Shots.push({
        kind: 'bolt', x: p.x, y: p.y - 11, ang: base + rand(-1.1, 1.1), sp: 110, r: 4.5,
        dmg: S.dmg[i], pierce: S.pierce[i], life: 1.8, t: 0, target: e, hit: new Set(), trail: [],
      });
      fired++;
    }
    if (fired) {
      Sfx.bolt();
      part('star', p.x, p.y - 11, { col: '190,160,255', s0: 12, s1: 3, life: 0.18 });
    }
  },

  // ===== 7. 빛의 성역 =====
  sanctum(dt, i, st) {
    const S = WSTAT.sanctum, p = Game.player, R = S.R[i] * st.area;
    this.sancT -= dt;
    if (this.sancT > 0) return;
    this.sancT = 0.45;
    const x = p.x, y = p.y - 4;
    let any = false;
    Grid.query(x, y, R, (e) => {
      const a = Math.atan2(e.y - y, e.x - x), k = i >= 5 ? 55 : 0;
      hitEnemy(e, S.dmg[i], 'sanctum', Math.cos(a) * k, Math.sin(a) * k);
      any = true;
      if (Math.random() < 0.4) part('glow', e.x, e.hy, { col: '255,225,140', s0: 7, s1: 2, life: 0.3, vy: -30 });
    });
    if (any) part('ring', x, y, { s0: R * 0.75, s1: R, w: 2, col: '#ffe9a0', life: 0.4, layer: 'ground', a: 0.6 });
    for (let k = 0; k < 3; k++) {
      const a = rand(0, TAU), d = Math.sqrt(Math.random()) * R;
      part('px', x + Math.cos(a) * d, y + Math.sin(a) * d, { col: pick(['#fff3b0', '#ffffff', '#ffd76a']), s0: 1.3, s1: 1, life: 0.9, vy: -22 });
    }
  },

  // ---------- 그리기 ----------
  // 바닥 층 (몬스터 아래): 성역 마법진, 성검이 도는 길
  drawGround(ctx) {
    const L = Game.levels, p = Game.player, st = p.stats, t = Game.clock;
    ctx.globalCompositeOperation = 'lighter';
    if (L.sanctum) {
      const R = WSTAT.sanctum.R[L.sanctum - 1] * st.area, x = p.x, y = p.y - 4;
      ctx.globalAlpha = 0.16 + 0.04 * Math.sin(t * 3);
      ctx.drawImage(glowSprite('255,210,110'), x - R * 1.15, y - R * 1.15, R * 2.3, R * 2.3);
      ctx.globalAlpha = 1;
      drawMagicCircle(ctx, '255,225,140', x, y, R * 1.04, t * 0.45, 0.5 + 0.12 * Math.sin(t * 3));
    }
    if (L.blades) {
      const R = WSTAT.blades.R[L.blades - 1] * st.area;
      ctx.globalAlpha = 0.09; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - 9, R, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  },

  // 성검의 빛 꼬리 (빛 더하기 층)
  drawAdd(ctx) {
    const L = Game.levels, p = Game.player;
    if (L.blades) {
      const list = this.bladeList(L.blades - 1, p.stats);
      ctx.strokeStyle = '#ffd98a'; ctx.lineCap = 'butt';
      for (const b of list) {
        for (let s = 0; s < 10; s++) {
          ctx.globalAlpha = 0.03 + 0.055 * s;
          ctx.lineWidth = 0.5 + s * 0.4;
          ctx.beginPath(); ctx.arc(p.x, p.y - 9, b.R, b.a - 1.2 * (1 - s / 10), b.a - 1.2 * (1 - (s + 1) / 10) + 0.01); ctx.stroke();
        }
        ctx.globalAlpha = 0.4;
        ctx.drawImage(glowSprite('255,215,120'), b.x - 12, b.y - 12, 24, 24);
      }
      ctx.globalAlpha = 1;
    }
    drawShots(ctx);
  },

  // 성검 도트 그림 (보통 층, 몬스터 위)
  drawSwords(ctx) {
    const L = Game.levels, p = Game.player;
    if (!L.blades) return;
    ctx.imageSmoothingEnabled = false;
    for (const b of this.bladeList(L.blades - 1, p.stats)) {
      ctx.setTransform(Z, 0, 0, Z, Math.round(b.x * Z) + View.ox, Math.round(b.y * Z) + View.oy);
      ctx.rotate(b.a + Math.PI - 0.35);
      ctx.drawImage(PIX.sword, -3.5, -9.5);
    }
    ctx.imageSmoothingEnabled = true;
    View.apply(ctx);
  },
};

// 레벨이 오를 때 기사 발밑에서 솟는 빛
function levelUpFx() {
  const p = Game.player;
  addFx({
    dur: 0.9,
    draw(ctx, u) {
      const x = p.x, y = p.y - 2, a = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
      drawMagicCircle(ctx, '255,225,140', x, y, 26 + 26 * easeOut(u), u * 4, a);
      // 빛기둥: 둥근 빛을 세로로 길게 늘여서 가장자리가 부드러워요.
      const w = 22 * (1 - u * 0.5), h = 170 + 60 * u;
      ctx.globalAlpha = 0.75 * a;
      ctx.drawImage(glowSprite('255,225,140'), x - w, y - h, w * 2, h * 1.25);
      ctx.globalAlpha = 0.9 * a;
      ctx.drawImage(glowSprite('255,255,255'), x - w * 0.4, y - h * 0.9, w * 0.8, h * 1.1);
      ctx.globalAlpha = 1;
    },
  });
  part('ring', p.x, p.y - 2, { s0: 8, s1: 110, w: 4, col: '#ffe9a0', life: 0.6 });
  for (let k = 0; k < 22; k++) {
    part('px', p.x + rand(-14, 14), p.y - rand(0, 10), { col: pick(['#fff3b0', '#ffffff', '#ffd76a']), s0: 1.5, s1: 1, life: rand(0.5, 1), vy: rand(-90, -30) });
  }
  burst('star', p.x, p.y - 12, 6, 30, 90, { col: '255,225,140', s0: 8, s1: 1, life: 0.6, drag: 2 });
}
