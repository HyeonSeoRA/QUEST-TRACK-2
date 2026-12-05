// 입력 — 키보드, 게임패드, 마우스
(function () {
  const MAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'drop', KeyZ: 'drop', KeyJ: 'drop',
    KeyX: 'shot', KeyK: 'shot',
    ShiftLeft: 'dash', ShiftRight: 'dash',
    KeyC: 'miracle', KeyL: 'miracle',
    KeyE: 'bell', KeyQ: 'bomb', KeyV: 'bomb',
    Enter: 'ok', NumpadEnter: 'ok',
    Escape: 'back', Backspace: 'back',
    KeyP: 'pause', Tab: 'tab', KeyR: 'retry', KeyF: 'full'
  };
  // 게임패드 단추 번호 → 하는 일 (엑스박스 배치 기준)
  const PAD = { 0: ['drop'], 2: ['shot'], 1: ['dash', 'back'], 3: ['bell'], 5: ['bomb'], 4: ['miracle'], 7: ['miracle'], 9: ['pause'], 12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'] };

  const held = {}, padHeld = {}, pressed = {};
  const I = XS.input = {
    any: false, pad: false,
    // 마우스: 도트 화면 좌표(480x270)로 바꾼 위치, 이번 프레임에 움직였는지
    mx: -1, my: -1, mMoved: false,
    _items: 0, _hover: false, itemsLast: 0, hoverLast: false,

    down: a => !!(held[a] || padHeld[a]),
    pressed: a => !!pressed[a],
    ok: () => !!(pressed.ok || pressed.drop),
    back: () => !!pressed.back,
    axisX: () => (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0),
    axisY: () => (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0),
    endFrame() {
      for (const k in pressed) delete pressed[k];
      I.any = false; I.mMoved = false;
      // 이번 프레임에 그려진 메뉴 줄 수와, 마우스가 그중 하나 위에 있었는지 (다음 누르기 판정에 씀)
      I.itemsLast = I._items; I.hoverLast = I._hover;
      I._items = 0; I._hover = false;
    },
    onFirstGesture: null,

    // 게임패드는 매 프레임 직접 읽어야 한다
    poll() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      let gp = null;
      for (const p of pads) if (p && p.connected) { gp = p; break; }
      const now = {};
      if (gp) {
        I.pad = true;
        gp.buttons.forEach((b, i) => { if (b.pressed && PAD[i]) for (const a of PAD[i]) now[a] = true; });
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (ax < -0.45) now.left = true; if (ax > 0.45) now.right = true;
        if (ay < -0.45) now.up = true; if (ay > 0.45) now.down = true;
      }
      for (const a in now) if (!padHeld[a]) { pressed[a] = true; I.any = true; gesture(); }
      for (const a in padHeld) if (!now[a]) delete padHeld[a];
      for (const a in now) padHeld[a] = true;
    }
  };

  // 점검용 자동 조종: 주소 끝에 ?bot=1
  if (/[?&]bot=1/.test(location.search)) {
    I.down = a => a === 'drop' || a === 'shot';
    I.pressed = a => a === 'miracle' || ((a === 'dash' || a === 'bell' || a === 'bomb') && Math.random() < 0.01) || ((a === 'left' || a === 'right') && Math.random() < 0.05);
    I.axisX = () => { const v = Math.sin(XS.time * 0.7); return v > 0.3 ? 1 : v < -0.3 ? -1 : 0; };
    I.axisY = () => (Math.sin(XS.time * 1.3) > 0 ? 1 : -1);
    I.ok = () => Math.random() < 0.2;
  }

  function gesture() {
    if (I.onFirstGesture) { const f = I.onFirstGesture; I.onFirstGesture = null; f(); }
  }

  window.addEventListener('keydown', e => {
    const a = MAP[e.code];
    gesture();
    if (a) {
      if (!e.repeat) { if (!held[a]) pressed[a] = true; held[a] = true; }
      e.preventDefault();
    }
    if (!e.repeat) I.any = true;
  });
  window.addEventListener('keyup', e => {
    const a = MAP[e.code];
    if (a) { held[a] = false; e.preventDefault(); }
  });
  window.addEventListener('blur', () => { for (const k in held) held[k] = false; });

  // ── 마우스 ──
  function place(e) {
    const cv = XS.canvas;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    I.mx = (e.clientX - r.left) / r.width * XS.W;
    I.my = (e.clientY - r.top) / r.height * XS.H;
  }
  window.addEventListener('mousemove', e => { place(e); I.mMoved = true; });
  window.addEventListener('mousedown', e => {
    gesture(); place(e);
    I.any = true;
    if (e.button === 2) { pressed.back = true; return; }        // 오른쪽 단추 = 뒤로
    if (e.button !== 0) return;
    // 메뉴가 떠 있을 때는 메뉴 줄 위에서 눌러야 결정으로 친다 (빈 곳을 눌러 엉뚱한 줄이 눌리지 않게)
    if (I.itemsLast > 0 && !I.hoverLast) return;
    pressed.ok = true;
  });
  window.addEventListener('contextmenu', e => e.preventDefault());
})();
