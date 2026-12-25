/* 소리 — 파일 없이 브라우저 안에서 직접 만들어요 (효과음 + 어두운 던전 음악) */
'use strict';
const Sound = {
  ctx: null, master: null, sfxBus: null, musBus: null, verb: null,
  theme: 'dungeon', droneG: null, muted: false, started: false, intensity: 0, _step: 0, _next: 0, _timer: 0,

  start() {
    if (this.started) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    this.musBus = c.createGain(); this.musBus.gain.value = 0.5; this.musBus.connect(this.master);
    // 울림(리버브): 소리가 줄어드는 잡음을 섞어 만든 가짜 방
    const len = c.sampleRate * 2.2, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.verb = c.createConvolver(); this.verb.buffer = buf;
    const vg = c.createGain(); vg.gain.value = 0.55;
    this.verb.connect(vg); vg.connect(this.master);
    this.started = true;
    this._next = c.currentTime + 0.1;
    this._timer = setInterval(() => this._schedule(), 80);
    this.drone();
  },

  setTheme(t) {
    this.theme = t;
    if (this.droneG) this.droneG.gain.setTargetAtTime(t === 'town' ? 0.05 : 0.16, this.ctx.currentTime, 0.4);
  },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
    return this.muted;
  },

  // ── 기본 소리 도구 ──
  tone(f, dur, o) {
    if (!this.started) return;
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + dur);
    const v = (o.vol === undefined ? 0.2 : o.vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.atk || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.bus || this.sfxBus);
    if (o.verb) g.connect(this.verb);
    osc.start(t); osc.stop(t + dur + 0.05);
  },
  noise(dur, o) {
    if (!this.started) return;
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1500, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    f.Q.value = o.q || 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol === undefined ? 0.3 : o.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    if (o.verb) g.connect(this.verb);
    src.start(t);
  },

  // ── 효과음 ──
  sfx(name) {
    if (!this.started) return;
    const T = this.tone.bind(this), N = this.noise.bind(this);
    switch (name) {
      case 'swing': N(0.16, { f: 1800, to: 500, vol: 0.22, q: 0.8 }); break;
      case 'swing2': N(0.18, { f: 900, to: 2600, vol: 0.22, q: 0.8 }); break;
      case 'hit': N(0.12, { f: 2400, to: 300, vol: 0.4 }); T(150, 0.12, { type: 'triangle', to: 50, vol: 0.5 }); break;
      case 'hit2': N(0.14, { f: 3000, to: 250, vol: 0.45 }); T(190, 0.16, { type: 'triangle', to: 45, vol: 0.55 }); break;
      case 'block': T(880, 0.09, { type: 'square', vol: 0.13 }); T(1320, 0.12, { type: 'square', vol: 0.1, delay: 0.01 }); N(0.07, { f: 5000, filter: 'highpass', vol: 0.25 }); break;
      case 'guardbreak': T(240, 0.35, { type: 'sawtooth', to: 60, vol: 0.25 }); N(0.25, { f: 3500, to: 400, vol: 0.4 }); break;
      case 'dash': N(0.22, { f: 700, to: 3200, vol: 0.28, q: 0.7, filter: 'bandpass' }); T(140, 0.16, { type: 'triangle', to: 70, vol: 0.18 }); break;
      case 'jump': T(260, 0.14, { type: 'triangle', to: 520, vol: 0.2 }); break;
      case 'land': N(0.08, { f: 400, filter: 'lowpass', vol: 0.3 }); break;
      case 'coin': T(988, 0.07, { vol: 0.12 }); T(1319, 0.18, { vol: 0.12, delay: 0.06 }); break;
      case 'gem': T(784, 0.08, { type: 'triangle', vol: 0.18 }); T(988, 0.08, { type: 'triangle', vol: 0.18, delay: 0.07 }); T(1568, 0.3, { type: 'triangle', vol: 0.2, delay: 0.14, verb: true }); break;
      case 'heart': T(523, 0.12, { type: 'sine', vol: 0.25, verb: true }); T(659, 0.12, { type: 'sine', vol: 0.25, delay: 0.1, verb: true }); T(784, 0.4, { type: 'sine', vol: 0.28, delay: 0.2, verb: true }); break;
      case 'hurt': T(320, 0.35, { type: 'sawtooth', to: 70, vol: 0.3 }); N(0.2, { f: 1200, to: 200, vol: 0.4 }); break;
      case 'die': N(0.22, { f: 1500, to: 150, vol: 0.4 }); T(220, 0.3, { type: 'triangle', to: 40, vol: 0.4 }); break;
      case 'rise': N(0.5, { f: 120, to: 500, vol: 0.3, filter: 'lowpass' }); T(70, 0.4, { type: 'triangle', to: 110, vol: 0.25 }); break;
      case 'bolt': N(0.1, { f: 6000, filter: 'highpass', vol: 0.5 }); T(60, 0.7, { type: 'sine', to: 30, vol: 0.7, delay: 0.1 }); N(0.5, { f: 300, to: 60, filter: 'lowpass', vol: 0.5, delay: 0.1, verb: true }); break;
      case 'gate': N(0.9, { f: 160, to: 70, filter: 'lowpass', vol: 0.5, verb: true }); T(110, 0.25, { type: 'square', vol: 0.12, delay: 0.5 }); break;
      case 'clear': [523, 659, 784, 1047].forEach((f, i) => T(f, 0.35, { type: 'triangle', vol: 0.2, delay: i * 0.09, verb: true })); break;
      case 'over': [392, 330, 262, 196].forEach((f, i) => T(f, 0.6, { type: 'triangle', vol: 0.25, delay: i * 0.25, verb: true })); break;
      case 'select': T(660, 0.06, { vol: 0.1 }); break;
      case 'start': T(196, 0.5, { type: 'sawtooth', vol: 0.15, to: 392, verb: true }); T(392, 0.6, { type: 'triangle', vol: 0.2, delay: 0.25, verb: true }); break;
    }
  },

  // ── 음악: 낮게 깔리는 소리 + 가끔 울리는 음 + 전투 때는 북소리 ──
  drone() {
    const c = this.ctx;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 140;
    lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const g = c.createGain(); g.gain.value = this.theme === 'town' ? 0.05 : 0.16; this.droneG = g;
    for (const f of [55, 55.4, 82.4]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(lp); o.start();
    }
    lp.connect(g); g.connect(this.musBus); g.connect(this.verb);
  },
  _schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const spb = 0.3;                                   // 한 칸(8분음표) 길이
    while (this._next < c.currentTime + 0.25) {
      const s = this._step++, t = this._next - c.currentTime;
      const town = this.theme === 'town';
      const scale = town ? [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3] : [220, 261.6, 293.7, 329.6, 392, 440, 523.3];   // 마을은 밝은 가락, 던전은 어두운 가락
      if (s % 2 === 0 && Math.random() < (town ? 0.7 : 0.55)) {
        const f = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.25 ? 0.5 : 1);
        this.tone(f, town ? 1.1 : 1.4, { type: town ? 'sine' : 'triangle', vol: town ? 0.09 : 0.07, delay: Math.max(0, t), bus: this.musBus, verb: true, atk: 0.02 });
      }
      if (s % 16 === 0) this.tone(55, 2.4, { type: 'sine', vol: 0.18, delay: Math.max(0, t), bus: this.musBus, atk: 0.1 });
      if (this.intensity > 0) {
        if (s % 4 === 0) this.tone(70, 0.22, { type: 'sine', to: 38, vol: 0.5 * this.intensity, delay: Math.max(0, t), bus: this.musBus });
        if (s % 4 === 2 && this.intensity > 0.5) this.tone(120, 0.12, { type: 'sine', to: 50, vol: 0.28 * this.intensity, delay: Math.max(0, t), bus: this.musBus });
        if (this.intensity > 0.3 && s % 2 === 1) this.noise(0.04, { f: 7000, filter: 'highpass', vol: 0.07 * this.intensity, delay: Math.max(0, t) });
      }
      this._next += spb;
    }
  }
};
