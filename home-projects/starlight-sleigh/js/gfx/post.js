// 후처리 — 도트 그림 위에 부드러운 빛을 얹는다 (빛 번짐, 광원, 달빛 줄기, 빛줄기, 충격파 고리, 흐릿한 앞쪽 눈, 가장자리 어둡게)
// 캐릭터는 또렷한 도트 그대로 두고, 빛과 공기만 부드럽게 하는 것이 요즘 도트 게임의 느낌이다.
//
// 가볍게 돌리는 방법: 빛은 전부 "작은 빛 전용 화면" 에 먼저 모아 그린 다음, 본 화면에는 딱 한 번만 겹친다.
// 빛은 원래 흐릿해서 작게 그려 키워도 티가 안 나고, 그리는 넓이는 열 배쯤 줄어든다.
// 그래도 느린 컴퓨터에서는 스스로 단계를 낮춘다 (2 전부 → 1 번짐 끔 → 0 빛 끔).
(function () {
  const P = XS.post = { lights: [], ribbons: [], rings: [], hi: [], snow: 0, wind: 0, ox: 0, oy: 0, q: 2, rays: null };
  const sprites = new Map();
  let lightCv = null, lctx = null, LS = 0, bloomCv = null, bloomCtx = null, vignette = null, raysCv = null, canFilter = null;
  let ema = 0.016, slow = 0;

  const off = /[?&]nofx=1/.test(location.search);      // 점검용: 빛 효과 끄기
  P.on = () => !off && P.q > 0 && XS.save.data.settings.fx !== false;

  // 가운데가 밝고 가장자리로 사라지는 빛 한 장 (색마다 한 번만 만든다)
  function glowSprite(col) {
    let c = sprites.get(col);
    if (!c) {
      c = XS.px.canvas(64, 64);
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.22, 'rgba(255,255,255,.55)');
      gr.addColorStop(0.55, 'rgba(255,255,255,.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = col;
      g.fillRect(0, 0, 64, 64);
      sprites.set(col, c);
    }
    return c;
  }

  // 달에서 비스듬히 내려오는 빛줄기 그림 (한 번만 만든다)
  function makeRays() {
    const c = XS.px.canvas(320, 260), g = c.getContext('2d');
    if (typeof g.filter === 'string') g.filter = 'blur(5px)';
    for (let i = 0; i < 7; i++) {
      const a = 0.9 + i * 0.2, w = 0.05 + (i % 3) * 0.025, len = 230 + (i % 2) * 30;
      const gr = g.createLinearGradient(160, 0, 160 + Math.cos(a) * len, Math.sin(a) * len);
      gr.addColorStop(0, 'rgba(190,205,255,.34)');
      gr.addColorStop(1, 'rgba(190,205,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(160, 0);
      g.lineTo(160 + Math.cos(a - w) * len, Math.sin(a - w) * len);
      g.lineTo(160 + Math.cos(a + w) * len, Math.sin(a + w) * len);
      g.fill();
    }
    return c;
  }

  // 광원 하나 추가 (도트 화면 좌표). rx, ry 가 다르면 눈밭에 깔리는 납작한 빛이나 빛기둥이 된다
  XS.light = function (x, y, rx, ry, col, a) {
    if (P.lights.length < 360) P.lights.push({ x: x + P.ox, y: y + P.oy, rx, ry, col, a });
  };
  // 빛줄기 (썰매 뒤 꼬리 같은 것). pts = [[x, y], ...] 뒤쪽이 최신
  XS.ribbon = function (pts, col, w) { P.ribbons.push({ pts, col, w }); };
  // 매끈한 충격파 고리
  XS.shock = function (x, y, r, col, a, w) { if (P.rings.length < 40) P.rings.push({ x: x + P.ox, y: y + P.oy, r, col, a, w }); };

  P.begin = function () { P.hi.length = 0; P.lights.length = 0; P.ribbons.length = 0; P.rings.length = 0; P.ox = 0; P.oy = 0; P.rays = null; };

  // 기울여 그릴 그림은 작은 도트 화면이 아니라 키운 화면에 직접 그린다.
  // 작은 화면에서 돌리면 점이 빠지고 뭉개지지만, 키운 뒤에 돌리면 원래 도트 모양이 그대로 기운다
  XS.hiDraw = function (g, cx, cy, ang, fn) {
    if (g === XS.g) { P.hi.push({ x: cx + P.ox, y: cy + P.oy, ang, fn }); return; }
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(cx, cy); g.rotate(ang);
    fn(g);
    g.restore();
  };
  P.drawHi = function (ctx, s) {
    ctx.imageSmoothingEnabled = false;
    for (const h of P.hi) {
      ctx.setTransform(s, 0, 0, s, h.x * s, h.y * s);
      ctx.rotate(h.ang);
      ctx.globalAlpha = 1;
      h.fn(ctx);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  // 프레임이 계속 느리면 단계를 낮춘다
  P.tick = function (dt) {
    ema = ema * 0.95 + dt * 0.05;
    if (ema > 0.025) {
      slow += dt;
      if (slow > 2.5 && P.q > 0) { P.q--; slow = 0; ema = 0.016; }
    } else slow = Math.max(0, slow - dt);
  };

  P.render = function (ctx, s, buf) {
    if (!P.on()) return;
    const W = XS.W, H = XS.H;
    const want = P.q >= 2 ? Math.min(2, s) : 1;
    if (!lightCv || LS !== want) { LS = want; lightCv = XS.px.canvas(W * LS, H * LS); lctx = lightCv.getContext('2d'); }
    const L = LS;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.fillStyle = '#000';
    lctx.fillRect(0, 0, W * L, H * L);
    lctx.globalCompositeOperation = 'lighter';
    lctx.imageSmoothingEnabled = true;

    // 1) 빛 번짐: 밝은 곳만 남겨 흐리게 만든 그림
    if (canFilter === null) canFilter = typeof ctx.filter === 'string';
    if (canFilter && P.q >= 2) {
      if (!bloomCv) { bloomCv = XS.px.canvas(W / 2, H / 2); bloomCtx = bloomCv.getContext('2d'); }
      bloomCtx.filter = 'brightness(0.55) contrast(3) blur(3px)';
      bloomCtx.drawImage(buf, 0, 0, W / 2, H / 2);
      bloomCtx.filter = 'none';
      lctx.globalAlpha = 0.34;
      lctx.drawImage(bloomCv, 0, 0, W * L, H * L);
    }

    // 2) 달빛 줄기
    if (P.rays) {
      if (!raysCv) raysCv = makeRays();
      lctx.globalAlpha = 0.55 + 0.12 * Math.sin(XS.time * 0.7);
      lctx.drawImage(raysCv, (P.rays.x - 160) * L, P.rays.y * L, 320 * L, 260 * L);
    }

    // 3) 광원
    for (const q of P.lights) {
      lctx.globalAlpha = Math.min(1, q.a);
      lctx.drawImage(glowSprite(q.col), (q.x - q.rx) * L, (q.y - q.ry) * L, q.rx * 2 * L, q.ry * 2 * L);
    }

    // 4) 빛줄기
    lctx.lineCap = 'round';
    for (const R of P.ribbons) {
      const n = R.pts.length;
      lctx.strokeStyle = R.col;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        lctx.globalAlpha = k * 0.55;
        lctx.lineWidth = Math.max(1, R.w * k * L);
        lctx.beginPath();
        lctx.moveTo(R.pts[i - 1][0] * L, R.pts[i - 1][1] * L);
        lctx.lineTo(R.pts[i][0] * L, R.pts[i][1] * L);
        lctx.stroke();
      }
    }

    // 5) 충격파 고리
    for (const R of P.rings) {
      lctx.globalAlpha = Math.min(1, R.a);
      lctx.strokeStyle = R.col;
      lctx.lineWidth = Math.max(1, R.w * L);
      lctx.beginPath();
      lctx.arc(R.x * L, R.y * L, Math.max(1, R.r * L), 0, 6.2832);
      lctx.stroke();
    }

    // 모은 빛을 본 화면에 한 번에 겹친다
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(lightCv, 0, 0, W * s, H * s);
    ctx.globalCompositeOperation = 'source-over';

    // 6) 카메라 바로 앞을 스치는 흐릿한 눈송이
    if (P.snow > 0) {
      const t = XS.time, flake = glowSprite('#ffffff'), n = Math.round(12 * P.snow);
      for (let i = 0; i < n; i++) {
        const span = W + 60, sp = 34 + (i % 5) * 16 + P.wind * 0.5;
        let x = (i * 137.5 - t * sp) % span; if (x < 0) x += span; x -= 30;
        const y = (i * 71 + t * (20 + (i % 4) * 9)) % (H + 50) - 25;
        const r = 4 + (i % 4) * 2.5;
        ctx.globalAlpha = 0.1 + (i % 3) * 0.04;
        ctx.drawImage(flake, (x - r) * s, (y - r) * s, r * 2 * s, r * 2 * s);
      }
    }

    // 7) 가장자리를 살짝 어둡게
    if (!vignette) {
      vignette = XS.px.canvas(W, H);
      const g = vignette.getContext('2d');
      const gr = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.66);
      gr.addColorStop(0, 'rgba(4,5,22,0)');
      gr.addColorStop(1, 'rgba(4,5,22,.62)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(vignette, 0, 0, W * s, H * s);
    ctx.restore();
  };
})();
