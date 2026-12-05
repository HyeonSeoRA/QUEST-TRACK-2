// 진행 감독 — 집·장애물을 순서대로 내보내고, 방해꾼과 별, 돌발 이벤트를 때맞춰 뿌린다
(function () {
  const U = XS.U;
  const THEME_ORDER = ['village', 'forest', 'city', 'harbor', 'mountain', 'pole'];

  XS.Director = function (game) {
    this.game = game;
    const st = this.st = game.stage;
    this.rnd = U.rng(st.id * 1009 + 7);
    this.endless = !!st.endless;
    this.themeIdx = 0;
    this.makeVariants(st.theme);

    this.plan = []; this.idx = 0; this.total = 0;
    if (this.endless) this.extend(12);
    else this.extend(st.houses);
    this.nextAt = 150;            // 다음 것을 내보낼 거리
    this.enemyT = 4.5; this.pickT = 2.2; this.powerT = 16; this.gustT = 7; this.gust = 0;
    this.eventT = U.rand(16, 24); this.event = null; this.eventLeft = 0; this.showerT = 0;
    this.nextTheme = 2600;
  };
  const D = XS.Director.prototype;

  D.makeVariants = function (theme) {
    const r = this.rnd;
    this.theme = theme;
    this.houseDefs = []; this.hazardDefs = []; this.decorDefs = [];
    for (let i = 0; i < 8; i++) this.houseDefs.push(XS.genHouse(r, theme));
    for (let i = 0; i < 3; i++) this.hazardDefs.push(XS.genHazard(r, theme));
    for (let i = 0; i < 6; i++) this.decorDefs.push(XS.genDecor(r, theme));
  };

  // 집 n 채 분량의 계획을 덧붙인다. 가끔 금빛 집과 장난꾸러기 집이 섞인다
  D.extend = function (n) {
    const r = this.rnd, st = this.st;
    const coalRate = st.id === 1 ? 0 : st.id === 2 ? 0.05 : 0.09;
    for (let i = 0; i < n; i++) {
      if (this.plan.length > 2 && r.chance(st.hazard * XS.dif().hazard)) this.plan.push({ kind: 'hazard', gap: r.int(64, 84), v: r.int(0, 2) });
      const v = r.int(0, 7);
      const roll = r();
      const type = this.plan.length < 3 ? 'normal' : roll < 0.09 ? 'gold' : roll < 0.09 + coalRate ? 'coal' : 'normal';
      this.plan.push({ kind: 'house', gap: r.int(st.gap[0], st.gap[1]) - 40, v, type });
    }
    if (!this.endless) {
      this.total = 0;
      for (const p of this.plan) if (p.kind === 'house' && p.type !== 'coal') this.total += p.type === 'gold' ? 1 : this.houseDefs[p.v].wants;
    }
  };

  D.done = function () { return !this.endless && this.idx >= this.plan.length; };
  D.progress = function () {
    if (this.endless) return Math.min(1, this.game.dist / 14000);
    return this.idx / this.plan.length;
  };

  D.update = function (dt) {
    const g = this.game, st = this.st;

    // 집과 장애물
    while (this.idx < this.plan.length && g.dist >= this.nextAt) {
      const it = this.plan[this.idx++];
      let w;
      if (it.kind === 'house') {
        const def = this.houseDefs[it.v], wants = it.type === 'gold' ? 1 : def.wants;
        g.houses.push(new XS.House(g, def, XS.W + 12, wants, it.type));
        if (this.endless && it.type !== 'coal') g.stats.total += wants;
        w = def.w;
      } else {
        const def = this.hazardDefs[it.v];
        g.props.push(new XS.Prop(def, XS.W + 12, true));
        w = def.w;
      }
      const nextGap = this.idx < this.plan.length ? this.plan[this.idx].gap : 60;
      if (nextGap > 46 && Math.random() < 0.7) {         // 사이사이 소품
        const d = U.pick(this.decorDefs);
        g.props.push(new XS.Prop(d, XS.W + 12 + w + U.rand(8, nextGap - d.w - 8), false));
      }
      this.nextAt = g.dist + w + nextGap;
      if (this.endless && this.plan.length - this.idx < 4) this.extend(8);
    }

    // 끝없는 밤: 풍경이 바뀐다
    if (this.endless && g.dist >= this.nextTheme) {
      this.nextTheme += 2600;
      this.themeIdx = (this.themeIdx + 1) % THEME_ORDER.length;
      const th = THEME_ORDER[this.themeIdx];
      this.makeVariants(th);
      g.setTheme(th);
    }

    if (g.phase !== 'run') return;
    const p = this.progress();

    // 방해꾼 (난이도에 따라 간격이 달라진다)
    this.enemyT -= dt;
    if (this.enemyT <= 0 && !this.done()) {
      this.enemyT = U.lerp(st.interval[0], st.interval[1], p) * U.rand(0.75, 1.25) * XS.dif().enemy * (this.event === 'shower' ? 1.6 : 1);
      if (g.enemies.length < 8) this.spawn(U.weighted(st.pool));
    }

    // 별 무리, 가끔 쿠키
    this.pickT -= dt;
    if (this.pickT <= 0) {
      this.pickT = U.rand(3.2, 5.2);
      const y0 = U.rand(52, 150), kind = U.randi(0, 2), n = U.randi(4, 7);
      for (let i = 0; i < n; i++) {
        const y = kind === 0 ? y0 : kind === 1 ? y0 + Math.sin(i / (n - 1) * Math.PI) * -22 : y0 + (i - (n - 1) / 2) * 8;
        g.pickups.push(new XS.Pickup(g, 'star', XS.W + 12 + i * 14, U.clamp(y, 40, 170)));
      }
      if (g.player.hp < g.player.maxHp && Math.random() < 0.45 + 0.12 * XS.upLv('cookie')) g.pickups.push(new XS.Pickup(g, 'cookie', XS.W + 24 + n * 14, U.clamp(y0, 40, 170)));
    }

    // 도움 상자
    this.powerT -= dt;
    if (this.powerT <= 0) {
      this.powerT = U.rand(18, 26);
      g.pickups.push(new XS.Pickup(g, U.pick(['pw_magnet', 'pw_shield', 'pw_triple', 'pw_bomb']), XS.W + 14, U.rand(56, 150)));
    }

    // 돌발 이벤트: 별똥별 소나기 / 눈보라
    if (this.event) {
      this.eventLeft -= dt;
      if (this.event === 'shower') {
        this.showerT -= dt;
        if (this.showerT <= 0) {
          this.showerT = 0.11;
          const x = U.rand(120, XS.W + 40), y = U.rand(36, 168);
          g.pickups.push(new XS.Pickup(g, 'star', x, y));
          for (let i = 0; i < 6; i++) XS.fx.add({ x: x + i * 5, y: y - i * 5, life: 0.25 + i * 0.03, col: i % 2 ? '#ffd44f' : '#fff', kind: 'spark' });
          XS.light(x, y, 22, 22, '#fff0a0', 0.6);
        }
      } else if (this.event === 'blizzard') {
        g.windX = -36; g.weather.wind = 190;
        for (let i = 0; i < 3; i++) XS.fx.add({ x: XS.W + 4, y: U.rand(10, 230), vx: -U.rand(300, 480), vy: U.rand(10, 50), life: 1.5, col: '#ffffff', size: U.chance(0.3) ? 2 : 1 });
      }
      if (this.eventLeft <= 0) {
        if (this.event === 'blizzard') { g.windX = 0; g.weather.wind = 0; }
        this.event = null; this.eventT = U.rand(20, 30);
      }
    } else if (this.gust <= 0) {
      this.eventT -= dt;
      if (this.eventT <= 0 && !this.done()) {
        this.event = st.id === 1 || U.chance(0.55) ? 'shower' : 'blizzard';
        this.eventLeft = this.event === 'shower' ? 6 : 7;
        if (this.event === 'shower') { g.events.push({ banner: ['별똥별 소나기!', '쏟아지는 별을 모으자', '#ffd44f'] }); XS.sfx('miracle'); }
        else { g.events.push({ banner: ['눈보라!', '썰매가 뒤로 밀려요', '#c4ecff'] }); XS.sfx('wind'); }
      }
    }

    // 산바람
    if ((st.wind || (this.endless && this.theme === 'mountain')) && !this.event) {
      if (this.gust > 0) {
        this.gust -= dt;
        g.windX = -68; g.windY = this.gustDir * 26; g.weather.wind = 150;
        if (Math.random() < 0.5) XS.fx.add({ x: XS.W + 4, y: U.rand(20, 200), vx: -U.rand(320, 460), life: 1.4, col: 'rgba(255,255,255,.7)', size: 1 });
        if (this.gust <= 0) { g.windX = 0; g.windY = 0; g.weather.wind = 0; this.gustT = U.rand(6, 9); }
      } else {
        this.gustT -= dt;
        if (this.gustT <= 0) { this.gust = 2.4; this.gustDir = U.chance(0.5) ? 1 : -1; XS.sfx('wind'); XS.fx.text(240, 60, '바람이 분다!', '#c4ecff', 12); }
      }
    }
  };

  D.spawn = function (type) {
    const g = this.game, X = XS.W + 20;
    switch (type) {
      case 'crow': g.spawnEnemy('crow', X, U.rand(44, 168), { dive: U.chance(0.35) }); break;
      case 'crowV': {
        const y = U.rand(64, 150);
        g.spawnEnemy('crow', X, y); g.spawnEnemy('crow', X + 18, y - 16); g.spawnEnemy('crow', X + 18, y + 16);
        break;
      }
      case 'bat': g.spawnEnemy('bat', X, U.rand(44, 168)); if (this.progress() > 0.6 && U.chance(0.4)) g.spawnEnemy('bat', X + 26, U.rand(44, 168)); break;
      case 'snowman': g.spawnEnemy('snowman', X, 0); break;
      case 'cloud': g.spawnEnemy('cloud', X + 10, U.rand(38, 70)); break;
      case 'thief': g.spawnEnemy('thief', X, U.rand(70, 140)); break;
      case 'spirit': g.spawnEnemy('spirit', X, U.rand(60, 150)); break;
      case 'owl': g.spawnEnemy('owl', X, U.rand(80, 130)); break;
      case 'mine': {
        const n = U.randi(1, 2);
        for (let i = 0; i < n; i++) g.spawnEnemy('mine', X + i * 40, U.rand(50, 160));
        break;
      }
      case 'ghost': g.spawnEnemy('ghost', X, U.rand(56, 156)); break;
      case 'drone': g.spawnEnemy('drone', X, U.rand(60, 150)); break;
      case 'rocket': {
        const n = U.randi(2, 3), x0 = U.rand(250, 330);
        for (let i = 0; i < n; i++) g.spawnEnemy('rocket', x0 + i * 46, 0, {});
        break;
      }
    }
  };
})();
