// 도트 그림 도구 — 글자로 그린 그림을 캔버스로 굽고, 점 단위로 도형을 그린다
(function () {
  // 글자 하나가 색 하나
  const PAL = XS.PAL = {
    k: '#1a1423', d: '#2a2438', w: '#ffffff', W: '#e4ecf7', s: '#b4c4de',
    r: '#d83a48', R: '#9c1f38', p: '#ff7c8a',
    g: '#35a862', G: '#1d6e48', l: '#7ade84',
    y: '#ffd44f', Y: '#dd962a', o: '#f28b3c',
    b: '#8c5c3c', B: '#5a3626', t: '#cc9060',
    f: '#ffd0aa', F: '#e09c7a',
    c: '#5cc8f2', C: '#2c80c2', n: '#243262',
    v: '#8c62d8', V: '#4c318c', m: '#ff58a6',
    e: '#7c8498', E: '#474c62', a: '#c8ced8',
    i: '#c4ecff', I: '#84c8f0'
  };

  const px = XS.px = {};

  px.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // 자동 음영: 테두리 바로 안쪽에서 위·왼쪽(빛 받는 쪽)은 밝게, 아래·오른쪽은 어둡게 칠해 덩어리감을 준다
  function shadePass(g, w, h) {
    if (w < 6 || h < 6) return;
    const im = g.getImageData(0, 0, w, h), d = im.data, src = new Uint8ClampedArray(d);
    // 투명하거나 테두리색(아주 어두운 색)이면 '바깥' 으로 본다
    const edge = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return true;
      const i = (y * w + x) * 4;
      return src[i + 3] === 0 || (src[i] < 48 && src[i + 1] < 40 && src[i + 2] < 64);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (edge(x, y)) continue;
      const up = edge(x, y - 1), lf = edge(x - 1, y), dn = edge(x, y + 1), rt = edge(x + 1, y);
      let k = 0;
      if (up || lf) k += 0.17;
      if (up && lf) k += 0.08;
      if (dn || rt) k -= 0.15;
      if (!k) continue;
      const i = (y * w + x) * 4;
      if (k > 0) for (let c = 0; c < 3; c++) d[i + c] = src[i + c] + (255 - src[i + c]) * k;
      else { const t = [22, 18, 54]; for (let c = 0; c < 3; c++) d[i + c] = src[i + c] + (t[c] - src[i + c]) * -k; }
    }
    // 색 테두리: 바깥 윤곽선을 까만색 대신 "옆 색을 어둡게 한 색" 으로 칠한다. 빛 받는 위·왼쪽은 조금 더 밝게.
    // 눈·입 같은 안쪽 선은 또렷해야 하니 그대로 둔다
    const clear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || src[(y * w + x) * 4 + 3] === 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] === 0 || !edge(x, y)) continue;
      if (!(clear(x - 1, y) || clear(x + 1, y) || clear(x, y - 1) || clear(x, y + 1))) continue;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || edge(x + dx, y + dy)) continue;
        const j = ((y + dy) * w + x + dx) * 4;
        r += src[j]; gg += src[j + 1]; b += src[j + 2]; n++;
      }
      if (!n) continue;
      const dk = clear(x, y - 1) || clear(x - 1, y) ? 0.5 : 0.7;        // 클수록 어둡다
      d[i] = (r / n) * (1 - dk) + 20 * dk; d[i + 1] = (gg / n) * (1 - dk) + 14 * dk; d[i + 2] = (b / n) * (1 - dk) + 46 * dk;
    }
    g.putImageData(im, 0, 0);
  }

  // 글자 줄 배열 → 캔버스. over 로 색을 바꿔 끼울 수 있다
  px.bake = function (rows, over, flat) {
    const h = rows.length;
    let w = 0;
    for (const r of rows) w = Math.max(w, r.length);
    const c = px.canvas(w, h), g = c.getContext('2d');
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = (over && over[ch]) || PAL[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    if (!flat) { try { shadePass(g, w, h); } catch (e) { /* 음영을 못 넣어도 그림은 그대로 쓴다 */ } }
    return c;
  };

  // 채운 타원 (가장자리가 번지지 않게 한 줄씩 그림)
  px.ell = function (g, cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    rx = Math.max(0, Math.round(rx)); ry = Math.max(0, Math.round(ry));
    g.fillStyle = col;
    if (ry === 0) { g.fillRect(cx - rx, cy, rx * 2 + 1, 1); return; }
    for (let y = -ry; y <= ry; y++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.35) * (ry + 0.35)))));
      g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
    }
  };
  // 테두리가 있는 타원
  px.ellO = function (g, cx, cy, rx, ry, col, out) {
    px.ell(g, cx, cy, rx + 1, ry + 1, out || PAL.k);
    px.ell(g, cx, cy, rx, ry, col);
  };
  // 테두리가 있는 사각형
  px.rectO = function (g, x, y, w, h, col, out) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    g.fillStyle = out || PAL.k;
    g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  px.rect = function (g, x, y, w, h, col) {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // 점선·직선 (브레젠험)
  px.line = function (g, x0, y0, x1, y1, col, thick) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    const t = thick || 1;
    g.fillStyle = col;
    while (n++ < 2000) {
      g.fillRect(x0, y0, t, t);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  // 속이 빈 원
  px.ring = function (g, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    if (r < 1) return;
    g.fillStyle = col;
    let x = r, y = 0, err = 1 - r;
    while (x >= y) {
      g.fillRect(cx + x, cy + y, 1, 1); g.fillRect(cx - x, cy + y, 1, 1);
      g.fillRect(cx + x, cy - y, 1, 1); g.fillRect(cx - x, cy - y, 1, 1);
      g.fillRect(cx + y, cy + x, 1, 1); g.fillRect(cx - y, cy + x, 1, 1);
      g.fillRect(cx + y, cy - x, 1, 1); g.fillRect(cx - y, cy - x, 1, 1);
      y++;
      if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
    }
  };
  // 채운 삼각형 (세로로 훑어서 그림)
  px.tri = function (g, x0, y0, x1, y1, x2, y2, col) {
    const pts = [[x0, y0], [x1, y1], [x2, y2]].sort((a, b) => a[1] - b[1]);
    const [a, b, c] = pts;
    g.fillStyle = col;
    const edge = (p, q, y) => (q[1] === p[1] ? p[0] : p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]));
    for (let y = Math.round(a[1]); y <= Math.round(c[1]); y++) {
      const xa = edge(a, c, y);
      const xb = y < b[1] ? edge(a, b, y) : edge(b, c, y);
      const l = Math.round(Math.min(xa, xb)), r = Math.round(Math.max(xa, xb));
      g.fillRect(l, y, r - l + 1, 1);
    }
  };
  // 은은한 빛 (겹친 타원을 밝게 더함)
  px.glow = function (g, x, y, r, col, alpha) {
    // 본 화면에 그릴 때는 부드러운 광원으로 넘긴다 (post.js)
    if ((g === XS.g || g === XS.gAlias) && XS.light) { XS.light(x, y, r * 2.1, r * 2.1, col, Math.min(0.9, (alpha == null ? 0.16 : alpha) * 2.6)); return; }
    g.save();
    g.globalCompositeOperation = 'lighter';
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      g.globalAlpha = (alpha == null ? 0.16 : alpha) * (0.6 + i * 0.4);
      px.ell(g, x, y, r * (1 - i / (steps + 0.5)), r * (1 - i / (steps + 0.5)), col);
    }
    g.restore();
  };

  // 맞았을 때 번쩍이는 흰 그림 (한 번 만들면 기억해 둠)
  const whites = new WeakMap();
  px.white = function (cv) {
    let w = whites.get(cv);
    if (!w) {
      w = px.canvas(cv.width, cv.height);
      const g = w.getContext('2d');
      g.drawImage(cv, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w.width, w.height);
      whites.set(cv, w);
    }
    return w;
  };

  // 어둡게 가라앉은 모양 (장난꾸러기 집에 씀)
  const shades = new WeakMap();
  px.shade = function (cv) {
    let w = shades.get(cv);
    if (!w) {
      w = px.canvas(cv.width, cv.height);
      const g = w.getContext('2d');
      g.drawImage(cv, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#140a2c';
      g.fillRect(0, 0, w.width, w.height);
      shades.set(cv, w);
    }
    return w;
  };

  // 큰 그림(보스)을 따로 그린 뒤 위는 밝게, 아래는 어둡게 명암을 얹어 본 화면에 옮긴다
  let litCv = null, litCtx = null;
  XS.drawLit = function (g, rects, fn) {
    if (!litCv) { litCv = px.canvas(XS.W, XS.H); litCtx = litCv.getContext('2d'); }
    const t = litCtx;
    let y0 = 1e9, y1 = -1e9;
    for (const r of rects) { y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y + r.h); }
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-over';
    t.globalAlpha = 1;
    t.clearRect(0, 0, XS.W, XS.H);
    XS.gAlias = t;                  // 이 안에서 그리는 빛도 본 화면의 광원으로 넘어가게
    try { fn(t); } finally { XS.gAlias = null; }
    t.globalCompositeOperation = 'source-atop';
    const gr = t.createLinearGradient(0, y0 - 6, 0, y1 + 6);
    gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(8,6,40,.34)');
    t.fillStyle = gr;
    t.fillRect(0, 0, XS.W, XS.H);
    t.globalCompositeOperation = 'source-over';
    g.drawImage(litCv, 0, 0);
  };

  // ── 스프라이트 등록부 ──
  const S = XS.sprites = {};
  XS.defSprite = function (name, frames, over) {
    if (typeof frames[0] === 'string') frames = [frames];
    const list = frames.map(f => px.bake(f, over));
    S[name] = { frames: list, w: list[0].width, h: list[0].height };
  };
  // 스프라이트 그리기. o = { flip, white, alpha, scale }
  XS.spr = function (g, name, frame, x, y, o) {
    const s = S[name];
    if (!s) return;
    let img = s.frames[Math.abs(frame | 0) % s.frames.length];
    if (o && o.white) img = px.white(img);
    x = Math.round(x); y = Math.round(y);
    const sc = (o && o.scale) || 1;
    if (o && o.alpha != null) g.globalAlpha = o.alpha;
    if (o && o.flip) {
      g.save();
      g.translate(x + img.width * sc, y);
      g.scale(-sc, sc);
      g.drawImage(img, 0, 0);
      g.restore();
    } else if (sc !== 1) {
      g.drawImage(img, x, y, img.width * sc, img.height * sc);
    } else {
      g.drawImage(img, x, y);
    }
    if (o && o.alpha != null) g.globalAlpha = 1;
  };
})();
