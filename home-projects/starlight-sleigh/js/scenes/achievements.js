// 업적 목록 (두 쪽)
(function () {
  const ui = XS.ui, I = XS.input;
  const PER = 14;
  let back, page = 0;
  XS.scenes.achievements = {
    enter() { back = new ui.Backdrop('forest', 61); page = 0; },
    update(dt) {
      back.update(dt, 8);
      if (XS.sm.busy()) return;
      const pages = Math.ceil(XS.data.achievements.length / PER);
      page = ui.nav(page, pages, true);
      if (I.back() || I.ok()) { XS.sfx('uiBack'); XS.go('title'); }
    },
    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.6)';
      g.fillRect(0, 0, XS.W, XS.H);
    },
    drawUI(c) {
      const all = XS.data.achievements, got = XS.save.data.ach, pages = Math.ceil(all.length / PER);
      ui.title(c, '업적  ' + XS.ach.count() + ' / ' + all.length, XS.W / 2, 8, 16, '#ffd44f');
      all.slice(page * PER, page * PER + PER).forEach((a, i) => {
        const col = i % 2, row = Math.floor(i / 2), x = 14 + col * 228, y = 32 + row * 29, on = !!got[a.id];
        ui.panel(c, x, y, 224, 26, { fill: on ? 'rgba(60,44,20,.9)' : 'rgba(12,16,48,.85)', edge: on ? 'rgba(255,212,79,.8)' : 'rgba(255,255,255,.14)', shine: false });
        c.globalAlpha = on ? 1 : 0.3;
        ui.spr(c, on ? 'star' : 'lock', on ? Math.floor(XS.time * 3 + i) : 0, x + 8, y + 9);
        c.globalAlpha = 1;
        XS.text(c, a.name, x + 24, y + 2, { size: 12, color: on ? '#ffd44f' : '#aeb8e0' });
        XS.text(c, a.desc, x + 24, y + 14, { size: 10, color: on ? '#fff' : '#6a7090' });
      });
      ui.hint(c, '←→ 쪽 넘기기 (' + (page + 1) + ' / ' + pages + ')    Esc 돌아가기');
    }
  };
})();
