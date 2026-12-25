/* 방: 모양(바닥·발판·문)과 배경 그림 (처음 한 번 그려서 저장해 두고 재사용해요)
   세상 좌표는 바닥이 y = FLOOR 이고, 배경 그림은 그 위로 쌓아요. 화면에 그릴 때 VOFF 만큼 내려요. */
'use strict';

// 방 번호 3개마다 분위기가 바뀌어요 (푸른 지하 → 보랏빛 납골당 → 초록 습지 지하). 마지막은 정예 방의 핏빛.
const PALS = [
  { sky: ['#07061a', '#14103a'], haze: '#17143a', wall: ['#1d1a36', '#221e3d', '#191630'], line: '#110f22', ring: '#3a3462', ringHi: '#52498a',
    pil: '#2c2750', pilHi: '#4a4280', pilSh: '#171430', floor: '#2a2548', floorHi: '#4d4478', face: ['#1a1731', '#1e1a38'], moon: '#6f8fe0', fire: '#ff9a3c', glow: 'rgba(255,160,70,A)', ban: '#6a1f3a' },
  { sky: ['#0b0618', '#241038'], haze: '#241040', wall: ['#241a38', '#2a1e42', '#1f1630'], line: '#140d22', ring: '#4a3468', ringHi: '#6a4a94',
    pil: '#382a56', pilHi: '#5a4488', pilSh: '#1c1230', floor: '#32264c', floorHi: '#5d4684', face: ['#1f1530', '#251a3a'], moon: '#b07ad8', fire: '#ff7a5a', glow: 'rgba(255,110,90,A)', ban: '#3a1f6a' },
  { sky: ['#041410', '#0c2a28'], haze: '#0f2e2c', wall: ['#16282a', '#1a3032', '#122224'], line: '#0a1618', ring: '#2c5654', ringHi: '#3f7e78',
    pil: '#234846', pilHi: '#3a7470', pilSh: '#0f2224', floor: '#1f3a3a', floorHi: '#3a6e68', face: ['#12262a', '#16302e'], moon: '#6fe0b8', fire: '#9aff6a', glow: 'rgba(130,255,110,A)', ban: '#1f5a3a' },
  { sky: ['#14060a', '#3a1018'], haze: '#3a1018', wall: ['#2a1418', '#321a1e', '#241014'], line: '#16080c', ring: '#6a2e34', ringHi: '#9a4a50',
    pil: '#4a2228', pilHi: '#7a3a42', pilSh: '#240c10', floor: '#3a1c22', floorHi: '#703840', face: ['#24101a', '#2c141c'], moon: '#ff6a5a', fire: '#ff5a3a', glow: 'rgba(255,90,60,A)', ban: '#7a1a24' }
];

function shade(hex, f) {          // 색을 밝게(f>1) / 어둡게(f<1)
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
function hexRgb(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
function fr(c, col, x, y, w, h) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = h; return c; }
function archShape(c, col, cx, springY, r) {          // 위가 둥근 모양(반원)
  c.fillStyle = col;
  for (let dy = 0; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(r * r - (r - dy) * (r - dy)));
    c.fillRect(Math.round(cx - half), springY - r + dy, half * 2, 1);
  }
}
function bricks(c, x, y, w, h, bw, bh, cols, line, rnd) {      // 벽돌: 한 장마다 위·왼쪽은 밝게, 아래·오른쪽은 어둡게, 잔흠집과 이끼
  fr(c, line, x, y, w, h);
  for (let r = 0, yy = y; yy < y + h; r++, yy += bh) {
    const off = (r % 2) * (bw >> 1);
    for (let xx = x - off; xx < x + w; xx += bw) {
      const x0 = Math.max(xx + 1, x), x1 = Math.min(xx + bw, x + w), y1 = Math.min(yy + bh, y + h);
      if (x1 > x0 && y1 > yy + 1) {
        const col = cols[Math.floor(rnd() * cols.length)], bwid = x1 - x0, bhei = y1 - yy - 1;
        fr(c, col, x0, yy + 1, bwid, bhei);
        if (bhei > 3 && bwid > 4) {
          fr(c, shade(col, 1.28), x0, yy + 1, bwid, 1); fr(c, shade(col, 1.14), x0, yy + 2, 1, bhei - 1);
          fr(c, shade(col, 0.74), x0, y1 - 1, bwid, 1); fr(c, shade(col, 0.86), x1 - 1, yy + 2, 1, bhei - 2);
          const q = rnd();
          if (q < 0.34) fr(c, shade(col, rnd() < 0.5 ? 1.18 : 0.82), x0 + 2 + Math.floor(rnd() * Math.max(1, bwid - 5)), yy + 3 + Math.floor(rnd() * Math.max(1, bhei - 4)), 1 + Math.floor(rnd() * 2), 1);
          else if (q < 0.42) { const cx = x0 + 2 + Math.floor(rnd() * Math.max(1, bwid - 4)); fr(c, shade(col, 0.66), cx, yy + 2, 1, 2); fr(c, shade(col, 0.66), cx + 1, yy + 4, 1, 2); }
          else if (q < 0.48) fr(c, shade(col, 0.7), x1 - 3, y1 - 2, 2, 1);
        }
      }
    }
  }
}

const MAXW = 1000;        // 화면이 가장 넓어도 이 정도 (배경 그림 여유분)

class Room {
  // type: 'combat' 보통 방 · 'rest' 쉬어 가는 방 · 'elite' 정예가 나오는 방
  constructor(index, type) {
    this.index = index; this.type = type || 'combat';
    const pi = this.type === 'elite' ? 3 : Math.floor((index - 1) / 3) % 3;
    const base = PALS[pi];
    this.pal = Object.assign({}, base, {
      moss: pi === 3 ? ['#4a2a30', '#8a3a44'] : pi === 2 ? ['#3f7a46', '#6cc070'] : ['#2c5a40', '#4f9a68'],
      wall: base.wall.map((c) => shade(c, 1.55)), ring: shade(base.ring, 1.2), ringHi: shade(base.ringHi, 1.15),
      pil: shade(base.pil, 1.2), pilHi: shade(base.pilHi, 1.15), haze: shade(base.haze, 1.3)
    });
    const rnd = (this.rnd = seeded(index * 7919 + 101));
    this.w = this.type === 'rest' ? 1000 : index === 1 ? 1050 : Math.round(1050 + rnd() * 420);
    this.minX = 26; this.maxX = this.w - 26;
    this.gate = 0; this.gateOpen = false; this.t = 0;
    this.platforms = []; this.braziers = []; this.candles = [];
    this.altar = this.type === 'rest' ? { x: Math.round(this.w / 2), used: false } : null;
    this.makeLayout(rnd);
    this.bake();
  }

