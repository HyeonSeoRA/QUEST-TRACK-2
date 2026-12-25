'use strict';
// 도트 그리기 도구 — 모든 도형을 칸(픽셀) 단위로 딱 떨어지게 그려요 (번짐 없음)
const PX = (() => {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  function set(c, col) { if (col) c.fillStyle = col; }
  return {
    BAYER,
    rect(c, x, y, w, h, col) {
      set(c, col);
      c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    },
    // 1칸(또는 w칸) 굵기의 선
    line(c, x0, y0, x1, y1, col, w = 1) {
      set(c, col);
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      const o = (w - 1) >> 1;
      for (let i = 0; i < 4000; i++) {
        c.fillRect(x0 - o, y0 - o, w, w);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    circle(c, cx, cy, r, col) {
      set(c, col);
      if (r < 0.75) { c.fillRect(Math.floor(cx), Math.floor(cy), 1, 1); return; }
      const y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
      for (let y = y0; y <= y1; y++) {
        const dy = y + 0.5 - cy, v = r * r - dy * dy;
        if (v < 0) continue;
        const w = Math.sqrt(v);
        const a = Math.ceil(cx - w - 0.5), b = Math.ceil(cx + w - 0.5);
        if (b > a) c.fillRect(a, y, b - a, 1);
      }
    },
    ellipse(c, cx, cy, rx, ry, col) {
      set(c, col);
      if (rx < 0.75 || ry < 0.75) { c.fillRect(Math.floor(cx), Math.floor(cy), 1, 1); return; }
      const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
      for (let y = y0; y <= y1; y++) {
        const dy = (y + 0.5 - cy) / ry, v = 1 - dy * dy;
        if (v < 0) continue;
        const w = rx * Math.sqrt(v);
        const a = Math.ceil(cx - w - 0.5), b = Math.ceil(cx + w - 0.5);
        if (b > a) c.fillRect(a, y, b - a, 1);
      }
    },
    ring(c, cx, cy, r, col, th = 1) {
      set(c, col);
      const ri = Math.max(0, r - th);
      const y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
      for (let y = y0; y <= y1; y++) {
        const dy = y + 0.5 - cy, vo = r * r - dy * dy;
        if (vo < 0) continue;
        const wo = Math.sqrt(vo);
        const ao = Math.ceil(cx - wo - 0.5), bo = Math.ceil(cx + wo - 0.5);
        const vi = ri * ri - dy * dy;
        if (vi <= 0) { if (bo > ao) c.fillRect(ao, y, bo - ao, 1); continue; }
        const wi = Math.sqrt(vi);
        const ai = Math.ceil(cx - wi - 0.5), bi = Math.ceil(cx + wi - 0.5);
        if (ai > ao) c.fillRect(ao, y, ai - ao, 1); else c.fillRect(ao, y, 1, 1);
        if (bo > bi) c.fillRect(bi, y, bo - bi, 1); else c.fillRect(bo - 1, y, 1, 1);
      }
    },
    // 다각형 채우기. pts = [x0,y0, x1,y1, ...]
    poly(c, pts, col) {
      set(c, col);
      const n = pts.length >> 1;
      let minY = 1e9, maxY = -1e9;
      for (let i = 1; i < pts.length; i += 2) { if (pts[i] < minY) minY = pts[i]; if (pts[i] > maxY) maxY = pts[i]; }
      const xs = [];
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const yc = y + 0.5;
        xs.length = 0;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const yi = pts[i * 2 + 1], yj = pts[j * 2 + 1];
          if ((yi <= yc && yj > yc) || (yj <= yc && yi > yc)) {
            const xi = pts[i * 2], xj = pts[j * 2];
            xs.push(xi + (yc - yi) / (yj - yi) * (xj - xi));
          }
        }
        if (xs.length < 2) continue;
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const a = Math.ceil(xs[k] - 0.5);
          let b = Math.ceil(xs[k + 1] - 0.5);
          if (b <= a) b = a + 1;
          c.fillRect(a, y, b - a, 1);
        }
      }
    },
    // 끝이 둥근 굵은 막대 (팔다리)
    limb(c, x0, y0, x1, y1, r0, r1, col) {
      set(c, col);
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      PX.poly(c, [x0 + nx * r0, y0 + ny * r0, x1 + nx * r1, y1 + ny * r1, x1 - nx * r1, y1 - ny * r1, x0 - nx * r0, y0 - ny * r0]);
      PX.circle(c, x0, y0, r0);
      PX.circle(c, x1, y1, r1);
    },
    // 칼날 같은 사다리꼴 (시작 굵기 w0, 끝 굵기 w1)
    blade(c, x0, y0, x1, y1, w0, w1, col) {
      set(c, col);
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      PX.poly(c, [x0 + nx * w0, y0 + ny * w0, x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1, x0 - nx * w0, y0 - ny * w0]);
    },
    // 부채꼴 띠 (휘두르기 궤적, 충격파)
    arc(c, cx, cy, r0, r1, a0, a1, col) {
      set(c, col);
      const steps = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r1 / 4));
      const pts = [];
      for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps; pts.push(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
      for (let i = steps; i >= 0; i--) { const a = a0 + (a1 - a0) * i / steps; pts.push(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); }
      PX.poly(c, pts);
    },
    // 바이어 무늬로 점점이 채우기 (도트 그림 특유의 그라데이션)
    dither(c, x, y, w, h, col, level) {
      set(c, col);
      x = Math.round(x); y = Math.round(y);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] < level) c.fillRect(x + i, y + j, 1, 1);
      }
    },
    // 반짝임 (십자 별)
    star(c, x, y, r, col) {
      set(c, col);
      x = Math.round(x); y = Math.round(y);
      c.fillRect(x - r, y, r * 2 + 1, 1);
      c.fillRect(x, y - r, 1, r * 2 + 1);
      if (r >= 3) { c.fillRect(x - 1, y - 1, 3, 3); }
    },
    // 땅에 드리운 부드러운 그림자
    softShadow(c, x, y, rx, a = 0.5) {
      c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(1, 0.2);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill(); c.restore();
    },
    canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; },
  };
})();
