// 설정 — 소리 크기, 화면 흔들림, 안내선, 전체 화면, 저장 지우기
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let back, sel = 0, confirmReset = false, msg = '';

  function rows() {
    const s = XS.save.data.settings;
    return [
      { label: '음악 크기', value: s.music, key: 'music' },
      { label: '효과음 크기', value: s.sfx, key: 'sfx' },
      { label: '난이도', choice: true },
      { label: '빛 효과 (번짐·광원)', toggle: 'fx', on: s.fx !== false },
      { label: '시작할 때 전체 화면', toggle: 'autoFull', on: s.autoFull },
      { label: '화면 흔들림', toggle: 'shake', on: s.shake },
      { label: '선물 낙하 안내선', toggle: 'guide', on: s.guide },
      { label: '전체 화면 켜기 / 끄기', act: 'full' },
      { label: confirmReset ? '정말 지울까요? 한 번 더 누르면 지워져요' : '저장 지우기', act: 'reset' },
      { label: '돌아가기', act: 'back' }
    ];
  }

  XS.scenes.settings = {
    enter() { back = new ui.Backdrop('harbor', 71); confirmReset = false; msg = ''; },
    update(dt) {
      back.update(dt, 8);
      if (XS.sm.busy()) return;
      const s = XS.save.data.settings, list = rows(), prev = sel;
      sel = ui.nav(sel, list.length);
      if (sel !== prev) confirmReset = false;
      const r = list[sel];
      const dir = (I.pressed('right') ? 1 : 0) - (I.pressed('left') ? 1 : 0);
      if (r.key && dir) {
        s[r.key] = U.clamp(Math.round((s[r.key] + dir * 0.1) * 10) / 10, 0, 1);
        XS.audio.applyVolumes(); XS.save.commit(); XS.sfx(r.key === 'sfx' ? 'star' : 'uiMove');
      }
      if (r.choice && (dir || I.ok())) { s.diff = (s.diff + (dir || 1) + 3) % 3; XS.save.commit(); XS.sfx('uiOk'); }
      if (r.toggle && (dir || I.ok())) { s[r.toggle] = !s[r.toggle]; XS.save.commit(); XS.sfx('uiOk'); }
      if (r.act && I.ok()) {
        if (r.act === 'full') { XS.toggleFull(); XS.sfx('uiOk'); }
        else if (r.act === 'back') { XS.sfx('uiBack'); XS.go('title'); }
        else if (r.act === 'reset') {
          if (!confirmReset) { confirmReset = true; XS.sfx('deny'); }
          else { XS.save.reset(); confirmReset = false; msg = '저장을 지웠어요'; XS.sfx('uiBack'); }
        }
      }
      if (I.back()) { XS.sfx('uiBack'); XS.go('title'); }
    },
    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.55)';
      g.fillRect(0, 0, XS.W, XS.H);
    },
    drawUI(c) {
      ui.title(c, '설정', XS.W / 2, 8, 20, '#ffd44f');
      const list = rows();
      ui.panel(c, 90, 38, 300, list.length * 19 + 12);
      list.forEach((r, i) => {
        const y = 44 + i * 19, on = i === sel;
        if (ui.hot(98, y, 284, 17)) sel = i;
        ui.item(c, r.label, 98, y, 284, on, { align: 'left', h: 17, selCol: r.act === 'reset' && confirmReset ? '#7a1f38' : null });
        if (r.key) {
          ui.bar(c, 262, y + 6, 80, 6, r.value, '#ffd44f');
          XS.text(c, Math.round(r.value * 100) + '%', 376, y + 4, { size: 10, align: 'right', color: '#fff' });
        }
        if (r.choice) XS.text(c, XS.dif().name, 376, y + 3, { size: 12, align: 'right', color: ['#7ade84', '#ffd44f', '#ff7c8a'][XS.save.data.settings.diff] });
        if (r.toggle) XS.text(c, r.on ? '켜짐' : '꺼짐', 376, y + 3, { size: 12, align: 'right', color: r.on ? '#7ade84' : '#8a94c0' });
      });
      if (msg) XS.text(c, msg, XS.W / 2, 243, { size: 12, align: 'center', color: '#7ade84' });
      ui.hint(c, '↑↓ 고르기    ←→ 바꾸기    Enter 결정    Esc 돌아가기');
    }
  };
})();
