'use strict';
// 그림(스프라이트 시트) 정보와 불러오기 — 검은 서약과 같은 방식
// 모든 시트는 프레임이 가로 한 줄로 이어져 있어요.
// [파일, 프레임 너비, 프레임 높이, 프레임 수, 초당 프레임, 반복?]
// ax, ay = 캐릭터 "발밑 가운데" 위치. 모든 그림은 오른쪽을 봐요.
// variants = 불러올 때 색을 바꾼 그림을 하나 더 만들어 둬요 (캔버스 필터)
const IMG_ROOT = 'assets/images/';
const SPR = {
  knight: {
    folder: 'knight', ax: 80, ay: 101,
    anims: {
      idle: ['idle.png', 154, 105, 10, 10, true], run: ['run.png', 154, 105, 8, 14, true],
      jump: ['jump.png', 154, 105, 3, 10, true], fall: ['fall.png', 154, 105, 3, 10, true],
      attack1: ['attack.png', 154, 105, 7, 14, false], attack2: ['attack_2.png', 154, 105, 7, 14, false],
      attack3: ['attack_3.png', 154, 105, 8, 14, false], hit: ['hit.png', 154, 105, 3, 12, false],
      death: ['death.png', 154, 105, 7, 10, false],
    },
  },
  // ── 직업 캐릭터 (모두 오른쪽을 봐요). attack3 가 없는 그림은 다른 공격 그림을 한 번 더 써요 ──
  paladin: {
    folder: 'paladin', ax: 96, ay: 114,
    anims: {
      idle: ['idle.png', 180, 180, 11, 10, true], run: ['run.png', 180, 180, 8, 14, true],
      jump: ['jump.png', 180, 180, 3, 10, true], fall: ['fall.png', 180, 180, 3, 10, true],
      attack1: ['attack1.png', 180, 180, 7, 14, false], attack2: ['attack2.png', 180, 180, 7, 14, false],
      attack3: ['attack2.png', 180, 180, 7, 14, false], hit: ['take_hit.png', 180, 180, 4, 12, false],
      death: ['death.png', 180, 180, 11, 10, false],
    },
  },
  samurai: {
    folder: 'samurai', ax: 95, ay: 122,
    anims: {
      idle: ['idle.png', 200, 200, 8, 10, true], run: ['run.png', 200, 200, 8, 14, true],
      jump: ['jump.png', 200, 200, 2, 8, true], fall: ['fall.png', 200, 200, 2, 8, true],
      attack1: ['attack1.png', 200, 200, 6, 14, false], attack2: ['attack2.png', 200, 200, 6, 14, false],
      attack3: ['attack1.png', 200, 200, 6, 14, false], hit: ['take_hit.png', 200, 200, 4, 12, false],
      death: ['death.png', 200, 200, 6, 10, false],
    },
  },
  duelist: {
    folder: 'duelist', ax: 68, ay: 82,
    anims: {
      idle: ['idle.png', 126, 126, 10, 10, true], run: ['run.png', 126, 126, 8, 14, true],
      jump: ['going_up.png', 126, 126, 3, 10, true], fall: ['going_down.png', 126, 126, 3, 10, true],
      attack1: ['attack1.png', 126, 126, 7, 14, false], attack2: ['attack2.png', 126, 126, 6, 14, false],
      attack3: ['attack3.png', 126, 126, 9, 14, false], hit: ['take_hit.png', 126, 126, 3, 12, false],
      death: ['death.png', 126, 126, 11, 10, false],
    },
  },
  huntress: {
    folder: 'huntress', ax: 77, ay: 97,
    anims: {
      idle: ['idle.png', 150, 150, 8, 10, true], run: ['run.png', 150, 150, 8, 14, true],
      jump: ['jump.png', 150, 150, 2, 8, true], fall: ['fall.png', 150, 150, 2, 8, true],
      attack1: ['attack1.png', 150, 150, 5, 14, false], attack2: ['attack2.png', 150, 150, 5, 14, false],
      attack3: ['attack3.png', 150, 150, 7, 14, false], hit: ['take_hit.png', 150, 150, 3, 12, false],
      death: ['death.png', 150, 150, 8, 10, false],
    },
  },
  wizard: {
    folder: 'wizard', ax: 110, ay: 141,
    anims: {
      idle: ['idle.png', 231, 190, 6, 8, true], run: ['run.png', 231, 190, 8, 14, true],
      jump: ['jump.png', 231, 190, 2, 8, true], fall: ['fall.png', 231, 190, 2, 8, true],
      attack1: ['attack1.png', 231, 190, 8, 14, false], attack2: ['attack2.png', 231, 190, 8, 14, false],
      attack3: ['attack1.png', 231, 190, 8, 14, false], hit: ['hit.png', 231, 190, 4, 12, false],
      death: ['death.png', 231, 190, 7, 10, false],
    },
  },
  spear: {
    folder: 'huntress', ax: 30, ay: 10,
    anims: { fly: ['spear_move.png', 60, 20, 4, 16, true] },
  },
  warden: {
    folder: 'warden', ax: 92, ay: 125,
    variants: { rust: 'sepia(0.55) saturate(1.5) hue-rotate(-12deg) brightness(0.92)', fire: 'sepia(0.8) saturate(2.6) hue-rotate(-25deg) brightness(1.05)' },
    anims: {
      idle: ['idle.png', 184, 137, 6, 8, true], run: ['run.png', 184, 137, 8, 10, true],
      attack1: ['attack1.png', 184, 137, 4, 10, false], attack2: ['attack2.png', 184, 137, 4, 10, false],
      attack3: ['attack3.png', 184, 137, 4, 10, false], hit: ['hit.png', 184, 137, 3, 10, false],
      death: ['death.png', 184, 137, 9, 9, false], jump: ['jump.png', 184, 137, 2, 8, true],
      fall: ['fall.png', 184, 137, 2, 8, true], crouch: ['crouch.png', 184, 137, 4, 10, false],
    },
  },
  witch: {
    folder: 'witch', ax: 136, ay: 167,
    variants: { mire: 'hue-rotate(205deg) saturate(1.3) brightness(1.6)', ghost: 'hue-rotate(160deg) saturate(0.7) brightness(1.9)' },
    anims: {
      idle: ['idle.png', 250, 250, 8, 10, true], run: ['run.png', 250, 250, 8, 10, true],
      attack1: ['attack1.png', 250, 250, 8, 12, false], attack2: ['attack2.png', 250, 250, 8, 12, false],
      hit: ['hit.png', 250, 250, 3, 10, false], death: ['death.png', 250, 250, 7, 8, false],
    },
  },
  king: {
    folder: 'king', ax: 80, ay: 105,
    variants: { dark: 'hue-rotate(70deg) saturate(1.6) brightness(0.62) contrast(1.2)' },
    anims: {
      idle: ['idle.png', 160, 111, 8, 10, true], run: ['run.png', 160, 111, 8, 12, true],
      attack1: ['attack1.png', 160, 111, 4, 10, false], attack2: ['attack2.png', 160, 111, 4, 10, false],
      attack3: ['attack3.png', 160, 111, 4, 10, false], hit: ['hit.png', 160, 111, 4, 10, false],
      death: ['death.png', 160, 111, 6, 8, false], jump: ['jump.png', 160, 111, 2, 8, true], fall: ['fall.png', 160, 111, 2, 8, true],
    },
  },
  bat: {
    folder: 'bat', ax: 47, ay: 66,
    variants: { storm: 'hue-rotate(-60deg) saturate(0.8) brightness(1.1)' },
    anims: {
      fly: ['fly.png', 87, 87, 11, 14, true], attack: ['attack.png', 87, 87, 11, 14, false],
      hurt: ['hurt.png', 87, 87, 3, 10, false], death: ['death.png', 87, 87, 4, 8, false], fall: ['fall.png', 87, 87, 5, 8, true],
    },
  },
  worm: {
    folder: 'worm', ax: 43, ay: 58,
    variants: { frost: 'hue-rotate(185deg) saturate(1.3) brightness(1.15)', deep: 'hue-rotate(200deg) saturate(1.8) brightness(0.95)' },
    anims: {
      idle: ['idle.png', 90, 90, 9, 10, true], walk: ['walk.png', 90, 90, 9, 12, true],
      attack: ['attack.png', 90, 90, 16, 14, false], hit: ['hit.png', 90, 90, 3, 10, false], death: ['death.png', 90, 90, 8, 8, false],
    },
  },
  frostball: {
    folder: 'worm', ax: 22, ay: 23,
    variants: { frost: 'hue-rotate(185deg) saturate(1.3) brightness(1.2)' },
    anims: { move: ['ball.png', 46, 46, 6, 14, true], hit: ['ball_hit.png', 46, 46, 7, 16, false] },
  },
};
for (const key in SPR) {
  const s = SPR[key];
  for (const name in s.anims) {
    const a = s.anims[name];
    s.anims[name] = { file: a[0], fw: a[1], fh: a[2], frames: a[3], fps: a[4], loop: a[5], img: null, white: null, v: {} };
  }
}

