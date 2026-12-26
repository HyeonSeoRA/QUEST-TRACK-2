'use strict';
// 게임 규칙 (화면 없이도 돌아감: 시험 도구에서도 씀)
TD.Game = class {
  constructor(mapIndex) {
    const M = this.map = TD.MAPS[mapIndex];
    this.mapIndex = mapIndex;
    this.gold = M.gold; this.lives = M.lives; this.maxLives = M.lives;
    this.waves = TD.makeWaves(M.waves);
    this.wave = 0;              // 시작한 웨이브 수
    this.time = 0;
    this.enemies = []; this.towers = []; this.shots = []; this.events = [];
    this.spawnQ = [];
    this.countdown = null;      // 다음 웨이브까지 남은 시간 (null = 기다리는 중)
    this.state = 'play';
    this.nextId = 1;
    this.stats = { kills: 0, leaks: 0, built: 0, earned: 0 };
    this.buildGrid();
    this.buildPath();
  }

  // ---------- 좌표 ----------
  tileToWorld(c, r) {
    const S = TD.TILE, M = this.map;
    return { x: (c - (M.cols - 1) / 2) * S, z: (r - (M.rows - 1) / 2) * S };
  }
  worldToTile(x, z) {
    const S = TD.TILE, M = this.map;
    return { c: Math.round(x / S + (M.cols - 1) / 2), r: Math.round(z / S + (M.rows - 1) / 2) };
  }
  inGrid(c, r) { return c >= 0 && r >= 0 && c < this.map.cols && r < this.map.rows; }

  buildGrid() {
    const M = this.map;
    // 0 빈 땅, 1 길, 2 막힘, 3 탑
    this.grid = [];
    this.blockKind = [];
    for (let r = 0; r < M.rows; r++) { this.grid.push(new Array(M.cols).fill(0)); this.blockKind.push(new Array(M.cols).fill(null)); }
    for (const [c0, r0, w, h, kind] of M.block) {
      for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) {
        if (this.inGrid(c, r)) { this.grid[r][c] = 2; this.blockKind[r][c] = kind; }
      }
    }
    const P = this.paths()[0];
    for (const Q of this.paths()) for (let i = 0; i < Q.length - 1; i++) {
      let [c, r] = Q[i]; const [c1, r1] = Q[i + 1];
      const dc = Math.sign(c1 - c), dr = Math.sign(r1 - r);
      while (true) {
        if (this.inGrid(c, r)) { this.grid[r][c] = 1; this.blockKind[r][c] = null; }
        if (c === c1 && r === r1) break;
        c += dc; r += dr;
      }
    }
    // 수정 둘레도 막기
    const [ec, er] = P[P.length - 1];
    for (let r = er - 1; r <= er + 1; r++) for (let c = ec - 1; c <= ec + 1; c++) {
      if (this.inGrid(c, r) && this.grid[r][c] === 0) { this.grid[r][c] = 2; this.blockKind[r][c] = 'keep'; }
    }
  }

  // 길이 하나면 path, 여러 갈래면 paths (모두 같은 수정에서 끝남)
  paths() { return this.map.paths || [this.map.path]; }
  buildPath() {
    this.routes = this.paths().map(P => {
      const pts = P.map(([c, r]) => this.tileToWorld(c, r));
      const segLen = [], cum = [0];
      for (let i = 0; i < pts.length - 1; i++) {
        const L = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
        segLen.push(L); cum.push(cum[i] + L);
      }
      return { pts, segLen, cum, len: cum[cum.length - 1] };
    });
    this.pts = this.routes[0].pts; this.pathLen = this.routes[0].len;
  }
  posAt(d, ri = 0) {
    const R = this.routes[ri];
    d = Math.max(0, Math.min(R.len, d));
    let i = 0;
    while (i < R.segLen.length - 1 && d > R.cum[i + 1]) i++;
    const a = R.pts[i], b = R.pts[i + 1], L = R.segLen[i];
    const t = L ? (d - R.cum[i]) / L : 0;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L };
  }
  left(e) { return this.routes[e.ri].len - e.d; }   // 수정까지 남은 거리

  // ---------- 탑 ----------
  canBuild(c, r) { return this.inGrid(c, r) && this.grid[r][c] === 0; }
  towerAt(c, r) { return this.towers.find(t => t.c === c && t.r === r) || null; }
  build(type, c, r) {
    const T = TD.TOWERS[type];
    if (!this.canBuild(c, r) || this.gold < T.cost || this.state !== 'play') return null;
    this.gold -= T.cost;
    const p = this.tileToWorld(c, r);
    const t = { id: this.nextId++, type, lvl: 0, c, r, x: p.x, z: p.z, cd: 0.2, invested: T.cost, mode: 'first',
                stun: 0, aimX: p.x, aimZ: p.z + 1, fireT: -9, kills: 0, dealt: 0 };
    this.towers.push(t);
    this.grid[r][c] = 3;
    this.stats.built++;
    this.events.push({ k: 'build', t });
    return t;
  }
  upgradeCost(t) { const L = TD.TOWERS[t.type].lv[t.lvl + 1]; return L ? L.up : null; }
  upgrade(t) {
    const cost = this.upgradeCost(t);
    if (cost == null || this.gold < cost || this.state !== 'play') return false;
    this.gold -= cost; t.lvl++; t.invested += cost;
    this.events.push({ k: 'upgrade', t });
    return true;
  }
  sellValue(t) { return Math.floor(t.invested * TD.SELL_RATE); }
  sell(t) {
    if (this.state !== 'play') return;
    this.gold += this.sellValue(t);
    this.towers = this.towers.filter(o => o !== t);
    this.grid[t.r][t.c] = 0;
    this.events.push({ k: 'sell', t });
  }
  stat(t) { return TD.TOWERS[t.type].lv[t.lvl]; }

  // ---------- 웨이브 ----------
  waveInfo(n) { // n: 0부터
    const g = this.waves[n]; if (!g) return null;
    const m = {}; for (const x of g) m[x.type] = (m[x.type] || 0) + x.count;
    return m;
  }
  callWave() {
    if (this.state !== 'play' || this.wave >= this.waves.length) return 0;
    let bonus = 0;
    if (this.countdown !== null && this.countdown > 0) bonus = Math.floor(this.countdown * 2);
    this.gold += bonus;
    this.startWave(bonus);
    return bonus;
  }
  startWave(bonus = 0) {
    const n = this.wave + 1;
    const groups = this.waves[this.wave];
    let t = this.time + 0.5, k = n;
    const NR = this.routes.length;
    for (const g of groups) {
      // 갈래가 여럿이면 번갈아 나온다 (같은 시각에 양쪽 문에서)
      for (let i = 0; i < g.count; i++) {
        const ri = g.type === 'boss' ? 0 : (k++) % NR;
        this.spawnQ.push({ t, type: g.type, wave: n, ri });
        if (ri === NR - 1 || g.type === 'boss') t += g.gap * (NR > 1 ? 1.25 : 1);
      }
      t += 1.2;
    }
    this.spawnQ.sort((a, b) => a.t - b.t);
    this.wave = n;
    this.countdown = null;
    const wg = n > 1 ? TD.waveGold(n) : 0;
    this.gold += wg;
    this.events.push({ k: 'wave', n, bonus, wg, boss: groups.some(g => g.type === 'boss') });
  }

  spawn(type, n, ri = 0) {
    const E = TD.ENEMIES[type];
    const hpMul = this.map.hpMul * (E.boss ? (0.75 + this.waves.length / 40) : TD.hpScale(n));
    const hp = Math.round(E.hp * hpMul);
    const p = this.posAt(0, ri);
    const e = { id: this.nextId++, type, hp, ri, maxHp: hp, speed: E.speed * (0.96 + Math.random() * 0.08), armor: E.armor,
                d: 0, x: p.x, z: p.z, dx: p.dx, dz: p.dz, fly: !!E.fly, alive: true, slowT: 0, slowF: 0,
                gold: Math.max(1, Math.round(E.gold * TD.goldScale(n))), lives: E.lives,
                healCd: 1.5, roarCd: 6, hitT: -9, off: (Math.random() - 0.5) * 0.7, born: this.time };
    this.enemies.push(e);
    this.events.push({ k: 'spawn', e });
    return e;
  }

  // ---------- 매 순간 ----------
  update(dt) {
    if (this.state !== 'play') return;
    this.time += dt;
    if (this.countdown !== null) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.startWave(0);
    }
    while (this.spawnQ.length && this.spawnQ[0].t <= this.time) {
      const s = this.spawnQ.shift();
      this.spawn(s.type, s.wave, s.ri || 0);
    }
    // 다 나왔으면 다음 웨이브 시계 시작
    if (!this.spawnQ.length && this.countdown === null && this.wave > 0 && this.wave < this.waves.length) {
      this.countdown = TD.BREAK;
    }

    for (const e of this.enemies) this.moveEnemy(e, dt);
    for (const t of this.towers) this.runTower(t, dt);
    this.moveShots(dt);

    this.enemies = this.enemies.filter(e => e.alive);
    if (this.lives <= 0) { this.lives = 0; this.state = 'lost'; this.events.push({ k: 'lost' }); return; }
    if (this.wave >= this.waves.length && !this.spawnQ.length && !this.enemies.length) {
      this.state = 'won'; this.events.push({ k: 'won' });
    }
  }

  moveEnemy(e, dt) {
    if (!e.alive) return;
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowF = 0; }
    const sp = e.speed * (1 - e.slowF);
    e.d += sp * dt;
    if (e.d >= this.routes[e.ri].len) {
      e.alive = false;
      this.lives -= e.lives;
      this.stats.leaks++;
      this.events.push({ k: 'leak', e });
      return;
    }
    const p = this.posAt(e.d, e.ri);
    // 길 한가운데에서 살짝 비켜 걷기 (옆 방향)
    e.x = p.x - p.dz * e.off; e.z = p.z + p.dx * e.off; e.dx = p.dx; e.dz = p.dz;
    const E = TD.ENEMIES[e.type];
    if (E.heal) {
      e.healCd -= dt;
      if (e.healCd <= 0) {
        e.healCd = 2.4;
        let any = false;
        for (const o of this.enemies) {
          if (!o.alive || o.hp >= o.maxHp || o.type === 'boss') continue;
          if ((o.x - e.x) ** 2 + (o.z - e.z) ** 2 < 3.6 * 3.6) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.09); any = true; }
        }
        if (any) this.events.push({ k: 'heal', e });
      }
    }
    if (E.boss) {
      e.roarCd -= dt;
      if (e.roarCd <= 0) {
        e.roarCd = 9;
        const hit = [];
        for (const t of this.towers) if ((t.x - e.x) ** 2 + (t.z - e.z) ** 2 < 6.5 * 6.5) { t.stun = 2.6; hit.push(t); }
        this.events.push({ k: 'roar', e, towers: hit });
      }
    }
  }

  inRange(t, e, range) { return (e.x - t.x) ** 2 + (e.z - t.z) ** 2 <= range * range; }
  pick(t, S, T) {
    let best = null, bv = -Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.fly ? !T.air : !T.ground) continue;
      if (!this.inRange(t, e, S.range)) continue;
      let v;
      if (t.mode === 'first') v = -this.left(e);
      else if (t.mode === 'strong') v = e.hp - this.left(e) * 0.01;
      else v = -((e.x - t.x) ** 2 + (e.z - t.z) ** 2);
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }

  hurt(e, dmg, pierce, t) {
    if (!e.alive) return 0;
    const eff = pierce ? dmg : Math.max(dmg * 0.3, dmg - e.armor);
    e.hp -= eff; e.hitT = this.time;
    if (t) t.dealt += eff;
    if (e.hp <= 0) {
      e.alive = false;
      this.gold += e.gold; this.stats.kills++; this.stats.earned += e.gold;
      if (t) t.kills++;
      this.events.push({ k: 'kill', e });
    }
    return eff;
  }

  runTower(t, dt) {
    if (t.stun > 0) { t.stun -= dt; return; }
    t.cd -= dt;
    if (t.cd > 0) return;
    const T = TD.TOWERS[t.type], S = T.lv[t.lvl];
    if (t.type === 'frost') {
      const hits = this.enemies.filter(e => e.alive && this.inRange(t, e, S.range));
      if (!hits.length) return;
      t.cd = S.rate; t.fireT = this.time;
      for (const e of hits) {
        this.hurt(e, S.dmg, false, t);
        const f = e.type === 'boss' ? S.slow * 0.5 : S.slow;   // 거인은 반만 느려짐
        e.slowF = Math.max(e.slowF, f); e.slowT = Math.max(e.slowT, S.slowT);
      }
      this.events.push({ k: 'pulse', t, range: S.range });
      return;
    }
    const e = this.pick(t, S, T);
    if (!e) return;
    t.cd = S.rate; t.fireT = this.time; t.aimX = e.x; t.aimZ = e.z;
    if (t.type === 'arrow') {
      this.shots.push({ id: this.nextId++, kind: 'arrow', x: t.x, y: 2.9 + t.lvl * 0.35, z: t.z, target: e, tx: e.x, ty: 0.6, tz: e.z, dmg: S.dmg, speed: 34, tower: t, alive: true });
      this.events.push({ k: 'shoot', t });
    } else if (t.type === 'cannon') {
      const T0 = 0.85;
      const p = this.posAt(e.d + e.speed * (1 - e.slowF) * T0, e.ri);
      const tx = p.x - p.dz * e.off, tz = p.z + p.dx * e.off;
      t.aimX = tx; t.aimZ = tz;
      this.shots.push({ id: this.nextId++, kind: 'shell', sx: t.x, sy: 2.2 + t.lvl * 0.2, sz: t.z, x: t.x, y: 2.2, z: t.z, tx, tz, t: 0, T: T0,
                        dmg: S.dmg, splash: S.splash, tower: t, alive: true });
      this.events.push({ k: 'shoot', t });
    } else if (t.type === 'tesla') {
      const chain = [e]; let cur = e, dmg = S.dmg;
      const pts = [{ x: t.x, y: 3.4 + t.lvl * 0.35, z: t.z }];
      while (true) {
        pts.push({ x: cur.x, y: cur.fly ? 2.6 : 0.7, z: cur.z });
        this.hurt(cur, dmg, true, t);
        if (chain.length >= S.chain) break;
        let nb = null, nd = 3.8 * 3.8;
        for (const o of this.enemies) {
          if (!o.alive || chain.includes(o)) continue;
          const d2 = (o.x - cur.x) ** 2 + (o.z - cur.z) ** 2;
          if (d2 < nd) { nd = d2; nb = o; }
        }
        if (!nb) break;
        chain.push(nb); cur = nb; dmg *= 0.82;
      }
      this.events.push({ k: 'zap', t, pts });
    }
  }

  moveShots(dt) {
    for (const s of this.shots) {
      if (!s.alive) continue;
      if (s.kind === 'arrow') {
        if (s.target.alive) { s.tx = s.target.x; s.tz = s.target.z; s.ty = s.target.fly ? 2.6 : 0.6; }
        const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z;
        const L = Math.hypot(dx, dy, dz), step = s.speed * dt;
        if (L <= step + 0.15) {
          s.alive = false;
          if (s.target.alive) { this.hurt(s.target, s.dmg, false, s.tower); this.events.push({ k: 'hit', x: s.tx, y: s.ty, z: s.tz }); }
        } else { s.x += dx / L * step; s.y += dy / L * step; s.z += dz / L * step; s.vx = dx / L; s.vy = dy / L; s.vz = dz / L; }
      } else if (s.kind === 'shell') {
        s.t += dt;
        const k = Math.min(1, s.t / s.T);
        s.x = s.sx + (s.tx - s.sx) * k; s.z = s.sz + (s.tz - s.sz) * k;
        s.y = s.sy * (1 - k) + 4.5 * 4 * k * (1 - k) * 0.6 + 0.0;
        if (k >= 1) {
          s.alive = false;
          for (const e of this.enemies) {
            if (!e.alive || e.fly) continue;
            const d = Math.hypot(e.x - s.tx, e.z - s.tz);
            if (d <= s.splash) this.hurt(e, s.dmg * (1 - 0.5 * d / s.splash), false, s.tower);
          }
          this.events.push({ k: 'boom', x: s.tx, z: s.tz, r: s.splash });
        }
      }
    }
    this.shots = this.shots.filter(s => s.alive);
  }

  stars() {
    if (this.state !== 'won') return 0;
    return this.lives >= this.maxLives * 0.9 ? 3 : this.lives >= this.maxLives * 0.5 ? 2 : 1;
  }
};
