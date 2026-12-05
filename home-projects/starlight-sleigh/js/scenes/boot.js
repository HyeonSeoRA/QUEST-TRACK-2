// 첫 화면 — 아무 키나 누르면 소리가 켜지고 타이틀로 간다 (브라우저는 누르기 전엔 소리를 못 낸다)
(function () {
  let t = 0;
  XS.scenes.boot = {
    enter() { t = 0; XS.post.snow = 0; },
    update(dt) {
      t += dt;
      if (t > 0.4 && XS.input.any && !XS.sm.busy()) {
        XS.audio.init(); XS.audio.resume();
        XS.sfx('uiOk');
        XS.go('title');
      }
    },
    draw(g) {
      g.fillStyle = '#05060f';
      g.fillRect(0, 0, XS.W, XS.H);
      for (let i = 0; i < 40; i++) {
        const x = (i * 97) % XS.W, y = ((i * 61) % 200 + t * (8 + i % 5 * 4)) % XS.H;
        g.fillStyle = i % 3 ? '#c4d2ee' : '#fff';
        g.fillRect(x, Math.round(y), 1, 1);
      }
      XS.spr(g, 'star', Math.floor(t * 4), XS.W / 2 - 4, 92 + Math.round(Math.sin(t * 3) * 2));
    },
    drawUI(c) {
      XS.ui.title(c, '별빛 썰매', XS.W / 2, 110, 24, '#ffd44f');
      if (Math.floor(t * 2) % 2 === 0) XS.text(c, '아무 키나 눌러 시작', XS.W / 2, 160, { size: 12, align: 'center', color: '#fff' });
      XS.text(c, '소리가 나요. 헤드폰이나 스피커를 켜 주세요', XS.W / 2, 240, { size: 10, align: 'center', color: '#8a94c0' });
    }
  };
})();
