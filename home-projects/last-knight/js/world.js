'use strict';
// =============================================================
//  바닥(끝없는 밤의 초원)과 떨어진 물건(경험치 보석, 하트, 자석)
// =============================================================

const Ground = {
  tile: null, TS: 128, decor: [], vignette: null,

  build() {
    // 1) 128×128 도트 풀밭 타일 — 가장자리가 이어지게 만들어요.
    const TS = this.TS, c = makeCanvas(TS, TS), g = c.getContext('2d');
    const shades = ['#142021', '#18282a', '#1b2d2c', '#1f3330'];
    for (let y = 0; y < TS; y++) {
      for (let x = 0; x < TS; x++) {
        const ax = x / TS * TAU, ay = y / TS * TAU;
        let n = Math.sin(ax * 2 + Math.sin(ay * 3) * 1.3) + Math.sin(ay * 2 + Math.cos(ax) * 2) + Math.sin((ax + ay) * 4) * 0.5;
        n = (n + 2.5) / 5 + rand(-0.08, 0.08);
        g.fillStyle = shades[clamp(Math.floor(n * 4), 0, 3)];
        g.fillRect(x, y, 1, 1);
      }
    }
    const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(((x % TS) + TS) % TS, ((y % TS) + TS) % TS, 1, 1); };
    for (let i = 0; i < 420; i++) dot(randInt(0, TS), randInt(0, TS), Math.random() < 0.5 ? '#111b1d' : '#24392f');
    for (let i = 0; i < 110; i++) {            // 풀 포기
      const x = randInt(0, TS), y = randInt(0, TS), col = pick(['#2f4d3a', '#375a3e', '#294536']);
      dot(x, y, col); dot(x, y - 1, col); dot(x + 2, y, col); dot(x + 2, y - 1, col); dot(x + 1, y + 1, '#111b1d');
      if (Math.random() < 0.4) dot(x + 2, y - 2, '#4a7048');
    }
    for (let i = 0; i < 9; i++) {              // 작은 꽃
      const x = randInt(0, TS), y = randInt(0, TS);
      dot(x, y, pick(['#c9b8ff', '#ffe9a8', '#a8e0ff'])); dot(x, y + 1, '#2f4d3a');
    }
    for (let i = 0; i < 7; i++) {              // 조약돌
      const x = randInt(0, TS), y = randInt(0, TS);
      dot(x, y, '#56606a'); dot(x + 1, y, '#3d4650'); dot(x, y + 1, '#111b1d'); dot(x + 1, y + 1, '#111b1d');
    }
    // 화면에 맞게 미리 3배로 키워 둬요 (매번 키우면 느려요).
    const big = makeCanvas(TS * Z, TS * Z), bg = big.getContext('2d');
    bg.imageSmoothingEnabled = false;
    bg.drawImage(c, 0, 0, TS * Z, TS * Z);
    this.tile = big;

    // 2) 바닥 장식 (덤불, 바위, 뼈, 버섯, 긴 풀)
    const P = { o: '#0d1517', g: '#2c4a38', G: '#3d6444', l: '#5a8a52', s: '#4c5560', S: '#6c7884', k: '#2e353d',
                b: '#b9b29c', B: '#e4dcc4', r: '#b0394a', R: '#e0606a', w: '#f1e6d6', p: '#7a5a9a' };
    this.decor = [
      pixelSprite(['...oo....', '.ooGGoo..', 'oGGlGGGo.', 'oGlGGGgGo', 'ogGGgGggo', '.ooooooo.'], P),
      pixelSprite(['..oooo..', '.oSSsso.', 'oSSsskko', 'osssskko', '.oooooo.'], P),
      pixelSprite(['.o.....o.', 'oBo...oBo', '.oBBBBBo.', 'oBo...oBo', '.o.....o.'], P),
      pixelSprite(['.ooo.', 'oRrRo', 'orrro', '.owo.', '.owo.', '..o..'], P),
      pixelSprite(['l..l..l', 'G.lG.lG', 'G.GG.Gg', 'gGGgGGg', '.gggg..'], P),
      pixelSprite(['.p.', 'pwp', '.G.', '.g.'], P),
    ];

    // 3) 화면 가장자리를 어둡게 (밤 분위기)
    const v = makeCanvas(W / 4, H / 4), vg = v.getContext('2d');
    const gr = vg.createRadialGradient(W / 8, H / 8, H / 8 * 0.45, W / 8, H / 8, W / 8 * 1.08);
    gr.addColorStop(0, 'rgba(6,8,22,0)');
    gr.addColorStop(0.6, 'rgba(6,8,22,0.38)');
    gr.addColorStop(1, 'rgba(4,5,16,0.86)');
    vg.fillStyle = gr; vg.fillRect(0, 0, W / 4, H / 4);
    this.vignette = v;
  },

  // 칸 번호로 정해지는 가짜 무작위 값 (같은 자리에는 늘 같은 장식)
  hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },

  draw(ctx) {
    const T = this.TS * Z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const ox = ((View.ox % T) + T) % T - T, oy = ((View.oy % T) + T) % T - T;
    for (let y = oy; y < H; y += T) for (let x = ox; x < W; x += T) ctx.drawImage(this.tile, x, y);
    // 장식
    const CELL = 44;
    const x0 = Math.floor(View.x / CELL) - 1, x1 = Math.floor((View.x + VW) / CELL) + 1;
    const y0 = Math.floor(View.y / CELL) - 1, y1 = Math.floor((View.y + VH) / CELL) + 1;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const h = this.hash(cx, cy);
        if (h > 0.3) continue;
        const spr = this.decor[Math.floor(h / 0.3 * 97) % this.decor.length];
        const wx = cx * CELL + this.hash(cx + 99, cy) * (CELL - 10), wy = cy * CELL + this.hash(cx, cy + 99) * (CELL - 8);
        ctx.setTransform(Z, 0, 0, Z, Math.round(wx * Z) + View.ox, Math.round(wy * Z) + View.oy);
        ctx.drawImage(spr, 0, 0);
      }
    }
  },

  drawVignette(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.vignette, 0, 0, W, H);
  },
};

