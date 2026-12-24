'use strict';
// 화면 그리기 — 작은 도트 화면 + 빛(조명) + 빛 번짐(블룸) + 외곽선 스프라이트
const R = (() => {
  const { W, H } = CFG;
  const mk = PX.canvas;
  const scene = mk(W, H), glow = mk(W, H), light = mk(W, H);
  const b1 = mk(W / 2, Math.ceil(H / 2)), b2 = mk(W / 4, Math.ceil(H / 4)), b3 = mk(W / 8, Math.ceil(H / 8));
  const ctx = scene.getContext('2d'), gctx = glow.getContext('2d'), lctx = light.getContext('2d');
  const b1c = b1.getContext('2d'), b2c = b2.getContext('2d'), b3c = b3.getContext('2d');
  let disp = null, dctx = null, scale = 1, vign = null;
  const cam = { x: 0, y: 0, shake: 0, sx: 0, sy: 0 };
  const lights = [];
  const flash = { a: 0, col: '#ffffff', decay: 0.88 };
  let bloom = 1;
  // 캔버스 흐림 필터를 쓸 수 있으면 빛 번짐을 매끄럽게 (자잘한 점이 안 보이게)
  const canFilter = (() => { try { const c = mk(4, 4).getContext('2d'); c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; } catch (e) { return false; } })();
  const zoom = { z: 1, target: 1, fx: 0, fy: 0, t: 0 };

  function init(canvas) {
    disp = canvas; dctx = disp.getContext('2d');
    resize();
    addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', resize);
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fit = Math.min(innerWidth / W, innerHeight / H);
    const cw = Math.floor(W * fit), ch = Math.floor(H * fit);
    disp.style.width = cw + 'px'; disp.style.height = ch + 'px';
    disp.width = Math.round(cw * dpr); disp.height = Math.round(ch * dpr);
    scale = disp.width / W;
    // 가장자리를 어둡게 하는 비네트는 미리 그려 둬요
    vign = mk(disp.width, disp.height);
    const v = vign.getContext('2d');
    const g = v.createRadialGradient(vign.width / 2, vign.height / 2, vign.height * 0.35, vign.width / 2, vign.height / 2, vign.width * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,0,8,0.62)');
    v.fillStyle = g; v.fillRect(0, 0, vign.width, vign.height);
  }
  function beginFrame() {
    for (const c of [ctx, gctx]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    gctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false; gctx.imageSmoothingEnabled = false;
    lights.length = 0;
    const amt = Save.d.settings.shake;
    if (cam.shake > 0.2) {
      cam.sx = (Math.random() * 2 - 1) * cam.shake * amt;
      cam.sy = (Math.random() * 2 - 1) * cam.shake * amt * 0.7;
      cam.shake *= 0.85;
    } else { cam.shake = 0; cam.sx = cam.sy = 0; }
  }
  const tx = () => -Math.round(cam.x) + Math.round(cam.sx);
  const ty = () => -Math.round(cam.y) + Math.round(cam.sy);
  function world() { ctx.setTransform(1, 0, 0, 1, tx(), ty()); gctx.setTransform(1, 0, 0, 1, tx(), ty()); }
  function screen() { ctx.setTransform(1, 0, 0, 1, 0, 0); gctx.setTransform(1, 0, 0, 1, 0, 0); }
  function addLight(x, y, r, col, a = 1) { lights.push({ x, y, r, col, a, scr: false }); }
  function addScreenLight(x, y, r, col, a = 1) { lights.push({ x, y, r, col, a, scr: true }); }

  // 어두운 바탕(ambient) 위에 빛을 더한 뒤 장면에 곱해요. 빛은 계단처럼 끊어지게 (도트 느낌)
  function lighting(ambient) {
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = ambient; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'lighter';
    const ox = tx(), oy = ty();
    for (const L of lights) {
      const x = Math.round(L.scr ? L.x : L.x + ox), y = Math.round(L.scr ? L.y : L.y + oy), r = L.r;
      if (x + r < 0 || x - r > W || y + r < 0 || y - r > H || r < 1) continue;
      const g = lctx.createRadialGradient(x, y, 0, x, y, r);
      // 검은 서약처럼 부드럽게 퍼지는 빛
      g.addColorStop(0, U.rgba(L.col, L.a));
      g.addColorStop(0.25, U.rgba(L.col, L.a * 0.7));
      g.addColorStop(0.55, U.rgba(L.col, L.a * 0.3));
      g.addColorStop(1, U.rgba(L.col, 0));
      lctx.fillStyle = g;
      lctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(light, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    if (canFilter) ctx.filter = 'blur(1px)';
    ctx.drawImage(glow, 0, 0);
    ctx.filter = 'none';
    ctx.restore();
  }

  function present() {
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.globalAlpha = 1;
    dctx.globalCompositeOperation = 'source-over';
    dctx.imageSmoothingEnabled = false;
    // 카메라 줌 (치명타, 패링, 보스 처치 순간에 살짝 다가가요)
    if (zoom.t > 0) { zoom.t--; zoom.z += (zoom.target - zoom.z) * 0.25; } else zoom.z += (1 - zoom.z) * 0.08;
    let sx = 0, sy = 0, sw = W, sh = H;
    if (zoom.z > 1.002) {
      sw = W / zoom.z; sh = H / zoom.z;
      sx = U.clamp(zoom.fx + tx() - sw / 2, 0, W - sw); sy = U.clamp(zoom.fy + ty() - sh / 2, 0, H - sh);
    }
    dctx.drawImage(scene, sx, sy, sw, sh, 0, 0, disp.width, disp.height);
    if (bloom > 0) {
      const sub = (cv) => [sx * cv.width / W, sy * cv.height / H, sw * cv.width / W, sh * cv.height / H];
      for (const [c, cv] of [[b1c, b1], [b2c, b2], [b3c, b3]]) { c.clearRect(0, 0, cv.width, cv.height); c.imageSmoothingEnabled = true; }
      dctx.imageSmoothingEnabled = true;
      dctx.globalCompositeOperation = 'lighter';
      if (canFilter) {
        // 빛나는 것들만 모아 둔 캔버스를 진짜로 흐리게 해서 부드럽게 번지게
        b1c.filter = 'blur(2px)'; b1c.drawImage(glow, 0, 0, b1.width, b1.height); b1c.filter = 'none';
        b2c.filter = 'blur(4px)'; b2c.drawImage(glow, 0, 0, b2.width, b2.height); b2c.filter = 'none';
        dctx.globalAlpha = 0.6 * bloom; dctx.drawImage(b1, ...sub(b1), 0, 0, disp.width, disp.height);
        dctx.globalAlpha = 0.85 * bloom; dctx.drawImage(b2, ...sub(b2), 0, 0, disp.width, disp.height);
      } else {
        b1c.drawImage(glow, 0, 0, b1.width, b1.height);
        b2c.drawImage(b1, 0, 0, b2.width, b2.height);
        b3c.drawImage(b2, 0, 0, b3.width, b3.height);
        dctx.globalAlpha = 0.45 * bloom; dctx.drawImage(b1, ...sub(b1), 0, 0, disp.width, disp.height);
        dctx.globalAlpha = 0.55 * bloom; dctx.drawImage(b2, ...sub(b2), 0, 0, disp.width, disp.height);
        dctx.globalAlpha = 0.7 * bloom; dctx.drawImage(b3, ...sub(b3), 0, 0, disp.width, disp.height);
      }
      dctx.globalAlpha = 1;
      dctx.globalCompositeOperation = 'source-over';
    }
    dctx.drawImage(vign, 0, 0);
    if (flash.a > 0.01) {
      dctx.globalAlpha = Math.min(1, flash.a); dctx.fillStyle = flash.col;
      dctx.fillRect(0, 0, disp.width, disp.height);
      dctx.globalAlpha = 1;
      flash.a *= flash.decay;
    }
    dctx.setTransform(scale, 0, 0, scale, 0, 0);
    dctx.imageSmoothingEnabled = false;
  }

  return {
    init, beginFrame, world, screen, lighting, present, addLight, addScreenLight,
    ctx, gctx, cam, scene, glow,
    get u() { return dctx; },
    get scale() { return scale; },
    shake(n) { cam.shake = Math.max(cam.shake, n); },
    flash(col, a = 0.6, decay = 0.88) { flash.col = col; flash.a = Math.max(flash.a, a); flash.decay = decay; },
    setBloom(v) { bloom = v; },
    zoom(z, wx, wy, frames = 30) { if (z >= zoom.target || zoom.t <= 0) { zoom.target = z; zoom.fx = wx; zoom.fy = wy; zoom.t = frames; } },
    resetZoom() { zoom.z = 1; zoom.target = 1; zoom.t = 0; },
    toScreenX: x => x + tx(), toScreenY: y => y + ty(),
  };
})();

// 캐릭터 그리기: 임시 캔버스에 그린 뒤, 진한 외곽선을 둘러서 장면에 붙여요
const Spr = (() => {
  const SW = 400, SH = 320, AX = 200, AY = 270;
  const cv = PX.canvas(SW, SH), c = cv.getContext('2d');
  const ocv = PX.canvas(SW, SH), oc = ocv.getContext('2d');
  const glows = [];
  function begin() {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, SW, SH);
    c.setTransform(1, 0, 0, 1, AX, AY);
    glows.length = 0;
    return c;
  }
  // 빛나는 점 (눈, 불꽃). lightR 을 주면 주변도 밝혀요
  function glow(x, y, r, col, lightR = 0, la = 0.6) { glows.push({ x, y, r, col, lightR, la }); }
  function tint(col) {
    oc.globalCompositeOperation = 'source-over';
    oc.clearRect(0, 0, SW, SH);
    oc.drawImage(cv, 0, 0);
    oc.globalCompositeOperation = 'source-in';
    oc.fillStyle = col; oc.fillRect(0, 0, SW, SH);
    oc.globalCompositeOperation = 'source-over';
  }
  function end(target, x, y, flip, o = {}) {
    x = Math.round(x); y = Math.round(y);
    target.save();
    target.translate(x, y);
    if (flip) target.scale(-1, 1);
    const al = o.alpha == null ? 1 : o.alpha;
    target.globalAlpha = al;
    if (o.outline !== false) {
      tint(o.outline || '#08050c');
      target.drawImage(ocv, -AX - 1, -AY); target.drawImage(ocv, -AX + 1, -AY);
      target.drawImage(ocv, -AX, -AY - 1); target.drawImage(ocv, -AX, -AY + 1);
    }
    target.drawImage(cv, -AX, -AY);
    if (o.flash > 0) {
      tint(o.flashCol || '#ffffff');
      target.globalAlpha = Math.min(1, o.flash) * al;
      target.drawImage(ocv, -AX, -AY);
    }
    target.restore();
    if (o.glowAll) {
      // 몸 전체가 빛나는 경우 (유령, 분신)
      R.gctx.save(); R.gctx.translate(x, y); if (flip) R.gctx.scale(-1, 1);
      R.gctx.globalAlpha = o.glowAll; R.gctx.drawImage(cv, -AX, -AY); R.gctx.restore();
    }
    for (const g of glows) {
      const gx = x + (flip ? -g.x : g.x), gy = y + g.y;
      PX.circle(R.gctx, gx, gy, g.r * Math.max(0.3, al), g.col);
      if (g.lightR) R.addLight(gx, gy, g.lightR, g.col, g.la * al);
    }
  }
  return { begin, end, glow, AX, AY };
})();
