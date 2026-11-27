'use strict';
// =============================================================
//  그림(스프라이트 시트) 정보와 불러오기
//  모든 시트는 프레임이 가로 한 줄로 이어져 있어요. (assets/drop.json 과 같은 숫자)
//  [파일, 프레임 너비, 프레임 높이, 프레임 수, fps, 반복?, 기준점x, 기준점y]
//  기준점(ax, ay)은 캐릭터의 "발밑 가운데" 위치예요.
// =============================================================

const W = 1600, H = 900;      // 게임 화면 크기
const Z = 3;                  // 도트 1칸을 화면 3칸으로 키워서 그려요
const VW = W / Z, VH = H / Z; // 화면에 보이는 세계 크기

const IMG_ROOT = 'assets/images/';

const SPRITES = {
  knight: {           // 기사 영웅 (주인공) — 오른쪽을 봄
    folder: 'knight-hero', faceRight: true, ax: 10, ay: 24,
    anims: {
      idle:    ['knight-hero_idle.png',     22, 24, 5, 10, true],
      walk:    ['knight-hero_walk.png',     22, 24, 6, 10, true],
      run:     ['knight-hero_run.png',      22, 24, 6, 14, true],
      jump:    ['knight-hero_jump.png',     22, 24, 4, 10, true],
      fall:    ['knight-hero_fall.png',     22, 24, 4, 10, true],
      attack1: ['knight-hero_attack.png',   40, 30, 10, 14, false, 20, 30],
      attack2: ['knight-hero_attack_2.png', 40, 30, 12, 14, false, 20, 30],
      attack3: ['knight-hero_attack_3.png', 40, 30, 8, 14, false, 20, 30],
      hit:     ['knight-hero_hit.png',      22, 24, 6, 12, false],
      hit2:    ['knight-hero_hit_2.png',    22, 24, 6, 12, false],
      roll:    ['knight-hero_roll.png',     22, 24, 11, 10, false],
    },
  },
  opossum: {          // 주머니쥐 — 왼쪽을 봄
    folder: 'opossum', faceRight: false, ax: 16, ay: 25,
    anims: {
      walk: ['opossum_walk.png', 35, 26, 6, 10, true],
    },
  },
  slime: {            // 초록 슬라임
    folder: 'green-slime', faceRight: true, ax: 15, ay: 15,
    anims: {
      idle:   ['green-slime_idle.png',   22, 15, 10, 10, true],
      walk:   ['green-slime_walk.png',   22, 15, 10, 10, true],
      attack: ['green-slime_attack.png', 22, 15, 10, 14, false],
      death:  ['green-slime_death.png',  22, 15, 10, 10, false],
      wave:   ['green-slime_wave.png',   22, 15, 10, 10, true],
    },
  },
  golem: {            // 갑옷 골렘
    folder: 'armored-golem', faceRight: false, ax: 16, ay: 30,
    anims: {
      idle:   ['armored-golem_idle.png',   31, 32, 4, 10, true],
      run:    ['armored-golem_run.png',    31, 32, 4, 10, true],
      attack: ['armored-golem_attack.png', 31, 32, 11, 10, false],
      hit:    ['armored-golem_hit.png',    31, 32, 5, 10, false],
    },
  },
  gollux: {           // 바위 거인 보스 — 오른쪽을 봄
    folder: 'gollux', faceRight: true, ax: 36, ay: 92,
    anims: {
      idle:   ['gollux_idle.png',   108, 92, 5, 12, true],
      walk:   ['gollux_walk.png',   108, 92, 8, 12, true],
      attack: ['gollux_attack.png', 108, 92, 19, 12, false],
      hit:    ['gollux_hit.png',    108, 92, 4, 12, false],
    },
  },
  demon: {            // 날개 악마 보스 — 왼쪽을 봄
    folder: 'flying-demon', faceRight: false, ax: 68, ay: 123,
    anims: {
      idle:   ['flying-demon_idle.png',   156, 125, 6, 10, true],
      attack: ['flying-demon_attack.png', 221, 170, 11, 14, false, 140, 157],
    },
  },
};

// 배열을 알아보기 쉬운 모양으로 바꿔 둬요.
for (const key in SPRITES) {
  const s = SPRITES[key];
  for (const name in s.anims) {
    const a = s.anims[name];
    s.anims[name] = {
      file: a[0], fw: a[1], fh: a[2], frames: a[3], fps: a[4], loop: a[5],
      ax: a[6] !== undefined ? a[6] : s.ax,
      ay: a[7] !== undefined ? a[7] : s.ay,
      img: null, white: null, ice: null,
    };
  }
}

const Assets = { loaded: 0, total: 0 };

// 그림 모양 그대로 한 가지 색으로 칠한 그림 (맞았을 때 번쩍, 얼었을 때 파랗게)
function makeSilhouette(img, color) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

// 모든 그림 불러오기 (HTML Image 사용)
function loadAssets(onProgress) {
  const jobs = [];
  for (const key in SPRITES) {
    const s = SPRITES[key];
    for (const name in s.anims) {
      const a = s.anims[name];
      Assets.total++;
      jobs.push(new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          a.img = img;
          a.white = makeSilhouette(img, '#ffffff');
          a.ice = makeSilhouette(img, '#8fdcff');
          Assets.loaded++;
          if (onProgress) onProgress(Assets.loaded / Assets.total);
          resolve();
        };
        img.onerror = () => reject(new Error('그림을 못 불러왔어요: ' + img.src));
        img.src = IMG_ROOT + s.folder + '/' + a.file;
      }));
    }
  }
  return Promise.all(jobs);
}

// 애니메이션 재생기
class Anim {
  constructor(sprite, name) {
    this.sprite = sprite;
    this.name = name;
    this.t = 0;
    this.speed = 1;
  }
  get def() { return SPRITES[this.sprite].anims[this.name]; }
  play(name, speed = 1, restart = false) {
    if (this.name === name && !restart) { this.speed = speed; return; }
    this.name = name; this.t = 0; this.speed = speed;
  }
  update(dt) { this.t += dt * this.speed; }
  get frame() {
    const d = this.def;
    const f = Math.floor(this.t * d.fps);
    return d.loop ? f % d.frames : Math.min(f, d.frames - 1);
  }
  get done() { const d = this.def; return !d.loop && this.t * d.fps >= d.frames; }
}

// 화면(카메라) 위치. ox, oy 는 세계 좌표를 화면 좌표로 옮기는 값이에요.
const View = {
  x: 0, y: 0, ox: 0, oy: 0,
  set(cx, cy) {
    this.x = cx - VW / 2; this.y = cy - VH / 2;
    this.ox = -Math.round(this.x * Z); this.oy = -Math.round(this.y * Z);
  },
  // 세계 좌표로 그릴 준비 (이펙트용)
  apply(ctx) { ctx.setTransform(Z, 0, 0, Z, this.ox, this.oy); },
};

// 스프라이트 한 프레임 그리기 (도트가 흐려지지 않게 화면 칸에 딱 맞춰요)
// d: 애니메이션 정보, flip: 좌우 뒤집기, src: 다른 그림(하얀 실루엣 등)
function drawSprite(ctx, d, frame, x, y, scale, flip, src) {
  if (!d.img) return;
  const k = Math.round(Z * scale);
  const sx = Math.round(x * Z) + View.ox, sy = Math.round(y * Z) + View.oy;
  ctx.setTransform(flip ? -k : k, 0, 0, k, sx, sy);
  ctx.drawImage(src || d.img, frame * d.fw, 0, d.fw, d.fh, -d.ax, -d.ay, d.fw, d.fh);
}
