// 실시간 효과음 (타격음, 지뢰, 메뉴 소리, 메트로놈). Web Audio 노드로 바로 만들어요.
// 곡 음악은 synth.js 가 따로 계산해요.
SP.instruments = (() => {
  const { freq } = SP.theory;
  let noiseBuf = null;
  function noise(ctx) {
    if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    return src;
  }
  function env(ctx, t, a, peak, dec, sus, end) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (sus != null) {
      g.gain.setTargetAtTime(peak * sus, t + a, dec / 3);
      g.gain.setValueAtTime(peak * sus, end);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.08);
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    }
    return g;
  }
  // ---------- 효과음 (실시간) ----------
  const S = {};
  S.tick = (ctx, out, t, v) => {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(1200, t + 0.03);
    const g = env(ctx, t, 0.001, 0.35 * v, 0.045);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08);
  };
  S.nova = (ctx, out, t, v) => {
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.08);
    const g = env(ctx, t, 0.001, 0.3 * v, 0.2);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
  };
  S.mine = (ctx, out, t, v) => {
    const n = noise(ctx);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(200, t + 0.3);
    const g = env(ctx, t, 0.001, 0.8 * v, 0.35);
    n.connect(lp); lp.connect(g); g.connect(out); n.start(t); n.stop(t + 0.4);
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    const og = env(ctx, t, 0.001, 0.3 * v, 0.25); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.3);
  };
  S.blip = (ctx, out, t, v, hi) => {
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hi ? 1320 : 880;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
    const g = env(ctx, t, 0.001, 0.12 * v, 0.06);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
  };
  S.confirm = (ctx, out, t, v) => { S.blip(ctx, out, t, v, false); S.blip(ctx, out, t + 0.06, v, true); };
  S.click = (ctx, out, t, v, accent) => {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = accent ? 1600 : 1000;
    const g = env(ctx, t, 0.001, 0.6 * v, 0.05);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08);
  };
  return { S, noise };
})();
