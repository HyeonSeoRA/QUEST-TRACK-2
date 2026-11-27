// 규칙 엔진 (화면과 상관없는 순수 계산 — 브라우저와 node 검사 양쪽에서 씀)
//
// ■ 타일: 정수 좌표 p=[x,y,z] 한 칸. 일반 타일은 윗면이 걷는 면(높이 y+1).
//   계단 타일은 같은 칸 안에서 올라가는 방향 dir=[dx,dz] 으로 높이 y → y+1 로 기울어진다.
// ■ 진짜 이웃: 같은 높이에서 붙은 일반 타일, 그리고 높이가 맞는 계단.
// ■ 착시 이웃: 일반 타일 a 의 한 칸 옆 자리와 일반 타일 b 가 "눈 방향" 직선 위에 있으면
//   (b − (a+옆칸) = t·DIRS[v], t≠0 정수) 시점 v 에서는 화면상 딱 이어져 보이므로 건널 수 있다.
// ■ 회전 장치: 같은 장치에 묶인 타일들은 손잡이를 돌릴 때마다 중심점을 기준으로 90° 돈다.
(function (root) {
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIRS = [[1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1]];
  const rot90 = (x, z) => [z, -x];          // three.js 의 rotation.y = +90° 와 같은 방향
  const cyc = (a, b) => { const d = Math.abs(a - b) % 4; return Math.min(d, 4 - d); };

  // 회전 장치 상태 rots 에서 타일마다의 현재 위치
  function positions(level, rots) {
    return level.tiles.map((t) => {
      let x = t.p[0], z = t.p[2], dir = t.dir ? [t.dir[0], t.dir[1]] : null;
      if (t.rot >= 0) {
        const piv = level.rotators[t.rot].pivot;
        let cx = x + 0.5 - piv[0], cz = z + 0.5 - piv[1];
        for (let n = 0; n < rots[t.rot]; n++) {
          [cx, cz] = rot90(cx, cz);
          if (dir) dir = rot90(dir[0], dir[1]);
        }
        x = Math.round(piv[0] + cx - 0.5); z = Math.round(piv[1] + cz - 0.5);
      }
      return { p: [x + 0, t.p[1], z + 0], stair: !!t.stair, dir };
    });
  }

  const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
  const off = (p, d, k, dy) => [p[0] + d[0] * k, p[1] + (dy || 0), p[2] + d[1] * k];

  // 눈에 보이지 않는 연결(진짜 이웃)
  function adj(a, b) {
    if (!a.stair && !b.stair) {
      return a.p[1] === b.p[1] && Math.abs(a.p[0] - b.p[0]) + Math.abs(a.p[2] - b.p[2]) === 1;
    }
    if (a.stair && b.stair) {
      if (a.dir[0] !== b.dir[0] || a.dir[1] !== b.dir[1]) return false;
      return same(b.p, off(a.p, a.dir, 1, 1)) || same(a.p, off(b.p, b.dir, 1, 1));
    }
    const f = a.stair ? b : a, s = a.stair ? a : b;     // f: 일반 타일, s: 계단
    return (same(f.p, off(s.p, s.dir, -1, -1))) || same(f.p, off(s.p, s.dir, 1, 0));
  }

  // 시점 v 에서 a 와 b 가 화면에서 이어져 보이는가
  function linked(a, b, v) {
    if (a.stair || b.stair) return false;
    const d = DIRS[v];
    for (const s of STEPS) {
      const dx = b.p[0] - (a.p[0] + s[0]), dy = b.p[1] - a.p[1], dz = b.p[2] - (a.p[2] + s[1]);
      const t = dx / d[0];
      if (t !== 0 && Number.isInteger(t) && dy / d[1] === t && dz / d[2] === t) return true;
    }
    return false;
  }

  // v: 시점(0~3) 또는 null(착시 없이 진짜 이웃만)
  function neighbors(pos, i, v) {
    const out = [];
    for (let j = 0; j < pos.length; j++) {
      if (j === i) continue;
      if (adj(pos[i], pos[j])) out.push({ to: j, link: false });
      else if (v !== null && linked(pos[i], pos[j], v)) out.push({ to: j, link: true });
    }
    return out;
  }

  function activeLinks(pos, v) {
    const res = [];
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      if (!adj(pos[i], pos[j]) && linked(pos[i], pos[j], v)) res.push([i, j]);
    }
    return res;
  }

  function findPath(pos, from, to, v) {
    const prev = new Map([[from, -1]]), q = [from];
    for (let h = 0; h < q.length; h++) {
      const c = q[h];
      if (c === to) break;
      for (const o of neighbors(pos, c, v)) if (!prev.has(o.to)) { prev.set(o.to, c); q.push(o.to); }
    }
    if (!prev.has(to)) return null;
    const path = [];
    for (let c = to; c !== -1; c = prev.get(c)) path.unshift(c);
    return path;
  }

  // 최소 조작(회전 1/4바퀴 = 1, 손잡이 한 번 = 1, 걷기 = 0)으로 목표에 가는 길.
  // opts.noLink / opts.noCrank 로 "착시/손잡이 없이도 풀리는지" 검사할 수 있다.
  function solve(level, from, opts) {
    opts = opts || {};
    const nr = level.rotators.length, cache = new Map();
    const posOf = (rots) => { const k = rots.join(''); if (!cache.has(k)) cache.set(k, positions(level, rots)); return cache.get(k); };
    const keyOf = (i, v, rots) => i + '|' + v + '|' + rots.join('');
    const dist = new Map(), prev = new Map(), buckets = [];
    const push = (i, v, rots, d, pk, act) => {
      const k = keyOf(i, v, rots);
      if (dist.has(k) && dist.get(k) <= d) return;
      dist.set(k, d); prev.set(k, { pk, act });
      (buckets[d] = buckets[d] || []).push([i, v, rots, k]);
    };
    push(from.tile, from.view, from.rots.slice(), 0, null, null);
    let found = null;
    for (let d = 0; d < buckets.length && !found; d++) {
      const bk = buckets[d];
      while (bk && bk.length && !found) {
        const [i, v, rots, k] = bk.pop();
        if (dist.get(k) !== d) continue;
        if (i === level.goal) { found = k; break; }
        const pos = posOf(rots);
        for (const o of neighbors(pos, i, opts.noLink ? null : v)) push(o.to, v, rots, d, k, { type: 'walk', to: o.to, link: o.link });
        for (let w = 0; w < 4; w++) if (w !== v) push(i, w, rots, d + cyc(v, w), k, { type: 'view', to: w });
        if (!opts.noCrank) {
          for (let g = 0; g < nr; g++) {
            for (const dd of [1, -1]) {
              const r2 = rots.slice(); r2[g] = (r2[g] + dd + 4) % 4;
              push(i, v, r2, d + 1, k, { type: 'crank', g, dir: dd });
            }
          }
        }
      }
    }
    if (!found) return null;
    const actions = [];
    for (let k = found; prev.get(k) && prev.get(k).act; k = prev.get(k).pk) actions.unshift(prev.get(k).act);
    return { cost: dist.get(found), actions };
  }

  const api = { STEPS, DIRS, positions, adj, linked, neighbors, activeLinks, findPath, solve, cyc, rot90 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(this);