  makeLayout(rnd) {
    const T1 = FLOOR - 46, T2 = FLOOR - 88;
    if (this.type !== 'rest') {
      const slots = [0.14, 0.36, 0.62, 0.86];
      const n = this.index === 1 ? 2 : 1 + Math.floor(rnd() * 3);
      const used = [0, 1, 2, 3].sort(() => rnd() - 0.5).slice(0, n);
      for (const s of used) {
        const w = 72 + Math.floor(rnd() * 3) * 16;
        const x = Math.round(this.w * slots[s] - w / 2 + (rnd() - 0.5) * 50);
        this.platforms.push({ x, y: T1, w });
        if (this.index > 2 && rnd() < 0.45) this.platforms.push({ x: x + Math.round(w / 2 - 30), y: T2, w: 60 });
      }
    }
    const bx = [78, this.w - 78];
    const mid = Math.max(2, Math.floor(this.w / 270));
    for (let i = 1; i <= mid; i++) bx.push(Math.round((this.w / (mid + 1)) * i + (rnd() - 0.5) * 40));
    for (const x of bx) this.braziers.push({ x, ph: rnd() * 10 });
    // 앞쪽 큰 기둥 (지나갈 때 깊이감을 줘요)
    this.fgPillars = [];
    for (let x = 240 + Math.floor(rnd() * 200); x < this.w * 1.2; x += 520 + Math.floor(rnd() * 240)) this.fgPillars.push(x);
  }

  // ── 배경 그림 한 번 그려 두기 ──
  bake() {
    const P = this.pal, rnd = seeded(this.index * 31 + 7), F = FLOOR;
    this.fa = 0.2; this.fb = 0.5; this.ffg = 1.35;

    // A: 아주 먼 곳
    const A = (this.A = mk(this.w * this.fa + MAXW, WORLD_H)), a = A.getContext('2d');
    const bands = 28;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const mix = (h0, h1) => Math.round(parseInt(h0, 16) * (1 - k) + parseInt(h1, 16) * k);
      const c0 = P.sky[0], c1 = P.sky[1];
      fr(a, 'rgb(' + mix(c0.slice(1, 3), c1.slice(1, 3)) + ',' + mix(c0.slice(3, 5), c1.slice(3, 5)) + ',' + mix(c0.slice(5, 7), c1.slice(5, 7)) + ')', 0, Math.floor(i * WORLD_H / bands), A.width, Math.ceil(WORLD_H / bands) + 1);
    }
    for (let x = -30; x < A.width + 60; x += 200) {                      // 먼 아치 줄
      archShape(a, P.haze, x + 100, F - 150, 78); fr(a, P.haze, x + 22, F - 150, 156, 170);
      fr(a, P.sky[0], x + 60, F - 160, 80, 190);
      archShape(a, P.sky[0], x + 100, F - 160, 40);
    }
    for (let i = 0; i < 14; i++) { a.globalAlpha = 0.045; fr(a, P.moon, 0, F - 150 + i * 12, A.width, 12); }
    a.globalAlpha = 1;

