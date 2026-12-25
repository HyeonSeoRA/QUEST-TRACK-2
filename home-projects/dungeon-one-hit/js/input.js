/* 키보드 + 게임패드 입력
   - 아주 짧게 눌렀다 떼도 놓치지 않도록, 눌림은 이벤트에서 "래치"로 기억했다가 한 번 계산할 때 꺼내 써요. */
'use strict';
const Input = {
  map: {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['Space', 'ArrowUp', 'KeyW', 'KeyC'],
    attack: ['Mouse0', 'KeyJ'],        // 마우스 왼쪽 클릭 (누르고 있으면 계속)
    dash: ['ShiftLeft', 'ShiftRight'],  // 대쉬 (움직이는 동안 무적)
    skill1: ['Mouse2', 'KeyQ'],        // 스킬 1 (마우스 오른쪽 / Q)
    skill2: ['KeyE', 'KeyL'],          // 스킬 2 (E)
    interact: ['KeyE'],                // 마을에서 말 걸기 (스킬 2 와 같은 키)
    potion: ['KeyR'],                  // 회복약
    confirm: ['Enter', 'Space'],
    pause: ['Escape', 'KeyP'],
    mute: ['KeyM'],
    full: ['KeyF']
  },
  held: {},           // 키 코드 → 눌려 있나
  latch: {},          // 동작 → 방금 눌렸나(이벤트에서 기록)
  latchUp: {},
  down: {}, pressed: {}, released: {},
  padPrev: {},
  mouse: { x: 0, y: 0, active: false },   // 게임 화면 좌표 (도트 단위)
  view: { left: 0, top: 0, k: 1 },        // 화면 → 게임 좌표 변환 (ui.js 가 채워요)
  bot: null, demo: null,          // 시험용: 함수가 들어 있으면 입력을 대신 만들어 줘요

  init() {
    const codeToActions = {};
    for (const a in this.map) for (const c of this.map[a]) (codeToActions[c] = codeToActions[c] || []).push(a);
    this.codeToActions = codeToActions;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (codeToActions[e.code]) e.preventDefault(); return; }
      this.held[e.code] = true;
      const acts = codeToActions[e.code];
      if (acts) { for (const a of acts) this.latch[a] = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      this.held[e.code] = false;
      const acts = codeToActions[e.code];
      if (acts) for (const a of acts) this.latchUp[a] = true;
    });
    window.addEventListener('blur', () => { this.held = {}; });
    // 마우스: 왼쪽 클릭 = 공격, 움직이면 영웅이 마우스 쪽을 봐요
    const setPos = (e) => {
      this.mouse.x = (e.clientX - this.view.left) / this.view.k;
      this.mouse.y = (e.clientY - this.view.top) / this.view.k;
    };
    window.addEventListener('mousemove', (e) => { setPos(e); this.mouse.active = true; });
    window.addEventListener('mousedown', (e) => {
      setPos(e); this.mouse.active = true;
      const code = 'Mouse' + e.button;
      this.held[code] = true;
      const acts = codeToActions[code];
      if (acts) for (const a of acts) this.latch[a] = true;
    });
    window.addEventListener('mouseup', (e) => {
      const code = 'Mouse' + e.button;
      this.held[code] = false;
      const acts = codeToActions[code];
      if (acts) for (const a of acts) this.latchUp[a] = true;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  padState() {
    const out = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      out.left = out.left || ax < -0.4 || b(14);
      out.right = out.right || ax > 0.4 || b(15);
      out.up = out.up || ay < -0.5 || b(12);
      out.down = out.down || ay > 0.5 || b(13);
      out.jump = out.jump || b(0) || b(3);
      out.attack = out.attack || b(2) || b(1) || b(5);
      out.dash = out.dash || b(4) || b(6) || b(7);
      out.confirm = out.confirm || b(0) || b(9);
      out.pause = out.pause || b(9) || b(8);
    }
    return out;
  },

  // 한 번 계산하기 직전에 불러요
  update() {
    const pad = this.padState();
    const prevDown = this.down;
    const down = {}, pressed = {}, released = {};
    for (const a in this.map) {
      let d = !!pad[a];
      for (const c of this.map[a]) if (this.held[c]) d = true;
      down[a] = d;
      pressed[a] = !!this.latch[a] || (!!pad[a] && !this.padPrev[a]);
      released[a] = !!this.latchUp[a] || (!d && !!prevDown[a]);
    }
    if (pad.left || pad.right || pad.jump || pad.attack) this.mouse.active = false;   // 게임패드를 쓰면 마우스 조준을 꺼요
    this.padPrev = pad;
    this.latch = {}; this.latchUp = {};
    // 위쪽 키가 점프도 되니까, 메뉴에서는 confirm 이 따로 있어요
    this.down = down; this.pressed = pressed; this.released = released;
    if (this.bot) this.bot(this);
    if (this.demo) this.demo(this);
  }
};
