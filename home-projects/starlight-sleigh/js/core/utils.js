// 자주 쓰는 계산 도구
(function () {
  const U = XS.U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  U.chance = p => Math.random() < p;
  U.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  U.approach = (v, target, d) => (v < target ? Math.min(v + d, target) : Math.max(v - d, target));

  U.easeOut = t => 1 - (1 - t) * (1 - t);
  U.easeIn = t => t * t;
  U.easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  U.easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // 씨앗이 같으면 늘 같은 순서로 나오는 난수 (스테이지 배치를 매번 같게 하려고 씀)
  U.rng = function (seed) {
    let s = seed >>> 0;
    const f = function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + f() * (b - a);
    f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
    f.pick = arr => arr[Math.floor(f() * arr.length)];
    f.chance = p => f() < p;
    return f;
  };

  // 사각형끼리 겹치는지 (x, y 는 왼쪽 위)
  U.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // 원과 사각형이 겹치는지
  U.circleRect = function (cx, cy, r, b) {
    const nx = U.clamp(cx, b.x, b.x + b.w), ny = U.clamp(cy, b.y, b.y + b.h);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  };

  U.hex = function (h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  U.mix = function (c1, c2, t) {
    const a = U.hex(c1), b = U.hex(c2);
    return 'rgb(' + Math.round(U.lerp(a[0], b[0], t)) + ',' + Math.round(U.lerp(a[1], b[1], t)) + ',' + Math.round(U.lerp(a[2], b[2], t)) + ')';
  };

  U.fmt = n => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // 가중치가 있는 목록에서 하나 고르기: [[값, 가중치], ...]
  U.weighted = function (list, rnd) {
    let total = 0;
    for (const it of list) total += it[1];
    let r = (rnd ? rnd() : Math.random()) * total;
    for (const it of list) { r -= it[1]; if (r <= 0) return it[0]; }
    return list[list.length - 1][0];
  };

  // 죽은 것(dead)을 배열에서 빼기
  U.sweep = function (arr) {
    let j = 0;
    for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i];
    arr.length = j;
  };
})();
