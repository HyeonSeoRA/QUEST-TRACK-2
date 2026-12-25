// 판정: 누른 시각과 노트 시각의 차이로 STELLAR / PERFECT / GREAT / GOOD / MISS 를 정해요.
SP.Judge = class {
  constructor(chart, opts, cb) {
    const cfg = SP.config;
    this.cfg = cfg;
    this.cb = cb;
    this.opts = opts;
    this.notes = chart.notes.map((n) => Object.assign({}, n, { done: false, judged: null }));
    if (opts.mirror) this.notes.forEach((n) => { if (n.lane >= 0) n.lane = 3 - n.lane; });
    this.lanes = [[], [], [], []];
    this.nova = [];
    this.mines = [];
    for (const n of this.notes) {
      if (n.type === 'mine') this.mines.push(n);
      else if (n.type === 'nova') this.nova.push(n);
      else this.lanes[n.lane].push(n);
    }
    this.ptr = [0, 0, 0, 0];
    this.novaPtr = 0;
    this.minePtr = 0;
    this.active = [null, null, null, null]; // 누르고 있는 롱노트
    this.units = chart.units;
    this.sum = 0;           // 점수 합
    this.judgedUnits = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.gauge = 100;
    this.counts = { stellar: 0, perfect: 0, great: 0, good: 0, miss: 0, mine: 0 };
    this.fast = 0; this.slow = 0;
    this.deltas = [];
    this.missMul = cfg.DIFFS[opts.diff].missMul;
    this.failed = false;
    this.lastT = -99;
  }
  get score() { return Math.round(1e6 * this.sum / Math.max(1, this.units)); }
  get acc() { return this.judgedUnits ? (100 * this.sum) / this.judgedUnits : 100; }

  _classify(ad) {
    for (const j of this.cfg.JUDGE) if (ad <= j.win) return j;
    return null;
  }
  _apply(j, note, delta, lane, isTail) {
    this.counts[j.id]++;
    this.sum += j.score;
    this.judgedUnits++;
    let g = j.gauge;
    if (j.id === 'miss') g *= this.missMul;
    this.gauge = Math.min(100, this.gauge + g);
    if (j.id === 'miss') this.combo = 0;
    else { this.combo++; if (this.combo > this.maxCombo) this.maxCombo = this.combo; }
    if (delta != null && j.id !== 'miss' && !isTail) {
      this.deltas.push(delta);
      if (j.id !== 'stellar') { if (delta < 0) this.fast++; else this.slow++; }
    }
    if (this.opts.death && j.id === 'miss') this.gauge = 0;
    if (this.opts.perfectOnly && (j.id === 'great' || j.id === 'good' || j.id === 'miss')) this.gauge = 0;
    if (this.gauge <= 0 && !this.opts.nofail) { this.gauge = 0; this.failed = true; }
    if (this.opts.nofail) this.gauge = Math.max(0, this.gauge);
    this.cb.judge && this.cb.judge(j, note, delta, lane, isTail);
  }

  // 줄을 눌렀을 때
  press(lane, t) {
    if (lane < 0) return this._pressNova(t);
    const list = this.lanes[lane];
    const GOOD = this.cfg.JUDGE[3].win;
    let i = this.ptr[lane];
    while (i < list.length && list[i].done) i++;
    const n = list[i];
    if (!n) return false;
    const delta = t - n.t;
    if (delta < -this.cfg.EARLY_POOR) return false; // 너무 이른 헛치기는 무시
    if (delta < -GOOD) { // 살짝 이르게 쳤다면 그 노트는 MISS (헛치기 방지)
      n.done = true; n.judged = 'miss';
      this._apply(this.cfg.MISS, n, delta, lane);
      if (n.type === 'hold') this._apply(this.cfg.MISS, n, null, lane, true);
      return true;
    }
    if (delta > GOOD) return false;
    // 앞 롱노트가 아직 '누르는 중'으로 남아 있으면 먼저 끝 판정
    if (this.active[lane]) this.release(lane, t);
    const j = this._classify(Math.abs(delta));
    n.done = true; n.judged = j.id;
    this._apply(j, n, delta, lane);
    if (n.type === 'hold') { this.active[lane] = n; n.holding = true; }
    return true;
  }
  _pressNova(t) {
    const GOOD = this.cfg.JUDGE[3].win;
    let i = this.novaPtr;
    while (i < this.nova.length && this.nova[i].done) i++;
    const n = this.nova[i];
    if (!n) return false;
    const delta = t - n.t;
    if (delta < -GOOD || delta > GOOD) return false;
    const j = this._classify(Math.abs(delta));
    n.done = true; n.judged = j.id;
    this._apply(j, n, delta, -1);
    return true;
  }
  release(lane, t) {
    const n = this.active[lane];
    if (!n) return;
    this.active[lane] = null;
    n.holding = false;
    if (t >= n.end - this.cfg.HOLD_RELEASE_GRACE) this._apply(this.cfg.JUDGE[0], n, null, lane, true);
    else { n.dropped = true; this._apply(this.cfg.MISS, n, null, lane, true); }
  }

  // 매 프레임: 놓친 노트 처리, 롱노트 끝, 지뢰
  update(t, held) {
    const GOOD = this.cfg.JUDGE[3].win;
    for (let l = 0; l < 4; l++) {
      const list = this.lanes[l];
      let i = this.ptr[l];
      while (i < list.length && (list[i].done || t - list[i].t > GOOD)) {
        const n = list[i];
        if (!n.done) {
          n.done = true; n.judged = 'miss';
          this._apply(this.cfg.MISS, n, null, l);
          if (n.type === 'hold') { n.dropped = true; this._apply(this.cfg.MISS, n, null, l, true); }
        }
        i++;
      }
      this.ptr[l] = i;
      const a = this.active[l];
      if (a && t >= a.end) {
        this.active[l] = null; a.holding = false; a.finished = true;
        this._apply(this.cfg.JUDGE[0], a, null, l, true);
      }
    }
    while (this.novaPtr < this.nova.length && (this.nova[this.novaPtr].done || t - this.nova[this.novaPtr].t > GOOD)) {
      const n = this.nova[this.novaPtr];
      if (!n.done) { n.done = true; n.judged = 'miss'; this._apply(this.cfg.MISS, n, null, -1); }
      this.novaPtr++;
    }
    // 지뢰: 지나가는 순간 그 줄을 누르고 있으면 폭발
    while (this.minePtr < this.mines.length && this.mines[this.minePtr].t <= t) {
      const m = this.mines[this.minePtr++];
      if (m.t < this.lastT - 0.05) { m.done = true; continue; }
      if (held[m.lane]) {
        m.done = true; m.exploded = true;
        this.counts.mine++;
        this.combo = 0;
        this.gauge = Math.max(0, this.gauge + this.cfg.MINE_GAUGE * this.missMul);
        if (this.opts.death || this.opts.perfectOnly) this.gauge = 0;
        if (this.gauge <= 0 && !this.opts.nofail) this.failed = true;
        this.cb.mine && this.cb.mine(m);
      } else m.done = true;
    }
    this.lastT = t;
  }
  get finished() {
    return this.ptr.every((p, l) => p >= this.lanes[l].length) && this.novaPtr >= this.nova.length && this.active.every((a) => !a);
  }
  // 기록 등급(lamp)
  lamp() {
    if (this.failed) return 1;
    if (this.opts.nofail) return 2;
    const c = this.counts;
    if (c.miss === 0 && c.mine === 0) {
      if (c.perfect === 0 && c.great === 0 && c.good === 0) return 6;
      if (c.great === 0 && c.good === 0) return 5;
      return 4;
    }
    return 3;
  }
};
SP.LAMPS = ['', 'FAILED', 'ASSIST CLEAR', 'CLEAR', 'FULL COMBO', 'ALL PERFECT', 'ALL STELLAR'];