const Sprites = {
  loaded: 0, total: 0,
  silhouette(img, color) {
    const c = PX.canvas(img.width, img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  },
  recolor(img, filter) {
    const c = PX.canvas(img.width, img.height), g = c.getContext('2d');
    g.filter = filter;
    g.drawImage(img, 0, 0);
    return c;
  },
  load(onProgress) {
    const jobs = [];
    for (const key in SPR) {
      const s = SPR[key];
      for (const name in s.anims) {
        const a = s.anims[name];
        this.total++;
        jobs.push(new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            a.img = img;
            a.white = this.silhouette(img, '#ffffff');
            for (const v in s.variants || {}) a.v[v] = this.recolor(img, s.variants[v]);
            this.loaded++;
            if (onProgress) onProgress(this.loaded / this.total);
            resolve();
          };
          img.onerror = () => reject(new Error('그림을 못 불러왔어요: ' + img.src));
          img.src = IMG_ROOT + s.folder + '/' + a.file;
        }));
      }
    }
    return Promise.all(jobs);
  },
};

// 애니메이션 재생기 (게임 프레임 단위, 1초 = 60)
class Anim {
  constructor(spr, name = 'idle') { this.spr = spr; this.name = name; this.t = 0; this.speed = 1; this.span = null; }
  get def() { return SPR[this.spr].anims[this.name]; }
  play(name, speed = 1, restart = false) {
    if (this.name === name && !restart && !this.span) { this.speed = speed; return; }
    this.name = name; this.t = 0; this.speed = speed; this.span = null;
  }
  // 프레임 f0 → f1 을 n 프레임 동안 보여 주고, 끝나면 f1 에서 멈춰요 (공격 타이밍 맞추기용)
  spanTo(name, f0, f1, n) { this.name = name; this.span = { f0, f1, n: Math.max(1, n), t: 0 }; }
  hold(name, f) { this.spanTo(name, f, f, 1); }
  update() { if (this.span) this.span.t++; else this.t++; }
  get frame() {
    const d = this.def;
    if (this.span) { const s = this.span; return Math.min(d.frames - 1, Math.round(s.f0 + (s.f1 - s.f0) * Math.min(1, s.t / s.n))); }
    const f = Math.floor(this.t * this.speed * d.fps / 60);
    return d.loop ? f % d.frames : Math.min(f, d.frames - 1);
  }
  get done() {
    const d = this.def;
    if (this.span) return this.span.t >= this.span.n;
    return !d.loop && this.t * this.speed * d.fps / 60 >= d.frames;
  }
}

