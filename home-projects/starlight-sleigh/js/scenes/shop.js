// 상점 — 모은 별로 썰매를 강화한다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let back, sel = 0, from = 'map', t = 0, shakeT = 0;

  XS.scenes.shop = {
    enter(p) {
      back = new ui.Backdrop('pole', 51);
      from = (p && p.from) || 'map'; t = 0;
      XS.music.play('tree');
    },
    update(dt) {
      t += dt; if (shakeT > 0) shakeT -= dt;
      back.update(dt, 8);
      if (XS.sm.busy()) return;
      const ups = XS.data.upgrades, sv = XS.save.data;
      sel = ui.nav(sel, ups.length);
      if (I.ok()) {
        const u = ups[sel], lv = XS.upLv(u.id);
        if (lv >= XS.upMax(u) || sv.stars < u.cost[lv]) { XS.sfx('deny'); shakeT = 0.25; }
        else {
          sv.stars -= u.cost[lv];
          sv.upgrades[u.id] = lv + 1;
          XS.save.commit();
          XS.sfx('buy');
          XS.ach.check(null);
        }
      }
      if (I.back()) { XS.sfx('uiBack'); XS.go(from); }
    },
    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.5)';
      g.fillRect(0, 0, XS.W, XS.H);
    },
    drawUI(c) {
      const ups = XS.data.upgrades, sv = XS.save.data;
      ui.title(c, '요정 공방', XS.W / 2, 6, 18, '#ffd44f');
      ui.spr(c, 'star', Math.floor(t * 4), XS.W - 78, 14);
      XS.text(c, U.fmt(sv.stars), XS.W - 14, 12, { size: 14, align: 'right', color: '#ffd44f' });

      ui.panel(c, 50, 34, 380, ups.length * 19 + 10);
      ups.forEach((u, i) => {
        const y = 39 + i * 19, lv = XS.upLv(u.id), max = XS.upMax(u), on = i === sel;
        const ox = on && shakeT > 0 ? Math.round(Math.sin(shakeT * 60) * 2) : 0;
        if (ui.hot(54, y, 372, 18)) sel = i;
        if (on) { c.fillStyle = 'rgba(198,47,63,.55)'; c.fillRect(54 + ox, y, 372, 18); c.fillStyle = '#ffd44f'; c.fillRect(54 + ox, y, 2, 18); }
        const s = XS.sprites[u.icon];
        ui.spr(c, u.icon, 0, 64 + ox + (14 - s.w) / 2, y + (18 - s.h) / 2);
        XS.text(c, u.name, 86 + ox, y + 3, { size: 12, color: on ? '#fff' : '#d8e0ff' });
        for (let k = 0; k < max; k++) {      // 단계 칸
          c.fillStyle = '#1a1423'; c.fillRect(214 + k * 13 + ox, y + 5, 11, 9);
          c.fillStyle = k < lv ? '#ffd44f' : '#343058'; c.fillRect(215 + k * 13 + ox, y + 6, 9, 7);
        }
        if (lv >= max) XS.text(c, '끝까지 올림', 416 + ox, y + 4, { size: 10, align: 'right', color: '#7ade84' });
        else {
          const can = sv.stars >= u.cost[lv];
          XS.text(c, '별 ' + u.cost[lv], 416 + ox, y + 3, { size: 12, align: 'right', color: can ? '#ffd44f' : '#8a6a70' });
        }
      });
      ui.panel(c, 50, 212, 380, 24, { fill: 'rgba(12,16,48,.85)' });
      XS.text(c, ups[sel].desc, XS.W / 2, 218, { size: 12, align: 'center', color: '#fff' });
      ui.hint(c, '↑↓ 고르기    Enter 강화    Esc 돌아가기');
    }
  };
})();