// ---------- 경험치 보석 · 물건 ----------
const Gems = [];      // {x, y, v(경험치), pull(끌려오는 중)}
const Pickups = [];   // {x, y, type: 'heart' | 'magnet'}

function dropGem(x, y, v) {
  if (Gems.length >= 320) {     // 너무 많으면 아무 보석에 합쳐요 (렉 방지)
    Gems[randInt(0, Gems.length - 1)].v += v;
    return;
  }
  Gems.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), v, pull: false, t: rand(0, 6), vx: 0, vy: 0 });
}

function updateDrops(dt) {
  const p = Game.player;
  const range = p.stats.magnet;
  for (let i = Gems.length - 1; i >= 0; i--) {
    const g = Gems[i];
    g.t += dt;
    const dx = p.x - g.x, dy = p.y - 8 - g.y, d = Math.hypot(dx, dy);
    if (!g.pull && d < range) { g.pull = true; g.sp = -70; }   // 살짝 물러났다가 빨려 와요
    if (g.pull) {
      g.sp = Math.min(g.sp + 520 * dt, 260);
      g.x += dx / (d || 1) * g.sp * dt; g.y += dy / (d || 1) * g.sp * dt;
      if (d < 7) {
        Game.addXp(g.v);
        Sfx.gem();
        part('star', g.x, g.y, { col: g.v >= 20 ? '255,120,120' : g.v >= 4 ? '120,255,150' : '120,200,255', s0: 7, s1: 1, life: 0.2 });
        Gems[i] = Gems[Gems.length - 1]; Gems.pop();
      }
    }
  }
  for (let i = Pickups.length - 1; i >= 0; i--) {
    const k = Pickups[i];
    k.t += dt;
    if (Math.hypot(p.x - k.x, p.y - 8 - k.y) < 14) {
      if (k.type === 'heart') {
        p.heal(Math.round(p.stats.maxHp * 0.3));
        Sfx.heal();
        burst('px', p.x, p.y - 10, 14, 10, 40, { col: '#7dff9a', s0: 1.4, s1: 1, life: 0.6, layer: 'add', vz: 30, g: -40 });
      } else {
        for (const g of Gems) if (!g.pull) { g.pull = true; g.sp = 60; }
        Sfx.levelup();
        part('ring', p.x, p.y - 8, { s0: 10, s1: 320, w: 3, col: '#ff8a98', life: 0.7 });
      }
      Pickups.splice(i, 1);
    }
  }
}

function drawDrops(ctx) {
  for (const g of Gems) {
    const spr = g.v >= 20 ? PIX.gem3 : g.v >= 4 ? PIX.gem2 : PIX.gem1;
    const bob = Math.sin(g.t * 4) > 0 ? 0 : 1;
    ctx.setTransform(Z, 0, 0, Z, Math.round((g.x - 2.5) * Z) + View.ox, Math.round((g.y - 4) * Z) + View.oy - bob * Z);
    ctx.drawImage(spr, 0, 0);
  }
  for (const k of Pickups) {
    const bob = Math.round(Math.sin(k.t * 3) * 1.5);
    ctx.setTransform(Z, 0, 0, Z, Math.round((k.x - 3.5) * Z) + View.ox, Math.round((k.y - 4 + bob) * Z) + View.oy);
    ctx.drawImage(k.type === 'heart' ? PIX.heart : PIX.magnet, 0, 0);
  }
}

// 물건 뒤에 은은한 빛 (더하기 층에서 그려요)
function drawDropGlow(ctx) {
  for (const k of Pickups) {
    const s = 12 + Math.sin(k.t * 3) * 2;
    ctx.globalAlpha = 0.5;
    ctx.drawImage(glowSprite(k.type === 'heart' ? '255,80,100' : '255,120,160'), k.x - s, k.y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
}
