// 소리 엔진 — 음악과 효과음을 브라우저(Web Audio)로 직접 만들어 낸다. 소리 파일은 하나도 없다
(function () {
  const A = XS.audio = {
    ctx: null, ready: false, master: null, musicBus: null, sfxBus: null, noiseBuf: null,

    init() {
      if (A.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { A.ctx = new AC(); } catch (e) { return; }
      const ctx = A.ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.005; comp.release.value = 0.2;
      A.master = ctx.createGain();
      A.master.gain.value = 0.9;
      A.master.connect(comp);
      comp.connect(ctx.destination);

      A.musicBus = ctx.createGain();
      A.sfxBus = ctx.createGain();
      A.musicBus.connect(A.master);
      A.sfxBus.connect(A.master);

      // 음악에만 얹는 은은한 울림 (메아리)
      const delay = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter();
      delay.delayTime.value = 0.27; fb.gain.value = 0.3; wet.gain.value = 0.2;
      lp.type = 'lowpass'; lp.frequency.value = 2600;
      A.musicBus.connect(delay);
      delay.connect(lp); lp.connect(fb); fb.connect(delay);
      lp.connect(wet); wet.connect(A.master);

      // 쉿 소리(잡음) 재료
      const len = ctx.sampleRate;
      A.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = A.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      A.applyVolumes();
      A.ready = true;
    },

    resume() { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); },
    now() { return A.ctx ? A.ctx.currentTime : 0; },

    applyVolumes() {
      if (!A.ctx) return;
      const s = XS.save.data.settings;
      A.musicBus.gain.value = s.music * 0.6;
      A.sfxBus.gain.value = s.sfx * 0.75;
    }
  };

  // 탭을 떠나면 소리를 멈추고, 돌아오면 다시 켠다
  document.addEventListener('visibilitychange', () => {
    if (!A.ctx) return;
    if (document.hidden) A.ctx.suspend(); else A.ctx.resume();
  });
})();
