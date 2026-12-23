'use strict';
// 자주 쓰는 계산 도구
const U = (() => {
  const rgbCache = {};
  function rgb(hex) {
    let c = rgbCache[hex];
    if (c) return c;
    let h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    rgbCache[hex] = c;
    return c;
  }
  const hx = v => (v < 16 ? '0' : '') + Math.max(0, Math.min(255, Math.round(v))).toString(16);
  return {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: arr => arr[Math.floor(Math.random() * arr.length)],
    chance: p => Math.random() < p,
    sign: v => (v < 0 ? -1 : 1),
    approach: (v, t, s) => (v < t ? Math.min(v + s, t) : Math.max(v - s, t)),
    dist: (x0, y0, x1, y1) => Math.hypot(x1 - x0, y1 - y0),
    easeOut: t => 1 - (1 - t) * (1 - t),
    easeIn: t => t * t,
    easeInOut: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    deg: d => d * Math.PI / 180,
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    rgb,
    rgba(hex, a) { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; },
    mix(a, b, t) {
      const A = rgb(a), B = rgb(b);
      return '#' + hx(A[0] + (B[0] - A[0]) * t) + hx(A[1] + (B[1] - A[1]) * t) + hx(A[2] + (B[2] - A[2]) * t);
    },
    // 씨앗이 같으면 늘 같은 결과가 나오는 난수 (배경 그림을 매번 같게)
    rng(seed) {
      let s = seed >>> 0;
      const f = () => {
        s += 0x6D2B79F5;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      f.range = (a, b) => a + f() * (b - a);
      f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
      return f;
    },
    fmtTime(frames) {
      const s = Math.floor(frames / 60);
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    },
  };
})();
