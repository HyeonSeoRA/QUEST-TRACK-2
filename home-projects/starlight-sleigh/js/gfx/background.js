// 배경 — 하늘, 달과 별, 오로라, 겹겹이 다른 속도로 흐르는 먼 풍경, 눈밭
(function () {
  const U = XS.U, px = XS.px;
  const TW = 960;   // 풍경 한 장의 너비. 이어 붙여도 티가 안 나게 만든다

  // 스테이지 분위기별 색과 풍경 구성
  const THEMES = XS.data.themes = {
    village: {
      sky: ['#070b2c', '#131d58', '#2a3d8a', '#5266b2', '#8a96d2'], moon: [386, 46, 15],
      layers: [
        { kind: 'mount', col: '#2c3c80', snow: '#8a9ad4', base: 176, amp: 64, f: 0.05 },
        { kind: 'hills', col: '#3a4c94', base: 200, amp: 20, f: 0.12 },
        { kind: 'pines', col: '#1f2c66', snow: '#5c70b4', base: 216, n: 46, h: [14, 26], f: 0.28 },
        { kind: 'pines', col: '#141e4c', snow: '#46589c', base: 232, n: 26, h: [22, 38], f: 0.55 }
      ],
      ground: ['#f4f8ff', '#d6e2f8', '#b2c4e6', '#94a8d4']
    },
    forest: {
      sky: ['#04101e', '#0a2436', '#164456', '#2e6c74', '#5a9c94'], moon: [90, 40, 11],
      layers: [
        { kind: 'mount', col: '#143646', snow: '#4c8088', base: 180, amp: 50, f: 0.05 },
        { kind: 'pines', col: '#123240', snow: '#3c6c74', base: 196, n: 60, h: [18, 34], f: 0.14 },
        { kind: 'pines', col: '#0c2632', snow: '#2c5660', base: 214, n: 44, h: [28, 50], f: 0.3 },
        { kind: 'pines', col: '#081a24', snow: '#1e404c', base: 234, n: 24, h: [36, 66], f: 0.58 }
      ],
      ground: ['#eefaf6', '#cfe8e4', '#a6ccc8', '#80b0b0']
    },
    city: {
      sky: ['#0c0626', '#261252', '#522678', '#96468a', '#de7c6c'], moon: [330, 44, 9],
      layers: [
        { kind: 'skyline', col: '#3a206a', win: '#f6b866', base: 204, h: [40, 104], f: 0.07, lit: 0.16 },
        { kind: 'skyline', col: '#241448', win: '#ffd44f', base: 220, h: [30, 84], f: 0.18, lit: 0.22 },
        { kind: 'skyline', col: '#150c30', win: '#ffe89a', base: 236, h: [14, 44], f: 0.5, lit: 0.28 }
      ],
      ground: ['#f0ecff', '#d2cdf0', '#aaa4d8', '#8a84c0']
    },
    harbor: {
      sky: ['#06142c', '#0e2a54', '#245486', '#4e88b0', '#8cc0d0'], moon: [330, 40, 13],
      layers: [
        { kind: 'mount', col: '#1c3a66', snow: '#5a84b4', base: 190, amp: 30, f: 0.04 },
        { kind: 'sea', col: '#12305e', hi: '#3a6ea4', floe: '#cfe6f8', base: 190, f: 0.12 },
        { kind: 'hills', col: '#16305a', base: 232, amp: 9, f: 0.5 }
      ],
      ground: ['#f2fbff', '#d0e8f6', '#a8cce6', '#86b0d6']
    },
    mountain: {
      sky: ['#040820', '#0e1a4c', '#223878', '#4658a6', '#7a80c8'], moon: [410, 38, 10], aurora: 0.55,
      layers: [
        { kind: 'mount', col: '#27377c', snow: '#a4b4ea', base: 180, amp: 100, f: 0.04 },
        { kind: 'mount', col: '#1b2862', snow: '#7c90d0', base: 208, amp: 70, f: 0.13 },
        { kind: 'pines', col: '#101a48', snow: '#3c4e94', base: 232, n: 30, h: [20, 40], f: 0.5 }
      ],
      ground: ['#f6f8ff', '#d8e0f8', '#b4c0e8', '#96a4d8']
    },
    pole: {
      sky: ['#02051a', '#08103c', '#182668', '#343a94', '#6a5cb4'], aurora: 1,
      layers: [
        { kind: 'spires', col: '#2c4690', hi: '#a8d2f8', base: 186, h: [30, 90], n: 22, f: 0.05 },
        { kind: 'hills', col: '#3e5cac', base: 204, amp: 16, f: 0.14 },
        { kind: 'spires', col: '#1c2e74', hi: '#7cb0ec', base: 234, h: [20, 60], n: 16, f: 0.5 }
      ],
      ground: ['#ffffff', '#dceeff', '#b6d4f6', '#94b8ea']
    }
  };

  // 2부 풍경
  Object.assign(THEMES, {
    candy: {
      sky: ['#2a0c3c', '#5c1c6c', '#a03c8c', '#e070a0', '#ffb0b8'], moon: [380, 44, 12],
      layers: [
        { kind: 'spires', col: '#7c2c7c', hi: '#ffb0d8', base: 190, h: [30, 80], n: 20, f: 0.05 },
        { kind: 'hills', col: '#a0448c', base: 204, amp: 18, f: 0.13 },
        { kind: 'spires', col: '#5c1c5c', hi: '#ff8cc0', base: 234, h: [16, 44], n: 14, f: 0.5 }
      ],
      ground: ['#fff0f8', '#ffd4e8', '#f0b0d0', '#d890b8']
    },
    tropic: {
      sky: ['#06182c', '#0c3458', '#1c6484', '#3ca0a4', '#8cd8b8'], moon: [90, 42, 13],
      layers: [
        { kind: 'mount', col: '#144858', base: 192, amp: 26, f: 0.04 },
        { kind: 'sea', col: '#0c3c5c', hi: '#3c8ca4', floe: '#8cd8d0', base: 192, f: 0.12 },
        { kind: 'palms', col: '#062430', base: 232, n: 16, h: [30, 56], f: 0.5 }
      ],
      ground: ['#fff4d0', '#f0dca8', '#d8bc84', '#b89c68']
    },
    toy: {
      sky: ['#101038', '#2c2070', '#5c38a0', '#9c58b8', '#e890b0'], moon: [400, 40, 10],
      layers: [
        { kind: 'skyline', col: '#3c2c80', win: '#7ade84', base: 204, h: [30, 90], f: 0.07, lit: 0.2 },
        { kind: 'skyline', col: '#2c1c60', win: '#ff7c8a', base: 220, h: [26, 70], f: 0.18, lit: 0.25 },
        { kind: 'skyline', col: '#180c3c', win: '#ffd44f', base: 236, h: [12, 40], f: 0.5, lit: 0.3 }
      ],
      ground: ['#f4f0ff', '#d8d0f4', '#b4a8e0', '#9488c8']
    },
    desert: {
      sky: ['#0a0a2c', '#241858', '#583070', '#a8506c', '#f09060'], moon: [110, 50, 14], sun: [380, 238],
      layers: [
        { kind: 'mount', col: '#583060', base: 184, amp: 44, f: 0.04 },
        { kind: 'hills', col: '#804468', base: 204, amp: 24, f: 0.12 },
        { kind: 'hills', col: '#5c2c50', base: 234, amp: 12, f: 0.5 }
      ],
      ground: ['#ffe8c0', '#f0c890', '#d8a870', '#b88858']
    },
    space: {
      sky: ['#020212', '#080828', '#14104c', '#2c1c70', '#4c2c8c'], aurora: 0.8,
      layers: [
        { kind: 'spires', col: '#241c60', hi: '#8c62d8', base: 188, h: [30, 100], n: 18, f: 0.04 },
        { kind: 'hills', col: '#34287c', base: 206, amp: 14, f: 0.12 },
        { kind: 'spires', col: '#140c3c', hi: '#5cc8f2', base: 234, h: [20, 50], n: 14, f: 0.5 }
      ],
      ground: ['#e8e4ff', '#c4bcf0', '#9c90d8', '#7c6cc0']
    },
    dawn: {
      sky: ['#1c1848', '#4c2c6c', '#a04c74', '#f08460', '#ffd890'], sun: [320, 236],
      layers: [
        { kind: 'mount', col: '#5c3868', snow: '#f0a890', base: 176, amp: 64, f: 0.05 },
        { kind: 'hills', col: '#74406c', base: 200, amp: 20, f: 0.12 },
        { kind: 'pines', col: '#40244c', snow: '#a05c70', base: 216, n: 46, h: [14, 26], f: 0.28 },
        { kind: 'pines', col: '#2c1838', snow: '#784460', base: 232, n: 26, h: [22, 38], f: 0.55 }
      ],
      ground: ['#fff0e8', '#f4d4d0', '#dcb0b8', '#bc90a4']
    }
  });

  // 색 여러 개 사이를 부드럽게 잇기
  function ramp(stops, t) {
    const n = stops.length - 1;
    const p = U.clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(p));
    return U.mix(stops[i], stops[i + 1], p - i);
  }

  function bakeSky(stops) {
    const cv = px.canvas(XS.W, XS.H), g = cv.getContext('2d');
    for (let y = 0; y < XS.H; y++) {      // 한 줄씩 부드럽게 이어지는 하늘
      g.fillStyle = ramp(stops, y / XS.GROUND);
      g.fillRect(0, y, XS.W, 1);
    }
    return cv;
  }

  // 이어 붙여도 매끈한 높낮이 (정수 배 파동만 섞음)
  function wave(rnd, jag) {
    const parts = [];
    for (const k of [2, 3, 5, 8, 13, 21]) parts.push({ k, ph: rnd() * 6.28, w: 1 / Math.pow(k, jag ? 0.75 : 1.1) });
    let tot = 0;
    parts.forEach(p => tot += p.w);
    return x => {
      let s = 0;
      for (const p of parts) {
        const v = Math.sin((x / TW) * 6.2832 * p.k + p.ph);
        s += (jag ? 1 - Math.abs(v) * 2 : v) * p.w;
      }
      return 0.5 + 0.5 * (s / tot);
    };
  }

  function layerCanvas() { const cv = px.canvas(TW, XS.H); return [cv, cv.getContext('2d')]; }

  const build = {
    mount(L, rnd) {
      const [cv, g] = layerCanvas(), h = wave(rnd, true);
      for (let x = 0; x < TW; x++) {
        const k = h(x), top = Math.round(L.base - L.amp * k);
        g.fillStyle = L.col;
        g.fillRect(x, top, 1, XS.H - top);
        if (L.snow) {
          const cap = Math.round(Math.max(0, k - 0.52) * L.amp * 0.55 + ((x >> 1) % 3 === 0 ? 2 : 0) * (k > 0.52 ? 1 : 0));
          if (cap > 0) { g.fillStyle = L.snow; g.fillRect(x, top, 1, cap); }
        }
      }
      return cv;
    },
    hills(L, rnd) {
      const [cv, g] = layerCanvas(), h = wave(rnd, false);
      g.fillStyle = L.col;
      for (let x = 0; x < TW; x++) {
        const top = Math.round(L.base - L.amp * h(x));
        g.fillRect(x, top, 1, XS.H - top);
      }
      for (let i = 0; i < 34; i++) {        // 멀리 보이는 마을 불빛
        const x = rnd.int(0, TW - 1), top = Math.round(L.base - L.amp * h(x));
        g.fillStyle = rnd.chance(0.7) ? '#ffd890' : '#ff9c6a';
        g.globalAlpha = rnd.range(0.45, 0.9);
        g.fillRect(x, top + rnd.int(3, 10), 1, 1);
      }
      g.globalAlpha = 1;
      return cv;
    },
    pines(L, rnd) {
      const [cv, g] = layerCanvas();
      g.fillStyle = L.col;
      g.fillRect(0, L.base, TW, XS.H - L.base);
      for (let i = 0; i < L.n; i++) {
        const x = Math.round((i + rnd()) * (TW / L.n)), th = Math.round(rnd.range(L.h[0], L.h[1]));
        for (const ox of [0, -TW, TW]) pine(g, x + ox, L.base + 1, th, L.col, L.snow);
      }
      return cv;
    },
    skyline(L, rnd) {
      const [cv, g] = layerCanvas();
      let x = 0;
      while (x < TW) {
        let w = rnd.int(14, 34);
        if (TW - x - w < 14) w = TW - x;
        const bh = rnd.int(L.h[0], L.h[1]), top = L.base - bh;
        g.fillStyle = L.col;
        g.fillRect(x, top, w, XS.H - top);
        g.fillStyle = 'rgba(255,255,255,.28)';       // 지붕에 쌓인 눈
        g.fillRect(x, top, w, 1);
        if (rnd.chance(0.25)) { g.fillStyle = L.col; g.fillRect(x + (w >> 1), top - rnd.int(4, 10), 1, 10); }
        for (let wy = top + 4; wy < L.base - 3; wy += 5) {
          for (let wx = x + 3; wx < x + w - 3; wx += 4) {
            if (rnd.chance(L.lit)) { g.fillStyle = L.win; g.globalAlpha = rnd.range(0.55, 1); g.fillRect(wx, wy, 2, 2); }
          }
        }
        g.globalAlpha = 1;
        x += w;
      }
      return cv;
    },
    sea(L, rnd) {
      const [cv, g] = layerCanvas();
      for (let y = L.base; y < XS.H; y += 2) {
        g.fillStyle = U.mix(L.hi, L.col, Math.min(1, (y - L.base) / 22));
        g.fillRect(0, y, TW, 2);
      }
      g.fillStyle = L.hi;
      for (let i = 0; i < 150; i++) g.fillRect(rnd.int(0, TW - 8), L.base + 3 + rnd.int(0, 22) * 2, rnd.int(3, 9), 1);
      for (let i = 0; i < 16; i++) {           // 떠다니는 얼음
        const fx = rnd.int(10, TW - 30), fy = L.base + rnd.int(8, 40), fw = rnd.int(6, 18);
        px.ell(g, fx, fy + 1, fw, 1, L.hi);
        px.ell(g, fx, fy, fw, 1, L.floe);
        if (rnd.chance(0.4)) px.tri(g, fx - 4, fy, fx + 3, fy, fx - 1, fy - rnd.int(5, 11), L.floe);
      }
      return cv;
    },
    spires(L, rnd) {
      const [cv, g] = layerCanvas();
      g.fillStyle = L.col;
      g.fillRect(0, L.base, TW, XS.H - L.base);
      for (let i = 0; i < L.n; i++) {
        const x = Math.round((i + rnd()) * (TW / L.n)), sh = rnd.int(L.h[0], L.h[1]), sw = Math.round(sh * rnd.range(0.22, 0.4));
        for (const ox of [0, -TW, TW]) {
          px.tri(g, x + ox - sw, L.base, x + ox + sw, L.base, x + ox + Math.round(sw * 0.2), L.base - sh, L.col);
          px.tri(g, x + ox - sw, L.base, x + ox - Math.round(sw * 0.3), L.base, x + ox + Math.round(sw * 0.2), L.base - sh, L.hi);
        }
      }
      return cv;
    }
  };

  // 야자나무 숲 (남쪽 섬)
  build.palms = function (L, rnd) {
    const [cv, g] = layerCanvas();
    g.fillStyle = L.col;
    g.fillRect(0, L.base, TW, XS.H - L.base);
    for (let i = 0; i < L.n; i++) {
      const x0 = Math.round((i + rnd()) * (TW / L.n)), th = rnd.int(L.h[0], L.h[1]), lean = rnd.range(-7, 7);
      for (const ox of [0, -TW, TW]) {
        const x = x0 + ox;
        for (let r = 0; r <= th; r++) g.fillRect(Math.round(x + Math.sin(r / th * 1.4) * lean), L.base - r, 2, 1);
        const tx = Math.round(x + Math.sin(1.4) * lean), ty = L.base - th;
        for (const [dx, dy] of [[-15, 5], [-10, -5], [0, -9], [10, -5], [15, 5], [-6, 8], [6, 8]]) px.line(g, tx, ty, tx + dx, ty + dy, L.col, 2);
      }
    }
    return cv;
  };

  // 나무 한 그루 (세 단으로 쌓인 전나무). 다른 곳에서도 쓴다
  function pine(g, x, baseY, h, col, snow) {
    const tiers = 3, th = h / tiers;
    for (let r = 0; r < h; r++) {
      const tier = Math.floor(r / th), inT = r - tier * th;
      const hw = Math.round(1 + inT * 0.62 + tier * (h / 22));
      g.fillStyle = snow && inT < 1.5 && r > 1 ? snow : col;
      g.fillRect(x - hw, baseY - h + r, hw * 2 + 1, 1);
      if (snow && inT >= 1.5 && inT < 3) { g.fillStyle = snow; g.fillRect(x - hw, baseY - h + r, 2, 1); }
    }
    g.fillStyle = col;
    g.fillRect(x - 1, baseY - 1, 2, 2);
  }
  XS.drawPine = pine;

  function bakeGround(T0, rnd) {
    let T = T0;
    const [cv, g] = layerCanvas(), G = XS.GROUND, h = wave(rnd, false);
    const hex = c => { const a = U.hex(c), b = [52, 68, 140]; return '#' + a.map((v, i) => Math.round(v * 0.74 + b[i] * 0.26).toString(16).padStart(2, '0')).join(''); };
    T = Object.assign({}, T, { ground: T.ground.map(hex) });     // 밤의 눈밭은 살짝 푸르고 어둡다
    for (let x = 0; x < TW; x++) {
      const top = G + Math.round(h(x) * 3) - 1;
      g.fillStyle = T.ground[0]; g.fillRect(x, top, 1, 2);
      for (let dy = 2; dy < 34; dy += 2) {      // 아래로 갈수록 부드럽게 짙어지는 눈밭
        g.fillStyle = ramp(T.ground, Math.min(1, dy / 26));
        g.fillRect(x, top + dy, 1, 2);
      }
    }
    for (let i = 0; i < 120; i++) {    // 눈밭의 반짝임
      g.fillStyle = '#eef4ff';
      g.fillRect(rnd.int(0, TW - 3), G + rnd.int(3, 9), 1, 1);
    }
    return cv;
  }

  // 하늘에 낮게 깔려 천천히 흐르는 옅은 구름
  function bakeClouds(T, rnd) {
    const cv = px.canvas(TW, 170), g = cv.getContext('2d');
    const col = U.hex(T.sky[Math.min(T.sky.length - 1, 3)]).map(v => Math.min(255, v + 46));
    for (let i = 0; i < 16; i++) {
      const x = rnd.int(0, TW), y = rnd.int(40, 150), rx = rnd.int(50, 120), ry = rnd.int(7, 16);
      for (const ox of [0, -TW, TW]) {
        g.save();
        g.translate(x + ox, y);
        g.scale(1, ry / rx);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        gr.addColorStop(0, 'rgba(' + col + ',.3)');
        gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = gr;
        g.fillRect(-rx, -rx, rx * 2, rx * 2);
        g.restore();
      }
    }
    return cv;
  }

  // 카메라 바로 앞을 빠르게 스치는 눈 언덕과 작은 나무 (화면 맨 아래에만 걸친다)
  function bakeFore(T, rnd) {
    const [cv, g] = layerCanvas();
    const dark = U.mix(T.ground[3], '#0c1030', 0.72), rim = U.mix(T.ground[1], '#34448c', 0.4);
    for (let i = 0; i < 26; i++) {
      const x = rnd.int(0, TW), rx = rnd.int(14, 40), ry = rnd.int(4, 9), th = rnd.int(12, 21);
      for (const ox of [0, -TW, TW]) {
        px.ell(g, x + ox, XS.H + 2, rx, ry + 1, rim);
        px.ell(g, x + ox, XS.H + 3, rx, ry, dark);
        if (i % 3 === 0) pine(g, x + ox + 8, XS.H + 4, th, dark, rim);
      }
    }
    return cv;
  }

  XS.Background = function (theme, seed) {
    const T = this.T = THEMES[theme] || THEMES.village;
    const rnd = U.rng(seed || 1);
    this.sky = bakeSky(T.sky);
    this.layers = T.layers.map(L => ({ cv: build[L.kind](L, rnd), f: L.f }));
    // 먼 풍경일수록 옅은 안개에 잠긴다 (공기 원근)
    this.haze = px.canvas(8, XS.H);
    const hg = this.haze.getContext('2d'), hz = U.hex(T.sky[T.sky.length - 1]);
    const gr = hg.createLinearGradient(0, 110, 0, XS.GROUND);
    gr.addColorStop(0, 'rgba(' + hz + ',0)');
    gr.addColorStop(1, 'rgba(' + hz + ',.34)');
    hg.fillStyle = gr;
    hg.fillRect(0, 0, 8, XS.H);
    this.ground = bakeGround(T, rnd);
    this.clouds = bakeClouds(T, rnd);
    this.fore = bakeFore(T, rnd);
    // 눈밭 위에 얇게 깔린 안개
    this.mist = px.canvas(8, XS.H);
    const mg = this.mist.getContext('2d'), mc = U.hex(T.sky[T.sky.length - 1]);
    const mgr = mg.createLinearGradient(0, XS.GROUND - 26, 0, XS.GROUND + 12);
    mgr.addColorStop(0, 'rgba(' + mc + ',0)'); mgr.addColorStop(0.72, 'rgba(' + mc + ',.3)'); mgr.addColorStop(1, 'rgba(' + mc + ',0)');
    mg.fillStyle = mgr;
    mg.fillRect(0, 0, 8, XS.H);
    this.meteorT = 3 + rnd() * 6; this.meteor = null; this.lastT = null;
    this.stars = [];
    for (let i = 0; i < 80; i++) {
      this.stars.push({ x: rnd.int(0, XS.W), y: rnd.int(2, 150), ph: rnd() * 6.28, sp: rnd.range(0.6, 2.4), big: rnd.chance(0.12) });
    }
  };

  XS.Background.prototype.draw = function (g, dist, t) {
    const T = this.T;
    g.drawImage(this.sky, 0, 0);

    // 별
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      g.globalAlpha = a * (1 - s.y / 220);
      g.fillStyle = '#fff';
      const sx = (s.x - dist * 0.004) % XS.W, x = Math.round(sx < 0 ? sx + XS.W : sx);
      g.fillRect(x, s.y, 1, 1);
      if (s.big && a > 0.75) { g.fillRect(x - 1, s.y, 3, 1); g.fillRect(x, s.y - 1, 1, 3); if (g === XS.g) XS.light(x, s.y, 7, 7, '#cfe0ff', 0.5); }
    }
    g.globalAlpha = 1;

    // 오로라
    if (T.aurora) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let x = 0; x < XS.W; x += 3) {
        const y0 = 26 + Math.sin(x * 0.018 + t * 0.25) * 16 + Math.sin(x * 0.05 - t * 0.4) * 6;
        const h = 44 + Math.sin(x * 0.03 + t * 0.5) * 16;
        const hue = 0.5 + 0.5 * Math.sin(x * 0.011 + t * 0.15);
        g.fillStyle = U.mix('#38e8a0', '#9a6cf8', hue);
        for (let i = 0; i < 5; i++) {
          g.globalAlpha = T.aurora * 0.2 * (1 - i / 5) * (0.6 + 0.4 * Math.sin(x * 0.2 + t * 2));
          g.fillRect(x, Math.round(y0 + (i * h) / 5), 3, Math.ceil(h / 5));
        }
      }
      g.restore();
    }

    // 별똥별
    const dtm = this.lastT == null ? 0 : Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;
    if (this.meteor) {
      const m = this.meteor;
      m.k += dtm / 0.7;
      const x = m.x - m.k * 150, y = m.y + m.k * 70;
      g.globalAlpha = 1 - m.k;
      px.line(g, x, y, x + 16, y - 7, '#ffffff');
      g.globalAlpha = 1;
      if (g === XS.g) XS.light(x, y, 12, 12, '#cfe0ff', 0.7 * (1 - m.k));
      if (m.k >= 1) this.meteor = null;
    } else {
      this.meteorT -= dtm;
      if (this.meteorT <= 0) { this.meteorT = 5 + Math.random() * 9; this.meteor = { x: 160 + Math.random() * 320, y: 8 + Math.random() * 50, k: 0 }; }
    }

    // 해 뜨는 쪽의 따뜻한 빛
    if (T.sun && g === XS.g) { XS.light(T.sun[0], T.sun[1], 260, 100, '#ffb060', 0.5); XS.light(T.sun[0], T.sun[1], 90, 46, '#ffe0a0', 0.5); }

    // 달
    if (T.moon) {
      const [mx, my, mr] = T.moon;
      if (g === XS.g) XS.post.rays = { x: mx, y: my };
      px.glow(g, mx, my, mr + 14, '#aab8ff', 0.07);
      if (g === XS.g) XS.light(mx, my, 130, 130, '#7c90f0', 0.16);
      px.ell(g, mx, my, mr, mr, '#f2e6c0');
      px.ell(g, mx - mr * 0.35, my - mr * 0.25, mr * 0.2, mr * 0.2, '#cfc094');
      px.ell(g, mx + mr * 0.3, my + mr * 0.35, mr * 0.28, mr * 0.24, '#cfc094');
      px.ell(g, mx + mr * 0.4, my - mr * 0.4, mr * 0.12, mr * 0.12, '#cfc094');
    }

    g.globalAlpha = 0.85;
    this.tile(g, this.clouds, dist * 0.02 + t * 2.5);
    g.globalAlpha = 1;
    for (let i = 0; i < this.layers.length; i++) {
      const L = this.layers[i];
      this.tile(g, L.cv, dist * L.f);
      if (i < this.layers.length - 1) g.drawImage(this.haze, 0, 0, XS.W, XS.H);
    }
  };

  XS.Background.prototype.drawGround = function (g, dist) {
    this.tile(g, this.ground, dist);
    g.drawImage(this.mist, 0, 0, XS.W, XS.H);
  };

  XS.Background.prototype.drawFore = function (g, dist) { this.tile(g, this.fore, dist * 1.5); };

  XS.Background.prototype.tile = function (g, cv, off) {
    const x = -Math.floor(off % TW);
    g.drawImage(cv, x, 0);
    if (x + TW < XS.W) g.drawImage(cv, x + TW, 0);
  };
})();
