/* 효과: 파편, 이펙트 스프라이트, 숫자 팝업, 화면 흔들림, 멈칫(히트스톱), 빛 */
'use strict';

// 3x5 도트 숫자 (피해량 같은 걸 띄울 때)
const DIGITS = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  '.': '000000000000010', '!': '010010010000010', '+': '000010111010000', '-': '000000111000000'
};

const Fx = {
  parts: [], effects: [], floaters: [],
  shakeMag: 0, shakeT: 0, shakeX: 0, shakeY: 0,
  hitstopT: 0,
  flashColor: '#fff', flashA: 0,
  motes: [],

  reset() { this.parts.length = 0; this.effects.length = 0; this.floaters.length = 0; this.shakeMag = 0; this.hitstopT = 0; this.flashA = 0; },

  // ── 흔들림 / 멈칫 / 번쩍 ──
  shake(mag, dur) { if (mag >= this.shakeMag) { this.shakeMag = mag; this.shakeT = dur; this._shakeDur = dur; } },
  hitstop(sec) { this.hitstopT = Math.max(this.hitstopT, sec); },
  flash(color, a) { this.flashColor = color; this.flashA = Math.max(this.flashA, a); },

  // ── 파편 ──
  burst(x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = o.angle !== undefined ? o.angle + rand(-(o.spread || 1), o.spread || 1) : rand(0, Math.PI * 2);
      const sp = rand(o.min || 30, o.max || 120);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        life: rand(o.life || 0.3, (o.life || 0.3) * 1.8), age: 0,
        size: o.size || (Math.random() < 0.3 ? 2 : 1), grav: o.grav === undefined ? 300 : o.grav,
        color: Array.isArray(o.color) ? pick(o.color) : (o.color || '#fff'), add: !!o.add, bounce: !!o.bounce, streak: !!o.streak
      });
    }
  },

  // ── 이펙트 스프라이트 한 번 재생 ──
  // anchor: 'center'(기본) 또는 'feet'(아래 가운데). follow: {x,y} 를 따라다녀요.
  spawn(id, key, x, y, o) {
    o = o || {};
    const a = new Anim(id);
    a.play(key, { speed: o.speed || 1 });
    const def = MANIFEST[id][key];
    this.effects.push({
      a, x, y, dir: o.dir === undefined ? 1 : o.dir, scale: o.scale || 1, add: !!o.add, alpha: o.alpha === undefined ? 1 : o.alpha,
      rot: o.rot || 0, follow: o.follow || null, ox: o.ox || 0, oy: o.oy || 0, anchor: o.anchor || 'center',
      cx: o.cx, fy: o.fy, onFrame: o.onFrame || null, lastFrame: -1, loop: !!o.loop, life: o.life || 0, age: 0, def
    });
    return this.effects[this.effects.length - 1];
  },

  // ── 숫자 팝업 ──
  text(x, y, str, color) {
    if (typeof str === 'number') str = Math.round(str * 10) / 10;
    this.floaters.push({ x, y, str: String(str), color: color || '#fff', age: 0, life: 0.7, vy: -38 });
  },

  update(dt) {
    // 흔들림
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const k = Math.max(0, this.shakeT / this._shakeDur);
      this.shakeX = Math.round((Math.random() * 2 - 1) * this.shakeMag * k);
      this.shakeY = Math.round((Math.random() * 2 - 1) * this.shakeMag * k);
      if (this.shakeT <= 0) { this.shakeMag = 0; this.shakeX = this.shakeY = 0; }
    }
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 2.2);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.bounce && p.y > FLOOR) { p.y = FLOOR; p.vy *= -0.4; p.vx *= 0.7; }
      if (p.drag) { p.vx *= 0.96; p.vy *= 0.96; }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.age += dt;
      e.a.update(dt);
      if (e.onFrame) { const f = e.a.frame; if (f !== e.lastFrame) { e.lastFrame = f; e.onFrame(f, e); } }
      if (e.follow) { e.x = e.follow.x + e.ox; e.y = e.follow.y + e.oy; }
      if (e.a.done && !e.loop) this.effects.splice(i, 1);
      else if (e.life && e.age >= e.life) this.effects.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.age += dt; f.y += f.vy * dt; f.vy *= 0.92;
      if (f.age >= f.life) this.floaters.splice(i, 1);
    }
  },

  // 월드 좌표계로 그려요 (ctx 는 이미 카메라만큼 옮겨진 상태)
  drawEffects(ctx) {
    for (const e of this.effects) {
      const d = e.def;
      const opt = { scale: e.scale, add: e.add, alpha: e.alpha, rot: e.rot };
      if (e.anchor === 'feet') { opt.cx = e.cx !== undefined ? e.cx : d.fw / 2; opt.fy = e.fy !== undefined ? e.fy : d.fh; }
      else { opt.cx = d.fw / 2; opt.fy = d.fh / 2; }
      e.a.draw(ctx, e.x, e.y, e.dir, opt);
    }
  },
  drawParts(ctx) {
    for (const p of this.parts) {
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = k < 0.35 ? k / 0.35 : 1;
      ctx.fillStyle = p.color;
      if (p.add) ctx.globalCompositeOperation = 'lighter';
      const sz = p.size > 1 && k < 0.4 ? p.size - 1 : p.size;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      if (p.size >= 2 && p.add && k > 0.5) { const px = Math.round(p.x), py = Math.round(p.y); ctx.fillRect(px - 1, py, 1, sz); ctx.fillRect(px + sz, py, 1, sz); ctx.fillRect(px, py - 1, sz, 1); ctx.fillRect(px, py + sz, sz, 1); }
      if (p.streak) {                          // 날아가는 방향으로 꼬리를 길게
        for (let i = 1; i <= 3; i++) {
          ctx.globalAlpha = (k < 0.35 ? k / 0.35 : 1) * (1 - i * 0.28);
          ctx.fillRect(Math.round(p.x - p.vx * 0.012 * i), Math.round(p.y - p.vy * 0.012 * i), p.size, p.size);
        }
      }
      if (p.add) ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  },
  drawText(ctx) {
    for (const f of this.floaters) {
      const k = 1 - f.age / f.life;
      ctx.globalAlpha = k < 0.4 ? k / 0.4 : 1;
      const w = f.str.length * 4 - 1;
      let x = Math.round(f.x - w / 2);
      const y = Math.round(f.y);
      for (const ch of f.str) {
        const bits = DIGITS[ch];
        if (bits) for (let i = 0; i < 15; i++) if (bits[i] === '1') {
          const px = x + (i % 3), py = y + Math.floor(i / 3);
          ctx.fillStyle = '#000'; ctx.fillRect(px - 1, py, 3, 1); ctx.fillRect(px, py - 1, 1, 3); ctx.fillRect(px, py + 1, 1, 1);
        }
        if (bits) for (let i = 0; i < 15; i++) if (bits[i] === '1') {
          ctx.fillStyle = f.color; ctx.fillRect(x + (i % 3), y + Math.floor(i / 3), 1, 1);
        }
        x += 4;
      }
    }
    ctx.globalAlpha = 1;
  },
  drawFlash(ctx) {
    if (this.flashA > 0) { ctx.globalAlpha = this.flashA; ctx.fillStyle = this.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
};

// 발 밑 그림자: 체크무늬로 가장자리를 거칠게 만든 도트 타원 (w 에 맞춰 늘려요)
Fx.shadowCv = null;
Fx.shadow = function (ctx, x, y, w, a) {
  if (!this.shadowCv) {
    const c = Pix.cv(32, 8), g = c.getContext('2d');
    for (let j = 0; j < 7; j++) for (let i = 0; i < 32; i++) {
      const d = Math.hypot((i - 15.5) / 15.5, (j - 3) / 3.3);
      const lv = d < 0.45 ? 1 : d < 1 ? (1 - d) / 0.55 * 0.9 : 0;
      if (lv > Pix.bayer(i, j) * 0.9) { g.fillStyle = d < 0.5 ? 'rgba(0,0,0,0.62)' : 'rgba(0,0,0,0.42)'; g.fillRect(i, j, 1, 1); }
    }
    this.shadowCv = c;
  }
  ctx.globalAlpha = a === undefined ? 1 : a;
  ctx.drawImage(this.shadowCv, Math.round(x - w / 2), Math.round(y - 3), Math.round(w), 6);
  ctx.globalAlpha = 1;
};

// 공중에 떠다니는 먼지 (빛 속에서 반짝여요)
Fx.motes = [];
Fx.motesT = 0;
Fx.initMotes = function () {
  this.motes = [];
  for (let i = 0; i < 70; i++) this.motes.push({ bx: Math.random() * 1400, y: Math.random() * 1, z: 0.35 + Math.random() * 0.9, vx: 2 + Math.random() * 6, ph: Math.random() * 6.28, s: Math.random() < 0.2 ? 2 : 1 });
};
Fx.drawMotes = function (ctx, camX, t) {
  if (!this.motes.length) this.initMotes();
  const span = W + 40;
  ctx.fillStyle = '#cfd8ff';
  for (const m of this.motes) {
    const x = (((m.bx - camX * m.z + t * m.vx) % span) + span) % span - 20;
    const y = 30 + m.y * (H - 90) + Math.sin(t * 0.6 + m.ph) * 6;
    ctx.globalAlpha = 0.12 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.7 + m.ph));
    ctx.fillRect(Math.round(x), Math.round(y), m.s, m.s);
    if (m.s === 2 && Math.sin(t * 1.7 + m.ph) > 0.75) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, 1); ctx.fillRect(Math.round(x) + 2, Math.round(y), 1, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 1); ctx.fillRect(Math.round(x), Math.round(y) + 2, 1, 1); }
  }
  ctx.globalAlpha = 1;
};

