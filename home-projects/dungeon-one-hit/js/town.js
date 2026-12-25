/* 마을: 여관, 잡화점, 전직 교관, 게시판, 던전 입구가 있는 옆면 거리
   낮 → 저녁 → 밤이 있고(여관에서 잠자면 바뀌어요), 하늘·불빛·반딧불이가 시간대에 따라 달라져요. */
'use strict';

const TOWN = { w: 2600, spawn: 190, inn: 520, board: 840, fountain: 1070, shop: 1340, job: 1790, gate: 2380 };

// ───────── 사람(NPC)을 코드로 그려요 ─────────
function outlined(src) {
  const w = src.width, h = src.height;
  const sil = mk(w, h), sx = sil.getContext('2d');
  sx.drawImage(src, 0, 0); sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = '#08050f'; sx.fillRect(0, 0, w, h);
  const o = mk(w, h), ox = o.getContext('2d');
  for (const d of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ox.drawImage(sil, d[0], d[1]);
  ox.drawImage(src, 0, 0);
  return o;
}
function npcFrame(o, f) {
  const c = mk(44, 64), g = c.getContext('2d'), cx = 22, fy = 60, b = f, bw = o.wide || 0, tw = 16 + bw, L = cx - tw / 2, Rr = cx + tw / 2;
  const skinSh = shade(o.skin, 0.82), skinHi = shade(o.skin, 1.08);
  // 다리와 신발 (주름과 밑창)
  for (const lx of [cx - 6 - bw / 2, cx + 1]) {
    const lw = 5 + bw / 2;
    fr(g, o.pants, lx, fy - 12, lw, 10); fr(g, shade(o.pants, 1.25), lx, fy - 12, 1, 10); fr(g, shade(o.pants, 0.75), lx + lw - 1, fy - 12, 1, 10);
    fr(g, shade(o.pants, 0.85), lx + 1, fy - 7, lw - 2, 1);
  }
  for (const bx of [cx - 7 - bw / 2, cx]) {
    fr(g, o.boots, bx, fy - 4, 7 + bw / 2, 4); fr(g, shade(o.boots, 1.4), bx, fy - 4, 7 + bw / 2, 1); fr(g, '#0e0a08', bx, fy - 1, 8 + bw / 2, 1); fr(g, shade(o.boots, 1.6), bx + 1, fy - 3, 1, 1);
  }
  if (o.pack) {                                                                          // 등짐
    const px = L - 11;
    fr(g, shade(o.pack, 0.6), px - 1, fy - 37 + b, 11, 23); fr(g, o.pack, px, fy - 36 + b, 9, 21); fr(g, shade(o.pack, 1.3), px, fy - 36 + b, 9, 2); fr(g, shade(o.pack, 1.15), px, fy - 34 + b, 2, 19);
    fr(g, shade(o.pack, 0.7), px, fy - 24 + b, 9, 2); fr(g, '#f2c869', px + 3, fy - 24 + b, 3, 2); fr(g, shade(o.pack, 0.75), px + 7, fy - 34 + b, 2, 19);
    fr(g, '#e8e0c8', px + 2, fy - 38 + b, 5, 2);
  }
  // 몸 (옷 주름, 깃, 허리띠)
  fr(g, o.robe, L, fy - 32 + b, tw, 22); fr(g, o.robeHi, L, fy - 32 + b, 3, 22); fr(g, o.robeSh, Rr - 3, fy - 32 + b, 3, 22);
  for (const fx of [Math.floor(tw / 3), Math.floor(tw * 2 / 3)]) fr(g, o.robeSh, L + fx, fy - 26 + b, 1, 14);
  fr(g, shade(o.robe, 1.25), L + 3, fy - 31 + b, tw - 6, 1);
  fr(g, shade(o.robeSh, 0.8), L, fy - 11 + b, tw, 1);
  fr(g, o.belt, L, fy - 18 + b, tw, 2); fr(g, shade(o.belt, 1.5), L, fy - 18 + b, tw, 1);
  fr(g, '#8a6a20', cx - 2, fy - 19 + b, 5, 4); fr(g, '#f2c869', cx - 1, fy - 19 + b, 3, 3); fr(g, '#fff2cf', cx - 1, fy - 19 + b, 1, 1);
  if (o.apron) {
    const aw = 10 + bw / 2;
    fr(g, o.apron, cx - 5, fy - 16 + b, aw, 16); fr(g, shade(o.apron, 1.08), cx - 5, fy - 16 + b, 2, 16); fr(g, shade(o.apron, 0.8), cx - 5 + aw - 2, fy - 16 + b, 2, 16);
    fr(g, shade(o.apron, 0.72), cx - 5, fy - 3 + b, aw, 1); fr(g, shade(o.apron, 0.85), cx - 3, fy - 11 + b, 6, 1); fr(g, shade(o.apron, 0.85), cx - 3, fy - 11 + b, 1, 4); fr(g, shade(o.apron, 0.85), cx + 2, fy - 11 + b, 1, 4);
  }
  // 팔: 소매 · 소맷단 · 손 (한 프레임은 팔이 조금 올라가요)
  const armUp = f ? 2 : 0;
  for (const side of [-1, 1]) {
    const ax = side < 0 ? L - 3 : Rr - 1;
    fr(g, o.robe, ax, fy - 31 + b, 4, 13 - (side > 0 ? armUp : 0)); fr(g, side < 0 ? o.robeHi : o.robeSh, ax + (side < 0 ? 0 : 3), fy - 31 + b, 1, 13 - (side > 0 ? armUp : 0));
    const hy = fy - 18 + b - (side > 0 ? armUp : 0);
    fr(g, shade(o.robe, 0.7), ax, hy - 1, 4, 1); fr(g, o.skin, ax, hy, 4, 3); fr(g, skinHi, ax, hy, 1, 2); fr(g, skinSh, ax + 3, hy + 1, 1, 2);
  }
  if (o.mug) { const my = fy - 25 + b - f; fr(g, '#6a4a14', Rr + 1, my - 1, 7, 8); fr(g, '#c9a050', Rr + 2, my, 5, 6); fr(g, '#e8cc8a', Rr + 2, my, 1, 6); fr(g, '#f4f0e0', Rr + 1, my - 2, 6, 3); fr(g, '#fff', Rr + 2, my - 3, 2, 1); fr(g, '#c9a050', Rr + 7, my + 1, 1, 3); }
  // 목 · 머리
  fr(g, skinSh, cx - 2, fy - 33 + b, 4, 2);
  fr(g, o.skin, cx - 5, fy - 44 + b, 10, 12); fr(g, skinHi, cx - 5, fy - 43 + b, 2, 9); fr(g, skinSh, cx + 3, fy - 41 + b, 2, 9); fr(g, skinSh, cx - 4, fy - 33 + b, 8, 1);
  fr(g, o.skin, cx - 6, fy - 40 + b, 1, 3); fr(g, o.skin, cx + 5, fy - 40 + b, 1, 3); fr(g, skinSh, cx + 5, fy - 39 + b, 1, 1);                 // 귀
  fr(g, '#f6f0ee', cx - 3, fy - 39 + b, 2, 2); fr(g, '#f6f0ee', cx + 1, fy - 39 + b, 2, 2); fr(g, '#1a1020', cx - 2, fy - 38 + b, 1, 2); fr(g, '#1a1020', cx + 2, fy - 38 + b, 1, 2);   // 눈
  fr(g, shade(o.hair || o.hatCol || '#5a3a2a', 0.7), cx - 3, fy - 41 + b, 3, 1); fr(g, shade(o.hair || o.hatCol || '#5a3a2a', 0.7), cx + 1, fy - 41 + b, 3, 1);        // 눈썹
  fr(g, skinSh, cx, fy - 37 + b, 1, 2); fr(g, skinHi, cx - 1, fy - 37 + b, 1, 1);                                                                          // 코
  fr(g, '#a84a3a', cx - 1, fy - 34 + b, 3, 1);                                                                                                                // 입
  if (o.cheek) { fr(g, '#e8806a', cx - 5, fy - 36 + b, 2, 1); fr(g, '#e8806a', cx + 3, fy - 36 + b, 2, 1); }
  if (o.beard) {
    fr(g, o.beard, cx - 5, fy - 36 + b, 10, 6); fr(g, o.beard, cx - 6, fy - 38 + b, 2, 6); fr(g, o.beard, cx + 4, fy - 38 + b, 2, 6);
    fr(g, shade(o.beard, 1.2), cx - 5, fy - 36 + b, 2, 5); fr(g, shade(o.beard, 0.78), cx + 2, fy - 34 + b, 3, 4); fr(g, shade(o.beard, 0.78), cx - 3, fy - 31 + b, 6, 1);
    for (let i = 0; i < 4; i++) fr(g, shade(o.beard, 0.88), cx - 4 + i * 3, fy - 33 + b, 1, 2);
    fr(g, '#a84a3a', cx - 1, fy - 34 + b, 3, 1);
  }
  if (o.mustache) { fr(g, o.mustache, cx - 4, fy - 36 + b, 8, 2); fr(g, shade(o.mustache, 1.3), cx - 4, fy - 36 + b, 3, 1); fr(g, shade(o.mustache, 0.7), cx - 4, fy - 35 + b, 1, 2); fr(g, shade(o.mustache, 0.7), cx + 3, fy - 35 + b, 1, 2); }
  // 머리 장식
  if (o.hat === 'hood') { fr(g, o.hatCol, cx - 8, fy - 47 + b, 16, 7); fr(g, o.hatCol, cx - 8, fy - 47 + b, 3, 16); fr(g, o.hatCol, cx + 5, fy - 47 + b, 3, 16); fr(g, shade(o.hatCol, 0.8), cx - 8, fy - 41 + b, 16, 1); }
  else if (o.hat === 'cap') {
    fr(g, o.hatCol, cx - 7, fy - 49 + b, 14, 7); fr(g, shade(o.hatCol, 1.3), cx - 7, fy - 49 + b, 14, 1); fr(g, shade(o.hatCol, 1.15), cx - 7, fy - 48 + b, 3, 6); fr(g, shade(o.hatCol, 0.75), cx + 4, fy - 48 + b, 3, 6);
    fr(g, o.hatCol, cx - 10, fy - 43 + b, 20, 2); fr(g, shade(o.hatCol, 1.3), cx - 10, fy - 43 + b, 20, 1); fr(g, shade(o.hatCol, 0.6), cx - 10, fy - 42 + b, 20, 1);
    fr(g, '#c0392b', cx - 7, fy - 45 + b, 14, 2); fr(g, '#e8e8f0', cx + 5, fy - 54 + b, 2, 6); fr(g, '#fff', cx + 5, fy - 54 + b, 1, 4); fr(g, '#c8c8d8', cx + 6, fy - 52 + b, 2, 3);  // 깃털
  }
  else if (o.hat === 'band') { fr(g, o.hair, cx - 6, fy - 47 + b, 12, 5); fr(g, shade(o.hair, 1.25), cx - 6, fy - 47 + b, 12, 1); fr(g, shade(o.hair, 0.75), cx - 6, fy - 43 + b, 2, 3); fr(g, shade(o.hair, 0.75), cx + 4, fy - 43 + b, 2, 3); fr(g, o.hatCol, cx - 6, fy - 43 + b, 12, 2); fr(g, shade(o.hatCol, 1.3), cx - 6, fy - 43 + b, 12, 1); fr(g, o.hatCol, cx + 5, fy - 43 + b, 4, 5); fr(g, shade(o.hatCol, 0.7), cx + 6, fy - 40 + b, 3, 2); }
  else { fr(g, o.hair, cx - 6, fy - 47 + b, 12, 5); fr(g, o.hair, cx - 6, fy - 43 + b, 2, 6); }
  return outlined(c);
}
function makeNpc(o) { return { frames: [npcFrame(o, 0), npcFrame(o, 1)], cx: 22, fy: 60 }; }
const NPC_DEF = {
  merchant: { pants: '#4a3a2a', boots: '#2a1c12', robe: '#3f7a52', robeHi: '#5aa070', robeSh: '#2a5a3a', belt: '#2a1c12', skin: '#e8b890', apron: '#e8dcc0', pack: '#8a5a30', hat: 'cap', hatCol: '#c9a050', mustache: '#6a4a30', cheek: true },
  innkeeper: { pants: '#3a3a4a', boots: '#2a1c12', robe: '#a04a3a', robeHi: '#c06a50', robeSh: '#7a3028', belt: '#2a1c12', skin: '#f0c4a0', apron: '#f4f0e6', hat: 'band', hatCol: '#e0503f', hair: '#8a5a3a', beard: '#c8c0b0', wide: 4, mug: true, cheek: true }
};

// ───────── 연습용 허수아비 ─────────
class Dummy extends Enemy {
  constructor(x) {
    super(x);
    this.kind = 'dummy'; this.solid = false; this.state = 'idle'; this.hp = 99999;
    this.hitW = 20; this.hitH = 50; this.wob = 0; this.wobDir = 1; this.sum = 0; this.sumT = 0;
    if (!Dummy.cv) {
      const c = mk(48, 64), g = c.getContext('2d'), cx = 24, fy = 60;
      for (let i = 0; i < 4; i++) fr(g, i % 2 ? '#4a4a58' : '#5a5a6a', cx - 10 + i * 5, fy - 3 - (i === 1 || i === 2 ? 2 : 0), 5, 3 + (i === 1 || i === 2 ? 2 : 0));   // 받침 돌무더기
      fr(g, '#8a8a9c', cx - 10, fy - 3, 20, 1); fr(g, '#2a2a38', cx - 10, fy - 1, 20, 1);
      fr(g, '#6a4a2a', cx - 2, fy - 46, 4, 42); fr(g, '#9a7040', cx - 2, fy - 46, 1, 42); fr(g, '#3e2a16', cx + 1, fy - 46, 1, 42);          // 기둥
      fr(g, '#6a4a2a', cx - 16, fy - 37, 32, 4); fr(g, '#9a7040', cx - 16, fy - 37, 32, 1); fr(g, '#3e2a16', cx - 16, fy - 34, 32, 1);          // 가로대
      for (const rx of [-5, 3]) { fr(g, '#c8b060', cx + rx, fy - 38, 2, 6); fr(g, '#8a7030', cx + rx, fy - 38, 2, 1); }                             // 새끼줄
      for (const hx of [-19, 15]) for (let i = 0; i < 5; i++) { fr(g, i % 2 ? '#d8bb7a' : '#e8cc8a', cx + hx + i, fy - 37 + (i % 2) * 2 - 1, 1, 5 - (i % 3)); }          // 손끝 짚
      fr(g, '#8a6a30', cx - 9, fy - 43, 18, 24); fr(g, '#c9a96a', cx - 8, fy - 42, 16, 22);                                                         // 몸통(삼베)
      fr(g, '#dcc080', cx - 8, fy - 42, 4, 22); fr(g, '#a8884a', cx + 5, fy - 42, 3, 22);
      for (let y = -41; y < -20; y += 3) fr(g, '#b09050', cx - 7, fy + y, 14, 1);                                                                      // 삼베 결
      fr(g, '#8a2a2a', cx - 6, fy - 34, 12, 6); fr(g, '#a83a3a', cx - 6, fy - 34, 12, 1); for (let i = 0; i < 6; i++) fr(g, '#e8cc8a', cx - 6 + i * 2, fy - 31, 1, 1);    // 기운 천
      fr(g, '#5a3a1a', cx - 9, fy - 22, 18, 3); fr(g, '#8a6a30', cx - 9, fy - 22, 18, 1); fr(g, '#d8b45a', cx - 1, fy - 22, 3, 3);                    // 허리띠
      for (let i = 0; i < 6; i++) fr(g, i % 2 ? '#d8bb7a' : '#e8cc8a', cx - 8 + i * 3, fy - 19 + (i % 2), 2, 4);                                       // 아래로 삐져나온 짚
      fr(g, '#d8bb7a', cx - 7, fy - 56, 14, 13); fr(g, '#ecd69a', cx - 7, fy - 56, 4, 12); fr(g, '#a8884a', cx + 4, fy - 55, 3, 11); fr(g, '#8a6a3a', cx - 7, fy - 45, 14, 1);   // 머리
      fr(g, '#1a1008', cx - 4, fy - 52, 3, 3); fr(g, '#1a1008', cx + 1, fy - 52, 3, 3); fr(g, '#d8bb7a', cx - 3, fy - 51, 1, 1); fr(g, '#d8bb7a', cx + 2, fy - 51, 1, 1);    // 눈
      fr(g, '#1a1008', cx - 3, fy - 47, 7, 1); for (let i = 0; i < 4; i++) fr(g, '#1a1008', cx - 3 + i * 2, fy - 48, 1, 3);                           // 꿰맨 입
      fr(g, '#6a4a2a', cx - 11, fy - 58, 22, 3); fr(g, '#8a6a3a', cx - 11, fy - 58, 22, 1);                                                          // 모자 챙
      fr(g, '#6a4a2a', cx - 6, fy - 66, 12, 8); fr(g, '#8a6a3a', cx - 6, fy - 66, 4, 8); fr(g, '#3e2a16', cx + 3, fy - 66, 3, 8); fr(g, '#c0392b', cx - 6, fy - 61, 12, 2);
      for (let i = 0; i < 7; i++) fr(g, i % 2 ? '#d8bb7a' : '#e8cc8a', cx - 11 + i * 3, fy - 56, 1, 3 + (i % 3));                                       // 머리 밑 짚
      Dummy.cv = outlined(c);
      const fl = mk(48, 64), fx = fl.getContext('2d'); fx.drawImage(Dummy.cv, 0, 0); fx.globalCompositeOperation = 'source-atop'; fx.fillStyle = '#fff'; fx.fillRect(0, 0, 48, 64); Dummy.fl = fl;
    }
  }
  update(dt) { this.wob *= Math.pow(0.04, dt); this.flashT = Math.max(0, this.flashT - dt); this.sumT -= dt; if (this.sumT <= 0) this.sum = 0; }
  takeHit(h) {
    this.flashT = 0.07; this.wob = clamp(h.dir * (0.1 + Math.min(0.2, h.dmg * 0.08)), -0.3, 0.3); this.wobDir = h.dir;
    this.sum += h.dmg; this.sumT = 1.6;
    Sound.sfx(h.combo === 2 ? 'hit2' : 'hit');
    Fx.text(this.x, this.y - 66, h.dmg, h.crit ? '#ff8a3a' : '#ffe9a0');
    Fx.burst(this.x, this.y - 34, 8, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.9, min: 50, max: 140, up: 30, color: ['#e8cc8a', '#d8bb7a', '#c9a96a'], life: 0.5, grav: 300 });
    Fx.burst(this.x, this.y - 30, 5, { angle: h.dir > 0 ? 0 : Math.PI, spread: 0.5, min: 140, max: 260, color: ['#fff', '#ffe9a0'], streak: true, life: 0.14, grav: 0, add: true });
    return 'hit';
  }
  ignite() { }
  stun() { }
  applyDot() { }
  die() { }
  draw(ctx) {
    Fx.shadow(ctx, this.x, FLOOR, 26, 0.9);
    ctx.save(); ctx.translate(Math.round(this.x), FLOOR - 3); ctx.rotate(this.wob * Math.sin(performance.now() / 70));
    ctx.drawImage(Dummy.cv, -24, -57);
    if (this.flashT > 0) { ctx.globalAlpha = 0.7; ctx.drawImage(Dummy.fl, -24, -57); ctx.globalAlpha = 1; }
    ctx.restore();
  }
}