// 한 프레임 그리기. facing 1 = 오른쪽, -1 = 왼쪽
function drawSprite(ctx, spr, anim, frame, x, y, scale, facing, o = {}) {
  const s = SPR[spr], d = s.anims[anim];
  if (!d || !d.img) return;
  const src = o.white ? d.white : o.variant && d.v[o.variant] ? d.v[o.variant] : d.img;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(facing < 0 ? -scale * (o.sx || 1) : scale * (o.sx || 1), scale * (o.sy || 1));
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.comp) ctx.globalCompositeOperation = o.comp;
  const ax = s.ax, ay = s.ay;
  if (o.clipY != null) { ctx.beginPath(); ctx.rect(-ax, -ay, d.fw, o.clipY / scale + ay); ctx.clip(); }
  ctx.drawImage(src, frame * d.fw, 0, d.fw, d.fh, -ax, -ay, d.fw, d.fh);
  ctx.restore();
}
// 보통 그림 + (맞았을 때) 하얀 번쩍임 + (빛나는 것) 빛 번짐까지 한 번에
function drawActor(spr, anim, x, y, scale, facing, o = {}) {
  const c = R.ctx, f = anim.frame;
  drawSprite(c, spr, anim.name, f, x, y, scale, facing, o);
  if (o.flash > 0) drawSprite(c, spr, anim.name, f, x, y, scale, facing, Object.assign({}, o, { white: true, alpha: Math.min(1, o.flash) * (o.alpha == null ? 1 : o.alpha) }));
  if (o.glow) drawSprite(R.gctx, spr, anim.name, f, x, y, scale, facing, Object.assign({}, o, { white: false, alpha: o.glow }));
}
