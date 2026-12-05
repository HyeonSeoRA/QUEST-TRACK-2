// 보스 4 — 장난감 대장 틱톡: 불꽃 부채, 발밑에서 솟는 폭죽, 드론 부르기
(function () {
  const U = XS.U, px = XS.px, K = '#1a1423';

  function art(g, x, G, t, o) {
    const C = c => (o.flash ? '#ffffff' : c);
    x = Math.round(x);
    const bob = Math.round(Math.sin(t * 3) * 1.5), arm = Math.round(Math.sin(t * 2.4) * 4) + (o.raise ? -16 : 0);
    // 바퀴
    px.rectO(g, x - 24, G - 12, 48, 12, C('#474c62'), C(K));
    for (let i = 0; i < 4; i++) px.ellO(g, x - 18 + i * 12, G - 6, 4, 4, C(i % 2 ? '#7c8498' : '#c8ced8'), C(K));
    // 몸통
    px.rectO(g, x - 21, G - 62 + bob, 42, 50, C('#d83a48'), C(K));
    px.rect(g, x + 13, G - 62 + bob, 8, 50, C('#9c1f38'));
    px.rect(g, x - 21, G - 62 + bob, 42, 3, C('#ff7c8a'));
    px.rectO(g, x - 13, G - 52 + bob, 22, 16, C('#243262'), C(K));          // 가슴 화면
    const blink = Math.floor(t * 4) % 2;
    px.rect(g, x - 10, G - 48 + bob, 6, 3, C(blink ? '#7ade84' : '#35a862'));
    px.rect(g, x - 2, G - 48 + bob, 6, 3, C(blink ? '#ffd44f' : '#dd962a'));
    px.rect(g, x - 10, G - 42 + bob, 14, 2, C('#5cc8f2'));
    for (let i = 0; i < 3; i++) px.ellO(g, x - 12 + i * 10, G - 24 + bob, 2, 2, C('#ffd44f'), C(K));
    // 태엽
    px.rectO(g, x + 22, G - 46 + bob, 8, 4, C('#ffd44f'), C(K));
    px.ellO(g, x + 33, G - 44 + bob, 4, 5 + Math.round(Math.sin(t * 8) * 2), C('#dd962a'), C(K));
    // 팔
    px.rectO(g, x - 34, G - 56 + bob + arm, 12, 8, C('#7c8498'), C(K));
    px.rectO(g, x - 44, G - 54 + bob + arm * 1.3, 10, 12, C('#c8ced8'), C(K));
    px.rect(g, x - 46, G - 50 + bob + arm * 1.3, 3, 4, C('#1a1423'));
    // 머리
    const hy = G - 86 + bob;
    px.rectO(g, x - 15, hy, 30, 22, C('#35a862'), C(K));
    px.rect(g, x + 9, hy, 6, 22, C('#1d6e48'));
    px.rect(g, x - 15, hy, 30, 2, C('#7ade84'));
    px.rectO(g, x - 11, hy + 6, 8, 6, C(o.angry ? '#ff5a3c' : '#ffd44f'), C(K));
    px.rectO(g, x + 1, hy + 6, 8, 6, C(o.angry ? '#ff5a3c' : '#ffd44f'), C(K));
    px.rect(g, x - 9, hy + 8, 3, 3, C(K)); px.rect(g, x + 3, hy + 8, 3, 3, C(K));
    px.rect(g, x - 9, hy + 16, 16, 2, C(K));
    for (let i = 0; i < 4; i++) px.rect(g, x - 7 + i * 4, hy + 16, 1, 2, C('#ffffff'));
    px.rect(g, x - 1, hy - 8, 2, 8, C(K));
    px.ellO(g, x, hy - 10, 3, 3, C(blink ? '#ff5a4a' : '#9c1f38'), C(K));
    if (!o.flash) { XS.light(x, hy - 10, 12, 12, '#ff5a4a', blink ? 0.6 : 0.2); XS.light(x - 2, G - 44 + bob, 18, 14, '#5cc8f2', 0.3); }
  }

  XS.bosses.robot = function (game) {
    const G = XS.GROUND + 2;
    const b = new XS.Boss(game, { name: '장난감 대장 틱톡', hp: 120, x: 560, y: G, homeX: 408, homeY: G, patterns: ['fan', 'rockets', 'drones', 'fan'] });

    b.rects = function () {
      return [
        { x: this.x - 15, y: G - 98, w: 30, h: 24 },     // 머리
        { x: this.x - 22, y: G - 74, w: 44, h: 74 }      // 몸
      ];
    };

    b.think = function () {
      const g = this.game, p = g.player, hard = this.phase2();
      this.raise = false;
      switch (this.state) {
        case 'idle':
          if (this.st > (hard ? 0.8 : 1.2)) this.next();
          break;
        case 'fan':               // 가슴에서 불꽃을 부채꼴로
          if (this.st > 0.5 + this.shots * (hard ? 0.5 : 0.7)) {
            this.shots++;
            this.aimed('spark', this.x - 26, G - 46, hard ? 135 : 112, hard ? 7 : 5, hard ? 1.0 : 0.8);
            XS.sfx('shot');
            if (this.shots >= (hard ? 4 : 3)) this.set('idle');
          }
          break;
        case 'rockets':           // 썰매 발밑에서 폭죽이 솟는다
          this.raise = true;
          if (this.st > 0.4 && !this.shots) {
            this.shots = 1; XS.sfx('warn');
            const n = hard ? 4 : 3;
            for (let i = 0; i < n; i++) g.spawnEnemy('rocket', U.clamp(p.x - 30 + i * 36 + U.rand(-8, 8), 40, 340), 0, {});
          }
          if (this.st > 2.2) this.set('idle');
          break;
        case 'drones':
          this.raise = true;
          if (this.st > 0.4 && !this.shots) {
            this.shots = 1; XS.sfx('warn');
            g.spawnEnemy('drone', XS.W + 20, 70);
            if (hard) g.spawnEnemy('drone', XS.W + 50, 140);
          }
          if (this.st > 1.8) this.set('idle');
          break;
      }
    };

    b.draw = function (g) {
      const shake = this.dying > 0 ? U.rand(-2, 2) : 0;
      art(g, this.x + shake, G, this.t, { flash: this.flash > 0 || (this.dying > 0 && Math.floor(this.t * 20) % 2 === 0), raise: this.raise, angry: this.enraged });
    };
    return b;
  };
})();
