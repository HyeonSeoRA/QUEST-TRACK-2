// 시작점: 3D 세계를 만들고, 입력을 나눠 주고, 매 프레임 그려요
(() => {
  const { $ } = SP.util;
  function boot() {
    SP.world.init($('#gl'));
    SP.world.setPalette(SP.SONGS[0].colors);
    SP.world.setSky(SP.SONGS[0].sky);
    SP.progress.applySkin();

    SP.input.on((type, code, ts, e) => {
      if (SP.play.active) return SP.play.onKey(type, code, ts);
      if (SP.story.onKey(type, code)) return true;
      if (SP.calibrate.onKey(type, code, ts)) return true;
      if (SP.settings.onKey(type, code)) return true;
      if (SP.profile.onKey(type, code)) return true;
      if (SP.ui.current === 'title' && type === 'down') { enter(); return true; }
      if (SP.select.onKey(type, code)) return true;
      if (SP.result.onKey(type, code)) return true;
      return false;
    });
    $('#scr-title').addEventListener('click', enter);
    document.querySelectorAll('#scr-pause [data-act]').forEach((b) => {
      b.onclick = () => SP.play[b.dataset.act]();
    });
    // 다른 창으로 가면 자동 일시정지
    document.addEventListener('visibilitychange', () => { if (document.hidden) SP.play.pause(); });

    let lastT = performance.now();
    const t0 = lastT;
    let skip = 0;
    function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      SP.story.update(dt);
      const state = SP.play.frame(dt, (now - t0) / 1000);
      // 음악을 합성하는 동안(로딩 화면)은 3D 를 가끔만 그려서 계산을 양보해요
      if (SP.ui.isLoading && (++skip % 8) !== 0) return;
      SP.world.frame(dt, state);
    }
    requestAnimationFrame(loop);

    // 바로 시험하기: ?play=곡번호&diff=0~2
    const q = new URLSearchParams(location.search);
    if (q.has('play')) {
      const go = () => { window.removeEventListener('keydown', go); window.removeEventListener('click', go); SP.audio.resume(); SP.play.start(+q.get('play') || 0, +(q.get('diff') || 1)); };
      window.addEventListener('keydown', go); window.addEventListener('click', go);
      $('.press').textContent = 'PRESS ANY KEY — TEST PLAY';
    }
  }
  function enter() {
    if (SP.ui.current !== 'title') return;
    SP.audio.resume();
    SP.audio.sfx('confirm');
    // 처음 시작할 때는 이야기부터
    const seen = SP.store.data.seen;
    if (!seen.prologue) {
      seen.prologue = true; SP.store.save();
      SP.story.play('prologue', () => SP.select.open());
    } else SP.select.open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
