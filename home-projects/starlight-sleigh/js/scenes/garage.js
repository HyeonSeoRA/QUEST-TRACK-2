// 썰매 차고 — 탈 썰매와 함께 갈 동료를 고른다 (별로 사서 연다)
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let back, from = 'title', col = 0, idx = [0, 0], t = 0, shakeT = 0;

  const lists = () => [XS.data.sleighs, XS.data.pets];
  const owned = id => !!XS.save.data.owned[id];
  const equipped = (c, id) => (c === 0 ? XS.save.data.sleigh : XS.save.data.pet) === id;

  XS.scenes.garage = {
    enter(p) {
      back = new ui.Backdrop('village', 91);
      from = (p && p.from) || 'title'; t = 0;
      idx[0] = Math.max(0, XS.data.sleighs.findIndex(s => s.id === XS.save.data.sleigh));
      idx[1] = Math.max(0, XS.data.pets.findIndex(s => s.id === XS.save.data.pet));
      XS.music.play('tree');
    },

    update(dt) {
      t += dt; if (shakeT > 0) shakeT -= dt;
      back.update(dt, 10);
      if (XS.sm.busy()) return;
      const L = lists(), sv = XS.save.data;
      if (I.pressed('left') || I.pressed('right')) { col = 1 - col; XS.sfx('uiMove'); }
      idx[col] = ui.nav(idx[col], L[col].length);
      if (I.ok()) {
        const it = L[col][idx[col]];
        if (owned(it.id)) {
          if (col === 0) sv.sleigh = it.id; else sv.pet = it.id;
          XS.save.commit(); XS.sfx('uiOk');
        } else if (sv.stars >= it.cost) {
          sv.stars -= it.cost; sv.owned[it.id] = true;
          if (col === 0) sv.sleigh = it.id; else sv.pet = it.id;
          XS.save.commit(); XS.sfx('buy');
        } else { XS.sfx('deny'); shakeT = 0.25; }
      }
      if (I.back()) { XS.sfx('uiBack'); XS.go(from); }
    },

    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.5)';
      g.fillRect(0, 0, XS.W, XS.H);
      // 지금 고른 썰매와 동료를 미리 보기
      const S = XS.data.sleighs[idx[0]], P = XS.data.pets[idx[1]];
      const x = 216, y = 48 + Math.sin(t * 2.4) * 3, bob = Math.round(Math.sin(t * 5) * 1.2);
      XS.px.line(g, x + 12, y - 2 + bob, x + 26, y - 1, '#5a3626');
      XS.spr(g, 'reindeer', Math.floor(t * 12) % 4, x + 15, y - 10);
      XS.spr(g, XS.sleighSpr(S), 0, x - 15, y - 11 + bob);
      XS.light(x + 38, y - 4, 16, 16, '#ff5a4a', 0.7);
      if (P.id !== 'none') XS.spr(g, 'pet_' + P.id, Math.floor(t * 8), x - 36, y - 22 + Math.round(Math.sin(t * 3) * 3));
    },

    drawUI(c) {
      const L = lists(), sv = XS.save.data, heads = ['썰매', '동료'];
      ui.title(c, '썰매 차고', XS.W / 2, 8, 16, '#ffd44f');
      ui.spr(c, 'star', Math.floor(t * 4), XS.W - 70, 12);
      XS.text(c, U.fmt(sv.stars), XS.W - 12, 10, { size: 14, align: 'right', color: '#ffd44f' });

      for (let k = 0; k < 2; k++) {
        const x = 24 + k * 220, w = 212, active = k === col;
        ui.panel(c, x, 72, w, 22 + L[k].length * 17, { edge: active ? 'rgba(255,212,79,.7)' : 'rgba(255,255,255,.16)' });
        XS.text(c, heads[k], x + 10, 76, { size: 12, color: active ? '#ffd44f' : '#8a94c0' });
        L[k].forEach((it, i) => {
          const y = 92 + i * 17, on = active && i === idx[k];
          const ox = on && shakeT > 0 ? Math.round(Math.sin(shakeT * 60) * 2) : 0;
          if (ui.hot(x + 6, y, w - 12, 16)) { col = k; idx[k] = i; }
          ui.item(c, '', x + 6 + ox, y, w - 12, on, { h: 16 });
          const spr = k === 0 ? XS.sleighSpr(it) : 'pet_' + it.id, s = XS.sprites[spr];
          if (k === 0) ui.spr(c, spr, 0, x + 10 + ox, y + 2, { scale: 0.55 });
          else if (it.id !== 'none') ui.spr(c, spr, 0, x + 12 + ox, y + 3);
          XS.text(c, it.name, x + 34 + ox, y + 2, { size: 12, color: on ? '#fff' : i === idx[k] ? '#ffd44f' : '#d8e0ff' });
          const status = equipped(k, it.id) ? '함께하는 중' : owned(it.id) ? '보유' : '별 ' + it.cost;
          XS.text(c, status, x + w - 12 + ox, y + 3, { size: 10, align: 'right', color: equipped(k, it.id) ? '#7ade84' : owned(it.id) ? '#c4ecff' : sv.stars >= it.cost ? '#ffd44f' : '#a07880' });
        });
      }
      const cur = L[col][idx[col]];
      ui.panel(c, 24, 222, 432, 24);
      XS.text(c, cur.desc, XS.W / 2, 229, { size: 10, align: 'center', color: '#fff' });
      ui.hint(c, '←→ 썰매 / 동료    ↑↓ 고르기    Enter 사기 · 태우기    Esc 돌아가기');
    }
  };
})();
