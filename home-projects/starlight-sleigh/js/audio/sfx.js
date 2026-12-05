// 효과음 — 이름으로 부르면 그 자리에서 만들어 낸다
(function () {
  const A = XS.audio;
  const last = {};

  function tone(o) {
    const ctx = A.ctx, t = A.now() + (o.t || 0), d = o.d || 0.1;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v || 0.2, t + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(A.sfxBus);
    osc.start(t); osc.stop(t + d + 0.03);
  }
  function noise(o) {
    const ctx = A.ctx, t = A.now() + (o.t || 0), d = o.d || 0.1;
    const src = ctx.createBufferSource(); src.buffer = A.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.v || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(A.sfxBus);
    src.start(t, Math.random() * 0.4, d + 0.03);
  }
  const bell = (f, t, v, d) => XS.inst.bell(A.now() + (t || 0), f, d || 0.4, v || 0.2, A.sfxBus);
  const seq = (fs, step, fn) => fs.forEach((f, i) => fn(f, i * step));

  const DEF = {
    drop() { tone({ f: 560, f2: 280, d: 0.12, type: 'triangle', v: 0.22 }); },
    deliver() { seq([784, 988, 1175, 1568], 0.06, (f, t) => bell(f, t, 0.2, 0.3)); },
    perfect() { seq([1047, 1319, 1568, 2093, 2637], 0.05, (f, t) => bell(f, t, 0.2, 0.4)); },
    miss() { tone({ f: 220, f2: 110, d: 0.22, type: 'triangle', v: 0.2 }); },
    poof() { noise({ d: 0.12, f: 1400, f2: 400, v: 0.12 }); },
    shot() { tone({ f: 1500, f2: 800, d: 0.07, type: 'square', v: 0.05 }); },
    hit() { noise({ d: 0.05, f: 2400, v: 0.16, type: 'bandpass' }); tone({ f: 320, f2: 160, d: 0.07, type: 'square', v: 0.08 }); },
    kill() { tone({ f: 720, f2: 180, d: 0.14, type: 'square', v: 0.1 }); noise({ d: 0.14, f: 3000, f2: 500, v: 0.16 }); },
    hurt() { tone({ f: 320, f2: 70, d: 0.4, type: 'sawtooth', v: 0.24 }); noise({ d: 0.25, f: 900, v: 0.3 }); },
    shield() { tone({ f: 900, f2: 300, d: 0.25, type: 'triangle', v: 0.2 }); noise({ d: 0.2, f: 5000, type: 'highpass', v: 0.1 }); },
    star() { tone({ f: 1568, d: 0.05, v: 0.1 }); tone({ f: 2093, d: 0.09, v: 0.1, t: 0.045 }); },
    heal() { seq([523, 659, 784, 1047], 0.07, (f, t) => tone({ f, d: 0.14, v: 0.16, t })); },
    power() { seq([392, 523, 659, 784, 1047], 0.045, (f, t) => tone({ f, d: 0.1, type: 'square', v: 0.07, t })); },
    dash() { noise({ d: 0.2, f: 500, f2: 3600, type: 'bandpass', q: 2, v: 0.22 }); },
    miracle() {
      seq([523, 659, 784, 1047, 1319, 1568, 2093], 0.07, (f, t) => bell(f, t, 0.24, 0.8));
      noise({ d: 0.9, f: 800, f2: 7000, type: 'bandpass', q: 1.5, v: 0.14 });
    },
    uiMove() { tone({ f: 880, d: 0.035, type: 'square', v: 0.045 }); },
    uiOk() { tone({ f: 880, d: 0.06, type: 'square', v: 0.06 }); tone({ f: 1320, d: 0.1, type: 'square', v: 0.06, t: 0.06 }); },
    uiBack() { tone({ f: 660, f2: 440, d: 0.1, type: 'square', v: 0.05 }); },
    deny() { tone({ f: 200, d: 0.08, type: 'square', v: 0.08 }); tone({ f: 160, d: 0.12, type: 'square', v: 0.08, t: 0.09 }); },
    buy() { seq([1047, 1319, 1568, 2093], 0.07, (f, t) => bell(f, t, 0.22, 0.5)); },
    talk() { tone({ f: 640 + Math.random() * 120, d: 0.03, type: 'square', v: 0.03 }); },
    warn() { for (let i = 0; i < 3; i++) { tone({ f: 466, d: 0.16, type: 'square', v: 0.1, t: i * 0.42 }); tone({ f: 349, d: 0.16, type: 'square', v: 0.1, t: i * 0.42 + 0.18 }); } },
    throwSnow() { tone({ f: 300, f2: 520, d: 0.09, type: 'triangle', v: 0.1 }); },
    charge() { tone({ f: 200, f2: 900, d: 0.5, type: 'sawtooth', v: 0.07 }); },
    thunder() { noise({ d: 0.6, f: 500, f2: 80, v: 0.5 }); tone({ f: 90, f2: 36, d: 0.5, type: 'sawtooth', v: 0.25 }); noise({ d: 0.08, f: 6000, type: 'highpass', v: 0.25 }); },
    boom() { noise({ d: 0.42, f: 1000, f2: 90, v: 0.45 }); tone({ f: 130, f2: 32, d: 0.4, v: 0.35 }); },
    firework() { noise({ d: 0.3, f: 2500, f2: 300, v: 0.3 }); noise({ d: 0.5, f: 6000, type: 'highpass', v: 0.1, t: 0.05 }); },
    whistle() { tone({ f: 500, f2: 1500, d: 0.5, type: 'sine', v: 0.07 }); },
    laser() { tone({ f: 1800, f2: 200, d: 0.35, type: 'sawtooth', v: 0.14 }); noise({ d: 0.3, f: 4000, type: 'highpass', v: 0.12 }); },
    wind() { noise({ d: 1.4, f: 400, f2: 1400, type: 'bandpass', q: 0.8, v: 0.2 }); },
    bossDie() { for (let i = 0; i < 6; i++) { noise({ d: 0.35, f: 1200, f2: 100, v: 0.4, t: i * 0.22 }); tone({ f: 160 - i * 12, f2: 40, d: 0.3, v: 0.25, t: i * 0.22 }); } },
    clear() {
      const n = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.7], [1047, 0.84]];
      n.forEach(([f, t], i) => XS.inst.flute(A.now() + t, f, i === 5 ? 0.9 : 0.16, 0.2, A.sfxBus));
      n.forEach(([f, t]) => bell(f * 2, t, 0.12, 0.5));
    },
    fail() { [[392, 0], [349, 0.25], [311, 0.5], [262, 0.75]].forEach(([f, t], i) => XS.inst.flute(A.now() + t, f, i === 3 ? 0.9 : 0.24, 0.18, A.sfxBus)); },
    combo() { tone({ f: 1175, d: 0.05, type: 'square', v: 0.05 }); tone({ f: 1760, d: 0.09, type: 'square', v: 0.05, t: 0.05 }); }
  };

  XS.sfx = function (name) {
    if (!A.ready || A.ctx.state !== 'running') return;
    const f = DEF[name];
    if (!f) return;
    const now = A.now();
    if (last[name] && now - last[name] < 0.04) return;     // 같은 소리가 겹쳐 터지지 않게
    last[name] = now;
    try { f(); } catch (e) { /* 소리 하나 실패해도 게임은 계속 */ }
  };
})();
