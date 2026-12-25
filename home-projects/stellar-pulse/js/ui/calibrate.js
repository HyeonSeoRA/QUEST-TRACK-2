// 싱크 측정: 메트로놈 소리에 맞춰 SPACE 를 눌러 평균 차이를 재요
SP.calibrate = (() => {
  const { $ } = SP.util;
  const BPM = 100, LEAD = 4, COUNT = 16;
  let beats = [], deltas = [], t0 = 0, active = false, timer = 0, result = null;

  function open() { SP.ui.show('calib', true); begin(); }
  function begin() {
    SP.audio.resume();
    const ctx = SP.audio.ctx;
    const spb = 60 / BPM;
    t0 = ctx.currentTime + 0.6;
    beats = [];
    deltas = [];
    result = null;
    for (let i = 0; i < LEAD + COUNT; i++) {
      const t = t0 + i * spb;
      beats.push(t);
      SP.audio.sfx('click', i % 4 === 0, t);
    }
    active = true;
    $('#calibCount').textContent = '0 / ' + COUNT;
    $('#calibResult').textContent = '처음 4번은 듣기만 하세요…';
    clearInterval(timer);
    timer = setInterval(tick, 30);
  }
  function tick() {
    const ctx = SP.audio.ctx;
    const now = SP.audio.ctxTimeAt(performance.now());
    const spb = 60 / BPM;
    const ring = $('#calibRing');
    const ph = ((now - t0) / spb) % 1;
    ring.style.setProperty('--p', ph < 0 ? 0 : 1 - ph);
    if (now > beats[beats.length - 1] + 0.8) finishMeasure();
    if (now > t0 + (LEAD - 0.5) * spb && deltas.length === 0 && active) $('#calibResult').textContent = '지금부터 SPACE!';
    void ctx;
  }
  function finishMeasure() {
    clearInterval(timer);
    active = false;
    if (deltas.length < 6) { $('#calibResult').textContent = '누른 횟수가 너무 적어요. 다시 측정해 주세요.'; return; }
    const s = deltas.slice().sort((a, b) => a - b);
    const cut = s.slice(Math.floor(s.length * 0.2), Math.ceil(s.length * 0.8));
    const avg = cut.reduce((a, b) => a + b, 0) / cut.length;
    const spread = Math.sqrt(cut.reduce((a, b) => a + (b - avg) * (b - avg), 0) / cut.length);
    result = Math.round(avg * 1000);
    $('#calibResult').innerHTML = `측정 결과: <b>${result > 0 ? '+' : ''}${result} ms</b> (흔들림 ±${Math.round(spread * 1000)}ms)<br><small>지금 오프셋 ${SP.store.settings.offset} ms → 적용하면 ${result} ms</small>`;
  }
  function onKey(type, code, ts) {
    if (!SP.ui.isOpen('calib')) return false;
    if (type !== 'down') return true;
    if (code === 'Escape') { close(false); return true; }
    if (code === 'Space' && active) {
      const t = SP.audio.ctxTimeAt(ts);
      let best = null;
      for (let i = LEAD; i < beats.length; i++) if (best == null || Math.abs(t - beats[i]) < Math.abs(t - beats[best])) best = i;
      const d = t - beats[best];
      if (Math.abs(d) < 0.25) deltas.push(d);
      $('#calibCount').textContent = deltas.length + ' / ' + COUNT;
      const ring = $('#calibRing');
      ring.classList.remove('hit'); void ring.offsetWidth; ring.classList.add('hit');
    }
    return true;
  }
  function close(applyIt) {
    clearInterval(timer);
    active = false;
    if (applyIt && result != null) { SP.store.settings.offset = result; SP.store.save(); }
    SP.ui.hide('calib');
    SP.settings.render();
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('#btnCalibRetry').onclick = begin;
    $('#btnCalibDone').onclick = () => close(true);
  });
  return { open, onKey };
})();