    // B: 기둥 줄 (0.5배)
    const B = (this.B = mk(this.w * this.fb + MAXW + 200, WORLD_H)), b = B.getContext('2d');
    const S = 150, bays = Math.ceil(B.width / S) + 1;
    bricks(b, 0, 0, B.width, F + 2, 20, 10, P.wall, P.line, rnd);
    for (let y = F - 296; y < F - 280; y += 16) { fr(b, P.ringHi, 0, y, B.width, 3); fr(b, P.pilSh, 0, y + 3, B.width, 5); }   // 처마 줄
    const shafts = [];
    for (let i = 0; i < bays; i++) {
      const cx = i * S + S / 2 + 14, holeW = 104, r = holeW / 2, spring = F - 178, bottom = F - 76;
      archShape(b, P.ring, cx, spring, r + 8); fr(b, P.ring, cx - r - 8, spring, holeW + 16, bottom - spring + 6);
      archShape(b, P.ringHi, cx, spring - 2, r + 8); fr(b, P.ring, cx - r - 6, spring - 2, holeW + 12, bottom - spring + 8);
      const moon = rnd() < 0.42;
      if (moon) {
        archShape(b, '#0a0a1c', cx, spring, r); fr(b, '#0a0a1c', cx - r, spring, holeW, bottom - spring);
        b.globalAlpha = 0.55; archShape(b, P.moon, cx, spring, r - 3); fr(b, P.moon, cx - r + 3, spring, holeW - 6, bottom - spring); b.globalAlpha = 1;
        for (let y = spring - r; y < bottom; y++) { b.globalAlpha = 0.18 * (1 - (y - (spring - r)) / (bottom - spring + r)); fr(b, '#fff', cx - r + 3, y, holeW - 6, 1); }
        b.globalAlpha = 1;
        for (let x = cx - r + 14; x < cx + r - 4; x += 18) fr(b, '#0a0a1c', x, spring - r, 3, bottom - spring + r);
        fr(b, '#0a0a1c', cx - r, spring - 12, holeW, 3); fr(b, '#0a0a1c', cx - r, spring + 30, holeW, 3);
        shafts.push(cx);
      } else {
        b.save(); b.globalCompositeOperation = 'destination-out';
        archShape(b, '#000', cx, spring, r); b.fillStyle = '#000'; b.fillRect(cx - r, spring, holeW, bottom - spring);
        b.restore();
      }
      fr(b, P.ringHi, cx - r - 8, bottom + 3, holeW + 16, 3);
      for (let k = -2; k <= 2; k++) { fr(b, P.pilSh, cx + k * 22 - 6, bottom + 14, 12, 26); fr(b, P.ring, cx + k * 22 - 6, bottom + 14, 12, 2); }
      if (!moon && rnd() < 0.35) {                                           // 걸린 천: 주름·금빛 술·제비꼬리
        const by = F - 282, bx = cx - 11;
        fr(b, '#07050f', bx - 3, by - 5, 28, 5); fr(b, P.ringHi, bx - 2, by - 4, 26, 1); fr(b, shade(P.ringHi, 0.6), bx - 2, by - 2, 26, 2);
        fr(b, '#d8b45a', bx - 5, by - 6, 3, 7); fr(b, '#d8b45a', bx + 24, by - 6, 3, 7); fr(b, '#fff2b0', bx - 5, by - 6, 1, 7);            // 봉 끝 장식
        const L = 96;
        for (let y = 0; y < L; y++) {
          const notch = y > L - 9 ? Math.max(0, Math.floor((y - (L - 9)) * 0.62)) : 0;                    // 제비꼬리 홈
          fr(b, P.ban, bx, by + y, 22, 1);
          if (notch) { b.clearRect(bx + 11 - notch, by + y, notch * 2, 1); }
          fr(b, shade(P.ban, 1.35), bx, by + y, 2, 1); fr(b, shade(P.ban, 0.7), bx + 20, by + y, 2, 1);
          if (((y >> 3) & 1) === 0) { fr(b, shade(P.ban, 0.82), bx + 7, by + y, 1, 1); fr(b, shade(P.ban, 0.82), bx + 14, by + y, 1, 1); }
          else { fr(b, shade(P.ban, 1.16), bx + 6, by + y, 1, 1); fr(b, shade(P.ban, 1.16), bx + 15, by + y, 1, 1); }
        }
        fr(b, '#d8b45a', bx + 1, by + 4, 20, 1); fr(b, '#9a7a30', bx + 1, by + 5, 20, 1);                // 금실 테두리
        fr(b, '#d8b45a', bx + 1, by + 12, 1, L - 24); fr(b, '#d8b45a', bx + 20, by + 12, 1, L - 24);
        fr(b, '#07050f', cx - 4, by + 21, 8, 28); fr(b, '#07050f', cx - 10, by + 31, 20, 8);                // 십자 문양: 테두리 → 속 → 빛
        fr(b, P.moon, cx - 3, by + 22, 6, 26); fr(b, P.moon, cx - 9, by + 32, 18, 6);
        fr(b, '#fff', cx - 3, by + 22, 1, 26); fr(b, '#fff', cx - 9, by + 32, 1, 6);
        fr(b, '#d8b45a', cx - 1, by + L - 14, 3, 3);                                                     // 끝 장식 구슬
      }
    }
    for (let i = 0; i < bays; i++) {                                        // 천장에서 늘어진 사슬 (고리가 번갈아 서고 누워요)
      if (rnd() < 0.55) {
        const x = i * S + 14 + 28 + Math.floor(rnd() * 60), len = 30 + Math.floor(rnd() * 70), y0 = F - 282;
        let y = y0, k = 0;
        for (; y < y0 + len; y += 4, k++) {
          if (k % 2 === 0) { fr(b, '#07050f', x - 1, y, 4, 5); fr(b, '#6a6a86', x, y, 2, 5); fr(b, '#07050f', x + 1, y + 1, 0, 0); fr(b, '#b8b8d0', x, y, 1, 3); fr(b, '#3a3a50', x + 1, y + 1, 1, 3); }
          else { fr(b, '#07050f', x - 1, y, 4, 4); fr(b, '#4a4a64', x, y, 2, 3); fr(b, '#8a8aa6', x, y, 2, 1); }
        }
        fr(b, '#07050f', x - 3, y, 8, 8); fr(b, '#4a4a64', x - 2, y + 1, 6, 5); fr(b, '#8a8aa6', x - 2, y + 1, 6, 1); fr(b, '#2a2a3a', x - 2, y + 5, 6, 1);      // 갈고리 추
        fr(b, '#07050f', x, y + 8, 2, 3); fr(b, '#6a6a86', x, y + 8, 1, 2);
      }
    }
    for (let i = 0; i <= bays; i++) {                                       // 기둥: 둥근 홈(세로 줄무늬), 돌 이음, 머리·밑동 장식
      const cx = i * S + 14, x0 = cx - 15;
      fr(b, P.pil, x0, 0, 30, F);
      fr(b, P.pilHi, x0, 0, 3, F); fr(b, shade(P.pilHi, 1.25), x0 + 1, 0, 1, F); fr(b, P.pilSh, x0 + 23, 0, 7, F); fr(b, shade(P.pilSh, 0.75), x0 + 27, 0, 3, F);
      for (const gx of [8, 14, 20]) { fr(b, P.pilSh, x0 + gx, 0, 1, F); fr(b, shade(P.pilHi, 0.95), x0 + gx + 1, 0, 1, F); }
      for (let y = 20; y < F; y += 20) { fr(b, P.pilSh, x0 + 3, y, 21, 1); fr(b, P.pilHi, x0 + 3, y + 1, 21, 1); }
      for (let y = 0; y < F; y += 7) if (rnd() < 0.12) fr(b, P.pilSh, x0 + 4 + Math.floor(rnd() * 16), y, 2, 1);
      fr(b, P.pilHi, x0 - 6, F - 262, 42, 9); fr(b, P.pilSh, x0 - 6, F - 253, 42, 4);                   // 머리
      for (let k = 0; k < 7; k++) fr(b, P.pilSh, x0 - 5 + k * 6, F - 260, 3, 3);
      fr(b, shade(P.pilHi, 1.3), x0 - 6, F - 262, 42, 1);
      fr(b, P.pilHi, x0 - 6, F - 16, 42, 7); fr(b, P.pilSh, x0 - 6, F - 9, 42, 9);                       // 밑동
      fr(b, shade(P.pilHi, 1.3), x0 - 6, F - 16, 42, 1); fr(b, P.pilSh, x0 - 3, F - 14, 36, 1);
    }
    for (const cx of shafts) {                                              // 달빛 줄기
      for (let y = F - 250; y < F; y++) {
        const sh = (y - (F - 250)) * 0.34, al = 0.085 * (1 - (y - (F - 250)) / 250);
        b.globalAlpha = al; fr(b, P.moon, cx - 50 + sh, y, 70, 1);
      }
    }
    b.globalAlpha = 1;
    for (let y = 0; y < 150; y++) { b.globalAlpha = 0.42 * (1 - y / 150); fr(b, '#000', 0, y, B.width, 1); }    // 천장 어둠
    b.globalAlpha = 1;

