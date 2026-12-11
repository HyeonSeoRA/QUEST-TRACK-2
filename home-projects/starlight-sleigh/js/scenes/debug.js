// 그림 점검용 장면 — 주소 끝에 ?scene=debug 를 붙이면 모든 도트 그림을 한 화면에 늘어놓는다
(function () {
  let defs, t = 0;
  XS.scenes.debug = {
    enter() {
      const rnd = XS.U.rng(3);
      defs = ['village', 'forest', 'city', 'harbor', 'mountain', 'pole'].map(th => ({ h: XS.genHouse(rnd, th), z: XS.genHazard(rnd, th) }));
    },
    update(dt) { t += dt; },
    draw(g) {
      g.fillStyle = '#3a4c94';
      g.fillRect(0, 0, XS.W, XS.H);
      let x = 4, y = 4, rowH = 0;
      for (const name of Object.keys(XS.sprites)) {
        const s = XS.sprites[name];
        for (let f = 0; f < s.frames.length; f++) {
          if (x + s.w > 300) { x = 4; y += rowH + 3; rowH = 0; }
          XS.spr(g, name, f, x, y);
          x += s.w + 3; rowH = Math.max(rowH, s.h);
        }
      }
      XS.bossArt.crowking(g, 350, 40, t, {});
      XS.bossArt.frost(g, 430, 40, t, {});
      XS.bossArt.golem(g, 420, 190, t, {});
      defs.forEach((d, i) => {
        g.drawImage(i % 2 ? d.h.lit : d.h.cv, 4 + i * 54, 268 - d.h.h);
      });
    },
    drawUI() {}
  };
})();

// 커버 이미지용 장면 — 주소 끝에 ?scene=cover 를 붙여서 화면을 찍는다 (&sub=부제 로 아랫줄 글을 바꿀 수 있다)
(function () {
  const U = XS.U, ui = XS.ui;
  let back, houses, t = 0, sub = '';
  XS.scenes.cover = {
    enter() {
      back = new ui.Backdrop('village', 21);
      back.dist = 140;
      t = 3.2;
      sub = XS.query.get('sub') || '얼음 골짜기 질주';
      const rnd = U.rng(12);
      houses = [];
      let x = -10;
      for (let i = 0; i < 10; i++) { const def = XS.genHouse(rnd, 'village'); houses.push({ def, x }); x += def.w + rnd.int(16, 40); }
    },
    update(dt) { back.weather.update(dt, 10); },
    draw(g) {
      back.bg.draw(g, back.dist, t);
      back.weather.draw(g, 'far');
      back.bg.drawGround(g, back.dist);
      const cols = ['#ff5a4a', '#ffd44f', '#7ade84', '#5cc8f2', '#ff58a6'];
      for (const h of houses) {
        const x = Math.round(h.x), top = XS.GROUND + 2 - h.def.h;
        g.drawImage(h.def.lit, x, top);
        h.def.lights.forEach((L, i) => { g.fillStyle = (i + 1) % 3 ? cols[i % 5] : '#3a3050'; g.fillRect(x + L.x, top + L.y, 2, 2); if (i % 2 === 0) XS.light(x + L.x + 1, top + L.y + 1, 5, 5, cols[i % 5], 0.45); });
        XS.light(x + h.def.w / 2, top + h.def.h * 0.62, h.def.w * 0.7, h.def.h * 0.6, '#ffb84a', 0.3);
        XS.light(x + h.def.w / 2, XS.GROUND + 4, h.def.w * 0.95, 8, '#ffb84a', 0.4);
      }
      // 별 길을 따라 날아오르는 썰매
      const sx = 318, sy = 152, ang = -0.3;
      const tail = [];
      for (let i = 0; i < 22; i++) tail.push([sx - 150 + i * 6.5, sy + 62 - Math.pow(i / 21, 1.5) * 56]);
      XS.ribbon(tail, '#ffc860', 5);
      for (let i = 0; i < 7; i++) {
        const px = sx + 62 + i * 15, py = sy - 30 - i * 9 + Math.sin(i * 1.3) * 3;
        if (px < XS.W - 6) { XS.spr(g, 'star', i, px - 4, py - 4); XS.light(px, py, 10, 10, '#ffd44f', 0.45); }
      }
      for (let i = 0; i < 26; i++) XS.fx.add({ x: sx - 20 - i * 5 + U.rand(-3, 3), y: sy + 14 + i * 1.6 + U.rand(-5, 5), life: 0.2, col: U.pick(['#ffd44f', '#fff', '#fff0a0']), kind: i % 3 ? 'px' : 'spark' });
      XS.fx.draw(g); XS.fx.clear();
      XS.px.line(g, sx + 11, sy - 6, sx + 24, sy - 12, '#5a3626');
      XS.drawTilt(g, 'reindeer', 0, sx + 26, sy - 10, ang);
      XS.drawTilt(g, 'sleigh', 0, sx, sy - 1, ang);
      XS.light(sx + 36, sy - 16, 20, 20, '#ff5a4a', 0.85);
      XS.light(sx + 60, sy - 22, 50, 22, '#ff8a6a', 0.14);
      XS.light(sx, sy, 54, 30, '#ffd870', 0.16);
      back.bg.drawFore(g, back.dist);
      back.weather.draw(g, 'near');
    },
    drawUI(c) {
      XS.text(c, 'STARLIGHT SLEIGH', 150, 34, { size: 12, align: 'center', color: '#c4ecff' });
      ui.title(c, '별빛 썰매', 150, 58, 46, '#ffffff', { under: '#9c1f38', out: '#1a1423' });
      XS.text(c, '— ' + sub + ' —', 150, 116, { size: 12, align: 'center', color: '#ffd44f' });
      ui.spr(c, 'star', 0, 34, 70); ui.spr(c, 'star', 2, 258, 78);
    }
  };
})();
