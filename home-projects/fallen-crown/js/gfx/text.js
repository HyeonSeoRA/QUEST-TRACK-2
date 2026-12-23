'use strict';
// 글자 — 갈무리 픽셀 글꼴 (화면 해상도로 그려서 또렷하게)
const Txt = {
  F: { s: 'Galmuri9', m: 'Galmuri11', l: 'Galmuri14' },
  font(size, fam) { return `${size}px "${fam || 'Galmuri11'}", "Malgun Gothic", monospace`; },
  draw(c, s, x, y, o = {}) {
    const size = o.size || 12, fam = o.fam || (size >= 15 ? 'Galmuri14' : size <= 10 ? 'Galmuri9' : 'Galmuri11');
    c.font = Txt.font(size, fam);
    c.textAlign = o.align || 'left';
    c.textBaseline = 'top';
    const a = o.alpha == null ? 1 : o.alpha;
    if (a <= 0) return;
    c.globalAlpha = a;
    if (o.outline) {
      c.fillStyle = o.outline;
      const d = o.od || 1;
      for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, d], [-d, d], [d, -d]]) c.fillText(s, x + dx, y + dy);
    } else if (o.shadow !== false) {
      c.fillStyle = o.shadow || 'rgba(0,0,0,0.85)';
      c.fillText(s, x + 1, y + 1);
    }
    c.fillStyle = o.color || '#e8dcc8';
    c.fillText(s, x, y);
    c.globalAlpha = 1;
  },
  width(c, s, size = 12, fam) {
    c.font = Txt.font(size, fam || (size >= 15 ? 'Galmuri14' : size <= 10 ? 'Galmuri9' : 'Galmuri11'));
    return c.measureText(s).width;
  },
  wrap(c, s, maxW, size = 12) {
    const out = [];
    for (const para of String(s).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (Txt.width(c, t, size) > maxW && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  },
};
