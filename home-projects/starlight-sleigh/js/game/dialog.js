// 대화 창 — 얼굴 그림과 함께 글자가 한 자씩 나온다
(function () {
  const I = XS.input, ui = XS.ui;

  XS.Dialog = function (lines, onDone) {
    this.lines = lines || [];
    this.onDone = onDone;
    this.i = 0; this.chars = 0; this.t = 0; this.done = !this.lines.length;
    this.talkT = 0;
    if (this.done && onDone) onDone();
  };

  XS.Dialog.prototype.update = function (dt) {
    if (this.done) return;
    this.t += dt;
    const line = this.lines[this.i], len = line.text.length;
    if (this.chars < len) {
      this.chars = Math.min(len, this.chars + dt * 38);
      this.talkT -= dt;
      if (this.talkT <= 0) { this.talkT = 0.06; XS.sfx('talk'); }
    }
    if (I.back()) { this.finish(); return; }            // Esc: 건너뛰기
    if (I.ok()) {
      if (this.chars < len) this.chars = len;
      else {
        this.i++; this.chars = 0;
        XS.sfx('uiMove');
        if (this.i >= this.lines.length) this.finish();
      }
    }
  };

  XS.Dialog.prototype.finish = function () {
    if (this.done) return;
    this.done = true;
    if (this.onDone) this.onDone();
  };

  XS.Dialog.prototype.draw = function (c) {
    if (this.done) return;
    const line = this.lines[this.i];
    const x = 30, y = XS.H - 78, w = XS.W - 60, h = 66;
    const rise = Math.min(1, this.t * 6);
    c.save();
    c.translate(0, (1 - rise) * 20);
    c.globalAlpha = rise;
    ui.panel(c, x, y, w, h, { edge: line.boss ? '#84c8f0' : '#f4e6c0' });
    // 얼굴
    ui.panel(c, x + 7, y + 7, 54, 52, { fill: line.boss ? '#2a2f66' : '#3a2f5e', edge: '#1a1423', dark: '#1a1423', shine: false });
    const s = XS.sprites[line.who];
    if (s) {
      const bob = this.chars < line.text.length ? Math.round(Math.sin(this.t * 18)) : 0;
      ui.spr(c, line.who, 0, x + 7 + (54 - s.w * 2) / 2, y + 7 + (52 - s.h * 2) / 2 + bob, { scale: 2 });
    }
    // 이름표
    const nw = XS.textW(c, line.name, 12) + 14;
    ui.panel(c, x + 68, y - 8, nw, 16, { fill: line.boss ? '#2c80c2' : '#c62f3f', edge: '#f4e6c0', shine: false });
    XS.text(c, line.name, x + 75, y - 6, { size: 12, color: '#fff' });
    // 글
    const shown = line.text.slice(0, Math.floor(this.chars));
    const rows = XS.wrap(c, line.text, w - 84, 12);
    let left = shown.length;
    for (let r = 0; r < rows.length && left > 0; r++) {
      const part = rows[r].slice(0, left);
      XS.text(c, part, x + 70, y + 14 + r * 16, { size: 12, color: '#fff' });
      left -= rows[r].length + 1;
    }
    if (this.chars >= line.text.length && Math.floor(this.t * 3) % 2 === 0) XS.text(c, '▼', x + w - 16, y + h - 15, { size: 10, color: '#ffd44f' });
    XS.text(c, 'Space 다음   Esc 건너뛰기', x + w - 6, y + h + 2, { size: 8, align: 'right', color: '#8a94c0' });
    c.restore();
    c.globalAlpha = 1;
  };
})();
