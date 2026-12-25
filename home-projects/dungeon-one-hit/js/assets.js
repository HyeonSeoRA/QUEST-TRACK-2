/* 그림 불러오기 + 스프라이트 애니메이션
   - 시트는 모두 "가로 한 줄" 이고, 프레임 크기·fps 는 manifest.js(drop.json)에서 와요.
   - 픽셀 아트라서 항상 최근접(nearest)으로 그려요. */
'use strict';

// 캐릭터 시트마다: cx = 몸 가운데 x, fy = 발바닥 y (프레임 안 위치), face = 그림이 처음 보는 쪽 (1 오른쪽 / -1 왼쪽)
const SPR = {
  'hero-knight':      { cx: 49, fy: 80,  face: 1, ol: true },
  'clothed-skeleton': { cx: 22, fy: 51,  face: -1, ol: true },
  'shield-skeleton':  { cx: 29, fy: 56,  face: 1, ol: true },
  'shadow-wizard':    { cx: 49, fy: 140, face: -1, ol: true },
  'graveyard-ghost':  { cx: 11, fy: 48,  face: 1, ol: true },
  'angel':            { cx: 61, fy: 112, face: 1, ol: true },
  'dark-bolt':        { cx: 32, fy: 83,  face: 1 }
};

const Assets = {
  img: {},      // 파일 이름 → 그림
  flash: {},    // 파일 이름 → 하얗게 칠한 실루엣 (맞았을 때 번쩍)
  outl: {},     // 파일 이름 → 어두운 테두리를 두른 그림 (캐릭터가 배경에서 또렷하게 보이게)
  ready: false,
  sil: {},      // 한 가지 색으로 칠한 실루엣 캐시 (경고색 같은 데 써요)

  silhouette(file, color) {
    const k = file + color;
    if (!this.sil[k]) {
      const im = this.img[file], c = document.createElement('canvas');
      c.width = im.width; c.height = im.height;
      const x = c.getContext('2d');
      x.drawImage(im, 0, 0);
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      this.sil[k] = c;
    }
    return this.sil[k];
  },

  load(onProgress) {
    const files = [];
    for (const id in MANIFEST) for (const k in MANIFEST[id]) files.push(MANIFEST[id][k].file);
    let done = 0;
    return Promise.all(files.map((f) => new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        this.img[f] = im;
        const c = document.createElement('canvas');
        c.width = im.width; c.height = im.height;
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0);
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        this.flash[f] = c;
        const sp = SPR[f.split('_')[0]];
        if (sp && sp.ol) {
          const sil = document.createElement('canvas'); sil.width = im.width; sil.height = im.height;
          const sx = sil.getContext('2d');
          sx.drawImage(im, 0, 0); sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = '#08050f'; sx.fillRect(0, 0, sil.width, sil.height);
          const o = document.createElement('canvas'); o.width = im.width; o.height = im.height;
          const ox = o.getContext('2d');
          ox.globalAlpha = 0.9;
          for (const d of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ox.drawImage(sil, d[0], d[1]);
          ox.globalAlpha = 1; ox.drawImage(im, 0, 0);
          this.outl[f] = o;
        }
        done++;
        if (onProgress) onProgress(done / files.length);
        res();
      };
      im.onerror = () => rej(new Error('그림을 불러오지 못했어요: assets/images/' + f));
      im.src = 'assets/images/' + f;
    }))).then(() => { this.ready = true; });
  }
};

// 한 캐릭터(또는 효과)의 애니메이션 재생기
class Anim {
  constructor(id) { this.id = id; this.key = ''; this.t = 0; this.speed = 1; this.done = false; }

  play(key, opt) {
    opt = opt || {};
    if (this.key === key && !opt.restart) { if (opt.speed !== undefined) this.speed = opt.speed; return; }
    this.key = key; this.t = 0; this.done = false; this.speed = opt.speed === undefined ? 1 : opt.speed;
  }
  get def() { return MANIFEST[this.id][this.key]; }
  get length() { const a = this.def; return a.n / (a.fps * this.speed); }   // 한 번 다 도는 시간(초)
  update(dt) {
    const a = this.def;
    this.t += dt * this.speed;
    if (!a.loop && this.t * a.fps >= a.n) this.done = true;
  }
  get frame() {
    const a = this.def;
    const f = Math.floor(this.t * a.fps);
    return a.loop ? f % a.n : Math.min(f, a.n - 1);
  }
  // (x, y) = 발 위치. dir = 보는 방향
  draw(ctx, x, y, dir, o) {
    o = o || {};
    const a = this.def;
    const sp = SPR[this.id] || { cx: a.fw / 2, fy: a.fh / 2, face: 1 };
    const cx = o.cx !== undefined ? o.cx : sp.cx;
    const fy = o.fy !== undefined ? o.fy : sp.fy;
    const flip = dir !== 0 && dir !== sp.face;
    const sx = this.frame * a.fw;
    const src = o.flash ? Assets.flash[a.file] : ((sp.ol && Assets.outl[a.file]) || Assets.img[a.file]);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(flip ? -(o.scale || 1) : (o.scale || 1), o.scale || 1);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(src, sx, 0, a.fw, a.fh, -cx, -fy, a.fw, a.fh);
    if (o.tint) {                      // 경고색을 위에 덧칠해요
      ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * (o.tintA || 0.5);
      ctx.drawImage(Assets.silhouette(a.file, o.tint), sx, 0, a.fw, a.fh, -cx, -fy, a.fw, a.fh);
    }
    ctx.restore();
  }
}
