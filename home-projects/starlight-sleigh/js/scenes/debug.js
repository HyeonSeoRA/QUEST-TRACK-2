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
