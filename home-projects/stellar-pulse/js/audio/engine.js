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
    buildFx();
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

  // ---------- 기믹 음악 효과 ----------
  // 곡 소리 → [저음통과 필터] → (깨끗한 소리 + 깨진 라디오 소리) → [좌우 흔들기] → [좌우 바꾸기] → [셧다운 볼륨] → 음악 볼륨
  let fx = null;
  function buildFx() {
    const f = {};
    f.input = ctx.createGain();
    f.lp = ctx.createBiquadFilter(); f.lp.type = 'lowpass'; f.lp.frequency.value = 20000; f.lp.Q.value = 0.9;
    f.dry = ctx.createGain();
    f.wet = ctx.createGain(); f.wet.gain.value = 0;
    // 깨진 라디오: 계단 모양으로 소리를 거칠게 + 가운데 음역만
    f.crush = ctx.createWaveShaper();
    const N = 1024, curve = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1; curve[i] = Math.round(Math.tanh(x * 2.2) * 5) / 5; }
    f.crush.curve = curve;
    f.bp = ctx.createBiquadFilter(); f.bp.type = 'bandpass'; f.bp.frequency.value = 1400; f.bp.Q.value = 0.8;
    f.pan = ctx.createStereoPanner();
    f.panDepth = ctx.createGain(); f.panDepth.gain.value = 0;
    f.panDepth.connect(f.pan.pan);
    f.split = ctx.createChannelSplitter(2);
    f.merge = ctx.createChannelMerger(2);
    f.straight = [ctx.createGain(), ctx.createGain()];
    f.cross = [ctx.createGain(), ctx.createGain()];
    f.cross.forEach((g) => { g.gain.value = 0; });
    f.out = ctx.createGain();
    f.input.connect(f.lp);
    f.lp.connect(f.dry); f.dry.connect(f.pan);
    f.lp.connect(f.crush); f.crush.connect(f.bp); f.bp.connect(f.wet); f.wet.connect(f.pan);
    f.pan.connect(f.split);
    f.split.connect(f.straight[0], 0); f.straight[0].connect(f.merge, 0, 0);
    f.split.connect(f.straight[1], 1); f.straight[1].connect(f.merge, 0, 1);
    f.split.connect(f.cross[0], 0); f.cross[0].connect(f.merge, 0, 1);
    f.split.connect(f.cross[1], 1); f.cross[1].connect(f.merge, 0, 0);
    f.merge.connect(f.out); f.out.connect(musicGain);
    fx = f;
  }
  // 모든 효과를 원래대로
  function resetFx() {
    if (!fx) return;
    const t = ctx.currentTime;
    const set = (p, v) => { p.cancelScheduledValues(0); p.setValueAtTime(v, t); };
    set(fx.lp.frequency, 20000); set(fx.dry.gain, 1); set(fx.wet.gain, 0); set(fx.panDepth.gain, 0);
    fx.straight.forEach((g) => set(g.gain, 1)); fx.cross.forEach((g) => set(g.gain, 0));
    set(fx.out.gain, 1);
    if (fx.lfo) { try { fx.lfo.stop(); } catch (e) {} fx.lfo.disconnect(); fx.lfo = null; }
  }
  // list: timeline.audioFx (곡 시간), spb: 1박 길이, from: 지금 재생을 시작한 곡 시간
  function scheduleFx(list, spb, from) {
    if (!fx) return;
    resetFx();
    const now = ctx.currentTime;
    const at = (songT) => Math.max(now, startCtx + songT);
    // 물결: 2박에 한 번 좌우로 흔들리는 LFO (곡의 박자에 위상을 맞춰 시작)
    const period = 2 * spb;
    const k = Math.max(0, Math.ceil((now - startCtx) / period));
    fx.lfo = ctx.createOscillator(); fx.lfo.frequency.value = 1 / period;
    fx.lfo.connect(fx.panDepth);
    fx.lfo.start(startCtx + k * period);
    for (const e of list) {
      if (e.t1 <= from) continue;
      const a = at(e.t0), b = at(e.t1);
      if (e.kind === 'shut') {
        // 전원이 꺼지듯: 소리가 먹먹해지며 사라짐 → 다음 박에 '쾅' 하고 재부팅
        const off = at(e.t0 + 0.6 * spb);
        fx.out.gain.setValueAtTime(1, a); fx.out.gain.exponentialRampToValueAtTime(0.002, off);
        fx.lp.frequency.setValueAtTime(20000, a); fx.lp.frequency.exponentialRampToValueAtTime(120, off);
        fx.out.gain.setValueAtTime(1, b);
        fx.lp.frequency.setValueAtTime(900, b); fx.lp.frequency.exponentialRampToValueAtTime(20000, b + 0.5 * spb);
        if (e.t0 >= from) { sfx('powerDown', spb, a); sfx('powerUp', spb, b); }
      } else if (e.kind === 'error') {
        // 깨진 라디오 소리, 16분음표마다 깨끗한 소리가 끊겼다 이어짐
        fx.wet.gain.setValueAtTime(0.8, a); fx.wet.gain.setValueAtTime(0, b);
        for (let tt = Math.max(e.t0, from); tt < e.t1 - 1e-3; tt += spb / 4) {
          const on = Math.floor((tt - e.t0) / (spb / 4) + 1e-6) % 4 === 3 ? 0.05 : 0.35;
          fx.dry.gain.setValueAtTime(on, at(tt));
        }
        fx.dry.gain.setValueAtTime(1, b);
      } else if (e.kind === 'blackout') {
        // 정전: 소리가 벽 너머처럼 먹먹하게 (킥만 쿵쿵) → 끝나면 필터가 열림
        fx.lp.frequency.setValueAtTime(20000, a); fx.lp.frequency.exponentialRampToValueAtTime(420, a + 0.25 * spb);
        fx.lp.frequency.setValueAtTime(420, b);
        fx.lp.frequency.exponentialRampToValueAtTime(20000, b + 0.5 * spb);
      } else if (e.kind === 'mirror') {
        // 거울: 왼쪽·오른쪽 소리가 바뀜
        fx.straight.forEach((g) => { g.gain.setValueAtTime(1, a); g.gain.linearRampToValueAtTime(0, a + 0.03); g.gain.setValueAtTime(0, b); g.gain.linearRampToValueAtTime(1, b + 0.03); });
        fx.cross.forEach((g) => { g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + 0.03); g.gain.setValueAtTime(1, b); g.gain.linearRampToValueAtTime(0, b + 0.03); });
      } else if (e.kind === 'wave') {
        fx.panDepth.gain.setValueAtTime(0, a); fx.panDepth.gain.linearRampToValueAtTime(Math.min(0.8, 0.55 * e.amt), a + 2 * spb);
        fx.panDepth.gain.setValueAtTime(Math.min(0.8, 0.55 * e.amt), b); fx.panDepth.gain.linearRampToValueAtTime(0, b + spb);
      }
    }
  }

  // ---------- 재생 ----------
  function play(buffer, delaySec, fromSec) {
    stopPreview();
    stop();
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(fx ? fx.input : musicGain);
    rate = 1;
    const when = ctx.currentTime + delaySec;
    startCtx = when - fromSec;
    source.start(when, Math.max(0, fromSec));
    playing = true;
  }
  function stop() {
    if (source) { try { source.stop(); } catch (e) {} source.disconnect(); source = null; }
    playing = false;
    resetFx();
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
    init, resume, applyVolumes, render, play, stop, scheduleFx, windDown, fadeOut, startPreview, stopPreview, sfx, spectrum,
    songTime, songTimeAt, ctxTimeAt, isCached: (id) => cache.has(id), cached: (id) => cache.get(id),
    get ctx() { return ctx; }, get playing() { return playing; },
  };
})();
