'use strict';
// 소리: 파일 없이 Web Audio 로 직접 만든다 (효과음 + 지도마다 다른 배경 음악)
TD.Audio = class {
  constructor(settings) {
    this.set = settings; this.ctx = null; this.last = {};
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.connect(this.master);
    // 잔향 (짧은 소음 충격 응답)
    this.rev = c.createConvolver();
    const len = c.sampleRate * 2.2, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.rev.buffer = buf;
    this.revGain = c.createGain(); this.revGain.gain.value = 0.28; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.applyVolume();
  }
  applyVolume() {
    if (!this.ctx) return;
    this.master.gain.value = this.set.vol;
    this.sfx.gain.value = this.set.sfx;
    this.mus.gain.value = this.set.music * 0.5;
  }
  // 같은 소리가 한꺼번에 너무 많이 나지 않게
  gate(name, gap) { const t = this.ctx.currentTime; if (this.last[name] && t - this.last[name] < gap) return false; this.last[name] = t; return true; }

  tone(f, dur, type = 'sine', vol = 0.3, slide = 0, when = 0, dest = null, rev = 0.2) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx);
    if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rev); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.3, freq = 1200, type = 'bandpass', q = 1, when = 0, sweep = 1) {
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx);
    const r = c.createGain(); r.gain.value = 0.15; g.connect(r); r.connect(this.rev);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'arrow': if (!this.gate(name, 0.05)) return; this.noise(0.08, 0.18, 3200, 'bandpass', 2, 0, 0.5); this.tone(520, 0.08, 'triangle', 0.08, 0.6); break;
      case 'hit': if (!this.gate(name, 0.05)) return; this.noise(0.05, 0.12, 1800, 'bandpass', 3); break;
      case 'cannon': if (!this.gate(name, 0.08)) return; this.tone(140, 0.3, 'sine', 0.35, 0.4); this.noise(0.18, 0.25, 600, 'lowpass', 1); break;
      case 'boom': if (!this.gate(name, 0.06)) return; this.tone(90, 0.6, 'sine', 0.5, 0.35); this.noise(0.7, 0.45, 900, 'lowpass', 0.7, 0, 0.2); break;
      case 'frost': if (!this.gate(name, 0.12)) return; [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.05, 1, i * 0.03, null, 0.6)); this.noise(0.3, 0.05, 6000, 'highpass', 1); break;
      case 'zap': if (!this.gate(name, 0.07)) return; this.tone(880, 0.16, 'sawtooth', 0.09, 0.3); this.noise(0.18, 0.16, 4000, 'bandpass', 0.8, 0, 0.4); break;
      case 'kill': if (!this.gate(name, 0.04)) return; this.tone(300 + Math.random() * 120, 0.14, 'square', 0.06, 0.5, 0, null, 0.1); break;
      case 'coin': if (!this.gate(name, 0.06)) return; this.tone(1318, 0.08, 'square', 0.04, 1, 0, null, 0.1); this.tone(1760, 0.18, 'square', 0.04, 1, 0.06, null, 0.2); break;
      case 'build': this.noise(0.25, 0.3, 300, 'lowpass', 1); this.tone(196, 0.2, 'triangle', 0.2, 0.7); this.tone(392, 0.25, 'triangle', 0.08, 1, 0.08); break;
      case 'upgrade': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, 1, i * 0.06, null, 0.5)); break;
      case 'sell': [784, 523].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.12, 1, i * 0.08)); this.play('coin'); break;
      case 'leak': this.tone(220, 0.5, 'sawtooth', 0.15, 0.5); this.tone(233, 0.5, 'sawtooth', 0.12, 0.5); this.noise(0.4, 0.2, 500, 'lowpass', 1); break;
      case 'wave': [196, 262, 330].forEach((f, i) => this.tone(f, 1.2, 'sawtooth', 0.07, 1, i * 0.12, null, 0.6)); this.tone(98, 1.4, 'sine', 0.2, 1); break;
      case 'boss': [110, 104, 98].forEach((f, i) => this.tone(f, 1.0, 'sawtooth', 0.14, 0.9, i * 0.45, null, 0.7)); this.noise(2, 0.15, 200, 'lowpass', 1); break;
      case 'roar': this.tone(70, 1.0, 'sawtooth', 0.25, 0.6); this.noise(1.0, 0.35, 400, 'lowpass', 1, 0, 0.4); break;
      case 'heal': if (!this.gate(name, 0.3)) return; [880, 1175].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.04, 1, i * 0.05, null, 0.5)); break;
      case 'click': this.tone(660, 0.05, 'square', 0.05, 1, 0, null, 0); break;
      case 'deny': this.tone(160, 0.15, 'square', 0.08, 0.8, 0, null, 0); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.12, 1, i * 0.12, null, 0.6)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.9, 'sawtooth', 0.08, 1, i * 0.22, null, 0.6)); break;
    }
  }

  // ---------- 배경 음악: 지도마다 음계·빠르기가 다른 작은 곡을 계속 돌린다 ----------
  startMusic(theme) {
    if (!this.ctx) return;
    this.stopMusic();
    const S = {
      meadow: { bpm: 92, root: 50, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], wave: 'triangle', pad: 'sine' },
      snow:   { bpm: 80, root: 47, scale: [0, 2, 3, 7, 8], prog: [0, 3, 5, 4], wave: 'sine', pad: 'triangle' },
      blossom: { bpm: 88, root: 53, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 0], wave: 'sine', pad: 'triangle' },
      autumn: { bpm: 86, root: 48, scale: [0, 2, 3, 7, 10], prog: [0, 5, 3, 4], wave: 'triangle', pad: 'sine' },
      desert: { bpm: 98, root: 50, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], wave: 'triangle', pad: 'sine' },
      swamp:  { bpm: 76, root: 45, scale: [0, 3, 5, 7, 10], prog: [0, 5, 3, 6], wave: 'sine', pad: 'sine' },
      lava:   { bpm: 104, root: 45, scale: [0, 1, 5, 7, 8], prog: [0, 1, 5, 4], wave: 'sawtooth', pad: 'sawtooth' },
      title:  { bpm: 84, root: 52, scale: [0, 2, 4, 7, 11], prog: [0, 4, 5, 3], wave: 'triangle', pad: 'sine' },
    }[theme] || null;
    if (!S) return;
    this.music = { S, step: 0, next: this.ctx.currentTime + 0.1, on: true, intensity: 0 };
    const tick = () => {
      if (!this.music || !this.music.on) return;
      const m = this.music, c = this.ctx, spb = 60 / S.bpm / 2;
      while (m.next < c.currentTime + 0.25) { this.musicStep(m, m.next, spb); m.next += spb; m.step++; }
      this.musicTimer = setTimeout(tick, 60);
    };
    tick();
  }
  stopMusic() { if (this.music) this.music.on = false; clearTimeout(this.musicTimer); this.music = null; }
  setIntensity(v) { if (this.music) this.music.intensity = v; }
  note(midi, t, dur, type, vol, dest, cutoff = 2400) {
    const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(dest); const r = c.createGain(); r.gain.value = 0.5; g.connect(r); r.connect(this.rev);
    o.start(t); o.stop(t + dur + 0.05);
  }
  musicStep(m, t, spb) {
    const S = m.S, st = m.step, bar = Math.floor(st / 16) % S.prog.length, pos = st % 16;
    const chordRoot = S.root + [0, 2, 4, 5, 7, 9, 11][S.prog[bar] % 7] - (S.prog[bar] >= 5 ? 12 : 0);
    const sc = (i) => { const o = Math.floor(i / S.scale.length); return S.root + 12 + S.scale[((i % S.scale.length) + S.scale.length) % S.scale.length] + o * 12; };
    if (pos === 0) {
      for (const iv of [0, 7, 12, 16]) this.note(chordRoot + iv, t, spb * 16, S.pad, 0.025, this.mus, 1200);
      this.note(chordRoot - 12, t, spb * 7, 'sine', 0.12, this.mus, 400);
    }
    if (pos === 8) this.note(chordRoot - 12, t, spb * 7, 'sine', 0.1, this.mus, 400);
    // 반짝이는 아르페지오 (웨이브 중에는 더 촘촘)
    const dense = m.intensity > 0.5;
    if (dense || pos % 2 === 0) {
      const h = (Math.sin(st * 12.9898 + bar * 7.1) * 43758.5453) % 1;
      if (Math.abs(h) > (dense ? 0.25 : 0.4)) this.note(sc(Math.floor(Math.abs(h) * 8) + (pos % 4 === 0 ? 0 : 2)), t, spb * 2.5, S.wave, 0.035, this.mus, 3200);
    }
    // 북 (웨이브 중에만)
    if (m.intensity > 0.3) {
      if (pos % 8 === 0) { this.drum(t, 0.4); }
      if (pos % 8 === 4) { this.snare(t, 0.12); }
      if (pos % 2 === 1) this.hat(t, 0.025);
    }
  }
  drum(t, v) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.35); }
  snare(t, v) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); s.connect(f); f.connect(g); g.connect(this.mus); const r = c.createGain(); r.gain.value = 0.4; g.connect(r); r.connect(this.rev); s.start(t, Math.random() * 0.5); s.stop(t + 0.2); }
  hat(t, v) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f); f.connect(g); g.connect(this.mus); s.start(t, Math.random() * 0.5); s.stop(t + 0.06); }
};