// 필름 입자: 아주 옅은 잡음을 덮어서 그림이 매끈한 컴퓨터 그림처럼 보이지 않게 해요
Fx.grainCv = null; Fx.grainN = 0; Fx.grainPat = null;
Fx.drawGrain = function (ctx) {
  if (!this.grainCv) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) { const v = 100 + Math.random() * 56; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    this.grainCv = c; this.grainPat = ctx.createPattern(c, 'repeat');
  }
  this.grainN++;
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.07;
  ctx.translate(-((this.grainN * 37) % 128), -((this.grainN * 59) % 128));
  ctx.fillStyle = this.grainPat; ctx.fillRect(0, 0, W + 128, H + 128);
  ctx.restore();
};

/* 번짐(블룸): 화면을 작게 줄여 흐리게 만든 뒤 겹쳐서 밝은 곳이 부드럽게 빛나게 해요 */
const Bloom = {
  cv: null, c: null, ok: true,
  resize() {
    this.cv = document.createElement('canvas');
    this.cv.width = Math.max(2, Math.ceil(W / 4)); this.cv.height = Math.max(2, Math.ceil(H / 4));
    this.c = this.cv.getContext('2d');
    this.ok = 'filter' in this.c;
  },
  render(ctx, strength) {
    if (!this.ok || !this.c) return;
    const c = this.c;
    c.imageSmoothingEnabled = true;
    c.globalCompositeOperation = 'copy';
    c.filter = 'brightness(1.1) contrast(1.45) blur(1.2px)';
    c.drawImage(ctx.canvas, 0, 0, this.cv.width, this.cv.height);
    c.filter = 'none';
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = strength;
    ctx.drawImage(this.cv, 0, 0, W, H);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
  }
};

/* 빛: 어두운 판을 깔고, 불빛 자리를 구멍처럼 뚫어서 분위기를 만들어요 */
const Lighting = {
  cv: null, c: null,
  init() { this.resize(); },
  resize() { this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.c = this.cv.getContext('2d'); },
  // lights: [{x,y,r,color,k}] 화면 좌표
  render(ctx, lights, ambient) {
    const c = this.c;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, H);                // 매 프레임 새로 (안 지우면 어둠이 쌓여요)
    c.fillStyle = ambient;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    for (const l of lights) {                                    // 빛 구멍: 띠 + 디더로 미리 그려 둔 도트 덩어리를 찍어요
      const m = Pix.mask(l.r), h = (m.width - 1) / 2;
      c.globalAlpha = l.k; c.drawImage(m, Math.round(l.x - h), Math.round(l.y - h));
    }
    c.globalAlpha = 1;
    ctx.drawImage(this.cv, 0, 0);
    // 따뜻한 색을 살짝 더해요
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const rgb = l.color.replace(/,[^,]*\)$/, ')').replace('rgba', 'rgb');
      Pix.drawGlow(ctx, l.x, l.y, Math.round(l.r * 0.8 / 4) * 4, rgb, 0.11 * l.k, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
};