    // C: 바닥과 소품 (움직임 1배)
    const C = (this.C = mk(this.w, WORLD_H)), c = C.getContext('2d');
    for (let y = F - 7; y < F; y++) Pix.dither(c, P.line, 0, y, this.w, 1, 0.55 * (1 - (F - y) / 8));    // 벽 밑 그림자(체크무늬)
    this.bakeFloor(c, rnd);
    for (let i = 0; i < 5; i++) {                                           // 물웅덩이 (빛이 비쳐 반짝여요)
      const x = 90 + Math.floor(rnd() * (this.w - 180)), w = 26 + Math.floor(rnd() * 34), W2 = [w - 10, w - 3, w, w - 4, w - 12];
      for (let k = 0; k < 5; k++) fr(c, k === 0 ? shade(P.sky[0], 1.5) : P.sky[0], x + (w - W2[k]) / 2, F + 3 + k, W2[k], 1);
      for (let k = 1; k < 4; k++) fr(c, shade(P.sky[1], 1.3), x + (w - W2[k]) / 2 + 1, F + 3 + k, W2[k] - 2, 1);
      fr(c, P.moon, x + 5, F + 5, Math.floor(w / 3), 1); fr(c, '#fff', x + 5, F + 5, 2, 1); fr(c, P.moon, x + Math.floor(w / 2), F + 6, Math.floor(w / 4), 1);
      c.globalAlpha = 0.6; fr(c, P.moon, x + 2, F + 4, 1, 1); fr(c, P.moon, x + w - 4, F + 6, 1, 1); c.globalAlpha = 1;
    }
    const nProps = this.type === 'rest' ? 3 : 8;
    for (let i = 0; i < nProps; i++) {
      const x = 130 + Math.floor(rnd() * (this.w - 260));
      if (this.altar && Math.abs(x - this.altar.x) < 80) continue;
      const kind = Math.floor(rnd() * 6), pr = Pix.props;
      let sp = null;
      if (kind === 0) sp = pr.barrel(P); else if (kind === 1) sp = pr.crate(P); else if (kind === 2) sp = pr.skulls(P);
      else if (kind === 3) sp = pr.rubble(P); else if (kind === 4) sp = pr.urn(P);
      else { sp = pr.candles(P); this.candles.push({ x: x + 12, y: F - 12, ph: rnd() * 8 }); }
      c.drawImage(sp, x - 1, F - sp.height + 2);
      Pix.dither(c, '#000', x - 2, F - 1, sp.width + 4, 3, 0.45);           // 소품 밑 그림자
    }
    for (const p of this.platforms) this.bakePlatform(c, p, rnd);
    this.bakeDoor(c, 0, -1); this.bakeDoor(c, this.w, 1);

