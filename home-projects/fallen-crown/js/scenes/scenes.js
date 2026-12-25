'use strict';
// 화면 바꾸기 (검게 어두워졌다가 밝아져요)
const Scenes = {
  cur: null, fadeA: 0, fadeDir: 0, next: null, nextArgs: null,
  go(sc, args) { if (this.fadeDir === 1) return; this.next = sc; this.nextArgs = args; this.fadeDir = 1; },
  set(sc, args) { this.cur = sc; Input.clearAll(); sc.enter && sc.enter(args || {}); },
  update() {
    if (this.fadeDir === 1) {
      this.fadeA += 0.06;
      if (this.fadeA >= 1) { this.fadeA = 1; this.set(this.next, this.nextArgs); this.fadeDir = -1; }
    } else if (this.fadeDir === -1) {
      this.fadeA -= 0.05;
      if (this.fadeA <= 0) { this.fadeA = 0; this.fadeDir = 0; }
    }
    if (this.cur && this.fadeDir !== 1) this.cur.update();
  },
  draw() {
    if (this.cur) this.cur.draw();
    if (this.fadeA > 0) {
      const u = R.u;
      u.globalAlpha = this.fadeA; u.fillStyle = '#000'; u.fillRect(0, 0, CFG.W, CFG.H); u.globalAlpha = 1;
    }
  },
};

// 세로 메뉴 고르기 (키보드 + 마우스)
const Menu = {
  nav(sel, n, rects) {
    if (Input.pressed('up')) { sel = (sel + n - 1) % n; Snd.ui(); }
    if (Input.pressed('down')) { sel = (sel + 1) % n; Snd.ui(); }
    if (rects && Input.mouse.moved) {
      const m = Input.mouse;
      rects.forEach((r, i) => { if (r && m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h && sel !== i) { sel = i; Snd.ui(); } });
    }
    return sel;
  },
  clicked(rects) {
    if (!Input.mouse.click) return -1;
    const m = Input.mouse;
    return rects.findIndex(r => r && m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h);
  },
  draw(u, items, sel, x, y, o = {}) {
    const gap = o.gap || 16, rects = [];
    items.forEach((it, i) => {
      const on = i === sel;
      const yy = y + i * gap;
      const label = typeof it === 'string' ? it : it.label;
      const dis = it && it.disabled;
      const w = Txt.width(u, label, o.size || 12);
      const xx = o.align === 'center' ? x - w / 2 : x;
      if (on) {
        u.globalAlpha = 0.5; u.fillStyle = '#3a1a1a'; u.fillRect(xx - 10, yy - 2, w + 20, gap - 2); u.globalAlpha = 1;
        PX.poly(u, [xx - 8, yy + 2, xx - 4, yy + 5.5, xx - 8, yy + 9], '#e8b060');
      }
      Txt.draw(u, label, xx, yy, { size: o.size || 12, color: dis ? '#5a5050' : on ? '#ffe8c0' : '#a89888', outline: '#06040a' });
      rects.push({ x: xx - 12, y: yy - 2, w: w + 24, h: gap });
    });
    return rects;
  },
};

// 조작법 창
const Controls = {
  draw(u) {
    const { W, H } = CFG;
    HUD.panel(u, 40, 22, W - 80, H - 44, 0.94);
    Txt.draw(u, '조작법', W / 2, 32, { size: 15, color: '#e8c890', align: 'center' });
    const rows = [
      ['이동', 'A D  /  ← →', '왼쪽 스틱'],
      ['점프', 'Space  /  W', 'A'],
      ['구르기 (무적)', 'Shift  /  L', 'B'],
      ['약공격 (연타)', 'J  /  마우스 왼쪽', 'RB'],
      ['강공격 (누르고 있으면 모으기)', 'K  /  마우스 오른쪽', 'RT'],
      ['방어 · 패링 (누르는 순간)', 'S  /  ↓  /  I', 'LB'],
      ['무기 기술', 'U  /  E', 'LT'],
      ['직업 기술', 'Q  /  C', 'Y'],
      ['물약 마시기', 'R  /  F', 'X'],
      ['일시정지', 'Esc  /  P', 'Start'],
      ['소리 끄기 · 전체 화면', 'M  ·  F4', ''],
    ];
    Txt.draw(u, '키보드', 250, 52, { size: 10, color: '#8a7a6a' });
    Txt.draw(u, '게임패드', 372, 52, { size: 10, color: '#8a7a6a' });
    rows.forEach((r, i) => {
      const y = 66 + i * 15;
      Txt.draw(u, r[0], 58, y, { size: 12, color: '#d8ccb8' });
      Txt.draw(u, r[1], 250, y, { size: 12, color: '#f0d8a0' });
      Txt.draw(u, r[2], 372, y, { size: 12, color: '#a8b8d8' });
    });
    const tips = '구르는 동안은 무적이에요. 기력(초록 막대)이 없으면 아무것도 못 해요. 보스가 반짝이는 공격은 패링할 수 있고, 패링하거나 자세를 무너뜨리면 약공격으로 치명타!';
    Txt.wrap(u, tips, W - 120, 10).forEach((l, i) => Txt.draw(u, l, 58, 250 + i * 12, { size: 10, color: '#b8a898' }));
  },
};
