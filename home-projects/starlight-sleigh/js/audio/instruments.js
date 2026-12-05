// 악기 — 종, 피리, 현악 패드, 베이스, 뜯는 소리, 북과 썰매 방울
(function () {
  const A = XS.audio;
  const I = XS.inst = {};

  function osc(type, f, t, stopAt, detune) {
    const o = A.ctx.createOscillator();
    o.type = type; o.frequency.value = f;
    if (detune) o.detune.value = detune;
    o.start(t); o.stop(stopAt);
    return o;
  }
  function gainEnv(t, attack, peak, decayTo, decayT, end, release) {
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, decayTo), t + attack + decayT);
    g.gain.setValueAtTime(Math.max(0.0001, decayTo), Math.max(t + attack + decayT, end));
    g.gain.linearRampToValueAtTime(0.0001, Math.max(t + attack + decayT, end) + release);
    return g;
  }

  // 종 / 오르골: 맑게 울리고 천천히 사라진다
  I.bell = function (t, f, d, v, dest) {
    const ring = Math.min(1.6, Math.max(0.5, d * 1.5));
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    const g2 = A.ctx.createGain();
    g2.gain.setValueAtTime(v * 0.45, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + ring * 0.4);
    const o1 = osc('sine', f, t, t + ring + 0.05);
    const o2 = osc('sine', f * 4, t, t + ring * 0.45);
    const o3 = osc('triangle', f * 2, t, t + ring * 0.6);
    const g3 = A.ctx.createGain(); g3.gain.value = 0.18;
    o1.connect(g); o3.connect(g3); g3.connect(g); o2.connect(g2);
    g.connect(dest); g2.connect(dest);
  };

  // 피리 느낌의 부드러운 가락
  I.flute = function (t, f, d, v, dest) {
    const end = t + d * 0.92;
    const g = gainEnv(t, 0.02, v, v * 0.75, 0.12, end, 0.07);
    const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const o1 = osc('triangle', f, t, end + 0.1);
    const o2 = osc('square', f, t, end + 0.1, 5);
    const g2 = A.ctx.createGain(); g2.gain.value = 0.16;
    const vib = osc('sine', 5.5, t, end + 0.1), vg = A.ctx.createGain();
    vg.gain.value = d > 0.6 ? f * 0.006 : 0;
    vib.connect(vg); vg.connect(o1.frequency);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(dest);
  };

  // 화음을 깔아 주는 패드
  I.pad = function (t, f, d, v, dest) {
    const end = t + d;
    const g = gainEnv(t, 0.12, v, v * 0.8, 0.3, end, 0.25);
    const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    const o1 = osc('sawtooth', f, t, end + 0.3, -7), o2 = osc('sawtooth', f, t, end + 0.3, 7);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
  };

  I.bass = function (t, f, d, v, dest) {
    const end = t + d * 0.85;
    const g = gainEnv(t, 0.01, v, v * 0.6, 0.15, end, 0.08);
    const o1 = osc('triangle', f, t, end + 0.1), o2 = osc('sine', f / 2, t, end + 0.1);
    const g2 = A.ctx.createGain(); g2.gain.value = 0.5;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
  };

  // 하프처럼 짧게 뜯는 소리
  I.pluck = function (t, f, d, v, dest) {
    const ring = Math.min(0.5, Math.max(0.18, d));
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(700, t + ring);
    const o = osc('square', f, t, t + ring + 0.03);
    o.connect(lp); lp.connect(g); g.connect(dest);
  };

  function noise(t, d, v, type, freq, q, dest) {
    const src = A.ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    const f = A.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.5, d + 0.02);
  }
  I.noise = noise;

  I.kick = function (t, v, dest) {
    const o = osc('sine', 120, t, t + 0.2), g = A.ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g); g.connect(dest);
  };
  I.snare = function (t, v, dest) { noise(t, 0.11, v, 'bandpass', 1900, 0.8, dest); };
  I.hat = function (t, v, dest) { noise(t, 0.035, v, 'highpass', 7500, 1, dest); };
  // 썰매 방울: 높은 잡음 두 번이 짤랑
  I.jingle = function (t, v, dest) {
    noise(t, 0.07, v, 'bandpass', 6800, 6, dest);
    noise(t + 0.018, 0.09, v * 0.7, 'bandpass', 8600, 8, dest);
    noise(t, 0.05, v * 0.4, 'highpass', 9500, 1, dest);
  };
})();
