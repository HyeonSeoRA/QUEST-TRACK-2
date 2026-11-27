'use strict';
// =============================================================
//  이펙트 도구 상자 — 빛, 입자, 바닥 자국, 마법진, 피해 숫자, 화면 흔들림
//  렉을 줄이려고 빛·마법진은 처음에 한 번만 그려 두고 계속 재사용해요.
// =============================================================

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t) => t * t;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ---------- 미리 그려 두는 빛 ----------
const GlowCache = {};
// 둥글게 번지는 빛. color 는 'r,g,b' 글자예요.
function glowSprite(color) {
  let c = GlowCache[color];
  if (c) return c;
  c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${color},1)`);
  gr.addColorStop(0.22, `rgba(${color},0.6)`);
  gr.addColorStop(0.55, `rgba(${color},0.16)`);
  gr.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (GlowCache[color] = c);
}

const StarCache = {};
// 십자 모양으로 반짝이는 빛
function starSprite(color) {
  let c = StarCache[color];
  if (c) return c;
  c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  g.translate(32, 32);
  for (let k = 0; k < 2; k++) {
    const gr = g.createLinearGradient(-32, 0, 32, 0);
    gr.addColorStop(0, `rgba(${color},0)`);
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(-32, 0); g.lineTo(0, -2.2); g.lineTo(32, 0); g.lineTo(0, 2.2); g.closePath(); g.fill();
    g.rotate(Math.PI / 2);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.8;
  g.drawImage(glowSprite(color), 16, 16, 32, 32);
  return (StarCache[color] = c);
}

// ---------- 도트 그림을 글자로 적어서 만들기 ----------
// rows: 글자 한 개가 도트 한 칸, pal: 글자 → 색
function pixelSprite(rows, pal) {
  const c = makeCanvas(rows[0].length, rows.length);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}

const PIX = {};
function buildPixelSprites() {
  // 성검 (위쪽이 칼끝)
  PIX.sword = pixelSprite([
    '...w...',
    '..wWw..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '..wWl..',
    '.gwWlg.',
    'gGGYGGg',
    '.g.b.g.',
    '...b...',
    '...b...',
    '..gYg..',
  ], { w: '#f4fbff', W: '#ffffff', l: '#a9c8e8', g: '#b8862b', G: '#ffd76a', Y: '#fff3b0', b: '#6b3f1d' });
  // 경험치 보석 3가지
  const gem = ['..o..', '.oLo.', 'oLMDo', 'oMMDo', 'oMDDo', '.oDo.', '..o..'];
  PIX.gem1 = pixelSprite(gem, { o: '#143a6b', L: '#d5f4ff', M: '#4fb4ff', D: '#1f6fd0' });
  PIX.gem2 = pixelSprite(gem, { o: '#0f4a2a', L: '#e2ffd9', M: '#5fe07a', D: '#1f9a48' });
  PIX.gem3 = pixelSprite(gem, { o: '#5a1020', L: '#ffe1d9', M: '#ff6a6a', D: '#c5253a' });
  PIX.heart = pixelSprite([
    '.oo.oo.',
    'oLRoRRo',
    'oRRRRRo',
    'oRRRRDo',
    '.oRRDo.',
    '..oDo..',
    '...o...',
  ], { o: '#4a0d18', L: '#ffd0d0', R: '#ff4d5e', D: '#b81f38' });
  PIX.magnet = pixelSprite([
    'oWo.oWo',
    'oRo.oRo',
    'oRo.oRo',
    'oRo.oRo',
    'oRRoRRo',
    '.oRRRo.',
    '..ooo..',
  ], { o: '#3a1020', W: '#f0f0f5', R: '#e8414f' });
  PIX.rock = pixelSprite([
    '..oooo..',
    '.oLLMMo.',
    'oLLMMMDo',
    'oLMMMDDo',
    'oMMMDDDo',
    'oMMDDDKo',
    '.oDDKKo.',
    '..oooo..',
  ], { o: '#1c0d14', L: '#a8674e', M: '#7b3f35', D: '#55283a', K: '#3a1c30' });
}

// ---------- 마법진 (한 번만 그려 두고 돌려 써요) ----------
const CircleCache = {};
function magicCircle(color) {
  let s = CircleCache[color];
  if (s) return s;
  const S = 256, C = S / 2;
  const draw = (fn) => {
    const raw = makeCanvas(S, S), g = raw.getContext('2d');
    g.strokeStyle = `rgba(${color},1)`; g.fillStyle = `rgba(${color},1)`;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(C, C);
    fn(g);
    // 번지는 빛을 아래에 깔고, 또렷한 선을 위에 얹어요.
    const out = makeCanvas(S, S), o = out.getContext('2d');
    if ('filter' in o) { o.filter = 'blur(3px)'; o.globalAlpha = 0.9; o.drawImage(raw, 0, 0); o.filter = 'none'; }
    o.globalAlpha = 1; o.drawImage(raw, 0, 0);
    return out;
  };
  const ring = (g, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  const outer = draw((g) => {
    ring(g, 120, 3); ring(g, 113, 1.2); ring(g, 92, 2);
    for (let i = 0; i < 72; i++) {              // 바깥 눈금
      const a = i / 72 * TAU, r1 = i % 6 === 0 ? 127 : 124;
      g.lineWidth = 1.2; g.beginPath();
      g.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke();
    }
    for (let i = 0; i < 22; i++) {              // 룬 글자 22개
      g.save(); g.rotate(i / 22 * TAU); g.translate(0, -102.5);
      g.lineWidth = 1.5; g.beginPath();
      let px = randInt(-1, 1) * 4, py = randInt(-1, 1) * 5;
      g.moveTo(px, py);
      for (let k = 0; k < randInt(3, 5); k++) { px = randInt(-1, 1) * 4; py = randInt(-1, 1) * 5; g.lineTo(px, py); }
      g.stroke();
      if (Math.random() < 0.5) { g.beginPath(); g.arc(randInt(-1, 1) * 4, randInt(-1, 1) * 5, 1.2, 0, TAU); g.fill(); }
      g.restore();
    }
    for (let i = 0; i < 4; i++) {               // 네 방향 구슬
      const a = i / 4 * TAU + TAU / 8;
      g.beginPath(); g.arc(Math.cos(a) * 120, Math.sin(a) * 120, 5, 0, TAU); g.fill();
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.arc(Math.cos(a) * 120, Math.sin(a) * 120, 2.4, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
    }
  });
  const inner = draw((g) => {
    for (let k = 0; k < 2; k++) {               // 육각별
      g.lineWidth = 2.2; g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = i / 3 * TAU + k * Math.PI / 3 - Math.PI / 2;
        g.lineTo(Math.cos(a) * 88, Math.sin(a) * 88);
      }
      g.stroke();
    }
    ring(g, 50, 1.6);
    g.setLineDash([3, 5]); ring(g, 42, 1.4); g.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU - Math.PI / 2;
      const x = Math.cos(a) * 88, y = Math.sin(a) * 88;
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
      g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.stroke();
      g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
    }
    g.lineWidth = 1.6; g.beginPath();           // 가운데 팔각별
    for (let i = 0; i <= 16; i++) {
      const a = i / 16 * TAU, r = i % 2 ? 9 : 24;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
    ring(g, 30, 1);
  });
  return (CircleCache[color] = { outer, inner });
}

// 마법진 그리기: 바깥 고리와 안쪽 별이 서로 반대로 돌아요.
function drawMagicCircle(ctx, color, x, y, R, rot, alpha) {
  if (alpha <= 0.01) return;
  const s = magicCircle(color);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.drawImage(s.outer, -R, -R, R * 2, R * 2);
  ctx.rotate(-rot * 2.3);
  ctx.drawImage(s.inner, -R, -R, R * 2, R * 2);
  ctx.restore();
}

// ---------- 입자 ----------
const MAXP = 1100;
const Parts = [];

// kind: glow(빛 방울) px(도트 조각) spark(불똥 선) ring(퍼지는 고리)
//       smoke(연기) shard(뾰족 조각) star(반짝임)
// layer: add(빛 더하기) norm(보통) ground(바닥)
function part(kind, x, y, o) {
  if (Parts.length >= MAXP) return;
  Parts.push({
    kind, x, y, t: 0,
    vx: o.vx || 0, vy: o.vy || 0, life: o.life || 0.4,
    s0: o.s0 !== undefined ? o.s0 : 2, s1: o.s1 !== undefined ? o.s1 : 0,
    col: o.col || '255,255,255', a: o.a !== undefined ? o.a : 1,
    layer: o.layer || 'add', drag: o.drag || 0,
    z: o.z || 0, vz: o.vz || 0, g: o.g || 0,
    rot: o.rot || 0, vr: o.vr || 0, w: o.w || 1,
  });
}

// 사방으로 튀는 입자 여러 개
function burst(kind, x, y, n, spd0, spd1, o) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(spd0, spd1);
    part(kind, x, y, Object.assign({}, o, {
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: (o.life || 0.4) * rand(0.6, 1.2),
    }));
  }
}

function updateParts(dt) {
  for (let i = Parts.length - 1; i >= 0; i--) {
    const p = Parts[i];
    p.t += dt;
    if (p.t >= p.life) { Parts[i] = Parts[Parts.length - 1]; Parts.pop(); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
    if (p.g) {
      p.vz -= p.g * dt; p.z += p.vz * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.4; p.vx *= 0.6; p.vy *= 0.6; }
    }
    p.rot += p.vr * dt;
  }
}

function drawParts(ctx, layer) {
  for (let i = 0; i < Parts.length; i++) {
    const p = Parts[i];
    if (p.layer !== layer) continue;
    const u = p.t / p.life;
    const x = p.x, y = p.y - p.z;
    switch (p.kind) {
      case 'glow': case 'smoke': case 'star': {
        const s = lerp(p.s0, p.s1, u);
        ctx.globalAlpha = p.a * (p.kind === 'smoke' ? Math.sin(Math.PI * Math.min(1, u + 0.15)) : 1 - u * u);
        const img = p.kind === 'star' ? starSprite(p.col) : glowSprite(p.col);
        ctx.drawImage(img, x - s, y - s, s * 2, s * 2);
        break;
      }
      case 'px': {
        const s = Math.max(1, Math.round(lerp(p.s0, p.s1, u) * Z)) / Z;
        ctx.globalAlpha = u > 0.8 ? 0.5 : p.a;
        ctx.fillStyle = p.col;
        ctx.fillRect(Math.round(x * Z) / Z, Math.round(y * Z) / Z, s, s);
        break;
      }
      case 'spark': {
        ctx.globalAlpha = p.a * (1 - u);
        ctx.strokeStyle = p.col; ctx.lineWidth = lerp(p.s0, p.s1, u);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.045 * p.w, y - p.vy * 0.045 * p.w); ctx.stroke();
        break;
      }
      case 'ring': {
        ctx.globalAlpha = p.a * (1 - u) * (1 - u);
        ctx.strokeStyle = p.col; ctx.lineWidth = Math.max(0.3, p.w * (1 - u));
        ctx.beginPath(); ctx.arc(x, y, lerp(p.s0, p.s1, easeOut(u)), 0, TAU); ctx.stroke();
        break;
      }
      case 'shard': {
        const s = lerp(p.s0, p.s1, u);
        ctx.globalAlpha = p.a * (u > 0.7 ? (1 - u) / 0.3 : 1);
        ctx.fillStyle = p.col;
        const c = Math.cos(p.rot), n = Math.sin(p.rot);
        ctx.beginPath();
        ctx.moveTo(x + c * s, y + n * s);
        ctx.lineTo(x - n * s * 0.35, y + c * s * 0.35);
        ctx.lineTo(x - c * s * 0.6, y - n * s * 0.6);
        ctx.lineTo(x + n * s * 0.35, y - c * s * 0.35);
        ctx.closePath(); ctx.fill();
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- 오래 가는 이펙트 (스킬마다 직접 그리는 것) ----------
// {dur, layer, update(dt)?, draw(ctx, u)} — u 는 0(시작)~1(끝)
const Effects = [];
function addFx(o) { o.t = 0; o.layer = o.layer || 'add'; Effects.push(o); return o; }
function updateEffects(dt) {
  for (let i = Effects.length - 1; i >= 0; i--) {
    const e = Effects[i];
    e.t += dt;
    if (e.update) e.update(dt);
    if (e.t >= e.dur || e.dead) Effects.splice(i, 1);
  }
}
function drawEffects(ctx, layer) {
  for (let i = 0; i < Effects.length; i++) {
    const e = Effects[i];
    if (e.layer === layer) { e.draw(ctx, Math.min(1, e.t / e.dur)); ctx.globalAlpha = 1; }
  }
}

// ---------- 바닥 자국 (그을음, 얼음) ----------
const Decals = [];
const DecalSprites = {};
function buildDecals() {
  // 그을음: 불규칙한 검은 얼룩 + 식어 가는 불씨
  let c = makeCanvas(128, 128), g = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * 44;
    const r = rand(6, 18) * (1 - d / 70);
    g.fillStyle = `rgba(8,5,10,${rand(0.08, 0.2)})`;
    g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU); g.fill();
  }
  for (let i = 0; i < 40; i++) {
    const a = rand(0, TAU), d = rand(8, 46);
    g.fillStyle = `rgba(${randInt(200, 255)},${randInt(70, 140)},20,${rand(0.3, 0.8)})`;
    g.fillRect(Math.round(64 + Math.cos(a) * d), Math.round(64 + Math.sin(a) * d), 2, 2);
  }
  DecalSprites.scorch = c;
  // 얼음: 반투명한 결정 조각들
  c = makeCanvas(128, 128); g = c.getContext('2d');
  for (let i = 0; i < 34; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * 50;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = rand(4, 11), r = rand(0, TAU);
    g.save(); g.translate(x, y); g.rotate(r);
    g.fillStyle = `rgba(90,185,255,${rand(0.3, 0.55)})`;
    g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.45, 0); g.lineTo(0, s); g.lineTo(-s * 0.45, 0); g.closePath(); g.fill();
    g.fillStyle = 'rgba(225,248,255,0.6)';
    g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.45, 0); g.lineTo(0, s); g.closePath(); g.fill();
    g.restore();
  }
  DecalSprites.ice = c;
}
function decal(kind, x, y, r, dur) {
  if (Decals.length > 36) Decals.shift();
  Decals.push({ kind, x, y, r, t: 0, dur, rot: rand(0, TAU) });
}
function updateDecals(dt) {
  for (let i = Decals.length - 1; i >= 0; i--) {
    Decals[i].t += dt;
    if (Decals[i].t >= Decals[i].dur) Decals.splice(i, 1);
  }
}
function drawDecals(ctx) {
  for (const d of Decals) {
    const u = d.t / d.dur;
    ctx.globalAlpha = u > 0.6 ? (1 - u) / 0.4 : 1;
    ctx.drawImage(DecalSprites[d.kind], d.x - d.r, d.y - d.r, d.r * 2, d.r * 2);
  }
  ctx.globalAlpha = 1;
}

// ---------- 피해 숫자 ----------
const Texts = [];
function floatText(x, y, str, color, size) {
  if (Texts.length > 70) return;
  Texts.push({ x: x + rand(-4, 4), y, str, color, size: size || 7, t: 0, vx: rand(-8, 8) });
}
function updateTexts(dt) {
  for (let i = Texts.length - 1; i >= 0; i--) {
    const t = Texts[i];
    t.t += dt; t.x += t.vx * dt; t.y -= (38 - t.t * 50) * dt;
    if (t.t > 0.7) { Texts[i] = Texts[Texts.length - 1]; Texts.pop(); }
  }
}
function drawTexts(ctx) {
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const t of Texts) {
    const pop = t.t < 0.1 ? 1 + (0.1 - t.t) * 6 : 1;
    ctx.globalAlpha = t.t > 0.5 ? (0.7 - t.t) / 0.2 : 1;
    ctx.font = `900 ${t.size * pop}px "Malgun Gothic", sans-serif`;
    ctx.lineWidth = 2; ctx.strokeStyle = '#150c1c';
    ctx.strokeText(t.str, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// ---------- 화면 흔들림 · 번쩍임 ----------
const Shake = {
  mag: 0, x: 0, y: 0, flash: 0, flashCol: '255,255,255',
  add(m) { this.mag = Math.min(9, Math.max(this.mag, m)); },
  flashNow(a, col) { this.flash = Math.max(this.flash, a); this.flashCol = col || '255,255,255'; },
  update(dt) {
    this.mag *= Math.exp(-9 * dt);
    if (this.mag < 0.05) this.mag = 0;
    this.x = rand(-1, 1) * this.mag; this.y = rand(-1, 1) * this.mag;
    this.flash = Math.max(0, this.flash - dt * 2.5);
  },
};

function clearFx() {
  Parts.length = 0; Effects.length = 0; Decals.length = 0; Texts.length = 0;
  Shake.mag = 0; Shake.flash = 0;
}
