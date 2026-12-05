// 장면 관리 — 장면을 바꿀 때 화면이 어두워졌다 밝아진다
(function () {
  const FADE = 0.3;
  const M = XS.sm = {
    cur: null, curName: '',
    pending: null,
    fade: 1,          // 1 = 완전히 어두움, 0 = 다 보임
    dir: -1,          // -1 밝아지는 중, +1 어두워지는 중
    busy() { return !!M.pending; },

    go(name, params, instant) {
      if (M.pending) return;
      if (!XS.scenes[name]) throw new Error('없는 장면: ' + name);
      M.pending = { name, params: params || {} };
      if (instant || !M.cur) { M.fade = 1; M._swap(); } else { M.dir = 1; }
    },

    _swap() {
      if (M.cur && M.cur.exit) M.cur.exit();
      const p = M.pending;
      M.pending = null;
      M.cur = XS.scenes[p.name];
      M.curName = p.name;
      if (M.cur.enter) M.cur.enter(p.params);
      M.dir = -1;
    },

    update(dt) {
      if (M.dir > 0) {
        M.fade += dt / FADE;
        if (M.fade >= 1) { M.fade = 1; M._swap(); }
      } else if (M.fade > 0) {
        M.fade = Math.max(0, M.fade - dt / FADE);
      }
      if (M.cur && M.cur.update) M.cur.update(dt);
    },

    draw(g) { if (M.cur && M.cur.draw) M.cur.draw(g); },
    drawUI(c) {
      if (M.cur && M.cur.drawUI) M.cur.drawUI(c);
      if (M.fade > 0) {
        c.globalAlpha = Math.min(1, M.fade);
        c.fillStyle = '#05060f';
        c.fillRect(0, 0, XS.W, XS.H);
        c.globalAlpha = 1;
      }
    }
  };
  XS.go = M.go;
})();