// ───────── 마을 ─────────
class Town {
  constructor() {
    this.type = 'town'; this.index = 0; this.w = TOWN.w; this.minX = 60; this.maxX = this.w - 60;
    this.platforms = []; this.braziers = []; this.altar = null; this.gate = 0; this.gateOpen = false; this.t = 0;
    this.tod = Save.data.tod; this.todF = this.tod;
    this.windows = []; this.lamps = [];
    this.spots = [
      { id: 'inn', x: TOWN.inn, label: '달빛 여관' },
      { id: 'board', x: TOWN.board, label: '게시판' },
      { id: 'shop', x: TOWN.shop, label: '잡화점' },
      { id: 'job', x: TOWN.job, label: '전직 교관' },
      { id: 'gate', x: TOWN.gate, label: '던전 입구' }
    ];
    this.npcs = [
      { id: 'inn', x: TOWN.inn + 50, spr: makeNpc(NPC_DEF.innkeeper), dir: -1, y: FLOOR, name: '여관 주인' },
      { id: 'shop', x: TOWN.shop, spr: makeNpc(NPC_DEF.merchant), dir: -1, y: FLOOR - 6, name: '상인' }
    ];
    this.trainer = { x: TOWN.job + 8, dir: -1, anim: new Anim('hero-knight') };
    this.trainer.anim.play('idle');
    this.birds = [0, 1, 2].map((i) => ({ x: i * 260, y: 50 + i * 20, sp: 14 + i * 5, ph: i * 2 }));
    this.leaves = [];
    this.flies = [];
    for (let i = 0; i < 40; i++) this.flies.push({ x: Math.random() * this.w, y: FLOOR - 30 - Math.random() * 110, ph: Math.random() * 6, sp: 0.4 + Math.random() * 0.8 });
    this.stars = [];
    for (let i = 0; i < 90; i++) this.stars.push({ x: Math.random(), y: Math.random() * 0.55, s: Math.random() < 0.2 ? 2 : 1, ph: Math.random() * 6 });
    this.bake();
  }

