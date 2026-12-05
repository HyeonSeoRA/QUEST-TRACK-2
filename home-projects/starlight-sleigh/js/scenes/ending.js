// 엔딩 — 불 켜진 마을 위로 썰매가 지나가며 이야기가 끝난다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let back, t, houses, span, part = 1;
  const CREDITS = [
    ['별빛 썰매', '#ffd44f', 20], ['STARLIGHT SLEIGH', '#c4ecff', 10], ['', '', 10],
    ['기획 · 감독', '#ffd44f', 10], ['이 작업실의 주인', '#fff', 12], ['', '', 10],
    ['코드 · 도트 그림 · 편곡', '#ffd44f', 10], ['Claude', '#fff', 12], ['', '', 10],
    ['음악 (모두 저작권이 끝난 캐럴)', '#ffd44f', 10],
    ['징글벨 · 덱 더 홀스', '#fff', 10], ['위 위시 유 어 메리 크리스마스', '#fff', 10], ['기쁘다 구주 오셨네 · 고요한 밤', '#fff', 10],
    ['캐럴 오브 더 벨스 · 오 크리스마스 트리', '#fff', 10], ['갓 레스트 예 메리 젠틀맨', '#fff', 10], ['', '', 10],
    ['끝까지 날아 줘서 고마워요', '#ff7c8a', 12], ['메리 크리스마스!', '#ffd44f', 16]
  ];
  const STORY_TIME = 4.2;

  XS.scenes.ending = {
    enter(p) {
      part = (p && p.part) || 1;
      back = new ui.Backdrop(part === 2 ? 'dawn' : 'pole', 81);
      t = 0;
      const rnd = U.rng(9);
      houses = []; let x = 20;
      for (let i = 0; i < 9; i++) { const def = XS.genHouse(rnd, part === 2 ? 'dawn' : 'pole'); houses.push({ def, x }); x += def.w + rnd.int(30, 60); }
      span = x;
      if (part === 2) XS.save.data.seenEnding2 = true; else XS.save.data.seenEnding = true; XS.save.commit();
      XS.music.play('wish');
    },
    update(dt) {
      t += dt * (I.down('drop') ? 3 : 1);
      back.update(dt, 22);
      for (const h of houses) { h.x -= 22 * dt; if (h.x < -60) h.x += span; }
      const lines = XS.data.story[part === 2 ? 'ending2' : 'ending'];
      const total = lines.length * STORY_TIME + CREDITS.length * 1.1 + 9;
      if (!XS.sm.busy() && (t > total || I.back())) XS.go('title');
    },
    draw(g) {
      back.bg.draw(g, back.dist, XS.time);
      back.bg.drawGround(g, back.dist);
      const cols = ['#ff5a4a', '#ffd44f', '#7ade84', '#5cc8f2', '#ff58a6'];
      for (const h of houses) {
        const x = Math.round(h.x), top = XS.GROUND + 2 - h.def.h;
        g.drawImage(h.def.lit, x, top);
        h.def.lights.forEach((L, i) => { g.fillStyle = (Math.floor(XS.time * 3) + i) % 3 ? cols[i % 5] : '#3a3050'; g.fillRect(x + L.x, top + L.y, 2, 2); });
      }
      const sx = ((t * 34) % 640) - 80, sy = 96 + Math.sin(t * 0.9) * 14, bob = Math.round(Math.sin(t * 5));
      XS.px.line(g, sx + 12, sy - 2 + bob, sx + 26, sy - 1, '#5a3626');
      XS.spr(g, 'reindeer', Math.floor(t * 12) % 4, sx + 15, sy - 10);
      XS.spr(g, 'sleigh', 0, sx - 15, sy - 11 + bob);
      XS.px.glow(g, sx + 38, sy - 4, 7, '#ff5a4a', 0.24);
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#ffd44f' : '#fff'; g.fillRect(Math.round(sx - 16 - i * 7 - (t * 40 % 7)), Math.round(sy + 8 + Math.sin(i + t * 3) * 3), 1, 1); }
      back.weather.draw(g, 'near');
    },
    drawUI(c) {
      const lines = XS.data.story[part === 2 ? 'ending2' : 'ending'], storyEnd = lines.length * STORY_TIME;
      if (t < storyEnd) {
        const i = Math.floor(t / STORY_TIME), k = (t % STORY_TIME) / STORY_TIME;
        const a = k < 0.15 ? k / 0.15 : k > 0.85 ? (1 - k) / 0.15 : 1;
        c.fillStyle = 'rgba(6,8,30,.5)'; c.fillRect(0, 22, XS.W, 34);
        XS.text(c, lines[i], XS.W / 2, 32, { size: 14, align: 'center', color: '#fff', alpha: a });
      } else {
        const sc = (t - storyEnd) * 22;
        c.fillStyle = 'rgba(6,8,30,.45)'; c.fillRect(110, 0, 260, XS.H);
        CREDITS.forEach((r, i) => {
          const y = XS.H + 10 + i * 22 - sc;
          if (r[0] && y > -20 && y < XS.H + 10) XS.text(c, r[0], XS.W / 2, y, { size: r[2], align: 'center', color: r[1] });
        });
      }
      XS.text(c, 'Space 빨리 넘기기    Esc 건너뛰기', XS.W - 8, XS.H - 12, { size: 8, align: 'right', color: '#8a94c0' });
    }
  };
})();
