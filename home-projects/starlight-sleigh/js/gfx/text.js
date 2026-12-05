// 글자 그리기 — 글자는 또렷하게 보이도록 큰 해상도 쪽(UI 층)에 그린다
(function () {
  const BACKUP = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif";
  XS.font = {
    main: "'Galmuri11'," + BACKUP,
    small: "'Galmuri9'," + BACKUP,
    big: "'Galmuri14','Galmuri11'," + BACKUP
  };

  function setFont(c, size, bold) {
    if (size < 10) size = 10;      // 한글은 10보다 작으면 읽기 어렵다
    const fam = size <= 10 ? XS.font.small : size >= 15 ? XS.font.big : XS.font.main;
    c.font = (bold ? 'bold ' : '') + size + 'px ' + fam;
  }

  // o = { size, color, align, base, outline, shadow, alpha, bold }
  XS.text = function (c, str, x, y, o) {
    o = o || {};
    str = String(str);
    setFont(c, o.size || 12, o.bold);
    c.textAlign = o.align || 'left';
    c.textBaseline = o.base || 'top';
    if (o.alpha != null) c.globalAlpha = o.alpha;
    if (o.outline) {
      c.fillStyle = o.outline;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) c.fillText(str, x + dx, y + dy);
      c.fillText(str, x, y + 2);
    } else if (o.shadow !== false) {
      c.fillStyle = o.shadow || 'rgba(8,8,28,.8)';
      c.fillText(str, x + 1, y + 1);
    }
    c.fillStyle = o.color || '#fff';
    c.fillText(str, x, y);
    if (o.alpha != null) c.globalAlpha = 1;
  };

  XS.textW = function (c, str, size, bold) {
    setFont(c, size || 12, bold);
    return c.measureText(String(str)).width;
  };

  // 너비에 맞춰 줄 나누기 (한글은 글자 단위, 띄어쓰기에서 먼저 끊음)
  XS.wrap = function (c, str, maxW, size) {
    setFont(c, size || 12);
    const out = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line ? line + ' ' + word : word;
        if (c.measureText(test).width <= maxW) { line = test; continue; }
        if (line) out.push(line);
        line = word;
        while (c.measureText(line).width > maxW) {
          let n = line.length - 1;
          while (n > 1 && c.measureText(line.slice(0, n)).width > maxW) n--;
          out.push(line.slice(0, n));
          line = line.slice(n);
        }
      }
      out.push(line);
    }
    return out;
  };
})();
