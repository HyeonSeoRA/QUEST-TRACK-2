'use strict';
// 키보드 · 마우스 · 게임패드 입력을 "행동" 이름으로 바꿔 줘요
const Input = (() => {
  const BINDS = {
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
    jump: ['Space', 'KeyW', 'ArrowUp'],
    light: ['KeyJ'], heavy: ['KeyK'],
    roll: ['ShiftLeft', 'ShiftRight', 'KeyL'],
    guard: ['KeyS', 'ArrowDown', 'KeyI'],
    skill: ['KeyU', 'KeyE'], heal: ['KeyR', 'KeyF'], cls: ['KeyQ', 'KeyC'],
    pause: ['Escape', 'KeyP'],
    confirm: ['Enter', 'Space', 'KeyJ'], back: ['Escape', 'Backspace', 'KeyK'],
    mute: ['KeyM'], full: ['F4'],
  };
  // 게임패드 (Xbox 배치): A 점프, B 구르기, X 물약, Y 직업 기술, LB 방어, RB 약공격, LT 무기 기술, RT 강공격
  const PAD = {
    jump: [0], roll: [1], heal: [2], heavy: [7], cls: [3], guard: [4], light: [5], skill: [6],
    pause: [9], confirm: [0], back: [1], up: [12], down: [13], left: [14], right: [15],
  };
  const keys = new Set();
  const mouseBtn = [false, false, false];
  const act = {};
  Object.keys(BINDS).concat(Object.keys(PAD)).forEach(a => {
    act[a] = { down: false, prev: false, pressed: false, released: false, held: 0, buf: -999 };
  });
  let frame = 0, device = 'kb';
  const mouse = { x: 0, y: 0, moved: false, click: false, active: false };
  const PREVENT = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F4'];

  addEventListener('keydown', e => {
    if (PREVENT.includes(e.code)) e.preventDefault();
    keys.add(e.code); device = 'kb'; Snd.unlock();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouseBtn.fill(false); });

  function attach(canvas) {
    const toLow = e => {
      const r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width * CFG.W;
      mouse.y = (e.clientY - r.top) / r.height * CFG.H;
    };
    canvas.addEventListener('mousemove', e => { toLow(e); mouse.moved = true; mouse.active = true; });
    canvas.addEventListener('mousedown', e => {
      toLow(e); mouseBtn[e.button] = true; Snd.unlock(); device = 'kb';
      if (e.button === 0) mouse.click = true;
      e.preventDefault();
    });
    addEventListener('mouseup', e => { mouseBtn[e.button] = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  function update() {
    frame++;
    let gp = null;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    const ax = gp ? gp.axes[0] || 0 : 0, ay = gp ? gp.axes[1] || 0 : 0;
    for (const a in act) {
      const s = act[a];
      let d = false;
      const b = BINDS[a];
      if (b) for (const k of b) if (keys.has(k)) { d = true; break; }
      if (!d && gp && PAD[a]) for (const i of PAD[a]) {
        const bt = gp.buttons[i];
        if (bt && (bt.pressed || bt.value > 0.5)) { d = true; device = 'pad'; break; }
      }
      if (!d && gp) {
        if ((a === 'left' && ax < -0.45) || (a === 'right' && ax > 0.45) ||
            (a === 'up' && ay < -0.6) || (a === 'down' && ay > 0.6)) { d = true; device = 'pad'; }
      }
      if (!d && Input.virtual[a]) d = true;
      if (!d && a === 'light' && mouseBtn[0] && !Input.menuMode) d = true;
      if (!d && a === 'heavy' && mouseBtn[2] && !Input.menuMode) d = true;
      s.prev = s.down; s.down = d;
      s.pressed = d && !s.prev; s.released = !d && s.prev;
      s.held = d ? s.held + 1 : 0;
      if (s.pressed) s.buf = frame;
    }
  }
  function endFrame() { mouse.click = false; mouse.moved = false; }

  return {
    menuMode: false, virtual: {},
    update, endFrame, attach, mouse,
    down: a => act[a].down,
    pressed: a => act[a].pressed,
    released: a => act[a].released,
    held: a => act[a].held,
    buffered: (a, n = 8) => frame - act[a].buf <= n,
    consume: a => { act[a].buf = -999; act[a].pressed = false; },
    clearAll() { for (const a in act) { act[a].buf = -999; act[a].pressed = false; } },
    device: () => device,
  };
})();
