'use strict';
// =============================================================
//  키보드 입력
// =============================================================

const Input = {
  down: {},      // 지금 눌려 있는 키
  pressed: {},   // 이번 프레임에 막 누른 키
  bot: null,     // 자동 조작(시험·배경 화면용)일 때 {x, y, roll}

  init() {
    window.addEventListener('keydown', (e) => {
      const k = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      if (!this.down[k]) this.pressed[k] = true;
      this.down[k] = true;
    });
    window.addEventListener('keyup', (e) => { this.down[e.code] = false; });
    window.addEventListener('blur', () => { this.down = {}; });
  },

  // 이동 방향 (길이 0~1)
  move() {
    if (this.bot) return this.bot;
    let x = 0, y = 0;
    if (this.down.KeyA || this.down.ArrowLeft) x -= 1;
    if (this.down.KeyD || this.down.ArrowRight) x += 1;
    if (this.down.KeyW || this.down.ArrowUp) y -= 1;
    if (this.down.KeyS || this.down.ArrowDown) y += 1;
    const l = Math.hypot(x, y);
    if (l > 0) { x /= l; y /= l; }
    return { x, y };
  },

  rollPressed() {
    if (this.bot) return !!this.bot.roll;
    return !!(this.pressed.Space || this.pressed.ShiftLeft || this.pressed.ShiftRight);
  },

  hit(code) { return !!this.pressed[code]; },
  endFrame() { this.pressed = {}; },
};
