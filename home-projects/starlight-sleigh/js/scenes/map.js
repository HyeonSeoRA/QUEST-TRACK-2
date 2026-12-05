// 지도 — 1부와 2부, 여섯 곳씩 길로 이어져 있고 열린 곳을 골라 떠난다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input, px = XS.px;
  let back, sel = 0, t = 0, backPage = -1;
  const ICON = { village: '#c85c40', forest: '#1d6e48', city: '#5c4c80', harbor: '#2c80c2', mountain: '#7c84a4', pole: '#c4ecff', candy: '#ff8cc0', tropic: '#3ca0a4', toy: '#d83a48', desert: '#d8a870', space: '#4c318c', dawn: '#f08460' };

  XS.scenes.map = {
    enter(p) {
      t = 0; backPage = -1;
      const st = XS.data.stages;
      // 처음엔 아직 안 끝낸 가장 앞 스테이지에 서 있는다
      if (p && p.stage > 0) sel = st.findIndex(s => s.id === p.stage);
      else { sel = st.findIndex(s => !XS.save.stage(s.id).cleared); if (sel < 0) sel = st.length - 1; }
      if (sel < 0 || !XS.save.unlocked(st[sel].id)) sel = 0;
      XS.music.play('tree');
    },

    update(dt) {
      t += dt;
      const page = Math.floor(sel / 6);
      if (page !== backPage) { back = new ui.Backdrop(page ? 'space' : 'mountain', 31 + page); backPage = page; }
      back.update(dt, 6);
      if (XS.sm.busy()) return;
      const st = XS.data.stages;
      sel = ui.nav(sel, st.length, true);
      if (I.ok()) {
        if (XS.save.unlocked(st[sel].id)) { XS.sfx('uiOk'); XS.go('play', { stage: st[sel].id }); }
        else XS.sfx('deny');
      }
      if (I.pressed('tab') || I.pressed('down')) { XS.sfx('uiOk'); XS.go('shop', { from: 'map' }); }
      if (I.pressed('up')) { XS.sfx('uiOk'); XS.go('garage', { from: 'map' }); }
      if (I.back()) { XS.sfx('uiBack'); XS.go('title'); }
    },

    draw(g) {
      if (!back) return;
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.45)';
      g.fillRect(0, 0, XS.W, XS.H);
      const page = Math.floor(sel / 6), st = XS.data.stages.slice(page * 6, page * 6 + 6), cur = sel - page * 6;
      // 길 (점선). 지나온 길은 금빛
      for (let i = 0; i < st.length - 1; i++) {
        const a = st[i].map, b = st[i + 1].map, open = XS.save.stage(st[i].id).cleared;
        const n = Math.round(U.dist(a[0], a[1], b[0], b[1]) / 6);
        for (let k = 1; k < n; k++) {
          const x = U.lerp(a[0], b[0], k / n), y = U.lerp(a[1], b[1], k / n) + Math.sin(k / n * Math.PI) * -8;
          const on = open && (Math.floor(t * 6) - k) % 6 === 0;
          px.rect(g, x - 1, y - 1, 2, 2, open ? (on ? '#fff' : '#ffd44f') : '#4a5280');
        }
      }
      st.forEach((s, i) => {
        const [x, y] = s.map, open = XS.save.unlocked(s.id), rec = XS.save.stage(s.id), on = i === cur;
        const med = XS.save.data.medals[s.id] || [];
        if (on) px.glow(g, x, y, 16 + Math.sin(t * 5) * 2, '#ffd44f', 0.14);
        px.ellO(g, x, y, 9, 9, open ? ICON[s.theme] : '#343058', on ? '#ffd44f' : '#1a1423');
        px.ell(g, x - 2, y - 3, 3, 2, open ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.08)');
        if (!open) XS.spr(g, 'lock', 0, x - 4, y - 5);
        else if (s.boss) { px.tri(g, x - 5, y + 3, x + 5, y + 3, x, y - 5, '#1a1423'); px.tri(g, x - 3, y + 2, x + 3, y + 2, x, y - 3, '#ff5a4a'); }
        else XS.spr(g, 'present', i % 4, x - 4, y - 4);
        for (let k = 0; k < 3; k++) {      // 받은 별
          if (k < rec.rank) XS.spr(g, 'star', 0, x - 14 + k * 10, y + 12);
          else if (open) px.rect(g, x - 11 + k * 10, y + 15, 3, 3, '#343058');
        }
        if (open) for (let k = 0; k < 3; k++) px.ellO(g, x - 7 + k * 7, y + 26, 2, 2, med[k] ? '#ff7c8a' : '#343058', '#1a1423');   // 도전 메달
      });
      const c0 = XS.data.stages[sel].map, bob = Math.round(Math.sin(t * 4) * 2);
      XS.spr(g, 'miniSleigh', 0, c0[0] - 4, c0[1] - 20 + bob);
    },

    drawUI(c) {
      const all = XS.data.stages, s = all[sel], open = XS.save.unlocked(s.id), rec = XS.save.stage(s.id), page = Math.floor(sel / 6);
      ui.title(c, XS.data.parts[page], XS.W / 2, 8, 16, '#fff');
      XS.text(c, '별 ' + U.fmt(XS.save.data.stars), XS.W - 10, 10, { size: 12, align: 'right', color: '#ffd44f' });
      XS.text(c, '메달 ' + XS.medalCount() + ' / ' + all.length * 3, 10, 10, { size: 10, color: '#ff7c8a' });
      XS.text(c, '난이도 ' + XS.dif().name, 10, 23, { size: 10, color: ['#7ade84', '#ffd44f', '#ff7c8a'][XS.save.data.settings.diff] });
      all.slice(page * 6, page * 6 + 6).forEach(x => { if (x !== s) XS.text(c, String(x.id), x.map[0], x.map[1] - 26, { size: 10, align: 'center', color: '#8a94c0' }); });
      if (page === 0 && all.length > 6) XS.text(c, '2부 ▶', XS.W - 10, 96, { size: 10, align: 'right', color: XS.save.stage(6).cleared ? '#ffd44f' : '#4a5280' });
      if (page === 1) XS.text(c, '◀ 1부', 10, 96, { size: 10, color: '#ffd44f' });

      all.slice(page * 6, page * 6 + 6).forEach((x, i) => { if (ui.hot(x.map[0] - 13, x.map[1] - 13, 26, 26)) sel = page * 6 + i; });
      ui.panel(c, 40, 204, 400, 50);
      XS.text(c, s.id + '. ' + s.name, 52, 209, { size: 14, color: open ? '#ffd44f' : '#6a7090' });
      XS.text(c, open ? s.sub : '앞 스테이지를 끝내면 열려요', 52, 227, { size: 10, color: '#d8e0ff' });
      if (open) {
        XS.text(c, rec.cleared ? '최고 점수 ' + U.fmt(rec.best) : '아직 가 보지 않은 곳', 428, 209, { size: 10, align: 'right', color: '#c4ecff' });
        XS.text(c, s.boss ? '보스가 기다리는 곳' : '배달 목표 ' + Math.round((s.quota + XS.dif().quota) * 100) + '%', 428, 222, { size: 10, align: 'right', color: s.boss ? '#ff7c8a' : '#aeb8e0' });
        const med = XS.save.data.medals[s.id] || [];
        XS.text(c, XS.medals(s.id).map((m, i) => (med[i] ? '● ' : '○ ') + m.name).join('   '), 52, 240, { size: 10, color: '#ff9cac' });
      }
      XS.text(c, '←→ 고르기   Enter 출발   ↑ 썰매와 동료   ↓ 상점   Esc 타이틀', XS.W / 2, XS.H - 12, { size: 10, align: 'center', color: '#8a94c0' });
    }
  };
})();
