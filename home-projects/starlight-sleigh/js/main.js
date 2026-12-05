// 시작점 — 화면 크기 맞추기, 매 프레임 돌리기, 오류 창
(function () {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const buf = XS.px.canvas(XS.W, XS.H), g = buf.getContext('2d');
  XS.canvas = canvas; XS.buf = buf; XS.g = g;

  // 도트 그림은 작은 화면(480x270)에 그린 뒤 정수 배로 키우고, 그 캔버스를 창에 꽉 차게 맞춘다.
  // 정수 배로 키운 다음 줄이기 때문에 창 크기가 어떻든 도트가 고르게 보인다
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min(window.innerWidth / XS.W, window.innerHeight / XS.H);
    const s = Math.max(1, Math.min(8, Math.ceil(fit * dpr - 0.01)));
    canvas.width = XS.W * s;
    canvas.height = XS.H * s;
    canvas.style.width = Math.floor(XS.W * fit) + 'px';
    canvas.style.height = Math.floor(XS.H * fit) + 'px';
    XS.scale = s;
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', resize);
  resize();

  // 오류가 나면 내용을 복사할 수 있는 창을 띄운다
  function showError(msg) {
    const box = document.getElementById('err'), ta = document.getElementById('errText');
    ta.value = (ta.value ? ta.value + '\n\n' : '') + msg;
    ta.textContent = ta.value;
    box.hidden = false;
  }
  XS.showError = showError;
  window.addEventListener('error', e => showError((e.message || '오류') + '\n' + (e.filename || '').split('/').slice(-2).join('/') + ':' + e.lineno + '\n' + ((e.error && e.error.stack) || '')));
  document.getElementById('errClose').addEventListener('click', () => { document.getElementById('err').hidden = true; document.getElementById('errText').value = ''; });

  function goFull() {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
  }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else goFull();
  }
  XS.toggleFull = toggleFull;

  let last = performance.now(), errors = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    XS.time += dt;
    try {
      XS.input.poll();
      if (XS.input.pressed('full')) toggleFull();
      XS.sm.update(dt);
      XS.ui.updateToasts(dt);

      XS.post.tick(dt);
      XS.post.begin();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.fillStyle = '#05060f';
      g.fillRect(0, 0, XS.W, XS.H);
      XS.sm.draw(g);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
      XS.post.drawHi(ctx, XS.scale);
      XS.post.render(ctx, XS.scale, buf);
      ctx.setTransform(XS.scale, 0, 0, XS.scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
      XS.sm.drawUI(ctx);
      XS.ui.drawToasts(ctx);
    } catch (e) {
      if (errors++ < 3) showError(String(e && e.stack || e));
    }
    XS.input.endFrame();
  }

  XS.save.load();
  XS.input.onFirstGesture = function () {
    XS.audio.init();
    XS.audio.resume();
    XS.music.kick();
    if (XS.save.data.settings.autoFull) goFull();      // 처음 키를 누르면 전체 화면으로
  };

  // 글꼴을 기다렸다가(최대 2.5초) 시작
  const q = new URLSearchParams(location.search);
  XS.query = q;
  let started = false;
  function start() {
    if (started) return;
    started = true;
    XS.go(q.get('scene') || 'boot', { stage: parseInt(q.get('stage') || '1', 10) }, true);
    // 점검용: ?warp=초 를 붙이면 그만큼의 시간을 미리 흘려보낸다
    const warp = parseFloat(q.get('warp') || '0');
    for (let i = 0; i < warp * 60; i++) {
      XS.time += 1 / 60;
      try { XS.sm.update(1 / 60); XS.ui.updateToasts(1 / 60); } catch (e) { showError(String(e && e.stack || e)); break; }
      XS.input.endFrame();
    }
    if (warp) document.title = 'XS:' + XS.sm.curName + ':' + (XS.scenes.play.game ? XS.scenes.play.game.stage.id + '/' + XS.scenes.play.game.phase : '') + ':stars=' + XS.save.data.stars;
    requestAnimationFrame(frame);
  }
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load("12px 'Galmuri11'"), document.fonts.load("10px 'Galmuri9'"), document.fonts.load("16px 'Galmuri14'")]).then(start, start);
    setTimeout(start, 2500);
  } else start();
})();