    // 안개 (옆으로 이어 붙여 쓰는 한 장, 방 분위기 색) — 번짐 대신 디더 덩어리를 여러 겹
    const FG = (this.fog = mk(512, 90)), f = FG.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 512, y = 34 + rnd() * 36, r = 14 + Math.floor(rnd() * 14), gl = Pix.glow(r, P.moon, 0.55, 4);
      for (const dx of [-512, 0, 512]) for (let k = -1; k <= 1; k++) f.drawImage(gl, Math.round(x + dx + k * r * 0.9 - r), Math.round(y - r * 0.5), gl.width, Math.round(gl.height * 0.55));
    }
    // 앞쪽 기둥 한 장 (어두운 실루엣에도 모서리 빛과 줄무늬)
    const PL = (this.pillarCv = mk(56, WORLD_H)), pl = PL.getContext('2d');
    fr(pl, '#07050f', 8, 0, 40, WORLD_H); fr(pl, '#120e22', 8, 0, 5, WORLD_H); fr(pl, '#1a1430', 9, 0, 1, WORLD_H); fr(pl, '#020108', 40, 0, 8, WORLD_H);
    for (const gx of [18, 26, 34]) fr(pl, '#0c0918', gx, 0, 1, WORLD_H);
    for (let y = 30; y < WORLD_H; y += 30) { fr(pl, '#0c0918', 14, y, 26, 1); fr(pl, '#120e22', 14, y + 1, 26, 1); }
    fr(pl, '#120e22', 2, F - 262, 52, 10); fr(pl, '#07050f', 2, F - 252, 52, 5); fr(pl, '#1a1430', 2, F - 262, 52, 1);
    fr(pl, '#120e22', 2, F - 18, 52, 8); fr(pl, '#07050f', 2, F - 10, 52, 12); fr(pl, '#1a1430', 2, F - 18, 52, 1);
  }

  // 바닥: 돌판을 한 장씩 (밝은 윗면 · 모서리 · 금 · 이끼), 그 아래는 큼직한 벽돌
  bakeFloor(c, rnd) {
    const P = this.pal, F = FLOOR, w = this.w, mo = P.moss;
    fr(c, P.line, 0, F, w, 17);
    for (let x = -Math.floor(rnd() * 20); x < w;) {
      const sw = 26 + Math.floor(rnd() * 22), x0 = Math.max(0, x + 1), x1 = Math.min(w, x + sw), ww = x1 - x0, tone = rnd();
      const base = tone < 0.33 ? P.floor : tone < 0.66 ? shade(P.floor, 1.1) : shade(P.floor, 0.93);
      if (ww > 2) {
        fr(c, base, x0, F, ww, 16);
        fr(c, P.floorHi, x0, F, ww, 2); fr(c, shade(P.floorHi, 1.25), x0, F, ww, 1);                      // 밟는 윗면
        fr(c, shade(base, 1.18), x0, F + 2, 1, 13); fr(c, shade(base, 0.8), x1 - 1, F + 2, 1, 13);       // 왼쪽 빛 · 오른쪽 그늘
        fr(c, shade(base, 0.78), x0, F + 14, ww, 2); fr(c, shade(base, 0.9), x0 + 1, F + 13, ww - 2, 1);
        Pix.dither(c, P.line, x0 + 1, F + 8, ww - 2, 5, 0.18);                                              // 아랫면 얼룩
        if (rnd() < 0.55) { const sx = x0 + 3 + Math.floor(rnd() * Math.max(1, ww - 8)); fr(c, shade(base, 1.22), sx, F + 4 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 2), 1); }
        if (rnd() < 0.3) { const cx = x0 + 4 + Math.floor(rnd() * Math.max(1, ww - 9)), cy = F + 3; fr(c, P.line, cx, cy, 1, 3); fr(c, P.line, cx + 1, cy + 3, 1, 3); fr(c, P.line, cx, cy + 6, 1, 2); }
        if (rnd() < 0.22) { fr(c, mo[0], x0 + 1, F - 1, 3 + Math.floor(rnd() * 5), 1); fr(c, mo[1], x0 + 2, F - 1, 2, 1); fr(c, mo[0], x0, F + 2, 2, 2); }      // 이끼
      }
      x += sw;
    }
    fr(c, P.line, 0, F + 16, w, 1);
    bricks(c, 0, F + 17, w, WORLD_H - F - 17, 36, 12, P.face, P.line, rnd);
    for (let y = F + 17; y < WORLD_H; y++) { const k = (y - F - 17) / (WORLD_H - F - 17); Pix.dither(c, '#000', 0, y, w, 1, 0.7 * k); }
    for (let i = 0; i < 16; i++) {                                          // 바닥 위 자갈
      const x = Math.floor(rnd() * w), kk = rnd();
      fr(c, shade(P.floor, 0.7), x, F - 2, 3, 2); fr(c, P.floorHi, x, F - 2, 2, 1); if (kk < 0.4) { fr(c, P.floor, x + 4, F - 1, 2, 1); fr(c, P.floorHi, x + 4, F - 1, 1, 1); }
    }
  }
  // 발판: 돌 벽돌 판 + 윗면 이끼 + 아래 받침(까치발)과 사슬
  bakePlatform(c, p, rnd) {
    const P = this.pal, mo = P.moss, x = p.x, y = p.y, w = p.w;
    fr(c, '#050309', x - 1, y - 1, w + 2, 15);
    bricks(c, x, y, w, 12, 16, 6, [P.floor, shade(P.floor, 1.12), shade(P.floor, 0.92)], P.line, rnd);
    fr(c, P.floorHi, x, y, w, 2); fr(c, shade(P.floorHi, 1.3), x, y, w, 1); fr(c, shade(P.floorHi, 0.85), x, y + 1, w, 1);
    fr(c, P.pilSh, x, y + 10, w, 2); fr(c, shade(P.pilSh, 0.7), x, y + 11, w, 1);
    for (const rx of [x + 3, x + w - 5]) { fr(c, '#14121e', rx, y + 4, 2, 2); fr(c, '#9a96b8', rx, y + 4, 1, 1); }     // 못
    for (const sx of [x + 4, x + w - 12]) for (let i = 0; i < 7; i++) {                                           // 까치발 (층층이 줄어드는 받침)
      fr(c, '#050309', sx - 1 + (sx > x + w / 2 ? i * 0 : 0), y + 12 + i, 10 - i * 1 + 1, 1);
      fr(c, i === 0 ? P.ringHi : P.ring, sx + (sx > x + w / 2 ? i * 0 : 0), y + 12 + i, 8 - i, 1);
    }
    Pix.dither(c, '#000', x + 2, y + 19, w - 4, 6, 0.3);                                                          // 아래 그림자
    for (const hx of [x + 14, x + w - 22]) {                                                                      // 매달린 사슬 토막
      const L = 3 + Math.floor(rnd() * 3);
      for (let i = 0; i < L; i++) { fr(c, '#07050f', hx - 1, y + 19 + i * 4, 4, 4); fr(c, i % 2 ? '#4a4a64' : '#6a6a86', hx, y + 19 + i * 4, 2, 3); fr(c, '#b8b8d0', hx, y + 19 + i * 4, 1, 1); }
    }
    for (let i = 0; i < 4; i++) {                                                                                 // 윗면 이끼 · 풀
      if (rnd() < 0.7) { const mx = x + 3 + Math.floor(rnd() * (w - 8)); fr(c, mo[0], mx, y - 1, 2 + Math.floor(rnd() * 5), 1); fr(c, mo[1], mx + 1, y - 2, 1, 1); fr(c, mo[0], mx + 2, y + 2, 1, 2 + Math.floor(rnd() * 2)); }
    }
  }
  // 문: 쐐기돌 아치와 벽돌 기둥. 오른쪽 문에는 철창이 내려와 있어요
  bakeDoor(c, x, side) {          // x = 벽 위치, side -1 왼쪽 문 / 1 오른쪽 문
    const P = this.pal, w = 40, top = FLOOR - 92, x0 = side < 0 ? x : x - w, r = seeded(x + 13);
    const cols = [P.ring, shade(P.ring, 1.12), shade(P.ring, 0.9)];
    bricks(c, x0, top - 14, w, FLOOR - top + 14, 14, 8, cols, P.line, r);
    fr(c, P.ringHi, x0, top - 14, w, 2); fr(c, shade(P.ringHi, 1.25), x0, top - 14, w, 1);                    // 위 돌보
    fr(c, P.pilSh, x0, top - 4, w, 4);
    for (let i = 0; i < w; i += 8) { fr(c, P.ringHi, x0 + i, top - 4, 6, 1); fr(c, P.line, x0 + i + 6, top - 4, 1, 4); }
    const ix = side < 0 ? x0 : x0 + 8;
    fr(c, '#04030a', ix, top, w - 8, FLOOR - top);
    fr(c, '#0a0814', ix + (side < 0 ? 0 : 0), top, w - 8, 3);
    const wall = side < 0 ? ix + w - 8 : ix - 1;                                                               // 어둠 속 안쪽 벽 면 (체크무늬 그림자)
    Pix.dither(c, '#000', ix, top, w - 8, FLOOR - top, 0.35);
    for (let i = 0; i < 6; i++) { fr(c, i % 2 ? P.ring : P.ringHi, side < 0 ? x0 + w - 8 : x0, top + 2 + i * 15, 8, 6); fr(c, P.line, side < 0 ? x0 + w - 8 : x0, top + 8 + i * 15, 8, 1); }
    fr(c, P.ringHi, side < 0 ? x0 + w - 1 : x0, top - 12, 1, FLOOR - top + 12);
    fr(c, '#d8b45a', side < 0 ? x0 + 3 : x0 + w - 9, top - 9, 5, 3); fr(c, '#fff2b0', side < 0 ? x0 + 3 : x0 + w - 9, top - 9, 5, 1);     // 문 위 금장식
  }

  update(dt) {
    this.t += dt;
    if (this.gateOpen && this.gate < 1) this.gate = Math.min(1, this.gate + dt * 0.9);
    for (const b of this.braziers) {
      if (Math.random() < dt * 6) Fx.burst(b.x + rand(-5, 5), FLOOR - 40, 1, { angle: -Math.PI / 2, spread: 0.5, min: 10, max: 30, grav: -4, life: 0.9, size: 1, color: [this.pal.fire, '#ffe9a0'], add: true });
    }
    if (this.altar && Math.random() < dt * 14) Fx.burst(this.altar.x + rand(-10, 10), FLOOR - 40, 1, { angle: -Math.PI / 2, spread: 0.4, min: 12, max: 40, grav: -10, life: 1.1, size: 1, color: ['#9ad0ff', '#fff'], add: true });
  }
  openGate() { this.gateOpen = true; }

  // 배경 그리기 (ctx 는 그대로, camX 만 넘겨요) — 여기서 세로 위치(VOFF)도 맞춰요
  drawBack(ctx, camX) {
    ctx.drawImage(this.A, -Math.round(camX * this.fa), VOFF);
    ctx.drawImage(this.B, -Math.round(camX * this.fb), VOFF);
    this.drawFog(ctx, camX, 0.8, FLOOR - 70, 0.16, 6);
    ctx.save(); ctx.translate(-Math.round(camX), VOFF);
    ctx.drawImage(this.C, 0, 0);
    this.drawBraziers(ctx);
    this.drawAltar(ctx);
    this.drawExitBars(ctx);
    ctx.restore();
  }
  // 옆으로 천천히 흐르는 안개
  drawFog(ctx, camX, f, y, a, speed) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
    const off = -(((camX * f + this.t * speed) % 512) + 512) % 512;
    for (let x = off - 512; x < W + 512; x += 512) ctx.drawImage(this.fog, Math.round(x), y + VOFF);
    ctx.restore();
  }
  drawBraziers(ctx) {
    const P = this.pal, glowRgb = 'rgb(' + hexRgb(P.fire) + ')';
    const stand = Room.brazierStand(P), cols = [P.fire, shade(P.fire, 1.35), '#ffd070', '#fff3c0'];
    for (const b of this.braziers) {
      const x = b.x, y = FLOOR, t = this.t, fl = 0.85 + Math.sin(t * 11 + b.ph) * 0.08 + Math.sin(t * 4.3 + b.ph * 2) * 0.07;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      Pix.drawGlow(ctx, x, y - 26, 62, glowRgb, 0.3 * fl, 0.75);                                           // 바닥에 번지는 불빛 (띠 + 디더)
      ctx.restore();
      ctx.drawImage(stand, Math.round(x - stand.width / 2), y - stand.height + 1);
      Pix.drawFlame(ctx, 'br' + P.fire, cols, 18, 26, 8, x, y - 37, t, b.ph);
      for (let k = 0; k < 5; k++) { const on = Math.sin(t * 7 + k * 2.1 + b.ph) > -0.2; ctx.fillStyle = on ? '#ffb040' : '#c0501c'; ctx.fillRect(Math.round(x - 8 + k * 4), y - 39, 2, 1); }   // 이글거리는 숯
    }
    for (const cd of this.candles) {                                         // 양초 불꽃 3개
      const t = this.t;
      for (let k = 0; k < 3; k++) {
        const fx = cd.x - 10 + [3, 11, 17][k] - 1, fy = cd.y + 12 - [10, 6, 8][k] - 3;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; Pix.drawGlow(ctx, fx, fy, 14, 'rgb(255,190,90)', 0.22 + Math.sin(t * 9 + cd.ph + k) * 0.05, 0.8); ctx.restore();
        Pix.drawFlame(ctx, 'cd', ['#ff9a3c', '#ffc060', '#ffe9a0', '#fff6dc'], 4, 6, 6, fx, fy + 1, t, cd.ph + k);
      }
    }
  }
  static brazierStand(P) {                                                   // 쇠 화로 받침 (한 번만 그려요)
    const k = '_st' + P.pilHi; if (Room[k]) return Room[k];
    const c = mk(34, 46), g = c.getContext('2d'), cx = 17;
    const iron = ['#0e0c16', '#1c1a2c', '#2e2b46', '#4a4570', '#7a74a8'];
    for (let i = 0; i < 6; i++) { fr(g, iron[1], cx - 2 - i, 36 + i, 5, 1); fr(g, iron[1], cx - 1 + i, 36 + i, 5, 1); }        // 세 갈래 다리
    for (let i = 0; i < 6; i++) { fr(g, iron[3], cx - 2 - i, 36 + i, 1, 1); fr(g, iron[3], cx + 2 + i, 36 + i, 1, 1); }
    fr(g, iron[1], cx - 11, 42, 23, 3); fr(g, iron[2], cx - 11, 42, 23, 1); fr(g, iron[3], cx - 9, 42, 6, 1); fr(g, iron[0], cx - 11, 45, 23, 1);  // 발판
    fr(g, iron[1], cx - 2, 14, 5, 28); fr(g, iron[3], cx - 2, 14, 1, 28); fr(g, iron[0], cx + 2, 14, 1, 28);              // 기둥
    for (const y of [20, 28]) { fr(g, iron[2], cx - 4, y, 9, 3); fr(g, iron[4], cx - 4, y, 9, 1); fr(g, iron[0], cx - 4, y + 3, 9, 1); }
    const hw = [12, 12, 11, 10, 9, 7, 5];                                                                                // 그릇: 위가 넓고 아래로 좁아져요
    for (let i = 0; i < hw.length; i++) {
      const w2 = hw[i];
      fr(g, i < 2 ? iron[2] : iron[1], cx - w2, 7 + i * 2, w2 * 2 + 1, 2);
      fr(g, iron[3], cx - w2, 7 + i * 2, 3, 2); fr(g, iron[0], cx + w2 - 2, 7 + i * 2, 3, 2);
    }
    fr(g, iron[3], cx - 13, 4, 27, 3); fr(g, iron[4], cx - 13, 4, 27, 1); fr(g, iron[0], cx - 13, 7, 27, 1); fr(g, iron[0], cx - 14, 5, 1, 2); fr(g, iron[0], cx + 14, 5, 1, 2);    // 테두리
    fr(g, iron[0], cx - 12, 3, 25, 1);
    for (const rx of [-9, -3, 3, 9]) { fr(g, iron[4], cx + rx, 9, 1, 1); fr(g, iron[0], cx + rx + 1, 10, 1, 1); }                                          // 못
    fr(g, P.fire, cx - 11, 5, 23, 1); g.globalAlpha = 0.45; fr(g, P.fire, cx - 12, 9, 25, 2); g.globalAlpha = 1;          // 불빛이 비친 안쪽
    return (Room[k] = c);
  }
  drawAltar(ctx) {
    if (!this.altar) return;
    const x = this.altar.x, y = FLOOR, P = this.pal, t = this.t, used = this.altar.used;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    Pix.drawGlow(ctx, x, y - 30, 90, 'rgb(120,200,255)', used ? 0.1 : 0.34, 0.8);
    ctx.restore();
    ctx.drawImage(Room.altarBase(P), x - 32, y - 40);
    // 새겨진 글자 (켜져 있을 때 천천히 숨 쉬듯 빛나요)
    ctx.fillStyle = used ? '#3a4a66' : '#6fd0ff'; ctx.globalAlpha = used ? 0.5 : 0.55 + Math.sin(t * 3) * 0.25;
    for (const [rx, ry, rw, rh] of [[-13, -23, 2, 5], [-13, -23, 5, 2], [-7, -21, 2, 4], [-1, -24, 2, 6], [-1, -24, 5, 2], [5, -22, 2, 5], [9, -22, 2, 5], [5, -18, 6, 2]]) ctx.fillRect(x + rx, y + ry, rw, rh);
    ctx.globalAlpha = 1;
    if (!used) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; Pix.drawGlow(ctx, x, y - 44, 24, 'rgb(110,190,255)', 0.4 + Math.sin(t * 6) * 0.08, 0.9); ctx.restore();
      Pix.drawFlame(ctx, 'alt', ['#3a78e0', '#6ab4ff', '#c8ecff', '#ffffff'], 16, 22, 8, x, y - 36, t, 0);
    } else { fr(ctx, '#2a3a52', x - 8, y - 38, 16, 3); fr(ctx, '#4a5a74', x - 8, y - 38, 16, 1); }
  }
  static altarBase(P) {
    const k = '_al' + P.pilHi; if (Room[k]) return Room[k];
    const c = mk(64, 40), g = c.getContext('2d');
    const dk = '#050309', base = P.pil, hi = P.pilHi, sh = P.pilSh;
    fr(g, dk, 2, 28, 60, 12); fr(g, sh, 3, 29, 58, 11); fr(g, base, 3, 29, 58, 8); fr(g, hi, 3, 29, 58, 2); fr(g, shade(hi, 1.3), 3, 29, 58, 1);          // 아래 계단
    for (let x = 12; x < 60; x += 14) fr(g, dk, x, 31, 1, 7);
    fr(g, dk, 8, 14, 48, 15); fr(g, base, 9, 15, 46, 14); fr(g, hi, 9, 15, 4, 14); fr(g, sh, 51, 15, 4, 14); fr(g, sh, 9, 26, 46, 3);                    // 몸통
    fr(g, shade(base, 0.8), 14, 17, 36, 9); fr(g, dk, 14, 17, 36, 1); fr(g, dk, 14, 17, 1, 9);                                                          // 새김 칸
    fr(g, dk, 4, 8, 56, 8); fr(g, hi, 5, 9, 54, 6); fr(g, shade(hi, 1.3), 5, 9, 54, 1); fr(g, sh, 5, 14, 54, 1);                                       // 윗판
    fr(g, dk, 22, 2, 20, 8); fr(g, base, 23, 3, 18, 7); fr(g, hi, 23, 3, 18, 2); fr(g, '#1a1a2a', 25, 5, 14, 3); fr(g, '#3a78e0', 26, 5, 12, 2);        // 불 그릇
    fr(g, shade(hi, 1.3), 23, 3, 18, 1);
    return (Room[k] = c);
  }
  drawExitBars(ctx) {
    // 오른쪽 문: 쇠창살이 위로 올라가요 (gate 0 → 1)
    const x0 = this.w - 40 + 8, top = FLOOR - 92, h = FLOOR - top, open = this.gate;
    const barH = Math.round(h * (1 - open));
    if (open > 0) {                                                       // 열리면 문 안에서 빛이 새어 나와요
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      Pix.drawGlow(ctx, x0 + 10, top + h / 2, 48, 'rgb(' + hexRgb(this.pal.fire) + ')', 0.55 * open, 0.9);
      ctx.restore();
    }
    if (barH > 0) {
      for (let x = x0 + 2; x < this.w - 4; x += 6) {
        fr(ctx, '#07050f', x - 1, top, 4, barH + 1); fr(ctx, '#3b3a52', x, top, 2, barH); fr(ctx, '#8c8aa8', x, top, 1, barH); fr(ctx, '#23223a', x + 1, top, 1, barH);
        if (open < 1) { fr(ctx, '#07050f', x - 1, top + barH, 4, 4); fr(ctx, '#8c8aa8', x, top + barH + 1, 2, 2); fr(ctx, '#d0d0e8', x, top + barH + 1, 1, 1); }   // 뾰족한 끝
      }
      for (const yy of [4, 22, 42]) if (yy < barH - 8) { fr(ctx, '#07050f', x0 - 1, top + yy - 1, 34, 6); fr(ctx, '#55536f', x0, top + yy, 32, 4); fr(ctx, '#8c8aa8', x0, top + yy, 32, 1); fr(ctx, '#2a293c', x0, top + yy + 3, 32, 1); }
      fr(ctx, '#07050f', x0 - 1, top + barH - 6, 34, 7); fr(ctx, '#55536f', x0, top + barH - 5, 32, 4); fr(ctx, '#8c8aa8', x0, top + barH - 5, 32, 1);  // 맨 아래 가로대
      for (const rx of [3, 14, 25]) fr(ctx, '#d0d0e8', x0 + rx, top + barH - 4, 1, 1);
      if (open === 0) {                                                   // 자물쇠: 붉은 눈이 깜빡여요
        fr(ctx, '#07050f', x0 + 11, top + 28, 10, 11); fr(ctx, '#7a1a1a', x0 + 12, top + 29, 8, 9); fr(ctx, '#3a0a0a', x0 + 12, top + 36, 8, 2);
        ctx.globalAlpha = 0.55 + Math.sin(this.t * 3) * 0.35; fr(ctx, '#ff4a3a', x0 + 14, top + 32, 4, 3); fr(ctx, '#ffd0c0', x0 + 15, top + 32, 1, 1); ctx.globalAlpha = 1;
      }
    }
  }

  // 맨 앞쪽: 큰 기둥(지나가며 깊이감) + 앞 안개 + 가장자리 어둠. heroX = 영웅 화면 x (가까우면 기둥이 투명해져요)
  drawFront(ctx, camX, heroX) {
    for (const px of this.fgPillars) {
      const sx = Math.round(px - camX * this.ffg);
      if (sx < -70 || sx > W + 20) continue;
      const near = Math.abs(sx + 28 - heroX) < 70;
      ctx.globalAlpha = near ? 0.16 : 0.72;
      ctx.drawImage(this.pillarCv, sx, VOFF);
    }
    ctx.globalAlpha = 1;
    this.drawFog(ctx, camX, 1.15, FLOOR - 30, 0.1, 14);
    ctx.drawImage(Room.vignette(), 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.drawImage(Room.grade(), 0, 0); ctx.restore();   // 색 보정 (위는 차갑게, 아래는 따뜻하게)
  }
  static grade() {
    const k = W + 'x' + H;
    if (Room._gk !== k) {
      Room._g = Pix.bandGrad(W, H, [[0, [70, 90, 220, 0.5]], [0.55, [120, 110, 170, 0.15]], [1, [255, 150, 70, 0.45]]], 10);
      Room._gk = k;
    }
    return Room._g;
  }
  static vignette() {
    const k = W + 'x' + H;
    if (Room._vk !== k) {
      const V = Pix.cv(W, H), v = V.getContext('2d'), im = v.createImageData(W, H), L = 6, cx = W / 2, cy = H * 0.56, r0 = H * 0.38, r1 = Math.max(W, H) * 0.72;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = clamp((Math.hypot(x - cx, y - cy) - r0) / (r1 - r0), 0, 1), a = d * 0.5 * L, lo = Math.floor(a), lv = lo + (a - lo > Pix.bayer(x, y) ? 1 : 0);
        if (lv <= 0) continue;
        const i = (y * W + x) * 4; im.data[i + 2] = 8; im.data[i + 3] = Math.round(255 * lv / L);
      }
      v.putImageData(im, 0, 0);
      Room._v = V; Room._vk = k;
    }
    return Room._v;
  }

  // 불빛 목록 (화면 좌표)
  lights(camX) {
    const out = [];
    for (const b of this.braziers) {
      const sx = b.x - camX;
      if (sx < -170 || sx > W + 170) continue;
      const fl = 0.85 + Math.sin(this.t * 11 + b.ph) * 0.08 + Math.sin(this.t * 4.3 + b.ph * 2) * 0.07;
      out.push({ x: sx, y: FLOOR - 46 + VOFF, r: 150 * fl, k: 0.95, color: this.pal.glow });
    }
    for (const cd of this.candles) { const sx = cd.x - camX; if (sx > -60 && sx < W + 60) out.push({ x: sx, y: cd.y - 4 + VOFF, r: 44, k: 0.55, color: 'rgba(255,190,100,A)' }); }
    if (this.gate > 0) out.push({ x: this.w - 20 - camX, y: FLOOR - 44 + VOFF, r: 90 * this.gate, k: 0.9, color: this.pal.glow });
    if (this.altar) out.push({ x: this.altar.x - camX, y: FLOOR - 40 + VOFF, r: 140, k: this.altar.used ? 0.3 : 0.6, color: 'rgba(120,200,255,A)' });
    return out;
  }

  // 발 놓이는 바닥 높이(발판 포함): 위에서 떨어질 때만
  surfaceAt(x, prevY, y) {
    if (y >= FLOOR) return FLOOR;
    for (const p of this.platforms) {
      if (x + 5 > p.x && x - 5 < p.x + p.w && prevY <= p.y + 0.01 && y >= p.y) return p.y;
    }
    return null;
  }
}
