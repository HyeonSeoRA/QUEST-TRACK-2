'use strict';
// =============================================================
//  키보드 + 마우스 입력 (조작은 설정 화면에서 바꿀 수 있고, 이 브라우저에 저장돼요)
//  기본: A 왼쪽 / D 오른쪽 / Space 점프 / 마우스 왼쪽 공격 / 마우스 오른쪽 참격
//        F 패링 / Shift 대시 / R 포션
//  마우스 버튼은 'Mouse0'(왼쪽) 'Mouse1'(휠) 'Mouse2'(오른쪽) 이라는 이름으로 키와 똑같이 다뤄요.
// =============================================================

const Input = (() => {
  const down = new Set();
  const pressed = new Set();   // 이번 프레임에 막 누른 키

  const ACTIONS = ['left', 'right', 'jump', 'attack', 'ranged', 'parry', 'dash', 'heal'];   // 바꿀 수 있는 조작
  const DEFAULTS = {
    left: ['KeyA'], right: ['KeyD'], jump: ['Space'],
    attack: ['Mouse0'], ranged: ['Mouse2'],
    parry: ['KeyF'], dash: ['ShiftLeft', 'ShiftRight'], heal: ['KeyR'],
  };
  const FIXED = { pause: ['Escape', 'KeyP'], confirm: ['Enter'], mute: ['KeyM'] };       // 바꿀 수 없는 조작
  const RESERVED = new Set(['Escape', 'KeyP', 'KeyM', 'Enter']);
  const KEY = 'oathbound-keys';

  let MAP = {};
  let capture = null;          // 다음에 누르는 키를 기다리는 중이면 받을 함수
  let lastMouse = -1e9, mx = 0, my = 0, swallowClick = false;

  function load() {
    MAP = {};
    for (const a of ACTIONS) MAP[a] = DEFAULTS[a].slice();
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s) for (const a of ACTIONS) if (Array.isArray(s[a]) && s[a].length && s[a].every(c => typeof c === 'string' && !RESERVED.has(c))) MAP[a] = s[a].slice();
    } catch (e) { /* 저장된 게 없거나 망가졌으면 기본값 */ }
    for (const a in FIXED) MAP[a] = FIXED[a].slice();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(ACTIONS.map(a => [a, MAP[a]])))); } catch (e) { /* 저장 못 해도 괜찮아요 */ }
  }
  load();

  // 화면에 보여줄 이름
  function codeName(c) {
    if (c.startsWith('Mouse')) return ({ Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB' })[c] || 'MB' + (+c.slice(5) + 1);
    if (c.startsWith('Key')) return c.slice(3);
    if (c.startsWith('Digit')) return c.slice(5);
    if (c.startsWith('Numpad')) return 'Num' + c.slice(6);
    if (c === 'ShiftLeft' || c === 'ShiftRight') return 'Shift';
    if (c === 'ControlLeft' || c === 'ControlRight') return 'Ctrl';
    if (c === 'AltLeft' || c === 'AltRight') return 'Alt';
    if (c.startsWith('Arrow')) return ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[c];
    return c;
  }

  function press(code) {
    if (!down.has(code)) pressed.add(code);
    down.add(code);
  }

  window.addEventListener('keydown', e => {
    if (capture) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      const cb = capture; capture = null;
      cb(e.code === 'Escape' ? null : e.code);
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    press(e.code);
  });
  window.addEventListener('keyup', e => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  window.addEventListener('mousedown', e => {
    mx = e.clientX; my = e.clientY;
    const code = 'Mouse' + e.button;
    if (capture) {
      e.preventDefault(); e.stopImmediatePropagation();
      const cb = capture; capture = null;
      // 왼쪽 버튼은 곧 click 이 이어져서 방금 그 버튼을 또 누르게 되므로 한 번 막아요 (오른쪽·휠은 click 이 없어요)
      if (e.button === 0) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 400); }
      cb(code);
      return;
    }
    if (e.target.closest && e.target.closest('button')) return;                  // 메뉴 버튼을 누른 건 전투 입력이 아니에요
    lastMouse = performance.now();
    press(code);
  });
  window.addEventListener('mouseup', e => down.delete('Mouse' + e.button));
  window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
  window.addEventListener('click', e => { if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  window.addEventListener('contextmenu', e => e.preventDefault());               // 오른쪽 클릭 메뉴가 뜨지 않게

  return {
    ACTIONS,
    held(action) { return MAP[action].some(c => down.has(c)); },
    hit(action) { return MAP[action].some(c => pressed.has(c)); },
    endFrame() { pressed.clear(); },
    clear() { pressed.clear(); down.clear(); },

    // ---- 조작 바꾸기 ----
    label(action) { return [...new Set(MAP[action].map(codeName))].join('/'); },
    // action 에 code 를 정해요. 다른 조작이 쓰던 키면 서로 자리를 바꿔요. { ok, swapped(바뀐 조작 이름) }
    set(action, code) {
      if (RESERVED.has(code)) return { ok: false };
      const prev = MAP[action].slice();
      let swapped = null;
      for (const a of ACTIONS) {
        if (a === action || !MAP[a].includes(code)) continue;
        MAP[a] = MAP[a].filter(c => c !== code);
        if (!MAP[a].length) MAP[a] = prev;
        swapped = a;
      }
      MAP[action] = [code];
      save();
      return { ok: true, swapped };
    },
    reset() {
      try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ }     // 저장된 걸 먼저 지워야 기본값으로 돌아와요
      load();
    },
    capture(cb) { capture = cb; },
    cancelCapture() { capture = null; },
    get capturing() { return !!capture; },

    // ---- 마우스 ----
    mouseRecent() { return performance.now() - lastMouse < 400; },     // 방금 마우스로 눌렀나요?
    cursor() { return { x: mx, y: my }; },
  };
})();
