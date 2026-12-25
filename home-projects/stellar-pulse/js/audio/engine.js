// 소리 엔진: 곡을 미리 '녹음(렌더링)'해 두고 정확한 시각에 재생해요.
SP.audio = (() => {
  let ctx = null, master, musicGain, sfxGain, analyser, freqData;
  let source = null;
  let startCtx = 0;         // 곡의 0초가 해당하는 AudioContext 시각
  let playing = false;
  let rate = 1;
  const cache = new Map();  // 곡 id → AudioBuffer
  let preview = null;

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    musicGain.connect(analyser);
    musicGain.connect(master);
    sfxGain.connect(master);
    master.connect(ctx.destination);
    applyVolumes();
    return ctx;
  }
  function resume() { init(); if (ctx.state !== 'running') ctx.resume(); }
  function applyVolumes() {
    if (!ctx) return;
    const s = SP.store.settings;
    musicGain.gain.cancelScheduledValues(ctx.currentTime);
    musicGain.gain.value = s.musicVol;
    sfxGain.gain.value = s.sfxVol;
  }

  // AudioContext 시각 ↔ performance.now 변환 (실제로 스피커에서 나오는 시각 기준)
  function ctxTimeAt(perfMs) {
    if (!ctx) return 0;
    if (ctx.getOutputTimestamp) {
      const ts = ctx.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) return ts.contextTime + (perfMs - ts.performanceTime) / 1000;
    }
    return ctx.currentTime + (perfMs - performance.now()) / 1000 - (ctx.outputLatency || ctx.baseLatency || 0);
  }
  const songTimeAt = (perfMs) => (ctxTimeAt(perfMs) - startCtx) * rate;
  const songTime = () => songTimeAt(performance.now());

  // ---------- 곡 렌더링 ----------
  // synth.js 가 파형을 계산하고, 여기서 AudioBuffer 로 만들어 보관해요.
  const pending = new Map();
  function render(comp, onProgress) {
    const id = comp.song.id;
    if (cache.has(id)) return Promise.resolve(cache.get(id));
    if (pending.has(id)) {
      const p = pending.get(id);
      if (onProgress) p.listeners.push(onProgress);
      return p.promise;
    }
    init();
    const listeners = onProgress ? [onProgress] : [];
    const promise = SP.synth.render(comp, (x) => listeners.forEach((f) => f(x))).then((out) => {
      const buf = ctx.createBuffer(2, out.L.length, out.SR);
      buf.copyToChannel(out.L, 0);
      buf.copyToChannel(out.R, 1);
      cache.set(id, buf);
      pending.delete(id);
      return buf;
    });
    pending.set(id, { promise, listeners });
    return promise;
  }

  // ---------- 재생 ----------
  function play(buffer, delaySec, fromSec) {
    stopPreview();
    stop();
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(musicGain);
    rate = 1;
    const when = ctx.currentTime + delaySec;
    startCtx = when - fromSec;
    source.start(when, Math.max(0, fromSec));
    playing = true;
  }
  function stop() {
    if (source) { try { source.stop(); } catch (e) {} source.disconnect(); source = null; }
    playing = false;
  }
  // 실패했을 때: 테이프가 멈추듯 느려지기
  function windDown(sec) {
    if (!source) return;
    const t = ctx.currentTime;
    source.playbackRate.setValueAtTime(1, t);
    source.playbackRate.exponentialRampToValueAtTime(0.05, t + sec);
    const g = musicGain.gain;
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + sec);
    setTimeout(() => { stop(); applyVolumes(); }, sec * 1000 + 50);
  }

  // 곡이 끝날 때 부드럽게 줄이기
  function fadeOut(sec) {
    if (!source) return;
    const t = ctx.currentTime;
    const g = musicGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + sec);
    const src = source;
    setTimeout(() => { if (source === src) stop(); applyVolumes(); }, sec * 1000 + 60);
  }

  function startPreview(buffer, at) {
    stopPreview();
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.8);
    src.loop = true;
    src.loopStart = at;
    src.loopEnd = Math.min(buffer.duration, at + 20);
    src.connect(g); g.connect(musicGain);
    src.start(t, at);
    preview = { src, g };
  }
  function stopPreview() {
    if (!preview) return;
    const { src, g } = preview;
    const t = ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.25);
    src.stop(t + 0.3);
    preview = null;
  }

  function sfx(name, arg, when) {
    if (!ctx) return;
    const S = SP.instruments.S;
    if (S[name]) S[name](ctx, sfxGain, when || ctx.currentTime, 1, arg);
  }

  // 스펙트럼 (0~1 배열)
  function spectrum() {
    if (!analyser) return null;
    analyser.getByteFrequencyData(freqData);
    return freqData;
  }

  return {
    init, resume, applyVolumes, render, play, stop, windDown, fadeOut, startPreview, stopPreview, sfx, spectrum,
    songTime, songTimeAt, ctxTimeAt, isCached: (id) => cache.has(id), cached: (id) => cache.get(id),
    get ctx() { return ctx; }, get playing() { return playing; },
  };
})();
