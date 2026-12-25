// 모든 모듈이 공유하는 이름 공간과 작은 도구들
window.SP = window.SP || {};

SP.util = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));

  // 같은 씨앗이면 언제나 같은 결과가 나오는 난수 (채보가 매번 똑같도록)
  function rng(seed) {
    let a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
    const next = () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = (n) => Math.floor(next() * n);
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    next.chance = (p) => next() < p;
    next.range = (a, b) => a + (b - a) * next();
    return next;
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
  const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + pad(s % 60, 2); };

  // 이진 탐색: arr[i][key] <= v 인 가장 큰 i
  function lastLE(arr, v, key) {
    let lo = 0, hi = arr.length - 1, ans = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (arr[m][key] <= v) { ans = m; lo = m + 1; } else hi = m - 1;
    }
    return ans;
  }

  return { clamp, lerp, smooth, easeOut, damp, rng, hash, $, $$, el, pad, fmtTime, lastLE };
})();