  nearSpot(px) {
    let best = null, bd = 60;
    for (const s of this.spots) { const d = Math.abs(px - s.x); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  setTod(v) { this.tod = v; Save.data.tod = v; Save.save(); }

  // ── 그림 한 번 그려 두기 ──
  bake() {
    const rnd = seeded(4242), F = FLOOR;
    this.fa = 0.12; this.fb = 0.4; this.fc = 0.7;

    // 먼 산과 성
    const A = (this.A = mk(this.w * this.fa + MAXW, WORLD_H)), a = A.getContext('2d');
    const ridge = (col, base, amp, seedv, step) => {
      const r = seeded(seedv); let y = base;
      for (let x = 0; x < A.width; x += step) { y = clamp(y + (r() - 0.5) * amp, base - amp * 2.2, base + amp); fr(a, col, x, y, step, WORLD_H - y); }
    };
    ridge('#7d8fc2', F - 150, 26, 11, 6); ridge('#6a7bb0', F - 110, 20, 23, 5);
    const cx0 = Math.floor(A.width * 0.62);                                        // 언덕 위의 성
    fr(a, '#5b6a9c', cx0 - 60, F - 150, 120, 60);
    for (const [dx, h, w] of [[-52, 70, 18], [-20, 96, 22], [14, 78, 18], [40, 64, 16]]) {
      fr(a, '#55649a', cx0 + dx, F - 150 - h, w, h); fr(a, '#4a5888', cx0 + dx + w - 4, F - 150 - h, 4, h);
      for (let k = 0; k < w; k += 6) fr(a, '#55649a', cx0 + dx + k, F - 150 - h - 5, 4, 5);
      fr(a, '#e8c070', cx0 + dx + w / 2 - 1, F - 150 - h + 14, 3, 5);
    }
    ridge('#566690', F - 70, 14, 37, 4);

    // 멀리 보이는 집들 (0.4배)
    const B = (this.B = mk(this.w * this.fb + MAXW + 200, WORLD_H)), b = B.getContext('2d');
    const roofCols = ['#8a5a6a', '#6a6a9a', '#9a6a5a', '#5a7a8a'];
    for (let x = 20; x < B.width - 60;) {
      const w = 70 + Math.floor(rnd() * 60), h = 54 + Math.floor(rnd() * 50), rc = roofCols[Math.floor(rnd() * roofCols.length)];
      const wall = ['#b8aebc', '#c4b8a8', '#aab0c4'][Math.floor(rnd() * 3)];
      fr(b, wall, x, F - 12 - h, w, h); fr(b, shade(wall, 0.85), x + w - 8, F - 12 - h, 8, h);
      for (let r = 0; r < 36; r++) { const wd = 8 + (w + 16 - 8) * r / 35; fr(b, r % 5 === 4 ? shade(rc, 0.8) : rc, x + (w - wd) / 2, F - 12 - h - 36 + r, wd, 1); }
      if (rnd() < 0.6) fr(b, shade(rc, 0.7), x + w * 0.7, F - 12 - h - 52, 10, 26);
      for (let k = 0; k < 2; k++) { const wx = x + 12 + k * (w - 34); fr(b, '#3a3a5a', wx, F - 12 - h + 14, 10, 14); fr(b, '#ffd890', wx + 1, F - 12 - h + 15, 8, 12); fr(b, '#3a3a5a', wx + 4, F - 12 - h + 15, 1, 12); this.windows.push({ layer: 'b', x: wx + 5, y: F - 12 - h + 21 }); }
      x += w + 8 + Math.floor(rnd() * 26);
    }
    fr(b, '#8a8aa8', 0, F - 12, B.width, 12);
    for (let y = 0; y < 60; y++) { b.globalAlpha = 0.35 * (y / 60); fr(b, '#c8d0f0', 0, F - 60 + y, B.width, 1); }                // 아래쪽 옅은 안개
    b.globalAlpha = 1;

    // 가까운 나무와 울타리 (0.7배)
    const N = (this.N = mk(this.w * this.fc + MAXW + 200, WORLD_H)), n = N.getContext('2d');
    for (let x = 30; x < N.width - 30; x += 110 + Math.floor(rnd() * 140)) this.tree(n, x, F - 4, 0.9 + rnd() * 0.5, rnd);
    for (let x = 0; x < N.width; x += 18) { fr(n, '#7a5a3a', x, F - 24, 4, 24); fr(n, '#9a7a4a', x, F - 24, 1, 24); }
    fr(n, '#8a6a40', 0, F - 18, N.width, 3); fr(n, '#8a6a40', 0, F - 9, N.width, 3);

    // 거리와 건물 (1배)
    const C = (this.C = mk(this.w, WORLD_H)), c = C.getContext('2d');
    for (let x = 60; x < this.w; x += 340 + Math.floor(rnd() * 160)) if (Math.abs(x - TOWN.gate) > 220) this.tree(c, x, F, 1.2 + rnd() * 0.4, rnd, true);
    this.bakeInn(c, TOWN.inn - 30); this.bakeShop(c, TOWN.shop); this.bakeGuild(c, TOWN.job); this.bakeGate(c, TOWN.gate);
    this.bakeBoard(c, TOWN.board); this.bakeFountainBase(c, TOWN.fountain);
    // 길
    const stone = ['#9a93a8', '#8a8398', '#a8a0b8', '#7f788e'];
    fr(c, '#6e6880', 0, F, this.w, 18);
    for (let x = 0; x < this.w; x += 14) for (let r = 0; r < 2; r++) fr(c, stone[Math.floor(rnd() * 4)], x + (r % 2) * 7, F + 1 + r * 8, 13, 7);
    fr(c, '#b8b0c8', 0, F, this.w, 1);
    for (let x = 0; x < this.w; x += 6 + Math.floor(rnd() * 22)) { fr(c, '#4f8a4a', x, F - 2, 1, 2); fr(c, '#6aa656', x + 1, F - 3, 1, 3); }   // 풀포기
    bricks(c, 0, F + 18, this.w, WORLD_H - F - 18, 34, 12, ['#5a5568', '#625c72', '#524c60'], '#3a3548', rnd);
    for (let y = F + 18; y < WORLD_H; y++) { c.globalAlpha = 0.55 * ((y - F - 18) / (WORLD_H - F - 18)); fr(c, '#000', 0, y, this.w, 1); }
    c.globalAlpha = 1;
    for (let i = 0; i < 40; i++) fr(c, '#4a7a46', Math.floor(rnd() * this.w), F + 18 + Math.floor(rnd() * 10), 3 + Math.floor(rnd() * 5), 2);   // 이끼
    // 소품: 가로등, 통, 상자, 꽃
    for (const x of [140, 640, 1190, 1560, 2060, 2300]) { this.lamp(c, x); this.lamps.push(x); }
    for (const x of [380, 700, 1160, 1480, 1960, 2200]) this.crate(c, x + Math.floor(rnd() * 40), rnd);

    // 구름 (낮용 흰색, 밤용 푸른빛)
    this.cloudCv = [this.bakeClouds('#ffffff', '#dfe8ff', 5), this.bakeClouds('#6a74a8', '#4a5488', 6)];
    // 앞쪽에서 늘어진 나뭇가지 (지나갈 때 깊이감)
    const T = (this.fgTree = mk(200, WORLD_H)), tg = T.getContext('2d');
    for (let i = 0; i < 18; i++) { const lx = 20 + rnd() * 160, ly = F - 345 + rnd() * 60, r = 12 + rnd() * 16; archShape(tg, i % 3 ? '#0a1a10' : '#102818', lx, ly + r, r); fr(tg, i % 3 ? '#0a1a10' : '#102818', lx - r, ly + r, r * 2, 6); }
    fr(tg, '#0a1208', 0, F - 330, 200, 5);
    this.fgTrees = [];
  }

  tree(c, x, base, s, rnd, front) {              // 나무: 껍질 있는 줄기, 4단 음영의 잎 덩어리(어둠 → 중간 → 밝음 → 반짝)
    const th = Math.round(46 * s), tw = Math.round(8 * s);
    const bk = ['#1a1008', '#3a2a1e', '#5a4030', '#7a5a3e'];
    fr(c, bk[0], x - tw / 2 - 1, base - th, tw + 2, th); fr(c, bk[1], x - tw / 2, base - th, tw, th); fr(c, bk[2], x - tw / 2, base - th, 2, th); fr(c, bk[3], x - tw / 2, base - th, 1, th);
    fr(c, '#2a1c12', x + tw / 2 - 2, base - th, 2, th);
    for (let i = 0; i < 8; i++) fr(c, bk[0], x - tw / 2 + 1 + Math.floor(rnd() * (tw - 2)), base - th + 3 + Math.floor(rnd() * (th - 6)), 1, 2 + Math.floor(rnd() * 2));   // 껍질 틈
    for (let i = 0; i < 3; i++) { fr(c, bk[1], x - tw / 2 - 3 + i, base - 3 + i, 3, 1); fr(c, bk[1], x + tw / 2 + 1 - i + 2, base - 3 + i, 3, 1); }                          // 뿌리
    for (const d of [-1, 1]) for (let i = 0; i < 10 * s; i++) fr(c, bk[1], x + d * (tw / 2 + i), base - th + 4 - i, 2, 2);                                                  // 가지
    const G = front ? ['#16401f', '#2a6a36', '#48a050', '#86d27a'] : ['#143a28', '#256a40', '#3f9a58', '#78cc88'];
    const blobs = [];
    for (let i = 0; i < 11; i++) blobs.push({ x: x + (rnd() - 0.5) * 50 * s, y: base - th - 8 * s + (rnd() - 0.5) * 38 * s, r: Math.round((11 + rnd() * 10) * s) });
    const outl = front ? '#0a2410' : '#0a2218';
    for (const b of blobs) Pix.disc(c, outl, b.x, b.y, b.r + 1);
    for (const b of blobs) Pix.disc(c, G[0], b.x, b.y, b.r);
    for (const b of blobs) Pix.disc(c, G[1], b.x - Math.max(1, b.r * 0.15), b.y - Math.max(2, b.r * 0.22), Math.round(b.r * 0.82));
    for (const b of blobs) if (b.r > 6) Pix.disc(c, G[2], b.x - b.r * 0.28, b.y - b.r * 0.4, Math.round(b.r * 0.5));
    for (const b of blobs) {
      for (let i = 0; i < 5; i++) { const a = rnd() * Math.PI * 1.2 + Math.PI * 0.9, rr = b.r * (0.3 + rnd() * 0.5); fr(c, G[3], b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr * 0.8 - 1, 2, 1); }           // 잎사귀 반짝임
      for (let i = 0; i < 3; i++) { const a = rnd() * Math.PI * 0.9 + 0.1; fr(c, G[0], b.x + Math.cos(a) * b.r * 0.6, b.y + Math.sin(a) * b.r * 0.6 + 1, 3, 1); }                                      // 아래쪽 짙은 틈
    }
  }
  lamp(c, x) {                                  // 가로등: 홈 파인 기둥, 쇠 장식, 유리 등
    const F = FLOOR, d = '#0a0810', m = '#2a2838', h = '#5a5878';
    fr(c, d, x - 3, F - 66, 6, 66); fr(c, m, x - 2, F - 66, 4, 66); fr(c, h, x - 2, F - 66, 1, 66); fr(c, '#14121e', x + 1, F - 66, 1, 66);
    for (const y of [20, 40, 58]) { fr(c, d, x - 4, F - y, 8, 4); fr(c, '#3a3850', x - 3, F - y + 1, 6, 2); fr(c, h, x - 3, F - y + 1, 2, 1); }
    fr(c, d, x - 8, F - 6, 17, 6); fr(c, m, x - 7, F - 5, 15, 4); fr(c, h, x - 7, F - 5, 15, 1); fr(c, '#14121e', x - 7, F - 2, 15, 1);
    fr(c, d, x - 9, F - 76, 19, 5); fr(c, '#3a3850', x - 8, F - 75, 17, 3); fr(c, h, x - 8, F - 75, 17, 1);
    fr(c, d, x - 7, F - 92, 15, 17); fr(c, '#ffd890', x - 5, F - 90, 11, 13); fr(c, '#fff4c8', x - 3, F - 88, 7, 9); fr(c, '#ffffff', x - 1, F - 86, 3, 4);
    fr(c, d, x - 1, F - 92, 1, 17); fr(c, d, x - 5, F - 84, 11, 1);                                                                                  // 유리 틀
    fr(c, d, x - 8, F - 96, 17, 5); fr(c, '#3a3850', x - 7, F - 95, 15, 3); fr(c, h, x - 7, F - 95, 15, 1); fr(c, d, x - 4, F - 100, 9, 5); fr(c, '#2a2838', x - 3, F - 99, 7, 3); fr(c, d, x - 1, F - 104, 3, 5);
    this.windows.push({ layer: 'c', x, y: F - 83, lamp: true });
  }
  crate(c, x, rnd) {
    const F = FLOOR, k = Math.floor(rnd() * 4), pr = Pix.props, dummyP = { pilHi: 'town', pil: '#5a5568', pilSh: '#3a3548' };
    const sp = k === 0 ? pr.barrel(dummyP) : k === 1 ? pr.crate(dummyP) : k === 2 ? pr.urn(dummyP) : pr.sack();
    c.drawImage(sp, x, F - sp.height + 2);
    Pix.dither(c, '#000', x - 1, F - 1, sp.width + 2, 3, 0.4);
  }
  bakeClouds(col, sh, seedv) {                   // 구름: 딱딱한 가장자리, 아래는 평평하고 그늘 진 도트 구름
    const cv = mk(720, 120), g = cv.getContext('2d'), r = seeded(seedv), dk = shade(sh, 0.9);
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 115 + r() * 30, base = 62 + r() * 40, w = 70 + r() * 60, parts = [];
      for (let k = 0; k < 5; k++) parts.push({ x: x + (k / 4) * w + (r() - 0.5) * 8, r: Math.round((8 + r() * 12) * (k === 0 || k === 4 ? 0.7 : 1)) });
      for (const p of parts) Pix.disc(g, dk, p.x, base - p.r * 0.7, p.r + 1);
      for (const p of parts) Pix.disc(g, sh, p.x, base - p.r * 0.7, p.r);
      for (const p of parts) Pix.disc(g, col, p.x - 1, base - p.r * 0.7 - Math.max(1, p.r * 0.22), Math.round(p.r * 0.84));
      g.clearRect(x - 30, base + 1, w + 60, 40);
      fr(g, dk, x - 8, base, w + 16, 1); fr(g, sh, x - 6, base - 1, w + 12, 1);
      for (const p of parts) fr(g, '#ffffff', p.x - p.r * 0.5, base - p.r * 1.35, Math.max(2, p.r * 0.4), 1);
    }
    return cv;
  }

  // ── 건물 ──
  roof(c, x, y, w, h, col, apex) {
    for (let r = 0; r < h; r++) {
      const wd = apex + (w - apex) * r / (h - 1);
      fr(c, r % 6 === 5 ? shade(col, 0.72) : (r < 2 ? shade(col, 1.3) : col), x + (w - wd) / 2, y + r, wd, 1);
      if (r % 6 !== 5) for (let k = (r % 12 < 6 ? 0 : 5); k < wd; k += 10) fr(c, shade(col, 0.82), x + (w - wd) / 2 + k, y + r, 1, 1);
    }
    fr(c, shade(col, 0.6), x - 2, y + h - 2, w + 4, 3);
  }
  win(c, x, y, w, h, glass, frame, sill) {
    fr(c, frame, x - 2, y - 2, w + 4, h + 4); fr(c, glass, x, y, w, h); fr(c, shade(glass, 1.25), x, y, w, 3); fr(c, shade(glass, 0.8), x, y + h - 3, w, 3);
    fr(c, frame, x + Math.floor(w / 2), y, 1, h); fr(c, frame, x, y + Math.floor(h / 2), w, 1);
    fr(c, sill || shade(frame, 1.4), x - 3, y + h + 2, w + 6, 3);
    this.windows.push({ layer: 'c', x: x + w / 2, y: y + h / 2, w, big: true });
  }
  door(c, x, y, w, h, col) {
    archShape(c, '#1a1210', x + w / 2, y + 10, w / 2 + 2); fr(c, '#1a1210', x - 2, y + 10, w + 4, h - 10);
    archShape(c, col, x + w / 2, y + 10, w / 2); fr(c, col, x, y + 10, w, h - 10);
    for (let i = 4; i < w - 2; i += 6) fr(c, shade(col, 0.75), x + i, y + 4, 1, h - 4);
    fr(c, shade(col, 1.3), x + 1, y + 6, 1, h - 6);
    for (let k = 0; k < 3; k++) { fr(c, '#2a2a38', x, y + 14 + k * 12, w, 2); fr(c, '#8a8a99', x + 2, y + 14 + k * 12, 1, 1); fr(c, '#8a8a99', x + w - 3, y + 14 + k * 12, 1, 1); }
    fr(c, '#f2c869', x + w - 7, y + h / 2 + 4, 3, 3);
  }
  bakeInn(c, cx) {            // 달빛 여관: 하얀 벽, 검은 들보, 푸른 지붕
    const F = FLOOR, w = 240, x = cx - w / 2;
    fr(c, '#5a5568', x - 4, F - 14, w + 8, 14); fr(c, '#7a7488', x - 4, F - 14, w + 8, 2);
    fr(c, '#e0d6bd', x, F - 78, w, 64); fr(c, '#cfc4a8', x + w - 10, F - 78, 10, 64);
    fr(c, '#e0d6bd', x - 8, F - 140, w + 16, 62); fr(c, '#cfc4a8', x + w, F - 140, 8, 62);
    fr(c, '#4a3426', x - 8, F - 82, w + 16, 6); fr(c, '#6a4a34', x - 8, F - 82, w + 16, 2);
    for (const bx of [0, 80, 160, 236]) { fr(c, '#4a3426', x + bx, F - 78, 5, 64); fr(c, '#4a3426', x + bx - 8 * (bx > 0 ? 1 : 0) + 4, F - 140, 5, 58); }
    for (let k = 0; k < 4; k++) { fr(c, '#4a3426', x + 6 + k * 80 + 6, F - 138 + k % 2 * 0, 22, 3); }
    // 지붕과 굴뚝
    fr(c, '#7a5a4a', x + 168, F - 218, 20, 44); fr(c, '#5a3a2a', x + 182, F - 218, 6, 44); fr(c, '#3a2a22', x + 166, F - 222, 24, 5);
    this.roof(c, x - 20, F - 196, w + 40, 58, '#3b5a9a', 10);
    fr(c, '#2a3f78', x - 22, F - 140, w + 44, 3);
    // 창문 (아래층 둘, 위층 셋)
    this.win(c, x + 22, F - 62, 30, 24, '#ffcf70', '#4a3426');
    this.win(c, x + w - 52, F - 62, 30, 24, '#ffcf70', '#4a3426');
    for (let k = 0; k < 3; k++) this.win(c, x + 24 + k * 78, F - 122, 26, 26, '#ffcf70', '#4a3426');
    for (const sx of [x + 14, x + w - 54]) { fr(c, '#3a5a8a', sx, F - 64, 6, 28); fr(c, '#3a5a8a', sx + 34, F - 64, 6, 28); }
    // 문과 계단
    this.door(c, cx - 15, F - 56, 30, 56, '#6a4630');
    fr(c, '#7a7488', cx - 22, F - 4, 44, 4); fr(c, '#8a8498', cx - 19, F - 8, 38, 4);
    // 꽃 상자
    for (const fx of [x + 20, x + w - 54]) { fr(c, '#6a4630', fx, F - 38, 36, 7); for (let i = 0; i < 8; i++) { fr(c, ['#e0506a', '#f0c850', '#e8e8ff', '#c060e0'][i % 4], fx + 2 + i * 4, F - 43 - (i % 2) * 2, 3, 3); fr(c, '#3a7a40', fx + 3 + i * 4, F - 40, 1, 3); } }
    // 걸린 간판: 달과 침대
    fr(c, '#2a1c12', x - 28, F - 78, 4, 4); fr(c, '#2a1c12', x - 28, F - 78, 22, 2);
    fr(c, '#2a1c12', x - 26, F - 76, 1, 5); fr(c, '#2a1c12', x - 8, F - 76, 1, 5);
    fr(c, '#3b5a9a', x - 29, F - 71, 24, 22); fr(c, '#f2c869', x - 29, F - 71, 24, 2); fr(c, '#f2c869', x - 29, F - 51, 24, 2);
    archShape(c, '#fff2cf', x - 20, F - 58, 6); archShape(c, '#3b5a9a', x - 17, F - 58, 6);                  // 초승달
    fr(c, '#f2c869', x - 25, F - 56, 14, 2); fr(c, '#e0e0f0', x - 25, F - 59, 7, 3);                          // 침대
    // 문 위 등
    this.lampHang(c, cx + 36, F - 64);
  }
  lampHang(c, x, y) { fr(c, '#14121e', x, y - 6, 1, 6); fr(c, '#14121e', x - 3, y, 7, 2); fr(c, '#ffd890', x - 2, y + 2, 5, 6); fr(c, '#14121e', x - 3, y + 8, 7, 2); this.windows.push({ layer: 'c', x, y: y + 5, lamp: true, small: true }); }
  bakeShop(c, cx) {           // 잡화점: 줄무늬 차양, 선반, 계산대
    const F = FLOOR, w = 230, x = cx - w / 2;
    fr(c, '#5a4030', x, F - 100, w, 100); for (let i = 0; i < w; i += 14) { fr(c, '#6a4a34', x + i, F - 100, 12, 100); fr(c, '#3a2a1e', x + i + 12, F - 100, 2, 100); fr(c, '#7a5a40', x + i, F - 100, 1, 100); }
    fr(c, '#2a1c12', x - 6, F - 110, 8, 110); fr(c, '#2a1c12', x + w - 2, F - 110, 8, 110); fr(c, '#4a3322', x - 6, F - 110, 2, 110);
    for (let k = 0; k < 2; k++) {                                     // 선반
      const sy = F - 80 + k * 26;
      fr(c, '#2a1c12', x + 8, sy, w - 16, 4); fr(c, '#7a5a40', x + 8, sy, w - 16, 1);
      for (let i = 0; i < 9; i++) {
        const bx = x + 16 + i * 23, t = (i + k) % 4;
        if (t === 0) { fr(c, '#c04a5a', bx, sy - 12, 7, 12); fr(c, '#e0707a', bx + 1, sy - 11, 2, 9); fr(c, '#2a1c12', bx + 2, sy - 15, 3, 3); }
        else if (t === 1) { fr(c, '#4a7ac0', bx, sy - 12, 7, 12); fr(c, '#7aa8e0', bx + 1, sy - 11, 2, 9); fr(c, '#2a1c12', bx + 2, sy - 15, 3, 3); }
        else if (t === 2) { fr(c, '#8a6a3a', bx - 2, sy - 11, 12, 11); fr(c, '#a8884a', bx - 2, sy - 11, 12, 3); fr(c, '#5a4020', bx + 4, sy - 11, 1, 11); }
        else { fr(c, '#5aa860', bx, sy - 10, 8, 10); fr(c, '#8ad890', bx + 1, sy - 9, 2, 7); fr(c, '#2a1c12', bx + 2, sy - 13, 4, 3); }
      }
    }
    // 걸린 무기와 방패
    fr(c, '#9a9aa8', x + 108, F - 100, 3, 18); fr(c, '#d8d8e8', x + 108, F - 100, 1, 18); fr(c, '#6a4a30', x + 105, F - 82, 9, 2);
    fr(c, '#9a9aa8', x + 120, F - 100, 3, 18); fr(c, '#d8d8e8', x + 120, F - 100, 1, 18); fr(c, '#6a4a30', x + 117, F - 82, 9, 2);
    // 차양
    for (let i = 0; i < w + 20; i += 14) {
      const col = (i / 14) % 2 ? '#e8dcc0' : '#c0392b';
      fr(c, col, x - 10 + i, F - 124, 14, 22); fr(c, shade(col, 0.82), x - 10 + i, F - 104, 14, 3);
      fr(c, col, x - 10 + i + 2, F - 102, 10, 4); fr(c, shade(col, 0.7), x - 10 + i + 4, F - 98, 6, 2);
    }
    fr(c, '#7a2a20', x - 10, F - 126, w + 20, 3); fr(c, '#e0584a', x - 10, F - 124, w + 20, 1);
    // 간판: 약병
    fr(c, '#2a1c12', cx - 22, F - 158, 44, 30); fr(c, '#7a5a40', cx - 20, F - 156, 40, 26); fr(c, '#5a4030', cx - 20, F - 156, 40, 2);
    fr(c, '#e0507a', cx - 6, F - 150, 12, 14); fr(c, '#ff8aa8', cx - 4, F - 148, 3, 10); fr(c, '#d8d8e8', cx - 3, F - 156, 6, 7); fr(c, '#a07a44', cx - 3, F - 158, 6, 3);
    fr(c, '#f2c869', cx + 10, F - 142, 8, 8); fr(c, '#fff2cf', cx + 11, F - 141, 2, 6);                               // 동전
    fr(c, '#2a1c12', cx - 22, F - 128, 3, 4); fr(c, '#2a1c12', cx + 19, F - 128, 3, 4);
    // 위쪽 작은 지붕
    this.roof(c, x - 16, F - 150, w + 32, 22, '#7a2a20', 40);
    // 상자와 자루
    fr(c, '#7a5a30', x - 36, F - 20, 26, 20); fr(c, '#a07a44', x - 36, F - 20, 26, 3); fr(c, '#3a2a14', x - 24, F - 20, 2, 20);
    fr(c, '#c9a96a', x + w + 12, F - 24, 18, 24); fr(c, '#d8bb7a', x + w + 12, F - 24, 5, 24); fr(c, '#8a6a3a', x + w + 12, F - 20, 18, 2);
    this.lampHang(c, x + 14, F - 92); this.lampHang(c, x + w - 14, F - 92);
    // 계산대 앞면은 NPC 뒤가 아니라 앞에 그려서 따로 만들어 둬요
    const cf = (this.counterCv = mk(w + 20, 40)), g = cf.getContext('2d');
    fr(g, '#4a3322', 10, 8, w, 30); for (let i = 0; i < w; i += 22) { fr(g, '#6a4a34', 10 + i, 8, 20, 30); fr(g, '#2a1c12', 10 + i + 20, 8, 2, 30); fr(g, '#7a5a40', 10 + i, 8, 1, 30); }
    fr(g, '#8a6a44', 6, 4, w + 8, 6); fr(g, '#b08a5a', 6, 4, w + 8, 2); fr(g, '#4a3020', 6, 10, w + 8, 2);
    for (let i = 0; i < 5; i++) { fr(g, ['#c04a5a', '#4a7ac0', '#5aa860'][i % 3], 30 + i * 36, -4, 6, 8); fr(g, '#d8d8e8', 31 + i * 36, -6, 4, 3); }
    fr(g, '#f2c869', w - 40, 0, 12, 4); fr(g, '#fff2cf', w - 40, 0, 12, 1); fr(g, '#f2c869', w - 38, -3, 8, 3);
    this.counterX = x - 10;
  }
  bakeGuild(c, cx) {          // 모험가 길드 겸 훈련장
    const F = FLOOR, w = 320, x = cx - w / 2;
    fr(c, '#6e6a7a', x, F - 150, w, 150);
    bricks(c, x, F - 150, w, 150, 26, 13, ['#7a7688', '#827e92', '#726e82'], '#4a4658', seeded(55));
    fr(c, '#56526a', x + w - 12, F - 150, 12, 150); fr(c, '#5a5668', x, F - 18, w, 18); fr(c, '#8a8698', x, F - 18, w, 2);
    // 성벽 위 톱니
    for (let i = 0; i < w; i += 28) { fr(c, '#7a7688', x + i, F - 172, 18, 22); fr(c, '#9a96aa', x + i, F - 172, 18, 3); fr(c, '#4a4658', x + i + 14, F - 172, 4, 22); }
    fr(c, '#56526a', x - 8, F - 152, w + 16, 6); fr(c, '#8a8698', x - 8, F - 152, w + 16, 2);
    // 큰 문
    const dx = cx - 28;
    archShape(c, '#2a2634', cx, F - 74, 34); fr(c, '#2a2634', dx - 6, F - 74, 68, 74);
    archShape(c, '#5a3a24', cx, F - 72, 28); fr(c, '#5a3a24', dx, F - 72, 56, 72);
    for (let i = 6; i < 56; i += 8) fr(c, '#3a2414', dx + i, F - 90, 1, 90);
    for (const yy of [-62, -40, -18]) { fr(c, '#2a2a38', dx, F + yy, 56, 3); for (let i = 4; i < 56; i += 12) fr(c, '#8a8a99', dx + i, F + yy, 2, 2); }
    fr(c, '#f2c869', dx + 40, F - 34, 4, 4); fr(c, '#f2c869', dx + 10, F - 34, 4, 4);
    for (let k = 0; k < 3; k++) fr(c, '#8a8698', cx - 30 - k * 3, F - 6 + k * 2 - 6, 60 + k * 6, 2);
    // 깃발 두 장 (칼 교차 무늬)
    for (const bx of [cx - 98, cx + 82]) {
      fr(c, '#2a1c12', bx - 2, F - 140, 28, 3);
      fr(c, '#a02a30', bx, F - 138, 24, 56); fr(c, '#c04a50', bx, F - 138, 3, 56); fr(c, '#7a1a20', bx + 21, F - 138, 3, 56);
      for (let k = 0; k < 6; k++) fr(c, '#a02a30', bx + k * 4, F - 82, 4, 6 + (k % 2) * 4);
      for (let k = 0; k < 18; k++) { fr(c, '#e8e8f0', bx + 3 + k, F - 124 + k, 3, 2); fr(c, '#e8e8f0', bx + 20 - k, F - 124 + k, 3, 2); }
      fr(c, '#f2c869', bx + 9, F - 130, 6, 6);
    }
    // 좁은 창
    for (const wx of [x + 26, x + 62, x + w - 70, x + w - 34]) { fr(c, '#2a2634', wx - 2, F - 120, 10, 30); archShape(c, '#2a2634', wx + 3, F - 118, 5); fr(c, '#ffd890', wx, F - 118, 6, 26); this.windows.push({ layer: 'c', x: wx + 3, y: F - 105, w: 6, big: true }); }
    // 무기 걸이 (왼쪽)과 과녁 (오른쪽)
    const rx = x - 74;
    fr(c, '#4a3322', rx, F - 54, 4, 54); fr(c, '#4a3322', rx + 52, F - 54, 4, 54); fr(c, '#6a4a30', rx - 2, F - 54, 60, 4); fr(c, '#6a4a30', rx - 2, F - 30, 60, 3);
    for (let i = 0; i < 5; i++) { const sx = rx + 6 + i * 10; fr(c, '#9a9aa8', sx, F - 80 + (i % 2) * 6, 3, 40); fr(c, '#d8d8e8', sx, F - 80 + (i % 2) * 6, 1, 40); fr(c, '#6a4a30', sx - 2, F - 42, 7, 2); fr(c, '#8a6a3a', sx, F - 40, 3, 6); }
    const tx = x + w + 74;
    fr(c, '#4a3322', tx - 2, F - 54, 4, 54); fr(c, '#4a3322', tx - 22, F - 4, 44, 4); fr(c, '#4a3322', tx - 18, F - 20, 36, 4);
    for (let r = 20; r > 0; r -= 5) { fr(c, r % 10 === 0 ? '#e8e8f0' : '#c04a50', tx - r, F - 62 - r + 14, r * 2, r * 2); }
    fr(c, '#f2c869', tx - 2, F - 50, 4, 4);
    fr(c, '#9a7a4a', tx - 9, F - 52, 3, 14); fr(c, '#d8d8e8', tx - 9, F - 58, 1, 8);
    this.lampHang(c, cx - 38, F - 100); this.lampHang(c, cx + 38, F - 100);
  }
  bakeGate(c, cx) {           // 던전 입구
    const F = FLOOR, w = 190, x = cx - w / 2, top = F - 200;
    for (let i = 0; i < 2; i++) { fr(c, '#3a3548', x - 70 + i * (w + 70), F - 60, 70, 60); for (let k = 0; k < 70; k += 8) { fr(c, '#2a2634', x - 70 + i * (w + 70) + k, F - 76, 3, 18); fr(c, '#5a5568', x - 70 + i * (w + 70) + k + 1, F - 76, 1, 18); } }
    bricks(c, x, top + 40, w, 160, 24, 12, ['#4a4658', '#524e64', '#423e52'], '#2a2634', seeded(88));
    archShape(c, '#4a4658', cx, top + 80, w / 2); fr(c, '#2a2634', x, top + 80, w, 4);
    // 입구 안쪽: 어둠과 계단
    archShape(c, '#06040c', cx, top + 100, 62); fr(c, '#06040c', cx - 62, top + 100, 124, 100);
    for (let i = 0; i < 9; i++) { const sy = F - 6 - i * 9, sw = 120 - i * 10; fr(c, i % 2 ? '#14101e' : '#1c1828', cx - sw / 2, sy, sw, 9); fr(c, '#3a3548', cx - sw / 2, sy, sw, 1); }
    // 아치 장식: 해골
    fr(c, '#d8d2bd', cx - 12, top + 30, 24, 20); fr(c, '#f0ead8', cx - 12, top + 30, 24, 3); fr(c, '#8b8573', cx - 12, top + 48, 24, 2);
    fr(c, '#14101e', cx - 8, top + 36, 6, 7); fr(c, '#14101e', cx + 2, top + 36, 6, 7); fr(c, '#14101e', cx - 2, top + 44, 3, 4);
    fr(c, '#d8d2bd', cx - 8, top + 50, 16, 6); for (let k = 0; k < 4; k++) fr(c, '#14101e', cx - 6 + k * 4, top + 50, 1, 6);
    // 기둥과 덩굴
    for (const px of [x - 4, x + w - 18]) { fr(c, '#524e64', px, top + 70, 22, 130); fr(c, '#6a6680', px, top + 70, 3, 130); fr(c, '#2a2634', px + 18, top + 70, 4, 130); fr(c, '#6a6680', px - 4, top + 66, 30, 8); }
    for (let i = 0; i < 26; i++) { const vx = x + Math.floor(Math.random() * w), vl = 8 + Math.floor(Math.random() * 40); fr(c, '#2f6a3a', vx, top + 40 + Math.floor(Math.random() * 20), 2, vl); fr(c, '#4a9a58', vx, top + 40, 1, vl / 2); }
    // 붉은 깃발
    for (const bx of [x - 30, x + w + 18]) { fr(c, '#2a1c12', bx, F - 130, 3, 90); fr(c, '#7a1a2a', bx + 3, F - 126, 14, 44); for (let k = 0; k < 3; k++) fr(c, '#7a1a2a', bx + 3 + k * 5, F - 82, 5, 5 + (k % 2) * 4); fr(c, '#d8d2bd', bx + 7, F - 116, 6, 6); }
    // 화로 (보랏빛 불)
    this.braziers.push({ x: x - 34, ph: 0, col: 'p' }, { x: x + w + 28, ph: 2, col: 'p' });
  }
  bakeBoard(c, cx) {
    const F = FLOOR;
    fr(c, '#4a3322', cx - 30, F - 74, 5, 74); fr(c, '#4a3322', cx + 25, F - 74, 5, 74);
    fr(c, '#7a5a30', cx - 34, F - 66, 68, 44); fr(c, '#a07a44', cx - 32, F - 64, 64, 40); fr(c, '#5a4020', cx - 34, F - 66, 68, 3);
    for (const [px, py, col] of [[-26, -58, '#f0ead8'], [-10, -60, '#e8d89a'], [6, -57, '#f0ead8'], [-22, -42, '#e8d89a'], [-4, -44, '#d8a0a0'], [12, -40, '#f0ead8']]) { fr(c, col, cx + px, F + py, 12, 14); fr(c, '#8a8a99', cx + px + 5, F + py, 2, 2); fr(c, '#8a7a5a', cx + px + 2, F + py + 4, 8, 1); fr(c, '#8a7a5a', cx + px + 2, F + py + 7, 6, 1); fr(c, '#8a7a5a', cx + px + 2, F + py + 10, 8, 1); }
    this.roof(c, cx - 42, F - 92, 84, 22, '#6a4630', 12);
  }
  bakeFountainBase(c, cx) {
    const F = FLOOR;
    fr(c, '#6e6a7a', cx - 54, F - 16, 108, 16); fr(c, '#9a96aa', cx - 54, F - 16, 108, 3); fr(c, '#4a4658', cx - 54, F - 4, 108, 4);
    fr(c, '#3a6ab0', cx - 48, F - 13, 96, 6);
    fr(c, '#8a869a', cx - 6, F - 52, 12, 38); fr(c, '#a8a4ba', cx - 6, F - 52, 3, 38);
    fr(c, '#8a869a', cx - 22, F - 56, 44, 6); fr(c, '#a8a4ba', cx - 22, F - 56, 44, 2); fr(c, '#3a6ab0', cx - 18, F - 54, 36, 2);
    fr(c, '#8a869a', cx - 4, F - 70, 8, 16); fr(c, '#a8a4ba', cx - 4, F - 70, 2, 16);
    for (const bx of [cx - 88, cx + 70]) { fr(c, '#7a5a30', bx, F - 18, 36, 4); fr(c, '#4a3322', bx + 3, F - 14, 3, 14); fr(c, '#4a3322', bx + 30, F - 14, 3, 14); fr(c, '#a07a44', bx, F - 18, 36, 1); }
  }

  // ── 시간 ──
  update(dt) {
    this.t += dt;
    let d = ((this.tod - this.todF + 4.5) % 3) - 1.5;                  // 가장 짧은 방향으로 (밤 → 낮도 앞으로 흘러가요)
    if (Math.abs(d) < 0.01) this.todF = this.tod;
    else this.todF = (this.todF + Math.sign(d) * Math.min(Math.abs(d), dt * 0.8) + 3) % 3;
    this.trainer.dir = Game.player && Game.player.x < this.trainer.x ? -1 : 1;
    this.trainer.anim.update(dt);
    for (const n of this.npcs) if (Game.player) n.dir = Game.player.x < n.x ? -1 : 1;
    // 굴뚝 연기
    if (Math.random() < dt * 3) Fx.burst(TOWN.inn - 30 - 120 + 168 + 16, FLOOR - 224, 1, { angle: -Math.PI / 2 + 0.3, spread: 0.2, min: 6, max: 16, grav: -6, life: 3, size: 2, color: ['#c8c8d8', '#a8a8c0'], drag: true });
    // 분수 물방울
    if (Math.random() < dt * 40) Fx.burst(TOWN.fountain, FLOOR - 72, 1, { angle: -Math.PI / 2, spread: 0.6, min: 40, max: 80, grav: 220, life: 0.9, color: ['#9ad0ff', '#d0eaff'], size: 1, add: false });
    // 가을 낙엽 (낮에)
    if (this.todF < 1.2 && Math.random() < dt * 1.2 && this.leaves.length < 12) this.leaves.push({ x: Math.random() * this.w, y: FLOOR - 200 - Math.random() * 60, vx: 14 + Math.random() * 14, ph: Math.random() * 6, c: pick(['#c8803a', '#d8a040', '#a85a30']) });
    for (const l of this.leaves) { l.y += 18 * dt; l.x += (l.vx + Math.sin(this.t * 2 + l.ph) * 14) * dt; }
    this.leaves = this.leaves.filter((l) => l.y < FLOOR + 6);
    for (const b of this.birds) b.x += b.sp * dt;
  }

  // 시간대에 따른 값
  night() { const f = this.todF; return f < 1 ? 0 : (f < 2 ? f - 1 : 3 - f); }       // 0 낮 ~ 1 밤
  dusk() { const f = this.todF; return f < 1 ? f : (f < 2 ? 2 - f : 0); }            // 저녁 때 1
  lampK() { return clamp(Math.max(this.night(), this.dusk() - 0.2) * 1.5, 0, 1); }
  ambient() {
    const f = this.todF, A = [[255, 232, 180, 0.05], [78, 38, 100, 0.36], [8, 12, 44, 0.52]];
    const i = Math.floor(f) % 3, k = f - Math.floor(f), a = A[i], b = A[(i + 1) % 3];
    const m = (u, v) => Math.round(u + (v - u) * k);
    return 'rgba(' + m(a[0], b[0]) + ',' + m(a[1], b[1]) + ',' + m(a[2], b[2]) + ',' + (a[3] + (b[3] - a[3]) * k).toFixed(3) + ')';
  }

  // ── 그리기 ──
  skyColors() {
    const T = [['#4c9cf0', '#9cd0ff', '#ffe8c4'], ['#2c2058', '#b84a78', '#ffb070'], ['#080c28', '#141c4a', '#26306a']];
    const f = this.todF, i = Math.floor(f) % 3, k = f - Math.floor(f), a = T[i], b = T[(i + 1) % 3];
    const mix = (x, y) => { const p = parseInt(x.slice(1), 16), q = parseInt(y.slice(1), 16); const r = (v, s) => (v >> s) & 255; const m = (s) => Math.round(r(p, s) + (r(q, s) - r(p, s)) * k); return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')'; };
    return [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
  }
  drawSky(ctx, camX) {
    const key = W + 'x' + H + ':' + Math.round(this.todF * 40);
    if (this._skyK !== key) {                                          // 하늘: 띠 + 체크무늬 (부드러운 그라데이션 아님)
      const [c0, c1, c2] = this.skyColors();
      this._sky = Pix.bandGrad(W, H, [[0, Pix.rgb(c0)], [0.55, Pix.rgb(c1)], [1, Pix.rgb(c2)]], 34); this._skyK = key;
    }
    ctx.drawImage(this._sky, 0, 0);
    const n = this.night();
    if (n > 0.05) {                                                    // 별 (큰 별은 십자로 반짝)
      ctx.fillStyle = '#fff';
      for (const s of this.stars) {
        ctx.globalAlpha = n * (0.4 + 0.6 * Math.abs(Math.sin(this.t * 1.4 + s.ph)));
        const sx = Math.round(s.x * W - camX * 0.02), sy = Math.round(s.y * H * 0.7);
        ctx.fillRect(sx, sy, s.s, s.s);
        if (s.s === 2 && Math.sin(this.t * 1.4 + s.ph) > 0.6) { ctx.fillRect(sx - 1, sy, 1, 2); ctx.fillRect(sx + 2, sy, 1, 2); ctx.fillRect(sx, sy - 1, 2, 1); ctx.fillRect(sx, sy + 2, 2, 1); }
      }
      ctx.globalAlpha = 1;
    }
    // 해와 달
    const sunA = 1 - clamp(n * 1.5, 0, 1);
    if (sunA > 0.02) {
      const sy = 70 + this.dusk() * 150, sx = Math.round(W * 0.72 - camX * 0.03);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; Pix.drawGlow(ctx, sx, sy, 90, 'rgb(255,226,150)', 0.7 * sunA, 0.85); ctx.restore();
      ctx.globalAlpha = sunA;
      Pix.disc(ctx, '#ffc84a', sx, sy, 15); Pix.disc(ctx, '#ffe68a', sx - 1, sy - 1, 13); Pix.disc(ctx, '#fff6d0', sx - 2, sy - 2, 10); Pix.disc(ctx, '#ffffff', sx - 4, sy - 4, 4);
      ctx.fillStyle = '#ffe68a'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + this.t * 0.15, r1 = 19 + (i % 2) * 4; ctx.fillRect(Math.round(sx + Math.cos(a) * r1), Math.round(sy + Math.sin(a) * r1), 2, 2); }   // 햇살
      ctx.globalAlpha = 1;
    }
    if (n > 0.05) {
      const mx = Math.round(W * 0.28 - camX * 0.03), my = 62;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; Pix.drawGlow(ctx, mx, my, 80, 'rgb(190,210,255)', 0.45 * n, 0.8); ctx.restore();
      ctx.globalAlpha = n;
      Pix.disc(ctx, '#9aa8d8', mx, my, 13); Pix.disc(ctx, '#d4dcf8', mx - 1, my - 1, 12); Pix.disc(ctx, '#f2f5ff', mx - 2, my - 2, 9);
      ctx.fillStyle = '#b4c0e8'; ctx.fillRect(mx - 5, my - 3, 4, 3); ctx.fillRect(mx + 2, my + 3, 3, 3); ctx.fillRect(mx - 1, my + 6, 3, 2); ctx.fillRect(mx + 4, my - 5, 2, 2);        // 분화구
      ctx.fillStyle = '#e8ecff'; ctx.fillRect(mx - 6, my - 4, 2, 1); ctx.fillRect(mx + 2, my + 3, 1, 1);
      ctx.globalAlpha = 1;
    }
    // 구름 (낮은 흰색 ↔ 밤은 푸른빛으로 겹쳐 바뀌어요)
    const off = -((camX * 0.05 + this.t * 5) % 720);
    for (const [cv, al] of [[this.cloudCv[0], 1 - n], [this.cloudCv[1], n]]) {
      if (al < 0.02) continue;
      ctx.globalAlpha = al * 0.9;
      for (let x = off - 720; x < W + 720; x += 720) ctx.drawImage(cv, Math.round(x), 8);
    }
    ctx.globalAlpha = 1;
    // 새 (낮에만)
    if (this.night() < 0.2 && this.dusk() < 0.6) {
      ctx.fillStyle = '#2a2a3a';
      for (const b of this.birds) {
        const bx = ((b.x - camX * 0.04) % (W + 200) + W + 200) % (W + 200) - 100, by = b.y + Math.sin(this.t * 1.2 + b.ph) * 4, fl = Math.floor(this.t * 6 + b.ph) % 2;
        ctx.fillRect(Math.round(bx), Math.round(by) + fl, 3, 1); ctx.fillRect(Math.round(bx) + 3, Math.round(by) - fl, 3, 1); ctx.fillRect(Math.round(bx) + 6, Math.round(by) + fl, 3, 1); ctx.fillRect(Math.round(bx) + 3, Math.round(by) + 1, 2, 2);
      }
    }
  }
  drawBack(ctx, camX) {
    this.drawSky(ctx, camX);
    ctx.drawImage(this.A, -Math.round(camX * this.fa), VOFF);
    ctx.drawImage(this.B, -Math.round(camX * this.fb), VOFF);
    this.glowWindows(ctx, camX, 'b', this.fb);
    ctx.drawImage(this.N, -Math.round(camX * this.fc), VOFF);
    ctx.save(); ctx.translate(-Math.round(camX), VOFF);
    ctx.drawImage(this.C, 0, 0);
    this.drawGateGlow(ctx); this.drawBraziers(ctx); this.drawFountain(ctx); this.drawFlags(ctx);
    this.glowWindows(ctx, 0, 'c', 1, true);
    ctx.restore();
  }
  // 저녁·밤에는 창문과 가로등이 더 환하게 보이게 덧칠해요
  glowWindows(ctx, camX, layer, f, inWorld) {
    const k = this.lampK();
    if (k < 0.02) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const w of this.windows) {
      if (w.layer !== layer) continue;
      const x = inWorld ? w.x : w.x - camX * f, y = (inWorld ? w.y : w.y + VOFF);
      const r = w.lamp ? (w.small ? 16 : 26) : (w.big ? 30 : 14);
      Pix.drawGlow(ctx, x, y, r, 'rgb(255,200,110)', 0.5 * k, 0.9);
    }
    ctx.restore();
  }
  drawGateGlow(ctx) {
    const x = TOWN.gate, F = FLOOR, t = this.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    Pix.drawGlow(ctx, x, F - 40, 90 + Math.round(Math.sin(t * 2) * 6 / 3) * 3, 'rgb(190,90,255)', 0.5, 0.9);
    ctx.restore();
    if (Math.random() < 0.3) Fx.burst(x + rand(-40, 40), F - 8, 1, { angle: -Math.PI / 2, spread: 0.3, min: 10, max: 30, grav: -8, life: 1.4, color: ['#c9a0ff', '#7a3cff'], add: true });
  }
  drawBraziers(ctx) {
    const P = { pilHi: 'town', fire: '#9a50e0' }, stand = Room.brazierStand(P), cols = ['#9a50e0', '#c88aff', '#e8c8ff', '#ffffff'];
    for (const b of this.braziers) {
      const x = b.x, y = FLOOR, t = this.t;
      ctx.drawImage(stand, Math.round(x - stand.width / 2), y - stand.height + 1);
      Pix.drawFlame(ctx, 'tbr', cols, 18, 26, 8, x, y - 37, t, b.ph);
    }
  }
  drawFountain(ctx) {              // 분수: 솟는 물줄기(도트 곡선) + 떨어지는 물방울 + 번지는 물결 고리
    const x = TOWN.fountain, top = FLOOR - 70, t = this.t;
    for (let i = 0; i < 14; i++) {                                         // 위로 솟았다 퍼지는 물줄기
      const ph = ((t * 0.9 + i / 14) % 1), yy = top + ph * 14, sp = Math.sin(ph * Math.PI) * 0;
      ctx.fillStyle = i % 3 ? '#9ad0ff' : '#e8f6ff'; ctx.fillRect(Math.round(x - 1 + (i % 2) * 1), Math.round(top + 4 - Math.sin(ph * Math.PI) * 5 + ph * 4), 1, 1);
    }
    for (let i = 0; i < 12; i++) {                                         // 윗 그릇에서 아래 그릇으로 흘러내리는 물
      const ph = (t * 1.4 + i / 12) % 1, side = i % 2 ? 1 : -1, bx = x + side * (14 + ph * 8), by = FLOOR - 52 + ph * ph * 40;
      ctx.fillStyle = ph < 0.6 ? '#cfeaff' : '#7ab4f0'; ctx.fillRect(Math.round(bx), Math.round(by), 1, ph > 0.3 ? 2 : 1);
    }
    for (let k = 0; k < 2; k++) {                                          // 물 위 고리 (도트 타원)
      const r = ((t * 12 + k * 20) % 40), a = 1 - r / 40;
      ctx.fillStyle = 'rgba(214,236,255,' + (0.6 * a) + ')';
      for (let i = 0; i <= 18; i++) { const an = i / 18 * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(an) * (r + 4)), Math.round(FLOOR - 11 + Math.sin(an) * 1.5), 1, 1); }
    }
    for (let i = 0; i < 6; i++) { const ph = (t * 0.7 + i / 6) % 1; ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.6 * (1 - ph); ctx.fillRect(Math.round(x - 40 + ((i * 17) % 80)), Math.round(FLOOR - 12 + (ph > 0.5 ? 1 : 0)), 1, 1); ctx.globalAlpha = 1; }   // 물 반짝임
  }
  drawFlags(ctx) {
    const cx = TOWN.job, F = FLOOR, t = this.t;
    for (const fx of [cx - 150, cx + 140]) {
      fr(ctx, '#2a1c12', fx, F - 220, 3, 50);
      for (let k = 0; k < 16; k++) fr(ctx, '#c0303a', fx + 3 + k, F - 218 + Math.round(Math.sin(t * 5 + k * 0.5) * 2), 1, 12 - Math.floor(k / 4));
      fr(ctx, '#f2c869', fx - 1, F - 224, 5, 4);
    }
  }
  // NPC, 훈련 교관, 계산대 앞면 (영웅 뒤)
  drawEntsBack(ctx) {
    const f = Math.floor(this.t * 1.6) % 2;
    for (const n of this.npcs) {
      const sp = n.spr;
      ctx.save(); ctx.translate(Math.round(n.x), Math.round(n.y)); if (n.dir > 0) ctx.scale(-1, 1);
      ctx.drawImage(sp.frames[f], -sp.cx, -sp.fy);
      ctx.restore();
    }
    ctx.drawImage(this.counterCv, this.counterX, FLOOR - 38);
    Fx.shadow(ctx, this.trainer.x, FLOOR, 24, 0.9);
    this.trainer.anim.draw(ctx, this.trainer.x, FLOOR, this.trainer.dir, { tint: '#d9a640', tintA: 0.32 });
  }
  drawFront(ctx, camX, heroX) {
    for (const px of this.fgTrees) {
      const sx = Math.round(px - camX * 1.3);
      if (sx < -210 || sx > W + 10) continue;
      ctx.globalAlpha = 0.75;
      ctx.drawImage(this.fgTree, sx, VOFF);
    }
    ctx.globalAlpha = 1;
    // 낙엽과 반딧불이
    for (const l of this.leaves) { const x = Math.round(l.x - camX), y = Math.round(l.y + VOFF); if (x > -4 && x < W + 4) { ctx.fillStyle = l.c; ctx.fillRect(x, y, 2, 2); ctx.fillRect(x + 1, y + 1, 2, 1); } }
    const n = this.night();
    if (n > 0.1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const fl of this.flies) {
        const x = fl.x - camX + Math.sin(this.t * fl.sp + fl.ph) * 14, y = fl.y + VOFF + Math.cos(this.t * fl.sp * 1.3 + fl.ph) * 10;
        if (x < -10 || x > W + 10) continue;
        const a = n * (0.35 + 0.65 * Math.max(0, Math.sin(this.t * 2.2 + fl.ph * 3)));
        ctx.fillStyle = 'rgb(220,255,150)'; ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
        Pix.drawGlow(ctx, x + 1, y + 1, 7, 'rgb(210,255,140)', a * 0.7, 0.9);
      }
      ctx.restore();
    }
    ctx.drawImage(Room.vignette(), 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.7; ctx.drawImage(Room.grade(), 0, 0); ctx.restore();
  }
  lights(camX) {
    const out = [], k = this.lampK();
    if (k > 0.02) {
      for (const x of this.lamps) { const sx = x - camX; if (sx > -160 && sx < W + 160) out.push({ x: sx, y: FLOOR - 83 + VOFF, r: 120, k: 0.95 * k, color: 'rgba(255,200,120,A)' }); }
      for (const w of this.windows) { if (w.layer !== 'c' || w.lamp) continue; const sx = w.x - camX; if (sx > -90 && sx < W + 90) out.push({ x: sx, y: w.y + VOFF, r: 56, k: 0.55 * k, color: 'rgba(255,200,110,A)' }); }
    }
    for (const b of this.braziers) { const sx = b.x - camX; if (sx > -170 && sx < W + 170) out.push({ x: sx, y: FLOOR - 52 + VOFF, r: 120, k: 0.95, color: 'rgba(190,100,255,A)' }); }
    const gx = TOWN.gate - camX; if (gx > -200 && gx < W + 200) out.push({ x: gx, y: FLOOR - 40 + VOFF, r: 130, k: 0.9, color: 'rgba(180,90,255,A)' });
    return out;
  }
  surfaceAt(x, prevY, y) { return y >= FLOOR ? FLOOR : null; }
  openGate() { }
}
