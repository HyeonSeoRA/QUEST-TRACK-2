// 타이틀 — 눈 내리는 마을 위를 썰매가 날고, 메뉴를 고른다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let back, t, sel, houses, items;

  function buildItems() {
    const endlessOpen = XS.save.stage(3).cleared;
    items = [
      { label: XS.save.hasAny() ? '이어서 하기' : '이야기 시작', go: () => XS.go('map') },
      { label: '난이도   ◀ ' + XS.dif().name + ' ▶', cycle: d => { const s = XS.save.data.settings; s.diff = (s.diff + d + 3) % 3; XS.save.commit(); } },
      { label: '미니게임 · 얼음 골짜기', go: () => XS.go('minigame') },
      { label: endlessOpen ? '끝없는 밤' : '끝없는 밤 (3스테이지를 끝내면 열려요)', disabled: !endlessOpen, go: () => XS.go('play', { stage: 0 }) },
      { label: XS.save.stage(6).cleared ? '보스 러시' : '보스 러시 (1부를 끝내면 열려요)', disabled: !XS.save.stage(6).cleared, go: () => XS.go('play', { stage: -1 }) },
      { label: '썰매와 동료', go: () => XS.go('garage', { from: 'title' }) },
      { label: '상점', go: () => XS.go('shop', { from: 'title' }) },
      { label: '도감', go: () => XS.go('codex') },
      { label: '업적  ' + XS.ach.count() + ' / ' + XS.data.achievements.length, go: () => XS.go('achievements') },
      { label: '설정', go: () => XS.go('settings') }
    ];
  }

  XS.scenes.title = {
    enter() {
      back = new ui.Backdrop('village', 21);
      t = 0; sel = 0;
      const rnd = U.rng(5);
      houses = [];
      let x = 30;
      for (let i = 0; i < 9; i++) {
        const def = XS.genHouse(rnd, 'village');
        houses.push({ def, x, litT: rnd() * 3 });
        x += def.w + rnd.int(34, 70);
      }
      this.span = x;
      buildItems();
      XS.music.play('silent');
    },

    update(dt) {
      t += dt;
      back.update(dt, 16);
      for (const h of houses) { h.x -= 16 * dt; if (h.x < -60) h.x += this.span; }
      if (XS.sm.busy()) return;
      sel = ui.nav(sel, items.length);
      const dir = (I.pressed('right') ? 1 : 0) - (I.pressed('left') ? 1 : 0);
      if (dir && items[sel].cycle) { items[sel].cycle(dir); buildItems(); XS.sfx('uiMove'); }
      if (I.ok()) {
        const it = items[sel];
        if (it.disabled) XS.sfx('deny');
        else if (it.cycle) { it.cycle(1); buildItems(); XS.sfx('uiOk'); }
        else { XS.sfx('uiOk'); it.go(); }
      }
    },

    draw(g) {
      back.bg.draw(g, back.dist, XS.time);
      back.weather.draw(g, 'far');
      back.bg.drawGround(g, back.dist);
      const cols = ['#ff5a4a', '#ffd44f', '#7ade84', '#5cc8f2', '#ff58a6'];
      for (const h of houses) {
        const x = Math.round(h.x), top = XS.GROUND + 2 - h.def.h;
        g.drawImage(h.def.lit, x, top);
        h.def.lights.forEach((L, i) => {
          g.fillStyle = (Math.floor(XS.time * 3) + i) % 3 ? cols[i % 5] : '#3a3050';
          g.fillRect(x + L.x, top + L.y, 2, 2);
        });
      }
      // 하늘을 가로지르는 썰매
      const sx = 310 + Math.sin(t * 0.5) * 50, sy = 150 + Math.sin(t * 1.1) * 8;
      const bob = Math.round(Math.sin(t * 5) * 1.2);
      for (let i = 0; i < 2; i++) XS.fx.add({ x: sx - 14, y: sy + 8, vx: -40 - Math.random() * 30, vy: Math.random() * 12 - 4, life: 0.8, col: U.pick(['#ffd44f', '#fff', '#fff0a0']), kind: Math.random() < 0.3 ? 'spark' : 'px' });
      XS.fx.update(1 / 60, 0);
      XS.fx.draw(g);
      XS.px.line(g, sx + 12, sy - 2 + bob, sx + 26, sy - 1, '#5a3626');
      XS.spr(g, 'reindeer', Math.floor(t * 12) % 4, sx + 15, sy - 10 + Math.round(Math.sin(t * 5 + 1) * 1.5));
      XS.spr(g, 'sleigh', 0, sx - 15, sy - 11 + bob);
      XS.px.glow(g, sx + 38, sy - 4, 6 + Math.sin(t * 7), '#ff5a4a', 0.22);
      back.weather.draw(g, 'near');
    },

    drawUI(c) {
      // 로고
      const ly = 18 + Math.sin(t * 1.5) * 2;
      XS.text(c, 'STARLIGHT SLEIGH', 126, ly - 8, { size: 10, align: 'center', color: '#c4ecff' });
      ui.title(c, '별빛 썰매', 126, ly + 10, 34, '#ffffff', { under: '#9c1f38', out: '#1a1423' });
      XS.text(c, '— 크리스마스이브의 배달 —', 126, ly + 52, { size: 10, align: 'center', color: '#ffd44f' });
      ui.spr(c, 'star', Math.floor(t * 4), 42, ly + 14);
      ui.spr(c, 'star', Math.floor(t * 4 + 1), 202, ly + 20);

      // 메뉴
      const x = 30, w = 196, y0 = 90;
      ui.panel(c, x - 8, y0 - 8, w + 16, items.length * 15 + 12, { fill: 'rgba(12,16,48,.78)' });
      items.forEach((it, i) => { if (ui.hot(x, y0 + i * 15, w, 14)) sel = i; ui.item(c, it.label, x, y0 + i * 15, w, i === sel, { h: 14, color: it.cycle ? ['#7ade84', '#ffd44f', '#ff7c8a'][XS.save.data.settings.diff] : null, disabled: it.disabled, size: it.disabled ? 10 : 12 }); });

      XS.text(c, '별 ' + U.fmt(XS.save.data.stars), XS.W - 10, 8, { size: 12, align: 'right', color: '#ffd44f' });
      ui.spr(c, 'star', 0, XS.W - 22 - XS.textW(c, '별 ' + U.fmt(XS.save.data.stars), 12), 9);
      ui.hint(c, '↑↓ · 마우스 고르기    ←→ 난이도    Enter · 클릭 결정    F 전체 화면');
      XS.text(c, 'v' + XS.VERSION, 6, XS.H - 12, { size: 8, color: '#6a7090' });
    },

    exit() { XS.fx.clear(); }
  };
})();
