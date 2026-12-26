'use strict';
// 자동 플레이 봇: 시험(?auto)과 제목 화면 배경 시연에 씀
TD.AutoBot = class {
  constructor(game, opts = {}) {
    this.g = game;
    this.order = opts.order || ['arrow', 'cannon', 'arrow', 'frost', 'tesla', 'cannon', 'arrow', 'tesla', 'frost', 'cannon'];
    this.greed = opts.greed || 1;   // 1보다 작으면 돈을 덜 씀 (약한 봇)
    this.timer = 0;
    this.samples = [];
    game.routes.forEach((R, ri) => { for (let d = 0; d <= R.len; d += 1) this.samples.push(game.posAt(d, ri)); });
  }
  cover(c, r, range) {
    const p = this.g.tileToWorld(c, r);
    let n = 0;
    for (const s of this.samples) if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 <= range * range) n++;
    return n;
  }
  bestSpot(type) {
    const g = this.g, range = TD.TOWERS[type].lv[0].range;
    let best = null, bv = 0;
    for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
      if (!g.canBuild(c, r)) continue;
      let v = this.cover(c, r, range);
      if (type === 'frost' || type === 'cannon') v *= 1.0;
      if (v > bv) { bv = v; best = { c, r }; }
    }
    return best;
  }
  tick(dt) {
    const g = this.g;
    if (g.state !== 'play') return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.5;
    if (g.wave === 0) g.callWave();
    for (let i = 0; i < 4; i++) if (!this.act()) break;
  }
  act() {
    const g = this.g;
    const budget = g.gold * this.greed;
    const want = 3 + g.wave * 0.55;
    const ups = g.towers.filter(t => g.upgradeCost(t) != null)
      .sort((a, b) => a.lvl - b.lvl || TD.TOWERS[b.type].cost - TD.TOWERS[a.type].cost);
    if (g.towers.length < want || !ups.length) {
      const type = this.order[g.towers.length % this.order.length];
      if (budget < TD.TOWERS[type].cost) return false;
      const s = this.bestSpot(type);
      if (!s) return false;
      return !!g.build(type, s.c, s.r);
    }
    const t = ups[0];
    if (budget < g.upgradeCost(t)) return false;
    return g.upgrade(t);
  }
};
