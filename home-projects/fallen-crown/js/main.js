'use strict';
// 시작점 — 글꼴을 기다렸다가, 1초에 60번 게임을 움직이고 그려요
(function () {
  const canvas = document.getElementById('game');

  function showError(msg) {
    const box = document.getElementById('err'), ta = document.getElementById('errText');
    ta.value = (ta.value ? ta.value + '\n\n' : '') + msg;
    ta.textContent = ta.value;
    box.hidden = false;
  }
  window.addEventListener('error', e => showError((e.message || '오류') + '\n' + (e.filename || '').split('/').slice(-2).join('/') + ':' + e.lineno + '\n' + ((e.error && e.error.stack) || '')));
  document.getElementById('errClose').addEventListener('click', () => { document.getElementById('err').hidden = true; document.getElementById('errText').value = ''; });

  R.init(canvas);
  Input.attach(canvas);

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
  canvas.addEventListener('dblclick', toggleFull);

  const q = new URLSearchParams(location.search);
  function start() {
    // 시험용: ?cls=wizard (직업 바꿔서 시작, 저장은 안 해요)
    const qc = q.get('cls');
    if (qc && CLASSES[qc]) { Save.d.cls = qc; Save.d.weapon = CLASSES[qc].weapon; }
    // 시험용 주소: ?boss=warden (바로 보스전), ?scene=hub
    const boss = q.get('boss');
    if (boss && (bossById(boss))) Scenes.set(Battle, { boss });
    else if (q.get('scene') === 'hub') Scenes.set(Hub, {});
    else Scenes.set(Title, {});
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    const speed = Math.max(1, Math.min(8, Number(q.get('speed')) || 1));
    function frame(now) {
      acc += Math.min(100, now - last) * speed;
      last = now;
      let n = 0;
      try {
        while (acc >= STEP && n < 5 * speed) {
          Input.update();
          if (Input.pressed('mute')) Snd.toggleMute();
          if (Input.pressed('full')) toggleFull();
          Scenes.update();
          Input.endFrame();
          acc -= STEP; n++;
        }
        if (n >= 5 * speed) acc = 0;
        Scenes.draw();
      } catch (e) {
        showError((e && e.message) + '\n' + (e && e.stack));
        throw e;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  const fonts = ['12px Galmuri11', '10px Galmuri9', '15px Galmuri14'];
  const wait = document.fonts && document.fonts.load ? Promise.all(fonts.map(f => document.fonts.load(f).catch(() => null))) : Promise.resolve();
  const loading = setInterval(() => {
    const c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#050308'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#c8a060'; c.fillRect(canvas.width * 0.3, canvas.height * 0.5, canvas.width * 0.4 * (Sprites.total ? Sprites.loaded / Sprites.total : 0), 4);
  }, 50);
  Promise.race([wait, new Promise(r => setTimeout(r, 2500))])
    .then(() => Sprites.load())
    .then(() => { clearInterval(loading); start(); })
    .catch(e => { clearInterval(loading); showError((e && e.message) + '\n그림 파일(assets 폴더)이 index.html 옆에 있는지 확인해 주세요.'); });
})();
