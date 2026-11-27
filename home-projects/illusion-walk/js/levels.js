// 레벨 데이터. 좌표는 정수 칸 (x, y=높이, z).
// 레벨은 "걷는 사람" 도우미로 길을 이어 붙이듯 만든다:
//   walk(방향, n)          — 앞으로 n 칸
//   link(옆칸, 시점, t)    — 시점에서 이어져 보이는 "착시 다리" 건너편 칸 (t: 눈 방향으로 밀어낸 칸 수)
//   up/down(방향, n)       — 계단 n 개를 오르거나 내려감
(function (root) {
  const D = [[1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1]];
  const X = [1, 0], Z = [0, 1], MX = [-1, 0], MZ = [0, -1];

  function Level(meta) {
    this.meta = meta; this.tiles = []; this.rotators = []; this.cranks = []; this.keys = new Set();
  }
  Level.prototype.add = function (p, extra) {
    const k = p.join(',');
    if (this.keys.has(k)) throw new Error(`${this.meta.name}: 칸이 겹쳤어요 ${k}`);
    this.keys.add(k);
    this.tiles.push(Object.assign({ p: p.slice(), rot: -1 }, extra || {}));
    return this.tiles.length - 1;
  };
  Level.prototype.rotator = function (px, pz) { this.rotators.push({ pivot: [px, pz] }); return this.rotators.length - 1; };
  Level.prototype.crank = function (rot, tile) { this.cranks.push({ rot, tile }); };
  Level.prototype.walker = function (p, opts) { return new Walker(this, p, opts); };

  function Walker(L, p, opts) { this.L = L; this.p = p.slice(); this.i = L.add(p, opts); this.first = this.i; }
  Walker.prototype.walk = function (d, n, opts) {
    for (let k = 0; k < n; k++) { this.p = [this.p[0] + d[0], this.p[1], this.p[2] + d[1]]; this.i = this.L.add(this.p, opts); }
    return this;
  };
  Walker.prototype.link = function (step, view, t, opts) {
    const s = [step[0], step[1]];
    this.p = [this.p[0] + s[0] + t * D[view][0], this.p[1] + t * D[view][1], this.p[2] + s[1] + t * D[view][2]];
    this.i = this.L.add(this.p, opts); return this;
  };
  Walker.prototype.up = function (d, n, opts) {
    const [x, y, z] = this.p;
    for (let k = 1; k <= n; k++) this.L.add([x + d[0] * k, y + k, z + d[1] * k], Object.assign({ stair: true, dir: d.slice() }, opts));
    this.p = [x + d[0] * (n + 1), y + n, z + d[1] * (n + 1)]; this.i = this.L.add(this.p, opts); return this;
  };
  Walker.prototype.down = function (d, n, opts) {
    const [x, y, z] = this.p;
    for (let k = 1; k <= n; k++) this.L.add([x + d[0] * k, y - (k - 1), z + d[1] * k], Object.assign({ stair: true, dir: [-d[0], -d[1]] }, opts));
    this.p = [x + d[0] * (n + 1), y - n, z + d[1] * (n + 1)]; this.i = this.L.add(this.p, opts); return this;
  };

  // 완성: 음수 좌표가 없도록 평행이동(착시 규칙은 평행이동해도 그대로)
  function finish(L, start, goal, extra) {
    const mn = [0, 1, 2].map((k) => Math.min(...L.tiles.map((t) => t.p[k])));
    L.tiles.forEach((t) => { t.p = [t.p[0] - mn[0], t.p[1] - mn[1], t.p[2] - mn[2]]; });
    L.rotators.forEach((r) => { r.pivot = [r.pivot[0] - mn[0], r.pivot[1] - mn[2]]; });
    return Object.assign({ tiles: L.tiles, rotators: L.rotators, cranks: L.cranks, start, goal }, L.meta, extra || {});
  }

  const Logic_rot = (x, z, k) => { let o = [x, z]; for (let n = 0; n < k; n++) o = [o[1], -o[0]]; return o; };
  const levels = [];
  const mk = (meta) => new Level(meta);

  // ───────── 1장 · 황혼의 길 : 착시 다리 ─────────
  { // 1. 한 번만 이으면 되는 튜토리얼
    const L = mk({ name: '첫 번째 다리', chapter: 0, startView: 1, hint: '화면을 좌우로 끌어서 돌려 보세요. 떨어진 길이 딱 이어지는 각도가 있어요.' });
    const a = L.walker([0, 0, 0]).walk(X, 2).link(X, 0, 1).walk(Z, 2);
    levels.push(finish(L, a.first, a.i));
  }
  { // 2. 다리 두 개, 중간에 다시 돌려야 함
    const L = mk({ name: '돌고 돌아', chapter: 0, startView: 2, hint: '다리를 하나 건넌 뒤, 다른 방향으로 한 번 더 돌려야 해요.' });
    const a = L.walker([0, 0, 0]).walk(X, 2).link(X, 0, 1).walk(Z, 2).link(Z, 1, 2).walk(X, 1);
    levels.push(finish(L, a.first, a.i));
  }
  { // 3. 위로도 아래로도 이어지는 다리
    const L = mk({ name: '높이를 속이다', chapter: 0, startView: 0, hint: '다리는 위로도, 아래로도 이어져요. 높이는 눈에 안 보이니까요.' });
    const a = L.walker([0, 4, 0]).walk(X, 2).link(X, 2, -1).walk(Z, 2).link(Z, 3, -2).walk(X, 2).link(X, 0, 2).walk(Z, 1);
    levels.push(finish(L, a.first, a.i));
  }
  { // 4. 네 방향을 모두 쓰는 길
    const L = mk({ name: '네 개의 모서리', chapter: 0, startView: 3, hint: '네 방향 모두에서 한 번씩 길이 열려요. 어느 각도에서 어디가 이어지는지 찾아보세요.' });
    const a = L.walker([0, 0, 0]).walk(X, 1).link(X, 0, 2).walk(Z, 1).link(Z, 1, -2).walk(MX, 1).link(MX, 2, -2).walk(Z, 1).link(Z, 3, 2).walk(X, 1);
    levels.push(finish(L, a.first, a.i));
  }

  // ───────── 2장 · 새벽 바다 : 계단과 높이 ─────────
  { // 5. 계단을 오른 뒤 뒤로 건너는 다리
    const L = mk({ name: '계단 위의 다리', chapter: 1, startView: 3, hint: '계단은 진짜로 오를 수 있어요. 올라간 뒤에는, 눈을 속일 차례예요.' });
    const a = L.walker([0, 0, 0]).walk(X, 2);
    const first = a.first;
    L.walker([2, 0, 1]).walk(Z, 2);                        // 막다른 길 (가지)
    a.up(X, 2).walk(X, 1).link(X, 1, -2).walk(Z, 2);
    levels.push(finish(L, first, a.i));
  }
  { // 6. 계단을 내려가고, 다시 올라가는 길
    const L = mk({ name: '내려오는 길', chapter: 1, startView: 0, hint: '내려가는 계단 끝에서 길이 끊겼다면… 이번엔 어느 쪽에서 볼까요?' });
    const a = L.walker([0, 5, 0]).walk(X, 1).down(X, 2).walk(Z, 2).link(Z, 2, -2).walk(X, 1).up(X, 2).link(X, 1, 1).walk(MZ, 1);
    levels.push(finish(L, a.first, a.i));
  }
  { // 7. 갈림길이 많은 탑
    const L = mk({ name: '얽힌 탑', chapter: 1, startView: 2, hint: '길이 이어져 보이는 곳이 여러 곳이에요. 어디가 진짜 길일까요?' });
    const a = L.walker([0, 0, 0]).walk(Z, 3);
    const first = a.first;
    L.walker([-1, 0, 1]).walk(MX, 2);                      // 막다른 길
    a.link(Z, 0, 1).walk(X, 2).up(X, 2).link(X, 2, -2).walk(Z, 2).down(Z, 2).walk(MX, 1);
    levels.push(finish(L, first, a.i));
  }

  // ───────── 3장 · 별밤의 탑 : 손잡이와 착시 ─────────
  { // 8. 돌리는 다리
    const L = mk({ name: '첫 번째 손잡이', chapter: 2, startView: 2, hint: '금빛 손잡이를 눌러 보세요. 다리가 통째로 1/4바퀴씩 돌아요. (길게 누르면 반대로)' });
    const a = L.walker([0, 0, 0]).walk(X, 2);
    const g = L.rotator(3.5, 0.5);
    L.walker([3, 0, 0], { rot: g }).walk(X, 2, { rot: g });
    L.crank(g, a.first + 1);
    const b = L.walker([3, 0, -3]).walk(X, 1).link(X, 0, -3).walk(MZ, 1);
    levels.push(finish(L, a.first, b.i));
  }
  { // 9. 돌아가는 조각이 착시 다리를 만든다
    const L = mk({ name: '움직이는 다리', chapter: 2, startView: 0, hint: '떠 있는 조각을 돌려 놓으면, 어떤 각도에서 길이 이어질지도 달라져요.' });
    const a = L.walker([0, 0, 0]).walk(X, 2);
    const g = L.rotator(3, 4);
    L.walker([3, -2, 4], { rot: g }).walk(Z, 2, { rot: g });
    L.crank(g, a.first);
    const b = L.walker([7, 4, 5]).walk(Z, 2);
    levels.push(finish(L, a.first, b.i));
  }
  { // 10. 계단, 두 개의 손잡이, 착시 다리가 모두 필요한 마지막 탑
    const L = mk({ name: '마지막 탑', chapter: 2, startView: 0, hint: '지금까지 배운 것을 모두 써야 해요. 계단, 손잡이, 그리고 착시.' });
    const a = L.walker([0, 0, 0]).walk(X, 2).up(X, 2).walk(X, 1);
    const g0 = L.rotator(7.5, 0.5);
    L.walker([7, 2, 0], { rot: g0 }).walk(X, 2, { rot: g0 });
    L.crank(g0, a.first + 1);
    const b = L.walker([7, 2, -3]).walk(MZ, 1).link(MZ, 2, 3);
    const T = b.p, g1 = L.rotator(T[0] + 0.5, T[2] + 0.5);
    L.tiles[b.i].rot = g1;
    L.add([T[0] + 1, T[1], T[2]], { rot: g1 }); L.add([T[0] + 2, T[1], T[2]], { rot: g1 });
    L.crank(g1, b.first);
    const o = Logic_rot(3, 0, 2), G = [T[0] + o[0], T[1], T[2] + o[1]];
    const w = L.walker(G).walk(MX, 2);
    levels.push(finish(L, a.first, w.i));
  }

  const api = { levels, Level, mk, finish, X, Z, MX, MZ, D };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Levels = api;
})(this);
